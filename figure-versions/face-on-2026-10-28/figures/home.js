// Step 1 — the app Home screen; the Find panel row is highlighted and tapped.
import { g, rr, ln, cx, txt, phone } from './_kit.js?v=4';

export default function draw(root) {
  const p = phone(130, 26, 140, 226);
  root.appendChild(p.node);
  const { sx, sy, sw } = p;

  // header
  root.appendChild(txt(sx + 12, sy + 24, 'HealthMetrics', 'f-lab', 'start'));
  root.appendChild(ln(sx + 12, sy + 32, sx + sw - 12, sy + 32, 'f-ln f-thin'));
  root.appendChild(txt(sx + 12, sy + 50, 'Quick access', 'f-lab sm', 'start'));

  // vertical list of quick-access rows
  const names = ['Find panel', 'e-Card', 'Claims', 'Support'];
  const rx = sx + 10, rw = sw - 20, rh = 32, gap = 6, ry0 = sy + 56;
  names.forEach((name, i) => {
    const y = ry0 + i * (rh + gap);
    const sel = i === 0;
    root.appendChild(rr(rx, y, rw, rh, 9, sel ? 'f-ln f-acc' : 'f-ln f-thin'));
    root.appendChild(cx(rx + 18, y + rh / 2, 7, sel ? 'f-ln f-acc' : 'f-ln f-thin'));
    root.appendChild(txt(rx + 34, y + rh / 2 + 4, name, sel ? 'f-lab accent sm' : 'f-lab sm', 'start'));
    if (sel) root.appendChild(txt(rx + rw - 12, y + rh / 2 + 4, '›', 'f-lab accent', 'end'));
  });

  // tap ripple on the Find panel row
  root.appendChild(cx(rx + 18, ry0 + rh / 2, 11, 'f-ln f-acc f-tap'));
}
