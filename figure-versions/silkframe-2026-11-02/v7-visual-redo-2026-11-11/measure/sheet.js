const { chromium } = require('/Users/hmskhairulazri/Library/Caches/hairline-look/node_modules/playwright-core');
const fs=require('fs'), path=require('path');
const SRC=process.env.SRC, OUT=process.env.OUT, TS=(process.env.TS||'0,.09,.2,.36,.55,.9').split(',').map(Number), HOV=process.env.HOV||0;
const dir='/Users/hmskhairulazri/Library/Caches/ms-playwright/chromium-1248/chrome-mac-arm64/';
const executablePath=dir+fs.readdirSync(dir).filter(f=>f.endsWith('.app')).map(f=>f+'/Contents/MacOS/'+f.replace('.app',''))[0];
(async()=>{
  const browser=await chromium.launch({executablePath,headless:true});
  const order=(process.env.ONLY||'home,nearby,category,filter,search,clinic,route,counter').split(',');
  const cw=+(process.env.CW||300);
  const page=await (await browser.newContext({viewport:{width:TS.length*cw+20,height:800},deviceScaleFactor:1})).newPage();
  let html=`<style>body{margin:10px;background:#fff;font:11px Inter,sans-serif}.r{display:flex}.c{width:${cw}px;--illos-ground:#F5EFE4;--illos-paper:#fff;--illos-ink:#0A2E38;--illos-accent:#127289;--illos-hover:${HOV};background:#F5EFE4;border:2px solid #fff;box-sizing:border-box}.c svg{width:100%;height:auto;display:block}svg *{transition:none!important}</style>`;
  for(const s of order){ const svg=fs.readFileSync(path.join(SRC,s+'.svg'),'utf8'); html+=`<div class="r">`+TS.map(t=>`<div class="c" data-t="${t}">${svg}</div>`).join('')+`</div>`; }
  await page.setContent(html); await page.waitForTimeout(300);
  await page.evaluate(()=>{ document.querySelectorAll('.c').forEach(c=>{ const t=+c.dataset.t; document.getAnimations().filter(a=>c.contains(a.effect.target)).forEach(a=>{a.pause(); a.currentTime=t*a.effect.getComputedTiming().duration;}); }); });
  await page.waitForTimeout(200);
  await page.screenshot({path:OUT,fullPage:true});
  await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
