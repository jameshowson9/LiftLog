//loads server
import "./env.js";
//builds web server
import { createApp } from "./app.js";
//starts up database
import { migrate } from "./db/migrate.js";

const port = Number(process.env.PORT) || 4000;

async function main() {
  //calls function within migrate.ts, using pool.ts to run createa table statements
  await migrate();
  createApp().listen(port, () => {
    console.log(`LiftLog API listening on http://localhost:${port}`);
  });
}

main().catch((err) => {
  console.error("Could not start the server. Is Postgres running and DATABASE_URL correct?");
  console.error(err);
  process.exit(1);
});
