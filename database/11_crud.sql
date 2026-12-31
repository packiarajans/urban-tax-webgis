-- ============================================================
-- 11_crud.sql — helpers to support UI-driven CRUD (ADDITIVE)
--   psql -U postgres -d urban_tax -f database/11_crud.sql
--
-- Why this file exists:
--   properties.geom is GEOMETRY(Polygon,4326) NOT NULL, so a property row
--   cannot be inserted from a plain PostgREST POST (the client has no polygon
--   yet — spatial drawing is deferred). add_property() lets the UI create a
--   property from ordinary attributes plus a lat/lng; it stamps a small
--   placeholder square so the NOT NULL + SRID constraints are satisfied. The
--   parcel can be re-drawn on the map later.
--
--   SECURITY INVOKER: the INSERT runs with the CALLER's role, so the existing
--   table GRANTs + RLS write policy (api_assessor / api_admin) still govern who
--   may create a property. anon / viewer cannot (no EXECUTE grant below).
-- ============================================================

CREATE OR REPLACE FUNCTION public.add_property(
    p_property_id   text,
    p_owner_name    text    DEFAULT NULL,
    p_address       text    DEFAULT NULL,
    p_street        text    DEFAULT NULL,
    p_ward_id       int     DEFAULT NULL,
    p_zone_id       int     DEFAULT NULL,
    p_usage_type    text    DEFAULT 'residential',
    p_built_up_area numeric DEFAULT NULL,
    p_plot_area     numeric DEFAULT NULL,
    p_upic          text    DEFAULT NULL,
    p_locality_class text   DEFAULT NULL,
    p_lat           double precision DEFAULT 13.0827,   -- Chennai centroid fallback
    p_lng           double precision DEFAULT 80.2707
) RETURNS public.properties
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
DECLARE
    r public.properties;
    d double precision := 0.00010;   -- ~11 m half-side placeholder square
    lat double precision := COALESCE(p_lat, 13.0827);
    lng double precision := COALESCE(p_lng, 80.2707);
BEGIN
    INSERT INTO public.properties (
        property_id, owner_name, address, street, ward_id, zone_id,
        usage_type, built_up_area, plot_area, upic, locality_class, geom
    ) VALUES (
        p_property_id,
        NULLIF(p_owner_name, ''),
        NULLIF(p_address, ''),
        NULLIF(p_street, ''),
        p_ward_id,
        p_zone_id,
        COALESCE(NULLIF(p_usage_type, ''), 'residential'),
        p_built_up_area,
        p_plot_area,
        NULLIF(p_upic, ''),
        NULLIF(p_locality_class, ''),
        ST_SetSRID(
            ST_MakeEnvelope(lng - d, lat - d, lng + d, lat + d, 4326)::geometry(Polygon,4326),
            4326)
    )
    RETURNING * INTO r;

    RETURN r;
END $$;

-- Only writers may create properties (viewer/anon excluded).
REVOKE ALL ON FUNCTION public.add_property(
    text, text, text, text, int, int, text, numeric, numeric, text, text,
    double precision, double precision) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.add_property(
    text, text, text, text, int, int, text, numeric, numeric, text, text,
    double precision, double precision) TO api_assessor, api_admin;

-- ------------------------------------------------------------
-- Note on DELETE: property / building / owner / exemption / valuation deletes
-- are admin-only (see 03_roles.sql, 08_expand_security.sql). The UI hides the
-- delete controls for non-admins, and the DB rejects them regardless of the UI.
-- ------------------------------------------------------------
