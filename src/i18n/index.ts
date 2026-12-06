import { da, type Dictionary } from "./da";
import { en } from "./en";

/**
 * Sprog. Teksterne vælges pr. forespørgsel ud fra cookien LOCALE_COOKIE:
 * - Serverkomponenter, server actions og route handlers: `await getT()` fra "@/i18n/server"
 * - Klientkomponenter: `useT()` fra "@/i18n/client"
 * Rene moduler tager ordbogen som argument.
 */
export const LOCALES = ["da", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "da";
export const LOCALE_COOKIE = "lwn-lang";

export const dictionaries: Record<Locale, Dictionary> = { da, en };

export const isLocale = (v: unknown): v is Locale => typeof v === "string" && (LOCALES as readonly string[]).includes(v);

export type { Dictionary };

/** Muskelnavn på det aktive sprog (ukendte nøgler vises som de er) */
export function muscleName(t: Dictionary, key: string) {
  return t.muscles[key] ?? key;
}

type CatalogRow = { slug?: string | null; name: string };

/** Maskintypens navn på det aktive sprog (dansk fra databasen, hvis der ikke er en oversættelse) */
export function machineName(t: Dictionary, m: CatalogRow) {
  return (m.slug && t.catalogContent.machines[m.slug]?.name) || m.name;
}

/** Øvelsens navn på det aktive sprog */
export function exerciseName(t: Dictionary, x: CatalogRow) {
  return (x.slug && t.catalogContent.exercises[x.slug]?.name) || x.name;
}

/** Programdagens navn på det aktive sprog */
export function dayName(t: Dictionary, stored: string) {
  return t.dayName(stored);
}

/** Vejledning på det aktive sprog. Oversatte felter erstatter de danske; manglende felter beholdes. */
export function catalogInstructions<T extends object>(t: Dictionary, kind: "machines" | "exercises", slug: string | null | undefined, instructions: T | null): T | null {
  const tr = slug ? t.catalogContent[kind][slug]?.instructions : undefined;
  if (!tr) return instructions;
  return { ...(instructions ?? {}), ...tr } as T;
}

/**
 * Sprog ud fra browserens Accept-Language, når brugeren ikke selv har valgt:
 * dansk (og nabosprog) → dansk; engelsk før dansk → engelsk; ellers dansk.
 */
export function localeFromAcceptLanguage(header: string | null | undefined): Locale {
  if (!header) return DEFAULT_LOCALE;
  const langs = header
    .split(",")
    .map((part) => {
      const [tag, ...params] = part.trim().toLowerCase().split(";");
      const q = Number(params.find((p) => p.trim().startsWith("q="))?.split("=")[1] ?? 1);
      return { tag: tag.split("-")[0], q: Number.isFinite(q) ? q : 0 };
    })
    .filter((l) => l.tag && l.q > 0)
    .sort((a, b) => b.q - a.q);
  for (const { tag } of langs) {
    if (tag === "da" || tag === "nb" || tag === "no" || tag === "nn" || tag === "sv") return "da";
    if (tag === "en") return "en";
  }
  return DEFAULT_LOCALE;
}
