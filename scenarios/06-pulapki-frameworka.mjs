import { pkg } from "./_kit.mjs";

export default {
  id: "06-pulapki-frameworka",
  title: "Pułapki: kod wołany przez framework, skrypty, dane testowe",
  about:
    "Next app router (page / route / layout), bin CLI, skrypt z package.json, dynamiczny import, dane testowe (fixtures), zależności bez zainstalowanych node_modules (jak w kopii z `git archive`). Nikt ich nie importuje, ale nie są martwe. Konfigurację robi `dustmap init` (wykrywanie frameworka).",
  useInit: true,
  repo: {
    commits: [
      {
        message: "init",
        daysAgo: 12,
        files: {
          "package.json": pkg("lab-next", {
            bin: { "lab-cli": "./bin/cli.mjs" },
            scripts: { seed: "node scripts/seed.mjs", dev: "next dev" },
            dependencies: { next: "15.0.0", react: "19.0.0", "react-dom": "19.0.0" },
            devDependencies: { vitest: "3.0.0" },
          }),
          "app/page.tsx": "export default function Home() {\n  return <main>home</main>;\n}\n",
          "app/layout.tsx": "export default function Root({ children }: { children: React.ReactNode }) {\n  return <html><body>{children}</body></html>;\n}\n",
          "app/api/health/route.ts": "export async function GET() {\n  return Response.json({ ok: true });\n}\n",
          "app/orders/[id]/page.tsx": "export default function Order({ params }: { params: { id: string } }) {\n  return <p>{params.id}</p>;\n}\n",
          "bin/cli.mjs": "#!/usr/bin/env node\nconsole.log('cli');\n",
          "scripts/seed.mjs": "console.log('seed');\n",
          "lib/loader.ts": 'export async function loadHeavy() {\n  const mod = await import("./heavy.js");\n  return mod.heavy();\n}\n',
          "lib/heavy.ts": "export function heavy(): number {\n  return 42;\n}\n",
          "lib/dead.ts": "export function reallyDead(): number {\n  return 0;\n}\n",
          "app/client.ts": 'import { loadHeavy } from "../lib/loader.js";\nexport const boot = () => loadHeavy();\n',
          "tsconfig.json": `${JSON.stringify(
            {
              compilerOptions: { target: "ES2022", jsx: "preserve", module: "esnext", moduleResolution: "bundler", strict: true, noEmit: true },
              include: ["**/*.ts", "**/*.tsx"],
              exclude: ["node_modules", "fixtures"],
            },
            null,
            2,
          )}\n`,
          // Same layout as Dustmap's own packages/core/fixtures/*: a sample app read from disk by tests.
          "fixtures/sample-app/src/entry.ts": "export const fixtureEntry = 'parsed by tests from disk';\n",
          "fixtures/sample-app/src/leaf.ts": "export const fixtureLeaf = 1;\n",
          "test/loader.test.ts":
            'import { readdirSync } from "node:fs";\nimport { it, expect } from "vitest";\nit("reads the sample app", () => {\n  expect(readdirSync("fixtures/sample-app/src").length).toBe(2);\n});\n',
        },
      },
    ],
  },
  expect: [
    { type: "avoid", kind: "unused-file", path: "app/page.tsx", maxConfidence: "low", why: "trasa Next" },
    { type: "avoid", kind: "unused-file", path: "app/layout.tsx", maxConfidence: "low", why: "layout Next" },
    { type: "avoid", kind: "unused-file", path: "app/api/health/route.ts", maxConfidence: "low", why: "trasa API Next" },
    { type: "avoid", kind: "unused-file", path: "app/orders/[id]/page.tsx", maxConfidence: "low", why: "trasa dynamiczna Next" },
    { type: "avoid", kind: "unused-file", path: "bin/cli.mjs", maxConfidence: "low", why: "bin z package.json" },
    { type: "avoid", kind: "unused-file", path: "scripts/seed.mjs", maxConfidence: "low", why: "skrypt z package.json" },
    { type: "avoid", kind: "unused-file", path: "lib/heavy.ts", maxConfidence: "low", why: "dynamiczny import" },
    { type: "avoid", category: "dead-code", path: "fixtures/", maxConfidence: "low", why: "dane testowe nikt nie importuje z założenia", knownBug: "BUG-06" },
    { type: "avoid", kind: "unused-dependency", symbol: "next", maxConfidence: "low", why: "`next dev` w skryptach; bez node_modules nie da się tego ocenić", knownBug: "BUG-10" },
    { type: "find", kind: "unused-file", path: "lib/dead.ts", minConfidence: "medium", why: "prawdziwy martwy plik obok pułapek" },
  ],
};
