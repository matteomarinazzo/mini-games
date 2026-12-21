import { TYPES, Geo, TAU } from './city.js';

const HDR = '#version 300 es\nprecision highp float;precision highp int;\n';
const ROT = 'vec3 rY(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z);}vec3 rK(vec3 p,vec3 k,float a){float c=cos(a),s=sin(a);return p*c+cross(k,p)*s+k*dot(k,p)*(1.-c);}';
const NOISE = 'float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn(p);p*=2.03;a*=.5;}return s;}vec3 hsv(float h,float s,float v){vec3 k=clamp(abs(fract(h+vec3(0.,2./3.,1./3.))*6.-3.)-1.,0.,1.);return v*mix(vec3(1.),k,s);}';
const LIGHT = 'uniform vec3 uSun,uSunC,uSky,uGnd,uFog,uCam;uniform vec2 uFogR;uniform float uNight,uT,uExp;vec3 fogc(vec3 c,vec3 w){float d=distance(w,uCam);return mix(c,uFog,smoothstep(uFogR.x,uFogR.y,d));}';

const VS_OBJ = HDR + 'layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec4 aC;layout(location=3)in vec4 iA;layout(location=4)in vec4 iB;layout(location=5)in vec4 iC;uniform mat4 uVP;out vec3 vW,vN,vL,vNL,vT;out vec4 vC;out float vS;' + ROT +
    'void main(){vec3 sp=aP*iB.xyz;vL=sp;vNL=aN;vec3 n=normalize(aN/max(iB.xyz,vec3(1e-4)));vec3 p=rY(sp,iA.w);n=rY(n,iA.w);if(iB.w!=0.){vec3 k=vec3(-sin(iC.x),0.,cos(iC.x));p=rK(p,k,iB.w);n=rK(n,k,iB.w);}vW=p+iA.xyz;vN=n;vC=aC;vT=iC.yzw;vS=fract(sin(dot(iA.xz,vec2(12.9898,78.233)))*43758.5453);gl_Position=uVP*vec4(vW,1.);}';
const FS_OBJ = HDR + 'in vec3 vW,vN,vL,vNL,vT;in vec4 vC;in float vS;uniform vec4 uXr;out vec4 o;' + LIGHT + NOISE +
    'void main(){if(uXr.w>0.&&vW.y>.6){vec3 d=uXr.xyz-uCam;float L=length(d);d/=L;vec3 v=vW-uCam;float t=dot(v,d);if(t<L-uXr.w*.4){float rr=(uXr.w*1.3+2.5)*t/L,k=length(v-d*t)/rr;if(k<.78||(k<1.&&h21(floor(gl_FragCoord.xy))<(1.-k)*4.5))discard;}}' +
    'vec3 n=normalize(vN),c=vC.rgb;float m=vC.a;bool win=false,gs=false,em=false;if(m>.92){}else if(m>.78)c*=vT;else if(m>.62){c*=vT;win=true;}else if(m>.47)win=true;else if(m>.32)gs=true;else{em=true;}' +
    'if(gs&&vC.r>.99&&vC.g>.99)c*=vT;float dif=max(dot(n,uSun),0.);vec3 hemi=mix(uGnd,uSky,n.y*.5+.5)*.82;vec3 col=c*(hemi+uSunC*dif*.72)*uExp;' +
    'if((win||gs)&&abs(vNL.y)<.5&&vL.y>.8){float u=abs(vNL.x)>.5?vL.z:vL.x;vec2 cell=vec2(floor(u/2.4),floor((vL.y-.4)/3.1));float lit=step(.62,h21(cell+vS*37.))*uNight;' +
    'vec2 q=vec2(u/2.4,(vL.y-.4)/3.1),fw=fwidth(q);float aa=clamp(1.-max(fw.x,fw.y)*2.2,0.,1.);' +
    'if(win){vec2 g=fract(q),e=fw*.8+.001;float m=smoothstep(.2-e.x,.2+e.x,g.x)*smoothstep(.8+e.x,.8-e.x,g.x)*smoothstep(.28-e.y,.28+e.y,g.y)*smoothstep(.84+e.y,.84-e.y,g.y);vec3 gc=mix(vec3(.12,.17,.26),uSky*1.15,.25+.35*h21(cell+3.)+.3*dif);vec3 wc=mix(gc*(hemi+.25),vec3(1.,.83,.5)*1.2,lit);col=mix(col,mix(mix(col,wc,.34),wc,aa),m*aa+(1.-aa)*.34*(1.-aa));}' +
    'else{vec2 r=vec2(u/1.6,(vL.y-.4)/3.1),f=fract(r),rw=fwidth(r)+.001;float ln=max(1.-smoothstep(.05-rw.x,.05+rw.x,f.x),1.-smoothstep(.06-rw.y,.06+rw.y,f.y))*aa;vec3 gc=mix(c*.5,uSky*1.2,.35+.25*n.y+.2*sin(vL.y*.15+u*.1))*(hemi+.4)+uSunC*pow(dif,6.)*.35;gc=mix(gc,vec3(.85),ln*.5);col=mix(gc,vec3(1.,.85,.55)*1.1,lit*.8*aa);}}' +
    'if(em)col=c*(1.25+uNight*.6);o=vec4(fogc(col,vW),1.);}';

