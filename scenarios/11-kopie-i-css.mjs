import { check } from "../lib/expect.mjs";
import { pkg } from "./_kit.mjs";

// DUP-01 (L1): copies certain by normalization — scripts with other local names, CSS types I–III.
const totalPrice = `export function totalPrice(items: { price: number; qty: number }[]): number {
  let sum = 0;
  for (const it of items) {
    sum += it.price * it.qty;
  }
  return sum;
}
`;
const orderValue = `export function orderValue(lines: { price: number; qty: number }[]): number {
  let total = 0;
  for (const l of lines) {
    total += l.price * l.qty;
  }
  return total;
}
`;
const totalWeight = `export function totalWeight(parcels: { weightG: number; qty: number }[]): number {
  let grams = 0;
  for (const p of parcels) {
    grams += p.weightG * p.qty;
  }
  return grams;
}
`;
const labelA = `export function stateLabel(open: boolean, count: number): string {
  if (count === 0) {
    return "empty";
  }
  if (count > 99) {
    return open ? "open (99+)" : "closed (99+)";
  }
  return open ? "open (" + count + ")" : "closed (" + count + ")";
}
`;
const labelB = `export function badgeText(active: boolean, items: number): string {
  if (items === 0) {
    return "none";
  }
  if (items > 99) {
    return active ? "on (99+)" : "off (99+)";
  }
  return active ? "on (" + items + ")" : "off (" + items + ")";
}
`;
const roundUp = `export function priceRounded(value: number, step: number): number {
  const units = Math.ceil(value / step);
  const result = units * step;
  return result > 0 ? result : step;
}
`;
const roundDown = `export function priceFloored(value: number, step: number): number {
  const units = Math.floor(value / step);
  const result = units * step;
  return result > 0 ? result : step;
}
`;
const withHelper = (name) => `export function ${name}(rows: { enabled: boolean; visible: boolean; value: number }[]): number[] {
  const pick = (row: { enabled: boolean; visible: boolean; value: number }): number => {
    if (row.enabled && row.visible) {
      return row.value * 2;
    }
    return 0;
  };
  return rows.map(pick).filter((v) => v > 0);
}
`;

const buttons = `.btn-primary {
  padding: 8px 16px;
  background: #ff0000;
  border-radius: 4px;
}
`;
const cta = `.cta {
  border-radius: 4px;
  background: red;
  padding: 8px 16px 8px 16px;
}
`;
const gmail = `.fJ { color: white; font-weight: bold; }
.Ik { color: #fff; font-weight: bold; }
.sG0wIf { border-bottom-color: #e5e5e5; border-bottom-style: solid; border-bottom-width: 1px; cursor: default; }
body .aeN { border-bottom: 1px solid #e5e5e5; cursor: default; }
`;
const traps = `.alert { color: red; padding: 4px; }
.notice { color: blue; padding: 4px; }
@media (max-width: 600px) {
  .wide { color: green; margin: 0 auto; }
}
.narrow { color: green; margin: 0 auto; }
@keyframes fade { from { opacity: 0; transform: none; } to { opacity: 1; transform: none; } }
@keyframes slide { from { opacity: 0; transform: none; } to { opacity: 1; transform: none; } }
`;
const cards = `.card { display: flex; gap: 8px; color: #333; margin: 0; }
.panel { display: flex; gap: 8px; color: #333; margin: 0; padding: 12px; }
.tile { display: flex; gap: 8px; color: #333; margin: 0; border: 0; }
.other { display: block; color: #333; }
`;

export default {
  id: "11-kopie-i-css",
  title: "Kopie po normalizacji i CSS typów I–III (DUP-01)",
  about:
    "Kopia funkcji z innymi nazwami zmiennych, kopia z innymi stałymi, reguły CSS równoważne pod innymi selektorami (Mazinanian i in., FSE 2014: typy I–III) i wspólne zestawy deklaracji. Pułapki: inna właściwość, inna wywołana funkcja, inna wartość CSS, inny kontekst @media, klatki @keyframes.",
  config: { entryPoints: ["src/**/*.ts"] },
  repo: {
    commits: [
      {
        message: "init",
        daysAgo: 5,
        files: {
          "package.json": pkg("lab-normalized"),
          "src/cart/total.ts": totalPrice,
          "src/checkout/value.ts": orderValue,
          "src/shipping/weight.ts": totalWeight,
          "src/ui/state-label.ts": labelA,
          "src/ui/badge-text.ts": labelB,
          "src/price/round-up.ts": roundUp,
          "src/price/round-down.ts": roundDown,
          "src/report/a.ts": withHelper("visibleValuesA"),
          "src/report/b.ts": withHelper("visibleValuesB"),
          "styles/buttons.css": buttons,
          "styles/cta.css": cta,
          "styles/gmail.css": gmail,
          "styles/traps.css": traps,
          "styles/cards.css": cards,
        },
      },
    ],
  },
  expect: [
    { type: "find", kind: "exact-clone", path: "src/cart/total.ts", alsoPath: "src/checkout/value.ts", minConfidence: "high", why: "ta sama funkcja, inne nazwy lokalne" },
    { type: "find", kind: "exact-clone", path: "src/ui/state-label.ts", alsoPath: "src/ui/badge-text.ts", minConfidence: "medium", why: "ta sama funkcja, inne nazwy i stałe" },
    { type: "avoid", kind: "exact-clone", path: "src/shipping/weight.ts", why: "inna właściwość (weightG) — inna robota" },
    { type: "avoid", kind: "exact-clone", path: "src/price/round-up.ts", why: "Math.ceil vs Math.floor — inne wywołanie, inne zachowanie" },
    { type: "find", kind: "exact-clone", path: "src/report/a.ts", alsoPath: "src/report/b.ts", minConfidence: "high", why: "funkcja z pomocnikiem skopiowana w całości" },
    { type: "find", kind: "css-duplicate", path: "styles/buttons.css", alsoPath: "styles/cta.css", minConfidence: "high", why: "typ II/III: red = #ff0000, 8px 16px = 8px 16px 8px 16px" },
    { type: "find", kind: "css-duplicate", path: "styles/gmail.css", symbol: ".Ik", minConfidence: "high", why: "typ II: color white = #fff (Gmail, FSE 2014)" },
    { type: "find", kind: "css-duplicate", path: "styles/gmail.css", symbol: "body .aeN", minConfidence: "high", why: "typ III: border-bottom-* = border-bottom (Gmail, FSE 2014)" },
    { type: "find", kind: "css-duplicate", path: "styles/cards.css", symbol: ".panel", minConfidence: "medium", why: "wspólny zestaw: display, gap, color, margin w trzech regułach (oszczędność 4 × 2 = 8)" },
    { type: "avoid", kind: "css-duplicate", path: "styles/traps.css", why: "inna wartość, inny kontekst @media, klatki @keyframes" },
  ],
  async steps(ctx) {
    const clones = (ctx.report()?.findings ?? []).filter((f) => f.kind === "exact-clone" && f.locations.some((l) => l.path.startsWith("src/report/")));
    const renamed = (ctx.report()?.findings ?? []).find((f) => f.kind === "exact-clone" && f.locations.some((l) => l.path === "src/checkout/value.ts"));
    return [
      check("pomocnik skopiowany z funkcją zewnętrzną = jedno znalezisko, nie dwa", clones.length === 1, `znalezisk: ${clones.length}`),
      check(
        "dowód kopii zawiera mapę nazw (sum → total)",
        (renamed?.evidence ?? []).some((e) => e.label === "renamed" && e.value.includes("sum → total")),
        JSON.stringify(renamed?.evidence ?? []),
      ),
    ];
  },
};
