-- ============================================================
-- 01_schema.sql — tables (PostgreSQL 14-18 + PostGIS)
-- Run order: 01_schema, 02_auth, 03_roles, 04_rls, 05_views, 06_triggers, then seeds.
-- CRS: EPSG:4326 (WGS84).
-- ============================================================
CREATE EXTENSION IF NOT EXISTS postgis;

CREATE TABLE IF NOT EXISTS wards (
    ward_id     SERIAL PRIMARY KEY,
    name        VARCHAR(120) NOT NULL,
    ward_no     VARCHAR(30),
    geom        GEOMETRY(MultiPolygon, 4326)
);

CREATE TABLE IF NOT EXISTS zones (
    zone_id     SERIAL PRIMARY KEY,
    name        VARCHAR(120) NOT NULL,
    rate_factor NUMERIC(6,3) NOT NULL DEFAULT 1.0,
    geom        GEOMETRY(MultiPolygon, 4326)
);

CREATE TABLE IF NOT EXISTS properties (
    property_id    VARCHAR(40) PRIMARY KEY,
    owner_name     VARCHAR(200),
    address        TEXT,
    ward_id        INTEGER REFERENCES wards(ward_id),
    zone_id        INTEGER REFERENCES zones(zone_id),
    usage_type     VARCHAR(30) NOT NULL DEFAULT 'residential',
    built_up_area  NUMERIC(12,2),
    plot_area      NUMERIC(12,2),
    geom           GEOMETRY(Polygon, 4326) NOT NULL,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS tax_assessment (
    assessment_id   SERIAL PRIMARY KEY,
    property_id     VARCHAR(40) NOT NULL REFERENCES properties(property_id) ON DELETE CASCADE,
    financial_year  VARCHAR(9) NOT NULL,
    assessed_value  NUMERIC(14,2) NOT NULL DEFAULT 0,
    tax_amount      NUMERIC(14,2) NOT NULL DEFAULT 0,
    paid_amount     NUMERIC(14,2) NOT NULL DEFAULT 0,
    due_amount      NUMERIC(14,2) GENERATED ALWAYS AS (tax_amount - paid_amount) STORED,
    status          VARCHAR(20) NOT NULL DEFAULT 'unpaid',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (property_id, financial_year)
);

CREATE TABLE IF NOT EXISTS payments (
    payment_id     SERIAL PRIMARY KEY,
    assessment_id  INTEGER NOT NULL REFERENCES tax_assessment(assessment_id) ON DELETE CASCADE,
    amount         NUMERIC(14,2) NOT NULL,
    paid_on        DATE NOT NULL DEFAULT CURRENT_DATE,
    mode           VARCHAR(30),
    receipt_no     VARCHAR(50),
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_log (
    audit_id     BIGSERIAL PRIMARY KEY,
    user_id      INTEGER,
    action       VARCHAR(30) NOT NULL,
    entity       VARCHAR(40) NOT NULL,
    entity_id    VARCHAR(50),
    detail       JSONB,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_properties_geom ON properties USING GIST (geom);
CREATE INDEX IF NOT EXISTS idx_wards_geom      ON wards      USING GIST (geom);
CREATE INDEX IF NOT EXISTS idx_zones_geom      ON zones      USING GIST (geom);
CREATE INDEX IF NOT EXISTS idx_properties_ward ON properties (ward_id);
CREATE INDEX IF NOT EXISTS idx_properties_zone ON properties (zone_id);
CREATE INDEX IF NOT EXISTS idx_assess_property ON tax_assessment (property_id);
CREATE INDEX IF NOT EXISTS idx_assess_status   ON tax_assessment (status);
