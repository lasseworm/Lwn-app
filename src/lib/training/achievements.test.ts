import { describe, expect, it } from "vitest";
import { computeAchievements, nextMilestone, weekIndex, weekStreaks, workoutHighlights } from "./achievements";
import type { SetRow, WorkoutRow } from "./stats";

const set = (workout_id: string, exercise_id: string, weight_kg: number | null, reps: number, extra: Partial<SetRow> = {}): SetRow => ({
  workout_id,
  exercise_id,
  weight_kg,
  reps,
  completed: true,
  is_warmup: false,
  ...extra,
});

// Onsdage kl. 17 UTC, én uge mellem hver
const wed = (week: number) => new Date(Date.UTC(2026, 9, 7 + week * 7, 17)).toISOString();
const NOW = new Date(Date.UTC(2026, 9, 7 + 3 * 7, 20)); // samme uge som pas 3

const workouts: WorkoutRow[] = [
  { id: "w0", finished_at: wed(0) },
  { id: "w1", finished_at: wed(1) },
  { id: "w2", finished_at: wed(2) },
  { id: "w3", finished_at: wed(3) },
];
const sets: SetRow[] = [
  set("w0", "press", 20, 8),
  set("w0", "press", 10, 12, { is_warmup: true }),
  set("w0", "plank", null, 30),
  set("w1", "press", 20, 10), // samme vægt, flere reps = rekord
  set("w1", "plank", null, 30), // uændret = ingen rekord
  set("w2", "press", 25, 8), // tungere = rekord
  set("w2", "press", 25, 6),
  set("w3", "press", 22.5, 8), // lettere = ingen rekord
  set("w3", "press", 22.5, 8),
  set("w3", "press", 22.5, 8),
  set("w3", "plank", null, 45), // flere reps uden vægt = rekord
  set("w3", "row", 30, 10, { completed: false }), // ikke fuldført tæller ikke
];

describe("computeAchievements", () => {
  const a = computeAchievements(workouts, sets, NOW);

  it("tæller pas, rekorder og løftet vægt (uden opvarmning og ufuldførte sæt)", () => {
    expect(a.totals.sessions).toBe(4);
    expect(a.totals.records).toBe(3);
    expect(a.totals.volumeKg).toBe(20 * 8 + 20 * 10 + 25 * 8 + 25 * 6 + 3 * 22.5 * 8); // 1070
  });

  it("første gang med en øvelse er udgangspunkt, ikke rekord", () => {
    expect(a.recordBreaks.find((r) => r.workout_id === "w0")).toBeUndefined();
  });

  it("husker den rekord, der blev slået", () => {
    const heavier = a.recordBreaks.find((r) => r.workout_id === "w2")!;
    expect(heavier).toMatchObject({ exercise_id: "press", weight: 25, reps: 8, previous: { weight: 20, reps: 10 } });
  });

  it("viser udvikling siden start i procent, størst først", () => {
    expect(a.improvements.map((i) => [i.exercise_id, i.pct])).toEqual([
      ["plank", 50],
      ["press", 25],
    ]);
    expect(a.improvements[0].bodyweight).toBe(true);
  });

  it("markerer milepæle med datoen for passet, hvor de blev nået", () => {
    const first = a.milestones.find((m) => m.kind === "sessions" && m.target === 1)!;
    expect(first.achievedAt).toBe(wed(0));
    const firstRecord = a.milestones.find((m) => m.kind === "records" && m.target === 1)!;
    expect(firstRecord.achievedAt).toBe(wed(1));
    const ton = a.milestones.find((m) => m.kind === "volume" && m.target === 1000)!;
    expect(ton.achievedAt).toBe(wed(3)); // 710 kg efter tre pas, 1070 kg efter fire
  });

  it("tæller uger i træk", () => {
    expect(a.streak).toEqual({ current: 4, best: 4 });
    expect(a.milestones.find((m) => m.kind === "streak" && m.target === 4)!.achievedAt).toBe(wed(3));
    expect(a.milestones.find((m) => m.kind === "streak" && m.target === 8)!.achievedAt).toBeNull();
  });

  it("finder det enkelte pas' højdepunkter", () => {
    const h = workoutHighlights(a, workouts[3]);
    expect(h.records.map((r) => r.exercise_id)).toEqual(["plank"]);
    expect(h.milestones.map((m) => `${m.kind}:${m.target}`)).toEqual(["volume:1000", "streak:4"]);
  });
});

describe("weekStreaks", () => {
  it("en igangværende uge uden pas bryder ikke rækken endnu", () => {
    const nextWeek = new Date(Date.UTC(2026, 9, 7 + 4 * 7 + 1, 12)); // torsdag ugen efter sidste pas
    expect(weekStreaks(workouts.map((w) => w.finished_at), nextWeek).current).toBe(4);
  });

  it("en hel uge uden pas nulstiller", () => {
    const later = new Date(Date.UTC(2026, 9, 7 + 5 * 7 + 1, 12));
    const s = weekStreaks(workouts.map((w) => w.finished_at), later);
    expect(s.current).toBe(0);
    expect(s.best).toBe(4);
  });

  it("søndag aften i dansk tid hører til samme uge", () => {
    // Søndag 23:30 dansk tid = søndag 22:30 UTC (vintertid); mandag 00:30 dansk tid er næste uge
    const sunday = "2026-11-29T22:30:00Z";
    const monday = "2026-11-29T23:30:00Z";
    expect(weekIndex(monday) - weekIndex(sunday)).toBe(1);
    expect(weekIndex("2026-11-23T08:00:00Z")).toBe(weekIndex(sunday));
  });

  it("ugen går mandag til søndag i dansk tid, også i sommertid", () => {
    // Søndag 28. juni 23:30 dansk sommertid = 21:30 UTC; mandag 00:30 = 22:30 UTC
    expect(weekIndex("2026-06-28T22:30:00Z") - weekIndex("2026-06-28T21:30:00Z")).toBe(1);
    // Mandag 00:30 og søndag 23:30 samme uge hører sammen
    expect(weekIndex("2026-06-22T00:30:00+02:00")).toBe(weekIndex("2026-06-28T23:30:00+02:00"));
  });
});

describe("nextMilestone", () => {
  it("en ny bruger har første pas som næste mål", () => {
    const n = nextMilestone(computeAchievements([], [], NOW))!;
    expect(n.milestone).toMatchObject({ kind: "sessions", target: 1 });
    expect(n.progress).toBe(0);
  });

  it("vælger den milepæl, man er tættest på, målt inden for trinnet", () => {
    const n = nextMilestone(computeAchievements(workouts, sets, NOW))!;
    // pas 4 af 5 (trin 1→5: 75 %), rekorder 3 af 5 (trin 1→5: 50 %), uger 4 af 8 (0 %), 10 t (under 1 %)
    expect(n.milestone).toMatchObject({ kind: "sessions", target: 5 });
    expect(n.progress).toBeCloseTo(0.75);
  });
});
