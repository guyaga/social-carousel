// Gemini Helium (gemini-helium) for checks: where are the faces and products in a slide, and does a
// video slide hold up. Uses the Interactions API with GEMINI_API_KEY. About $1.50 / $7.50 per million tokens.
import * as fs from "node:fs";

const KEY = () => process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
const API = "https://generativelanguage.googleapis.com";
export const MODEL = process.env.CHECK_MODEL || "gemini-helium";
export const available = () => !!KEY();

async function call(url, opts) {
  for (let attempt = 1; ; attempt++) {
    const r = await fetch(url, { ...opts, headers: { "x-goog-api-key": KEY(), ...(opts?.headers || {}) }, signal: AbortSignal.timeout(600000) });
    const t = await r.text();
    let j; try { j = JSON.parse(t); } catch { j = { raw: t }; }
    if (r.ok) return { j, r };
    if ([429, 500, 503].includes(r.status) && attempt < 4) { await new Promise((s) => setTimeout(s, 3000 * attempt)); continue; }
    throw new Error(`Gemini ${r.status}: ${t.slice(0, 300)}`);
  }
}

async function interact(input, thinking = "low") {
  let { j } = await call(`${API}/v1beta/interactions`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ model: MODEL, input, background: true, generation_config: { thinking_level: thinking } }) });
  const t0 = Date.now();
  while (j.status === "in_progress" && Date.now() - t0 < 900000) {
    await new Promise((s) => setTimeout(s, 3000));
    ({ j } = await call(`${API}/v1beta/interactions/${j.id}`, {}));
  }
  const text = (j.steps || []).filter((s) => s.type === "model_output").flatMap((s) => s.content || []).map((c) => c.text || "").join("\n");
  const u = j.usage || {};
  const cost = ((u.total_input_tokens || 0) * 1.5 + ((u.total_output_tokens || 0) + (u.total_thought_tokens || 0)) * 7.5) / 1e6;
  if (!text) throw new Error(`Gemini gave no answer (${j.status || "unknown"})`);
  return { text, cost };
}

export async function askImage(png, prompt) {
  return interact([{ type: "image", mime_type: "image/png", data: Buffer.from(png).toString("base64") }, { type: "text", text: prompt }]);
}

// Faces, people and the main product in one slide, as boxes in slide pixels.
export async function findSubjects(png, w = 1080, h = 1350) {
  const prompt = "Find every human face (also partly visible or turned faces), every hand, and the main product or object the picture is about. " +
    'Answer with JSON only: [{"label":"short name","kind":"face"|"hand"|"product","box_2d":[ymin,xmin,ymax,xmax]}] with coordinates 0-1000. ' +
    "Ignore any text, logos, paper, tape and graphic shapes. If there are none, answer [].";
  const { text, cost } = await askImage(png, prompt);
  const m = text.match(/\[[\s\S]*\]/);
  let list = [];
  try { list = JSON.parse(m ? m[0] : "[]"); } catch { list = []; }
  return { cost, subjects: list.filter((s) => Array.isArray(s.box_2d)).map((s) => ({ label: s.label, kind: s.kind, box: [(s.box_2d[1] / 1000) * w, (s.box_2d[0] / 1000) * h, ((s.box_2d[3] - s.box_2d[1]) / 1000) * w, ((s.box_2d[2] - s.box_2d[0]) / 1000) * h] })) };
}

// Upload a video and ask about it (used for the video-slide check).
export async function askVideo(file, prompt) {
  const bytes = fs.readFileSync(file);
  const start = await fetch(`${API}/upload/v1beta/files`, {
    method: "POST",
    headers: { "x-goog-api-key": KEY(), "X-Goog-Upload-Protocol": "resumable", "X-Goog-Upload-Command": "start", "X-Goog-Upload-Header-Content-Length": String(bytes.length), "X-Goog-Upload-Header-Content-Type": "video/mp4", "content-type": "application/json" },
    body: JSON.stringify({ file: { display_name: "slide" } }),
  });
  const up = start.headers.get("x-goog-upload-url");
  if (!up) throw new Error(`Gemini upload refused (${start.status})`);
  let f = (await (await fetch(up, { method: "POST", headers: { "X-Goog-Upload-Command": "upload, finalize", "X-Goog-Upload-Offset": "0", "content-type": "video/mp4" }, body: bytes })).json()).file;
  while (f.state === "PROCESSING") { await new Promise((s) => setTimeout(s, 2000)); f = (await call(`${API}/v1beta/${f.name}`, {})).j; }
  if (f.state !== "ACTIVE") throw new Error(`Gemini could not read the video: ${JSON.stringify(f.error || f.state)}`);
  try { return await interact([{ type: "video", mime_type: "video/mp4", uri: f.uri }, { type: "text", text: prompt }], "medium"); }
  finally { fetch(`${API}/v1beta/${f.name}`, { method: "DELETE", headers: { "x-goog-api-key": KEY() } }).catch(() => {}); }
}
