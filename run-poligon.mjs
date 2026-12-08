#!/usr/bin/env node
/**
 * POLIGON — Dustmap on real repos, the way a newcomer would use it: clone (read-only source),
 * `dustmap init`, full scan, second scan (cache), diff scan, MCP summary. No ground truth here:
 * we measure health (crashes, adapter errors, time, response size, invariants) and write a sample of
 * confident findings per repo to rate by hand (results/poligon/<name>-do-oceny.md).
 *
 *   node run-poligon.mjs                 all non-heavy targets
 *   node run-poligon.mjs dustmap         only these (names from poligon/targets.json)
 *   node run-poligon.mjs --ciezkie       include heavy targets
 *   node run-poligon.mjs --semantic      also run the slow local embedding pass
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { assertDustmapPresent, cli, cliJson, dustmapCommit, labConfig, labRoot, mcpSession, readReport, validateReport } from "./lib/dustmap.mjs";
import { check } from "./lib/expect.mjs";
import { diffSnapshots, freshDir, git, snapshotTree } from "./lib/repo.mjs";
import { printChecks, tally, writeResults } from "./lib/scoreboard.mjs";

assertDustmapPresent();
const argv = process.argv.slice(2);
const heavy = argv.includes("--ciezkie");
const semantic = argv.includes("--semantic");
const names = argv.filter((a) => !a.startsWith("--"));
// Your own targets live in poligon/targets.json (git-ignored); without it the public example runs.
const targetsFile = ["targets.json", "targets.example.json"].map((f) => path.join(labRoot, "poligon", f)).find((f) => existsSync(f));
const spec = JSON.parse(readFileSync(targetsFile, "utf8"));
const targets = spec.targets.filter((t) => (names.length ? names.includes(t.name) : heavy || !t.heavy));

/** The source repo must look exactly the same after we are done (HEAD, status). */
function sourceState(dir) {
  return { head: git(dir, ["rev-parse", "HEAD"]), status: git(dir, ["status", "--porcelain=v1"]) };
}

function sampleForReview(report, n = 15) {
  const high = report.findings.filter((f) => f.confidence === "high");
  const byKind = new Map();
  for (const f of high) byKind.set(f.kind, [...(byKind.get(f.kind) ?? []), f]);
  const picked = [];
  // Round-robin across kinds so one noisy kind does not fill the sample.
  while (picked.length < n && [...byKind.values()].some((l) => l.length)) {
    for (const list of byKind.values()) if (list.length && picked.length < n) picked.push(list.shift());
  }
  return picked;
}

