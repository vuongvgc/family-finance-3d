import crypto from 'node:crypto';
import * as webpush from 'web-push';
import type { getSql } from './_db.js';

export type SqlClient = ReturnType<typeof getSql>;

export interface PushSubRow {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

export interface PushPayload {
  title: string;
  body: string;
  url: string;
  tag: string;
}

const ZONE_LABELS: Record<string, string> = {
  home: 'Nhà cửa & Hóa đơn',
  daily: 'Ăn uống & Sinh hoạt',
  car: 'Ô tô',
  motorbike: 'Xe máy',
  shopping: 'Mua sắm',
  education: 'Học tập & Winie',
  travel: 'Du lịch',
};

const SAVINGS_CATEGORIES = new Set(['savings', 'savings_withdraw']);

export function getVapidConfig() {
  const publicKey = (process.env.VAPID_PUBLIC_KEY || '').trim();
  const privateKey = (process.env.VAPID_PRIVATE_KEY || '').trim();
  const subject = (process.env.VAPID_SUBJECT || 'mailto:admin@family-finance-3d.app').trim();
  return {
    configured: Boolean(publicKey && privateKey),
    publicKey: publicKey || null,
    privateKey: privateKey || null,
    subject,
  };
}

export function formatShortVnd(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    const m = abs / 1_000_000;
    const rounded = Number.isInteger(m) ? String(m) : m.toFixed(1).replace(/\.0$/, '');
    return `${sign}${rounded}tr`;
  }
  if (abs >= 1_000) {
    return `${sign}${Math.round(abs / 1_000)}k`;
  }
  return `${sign}${Math.round(abs)}đ`;
}

export async function sendPushToSubscriptions(
  sql: SqlClient,
  subs: PushSubRow[],
  payload: PushPayload
): Promise<{ sent: number; removed: number }> {
  const vapid = getVapidConfig();
  if (!vapid.configured || !vapid.publicKey || !vapid.privateKey || subs.length === 0) {
    return { sent: 0, removed: 0 };
  }

  webpush.setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey);
  const serialized = JSON.stringify(payload);
  let sent = 0;
  let removed = 0;

  for (const sub of subs) {
    try {
      await webpush.sendNotification(
        {
          endpoint: String(sub.endpoint),
          keys: { p256dh: String(sub.p256dh), auth: String(sub.auth) },
        },
        serialized
      );
      sent += 1;
    } catch (err: unknown) {
      const statusCode = (err as { statusCode?: number })?.statusCode;
      if (statusCode === 404 || statusCode === 410) {
        await sql`delete from push_subscriptions where id = ${String(sub.id)}`;
        removed += 1;
      } else {
        console.error('[api/_push] sendNotification failed:', err);
      }
    }
  }

  return { sent, removed };
}

export async function claimAlertKey(
  sql: SqlClient,
  familyId: string,
  alertKey: string
): Promise<boolean> {
  const rows = await sql`
    insert into push_alert_logs (id, family_id, alert_key)
    values (${crypto.randomUUID()}, ${familyId}, ${alertKey})
    on conflict (family_id, alert_key) do nothing
    returning id
  `;
  return rows.length > 0;
}

/**
 * Real-time monthly budget threshold check (80% & 100%) triggered after a new expense is saved.
 * Fails silently on error so it never blocks transaction creation.
 */
