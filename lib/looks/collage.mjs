// CUTOUT - a playful paper collage. Torn white paper labels, tape, prints with a white border,
// a round sticker, riso grain. Nothing sits perfectly straight, but every word stays easy to read.
import { fmt, esc, brandSlot, mediaBox, balanceLines } from "./base.mjs";

export const meta = {
  id: "collage",
  name: "Cutout (playful collage)",
  idea: "A zine page made on the kitchen table: words torn out of paper, photos taped on, a sticker that says what to do.",
  fonts: { he: ["Karantina:wght@700", "Rubik:wght@400;500;700;900", "Secular One"], en: ["Bricolage Grotesque:opsz,wght@12..96,500;12..96,800", "Rubik:wght@400;500;700"] },
  faces: {
    he: { display: "'Karantina'", text: "'Rubik'", num: "'Secular One'" },
    en: { display: "'Bricolage Grotesque'", text: "'Rubik'", num: "'Bricolage Grotesque'" },
  },
  palette: { paper: "#FFFFFF", ink: "#151515", accent: "#FF5A36", accent2: "#3A5BFF", ground: "#F4C430", mute: "#555" },
  imageStyle: "bright playful photograph with flat even light and saturated colour, the subject clearly separated from a simple background, like a magazine cut-out, no text",
  grade: "riso",
  flip: true,
};

// A torn edge: a polygon with small random teeth (seeded so renders repeat exactly).
function torn(seed, teeth = 26) {
  let x = seed * 9301 + 49297;
  const r = () => ((x = (x * 9301 + 49297) % 233280) / 233280);
  const top = [], bot = [];
  for (let i = 0; i <= teeth; i++) { const p = (i / teeth) * 100; top.push(`${p.toFixed(1)}% ${(r() * 5).toFixed(1)}%`); bot.unshift(`${p.toFixed(1)}% ${(100 - r() * 5).toFixed(1)}%`); }
  return `polygon(${top.join(",")},${bot.join(",")})`;
}
const rot = (i, k = 0) => [-2.2, 1.6, -1.1, 2.4, -1.8, 0.9][(i + k) % 6];

export function css(ctx) {
  const he = ctx.lang === "he";
  return `
.slide{color:var(--ink);font-family:var(--ft)}
.slide>.bg,.pano-under .ground{background:var(--ground)}
.grain{position:absolute;inset:0;opacity:.22;mix-blend-mode:multiply;pointer-events:none;background-image:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='300' height='300'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .55 0'/></filter><rect width='300' height='300' filter='url(%23n)'/></svg>")}
.scrap{position:absolute;background:var(--paper);padding:26px 36px 30px;box-shadow:0 10px 22px rgba(0,0,0,.18)}
.scrap.ink{background:var(--ink);color:var(--paper)}
.scrap.acc{background:var(--accent);color:var(--ink)}
.hd{font-family:var(--fd);font-weight:${he ? 700 : 800};line-height:${he ? 0.92 : 0.98};letter-spacing:${he ? "0" : "-0.03em"}}
.body{font:500 1em/1.42 var(--ft)}
.lang-he .scrap .hd{font-size:1.3em!important}
.tape{position:absolute;width:170px;height:46px;background:rgba(255,255,255,.62);box-shadow:0 1px 2px rgba(0,0,0,.08)}
.print{position:absolute;background:#fff;padding:20px 20px 70px;box-shadow:0 14px 30px rgba(0,0,0,.25)}
.print .media{position:relative;inset:auto;width:100%;height:100%}
.sticker{position:absolute;width:210px;height:210px;border-radius:50%;background:var(--accent2);color:#fff;display:flex;align-items:center;justify-content:center;text-align:center;font:900 36px/1 var(--ft);box-shadow:0 8px 16px rgba(0,0,0,.2);padding:20px}
.mode-pano .slide .grain{display:none}
.idx{font:400 210px/.8 var(--fnum);color:var(--accent2)}
.pano-under .strip{position:absolute;left:-20px;right:-20px;top:1215px;height:120px;background:var(--paper);box-shadow:0 8px 20px rgba(0,0,0,.18)}
.pano-under .cut{position:absolute;left:0;right:0;top:1272px;border-top:4px dashed var(--ink);opacity:.5}
`;
}

