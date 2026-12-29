#!/usr/bin/env node
// Shared video runner, copied from the seedance skill. social-carousel calls it for 3-6 s video slides
// (models limited in skill.json: Seedance 2.6 Flash by default, Seedance 2.6, Kling 4.5).
// Make video with Seedance 2.6 / 2.5, Happy Wan and Kling 4.5 on fal, Pika or Higgsfield.
// No packages needed. Node 18+.
//
//   node video.mjs models
//   node video.mjs price  --model seedance-2.6 --duration 5 --resolution 720p --start first.png
//   node video.mjs run    --model seedance-2.6 --duration 5 --resolution 720p --start first.png \
//                         --prompt-file shot1.txt --name shot1 --out clips --yes
//   node video.mjs status --out clips            (waits for open jobs and downloads them; never submits)
//
// Inputs:  --start <img>  first frame     --end <img>  last frame     --ref <img> (repeat) reference images
//          --prompt "..." or --prompt-file f.txt     --aspect 16:9|9:16|1:1|4:3|3:4|21:9
//          --provider auto|fal|pika|higgsfield (default auto = cheapest connected)   --no-audio
// Safety:  run prints the price and stops unless --yes is given. A --name already in <out>/jobs.json
//          is never submitted again; run status to collect it.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { detect, runCli, hfApiKey } from "./lib/connect.mjs";

// ---------- models ----------
// Prices: list prices in US dollars, checked 29.12.2026. Pika prices come live from its free quote API.
const PX = { "480p": 854 * 480, "720p": 1280 * 720, "1080p": 1920 * 1080, "4k": 3840 * 2160 };
const tokPerSec = (res) => (PX[res] * 24) / 1024; // Seedance bills video tokens: width x height x 24 fps / 1024
export const MODELS = {
  "seedance-2.6": {
    label: "Seedance 2.6", family: "seedance", res: ["720p", "1080p", "4k"], dur: [4, 30], good: "cinematic shots, products, action, camera control",
    fal: { text: "bytedance/seedance-2.6/text-to-video", frames: "bytedance/seedance-2.6/image-to-video", ref: "bytedance/seedance-2.6/reference-to-video", perMTok: 23.4 },
    pika: { text: "bytedance/seedance-2.6/text-to-video", frames: "bytedance/seedance-2.6/image-to-video", ref: "bytedance/seedance-2.6/reference-to-video", perMTok: { "720p": 11.3, "1080p": 12.4, "4k": 5 } },
    hfCli: "seedance_2_6",
  },
  "seedance-2.6-flash": {
    label: "Seedance 2.6 Flash", family: "seedance", res: ["720p", "1080p"], dur: [4, 30], good: "cheap Seedance drafts",
    fal: { text: "bytedance/seedance-2.6/flash/text-to-video", frames: "bytedance/seedance-2.6/flash/image-to-video", ref: "bytedance/seedance-2.6/flash/reference-to-video", perMTok: 9.4 },
    pika: { text: "bytedance/seedance-2.6-flash/text-to-video", frames: "bytedance/seedance-2.6-flash/image-to-video", ref: "bytedance/seedance-2.6-flash/reference-to-video", perMTok: { "720p": 3.76, "1080p": 3.36 } },
  },
  "seedance-2.5": {
    label: "Seedance 2.5", family: "seedance", res: ["480p", "720p", "1080p", "4k"], dur: [4, 30], good: "480p drafts of a Seedance shot",
    fal: { text: "bytedance/seedance-2.5/us/text-to-video", frames: "bytedance/seedance-2.5/us/image-to-video", ref: "bytedance/seedance-2.5/us/reference-to-video", perMTok: 21.4 },
    pika: { text: "bytedance/seedance-2.5/text-to-video", frames: "bytedance/seedance-2.5/image-to-video", ref: "bytedance/seedance-2.5/reference-to-video", perMTok: { "480p": 10.7, "720p": 10.7, "1080p": 11.7, "4k": 4.7 } },
    hfCli: "seedance_2_5", hfApi: { text: "bytedance/seedance-2.5/text-to-video", frames: "bytedance/seedance-2.5/image-to-video" },
  },
  "happy-wan": {
    label: "Happy Wan", family: "happywan", res: ["480p", "720p", "1080p"], dur: [2, 45], good: "talking scenes, Hebrew lip-sync, long one-takes up to 45 s",
    fal: { text: "alibaba/happy-wan/text-to-video", frames: "alibaba/happy-wan/image-to-video", ref: "alibaba/happy-wan/reference-to-video", perSec: { "480p": 0.05, "720p": 0.1, "1080p": 0.2 } },
    pika: { text: "alibaba/happywan/text-to-video", frames: "alibaba/happywan/image-to-video", ref: "alibaba/happywan/reference-to-video", perSec: { "480p": 0.05, "720p": 0.1, "1080p": 0.2 } },
    hfCli: "happy_wan", hfApi: { text: "alibaba/happy-wan/text-to-video", frames: "alibaba/happy-wan/image-to-video", ref: "alibaba/happy-wan/reference-to-video", perSec: { "480p": 0.05, "720p": 0.1, "1080p": 0.2 } },
  },
  "kling-4.5": {
    label: "Kling 4.5 Preview", family: "kling", res: ["480p", "1080p"], dur: [3, 45], good: "first and last frame, 480p draft that finishes at 1080p",
    fal: { text: "kling/v4.5-preview/text-to-video", frames: "kling/v4.5-preview/image-to-video", ref: "kling/v4.5-preview/reference-to-video", perSec: { "480p": 0.066, "1080p": 0.246 } },
    pika: { text: "kling/kling-4.5-preview/text-to-video", frames: "kling/kling-4.5-preview/image-to-video", ref: "kling/kling-4.5-preview/reference-to-video-pika", perSec: { "480p": 0.066, "1080p": 0.246 } },
    hfCli: "kling_4_5_preview", hfApi: { text: "kling-video/v4.5-preview/text-to-video", frames: "kling-video/v4.5-preview/image-to-video", perSec: { "480p": 0.049, "1080p": 0.197 } },
  },
};

