// Browser measuring pass for fit.json. Builds on .nofit/*.svg (NOFIT=1 node build.mjs),
// samples every figure across its whole loop with hover off and on, unions the
// painted boxes, and writes the scale and centre that fill the card with a margin.
//   NOFIT=1 node build.mjs && node measure-fit.cjs && node build.mjs
const fs = require('fs'), path = require('path');
const PW = process.env.PLAYWRIGHT_CORE || path.join(process.env.HOME, 'Library/Caches/hairline-look/node_modules/playwright-core');
const { chromium } = require(PW);
const dir = path.join(process.env.HOME, 'Library/Caches/ms-playwright/chromium-1248/chrome-mac-arm64/');
const executablePath = process.env.CHROMIUM || dir + fs.readdirSync(dir).filter((f) => f.endsWith('.app')).map((f) => f + '/Contents/MacOS/' + f.replace('.app', ''))[0];
const W = 480, MARGIN = 22, MAX = 1.9;
// steps 2, 3 and 7 share one map tile: they take the same scale so it is one size on the page
const SAME = ['nearby', 'category', 'route'];
(async () => {
  const browser = await chromium.launch({ executablePath, headless: true });
  const page = await (await browser.newContext({ viewport: { width: 600, height: 500 } })).newPage();
  const out = {};
  for (const f of fs.readdirSync(path.join(__dirname, '.nofit')).filter((f) => f.endsWith('.svg')).sort()) {
    const svg = fs.readFileSync(path.join(__dirname, '.nofit', f), 'utf8');
    await page.setContent(`<style>body{margin:0}svg *{transition:none!important}</style>${svg}`);
    await page.waitForTimeout(100);
    const box = await page.evaluate(() => {
      const svg = document.querySelector('svg'), anims = document.getAnimations();
      anims.forEach((a) => a.pause());
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      const els = [...svg.querySelectorAll('path,ellipse,circle')];
      for (const hov of [0, 1]) {
        svg.style.setProperty('--illos-hover', hov);
        for (let i = 0; i < 120; i++) {
          anims.forEach((a) => { a.currentTime = (i / 120) * a.effect.getComputedTiming().duration; });
          for (const el of els) {
            let o = 1; for (let n = el; n && n !== svg; n = n.parentElement) o *= +getComputedStyle(n).opacity;
            if (o < 0.02) continue;
            const r = el.getBoundingClientRect(); if (!r.width && !r.height) continue;
            x0 = Math.min(x0, r.left); y0 = Math.min(y0, r.top); x1 = Math.max(x1, r.right); y1 = Math.max(y1, r.bottom);
          }
        }
      }
      return { x0, y0, x1, y1, h: +svg.getAttribute('height') };
    });
    const w = box.x1 - box.x0, h = box.y1 - box.y0;
    const scale = Math.min(MAX, (W - 2 * MARGIN) / w, (box.h - 2 * MARGIN) / h);
    out[f.replace('.svg', '')] = { cx: Math.round((box.x0 + box.x1) / 2), cy: Math.round((box.y0 + box.y1) / 2), scale: Math.floor(scale * 100) / 100 };
    console.log(f, 'content', Math.round(w) + 'x' + Math.round(h), '→', JSON.stringify(out[f.replace('.svg', '')]));
  }
  const shared = Math.min(...SAME.filter((k) => out[k]).map((k) => out[k].scale));
  SAME.forEach((k) => { if (out[k]) out[k].scale = shared; });
  const order = ['home', 'nearby', 'category', 'filter', 'search', 'clinic', 'route', 'counter'], sorted = {};
  order.forEach((k) => { if (out[k]) sorted[k] = out[k]; });
  fs.writeFileSync(path.join(__dirname, 'fit.json'), JSON.stringify(sorted, null, 2) + '\n');
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
