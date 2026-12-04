// Panel Locator step figures — Silkframe line-iso contract, drawn hairline.
// node build.mjs  → writes one SVG per step next to this file.
// Each SVG: li-{slug} root, @scope style, --illos-* bridged tokens, one cycle,
// seamed keyframes. Line-only: surfaces knock out to the ground, two greys for
// structure and detail, one accent at 1.6px for the live part. No labels.
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = dirname(fileURLToPath(import.meta.url));
const W = 480, H = 320;
const C = 0.8660254, S = 0.5, K = 0.5523;
const r1 = (n) => Math.round(n * 10) / 10;
const EASE = 'cubic-bezier(.77,0,.175,1)';
const POP = 'cubic-bezier(.23,1,.32,1)';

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
  // a pin standing on the ground: stem + head
  const pin = (x, y, z, cls = '', t = false, hgt = 16) => {
    const [bx, by] = P(x, y, z);
    return `<g class="${cls}"><path class="${t ? 'ta' : 'e'}" d="M${bx} ${by}V${r1(by - hgt)}"/>` +
      `<circle class="${t ? 'thead' : 'head'}" cx="${bx}" cy="${r1(by - hgt - 4)}" r="4"/></g>`;
  };
  return { P, d, rr, flat, slab, drops, line, disc, pin };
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
// fit.json (written by a browser measuring pass) gives each figure's content
// box over its whole loop; the figure is scaled and centred to fill the card.
// Strokes are non-scaling, so line weights stay the same.
const FIT = existsSync(join(OUT, 'fit.json')) ? JSON.parse(readFileSync(join(OUT, 'fit.json'), 'utf8')) : {};
function fitted(slug, body, h) {
  const f = FIT[slug];
  if (!f) return body;
  return `<g transform="translate(${W / 2} ${h / 2}) scale(${f.scale}) translate(${-f.cx} ${-f.cy})">${body}</g>`;
}
function shell({ slug, title, desc, cycle, css, body, h = H }) {
  const cls = `li-${slug}`;
  body = fitted(slug, body, h);
  const id = createHash('sha256').update(`hms-panel-locator/${slug}`).digest('hex').slice(0, 12);
  const style = `@scope (svg.${cls}){` +
    `:scope{--_ground:#F5EFE4;--_ink:#24343A;--_accent:#127289;--_d:0}` +
    `@media (prefers-color-scheme: dark){:scope{--_ground:#0F2A33;--_ink:#E8E6E1;--_accent:#3FC1D4;--_d:1}}` +
    `:scope{--g:var(--illos-ground,var(--_ground));--k:var(--illos-ink,var(--_ink));--a:var(--illos-accent,var(--_accent));--d:var(--illos-d,var(--_d));--fit:${FIT[slug] ? FIT[slug].scale : 1};` +
    `--h:var(--illos-hover,0);--edge:color-mix(in srgb,var(--k) calc(52% + var(--h) * 18%),var(--g));--mute:color-mix(in srgb,var(--k) 20%,var(--g));--ta:color-mix(in srgb,var(--a) 12%,var(--g))}` +
    // two weights: .9 hairline for structure, 1.6 for the live part
    `*{stroke-linecap:round;stroke-linejoin:round;vector-effect:non-scaling-stroke}` +
    `.f,.band{fill:var(--g)}.tf,.tband{fill:var(--ta)}` +
    `.f,.e,.head,.d{stroke:var(--edge);stroke-width:.9}.ta{stroke:var(--a);stroke-width:.9}.m{stroke:var(--mute);stroke-width:.9}` +
    `.tf,.a2{stroke:var(--a);stroke-width:1.6}.ink{stroke:var(--k);stroke-width:.9}` +
    `.e,.ta,.m,.d,.a2,.ink{fill:none}.d{stroke-dasharray:2 3}` +
    // a drawing line measures its dashes in user units, so it opts out of
    // non-scaling and divides its width by the fit to keep the same weight
    `.way{stroke-dasharray:100 100;vector-effect:none}.way.a2{stroke-width:calc(1.6px / var(--fit))}.way.ta{stroke-width:calc(.9px / var(--fit))}` +
    `.head{fill:var(--g)}.thead{fill:var(--a);stroke:var(--a);stroke-width:.9}.dot{fill:var(--k)}.tdot{fill:var(--a)}` +
    `.fb{transform-box:fill-box;transform-origin:50% 50%}.drop,.hvd{transform-box:fill-box;transform-origin:50% 100%}` +
    // hover: --illos-hover (0|1) from the host lifts the key layer and stretches its drops
    `.hv,.hvd{transition:transform .6s ${EASE}}.hvB{transition-delay:.08s}` +
    `.f,.e,.head,.d,.band{transition:stroke .26s cubic-bezier(.5,0,.1,1)}` +
    // transient marks rest hidden, so a reduced-motion still shows only the picture
    `.scan{opacity:0}` +
    `@keyframes ${cls}_clock{0%{opacity:0}100%{opacity:0}}.clock{animation:${cls}_clock ${cycle}s linear}` +
    css +
    `:scope *{animation-iteration-count:infinite!important;animation-fill-mode:both!important;animation-play-state:var(--illos-play,running)!important}` +
    `@media (prefers-reduced-motion: reduce){*{animation:none!important}}` +
    `@media (prefers-reduced-motion: reduce){.hv,.hvd{transform:none!important;transition:none!important}}` +
    `}`;
  return `<svg class="${cls}" xmlns="http://www.w3.org/2000/svg" width="${W}" height="${h}" viewBox="0 0 ${W} ${h}" fill="none" role="img" aria-labelledby="${cls}-t" aria-describedby="${cls}-d" data-illos="hms-panel-locator/${slug}" data-illos-id="${id}">` +
    `<!-- HealthMetrics Panel Locator figure "${title}" (hms-panel-locator/${slug}), ID ${id}. Silkframe line-iso, hairline finish. -->` +
    `<title id="${cls}-t">${title}</title><desc id="${cls}-d">${desc}</desc>` +
    `<style>${style}</style>` +
    `<rect class="clock" width="1" height="1" opacity="0"/>` + body + `</svg>`;
}
// hover offsets: lift per layer (units) and drop stretch factor
const hover = (lifts, drop) => Object.entries(lifts).map(([k, dy]) => `.hv${k}{transform:translateY(calc(var(--h) * ${dy}px))}`).join('') +
  (drop ? `.hvd{transform:scaleY(calc(1 + var(--h) * ${(drop - 1).toFixed(3)}))}` : '');