// A model skill ships skill.json to limit the runner to its own models: {"models": [...], "default": "..."}
const SKILL_CFG = (() => { try { return JSON.parse(fs.readFileSync(new URL("./skill.json", import.meta.url), "utf8")); } catch { return {}; } })();
const ALLOWED = SKILL_CFG.models || Object.keys(MODELS);
const DEFAULT_MODEL = SKILL_CFG.default || ALLOWED[0];

// ---------- args ----------
const argv = process.argv.slice(2);
const cmd = argv[0];
const A = { ref: [] };
for (let i = 1; i < argv.length; i++) {
  const k = argv[i];
  if (!k.startsWith("--")) continue;
  const key = k.slice(2);
  if (["yes", "no-audio", "json"].includes(key)) { A[key] = true; continue; }
  const v = argv[++i];
  if (v === undefined) die(`${k} needs a value`);
  if (key === "ref") A.ref.push(v); else A[key] = v;
}
function die(m, code = 1) { console.error(`Stopped: ${m}`); process.exit(code); }
const usd = (n) => (Number.isFinite(n) ? `$${n.toFixed(2)}` : "unknown");

// ---------- job shape ----------
function plan() {
  const key = A.model || DEFAULT_MODEL;
  const model = ALLOWED.includes(key) && MODELS[key];
  if (!model) die(`unknown --model ${key}. This skill runs: ${ALLOWED.join(", ")}`);
  const dur = Number(A.duration || 5);
  if (!Number.isInteger(dur) || dur < model.dur[0] || dur > model.dur[1]) die(`--duration must be a whole number ${model.dur[0]}-${model.dur[1]} for ${model.label}`);
  const res = A.resolution || model.res[0];
  if (!model.res.includes(res)) die(`${model.label} offers ${model.res.join(", ")}. For a cheap draft see the SKILL.md draft table.`);
  const mode = A.ref.length ? "ref" : A.start || A.end ? "frames" : "text";
  if (mode === "ref" && (A.start || A.end)) die("a first or last frame cannot be mixed with --ref. Put the opening picture first in --ref and write 'open exactly on @Image1'.");
  if (A.end && !A.start && model.family === "seedance") die("Seedance needs --start when you give --end");
  for (const f of [A.start, A.end, ...A.ref].filter(Boolean)) if (!/^https?:/.test(f) && !fs.existsSync(f)) die(`file not found: ${f}`);
  return { model, key, dur, res, mode, aspect: A.aspect || "16:9", audio: !A["no-audio"] };
}