export async function checkAndSendBudgetAlert(
  sql: SqlClient,
  familyId: string,
  txType: string,
  category: string,
  spentAtIso: string
): Promise<void> {
  if (txType !== 'expense' || SAVINGS_CATEGORIES.has(category)) return;
  if (!getVapidConfig().configured) return;

  const vnOffsetMs = 7 * 60 * 60 * 1000;
  const nowVn = new Date(Date.now() + vnOffsetMs);
  const spentVn = new Date(new Date(spentAtIso).getTime() + vnOffsetMs);

  // Only alert when the transaction belongs to the current Vietnam calendar month
  const curYear = nowVn.getUTCFullYear();
  const curMonth = nowVn.getUTCMonth(); // 0-indexed
  if (spentVn.getUTCFullYear() !== curYear || spentVn.getUTCMonth() !== curMonth) {
    return;
  }

  const subs = (await sql`
    select id, endpoint, p256dh, auth
    from push_subscriptions
    where family_id = ${familyId} and budget_alerts = true
  `) as PushSubRow[];

  if (subs.length === 0) return;

  const famRows = await sql`
    select monthly_budget, family_name
    from families
    where id = ${familyId}
    limit 1
  `;
  const monthlyBudget = Number(famRows[0]?.monthly_budget || 0);
  if (monthlyBudget <= 0) return;

  const monthStartUtc = new Date(Date.UTC(curYear, curMonth, 1, 0, 0, 0) - vnOffsetMs);
  const nextMonthStartUtc = new Date(Date.UTC(curYear, curMonth + 1, 1, 0, 0, 0) - vnOffsetMs);

  const sumRows = await sql`
    select coalesce(sum(amount), 0) as total
    from transactions
    where family_id = ${familyId}
      and tx_type <> 'income'
      and zone <> 'income'
      and category not in ('savings', 'savings_withdraw')
      and spent_at >= ${monthStartUtc.toISOString()}
      and spent_at < ${nextMonthStartUtc.toISOString()}
  `;

  const monthSpent = Number(sumRows[0]?.total || 0);
  const pct = Math.round((monthSpent / monthlyBudget) * 100);
  if (pct < 80) return;

  const ym = `${curYear}-${String(curMonth + 1).padStart(2, '0')}`;
  const threshold = pct >= 100 ? 100 : 80;
  const alertKey = `budget-${threshold}-${ym}`;

  const claimed = await claimAlertKey(sql, familyId, alertKey);
  if (!claimed) return;

  const monthNum = curMonth + 1;
  const remaining = monthlyBudget - monthSpent;

  const payload: PushPayload =
    threshold === 100
      ? {
          title:
            monthSpent > monthlyBudget
              ? `🚨 Đã vượt ngân sách tháng ${monthNum}!`
              : `🚨 Đã chạm 100% ngân sách tháng ${monthNum}!`,
          body:
            monthSpent > monthlyBudget
              ? `Tổng chi đã đạt ${formatShortVnd(monthSpent)} / ${formatShortVnd(monthlyBudget)} (${pct}% — vượt ${formatShortVnd(Math.abs(remaining))}). Chạm để xem báo cáo.`
              : `Tổng chi đã chạm đúng hạn mức ${formatShortVnd(monthlyBudget)} (${pct}%). Chạm để xem báo cáo.`,
          url: '/?report=overview',
          tag: `budget-alert-${familyId}-${ym}`,
        }
      : {
          title: `⚠️ Đã dùng ${pct}% ngân sách tháng ${monthNum}`,
          body: `Nhà mình đã chi ${formatShortVnd(monthSpent)} / ${formatShortVnd(monthlyBudget)}. Còn ${formatShortVnd(Math.max(0, remaining))} cho phần còn lại của tháng.`,
          url: '/?report=overview',
          tag: `budget-alert-${familyId}-${ym}`,
        };

  await sendPushToSubscriptions(sql, subs, payload);
}

