import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import type { SetRow, WorkoutRow } from "./stats";
import { exerciseName, type Dictionary } from "@/i18n";

type Db = SupabaseClient<Database>;

/** Supabase returnerer højst 1000 rækker pr. kald (max_rows), så vi henter i sider */
const PAGE = 1000;

export type History = {
  workouts: (WorkoutRow & { started_at: string | null })[];
  sets: SetRow[];
  /** Øvelsesnavne til visning */
  names: Map<string, string>;
};

/** Hele brugerens træningshistorik: afsluttede pas og deres sæt. Med `t` får øvelserne navne på brugerens sprog. */
export async function loadHistory(supabase: Db, userId: string, t?: Dictionary): Promise<History> {
  const workouts: History["workouts"] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from("workouts")
      .select("id, started_at, finished_at")
      .eq("user_id", userId)
      .not("finished_at", "is", null)
      .order("finished_at")
      .range(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    for (const w of data ?? []) workouts.push({ id: w.id, started_at: w.started_at, finished_at: w.finished_at! });
    if ((data ?? []).length < PAGE) break;
  }

  const sets: SetRow[] = [];
  const names = new Map<string, string>();
  if (workouts.length > 0) {
    for (let from = 0; ; from += PAGE) {
      // Filtrér via pasets ejer i stedet for en lang liste af id'er i URL'en
      const { data, error } = await supabase
        .from("workout_sets")
        .select("workout_id, exercise_id, weight_kg, reps, completed, is_warmup, exercises(slug, name), workouts!inner(user_id, finished_at)")
        .eq("workouts.user_id", userId)
        .not("workouts.finished_at", "is", null)
        .order("id")
        .range(from, from + PAGE - 1);
      if (error) throw new Error(error.message);
      for (const s of data ?? []) {
        sets.push({
          workout_id: s.workout_id ?? "",
          exercise_id: s.exercise_id ?? "",
          weight_kg: s.weight_kg,
          reps: s.reps ?? 0,
          completed: !!s.completed,
          is_warmup: !!s.is_warmup,
        });
        if (s.exercise_id && s.exercises?.name) names.set(s.exercise_id, t ? exerciseName(t, s.exercises) : s.exercises.name);
      }
      if ((data ?? []).length < PAGE) break;
    }
  }
  return { workouts, sets, names };
}
