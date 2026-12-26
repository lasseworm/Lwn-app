"use client";
import { useEffect } from "react";
import { useSerwist } from "@serwist/turbopack/react";

/**
 * Registrerer service workeren selv i stedet for at lade SerwistProvider gøre det.
 * Nogle browsere (fx automatiserede eller indlejrede) giver ingen registrering tilbage,
 * og så kaster Serwist en uhåndteret fejl ("reading 'waiting'"), som ender i Sentry.
 * Her fanges den: appen virker fint uden service worker, bare uden offline-cache.
 */
export function ServiceWorkerRegister() {
  const { serwist } = useSerwist();
  useEffect(() => {
    serwist?.register().catch(() => {});
  }, [serwist]);
  return null;
}
