#!/usr/bin/env node
// Seamless panorama carousel: design one wide canvas (N x 1080 by 1350), cut it into N slides pixel-exact,
// prove the seams line up, and optionally turn slides into video or the whole thing into one long reel.
//
//   node panorama.mjs --slides 4 --hook "..." --points "A|B" --cta "..." [--bg-prompt "..."] [--reel]
//   node panorama.mjs --spec my-panorama.json             (full control: every element and position)
//   node panorama.mjs --canvas wide-design.png --slides 5 (split a wide design made elsewhere, e.g. Canva)
import * as fs from "node:fs";
import * as path from "node:path";
import { homedir } from "node:os";
import { SLIDE_W, SLIDE_H, buildCanvas, split, verify, previewStrip, contactSheet } from "./lib/panorama.mjs";
import { hasFfmpeg, slideToVideo, fitClip, panoramaReel } from "./lib/motion.mjs";
import * as nano from "./lib/models/nano.mjs";
import * as gpt2 from "./lib/models/gpt2.mjs";

const HELP = `panorama.mjs: seamless panorama carousel

Content (quick layout):
  --slides <n>           number of slides, 2-20 (default 4)
  --hook "..."           slide 1 headline
  --points "a|b|c"       one point per middle slide ("Title: body" works)
  --cta "..."            last slide
  --colors "#bg,#accent,#text"   default "#111111,#E63B2E,#F5F3EE"
Background:
  --bg-prompt "..."      AI background as ONE wide scene (Nano Banana 3, about $0.05; --model gpt2 for GPT Image)
  --bg <image>           your own wide image (cropped to fit)
  --size 1K|2K|4K        AI size (default 2K)
Other inputs:
  --look <id>            lay it out in a designed look: editorial, poster, photo, data, collage, minimal
  --spec <file.json>     full design spec (see references/panorama-spec.md); written for you on every run
  --canvas <image>       split an existing wide design as is
Formats:
  --video-slides 2,4     those slides also become 5 s MP4s that start on the exact still (mixed carousel)
  --clip 3=clip.mp4      use your own clip for slide 3 (best: an AI video that starts from slide-03.png)
  --reel                 also make one long 1080x1920 reel that travels across the panorama
  --audio <file>         music for the reel
Output:
  --out <folder>         default ~/carousels/<name>-<date>
  --name <slug>
`;

const argv = process.argv.slice(2);
if (argv.includes("--help") || argv.includes("-h")) { console.log(HELP); process.exit(0); }
const a = {};
for (let i = 0; i < argv.length; i++) {
  const k = argv[i];
  if (!k.startsWith("--")) continue;
  const key = k.slice(2);
  if (["reel"].includes(key)) { a[key] = true; continue; }
  const v = argv[++i];
  if (v === undefined) { console.error(`${k} needs a value`); process.exit(2); }
  if (key === "clip") (a.clip ||= []).push(v); else a[key] = v;
}

// --look <id>: the same quick content, laid out in one of the six designed looks (see carousel.mjs looks).
if (a.look) {
  const { build } = await import("./lib/build.mjs");
  const pts = String(a.points || "").split("|").map((x) => x.trim()).filter(Boolean);
  const N = Math.max(2, Number(a.slides) || pts.length + 2);
  const slides = [{ role: "cover", title: a.hook || "One picture. Swipe through it." }];
  for (let k = 0; k < N - 2; k++) { const [t, ...b] = (pts[k] || `Point ${k + 1}`).split(":"); slides.push({ role: "point", title: t.trim(), body: b.join(":").trim() }); }
  slides.push({ role: "cta", title: a.cta || "Save this. Follow for more.", action: "" });
  const out = path.resolve(a.out || path.join(homedir(), "carousels", `${(a.name || "panorama").replace(/[^a-z0-9-]+/gi, "-")}-${new Date().toISOString().slice(0, 10)}`));
  fs.mkdirSync(out, { recursive: true });
  const deckFile = path.join(out, "deck.json");
  const deck = { look: a.look, mode: "panorama", brand: "auto", slides, ...(a.bg ? { panorama: { image: path.resolve(a.bg) } } : {}) };
  fs.writeFileSync(deckFile, JSON.stringify(deck, null, 2));
  const r = await build(deckFile, { out, mode: "panorama", skillDir: path.dirname((await import("node:url")).fileURLToPath(import.meta.url)) });
  process.exit(r.ok ? 0 : 1);
}

