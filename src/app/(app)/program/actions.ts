"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/gyms";
import { generateProgram, loadTypeFor, type Experience } from "@/lib/training/generator";
import { loadCatalog, loadGymEquipment, loadPreferences, openWorkout } from "@/lib/training/data";
import { valueKind } from "@/lib/training/onboarding";
import { loadStartWeights, swKey } from "@/lib/training/onboarding-data";
import { getT } from "@/i18n/server";
import { loadActiveBlock } from "@/lib/training/block-data";

const EXPERIENCE = ["beginner", "returning", "intermediate"] as const;
const GOALS = ["strength", "muscle", "health", "habit"] as const;

export type FormState = { error?: string };

/** Onboarding: erfaring, mål, pas/uge (+ opvarmning). Sender videre til næste trin i flowet. */
export async function saveProfile(_prev: FormState, formData: FormData): Promise<FormState> {
  const t = await getT();
  const experience = String(formData.get("experience") ?? "");
  const goal = String(formData.get("goal") ?? "");
  const sessions = Number(formData.get("sessions"));
  if (!EXPERIENCE.includes(experience as Experience) || !GOALS.includes(goal as (typeof GOALS)[number]) || ![2, 3, 4].includes(sessions)) {
    return { error: t.onboarding.errors.missing };
  }

  const { supabase, user } = await requireUser();
  const { data: profile, error } = await supabase
    .from("profiles")
    .update({
      experience_level: experience,
      goal,
      sessions_per_week: sessions,
      warmup_enabled: formData.get("warmup") === "on",
    })
    .eq("id", user.id)
    .select("active_gym_id")
    .single();
  if (error) {
    console.error("saveProfile:", error.message);
    return { error: t.workout.errors.generic };
  }

  revalidatePath("/", "layout");
  // Fra profilsiden: tilbage dertil. Fra onboarding: næste trin (center → udstyr → program)
  if (formData.get("returnTo") === "/profil") redirect("/profil?gemt=1");
  redirect(profile.active_gym_id ? "/program" : "/center/find");
}

export type GenerateState = { error?: string; uncovered?: string[] };