const VS_GND = HDR + 'layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec4 aC;uniform mat4 uVP;out vec3 vW,vN;out vec4 vC;void main(){vW=aP;vN=aN;vC=aC;gl_Position=uVP*vec4(aP,1.);}';
const FS_GND = HDR + 'in vec3 vW,vN;in vec4 vC;uniform vec4 uH[13];uniform vec3 uHC[13];uniform int uNH;out vec4 o;' + LIGHT + NOISE +
    'void main(){vec3 c=vC.rgb;int k=int(vC.a*16.+.5);vec2 p=vW.xz;float n=vn(p*1.7);' +
    'if(k==1){c*=.92+.12*h21(floor(p*6.))+.06*n;}else if(k==2||k==9){vec2 g=fract(p/(k==2?1.5:2.));float l=min(min(g.x,1.-g.x),min(g.y,1.-g.y));c*=.9+.12*smoothstep(0.,.06,l)+.04*n;}' +
    'else if(k==0){c*=.84+.22*fbm(p*.35)+.06*step(.5,fract((p.x+p.y)*.08));}else if(k==3){c*=.92+.1*sin(p.x*1.3+vn(p*.4)*6.)+.05*h21(floor(p*9.));}' +
    'else if(k==4){float w=fbm(p*.25+vec2(uT*.08,uT*.05));c=mix(c*.75,c*1.25+.1,w);c+=pow(vn(p*2.+uT*.6),8.)*.9;}else if(k==5){vec2 g=fract(p/4.);c*=.92+.08*step(.03,min(g.x,g.y))+.05*n;}' +
    'else if(k==7){c*=.85+.15*step(.08,fract(p.x/.6))+.05*n;}else if(k==10){c*=.85+.2*h21(floor(p*5.));}else if(k==11){c*=.95+.05*n;}' +
    'float dif=max(dot(normalize(vN),uSun),0.);vec3 col=c*(mix(uGnd,uSky,vN.y*.5+.5)*.82+uSunC*dif*.72)*uExp;' +
    'for(int i=0;i<13;i++){if(i>=uNH)break;vec4 h=uH[i];float d=length(p-h.xy)-h.z;if(d>0.&&d<h.z*1.6+3.){float f=exp(-d/(h.z*.45+.6));col+=uHC[i]*f*h.w;}}' +
    'if(k==8&&uNight>.5)col+=c*.25;if(k==12)col=c*(1.3+.4*sin(uT*3.+(vW.x+vW.z)*.15));o=vec4(fogc(col,vW),1.);}';

const VS_FLAT = HDR + 'layout(location=0)in vec3 aP;uniform mat4 uVP;uniform vec4 uD;void main(){gl_Position=uVP*vec4(uD.x+aP.x*uD.z,uD.w,uD.y+aP.z*uD.z,1.);}';
const FS_FLAT = HDR + 'out vec4 o;void main(){o=vec4(1.);}';

const SKIN = `vec3 skin(int pt,float u,float v,float T,vec3 c1,vec3 c2,vec3 c3,float sd){float A=u*6.2832;vec3 c=vec3(0.);float s;
if(pt==0){s=smoothstep(.3,.7,sin((u*4.+v*2.-T*.25)*6.2832)*.5+.5);c=mix(c1*.25,c2*.5,s*.3);}
else if(pt==1){s=smoothstep(.35,.65,fract(u*6.+v*4.-T));c=mix(c1,c2,s);}
else if(pt==2){float l=abs(fract(u*5.+vn(vec2(v*8.,T*4.+u*9.))*.5)-.5);c=c1*.25+c2*smoothstep(.05,0.,l)*(1.+step(.7,vn(vec2(T*15.,u*3.))))+c3*.2*vn(vec2(u*30.,v*10.-T*3.));}
else if(pt==3){float f=fbm(vec2(u*8.,v*4.-T*1.5));c=mix(c1,mix(c2,c3,smoothstep(.1,.7,v)),smoothstep(.0,.5,v-f*.3));}
else if(pt==4){vec2 q=vec2(u*14.,v*6.-T*.6);vec2 f=fract(q)-.5;float b=length(f+vec2(vn(floor(q))-.5)*.3);c=mix(c1*.5,c2,smoothstep(.32,.26,b)*smoothstep(.12,.2,b))+c1*.3*vn(q);}
else if(pt==5){c=mix(c1,c2,.5+.5*sin(v*38.+A*3.+T*2.));c+=vec3(1.)*step(.985,h21(floor(vec2(u*60.,v*30.))+floor(T*3.)));}
else if(pt==6){float n=fbm(vec2(u*5.+T*.05,v*3.-T*.1));c=mix(c1*.15,c2,smoothstep(.45,.9,n))+c3*.6*smoothstep(.6,1.,fbm(vec2(u*9.,v*5.)+3.));c+=vec3(1.)*step(.985,h21(floor(vec2(u*90.,v*40.))));}
else if(pt==7){vec2 g=fract(vec2(u*16.,v*8.-T*.5));float l=min(min(g.x,1.-g.x),min(g.y,1.-g.y));c=mix(c1,c2,step(.5,fract(u*2.)))*smoothstep(.08,0.,l)*1.5+c1*.05;}
else if(pt==8){float n=fbm(vec2(u*7.+T*.08,v*3.-T*.35));c=mix(c3,c1,smoothstep(.45,.62,n))+c2*smoothstep(.7,.85,n);}
else if(pt==9){vec2 q=vec2(u*10.,v*4.);float f=abs(fract(q.x+q.y*.5)-.5)+abs(fract(q.x*.5-q.y)-.5);c=mix(c1,c2,smoothstep(.3,.6,f));c+=vec3(.8)*step(.97,h21(floor(q*3.)+floor(T*2.)));}
else if(pt==10){c=hsv(fract(u+v*.5-T*.2),.75,1.);}
else if(pt==11){float r=fract(v*8.-T*1.5);float ch=step(.5,fract(u*12.+step(.5,r)*.5));c=mix(c1,c2,ch)*(.4+.6*smoothstep(0.,.2,r));}
else if(pt==12){float n=fbm(vec2(u*4.+T*.04,v*3.)+fbm(vec2(u*3.,v*2.-T*.08))*1.5);c=mix(mix(c1,c2,n),c3,smoothstep(.55,.8,n))*.9;c+=vec3(1.)*step(.98,h21(floor(vec2(u*80.,v*30.))));}
else if(pt==13){vec2 q=floor(vec2(u*24.,v*10.-floor(T*4.)*.0));float h=h21(q+floor(T*2.)*.1);c=h<.33?c1:h<.66?c2:c3;c*=.5+.5*step(.3,h21(q+3.));}
else if(pt==14){float n=fbm(vec2(u*6.,v*2.-T*.25));c=mix(c1*.1,c2,smoothstep(.5,.75,n))+c1*.15;}
else if(pt==15){float s2=fract((u+v*1.5)*5.-T*.8);c=mix(c1,c2,step(.5,s2));}
else if(pt==16){float a=sin(u*18.+T)+sin(v*12.-T*1.3)+sin((u+v)*14.+T*.7);c=mix(mix(c1,c2,.5+.5*sin(a*1.5)),c3,.5+.5*sin(a*1.5+2.));}
else if(pt==17){float col=floor(u*40.);float sp=.5+h21(vec2(col,1.));float y=fract(v*2.-T*sp*.6+h21(vec2(col,2.)));float g=step(.5,h21(vec2(col,floor(v*30.))+floor(T*6.)));c=c1*pow(1.-y,4.)*(.3+.7*g)+c2*step(.97,1.-y)*.8;}
else if(pt==18){vec2 q=vec2(u*14.,v*7.);q.x+=mod(floor(q.y),2.)*.5;vec2 f=abs(fract(q)-.5);float e=max(f.x*1.2,f.y);c=mix(c2,c1,smoothstep(.42,.48,e))*(.6+.4*sin(T*2.+q.y));}
else if(pt==19){float w=sin(u*20.+sin(v*6.+T)*2.+T*.6)*.5+.5;c=mix(c1,c2,w)*smoothstep(.9,.2,v)*1.2+c3*.1;}
else if(pt==20){float w=sin((u*8.+sin(v*10.-T*2.)*.15)*6.2832);c=mix(c1,c2,smoothstep(-.2,.8,w));c+=vec3(.8)*smoothstep(.96,1.,w)*(1.-v);}
else if(pt==21){float s2=fract((u*6.+v*3.)*1.);c=s2<.33?c1:s2<.66?c2:c3;}
else if(pt==22){vec2 q=vec2(u*12.,v*5.-T*.3);vec2 id=floor(q);vec2 f=fract(q)-.5-vec2(h21(id)-.5,h21(id+5.)-.5)*.4;float b=smoothstep(.18,.1,length(f*vec2(1.,1.6)));c=mix(c1*.3,c2,b*step(.4,h21(id+9.)));}
else if(pt==23){float r=1.-v;float sw=sin(A*2.+v*14.-T*3.)*.5+.5;c=mix(c1,c2,sw)*pow(v,1.5)*2.+c3*smoothstep(.75,1.,v)*2.;}
else if(pt==24){float z=abs(fract(v*10.+abs(fract(u*24.)-.5)*.8-T*.3)-.5);c=mix(c1,c2,step(.25,z));}
else if(pt==25){c=mix(mix(c1,c2,smoothstep(0.,.45,v)),c3,smoothstep(.45,.9,v))*(.85+.15*sin(u*60.+T));}
else if(pt==26){vec2 q=vec2(u*20.,v*8.);vec2 f=fract(q);float l=min(abs(f.x-.5),abs(f.y-.5));float tr=smoothstep(.06,.02,l)*step(.45,h21(floor(q)));float nd=smoothstep(.2,.12,length(f-.5))*step(.7,h21(floor(q)+4.));c=c2*.15+c1*tr*(.6+.4*sin(T*3.+q.x))+c3*nd;}
else{float col=floor(u*60.);float y=fract(v*1.5-T*(1.+h21(vec2(col,3.))));c=mix(c1,c2,h21(vec2(col,7.)))*smoothstep(.85,1.,1.-y)*smoothstep(.0,.3,v)+c3*.05;}
return c;}`;
const VS_WELL = HDR + 'layout(location=0)in vec3 aP;layout(location=3)in vec4 iA;layout(location=4)in vec4 iB;layout(location=5)in vec4 iC;layout(location=6)in vec4 iD;layout(location=7)in vec4 iE;uniform mat4 uVP;out vec3 vW;out vec2 vU;flat out vec4 fB;out vec3 c1,c2,c3;' +
    'void main(){float D=iA.w;vec3 p=vec3(iA.x+aP.x*iA.z,aP.y*D+.06,iA.y+aP.z*iA.z);vW=p;vU=vec2(fract(atan(aP.z,aP.x)/6.2832+1.),aP.y<-.999?1.+(1.-length(aP.xz)):-aP.y);fB=iB;c1=iC.rgb;c2=iD.rgb;c3=iE.rgb;gl_Position=uVP*vec4(p,1.);}';
