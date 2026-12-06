"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect, useSyncExternalStore } from "react";
import { dictionaries, isLocale, LOCALE_COOKIE } from "@/i18n";

/** Layoutet (og dermed sprog-konteksten) er væk her, så sproget læses direkte fra cookien */
const readLocale = () => {
  const v = document.cookie.split("; ").find((c) => c.startsWith(LOCALE_COOKIE + "="))?.split("=")[1];
  return isLocale(v) ? v : navigator.language.toLowerCase().startsWith("en") ? "en" : "da";
};

/** Sidste udvej, hvis selve layoutet fejler: meld fejlen til Sentry og vis en enkel side */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const locale = useSyncExternalStore(() => () => {}, readLocale, () => "da" as const);
  const t = dictionaries[locale].globalError;
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang={locale}>
      <body style={{ fontFamily: "system-ui, sans-serif", padding: 24, background: "#111214", color: "#fff" }}>
        <h1 style={{ fontSize: 24 }}>{t.title}</h1>
        <p style={{ color: "#b8b8b8" }}>{t.text}</p>
        <button
          type="button"
          onClick={reset}
          style={{ marginTop: 16, minHeight: 48, padding: "0 20px", borderRadius: 16, border: 0, background: "#ff8a00", color: "#111214", fontWeight: 600 }}
        >
          {t.retry}
        </button>
      </body>
    </html>
  );
}
