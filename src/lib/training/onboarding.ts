/**
 * Opstartsfasen (spec "Opstart, perioder og hellere noget end intet", afsnit 3).
 *
 * - 6 besøg som standard; op til 8, hvis en kategori (skub/træk/ben/core) mangler en bekræftet startvægt
 * - Hvert besøg: 4–5 maskiner – én pr. kategori + én ekstra
 *   Prioritet: uprøvet maskine > maskine med foreløbig startvægt > andre, som ikke blev brugt sidst
 *   Lige stillinger afgøres tilfældigt. Besøg 1 kun begyndervenlige. Fra besøg 2 mindst én gentagelse.
 * - Let/Passende/Tung efter hvert sæt: Let = ét trin op, Passende = samme, Tung = ét trin ned
 *   (tidsbaserede øvelser ±10 sek.)
 * - Estimat = sidste vægt vurderet "Passende" (foreløbig). "Passende" igen ved et senere besøg
 *   inden for ±1 trin → bekræftet. Ingen "Passende": sidste "Let" gemmes som foreløbig.
 *
 * Modulet er rent (ingen database), så alle regler kan testes.
 */
import { validWeights, type WeightSettings } from "@/lib/equipment/weights";
import { effectiveSettings, stepWeight, type LoadType } from "./progression";

export const ONBOARDING = {
  defaultVisits: 6,
  maxVisits: 8,
  minMachines: 4,
  maxMachines: 5,
  sets: 3,
  repMin: 12,
  repMax: 15,
  secondsStep: 10,
  repsStep: 2,
} as const;

export const CATEGORIES = ["ben", "skub", "traek", "core"] as const;
export type Category = (typeof CATEGORIES)[number];
export type Feedback = "let" | "passende" | "tung";
export type Confidence = "foreloebig" | "bekraeftet";

/** Hvad værdien i et opstartssæt betyder: kilo, sekunder eller gentagelser (kropsvægt) */
export type ValueKind = "kg" | "seconds" | "reps";

export const valueKind = (load: LoadType, measure: string | null | undefined): ValueKind =>
  measure === "seconds" ? "seconds" : load === "bodyweight" ? "reps" : "kg";

export type Candidate = {
  exerciseId: string;
  equipmentId: string;
  category: Category;
  beginnerFriendly: boolean;
  isFreeWeight: boolean;
  /** Kropsvægt (fx glute bridge, planke på måtte) */
  bodyweight?: boolean;
  /**
   * Hvor nemt er det at gå til? 0 = maskine man sidder i (mave: også måtte), 1 = kropsvægt eller
   * stående maskine, 2 = kabel, Smith-maskine og frie vægte. De nemmeste kommer først i opstarten.
   */
  ease?: 0 | 1 | 2;
};

export type StartWeight = { value: number; confidence: Confidence };

export type PlanInput = {
  candidates: Candidate[];
  /** 1-baseret nummer på det besøg, der planlægges */
  visit: number;
  /** Startvægte pr. `${exerciseId}|${equipmentId}` – findes der en, er øvelsen prøvet */
  startWeights: Record<string, StartWeight>;
  /** Øvelser fra sidste besøg */
  lastVisit: string[];
  random?: () => number;
};

export type PlannedItem = { exerciseId: string; equipmentId: string; category: Category };

const keyOf = (c: { exerciseId: string; equipmentId: string }) => `${c.exerciseId}|${c.equipmentId}`;

