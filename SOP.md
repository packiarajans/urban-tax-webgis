# Standard Operating Procedure — Urban Tax Planning WebGIS

Step‑by‑step procedures for running and operating the system. For architecture
and setup details see **README.md**.

Roles referred to below: **Viewer** (read‑only), **Assessor** (edit data), **Admin**
(everything, incl. users). Controls that a role can't use are hidden and also
blocked by the database.

---

## A. Starting the system (each working session)

Start in this order; each runs in its own terminal/window:

1. **PostgreSQL** service is running (it hosts the `urban_tax` database).
2. **PostgREST:** `postgrest postgrest/postgrest.conf` → listens on **:3005**.
3. **Backend service:** in `backend/` run `npm run dev` → listens on **:4500**.
   *(Required for assessment, payments, user management, registration, password reset.)*
4. **Frontend:** in `frontend/` run `npm run dev` → open **http://localhost:5173**.

**Health check:** open http://localhost:4500/api/health → should show `{"ok":true}`.
If the app says **"Failed to fetch"**, the backend (step 3) is not running.

**Shutting down:** Ctrl+C each terminal. Data is safe in PostgreSQL.

> After importing new data or changing any SQL **view/function**, run once:
> `psql -U postgres -d urban_tax -c "NOTIFY pgrst, 'reload schema';"`
> If a **new frontend feature** doesn't appear, **restart** the Vite dev server
> (Ctrl+C then `npm run dev`) and hard‑refresh (Ctrl+Shift+R) — Vite can't
> hot‑load newly added files.

---

## B. Signing in, registration & password reset

### B1. Sign in
Go to the app → **Sign in** tab → username + password. Seed accounts:
`admin/admin123`, `assessor/assessor123`, `viewer/viewer123` (change these in production).
Sessions persist across refresh; use **Sign out** (sidebar) to end.

### B2. Request a new account (any user)
Login screen → **Register** → fill username, name, email, phone, requested role, password →
**Request account**. The account is **pending** and cannot sign in until an admin approves it.

### B3. Forgot password (OTP)
Login screen → **Forgot** → enter username or email, choose **Email** or **Mobile (SMS)** →
**Send OTP**. Enter the 6‑digit code + a new password → **Reset password**.
- The code expires in **10 minutes**, is single‑use, and locks after 5 wrong tries.
- **Until an email/SMS provider is configured**, the code is printed to the backend
  console (`backend/backend-dev.log`) and — when `OTP_DEV_ECHO=true` — shown on screen.

---

## C. Admin — User management  *(Admin only)*

Sidebar → **Users**.

- **Approve a pending account:** row → **Approve** → choose the role → confirm. The user can now sign in.
- **Reject a pending account:** row → **Reject** (disables it).
- **Change a role:** active row → **Role** → pick viewer/assessor/admin.
- **Disable / Enable:** active row → **Disable** (blocks sign‑in); disabled row → **Enable**.
  *(You cannot disable your own account.)*
- **Reset a user's password:** active row → **Reset pw** → set a new password and share it securely.

---

## D. Property lifecycle

### D1. Add a property  *(Assessor/Admin)*
Sidebar → **Properties** → **+ New property** → fill ID, UPIC, owner, usage type,
locality, ward, zone, areas, address; optionally **latitude/longitude** (a temporary
parcel marker is placed there — the exact boundary is drawn on the map later). Save.

### D2. Edit / delete
Properties list → **Edit** (assessor/admin) or **Delete** (admin only).

### D3. Add related records
Open a property → tabs:
- **Physical** → **+ Add building** (structure, floors, areas, condition…).
- **Ownership** → **+ Link owner** (pick from the Owners registry) and **+ Add exemption**.
- **Valuation** → **+ Add valuation** (one per financial year: UAV/ARV/capital).
- **Spatial** → **Edit attributes** to update address/ward/zone/distances/connections.

### D4. Owners registry  *(Assessor/Admin)*
Sidebar → **Owners** → **+ New owner** (name, phone, email, govt tax ID). Link owners to
properties from the property's **Ownership** tab. Voice/text search supported.

---

## E. Assessment & Billing

