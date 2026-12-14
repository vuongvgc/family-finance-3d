import type { VercelRequest, VercelResponse } from '@vercel/node';
import webpush from 'web-push';
import { ensureSchema, getSql } from './_db.js';

interface RecurringTemplateRow {
  tx_type?: string;
  due_day?: number;
  note?: string;
  amount?: number;
}

function formatShortVnd(amount: number): string {
  if (amount >= 1_000_000) {
    const m = amount / 1_000_000;
    return `${Number.isInteger(m) ? m : m.toFixed(1)}tr`;
  }
  if (amount >= 1_000) {
    return `${Math.round(amount / 1_000)}k`;
  }
  return `${amount}đ`;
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

  const publicKey = (process.env.VAPID_PUBLIC_KEY || '').trim();
  const privateKey = (process.env.VAPID_PRIVATE_KEY || '').trim();
  const subject = (process.env.VAPID_SUBJECT || 'mailto:admin@family-finance-3d.app').trim();

  if (!publicKey || !privateKey) {
    return res.status(200).json({
      ok: false,
      skipped: true,
      reason: 'VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY chưa được cấu hình.',
    });
  }

  try {
    await ensureSchema();
    const sql = getSql();
    webpush.setVapidDetails(subject, publicKey, privateKey);

    const subs = await sql`
      select
        ps.id,
        ps.family_id,
        ps.member_id,
        ps.endpoint,
        ps.p256dh,
        ps.auth,
        ps.remind_if_logged,
        f.family_name,
        f.recurring_templates
      from push_subscriptions ps
      join families f on f.id = ps.family_id
    `;

    if (subs.length === 0) {
      return res.status(200).json({ ok: true, total: 0, sent: 0, skipped: 0, removed: 0 });
    }

    // Compute start of today in Vietnam Time (UTC+7)
    const vnOffsetMs = 7 * 60 * 60 * 1000;
    const nowVn = new Date(Date.now() + vnOffsetMs);
    const todayVnDay = nowVn.getUTCDate();
    const todayStartUtc = new Date(
      Date.UTC(nowVn.getUTCFullYear(), nowVn.getUTCMonth(), nowVn.getUTCDate(), 0, 0, 0) -
        vnOffsetMs
    );

    // Fetch today's expense transactions across all subscribed families
    const familyIds = Array.from(new Set(subs.map((s) => String(s.family_id))));
    const todayTxs = await sql`
      select family_id, member_id, amount
      from transactions
      where family_id = any(${familyIds})
        and tx_type <> 'income'
        and zone <> 'income'
        and spent_at >= ${todayStartUtc.toISOString()}
    `;

    let sent = 0;
    let skipped = 0;
    let removed = 0;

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

      // Check upcoming bills due today or tomorrow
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

      const payload = JSON.stringify({
        title,
        body,
        url: '/?quick=1',
        tag: `daily-reminder-${famId}`,
      });

      try {
        await webpush.sendNotification(
          {
            endpoint: String(sub.endpoint),
            keys: { p256dh: String(sub.p256dh), auth: String(sub.auth) },
          },
          payload
        );
        sent += 1;
      } catch (err: unknown) {
        const statusCode = (err as { statusCode?: number })?.statusCode;
        if (statusCode === 404 || statusCode === 410) {
          await sql`delete from push_subscriptions where id = ${String(sub.id)}`;
          removed += 1;
        } else {
          console.error('[api/send-reminders] push failed:', err);
        }
      }
    }

    return res.status(200).json({
      ok: true,
      total: subs.length,
      sent,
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
