-- ============================================================
-- 10_load_wards.sql — merge imported chennai_wards into the app's `wards` table,
-- reassign properties by spatial join, retire demo wards.
-- FULLY RE-RUNNABLE: clears any prior GCC import first, so you can re-import a
-- corrected chennai_wards and just run this again.
--   psql -U postgres -d urban_tax -f I:\urban-tax-webgis\database\10_load_wards.sql
-- Prerequisite: chennai_wards imported (geom MultiPolygon 4326) with real Chennai
-- coordinates (~80.2E, 13.0N). Verify first: SELECT ST_Extent(geom) FROM chennai_wards;
-- ============================================================
BEGIN;

CREATE UNIQUE INDEX IF NOT EXISTS idx_wards_wardno ON wards (ward_no);

-- 0) clear any previous GCC import so this is a clean reload
UPDATE properties SET ward_id = NULL
 WHERE ward_id IN (SELECT ward_id FROM wards WHERE ward_no LIKE 'GCC-%');
DELETE FROM wards WHERE ward_no LIKE 'GCC-%';

-- 1) copy the GCC wards in; source `name` holds the ward number wrapped in
--    whitespace/newlines, so strip all whitespace to get the clean number.
INSERT INTO wards (name, ward_no, geom)
SELECT 'Ward ' || COALESCE(NULLIF(regexp_replace(cw.name, '\s', '', 'g'), ''), cw.ogc_fid::text),
       'GCC-'  || COALESCE(NULLIF(regexp_replace(cw.name, '\s', '', 'g'), ''), cw.ogc_fid::text),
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