async function callGeminiPushSummary(
  apiKey: string,
  prompt: string
): Promise<{ title: string; body: string } | null> {
  const preferredModel = process.env.GEMINI_MODEL?.trim() || 'gemini-flash-latest';
  const candidateModels = Array.from(
    new Set([preferredModel, 'gemini-flash-lite-latest'])
  );

  const payloadStr = JSON.stringify({
    system_instruction: {
      parts: [
        {
          text:
            'Bạn là trợ lý tài chính gia đình ấm áp, thông minh, nói tiếng Việt tự nhiên. ' +
            'Viết nội dung thông báo đẩy (push notification) siêu ngắn gọn, có số liệu thật, mang tính động viên hoặc nhắc nhẹ tinh tế. ' +
            'title tối đa 48 ký tự (có 1 emoji đầu câu). body tối đa 145 ký tự (1-2 câu súc tích, kết thúc bằng lời mời chạm để xem phân tích AI).',
        },
      ],
    },
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 0.4,
      responseMimeType: 'application/json',
      responseSchema: {
        type: 'OBJECT',
        properties: {
          title: { type: 'STRING' },
          body: { type: 'STRING' },
        },
        required: ['title', 'body'],
      },
    },
  });

  for (const model of candidateModels) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payloadStr,
        signal: controller.signal,
      });
      if (!resp.ok) continue;

      const data = (await resp.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const raw = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!raw) continue;
      const parsed = JSON.parse(raw) as { title?: string; body?: string };
      if (parsed.title && parsed.body) {
        return {
          title: parsed.title.trim().slice(0, 65),
          body: parsed.body.trim().slice(0, 200),
        };
      }
    } catch {
      // Try next candidate or fall back cleanly
    } finally {
      clearTimeout(timer);
    }
  }

  return null;
}

/**
 * Generates a weekly (7-day) or monthly AI spending evaluation push notification for a family.
 * Uses Gemini Flash if GEMINI_API_KEY is available, with a crisp deterministic fallback.
 */