function scrap(html, { top, start = 96, width, i, k = 0, tone = "", fit = "", height = "", size = "" }) {
  return `<div class="scrap t ${tone}" ${fit ? `data-fit="${fit}"` : ""} style="top:${top}px;inset-inline-start:${start}px;${width ? `max-width:${width}px;` : ""}${height ? `max-height:${height}px;overflow:hidden;` : ""}font-size:${size || 36}px;transform:rotate(${rot(i, k)}deg);clip-path:${torn(i * 7 + k + 1)}">${html}</div>`;
}
const tape = (x, y, r) => `<div class="tape deco-text" style="left:${x}px;top:${y}px;transform:rotate(${r}deg)"></div>`;
const count = (s, ctx) => `<div class="t" style="inset-inline-end:var(--sx);top:var(--st);font:700 26px/1 var(--fnum);background:var(--ink);color:var(--ground);padding:10px 14px;transform:rotate(3deg)"><span class="n">${s._i}/${ctx.N}</span></div>`;
const brandMark = (ctx) => brandSlot(ctx, "mark", "t").replace('class="brand', 'style="inset-inline-start:var(--sx);top:var(--st);font:900 26px/1 var(--ft)" class="brand');

function print(ctx, s, box, i, isVideo) {
  const r = isVideo ? 0 : rot(i, 2);
  return `<div class="print" style="left:${box.x}px;top:${box.y}px;width:${box.w}px;height:${box.h}px;transform:rotate(${r}deg)">${mediaBox(ctx, s, "", "")}</div>${tape(box.x + box.w / 2 - 85, box.y - 22, r * 3)}`;
}

