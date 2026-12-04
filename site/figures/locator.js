/**
 * Locator: a phone lying flat on the desk, its upper face a map. On the map, a
 * rail of four tabs across the top, seven pins standing at irregular places,
 * and a flat dot for "you". The pointer is projected onto the map's face and the
 * dot follows it on a spring; each pin's height springs toward a value that
 * falls off with distance to the pointer, and the nearest pin takes the bright
 * stroke. At rest the dot is parked low-centre and the pins stand in a dune.
 * The read-out names the nearest pin and its distance in km. The slider is the
 * falloff radius, in world units.
 *
 * The pattern: a continuous field, as Terrain. Springs, a falloff by distance,
 * and a hit test on the map's plane, which never moves.
 */
const {
  Cam, circ, clamp, facing, fit, hull, open, poly, prism, proj, rings, ringAt, rrect, run, unproj,
  spring, stepS, flatDot, mk, place, pointer, put, register, disposer, solid, reflect,
} = HL;

const PW = 70, PL = 136, PT = 5, PR = 9;                              // the phone: width, length, thickness, corner
const MX0 = 4, MY0 = 9, MX1 = PW - 4, MY1 = PL - 9, MZ = 1;           // the map plate on its face, 62 × 118 × 1
const HMIN = 5, HMAX = 18, KM = 40;                                   // a pin's heights; world units per km
const PINS = [[14, 34], [50, 30], [28, 56], [58, 66], [18, 84], [44, 96], [30, 118]];
const REST_H = [7, 5, 9, 6, 10, 14, 8];                               // the dune at rest: pin 6, nearest "you", is the peak
const YOU = [35, 100];                                                // where "you" is parked at rest
const TABS = [[7, 14], [22, 12.5], [37, 12.5], [52, 12.5]];           // each tab's far corner; the first stands a little forward
const ROADS = [
  [[10, 26], [24, 50], [22, 82], [38, 112], [60, 122]],
  [[6, 72], [30, 66], [48, 46], [64, 38]],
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

/** The share of the lift at u radii from the pointer: 1 → .31 at 42% → .09 at the edge and beyond. */
const falloff = (u) =>
  u <= 0 ? 1 : u <= 0.417 ? 1 - (u / 0.417) * 0.6875 : u <= 1 ? 0.3125 - ((u - 0.417) / 0.583) * 0.2185 : 0.094;

/** A ring moved to (x, y); the normals come along. */
const at = (ring, x, y) => ring.map((q) => ({ ...q, u: q.u + x, v: q.v + y }));

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  const C = Cam(45, 0.5, 2.5);
  fit(C, [
    [0, 0, -PT], [PW, PL, -PT], [PW, 0, -PT], [0, PL, -PT], [0, 0, 0], [PW, PL, 0],
    [PINS[0][0], PINS[0][1], MZ + HMAX + 7], [PINS[6][0], PINS[6][1], MZ + HMAX + 7],
  ], 200, 166);
  const P = proj(C), front = facing(C);
  let R = value, over = null;

  const g = mk("g", {}, svg);
  // The phone, then the map plate on its face: a large round, so its rings get more steps.
  const phone = rrect(0, 0, PW, PL, PR, 10), phoneIn = rrect(2, 2, PW - 2, PL - 2, PR - 2, 10);
  reflect(svg, g, P, front, phone, -PT, 10);
  put(solid(g), prism(P, front, phone, phoneIn, -PT, 0));
  const [mr, mi] = rings(MX0, MY0, MX1, MY1, 6, 1.4);
  put(solid(g), prism(P, front, mr, mi, 0, MZ));
  // Two roads grooved into the map, before anything that stands on it.
  let roads = null;
  for (const r of ROADS) roads = mk("path", { d: open(r.map(([x, y]) => P(x, y, MZ))), class: "nf dash" }, g);

  // Everything standing on the map, tabs and pins alike, is appended by depth: back to front.
  const parts = [];
  for (const [x0, y0] of TABS) {
    const [ring, inner] = rings(x0, y0, x0 + 11, y0 + 6, 2, 0.7);
    parts.push({ depth: x0 + y0 + 8.5, tab: [ring, inner] });
  }
  const pins = PINS.map(([x, y], i) => ({ x, y, i, h0: REST_H[i], depth: x + y, sp: spring(REST_H[i], { eps: 0.04 }), drawn: NaN }));
  parts.push(...pins);
  parts.sort((a, b) => a.depth - b.depth);
  for (const p of parts) {
    p.el = solid(g);
    if (p.tab) put(p.el, prism(P, front, p.tab[0], p.tab[1], MZ, MZ + 3));
  }

  // "You": a flat dot on the map, moved in the paint order so the pins in front of it still cover it.
  const you = flatDot(g, C, 2, "dot");
  const sx = spring(YOU[0]), sy = spring(YOU[1]);
  let youDrawn = [NaN, NaN];
  function order([x, y]) {
    let prev = roads;
    for (const p of parts) if (p.depth < x + y) prev = p.el.g;
    prev.after(you);
  }

  function drawPin(p) {
    const h = Math.max(3, p.sp.x);
    if (h === p.drawn) return;
    p.drawn = h;
    put(p.el, mapPin(P, p.x, p.y, MZ, h));
  }

  const B = register(stage, (dt) => {
    let m = false;
    for (const p of pins) { if (stepS(p.sp, dt)) m = true; drawPin(p); }
    if (stepS(sx, dt)) m = true;
    if (stepS(sy, dt)) m = true;
    if (sx.x !== youDrawn[0] || sy.x !== youDrawn[1]) { youDrawn = [sx.x, sy.x]; place(you, P(sx.x, sy.x, MZ)); }
    return m;
  });
  bag.add(B.unregister);

  /** Retargets everything from the pointer's point on the map, or from the parked "you" at rest. */
  function retarget() {
    const q = over || YOU;
    let near = 0, best = Infinity;
    for (const p of pins) {
      const d = Math.hypot(p.x - q[0], p.y - q[1]);
      if (d < best) { best = d; near = p.i; }
      p.sp.t = over ? HMIN + (HMAX - HMIN) * falloff(d / R) : p.h0;
    }
    for (const p of pins) p.el.sil.classList.toggle("hi", p.i === near);
    sx.t = q[0]; sy.t = q[1];
    order(q);
    read.textContent = over ? `pin ${near + 1} · ${(best / KM).toFixed(1)}` : "rest";
    B.wake();
  }
  retarget();

  // The hit test is the map's own plane, under the rail of tabs, which never moves.
  bag.add(pointer(stage, {
    move: (p) => {
      const w = unproj(C, p[0], p[1], MZ);
      over = [clamp(w[0], MX0 + 3, MX1 - 3), clamp(w[1], 24, MY1 - 3)];
      retarget();
    },
    leave: () => { over = null; retarget(); },
  }));
  bag.add(() => svg.replaceChildren());

  return {
    set: (v) => { R = v; if (over) retarget(); },
    destroy: bag.dispose,
  };
}

hairline({
  name: "locator",
  means: "A phone whose face is a map: the pins near the pointer rise, and the nearest one is bright.",
  rules: [1, 3, 5, 6],
  range: [25, 40, 65],
  tour: [[287, 145], [152, 156], [120, 196], null],
  mount,
});
