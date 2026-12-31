# API specification (Hybrid)

Two services share one JWT (issued by the Postgres login() function, HS256):
- PostgREST — http://localhost:3005 — login, reads, RLS table access.
- Express tax service — http://localhost:4500/api — assessment + payments.

All requests except /rpc/login need `Authorization: Bearer <token>`.

## PostgREST (data API)

### POST /rpc/login
Body `{ "username": "...", "password": "..." }` -> `{ token, user: { username, role } }`.

### Reads (PostgREST query syntax)
- `GET /properties?select=property_id,owner_name,usage_type`
- `GET /properties?property_id=eq.P-001` -> array with the one row
- `GET /properties?ward_id=eq.1`
- `GET /properties_geojson` — GeoJSON-geometry view
- `GET /report_collection_by_ward` -> `[{ ward_id, name, demand, collected, outstanding }]`
- `GET /report_defaulters` -> rows with due_amount > 0

### Attribute edit (assessor/admin, enforced by RLS + GRANTs)
- `PATCH /properties?property_id=eq.P-001` body `{ "owner_name": "New" }`
  header `Prefer: return=representation`

## Express (business-logic writes)

### POST /api/tax/assess/:propertyId  (assessor, admin)
Body `{ financial_year: "YYYY-YYYY" }` -> computes
tax = area x base_rate x usage_factor x zone_rate_factor, upserts the assessment.
-> `{ assessment_id, tax_amount }`. Audited via DB trigger.

### POST /api/tax/pay/:assessmentId  (assessor, admin)
Body `{ amount, mode?, receipt_no? }` -> records payment, recomputes paid_amount +
status. -> `{ ok: true }`. Audited via DB trigger.

## Status codes
400 invalid input · 401 unauthenticated · 403 role not allowed · 404 not found ·
401 invalid credentials (login) · 500 server error.

## Roles
viewer (read) -> db role api_viewer · assessor (edit) -> api_assessor ·
admin (all, incl. zone rate_factor) -> api_admin. The role travels inside the JWT;
PostgREST switches into it, Express reads it as app_role.
