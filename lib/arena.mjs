/**
 * One isolated arena per scenario: arena/<group>/<id>/{repo, out, dustmap.config.json}. Config and
 * output live outside the scanned repo, so any write into `repo/` is a Dustmap invariant breach.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { cli, cliAsync, cliJson, labConfig, labRoot, mcpSession, readReport } from "./dustmap.mjs";
import { buildRepo, diffSnapshots, freshDir, git, snapshotTree } from "./repo.mjs";

/** Semantic analysis is slow (local model on CPU); only scenarios that ask for it pay the cost. */
/** Semantic layer off unless the scenario asks for it; models are the maintainer's own unless the scenario names others. */
function withSemanticChoice(cfg, semantic) {
  const out = structuredClone(cfg ?? {});
  out.semantic = semantic ? { model: labConfig.models.semantic, ...(out.semantic ?? {}) } : { ...(out.semantic ?? {}), provider: "none" };
  out.judge = out.judge ?? labConfig.models.judge;
  return out;
}

export function prepareScenario(group, scenario) {
  const base = freshDir(path.join(labRoot, "arena", group, scenario.id));
  const a = {
    base,
    repoDir: path.join(base, "repo"),
    outDir: path.join(base, "out"),
    configPath: path.join(base, "dustmap.config.json"),
  };
  buildRepo(a.repoDir, scenario.repo);
  if (scenario.useInit) {
    // init is the one sanctioned write into the repo: it creates dustmap.config.json there.
    const init = cli(["init", a.repoDir]);
    if (init.code !== 0) throw new Error(`dustmap init: kod ${init.code}: ${init.stderr}`);
    const p = path.join(a.repoDir, "dustmap.config.json");
    const cfg = withSemanticChoice(JSON.parse(readFileSync(p, "utf8")), scenario.semantic);
    writeFileSync(p, `${JSON.stringify(cfg, null, 2)}\n`);
    git(a.repoDir, ["add", "-A"]);
    git(a.repoDir, ["commit", "-q", "-m", "dustmap init"]);
    a.configPath = null;
  } else if (scenario.defaultOut) {
    // Behave like a user in their repo: no --config, no --out, everything under <repo>/.dustmap.
    a.configPath = null;
    a.outDir = path.join(a.repoDir, ".dustmap");
  } else {
    writeFileSync(a.configPath, `${JSON.stringify(withSemanticChoice(scenario.config, scenario.semantic), null, 2)}\n`);
  }
  return a;
}

/**
 * Context handed to scenario `steps`: everything goes through the CLI / MCP, never internals.
 * Every Dustmap call is wrapped in a before/after snapshot of the repo; `breaches` collects any write.
 */
export function scenarioContext(a) {
  const configArgs = a.configPath ? ["--config", a.configPath] : [];
  const breaches = [];
  const guarded = (label, fn) => {
    const before = snapshotTree(a.repoDir);
    const result = fn();
    const diff = diffSnapshots(before, snapshotTree(a.repoDir));
    if (diff.length) breaches.push(`${label}: ${diff.slice(0, 3).join("; ")}`);
    return result;
  };
  let tick = 0;
  return {
    base: a.base,
    repoDir: a.repoDir,
    outDir: a.outDir,
    breaches,
    // Unguarded on purpose: concurrent calls cannot share one before/after snapshot.
    scanAsync: (extra = []) => cliAsync(["scan", a.repoDir, "--out", a.outDir, ...configArgs, ...extra], { cwd: a.repoDir }),
    scan: (extra = []) =>
      guarded(`scan ${extra.join(" ")}`.trim(), () =>
        cli(["scan", a.repoDir, "--out", a.outDir, ...configArgs, ...extra], { timeoutMs: labConfig.timeouts.scanMs }),
      ),
    cli: (args, opts = {}) => guarded(args[0], () => cli(args, { cwd: a.repoDir, ...opts })),
    cliJson: (args, opts = {}) => guarded(args[0], () => cliJson(args, { cwd: a.repoDir, ...opts })),
    report: (kind = "full") => readReport(a.outDir, kind),
    git: (args) => git(a.repoDir, args),
    commit(files, message) {
      for (const [rel, body] of Object.entries(files)) {
        const abs = path.join(a.repoDir, rel);
        mkdirSync(path.dirname(abs), { recursive: true });
        writeFileSync(abs, body);
      }
      git(a.repoDir, ["add", "-A"]);
      const when = new Date(Date.now() - 60_000 + ++tick * 1000).toISOString();
      git(a.repoDir, ["commit", "-q", "-m", message], { GIT_AUTHOR_DATE: when, GIT_COMMITTER_DATE: when });
    },
    async mcp() {
      const before = snapshotTree(a.repoDir);
      const session = await mcpSession(a.repoDir);
      return {
        ...session,
        close() {
          session.close();
          const diff = diffSnapshots(before, snapshotTree(a.repoDir));
          if (diff.length) breaches.push(`MCP: ${diff.slice(0, 3).join("; ")}`);
        },
      };
    },
  };
}
