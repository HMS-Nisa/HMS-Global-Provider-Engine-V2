// Panel Locator step figures, rebuilt to the Silkframe line-iso contract.
// node build.mjs  → writes one SVG per step next to this file.
// Each SVG: li-{slug} root, @scope style, --illos-* bridged tokens, one cycle,
// seamed keyframes, stroke-font labels in knockout chips. No <text>.
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = dirname(fileURLToPath(import.meta.url));
const W = 480, H = 320;
const C = 0.8660254, S = 0.5;
const r1 = (n) => Math.round(n * 10) / 10;
const EASE = 'cubic-bezier(.77,0,.175,1)';
const POP = 'cubic-bezier(.23,1,.32,1)';

// ---- iso projection ---------------------------------------------------------
function iso(ox, oy) {
  const P = (x, y, z = 0) => [r1(ox + (x - y) * C), r1(oy + (x + y) * S - z)];
  const d = (pts, close = true) => 'M' + pts.map((p) => p.join(' ')).join('L') + (close ? 'Z' : '');
  const face = (pts, cls) => `<path class="${cls}" d="${d(pts)}"/>`;
  // box: top + the two faces the viewer sees (+y left, +x right)
  const box = ({ x, y, z = 0, w, dp, h, t = false, cls = '' }) => {
    const k = t ? 't' : '';
    const top = [P(x, y, z + h), P(x + w, y, z + h), P(x + w, y + dp, z + h), P(x, y + dp, z + h)];
    const left = [P(x, y + dp, z), P(x + w, y + dp, z), P(x + w, y + dp, z + h), P(x, y + dp, z + h)];
    const right = [P(x + w, y, z), P(x + w, y + dp, z), P(x + w, y + dp, z + h), P(x + w, y, z + h)];
    const g = (h > 0 ? face(left, k + 'left') + face(right, k + 'right') : '') + face(top, k + 'top');
    return cls ? `<g class="${cls}">${g}</g>` : g;
  };
  const line = (pts, cls) => `<path class="${cls}" d="${d(pts.map((p) => P(...p)), false)}"/>`;
  // a circle lying in the ground plane, as an ellipse
  const disc = (x, y, z, r, cls) => {
    const [cx, cy] = P(x, y, z);
    return `<ellipse class="${cls}" cx="${cx}" cy="${cy}" rx="${r1(r * 1.2247)}" ry="${r1(r * 0.7071)}"/>`;
  };
  // a pin standing on the ground: stem + head
  const pin = (x, y, z, cls = '', t = false, hgt = 18) => {
    const [bx, by] = P(x, y, z);
    return `<g class="${cls}"><path class="e" d="M${bx} ${by}V${r1(by - hgt)}"/>` +
      `<circle class="${t ? 'thead' : 'head'}" cx="${bx}" cy="${r1(by - hgt - 4)}" r="4.5"/></g>`;
  };
  return { P, d, face, box, line, disc, pin };
}

