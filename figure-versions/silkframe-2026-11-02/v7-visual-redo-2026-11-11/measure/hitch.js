const { chromium } = require('/Users/hmskhairulazri/Library/Caches/hairline-look/node_modules/playwright-core');
const fs=require('fs');
const URL = process.env.URL || 'http://127.0.0.1:4173/panel-locator.html';
const dir='/Users/hmskhairulazri/Library/Caches/ms-playwright/chromium-1248/chrome-mac-arm64/';
const executablePath=dir+fs.readdirSync(dir).filter(f=>f.endsWith('.app')).map(f=>f+'/Contents/MacOS/'+f.replace('.app',''))[0];
const frames=(page,ms)=>page.evaluate(ms=>new Promise(r=>{const d=[];let last=performance.now(),t0=last;function f(n){d.push([Math.round(n-t0),+(n-last).toFixed(1)]);last=n;if(n-t0<ms)requestAnimationFrame(f);else r(d.slice(1));}requestAnimationFrame(f);}),ms);
(async()=>{
  const browser=await chromium.launch({executablePath,headless:true,args:['--use-angle=metal','--enable-gpu-rasterization','--ignore-gpu-blocklist']});
  for(const variant of (process.env.V||'full,noscrolltl,noaurora').split(',')){
    for(let run=0;run<2;run++){
      const ctx=await browser.newContext({viewport:{width:1440,height:900},deviceScaleFactor:2}); const page=await ctx.newPage();
      if(variant==='noaurora') await page.route('**/aurora.js',r=>r.abort());
      await page.goto(URL,{waitUntil:'load'});
      if(variant==='noscrolltl') await page.addStyleTag({content:'.ph-frame{animation:none!important}.ph-chip{animation-timeline:auto!important;animation-name:ph-chip!important}'});
      await page.waitForTimeout(2500);
      const a=await frames(page,8000);
      const p=frames(page,5000); for(let i=0;i<40;i++){ await page.mouse.wheel(0,100); await page.waitForTimeout(100);} const b=await p;
      const bad=x=>x.filter(f=>f[1]>34).map(f=>f.join('ms:')).join(' ');
      console.log(variant,run,'idle long frames:[',bad(a),'] scroll long frames:[',bad(b),']');
      await ctx.close();
    }
  }
  await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