const FS_WELL = HDR + 'in vec3 vW;in vec2 vU;flat in vec4 fB;in vec3 c1,c2,c3;uniform float uT;out vec4 o;' + NOISE + SKIN +
    'void main(){float v=min(vU.y,1.),T=uT*fB.y+fB.w*10.;vec3 c=skin(int(fB.x+.5),vU.x,v,T,c1,c2,c3,fB.w);float dk=exp(-max(vU.y,0.)*2.6);c*=mix(.08,1.,dk);c+=c2*exp(-vU.y*28.)*.9*fB.z;if(vU.y>1.)c*=.35;o=vec4(c,1.);}';

const VS_RIM = HDR + 'layout(location=0)in vec3 aP;layout(location=3)in vec4 iA;layout(location=4)in vec4 iB;layout(location=5)in vec4 iC;layout(location=6)in vec4 iD;uniform mat4 uVP;out vec2 vR;flat out vec4 fB;out vec3 c1,c2;' +
    'void main(){float r=iA.z+aP.y*iA.w;vec3 p=vec3(iA.x+aP.x*r,.075+aP.y*.002,iA.y+aP.z*r);vR=vec2(fract(atan(aP.z,aP.x)/6.2832+1.),aP.y);fB=iB;c1=iC.rgb;c2=iD.rgb;gl_Position=uVP*vec4(p,1.);}';
