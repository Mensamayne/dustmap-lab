import { pkg } from "./_kit.mjs";

const vitestConfig = 'import { defineConfig } from "vitest/config";\n\nexport default defineConfig({\n  test: { include: ["__tests__/**/*.test.ts"] },\n});\n';

const testFile = (name) =>
  `import { describe, expect, it } from "vitest";\nimport { ${name} } from "../src/index.js";\n\ndescribe("${name}", () => {\n  it("works", () => {\n    expect(${name}(2)).toBe(4);\n  });\n});\n`;

export default {
  id: "10-monorepo-init",
  title: "Monorepo z paczkami npm: `init`, potem skan",
  about:
    "Pierwszy kontakt nowego użytkownika: monorepo (workspaces) z testami Vitest w każdej paczce, bin i skrypt narzędziowy. `dustmap init` wykrywa punkty wejścia; testy nie mogą wyjść na martwe.",
  useInit: true,
  repo: {
    commits: [
      {
        message: "init",
        daysAgo: 6,
        files: {
          "package.json": pkg("lab-monorepo", { workspaces: ["packages/*"], devDependencies: { vitest: "3.0.0" } }),
          "packages/alpha/package.json": pkg("@lab/alpha", { exports: { ".": "./src/index.ts" }, scripts: { test: "vitest run" } }),
          "packages/alpha/src/index.ts": "export const double = (n: number): number => n * 2;\n",
          "packages/alpha/__tests__/double.test.ts": testFile("double"),
          "packages/beta/package.json": pkg("@lab/beta", { bin: { beta: "./bin/beta.mjs" }, exports: { ".": "./src/index.ts" }, scripts: { test: "vitest run" } }),
          "packages/beta/bin/beta.mjs": "#!/usr/bin/env node\nconsole.log('beta');\n",
          "packages/beta/src/index.ts": "export const quad = (n: number): number => n * 4;\nexport const twice = (n: number): number => n * 2;\n",
          "packages/beta/src/orphan.ts": "export const orphan = 1;\n",
          "packages/beta/__tests__/quad.test.ts": testFile("twice"),
          "tools/release.mjs": "console.log('release');\n",
          // Like Dustmap's own packages: a vitest.config.ts per package that names the test folder.
          "packages/alpha/vitest.config.ts": vitestConfig,
          "packages/beta/vitest.config.ts": vitestConfig,
        },
      },
    ],
  },
  expect: [
    { type: "avoid", kind: "unused-file", path: "packages/alpha/__tests__/double.test.ts", maxConfidence: "low", why: "test Vitest", knownBug: "BUG-12" },
    { type: "avoid", kind: "unused-file", path: "packages/beta/__tests__/quad.test.ts", maxConfidence: "low", why: "test Vitest", knownBug: "BUG-12" },
    { type: "avoid", kind: "unused-file", path: "packages/beta/bin/beta.mjs", maxConfidence: "low", why: "bin paczki" },
    { type: "find", kind: "unused-file", path: "packages/beta/src/orphan.ts", why: "prawdziwy martwy plik w paczce" },
  ],
};
