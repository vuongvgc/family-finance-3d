import type { VercelRequest, VercelResponse } from '@vercel/node';
import crypto from 'node:crypto';
import {
  ensureSchema,
  getSql,
  hashIp,
  hashPin,
  isInviteCodeRequired,
  signFamilyToken,
  verifyFamilyToken,
  verifyPin,
} from './_db.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  try {
    await ensureSchema();
    const sql = getSql();

    // POST /api/family — Create or Join a family using Family Code + PIN
    if (req.method === 'POST') {
      const body = (req.body ?? {}) as {
        action?: 'create' | 'join';
        code?: string;
        name?: string;
        pin?: string;
        invite_code?: string;
        budget?: number;
        member_names?: Record<string, string>;
        recurring_templates?: unknown[];
      };

      const cleanCode = (body.code || '').trim().toUpperCase().replace(/\s+/g, '-');
      const cleanPin = (body.pin || '').trim();

      if (cleanCode.length < 4 || cleanPin.length < 4) {
        return res
          .status(400)
          .json({ error: 'Mã nhà mình và Mã PIN cần ít nhất 4 ký tự.' });
      }

      if (body.action === 'create') {
        // Layer 1: Optional Admin Invite Code lock (when ADMIN_INVITE_CODE is set in Vercel Env)
        if (isInviteCodeRequired()) {
          const expectedInvite = process.env.ADMIN_INVITE_CODE!.trim();
          const providedInvite = (body.invite_code || '').trim();
          if (!providedInvite || providedInvite !== expectedInvite) {
            await new Promise((r) => setTimeout(r, 500));
            return res.status(403).json({
              error: 'Mã mời tạo sổ không đúng. Vui lòng liên hệ chủ app để lấy mã mời!',
            });
          }
        }

        // Layer 2: Automatic IP Rate Limit (max 3 families / IP / 24h) + Global Cap (max 50 families)
        const forwarded = req.headers['x-forwarded-for'];
        const clientIp =
          (Array.isArray(forwarded) ? forwarded[0] : forwarded?.split(',')[0])?.trim() ||
          req.socket?.remoteAddress ||
          'unknown';
        const ipHash = hashIp(clientIp);

        const recentRegs = await sql`
          select count(*)::int as cnt
          from registration_logs
          where ip_hash = ${ipHash}
            and created_at > now() - interval '24 hours'
        `;
        if (Number(recentRegs[0]?.cnt || 0) >= 3) {
          return res.status(429).json({
            error: 'Mỗi thiết bị chỉ được tạo tối đa 3 sổ gia đình trong 24 giờ.',
          });
        }

        const totalFamilies = await sql`select count(*)::int as cnt from families`;
        if (Number(totalFamilies[0]?.cnt || 0) >= 50) {
          return res.status(429).json({
            error: 'Hệ thống đã đạt giới hạn số gia đình cho phép.',
          });
        }

        const existing = await sql`
          select id from families where family_code = ${cleanCode} limit 1
        `;
        if (existing.length > 0) {
          return res
            .status(409)
            .json({ error: `Mã "${cleanCode}" đã có gia đình khác dùng. Hãy chọn mã khác!` });
        }

        const id = crypto.randomUUID();
        const familyName = (body.name || '').trim() || `Gia đình ${cleanCode}`;
        const budget = Number(body.budget) > 0 ? Math.round(Number(body.budget)) : 25_000_000;
        const pinHash = hashPin(cleanPin);
        const memberNames = JSON.stringify(body.member_names ?? {});
        const recurringTemplates = JSON.stringify(body.recurring_templates ?? []);

        await sql`
          insert into families (id, family_code, family_name, pin_hash, monthly_budget, member_names, recurring_templates)
          values (${id}, ${cleanCode}, ${familyName}, ${pinHash}, ${budget}, ${memberNames}::jsonb, ${recurringTemplates}::jsonb)
        `;

        await sql`
          insert into registration_logs (id, ip_hash)
          values (${crypto.randomUUID()}, ${ipHash})
        `;

        const token = signFamilyToken(id);
        return res.status(200).json({
          token,
          family: {
            id,
            family_code: cleanCode,
            family_name: familyName,
            monthly_budget: budget,
            member_names: body.member_names ?? {},
            recurring_templates: body.recurring_templates ?? [],
          },
          transactions: [],
        });
      }

      if (body.action === 'join') {
        const rows = await sql`
          select id, family_code, family_name, pin_hash, monthly_budget, member_names, recurring_templates, dream_goal, debt_items, asset_items, maintenance_items, important_events, weather_location, monthly_closings, tet_plans, failed_attempts, locked_until
          from families
          where family_code = ${cleanCode}
          limit 1
        `;
        if (rows.length === 0) {
          await new Promise((r) => setTimeout(r, 450));
          return res.status(404).json({ error: `Không tìm thấy mã nhà "${cleanCode}".` });
        }

        const fam = rows[0];
        const lockedUntil = fam.locked_until ? new Date(String(fam.locked_until)) : null;
        if (lockedUntil && lockedUntil.getTime() > Date.now()) {
          const minsLeft = Math.max(1, Math.ceil((lockedUntil.getTime() - Date.now()) / 60000));
          return res.status(429).json({
            error: `Nhập sai PIN quá nhiều lần. Vui lòng thử lại sau ${minsLeft} phút.`,
          });
        }

        if (!verifyPin(cleanPin, String(fam.pin_hash))) {
          const nextFails = (Number(fam.failed_attempts) || 0) + 1;
          const shouldLock = nextFails >= 5;
          const lockDate = shouldLock ? new Date(Date.now() + 15 * 60 * 1000).toISOString() : null;

          await sql`
            update families
            set failed_attempts = ${shouldLock ? 0 : nextFails},
                locked_until = ${lockDate}
            where id = ${fam.id}
          `;

          await new Promise((r) => setTimeout(r, 500));

          if (shouldLock) {
            return res.status(429).json({
              error: 'Bạn đã nhập sai PIN 5 lần liên tiếp. Mã này tạm khóa trong 15 phút để bảo mật.',
            });
          }
          return res.status(401).json({
            error: `Mã PIN không chính xác (còn ${5 - nextFails} lần thử).`,
          });
        }

        // Reset failed attempts on successful login
        if (Number(fam.failed_attempts) > 0 || fam.locked_until) {
          await sql`
            update families
            set failed_attempts = 0, locked_until = null
            where id = ${fam.id}
          `;
        }

        const txs = await sql`
          select id, family_id, tx_type, payment_method, member_id, zone, category, amount, note, tet_year, spent_at
          from transactions
          where family_id = ${fam.id}
          order by spent_at desc
        `;

        const token = signFamilyToken(String(fam.id));
        return res.status(200).json({
          token,
          family: {
            id: fam.id,
            family_code: fam.family_code,
            family_name: fam.family_name,
            monthly_budget: Number(fam.monthly_budget) || 25_000_000,
            member_names: fam.member_names ?? {},
            recurring_templates: fam.recurring_templates ?? [],
            dream_goal: fam.dream_goal ?? null,
            debt_items: fam.debt_items ?? [],
            asset_items: fam.asset_items ?? [],
            maintenance_items: fam.maintenance_items ?? [],
            important_events: fam.important_events ?? [],
            weather_location: fam.weather_location ?? null,
            monthly_closings: fam.monthly_closings ?? {},
            tet_plans: fam.tet_plans ?? {},
          },
          transactions: txs.map((t) => ({
            ...t,
            amount: Number(t.amount),
            tet_year: t.tet_year != null ? Number(t.tet_year) : null,
          })),
        });
      }

      return res.status(400).json({ error: 'Hành động không hợp lệ.' });
    }

    // GET /api/family — Restore session & latest synced data via signed token
    if (req.method === 'GET') {
      const token = req.headers['x-family-token'] as string | undefined;
      const familyId = verifyFamilyToken(token);
      if (!familyId) {
        return res.status(401).json({ error: 'Phiên gia đình không hợp lệ.' });
      }

      const rows = await sql`
        select id, family_code, family_name, monthly_budget, member_names, recurring_templates, dream_goal, debt_items, asset_items, maintenance_items, important_events, weather_location, monthly_closings, tet_plans
        from families
        where id = ${familyId}
        limit 1
      `;
      if (rows.length === 0) {
        return res.status(404).json({ error: 'Không tìm thấy gia đình.' });
      }
      const fam = rows[0];

      const txs = await sql`
        select id, family_id, tx_type, payment_method, member_id, zone, category, amount, note, tet_year, spent_at
        from transactions
        where family_id = ${familyId}
        order by spent_at desc
      `;

      return res.status(200).json({
        family: {
          id: fam.id,
          family_code: fam.family_code,
          family_name: fam.family_name,
          monthly_budget: Number(fam.monthly_budget) || 25_000_000,
          member_names: fam.member_names ?? {},
          recurring_templates: fam.recurring_templates ?? [],
          dream_goal: fam.dream_goal ?? null,
          debt_items: fam.debt_items ?? [],
          asset_items: fam.asset_items ?? [],
          maintenance_items: fam.maintenance_items ?? [],
          important_events: fam.important_events ?? [],
          weather_location: fam.weather_location ?? null,
          monthly_closings: fam.monthly_closings ?? {},
          tet_plans: fam.tet_plans ?? {},
        },
        transactions: txs.map((t) => ({
          ...t,
          amount: Number(t.amount),
          tet_year: t.tet_year != null ? Number(t.tet_year) : null,
        })),
      });
    }

    // PATCH /api/family — Update family name, budget, member names, or recurring templates
    if (req.method === 'PATCH') {
      const token = req.headers['x-family-token'] as string | undefined;
      const familyId = verifyFamilyToken(token);
      if (!familyId) {
        return res.status(401).json({ error: 'Phiên gia đình không hợp lệ.' });
      }

      const body = (req.body ?? {}) as {
        family_name?: string;
        monthly_budget?: number;
        member_names?: Record<string, string>;
        recurring_templates?: unknown[];
        dream_goal?: { title: string; target: number };
        debt_items?: unknown[];
        asset_items?: unknown[];
        maintenance_items?: unknown[];
        important_events?: unknown[];
        weather_location?: Record<string, unknown> | null;
        monthly_closings?: Record<string, unknown>;
        tet_plans?: Record<string, unknown>;
      };

      const rows = await sql`
        select family_name, monthly_budget, member_names, recurring_templates, dream_goal, debt_items, asset_items, maintenance_items, important_events, weather_location, monthly_closings, tet_plans
        from families
        where id = ${familyId}
        limit 1
      `;
      if (rows.length === 0) {
        return res.status(404).json({ error: 'Không tìm thấy gia đình.' });
      }
      const cur = rows[0];

      const nextName = body.family_name?.trim() || String(cur.family_name);
      const nextBudget =
        body.monthly_budget && Number(body.monthly_budget) > 0
          ? Math.round(Number(body.monthly_budget))
          : Number(cur.monthly_budget);
      const nextMembers = JSON.stringify(body.member_names ?? cur.member_names ?? {});
      const nextRecurring = JSON.stringify(
        body.recurring_templates ?? cur.recurring_templates ?? []
      );
      const nextGoal = JSON.stringify(
        body.dream_goal ?? cur.dream_goal ?? { title: 'Chuyến đi chơi cả nhà', target: 15000000 }
      );
      const nextDebts = JSON.stringify(body.debt_items ?? cur.debt_items ?? []);
      const nextAssets = JSON.stringify(body.asset_items ?? cur.asset_items ?? []);
      const nextMaintenance = JSON.stringify(
        body.maintenance_items ?? cur.maintenance_items ?? []
      );
      const nextEvents = JSON.stringify(body.important_events ?? cur.important_events ?? []);
      const nextWeatherLoc =
        body.weather_location !== undefined
          ? body.weather_location === null
            ? null
            : JSON.stringify(body.weather_location)
          : cur.weather_location
            ? JSON.stringify(cur.weather_location)
            : null;
      const nextClosings = JSON.stringify(body.monthly_closings ?? cur.monthly_closings ?? {});
      const nextTetPlans = JSON.stringify(body.tet_plans ?? cur.tet_plans ?? {});

      await sql`
        update families
        set family_name = ${nextName},
            monthly_budget = ${nextBudget},
            member_names = ${nextMembers}::jsonb,
            recurring_templates = ${nextRecurring}::jsonb,
            dream_goal = ${nextGoal}::jsonb,
            debt_items = ${nextDebts}::jsonb,
            asset_items = ${nextAssets}::jsonb,
            maintenance_items = ${nextMaintenance}::jsonb,
            important_events = ${nextEvents}::jsonb,
            weather_location = ${nextWeatherLoc}::jsonb,
            monthly_closings = ${nextClosings}::jsonb,
            tet_plans = ${nextTetPlans}::jsonb
        where id = ${familyId}
      `;

      return res.status(200).json({ ok: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('[api/family]', err);
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Lỗi máy chủ Neon Postgres.',
    });
  }
}
