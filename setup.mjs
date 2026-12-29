// Setup check for social-carousel: what is installed, what is connected, and the next step in plain words.
//   node setup.mjs             check only (free; makes no paid calls)
//   node setup.mjs --install   also install fal's genmedia CLI and the Higgsfield CLI (for video slides)
import * as fs from "node:fs";
import * as path from "node:path";
import * as url from "node:url";
import { homedir } from "node:os";
import { spawnSync } from "node:child_process";

const SKILL_DIR = path.dirname(url.fileURLToPath(import.meta.url));
const WIN = process.platform === "win32";
const ok = (m) => console.log(`  OK    ${m}`);
const no = (m) => console.log(`  --    ${m}`);
const steps = [];

console.log("\nsocial-carousel: setup check\n\nDesign (free)");
const major = Number(process.versions.node.split(".")[0]);
if (major >= 18) ok(`Node ${process.versions.node}`); else { no(`Node ${process.versions.node} is too old`); steps.push("Install Node 18 or newer: https://nodejs.org"); }

let pkgs = false;
try { await import("sharp"); const p = (await import("puppeteer")).default; pkgs = true; ok("packages installed (sharp, puppeteer)");
  try { const b = await p.launch(); await b.close(); ok("headless Chrome starts (it draws the slides)"); }
  catch (e) { no("headless Chrome did not start"); steps.push(`Download Chrome for the renderer:  npx --prefix "${SKILL_DIR}" puppeteer browsers install chrome`); }
} catch { no("packages not installed"); steps.push(`Install the packages:  npm install --prefix "${SKILL_DIR}"`); }

try { const r = await fetch("https://fonts.googleapis.com/css2?family=Heebo", { signal: AbortSignal.timeout(10000) }); if (r.ok) ok("Google Fonts reachable (the looks load their fonts from there)"); else throw 0; }
catch { no("Google Fonts not reachable: slides need internet to load their fonts"); steps.push("Check the internet connection (fonts load from fonts.googleapis.com)."); }

if (spawnSync("ffmpeg", ["-version"]).status === 0) ok("ffmpeg (video slides, the reel, the Instagram check)");
else { no("ffmpeg not found (only for video slides and reels)"); steps.push(`For video slides: install ffmpeg (${WIN ? "winget install Gyan.FFmpeg" : "brew install ffmpeg"}).`); }

// keys from .env too, like the commands do
for (const f of [path.join(SKILL_DIR, ".env")]) if (fs.existsSync(f)) for (const line of fs.readFileSync(f, "utf8").split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
  if (m && !process.env[m[1]] && m[2] && !/your-|here$/i.test(m[2])) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
}

console.log("\nPictures (paid, only when you ask)");
const gem = !!(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY), oai = !!process.env.OPENAI_API_KEY;
if (gem) ok("GEMINI_API_KEY: Nano Banana 3 pictures (about $0.06 each) and the Gemini Helium checks"); else { no("GEMINI_API_KEY not set"); steps.push(`For AI pictures and the face check: get a free key at https://aistudio.google.com/apikey and put GEMINI_API_KEY=... in ${path.join(SKILL_DIR, ".env")}`); }
if (oai) ok("OPENAI_API_KEY: GPT Image 2.5 as the other picture model"); else no("OPENAI_API_KEY not set (optional)");

console.log("\nVideo slides (paid, only when you ask)");
if (process.argv.includes("--install")) {
  const sh = (c) => spawnSync(WIN ? "powershell" : "sh", WIN ? ["-NoProfile", "-Command", c] : ["-c", c], { stdio: "inherit" });
  sh(WIN ? "irm https://genmedia.sh/install.ps1 | iex" : "curl -fsSL https://genmedia.sh/install | sh");
  sh("npm i -g @higgsfield/cli");
}
try {
  const { detect } = await import("./video/lib/connect.mjs");
  const c = await detect({ check: true });
  const f = c.fal, p = c.pika, h = c.higgsfield;
  (p.connected ? ok : no)(`Pika: ${p.apiKey ? "PIKA_API_KEY set" : "no key"} (cheapest for Seedance 2.6 Flash; API only, Pika has no CLI)`);
  (f.connected ? ok : no)(`fal: ${f.cli ? "genmedia CLI found" : "genmedia CLI missing"}${f.apiKey ? ", FAL_KEY set" : f.cliKey ? ", key saved in genmedia" : ""}`);
  (h.connected ? ok : no)(`Higgsfield: ${h.cli ? `CLI found, ${h.cliNote}` : "CLI missing"}${h.apiKey ? ", API key set" : ""}`);
  if (h.cli && !h.connected && h.cliNote === "not logged in") steps.push("Higgsfield: log in once in your own terminal: higgsfield auth login  (a browser opens)");
  if (h.cli && !h.connected && h.cliNote === "no workspace selected") steps.push("Higgsfield: pick the account that pays: higgsfield workspace list, then higgsfield workspace set <id>");
  if (!f.connected && !p.connected && !h.connected) steps.push(
    "For video slides connect one provider (CLI first):\n" +
    `       fal (recommended CLI): ${WIN ? "irm https://genmedia.sh/install.ps1 | iex" : "curl -fsSL https://genmedia.sh/install | sh"}  then  genmedia setup   (key: https://fal.ai/dashboard/keys)\n` +
    "       Higgsfield CLI: npm i -g @higgsfield/cli  then  higgsfield auth login   (a browser opens)\n" +
    `       or an API key in ${path.join(SKILL_DIR, ".env")}: PIKA_API_KEY (https://dev.pika.art/keys, cheapest) or FAL_KEY`);
} catch (e) { no(`video runner could not start (${e.message})`); }

console.log("\nOptional skills");
if (fs.existsSync(path.join(homedir(), ".claude", "skills", "brand-kit", "lib", "render.mjs"))) ok("brand-kit found: your colours, logo and name fill the brand slot by themselves");
else console.log("        brand-kit (https://github.com/guyaga/brand-kit) keeps your colours and logo in one place; without it, give \"brand\" in the deck.");
if (fs.existsSync(path.join(homedir(), ".claude", "skills", "social-media-publisher", "scripts", "publish.mjs"))) ok("social-media-publisher found (post or schedule the result)");
else console.log("        To post from Claude: https://github.com/guyaga/10d10s-day07-social-media");

console.log("");
if (steps.length) { console.log("Next steps:"); steps.forEach((s, i) => console.log(`  ${i + 1}. ${s}`)); console.log(""); }
if (pkgs) {
  console.log("Try a free carousel (no key, no cost):");
  console.log(`  node "${path.join(SKILL_DIR, "carousel.mjs")}" new --look poster --lang en --slides 5 --out deck.json`);
  console.log(`  node "${path.join(SKILL_DIR, "carousel.mjs")}" build deck.json\n`);
}
