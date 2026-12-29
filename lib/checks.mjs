// Checks run on every build: text inside Instagram's safe box, right-to-left direction for Hebrew,
// no text left overflowing, fonts really loaded, nothing over faces or products, and Instagram's file limits.
import * as fs from "node:fs";
import * as path from "node:path";
import { spawnSync } from "node:child_process";
import { W, H, SAFE } from "./looks/base.mjs";

const inter = (a, b) => Math.max(0, Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]));

// Text boxes per slide, in slide coordinates. Card backgrounds count as covering too.
export function textBoxes(metrics, slide, { withCards = true, withDeco = false } = {}) {
  const off = (slide - 1) * W;
  const out = [];
  for (const t of metrics.texts) {
    if (t.slide !== slide || (t.deco && !withDeco)) continue;
    for (const r of t.rects) out.push({ text: t.text, box: [r[0] - off, r[1], r[2], r[3]] });
    if (withCards && t.solid) out.push({ text: t.text, box: [t.box[0] - off, t.box[1], t.box[2], t.box[3]], card: true });
  }
  return out;
}

export function layoutChecks(ctx, metrics) {
  const issues = [];
  const box = [SAFE.x, SAFE.top, W - 2 * SAFE.x, H - SAFE.top - SAFE.bottom];
  for (let s = 1; s <= ctx.N; s++) {
    for (const t of textBoxes(metrics, s, { withCards: false })) {
      const b = t.box;
      const out = b[0] < box[0] - 1 || b[1] < box[1] - 1 || b[0] + b[2] > box[0] + box[2] + 1 || b[1] + b[3] > box[1] + box[3] + 1;
      if (out) issues.push({ slide: s, level: "fail", check: "safe-margin", msg: `"${t.text.slice(0, 30)}" leaves the safe area (x ${Math.round(b[0])}..${Math.round(b[0] + b[2])}, y ${Math.round(b[1])}..${Math.round(b[1] + b[3])})` });
    }
  }
  for (const t of metrics.texts) {
    if (t.deco) continue;
    if (ctx.lang === "he" && /[\u0590-\u05FF]/.test(t.text) && t.dir !== "rtl") issues.push({ slide: t.slide, level: "fail", check: "rtl", msg: `"${t.text.slice(0, 30)}" is not set right-to-left` });
    if (ctx.lang === "he" && /^[.,:;!?…-]/.test(t.text)) issues.push({ slide: t.slide, level: "warn", check: "rtl", msg: `"${t.text.slice(0, 30)}" starts with punctuation` });
    if (t.overflow) issues.push({ slide: t.slide, level: "warn", check: "fit", msg: `"${t.text.slice(0, 30)}" is too long for its box even at the smallest size: shorten it` });
  }
  for (const [fam, ok] of Object.entries(metrics.fonts)) if (!ok) issues.push({ slide: 0, level: "fail", check: "font", msg: `font ${fam} did not load (needs internet for Google Fonts)` });
  return issues;
}

// subjects: { slide: [{kind, label, box}] }. A face under text fails; a product under text warns.
export function subjectChecks(ctx, metrics, subjects) {
  const issues = [];
  for (const [s, list] of Object.entries(subjects)) {
    const texts = textBoxes(metrics, Number(s));
    for (const sub of list) {
      const area = sub.box[2] * sub.box[3] || 1;
      const covered = texts.reduce((a, t) => a + inter(t.box, sub.box), 0) / area;
      const limit = sub.kind === "product" ? 0.15 : 0.03;
      if (covered > limit) issues.push({ slide: Number(s), level: sub.kind === "product" ? "warn" : "fail", check: "covers-" + sub.kind, msg: `text covers ${Math.round(covered * 100)}% of the ${sub.kind} (${sub.label})`, covered });
    }
  }
  return issues;
}

// ---------- Instagram file check ----------
function probe(file) {
  const r = spawnSync("ffprobe", ["-v", "error", "-print_format", "json", "-show_streams", "-show_format", file], { encoding: "utf8" });
  return r.status === 0 ? JSON.parse(r.stdout) : null;
}
function moovFirst(file) {
  const fd = fs.openSync(file, "r");
  const buf = Buffer.alloc(Math.min(fs.statSync(file).size, 4 * 1024 * 1024));
  fs.readSync(fd, buf, 0, buf.length, 0); fs.closeSync(fd);
  const m = buf.indexOf("moov"), d = buf.indexOf("mdat");
  return m >= 0 && (d < 0 || m < d);
}

