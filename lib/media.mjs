// Paid steps, only when the user asks for pictures or video: generated pictures per slide (Nano Banana 3 by
// default, GPT Image 2.5 as an option) styled to the look, one consistent subject across slides through
// reference images, the text area kept empty; and 3-6 s video slides through the shared video runner.
// Without --yes it only prints the price list. Every file is saved, so nothing is paid for twice.
import * as fs from "node:fs";
import * as path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { prepare, probe, loadManifest, saveManifest } from "./build.mjs";
import { textBoxes } from "./checks.mjs";
import { closeBrowser } from "./stage.mjs";
import * as nano from "./models/nano.mjs";
import * as gpt2 from "./models/gpt2.mjs";
import * as gemini from "./gemini.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const RUNNER = path.resolve(HERE, "..", "video", "video.mjs");
const IMAGE_PRICE = { nano: { "1K": 0.04, "2K": 0.06, "4K": 0.12 }, gpt: { "1K": 0.17, "2K": 0.17, "4K": 0.17 } };
const usd = (n) => `$${n.toFixed(2)}`;

// Where the words sit on the picture box, as a sentence for the image prompt.
function clearZone(metrics, slide, box) {
  const [bx, by, bw, bh] = box;
  const hits = textBoxes(metrics, slide).map((t) => t.box).filter((b) => b[0] < bx + bw && b[0] + b[2] > bx && b[1] < by + bh && b[1] + b[3] > by);
  if (!hits.length) return "Keep the main subject well inside the frame with some air around it.";
  const top = Math.min(...hits.map((b) => b[1])), bot = Math.max(...hits.map((b) => b[1] + b[3]));
  const cy = ((top + bot) / 2 - by) / bh;
  const share = Math.round((Math.min(by + bh, bot) - Math.max(by, top)) / bh * 100);
  return cy > 0.5
    ? `Text will cover the lower ${Math.min(60, share + 5)}% of the frame: keep that part calm and plain, and put the subject, every face and the product in the upper part.`
    : `Text will cover the upper ${Math.min(60, share + 5)}% of the frame: keep that part calm and plain, and put the subject, every face and the product in the lower part.`;
}

function videoPrice(model, seconds, resolution, startFile) {
  const r = spawnSync(process.execPath, [RUNNER, "price", "--model", model, "--duration", String(seconds), "--resolution", resolution, "--start", startFile], { encoding: "utf8", env: process.env, timeout: 120000 });
  const line = (r.stdout || "").split("\n").find((l) => l.includes("<- recommended"));
  const m = line && line.match(/\$([\d.]+)/);
  return { usd: m ? Number(m[1]) : null, provider: line ? line.trim().split(/\s+/)[0] : null, text: (r.stdout || r.stderr || "").trim() };
}

