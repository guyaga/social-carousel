// Setup check for social-carousel: what is installed, what is connected, what to do next.
import * as fs from "node:fs";
import * as path from "node:path";
import * as url from "node:url";
import { homedir } from "node:os";
import { spawnSync } from "node:child_process";

const SKILL_DIR = path.dirname(url.fileURLToPath(import.meta.url));
const ok = (m) => console.log(`  OK    ${m}`);
const no = (m) => console.log(`  --    ${m}`);
const steps = [];

console.log("\nsocial-carousel: setup check\n");
const major = Number(process.versions.node.split(".")[0]);
if (major >= 18) ok(`Node ${process.versions.node}`); else { no(`Node ${process.versions.node} is too old`); steps.push("Install Node 18 or newer: https://nodejs.org"); }

let sharpOk = false;
try { await import("sharp"); sharpOk = true; ok("sharp (image cutting) installed"); }
catch { no("Packages not installed"); steps.push(`Install the packages:  npm install --prefix "${SKILL_DIR}"`); }

if (spawnSync("ffmpeg", ["-version"]).status === 0) ok("ffmpeg (video slides and reels)");
else { no("ffmpeg not found (only needed for video slides and the long reel)"); steps.push("For video: install ffmpeg (Windows: winget install ffmpeg, Mac: brew install ffmpeg)."); }

const gem = !!(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY);
const oai = !!process.env.OPENAI_API_KEY;
if (gem) ok("GEMINI_API_KEY (Nano Banana 3 images, about $0.05 each)"); else no("GEMINI_API_KEY not set");
if (oai) ok("OPENAI_API_KEY (GPT Image 2.5)"); else no("OPENAI_API_KEY not set");
if (!gem && !oai) console.log("        No image key: panoramas still work with code-drawn backgrounds or your own images.\n        For AI images get a key at https://aistudio.google.com/apikey and set GEMINI_API_KEY.");

if (fs.existsSync(path.join(homedir(), ".claude", "skills", "brand-kit", "lib", "render.mjs"))) ok("brand-kit found (brand colours and logo load by themselves)");
else console.log("        Optional: brand-kit (https://github.com/guyaga/brand-kit) keeps your colours and logo in one place.");

if (fs.existsSync(path.join(homedir(), ".claude", "skills", "social-media-publisher", "scripts", "publish.mjs"))) ok("social-media-publisher found (post or schedule the result)");
else console.log("        Optional: to post from Claude, install https://github.com/guyaga/10d10s-day07-social-media");

console.log("");
if (steps.length) { console.log("Next steps:"); steps.forEach((s, i) => console.log(`  ${i + 1}. ${s}`)); console.log(""); }
if (sharpOk) {
  console.log("Try a free test (no API key, no cost):");
  console.log(`  node "${path.join(SKILL_DIR, "panorama.mjs")}" --slides 4 --hook "My first seamless carousel" --points "One idea|Another idea" --cta "Follow for more"\n`);
}
