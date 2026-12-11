import { pathToFileURL } from "node:url";
import { pool } from "./pool.js";
import { EXERCISE_CATALOG } from "./exerciseCatalog.js";

// Every statement is idempotent, so this runs safely on each server start.
const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id             SERIAL PRIMARY KEY,
  username       TEXT NOT NULL,
  preferred_unit TEXT NOT NULL DEFAULT 'lb' CHECK (preferred_unit IN ('lb', 'kg')),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- Usernames are unique regardless of case ("James" and "james" are the same account).
CREATE UNIQUE INDEX IF NOT EXISTS users_username_lower_idx ON users (lower(username));

CREATE TABLE IF NOT EXISTS sessions (
  token      TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS exercises (
  id           SERIAL PRIMARY KEY,
  name         TEXT NOT NULL,
  category     TEXT NOT NULL CHECK (category IN ('free_weight', 'machine')),
  muscle_group TEXT NOT NULL,
  user_id      INTEGER REFERENCES users(id) ON DELETE CASCADE, -- NULL means built-in
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS exercises_builtin_name_idx
  ON exercises (lower(name)) WHERE user_id IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS exercises_user_name_idx
  ON exercises (user_id, lower(name)) WHERE user_id IS NOT NULL;

-- One entry = one exercise performed on one date, made up of one or more sets.
CREATE TABLE IF NOT EXISTS entries (
  id           SERIAL PRIMARY KEY,
  user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  exercise_id  INTEGER NOT NULL REFERENCES exercises(id) ON DELETE CASCADE,
  performed_on DATE NOT NULL,
  unit         TEXT NOT NULL CHECK (unit IN ('lb', 'kg')),
  notes        TEXT NOT NULL DEFAULT '',
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS entries_user_exercise_idx
  ON entries (user_id, exercise_id, performed_on DESC);
CREATE INDEX IF NOT EXISTS entries_user_recent_idx
  ON entries (user_id, performed_on DESC, id DESC);

CREATE TABLE IF NOT EXISTS sets (
  id       SERIAL PRIMARY KEY,
  entry_id INTEGER NOT NULL REFERENCES entries(id) ON DELETE CASCADE,
  position SMALLINT NOT NULL,
  reps     SMALLINT NOT NULL CHECK (reps BETWEEN 1 AND 100),
  weight   NUMERIC(7, 2) NOT NULL CHECK (weight >= 0),
  UNIQUE (entry_id, position)
);
`;

export async function migrate(): Promise<void> {
  //runs all create statements within schema above in one go creating db
  await pool.query(SCHEMA);

  const names = EXERCISE_CATALOG.map((e) => e.name);
  const categories = EXERCISE_CATALOG.map((e) => e.category);
  const groups = EXERCISE_CATALOG.map((e) => e.muscleGroup);

  //borrows a connection process allowing connection to be made from server to db running a query adn then returning the connection
  await pool.query(
    //loads all excercises into the db unnest zips all into rows, on conflift if already exists skip so restart never creates duplicates
    `INSERT INTO exercises (name, category, muscle_group)
     SELECT * FROM unnest($1::text[], $2::text[], $3::text[])
     ON CONFLICT DO NOTHING`,
    [names, categories, groups],
  );
}

// Allow `npm run db:migrate` to run this file directly.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  migrate()
    .then(() => {
      console.log(`Database ready (${EXERCISE_CATALOG.length} built-in exercises).`);
      return pool.end();
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
