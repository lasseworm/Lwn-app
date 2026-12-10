import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { loadTypeFor, type CatalogExercise, type Preference } from "./generator";
import { loadCatalog, loadGymEquipment, loadPreferences, type EquipmentRow } from "./data";
import { CATEGORIES, valueKind, type Candidate, type Category, type Confidence, type StartWeight } from "./onboarding";

type Db = SupabaseClient<Database>;

export type OnboardingRow = { status: "active" | "completed" | "skipped"; visits_completed: number; max_visits: number };

export async function loadOnboarding(supabase: Db, userId: string): Promise<OnboardingRow | null> {
  const { data } = await supabase.from("user_onboarding").select("status, visits_completed, max_visits").eq("user_id", userId).maybeSingle();
  return data ? { ...data, status: data.status as OnboardingRow["status"] } : null;
}

/** Bevægelseskategorier, centret har udstyr til, men hvor der endnu ikke er en bekræftet startvægt */
export async function missingConfirmed(supabase: Db, userId: string, gymId: string): Promise<Category[]> {
  const [catalog, equipment, preferences, sw] = await Promise.all([
    loadCatalog(supabase),
    loadGymEquipment(supabase, gymId),
    loadPreferences(supabase, userId),
    loadStartWeights(supabase, userId),
  ]);
  const candidates = onboardingCandidates(catalog, equipment, preferences);
  const available = new Set(candidates.map((c) => c.category));
  const confirmed = new Set(candidates.filter((c) => sw[swKey(c.exerciseId, c.equipmentId)]?.confidence === "bekraeftet").map((c) => c.category));
  return CATEGORIES.filter((c) => available.has(c) && !confirmed.has(c));
}

/** "træk og mave" / "ben, træk og mave" */
export function joinList(names: string[], and: string): string {
  return names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} ${and} ${names[names.length - 1]}`;
}

export const swKey = (exerciseId: string, equipmentId: string) => `${exerciseId}|${equipmentId}`;

export async function loadStartWeights(supabase: Db, userId: string): Promise<Record<string, StartWeight>> {
  const { data } = await supabase.from("user_start_weights").select("exercise_id, equipment_id, value, confidence").eq("user_id", userId);
  return Object.fromEntries(
    (data ?? []).map((r) => [swKey(r.exercise_id, r.equipment_id), { value: Number(r.value), confidence: r.confidence as Confidence }]),
  );
}

const STATUS_RANK: Record<string, number> = { verified: 0, pending: 1, disputed: 2 };

/** Ét stykke udstyr pr. maskintype (bekræftet før afventende) – samme valg som træningsskærmen */
export function equipmentByType(equipment: EquipmentRow[]) {
  const out = new Map<string, EquipmentRow>();
  for (const e of [...equipment].sort((a, b) => (STATUS_RANK[a.status] ?? 9) - (STATUS_RANK[b.status] ?? 9)))
    if (!out.has(e.machine_type_slug)) out.set(e.machine_type_slug, e);
  return out;
}

/** Maskiner i kategorien "machine", som man IKKE sidder i (eller er krævende at gå til) */
const NOT_SEATED = new Set(["assisted_pullup", "hack_squat", "calf_raise_machine", "back_extension", "hip_thrust_machine"]);

/** 0 = sidder i maskinen (mave: også måtte), 1 = kropsvægt/stående maskine, 2 = kabel, Smith, rack, frie vægte */
function easeOf(ex: CatalogExercise, cat: Category, bodyweight: boolean): 0 | 1 | 2 {
  if (ex.machine_category === "machine") return NOT_SEATED.has(ex.machine_type_slug) ? 1 : 0;
  if (bodyweight) return cat === "core" && ex.machine_type_slug === "mat" ? 0 : 1;
  return 2;
}

/** Øvelser, centret har udstyr til, med en opstartskategori og ikke fravalgt af brugeren */
export function onboardingCandidates(catalog: CatalogExercise[], equipment: EquipmentRow[], preferences: Record<string, Preference>): Candidate[] {
  const byType = equipmentByType(equipment);
  const out: Candidate[] = [];
  for (const ex of catalog) {
    const cat = ex.movement_category as Category | null | undefined;
    if (!cat || !CATEGORIES.includes(cat) || preferences[ex.id]?.excluded) continue;
    const eq = byType.get(ex.machine_type_slug);
    if (!eq) continue;
    const bodyweight = loadTypeFor(ex.machine_type_slug, ex.machine_category, eq.weight_step_kg != null) === "bodyweight";
    out.push({ exerciseId: ex.id, equipmentId: eq.id, category: cat, beginnerFriendly: ex.beginner_friendly !== false, isFreeWeight: ex.is_free_weight,
      bodyweight,
      ease: easeOf(ex, cat, bodyweight),
    });
  }
  return out;
}

export type PlanEntry = { exercise_id: string; equipment_id: string; category: Category };

/** Læs en gemt besøgsplan (jsonb) sikkert */
export function parsePlan(raw: unknown): PlanEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (r): r is PlanEntry =>
      !!r && typeof r === "object" && typeof (r as PlanEntry).exercise_id === "string" && typeof (r as PlanEntry).equipment_id === "string",
  );
}

export type StartWeightRow = {
  exerciseId: string;
  equipmentId: string;
  /** Øvelsens slug og navn (oversættes af kalderen) */
  exercise: { slug: string | null; name: string };
  value: number;
  confidence: Confidence;
  kind: "kg" | "seconds" | "reps";
};

/** Startvægte med øvelsesnavn og enhed – til opstartssiden og opsummeringen */
export async function loadStartWeightRows(supabase: Db, userId: string): Promise<StartWeightRow[]> {
  const { data } = await supabase
    .from("user_start_weights")
    .select("exercise_id, equipment_id, value, confidence, exercises(slug, name, measure, machine_types(slug, category)), gym_equipment(weight_step_kg)")
    .eq("user_id", userId)
    .order("updated_at");
  return (data ?? [])
    .filter((r) => r.exercises)
    .map((r) => {
      const ex = r.exercises!;
      const load = ex.machine_types ? loadTypeFor(ex.machine_types.slug, ex.machine_types.category, r.gym_equipment?.weight_step_kg != null) : "weighted";
      return {
        exerciseId: r.exercise_id,
        equipmentId: r.equipment_id,
        exercise: { slug: ex.slug, name: ex.name },
        value: Number(r.value),
        confidence: r.confidence as Confidence,
        kind: valueKind(load, ex.measure),
      };
    });
}
