-- ============================================================
-- 06_triggers.sql — audit logging via triggers (single source of truth)
-- Fires for writes through BOTH PostgREST and the Express service. The acting
-- user is read from the JWT claims that PostgREST sets, or that Express sets
-- per-transaction with:  SET LOCAL "request.jwt.claims" = '{...}';
-- ============================================================

CREATE OR REPLACE FUNCTION audit_row() RETURNS trigger AS $$
DECLARE
  claims json;
  uid    int;
  eid    text;
BEGIN
  claims := NULLIF(current_setting('request.jwt.claims', true), '')::json;
  uid    := (claims->>'user_id')::int;

  eid := COALESCE(
    to_jsonb(NEW)->>'property_id',
    to_jsonb(NEW)->>'assessment_id',
    to_jsonb(OLD)->>'property_id',
    to_jsonb(OLD)->>'assessment_id'
  );

  INSERT INTO audit_log (user_id, action, entity, entity_id, detail)
  VALUES (uid, TG_OP, TG_TABLE_NAME, eid,
          CASE WHEN TG_OP = 'DELETE' THEN to_jsonb(OLD) ELSE to_jsonb(NEW) END);

  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS audit_properties     ON properties;
DROP TRIGGER IF EXISTS audit_tax_assessment ON tax_assessment;
DROP TRIGGER IF EXISTS audit_payments       ON payments;

CREATE TRIGGER audit_properties     AFTER INSERT OR UPDATE OR DELETE ON properties     FOR EACH ROW EXECUTE FUNCTION audit_row();
CREATE TRIGGER audit_tax_assessment AFTER INSERT OR UPDATE OR DELETE ON tax_assessment FOR EACH ROW EXECUTE FUNCTION audit_row();
CREATE TRIGGER audit_payments       AFTER INSERT OR UPDATE OR DELETE ON payments       FOR EACH ROW EXECUTE FUNCTION audit_row();
