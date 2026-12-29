// Builds one wide HTML stage (N slides side by side) for a deck in a look, renders it in headless Chrome,
// and measures what the checks need: every line of text, every picture box, fonts, direction.
import * as fs from "node:fs";
import * as path from "node:path";
import { homedir } from "node:os";
import { W, H, LABELS, esc, fontsHref, baseCss, FIT_JS, isRtl } from "./looks/base.mjs";
import * as editorial from "./looks/editorial.mjs";
import * as poster from "./looks/poster.mjs";
import * as photo from "./looks/photo.mjs";
import * as data from "./looks/data.mjs";
import * as collage from "./looks/collage.mjs";
import * as minimal from "./looks/minimal.mjs";

export const LOOKS = { editorial, poster, photo, data, collage, minimal };
export const MAX_SLIDES = 15; // Chrome cannot capture more than 16384 px in one picture

export function getLook(id) {
  const look = LOOKS[id];
  if (!look) throw new Error(`Unknown look "${id}". Looks: ${Object.keys(LOOKS).join(", ")}`);
  return look;
}

// ---------- brand ----------
const mimeOf = (f) => ({ ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp" })[path.extname(f).toLowerCase()] || "image/png";
const dataUri = (f) => `data:${mimeOf(f)};base64,${fs.readFileSync(f).toString("base64")}`;

// deck.brand: "auto" (brand-kit, then the skill's brand.json), "none", a path to a brand.json, or an object
// { name, handle, logo, colors: { accent } }. Returns { name, handle, logo (data URI), colors }.
export async function resolveBrand(deck, skillDir) {
  let b = deck.brand ?? "auto", root = null;
  if (b === "none" || b === false) return null;
  if (b === "auto") {
    const lib = path.join(homedir(), ".claude", "skills", "brand-kit", "lib", "render.mjs");
    b = null;
    if (fs.existsSync(lib)) {
      try {
        const mod = await import("file:///" + lib.replace(/\\/g, "/"));
        const active = await mod.getActiveBrand();
        if (active) { b = active.brand; root = active.assetsDir; if (active.resolved?.logo) b = { ...b, _logo: active.resolved.logo }; }
      } catch { /* brand-kit present but broken: fall through */ }
    }
    if (!b && fs.existsSync(path.join(skillDir, "brand.json"))) { b = JSON.parse(fs.readFileSync(path.join(skillDir, "brand.json"), "utf8")); root = skillDir; }
    if (!b) return null;
  } else if (typeof b === "string") {
    const f = path.resolve(deck._dir || ".", b);
    root = path.dirname(f);
    b = JSON.parse(fs.readFileSync(f, "utf8"));
  } else root = deck._dir || ".";
  const logoPath = b._logo || (typeof b.logo === "string" ? b.logo : b.assets?.logo);
  const lf = logoPath && (path.isAbsolute(logoPath) ? logoPath : path.resolve(root, logoPath));
  const handle = b.handle || b.social?.instagram || b.channels?.instagram?.handle || b.channels?.instagram || "";
  return {
    name: b.display_name || b.name || "",
    handle: typeof handle === "string" ? handle : "",
    logo: lf && fs.existsSync(lf) && /\.(png|svg|jpe?g|webp)$/i.test(lf) && deck.useLogo !== false ? dataUri(lf) : null,
    colors: b.colors || {},
  };
}

// ---------- deck ----------
export function normalise(deck) {
  const N = deck.slides.length;
  if (N < 2 || N > MAX_SLIDES) throw new Error(`A carousel here has 2 to ${MAX_SLIDES} slides (this one has ${N}).`);
  let n = 0;
  deck.slides.forEach((s, k) => {
    s._i = k + 1;
    s.role = s.role || (k === 0 ? "cover" : k === N - 1 ? "cta" : "point");
    if (["point", "list"].includes(s.role)) s._n = ++n;
  });
  deck.lang = deck.lang || (isRtl(JSON.stringify(deck.slides)) ? "he" : "en");
  return deck;
}

export function makeCtx(deck, look, { mode = "carousel", brand = null, panoImage = null } = {}) {
  const lang = deck.lang === "he" ? "he" : "en";
  const c = { ...look.meta.palette, ...(brand && deck.brandColors !== false && brand.colors?.accent ? { accent: brand.colors.accent } : {}), ...(deck.colors || {}) };
  return { deck, look, lang, dir: lang === "he" ? "rtl" : "ltr", L: LABELS[lang], c, N: deck.slides.length, mode, brand, panoImage, faces: look.meta.faces[lang] };
}

export function buildHtml(ctx) {
  const { look, deck } = ctx;
  const vars = Object.entries(ctx.c).map(([k, v]) => `--${k}:${v}`).join(";");
  const f = ctx.faces;
  const slides = deck.slides.map((s) => {
    const out = look.slide(s, ctx);
    const html = typeof out === "string" ? out : out.html;
    const cls = typeof out === "string" ? "" : out.cls || "";
    return `<section class="slide r-${s.role} ${cls}" data-i="${s._i}" style="left:${(s._i - 1) * W}px"><div class="bg"></div>${html}</section>`;
  }).join("\n");
  const p = ctx.mode === "panorama" ? look.pano(ctx) : { under: "", over: "" };
  return `<!doctype html><html lang="${ctx.lang}" dir="${ctx.dir}"><head><meta charset="utf-8">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="${fontsHref(look.meta.fonts[ctx.lang])}">
<style>:root{${vars};--fd:${f.display};--ft:${f.text};--fnum:${f.num}}${baseCss(ctx)}${look.css(ctx)}</style></head>
<body class="lang-${ctx.lang} mode-${ctx.mode === "panorama" ? "pano" : "carousel"} layer-full"><div id="stage" style="width:${ctx.N * W}px">
<div class="pano-under">${p.under}</div>
${slides}
<div class="pano-over">${p.over}</div>
</div><script>${FIT_JS}</script></body></html>`;
}

// ---------- render ----------
let _browser = null;
export async function browser() {
  if (_browser) return _browser;
  const puppeteer = (await import("puppeteer")).default;
  _browser = await puppeteer.launch({ args: ["--font-render-hinting=none", "--disable-lcd-text"] });
  return _browser;
}
export async function closeBrowser() { if (_browser) { await _browser.close(); _browser = null; } }

// Returns { full, design?, clean?, metrics }. layers: any of "full", "design" (text and graphics only,
// transparent where pictures are: for video slides), "clean" (pictures and backgrounds, no text: for the face check).
export async function render(ctx, { htmlFile, layers = ["full"] }) {
  fs.writeFileSync(htmlFile, buildHtml(ctx));
  const b = await browser();
  const page = await b.newPage();
  const width = ctx.N * W;
  await page.setViewport({ width, height: H, deviceScaleFactor: 1 });
  await page.goto("file:///" + path.resolve(htmlFile).replace(/\\/g, "/"), { waitUntil: "networkidle0", timeout: 120000 });
  const fonts = await page.evaluate(async (faces, he) => {
    const sample = he ? "אבגד abc 123" : "Abc 123";
    const out = {};
    for (const fam of [...new Set(faces.flatMap((x) => x.split(",")).map((x) => x.trim()))]) {
      const got = await document.fonts.load(`400 40px ${fam}`, sample).catch(() => []);
      const got7 = await document.fonts.load(`700 40px ${fam}`, sample).catch(() => []);
      out[fam.replace(/'/g, "")] = got.length + got7.length > 0;
    }
    await document.fonts.ready;
    await Promise.all([...document.images].map((i) => (i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r; }))));
    window.__fit();
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    return out;
  }, Object.values(ctx.faces), ctx.lang === "he");

  const metrics = await page.evaluate(() => {
    const slideOf = (el) => Number(el.closest(".slide")?.dataset.i || 0);
    const texts = [];
    for (const el of document.querySelectorAll(".t, .brand")) {
      if (el.parentElement.closest(".t, .brand") && !el.matches(".brand")) continue; // measure outer blocks once
      const rects = [];
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        if (!n.textContent.trim()) continue;
        const r = document.createRange(); r.selectNodeContents(n);
        // the inline box is taller than the letters in tight display type: keep the middle (about the ink)
        const fs = parseFloat(getComputedStyle(n.parentElement).fontSize) || 16;
        for (const q of r.getClientRects()) if (q.width > 1 && q.height > 1) { const h = Math.min(q.height, fs * 1.02); rects.push([q.left, q.top + (q.height - h) / 2, q.width, h]); }
      }
      for (const img of el.querySelectorAll("img")) { const q = img.getBoundingClientRect(); rects.push([q.left, q.top, q.width, q.height]); }
      const cs = getComputedStyle(el);
      const box = el.getBoundingClientRect();
      const solid = cs.backgroundColor && !/rgba\(0, 0, 0, 0\)|transparent/.test(cs.backgroundColor);
      texts.push({
        slide: slideOf(el), cls: el.className, text: el.textContent.trim().slice(0, 80), dir: cs.direction, deco: el.matches(".deco-text"),
        rects, box: [box.left, box.top, box.width, box.height], solid,
        overflow: !!el.closest("[data-fit]") && [...el.querySelectorAll("[data-fit]"), ...(el.matches("[data-fit]") ? [el] : [])].some((f) => f.scrollHeight > f.clientHeight + parseFloat(getComputedStyle(f).fontSize) * 0.3 + 2 || f.scrollWidth > f.clientWidth + 2),
      });
    }
    const media = [...document.querySelectorAll(".media")].map((m) => { const q = m.getBoundingClientRect(); const t = getComputedStyle(m.closest(".print") || m).transform; return { slide: Number(m.dataset.slide), box: [q.left, q.top, q.width, q.height], rotated: t !== "none" && !/matrix\(1, 0, 0, 1/.test(t) }; });
    return { texts, media };
  });

  const out = { metrics: { ...metrics, fonts } };
  const shot = async (cls, transparent) => {
    await page.evaluate((c) => { document.body.className = document.body.className.replace(/layer-\w+/, c); }, cls);
    return Buffer.from(await page.screenshot({ type: "png", clip: { x: 0, y: 0, width, height: H }, omitBackground: transparent, captureBeyondViewport: false }));
  };
  if (layers.includes("full")) out.full = await shot("layer-full", false);
  if (layers.includes("design")) out.design = await shot("layer-design", true);
  if (layers.includes("clean")) out.clean = await shot("layer-clean", false);
  await page.close();
  return out;
}
