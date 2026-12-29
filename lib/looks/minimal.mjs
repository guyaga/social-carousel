// QUIET - minimal and premium. Stone ground, light type set low on the page, a lot of air,
// one small accent dot, pictures inset with wide margins like a gallery wall.
import { fmt, esc, brandSlot, mediaBox } from "./base.mjs";

export const meta = {
  id: "minimal",
  name: "Quiet (minimal premium)",
  idea: "A gallery wall label: very few words, set light and low, with the space around them doing the work.",
  fonts: { he: ["Heebo:wght@200;300;400;500"], en: ["Instrument Serif:ital@0;1", "Instrument Sans:wght@400;500"] },
  faces: {
    he: { display: "'Heebo'", text: "'Heebo'", num: "'Heebo'" },
    en: { display: "'Instrument Serif'", text: "'Instrument Sans'", num: "'Instrument Sans'" },
  },
  palette: { paper: "#E9E8E4", ink: "#1C1C1A", accent: "#B4472E", mute: "#7C7B76" },
  imageStyle: "minimal still life photograph, soft diffused daylight, pale neutral backdrop, lots of empty space, quiet and expensive, no text",
  grade: "soft",
  flip: true,
};

export function css(ctx) {
  const he = ctx.lang === "he";
  return `
.slide{color:var(--ink);font-family:var(--ft)}
.slide>.bg,.pano-under .stone{background:var(--paper)}
.meta{position:absolute;inset-inline:var(--sx);top:var(--st);display:flex;justify-content:space-between;align-items:center;font:400 22px/1 var(--ft);letter-spacing:${he ? "0.04em" : "0.2em"};text-transform:uppercase;color:var(--mute)}
.meta .brand{position:static;color:var(--ink)}
.dot{display:inline-block;width:14px;height:14px;border-radius:50%;background:var(--accent)}
.hd{font-family:var(--fd);font-weight:${he ? 300 : 400};line-height:${he ? 1.12 : 1.02};letter-spacing:${he ? "-0.01em" : "-0.015em"};overflow:hidden;text-wrap:balance}
.hd em{font-style:${he ? "normal" : "italic"};color:var(--accent)}
.body{font:${he ? 300 : 400} 34px/1.5 var(--ft);color:#4A4945;overflow:hidden;max-width:700px}
.val{font-family:var(--fnum);font-weight:200;line-height:.9;letter-spacing:-0.04em;white-space:nowrap}
.line{position:absolute;inset-inline:var(--sx);height:0;border-top:1px solid rgba(28,28,26,.35)}
.act{font:400 34px/1.3 var(--ft);border-bottom:1px solid var(--ink);padding-bottom:8px}
.mode-pano .line.l-slide{visibility:hidden}
`;
}

const metaRow = (s, ctx) => `<div class="meta t">${brandSlot(ctx, "mark") || `<span>${esc(ctx.brand?.name || "")}</span>`}<span class="n">${String(s._i).padStart(2, "0")} — ${String(ctx.N).padStart(2, "0")}</span></div>`;