export async function generateAiDigestNotification(
  sql: SqlClient,
  familyId: string,
  period: 'weekly' | 'monthly',
  nowVn: Date
): Promise<PushPayload> {
  const vnOffsetMs = 7 * 60 * 60 * 1000;
  const curYear = nowVn.getUTCFullYear();
  const curMonth = nowVn.getUTCMonth();
  const curDay = nowVn.getUTCDate();

  let curStartUtc: Date;
  let curEndUtc: Date;
  let prevStartUtc: Date;
  let prevEndUtc: Date;
  let periodLabel: string;

  if (period === 'monthly') {
    curStartUtc = new Date(Date.UTC(curYear, curMonth, 1, 0, 0, 0) - vnOffsetMs);
    curEndUtc = new Date(Date.UTC(curYear, curMonth + 1, 1, 0, 0, 0) - vnOffsetMs);
    prevStartUtc = new Date(Date.UTC(curYear, curMonth - 1, 1, 0, 0, 0) - vnOffsetMs);
    prevEndUtc = curStartUtc;
    periodLabel = `tháng ${curMonth + 1}/${curYear}`;
  } else {
    // Last 7 days ending tonight (inclusive of today)
    const tomorrowStartUtc = new Date(Date.UTC(curYear, curMonth, curDay + 1, 0, 0, 0) - vnOffsetMs);
    curEndUtc = tomorrowStartUtc;
    curStartUtc = new Date(tomorrowStartUtc.getTime() - 7 * 24 * 60 * 60 * 1000);
    prevEndUtc = curStartUtc;
    prevStartUtc = new Date(curStartUtc.getTime() - 7 * 24 * 60 * 60 * 1000);
    periodLabel = 'tuần này';
  }

  const famRows = await sql`
    select family_name, monthly_budget
    from families
    where id = ${familyId}
    limit 1
  `;
  const familyName = String(famRows[0]?.family_name || 'Gia đình');
  const monthlyBudget = Number(famRows[0]?.monthly_budget || 0);

  const curTxs = await sql`
    select zone, category, amount
    from transactions
    where family_id = ${familyId}
      and tx_type <> 'income'
      and zone <> 'income'
      and category not in ('savings', 'savings_withdraw')
      and spent_at >= ${curStartUtc.toISOString()}
      and spent_at < ${curEndUtc.toISOString()}
  `;

  const prevRows = await sql`
    select coalesce(sum(amount), 0) as total
    from transactions
    where family_id = ${familyId}
      and tx_type <> 'income'
      and zone <> 'income'
      and category not in ('savings', 'savings_withdraw')
      and spent_at >= ${prevStartUtc.toISOString()}
      and spent_at < ${prevEndUtc.toISOString()}
  `;

  const totalSpent = curTxs.reduce((sum, t) => sum + Number(t.amount || 0), 0);
  const txCount = curTxs.length;
  const prevSpent = Number(prevRows[0]?.total || 0);

  const tag = `ai-digest-${period}-${familyId}`;

  if (totalSpent === 0) {
    return {
      title: period === 'monthly' ? `🤖 AI tổng kết ${periodLabel}` : '🤖 AI đánh giá chi tiêu tuần',
      body: `${period === 'monthly' ? `Tháng ${curMonth + 1}` : 'Tuần này'} chưa có giao dịch chi tiêu nào được ghi. Chạm để mở báo cáo AI nhé!`,
      url: '/?report=ai',
      tag,
    };
  }

  // Group by zone
  const zoneTotals = new Map<string, number>();
  for (const t of curTxs) {
    const z = String(t.zone || 'daily');
    zoneTotals.set(z, (zoneTotals.get(z) || 0) + Number(t.amount || 0));
  }
  const topZones = Array.from(zoneTotals.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([z, amt]) => ({
      name: ZONE_LABELS[z] || z,
      amount: amt,
      pct: Math.round((amt / totalSpent) * 100),
    }));

  const deltaPct =
    prevSpent > 0 ? Math.round(((totalSpent - prevSpent) / prevSpent) * 100) : null;
  const budgetPct =
    period === 'monthly' && monthlyBudget > 0
      ? Math.round((totalSpent / monthlyBudget) * 100)
      : null;

  // Try Gemini for a natural, warm AI evaluation
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (apiKey) {
    const summaryData = {
      familyName,
      period: period === 'monthly' ? 'Tổng kết tháng' : 'Tổng kết tuần (7 ngày)',
      periodLabel,
      totalSpent: formatShortVnd(totalSpent),
      txCount,
      previousPeriodSpent: prevSpent > 0 ? formatShortVnd(prevSpent) : 'chưa có dữ liệu',
      changeVsPreviousPct: deltaPct !== null ? `${deltaPct > 0 ? '+' : ''}${deltaPct}%` : 'không rõ',
      monthlyBudget: monthlyBudget > 0 ? formatShortVnd(monthlyBudget) : null,
      budgetUsedPct: budgetPct !== null ? `${budgetPct}%` : null,
      topZones: topZones.map((z) => `${z.name}: ${formatShortVnd(z.amount)} (${z.pct}%)`),
    };

    const aiResult = await callGeminiPushSummary(
      apiKey,
      `Hãy tạo 1 push notification đánh giá chi tiêu dựa trên số liệu thật sau:\n${JSON.stringify(
        summaryData
      )}`
    );

    if (aiResult) {
      return {
        title: aiResult.title,
        body: aiResult.body,
        url: '/?report=ai',
        tag,
      };
    }
  }

  // Deterministic fallback when GEMINI_API_KEY is missing or Gemini times out
  const deltaText =
    deltaPct !== null
      ? ` (${deltaPct > 0 ? `+${deltaPct}%` : `${deltaPct}%`} so với ${period === 'monthly' ? 'tháng trước' : 'tuần trước'})`
      : '';
  const topZoneText = topZones[0]
    ? `, nhiều nhất ở ${topZones[0].name} (${topZones[0].pct}%)`
    : '';
  const budgetText = budgetPct !== null ? ` · Dùng ${budgetPct}% ngân sách.` : '.';

  return {
    title: period === 'monthly' ? `🤖 AI tổng kết ${periodLabel}` : '🤖 AI đánh giá chi tiêu tuần',
    body: `Nhà mình chi ${formatShortVnd(totalSpent)}${deltaText}${topZoneText}${budgetText} Chạm xem AI phân tích!`,
    url: '/?report=ai',
    tag,
  };
}
