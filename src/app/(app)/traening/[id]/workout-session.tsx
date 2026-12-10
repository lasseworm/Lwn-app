"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Minus, Plus, Square, Timer } from "lucide-react";
import { Button, Card } from "@/components/ui";
import type { WeightSettings } from "@/lib/equipment/weights";
import {
  prescribe,
  repStepFor,
  stepWeight,
  warmupSets,
  type LoadType,
  type PlanTarget,
  type Prescription,
  type ProgressState,
} from "@/lib/training/progression";
import { comebackWeight, type Comeback } from "@/lib/training/comeback";
import { firstValue, nextValue, valueKind, type Feedback, type ValueKind } from "@/lib/training/onboarding";
import { muscleName } from "@/i18n";
import { useT } from "@/i18n/client";
import { ExerciseIllustration } from "@/components/exercise-illustration";
import { deleteSet, finishWorkout, logSet, savePreference, setFeedback, setShortSession, updateSet } from "../actions";

export type AltOption = {
  exerciseId: string;
  slug: string;
  name: string;
  /** false = for avanceret til at blive foreslået automatisk */
  beginnerFriendly: boolean;
  machineTypeSlug: string;
  movementPattern: string | null;
  primaryMuscles: string[];
  isFreeWeight: boolean;
  repMin: number;
  repMax: number;
  /** "seconds" = tidsbaseret sæt (fx planke) – reps-felterne er sekunder */
  measure: "reps" | "seconds";
  equipmentId: string;
  settings: WeightSettings;
  load: LoadType;
  state: ProgressState | null;
  /** Signeret link til centrets eget foto af maskinen (udløber efter 1 time) */
  photoUrl: string | null;
};

export type SessionItem = {
  key: string; // program_exercise_id
  originalExerciseId: string;
  plan: PlanTarget;
  option: AltOption;
  initiallySkipped: boolean;
};

export type LoggedSet = {
  id: string;
  exerciseId: string;
  equipmentId: string;
  setIndex: number;
  weight: number | null;
  reps: number;
  completed: boolean;
  isWarmup: boolean;
  pain: boolean;
  feedback: Feedback | null;
};

/** trial = prøvesæt med Let/Passende/Tung, når vægten er ukendt (tæller som opvarmning) */
type Row = { id?: string; weight: number | null; reps: number; done: boolean; warmup: boolean; busy?: boolean; feedback?: Feedback | null; trial?: boolean };

/** Opstartsbesøg: alle sæt vurderes; estimates = startvægte pr. `${exerciseId}|${equipmentId}` */
type Mode = { onboarding: boolean; estimates: Record<string, number>; comeback: Comeback | null };

const rowValue = (r: Row, kind: ValueKind) => (kind === "kg" ? r.weight : r.reps);
const withValue = (r: Row, kind: ValueKind, v: number | null): Row => (kind === "kg" ? { ...r, weight: v } : { ...r, reps: v ?? r.reps });

/** Rækker der beder om Let/Passende/Tung: prøvesættet, og i opstarten alle arbejdssæt */
const asksFeedback = (r: Row, onboarding: boolean) => !!r.trial || (onboarding && !r.warmup);
/** Almindelig træning: sidste arbejdssæt kan vurderes som ekstra signal til progressionen */
const lastWorkIndex = (rows: Row[]) => rows.reduce((last, r, i) => (r.warmup ? last : i), -1);

/** Sæt, der mangler, får værdien fra det seneste vurderede sæt: Let = ét trin op, Passende = samme, Tung = ét ned */
function applyFeedback(rows: Row[], opt: AltOption, onboarding: boolean): Row[] {
  const kind = valueKind(opt.load, opt.measure);
  let carry: number | null | undefined;
  return rows.map((r) => {
    if (r.done) {
      if (r.feedback && asksFeedback(r, onboarding)) carry = nextValue(rowValue(r, kind), r.feedback, kind, opt.load, opt.settings);
      return r;
    }
    if (carry === undefined || (r.warmup && !r.trial)) return r;
    return withValue(r, kind, carry);
  });
}

type ItemState = {
  key: string;
  originalExerciseId: string;
  plan: PlanTarget;
  option: AltOption;
  prescription: Prescription;
  targetWeight: number | null;
  started: boolean; // startvægt valgt / pausevalg truffet
  rows: Row[];
  status: "active" | "skipped" | "stopped";
};

const fmtKg = (intl: string, n: number | null) => (n == null ? "–" : n.toLocaleString(intl, { maximumFractionDigits: 2 }));

function buildRows(p: Prescription, plan: PlanTarget, weight: number | null, warmup: boolean, opt: AltOption): Row[] {
  const work: Row[] = Array.from({ length: plan.sets }, () => ({ weight, reps: p.reps, done: false, warmup: false }));
  if (!warmup || opt.load !== "weighted") return work;
  return [...warmupSets(weight, opt.settings, p.reps).map((w) => ({ weight: w.weight, reps: w.reps, done: false, warmup: true })), ...work];
}

