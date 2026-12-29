// Seamless panorama carousel: one wide N x 1080 by 1350 canvas, cut into N slides pixel-exact.
// Design elements cross the slide borders on purpose, so the swipe feels like one picture.
import * as fs from "node:fs";
import * as path from "node:path";
import sharp from "sharp";

export const SLIDE_W = 1080;
export const SLIDE_H = 1350;

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const isRtl = (s) => /[\u0590-\u05FF\u0600-\u06FF]/.test(s);

// Rough word wrap by character width (good enough for bold sans headlines).
function wrap(text, size, maxWidth) {
  const perLine = Math.max(4, Math.floor(maxWidth / (size * 0.56)));
  const out = [];
  for (const para of String(text).split("\n")) {
    let line = "";
    for (const w of para.split(/\s+/)) {
      if (!w) continue;
      if ((line + " " + w).trim().length > perLine && line) { out.push(line); line = w; }
      else line = (line + " " + w).trim();
    }
    out.push(line);
  }
  return out;
}

// One element of the spec -> SVG markup. x/y are canvas pixels; with "slide": n they are inside that slide.
function elementSvg(el, W) {
  const ox = el.slide ? (el.slide - 1) * W : 0;
  const x = ox + (el.x || 0);
  const y = el.y || 0;
  const fill = el.color || el.fill || "#ffffff";
  const op = el.opacity !== undefined ? ` opacity="${el.opacity}"` : "";
  switch (el.type) {
    case "text": {
      const size = el.size || 64;
      const lh = (el.lineHeight || 1.15) * size;
      const rtl = isRtl(el.text);
      const align = el.align || (rtl ? "right" : "left");
      const anchor = align === "center" ? "middle" : align === "right" ? "end" : "start";
      const tx = align === "center" ? x + (el.maxWidth || 0) / 2 : align === "right" ? x + (el.maxWidth || 0) : x;
      const lines = el.maxWidth ? wrap(el.text, size, el.maxWidth) : String(el.text).split("\n");
      const family = el.font || "Inter, Segoe UI, Helvetica, Arial, sans-serif";
      const tspans = lines.map((l, i) => `<tspan x="${tx}" y="${y + size + i * lh}">${esc(l)}</tspan>`).join("");
      return `<text font-family="${esc(family)}" font-size="${size}" font-weight="${el.weight || 800}" fill="${fill}" text-anchor="${anchor}"${rtl ? ' direction="rtl"' : ""}${el.letterSpacing ? ` letter-spacing="${el.letterSpacing}"` : ""}${op}>${tspans}</text>`;
    }
    case "rect":
      return `<rect x="${x}" y="${y}" width="${el.w}" height="${el.h}" rx="${el.r || 0}" fill="${fill}"${el.stroke ? ` stroke="${el.stroke}" stroke-width="${el.strokeWidth || 4}"` : ""}${op}/>`;
    case "circle":
      return `<circle cx="${x}" cy="${y}" r="${el.r}" fill="${el.fill || "none"}"${el.stroke ? ` stroke="${el.stroke}" stroke-width="${el.strokeWidth || 6}"` : ""}${op}/>`;
    case "line":
      return `<line x1="${x}" y1="${y}" x2="${ox + el.x2}" y2="${el.y2}" stroke="${el.stroke || fill}" stroke-width="${el.strokeWidth || 6}" stroke-linecap="round"${el.dash ? ` stroke-dasharray="${el.dash}"` : ""}${op}/>`;
    case "path":
      return `<path d="${el.d}" fill="${el.fill || "none"}" stroke="${el.stroke || "none"}" stroke-width="${el.strokeWidth || 6}" stroke-linecap="round" stroke-linejoin="round"${op}/>`;
    case "svg":
      return el.markup;
    default:
      return "";
  }
}

