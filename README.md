# LiftLog

A weightlifting log. Sign in with just a username, pick an exercise, log your sets, and see every past session with its date, rep range and weights. Before each session you see exactly what you did last time.

- **Client:** React 19, TypeScript, Vite, React Router
- **Server:** Node.js, Express 5, TypeScript, `pg`, zod
- **Database:** PostgreSQL

## Run it

You need Node 20.12 or newer (22 recommended) and PostgreSQL 14 or newer.

```bash
# 1. Start Postgres (or skip this and use your own, see below)
docker compose up -d

# 2. Install everything (one install covers client and server)
npm install

# 3. Start the API (port 4000) and the React dev server (port 5173)
npm run dev
```

Open http://localhost:5173 and choose **Create account**.

The server creates its tables and loads the built-in exercises every time it starts. Every step is safe to repeat, so there's no separate setup command to remember. (`npm run db:migrate` runs the same step on its own if you want it.)

### Using your own Postgres instead of Docker

```bash
psql -U postgres -c "CREATE USER liftlog WITH PASSWORD 'liftlog';"
psql -U postgres -c "CREATE DATABASE liftlog OWNER liftlog;"
```

If your connection details differ, copy `server/.env.example` to `server/.env` and edit `DATABASE_URL`.

### Production build

```bash
npm run build   # builds client/dist and server/dist
npm start       # Express serves the API and the built app on http://localhost:4000
```

## What it does

- **Username accounts.** You only need a username to sign up or log in (3–24 letters, numbers or underscores; case doesn't matter). Each login gets a random session token, which the browser stores and sends as `Authorization: Bearer …`.
- **57 built-in exercises.** Free weights and machines (cable movements count as machines), grouped by chest, back, legs, shoulders, arms and core. You can search, filter them, and add your own.
- **Logging.** Each session stores a date, a unit (lb or kg), optional notes, and any number of sets with weight and reps. Your last session's numbers show faintly in the inputs. **Repeat last session** fills them in, and **Add set** copies the set above.
- **History.** Every session for an exercise, newest first, with its date, the sets in gym shorthand (`175 × 8, 8; 180 × 6`), rep range, weight range and volume. Sessions can be edited or deleted.
- **Last session and bests.** Each exercise page opens with your most recent session set by set, plus your heaviest set, best estimated 1RM (Epley formula) and how many sessions you've logged.
- **Progress chart.** Heaviest set or estimated 1RM per session over time. Hover over it, or focus it and use the arrow keys, to read each point.
- **lb / kg toggle.** Weights are stored in the unit you logged them in and converted for display. The toggle in the header is saved to your account.

## A note on security

A username-only login is not private: anyone who types your username can open your log. That's fine for a personal or demo app. To lock it down, add a password column with `bcrypt`/`argon2` hashing to `routes/auth.ts`. The session-token setup already in place won't need to change.

## Project layout

```
liftlog/
├── docker-compose.yml          Postgres 16 for local development
├── package.json                npm workspaces + `npm run dev` for both apps
├── server/
│   └── src/
│       ├── index.ts            starts the server after running migrations
│       ├── app.ts              Express app, routes, serves client/dist in production
│       ├── db/
│       │   ├── migrate.ts      schema (idempotent) + exercise seeding
│       │   ├── exerciseCatalog.ts   the built-in exercise list: edit to add more
│       │   └── pool.ts         pg pool, type parsers, transaction helper
│       ├── middleware/auth.ts  Bearer-token check
│       └── routes/             auth, exercises, entries
└── client/
    └── src/
        ├── api.ts              typed fetch wrapper for every endpoint
        ├── auth.tsx            auth context (login, signup, logout, unit preference)
        ├── format.ts           unit conversion, dates, set summaries, 1RM
        ├── pages/              LoginPage, HomePage, ExercisePage
        └── components/         EntryForm, HistoryList, ProgressChart, …
```

## Database

| Table       | Purpose |
|-------------|---------|
| `users`     | `username` (unique, case-insensitive), `preferred_unit` |
| `sessions`  | random token → user |
| `exercises` | `name`, `category` (`free_weight` / `machine`), `muscle_group`; `user_id` is NULL for built-ins, set for exercises users add |
| `entries`   | one exercise done on one date: `performed_on`, `unit`, `notes` |
| `sets`      | `position`, `reps`, `weight` for each set in an entry |

Deleting a user, exercise or entry removes the rows that depend on it (`ON DELETE CASCADE`).

## API

All routes except signup, login and health need `Authorization: Bearer <token>`.

| Method | Path | Body / notes |
|--------|------|--------------|
| POST | `/api/auth/signup` | `{ username }` → `{ token, user }` (409 if taken) |
| POST | `/api/auth/login` | `{ username }` → `{ token, user }` (404 if unknown) |
| POST | `/api/auth/logout` | ends the current session |
| GET | `/api/auth/me` | current user |
| PATCH | `/api/auth/me` | `{ preferredUnit: "lb" \| "kg" }` |
| GET | `/api/exercises` | all exercises with your last session's top set and date |
| POST | `/api/exercises` | `{ name, category, muscleGroup }` adds your own exercise |
| GET | `/api/exercises/:id` | one exercise |
| DELETE | `/api/exercises/:id` | only exercises you added |
| GET | `/api/exercises/:id/entries` | your history for that exercise, newest first |
| POST | `/api/exercises/:id/entries` | `{ performedOn: "YYYY-MM-DD", unit, notes?, sets: [{ weight, reps }] }` |
| PUT | `/api/entries/:id` | same body as above; replaces the entry |
| DELETE | `/api/entries/:id` | |
| GET | `/api/entries/recent?limit=8` | latest sessions across all exercises |
