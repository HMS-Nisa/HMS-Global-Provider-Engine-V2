// Step 2 — the map: the blue you-dot, panel pins drop in around you.
import { g, rr, ln, cx, pin, txt } from './_kit.js?v=4';

export default function draw(root) {
  const x = 52, y = 30, w = 296, h = 240;
  root.appendChild(rr(x, y, w, h, 18, 'f-soft'));
  root.appendChild(rr(x, y, w, h, 18, 'f-ln'));
  // roads (faint)
  root.appendChild(ln(x + 20, y + 70, x + w - 30, y + 40, 'f-rd'));
  root.appendChild(ln(x + 40, y + h - 20, x + w - 60, y + 90, 'f-rd'));
  root.appendChild(ln(x + w - 80, y + 20, x + w - 50, y + h - 30, 'f-rd'));

  // panel pins (always shown)
  const pts = [[x + 70, y + 70], [x + w - 80, y + 66], [x + w - 70, y + 150], [x + 80, y + 170], [x + 150, y + 60], [x + 200, y + 190]];
  pts.forEach((pt) => root.appendChild(pin(pt[0], pt[1], 11)));

  // you-dot (focal), centred
  root.appendChild(g('f-foc', [cx(x + w / 2, y + h / 2, 7, 'f-you')]));
  root.appendChild(txt(x + w / 2, y + h / 2 + 30, 'You', 'f-lab sm', 'middle'));
}
