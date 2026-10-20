/**
 * Torture cases: inputs meant to break Dustmap. Pass = no crash (exit 0/1/2 with a readable message,
 * never a stack trace), a valid report whenever it says OK, and zero writes into the scanned repo.
 * Each case: { id, title, about, repo, config?, setup?(a), run(ctx, h) → checks }.
 */
import { randomBytes } from "node:crypto";
import { mkdirSync, symlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { check } from "../lib/expect.mjs";
import { pkg } from "../scenarios/_kit.mjs";

const base = (extra = {}) => ({
  "package.json": pkg("torture"),
  "src/index.ts": 'import { a } from "./a.js";\nexport const main = () => a;\n',
  "src/a.ts": "export const a = 1;\n",
  ...extra,
});
const one = (files, daysAgo = 2) => ({ commits: [{ message: "init", daysAgo, files }] });

export default [
  {
    id: "T01-puste-repo",
    title: "Puste repo (git init, zero plików, zero commitów)",
    repo: { commits: [], noCommit: true },
    run: (ctx, h) => [h.cleanExit(ctx.scan(), "skan pustego repo")],
  },
  {
    id: "T02-bez-head",
    title: "Pliki są, commitów brak (brak HEAD)",
    repo: { ...one(base()), noCommit: true },
    run(ctx, h) {
      const s = ctx.scan();
      const sum = ctx.cliJson(["summary", "--out", ctx.outDir]);
      return [h.okScan(ctx, s), check("świeżość: unknown, nie „aktualny”", sum.json?.stale === "unknown", `stale=${JSON.stringify(sum.json?.stale)}`)];
    },
  },
  {
    id: "T03-bez-gita",
    title: "Zwykły folder bez gita",
    repo: { ...one(base()), init: false },
    run: (ctx, h) => [h.okScan(ctx, ctx.scan())],
  },
  {
    id: "T04-dziwne-sciezki",
    title: "Spacje, polskie znaki, emoji, nawiasy w ścieżkach",
    repo: one(
      base({
        "src/zażółć gęślą/plik ze spacją.ts": "export const zolw = 1;\n",
        "src/[id]/(grupa)/strona.ts": "export const strona = 2;\n",
        "src/emoji-🦄.ts": "export const unicorn = 3;\n",
        "src/--help.ts": "export const helpFlag = 4;\n",
        "src/-rf.ts": "export const rf = 5;\n",
      }),
    ),
    run(ctx, h) {
      const s = ctx.scan();
      const paths = new Set((ctx.report()?.findings ?? []).flatMap((f) => f.locations.map((l) => l.path)));
      return [
        h.okScan(ctx, s),
        check("plik ze spacją i polskimi znakami jest w raporcie", paths.has("src/zażółć gęślą/plik ze spacją.ts"), [...paths].join(", ").slice(0, 300)),
        check("plik z emoji jest w raporcie", paths.has("src/emoji-🦄.ts")),
        check("plik „--help.ts” nie jest brany za flagę", paths.has("src/--help.ts")),
      ];
    },
  },
  {
    id: "T05-crlf-bom",
    title: "Końce linii CRLF i znacznik BOM",
    repo: one(
      base({
        "src/crlf.ts": "export function crlf(): number {\r\n  return 1;\r\n}\r\n",
        "src/bom.ts": "﻿export const bom = 1;\n",
      }),
    ),
    run: (ctx, h) => [h.okScan(ctx, ctx.scan())],
  },
  {
    id: "T06-zly-kod",
    title: "Błędy składni, niedomknięte nawiasy, pusty plik",
    repo: one(
      base({
        "src/broken.ts": "export function broken( {\n  return [1, 2;\n",
        "src/empty.ts": "",
        "src/only-comment.ts": "// nothing here\n/* still nothing */\n",
      }),
    ),
    run(ctx, h) {
      const s = ctx.scan();
      const errors = (ctx.report()?.scan?.tools ?? []).filter((t) => t.error);
      return [h.okScan(ctx, s, { allowAdapterErrors: true }), check("błąd adaptera (jeśli jest) opisany w raporcie, reszta działa", (ctx.report()?.scan?.tools ?? []).length - errors.length >= 3, errors.map((e) => `${e.name}: ${e.error.slice(0, 80)}`).join("; "))];
    },
  },
  {
    id: "T07-ciezkie-pliki",
    title: "Plik 2 MB, zminifikowana paczka, binarka udająca .ts",
    repo: one(
      base({
        "src/huge.ts": `export const huge = [${Array.from({ length: 200000 }, (_, i) => i).join(",")}];\n`,
        "src/bundle.min.js": `!function(){${"var a=1;".repeat(5000)}}();\n`,
        "src/binary.ts": randomBytes(64 * 1024),
      }),
    ),
    run(ctx, h) {
      const s = ctx.scan();
      const roles = ctx.report()?.scan?.files?.byRole ?? {};
      return [h.okScan(ctx, s, { allowAdapterErrors: true }), check("plik 2 MB oznaczony jako za duży", (roles.oversized ?? 0) >= 1, JSON.stringify(roles)), check("paczka .min.js oznaczona jako zminifikowana", (roles.minified ?? 0) >= 1, JSON.stringify(roles))];
    },
  },
  {
    id: "T08-gleboko",
    title: "120 poziomów katalogów",
    repo: one(base({ [`${Array.from({ length: 120 }, (_, i) => `d${i}`).join("/")}/deep.ts`]: "export const deep = 1;\n" })),
    run: (ctx, h) => [h.okScan(ctx, ctx.scan())],
  },
  {
    id: "T09-tysiace-plikow",
    title: "4000 małych plików (wydajność)",
    repo: one(
      base(
        Object.fromEntries(
          Array.from({ length: 4000 }, (_, i) => [`src/gen/m${i}.ts`, `export const m${i} = ${i};\nexport function f${i}(x: number): number {\n  return x + ${i};\n}\n`]),
        ),
      ),
    ),
    budgetMs: 240_000,
    run(ctx, h) {
      const s = ctx.scan();
      return [h.okScan(ctx, s), check("skan 4000 plików < 4 min", s.ms < 240_000, `${(s.ms / 1000).toFixed(1)} s`)];
    },
  },
  {
    id: "T10-pierscien-importow",
    title: "Cykl importów przez 60 plików",
    repo: one(
      base(
        Object.fromEntries(
          Array.from({ length: 60 }, (_, i) => [`src/ring/r${i}.ts`, `import { r${(i + 1) % 60} } from "./r${(i + 1) % 60}.js";\nexport const r${i} = (): number => (Math.random() > 2 ? r${(i + 1) % 60}() : ${i});\n`]),
        ),
      ),
    ),
    config: { entryPoints: ["src/**/*.ts"] },
    run(ctx, h) {
      const s = ctx.scan();
      const cycle = (ctx.report()?.findings ?? []).find((f) => f.kind === "cycle");
      return [h.okScan(ctx, s), check("cykl 60 plików wykryty jako jedna pętla", cycle?.locations?.length === 60, `lokacji: ${cycle?.locations?.length ?? 0}`)];
    },
  },
  {
    id: "T11-zepsuty-package-json",
    title: "package.json z błędem składni",
    repo: one({ ...base(), "package.json": '{ "name": "broken", "version": 1.0.0, }\n' }),
    run: (ctx, h) => [h.cleanExit(ctx.scan(), "skan z zepsutym package.json")],
  },
  {
    id: "T12-zly-config",
    title: "Konfiguracja: nieznany klucz, zły typ, zły JSON",
    repo: one(base()),
    setup(a) {
      writeFileSync(path.join(a.base, "unknown-key.json"), JSON.stringify({ entryPionts: ["src/index.ts"] }));
      writeFileSync(path.join(a.base, "bad-type.json"), JSON.stringify({ semantic: { threshold: "high" } }));
      writeFileSync(path.join(a.base, "bad-json.json"), "{ entryPoints: [src/index.ts] ");
    },
    run(ctx, h) {
      const out = [];
      for (const [file, needle] of [["unknown-key.json", "entryPionts"], ["bad-type.json", "threshold"], ["bad-json.json", ""]]) {
        const r = ctx.cli(["scan", ctx.repoDir, "--out", ctx.outDir, "--config", path.join(ctx.base, file)]);
        out.push(h.cleanExit(r, `config ${file}`));
        out.push(check(`config ${file}: kod 2 i nazwa problemu w komunikacie`, r.code === 2 && r.stderr.includes(needle), `kod ${r.code}: ${r.stderr.slice(0, 160)}`));
      }
      return out;
    },
  },
  {
    id: "T13-wyjscie-w-repo",
    title: "Domyślny katalog wyjścia .dustmap/ w repo",
    repo: one(base()),
    defaultOut: true,
    run(ctx, h) {
      const s = ctx.cli(["scan", "."]);
      const outside = ctx.breaches.flatMap((b) => b.split("; ")).filter((d) => !d.includes(".dustmap/"));
      ctx.breaches.length = 0;
      return [h.cleanExit(s, "skan z domyślnym wyjściem"), check("zapisy tylko pod .dustmap/", outside.length === 0, outside.join("; "))];
    },
  },
  {
    id: "T14-dwa-skany-naraz",
    title: "Dwa skany jednocześnie do tego samego katalogu",
    repo: one(base(Object.fromEntries(Array.from({ length: 200 }, (_, i) => [`src/p/p${i}.ts`, `export const p${i} = ${i};\n`])))),
    async run(ctx, h) {
      const [a, b] = await Promise.all([ctx.scanAsync(), ctx.scanAsync()]);
      return [h.cleanExit(a, "skan A"), h.cleanExit(b, "skan B"), h.validReport(ctx, "raport po wyścigu")];
    },
  },
  {
    id: "T15-usuniety-plik",
    title: "Plik śledzony przez git, usunięty z dysku",
    repo: { ...one(base({ "src/gone.ts": "export const gone = 1;\n" })), worktree: { "src/gone.ts": null } },
    run: (ctx, h) => [h.okScan(ctx, ctx.scan())],
  },
  {
    id: "T16-petla-symlinkow",
    title: "Dowiązanie symboliczne do katalogu nadrzędnego (pętla)",
    repo: one(base()),
    setup(a) {
      try {
        symlinkSync(path.join(a.repoDir, "src"), path.join(a.repoDir, "src", "loop"), "junction");
        return null;
      } catch (err) {
        return `nie da się utworzyć dowiązania: ${err.code}`;
      }
    },
    run: (ctx, h) => [h.okScan(ctx, ctx.scan())],
  },
  {
    id: "T17-smieci-ignorowane",
    title: "node_modules, .next, dist pełne plików (w .gitignore)",
    repo: one({ ...base(), ".gitignore": "node_modules/\n.next/\ndist/\n" }),
    setup(a) {
      for (const dir of ["node_modules/pkg", ".next/server", "dist"]) {
        mkdirSync(path.join(a.repoDir, dir), { recursive: true });
        for (let i = 0; i < 700; i++) writeFileSync(path.join(a.repoDir, dir, `j${i}.js`), `module.exports = ${i};\n`);
      }
    },
    run(ctx, h) {
      const s = ctx.scan();
      const total = ctx.report()?.scan?.files?.total;
      return [h.okScan(ctx, s), check("ignorowane śmieci nie trafiają do skanu", total !== undefined && total < 10, `plików w skanie: ${total}`)];
    },
  },
  {
    id: "T18-zepsute-wyjscie",
    title: "Uszkodzone decisions.yml i report.json w katalogu wyjścia",
    repo: one(base()),
    async run(ctx, h) {
      const out = [];
      ctx.scan();
      writeFileSync(path.join(ctx.outDir, "decisions.yml"), "::: not yaml [\n- {");
      out.push(h.cleanExit(ctx.scan(), "skan z uszkodzonym decisions.yml"));
      writeFileSync(path.join(ctx.outDir, "report.json"), '{"schema":"dustmap.report/v1","findings":[{');
      out.push(h.cleanExit(ctx.cli(["summary", "--out", ctx.outDir]), "summary z uszkodzonym report.json"));
      const mcp = await ctx.mcp();
      try {
        const r = await mcp.call("dustmap_summary", { out: ctx.outDir });
        out.push(check("MCP: uszkodzony raport → błąd, nie awaria", r.isError === true, r.text?.slice(0, 120)));
        const alive = await mcp.call("dustmap_guide", {});
        out.push(check("MCP żyje po błędzie", typeof alive.json?.guide === "string"));
      } finally {
        mcp.close();
      }
      return out;
    },
  },
  {
    id: "T19-mcp-zle-wywolania",
    title: "MCP: nieznane narzędzie, brak argumentów, zły odcisk, nieistniejący katalog",
    repo: one(base()),
    async run(ctx) {
      ctx.scan();
      const out = [];
      const mcp = await ctx.mcp();
      try {
        const cases = [
          ["dustmap_nope", {}],
          ["dustmap_show", {}],
          ["dustmap_show", { fingerprint: "ffffffffffffffff", out: ctx.outDir }],
          ["dustmap_summary", { out: path.join(ctx.base, "nie-ma-mnie") }],
          ["dustmap_decide", { fingerprint: "ffffffffffffffff", verdict: "delete", reason: "x".repeat(20), out: ctx.outDir }],
          ["dustmap_list", { out: ctx.outDir, limit: -5 }],
        ];
        for (const [tool, args] of cases) {
          const r = await mcp.call(tool, args);
          out.push(check(`${tool} ${JSON.stringify(args).slice(0, 60)} → błąd, nie awaria`, r.isError === true || Boolean(r.error), (r.text ?? r.error ?? "").slice(0, 120)));
        }
        const alive = await mcp.call("dustmap_guide", {});
        out.push(check("MCP żyje po serii złych wywołań", typeof alive.json?.guide === "string", mcp.stderr().slice(-200)));
      } finally {
        mcp.close();
      }
      return out;
    },
  },
  {
    id: "T20-zla-baza-diff",
    title: "Skan zmian względem nieistniejącej gałęzi",
    repo: one(base()),
    run(ctx, h) {
      const r = ctx.scan(["--diff", "origin/nie-ma-takiej"]);
      return [h.cleanExit(r, "diff ze złą bazą"), check("zła baza → kod 2 z nazwą bazy (kod 1 = „zapadka znalazła nowe”)", r.code === 2 && r.stderr.includes("nie-ma-takiej"), `kod ${r.code}: ${r.stderr.slice(0, 160)}`, "BUG-11")];
    },
  },
];
