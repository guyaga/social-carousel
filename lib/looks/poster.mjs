// SIGNAL - a bold type poster. Condensed letters stretched to the full width, flat floods of colour that
// change slide to slide (cover in the brand colour, build on black and paper, payoff back in colour), one big arrow.
import { fmt, esc, brandSlot, mediaBox, balanceLines } from "./base.mjs";

export const meta = {
  id: "poster",
  name: "Signal (bold type poster)",
  idea: "A street poster: the words are the picture, set edge to edge, and the colour flips on every swipe.",
  fonts: { he: ["Karantina:wght@700", "Secular One", "Rubik:wght@400;500;700"], en: ["Anton", "Archivo:wght@400;500;700;800"] },
  faces: {
    he: { display: "'Karantina'", text: "'Rubik'", num: "'Secular One'" },
    en: { display: "'Anton'", text: "'Archivo'", num: "'Anton'" },
  },
  palette: { paper: "#F2F0EB", ink: "#0E0E0E", accent: "#FF4A1C", mute: "#8A8A85" },
  imageStyle: "high-contrast studio photograph against a plain flat background, hard direct light, graphic shadow, bold simple shapes, no text",
  grade: "duotone",
  flip: true,
};

export function css(ctx) {
  const he = ctx.lang === "he";
  return `
.slide{font-family:var(--ft)}
.g-accent{--fg:var(--ink);--bgc:var(--accent);--hi:var(--paper)}
.g-ink{--fg:var(--paper);--bgc:var(--ink);--hi:var(--accent)}
.g-paper{--fg:var(--ink);--bgc:var(--paper);--hi:var(--accent)}
.slide{color:var(--fg)}
.slide>.bg{background:var(--bgc)}
.mode-pano .slide{--fg:var(--ink);--hi:var(--paper)}
.g-ink .brand-logo{filter:brightness(0) invert(1)}
.stack{position:absolute;inset-inline:var(--sx)}
.stack .ln{font-family:var(--fd);font-weight:${he ? 700 : 400};line-height:${he ? 0.86 : 0.9};text-transform:uppercase;letter-spacing:${he ? "0" : "-0.005em"}}
.stack .ln:nth-child(even){color:var(--hi)}
.kick{font:700 26px/1.2 var(--ft);letter-spacing:${he ? "0.02em" : "0.18em"};text-transform:uppercase}
.body{font:500 34px/1.4 var(--ft);overflow:hidden}
.big{font-family:var(--fnum);line-height:.78;color:var(--hi);white-space:nowrap}
.arrow{position:absolute;width:300px;height:120px}
.tag{display:inline-block;background:var(--fg);color:var(--bgc);padding:10px 18px 8px;font:700 24px/1 var(--ft);letter-spacing:.06em}
.mode-pano .tag{color:var(--accent)}
.pano-under .giant{position:absolute;top:-40px;inset-inline-start:-30px;white-space:nowrap;font-family:var(--fd);font-weight:700;font-size:1520px;line-height:.86;text-transform:uppercase;color:rgba(0,0,0,.09);letter-spacing:-0.01em}
`;
}

const ground = (s, ctx) => (s.role === "cover" || s.role === "cta" || s.role === "stat" ? "g-accent" : s._i % 2 ? "g-paper" : "g-ink");
export const groundClass = ground;

function arrow(ctx, style) {
  const d = ctx.dir === "rtl" ? "M300 60 H30 M80 10 L30 60 L80 110" : "M0 60 H270 M220 10 L270 60 L220 110";
  return `<svg class="arrow" viewBox="0 0 300 120" style="${style}"><path d="${d}" fill="none" stroke="currentColor" stroke-width="16" stroke-linecap="square"/></svg>`;
}
const stack = (text, top, height, max = 420, maxLines = 3) =>
  `<div class="stack t" data-fit="30" style="top:${top}px;height:${height}px;overflow:hidden">${balanceLines(String(text).replace(/\*/g, ""), maxLines).map((l) => `<div class="ln" data-fill="${max}">${fmt(l)}</div>`).join("")}</div>`;

