const {createCanvas}=require('@napi-rs/canvas'),fs=require('fs')
const html=fs.readFileSync('../drive.js','utf8')
const view=createCanvas(720,1280)
const document={getElementById:()=>view,createElement:()=>createCanvas(192,192)}
const innerWidth=720,innerHeight=1280,devicePixelRatio=1,localStorage={getItem:()=>null};
const js=html.split("let phaseState='idle'")[0];
eval(js+`
resize();
async function render(){
for(let j=Number(process.argv[2]||0);j<Number(process.argv[3]||660);j++){
 let sec=j/30;draw(sec)
 let alpha=smooth(0,.85,sec)*smooth(4,2.3,sec),end=smooth(18.85,19.75,sec);
 if(alpha||end){
 c.save();c.globalAlpha=alpha+end;c.textAlign="center";
 if(end)rec(0,0,W,375,grad(0,375,[[0,'#03132d55'],[1,'#03132d00']]));
 c.fillStyle=end?'#0a2747':'#fff2db';
 c.font='italic 53px "Playfair Display"';c.fillText(end?'Morning, Sumie.':'Midnight Drive',X,183);
 c.font='13px "DejaVu Sans"';c.fillText(end?'F R O M    1 0     /     1 0 7 1 8':'1 0 7 1 8     /     F I L M    0 2',X,222);
 c.restore()}
 let dat=Buffer.from(c.getImageData(0,0,720,1280).data.buffer);
 if(!process.stdout.write(dat))await new Promise(r=>process.stdout.once("drain",r))
 if(j%60===0)console.error(j)
}}
render()
`);
