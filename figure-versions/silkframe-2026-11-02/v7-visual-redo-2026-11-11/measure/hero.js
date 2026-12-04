const { chromium } = require('/Users/hmskhairulazri/Library/Caches/hairline-look/node_modules/playwright-core');
const fs=require('fs');
const URL = process.env.URL || 'http://127.0.0.1:4173/panel-locator.html';
const OUT=process.env.OUT||'/tmp/plv7/hero'; const TS=(process.env.TS||'0.02,0.09,0.2,0.31,0.5,0.84').split(',').map(Number);
const dir='/Users/hmskhairulazri/Library/Caches/ms-playwright/chromium-1248/chrome-mac-arm64/';
const executablePath=dir+fs.readdirSync(dir).filter(f=>f.endsWith('.app')).map(f=>f+'/Contents/MacOS/'+f.replace('.app',''))[0];
(async()=>{
  const browser=await chromium.launch({executablePath,headless:true}); fs.mkdirSync(OUT,{recursive:true});
  const page=await (await browser.newContext({viewport:{width:1440,height:900},deviceScaleFactor:1})).newPage();
  const errs=[]; page.on('console',m=>{if(m.type()==='error')errs.push(m.text())}); page.on('pageerror',e=>errs.push(String(e)));
  await page.goto(URL,{waitUntil:'load'}); await page.waitForTimeout(2200);
  console.log(JSON.stringify(await page.evaluate(()=>{ const q=s=>document.querySelector(s).getBoundingClientRect(); const r=q('.scr-route'), y=q('.scr-you'), n=q('.scr-pin.near'), ph=q('.ph');
    const yd=getComputedStyle(document.querySelector('.scr-you'),'::before'); const pct=(x,y0)=>[+((x-r.left)/r.width*100).toFixed(1), +((y0-r.top)/r.width*100).toFixed(1)];
    return {routeBox:[r.width,r.height], vbH:+(r.height/r.width*100).toFixed(1), youDot:pct(y.left+y.width/2, y.top+parseFloat(yd.height)/2+2), pinTip:pct(n.left+n.width/2, n.bottom-n.height*0.08), phW:ph.width}; })));
  for(const t of TS){ await page.evaluate(t=>{ document.querySelector('.ph').style.setProperty('--ph-play','paused'); document.getAnimations().forEach(a=>{ const d=a.effect.getComputedTiming().duration; if(d===12000){ a.currentTime=1600+t*12000; } }); },t); await page.waitForTimeout(150);
    await page.screenshot({path:`${OUT}/t${String(t).replace('.','_')}.png`}); }
  console.log('errors',JSON.stringify(errs));
  await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