/** Planlæg ét opstartsbesøg */
export function planVisit(input: PlanInput): PlannedItem[] {
  const rnd = input.random ?? Math.random;
  const last = new Set(input.lastVisit);

  // Maskiner først: frie vægte kun hvor en kategori ellers ikke kan dækkes.
  // Begyndervenlige først: besøg 1 kun dem; senere kun andre, hvis kategorien ellers mangler.
  let pool = input.candidates.filter((c) => c.beginnerFriendly);
  if (input.visit > 1) {
    for (const cat of CATEGORIES)
      if (!pool.some((c) => c.category === cat)) pool = [...pool, ...input.candidates.filter((c) => c.category === cat)];
  }
  // Besøg 1: kun maskiner man sidder i (mave: også måtte), hvor kategorien har dem – en blid start
  if (input.visit === 1) {
    pool = CATEGORIES.flatMap((cat) => {
      const inCat = pool.filter((c) => c.category === cat);
      const easy = inCat.filter((c) => (c.ease ?? 1) === 0);
      return easy.length ? easy : inCat;
    });
  }
  const machines = pool.filter((c) => !c.isFreeWeight);
  for (const cat of CATEGORIES)
    if (!machines.some((c) => c.category === cat)) machines.push(...pool.filter((c) => c.category === cat && c.isFreeWeight));
  pool = machines;

  const priority = (c: Candidate) => {
    const sw = input.startWeights[keyOf(c)];
    if (!sw) return 0; // uprøvet
    if (sw.confidence === "foreloebig") return 1;
    return last.has(c.exerciseId) ? 3 : 2;
  };
  // Fast tilfældig værdi pr. kandidat, så sorteringen er stabil
  const ranked = pool
    .map((c) => ({ c, p: priority(c), m: c.ease ?? 1, r: rnd() }))
    .sort((a, b) => a.p - b.p || a.m - b.m || a.r - b.r)
    .map((x) => x.c);

  const chosen: Candidate[] = [];
  const usedEquipment = new Set<string>();
  const usedExercise = new Set<string>();
  const take = (c: Candidate) => {
    chosen.push(c);
    usedEquipment.add(c.equipmentId);
    usedExercise.add(c.exerciseId);
  };
  const free = (c: Candidate) => !usedEquipment.has(c.equipmentId) && !usedExercise.has(c.exerciseId);

  const categories = CATEGORIES.filter((cat) => ranked.some((c) => c.category === cat));
  for (const cat of categories) {
    const c = ranked.find((x) => x.category === cat && free(x));
    if (c) take(c);
  }
  const target = Math.min(ONBOARDING.maxMachines, Math.max(ONBOARDING.minMachines, categories.length + 1));
  for (const c of ranked) {
    if (chosen.length >= target) break;
    if (free(c)) take(c);
  }

  // Fra besøg 2: mindst én gentagelse (helst en med foreløbig startvægt)
  const tried = (c: Candidate) => !!input.startWeights[keyOf(c)];
  if (input.visit > 1 && chosen.length > 0 && !chosen.some(tried)) {
    const repeat = ranked.filter((c) => tried(c) && !usedExercise.has(c.exerciseId)).sort((a, b) => priority(a) - priority(b))[0];
    if (repeat) {
      // Samme maskine i planen → erstat den. Ellers den ekstra (sidst valgte), og er der ingen
      // ekstra, en i samme kategori, så alle kategorier stadig dækkes.
      let i = chosen.findIndex((c) => c.equipmentId === repeat.equipmentId);
      if (i === -1 && chosen.length > categories.length) i = chosen.length - 1;
      if (i === -1) i = chosen.findIndex((c) => c.category === repeat.category);
      if (i === -1) i = chosen.length - 1;
      chosen[i] = repeat;
    }
  }

  const order = (c: Candidate) => CATEGORIES.indexOf(c.category);
  return chosen
    .map((c, i) => ({ c, i }))
    .sort((a, b) => order(a.c) - order(b.c) || a.i - b.i)
    .map(({ c }) => ({ exerciseId: c.exerciseId, equipmentId: c.equipmentId, category: c.category }));
}

/** Gyldige vægte med fallback-trin, så der altid er noget at vælge */
const weightsFor = (s: WeightSettings | null) => validWeights(effectiveSettings(s));

/** Første sæt: meget let – laveste trin over minimum (assisteret: meget hjælp) – eller sidste estimat */
export function firstValue(kind: ValueKind, load: LoadType, settings: WeightSettings | null, estimate: number | null, defaultReps: number): number | null {
  if (estimate != null) return estimate;
  if (kind === "seconds" || kind === "reps") return defaultReps;
  const list = weightsFor(settings);
  if (!list.length) return null;
  if (load === "assisted") {
    // Mest hjælp er lettest: næsthøjeste trin (eller ca. 40 kg uden kendt max)
    if (settings?.max_weight_kg != null) return list[Math.max(0, list.length - 2)];
    return list.find((w) => w >= 40) ?? list[list.length - 1];
  }
  // 0 kg = kropsvægt (fx rygstræk): start uden ekstra vægt
  if (list[0] === 0) return 0;
  return list[Math.min(1, list.length - 1)];
}

