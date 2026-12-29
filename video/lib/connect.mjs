// Shared helpers: load keys, find the CLIs, and tell which providers are connected.
// Copied from the seedance skill's shared video runner (github.com/guyaga/seedance); keys also come from the carousel skill's .env.
// No packages needed. Node 18+.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

export const SKILL_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const WIN = process.platform === "win32";

// Keys can live in the environment, in a .env next to this skill, or in a .env in the current folder.
// The environment always wins. Values are never printed.
export function loadEnv() {
  for (const f of [path.join(SKILL_DIR, ".env"), path.join(SKILL_DIR, "..", ".env"), path.join(process.cwd(), ".env")]) {
    if (!fs.existsSync(f)) continue;
    for (const line of fs.readFileSync(f, "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*(?:export\s+)?([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (!m || process.env[m[1]]) continue;
      const v = m[2].replace(/^["']|["']$/g, "");
      if (v && !/your-|here$/i.test(v)) process.env[m[1]] = v;
    }
  }
}

// Find a CLI. Returns { cmd, pre } so it can be run without a shell (safe for prompts with quotes).
export function findCli(name, extra = []) {
  const tries = [];
  const r = spawnSync(WIN ? "where" : "which", [name], { encoding: "utf8" });
  if (r.status === 0) tries.push(...r.stdout.split(/\r?\n/).filter(Boolean));
  tries.push(...extra);
  for (const p of tries) {
    if (!fs.existsSync(p)) continue;
    if (WIN && /\.cmd$/i.test(p)) {
      // npm shim: run the package's JS entry with this Node instead of going through cmd.exe
      const txt = fs.readFileSync(p, "utf8");
      const m = txt.match(/"%dp0%\\([^"]+\.js)"/);
      if (m) return { cmd: process.execPath, pre: [path.join(path.dirname(p), m[1])], path: p };
      continue;
    }
    if (WIN && !/\.(exe|com)$/i.test(p) && fs.existsSync(p + ".cmd")) continue;
    return { cmd: p, pre: [], path: p };
  }
  return null;
}

export function runCli(cli, args, opts = {}) {
  const r = spawnSync(cli.cmd, [...cli.pre, ...args], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, timeout: opts.timeout || 120000, input: opts.input });
  return { code: r.status, out: (r.stdout || "").trim(), err: (r.stderr || "").trim() || (r.error ? String(r.error.message) : "") };
}

export const genmediaCli = () => findCli("genmedia", [
  path.join(process.env.LOCALAPPDATA || "", "genmedia", "bin", "genmedia.exe"),
  path.join(os.homedir(), ".genmedia", "bin", "genmedia"),
  path.join(os.homedir(), ".local", "bin", "genmedia"),
]);
export const higgsfieldCli = () => findCli("higgsfield");

function genmediaHasKey() {
  try {
    const c = JSON.parse(fs.readFileSync(path.join(os.homedir(), ".genmedia", "config.json"), "utf8"));
    return Object.entries(c).some(([k, v]) => /key/i.test(k) && v && typeof v === "string");
  } catch { return false; }
}

export const hfApiKey = () => process.env.HF_API_KEY || (process.env.HF_API_KEY_ID && process.env.HF_API_KEY_SECRET ? `${process.env.HF_API_KEY_ID}:${process.env.HF_API_KEY_SECRET}` : "");

// What is connected. check=true also makes free network calls to confirm the keys work.
export async function detect({ check = false } = {}) {
  loadEnv();
  const out = {};
  const gm = genmediaCli();
  out.fal = { cli: gm, cliKey: genmediaHasKey(), apiKey: !!process.env.FAL_KEY };
  out.fal.connected = !!(out.fal.apiKey || (gm && out.fal.cliKey));
  out.fal.route = gm && (out.fal.apiKey || out.fal.cliKey) ? "cli" : out.fal.apiKey ? "api" : null;

  out.pika = { apiKey: !!process.env.PIKA_API_KEY, connected: !!process.env.PIKA_API_KEY, route: process.env.PIKA_API_KEY ? "api" : null };
  if (check && out.pika.apiKey) {
    try {
      const r = await fetch("https://api.dev.pika.art/billing/balance", { headers: { "X-API-Key": process.env.PIKA_API_KEY }, signal: AbortSignal.timeout(20000) });
      const j = await r.json().catch(() => ({}));
      out.pika.ok = r.ok; out.pika.note = r.ok ? `balance ${JSON.stringify(j).slice(0, 120)}` : `key refused (${r.status})`;
      if (!r.ok) { out.pika.connected = false; out.pika.route = null; }
    } catch (e) { out.pika.note = `could not reach Pika: ${e.message}`; }
  }

  const hf = higgsfieldCli();
  out.higgsfield = { cli: hf, apiKey: !!hfApiKey() };
  if (hf) {
    const s = runCli(hf, ["account", "status"], { timeout: 30000 });
    const txt = `${s.out}\n${s.err}`;
    out.higgsfield.cliLogin = s.code === 0;
    out.higgsfield.cliNote = s.code === 0 ? "logged in" : /workspace/i.test(txt) ? "no workspace selected" : /auth|login|session|token/i.test(txt) ? "not logged in" : txt.split("\n")[0].slice(0, 120);
  }
  out.higgsfield.connected = !!(out.higgsfield.cliLogin || out.higgsfield.apiKey);
  out.higgsfield.route = out.higgsfield.cliLogin ? "cli" : out.higgsfield.apiKey ? "api" : null;

  if (check && out.fal.apiKey) {
    try {
      const r = await fetch("https://api.fal.ai/v1/models/pricing?endpoint_id=alibaba/happy-wan/image-to-video", { headers: { Authorization: `Key ${process.env.FAL_KEY}` }, signal: AbortSignal.timeout(20000) });
      out.fal.ok = r.ok; if (!r.ok) out.fal.note = `key refused (${r.status})`;
    } catch (e) { out.fal.note = `could not reach fal: ${e.message}`; }
  }
  return out;
}
