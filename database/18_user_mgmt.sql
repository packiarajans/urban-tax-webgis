-- ============================================================
-- 18_user_mgmt.sql — user management, RBAC lifecycle, password-reset OTPs (ADDITIVE)
--   psql -U postgres -d urban_tax -f database/18_user_mgmt.sql
--   then:  NOTIFY pgrst, 'reload schema';   (login() changed)
--
-- All user-management writes go through the Express service (DB owner), NOT
-- PostgREST — the auth schema is not exposed over HTTP. This file only extends
-- the schema and tightens login().
-- ============================================================

-- 1) extend auth.users with account lifecycle + contact fields
ALTER TABLE auth.users ADD COLUMN IF NOT EXISTS email          VARCHAR(150);
ALTER TABLE auth.users ADD COLUMN IF NOT EXISTS phone          VARCHAR(30);
ALTER TABLE auth.users ADD COLUMN IF NOT EXISTS status         VARCHAR(20) NOT NULL DEFAULT 'pending'; -- pending/active/disabled
ALTER TABLE auth.users ADD COLUMN IF NOT EXISTS requested_role VARCHAR(20);
ALTER TABLE auth.users ADD COLUMN IF NOT EXISTS approved_by    INTEGER;
ALTER TABLE auth.users ADD COLUMN IF NOT EXISTS approved_at    TIMESTAMPTZ;
ALTER TABLE auth.users ADD COLUMN IF NOT EXISTS updated_at     TIMESTAMPTZ NOT NULL DEFAULT now();

-- keep the existing seed accounts (admin/assessor/viewer) working: any already-active
-- user is treated as an approved active account.
UPDATE auth.users SET status = 'active' WHERE is_active AND status = 'pending';

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email ON auth.users (lower(email)) WHERE email IS NOT NULL;

-- 2) password-reset OTPs (one-time codes, hashed, short-lived)
CREATE TABLE IF NOT EXISTS auth.password_resets (
    reset_id    SERIAL PRIMARY KEY,
    user_id     INTEGER NOT NULL REFERENCES auth.users(user_id) ON DELETE CASCADE,
    otp_hash    TEXT NOT NULL,                 -- bcrypt(crypt) of the 6-digit code
    channel     VARCHAR(10) NOT NULL,          -- email / sms
    destination VARCHAR(150) NOT NULL,         -- masked target the code was sent to
    expires_at  TIMESTAMPTZ NOT NULL,
    consumed    BOOLEAN NOT NULL DEFAULT false,
    attempts    INTEGER NOT NULL DEFAULT 0,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_pwreset_user ON auth.password_resets (user_id);

-- 3) tighten login(): must be an ACTIVE, approved account (status = 'active')
CREATE OR REPLACE FUNCTION public.login(username text, password text)
RETURNS json AS $$
DECLARE
  u      auth.users;
  secret text := current_setting('app.jwt_secret', true);
  claims json;
BEGIN
  SELECT * INTO u FROM auth.users
   WHERE auth.users.username = login.username
     AND is_active AND status = 'active';

  IF NOT FOUND OR u.password_hash <> crypt(password, u.password_hash) THEN
    RAISE EXCEPTION 'invalid credentials' USING errcode = '28000';
  END IF;

  claims := json_build_object(
    'role',     u.db_role,
    'user_id',  u.user_id,
    'username', u.username,
    'app_role', u.app_role,
    'exp',      (extract(epoch from now())::int + 60 * 60 * 8)
  );

  RETURN json_build_object(
    'token', auth.sign(claims, secret),
    'user',  json_build_object('username', u.username, 'role', u.app_role)
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
