import type { VercelRequest, VercelResponse } from '@vercel/node';
import { ensureSchema, getSql } from './_db.js';
import {
  claimAlertKey,
  formatShortVnd,
  generateAiDigestNotification,
  getVapidConfig,
  sendPushToSubscriptions,
  type PushSubRow,
} from './_push.js';

interface RecurringTemplateRow {
  tx_type?: string;
  due_day?: number;
  note?: string;
  amount?: number;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const cronSecret = (process.env.CRON_SECRET || '').trim();
  if (cronSecret) {
    const authHeader = req.headers.authorization || '';
    if (authHeader !== `Bearer ${cronSecret}`) {
      return res.status(401).json({ error: 'Unauthorized cron request' });
    }
  }

  const vapid = getVapidConfig();
  if (!vapid.configured) {
    return res.status(200).json({
      ok: false,
      skipped: true,
      reason: 'VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY chưa được cấu hình.',
    });
  }

  try {
    await ensureSchema();
    const sql = getSql();

    const subs = await sql`
      select
        ps.id,
        ps.family_id,
        ps.member_id,
        ps.endpoint,
        ps.p256dh,
        ps.auth,
        ps.remind_if_logged,
        ps.ai_digest,
        f.family_name,
        f.recurring_templates
      from push_subscriptions ps
      join families f on f.id = ps.family_id
    `;

    if (subs.length === 0) {
      return res.status(200).json({
        ok: true,
        total: 0,
        sent: 0,
        aiSent: 0,
        skipped: 0,
        removed: 0,
      });
    }

    // Compute current date & start of today in Vietnam Time (UTC+7)
    const vnOffsetMs = 7 * 60 * 60 * 1000;
    const nowVn = new Date(Date.now() + vnOffsetMs);
    const vnYear = nowVn.getUTCFullYear();
    const vnMonth = nowVn.getUTCMonth(); // 0-indexed
    const todayVnDay = nowVn.getUTCDate();
    const tomorrowVn = new Date(Date.UTC(vnYear, vnMonth, todayVnDay + 1));
    const isEndOfMonthVn = tomorrowVn.getUTCDate() === 1;
    const isSundayVn = nowVn.getUTCDay() === 0;

    // Allow manual override for testing (?mode=ai-weekly or ?mode=ai-monthly)
    const mode = typeof req.query.mode === 'string' ? req.query.mode.trim() : '';
    const forceAiPeriod: 'weekly' | 'monthly' | null =
      mode === 'ai-monthly' ? 'monthly' : mode === 'ai-weekly' ? 'weekly' : null;
    const scheduledAiPeriod: 'weekly' | 'monthly' | null =
      forceAiPeriod || (isEndOfMonthVn ? 'monthly' : isSundayVn ? 'weekly' : null);

    const todayStartUtc = new Date(
      Date.UTC(vnYear, vnMonth, todayVnDay, 0, 0, 0) - vnOffsetMs
    );

    const familyIds = Array.from(new Set(subs.map((s) => String(s.family_id))));
    let sent = 0;
    let skipped = 0;
    let removed = 0;
    let aiSent = 0;

    // 1. Daily 21:00 expense reminder (skip if manual AI-only test mode)
    if (!forceAiPeriod) {
      const todayTxs = await sql`
        select family_id, member_id, amount
        from transactions
        where family_id = any(${familyIds})
          and tx_type <> 'income'
          and zone <> 'income'
          and spent_at >= ${todayStartUtc.toISOString()}
      `;

      for (const sub of subs) {
        const famId = String(sub.family_id);
        const memberId = String(sub.member_id || 'all');
        const remindIfLogged = Boolean(sub.remind_if_logged);

        const matchingTxs = todayTxs.filter(
          (t) =>
            String(t.family_id) === famId &&
            (memberId === 'all' ? true : String(t.member_id) === memberId)
        );
        const txCount = matchingTxs.length;
        const totalToday = matchingTxs.reduce((sum, t) => sum + Number(t.amount || 0), 0);

        const templates = Array.isArray(sub.recurring_templates)
          ? (sub.recurring_templates as RecurringTemplateRow[])
          : [];
        const upcomingBill = templates.find(
          (tpl) =>
            tpl.tx_type === 'expense' &&
            typeof tpl.due_day === 'number' &&
            tpl.due_day >= todayVnDay &&
            tpl.due_day <= todayVnDay + 1
        );
        const billSuffix = upcomingBill?.note
          ? ` • Nhắc: ${upcomingBill.note} (ngày ${upcomingBill.due_day})`
          : '';

        let title = '';
        let body = '';

        if (txCount === 0) {
          title = '💸 Nhắc ghi chi tiêu tối nay';
          body = `Hôm nay chưa thấy ghi khoản nào! Chạm để ghi nhanh trong 5 giây.${billSuffix}`;
        } else if (remindIfLogged) {
          title = '📊 Tổng kết chi tiêu hôm nay';
          body = `Hôm nay đã ghi ${txCount} khoản (${formatShortVnd(totalToday)}). Chạm nếu còn sót khoản nào nhé!${billSuffix}`;
        } else if (upcomingBill?.note) {
          title = '🔔 Nhắc khoản cố định sắp đến hạn';
          body = `${upcomingBill.note} đến hạn ngày ${upcomingBill.due_day}. Chạm để xem & ghi nhận.`;
        } else {
          skipped += 1;
          continue;
        }

        const result = await sendPushToSubscriptions(
          sql,
          [
            {
              id: String(sub.id),
              endpoint: String(sub.endpoint),
              p256dh: String(sub.p256dh),
              auth: String(sub.auth),
            },
          ],
          {
            title,
            body,
            url: '/?quick=1',
            tag: `daily-reminder-${famId}`,
          }
        );
        sent += result.sent;
        removed += result.removed;
      }
    }

    // 2. Weekly (Sunday) or End-of-Month AI Spending Evaluation Push
    if (scheduledAiPeriod) {
      const dateStamp = `${vnYear}-${String(vnMonth + 1).padStart(2, '0')}-${String(todayVnDay).padStart(2, '0')}`;
      const alertKey =
        scheduledAiPeriod === 'monthly'
          ? `ai-monthly-${vnYear}-${String(vnMonth + 1).padStart(2, '0')}`
          : `ai-weekly-${dateStamp}`;

      for (const famId of familyIds) {
        const aiSubs: PushSubRow[] = subs
          .filter((s) => String(s.family_id) === famId && Boolean(s.ai_digest))
          .map((s) => ({
            id: String(s.id),
            endpoint: String(s.endpoint),
            p256dh: String(s.p256dh),
            auth: String(s.auth),
          }));

        if (aiSubs.length === 0) continue;

        // Deduplicate scheduled runs (bypass dedup when manual ?mode= is explicitly used)
        if (!forceAiPeriod) {
          const claimed = await claimAlertKey(sql, famId, alertKey);
          if (!claimed) continue;
        }

        try {
          const aiPayload = await generateAiDigestNotification(
            sql,
            famId,
            scheduledAiPeriod,
            nowVn
          );
          const result = await sendPushToSubscriptions(sql, aiSubs, aiPayload);
          aiSent += result.sent;
          removed += result.removed;
        } catch (aiErr) {
          console.error('[api/send-reminders] AI digest error:', aiErr);
        }
      }
    }

    return res.status(200).json({
      ok: true,
      total: subs.length,
      sent,
      aiSent,
      aiPeriod: scheduledAiPeriod,
      skipped,
      removed,
    });
  } catch (err) {
    console.error('[api/send-reminders]', err);
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Lỗi gửi thông báo nhắc nhở.',
    });
  }
}
