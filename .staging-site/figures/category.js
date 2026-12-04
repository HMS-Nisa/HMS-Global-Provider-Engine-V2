/**
 * Category: a rounded map plate with a rail of five tabs standing along its
 * far edge, two dashed roads across its face, and nine panel pins scattered on
 * it, each pin belonging to one tab. The tab under the pointer slides forward
 * and lifts, and takes the bright stroke; its pins stand to full height while
 * the others sink to stubs, each on the 700ms lift curve, staggered by its
 * distance from the chosen tab in tab pitches. At rest the first tab is
 * forward with its three pins up. The slider is the stagger, in ms.
 *
 * The pattern: one of many, as Riffle. Tweens, a stagger by distance, and a
 * hit test on a static band along the tabs' rest positions, so a tab sliding
 * out from under the pointer cannot flip the choice.
 */
const {
  Cam, circ, facing, fit, hull, open, poly, prism, proj, ringAt, rings, rrect, run,
  tdone, tset, tval, tween, disposer, mk, pointer, put, register, solid,
} = HL;

const W = 130, D = 110, T = 4, PR = 10, PB = 2;
const TW = [18, 14, 22, 16, 20], GAP = 4, TD = 8, TH = 5, TY = 6, PITCH = 22;
const FWD = 6, LIFT = 3, STUB = 5;
/** The nine pins: x, y, full height, and the tab that owns them (3, 2, 2, 1, 1). */
const PINS = [
  [24, 40, 12, 0], [48, 76, 10, 0], [18, 96, 13, 0],
  [72, 34, 9, 1], [106, 60, 11, 1],
  [44, 50, 14, 2], [92, 98, 8, 2],
  [114, 30, 10, 3],
  [68, 102, 12, 4],
];
const COUNT = TW.map((_, i) => PINS.filter((p) => p[3] === i).length);
/** Two roads crossing the face, as world polylines, clear of the rail. */
const ROADS = [
  [[3, 46], [36, 40], [80, 56], [127, 48]],
  [[58, 20], [64, 46], [52, 80], [64, 107]],
];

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

