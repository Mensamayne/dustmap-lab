import { check } from "../lib/expect.mjs";
import { pkg } from "./_kit.mjs";

// DUP-05 (L5): which copy is the original (git history) and a sketch of the common form — only when safe.
const label = (name, open, closed, empty) => `export function ${name}(isOpen: boolean, count: number): string {
  if (count === 0) {
    return "${empty}";
  }
  const state = isOpen ? "${open}" : "${closed}";
  return \`\${state} (\${count})\`;
}
`;
// Another step added: no safe common form (it would need a flag).
const withStep = `export function ticketLabel(isOpen: boolean, count: number): string {
  if (count === 0) {
    return "brak zgłoszeń";
  }
  audit.log("label", count);
  const state = isOpen ? "otwarte" : "zamknięte";
  return \`\${state} (\${count})\`;
}

declare const audit: { log: (...a: unknown[]) => void };
`;
// One stylesheet: .card and .tile can be grouped (nothing in between sets their properties).
const cards = `.card { border-radius: 8px; padding: 12px 16px; color: #333; }
.note { margin-top: 4px; }
.tile { color: #333333; padding: 12px 16px; border-radius: 8px; }
`;
// One stylesheet: .warn sets color between .badge-a and .badge-b at the same specificity — grouping would change the page.
const badges = `.badge-a { color: red; font-weight: 700; }
.warn { color: orange; }
.badge-b { font-weight: bold; color: #ff0000; }
`;

export default {
  id: "13-szkic-i-kierunek",
  title: "Szkic ujednolicenia i kierunek kopii (DUP-05)",
  about:
    "Oryginał sprzed 30 dni i jego kopia z innymi stałymi sprzed 5 dni: znalezisko mówi, który jest starszy, i pokazuje wspólną funkcję z parametrami. Kopia z dopisanym krokiem nie dostaje szkicu (powód podany). CSS: reguły do zgrupowania bez reguły pomiędzy — szkic `.card, .tile`; reguły z regułą pomiędzy, która ustawia ten sam kolor — brak szkicu, bo zmieniłby wygląd strony.",
  config: { entryPoints: ["src/**/*.ts"] },
  repo: {
    commits: [
      {
        message: "orders: state label",
        daysAgo: 30,
        files: {
          "package.json": pkg("lab-sketch"),
          "src/orders/label.ts": label("orderLabel", "otwarte", "zamknięte", "brak zamówień"),
          "styles/cards.css": cards,
          "styles/badges.css": badges,
        },
      },
      {
        message: "tickets: copy the label",
        daysAgo: 5,
        files: {
          "src/tickets/label.ts": label("ticketStateLabel", "aktywne", "wstrzymane", "brak zgłoszeń"),
          "src/tickets/label-audit.ts": withStep,
        },
      },
    ],
  },
  expect: [
    { type: "find", kind: "exact-clone", path: "src/orders/label.ts", alsoPath: "src/tickets/label.ts", minConfidence: "medium", why: "ta sama funkcja, inne stałe" },
    { type: "find", kind: "css-duplicate", path: "styles/cards.css", symbol: ".tile", minConfidence: "high", why: "te same deklaracje (typ I–II)" },
    { type: "find", kind: "css-duplicate", path: "styles/badges.css", symbol: ".badge-b", minConfidence: "high", why: "te same deklaracje (red = #ff0000, 700 = bold)" },
  ],
  async steps(ctx) {
    const findings = ctx.report()?.findings ?? [];
    const ev = (f, label) => (f?.evidence ?? []).find((e) => e.label === label)?.value ?? "";
    const copy = findings.find((f) => f.kind === "exact-clone" && f.locations.some((l) => l.path === "src/tickets/label.ts"));
    const near = findings.find((f) => f.kind === "near-clone" && f.locations.some((l) => l.path === "src/tickets/label-audit.ts"));
    const cardsF = findings.find((f) => f.kind === "css-duplicate" && f.locations.some((l) => l.path === "styles/cards.css"));
    const badgesF = findings.find((f) => f.kind === "css-duplicate" && f.locations.some((l) => l.path === "styles/badges.css"));
    return [
      check(
        "kierunek: oryginał to orders/label.ts, kopia 25 dni później",
        ev(copy, "direction").startsWith("oldest: orderLabel (src/orders/label.ts:1)") && ev(copy, "direction").includes("25 days later"),
        ev(copy, "direction") || JSON.stringify(copy?.evidence ?? []),
      ),
      check(
        "szkic: wspólna funkcja z parametrami zamiast stałych",
        ev(copy, "sketch").includes("export function orderLabel(isOpen: boolean, count: number, p1: string") && ev(copy, "sketch").includes('p1 = "brak zamówień"'),
        ev(copy, "sketch") || ev(copy, "sketch-blocked"),
      ),
      check("dopisany krok → brak szkicu, powód: krok", !ev(near, "sketch") && ev(near, "sketch-blocked").includes("adds 1 step"), JSON.stringify(near?.evidence ?? [])),
      check("CSS bez reguły pomiędzy → szkic .card, .tile", ev(cardsF, "sketch").startsWith(".card,\n.tile {"), ev(cardsF, "sketch") || ev(cardsF, "sketch-blocked")),
      check("CSS z regułą pomiędzy → brak szkicu, powód: .warn", ev(badgesF, "sketch-blocked").includes(".warn (line 2) sets color"), ev(badgesF, "sketch") || ev(badgesF, "sketch-blocked")),
    ];
  },
};