const slug = (a.name || a.hook || "panorama").toLowerCase().replace(/[^a-z0-9\u0590-\u05ff]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "panorama";
const outDir = path.resolve(a.out || path.join(homedir(), "carousels", `${slug}-${new Date().toISOString().slice(0, 10)}`));
fs.mkdirSync(outDir, { recursive: true });
let spent = 0;

// ---------- the default seamless layout ----------
function defaultSpec(N, colors) {
  const [bg, accent, text] = colors;
  const W = SLIDE_W, H = SLIDE_H, CW = N * W, M = 96;
  const points = String(a.points || "").split("|").map((s) => s.trim()).filter(Boolean);
  const el = [];
  // 1. A wave that runs through every slide: the line the eye follows while swiping.
  const amp = 70, baseY = 1080, period = W * 1.3;
  let d = `M -20 ${baseY}`;
  for (let x = 0; x <= CW + 40; x += 20) d += ` L ${x} ${(baseY + amp * Math.sin((x / period) * 2 * Math.PI)).toFixed(1)}`;
  el.push({ type: "path", d, stroke: accent, strokeWidth: 26 });
  el.push({ type: "path", d: d.replace(/L (\S+) (\S+)/g, (_, x, y) => `L ${x} ${(+y + 60).toFixed(1)}`).replace(/^M -20 (\S+)/, (_, y) => `M -20 ${+y + 60}`), stroke: text, strokeWidth: 4, opacity: 0.35 });
  // 2. Rings centred exactly on each cut: half on one slide, half on the next.
  for (let i = 1; i < N; i++) {
    el.push({ type: "circle", x: i * W, y: 1080 + amp * Math.sin(((i * W) / period) * 2 * Math.PI), r: 150, stroke: accent, strokeWidth: 10 });
    el.push({ type: "circle", x: i * W, y: 1080 + amp * Math.sin(((i * W) / period) * 2 * Math.PI), r: 46, fill: text });
  }
  // 3. A big background shape that starts on slide 1 and ends on slide 2.
  el.push({ type: "circle", x: W * 0.95, y: 380, r: 420, fill: accent, opacity: 0.12 });
  // 4. Text, always inside one slide (never on a cut).
  for (let s = 1; s <= N; s++) {
    if (s === 1) {
      el.push({ type: "text", slide: s, x: M, y: 150, text: a.hook || "One picture. Swipe through it.", size: 108, maxWidth: W - 2 * M, color: text, weight: 900 });
      el.push({ type: "text", slide: s, x: M, y: 1210, text: "SWIPE  →", size: 34, color: accent, weight: 700, letterSpacing: 4 });
    } else if (s === N && N > 1) {
      el.push({ type: "text", slide: s, x: M, y: 170, text: a.cta || "Save this. Follow for more.", size: 92, maxWidth: W - 2 * M, color: text, weight: 900 });
    } else {
      const raw = points[s - 2] || `Point ${s - 1}`;
      const [title, ...rest] = raw.split(":");
      el.push({ type: "text", slide: s, x: M, y: 90, text: String(s - 1).padStart(2, "0"), size: 210, color: accent, weight: 900 });
      el.push({ type: "text", slide: s, x: M, y: 400, text: title.trim(), size: 76, maxWidth: W - 2 * M, color: text, weight: 850 });
      if (rest.length) el.push({ type: "text", slide: s, x: M, y: 640, text: rest.join(":").trim(), size: 42, maxWidth: W - 2 * M, color: text, weight: 500, opacity: 0.85 });
    }
    el.push({ type: "text", slide: s, x: W - M - 120, y: 40, text: `${s}/${N}`, size: 30, color: text, weight: 600, opacity: 0.6, align: "right", maxWidth: 120 });
  }
  return { slides: N, background: { type: "gradient", colors: [bg, shade(bg, 30), bg] }, elements: el };
}
function shade(hex, amt) {
  const n = parseInt(hex.replace("#", ""), 16);
  const c = (v) => Math.max(0, Math.min(255, v + amt)).toString(16).padStart(2, "0");
  return `#${c(n >> 16)}${c((n >> 8) & 255)}${c(n & 255)}`;
}

// ---------- build ----------
let canvasPng, N;
if (a.canvas) {
  N = Number(a.slides) || 0;
  if (!N) { console.error("--canvas needs --slides <n>"); process.exit(2); }
  canvasPng = fs.readFileSync(a.canvas);
  console.log(`Splitting your wide design into ${N} slides...`);
} else {
  const spec = a.spec ? JSON.parse(fs.readFileSync(a.spec, "utf8")) : defaultSpec(Number(a.slides || 4), (a.colors || "#111111,#E63B2E,#F5F3EE").split(",").map((s) => s.trim()));
  N = spec.slides;
  if (!(N >= 2 && N <= 20)) { console.error("Slides must be 2 to 20."); process.exit(2); }
  let background = null;
  if (a.bg) background = fs.readFileSync(a.bg);
  else if (a["bg-prompt"]) {
    const useGpt = a.model === "gpt2";
    const mod = useGpt ? gpt2 : nano;
    if (!mod.isAvailable) { console.error(useGpt ? "OPENAI_API_KEY is not set." : "GEMINI_API_KEY is not set (or use --bg / no background)."); process.exit(3); }
    const aspect = useGpt ? (N >= 3 ? "3:1" : "21:9") : nano.nearestRatio(N * SLIDE_W, SLIDE_H);
    const prompt = `${a["bg-prompt"]}\n\nThis is ONE continuous wide panoramic image that will be cut into ${N} vertical 4:5 slides of an Instagram carousel. ` +
      "Make it a single seamless scene: no panels, no frames, no borders, no vertical lines or gaps; shapes, light and objects flow from left to right across the whole width. " +
      "No text, letters or logos. Keep the upper half calmer and darker so white text can sit on it.";
    console.log(`Making the wide background with ${useGpt ? gpt2.MODEL : nano.MODEL} (${aspect})...`);
    const r = await mod.generate({ prompt, aspect, size: a.size || "2K" });
    spent += r.cost || 0;
    fs.writeFileSync(path.join(outDir, "background.png"), r.buffer);
    background = r.buffer;
    console.log(`  background.png${r.cost ? `, about $${r.cost.toFixed(3)}` : ""}`);
    spec.background = { type: "image", path: "background.png" };
  }
  if (background && !a.spec) {
    // Keep text readable over a photo: a soft dark veil at the top of the whole canvas.
    spec.elements.unshift({ type: "svg", markup: `<defs><linearGradient id="veil" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0.65"/><stop offset="0.6" stop-color="#000" stop-opacity="0.15"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient></defs><rect width="${N * SLIDE_W}" height="${SLIDE_H}" fill="url(#veil)"/>` });
  }
  fs.writeFileSync(path.join(outDir, "panorama.json"), JSON.stringify(spec, null, 2));
  console.log(`Building the ${N * SLIDE_W}x${SLIDE_H} canvas...`);
  canvasPng = await buildCanvas(spec, { baseDir: a.spec ? path.dirname(path.resolve(a.spec)) : outDir, background });
}

const { canvas, files } = await split(canvasPng, { slides: N, outDir });
fs.writeFileSync(path.join(outDir, "panorama.png"), canvas);
const check = await verify(canvas, files);
fs.writeFileSync(path.join(outDir, "check.json"), JSON.stringify(check, null, 2));
await previewStrip(canvas, N, path.join(outDir, "preview-strip.png"));
await contactSheet(files, path.join(outDir, "contact-sheet.png"));

console.log(`\n${N} slides of ${SLIDE_W}x${SLIDE_H}: ${check.pixelExact ? "pixel-exact (slides glued back = the canvas, 0 bytes differ)" : `NOT exact, ${check.differingBytes} bytes differ`}`);
for (const s of check.seams) console.log(`  seam ${s.seam}: colour jump ${s.jump} (canvas has ${s.canvasJumpHere} at the same place; average ${check.averageColumnJump})`);

// ---------- video formats ----------
const media = [...files];
const wantVideo = a["video-slides"] || a.clip || a.reel;
if (wantVideo && !hasFfmpeg()) console.log("\nffmpeg is not installed, so no video was made. Install it: https://ffmpeg.org/download.html");
else if (wantVideo) {
  for (const n of String(a["video-slides"] || "").split(",").map(Number).filter(Boolean)) {
    if (n < 1 || n > N) continue;
    media[n - 1] = slideToVideo(files[n - 1], files[n - 1].replace(/\.png$/, ".mp4"));
    console.log(`  slide ${n} -> ${path.basename(media[n - 1])} (starts on the exact still, then pushes in)`);
  }
  for (const c of a.clip || []) {
    const [n, file] = c.split("=");
    if (!(Number(n) >= 1 && Number(n) <= N) || !fs.existsSync(file)) { console.log(`  skipped --clip ${c}`); continue; }
    media[Number(n) - 1] = fitClip(file, files[Number(n) - 1].replace(/\.png$/, ".mp4"));
    console.log(`  slide ${n} -> your clip, cropped to 1080x1350`);
  }
  if (a.reel) {
    const r = await panoramaReel(canvas, path.join(outDir, "reel.mp4"), { slides: N, audio: a.audio || null });
    console.log(`  reel.mp4: 1080x1920, ${r.seconds} s, travels across the whole panorama`);
  }
}

// ---------- hand-off to the publisher ----------
const rel = (f) => `"${f}"`;
const pub = path.join(homedir(), ".claude", "skills", "social-media-publisher", "scripts", "publish.mjs");
const lines = [
  "# Post with the social-media-publisher skill (shows a preview; add --send only after you say yes)",
  `node "${pub}" --profile <your-profile> --platforms instagram --media ${media.map(rel).join(" ")} --caption-file caption.txt`,
];
if (fs.existsSync(path.join(outDir, "reel.mp4"))) lines.push(`node "${pub}" --profile <your-profile> --platforms instagram,tiktok --media "${path.join(outDir, "reel.mp4")}" --caption-file caption.txt`);
fs.writeFileSync(path.join(outDir, "post-command.txt"), lines.join("\n") + "\n");

console.log(`\nFolder: ${outDir}`);
console.log("  panorama.png, slide-NN.png, preview-strip.png, contact-sheet.png, check.json, panorama.json, post-command.txt");
if (spent) console.log(`Spent about $${spent.toFixed(3)}`);
process.exit(check.pixelExact ? 0 : 1);