function initItem(item: SessionItem, option: AltOption, logged: LoggedSet[], warmupEnabled: boolean, now: Date, mode: Mode): ItemState {
  const plan =
    option.exerciseId === item.option.exerciseId
      ? item.plan
      : { sets: item.plan.sets, repMin: option.repMin, repMax: option.repMax, repStep: repStepFor(option.measure) };
  const p = prescribe(option.state, plan, option.load, option.settings, now);
  const mine = logged.filter((s) => s.exerciseId === option.exerciseId && s.equipmentId === option.equipmentId);
  const pain = mine.some((s) => s.pain);
  const workLogged = mine.filter((s) => !s.isWarmup && !s.pain);

  const kind = valueKind(option.load, option.measure);
  // Ukendt vægt (fx sprunget opstarten over): et let prøvesæt med Let/Passende/Tung finder vægten
  const calibrate = !mode.onboarding && p.needsStartWeight;
  // Efter en pause (14+ dage siden sidste træning) starter vi lettere: −10 % / −20 %
  let targetWeight = mode.comeback ? comebackWeight(p.weight, mode.comeback, option.load, option.settings) : p.weight;
  let started = !p.needsStartWeight;
  let rows: Row[];
  if (mode.onboarding || calibrate) {
    const estimate = mode.onboarding ? (mode.estimates[`${option.exerciseId}|${option.equipmentId}`] ?? null) : null;
    const first = firstValue(kind, option.load, option.settings, estimate, plan.repMin);
    const base: Row = { weight: kind === "kg" ? first : null, reps: kind === "kg" ? plan.repMin : (first ?? plan.repMin), done: false, warmup: false };
    rows = Array.from({ length: plan.sets }, () => ({ ...base }));
    if (calibrate && workLogged.length === 0) rows = [{ ...base, warmup: true, trial: true }, ...rows];
    targetWeight = kind === "kg" ? first : null;
    started = true;
    if (workLogged.length > 0) targetWeight = workLogged[0].weight;
  } else {
    if (workLogged.length > 0) {
      targetWeight = workLogged[0].weight;
      started = true;
    }
    rows = buildRows(p, plan, targetWeight, warmupEnabled && started, option);
  }
  // Læg allerede gemte sæt ind på deres pladser (genoptaget pas)
  const warm = mine.filter((s) => s.isWarmup && !s.pain);
  const warmRows = rows.filter((r) => r.warmup);
  const workRows = rows.filter((r) => !r.warmup);
  warm.forEach((s, i) => {
    const r: Row = warmRows[i] ?? { warmup: true, trial: !!s.feedback, weight: s.weight, reps: s.reps, done: false };
    Object.assign(r, { id: s.id, weight: s.weight, reps: s.reps, done: true, feedback: s.feedback });
    if (!warmRows[i]) warmRows.push(r);
  });
  workLogged.forEach((s, i) => {
    const r: Row = workRows[i] ?? { warmup: false, weight: s.weight, reps: s.reps, done: false };
    Object.assign(r, { id: s.id, weight: s.weight, reps: s.reps, done: true, feedback: s.feedback });
    if (!workRows[i]) workRows.push(r);
  });
  rows = [...warmRows, ...workRows];
  if (mode.onboarding || calibrate) {
    rows = applyFeedback(rows, option, mode.onboarding);
    if (calibrate && workLogged.length === 0) targetWeight = rows.find((r) => !r.warmup)?.weight ?? targetWeight;
  }

  return {
    key: item.key,
    originalExerciseId: item.originalExerciseId,
    plan,
    option,
    prescription: p,
    targetWeight,
    started,
    rows,
    status: pain ? "stopped" : item.initiallySkipped && mine.length === 0 ? "skipped" : "active",
  };
}

// "Progression virkede ikke" huskes i browseren under passet (sendes til serveren ved afslutning)
function useStoredHolds(workoutId: string) {
  const key = `lwn-hold-${workoutId}`;
  const read = () => {
    try {
      return localStorage.getItem(key) ?? "";
    } catch {
      return "";
    }
  };
  const raw = useSyncExternalStore(
    (cb) => {
      window.addEventListener("storage", cb);
      window.addEventListener("lwn-hold", cb);
      return () => {
        window.removeEventListener("storage", cb);
        window.removeEventListener("lwn-hold", cb);
      };
    },
    read,
    () => "",
  );
  const holds = useMemo(() => new Set(raw ? raw.split(",") : []), [raw]);
  const toggle = (itemKey: string) => {
    const next = new Set(holds);
    if (next.has(itemKey)) next.delete(itemKey);
    else next.add(itemKey);
    try {
      localStorage.setItem(key, [...next].join(","));
    } catch {
      /* privat tilstand: flaget gælder kun til siden genindlæses */
    }
    window.dispatchEvent(new Event("lwn-hold"));
  };
  return { holds, toggle };
}

