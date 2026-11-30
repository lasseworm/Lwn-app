/**
 * Hvile mellem pas (restitution).
 *
 * Musklerne bliver stærkere i hvilen efter træning. Trænes de samme muskelgrupper igen,
 * før der er gået ca. 48 timer, anbefaler appen at vente – eller at tage et andet pas
 * i programmet, der rammer andre muskelgrupper (fx underkrop efter overkrop).
 * Det er et råd, ikke en spærring: brugeren kan altid starte passet.
 *
 * Modulet er rent (ingen database), så det kan testes.
 */
import { groupsOf } from "./generator";

/** Anbefalet hvile for samme muskelgruppe (timer) */
export const MIN_REST_HOURS = 48;

/**
 * Store grupper, der tæller for hvile-rådet. Små grupper som mave og lægge restituerer hurtigt
 * og rammes af næsten alle pas, så de alene skal ikke udløse rådet.
 */
const MAJOR = new Set(["chest", "back", "shoulders", "quads", "hamstrings", "glutes"]);

export type LastSession = { finishedAt: string; primaryMuscles: string[][] };

export type RestAdvice = {
  /** Store muskelgrupper, der går igen fra sidste pas */
  groups: string[];
  /** Hvornår der er gået MIN_REST_HOURS */
  readyAt: Date;
  hoursLeft: number;
};

export function majorGroups(primaryMuscles: string[][]): string[] {
  return [...new Set(primaryMuscles.flatMap(groupsOf))].filter((g) => MAJOR.has(g));
}

/** null = klar til næste pas */
export function restAdvice(last: LastSession | null, nextPrimaryMuscles: string[][], now: Date = new Date()): RestAdvice | null {
  if (!last) return null;
  const readyAt = new Date(new Date(last.finishedAt).getTime() + MIN_REST_HOURS * 3_600_000);
  const msLeft = readyAt.getTime() - now.getTime();
  if (msLeft <= 0) return null;
  const before = new Set(majorGroups(last.primaryMuscles));
  const groups = majorGroups(nextPrimaryMuscles).filter((g) => before.has(g));
  if (groups.length === 0) return null;
  return { groups, readyAt, hoursLeft: Math.ceil(msLeft / 3_600_000) };
}

/** Første dag i programmet (fra `next` og rundt), der ikke overlapper sidste pas – eller null */
export function restFriendlyDay<T extends { id: string; muscles: string[][] }>(
  last: LastSession | null,
  days: T[],
  nextId: string,
  now: Date = new Date(),
): T | null {
  const start = days.findIndex((d) => d.id === nextId);
  if (start === -1) return null;
  for (let i = 1; i < days.length; i++) {
    const d = days[(start + i) % days.length];
    if (!restAdvice(last, d.muscles, now)) return d;
  }
  return null;
}
