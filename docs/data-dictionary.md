# Data dictionary

CRS for all spatial columns: **EPSG:4326 (WGS84)**. Reproject to a local UTM zone
(e.g. EPSG:32644 for Chennai) when computing accurate areas.

## properties
| column        | type                    | notes |
|---------------|-------------------------|-------|
| property_id   | VARCHAR(40) PK          | unique assessment / plot number — the geometry↔attribute link |
| owner_name    | VARCHAR(200)            | personal data |
| address       | TEXT                    | |
| ward_id       | INT FK → wards          | assigned by spatial join |
| zone_id       | INT FK → zones          | drives rate_factor |
| usage_type    | VARCHAR(30)             | residential/commercial/industrial/vacant |
| built_up_area | NUMERIC(12,2)           | m² |
| plot_area     | NUMERIC(12,2)           | m² |
| geom          | GEOMETRY(Polygon,4326)  | GiST-indexed |

## tax_assessment
| column         | type          | notes |
|----------------|---------------|-------|
| assessment_id  | SERIAL PK     | |
| property_id    | FK            | |
| financial_year | VARCHAR(9)    | e.g. 2026-2027 |
| assessed_value | NUMERIC(14,2) | |
| tax_amount     | NUMERIC(14,2) | from tax calculation service |
| paid_amount    | NUMERIC(14,2) | rolled up from payments |
| due_amount     | generated     | tax_amount − paid_amount |
| status         | VARCHAR(20)   | unpaid/partial/paid |

## payments
| column        | type          | notes |
|---------------|---------------|-------|
| payment_id    | SERIAL PK     | |
| assessment_id | FK            | |
| amount        | NUMERIC(14,2) | |
| paid_on       | DATE          | |
| mode          | VARCHAR(30)   | cash/online/cheque |
| receipt_no    | VARCHAR(50)   | |

## wards / zones
| column      | type                        | notes |
|-------------|-----------------------------|-------|
| ward_id/zone_id | SERIAL PK               | |
| name        | VARCHAR(120)                | |
| rate_factor | NUMERIC(6,3) (zones only)   | multiplier in tax calc |
| geom        | GEOMETRY(MultiPolygon,4326) | GiST-indexed |

## users
| column        | type        | notes |
|---------------|-------------|-------|
| user_id       | SERIAL PK   | |
| username      | VARCHAR(60) | unique |
| password_hash | TEXT        | bcrypt |
| role          | VARCHAR(20) | viewer/assessor/admin |

## audit_log
| column     | type       | notes |
|------------|------------|-------|
| audit_id   | BIGSERIAL  | |
| user_id    | FK         | who |
| action     | VARCHAR    | INSERT/UPDATE/DELETE |
| entity     | VARCHAR    | table name |
| entity_id  | VARCHAR    | affected row id |
| detail     | JSONB      | change payload |
| created_at | TIMESTAMPTZ| when |
