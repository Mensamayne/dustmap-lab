import { pkg } from "./_kit.mjs";

const importers = Object.fromEntries(
  Array.from({ length: 14 }, (_, i) => [
    `src/features/f${i}.ts`,
    `import { fmt } from "../shared/format.js";\nexport const f${i} = (n: number): string => fmt(n + ${i});\n`,
  ]),
);

export default {
  id: "04-struktura",
  title: "Struktura: cykle, węzły, warstwy",
  about: "Cykl a→b→c→a, plik importowany przez 14 innych (węzeł), UI importujące bazę danych mimo reguły warstw.",
  config: {
    entryPoints: ["src/**/*.ts"],
    layers: [
      { name: "ui", paths: ["src/ui/**"], mayImport: ["domain"] },
      { name: "domain", paths: ["src/domain/**"], mayImport: [] },
      { name: "db", paths: ["src/db/**"], mayImport: ["domain"] },
    ],
  },
  repo: {
    commits: [
      {
        message: "init",
        daysAgo: 15,
        files: {
          "package.json": pkg("lab-structure"),
          "src/cycle/a.ts": 'import { b } from "./b.js";\nexport const a = (): number => b() + 1;\n',
          "src/cycle/b.ts": 'import { c } from "./c.js";\nexport const b = (): number => c() + 1;\n',
          "src/cycle/c.ts": 'import { a } from "./a.js";\nexport const c = (): number => (Math.random() > 2 ? a() : 0);\n',
          "src/shared/format.ts": "export const fmt = (n: number): string => n.toFixed(2);\n",
          ...importers,
          "src/domain/order.ts": "export type Order = { id: string; total: number };\n",
          "src/db/orders-repo.ts": 'import type { Order } from "../domain/order.js";\nexport const loadOrders = (): Order[] => [];\n',
          "src/ui/orders-view.ts": 'import { loadOrders } from "../db/orders-repo.js";\nexport const view = (): number => loadOrders().length;\n',
          "src/ui/ok-view.ts": 'import type { Order } from "../domain/order.js";\nexport const ok = (o: Order): string => o.id;\n',
        },
      },
    ],
  },
  expect: [
    { type: "find", kind: "cycle", path: "src/cycle/a.ts", alsoPath: "src/cycle/c.ts", minLocations: 3, why: "pełna pętla jako lokacje" },
    { type: "find", kind: "god-module", path: "src/shared/format.ts", why: "fan-in 14" },
    { type: "find", kind: "layer-violation", path: "src/ui/orders-view.ts", alsoPath: "src/db/orders-repo.ts", why: "ui → db mimo reguły" },
    { type: "avoid", kind: "layer-violation", path: "src/ui/ok-view.ts", why: "ui → domain jest dozwolone" },
  ],
};
