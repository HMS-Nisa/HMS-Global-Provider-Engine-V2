// Step 5 — the search field with suggestions (resolves the loupe drift).
import { g, rr, ln, cx, txt, pin } from './_kit.js?v=4';

export default function draw(root) {
  const x = 52, y = 30, w = 296;
  // faint map behind
  root.appendChild(rr(x, y, w, 240, 16, 'f-dim'));
  root.appendChild(rr(x, y, w, 240, 16, 'f-ln f-thin'));
  root.appendChild(cx(x + w / 2, y + 180, 6, 'f-you'));
  root.appendChild(g('f-aft', [pin(x + 90, y + 150, 11), pin(x + w - 90, y + 200, 11)]));

  // search field (focal)
  root.appendChild(rr(x + 14, y + 14, w - 28, 30, 15, 'f-screen'));
  root.appendChild(rr(x + 14, y + 14, w - 28, 30, 15, 'f-ln'));
  root.appendChild(cx(x + 32, y + 29, 6, 'f-ln f-acc'));
  root.appendChild(ln(x + 36, y + 33, x + 41, y + 38, 'f-ln f-acc'));
  root.appendChild(txt(x + 48, y + 33, 'Bangsar', 'f-lab accent sm', 'start'));

  // suggestions dropdown (always shown)
  const list = g('');
  const rows = ['Bangsar, KL', 'Bangsar South', 'Bangsar Village'];
  const lx = x + 14, lw = w - 28, ly = y + 48;
  list.appendChild(rr(lx, ly, lw, 92, 12, 'f-screen'));
  list.appendChild(rr(lx, ly, lw, 92, 12, 'f-ln'));
  rows.forEach((r, i) => {
    const ry = ly + 16 + i * 28;
    list.appendChild(pin(lx + 16, ry, 7, 'f-ln f-thin'));
    list.appendChild(txt(lx + 30, ry + 4, r, 'f-lab sm', 'start'));
    if (i < rows.length - 1) list.appendChild(ln(lx + 10, ry + 14, lx + lw - 10, ry + 14, 'f-ln f-thin'));
  });
  root.appendChild(list);
  // top result highlights (after)
  root.appendChild(g('f-aft', [rr(lx + 5, ly + 5, lw - 10, 24, 7, 'f-ln f-acc')]));
}
