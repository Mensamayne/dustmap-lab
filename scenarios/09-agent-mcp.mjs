import { check } from "../lib/expect.mjs";
import { labConfig } from "../lib/dustmap.mjs";
import { pkg } from "./_kit.mjs";

const many = Object.fromEntries(
  Array.from({ length: 400 }, (_, i) => [
    `src/dead/orphan-${String(i).padStart(3, "0")}.ts`,
    `export function orphanNumber${i}(value: number): number {\n  return value * ${i} + ${i % 7};\n}\n`,
  ]),
);

export default {
  id: "09-agent-mcp",
  title: "Pętla agenta przez MCP na dużym raporcie",
  about:
    "400 martwych plików. Agent przechodzi pętlę guide → summary → list → show → decide wyłącznie z pól `next`. Każda odpowiedź ≤ 32 KiB i ma 1–3 podpowiedzi.",
  config: { entryPoints: ["src/index.ts"], adapters: { jscpd: { enabled: false } } },
  repo: {
    commits: [
      {
        message: "init",
        daysAgo: 3,
        files: {
          "package.json": pkg("lab-agent"),
          "src/index.ts": "export const main = (): number => 1;\n",
          ...many,
        },
      },
    ],
  },
  expect: [{ type: "find", kind: "unused-file", path: "src/dead/orphan-000.ts", why: "jeden z 400" }],
  async steps(ctx) {
    const out = [];
    const cap = labConfig.mcpMaxResponseBytes;
    const mcp = await ctx.mcp();
    const replies = [];
    const call = async (tool, args) => {
      const r = await mcp.call(tool, { out: ctx.outDir, ...args });
      replies.push({ tool, ...r });
      return r;
    };
    try {
      const tools = await mcp.listTools();
      out.push(check("MCP wystawia 6 narzędzi", tools.length === 6, tools.join(", ")));
      const guide = await call("dustmap_guide", {});
      out.push(check("guide ≤ 4 KiB i nieucięty", guide.json?.bytes <= 4096 && guide.json?.truncated === false, `bytes=${guide.json?.bytes}`));
      const summary = await call("dustmap_summary", {});
      const listHint = summary.json?.next?.find((n) => n.tool === "dustmap_list");
      out.push(check("summary podpowiada dustmap_list", Boolean(listHint)));
      const page = await call("dustmap_list", { ...(listHint?.args ?? {}), category: "dead-code", minConfidence: "high", limit: 50 });
      out.push(check("lista z minConfidence high ma same high", (page.json?.items ?? []).every((i) => i.confidence === "high") && page.json?.items?.length > 0, `items=${page.json?.items?.length}`));
      const showHint = page.json?.next?.find((n) => n.tool === "dustmap_show");
      const show = await call("dustmap_show", showHint?.args ?? {});
      out.push(check("show daje verifyHint", typeof show.json?.finding?.verifyHint === "string"));
      const decideHint = show.json?.next?.find((n) => n.tool === "dustmap_decide");
      const decide = await call("dustmap_decide", { ...(decideHint?.args ?? {}), reason: "Lab: kept to exercise the agent loop end to end." });
      out.push(check("decide z podpowiedzi zapisuje decyzję", decide.json?.recorded === true, decide.text?.slice(0, 200)));
      const huge = await call("dustmap_list", { limit: 50 });
      out.push(check("największa strona listy mieści się w limicie", huge.bytes <= cap, `${huge.bytes} B`));
      const bad = await call("dustmap_list", { minConfidence: "certain" });
      out.push(check("zły argument → czytelny błąd, nie awaria", bad.isError === true || Boolean(bad.error), bad.text?.slice(0, 120) ?? bad.error));
    } finally {
      mcp.close();
    }
    for (const r of replies.filter((x) => !x.isError)) {
      out.push(check(`${r.tool}: ≤ ${cap} B`, r.bytes <= cap, `${r.bytes} B`));
      const n = r.json?.next;
      out.push(check(`${r.tool}: ma 1–3 podpowiedzi next`, Array.isArray(n) && n.length >= 1 && n.length <= 3));
    }
    return out;
  },
};
