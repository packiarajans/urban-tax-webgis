-- Extra sample data for the expanded model. Run after 07/08/09.
--   psql -U postgres -d urban_tax -f database/seeds/seed_expand.sql

UPDATE properties SET upic='UPIC-0001', locality_class='residential', street='First Street',
  dist_major_road_m=120, dist_transit_hub_m=800, dist_amenity_m=300,
  water_conn_no='W-1001', electricity_conn_no='E-2001' WHERE property_id='P-001';
UPDATE properties SET upic='UPIC-0002', locality_class='prime_commercial', street='Market Road',
  dist_major_road_m=40, dist_transit_hub_m=250, dist_amenity_m=150,
  water_conn_no='W-1002', electricity_conn_no='E-2002' WHERE property_id='P-002';

INSERT INTO buildings (property_id, carpet_area, built_up_area, plinth_area, floors, structure_type, year_built, condition, occupancy, usage_type) VALUES
  ('P-001', 100, 120, 130, 2, 'rcc', 2010, 'good', 'self', 'residential'),
  ('P-002', 260, 300, 320, 4, 'rcc', 2005, 'average', 'rented', 'commercial')
ON CONFLICT DO NOTHING;

INSERT INTO owners (name, contact_phone, contact_email, govt_tax_id) VALUES
  ('Demo Owner A', '+91-90000-00001', 'ownera@example.com', 'PAN-AAAAA1111A'),
  ('Demo Owner B', '+91-90000-00002', 'ownerb@example.com', 'PAN-BBBBB2222B')
ON CONFLICT DO NOTHING;

INSERT INTO property_owners (property_id, owner_id, ownership_type, share_pct, title_deed_no, registration_date, is_current)
SELECT 'P-001', owner_id, 'sole', 100, 'TD-1001', DATE '2010-06-15', true FROM owners WHERE name='Demo Owner A'
ON CONFLICT DO NOTHING;
INSERT INTO property_owners (property_id, owner_id, ownership_type, share_pct, title_deed_no, registration_date, is_current)
SELECT 'P-002', owner_id, 'sole', 100, 'TD-1002', DATE '2005-03-20', true FROM owners WHERE name='Demo Owner B'
ON CONFLICT DO NOTHING;

INSERT INTO exemptions (property_id, kind, percent, valid_from, notes) VALUES
  ('P-001', 'senior_citizen', 10, DATE '2026-04-01', 'Owner above 60')
ON CONFLICT DO NOTHING;

INSERT INTO valuations (property_id, financial_year, uav, arv, capital_value, method) VALUES
  ('P-001', '2026-2027', 50, 96000, 1200000, 'uav'),
  ('P-002', '2026-2027', 120, 360000, 3000000, 'uav')
ON CONFLICT DO NOTHING;
