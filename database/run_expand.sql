-- For a DB that already ran 01..06 + sample_data. Adds the expanded model.
-- \ir resolves paths relative to THIS file, so it works from any cwd.
-- psql -U postgres -d urban_tax -f I:\urban-tax-webgis\database\run_expand.sql
\ir 07_expand_schema.sql
\ir 08_expand_security.sql
\ir 09_expand_views.sql
\ir seeds/seed_expand.sql
