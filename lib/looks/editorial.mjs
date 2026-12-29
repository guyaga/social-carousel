// FOLIO - an editorial magazine page. Masthead, hairline rules, big serif headlines, photos cropped with nerve,
// captions, folio numbers, and a square that ends the article on the last slide.
import { fmt, esc, brandSlot, mediaBox } from "./base.mjs";

export const meta = {
  id: "editorial",
  name: "Folio (editorial magazine)",
  idea: "Every slide is a page of a well-made magazine: one big serif line, a photo with a caption, page numbers.",
  fonts: { he: ["Suez One", "Heebo:wght@300;400;600;700", "Fraunces:opsz,wght@9..144,300;9..144,500"], en: ["Fraunces:ital,opsz,wght@0,9..144,300;0,9..144,500;0,9..144,600;1,9..144,400", "Instrument Sans:wght@400;500;600"] },
  faces: {
    he: { display: "'Suez One'", text: "'Heebo'", num: "'Fraunces','Heebo'" },
    en: { display: "'Fraunces'", text: "'Instrument Sans'", num: "'Fraunces'" },
  },
  palette: { paper: "#FAFAF7", ink: "#141414", accent: "#1F3BD1", mute: "#6B6B66" },
  imageStyle: "editorial magazine photograph, natural light, true muted colours, shot on medium format film, calm composition with real texture, no text",
  grade: "editorial",
  flip: true,
};

export function css(ctx) {
  return `
.slide{background:var(--paper);color:var(--ink);font-family:var(--ft)}
.slide>.bg{background:var(--paper)}
.mast{position:absolute;inset-inline:var(--sx);top:var(--st);height:52px;display:flex;justify-content:space-between;align-items:flex-end;font:600 22px/1 var(--ft);letter-spacing:${ctx.lang === "he" ? "0.02em" : "0.16em"};text-transform:uppercase;color:var(--ink)}
.mast .brand{position:static}
.mast .brand-logo{height:34px}
.rule{position:absolute;inset-inline:var(--sx);height:0;border-top:1.5px solid var(--ink)}
.mode-pano .rule.r-top{visibility:hidden}
.kick{font:600 22px/1.2 var(--ft);letter-spacing:${ctx.lang === "he" ? "0.02em" : "0.14em"};text-transform:uppercase;color:var(--accent)}
.hd{font-family:var(--fd);font-weight:${ctx.lang === "he" ? 400 : 500};line-height:${ctx.lang === "he" ? 1.08 : 1.0};letter-spacing:${ctx.lang === "he" ? "0" : "-0.02em"};overflow:hidden;text-wrap:balance}
.dek{font:300 36px/1.4 var(--ft);color:var(--ink);overflow:hidden}
.body{font:400 40px/1.5 var(--ft);overflow:hidden;color:var(--ink)}
.folio{position:absolute;inset-inline:var(--sx);top:1146px;height:42px;display:flex;justify-content:space-between;align-items:center;font:500 22px/1 var(--ft);color:var(--mute);border-top:1px solid #d9d9d2;padding-top:12px}
.folio .n{color:var(--ink)}
.cap{font:400 22px/1.35 var(--ft);color:var(--mute)}
.num{font-family:var(--fnum);font-weight:300;font-style:${ctx.lang === "he" ? "normal" : "italic"};color:var(--accent);line-height:.8}
.qmark{font-family:var(--fnum);font-size:340px;line-height:.7;color:var(--accent)}
.end{display:inline-block;width:22px;height:22px;background:var(--accent);margin-inline-start:12px;vertical-align:middle}
.cta-act{font:600 40px/1.25 var(--ft);border-bottom:3px solid var(--accent);padding-bottom:10px;display:inline-block}
.li{display:flex;gap:28px;padding:26px 0;border-top:1px solid #cfcfc8;font:400 42px/1.3 var(--ft)}
.li .n{font-family:var(--fnum);color:var(--accent);min-width:52px;font-size:40px}
.pano-under .run{position:absolute;bottom:-70px;inset-inline-start:0;white-space:nowrap;font-family:var(--fd);font-size:300px;line-height:1;color:transparent;-webkit-text-stroke:2px rgba(20,20,20,.16)}
`;
}

const page = (s, ctx) => `<span class="n">${String(s._i).padStart(2, "0")}</span>`;
function folio(s, ctx, end = "") {
  const right = s._i === 1 ? `${ctx.L.swipe} ${ctx.dir === "rtl" ? "←" : "→"}` : s._i === ctx.N ? "" : `${ctx.L.next}`;
  return `<div class="folio t"><span><span class="n">${String(s._i).padStart(2, "0")} / ${String(ctx.N).padStart(2, "0")}</span>${end}</span><span>${esc(right)}</span></div>`;
}
function mast(s, ctx) {
  const left = brandSlot(ctx, "mark") || `<span>${esc(ctx.brand?.name || "")}</span>`;
  return `<div class="mast t">${left}<span>${esc(s.kicker || ctx.deck.kicker || "")}</span></div><div class="rule r-top" style="top:178px"></div>`;
}

