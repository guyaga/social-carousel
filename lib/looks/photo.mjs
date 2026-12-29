// FRAME - a photo-led story. Every slide is a full-bleed picture seen through a viewfinder (corner marks,
// frame counter); words sit on a solid caption card at the bottom, or the top when the face is low.
import { fmt, esc, brandSlot, mediaBox } from "./base.mjs";

export const meta = {
  id: "photo",
  name: "Frame (photo-led story)",
  idea: "A photo essay seen through a camera: the picture fills the slide, a caption card tells the story one frame at a time.",
  fonts: { he: ["Heebo:wght@300;400;500;800;900"], en: ["Archivo:wdth,wght@62..125,400;62..125,500;62..125,800;62..125,900"] },
  faces: {
    he: { display: "'Heebo'", text: "'Heebo'", num: "'Heebo'" },
    en: { display: "'Archivo'", text: "'Archivo'", num: "'Archivo'" },
  },
  palette: { paper: "#FFFFFF", ink: "#111111", accent: "#FFB800", mute: "#5E5E5E" },
  imageStyle: "cinematic documentary photograph, 35mm lens, real location, soft directional light, honest colour, shallow depth of field, no text",
  grade: "film",
  flip: true,
};

export function css(ctx) {
  const he = ctx.lang === "he";
  return `
.slide{color:#fff;font-family:var(--ft)}
.slide>.bg{background:var(--ink)}
.full{left:0;top:0;width:1080px;height:1350px}
.marks i{position:absolute;width:44px;height:44px;border:0 solid rgba(255,255,255,.9)}
.marks i:nth-child(1){left:60px;top:60px;border-left-width:3px;border-top-width:3px}
.marks i:nth-child(2){right:60px;top:60px;border-right-width:3px;border-top-width:3px}
.marks i:nth-child(3){left:60px;bottom:60px;border-left-width:3px;border-bottom-width:3px}
.marks i:nth-child(4){right:60px;bottom:60px;border-right-width:3px;border-bottom-width:3px}
.fr{font:500 24px/1 var(--fnum);letter-spacing:.08em;color:#fff;text-shadow:0 1px 8px rgba(0,0,0,.45)}
.scrim{position:absolute;left:0;right:0;pointer-events:none}
.card{position:absolute;inset-inline:var(--sx);background:var(--paper);color:var(--ink);padding:40px 44px 44px;${he ? "" : "font-stretch:100%;"}}
.card .k{font:800 22px/1 var(--ft);letter-spacing:${he ? "0.02em" : "0.16em"};text-transform:uppercase;color:var(--ink);display:flex;gap:12px;align-items:center}
.card .k::before{content:"";width:28px;height:8px;background:var(--accent)}
.card .h{font:${he ? 800 : 900} 68px/1.05 var(--fd);${he ? "" : "font-stretch:75%;text-transform:uppercase;"}margin-top:18px;overflow:hidden}
.card .b{font:400 34px/1.42 var(--ft);margin-top:16px;color:#2a2a2a;overflow:hidden}
.cover-h{font:${he ? 900 : 900} 118px/0.98 var(--fd);${he ? "" : "font-stretch:70%;text-transform:uppercase;"}color:#fff;overflow:hidden;text-wrap:balance}
.cover-s{font:400 34px/1.35 var(--ft);color:#fff;opacity:.92;overflow:hidden}
.pill{display:inline-block;background:var(--accent);color:var(--ink);font:800 24px/1 var(--ft);padding:12px 18px;letter-spacing:.04em}
.statv{font:900 300px/.85 var(--fnum);color:var(--accent);${he ? "" : "font-stretch:70%;"}white-space:nowrap}
.mode-pano .marks{display:none}
.slide .brand-logo{filter:brightness(0) invert(1)}
.pano-under .strip{position:absolute;left:0;right:0;height:46px;background:#0b0b0b;display:flex;gap:26px;padding:10px 20px;overflow:hidden}
.pano-under .strip i{flex:0 0 34px;height:26px;border-radius:5px;background:#f4f4f4;opacity:.9}
`;
}

const marks = `<div class="marks deco-text">${"<i></i>".repeat(4)}</div>`;
const frameNo = (s, ctx) => `<div class="t fr" style="inset-inline-end:var(--sx);top:var(--st)"><span class="n">${String(s._i).padStart(2, "0")} / ${String(ctx.N).padStart(2, "0")}</span></div>`;
const brandTop = (ctx) => brandSlot(ctx, "mark", "t").replace('class="brand', 'style="inset-inline-start:var(--sx);top:var(--st);color:#fff;font:800 24px/1 var(--ft);text-shadow:0 1px 8px rgba(0,0,0,.45)" class="brand');

