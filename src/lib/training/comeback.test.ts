import { describe, expect, it } from "vitest";
import { comebackFor, comebackWeight, daysSince, knowledgeCard, PAUSE_CARD, shortSelection } from "./comeback";

const stack = { weight_step_kg: 5, extra_plate_kg: null, min_weight_kg: 5, max_weight_kg: 100 };

describe("Kort tid i dag?", () => {
  const items = [
    { id: "legpress", category: "ben" },
    { id: "legcurl", category: "ben" },
    { id: "chest", category: "skub" },
    { id: "crunch", category: "core" },
    { id: "row", category: "traek" },
    { id: "shoulder", category: "skub" },
  ];
  it("én ben, én skub, én træk i programmets rækkefølge", () => {
    expect(shortSelection(items).map((i) => i.id)).toEqual(["legpress", "chest", "row"]);
  });
  it("mangler en kategori: de næste øvelser (helst ikke mave)", () => {
    const noPull = items.filter((i) => i.category !== "traek");
    expect(shortSelection(noPull).map((i) => i.id)).toEqual(["legpress", "legcurl", "chest"]);
  });
  it("få øvelser: tager dem der er", () => {
    expect(shortSelection([{ id: "a", category: "core" }])).toHaveLength(1);
  });
});

describe("comeback", () => {
  it("grænser", () => {
    expect(comebackFor(13).level).toBe(0);
    expect(comebackFor(14)).toMatchObject({ level: 1, factor: 0.9 });
    expect(comebackFor(27).level).toBe(1);
    expect(comebackFor(28)).toMatchObject({ level: 2, factor: 0.8 });
    expect(comebackFor(null).level).toBe(0);
  });
  it("−10 % rundet ned til nærmeste trin", () => {
    expect(comebackWeight(40, comebackFor(20), "weighted", stack)).toBe(35); // 36 → 35
    expect(comebackWeight(50, comebackFor(20), "weighted", stack)).toBe(45);
  });
  it("−20 %", () => {
    expect(comebackWeight(40, comebackFor(40), "weighted", stack)).toBe(30); // 32 → 30
  });
  it("aldrig under laveste trin", () => {
    expect(comebackWeight(5, comebackFor(40), "weighted", stack)).toBe(5);
  });
  it("assisteret: mere hjælp", () => {
    expect(comebackWeight(40, comebackFor(20), "assisted", stack)).toBe(45);
  });
  it("kropsvægt og ingen pause: uændret", () => {
    expect(comebackWeight(null, comebackFor(40), "bodyweight", null)).toBeNull();
    expect(comebackWeight(40, comebackFor(3), "weighted", stack)).toBe(40);
  });
  it("daysSince", () => {
    expect(daysSince("2026-12-01T10:00:00Z", new Date("2026-12-15T11:00:00Z"))).toBe(14);
    expect(daysSince(null, new Date())).toBeNull();
  });
});

describe("viden-kort", () => {
  it("intet før første træning", () => {
    expect(knowledgeCard(0, null)).toBeNull();
  });
  it("aldrig det samme kort to gange i træk", () => {
    const seq = Array.from({ length: 12 }, (_, i) => knowledgeCard(i + 1, 2));
    for (let i = 1; i < seq.length; i++) expect(seq[i]).not.toBe(seq[i - 1]);
    expect(seq).not.toContain(PAUSE_CARD);
  });
  it("efter en pause: kortet om pauser", () => {
    expect(knowledgeCard(7, 20)).toBe(PAUSE_CARD);
    expect(knowledgeCard(8, 1)).not.toBe(PAUSE_CARD);
  });
});