export async function media(deckFile, { out, yes = false, mode, skillDir }) {
  const p = await prepare(deckFile, { out, mode, skillDir });
  const { deck, look, outDir } = p;
  const pr = await probe(p);
  await closeBrowser();
  const man = loadManifest(outDir);
  const cfg = { model: "nano", size: "2K", video: { model: "seedance-2.6-flash", resolution: "720p", seconds: 4 }, ...(deck.media || {}) };
  cfg.video = { model: "seedance-2.6-flash", resolution: "720p", seconds: 4, ...((deck.media || {}).video || {}) };
  const useGpt = cfg.model === "gpt" || cfg.model === "gpt2";
  const mod = useGpt ? gpt2 : nano;

  const imgJobs = deck.slides.filter((s) => s.image && typeof s.image === "object" && !(man.slides[s._i]?.image && man.slides[s._i]?.prompt === s.image.prompt));
  const vidJobs = deck.slides.filter((s) => s.video && typeof s.video === "object" && !man.slides[s._i]?.clip);
  const panoJob = p.mode === "panorama" && deck.panorama?.prompt && !man.pano;

  console.log(`\nPaid steps for this carousel (${look.meta.name}):`);
  let total = 0;
  const priceImg = IMAGE_PRICE[useGpt ? "gpt" : "nano"][cfg.size] || 0.06;
  for (const s of imgJobs) { console.log(`  slide ${s._i}  picture   ${useGpt ? gpt2.MODEL : nano.MODEL} ${cfg.size}${s.image.subject ? ", same subject as the reference" : ""}   about ${usd(priceImg)}`); total += priceImg; }
  if (panoJob) { console.log(`  panorama wide background   ${nano.MODEL}   about ${usd(0.07)}`); total += 0.07; }
  let tmpStart = null;
  for (const s of vidJobs) {
    const v = { ...cfg.video, ...s.video };
    const secs = Math.max(3, Math.min(6, Number(v.seconds) || 4));
    if (!tmpStart) { tmpStart = path.join(outDir, "media", "_price.png"); await sharp({ create: { width: 64, height: 80, channels: 3, background: "#888" } }).png().toFile(tmpStart); }
    const q = videoPrice(v.model, v.model.startsWith("seedance") ? Math.max(4, secs) : secs, v.resolution, tmpStart);
    console.log(`  slide ${s._i}  video     ${v.model} ${Math.max(v.model.startsWith("seedance") ? 4 : 3, secs)} s ${v.resolution} ${q.provider ? "on " + q.provider : "(no video provider connected yet)"}   ${q.usd != null ? "about " + usd(q.usd) : "price shown once one is connected: run node setup.mjs"}`);
    total += q.usd || 0;
  }
  if (gemini.available()) { const n = deck.slides.filter((s) => s.image).length; if (n) { console.log(`  face and product check on ${n} slide(s) with ${gemini.MODEL}   about ${usd(0.004 * n)}`); total += 0.004 * n; } }
  if (!imgJobs.length && !vidJobs.length && !panoJob) { console.log("  nothing to make: every picture and clip is already in the media folder."); return { ran: true, spent: 0 }; }
  console.log(`  ------------------------------------------\n  total about ${usd(total)}`);
  if (!yes) { console.log("\nNothing was sent. Show this price to the user; only after a clear yes, run the same command with --yes."); return { ran: false, total }; }
  if (imgJobs.length && !mod.isAvailable) throw new Error(useGpt ? "OPENAI_API_KEY is not set." : "GEMINI_API_KEY is not set. Get one at https://aistudio.google.com/apikey");

  let spent = 0;
  const mediaDir = path.join(outDir, "media");
  const subjectRef = cfg.subjectRef ? path.resolve(deck._dir, cfg.subjectRef) : null;
  let firstSubject = man.firstSubject ? path.join(mediaDir, man.firstSubject) : null;
  const makeOne = async (s) => {
    const b = pr.boxes[s._i];
    const box = b ? b.box : [0, 0, 1080, 1350];
    const aspect = useGpt ? (box[2] / box[3] > 1.2 ? "16:9" : box[2] / box[3] < 0.9 ? "4:5" : "1:1") : nano.nearestRatio(box[2], box[3]);
    const refs = [];
    let subjectLine = "";
    if (s.image.subject && (cfg.subject || subjectRef || firstSubject)) {
      const ref = subjectRef || firstSubject;
      if (ref) refs.push(ref);
      subjectLine = `${cfg.subject ? `The subject: ${cfg.subject}. ` : ""}${ref ? "Show exactly the same subject as in the reference image: same face, hair, body, clothes and colours (or for a product: same shape, material, colour and label). Do not copy the reference's background or pose. " : ""}`;
    }
    for (const r of s.image.refs || []) refs.push(path.resolve(deck._dir, r));
    const prompt = `${s.image.prompt}\n${subjectLine}\nStyle: ${s.image.style || cfg.style || look.meta.imageStyle}.\nComposition: ${clearZone(pr.metrics, s._i, box)}\nNo text, letters, numbers, logos or watermarks anywhere in the picture.`;
    const r = await mod.generate({ prompt, aspect, refs, size: cfg.size });
    const f = `gen-${String(s._i).padStart(2, "0")}.png`;
    fs.writeFileSync(path.join(mediaDir, f), r.buffer);
    fs.writeFileSync(path.join(mediaDir, f.replace(".png", ".prompt.txt")), prompt);
    man.slides[s._i] = { ...(man.slides[s._i] || {}), image: f, prompt: s.image.prompt };
    man.spent.push({ what: `slide ${s._i} picture`, usd: +(r.cost || 0).toFixed(4) });
    spent += r.cost || 0;
    console.log(`  slide ${s._i}: ${f} (${aspect})${r.cost ? `, $${r.cost.toFixed(3)}` : ""}`);
    return path.join(mediaDir, f);
  };
  // The subject slides one after another (the first becomes the reference for the rest), the others together.
  const subj = imgJobs.filter((s) => s.image.subject), rest = imgJobs.filter((s) => !s.image.subject);
  for (const s of subj) { const f = await makeOne(s); if (!firstSubject && !subjectRef) { firstSubject = f; man.firstSubject = path.basename(f); } saveManifest(outDir, man); }
  await Promise.all(rest.map(makeOne));
  saveManifest(outDir, man);

  if (panoJob) {
    const N = deck.slides.length;
    const r = await nano.generate({ prompt: `${deck.panorama.prompt}\n\nOne continuous wide panoramic picture that will be cut into ${N} vertical slides: a single seamless scene, no panels, frames or vertical lines. Style: ${look.meta.imageStyle}. No text.`, aspect: nano.nearestRatio(N * 1080, 1350), size: cfg.size });
    fs.writeFileSync(path.join(mediaDir, "gen-pano.png"), r.buffer);
    man.pano = "gen-pano.png"; man.spent.push({ what: "panorama background", usd: +(r.cost || 0).toFixed(4) }); spent += r.cost || 0;
    saveManifest(outDir, man);
    console.log(`  panorama background: gen-pano.png, $${(r.cost || 0).toFixed(3)}`);
  }

  for (const s of vidJobs) {
    const v = { ...cfg.video, ...s.video };
    const n = String(s._i).padStart(2, "0");
    const pic = man.slides[s._i]?.image ? path.join(mediaDir, man.slides[s._i].image) : typeof s.image === "string" ? path.resolve(deck._dir, s.image) : null;
    if (!pic) { console.log(`  slide ${s._i}: a video slide needs a picture first (give "image")`); continue; }
    const b = pr.boxes[s._i]?.box || [0, 0, 1080, 1350];
    const start = path.join(mediaDir, `start-${n}.png`);
    const scale = 1280 / Math.max(b[2], b[3]);
    await sharp(pic).resize(Math.round(b[2] * scale / 2) * 2, Math.round(b[3] * scale / 2) * 2, { fit: "cover", position: sharp.strategy.attention }).png().toFile(start);
    const promptFile = path.join(mediaDir, `clip-${n}.prompt.txt`);
    fs.writeFileSync(promptFile, `${v.prompt}\nThe camera stays almost still and keeps the framing of the first frame. Gentle, natural motion only. The person or product keeps exactly the same look. No text, no new people, no cuts.`);
    const secs = Math.max(v.model.startsWith("seedance") ? 4 : 3, Math.min(6, Number(v.seconds) || 4));
    console.log(`  slide ${s._i}: video ${v.model} ${secs} s ${v.resolution} (waits for the provider, usually 1-4 minutes)...`);
    const args = [RUNNER, "run", "--model", v.model, "--duration", String(secs), "--resolution", v.resolution, "--start", start, "--prompt-file", promptFile, "--name", `slide-${n}`, "--out", path.join(mediaDir, "clips"), "--no-audio", "--yes", ...(v.provider ? ["--provider", v.provider] : [])];
    const r = spawnSync(process.execPath, args, { stdio: "inherit", env: process.env, timeout: 30 * 60000 });
    const jobs = JSON.parse(fs.readFileSync(path.join(mediaDir, "clips", "jobs.json"), "utf8"));
    const j = jobs[`slide-${n}`];
    if (j?.state === "done") {
      man.slides[s._i] = { ...(man.slides[s._i] || {}), clip: `clips/slide-${n}.mp4` };
      const c = (j.charged_usd ?? Number(String(j.price).replace(/[^\d.]/g, ""))) || 0;
      man.spent.push({ what: `slide ${s._i} video`, usd: +c.toFixed(4), provider: j.provider }); spent += c;
    } else console.log(`  slide ${s._i}: the clip is not ready (${j?.state || "not submitted"}, exit ${r.status}). Run the same command again later: it collects it and never pays twice.`);
    saveManifest(outDir, man);
  }
  if (tmpStart) fs.rmSync(tmpStart, { force: true });
  console.log(`Spent on pictures and video: about $${spent.toFixed(3)} (details in media/manifest.json)\n`);
  return { ran: true, spent };
}

// One Gemini Helium look at a finished video slide.
export async function checkVideo(file, { lang } = {}) {
  if (!gemini.available()) throw new Error("GEMINI_API_KEY is not set.");
  const prompt = "This is one video slide of an Instagram carousel (4:5). Text and graphics are designed on top of a short AI-made clip. Check it like a picky art director and answer in short lines:\n" +
    "1. Faults in the moving picture with times: faces, hands or objects that warp, change, appear or vanish; flicker; jumps.\n" +
    "2. Does any text or graphic cover a face or the product at any moment?\n" +
    "3. Is all text sharp, steady and readable for the whole clip? Quote it" + (lang === "he" || !lang ? " (Hebrew must read right to left)" : "") + ".\n" +
    "4. Does the clip loop acceptably from its last frame back to its first?\n" +
    "5. Verdict: ready to post, or what to fix first.";
  const { text, cost } = await gemini.askVideo(file, prompt);
  console.log(text.trim());
  console.log(`\n(${gemini.MODEL}, about $${cost.toFixed(4)})`);
  const out = file.replace(/\.mp4$/i, ".check.txt");
  fs.writeFileSync(out, text.trim() + `\n\n(${gemini.MODEL}, about $${cost.toFixed(4)})\n`);
  return { text, cost };
}