// ---------- prices ----------
async function pikaQuote(p, body) {
  try {
    const r = await fetch(`https://api.dev.pika.art/catalog/apis/${p.model.pika[p.mode]}/quote`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(20000) });
    const j = await r.json();
    return r.ok && j.sell_usd ? Number(j.sell_usd) : null;
  } catch { return null; }
}
function staticPrice(p, provider) {
  const t = provider === "higgsfield" ? p.model.hfApi : p.model[provider];
  if (!t) return null;
  if (t.perSec) return t.perSec[p.res] != null ? t.perSec[p.res] * p.dur : null;
  if (t.perMTok) { const rate = typeof t.perMTok === "number" ? t.perMTok : t.perMTok[p.res]; return rate == null ? null : (tokPerSec(p.res) * p.dur * rate) / 1e6; }
  return null;
}
function supports(p, provider, conn) {
  if (provider === "higgsfield") {
    const api = !!(p.model.hfApi && p.model.hfApi[p.mode]);
    if (conn.route === "cli") return !!p.model.hfCli;
    if (conn.route === "api") return api;
    return !!p.model.hfCli || api; // not connected yet: say whether either route offers it
  }
  return !!(p.model[provider] && p.model[provider][p.mode]);
}
async function quotes(p, conn) {
  const rows = [];
  for (const prov of ["pika", "fal", "higgsfield"]) {
    const c = conn[prov];
    const ok = supports(p, prov, c);
    const row = { provider: prov, connected: c.connected, route: c.route, supported: !!ok, usd: null, credits: null };
    if (ok) {
      if (prov === "pika") row.usd = (await pikaQuote(p, body("pika", p, placeholderUrls(p)))) ?? staticPrice(p, "pika");
      else if (prov === "fal") row.usd = staticPrice(p, "fal");
      else if (c.route === "cli") row.credits = hfCost(p, c);
      else row.usd = staticPrice(p, "higgsfield");
    }
    rows.push(row);
  }
  return rows;
}
function placeholderUrls(p) {
  const u = "https://example.com/frame.png";
  return { start: p.mode === "frames" && A.start ? u : null, end: A.end ? u : null, refs: A.ref.map(() => u) };
}
function hfCost(p, c) {
  const r = runCli(c.cli, ["generate", "cost", p.model.hfCli, ...hfFlags(p), "--json"], { timeout: 90000 });
  if (r.code !== 0) return null;
  try { const j = JSON.parse(r.out); return j.credits ?? j.cost ?? j.total ?? r.out.slice(0, 80); } catch { return r.out.slice(0, 80); }
}

