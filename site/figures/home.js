/**
 * Home: a phone lying flat on the desk. Across the top of its screen lies the
 * e-card strip, a low plate; under it stand four quick-access tiles in a
 * 2 × 2. The tile under the pointer sinks as if pressed, on the 700ms lift
 * curve, and its neighbours give a little, staggered by their distance from
 * it. At rest the first tile, Find panel, stands a touch prouder than the
 * others and is the one bright mark: the one to press. The slider is the
 * press depth, in world units.
 *
 * The pattern: one of many. Tweens, a stagger by distance, and a hit test on
 * each tile's resting top, so a tile sinking out from under the pointer cannot
 * flip the choice.
 */
const {
  Cam, clamp, facing, fit, hull, poly, prism, proj, rings, seg, unproj,
  tdone, tset, tval, tween, disposer, mk, pointer, put, reflect, register, solid,
} = HL;

const W = 64, L = 124, T = 5, R = 8; // the slab: width, length, thickness, corner
const SX = 7, SY = 11, SW = 50, SH = 14, ST = 1.5; // the e-card strip
const TILE = 22, GAP = 6, TX = 7, TY = 33; // the tile grid
const H0 = 4, PROUD = 5.5, FLOOR = 0.6, STEP = 45;
const SHARE = [1, 0.5, 0.25]; // how much of the press a tile takes: pressed, beside it, across from it
const PIN = 9; // the map pin standing on the Find panel tile: its head's height above the tile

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
  let depth = value;

  // The camera is fitted to the slab with the proud tile standing, its most extreme pose.
  const C = Cam(45, 0.5, 1.9);
  fit(C, [[0, 0, 0], [W, L, 0], [W, 0, 0], [0, L, 0], [0, 0, T + PROUD], [TX + TILE / 2, TY + TILE / 2, T + PROUD + PIN + 5]], 200, 166);
  const P = proj(C), front = facing(C);

  const g = mk("g", {}, svg);
  // back to front: the mirror, the slab, the earpiece slit and the strip at the far end, then the tiles by x + y
  const [body, bezel] = rings(0, 0, W, L, R, 2.2);
  reflect(svg, g, P, front, body, 0, 14);
  put(solid(g), prism(P, front, body, bezel, 0, T));
  mk("path", { d: seg(P(24, 6, T), P(40, 6, T)), class: "nf lo" }, g);
  const [strip, stripIn] = rings(SX, SY, SX + SW, SY + SH, 3, 1.2);
  put(solid(g), prism(P, front, strip, stripIn, T, T + ST));

  const tiles = [];
  for (let i = 0; i < 4; i++) {
    const col = i % 2, row = Math.floor(i / 2);
    const x0 = TX + col * (TILE + GAP), y0 = TY + row * (TILE + GAP);
    const [ring, inner] = rings(x0, y0, x0 + TILE, y0 + TILE, 4, 1.2);
    const h0 = i === 0 ? PROUD : H0;
    tiles.push({ col, row, cx: x0 + TILE / 2, cy: y0 + TILE / 2, h0, ring, inner, h: tween(h0), el: solid(g), drawn: NaN });
  }
  tiles[0].el.sil.classList.add("hi");
  // Find panel says what it is with the thing it finds: a map pin standing on the tile, pressed down with it.
  const pin = solid(tiles[0].el.g);

  // A tile whose tween has landed keeps its paths.
  function draw(t, h) {
    if (h === t.drawn) return;
    t.drawn = h;
    put(t.el, prism(P, front, t.ring, t.inner, T, T + h));
    if (t === tiles[0]) put(pin, mapPin(P, t.cx, t.cy, T + h, PIN));
  }

  const B = register(stage, (_dt, now) => {
    let moving = false;
    for (const t of tiles) { draw(t, tval(t.h, now)); if (!tdone(t.h, now)) moving = true; }
    return moving;
  });
  bag.add(B.unregister);

  let act = -1;
  /** Retargets every tile for the press on tile `act`, spreading out from `from`: the tile pressed, or the one let go. */
  function apply(from) {
    const now = performance.now();
    tiles.forEach((t, i) => {
      const d = Math.hypot(t.col - tiles[from].col, t.row - tiles[from].row);
      const share = d === 0 ? SHARE[0] : d < 1.2 ? SHARE[1] : SHARE[2];
      const h = act < 0 ? t.h0 : i === act ? clamp(H0 - depth, FLOOR, H0) : clamp(t.h0 - depth * share, FLOOR, t.h0);
      tset(t.h, h, now, d * STEP);
      t.el.sil.classList.toggle("hi", act < 0 ? i === 0 : i === act);
    });
    read.textContent = act < 0 ? "rest" : `tile ${act + 1}`;
    B.wake();
  }
  function setActive(a) {
    if (a === act) return;
    const from = a >= 0 ? a : act;
    act = a;
    apply(from);
  }

  /** The tile whose RESTING top holds the pointer, each tested on its own plane; the gaps go to the nearest. -1 outside the grid. */
  function hit([sx, sy]) {
    let best = -1, bd = TILE / 2 + GAP / 2;
    tiles.forEach((t, i) => {
      const [x, y] = unproj(C, sx, sy, T + t.h0);
      const d = Math.max(Math.abs(x - t.cx), Math.abs(y - t.cy));
      if (d <= bd) { bd = d; best = i; }
    });
    return best;
  }

  bag.add(pointer(stage, { move: (p) => setActive(hit(p)), leave: () => setActive(-1) }));
  bag.add(() => svg.replaceChildren());

  return {
    set: (v) => { depth = v; if (act >= 0) apply(act); },
    destroy: bag.dispose,
  };
}

hairline({
  name: "home",
  means: "A phone on the desk: the quick-access tile under the pointer sinks as if pressed, and its neighbours give a little.",
  rules: [1, 2, 5, 8],
  range: [1.5, 3, 4],
  tour: [[205, 136], [205, 176], [243, 158], null],
  mount,
});
