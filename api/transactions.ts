import type { VercelRequest, VercelResponse } from '@vercel/node';
import crypto from 'node:crypto';
import { ensureSchema, getSql, verifyFamilyToken } from './_db.js';
import { checkAndSendBudgetAlert } from './_push.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  try {
    const token = req.headers['x-family-token'] as string | undefined;
    const familyId = verifyFamilyToken(token);
    if (!familyId) {
      return res.status(401).json({ error: 'Chưa xác thực mã gia đình.' });
    }

    await ensureSchema();
    const sql = getSql();

    if (req.method === 'GET') {
      const txs = await sql`
        select id, family_id, tx_type, payment_method, member_id, zone, category, amount, note, spent_at
        from transactions
        where family_id = ${familyId}
        order by spent_at desc
      `;
      return res.status(200).json({
        transactions: txs.map((t) => ({
          ...t,
          amount: Number(t.amount),
        })),
      });
    }

    if (req.method === 'POST') {
      const body = (req.body ?? {}) as {
        tx_type?: string;
        payment_method?: string;
        member_id?: string;
        zone?: string;
        category?: string;
        amount?: number;
        note?: string;
        spent_at?: string;
      };

      const amount = Math.round(Number(body.amount) || 0);
      if (amount <= 0 || !body.member_id || !body.zone || !body.category) {
        return res.status(400).json({ error: 'Thiếu thông tin giao dịch hợp lệ.' });
      }

      const id = crypto.randomUUID();
      const txType = body.tx_type === 'income' ? 'income' : 'expense';
      const paymentMethod =
        txType === 'income'
          ? 'cash'
          : body.payment_method === 'credit_card'
            ? 'credit_card'
            : 'cash';
      const note = (body.note || '').trim();
      const spentAt = body.spent_at ? new Date(body.spent_at).toISOString() : new Date().toISOString();

      await sql`
        insert into transactions (id, family_id, tx_type, payment_method, member_id, zone, category, amount, note, spent_at)
        values (${id}, ${familyId}, ${txType}, ${paymentMethod}, ${body.member_id}, ${body.zone}, ${body.category}, ${amount}, ${note}, ${spentAt})
      `;

      // Real-time 80% / 100% monthly budget alert (non-blocking on error)
      try {
        await checkAndSendBudgetAlert(sql, familyId, txType, body.category, spentAt);
      } catch (alertErr) {
        console.error('[api/transactions] budget alert error:', alertErr);
      }

      return res.status(201).json({
        transaction: {
          id,
          family_id: familyId,
          tx_type: txType,
          payment_method: paymentMethod,
          member_id: body.member_id,
          zone: body.zone,
          category: body.category,
          amount,
          note,
          spent_at: spentAt,
        },
      });
    }

    if (req.method === 'PATCH') {
      const body = (req.body ?? {}) as {
        id?: string;
        tx_type?: string;
        payment_method?: string;
        member_id?: string;
        zone?: string;
        category?: string;
        amount?: number;
        note?: string;
        spent_at?: string;
      };

      const amount = Math.round(Number(body.amount) || 0);
      if (!body.id || amount <= 0 || !body.member_id || !body.zone || !body.category) {
        return res.status(400).json({ error: 'Thiếu thông tin giao dịch hợp lệ để cập nhật.' });
      }

      const txType = body.tx_type === 'income' ? 'income' : 'expense';
      const paymentMethod =
        txType === 'income'
          ? 'cash'
          : body.payment_method === 'credit_card'
            ? 'credit_card'
            : 'cash';
      const note = (body.note || '').trim();
      const spentAt = body.spent_at ? new Date(body.spent_at).toISOString() : new Date().toISOString();

      await sql`
        update transactions
        set tx_type = ${txType},
            payment_method = ${paymentMethod},
            member_id = ${body.member_id},
            zone = ${body.zone},
            category = ${body.category},
            amount = ${amount},
            note = ${note},
            spent_at = ${spentAt}
        where id = ${body.id} and family_id = ${familyId}
      `;

      try {
        await checkAndSendBudgetAlert(sql, familyId, txType, body.category, spentAt);
      } catch (alertErr) {
        console.error('[api/transactions] budget alert error:', alertErr);
      }

      return res.status(200).json({
        transaction: {
          id: body.id,
          family_id: familyId,
          tx_type: txType,
          payment_method: paymentMethod,
          member_id: body.member_id,
          zone: body.zone,
          category: body.category,
          amount,
          note,
          spent_at: spentAt,
        },
      });
    }

    if (req.method === 'DELETE') {
      const id = (req.query.id as string | undefined) || (req.body as { id?: string } | undefined)?.id;
      if (!id) {
        return res.status(400).json({ error: 'Thiếu mã giao dịch cần xóa.' });
      }

      await sql`
        delete from transactions
        where id = ${id} and family_id = ${familyId}
      `;
      return res.status(200).json({ ok: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('[api/transactions]', err);
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Lỗi đồng bộ giao dịch Neon.',
    });
  }
}