### E1. Assess tax  *(Assessor/Admin)*
Sidebar → **Assessment** → enter Property ID + financial year (e.g. `2026-2027`) →
**Load** → **Recalculate & save assessment**. Tax = built‑up area × base rate × usage
factor × zone rate factor (server‑side).

### E2. Record a payment  *(Assessor/Admin)*
Sidebar → **Billing** → find the assessment row → **Pay** → enter amount → **Save payment**.
Status updates automatically to paid / partial / unpaid.

---

## F. Reports  *(all roles)*

Sidebar → **Reports**. Use the **Report Filters** panel:
- **Region → Zone → Ward** cascade (each choice narrows the next), plus **Usage / Status / Financial year**.
- **View** = Summary or Defaulters; **Group by** = Ward / Zone / Region / Usage.
- **Clear (N)** resets filters.

Everything below (KPIs, charts, tables, 5‑year trend) reflects the current filters.
- **Export CSV:** **Summary CSV** (current group‑by) or **Defaulters CSV**.
- **PDF:** **Print / PDF** → in the print dialog choose *Save as PDF*.

---

## G. Reminders (defaulters)  *(Assessor/Admin)*

Sidebar → **Reminders**:
1. Filter by ward / owner / minimum due; tick rows (or leave none to act on all shown).
2. **Print notices** → a print view of one demand notice per property opens → *Save as PDF* to keep copies.
3. **Download CSV** → the defaulter list as a spreadsheet.

Rows with **no owner contact** are flagged. Automated email/SMS sending needs a
provider (deferred) — set the issuing authority name in `Reminders.tsx` (`AUTHORITY`).

---

## H. Map Explorer  *(all roles)*

Sidebar → **Map Explorer**:
- **Click a ward** → popup with demand / collected / outstanding / rate.
- **Click a parcel** → popup with owner/usage/ward + **Open full record →**.
- **Colour wards by** (top‑left): outstanding / collected / collection rate — legend bottom‑left.

Requires ward geometry (`10_load_wards.sql`) and `14_map_views.sql`.

---

## I. Dashboard search & voice  *(all roles)*

Sidebar → **Dashboard** → the **Search** box (with mic):
- **Ask a question** (typed or by mic): "how many zones", "which is the smallest ward",
  "total outstanding", "collection rate", "top 3 wards by outstanding". The answer shows
  inline; **voice questions are also spoken aloud**, and **🔊** replays any answer.
- **Say/type a name** (region, zone, ward, property ID, owner): opens the pre‑filtered
  Report or the property record.
- Voice needs Chrome/Edge, microphone permission, and (for spoken replies) system volume.

"Smallest/largest zone/ward **by area**" needs `19_stats.sql` applied.

---

## J. Routine maintenance

- **Backups:** back up the PostgreSQL database regularly — `pg_dump urban_tax > urban_tax_YYYYMMDD.sql`. This is the single source of truth (all app data lives here).
- **Rotate credentials:** change the seed passwords; keep the JWT secret identical across DB / PostgREST / backend `.env`.
- **Reload after SQL changes:** `NOTIFY pgrst, 'reload schema';`.
- **Adding sample/demo data:** `psql -U postgres -d urban_tax -f database/17_sample_data.sql` (re‑runnable; replaces the `S-%` sample set).
- **Logs:** backend → `backend/backend-dev.log`; frontend dev → `frontend/vite-dev.log`.

---

## K. Common issues

| Symptom | Action |
|---------|--------|
| "Failed to fetch" (users/register/pay) | Start the backend (`npm run dev` in `backend/`, :4500) |
| Blank zone chart / reminders / new report | `NOTIFY pgrst, 'reload schema';` (or restart PostgREST) |
| New feature/page missing after an update | Restart the Vite dev server, then hard‑refresh (Ctrl+Shift+R) |
| Kicked to login on refresh | Hard‑refresh once to load the current build (session persists) |
| "smallest zone/ward" gives no area answer | Apply `19_stats.sql` + `NOTIFY` |
| OTP not received | No email/SMS provider yet — read the code from `backend/backend-dev.log` (dev mode) |
| Can't sign in a brand‑new account | It's **pending** — an admin must approve it in **Users** |
