"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/gyms";
import { loadCatalog, loadGymEquipment, loadPreferences, openWorkout } from "@/lib/training/data";
import { ONBOARDING, planVisit } from "@/lib/training/onboarding";
import { loadOnboarding, loadStartWeights, onboardingCandidates, parsePlan } from "@/lib/training/onboarding-data";

/** Start opstarten (eller fortsæt) */
export async function beginOnboarding() {
  const { supabase, user } = await requireUser();
  const onb = await loadOnboarding(supabase, user.id);
  if (!onb) await supabase.from("user_onboarding").insert({ user_id: user.id, status: "active" });
  else if (onb.status === "skipped") await supabase.from("user_onboarding").update({ status: "active", completed_at: null }).eq("user_id", user.id);
  revalidatePath("/", "layout");
  redirect("/opstart");
}

/** Spring opstarten over og gå direkte til forløbet Start */
export async function skipOnboarding() {
  const { supabase, user } = await requireUser();
  await supabase
    .from("user_onboarding")
    .upsert({ user_id: user.id, status: "skipped", completed_at: new Date().toISOString() }, { onConflict: "user_id" });
  revalidatePath("/", "layout");
  redirect("/program");
}

/** Efter de 6 besøg: afslut opstarten nu i stedet for at tage de ekstra besøg (spec 3.2/3.7) */
export async function finishOnboardingNow() {
  const { supabase, user } = await requireUser();
  const onb = await loadOnboarding(supabase, user.id);
  if (onb?.status === "active" && onb.visits_completed >= ONBOARDING.defaultVisits) {
    await supabase
      .from("user_onboarding")
      .update({ status: "completed", completed_at: new Date().toISOString(), max_visits: onb.visits_completed })
      .eq("user_id", user.id);
  }
  revalidatePath("/", "layout");
  redirect("/opstart");
}

/** Planlæg og start næste opstartsbesøg */
export async function startOnboardingVisit() {
  const { supabase, user } = await requireUser();
  const open = await openWorkout(supabase, user.id);
  if (open) redirect(`/traening/${open.id}`);

  const { data: profile } = await supabase.from("profiles").select("active_gym_id").eq("id", user.id).maybeSingle();
  if (!profile?.active_gym_id) redirect("/center/find");

  let onb = await loadOnboarding(supabase, user.id);
  if (!onb) {
    await supabase.from("user_onboarding").insert({ user_id: user.id, status: "active" });
    onb = { status: "active", visits_completed: 0, max_visits: 6 };
  }
  if (onb.status !== "active") redirect("/opstart");

  const [catalog, equipment, preferences, startWeights, { data: last }] = await Promise.all([
    loadCatalog(supabase),
    loadGymEquipment(supabase, profile.active_gym_id),
    loadPreferences(supabase, user.id),
    loadStartWeights(supabase, user.id),
    supabase
      .from("workouts")
      .select("onboarding_plan")
      .eq("user_id", user.id)
      .eq("kind", "onboarding")
      .not("finished_at", "is", null)
      .order("finished_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  const visit = Math.min(onb.visits_completed + 1, 8);
  const plan = planVisit({
    candidates: onboardingCandidates(catalog, equipment, preferences),
    visit,
    startWeights,
    lastVisit: parsePlan(last?.onboarding_plan).map((p) => p.exercise_id),
  });
  if (plan.length === 0) redirect("/opstart?mangler=1");

  const { data: workout, error } = await supabase
    .from("workouts")
    .insert({
      user_id: user.id,
      gym_id: profile.active_gym_id,
      kind: "onboarding",
      onboarding_visit: visit,
      onboarding_plan: plan.map((p) => ({ exercise_id: p.exerciseId, equipment_id: p.equipmentId, category: p.category })),
    })
    .select("id")
    .single();
  if (error || !workout) {
    console.error("startOnboardingVisit:", error?.message);
    redirect("/opstart");
  }
  revalidatePath("/hjem");
  redirect(`/traening/${workout.id}`);
}
