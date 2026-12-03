import * as Sentry from "@sentry/nextjs";
import { sentryOptions } from "@/lib/sentry-options";

// Fejlovervågning i browseren. Se src/lib/sentry-options.ts.
Sentry.init({
  ...sentryOptions,
  // Kun fejl: ingen sessionssporing (den sender bl.a. IP-adresse for hvert besøg)
  integrations: (defaults) => defaults.filter((i) => i.name !== "BrowserSession"),
});

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
