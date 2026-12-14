import type { VercelRequest, VercelResponse } from '@vercel/node';
import crypto from 'node:crypto';
import webpush from 'web-push';
import { ensureSchema, getSql, verifyFamilyToken } from './_db.js';

function getVapidConfig() {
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
          select member_id, remind_if_logged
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

    // POST /api/push — Subscribe, update preference, or send a test notification
    if (req.method === 'POST') {
      const body = (req.body ?? {}) as {
        action?: 'subscribe' | 'test';
        member_id?: string;
        remind_if_logged?: boolean;
        endpoint?: string;
        subscription?: {
          endpoint?: string;
          keys?: { p256dh?: string; auth?: string };
        };
      };

      if (body.action === 'test') {
        if (!vapid.configured || !vapid.publicKey || !vapid.privateKey) {
          return res.status(503).json({
            error: 'Chưa cấu hình VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY trên Vercel.',
          });
        }
        webpush.setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey);

        const targetEndpoint = (body.endpoint || '').trim();
        const rows = targetEndpoint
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
            `;

        if (rows.length === 0) {
          return res.status(404).json({ error: 'Thiết bị này chưa bật thông báo.' });
        }

        const payload = JSON.stringify({
          title: '🔔 Test thông báo thành công!',
          body: 'Từ nay 21:00 mỗi tối app sẽ nhắc bạn ghi chi tiêu nếu hôm đó chưa ghi gì.',
          url: '/?quick=1',
          tag: 'test-reminder',
        });

        let sent = 0;
        for (const row of rows) {
          try {
            await webpush.sendNotification(
              {
                endpoint: String(row.endpoint),
                keys: { p256dh: String(row.p256dh), auth: String(row.auth) },
              },
              payload
            );
            sent += 1;
          } catch (err: unknown) {
            const statusCode = (err as { statusCode?: number })?.statusCode;
            if (statusCode === 404 || statusCode === 410) {
              await sql`delete from push_subscriptions where id = ${String(row.id)}`;
            }
          }
        }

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

      await sql`
        insert into push_subscriptions (id, family_id, member_id, endpoint, p256dh, auth, remind_if_logged, updated_at)
        values (${crypto.randomUUID()}, ${familyId}, ${memberId}, ${endpoint}, ${p256dh}, ${auth}, ${remindIfLogged}, now())
        on conflict (endpoint) do update set
          family_id = excluded.family_id,
          member_id = excluded.member_id,
          p256dh = excluded.p256dh,
          auth = excluded.auth,
          remind_if_logged = excluded.remind_if_logged,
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
