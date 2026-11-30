import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getDatabaseUrl, isInviteCodeRequired } from './_db.js';

export default function handler(_req: VercelRequest, res: VercelResponse) {
  res.status(200).json({
    ok: true,
    cloud: Boolean(getDatabaseUrl()),
    inviteRequired: isInviteCodeRequired(),
    provider: 'neon',
  });
}