export function WorkoutSession({
  workoutId,
  title,
  items,
  pool,
  logged,
  warmupEnabled,
  nowIso,
  onboarding = null,
  notice: banner = null,
  comeback = null,
  short = null,
}: {
  workoutId: string;
  title: string;
  /** Opstartsbesøg: Let/Passende/Tung efter hvert sæt */
  onboarding?: { estimates: Record<string, number> } | null;
  /** Fx testugen: kort besked øverst */
  notice?: { title: string; text: string } | null;
  /** Pause på 14+ dage: lettere vægte i dag */
  comeback?: Comeback | null;
  /** "Kort tid i dag?": active = træningen er gjort kort; suggested = foreslå det (lang pause) */
  short?: { active: boolean; suggested: boolean } | null;
  items: SessionItem[];
  pool: AltOption[];
  logged: LoggedSet[];
  warmupEnabled: boolean;
  nowIso: string;
}) {
  const t = useT();
  const router = useRouter();
  const now = useMemo(() => new Date(nowIso), [nowIso]);
  const { holds, toggle: toggleHold } = useStoredHolds(workoutId);
  const mode = useMemo<Mode>(
    () => ({ onboarding: !!onboarding, estimates: onboarding?.estimates ?? {}, comeback: comeback && comeback.level > 0 ? comeback : null }),
    [onboarding, comeback],
  );
  const [shortBusy, startShort] = useTransition();
  const toggleShort = (on: boolean) =>
    startShort(async () => {
      const res = await setShortSession(workoutId, on);
      if ("error" in res) setError(t.workout.errors.generic);
      else router.refresh();
    });

  const [state, setState] = useState<ItemState[]>(() => {
    // Sæt fra et alternativ, der ikke er i programmet (genoptaget pas efter et skift), knyttes til den øvelse, de erstattede
    const used = new Set<string>();
    const unmatched = new Map<string, LoggedSet[]>();
    for (const s of logged) {
      const inProgram = items.some((i) => i.option.exerciseId === s.exerciseId && i.option.equipmentId === s.equipmentId);
      if (!inProgram) unmatched.set(`${s.exerciseId}|${s.equipmentId}`, [...(unmatched.get(`${s.exerciseId}|${s.equipmentId}`) ?? []), s]);
    }
    return items.map((item) => {
      let option = item.option;
      const ownLogged = logged.some((s) => s.exerciseId === option.exerciseId && s.equipmentId === option.equipmentId);
      if (!ownLogged) {
        for (const k of unmatched.keys()) {
          if (used.has(k)) continue;
          const alt = pool.find((o) => `${o.exerciseId}|${o.equipmentId}` === k);
          if (alt && (alt.movementPattern === option.movementPattern || alt.primaryMuscles.some((m) => option.primaryMuscles.includes(m)))) {
            option = alt;
            used.add(k);
            break;
          }
        }
      }
      return initItem(item, option, logged, warmupEnabled, now, mode);
    });
  });

  const firstOpen = state.findIndex((s) => s.status === "active" && s.rows.some((r) => !r.done && !r.warmup));
  const [index, setIndex] = useState(firstOpen === -1 ? 0 : firstOpen);
  const [error, setError] = useState<string | null>(null);
  const [sheet, setSheet] = useState<null | { kind: "alt" } | { kind: "pain" }>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [finishing, startFinish] = useTransition();

  const cur = state[index];
  const update = (fn: (s: ItemState) => ItemState) => setState((all) => all.map((s, i) => (i === index ? fn(s) : s)));
  const updateRow = (ri: number, patch: Partial<Row>) =>
    update((s) => ({ ...s, rows: s.rows.map((r, i) => (i === ri ? { ...r, ...patch } : r)) }));

  if (!cur) {
    return (
      <main className="space-y-5">
        <h1 className="text-3xl font-black tracking-tight">{title}</h1>
        <p className="text-base text-muted">{t.program.tooLittleEquipment}</p>
      </main>
    );
  }

  const opt = cur.option;
  const setNumberOf = (ri: number) => cur.rows.slice(0, ri + 1).filter((r) => !r.warmup).length;

  async function toggleRow(ri: number) {
    const r = cur.rows[ri];
    if (r.busy) return;
    setError(null);
    updateRow(ri, { busy: true });
    if (!r.done) {
      const res = await logSet(workoutId, {
        exerciseId: opt.exerciseId,
        equipmentId: opt.equipmentId,
        setIndex: ri,
        weight: opt.load === "bodyweight" ? null : r.weight,
        reps: r.reps,
        isWarmup: r.warmup,
      });
      if ("id" in res) updateRow(ri, { id: res.id, done: true, busy: false });
      else {
        updateRow(ri, { busy: false });
        setError(t.workout.errors.generic);
      }
    } else if (r.id) {
      const res = await deleteSet(workoutId, r.id);
      if ("ok" in res) updateRow(ri, { id: undefined, done: false, busy: false, feedback: null });
      else {
        updateRow(ri, { busy: false });
        setError(t.workout.errors.generic);
      }
    }
  }

  function changeRow(ri: number, patch: { weight?: number | null; reps?: number }) {
    const r = cur.rows[ri];
    const next = { ...r, ...patch };
    updateRow(ri, patch);
    // Rettet efter "udført": gem rettelsen med det samme
    if (r.done && r.id) void updateSet(workoutId, r.id, next.weight, next.reps);
  }

  /** Let / Passende / Tung: gem vurderingen og justér de sæt, der mangler */
  async function giveFeedback(ri: number, fb: Feedback) {
    const r = cur.rows[ri];
    if (!r.id || r.feedback === fb) return;
    setError(null);
    update((s) => {
      const rows = applyFeedback(
        s.rows.map((x, i) => (i === ri ? { ...x, feedback: fb } : x)),
        s.option,
        mode.onboarding,
      );
      return { ...s, rows, targetWeight: r.trial ? (rows.find((x) => !x.warmup && !x.done)?.weight ?? s.targetWeight) : s.targetWeight };
    });
    const res = await setFeedback(workoutId, r.id, fb);
    if ("error" in res) setError(t.workout.errors.generic);
  }

  /** Til toppen, så man straks ser næste øvelse (respekterer "reducer bevægelse") */
  const toTop = () => {
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
  };

  const go = (i: number) => {
    setNotice(null);
    setIndex(i);
    toTop();
  };

  /** "Maskinen er optaget": flyt øvelsen bagerst blandt de øvelser, der mangler, og gå videre */
  function moveLater() {
    const isOpen = (s: ItemState) => s.status === "active" && s.rows.some((r) => !r.done && !r.warmup);
    const othersOpen = state.some((s, i) => i !== index && isOpen(s));
    if (!othersOpen) {
      setNotice(t.workout.occupiedLast);
      toTop();
      return;
    }
    setState((all) => {
      const moved = all[index];
      const rest = all.filter((_, i) => i !== index);
      return [...rest, moved];
    });
    setNotice(t.workout.occupiedMoved(opt.name));
    toTop();
    // Samme indeks viser nu den næste øvelse; var det den sidste, gå til første åbne
    if (index >= state.length - 1) setIndex(state.findIndex((s, i) => i !== index && isOpen(s)));
  }

  function swapTo(o: AltOption) {
    update((s) => {
      // Alternativet får sit eget rep-interval, men beholder antal sæt fra programmet
      const plan = { sets: s.plan.sets, repMin: o.repMin, repMax: o.repMax, repStep: repStepFor(o.measure) };
      const keep = mode.onboarding ? { ...plan, sets: s.plan.sets, repMin: o.measure === "seconds" ? o.repMin : s.plan.repMin, repMax: o.measure === "seconds" ? o.repMax : s.plan.repMax } : plan;
      return initItem({ key: s.key, originalExerciseId: s.originalExerciseId, plan: keep, option: o, initiallySkipped: false }, o, [], warmupEnabled, now, mode);
    });
  }

  async function confirmPain() {
    setSheet(null);
    const res = await logSet(workoutId, {
      exerciseId: opt.exerciseId,
      equipmentId: opt.equipmentId,
      setIndex: 99,
      weight: null,
      reps: 0,
      isWarmup: false,
      pain: true,
    });
    if ("error" in res) return setError(t.workout.errors.generic);
    update((s) => ({ ...s, status: "stopped" }));
    if (index < state.length - 1) setIndex(index + 1);
  }

  function finish() {
    if (!window.confirm(t.workout.finishConfirm)) return;
    startFinish(async () => {
      const res = await finishWorkout(
        workoutId,
        state
          .filter((s) => s.status !== "skipped")
          .map((s) => ({
            programExerciseId: s.key,
            exerciseId: s.option.exerciseId,
            equipmentId: s.option.equipmentId,
            // Ny vægt fundet med prøvesættet: den vægt, arbejdssættene faktisk blev lavet med
            targetWeight: s.prescription.needsStartWeight ? (s.rows.find((r) => !r.warmup && r.done)?.weight ?? s.targetWeight) : s.targetWeight,
            progressionDidNotWork: holds.has(s.key),
          })),
      );
      if ("error" in res) return setError(t.workout.errors.generic);
      try {
        localStorage.removeItem(`lwn-hold-${workoutId}`);
      } catch {
        /* ignorér */
      }
      router.refresh();
    });
  }

  const hold = holds.has(cur.key);
  const anyLogged = logged.length > 0 || state.some((x) => x.rows.some((r) => r.done));
  const p = cur.prescription;
  const showWeight = opt.load !== "bodyweight";
  const timed = opt.measure === "seconds";
  const repStep = repStepFor(opt.measure);
  const kind = valueKind(opt.load, opt.measure);
  // 0 kg = kropsvægt (fx rygstræk uden ekstra vægt)
  const kgText = (w: number) => (w === 0 ? t.workout.bodyweight : `${fmtKg(t.intl, w)} kg`);
  const fmtValue = (v: number | null) => (v == null ? "–" : kind === "kg" ? kgText(v) : t.opstart.value[kind](fmtKg(t.intl, v)));
  const nextOpen = cur.rows.find((r) => !r.done && (!r.warmup || r.trial));

  return (
    <main className="space-y-4">
      {/* -------------------------------------------------------------- Oversigt */}
      <header>
        <p className="text-sm font-semibold uppercase tracking-widest text-muted">{title}</p>
        <nav aria-label={t.workout.exercisesNav} className="-my-2 mt-1 flex gap-1.5">
          {state.map((s, i) => {
            const allDone = s.rows.filter((r) => !r.warmup).every((r) => r.done);
            return (
              <button
                key={s.key}
                type="button"
                onClick={() => go(i)}
                aria-label={`${i + 1}. ${s.option.name}`}
                aria-current={i === index ? "step" : undefined}
                className="flex min-h-11 flex-1 items-center"
              >
                {/* Tynd streg, men hele 44 px høje felt kan trykkes */}
                <span
                  aria-hidden
                  className={`block h-2.5 w-full rounded-full ${
                    i === index ? "bg-foreground" : s.status !== "active" ? "bg-border" : allDone ? "bg-accent" : "bg-border/70 ring-1 ring-border"
                  }`}
                />
              </button>
            );
          })}
        </nav>
        <p className="text-sm text-muted">{t.workout.exerciseOf(index + 1, state.length)}</p>
      </header>

      {mode.comeback && (
        <p role="status" className="rounded-2xl border border-accent/50 bg-accent/10 p-4 text-sm">
          <strong>{mode.comeback.level === 2 ? t.more.comeback2 : t.more.comeback1}</strong>{" "}
          {t.more.comebackNote(Math.round((1 - mode.comeback.factor) * 100))}
        </p>
      )}
      {short && !short.active && !anyLogged && (
        <div className={`space-y-2 rounded-2xl border p-4 ${short.suggested ? "border-accent bg-accent/10" : "border-border bg-surface"}`}>
          {short.suggested && <p className="text-sm font-semibold">{t.more.shortSuggested}</p>}
          <Button variant={short.suggested ? "primary" : "secondary"} onClick={() => toggleShort(true)} disabled={shortBusy}>
            <Timer aria-hidden size={20} />
            {t.more.shortButton}
          </Button>
          <p className="text-sm text-muted">{t.more.shortText}</p>
        </div>
      )}
      {short?.active && (
        <div className="space-y-1 rounded-2xl border border-accent/50 bg-accent/10 p-4">
          <p className="text-sm font-semibold">{t.more.shortActive}</p>
          {!anyLogged && (
            <button type="button" onClick={() => toggleShort(false)} disabled={shortBusy} className="min-h-11 text-sm font-semibold underline underline-offset-2">
              {t.more.shortUndo}
            </button>
          )}
        </div>
      )}
      {banner && (
        <p className="rounded-2xl border border-accent/50 bg-accent/10 p-4 text-sm">
          <strong>{banner.title}</strong> {banner.text}
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-2xl border border-accent/50 bg-accent/15 p-4 text-sm">
          {notice}
        </p>
      )}

      {/* -------------------------------------------------------------- Øvelse */}
      <Card className="space-y-4">
        <div className="flex items-start gap-4">
          <div className="min-w-0 flex-1">
            <h1 className="text-3xl font-black leading-tight tracking-tight">{opt.name}</h1>
            <p className="mt-1 text-sm text-muted">
              {opt.primaryMuscles.map((m) => muscleName(t, m)).join(", ")} ·{" "}
              <Link href={`/katalog/${opt.machineTypeSlug}`} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-2">
                {t.workout.instructions}
              </Link>
            </p>
          </div>
          {opt.photoUrl && (
            <a href={opt.photoUrl} target="_blank" rel="noopener noreferrer" className="shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element -- signeret URL, udløber efter 1 time */}
              <img src={opt.photoUrl} alt={t.workout.machinePhoto} className="size-24 rounded-xl bg-background object-cover" />
            </a>
          )}
        </div>
        <ExerciseIllustration slug={opt.slug} className="mx-auto max-w-60" />

        {cur.status === "stopped" ? (
          <p role="status" className="rounded-2xl border border-danger/40 bg-danger/10 p-4 text-sm">
            {t.workout.stopped}. {t.workout.painText}
          </p>
        ) : cur.status === "skipped" ? (
          <p className="text-base text-muted">{t.workout.skipped}</p>
        ) : (
          <>
            <div className="rounded-2xl bg-background p-4">
              <p className="text-sm font-semibold uppercase tracking-widest text-muted">{t.workout.target}</p>
              {mode.onboarding ? (
                <p className="mt-1 text-2xl font-black tracking-tight">
                  {cur.plan.sets} × {timed ? `${nextOpen?.reps ?? cur.plan.repMin} ${t.workout.seconds}` : `${cur.plan.repMin}–${cur.plan.repMax}`}
                  {showWeight && nextOpen?.weight != null && ` · ${kgText(nextOpen.weight)}`}
                  {!showWeight && ` · ${t.workout.bodyweight}`}
                </p>
              ) : (
                <p className="mt-1 text-2xl font-black tracking-tight">
                  {cur.plan.sets} × {p.reps}
                  {timed && ` ${t.workout.seconds}`}
                  {showWeight && cur.targetWeight != null && ` · ${kgText(cur.targetWeight)}`}
                  {!showWeight && ` · ${t.workout.bodyweight}`}
                </p>
              )}
              {mode.onboarding && <p className="mt-1 text-sm text-muted">{t.opstart.passendeHint}</p>}
              {p.fromHold && <p className="mt-1 text-sm text-muted">{t.workout.holdNote}</p>}
            </div>

            {/* Sæt */}
            {cur.started && (
              <ol className="space-y-2">
                {cur.rows.map((r, ri) => {
                  const label = r.trial ? t.opstart.trialSet : r.warmup ? t.workout.warmup : t.workout.set(setNumberOf(ri));
                  const lastWork = !mode.onboarding && !r.warmup && ri === lastWorkIndex(cur.rows);
                  const ask = asksFeedback(r, mode.onboarding) || lastWork;
                  const following = cur.rows.slice(ri + 1).find((x) => !x.done && (!x.warmup || x.trial));
                  return (
                    <li key={ri} className={`rounded-2xl border p-2 ${r.done ? "border-accent/50 bg-accent/10" : "border-border"}`}>
                      <div className="mb-2 flex items-center gap-2 pl-1">
                        <span className="flex-1 text-sm font-semibold text-muted">{label}</span>
                        {timed && !r.done && <HoldTimer key={`${cur.key}-${ri}-${r.reps}`} seconds={r.reps} />}
                        <button
                          type="button"
                          onClick={() => void toggleRow(ri)}
                          disabled={r.busy}
                          aria-pressed={r.done}
                          aria-label={r.done ? `${t.workout.undo}: ${label}` : `${t.workout.done}: ${label}`}
                          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border transition-colors motion-reduce:transition-none ${
                            r.done ? "border-accent bg-accent text-accent-foreground" : "border-border"
                          } disabled:opacity-50`}
                        >
                          <Check aria-hidden size={24} strokeWidth={3} />
                        </button>
                      </div>
                      <div className="flex items-center gap-2">
                        {showWeight && (
                          <Stepper
                            label={t.workout.kg}
                            value={fmtKg(t.intl, r.weight)}
                            onMinus={() => changeRow(ri, { weight: stepWeight(r.weight, -1, opt.settings) })}
                            onPlus={() => changeRow(ri, { weight: stepWeight(r.weight, 1, opt.settings) })}
                          />
                        )}
                        <Stepper
                          label={timed ? t.workout.seconds : t.workout.reps}
                          value={String(r.reps)}
                          onMinus={() => changeRow(ri, { reps: Math.max(0, r.reps - repStep) })}
                          onPlus={() => changeRow(ri, { reps: Math.min(timed ? 300 : 100, r.reps + repStep) })}
                        />
                      </div>
                      {r.trial && !r.done && (
                        <p className="mt-2 px-1 text-sm">
                          {t.opstart.trialHint}
                          {opt.load === "assisted" && ` ${t.workout.assistedHint}`}
                        </p>
                      )}
                      {ask && r.done && r.id && (
                        <FeedbackButtons
                          value={r.feedback ?? null}
                          onPick={(fb) => void giveFeedback(ri, fb)}
                          hint={r.trial || lastWork ? t.opstart.passendeHint : null}
                          next={r.feedback && following ? t.opstart.nextSet(fmtValue(rowValue(following, kind))) : null}
                        />
                      )}
                    </li>
                  );
                })}
              </ol>
            )}

            {/* Handlinger */}
            <div className="grid grid-cols-2 gap-2">
              <SmallButton onClick={() => setSheet({ kind: "alt" })}>{t.workout.findAlternative}</SmallButton>
              <SmallButton onClick={moveLater}>{t.workout.occupied}</SmallButton>
              <SmallButton onClick={() => setSheet({ kind: "pain" })} danger>
                {t.workout.pain}
              </SmallButton>
              {!mode.onboarding && (
                <SmallButton onClick={() => toggleHold(cur.key)} pressed={hold}>
                  {t.workout.progressionDidNotWork}
                </SmallButton>
              )}
            </div>
            {hold && (
              <p role="status" className="flex items-center gap-1.5 text-sm text-muted">
                <Check aria-hidden size={16} strokeWidth={3} className="shrink-0" />
                {t.workout.progressionDidNotWorkOn}
              </p>
            )}
          </>
        )}
      </Card>

      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}

      {/* -------------------------------------------------------------- Navigation */}
      <div className="grid grid-cols-2 gap-3">
        <Button variant="secondary" onClick={() => go(Math.max(0, index - 1))} disabled={index === 0}>
          {t.workout.prev}
        </Button>
        {index < state.length - 1 ? (
          <Button variant="dark" onClick={() => go(index + 1)}>
            {t.workout.nextExercise}
          </Button>
        ) : (
          <Button onClick={finish} disabled={finishing}>
            {finishing ? t.workout.finishing : t.workout.finish}
          </Button>
        )}
      </div>
      {index < state.length - 1 && (
        <button type="button" onClick={finish} disabled={finishing} className="min-h-12 w-full text-sm font-semibold text-muted underline underline-offset-2">
          {finishing ? t.workout.finishing : t.workout.finish}
        </button>
      )}

      {/* -------------------------------------------------------------- Ark */}
      {sheet?.kind === "pain" && (
        <Sheet title={t.workout.painTitle} onClose={() => setSheet(null)}>
          <p className="text-base leading-relaxed">{t.workout.painText}</p>
          <Button variant="dark" onClick={() => void confirmPain()}>
            {t.workout.painConfirm}
          </Button>
          <Button variant="secondary" onClick={() => setSheet(null)}>
            {t.workout.cancel}
          </Button>
        </Sheet>
      )}
      {sheet?.kind === "alt" && (
        <AlternativesSheet
          current={opt}
          pool={pool.filter((o) => !state.some((s, i) => i !== index && s.option.exerciseId === o.exerciseId))}
          onClose={() => setSheet(null)}
          onPick={async (o, reason, remember) => {
            setSheet(null);
            if (remember) await savePreference({ originalExerciseId: cur.originalExerciseId, replacementExerciseId: o.exerciseId, excluded: false, reason });
            swapTo(o);
          }}
          onSkip={async (reason, remember) => {
            setSheet(null);
            if (remember) await savePreference({ originalExerciseId: cur.originalExerciseId, replacementExerciseId: null, excluded: true, reason });
            update((s) => ({ ...s, status: "skipped" }));
            if (index < state.length - 1) setIndex(index + 1);
          }}
        />
      )}
    </main>
  );
}

/**
 * Nedtælling til tidsbaserede sæt (fx planke). Bipper og vibrerer, når tiden er gået,
 * så man ikke skal kigge på telefonen undervejs. Sættet markeres stadig selv som udført.
 * Mens den kører, fylder den hele skærmen med store tal, så den kan ses fra gulvet.
 */
function HoldTimer({ seconds }: { seconds: number }) {
  const t = useT();
  const [left, setLeft] = useState<number | null>(null);
  const [showDone, setShowDone] = useState(false);
  const audio = useRef<AudioContext | null>(null);

  // Hold skærmen tændt, mens nedtællingen kører
  const running = left != null && left > 0;
  useEffect(() => {
    if (!running) return;
    let lock: { release: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request: (type: "screen") => Promise<{ release: () => Promise<void> }> } };
    nav.wakeLock?.request("screen").then((l) => (lock = l)).catch(() => {});
    return () => void lock?.release().catch(() => {});
  }, [running]);

  // "Tiden er gået" bliver stående et øjeblik og lukker så selv
  useEffect(() => {
    if (!showDone) return;
    const id = setTimeout(() => setShowDone(false), 5000);
    return () => clearTimeout(id);
  }, [showDone]);

  useEffect(() => {
    if (left == null || left <= 0) return;
    const id = setTimeout(() => setLeft((l) => (l == null ? null : l - 1)), 1000);
    return () => clearTimeout(id);
  }, [left]);

  useEffect(() => {
    if (left !== 0) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- viser færdig-skærmen, når tiden rammer 0
    setShowDone(true);
    try {
      navigator.vibrate?.([300, 150, 300]);
      const ctx = audio.current;
      if (ctx) {
        for (const at of [0, 0.35]) {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.frequency.value = 880;
          gain.gain.setValueAtTime(0.25, ctx.currentTime + at);
          gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + at + 0.3);
          osc.connect(gain).connect(ctx.destination);
          osc.start(ctx.currentTime + at);
          osc.stop(ctx.currentTime + at + 0.3);
        }
      }
    } catch {
      // Lyd/vibration er en bonus – nedtællingen virker uden
    }
  }, [left]);

  useEffect(() => () => void audio.current?.close().catch(() => {}), []);

  function toggle() {
    if (left != null && left > 0) return setLeft(null);
    try {
      // Lyd skal låses op ved et tryk (især på iPhone)
      audio.current ??= new AudioContext();
      void audio.current.resume();
    } catch {
      audio.current = null;
    }
    setShowDone(false);
    setLeft(seconds);
  }

  const overlay =
    (running || showDone) && typeof document !== "undefined"
      ? createPortal(
          <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 bg-hero px-6 pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] text-white">
            {running ? (
              <>
                <svg viewBox="0 0 100 100" className="w-[min(78vw,60vh)]" aria-hidden>
                  <circle cx="50" cy="50" r="45" fill="none" stroke="currentColor" strokeOpacity="0.15" strokeWidth="6" />
                  <circle
                    cx="50"
                    cy="50"
                    r="45"
                    fill="none"
                    stroke="var(--color-accent)"
                    strokeWidth="6"
                    strokeLinecap="round"
                    pathLength={100}
                    strokeDasharray={`${(left / seconds) * 100} 100`}
                    transform="rotate(-90 50 50)"
                    className="transition-[stroke-dasharray] duration-1000 ease-linear motion-reduce:transition-none"
                  />
                  <text x="50" y="50" textAnchor="middle" dominantBaseline="central" fill="currentColor" fontSize="34" fontWeight="800" className="font-heading tabular-nums">
                    {left}
                  </text>
                </svg>
                <button type="button" onClick={() => setLeft(null)} className="flex min-h-14 items-center gap-2 rounded-2xl border border-white/30 px-8 text-lg font-bold">
                  <Square aria-hidden size={18} fill="currentColor" />
                  {t.workout.holdStop}
                </button>
              </>
            ) : (
              <>
                <span className="flex size-32 items-center justify-center rounded-full bg-accent text-accent-foreground">
                  <Check aria-hidden size={72} strokeWidth={3} />
                </span>
                <p className="max-w-xs text-center text-2xl font-bold leading-snug">{t.workout.holdDone}</p>
                <button type="button" onClick={() => setShowDone(false)} className="min-h-14 rounded-2xl bg-accent px-10 text-lg font-bold text-accent-foreground">
                  {t.workout.holdClose}
                </button>
              </>
            )}
          </div>,
          document.body,
        )
      : null;

  return (
    <>
      {overlay}
      <button
        type="button"
        onClick={toggle}
        disabled={seconds <= 0}
        aria-label={running ? t.workout.holdStop : t.workout.holdStart}
        className={`flex h-12 min-w-12 shrink-0 items-center justify-center gap-1 rounded-xl px-2 text-base font-bold tabular-nums ${
          running ? "bg-accent text-accent-foreground" : left === 0 ? "border border-accent text-accent-text" : "border border-border"
        } disabled:opacity-50`}
      >
        {running ? (
          <>
            <Square aria-hidden size={14} fill="currentColor" />
            {left}
          </>
        ) : (
          <Timer aria-hidden size={22} />
        )}
      </button>
      <span role="status" aria-live="polite" className="sr-only">
        {running && left % 10 === 0 ? t.workout.holdRemaining(left) : left === 0 ? t.workout.holdDone : ""}
      </span>
    </>
  );
}

function Stepper({ label, value, onMinus, onPlus }: { label: string; value: string; onMinus: () => void; onPlus: () => void }) {
  return (
    <div className="flex min-w-0 flex-1 items-center">
      <button type="button" onClick={onMinus} aria-label={`${label} minus`} className="flex h-12 w-11 shrink-0 items-center justify-center rounded-l-xl bg-background">
        <Minus aria-hidden size={18} />
      </button>
      <span className="flex h-12 min-w-0 flex-1 flex-col items-center justify-center bg-background leading-none">
        <span className="text-lg font-bold tabular-nums">{value}</span>
        <span className="text-xs font-semibold uppercase text-muted">{label}</span>
      </span>
      <button type="button" onClick={onPlus} aria-label={`${label} plus`} className="flex h-12 w-11 shrink-0 items-center justify-center rounded-r-xl bg-background">
        <Plus aria-hidden size={18} />
      </button>
    </div>
  );
}

function SmallButton({
  children,
  onClick,
  danger,
  pressed,
}: {
  children: React.ReactNode;
  onClick: () => void;
  danger?: boolean;
  pressed?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={pressed}
      className={`min-h-12 rounded-xl border px-3 text-sm font-semibold ${
        danger ? "border-danger/50 text-danger" : pressed ? "border-accent bg-accent/15" : "border-border"
      }`}
    >
      {children}
    </button>
  );
}

/** "Hvordan føltes det?" – Let / Passende / Tung */
function FeedbackButtons({ value, onPick, hint, next }: { value: Feedback | null; onPick: (fb: Feedback) => void; hint: string | null; next: string | null }) {
  const t = useT();
  return (
    <div className="mt-3 space-y-2 px-1">
      <p className="text-sm font-semibold">{t.opstart.feltQuestion}</p>
      <div role="group" aria-label={t.opstart.feltQuestion} className="grid grid-cols-3 gap-2">
        {(["let", "passende", "tung"] as const).map((fb) => (
          <button
            key={fb}
            type="button"
            onClick={() => onPick(fb)}
            aria-pressed={value === fb}
            className={`min-h-12 rounded-xl border text-base font-semibold transition-colors motion-reduce:transition-none ${
              value === fb ? "border-accent bg-accent text-accent-foreground" : "border-border bg-surface"
            }`}
          >
            {t.opstart.feedback[fb]}
          </button>
        ))}
      </div>
      {hint && !value && <p className="text-sm text-muted">{hint}</p>}
      {next && (
        <p role="status" className="text-sm text-muted">
          {next}
        </p>
      )}
    </div>
  );
}

function Sheet({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/50 sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="max-h-[85vh] w-full max-w-md space-y-4 overflow-y-auto rounded-t-3xl bg-surface p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-2xl font-black tracking-tight">{title}</h2>
        {children}
      </div>
    </div>
  );
}

function AlternativesSheet({
  current,
  pool,
  onClose,
  onPick,
  onSkip,
}: {
  current: AltOption;
  pool: AltOption[];
  onClose: () => void;
  onPick: (o: AltOption, reason: string, remember: boolean) => void;
  onSkip: (reason: string, remember: boolean) => void;
}) {
  const t = useT();
  const reason = "dislike";
  const [remember, setRemember] = useState(true);
  const [i, setI] = useState(0);

  // Bedste forslag først: samme bevægelse, ellers samme muskler. Begyndervenlige maskiner før frie vægte.
  const shared = (o: AltOption) => o.primaryMuscles.filter((m) => current.primaryMuscles.includes(m)).length;
  const options = pool
    .filter((o) => o.exerciseId !== current.exerciseId)
    .map((o) => ({
      o,
      score:
        (o.movementPattern === current.movementPattern ? 0 : shared(o) > 0 ? 10 : 99) -
        Math.min(shared(o), 3) +
        (o.beginnerFriendly ? 0 : 4) +
        (o.isFreeWeight ? 12 : 0),
    }))
    .filter((x) => x.score < 90)
    .sort((a, b) => a.score - b.score || a.o.name.localeCompare(b.o.name, "da"))
    .slice(0, 6)
    .map((x) => x.o);
  const o = options[i % Math.max(1, options.length)];

  return (
    <Sheet title={t.workout.alternativesTitle} onClose={onClose}>
      {!o ? (
        <p className="text-base text-muted">{t.workout.noAlternatives}</p>
      ) : (
        <>
          <p className="text-sm text-muted">{t.workout.suggestionIntro(current.name)}</p>
          <div className="space-y-2 rounded-2xl border border-border p-4">
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-xl font-bold">{o.name}</p>
                <p className="text-sm text-muted">{o.primaryMuscles.map((m) => muscleName(t, m)).join(", ")}</p>
              </div>
              {o.photoUrl && (
                // eslint-disable-next-line @next/next/no-img-element -- signeret URL, udløber efter 1 time
                <img src={o.photoUrl} alt={t.workout.machinePhoto} className="size-16 shrink-0 rounded-xl bg-background object-cover" />
              )}
            </div>
            <ExerciseIllustration slug={o.slug} className="mx-auto max-w-60" />
          </div>
          <Button onClick={() => onPick(o, reason, remember)}>{t.workout.useThis}</Button>
          {options.length > 1 && (
            <Button variant="secondary" onClick={() => setI(i + 1)}>
              {t.workout.otherSuggestion((i % options.length) + 1, options.length)}
            </Button>
          )}
          <label className="flex min-h-11 cursor-pointer items-center gap-3">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="h-5 w-5 accent-[var(--accent)]" />
            <span className="text-sm font-semibold">{t.workout.remember}</span>
          </label>
        </>
      )}
      <Button variant="secondary" onClick={onClose}>
        {t.workout.cancel}
      </Button>
      <button
        type="button"
        onClick={() => onSkip(reason, remember)}
        className="min-h-11 w-full text-sm font-semibold text-muted underline underline-offset-2"
      >
        {t.workout.skipExercise}
      </button>
    </Sheet>
  );
}
