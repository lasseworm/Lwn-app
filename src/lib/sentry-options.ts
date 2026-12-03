/**
 * Fælles Sentry-indstillinger (fejlovervågning). Sentry er kun slået til, når
 * NEXT_PUBLIC_SENTRY_DSN er sat. Privatliv: ingen personoplysninger (sendDefaultPii: false),
 * ingen session replay og ingen performance-sporing – kun fejl.
 */
export const sentryOptions = {
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  enabled: !!process.env.NEXT_PUBLIC_SENTRY_DSN && process.env.NODE_ENV === "production",
  environment: process.env.VERCEL_ENV ?? process.env.NODE_ENV,
  sendDefaultPii: false,
  tracesSampleRate: 0,
};
