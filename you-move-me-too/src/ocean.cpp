#include <cmath>
#include <cstdio>
#include <vector>
#include <algorithm>
#include <random>
#include <cstdlib>
using namespace std;
const int W=900,H=1500,N=W*H;
constexpr float PI=3.14159265f,TAU=2*PI;
float sat(float u){return max(0.f,min(u,1.f));}
float sq(float x){return x*x;}
float sm(float a,float b,float x){x=sat((x-a)/(b-a));return x*x*(3-2*x);}
float g(float u){return expf(-u*u);}
float mix(float a,float b,float x){return a+(b-a)*x;}
struct V{
 float x=0,y=0,z=0;
 V operator+(V b)const{return{x+b.x,y+b.y,z+b.z};}
 V operator-(V b)const{return{x-b.x,y-b.y,z-b.z};}
 V operator*(float s)const{return{x*s,y*s,z*s};}
 V operator*(V b)const{return{x*b.x,y*b.y,z*b.z};}
 V &operator+=(V b){return *this=*this+b;}
 V rz(float a){return{x*cosf(a)-y*sinf(a),x*sinf(a)+y*cosf(a),z};}
 V rx(float a){return{x,y*cosf(a)-z*sinf(a),z*cosf(a)+y*sinf(a)};}
 V ry(float a){return{x*cosf(a)-z*sinf(a),y,z*cosf(a)+x*sinf(a)};}
};
V mix(V a,V b,float k){return a+(b-a)*k;}
const V warm={1,.32,.026},ivory={1,.79,.45},ice={.21,.82,1},white={1,1,1};
unsigned char title[N];
struct RNG{
 unsigned u;
 float r(){u^=u<<13;u^=u>>17;u^=u<<5;return float(u)*2.32830643653e-10f;}
};
struct Field{
 int w,h;
 vector<V> p;
 Field(int a,int b):w(a),h(b),p(a*b){}
 V& at(int x,int y){return p[y*w+x];}
 void blur(){
 vector<V> tmp(w*h);
 for(int j=0;j<h;j++)for(int i=1;i<w-1;i++)tmp[j*w+i]=(at(i-1,j)+at(i+1,j)+at(i,j)*2)*.25;
 for(int j=1;j<h-1;j++)for(int i=0;i<w;i++)at(i,j)=(tmp[(j-1)*w+i]+tmp[(j+1)*w+i]+tmp[j*w+i]*2)*.25;
 }
 Field down(){
 Field f(w/2,h/2);
 for(int j=0;j<f.h;j++)for(int i=0;i<f.w;i++)f.at(i,j)=(at(2*i,2*j)+at(2*i+1,2*j)+at(2*i,2*j+1)+at(2*i+1,2*j+1))*.25;
 f.blur();return f;}
 void add(Field& f,float k){
 for(int j=1;j<h-2;j++)for(int i=1;i<w-2;i++){
 int x=(i-1)/2,y=(j-1)/2;
 float sx=(i&1)?.25:.75,sy=(j&1)?.25:.75;
 at(i,j)+=mix(mix(f.at(x,y),f.at(x+1,y),sx),mix(f.at(x,y+1),f.at(x+1,y+1),sx),sy)*k;
 }}
};
struct Art:Field{
 float t,F=1650,D,zoom,camY,camX,pan,touch,pull,turn;
 Art(float t):Field(W,H),t(t){
 touch=sm(1.8,7.18,t);pull=sm(8.1,14.3,t);turn=sm(0,5,t);
 D=7.2-3.1*(1-turn)-1.65*sm(3.6,7.6,t)+4.8*pull+.14*sin(t*1.27f);
 camY=1.13*(1-turn)-.35+.65*sm(3.6,7.4,t)-1.43*pull;
 camX=-1.425*(1-turn)+.16*sin(t*.91);
 pan=-.29*(1-turn)+.26*sin((t-7.18)*.64)*sm(1,4,t)*(1-.55*pull);
 zoom=F/D;}
 V pr(V q){
 q=q.ry(pan);
 float scale=F/max(.1f,D+q.z);
 return {450+(q.x-camX)*scale,750-(q.y-camY)*scale,scale};}
 void dot(float x,float y,V c){
 if(x<0||y<0||x>=W-1||y>=H-1)return;
 int i=x,j=y;float a=x-i,b=y-j;V* w=&at(i,j);
 w[0]+=c*((1-a)*(1-b));w[1]+=c*(a*(1-b));w[W]+=c*((1-a)*b);w[W+1]+=c*(a*b);}
 void spot(float x,float y,float r,V c,int type=0){
 if(r<.95){dot(x,y,c*(r*r*1.72f));return;}
 int x0=max(0,int(x-r)),x1=min(W-1,int(x+r)),y0=max(0,int(y-r)),y1=min(H-1,int(y+r));
 float inv=1/(r*r);
 for(int j=y0;j<=y1;j++)for(int i=x0;i<=x1;i++){
 float l=((j-y)*(j-y)+(i-x)*(i-x))*inv;
 if(l<1){float k=1-l; float v=type==0?k*k*k:type==1?sm(0,.27,k)*(.75f+.58f*g((k-.23)*7)):k*k/(1+23*l);
 at(i,j)+=c*v;}
 }}
 void star(V P,float a,V c){
 spot(P.x,P.y,34*a,c*.6,2);spot(P.x,P.y,5*a,c*3);
 for(int i=0;i<4;i++){float angle=.27+i*PI/2;for(float u=0;u<a*42;u+=.56)
 dot(P.x+u*cosf(angle),P.y+u*sinf(angle),c*(.8*expf(-u/(7*a))));}
 }
 void ocean(){
 RNG rng{1821};
 float cr=.655f+.24f*sin(t*.31);
 float ang[90],wid[90],wt[90];
 for(int i=0;i<90;i++){ang[i]=rng.r()*2-1+.055*sin(t*.51+i);wid[i]=.008+rng.r()*.055;wt[i]=rng.r()*.09;}
 float ray[2200]={};
 for(int i=0;i<2200;i++){float u=(i-1100)*.001;
 for(int k=0;k<90;k++)ray[i]+=wt[k]*g((u-ang[k])/wid[k]);}
 for(int y=0;y<H;y++)for(int x=0;x<W;x++){
 float u=(x-W*cr)/(float)W,v=y/1500.f;
 float slope=u/(1.03f+v*1.8f)+.13f;
 float rays=ray[min(2199,max(0,int(slope*1000+1100)))];
 float f=1-sat(v*1.04);
 float water=(.2+1.95*rays)*f*f*f*g((u+.12)*1.65);
 float vig=1-.63*sq((x-450)*.002);
 at(x,y)=V{.00045,.0012,.0066}+V{.001,.013,.031}*(f*vig)+V{.012,.19,.27}*water+V{.085,.182,.197}*(g((u+.06)*3)*expf(-v*13)*(.4+2*rays));
 }
 }
 void plankton(){
 RNG rng{1912};
 for(int i=0;i<3400;i++){
 float x=rng.r()*15-7.5,y=rng.r()*15-7.5,z=rng.r()*12-3.4;
 float r=rng.r(),a=rng.r(),s=rng.r(),b=rng.r();
 x+=.21*sin(t*.48f+i)+.26*sin(t*.22f+z);y+=t*(r-.55)*.32+.09*sin(t*.79+i);
 V P=pr({x,y,z});if(P.x<-50||P.x>W+50||P.y<-50||P.y>H+50)continue;
 float out=abs(P.z/zoom-1),rad=.42+1.38*s*s+out*out*7;
 float val=(.016+.56*powf(a,6))*(.55+.45*sin(t*(1+r)+i*213.02))*(1/(1+rad*.38));
 V c=(b>.93?ivory:b>.44?ice:V{.28,.48,1})*val;
 spot(P.x,P.y,rad,c,1);if(a>.91)spot(P.x,P.y,rad*6,c*.125);
 }
 }
 void jelly(int side,V cen,float sc,float tilt,float pitch,float rot,float phase,float brightness,bool bg=false){
 bool rose=side>0;
 V hue=rose?V{1,.111,.38}:V{.085,.51,1}, rim=rose?V{1,.44,.53}:V{.28,.99,1},deep=rose?V{.55,.057,.39}:V{.115,.136,.72};
 V pearl=rose?V{1,.665,.537}:V{.62,.94,1};
 float beat=3.04*t+phase, power=powf(.5+.5*cosf(beat),1.55);
 float R=1-.18*power,L=.754+.19*power;
 V ex=V{1,0,0}.ry(rot).rx(pitch).rz(tilt),ey=V{0,1,0}.rx(pitch).rz(tilt),ez=V{0,0,1}.ry(rot).rx(pitch).rz(tilt);
 auto project=[&](float x,float y,float z){return pr(cen+(ex*x+ey*y+ez*z)*sc);};
 float mag=pr(cen).z*sc;
 if(bg){V P=pr(cen);if(P.x<-mag*2||P.x>W+mag*2||P.y<-mag*3||P.y>H+mag*3)return;}
 float near=mag/260,light=brightness*(1+.16*cosf(beat-1));
 float k=near*near*light;
 int m=bg?104:940,n=bg?34:320;
 float coef=k*1250*405/(m*n);
 RNG rng{1280718u};
 for(int i=0;i<m;i++){
 float a=TAU*i/m,ca=cosf(a),sa=sinf(a),b=sin(16*a+2),b2=cos(32*a),b3=cos(64*a),flute=.035*b+.013*b2+.006*b3;
 float dir=(ex.z*ca+ez.z*sa)*cosf(pan)+(ex.x*ca+ez.x*sa)*sinf(pan);
 float len=.14+.08*sin(5*a+1.3*t)+.011*sin(9*a)+.02*cos(16*a);
 float vein=powf(.5+.5*cos(16*a),24),sub=powf(.5+.5*cos(64*a+.4),9);
 float flor=.71+.15*cos(4*a+.4),wave=.04*sin(a*4+t*2)+.022*cos(9*a-t*2);
 float under=0;
 for(int j=0;j<=n;j++){
 float u=(float)j/n,theta=1.775*u,st=sinf(theta),ct=cosf(theta);
 float r=R*st*(1+flute*u*u*u+.013*sin(a*8)*u)+.012*sat(1.2-u)*sin(5*a+t);
 float y=ct*L+sq(u)*(wave+flute*1.4)+.05f;
 V P=project(ca*r,y,sa*r);
 float facing=dir*st+ct*(ey.z*cosf(pan)+ey.x*sinf(pan))+.06f;
 float fac=.36+.64*sm(.65,-.54,facing);
 float ripple=.5+.5*sin(35*u+2*b+2*sin(7*a+u*10+t)+beat);
 float streak=.5+.5*cos(16*a+.74*sin(4*u+3*a+t)+3*sin(6*u+a));
 float channels=powf(streak,22);
 float ring=g((u-flor)*85)*.87+g((u-flor)*22)*.35;
 float caustic=sq(sq(ripple))*.4+.6;
 V c=deep*(.052+.03*sub)+hue*((.036+.018*b+.038*ripple)+channels*.086+ring*.095)+rim*((.015+.021*caustic)*(.4+u)+.15*vein*(.45+u)*caustic)+pearl*(.028*sub*sq(u)+.031*g(facing*5));
 c=c*(fac*st*coef*(.68+.32*caustic));
 if(j==n ||j==n-2||j==n-7)c+=rim*(k*(1250.f/m)*fac*(j==n?1.1:.55));
 dot(P.x,P.y,c);
 if(!bg&&j%6==0&&i%5==0){
 float a1=rng.r(),a2=rng.r();
 if(a1<.235*sq(u)+.09*vein){
 spot(P.x,P.y,near*(.5+2.1*a2*a2),pearl*(fac*light*(.23+.72*ripple)));}}
 if(j%3==0&&u>.14){
 float yy=y*.81f-.095-.018*sin(7*a+u*27-t);
 V Q=project(ca*r*.946,yy,sa*r*.946);
 dot(Q.x,Q.y,(deep*.12+hue*(.047+.16*channels)+rim*(.032+.135*ring))* (st*coef*fac));}
 }
 if(!bg && i%2==0){
 for(int j=0;j<50;j++){
 float u=j/49.f,rad=.964*R+flute*(1+u*1.7)+.036*sin(48*a+4*u)*u;
 V P=project(ca*rad,-.112*L-.21*u+flute-.04*u*sin(24*a+1)+wave,sa*rad);
 dot(P.x,P.y,(hue*.037+rim*(.058*sub+.069*vein+.24*(j==49)))*k);}
 if(i%8==0){V P=project(ca*R*(.98+flute),-.202*L+.05+wave+flute*1.4,sa*R*(.98+flute));spot(P.x,P.y,3*near,pearl*(light*(.46+.25*b)));}
 }
 }
 V center=project(0,.19,0);
 spot(center.x,center.y,mag*.79,hue*(.083*light));
 // folding oral arms
 for(int i=0;i<(bg?3:6);i++){
 float a=i*2.399,l=.97+.4*sin(i*7.4)+.12*cos(i*17),shift=i*10+.3;
 int count=bg?90:730;
 for(int j=0;j<count;j++){
 float u=(float)j/count,q=beat-7*u;
 float b=a+2.1*u+.48*sin(q*.55+i),x=(.13+.1*u)*cos(b)+.12*u*sin(7*u-t*1.55+i),z=(.14+.14*u)*sin(b)+.09*sin(8*u-i);
 float y=.26-l*u*1.52-.1*u*sin(q);
 float width=(.103+.086*sin(PI*u))*(1-u*u)*(.8+.2*cos(16*u));
 int count2=bg?3:34;
 for(int h=0;h<count2;h++){
 float v=h/(float)count2*2-1,ang=b+3*u+.38*sin(21*u-t+shift)+.7*sin(43*u+i+v);
 float w=width*v*(1+.32*cos(59*u+i+1.32*v));
 V P=project(x+w*cos(ang),y+.049*v*sin(61*u+i+3*v-t),z+w*sin(ang));
 V c=hue*.039+deep*.095+rim*(.05*sq(v)+.004);
 if(h==0||h==count2-1)c+=pearl*.21;
 dot(P.x,P.y,c*(k*(1-u*.64)*(bg?32:1)));
 }}}
 // trailing filaments
 for(int i=0;i<(bg?13:86);i++){
 float a=i*2.399,ca=cos(a),sa=sin(a),len=.48+2.93*powf(rng.r(),1.45f),se=rng.r(),f=rng.r(),offset=rng.r();
 bool longt=i%11==0;if(longt)len=3+se*1.83;
 int steps=bg?120:len*440+140;
 for(int j=0;j<steps;j++){
 float u=(float)j/steps,h=u*len;
 float rad=(.93+.044*offset)*R*(1-.42*sm(0,2.68,h))+.104*sin(3*h-1.47*t+4*a)*sm(0,.7,h);
 float phi=a+h*.21+.12*sin(h*4-t+a)*u;
 float x=rad*cos(phi)+h*(.13*sin(1.9*h-t*1.35+phase)+.08*cos(2*h-t*1.47+2*a)-.154*sin(tilt));
 float z=rad*sin(phi)+h*.119*cos(h*2.24-t+a);
 float y=-.116-h+.03*sin(14*h-2*t+6*a)+.083*sin(h*3-t*2+5*a)*u;
 float z1=.54+.46*cos(4*a+15*h-2.7*t);
 V P=project(x,y,z);
 V c=mix(hue,rim,se)*((.045+.15*f*f)*(.59+.75*z1));
 if(longt)c+=pearl*(.055+.051*z1);
 dot(P.x,P.y,c*(k*(bg?16:1)*sq(1-u)));
 if(!bg&&longt&&j%19==0)spot(P.x,P.y,near*(2.4+z1),pearl*(sq(1-u)*light*(.16+.62*z1)));
 }}
 }
 void scene(){
 ocean();plankton();
 RNG rng{398};
 for(int j=0;j<23;j++){
 float x=rng.r()*14-7,y=rng.r()*12-6,z=3+rng.r()*8,S=.23+rng.r()*.57;
 jelly(j%4==1?1:-1,{x+.28f*sinf(t*.6+j),y+.18f*(t-7)+.055f*sinf(t*3+j),z},S,.35*sin(t*.71+j),-.6+.64*sin(j*7),t*.21,j*54,.081*(1-.063*z),true);
 }
 float m=sm(10,13.5,t);
 float sway=.29*sin(1.79*(t-7))*sm(6,9,t);
 for(int side:{-1,1}){
 float phase=(side==1?2.55:1.56)+.48*sin(t*.55);
 float tw=sm(4,7.18,t);
 float u=t-7.18;
 float w=sin(1.85*t+side*.52);
 float x=side*(.875+.69*(1-touch)+.17*pull+.09*sin(1.86*u)*pull+.085*g((u-1.8)*1.16)+.088*g((u+1.41)*1.32))+sway+.12*sin(t*1.48+side*.72)*(1-tw)-.067;
 float y=(side<0?.68:-1.37)*(1-turn)+.35-.49*side*(1-tw)+.52*m+.161*sin(t*2.99+phase)+.115*side*sin(u*1.42)*sm(7.18,8.4,t);
 float z=side*(.92*(1-turn)+.23*sin(.87*u));
 float tilt=side*(.18+.38*tw-.27*pull)+.138*w;
 float pitch=-.34-.22*sin(1.04*t+.27*side);
 jelly(side,{x,y,z},side<0?1:.855,tilt,pitch,.36*t+side,phase,1);
 }
 float dt=t-7.18;
 float flare=sm(-.06,.24,dt),pulse=g((dt-.2)*2.65)+.38*g((dt-1.02)*4.6);
 V pos={sway+.011f+.12f*sinf(dt*2)*sm(0,3,dt),.35f+.11f*sinf(dt*2)+1.83f*sm(.19,5.82,dt),-.24f-.3f*sinf(dt*.76)};
 if(dt>-.5){
 V p=pr(pos);
 float strength=(.75+.16*sin(t*4.3)+pulse*1.45)*flare;
 float sz=p.z*.004*(1+.23*pulse);
 spot(p.x,p.y,194*sz,warm*(strength*.33f),2);spot(p.x,p.y,55*sz,warm*(strength*2),2);
 spot(p.x,p.y,11*sz,ivory*(3.3*strength));star(p,sz*(1.1+.75*pulse),ivory*strength);
 for(int i=0;i<950;i++){
 float a=rng.r()*TAU,b=rng.r()*2-1,d=rng.r(),sp=rng.r(),r=rng.r(),f=rng.r();
 float time=dt-sp*.65;
 float alpha=sm(-.08,.31,time)*sm(5.95,1.3,time)*(1+.92*cosf(t*(1+4*r)+312*f));
 if(alpha<.001)continue;
 float rad=(.18+d*d*2.23)*(1-expf(-time*1.93))+.12*time;
 V q=V{cosf(a+.22*time)*sqrtf(1-b*b),b,sinf(a+.22*time)*sqrtf(1-b*b)}*rad+V{.067f,.38f+time*.34f,-.57f};
 V Q=pr(q);
 V c=mix(warm,ivory,f)*alpha;
 if(i%39==0)star(Q,.51*alpha,c*.8);
 else {spot(Q.x,Q.y,(.9+2.86*r*r)*Q.z/265,c*.97);if(f>.72)spot(Q.x,Q.y,13,c*.061);}
 }}
 Field a=down(),b=a.down(),c=b.down(),d=c.down(),e=d.down(),f=e.down();
 e.add(f,1.1);d.add(e,1.04);c.add(d,.97);b.add(c,.92);a.add(b,.84);
 blur();add(a,.392);
 }
 void output(unsigned char* out){
 RNG rng{unsigned(17826+t*14147)};
 float opacity=sm(11.55,13.26,t);
 for(int j=0;j<H;j++)for(int i=0;i<W;i++){
 int idx=j*W+i;
 float vig=1-.17*(sq((i-450.f)/450)+sq((j-750.f)/750));
 V c=at(i,j)*(vig*.88);
 float grain=(rng.r()+rng.r()-1)*3.5;
 float alpha=opacity*title[idx]/255.f;
 auto tm=[&](float x,float whitepoint,int bias){float v=(x*(2.51f*x+.03f))/(x*(2.43f*x+.59f)+.14f);
 return (unsigned char)min(255.f,max(0.f,mix(sqrtf(v)*252+bias,whitepoint,alpha)+grain));};
 out[3*idx]=tm(c.x,255,2);out[3*idx+1]=tm(c.y,239,3);out[3*idx+2]=tm(c.z,216,8);
 }}
};
int main(int argc,char**argv){
 auto f=fopen("title","rb");fread(title,1,N,f);fclose(f);
 int lo=atoi(argv[1]),hi=atoi(argv[2]),step=atoi(argv[3]);
 #pragma omp parallel for schedule(dynamic,1) ordered num_threads(7)
 for(int j=lo;j<hi;j+=step){
 Art A(j/30.f);A.scene();vector<unsigned char> out(N*3);
 A.output(out.data());
 #pragma omp ordered
 {fwrite(out.data(),1,N*3,stdout);if(j%30==0)fprintf(stderr,"%d\n",j);}
 }
}
