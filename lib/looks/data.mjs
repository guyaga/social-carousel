// LEDGER - a data / infographic look. Squared paper, numbers that are drawn to scale (bars, a progress rail),
// a source line on every number. Charts are built from the slide's own values, never decoration.
import { fmt, esc, brandSlot, mediaBox } from "./base.mjs";

export const meta = {
  id: "data",
  name: "Ledger (data and infographic)",
  idea: "A page from an analyst's notebook: every claim gets its number, and every number is drawn to scale.",
  fonts: { he: ["Secular One", "Heebo:wght@400;500;700"], en: ["Space Grotesk:wght@400;500;700"] },
  faces: {
    he: { display: "'Secular One'", text: "'Heebo'", num: "'Secular One'" },
    en: { display: "'Space Grotesk'", text: "'Space Grotesk'", num: "'Space Grotesk'" },
  },
  palette: { paper: "#F7F8FA", ink: "#0C1B33", accent: "#2E5BFF", accent2: "#FF6A3D", mute: "#6A7385", grid: "#DDE2EA" },
  imageStyle: "clean studio product photograph on a plain light background, even soft light, precise and technical, top-down or three-quarter view, no text",
  grade: "clean",
  flip: false,
};

export function css(ctx) {
  const he = ctx.lang === "he";
  return `
.slide{color:var(--ink);font-family:var(--ft)}
.slide>.bg,.pano-under .paper{background-color:var(--paper);background-image:linear-gradient(var(--grid) 1px,transparent 1px),linear-gradient(90deg,var(--grid) 1px,transparent 1px);background-size:54px 54px;background-position:-1px -1px}
.top{position:absolute;inset-inline:var(--sx);top:var(--st);display:flex;justify-content:space-between;align-items:center;font:500 24px/1 var(--ft);color:var(--mute)}
.top .brand{position:static;color:var(--ink);font:700 24px/1 var(--fd)}
.chip{display:inline-flex;align-items:center;gap:10px;background:var(--ink);color:var(--paper);padding:10px 16px;font:700 22px/1 var(--ft);border-radius:4px}
.hd{font-family:var(--fd);font-weight:${he ? 400 : 700};line-height:${he ? 1.1 : 1.02};letter-spacing:${he ? "0" : "-0.025em"};overflow:hidden;text-wrap:balance}
.body{font:400 36px/1.45 var(--ft);color:#2B3A52;overflow:hidden}
.val{font-family:var(--fnum);font-weight:${he ? 400 : 700};line-height:.9;color:var(--accent);white-space:nowrap;letter-spacing:-0.02em}
.src{font:400 21px/1.3 var(--ft);color:var(--mute)}
.bars .row{display:grid;grid-template-columns:230px 1fr 120px;gap:18px;align-items:center;margin:18px 0;font:500 26px/1.2 var(--ft)}
.bars .track{height:46px;background:rgba(12,27,51,.07);position:relative}
.bars .fill{position:absolute;inset-block:0;inset-inline-start:0;background:var(--ink)}
.bars .row.hi .fill{background:var(--accent)}
.bars .v{font:700 30px/1 var(--fnum);text-align:end}
.rail{position:absolute;inset-inline:var(--sx);top:1170px;height:8px;background:rgba(12,27,51,.1)}
.rail i{position:absolute;inset-block:0;inset-inline-start:0;background:var(--accent)}
.mode-pano .rail{display:none}
.li{display:flex;gap:22px;align-items:baseline;padding:18px 0;border-bottom:2px dashed var(--grid);font:500 34px/1.3 var(--ft)}
.li .n{font:700 34px/1 var(--fnum);color:var(--accent);min-width:54px}
.frame{border:3px solid var(--ink);background:#fff}
.pano-under svg{position:absolute;inset:0}
`;
}

