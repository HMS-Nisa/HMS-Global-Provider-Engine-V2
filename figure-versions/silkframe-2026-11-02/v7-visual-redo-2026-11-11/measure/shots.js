const { chromium } = require('/Users/hmskhairulazri/Library/Caches/hairline-look/node_modules/playwright-core');
const fs=require('fs');
const URL = process.env.URL || 'http://127.0.0.1:4173/panel-locator.html';
const OUT = process.env.OUT;
const dir='/Users/hmskhairulazri/Library/Caches/ms-playwright/chromium-1248/chrome-mac-arm64/';
const executablePath=dir+fs.readdirSync(dir).filter(f=>f.endsWith('.app')).map(f=>f+'/Contents/MacOS/'+f.replace('.app',''))[0];
(async()=>{
  const browser=await chromium.launch({executablePath,headless:true});
  fs.mkdirSync(OUT,{recursive:true});
  for (const p of [{n:'desktop',viewport:{width:1440,height:900},deviceScaleFactor:1},{n:'mobile',viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true}]) {
    const ctx=await browser.newContext(p); const page=await ctx.newPage();
    const errs=[]; page.on('console',m=>{if(m.type()==='error')errs.push(m.text())}); page.on('pageerror',e=>errs.push(String(e)));
    await page.goto(URL,{waitUntil:'load'}); await page.waitForTimeout(2500);
    await page.screenshot({path:`${OUT}/${p.n}-hero.png`});
    // reveal everything + freeze figures at a mid-loop frame for the full-page shot
    const H=await page.evaluate(()=>document.documentElement.scrollHeight);
    for(let y=0;y<H;y+=500){ await page.evaluate(y=>scrollTo({top:y,behavior:'instant'}),y); await page.waitForTimeout(220); }
    await page.waitForTimeout(900);
    await page.evaluate(()=>scrollTo({top:0,behavior:'instant'})); await page.waitForTimeout(500);
    await page.screenshot({path:`${OUT}/${p.n}-full.png`,fullPage:true});
    const n=await page.locator('.pl-step').count();
    for(let i=0;i<n;i++){ const st=page.locator('.pl-step').nth(i); await st.scrollIntoViewIfNeeded(); await page.waitForTimeout(250);
      await page.evaluate(i=>{const svg=document.querySelectorAll('.pl-step')[i].querySelector('.iso-fig svg'); document.getAnimations().filter(a=>svg.contains(a.effect.target)).forEach(a=>{a.pause();a.currentTime=(+(process?.env?.T||0.45))*a.effect.getComputedTiming().duration;});},i).catch(async()=>{ await page.evaluate(i=>{const svg=document.querySelectorAll('.pl-step')[i].querySelector('.iso-fig svg'); document.getAnimations().filter(a=>svg.contains(a.effect.target)).forEach(a=>{a.pause();a.currentTime=0.45*a.effect.getComputedTiming().duration;});},i); });
      await st.screenshot({path:`${OUT}/${p.n}-step${i+1}.png`}); }
    if(p.n==='desktop'){ const st=page.locator('.pl-step').nth(0); await st.scrollIntoViewIfNeeded(); await page.locator('.iso-fig').nth(0).hover(); await page.waitForTimeout(900); await st.screenshot({path:`${OUT}/desktop-step1-hover.png`}); }
    console.log(p.n,'errors:',JSON.stringify(errs));
    await ctx.close();
  }
  await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
