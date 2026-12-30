import type { VercelRequest, VercelResponse } from '@vercel/node';

type AssistantAction =
  | 'report_insights'
  | 'ask_finance'
  | 'plan_meal'
  | 'audit_transactions';

const VALID_EXPENSE_CATEGORIES = [
  'food',
  'utilities',
  'savings',
  'savings_withdraw',
  'debt',
  'daily_meals',
  'daily_entertainment',
  'friends_hangout',
  'travel_dining',
  'health_care',
  'car_fuel',
  'car_maintenance',
  'car_other',
  'bike_fuel',
  'bike_maintenance',
  'bike_other',
  'shop_winie',
  'shop_winie_toys',
  'shop_clothes',
  'shop_beauty',
  'shop_tech',
  'shop_home',
  'shop_gifts',
  'edu_winie',
  'edu_winie_skills',
  'edu_parents',
  'edu_parents_books',
  'travel_transport',
  'travel_hotel',
  'travel_trip',
];

const VALID_INCOME_CATEGORIES = ['salary', 'bonus', 'side_income', 'other_income'];

async function callGeminiJson(
  apiKey: string,
  systemPrompt: string,
  userPrompt: string,
  responseSchema: Record<string, unknown>,
  temperature = 0.3
): Promise<unknown> {
  const preferredModel = process.env.GEMINI_MODEL?.trim() || 'gemini-flash-latest';
  const candidateModels = Array.from(
    new Set([preferredModel, 'gemini-flash-lite-latest', 'gemini-3.5-flash-lite'])
  );

  const payloadStr = JSON.stringify({
    system_instruction: { parts: [{ text: systemPrompt }] },
    contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
    generationConfig: {
      temperature,
      responseMimeType: 'application/json',
      responseSchema,
    },
  });

  let resp: Response | null = null;
  let lastMsg = '';
  let lastStatus = 502;

  for (const candidate of candidateModels) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      candidate
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const attempt = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payloadStr,
    });

    if (attempt.ok) {
      resp = attempt;
      break;
    }

    const errText = await attempt.text().catch(() => '');
    lastStatus = attempt.status;
    lastMsg = `Gemini API lỗi (${attempt.status}).`;
    try {
      const parsed = JSON.parse(errText) as { error?: { message?: string } };
      if (parsed.error?.message) lastMsg = `Gemini API: ${parsed.error.message}`;
    } catch {
      // ignore
    }

    if (attempt.status !== 404 && attempt.status !== 400 && attempt.status !== 503) {
      break;
    }
  }

  if (!resp) {
    const err = new Error(lastMsg) as Error & { status?: number };
    err.status = lastStatus === 429 ? 429 : 502;
    throw err;
  }

  const data = (await resp.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    throw new Error('AI không trả về dữ liệu hợp lệ. Vui lòng thử lại.');
  }
  return JSON.parse(rawText);
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Chỉ hỗ trợ phương thức POST.' });
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return res.status(503).json({
      error:
        'Chưa cấu hình GEMINI_API_KEY trên Vercel Environment Variables. Hãy thêm key rồi thử lại.',
    });
  }

  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const action = body.action as AssistantAction | undefined;

    // ------------------------------------------------------------------
    // #2: AI Report Insights & Dream Goal Pacing
    // ------------------------------------------------------------------
    if (action === 'report_insights') {
      const systemPrompt = `Bạn là chuyên gia tài chính gia đình Việt Nam thân thiện, tinh tế và thực tế.
Nhiệm vụ: Đọc số liệu chi tiêu của gia đình trong kỳ và đưa ra nhận xét súc tích, dễ hiểu, có con số cụ thể (định dạng VND dễ đọc như 1,5tr hoặc 350k), tập trung vào hành động thiết thực để giữ ngân sách và tiến gần mục tiêu Cây Tài Lộc.
Không giảng đạo dài dòng, viết tự nhiên như người bạn đồng hành cùng hai vợ chồng.`;

      const userPrompt = `Dữ liệu tài chính gia đình:\n${JSON.stringify(body.payload ?? {})}\n\nHãy phân tích theo schema JSON.`;

      const schema = {
        type: 'OBJECT',
        properties: {
          headline: {
            type: 'STRING',
            description: '1 câu tóm tắt tình hình tài chính kỳ này thật ngắn gọn, ấm áp.',
          },
          health_score: {
            type: 'INTEGER',
            description: 'Điểm sức khỏe tài chính từ 1 đến 100.',
          },
          daily_cap_advice: {
            type: 'STRING',
            description:
              'Gợi ý cụ thể mức chi trung bình mỗi ngày còn lại (hoặc nhận xét tiến độ Cây Tài Lộc).',
          },
          alerts: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                title: { type: 'STRING' },
                detail: { type: 'STRING' },
                severity: { type: 'STRING', enum: ['good', 'warn', 'alert'] },
              },
              required: ['title', 'detail', 'severity'],
            },
          },
          tips: {
            type: 'ARRAY',
            items: { type: 'STRING' },
            description: '3 gợi ý hành động cụ thể, thực tế cho gia đình.',
          },
        },
        required: ['headline', 'health_score', 'daily_cap_advice', 'alerts', 'tips'],
      };

      const result = await callGeminiJson(apiKey, systemPrompt, userPrompt, schema, 0.35);
      return res.status(200).json(result);
    }

    // ------------------------------------------------------------------
    // #3: Natural Language Q&A over Family Transactions
    // ------------------------------------------------------------------
    if (action === 'ask_finance') {
      const question = typeof body.question === 'string' ? body.question.trim() : '';
      if (!question) {
        return res.status(400).json({ error: 'Vui lòng nhập câu hỏi cần tra cứu.' });
      }

      const systemPrompt = `Bạn là trợ lý tra cứu sổ chi tiêu gia đình Việt Nam siêu chính xác.
Nhiệm vụ: Dựa HOÀN TOÀN vào danh sách giao dịch được cung cấp để trả lời câu hỏi của người dùng bằng tiếng Việt ngắn gọn, chính xác từng đồng.
Quy tắc:
- Tính toán cộng tổng thật chính xác từ trường "a" (amount, đơn vị VND) của các giao dịch khớp câu hỏi.
- Trả về "matched_ids" gồm tối đa 15 ID giao dịch liên quan nhất (sắp xếp theo số tiền lớn hoặc mới nhất) để người dùng đối chiếu.
- Nếu không có giao dịch nào khớp, nói rõ là chưa có dữ liệu khớp.
- Đề xuất 2-3 câu hỏi tiếp theo ngắn gọn, hữu ích.`;

      const userPrompt = `Hôm nay: ${String(body.today || '')}
Kỳ đang mở xem trên báo cáo: ${String(body.periodLabel || 'Hiện tại')}
Tên thành viên: ${JSON.stringify(body.memberNames ?? {})}
Câu hỏi: "${question}"

Danh sách giao dịch (id, d=ngày YYYY-MM-DD, t=expense|income, m=member_id, c=category_label, a=amount_vnd, p=cash|credit_card, n=note):
${JSON.stringify(body.transactions ?? [])}`;

      const schema = {
        type: 'OBJECT',
        properties: {
          answer: { type: 'STRING' },
          highlight_amount: { type: 'INTEGER' },
          matched_ids: {
            type: 'ARRAY',
            items: { type: 'STRING' },
          },
          follow_ups: {
            type: 'ARRAY',
            items: { type: 'STRING' },
          },
        },
        required: ['answer', 'matched_ids', 'follow_ups'],
      };

      const result = await callGeminiJson(apiKey, systemPrompt, userPrompt, schema, 0.1);
      return res.status(200).json(result);
    }

    // ------------------------------------------------------------------
    // #4: Smart AI Family Meal Planner ("Hôm nay ăn gì?")
    // ------------------------------------------------------------------
    if (action === 'plan_meal') {
      const budget = Math.max(50_000, Math.round(Number(body.budget) || 150_000));
      const preferences = typeof body.preferences === 'string' ? body.preferences.trim() : '';
      const recentFoodNotes = Array.isArray(body.recentFoodNotes) ? body.recentFoodNotes : [];
      const seasonBadge = typeof body.seasonBadge === 'string' ? body.seasonBadge : '';

      const systemPrompt = `Bạn là đầu bếp gia đình Việt Nam tinh tế, am hiểu dinh dưỡng cho cả người lớn và trẻ nhỏ (bé Winie).
Nhiệm vụ: Gợi ý 1 mâm cơm gia đình ngon miệng, cân bằng dinh dưỡng, phù hợp ngân sách đi chợ, tránh lặp lại các món nhà vừa ăn gần đây.
Trả về JSON chuẩn schema với đầy đủ món ăn, danh sách đi chợ ước lượng giá hợp lý theo giá chợ Việt Nam và 1 mẹo nấu nhanh cho ba mẹ bận rộn.`;

      const userPrompt = `Ngân sách đi chợ mong muốn: ${budget.toLocaleString('vi-VN')}đ.
Yêu cầu/khẩu vị thêm: ${preferences || 'Cơm nhà ngon, dễ nấu, bé Winie ăn được'}.
Mùa/thời tiết hiện tại: ${seasonBadge || 'Việt Nam'}.
Các món/ghi chú ăn uống gần đây (tránh trùng): ${JSON.stringify(recentFoodNotes.slice(0, 15))}.`;

      const schema = {
        type: 'OBJECT',
        properties: {
          emoji: { type: 'STRING' },
          name: { type: 'STRING', description: 'Tên mâm cơm hấp dẫn, ngắn gọn.' },
          detail: { type: 'STRING', description: 'Tóm tắt 1 dòng các món chính trong mâm cơm.' },
          estCost: { type: 'INTEGER', description: 'Tổng chi phí đi chợ ước tính (VND).' },
          dishes: {
            type: 'ARRAY',
            items: { type: 'STRING' },
            description: '3 đến 4 món cụ thể (món mặn, canh, rau/phụ, gợi ý cho bé).',
          },
          shopping_list: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                item: { type: 'STRING' },
                est_price: { type: 'INTEGER' },
              },
              required: ['item', 'est_price'],
            },
          },
          quick_tip: { type: 'STRING', description: '1 mẹo sơ chế/nấu nhanh tiết kiệm thời gian.' },
        },
        required: ['emoji', 'name', 'detail', 'estCost', 'dishes', 'shopping_list', 'quick_tip'],
      };

      const result = await callGeminiJson(apiKey, systemPrompt, userPrompt, schema, 0.75);
      return res.status(200).json(result);
    }

    // ------------------------------------------------------------------
    // #5: Duplicate Detector & Smart Recurring Bill Suggestions
    // ------------------------------------------------------------------
    if (action === 'audit_transactions') {
      const systemPrompt = `Bạn là kiểm toán viên sổ chi tiêu gia đình siêu cẩn thận.
Nhiệm vụ gồm 2 phần:
1. Phát hiện giao dịch NGHI NGỜ GHI TRÙNG (duplicates): Ví dụ hai vợ chồng cùng ghi 1 khoản giống hệt hoặc gần giống số tiền & nội dung trong cùng 1 ngày hoặc cách nhau tối đa 1 ngày (chỉ báo khi thật sự giống nhau rõ ràng, không báo nhầm các bữa ăn sáng/cà phê khác ngày).
2. Gợi ý KHOẢN CỐ ĐỊNH HẰNG THÁNG (recurring_suggestions): Tìm các khoản chi/thu xuất hiện lặp lại theo tháng (như tiền điện, nước, WiFi, học phí Winie, gửi xe, trả góp, lương...) mà CHƯA có trong danh sách existingRecurring.

Category hợp lệ cho chi tiêu: ${VALID_EXPENSE_CATEGORIES.join(', ')}.
Category hợp lệ cho thu nhập: ${VALID_INCOME_CATEGORIES.join(', ')}.`;

      const userPrompt = `Kỳ báo cáo đang rà soát: ${String(body.periodLabel || 'Gần đây')}
Danh sách khoản cố định ĐÃ CÓ (không gợi ý trùng lại):
${JSON.stringify(body.existingRecurring ?? [])}

Danh sách giao dịch (ưu tiên đầy đủ kỳ đang rà soát + các tháng lân cận; id, d=YYYY-MM-DD, t=tx_type, m=member_id, c=category, a=amount, n=note):
${JSON.stringify(body.transactions ?? [])}`;

      const schema = {
        type: 'OBJECT',
        properties: {
          summary: {
            type: 'STRING',
            description: '1 câu nhận xét ngắn về độ sạch của sổ chi tiêu.',
          },
          duplicates: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                keep_id: { type: 'STRING' },
                duplicate_id: { type: 'STRING' },
                reason: { type: 'STRING' },
              },
              required: ['keep_id', 'duplicate_id', 'reason'],
            },
          },
          recurring_suggestions: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                tx_type: { type: 'STRING', enum: ['expense', 'income'] },
                member_id: {
                  type: 'STRING',
                  enum: ['family', 'chong', 'vo', 'winie', 'ngoai', 'noi'],
                },
                category: {
                  type: 'STRING',
                  enum: [...VALID_EXPENSE_CATEGORIES, ...VALID_INCOME_CATEGORIES],
                },
                amount: { type: 'INTEGER' },
                note: { type: 'STRING' },
                due_day: { type: 'INTEGER' },
                reason: { type: 'STRING' },
              },
              required: ['tx_type', 'member_id', 'category', 'amount', 'note', 'reason'],
            },
          },
        },
        required: ['summary', 'duplicates', 'recurring_suggestions'],
      };

      const result = await callGeminiJson(apiKey, systemPrompt, userPrompt, schema, 0.15);
      return res.status(200).json(result);
    }

    return res.status(400).json({ error: 'Action AI không hợp lệ.' });
  } catch (err) {
    const e = err as Error & { status?: number };
    return res.status(e.status || 500).json({
      error: e.message || 'Lỗi máy chủ khi gọi Gemini AI.',
    });
  }
}