const top = (s, ctx) => `<div class="top t">${brandSlot(ctx, "mark") || `<span>${esc(ctx.brand?.name || "")}</span>`}<span class="n">${String(s._i).padStart(2, "0")}/${String(ctx.N).padStart(2, "0")}</span></div>`;
const rail = (s, ctx) => `<div class="rail deco-text"><i style="width:${Math.round((s._i / ctx.N) * 100)}%"></i></div>`;
const num = (v) => parseFloat(String(v).replace(/[^\d.\-]/g, "")) || 0;

function bars(list, unit = "") {
  const max = Math.max(...list.map((b) => num(b.value)), 1);
  return `<div class="bars">${list.map((b, k) => `<div class="row${b.hi || k === list.length - 1 ? " hi" : ""}"><span>${fmt(b.label)}</span><div class="track"><div class="fill" style="width:${Math.max(2, (num(b.value) / max) * 100).toFixed(1)}%"></div></div><span class="v n">${esc(b.value)}${esc(unit)}</span></div>`).join("")}</div>`;
}

export function slide(s, ctx) {
  const has = !!s._media;
  switch (s.role) {
    case "cover": {
      const demo = s.bars || [{ label: "", value: 2 }, { label: "", value: 3 }, { label: "", value: 5 }, { label: "", value: 8 }];
      const max = Math.max(...demo.map((b) => num(b.value)), 1);
      const chart = has
        ? mediaBox(ctx, s, "frame", "inset-inline:var(--sx);top:700px;height:440px")
        : `<svg class="deco-text" style="position:absolute;inset-inline:var(--sx);top:760px" width="888" height="380" viewBox="0 0 888 380">${demo.map((b, k) => { const h = (num(b.value) / max) * 340; const w = 888 / demo.length - 30; const x = ctx.dir === "rtl" ? 888 - (k + 1) * (w + 30) + 30 : k * (w + 30); return `<rect x="${x}" y="${380 - h}" width="${w}" height="${h}" fill="${k === demo.length - 1 ? "var(--accent)" : "var(--ink)"}"/>`; }).join("")}</svg>`;
      return `${top(s, ctx)}
<div class="t" style="inset-inline:var(--sx);top:200px"><span class="chip">${fmt(s.kicker || ctx.L.swipe)}</span></div>
<div class="t hd" data-fit="44" style="inset-inline:var(--sx);top:270px;height:330px;font-size:96px">${fmt(s.title)}</div>
${s.sub ? `<div class="t body" data-fit="22" style="inset-inline:var(--sx);top:610px;height:80px">${fmt(s.sub)}</div>` : ""}${chart}${rail(s, ctx)}`;
    }
    case "stat":
      return `${top(s, ctx)}
<div class="t val" data-fit="100" style="inset-inline:var(--sx);top:190px;height:420px;font-size:420px">${fmt(s.value)}</div>
<div class="t hd" data-fit="32" style="inset-inline:var(--sx);top:620px;height:200px;font-size:72px">${fmt(s.label || s.title)}</div>
${s.bars ? `<div class="t" style="inset-inline:var(--sx);top:840px;height:280px">${bars(s.bars, s.unit)}</div>` : s.body ? `<div class="t body" data-fit="22" style="inset-inline:var(--sx);top:850px;height:250px">${fmt(s.body)}</div>` : ""}
${s.source ? `<div class="t src" style="inset-inline:var(--sx);top:1110px">${esc(ctx.L.source)}: ${fmt(s.source)}</div>` : ""}${rail(s, ctx)}`;
    case "list":
      return `${top(s, ctx)}<div class="t hd" data-fit="34" style="inset-inline:var(--sx);top:200px;height:200px;font-size:72px">${fmt(s.title)}</div>
${s.bars ? `<div class="t" style="inset-inline:var(--sx);top:440px;height:640px">${bars(s.bars, s.unit)}</div>` : `<div class="t" data-fit="22" style="inset-inline:var(--sx);top:430px;height:700px;font-size:34px">${(s.items || []).map((it, k) => `<div class="li"><span class="n">${String(k + 1).padStart(2, "0")}</span><span>${fmt(it)}</span></div>`).join("")}</div>`}${rail(s, ctx)}`;
    case "quote":
      return `${top(s, ctx)}<div class="t val deco-text" style="inset-inline-start:var(--sx);top:180px;font-size:300px">${ctx.dir === "rtl" ? "”" : "“"}</div>
<div class="t hd" data-fit="36" style="inset-inline:var(--sx);top:440px;height:500px;font-size:76px">${fmt(s.text || s.title)}</div>
${s.by ? `<div class="t src" style="inset-inline:var(--sx);top:980px;font-size:26px">— ${fmt(s.by)}</div>` : ""}${rail(s, ctx)}`;
    case "cta":
      return `${top(s, ctx)}<div class="t hd" data-fit="44" style="inset-inline:var(--sx);top:220px;height:420px;font-size:104px">${fmt(s.title)}</div>
${s.action ? `<div class="t" style="inset-inline:var(--sx);top:700px"><span class="chip" style="font-size:32px;padding:18px 24px;background:var(--accent)">${fmt(s.action)} ${ctx.dir === "rtl" ? "←" : "→"}</span></div>` : ""}
${brandSlot(ctx, "sign", "t").replace('class="brand', 'style="inset-inline-start:var(--sx);top:900px;font:700 34px/1 var(--fd)" class="brand')}${rail(s, ctx)}`;
    case "image":
      return `${top(s, ctx)}${mediaBox(ctx, s, "frame", "inset-inline:var(--sx);top:200px;height:760px")}
<div class="t hd" data-fit="30" style="inset-inline:var(--sx);top:990px;height:110px;font-size:52px">${fmt(s.title || "")}</div>
${s.caption ? `<div class="t src" style="inset-inline:var(--sx);top:1105px">${fmt(s.caption)}</div>` : ""}${rail(s, ctx)}`;
    default:
      return `${top(s, ctx)}
<div class="t" style="inset-inline:var(--sx);top:200px"><span class="chip"><span class="n">${String(s._n || s._i - 1).padStart(2, "0")}</span>${s.kicker ? ` · ${fmt(s.kicker)}` : ""}</span></div>
${has ? mediaBox(ctx, s, "frame", "inset-inline:var(--sx);top:280px;height:420px") : ""}
<div class="t hd" data-fit="34" style="inset-inline:var(--sx);top:${has ? 730 : 290}px;height:${has ? 160 : 300}px;font-size:${has ? 60 : 84}px">${fmt(s.title)}</div>
${s.body ? `<div class="t body" data-fit="22" style="inset-inline:var(--sx);top:${has ? 900 : 620}px;height:${has ? 220 : 380}px">${fmt(s.body)}</div>` : ""}${rail(s, ctx)}`;
  }
}

