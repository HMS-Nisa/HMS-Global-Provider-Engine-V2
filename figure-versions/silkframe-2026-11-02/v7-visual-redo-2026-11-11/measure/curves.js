// Per-track motion metrics, sampled at 60 fps by seeking each figure's CSS animations.
const { chromium } = require('/Users/hmskhairulazri/Library/Caches/hairline-look/node_modules/playwright-core');
const fs=require('fs');
const URL = process.env.URL || 'http://127.0.0.1:4173/panel-locator.html';
const dir='/Users/hmskhairulazri/Library/Caches/ms-playwright/chromium-1248/chrome-mac-arm64/';
const executablePath=dir+fs.readdirSync(dir).filter(f=>f.endsWith('.app')).map(f=>f+'/Contents/MacOS/'+f.replace('.app',''))[0];
(async()=>{
  const browser=await chromium.launch({executablePath,headless:true});
  const page=await (await browser.newContext({viewport:{width:1440,height:900},deviceScaleFactor:1})).newPage();
  await page.goto(URL,{waitUntil:'load'}); await page.waitForTimeout(1500);
  const res=await page.evaluate(()=>{
    const out={};
    document.querySelectorAll('.iso-fig').forEach(fig=>{
      fig.style.setProperty('--illos-play','paused');
      const svg=fig.querySelector('svg'), name=svg.getAttribute('class');
      const anims=svg.getAnimations({subtree:true}).filter(a=>a.animationName&&!a.animationName.endsWith('_clock'));
      if(!anims.length) return;
      const dur=anims[0].effect.getComputedTiming().duration, N=Math.round(dur/1000*60);
      // one track per animated element; measure the first leaf shape inside it
      const tracks=anims.map(a=>{ const el=a.effect.target; const leaf=el.matches('path,ellipse,circle')?el:el.querySelector('path,ellipse,circle'); return {k:a.animationName.split('_')[1], a, el, leaf, s:[]}; });
      for(let i=0;i<=N;i++){ const t=Math.min(i/N*dur, dur-0.01); anims.forEach(a=>a.currentTime=t);
        tracks.forEach(T=>{ const r=T.leaf.getBoundingClientRect(); T.s.push([r.left+r.width/2, r.top+r.height/2, r.height, +getComputedStyle(T.el).opacity]); }); }
      const o={};
      tracks.forEach(T=>{ if(o[T.k]) return; const sp=[], still=[]; for(let i=1;i<T.s.length;i++) sp.push(Math.hypot(T.s[i][0]-T.s[i-1][0], T.s[i][1]-T.s[i-1][1]) + Math.abs(T.s[i][2]-T.s[i-1][2])/2);
        const ys=T.s.map(a=>a[1]), xs=T.s.map(a=>a[0]); const travel=Math.hypot(Math.max(...xs)-Math.min(...xs), Math.max(...ys)-Math.min(...ys));
        const moving=sp.map(v=>v>0.005); const first=moving.indexOf(true);
        // frames from the first frame of motion until 0.5 css px has been covered: "does it start at once"
        let acc=0, lag=-1; if(first>=0){ for(let i=first;i<sp.length;i++){ acc+=sp[i]; if(acc>=0.5){ lag=i-first+1; break; } } }
        o[T.k]={travelPx:+travel.toFixed(1), peakPxPerFrame:+Math.max(...sp).toFixed(2), movingFrames:moving.filter(Boolean).length, crawlFrames:sp.filter(v=>v>0.005&&v<0.15).length, framesToHalfPx:lag, stillPct:Math.round(100*moving.filter(v=>!v).length/moving.length), seam:+Math.hypot(T.s[0][0]-T.s[T.s.length-1][0],T.s[0][1]-T.s[T.s.length-1][1]).toFixed(2)}; });
      // whole-figure stillness: share of frames where nothing in the figure changes
      let stillFrames=0; for(let i=1;i<=N;i++){ if(tracks.every(T=>Math.abs(T.s[i][0]-T.s[i-1][0])+Math.abs(T.s[i][1]-T.s[i-1][1])+Math.abs(T.s[i][2]-T.s[i-1][2])<0.005 && Math.abs(T.s[i][3]-T.s[i-1][3])<0.002)) stillFrames++; }
      out[name]={cycleMs:dur, cssPxPerUnit:+(svg.getBoundingClientRect().width/480).toFixed(3), figureStillPct:Math.round(100*stillFrames/N), tracks:o};
    });
    return out;
  });
  console.log(JSON.stringify(res,null,1));
  await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