function reviewSheet(t, sha, report, sample) {
  const lines = [
    `# Do oceny — ${t.name} @ \`${sha.slice(0, 12)}\``,
    "",
    `${t.about}. Próbka ${sample.length} znalezisk z pewnością **high** (po równo z każdego rodzaju). Przy każdym zaznacz jedno: **prawda** (realny problem), **fałsz** (Dustmap się myli), **celowe** (świadomy wzorzec). Ocenione wpisy przenieś do zbioru prawdy.`,
    "",
  ];
  for (const f of sample) {
    const where = f.locations.slice(0, 4).map((l) => `\`${l.path}${l.startLine ? `:${l.startLine}` : ""}${l.symbol ? `#${l.symbol}` : ""}\``).join(", ");
    lines.push(`- [ ] prawda · [ ] fałsz · [ ] celowe — **${f.kind}** ${where}`);
    lines.push(`  - dowód: ${f.evidence.map((e) => `${e.label}=${String(e.value).slice(0, 80)}`).join("; ")}`);
    lines.push(`  - odcisk: \`${f.fingerprint}\``);
  }
  return `${lines.join("\n")}\n`;
}

console.log(`POLIGON · Dustmap ${dustmapCommit()} · ${targets.length} repo${semantic ? " · z embeddingami" : ""}\n`);
const runs = [];
const stats = [];
for (const t of targets) {
  const t0 = Date.now();
  const checks = [];
  let note = "";
  const src = path.resolve(labRoot, t.path);
  if (!existsSync(path.join(src, ".git"))) {
    runs.push({ id: t.name, title: t.about, ms: 0, checks: [], note: `pominięte: brak repo w ${src}` });
    console.log(`⏭️ ${t.name} — brak repo w ${src}`);
    continue;
  }
  try {
    const before = sourceState(src);
    const base = freshDir(path.join(labRoot, "arena", "poligon", t.name));
    const repo = path.join(base, "repo");
    const out = path.join(base, "out");
    git(base, ["clone", "--quiet", "--no-hardlinks", src, repo]);
    const sha = git(repo, ["rev-parse", "HEAD"]);
    const commits = Number(git(repo, ["rev-list", "--count", "HEAD"]));

    const init = cli(["init", repo], { cwd: repo });
    checks.push(check("init bez awarii", !init.crashed && init.code === 0, init.stderr.slice(0, 200)));
    const cfgPath = path.join(repo, "dustmap.config.json");
    if (existsSync(cfgPath)) {
      const cfg = JSON.parse(readFileSync(cfgPath, "utf8"));
      if (!semantic) cfg.semantic = { ...(cfg.semantic ?? {}), provider: "none" };
      writeFileSync(cfgPath, `${JSON.stringify(cfg, null, 2)}\n`);
    }
    const snap = snapshotTree(repo);

    const first = cli(["scan", repo, "--out", out], { cwd: repo, timeoutMs: labConfig.timeouts.scanMs * 3 });
    checks.push(check("pełny skan bez awarii", !first.crashed && first.code === 0, `${first.timedOut ? "przekroczony czas " : ""}${first.stderr.slice(0, 300)}`));
    const report = readReport(out);
    const invalid = validateReport(report);
    checks.push(check("raport zgodny z kontraktem", invalid.length === 0, invalid.join("; ")));
    for (const tool of (report?.scan?.tools ?? []).filter((x) => x.error)) {
      checks.push(check(`adapter ${tool.name} bez błędu`, false, tool.error.slice(0, 200)));
    }
    const second = cli(["scan", repo, "--out", out], { cwd: repo, timeoutMs: labConfig.timeouts.scanMs * 3 });
    checks.push(check("drugi skan (cache) bez awarii", !second.crashed && second.code === 0));
    checks.push(check("drugi skan bez zmian ≤ 25% czasu pierwszego (cache działa)", second.ms <= Math.max(first.ms * 0.25, 5000), `${(first.ms / 1000).toFixed(1)} s → ${(second.ms / 1000).toFixed(1)} s`));

    let diffMs = null;
    const mapText = existsSync(path.join(out, "report.json")) ? readFileSync(path.join(out, "report.json"), "utf8") : "";
    if (commits > 5) {
      const diff = cli(["scan", repo, "--out", out, "--diff", "HEAD~5"], { cwd: repo, timeoutMs: labConfig.timeouts.scanMs * 3 });
      diffMs = diff.ms;
      checks.push(check("skan zmian (HEAD~5) bez awarii", !diff.crashed && diff.code === 0, diff.stderr.slice(0, 200)));
      checks.push(check("mapa (report.json) bajt w bajt ta sama po skanie zmian", readFileSync(path.join(out, "report.json"), "utf8") === mapText));
    }

    const mcp = await mcpSession(repo);
    try {
      for (const [tool, args] of [["dustmap_summary", { out }], ["dustmap_list", { out, limit: 50 }], ["dustmap_list", { out, category: "dead-code", minConfidence: "high", limit: 50 }]]) {
        const r = await mcp.call(tool, args);
        checks.push(check(`MCP ${tool}${args.minConfidence ? " (high)" : ""} ≤ 32 KiB i bez błędu`, !r.isError && r.bytes <= labConfig.mcpMaxResponseBytes, `${r.bytes} B ${r.isError ? r.text?.slice(0, 100) : ""}`));
      }
    } finally {
      mcp.close();
    }
    const summary = cliJson(["summary", "--out", out], { cwd: repo });
    checks.push(check("summary: raport aktualny względem HEAD klonu", summary.json?.stale === false, `stale=${JSON.stringify(summary.json?.stale)}`));

    const touched = diffSnapshots(snap, snapshotTree(repo));
    checks.push(check("klon nietknięty przez skany", touched.length === 0, touched.slice(0, 5).join("; ")));
    const after = sourceState(src);
    checks.push(check("repo źródłowe nietknięte (HEAD, status)", after.head === before.head && after.status === before.status));

    const sample = report ? sampleForReview(report) : [];
    mkdirSync(path.join(labRoot, "results", "poligon"), { recursive: true });
    if (report) writeFileSync(path.join(labRoot, "results", "poligon", `${t.name}-do-oceny.md`), reviewSheet(t, sha, report, sample));

    const byCat = report?.summary?.byCategory ?? {};
    const high = (report?.findings ?? []).filter((f) => f.confidence === "high").length;
    stats.push({ name: t.name, sha: sha.slice(0, 12), commits, files: report?.scan?.files, byCat, total: report?.findings?.length ?? 0, high, firstMs: first.ms, secondMs: second.ms, diffMs });
    note = `${report?.scan?.files?.total ?? "?"} plików · ${report?.findings?.length ?? "?"} znalezisk (${high} high) · ${(first.ms / 1000).toFixed(0)} s`;
  } catch (err) {
    checks.push(check("repo przeszło cały przebieg", false, err instanceof Error ? err.message.slice(0, 300) : String(err)));
  }
  const ms = Date.now() - t0;
  const s = tally(checks);
  console.log(`${s.fail ? "❌" : "✅"} ${t.name} — ${s.ok}/${checks.length} · ${note} · ${(ms / 1000).toFixed(0)} s`);
  printChecks(checks);
  runs.push({ id: t.name, title: t.about, ms, checks, note });
}

const total = writeResults(
  "POLIGON",
  "Poligon — Dustmap na prawdziwych repo",
  "Klon (źródło tylko do odczytu) → `dustmap init` → pełny skan → drugi skan (cache) → skan zmian → MCP. Bez zbioru prawdy: mierzymy zdrowie narzędzia. Trafność ocenia się ręcznie w `results/poligon/*-do-oceny.md`.",
  runs,
);
if (stats.length) {
  const rows = stats.map((s) => {
    const cats = ["dead-code", "duplicate", "semantic-duplicate", "refactor-signal", "structure"].map((c) => s.byCat[c] ?? 0).join(" / ");
    const roles = s.files ? `${s.files.byRole?.source ?? 0} / ${s.files.byRole?.test ?? 0} / ${s.files.total}` : "?";
    return `| ${s.name} | \`${s.sha}\` | ${s.commits} | ${roles} | ${s.total} (${s.high} high) | ${cats} | ${(s.firstMs / 1000).toFixed(1)} s | ${(s.secondMs / 1000).toFixed(1)} s | ${s.diffMs === null ? "—" : `${(s.diffMs / 1000).toFixed(1)} s`} |`;
  });
  const extra = [
    "",
    "## Liczby",
    "",
    "| Repo | Commit | Commitów | Pliki: źródło / test / razem | Znaleziska | martwy / kopie / sens / przebudowa / struktura | 1. skan | 2. skan | skan zmian |",
    "|---|---|--:|---|---|---|--:|--:|--:|",
    ...rows,
    "",
  ].join("\n");
  writeFileSync(path.join(labRoot, "results", "POLIGON.md"), readFileSync(path.join(labRoot, "results", "POLIGON.md"), "utf8") + extra);
}
console.log(`\nWynik: ${total.ok} ✅ · ${total.fail} ❌ · ${total.known} 🟡 · ${total["fixed?"]} 🟢 → results/POLIGON.md`);
process.exit(total.fail > 0 ? 1 : 0);
