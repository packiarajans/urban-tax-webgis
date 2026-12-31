-- Loading real parcel data into PostGIS.
--
-- Option A — shapefile via shp2pgsql (ships with PostGIS):
--   shp2pgsql -I -s 4326 parcels.shp staging_parcels | psql -d urban_tax
--   Then map staging columns into `properties`:
--
-- INSERT INTO properties (property_id, owner_name, ward_id, zone_id, usage_type,
--                         built_up_area, plot_area, geom)
-- SELECT plot_no, owner, NULL, NULL, 'residential', bua, area,
--        ST_Force2D(ST_Transform(geom, 4326))
-- FROM staging_parcels;
--
-- Option B — GeoJSON via ogr2ogr (GDAL):
--   ogr2ogr -f PostgreSQL PG:"dbname=urban_tax" parcels.geojson \
--           -nln staging_parcels -t_srs EPSG:4326
--
-- After loading, assign ward and zone by spatial join (point-in-polygon on centroid):
UPDATE properties p
   SET ward_id = w.ward_id
  FROM wards w
 WHERE ST_Contains(w.geom, ST_Centroid(p.geom));

UPDATE properties p
   SET zone_id = z.zone_id
  FROM zones z
 WHERE ST_Contains(z.geom, ST_Centroid(p.geom));
