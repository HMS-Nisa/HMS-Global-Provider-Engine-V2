// Hover-only verification. URL=… OUT=… node verify.js
const { chromium } = require('/Users/hmskhairulazri/Library/Caches/hairline-look/node_modules/playwright-core');
const fs = require('fs'), crypto = require('crypto');
const URL = process.env.URL || 'http://127.0.0.1:4173/panel-locator.html';
const OUT = process.env.OUT || __dirname + '/../screenshots';
const dir = '/Users/hmskhairulazri/Library/Caches/ms-playwright/chromium-1248/chrome-mac-arm64/';
const executablePath = dir + fs.readdirSync(dir).filter(f => f.endsWith('.app')).map(f => f + '/Contents/MacOS/' + f.replace('.app', ''))[0];
const h = (b) => crypto.createHash('sha1').update(b).digest('hex').slice(0, 10);
const R = {}; const CMP = '/tmp/v8cmp'; fs.rmSync(CMP, { recursive: true, force: true }); fs.mkdirSync(CMP, { recursive: true });
const same = (label, a, b) => { fs.writeFileSync(`${CMP}/${label}__a.png`, a); fs.writeFileSync(`${CMP}/${label}__b.png`, b); return 'see pixel report'; };
// story animations by owner: [{name, running, t}]
const state = (page) => page.evaluate(() => {
  const own = (a) => { const t = a.effect.target; const f = t.closest('.iso-fig'); if (f) return f.querySelector('svg').getAttribute('class'); return t.closest('.ph') ? 'hero' : 'other:' + a.animationName; };
  const o = {};
  document.getAnimations().filter(a => a.animationName && a.timeline === document.timeline).forEach(a => {
    const k = own(a); o[k] = o[k] || { n: 0, running: 0, t: new Set() };
    o[k].n++; if (a.playState === 'running') o[k].running++; o[k].t.add(Math.round(a.currentTime));
  });
  for (const k in o) o[k].t = [...o[k].t];
  return o;
});
const running = (s) => Object.entries(s).filter(([, v]) => v.running).map(([k, v]) => `${k}:${v.running}`);
(async () => {
  const browser = await chromium.launch({ executablePath, headless: true });
  fs.mkdirSync(OUT, { recursive: true });
  // ---------- desktop ----------
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage(); const errs = [];
    page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); page.on('pageerror', e => errs.push(String(e)));
    await page.mouse.move(5, 5);
    await page.goto(URL, { waitUntil: 'load' });
    // the shared WebGL aurora behind every subpage hero drifts on its own (aurora.js, not part of this work): hide it so pixel checks see only the phone
    await page.addStyleTag({ content: '.aurora-canvas{visibility:hidden}' }); await page.waitForTimeout(2500);
    let s = await state(page);
    R.desktop_load_running = running(s);
    R.desktop_counts = Object.fromEntries(Object.entries(s).map(([k, v]) => [k, v.n + ' anims, t=' + v.t.join('/')]));
    const hero = page.locator('.pl-hero');
    const a = await hero.screenshot(); await page.waitForTimeout(1500); const b = await hero.screenshot();
    same('hero_still_1500ms', a, b);
    fs.writeFileSync(`${OUT}/desktop-hero-rest.png`, a);
    await page.screenshot({ path: `${OUT}/desktop-top-rest.png` });
    // hero hover
    await page.locator('.ph').hover(); await page.waitForTimeout(250);
    R.hero_hover_running = running(await state(page));
    await page.waitForTimeout(5000);
    await hero.screenshot({ path: `${OUT}/desktop-hero-hovered-5s.png` });
    await page.mouse.move(5, 5);
    const t0 = Date.now(); let settled = -1;
    for (let i = 0; i < 40; i++) { await page.waitForTimeout(50); s = await state(page); if (!s.hero.running && s.hero.t.length === 1 && s.hero.t[0] === 0) { settled = Date.now() - t0; break; } }
    R.hero_settle_ms = settled;
    await page.waitForTimeout(200);
    same('hero_back_to_rest_late_leave', await hero.screenshot(), a);
    // hero: leave early (wind back) path
    await page.locator('.ph').hover(); await page.waitForTimeout(1500); await page.mouse.move(5, 5); await page.waitForTimeout(1300);
    same('hero_back_to_rest_early_leave', await hero.screenshot(), a);
    // steps
    const n = await page.locator('.pl-step').count(); R.steps = [];
    for (let i = 0; i < n; i++) {
      const st = page.locator('.pl-step').nth(i), fig = st.locator('.iso-fig');
      await page.mouse.move(5, 5);
      await st.evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' })); await page.waitForTimeout(1300);
      await page.mouse.move(5, 5); await page.waitForTimeout(400);
      const rest = await st.screenshot(); await page.waitForTimeout(700); const rest2 = await st.screenshot();
      fs.writeFileSync(`${OUT}/desktop-step${i + 1}-rest.png`, rest);
      const row = { i: i + 1 }; same(`step${i + 1}_still_700ms`, rest, rest2);
      // hold frame == rest frame (figure only, no hover)
      const figRest = await fig.screenshot();
      await fig.evaluate(f => { const svg = f.querySelector('svg'); const c = svg.dataset.cycle * 1000, t = ((+svg.dataset.hold - +svg.dataset.rest + 100) % 100) / 100 * c; svg.getAnimations({ subtree: true }).filter(a => a.animationName).forEach(a => a.currentTime = t); });
      await page.waitForTimeout(150);
      same(`step${i + 1}_hold_vs_rest`, await fig.screenshot(), figRest);
      await fig.evaluate(f => f.querySelector('svg').getAnimations({ subtree: true }).filter(a => a.animationName).forEach(a => a.currentTime = 0));
      // hover the copy side of the card (card-wide hover)
      await st.locator('.pl-copy h3').hover(); await page.waitForTimeout(200);
      row.hover_running = running(await state(page)).join(',');
      await page.waitForTimeout(2300);
      await st.screenshot({ path: `${OUT}/desktop-step${i + 1}-hovered-2.5s.png` });
      const cls = await fig.locator('svg').getAttribute('class');
      const leave = async (label) => {
        const before = (await state(page))[cls].t[0];
        await page.mouse.move(5, 5);
        const tl = Date.now(); let ms = -1; const path = [before];
        for (let k = 0; k < 40; k++) { await page.waitForTimeout(30); s = await state(page); path.push(s[cls].t[0]); if (!s[cls].running && s[cls].t.length === 1 && s[cls].t[0] === 0) { ms = Date.now() - tl; break; } }
        await page.waitForTimeout(600);
        same(`step${i + 1}_rest_after_${label}`, await st.screenshot(), rest);
        row[label] = { settle_ms: ms, path: path.join('>'), running_after: running(await state(page)).join(',') };
      };
      await leave('leave_at_2.5s');
      await st.locator('.pl-copy h3').hover(); await page.waitForTimeout(1000);
      await leave('leave_at_1s');
      await st.locator('.pl-copy h3').hover(); await page.waitForTimeout(4200);
      await leave('leave_at_4.2s');
      R.steps.push(row);
    }
    // keyboard focus
    await page.mouse.move(5, 5);
    const f1 = page.locator('.iso-fig').nth(0);
    await f1.evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' })); await page.waitForTimeout(600);
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    for (let i = 0; i < 40; i++) { await page.keyboard.press('Tab'); if (await page.evaluate(() => document.activeElement.classList.contains('pl-hero'))) break; }
    await page.waitForTimeout(400); R.hero_tab_focus_running = running(await state(page));
    await page.keyboard.press('Tab'); await page.waitForTimeout(1500);
    R.hero_after_tab_away = running(await state(page)).filter(x => x.startsWith('hero'));
    R.focus_running = running(await state(page));
    await page.locator('.pl-step').nth(0).screenshot({ path: `${OUT}/desktop-step1-focused.png` });
    await f1.evaluate(e => e.blur()); await page.waitForTimeout(1300);
    R.blur_running = running(await state(page));
    // whole page idle
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await page.waitForTimeout(1200);
    const fa = await page.screenshot({ fullPage: true }); await page.waitForTimeout(1500); const fb = await page.screenshot({ fullPage: true });
    fs.writeFileSync(`${OUT}/desktop-full-rest.png`, fa);
    same('desktop_fullpage_still_1500ms', fa, fb);
    R.desktop_overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    R.desktop_errors = errs;
    await ctx.close();
  }
  // ---------- reduced motion ----------
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    const page = await ctx.newPage(); await page.goto(URL, { waitUntil: 'load' }); await page.waitForTimeout(1500);
    await page.locator('.pl-step').nth(0).evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' })); await page.waitForTimeout(400);
    await page.locator('.pl-step').nth(0).hover(); await page.waitForTimeout(600);
    R.reduced = { animations: await page.evaluate(() => document.getAnimations().length), playing_classes: await page.locator('.is-playing').count(),
      hidden: await page.evaluate(() => [...document.querySelectorAll('.pl-step,.pl-know .k,.pl-hero')].filter(e => +getComputedStyle(e).opacity < 1).length) };
    await page.locator('.pl-step').nth(0).screenshot({ path: `${OUT}/reduced-motion-step1-hovered.png` });
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await page.screenshot({ path: `${OUT}/reduced-motion-top.png` });
    await ctx.close();
  }
  // ---------- no JavaScript: CSS fallback ----------
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, javaScriptEnabled: false });
    const page = await ctx.newPage(); await page.mouse.move(5, 5); await page.goto(URL, { waitUntil: 'load' }); await page.waitForTimeout(1500);
    const st = page.locator('.pl-step').nth(0);
    const play = (sel) => page.locator(sel).first().evaluate(e => getComputedStyle(e.querySelector('.tile, .scr-cta')).animationPlayState);
    R.nojs = { fig_rest: await play('.iso-fig'), hero_rest: await play('.ph') };
    await st.scrollIntoViewIfNeeded(); await st.hover(); R.nojs.fig_hover = await play('.iso-fig');
    await page.mouse.move(5, 5); R.nojs.fig_after = await play('.iso-fig');
    await ctx.close();
  }
  // ---------- mobile / touch ----------
  for (const w of [390, 360]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: w === 390 ? 844 : 740 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const page = await ctx.newPage(); const errs = [];
    page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); page.on('pageerror', e => errs.push(String(e)));
    await page.goto(URL, { waitUntil: 'load' }); await page.waitForTimeout(2000);
    const m = { hoverNone: await page.evaluate(() => matchMedia('(hover: none)').matches), load_running: running(await state(page)),
      hint: await page.evaluate(() => [...document.querySelectorAll('.pl-hint span')].filter(s => getComputedStyle(s).display !== 'none').map(s => s.textContent).join('|')) };
    if (w === 390) await page.screenshot({ path: `${OUT}/mobile-top-rest.png` });
    // scroll through: at each stop, who is playing?
    const H = await page.evaluate(() => document.documentElement.scrollHeight), vh = page.viewportSize().height; let max = 0; const seen = new Set();
    for (let y = 0; y < H - vh; y += 120) { await page.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), y); await page.waitForTimeout(160); const r = running(await state(page)); max = Math.max(max, r.length); r.forEach(x => seen.add(x.split(':')[0])); }
    m.max_playing_at_once = max; m.played_while_scrolling = [...seen];
    // centre step 3
    await page.locator('.iso-fig').nth(2).evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' })); await page.waitForTimeout(2600);
    m.centred_step3_running = running(await state(page));
    if (w === 390) await page.screenshot({ path: `${OUT}/mobile-step3-in-view-playing.png` });
    // scroll so it leaves the band → settles
    await page.evaluate(() => scrollBy({ top: 420, behavior: 'instant' })); await page.waitForTimeout(1300);
    const s = await state(page); m.after_scroll_on = running(s); m.step3_t = s['li-category'].t;
    if (w === 390) await page.screenshot({ path: `${OUT}/mobile-after-scroll-step3-resting.png` });
    // hero in the band
    await page.locator('.ph').evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' })); await page.waitForTimeout(5500);
    m.hero_centred_running = running(await state(page));
    if (w === 390) await page.screenshot({ path: `${OUT}/mobile-hero-in-view-playing.png` });
    m.overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); m.errors = errs;
    R['mobile' + w] = m; await ctx.close();
  }
  await browser.close();
  fs.writeFileSync(__dirname + '/' + (process.env.NAME || 'verify-local') + '.json', JSON.stringify(R, null, 2));
  console.log(JSON.stringify(R, null, 1));
})().catch(e => { console.error(e); process.exit(1); });
