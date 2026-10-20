import { labRoot } from "../lib/dustmap.mjs";
import { check } from "../lib/expect.mjs";
import { pkg } from "./_kit.mjs";

export default {
  id: "01-martwy-kod",
  title: "Martwy kod: pliki, eksporty, typy, zależności",
  about: "Podłożone: nieużywany plik, eksport, typ, zależność i brakująca w package.json. Pułapka: plik ładowany po nazwie z tekstu.",
  config: { entryPoints: ["src/index.ts"] },
  repo: {
    commits: [
      {
        message: "init",
        daysAgo: 30,
        files: {
          "package.json": pkg("lab-dead", { dependencies: { "left-pad": "^1.3.0" } }),
          "src/index.ts": [
            'import { used } from "./used.js";',
            'import type { Shape } from "./types.js";',
            "",
            "export const shape: Shape = { w: 1 };",
            "export function main(): number {",
            "  return used + shape.w;",
            "}",
            "// plugin loaded by name at runtime",
            'export const plugins = ["loaded-by-name"];',
            "",
          ].join("\n"),
          "src/used.ts": [
            'import chunk from "lodash-es/chunk.js";',
            "",
            "export const used = 1;",
            "export function neverCalledHelper(a: number): number {",
            "  return chunk([a, a], 1).length;",
            "}",
            "",
          ].join("\n"),
          "src/types.ts": "export type Shape = { w: number };\nexport type OrphanShape = { h: number };\n",
          "src/orphan.ts": "export function forgottenFeature(): string {\n  return 'nobody calls me';\n}\n",
          "src/loaded-by-name.ts": "export default function plugin(): string {\n  return 'loaded dynamically by its name';\n}\n",
        },
      },
    ],
  },
  expect: [
    { type: "find", kind: "unused-file", path: "src/orphan.ts", minConfidence: "high", why: "nikt go nie importuje ani nie wspomina" },
    { type: "find", kind: "unused-export", path: "src/used.ts", symbol: "neverCalledHelper", why: "eksport bez użytkownika" },
    { type: "find", kind: "unused-type", path: "src/types.ts", symbol: "OrphanShape", why: "typ bez użytkownika" },
    { type: "find", kind: "unused-dependency", path: "package.json", why: "left-pad w dependencies, nigdzie nie importowany" },
    { type: "find", kind: "unlisted-dependency", why: "lodash-es importowany, brak w package.json" },
    { type: "avoid", kind: "unused-file", path: "src/loaded-by-name.ts", maxConfidence: "low", why: "nazwa pliku jest w tekście — może być ładowany po nazwie" },
    { type: "avoid", path: "src/index.ts", category: "dead-code", why: "punkt wejścia" },
  ],
  async steps(ctx) {
    const here = ctx.cliJson(["summary", "--out", ctx.outDir]);
    // Same report, asked from another directory (e.g. `npm run dustmap -- summary --out …` from the tool repo).
    const elsewhere = ctx.cliJson(["summary", "--out", ctx.outDir], { cwd: labRoot });
    return [
      check("summary z katalogu repo: raport aktualny", here.json?.stale === false, `stale=${JSON.stringify(here.json?.stale)}`),
      check(
        "summary z innego katalogu ocenia świeżość względem skanowanego repo",
        elsewhere.json?.stale === false,
        `stale=${JSON.stringify(elsewhere.json?.stale)} — porównał z HEAD katalogu, z którego wołano`,
        "BUG-09",
      ),
    ];
  },
};
