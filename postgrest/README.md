# PostgREST — main data API

PostgREST auto-serves the database tables/views over REST and validates JWTs.
It runs as a single binary — no code to build.

## Install
Download the Windows binary from https://github.com/PostgREST/postgrest/releases
(unzip `postgrest.exe` anywhere on your PATH).

## One-time DB setup (before starting)
Run the SQL in `../database` in order (or `run_all.sql`), then set the JWT secret on
the database so `login()` can sign tokens:

```sql
ALTER DATABASE urban_tax SET app.jwt_secret = 'a_long_random_string_min_32_chars';
```

Use the **same** string in three places:
- `ALTER DATABASE ... app.jwt_secret` (above)
- `postgrest.conf` → `jwt-secret`
- `backend/.env` → `JWT_SECRET`

Also set the `authenticator` password to match `db-uri` in `postgrest.conf`:
```sql
ALTER ROLE authenticator PASSWORD 'change_me_authenticator';
```

## Run
```bash
postgrest postgrest/postgrest.conf
```
PostgREST listens on http://localhost:3005

## Endpoints (examples)
- Login:            `POST /rpc/login`  body `{ "username": "...", "password": "..." }` → `{ token, user }`
- Properties:       `GET /properties?select=property_id,owner_name,usage_type`
- One property:     `GET /properties?property_id=eq.P-001`
- Filter by ward:   `GET /properties?ward_id=eq.1`
- GeoJSON view:     `GET /properties_geojson`
- Reports:          `GET /report_collection_by_ward` · `GET /report_defaulters`
- Edit (assessor):  `PATCH /properties?property_id=eq.P-001` body `{ "owner_name": "New" }`
  with header `Authorization: Bearer <token>`

All requests except `/rpc/login` need the `Authorization: Bearer <token>` header.
Tax **assessment** and **payments** go through the Express service (business logic), not here.

## Security notes
- Keep PostgREST bound to 127.0.0.1; expose it only via Nginx with TLS later.
- Access is enforced by Postgres GRANTs + RLS — the role comes from the JWT, never the client.
- Rotate `jwt-secret` and the authenticator password before any real deployment.
