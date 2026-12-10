import type { Category, EntrySet, Unit } from "./types";

const KG_PER_LB = 0.45359237;

export function convert(weight: number, from: Unit, to: Unit): number {
  if (from === to) return weight;
  return from === "lb" ? weight * KG_PER_LB : weight / KG_PER_LB;
}

/** 185 -> "185", 82.5 -> "82.5", 61.234 -> "61.2" */
export function formatNumber(n: number): string {
  const rounded = Math.round(n * 10) / 10;
  return rounded.toLocaleString("en-CA", { maximumFractionDigits: 1 });
}

/** A weight logged in `from`, shown in the reader's unit `to`. */
export function showWeight(weight: number, from: Unit, to: Unit): string {
  return formatNumber(convert(weight, from, to));
}

export function categoryLabel(category: Category): string {
  return category === "free_weight" ? "Free weight" : "Machine";
}

// ---------- dates ----------

/** Parse 'YYYY-MM-DD' as a local calendar date (not UTC midnight). */
export function parseDay(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y!, (m ?? 1) - 1, d ?? 1);
}

export function todayISO(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** "Tue, Dec 8" this year, "Tue, Dec 8, 2025" otherwise. */
export function formatDay(iso: string): string {
  const date = parseDay(iso);
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString("en-CA", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: sameYear ? undefined : "numeric",
  });
}

export function formatShortDay(iso: string): string {
  const date = parseDay(iso);
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString("en-CA", {
    month: "short",
    day: "numeric",
    year: sameYear ? undefined : "2-digit",
  });
}

/** "Today", "Yesterday" or "4 days ago" within the last two weeks; otherwise null. */
export function recentPhrase(iso: string): string | null {
  const days = Math.round((parseDay(todayISO()).getTime() - parseDay(iso).getTime()) / 86_400_000);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days > 1 && days < 14) return `${days} days ago`;
  return null;
}

/** A recent phrase when it applies, or a short date once it's over two weeks. */
export function relativeDay(iso: string): string {
  return recentPhrase(iso) ?? formatShortDay(iso);
}

// ---------- sets ----------

export function topSet(sets: EntrySet[]): EntrySet {
  return sets.reduce((best, s) =>
    s.weight > best.weight || (s.weight === best.weight && s.reps > best.reps) ? s : best,
  );
}

/** Epley estimate of a one-rep max. */
export function estimatedOneRepMax(set: EntrySet): number {
  return set.reps === 1 ? set.weight : set.weight * (1 + set.reps / 30);
}

export function bestEstimatedOneRepMax(sets: EntrySet[]): number {
  return Math.max(...sets.map(estimatedOneRepMax));
}

export function repRange(sets: EntrySet[]): string {
  const reps = sets.map((s) => s.reps);
  const min = Math.min(...reps);
  const max = Math.max(...reps);
  return min === max ? `${min}` : `${min}–${max}`;
}

export function weightRange(sets: EntrySet[], from: Unit, to: Unit): string {
  const weights = sets.map((s) => s.weight);
  const min = showWeight(Math.min(...weights), from, to);
  const max = showWeight(Math.max(...weights), from, to);
  return min === max ? min : `${min}–${max}`;
}

export function totalVolume(sets: EntrySet[]): number {
  return sets.reduce((sum, s) => sum + s.reps * s.weight, 0);
}

/**
 * Gym shorthand, grouping consecutive sets at the same weight:
 * [185×8, 185×8, 195×6] -> "185 × 8, 8; 195 × 6"
 */
export function describeSets(sets: EntrySet[], from: Unit, to: Unit): string {
  const groups: { weight: number; reps: number[] }[] = [];
  for (const s of sets) {
    const last = groups[groups.length - 1];
    if (last && last.weight === s.weight) last.reps.push(s.reps);
    else groups.push({ weight: s.weight, reps: [s.reps] });
  }
  return groups.map((g) => `${showWeight(g.weight, from, to)} × ${g.reps.join(", ")}`).join("; ");
}
