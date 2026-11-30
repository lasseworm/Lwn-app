import { describe, expect, it } from "vitest";
import { restAdvice, restFriendlyDay } from "./recovery";

const now = new Date("2026-12-01T18:00:00Z");
const hoursAgo = (h: number) => new Date(now.getTime() - h * 3_600_000).toISOString();

const FULL = [["quads", "glutes"], ["chest"], ["lats"], ["upper_back"], ["hamstrings"], ["abs"]];
const UPPER = [["chest"], ["lats"], ["front_delts"], ["upper_back"], ["triceps"]];
const LOWER = [["quads", "glutes"], ["hamstrings"], ["calves"], ["abs"]];

describe("restAdvice", () => {
  it("intet tidligere pas: klar", () => {
    expect(restAdvice(null, FULL, now)).toBeNull();
  });

  it("fuld krop dagen efter fuld krop: vent", () => {
    const a = restAdvice({ finishedAt: hoursAgo(20), primaryMuscles: FULL }, FULL, now);
    expect(a).not.toBeNull();
    expect(a!.groups).toEqual(expect.arrayContaining(["quads", "chest", "back"]));
    expect(a!.hoursLeft).toBe(28);
  });

  it("efter 48 timer: klar", () => {
    expect(restAdvice({ finishedAt: hoursAgo(48), primaryMuscles: FULL }, FULL, now)).toBeNull();
  });

  it("underkrop dagen efter overkrop: klar", () => {
    expect(restAdvice({ finishedAt: hoursAgo(20), primaryMuscles: UPPER }, LOWER, now)).toBeNull();
  });

  it("kun små grupper (mave) går igen: klar", () => {
    expect(restAdvice({ finishedAt: hoursAgo(10), primaryMuscles: [["abs"]] }, [["abs"], ["calves"]], now)).toBeNull();
  });
});

describe("restFriendlyDay", () => {
  const days = [
    { id: "ua", muscles: UPPER },
    { id: "la", muscles: LOWER },
    { id: "ub", muscles: UPPER },
    { id: "lb", muscles: LOWER },
  ];

  it("foreslår et pas med andre muskelgrupper", () => {
    const last = { finishedAt: hoursAgo(20), primaryMuscles: LOWER };
    // Næste i rækken er "lb" (underkrop igen) → foreslå overkrop
    expect(restFriendlyDay(last, days, "lb", now)?.id).toBe("ua");
  });

  it("fuld krop: intet alternativ", () => {
    const fb = [
      { id: "a", muscles: FULL },
      { id: "b", muscles: FULL },
    ];
    expect(restFriendlyDay({ finishedAt: hoursAgo(20), primaryMuscles: FULL }, fb, "b", now)).toBeNull();
  });
});
