/**
 * Milepæle, rekorder og udvikling siden start – så man kan SE, at man er kommet videre.
 * Rent modul (ingen database), så alt kan testes. Bygger på samme sæt-regler som stats.ts:
 * kun fuldførte arbejdssæt tæller (ikke opvarmning).
 */
import type { SetRow, WorkoutRow } from "./stats";

export type MilestoneKind = "sessions" | "records" | "volume" | "streak";

/** Trin for hver slags milepæl (volume i kg) */
export const MILESTONE_STEPS: Record<MilestoneKind, number[]> = {
  sessions: [1, 5, 10, 25, 50, 100, 200],
  records: [1, 5, 10, 25, 50, 100],
  volume: [1_000, 10_000, 50_000, 100_000, 250_000, 500_000, 1_000_000],
  streak: [2, 4, 8, 12, 26, 52],
};

export type Milestone = {
  kind: MilestoneKind;
  target: number;
  /** Hvornår den blev nået (pasets afslutning), ellers null */
  achievedAt: string | null;
};

export type RecordBreak = {
  workout_id: string;
  exercise_id: string;
  date: string;
  weight: number | null;
  reps: number;
  /** Den hidtidige rekord, der blev slået */
  previous: { weight: number | null; reps: number };
};

export type Improvement = {
  exercise_id: string;
  first: { weight: number | null; reps: number; date: string };
  best: { weight: number | null; reps: number; date: string };
  /** Stigning i procent: vægt for vægtøvelser, reps for kropsvægt */
  pct: number;
  bodyweight: boolean;
};

export type Achievements = {
  totals: { sessions: number; records: number; volumeKg: number };
  streak: { current: number; best: number };
  /** Alle milepæle (nåede og kommende), i trin-rækkefølge pr. slags */
  milestones: Milestone[];
  /** Alle slåede rekorder, ældste først */
  recordBreaks: RecordBreak[];
  /** Øvelser, hvor man er blevet stærkere siden første gang, største fremgang først */
  improvements: Improvement[];
};

const isWorkSet = (s: SetRow) => s.completed && !s.is_warmup && s.reps > 0;
const hasWeight = (w: number | null) => w != null && w > 0;

/** Bedste sæt efter reglen: tungest, ved lige vægt flest reps; kropsvægt: flest reps */
function better(a: { weight: number | null; reps: number }, b: { weight: number | null; reps: number } | null) {
  if (!b) return true;
  const aw = hasWeight(a.weight) ? a.weight! : 0;
  const bw = hasWeight(b.weight) ? b.weight! : 0;
  return aw > bw || (aw === bw && a.reps > b.reps);
}

/** Dato (YYYY-MM-DD) i dansk tid, så en sen søndagsaften ikke tæller i næste uge */
const localDay = (iso: string) => new Date(iso).toLocaleDateString("sv-SE", { timeZone: "Europe/Copenhagen" });

/** Ugenummer (mandag–søndag i dansk tid) som antal hele uger siden en fast mandag (1970-01-05) */
export function weekIndex(iso: string): number {
  const [y, m, d] = localDay(iso).split("-").map(Number);
  const days = Math.round((Date.UTC(y, m - 1, d) - Date.UTC(1970, 0, 5)) / 86_400_000);
  return Math.floor(days / 7);
}

/** Uger i træk med mindst ét pas. Den igangværende uge bryder ikke rækken, før den er slut. */
export function weekStreaks(dates: string[], now: Date): { current: number; best: number; reachedAt: Map<number, string> } {
  const sorted = [...dates].sort();
  const reachedAt = new Map<number, string>();
  let best = 0;
  let run = 0;
  let lastWeek: number | null = null;
  for (const iso of sorted) {
    const w = weekIndex(iso);
    if (w === lastWeek) continue;
    run = lastWeek != null && w === lastWeek + 1 ? run + 1 : 1;
    lastWeek = w;
    best = Math.max(best, run);
    if (!reachedAt.has(run)) reachedAt.set(run, iso);
  }
  const thisWeek = weekIndex(now.toISOString());
  const current = lastWeek != null && thisWeek - lastWeek <= 1 ? run : 0;
  return { current, best, reachedAt };
}