const FS_RIM = HDR + 'in vec2 vR;flat in vec4 fB;in vec3 c1,c2;uniform float uT;out vec4 o;' + NOISE +
    'void main(){int st=int(fB.x+.5);float u=vR.x,t=vR.y,T=uT+fB.w*7.,A=u*6.2832;float a=0.;vec3 c=c1;float add=1.;' +
    'float core=exp(-t*t*60.)+exp(-t*7.)*.45;' +
    'if(st==0){a=core;c=mix(c1,c2,t);}' +
    'else if(st==1){float j=vn(vec2(u*40.,T*9.));float arc=exp(-abs(t-.35-j*.4)*18.)*step(.45,vn(vec2(u*8.,T*3.)));a=core*.7+arc*1.6;c=mix(c1,c2,arc);}' +
    'else if(st==2){float f=fbm(vec2(u*18.,t*3.-T*3.));a=core*.6+smoothstep(.15,.0,t-f*.9)*(1.-t);c=mix(c2,c1,t*1.5+f*.3);}' +
    'else if(st==3){float d=0.;for(int i=0;i<3;i++){float uu=fract(u*24.+T*(.3+float(i)*.15)+float(i)*.3);d+=exp(-pow((uu-.5)*4.,2.)*8.-pow((t-.25-float(i)*.2)*6.,2.));}a=core*.5+d*1.3;c=mix(c1,c2,d);}' +
    'else if(st==4){float p=.5+.5*sin(T*4.);a=exp(-t*(3.-p*1.5))*1.2+core*.5;c=mix(c1,c2,t+p*.2);}' +
    'else if(st==5){a=exp(-t*2.2)*.9+core*.6;a+=step(.97,h21(floor(vec2(u*80.,t*12.))+floor(T*5.)))*1.5;c=mix(c1,c2,t);}' +
    'else if(st==6){float w=t-.25-.18*sin(A*6.+T*3.);a=exp(-w*w*40.)+core*.4;c=mix(c1,c2,.5+.5*sin(A*3.-T));}' +
    'else if(st==7){a=exp(-t*t*60.)+exp(-pow((t-.55)*9.,2.))*1.1;c=mix(c1,c2,step(.3,t));}' +
    'else if(st==8){float sp=abs(fract(u*28.)-.5)*2.;float hgt=.3+.6*h21(vec2(floor(u*28.),1.));a=core*.6+smoothstep(sp*hgt,sp*hgt-.08,t)*1.2;c=mix(c1,c2,t*1.6);}' +
    'else if(st==9){c=hsv(fract(u-T*.25),.8,1.);a=core*1.1+exp(-t*4.)*.4;}' +
    'else if(st==10){float d=step(.5,fract(u*20.-T*1.2));a=core*.4+d*exp(-pow((t-.2)*5.,2.))*1.3;c=mix(c1,c2,d);}' +
    'else if(st==11){float f=fbm(vec2(u*10.-T*.5,t*4.+T*.3));a=(core*.5+exp(-t*3.)*f*1.6);c=mix(c1,c2,f);}' +
    'else if(st==12){float sc=abs(sin(A*8.+T));a=core*.5+smoothstep(sc*.5+.1,sc*.5,t)*.9;c=mix(c1,c2,sc);}' +
    'else if(st==13){float fl=.85+.15*step(.15,vn(vec2(T*12.,1.)));a=(exp(-pow((t-.12)*14.,2.))*1.6+exp(-t*5.)*.5)*fl;c=mix(c2,c1,exp(-pow((t-.12)*14.,2.)));}' +
    'else if(st==14){vec2 q=vec2(u*50.,t*10.);float tw=step(.92,h21(floor(q)))*(.5+.5*sin(T*6.+h21(floor(q))*40.));a=core*.5+tw*smoothstep(.5,0.,length(fract(q)-.5))*3.;c=mix(c1,c2,tw);}' +
    'else if(st==15){float f=fbm(vec2(u*12.+T*.3,t*3.-T*.6));a=smoothstep(.35,.7,f)*(1.-t)*1.2+core*.3;c=c1*.3;add=.0;}' +
    'else if(st==16){float w=fract(t*2.5-T*.8);a=core*.6+smoothstep(.0,.1,w)*smoothstep(.3,.1,w)*(1.-t)*1.3;c=mix(c1,c2,w);}' +
    'else if(st==17){float seg=step(.25,fract(u*36.))*step(.3,h21(vec2(floor(u*36.),floor(T*4.))));a=core*.4+seg*exp(-pow((t-.2)*6.,2.))*1.4;c=mix(c1,c2,seg);}' +
    'else if(st==90){float d=step(.5,fract(u*16.-T*.6));a=(exp(-pow((t-.3)*10.,2.))*d*1.4+exp(-pow((t-.3)*10.,2.))*.35)*(.7+.3*sin(T*8.));c=c1;}' +
    'else{a=exp(-pow((t-.3)*10.,2.))*(.8+.2*sin(T*5.));c=c1;}' +
    'a*=fB.z*(1.-smoothstep(.85,1.,t));o=vec4(c*a,a*(1.-add));}';

const VS_SH = HDR + 'layout(location=0)in vec3 aP;layout(location=3)in vec4 iA;layout(location=4)in vec4 iB;uniform mat4 uVP;uniform vec3 uDim,uSun;' + ROT +
    'void main(){vec3 p=aP*uDim*iB.xyz;p=rY(p,iA.w);p.xz-=uSun.xz/max(uSun.y,.25)*p.y;p.y=0.;vec3 w=p+iA.xyz;w.y+=.03;gl_Position=uVP*vec4(w,1.);if(iB.x==0.)gl_Position=vec4(2.,2.,2.,1.);}';
const FS_SH = HDR + 'uniform float uA;out vec4 o;void main(){o=vec4(0.,0.,.03,uA);}';

const VS_PT = HDR + 'layout(location=0)in vec3 aP;layout(location=3)in vec4 iA;layout(location=4)in vec4 iB;layout(location=5)in vec4 iC;uniform mat4 uVP;uniform vec3 uRt,uUp;out vec2 vU;out vec4 vC;flat out vec2 fS;' +
    'void main(){float c=cos(iC.y),s=sin(iC.y);vec2 q=vec2(c*aP.x-s*aP.y,s*aP.x+c*aP.y);q.y*=iC.w;vec3 p=iA.xyz+(uRt*q.x+uUp*q.y)*iA.w;vU=aP.xy;vC=iB;fS=iC.xz;gl_Position=uVP*vec4(p,1.);}';
const FS_PT = HDR + 'in vec2 vU;in vec4 vC;flat in vec2 fS;out vec4 o;' + NOISE +
    'void main(){int sh=int(fS.x+.5);vec2 p=vU;float r=length(p),a=0.;' +
    'if(sh==0)a=exp(-r*r*3.5);else if(sh==1){vec2 q=abs(p);a=smoothstep(.12,0.,min(q.x,q.y)*1.2+max(q.x,q.y)*.18-.05)*smoothstep(1.,.2,r)+exp(-r*r*12.)*.6;}' +
    'else if(sh==2)a=step(max(abs(p.x),abs(p.y)),.7);else if(sh==3)a=smoothstep(.15,0.,abs(r-.65));' +
    'else if(sh==4){vec2 q=p*1.2;q.y+=.25;q.y-=sqrt(abs(q.x))*.55;a=smoothstep(.8,.7,length(q));}else if(sh==5)a=smoothstep(.75,.65,abs(p.x)+abs(p.y));' +
    'else if(sh==6){vec2 q=abs(p);a=smoothstep(.2,.05,min(q.x,q.y))*smoothstep(.9,.6,max(q.x,q.y));}' +
    'else if(sh==7){float an=atan(p.y,p.x);a=smoothstep(.15,0.,abs(sin(an*3.))*r)*smoothstep(1.,.5,r)+exp(-r*r*10.)*.5;}' +
    'else a=smoothstep(1.,.2,r)*(.5+.5*vn(p*3.+fS.y))*.8;' +
    'a*=vC.a;if(a<.004)discard;o=vec4(vC.rgb*a,a*fS.y);}';

