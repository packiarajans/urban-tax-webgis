# Urban Tax Planning WebGIS

A municipal **property‑tax GIS** for Chennai wards: property & owner records, tax
assessment and payments, an analytical dashboard, reports, defaulter reminders,
an interactive map, user management with role‑based access, and voice search.

Built as an **M.Tech Geoinformatics** project (Dept. of Geography, University of Madras).

---

## 1. Architecture (hybrid)

Three services behind a React frontend, all trusting the **same JWT**:

| Component | Port | Responsibility |
|-----------|------|----------------|
| **PostgreSQL + PostGIS** | 5432 | Data + spatial store; issues the JWT via the `login()` function; RLS + grants enforce access |
| **PostgREST** | 3005 | Main data API — `POST /rpc/login`, table reads, RLS‑guarded writes, report/GeoJSON views |
| **Express (tax service)** | 4500 | Business logic only — tax assessment, payments, **user management**, **password‑reset OTP** |
| **Frontend (React + Vite)** | 5173 | UI (MapLibre map, dashboard, reports, forms) |
| GeoServer *(optional)* | 8595 | Legacy WMS/WFS; the map now reads GeoJSON from PostgREST, so GeoServer is not required |

**Why hybrid:** PostgREST gives instant, RLS‑secured CRUD over the data; the
Express service handles the few operations that need privileged/business logic
(tax calc, payment roll‑up, approving users, hashing OTPs). Both validate the
HS256 JWT that the in‑database `login()` mints.

### Auth & RBAC
- Passwords hashed with **pgcrypto** (`crypt`/bcrypt). JWT signed **in Postgres** (HS256).
- App roles **viewer / assessor / admin** map to Postgres roles **api_viewer / api_assessor / api_admin**.
- Enforcement: table/column **GRANTs** + **Row‑Level Security** (PostgREST) and `requireRole` (Express).
  - viewer = read; assessor = edit properties/assessments/payments; admin = all incl. delete, zone re‑rating, user management.
- Accounts have a lifecycle: **pending → active → disabled**. Self‑registered users are *pending* until an admin approves them; `login()` only issues tokens for **active** accounts.

> **Shared secret** must be identical in three places: DB `app.jwt_secret`,
> `postgrest/postgrest.conf` `jwt-secret`, and `backend/.env` `JWT_SECRET`.
> The `authenticator` role password must match `postgrest.conf` `db-uri`.

---

## 2. Tech stack

- **Frontend:** React 18, TypeScript, Vite, React Router, MapLibre GL. Charts are dependency‑free inline SVG. Voice via the Web Speech API.
- **Backend:** Node + Express + TypeScript, `pg`, `zod`, `jsonwebtoken`, `helmet`, `express-rate-limit`.
- **Data API:** PostgREST (single binary).
- **Database:** PostgreSQL + PostGIS (CRS EPSG:4326).

---

## 3. Repository layout

```
urban-tax-webgis/
├─ database/         # SQL migrations 01..19 (run in order) + seeds
├─ postgrest/        # postgrest.conf
├─ backend/          # Express tax + user service (TypeScript)
│  └─ src/{routes,services,middleware,db}
├─ frontend/         # React + Vite app
│  └─ src/{pages,components,services,types}
├─ geoserver/        # SLD styles (optional)
└─ docs/             # architecture / data dictionary / api spec
```

Key frontend files: `services/postgrest.ts` (data + login), `services/api.ts`
(Express: tax, users, reset), `components/forms.tsx` (govtech UI system),
`components/charts.tsx` (SVG charts), `components/VoiceButton.tsx`,
`services/askData.ts` (dashboard Q&A).

---

## 4. Database migrations (run in order)

Run each **once** against the `urban_tax` database. After any file that creates
or changes a **view or function**, tell PostgREST to reload its schema cache.

```bash
psql -U postgres -d urban_tax -f database/01_schema.sql
psql -U postgres -d urban_tax -f database/02_auth.sql
psql -U postgres -d urban_tax -f database/03_roles.sql
psql -U postgres -d urban_tax -f database/04_rls.sql
psql -U postgres -d urban_tax -f database/05_views.sql
psql -U postgres -d urban_tax -f database/06_triggers.sql
psql -U postgres -d urban_tax -f database/07_expand_schema.sql
psql -U postgres -d urban_tax -f database/08_expand_security.sql
psql -U postgres -d urban_tax -f database/09_expand_views.sql
psql -U postgres -d urban_tax -f database/10_load_wards.sql        # after importing chennai_wards
psql -U postgres -d urban_tax -f database/11_crud.sql              # add_property() RPC
psql -U postgres -d urban_tax -f database/12_dashboard_views.sql   # dashboard aggregates
psql -U postgres -d urban_tax -f database/13_reminders.sql         # defaulters + contact
psql -U postgres -d urban_tax -f database/14_map_views.sql         # wards_geojson
psql -U postgres -d urban_tax -f database/15_region_views.sql      # N/E/W/S region rollup
psql -U postgres -d urban_tax -f database/16_report_detail.sql     # per‑assessment detail (Reports filters, 5‑yr trend)
psql -U postgres -d urban_tax -f database/17_sample_data.sql       # demo data (optional)
psql -U postgres -d urban_tax -f database/18_user_mgmt.sql         # user lifecycle + OTP; changes login()
psql -U postgres -d urban_tax -f database/19_stats.sql             # zone/ward area + property counts

# after any view/function change (12–16, 18, 19):
psql -U postgres -d urban_tax -c "NOTIFY pgrst, 'reload schema';"
```

