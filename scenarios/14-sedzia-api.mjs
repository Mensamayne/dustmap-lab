import { createServer } from "node:http";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { check } from "../lib/expect.mjs";
import { cliAsync } from "../lib/dustmap.mjs";
import { pkg } from "./_kit.mjs";

// V1 (V1-01, V1-02, V1-04): one setting picks the pair judge — a model package, an OpenAI-compatible API,
// the Anthropic API or none. A fake API on loopback (no network) confirms one copy and rejects the other.

// The same job twice, other constants: confirmed → high.
const gross = (name, rate) => `export function ${name}(net: number, qty: number) {
  if (!Number.isFinite(net) || net < 0) throw new Error("bad net price");
  const unit = Math.round(net * (1 + ${rate}) * 100) / 100;
  const total = Math.round(unit * qty * 100) / 100;
  return { unit, total, rate: ${rate} };
}
`;
// One skeleton, other jobs (two flags of a command line): rejected — the copy is certain, so it stays medium with the verdict.
const flag = (name, flagName) => `export function ${name}(argv: string[]): string | undefined {
  const inline = argv.find((a) => a.startsWith("${flagName}="));
  if (inline) return inline.slice("${flagName}=".length);
  const at = argv.indexOf("${flagName}");
  if (at >= 0 && argv[at + 1]) return argv[at + 1];
  return undefined;
}
`;

const SECRET = "lab-secret-judge-key";

/** A fake judge API: OpenAI chat completions and Anthropic messages, the verdict chosen by the code it reads. */
function fakeJudgeServer() {
  const calls = [];
  const server = createServer((req, res) => {
    let body = "";
    req.on("data", (d) => (body += d));
    req.on("end", () => {
      const json = JSON.parse(body || "{}");
      const prompt = (json.messages ?? []).map((m) => m.content).join("\n");
      calls.push({ path: req.url, key: req.headers["x-api-key"] ?? req.headers.authorization ?? "", model: json.model, system: json.system ?? "" });
      const verdict = prompt.includes("--archive")
        ? { label: "pattern", confidence: 0.9, reason: "Same parser shape, other flag." }
        : { label: "same", confidence: 0.95, reason: "Both price a line with tax." };
      const text = JSON.stringify(verdict);
      const reply = req.url.endsWith("/v1/messages") ? { content: [{ type: "text", text }] } : { choices: [{ message: { content: text } }] };
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify(reply));
    });
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve({ server, calls, url: `http://127.0.0.1:${server.address().port}` })));
}

const files = {
  "package.json": pkg("lab-judge-api"),
  "src/price/gross-pl.ts": gross("grossPl", "0.23"),
  "src/price/gross-de.ts": gross("grossDe", "0.19"),
  "src/cli/archive.ts": flag("archiveFlag", "--archive"),
  "src/cli/release.ts": flag("releaseFlag", "--release-id"),
};

const copyOf = (report, p) => (report?.findings ?? []).find((f) => f.kind === "exact-clone" && f.locations.some((l) => l.path === p));

