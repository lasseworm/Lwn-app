import * as Sentry from "@sentry/nextjs";
import { sentryOptions } from "@/lib/sentry-options";

// Fejlovervågning på serveren (Node og Edge). Se src/lib/sentry-options.ts.
export function register() {
  Sentry.init(sentryOptions);
}

// Fejl i Server Components, route handlers, server actions og proxy sendes til Sentry
export const onRequestError = Sentry.captureRequestError;
