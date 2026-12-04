const { chromium } = require('/Users/hmskhairulazri/Library/Caches/hairline-look/node_modules/playwright-core');
const fs = require('fs');
const dir = '/Users/hmskhairulazri/Library/Caches/ms-playwright/chromium-1248/chrome-mac-arm64/';
const executablePath = dir + fs.readdirSync(dir).filter(f => f.endsWith('.app')).map(f => f + '/Contents/MacOS/' + f.replace('.app', ''))[0];
(async () => {
  const browser = await chromium.launch({ executablePath, headless: true });
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  page.on('console', m => console.log('  page:', m.text()));
  await page.mouse.move(5, 5);
  await page.goto('http://127.0.0.1:4173/panel-locator.html', { waitUntil: 'load' }); await page.waitForTimeout(1500);
  await page.evaluate(() => document.querySelectorAll('.iso-fig').forEach((f, i) => { f.addEventListener('focus', () => console.log('focus', i, f.matches(':focus-visible'), scrollY)); f.addEventListener('blur', () => console.log('blur', i)); }));
  // real keyboard: tab until the first figure has focus
  for (let i = 0; i < 40; i++) { await page.keyboard.press('Tab'); if (await page.evaluate(() => document.activeElement.classList.contains('iso-fig') || document.activeElement.classList.contains('pl-hero'))) { await page.waitForTimeout(500); console.log('tab', i + 1, await page.evaluate(() => [document.activeElement.className, document.querySelectorAll('.is-playing').length, scrollY])); if (await page.evaluate(() => document.activeElement.classList.contains('iso-fig'))) break; } }
  await page.keyboard.press('Tab'); await page.waitForTimeout(1300);
  console.log('next tab', await page.evaluate(() => [document.activeElement.className, [...document.querySelectorAll('.is-playing')].map(e => e.querySelector('svg').getAttribute('class')).join()]));
  await browser.close();
})();
