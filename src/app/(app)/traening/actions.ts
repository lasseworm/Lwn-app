"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/gyms";
import { loadCatalog, loadGymEquipment, loadPreferences } from "@/lib/training/data";
import { loadTypeFor } from "@/lib/training/generator";
import { testWeekSets } from "@/lib/training/blocks";
import { comebackFor, comebackWeight, daysSince, SHORT_SESSION } from "@/lib/training/comeback";
import { evaluate, prescribe, repStepFor, type PerformedSet, type ProgressState } from "@/lib/training/progression";
import { afterVisit, estimateFromSets, mergeEstimate, valueKind, type Category, type Feedback } from "@/lib/training/onboarding";
import { loadOnboarding, loadStartWeights, onboardingCandidates, swKey } from "@/lib/training/onboarding-data";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const isUuid = (v: unknown): v is string => typeof v === "string" && UUID_RE.test(v);
const num = (v: unknown, max: number) => (typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= max ? Math.round(v * 100) / 100 : null);

/** Kun egne, ikke-afsluttede pas må ændres */
async function ownOpenWorkout(workoutId: string) {
  const { supabase, user } = await requireUser();
  if (!isUuid(workoutId)) return null;
  const { data } = await supabase
    .from("workouts")
    .select("id, gym_id, program_day_id, finished_at, kind, is_short_session, started_at")
    .eq("id", workoutId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!data || data.finished_at) return null;
  return { supabase, user, workout: data };
}

export type SetInput = {
  exerciseId: string;
  equipmentId: string;
  setIndex: number;
  weight: number | null;
  reps: number;
  isWarmup: boolean;
  pain?: boolean;
};

/** Gemmer et sæt med det samme, så intet går tabt, hvis telefonen lukkes */
export async function logSet(workoutId: string, s: SetInput): Promise<{ id: string } | { error: string }> {
  const ctx = await ownOpenWorkout(workoutId);
  if (!ctx || !isUuid(s.exerciseId) || !isUuid(s.equipmentId)) return { error: "invalid" };
  const { data, error } = await ctx.supabase
    .from("workout_sets")
    .insert({
      workout_id: workoutId,
      exercise_id: s.exerciseId,
      equipment_id: s.equipmentId,
      set_index: Math.max(0, Math.min(50, Math.round(s.setIndex))),
      weight_kg: num(s.weight, 1000),
      reps: Math.max(0, Math.min(200, Math.round(s.reps))),
      is_warmup: !!s.isWarmup,
      completed: !s.pain,
      pain_reported: !!s.pain,
    })
    .select("id")
    .single();
  if (error || !data) return { error: error?.message ?? "insert failed" };
  return { id: data.id };
}

export async function updateSet(workoutId: string, setId: string, weight: number | null, reps: number) {
  const ctx = await ownOpenWorkout(workoutId);
  if (!ctx || !isUuid(setId)) return { error: "invalid" };
  const { error } = await ctx.supabase
    .from("workout_sets")
    .update({ weight_kg: num(weight, 1000), reps: Math.max(0, Math.min(200, Math.round(reps))) })
    .eq("id", setId)
    .eq("workout_id", workoutId);
  return error ? { error: error.message } : { ok: true };
}

export async function deleteSet(workoutId: string, setId: string) {
  const ctx = await ownOpenWorkout(workoutId);
  if (!ctx || !isUuid(setId)) return { error: "invalid" };
  const { error } = await ctx.supabase.from("workout_sets").delete().eq("id", setId).eq("workout_id", workoutId);
  return error ? { error: error.message } : { ok: true };
}

const REASONS = ["occupied", "dislike", "cannot", "limitation"] as const;

