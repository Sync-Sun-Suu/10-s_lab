const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 try{
  for(const width of [390,744]){
   const p=await browser.newPage({viewport:{width,height:844}});
   await p.goto(process.env.AXIOM_TEST_URL||'http://127.0.0.1:3000/axiom-birthday.html');await p.waitForFunction(()=>ready);
   await p.click('#openMoon');await p.waitForTimeout(2600);
   const spread=await p.evaluate(()=>{const stars=[...document.querySelectorAll('.moonConfetti i')].map(n=>n.getBoundingClientRect()),card=$('envelopeBody').getBoundingClientRect();return {width:Math.max(...stars.map(r=>r.right))-Math.min(...stars.map(r=>r.left)),card:card.width,y:stars[0].y,overflow:document.documentElement.scrollWidth>innerWidth}});
   assert(spread.width>spread.card*1.25,'Confetti must spread visibly beyond the card');assert(!spread.overflow);
   await p.waitForTimeout(1800);
   assert(await p.evaluate(y=>document.querySelector('.moonConfetti i').getBoundingClientRect().y>y+15,spread.y),'After the outward burst, particles must drift downward');
   await p.waitForFunction(()=>$('letterDialog').open);await p.waitForTimeout(2500);
   assert(await p.evaluate(()=>Number(getComputedStyle($('letterDialog')).opacity)>.75),'Paper should gain density without lingering at half opacity');
   await p.waitForTimeout(2400);
   assert(await p.evaluate(()=>getComputedStyle($('letterDialog')).opacity==='1'&&getComputedStyle($('letterDialog')).backgroundColor==='rgb(9, 19, 35)'),'Finished paper must be fully opaque');
   await p.keyboard.press('Escape');await p.waitForTimeout(1200);
   assert(await p.evaluate(()=>[...$('moonLetter').children].every(n=>Number(getComputedStyle(n).opacity)===0)),'Ink must disappear before the paper dissolves onto the envelope');
   await p.waitForFunction(()=>!letterClosing);await p.waitForTimeout(1300);
   assert(await p.evaluate(()=>!document.body.classList.contains('letterQuiet')&&getComputedStyle($('moonInvitation')).opacity==='1'),'Invitation returns after the fold settles');
   await p.close();
  }
  console.log('PASS: 390/744px broad falling confetti, no overflow, denser stationary reveal, fully opaque reading paper, ink-before-paper closing and delayed invitation.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
