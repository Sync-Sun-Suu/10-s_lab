
const $=id=>document.getElementById(id),canvas=$('view'),c=canvas.getContext('2d',{alpha:false});
let limit=1650,slow=0;let W,H=1000,X,dpr,seed=10718;
const {sin,cos,exp,pow,sqrt,PI,abs,min,max,floor}=Math,T=PI*2,rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const dots=Array.from({length:1350},()=>Array.from({length:6},rand));
const clamp=x=>Math.max(0,Math.min(1,x)),smooth=(a,b,x)=>{let m=clamp((x-a)/(b-a));return m*m*(3-2*m)},mix=(a,b,v)=>a+(b-a)*v;
function resize(){let h=innerHeight,w=innerWidth;W=1000*w/h;X=W/2;dpr=min(devicePixelRatio,limit/max(w,h));canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);c.setTransform(canvas.width/W,0,0,canvas.height/H,0,0)}
function grad(a,b,stops){let g=c.createLinearGradient(0,a,0,b);for(let [s,col] of stops)g.addColorStop(s,col);return g}
function rec(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
function path(pts,col,width=0){c.beginPath();for(let i=0;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);paint(col,width)}
function paint(col,width){if(width){c.strokeStyle=col;c.lineWidth=width;c.stroke()}else{c.fillStyle=col;c.fill()}}
function oval(x,y,w,h,col){c.beginPath();c.ellipse(x,y,w,h,0,0,T);paint(col)}
let stamps={};
function light(x,y,r,col,bright=1,h=r){
 if(r<=0||bright<=0)return;
 if(!stamps[col]){let z=document.createElement('canvas');z.width=z.height=192;let q=z.getContext('2d'),g=q.createRadialGradient(96,96,0,96,96,96);for(let [i,v] of [[0,'ff'],[.09,'b5'],[.25,'65'],[.52,'24'],[1,'00']])g.addColorStop(i,col+v);q.fillStyle=g;q.fillRect(0,0,192,192);stamps[col]=z}
 let save=c.globalAlpha;c.globalAlpha*=clamp(bright);c.drawImage(stamps[col],x-r,y-h,2*r,2*h);c.globalAlpha=save;
}
function star(x,y,r,col){light(x,y,r*6,col,.74);light(x,y,r*7,col,.63,r*.33);light(x,y,r*.28,col,.8,r*4);oval(x,y,r*.61,r*.61,'#fff9df')}
function sky(t,dawn,sea,Y){
 rec(0,0,W,Y+1,grad(0,Y,[[0,'#01061c'],[.5,'#13275a'],[.77,'#474988'],[.95,'#fa8e89'],[1,'#ffd2ad']]));
 let sun=X-min(W*.27,268),sy=Y-44;
 for(let i=0;i<420;i++){let [x,y,r,v]=dots[i];c.globalAlpha=(.38+.25*sin(t+v*5))*smooth(Y,Y*.52,y*Y);oval(x*W,y*Y,r*1.4+.22,r*1.4+.22,'#cbeeff')}
 c.globalAlpha=1;light(X+80,Y-225,320,'#857adc',.25);
 let mx=X+min(W*.236,220),my=Y-250;
 light(mx,my,146,'#b8eaff',.6);oval(mx,my,27,27,'#fffae5');
 if(dawn>0){c.globalAlpha=dawn;rec(0,0,W,Y+2,grad(0,Y,[[0,'#3375ab'],[.48,'#9bcbdb'],[.79,'#ffb599'],[.94,'#ffd587'],[1,'#fff2b0']]));
 light(sun,sy,260,'#ffaf5a');oval(sun,sy,32,32,'#ffffda');light(sun,sy,115,'#fffdd8',.75)}
 for(let i=0;i<84;i++){let [x,y,w,h,u,v]=dots[i+91];let yy=Y-260*pow(y,2)-4;
 c.globalAlpha=(.04+.25*u)*(.62+dawn*.38);oval((x*(W+440)+t*2)%(W+440)-200,yy,21+164*w,h*9+1,dawn>.5?'#fffbe8':'#ffd6ef')}
 c.globalAlpha=1;
 rec(0,Y,W,1000-Y,grad(Y,950,[[0,dawn>.5?'#f6c6a3':'#7d5280'],[.18,dawn>.5?'#59a1b7':'#254265'],[1,'#030e22']]));
 for(let i=0;i<650;i++){
 let [x,y,w,h,a]=dots[i],yy=Y+y*y*365,xx=x*W;let loc=dawn>.5?sun:mx;
 c.globalAlpha=(.26+.2*sin(t*3+90*h))*(.28+.72*(1-y));
 rec(xx,yy,1+(5+y*42)*w,.4+1.6*h,abs(xx-loc)<(20+w*107)?'#fff4c1':'#74e3ff')}
 c.globalAlpha=1;
 for(let i=0;i<3;i++){let pts=[-1,Y+22];for(let a=0;a<W+12;a+=6){let v=a+t*3+i*33;
 pts.push(a,Y+4-(22+i*6+11*sin(v*.041)+6*cos(v*.07)+13*cos(v*.014))*smooth(.20,.48,abs(a/W-.48))-(a>W*.58?11+11*sin(v*.013):0))}pts.push(W+12,Y+22);path(pts,['#76678a','#41466a','#132542'][i])}
 for(let i=0;i<130;i++){let [x,y,b,h]=dots[i];if(x>.2&&x<.61)continue;let xx=x*W,yy=Y-3-y*13;
 rec(xx,yy,2,2,b>.66?'#ffb168':'#cde8ff');if(h>.68)light(xx,yy,11,'#ffb767',.8)}
 if(sea<=.001)return;
 c.globalAlpha=sea;rec(0,0,W,1000,grad(0,900,[[0,'#1989a7'],[.24,'#07547a'],[.58,'#042853'],[1,'#030922']]));
 light(X,35,750,'#65efea',.65,384);
 for(let i=0;i<70;i++){let [x,y,w,h]=dots[i];let xx=x*(W+250)-100+sin(t*.41+i)*18;
 c.globalAlpha=sea*(.03+.10*h);path([xx,0,xx+21*w,0,xx+(xx-X)*.85-110+90*w,730,xx+(xx-X)*.85-171,740],grad(0,640,[[0,'#a7fff7'],[1,'#7afcff00']]))}
 for(let i=0;i<260;i++){let [x,y,w,h,b]=dots[i+51];let xx=x*W,yy=y*y*135+sin(t*1.5+x*74)*6;
 c.globalAlpha=sea*(1-y)*(.12+.31*h);oval(xx,yy,w*48,1+b*3,'#a5fffd')}
 c.globalAlpha=sea;light(X,Y-6,240,'#27aeca',.68,136);
 for(let i=0;i<370;i++){let [a,b,w,h,r]=dots[i];let y=(b*1100+1100-t*(9+h*22))%1100,x=a*W+sin(t+i)*9;
 c.globalAlpha=sea*(.06+.48*w);oval(x,y,.32+r*r*1.86,.32+r*r*1.86,'#d1feff');if(r>.95)light(x,y,18,'#9fecff',.7)}
 c.globalAlpha=1;
}
function manta(x,y,size,phase,bank){
 c.save();c.translate(x,y);c.rotate(bank);c.scale(size,size);
 let flap=sin(phase)*.19,up=cos(phase)*.13;
 c.beginPath();c.moveTo(0,.18);c.bezierCurveTo(-.016,.39,.04,.73,.09+.10*sin(phase*.75),.94);c.bezierCurveTo(.05+.09*sin(phase*.75),.63,.03,.39,.019,.16);paint('#00162b');
 for(let s of [-1,1]){
 c.save();c.scale(s,1);c.beginPath();c.moveTo(-.02,-.236);
 c.bezierCurveTo(.25,-.258,.43,-.108+up*.54,.97,-.29+flap+up);
 c.bezierCurveTo(.79,-.04+flap,.39,.145+up*.4,.271,.127);c.quadraticCurveTo(.116,.16,.048,.255);c.lineTo(-.022,.21);c.closePath();
 let g=c.createLinearGradient(.03,0,.86,0);
 for(let [a,b] of [[0,'#173e58'],[.25,'#062839'],[.7,'#011327'],[1,'#18607b']])g.addColorStop(a,b);paint(g);paint('#75c7d8',.0028);
 c.save();c.clip();
 for(let i=0;i<101;i++){
 let [x,y,w,h]=dots[i],xx=.86*x+.07,yy=-.15+.31*y+xx*(flap+up-.145);
 oval(xx,yy,.0015+.004*h,.0011+.003*h,'#8aced579')}
 c.restore();
 c.beginPath();c.moveTo(.003,-.24);c.bezierCurveTo(.07,-.245,.144,-.272,.131,-.345);c.bezierCurveTo(.206,-.306,.166,-.186,.144,-.162);c.lineTo(.005,-.126);paint('#09253a');
 c.beginPath();c.moveTo(.097,-.242);c.quadraticCurveTo(.142,-.295,.131,-.345);paint('#93d1d7',.004);
 c.restore()}
 c.beginPath();c.moveTo(0,.24);c.bezierCurveTo(-.14,.15,-.25,-.22,-.09,-.227);c.lineTo(.09,-.227);c.bezierCurveTo(.25,-.22,.14,.15,0,.24);paint(grad(-.24,.23,[[0,'#0a293c'],[.36,'#578395'],[.67,'#356278'],[1,'#02253b']]));
 for(let s of [-1,1])for(let i=0;i<5;i++){let yy=-.116+i*.029;c.beginPath();c.moveTo(.042*s,yy);c.quadraticCurveTo(.096*s,yy+.005,(.123-i*.007)*s,yy-.019);paint('#0b3448',.008)}
 c.restore()
}
function fish(x,y,s,a,t,col){
 c.save();c.translate(x,y);c.rotate(a);c.scale(s,s);
 c.beginPath();c.moveTo(1,0);c.quadraticCurveTo(.35,-.53,-.65,-.04);c.lineTo(-1.13,-.28);c.lineTo(-1.05,.25);c.lineTo(-.65,.035);c.quadraticCurveTo(.3,.45,1,0);paint(col);c.restore()
}
function underwater(t,sea){
 if(!sea)return;
 for(let i=0;i<115;i++){let [a,b,v,h,q]=dots[i+20],k=(t-6.2)*.103+a*.59;
 let u=k*W-W*.57, y=345+65*sin(k*6-.37*t)+118*(b-.5)*(1+.54*cos(a*6))+13*sin(3*t+i);
 c.globalAlpha=sea*(.18+.65*q);fish(u,y,3+v*9,.33*cos(k*6-.37*t)+.18*sin(i+t*3),t,h>.88?'#ffd399':'#001933')}
 c.globalAlpha=sea;
 let u=(t-8)/8,mag=(.12+.88*pow(clamp(u),1.82))*min(860,W*.95);
 let x=X+min(430,W*.43)*cos(u*4.72+1.32)*.54,y=446-775*pow(max(0,u),2.23);
 c.globalAlpha=sea*smooth(0,.09,u)*smooth(1.106,.91,u);if(u>0&&u<1.11)manta(x,y,mag,2.6*t,sin(t)*.16-.13);
 c.globalAlpha=1
}
function road(t,dawn,sea,Y){
 let D=dawn>.5,C=sea>.69?'#69eeff':'#ffc077';
 let curve=(n)=>X+sin(.48*t+.65)*min(W*.16,106)*(1-n)*(1-2.4*n);
 let at=(z,lane)=>[curve(z)+lane*z,Y+z*400];
 function stripe(left,right,from,to,col){
 let a=[],b=[];
 for(let i=0;i<=24;i++){let z=mix(from,to,i/24);a.push(...at(z,left));b.unshift(...at(z,right))}
 path(a.concat(b),col)
 }
 stripe(-1220,1220,.007,1.2,grad(Y,930,[[0,D?'#b89a99':'#4b668a'],[.35,D?'#786b77':'#102440'],[1,'#030816']]));
 stripe(-1150,1150,0,1.2,grad(Y,915,[[0,D?'#eaceac':'#718aa5'],[.5,D?'#837883':'#182841'],[1,'#070f22']]));
 for(let i=0;i<380;i++){let [x,b,w,h,r]=dots[i];let z=1/(1+(b*48-t*6+192)%48);
 let [xx,yy]=at(z,(x-.5)*2310);rec(xx,yy,(w*50+8)*z,z*3.6,r>.68?'#d6eeff25':'#01051839')}
 stripe(-1000,-982,.012,1.05,'#d8e7ec');
 stripe(295,312,.012,1.05,'#fdac62');stripe(325,334,.012,1.05,'#ffb257');
 stripe(1000,1018,.012,1.05,'#e8efef');
 for(let i=50;i>=0;i--){
 let z=1/(.64+(i*3-t*5.4+306)%153),p=1/(1/z+.98);
 stripe(-344,-318,p,z,'#d6f9ff');
 }
 for(let s of [-1,1]){
 for(let rail of [1,2]){
 let a=[],b=[];
 for(let i=0;i<70;i++){let z=i/66,[x,y]=at(z,s*1100);a.push(x,y-z*(91*rail+14));b.unshift(x,y-z*91*rail)}
 path(a.concat(b),D?'#514354':'#0d192c');path(a,D?'#ffd986':'#74a0b9',1.25)
 }
 for(let i=39;i>=0;i--){
 let z=1/(.59+(i*1.6-t*4.36+140.8)%64),[xx,yy]=at(z,s*1100);
 if(xx<-80||xx>W+80)continue;
 rec(xx,yy-183*z,24*z,184*z,D?'#322b38':'#10223b');
 rec(xx,yy-163*z,8*z,23*z,C);light(xx,yy-155*z,36*z,C,.82)
 }
 for(let i=24;i>=0;i--){
 let z=1/(.56+(i*4.6-t*3.47+230)%115),[xx,yy]=at(z,1120*s);
 if(xx<-720*z||xx>W+720*z)continue;
 let ax=xx-s*302*z,ay=yy-1530*z;
 let dark=D?'#443448':'#050e1b';
 c.beginPath();c.moveTo(xx,yy);c.lineTo(xx,ay+165*z);c.quadraticCurveTo(xx,ay+4*z,ax,ay);paint(dark,z*27+.6);
 rec(ax-73*z,ay-z*11,146*z,27*z,dark);
 rec(ax-67*z,ay+14*z,134*z,16*z,C);
 light(ax,ay+20*z,z*368,C,D?.38:.96);light(ax,ay+12*z,z*193,'#fff9db',D?.49:.99,z*52);
 light(ax,ay+14*z,z*603,C,.48,z*10);
 let rx=curve(z)+s*714*z;
 light(rx,yy,138*z,C,.36,470*z);light(rx,yy,24*z,C,.42,285*z);
 if(i%5===2&&s==1){
  c.save();c.translate(xx,ay+470*z);c.scale(z,z);
  rec(-422,-52,427,11,dark);rec(-422,-241,368,202,'#075667');c.strokeStyle='#b8eee7';c.lineWidth=5;c.strokeRect(-414,-233,352,186);
  c.fillStyle='#fff7d4';c.font='bold 70px sans-serif';c.fillText('↑  58',-379,-147);
  c.font='38px sans-serif';c.fillText('OKINAWA',-380,-78);c.restore()}
 }}
 light(curve(0),Y,115,D?'#fff0b6':sea>.5?'#a7efff':'#ff997f',.6,55);
}
function rain(t){
 for(let i=0;i<175;i++){let [x,y,a,b,f,v]=dots[i],u=x*W,r=.55+3.3*b*b;
 let yy=(y*961+t*(3+f*5)*(1+11*(b>.83))+sin(t*2+v*48)*r)%961;
 c.globalAlpha=.31+.47*f;
 oval(u,yy,r,1.29*r,'#0307198f');oval(u+.26*r,yy-.54*r,r*.58,r*.34,'#d5faffba');oval(u-r*.08,yy+r*.66,r*.37,r*.36,'#7fc8ee96');
 if(b>.9)path([u,yy,u+sin(v)*2,yy-58*f],'#b0efff39',1.2)}
 c.globalAlpha=1;
}
function cabin(t){
 let y=823+sin(t*7)*1.1;
 c.beginPath();c.moveTo(0,y-21);c.bezierCurveTo(.27*W,y+8,.76*W,y+14,W,y-21);c.lineTo(W,1000);c.lineTo(0,1000);paint(grad(y-12,960,[[0,'#2e4153'],[.09,'#101b29'],[.36,'#050d19'],[1,'#020510']]));
 c.beginPath();c.moveTo(0,y-11);c.bezierCurveTo(.34*W,y+24,.66*W,y+26,W,y-11);paint('#7592a3',1.8);
 for(let s of [-1,1]){let x=X+s*X;path([x,0,x-27*s,0,x-2*s,438,x-s*40,810,x,954],'#03091a')}
 let xx=X+min(240,X*.4);
 c.save();c.translate(xx,y+66);c.rotate(-.022);rec(-130,0,260,65,'#0d1f29');rec(-124,5,248,54,'#010812');
 c.textAlign='center';c.fillStyle='#ffd79c';c.font='23px monospace';c.fillText(t<17?'23:18    •    58':'06:18    •    58',0,40);light(0,40,130,'#ffbd7f',.11,34);c.restore();
 for(let i=0;i<5;i++)rec(0,y+81+i*10,max(0,xx-169),3,'#253240');
 let x=51+sin(t*1.17)*3;
 path([x,814,x,785,x+13,785,x+13,815],'#041021');
}
let storage=true,prev=null,mark=null,visits=0;
const key='10718.midnight-drive.v1';
try{const v=JSON.parse(localStorage.getItem(key));if(v&&v.x>=0&&v.x<=1&&v.y>=0&&v.y<=1){prev=v;visits=v.visits||1}}catch{storage=false}
function magic(t,sea){
 if(prev&&t<17){
 let u=prev.x*W,v=prev.y*1000;
 if(t<8.2){let a=smooth(0,2,t)*smooth(8.2,6,t);c.globalAlpha=a;star(u,v,7+2*sin(4*t),'#ffd195')}
 let q=t-7;c.globalAlpha=sea*smooth(0,.42,q);
 for(let i=0;i<min(18,visits*4+3);i++){
 let an=i*2.4+q*1.25,r=(15+i*6)*smooth(0,2,q),x=u+r*cos(an)+max(0,q-3)*W*.15,y=v+r*.58*sin(an)-q*19;
 fish(x,y,6+i%4,(1.56+an%T)*(1-smooth(2,4,q))-.2,t,'#ffdc91');light(x,y,22,'#ffc457',.42)}
 c.globalAlpha=1}
 if(!mark)return;
 let dt=t-mark.t,xx=W*mark.x,yy=1000*mark.y;
 if(dt<0)return;
 for(let i=0;i<3;i++){let a=dt-i*.19;if(a<0||a>2.6)continue;c.globalAlpha=smooth(2.6,0,a);c.beginPath();c.arc(xx,yy,6+103*a,0,T);paint('#ffdea3',1.8)}
 c.globalAlpha=smooth(18.5,16,t);star(xx,yy,10+sin(t*5)*2,'#ffc468');
 for(let i=0;i<40;i++){let [x,b,h]=dots[i];let r=(15+55*h)*smooth(0,2,dt);oval(xx+r*cos(T*b+dt),yy+r*sin(T*b+dt),x*1.8,x*1.8,'#ffdc97')}
 c.globalAlpha=1
}
function draw(t){
 let sea=smooth(4.6,7.9,t),Y=531+3*sin(t*.87);
 function world(d){
 sky(t,d,d?0:sea,Y);
 if(!d)underwater(t,sea);
 road(t,d,d?0:sea,Y);
 if(!d)rain(t)
 }
 if(t<18.42)world(0);
 if(t>=16.85){
 let u=smooth(16.85,18.42,t),x=W*.64,y=850,r=W+1100,ang=PI+.98*PI*u;
 if(u<1){c.save();c.beginPath();c.moveTo(x,y);c.arc(x,y,r,PI,ang);c.closePath();c.clip();world(1);c.restore()}
 else world(1);
 if(t<19.5){
 let a=u<1?ang:PI*1.98-.98*PI*smooth(18.42,19.5,t);
 c.save();c.translate(x,y);c.rotate(a);path([0,0,102,0,326,18,440,18],'#070e19',10);
 path([125,12,r,12],'#050915',13);path([136,5,r,5],'#8493a7',2);c.restore()}
 }
 cabin(t);if(t<16.85)magic(t,sea);else if(t<18.42){c.save();c.beginPath();c.moveTo(W*.64,850);c.arc(W*.64,850,W+1100,PI+.98*PI*smooth(16.85,18.42,t),2*PI);c.lineTo(W,1200);c.lineTo(-250,1200);c.lineTo(-250,850);c.closePath();c.clip();magic(t,sea);c.restore()}
}
let phaseState='idle',t=0,last=0,ac,gain,filter,enabled=true,src,level;
const track=new Audio("ambience.mp3");
track.preload='auto';let trackFail=false;
function audio(){
 if(!trackFail){try{track.currentTime=t;track.play().catch(e=>{if(e.name!=='AbortError')trackFail=true})}catch{trackFail=true}}

 try{
 if(!ac){
 ac=new (window.AudioContext||window.webkitAudioContext)();
 let buf=ac.createBuffer(2,ac.sampleRate*5,ac.sampleRate);
 for(let n=0;n<2;n++){let a=buf.getChannelData(n);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1}
 src=ac.createBufferSource();src.loop=true;src.buffer=buf;
 filter=ac.createBiquadFilter();filter.type='lowpass';filter.frequency.value=800;gain=ac.createGain();gain.gain.value=0;
 src.connect(filter);filter.connect(gain);gain.connect(ac.destination);src.start()}
 ac.resume()
 }catch{if(trackFail){enabled=false;$('sound').hidden=true}}
}
function quiet(){track.pause();if(gain)gain.gain.setTargetAtTime(0,ac.currentTime,.035)}
function tapNoise(){
 if(!ac||!enabled)return;
 let s=ac.createBufferSource(),g=ac.createGain(),f=ac.createBiquadFilter(),now=ac.currentTime;
 s.buffer=src.buffer;f.type='bandpass';f.Q.value=6;f.frequency.setValueAtTime(760,now);f.frequency.exponentialRampToValueAtTime(1950,now+.13);
 g.gain.value=.39;g.gain.exponentialRampToValueAtTime(.001,now+.42);s.connect(f);f.connect(g);g.connect(ac.destination);s.start();s.stop(now+.43)
}
function info(){
 $('extra').hidden=!prev;
 $('label').textContent='10718　 /　 FILM 02';
 $('message').textContent=phaseState==='end'?(mark?'次の夜、同じ場所を見ていて。':'朝だよ、Sumie。'):prev?'海は、あの場所を覚えてる。':'Sumie、助手席へどうぞ。';
 $('start').textContent=prev?'▶　次の夜へ':phaseState==='end'?'▶　もう一度':'▶　出発する';
 $('fine').textContent=prev?(storage?'このブラウザに、ひとつの光を記録しました。':'このページを開いている間だけ記憶します。'):'22秒　 ·　 波と雨の音　 ·　 縦でも横でも'
}
function frame(ms){
 if(!last)last=ms;
 let dt=Math.min(1.5,(ms-last)*.001);last=ms;
 if(phaseState==='play'){
 if(dt>.052){slow++;if(slow>3&&limit>800){slow=0;limit=Math.max(800,limit*.74);resize()}}else slow=Math.max(0,slow-1);
 t=Math.min(22,t+dt);draw(t);
 $('progress').style.width=100*t/22+'%';
 let ask=t>7.65&&t<16.48&&!mark;
 $('hint').style.opacity=ask?1:0;
 if(enabled&&!trackFail&&track.readyState>=2&&Math.abs(track.currentTime-t)>.29)track.currentTime=t;
 if(enabled&&ac&&trackFail){let under=smooth(4.8,7.5,t)*smooth(18.4,16.8,t);
 filter.frequency.setTargetAtTime(1500-under*1275+200*sin(t),ac.currentTime,.09);
 gain.gain.setTargetAtTime((.105+.042*sin(1.7*t)+under*.16+.14*exp(-((t-17.73)**2)*9))*smooth(0,.85,t)*smooth(22,20.6,t),ac.currentTime,.09)}
 if(t>=22){
 phaseState='end';quiet();
 if(mark){prev={x:mark.x,y:mark.y,visits:++visits};try{localStorage.setItem(key,JSON.stringify(prev))}catch{storage=false}}
 $('pause').hidden=true;$('app').classList.remove('playing');info()
 }}
 requestAnimationFrame(frame)
}
$('start').onclick=()=>{mark=null;t=0;phaseState='play';last=0;if(enabled)audio();$('hint').textContent='海の好きなところに、一度だけ触れて。';$('pause').hidden=false;$('pause').textContent='一時停止';$('app').classList.add('playing')};
$('pause').onclick=()=>{if(phaseState==='play'){phaseState='pause';quiet();$('pause').textContent='再生'}else if(phaseState==='pause'){phaseState='play';last=0;if(enabled)audio();$('pause').textContent='一時停止'}};
$('sound').onclick=()=>{enabled=!enabled;if(!enabled)quiet();else if(phaseState==='play')audio();$('sound').textContent=enabled?'音あり':'音なし'};
$('reset').onclick=()=>{prev=mark=null;visits=t=0;phaseState='idle';try{localStorage.removeItem(key)}catch{}info();draw(0)};
canvas.onpointerdown=e=>{if(phaseState!=='play'||t<6.5||t>16.85||mark)return;let b=canvas.getBoundingClientRect();mark={x:clamp((e.clientX-b.x)/b.width),y:clamp((e.clientY-b.y)/b.height),t};tapNoise()};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&phaseState==='play')$('pause').click()});
window.onresize=()=>{resize();draw(t)};resize();info();draw(0);requestAnimationFrame(frame);
