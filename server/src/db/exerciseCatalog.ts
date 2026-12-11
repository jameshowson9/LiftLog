//starting data loaded into db within migrate.ts

import type { Category, MuscleGroup } from "../types.js";

export interface CatalogExercise {
  name: string;
  category: Category;
  muscleGroup: MuscleGroup;
}

const free = (name: string, muscleGroup: MuscleGroup): CatalogExercise => ({
  name,
  category: "free_weight",
  muscleGroup,
});
const machine = (name: string, muscleGroup: MuscleGroup): CatalogExercise => ({
  name,
  category: "machine",
  muscleGroup,
});

/** Built-in exercises every user sees. Cable movements are filed under machines. */
export const EXERCISE_CATALOG: CatalogExercise[] = [
  // Chest
  free("Barbell bench press", "Chest"),
  free("Incline barbell bench press", "Chest"),
  free("Dumbbell bench press", "Chest"),
  free("Incline dumbbell press", "Chest"),
  free("Dumbbell fly", "Chest"),
  machine("Chest press machine", "Chest"),
  machine("Pec deck", "Chest"),
  machine("Cable crossover", "Chest"),
  machine("Smith machine bench press", "Chest"),

  // Back
  free("Deadlift", "Back"),
  free("Barbell row", "Back"),
  free("One-arm dumbbell row", "Back"),
  free("T-bar row", "Back"),
  free("Dumbbell shrug", "Back"),
  machine("Lat pulldown", "Back"),
  machine("Seated cable row", "Back"),
  machine("Machine row", "Back"),
  machine("Assisted pull-up machine", "Back"),
  machine("Straight-arm cable pulldown", "Back"),

  // Legs
  free("Back squat", "Legs"),
  free("Front squat", "Legs"),
  free("Romanian deadlift", "Legs"),
  free("Barbell hip thrust", "Legs"),
  free("Bulgarian split squat", "Legs"),
  free("Dumbbell walking lunge", "Legs"),
  free("Goblet squat", "Legs"),
  machine("Leg press", "Legs"),
  machine("Hack squat", "Legs"),
  machine("Smith machine squat", "Legs"),
  machine("Leg extension", "Legs"),
  machine("Seated leg curl", "Legs"),
  machine("Lying leg curl", "Legs"),
  machine("Standing calf raise machine", "Legs"),
  machine("Seated calf raise", "Legs"),
  machine("Hip abduction machine", "Legs"),
  machine("Hip adduction machine", "Legs"),

  // Shoulders
  free("Overhead press", "Shoulders"),
  free("Seated dumbbell shoulder press", "Shoulders"),
  free("Dumbbell lateral raise", "Shoulders"),
  free("Dumbbell rear delt fly", "Shoulders"),
  machine("Shoulder press machine", "Shoulders"),
  machine("Cable lateral raise", "Shoulders"),
  machine("Face pull", "Shoulders"),
  machine("Reverse pec deck", "Shoulders"),

  // Arms
  free("Barbell curl", "Arms"),
  free("Dumbbell curl", "Arms"),
  free("Hammer curl", "Arms"),
  free("EZ-bar skull crusher", "Arms"),
  free("Overhead dumbbell triceps extension", "Arms"),
  machine("Cable triceps pushdown", "Arms"),
  machine("Cable curl", "Arms"),
  machine("Preacher curl machine", "Arms"),
  machine("Assisted dip machine", "Arms"),

  // Core
  free("Weighted decline sit-up", "Core"),
  machine("Cable crunch", "Core"),
  machine("Ab crunch machine", "Core"),
  machine("Cable woodchopper", "Core"),
];
