import "./env.js";
import { createApp } from "./app.js";
import { migrate } from "./db/migrate.js";

const port = Number(process.env.PORT) || 4000;

async function main() {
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
