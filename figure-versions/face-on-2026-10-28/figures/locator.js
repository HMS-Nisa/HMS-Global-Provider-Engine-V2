// Hero — the product: a phone showing the Find-panel map (you-dot + pins).
import { g, rr, ln, cx, txt, pin, phone } from './_kit.js?v=4';

export default function draw(root) {
  const p = phone(148, 44, 104, 212);
  root.appendChild(p.node);
  const { sx, sy, sw, sh } = p;

  const screen = g('', [
    // map ground + two roads
    rr(sx, sy, sw, sh, 15, 'f-soft'),
    ln(sx + 10, sy + 54, sx + sw - 6, sy + 30, 'f-rd'),
    ln(sx + 26, sy + sh - 10, sx + sw - 20, sy + 70, 'f-rd'),
  ]);
  root.appendChild(screen);

  // pins settle in (after), one highlighted
  const pins = g('f-aft', [
    pin(sx + 24, sy + 52, 9),
    pin(sx + 66, sy + 44, 9),
    pin(sx + 70, sy + 118, 9),
    pin(sx + 22, sy + 132, 9),
  ]);
  root.appendChild(pins);
  root.appendChild(g('', [pin(sx + 46, sy + 92, 11, 'f-ln f-acc')])); // nearest, accent

  // you-dot (focal) at centre
  root.appendChild(g('f-foc', [cx(sx + 46, sy + 150, 5.5, 'f-you')]));

  // Find panel pill
  root.appendChild(rr(sx + 12, sy + sh - 34, sw - 24, 20, 10, 'f-ln f-acc'));
  root.appendChild(txt(sx + sw / 2, sy + sh - 20, 'Find panel', 'f-lab accent sm', 'middle'));
}
