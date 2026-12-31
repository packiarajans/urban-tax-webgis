-- Sample data for local development. Run after 01..06.
-- Passwords are hashed with auth.hash_password() so login() works out of the box.

INSERT INTO wards (name, ward_no, geom) VALUES
  ('Ward 1', 'W1', ST_Multi(ST_GeomFromText('POLYGON((80.26 13.06,80.28 13.06,80.28 13.08,80.26 13.08,80.26 13.06))',4326))),
  ('Ward 2', 'W2', ST_Multi(ST_GeomFromText('POLYGON((80.28 13.06,80.30 13.06,80.30 13.08,80.28 13.08,80.28 13.06))',4326)))
ON CONFLICT DO NOTHING;

INSERT INTO zones (name, rate_factor, geom) VALUES
  ('Residential Zone', 1.0, ST_Multi(ST_GeomFromText('POLYGON((80.26 13.06,80.28 13.06,80.28 13.08,80.26 13.08,80.26 13.06))',4326))),
  ('Commercial Core',  1.5, ST_Multi(ST_GeomFromText('POLYGON((80.28 13.06,80.30 13.06,80.30 13.08,80.28 13.08,80.28 13.06))',4326)))
ON CONFLICT DO NOTHING;

INSERT INTO properties (property_id, owner_name, address, ward_id, zone_id, usage_type, built_up_area, plot_area, geom) VALUES
  ('P-001','Demo Owner A','12 First St', 1, 1, 'residential', 120.0, 200.0,
     ST_GeomFromText('POLYGON((80.265 13.065,80.266 13.065,80.266 13.066,80.265 13.066,80.265 13.065))',4326)),
  ('P-002','Demo Owner B','8 Market Rd', 2, 2, 'commercial', 300.0, 350.0,
     ST_GeomFromText('POLYGON((80.285 13.065,80.286 13.065,80.286 13.066,80.285 13.066,80.285 13.065))',4326))
ON CONFLICT DO NOTHING;

INSERT INTO tax_assessment (property_id, financial_year, assessed_value, tax_amount, paid_amount, status) VALUES
  ('P-001','2026-2027', 1200000, 6000, 6000, 'paid'),
  ('P-002','2026-2027', 3000000, 22500, 10000, 'partial')
ON CONFLICT DO NOTHING;

-- Users: admin/assessor/viewer. Change these passwords after first login.
INSERT INTO auth.users (username, password_hash, full_name, app_role, db_role) VALUES
  ('admin',    auth.hash_password('admin123'),    'Administrator', 'admin',    'api_admin'),
  ('assessor', auth.hash_password('assessor123'), 'Field Assessor','assessor', 'api_assessor'),
  ('viewer',   auth.hash_password('viewer123'),   'Read Only',     'viewer',   'api_viewer')
ON CONFLICT (username) DO NOTHING;
