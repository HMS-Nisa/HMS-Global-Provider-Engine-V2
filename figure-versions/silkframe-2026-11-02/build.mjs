// Panel Locator step figures — Silkframe line-iso contract, drawn hairline.
// node build.mjs  → writes one SVG per step next to this file.
// Each SVG: li-{slug} root, @scope style, --illos-* bridged tokens, one cycle,
// seamed keyframes. v7 (2026-11-11): solid finish. Top faces are paper, sides
// take a face tone, floating layers cast one soft tonal shadow, pins are the
// same teardrop as the hero phone, taps show a ripple. Still ground + ink + one
// accent, two stroke weights, no labels.
// v8 (2026-11-11): hover-only. Nothing plays on its own. Every figure sits
// paused on its REST frame (the finished picture, just before the story resets)
// and runs only while the host sets --illos-play:running. `rest` and `hold` (in
// % of the cycle, per figure below) say where that frame is and from where the
// picture is already identical to it; iso.js reads them to settle back.
// Motion lives HERE. Do not patch easing into the inlined SVGs: run
//   node build.mjs && node inline.mjs
// (fit.json comes from `node measure-fit.cjs` after geometry or travel changes).
import { writeFileSync, readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = dirname(fileURLToPath(import.meta.url));
const W = 480, H = 320;
const C = 0.8660254, S = 0.5, K = 0.5523;
const r1 = (n) => Math.round(n * 10) / 10;
const r3 = (n) => Math.round(n * 1000) / 1000;
// ---- motion vocabulary: one clock, five curves ------------------------------
// The Silkframe house ease (.77,0,.175,1) sat still for 13-18 frames before a
// move showed, then lurched. These start moving on frame one and settle long.
const CY = 6;                                  // every figure shares one 6s cycle
const MOVE = 'cubic-bezier(.3,.1,.2,1)';       // lift / settle / slide
const DRAW = 'cubic-bezier(.4,0,.2,1)';        // route draw, scan sweep
const POP = 'cubic-bezier(.23,1,.32,1)';       // materialise, hop up
const SPRING = 'cubic-bezier(.34,1.45,.64,1)'; // press release, tick: small overshoot
const TAP = 'cubic-bezier(.4,0,.6,1)';         // the short push of a press
const RING = 'cubic-bezier(.2,.7,.3,1)';       // ripple spread
const HOVER = 'cubic-bezier(.22,1,.36,1)';     // the site's ease-out, for pointer response
const PRESS = 3;                               // press travel in units (was 1.5: read as a wobble)
// Rest frames. Each story builds to a finished picture, holds it, then resets.
// A figure rests on the last held frame (`rest`, % of the cycle), so hovering
// starts the reset on frame one and the story follows. From `hold` to `rest`
// nothing moves: every frame in that stretch is the rest picture.
const REST = 80;

// ---- iso projection ---------------------------------------------------------
// The projection is affine, so plane curves project exactly by projecting their
// Bézier control points.
function iso(ox, oy) {
  const P = (x, y, z = 0) => [r1(ox + (x - y) * C), r1(oy + (x + y) * S - z)];
  const pt = (p) => p.join(' ');
  const d = (pts, close = true) => 'M' + pts.map(pt).join('L') + (close ? 'Z' : '');
  // rounded rectangle lying flat at height z
  const rr = (x, y, z, w, dp, r) => {
    const q = (a, b) => pt(P(a, b, z)), k = r * K;
    return `M${q(x + r, y)}L${q(x + w - r, y)}C${q(x + w - r + k, y)} ${q(x + w, y + r - k)} ${q(x + w, y + r)}` +
      `L${q(x + w, y + dp - r)}C${q(x + w, y + dp - r + k)} ${q(x + w - r + k, y + dp)} ${q(x + w - r, y + dp)}` +
      `L${q(x + r, y + dp)}C${q(x + r - k, y + dp)} ${q(x, y + dp - r + k)} ${q(x, y + dp - r)}` +
      `L${q(x, y + r)}C${q(x, y + r - k)} ${q(x + r - k, y)} ${q(x + r, y)}Z`;
  };
  const flat = (x, y, z, w, dp, r, cls) => `<path class="${cls}" d="${rr(x, y, z, w, dp, r)}"/>`;
  // rounded slab: base outline, side band, silhouette verticals, top face
  const silhouette = (x, y, w, dp, r) => [[x + r - r * 0.7071, y + dp - r + r * 0.7071], [x + w - r + r * 0.7071, y + r - r * 0.7071]];
  const slab = ({ x, y, z = 0, w, dp, h, r = 8, t = false, cls = '' }) => {
    const [L, R] = silhouette(x, y, w, dp, r);
    const edge = t ? 'ta' : 'e', face = t ? 'tf' : 'f';
    let g = '';
    if (h > 0) {
      g += `<path class="${t ? 'tband' : 'band'} ${edge}" d="${rr(x, y, z, w, dp, r)}"/>`;
      g += `<path class="${t ? 'tband' : 'band'}" d="${d([P(...L, z), P(...L, z + h), P(...R, z + h), P(...R, z)])}"/>`;
      g += `<path class="${edge}" d="${d([P(...L, z), P(...L, z + h)], false)}${d([P(...R, z), P(...R, z + h)], false)}"/>`;
    }
    g += flat(x, y, z + h, w, dp, r, face);
    return cls ? `<g class="${cls}">${g}</g>` : g;
  };
  // dashed drop lines from a hovering slab down to height z0. Each line gets its
  // own groups so a scaleY stretch (loop: .drop, hover: .hvd) anchors at that
  // line's own foot; a shared group would lift the higher foot off the surface.
  const dropLine = (x, y, z0, z1, cls = 'drop') =>
    `<g class="hvd"><g class="${cls}"><path class="d" d="${d([P(x, y, z0), P(x, y, z1)], false)}"/></g></g>`;
  const drops = (x, y, w, dp, r, z0, z1, cls = 'drop') => {
    const [L, R] = silhouette(x, y, w, dp, r);
    return dropLine(...L, z0, z1, cls) + dropLine(...R, z0, z1, cls);
  };
  const line = (pts, cls) => `<path class="${cls}" d="${d(pts.map((p) => P(...p)), false)}"/>`;
  const disc = (x, y, z, r, cls) => {
    const [cx, cy] = P(x, y, z);
    return `<ellipse class="${cls}" cx="${cx}" cy="${cy}" rx="${r1(r * 1.2247)}" ry="${r1(r * 0.7071)}"/>`;
  };
  // a teardrop map pin standing on the ground, facing the viewer: the same
  // mark as the pins on the hero phone. foot() is its contact shadow; callers
  // place it outside any group that hops so it stays on the ground.
  const pin = (x, y, z, cls = '', t = false, hgt = 16) => {
    const [bx, by] = P(x, y, z), r = 4.4, cy = r1(by - hgt), m = r1(by - hgt * 0.42);
    const dd = `M${bx} ${by}C${r1(bx - r * 0.55)} ${m} ${r1(bx - r)} ${r1(cy + r * 0.75)} ${r1(bx - r)} ${cy}` +
      `A${r} ${r} 0 1 1 ${r1(bx + r)} ${cy}C${r1(bx + r)} ${r1(cy + r * 0.75)} ${r1(bx + r * 0.55)} ${m} ${bx} ${by}Z`;
    return `<g class="pf ${cls}"><path class="${t ? 'thead' : 'head'}" d="${dd}"/><circle class="${t ? 'tpd' : 'pd'}" cx="${bx}" cy="${cy}" r="1.5"/></g>`;
  };
  const foot = (x, y, z) => { const [bx, by] = P(x, y, z); return `<ellipse class="sh" cx="${bx}" cy="${by}" rx="3.8" ry="2.2"/>`; };
  // a tap ripple lying on the surface; rests hidden
  const rip = (x, y, z, r, cls) => `<g class="rip fb gone ${cls}">${disc(x, y, z, r, 'rp')}</g>`;
  // a confirmation badge: disc on the surface, tick drawn facing the viewer so it reads as a tick
  const tick = (x, y, z, r, cls) => {
    const [cx, cy] = P(x, y, z), s = r * 0.62;
    return `<g class="${cls} fb">${disc(x, y, z, r, 'tdot')}<path class="ck" d="M${r1(cx - s * 0.85)} ${r1(cy + s * 0.05)}L${r1(cx - s * 0.2)} ${r1(cy + s * 0.55)}L${r1(cx + s * 0.9)} ${r1(cy - s * 0.5)}"/></g>`;
  };
  // the soft tonal shadow a floating layer casts on the surface below it
  const shadow = (c, z, cls = 'shade') => `<g class="hvs"><g class="${cls}">${flat(c.x, c.y, z, c.w, c.dp, c.r, 'sh')}</g></g>`;
  return { P, d, rr, flat, slab, drops, line, disc, pin, foot, rip, tick, shadow };
}
// the shared map tile for steps 2, 3 and 7: one size, one faint street grid
const MAP = 150;
function mapTile(I) {
  let g = I.slab({ x: 0, y: 0, w: MAP, dp: MAP, h: 5, r: 10 });
  for (const v of [50, 100]) g += I.line([[v, 6, 5], [v, MAP - 6, 5]], 'm') + I.line([[6, v, 5], [MAP - 6, v, 5]], 'm');
  return g;
}

// ---- stroke font (4×6 grid, single-line glyphs) ----------------------------
const GLYPH = {
  A: 'M0 6L0 2L2 0L4 2L4 6M0 4L4 4', B: 'M0 0L0 6L3 6L4 5L4 4L3 3L0 3M0 0L3 0L4 1L4 2L3 3', C: 'M4 1L3 0L1 0L0 1L0 5L1 6L3 6L4 5',
  D: 'M0 0L0 6L2.5 6L4 4.5L4 1.5L2.5 0Z', E: 'M4 0L0 0L0 6L4 6M0 3L3 3', F: 'M4 0L0 0L0 6M0 3L3 3',
  G: 'M4 1L3 0L1 0L0 1L0 5L1 6L3 6L4 5L4 3L2.5 3', I: 'M1 0L3 0M2 0L2 6M1 6L3 6',
  K: 'M0 0L0 6M4 0L0 3.5M1.4 2.6L4 6', L: 'M0 0L0 6L4 6', M: 'M0 6L0 0L2 3L4 0L4 6',
  N: 'M0 6L0 0L4 6L4 0', O: 'M1 0L3 0L4 1L4 5L3 6L1 6L0 5L0 1Z', P: 'M0 6L0 0L3 0L4 1L4 2L3 3L0 3',
  R: 'M0 6L0 0L3 0L4 1L4 2L3 3L0 3M2 3L4 6', S: 'M4 1L3 0L1 0L0 1L0 2L1 3L3 3L4 4L4 5L3 6L1 6L0 5',
  T: 'M0 0L4 0M2 0L2 6', U: 'M0 0L0 5L1 6L3 6L4 5L4 0', V: 'M0 0L2 6L4 0', W: 'M0 0L1 6L2 3L3 6L4 0',
  0: 'M1 0L3 0L4 1L4 5L3 6L1 6L0 5L0 1Z', 4: 'M3 6L3 0L0 4L4 4', '.': 'M2 5L2 6', '-': 'M1 3L3 3', ' ': '',
};
const ADV = 4, TRACK = 2.6; // wide tracking
function glyphRuns(str, map) {
  let out = '', pen = 0;
  for (const ch of str) {
    const g = GLYPH[ch];
    if (g === undefined) throw new Error(`no glyph for "${ch}"`);
    out += g.replace(/([ML])([\d.]+) ([\d.]+)/g, (_, c, gx, gy) => {
      const [x, y] = map(pen + Number(gx), Number(gy));
      return `${c}${r1(x)} ${r1(y)}`;
    });
    pen += ADV + TRACK;
  }
  return out;
}
// letters lying on an iso face, reading along +x
const isoText = (I, str, x, y, z, size) =>
  glyphRuns(str, (gx, gy) => I.P(x + gx * size / 6, y + gy * size / 6, z));
function isoLetters(I, str, x, y, z, size, clsFor) {
  let pen = 0, out = '';
  [...str].forEach((ch, i) => {
    out += `<path class="${clsFor(i)}" d="${isoText(I, ch, x + pen, y, z, size)}"/>`;
    pen += (ADV + TRACK) * size / 6;
  });
  return out;
}

// ---- keyframes --------------------------------------------------------------
// kf(name, [[pct, decl, ease?], …]) — first and last stops must match.
function kf(cls, name, stops) {
  const body = stops.map(([p, decl, ease]) =>
    `${p}%{${decl}${ease ? `;animation-timing-function:${ease}` : ''}}`).join('');
  return `@keyframes ${cls}_${name}{${body}}`;
}
const tr = (x, y) => `transform:translate(${x}px,${y}px)`;

// ---- shell ------------------------------------------------------------------
// fit.json (written by measure-fit.cjs, a browser measuring pass) gives each
// figure's content box over its whole loop and its hover state; the figure is
// scaled and centred to fill the card. Strokes are non-scaling, so line weights
// stay the same. NOFIT=1 builds unfitted figures for that measuring pass.
const FIT = !process.env.NOFIT && existsSync(join(OUT, 'fit.json')) ? JSON.parse(readFileSync(join(OUT, 'fit.json'), 'utf8')) : {};
function fitted(slug, body, h) {
  const f = FIT[slug];
  if (!f) return body;
  return `<g transform="translate(${W / 2} ${h / 2}) scale(${f.scale}) translate(${-f.cx} ${-f.cy})">${body}</g>`;
}
function shell({ slug, title, desc, cycle, rest, hold, css, body, h = H }) {
  const cls = `li-${slug}`;
  body = fitted(slug, body, h);
  const id = createHash('sha256').update(`hms-panel-locator/${slug}`).digest('hex').slice(0, 12);
  const style = `@scope (svg.${cls}){` +
    `:scope{--_ground:#F5EFE4;--_paper:#FDFBF7;--_ink:#24343A;--_accent:#127289;--_d:0}` +
    `@media (prefers-color-scheme: dark){:scope{--_ground:#0F2A33;--_paper:#11303A;--_ink:#E8E6E1;--_accent:#3FC1D4;--_d:1}}` +
    `:scope{--g:var(--illos-ground,var(--_ground));--p:var(--illos-paper,var(--_paper));--k:var(--illos-ink,var(--_ink));--a:var(--illos-accent,var(--_accent));--d:var(--illos-d,var(--_d));--fit:${FIT[slug] ? FIT[slug].scale : 1};` +
    `--h:var(--illos-hover,0);--edge:color-mix(in srgb,var(--k) calc(52% + var(--h) * 18%),var(--g));--mute:color-mix(in srgb,var(--k) 20%,var(--p));` +
    // every tint is a mix of ground, paper, ink and the one accent
    `--side:color-mix(in srgb,var(--k) 7%,var(--g));--ta:color-mix(in srgb,var(--a) 14%,var(--p));--tside:color-mix(in srgb,var(--a) 30%,var(--g))}` +
    // two weights: .9 hairline for structure, 1.6 for the live part
    `*{stroke-linecap:round;stroke-linejoin:round;vector-effect:non-scaling-stroke}` +
    `.f{fill:var(--p)}.band{fill:var(--side)}.tf{fill:var(--ta)}.tband{fill:var(--tside)}` +
    `.f,.e,.head,.d{stroke:var(--edge);stroke-width:.9}.ta{stroke:var(--a);stroke-width:.9}.m{stroke:var(--mute);stroke-width:.9}` +
    `.tf,.a2,.rp{stroke:var(--a);stroke-width:1.6}.ink{stroke:var(--k);stroke-width:.9}` +
    `.e,.ta,.m,.d,.a2,.ink,.rp{fill:none}.d{stroke-dasharray:2 3}` +
    // a slab's side is its base outline plus the band between the silhouette lines, both toned
    `.band.e{fill:var(--side)}.tband.ta{fill:var(--tside)}` +
    // depth: one soft tonal shape in ink, never a hard copy
    `.sh{fill:color-mix(in srgb,var(--k) 10%,transparent);stroke:none}` +
    // a drawing line measures its dashes in user units, so it opts out of
    // non-scaling and divides its width by the fit to keep the same weight
    `.way{stroke-dasharray:100 100;vector-effect:none}.way.a2{stroke-width:calc(1.6px / var(--fit))}.way.ta{stroke-width:calc(.9px / var(--fit))}` +
    `.head{fill:var(--p)}.pd{fill:var(--edge)}.thead{fill:var(--a);stroke:var(--a);stroke-width:.9}.tpd{fill:var(--p)}.dot{fill:var(--k)}.tdot{fill:var(--a)}` +
    `.ck{fill:none;stroke:var(--p);stroke-width:1.6}` +
    `.fb{transform-box:fill-box;transform-origin:50% 50%}.drop,.hvd,.pf{transform-box:fill-box;transform-origin:50% 100%}` +
    // hover: --illos-hover (0|1) from the host lifts the key layer, stretches
    // its drops and lightens its shadow. Responds at once, settles long.
    `.hv,.hvd{transition:transform .45s ${HOVER}}.hvB{transition-delay:.06s}` +
    `.hvs{opacity:calc(1 - var(--h) * .4);transition:opacity .45s ${HOVER}}` +
    `.f,.e,.head,.d,.band{transition:stroke .26s cubic-bezier(.5,0,.1,1)}` +
    // transient marks rest hidden, so a reduced-motion still shows only the picture
    `.gone{opacity:0}` +
    `@keyframes ${cls}_clock{0%{opacity:0}100%{opacity:0}}.clock{animation:${cls}_clock ${cycle}s linear}` +
    css +
    // hover-only: paused unless the host says otherwise, and parked on the rest
    // frame by a negative delay, so the still needs no script to be right
    `:scope *{animation-iteration-count:infinite!important;animation-fill-mode:both!important;animation-delay:${r3(-rest / 100 * cycle)}s!important;animation-play-state:var(--illos-play,paused)!important}` +
    `@media (prefers-reduced-motion: reduce){*{animation:none!important}}` +
    `@media (prefers-reduced-motion: reduce){.hv,.hvd{transform:none!important;transition:none!important}}` +
    `}`;
  return `<svg class="${cls}" xmlns="http://www.w3.org/2000/svg" width="${W}" height="${h}" viewBox="0 0 ${W} ${h}" fill="none" role="img" aria-labelledby="${cls}-t" aria-describedby="${cls}-d" data-illos="hms-panel-locator/${slug}" data-illos-id="${id}" data-cycle="${cycle}" data-rest="${rest}" data-hold="${hold}">` +
    `<!-- HealthMetrics Panel Locator figure "${title}" (hms-panel-locator/${slug}), ID ${id}. Silkframe line-iso, solid finish, plays on hover (v8). -->` +
    `<title id="${cls}-t">${title}</title><desc id="${cls}-d">${desc}</desc>` +
    `<style>${style}</style>` +
    `<rect class="clock" width="1" height="1" opacity="0"/>` + body + `</svg>`;
}
// hover offsets: lift per layer (units) and drop stretch factor
const hover = (lifts, drop) => Object.entries(lifts).map(([k, dy]) => `.hv${k}{transform:translateY(calc(var(--h) * ${dy}px))}`).join('') +
  (drop ? `.hvd{transform:scaleY(calc(1 + var(--h) * ${(drop - 1).toFixed(3)}))}` : '');
const anim = (cls, map) => Object.entries(map).map(([sel, name]) => `${sel}{animation:${cls}_${name} ${CY}s linear}`).join('');

// ---- the shared moves -------------------------------------------------------
// lift: rest → raised → rest. For a layer whose still is its resting place.
const lift = (cls, name, dy, up, top, down, back) =>
  kf(cls, name, [[0, tr(0, 0)], [up, tr(0, 0), MOVE], [top, tr(0, dy)], [down, tr(0, dy), MOVE], [back, tr(0, 0)], [100, tr(0, 0)]]);
// rise: a floating card starts low, travels `from` units up to where the still
// draws it, holds, and goes back down. fade=true also brings it in from nothing.
const rise = (cls, name, from, up, top, down, back, fade = false) => {
  const lo = tr(0, from) + (fade ? ';opacity:0' : ''), hi = tr(0, 0) + (fade ? ';opacity:1' : '');
  return kf(cls, name, [[0, lo], [up, lo, MOVE], [top, hi], [down, hi, MOVE], [back, lo], [100, lo]]);
};
// the card's drop lines stretch with it (s = their length at the low point / full length)
const stretch = (cls, name, s, up, top, down, back, fade = false) => {
  const lo = `transform:scaleY(${s})` + (fade ? ';opacity:0' : ''), hi = 'transform:scaleY(1)' + (fade ? ';opacity:1' : '');
  return kf(cls, name, [[0, lo], [up, lo, MOVE], [top, hi], [down, hi, MOVE], [back, lo], [100, lo]]);
};
// its shadow is tight and dark when the card is low, lighter when it is high
const shade = (cls, name, lo, hi, up, top, down, back) =>
  kf(cls, name, [[0, `opacity:${lo}`], [up, `opacity:${lo}`, MOVE], [top, `opacity:${hi}`], [down, `opacity:${hi}`, MOVE], [back, `opacity:${lo}`], [100, `opacity:${lo}`]]);
// press: a short push down, then a release with a small overshoot
const press = (cls, name, at) =>
  kf(cls, name, [[0, tr(0, 0)], [at, tr(0, 0), TAP], [at + 3, tr(0, PRESS), SPRING], [at + 11, tr(0, 0)], [100, tr(0, 0)]]);
// ripple: the tap itself, a ring that spreads over the surface and fades
const ripple = (cls, name, at, len = 14, peak = 0.6) =>
  kf(cls, name, [[0, 'opacity:0;transform:scale(.35)'], [at - 1, 'opacity:0;transform:scale(.35)'], [at, `opacity:${peak};transform:scale(.35)`, RING],
    [at + len, 'opacity:0;transform:scale(1.5)'], [100, 'opacity:0;transform:scale(.35)']]);
// hop: a pin jumps and lands
const hop = (cls, name, dy, at) =>
  kf(cls, name, [[0, tr(0, 0)], [at, tr(0, 0), POP], [at + 6, tr(0, dy), 'cubic-bezier(.5,0,.3,1)'], [at + 14, tr(0, 0)], [100, tr(0, 0)]]);
// badge: a tick pops in with a small overshoot, holds, leaves quietly.
// rest=true keeps it in the still (the animation hides it at the loop seam).
const badge = (cls, name, at, out) =>
  kf(cls, name, [[0, 'opacity:0;transform:scale(.4)'], [at, 'opacity:0;transform:scale(.4)', SPRING], [at + 7, 'opacity:1;transform:scale(1)'],
    [out, 'opacity:1;transform:scale(1)', MOVE], [out + 5, 'opacity:0;transform:scale(.4)'], [100, 'opacity:0;transform:scale(.4)']]);
// a line that undraws out of sight at the top of the loop, then draws itself
const draw = (cls, name, from, to) =>
  kf(cls, name, [[0, 'stroke-dashoffset:0;opacity:1', MOVE], [3, 'stroke-dashoffset:0;opacity:0'], [4, 'stroke-dashoffset:100;opacity:0'], [5, 'stroke-dashoffset:100;opacity:1'],
    [from, 'stroke-dashoffset:100;opacity:1', DRAW], [to, 'stroke-dashoffset:0;opacity:1'], [100, 'stroke-dashoffset:0;opacity:1']]);

// ---- figures ----------------------------------------------------------------
const figs = [];

// 1 · home — the Find panel tile is tapped, the map rises out of the phone
{
  const cls = 'li-home', I = iso(268, 128);
  let body = I.slab({ x: 0, y: 0, w: 70, dp: 136, h: 5, r: 10 });
  body += I.flat(5, 6, 5, 60, 124, 7, 'm');
  for (const [x, y] of [[38, 40], [10, 68], [38, 68]]) body += I.flat(x, y, 5, 22, 22, 4, 'e');
  body += `<g class="tile">${I.flat(10, 40, 5, 22, 22, 4, 'tf')}</g>` + I.rip(21, 51, 5, 10, 'r0');
  const mz = 46, low = 30, card = { x: 4, y: 26, w: 52, dp: 52, r: 7 };
  body += I.shadow(card, 5);
  body += I.drops(card.x, card.y, card.w, card.dp, card.r, 5, mz);
  body += `<g class="hv hvA"><g class="map">${I.slab({ ...card, z: mz, h: 3 })}` +
    I.line([[30, 30, mz + 3], [30, 74, mz + 3]], 'm') + I.line([[8, 52, mz + 3], [52, 52, mz + 3]], 'm') +
    `<g class="pop">${I.pin(36, 44, mz + 3, '', true, 12)}</g></g></g>`;
  const css = press(cls, 'press', 5) + ripple(cls, 'r0', 7) +
    rise(cls, 'map', low, 12, 34, 80, 94, true) + stretch(cls, 'drop', r1((mz - 5 - low) / (mz - 5)), 12, 34, 80, 94, true) +
    shade(cls, 'shade', 0, 1, 12, 34, 80, 94) +
    kf(cls, 'pop', [[0, 'transform:scale(0)'], [32, 'transform:scale(0)', SPRING], [40, 'transform:scale(1)'], [94, 'transform:scale(1)'], [95, 'transform:scale(0)'], [100, 'transform:scale(0)']]) +
    `.pop{transform-box:fill-box;transform-origin:50% 100%}` +
    anim(cls, { '.tile': 'press', '.r0': 'r0', '.map': 'map', '.drop': 'drop', '.shade': 'shade', '.pop': 'pop' }) + hover({ A: -10 }, (mz - 5 + 10) / (mz - 5));
  figs.push({ slug: 'home', rest: REST, hold: 40, title: 'Open the app and tap Find panel', cycle: CY, css, body,
    desc: 'A phone lying flat with four tiles on its screen. The highlighted Find panel tile is tapped, and a small map with a pin rises up out of the phone.' });
}

// 2 · nearby — a ring spreads from you, the pins answer, the closest one lifts
{
  const cls = 'li-nearby', I = iso(240, 100);
  let body = mapTile(I);
  const you = [75, 75, 5], near = [104, 50, 5], others = [[30, 34], [40, 122], [126, 110]];
  body += I.rip(...you, 44, 'radar');
  body += I.disc(...you, 7, 'e') + I.disc(...you, 2.6, 'tdot');
  body += `<path class="a2 way" pathLength="100" d="${I.d([I.P(...you), I.P(...near)], false)}"/>`;
  body += others.map(([x, y]) => I.foot(x, y, 5)).join('') + I.foot(...near);
  body += `<g class="hv hvB">${others.map(([x, y], i) => `<g class="p${i}">${I.pin(x, y, 5)}</g>`).join('')}</g>`;
  body += `<g class="hv hvA"><g class="np">${I.pin(...near, '', true)}</g></g>`;
  const css = ripple(cls, 'radar', 5, 30, 0.35) + draw(cls, 'way', 16, 32) +
    kf(cls, 'np', [[0, tr(0, 0)], [11, tr(0, 0), POP], [18, tr(0, -11), MOVE], [26, tr(0, -8)], [80, tr(0, -8), MOVE], [92, tr(0, 0)], [100, tr(0, 0)]]) +
    others.map((_, i) => hop(cls, `p${i}`, -6, 17 + i * 3)).join('') +
    anim(cls, { '.radar': 'radar', '.way': 'way', '.np': 'np', '.p0': 'p0', '.p1': 'p1', '.p2': 'p2' }) + hover({ A: -8, B: -3 });
  figs.push({ slug: 'nearby', rest: REST, hold: 37, title: 'Panel clinics appear on the map around you', cycle: CY, css, body,
    desc: 'A map with a dot for you in the middle and clinic pins around it. A ring spreads out from you, each pin hops as it passes, and a line runs to the closest clinic, which lifts.' });
}

// 3 · category — GP is tapped, only GP pins stay
{
  const cls = 'li-category', I = iso(240, 116);
  let body = mapTile(I);
  const cz = 30, cy0 = -24, off = [[104, 36], [32, 96]], on = [[40, 40], [100, 106]];
  body += I.flat(8, cy0, cz, 36, 16, 6, 'm');
  body += `<g class="hv hvA">${I.slab({ x: 50, y: cy0, z: cz, w: 36, dp: 16, h: 3, r: 6 }) + I.slab({ x: 92, y: cy0, z: cz, w: 36, dp: 16, h: 3, r: 6 })}` +
    `${I.slab({ x: 8, y: cy0, z: cz, w: 36, dp: 16, h: 3, r: 6, t: true, cls: 'gp' })}${I.rip(26, cy0 + 8, cz + 3, 9, 'r0')}</g>`;
  body += [...off, ...on].map(([x, y]) => I.foot(x, y, 5)).join('');
  body += off.map(([x, y]) => I.pin(x, y, 5, 'off')).join('');
  body += `<g class="hv hvB">${on.map(([x, y], i) => `<g class="on${i}">${I.pin(x, y, 5, '', true)}</g>`).join('')}</g>`;
  const css = kf(cls, 'gp', [[0, tr(0, 0)], [5, tr(0, 0), TAP], [8, tr(0, PRESS), SPRING], [17, tr(0, -7)], [80, tr(0, -7), MOVE], [92, tr(0, 0)], [100, tr(0, 0)]]) +
    ripple(cls, 'r0', 7) +
    kf(cls, 'off', [[0, 'opacity:1;transform:scale(1)'], [14, 'opacity:1;transform:scale(1)', MOVE], [26, 'opacity:.15;transform:scale(.8)'], [80, 'opacity:.15;transform:scale(.8)', MOVE], [92, 'opacity:1;transform:scale(1)'], [100, 'opacity:1;transform:scale(1)']]) +
    kf(cls, 'on0', [[0, tr(0, 0)], [18, tr(0, 0), POP], [25, tr(0, -10), MOVE], [33, tr(0, -7)], [80, tr(0, -7), MOVE], [92, tr(0, 0)], [100, tr(0, 0)]]) +
    kf(cls, 'on1', [[0, tr(0, 0)], [21, tr(0, 0), POP], [28, tr(0, -10), MOVE], [36, tr(0, -7)], [80, tr(0, -7), MOVE], [92, tr(0, 0)], [100, tr(0, 0)]]) +
    anim(cls, { '.gp': 'gp', '.r0': 'r0', '.off': 'off', '.on0': 'on0', '.on1': 'on1' }) + hover({ A: -8, B: -5 });
  figs.push({ slug: 'category', rest: REST, hold: 36, title: 'Pick a category to filter the map', cycle: CY, css, body,
    desc: 'Three category buttons above a map. GP is tapped and lifts, the other clinics shrink and fade, and the GP clinics rise.' });
}

// 4 · filter — two switches flip on, Apply is tapped and confirmed
{
  const cls = 'li-filter', I = iso(244, 104);
  let body = I.slab({ x: 0, y: 0, w: 110, dp: 140, h: 4, r: 10 });
  const tz = 4;
  body += '<g class="hv hvA">';
  [26, 60].forEach((y, i) => {
    body += I.line([[14, y + 8, tz], [42, y + 8, tz]], 'm');
    body += `<g class="sw${i}">${I.flat(56, y, tz, 40, 16, 8, 'f')}</g>`;
    body += `<g class="k${i}">${I.disc(64, y + 8, tz, 5.5, 'head')}</g>`;
  });
  body += '</g>';
  body += `<g class="hv hvB"><g class="apply">${I.slab({ x: 22, y: 104, z: tz, w: 66, dp: 20, h: 3, r: 8, t: true })}${I.line([[34, 114, tz + 3], [58, 114, tz + 3]], 'ta')}` +
    `${I.tick(74, 114, tz + 3, 5.5, 'ok gone')}</g>${I.rip(55, 114, tz + 3, 12, 'r0')}</g>`;
  const [dx, dy] = [r1(24 * C), r1(24 * S)];
  const off = 'fill:var(--p);stroke:var(--edge);stroke-width:.9', on = 'fill:var(--ta);stroke:var(--a);stroke-width:1.6';
  const sw = (n, a) => kf(cls, `sw${n}`, [[0, off], [a, off, MOVE], [a + 6, on], [84, on, MOVE], [92, off], [100, off]]);
  const kn = (n, a) => kf(cls, `k${n}`, [[0, tr(0, 0)], [a, tr(0, 0), MOVE], [a + 6, tr(dx, dy)], [84 + n * 2, tr(dx, dy), MOVE], [92 + n * 2, tr(0, 0)], [100, tr(0, 0)]]);
  const css = sw(0, 6) + kn(0, 6) + sw(1, 14) + kn(1, 14) +
    press(cls, 'apply', 28) + ripple(cls, 'r0', 30) + badge(cls, 'ok', 39, 80) +
    anim(cls, { '.sw0 path': 'sw0', '.k0': 'k0', '.sw1 path': 'sw1', '.k1': 'k1', '.apply': 'apply', '.r0': 'r0', '.ok': 'ok' }) + hover({ A: -6, B: -9 });
  figs.push({ slug: 'filter', rest: REST, hold: 46, title: 'Narrow the results with filters', cycle: CY, css, body,
    desc: 'A filter card with two switches. Both switches flip on, then the Apply button is tapped and a tick confirms it.' });
}

// 5 · search — a place name types itself, the results arrive, the top one is tapped
{
  const cls = 'li-search', I = iso(262, 92), h = 300;
  let body = I.slab({ x: 0, y: 0, w: 130, dp: 124, h: 4, r: 10 });
  const z = 4;
  body += '<g class="hv hvA">' + I.flat(10, 12, z, 110, 26, 9, 'f');
  body += I.disc(21, 25, z, 3.6, 'e') + I.line([[24, 28, z], [28, 32, z]], 'e');
  body += isoLetters(I, 'BANGSAR', 36, 21, z, 7.5, (i) => `ink l${i}`) + '</g>';
  body += `<g class="hv hvB"><g class="best">${I.flat(10, 52, z, 110, 24, 8, 'tf')}${I.line([[22, 64, z], [74, 64, z]], 'a2')}</g>${I.rip(65, 64, z, 12, 'r0')}</g>`;
  body += `<g class="row1">${I.flat(10, 86, z, 110, 24, 8, 'f')}${I.line([[22, 98, z], [58, 98, z]], 'm')}</g>`;
  const N = 7, shown = 'opacity:1;transform:translate(0,0)', hidden = 'opacity:.15;transform:translate(0,5px)';
  const lt = (i) => kf(cls, `l${i}`, [[0, 'opacity:1'], [8, 'opacity:1', MOVE], [13, 'opacity:0'], [16 + i * 4, 'opacity:0', POP], [19 + i * 4, 'opacity:1'], [100, 'opacity:1']]);
  const css = [...Array(N).keys()].map(lt).join('') +
    kf(cls, 'best', [[0, shown], [8, shown, MOVE], [14, hidden], [48, hidden, POP], [57, shown], [64, shown, TAP], [67, `opacity:1;transform:translate(0,${PRESS}px)`, SPRING], [75, shown], [100, shown]]) +
    kf(cls, 'row1', [[0, shown], [8, shown, MOVE], [14, hidden], [52, hidden, POP], [61, shown], [100, shown]]) +
    ripple(cls, 'r0', 66) +
    [...Array(N).keys()].map((i) => `.l${i}{animation:${cls}_l${i} ${CY}s linear}`).join('') +
    anim(cls, { '.best': 'best', '.row1': 'row1', '.r0': 'r0' }) + hover({ A: -8, B: -4 });
  figs.push({ slug: 'search', rest: 8, hold: 80, title: 'Search a place to see matching panels', cycle: CY, css, body, h,
    desc: 'A search box. The place name Bangsar types itself in letter by letter, the matching results arrive below it, and the top result is tapped.' });
}

// 6 · clinic — the clinic's pin is tapped, its card rises with a covered tick
{
  const cls = 'li-clinic', I = iso(206, 150);
  let body = I.slab({ x: 0, y: 0, w: 156, dp: 104, h: 4, r: 10 });
  const kz = 84, low = 28, card = { x: 98, y: 12, w: 54, dp: 44, r: 7 };
  body += I.shadow(card, 4);
  body += I.slab({ x: 28, y: 30, z: 4, w: 44, dp: 44, h: 46, r: 6 });
  // a medical cross on the wall that faces the viewer
  const fx = 72, fy = 52, fz = 28, a = 2.6, L = 7.5;
  const cross = [[-a, L], [a, L], [a, a], [L, a], [L, -a], [a, -a], [a, -L], [-a, -L], [-a, -a], [-L, -a], [-L, a], [-a, a]];
  body += `<path class="tf" d="${I.d(cross.map(([u, v]) => I.P(fx, fy + u, fz + v)))}"/>`;
  body += I.rip(50, 52, 50, 11, 'r0') + `<g class="tp">${I.pin(50, 52, 50, '', true, 12)}</g>`;
  body += I.drops(card.x, card.y, card.w, card.dp, card.r, 4, kz);
  let c = I.slab({ ...card, z: kz, h: 3 });
  c += I.line([[108, 24, kz + 3], [140, 24, kz + 3]], 'ink') + I.line([[108, 34, kz + 3], [130, 34, kz + 3]], 'm');
  c += I.tick(140, 45, kz + 3, 7.5, 'tick');
  body += `<g class="hv hvA"><g class="card">${c}</g></g>`;
  const css = hop(cls, 'tp', -5, 4) + ripple(cls, 'r0', 5) +
    rise(cls, 'card', low, 10, 30, 80, 94) + stretch(cls, 'drop', r1((kz - 4 - low) / (kz - 4)), 10, 30, 80, 94) + shade(cls, 'shade', 1, 0.6, 10, 30, 80, 94) +
    badge(cls, 'tick', 31, 79) +
    anim(cls, { '.tp': 'tp', '.r0': 'r0', '.card': 'card', '.drop': 'drop', '.shade': 'shade', '.tick': 'tick' }) + hover({ A: -10 }, (kz - 4 + 10) / (kz - 4));
  figs.push({ slug: 'clinic', rest: 79, hold: 38, title: 'Tap a clinic to open its card', cycle: CY, css, body,
    desc: 'A clinic building with a pin on its roof and its card floating beside it. The pin is tapped, the card rises, and a tick shows the clinic is covered.' });
}

// 7 · route — a line draws along the streets from you to the clinic
{
  const cls = 'li-route', I = iso(240, 100);
  let body = mapTile(I);
  const route = [[22, 100, 5], [100, 100, 5], [100, 50, 5], [112, 50, 5]];
  body += I.line(route, 'd');
  body += `<path class="a2 way" pathLength="100" d="${I.d(route.map((p) => I.P(...p)), false)}"/>`;
  body += I.disc(22, 100, 5, 7, 'e') + I.disc(22, 100, 5, 2.6, 'tdot');
  body += I.flat(112, 30, 5, 26, 26, 5, 'sh');
  body += `<g class="hv hvA"><g class="dest">${I.slab({ x: 112, y: 30, z: 5, w: 26, dp: 26, h: 18, r: 5 })}${I.rip(125, 43, 23, 9, 'r0')}${I.pin(125, 43, 23, '', true, 12)}</g></g>`;
  const css = draw(cls, 'way', 10, 44) +
    kf(cls, 'dest', [[0, tr(0, 0)], [42, tr(0, 0), POP], [49, tr(0, -11), MOVE], [57, tr(0, -8)], [80, tr(0, -8), MOVE], [92, tr(0, 0)], [100, tr(0, 0)]]) +
    ripple(cls, 'r0', 44) +
    anim(cls, { '.way': 'way', '.dest': 'dest', '.r0': 'r0' }) + hover({ A: -8 });
  figs.push({ slug: 'route', rest: REST, hold: 58, title: 'Get directions in one tap', cycle: CY, css, body,
    desc: 'A map. A line draws itself along the streets from where you are to the clinic, and the clinic lifts as the line arrives.' });
}

// 8 · counter — the e-card is held up, scanned and ticked
{
  const cls = 'li-counter', I = iso(232, 160);
  let body = I.slab({ x: 0, y: 0, w: 170, dp: 56, h: 20, r: 8 });
  const kz = 60, tz = kz + 3, low = 24, card = { x: 38, y: 2, w: 92, dp: 52, r: 7 };
  body += I.shadow(card, 20);
  body += I.drops(card.x, card.y, card.w, card.dp, card.r, 20, kz);
  let c = I.slab({ ...card, z: kz, h: 3 });
  for (const [x, y] of [[46, 10], [66, 10], [46, 30]]) c += I.flat(x, y, tz, 12, 12, 3, 'e') + I.flat(x + 3.5, y + 3.5, tz, 5, 5, 1, 'qr');
  for (const [x, y] of [[62, 30], [70, 36], [62, 42], [76, 28]]) c += I.flat(x, y, tz, 4.5, 4.5, 1, 'qr');
  c += I.line([[92, 16, tz], [120, 16, tz]], 'ink') + I.line([[92, 26, tz], [112, 26, tz]], 'm');
  c += `<g class="scan gone">${I.line([[42, 6, tz], [42, 50, tz]], 'a2')}</g>`;
  c += I.tick(113, 43, tz, 7.5, 'ok gone');
  body += `<g class="hv hvA"><g class="card">${c}</g></g>`;
  const [sx, sy] = [r1(40 * C), r1(40 * S)];
  const css = rise(cls, 'card', low, 4, 22, 84, 96) + stretch(cls, 'drop', r1((kz - 20 - low) / (kz - 20)), 4, 22, 84, 96) + shade(cls, 'shade', 1, 0.6, 4, 22, 84, 96) +
    kf(cls, 'scan', [[0, `opacity:0;${tr(0, 0)}`], [24, `opacity:0;${tr(0, 0)}`, MOVE], [27, `opacity:1;${tr(0, 0)}`, DRAW], [48, `opacity:1;${tr(sx, sy)}`, MOVE], [52, `opacity:0;${tr(sx, sy)}`], [100, `opacity:0;${tr(0, 0)}`]]) +
    badge(cls, 'ok', 50, 80) + `.qr{fill:var(--k);opacity:.6}` +
    anim(cls, { '.card': 'card', '.drop': 'drop', '.shade': 'shade', '.scan': 'scan', '.ok': 'ok' }) + hover({ A: -10 }, (kz - 20 + 10) / (kz - 20));
  figs.push({ slug: 'counter', rest: REST, hold: 57, title: 'Show your e-card at the counter', cycle: CY, css, body,
    desc: 'Your e-card rises above the clinic counter. A line scans its QR code and a tick confirms it.' });
}

// NOFIT=1 writes the unfitted figures to .nofit/ and leaves the real ones alone
const DEST = process.env.NOFIT ? join(OUT, '.nofit') : OUT;
mkdirSync(DEST, { recursive: true });
const manifest = [];
for (const f of figs) {
  const svg = shell(f);
  writeFileSync(join(DEST, `${f.slug}.svg`), svg);
  manifest.push({ slug: f.slug, bytes: Buffer.byteLength(svg), cycle: f.cycle });
}
if (!process.env.NOFIT) writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(manifest.map((m) => `${m.slug} ${m.bytes}B ${m.cycle}s`).join('\n'));
