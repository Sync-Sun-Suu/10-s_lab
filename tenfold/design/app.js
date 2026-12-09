const buttons=[...document.querySelectorAll('.nav')];
function panel(name){
 document.getElementById('toast').classList.remove('visible');
 document.querySelectorAll('.panel').forEach(p=>p.classList.toggle('active',p.id===name));
 buttons.forEach(b=>{b.classList.toggle('active',b.dataset.panel===name);if(b.dataset.panel===name)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
 window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
}
buttons.forEach(b=>b.onclick=()=>panel(b.dataset.panel));
document.getElementById('explore').onclick=()=>panel('type');
document.getElementById('view-paper').onclick=()=>panel('letters');
document.querySelectorAll('[data-style]').forEach((b,index)=>b.onclick=()=>{
 document.querySelectorAll('[data-style]').forEach(x=>{x.classList.toggle('selected',x===b);x.setAttribute('aria-pressed',String(x===b))});
 document.getElementById('paper').className='paper '+b.dataset.style;
 document.getElementById('paper-index').textContent='No. 0'+(index+1);
});
let timer;
function explain(){const t=document.getElementById('toast');t.textContent='このページはデザイン見本です。プリンタ接続と自動受信は、専用アプリ側で準備しています。';t.classList.add('visible');clearTimeout(timer);timer=setTimeout(()=>t.classList.remove('visible'),5500)}
document.getElementById('connect').onclick=explain;
document.getElementById('receive').onclick=explain;
