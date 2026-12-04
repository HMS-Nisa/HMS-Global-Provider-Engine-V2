/**
 * Lens: a rounded map plate with three dashed roads and eight pins, and a loupe
 * lying over it. The loupe follows the pointer on a spring, its centre clamped
 * to the plate; the pins inside its ring rise to full height on springs, the
 * one nearest its centre takes the bright stroke, and the rest sink back to
 * stubs. At rest the loupe is parked over the upper-left of the plate with two
 * pins risen under it. The slider is the lens radius, in world units.
 *
 * The pattern: a continuous field, picked on the ground plane, which never
 * moves; pins are chosen against the spring's target, never its position. The
 * handle is the loupe's one filled part and is moved in the paint order by its
 * depth; the ring has no fill, so nothing it crosses is hidden wrongly.
 */
const {
  Cam, circ, clamp, facing, fit, hull, mk, open, poly, prism, proj, put, ringAt, rings,
  unproj, spring, stepS, pointer, register, disposer, solid,
} = HL;

const W = 130, H = 110, T = 4, OV = 8; // the plate, its thickness, how far the ring may overhang it
const STUB = 5, TALL = 13; // pin heights at rest and under the lens
const HANDLE = 0.8, HW = 1.8, RIM = 2.4, RZ = 3.5; // the handle's length as a share of the ring's radius, and half width (Lucide's search icon: about 0.75, as thin as the rim); the rim's width; the ring's height
const REST = [34, 52];
/** Eight pins, in paint order: ascending x + y, far to near. */
const PINS = [[26, 44], [70, 20], [50, 56], [14, 96], [100, 36], [58, 92], [88, 70], [116, 90]];
/** Three roads across the face, each a point of the plate at t in [0, 1]. */
const ROADS = [
  (t) => [4 + t * (W - 8), 30 + 22 * Math.sin(t * 3.1) + 14 * t],
  (t) => [38 + 20 * Math.sin(t * 2.6) + 12 * t, 4 + t * (H - 8)],
  (t) => [4 + t * (W - 8), 96 - 70 * t + 9 * Math.sin(t * 5)],
];

/** A ring moved to (x, y). */
const at = (ring, x, y) => ring.map((q) => ({ u: q.u + x, v: q.v + y, nu: q.nu, nv: q.nv }));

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
  let R = value;

  // Fitted to the plate with the loupe at its widest, in each corner it can reach, so nothing leaves the frame.
  const C = Cam(45, 0.5, 1.66);
  fit(C, [[0, 0, -T], [W, 0, -T], [0, H, -T], [W, H, -T], [-8, 26, 0], [26, -8, 0], [138, 84, 0], [104, 118, 0], [W + OV + 34 * HANDLE, 8, RZ], [W + OV + 34 * HANDLE, H - 8, RZ], [60, 50, TALL + 6]], 200, 166);
  const P = proj(C), front = facing(C);

  const g = mk("g", {}, svg);
  const [pr, pi] = rings(0, 0, W, H, 8, 1.8);
  put(solid(g), prism(P, front, pr, pi, -T, 0));
  // the roads: dashed grooves on the face, before everything that covers them
  for (const road of ROADS) {
    const pts = [];
    for (let i = 0; i <= 16; i++) { const [x, y] = road(i / 16); pts.push(P(x, y, 0)); }
    mk("path", { d: open(pts), class: "nf dash" }, g);
  }
  // the pins, each in its own group so the loupe can be moved between them
  const pins = PINS.map(([x, y], i) => {
    const grp = mk("g", {}, g);
    return { i, x, y, key: x + y, grp, el: solid(grp), sp: spring(STUB, { eps: 0.03 }), drawn: NaN };
  });
  // the loupe: a ring with its handle running out to +x, toward the viewer's right, as a magnifier is held
  const lg = mk("g", {}, g);
  const ring = mk("path", { class: "nf sil" }, lg), hole = mk("path", { class: "nf lo" }, lg);
  const handle = solid(lg);
  const lx = spring(REST[0]), ly = spring(REST[1]);
  let outer, inner, hx = NaN, hy = NaN, lk = -1;
  const shape = () => { outer = circ(R, 40); inner = circ(R - RIM, 40); hx = NaN; };
  shape();

  function drawLens() {
    const x = lx.x, y = ly.x;
    if (x === hx && y === hy) return;
    hx = x; hy = y;
    const o = at(outer, x, y);
    ring.setAttribute("d", poly(hull(ringAt(P, o, 0).concat(ringAt(P, o, RZ)))));
    hole.setAttribute("d", poly(ringAt(P, at(inner, x, y), RZ)));
    // the handle starts inside the rim, so it reads as one piece with it, and is painted over the rim's near side
    const [hr, hi] = rings(x + R - RIM, y - HW, x + R + R * HANDLE, y + HW, HW, 0.7);
    put(handle, prism(P, front, hr, hi, 0, RZ));
    // the loupe's depth: after the pins behind its handle, before the ones in front
    const key = x + y + R + (R * HANDLE) / 3, k = pins.filter((p) => p.key < key).length;
    if (k !== lk) { lk = k; if (k === 0) pins[0].grp.before(lg); else pins[k - 1].grp.after(lg); }
  }
  function drawPin(p) {
    const h = Math.max(p.sp.x, STUB);
    if (h === p.drawn) return;
    p.drawn = h;
    put(p.el, mapPin(P, p.x, p.y, 0, h));
  }

  const B = register(stage, (dt) => {
    let m = stepS(lx, dt);
    if (stepS(ly, dt)) m = true;
    for (const p of pins) { if (stepS(p.sp, dt)) m = true; drawPin(p); }
    drawLens();
    return m;
  });
  bag.add(B.unregister);

  let over = null, bright = -1;
  /** Aims the loupe at the pointer, or the parking spot, and picks the pins by the aim, never by where the loupe is now. */
  function retarget() {
    const c = over ?? REST;
    lx.t = clamp(c[0], R - OV, W - R + OV);
    ly.t = clamp(c[1], R - OV, H - R + OV);
    let best = -1, bd = Infinity;
    for (const p of pins) {
      const d = Math.hypot(p.x - lx.t, p.y - ly.t), inside = d < R;
      p.sp.t = inside ? TALL : STUB;
      if (inside && d < bd) { bd = d; best = p.i; }
    }
    if (best !== bright) {
      bright = best;
      for (const p of pins) p.el.sil.classList.toggle("hi", p.i === best);
    }
    read.textContent = over && best >= 0 ? `pin ${best + 1}` : "rest";
    B.wake();
  }
  retarget();
  for (const p of pins) p.sp.x = p.sp.t; // the rest pose is already settled

  bag.add(pointer(stage, {
    move: (p) => { over = unproj(C, p[0], p[1], 0); retarget(); },
    leave: () => { over = null; retarget(); },
  }));
  bag.add(() => svg.replaceChildren());

  return {
    set: (v) => { R = v; shape(); retarget(); },
    destroy: bag.dispose,
  };
}

hairline({
  name: "lens",
  means: "A loupe slides over a map of pins: the ones inside its ring stand up, and the one nearest its centre is bright.",
  rules: [1, 3, 5, 6],
  range: [16, 24, 34],
  tour: [[253, 163], [184, 187], [214, 212], null],
  mount,
});
