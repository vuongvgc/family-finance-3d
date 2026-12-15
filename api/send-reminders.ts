import type { VercelRequest, VercelResponse } from '@vercel/node';
import { ensureSchema, getSql } from './_db.js';
import { convertLunar2Solar, convertSolar2Lunar } from './_lunar.js';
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

interface MaintenanceItemRow {
  id?: string;
  title?: string;
  category?: string;
  next_due_at?: string;
  remind_before_days?: number;
  estimated_cost?: number;
}

interface ImportantEventRow {
  id?: string;
  title?: string;
  category?: string;
  calendar?: 'solar' | 'lunar';
  day?: number;
  month?: number;
  start_year?: number;
  repeat_yearly?: boolean;
  remind_before_days?: number;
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
        f.recurring_templates,
        f.maintenance_items,
        f.important_events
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

    // Allow manual override for testing (?mode=ai-weekly, ?mode=ai-monthly, ?mode=maintenance, or ?mode=events)
    const mode = typeof req.query.mode === 'string' ? req.query.mode.trim() : '';
    const forceAiPeriod: 'weekly' | 'monthly' | null =
      mode === 'ai-monthly' ? 'monthly' : mode === 'ai-weekly' ? 'weekly' : null;
    const forceMaintenanceOnly = mode === 'maintenance';
    const forceEventsOnly = mode === 'events';
    const scheduledAiPeriod: 'weekly' | 'monthly' | null =
      forceMaintenanceOnly || forceEventsOnly
        ? null
        : forceAiPeriod || (isEndOfMonthVn ? 'monthly' : isSundayVn ? 'weekly' : null);

    const todayStartUtc = new Date(
      Date.UTC(vnYear, vnMonth, todayVnDay, 0, 0, 0) - vnOffsetMs
    );

    const familyIds = Array.from(new Set(subs.map((s) => String(s.family_id))));
    let sent = 0;
    let skipped = 0;
    let removed = 0;
    let aiSent = 0;
    let maintenanceSent = 0;
    let eventsSent = 0;

    // 1. Daily 21:00 expense reminder (skip if manual test mode)
    if (!forceAiPeriod && !forceMaintenanceOnly && !forceEventsOnly) {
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

    // 3. Maintenance Schedule Due / Overdue Reminders (car, motorbike, AC, home appliances)
    if (!forceAiPeriod && !forceEventsOnly) {
      const todayStamp = `${vnYear}-${String(vnMonth + 1).padStart(2, '0')}-${String(todayVnDay).padStart(2, '0')}`;
      const todayUtcMs = Date.UTC(vnYear, vnMonth, todayVnDay);

      for (const famId of familyIds) {
        const famSubs = subs.filter((s) => String(s.family_id) === famId);
        if (famSubs.length === 0) continue;

        const rawItems = famSubs[0].maintenance_items;
        const items = Array.isArray(rawItems) ? (rawItems as MaintenanceItemRow[]) : [];
        if (items.length === 0) continue;

        const dueItems: Array<{ title: string; daysLeft: number; dueDateLabel: string }> = [];

        for (const item of items) {
          if (!item.title || !item.next_due_at) continue;
          const parts = String(item.next_due_at).split('-').map(Number);
          if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) continue;
          const dueUtcMs = Date.UTC(parts[0], parts[1] - 1, parts[2]);
          const daysLeft = Math.round((dueUtcMs - todayUtcMs) / 86_400_000);
          const remindBefore = Math.max(1, Number(item.remind_before_days) || 7);

          const shouldNotify = forceMaintenanceOnly
            ? daysLeft <= remindBefore
            : daysLeft === remindBefore ||
              daysLeft === 1 ||
              daysLeft === 0 ||
              (daysLeft < 0 && Math.abs(daysLeft) % 7 === 0);

          if (shouldNotify) {
            const dueDateLabel = `${String(parts[2]).padStart(2, '0')}/${String(parts[1]).padStart(2, '0')}`;
            dueItems.push({ title: item.title, daysLeft, dueDateLabel });
          }
        }

        if (dueItems.length === 0) continue;

        if (!forceMaintenanceOnly) {
          const claimed = await claimAlertKey(sql, famId, `maintenance-${todayStamp}`);
          if (!claimed) continue;
        }

        dueItems.sort((a, b) => a.daysLeft - b.daysLeft);
        const first = dueItems[0];
        const extra = dueItems.length > 1 ? ` (+${dueItems.length - 1} việc khác)` : '';

        let title = '🔧 Nhắc lịch bảo dưỡng';
        let body = '';
        if (first.daysLeft < 0) {
          title = '⚠️ Lịch bảo dưỡng đã quá hạn';
          body = `${first.title} đã quá hạn ${Math.abs(first.daysLeft)} ngày (hạn ${first.dueDateLabel})${extra}. Chạm để xem & cập nhật!`;
        } else if (first.daysLeft === 0) {
          title = '🔧 Hôm nay đến hạn bảo dưỡng';
          body = `${first.title} đến hạn hôm nay (${first.dueDateLabel})${extra}. Chạm để đánh dấu đã xong & ghi chi phí!`;
        } else {
          body = `${first.title} còn ${first.daysLeft} ngày nữa đến hạn (${first.dueDateLabel})${extra}. Chạm để xem lịch bảo dưỡng!`;
        }

        const pushTargets: PushSubRow[] = famSubs.map((s) => ({
          id: String(s.id),
          endpoint: String(s.endpoint),
          p256dh: String(s.p256dh),
          auth: String(s.auth),
        }));

        const result = await sendPushToSubscriptions(sql, pushTargets, {
          title,
          body,
          url: '/?maintenance=1',
          tag: `maintenance-${famId}-${todayStamp}`,
        });
        maintenanceSent += result.sent;
        removed += result.removed;
      }
    }

