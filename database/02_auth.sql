-- ============================================================
-- 02_auth.sql — users, password hashing, and JWT signing (pure Postgres/pgcrypto)
-- The signing secret is read from the DB setting app.jwt_secret. Set it once:
--   ALTER DATABASE urban_tax SET app.jwt_secret = 'a_long_random_string';
-- This SAME string must go in postgrest.conf (jwt-secret) and backend/.env (JWT_SECRET).
-- ============================================================
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE SCHEMA IF NOT EXISTS auth;

-- Application users. db_role is the Postgres role PostgREST will switch to
-- (api_viewer / api_assessor / api_admin); app_role is the friendly label.
CREATE TABLE IF NOT EXISTS auth.users (
    user_id       SERIAL PRIMARY KEY,
    username      VARCHAR(60) UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,               -- bcrypt via crypt()
    full_name     VARCHAR(150),
    app_role      VARCHAR(20) NOT NULL DEFAULT 'viewer',   -- viewer/assessor/admin
    db_role       VARCHAR(20) NOT NULL DEFAULT 'api_viewer',
    is_active     BOOLEAN NOT NULL DEFAULT true,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Hash helper (call when inserting/updating users).
CREATE OR REPLACE FUNCTION auth.hash_password(pw text) RETURNS text AS $$
  SELECT crypt(pw, gen_salt('bf', 10));
$$ LANGUAGE sql VOLATILE;

-- url-safe base64 (no padding) of bytea, for JWT segments.
CREATE OR REPLACE FUNCTION auth.url_encode(data bytea) RETURNS text AS $$
  SELECT translate(encode(data, 'base64'), E'+/=\n', '-_');
$$ LANGUAGE sql IMMUTABLE;

-- Sign a claims object into a compact HS256 JWT.
CREATE OR REPLACE FUNCTION auth.sign(claims json, secret text) RETURNS text AS $$
WITH
  header    AS (SELECT auth.url_encode(convert_to('{"alg":"HS256","typ":"JWT"}', 'utf8')) AS h),
  payload   AS (SELECT auth.url_encode(convert_to(claims::text, 'utf8')) AS p),
  signable  AS (SELECT h || '.' || p AS data FROM header, payload),
  signature AS (SELECT auth.url_encode(hmac(data, secret, 'sha256')) AS s FROM signable)
SELECT signable.data || '.' || signature.s FROM signable, signature;
$$ LANGUAGE sql;

-- Public login endpoint -> exposed by PostgREST as POST /rpc/login.
CREATE OR REPLACE FUNCTION public.login(username text, password text)
RETURNS json AS $$
DECLARE
  u        auth.users;
  secret   text := current_setting('app.jwt_secret', true);
  claims   json;
BEGIN
  SELECT * INTO u FROM auth.users
   WHERE auth.users.username = login.username AND is_active;

  IF NOT FOUND OR u.password_hash <> crypt(password, u.password_hash) THEN
    RAISE EXCEPTION 'invalid credentials' USING errcode = '28000';
  END IF;

  claims := json_build_object(
    'role',     u.db_role,                                    -- PostgREST switches to this
    'user_id',  u.user_id,
    'username', u.username,
    'app_role', u.app_role,                                   -- read by the Express service
    'exp',      (extract(epoch from now())::int + 60 * 60 * 8) -- 8h
  );

  RETURN json_build_object(
    'token', auth.sign(claims, secret),
    'user',  json_build_object('username', u.username, 'role', u.app_role)
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