const VS_ZONE = HDR + 'layout(location=0)in vec3 aP;uniform mat4 uVP;uniform float uR;out vec2 vU;void main(){vU=vec2(atan(aP.z,aP.x),aP.y);gl_Position=uVP*vec4(aP.x*uR,aP.y*26.,aP.z*uR,1.);}';
const FS_ZONE = HDR + 'in vec2 vU;uniform float uT;out vec4 o;void main(){float a=(1.-vU.y)*.45*(.7+.3*sin(vU.x*30.+uT*3.))+exp(-vU.y*14.)*.6;vec3 c=mix(vec3(1.,.2,.55),vec3(.55,.2,1.),vU.y);o=vec4(c*a,0.);}';

function prog(gl, vs, fs) {
    const mk = (t, s) => { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) + '\n' + s.slice(0, 200)); return sh; };
    const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), nm = a.name.replace('[0]', ''); u[nm] = gl.getUniformLocation(p, a.name); }
    return { p, u };
}
const STRIDE = 40, INST = 12;
export const CHUNK = 40;

export class Renderer {
    constructor(canvas, o = {}) {
        const gl = canvas.getContext('webgl2', { antialias: o.aa ?? true, stencil: true, alpha: false, depth: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!o.keep });
        if (!gl) throw new Error('webgl2');
        this.gl = gl; this.cv = canvas; this.types = []; this.t = 0; this.shadows = true;
        this.P = { obj: prog(gl, VS_OBJ, FS_OBJ), gnd: prog(gl, VS_GND, FS_GND), flat: prog(gl, VS_FLAT, FS_FLAT), well: prog(gl, VS_WELL, FS_WELL), rim: prog(gl, VS_RIM, FS_RIM), sh: prog(gl, VS_SH, FS_SH), pt: prog(gl, VS_PT, FS_PT), zone: prog(gl, VS_ZONE, FS_ZONE) };
        const disc = [], well = [], ring = [], zone = [], N = 48;
        for (let i = 0; i < N; i++) {
            const a0 = i / N * TAU, a1 = (i + 1) / N * TAU, c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
            disc.push(0, 0, 0, c0, 0, s0, c1, 0, s1);
            well.push(c0, 0, s0, c1, -1, s1, c1, 0, s1, c0, 0, s0, c0, -1, s0, c1, -1, s1, 0, -1, 0, c1, -1, s1, c0, -1, s0);
            ring.push(c0, 0, s0, c1, 1, s1, c1, 0, s1, c0, 0, s0, c0, 1, s0, c1, 1, s1);
            zone.push(c0, 0, s0, c1, 1, s1, c1, 0, s1, c0, 0, s0, c0, 1, s0, c1, 1, s1);
        }
        this.disc = this.simple(disc); this.well = this.simple(well); this.ring = this.simple(ring); this.zoneM = this.simple(zone);
        this.quad = this.simple([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]);
        const gb = new Geo(); gb.cube(0, .5, 0, 2, 1, 2, 0xffffff); this.shBox = this.simple(gb.p);
        const gc = new Geo(); gc.cyl(0, 0, 0, 1, 1, 10, 0xffffff); this.shCyl = this.simple(gc.p);
        this.ibuf = gl.createBuffer(); this.dyn = new Float32Array(INST * 512); this.dbuf = gl.createBuffer();
        this.pbuf = gl.createBuffer(); this.pmax = 3000; this.pdata = new Float32Array(this.pmax * 12);
        this.hbuf = gl.createBuffer(); this.hdata = new Float32Array(20 * 64);
        this.VP = new Float32Array(16); this.cam = { x: 0, y: 30, z: 30 };
        this.lost = false;
        canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
    }
    simple(arr) { const gl = this.gl, vao = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null); return { vao, n: arr.length / 3 }; }
    mesh(g, inst = true) {
        const gl = this.gl, n = g.p.length / 3, d = new Float32Array(n * 10);
        for (let i = 0; i < n; i++) { d.set(g.p.subarray ? g.p.subarray(i * 3, i * 3 + 3) : g.p.slice(i * 3, i * 3 + 3), i * 10); d.set(g.n.subarray ? g.n.subarray(i * 3, i * 3 + 3) : g.n.slice(i * 3, i * 3 + 3), i * 10 + 3); d.set(g.c.subarray ? g.c.subarray(i * 4, i * 4 + 4) : g.c.slice(i * 4, i * 4 + 4), i * 10 + 6); }
        const vao = gl.createVertexArray(), b = gl.createBuffer();
        gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, STRIDE, 0);
        gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, STRIDE, 12);
        gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, STRIDE, 24);
        if (inst) for (let k = 3; k < 6; k++) { gl.enableVertexAttribArray(k); gl.vertexAttribDivisor(k, 1); }
        gl.bindVertexArray(null);
        return { vao, n, buf: b };
    }
    typeMesh(i) { if (!this.types[i]) { const g = new Geo(); TYPES[i].build(g); this.types[i] = this.mesh(g.out()); } return this.types[i]; }
    inst(o, a, k) { a[k] = o.x; a[k + 1] = o.y; a[k + 2] = o.z; a[k + 3] = o.r; a[k + 4] = o.s; a[k + 5] = o.sy; a[k + 6] = o.s; a[k + 7] = 0; a[k + 8] = 0; a[k + 9] = (o.c >> 16 & 255) / 255; a[k + 10] = (o.c >> 8 & 255) / 255; a[k + 11] = (o.c & 255) / 255; }
    setCity(city, objs) {
        const gl = this.gl; this.city = city; this.env = city.env; this.H = city.H;
        if (this.groups) for (const g of this.groups) if (g) gl.deleteBuffer(g.buf);
        if (this.ground) { gl.deleteVertexArray(this.ground.vao); gl.deleteBuffer(this.ground.buf); }
        const g = new Geo();
        for (const [x0, z0, x1, z1, y, k, c] of city.ground) {
            const m = k / 16, q = [x0, y, z0], w = [x1, y, z0], e = [x1, y, z1], r = [x0, y, z1];
            g.quad(q, r, e, w, c, m);
            if (y > .05) { const b = (p) => [p[0], 0, p[2]]; g.quad(b(r), r, q, b(q), c, m); g.quad(b(w), w, e, b(e), c, m); g.quad(b(q), q, w, b(w), c, m); g.quad(b(e), e, r, b(r), c, m); }
        }
        this.ground = this.mesh(g.out(), false);
        const NC = this.nc = Math.ceil(2 * city.H / CHUNK) + 1;
        const byT = [];
        for (const o of objs) (byT[o.t] = byT[o.t] || []).push(o);
        this.groups = byT.map((list, t) => {
            if (!list) return null;
            const ch = (o) => Math.min(NC - 1, Math.max(0, Math.floor((o.z + city.H) / CHUNK))) * NC + Math.min(NC - 1, Math.max(0, Math.floor((o.x + city.H) / CHUNK)));
            list.sort((a, b) => ch(a) - ch(b));
            const data = new Float32Array(list.length * INST), start = new Int32Array(NC * NC + 1).fill(-1);
            list.forEach((o, i) => { this.inst(o, data, i * INST); o.slot = i; const c = ch(o); if (start[c] < 0) start[c] = i; });
            start[NC * NC] = list.length; for (let c = NC * NC - 1; c >= 0; c--) if (start[c] < 0) start[c] = start[c + 1];
            const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
            this.typeMesh(t);
            const T = TYPES[t];
            return { t, buf, start, n: list.length, data, sh: T.sh, dim: T.sh === 1 ? [T.r || Math.max(T.hx, T.hz), T.h, T.r || Math.max(T.hx, T.hz)] : [T.hx, T.h, T.hz], hmax: T.h };
        });
    }
    hide(o) { const g = this.groups[o.t]; if (!g || o.slot === undefined) return; const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, g.buf); gl.bufferSubData(gl.ARRAY_BUFFER, o.slot * INST * 4, new Float32Array(INST)); }
    show(o) { const g = this.groups[o.t]; if (!g || o.slot === undefined) return; const gl = this.gl, a = new Float32Array(INST); this.inst(o, a, 0); gl.bindBuffer(gl.ARRAY_BUFFER, g.buf); gl.bufferSubData(gl.ARRAY_BUFFER, o.slot * INST * 4, a); }
    resize(w, h, dpr) { const W = Math.round(w * dpr), Hh = Math.round(h * dpr); if (this.cv.width !== W || this.cv.height !== Hh) { this.cv.width = W; this.cv.height = Hh; } this.w = w; this.h = h; this.dpr = dpr; }
    camera(c) {
        const asp = this.cv.width / Math.max(1, this.cv.height), f = 1 / Math.tan(c.fov / 2), n = 1, fa = c.far || 900;
        const ey = [c.x + Math.sin(c.yaw) * Math.cos(c.pitch) * c.dist, Math.sin(c.pitch) * c.dist, c.z + Math.cos(c.yaw) * Math.cos(c.pitch) * c.dist];
        const tg = [c.x, c.ty || 0, c.z];
        let zx = ey[0] - tg[0], zy = ey[1] - tg[1], zz = ey[2] - tg[2]; let l = Math.hypot(zx, zy, zz); zx /= l; zy /= l; zz /= l;
        let xx = zz, xy = 0, xz = -zx; l = Math.hypot(xx, xz); xx /= l; xz /= l;
        const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
        const V = [xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0, -(xx * ey[0] + xy * ey[1] + xz * ey[2]), -(yx * ey[0] + yy * ey[1] + yz * ey[2]), -(zx * ey[0] + zy * ey[1] + zz * ey[2]), 1];
        const P = [f / asp, 0, 0, 0, 0, f, 0, 0, 0, 0, (fa + n) / (n - fa), -1, 0, 0, 2 * fa * n / (n - fa), 0];
        const M = this.VP; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) M[j * 4 + i] = P[i] * V[j * 4] + P[4 + i] * V[j * 4 + 1] + P[8 + i] * V[j * 4 + 2] + P[12 + i] * V[j * 4 + 3];
        this.cam = { x: ey[0], y: ey[1], z: ey[2] }; this.rt = [xx, xy, xz]; this.up = [yx, yy, yz]; this.fw = [-zx, -zy, -zz];
        this.tan = Math.tan(c.fov / 2); this.asp = asp;
    }
    project(x, y, z) { const M = this.VP, cx = M[0] * x + M[4] * y + M[8] * z + M[12], cy = M[1] * x + M[5] * y + M[9] * z + M[13], cz = M[2] * x + M[6] * y + M[10] * z + M[14], cw = M[3] * x + M[7] * y + M[11] * z + M[15]; if (cw <= 0) return null; return [(cx / cw * .5 + .5) * this.w, (1 - (cy / cw * .5 + .5)) * this.h, cz / cw * .5 + .5]; }
    ray(sx, sy, yp = 0) {
        const dx = this.fw[0] + this.rt[0] * sx * this.tan * this.asp + this.up[0] * sy * this.tan, dy = this.fw[1] + this.rt[1] * sx * this.tan * this.asp + this.up[1] * sy * this.tan, dz = this.fw[2] + this.rt[2] * sx * this.tan * this.asp + this.up[2] * sy * this.tan;
        if (dy > -.02) { return [this.cam.x + dx * 600, this.cam.z + dz * 600]; }
        const t = (yp - this.cam.y) / dy; return [this.cam.x + dx * t, this.cam.z + dz * t];
    }
    visible() {
        let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
        for (const yp of [0, 40]) for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = this.ray(sx, sy, yp); x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
        const H = this.H, NC = this.nc, c = (v) => Math.min(NC - 1, Math.max(0, Math.floor((v + H) / CHUNK)));
        return [c(x0 - 22), c(z0 - 22), c(x1 + 22), c(z1 + 22)];
    }
    lightU(p) {
        const gl = this.gl, e = this.env, u = p.u;
        gl.uniformMatrix4fv(u.uVP, false, this.VP);
        if (u.uSun) { gl.uniform3fv(u.uSun, e.sun); gl.uniform3fv(u.uSunC, e.sunC); gl.uniform3fv(u.uSky, e.sky); gl.uniform3fv(u.uGnd, e.gnd); gl.uniform3fv(u.uFog, e.fog); gl.uniform3f(u.uCam, this.cam.x, this.cam.y, this.cam.z); gl.uniform2f(u.uFogR, this.fogR[0], this.fogR[1]); gl.uniform1f(u.uNight, e.night); gl.uniform1f(u.uExp, e.exp || 1); }
        if (u.uT) gl.uniform1f(u.uT, this.t);
    }
    ptrs(buf, off, locs = 3) { const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, buf); for (let k = 0; k < locs; k++) gl.vertexAttribPointer(3 + k, 4, gl.FLOAT, false, INST * 4, off * INST * 4 + k * 16); }
    drawGroups(vis, shadow) {
        const gl = this.gl, NC = this.nc, [cx0, cz0, cx1, cz1] = vis;
        for (const g of this.groups) {
            if (!g || g.n === 0) continue;
            if (shadow) { if (g.sh < 0) continue; const m = g.sh === 1 ? this.shCyl : this.shBox; gl.bindVertexArray(m.vao); for (let k = 3; k < 5; k++) { gl.enableVertexAttribArray(k); gl.vertexAttribDivisor(k, 1); } gl.uniform3fv(this.P.sh.u.uDim, g.dim); }
            else gl.bindVertexArray(this.types[g.t].vao);
            const vn = shadow ? (g.sh === 1 ? this.shCyl.n : this.shBox.n) : this.types[g.t].n;
            let tot = 0; for (let j = cz0; j <= cz1; j++) tot += g.start[j * NC + cx1 + 1] - g.start[j * NC + cx0];
            if (!tot) continue;
            if (tot > g.n * .6 || g.start[cz1 * NC + cx1 + 1] - g.start[cz0 * NC + cx0] < tot * 1.4 + 8) { const a = g.start[cz0 * NC + cx0], b = g.start[cz1 * NC + cx1 + 1]; this.ptrs(g.buf, a, shadow ? 2 : 3); gl.drawArraysInstanced(gl.TRIANGLES, 0, vn, b - a); continue; }
            for (let j = cz0; j <= cz1; j++) {
                const a = g.start[j * NC + cx0], b = g.start[j * NC + cx1 + 1];
                if (b > a) { this.ptrs(g.buf, a, shadow ? 2 : 3); gl.drawArraysInstanced(gl.TRIANGLES, 0, vn, b - a); }
            }
        }
    }
    render(S) {
        if (this.lost) return;
        const gl = this.gl, P = this.P, e = this.env;
        this.t = S.t;
        this.camera(S.cam);
        this.fogR = [S.cam.dist * 1.1 + 40, S.cam.dist * 2.6 + 160];
        gl.viewport(0, 0, this.cv.width, this.cv.height);
        gl.clearColor(e.fog[0], e.fog[1], e.fog[2], 1); gl.clearStencil(0); gl.clearDepth(1);
        gl.depthMask(true); gl.stencilMask(0xff); gl.colorMask(true, true, true, true);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
        gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.disable(gl.BLEND);
        const holes = S.holes || [];
        // 1. ouvertures des trous dans le stencil
        gl.enable(gl.STENCIL_TEST); gl.disable(gl.DEPTH_TEST); gl.colorMask(false, false, false, false); gl.depthMask(false);
        gl.stencilFunc(gl.ALWAYS, 1, 0xff); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
        gl.useProgram(P.flat.p); gl.uniformMatrix4fv(P.flat.u.uVP, false, this.VP); gl.bindVertexArray(this.disc.vao); gl.disable(gl.CULL_FACE);
        for (const h of holes) { gl.uniform4f(P.flat.u.uD, h.x, h.z, h.R, .06); gl.drawArrays(gl.TRIANGLES, 0, this.disc.n); }
        gl.colorMask(true, true, true, true); gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.CULL_FACE);
        // 2. sol hors des trous
        gl.stencilFunc(gl.NOTEQUAL, 1, 1); gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
        gl.useProgram(P.gnd.p); this.lightU(P.gnd);
        const hu = new Float32Array(52), hc = new Float32Array(39); let nh = 0;
        for (const h of holes) { if (nh >= 13) break; hu.set([h.x, h.z, h.R, h.glow ?? .35], nh * 4); hc.set(h.rc || [1, 1, 1], nh * 3); nh++; }
        gl.uniform4fv(P.gnd.u.uH, hu); gl.uniform3fv(P.gnd.u.uHC, hc); gl.uniform1i(P.gnd.u.uNH, nh);
        gl.bindVertexArray(this.ground.vao); gl.drawArrays(gl.TRIANGLES, 0, this.ground.n);
        // 3. intérieur des trous
        gl.stencilFunc(gl.EQUAL, 1, 1); gl.disable(gl.CULL_FACE);
        if (holes.length) {
            gl.useProgram(P.well.p); this.lightU(P.well);
            const d = this.hdata; holes.forEach((h, i) => { const s = h.skin, k = i * 20; d.set([h.x, h.z, h.R, h.R * 2.6 + 3, s.pat, s.spd, s.glow ?? 1, h.seed || 0, ...s.c1, 1, ...s.c2, 1, ...s.c3, 1], k); });
            gl.bindVertexArray(this.well.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.hbuf); gl.bufferData(gl.ARRAY_BUFFER, d.subarray(0, holes.length * 20), gl.DYNAMIC_DRAW);
            for (let k = 0; k < 5; k++) { gl.enableVertexAttribArray(3 + k); gl.vertexAttribDivisor(3 + k, 1); gl.vertexAttribPointer(3 + k, 4, gl.FLOAT, false, 80, k * 16); }
            gl.drawArraysInstanced(gl.TRIANGLES, 0, this.well.n, holes.length);
            for (let k = 3; k < 8; k++) { gl.vertexAttribDivisor(k, 0); gl.disableVertexAttribArray(k); }
        }
        gl.disable(gl.STENCIL_TEST); gl.enable(gl.CULL_FACE);
        // 4. objets
        const vis = this.visible();
        gl.useProgram(P.obj.p); this.lightU(P.obj);
        const xr = S.xray; gl.uniform4f(P.obj.u.uXr, xr ? xr[0] : 0, xr ? xr[1] : 0, xr ? xr[2] : 0, xr ? xr[3] : 0);
        gl.disable(gl.CULL_FACE);
        this.drawGroups(vis, false);
        const dyn = S.dyn || [];
        if (dyn.length) {
            if (this.dyn.length < dyn.length * INST) this.dyn = new Float32Array(dyn.length * INST * 2);
            dyn.sort((a, b) => a.t - b.t);
            dyn.forEach((o, i) => { const k = i * INST, a = this.dyn; a[k] = o.dx; a[k + 1] = o.dy; a[k + 2] = o.dz; a[k + 3] = o.r; a[k + 4] = o.s; a[k + 5] = o.sy; a[k + 6] = o.s; a[k + 7] = o.tilt; a[k + 8] = o.phi; a[k + 9] = (o.c >> 16 & 255) / 255; a[k + 10] = (o.c >> 8 & 255) / 255; a[k + 11] = (o.c & 255) / 255; });
            gl.bindBuffer(gl.ARRAY_BUFFER, this.dbuf); gl.bufferData(gl.ARRAY_BUFFER, this.dyn.subarray(0, dyn.length * INST), gl.DYNAMIC_DRAW);
            for (let i = 0; i < dyn.length;) { let j = i; while (j < dyn.length && dyn[j].t === dyn[i].t) j++; const m = this.typeMesh(dyn[i].t); gl.bindVertexArray(m.vao); this.ptrs(this.dbuf, i); gl.drawArraysInstanced(gl.TRIANGLES, 0, m.n, j - i); i = j; }
        }
        // 5. ombres (une seule couche grâce au stencil)
        if (this.shadows && e.shadow > 0) {
            gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 3); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE); gl.stencilMask(2);
            gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -4);
            gl.useProgram(P.sh.p); gl.uniformMatrix4fv(P.sh.u.uVP, false, this.VP); gl.uniform3fv(P.sh.u.uSun, e.sun); gl.uniform1f(P.sh.u.uA, e.shadow);
            gl.stencilFunc(gl.EQUAL, 0, 3); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INVERT);
            this.drawGroups(vis, true);
            gl.disable(gl.POLYGON_OFFSET_FILL); gl.stencilMask(0xff); gl.disable(gl.STENCIL_TEST);
        }
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.disable(gl.CULL_FACE);
        // 6. bords lumineux, indicateurs, ondes
        const rims = S.rims || [];
        if (rims.length) {
            gl.useProgram(P.rim.p); this.lightU(P.rim);
            const d = new Float32Array(rims.length * 16); rims.forEach((r, i) => d.set([r.x, r.z, r.R, r.w, r.st, 0, r.a, r.seed || 0, ...r.c1, 1, ...r.c2, 1], i * 16));
            gl.bindVertexArray(this.ring.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.hbuf); gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW);
            for (let k = 0; k < 4; k++) { gl.enableVertexAttribArray(3 + k); gl.vertexAttribDivisor(3 + k, 1); gl.vertexAttribPointer(3 + k, 4, gl.FLOAT, false, 64, k * 16); }
            gl.drawArraysInstanced(gl.TRIANGLES, 0, this.ring.n, rims.length);
            for (let k = 3; k < 7; k++) { gl.vertexAttribDivisor(k, 0); gl.disableVertexAttribArray(k); }
        }
        if (S.zone && S.zone < this.H * 1.45) { gl.useProgram(P.zone.p); gl.uniformMatrix4fv(P.zone.u.uVP, false, this.VP); gl.uniform1f(P.zone.u.uR, S.zone); gl.uniform1f(P.zone.u.uT, this.t); gl.bindVertexArray(this.zoneM.vao); gl.drawArrays(gl.TRIANGLES, 0, this.zoneM.n); }
        // 7. particules
        const fx = S.fx;
        if (fx && fx.n) {
            gl.useProgram(P.pt.p); gl.uniformMatrix4fv(P.pt.u.uVP, false, this.VP); gl.uniform3fv(P.pt.u.uRt, this.rt); gl.uniform3fv(P.pt.u.uUp, this.up);
            gl.bindVertexArray(this.quad.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.pbuf); gl.bufferData(gl.ARRAY_BUFFER, fx.data.subarray(0, fx.n * 12), gl.DYNAMIC_DRAW);
            for (let k = 0; k < 3; k++) { gl.enableVertexAttribArray(3 + k); gl.vertexAttribDivisor(3 + k, 1); gl.vertexAttribPointer(3 + k, 4, gl.FLOAT, false, 48, k * 16); }
            gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, fx.n);
            for (let k = 3; k < 6; k++) { gl.vertexAttribDivisor(k, 0); gl.disableVertexAttribArray(k); }
        }
        gl.depthMask(true); gl.disable(gl.BLEND); gl.bindVertexArray(null);
    }
}

