import type { VercelRequest, VercelResponse } from '@vercel/node';

type MemberId = 'family' | 'chong' | 'vo' | 'winie' | 'ngoai' | 'noi';
type ZoneId =
  | 'home'
  | 'daily'
  | 'car'
  | 'motorbike'
  | 'shopping'
  | 'education'
  | 'travel';

interface ParsedVoiceItem {
  tx_type: 'expense' | 'income';
  member_id: MemberId;
  zone: ZoneId | 'income';
  category: string;
  amount: number;
  payment_method: 'cash' | 'credit_card';
  note: string;
  date: string;
  needs_review: boolean;
}

const VALID_MEMBERS: MemberId[] = ['family', 'chong', 'vo', 'winie', 'ngoai', 'noi'];

const EXPENSE_CATEGORY_TO_ZONE: Record<string, ZoneId> = {
  // home
  food: 'home',
  utilities: 'home',
  savings: 'home',
  savings_withdraw: 'home',
  debt: 'home',
  // daily
  daily_meals: 'daily',
  daily_entertainment: 'daily',
  friends_hangout: 'daily',
  travel_dining: 'daily',
  health_care: 'daily',
  // car
  car_fuel: 'car',
  car_maintenance: 'car',
  car_other: 'car',
  // motorbike
  bike_fuel: 'motorbike',
  bike_maintenance: 'motorbike',
  bike_other: 'motorbike',
  // shopping
  shop_winie: 'shopping',
  shop_winie_toys: 'shopping',
  shop_clothes: 'shopping',
  shop_beauty: 'shopping',
  shop_tech: 'shopping',
  shop_home: 'shopping',
  shop_gifts: 'home',
  // education
  edu_winie: 'education',
  edu_winie_skills: 'education',
  edu_parents: 'education',
  edu_parents_books: 'education',
  // travel
  travel_transport: 'travel',
  travel_hotel: 'travel',
  travel_trip: 'travel',
};

const VALID_INCOME_CATEGORIES = ['salary', 'bonus', 'side_income', 'other_income'] as const;

const CATEGORY_GUIDE = `
Danh mục CHI TIÊU (tx_type = "expense"):
- food: Đi chợ & Cơm nhà (đi chợ, siêu thị thực phẩm, nấu cơm, trái cây, thịt cá rau)
- utilities: Điện, Nước & WiFi (tiền điện, nước, internet, rác, phí quản lý)
- savings: Tiết kiệm (bỏ heo đất, gửi tiết kiệm, quỹ dự phòng)
- savings_withdraw: Rút tiết kiệm
- debt: Nợ / Trả góp (trả góp, thanh toán thẻ tín dụng, trả nợ)
- daily_meals: Ăn uống hằng ngày (ăn sáng, phở, bún, bánh mì, cà phê, ăn trưa, trà sữa, ăn vặt cá nhân)
- daily_entertainment: Giải trí hằng ngày (xem phim, gym, thể thao, game, spa)
- friends_hangout: Nhậu & Bạn bè (nhậu, bia, tụ tập bạn bè)
- travel_dining: Đi ăn ngoài & Vui chơi (cả nhà đi ăn nhà hàng, khu vui chơi Winie, tiệc gia đình)
- health_care: Sức khỏe & Y tế (khám bệnh, thuốc, vitamin, tiêm ngừa)
- car_fuel: Đổ xăng ô tô
- car_maintenance: Bảo dưỡng & Rửa xe ô tô
- car_other: Gửi xe ô tô, phí cầu đường, ePass/VETC, bảo hiểm ô tô
- bike_fuel: Xăng xe máy
- bike_maintenance: Nhớt, vá vỏ, sửa, rửa xe máy
- bike_other: Gửi xe máy, áo mưa, nón bảo hiểm
- shop_winie: Sữa, Tã/bỉm & Đồ dùng bé Winie
- shop_winie_toys: Đồ chơi & Quần áo cho Winie
- shop_clothes: Quần áo & Giày dép người lớn
- shop_beauty: Mỹ phẩm, skincare, làm tóc, nail
- shop_tech: Công nghệ, điện thoại, phụ kiện, app
- shop_home: Đồ gia dụng, nước giặt, đồ bếp, decor
- shop_gifts: Phụ dưỡng & Biếu Nội / Ngoại hằng tháng, gửi tiền ông bà, quà biếu (thuộc khu Ngôi Nhà)
- edu_winie: Học phí trường Winie, bán trú
- edu_winie_skills: Lớp tiếng Anh, năng khiếu, sách truyện Winie
- edu_parents: Khóa học, công cụ AI, phần mềm làm việc Ba/Mẹ
- edu_parents_books: Sách, eBook, chứng chỉ, hội thảo Ba/Mẹ
- travel_transport: Vé máy bay, tàu xe du lịch, thuê xe du lịch
- travel_hotel: Khách sạn, resort, homestay, villa
- travel_trip: Vé tham quan, ăn uống/đặc sản khi đi du lịch

Danh mục THU NHẬP (tx_type = "income"):
- salary: Lương tháng
- bonus: Thưởng / Hoa hồng
- side_income: Thu nhập phụ (freelance, lãi tiết kiệm, bán đồ)
- other_income: Thu khác (ông bà cho, hoàn tiền)
`.trim();

