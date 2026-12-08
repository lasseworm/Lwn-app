import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import type { Dictionary } from "@/i18n";
import { blockState, compareMain, MAIN_PATTERNS, type BlockState, type Comparison } from "./blocks";

type Db = SupabaseClient<Database>;

export type BlockRow = Database["public"]["Tables"]["program_blocks"]["Row"];

/** Forløbets navn og mål på brugerens sprog */
export const blockName = (t: Dictionary, b: Pick<BlockRow, "name_da" | "name_en">) => (t.intl.startsWith("da") ? b.name_da : b.name_en);
export const blockGoal = (t: Dictionary, b: Pick<BlockRow, "goal_da" | "goal_en">) => (t.intl.startsWith("da") ? b.goal_da : b.goal_en);

export type ActiveBlock = {
  userBlockId: string;
  programId: string | null;
  startedAt: string;
  block: BlockRow;
  state: BlockState;
};

/** Brugerens aktive forløb og dets tilstand (træningsuger, ugestatus, testuge, gennemført) */
export async function loadActiveBlock(supabase: Db, userId: string, now = new Date()): Promise<ActiveBlock | null> {
  const { data: ub } = await supabase
    .from("user_blocks")
    .select("id, program_id, started_at, program_blocks(*)")
    .eq("user_id", userId)
    .eq("status", "active")
    .maybeSingle();
  if (!ub?.program_blocks) return null;
  const { data: workouts } = await supabase.from("workouts").select("finished_at").eq("user_block_id", ub.id).not("finished_at", "is", null);
  const b = ub.program_blocks;
  return {
    userBlockId: ub.id,
    programId: ub.program_id,
    startedAt: ub.started_at,
    block: b,
    state: blockState({ weeks: b.weeks, weeklyMin: b.weekly_min, weeklyMax: b.weekly_max }, (workouts ?? []).map((w) => w.finished_at!), now),
  };
}

/** Næste forløb i rækken (null efter det sidste) */
export async function nextBlock(supabase: Db, position: number): Promise<BlockRow | null> {
  const { data } = await supabase.from("program_blocks").select("*").gt("position", position).order("position").limit(1).maybeSingle();
  return data;
}

/** Før/efter-sammenligning af hovedøvelserne i et forløb */
export async function blockComparison(supabase: Db, userBlockId: string): Promise<(Comparison & { slug: string | null; name: string })[]> {
  const { data } = await supabase
    .from("workout_sets")
    .select("exercise_id, weight_kg, reps, completed, is_warmup, pain_reported, workouts!inner(finished_at, user_block_id), exercises(slug, name, movement_pattern)")
    .eq("workouts.user_block_id", userBlockId)
    .not("workouts.finished_at", "is", null)
    .eq("completed", true)
    .eq("is_warmup", false);
  const rows = (data ?? []).filter((s) => !s.pain_reported && s.exercise_id && s.workouts?.finished_at);
  const main = new Set(rows.filter((s) => s.exercises?.movement_pattern && MAIN_PATTERNS.has(s.exercises.movement_pattern)).map((s) => s.exercise_id!));
  const names = new Map(rows.map((s) => [s.exercise_id!, s.exercises]));
  return compareMain(
    rows.map((s) => ({ exerciseId: s.exercise_id!, weight: s.weight_kg, reps: s.reps ?? 0, finishedAt: s.workouts!.finished_at! })),
    main,
  ).map((c) => ({ ...c, slug: names.get(c.exerciseId)?.slug ?? null, name: names.get(c.exerciseId)?.name ?? "" }));
}