// ---- stroke font (4×6 grid, single-line glyphs) ----------------------------
const GLYPH = {
  A: 'M0 6L0 2L2 0L4 2L4 6M0 4L4 4', C: 'M4 1L3 0L1 0L0 1L0 5L1 6L3 6L4 5',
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
const textWidth = (str, s) => (str.length * (ADV + TRACK) - TRACK) * s;
// flat label: knockout chip + stroked letters. (x,y) = chip centre.
const CAP = 7, SC = CAP / 6;
function chip(str, x, y) {
  const tw = textWidth(str, SC), w = r1(tw + 18), h = 19;
  const x0 = r1(x - w / 2), y0 = r1(y - h / 2);
  const tx = x - tw / 2, ty = y - CAP / 2;
  return `<rect class="chip" x="${x0}" y="${y0}" width="${w}" height="${h}" rx="${h / 2}"/>` +
    `<path class="ink" d="${glyphRuns(str, (gx, gy) => [tx + gx * SC, ty + gy * SC])}"/>`;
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
function shell({ slug, title, desc, cycle, css, body, h = H }) {
  const cls = `li-${slug}`;
  const id = createHash('sha256').update(`hms-panel-locator/${slug}`).digest('hex').slice(0, 12);
  const style = `@scope (svg.${cls}){` +
    `:scope{--_ground:#F5EFE4;--_ink:#24343A;--_accent:#127289;--_d:0}` +
    `@media (prefers-color-scheme: dark){:scope{--_ground:#0F2A33;--_ink:#E8E6E1;--_accent:#3FC1D4;--_d:1}}` +
    `:scope{--g:var(--illos-ground,var(--_ground));--k:var(--illos-ink,var(--_ink));--a:var(--illos-accent,var(--_accent));--d:var(--illos-d,var(--_d));` +
    `--mute:color-mix(in srgb,var(--k) 45%,var(--g));--edge:color-mix(in srgb,var(--k) 62%,var(--g));--ta:color-mix(in srgb,var(--a) 16%,var(--g))}` +
    `*{stroke-linecap:round;stroke-linejoin:round}` +
    `.top{fill:color-mix(in srgb,var(--k) calc(var(--d)*10% + (1 - var(--d))*0%),var(--g))}` +
    `.left{fill:color-mix(in srgb,var(--k) calc(var(--d)*5% + (1 - var(--d))*4%),var(--g))}` +
    `.right{fill:color-mix(in srgb,var(--k) calc(var(--d)*2% + (1 - var(--d))*9%),var(--g))}` +
    `.ttop{fill:var(--ta)}.tleft{fill:color-mix(in srgb,var(--a) 42%,var(--g))}.tright{fill:color-mix(in srgb,var(--a) 64%,var(--g))}` +
    `.top,.left,.right,.e,.head{stroke:var(--edge);stroke-width:1}` +
    `.ttop,.tleft,.tright,.ta{stroke:var(--a);stroke-width:1}` +
    `.e,.m,.d,.ink,.ta,.a2{fill:none}.m{stroke:var(--mute);stroke-width:1}.d{stroke:var(--mute);stroke-width:1;stroke-dasharray:2 4}` +
    `.a2{stroke:var(--a);stroke-width:2}.ink{stroke:var(--k);stroke-width:1}` +
    `.head{fill:var(--g)}.thead{fill:var(--a);stroke:var(--a);stroke-width:1}.dot{fill:var(--k)}.tdot{fill:var(--a)}` +
    `.chip{fill:var(--g);stroke:var(--edge);stroke-width:1}.shadow{fill:url(#${cls}-sh)}.shs{stop-color:var(--k)}` +
    `.fb{transform-box:fill-box;transform-origin:50% 50%}` +
    // transient marks rest hidden, so a reduced-motion still shows only the picture
    `.ripple,.halo,.ring,.tap,.scan{opacity:0}` +
    `@keyframes ${cls}_clock{0%{opacity:0}100%{opacity:0}}.clock{animation:${cls}_clock ${cycle}s linear}` +
    css +
    `:scope *{animation-iteration-count:infinite!important;animation-fill-mode:both!important;animation-play-state:var(--illos-play,running)!important}` +
    `@media (prefers-reduced-motion: reduce){*{animation:none!important}}` +
    `}`;
  return `<svg class="${cls}" xmlns="http://www.w3.org/2000/svg" width="${W}" height="${h}" viewBox="0 0 ${W} ${h}" fill="none" role="img" aria-labelledby="${cls}-t" aria-describedby="${cls}-d" data-illos="hms-panel-locator/${slug}" data-illos-id="${id}">` +
    `<!-- HealthMetrics Panel Locator figure "${title}" (hms-panel-locator/${slug}), ID ${id}. Silkframe line-iso. -->` +
    `<title id="${cls}-t">${title}</title><desc id="${cls}-d">${desc}</desc>` +
    `<style>${style}</style>` +
    `<defs><radialGradient id="${cls}-sh"><stop class="shs" offset="0" stop-opacity=".1"/><stop class="shs" offset="1" stop-opacity="0"/></radialGradient></defs>` +
    `<rect class="clock" width="1" height="1" opacity="0"/>` + body + `</svg>`;
}
const shadow = (I, x, y, w, dp) => {
  const [cx, cy] = I.P(x + w / 2, y + dp / 2, 0), k = (w + dp) / 2;
  return `<ellipse class="shadow" cx="${cx}" cy="${r1(cy + k * S * 0.6)}" rx="${r1(k * C * 1.05)}" ry="${r1(k * S * 0.5)}"/>`;
};
// label group: chip + dashed guide to (tx,ty). Host hides .lbl on narrow figures.
const label = (str, cx, cy, tx, ty, cls = 'lbl') =>
  `<g class="${cls}"><path class="d" d="M${cx} ${cy}L${tx} ${ty}"/>${chip(str, cx, cy)}<circle class="dot" cx="${tx}" cy="${ty}" r="1.8"/></g>`;

// ---- figures ----------------------------------------------------------------
const figs = [];

// 1 · home — tap Find panel, the map lifts off the phone
{
  const cls = 'li-home', I = iso(272, 112), cy = 5;
  let body = shadow(I, 0, 0, 74, 146);
  body += I.box({ x: 0, y: 0, w: 74, dp: 146, h: 7 });
  body += I.box({ x: 6, y: 8, z: 7, w: 62, dp: 130, h: 0 });
  const tiles = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) tiles.push([12 + c * 28, 46 + r * 26, r === 0 && c === 0]);
  body += I.line([[12, 22, 7], [62, 22, 7]], 'm') + I.line([[12, 30, 7], [44, 30, 7]], 'm');
  for (const [x, y, t] of tiles) body += t ? '' : I.box({ x, y, z: 7, w: 22, dp: 20, h: 2 });
  // the live tile, its press and the ripple it sends out
  body += `<g class="ripple fb">${I.disc(23, 56, 9, 15, 'ta')}</g>`;
  body += I.box({ x: 12, y: 46, z: 7, w: 22, dp: 20, h: 2, t: true, cls: 'tile' });
  // the map screen, hovering on dashed projections
  const mz = 62;
  body += `<g class="proj">${[[12, 46], [34, 46], [34, 66], [12, 66]].map(([x, y], i) =>
    I.line([[x, y, 9], [[-4, 50, 50, -4][i] + 0, [30, 30, 84, 84][i], mz]], 'd')).join('')}</g>`;
  body += `<g class="map">${I.box({ x: -4, y: 30, z: mz, w: 54, dp: 54, h: 3 })}` +
    I.line([[-4, 50, mz + 3], [50, 50, mz + 3]], 'm') + I.line([[20, 30, mz + 3], [20, 84, mz + 3]], 'm') +
    I.pin(32, 62, mz + 3, '', true, 14) + `</g>`;
  const [tx, ty] = I.P(12, 66, 9);
  body += label('FIND PANEL', 96, 270, tx, ty);
  const css = [
    kf(cls, 'press', [[0, tr(0, 0)], [14, tr(0, 0), EASE], [20, tr(0, 2), EASE], [28, tr(0, 0)], [100, tr(0, 0)]]),
    kf(cls, 'ripple', [[0, 'opacity:0;transform:scale(.6)'], [18, 'opacity:0;transform:scale(.6)', POP], [22, 'opacity:.6;transform:scale(.8)', POP], [48, 'opacity:0;transform:scale(1.7)'], [100, 'opacity:0;transform:scale(.6)']]),
    kf(cls, 'lift', [[0, tr(0, 0)], [24, tr(0, 0), EASE], [44, tr(0, -14)], [72, tr(0, -14), EASE], [94, tr(0, 0)], [100, tr(0, 0)]]),
    kf(cls, 'proj', [[0, 'opacity:.35'], [24, 'opacity:.35', EASE], [44, 'opacity:1'], [72, 'opacity:1', EASE], [94, 'opacity:.35'], [100, 'opacity:.35']]),
  ].join('') + `.tile{animation:${cls}_press ${cy}s linear}.ripple{animation:${cls}_ripple ${cy}s linear}` +
    `.map{animation:${cls}_lift ${cy}s linear}.proj{animation:${cls}_proj ${cy}s linear}`;
  figs.push({ slug: 'home', title: 'Open the app and tap Find panel', cycle: cy, css, body,
    desc: 'An isometric phone on its home screen. The Find panel tile, in the accent colour, presses down and sends out a ripple, and the map screen hovering above the phone lifts away from it.' });
}

// 2 · nearby — you pulse, the nearest panel answers
{
  const cls = 'li-nearby', I = iso(240, 82), cy = 5;
  let body = shadow(I, 0, 0, 160, 160);
  body += I.box({ x: 0, y: 0, w: 160, dp: 160, h: 8 });
  body += I.line([[0, 58, 8], [160, 58, 8]], 'm') + I.line([[0, 112, 8], [160, 112, 8]], 'm') +
    I.line([[64, 0, 8], [64, 160, 8]], 'm') + I.line([[124, 0, 8], [124, 160, 8]], 'm');
  const you = [86, 86, 8], near = [108, 66, 8];
  body += I.line([you, near], 'd');
  body += `<g class="halo fb">${I.disc(...you, 10, 'ink')}</g>` + I.disc(...you, 2.6, 'dot');
  for (const [x, y] of [[34, 30], [40, 132], [142, 100], [138, 26], [96, 140]]) body += I.pin(x, y, 8);
  body += `<g class="ring fb">${I.disc(...near, 9, 'ta')}</g>`;
  body += I.disc(...near, 3, 'tdot') + I.pin(...near, 'np', true);
  const [hx, hy] = I.P(...near);
  body += label('0.4 KM', 400, 64, r1(hx + 6), r1(hy - 24));
  const css = [
    kf(cls, 'halo', [[0, 'opacity:.6;transform:scale(1)', EASE], [34, 'opacity:0;transform:scale(2.2)'], [35, 'opacity:0;transform:scale(1)'], [70, 'opacity:0;transform:scale(1)', EASE], [100, 'opacity:.6;transform:scale(1)']]),
    kf(cls, 'np', [[0, tr(0, 0)], [26, tr(0, 0), EASE], [40, tr(0, -7)], [70, tr(0, -7), EASE], [86, tr(0, 0)], [100, tr(0, 0)]]),
    kf(cls, 'ring', [[0, 'opacity:0;transform:scale(.6)'], [30, 'opacity:0;transform:scale(.6)', POP], [36, 'opacity:.6;transform:scale(1)', POP], [66, 'opacity:0;transform:scale(2)'], [100, 'opacity:0;transform:scale(.6)']]),
  ].join('') + `.halo{animation:${cls}_halo ${cy}s linear}.np{animation:${cls}_np ${cy}s linear}.ring{animation:${cls}_ring ${cy}s linear}`;
  figs.push({ slug: 'nearby', title: 'Panel clinics appear on the map around you', cycle: cy, css, body,
    desc: 'An isometric map tile with panel-clinic pins. Your location pulses at the centre, then the nearest panel, 0.4 km away, rises in the accent colour and sends a ring across the ground.' });
}

// 3 · category — pick GP, the rest of the map steps back
{
  const cls = 'li-category', I = iso(240, 128), cy = 5;
  let body = shadow(I, 0, 0, 140, 140);
  body += I.box({ x: 0, y: 0, w: 140, dp: 140, h: 7 });
  body += I.line([[0, 70, 7], [140, 70, 7]], 'm') + I.line([[70, 0, 7], [70, 140, 7]], 'm');
  // category chips floating behind the map
  const cz = 46;
  body += I.box({ x: 0, y: -40, z: cz, w: 30, dp: 14, h: 3, t: true, cls: 'gp' });
  for (let i = 1; i < 4; i++) body += I.box({ x: i * 36, y: -40, z: cz, w: 30, dp: 14, h: 3 });
  const keep = [[30, 40], [100, 104], [46, 112]], drop = [[110, 34], [20, 82], [120, 70], [86, 128]];
  body += drop.map(([x, y]) => I.pin(x, y, 7, 'off')).join('');
  body += keep.map(([x, y]) => I.pin(x, y, 7, 'on', true)).join('');
  const [tx, ty] = I.P(0, -33, cz + 3);
  body += label('GP', r1(tx - 56), r1(ty - 26), tx, ty);
  const css = [
    kf(cls, 'gp', [[0, tr(0, 0)], [8, tr(0, 0), EASE], [20, tr(0, -6)], [74, tr(0, -6), EASE], [90, tr(0, 0)], [100, tr(0, 0)]]),
    kf(cls, 'off', [[0, 'opacity:1'], [20, 'opacity:1', EASE], [36, 'opacity:.15'], [74, 'opacity:.15', EASE], [90, 'opacity:1'], [100, 'opacity:1']]),
    kf(cls, 'on', [[0, tr(0, 0)], [24, tr(0, 0), EASE], [38, tr(0, -4)], [74, tr(0, -4), EASE], [90, tr(0, 0)], [100, tr(0, 0)]]),
  ].join('') + `.gp{animation:${cls}_gp ${cy}s linear}.off{animation:${cls}_off ${cy}s linear}.on{animation:${cls}_on ${cy}s linear}`;
  figs.push({ slug: 'category', title: 'Pick a category to filter the map', cycle: cy, css, body,
    desc: 'An isometric row of category chips above a map tile. The GP chip lifts in the accent colour; pins outside the category fade back, and the covered GP pins rise.' });
}

// 4 · filter — two toggles switch on, Apply presses
{
  const cls = 'li-filter', I = iso(250, 72), cy = 5;
  let body = shadow(I, 0, 40, 112, 150);
  body += `<g opacity=".35">${I.box({ x: 30, y: -10, w: 150, dp: 120, h: 6 })}${I.line([[30, 50, 6], [180, 50, 6]], 'm')}${I.line([[100, -10, 6], [100, 110, 6]], 'm')}</g>`;
  const sz = 22;
  body += I.box({ x: 0, y: 40, z: sz, w: 112, dp: 150, h: 6 });
  const tz = sz + 6;
  const rows = [60, 88, 116];
  rows.forEach((y, i) => {
    body += I.line([[12, y + 7, tz], [48, y + 7, tz]], 'm');
    const on = i < 2 ? ` sw${i}` : '';
    body += `<g class="track${on}">${I.face([I.P(64, y, tz), I.P(100, y, tz), I.P(100, y + 14, tz), I.P(64, y + 14, tz)], 'top')}</g>`;
    body += `<g class="knob${on ? ` k${i}` : ''}">${I.disc(71, y + 7, tz, 6, 'head')}</g>`;
  });
  body += I.box({ x: 40, y: 152, z: tz, w: 60, dp: 16, h: 2, t: true, cls: 'apply' });
  const [tx, ty] = I.P(100, 67, tz);
  body += label('OPEN NOW', 392, 46, tx, ty);
  const [dx, dy] = [r1(22 * C), r1(22 * S)];
  const sw = (n, a) => kf(cls, `sw${n}`, [[0, 'fill:var(--g)'], [a, 'fill:var(--g)', EASE], [a + 8, 'fill:color-mix(in srgb,var(--a) 42%,var(--g))'], [80, 'fill:color-mix(in srgb,var(--a) 42%,var(--g))', EASE], [92, 'fill:var(--g)'], [100, 'fill:var(--g)']]);
  const kn = (n, a) => kf(cls, `k${n}`, [[0, tr(0, 0)], [a, tr(0, 0), EASE], [a + 8, tr(dx, dy)], [80, tr(dx, dy), EASE], [92, tr(0, 0)], [100, tr(0, 0)]]);
  const css = [sw(0, 10), kn(0, 10), sw(1, 14), kn(1, 14),
    kf(cls, 'apply', [[0, tr(0, 0)], [40, tr(0, 0), EASE], [46, tr(0, 2), EASE], [54, tr(0, 0)], [100, tr(0, 0)]]),
  ].join('') + `.sw0 path{animation:${cls}_sw0 ${cy}s linear}.k0{animation:${cls}_k0 ${cy}s linear}` +
    `.sw1 path{animation:${cls}_sw1 ${cy}s linear}.k1{animation:${cls}_k1 ${cy}s linear}.apply{animation:${cls}_apply ${cy}s linear}`;
  figs.push({ slug: 'filter', title: 'Narrow the results with filters', cycle: cy, css, body,
    desc: 'An isometric filter sheet floats over a dimmed map. Two toggles slide on and fill with the accent colour, then the Apply button presses.' });
}

// 5 · search — a place types itself, the best match lights
{
  const cls = 'li-search', I = iso(262, 64), cy = 6, h = 300;
  let body = shadow(I, 0, 0, 120, 170);
  body += I.box({ x: 0, y: 0, w: 120, dp: 170, h: 6 });
  const z = 6;
  body += I.box({ x: 10, y: 12, z, w: 100, dp: 24, h: 3 });
  body += `<path class="ink" d="${I.d([I.P(20, 20, z + 3), I.P(26, 20, z + 3), I.P(26, 26, z + 3), I.P(20, 26, z + 3)])}"/>` +
    I.line([[26, 26, z + 3], [30, 30, z + 3]], 'ink');
  body += isoLetters(I, 'KLCC', 38, 20, z + 3, 8, (i) => `ink l${i}`);
  const rows = [52, 80, 108];
  rows.forEach((y, i) => {
    body += I.box({ x: 10, y, z, w: 100, dp: 20, h: 2, t: i === 0, cls: i === 0 ? 'best' : `row${i}` });
    body += I.line([[20, y + 10, z + 2], [i === 0 ? 70 : 60 - i * 8, y + 10, z + 2]], i === 0 ? 'a2' : 'm');
  });
  body += `<g class="tap fb">${I.disc(86, 62, z + 2, 8, 'ta')}</g>`;
  const [tx, ty] = I.P(10, 66, z + 2);
  body += label('SUGGESTIONS', 104, 244, tx, ty);
  // letters type in at the close of the loop and hold through the start
  const lt = (i) => kf(cls, `l${i}`, [[0, 'opacity:1'], [62, 'opacity:1', EASE], [68, 'opacity:0'], [72 + i * 4, 'opacity:0', POP], [77 + i * 4, 'opacity:1'], [100, 'opacity:1']]);
  const rw = (i) => kf(cls, `row${i}`, [[0, tr(0, 0)], [62 + i * 3, tr(0, 0), EASE], [70 + i * 3, tr(0, 6)], [88 + i * 3, tr(0, 6), EASE], [96, tr(0, 0)], [100, tr(0, 0)]]);
  const css = [0, 1, 2, 3].map(lt).join('') + rw(1) + rw(2) +
    kf(cls, 'best', [[0, 'opacity:1'], [62, 'opacity:1', EASE], [70, 'opacity:.35'], [90, 'opacity:.35', EASE], [96, 'opacity:1'], [100, 'opacity:1']]) +
    kf(cls, 'tap', [[0, 'opacity:0;transform:scale(.6)'], [8, 'opacity:0;transform:scale(.6)', POP], [12, 'opacity:.6;transform:scale(.9)', POP], [34, 'opacity:0;transform:scale(1.8)'], [100, 'opacity:0;transform:scale(.6)']]) +
    [0, 1, 2, 3].map((i) => `.l${i}{animation:${cls}_l${i} ${cy}s linear}`).join('') +
    `.row1{animation:${cls}_row1 ${cy}s linear}.row2{animation:${cls}_row2 ${cy}s linear}.best{animation:${cls}_best ${cy}s linear}.tap{animation:${cls}_tap ${cy}s linear}`;
  figs.push({ slug: 'search', title: 'Search a place to see matching panels', cycle: cy, css, body, h,
    desc: 'An isometric search panel. A place name types itself into the search bar letter by letter, the suggestions settle in below it, and the best match, in the accent colour, is tapped.' });
}

// 6 · clinic — the card rises, covered confirms
{
  const cls = 'li-clinic', I = iso(206, 132), cy = 5;
  let body = shadow(I, 0, 0, 150, 110);
  body += I.box({ x: 0, y: 0, w: 150, dp: 110, h: 5 });
  body += I.box({ x: 30, y: 34, z: 5, w: 44, dp: 44, h: 50 });
  // cross on the building's right face
  const fx = 74, cyy = 56, cz = 32;
  body += `<path class="a2" d="${I.d([I.P(fx, cyy - 7, cz), I.P(fx, cyy + 7, cz)], false)}${I.d([I.P(fx, cyy, cz - 7), I.P(fx, cyy, cz + 7)], false)}"/>`;
  const kz = 108;
  body += `<g class="proj">${I.line([[74, 34, 55], [92, 6, kz]], 'd')}${I.line([[74, 78, 55], [92, 56, kz]], 'd')}</g>`;
  let card = I.box({ x: 92, y: 6, z: kz, w: 84, dp: 50, h: 3 });
  card += I.line([[102, 18, kz + 3], [150, 18, kz + 3]], 'ink') + I.line([[102, 28, kz + 3], [134, 28, kz + 3]], 'm') + I.line([[102, 38, kz + 3], [140, 38, kz + 3]], 'm');
  card += `<g class="badge fb">${I.disc(162, 42, kz + 3, 8, 'tdot')}<path class="badgeck" d="${I.d([I.P(158, 42, kz + 3), I.P(161, 45, kz + 3), I.P(167, 38, kz + 3)], false)}"/></g>`;
  body += `<g class="card">${card}</g>`;
  const [tx, ty] = I.P(170, 42, kz + 3);
  body += label('COVERED', 404, 92, r1(tx + 4), ty);
  const css = [
    kf(cls, 'card', [[0, tr(0, 0)], [10, tr(0, 0), EASE], [34, tr(0, -8)], [70, tr(0, -8), EASE], [92, tr(0, 0)], [100, tr(0, 0)]]),
    kf(cls, 'badge', [[0, 'opacity:1;transform:scale(1)'], [30, 'opacity:1;transform:scale(1)', EASE], [34, 'opacity:.35;transform:scale(.92)', POP], [44, 'opacity:1;transform:scale(1)'], [100, 'opacity:1;transform:scale(1)']]),
  ].join('') + `.badgeck{fill:none;stroke:var(--g);stroke-width:2}.card{animation:${cls}_card ${cy}s linear}.badge{animation:${cls}_badge ${cy}s linear}`;
  figs.push({ slug: 'clinic', title: 'Tap a clinic to open its card', cycle: cy, css, body,
    desc: 'An isometric clinic building with its card hovering above. The card rises, and the covered badge, in the accent colour, settles in with a soft pop.' });
}

// 7 · route — the way draws itself, the destination answers
{
  const cls = 'li-route', I = iso(224, 92), cy = 6;
  let body = shadow(I, 0, 0, 170, 140);
  body += I.box({ x: 0, y: 0, w: 170, dp: 140, h: 7 });
  const z = 7;
  body += I.line([[0, 112, z], [170, 112, z]], 'm') + I.line([[0, 50, z], [170, 50, z]], 'm') + I.line([[96, 0, z], [96, 140, z]], 'm');
  const route = [[22, 112, z], [96, 112, z], [96, 50, z], [128, 50, z]];
  body += I.line(route, 'd');
  body += `<path class="a2 way" pathLength="100" d="${I.d(route.map((p) => I.P(...p)), false)}"/>`;
  body += I.disc(22, 112, z, 3, 'dot');
  body += `<g class="dest">${I.box({ x: 120, y: 18, z, w: 28, dp: 28, h: 24 })}${I.pin(134, 32, z + 24, '', true, 14)}</g>`;
  const [tx, ty] = I.P(22, 112, z);
  body += label('ROUTE', 70, 270, tx, r1(ty + 4));
  const css = [
    kf(cls, 'way', [[0, 'stroke-dashoffset:0;opacity:1'], [56, 'stroke-dashoffset:0;opacity:1', EASE], [64, 'stroke-dashoffset:0;opacity:0'], [65, 'stroke-dashoffset:100;opacity:0'], [68, 'stroke-dashoffset:100;opacity:1', EASE], [94, 'stroke-dashoffset:0;opacity:1'], [100, 'stroke-dashoffset:0;opacity:1']]),
    kf(cls, 'dest', [[0, tr(0, -6), EASE], [16, tr(0, 0)], [86, tr(0, 0), EASE], [94, tr(0, 0), EASE], [100, tr(0, -6)]]),
  ].join('') + `.way{stroke-dasharray:100 100;animation:${cls}_way ${cy}s linear}.dest{animation:${cls}_dest ${cy}s linear}`;
  figs.push({ slug: 'route', title: 'Get directions in one tap', cycle: cy, css, body,
    desc: 'An isometric map. A route in the accent colour draws along the streets from your location to the clinic, and the clinic lifts as the route arrives.' });
}

// 8 · counter — the e-card is scanned, the check confirms
{
  const cls = 'li-counter', I = iso(218, 170), cy = 5;
  let body = shadow(I, 0, 0, 150, 64);
  body += I.box({ x: 0, y: 0, w: 150, dp: 64, h: 22 });
  const kz = 112;
  body += `<g class="proj">${I.line([[30, 20, 22], [20, -10, kz]], 'd')}${I.line([[120, 44, 22], [110, 46, kz]], 'd')}</g>`;
  let card = I.box({ x: 20, y: -10, z: kz, w: 96, dp: 56, h: 3 });
  const tz = kz + 3;
  // QR: deterministic modules on the card's top face, one merged path
  let qr = '';
  const seed = 'HMS-PANEL-LOCATOR';
  for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) {
    const finder = (r < 2 && c < 2) || (r < 2 && c > 4) || (r > 4 && c < 2);
    const on = finder || seed.charCodeAt((r * 7 + c) % seed.length) % 3 === 0;
    if (!on) continue;
    const x = 30 + c * 5, y = -2 + r * 5;
    qr += I.d([I.P(x, y, tz), I.P(x + 4, y, tz), I.P(x + 4, y + 4, tz), I.P(x, y + 4, tz)]);
  }
  card += `<path class="qr" d="${qr}"/>`;
  card += I.line([[74, 2, tz], [106, 2, tz]], 'ink') + I.line([[74, 12, tz], [98, 12, tz]], 'm') + I.line([[74, 22, tz], [102, 22, tz]], 'm');
  card += `<g class="scan">${I.line([[28, -6, tz], [28, 42, tz]], 'a2')}</g>`;
  card += `<g class="ok fb">${I.disc(96, 36, tz, 7, 'tdot')}<path class="okck" d="${I.d([I.P(92, 36, tz), I.P(95, 39, tz), I.P(100, 33, tz)], false)}"/></g>`;
  body += `<g class="card">${card}</g>`;
  const [tx, ty] = I.P(20, -10, tz);
  body += label('E-CARD', r1(tx - 64), r1(ty + 6), tx, ty);
  const [sx, sy] = [r1(38 * C), r1(38 * S)];
  const css = [
    kf(cls, 'card', [[0, tr(0, 0)], [6, tr(0, 0), EASE], [20, tr(0, -6)], [80, tr(0, -6), EASE], [94, tr(0, 0)], [100, tr(0, 0)]]),
    kf(cls, 'scan', [[0, `opacity:0;${tr(0, 0)}`], [18, `opacity:0;${tr(0, 0)}`, EASE], [22, `opacity:1;${tr(0, 0)}`, EASE], [46, `opacity:1;${tr(sx, sy)}`, EASE], [50, `opacity:0;${tr(sx, sy)}`], [100, `opacity:0;${tr(0, 0)}`]]),
    kf(cls, 'ok', [[0, 'opacity:0;transform:scale(.92)'], [48, 'opacity:0;transform:scale(.92)', POP], [56, 'opacity:1;transform:scale(1)'], [84, 'opacity:1;transform:scale(1)', EASE], [92, 'opacity:0;transform:scale(.92)'], [100, 'opacity:0;transform:scale(.92)']]),
  ].join('') + `.qr{fill:var(--k);opacity:.6}.okck{fill:none;stroke:var(--g);stroke-width:2}` +
    `.card{animation:${cls}_card ${cy}s linear}.scan{animation:${cls}_scan ${cy}s linear}.ok{animation:${cls}_ok ${cy}s linear}`;
  figs.push({ slug: 'counter', title: 'Show your e-card at the counter', cycle: cy, css, body,
    desc: 'An isometric e-card hovers above the clinic counter. It lifts, a scanner line in the accent colour sweeps across its QR code, and a check in the accent colour confirms.' });
}

const manifest = [];
for (const f of figs) {
  const svg = shell(f);
  writeFileSync(join(OUT, `${f.slug}.svg`), svg);
  manifest.push({ slug: f.slug, bytes: Buffer.byteLength(svg), cycle: f.cycle });
}
writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(manifest.map((m) => `${m.slug} ${m.bytes}B ${m.cycle}s`).join('\n'));
