import { readFileSync } from "node:fs";
import path from "node:path";
import { check } from "../lib/expect.mjs";
import { pkg } from "./_kit.mjs";

export default {
  id: "07-mapa-i-zmiany",
  title: "Mapa całego repo kontra skan samych zmian",
  about:
    "Regresja BUG-03: skan zmian nie może ruszyć mapy (report.json). MCP bez bazy ma porównać od commitu mapy, więc łapie wszystkie commity od mapy, nie tylko ostatni.",
  config: { entryPoints: ["src/index.ts"] },
  repo: {
    commits: [
      {
        message: "init",
        daysAgo: 5,
        files: {
          "package.json": pkg("lab-diff"),
          "src/index.ts": 'import { keep } from "./keep.js";\nexport const main = () => keep;\n',
          "src/keep.ts": "export const keep = 1;\n",
          "src/old-dead.ts": "export const oldDead = 1;\n",
        },
      },
    ],
  },
  expect: [{ type: "find", kind: "unused-file", path: "src/old-dead.ts", why: "znalezisko z mapy" }],
  async steps(ctx) {
    const out = [];
    const mapFile = path.join(ctx.outDir, "report.json");
    const mapBytes = readFileSync(mapFile, "utf8");
    const mapCount = ctx.report().findings.length;

    ctx.commit({ "src/new-dead-1.ts": "export const newDead1 = 1;\n" }, "first change");
    ctx.commit({ "src/new-dead-2.ts": "export const newDead2 = 2;\n" }, "second change");

    const diff = ctx.scan(["--diff", "HEAD~2"]);
    out.push(check("skan zmian kończy się kodem 0", diff.code === 0, diff.stderr.slice(0, 200)));
    out.push(check("mapa (report.json) bajt w bajt ta sama po skanie zmian", readFileSync(mapFile, "utf8") === mapBytes));
    const dr = ctx.report("diff");
    const diffPaths = new Set((dr?.findings ?? []).flatMap((f) => f.locations.map((l) => l.path)));
    out.push(check("raport zmian zawiera oba nowe martwe pliki", diffPaths.has("src/new-dead-1.ts") && diffPaths.has("src/new-dead-2.ts"), [...diffPaths].join(", ")));
    out.push(check("raport zmian nie zawiera nietkniętego starego pliku", !diffPaths.has("src/old-dead.ts")));

    const summary = ctx.cliJson(["summary", "--out", ctx.outDir]);
    out.push(check("summary domyślnie pokazuje pełną mapę", summary.json?.findingCount === mapCount, `findingCount=${summary.json?.findingCount}, mapa=${mapCount}`));
    out.push(check("summary mówi, że mapa jest nieaktualna", summary.json?.stale === true));

    const mcp = await ctx.mcp();
    try {
      const scan = await mcp.call("dustmap_scan", { out: ctx.outDir });
      out.push(check("MCP dustmap_scan bez bazy bierze commit mapy", scan.json?.baseRefFrom === "map-commit", JSON.stringify({ baseRef: scan.json?.baseRef, from: scan.json?.baseRefFrom })));
      out.push(check("MCP skan zmian obejmuje oba commity od mapy", scan.json?.filesScanned >= 2, `filesScanned=${scan.json?.filesScanned}`));
      out.push(check("mapa nadal nietknięta po skanie MCP", readFileSync(mapFile, "utf8") === mapBytes));
      const stale = await mcp.call("dustmap_summary", { out: ctx.outDir });
      out.push(check("nieaktualna mapa → next każe pełny skan", stale.json?.next?.[0]?.args?.mode === "full", JSON.stringify(stale.json?.next?.[0])));
    } finally {
      mcp.close();
    }
    return out;
  },
};