One‑time DB settings:
```sql
ALTER DATABASE urban_tax SET app.jwt_secret = '<long random string>';
ALTER ROLE authenticator PASSWORD '<matches postgrest.conf db-uri>';
```

Seed users (change these): `admin/admin123`, `assessor/assessor123`, `viewer/viewer123`.

---

## 5. Configuration

**`postgrest/postgrest.conf`** — `db-uri` (authenticator role), `jwt-secret`,
`server-port = 3005`, `db-schemas = "public"`, `db-anon-role = "anon"`.

**`backend/.env`** (copy from `.env.example`):
```
PORT=4500
PGHOST=localhost  PGPORT=5432  PGDATABASE=urban_tax  PGUSER=postgres  PGPASSWORD=...
JWT_SECRET=<same as DB app.jwt_secret and postgrest jwt-secret>
CORS_ORIGIN=http://localhost:5173
OTP_DEV_ECHO=true                 # returns/logs OTP for testing; leave false in production
# optional providers (until set, OTP prints to the backend console):
# SMTP_HOST/PORT/USER/PASS/FROM   (email; also: npm i nodemailer)
# SMS_API_URL / SMS_API_KEY       (SMS via a generic HTTP gateway)
```

**`frontend/.env`**:
```
VITE_POSTGREST_URL=http://localhost:3005
VITE_API_URL=http://localhost:4500/api
VITE_GEOSERVER_URL=http://localhost:8595/geoserver   # optional
VITE_GEOSERVER_WORKSPACE=urbantax
```

---

## 6. Run (development)

Start each in its own terminal (order: DB → PostgREST → backend → frontend):

```bash
# 1) PostgreSQL running with the urban_tax DB + migrations applied

# 2) PostgREST
postgrest postgrest/postgrest.conf            # serves :3005

# 3) Express tax/user service
cd backend && npm install && npm run dev       # serves :4500

# 4) Frontend
cd frontend && npm install && npm run dev      # serves :5173
```

Open http://localhost:5173 and sign in.

> The **backend (:4500) must stay running** for tax assessment, payments, user
> management, registration and password reset. Reads/login work via PostgREST
> alone, so the app partly works with the backend down — but those features fail
> with "Failed to fetch" until it's up.

Type‑check without emitting: `npx tsc --noEmit` (in `frontend/` and `backend/`).
Production build: `npm run build` in each.

---

## 7. Features

- **Dashboard** — KPI cards, usage/status donuts, monthly + **5‑year** tax trends, ward/zone/**region (N/E/W/S)** breakdowns, and a **smart voice/text search** that answers questions (counts, totals, "smallest/largest zone…") or routes to a filtered report / record.
- **Properties / Owners / PropertyDetail** — full role‑gated CRUD (buildings, ownership, valuations, exemptions). Voice search with jump‑to‑record.
- **Assessment & Billing** — server‑side tax calculation and payment recording (Express).
- **Reports** — cascading filter panel (Region→Zone→Ward + Usage/Status/Year + View/Group‑by), analytics, tables, **Print/PDF** and **CSV** export.
- **Reminders** — defaulter list, printable demand notices, CSV.
- **Map Explorer** — vector ward/parcel layers, click popups, revenue **choropleth**.
- **User Management** — registration → admin approval, role changes, enable/disable, password reset via **email/mobile OTP**.

### Region derivation
There is no region column: each property is classified **North/East/West/South** by
its centroid relative to the city centroid (dominant axis wins). To use hand‑assigned
regions, replace the `CASE` in `15_region_views.sql`/`16_report_detail.sql` with a
ward→region lookup.

---

## 8. Known limitations / deferred

- **Email/SMS delivery** for OTP and defaulter notices is **pluggable but not wired** — configure SMTP/SMS in `backend/.env`; until then codes/notices are console/dev‑echo only.
- **Natural‑language → SQL** (free‑form questions) is a future item; the dashboard Q&A today is rule‑based (counts, totals, superlatives).
- Zone charts/area need the **15 GCC zones** loaded and `properties.zone_id` assigned.
- Spatial geometry on property **create** is a placeholder square (from lat/lng); draw exact parcels on the map later.

---

## 9. Troubleshooting (quick)

| Symptom | Cause / fix |
|---------|-------------|
| "Failed to fetch" on user mgmt / register / pay | Backend not running → start `npm run dev` in `backend/` (:4500) |
| New report/endpoint 404s (empty zone chart, reminders blank) | PostgREST cache stale → `NOTIFY pgrst, 'reload schema';` (or restart PostgREST) |
| Login bounces back after F5 | Old build — session now persists; hard‑refresh / restart Vite |
| A new page/feature not appearing | Vite can't hot‑swap **new files** — **restart** `npm run dev` in `frontend/`, then hard‑refresh |
| "smallest zone/ward" says no geometry | Run `19_stats.sql` + `NOTIFY` (adds km² area) |
| Voice not working | Use Chrome/Edge; allow microphone; system volume up for spoken answers |

See **SOP.md** for step‑by‑step operating procedures.
