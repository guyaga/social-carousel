// Build a carousel from a deck: lay it out in a look, fit and colour-match the pictures, render,
// cut pixel-exact, make video slides, check everything, and export what Instagram accepts.
import * as fs from "node:fs";
import * as path from "node:path";
import { pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";
import sharp from "sharp";
import { W, H } from "./looks/base.mjs";
import { getLook, normalise, makeCtx, resolveBrand, render, closeBrowser } from "./stage.mjs";
import { fitToBox, writeCube } from "./grade.mjs";
import { split, verify, previewStrip, contactSheet as seamSheet } from "./panorama.mjs";
import { contactSheet, checkSheet } from "./sheets.mjs";
import { layoutChecks, subjectChecks, instagramCheck } from "./checks.mjs";
import { hasFfmpeg, compositeVideoSlide, motionClip, fitClip } from "./motion.mjs";
import * as gemini from "./gemini.mjs";

export const loadManifest = (outDir) => { const f = path.join(outDir, "media", "manifest.json"); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : { slides: {}, spent: [] }; };
export const saveManifest = (outDir, m) => { fs.mkdirSync(path.join(outDir, "media"), { recursive: true }); fs.writeFileSync(path.join(outDir, "media", "manifest.json"), JSON.stringify(m, null, 2)); };

export function loadDeck(file) {
  const deck = JSON.parse(fs.readFileSync(file, "utf8"));
  deck._dir = path.dirname(path.resolve(file));
  return normalise(deck);
}

// Where each slide's picture and clip come from: the user's file, a generated file, or nothing yet.
export function sources(deck, outDir) {
  const man = loadManifest(outDir);
  const res = (p) => (p ? path.resolve(deck._dir, p) : null);
  const out = {};
  for (const s of deck.slides) {
    const m = man.slides[s._i] || {};
    const img = typeof s.image === "string" ? res(s.image) : s.image ? (m.image && path.resolve(outDir, "media", m.image)) || null : null;
    let clip = null, motion = false;
    if (typeof s.video === "string" && s.video !== "motion") clip = res(s.video);
    else if (s.video === "motion") motion = true;
    else if (s.video) clip = m.clip ? path.resolve(outDir, "media", m.clip) : null;
    out[s._i] = { image: img && fs.existsSync(img) ? img : null, wantsImage: !!s.image, clip: clip && fs.existsSync(clip) ? clip : null, wantsVideo: !!s.video, motion };
  }
  return out;
}

export async function prepare(deckFile, { out, mode, skillDir }) {
  const deck = loadDeck(deckFile);
  mode = mode || deck.mode || "carousel";
  const look = getLook(deck.look || "editorial");
  const brand = await resolveBrand(deck, skillDir);
  const outDir = path.resolve(out || deck.out || path.join(deck._dir, "out"));
  fs.mkdirSync(path.join(outDir, "media"), { recursive: true });
  return { deck, look, brand, mode, outDir };
}

// Lay out with empty picture boxes to learn each box's size and where the text sits on it.
export async function probe(p) {
  const src = sources(p.deck, p.outDir);
  for (const s of p.deck.slides) { s._video = src[s._i].wantsVideo; s._media = src[s._i].wantsImage || src[s._i].wantsVideo ? { src: null } : null; }
  const ctx = makeCtx(p.deck, p.look, { mode: p.mode, brand: p.brand });
  const r = await render(ctx, { htmlFile: path.join(p.outDir, "layout.html"), layers: [] });
  const boxes = {};
  for (const m of r.metrics.media) boxes[m.slide] = { box: [m.box[0] - (m.slide - 1) * W, m.box[1], m.box[2], m.box[3]], rotated: m.rotated };
  return { ctx, metrics: r.metrics, boxes, src };
}

async function fitMedia(p, pr, log) {
  for (const s of p.deck.slides) {
    const src = pr.src[s._i];
    if (!s._media) continue;
    const b = pr.boxes[s._i];
    if (!b) { s._media = null; continue; }
    const pic = src.image || (src.clip ? extractFirstFrame(src.clip, path.join(p.outDir, "media", `first-${s._i}.png`)) : null);
    if (!pic) { log(`  slide ${s._i}: no picture yet (run "media" to make it, or give a file). A placeholder is shown.`); continue; }
    const w = Math.round(b.box[2]), h = Math.round(b.box[3]);
    const buf = await fitToBox(pic, w, h, { focus: s.focus || null, grade: s.grade || p.deck.grade || p.look.meta.grade, colors: pr.ctx.c });
    const f = path.join(p.outDir, "media", `fit-${String(s._i).padStart(2, "0")}.png`);
    fs.writeFileSync(f, buf);
    s._media = { src: pathToFileURL(f).href, file: f, box: b.box };
  }
}

function extractFirstFrame(clip, out) {
  spawnSync("ffmpeg", ["-y", "-v", "error", "-i", clip, "-frames:v", "1", out]);
  return fs.existsSync(out) ? out : null;
}

export async function build(deckFile, opts = {}) {
  const log = opts.log || console.log;
  const p = await prepare(deckFile, opts);
  const { deck, look, outDir } = p;
  log(`Look: ${look.meta.name} · ${deck.lang === "he" ? "Hebrew, right to left" : "English"} · ${p.mode} · ${deck.slides.length} slides`);
  let pr = await probe(p);
  await fitMedia(p, pr, log);

  // Panorama background picture (photo look, or any look with deck.panorama.image)
  let panoImage = null;
  const man = loadManifest(outDir);
  const panoSrc = deck.panorama?.image ? path.resolve(deck._dir, deck.panorama.image) : man.pano ? path.resolve(outDir, "media", man.pano) : null;
  if (p.mode === "panorama" && panoSrc && fs.existsSync(panoSrc)) {
    const f = path.join(outDir, "media", "fit-pano.png");
    fs.writeFileSync(f, await fitToBox(panoSrc, deck.slides.length * W, H, { grade: look.meta.grade, colors: pr.ctx.c }));
    panoImage = pathToFileURL(f).href;
  }

  const videoSlides = deck.slides.filter((s) => pr.src[s._i].clip || pr.src[s._i].motion || (pr.src[s._i].wantsVideo && !s._media));
  const pictureSlides = deck.slides.filter((s) => s._media?.file);
  const checkFaces = opts.faces !== false && pictureSlides.length > 0 && gemini.available();
  const layers = ["full", ...(videoSlides.length ? ["design"] : []), ...(checkFaces ? ["clean"] : [])];

  let ctx = makeCtx(deck, look, { mode: p.mode, brand: p.brand, panoImage });
  let r = await render(ctx, { htmlFile: path.join(outDir, "render.html"), layers });
  let spent = 0;

  // Faces and products under text: find them in the clean render, and flip the layout once if a face is covered.
  let subjects = {};
  const findAll = async (list) => {
    for (const s of list) {
      const slideClean = await sharp(r.clean).extract({ left: (s._i - 1) * W, top: 0, width: W, height: H }).png().toBuffer();
      const res = await gemini.findSubjects(slideClean);
      spent += res.cost; subjects[s._i] = res.subjects;
    }
  };
  let issues = [];
  if (checkFaces) {
    log(`Checking faces and products on ${pictureSlides.length} slide(s) with ${gemini.MODEL}...`);
    await findAll(pictureSlides);
    issues = subjectChecks(ctx, r.metrics, subjects);
    const toFlip = [...new Set(issues.filter((q) => q.level === "fail").map((q) => q.slide))].filter((i) => look.meta.flip && !deck.slides[i - 1].flip);
    if (toFlip.length && opts.fix !== false) {
      log(`  text covered a face on slide ${toFlip.join(", ")}: moving the words to the other end and checking again`);
      for (const i of toFlip) deck.slides[i - 1].flip = true;
      pr = await probe(p); await fitMedia(p, pr, log);
      ctx = makeCtx(deck, look, { mode: p.mode, brand: p.brand, panoImage });
      r = await render(ctx, { htmlFile: path.join(outDir, "render.html"), layers });
      await findAll(deck.slides.filter((s) => toFlip.includes(s._i)));
      issues = subjectChecks(ctx, r.metrics, subjects);
    }
  } else if (pictureSlides.length && opts.faces !== false) log("  (no GEMINI_API_KEY: the face check is skipped; look at check-sheet.jpg yourself)");
  issues = [...layoutChecks(ctx, r.metrics), ...issues];

  // Cut pixel-exact into slides.
  const { canvas, files } = await split(r.full, { slides: deck.slides.length, outDir });
  const v = await verify(canvas, files);
  fs.writeFileSync(path.join(outDir, "panorama.png"), canvas);
  if (p.mode === "panorama") {
    await previewStrip(canvas, deck.slides.length, path.join(outDir, "preview-strip.png"));
    await seamSheet(files, path.join(outDir, "seam-sheet.png"));
  } else fs.rmSync(path.join(outDir, "panorama.png"));

  // Video slides.
  const videos = {};
  if (videoSlides.length && !hasFfmpeg()) log("ffmpeg is not installed: video slides were skipped (winget install ffmpeg / brew install ffmpeg).");
  else for (const s of videoSlides) {
    const src = pr.src[s._i];
    const n = String(s._i).padStart(2, "0");
    const still = files[s._i - 1];
    const design = path.join(outDir, "media", `design-${n}.png`);
    await sharp(r.design).extract({ left: (s._i - 1) * W, top: 0, width: W, height: H }).png().toFile(design);
    const box = s._media?.box || [0, 0, W, H];
    let clip = src.clip;
    if (!clip && src.motion) clip = motionClip(s._media?.file || still, path.join(outDir, "media", `motion-${n}.mp4`), { seconds: s.seconds || 5 });
    if (!clip) { log(`  slide ${s._i}: the clip is not made yet (run "media"); exported as a picture for now`); continue; }
    const lut = writeCube(path.join(outDir, "media", `grade-${n}.cube`), s.grade || deck.grade || look.meta.grade, ctx.c);
    const secs = Number(s.seconds) ? Math.min(60, Math.max(3, Number(s.seconds))) : null;
    videos[s._i] = compositeVideoSlide({ still, design, clip, box, out: path.join(outDir, `slide-${n}.mp4`), seconds: secs, lut, loop: s.loop || deck.media?.video?.loop || (src.clip && !src.motion ? "boomerang" : "none") });
    log(`  slide ${s._i} -> slide-${n}.mp4 (clip inside the picture box, text on top)`);
  }

  // Sheets.
  await contactSheet(files, path.join(outDir, "contact-sheet.jpg"), { title: `${look.meta.name} · ${deck.slides.length} slides · ${p.mode}`, videos });
  await checkSheet(files, r.metrics, subjects, path.join(outDir, "check-sheet.jpg"), issues);

  // Export for Instagram: JPEG stills, MP4 video slides, all 1080x1350.
  const post = path.join(outDir, "post");
  fs.rmSync(post, { recursive: true, force: true }); fs.mkdirSync(post);
  const items = [];
  for (let i = 0; i < files.length; i++) {
    const n = String(i + 1).padStart(2, "0");
    if (videos[i + 1]) { fs.copyFileSync(videos[i + 1], path.join(post, `${n}.mp4`)); items.push(path.join(post, `${n}.mp4`)); }
    else { await sharp(files[i]).jpeg({ quality: 92, chromaSubsampling: "4:4:4" }).withMetadata({ icc: "srgb" }).toFile(path.join(post, `${n}.jpg`)); items.push(path.join(post, `${n}.jpg`)); }
  }
  const ig = instagramCheck(items);
  const report = { look: look.meta.id, lang: deck.lang, mode: p.mode, slides: files.length, pixelExact: v.pixelExact, fonts: r.metrics.fonts, issues, subjects, instagram: ig, checkCost: +spent.toFixed(4) };
  fs.writeFileSync(path.join(outDir, "report.json"), JSON.stringify(report, null, 2));
  fs.writeFileSync(path.join(outDir, "deck.used.json"), JSON.stringify(deck, (k, val) => (k.startsWith("_") ? undefined : val), 2));
  writePostCommand(outDir, items);
  await closeBrowser();

  const fails = issues.filter((q) => q.level === "fail"), warns = issues.filter((q) => q.level === "warn");
  log(`\n${files.length} slides, 1080x1350: ${v.pixelExact ? "pixel-exact cut" : "CUT NOT EXACT"} · fonts ${Object.values(r.metrics.fonts).every(Boolean) ? "loaded" : "MISSING"} · ${fails.length} fail, ${warns.length} warning`);
  for (const q of [...fails, ...warns]) log(`  ${q.level.toUpperCase()} slide ${q.slide} ${q.check}: ${q.msg}`);
  log(`Instagram check: ${ig.ok ? "all items OK" : "PROBLEMS"}`);
  for (const row of ig.rows) if (!row.ok || row.type === "video") log(`  ${row.file}: ${row.ok ? "ok" : row.notes.join("; ")}${row.info ? `  (${row.info})` : ""}`);
  if (spent) log(`Checks cost about $${spent.toFixed(3)}`);
  log(`Folder: ${outDir}\n  post/ (upload these, in order) · contact-sheet.jpg · check-sheet.jpg${p.mode === "panorama" ? " · preview-strip.png · seam-sheet.png" : ""} · report.json`);
  return { outDir, report, ok: v.pixelExact && !fails.length && ig.ok };
}

function writePostCommand(outDir, items) {
  const pub = "$HOME/.claude/skills/social-media-publisher/scripts/publish.mjs";
  fs.writeFileSync(path.join(outDir, "post-command.txt"),
    "# Post with the social-media-publisher skill (it shows a preview; add --send only after you say yes)\n" +
    `node "${pub}" --profile <your-profile> --platforms instagram --media ${items.map((f) => `"${f}"`).join(" ")} --caption-file caption.txt\n`);
}
