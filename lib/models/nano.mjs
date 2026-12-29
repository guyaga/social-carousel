// Nano Banana 3 (gemini-nano-banana-3) through the Gemini Interactions API. No package needed.
// Returns { buffer, cost } with the generated PNG.
import * as fs from "node:fs";

const KEY = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
export const isAvailable = !!KEY;
export const MODEL = process.env.NANO_MODEL || "gemini-nano-banana-3";
export const RATIOS = ["1:1", "2:3", "3:2", "3:4", "4:3", "4:5", "5:4", "9:16", "16:9", "21:9", "1:4", "4:1", "1:8", "8:1"];

// The preset ratio closest to width/height (used for wide panorama backgrounds).
export function nearestRatio(w, h) {
  const r = w / h;
  return RATIOS.map((x) => [x, x.split(":").map(Number)]).sort((a, b) => Math.abs(Math.log(a[1][0] / a[1][1] / r)) - Math.abs(Math.log(b[1][0] / b[1][1] / r)))[0][0];
}

export async function generate({ prompt, aspect = "4:5", refs = [], size = "2K", thinking = "medium" }) {
  if (!KEY) throw new Error("GEMINI_API_KEY not set");
  const mime = (f) => (/\.jpe?g$/i.test(f) ? "image/jpeg" : /\.webp$/i.test(f) ? "image/webp" : "image/png");
  const input = refs.filter((r) => r && fs.existsSync(r)).map((r) => ({ type: "image", mime_type: mime(r), data: fs.readFileSync(r).toString("base64") }));
  input.push({ type: "text", text: prompt });
  const body = {
    model: MODEL,
    input,
    response_format: { type: "image", mime_type: "image/png", image_size: size, aspect_ratio: aspect },
    generation_config: { thinking_level: thinking },
  };
  let json;
  for (let attempt = 1; ; attempt++) {
    const res = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": KEY },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(600000),
    });
    json = await res.json().catch(() => ({}));
    if (res.ok) break;
    if ([429, 500, 503].includes(res.status) && attempt < 4) { await new Promise((r) => setTimeout(r, 4000 * attempt)); continue; }
    throw new Error(`Nano Banana ${res.status}: ${JSON.stringify(json.error || json).slice(0, 300)}`);
  }
  const found = [];
  const walk = (o) => {
    if (!o || typeof o !== "object" || o.type === "thought") return;
    if (o.type === "image" && o.data) { found.push(o.data); return; }
    for (const v of Object.values(o)) walk(v);
  };
  walk(json.steps || json.outputs || json);
  if (!found.length) throw new Error(`Nano Banana returned no image (${json.status || "unknown"})`);
  // USD per million tokens (ai.google.dev, checked 20.12.2026): input 1.50, text + thinking 7.50, image out 30.
  const u = json.usage || {};
  const img = (u.output_tokens_by_modality || []).find((m) => m.modality === "image")?.tokens ?? u.total_output_tokens ?? 0;
  const other = (u.total_output_tokens || 0) - img + (u.total_thought_tokens || 0);
  const cost = ((u.total_input_tokens || 0) * 1.5 + other * 7.5 + img * 30) / 1e6;
  return { buffer: Buffer.from(found.at(-1), "base64"), cost };
}
