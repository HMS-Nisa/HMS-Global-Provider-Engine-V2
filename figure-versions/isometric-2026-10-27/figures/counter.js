/**
 * Counter: a clinic reception counter with a card reader on its top, a gate
 * beside the reader, and a member card lying on the desk in front. The
 * pointer's distance to the reader, measured on the desk plane, drives the
 * card on a spring: it slides toward the reader and climbs onto the counter,
 * and seats against the reader when the pointer is near. Seated, the gate bar
 * lifts on a tween and its silhouette is bright; otherwise the reader's slot
 * is the bright mark. The slider is the bar's lift.
 *
 * The pattern: a continuous field for where (the spring on the card's travel)
 * and a discrete choice for whether (the tween on the bar), with the hit test
 * on the ground plane, which never moves.
 */
const {
  Cam, clamp, facing, fit, lerp, prism, proj, rings, seg, unproj,
  spring, stepS, tween, tset, tval, tdone,
  disposer, flatDot, mk, place, pointer, put, register, solid,
} = HL;

// the counter, the reader on its top, the gate beside it, and the card's two poses
const CW = 140, CD = 40, CH = 14;
const RX0 = 50, RY0 = 3, RW = 22, RD = 16, RH = 8;
const GX = [92, 114], GY = 8, GW = 5, GH = 22, BAR = [90, 121, 13, 16], BT = 2, BZ = 3; // the bar rides on the posts' near faces, BZ above the counter at rest
const KW = 30, KD = 20, KT = 1.5;
const START = [40, 56], SEAT = [RX0 + RW / 2 - KW / 2, RY0 + RD];
const REST_F = 0.33, NEAR = 16, FAR = 100;
/** The e-card's code: a 4 × 4 block of dots on the card's left half, 1 medium and 0 dim, its corners set like a QR's finders. */
const CODE = [[1, 0, 1, 1], [0, 1, 0, 1], [1, 1, 0, 0], [1, 0, 1, 1]], CODE_X = 5, CODE_Y = 4.5, CODE_P = 3.4;

const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
/** The card at travel f: it slides along the desk, and climbs onto the counter just before its leading edge meets the front face. */
const poseAt = (f) => [lerp(START[0], SEAT[0], f), lerp(START[1], SEAT[1], f), CH * smooth((f - 0.34) / 0.13)];

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let lift = value, over = null, seated = false;

  // fitted to the card's far pose and the bar at its highest lift, so nothing leaves the frame
  const C = Cam(45, 0.5, 2.2);
  const far = poseAt(0);
  fit(C, [
    [0, 0, 0], [CW, 0, 0], [0, CD, 0], [CW, CD, CH], [0, 0, CH],
    [far[0], far[1] + KD, 0], [far[0] + KW, far[1] + KD, 0], [BAR[0], BAR[2], CH + GH + 1],
  ], 200, 166);
  const P = proj(C), front = facing(C);
  const g = mk("g", {}, svg);

  // back to front: the counter, the reader with its slot, the two posts, the bar, then the card
  const [cr, ci] = rings(0, 0, CW, CD, 6, 2);
  put(solid(g), prism(P, front, cr, ci, 0, CH));
  const [rr, ri] = rings(RX0, RY0, RX0 + RW, RY0 + RD, 2, 0.8);
  put(solid(g), prism(P, front, rr, ri, CH, CH + RH));
  const sz = CH + RH, sx0 = RX0 + 3, sx1 = RX0 + RW - 3, sy = RY0 + RD / 2;
  const slot = mk("path", {
    d: seg(P(sx0, sy - 1, sz), P(sx1, sy - 1, sz)) + seg(P(sx0, sy + 1, sz), P(sx1, sy + 1, sz)),
    class: "nf hi",
  }, g);
  for (const x of GX) {
    const [pr, pi] = rings(x, GY, x + GW, GY + GW, 1.5, 0.7);
    put(solid(g), prism(P, front, pr, pi, CH, CH + GH));
  }
  const [br, bi] = rings(BAR[0], BAR[2], BAR[1], BAR[3], 1.5, 0.6), bar = solid(g);
  const [kr, ki] = rings(0, 0, KW, KD, 3, 1);
  const kg = mk("g", {}, g), plate = solid(kg);
  const code = [];
  CODE.forEach((row, j) => row.forEach((on, i) => code.push({ u: CODE_X + i * CODE_P, v: CODE_Y + j * CODE_P, el: flatDot(kg, C, 0.85, on ? "dot m" : "dot off") })));

  let barDrawn = NaN, cardDrawn = NaN;
  function drawBar(h) {
    if (h === barDrawn) return;
    barDrawn = h;
    put(bar, prism(P, front, br, bi, CH + BZ + h, CH + BZ + BT + h));
  }
  function drawCard(f) {
    if (f === cardDrawn) return;
    cardDrawn = f;
    const [cx, cy, cz] = poseAt(f), Pc = (x, y, z) => P(x + cx, y + cy, z + cz);
    put(plate, prism(Pc, front, kr, ki, 0, KT));
    for (const d of code) place(d.el, Pc(d.u, d.v, KT));
  }

  const sp = spring(REST_F), rise = tween(0);
  const B = register(stage, (dt, now) => {
    const moving = stepS(sp, dt);
    drawCard(sp.x);
    drawBar(tval(rise, now));
    return moving || !tdone(rise, now);
  });
  bag.add(B.unregister);

  // the hit test lives on the desk plane: the pointer's distance to the ground point under the reader's top
  const anchor = unproj(C, ...P(RX0 + RW / 2, sy, sz), 0);

  function setSeated(s) {
    if (s === seated) return;
    seated = s;
    tset(rise, s ? lift : 0, performance.now(), 0);
    bar.sil.classList.toggle("hi", s);
    slot.classList.toggle("hi", !s);
    slot.classList.toggle("lo", s);
  }
  function retarget() {
    if (!over) {
      sp.t = REST_F;
      setSeated(false);
      read.textContent = "rest";
    } else {
      const d = Math.hypot(over[0] - anchor[0], over[1] - anchor[1]);
      const f = clamp(1 - (d - NEAR) / (FAR - NEAR), 0, 1);
      sp.t = f;
      setSeated(d < NEAR);
      read.textContent = d < NEAR ? "scanned" : f.toFixed(1);
    }
    B.wake();
  }

  bag.add(pointer(stage, {
    move: (p) => { over = unproj(C, p[0], p[1], 0); retarget(); },
    leave: () => { over = null; retarget(); },
  }));
  bag.add(() => svg.replaceChildren());

  return {
    set: (v) => { lift = v; if (seated) { tset(rise, lift, performance.now(), 0); B.wake(); } },
    destroy: bag.dispose,
  };
}

hairline({
  name: "counter",
  means: "A clinic counter: bring the pointer to the reader and the member card slides up to it; seated, the gate bar lifts.",
  rules: [1, 4, 8, 9],
  range: [6, 10, 14],
  tour: [[50, 60], [200, 137], [310, 160], null],
  mount,
});
