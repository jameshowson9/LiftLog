import { Router } from "express";
import { z } from "zod";
import { pool } from "../db/pool.js";
import { HttpError, currentUser, idParam, isUniqueViolation, parse } from "../http.js";
import { CATEGORIES, MUSCLE_GROUPS, type Category, type Unit } from "../types.js";
import { createEntry, entryBody, listEntriesForExercise } from "./entries.js";

export interface ExerciseSummary {
  id: number;
  name: string;
  category: Category;
  muscleGroup: string;
  isCustom: boolean;
  entryCount: number;
  lastPerformedOn: string | null;
  /** Heaviest set from the most recent session, if any. */
  lastTopSet: { weight: number; reps: number; unit: Unit } | null;
}

interface SummaryRow extends Omit<ExerciseSummary, "lastTopSet"> {
  topWeight: number | null;
  topReps: number | null;
  topUnit: Unit | null;
}

const SUMMARY_QUERY = `
  SELECT e.id, e.name, e.category, e.muscle_group AS "muscleGroup",
         (e.user_id IS NOT NULL) AS "isCustom",
         COALESCE(s.entry_count, 0) AS "entryCount",
         s.last_performed_on AS "lastPerformedOn",
         lt.weight AS "topWeight", lt.reps AS "topReps", lt.unit AS "topUnit"
    FROM exercises e
    LEFT JOIN LATERAL (
      SELECT count(*)::int AS entry_count, max(en.performed_on) AS last_performed_on
        FROM entries en
       WHERE en.exercise_id = e.id AND en.user_id = $1
    ) s ON true
    LEFT JOIN LATERAL (
      SELECT en.unit, st.weight, st.reps
        FROM entries en JOIN sets st ON st.entry_id = en.id
       WHERE en.exercise_id = e.id AND en.user_id = $1
       ORDER BY en.performed_on DESC, en.id DESC, st.weight DESC, st.reps DESC
       LIMIT 1
    ) lt ON true
   WHERE (e.user_id IS NULL OR e.user_id = $1)`;

function toSummary(row: SummaryRow): ExerciseSummary {
  const { topWeight, topReps, topUnit, ...rest } = row;
  return {
    ...rest,
    lastTopSet:
      topWeight !== null && topReps !== null && topUnit !== null
        ? { weight: topWeight, reps: topReps, unit: topUnit }
        : null,
  };
}

async function getVisibleExercise(userId: number, exerciseId: number): Promise<ExerciseSummary> {
  const { rows } = await pool.query<SummaryRow>(`${SUMMARY_QUERY} AND e.id = $2`, [userId, exerciseId]);
  const row = rows[0];
  if (!row) throw new HttpError(404, "That exercise doesn't exist.");
  return toSummary(row);
}

const newExerciseBody = z.object({
  name: z.string().trim().min(2, "Give the exercise a name.").max(60, "Names can be at most 60 characters."),
  category: z.enum(CATEGORIES),
  muscleGroup: z.enum(MUSCLE_GROUPS),
});

export const exercisesRouter = Router();

exercisesRouter.get("/", async (req, res) => {
  const { rows } = await pool.query<SummaryRow>(`${SUMMARY_QUERY} ORDER BY e.name`, [currentUser(req).id]);
  res.json({ exercises: rows.map(toSummary) });
});

exercisesRouter.post("/", async (req, res) => {
  const userId = currentUser(req).id;
  const input = parse(newExerciseBody, req.body);

  const clash = await pool.query(
    `SELECT 1 FROM exercises WHERE lower(name) = lower($1) AND (user_id IS NULL OR user_id = $2)`,
    [input.name, userId],
  );
  if (clash.rowCount) throw new HttpError(409, `"${input.name}" is already in your exercise list.`);

  try {
    const { rows } = await pool.query<{ id: number }>(
      `INSERT INTO exercises (name, category, muscle_group, user_id) VALUES ($1, $2, $3, $4) RETURNING id`,
      [input.name, input.category, input.muscleGroup, userId],
    );
    res.status(201).json({ exercise: await getVisibleExercise(userId, rows[0]!.id) });
  } catch (err) {
    if (isUniqueViolation(err)) throw new HttpError(409, `"${input.name}" is already in your exercise list.`);
    throw err;
  }
});

exercisesRouter.get("/:id", async (req, res) => {
  res.json({ exercise: await getVisibleExercise(currentUser(req).id, idParam(req)) });
});

// Only exercises the user created can be deleted; their logged sessions go with them.
exercisesRouter.delete("/:id", async (req, res) => {
  const { rowCount } = await pool.query("DELETE FROM exercises WHERE id = $1 AND user_id = $2", [
    idParam(req),
    currentUser(req).id,
  ]);
  if (!rowCount) throw new HttpError(404, "Only exercises you added can be deleted.");
  res.status(204).end();
});

exercisesRouter.get("/:id/entries", async (req, res) => {
  const userId = currentUser(req).id;
  const exercise = await getVisibleExercise(userId, idParam(req));
  res.json({ entries: await listEntriesForExercise(userId, exercise.id) });
});

exercisesRouter.post("/:id/entries", async (req, res) => {
  const userId = currentUser(req).id;
  const exercise = await getVisibleExercise(userId, idParam(req));
  const input = parse(entryBody, req.body);
  res.status(201).json({ entry: await createEntry(userId, exercise.id, input) });
});
