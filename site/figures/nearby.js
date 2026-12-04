/**
 * Nearby: a rounded map plate with two dashed roads across its face, seven
 * panel pins standing on it, and a flat dot for the member. The pointer is
 * projected onto the face, the dot follows it on a spring, and each pin's
 * height springs toward a value that falls off with its distance to the dot:
 * near panels stand tall, far ones stay short. The nearest pin takes the
 * bright stroke. At rest the dot is parked off-centre and the pins already
 * read as a dune of nearness. The slider is the falloff radius, in world units.
 *
 * The pattern: a continuous field, as Terrain. Springs, a falloff by distance,
 * a hit test on the face plane (which never moves), and a designed rest.
 */
const {
  Cam, clamp, facing, fit, hull, open, poly, proj, ringAt, rrect, run, unproj,
  spring, stepS, flatDot, mk, place, pointer, put, register, disposer, solid,
} = HL;

const W = 130, D = 110, T = 4, PR = 10, PB = 2;
const HMIN = 6, HMAX = 16, KM = 40;
const REST = [82, 60];
/** The seven panels, in paint order (ascending x + y, far corner first). */
const PINS = [[24, 18], [64, 14], [42, 60], [22, 92], [108, 30], [90, 52], [100, 90]];
/** Two roads crossing the face, as world polylines. */
const ROADS = [
  [[3, 40], [38, 34], [82, 50], [127, 42]],
  [[52, 3], [58, 38], [46, 74], [60, 107]],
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

/** The share of full height at u radii from the dot: 1 → .31 at 42% → .09 at the edge and beyond. */
const falloff = (u) =>
  u <= 0 ? 1 : u <= 0.417 ? 1 - (u / 0.417) * 0.6875 : u <= 1 ? 0.3125 - ((u - 0.417) / 0.583) * 0.2185 : 0.094;

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  const C = Cam(45, 0.5, 1.68);
  fit(C, [[0, 0, 0], [W, D, 0], [W, 0, 0], [0, D, 0], [0, 0, T + HMAX + 7]], 200, 166);
  const P = proj(C), front = facing(C);
  let R = value, over = null;

  const g = mk("g", {}, svg);
  // The plate: a large round, so its rings are built with more steps than rings() gives.
  const pr = rrect(0, 0, W, D, PR, 10), pi = rrect(PB, PB, W - PB, D - PB, PR - PB, 10);
  const plate = solid(g);
  const sil = poly(hull(ringAt(P, pr, 0).concat(ringAt(P, pr, T))));
  put(plate, { sil, crease: open(ringAt(P, run(pi, front), T)) });
  // The roads lie on the face, after the plate and before the pins that cover them.
  for (const road of ROADS) mk("path", { d: open(road.map(([x, y]) => P(x, y, T))), class: "nf lo dash" }, g);

  // The member: a flat dot on the face, moved in the paint order to just before the first pin nearer than it.
  const dot = flatDot(g, C, 2, "dot m");
  const dx = spring(REST[0]), dy = spring(REST[1]);
  let dotKey = NaN;

  const pins = PINS.map(([x, y], i) => ({ i, x, y, el: solid(g), sp: spring(0, { eps: 0.04 }), drawn: NaN }));

  /** Each pin's target height from the member's position, and which pin is nearest. */
  function heights(at) {
    let near = 0, best = Infinity;
    for (const p of pins) {
      const d = Math.hypot(p.x - at[0], p.y - at[1]);
      p.sp.t = HMIN + (HMAX - HMIN) * falloff(d / R);
      if (d < best) { best = d; near = p.i; }
    }
    return [near, best];
  }
  const [restNear] = heights(REST);
  for (const p of pins) p.sp.x = p.sp.t;
  let near = restNear;

  function drawPin(p) {
    const h = Math.max(1, p.sp.x);
    if (h === p.drawn) return;
    p.drawn = h;
    put(p.el, mapPin(P, p.x, p.y, T, h));
  }
  function drawDot() {
    const key = dx.x + dy.x;
    if (key === dotKey) return;
    dotKey = key;
    place(dot, P(dx.x, dy.x, T));
    const k = pins.findIndex((p) => p.x + p.y > key);
    const before = k < 0 ? null : pins[k].el.g;
    if (dot.nextSibling !== before) g.insertBefore(dot, before);
  }
  function light() {
    for (const p of pins) p.el.sil.classList.toggle("hi", p.i === near);
  }

  const B = register(stage, (dt) => {
    let m = stepS(dx, dt);
    if (stepS(dy, dt)) m = true;
    for (const p of pins) { if (stepS(p.sp, dt)) m = true; drawPin(p); }
    drawDot();
    return m;
  });
  bag.add(B.unregister);

  function retarget() {
    const at = over || REST;
    dx.t = at[0]; dy.t = at[1];
    const [n, d] = heights(at);
    near = n;
    light();
    read.textContent = over ? `pin ${n + 1} · ${(d / KM).toFixed(1)}` : "rest";
    B.wake();
  }
  light();

  bag.add(pointer(stage, {
    move: (p) => {
      const [x, y] = unproj(C, p[0], p[1], T);
      over = [clamp(x, 4, W - 4), clamp(y, 4, D - 4)];
      retarget();
    },
    leave: () => { over = null; retarget(); },
  }));
  bag.add(() => svg.replaceChildren());

  return {
    set: (v) => { R = v; retarget(); },
    destroy: bag.dispose,
  };
}

hairline({
  name: "nearby",
  means: "Panels on a map stand taller the nearer they are to you; the nearest is bright.",
  rules: [1, 3, 5, 9],
  range: [30, 50, 80],
  tour: [[116, 168], [238, 144], [274, 182], null],
  mount,
});