// ---------- request bodies ----------
function body(provider, p, u) {
  const prompt = readPrompt(false) || "placeholder";
  const fam = p.model.family;
  const b = { prompt, resolution: p.res };
  if (provider === "fal") {
    if (fam === "seedance") {
      Object.assign(b, { duration: String(p.dur), generate_audio: p.audio });
      if (p.mode === "frames") { b.image_url = u.start; if (u.end) b.end_image_url = u.end; }
      else b.aspect_ratio = p.aspect;
      if (p.mode === "ref") b.image_urls = u.refs;
    } else if (fam === "happywan") {
      Object.assign(b, { duration: p.dur, audio: p.audio, aspect_ratio: p.mode === "frames" ? "adaptive" : p.aspect });
      if (p.mode === "frames") { if (u.start) b.start_image_url = u.start; if (u.end) b.end_image_url = u.end; }
      if (p.mode === "ref") b.reference_image_urls = u.refs;
    } else {
      b.duration = p.dur;
      if (p.mode === "frames") { if (u.start) b.start_image_url = u.start; if (u.end) b.end_image_url = u.end; }
      else b.aspect_ratio = p.aspect;
      if (p.mode === "ref") b.image_urls = u.refs;
    }
  } else if (provider === "pika") {
    b.duration = p.dur;
    if (fam === "seedance") {
      b.generate_audio = p.audio;
      if (p.mode === "frames") { b.image_url = u.start; if (u.end) b.end_image_url = u.end; b.ratio = "adaptive"; }
      else b.ratio = p.aspect;
      if (p.mode === "ref") b.image_urls = u.refs;
      if (p.res === "480p") b.draft = true;
    } else if (fam === "happywan") {
      Object.assign(b, { audio: p.audio, ratio: p.mode === "frames" ? "adaptive" : p.aspect });
      if (p.mode === "frames") { if (u.start) b.first_frame_url = u.start; if (u.end) b.last_frame_url = u.end; }
      if (p.mode === "ref") b.reference_image_urls = u.refs;
    } else {
      if (p.mode === "frames") { if (u.start) b.image_url = u.start; if (u.end) b.last_frame_url = u.end; }
      else b.aspect_ratio = p.aspect;
      if (p.mode === "ref") { b.image_urls = u.refs; b.generate_audio = p.audio; }
    }
  } else { // Higgsfield API
    b.duration = p.dur;
    if (p.mode === "frames") { if (u.start) b.image_url = u.start; if (u.end) b.end_image_url = u.end; }
    else if (fam !== "seedance") b.aspect_ratio = p.aspect;
    if (fam !== "kling") b.generate_audio = p.audio;
    if (fam === "kling" && p.res === "480p") b.draft = true;
    if (p.mode === "ref") b.image_urls = u.refs;
  }
  return b;
}
function hfFlags(p) {
  const f = ["--duration", String(p.dur), "--resolution", p.res];
  if (p.mode !== "frames") f.push("--aspect_ratio", p.aspect);
  if (p.model.family === "seedance") f.push("--mode", p.mode === "text" ? "t2v" : "omni_reference");
  if (p.model.family === "happywan") f.push("--generate_audio", String(p.audio));
  if (A.start) f.push("--start-image", A.start);
  if (A.end) f.push("--end-image", A.end);
  for (const r of A.ref) f.push("--image-references", r);
  return f;
}
function readPrompt(required = true) {
  if (A["prompt-file"]) { if (!fs.existsSync(A["prompt-file"])) die(`prompt file not found: ${A["prompt-file"]}`); return fs.readFileSync(A["prompt-file"], "utf8").trim(); }
  if (A.prompt) return A.prompt;
  if (required) die("give --prompt or --prompt-file");
  return "";
}

