/**
 * Talk to Dustmap only through its public surfaces: the CLI bin and the MCP server over stdio
 * (newline-delimited JSON-RPC). No imports from Dustmap's packages — the lab is an outside user.
 */
import { spawn, spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const labRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const labConfig = JSON.parse(readFileSync(path.join(labRoot, "lab.config.json"), "utf8"));
export const dustmapRepo = path.resolve(labRoot, process.env.DUSTMAP_REPO ?? labConfig.dustmapRepo);

const cliBin = path.join(dustmapRepo, "packages", "cli", "bin", "dustmap.mjs");
const mcpBin = path.join(dustmapRepo, "packages", "mcp", "bin", "dustmap-mcp.mjs");

export function assertDustmapPresent() {
  if (!existsSync(cliBin)) {
    throw new Error(`Nie widzę Dustmapa: brak ${cliBin}. Ustaw DUSTMAP_REPO albo lab.config.json → dustmapRepo.`);
  }
}

export function dustmapCommit() {
  const r = spawnSync("git", ["rev-parse", "--short=12", "HEAD"], { cwd: dustmapRepo, encoding: "utf8" });
  const dirty = spawnSync("git", ["status", "--porcelain", "--", "packages"], { cwd: dustmapRepo, encoding: "utf8" });
  return `${(r.stdout ?? "").trim() || "?"}${(dirty.stdout ?? "").trim() ? "+zmiany" : ""}`;
}

/** A Node stack trace on stderr means Dustmap crashed instead of reporting a clean error. */
export function looksLikeCrash(stderr) {
  return /\n\s+at .+\(.+:\d+:\d+\)/.test(stderr) || /\bUnhandled|TypeError:|ReferenceError:|RangeError:/.test(stderr);
}

export function cli(args, { cwd = labRoot, timeoutMs = labConfig.timeouts.commandMs, env = {} } = {}) {
  const t0 = Date.now();
  const r = spawnSync(process.execPath, [cliBin, ...args], {
    cwd,
    encoding: "utf8",
    windowsHide: true,
    timeout: timeoutMs,
    maxBuffer: 512 * 1024 * 1024,
    env: { ...process.env, FORCE_COLOR: "0", ...env },
  });
  const stderr = r.stderr ?? "";
  return {
    code: r.status,
    signal: r.signal,
    timedOut: r.error?.code === "ETIMEDOUT",
    stdout: r.stdout ?? "",
    stderr,
    ms: Date.now() - t0,
    crashed: r.status === null || ![0, 1, 2].includes(r.status) || looksLikeCrash(stderr),
  };
}

/** Same as `cli`, but non-blocking — for races (two scans at once). */
export function cliAsync(args, { cwd = labRoot, timeoutMs = labConfig.timeouts.scanMs, env = {} } = {}) {
  const t0 = Date.now();
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [cliBin, ...args], { cwd, windowsHide: true, env: { ...process.env, FORCE_COLOR: "0", ...env } });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (d) => (stdout += d));
    child.stderr.on("data", (d) => (stderr += d));
    const timer = setTimeout(() => child.kill(), timeoutMs);
    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({ code, stdout, stderr, ms: Date.now() - t0, timedOut: code === null, crashed: code === null || ![0, 1, 2].includes(code) || looksLikeCrash(stderr) });
    });
  });
}

export function cliJson(args, opts) {
  const r = cli([...args, "--json"], opts);
  let json = null;
  try {
    json = JSON.parse(r.stdout);
  } catch {
    json = null;
  }
  return { ...r, json };
}

export const REPORT_FILES = { full: "report.json", diff: "report.diff.json" };

export function readReport(outDir, kind = "full") {
  const file = path.join(outDir, REPORT_FILES[kind]);
  if (!existsSync(file)) return null;
  return JSON.parse(readFileSync(file, "utf8"));
}

const HEX16 = /^[a-f0-9]{16}$/;

