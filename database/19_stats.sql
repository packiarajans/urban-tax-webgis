-- ============================================================
-- 19_stats.sql — add property counts + area to zone/ward stat views (ADDITIVE)
--   psql -U postgres -d urban_tax -f database/19_stats.sql
--   then:  NOTIFY pgrst, 'reload schema';
--
-- New columns are APPENDED (properties, area_sqkm) so CREATE OR REPLACE VIEW is
-- allowed. Powers the Dashboard data Q&A ("how many zones", "smallest zone", …).
-- area_sqkm is NULL where the zone/ward has no geometry loaded yet.
-- ============================================================

CREATE OR REPLACE VIEW report_collection_by_zone AS
SELECT z.zone_id, z.name,
       COALESCE(SUM(t.tax_amount), 0)  AS demand,
       COALESCE(SUM(t.paid_amount), 0) AS collected,
       COALESCE(SUM(t.due_amount), 0)  AS outstanding,
       COUNT(DISTINCT p.property_id)    AS properties,
       ROUND((ST_Area(z.geom::geography) / 1e6)::numeric, 3) AS area_sqkm
FROM zones z
LEFT JOIN properties p     ON p.zone_id = z.zone_id
LEFT JOIN tax_assessment t ON t.property_id = p.property_id
GROUP BY z.zone_id, z.name, z.geom
ORDER BY z.zone_id;

CREATE OR REPLACE VIEW report_collection_by_ward AS
SELECT w.ward_id, w.name,
       COALESCE(SUM(t.tax_amount), 0)  AS demand,
       COALESCE(SUM(t.paid_amount), 0) AS collected,
       COALESCE(SUM(t.due_amount), 0)  AS outstanding,
       COUNT(DISTINCT p.property_id)    AS properties,
       ROUND((ST_Area(w.geom::geography) / 1e6)::numeric, 3) AS area_sqkm
FROM wards w
LEFT JOIN properties p     ON p.ward_id = w.ward_id
LEFT JOIN tax_assessment t ON t.property_id = p.property_id
GROUP BY w.ward_id, w.name, w.geom
ORDER BY w.ward_id;
