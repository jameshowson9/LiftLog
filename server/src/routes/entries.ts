import { Router } from "express";
import type pg from "pg";
import { z } from "zod";
import { pool, withTransaction } from "../db/pool.js";
import { HttpError, currentUser, idParam, parse } from "../http.js";
import { UNITS, type Unit } from "../types.js";

export interface EntrySet {
  reps: number;
  weight: number;
}

export interface Entry {
  id: number;
  exerciseId: number;
  exerciseName: string;
  performedOn: string;
  unit: Unit;
  notes: string;
  sets: EntrySet[];
}

function isRealDate(value: string): boolean {
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

const setSchema = z.object({
  reps: z.number().int("Reps must be a whole number.").min(1, "Reps must be at least 1.").max(100, "Reps can be at most 100."),
  weight: z.number().min(0, "Weight can't be negative.").max(2000, "Weight can be at most 2000."),
});

export const entryBody = z.object({
  performedOn: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Use the date format YYYY-MM-DD.")
    .refine(isRealDate, "That date doesn't exist."),
  unit: z.enum(UNITS),
  notes: z.string().trim().max(500, "Notes can be at most 500 characters.").default(""),
  sets: z.array(setSchema).min(1, "Add at least one set.").max(30, "A session can have at most 30 sets."),
});
export type EntryInput = z.infer<typeof entryBody>;

const ENTRY_SELECT = `
  SELECT en.id,
         en.exercise_id  AS "exerciseId",
         ex.name         AS "exerciseName",
         en.performed_on AS "performedOn",
         en.unit,
         en.notes,
         json_agg(json_build_object('reps', st.reps, 'weight', st.weight) ORDER BY st.position) AS sets
    FROM entries en
    JOIN exercises ex ON ex.id = en.exercise_id
    JOIN sets st ON st.entry_id = en.id`;
const ENTRY_GROUP = `GROUP BY en.id, ex.name ORDER BY en.performed_on DESC, en.id DESC`;

export async function listEntriesForExercise(userId: number, exerciseId: number): Promise<Entry[]> {
  const { rows } = await pool.query<Entry>(
    `${ENTRY_SELECT} WHERE en.user_id = $1 AND en.exercise_id = $2 ${ENTRY_GROUP}`,
    [userId, exerciseId],
  );
  return rows;
}

async function getEntry(db: pg.PoolClient | pg.Pool, userId: number, entryId: number): Promise<Entry> {
  const { rows } = await db.query<Entry>(
    `${ENTRY_SELECT} WHERE en.user_id = $1 AND en.id = $2 ${ENTRY_GROUP}`,
    [userId, entryId],
  );
  const entry = rows[0];
  if (!entry) throw new HttpError(404, "That entry doesn't exist.");
  return entry;
}

async function insertSets(db: pg.PoolClient, entryId: number, sets: EntrySet[]): Promise<void> {
  await db.query(
    `INSERT INTO sets (entry_id, position, reps, weight)
     SELECT $1, t.ord, t.reps, t.weight
       FROM unnest($2::int[], $3::numeric[]) WITH ORDINALITY AS t(reps, weight, ord)`,
    [entryId, sets.map((s) => s.reps), sets.map((s) => s.weight)],
  );
}

export async function createEntry(userId: number, exerciseId: number, input: EntryInput): Promise<Entry> {
  return withTransaction(async (db) => {
    const { rows } = await db.query<{ id: number }>(
      `INSERT INTO entries (user_id, exercise_id, performed_on, unit, notes)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [userId, exerciseId, input.performedOn, input.unit, input.notes],
    );
    const id = rows[0]!.id;
    await insertSets(db, id, input.sets);
    return getEntry(db, userId, id);
  });
}

export const entriesRouter = Router();

// Latest sessions across every exercise, for the home screen.
entriesRouter.get("/recent", async (req, res) => {
  const limit = Math.min(Math.max(Number(req.query.limit) || 8, 1), 50);
  const { rows } = await pool.query<Entry>(
    `${ENTRY_SELECT} WHERE en.user_id = $1 ${ENTRY_GROUP} LIMIT $2`,
    [currentUser(req).id, limit],
  );
  res.json({ entries: rows });
});

entriesRouter.put("/:id", async (req, res) => {
  const userId = currentUser(req).id;
  const entryId = idParam(req);
  const input = parse(entryBody, req.body);

  const entry = await withTransaction(async (db) => {
    const { rowCount } = await db.query(
      `UPDATE entries SET performed_on = $1, unit = $2, notes = $3
        WHERE id = $4 AND user_id = $5`,
      [input.performedOn, input.unit, input.notes, entryId, userId],
    );
    if (!rowCount) throw new HttpError(404, "That entry doesn't exist.");
    await db.query("DELETE FROM sets WHERE entry_id = $1", [entryId]);
    await insertSets(db, entryId, input.sets);
    return getEntry(db, userId, entryId);
  });
  res.json({ entry });
});

entriesRouter.delete("/:id", async (req, res) => {
  const { rowCount } = await pool.query("DELETE FROM entries WHERE id = $1 AND user_id = $2", [
    idParam(req),
    currentUser(req).id,
  ]);
  if (!rowCount) throw new HttpError(404, "That entry doesn't exist.");
  res.status(204).end();
});
