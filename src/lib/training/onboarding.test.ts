import { describe, expect, it } from "vitest";
import {
  afterVisit,
  estimateFromSets,
  firstValue,
  mergeEstimate,
  nextValue,
  planVisit,
  valueKind,
  withinOneStep,
  type Candidate,
  type Category,
  type StartWeight,
} from "./onboarding";

const stack = { weight_step_kg: 5, extra_plate_kg: null, min_weight_kg: 5, max_weight_kg: 100 };

/** Enkel, deterministisk "tilfældighed" */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2 ** 31;
    return s / 2 ** 31;
  };
}

const cand = (id: string, category: Category, extra: Partial<Candidate> = {}): Candidate => ({
  exerciseId: id,
  equipmentId: `eq-${id}`,
  category,
  beginnerFriendly: true,
  isFreeWeight: false,
  ...extra,
});

const gym: Candidate[] = [
  cand("legpress", "ben", { ease: 0 }),
  cand("legext", "ben", { ease: 0 }),
  cand("legcurl", "ben", { ease: 0 }),
  cand("chest", "skub", { ease: 0 }),
  cand("shoulder", "skub", { ease: 0 }),
  cand("row", "traek", { ease: 0 }),
  cand("lat", "traek", { ease: 0 }),
  cand("crunch", "core", { ease: 0 }),
  cand("plank", "core", { ease: 0 }),
  cand("smith_squat", "ben", { ease: 2 }),
  cand("cable_fly", "skub", { ease: 2 }),
  cand("cable_row", "traek", { ease: 2 }),
  cand("abroller", "core", { beginnerFriendly: false }),
  cand("db_press", "skub", { isFreeWeight: true }),
];

