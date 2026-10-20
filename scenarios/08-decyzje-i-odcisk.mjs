import { check } from "../lib/expect.mjs";
import { pkg } from "./_kit.mjs";

const helper = (padding) =>
  `${"// note\n".repeat(padding)}export function used(): number {\n  return 1;\n}\nexport function legacyFormatter(v: number): string {\n  return v.toFixed(3);\n}\n`;

export default {
  id: "08-decyzje-i-odcisk",
  title: "Decyzje, stały odcisk znaleziska i zapadka",
  about:
    "„Zostaw” wycisza znalezisko. Przesunięcie kodu o 10 linii nie może go przywrócić (odcisk z treści, nie z numeru linii). Zmiana treści — musi. Zapadka: stare znaleziska nie blokują, nowe tak.",
  config: { entryPoints: ["src/index.ts"] },
  repo: {
    commits: [
      {
        message: "init",
        daysAgo: 8,
        files: {
          "package.json": pkg("lab-decisions"),
          "src/index.ts": 'import { used } from "./helpers.js";\nexport const main = () => used();\n',
          "src/helpers.ts": helper(0),
        },
      },
    ],
  },
  expect: [{ type: "find", kind: "unused-export", path: "src/helpers.ts", symbol: "legacyFormatter", why: "cel decyzji" }],
  async steps(ctx) {
    const out = [];
    const target = ctx.report().findings.find((f) => f.locations.some((l) => l.symbol === "legacyFormatter"));
    if (!target) return [check("jest znalezisko do decyzji", false)];
    const fp = target.fingerprint;

    const short = ctx.cli(["decide", fp, "keep", "--reason", "za krótko", "--out", ctx.outDir]);
    out.push(check("decyzja z powodem < 10 znaków odrzucona", short.code === 2, `kod ${short.code}`));
    const ok = ctx.cli(["decide", fp, "keep", "--reason", "Formatter for the legacy CSV export, called by name.", "--out", ctx.outDir]);
    out.push(check("decyzja keep zapisana", ok.code === 0, ok.stderr.slice(0, 200)));

    ctx.scan();
    out.push(check("po skanie wyciszone znalezisko znika z mapy", !ctx.report().findings.some((f) => f.fingerprint === fp)));

    ctx.commit({ "src/helpers.ts": helper(10) }, "shift code down 10 lines");
    ctx.scan();
    const shifted = ctx.report().findings.find((f) => f.locations.some((l) => l.symbol === "legacyFormatter"));
    out.push(check("przesunięcie o 10 linii nie przywraca wyciszonego znaleziska", !shifted, shifted ? `wróciło z odciskiem ${shifted.fingerprint}` : ""));

    ctx.commit({ "src/helpers.ts": helper(10).replace("toFixed(3)", "toFixed(4)") }, "change body");
    ctx.scan();
    const changed = ctx.report().findings.find((f) => f.locations.some((l) => l.symbol === "legacyFormatter"));
    out.push(check("zmiana treści przywraca znalezisko (nowy odcisk)", Boolean(changed) && changed.fingerprint !== fp, changed ? "" : "odcisk martwego kodu liczony z nazwy, nie z treści", "BUG-08"));

    const base = ctx.cli(["ratchet", "--update-baseline", "--out", ctx.outDir]);
    out.push(check("zapadka: zapis bazy", base.code === 0, base.stderr.slice(0, 200)));
    const clean = ctx.cli(["ratchet", "--out", ctx.outDir]);
    out.push(check("zapadka: bez nowych znalezisk kod 0", clean.code === 0, clean.stdout.slice(0, 200)));
    ctx.commit({ "src/brand-new-dead.ts": "export function brandNew(): number {\n  return 7;\n}\n" }, "new dead file");
    ctx.scan();
    const dirty = ctx.cli(["ratchet", "--out", ctx.outDir]);
    out.push(check("zapadka: nowe martwe pliki → kod 1", dirty.code === 1, `kod ${dirty.code}: ${dirty.stdout.slice(0, 200)}`));
    return out;
  },
};
