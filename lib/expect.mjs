/**
 * Ground truth for planted scenarios. `find` = Dustmap must report it (recall); `avoid` = a trap
 * Dustmap must not fall into (false positive). Each expectation may name a known bug (`knownBug`):
 * then a failure is "znany błąd" and an unexpected pass says the bug looks fixed.
 */

const RANK = { none: 0, low: 1, medium: 2, high: 3 };

function pathMatches(locPath, want) {
  if (want.endsWith("/")) return locPath.startsWith(want);
  return locPath === want;
}

function matches(f, e) {
  if (e.kind && f.kind !== e.kind) return false;
  if (e.category && f.category !== e.category) return false;
  const locs = f.locations ?? [];
  if (e.path && !locs.some((l) => pathMatches(l.path, e.path))) return false;
  if (e.alsoPath && !locs.some((l) => pathMatches(l.path, e.alsoPath))) return false;
  if (e.symbol && !locs.some((l) => l.symbol === e.symbol)) return false;
  if (e.minLocations && locs.length < e.minLocations) return false;
  return true;
}

function describe(e) {
  const bits = [e.kind ?? e.category ?? "dowolne", e.path, e.alsoPath && `+ ${e.alsoPath}`, e.symbol && `#${e.symbol}`];
  return bits.filter(Boolean).join(" ");
}

/** → [{ label, why, ok, status: "ok"|"fail"|"known"|"fixed?", detail }] */
export function checkExpectations(report, expectations) {
  const findings = report?.findings ?? [];
  return expectations.map((e) => {
    const hits = findings.filter((f) => matches(f, e));
    let ok;
    let detail;
    if (e.type === "find") {
      const min = RANK[e.minConfidence ?? "low"];
      const good = hits.filter((f) => RANK[f.confidence] >= min);
      ok = good.length > 0;
      detail = ok
        ? `znalezione (${good.map((f) => f.confidence).join(", ")})`
        : hits.length
          ? `jest, ale za niska pewność: ${hits.map((f) => f.confidence).join(", ")} < ${e.minConfidence}`
          : "nie znalezione";
    } else {
      const max = RANK[e.maxConfidence ?? "none"];
      const bad = hits.filter((f) => RANK[f.confidence] > max);
      ok = bad.length === 0;
      detail = ok
        ? hits.length
          ? `jest, ale z dozwoloną pewnością (${hits.map((f) => f.confidence).join(", ")})`
          : "nie zgłoszone — dobrze"
        : `fałszywy alarm: ${bad.map((f) => `${f.kind}/${f.confidence}`).join(", ")}`;
    }
    const status = e.knownBug ? (ok ? "fixed?" : "known") : ok ? "ok" : "fail";
    return {
      label: `${e.type === "find" ? "znajdź" : "unikaj"}: ${describe(e)}`,
      why: e.why,
      ok,
      status,
      detail: e.knownBug ? `${detail} [${e.knownBug}]` : detail,
    };
  });
}

/** Turn a boolean check into the same shape as an expectation result. */
export function check(label, ok, detail = "", knownBug) {
  const status = knownBug ? (ok ? "fixed?" : "known") : ok ? "ok" : "fail";
  return { label, ok, status, detail: knownBug ? `${detail} [${knownBug}]` : detail };
}