// Panorama: one sheet of squared paper and one line chart that runs through every slide along the bottom,
// with a marked point on every cut. Values come from deck.panorama.values or rise gently.
export function pano(ctx) {
  const CW = ctx.N * 1080;
  const vals = ctx.deck.panorama?.values || Array.from({ length: ctx.N + 1 }, (_, i) => 3 + i * 2 + (i % 2 ? 1.5 : 0));
  const max = Math.max(...vals), min = Math.min(...vals);
  const y = (v) => 1290 - ((v - min) / (max - min || 1)) * 150;
  // slides always run left to right on Instagram, also in Hebrew, so the line does too
  const pts = vals.map((v, i) => [(i * CW) / (vals.length - 1), y(v)]);
  const d = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" ");
  const dots = pts.slice(1, -1).map((p) => `<circle cx="${p[0]}" cy="${p[1]}" r="14" fill="var(--paper)" stroke="var(--accent)" stroke-width="6"/>`).join("");
  return { under: `<div class="paper" style="position:absolute;inset:0"></div><svg width="${CW}" height="1350" viewBox="0 0 ${CW} 1350"><path d="${d} L${pts.at(-1)[0]} 1350 L${pts[0][0]} 1350 Z" fill="var(--accent)" opacity=".08"/><path d="${d}" fill="none" stroke="var(--accent)" stroke-width="7" stroke-linejoin="round"/>${dots}</svg>`, over: "" };
}
