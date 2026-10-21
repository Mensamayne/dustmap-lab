import { readFileSync } from "node:fs";
import path from "node:path";
import { check } from "../lib/expect.mjs";
import { pkg } from "./_kit.mjs";

const sumLoop = `export function totalPositive(values: number[]): number {
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (v > 0) {
      sum += v;
    }
  }
  return sum;
}
`;
const sumReduce = `export const addUpPositives = (numbers: readonly number[]): number =>
  numbers
    .filter((n) => n > 0)
    .reduce((acc, n) => acc + n, 0);

export function addUpPositivesOrZero(numbers?: readonly number[]): number {
  if (!numbers || numbers.length === 0) {
    return 0;
  }
  return addUpPositives(numbers);
}
`;
const sumRecursive = `export function positiveSumRec(xs: number[], at = 0): number {
  if (at >= xs.length) {
    return 0;
  }
  const head = xs[at] > 0 ? xs[at] : 0;
  const rest = positiveSumRec(xs, at + 1);
  return head + rest;
}
`;
const lastUserA = `type Part = { type: string; text?: string };
type Msg = { role: string; content: string | Part[] };

export function lastUserText(messages: Msg[]): string | undefined {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (m.role !== "user") {
      continue;
    }
    if (typeof m.content === "string") {
      return m.content.trim();
    }
    const parts = m.content.filter((p) => p.type === "text" && p.text).map((p) => p.text);
    return parts.join("\\n").trim();
  }
  return undefined;
}
`;
const lastUserB = `export const userTextFromHistory = (history: Array<{ role: string; content: unknown }>) => {
  const reversed = [...history].reverse();
  const userTurn = reversed.find((entry) => entry.role === "user");
  if (!userTurn) {
    return null;
  }
  const raw = userTurn.content;
  const text = typeof raw === "string" ? raw : String(raw ?? "");
  return text.trim();
};
`;
// Pair the current model does catch (Dustmap's own resolveCliOutputDir / resolveMcpOutputDir ≈ 0.90).
const resolveA = `import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

export function resolveCliOutputDir(cwd: string, out?: string): string {
  if (out) {
    return path.resolve(cwd, out);
  }
  const configFile = path.join(cwd, "app.config.json");
  const config = existsSync(configFile) ? JSON.parse(readFileSync(configFile, "utf8")) : {};
  const dir = typeof config.outputDir === "string" ? config.outputDir : ".cache";
  return path.resolve(cwd, dir);
}
`;
const resolveB = `import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

export function resolveMcpOutputDir(workingDir: string, override?: string): string {
  if (override) return resolve(workingDir, override);
  const cfgPath = join(workingDir, "app.config.json");
  let settings: { outputDir?: unknown } = {};
  if (existsSync(cfgPath)) settings = JSON.parse(readFileSync(cfgPath, "utf8"));
  return resolve(workingDir, typeof settings.outputDir === "string" ? settings.outputDir : ".cache");
}
`;
// Near-identical pair under the token-clone floor: the model links it, so BUG-07 labels get checked.
const twinA = `export function cliCacheDir(root: string, override?: string): string {
  if (override) {
    return root + "/" + override;
  }
  return root + "/.cache/cli";
}
`;
const twinB = `export function mcpCacheDir(root: string, override?: string): string {
  if (override) {
    return root + "/" + override;
  }
  return root + "/.cache/mcp";
}
`;
// DUST-05's own fixture: renamed-variable loops the model does link (exercises BUG-07 labels).
const loopTotalOf = "export function totalOf(values: number[]): number {\n  let sum = 0;\n  for (const value of values) {\n    if (value > 0) {\n      sum += value;\n    } else {\n      sum -= 1;\n    }\n  }\n  return sum + values.length;\n}\n";
const loopFoldSum = "export function foldSum(list: number[]): number {\n  let result = 0;\n  for (const item of list) {\n    if (item > 0) {\n      result += item;\n    } else {\n      result -= 1;\n    }\n  }\n  return result + list.length;\n}\n";
const loopAccumulate = "export function accumulate(nums: number[]): number {\n  let acc = 0;\n  for (const n of nums) {\n    if (n > 0) {\n      acc = acc + n;\n    } else {\n      acc = acc - 1;\n    }\n  }\n  return acc + nums.length;\n}\n";
const unrelated = `export function slugify(title: string): string {
  return title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

export function isoWeek(date: Date): number {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}
`;

