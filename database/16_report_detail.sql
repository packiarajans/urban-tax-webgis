-- ============================================================
-- 16_report_detail.sql — one row per assessment with every report dimension (ADDITIVE)
--   psql -U postgres -d urban_tax -f database/16_report_detail.sql
--   then:  NOTIFY pgrst, 'reload schema';
--
-- Powers the Reports control bar (view / financial year / group-by / filter):
-- the frontend pivots and filters this client-side, so no per-combination views
-- are needed. Region is the same compass classification as 15_region_views.sql.
-- ============================================================

CREATE OR REPLACE VIEW report_assessment_detail AS
WITH c AS (
    SELECT ST_X(ST_Centroid(ST_Collect(geom))) AS cx,
           ST_Y(ST_Centroid(ST_Collect(geom))) AS cy
    FROM properties
)
SELECT
    t.assessment_id,
    p.property_id,
    p.owner_name,
    p.usage_type,
    p.ward_id,
    w.name AS ward_name,
    p.zone_id,
    z.name AS zone_name,
    CASE
      WHEN abs(ST_Y(ST_Centroid(p.geom)) - c.cy) >= abs(ST_X(ST_Centroid(p.geom)) - c.cx)
        THEN CASE WHEN ST_Y(ST_Centroid(p.geom)) >= c.cy THEN 'North' ELSE 'South' END
      ELSE CASE WHEN ST_X(ST_Centroid(p.geom)) >= c.cx THEN 'East' ELSE 'West' END
    END AS region,
    t.financial_year,
    t.tax_amount,
    t.arrears,
    t.penalty,
    t.paid_amount,
    t.due_amount,
    t.status
FROM tax_assessment t
JOIN properties p ON p.property_id = t.property_id
LEFT JOIN wards w ON w.ward_id = p.ward_id
LEFT JOIN zones z ON z.zone_id = p.zone_id
CROSS JOIN c;

GRANT SELECT ON report_assessment_detail TO api_viewer, api_assessor, api_admin;
