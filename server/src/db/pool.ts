//the connection from the server to the db

//ensures database url is set before its read
import "../env.js";
import pg from "pg";

//postgres sends values as text tagged with a certain type id
// Return DATE columns as plain 'YYYY-MM-DD' strings. The default parser turns
// them into JS Dates at local midnight, which shifts days across time zones.
//1082 is date type
pg.types.setTypeParser(1082, (value) => value);

// NUMERIC comes back as a string by default; weights fit comfortably in a double.
//1700 is data type
pg.types.setTypeParser(1700, (value) => Number.parseFloat(value));
// COUNT(*) and other BIGINTs come back as strings; our counts are small.
//20 is integer type
pg.types.setTypeParser(20, (value) => Number.parseInt(value, 10));

//every connection requires a new postgres process, pool opens conncetions as they are needed, maintaining and reusing only 10
const connectionString =
  process.env.DATABASE_URL ?? "postgres://liftlog:liftlog@localhost:5432/liftlog";


export const pool = new pg.Pool({ connectionString });

export async function withTransaction<T>(fn: (client: pg.PoolClient) => Promise<T>): Promise<T> {

  
  //a transaction belongs to one connection as it lives in one backend process, therefore begin and insert must be mapped to the same connection 
  //pool.connect borrows one connection from server to db keeping it for all statements below
  const client = await pool.connect();
  try {
    //starts the transaction
    await client.query("BEGIN");
    //runs callers queries on this same connection
    const result = await fn(client);
    //writes to disk making permanent
    await client.query("COMMIT");
    return result;
    //if anything throws error, rollback undoes it all, passing on error
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
    //always returns connection to pool after using it to connect server to db facilitating the servicing of the clients query
  } finally {
    client.release();
  }
}