export function computeAchievements(workouts: WorkoutRow[], sets: SetRow[], now: Date): Achievements {
  const ordered = [...workouts].sort((a, b) => a.finished_at.localeCompare(b.finished_at));
  const setsByWorkout = new Map<string, SetRow[]>();
  for (const s of sets) {
    if (!isWorkSet(s)) continue;
    const list = setsByWorkout.get(s.workout_id) ?? [];
    list.push(s);
    setsByWorkout.set(s.workout_id, list);
  }

  const bestSoFar = new Map<string, { weight: number | null; reps: number; date: string }>();
  const firstSeen = new Map<string, { weight: number | null; reps: number; date: string }>();
  const recordBreaks: RecordBreak[] = [];
  const reached: Record<MilestoneKind, Map<number, string>> = {
    sessions: new Map(),
    records: new Map(),
    volume: new Map(),
    streak: new Map(),
  };
  let volume = 0;

  ordered.forEach((w, i) => {
    const date = w.finished_at;
    // Bedste sæt pr. øvelse i dette pas
    const bestHere = new Map<string, { weight: number | null; reps: number }>();
    for (const s of setsByWorkout.get(w.id) ?? []) {
      volume += (hasWeight(s.weight_kg) ? s.weight_kg! : 0) * s.reps;
      const cand = { weight: s.weight_kg, reps: s.reps };
      if (better(cand, bestHere.get(s.exercise_id) ?? null)) bestHere.set(s.exercise_id, cand);
    }
    for (const [exerciseId, b] of bestHere) {
      const prev = bestSoFar.get(exerciseId);
      if (!prev) {
        // Første gang er udgangspunktet, ikke en rekord
        firstSeen.set(exerciseId, { ...b, date });
        bestSoFar.set(exerciseId, { ...b, date });
      } else if (better(b, prev)) {
        recordBreaks.push({ workout_id: w.id, exercise_id: exerciseId, date, ...b, previous: { weight: prev.weight, reps: prev.reps } });
        bestSoFar.set(exerciseId, { ...b, date });
      }
    }
    for (const t of MILESTONE_STEPS.sessions) if (i + 1 >= t && !reached.sessions.has(t)) reached.sessions.set(t, date);
    for (const t of MILESTONE_STEPS.records) if (recordBreaks.length >= t && !reached.records.has(t)) reached.records.set(t, date);
    for (const t of MILESTONE_STEPS.volume) if (volume >= t && !reached.volume.has(t)) reached.volume.set(t, date);
  });

  const streak = weekStreaks(ordered.map((w) => w.finished_at), now);
  // En række vokser én uge ad gangen, så første gang længden t blev nået er netop milepælen
  for (const t of MILESTONE_STEPS.streak) {
    const iso = streak.reachedAt.get(t);
    if (iso) reached.streak.set(t, iso);
  }

  const milestones: Milestone[] = (Object.keys(MILESTONE_STEPS) as MilestoneKind[]).flatMap((kind) =>
    MILESTONE_STEPS[kind].map((target) => ({ kind, target, achievedAt: reached[kind].get(target) ?? null })),
  );

  const improvements: Improvement[] = [];
  for (const [exerciseId, first] of firstSeen) {
    const best = bestSoFar.get(exerciseId)!;
    if (best.date === first.date) continue;
    const bodyweight = !hasWeight(first.weight) && !hasWeight(best.weight);
    const from = bodyweight ? first.reps : first.weight ?? 0;
    const to = bodyweight ? best.reps : best.weight ?? 0;
    if (from <= 0 || to <= from) continue; // flere reps på samme vægt vises som rekord, ikke som stigning
    improvements.push({ exercise_id: exerciseId, first, best, pct: Math.round(((to - from) / from) * 100), bodyweight });
  }
  improvements.sort((a, b) => b.pct - a.pct);

  return {
    totals: { sessions: ordered.length, records: recordBreaks.length, volumeKg: Math.round(volume) },
    streak: { current: streak.current, best: streak.best },
    milestones,
    recordBreaks,
    improvements,
  };
}

/** Den nærmeste milepæl, man endnu ikke har nået, med hvor langt man er (0–1) */
export function nextMilestone(a: Achievements): { milestone: Milestone; current: number; progress: number } | null {
  const current: Record<MilestoneKind, number> = {
    sessions: a.totals.sessions,
    records: a.totals.records,
    volume: a.totals.volumeKg,
    streak: a.streak.current,
  };
  let best: { milestone: Milestone; current: number; progress: number } | null = null;
  for (const kind of Object.keys(MILESTONE_STEPS) as MilestoneKind[]) {
    const m = a.milestones.find((x) => x.kind === kind && !x.achievedAt);
    if (!m) continue;
    const steps = MILESTONE_STEPS[kind];
    const prevTarget = steps[steps.indexOf(m.target) - 1] ?? 0;
    // Fremgang inden for trinnet, så en ny milepæl ikke starter med en næsten fuld streg
    const progress = Math.max(0, Math.min(1, (current[kind] - prevTarget) / (m.target - prevTarget)));
    if (!best || progress > best.progress) best = { milestone: m, current: current[kind], progress };
  }
  return best;
}

/** Hvad der blev opnået i ét bestemt pas: slåede rekorder og nye milepæle */
export function workoutHighlights(a: Achievements, workout: WorkoutRow) {
  return {
    records: a.recordBreaks.filter((r) => r.workout_id === workout.id),
    milestones: a.milestones.filter((m) => m.achievedAt === workout.finished_at),
  };
}