const anim = (cls, cy, map) => Object.entries(map).map(([sel, name]) => `${sel}{animation:${cls}_${name} ${cy}s linear}`).join('');
// lift / hold / settle — the one motion every figure shares
const lift = (cls, name, dy, up, top, down, back) =>
  kf(cls, name, [[0, tr(0, 0)], [up, tr(0, 0), EASE], [top, tr(0, dy)], [down, tr(0, dy), EASE], [back, tr(0, 0)], [100, tr(0, 0)]]);
const stretch = (cls, name, s, up, top, down, back) =>
  kf(cls, name, [[0, 'transform:scaleY(1)'], [up, 'transform:scaleY(1)', EASE], [top, `transform:scaleY(${s})`], [down, `transform:scaleY(${s})`, EASE], [back, 'transform:scaleY(1)'], [100, 'transform:scaleY(1)']]);

// ---- figures ----------------------------------------------------------------
const figs = [];

// 1 · home — the Find panel tile is pressed, the map lifts out of the phone
{
  const cls = 'li-home', I = iso(268, 128), cy = 5;
  let body = I.slab({ x: 0, y: 0, w: 70, dp: 136, h: 5, r: 10 });
  body += I.flat(5, 6, 5, 60, 124, 7, 'm');
  for (const [x, y] of [[38, 40], [10, 68], [38, 68]]) body += I.flat(x, y, 5, 22, 22, 4, 'e');
  body += `<g class="tile">${I.flat(10, 40, 5, 22, 22, 4, 'tf')}</g>`;
  const mz = 42, card = { x: 4, y: 26, w: 52, dp: 52, r: 7 };
  body += I.drops(card.x, card.y, card.w, card.dp, card.r, 5, mz);
  body += `<g class="hv hvA"><g class="map">${I.slab({ ...card, z: mz, h: 3 })}` +
    I.line([[30, 30, mz + 3], [30, 74, mz + 3]], 'm') + I.line([[8, 52, mz + 3], [52, 52, mz + 3]], 'm') +
    I.pin(36, 44, mz + 3, '', true, 12) + `</g></g>`;
  const css = kf(cls, 'press', [[0, tr(0, 0)], [10, tr(0, 0), EASE], [16, tr(0, 1.5), EASE], [24, tr(0, 0)], [100, tr(0, 0)]]) +
    lift(cls, 'lift', -12, 22, 42, 74, 94) + stretch(cls, 'drop', 1.32, 22, 42, 74, 94) +
    anim(cls, cy, { '.tile': 'press', '.map': 'lift', '.drop': 'drop' }) + hover({ A: -10 }, (37 + 10) / 37);
  figs.push({ slug: 'home', title: 'Open the app and tap Find panel', cycle: cy, css, body,
    desc: 'A phone lying flat with four tiles on its screen. The highlighted Find panel tile is tapped, and a small map lifts up out of the phone.' });
}

