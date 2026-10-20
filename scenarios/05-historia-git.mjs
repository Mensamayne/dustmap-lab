import { branchyFunction, pkg } from "./_kit.mjs";

const DAY = 1;
const commits = [
  {
    message: "init",
    daysAgo: 120,
    files: {
      "package.json": pkg("lab-git"),
      "src/pricing.ts": branchyFunction("price", 12),
      "src/api/orders.ts": "export const orders = 0;\n",
      "src/api/orders.schema.ts": "export const ordersSchema = 0;\n",
      "src/flaky.ts": "export const flaky = 0;\n",
      ...Object.fromEntries(Array.from({ length: 45 }, (_, i) => [`src/bulk/m${i}.ts`, `export const m${i} = 0;\n`])),
    },
  },
];
// pricing.ts: changed 8× → hotspot (changes × complexity 13).
for (let i = 1; i <= 8; i++) {
  commits.push({
    message: `tune pricing ${i}`,
    daysAgo: 100 - i * DAY * 3,
    files: { "src/pricing.ts": `${branchyFunction("price", 12)}// tuning ${i}\n` },
  });
}
// orders + schema changed together 6 of 7 times → co-change.
for (let i = 1; i <= 7; i++) {
  const files = { "src/api/orders.ts": `export const orders = ${i};\n` };
  if (i !== 4) files["src/api/orders.schema.ts"] = `export const ordersSchema = ${i};\n`;
  commits.push({ message: `orders v${i}`, daysAgo: 70 - i * 2, files });
}
// flaky.ts: 6 changes, 4 of them fixes → fix-density.
const flakyMsgs = ["fix: null guard", "feat: retry", "fix: retry loop", "fix(flaky): off by one", "chore: rename", "hotfix: timeout"];
flakyMsgs.forEach((message, i) => commits.push({ message, daysAgo: 50 - i * 2, files: { "src/flaky.ts": `export const flaky = ${i + 1};\n` } }));
// 6 mass formatting commits over 45 files (> massCommitFileLimit 40) → must not create co-change.
for (let i = 1; i <= 6; i++) {
  commits.push({
    message: `style: format all (${i})`,
    daysAgo: 30 - i,
    files: Object.fromEntries(Array.from({ length: 45 }, (_, k) => [`src/bulk/m${k}.ts`, `export const m${k} = ${i};\n`])),
  });
}
// Very old churn outside the 6-month window must not count.
commits.unshift({ message: "ancient", daysAgo: 400, files: { "src/ancient.ts": "export const ancient = 0;\n" } });

export default {
  id: "05-historia-git",
  title: "Historia git: gorące miejsca, współzmiany, poprawki",
  about: "Plik zmieniany 8× przy zawiłości 13 (gorące miejsce), para plików zmieniana razem 6/7 razy, plik z 4/6 commitów „fix”. Pułapka: 6 masowych commitów formatowania na 45 plikach.",
  config: { entryPoints: ["src/**/*.ts"] },
  repo: { commits },
  expect: [
    { type: "find", kind: "hotspot", path: "src/pricing.ts", why: "8 zmian × zawiłość 13" },
    { type: "find", kind: "co-change", path: "src/api/orders.ts", alsoPath: "src/api/orders.schema.ts", why: "6 z 7 commitów razem" },
    { type: "find", kind: "fix-density", path: "src/flaky.ts", why: "4 z 6 commitów to poprawki" },
    { type: "avoid", kind: "co-change", path: "src/bulk/m1.ts", why: "masowe commity formatowania są pomijane" },
    { type: "avoid", kind: "hotspot", path: "src/ancient.ts", why: "poza oknem 6 miesięcy" },
  ],
};
