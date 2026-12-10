/* Deterministic 384px monochrome stationery proof. No image-generation service. */
window.TenfoldProof=(()=>{
 const cupPath='M12 20 C12 47 21 54 34 54 C47 54 56 45 56 20 M12 22 C17 30 50 30 56 22 M56 24 C78 19 76 43 54 43 M56 29 C69 26 68 37 56 38 M11 52 C1 60 65 65 66 53 M24 14 C18 8 30 7 24 1 M38 14 C32 8 44 7 38 1';
 const coffeePath='M15 21 C23 15 46 15 53 21 C45 27 24 27 15 21 Z';
 function svg(pair){return `<svg viewBox="0 0 ${pair?150:90} 80" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><g transform="translate(4 9)" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${cupPath}"/><path d="${coffeePath}" fill="currentColor"/>${pair?`<g transform="translate(145 0) scale(-1 1)"><path d="${cupPath}"/><path d="${coffeePath}" fill="currentColor"/></g>`:''}</g></svg>`}
 function cups(ctx,pair,y){
  ctx.save();ctx.translate(pair?146:165,y);ctx.scale(.55,.55);ctx.strokeStyle='#111';ctx.fillStyle='#111';ctx.lineWidth=2;ctx.lineCap='round';
  ctx.stroke(new Path2D(cupPath));ctx.fill(new Path2D(coffeePath));
  if(pair){ctx.translate(145,0);ctx.scale(-1,1);ctx.stroke(new Path2D(cupPath));ctx.fill(new Path2D(coffeePath))}
  ctx.restore();
 }
 function wrap(ctx,text,width){
  const lines=[];
  for(const paragraph of text.split('\n')){
   let line='';
   for(const ch of Array.from(paragraph)){
    if(line&&ctx.measureText(line+ch).width>width){
     // Break Latin text at its last space when possible; Japanese can break by character.
     const space=line.lastIndexOf(' ');
     if(space>line.length/2){lines.push(line.slice(0,space));line=line.slice(space+1)+ch}
     else{lines.push(line);line=ch}
    }else line+=ch;
   }
   lines.push(line);
  }
  return lines;
 }
 let generation=0;
 async function render(options){
  const token=++generation,{style,size,design,date}=options;
  const paper=document.getElementById('paper');
  const family=getComputedStyle(paper.querySelector('.letter-body')).fontFamily;
  const titleFamily=getComputedStyle(paper.querySelector('h2')).fontFamily;
  await Promise.all([document.fonts.load(`${size}px ${family}`,'なんでもない日の、Sumieへ'),document.fonts.load(`${size+16}px ${titleFamily}`,'Some things deserve paper.')]);
  if(token!==generation)return;
  const draft=document.createElement('canvas'),ctx=draft.getContext('2d');
  const ops=[];let y=30;
  const block=(text,font,lineHeight,align='left',gap=0)=>{
   ctx.font=font;
   for(const line of wrap(ctx,text,328)){
    ops.push({text:line,font,align,y});y+=lineHeight;
   }y+=gap;
  };
  const dated=date?date.replaceAll('-','.'):'';
  block('TYPE SAMPLE                        '+document.getElementById('paper-index').textContent,'9px monospace',18,'left',8);
  if(dated)block(dated,'12px monospace',24,'center',8);
  const htmlText=el=>el.innerHTML.replace(/<br\s*\/?\s*>/gi,'\n').replace(/<[^>]*>/g,'');
  block(htmlText(paper.querySelector('h2')),`${style==='postscript'?'italic ':''}${size+16}px ${titleFamily}`,(size+16)*1.3,'left',22);
  block(htmlText(paper.querySelector('.letter-body')),`${size}px ${family}`,size*1.9,'left',28);
  const decorated=design==='coffee'||design==='together';
  if(decorated)block('10より ♡',`${size}px ${family}`,size*1.5,'right',12);
  else{
   block('With a little more,',`italic 17px Georgia,serif`,26,'left');
   ops.push({text:'10',font:'italic 30px Georgia,serif',align:'right',y:y-28});y+=12;
  }
  const cupY=y;
  if(decorated)y+=52;
  block('TENFOLD','9px monospace',18,'left',16);
  draft.width=384;draft.height=Math.ceil(y+12);
  ctx.fillStyle='#fff';ctx.fillRect(0,0,384,draft.height);
  if(design==='grid'){
   ctx.strokeStyle='#ddd';ctx.lineWidth=.6;ctx.beginPath();
   for(let x=12;x<384;x+=24){ctx.moveTo(x,12);ctx.lineTo(x,draft.height-12)}
   for(let yy=12;yy<draft.height;yy+=24){ctx.moveTo(12,yy);ctx.lineTo(372,yy)}ctx.stroke();
  }
  if(design==='frame'){ctx.strokeStyle='#777';ctx.lineWidth=1;for(const n of [12,16])ctx.strokeRect(n,n,384-2*n,draft.height-2*n)}
  if(decorated){
   ctx.strokeStyle='#111';ctx.lineWidth=1.2;ctx.beginPath();
   for(const [x,yy,sx,sy] of [[12,12,1,1],[372,12,-1,1],[12,draft.height-12,1,-1],[372,draft.height-12,-1,-1]]){ctx.moveTo(x+14*sx,yy);ctx.lineTo(x,yy);ctx.lineTo(x,yy+14*sy)}ctx.stroke();
  }
  ctx.fillStyle='#111';ctx.textBaseline='top';
  for(const op of ops){ctx.font=op.font;ctx.textAlign=op.align;ctx.fillText(op.text,op.align==='center'?192:op.align==='right'?356:28,op.y)}
  if(decorated)cups(ctx,design==='together',cupY);
  // X6h uses sixteen darkness levels. Preserve antialiased characters in neutral gray.
  const pixels=ctx.getImageData(0,0,384,draft.height);
  for(let i=0;i<pixels.data.length;i+=4){const v=Math.round(pixels.data[i]/17)*17;pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=v;pixels.data[i+3]=255}ctx.putImageData(pixels,0,0);
  if(token!==generation)return;
  const target=document.getElementById('print-canvas');target.width=384;target.height=draft.height;target.getContext('2d').drawImage(draft,0,0);target.dataset.rendered=JSON.stringify(options);
  const save=document.getElementById('save-proof');save.href=draft.toDataURL('image/png');save.download=`Tenfold-${style}-${design}${date?'-'+date:''}.png`;
 }
 return {svg,render};
})();
