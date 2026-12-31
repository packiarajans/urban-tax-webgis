import { Pool, PoolClient, QueryResultRow } from 'pg';

// The Express service connects with an app owner/role that can write tax_assessment
// and payments. (Set PGUSER to a role with those privileges, e.g. api_admin's owner
// or a dedicated 'tax_service' login.)
export const pool = new Pool({
  host: process.env.PGHOST,
  port: Number(process.env.PGPORT ?? 5432),
  database: process.env.PGDATABASE,
  user: process.env.PGUSER,
  password: process.env.PGPASSWORD,
  max: 10,
});

// Always parameterize ($1, $2, ...).
export const query = <T extends QueryResultRow = any>(text: string, params?: unknown[]) =>
  pool.query<T>(text, params);

// Run a set of statements in one transaction, first publishing the caller's JWT
// claims so the audit triggers record who acted. `claims` is the raw JSON string.
export async function withAudit<T>(
  claims: string,
  fn: (client: PoolClient) => Promise<T>
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // set_config(..., true) = transaction-local; matches request.jwt.claims used by triggers
    await client.query(`SELECT set_config('request.jwt.claims', $1, true)`, [claims]);
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}
