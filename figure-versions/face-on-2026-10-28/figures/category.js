// Step 3 — the category chip bar; choosing GP re-filters the pins on the map.
import { g, rr, ln, cx, pin, txt } from './_kit.js?v=4';

export default function draw(root) {
  const x = 40, y = 26, w = 320;
  // chip bar (dominant, across the top)
  const chips = ['GP', 'Dental', 'Specialist', 'Hospital'];
  let cxp = x;
  chips.forEach((c, i) => {
    const cw = c.length * 7.2 + 22;
    const sel = i === 0;
    root.appendChild(rr(cxp, y, cw, 26, 13, sel ? 'f-ln f-acc' : 'f-ln f-thin'));
    root.appendChild(txt(cxp + cw / 2, y + 17, c, sel ? 'f-lab accent sm' : 'f-lab sm', 'middle'));
    cxp += cw + 8;
  });

  // map below
  const my = y + 40, mh = 206;
  root.appendChild(rr(x, my, w, mh, 16, 'f-soft'));
  root.appendChild(rr(x, my, w, mh, 16, 'f-ln'));
  root.appendChild(ln(x + 20, my + 60, x + w - 20, my + 30, 'f-rd'));
  root.appendChild(ln(x + 60, my + mh - 16, x + w - 40, my + 80, 'f-rd'));
  root.appendChild(cx(x + w / 2, my + mh / 2 + 10, 6, 'f-you'));

  // all pins (before) vs GP-only pins (after)
  const all = [[x + 60, my + 50], [x + 150, my + 40], [x + w - 70, my + 60], [x + 90, my + 150], [x + w - 90, my + 150], [x + 200, my + 170]];
  const gp = [[x + 60, my + 50], [x + w - 90, my + 150], [x + 200, my + 170]];
  const b4 = g('f-b4'); all.forEach((p) => b4.appendChild(pin(p[0], p[1], 11, 'f-ln f-thin')));
  const af = g('f-aft'); gp.forEach((p) => af.appendChild(pin(p[0], p[1], 12, 'f-ln f-acc')));
  root.appendChild(b4);
  root.appendChild(af);
}
