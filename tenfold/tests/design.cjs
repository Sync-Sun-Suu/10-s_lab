const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
(async()=>{
 const out=process.env.TENFOLD_REVIEW_DIR || '/tmp/tenfold-review';fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH || '/usr/bin/chromium',args:['--no-sandbox']});
 const errors=[];
 try {
  for(const width of [390,768,1440]){
   const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});
   page.on('pageerror',e=>errors.push(e.message));
   await page.route('https://tenfold.test/**',route=>{
    const file=new URL(route.request().url()).pathname.slice(1)||'index.html';
    route.fulfill({body:fs.readFileSync(path.join(__dirname,'..',file)),contentType:file.endsWith('.css')?'text/css':file.endsWith('.js')?'text/javascript':file.endsWith('.woff2')?'font/woff2':file.endsWith('.ttf')?'font/ttf':file.endsWith('.svg')?'image/svg+xml':'text/html'});
   });
   await page.goto('https://tenfold.test/');await page.evaluate(()=>document.fonts.ready);
   await page.waitForFunction(()=>document.getElementById('print-canvas').dataset.rendered);
   assert(await page.locator('#letters').isVisible());
   assert.equal(await page.locator('.printing-lab').textContent(),'printing lab');
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await page.screenshot({path:path.join(out,`letters-${width}.png`),fullPage:true});
   await page.click('#connect');assert.match(await page.locator('#toast').textContent(),/デザイン見本/);
   await page.click('#receive');assert.equal(await page.locator('#receive').getAttribute('aria-checked'),'false');
   await page.click('#explore');assert(await page.locator('#type').isVisible());
   for(const style of ['letter','note','research','postscript','scribble','digital','handletter']){
    await page.click(`[data-style="${style}"]`);await page.click('#view-paper');
    assert(await page.locator('#paper').evaluate((el,s)=>el.classList.contains(s),style));
    const paperFamily=await page.locator('#paper .letter-body').evaluate(el=>getComputedStyle(el).fontFamily);
    const sampleFamily=await page.locator(`[data-style=\"${style}\"] .jp-sample`).evaluate(el=>getComputedStyle(el).fontFamily);
    assert.equal(paperFamily,sampleFamily,'Paper must use the same Japanese font as its card');
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.click('#explore');
   }
   assert.equal(await page.locator('#type-title').textContent(),'書体');
   const faces=await page.evaluate(async()=>{
    const results=[];
    for(const sample of document.querySelectorAll('.jp-sample')){
     const computed=getComputedStyle(sample),family=computed.fontFamily;
     if(parseFloat(computed.fontSize)<18)throw new Error('Japanese sample is too small');
     await document.fonts.load('24px '+family,'今日は、ここまで。また明日、続きを。');
     if(!document.fonts.check('24px '+family))throw new Error('Font missing: '+family);
     const canvas=document.createElement('canvas');canvas.width=650;canvas.height=60;
     const ctx=canvas.getContext('2d');ctx.font='24px '+family;ctx.fillText('今日は、ここまで。また明日、続きを。',0,40);
     results.push(canvas.toDataURL());
    }
    return results;
   });
   assert.equal(new Set(faces).size,7,'All seven Japanese samples must render different glyph shapes');
   let previousSize=0, previousCards;
   for(const size of [18,22,26,30]){
    await page.click(`[data-size="${size}"]`);
    const cardSizes=await page.locator('.style-card strong, .style-card .jp-sample').evaluateAll(els=>els.map(el=>parseFloat(getComputedStyle(el).fontSize)));
    assert.equal(cardSizes.length,14);
    if(previousCards)cardSizes.forEach((n,i)=>assert(n>previousCards[i],'Every English/Japanese card sample must resize immediately'));
    previousCards=cardSizes;
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.click('#view-paper');
    const pixels=await page.locator('.letter-body').evaluate(el=>parseFloat(getComputedStyle(el).fontSize));
    assert(pixels>previousSize);previousSize=pixels;
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.click('#explore');
   }
   await page.click('[data-size="22"]');
   await page.screenshot({path:path.join(out,`type-${width}.png`),fullPage:true});
   for(const design of ['plain','grid','frame','coffee','together']){
    await page.click(`button[data-design="${design}"]`);
    assert.equal(await page.locator(`button[data-design="${design}"]`).getAttribute('aria-pressed'),'true');
    await page.click('[data-style="digital"]');
    await page.click('#preview-design');
    await page.waitForFunction(d=>JSON.parse(document.getElementById('print-canvas').dataset.rendered).design===d,design);
    assert.equal(await page.locator('#paper').getAttribute('data-design'),design,'Changing type must preserve paper design');
    if(design==='grid')assert.notEqual(await page.locator('#paper').evaluate(el=>getComputedStyle(el).backgroundImage),'none');
    if(design==='frame')assert.equal(await page.locator('#paper').evaluate(el=>getComputedStyle(el,':before').borderStyle),'double');
    await page.screenshot({path:path.join(out,`paper-${design}-${width}.png`),fullPage:true});
    await page.click('#explore');
   }
   await page.click('[data-style="handletter"]');
   await page.click('[data-signature="10より ♡"]');
   await page.fill('#date-value','2026-12-10');await page.locator('#date-value').dispatchEvent('change');
   await page.click('#view-paper');
   await page.waitForFunction(()=>{const s=JSON.parse(document.getElementById('print-canvas').dataset.rendered);return s.style==='handletter'&&s.date==='2026-12-10'});
   const inkFaces=await page.evaluate(async()=>{
    const loaded=await document.fonts.load('22px TenfoldInk','Sumieへ 今日の嬉しさを、一枚に。10');
    return loaded.length && ['.face-handletter','[data-style="handletter"] .jp-sample','#paper h2','#paper .letter-body','#paper .signature span']
      .every(selector=>getComputedStyle(document.querySelector(selector)).fontFamily.startsWith('TenfoldInk'));
   });
   assert(inkFaces,'Dear Sumie must load Tenfold Ink for the card, paper and signature');
   assert.equal(await page.locator('#paper-date').textContent(),'2026.12.10');
   assert.equal(await page.locator('.signature span').textContent(),'10より ♡');
   assert(await page.locator('#paper-cups svg').isVisible());
   assert.match(await page.locator('#save-proof').getAttribute('href'),/^data:image\/png;base64,/);
   const proof=await page.locator('#print-canvas').evaluate(c=>{
    const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let ink=0;
    for(let i=0;i<d.length;i+=4){if(d[i]!==d[i+1]||d[i]!==d[i+2]||d[i]%17!==0||d[i+3]!==255)throw Error('Proof must be opaque 16-level monochrome');if(d[i]<128)ink++}
    return {width:c.width,height:c.height,ink,url:c.toDataURL()};
   });
   assert.equal(proof.width,384);assert(proof.ink>1000);assert(proof.height>400);
   fs.writeFileSync(path.join(out,`print-letter-${width}.png`),Buffer.from(proof.url.split(',')[1],'base64'));
   await page.screenshot({path:path.join(out,`coffee-letter-${width}.png`),fullPage:true});
   let unsignedHeight;
   for(const signature of ['', '10', '10より ♡']){
    await page.click('#explore');await page.click(`[data-signature="${signature}"]`);
    await page.click('[data-style="digital"]');await page.click('button[data-design="plain"]');await page.click('button[data-design="together"]');
    await page.click('#view-paper');
    await page.waitForFunction(s=>JSON.parse(document.getElementById('print-canvas').dataset.rendered).signature===s,signature);
    assert.equal(await page.locator('.signature').isVisible(),Boolean(signature));
    assert.equal(await page.locator('.signature span').textContent(),signature);
    const h=await page.locator('#print-canvas').evaluate(c=>c.height);
    if(!signature)unsignedHeight=h;else assert(h>unsignedHeight,'No signature removes its print spacing');
   }
   await page.click('#explore');await page.uncheck('#show-date');await page.click('#view-paper');
   await page.waitForFunction(()=>JSON.parse(document.getElementById('print-canvas').dataset.rendered).date==='');
   assert(await page.locator('#paper-date').isHidden());
   await page.click('.archive-sample summary');assert(await page.locator('.archive-body').isVisible());
   assert.match(await page.locator('.archive-sample').textContent(),/実際の印刷履歴ではありません/);
   await page.screenshot({path:path.join(out,`scribble-${width}.png`),fullPage:true});
   await page.click('[data-panel="settings"]');
   assert(await page.locator('#settings').isVisible());
   assert.match(await page.locator('#settings').textContent(),/印刷指示は送信されません/);
   assert.equal(await page.locator('#settings a').getAttribute('href'),'../paper-post/?v=2');
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await page.screenshot({path:path.join(out,`settings-${width}.png`),fullPage:true});
   await page.close();
  }
  assert.deepEqual(errors,[]);console.log('PASS: 390/768/1440px, seven distinct Japanese fonts, immediate card/paper resizing, five paper designs, dated coffee proof and monochrome PNG, archive sample, navigation, no overflow or JavaScript errors.');
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
