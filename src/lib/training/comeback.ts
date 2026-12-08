/**
 * Hellere noget end intet (spec afsnit 5): kort træning, comeback efter pause og viden-kort.
 * Rent modul (ingen database), så reglerne kan testes.
 */
import { validWeights, type WeightSettings } from "@/lib/equipment/weights";
import { effectiveSettings, type LoadType } from "./progression";

// ---------------------------------------------------------------- 5.1 Kort tid i dag?

export const SHORT_SESSION = { exercises: 3, sets: 2, categories: ["ben", "skub", "traek"] as const };

/**
 * Vælg de øvelser, en kort træning består af: helst én ben, én skub og én træk (i programmets
 * rækkefølge); mangler en kategori, fyldes op med de næste øvelser i programmet.
 */
export function shortSelection<T extends { category: string | null | undefined }>(items: T[]): T[] {
  const chosen = new Set<number>();
  for (const cat of SHORT_SESSION.categories) {
    const i = items.findIndex((it, idx) => !chosen.has(idx) && it.category === cat);
    if (i !== -1) chosen.add(i);
  }
  for (let i = 0; i < items.length && chosen.size < SHORT_SESSION.exercises; i++) if (items[i].category !== "core") chosen.add(i);
  for (let i = 0; i < items.length && chosen.size < SHORT_SESSION.exercises; i++) chosen.add(i);
  return items.filter((_, i) => chosen.has(i));
}

// ---------------------------------------------------------------- 5.2 Comeback efter pause

export type Comeback = { days: number; level: 0 | 1 | 2; factor: number };

/** < 14 dage: intet · 14–27 dage: −10 % · 28+ dage: −20 % (og forslag om kort træning) */
export function comebackFor(daysSinceLast: number | null): Comeback {
  if (daysSinceLast == null || daysSinceLast < 14) return { days: daysSinceLast ?? 0, level: 0, factor: 1 };
  if (daysSinceLast < 28) return { days: daysSinceLast, level: 1, factor: 0.9 };
  return { days: daysSinceLast, level: 2, factor: 0.8 };
}

/** Hele dage mellem sidste afsluttede træning og nu */
export const daysSince = (lastIso: string | null | undefined, now: Date) =>
  lastIso ? Math.floor((now.getTime() - new Date(lastIso).getTime()) / 86_400_000) : null;

/**
 * Arbejdsvægten efter en pause: ×faktor, rundet NED til nærmeste gyldige trin (aldrig under laveste).
 * Assisteret maskine: lettere = mere hjælp, så der rundes op.
 */
export function comebackWeight(weight: number | null, cb: Comeback, load: LoadType, settings: WeightSettings | null): number | null {
  if (weight == null || cb.level === 0 || load === "bodyweight") return weight;
  const list = validWeights(effectiveSettings(settings));
  if (!list.length) return weight;
  if (load === "assisted") {
    const target = weight * (2 - cb.factor);
    return list.find((w) => w >= target - 1e-9) ?? list[list.length - 1];
  }
  const target = weight * cb.factor;
  const lower = list.filter((w) => w <= target + 1e-9);
  return lower.length ? lower[lower.length - 1] : list[0];
}

// ---------------------------------------------------------------- 5.4 Viden-kort

export const KNOWLEDGE_CARDS = 5;
/** Kortet om pauser */
export const PAUSE_CARD = 3;

/**
 * Hvilket viden-kort vises? Efter en pause (14+ dage) kortet om pauser; ellers skifter kortet efter
 * hver træning, så det samme kort aldrig vises to gange i træk.
 */
export function knowledgeCard(finishedWorkouts: number, daysSinceLast: number | null): number | null {
  if (finishedWorkouts === 0) return null;
  if (daysSinceLast != null && daysSinceLast >= 14) return PAUSE_CARD;
  // Pausekortet er forbeholdt pauser: de andre kort skifter i ring
  const rotation = Array.from({ length: KNOWLEDGE_CARDS }, (_, i) => i).filter((i) => i !== PAUSE_CARD);
  return rotation[(finishedWorkouts - 1) % rotation.length];
}
