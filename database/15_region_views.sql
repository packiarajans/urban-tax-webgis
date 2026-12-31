-- ============================================================
-- 15_region_views.sql — compass-region (North/East/West/South) rollup (ADDITIVE)
--   psql -U postgres -d urban_tax -f database/15_region_views.sql
--   then:  NOTIFY pgrst, 'reload schema';
--
-- There is no region column in the data, so each property is classified by its
-- geometry centroid relative to the CITY centroid (centroid of all parcels):
--   dominant axis wins — |Δlat| >= |Δlon| → North/South, else East/West.
-- To use hand-assigned regions instead, replace the CASE with a lookup that maps
-- ward_id (or zone) → region and keep the same output columns.
-- ============================================================

CREATE OR REPLACE VIEW report_collection_by_region AS
WITH c AS (
    SELECT ST_X(ST_Centroid(ST_Collect(geom))) AS cx,
           ST_Y(ST_Centroid(ST_Collect(geom))) AS cy
    FROM properties
),
reg AS (
    SELECT p.property_id,
           CASE
             WHEN abs(ST_Y(ST_Centroid(p.geom)) - c.cy) >= abs(ST_X(ST_Centroid(p.geom)) - c.cx)
               THEN CASE WHEN ST_Y(ST_Centroid(p.geom)) >= c.cy THEN 'North' ELSE 'South' END
             ELSE CASE WHEN ST_X(ST_Centroid(p.geom)) >= c.cx THEN 'East' ELSE 'West' END
           END AS region
    FROM properties p CROSS JOIN c
)
SELECT r.region,
       COUNT(DISTINCT r.property_id)         AS properties,
       COALESCE(SUM(t.tax_amount), 0)        AS demand,
       COALESCE(SUM(t.paid_amount), 0)       AS collected,
       COALESCE(SUM(t.due_amount), 0)        AS outstanding
FROM reg r
LEFT JOIN tax_assessment t ON t.property_id = r.property_id
GROUP BY r.region
ORDER BY CASE r.region WHEN 'North' THEN 1 WHEN 'East' THEN 2 WHEN 'West' THEN 3 WHEN 'South' THEN 4 ELSE 5 END;

GRANT SELECT ON report_collection_by_region TO api_viewer, api_assessor, api_admin;
