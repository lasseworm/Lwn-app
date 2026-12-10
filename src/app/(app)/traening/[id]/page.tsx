import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ButtonLink, Card } from "@/components/ui";
import { requireUser } from "@/lib/gyms";
import { PHOTO_BUCKET } from "@/lib/ai/photo";
import { loadCatalog, loadGymEquipment, loadPreferences } from "@/lib/training/data";
import { loadTypeFor } from "@/lib/training/generator";
import { repStepFor, type ProgressState } from "@/lib/training/progression";
import { dayName, exerciseName } from "@/i18n";
import { getT } from "@/i18n/server";
import { Trophy } from "lucide-react";
import { MilestoneBadge, NextMilestoneCard } from "@/components/achievements";
import { computeAchievements, nextMilestone, workoutHighlights } from "@/lib/training/achievements";
import { loadHistory } from "@/lib/training/history";
import { joinList, loadOnboarding, loadStartWeightRows, loadStartWeights, missingConfirmed, parsePlan, swKey } from "@/lib/training/onboarding-data";
import { ONBOARDING } from "@/lib/training/onboarding";
import { StartWeightList } from "@/components/start-weights";
import { testWeekSets } from "@/lib/training/blocks";
import { comebackFor, daysSince, SHORT_SESSION, shortSelection } from "@/lib/training/comeback";
import { blockComparison, loadActiveBlock } from "@/lib/training/block-data";
import { WorkoutSession, type SessionItem, type AltOption, type LoggedSet } from "./workout-session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t.workout.title };
}

const fmtKg = (intl: string, n: number) => n.toLocaleString(intl, { maximumFractionDigits: 2 });

