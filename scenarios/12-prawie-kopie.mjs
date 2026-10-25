import { check } from "../lib/expect.mjs";
import { pkg } from "./_kit.mjs";

// DUP-02 (L2): near copies (a line changed) and containment (steps added), with the diff as evidence.
const loadUser = `export function loadUser(id: string) {
  const row = db.users.find(id);
  if (!row) throw new Error("missing user");
  const profile = mapProfile(row.profile);
  const roles = row.roles.map((r: { name: string }) => r.name);
  audit.log("user.load", row.id);
  return { id: row.id, profile, roles };
}

declare const db: any;
declare const audit: any;
declare function mapProfile(p: unknown): unknown;
`;
// One changed call (log → trace) and other local names: a near copy.
const fetchUser = `export function fetchUser(key: string) {
  const rec = db.users.find(key);
  if (!rec) throw new Error("missing user");
  const profile = mapProfile(rec.profile);
  const roles = rec.roles.map((r: { name: string }) => r.name);
  audit.trace("user.fetch", rec.id);
  return { id: rec.id, profile, roles };
}

declare const db: any;
declare const audit: any;
declare function mapProfile(p: unknown): unknown;
`;
// The same steps plus four more: contains loadUser.
const loadUserChecked = `export function loadUserChecked(id: string) {
  const row = db.users.find(id);
  if (!row) throw new Error("missing user");
  if (row.deleted) throw new Error("deleted user");
  metrics.count("user.load");
  const profile = mapProfile(row.profile);
  const roles = row.roles.map((r: { name: string }) => r.name);
  const teams = row.teams.map((t: { slug: string }) => t.slug);
  const flags = features.forUser(row.id);
  audit.log("user.load", row.id);
  return { id: row.id, profile, roles, teams, flags };
}

declare const db: any;
declare const audit: any;
declare const metrics: any;
declare const features: any;
declare function mapProfile(p: unknown): unknown;
`;
// Trap: the same function wrapped by a formatter — an exact copy, never a near copy.
const whenOneLine = `export function formatWhen(value: Date | string | number | null | undefined): string | null {
  if (value == null) return null;
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 16).replace("T", " ");
}
`;
const whenWrapped = `export function formatWhen(
  value: Date | string | number | null | undefined,
): string | null {
  if (value == null) return null;
  const d =
    value instanceof Date
      ? value
      : new Date(
          value,
        );
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 16).replace("T", " ");
}
`;
// Trap: another skeleton with the same size.
const sumPrices = `export function sumPrices(items: { price: number }[]) {
  let total = 0;
  for (const it of items) total += it.price;
  if (total > LIMIT) warn("over limit", total);
  const rounded = Math.round(total * 100) / 100;
  const label = rounded.toFixed(2);
  return { total: rounded, label };
}

declare const LIMIT: number;
declare function warn(...a: unknown[]): void;
`;
// A method copied into another class: method ↔ method, not method ↔ the class that holds the copy.
const ensureIndexes = (collection) => `  async ensureIndexes(): Promise<void> {
    const col = await getCollection(NAME);
    for (const spec of ${collection}.indexes) {
      try {
        await col.createIndex(spec.key, spec.options);
      } catch (e) {
        log.warn("index failed", spec.key, e);
      }
    }
  }`;
const repoTail = `
declare const NAME: string;
declare const log: any;
declare function getCollection(n: string): Promise<any>;
`;
const jobsRepo = `declare const jobsCollection: any;
export class JobsRepository {
${ensureIndexes("jobsCollection")}
}
${repoTail}`;
const runsRepo = `declare const runsCollection: any;
export class RunsRepository {
${ensureIndexes("runsCollection")}

  async insert(doc: { id: string }) {
    const col = await getCollection(NAME);
    await col.insertOne({ ...doc, at: Date.now() });
    return doc.id;
  }
}
${repoTail}`;

export default {
  id: "12-prawie-kopie",
  title: "Prawie kopie i „zawiera” z diffem (DUP-02)",
  about:
    "Kopia z jedną zmienioną linią i innymi nazwami (prawie kopia), kopia z dopisanymi krokami (zawiera), metoda skopiowana do innej klasy. Pułapki: ta sama funkcja tylko inaczej złamana przez formatter (to kopia L1, nie prawie kopia), inny szkielet tej samej długości.",
  config: { entryPoints: ["src/**/*.ts"] },
  repo: {
    commits: [
      {
        message: "init",
        daysAgo: 5,
        files: {
          "package.json": pkg("lab-near-miss"),
          "src/users/load.ts": loadUser,
          "src/users/fetch.ts": fetchUser,
          "src/users/checked.ts": loadUserChecked,
          "src/fmt/when-a.ts": whenOneLine,
          "src/fmt/when-b.ts": whenWrapped,
          "src/cart/sum.ts": sumPrices,
          "src/repo/jobs.ts": jobsRepo,
          "src/repo/runs.ts": runsRepo,
        },
      },
    ],
  },
  expect: [
    { type: "find", kind: "near-clone", path: "src/users/fetch.ts", alsoPath: "src/users/load.ts", minConfidence: "medium", why: "jedna zmieniona linia (log → trace), inne nazwy lokalne" },
    { type: "find", kind: "near-clone", path: "src/users/checked.ts", alsoPath: "src/users/load.ts", minConfidence: "medium", why: "te same kroki plus cztery nowe — zawiera loadUser" },
    { type: "find", kind: "near-clone", path: "src/repo/runs.ts", symbol: "RunsRepository.ensureIndexes", minConfidence: "medium", why: "metoda skopiowana do innej klasy, inna kolekcja" },
    { type: "find", kind: "exact-clone", path: "src/fmt/when-a.ts", alsoPath: "src/fmt/when-b.ts", minConfidence: "high", why: "formatowanie to nie zmiana — kopia L1" },
    { type: "avoid", kind: "near-clone", path: "src/fmt/when-b.ts", why: "inaczej złamane linie to nie prawie kopia" },
    { type: "avoid", kind: "near-clone", path: "src/cart/sum.ts", why: "inny szkielet" },
  ],
  async steps(ctx) {
    const near = (ctx.report()?.findings ?? []).filter((f) => f.kind === "near-clone");
    const relation = (f) => f.evidence.find((e) => e.label === "relation")?.value;
    const contains = near.find((f) => f.locations.some((l) => l.path === "src/users/checked.ts"));
    const fetched = near.find((f) => f.locations.some((l) => l.path === "src/users/fetch.ts"));
    const diff = (fetched?.evidence ?? []).find((e) => e.label === "diff")?.value ?? "";
    return [
      check("dopisane kroki → relacja „contains”, a mniejsza funkcja pierwsza", relation(contains) === "contains" && contains?.locations[0]?.symbol === "loadUser", JSON.stringify(contains?.locations ?? [])),
      check("diff prawie kopii pokazuje zmienioną linię z obu stron", diff.includes("audit.log(") && diff.includes("audit.trace("), diff),
      check(
        "metoda nie paruje się z całą klasą, w której leży jej kopia",
        !near.some((f) => f.locations.some((l) => l.symbol === "JobsRepository" || l.symbol === "RunsRepository")),
        JSON.stringify(near.map((f) => f.locations.map((l) => l.symbol))),
      ),
    ];
  },
};
