/**
 * Build throwaway git repos from a scenario spec (files + dated commits) and take tamper-evident
 * snapshots of a tree, so every run can prove Dustmap's one invariant: the scanned repo is untouched.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

const DAY_MS = 24 * 60 * 60 * 1000;

export function git(cwd, args, env = {}) {
  return execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, ...env },
    maxBuffer: 256 * 1024 * 1024,
  }).trimEnd();
}

export function freshDir(dir) {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  return dir;
}

function writeTree(root, files) {
  for (const [rel, content] of Object.entries(files)) {
    const abs = path.join(root, rel);
    if (content === null) {
      rmSync(abs, { force: true });
      continue;
    }
    mkdirSync(path.dirname(abs), { recursive: true });
    writeFileSync(abs, content);
  }
}

/**
 * spec = {
 *   commits: [{ message, daysAgo, author?, files: { "path": "content" | Buffer | null } }],
 *   worktree?: { "path": content }   // left uncommitted (untracked or modified)
 *   init?: false                     // true by default; false = plain folder, no git at all
 *   noCommit?: true                  // git init but zero commits (no HEAD)
 * }
 */
export function buildRepo(dir, spec) {
  freshDir(dir);
  if (spec.init === false) {
    for (const c of spec.commits ?? []) writeTree(dir, c.files);
    if (spec.worktree) writeTree(dir, spec.worktree);
    return dir;
  }
  git(dir, ["init", "-q", "-b", "main"]);
  git(dir, ["config", "user.email", "lab@dustmap.test"]);
  git(dir, ["config", "user.name", "Dustmap Lab"]);
  git(dir, ["config", "core.autocrlf", "false"]);
  for (const c of spec.noCommit ? [] : spec.commits ?? []) {
    writeTree(dir, c.files);
    git(dir, ["add", "-A"]);
    const when = new Date(Date.now() - (c.daysAgo ?? 1) * DAY_MS).toISOString();
    const author = c.author ?? "Dustmap Lab <lab@dustmap.test>";
    git(dir, ["commit", "-q", "--allow-empty", "-m", c.message, `--author=${author}`], {
      GIT_AUTHOR_DATE: when,
      GIT_COMMITTER_DATE: when,
    });
  }
  if (spec.noCommit) for (const c of spec.commits ?? []) writeTree(dir, c.files);
  if (spec.worktree) writeTree(dir, spec.worktree);
  return dir;
}

/** sha1 of every file (except .git internals) + git status — anything Dustmap could have touched. */
export function snapshotTree(root) {
  const files = {};
  const walk = (abs) => {
    let entries;
    try {
      entries = readdirSync(abs, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      if (e.name === ".git") continue;
      const child = path.join(abs, e.name);
      const rel = path.relative(root, child).split(path.sep).join("/");
      if (e.isSymbolicLink()) {
        files[rel] = `symlink:${lstatSync(child).size}`;
      } else if (e.isDirectory()) {
        walk(child);
      } else if (e.isFile()) {
        files[rel] = createHash("sha1").update(readFileSync(child)).digest("hex");
      }
    }
  };
  walk(root);
  let status = null;
  let head = null;
  if (existsSync(path.join(root, ".git"))) {
    try {
      status = git(root, ["status", "--porcelain=v1", "-uall"]);
    } catch {
      status = "(git status failed)";
    }
    try {
      head = git(root, ["rev-parse", "HEAD"]);
    } catch {
      head = null;
    }
  }
  return { files, status, head };
}

/** Human-readable differences between two snapshots; empty array = untouched. */
export function diffSnapshots(before, after) {
  const out = [];
  for (const [p, h] of Object.entries(after.files)) {
    if (!(p in before.files)) out.push(`nowy plik: ${p}`);
    else if (before.files[p] !== h) out.push(`zmieniony plik: ${p}`);
  }
  for (const p of Object.keys(before.files)) if (!(p in after.files)) out.push(`usunięty plik: ${p}`);
  if (before.status !== after.status) out.push("zmienił się `git status`");
  if (before.head !== after.head) out.push(`zmienił się HEAD: ${before.head} → ${after.head}`);
  return out;
}
