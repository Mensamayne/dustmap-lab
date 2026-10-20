import fs from "node:fs";
const p = "scenarios/10-monorepo-init.mjs";
let s = fs.readFileSync(p, "utf8");
const a = `          "tools/release.mjs": "console.log('release');\n",`;
if (!s.includes(a)) throw new Error("missing anchor");
s = s.replace(a, `${a}
          // Like Dustmap's own packages: a vitest.config.ts per package that names the test folder.
          "packages/alpha/vitest.config.ts": vitestConfig,
          "packages/beta/vitest.config.ts": vitestConfig,`);
s = s.replace(`const testFile = (name) =>`, `const vitestConfig = 'import { defineConfig } from "vitest/config";\n\nexport default defineConfig({\n  test: { include: ["__tests__/**/*.test.ts"] },\n});\n';

const testFile = (name) =>`);
fs.writeFileSync(p, s);