// 2 · nearby — you, and the closest panel rising out of the map
{
  const cls = 'li-nearby', I = iso(240, 100), cy = 5;
  let body = mapTile(I);
  const you = [75, 75, 5], near = [104, 50, 5];
  body += I.disc(...you, 7, 'e') + I.disc(...you, 2.4, 'dot');
  body += `<path class="ta way" pathLength="100" d="${I.d([I.P(...you), I.P(...near)], false)}"/>`;
  body += `<g class="hv hvB">${[[30, 34], [40, 122], [126, 110]].map(([x, y]) => I.pin(x, y, 5)).join('')}</g>`;
  body += I.disc(...near, 4, 'm');
  body += `<g class="hv hvA">${I.pin(...near, 'np', true)}</g>`;
  const css = kf(cls, 'way', [[0, 'stroke-dashoffset:0;opacity:1'], [60, 'stroke-dashoffset:0;opacity:1', EASE], [68, 'stroke-dashoffset:0;opacity:0'], [69, 'stroke-dashoffset:100;opacity:0'], [72, 'stroke-dashoffset:100;opacity:1', EASE], [92, 'stroke-dashoffset:0;opacity:1'], [100, 'stroke-dashoffset:0;opacity:1']]) +
    lift(cls, 'np', -8, 4, 22, 56, 70) + `.way{stroke-dasharray:100 100}` +
    anim(cls, cy, { '.way': 'way', '.np': 'np' }) + hover({ A: -8, B: -3 });
  figs.push({ slug: 'nearby', title: 'Panel clinics appear on the map around you', cycle: cy, css, body,
    desc: 'A map with a dot for you in the middle and a few clinic pins around it. A line runs to the closest clinic, which lights up and rises.' });
}

// 3 · category — pick GP, only GP pins stay
{
  const cls = 'li-category', I = iso(240, 116), cy = 5;
  let body = mapTile(I);
  const cz = 40;
  body += I.flat(8, -38, cz, 36, 16, 6, 'm');
  body += `<g class="hv hvA">${I.slab({ x: 50, y: -38, z: cz, w: 36, dp: 16, h: 3, r: 6 }) + I.slab({ x: 92, y: -38, z: cz, w: 36, dp: 16, h: 3, r: 6 })}` +
    `${I.slab({ x: 8, y: -38, z: cz, w: 36, dp: 16, h: 3, r: 6, t: true, cls: 'gp' })}</g>`;
  body += [[104, 36], [32, 96]].map(([x, y]) => I.pin(x, y, 5, 'off')).join('');
  body += `<g class="hv hvB">${[[40, 40], [100, 106]].map(([x, y]) => I.pin(x, y, 5, 'on', true)).join('')}</g>`;
  const css = lift(cls, 'gp', -7, 6, 20, 74, 90) +
    kf(cls, 'off', [[0, 'opacity:1'], [18, 'opacity:1', EASE], [34, 'opacity:.15'], [74, 'opacity:.15', EASE], [90, 'opacity:1'], [100, 'opacity:1']]) +
    lift(cls, 'on', -5, 22, 36, 74, 90) +
    anim(cls, cy, { '.gp': 'gp', '.off': 'off', '.on': 'on' }) + hover({ A: -8, B: -5 });
  figs.push({ slug: 'category', title: 'Pick a category to filter the map', cycle: cy, css, body,
    desc: 'Three category buttons above a map. GP is picked and lifts, the other clinics fade away, and only the GP clinics stay.' });
}

