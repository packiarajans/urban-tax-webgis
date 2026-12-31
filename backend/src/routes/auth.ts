import { Router } from 'express';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import { query } from '../db/pool';
import { deliverOtp, maskDestination } from '../services/notify';

// Public password-reset via one-time password (email or SMS).
// login itself stays on PostgREST (/rpc/login); this only handles reset.
const router = Router();
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 20 });

const OTP_TTL_MIN = 10;
const genOtp = () => String(Math.floor(100000 + Math.random() * 900000));

// ---- request an OTP ----
const forgotSchema = z.object({
  identifier: z.string().min(3).max(150),   // username OR email
  channel: z.enum(['email', 'sms']),
});

router.post('/forgot', limiter, async (req, res) => {
  const p = forgotSchema.safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: 'Invalid input' });
  const { identifier, channel } = p.data;

  const { rows } = await query(
    `SELECT user_id, email, phone FROM auth.users
      WHERE (username = $1 OR lower(email) = lower($1)) AND status = 'active' LIMIT 1`,
    [identifier]
  );
  const u = rows[0];

  // Never reveal whether the account exists / has that channel.
  if (u) {
    const dest: string | null = channel === 'email' ? u.email : u.phone;
    if (dest) {
      const otp = genOtp();
      await query(`UPDATE auth.password_resets SET consumed = true WHERE user_id = $1 AND consumed = false`, [u.user_id]);
      await query(
        `INSERT INTO auth.password_resets (user_id, otp_hash, channel, destination, expires_at)
         VALUES ($1, auth.hash_password($2), $3, $4, now() + interval '${OTP_TTL_MIN} minutes')`,
        [u.user_id, otp, channel, dest]
      );
      await deliverOtp(channel, dest, otp);
      const echo = process.env.OTP_DEV_ECHO === 'true' ? { dev_otp: otp } : {};
      return res.json({ ok: true, sent_to: maskDestination(channel, dest), ...echo });
    }
  }
  res.json({ ok: true, sent_to: null, message: 'If the account exists with that contact on file, a code was sent.' });
});

// ---- verify OTP + set new password ----
const resetSchema = z.object({
  identifier: z.string().min(3).max(150),
  otp: z.string().regex(/^\d{6}$/),
  new_password: z.string().min(6).max(200),
});

router.post('/reset', limiter, async (req, res) => {
  const p = resetSchema.safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: 'Invalid input' });
  const { identifier, otp, new_password } = p.data;

  const { rows } = await query(
    `SELECT r.reset_id, r.user_id FROM auth.password_resets r
       JOIN auth.users u ON u.user_id = r.user_id
      WHERE (u.username = $1 OR lower(u.email) = lower($1))
        AND r.consumed = false AND r.expires_at > now() AND r.attempts < 5
        AND r.otp_hash = crypt($2, r.otp_hash)
      ORDER BY r.reset_id DESC LIMIT 1`,
    [identifier, otp]
  );

  if (!rows[0]) {
    await query(
      `UPDATE auth.password_resets SET attempts = attempts + 1
        WHERE reset_id = (
          SELECT r.reset_id FROM auth.password_resets r JOIN auth.users u ON u.user_id = r.user_id
           WHERE (u.username = $1 OR lower(u.email) = lower($1))
             AND r.consumed = false AND r.expires_at > now()
           ORDER BY r.reset_id DESC LIMIT 1)`,
      [identifier]
    ).catch(() => { /* best effort */ });
    return res.status(400).json({ error: 'Invalid or expired code' });
  }

  await query(`UPDATE auth.users SET password_hash = auth.hash_password($2), updated_at = now() WHERE user_id = $1`,
    [rows[0].user_id, new_password]);
  await query(`UPDATE auth.password_resets SET consumed = true WHERE reset_id = $1`, [rows[0].reset_id]);
  res.json({ ok: true, message: 'Password updated — you can now sign in.' });
});

export default router;
