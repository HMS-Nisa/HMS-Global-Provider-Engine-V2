const { chromium } = require('/Users/hmskhairulazri/Library/Caches/hairline-look/node_modules/playwright-core');
const fs=require('fs');
const URL = process.env.URL || 'http://127.0.0.1:4173/panel-locator.html';
const OUT = process.env.OUT || '/tmp/plv7/checks';
const dir='/Users/hmskhairulazri/Library/Caches/ms-playwright/chromium-1248/chrome-mac-arm64/';
const executablePath=dir+fs.readdirSync(dir).filter(f=>f.endsWith('.app')).map(f=>f+'/Contents/MacOS/'+f.replace('.app',''))[0];
const frames=(page,ms)=>page.evaluate(ms=>new Promise(r=>{const d=[];let last=performance.now(),t0=last;function f(n){d.push(n-last);last=n;if(n-t0<ms)requestAnimationFrame(f);else r(d.slice(1));}requestAnimationFrame(f);}),ms);
const st=a=>({n:a.length,avg:+(a.reduce((x,y)=>x+y,0)/a.length).toFixed(2),max:+Math.max(...a).toFixed(1),over20:a.filter(x=>x>20).length});
(async()=>{
  fs.mkdirSync(OUT,{recursive:true});
  const browser=await chromium.launch({executablePath,headless:true,args:['--use-angle=metal','--enable-gpu-rasterization','--ignore-gpu-blocklist']});
  const R={};
  // 1. overflow at several widths
  R.overflow={};
  for(const w of [360,390,768,900,1100,1440]){ const ctx=await browser.newContext({viewport:{width:w,height:800}}); const p=await ctx.newPage(); await p.goto(URL,{waitUntil:'load'}); await p.waitForTimeout(800);
    R.overflow[w]=await p.evaluate(()=>({scrollW:document.documentElement.scrollWidth,innerW:innerWidth,chips:[...document.querySelectorAll('.ph-chip')].map(c=>getComputedStyle(c).display)})); await ctx.close(); }
  // 2. desktop behaviour
  const ctx=await browser.newContext({viewport:{width:1440,height:900},deviceScaleFactor:1}); const page=await ctx.newPage(); const cdp=await ctx.newCDPSession(page);
  const errs=[]; page.on('console',m=>{if(m.type()==='error')errs.push(m.text())}); page.on('pageerror',e=>errs.push(String(e)));
  await page.goto(URL,{waitUntil:'load'}); await page.waitForTimeout(300);
  R.revealStart=await page.evaluate(()=>{ const m=e=>{const t=getComputedStyle(e).transform; return t==='none'?0:+t.split(',')[5].replace(')','');}; const sh=document.querySelector('section .sec-head'), st=document.querySelectorAll('.pl-step')[3];
    return {secHeadTravelPx:m(sh), secHeadTransition:getComputedStyle(sh).transitionDuration+' / '+getComputedStyle(sh).transitionTimingFunction, stepTravelPx:m(st), stepOpacity:getComputedStyle(st).opacity, tagged:document.querySelectorAll('.plrv').length}; });
  await page.waitForTimeout(2500);
  const H=await page.evaluate(()=>document.documentElement.scrollHeight);
  // phase lock: scroll to steps, read the clock of every running figure
  const y=await page.evaluate(()=>document.querySelector('.pl-steps').getBoundingClientRect().top+scrollY);
  await page.evaluate(y=>scrollTo({top:y+250,behavior:'instant'}),y); await page.waitForTimeout(1500);
  R.phase=await page.evaluate(()=>[...document.querySelectorAll('.iso-fig')].map((f,i)=>{ const a=f.querySelector('svg').getAnimations({subtree:true}).filter(a=>a.animationName); const ts=[...new Set(a.map(x=>Math.round(x.currentTime%6000)))]; return {i,play:f.style.getPropertyValue('--illos-play'),clockMs:ts.length===1?ts[0]:ts}; }).filter(x=>x.play==='running'));
  R.phaseLagMs=R.phase.slice(1).map((p,i)=>(((R.phase[i].clockMs-p.clockMs)%6000)+6000)%6000);
  // throttled frames
  await cdp.send('Emulation.setCPUThrottlingRate',{rate:6});
  R.frames6xSteps=st(await frames(page,4000));
  await page.evaluate(()=>scrollTo({top:0,behavior:'instant'})); await page.waitForTimeout(800);
  R.frames6xHero=st(await frames(page,4000));
  await cdp.send('Emulation.setCPUThrottlingRate',{rate:1});
  // hero drift: scroll 360px, read the translate of frame and chips
  await page.evaluate(()=>scrollTo({top:360,behavior:'instant'})); await page.waitForTimeout(300);
  R.heroDriftAt360=await page.evaluate(()=>({frame:getComputedStyle(document.querySelector('.ph-frame')).translate, chipA:getComputedStyle(document.querySelector('.ph-chip.a')).translate, chipB:getComputedStyle(document.querySelector('.ph-chip.b')).translate}));
  for(let yy=0;yy<H;yy+=450){ await page.evaluate(y=>scrollTo({top:y,behavior:'instant'}),yy); await page.waitForTimeout(200); }
  await page.waitForTimeout(1000);
  R.revealEnd=await page.evaluate(()=>({stuckHidden:[...document.querySelectorAll('.plrv:not(.in), .rv:not(.in)')].filter(e=>!e.closest('.mm')).length, steps:[...document.querySelectorAll('.pl-step')].map(e=>getComputedStyle(e).opacity).join(',')}));
  // hover response: sample the lifted layer of figure 6 every frame after hover begins
  const fig=page.locator('.iso-fig').nth(5); await fig.scrollIntoViewIfNeeded(); await page.waitForTimeout(400);
  await page.evaluate(()=>{ const f=document.querySelectorAll('.iso-fig')[5]; f.style.setProperty('--illos-play','paused'); });
  await page.mouse.move(5,5); await page.waitForTimeout(700);
  const hov=page.evaluate(()=>new Promise(r=>{ const el=document.querySelectorAll('.iso-fig')[5].querySelector('.hvA'); const y0=el.getBoundingClientRect().top; const d=[]; let n=0; function f(){ d.push(+(y0-el.getBoundingClientRect().top).toFixed(2)); if(++n<45) requestAnimationFrame(f); else r(d);} requestAnimationFrame(f); }));
  const bb=await fig.boundingBox(); await page.mouse.move(bb.x+bb.width/2,bb.y+bb.height/2);
  const hd=await hov; const first=hd.findIndex(v=>v>0.05); const fin=Math.max(...hd);
  R.hover={liftPx:fin, framesFromFirstMoveToHalf:hd.findIndex(v=>v>=fin/2)-first, framesFromFirstMoveTo90pct:hd.findIndex(v=>v>=fin*0.9)-first};
  R.errors=errs; await ctx.close();
  // 3. reduced motion
  const rc=await browser.newContext({viewport:{width:1440,height:900},reducedMotion:'reduce'}); const rp=await rc.newPage(); await rp.goto(URL,{waitUntil:'load'}); await rp.waitForTimeout(1200);
  R.reduced=await rp.evaluate(()=>({running:document.getAnimations().filter(a=>a.playState==='running').length, hidden:[...document.querySelectorAll('.pl-step,.sec-head,.pl-know .k,.pl-hero')].filter(e=>getComputedStyle(e).opacity!=='1').length}));
  await rp.screenshot({path:OUT+'/reduced-motion-hero.png'}); await rp.locator('.pl-step').nth(5).scrollIntoViewIfNeeded(); await rp.locator('.pl-step').nth(5).screenshot({path:OUT+'/reduced-motion-step6.png'});
  await rc.close();
  console.log(JSON.stringify(R,null,1));
  await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
