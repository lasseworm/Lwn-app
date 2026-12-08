/**
 * Forløb og træningsuger (spec "Opstart, perioder og hellere noget end intet", afsnit 4).
 *
 * - En træningsuge = en uge (mandag–søndag, dansk tid) med mindst 1 gennemført træning i forløbet
 * - Forløbets længde tælles i træningsuger: en uge uden træning forlænger bare forløbet
 * - Sidste træningsuge er testuge (1 sæt færre pr. øvelse)
 * - Forløbet er gennemført, når testugens mål er nået, eller når en ny uge begynder efter testugen
 *
 * Modulet er rent (ingen database), så reglerne kan testes.
 */

/** Mandagen i ugen for et tidspunkt, i dansk tid (YYYY-MM-DD) */
export function weekKey(d: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Copenhagen", year: "numeric", month: "2-digit", day: "2-digit", weekday: "short" }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const local = new Date(Date.UTC(Number(get("year")), Number(get("month")) - 1, Number(get("day"))));
  const dow = (local.getUTCDay() + 6) % 7; // mandag = 0
  local.setUTCDate(local.getUTCDate() - dow);
  return local.toISOString().slice(0, 10);
}

export type BlockDef = { weeks: number; weeklyMin: number; weeklyMax: number };

export type WeekStatus = "none" | "started" | "goal" | "bonus";

export type BlockState = {
  /** Træningsuger i alt i forløbet (inkl. denne uge, hvis der er trænet) */
  trainingWeeks: number;
  /** "Uge X af Y": X */
  currentWeek: number;
  weeks: number;
  /** 0–1 til fremdriftsbjælken */
  progress: number;
  /** Træninger i denne uge */
  thisWeek: number;
  /** Træninger ud over ugens minimum */
  bonus: number;
  status: WeekStatus;
  isTestWeek: boolean;
  done: boolean;
  /** Træninger i forløbet i alt */
  workouts: number;
};

/** Forløbets tilstand ud fra tidspunkterne for de gennemførte træninger i forløbet */
export function blockState(def: BlockDef, finishedAt: (string | Date)[], now: Date): BlockState {
  const current = weekKey(now);
  const weeks = new Map<string, number>();
  for (const f of finishedAt) {
    const k = weekKey(new Date(f));
    weeks.set(k, (weeks.get(k) ?? 0) + 1);
  }
  const thisWeek = weeks.get(current) ?? 0;
  // Uger før denne (fremtidige tidspunkter ignoreres)
  const before = [...weeks.keys()].filter((k) => k < current).length;
  const trainingWeeks = before + (thisWeek > 0 ? 1 : 0);
  const done = before >= def.weeks || (before === def.weeks - 1 && thisWeek >= def.weeklyMin);
  const isTestWeek = !done && before === def.weeks - 1;
  const status: WeekStatus = thisWeek === 0 ? "none" : thisWeek > def.weeklyMin ? "bonus" : thisWeek >= def.weeklyMin ? "goal" : "started";
  return {
    trainingWeeks: Math.min(trainingWeeks, def.weeks),
    currentWeek: Math.min(before + 1, def.weeks),
    weeks: def.weeks,
    progress: Math.min(1, trainingWeeks / def.weeks),
    thisWeek,
    bonus: Math.max(0, thisWeek - def.weeklyMin),
    status,
    isTestWeek,
    done,
    workouts: finishedAt.length,
  };
}

/** Testuge: 1 sæt færre pr. øvelse (mindst 1) */
export const testWeekSets = (sets: number) => Math.max(1, sets - 1);

/** Hovedøvelser: de store flerledsøvelser, som før/efter-sammenligningen bygger på */
export const MAIN_PATTERNS = new Set(["squat", "hinge", "push_horizontal", "push_vertical", "pull_horizontal", "pull_vertical"]);

export type LoggedWork = { exerciseId: string; weight: number | null; reps: number; finishedAt: string };

export type Comparison = { exerciseId: string; before: number; after: number; percent: number };

/**
 * Før/efter for hovedøvelserne: tungeste arbejdssæt i forløbets første træningsuge mod den seneste
 * træningsuge, hvor øvelsen er lavet. Kun øvelser med vægt i begge.
 */
export function compareMain(work: LoggedWork[], mainExerciseIds: Set<string>): Comparison[] {
  const byExercise = new Map<string, LoggedWork[]>();
  for (const w of work) {
    if (!mainExerciseIds.has(w.exerciseId) || w.weight == null || w.weight <= 0 || w.reps <= 0) continue;
    byExercise.set(w.exerciseId, [...(byExercise.get(w.exerciseId) ?? []), w]);
  }
  const out: Comparison[] = [];
  for (const [exerciseId, list] of byExercise) {
    const keys = [...new Set(list.map((w) => weekKey(new Date(w.finishedAt))))].sort();
    if (keys.length < 2) continue;
    const top = (k: string) => Math.max(...list.filter((w) => weekKey(new Date(w.finishedAt)) === k).map((w) => w.weight!));
    const before = top(keys[0]);
    const after = top(keys[keys.length - 1]);
    out.push({ exerciseId, before, after, percent: Math.round(((after - before) / before) * 100) });
  }
  return out.sort((a, b) => b.percent - a.percent);
}
