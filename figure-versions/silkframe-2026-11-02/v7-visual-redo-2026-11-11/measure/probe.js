const { chromium } = require('/Users/hmskhairulazri/Library/Caches/hairline-look/node_modules/playwright-core');
const fs = require('fs');
const URL = process.env.URL || 'http://127.0.0.1:4173/panel-locator.html';
const exe = fs.readdirSync('/Users/hmskhairulazri/Library/Caches/ms-playwright/chromium-1248/chrome-mac-arm64').find(f=>f.endsWith('.app'));
const executablePath = `/Users/hmskhairulazri/Library/Caches/ms-playwright/chromium-1248/chrome-mac-arm64/${exe}/Contents/MacOS/${exe.replace('.app','')}`;
const stats = a => { const s=[...a].sort((x,y)=>x-y); const q=p=>s[Math.min(s.length-1,Math.floor(p*s.length))]; return {n:a.length, avg:+(a.reduce((x,y)=>x+y,0)/a.length).toFixed(2), p50:+q(.5).toFixed(1), p95:+q(.95).toFixed(1), p99:+q(.99).toFixed(1), max:+s[s.length-1].toFixed(1), over20:a.filter(x=>x>20).length, over34:a.filter(x=>x>34).length}; };
async function metrics(cdp){ const {metrics}=await cdp.send('Performance.getMetrics'); const m={}; metrics.forEach(x=>m[x.name]=x.value); return m; }
function diff(a,b,secs){ const o={}; for (const k of ['LayoutCount','RecalcStyleCount','LayoutDuration','RecalcStyleDuration','ScriptDuration','TaskDuration']) o[k]=+((b[k]-a[k])/(k.endsWith('Count')?secs:secs/1000)).toFixed(1); return o; } // counts per s; durations ms per s
async function frames(page, ms){ return page.evaluate(ms=>new Promise(r=>{const d=[];let last=performance.now(),t0=last;function f(n){d.push(n-last);last=n;if(n-t0<ms)requestAnimationFrame(f);else r(d.slice(1));}requestAnimationFrame(f);}),ms); }
async function window_(page,cdp,label,ms,during){ const a=await metrics(cdp); const p=frames(page,ms); if(during) await during(); const d=await p; const b=await metrics(cdp); return {label, frames:stats(d), perSec:diff(a,b,ms/1000)}; }
(async()=>{
  const browser = await chromium.launch({ executablePath, headless:true, args:['--use-angle=metal','--enable-gpu-rasterization','--ignore-gpu-blocklist'] });
  const out={};
  for (const prof of [{name:'desktop',viewport:{width:1440,height:900},deviceScaleFactor:2},{name:'mobile',viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true}]) {
    const ctx = await browser.newContext(prof); const page = await ctx.newPage(); const cdp = await ctx.newCDPSession(page);
    await cdp.send('Performance.enable');
    await page.addInitScript(()=>{ window.__cls=[]; new PerformanceObserver(l=>{for(const e of l.getEntries()) if(!e.hadRecentInput) window.__cls.push({v:+e.value.toFixed(4),t:Math.round(e.startTime),src:(e.sources||[]).map(s=>s.node&&(s.node.className||s.node.nodeName)).slice(0,3)});}).observe({type:'layout-shift',buffered:true}); window.__lt=[]; new PerformanceObserver(l=>{for(const e of l.getEntries()) window.__lt.push({d:Math.round(e.duration),t:Math.round(e.startTime)});}).observe({type:'longtask',buffered:true}); });
    await page.goto(URL,{waitUntil:'load'}); await page.waitForTimeout(2500);
    const r=[]; 
    r.push({gpu: await page.evaluate(()=>{const c=document.createElement('canvas');const g=c.getContext('webgl');const e=g&&g.getExtension('WEBGL_debug_renderer_info');return e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):'none';})});
    r.push(await window_(page,cdp,'idle top (hero: aurora + phone)',4000));
    // hero without aurora
    await page.evaluate(()=>{const c=document.querySelector('.aurora-canvas'); if(c) c.style.display='none';});
    r.push(await window_(page,cdp,'idle top, aurora canvas hidden (still drawing)',3000));
    await page.evaluate(()=>{document.querySelectorAll('.scr-cta').forEach(e=>e.style.animation='none'); const s=document.createElement('style'); s.id='x1'; s.textContent='.scr-cta::after{animation:none!important}'; document.head.append(s);});
    r.push(await window_(page,cdp,'idle top, aurora hidden + CTA tap ring off',3000));
    await page.evaluate(()=>{document.getElementById('x1').remove(); document.querySelectorAll('.scr-cta').forEach(e=>e.style.animation=''); const c=document.querySelector('.aurora-canvas'); if(c) c.style.display='';});
    // scroll to steps
    const stepY = await page.evaluate(()=>document.querySelector('.pl-steps').getBoundingClientRect().top+scrollY);
    await page.evaluate(y=>scrollTo({top:y-40,behavior:'instant'}),stepY); await page.waitForTimeout(800);
    r.push({playing: await page.evaluate(()=>[...document.querySelectorAll('.iso-fig')].map(f=>f.style.getPropertyValue('--illos-play')))});
    r.push(await window_(page,cdp,'idle at steps (figures animating)',5000));
    r.push({runningAnims: await page.evaluate(()=>document.getAnimations().filter(a=>a.playState==='running').length, )});
    // all figures paused
    await page.evaluate(()=>document.querySelectorAll('.iso-fig').forEach(f=>f.style.setProperty('--illos-play','paused')));
    r.push(await window_(page,cdp,'idle at steps, figures force-paused',3000));
    await page.evaluate(()=>scrollTo({top:0,behavior:'instant'})); await page.waitForTimeout(600);
    // continuous scroll through whole page
    const H = await page.evaluate(()=>document.documentElement.scrollHeight-innerHeight);
    r.push({scrollHeight:H});
    r.push(await window_(page,cdp,'wheel scroll full page',7000, async()=>{ await page.mouse.move(prof.viewport.width/2,prof.viewport.height/2); const steps=Math.ceil(H/60); for(let i=0;i<steps;i++){ await page.mouse.wheel(0,60); await page.waitForTimeout(6500/steps);} }));
    r.push({cls: await page.evaluate(()=>({total:+window.__cls.reduce((a,b)=>a+b.v,0).toFixed(4),entries:window.__cls})), longtasks: await page.evaluate(()=>window.__lt)});
    out[prof.name]=r; await ctx.close();
  }
  await browser.close();
  console.log(JSON.stringify(out,null,1));
})().catch(e=>{console.error(e);process.exit(1)});
