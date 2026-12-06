import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { dictionaries, isLocale, localeFromAcceptLanguage, LOCALE_COOKIE, type Locale } from "./index";

/** Brugerens sprog for denne forespørgsel: eget valg (cookie), ellers browserens sprog */
export const getLocale = cache(async (): Promise<Locale> => {
  const chosen = (await cookies()).get(LOCALE_COOKIE)?.value;
  if (isLocale(chosen)) return chosen;
  return localeFromAcceptLanguage((await headers()).get("accept-language"));
});

/** Ordbogen for denne forespørgsel */
export const getT = cache(async () => dictionaries[await getLocale()]);
