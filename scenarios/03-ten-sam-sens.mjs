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
  config: { entryPoints: ["src/**/*.ts"], semantic: { provider: "local", minTokens: 20 } },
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
        },
      },
    ],
  },
  expect: [
    { type: "find", kind: "semantic-cluster", path: "src/math/sum-loop.ts", alsoPath: "src/math/sum-reduce.ts", why: "pętla vs reduce", knownBug: "EMB (model: 0.66 < próg 0.82)" },
    { type: "find", kind: "semantic-cluster", path: "src/math/sum-loop.ts", alsoPath: "src/math/sum-recursive.ts", why: "pętla vs rekurencja", knownBug: "EMB (model: brak pary)" },
    { type: "find", kind: "semantic-cluster", path: "src/chat/last-user.ts", alsoPath: "src/replay/user-text.ts", why: "dwa parsery ostatniej wiadomości (prawdziwy przypadek z Monorepo-A)", knownBug: "EMB (model: 0.68 < próg 0.82)" },
    { type: "avoid", kind: "semantic-cluster", path: "src/util/text.ts", why: "slugify / isoWeek nie są podobne do niczego" },
    { type: "avoid", kind: "clone-cluster", path: "src/math/", why: "to nie jest kopiuj-wklej po tokenach" },
  ],
  async steps(ctx) {
    // BUG-07: every location of a semantic cluster must carry its own function name and lines.
    const out = [];
    for (const f of (ctx.report()?.findings ?? []).filter((x) => x.kind === "semantic-cluster")) {
      for (const l of f.locations) {
        if (!l.symbol) continue;
        const text = readFileSync(path.join(ctx.repoDir, l.path), "utf8");
        out.push(
          check(
            `nazwa ${l.path}#${l.symbol} istnieje w tym pliku`,
            new RegExp(`\\b${l.symbol}\\b`).test(text),
            "etykieta wzięta z innej funkcji",
            "BUG-07",
          ),
        );
      }
    }
    return out;
  },
};
