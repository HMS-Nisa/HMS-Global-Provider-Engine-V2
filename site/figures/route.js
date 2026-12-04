/**
 * Route: a rounded map plate whose face carries a grid of road grooves, a
 * lattice of flat dots at the crossings, a larger bright dot for "you" at the
 * near-left crossing, and four map pins standing at four other crossings. The
 * pointer picks the nearest pin, and the route from you to it lights crossing
 * by crossing along the grooves, along x first and then y: each dot on the
 * route goes bright on its own tween, delayed by its hop count from you, and
 * the dots off it go dim with the same stagger; the pin turns bright when the
 * route reaches it. At rest the route to pin 1 is lit. The slider is the delay
 * per hop, in ms.
 *
 * The pattern: one of many, as Riffle. Tweens, a stagger by distance from
 * "you", and a hit test against the pins' rest footprints, which never move.
 */
const {
  Cam, facing, fit, hull, open, poly, proj, ringAt, rings, rrect, run, seg,
  tdone, tset, tval, tween, disposer, flatDot, mk, place, pointer, put, register, solid,
} = HL;

const W = 130, D = 110, T = 4, PR = 10, PB = 2;
const XS = [15, 40, 65, 90, 115], YS = [14.5, 41.5, 68.5, 95.5];
/** "You": the near-left crossing, by column and row. */
const YOU = [0, 3];
/** Pins 1 to 4, by column and row: none on your row or on the far column, so no route runs under another pin. Pin 1 is the rest route's end. */
const PINS = [[2, 2], [4, 0], [3, 1], [1, 0]];
const NECK = 8, H = 11;

const between = (v, a, b) => v >= Math.min(a, b) && v <= Math.max(a, b);
/** Hops from you to crossing (i, j) along the grooves: x first, then y. */
const hops = (i, j) => Math.abs(i - YOU[0]) + Math.abs(j - YOU[1]);
/** Whether crossing (i, j) lies on the route to pin k: along your row to the pin's column, then up that column. */
const onRoute = (i, j, k) => {
  const [px, py] = PINS[k];
  return (j === YOU[1] && between(i, YOU[0], px)) || (i === px && between(j, py, YOU[1]));
};
/** A circle of radius r about (x, y), as a ring. */
const disc = (x, y, r, n) => rrect(x - r, y - r, x + r, y + r, r, n);


/**
 * A map pin on a face at height z, its head's centre h above (x, y): a ball on
 * a cone that tapers to a point on the face. A ball's outline is a circle on
 * screen, so the silhouette is the hull of that circle and the point; the hole
 * through the head is the one crease.
 *
 * Its proportions are Lucide's map-pin, the icon on the page's chips: head
 * radius 8, point 12 below its centre, hole radius 3. Taller pins keep the
 * head from growing past the map, so they draw out a little longer.
 */
