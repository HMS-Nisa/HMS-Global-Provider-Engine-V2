const { chromium } = require('/Users/hmskhairulazri/Library/Caches/hairline-look/node_modules/playwright-core');
const fs = require('fs');
const dir = '/Users/hmskhairulazri/Library/Caches/ms-playwright/chromium-1248/chrome-mac-arm64/';
const executablePath = dir + fs.readdirSync(dir).filter(f => f.endsWith('.app')).map(f => f + '/Contents/MacOS/' + f.replace('.app', ''))[0];
(async () => {
  const browser = await chromium.launch({ executablePath, headless: true });
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await page.mouse.move(5, 5);
  await page.goto('http://127.0.0.1:4173/panel-locator.html', { waitUntil: 'load' }); await page.waitForTimeout(2500);
  const st = page.locator('.pl-step').nth(1);
  await st.evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' })); await page.waitForTimeout(2000);
  // which computed values change over 700ms?
  const snap = () => page.evaluate(() => { const o = {}; document.querySelectorAll('.pl-step:nth-child(2) *, .pl-step:nth-child(2)').forEach((e, i) => { const c = getComputedStyle(e); o[i + ' ' + e.tagName + '.' + (e.getAttribute('class') || '')] = [c.transform, c.opacity, c.strokeDashoffset, c.translate, c.scale, c.stroke, c.boxShadow].join('|'); }); return o; });
  const a = await snap(); await page.waitForTimeout(700); const b = await snap();
  console.log('computed diffs', Object.keys(a).filter(k => a[k] !== b[k]).map(k => k + '\n  ' + a[k] + '\n  ' + b[k]).slice(0, 10));
  const s1 = await st.screenshot(); await page.waitForTimeout(700); const s2 = await st.screenshot();
  fs.writeFileSync('/tmp/s1.png', s1); fs.writeFileSync('/tmp/s2.png', s2);
  console.log('equal', Buffer.compare(s1, s2) === 0, await page.evaluate(() => document.getAnimations().map(a => (a.animationName || a.transitionProperty) + ':' + a.playState + ':' + (a.effect.target.className.baseVal ?? a.effect.target.className)).filter(x => !/paused/.test(x))));
  // focus
  const f1 = page.locator('.iso-fig').nth(1);
  await page.keyboard.press('Tab'); await f1.focus(); await page.waitForTimeout(300);
  console.log('focus', await f1.evaluate(e => [document.activeElement === e, e.matches(':focus-visible'), e.className]));
  await browser.close();
})();
