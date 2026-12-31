-- ============================================================
-- 12_dashboard_views.sql — aggregate read views for the analytical dashboard (ADDITIVE)
--   psql -U postgres -d urban_tax -f database/12_dashboard_views.sql
--
-- All return tiny result sets, so they are correct regardless of any
-- PostgREST max-rows cap (unlike counting raw rows on the client).
-- Views run with the caller's privileges → RLS on base tables still applies.
-- ============================================================

-- Demand vs collection per GCC zone (mirrors report_collection_by_ward).
CREATE OR REPLACE VIEW report_collection_by_zone AS
SELECT z.zone_id, z.name,
       COALESCE(SUM(t.tax_amount), 0)  AS demand,
       COALESCE(SUM(t.paid_amount), 0) AS collected,
       COALESCE(SUM(t.due_amount), 0)  AS outstanding
FROM zones z
LEFT JOIN properties p     ON p.zone_id = z.zone_id
LEFT JOIN tax_assessment t ON t.property_id = p.property_id
GROUP BY z.zone_id, z.name
ORDER BY z.zone_id;

-- Collection over time (by calendar month of payment).
CREATE OR REPLACE VIEW report_collection_monthly AS
SELECT to_char(date_trunc('month', paid_on), 'YYYY-MM') AS month,
       COALESCE(SUM(amount), 0) AS collected,
       COUNT(*)                 AS payments
FROM payments
GROUP BY 1
ORDER BY 1;

-- Property mix by usage type.
CREATE OR REPLACE VIEW report_usage_mix AS
SELECT usage_type, COUNT(*) AS n
FROM properties
GROUP BY usage_type
ORDER BY n DESC;

-- Assessment mix by tax status (+ outstanding for context).
CREATE OR REPLACE VIEW report_status_mix AS
SELECT status,
       COUNT(*)                       AS n,
       COALESCE(SUM(due_amount), 0)   AS due
FROM tax_assessment
GROUP BY status
ORDER BY status;

GRANT SELECT ON report_collection_by_zone, report_collection_monthly,
                report_usage_mix, report_status_mix
  TO api_viewer, api_assessor, api_admin;
