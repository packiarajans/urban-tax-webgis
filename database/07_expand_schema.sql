-- ============================================================
-- 07_expand_schema.sql — richer municipal data model (ADDITIVE migration)
-- Safe to run on the already-loaded DB: only ADDs columns/tables (IF NOT EXISTS).
--   psql -U postgres -d urban_tax -f database/07_expand_schema.sql
-- ============================================================

-- ---- 1. Spatial & geographic (extend properties) ----
ALTER TABLE properties ADD COLUMN IF NOT EXISTS upic            VARCHAR(40);      -- Unique Property ID Code
ALTER TABLE properties ADD COLUMN IF NOT EXISTS locality_class  VARCHAR(30);      -- prime_commercial/residential/suburban
ALTER TABLE properties ADD COLUMN IF NOT EXISTS street          VARCHAR(200);
ALTER TABLE properties ADD COLUMN IF NOT EXISTS dist_major_road_m   NUMERIC(10,1);
ALTER TABLE properties ADD COLUMN IF NOT EXISTS dist_transit_hub_m  NUMERIC(10,1);
ALTER TABLE properties ADD COLUMN IF NOT EXISTS dist_amenity_m      NUMERIC(10,1);
ALTER TABLE properties ADD COLUMN IF NOT EXISTS water_conn_no       VARCHAR(50);
ALTER TABLE properties ADD COLUMN IF NOT EXISTS electricity_conn_no VARCHAR(50);
CREATE UNIQUE INDEX IF NOT EXISTS idx_properties_upic ON properties (upic) WHERE upic IS NOT NULL;

-- ---- 2. Physical & building characteristics (one property -> many buildings) ----
CREATE TABLE IF NOT EXISTS buildings (
    building_id     SERIAL PRIMARY KEY,
    property_id     VARCHAR(40) NOT NULL REFERENCES properties(property_id) ON DELETE CASCADE,
    carpet_area     NUMERIC(12,2),      -- m²
    built_up_area   NUMERIC(12,2),
    plinth_area     NUMERIC(12,2),
    floors          INTEGER,
    structure_type  VARCHAR(30),        -- rcc/tiled/temporary
    year_built      INTEGER,
    condition       VARCHAR(30),        -- good/average/dilapidated (depreciation)
    occupancy       VARCHAR(20),        -- self/rented/vacant
    usage_type      VARCHAR(30),        -- residential/commercial/industrial/institutional/vacant
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_buildings_property ON buildings (property_id);

-- ---- 3. Ownership & legal ----
CREATE TABLE IF NOT EXISTS owners (
    owner_id      SERIAL PRIMARY KEY,
    name          VARCHAR(200) NOT NULL,
    contact_phone VARCHAR(30),
    contact_email VARCHAR(120),
    govt_tax_id   VARCHAR(40),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- link table: ownership history + legal details, current owner flagged
CREATE TABLE IF NOT EXISTS property_owners (
    id                SERIAL PRIMARY KEY,
    property_id       VARCHAR(40) NOT NULL REFERENCES properties(property_id) ON DELETE CASCADE,
    owner_id          INTEGER NOT NULL REFERENCES owners(owner_id),
    ownership_type    VARCHAR(30),         -- sole/joint/lease
    share_pct         NUMERIC(5,2) DEFAULT 100,
    title_deed_no     VARCHAR(60),
    registration_date DATE,
    encumbrance       TEXT,
    is_current        BOOLEAN NOT NULL DEFAULT true
);
CREATE INDEX IF NOT EXISTS idx_propowners_property ON property_owners (property_id);
CREATE INDEX IF NOT EXISTS idx_propowners_owner    ON property_owners (owner_id);

-- exemptions / concessions
CREATE TABLE IF NOT EXISTS exemptions (
    exemption_id  SERIAL PRIMARY KEY,
    property_id   VARCHAR(40) NOT NULL REFERENCES properties(property_id) ON DELETE CASCADE,
    kind          VARCHAR(40) NOT NULL,   -- senior_citizen/green_building/non_profit/other
    percent       NUMERIC(5,2),           -- % rebate on tax
    valid_from    DATE,
    valid_to      DATE,
    notes         TEXT
);
CREATE INDEX IF NOT EXISTS idx_exemptions_property ON exemptions (property_id);

-- ---- 4. Financial & valuation ----
CREATE TABLE IF NOT EXISTS valuations (
    valuation_id   SERIAL PRIMARY KEY,
    property_id    VARCHAR(40) NOT NULL REFERENCES properties(property_id) ON DELETE CASCADE,
    financial_year VARCHAR(9) NOT NULL,
    uav            NUMERIC(12,2),   -- Unit Area Value (per m²)
    arv            NUMERIC(14,2),   -- Annual Rental Value
    capital_value  NUMERIC(16,2),   -- Guidance / market value
    method         VARCHAR(20),     -- uav/arv/capital
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (property_id, financial_year)
);
CREATE INDEX IF NOT EXISTS idx_valuations_property ON valuations (property_id);

-- billing extras on the existing assessment (arrears + penalty)
ALTER TABLE tax_assessment ADD COLUMN IF NOT EXISTS arrears NUMERIC(14,2) NOT NULL DEFAULT 0;
ALTER TABLE tax_assessment ADD COLUMN IF NOT EXISTS penalty NUMERIC(14,2) NOT NULL DEFAULT 0;
