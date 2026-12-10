import "../env.js";
import pg from "pg";

// Return DATE columns as plain 'YYYY-MM-DD' strings. The default parser turns
// them into JS Dates at local midnight, which shifts days across time zones.
pg.types.setTypeParser(1082, (value) => value);
// NUMERIC comes back as a string by default; weights fit comfortably in a double.
pg.types.setTypeParser(1700, (value) => Number.parseFloat(value));
// COUNT(*) and other BIGINTs come back as strings; our counts are small.
pg.types.setTypeParser(20, (value) => Number.parseInt(value, 10));

const connectionString =
  process.env.DATABASE_URL ?? "postgres://liftlog:liftlog@localhost:5432/liftlog";

export const pool = new pg.Pool({ connectionString });

export async function withTransaction<T>(fn: (client: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}