/** Tab i's rest footprint along the far edge: the widths differ, so the row is not uniform. */
const tabX = [];
for (let i = 0, x = (W - TW.reduce((a, b) => a + b) - GAP * (TW.length - 1)) / 2; i < TW.length; i++) {
  tabX.push(x);
  x += TW[i] + GAP;
}
const tabCX = (i) => tabX[i] + TW[i] / 2;

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let stag = value;
  // Fitted with a tab lifted and the tallest pin standing, so nothing leaves the frame in any pose.
  const C = Cam(45, 0.5, 1.64);
  fit(C, [[0, 0, 0], [W, D, 0], [W, 0, 0], [0, D, 0], [tabCX(4), TY, T + TH + LIFT], [44, 50, T + 20]], 200, 166);
  const P = proj(C), front = facing(C);

  const g = mk("g", {}, svg);
  // The plate: a large round, so its rings are built with more steps than rings() gives.
  const pr = rrect(0, 0, W, D, PR, 10), pi = rrect(PB, PB, W - PB, D - PB, PR - PB, 10);
  put(solid(g), {
    sil: poly(hull(ringAt(P, pr, 0).concat(ringAt(P, pr, T)))),
    crease: open(ringAt(P, run(pi, front), T)),
  });
  // The roads lie on the face, after the plate and before anything standing on it.
  for (const road of ROADS) mk("path", { d: open(road.map(([x, y]) => P(x, y, T))), class: "nf lo dash" }, g);

  // Tabs and pins share one paint order: ascending x + y of their rest centres, far corner first.
  const parts = [];
  TW.forEach((w, i) => parts.push({ tab: i, x: tabCX(i), s: tabCX(i) + TY + TD / 2, tw: tween(i === 0 ? 1 : 0), drawn: NaN }));
  PINS.forEach(([x, y, h, owner]) => parts.push({
    owner, x, y, h, s: x + y,
    tw: tween(owner === 0 ? h : STUB), drawn: NaN,
  }));
  parts.sort((a, b) => a.s - b.s);
  for (const q of parts) q.el = solid(g);

  /** Tab q at share v of its slide: forward by FWD · v, lifted by LIFT · v. */
  function drawTab(q, v) {
    if (v === q.drawn) return;
    q.drawn = v;
    const y0 = TY + FWD * v, z0 = T + LIFT * v;
    const [ring, crease] = rings(tabX[q.tab], y0, tabX[q.tab] + TW[q.tab], y0 + TD, 2.4, 0.9);
    put(q.el, prism(P, front, ring, crease, z0, z0 + TH));
  }
  /** Pin q standing h high on the face. */
  function drawPin(q, h) {
    if (h === q.drawn) return;
    q.drawn = h;
    put(q.el, mapPin(P, q.x, q.y, T, h));
  }
  const draw = (q, now) => (q.tab === undefined ? drawPin : drawTab)(q, tval(q.tw, now));

  const B = register(stage, (_dt, now) => {
    let moving = false;
    for (const q of parts) { draw(q, now); if (!tdone(q.tw, now)) moving = true; }
    return moving;
  });
  bag.add(B.unregister);

  // The hit band: a strip along the RESTING rail, in its own (s, r) coordinates. It never moves, and nothing draws it.
  const cen = TW.map((_, i) => P(tabCX(i), TY + TD / 2, T + TH / 2));
  const c0 = cen[0], c4 = cen[cen.length - 1];
  const dir = [c4[0] - c0[0], c4[1] - c0[1]], L = Math.hypot(dir[0], dir[1]), BAND = 20, END = 18;
  /** The tab whose rest centre is nearest the point's screen x, while the point is in the band; -1 elsewhere. */
  function hit([x, y]) {
    const qx = x - c0[0], qy = y - c0[1];
    const s = (qx * dir[0] + qy * dir[1]) / L, r = (qx * dir[1] - qy * dir[0]) / L;
    if (Math.abs(r) > BAND || s < -END || s > L + END) return -1;
    let best = 0;
    cen.forEach((c, i) => { if (Math.abs(c[0] - x) < Math.abs(cen[best][0] - x)) best = i; });
    return best;
  }

  let act = -1;
  /** Chooses tab a (-1 returns to rest, which shows tab 1). The stagger spreads out from the tab chosen, or the one let go. */
  function setActive(a) {
    if (a === act) return;
    const now = performance.now(), from = a >= 0 ? a : Math.max(act, 0), show = a >= 0 ? a : 0;
    act = a;
    for (const q of parts) {
      const dist = q.tab === undefined ? Math.abs(q.x - tabCX(from)) / PITCH : Math.abs(q.tab - from);
      const delay = dist * stag;
      if (q.tab === undefined) tset(q.tw, q.owner === show ? q.h : STUB, now, delay);
      else { tset(q.tw, q.tab === show ? 1 : 0, now, delay); q.el.sil.classList.toggle("hi", q.tab === show); }
    }
    read.textContent = a < 0 ? "rest" : `tab ${a + 1} · ${COUNT[a]}`;
    B.wake();
  }
  for (const q of parts) { draw(q, performance.now()); if (q.tab === 0) q.el.sil.classList.add("hi"); }
  read.textContent = "rest";

  // Outside the band the last choice stands; leaving the stage returns to rest.
  bag.add(pointer(stage, {
    move: (p) => { const h = hit(p); if (h >= 0) setActive(h); },
    leave: () => setActive(-1),
  }));
  bag.add(() => svg.replaceChildren());

  return {
    set: (v) => { stag = v; },
    destroy: bag.dispose,
  };
}

hairline({
  name: "category",
  means: "Five tabs along a map: the one under the pointer comes forward and only its pins stand up.",
  rules: [1, 2, 8, 10],
  range: [20, 40, 70],
  tour: [[201, 105], [250, 130], [302, 156], null],
  mount,
});
