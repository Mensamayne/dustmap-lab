#!/usr/bin/env node
/**
 * TORTURY — inputs meant to break Dustmap (see tortury/tortury.mjs). Exit 1 when any case crashes,
 * writes into the scanned repo, or reports OK with an invalid report.
 *
 *   node run-tortury.mjs            all cases
 *   node run-tortury.mjs T04 T14    only matching ids
 */
import { prepareScenario, scenarioContext } from "./lib/arena.mjs";
import { assertDustmapPresent, dustmapCommit, validateReport } from "./lib/dustmap.mjs";
import { check } from "./lib/expect.mjs";
import { printChecks, tally, writeResults } from "./lib/scoreboard.mjs";
import tortures from "./tortury/tortury.mjs";

assertDustmapPresent();
const filters = process.argv.slice(2);
const selected = tortures.filter((t) => filters.length === 0 || filters.some((f) => t.id.includes(f)));

const h = {
  /** Readable exit (0/1/2), no stack trace, no timeout. */
  cleanExit(r, label) {
    const why = r.timedOut ? "przekroczony czas" : r.crashed ? `awaria (kod ${r.code})` : "";
    return check(`${label}: czytelne zakończenie bez awarii`, !r.crashed && !r.timedOut, `${why} ${r.stderr.slice(0, 300)}`.trim());
  },
  validReport(ctx, label) {
    const bad = validateReport(ctx.report());
    return check(`${label}: raport zgodny z kontraktem`, bad.length === 0, bad.join("; "));
  },
  okScan(ctx, r, { allowAdapterErrors = false } = {}) {
    const errs = (ctx.report()?.scan?.tools ?? []).filter((t) => t.error);
    const parts = [this.cleanExit(r, "skan"), check("skan kończy się kodem 0", r.code === 0, r.stderr.slice(0, 300)), this.validReport(ctx, "skan")];
    if (!allowAdapterErrors) parts.push(check("adaptery bez błędów", errs.length === 0, errs.map((e) => `${e.name}: ${e.error.slice(0, 100)}`).join("; ")));
    return parts;
  },
};

console.log(`TORTURY · Dustmap ${dustmapCommit()} · ${selected.length} przypadków\n`);
const runs = [];
for (const t of selected) {
  const t0 = Date.now();
  let checks = [];
  let note = "";
  try {
    const a = prepareScenario("tortury", { ...t, config: t.config ?? { entryPoints: ["src/index.ts"] } });
    const skip = t.setup?.(a);
    if (skip) {
      note = `pominięte: ${skip}`;
    } else {
      const ctx = scenarioContext(a);
      checks = (await t.run(ctx, h)).flat();
      checks.push(check("repo nietknięte przez Dustmap (każde wywołanie)", ctx.breaches.length === 0, ctx.breaches.join(" | ")));
    }
  } catch (err) {
    checks.push(check("przypadek wykonany do końca", false, err instanceof Error ? err.message.slice(0, 300) : String(err)));
  }
  const ms = Date.now() - t0;
  const s = tally(checks);
  console.log(`${s.fail ? "❌" : note ? "⏭️" : "✅"} ${t.id} — ${t.title} · ${s.ok}/${checks.length} · ${(ms / 1000).toFixed(1)} s${note ? ` · ${note}` : ""}`);
  printChecks(checks);
  runs.push({ id: t.id, title: t.title, ms, checks, note });
}

const total = writeResults(
  "TORTURY",
  "Tortury — próby wywrócenia Dustmapa",
  "Dziwne, zepsute i wielkie wejścia. Zaliczone = brak awarii (czytelny kod wyjścia, bez śladu stosu), poprawny raport, gdy Dustmap mówi OK, i zero zapisów w skanowanym repo.",
  runs,
);
console.log(`\nWynik: ${total.ok} ✅ · ${total.fail} ❌ · ${total.known} 🟡 · ${total["fixed?"]} 🟢 → results/TORTURY.md`);
process.exit(total.fail > 0 ? 1 : 0);
