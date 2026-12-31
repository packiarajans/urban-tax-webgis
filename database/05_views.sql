-- ============================================================
-- 05_views.sql — read views served by PostgREST (reports + GeoJSON feed)
-- Views run with the caller's privileges, so RLS on the base tables still applies.
-- Reach them as GET /properties_geojson, /report_collection_by_ward, /report_defaulters
-- ============================================================

-- Parcels as GeoJSON features (small/filtered sets; use GeoServer WFS for large layers).
CREATE OR REPLACE VIEW properties_geojson AS
SELECT p.property_id,
       p.owner_name,
       p.usage_type,
       p.ward_id,
       ST_AsGeoJSON(p.geom)::json AS geometry
FROM properties p;

-- Demand vs collection per ward.
CREATE OR REPLACE VIEW report_collection_by_ward AS
SELECT w.ward_id, w.name,
       COALESCE(SUM(t.tax_amount), 0)  AS demand,
       COALESCE(SUM(t.paid_amount), 0) AS collected,
       COALESCE(SUM(t.due_amount), 0)  AS outstanding
FROM wards w
LEFT JOIN properties p     ON p.ward_id = w.ward_id
LEFT JOIN tax_assessment t ON t.property_id = p.property_id
GROUP BY w.ward_id, w.name
ORDER BY w.ward_id;

-- Properties with outstanding dues.
CREATE OR REPLACE VIEW report_defaulters AS
SELECT p.property_id, p.owner_name, p.ward_id, t.financial_year, t.due_amount
FROM tax_assessment t
JOIN properties p ON p.property_id = t.property_id
WHERE t.due_amount > 0
ORDER BY t.due_amount DESC;

GRANT SELECT ON properties_geojson, report_collection_by_ward, report_defaulters
  TO api_viewer, api_assessor, api_admin;