export function slide(s, ctx) {
  const has = !!s._media;
  const flip = !!s.flip;
  switch (s.role) {
    case "cover":
      if (has) {
        // Photo across the top (or the bottom when flipped to keep text off a face), headline set like a cover line.
        const mY = flip ? 560 : 0, tY = flip ? 150 : 790;
        return `${mediaBox(ctx, s, "", `left:0;top:${mY}px;width:1080px;height:${flip ? 790 : 750}px`)}
<div class="t kick" style="inset-inline:var(--sx);top:${tY}px">${fmt(s.kicker || ctx.brand?.name || "")}</div>
<div class="t hd" data-fit="44" style="inset-inline:var(--sx);top:${tY + 40}px;height:${flip ? 250 : 240}px;font-size:92px">${fmt(s.title)}</div>
${s.sub ? `<div class="t dek" data-fit="22" style="inset-inline:var(--sx);top:${tY + (flip ? 300 : 290)}px;height:${flip ? 100 : 70}px">${fmt(s.sub)}</div>` : ""}
${flip ? "" : folio(s, ctx)}`;
      }
      return `${mast(s, ctx)}
<div class="t hd" data-fit="60" style="inset-inline:var(--sx);top:250px;height:640px;font-size:150px">${fmt(s.title)}</div>
<div class="rule" style="top:925px;inset-inline-end:auto;width:140px;border-top:6px solid var(--accent)"></div>
${s.sub ? `<div class="t dek" data-fit="24" style="inset-inline:var(--sx);top:960px;height:180px;font-size:38px">${fmt(s.sub)}</div>` : ""}
${folio(s, ctx)}`;
    case "quote":
      return `${mast(s, ctx)}
<div class="t qmark deco-text" style="inset-inline-start:var(--sx);top:250px">${ctx.dir === "rtl" ? "”" : "“"}</div>
<div class="t hd" data-fit="40" style="inset-inline:var(--sx);top:470px;height:520px;font-size:84px">${fmt(s.text || s.title)}</div>
${s.by ? `<div class="t kick" style="inset-inline:var(--sx);top:1030px">— ${fmt(s.by)}</div>` : ""}
${folio(s, ctx)}`;
    case "stat":
      return `${mast(s, ctx)}
<div class="t num" data-fit="120" style="inset-inline:var(--sx);top:250px;height:400px;font-size:360px;white-space:nowrap">${fmt(s.value)}</div>
<div class="rule" style="top:690px"></div>
<div class="t hd" data-fit="36" style="inset-inline:var(--sx);top:730px;height:230px;font-size:68px">${fmt(s.label || s.title)}</div>
${s.body ? `<div class="t dek" data-fit="22" style="inset-inline:var(--sx);top:990px;height:150px">${fmt(s.body)}</div>` : ""}
${folio(s, ctx)}`;
    case "list":
      return `${mast(s, ctx)}
<div class="t hd" data-fit="40" style="inset-inline:var(--sx);top:230px;height:220px;font-size:80px">${fmt(s.title)}</div>
<div class="t" data-fit="22" style="inset-inline:var(--sx);top:480px;height:660px;font-size:42px">${(s.items || []).map((it, k) => `<div class="li"><span class="n">${k + 1}</span><span>${fmt(it)}</span></div>`).join("")}</div>
${folio(s, ctx)}`;
    case "image":
      return `${mediaBox(ctx, s, "", "left:0;top:0;width:1080px;height:960px")}
<div class="t hd" data-fit="36" style="inset-inline:var(--sx);top:1000px;height:110px;font-size:58px">${fmt(s.title || "")}</div>
<div class="t cap" data-fit="16" style="inset-inline:var(--sx);top:1112px;height:40px">${fmt(s.caption || s.body || "")}</div>
${folio(s, ctx)}`;
    case "cta":
      return `${mast(s, ctx)}
<div class="t hd" data-fit="48" style="inset-inline:var(--sx);top:250px;height:470px;font-size:120px">${fmt(s.title)}</div>
${s.action ? `<div class="t" style="inset-inline:var(--sx);top:770px"><span class="cta-act">${fmt(s.action)} ${ctx.dir === "rtl" ? "←" : "→"}</span></div>` : ""}
${brandSlot(ctx, "sign", "t").replace('class="brand', 'style="inset-inline-start:var(--sx);top:960px" class="brand')}
${folio(s, ctx, '<span class="end"></span>')}`;
    default: { // point
      if (has) {
        const mY = flip ? 640 : 0, tY = flip ? 140 : 660;
        return `${mediaBox(ctx, s, "", `left:0;top:${mY}px;width:1080px;height:${flip ? 710 : 600}px`)}
<div class="t kick" style="inset-inline:var(--sx);top:${tY}px"><span class="n">${String(s._n || s._i - 1).padStart(2, "0")}</span> · ${fmt(s.kicker || "")}</div>
<div class="t hd" data-fit="36" style="inset-inline:var(--sx);top:${tY + 44}px;height:190px;font-size:70px">${fmt(s.title)}</div>
${s.body ? `<div class="t dek" data-fit="22" style="inset-inline:var(--sx);top:${tY + 250}px;height:${flip ? 220 : 230}px;font-size:32px">${fmt(s.body)}</div>` : ""}
${flip ? "" : folio(s, ctx)}`;
      }
      return `${mast(s, ctx)}
<div class="t num" style="inset-inline-start:var(--sx);top:215px;font-size:280px">${String(s._n || s._i - 1)}</div>
<div class="t hd" data-fit="40" style="inset-inline:var(--sx);top:500px;height:240px;font-size:76px">${fmt(s.title)}</div>
${s.body ? `<div class="t body" data-fit="24" style="inset-inline:var(--sx);top:770px;height:360px">${fmt(s.body)}</div>` : ""}
${folio(s, ctx)}`;
    }
  }
}

// Panorama: one paper, one hairline under the masthead running through every cut,
// and the cover line repeated as a huge outlined word along the bottom edge, cut by the seams.
export function pano(ctx) {
  const word = (ctx.deck.slides[0]?.title || "").replace(/\*/g, "");
  const run = Array.from({ length: Math.ceil(ctx.N / 2) + 1 }, () => esc(word)).join("  ·  ");
  return {
    under: `<div style="position:absolute;inset:0;background:var(--paper)"></div><div class="run">${run}</div>`,
    over: `<div style="position:absolute;left:96px;right:96px;top:178px;border-top:1.5px solid var(--ink)"></div>`,
  };
}