// 4 · filter — two switches flip on, then Apply
{
  const cls = 'li-filter', I = iso(244, 104), cy = 5;
  let body = I.slab({ x: 0, y: 0, w: 110, dp: 140, h: 4, r: 10 });
  const tz = 4;
  body += '<g class="hv hvA">';
  [26, 60].forEach((y, i) => {
    body += I.line([[14, y + 8, tz], [42, y + 8, tz]], 'm');
    body += `<g class="sw${i}">${I.flat(56, y, tz, 40, 16, 8, 'f')}</g>`;
    body += `<g class="k${i}">${I.disc(64, y + 8, tz, 5.5, 'head')}</g>`;
  });
  body += '</g>';
  body += `<g class="hv hvB">${I.slab({ x: 22, y: 104, z: tz, w: 66, dp: 20, h: 2, r: 8, t: true, cls: 'apply' })}</g>`;
  const [dx, dy] = [r1(24 * C), r1(24 * S)];
  const off = 'fill:var(--g);stroke:var(--edge);stroke-width:.9', on = 'fill:var(--ta);stroke:var(--a);stroke-width:1.6';
  const sw = (n, a) => kf(cls, `sw${n}`, [[0, off], [a, off, EASE], [a + 8, on], [78, on, EASE], [90, off], [100, off]]);
  const kn = (n, a) => kf(cls, `k${n}`, [[0, tr(0, 0)], [a, tr(0, 0), EASE], [a + 8, tr(dx, dy)], [78, tr(dx, dy), EASE], [90, tr(0, 0)], [100, tr(0, 0)]]);
  const css = sw(0, 8) + kn(0, 8) + sw(1, 13) + kn(1, 13) +
    kf(cls, 'apply', [[0, tr(0, 0)], [36, tr(0, 0), EASE], [42, tr(0, 1.5), EASE], [50, tr(0, 0)], [100, tr(0, 0)]]) +
    anim(cls, cy, { '.sw0 path': 'sw0', '.k0': 'k0', '.sw1 path': 'sw1', '.k1': 'k1', '.apply': 'apply' }) + hover({ A: -6, B: -9 });
  figs.push({ slug: 'filter', title: 'Narrow the results with filters', cycle: cy, css, body,
    desc: 'A filter card with two switches. Both switches flip on, then the Apply button is pressed.' });
}

// 5 · search — a place name types itself, the top result is tapped
{
  const cls = 'li-search', I = iso(262, 92), cy = 6, h = 300;
  let body = I.slab({ x: 0, y: 0, w: 130, dp: 124, h: 4, r: 10 });
  const z = 4;
  body += '<g class="hv hvA">' + I.flat(10, 12, z, 110, 26, 9, 'f');
  body += I.disc(21, 25, z, 3.6, 'e') + I.line([[24, 28, z], [28, 32, z]], 'e');
  body += isoLetters(I, 'BANGSAR', 36, 21, z, 7.5, (i) => `ink l${i}`) + '</g>';
  body += `<g class="hv hvB"><g class="best">${I.flat(10, 52, z, 110, 24, 8, 'tf')}${I.line([[22, 64, z], [74, 64, z]], 'a2')}</g></g>`;
  body += `<g class="row1">${I.flat(10, 86, z, 110, 24, 8, 'f')}${I.line([[22, 98, z], [58, 98, z]], 'm')}</g>`;
  const N = 7;
  const lt = (i) => kf(cls, `l${i}`, [[0, 'opacity:1'], [62, 'opacity:1', EASE], [68, 'opacity:0'], [70 + i * 3, 'opacity:0', POP], [75 + i * 3, 'opacity:1'], [100, 'opacity:1']]);
  const css = [...Array(N).keys()].map(lt).join('') +
    kf(cls, 'best', [[0, 'opacity:1;transform:translate(0,0)'], [8, 'opacity:1;transform:translate(0,0)', EASE], [14, 'opacity:1;transform:translate(0,1.5px)', EASE], [22, 'opacity:1;transform:translate(0,0)'], [62, 'opacity:1;transform:translate(0,0)', EASE], [68, 'opacity:.15;transform:translate(0,0)'], [90, 'opacity:.15;transform:translate(0,0)', EASE], [96, 'opacity:1;transform:translate(0,0)'], [100, 'opacity:1;transform:translate(0,0)']]) +
    kf(cls, 'row1', [[0, 'opacity:1'], [62, 'opacity:1', EASE], [68, 'opacity:.15'], [92, 'opacity:.15', EASE], [98, 'opacity:1'], [100, 'opacity:1']]) +
    [...Array(N).keys()].map((i) => `.l${i}{animation:${cls}_l${i} ${cy}s linear}`).join('') +
    anim(cls, cy, { '.best': 'best', '.row1': 'row1' }) + hover({ A: -8, B: -4 });
  figs.push({ slug: 'search', title: 'Search a place to see matching panels', cycle: cy, css, body, h,
    desc: 'A search box. The place name Bangsar types itself in letter by letter, and the top result below it is tapped.' });
}

