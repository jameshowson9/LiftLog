// Mirrors the JSON shapes returned by the API in /server.

export type Unit = "lb" | "kg";
export type Category = "free_weight" | "machine";

export const MUSCLE_GROUPS = ["Chest", "Back", "Legs", "Shoulders", "Arms", "Core"] as const;
export type MuscleGroup = (typeof MUSCLE_GROUPS)[number];

export interface User {
  id: number;
  username: string;
  preferredUnit: Unit;
}

export interface EntrySet {
  reps: number;
  weight: number;
}

export interface Entry {
  id: number;
  exerciseId: number;
  exerciseName: string;
  /** 'YYYY-MM-DD' */
  performedOn: string;
  unit: Unit;
  notes: string;
  sets: EntrySet[];
}

export interface EntryInput {
  performedOn: string;
  unit: Unit;
  notes: string;
  sets: EntrySet[];
}

export interface Exercise {
  id: number;
  name: string;
  category: Category;
  muscleGroup: string;
  isCustom: boolean;
  entryCount: number;
  lastPerformedOn: string | null;
  lastTopSet: { weight: number; reps: number; unit: Unit } | null;
}

export interface NewExercise {
  name: string;
  category: Category;
  muscleGroup: MuscleGroup;
}
