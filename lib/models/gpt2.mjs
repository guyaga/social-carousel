// OpenAI GPT Image (default gpt-image-2.5-sunburst; set GPT_IMAGE_MODEL=gpt-image-2.5-flare for speed).
// Returns { buffer, cost } with the generated PNG.
import * as fs from "node:fs";
import OpenAI from "openai";

const client = process.env.OPENAI_API_KEY ? new OpenAI() : null;
export const isAvailable = !!client;
export const MODEL = process.env.GPT_IMAGE_MODEL || "gpt-image-2.5-sunburst";

const SIZE_MAP = { "1:1": "1024x1024", "4:5": "1024x1280", "16:9": "1536x1024", "21:9": "2560x1088", "3:1": "3072x1024" };

export async function generate({ prompt, aspect = "4:5", refs = [], quality = "high" }) {
  if (!client) throw new Error("OPENAI_API_KEY not set");
  const opts = { model: MODEL, prompt, size: SIZE_MAP[aspect] || "1024x1280", quality, n: 1 };
  const images = (refs || []).filter((r) => r && fs.existsSync(r)).map((r) => fs.createReadStream(r));
  const result = images.length ? await client.images.edit({ ...opts, image: images }) : await client.images.generate(opts);
  const b64 = result.data?.[0]?.b64_json;
  if (!b64) throw new Error("GPT Image returned no image");
  // USD per million tokens (OpenAI pricing, checked 20.12.2026): text in 5, image in 8, image out 30.
  const u = result.usage || {};
  const d = u.input_tokens_details || {};
  const cost = ((d.text_tokens ?? u.input_tokens ?? 0) * 5 + (d.image_tokens ?? 0) * 8 + (u.output_tokens || 0) * 30) / 1e6;
  return { buffer: Buffer.from(b64, "base64"), cost };
}
