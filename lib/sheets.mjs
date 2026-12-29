// Contact sheet (slides in a row, video slides with three frames from the clip) and check sheet
// (the safe box, every text line, and every face or product found, drawn on each slide).
import { spawnSync } from "node:child_process";
import sharp from "sharp";
import { W, H, SAFE } from "./looks/base.mjs";
import { textBoxes } from "./checks.mjs";

const TW = 360, TH = 450, GAP = 24, PAD = 28, s = TW / W;

function frameAt(mp4, t) {
  const r = spawnSync("ffmpeg", ["-v", "error", "-ss", String(t), "-i", mp4, "-frames:v", "1", "-vf", `scale=${TW / 3 - 4}:-2`, "-f", "image2pipe", "-c:v", "png", "-"], { maxBuffer: 64 * 1024 * 1024 });
  return r.status === 0 && r.stdout.length ? r.stdout : null;
}
function durOf(mp4) {
  const r = spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", mp4], { encoding: "utf8" });
  return Number(r.stdout) || 0;
}

export async function contactSheet(slides, file, { title = "", videos = {} } = {}) {
  const N = slides.length;
  const hasVid = Object.keys(videos).length > 0;
  const width = PAD * 2 + N * TW + (N - 1) * GAP;
  const top = title ? 70 : PAD;
  const height = top + TH + 50 + (hasVid ? TH / 3 + 40 : 0);
  const comps = [], svg = [];
  if (title) svg.push(`<text x="${PAD}" y="44" font-family="Arial" font-size="26" font-weight="700" fill="#fff">${title.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</text>`);
  for (let i = 0; i < N; i++) {
    const x = PAD + i * (TW + GAP);
    comps.push({ input: await sharp(slides[i]).resize(TW, TH).png().toBuffer(), left: x, top });
    svg.push(`<text x="${x}" y="${top + TH + 30}" font-family="Arial" font-size="20" fill="#bbb">slide ${i + 1}${videos[i + 1] ? "  ·  VIDEO " + durOf(videos[i + 1]).toFixed(1) + " s" : ""}</text>`);
    if (videos[i + 1]) {
      const d = durOf(videos[i + 1]);
      for (let k = 0; k < 3; k++) {
        const f = frameAt(videos[i + 1], Math.max(0, (d * (k + 0.5)) / 3));
        if (f) comps.push({ input: f, left: x + k * (TW / 3), top: top + TH + 46 });
      }
      svg.push(`<rect x="${x + 10}" y="${top + 10}" width="96" height="34" rx="6" fill="#000" opacity=".7"/><text x="${x + 22}" y="${top + 34}" font-family="Arial" font-size="20" font-weight="700" fill="#fff">▶ video</text>`);
    }
  }
  comps.push({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${svg.join("")}</svg>`), left: 0, top: 0 });
  await sharp({ create: { width, height, channels: 3, background: "#161616" } }).composite(comps).jpeg({ quality: 90 }).toFile(file);
  return file;
}

// subjects: { slide: [{kind,label,box}] } in slide pixels.
export async function checkSheet(slides, metrics, subjects, file, issues = []) {
  const N = slides.length;
  const width = PAD * 2 + N * TW + (N - 1) * GAP, height = PAD + TH + 120;
  const comps = [], svg = [];
  for (let i = 0; i < N; i++) {
    const x = PAD + i * (TW + GAP);
    comps.push({ input: await sharp(slides[i]).resize(TW, TH).png().toBuffer(), left: x, top: PAD });
    const R = (b, stroke, dash = "") => `<rect x="${(x + b[0] * s).toFixed(1)}" y="${(PAD + b[1] * s).toFixed(1)}" width="${(b[2] * s).toFixed(1)}" height="${(b[3] * s).toFixed(1)}" fill="none" stroke="${stroke}" stroke-width="1.6" ${dash}/>`;
    svg.push(R([SAFE.x, SAFE.top, W - 2 * SAFE.x, H - SAFE.top - SAFE.bottom], "#22e07a", 'stroke-dasharray="6 4"'));
    for (const t of textBoxes(metrics, i + 1, { withCards: false })) svg.push(R(t.box, "#3aa0ff"));
    for (const sub of subjects[i + 1] || []) svg.push(R(sub.box, sub.kind === "face" ? "#ff2d55" : sub.kind === "hand" ? "#ff9f0a" : "#ffd60a"));
    const bad = issues.filter((q) => q.slide === i + 1 && q.level === "fail").length, warn = issues.filter((q) => q.slide === i + 1 && q.level === "warn").length;
    svg.push(`<text x="${x}" y="${PAD + TH + 30}" font-family="Arial" font-size="20" fill="${bad ? "#ff453a" : warn ? "#ffd60a" : "#30d158"}">slide ${i + 1}: ${bad ? bad + " fail" : warn ? warn + " warning" : "ok"}</text>`);
  }
  svg.push(`<text x="${PAD}" y="${PAD + TH + 80}" font-family="Arial" font-size="19" fill="#999">green dashed = Instagram safe area · blue = text · red = face · orange = hand · yellow = product</text>`);
  comps.push({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${svg.join("")}</svg>`), left: 0, top: 0 });
  await sharp({ create: { width, height, channels: 3, background: "#161616" } }).composite(comps).jpeg({ quality: 90 }).toFile(file);
  return file;
}