export function slide(s, ctx) {
  const has = !!s._media;
  const i = s._i;
  const vid = !!s._video;
  const lines = (t, n) => balanceLines(String(t || "").replace(/\*/g, ""), n).map((l) => fmt(l)).join("<br>");
  const grain = `<div class="grain deco-text"></div>`;
  switch (s.role) {
    case "cover":
      if (has) return `${print(ctx, s, s.flip ? { x: 120, y: 560, w: 840, h: 640 } : { x: 120, y: 120, w: 840, h: 640 }, i, vid)}
${scrap(`<div class="hd" style="font-size:1em;">${lines(s.title, 3)}</div>`, { size: 100, top: s.flip ? 150 : 810, width: 888, i, fit: "40", height: s.flip ? 330 : 280 })}
${s.sub ? "" : ""}<div class="sticker t" style="inset-inline-end:110px;top:${s.flip ? 470 : 650}px;font-size:30px">${fmt(s.kicker || ctx.L.swipe)} ${ctx.dir === "rtl" ? "←" : "→"}</div>${grain}`;
      return `${brandMark(ctx)}${count(s, ctx)}
${scrap(`<div class="hd" style="font-size:1em;">${lines(s.title, 3)}</div>`, { size: 150, top: 240, width: 888, i, fit: "50", height: 560 })}
${s.sub ? scrap(`<div class="body">${fmt(s.sub)}</div>`, { top: 860, width: 640, i, k: 1, tone: "ink", fit: "22", height: 200 }) : ""}
<div class="sticker t" style="inset-inline-end:110px;top:900px">${fmt(s.kicker || ctx.L.swipe)} ${ctx.dir === "rtl" ? "←" : "→"}</div>${tape(470, 214, -4)}${grain}`;
    case "stat":
      return `${brandMark(ctx)}${count(s, ctx)}
${scrap(`<div class="hd n" style="font-size:1em;line-height:.9;white-space:nowrap">${fmt(s.value)}</div>`, { size: 300, top: 220, i, tone: "acc", fit: "90", width: 888, height: 380 })}
${scrap(`<div class="hd" style="font-size:1em;">${fmt(s.label || s.title)}</div>`, { size: 72, top: 660, width: 820, i, k: 1, fit: "30", height: 250 })}
${s.body ? scrap(`<div class="body">${fmt(s.body)}</div>`, { top: 960, width: 760, i, k: 2, tone: "ink", fit: "20", height: 200 }) : ""}${grain}`;
    case "quote":
      return `${brandMark(ctx)}${count(s, ctx)}${scrap(`<div class="hd" style="font-size:1em;">“${fmt(s.text || s.title)}”</div>`, { size: 96, top: 260, width: 888, i, fit: "36", height: 620 })}
${s.by ? scrap(`<div class="body" style="font-weight:700">${fmt(s.by)}</div>`, { top: 940, i, k: 1, tone: "acc" }) : ""}${grain}`;
    case "list":
      return `${brandMark(ctx)}${count(s, ctx)}${scrap(`<div class="hd" style="font-size:1em;">${fmt(s.title)}</div>`, { size: 90, top: 210, width: 888, i, fit: "36", height: 240 })}
${(s.items || []).slice(0, 5).map((it, k) => scrap(`<div class="body"><b class="n">${k + 1}.</b> ${fmt(it)}</div>`, { top: 500 + k * 130, width: 860, i, k: k + 1, tone: k % 2 ? "" : "ink", fit: "20", height: 110 })).join("")}${grain}`;
    case "cta":
      return `${count(s, ctx)}${scrap(`<div class="hd" style="font-size:1em;">${lines(s.title, 3)}</div>`, { size: 130, top: 220, width: 888, i, fit: "44", height: 500 })}
${s.action ? scrap(`<div class="body" style="font-weight:700;font-size:1.2em">${fmt(s.action)} ${ctx.dir === "rtl" ? "←" : "→"}</div>`, { top: 780, i, k: 1, tone: "acc" }) : ""}
${brandSlot(ctx, "sign", "t").replace('class="brand', 'style="inset-inline-start:var(--sx);top:960px;font:900 36px/1 var(--ft);background:var(--paper);padding:18px 26px;transform:rotate(-1.5deg)" class="brand')}
<div class="sticker deco-text" style="inset-inline-end:110px;top:930px;font-size:80px">★</div>${grain}`;
    case "image":
      return `${count(s, ctx)}${print(ctx, s, { x: 110, y: 150, w: 860, h: 860 }, i, vid)}${s.title ? scrap(`<div class="hd" style="font-size:1em;">${fmt(s.title)}</div>`, { size: 64, top: 1050, width: 820, i, fit: "28", height: 120 }) : ""}${grain}`;
    default: {
      const n = String(s._n || s._i - 1);
      if (has) {
        const box = s.flip ? { x: 150, y: 620, w: 780, h: 580 } : { x: 150, y: 150, w: 780, h: 600 };
        return `${count(s, ctx)}${print(ctx, s, box, i, vid)}
${scrap(`<div class="hd" style="font-size:1em;"><span class="n" style="color:var(--accent)">${n}.</span> ${fmt(s.title)}</div>`, { size: 76, top: s.flip ? 150 : 800, width: 888, i, fit: "30", height: 200 })}
${s.body ? scrap(`<div class="body">${fmt(s.body)}</div>`, { top: s.flip ? 380 : 1020, width: 820, i, k: 1, tone: "ink", fit: "20", height: 150 }) : ""}${grain}`;
      }
      return `${brandMark(ctx)}${count(s, ctx)}<div class="t idx deco-text" style="inset-inline-start:var(--sx);top:190px">${n}</div>
${scrap(`<div class="hd" style="font-size:1em;">${fmt(s.title)}</div>`, { size: 96, top: 420, width: 888, i, fit: "34", height: 330 })}
${s.body ? scrap(`<div class="body">${fmt(s.body)}</div>`, { top: 800, width: 800, i, k: 1, tone: "ink", fit: "22", height: 300 }) : ""}${tape(700, 396, 6)}${grain}`;
    }
  }
}

// Panorama: one coloured ground, one long torn paper strip along the bottom with a dashed "cut here" line,
// and a piece of tape over every seam, as if the slides were taped together.
export function pano(ctx) {
  const tapes = Array.from({ length: ctx.N - 1 }, (_, k) => tape((k + 1) * 1080 - 85, 1190, k % 2 ? 4 : -5) + tape((k + 1) * 1080 - 85, 70, k % 2 ? -3 : 5)).join("");
  const CW = ctx.N * 1080;
  let d = "M -40 1120";
  for (let x = 0; x <= CW + 80; x += 60) d += ` Q ${x + 30} ${1120 + (x / 60 % 2 ? -46 : 46)} ${x + 60} 1120`;
  const squiggle = `<svg width="${CW}" height="1350" style="position:absolute;inset:0"><path d="${d}" fill="none" stroke="var(--accent2)" stroke-width="12" stroke-linecap="round"/></svg>`;
  return { under: `<div class="ground" style="position:absolute;inset:0"></div>${squiggle}<div class="strip" style="clip-path:${torn(3, ctx.N * 30)}"></div><div class="cut"></div><div class="grain"></div>`, over: tapes };
}