export function slide(s, ctx) {
  const has = !!s._media;
  const fl = !!s.flip;
  switch (s.role) {
    case "cover":
      return `${metaRow(s, ctx)}
${has ? mediaBox(ctx, s, "", `inset-inline:216px;top:${fl ? 640 : 220}px;height:${fl ? 520 : 560}px`) : ""}
<div class="t" style="inset-inline-start:var(--sx);top:${has ? (fl ? 260 : 830) : 700}px"><span class="dot"></span></div>
<div class="t hd" data-fit="40" style="inset-inline:var(--sx);top:${has ? (fl ? 300 : 870) : 740}px;height:${has ? 220 : 330}px;font-size:${has ? 72 : 96}px">${fmt(s.title)}</div>
${s.sub ? `<div class="t body" data-fit="20" style="inset-inline:var(--sx);top:${has ? (fl ? 540 : 1090) : 1080}px;height:${has ? 80 : 110}px">${fmt(s.sub)}</div>` : ""}
<div class="line l-slide" style="top:1200px"></div>`;
    case "stat":
      return `${metaRow(s, ctx)}<div class="t val" data-fit="100" style="inset-inline:var(--sx);top:430px;height:300px;font-size:280px">${fmt(s.value)}</div>
<div class="line l-slide" style="top:760px"></div>
<div class="t hd" data-fit="30" style="inset-inline:var(--sx);top:800px;height:170px;font-size:56px">${fmt(s.label || s.title)}</div>
${s.body ? `<div class="t body" data-fit="20" style="inset-inline:var(--sx);top:990px;height:150px">${fmt(s.body)}</div>` : ""}`;
    case "quote":
      return `${metaRow(s, ctx)}<div class="t hd" data-fit="34" style="inset-inline:var(--sx);top:500px;height:460px;font-size:78px">${fmt(s.text || s.title)}</div>
${s.by ? `<div class="t body" style="inset-inline:var(--sx);top:1000px">${fmt(s.by)}</div>` : ""}`;
    case "list":
      return `${metaRow(s, ctx)}<div class="t hd" data-fit="30" style="inset-inline:var(--sx);top:300px;height:180px;font-size:66px">${fmt(s.title)}</div>
<div class="t body" data-fit="20" style="inset-inline:var(--sx);top:560px;height:600px;max-width:none">${(s.items || []).map((it, k) => `<div style="display:flex;gap:30px;padding:20px 0;border-top:1px solid rgba(28,28,26,.25)"><span class="n" style="color:var(--mute)">${String(k + 1).padStart(2, "0")}</span><span>${fmt(it)}</span></div>`).join("")}</div>`;
    case "cta":
      return `${metaRow(s, ctx)}<div class="t hd" data-fit="40" style="inset-inline:var(--sx);top:560px;height:330px;font-size:92px">${fmt(s.title)}</div>
${s.action ? `<div class="t" style="inset-inline:var(--sx);top:930px"><span class="act">${fmt(s.action)}</span></div>` : ""}
${brandSlot(ctx, "sign", "t").replace('class="brand', 'style="inset-inline-start:var(--sx);top:1080px;font:400 28px/1 var(--ft)" class="brand')}`;
    case "image":
      return `${metaRow(s, ctx)}${mediaBox(ctx, s, "", "inset-inline:var(--sx);top:220px;height:820px")}
${s.title ? `<div class="t body" style="inset-inline:var(--sx);top:1080px;color:var(--ink)">${fmt(s.title)}</div>` : ""}`;
    default:
      return `${metaRow(s, ctx)}
${has ? mediaBox(ctx, s, "", `inset-inline:216px;top:${fl ? 660 : 220}px;height:${fl ? 500 : 480}px`) : ""}
<div class="t body" style="inset-inline:var(--sx);top:${has ? (fl ? 240 : 760) : 560}px;color:var(--accent)"><span class="n">${String(s._n || s._i - 1).padStart(2, "0")}</span></div>
<div class="t hd" data-fit="30" style="inset-inline:var(--sx);top:${has ? (fl ? 300 : 820) : 620}px;height:${has ? 160 : 240}px;font-size:${has ? 58 : 76}px">${fmt(s.title)}</div>
${s.body ? `<div class="t body" data-fit="20" style="inset-inline:var(--sx);top:${has ? (fl ? 480 : 1000) : 900}px;height:${has ? 150 : 220}px">${fmt(s.body)}</div>` : ""}`;
  }
}

// Panorama: one stone ground, one hairline through every slide, and one large thin circle that is cut
// by the first seam, so slide 1 visibly continues into slide 2; a small dot sits on every cut.
export function pano(ctx) {
  const dots = Array.from({ length: ctx.N - 1 }, (_, k) => `<circle cx="${(k + 1) * 1080}" cy="1200" r="9" fill="var(--accent)"/>`).join("");
  return { under: `<div class="stone" style="position:absolute;inset:0"></div><svg width="${ctx.N * 1080}" height="1350" style="position:absolute;inset:0"><circle cx="1080" cy="420" r="330" fill="none" stroke="var(--ink)" stroke-opacity=".22" stroke-width="2"/><line x1="0" y1="1200" x2="${ctx.N * 1080}" y2="1200" stroke="var(--ink)" stroke-opacity=".35" stroke-width="1"/>${dots}</svg>`, over: "" };
}
