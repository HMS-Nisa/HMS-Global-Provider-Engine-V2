// Step 7 — Directions: a route draws from you to the clinic; Maps / Waze.
import { E, g, rr, ln, cx, txt, pin } from './_kit.js?v=4';

export default function draw(root) {
  const x = 52, y = 26, w = 296, h = 198;
  root.appendChild(rr(x, y, w, h, 16, 'f-soft'));
  root.appendChild(rr(x, y, w, h, 16, 'f-ln'));
  // faint cross-streets
  root.appendChild(ln(x + 20, y + 120, x + w - 20, y + 150, 'f-rd'));
  root.appendChild(ln(x + 120, y + 16, x + 150, y + h - 16, 'f-rd'));

  // endpoints
  const ax = x + 46, ay = y + h - 40;        // you
  const bx = x + w - 60, by = y + 56;         // clinic
  // the route (draws on after)
  const d = `M${ax} ${ay} L${ax} ${y + 110} L${x + 150} ${y + 110} L${x + 150} ${by} L${bx} ${by}`;
  root.appendChild(E('path', { d, class: 'f-ln f-acc f-route', style: '--len:520' }));

  root.appendChild(cx(ax, ay, 6, 'f-you'));
  root.appendChild(txt(ax, ay + 18, 'You', 'f-lab sm', 'middle'));
  root.appendChild(g('f-foc', [pin(bx, by, 12, 'f-ln f-acc')]));

  // Directions button + Maps / Waze chips
  root.appendChild(rr(x + 16, y + h - 2 + 8, 110, 26, 13, 'f-ln f-acc'));
  root.appendChild(txt(x + 71, y + h + 19, 'Directions', 'f-lab accent sm', 'middle'));
  root.appendChild(rr(x + 140, y + h + 6, 54, 26, 13, 'f-ln f-thin'));
  root.appendChild(txt(x + 167, y + h + 19, 'Maps', 'f-lab sm', 'middle'));
  root.appendChild(rr(x + 202, y + h + 6, 54, 26, 13, 'f-ln f-thin'));
  root.appendChild(txt(x + 229, y + h + 19, 'Waze', 'f-lab sm', 'middle'));
}
