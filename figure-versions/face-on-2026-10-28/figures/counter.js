// Step 8 — the e-card / QR at reception (resolves the physical-counter drift).
import { E, g, rr, ln, cx, txt, phone } from './_kit.js?v=4';

export default function draw(root) {
  // reception counter behind the phone
  root.appendChild(ln(40, 232, 360, 232, 'f-ln f-thin'));
  root.appendChild(rr(60, 232, 70, 26, 4, 'f-dim'));
  root.appendChild(rr(276, 210, 46, 22, 5, 'f-ln f-thin'));           // card reader
  root.appendChild(cx(299, 221, 4, 'f-ln f-thin'));

  const p = phone(150, 22, 100, 202);
  root.appendChild(p.node);
  const { sx, sy, sw } = p;

  // e-card header
  root.appendChild(txt(sx + sw / 2, sy + 22, 'Member e-Card', 'f-lab sm', 'middle'));
  root.appendChild(ln(sx + 12, sy + 30, sx + sw - 12, sy + 30, 'f-ln f-thin'));

  // QR (focal): grid of modules
  const q = sx + sw / 2 - 30, qy = sy + 44, cell = 12, n = 5;
  root.appendChild(rr(q - 6, qy - 6, cell * n + 12, cell * n + 12, 6, 'f-ln'));
  const fill = [
    [1,1,1,0,1],
    [1,0,1,0,1],
    [1,1,1,0,0],
    [0,0,0,1,1],
    [1,0,1,0,1],
  ];
  const qr = g('');
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (fill[r][c]) qr.appendChild(rr(q + c * cell, qy + r * cell, cell - 2, cell - 2, 1.5, 'f-accfill'));
  root.appendChild(qr);
  // scan sweep (after)
  root.appendChild(g('f-aft', [ln(q - 6, qy + cell * n + 8, q + cell * n + 6, qy + cell * n + 8, 'f-ln f-cyanfill f-acc')]));

  // covered line
  root.appendChild(txt(sx + sw / 2, sy + 150, 'Covered — nothing to pay', 'f-lab sm', 'middle'));
}
