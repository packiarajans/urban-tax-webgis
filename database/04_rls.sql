-- ============================================================
-- 04_rls.sql — Row-Level Security policies
-- RLS is the second line of defence behind the GRANTs. Here every authenticated
-- api_* role may see all rows; writes are already gated by table/column GRANTs.
-- Add ward-scoped policies later (e.g. an assessor limited to their own wards).
-- ============================================================

ALTER TABLE properties     ENABLE ROW LEVEL SECURITY;
ALTER TABLE tax_assessment ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments       ENABLE ROW LEVEL SECURITY;
ALTER TABLE wards          ENABLE ROW LEVEL SECURITY;
ALTER TABLE zones          ENABLE ROW LEVEL SECURITY;

-- Read: any signed-in api role.
CREATE POLICY read_all ON properties     FOR SELECT TO api_viewer, api_assessor, api_admin USING (true);
CREATE POLICY read_all ON tax_assessment FOR SELECT TO api_viewer, api_assessor, api_admin USING (true);
CREATE POLICY read_all ON payments       FOR SELECT TO api_viewer, api_assessor, api_admin USING (true);
CREATE POLICY read_all ON wards          FOR SELECT TO api_viewer, api_assessor, api_admin USING (true);
CREATE POLICY read_all ON zones          FOR SELECT TO api_viewer, api_assessor, api_admin USING (true);

-- Write: assessor + admin (GRANTs already restrict which columns/tables).
CREATE POLICY write_props ON properties     FOR ALL TO api_assessor, api_admin USING (true) WITH CHECK (true);
CREATE POLICY write_tax   ON tax_assessment FOR ALL TO api_assessor, api_admin USING (true) WITH CHECK (true);
CREATE POLICY write_pay   ON payments       FOR ALL TO api_assessor, api_admin USING (true) WITH CHECK (true);
CREATE POLICY admin_wards ON wards          FOR ALL TO api_admin USING (true) WITH CHECK (true);
CREATE POLICY admin_zones ON zones          FOR ALL TO api_admin USING (true) WITH CHECK (true);

-- Example of a tighter future policy (kept commented):
-- CREATE POLICY assessor_own_ward ON properties FOR UPDATE TO api_assessor
--   USING (ward_id = (current_setting('request.jwt.claims', true)::json->>'ward_id')::int);
