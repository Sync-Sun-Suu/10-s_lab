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
    route.fulfill({body:fs.readFileSync(path.join(__dirname,'..',file)),contentType:file.endsWith('.css')?'text/css':file.endsWith('.js')?'text/javascript':file.endsWith('.ttf')?'font/ttf':file.endsWith('.svg')?'image/svg+xml':'text/html'});
   });
   await page.goto('https://tenfold.test/');await page.evaluate(()=>document.fonts.ready);
   assert(await page.locator('#letters').isVisible());
   assert.equal(await page.locator('.printing-lab').textContent(),'printing lab');
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await page.screenshot({path:path.join(out,`letters-${width}.png`),fullPage:true});
   await page.click('#connect');assert.match(await page.locator('#toast').textContent(),/デザイン見本/);
   await page.click('#receive');assert.equal(await page.locator('#receive').getAttribute('aria-checked'),'false');
   await page.click('#explore');assert(await page.locator('#type').isVisible());
   for(const style of ['letter','note','research','postscript','scribble']){
    await page.click(`[data-style="${style}"]`);await page.click('#view-paper');
    assert(await page.locator('#paper').evaluate((el,s)=>el.classList.contains(s),style));
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.click('#explore');
   }
   await page.evaluate(()=>document.fonts.load('20px Yomogi','字はさておき。'));
   assert(await page.evaluate(()=>document.fonts.check('20px Yomogi')));
   let previousSize=0;
   for(const size of [18,22,26,30]){
    await page.click(`[data-size="${size}"]`);await page.click('#view-paper');
    const pixels=await page.locator('.letter-body').evaluate(el=>parseFloat(getComputedStyle(el).fontSize));
    assert(pixels>previousSize);previousSize=pixels;
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.click('#explore');
   }
   await page.screenshot({path:path.join(out,`type-${width}.png`),fullPage:true});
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
  assert.deepEqual(errors,[]);console.log('PASS: 390/768/1440px, five styles, bundled handwriting, four sizes, archive sample, navigation, no overflow or JavaScript errors.');
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
