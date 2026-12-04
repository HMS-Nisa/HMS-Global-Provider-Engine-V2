/**
 * Clinic: a rounded map plate with five pins standing on its back two-thirds,
 * and along its near edge a tray of five thin cards, one per pin, in the same
 * left-to-right order. The pin nearest the pointer goes bright and lifts, and
 * its card rises out of the tray and straightens, while the neighbouring cards
 * part a little, staggered outwards. At rest the first card is half risen and
 * its pin is bright. The slider is the card's lift.
 *
 * The pattern: one of many. Tweens, a stagger by distance, a hit test on the
 * pins' resting positions (which never move), and a rest that is a composition.
 */
const {
  Cam, facing, fillet, fit, hull, lerp, open, poly, proj, rad, ringAt, rings, rrect, run, seg,
  tdone, tset, tval, tween, disposer, flatDot, mk, place, pointer, prism, put, register, solid,
} = HL;

const W = 152, D = 92, PT = 4, CW = 26, CH = 22, GAP = 4, TK = 1.5, CY = D - 7;
const REST = -12, PART = 2, PIN_H = 10, PIN_LIFT = 4, STEP = 40, REACH = 30;
const PINS = [[12, 52], [30, 35], [72, 42], [82, 20], [138, 42]];
const N = PINS.length, X0 = (W - (N * CW + (N - 1) * GAP)) / 2;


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

/** Card i shifted dx, leaning th degrees (negative leans back) and lifted: its paths. */
function pose(P, i, shape, th, lift, dx) {
  const x0 = X0 + i * (CW + GAP) + dx, s = Math.sin(rad(th)), c = Math.cos(rad(th));
  const w = (u, v) => P(x0 + u, CY + v * s, v * c + lift);
  const wb = (u, v) => P(x0 + u, CY + v * s - TK * c, v * c + TK * s + lift);
  return {
    back: poly(shape.map((p) => wb(p[0], p[1]))),
    face: poly(shape.map((p) => w(p[0], p[1]))),
    lines: seg(w(4, 15), w(CW - 6, 15)) + seg(w(4, 10.5), w(CW - 11, 10.5)),
  };
}

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let L = value;

  // Fitted with the tallest card raised to the slider's far end, so nothing leaves the frame.
  const C = Cam(45, 0.5, 1.62);
  fit(C, [[0, 0, -PT], [W, D, -PT], [W, 0, -PT], [0, D, -PT], [W / 2, CY, CH + 20], [PINS[1][0], PINS[1][1], PIN_H + PIN_LIFT + 6]], 200, 166);
  const P = proj(C), front = facing(C);

  const g = mk("g", {}, svg);
  const [pr, pi] = rings(0, 0, W, D, 7, 2);
  put(solid(g), prism(P, front, pr, pi, -PT, 0));

  // Pins, appended by ascending x + y so the nearer cover the farther; a dim dot marks each one's spot.
  const pins = PINS.map((p, i) => ({ i, p, z: tween(0), drawn: NaN }))
    .sort((a, b) => a.p[0] + a.p[1] - b.p[0] - b.p[1]);
  for (const q of pins) {
    q.dot = flatDot(g, C, 0.9, "dot off");
    q.el = solid(g);
  }
  pins.sort((a, b) => a.i - b.i);
  const centre = pins.map((q) => P(q.p[0], q.p[1], PIN_H / 2));

  // Cards, left to right; the lip of the tray is painted last, in front of their feet.
  const shape = fillet([[0, 0], [CW, 0], [CW, CH], [0, CH]], [1.2, 1.2, 2.4, 2.4]);
  const cards = [];
  for (let i = 0; i < N; i++) {
    const grp = mk("g", {}, g);
    const back = mk("path", { class: "lo" }, grp), face = mk("path", { class: "sil" }, grp);
    const lines = mk("path", { class: "nf lo" }, grp);
    cards.push({ back, face, lines, a: tween(REST), z: tween(0), dx: tween(0), drawn: "" });
  }
  const [lr, li] = rings(1, D - 4.5, W - 1, D - 2.5, 1, 0.6);
  put(solid(g), prism(P, front, lr, li, 0, 3));

  function drawPin(q, now) {
    const lift = tval(q.z, now);
    if (lift === q.drawn) return;
    q.drawn = lift;
    put(q.el, mapPin(P, q.p[0], q.p[1], lift, PIN_H));
  }
  function drawCard(cd, i, now) {
    const th = tval(cd.a, now), lift = tval(cd.z, now), dx = tval(cd.dx, now), key = th + "," + lift + "," + dx;
    if (key === cd.drawn) return;
    cd.drawn = key;
    const q = pose(P, i, shape, th, lift, dx);
    cd.back.setAttribute("d", q.back);
    cd.face.setAttribute("d", q.face);
    cd.lines.setAttribute("d", q.lines);
  }
  pins.forEach((q) => place(q.dot, P(q.p[0], q.p[1], 0)));

  const B = register(stage, (_dt, now) => {
    let moving = false;
    pins.forEach((q) => { drawPin(q, now); if (!tdone(q.z, now)) moving = true; });
    cards.forEach((cd, i) => { drawCard(cd, i, now); if (!tdone(cd.a, now) || !tdone(cd.z, now) || !tdone(cd.dx, now)) moving = true; });
    return moving;
  });
  bag.add(B.unregister);

  let act = -1;
  /** Picks clinic a (-1 is rest: card 1 half risen, pin 1 bright). The stagger spreads out from the pin picked, or the one let go. */
  function setActive(a, force) {
    if (a === act && !force) return;
    const now = performance.now(), from = a >= 0 ? a : act < 0 ? 0 : act;
    act = a;
    cards.forEach((cd, i) => {
      const delay = Math.abs(i - from) * STEP;
      const on = i === a, half = a < 0 && i === 0;
      tset(cd.a, on ? 0 : half ? lerp(REST, 0, 0.5) : REST, now, delay);
      tset(cd.z, on ? L : half ? L * 0.5 : 0, now, delay);
      tset(cd.dx, a < 0 || on ? 0 : i < a ? -PART : PART, now, delay);
      tset(pins[i].z, on ? PIN_LIFT : 0, now, delay);
      pins[i].el.sil.classList.toggle("hi", on || half);
    });
    read.textContent = a < 0 ? "rest" : `clinic ${a + 1}`;
    B.wake();
  }

  /** The pin whose resting centre is nearest the pointer, within reach; -1 outside. */
  function hit([x, y]) {
    let best = -1, bd = REACH;
    centre.forEach((c, i) => { const d = Math.hypot(c[0] - x, c[1] - y); if (d < bd) { bd = d; best = i; } });
    return best;
  }

  setActive(-1, true);
  bag.add(pointer(stage, { move: (p) => setActive(hit(p)), leave: () => setActive(-1) }));
  bag.add(() => svg.replaceChildren());

  return {
    set: (v) => { L = v; setActive(act, true); },
    destroy: bag.dispose,
  };
}

hairline({
  name: "clinic",
  means: "Five pins on a map, five cards in a tray: pick a pin and its clinic card rises out of the tray.",
  rules: [1, 2, 5, 8],
  range: [8, 14, 20],
  tour: [[120, 120], [237, 142], [160, 121], null],
  mount,
});
