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
   assert(await page.locator('#letters').isVisible());
   assert.equal(await page.locator('.printing-lab').textContent(),'printing lab');
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await page.screenshot({path:path.join(out,`letters-${width}.png`),fullPage:true});
   await page.click('#connect');assert.match(await page.locator('#toast').textContent(),/デザイン見本/);
   await page.click('#receive');assert.equal(await page.locator('#receive').getAttribute('aria-checked'),'false');
   await page.click('#explore');assert(await page.locator('#type').isVisible());
   for(const style of ['letter','note','research','postscript','scribble','digital']){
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
   assert.equal(new Set(faces).size,6,'All six Japanese samples must render different glyph shapes');
   let previousSize=0, previousCards;
   for(const size of [18,22,26,30]){
    await page.click(`[data-size="${size}"]`);
    const cardSizes=await page.locator('.style-card strong, .style-card .jp-sample').evaluateAll(els=>els.map(el=>parseFloat(getComputedStyle(el).fontSize)));
    assert.equal(cardSizes.length,12);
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
   for(const design of ['plain','grid','frame']){
    await page.click(`button[data-design="${design}"]`);
    assert.equal(await page.locator(`button[data-design="${design}"]`).getAttribute('aria-pressed'),'true');
    await page.click('[data-style="digital"]');
    await page.click('#preview-design');
    assert.equal(await page.locator('#paper').getAttribute('data-design'),design,'Changing type must preserve paper design');
    if(design==='grid')assert.notEqual(await page.locator('#paper').evaluate(el=>getComputedStyle(el).backgroundImage),'none');
    if(design==='frame')assert.equal(await page.locator('#paper').evaluate(el=>getComputedStyle(el,':before').borderStyle),'double');
    await page.screenshot({path:path.join(out,`paper-${design}-${width}.png`),fullPage:true});
    await page.click('#explore');
   }
   await page.click('#view-paper');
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
  assert.deepEqual(errors,[]);console.log('PASS: 390/768/1440px, six distinct Japanese fonts, immediate card/paper resizing, independent paper designs, archive sample, navigation, no overflow or JavaScript errors.');
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