/** Structural checks of report v1 from the outside (the contract a consumer relies on). */
export function validateReport(report) {
  const bad = [];
  if (!report || typeof report !== "object") return ["raport nie jest obiektem JSON"];
  if (report.schema !== "dustmap.report/v1") bad.push(`schema = ${JSON.stringify(report.schema)}`);
  if (!report.scan?.commit) bad.push("brak scan.commit");
  if (!Array.isArray(report.findings)) return [...bad, "findings nie jest tablicą"];
  const seen = new Set();
  for (const f of report.findings) {
    const where = `${f.kind}@${f.locations?.[0]?.path ?? "?"}`;
    if (!HEX16.test(f.fingerprint ?? "")) bad.push(`${where}: zły fingerprint ${f.fingerprint}`);
    if (seen.has(f.fingerprint)) bad.push(`${where}: zdublowany fingerprint ${f.fingerprint}`);
    seen.add(f.fingerprint);
    if (!Array.isArray(f.locations) || f.locations.length === 0) bad.push(`${where}: brak lokacji`);
    for (const l of f.locations ?? []) {
      if (typeof l.path !== "string" || l.path.includes("\\") || path.isAbsolute(l.path) || l.path.startsWith("..")) {
        bad.push(`${where}: ścieżka nie jest względna POSIX: ${l.path}`);
      }
    }
    if (!["low", "medium", "high"].includes(f.confidence)) bad.push(`${where}: confidence ${f.confidence}`);
    if (typeof f.verifyHint !== "string" || f.verifyHint.length < 5) bad.push(`${where}: brak verifyHint`);
  }
  const total = Object.values(report.summary?.byCategory ?? {}).reduce((a, b) => a + b, 0);
  if (total !== report.findings.length) bad.push(`summary.byCategory = ${total}, a findings = ${report.findings.length}`);
  return bad.slice(0, 20);
}

/** Minimal MCP stdio client: initialize once, then tools/call. Measures raw reply bytes. */
export async function mcpSession(cwd, { timeoutMs = labConfig.timeouts.commandMs } = {}) {
  const child = spawn(process.execPath, [mcpBin], {
    cwd,
    env: { ...process.env, DUSTMAP_CWD: cwd },
    stdio: ["pipe", "pipe", "pipe"],
    windowsHide: true,
  });
  let buf = "";
  let stderr = "";
  const waiting = new Map();
  child.stdout.setEncoding("utf8");
  child.stdout.on("data", (d) => {
    buf += d;
    let i;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (!line) continue;
      let msg;
      try {
        msg = JSON.parse(line);
      } catch {
        continue;
      }
      const w = waiting.get(msg.id);
      if (w) {
        waiting.delete(msg.id);
        w({ msg, bytes: Buffer.byteLength(line, "utf8") });
      }
    }
  });
  child.stderr.on("data", (d) => (stderr += d));
  let nextId = 1;
  const request = (method, params) =>
    new Promise((resolve, reject) => {
      const id = nextId++;
      const timer = setTimeout(() => {
        waiting.delete(id);
        reject(new Error(`MCP ${method}: brak odpowiedzi po ${timeoutMs} ms. stderr: ${stderr.slice(-400)}`));
      }, timeoutMs);
      waiting.set(id, (r) => {
        clearTimeout(timer);
        resolve(r);
      });
      child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id, method, params })}\n`);
    });

  await request("initialize", {
    protocolVersion: "2025-06-18",
    capabilities: {},
    clientInfo: { name: "dustmap-lab", version: "0.0.0" },
  });
  child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" })}\n`);

  return {
    async call(tool, args = {}) {
      const { msg } = await request("tools/call", { name: tool, arguments: args });
      if (msg.error) return { error: msg.error.message, isError: true, json: null, bytes: 0 };
      const text = msg.result?.content?.find((c) => c.type === "text")?.text ?? "";
      let json = null;
      try {
        json = JSON.parse(text);
      } catch {
        json = null;
      }
      return { isError: Boolean(msg.result?.isError), text, json, bytes: Buffer.byteLength(text, "utf8") };
    },
    async listTools() {
      const { msg } = await request("tools/list", {});
      return (msg.result?.tools ?? []).map((t) => t.name);
    },
    stderr: () => stderr,
    close() {
      child.stdin.end();
      child.kill();
    },
  };
}
