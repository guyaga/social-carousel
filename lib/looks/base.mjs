// Shared pieces for every look: text formatting (RTL-safe numbers), the brand slot, safe margins, fonts.
export const W = 1080;
export const H = 1350;
// Instagram 4:5 feed: the "1/6" counter sits top right, tag and sound icons bottom left/right,
// and the profile grid shows only the middle 3:4 (34 px lost on each side). Text and logos stay inside this box.
export const SAFE = { x: 96, top: 120, bottom: 150 };

export const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export const isRtl = (s) => /[\u0590-\u05FF]/.test(String(s || ""));

// Escape, then: *word* -> <em>, numbers/prices -> <span class="n"> (fixed left-to-right run in a face with clear digits),
// "\n" -> line break. Numbers in Hebrew lines must not flip and must not use old-style digits.
export function fmt(s) {
  let h = esc(s);
  h = h.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  h = h.replace(/([₪$€]\s?\d[\d.,]*|\d[\d.,:/]*(?:\s?[%₪$€+x×])?)/g, '<span class="n">$1</span>');
  return h.replace(/\n/g, "<br>");
}

// Split a headline into 2-4 lines of similar length (for poster stacks that fill the width).
export function balanceLines(text, maxLines = 3) {
  const words = String(text).trim().split(/\s+/);
  if (String(text).includes("\n")) return String(text).split("\n");
  if (words.length <= 2) return words.length === 2 && words.join(" ").length > 9 ? words : [words.join(" ")];
  const n = Math.min(maxLines, Math.max(2, Math.round(words.join(" ").length / 9)));
  const target = words.join(" ").length / n;
  const lines = [];
  let cur = "";
  for (const w of words) {
    if (cur && (cur + " " + w).length > target * 1.15 && lines.length < n - 1) { lines.push(cur); cur = w; }
    else cur = cur ? cur + " " + w : w;
  }
  lines.push(cur);
  return lines;
}

export const LABELS = {
  he: { swipe: "החליקו", next: "בעמוד הבא", save: "שמרו לפעם הבאה", follow: "עקבו לעוד", of: "מתוך", source: "מקור", issue: "גיליון" },
  en: { swipe: "Swipe", next: "Next page", save: "Save it for later", follow: "Follow for more", of: "of", source: "Source", issue: "Issue" },
};

// Google Fonts URL for a list like ["Suez One", "Heebo:wght@300;400;700"].
export function fontsHref(list) {
  const fam = list.map((f) => "family=" + encodeURIComponent(f.includes(":") ? f.split(":")[0] : f).replace(/%20/g, "+") + (f.includes(":") ? ":" + f.split(":").slice(1).join(":") : "")).join("&");
  return `https://fonts.googleapis.com/css2?${fam}&display=block`;
}

// The brand slot. variant: "mark" (small, every slide) or "sign" (bigger, CTA slide).
export function brandSlot(ctx, variant = "mark", cls = "") {
  const b = ctx.brand;
  if (!b || (!b.name && !b.logo && !b.handle)) return "";
  const logo = b.logo ? `<img class="brand-logo" src="${b.logo}" alt="">` : "";
  const name = !b.logo && b.name ? `<span class="brand-name" dir="auto">${esc(b.name)}</span>` : "";
  const handle = variant === "sign" && b.handle ? `<span class="brand-handle" dir="ltr">${esc(b.handle)}</span>` : "";
  return `<div class="brand brand-${variant} ${cls}">${logo}${name}${handle}</div>`;
}

// A media box: the picture or the first frame of a clip. The look decides where it sits and its size.
export function mediaBox(ctx, s, cls = "", style = "") {
  const m = s._media;
  const img = m?.src ? `<img src="${m.src}" style="object-position:${m.focus || "50% 50%"}" alt="">` : `<div class="ph"></div>`;
  return `<div class="media ${cls}" data-slide="${s._i}" style="${style}">${img}</div>`;
}

// Base CSS every look gets: reset, slide frame, safe vars, number runs, layers used by the renderer.
export function baseCss(ctx) {
  return `
*{box-sizing:border-box;margin:0;padding:0}
html,body{background:transparent}
body{-webkit-font-smoothing:antialiased;text-rendering:geometricPrecision;font-kerning:normal}
#stage{position:relative;height:${H}px;overflow:hidden}
.slide{position:absolute;top:0;width:${W}px;height:${H}px;overflow:hidden;--sx:${SAFE.x}px;--st:${SAFE.top + 8}px;--sb:${SAFE.bottom + 6}px}
.mode-pano .slide{overflow:visible}
.mode-pano .slide>.bg{display:none}
.mode-pano .slide{background:transparent!important}
.slide>.bg{position:absolute;inset:0}
.n{unicode-bidi:isolate;direction:ltr;font-family:var(--fnum);font-feature-settings:"lnum" 1,"tnum" 1}
.t{position:absolute}
.media{position:absolute;overflow:hidden}
.media img{width:100%;height:100%;object-fit:cover;display:block}
.media .ph{width:100%;height:100%;background:repeating-linear-gradient(135deg,rgba(0,0,0,.06) 0 18px,rgba(0,0,0,.02) 18px 36px)}
.brand{position:absolute;display:flex;align-items:center;gap:14px}
.brand-logo{height:44px;width:auto;display:block}
.brand-sign .brand-logo{height:72px}
.brand-sign{font-size:32px;flex-direction:column;align-items:flex-start;gap:10px}
.brand-name{font-weight:700}
.brand-handle{font-size:.85em;opacity:.8}
.pano-under,.pano-over{position:absolute;inset:0;pointer-events:none}
/* layers the renderer asks for */
.layer-design .bg,.layer-design .media,.layer-design .pano-under,.layer-design .paper{visibility:hidden!important}
.layer-design,.layer-design #stage,.layer-design .slide{background:transparent!important}
.layer-clean .t,.layer-clean .brand,.layer-clean .deco-text{visibility:hidden!important}
`;
}

// Runs in the page: shrink [data-fit] text until it fits its box, stretch [data-fill] lines to the box width.
export const FIT_JS = `
window.__fit = () => {
  for (const el of document.querySelectorAll('[data-fill]')) {
    const box = el.parentElement.clientWidth; const max = parseFloat(el.dataset.fill) || 400;
    el.style.whiteSpace = 'nowrap'; el.style.display = 'inline-block';
    let fs = 100; el.style.fontSize = fs + 'px';
    const w = el.getBoundingClientRect().width || 1;
    fs = Math.min(max, fs * box / w); el.style.fontSize = fs + 'px'; el.style.display = 'block';
  }
  // a stack of filled lines that is too tall: shrink all its lines together
  for (const el of document.querySelectorAll('[data-fit]')) {
    const lines = el.querySelectorAll('[data-fill]');
    if (!lines.length) continue;
    let guard = 60;
    while (guard-- > 0 && el.scrollHeight > el.clientHeight + 1) for (const l of lines) l.style.fontSize = parseFloat(l.style.fontSize) * 0.96 + 'px';
  }
  for (const el of document.querySelectorAll('[data-fit]')) {
    if (el.querySelector('[data-fill]')) continue;
    const min = parseFloat(el.dataset.fit) || 18;
    let fs = parseFloat(getComputedStyle(el).fontSize);
    let guard = 80;
    while (guard-- > 0 && fs > min && (el.scrollHeight > el.clientHeight + Math.max(2, fs * 0.3) || el.scrollWidth > el.clientWidth + 2)) { fs *= 0.96; el.style.fontSize = fs + 'px'; }
  }
};
`;