/** Generér (eller generér nyt) program ud fra profil, aktivt center, udstyr og præferencer */
export async function createProgram(_prev: GenerateState, formData: FormData): Promise<GenerateState> {
  const t = await getT();
  const { supabase, user } = await requireUser();
  const { data: profile } = await supabase
    .from("profiles")
    .select("experience_level, sessions_per_week, active_gym_id")
    .eq("id", user.id)
    .single();
  if (!profile?.experience_level) redirect("/onboarding");
  if (!profile.active_gym_id) redirect("/center/find");

  const requested = Number(formData.get("sessions"));
  const sessions = ([2, 3, 4].includes(requested) ? requested : (profile.sessions_per_week ?? 3)) as 2 | 3 | 4;

  const [catalog, equipment, preferences, startWeights, { data: activeBlock }] = await Promise.all([
    loadCatalog(supabase),
    loadGymEquipment(supabase, profile.active_gym_id),
    loadPreferences(supabase, user.id),
    loadStartWeights(supabase, user.id),
    supabase.from("user_blocks").select("id, block_id").eq("user_id", user.id).eq("status", "active").maybeSingle(),
  ]);
  // Forløbets rep-interval (Start: 12–15) gælder øvelser med gentagelser – ikke tidsbaserede
  const { data: block } = await supabase
    .from("program_blocks")
    .select("id, rep_min, rep_max")
    .eq("id", activeBlock?.block_id ?? "start")
    .maybeSingle();
  const catalogById = new Map(catalog.map((e) => [e.id, e]));

  const program = generateProgram({
    sessionsPerWeek: sessions,
    experience: profile.experience_level as Experience,
    catalog,
    equipment,
    preferences,
    moreFreeWeights: formData.get("moreFreeWeights") === "on",
  });

  if (program.days.length === 0 || program.days.every((d) => d.exercises.length < 3)) {
    return { error: t.program.tooLittleEquipment };
  }

  const reps = (exerciseId: string, min: number, max: number) =>
    block && catalogById.get(exerciseId)?.measure !== "seconds" ? { rep_min: block.rep_min, rep_max: block.rep_max } : { rep_min: min, rep_max: max };
  const days = program.days.map((d) => ({
    name: d.name,
    exercises: d.exercises.map(({ exercise_id, equipment_id, sets, rep_min, rep_max }) => ({
      exercise_id,
      equipment_id,
      sets,
      ...reps(exercise_id, rep_min, rep_max),
    })),
  }));

  const { data: programId, error } = await supabase.rpc("create_program", {
    p_gym_id: profile.active_gym_id,
    p_sessions_per_week: sessions,
    p_days: days,
  });
  if (error) {
    console.error("create_program:", error.message);
    return { error: t.workout.errors.generic };
  }

  // Forløbet: det aktive følger det nye program; har man intet, begynder man på Start
  if (activeBlock) await supabase.from("user_blocks").update({ program_id: programId }).eq("id", activeBlock.id);
  else await supabase.from("user_blocks").insert({ user_id: user.id, block_id: "start", program_id: programId });

  // Startvægte fra opstarten bliver udgangspunkt (overskriver aldrig eksisterende fremgang)
  const eqById = new Map(equipment.map((e) => [e.id, e]));
  const byExercise = new Map<string, number>();
  for (const [k, v] of Object.entries(startWeights)) if (!byExercise.has(k.split("|")[0])) byExercise.set(k.split("|")[0], v.value);
  const seed = days.flatMap((d) =>
    d.exercises.flatMap((pe) => {
      const ex = catalogById.get(pe.exercise_id);
      const eq = eqById.get(pe.equipment_id);
      const value = startWeights[swKey(pe.exercise_id, pe.equipment_id)]?.value ?? byExercise.get(pe.exercise_id);
      if (!ex || !eq || value == null) return [];
      const kind = valueKind(loadTypeFor(ex.machine_type_slug, ex.machine_category, eq.weight_step_kg != null), ex.measure);
      return [
        kind === "kg"
          ? { current_weight_kg: value, baseline_weight_kg: value, current_reps: pe.rep_min }
          : { current_weight_kg: null, baseline_weight_kg: null, current_reps: Math.min(pe.rep_max, Math.max(pe.rep_min, Math.round(value))) },
      ].map((v) => ({ user_id: user.id, exercise_id: pe.exercise_id, equipment_id: pe.equipment_id, current_sets: pe.sets, ...v }));
    }),
  );
  if (seed.length) {
    const unique = [...new Map(seed.map((r) => [swKey(r.exercise_id, r.equipment_id), r])).values()];
    const { error: seedError } = await supabase
      .from("exercise_progress")
      .upsert(unique, { onConflict: "user_id,exercise_id,equipment_id", ignoreDuplicates: true });
    if (seedError) console.error("seed progress:", seedError.message);
  }

  revalidatePath("/", "layout");
  // ny=1: vis forklaringen af progression og hvile lige efter oprettelsen
  redirect(program.uncovered.length ? `/program?ny=1&mangler=${program.uncovered.join(",")}` : "/program?ny=1");
}

/** Start et pas (eller fortsæt et åbent) */
export async function startWorkout(formData: FormData) {
  const dayId = String(formData.get("dayId") ?? "");
  const { supabase, user } = await requireUser();

  const open = await openWorkout(supabase, user.id);
  if (open) redirect(`/traening/${open.id}`);

  const { data: day } = await supabase
    .from("program_days")
    .select("id, programs(gym_id, user_id, active)")
    .eq("id", dayId)
    .maybeSingle();
  if (!day || day.programs?.user_id !== user.id) redirect("/program");

  // Forløbet: gennemført → vis afslutningen; sidste træningsuge → testuge
  const block = await loadActiveBlock(supabase, user.id);
  if (block?.state.done) redirect("/forloeb");

  const { data: workout, error } = await supabase
    .from("workouts")
    .insert({
      user_id: user.id,
      gym_id: day.programs?.gym_id ?? null,
      program_day_id: day.id,
      user_block_id: block?.userBlockId ?? null,
      kind: block?.state.isTestWeek ? "test" : "program",
    })
    .select("id")
    .single();
  if (error || !workout) {
    console.error("startWorkout:", error?.message);
    redirect("/program");
  }
  revalidatePath("/hjem");
  redirect(`/traening/${workout.id}`);
}
