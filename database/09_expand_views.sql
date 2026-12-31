-- ============================================================
-- 09_expand_views.sql — richer read views served by PostgREST (ADDITIVE)
--   psql -U postgres -d urban_tax -f database/09_expand_views.sql
-- ============================================================

-- Full property profile (current owner + latest valuation + latest assessment).
CREATE OR REPLACE VIEW property_full AS
SELECT
  p.property_id, p.upic, p.owner_name, p.address, p.street, p.locality_class,
  p.usage_type, p.built_up_area, p.plot_area,
  p.ward_id, w.name AS ward_name,
  p.zone_id, z.name AS zone_name, z.rate_factor,
  p.dist_major_road_m, p.dist_transit_hub_m, p.dist_amenity_m,
  p.water_conn_no, p.electricity_conn_no,
  o.name AS current_owner, o.contact_phone, o.contact_email,
  po.ownership_type, po.title_deed_no, po.registration_date,
  v.financial_year AS val_year, v.uav, v.arv, v.capital_value,
  t.financial_year AS tax_year, t.tax_amount, t.arrears, t.penalty,
  t.paid_amount, t.due_amount, t.status
FROM properties p
LEFT JOIN wards w ON w.ward_id = p.ward_id
LEFT JOIN zones z ON z.zone_id = p.zone_id
LEFT JOIN LATERAL (
  SELECT po.* FROM property_owners po
   WHERE po.property_id = p.property_id AND po.is_current
   ORDER BY po.id DESC LIMIT 1
) po ON true
LEFT JOIN owners o ON o.owner_id = po.owner_id
LEFT JOIN LATERAL (
  SELECT * FROM valuations v WHERE v.property_id = p.property_id
   ORDER BY financial_year DESC LIMIT 1
) v ON true
LEFT JOIN LATERAL (
  SELECT * FROM tax_assessment t WHERE t.property_id = p.property_id
   ORDER BY financial_year DESC LIMIT 1
) t ON true;

-- Billing ledger: net payable including arrears + penalty.
CREATE OR REPLACE VIEW billing_ledger AS
SELECT t.assessment_id, t.property_id, p.owner_name, p.ward_id,
       t.financial_year, t.tax_amount, t.arrears, t.penalty, t.paid_amount,
       (t.tax_amount + t.arrears + t.penalty - t.paid_amount) AS net_due,
       t.status
FROM tax_assessment t
JOIN properties p ON p.property_id = t.property_id
ORDER BY t.financial_year DESC, t.property_id;

GRANT SELECT ON property_full, billing_ledger
  TO api_viewer, api_assessor, api_admin;
