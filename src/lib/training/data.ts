import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { BODYWEIGHT_FIRST, loadTypeFor, type CatalogExercise, type GymEquipmentItem, type Preference } from "./generator";
import type { LastSession } from "./recovery";
import { dayName, exerciseName, machineName, type Dictionary } from "@/i18n";

type Db = SupabaseClient<Database>;

/** Øvelseskatalog i den form, generatoren bruger. Med `t` får øvelserne navne på brugerens sprog. */
export async function loadCatalog(supabase: Db, t?: Dictionary): Promise<CatalogExercise[]> {
  const { data, error } = await supabase
    .from("exercises")
    .select(
      "id, slug, name, movement_pattern, primary_muscles, is_free_weight, default_sets, default_rep_min, default_rep_max, beginner_friendly, measure, movement_category, machine_types(slug, category)",
    );
  if (error) throw new Error(error.message);
  return (data ?? [])
    .filter((e) => e.machine_types)
    .map((e) => ({
      id: e.id,
      slug: e.slug ?? e.id,
      name: t ? exerciseName(t, e) : e.name,
      machine_type_slug: e.machine_types!.slug,
      machine_category: e.machine_types!.category,
      movement_pattern: e.movement_pattern,
      primary_muscles: e.primary_muscles ?? [],
      is_free_weight: !!e.is_free_weight,
      default_sets: e.default_sets ?? 3,
      default_rep_min: e.default_rep_min ?? 8,
      default_rep_max: e.default_rep_max ?? 12,
      beginner_friendly: e.beginner_friendly,
      measure: e.measure === "seconds" ? "seconds" : "reps",
      movement_category: e.movement_category,
    }));
}

export type EquipmentRow = GymEquipmentItem & {
  machine_type_id: string;
  category: string;
  weight_step_kg: number | null;
  extra_plate_kg: number | null;
  min_weight_kg: number | null;
  max_weight_kg: number | null;
  photo_path: string | null;
};

export async function loadGymEquipment(supabase: Db, gymId: string): Promise<EquipmentRow[]> {
  const { data, error } = await supabase
    .from("gym_equipment")
    .select("id, status, machine_type_id, weight_step_kg, extra_plate_kg, min_weight_kg, max_weight_kg, photo_path, machine_types(slug, category)")
    .eq("gym_id", gymId)
    .neq("status", "removed");
  if (error) throw new Error(error.message);
  return (data ?? [])
    .filter((e) => e.machine_types && e.machine_type_id)
    .map((e) => ({
      id: e.id,
      status: e.status ?? "pending",
      machine_type_id: e.machine_type_id!,
      machine_type_slug: e.machine_types!.slug,
      category: e.machine_types!.category,
      weight_step_kg: e.weight_step_kg,
      extra_plate_kg: e.extra_plate_kg,
      // Kropsvægt først (fx rygstræk): 0 kg ekstra er laveste trin
      min_weight_kg: BODYWEIGHT_FIRST.has(e.machine_types!.slug) && e.weight_step_kg != null ? 0 : e.min_weight_kg,
      max_weight_kg: e.max_weight_kg,
      photo_path: e.photo_path,
    }));
}

export async function loadPreferences(supabase: Db, userId: string): Promise<Record<string, Preference>> {
  const { data } = await supabase
    .from("exercise_preferences")
    .select("original_exercise_id, replacement_exercise_id, excluded")
    .eq("user_id", userId);
  return Object.fromEntries(
    (data ?? []).map((p) => [p.original_exercise_id, { replacement_exercise_id: p.replacement_exercise_id, excluded: !!p.excluded }]),
  );
}

/** Aktivt program med dage og øvelser i rækkefølge. Med `t` får dage, øvelser og maskiner navne på brugerens sprog. */
export async function loadActiveProgram(supabase: Db, userId: string, t?: Dictionary) {
  const { data: program } = await supabase
    .from("programs")
    .select("id, gym_id, sessions_per_week, version, generated_at")
    .eq("user_id", userId)
    .eq("active", true)
    .order("generated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!program) return null;

  const { data: days } = await supabase
    .from("program_days")
    .select(
      "id, day_index, name, program_exercises(id, position, sets, rep_min, rep_max, exercise_id, equipment_id, exercises(id, slug, name, measure, primary_muscles, machine_types(slug, name)))",
    )
    .eq("program_id", program.id)
    .order("day_index");

  return {
    ...program,
    days: (days ?? []).map((d) => ({
      ...d,
      name: t && d.name ? dayName(t, d.name) : d.name,
      program_exercises: [...(d.program_exercises ?? [])]
        .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
        .map((pe) =>
          t && pe.exercises
            ? {
                ...pe,
                exercises: {
                  ...pe.exercises,
                  name: exerciseName(t, pe.exercises),
                  machine_types: pe.exercises.machine_types && { ...pe.exercises.machine_types, name: machineName(t, pe.exercises.machine_types) },
                },
              }
            : pe,
        ),
    })),
  };
}

/** Næste pas = dagen efter den senest afsluttede i det aktive program (rundt i ring) */
export async function nextProgramDay<T extends { id: string }>(supabase: Db, userId: string, days: T[]): Promise<T | null> {
  if (days.length === 0) return null;
  const { data: last } = await supabase
    .from("workouts")
    .select("program_day_id")
    .eq("user_id", userId)
    .not("finished_at", "is", null)
    // En kort træning flytter ikke rækkefølgen: næste gang kommer den fulde træning igen
    .eq("is_short_session", false)
    .in(
      "program_day_id",
      days.map((d) => d.id),
    )
    .order("finished_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!last) return days[0];
  const i = days.findIndex((d) => d.id === last.program_day_id);
  return days[(i + 1) % days.length];
}

/** Seneste afsluttede pas og de muskler, de udførte sæt ramte (til hvile-rådet) */
export async function lastFinishedSession(supabase: Db, userId: string): Promise<LastSession | null> {
  const { data: last } = await supabase
    .from("workouts")
    .select("id, finished_at")
    .eq("user_id", userId)
    .not("finished_at", "is", null)
    .order("finished_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!last?.finished_at) return null;
  const { data: sets } = await supabase
    .from("workout_sets")
    .select("exercises(primary_muscles)")
    .eq("workout_id", last.id)
    .eq("completed", true)
    .eq("is_warmup", false);
  return { finishedAt: last.finished_at, primaryMuscles: (sets ?? []).map((s) => s.exercises?.primary_muscles ?? []) };
}

/** Primære muskler pr. øvelse i en programdag */
export const dayMuscles = (day: { program_exercises: { exercises: { primary_muscles: string[] | null } | null }[] }) =>
  day.program_exercises.map((pe) => pe.exercises?.primary_muscles ?? []);

export async function openWorkout(supabase: Db, userId: string) {
  const { data } = await supabase
    .from("workouts")
    .select("id, program_day_id, started_at")
    .eq("user_id", userId)
    .is("finished_at", null)
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data;
}

export { loadTypeFor };
