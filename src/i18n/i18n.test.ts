import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { CATALOG_EN } from "@/content/catalog-en";
import { catalogInstructions, dayName, dictionaries, exerciseName, localeFromAcceptLanguage, machineName } from "./index";

const { da, en } = dictionaries;

/** Alle nøgler i en ordbog (funktioner og arrays tælles som blade) */
function keys(o: unknown, prefix = ""): string[] {
  if (!o || typeof o !== "object" || Array.isArray(o)) return [prefix];
  return Object.entries(o).flatMap(([k, v]) => (k === "catalogContent" ? [k] : keys(v, prefix ? `${prefix}.${k}` : k)));
}

describe("ordbøger", () => {
  it("engelsk har præcis de samme nøgler som dansk", () => {
    expect(keys(en).sort()).toEqual(keys(da).sort());
  });

  it("lister med 'og'/'and'", () => {
    expect(da.list(["bryst", "ryg", "ben"])).toBe("bryst, ryg og ben");
    expect(en.list(["chest", "back", "legs"])).toBe("chest, back and legs");
    expect(en.list(["chest"])).toBe("chest");
    expect(en.list([])).toBe("");
  });

  it("hviledag i dansk tid", () => {
    // Tirsdag 1. dec. 2026 kl. 17:00 UTC = 18:00 dansk tid
    const d = new Date("2026-12-01T17:00:00Z");
    expect(da.restWhen(d)).toBe("tirsdag kl. 18.00");
    expect(en.restWhen(d)).toBe("Tuesday at 18:00");
  });

  it("sloganet er engelsk på alle sprog", () => {
    expect(da.app.fullName).toBe("Learn. Workout. Never Quit.");
    expect(en.app.fullName).toBe(da.app.fullName);
  });
});

describe("programdage", () => {
  it("oversætter de gemte danske navne", () => {
    expect(dayName(en, "Overkrop A")).toBe("Upper body A");
    expect(dayName(en, "Underkrop B")).toBe("Lower body B");
    expect(dayName(en, "Fuld krop C")).toBe("Full body C");
    expect(dayName(da, "Fuld krop C")).toBe("Fuld krop C");
    expect(dayName(en, "Mit eget pas")).toBe("Mit eget pas");
  });
});

describe("katalog", () => {
  // Alle slugs fra migrationerne ("('slug', ..." i starten af en linje), undtagen planernes og forløbenes navne
  // (forløbene i program_blocks har deres engelske navn i selve tabellen)
  const dir = path.join(__dirname, "../../supabase/migrations");
  const sql = fs.readdirSync(dir).map((f) => fs.readFileSync(path.join(dir, f), "utf8")).join("\n");
  const slugs = new Set([...sql.matchAll(/^\s*\('([a-z_]+)',/gm)].map((m) => m[1]).filter((s) => !["free", "pro", "start", "fundament", "byg"].includes(s)));
  const translated = new Set([...Object.keys(CATALOG_EN.machines), ...Object.keys(CATALOG_EN.exercises)]);

  it("alle maskintyper og øvelser i databasen har et engelsk navn", () => {
    expect(slugs.size).toBeGreaterThan(80);
    expect([...slugs].filter((s) => !translated.has(s))).toEqual([]);
  });

  it("navne falder tilbage til databasens danske", () => {
    expect(machineName(en, { slug: "leg_press", name: "Benpres" })).toBe("Leg press");
    expect(machineName(da, { slug: "leg_press", name: "Benpres" })).toBe("Benpres");
    expect(exerciseName(en, { slug: "findes_ikke", name: "Ny øvelse" })).toBe("Ny øvelse");
    expect(exerciseName(en, { slug: null, name: "Uden slug" })).toBe("Uden slug");
  });

  it("vejledning: oversatte felter erstatter de danske", () => {
    const daIns = { steps: ["Pres op."], breathing: "Pust ud." };
    const out = catalogInstructions(en, "machines", "leg_press", daIns);
    expect(out?.steps?.[0]).toBe("Release the safety handle.");
    expect(catalogInstructions(da, "machines", "leg_press", daIns)).toBe(daIns);
    expect(catalogInstructions(en, "machines", "mat", null)).toBeNull();
  });
});

describe("sprog fra browseren", () => {
  it("vælger dansk eller engelsk", () => {
    expect(localeFromAcceptLanguage(null)).toBe("da");
    expect(localeFromAcceptLanguage("en-GB,en;q=0.9")).toBe("en");
    expect(localeFromAcceptLanguage("da-DK,da;q=0.9,en;q=0.8")).toBe("da");
    expect(localeFromAcceptLanguage("en;q=0.5,nb;q=0.9")).toBe("da");
    expect(localeFromAcceptLanguage("de-DE,fr;q=0.8")).toBe("da");
    expect(localeFromAcceptLanguage("de-DE,en;q=0.8")).toBe("en");
  });
});
