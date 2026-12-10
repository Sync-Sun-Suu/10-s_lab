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
document.getElementById('preview-design').onclick=()=>panel('letters');
document.querySelectorAll('button[data-design]').forEach(b=>b.onclick=()=>{
 document.querySelectorAll('button[data-design]').forEach(x=>{x.classList.toggle('selected',x===b);x.setAttribute('aria-pressed',String(x===b))});
 document.getElementById('paper').dataset.design=b.dataset.design;
});
document.querySelectorAll('[data-style]').forEach((b,index)=>{b.setAttribute('aria-pressed',String(b.classList.contains('selected')));b.onclick=()=>{
 document.querySelectorAll('[data-style]').forEach(x=>{x.classList.toggle('selected',x===b);x.setAttribute('aria-pressed',String(x===b))});
 document.getElementById('paper').className='paper '+b.dataset.style;
 document.getElementById('paper-index').textContent='No. 0'+(index+1);
};});
document.querySelectorAll('[data-size]').forEach(b=>b.onclick=()=>{
 document.querySelectorAll('[data-size]').forEach(x=>{x.classList.toggle('selected',x===b);x.setAttribute('aria-pressed',String(x===b))});
 const size=Number(b.dataset.size),paper=document.getElementById('paper');
 document.documentElement.style.setProperty('--type-scale',size/22);
 paper.style.setProperty('--paper-body',`${14*size/22}px`);
 paper.style.setProperty('--paper-title',`${35*size/22}px`);
 paper.style.setProperty('--paper-signature',`${15*size/22}px`);
});
let timer;
function explain(){const t=document.getElementById('toast');t.textContent='このページはデザイン見本です。プリンタ接続と自動受信は、専用アプリ側で準備しています。';t.classList.add('visible');clearTimeout(timer);timer=setTimeout(()=>t.classList.remove('visible'),5500)}
document.getElementById('connect').onclick=explain;
document.getElementById('receive').onclick=explain;

const dateInput=document.getElementById('date-value');
const dateToggle=document.getElementById('show-date');
const japanDate=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
dateInput.value=japanDate;
document.querySelector('.mini-coffee').innerHTML=TenfoldProof.svg(false);
document.querySelector('.mini-together').innerHTML=TenfoldProof.svg(true);
function updateProof(){
 const paper=document.getElementById('paper'),design=paper.dataset.design;
 const decorated=design==='coffee'||design==='together';
 const date=dateToggle.checked?dateInput.value:'';
 const label=document.getElementById('paper-date');label.hidden=!date;label.textContent=date.replaceAll('-','.');label.dateTime=date;
 const cups=document.getElementById('paper-cups');cups.hidden=!decorated;cups.innerHTML=decorated?TenfoldProof.svg(design==='together'):'';
 const signature=document.querySelector('[data-signature].selected').dataset.signature;
 paper.querySelector('.signature').hidden=!signature;
 paper.querySelector('.signature span').textContent=signature;
 paper.querySelector('.signature b').hidden=true;
 const options={style:document.querySelector('[data-style].selected').dataset.style,size:Number(document.querySelector('[data-size].selected').dataset.size),design,date,signature};
 const status=document.getElementById('proof-status');status.hidden=true;
 TenfoldProof.render(options).catch(()=>{document.getElementById('save-proof').removeAttribute('href');status.textContent='見本を読み込めなかった。ページをもう一度開いてね。';status.hidden=false});
}
document.querySelectorAll('[data-style],[data-size],button[data-design]').forEach(b=>b.addEventListener('click',()=>{
 if(b.dataset.design==='coffee'||b.dataset.design==='together')dateToggle.checked=true;
 updateProof();
}));
document.querySelectorAll('[data-signature]').forEach(b=>b.onclick=()=>{
 document.querySelectorAll('[data-signature]').forEach(x=>{x.classList.toggle('selected',x===b);x.setAttribute('aria-pressed',String(x===b))});
 updateProof();
});
dateInput.addEventListener('change',updateProof);dateToggle.addEventListener('change',updateProof);
updateProof();