function mapPin(P, x, y, z, h) {
  const r = Math.min(h * 0.55, 3.2 + h * 0.18), c = P(x, y, z + h);
  const e = P(x + r * Math.SQRT1_2, y - r * Math.SQRT1_2, z + h), rs = Math.hypot(e[0] - c[0], e[1] - c[1]);
  const ball = [], hole = [];
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * 2 * Math.PI, u = Math.cos(a), v = Math.sin(a);
    ball.push([c[0] + rs * u, c[1] + rs * v]);
    hole.push([c[0] + rs * 0.38 * u, c[1] + rs * 0.38 * v]);
  }
  return { sil: poly(hull(ball.concat([P(x, y, z)]))), crease: poly(hole) };
}

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let step = value;
  const C = Cam(45, 0.5, 1.66);
  fit(C, [[0, 0, 0], [W, D, 0], [W, 0, 0], [0, D, 0], [0, 0, T + H + 6]], 200, 166);
  const P = proj(C), front = facing(C);

  const g = mk("g", {}, svg);
  // The plate: a large round, so its rings are built with more steps than rings() gives.
  const pr = rrect(0, 0, W, D, PR, 10), pi = rrect(PB, PB, W - PB, D - PB, PR - PB, 10);
  put(solid(g), { sil: poly(hull(ringAt(P, pr, 0).concat(ringAt(P, pr, T)))), crease: open(ringAt(P, run(pi, front), T)) });
  // The grooves lie on the face, after the plate and before everything that stands on it.
  const grooves = XS.map((x) => seg(P(x, 5, T), P(x, D - 5, T))).concat(YS.map((y) => seg(P(5, y, T), P(W - 5, y, T)))).join("");
  mk("path", { d: grooves, class: "nf lo dash" }, g);
  // The route itself: one line along the grooves, drawn as far as the lit crossings reach.
  const line = mk("path", { class: "nf" }, g);
  let lineKey = "";

  // The lattice: one flat dot per crossing that holds neither you nor a pin.
  const isPin = (i, j) => PINS.findIndex(([a, b]) => a === i && b === j);
  const dots = [];
  for (let j = 0; j < YS.length; j++) for (let i = 0; i < XS.length; i++) {
    if ((i === YOU[0] && j === YOU[1]) || isPin(i, j) >= 0) continue;
    const el = flatDot(g, C, 1.3, "dot off");
    place(el, P(XS[i], YS[j], T));
    // Each tween starts on its rest value, so the route to pin 1 is lit before the first frame.
    dots.push({ i, j, h: hops(i, j), el, tw: tween(onRoute(i, j, 0) ? 1 : 0), lit: 0 });
  }
  const you = flatDot(g, C, 2.4, "dot");
  place(you, P(XS[YOU[0]], YS[YOU[1]], T));

  // The pins, appended by ascending x + y so each is painted in front of the one behind it.
  const pins = PINS.map(([i, j], k) => ({ k, h: hops(i, j), foot: P(XS[i], YS[j], T + NECK), el: null, tw: tween(k === 0 ? 1 : 0), on: false }));
  for (const p of pins.slice().sort((a, b) => XS[PINS[a.k][0]] + YS[PINS[a.k][1]] - XS[PINS[b.k][0]] - YS[PINS[b.k][1]])) {
    p.el = solid(g);
    put(p.el, mapPin(P, XS[PINS[p.k][0]], YS[PINS[p.k][1]], T, H));
  }

  /** The lit state a tween's value stands for: 0 off, 1 medium, 2 bright. */
  const state = (v) => (v < 0.25 ? 0 : v < 0.75 ? 1 : 2);
  function paint(now) {
    let moving = false;
    for (const d of dots) {
      const s = state(tval(d.tw, now));
      if (s !== d.lit) { d.lit = s; d.el.classList.toggle("off", s === 0); d.el.classList.toggle("m", s === 1); }
      if (!tdone(d.tw, now)) moving = true;
    }
    for (const p of pins) {
      const on = tval(p.tw, now) >= 0.5;
      if (on !== p.on) { p.on = on; p.el.sil.classList.toggle("hi", on); }
      if (!tdone(p.tw, now)) moving = true;
    }
    drawLine();
    return moving;
  }
  let act = -1, cur = 0;
  /** The crossings from you to pin k, in hop order: along your row to the pin's column, then up it. */
  function path(k) {
    const [px, py] = PINS[k], out = [];
    for (let i = YOU[0]; i !== px; i += Math.sign(px - YOU[0])) out.push([i, YOU[1]]);
    for (let j = YOU[1]; j !== py; j += Math.sign(py - YOU[1])) out.push([px, j]);
    out.push([px, py]);
    return out;
  }
  /** Draws the route to the current pin up to the first crossing not yet lit; the pin's own crossing waits for the pin. */
  function drawLine() {
    const pts = path(cur);
    let n = 1;
    for (; n < pts.length; n++) {
      const [i, j] = pts[n], d = dots.find((q) => q.i === i && q.j === j);
      if (d ? d.lit === 0 : !pins[cur].on) break;
    }
    const key = cur + ":" + n;
    if (key === lineKey) return;
    lineKey = key;
    line.setAttribute("d", n < 2 ? "" : open(pts.slice(0, n).map(([i, j]) => P(XS[i], YS[j], T))));
  }
  const B = register(stage, (_dt, now) => paint(now));
  bag.add(B.unregister);

  /** Runs the route to pin k; -1 is rest, which runs it to pin 1. The stagger spreads out from you, a hop at a time. */
  function choose(k) {
    if (k !== act) { act = k; read.textContent = k < 0 ? "rest" : `pin ${k + 1} · ${pins[k].h} hops`; }
    const to = k < 0 ? 0 : k;
    if (to === cur) return;
    cur = to;
    const now = performance.now();
    for (const d of dots) tset(d.tw, onRoute(d.i, d.j, to) ? 1 : 0, now, d.h * step);
    for (const p of pins) tset(p.tw, p.k === to ? 1 : 0, now, p.k === to ? p.h * step : 0);
    B.wake();
  }
  read.textContent = "rest";
  paint(performance.now());

  /** The pin whose rest footprint is nearest the pointer: they never move, so this is the hit test. */
  const hit = ([x, y]) => pins.reduce((a, p) => (Math.hypot(p.foot[0] - x, p.foot[1] - y) < Math.hypot(a.foot[0] - x, a.foot[1] - y) ? p : a)).k;

  bag.add(pointer(stage, { move: (p) => choose(hit(p)), leave: () => choose(-1) }));
  bag.add(() => svg.replaceChildren());

  return {
    set: (v) => { step = v; },
    destroy: bag.dispose,
  };
}

hairline({
  name: "route",
  means: "A map plate with four pins: the pointer picks one, and the route to it from you lights up hop by hop along the roads.",
  rules: [1, 2, 4, 6],
  range: [25, 50, 90],
  tour: [[306, 165], [218, 121], [245, 166], null],
  mount,
});
