import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Locale } from "@/i18n";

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