// Build the wide canvas from a spec. Returns a PNG buffer of exactly N*W x H.
export async function buildCanvas(spec, { baseDir = process.cwd(), background = null } = {}) {
  const N = spec.slides;
  const W = spec.slideWidth || SLIDE_W;
  const H = spec.slideHeight || SLIDE_H;
  const CW = N * W;
  let base;
  const bg = spec.background || { type: "color", color: "#111111" };
  if (background) {
    base = await sharp(background).resize(CW, H, { fit: "cover", position: bg.position || "centre" }).png().toBuffer();
  } else if (bg.type === "image") {
    base = await sharp(path.resolve(baseDir, bg.path)).resize(CW, H, { fit: "cover", position: bg.position || "centre" }).png().toBuffer();
  } else if (bg.type === "gradient") {
    const stops = (bg.colors || ["#111111", "#333333"]).map((c, i, a) => `<stop offset="${(i / Math.max(1, a.length - 1)) * 100}%" stop-color="${c}"/>`).join("");
    base = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${CW}" height="${H}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="${bg.angle === "diagonal" ? 1 : 0}">${stops}</linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`)).png().toBuffer();
  } else {
    base = await sharp({ create: { width: CW, height: H, channels: 4, background: bg.color || "#111111" } }).png().toBuffer();
  }

  const layers = [];
  const svgParts = [];
  const flush = () => {
    if (!svgParts.length) return;
    layers.push({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${CW}" height="${H}">${svgParts.join("")}</svg>`), left: 0, top: 0 });
    svgParts.length = 0;
  };
  for (const el of spec.elements || []) {
    if (el.type === "image") {
      flush();
      const ox = el.slide ? (el.slide - 1) * W : 0;
      let img = sharp(path.resolve(baseDir, el.path)).resize(el.w, el.h, { fit: el.fit || "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } });
      let buf = await img.png().toBuffer();
      // Crop whatever falls outside the canvas so sharp can composite it.
      const left = Math.round(ox + (el.x || 0)), top = Math.round(el.y || 0);
      const meta = await sharp(buf).metadata();
      const cx0 = Math.max(0, -left), cy0 = Math.max(0, -top);
      const cw = Math.min(meta.width - cx0, CW - Math.max(0, left)), ch = Math.min(meta.height - cy0, H - Math.max(0, top));
      if (cw <= 0 || ch <= 0) continue;
      buf = await sharp(buf).extract({ left: cx0, top: cy0, width: cw, height: ch }).toBuffer();
      layers.push({ input: buf, left: Math.max(0, left), top: Math.max(0, top), ...(el.opacity !== undefined ? {} : {}) });
    } else {
      svgParts.push(elementSvg(el, W));
    }
  }
  flush();
  return sharp(base).composite(layers).removeAlpha().png().toBuffer();
}

// Cut the canvas into N slides. Pixel-exact: slide i = columns [i*W, (i+1)*W).
export async function split(canvasPng, { slides, slideWidth = SLIDE_W, outDir, prefix = "slide" }) {
  const meta = await sharp(canvasPng).metadata();
  const N = slides || Math.round(meta.width / slideWidth);
  let canvas = canvasPng;
  if (meta.width !== N * slideWidth || meta.height !== SLIDE_H) {
    canvas = await sharp(canvasPng).resize(N * slideWidth, SLIDE_H, { fit: "cover" }).png().toBuffer();
  }
  fs.mkdirSync(outDir, { recursive: true });
  const files = [];
  for (let i = 0; i < N; i++) {
    const f = path.join(outDir, `${prefix}-${String(i + 1).padStart(2, "0")}.png`);
    await sharp(canvas).extract({ left: i * slideWidth, top: 0, width: slideWidth, height: SLIDE_H }).png().toFile(f);
    files.push(f);
  }
  return { canvas, files, N };
}

// Proof that nothing was lost: glue the slides back together and compare every pixel with the canvas.
// Also measures each seam: the color jump between the last column of slide i and the first of slide i+1,
// next to the average jump between any two neighbouring columns of the canvas.
export async function verify(canvas, files) {
  const ref = await sharp(canvas).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = (await sharp(files[0]).metadata()).width;
  const H = ref.info.height;
  const joined = await sharp({ create: { width: W * files.length, height: H, channels: 3, background: "#000" } })
    .composite(files.map((f, i) => ({ input: f, left: i * W, top: 0 })))
    .removeAlpha().raw().toBuffer();
  let diff = 0;
  for (let i = 0; i < joined.length; i++) if (joined[i] !== ref.data[i]) diff++;
  const CW = ref.info.width, C = ref.info.channels;
  const colJump = (x) => { let s = 0; for (let y = 0; y < H; y++) for (let c = 0; c < 3; c++) s += Math.abs(ref.data[(y * CW + x) * C + c] - ref.data[(y * CW + x + 1) * C + c]); return s / (H * 3); };
  let avg = 0, cnt = 0;
  for (let x = 0; x < CW - 1; x += 7) { avg += colJump(x); cnt++; }
  avg /= cnt;
  const seams = [];
  for (let i = 1; i < files.length; i++) {
    const a = await sharp(files[i - 1]).extract({ left: W - 1, top: 0, width: 1, height: H }).removeAlpha().raw().toBuffer();
    const b = await sharp(files[i]).extract({ left: 0, top: 0, width: 1, height: H }).removeAlpha().raw().toBuffer();
    let s = 0; for (let k = 0; k < a.length; k++) s += Math.abs(a[k] - b[k]);
    seams.push({ seam: `${i}|${i + 1}`, jump: +(s / a.length).toFixed(2), canvasJumpHere: +colJump(i * W - 1).toFixed(2) });
  }
  return { pixelExact: diff === 0, differingBytes: diff, size: `${CW}x${H}`, averageColumnJump: +avg.toFixed(2), seams };
}

// Preview strip: the whole panorama small, with thin dividers where the slides are cut.
export async function previewStrip(canvas, N, file, { height = 540 } = {}) {
  const meta = await sharp(canvas).metadata();
  const scale = height / meta.height;
  const w = Math.round(meta.width * scale);
  const sw = w / N;
  const marks = Array.from({ length: N - 1 }, (_, i) => `<line x1="${Math.round((i + 1) * sw)}" y1="0" x2="${Math.round((i + 1) * sw)}" y2="${height}" stroke="#ffffff" stroke-width="2" stroke-dasharray="10 8" opacity="0.85"/>`).join("") +
    Array.from({ length: N }, (_, i) => `<rect x="${Math.round(i * sw + 10)}" y="10" width="44" height="30" rx="6" fill="#000" opacity="0.6"/><text x="${Math.round(i * sw + 32)}" y="32" font-family="Arial" font-size="18" font-weight="700" fill="#fff" text-anchor="middle">${i + 1}/${N}</text>`).join("");
  await sharp(canvas).resize(w, height).composite([{ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${height}">${marks}</svg>`) }]).png().toFile(file);
  return file;
}

// The 100 px tall band around a seam with the most going on (where the crossing elements are).
async function busiestBand(leftFile, rightFile) {
  const a = await sharp(leftFile).extract({ left: 1080 - 8, top: 0, width: 8, height: 1350 }).greyscale().raw().toBuffer();
  const b = await sharp(rightFile).extract({ left: 0, top: 0, width: 8, height: 1350 }).greyscale().raw().toBuffer();
  const rowVar = [];
  for (let y = 0; y < 1350; y++) {
    const px = [...a.subarray(y * 8, y * 8 + 8), ...b.subarray(y * 8, y * 8 + 8)];
    rowVar.push(px.reduce((t, v) => t + Math.abs(v - px[0]), 0));
  }
  let best = 625, bestScore = -1;
  for (let y = 0; y <= 1250; y += 10) {
    let s = 0; for (let k = 1; k < 100; k++) s += rowVar[y + k] + Math.abs(a[(y + k) * 8] - a[(y + k - 1) * 8]);
    if (s > bestScore) { bestScore = s; best = y; }
  }
  return best;
}

// Contact sheet: row 1 = the slides side by side with gaps (how Instagram shows them one by one),
// row 2 = a 3x zoom of every seam: right edge of slide i | left edge of slide i+1, cut on the red tick.
export async function contactSheet(files, file) {
  const N = files.length;
  const tw = 360, th = 450, gap = 24, pad = 24;
  const zoomW = 120, zoomH = 300, z = 3; // 60 px each side, 100 px tall, x3
  const width = Math.max(pad * 2 + N * tw + (N - 1) * gap, pad * 2 + (N - 1) * (zoomW * z / 1 + gap));
  const seamRowY = pad + th + 90;
  const height = seamRowY + zoomH + 70;
  const comps = [];
  for (let i = 0; i < N; i++) {
    comps.push({ input: await sharp(files[i]).resize(tw, th).png().toBuffer(), left: pad + i * (tw + gap), top: pad });
  }
  const labels = [];
  for (let i = 0; i < N - 1; i++) {
    const top = await busiestBand(files[i], files[i + 1]);
    const right = await sharp(files[i]).extract({ left: 1080 - 60, top, width: 60, height: 100 }).toBuffer();
    const left = await sharp(files[i + 1]).extract({ left: 0, top, width: 60, height: 100 }).toBuffer();
    const pair = await sharp({ create: { width: 120, height: 100, channels: 3, background: "#000" } })
      .composite([{ input: right, left: 0, top: 0 }, { input: left, left: 60, top: 0 }]).png().toBuffer();
    const big = await sharp(pair).resize(120 * z, 100 * z, { kernel: "nearest" }).png().toBuffer();
    const x = pad + i * (120 * z + gap);
    comps.push({ input: big, left: x, top: seamRowY });
    labels.push(`<text x="${x}" y="${seamRowY - 14}" font-family="Arial" font-size="20" fill="#fff">seam ${i + 1}|${i + 2} (x${z}, cut at the red ticks)</text>`,
      `<line x1="${x + 60 * z}" y1="${seamRowY - 8}" x2="${x + 60 * z}" y2="${seamRowY}" stroke="#ff3b30" stroke-width="3"/>`,
      `<line x1="${x + 60 * z}" y1="${seamRowY + zoomH}" x2="${x + 60 * z}" y2="${seamRowY + zoomH + 8}" stroke="#ff3b30" stroke-width="3"/>`);
  }
  for (let i = 0; i < N; i++) labels.push(`<text x="${pad + i * (tw + gap)}" y="${pad + th + 26}" font-family="Arial" font-size="20" fill="#bbb">slide ${i + 1}</text>`);
  comps.push({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${labels.join("")}</svg>`), left: 0, top: 0 });
  await sharp({ create: { width, height, channels: 3, background: "#1b1b1b" } }).composite(comps).png().toFile(file);
  return file;
}
