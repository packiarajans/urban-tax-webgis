-- ============================================================
-- 17_sample_data.sql — rich, re-runnable demo data for testing all features
--   psql -U postgres -d urban_tax -f database/17_sample_data.sql
-- No schema/endpoint changes, so NO PostgREST reload needed — just refresh the app.
--
-- Creates ~42 sample properties (ids S-001..S-042) spread across the four
-- compass regions, each with an owner, a building, valuations, some exemptions,
-- and FIVE financial years of assessments (2022-23 … 2026-27) with a realistic
-- paid / partial / unpaid mix and dated payments. Fully idempotent: re-running
-- wipes the previous S-% sample first.
-- ============================================================
BEGIN;

-- 0) clean any previous sample (cascades buildings/valuations/exemptions/
--    property_owners/tax_assessment/payments via ON DELETE CASCADE)
DELETE FROM properties WHERE property_id LIKE 'S-%';
DELETE FROM owners     WHERE govt_tax_id LIKE 'SOWN-%';

-- 1) owners (one per property, with contact details for reminders)
INSERT INTO owners (name, contact_phone, contact_email, govt_tax_id)
SELECT 'Sample Owner ' || g,
       '+9198' || lpad((40000000 + g)::text, 8, '0'),
       'owner' || g || '@example.com',
       'SOWN-' || lpad(g::text, 3, '0')
FROM generate_series(1, 42) g;

-- 2) properties, spread around Chennai centre so all of N/E/W/S populate
INSERT INTO properties (property_id, owner_name, address, street, usage_type,
                        built_up_area, plot_area, upic, locality_class, geom)
SELECT 'S-' || lpad(g::text, 3, '0'),
       'Sample Owner ' || g,
       'No. ' || g || ', Sample Nagar',
       'Sample Street ' || (g % 10),
       (ARRAY['residential','commercial','industrial','institutional','vacant'])[1 + (g % 5)],
       (50  + (g * 7)  % 400)::numeric,
       (80  + (g * 11) % 600)::numeric,
       'UPIC-S' || lpad(g::text, 3, '0'),
       (ARRAY['prime_commercial','residential','suburban','industrial_belt'])[1 + (g % 4)],
       ST_SetSRID(ST_MakeEnvelope(lng - 0.0001, lat - 0.0001, lng + 0.0001, lat + 0.0001, 4326)
                  ::geometry(Polygon,4326), 4326)
FROM (
  SELECT g,
         80.2100 + (((g % 7) - 3) * 0.020) AS lng,   -- east / west spread
         13.0600 + ((((g / 7) % 7) - 3) * 0.018) AS lat -- north / south spread
  FROM generate_series(1, 42) g
) s;

-- 3) ownership links (current owner)
INSERT INTO property_owners (property_id, owner_id, ownership_type, share_pct,
                             title_deed_no, registration_date, is_current)
SELECT 'S-' || lpad(g::text, 3, '0'), o.owner_id, 'sole', 100,
       'TD-S' || g, DATE '2016-01-01' + (g * 25), true
FROM generate_series(1, 42) g
JOIN owners o ON o.govt_tax_id = 'SOWN-' || lpad(g::text, 3, '0');

-- 4) buildings
INSERT INTO buildings (property_id, carpet_area, built_up_area, plinth_area, floors,
                       structure_type, year_built, condition, occupancy, usage_type)
SELECT 'S-' || lpad(g::text, 3, '0'),
       (40 + (g * 6) % 350)::numeric, (50 + (g * 7) % 400)::numeric, (60 + (g * 7) % 420)::numeric,
       1 + (g % 4),
       (ARRAY['rcc','tiled','temporary'])[1 + (g % 3)],
       1990 + (g % 30),
       (ARRAY['good','average','dilapidated'])[1 + (g % 3)],
       (ARRAY['self','rented','vacant'])[1 + (g % 3)],
       (ARRAY['residential','commercial','industrial','institutional','vacant'])[1 + (g % 5)]
FROM generate_series(1, 42) g;

-- 5) valuations for the two most recent years
INSERT INTO valuations (property_id, financial_year, uav, arv, capital_value, method)
SELECT 'S-' || lpad(g::text, 3, '0'), v.fy,
       (100 + (g % 60))::numeric,
       (20000 + (g * 137) % 60000)::numeric,
       (1000000 + (g * 911) % 6000000)::numeric,
       'uav'
FROM generate_series(1, 42) g
CROSS JOIN (VALUES ('2025-2026'), ('2026-2027')) v(fy);

