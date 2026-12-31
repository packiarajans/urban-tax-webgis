-- ============================================================
-- 03_roles.sql — PostgREST roles + privileges
-- authenticator: the login role PostgREST connects as (set its password to match
--   postgrest.conf db-uri). It can switch into the api_* roles named in the JWT.
-- anon: pre-auth role (only allowed to call login()).
-- ============================================================

-- Login role for PostgREST (change the password; put the same in postgrest.conf).
DO $$ BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'authenticator') THEN
    CREATE ROLE authenticator LOGIN PASSWORD 'change_me_authenticator' NOINHERIT;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'anon')         THEN CREATE ROLE anon NOLOGIN; END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'api_viewer')   THEN CREATE ROLE api_viewer NOLOGIN; END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'api_assessor') THEN CREATE ROLE api_assessor NOLOGIN; END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'api_admin')    THEN CREATE ROLE api_admin NOLOGIN; END IF;
END $$;

GRANT anon, api_viewer, api_assessor, api_admin TO authenticator;

-- Schema usage
GRANT USAGE ON SCHEMA public TO anon, api_viewer, api_assessor, api_admin;

-- anon can only log in
GRANT EXECUTE ON FUNCTION public.login(text, text) TO anon;

-- viewer: read spatial + tax data
GRANT SELECT ON properties, wards, zones, tax_assessment, payments
  TO api_viewer, api_assessor, api_admin;

-- assessor: may edit property attributes and tax/payment rows
GRANT INSERT, UPDATE ON properties, tax_assessment, payments
  TO api_assessor, api_admin;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO api_assessor, api_admin;

-- admin: full control incl. zones rate_factor and wards
GRANT INSERT, UPDATE, DELETE ON wards, zones, properties, tax_assessment, payments
  TO api_admin;

-- column-level guard: only admin may change the tax multiplier
REVOKE UPDATE ON zones FROM api_assessor;
GRANT  UPDATE (name) ON zones TO api_assessor;  -- assessor can rename, not re-rate
