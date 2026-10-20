#!/usr/bin/env node
/**
 * The lab must not pass vacuously: planted defects in a fake report and a fake repo must turn every
 * lab check red. Run before trusting a green scoreboard (`npm run selftest`).
 */
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { validateReport } from "./dustmap.mjs";
import { checkExpectations } from "./expect.mjs";
import { buildRepo, diffSnapshots, snapshotTree } from "./repo.mjs";

let failed = 0;
const must = (label, cond) => {
  console.log(`${cond ? "PASS" : "FAIL"}: ${label}`);
  if (!cond) failed++;
};

const finding = (kind, p, confidence, symbol) => ({
  fingerprint: "0123456789abcdef",
  kind,
  category: "dead-code",
  confidence,
  verifyHint: "npm test",
  locations: [{ path: p, ...(symbol ? { symbol } : {}) }],
});
const report = {
  schema: "dustmap.report/v1",
  scan: { commit: "abc" },
  summary: { byCategory: { "dead-code": 1 } },
  findings: [finding("unused-file", "src/trap.ts", "high")],
};

const [missing, trap, lowOk, known] = checkExpectations(report, [
  { type: "find", kind: "unused-file", path: "src/real.ts" },
  { type: "avoid", kind: "unused-file", path: "src/trap.ts" },
  { type: "avoid", kind: "unused-file", path: "src/trap.ts", maxConfidence: "high" },
  { type: "find", kind: "unused-file", path: "src/real.ts", knownBug: "X-1" },
]);
must("brakujące znalezisko → porażka", missing.status === "fail");
must("wpadnięcie w pułapkę → porażka", trap.status === "fail");
must("dozwolona pewność → zaliczone", lowOk.status === "ok");
must("znany błąd → żółte, nie zielone", known.status === "known");
must("znalezisko z wyższą pewnością niż wymagana jest ok", checkExpectations(report, [{ type: "find", kind: "unused-file", path: "src/trap.ts", minConfidence: "medium" }])[0].status === "ok");
must("za niska pewność → porażka", checkExpectations({ ...report, findings: [finding("unused-file", "src/trap.ts", "low")] }, [{ type: "find", kind: "unused-file", path: "src/trap.ts", minConfidence: "high" }])[0].status === "fail");

const bad = validateReport({ ...report, findings: [{ ...finding("unused-file", "C:\\abs\\x.ts", "certain"), fingerprint: "zz" }] });
must("raport z ścieżką Windows, złym odciskiem i pewnością → odrzucony", bad.length >= 3);
must("niezgodne liczniki summary → odrzucony", validateReport({ ...report, summary: { byCategory: { "dead-code": 5 } } }).length > 0);

const dir = path.join(mkdtempSync(path.join(tmpdir(), "lab-selftest-")), "repo");
buildRepo(dir, { commits: [{ message: "a", daysAgo: 1, files: { "a.ts": "export const a = 1;\n" } }] });
const before = snapshotTree(dir);
writeFileSync(path.join(dir, "planted.json"), "{}");
must("zapis do repo wykryty", diffSnapshots(before, snapshotTree(dir)).some((d) => d.includes("planted.json")));
writeFileSync(path.join(dir, "a.ts"), "export const a = 2;\n");
must("zmiana pliku wykryta", diffSnapshots(before, snapshotTree(dir)).some((d) => d.includes("zmieniony plik: a.ts")));

console.log(failed ? `\nselftest: ${failed} FAIL` : "\nselftest: OK — lab nie zalicza na pusto");
process.exit(failed ? 1 : 0);
