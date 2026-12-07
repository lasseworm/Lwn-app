/**
 * Bygger service workeren (src/app/sw.ts) til en helt statisk fil: public/sw.js.
 * Køres automatisk før `next build` (npm "prebuild") og før `next dev` ("predev").
 *
 * Tidligere blev sw.js lavet af en route handler (@serwist/turbopack). Den forsøgte ved
 * kolde starter på Vercel at indlæse Next-konfigurationen og fejlede (se README).
 * En statisk fil kan ikke fejle på serveren.
 *
 * Forhåndscache: kun filerne i public/icons og public/brand (med revision = indholds-hash).
 * Next' egne filer (/_next/static) caches i stedet ved brug (CacheFirst i sw.ts).
 */
import { build } from "esbuild";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const publicDir = path.join(root, "public");

function files(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? files(full) : [full];
  });
}

const precache = ["icons", "brand"]
  .flatMap((d) => files(path.join(publicDir, d)))
  .filter((f) => /\.(png|svg|ico|webp)$/i.test(f))
  .map((f) => ({
    url: "/" + path.relative(publicDir, f).split(path.sep).join("/"),
    revision: createHash("md5").update(readFileSync(f)).digest("hex"),
  }));

await build({
  entryPoints: [path.join(root, "src/app/sw.ts")],
  outfile: path.join(publicDir, "sw.js"),
  bundle: true,
  minify: true,
  format: "iife",
  platform: "browser",
  target: "es2022",
  define: { "self.__SW_MANIFEST": JSON.stringify(precache) },
  logLevel: "warning",
});

console.log(`✓ public/sw.js bygget (${precache.length} filer i forhåndscachen)`);
