import "server-only";

/**
 * LWN Pro er skjult under testen (Trin 6), fordi Pro endnu ikke har rigtige funktioner.
 * Pro vises kun, hvis
 *   - PRO_ENABLED=true (for alle), eller
 *   - brugerens e-mail står i PRO_PREVIEW_EMAILS (kommasepareret – fx ejeren, der tester betaling).
 * Brugere med et eksisterende abonnement kan altid åbne /pro for at administrere eller opsige det.
 */
export function proVisibleFor(email: string | null | undefined): boolean {
  if (process.env.PRO_ENABLED === "true") return true;
  if (!email) return false;
  const allow = (process.env.PRO_PREVIEW_EMAILS ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return allow.includes(email.toLowerCase());
}