export default async function WorkoutPage(props: PageProps<"/traening/[id]">) {
  const t = await getT();
  const { id } = await props.params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { supabase, user } = await requireUser();

  const { data: workout } = await supabase
    .from("workouts")
    .select("id, gym_id, program_day_id, finished_at, kind, is_short_session, started_at, onboarding_visit, onboarding_plan, program_days(name)")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!workout) notFound();

  const isOnboarding = workout.kind === "onboarding";
  const onb = isOnboarding ? await loadOnboarding(supabase, user.id) : null;
  const visitTitle = t.opstart.visitOf(workout.onboarding_visit ?? 1, Math.max(onb?.max_visits ?? 6, workout.onboarding_visit ?? 1));

  if (workout.finished_at && isOnboarding)
    return <OnboardingSummary workoutId={workout.id} visit={workout.onboarding_visit ?? 1} plan={parsePlan(workout.onboarding_plan)} completed={onb?.status === "completed"} extended={onb?.status === "active" && onb.visits_completed >= ONBOARDING.defaultVisits} gymId={workout.gym_id} />;
  if (workout.finished_at)
    return <Summary workout={{ id: workout.id, finished_at: workout.finished_at, kind: workout.kind, short: workout.is_short_session }} title={dayName(t, workout.program_days?.name ?? "")} />;

  const [catalog, equipment, preferences, { data: planRows }, { data: progressRows }, { data: logged }, { data: profile }] =
    await Promise.all([
      loadCatalog(supabase, t),
      workout.gym_id ? loadGymEquipment(supabase, workout.gym_id) : Promise.resolve([]),
      loadPreferences(supabase, user.id),
      supabase
        .from("program_exercises")
        .select("id, position, sets, rep_min, rep_max, exercise_id, equipment_id")
        .eq("program_day_id", workout.program_day_id ?? "")
        .order("position"),
      supabase.from("exercise_progress").select("*").eq("user_id", user.id),
      supabase
        .from("workout_sets")
        .select("id, exercise_id, equipment_id, set_index, weight_kg, reps, completed, is_warmup, pain_reported, feedback")
        .eq("workout_id", workout.id)
        .order("created_at"),
      supabase.from("profiles").select("warmup_enabled").eq("id", user.id).maybeSingle(),
    ]);
  const startWeights = isOnboarding ? await loadStartWeights(supabase, user.id) : {};
  // Comeback: dage siden sidste afsluttede træning før denne
  const startedAt = workout.started_at;
  const { data: lastDone } = isOnboarding || !startedAt
    ? { data: null }
    : await supabase
        .from("workouts")
        .select("finished_at")
        .eq("user_id", user.id)
        .not("finished_at", "is", null)
        .lt("finished_at", startedAt)
        .order("finished_at", { ascending: false })
        .limit(1)
        .maybeSingle();
  const comeback = isOnboarding || !startedAt ? null : comebackFor(daysSince(lastDone?.finished_at, new Date(startedAt)));

  const catalogById = new Map(catalog.map((e) => [e.id, e]));
  const STATUS_RANK: Record<string, number> = { verified: 0, pending: 1, disputed: 2 };
  const eqByType = new Map<string, (typeof equipment)[number]>();
  for (const e of [...equipment].sort((a, b) => (STATUS_RANK[a.status] ?? 9) - (STATUS_RANK[b.status] ?? 9)))
    if (!eqByType.has(e.machine_type_slug)) eqByType.set(e.machine_type_slug, e);
  const eqById = new Map(equipment.map((e) => [e.id, e]));
  const progressMap = new Map((progressRows ?? []).map((p) => [`${p.exercise_id}|${p.equipment_id}`, p]));

  // Centrets egne fotos af maskinerne (signerede links, 1 time)
  const photoPaths = [...new Set(equipment.map((e) => e.photo_path).filter((p): p is string => !!p))];
  const photoUrls = new Map<string, string>();
  if (photoPaths.length > 0) {
    const { data: signed } = await supabase.storage.from(PHOTO_BUCKET).createSignedUrls(photoPaths, 3600);
    for (const s of signed ?? []) if (s.path && s.signedUrl) photoUrls.set(s.path, s.signedUrl);
  }

  const toOption = (exerciseId: string, equipmentId?: string | null): AltOption | null => {
    const ex = catalogById.get(exerciseId);
    if (!ex) return null;
    const eq = (equipmentId && eqById.get(equipmentId)) || eqByType.get(ex.machine_type_slug);
    if (!eq || eq.machine_type_slug !== ex.machine_type_slug) return null;
    return {
      exerciseId: ex.id,
      slug: ex.slug,
      name: ex.name,
      machineTypeSlug: ex.machine_type_slug,
      movementPattern: ex.movement_pattern,
      primaryMuscles: ex.primary_muscles,
      isFreeWeight: ex.is_free_weight,
      beginnerFriendly: ex.beginner_friendly !== false,
      repMin: ex.default_rep_min,
      repMax: ex.default_rep_max,
      measure: ex.measure ?? "reps",
      equipmentId: eq.id,
      settings: {
        weight_step_kg: eq.weight_step_kg,
        extra_plate_kg: eq.extra_plate_kg,
        min_weight_kg: eq.min_weight_kg,
        max_weight_kg: eq.max_weight_kg,
      },
      load: loadTypeFor(ex.machine_type_slug, ex.machine_category, eq.weight_step_kg != null),
      state: (progressMap.get(`${ex.id}|${eq.id}`) as ProgressState | undefined) ?? null,
      photoUrl: (eq.photo_path && photoUrls.get(eq.photo_path)) || null,
    };
  };

  const items: SessionItem[] = [];
  // Opstartsbesøg: øvelserne kommer fra besøgsplanen; 3 sæt × 12–15 (tidsbaserede: katalogets sekunder)
  if (isOnboarding)
    parsePlan(workout.onboarding_plan).forEach((pe, i) => {
      const option = toOption(pe.exercise_id, pe.equipment_id);
      if (!option) return;
      const timed = option.measure === "seconds";
      items.push({
        key: `ob-${i}`,
        originalExerciseId: pe.exercise_id,
        plan: {
          sets: ONBOARDING.sets,
          repMin: timed ? option.repMin : ONBOARDING.repMin,
          repMax: timed ? option.repMax : ONBOARDING.repMax,
          repStep: repStepFor(option.measure),
        },
        option,
        initiallySkipped: false,
      });
    });
  for (const pe of isOnboarding ? [] : (planRows ?? [])) {
    if (!pe.exercise_id) continue;
    // Husket alternativ eller udeladelse gælder også for programmer lavet før valget
    const pref = preferences[pe.exercise_id];
    let option = toOption(pe.exercise_id, pe.equipment_id);
    let skipped = false;
    if (pref?.excluded) skipped = true;
    else if (pref?.replacement_exercise_id) option = toOption(pref.replacement_exercise_id) ?? option;
    if (!option) continue;
    items.push({
      key: pe.id,
      originalExerciseId: pe.exercise_id,
      plan: {
        // Testuge: 1 sæt færre pr. øvelse
        sets: workout.kind === "test" ? testWeekSets(pe.sets ?? 3) : (pe.sets ?? 3),
        repMin: option.exerciseId === pe.exercise_id ? (pe.rep_min ?? option.repMin) : option.repMin,
        repMax: option.exerciseId === pe.exercise_id ? (pe.rep_max ?? option.repMax) : option.repMax,
        repStep: repStepFor(option.measure),
      },
      option,
      initiallySkipped: skipped,
    });
  }

  // Kort træning: 3 øvelser (helst ben, skub, træk) × 2 sæt
  if (workout.is_short_session && !isOnboarding) {
    const keep = new Set(shortSelection(items.filter((i) => !i.initiallySkipped).map((i) => ({ ...i, category: catalogById.get(i.option.exerciseId)?.movement_category }))).map((i) => i.key));
    for (let i = items.length - 1; i >= 0; i--) if (!keep.has(items[i].key)) items.splice(i, 1);
    for (const it of items) it.plan = { ...it.plan, sets: Math.min(it.plan.sets, SHORT_SESSION.sets) };
  }

  // Alternativ-pulje: alt i kataloget, som centret har udstyr til, og som ikke er udeladt
  const pool = catalog
    .filter((e) => !preferences[e.id]?.excluded)
    .map((e) => toOption(e.id))
    .filter((o): o is AltOption => o != null);

  const loggedSets: LoggedSet[] = (logged ?? []).map((s) => ({
    id: s.id,
    exerciseId: s.exercise_id ?? "",
    equipmentId: s.equipment_id ?? "",
    setIndex: s.set_index ?? 0,
    weight: s.weight_kg,
    reps: s.reps ?? 0,
    completed: !!s.completed,
    isWarmup: !!s.is_warmup,
    pain: !!s.pain_reported,
    feedback: s.feedback === "let" || s.feedback === "passende" || s.feedback === "tung" ? s.feedback : null,
  }));

  return (
    <WorkoutSession
      workoutId={workout.id}
      title={isOnboarding ? visitTitle : dayName(t, workout.program_days?.name ?? "")}
      key={workout.is_short_session ? "short" : "full"}
      comeback={comeback}
      short={isOnboarding ? null : { active: workout.is_short_session, suggested: comeback?.level === 2 }}
      notice={workout.kind === "test" ? { title: t.blocks.testWeekTitle, text: t.blocks.testWeek } : null}
      onboarding={isOnboarding ? { estimates: Object.fromEntries(Object.entries(startWeights).map(([k, v]) => [k, v.value])) } : null}
      items={items}
      pool={pool}
      logged={loggedSets}
      warmupEnabled={!!profile?.warmup_enabled}
      nowIso={new Date().toISOString()}
    />
  );
}

