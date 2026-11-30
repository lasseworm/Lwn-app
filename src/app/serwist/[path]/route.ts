import { createSerwistRoute } from "@serwist/turbopack";

/**
 * Bygger og serverer service workeren (src/app/sw.ts) på /serwist/sw.js.
 *
 * Filerne bygges statisk under `next build` (generateStaticParams). createSerwistRoute
 * indlæser Next-konfigurationen (next/dist/server/config.js), så snart den kaldes – og den
 * fil findes ikke i Vercels serverfunktion. Derfor oprettes ruten først, når den faktisk
 * bruges (under build), og ikke når modulet importeres ved en kold start i produktion.
 */
type Route = ReturnType<typeof createSerwistRoute>;
let route: Route | null = null;
const serwist = () =>
  (route ??= createSerwistRoute({
    swSrc: "src/app/sw.ts",
    useNativeEsbuild: true,
  }));

export const dynamic = "force-static";
export const dynamicParams = false;
export const revalidate = false;

export const generateStaticParams: Route["generateStaticParams"] = () => serwist().generateStaticParams();
export const GET: Route["GET"] = (request, context) => serwist().GET(request, context);