// Limits from Meta's Instagram Graph API media specs (checked 29.12.2026): images JPEG, max 8 MB, 4:5 to 1.91:1;
// video MP4/MOV, H.264 or HEVC, 4:2:0, 23-60 fps, max 1920 px wide, max 25 Mbps, AAC max 48 kHz, moov first,
// at least 3 s. Carousel videos: up to 60 s here (Instagram's carousel limit), all items in the first item's shape.
export function instagramCheck(files) {
  const rows = [];
  let shape = null;
  if (files.length < 2 || files.length > 20) rows.push({ file: "-", ok: false, notes: [`a carousel has 2 to 20 items (this has ${files.length})`] });
  if (files.length > 10) rows.push({ file: "-", ok: true, notes: ["more than 10 items: some scheduling tools still post only 10"] });
  for (const f of files) {
    const notes = [];
    const size = fs.statSync(f).size;
    if (/\.jpe?g$/i.test(f) || /\.png$/i.test(f)) {
      const p = probe(f);
      const st = p?.streams?.[0];
      if (!/\.jpe?g$/i.test(f)) notes.push("not JPEG (Instagram's API wants JPEG)");
      if (size > 8 * 1024 * 1024) notes.push(`${(size / 1048576).toFixed(1)} MB, over 8 MB`);
      if (st) {
        const ar = st.width / st.height;
        if (ar < 0.799 || ar > 1.911) notes.push(`shape ${st.width}x${st.height} is outside 4:5..1.91:1`);
        shape = shape ?? ar;
        if (Math.abs(ar - shape) > 0.01) notes.push("not the same shape as the first item");
      }
      rows.push({ file: path.basename(f), type: "image", ok: !notes.length, notes });
      continue;
    }
    const p = probe(f);
    if (!p) { rows.push({ file: path.basename(f), type: "video", ok: false, notes: ["ffprobe could not read it"] }); continue; }
    const v = p.streams.find((s) => s.codec_type === "video"), a = p.streams.find((s) => s.codec_type === "audio");
    const dur = Number(p.format.duration), fps = eval(v.avg_frame_rate || "0") || 0, br = Number(p.format.bit_rate || 0);
    const ar = v.width / v.height;
    if (!["h264", "hevc"].includes(v.codec_name)) notes.push(`codec ${v.codec_name}, needs H.264 or HEVC`);
    if (v.pix_fmt !== "yuv420p") notes.push(`pixel format ${v.pix_fmt}, needs yuv420p`);
    if (fps < 23 || fps > 60) notes.push(`${fps.toFixed(1)} fps, needs 23-60`);
    if (v.width > 1920) notes.push(`${v.width} px wide, max 1920`);
    if (dur < 3 || dur > 60) notes.push(`${dur.toFixed(1)} s, a carousel video needs 3-60 s`);
    if (br > 25e6) notes.push(`${(br / 1e6).toFixed(1)} Mbps, max 25`);
    if (a && (a.codec_name !== "aac" || Number(a.sample_rate) > 48000 || a.channels > 2)) notes.push(`audio ${a.codec_name} ${a.sample_rate} Hz ${a.channels} ch, needs AAC <=48 kHz mono/stereo`);
    if (!moovFirst(f)) notes.push("moov atom is not at the front (re-encode with -movflags +faststart)");
    if (size > 100 * 1024 * 1024) notes.push(`${(size / 1048576).toFixed(0)} MB, keep under 100 MB`);
    shape = shape ?? ar;
    if (Math.abs(ar - shape) > 0.01) notes.push(`shape ${v.width}x${v.height} differs from the first item (Instagram would crop it)`);
    rows.push({ file: path.basename(f), type: "video", ok: !notes.length, notes, info: `${v.width}x${v.height} ${v.codec_name} ${fps.toFixed(0)} fps ${dur.toFixed(1)} s ${(br / 1e6).toFixed(1)} Mbps${a ? " aac" : " no audio"}` });
  }
  return { ok: rows.every((r) => r.ok), rows };
}
