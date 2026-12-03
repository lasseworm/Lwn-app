"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

/** Sidste udvej, hvis selve layoutet fejler: meld fejlen til Sentry og vis en enkel side */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="da">
      <body style={{ fontFamily: "system-ui, sans-serif", padding: 24, background: "#111214", color: "#fff" }}>
        <h1 style={{ fontSize: 24 }}>Noget gik galt</h1>
        <p style={{ color: "#b8b8b8" }}>Fejlen er registreret. Prøv igen om lidt.</p>
        <button
          type="button"
          onClick={reset}
          style={{ marginTop: 16, minHeight: 48, padding: "0 20px", borderRadius: 16, border: 0, background: "#ff8a00", color: "#111214", fontWeight: 600 }}
        >
          Prøv igen
        </button>
      </body>
    </html>
  );
}
