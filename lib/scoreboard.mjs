/**
 * Persist run results: raw JSON under results/raw/ (ignored) and a short Polish scoreboard
 * under results/<name>.md (tracked), so progress over time is visible in git history.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { dustmapCommit, labRoot } from "./dustmap.mjs";

const ICON = { ok: "✅", fail: "❌", known: "🟡", "fixed?": "🟢" };

export function tally(checks) {
  const t = { ok: 0, fail: 0, known: 0, "fixed?": 0 };
  for (const c of checks) t[c.status]++;
  return t;
}

export function printChecks(checks) {
  for (const c of checks) {
    if (c.status === "ok") continue;
    console.log(`    ${ICON[c.status]} ${c.label} — ${c.detail}`);
  }
}

export function writeResults(name, title, intro, runs) {
  const at = new Date().toISOString();
  const rawDir = path.join(labRoot, "results", "raw");
  mkdirSync(rawDir, { recursive: true });
  writeFileSync(path.join(rawDir, `${name}-${at.replace(/[:.]/g, "-")}.json`), JSON.stringify({ at, runs }, null, 2));

  const all = runs.flatMap((r) => r.checks);
  const t = tally(all);
  const lines = [
    `# ${title}`,
    "",
    intro,
    "",
    `**Przebieg:** ${at.slice(0, 16).replace("T", " ")} UTC · **Dustmap:** \`${dustmapCommit()}\``,
    "",
    `**Wynik:** ${t.ok} ✅ zgodnie z oczekiwaniem · ${t.fail} ❌ porażek · ${t.known} 🟡 znanych błędów · ${t["fixed?"]} 🟢 znany błąd już nie występuje (sprawdź i zdejmij oznaczenie)`,
    "",
    "| Scenariusz | ✅ | ❌ | 🟡 | 🟢 | Czas | Uwagi |",
    "|---|--:|--:|--:|--:|--:|---|",
  ];
  for (const r of runs) {
    const s = tally(r.checks);
    lines.push(
      `| ${r.id} — ${r.title} | ${s.ok} | ${s.fail} | ${s.known} | ${s["fixed?"]} | ${(r.ms / 1000).toFixed(1)} s | ${(r.note ?? "").replace(/\|/g, "/")} |`,
    );
  }
  const problems = runs.flatMap((r) => r.checks.filter((c) => c.status !== "ok").map((c) => ({ id: r.id, ...c })));
  if (problems.length) {
    lines.push("", "## Co nie przeszło", "");
    for (const p of problems) {
      lines.push(`- ${ICON[p.status]} **${p.id}** · ${p.label} — ${p.detail}${p.why ? ` _(${p.why})_` : ""}`);
    }
  }
  lines.push("");
  mkdirSync(path.join(labRoot, "results"), { recursive: true });
  writeFileSync(path.join(labRoot, "results", `${name}.md`), lines.join("\n"));
  return t;
}