/* ---------- Particules ---------- */
export class FX {
    constructor(max = 2600) { this.max = max; this.p = []; this.data = new Float32Array(max * 12); this.n = 0; }
    emit(o) {
        if (this.p.length >= this.max) this.p.shift();
        this.p.push({ x: o.x, y: o.y ?? .2, z: o.z, vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0, life: 0, max: o.life || 1, s0: o.s0 ?? .3, s1: o.s1 ?? 0, c: o.c || [1, 1, 1], c2: o.c2, a: o.a ?? 1, sh: o.sh || 0, add: o.add ?? 1, rot: o.rot ?? Math.random() * TAU, spin: o.spin || 0, g: o.g || 0, drag: o.drag || 0, st: o.st || 1, orb: o.orb, ox: o.ox, oz: o.oz });
    }
    step(dt) {
        const d = this.data; let n = 0;
        this.p = this.p.filter((q) => (q.life += dt) < q.max);
        for (const q of this.p) {
            if (q.orb) { const a = Math.atan2(q.z - q.oz, q.x - q.ox) + q.orb * dt, r = Math.hypot(q.x - q.ox, q.z - q.oz) * Math.exp(-q.drag * dt); q.x = q.ox + Math.cos(a) * r; q.z = q.oz + Math.sin(a) * r; q.y += q.vy * dt; }
            else { const k = Math.exp(-q.drag * dt); q.vx *= k; q.vy = q.vy * k - q.g * dt; q.vz *= k; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; }
            q.rot += q.spin * dt;
            const u = q.life / q.max, s = q.s0 + (q.s1 - q.s0) * u, a = q.a * (u < .1 ? u / .1 : 1) * (1 - Math.pow(u, 2));
            const c = q.c2 ? [q.c[0] + (q.c2[0] - q.c[0]) * u, q.c[1] + (q.c2[1] - q.c[1]) * u, q.c[2] + (q.c2[2] - q.c[2]) * u] : q.c;
            if (n >= this.max) break;
            const k = n * 12; d[k] = q.x; d[k + 1] = q.y; d[k + 2] = q.z; d[k + 3] = s; d[k + 4] = c[0]; d[k + 5] = c[1]; d[k + 6] = c[2]; d[k + 7] = a; d[k + 8] = q.sh; d[k + 9] = q.rot; d[k + 10] = 1 - q.add; d[k + 11] = q.st; n++;
        }
        this.n = n;
    }
    clear() { this.p = []; this.n = 0; }
}
