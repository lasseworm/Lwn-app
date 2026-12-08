import { describe, expect, it } from "vitest";
import { blockState, compareMain, testWeekSets, weekKey } from "./blocks";

const START = { weeks: 6, weeklyMin: 2, weeklyMax: 3 };
// Mandag 7. december 2026, kl. 12 dansk tid
const monday = (weekOffset: number, day = 0, hour = 11) => new Date(Date.UTC(2026, 11, 7 + weekOffset * 7 + day, hour));

describe("weekKey", () => {
  it("mandag–søndag i dansk tid", () => {
    expect(weekKey(monday(0))).toBe("2026-12-07");
    expect(weekKey(monday(0, 6, 21))).toBe("2026-12-07"); // søndag kl. 22 dansk tid
    expect(weekKey(new Date(Date.UTC(2026, 11, 13, 23, 30)))).toBe("2026-12-14"); // søndag 23:30 UTC = mandag 00:30 dansk tid
  });
});

describe("blockState", () => {
  it("ingen træning: uge 1, intet negativt", () => {
    const s = blockState(START, [], monday(0, 2));
    expect(s).toMatchObject({ currentWeek: 1, trainingWeeks: 0, status: "none", isTestWeek: false, done: false });
  });

  it("1 træning: ugen er i gang og tæller som træningsuge", () => {
    const s = blockState(START, [monday(0)], monday(0, 3));
    expect(s).toMatchObject({ currentWeek: 1, trainingWeeks: 1, status: "started" });
  });

  it("minimum nået og bonus", () => {
    expect(blockState(START, [monday(0), monday(0, 2)], monday(0, 3)).status).toBe("goal");
    expect(blockState(START, [monday(0), monday(0, 2), monday(0, 4)], monday(0, 5))).toMatchObject({ status: "bonus", bonus: 1 });
  });

  it("uge uden træning forlænger forløbet", () => {
    // Trænet uge 0 og uge 2 (uge 1 sprunget over) – nu i uge 3
    const s = blockState(START, [monday(0), monday(2)], monday(3, 1));
    expect(s).toMatchObject({ currentWeek: 3, trainingWeeks: 2 });
  });

  it("sidste træningsuge er testuge", () => {
    const five = [0, 1, 2, 3, 4].map((w) => monday(w));
    expect(blockState(START, five, monday(5, 1))).toMatchObject({ currentWeek: 6, isTestWeek: true, done: false });
  });

  it("testugens mål nået: forløbet er gennemført", () => {
    const six = [0, 1, 2, 3, 4].map((w) => monday(w));
    expect(blockState(START, [...six, monday(5), monday(5, 2)], monday(5, 3))).toMatchObject({ done: true, isTestWeek: false });
  });

  it("1 gang om ugen: gennemført, når ugen efter testugen begynder", () => {
    const weekly = [0, 1, 2, 3, 4, 5].map((w) => monday(w));
    expect(blockState(START, weekly, monday(5, 3)).done).toBe(false);
    expect(blockState(START, weekly, monday(6, 0)).done).toBe(true);
  });

  it("3 ugers pause midt i: forløbet fortsætter, hvor det slap", () => {
    const s = blockState(START, [monday(0), monday(1), monday(2)], monday(6, 1));
    expect(s).toMatchObject({ currentWeek: 4, trainingWeeks: 3, done: false });
  });
});

describe("testuge og sammenligning", () => {
  it("1 sæt færre, mindst 1", () => {
    expect(testWeekSets(3)).toBe(2);
    expect(testWeekSets(1)).toBe(1);
  });

  it("før/efter for hovedøvelser i procent", () => {
    const work = [
      { exerciseId: "legpress", weight: 40, reps: 12, finishedAt: monday(0).toISOString() },
      { exerciseId: "legpress", weight: 45, reps: 12, finishedAt: monday(2).toISOString() },
      { exerciseId: "legpress", weight: 60, reps: 12, finishedAt: monday(5).toISOString() },
      { exerciseId: "curl", weight: 10, reps: 12, finishedAt: monday(0).toISOString() },
      { exerciseId: "curl", weight: 20, reps: 12, finishedAt: monday(5).toISOString() },
      { exerciseId: "row", weight: 30, reps: 12, finishedAt: monday(5).toISOString() },
    ];
    expect(compareMain(work, new Set(["legpress", "row"]))).toEqual([{ exerciseId: "legpress", before: 40, after: 60, percent: 50 }]);
  });
});
