// Lightweight hairline figures for the Panel Locator.
//
// A deliberate pivot away from the isometric hl-kit metaphors: these are
// near face-on app-screen mockups (phone / map / card / sheet) built as inline
// SVG, coloured from brand tokens via CSS classes (see panel-locator.html).
// Real UI label text is allowed here — it is what makes each step readable.
//
// Each figure module exports a default draw(root) that appends its SVG content.
// mount() wraps it in an <svg>, runs a two-state before->after loop that pauses
// offscreen (IntersectionObserver) and respects prefers-reduced-motion (it just
// rests in the "after" state), and reveals the "after" state on pointer enter.

const NS = 'http://www.w3.org/2000/svg';
export const VB = { w: 400, h: 300 };

export function E(tag, attrs = {}, kids = []) {
  const n = document.createElementNS(NS, tag);
  for (const k in attrs) if (attrs[k] != null) n.setAttribute(k, attrs[k]);
  for (const c of [].concat(kids)) if (c != null) n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
  return n;
}
export const g = (cls, kids = []) => E('g', cls ? { class: cls } : {}, kids);
export const rr = (x, y, w, h, rad = 0, cls = 'f-ln') => E('rect', { x, y, width: w, height: h, rx: rad, class: cls });
export const ln = (x1, y1, x2, y2, cls = 'f-ln') => E('line', { x1, y1, x2, y2, class: cls });
export const cx = (x, y, r, cls = 'f-ln') => E('circle', { cx: x, cy: y, r, class: cls });
export const path = (d, cls = 'f-ln') => E('path', { d, class: cls });
export const txt = (x, y, s, cls = 'f-lab', anchor = 'start') => E('text', { x, y, class: cls, 'text-anchor': anchor }, [String(s)]);

// A simple map-pin glyph centred at (x, y) with its point at the bottom.
export function pin(x, y, s = 10, cls = 'f-ln') {
  const d = `M${x} ${y + s} C ${x - s * 0.9} ${y + s * 0.1} ${x - s * 0.7} ${y - s} ${x} ${y - s} C ${x + s * 0.7} ${y - s} ${x + s * 0.9} ${y + s * 0.1} ${x} ${y + s} Z`;
  return g('', [path(d, cls), cx(x, y - s * 0.25, s * 0.28, cls)]);
}

// A front-on phone frame; returns the screen rect box for content.
export function phone(x, y, w, h) {
  const node = g('f-phone', [
    rr(x, y, w, h, 26, 'f-ln'),
    rr(x + 6, y + 10, w - 12, h - 20, 15, 'f-ln f-screen'),
    rr(x + w / 2 - 9, y + 4.5, 18, 2.6, 1.3, 'f-mid'),
  ]);
  return { node, sx: x + 6, sy: y + 10, sw: w - 12, sh: h - 20 };
}

export function mount(el, draw, { period = 2800 } = {}) {
  const svg = E('svg', {
    viewBox: `0 0 ${VB.w} ${VB.h}`, class: 'f-svg', 'aria-hidden': 'true',
    preserveAspectRatio: 'xMidYMid meet',
  });
  const root = g('f-root');
  svg.appendChild(root);
  try { draw(root); } catch (err) { /* keep the page alive if one figure fails */ console.error('figure failed', err); }
  el.replaceChildren(svg);

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const set = (v) => root.classList.toggle('is-after', v);
  if (reduce) { set(true); return { destroy() { svg.remove(); } }; }

  let on = false, timer = null;
  const tick = () => { on = !on; set(on); };
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting && !timer) { on = true; set(true); timer = setInterval(tick, period); }
      else if (!e.isIntersecting && timer) { clearInterval(timer); timer = null; on = false; set(false); }
    }
  }, { threshold: 0.3 });
  io.observe(el);
  el.addEventListener('pointerenter', () => { on = true; set(true); });

  return { destroy() { io.disconnect(); if (timer) clearInterval(timer); svg.remove(); } };
}
