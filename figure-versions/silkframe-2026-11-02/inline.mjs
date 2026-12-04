// Inline the built figures into the page(s). Replaces each <svg class="li-{slug}" …>…</svg>
// in place, so the page always carries exactly what build.mjs wrote.
//   node inline.mjs            → site/panel-locator.html and .staging-site/panel-locator.html
//   node inline.mjs a.html …   → the given files
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = resolve(HERE, '..', '..');
const targets = process.argv.length > 2 ? process.argv.slice(2).map((p) => resolve(p))
  : [join(ROOT, 'site/panel-locator.html'), join(ROOT, '.staging-site/panel-locator.html')];
const slugs = JSON.parse(readFileSync(join(HERE, 'manifest.json'), 'utf8')).map((m) => m.slug);
for (const file of targets) {
  if (!existsSync(file)) { console.log(`skip (missing) ${file}`); continue; }
  let html = readFileSync(file, 'utf8'), n = 0;
  for (const slug of slugs) {
    const svg = readFileSync(join(HERE, `${slug}.svg`), 'utf8');
    const open = html.indexOf(`<svg class="li-${slug}"`);
    if (open < 0) throw new Error(`${file}: no <svg class="li-${slug}"> to replace`);
    const close = html.indexOf('</svg>', open) + 6;
    html = html.slice(0, open) + svg + html.slice(close); n++;
  }
  writeFileSync(file, html);
  console.log(`inlined ${n} figures → ${file}`);
}