/** Husk et alternativ eller en udeladelse til fremtidige pas (kan altid ændres) */
export async function savePreference(input: {
  originalExerciseId: string;
  replacementExerciseId: string | null;
  excluded: boolean;
  reason: string;
}) {
  const { supabase, user } = await requireUser();
  if (!isUuid(input.originalExerciseId)) return { error: "invalid" };
  if (input.replacementExerciseId && !isUuid(input.replacementExerciseId)) return { error: "invalid" };
  const reason = REASONS.includes(input.reason as (typeof REASONS)[number]) ? input.reason : null;
  const { error } = await supabase.from("exercise_preferences").upsert(
    {
      user_id: user.id,
      original_exercise_id: input.originalExerciseId,
      replacement_exercise_id: input.excluded ? null : input.replacementExerciseId,
      excluded: input.excluded,
      reason,
    },
    { onConflict: "user_id,original_exercise_id" },
  );
  return error ? { error: error.message } : { ok: true };
}

const FEEDBACK: Feedback[] = ["let", "passende", "tung"];

/** "Kort tid i dag?": 3 øvelser × 2 sæt – kun før der er logget sæt */
export async function setShortSession(workoutId: string, short: boolean): Promise<{ ok: true } | { error: string }> {
  const ctx = await ownOpenWorkout(workoutId);
  if (!ctx || ctx.workout.kind === "onboarding") return { error: "invalid" };
  const { count } = await ctx.supabase.from("workout_sets").select("id", { count: "exact", head: true }).eq("workout_id", workoutId);
  if ((count ?? 0) > 0) return { error: "started" };
  const { error } = await ctx.supabase.from("workouts").update({ is_short_session: short }).eq("id", workoutId);
  if (error) return { error: error.message };
  revalidatePath(`/traening/${workoutId}`);
  return { ok: true };
}

