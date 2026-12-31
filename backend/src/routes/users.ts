import { Router } from 'express';
import { z } from 'zod';
import { query } from '../db/pool';
import { requireAuth, requireRole } from '../middleware/auth';

const router = Router();

const DB_ROLE = { viewer: 'api_viewer', assessor: 'api_assessor', admin: 'api_admin' } as const;
type AppRole = keyof typeof DB_ROLE;
const roleEnum = z.enum(['viewer', 'assessor', 'admin']);

// ---- public self-registration → pending account (needs admin approval) ----
const registerSchema = z.object({
  username: z.string().min(3).max(60),
  password: z.string().min(6).max(200),
  full_name: z.string().max(150).optional(),
  email: z.string().email().max(150).optional(),
  phone: z.string().max(30).optional(),
  requested_role: roleEnum.optional(),
});

router.post('/register', async (req, res) => {
  const p = registerSchema.safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: 'Invalid input' });
  const rr = (p.data.requested_role ?? 'viewer') as AppRole;
  try {
    const { rows } = await query(
      `INSERT INTO auth.users (username, password_hash, full_name, email, phone,
         app_role, db_role, requested_role, is_active, status)
       VALUES ($1, auth.hash_password($2), $3, $4, $5, $6, $7, $6, false, 'pending')
       RETURNING user_id`,
      [p.data.username, p.data.password, p.data.full_name ?? null, p.data.email ?? null,
       p.data.phone ?? null, rr, DB_ROLE[rr]]
    );
    res.json({ ok: true, user_id: rows[0].user_id, message: 'Registration submitted — awaiting admin approval.' });
  } catch (e: any) {
    if (e?.code === '23505') return res.status(409).json({ error: 'Username or email already in use' });
    throw e;
  }
});

// ---- everything below: admin only ----
router.use(requireAuth, requireRole('admin'));

router.get('/', async (_req, res) => {
  const { rows } = await query(
    `SELECT user_id, username, full_name, email, phone, app_role, requested_role,
            status, is_active, created_at, approved_at
       FROM auth.users
      ORDER BY CASE status WHEN 'pending' THEN 0 WHEN 'active' THEN 1 ELSE 2 END, created_at DESC`
  );
  res.json(rows);
});

const roleBody = z.object({ app_role: roleEnum });

router.post('/:id/approve', async (req, res) => {
  const b = roleBody.safeParse(req.body);
  const role = (b.success ? b.data.app_role : 'viewer') as AppRole;
  const { rowCount } = await query(
    `UPDATE auth.users SET status='active', is_active=true, app_role=$2, db_role=$3,
        approved_by=$4, approved_at=now(), updated_at=now() WHERE user_id=$1`,
    [req.params.id, role, DB_ROLE[role], req.user!.user_id]
  );
  if (!rowCount) return res.status(404).json({ error: 'User not found' });
  res.json({ ok: true });
});

router.post('/:id/role', async (req, res) => {
  const b = roleBody.safeParse(req.body);
  if (!b.success) return res.status(400).json({ error: 'Invalid role' });
  const role = b.data.app_role as AppRole;
  const { rowCount } = await query(
    `UPDATE auth.users SET app_role=$2, db_role=$3, updated_at=now() WHERE user_id=$1`,
    [req.params.id, role, DB_ROLE[role]]
  );
  if (!rowCount) return res.status(404).json({ error: 'User not found' });
  res.json({ ok: true });
});

router.post('/:id/disable', async (req, res) => {
  if (Number(req.params.id) === req.user!.user_id)
    return res.status(400).json({ error: 'You cannot disable your own account' });
  const { rowCount } = await query(
    `UPDATE auth.users SET status='disabled', is_active=false, updated_at=now() WHERE user_id=$1`,
    [req.params.id]
  );
  if (!rowCount) return res.status(404).json({ error: 'User not found' });
  res.json({ ok: true });
});

router.post('/:id/enable', async (req, res) => {
  const { rowCount } = await query(
    `UPDATE auth.users SET status='active', is_active=true, updated_at=now() WHERE user_id=$1`,
    [req.params.id]
  );
  if (!rowCount) return res.status(404).json({ error: 'User not found' });
  res.json({ ok: true });
});

const pwBody = z.object({ new_password: z.string().min(6).max(200) });
router.post('/:id/password', async (req, res) => {
  const b = pwBody.safeParse(req.body);
  if (!b.success) return res.status(400).json({ error: 'Password must be at least 6 characters' });
  const { rowCount } = await query(
    `UPDATE auth.users SET password_hash=auth.hash_password($2), updated_at=now() WHERE user_id=$1`,
    [req.params.id, b.data.new_password]
  );
  if (!rowCount) return res.status(404).json({ error: 'User not found' });
  res.json({ ok: true });
});

export default router;