async function Summary({ workout, title }: { workout: { id: string; finished_at: string; kind: string; short: boolean }; title: string }) {
  const t = await getT();
  const workoutId = workout.id;
  const { supabase, user } = await requireUser();
  const history = await loadHistory(supabase, user.id, t);
  const ach = computeAchievements(history.workouts, history.sets);
  const highlights = workoutHighlights(ach, workout);
  const next = nextMilestone(ach);
  // Øvelser, man laver for første gang i dag: de bliver udgangspunkt, ikke rekorder
  const earlier = new Set(history.workouts.filter((w) => w.finished_at < workout.finished_at).map((w) => w.id));
  const doneBefore = new Set(history.sets.filter((s) => earlier.has(s.workout_id)).map((s) => s.exercise_id));
  const firstTimers = new Set(history.sets.filter((s) => s.workout_id === workoutId && s.completed && !doneBefore.has(s.exercise_id)).map((s) => s.exercise_id));
  const setText = (x: { weight: number | null; reps: number }) => (x.weight ? `${fmtKg(t.intl, x.weight)} kg × ${x.reps}` : `${x.reps} reps`);
  const { data: sets } = await supabase
    .from("workout_sets")
    .select("exercise_id, equipment_id, completed, is_warmup, pain_reported, exercises(slug, name)")
    .eq("workout_id", workoutId);
  const work = (sets ?? []).filter((s) => !s.is_warmup);
  const done = work.filter((s) => s.completed);

  const groups = new Map<string, { name: string; done: number; pain: boolean; exerciseId: string; equipmentId: string }>();
  for (const s of work) {
    const k = `${s.exercise_id}|${s.equipment_id}`;
    const g = groups.get(k) ?? { name: s.exercises ? exerciseName(t, s.exercises) : "", done: 0, pain: false, exerciseId: s.exercise_id ?? "", equipmentId: s.equipment_id ?? "" };
    if (s.completed) g.done++;
    if (s.pain_reported) g.pain = true;
    groups.set(k, g);
  }
  const { data: progress } = await supabase
    .from("exercise_progress")
    .select("exercise_id, equipment_id, current_weight_kg, current_reps, hold_level, last_successful_weight_kg, last_successful_reps")
    .eq("user_id", user.id);
  const pMap = new Map((progress ?? []).map((p) => [`${p.exercise_id}|${p.equipment_id}`, p]));
  // Forløbet: gennemført efter denne træning? Testuge: før/efter for hovedøvelserne
  const block = await loadActiveBlock(supabase, user.id);
  const comparison = block && (workout.kind === "test" || block.state.done) ? await blockComparison(supabase, block.userBlockId) : [];

  return (
    <main className="space-y-5">
      <header>
        <p className="text-sm font-semibold uppercase tracking-widest text-muted">{title}</p>
        <h1 className="mt-1 text-4xl font-black tracking-tight">
          {t.workout.summaryTitle}
        </h1>
        <p className="mt-2 text-base text-muted">{t.workout.summaryIntro(done.length)}</p>
        {workout.short && <p className="mt-2 text-lg font-semibold">{t.more.shortDone}</p>}
      </header>

      {/* Rekorder slået i dag */}
      {highlights.records.length > 0 && (
        <section className="rounded-2xl bg-hero p-5 text-white motion-safe:animate-pop">
          <h2 className="flex items-center gap-2 font-heading text-2xl font-bold">
            <Trophy aria-hidden size={26} className="text-accent" />
            {t.achievements.newRecord}
          </h2>
          <p className="mt-1 text-base text-hero-soft">{t.achievements.recordsToday(highlights.records.length)}</p>
          <ul className="mt-4 space-y-3">
            {highlights.records.map((r) => (
              <li key={r.exercise_id} className="rounded-xl bg-white/10 px-4 py-3">
                <span className="block text-base font-semibold">{history.names.get(r.exercise_id)}</span>
                <span className="block text-lg font-bold text-accent tabular-nums">{setText(r)}</span>
                <span className="block text-sm text-hero-muted">{t.achievements.previous(setText(r.previous))}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Nye milepæle i dag */}
      {highlights.milestones.length > 0 && (
        <section aria-labelledby="new-milestones" className="rounded-2xl border border-accent/50 bg-accent/10 p-5">
          <h2 id="new-milestones" className="text-lg font-bold">
            {t.achievements.newMilestone}
          </h2>
          <ul className="mt-4 grid grid-cols-3 gap-3">
            {highlights.milestones.map((m) => (
              <MilestoneBadge key={`${m.kind}-${m.target}`} milestone={m} fresh />
            ))}
          </ul>
        </section>
      )}

      {block?.state.done && (
        <section className="space-y-3 rounded-2xl border border-accent/60 bg-accent/10 p-5">
          <h2 className="flex items-center gap-2 text-xl font-bold">
            <Trophy aria-hidden size={24} className="text-accent-text" />
            {t.blocks.doneTitle}
          </h2>
          <ButtonLink href="/forloeb">{t.blocks.seeBlock}</ButtonLink>
        </section>
      )}
      {comparison.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl font-bold">{t.blocks.compareTitle}</h2>
          <ul className="divide-y divide-border rounded-2xl border border-border bg-surface">
            {comparison.map((c) => (
              <li key={c.exerciseId} className="px-4 py-3">
                <span className="block text-base font-semibold">{exerciseName(t, c)}</span>
                <span className="block text-sm text-muted tabular-nums">{t.blocks.compareLine(fmtKg(t.intl, c.before), fmtKg(t.intl, c.after), c.percent)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {next && <NextMilestoneCard next={next} />}
      {firstTimers.size > 0 && <p className="text-sm text-muted">{t.achievements.baseline}</p>}
      <Card className="p-0">
        <ul className="divide-y divide-border">
          {[...groups.values()].map((g) => {
            const p = pMap.get(`${g.exerciseId}|${g.equipmentId}`);
            const w = p?.hold_level ? p.last_successful_weight_kg : p?.current_weight_kg;
            const r = p?.hold_level ? p.last_successful_reps : p?.current_reps;
            return (
              <li key={`${g.exerciseId}|${g.equipmentId}`} className="px-5 py-3">
                <span className="block text-base font-semibold">{g.name}</span>
                <span className="block text-sm text-muted">
                  {g.pain
                    ? t.workout.stopped
                    : `${t.workout.setsDone(g.done)} · ${t.workout.nextTime}: ${w != null ? `${fmtKg(t.intl, w)} kg × ` : ""}${r ?? "–"}${p?.hold_level ? ` (${t.workout.sameLevel.toLowerCase()})` : ""}`}
                </span>
              </li>
            );
          })}
        </ul>
      </Card>
      <ButtonLink href="/hjem">{t.workout.backHome}</ButtonLink>
    </main>
  );
}

/** Efter et opstartsbesøg: hvad appen har lært om niveauet */
async function OnboardingSummary({ workoutId, visit, plan, completed, extended, gymId }: { workoutId: string; visit: number; plan: { exercise_id: string; equipment_id: string }[]; completed: boolean; extended: boolean; gymId: string | null }) {
  const t = await getT();
  const { supabase, user } = await requireUser();
  const [rows, { data: sets }] = await Promise.all([
    loadStartWeightRows(supabase, user.id),
    supabase.from("workout_sets").select("exercise_id, equipment_id").eq("workout_id", workoutId).eq("completed", true),
  ]);
  // Øvelserne fra dette besøg (også et alternativ, man skiftede til)
  const today = new Set([...plan.map((p) => swKey(p.exercise_id, p.equipment_id)), ...(sets ?? []).map((s) => swKey(s.exercise_id ?? "", s.equipment_id ?? ""))]);
  const mine = rows.filter((r) => today.has(swKey(r.exerciseId, r.equipmentId)));
  // Besøg 6+ uden at være færdig: opstarten er forlænget
  const extra = extended && !!gymId;
  const missing = extra && gymId ? await missingConfirmed(supabase, user.id, gymId) : [];
  return (
    <main className="space-y-5">
      <header>
        <p className="text-sm font-semibold uppercase tracking-widest text-muted">{t.opstart.title}</p>
        <h1 className="mt-1 text-4xl font-black tracking-tight">{completed ? t.opstart.doneTitle : t.opstart.summaryTitle(visit)}</h1>
        <p className="mt-2 text-base text-muted">{completed ? t.opstart.doneText : t.opstart.summaryText}</p>
      </header>
      <StartWeightList rows={mine} t={t} />
      {extra ? (
        <Card className="space-y-2 border-accent/60">
          <h2 className="text-xl font-bold">{t.opstart.extraTitle}</h2>
          <p className="text-base leading-relaxed">{t.opstart.extraText(joinList(missing.map((c) => t.opstart.movement[c]), t.opstart.and))}</p>
          <p className="text-base leading-relaxed text-muted">{t.opstart.extraOr}</p>
        </Card>
      ) : (
        !completed && <p className="text-sm text-muted">{t.opstart.nextVisitHint}</p>
      )}
      {completed || extra ? <ButtonLink href="/opstart">{t.opstart.seeLevel}</ButtonLink> : <ButtonLink href="/hjem">{t.workout.backHome}</ButtonLink>}
    </main>
  );
}