function sanitizeDate(raw: unknown, fallback: string): string {
  if (typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.trim())) {
    return raw.trim();
  }
  return fallback;
}

function sanitizeMember(raw: unknown, fallback: MemberId): MemberId {
  if (typeof raw === 'string' && (VALID_MEMBERS as string[]).includes(raw)) {
    return raw as MemberId;
  }
  return fallback;
}

function sanitizeItems(
  rawItems: unknown,
  fallbackDate: string,
  fallbackMember: MemberId
): ParsedVoiceItem[] {
  if (!Array.isArray(rawItems)) return [];
  const results: ParsedVoiceItem[] = [];

  for (const raw of rawItems) {
    if (!raw || typeof raw !== 'object') continue;
    const obj = raw as Record<string, unknown>;
    const txType: 'expense' | 'income' = obj.tx_type === 'income' ? 'income' : 'expense';
    const rawCat = typeof obj.category === 'string' ? obj.category.trim() : '';

    let category: string;
    let zone: ZoneId | 'income';

    if (txType === 'income') {
      zone = 'income';
      category = (VALID_INCOME_CATEGORIES as readonly string[]).includes(rawCat)
        ? rawCat
        : 'other_income';
    } else {
      if (rawCat in EXPENSE_CATEGORY_TO_ZONE) {
        category = rawCat;
        zone = EXPENSE_CATEGORY_TO_ZONE[rawCat];
      } else {
        category = 'daily_meals';
        zone = 'daily';
      }
    }

    let memberId = sanitizeMember(obj.member_id, fallbackMember);
    if (txType === 'income' && memberId === 'family') {
      memberId = fallbackMember === 'family' ? 'chong' : fallbackMember;
    }

    const amount = Math.max(0, Math.round(Number(obj.amount) || 0));
    const paymentMethod: 'cash' | 'credit_card' =
      txType === 'income'
        ? 'cash'
        : obj.payment_method === 'credit_card'
          ? 'credit_card'
          : 'cash';
    const note = typeof obj.note === 'string' ? obj.note.trim().slice(0, 120) : '';
    const date = sanitizeDate(obj.date, fallbackDate);
    const needsReview = Boolean(obj.needs_review) || amount <= 0 || !note;

    results.push({
      tx_type: txType,
      member_id: memberId,
      zone,
      category,
      amount,
      payment_method: paymentMethod,
      note: note || 'Khoản chi mới',
      date,
      needs_review: needsReview,
    });
  }

  return results;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Chỉ hỗ trợ phương thức POST.' });
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return res.status(503).json({
      error:
        'Chưa cấu hình GEMINI_API_KEY trên server (Vercel Environment Variables). Hãy thêm GEMINI_API_KEY rồi thử lại.',
    });
  }

  try {
    const body = (req.body ?? {}) as {
      audioBase64?: string;
      mimeType?: string;
      imageBase64?: string;
      imageMimeType?: string;
      text?: string;
      today?: string;
      defaultMemberId?: string;
      memberNames?: Record<string, string>;
    };

    const audioBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64.trim() : '';
    const imageBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
    const textInput = typeof body.text === 'string' ? body.text.trim() : '';

    if (!audioBase64 && !imageBase64 && !textInput) {
      return res.status(400).json({
        error: 'Vui lòng gửi bản ghi âm, ảnh hóa đơn hoặc nội dung cần phân tích.',
      });
    }

    if (audioBase64.length > 5_500_000 || imageBase64.length > 5_500_000) {
      return res.status(413).json({
        error: 'Tệp quá lớn. Hãy chọn ảnh nhẹ hơn hoặc chia nhỏ đoạn ghi âm nhé.',
      });
    }

    const today = sanitizeDate(body.today, new Date().toISOString().slice(0, 10));
    const defaultMember: MemberId = sanitizeMember(body.defaultMemberId, 'family');

    const names = body.memberNames ?? {};
    const memberDesc = [
      `- family: Cả nhà (chi tiêu chung gia đình, đi chợ, tiền điện nước, ăn nhà hàng cả nhà)`,
      `- chong: ${names.chong || 'Chồng'} (anh, ba, chồng)`,
      `- vo: ${names.vo || 'Vợ'} (em, mẹ, vợ)`,
      `- winie: ${names.winie || 'Winie'} (bé, con, Winie — sữa, tã, đồ chơi, học phí bé)`,
      `- ngoai: ${names.ngoai || 'Ngoại'} (ông bà ngoại)`,
      `- noi: ${names.noi || 'Nội'} (ông bà nội)`,
    ].join('\n');

    const systemPrompt = `Bạn là trợ lý ghi chép chi tiêu gia đình Việt Nam cực kỳ chính xác.
Nhiệm vụ: Nghe đoạn ghi âm (hoặc đọc đoạn văn bản) người dùng kể lại các khoản chi tiêu / thu nhập trong ngày, chép lại thành transcript tiếng Việt tự nhiên, rồi tách ra TỪNG khoản giao dịch riêng biệt.

Ngày hôm nay: ${today}.
Thành viên mặc định nếu câu nói không nêu rõ ai chi: "${defaultMember}".

Danh sách thành viên (member_id):
${memberDesc}

${CATEGORY_GUIDE}

Quy tắc phân tích QUAN TRỌNG:
1. Hiểu số tiền nói tự nhiên tiếng Việt:
   - "90 nghìn", "90k", "90 ngàn" -> 90000
   - "trăm rưỡi", "150k" -> 150000
   - "sáu trăm rưỡi" -> 650000
   - "hai xị" -> 200000; "ba lít" -> 300000; "nửa triệu" -> 500000; "một củ rưỡi", "1tr5" -> 1500000
   - Nếu người dùng nói "mỗi ly 35k, 2 ly" -> tự tính tổng = 70000.
   - Nếu khoản nào người dùng quên nói số tiền -> để amount = 0 và needs_review = true.
2. Phân loại payment_method:
   - Nếu nhắc "thẻ tín dụng", "quẹt thẻ", "credit", "cà thẻ" -> "credit_card". Còn lại mặc định "cash".
3. Xử lý ngày (date, định dạng YYYY-MM-DD):
   - Mặc định là "${today}". Nếu nói "hôm qua", "tối qua" -> trừ 1 ngày; "hôm kia" -> trừ 2 ngày.
4. Chọn đúng member_id:
   - Chi cho Winie (sữa, tã, học phí, đồ chơi bé) hoặc tiền bỏ heo đất / lì xì / ông bà cho Winie tiết kiệm -> "winie" (và category = "savings" nếu bỏ heo / tiết kiệm cho Winie).
   - Biếu Nội -> "noi", biếu Ngoại -> "ngoai".
   - Chi chung gia đình (đi chợ, điện nước, ăn tối cả nhà) -> "family".
   - Cá nhân chồng/vợ -> "chong" / "vo", hoặc mặc định "${defaultMember}".
5. Ghi chú (note) ngắn gọn, rõ ràng, viết hoa chữ cái đầu (ví dụ: "Ăn sáng phở bò", "Đổ xăng ô tô", "Mua sữa cho Winie").
6. Không bịa thêm giao dịch không có trong lời nói. Nếu người dùng chỉ nói chung chung không có khoản chi nào, trả về items = [].`;

    const parts: Array<Record<string, unknown>> = [];
    if (audioBase64) {
      const cleanMime = (body.mimeType || 'audio/webm').split(';')[0].trim() || 'audio/webm';
      parts.push({
        inline_data: {
          mime_type: cleanMime,
          data: audioBase64,
        },
      });
      parts.push({
        text: 'Hãy nghe đoạn ghi âm tiếng Việt trên, chép lại transcript chính xác và bóc tách toàn bộ các khoản chi tiêu/thu nhập thành JSON theo schema.',
      });
    } else if (imageBase64) {
      const cleanImgMime =
        (body.imageMimeType || 'image/jpeg').split(';')[0].trim() || 'image/jpeg';
      parts.push({
        inline_data: {
          mime_type: cleanImgMime,
          data: imageBase64,
        },
      });
      const extraHint = textInput ? `\nGhi chú thêm từ người dùng: "${textInput}".` : '';
      parts.push({
        text: `Hãy đọc ảnh hóa đơn / biên lai / ảnh chụp chuyển khoản ngân hàng trên.${extraHint}
Quy tắc đọc ảnh hóa đơn:
- Nếu là hóa đơn siêu thị có nhiều món cùng 1 nhóm (ví dụ nhiều rau thịt cá), hãy gộp thành 1 khoản hợp lý theo nhóm danh mục (ví dụ "Siêu thị thực phẩm" -> food), NHƯNG nếu có món thuộc danh mục khác rõ rệt (ví dụ sữa/tã cho Winie -> shop_winie, đồ gia dụng -> shop_home) thì tách riêng thành khoản riêng sao cho tổng khớp hóa đơn.
- Nếu là ảnh chụp chuyển khoản ngân hàng / ví điện tử (Vietcombank, Techcombank, MB, MoMo, ZaloPay...) hoặc hóa đơn ăn uống/Grab/Shopee: lấy đúng số tiền thanh toán cuối cùng, ngày giao dịch trên bill (nếu có), và nội dung chuyển khoản / tên cửa hàng làm ghi chú.
- Nếu thấy thanh toán bằng Visa/Mastercard/Credit Card -> payment_method = "credit_card".
- Trường transcript hãy tóm tắt ngắn gọn tên cửa hàng / loại hóa đơn và tổng tiền đọc được từ ảnh.`,
      });
    } else {
      parts.push({
        text: `Hãy phân tích đoạn kể chi tiêu sau thành danh sách giao dịch JSON:\n\n"${textInput}"`,
      });
    }

    const preferredModel = process.env.GEMINI_MODEL?.trim() || 'gemini-flash-latest';
    const candidateModels = Array.from(
      new Set([preferredModel, 'gemini-flash-lite-latest', 'gemini-3.5-flash-lite'])
    );

    const requestBody = JSON.stringify({
      system_instruction: {
        parts: [{ text: systemPrompt }],
      },
      contents: [{ role: 'user', parts }],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'OBJECT',
          properties: {
            transcript: {
              type: 'STRING',
              description: 'Nội dung tiếng Việt nghe được từ ghi âm (hoặc văn bản gốc).',
            },
            items: {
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
                    enum: [
                      ...Object.keys(EXPENSE_CATEGORY_TO_ZONE),
                      ...VALID_INCOME_CATEGORIES,
                    ],
                  },
                  amount: { type: 'INTEGER' },
                  payment_method: { type: 'STRING', enum: ['cash', 'credit_card'] },
                  note: { type: 'STRING' },
                  date: { type: 'STRING' },
                  needs_review: { type: 'BOOLEAN' },
                },
                required: [
                  'tx_type',
                  'member_id',
                  'category',
                  'amount',
                  'payment_method',
                  'note',
                  'date',
                  'needs_review',
                ],
              },
            },
          },
          required: ['transcript', 'items'],
        },
      },
    });

    let geminiResp: Response | null = null;
    let usedModel = candidateModels[0];
    let lastErrMsg = '';
    let lastStatus = 502;

    for (const candidate of candidateModels) {
      usedModel = candidate;
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        candidate
      )}:generateContent?key=${encodeURIComponent(apiKey)}`;

      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: requestBody,
      });

      if (resp.ok) {
        geminiResp = resp;
        break;
      }

      const errText = await resp.text().catch(() => '');
      lastStatus = resp.status;
      lastErrMsg = `Gemini API lỗi (${resp.status}).`;
      try {
        const parsedErr = JSON.parse(errText) as { error?: { message?: string } };
        if (parsedErr.error?.message) {
          lastErrMsg = `Gemini API: ${parsedErr.error.message}`;
        }
      } catch {
        // ignore parse error
      }

      // Only retry with fallback model if model is not found / deprecated / unavailable
      if (resp.status !== 404 && resp.status !== 400 && resp.status !== 503) {
        break;
      }
    }

    if (!geminiResp) {
      return res.status(lastStatus === 429 ? 429 : 502).json({ error: lastErrMsg });
    }

    const model = usedModel;

    const geminiData = (await geminiResp.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };

    const rawJsonText = geminiData.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawJsonText) {
      return res.status(502).json({
        error: 'AI không trả về dữ liệu hợp lệ. Bạn hãy thử nói rõ hơn một chút nhé.',
      });
    }

    let parsed: { transcript?: string; items?: unknown };
    try {
      parsed = JSON.parse(rawJsonText) as { transcript?: string; items?: unknown };
    } catch {
      return res.status(502).json({
        error: 'Không đọc được kết quả JSON từ AI. Vui lòng thử lại.',
      });
    }

    const transcript =
      typeof parsed.transcript === 'string' && parsed.transcript.trim()
        ? parsed.transcript.trim()
        : textInput;
    const items = sanitizeItems(parsed.items, today, defaultMember);

    return res.status(200).json({
      transcript,
      items,
      model,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Lỗi máy chủ khi phân tích giọng nói.';
    return res.status(500).json({ error: message });
  }
}
