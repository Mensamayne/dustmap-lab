import { invoiceBlock, pkg } from "./_kit.mjs";

const imports = [
  'import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";',
  'import path from "node:path";',
  'import { createHash, randomUUID } from "node:crypto";',
  'import { execFileSync, spawnSync } from "node:child_process";',
  'import { setTimeout as sleep } from "node:timers/promises";',
  'import os from "node:os";',
  'import { fileURLToPath, pathToFileURL } from "node:url";',
  "",
].join("\n");

const testSetup = (name) => `import { describe, expect, it, beforeEach } from "vitest";

describe("${name}", () => {
  let store: Map<string, number>;
  beforeEach(() => {
    store = new Map();
    store.set("a", 1);
    store.set("b", 2);
    store.set("c", 3);
    store.set("d", 4);
  });
  it("sums", () => {
    let total = 0;
    for (const v of store.values()) total += v;
    expect(total).toBe(10);
  });
});
`;

export default {
  id: "02-kopiuj-wklej",
  title: "Kopiuj-wklej po tokenach",
  about: "Ta sama funkcja w 3 plikach (jeden klaster, nie 3 pary). Pułapki: identyczne bloki importów, powtarzalny setup testów.",
  config: { entryPoints: ["src/**/*.ts"] },
  repo: {
    commits: [
      {
        message: "init",
        daysAgo: 20,
        files: {
          "package.json": pkg("lab-clones"),
          "src/billing/invoice.ts": invoiceBlock("invoiceTotal"),
          "src/shop/cart.ts": invoiceBlock("cartTotal"),
          "src/admin/report.ts": invoiceBlock("reportTotal"),
          "src/io/a.ts": `${imports}export const a = [readFileSync, writeFileSync, existsSync, mkdirSync, path, createHash, randomUUID, execFileSync, spawnSync, sleep, os, fileURLToPath, pathToFileURL];\n`,
          "src/io/b.ts": `${imports}export const b = [readFileSync, writeFileSync, existsSync, mkdirSync, path, createHash, randomUUID, execFileSync, spawnSync, sleep, os, fileURLToPath, pathToFileURL];\n`,
          "src/io/c.ts": `${imports}export const c = [readFileSync, writeFileSync, existsSync, mkdirSync, path, createHash, randomUUID, execFileSync, spawnSync, sleep, os, fileURLToPath, pathToFileURL];\n`,
          "src/__tests__/one.test.ts": testSetup("one"),
          "src/__tests__/two.test.ts": testSetup("two"),
        },
      },
    ],
  },
  expect: [
    {
      type: "find",
      kind: "clone-cluster",
      path: "src/billing/invoice.ts",
      alsoPath: "src/admin/report.ts",
      minLocations: 3,
      minConfidence: "medium",
      why: "3 kopie tej samej funkcji = jeden klaster z 3 miejscami",
    },
    { type: "avoid", kind: "clone-cluster", path: "src/io/a.ts", maxConfidence: "low", why: "same importy to nie duplikat logiki" },
    { type: "avoid", kind: "clone-cluster", path: "src/__tests__/one.test.ts", why: "testy domyślnie poza wykrywaniem kopii" },
  ],
};
