-- ============================================================
-- 10_load_wards.sql — merge imported chennai_wards into the app's `wards` table,
-- reassign properties by spatial join, retire demo wards.
-- FULLY RE-RUNNABLE: clears any prior GCC import first.
--   psql -U postgres -d urban_tax -f I:\urban-tax-webgis\database\10_load_wards.sql
--
-- Source `chennai_wards` columns (DataMeet GCC): ogc_fid, geom(Polygon,4326),
--   ward_no(int), zone_no(varchar), zone_name(varchar), area, perimeter.
-- ============================================================
BEGIN;

CREATE UNIQUE INDEX IF NOT EXISTS idx_wards_wardno ON wards (ward_no);

-- 0) clear any previous GCC import so this is a clean reload
UPDATE properties SET ward_id = NULL
 WHERE ward_id IN (SELECT ward_id FROM wards WHERE ward_no LIKE 'GCC-%');
DELETE FROM wards WHERE ward_no LIKE 'GCC-%';

-- 1) copy the GCC wards in (name carries the zone for readability)
INSERT INTO wards (name, ward_no, geom)
SELECT 'Ward ' || cw.ward_no
         || COALESCE(' (' || NULLIF(btrim(cw.zone_name), '') || ')', ''),
       'GCC-' || cw.ward_no,
       ST_Multi(ST_Force2D(cw.geom))
FROM chennai_wards cw
ON CONFLICT (ward_no) DO NOTHING;

-- 2) reassign each property to the real ward that contains its centroid
UPDATE properties p
   SET ward_id = w.ward_id
  FROM wards w
 WHERE w.ward_no LIKE 'GCC-%'
   AND ST_Contains(w.geom, ST_Centroid(p.geom));

-- 3) retire demo wards (W1/W2)
UPDATE properties SET ward_id = NULL
 WHERE ward_id IN (SELECT ward_id FROM wards WHERE ward_no IN ('W1', 'W2'));
DELETE FROM wards WHERE ward_no IN ('W1', 'W2');

COMMIT;

-- sanity checks
SELECT count(*) AS total_wards FROM wards;
SELECT ST_Extent(geom) AS wards_extent FROM wards;   -- expect ~BOX(80.1 12.8, 80.3 13.2)
SELECT property_id, ward_id FROM properties ORDER BY property_id;
