import type { VercelRequest, VercelResponse } from '@vercel/node';
import { ensureSchema, getDatabaseUrl, getSql } from './_db.js';
import {
  claimAlertKey,
  getVapidConfig,
  sendPushToSubscriptions,
  type PushSubRow,
} from './_push.js';
import {
  buildWeatherPushPayload,
  getOrSyncWeather,
  resolveWeatherTarget,
  type StoredFamilyWeatherLocation,
  type WeatherLocationInput,
  type WeatherRow,
} from './_weather.js';

function parseOptionalNumber(raw: unknown): number | undefined {
  if (raw === undefined || raw === null || raw === '') return undefined;
  const n = Number(raw);
  return Number.isFinite(n) ? n : undefined;
}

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

  const body = (req.method === 'POST' ? req.body ?? {} : {}) as {
    city?: string;
    lat?: number;
    lon?: number;
    name?: string;
  };

  const targetInput: WeatherLocationInput = {
    city:
      typeof body.city === 'string'
        ? body.city
        : typeof req.query.city === 'string'
          ? req.query.city
          : undefined,
    lat: parseOptionalNumber(body.lat ?? req.query.lat),
    lon: parseOptionalNumber(body.lon ?? req.query.lon),
    name:
      typeof body.name === 'string'
        ? body.name
        : typeof req.query.name === 'string'
          ? req.query.name
          : undefined,
  };

  try {
    const result = await getOrSyncWeather(targetInput, {
      forceSync: isCronSync,
      isManual: isManualSync,
    });

    let pushSent = 0;
    let pushRemoved = 0;
    let pushSkippedReason: string | undefined;

    // 06:00 AM daily weather push notification (triggered by Vercel Cron /api/weather?sync=1&notify=1)
    // Uses each family's saved weather_location (GPS or city preset), falling back to default WEATHER_CITY / hcm.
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
          select
            ps.id,
            ps.family_id,
            ps.endpoint,
            ps.p256dh,
            ps.auth,
            f.weather_location
          from push_subscriptions ps
          join families f on f.id = ps.family_id
          where ps.weather_alerts = true
        `;

        if (subs.length > 0) {
          const vnOffsetMs = 7 * 60 * 60 * 1000;
          const nowVn = new Date(Date.now() + vnOffsetMs);
          const todayStamp = `${nowVn.getUTCFullYear()}-${String(nowVn.getUTCMonth() + 1).padStart(2, '0')}-${String(nowVn.getUTCDate()).padStart(2, '0')}`;
          const alertKey = `weather-morning-${todayStamp}`;

          // Deduplicate weather fetches across families sharing the same location_key
          const weatherByLocationKey = new Map<string, WeatherRow>();
          weatherByLocationKey.set(result.weather.location_key, result.weather);

          const familyIds = Array.from(new Set(subs.map((s) => String(s.family_id))));
          for (const famId of familyIds) {
            if (!forceNotify) {
              const claimed = await claimAlertKey(sql, famId, alertKey);
              if (!claimed) continue;
            }

            const famRows = subs.filter((s) => String(s.family_id) === famId);
            const famWeatherLoc = (famRows[0]?.weather_location ||
              null) as StoredFamilyWeatherLocation | null;

            let famWeather = result.weather;
            if (famWeatherLoc) {
              try {
                const target = await resolveWeatherTarget(famWeatherLoc);
                const cachedInRun = weatherByLocationKey.get(target.key);
                if (cachedInRun) {
                  famWeather = cachedInRun;
                } else {
                  const synced = await getOrSyncWeather(famWeatherLoc, { forceSync: true });
                  weatherByLocationKey.set(synced.weather.location_key, synced.weather);
                  famWeather = synced.weather;
                }
              } catch (famErr) {
                console.warn('[api/weather] Family weather fetch failed, using default:', famErr);
              }
            }

            const payload = buildWeatherPushPayload(famWeather);
            const famSubs: PushSubRow[] = famRows.map((s) => ({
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
