-- ============================================================
-- 08_expand_security.sql — grants + RLS for the new tables (ADDITIVE)
--   psql -U postgres -d urban_tax -f database/08_expand_security.sql
-- ============================================================

-- Reads for all signed-in api roles
GRANT SELECT ON buildings, owners, property_owners, exemptions, valuations
  TO api_viewer, api_assessor, api_admin;

-- Writes for assessor + admin
GRANT INSERT, UPDATE ON buildings, owners, property_owners, exemptions, valuations
  TO api_assessor, api_admin;
GRANT DELETE ON buildings, owners, property_owners, exemptions, valuations
  TO api_admin;

GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO api_assessor, api_admin;

-- RLS
ALTER TABLE buildings       ENABLE ROW LEVEL SECURITY;
ALTER TABLE owners          ENABLE ROW LEVEL SECURITY;
ALTER TABLE property_owners ENABLE ROW LEVEL SECURITY;
ALTER TABLE exemptions      ENABLE ROW LEVEL SECURITY;
ALTER TABLE valuations      ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['buildings','owners','property_owners','exemptions','valuations'] LOOP
    EXECUTE format('DROP POLICY IF EXISTS read_all ON %I', t);
    EXECUTE format('CREATE POLICY read_all ON %I FOR SELECT TO api_viewer, api_assessor, api_admin USING (true)', t);
    EXECUTE format('DROP POLICY IF EXISTS write_all ON %I', t);
    EXECUTE format('CREATE POLICY write_all ON %I FOR ALL TO api_assessor, api_admin USING (true) WITH CHECK (true)', t);
  END LOOP;
END $$;
