"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { isLocale, LOCALE_COOKIE } from "@/i18n";
import { createClient } from "@/lib/supabase/server";
import { syncUserLanguage } from "@/lib/user-language";

/** Gemmer brugerens sprogvalg i en cookie (1 år) og genindlæser siderne */
export async function setLocale(formData: FormData) {
  const locale = formData.get("locale");
  if (!isLocale(locale)) return;
  (await cookies()).set(LOCALE_COOKIE, locale, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
  // Logget ind: gem også sproget på brugeren (bruges af login-mailene)
  await syncUserLanguage(await createClient(), locale);
  revalidatePath("/", "layout");
}
