import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Locale } from "@/i18n";
import { supabaseEnv } from "@/lib/supabase/env";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Gemmer sproget i brugerens user_metadata.lang. Supabases login-mails læser det
 * ({{ .Data.lang }} i supabase/templates), så mailen kommer på brugerens sprog.
 * Gør intet, hvis ingen er logget ind, eller sproget allerede er gemt. Fejl stopper ikke login.
 */
export async function syncUserLanguage(supabase: SupabaseClient, locale: Locale) {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || user.user_metadata?.lang === locale) return;
  const { error } = await supabase.auth.updateUser({ data: { lang: locale } });
  if (error) console.error("Kunne ikke gemme sprog på brugeren:", error.message);
}

/**
 * Før et login-link sendes: gem det valgte sprog på en EKSISTERENDE bruger med denne e-mail,
 * så mailen kommer på det sprog, man har valgt på forsiden eller login-siden.
 * (Nye brugere får sproget med i signInWithOtp, og Supabase ignorerer de data for eksisterende brugere.)
 * Kræver den hemmelige nøgle. Fejl logges, men stopper ikke login – mailen kommer så bare på det gemte sprog.
 */
export async function rememberLanguageForEmail(email: string, locale: Locale) {
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) return;
  try {
    // Auth-adminens søgning (samme som i Supabase-dashboardet); vi bruger kun et eksakt match
    const { url } = supabaseEnv();
    const res = await fetch(`${url}/auth/v1/admin/users?filter=${encodeURIComponent(email)}&per_page=50`, {
      headers: { apikey: secret, Authorization: `Bearer ${secret}` },
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`søgning gav HTTP ${res.status}`);
    const { users } = (await res.json()) as { users?: { id: string; email?: string; user_metadata?: Record<string, unknown> }[] };
    const user = users?.find((u) => u.email?.toLowerCase() === email);
    if (!user || user.user_metadata?.lang === locale) return;
    const { error } = await createAdminClient().auth.admin.updateUserById(user.id, {
      user_metadata: { ...user.user_metadata, lang: locale },
    });
    if (error) throw error;
  } catch (e) {
    console.error("Kunne ikke gemme sprog før login-mail:", e instanceof Error ? e.message : e);
  }
}