-- 6) a few exemptions
INSERT INTO exemptions (property_id, kind, percent, valid_from, valid_to, notes)
SELECT 'S-' || lpad(g::text, 3, '0'),
       (ARRAY['senior_citizen','green_building','non_profit'])[1 + (g % 3)],
       (ARRAY[10,25,50])[1 + (g % 3)]::numeric,
       DATE '2024-04-01', DATE '2027-03-31', 'Sample exemption'
FROM generate_series(1, 42) g
WHERE g % 6 = 0;

-- 7) five financial years of assessments, with a paid/partial/unpaid mix that
--    worsens in recent years (so the 5-year trend + defaulters look realistic)
INSERT INTO tax_assessment (property_id, financial_year, assessed_value, tax_amount,
                            paid_amount, arrears, penalty, status)
SELECT 'S-' || lpad(b.g::text, 3, '0'), y.fy,
       round(b.tax0 * (1 + 0.08 * y.yi) * 12)::numeric,
       round(b.tax0 * (1 + 0.08 * y.yi))::numeric                       AS tax,
       round(b.tax0 * (1 + 0.08 * y.yi) * pf.factor)::numeric           AS paid,
       CASE WHEN y.yi >= 1 AND pf.factor < 1 THEN round(b.tax0 * 0.05)::numeric ELSE 0 END,
       CASE WHEN y.yi >= 2 AND pf.factor = 0 THEN round(b.tax0 * 0.03)::numeric ELSE 0 END,
       CASE WHEN pf.factor >= 1 THEN 'paid' WHEN pf.factor > 0 THEN 'partial' ELSE 'unpaid' END
FROM (SELECT g, (2000 + (g % 40) * 150) AS tax0 FROM generate_series(1, 42) g) b
CROSS JOIN (VALUES (0,'2022-2023'),(1,'2023-2024'),(2,'2024-2025'),
                   (3,'2025-2026'),(4,'2026-2027')) y(yi, fy)
CROSS JOIN LATERAL (
  SELECT CASE
    WHEN y.yi <= 1 THEN (ARRAY[0.0,0.5,1.0,1.0,1.0,1.0,1.0,1.0,1.0,1.0])[1 + (b.g % 10)]
    WHEN y.yi =  2 THEN (ARRAY[0.0,0.5,1.0,1.0,1.0])[1 + (b.g % 5)]
    WHEN y.yi =  3 THEN (ARRAY[0.0,0.5,1.0])[1 + (b.g % 3)]
    ELSE                (ARRAY[0.0,0.5])[1 + (b.g % 2)]
  END AS factor
) pf
ON CONFLICT (property_id, financial_year) DO NOTHING;

-- 8) payments for every assessment that has a paid amount, dated within its FY
--    (spread across months so the monthly trend is populated)
INSERT INTO payments (assessment_id, amount, paid_on, mode, receipt_no)
SELECT t.assessment_id, t.paid_amount,
       (to_date(left(t.financial_year, 4) || '-04-01', 'YYYY-MM-DD')
        + ((t.assessment_id * 7) % 330))::date,
       (ARRAY['online','counter','cheque'])[1 + (t.assessment_id % 3)],
       'RCPT-' || t.assessment_id
FROM tax_assessment t
JOIN properties p ON p.property_id = t.property_id
WHERE p.property_id LIKE 'S-%' AND t.paid_amount > 0;

-- 9) spatially assign each sample property to a real ward / zone (where geometry exists)
UPDATE properties p SET ward_id = w.ward_id
FROM wards w
WHERE p.property_id LIKE 'S-%' AND w.geom IS NOT NULL
  AND ST_Contains(w.geom, ST_Centroid(p.geom));

UPDATE properties p SET zone_id = z.zone_id
FROM zones z
WHERE p.property_id LIKE 'S-%' AND z.geom IS NOT NULL
  AND ST_Contains(z.geom, ST_Centroid(p.geom));

COMMIT;

-- sanity checks
SELECT count(*) AS sample_properties FROM properties WHERE property_id LIKE 'S-%';
SELECT financial_year, count(*) AS assessments,
       sum(tax_amount)::bigint AS demand, sum(paid_amount)::bigint AS collected
FROM tax_assessment t JOIN properties p ON p.property_id = t.property_id
WHERE p.property_id LIKE 'S-%'
GROUP BY financial_year ORDER BY financial_year;
SELECT status, count(*) FROM tax_assessment t JOIN properties p ON p.property_id = t.property_id
WHERE p.property_id LIKE 'S-%' GROUP BY status;
