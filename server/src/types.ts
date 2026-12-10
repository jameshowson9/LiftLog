export const CATEGORIES = ["free_weight", "machine"] as const;
export type Category = (typeof CATEGORIES)[number];

export const MUSCLE_GROUPS = ["Chest", "Back", "Legs", "Shoulders", "Arms", "Core"] as const;
export type MuscleGroup = (typeof MUSCLE_GROUPS)[number];

export const UNITS = ["lb", "kg"] as const;
export type Unit = (typeof UNITS)[number];

export interface AuthUser {
  id: number;
  username: string;
  preferredUnit: Unit;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}
