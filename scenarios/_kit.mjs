/**
 * Small builders shared by scenarios: package.json bodies, a function with a known cyclomatic
 * complexity, and repeated-commit helpers for git-history signals.
 */

export function pkg(name, extra = {}) {
  return `${JSON.stringify({ name, version: "1.0.0", private: true, type: "module", ...extra }, null, 2)}\n`;
}

/** A function with exactly `branches` if-statements → cyclomatic complexity branches + 1. */
export function branchyFunction(name, branches) {
  const ifs = Array.from(
    { length: branches },
    (_, i) => `  if (input === ${i}) {\n    total += ${i * 3 + 1};\n  }`,
  ).join("\n");
  return `export function ${name}(input: number): number {\n  let total = 0;\n${ifs}\n  return total;\n}\n`;
}

/** n commits that each touch `files` (content varies by round so git sees a change). */
export function rounds(n, files, { message = (i) => `change ${i}`, startDaysAgo = 90 } = {}) {
  return Array.from({ length: n }, (_, i) => ({
    message: message(i),
    daysAgo: startDaysAgo - i * 2,
    files: Object.fromEntries(Object.entries(files).map(([p, body]) => [p, body(i)])),
  }));
}

/** 25-line business function used for copy-paste clones. */
export function invoiceBlock(fn) {
  return `export function ${fn}(lines: { price: number; qty: number; vat: number }[]): number {
  let net = 0;
  let tax = 0;
  for (const line of lines) {
    if (line.qty <= 0) {
      continue;
    }
    const lineNet = line.price * line.qty;
    net += lineNet;
    if (line.vat > 0) {
      tax += Math.round(lineNet * line.vat) / 100;
    } else {
      tax += 0;
    }
  }
  const gross = net + tax;
  if (gross > 10000) {
    return Math.round(gross * 0.98 * 100) / 100;
  }
  if (gross > 5000) {
    return Math.round(gross * 0.99 * 100) / 100;
  }
  return Math.round(gross * 100) / 100;
}
`;
}