describe("planVisit", () => {
  it("besøg 1: én pr. kategori + én ekstra, kun begyndervenlige maskiner", () => {
    for (let seed = 1; seed < 30; seed++) {
      const plan = planVisit({ candidates: gym, visit: 1, startWeights: {}, lastVisit: [], random: seeded(seed) });
      expect(plan).toHaveLength(5);
      expect(new Set(plan.map((p) => p.category))).toEqual(new Set(["ben", "skub", "traek", "core"]));
      expect(plan.some((p) => p.exerciseId === "abroller" || p.exerciseId === "db_press")).toBe(false);
      expect(new Set(plan.map((p) => p.equipmentId)).size).toBe(plan.length);
    }
  });

  it("sorterer efter kategori: ben, skub, træk, core", () => {
    const plan = planVisit({ candidates: gym, visit: 1, startWeights: {}, lastVisit: [], random: seeded(3) });
    const order = plan.map((p) => ["ben", "skub", "traek", "core"].indexOf(p.category));
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it("uprøvede maskiner foretrækkes frem for prøvede", () => {
    const sw: Record<string, StartWeight> = {
      "legpress|eq-legpress": { value: 40, confidence: "bekraeftet" },
      "chest|eq-chest": { value: 20, confidence: "bekraeftet" },
    };
    const plan = planVisit({ candidates: gym, visit: 2, startWeights: sw, lastVisit: ["legpress", "chest"], random: seeded(1) });
    const ben = plan.filter((p) => p.category === "ben").map((p) => p.exerciseId);
    expect(ben[0]).not.toBe("legpress");
    expect(plan.find((p) => p.category === "skub")?.exerciseId).toBe("shoulder");
  });

  it("foreløbig startvægt prioriteres over bekræftet", () => {
    const sw: Record<string, StartWeight> = {
      "row|eq-row": { value: 20, confidence: "foreloebig" },
      "lat|eq-lat": { value: 20, confidence: "bekraeftet" },
      "cable_row|eq-cable_row": { value: 20, confidence: "bekraeftet" },
    };
    for (let seed = 1; seed < 20; seed++) {
      const plan = planVisit({ candidates: gym, visit: 3, startWeights: sw, lastVisit: [], random: seeded(seed) });
      expect(plan.find((p) => p.category === "traek")?.exerciseId).toBe("row");
    }
  });

  it("fra besøg 2: mindst én gentagelse, selv om der er uprøvede", () => {
    const sw: Record<string, StartWeight> = { "legpress|eq-legpress": { value: 40, confidence: "bekraeftet" } };
    for (let seed = 1; seed < 20; seed++) {
      const plan = planVisit({ candidates: gym, visit: 2, startWeights: sw, lastVisit: ["legpress"], random: seeded(seed) });
      expect(plan.some((p) => p.exerciseId === "legpress")).toBe(true);
      expect(new Set(plan.map((p) => p.category))).toEqual(new Set(["ben", "skub", "traek", "core"]));
    }
  });

  it("besøg 1 kræver ingen gentagelse", () => {
    const plan = planVisit({ candidates: gym, visit: 1, startWeights: {}, lastVisit: [], random: seeded(2) });
    expect(plan.length).toBe(5);
  });

  it("undgår sidste besøgs maskiner, når alt er bekræftet", () => {
    const sw: Record<string, StartWeight> = Object.fromEntries(gym.map((c) => [`${c.exerciseId}|${c.equipmentId}`, { value: 10, confidence: "bekraeftet" as const }]));
    const plan = planVisit({ candidates: gym, visit: 5, startWeights: sw, lastVisit: ["legpress", "chest", "row", "crunch"], random: seeded(4) });
    expect(plan.find((p) => p.category === "ben")?.exerciseId).not.toBe("legpress");
    expect(plan.find((p) => p.category === "traek")?.exerciseId).toBe("lat");
  });

  it("kategori uden begyndervenlig maskine: senere besøg må bruge andre", () => {
    const small = [cand("legpress", "ben"), cand("chest", "skub"), cand("row", "traek"), cand("abroller", "core", { beginnerFriendly: false })];
    expect(planVisit({ candidates: small, visit: 1, startWeights: {}, lastVisit: [], random: seeded(1) }).map((p) => p.category)).not.toContain("core");
    expect(planVisit({ candidates: small, visit: 2, startWeights: {}, lastVisit: [], random: seeded(1) }).map((p) => p.category)).toContain("core");
  });

  it("besøg 1: kun maskiner man sidder i – ingen kabel eller Smith-maskine", () => {
    for (let seed = 1; seed < 40; seed++) {
      const plan = planVisit({ candidates: gym, visit: 1, startWeights: {}, lastVisit: [], random: seeded(seed) });
      expect(plan.some((p) => ["smith_squat", "cable_fly", "cable_row"].includes(p.exerciseId))).toBe(false);
    }
  });

  it("kabel og Smith kommer først, når de nemme maskiner er prøvet", () => {
    const plan2 = planVisit({ candidates: gym, visit: 2, startWeights: { "legpress|eq-legpress": { value: 40, confidence: "foreloebig" } }, lastVisit: ["legpress"], random: seeded(5) });
    expect(plan2.some((p) => ["smith_squat", "cable_fly", "cable_row"].includes(p.exerciseId))).toBe(false);
  });

  it("besøg 1 uden siddende maskine i en kategori: tager det, der er", () => {
    const g = [cand("legpress", "ben", { ease: 0 }), cand("cable_fly", "skub", { ease: 2 }), cand("row", "traek", { ease: 0 })];
    expect(planVisit({ candidates: g, visit: 1, startWeights: {}, lastVisit: [], random: seeded(1) }).map((p) => p.exerciseId)).toContain("cable_fly");
  });

  it("ben/skub/træk: maskiner før kropsvægt med samme prioritet", () => {
    const g = [cand("bridge", "ben", { bodyweight: true, ease: 1 }), cand("legpress", "ben", { ease: 0 }), cand("chest", "skub", { ease: 0 }), cand("row", "traek", { ease: 0 }), cand("plank", "core", { bodyweight: true, ease: 0 })];
    for (let seed = 1; seed < 15; seed++) {
      const plan = planVisit({ candidates: g, visit: 1, startWeights: {}, lastVisit: [], random: seeded(seed) });
      expect(plan[0].exerciseId).toBe("legpress");
      expect(plan.map((p) => p.exerciseId)).toContain("plank");
    }
  });

  it("frie vægte kun når en kategori ellers mangler", () => {
    const fw = [cand("legpress", "ben"), cand("db_press", "skub", { isFreeWeight: true }), cand("row", "traek"), cand("lat", "traek")];
    const plan = planVisit({ candidates: fw, visit: 1, startWeights: {}, lastVisit: [], random: seeded(1) });
    expect(plan.map((p) => p.exerciseId)).toContain("db_press");
    expect(plan.length).toBe(4);
  });

  it("få maskiner: tager det der er", () => {
    const plan = planVisit({ candidates: [cand("legpress", "ben"), cand("chest", "skub")], visit: 1, startWeights: {}, lastVisit: [], random: seeded(1) });
    expect(plan).toHaveLength(2);
  });
});

describe("Let / Passende / Tung", () => {
  it("første sæt: laveste trin over minimum, eller tidligere estimat", () => {
    expect(firstValue("kg", "weighted", stack, null, 12)).toBe(10);
    expect(firstValue("kg", "weighted", stack, 35, 12)).toBe(35);
    expect(firstValue("seconds", "bodyweight", null, null, 20)).toBe(20);
  });

  it("kropsvægt først (min 0 kg): første sæt uden ekstra vægt", () => {
    expect(firstValue("kg", "weighted", { weight_step_kg: 2.5, min_weight_kg: 0 }, null, 12)).toBe(0);
    expect(nextValue(0, "let", "kg", "weighted", { weight_step_kg: 2.5, min_weight_kg: 0 })).toBe(2.5);
  });

  it("assisteret: første sæt er meget hjælp", () => {
    expect(firstValue("kg", "assisted", stack, null, 12)).toBe(95);
  });

  it("Let = +1 trin, Passende = samme, Tung = −1 trin", () => {
    expect(nextValue(20, "let", "kg", "weighted", stack)).toBe(25);
    expect(nextValue(20, "passende", "kg", "weighted", stack)).toBe(20);
    expect(nextValue(20, "tung", "kg", "weighted", stack)).toBe(15);
    expect(nextValue(5, "tung", "kg", "weighted", stack)).toBe(5);
  });

  it("assisteret: Let = mindre hjælp", () => {
    expect(nextValue(40, "let", "kg", "assisted", stack)).toBe(35);
    expect(nextValue(40, "tung", "kg", "assisted", stack)).toBe(45);
  });

  it("tidsbaseret: ±10 sek.", () => {
    expect(nextValue(30, "let", "seconds", "bodyweight", null)).toBe(40);
    expect(nextValue(30, "tung", "seconds", "bodyweight", null)).toBe(20);
    expect(nextValue(10, "tung", "seconds", "bodyweight", null)).toBe(10);
  });

  it("valueKind", () => {
    expect(valueKind("weighted", "reps")).toBe("kg");
    expect(valueKind("bodyweight", "seconds")).toBe("seconds");
    expect(valueKind("bodyweight", "reps")).toBe("reps");
  });
});

describe("estimat og bekræftelse", () => {
  it("sidste Passende er estimatet", () => {
    const e = estimateFromSets(
      [
        { value: 10, feedback: "let" },
        { value: 15, feedback: "passende" },
        { value: 15, feedback: "passende" },
      ],
      "kg",
      "weighted",
      stack,
    );
    expect(e).toEqual({ value: 15, passende: true });
  });

  it("ingen Passende: sidste Let gemmes som foreløbig", () => {
    const e = estimateFromSets(
      [
        { value: 10, feedback: "let" },
        { value: 15, feedback: "let" },
        { value: 20, feedback: "tung" },
      ],
      "kg",
      "weighted",
      stack,
    );
    expect(e).toEqual({ value: 15, passende: false });
    expect(mergeEstimate(null, e!, "kg", stack)).toEqual({ value: 15, confidence: "foreloebig" });
  });

  it("kun Tung: ét trin under", () => {
    expect(estimateFromSets([{ value: 20, feedback: "tung" }], "kg", "weighted", stack)).toEqual({ value: 15, passende: false });
  });

  it("ingen vurderinger: intet estimat", () => {
    expect(estimateFromSets([{ value: 20, feedback: null }], "kg", "weighted", stack)).toBeNull();
  });

  it("Passende igen inden for ±1 trin → bekræftet", () => {
    const prev = { value: 20, confidence: "foreloebig" as const };
    expect(mergeEstimate(prev, { value: 25, passende: true }, "kg", stack).confidence).toBe("bekraeftet");
    expect(mergeEstimate(prev, { value: 20, passende: true }, "kg", stack).confidence).toBe("bekraeftet");
    expect(mergeEstimate(prev, { value: 30, passende: true }, "kg", stack).confidence).toBe("foreloebig");
    expect(mergeEstimate(prev, { value: 25, passende: false }, "kg", stack).confidence).toBe("foreloebig");
    expect(mergeEstimate(null, { value: 25, passende: true }, "kg", stack).confidence).toBe("foreloebig");
  });

  it("withinOneStep for sekunder", () => {
    expect(withinOneStep(30, 40, "seconds", null)).toBe(true);
    expect(withinOneStep(30, 50, "seconds", null)).toBe(false);
  });
});

describe("antal besøg", () => {
  const all: Category[] = ["ben", "skub", "traek", "core"];
  it("færdig efter 6, når alle kategorier er bekræftet", () => {
    expect(afterVisit(6, 6, all, all)).toMatchObject({ completed: true });
  });
  it("forlænges til 8, når en kategori mangler", () => {
    expect(afterVisit(6, 6, all, ["ben", "skub", "traek"])).toEqual({ visitsCompleted: 6, maxVisits: 8, completed: false });
    expect(afterVisit(7, 8, all, all)).toMatchObject({ completed: true });
    expect(afterVisit(8, 8, all, ["ben"])).toMatchObject({ completed: true });
  });
  it("før besøg 6: aldrig færdig", () => {
    expect(afterVisit(5, 6, all, all)).toEqual({ visitsCompleted: 5, maxVisits: 6, completed: false });
  });
  it("kun tilgængelige kategorier tæller", () => {
    expect(afterVisit(6, 6, ["ben", "skub"], ["ben", "skub"])).toMatchObject({ completed: true });
  });
});
