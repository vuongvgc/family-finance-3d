import type { VercelRequest, VercelResponse } from '@vercel/node';
import crypto from 'node:crypto';
import { ensureSchema, getSql, verifyFamilyToken } from './_db.js';
import {
  generateAiDigestNotification,
  getVapidConfig,
  sendPushToSubscriptions,
  type PushSubRow,
} from './_push.js';
import {
  buildWeatherPushPayload,
  getOrSyncWeather,
  type StoredFamilyWeatherLocation,
} from './_weather.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  try {
    const vapid = getVapidConfig();

    // GET /api/push — Return VAPID public key + optional subscription status
    if (req.method === 'GET') {
      const endpoint = typeof req.query.endpoint === 'string' ? req.query.endpoint.trim() : '';
      const token =
        typeof req.headers['x-family-token'] === 'string'
          ? req.headers['x-family-token']
          : undefined;
      const familyId = verifyFamilyToken(token);

      if (endpoint && familyId) {
        await ensureSchema();
        const sql = getSql();
        const rows = await sql`
          select member_id, remind_if_logged, budget_alerts, ai_digest, weather_alerts
          from push_subscriptions
          where family_id = ${familyId} and endpoint = ${endpoint}
          limit 1
        `;
        return res.status(200).json({
          configured: vapid.configured,
          publicKey: vapid.publicKey,
          subscribed: rows.length > 0,
          member_id: rows[0]?.member_id ?? 'all',
          remind_if_logged: Boolean(rows[0]?.remind_if_logged),
          budget_alerts: rows.length > 0 ? Boolean(rows[0]?.budget_alerts) : true,
          ai_digest: rows.length > 0 ? Boolean(rows[0]?.ai_digest) : true,
          weather_alerts: rows.length > 0 ? Boolean(rows[0]?.weather_alerts) : true,
        });
      }

      return res.status(200).json({
        configured: vapid.configured,
        publicKey: vapid.publicKey,
      });
    }

    const token =
      typeof req.headers['x-family-token'] === 'string'
        ? req.headers['x-family-token']
        : undefined;
    const familyId = verifyFamilyToken(token);
    if (!familyId) {
      return res.status(401).json({ error: 'Phiên đăng nhập gia đình không hợp lệ.' });
    }

    await ensureSchema();
    const sql = getSql();

    // POST /api/push — Subscribe, update preference, or send a test / AI / weather test notification
    if (req.method === 'POST') {
      const body = (req.body ?? {}) as {
        action?: 'subscribe' | 'test' | 'test_ai' | 'test_weather';
        member_id?: string;
        remind_if_logged?: boolean;
        budget_alerts?: boolean;
        ai_digest?: boolean;
        weather_alerts?: boolean;
        city?: string;
        lat?: number;
        lon?: number;
        name?: string;
        endpoint?: string;
        subscription?: {
          endpoint?: string;
          keys?: { p256dh?: string; auth?: string };
        };
      };

      if (body.action === 'test' || body.action === 'test_ai' || body.action === 'test_weather') {
        if (!vapid.configured) {
          return res.status(503).json({
            error: 'Chưa cấu hình VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY trên Vercel.',
          });
        }

        const targetEndpoint = (body.endpoint || '').trim();
        const rows = (
          targetEndpoint
            ? await sql`
                select id, endpoint, p256dh, auth
                from push_subscriptions
                where family_id = ${familyId} and endpoint = ${targetEndpoint}
                limit 1
              `
            : await sql`
                select id, endpoint, p256dh, auth
                from push_subscriptions
                where family_id = ${familyId}
                limit 5
              `
        ) as PushSubRow[];

        if (rows.length === 0) {
          return res.status(404).json({ error: 'Thiết bị này chưa bật thông báo.' });
        }

        let payload;
        if (body.action === 'test_ai') {
          payload = await generateAiDigestNotification(
            sql,
            familyId,
            'weekly',
            new Date(Date.now() + 7 * 60 * 60 * 1000)
          );
        } else if (body.action === 'test_weather') {
          const famRows = await sql`
            select weather_location
            from families
            where id = ${familyId}
            limit 1
          `;
          const storedLoc = (famRows[0]?.weather_location ||
            null) as StoredFamilyWeatherLocation | null;
          const target =
            typeof body.lat === 'number' && typeof body.lon === 'number'
              ? { lat: body.lat, lon: body.lon, name: body.name }
              : storedLoc || body.city;
          const { weather } = await getOrSyncWeather(target, { forceSync: false });
          payload = buildWeatherPushPayload(weather);
        } else {
          payload = {
            title: '🔔 Test thông báo thành công!',
            body: 'Từ nay app sẽ gửi bản tin thời tiết 06:00 sáng, nhắc ghi chi tiêu 21:00 tối, cảnh báo ngân sách & AI đánh giá tuần/tháng.',
            url: '/?quick=1',
            tag: 'test-reminder',
          };
        }

        const { sent } = await sendPushToSubscriptions(sql, rows, payload);
        if (sent === 0) {
          return res.status(410).json({
            error: 'Đăng ký thông báo đã hết hạn, vui lòng tắt rồi bật lại.',
          });
        }
        return res.status(200).json({ ok: true, sent });
      }

      const sub = body.subscription;
      const endpoint = (sub?.endpoint || '').trim();
      const p256dh = (sub?.keys?.p256dh || '').trim();
      const auth = (sub?.keys?.auth || '').trim();
      if (!endpoint || !p256dh || !auth) {
        return res.status(400).json({ error: 'Thiếu thông tin đăng ký Push Notification.' });
      }

      const memberId = (body.member_id || 'all').trim() || 'all';
      const remindIfLogged = Boolean(body.remind_if_logged);
      const budgetAlerts = body.budget_alerts !== false;
      const aiDigest = body.ai_digest !== false;
      const weatherAlerts = body.weather_alerts !== false;

      await sql`
        insert into push_subscriptions (
          id, family_id, member_id, endpoint, p256dh, auth,
          remind_if_logged, budget_alerts, ai_digest, weather_alerts, updated_at
        )
        values (
          ${crypto.randomUUID()}, ${familyId}, ${memberId}, ${endpoint}, ${p256dh}, ${auth},
          ${remindIfLogged}, ${budgetAlerts}, ${aiDigest}, ${weatherAlerts}, now()
        )
        on conflict (endpoint) do update set
          family_id = excluded.family_id,
          member_id = excluded.member_id,
          p256dh = excluded.p256dh,
          auth = excluded.auth,
          remind_if_logged = excluded.remind_if_logged,
          budget_alerts = excluded.budget_alerts,
          ai_digest = excluded.ai_digest,
          weather_alerts = excluded.weather_alerts,
          updated_at = now()
      `;

      return res.status(200).json({ ok: true });
    }

    // DELETE /api/push — Unsubscribe this device
    if (req.method === 'DELETE') {
      const body = (req.body ?? {}) as { endpoint?: string };
      const endpoint = (body.endpoint || '').trim();
      if (!endpoint) {
        return res.status(400).json({ error: 'Thiếu endpoint.' });
      }
      await sql`
        delete from push_subscriptions
        where family_id = ${familyId} and endpoint = ${endpoint}
      `;
      return res.status(200).json({ ok: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('[api/push]', err);
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Lỗi máy chủ thông báo.',
    });
  }
}
