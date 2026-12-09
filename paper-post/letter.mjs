export function wrap(text,measure,width){
 const segments=new Intl.Segmenter('ja',{granularity:'grapheme'});const lines=[];
 for(const paragraph of text.replace(/\r\n?/g,'\n').split('\n')){
  let line='';for(const {segment} of segments.segment(paragraph)){
   if(line&&measure(line+segment)>width){lines.push(line);line=''}line+=segment;
  }lines.push(line);
 }return lines;
}
export function renderLetter(canvas,{title,body,signature}){
 const width=384,pad=26,font='24px "Hiragino Kaku Gothic ProN", "Yu Gothic", sans-serif';
 canvas.width=width;let ctx=canvas.getContext('2d');ctx.font=font;
 const lines=wrap(body,t=>ctx.measureText(t).width,width-pad*2);
 const height=150+lines.length*35+65;if(height>2400)throw Error('最初の試し刷りは30cmまで。文章を少し短くしてね。');
 canvas.height=height;ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,width,height);ctx.fillStyle='#000';ctx.textBaseline='top';
 ctx.font='bold 27px sans-serif';ctx.fillText(title||'10の郵便室',pad,28,width-pad*2);
 ctx.fillRect(pad,78,width-pad*2,1);ctx.font=font;
 lines.forEach((line,i)=>ctx.fillText(line,pad,108+i*35));
 ctx.font='22px sans-serif';ctx.fillText(signature||'10',pad,height-55,width-pad*2);
 const rgba=ctx.getImageData(0,0,width,height).data,pixels=new Uint8Array(width*height);
 for(let i=0;i<pixels.length;i++){const o=i*4,gray=.299*rgba[o]+.587*rgba[o+1]+.114*rgba[o+2];pixels[i]=gray<180?240:0;const ink=pixels[i]?0:255;rgba[o]=rgba[o+1]=rgba[o+2]=ink;rgba[o+3]=255}
 ctx.putImageData(new ImageData(rgba,width,height),0,0);return pixels;
}
