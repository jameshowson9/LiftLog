import { randomBytes } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { pool } from "../db/pool.js";
import { HttpError, currentUser, isUniqueViolation, parse } from "../http.js";
import { requireAuth } from "../middleware/auth.js";
import { UNITS, type AuthUser } from "../types.js";

const usernameBody = z.object({
  username: z
    .string()
    .trim()
    .min(3, "Usernames need at least 3 characters.")
    .max(24, "Usernames can be at most 24 characters.")
    .regex(/^[A-Za-z0-9_]+$/, "Use only letters, numbers and underscores."),
});

const updateMeBody = z.object({ preferredUnit: z.enum(UNITS) });

const USER_COLUMNS = `id, username, preferred_unit AS "preferredUnit"`;

async function createSession(userId: number): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  await pool.query("INSERT INTO sessions (token, user_id) VALUES ($1, $2)", [token, userId]);
  return token;
}

export const authRouter = Router();

// Username-only accounts: signing up just claims a free username.
authRouter.post("/signup", async (req, res) => {
  const { username } = parse(usernameBody, req.body);
  let user: AuthUser | undefined;
  try {
    const { rows } = await pool.query<AuthUser>(
      `INSERT INTO users (username) VALUES ($1) RETURNING ${USER_COLUMNS}`,
      [username],
    );
    user = rows[0];
  } catch (err) {
    if (isUniqueViolation(err)) {
      throw new HttpError(409, `The username "${username}" is taken. Log in instead, or pick another.`);
    }
    throw err;
  }
  if (!user) throw new Error("Insert returned no row");
  const token = await createSession(user.id);
  res.status(201).json({ token, user });
});

authRouter.post("/login", async (req, res) => {
  const { username } = parse(usernameBody, req.body);
  const { rows } = await pool.query<AuthUser>(
    `SELECT ${USER_COLUMNS} FROM users WHERE lower(username) = lower($1)`,
    [username],
  );
  const user = rows[0];
  if (!user) {
    throw new HttpError(404, `No account is called "${username}". Check the spelling or create one.`);
  }
  const token = await createSession(user.id);
  res.json({ token, user });
});

authRouter.post("/logout", requireAuth, async (req, res) => {
  const token = req.get("authorization")?.replace(/^Bearer\s+/i, "");
  await pool.query("DELETE FROM sessions WHERE token = $1", [token]);
  res.status(204).end();
});

authRouter.get("/me", requireAuth, (req, res) => {
  res.json({ user: currentUser(req) });
});

authRouter.patch("/me", requireAuth, async (req, res) => {
  const { preferredUnit } = parse(updateMeBody, req.body);
  const { rows } = await pool.query<AuthUser>(
    `UPDATE users SET preferred_unit = $1 WHERE id = $2 RETURNING ${USER_COLUMNS}`,
    [preferredUnit, currentUser(req).id],
  );
  res.json({ user: rows[0] });
});
