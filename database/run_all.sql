-- Master runner (fresh install). \ir resolves paths relative to THIS file.
-- psql -U postgres -d urban_tax -f I:\urban-tax-webgis\database\run_all.sql
\ir 01_schema.sql
\ir 02_auth.sql
\ir 03_roles.sql
\ir 04_rls.sql
\ir 05_views.sql
\ir 06_triggers.sql
\ir 07_expand_schema.sql
\ir 08_expand_security.sql
\ir 09_expand_views.sql
\ir seeds/sample_data.sql
\ir seeds/seed_expand.sql
