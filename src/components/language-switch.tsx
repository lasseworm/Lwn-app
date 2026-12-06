import { Check, Languages } from "lucide-react";
import { setLocale } from "@/app/actions/locale";
import { LOCALES, type Locale } from "@/i18n";
import { getLocale, getT } from "@/i18n/server";

/** Sprogvalg i Profil: én knap pr. sprog, det valgte markeret */
export async function LanguagePicker() {
  const [t, current] = await Promise.all([getT(), getLocale()]);
  return (
    <form action={setLocale} className="grid grid-cols-2 gap-2" aria-label={t.language.title}>
      {LOCALES.map((l) => {
        const active = l === current;
        return (
          <button
            key={l}
            type="submit"
            name="locale"
            value={l}
            lang={l}
            aria-pressed={active}
            className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border px-4 text-base font-semibold transition-colors ${
              active ? "border-accent bg-accent/15" : "border-border hover:border-accent-text"
            }`}
          >
            {active && <Check aria-hidden size={18} strokeWidth={3} className="text-accent-text" />}
            {t.language[l]}
          </button>
        );
      })}
    </form>
  );
}

/** Lille link til at skifte til det andet sprog (forside og login, før man er logget ind) */
export async function LanguageToggle({ className = "", onDark = false }: { className?: string; onDark?: boolean }) {
  const [t, current] = await Promise.all([getT(), getLocale()]);
  const other: Locale = current === "da" ? "en" : "da";
  return (
    <form action={setLocale} className={className}>
      <input type="hidden" name="locale" value={other} />
      <button
        type="submit"
        lang={other}
        className={`inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold underline-offset-2 hover:underline ${onDark ? "text-hero-muted hover:text-white" : "text-muted hover:text-foreground"}`}
      >
        <Languages aria-hidden size={16} />
        {t.language.switchTo}
      </button>
    </form>
  );
}
