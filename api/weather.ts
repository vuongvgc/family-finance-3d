import type { VercelRequest, VercelResponse } from '@vercel/node';
import { ensureSchema, getDatabaseUrl, getSql } from './_db.js';
import {
  claimAlertKey,
  getVapidConfig,
  sendPushToSubscriptions,
  type PushSubRow,
} from './_push.js';
import { buildWeatherPushPayload, getOrSyncWeather } from './_weather.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const isCronSync = req.method === 'GET' && req.query.sync === '1';
  const wantsNotify = req.query.notify === '1';
  const forceNotify = req.query.force === '1';
  const isManualSync = req.method === 'POST';

  // Protect scheduled cron endpoint if CRON_SECRET is configured
  if (isCronSync || wantsNotify) {
    const cronSecret = (process.env.CRON_SECRET || '').trim();
    if (cronSecret) {
      const authHeader = req.headers.authorization || '';
      if (authHeader !== `Bearer ${cronSecret}`) {
        return res.status(401).json({ error: 'Unauthorized cron request' });
      }
    }
  }

  const cityFromQuery = typeof req.query.city === 'string' ? req.query.city : undefined;
  const cityFromBody =
    req.method === 'POST' && req.body && typeof (req.body as { city?: unknown }).city === 'string'
      ? (req.body as { city: string }).city
      : undefined;
  const cityKey = cityFromBody || cityFromQuery;

  try {
    const result = await getOrSyncWeather(cityKey, {
      forceSync: isCronSync,
      isManual: isManualSync,
    });

    let pushSent = 0;
    let pushRemoved = 0;
    let pushSkippedReason: string | undefined;

    // 06:00 AM daily weather push notification (triggered by Vercel Cron /api/weather?sync=1&notify=1)
    if (wantsNotify) {
      const vapid = getVapidConfig();
      if (!vapid.configured) {
        pushSkippedReason = 'VAPID chưa được cấu hình.';
      } else if (!getDatabaseUrl()) {
        pushSkippedReason = 'DATABASE_URL chưa được cấu hình.';
      } else {
        await ensureSchema();
        const sql = getSql();

        const subs = await sql`
          select id, family_id, endpoint, p256dh, auth, weather_alerts
          from push_subscriptions
          where weather_alerts = true
        `;

        if (subs.length > 0) {
          const vnOffsetMs = 7 * 60 * 60 * 1000;
          const nowVn = new Date(Date.now() + vnOffsetMs);
          const todayStamp = `${nowVn.getUTCFullYear()}-${String(nowVn.getUTCMonth() + 1).padStart(2, '0')}-${String(nowVn.getUTCDate()).padStart(2, '0')}`;
          const alertKey = `weather-morning-${todayStamp}`;
          const payload = buildWeatherPushPayload(result.weather);

          const familyIds = Array.from(new Set(subs.map((s) => String(s.family_id))));
          for (const famId of familyIds) {
            if (!forceNotify) {
              const claimed = await claimAlertKey(sql, famId, alertKey);
              if (!claimed) continue;
            }
            const famSubs: PushSubRow[] = subs
              .filter((s) => String(s.family_id) === famId)
              .map((s) => ({
                id: String(s.id),
                endpoint: String(s.endpoint),
                p256dh: String(s.p256dh),
                auth: String(s.auth),
              }));

            const sentRes = await sendPushToSubscriptions(sql, famSubs, payload);
            pushSent += sentRes.sent;
            pushRemoved += sentRes.removed;
          }
        }
      }
    }

    return res.status(200).json({
      ok: true,
      synced: result.synced,
      fallback: result.fallback || false,
      warning: result.warning,
      weather: result.weather,
      ...(wantsNotify
        ? {
            notify: {
              sent: pushSent,
              removed: pushRemoved,
              skippedReason: pushSkippedReason,
            },
          }
        : {}),
    });
  } catch (err) {
    console.error('[api/weather]', err);
    return res.status(502).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Không thể lấy dữ liệu thời tiết lúc này.',
    });
  }
}