// 6 · clinic — the clinic's card lifts with a covered tick
{
  const cls = 'li-clinic', I = iso(206, 150), cy = 5;
  let body = I.slab({ x: 0, y: 0, w: 156, dp: 104, h: 4, r: 10 });
  body += I.slab({ x: 28, y: 30, z: 4, w: 44, dp: 44, h: 46, r: 6 });
  const fx = 72, fy = 52, fz = 30;
  body += `<path class="a2" d="${I.d([I.P(fx, fy - 6, fz), I.P(fx, fy + 6, fz)], false)}${I.d([I.P(fx, fy, fz - 6), I.P(fx, fy, fz + 6)], false)}"/>`;
  const kz = 84, card = { x: 92, y: 12, w: 58, dp: 44, r: 7 };
  body += I.drops(card.x, card.y, card.w, card.dp, card.r, 4, kz);
  let c = I.slab({ ...card, z: kz, h: 3 });
  c += I.line([[102, 24, kz + 3], [136, 24, kz + 3]], 'ink') + I.line([[102, 34, kz + 3], [126, 34, kz + 3]], 'm');
  c += `<g class="tick fb">${I.disc(138, 46, kz + 3, 7.5, 'tdot')}<path class="ck" d="${I.d([I.P(134.5, 46, kz + 3), I.P(137.5, 49, kz + 3), I.P(143, 43, kz + 3)], false)}"/></g>`;
  body += `<g class="hv hvA"><g class="card">${c}</g></g>`;
  const css = lift(cls, 'card', -10, 8, 30, 70, 92) + stretch(cls, 'drop', 1.125, 8, 30, 70, 92) +
    kf(cls, 'tick', [[0, 'opacity:1;transform:scale(1)'], [30, 'opacity:1;transform:scale(1)', EASE], [34, 'opacity:.35;transform:scale(.92)', POP], [44, 'opacity:1;transform:scale(1)'], [100, 'opacity:1;transform:scale(1)']]) +
    `.ck{fill:none;stroke:var(--g);stroke-width:1.6}` + anim(cls, cy, { '.card': 'card', '.drop': 'drop', '.tick': 'tick' }) + hover({ A: -10 }, (80 + 10) / 80);
  figs.push({ slug: 'clinic', title: 'Tap a clinic to open its card', cycle: cy, css, body,
    desc: 'A clinic building with its card floating above. The card lifts, and a tick shows the clinic is covered.' });
}

// 7 · route — a line draws along the streets from you to the clinic
{
  const cls = 'li-route', I = iso(240, 100), cy = 6;
  let body = mapTile(I);
  const route = [[22, 100, 5], [100, 100, 5], [100, 50, 5], [112, 50, 5]];
  body += I.line(route, 'd');
  body += `<path class="a2 way" pathLength="100" d="${I.d(route.map((p) => I.P(...p)), false)}"/>`;
  body += I.disc(22, 100, 5, 6, 'e') + I.disc(22, 100, 5, 2.4, 'dot');
  body += I.flat(112, 30, 5, 26, 26, 5, 'm');
  body += `<g class="hv hvA"><g class="dest">${I.slab({ x: 112, y: 30, z: 5, w: 26, dp: 26, h: 18, r: 5 })}${I.pin(125, 43, 23, '', true, 12)}</g></g>`;
  const css = kf(cls, 'way', [[0, 'stroke-dashoffset:0;opacity:1'], [56, 'stroke-dashoffset:0;opacity:1', EASE], [64, 'stroke-dashoffset:0;opacity:0'], [65, 'stroke-dashoffset:100;opacity:0'], [68, 'stroke-dashoffset:100;opacity:1', EASE], [94, 'stroke-dashoffset:0;opacity:1'], [100, 'stroke-dashoffset:0;opacity:1']]) +
    kf(cls, 'dest', [[0, tr(0, -6), EASE], [16, tr(0, 0)], [86, tr(0, 0), EASE], [94, tr(0, 0), EASE], [100, tr(0, -6)]]) +
    `.way{stroke-dasharray:100 100}` + anim(cls, cy, { '.way': 'way', '.dest': 'dest' }) + hover({ A: -8 });
  figs.push({ slug: 'route', title: 'Get directions in one tap', cycle: cy, css, body,
    desc: 'A map. A line draws itself along the streets from where you are to the clinic, and the clinic lifts as the line arrives.' });
}