function card(s, ctx, { k, h, b, top }) {
  const pos = top ? "top:200px" : "bottom:var(--sb)";
  return `<div class="card t" style="${pos}">${k ? `<div class="k">${fmt(k)}</div>` : ""}<div class="h" data-fit="30" style="max-height:200px">${fmt(h)}</div>${b ? `<div class="b" data-fit="20" style="max-height:180px">${fmt(b)}</div>` : ""}</div>`;
}

export function slide(s, ctx) {
  const has = !!s._media;
  const media = has ? mediaBox(ctx, s, "full") : "";
  const top = !!s.flip;
  const scrimTop = `<div class="scrim" style="top:0;height:300px;background:linear-gradient(rgba(0,0,0,.45),rgba(0,0,0,0))"></div>`;
  switch (s.role) {
    case "cover": {
      const scrim = top
        ? `<div class="scrim" style="top:0;height:820px;background:linear-gradient(rgba(0,0,0,.78),rgba(0,0,0,.35) 70%,rgba(0,0,0,0))"></div>`
        : `${scrimTop}<div class="scrim" style="bottom:0;height:820px;background:linear-gradient(rgba(0,0,0,0),rgba(0,0,0,.4) 30%,rgba(0,0,0,.82))"></div>`;
      const y = top ? 200 : 700;
      return `${media}${has ? scrim : ""}${marks}${brandTop(ctx)}${frameNo(s, ctx)}
<div class="t" style="inset-inline:var(--sx);top:${y}px"><span class="pill">${fmt(s.kicker || ctx.L.swipe)}</span></div>
<div class="t cover-h" data-fit="48" style="inset-inline:var(--sx);top:${y + 70}px;height:320px">${fmt(s.title)}</div>
${s.sub ? `<div class="t cover-s" data-fit="22" style="inset-inline:var(--sx);top:${y + 400}px;height:96px">${fmt(s.sub)}</div>` : ""}`;
    }
    case "stat":
      return `${media}${has ? `<div class="scrim" style="inset:0;background:rgba(0,0,0,.35)"></div>` : ""}${marks}${brandTop(ctx)}${frameNo(s, ctx)}
<div class="t statv" data-fit="120" style="inset-inline:var(--sx);top:${top ? 200 : 250}px;height:300px">${fmt(s.value)}</div>
${card(s, ctx, { k: s.kicker, h: s.label || s.title, b: s.body, top: false })}`;
    case "quote":
      return `${media}${scrimTop}${marks}${brandTop(ctx)}${frameNo(s, ctx)}${card(s, ctx, { k: s.by, h: `“${s.text || s.title}”`, top })}`;
    case "cta":
      return `${media}${has ? `<div class="scrim" style="inset:0;background:rgba(0,0,0,.5)"></div>` : ""}${marks}${frameNo(s, ctx)}
<div class="t cover-h" data-fit="44" style="inset-inline:var(--sx);top:260px;height:420px;font-size:104px">${fmt(s.title)}</div>
${s.action ? `<div class="t" style="inset-inline:var(--sx);top:740px"><span class="pill" style="font-size:34px;padding:18px 26px">${fmt(s.action)} ${ctx.dir === "rtl" ? "←" : "→"}</span></div>` : ""}
${brandSlot(ctx, "sign", "t").replace('class="brand', 'style="inset-inline-start:var(--sx);top:960px;color:#fff;font:800 34px/1 var(--ft)" class="brand')}`;
    case "list":
      return `${media}${scrimTop}${marks}${brandTop(ctx)}${frameNo(s, ctx)}${card(s, ctx, { k: s.kicker, h: s.title, b: (s.items || []).map((x, k) => `${k + 1}. ${x}`).join("\n"), top })}`;
    default:
      return `${media}${scrimTop}${marks}${brandTop(ctx)}${frameNo(s, ctx)}${card(s, ctx, { k: s.kicker || (s._n ? String(s._n).padStart(2, "0") : ""), h: s.title || "", b: s.body || s.caption, top })}`;
  }
}

// Panorama: one wide photograph under every slide (give it with --bg or let the skill generate one),
// and a strip of film perforations along the top edge running through all the cuts.
export function pano(ctx) {
  const holes = "<i></i>".repeat(Math.ceil((ctx.N * 1080) / 60));
  const img = ctx.panoImage ? `<img src="${ctx.panoImage}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">` : `<div style="position:absolute;inset:0;background:linear-gradient(90deg,#1b1b1b,#2b2b2b 50%,#1b1b1b)"></div>`;
  return { under: `${img}<div style="position:absolute;inset:0;background:linear-gradient(rgba(0,0,0,.35),rgba(0,0,0,0) 30%)"></div><div class="strip" style="top:0">${holes}</div>`, over: "" };
}
