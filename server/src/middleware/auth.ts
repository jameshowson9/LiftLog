import type { RequestHandler } from "express";
import { pool } from "../db/pool.js";
import { HttpError } from "../http.js";
import type { AuthUser } from "../types.js";

/** Reads "Authorization: Bearer <token>" and attaches the session's user to req.user. */
export const requireAuth: RequestHandler = async (req, _res, next) => {
  const header = req.get("authorization") ?? "";
  const match = /^Bearer\s+(\S+)$/i.exec(header);
  if (!match) throw new HttpError(401, "Log in to continue.");

  const { rows } = await pool.query<AuthUser>(
    `SELECT u.id, u.username, u.preferred_unit AS "preferredUnit"
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token = $1`,
    [match[1]],
  );
  const user = rows[0];
  if (!user) throw new HttpError(401, "Your session has ended. Log in again.");

  req.user = user;
  next();
};