export default {
  id: "03-ten-sam-sens",
  title: "Ten sam sens, inny kod (embeddingi)",
  about:
    "Prawdziwie różne implementacje tej samej logiki: suma dodatnich (pętla / reduce / rekurencja) i „ostatnia wiadomość użytkownika” (DUST-15 #1). Zwykłe porównanie tekstu ich nie widzi.",
  semantic: true,
  // EMB-08: the model package runs in-process; it must be installed in ~/.cache/dustmap/models (or DUSTMAP_MODELS_DIR).
  config: { entryPoints: ["src/**/*.ts"], semantic: { provider: "onnx", model: "dustmap-same-meaning-public", minTokens: 20 } },
  repo: {
    commits: [
      {
        message: "init",
        daysAgo: 10,
        files: {
          "package.json": pkg("lab-semantic"),
          "src/math/sum-loop.ts": sumLoop,
          "src/math/sum-reduce.ts": sumReduce,
          "src/math/sum-recursive.ts": sumRecursive,
          "src/chat/last-user.ts": lastUserA,
          "src/replay/user-text.ts": lastUserB,
          "src/util/text.ts": unrelated,
          "src/cli/resolve-out.ts": resolveA,
          "src/cli/cache-dir.ts": twinA,
          "src/stats/total-of.ts": loopTotalOf,
          "src/stats/fold-sum.ts": loopFoldSum,
          "src/stats/accumulate.ts": loopAccumulate,
          "src/mcp/cache-dir.ts": twinB,
          "src/mcp/resolve-out.ts": resolveB,
        },
      },
    ],
  },
  expect: [
    { type: "find", kind: "semantic-cluster", path: "src/cli/resolve-out.ts", alsoPath: "src/mcp/resolve-out.ts", why: "ta sama funkcja, inne nazwy i składnia", knownBug: "EMB-09 (model publiczny 0.68 < próg 0.82 dobrany pod jina — kalibracja)" },
    { type: "find", kind: "semantic-cluster", path: "src/cli/cache-dir.ts", alsoPath: "src/mcp/cache-dir.ts", why: "prawie identyczne bliźniaki z inną nazwą", knownBug: "EMB-09 (model publiczny 0.51 < próg 0.82 — kalibracja)" },
    { type: "find", kind: "semantic-cluster", path: "src/stats/total-of.ts", alsoPath: "src/stats/fold-sum.ts", why: "ta sama pętla z innymi nazwami (fixture DUST-05)" },
    { type: "find", kind: "semantic-cluster", path: "src/stats/total-of.ts", alsoPath: "src/stats/accumulate.ts", minLocations: 3, why: "trzy te same pętle (totalOf, foldSum, accumulate) = jedna grupa z 3 miejscami (EMB-08)" },
    // totalOf odejmuje 1 przy liczbie ≤ 0 i dodaje długość tablicy; totalPositive tylko sumuje dodatnie — inna logika,
    // którą model jina łączył (0.88), bo wygląda podobnie. Model EMB-06 je rozdziela (0.43).
    { type: "avoid", kind: "semantic-cluster", path: "src/stats/total-of.ts", alsoPath: "src/math/sum-loop.ts", why: "podobna pętla, inna logika (else odejmuje 1, wynik + długość)" },
    { type: "find", kind: "semantic-cluster", path: "src/math/sum-loop.ts", alsoPath: "src/math/sum-reduce.ts", why: "pętla vs reduce", knownBug: "EMB-09 (model publiczny 0.43 < próg 0.82 — kalibracja i dane „inny algorytm”)" },
    { type: "find", kind: "semantic-cluster", path: "src/math/sum-loop.ts", alsoPath: "src/math/sum-recursive.ts", why: "pętla vs rekurencja", knownBug: "EMB-09 (model publiczny 0.46 < próg 0.82 — kalibracja i dane „inny algorytm”)" },
    { type: "find", kind: "semantic-cluster", path: "src/chat/last-user.ts", alsoPath: "src/replay/user-text.ts", why: "dwa parsery ostatniej wiadomości (prawdziwy przypadek z Monorepo-A)", knownBug: "EMB-09 (model publiczny 0.46 < próg 0.82 — kalibracja i dane „inny algorytm”)" },
    { type: "avoid", kind: "semantic-cluster", path: "src/util/text.ts", why: "slugify / isoWeek nie są podobne do niczego" },
    { type: "avoid", kind: "clone-cluster", path: "src/math/", why: "to nie jest kopiuj-wklej po tokenach" },
  ],
  async steps(ctx) {
    // BUG-07: every location of a semantic cluster must carry its own function name and lines.
    const out = [];
    for (const f of (ctx.report()?.findings ?? []).filter((x) => x.kind === "semantic-cluster")) {
      const wrong = f.locations.filter((l) => {
        if (!l.symbol) return false;
        const text = readFileSync(path.join(ctx.repoDir, l.path), "utf8");
        return !new RegExp(`\\b${l.symbol}\\b`).test(text);
      });
      out.push(
        check(
          `grupa „po sensie” ${f.locations.map((l) => l.path).join(" + ")}: każde miejsce ma własną nazwę funkcji`,
          wrong.length === 0,
          wrong.map((l) => `${l.path}#${l.symbol} — tej nazwy nie ma w pliku (BUG-07)`).join("; "),
        ),
      );
    }
    return out;
  },
};