export function slide(s, ctx) {
  const has = !!s._media;
  const g = ground(s, ctx);
  const head = (top) => `<div class="t kick" style="inset-inline:var(--sx);top:${top}px;display:flex;justify-content:space-between"><span>${fmt(s.kicker || ctx.brand?.name || "")}</span><span class="n">${s._i}/${ctx.N}</span></div>`;
  let html;
  switch (s.role) {
    case "cover":
      html = has
        ? `${mediaBox(ctx, s, "duo", `left:0;top:${s.flip ? 640 : 0}px;width:1080px;height:710px`)}
${head(s.flip ? 120 : 740)}${stack(s.title, s.flip ? 170 : 800, 400, 300)}`
        : `${head(120)}${stack(s.title, 190, 820, 460, 4)}
${s.sub ? `<div class="t body" data-fit="22" style="inset-inline:var(--sx);top:1040px;height:110px;inset-inline-end:420px">${fmt(s.sub)}</div>` : ""}
${arrow(ctx, `inset-inline-end:var(--sx);top:1060px`)}`;
      break;
    case "stat":
      html = `${head(120)}<div class="t big" style="inset-inline:var(--sx);top:200px;position:absolute;height:520px"><div data-fill="560">${fmt(s.value)}</div></div>
${stack(s.label || s.title, 760, 300, 200, 3)}
${s.body ? `<div class="t body" data-fit="22" style="inset-inline:var(--sx);top:1080px;height:110px">${fmt(s.body)}</div>` : ""}`;
      break;
    case "quote":
      html = `${head(120)}${stack(s.text || s.title, 200, 780, 300, 4)}${s.by ? `<div class="t" style="inset-inline:var(--sx);top:1080px"><span class="tag">${fmt(s.by)}</span></div>` : ""}`;
      break;
    case "list":
      html = `${head(120)}${stack(s.title, 190, 330, 300, 2)}<div class="t body" data-fit="22" style="inset-inline:var(--sx);top:580px;height:600px;font-size:44px;line-height:1.3">${(s.items || []).map((it, k) => `<div style="display:flex;gap:24px;padding:14px 0;border-top:4px solid currentColor"><span class="n" style="color:var(--hi)">${k + 1}</span><span>${fmt(it)}</span></div>`).join("")}</div>`;
      break;
    case "image":
      html = `${mediaBox(ctx, s, "duo", "left:0;top:0;width:1080px;height:1000px")}${stack(s.title || "", 1020, 170, 200, 1)}`;
      break;
    case "cta":
      html = `${head(120)}${stack(s.title, 190, 620, 400, 3)}
${s.action ? `<div class="t" style="inset-inline:var(--sx);top:860px"><span class="tag" style="font-size:34px;padding:16px 24px 12px">${fmt(s.action)}</span></div>` : ""}
${brandSlot(ctx, "sign", "t").replace('class="brand', 'style="inset-inline-start:var(--sx);top:1000px;font:700 32px/1 var(--ft)" class="brand')}
${arrow(ctx, `inset-inline-end:var(--sx);top:1040px`)}`;
      break;
    default: {
      const n = String(s._n || s._i - 1);
      html = has
        ? `${mediaBox(ctx, s, "duo", `left:0;top:${s.flip ? 680 : 0}px;width:1080px;height:670px`)}
${head(s.flip ? 120 : 700)}${stack(s.title, s.flip ? 170 : 760, 300, 240, 2)}
${s.body ? `<div class="t body" data-fit="22" style="inset-inline:var(--sx);top:${s.flip ? 490 : 1080}px;height:${s.flip ? 150 : 110}px">${fmt(s.body)}</div>` : ""}`
        : `${head(120)}<div class="t big deco-text" style="position:absolute;inset-inline-start:var(--sx);top:215px;font-size:470px">${n}</div>
${stack(s.title, 650, 320, 300, 2)}
${s.body ? `<div class="t body" data-fit="22" style="inset-inline:var(--sx);top:1010px;height:170px">${fmt(s.body)}</div>` : ""}`;
    }
  }
  return { cls: g, html };
}

// Panorama: one flood of the brand colour behind every slide, with one giant word running the whole width,
// its letters cut by the seams so the eye follows it from slide to slide.
export function pano(ctx) {
  const words = (ctx.deck.slides[0]?.title || "").replace(/\*/g, "").split(/\s+/).sort((a, b) => b.length - a.length);
  return { under: `<div style="position:absolute;inset:0;background:var(--accent)"></div><div class="giant">${esc(words.slice(0, 3).join(" "))}</div>`, over: "" };
}