// ---------- uploads ----------
const mime = (f) => ({ ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".png": "image/png" })[path.extname(f).toLowerCase()] || "image/png";
async function upload(provider, conn, f) {
  if (/^https?:/.test(f)) return f;
  const bytes = fs.readFileSync(f), ct = mime(f);
  if (provider === "fal") {
    if (conn.fal.route === "cli") {
      const r = runCli(conn.fal.cli, ["upload", f, "--json"], { timeout: 180000 });
      const m = (r.out.match(/https:\/\/[^"\s]+/) || [])[0];
      if (r.code !== 0 || !m) die(`genmedia upload failed: ${(r.err || r.out).slice(0, 300)}`);
      return m;
    }
    const j = await call("https://rest.alpha.fal.ai/storage/upload/initiate?storage_type=fal-cdn-v3", { method: "POST", headers: falH(), body: JSON.stringify({ content_type: ct, file_name: path.basename(f) }) });
    await fetch(j.upload_url, { method: "PUT", headers: { "Content-Type": ct }, body: bytes });
    return j.file_url;
  }
  if (provider === "pika") {
    const j = await call("https://api.dev.pika.art/v1/media/uploads", { method: "POST", headers: pikaH(), body: JSON.stringify({ content_type: ct, size_bytes: bytes.length }) });
    if (j.upload_url) { const r = await fetch(j.upload_url, { method: j.method || "PUT", headers: j.headers || { "Content-Type": ct }, body: bytes }); if (!r.ok) die(`Pika upload failed (${r.status})`); }
    return j.url;
  }
  const j = await call("https://api.higgsfield.ai/files/generate-upload-url", { method: "POST", headers: hfH(), body: JSON.stringify({ content_type: ct }) });
  const r = await fetch(j.upload_url, { method: "PUT", headers: j.upload_headers || { "Content-Type": ct }, body: bytes });
  if (!r.ok) die(`Higgsfield upload failed (${r.status})`);
  return j.public_url;
}
const falH = () => ({ Authorization: `Key ${process.env.FAL_KEY}`, "Content-Type": "application/json" });
const pikaH = (extra = {}) => ({ "X-API-Key": process.env.PIKA_API_KEY, "Content-Type": "application/json", ...extra });
const hfH = () => ({ Authorization: `Key ${hfApiKey()}`, "Content-Type": "application/json" });
async function call(url, opts = {}) {
  const r = await fetch(url, { ...opts, signal: AbortSignal.timeout(120000) });
  const t = await r.text();
  let j; try { j = JSON.parse(t); } catch { j = { raw: t }; }
  if (!r.ok) { const e = new Error(`${r.status} ${t.slice(0, 400)}`); e.status = r.status; throw e; }
  return j;
}

// ---------- jobs file ----------
const outDir = () => path.resolve(A.out || "clips");
const jobsFile = () => path.join(outDir(), "jobs.json");
const loadJobs = () => (fs.existsSync(jobsFile()) ? JSON.parse(fs.readFileSync(jobsFile(), "utf8")) : {});
const saveJobs = (j) => { fs.mkdirSync(outDir(), { recursive: true }); fs.writeFileSync(jobsFile(), JSON.stringify(j, null, 2)); };

async function submit(provider, conn, p, name) {
  const prompt = readPrompt();
  if (provider === "higgsfield" && conn.higgsfield.route === "cli") {
    const r = runCli(conn.higgsfield.cli, ["generate", "create", p.model.hfCli, ...hfFlags(p), "--json"], { input: prompt, timeout: 300000 });
    if (r.code !== 0) throw new Error(r.err || r.out);
    const id = (r.out.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i) || [])[0];
    if (!id) throw new Error(`no job id in: ${r.out.slice(0, 300)}`);
    return { route: "higgsfield-cli", request_id: id };
  }
  const urls = { start: A.start ? await upload(provider, conn, A.start) : null, end: A.end ? await upload(provider, conn, A.end) : null, refs: [] };
  for (const r of A.ref) urls.refs.push(await upload(provider, conn, r));
  const b = { ...body(provider, p, urls), prompt };
  const endpoint = provider === "higgsfield" ? p.model.hfApi[p.mode] : p.model[provider][p.mode];
  if (provider === "fal" && conn.fal.route === "cli") {
    const args = ["run", endpoint, "--async", "--json"];
    for (const [k, v] of Object.entries(b)) args.push(`--${k}`, Array.isArray(v) ? JSON.stringify(v) : String(v));
    const r = runCli(conn.fal.cli, args, { timeout: 180000 });
    const id = (r.out.match(/"request_id"\s*:\s*"([^"]+)"/) || [])[1];
    if (r.code !== 0 || !id) throw new Error((r.err || r.out).slice(0, 500));
    return { route: "fal-cli", endpoint, request_id: id };
  }
  if (provider === "fal") {
    const j = await call(`https://queue.fal.run/${endpoint}`, { method: "POST", headers: falH(), body: JSON.stringify(b) });
    return { route: "fal-api", endpoint, request_id: j.request_id, status_url: j.status_url, response_url: j.response_url };
  }
  if (provider === "pika") {
    const idem = crypto.createHash("sha256").update(name + JSON.stringify(b)).digest("hex").slice(0, 32);
    const j = await call(`https://api.dev.pika.art/v1/media/${endpoint}`, { method: "POST", headers: pikaH({ "Idempotency-Key": idem }), body: JSON.stringify(b) });
    return { route: "pika-api", endpoint, request_id: j.id };
  }
  const j = await call(`https://api.higgsfield.ai/${endpoint}`, { method: "POST", headers: hfH(), body: JSON.stringify(b) });
  return { route: "higgsfield-api", endpoint, request_id: j.request_id, status_url: j.status_url };
}

// One look at a job. Returns { state: "pending"|"done"|"failed", url?, note? }. Never submits.
async function poll(job, conn) {
  try {
    if (job.route === "fal-cli") {
      const r = runCli(conn.fal.cli, ["status", job.endpoint, job.request_id, "--json"], { timeout: 60000 });
      if (/COMPLETED/i.test(r.out)) {
        const d = runCli(conn.fal.cli, ["status", job.endpoint, job.request_id, "--result", "--json"], { timeout: 120000 });
        const m = (d.out.match(/"url"\s*:\s*"(https:[^"]+\.(?:mp4|mov)[^"]*)"/) || [])[1];
        const draft = (d.out.match(/"draft_id"\s*:\s*"([^"]+)"/) || [])[1];
        return m ? { state: "done", url: m, draft_id: draft } : { state: "failed", note: d.out.slice(0, 300) };
      }
      if (/FAILED|ERROR/i.test(r.out) && !/IN_QUEUE|IN_PROGRESS/.test(r.out)) return { state: "failed", note: r.out.slice(0, 300) };
      return { state: "pending", note: (r.out.match(/IN_QUEUE|IN_PROGRESS/) || ["waiting"])[0] };
    }
    if (job.route === "fal-api") {
      const base = job.status_url || `https://queue.fal.run/${job.endpoint.split("/").slice(0, 2).join("/")}/requests/${job.request_id}/status`;
      const s = await call(base, { headers: falH() });
      if (s.status === "COMPLETED") {
        const res = await call(job.response_url || base.replace(/\/status$/, ""), { headers: falH() });
        return res.video?.url ? { state: "done", url: res.video.url, draft_id: res.draft_id } : { state: "failed", note: JSON.stringify(res).slice(0, 300) };
      }
      return { state: "pending", note: s.status };
    }
    if (job.route === "pika-api") {
      const s = await call(`https://api.dev.pika.art/v1/media/jobs/${job.request_id}`, { headers: pikaH() });
      if (s.status === "completed") return { state: "done", url: s.output?.video?.url || s.output?.url, cost: s.billing?.charge_micro_usd != null ? s.billing.charge_micro_usd / 1e6 : null };
      if (["failed", "cancelled"].includes(s.status)) return { state: "failed", note: JSON.stringify(s.error || s.status).slice(0, 300) };
      return { state: "pending", note: s.status };
    }
    if (job.route === "higgsfield-api") {
      const s = await call(job.status_url || `https://api.higgsfield.ai/requests/${job.request_id}/status`, { headers: hfH() });
      if (s.status === "completed") return { state: "done", url: s.video?.url };
      if (["failed", "nsfw", "canceled"].includes(s.status)) return { state: "failed", note: s.status };
      return { state: "pending", note: s.status };
    }
    if (job.route === "higgsfield-cli") {
      const r = runCli(conn.higgsfield.cli, ["generate", "get", job.request_id, "--json"], { timeout: 60000 });
      const st = (r.out.match(/"status"\s*:\s*"([^"]+)"/) || [])[1] || "";
      const url = (r.out.match(/https:\/\/[^"\s]+\.(?:mp4|mov)[^"\s]*/) || [])[0];
      if (/complete/i.test(st) && url) return { state: "done", url };
      if (/fail|nsfw|cancel/i.test(st)) return { state: "failed", note: st };
      return { state: "pending", note: st || "waiting" };
    }
  } catch (e) {
    if (e.status && e.status < 500 && e.status !== 429) return { state: "failed", note: e.message.slice(0, 300) };
    return { state: "pending", note: `network: ${e.message.slice(0, 120)}` };
  }
  return { state: "failed", note: `unknown route ${job.route}` };
}

async function waitJobs(names, conn, minutes) {
  const jobs = loadJobs();
  const t0 = Date.now();
  let open = names.filter((n) => jobs[n] && jobs[n].state === "pending");
  while (open.length) {
    for (const n of open) {
      const r = await poll(jobs[n], conn);
      if (r.state === "done") {
        const file = path.join(outDir(), `${n}.mp4`);
        const v = await fetch(r.url);
        fs.writeFileSync(file, Buffer.from(await v.arrayBuffer()));
        Object.assign(jobs[n], { state: "done", file, url: r.url, finished_at: new Date().toISOString(), ...(r.draft_id ? { draft_id: r.draft_id } : {}), ...(r.cost != null ? { charged_usd: r.cost } : {}) });
        console.log(`done   ${n} -> ${file}${r.cost != null ? `  (charged ${usd(r.cost)})` : ""}`);
      } else if (r.state === "failed") {
        Object.assign(jobs[n], { state: "failed", note: r.note });
        console.log(`failed ${n}: ${r.note}`);
      } else jobs[n].last = r.note;
      saveJobs(jobs);
    }
    open = open.filter((n) => jobs[n].state === "pending");
    if (!open.length || Date.now() - t0 > minutes * 60000) break;
    process.stdout.write(`waiting on ${open.join(", ")} (${Math.round((Date.now() - t0) / 1000)} s)\n`);
    await new Promise((r) => setTimeout(r, 10000));
  }
  if (open.length) console.log(`Still running: ${open.join(", ")}. Run the same status command again later. Nothing will be submitted twice.`);
}

// ---------- commands ----------
async function main() {
  if (cmd === "models") {
    for (const [k, m] of Object.entries(MODELS).filter(([k]) => ALLOWED.includes(k))) console.log(`${k.padEnd(20)} ${m.res.join("/").padEnd(22)} ${m.dur[0]}-${m.dur[1]} s   ${m.good}`);
    return;
  }
  const conn = await detect();
  if (cmd === "price" || cmd === "run") {
    const p = plan();
    const rows = await quotes(p, conn);
    const pick = choose(rows);
    console.log(`${p.model.label}, ${p.mode === "frames" ? "first/last frame" : p.mode === "ref" ? `${A.ref.length} reference image(s)` : "text only"}, ${p.dur} s, ${p.res}`);
    for (const r of rows) {
      const price = !r.supported ? "not offered" : r.credits != null ? `${r.credits} credits` : r.usd != null ? `about ${usd(r.usd)}` : "price unknown";
      console.log(`  ${r.provider.padEnd(11)} ${(r.connected ? `connected (${r.route})` : "not connected").padEnd(22)} ${price}${pick && pick.provider === r.provider ? "   <- recommended" : ""}`);
    }
    if (cmd === "price") { if (!pick) console.log("No connected provider offers this. Run: node setup.mjs"); return; }

    const name = A.name || die("give --name for this shot (it becomes <name>.mp4)");
    if (!/^[A-Za-z0-9_-]+$/.test(name)) die("--name may use letters, digits, - and _ only");
    const jobs = loadJobs();
    if (jobs[name]) die(`"${name}" was already submitted (${jobs[name].state}). Run: node video.mjs status --out "${outDir()}". To make a new take, use a new --name.`, 3);
    const provider = A.provider && A.provider !== "auto" ? A.provider : pick?.provider;
    const row = rows.find((r) => r.provider === provider);
    if (!row || !row.connected) die(`${provider || "no provider"} is not connected. Run: node setup.mjs`);
    if (!row.supported) die(`${provider} does not offer ${p.model.label} for this kind of job`);
    readPrompt();
    const priceTxt = row.credits != null ? `${row.credits} Higgsfield credits` : usd(row.usd);
    if (!A.yes) {
      console.log(`\nPrice for "${name}" on ${provider}: ${priceTxt}. Nothing was sent.\nAsk the user. Only after a clear yes, run the same command with --yes.`);
      process.exit(2);
    }
    const sub = await submit(provider, conn, p, name);
    jobs[name] = { provider, model: p.key, mode: p.mode, duration: p.dur, resolution: p.res, price: priceTxt, state: "pending", submitted_at: new Date().toISOString(), ...sub };
    saveJobs(jobs);
    console.log(`submitted ${name} on ${provider} (${sub.route}), id ${sub.request_id}. Saved in ${jobsFile()}`);
    await waitJobs([name], conn, Number(A.wait || 20));
    return;
  }
  if (cmd === "finalize") {
    // Turn an approved 480p draft (Kling 4.5, or Seedance 2.5 on Pika/Higgsfield) into the 1080p final.
    const jobs = loadJobs(), src = jobs[A.name || die("give --name of the approved draft")];
    if (!src || src.state !== "done") die(`"${A.name}" is not a finished job in ${jobsFile()}`);
    if (src.resolution !== "480p" || !["kling-4.5", "seedance-2.5"].includes(src.model)) die("only 480p drafts of kling-4.5 or seedance-2.5 can be finalized");
    const as = A.as || `${A.name}-1080p`;
    if (jobs[as]) die(`"${as}" already exists. Run status, or choose another --as`, 3);
    const m = MODELS[src.model], price = m.family === "kling" ? (src.provider === "higgsfield" ? 0.197 : 0.246) * src.duration : (tokPerSec("1080p") * src.duration * (src.provider === "pika" ? 11.7 : 21.4)) / 1e6;
    if (!A.yes) { console.log(`Final 1080p of "${A.name}" on ${src.provider}: about ${usd(price)}. Nothing was sent. Ask the user, then add --yes.`); process.exit(2); }
    let sub;
    if (src.route === "fal-api" || src.route === "fal-cli") {
      if (src.model !== "kling-4.5" || !src.draft_id) die("this fal job has no draft_id; render the final as a new take instead");
      const endpoint = "kling/v4.5-preview/draft-to-video";
      if (src.route === "fal-cli") {
        const r = runCli(conn.fal.cli, ["run", endpoint, "--async", "--json", "--draft_id", src.draft_id]);
        sub = { route: "fal-cli", endpoint, request_id: (r.out.match(/"request_id"\s*:\s*"([^"]+)"/) || [])[1] };
      } else {
        const j = await call(`https://queue.fal.run/${endpoint}`, { method: "POST", headers: falH(), body: JSON.stringify({ draft_id: src.draft_id }) });
        sub = { route: "fal-api", endpoint, request_id: j.request_id, status_url: j.status_url, response_url: j.response_url };
      }
    } else if (src.route === "pika-api") {
      const endpoint = src.model === "kling-4.5" ? "kling/kling-4.5-preview/draft-to-video" : "bytedance/seedance-2.5/draft-to-video";
      const j = await call(`https://api.dev.pika.art/v1/media/${endpoint}`, { method: "POST", headers: pikaH({ "Idempotency-Key": `final-${src.request_id}` }), body: JSON.stringify({ draft_job_id: src.request_id }) });
      sub = { route: "pika-api", endpoint, request_id: j.id };
    } else if (src.route === "higgsfield-cli") {
      const r = runCli(conn.higgsfield.cli, ["generate", "create", m.hfCli, "--draft_job_id", src.request_id, "--json"], { input: "finalize", timeout: 300000 });
      sub = { route: "higgsfield-cli", request_id: (r.out.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i) || [])[0] };
    } else die("finalize is not wired for this route; render the 1080p as a new take");
    if (!sub.request_id) die("the provider did not return a job id");
    jobs[as] = { provider: src.provider, model: src.model, mode: "finalize", duration: src.duration, resolution: "1080p", price: usd(price), state: "pending", submitted_at: new Date().toISOString(), from: A.name, ...sub };
    saveJobs(jobs);
    console.log(`submitted ${as} (final of ${A.name})`);
    await waitJobs([as], conn, Number(A.wait || 20));
    return;
  }
  if (cmd === "status") {
    const jobs = loadJobs();
    const names = A.name ? [A.name] : Object.keys(jobs);
    if (!names.length) die(`no jobs in ${jobsFile()}`);
    for (const n of names) if (jobs[n]) console.log(`${n.padEnd(16)} ${jobs[n].state.padEnd(8)} ${jobs[n].provider} ${jobs[n].model} ${jobs[n].price}${jobs[n].file ? `  ${jobs[n].file}` : ""}`);
    await waitJobs(names, conn, Number(A.wait || 20));
    return;
  }
  console.log(fs.readFileSync(new URL(import.meta.url), "utf8").split("\n").slice(1, 17).map((l) => l.replace(/^\/\/ ?/, "")).join("\n"));
}

// Cheapest connected provider in dollars; Higgsfield credits count only when nothing else is connected.
function choose(rows) {
  const ok = rows.filter((r) => r.connected && r.supported);
  const priced = ok.filter((r) => r.usd != null).sort((a, b) => a.usd - b.usd);
  return priced[0] || ok[0] || null;
}

main().catch((e) => die(e.message));
