#!/usr/bin/env node
// Designed carousels in six looks, with optional AI pictures and video slides.
//
//   node carousel.mjs looks                                   list the looks
//   node carousel.mjs new --look editorial --lang he [--slides 6] [--out deck.json]   a starter deck to edit
//   node carousel.mjs build deck.json [--panorama] [--out folder] [--no-faces]        free: render, check, export
//   node carousel.mjs media deck.json [--out folder]          price list of the paid steps (nothing is sent)
//   node carousel.mjs media deck.json --yes                   make the pictures and clips, then build
//   node carousel.mjs check-video folder/post/03.mp4          Gemini Helium look at a video slide (about $0.01)
//   node carousel.mjs igcheck folder/post                     Instagram limits for every file in a folder
//   node carousel.mjs previews [--out docs/looks] [--image photo.jpg]   3-slide strips of every look, Hebrew and English
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import { LOOKS, getLook } from "./lib/stage.mjs";
import { build } from "./lib/build.mjs";
import { instagramCheck } from "./lib/checks.mjs";

const SKILL_DIR = path.dirname(fileURLToPath(import.meta.url));
// Keys may also live in a .env file in this folder (the environment wins; values are never printed).
for (const f of [path.join(SKILL_DIR, ".env"), path.join(process.cwd(), ".env")]) {
  if (!fs.existsSync(f)) continue;
  for (const line of fs.readFileSync(f, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*(?:export\s+)?([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]] && m[2] && !/your-|here$/i.test(m[2])) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}
const argv = process.argv.slice(2);
const cmd = argv[0];
const A = { _: [] };
for (let i = 1; i < argv.length; i++) {
  const k = argv[i];
  if (!k.startsWith("--")) { A._.push(k); continue; }
  const key = k.slice(2);
  if (["yes", "panorama", "no-faces", "no-fix", "json"].includes(key)) { A[key] = true; continue; }
  A[key] = argv[++i];
}
const die = (m, c = 1) => { console.error(m); process.exit(c); };

async function main() {
  if (!cmd || cmd === "help" || cmd === "--help") {
    console.log(fs.readFileSync(fileURLToPath(import.meta.url), "utf8").split("\n").slice(1, 11).map((l) => l.replace(/^\/\/ ?/, "")).join("\n"));
    return;
  }
  if (cmd === "looks") {
    for (const l of Object.values(LOOKS)) console.log(`${l.meta.id.padEnd(10)} ${l.meta.name}\n           ${l.meta.idea}\n           Hebrew: ${l.meta.faces.he.display.replace(/'/g, "")} + ${l.meta.faces.he.text.replace(/'/g, "")} · English: ${l.meta.faces.en.display.replace(/'/g, "")} + ${l.meta.faces.en.text.replace(/'/g, "")} · spec: references/looks/${l.meta.id}.md\n`);
    return;
  }
  if (cmd === "new") {
    const look = getLook(A.look || "editorial");
    const lang = A.lang === "en" ? "en" : "he";
    const sample = JSON.parse(fs.readFileSync(path.join(SKILL_DIR, "examples", `guide-${lang}.json`), "utf8"));
    const n = Math.max(3, Math.min(15, Number(A.slides) || 6));
    const mid = sample.slides.slice(1, -1);
    const slides = [sample.slides[0], ...Array.from({ length: n - 2 }, (_, k) => mid[k % mid.length]), sample.slides.at(-1)];
    const deck = { look: look.meta.id, lang, brand: "auto", slides };
    const out = path.resolve(A.out || "deck.json");
    fs.writeFileSync(out, JSON.stringify(deck, null, 2));
    console.log(`Wrote ${out}\nEdit the words, then: node "${path.join(SKILL_DIR, "carousel.mjs")}" build "${out}"`);
    return;
  }
  if (cmd === "build") {
    const deck = A._[0] || die("Give the deck file: node carousel.mjs build deck.json");
    const r = await build(deck, { out: A.out, mode: A.panorama ? "panorama" : A.mode, skillDir: SKILL_DIR, faces: !A["no-faces"], fix: !A["no-fix"] });
    process.exit(r.ok ? 0 : 1);
  }
  if (cmd === "media") {
    const { media } = await import("./lib/media.mjs");
    const deck = A._[0] || die("Give the deck file: node carousel.mjs media deck.json");
    const r = await media(deck, { out: A.out, yes: !!A.yes, mode: A.panorama ? "panorama" : A.mode, skillDir: SKILL_DIR });
    if (!r.ran) process.exit(2);
    const b = await build(deck, { out: A.out, mode: A.panorama ? "panorama" : A.mode, skillDir: SKILL_DIR });
    process.exit(b.ok ? 0 : 1);
  }
  if (cmd === "check-video") {
    const { checkVideo } = await import("./lib/media.mjs");
    const f = A._[0] || die("Give the video slide: node carousel.mjs check-video out/post/03.mp4");
    await checkVideo(f, { lang: A.lang });
    return;
  }
  if (cmd === "igcheck") {
    const dir = A._[0] || die("Give the folder with the slides in order (for example out/post)");
    const files = fs.readdirSync(dir).filter((f) => /\.(jpe?g|png|mp4|mov)$/i.test(f)).sort().map((f) => path.join(dir, f));
    const r = instagramCheck(files);
    for (const row of r.rows) console.log(`${row.ok ? "OK  " : "FIX "} ${row.file}${row.info ? `  ${row.info}` : ""}${row.notes.length ? `\n      ${row.notes.join("\n      ")}` : ""}`);
    console.log(r.ok ? "\nInstagram will accept these as one carousel." : "\nFix the items marked FIX before posting.");
    process.exit(r.ok ? 0 : 1);
  }
  if (cmd === "previews") {
    const { previews } = await import("./lib/previews.mjs");
    await previews({ out: path.resolve(A.out || path.join(SKILL_DIR, "docs", "looks")), image: A.image, skillDir: SKILL_DIR, only: A.look });
    return;
  }
  die(`Unknown command "${cmd}". Run: node carousel.mjs help`);
}
main().catch((e) => die(`Stopped: ${e.message}`));
