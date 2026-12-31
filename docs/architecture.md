# Architecture & Security (Hybrid: PostgREST + Express)

## Components

```
Browser (React/TS + MapLibre)
   |            |                 |
   | login/     | tax assess/pay  | WMS/WFS tiles
   | reads      v                 v
   v      Express (4500)      GeoServer (8595)
PostgREST (3005)  \              /
   \               \            /
    \               v          v
     +--------> PostgreSQL + PostGIS
                (roles, RLS, triggers, login())
```

- **PostgREST** auto-serves the DB: `POST /rpc/login`, table reads, report/GeoJSON views,
  and RLS-guarded PATCH edits. No code — a single binary + `postgrest.conf`.
- **Express tax service** owns business logic only: tax calculation, assessment upsert,
  payment roll-up. It validates the same JWT and writes to Postgres directly.
- **GeoServer** publishes PostGIS layers as OGC services (WMS/WFS) with SLD styling.
- **PostgreSQL + PostGIS** holds geometry + attributes, the roles, RLS, audit triggers,
  and the `login()` signing function.

## Authentication flow
1. Browser `POST /rpc/login` (PostgREST) → Postgres `login()` verifies the bcrypt hash
   (`crypt`) and signs an HS256 JWT with pgcrypto using `app.jwt_secret`.
2. The JWT carries `role` (api_viewer/api_assessor/api_admin), `user_id`, and `app_role`.
3. For reads/edits the browser sends the JWT to PostgREST, which switches into the DB
   role named in the token; Postgres GRANTs + RLS decide what is allowed.
4. For assess/pay the browser sends the same JWT to Express, which verifies it with the
   shared secret and checks `app_role`.

One secret, three places: DB `app.jwt_secret` = `postgrest.conf` jwt-secret =
`backend/.env` JWT_SECRET.

## Security model

### Access control (Postgres roles + RLS + column GRANTs)
- Roles: `anon` (login only), `api_viewer` (read), `api_assessor` (edit properties/tax/
  payments), `api_admin` (all, incl. wards/zones).
- RLS enabled on properties, tax_assessment, payments, wards, zones.
- Column GRANTs add fine control: only `api_admin` may change `zones.rate_factor`
  (the tax multiplier); an assessor can rename a zone but not re-rate it.
- The acting role always comes from the verified JWT, never from client input.

### Data protection
- Passwords hashed with bcrypt via pgcrypto `crypt()` / `gen_salt('bf')`.
- PostgREST parameterizes all queries; Express uses parameterized `pg` queries only.
- Input validated with `zod` in Express before any write.

### Audit
- DB triggers on properties/tax_assessment/payments write to `audit_log` on every
  INSERT/UPDATE/DELETE. The acting user is read from `request.jwt.claims` — set by
  PostgREST automatically, and by Express per-transaction via `set_config()`.
  Single source of truth: whichever API writes, the audit row is created once.

### Network / transport hardening
- Bind PostgREST, Express and GeoServer to localhost during development.
- Deployment: Nginx reverse proxy + TLS in front of all three; DB and GeoServer never
  exposed directly. Change GeoServer's default admin password; enable WFS-T by role only.
- Rotate `jwt-secret` and the `authenticator` password before any real deployment.
- Secrets in `.env` / conf files, git-ignored.

## Roadmap to production
1. Nginx + TLS.
2. Docker (deferred for now).
3. Tighter RLS (e.g. assessor limited to their own wards via a ward_id claim).
4. Automated tests; PostGIS backups; monitoring/logging.