// 8 · counter — the e-card is scanned and ticked
{
  const cls = 'li-counter', I = iso(232, 160), cy = 5;
  let body = I.slab({ x: 0, y: 0, w: 170, dp: 56, h: 20, r: 8 });
  const kz = 60, tz = kz + 3, card = { x: 38, y: 2, w: 92, dp: 52, r: 7 };
  body += I.drops(card.x, card.y, card.w, card.dp, card.r, 20, kz);
  let c = I.slab({ ...card, z: kz, h: 3 });
  for (const [x, y] of [[46, 10], [66, 10], [46, 30]]) c += I.flat(x, y, tz, 12, 12, 3, 'e') + I.flat(x + 3.5, y + 3.5, tz, 5, 5, 1, 'qr');
  for (const [x, y] of [[62, 30], [70, 36], [62, 42], [76, 28]]) c += I.flat(x, y, tz, 4.5, 4.5, 1, 'qr');
  c += I.line([[92, 16, tz], [120, 16, tz]], 'ink') + I.line([[92, 26, tz], [112, 26, tz]], 'm');
  c += `<g class="scan">${I.line([[42, 6, tz], [42, 50, tz]], 'a2')}</g>`;
  c += `<g class="ok fb">${I.disc(114, 44, tz, 7.5, 'tdot')}<path class="ck" d="${I.d([I.P(110.5, 44, tz), I.P(113.5, 47, tz), I.P(119, 41, tz)], false)}"/></g>`;
  body += `<g class="hv hvA"><g class="card">${c}</g></g>`;
  const [sx, sy] = [r1(40 * C), r1(40 * S)];
  const css = lift(cls, 'card', -8, 4, 18, 80, 94) + stretch(cls, 'drop', 1.2, 4, 18, 80, 94) +
    kf(cls, 'scan', [[0, `opacity:0;${tr(0, 0)}`], [18, `opacity:0;${tr(0, 0)}`, EASE], [22, `opacity:1;${tr(0, 0)}`, EASE], [46, `opacity:1;${tr(sx, sy)}`, EASE], [50, `opacity:0;${tr(sx, sy)}`], [100, `opacity:0;${tr(0, 0)}`]]) +
    kf(cls, 'ok', [[0, 'opacity:0;transform:scale(.92)'], [48, 'opacity:0;transform:scale(.92)', POP], [56, 'opacity:1;transform:scale(1)'], [84, 'opacity:1;transform:scale(1)', EASE], [92, 'opacity:0;transform:scale(.92)'], [100, 'opacity:0;transform:scale(.92)']]) +
    `.qr{fill:var(--k);opacity:.6}.ck{fill:none;stroke:var(--g);stroke-width:1.6}` +
    anim(cls, cy, { '.card': 'card', '.drop': 'drop', '.scan': 'scan', '.ok': 'ok' }) + hover({ A: -10 }, (40 + 10) / 40);
  figs.push({ slug: 'counter', title: 'Show your e-card at the counter', cycle: cy, css, body,
    desc: 'Your e-card floats above the clinic counter. A line scans its QR code and a tick confirms it.' });
}

const manifest = [];
for (const f of figs) {
  const svg = shell(f);
  writeFileSync(join(OUT, `${f.slug}.svg`), svg);
  manifest.push({ slug: f.slug, bytes: Buffer.byteLength(svg), cycle: f.cycle });
}
writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(manifest.map((m) => `${m.slug} ${m.bytes}B ${m.cycle}s`).join('\n'));