    // 4. Important Family Events & Anniversaries Push (Solar & Vietnamese Lunar)
    if (!forceAiPeriod && !forceMaintenanceOnly) {
      const todayStamp = `${vnYear}-${String(vnMonth + 1).padStart(2, '0')}-${String(todayVnDay).padStart(2, '0')}`;
      const todayUtcMs = Date.UTC(vnYear, vnMonth, todayVnDay);
      const todayLunar = convertSolar2Lunar(todayVnDay, vnMonth + 1, vnYear, 7);

      const toUtcMs = (y: number, m: number, d: number) => {
        const maxD = new Date(Date.UTC(y, m, 0)).getUTCDate();
        return Date.UTC(y, m - 1, Math.min(d, maxD));
      };

      for (const famId of familyIds) {
        const famSubs = subs.filter((s) => String(s.family_id) === famId);
        if (famSubs.length === 0) continue;

        const rawEvents = famSubs[0].important_events;
        const events = Array.isArray(rawEvents) ? (rawEvents as ImportantEventRow[]) : [];
        if (events.length === 0) continue;

        const upcoming: Array<{
          title: string;
          category: string;
          daysLeft: number;
          dateLabel: string;
          milestone?: number;
        }> = [];

        for (const evt of events) {
          if (!evt.title || !evt.day || !evt.month) continue;
          const repeat = evt.repeat_yearly !== false;
          let targetYear = vnYear;
          let targetMonth = Number(evt.month);
          let targetDay = Number(evt.day);

          if (evt.calendar === 'lunar') {
            if (!repeat && evt.start_year) {
              const s = convertLunar2Solar(targetDay, targetMonth, Number(evt.start_year), 7);
              targetYear = s.year;
              targetMonth = s.month;
              targetDay = s.day;
            } else {
              let chosen = convertLunar2Solar(targetDay, targetMonth, todayLunar.year, 7);
              if (toUtcMs(chosen.year, chosen.month, chosen.day) < todayUtcMs) {
                chosen = convertLunar2Solar(targetDay, targetMonth, todayLunar.year + 1, 7);
              }
              targetYear = chosen.year;
              targetMonth = chosen.month;
              targetDay = chosen.day;
            }
          } else {
            if (!repeat && evt.start_year) {
              targetYear = Number(evt.start_year);
            } else if (toUtcMs(vnYear, targetMonth, targetDay) < todayUtcMs) {
              targetYear = vnYear + 1;
            }
          }

          const daysLeft = Math.round(
            (toUtcMs(targetYear, targetMonth, targetDay) - todayUtcMs) / 86_400_000
          );
          if (daysLeft < 0) continue;

          const remindBefore = Math.max(1, Number(evt.remind_before_days) || 7);
          const shouldNotify = forceEventsOnly
            ? daysLeft <= remindBefore
            : daysLeft === remindBefore || daysLeft === 3 || daysLeft === 1 || daysLeft === 0;

          if (shouldNotify) {
            const milestone =
              repeat && evt.start_year && targetYear > Number(evt.start_year)
                ? targetYear - Number(evt.start_year)
                : undefined;
            const dateLabel = `${String(targetDay).padStart(2, '0')}/${String(targetMonth).padStart(2, '0')}`;
            upcoming.push({
              title: evt.title,
              category: evt.category || 'other',
              daysLeft,
              dateLabel,
              milestone,
            });
          }
        }

        if (upcoming.length === 0) continue;

        if (!forceEventsOnly) {
          const claimed = await claimAlertKey(sql, famId, `events-${todayStamp}`);
          if (!claimed) continue;
        }

        upcoming.sort((a, b) => a.daysLeft - b.daysLeft);
        const first = upcoming[0];
        const extra = upcoming.length > 1 ? ` (+${upcoming.length - 1} sự kiện khác)` : '';
        const emoji =
          first.category === 'birthday'
            ? '🎂'
            : first.category === 'anniversary'
              ? '💕'
              : first.category === 'memorial'
                ? '🕯️'
                : first.category === 'health'
                  ? '💉'
                  : '📅';

        const milestoneText = first.milestone
          ? first.category === 'birthday'
            ? ` (tròn ${first.milestone} tuổi)`
            : first.category === 'anniversary'
              ? ` (${first.milestone} năm)`
              : ''
          : '';

        const title =
          first.daysLeft === 0
            ? `${emoji} Hôm nay: ${first.title}!`
            : `${emoji} Sắp đến: ${first.title}`;
        const body =
          first.daysLeft === 0
            ? `Hôm nay (${first.dateLabel}) là ${first.title}${milestoneText}${extra}. Chạm để xem chi tiết!`
            : `Còn ${first.daysLeft} ngày nữa (${first.dateLabel}): ${first.title}${milestoneText}${extra}. Kịp chuẩn bị nhé!`;

        const pushTargets: PushSubRow[] = famSubs.map((s) => ({
          id: String(s.id),
          endpoint: String(s.endpoint),
          p256dh: String(s.p256dh),
          auth: String(s.auth),
        }));

        const result = await sendPushToSubscriptions(sql, pushTargets, {
          title,
          body,
          url: '/?events=1',
          tag: `events-${famId}-${todayStamp}`,
        });
        eventsSent += result.sent;
        removed += result.removed;
      }
    }

    return res.status(200).json({
      ok: true,
      total: subs.length,
      sent,
      aiSent,
      maintenanceSent,
      eventsSent,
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
