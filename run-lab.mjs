#!/usr/bin/env node
/**
 * LAB — planted dust with known truth. For every scenario: build a fresh git repo, scan it from the
 * outside, score findings against `expect`, run extra `steps`, and prove the repo was not touched.
 *
 *   node run-lab.mjs                 all scenarios
 *   node run-lab.mjs 03 07           only ids containing "03" or "07"
 */
import { readdirSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { prepareScenario, scenarioContext } from "./lib/arena.mjs";
import { assertDustmapPresent, dustmapCommit, labRoot, validateReport } from "./lib/dustmap.mjs";
import { check, checkExpectations } from "./lib/expect.mjs";
import { printChecks, tally, writeResults } from "./lib/scoreboard.mjs";

assertDustmapPresent();
const filters = process.argv.slice(2);
const dir = path.join(labRoot, "scenarios");
const files = readdirSync(dir)
  .filter((f) => /^\d\d-.*\.mjs$/.test(f))
  .filter((f) => filters.length === 0 || filters.some((x) => f.includes(x)))
  .sort();

console.log(`LAB · Dustmap ${dustmapCommit()} · ${files.length} scenariuszy\n`);
const runs = [];
for (const f of files) {
  const scenario = (await import(pathToFileURL(path.join(dir, f)).href)).default;
  const t0 = Date.now();
  const checks = [];
  let note = "";
  try {
    const a = prepareScenario("lab", scenario);
    const ctx = scenarioContext(a);
    const scan = ctx.scan();
    checks.push(check("skan bez awarii", !scan.crashed && scan.code === 0, `kod ${scan.code}${scan.timedOut ? " (przekroczony czas)" : ""}: ${scan.stderr.slice(0, 300)}`));
    note = `skan ${(scan.ms / 1000).toFixed(1)} s`;
    const report = ctx.report();
    const invalid = validateReport(report);
    checks.push(check("raport zgodny z kontraktem v1", invalid.length === 0, invalid.join("; ")));
    const tools = report?.scan?.tools ?? [];
    for (const t of tools.filter((x) => x.error)) checks.push(check(`adapter ${t.name} bez błędu`, false, t.error.slice(0, 200)));
    checks.push(...checkExpectations(report, scenario.expect ?? []));
    if (scenario.steps) checks.push(...(await scenario.steps(ctx)));
    checks.push(check("repo nietknięte przez Dustmap (każde wywołanie)", ctx.breaches.length === 0, ctx.breaches.join(" | ")));
  } catch (err) {
    checks.push(check("scenariusz wykonany do końca", false, err instanceof Error ? err.message.slice(0, 300) : String(err)));
  }
  const ms = Date.now() - t0;
  const t = tally(checks);
  console.log(`${t.fail ? "❌" : "✅"} ${scenario.id} — ${t.ok} ok, ${t.fail} porażek, ${t.known} znanych, ${t["fixed?"]} do zdjęcia · ${(ms / 1000).toFixed(1)} s`);
  printChecks(checks);
  runs.push({ id: scenario.id, title: scenario.title, ms, checks, note });
}

const total = writeResults(
  "LAB",
  "Lab — podłożony kurz ze znaną prawdą",
  "Każdy scenariusz to świeże repo z podłożonymi problemami i pułapkami. Dustmap ma znaleźć to, co podłożone, nie wpaść w pułapki i nie ruszyć ani jednego pliku repo.",
  runs,
);
console.log(`\nWynik: ${total.ok} ✅ · ${total.fail} ❌ · ${total.known} 🟡 · ${total["fixed?"]} 🟢 → results/LAB.md`);
process.exit(total.fail > 0 ? 1 : 0);
