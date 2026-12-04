// Step 4 — the filter sheet: distance, open now, services (resolves the ring drift).
import { g, rr, ln, cx, txt } from './_kit.js?v=4';

export default function draw(root) {
  // dimmed map behind
  root.appendChild(rr(52, 24, 296, 120, 16, 'f-dim'));
  root.appendChild(rr(52, 24, 296, 120, 16, 'f-ln f-thin'));

  // bottom sheet (dominant)
  const x = 52, y = 96, w = 296, h = 182;
  root.appendChild(rr(x, y, w, h, 18, 'f-screen'));
  root.appendChild(rr(x, y, w, h, 18, 'f-ln'));
  root.appendChild(rr(x + w / 2 - 16, y + 9, 32, 4, 2, 'f-mid')); // grabber
  root.appendChild(txt(x + 18, y + 34, 'Filters', 'f-lab', 'start'));

  // Distance row + slider
  root.appendChild(txt(x + 18, y + 62, 'Distance', 'f-lab sm', 'start'));
  root.appendChild(txt(x + w - 18, y + 62, '5 km', 'f-lab accent sm', 'end'));
  root.appendChild(ln(x + 18, y + 74, x + w - 18, y + 74, 'f-ln f-thin'));
  root.appendChild(cx(x + 18 + (w - 36) * 0.45, y + 74, 6, 'f-ln f-acc'));

  // Open now row + toggle (before off -> after on)
  root.appendChild(txt(x + 18, y + 104, 'Open now', 'f-lab sm', 'start'));
  root.appendChild(rr(x + w - 56, y + 95, 36, 18, 9, 'f-ln')); // track
  root.appendChild(g('f-b4', [cx(x + w - 47, y + 104, 6, 'f-ln f-thin')]));            // knob left/off
  root.appendChild(g('f-aft', [rr(x + w - 56, y + 95, 36, 18, 9, 'f-ln f-acc'), cx(x + w - 29, y + 104, 6, 'f-ln f-acc')])); // on

  // Services checklist
  root.appendChild(txt(x + 18, y + 134, 'Services', 'f-lab sm', 'start'));
  [0, 1, 2].forEach((i) => {
    const bx = x + 18 + i * 56;
    root.appendChild(rr(bx, y + 144, 14, 14, 3, 'f-ln f-thin'));
  });
  // one checked (after)
  root.appendChild(g('f-aft', [E_check(x + 18, y + 144)]));
}

function E_check(x, y) {
  // tick inside the first checkbox
  const g2 = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  g2.setAttribute('class', '');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', `M${x + 3} ${y + 7} l3 3 l5 -6`);
  p.setAttribute('class', 'f-ln f-acc');
  g2.appendChild(p);
  return g2;
}