/** Dage siden sidste afsluttede træning før denne – til comeback efter pause */
async function comebackOf(ctx: NonNullable<Awaited<ReturnType<typeof ownOpenWorkout>>>) {
  const { data: last } = await ctx.supabase
    .from("workouts")
    .select("finished_at")
    .eq("user_id", ctx.user.id)
    .not("finished_at", "is", null)
    .lt("finished_at", ctx.workout.started_at ?? new Date().toISOString())
    .order("finished_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return comebackFor(daysSince(last?.finished_at, new Date(ctx.workout.started_at ?? Date.now())));
}

/** Let / Passende / Tung efter et sæt (opstart og første sæt med ny vægt) */
export async function setFeedback(workoutId: string, setId: string, feedback: Feedback | null): Promise<{ ok: true } | { error: string }> {
  const ctx = await ownOpenWorkout(workoutId);
  if (!ctx || !isUuid(setId) || (feedback != null && !FEEDBACK.includes(feedback))) return { error: "invalid" };
  const { error } = await ctx.supabase.from("workout_sets").update({ feedback }).eq("id", setId).eq("workout_id", workoutId);
  return error ? { error: error.message } : { ok: true };
}

export type FinishItem = {
  programExerciseId: string | null;
  exerciseId: string;
  equipmentId: string;
  /** Den vægt brugeren valgte som mål (startvægt eller lettere start efter pause) */
  targetWeight: number | null;
  progressionDidNotWork: boolean;
};

/**
 * Afslut passet. Progressionen beregnes her på serveren ud fra de gemte sæt –
 * ikke ud fra hvad browseren påstår – og gemmes atomisk med finish_workout().
 */
export async function finishWorkout(workoutId: string, items: FinishItem[]): Promise<{ ok: true } | { error: string }> {
  const ctx = await ownOpenWorkout(workoutId);
  if (!ctx) return { ok: true }; // allerede afsluttet eller ikke ens eget: intet at gøre
  const { supabase, user, workout } = ctx;
  if (workout.kind === "onboarding") return finishOnboardingVisit(ctx);
  const now = new Date();
  const comeback = await comebackOf(ctx);

  const [catalog, equipment, { data: planRows }, { data: sets }, { data: progressRows }] = await Promise.all([
    loadCatalog(supabase),
    workout.gym_id ? loadGymEquipment(supabase, workout.gym_id) : Promise.resolve([]),
    workout.program_day_id
      ? supabase.from("program_exercises").select("id, exercise_id, sets, rep_min, rep_max").eq("program_day_id", workout.program_day_id)
      : Promise.resolve({ data: [] as { id: string; exercise_id: string | null; sets: number | null; rep_min: number | null; rep_max: number | null }[] }),
    supabase.from("workout_sets").select("exercise_id, equipment_id, set_index, weight_kg, reps, completed, is_warmup, pain_reported, feedback").eq("workout_id", workoutId),
    supabase.from("exercise_progress").select("*").eq("user_id", user.id),
  ]);

  const catalogById = new Map(catalog.map((e) => [e.id, e]));
  const equipmentById = new Map(equipment.map((e) => [e.id, e]));
  const planById = new Map((planRows ?? []).map((p) => [p.id, p]));
  const progressKey = (e: string, q: string) => `${e}|${q}`;
  const progressMap = new Map((progressRows ?? []).map((p) => [progressKey(p.exercise_id, p.equipment_id), p]));

  // Én post pr. øvelse+udstyr; klientens liste bestemmer kun hvilke + valgt målvægt og flag
  const seen = new Set<string>();
  const progress: Record<string, unknown>[] = [];

  for (const item of Array.isArray(items) ? items.slice(0, 30) : []) {
    if (!isUuid(item.exerciseId) || !isUuid(item.equipmentId)) continue;
    const key = progressKey(item.exerciseId, item.equipmentId);
    if (seen.has(key)) continue;
    seen.add(key);

    const ex = catalogById.get(item.exerciseId);
    const eq = equipmentById.get(item.equipmentId);
    if (!ex || !eq || eq.machine_type_slug !== ex.machine_type_slug) continue;

    const pe = item.programExerciseId ? planById.get(item.programExerciseId) : undefined;
    const plan =
      pe && pe.exercise_id === ex.id
        ? { sets: pe.sets ?? ex.default_sets, repMin: pe.rep_min ?? ex.default_rep_min, repMax: pe.rep_max ?? ex.default_rep_max, repStep: repStepFor(ex.measure) }
        : { sets: pe?.sets ?? ex.default_sets, repMin: ex.default_rep_min, repMax: ex.default_rep_max, repStep: repStepFor(ex.measure) };

    // Testuge: 1 sæt færre pr. øvelse
    if (workout.kind === "test") plan.sets = testWeekSets(plan.sets);
    // Kort træning: 2 sæt
    if (workout.is_short_session) plan.sets = Math.min(plan.sets, SHORT_SESSION.sets);
    const load = loadTypeFor(ex.machine_type_slug, ex.machine_category, eq.weight_step_kg != null);
    const state = (progressMap.get(key) as ProgressState | undefined) ?? null;
    const p = prescribe(state, plan, load, eq, now);

    // Startvægt fundet med prøvesættet; efter en pause starter vi lettere (comeback)
    const target = typeof item.targetWeight === "number" && item.targetWeight >= 0 ? Math.round(item.targetWeight * 100) / 100 : null;
    if (p.needsStartWeight) p.weight = target;
    else p.weight = comebackWeight(p.weight, comeback, load, eq);

    const mine = (sets ?? []).filter((s) => s.exercise_id === ex.id && s.equipment_id === eq.id && !s.is_warmup);
    const performed: PerformedSet[] = mine
      .filter((s) => !s.pain_reported)
      .map((s) => ({ weight: s.weight_kg, reps: s.reps ?? 0, completed: !!s.completed }));
    const pain = mine.some((s) => s.pain_reported);

    // Let / Passende / Tung på sidste arbejdssæt er et ekstra signal til progressionen
    const last = [...mine].filter((s) => s.completed && !s.pain_reported).sort((a, b) => (a.set_index ?? 0) - (b.set_index ?? 0)).at(-1);
    const lastFeedback = last?.feedback === "let" || last?.feedback === "passende" || last?.feedback === "tung" ? last.feedback : null;
    const next = evaluate(state, p, plan, load, eq, performed, { pain, progressionDidNotWork: !!item.progressionDidNotWork, lastFeedback });
    if (next) progress.push({ exercise_id: ex.id, equipment_id: eq.id, ...next });
  }

  const { error } = await supabase.rpc("finish_workout", { p_workout_id: workoutId, p_progress: progress as never });
  if (error) {
    console.error("finish_workout:", error.message);
    return { error: error.message };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

/**
 * Afslut et opstartsbesøg: startvægte ud fra Let/Passende/Tung, og tæl besøget.
 * Opstarten ændrer ikke progressionen – startvægtene bliver udgangspunkt, når forløbet Start begynder.
 */
async function finishOnboardingVisit(ctx: NonNullable<Awaited<ReturnType<typeof ownOpenWorkout>>>): Promise<{ ok: true } | { error: string }> {
  const { supabase, user, workout } = ctx;
  const [catalog, equipment, preferences, startWeights, onb, { data: sets }] = await Promise.all([
    loadCatalog(supabase),
    workout.gym_id ? loadGymEquipment(supabase, workout.gym_id) : Promise.resolve([]),
    loadPreferences(supabase, user.id),
    loadStartWeights(supabase, user.id),
    loadOnboarding(supabase, user.id),
    supabase
      .from("workout_sets")
      .select("exercise_id, equipment_id, set_index, weight_kg, reps, completed, is_warmup, pain_reported, feedback, created_at")
      .eq("workout_id", workout.id)
      .order("created_at"),
  ]);

  const catalogById = new Map(catalog.map((e) => [e.id, e]));
  const eqById = new Map(equipment.map((e) => [e.id, e]));
  const done = (sets ?? []).filter((s) => s.completed && !s.is_warmup && !s.pain_reported && s.exercise_id && s.equipment_id);

  const groups = new Map<string, typeof done>();
  for (const s of done) groups.set(swKey(s.exercise_id!, s.equipment_id!), [...(groups.get(swKey(s.exercise_id!, s.equipment_id!)) ?? []), s]);

  const upserts: { user_id: string; exercise_id: string; equipment_id: string; value: number; confidence: string; updated_at: string }[] = [];
  const merged = { ...startWeights };
  for (const [key, list] of groups) {
    const [exerciseId, equipmentId] = key.split("|");
    const ex = catalogById.get(exerciseId);
    const eq = eqById.get(equipmentId);
    if (!ex || !eq) continue;
    const load = loadTypeFor(ex.machine_type_slug, ex.machine_category, eq.weight_step_kg != null);
    const kind = valueKind(load, ex.measure);
    const rated = [...list]
      .sort((a, b) => (a.set_index ?? 0) - (b.set_index ?? 0))
      .map((s) => ({ value: kind === "kg" ? s.weight_kg : s.reps, feedback: (s.feedback as Feedback | null) ?? null }));
    const est = estimateFromSets(rated, kind, load, eq);
    if (!est) continue;
    const next = mergeEstimate(startWeights[key] ?? null, est, kind, eq);
    merged[key] = next;
    upserts.push({ user_id: user.id, exercise_id: exerciseId, equipment_id: equipmentId, value: next.value, confidence: next.confidence, updated_at: new Date().toISOString() });
  }

  const { error } = await supabase.rpc("finish_workout", { p_workout_id: workout.id, p_progress: [] as never });
  if (error) {
    console.error("finish_workout (opstart):", error.message);
    return { error: error.message };
  }
  if (upserts.length) {
    const { error: swError } = await supabase.from("user_start_weights").upsert(upserts, { onConflict: "user_id,exercise_id,equipment_id" });
    if (swError) console.error("user_start_weights:", swError.message);
  }

  // Besøget tæller, når mindst ét sæt er lavet – "hellere noget end intet"
  if (done.length > 0 && onb?.status === "active") {
    const candidates = onboardingCandidates(catalog, equipment, preferences);
    const available = [...new Set(candidates.map((c) => c.category))];
    const confirmed = new Set<Category>();
    for (const c of candidates) if (merged[swKey(c.exerciseId, c.equipmentId)]?.confidence === "bekraeftet") confirmed.add(c.category);
    const res = afterVisit(onb.visits_completed + 1, onb.max_visits, available, [...confirmed]);
    await supabase
      .from("user_onboarding")
      .update({
        visits_completed: res.visitsCompleted,
        max_visits: res.maxVisits,
        ...(res.completed ? { status: "completed", completed_at: new Date().toISOString() } : {}),
      })
      .eq("user_id", user.id);
  }
  revalidatePath("/", "layout");
  return { ok: true };
}
