-- ============================================================
-- 14_map_views.sql — ward geometry feed for the interactive map (ADDITIVE)
--   psql -U postgres -d urban_tax -f database/14_map_views.sql
--
-- properties_geojson already exists (05_views.sql). This adds the ward polygons
-- so the frontend can draw vector ward + parcel layers straight from PostgREST
-- (no dependency on GeoServer running) and colour wards by revenue.
-- ============================================================

CREATE OR REPLACE VIEW wards_geojson AS
SELECT w.ward_id,
       w.name,
       w.ward_no,
       ST_AsGeoJSON(w.geom)::json AS geometry
FROM wards w
WHERE w.geom IS NOT NULL;

GRANT SELECT ON wards_geojson TO api_viewer, api_assessor, api_admin;
