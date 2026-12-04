/**
 * Reach: a rounded map plate with a flat dot at its centre, you, nine pins at
 * varied distances from it, and a dashed ring on the plate's face around the
 * dot. The pointer's screen x scrubs the ring's radius on a spring: left is
 * small, right is large. Pins inside the ring stand at full height, pins
 * outside sink to stubs, each on its own spring; the pin nearest the ring's
 * edge on the inside takes the bright stroke. The slider is the ring's largest
 * radius. The read-out is the radius in km.
 *
 * The pattern: a continuous field. One spring for where the pointer is, one
 * per pin for its height, a hit test on the pointer's x alone (which nothing
 * draws), and a rest that already has the ring half out and five pins up.
 */
const {
  Cam, circ, clamp, facing, fit, hull, lerp, poly, prism, proj, rings, spring, stepS, flatDot, mk, place, pointer, put, register, disposer, solid,
} = HL;

const W = 136, H = 116, CX = W / 2, CY = H / 2, PB = 4;
const RMIN = 15, UP = 11, STUB = 5;
const RING = circ(1, 56);

/** The nine pins: distance from you and bearing, so the plate reads as a map and not a dial. */
const PINS = [[10, 130], [16, 330], [21, 60], [25, 250], [29, 160], [36, 300], [43, 110], [49, 200], [55, 20]]
  .map(([d, a]) => ({ d, x: CX + d * Math.cos((a * Math.PI) / 180), y: CY + d * Math.sin((a * Math.PI) / 180) }))
  .sort((a, b) => a.x + a.y - (b.x + b.y));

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
  let RMAX = value;
  const restR = () => clamp(lerp(RMIN, RMAX, 0.5), RMIN, RMAX);

  const C = Cam(45, 0.5, 1.68);
  fit(C, [[0, 0, -PB], [W, H, -PB], [W, 0, 0], [0, H, 0], [CX, CY, UP + 6]], 200, 166);
  const P = proj(C), front = facing(C);

  const g = mk("g", {}, svg);
  const [pr, pi] = rings(0, 0, W, H, 10, 1.8);
  put(solid(g), prism(P, front, pr, pi, -PB, 0));
  // you, flat on the face, and the reach ring round you: both before the pins, which stand on them
  place(flatDot(g, C, 1.8, "dot m"), P(CX, CY, 0));
  const ringEl = mk("path", { class: "dash nf" }, g);

  // pins, already in paint order: the ones outside the reach stay short
  const pins = PINS.map((p) => ({ ...p, sp: spring(STUB, { eps: 0.03 }), el: solid(g), drawn: NaN }));
  function drawPin(p) {
    const h = Math.max(STUB, p.sp.x);
    if (h === p.drawn) return;
    p.drawn = h;
    put(p.el, mapPin(P, p.x, p.y, 0, h));
  }

  const rs = spring(restR(), { eps: 0.02 });
  let drawnR = NaN;
  function drawRing() {
    const r = rs.x;
    if (r === drawnR) return;
    drawnR = r;
    ringEl.setAttribute("d", poly(RING.map((q) => P(CX + q.u * r, CY + q.v * r, 0))));
  }

  const B = register(stage, (dt) => {
    let m = stepS(rs, dt);
    drawRing();
    for (const p of pins) { if (stepS(p.sp, dt)) m = true; drawPin(p); }
    return m;
  });
  bag.add(B.unregister);

  // The hit test is the pointer's x against the stage's width, never the ring on screen.
  let px = null;
  function retarget() {
    const r = px === null ? restR() : lerp(RMIN, RMAX, clamp((px - 80) / 240, 0, 1));
    rs.t = r;
    // choices read the ring's target, not its position: the bright pin is the farthest one still inside
    let bright = null;
    for (const p of pins) {
      const inside = p.d <= r;
      p.sp.t = inside ? UP : STUB;
      if (inside && (!bright || p.d > bright.d)) bright = p;
    }
    for (const p of pins) p.el.sil.classList.toggle("hi", p === bright);
    read.textContent = px === null ? "rest" : `${(r / 20).toFixed(1)} km`;
    B.wake();
  }
  retarget();
  for (const p of pins) { p.sp.x = p.sp.t; }
  rs.x = rs.t;

  bag.add(pointer(stage, {
    move: (p) => { px = p[0]; retarget(); },
    leave: () => { px = null; retarget(); },
  }));
  bag.add(() => svg.replaceChildren());

  return {
    set: (v) => { RMAX = v; retarget(); },
    destroy: bag.dispose,
  };
}

hairline({
  name: "reach",
  means: "A map plate: the pointer widens the reach ring round you, and the pins inside it stand up.",
  rules: [1, 3, 5, 8],
  range: [36, 46, 56],
  tour: [[133, 166], [267, 166], [200, 166], null],
  mount,
});
