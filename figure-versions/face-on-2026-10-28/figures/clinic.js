// Step 6 — tap a pin, the clinic card rises: hours, phone, Covered, Directions/Call.
import { g, rr, ln, cx, txt, pin } from './_kit.js?v=4';

export default function draw(root) {
  const x = 52, y = 26, w = 296;
  // faint map behind with one highlighted pin
  root.appendChild(rr(x, y, w, 150, 16, 'f-dim'));
  root.appendChild(rr(x, y, w, 150, 16, 'f-ln f-thin'));
  root.appendChild(cx(x + 60, y + 90, 5.5, 'f-you'));
  root.appendChild(g('f-foc', [pin(x + w - 90, y + 56, 13, 'f-ln f-acc')]));
  root.appendChild(cx(x + w - 90, y + 56, 13, 'f-ln f-acc f-tap'));

  // clinic card (dominant, always shown)
  const card = g('');
  const cxx = x + 18, cy = y + 104, cw = w - 36, ch = 150;
  card.appendChild(rr(cxx, cy, cw, ch, 16, 'f-screen'));
  card.appendChild(rr(cxx, cy, cw, ch, 16, 'f-ln'));
  // title + covered badge
  card.appendChild(rr(cxx + 16, cy + 18, 120, 8, 4, 'f-mid'));
  card.appendChild(rr(cxx + cw - 92, cy + 12, 76, 20, 10, 'f-ln f-acc'));
  card.appendChild(txt(cxx + cw - 54, cy + 25, 'Covered', 'f-lab accent sm', 'middle'));
  // hours row
  card.appendChild(cx(cxx + 22, cy + 48, 7, 'f-ln f-thin'));
  card.appendChild(ln(cxx + 22, cy + 48, cxx + 22, cy + 44, 'f-ln f-thin'));
  card.appendChild(ln(cxx + 22, cy + 48, cxx + 25, cy + 50, 'f-ln f-thin'));
  card.appendChild(txt(cxx + 38, cy + 52, 'Open · 9am–6pm', 'f-lab sm', 'start'));
  // phone row
  card.appendChild(rr(cxx + 17, cy + 66, 10, 10, 2, 'f-ln f-thin'));
  card.appendChild(txt(cxx + 38, cy + 76, '03-2000 1234', 'f-lab sm', 'start'));
  // buttons
  card.appendChild(rr(cxx + 16, cy + 98, (cw - 44) / 2, 30, 15, 'f-ln f-acc'));
  card.appendChild(txt(cxx + 16 + (cw - 44) / 4, cy + 117, 'Directions', 'f-lab accent sm', 'middle'));
  card.appendChild(rr(cxx + cw / 2 + 6, cy + 98, (cw - 44) / 2, 30, 15, 'f-ln'));
  card.appendChild(txt(cxx + cw / 2 + 6 + (cw - 44) / 4, cy + 117, 'Call', 'f-lab sm', 'middle'));
  root.appendChild(card);
}
