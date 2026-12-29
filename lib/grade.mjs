// Colour-match pictures and clips to a look. One function per grade maps a pixel to a pixel; the same
// function grades photos (through sharp) and clips (written out as a 3D LUT for ffmpeg), so a video slide
// matches the still slides next to it.
import * as fs from "node:fs";
import sharp from "sharp";

const hex = (h) => { const n = parseInt(String(h).replace("#", ""), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const lum = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const clamp = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);
const mix = (a, b, t) => a + (b - a) * t;
const sat = (r, g, b, s) => { const l = lum(r, g, b); return [mix(l, r, s), mix(l, g, s), mix(l, b, s)]; };
const curve = (v, c) => 255 * (0.5 + (v / 255 - 0.5) * c); // contrast around mid grey
const lift = (v, black, white = 255) => black + (v / 255) * (white - black);

export function gradeFn(name, c = {}) {
  const ink = hex(c.ink || "#111111"), paper = hex(c.paper || "#ffffff"), acc = hex(c.accent || "#ff4a1c");
  switch (name) {
    case "editorial": // gentle, true colour, a touch muted, soft blacks
      return (r, g, b) => sat(r, g, b, 0.86).map((v, k) => clamp(lift(curve(v, 1.06), 14, 250) + [3, 1, -2][k]));
    case "duotone": { // shadows in the ink, mids in the brand colour, highlights in the paper
      return (r, g, b) => {
        const l = Math.pow(lum(r, g, b) / 255, 0.9);
        return l < 0.58 ? ink.map((v, k) => clamp(mix(v, acc[k], l / 0.58))) : acc.map((v, k) => clamp(mix(v, paper[k], (l - 0.58) / 0.42)));
      };
    }
    case "film": // warm highlights, slightly cool shadows, a little contrast
      return (r, g, b) => { const l = lum(r, g, b) / 255; return sat(r, g, b, 0.95).map((v, k) => clamp(curve(v, 1.08) + (l > 0.5 ? [6, 2, -6][k] : [-3, 0, 5][k]) * Math.abs(l - 0.5) * 2)); };
    case "clean": // neutral and bright
      return (r, g, b) => [r, g, b].map((v) => clamp(lift(curve(v, 1.04), 6, 255) * 1.02));
    case "riso": // punchy, slightly posterised
      return (r, g, b) => sat(r, g, b, 1.25).map((v) => clamp(Math.round(curve(v, 1.12) / 24) * 24 + 6));
    case "soft": // pale, quiet, low contrast
      return (r, g, b) => sat(r, g, b, 0.7).map((v, k) => clamp(lift(curve(v, 0.9), 34, 244) + [2, 1, 0][k]));
    default:
      return (r, g, b) => [r, g, b];
  }
}

// Grade a picture file and return a sharp pipeline input (PNG buffer).
export async function gradeImage(input, name, c) {
  const f = gradeFn(name, c);
  const { data, info } = await sharp(input).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 3) { const o = f(data[i], data[i + 1], data[i + 2]); data[i] = o[0]; data[i + 1] = o[1]; data[i + 2] = o[2]; }
  return sharp(data, { raw: info }).png().toBuffer();
}

// The same grade as a 33-point .cube LUT, for ffmpeg's lut3d filter.
export function writeCube(file, name, c, size = 33) {
  const f = gradeFn(name, c);
  const lines = [`TITLE "${name}"`, `LUT_3D_SIZE ${size}`];
  for (let b = 0; b < size; b++) for (let g = 0; g < size; g++) for (let r = 0; r < size; r++) {
    const o = f((r / (size - 1)) * 255, (g / (size - 1)) * 255, (b / (size - 1)) * 255);
    lines.push(o.map((v) => (v / 255).toFixed(5)).join(" "));
  }
  fs.writeFileSync(file, lines.join("\n") + "\n");
  return file;
}

// Fit a picture into a box: crop to the box shape around a focus point, normalise, grade.
// focus: "50% 30%" style, or null to let sharp find the most interesting part.
export async function fitToBox(input, w, h, { focus = null, grade = "none", colors = {} } = {}) {
  let img = sharp(input).rotate();
  const meta = await img.metadata();
  let buf;
  if (focus) {
    const [fx, fy] = String(focus).split(/\s+/).map((p) => parseFloat(p) / 100);
    const scale = Math.max(w / meta.width, h / meta.height);
    const rw = Math.round(meta.width * scale), rh = Math.round(meta.height * scale);
    const left = Math.round(Math.min(rw - w, Math.max(0, fx * rw - w / 2)));
    const top = Math.round(Math.min(rh - h, Math.max(0, fy * rh - h / 2)));
    buf = await sharp(input).rotate().resize(rw, rh).extract({ left, top, width: w, height: h }).toBuffer();
  } else {
    buf = await sharp(input).rotate().resize(w, h, { fit: "cover", position: sharp.strategy.attention }).toBuffer();
  }
  buf = await sharp(buf).normalise({ lower: 1, upper: 99 }).toBuffer();
  return gradeImage(buf, grade, colors);
}