export default {
  id: "14-sedzia-api",
  title: "Wymienny sędzia: brak / API OpenAI / API Anthropic, bez sieci (V1)",
  about:
    "Dwie kopie „ten sam kod, inne stałe”: ceny z podatkiem (ta sama robota) i dwa parsery flag (ten sam szkielet, inna robota). Bez sędziego obie są medium. Fałszywe API na loopbacku (format OpenAI i Anthropic) potwierdza pierwszą (high) i odrzuca drugą (zostaje medium — kopia tekstu jest pewna — z werdyktem „wspólny wzorzec” i powodem). Ponowny skan nie pyta API (pamięć ocen). Klucz trafia tylko do API, nigdy do raportu. Zdalne API bez klucza = jasny błąd, skan nie pada.",
  config: { entryPoints: ["src/**/*.ts"], judge: { provider: "none" } },
  repo: { commits: [{ message: "init", daysAgo: 3, files }] },
  expect: [
    { type: "find", kind: "exact-clone", path: "src/price/gross-pl.ts", alsoPath: "src/price/gross-de.ts", minConfidence: "medium", why: "ten sam kod, inne stałe" },
    { type: "find", kind: "exact-clone", path: "src/cli/archive.ts", alsoPath: "src/cli/release.ts", minConfidence: "medium", why: "ten sam szkielet, inne stałe" },
  ],
  async steps(ctx) {
    const out = [];
    const base = ctx.report();
    out.push(
      check(
        "bez sędziego (none): obie grupy medium, bez werdyktu i bez wpisu sędziego",
        [copyOf(base, "src/price/gross-pl.ts"), copyOf(base, "src/cli/archive.ts")].every((f) => f?.confidence === "medium" && !f.judgement && !f.evidence.some((e) => e.label === "judge")),
        JSON.stringify([copyOf(base, "src/price/gross-pl.ts"), copyOf(base, "src/cli/archive.ts")].map((f) => [f?.confidence, f?.judgement])),
      ),
    );

    const fake = await fakeJudgeServer();
        const cfgBase = JSON.parse(readFileSync(path.join(ctx.base, "dustmap.config.json"), "utf8"));
    const scanWith = async (name, judge, env = {}) => {
      const cfgPath = path.join(ctx.base, `dustmap.${name}.json`);
      const outDir = path.join(ctx.base, `out-${name}`);
      writeFileSync(cfgPath, `${JSON.stringify({ ...cfgBase, judge }, null, 2)}\n`);
      const r = await cliAsync(["scan", ctx.repoDir, "--config", cfgPath, "--out", outDir], { env });
      const reportText = readFileSync(path.join(outDir, "report.json"), "utf8");
      return { r, report: JSON.parse(reportText), reportText, outDir };
    };
    try {
      // OpenAI-compatible on loopback: no key, no allowRemote needed.
      const openai = await scanWith("openai", { provider: "openai", model: "fake-judge", url: `${fake.url}/v1` });
      const g = copyOf(openai.report, "src/price/gross-pl.ts");
      const p = copyOf(openai.report, "src/cli/archive.ts");
      out.push(
        check(
          "OpenAI: skan bez błędu i proces kończy się sam (bez awarii przy wyjściu)",
          openai.r.code === 0 && !openai.r.crashed && !openai.report.scan.tools.some((t) => t.error),
          `kod ${openai.r.code}, ${openai.r.ms} ms: ${openai.r.stderr.slice(0, 300)}${JSON.stringify(openai.report.scan.tools.filter((t) => t.error))}`,
        ),
      );
      out.push(
        check(
          "OpenAI: ta sama robota potwierdzona → high, werdykt z powodem i modelem",
          g?.confidence === "high" && g.judgement?.verdict === "real-duplicate" && g.judgement.model === "openai:fake-judge" && g.judgement.reason.includes("Both price a line with tax."),
          JSON.stringify([g?.confidence, g?.judgement]),
        ),
      );
      out.push(
        check(
          "OpenAI: wspólny szkielet odrzucony → zostaje medium, z werdyktem i powodem",
          p?.confidence === "medium" && p.judgement?.verdict === "intentional-pattern" && p.evidence.some((e) => e.label === "judge" && e.value.includes("shared pattern")),
          JSON.stringify([p?.confidence, p?.judgement]),
        ),
      );
      const asked = fake.calls.filter((c) => c.path === "/v1/chat/completions").length;
      out.push(check("OpenAI: jedno pytanie na grupę (2)", asked === 2, `pytań ${asked}: ${JSON.stringify(fake.calls)}`));
      const again = await scanWith("openai", { provider: "openai", model: "fake-judge", url: `${fake.url}/v1` });
      out.push(
        check(
          "OpenAI: ponowny skan nie pyta API (pamięć ocen), wynik ten sam",
          fake.calls.length === asked && copyOf(again.report, "src/price/gross-pl.ts")?.confidence === "high",
          `pytań razem ${fake.calls.length}`,
        ),
      );

      // Anthropic Messages API on loopback, a key from the environment: sent to the API, never written down.
      const before = fake.calls.length;
      const claude = await scanWith("anthropic", { provider: "anthropic", model: "fake-claude", url: fake.url }, { DUSTMAP_JUDGE_API_KEY: SECRET });
      const sent = fake.calls.slice(before);
      out.push(
        check(
          "Anthropic: /v1/messages z kluczem w x-api-key i poleceniem systemowym",
          sent.length === 2 && sent.every((c) => c.path === "/v1/messages" && c.key === SECRET && c.model === "fake-claude" && c.system.includes("same job")),
          JSON.stringify(sent),
        ),
      );
      out.push(
        check(
          "Anthropic: te same werdykty (high / medium z werdyktem wzorca)",
          copyOf(claude.report, "src/price/gross-pl.ts")?.confidence === "high" && copyOf(claude.report, "src/cli/archive.ts")?.confidence === "medium" && copyOf(claude.report, "src/cli/archive.ts")?.judgement?.verdict === "intentional-pattern",
          JSON.stringify([copyOf(claude.report, "src/price/gross-pl.ts")?.judgement, copyOf(claude.report, "src/cli/archive.ts")?.judgement]),
        ),
      );
      out.push(check("klucz API nie trafia do raportu", !claude.reportText.includes(SECRET), "klucz znaleziony w report.json"));
    } finally {
      fake.server.close();
    }

    // A remote API without a key: a clear error before any request; the scan still finishes.
    const cfgPath = path.join(ctx.base, "dustmap.nokey.json");
    const outDir = path.join(ctx.base, "out-nokey");
    writeFileSync(cfgPath, `${JSON.stringify({ ...cfgBase, judge: { provider: "openai", model: "gpt-x", url: "https://judge.example.invalid/v1", allowRemote: true } }, null, 2)}\n`);
    const nokey = ctx.cli(["scan", ctx.repoDir, "--config", cfgPath, "--out", outDir], { env: { DUSTMAP_JUDGE_API_KEY: "", OPENAI_API_KEY: "", ANTHROPIC_API_KEY: "" } });
    const nokeyReport = JSON.parse(readFileSync(path.join(outDir, "report.json"), "utf8"));
    const judgeError = nokeyReport.scan.tools.find((t) => t.name === "pair-judge")?.error ?? "";
    out.push(
      check(
        "zdalne API bez klucza: jasny błąd sędziego, skan kończy się, kopie zostają medium",
        nokey.code === 0 && /no API key is set/.test(judgeError) && copyOf(nokeyReport, "src/price/gross-pl.ts")?.confidence === "medium",
        `kod ${nokey.code}; ${judgeError}`,
      ),
    );
    return out;
  },
};
