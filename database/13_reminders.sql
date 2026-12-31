-- ============================================================
-- 13_reminders.sql — defaulter list enriched with owner contact (ADDITIVE)
--   psql -U postgres -d urban_tax -f database/13_reminders.sql
--
-- Feeds the Reminders page: one row per outstanding assessment, with the
-- current owner's contact details and ward name, so demand notices can be
-- drafted without extra round-trips. net_due includes arrears + penalty.
-- ============================================================

CREATE OR REPLACE VIEW report_defaulters_full AS
SELECT
    t.assessment_id,
    p.property_id,
    p.upic,
    p.address,
    p.ward_id,
    w.name AS ward_name,
    t.financial_year,
    t.tax_amount,
    t.arrears,
    t.penalty,
    t.paid_amount,
    (t.tax_amount + t.arrears + t.penalty - t.paid_amount) AS net_due,
    t.status,
    COALESCE(o.name, p.owner_name) AS owner_name,
    o.contact_phone,
    o.contact_email
FROM tax_assessment t
JOIN properties p ON p.property_id = t.property_id
LEFT JOIN wards w  ON w.ward_id = p.ward_id
LEFT JOIN LATERAL (
    SELECT o.name, o.contact_phone, o.contact_email
    FROM property_owners po
    JOIN owners o ON o.owner_id = po.owner_id
    WHERE po.property_id = p.property_id AND po.is_current
    ORDER BY po.id DESC
    LIMIT 1
) o ON true
WHERE (t.tax_amount + t.arrears + t.penalty - t.paid_amount) > 0
ORDER BY net_due DESC;

GRANT SELECT ON report_defaulters_full TO api_viewer, api_assessor, api_admin;