/** Næste sæt ud fra vurderingen: Let = ét trin tungere, Passende = samme, Tung = ét trin lettere */
export function nextValue(value: number | null, feedback: Feedback, kind: ValueKind, load: LoadType, settings: WeightSettings | null): number | null {
  if (value == null || feedback === "passende") return value;
  const harder = feedback === "let";
  if (kind === "seconds") return Math.max(10, Math.min(300, value + (harder ? 1 : -1) * ONBOARDING.secondsStep));
  if (kind === "reps") return Math.max(4, Math.min(30, value + (harder ? 1 : -1) * ONBOARDING.repsStep));
  // Assisteret: tungere = mindre hjælp = lavere vægt
  const dir: 1 | -1 = (harder ? 1 : -1) * (load === "assisted" ? -1 : 1) === 1 ? 1 : -1;
  return stepWeight(value, dir, settings);
}

/** Er to værdier inden for ét trin af hinanden? */
export function withinOneStep(a: number, b: number, kind: ValueKind, settings: WeightSettings | null): boolean {
  if (kind === "seconds") return Math.abs(a - b) <= ONBOARDING.secondsStep;
  if (kind === "reps") return Math.abs(a - b) <= ONBOARDING.repsStep;
  if (Math.abs(a - b) < 1e-9) return true;
  return stepWeight(a, 1, settings) === b || stepWeight(a, -1, settings) === b;
}

export type RatedSet = { value: number | null; feedback: Feedback | null };

/**
 * Estimat fra ét besøgs sæt (i rækkefølge): sidste "Passende"; ellers sidste "Let".
 * Kun "Tung": ét trin under den letteste tunge vægt.
 */
export function estimateFromSets(sets: RatedSet[], kind: ValueKind, load: LoadType, settings: WeightSettings | null): { value: number; passende: boolean } | null {
  const rated = sets.filter((s): s is { value: number; feedback: Feedback } => s.value != null && s.feedback != null);
  const pass = rated.filter((s) => s.feedback === "passende").at(-1);
  if (pass) return { value: pass.value, passende: true };
  const easy = rated.filter((s) => s.feedback === "let").at(-1);
  if (easy) return { value: easy.value, passende: false };
  const heavy = rated.filter((s) => s.feedback === "tung");
  if (!heavy.length) return null;
  const lightest = kind === "kg" && load === "assisted" ? Math.max(...heavy.map((s) => s.value)) : Math.min(...heavy.map((s) => s.value));
  const v = nextValue(lightest, "tung", kind, load, settings);
  return v == null ? null : { value: v, passende: false };
}

/** Saml nyt estimat med det tidligere: "Passende" igen inden for ±1 trin → bekræftet */
export function mergeEstimate(
  prev: StartWeight | null,
  next: { value: number; passende: boolean },
  kind: ValueKind,
  settings: WeightSettings | null,
): StartWeight {
  if (next.passende && prev && withinOneStep(prev.value, next.value, kind, settings)) return { value: next.value, confidence: "bekraeftet" };
  return { value: next.value, confidence: "foreloebig" };
}

export type ProgressAfterVisit = { visitsCompleted: number; maxVisits: number; completed: boolean };

/**
 * Efter et besøg: færdig efter 6, hvis alle tilgængelige kategorier har en bekræftet startvægt;
 * ellers forlænges til højst 8 besøg.
 */
export function afterVisit(visitsCompleted: number, maxVisits: number, available: Category[], confirmed: Category[]): ProgressAfterVisit {
  const allConfirmed = available.every((c) => confirmed.includes(c));
  if (visitsCompleted >= ONBOARDING.maxVisits || (visitsCompleted >= ONBOARDING.defaultVisits && allConfirmed))
    return { visitsCompleted, maxVisits: Math.max(Math.min(maxVisits, ONBOARDING.maxVisits), visitsCompleted), completed: true };
  if (visitsCompleted >= ONBOARDING.defaultVisits) return { visitsCompleted, maxVisits: ONBOARDING.maxVisits, completed: false };
  return { visitsCompleted, maxVisits, completed: false };
}
