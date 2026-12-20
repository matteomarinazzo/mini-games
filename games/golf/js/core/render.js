// Moteur WebGL2 maison (lignée de Fléchettes 3D et Tir à l'arc) pour un monde ouvert : terrain à niveaux de détail, matières cuites sur le GPU, deux cascades d'ombres, eau réfléchissante, forêts instanciées, herbe, personnages articulés.
(function () {
  const M = globalThis.Golf;
  // ── Bloc commun à tous les programmes ──
  const HEAD = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2DArray;precision highp sampler2DShadow;\n';
  const FR = `layout(std140) uniform Fr{mat4 uVP;mat4 uSN;mat4 uSF;vec4 uEye;vec4 uSun;vec4 uSunC;vec4 uSky;vec4 uGnd;vec4 uFogC;vec4 uFogS;vec4 uMap;vec4 uWd;vec4 uPx;};
#define uT uWd.z
`;   // uMap : échelle et décalage monde → carte, côté ; uWd : vent x, z, temps, neige ; uPx : textures d'ombre (proche, lointaine), coupe du reflet, densité de brume
  const FRN = 48 + 40;
  const LIT = `uniform sampler2DShadow uShN,uShF;
vec3 tone(vec3 c){c*=uEye.w;c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(.4545));}
float pcf(sampler2DShadow s,vec3 p,float e){return (texture(s,p+vec3(-.6*e,-.35*e,0.))+texture(s,p+vec3(.35*e,-.6*e,0.))+texture(s,p+vec3(.6*e,.35*e,0.))+texture(s,p+vec3(-.35*e,.6*e,0.)))*.25;}
float shade(vec3 w,vec3 N){vec4 q=uSN*vec4(w+N*.045,1.);vec3 p=q.xyz*.5+.5;vec2 a=abs(q.xy);float k=1.-smoothstep(.82,.98,max(a.x,a.y)),n=1.,f=1.;
 if(k>0.)n=pcf(uShN,vec3(p.xy,p.z-.0006),uPx.x);if(k<1.){vec4 r=uSF*vec4(w+N*.35,1.);vec3 t=r.xyz*.5+.5;if(max(abs(r.x),abs(r.y))<.998)f=pcf(uShF,vec3(t.xy,t.z-.0009),uPx.y*1.3);}return mix(f,n,k);}
vec3 fog(vec3 c,vec3 w){vec3 v=w-uEye.xyz;float d=length(v);v/=d;float f=1.-exp(-pow(d*uPx.w,1.25));f*=mix(1.,.55,smoothstep(0.,.25,v.y));return mix(c,mix(uFogC.rgb,uFogS.rgb,pow(max(dot(v,uSun.xyz),0.),6.)),f);}
vec3 amb(vec3 N){return mix(uGnd.rgb,uSky.rgb,N.y*.5+.5);}
`;
  const N2 = 'float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float vn(vec2 p,vec2 e){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);i=mod(i,e);vec2 j=mod(i+1.,e);return mix(mix(h1(i),h1(vec2(j.x,i.y)),f.x),mix(h1(vec2(i.x,j.y)),h1(j),f.x),f.y);}float fb(vec2 p,vec2 e){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p,e);p=p*2.+17.;e*=2.;a*=.5;}return s;}';

  // ── Objets : INST instances, SKIN os, SWAY feuillage au vent, CLOTH drapeau, DEPTH ombre, CLIP reflet, ATLAS cuisson des silhouettes ──
  const VS = HEAD + FR + `layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec2 aU;layout(location=3) in vec4 aC;layout(location=4) in vec4 aM;layout(location=5) in vec4 aI;layout(location=6) in vec4 aJ;layout(location=7) in vec3 aB;
uniform mat4 uM;uniform mat4 uBn[16];uniform vec3 uTint;out vec3 vW,vN;out vec2 vU;out vec4 vC;flat out int vL;out vec3 vR;
void main(){vec3 p=aP,n=aN;vC=aC;vC.rgb*=vC.rgb;vU=aU;vL=int(aM.x*255.+.5);vR=aM.yzw;
#ifdef SKIN
mat4 b=uBn[int(aB.x+.5)]*aB.z+uBn[int(aB.y+.5)]*(1.-aB.z);p=(b*vec4(p,1.)).xyz;n=mat3(b)*n;
#endif
#ifdef INST
float cs=cos(aJ.x),sn=sin(aJ.x);p*=aI.w;p=vec3(cs*p.x+sn*p.z,p.y,cs*p.z-sn*p.x)+aI.xyz;n=vec3(cs*n.x+sn*n.z,n.y,cs*n.z-sn*n.x);
#ifdef SWAY
if(vL>9){vC.rgb*=aJ.yzw;}
#else
vC.rgb*=aJ.yzw;
#endif
#else
p=(uM*vec4(p,1.)).xyz;n=mat3(uM)*n;
#ifndef SWAY
vC.rgb*=mix(vec3(1.),uTint,aM.w);
#endif
#endif
#ifdef SWAY
float q=uT*1.35+p.x*.13+p.z*.11;p.xz+=aM.w*(uWd.xy*(.4+.6*sin(q)*sin(q*.37+1.))*.09+vec2(.05,.035)*sin(uT*2.3+p.x*1.7+p.z*2.1+p.y));
#endif
#ifdef CLOTH
float f=aU.x,wv=sin(uT*7.-f*6.5)*.5+sin(uT*4.3-f*4.+aU.y*1.5)*.5,sp=clamp(length(uWd.xy)/5.,0.,1.);p.y-=f*f*(1.-sp)*.22;p+=normalize(vec3(uWd.y,0.,-uWd.x)+vec3(.001))*wv*f*(.05+.08*sp);
#endif
#ifdef CLIP
p.y=-p.y;n.y=-n.y;
#endif
vW=p;vN=n;gl_Position=uVP*vec4(p,1.);}`;
  const FS = HEAD + FR + LIT + `in vec3 vW,vN;in vec2 vU;in vec4 vC;flat in int vL;in vec3 vR;uniform sampler2DArray uMA,uMB;uniform float uAc;
#ifdef ATLAS
layout(location=0) out vec4 o;layout(location=1) out vec4 o2;
#else
out vec4 o;
#endif
void main(){
#ifdef CLIP
if(vW.y>.02)discard;
#endif
vec4 t=texture(uMA,vec3(vU,float(vL)));
#ifdef SWAY
bool leaf=vL>9;if(leaf){float a=(t.a-.42)/max(fwidth(t.a),.0001)+.5;if(a<uAc)discard;t.a=a;
#ifndef DEPTH
#ifndef ATLAS
#ifndef CLIP
float nd=distance(vW,uEye.xyz);vec3 gn=normalize(cross(dFdx(vW),dFdy(vW)));float eg=abs(dot(gn,normalize(uEye.xyz-vW)));if(eg<.3&&fract(sin(dot(gl_FragCoord.yx,vec2(12.9898,78.233)))*43758.5)>smoothstep(.04,.3,eg))discard;if(nd<3.4&&fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5)>smoothstep(.7,3.4,nd))discard;
#endif
#endif
#endif
}
#endif
#ifdef DEPTH
o=vec4(1.);
#else
vec3 N=normalize(vN),V=normalize(uEye.xyz-vW),L=uSun.xyz,alb=t.rgb*t.rgb*4.*vC.rgb;float ao=vC.a;
#ifdef ATLAS
#ifdef SWAY
if(!leaf&&dot(N,V)<0.)N=-N;
#endif
o=vec4(sqrt(alb*ao*.5),t.a>1.?1.:clamp(t.a,0.,1.));
#ifdef SWAY
if(!leaf)o.a=1.;
#endif
o2=vec4(N*.5+.5,1.);
#else
float s=shade(vW,N),nl=dot(N,L);vec3 c;
#ifdef SWAY
if(leaf){s=mix(.2,1.,s);float w=max(nl*.6+.4,0.),tr=pow(max(dot(-V,L),0.),3.);c=alb*ao*(amb(N)*1.5+uSunC.rgb*s*(w*.9+tr*.6));c=mix(c,vec3(.62,.7,.8)*(amb(N)+uSunC.rgb*s*max(nl,0.)),uWd.w*smoothstep(.35,.95,N.y+t.r*.3));o=vec4(tone(fog(c,vW)),clamp(t.a,0.,1.));return;}
#endif
if(!gl_FrontFacing&&N.y<.95)N=-N;vec4 nm=texture(uMB,vec3(vU,float(vL)));vec3 p1=dFdx(vW),p2=dFdy(vW);vec2 u1=dFdx(vU),u2=dFdy(vU);vec3 a=cross(p2,N),b=cross(N,p1),Tn=a*u1.x+b*u2.x,Bn=a*u1.y+b*u2.y;float k=max(dot(Tn,Tn),dot(Bn,Bn));
if(k>0.){k=inversesqrt(k);vec3 n=nm.xyz*2.-1.;N=normalize(N+(Tn*n.x+Bn*n.y)*k);}ao*=nm.a;nl=max(dot(N,L),0.);
float r=clamp(vR.x*(1.25-.5*t.a),.06,1.),mt=vR.y,r4=r*r*r*r;vec3 H=normalize(L+V);float nh=max(dot(N,H),0.),nv=max(dot(N,V),.001),d=nh*nh*(r4-1.)+1.,D=r4/(3.1416*d*d+1e-5),fr=pow(1.-max(dot(V,H),0.),5.),fe=pow(1.-nv,5.);
vec3 F0=mix(vec3(.04),alb,mt),sp=(F0+(1.-F0)*fr)*D*.25/(mix(nl,1.,r*.5)*mix(nv,1.,r*.5)+.02),R=reflect(-V,N),er=mix(uGnd.rgb*.9,mix(uFogC.rgb,uSky.rgb*1.3,smoothstep(0.,.6,R.y)),smoothstep(-.15,.1,R.y))*(1.-r*.5)*ao;
c=alb*(1.-mt)*(amb(N)*ao+uSunC.rgb*nl*s)+min(sp,vec3(8.))*uSunC.rgb*nl*s+(F0+(1.-F0)*fe*(1.-r)*(1.-r))*er;o=vec4(tone(fog(c,vW)),1.);
#endif
#endif
}`;

  // ── Terrain : quadtree à morphing continu, hauteurs lues dans une texture flottante ──
  const HT = 'uniform highp sampler2D uH;float hAt(vec2 w){vec2 q=(w*uMap.x+.5)*(uMap.z-1.);vec2 i=clamp(floor(q),vec2(0.),vec2(uMap.z-2.)),f=clamp(q-i,0.,1.);ivec2 k=ivec2(i);float a=texelFetch(uH,k,0).r,b=texelFetch(uH,k+ivec2(1,0),0).r,c=texelFetch(uH,k+ivec2(0,1),0).r,d=texelFetch(uH,k+ivec2(1,1),0).r;return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}\n#define MUV(w) (((w)*uMap.x+.5)*(1.-uMap.y)+.5*uMap.y)\n';
  const VT = HEAD + FR + HT + `layout(location=0) in vec2 aG;layout(location=5) in vec4 aI;out vec3 vW;uniform vec3 uCam;
void main(){vec2 g=aG;vec2 w=aI.xy+g*aI.z;float d=distance(vec3(w.x,hAt(w),w.y),uCam),m=clamp((d/aI.w-.62)/.33,0.,1.);vec2 fr=fract(g*16.)/16.;w-=fr*aI.z*m;float h=hAt(w);vW=vec3(w.x,h,w.y);
#ifdef CLIP
vW.y=-vW.y;
#endif
gl_Position=uVP*vec4(vW,1.);}`;
  const FT = HEAD + FR + LIT + `in vec3 vW;
#ifdef FAR
in vec3 vN;in float vK;
${N2}
#endif
out vec4 o;uniform sampler2D uS,uD,uN;uniform sampler2DArray uTA,uTB;uniform vec3 uCo[8];uniform vec4 uCup,uGr,uTg,uSt;uniform float uSnow;
vec2 gx,gy;vec4 tA(int l,vec2 p,float s){return textureGrad(uTA,vec3(p*s,float(l)),gx*s,gy*s);}vec3 tB(int l,vec2 p,float s){return textureGrad(uTB,vec3(p*s,float(l)),gx*s,gy*s).xyz*2.-1.;}
void main(){vec3 w=vW;
#ifdef CLIP
if(w.y>.03)discard;w.y=-w.y;
#endif
vec2 g=w.xz;gx=dFdx(g);gy=dFdy(g);vec3 V=normalize(uEye.xyz-vW),L=uSun.xyz;float di=distance(uEye.xyz,vW);vec3 alb,N;float ao=1.,gs=0.;
#ifdef FAR
vec2 e4=vec2(4096.);vec4 mac=vec4(fb(g*.0031+300.,e4),fb(g*.0052+700.,e4),0.,0.),mc2=vec4(fb(g*.021+500.,e4),fb(g*.013+900.,e4),0.,0.);mac.rg=smoothstep(vec2(.3),vec2(.7),mac.rg);
N=normalize(vN);float sl=N.y,k0=fb(g*.008+60.,e4),kx=fb((g+vec2(7.,0.))*.008+60.,e4),kz=fb((g+vec2(0.,7.))*.008+60.,e4),bk=smoothstep(60.,220.,w.y);N=normalize(N+vec3(k0-kx,0.,k0-kz)*(2.5+9.*bk));sl=mix(sl,N.y,.6);vec4 a=tA(0,g,.09);alb=mix(uCo[0],uCo[1],mac.r)*a.rgb*2.;float fo=smoothstep(.2,.52,mac.g+mc2.r*.5-.15);alb=mix(alb*.8,uCo[0]*vec3(.5,.62,.62)*(.5+1.1*tA(4,g,.023).r),fo*smoothstep(.55,.75,sl));float rk=smoothstep(.8,.6,sl+(mc2.r-.5)*.22);alb=mix(alb,uCo[6]*(.35+1.1*tA(5,g,.011).r),rk);
float sn=uSnow>0.?smoothstep(uSnow-30.,uSnow+45.,w.y+(mc2.g-.5)*130.)*smoothstep(.5,.72,sl+.1*mac.r):0.;alb=mix(alb,vec3(.86,.9,.96),sn);if(w.y<1.2)alb=mix(alb,uCo[4]*.8,smoothstep(1.2,.2,w.y)*step(0.,w.y+2.));
#else
vec4 mac=tA(7,g,.0047),mc2=tA(7,g,.031);vec2 uv=MUVF(g);vec4 sd=(.5-texture(uS,uv))*8.,dd=texture(uD,uv);vec2 sl=texture(uN,uv).rg;N=normalize(vec3(-sl.x,1.,-sl.y));
if(uCup.z>0.&&distance(g,uCup.xy)<uCup.z)discard;
float px=length(gx)+length(gy),j=(mc2.b-.5)*.5*smoothstep(6.,0.,px),e=max(px*.6,.06);
float wg=smoothstep(e*.5,-e*.5,sd.y),wr=smoothstep(1.15+e,1.15-e,sd.y+j*.2),wf=max(smoothstep(e,-e,sd.x+j*.6),wr),wm=smoothstep(2.9+e,2.1-e,sd.x+j),ws=smoothstep(e*.6,-e*.6,sd.z+j*.35),wp=smoothstep(e*.6,-e*.6,sd.w+j*.12);
float fd=dd.r,rock=smoothstep(uCup.w,uCup.w+.35,length(sl)+(mc2.r-.5)*.45)*(1.-wf);
vec4 tr=tA(0,g,.31),tr2=tA(0,g,.071);vec3 n=tB(0,g,.31)*.8;alb=mix(uCo[0],uCo[1],clamp(mac.r*1.5-.25+(mc2.g-.5)*.5,0.,1.))*tr.rgb*tr2.rgb*4.;ao=.62+.38*tr.a;
alb=mix(alb,uCo[7]*tA(4,g,.27).rgb*2.,smoothstep(.25,.75,fd+(mc2.r-.5)*.35)*(1.-wm)*.85);
if(wm>0.){vec4 b=tA(1,g,.62),b2=tA(1,g,.093);vec2 q=mat2(.82,.57,-.57,.82)*g;float ck=step(0.,sin(q.x*.571))*2.-1.,ck2=step(0.,sin(q.y*.571))*2.-1.;vec3 semi=uCo[1]*b.rgb*b2.rgb*4.*.86,fw=mix(uCo[2],uCo[1],.12+.3*(mac.g))*b.rgb*mix(vec3(1.),b2.rgb*2.,.6)*2.*(1.+.07*ck+.035*ck2);
alb=mix(alb,mix(semi,fw,wf),wm);n=mix(n,tB(1,g,.62)*.42,wm);ao=mix(ao,.85+.15*b.a,wm);
if(wr>0.){vec3 fi=mix(uCo[2],uCo[3],.45)*b.rgb*2.*1.02;alb=mix(alb,fi,wr);if(wg>0.){vec4 c=tA(1,g,1.3);vec2 r=mat2(.6,.8,-.8,.6)*g;float k=(step(0.,sin(r.x*2.094))*2.-1.)*.045+(step(0.,sin(r.y*2.094))*2.-1.)*.03;k*=smoothstep(1.6,.15,px);alb=mix(alb,uCo[3]*mix(vec3(1.),c.rgb*2.,.55)*(1.+k)*(.94+.12*mc2.g),wg);n=mix(n,tB(1,g,1.3)*.2,wg);ao=mix(ao,1.,wg);}}}
if(rock>0.){alb=mix(alb,uCo[6]*tA(5,vec2(g.x+g.y*.4,w.y*1.3+g.y*.5),.12).rgb*2.,rock);n=mix(n,tB(5,g,.12),rock);}
float mud=smoothstep(.34,.1,w.y+(mc2.r-.5)*.25)*(1.-wp);alb=mix(alb,uCo[4]*.5*tA(2,g,.4).rgb*2.,mud*.85);
if(ws>0.){vec4 b=tA(2,g,.55);alb=mix(alb,uCo[4]*b.rgb*2.*(.93+.14*mc2.g),ws);n=mix(n,tB(2,g,.55)*.9,ws);ao=mix(ao,.8+.2*b.a,ws);gs=ws*.3;float lip=smoothstep(.0,-.55,sd.z);alb*=mix(1.,.72+.28*lip,ws);}else{float lip=smoothstep(.5,0.,sd.z)*(1.-wp);alb*=1.-.3*lip;}
if(wp>0.){vec4 b=tA(3,g,.5);float ed=smoothstep(0.,-.16,sd.w);alb=mix(alb,uCo[5]*b.rgb*2.*(.7+.3*ed)*(.9+.2*mc2.r),wp);n=mix(n,tB(3,g,.5)*.6,wp);gs=wp*.5;}
alb*=1.-.42*fd*(1.-.5*wm);
if(uGr.w>0.&&wr>0.){float gd=distance(g,uGr.xy);float fa=smoothstep(uGr.z,uGr.z*.55,gd)*uGr.w*wr;vec2 q=abs(fract(g-.5)-.5);float ln=max(smoothstep(.028+px*.7,.006,q.x),smoothstep(.028+px*.7,.006,q.y)),st=length(sl);vec3 gc=st<.012?vec3(.75,.95,1.):st<.028?vec3(.35,.95,.5):st<.045?vec3(1.,.85,.25):vec3(1.,.35,.25);
vec2 f=fract(g-.5)-.5;float dt=0.;if(q.x<q.y){float u=fract((g.y-.5)-uT*clamp(-sl.y*14.,-1.2,1.2))-.5;dt=smoothstep(.06+px,.03,length(vec2(f.x-sign(f.x)*.5*step(.25,abs(f.x)),u)));}else{float u=fract((g.x-.5)-uT*clamp(-sl.x*14.,-1.2,1.2))-.5;dt=smoothstep(.06+px,.03,length(vec2(u,f.y-sign(f.y)*.5*step(.25,abs(f.y)))));}
alb=mix(alb,gc*.9,fa*max(ln*.42,dt*step(min(q.x,q.y),.06)*.95));}
if(uTg.w>0.){float d=distance(g,uTg.xy),r=uTg.z;float k=smoothstep(.16+px,.05,abs(d-r))+smoothstep(.1+px,.04,abs(d-r*.45))*.7+smoothstep(.28,.1,d)*.9;k+=smoothstep(r,0.,d)*.18;alb=mix(alb,vec3(1.,.86,.35),clamp(k,0.,1.)*uTg.w);}
if(uSt.w>0.){float d=distance(g,uSt.xy);alb=mix(alb,vec3(.55,1.,.65),smoothstep(.22+px,.05,abs(d-uSt.z*(.9+.1*sin(uT*3.))))*uSt.w+smoothstep(uSt.z,0.,d)*.16*uSt.w);}
float fdn=1./(1.+di*di*.0012);N=normalize(N+vec3(n.x,0.,n.y)*fdn*1.15);
#endif
float s=shade(vW,vec3(0.,1.,0.)),nl=max(dot(N,L),0.),nv=max(dot(N,V),0.);vec3 H=normalize(L+V);
#ifdef CLIP
s=1.;
#endif
vec3 c=alb*(amb(N)*ao+uSunC.rgb*s*(nl+pow(1.-nv,3.)*pow(max(dot(-V,L),0.),2.)*.35))+uSunC.rgb*s*gs*pow(max(dot(N,H),0.),60.)*.12;o=vec4(tone(fog(c,vW)),1.);}`.replace('MUVF(g)', '((g*uMap.x+.5)*(1.-uMap.y)+.5*uMap.y)');
  const VFAR = HEAD + FR + `layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;out vec3 vW,vN;out float vK;void main(){vW=aP;vN=aN;vK=0.;
#ifdef CLIP
vW.y=-vW.y;
#endif
gl_Position=uVP*vec4(vW,1.);}`;

  // ── Herbe : touffes accrochées à une grille qui suit la caméra, hauteur dictée par la surface ──
  const VG = HEAD + FR + HT + `layout(location=0) in vec3 aP;layout(location=5) in vec4 aI;uniform sampler2D uS,uD;uniform vec4 uP;uniform vec3 uCo[8];uniform vec4 uBl;out vec3 vC,vW;out float vA;
void main(){vec2 c=uEye.xz+uP.zw,w=aI.xy+floor((c-aI.xy)/uP.x+.5)*uP.x;vec2 uv=(w*uMap.x+.5)*(1.-uMap.y)+.5*uMap.y;vec4 s=(.5-textureLod(uS,uv,0.))*8.,d=textureLod(uD,uv,0.);float e=distance(w,c)/(uP.x*.5),h=0.,y=hAt(w);
float f=s.x;if(uP.y<.5){h=f<-.02?.026:f<2.4?.055:.085;if(s.y<1.1)h=s.y<.0?0.:.018;h*=smoothstep(1.,.75,e);}else{h=f<2.5?0.:mix(.07,.2,clamp((f-2.5)/1.5,0.,1.))*(.45+.95*aI.w)*(1.-.5*d.r);h*=smoothstep(1.,.45,e);if(s.y<2.)h=0.;}
if(s.z<.1||s.w<.06||y<.12||abs(w.x*uMap.x)>.497||abs(w.y*uMap.x)>.497)h=0.;vec2 bd=w-uBl.xy;if(dot(bd,bd)<uBl.z)h*=.35;
float a=aI.z*6.283,cs=cos(a),sn=sin(a);vec3 p=aP;p.xz*=uP.y<.5?1.:1.6+.9*aI.w;p=vec3(cs*p.x+sn*p.z,p.y*h,cs*p.z-sn*p.x);float k=aP.y*aP.y;p.xz+=k*h*(uWd.xy*.07*(.6+.4*sin(uT*2.+w.x*.6+w.y*.4))+vec2(.25*sin(uT*1.7+w.x*2.),.2*cos(uT*1.4+w.y*2.))*.5);if(h<=0.)p=vec3(0.,-5.,0.);
vW=vec3(w.x,y-.004,w.y)+p;vA=aP.y;float m=aI.w;vec3 rc=mix(uCo[0],uCo[1],fract(m*7.3)),fc=mix(uCo[2],uCo[1],.25);vC=mix(fc,rc,smoothstep(0.,2.5,f))*(.68+.5*m);gl_Position=uVP*vec4(vW,1.);}`;
  const FG = HEAD + FR + LIT + 'in vec3 vC,vW;in float vA;out vec4 o;void main(){float s=shade(vW,vec3(0.,1.,0.));vec3 V=normalize(uEye.xyz-vW);float tr=pow(max(dot(-V,uSun.xyz),0.),2.);vec3 c=vC*(.42+.95*vA)*(amb(vec3(0.,1.,0.))+uSunC.rgb*s*(uSun.y*.85+.12+tr*.45*vA));o=vec4(tone(fog(c,vW)),1.);}';

  // ── Silhouettes d'arbres lointains : atlas couleur + normales, éclairé en direct ──
  const VI = HEAD + FR + `layout(location=0) in vec2 aQ;layout(location=5) in vec4 aI;layout(location=6) in vec4 aJ;uniform vec4 uA;uniform vec3 uRg;out vec2 vU;out vec3 vC,vW;out vec3 vX,vZ;
void main(){vec3 c=aI.xyz;vec2 d=uEye.xz-c.xz;float l=length(d);vec3 F=vec3(d.x,0.,d.y)/max(l,.001),R=vec3(F.z,0.,-F.x);
#ifdef SUNF
F=normalize(vec3(uSun.x,0.,uSun.z));R=vec3(F.z,0.,-F.x);l=1e5;
#endif
float s=aI.w,k=l<uRg.x?0.:1.;vec3 p=c+R*aQ.x*uA.z*s*k+vec3(0.,(aQ.y*uA.w-.04)*s*k,0.)+F*uA.z*s*.35;
#ifdef CLIP
p.y=-p.y;
#endif
float fl=fract(aJ.x*3.7)>.5?1.:-1.;vU=vec2(uA.x+(aQ.x*fl*.5+.5)*uA.y,aQ.y);vC=aJ.yzw;vW=p;vX=R*fl;vZ=F;gl_Position=uVP*vec4(p,1.);if(k<.5)gl_Position=vec4(2.,2.,2.,1.);}`;
  const FI = HEAD + FR + LIT + `in vec2 vU;in vec3 vC,vW,vX,vZ;uniform sampler2D uTx,uTy;uniform float uAc,uTf;out vec4 o;void main(){
#ifdef CLIP
if(vW.y>.02)discard;
#endif
vec4 t=texture(uTx,vU,-.6);float a=(t.a-.3)/max(fwidth(t.a),.0001)+.5;a=min(a,t.a*3.2);if(a<uAc)discard;
#ifdef DEPTH
o=vec4(1.);
#else
vec3 n=texture(uTy,vU).xyz*2.-1.;vec3 N=normalize(vX*n.x+vec3(0.,n.y,0.)+vZ*n.z);float s=1.,nl=dot(N,uSun.xyz);
#ifndef CLIP
s=shade(vW+vZ*1.2,N);
#endif
vec3 V=normalize(uEye.xyz-vW),c=t.rgb*t.rgb*2.*vC*(amb(N)*1.4+uSunC.rgb*mix(.35,1.,s)*(max(nl*.6+.4,0.)*.9+pow(max(dot(-V,uSun.xyz),0.),3.)*.5));c=mix(c,vec3(.62,.7,.8)*(amb(N)+uSunC.rgb*max(nl,0.)),uWd.w*smoothstep(.45,.95,N.y+t.g*.3)*.9);o=vec4(tone(fog(c,vW)),clamp(a,0.,1.));
#endif
}`;

  // ── Eau ──
  const VW = HEAD + FR + 'layout(location=0) in vec3 aP;out vec3 vW;void main(){vW=aP;gl_Position=uVP*vec4(aP,1.);}';
  const FW = HEAD + FR + LIT + `in vec3 vW;out vec4 o;uniform sampler2D uD,uRf,uSk;uniform sampler2DArray uTB;uniform vec4 uWc,uRs;uniform float uSea;
vec3 skyAt(vec3 d){return pow(textureLod(uSk,vec2(atan(d.x,-d.z)*.15915+.5,(asin(clamp(d.y,-1.,1.))+.17)/1.74),0.).rgb,vec3(2.2))*1.15;}
void main(){vec2 g=vW.xz;vec3 V=uEye.xyz-vW;float di=length(V);V/=di;vec2 uv=(g*uMap.x+.5)*(1.-uMap.y)+.5*uMap.y;bool in1=all(lessThan(abs(g*uMap.x),vec2(.499)));float sd=in1?(texture(uD,uv).b-.5)*31.875:-16.;float sea=uSea;
vec2 wd=normalize(uWd.xy+vec2(.01))*uT;vec3 a=texture(uTB,vec3(g*.17+wd*.05,6.)).xyz*2.-1.,b=texture(uTB,vec3(g*.053-wd.yx*.023,6.)).xyz*2.-1.,c0=texture(uTB,vec3(g*.0117+wd*.004,6.)).xyz*2.-1.;float am=.05+.02*length(uWd.xy)+sea*.07;vec2 n=(a.xy*.5+b.xy+c0.xy*sea*1.4)*am/(1.+di*.006);vec3 N=normalize(vec3(n.x,1.,n.y));
vec3 R=reflect(-V,N);R.y=abs(R.y);vec3 rf=skyAt(R);if(uRs.z>0.){vec2 u=gl_FragCoord.xy*uRs.xy+n*vec2(.55,.9)*min(1.,18./di+.2);vec4 q=texture(uRf,clamp(u,.002,.998));rf=mix(rf,q.rgb*q.rgb*q.a,q.a);}
float fe=.03+.97*pow(1.-max(dot(N,V),0.),5.),dep=max(0.,-sd)*.34,s=shade(vW,vec3(0.,1.,0.));vec3 deep=uWc.rgb,sh=uWc.rgb*vec3(1.6,1.7,1.3)+vec3(.02,.028,.014);vec3 c=mix(sh,deep,1.-exp(-dep*uWc.w))*(amb(vec3(0.,1.,0.))+uSunC.rgb*.6*s);c=mix(c,rf,min(1.,fe*1.15));c+=uSunC.rgb*pow(max(dot(reflect(-V,normalize(vec3(n.x*1.6,1.,n.y*1.6))),uSun.xyz),0.),420.)*5.*s;
float fo=smoothstep(-1.7-sea*5.,-.1,sd+sin(uT*.8+g.x*.22+g.y*.17)*(.3+sea*1.6))*smoothstep(.15,.6,a.z*.2+b.x*1.2+a.y*.9+.35);c=mix(c,(amb(vec3(0.,1.,0.))+uSunC.rgb*s)*.5,fo*(.1+.7*sea));if(sea>0.&&sd<-6.){float wc=smoothstep(.62,.9,c0.x*.9+b.y*1.3+a.x*.4);c=mix(c,(amb(vec3(0.,1.,0.))+uSunC.rgb)*.55,wc*.35*smoothstep(900.,60.,di));}
float al=in1?smoothstep(.25,-.5,sd):1.;o=vec4(tone(fog(c,vW)),mix(.35,1.,al));}`;

  // ── Ciel cuit une fois, puis échantillonné par direction ──
  const VQ = HEAD + 'layout(location=0) in vec2 aQ;out vec2 v;void main(){v=aQ;gl_Position=vec4(aQ,.99999,1.);}';
  const FSKY = HEAD + N2 + `in vec2 v;out vec4 o;uniform vec3 uS,uZen,uMid,uFc,uFs,uSc,uCl;uniform vec4 uK;vec3 tone(vec3 c){c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(.4545));}
float dn(vec2 p){return fb(p,vec2(4096.))*.75+fb(p*3.7+9.,vec2(4096.))*.25;}
void main(){float az=v.x*3.14159,el=(v.y*.5+.5)*1.74-.17;vec3 d=vec3(sin(az)*cos(el),sin(el),-cos(az)*cos(el));float y=max(d.y,0.),sd=max(dot(d,uS),0.);vec3 hz=mix(uFc,uFs,pow(sd,6.)),c=mix(hz,uMid,smoothstep(0.,.2,y));c=mix(c,uZen,smoothstep(.1,.8,y));c+=uSc*(pow(sd,1400.)*9.+pow(sd,70.)*.16+pow(sd,9.)*.07);
if(d.y>.004){vec2 p=d.xz/(d.y+.14)*uK.x+uK.yz+400.;vec2 q=vec2(fb(p*.5,vec2(4096.)),fb(p*.5+31.,vec2(4096.)))*.7;float w=dn(p+q),a=smoothstep(uK.w,uK.w+.22,w),l=dn(p+normalize(uS.xz+vec2(.001))*.17+q),li=clamp(.64+(w-l)*3.2,.22,1.25);vec3 cc=mix(uCl*.6+uMid*.22,uCl*1.12,li)+uSc*pow(sd,10.)*.3*(1.-a*.6);cc=mix(hz,cc,smoothstep(0.,.17,d.y));c=mix(c,cc,a*smoothstep(.01,.12,d.y)*.94);}o=vec4(tone(c),1.);}`;
  const FBG = HEAD + 'in vec2 v;out vec4 o;uniform sampler2D uTx;uniform vec3 uF,uR,uU;uniform vec2 uTh;void main(){vec3 d=normalize(uF+uR*v.x*uTh.x+uU*v.y*uTh.y);vec2 q=vec2(atan(d.x,-d.z)*.15915+.5,(asin(clamp(d.y,-1.,1.))+.17)/1.74);vec3 c=textureLod(uTx,vec2(q.x,clamp(q.y,.002,.998)),0.).rgb;o=vec4(c+(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5)-.5)/255.,1.);}';

  // ── Balle : alvéoles en réseau de Fibonacci, numéro de couleur du joueur ──
  const VB = HEAD + FR + 'layout(location=0) in vec3 aP;uniform mat4 uM;out vec3 vO,vN,vW;void main(){vO=aP;vN=normalize(mat3(uM)*aP);vec4 p=uM*vec4(aP,1.);vW=p.xyz;gl_Position=uVP*p;}';
  const FB = HEAD + FR + LIT + `in vec3 vO,vN,vW;out vec4 o;uniform mat4 uM;uniform vec3 uTint;uniform float uLod;void main(){vec3 p=normalize(vO),N=normalize(vN),V=normalize(uEye.xyz-vW);float ao=1.;vec3 alb=vec3(.9,.9,.88);
if(uLod<1.){const float n=336.;float best=9.;vec3 bc=p;float z0=p.y,i0=floor((1.-z0)*n*.5);for(int k=-24;k<=24;k++){float i=i0+float(k);if(i<0.||i>=n)continue;float y=1.-(2.*i+1.)/n,r=sqrt(max(0.,1.-y*y)),a=i*2.39996;vec3 q=vec3(cos(a)*r,y,sin(a)*r);float d=distance(p,q);if(d<best){best=d;bc=q;}}float r=best/.088;if(r<1.){vec3 t=(p-bc)/.088;vec3 no=normalize(p-t*.0+t*(1.-r*r)*-.55);N=normalize(mix(normalize(mat3(uM)*no),N,uLod));ao=mix(.72+.28*r,1.,uLod);}}
float lg=smoothstep(.17,.155,abs(p.x))*smoothstep(.06,.045,abs(p.y+.05))*step(0.,p.z);alb=mix(alb,uTint*uTint*.8,lg);float s=shade(vW,N*.2),nl=max(dot(N,uSun.xyz),0.);vec3 H=normalize(uSun.xyz+V);float fe=pow(1.-max(dot(N,V),0.),5.);
vec3 c=alb*(amb(N)*ao+uSunC.rgb*nl*s)+uSunC.rgb*s*pow(max(dot(N,H),0.),70.)*.5+fe*.35*uSky.rgb;o=vec4(tone(fog(c,vW)),1.);}`;

  // ── Points, rubans, faisceaux ──
  const VP = HEAD + FR + 'layout(location=0) in vec3 aP;layout(location=1) in float aS;layout(location=2) in vec4 aC;uniform float uZ;out vec4 vC;void main(){vC=aC;gl_Position=uVP*vec4(aP,1.);gl_PointSize=clamp(aS*uZ/gl_Position.w,1.,260.);}';
  const FP = HEAD + 'in vec4 vC;out vec4 o;\n#ifdef PT\nvoid main(){float r=length(gl_PointCoord-.5)*2.;o=vec4(vC.rgb,vC.a*smoothstep(1.,.25,r));}\n#else\nvoid main(){o=vC;}\n#endif\n';

  // ── Matières : relief H et couleur C sur une tuile répétable (0,5 = teinte neutre) ──
  const VO = 'vec2 vo(vec2 p,float e){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(float(x),float(y)),c=mod(i+g,e),o=g+vec2(h1(c),h1(c+71.))*.86+.07-f;float d=dot(o,o);if(d<a){b=a;a=d;}else if(d<b)b=d;}return sqrt(vec2(a,b));}';
  const FIB = 'float gr(vec2 u){float d=fb(u*vec2(4.,2.),vec2(4.,2.));return vn(vec2(u.x*22.+d*9.,u.y*2.),vec2(22.,2.))*.55+vn(vec2(u.x*96.+d*20.,u.y*5.),vec2(96.,5.))*.3+vn(u*vec2(256.,24.),vec2(256.,24.))*.15;}';
  const LY = 'float ly(vec2 u,float a,float b,float s){return vn(vec2(u.x*a+u.y*a*s,u.y*b),vec2(a,b));}';
  const MATS = {
    rough: [1.7, LY + 'float H(vec2 u){float a=ly(u,64.,12.,0.),b=ly(u,54.,11.,1.),c=ly(u,58.,11.,-1.),d=ly(u.yx,50.,11.,1.);return max(a,max(b,max(c,d))*.92)*.6+fb(u*16.,vec2(16.))*.4;}vec4 C(vec2 u,float h){float k=fb(u*6.+2.,vec2(6.)),y=vn(u*110.,vec2(110.));return vec4(mix(vec3(.3,.33,.27),mix(vec3(.53,.55,.45),vec3(.68,.62,.44),k*k*1.3),smoothstep(.3,.85,h))*(.85+.3*y),h);}'],
    short: [.9, LY + 'float H(vec2 u){float a=ly(u,128.,30.,0.),b=ly(u,116.,28.,1.),c=ly(u.yx,122.,28.,-1.);return max(a,max(b,c))*.6+fb(u*30.,vec2(30.))*.4;}vec4 C(vec2 u,float h){float k=fb(u*8.+2.,vec2(8.));return vec4(mix(vec3(.4,.42,.37),vec3(.58,.57,.5),smoothstep(.3,.85,h))*(.88+.24*k),h);}'],
    sand: [1.1, 'float H(vec2 u){float w=fb(u*6.,vec2(6.));return (sin((u.y+w*.09)*6.2832*13.)*.5+.5)*.35+fb(u*22.,vec2(22.))*.4+vn(u*200.,vec2(200.))*.25;}vec4 C(vec2 u,float h){float g=vn(u*256.,vec2(256.));return vec4(mix(vec3(.45,.44,.41),vec3(.54,.535,.52),h)*(.9+.2*g),h);}'],
    path: [1.3, VO + 'float H(vec2 u){vec2 a=vo(u*46.,46.),b=vo(u*90.+5.,90.);return smoothstep(.6,.1,a.x)*.55+smoothstep(.6,.1,b.x)*.25+fb(u*12.,vec2(12.))*.2;}vec4 C(vec2 u,float h){float k=fb(u*5.+7.,vec2(5.));return vec4(mix(vec3(.4),vec3(.58,.57,.55),h)*(.8+.4*k),h);}'],
    forest: [2.2, LY + VO + 'float H(vec2 u){float a=ly(u,40.,5.,1.),b=ly(u,44.,5.,-1.),c=ly(u.yx,42.,5.,0.);vec2 v=vo(u*14.,14.);return max(a,max(b,c))*.55+smoothstep(.5,.1,v.x)*.25+fb(u*9.,vec2(9.))*.3;}vec4 C(vec2 u,float h){float k=fb(u*7.,vec2(7.)),q=vn(u*60.,vec2(60.));return vec4(mix(vec3(.32,.28,.24),vec3(.66,.56,.44),smoothstep(.3,.85,h))*mix(vec3(1.),vec3(.82,1.08,.78),smoothstep(.45,.6,k))*(.8+.4*q),h);}'],
    rock: [3.2, 'float H(vec2 u){float s=0.,a=.5;vec2 p=u*5.;vec2 e=vec2(5.);for(int i=0;i<6;i++){s+=a*(1.-abs(vn(p,e)*2.-1.));p*=2.;e*=2.;a*=.5;}return s;}vec4 C(vec2 u,float h){float k=fb(u*4.+3.,vec2(4.));return vec4(mix(vec3(.28),vec3(.62,.61,.58),smoothstep(.35,.95,h))*(.8+.4*k),h*.5);}'],
    ripple: [2., 'float H(vec2 u){return fb(u*7.,vec2(7.))*.6+fb(u*vec2(13.,9.)+3.,vec2(13.,9.))*.4;}vec4 C(vec2 u,float h){return vec4(vec3(h),1.);}'],
    macro: [1., 'float H(vec2 u){return fb(u*4.,vec2(4.));}vec4 C(vec2 u,float h){return vec4(smoothstep(.25,.75,fb(u*5.,vec2(5.))),smoothstep(.25,.75,fb(u*9.+3.,vec2(9.))),fb(u*40.+9.,vec2(40.)),1.);}'],
    flat: [0., 'float H(vec2 u){return .5;}vec4 C(vec2 u,float h){return vec4(.5,.5,.5,.5);}'],
    wood: [1.4, FIB + 'float H(vec2 u){return gr(u);}vec4 C(vec2 u,float h){float k=fb(u*vec2(6.,2.)+3.,vec2(6.,2.));return vec4(mix(vec3(.36,.33,.29),vec3(.6,.57,.52),smoothstep(.2,.8,h))*(.82+.36*k),h);}'],
    bark: [3., 'float H(vec2 u){float d=fb(u*vec2(5.,3.),vec2(5.,3.));return smoothstep(.15,.8,vn(vec2(u.x*14.+d*6.,u.y*4.),vec2(14.,4.)))*.7+fb(u*vec2(24.,12.),vec2(24.,12.))*.3;}vec4 C(vec2 u,float h){return vec4(mix(vec3(.24,.22,.2),vec3(.62,.58,.54),h),h*.5);}'],
    planks: [2.2, FIB + 'float H(vec2 u){float p=u.x*5.,i=floor(p),f=fract(p),g=smoothstep(0.,.05,f)*smoothstep(1.,.95,f);return (gr(vec2(u.x,fract(u.y+h1(vec2(i,3.)))))*.45+.5)*g;}vec4 C(vec2 u,float h){float i=floor(u.x*5.);return vec4(mix(vec3(.16),vec3(.6,.57,.53),smoothstep(.1,.85,h))*(.8+.4*h1(vec2(i,9.))),h);}'],
    stone: [2.4, 'vec4 bk(vec2 u){vec2 p=u*vec2(4.,8.);float r=floor(p.y);p.x+=h1(vec2(r,4.))*.8+.5*mod(r,2.);vec2 i=vec2(mod(floor(p.x),4.),r),f=fract(p);vec2 w=vec2(fb(u*16.,vec2(16.)),fb(u*16.+5.,vec2(16.)))*.12-.06;f+=w;vec2 e=min(f,1.-f)*vec2(2.,1.);return vec4(i,min(e.x,e.y),h1(i+2.));}float H(vec2 u){vec4 b=bk(u);return smoothstep(.02,.16,b.z)*(.55+.2*b.w)+fb(u*24.,vec2(24.))*.3;}vec4 C(vec2 u,float h){vec4 b=bk(u);vec3 c=mix(vec3(.42,.41,.4),vec3(.62,.6,.56),b.w)*(.65+.55*fb(u*20.,vec2(20.)));return vec4(mix(vec3(.3),c,smoothstep(.02,.12,b.z)),h*.5);}'],
    tile: [3., 'float H(vec2 u){vec2 p=u*vec2(10.,8.);float r=fract(p.y),c=abs(fract(p.x)-.5)*2.;return sqrt(max(0.,1.-c*c))*.7*(.75+.25*(1.-r))+smoothstep(0.,.12,r)*.2;}vec4 C(vec2 u,float h){vec2 i=floor(u*vec2(10.,8.));return vec4(vec3(.36+.22*h)*(.72+.5*h1(i+3.)),.3);}'],
    plaster: [.6, 'float H(vec2 u){return fb(u*14.,vec2(14.))*.6+fb(u*70.,vec2(70.))*.4;}vec4 C(vec2 u,float h){float k=fb(u*3.,vec2(3.));return vec4(vec3(.47+.06*h)*(.92+.16*k),.2);}'],
    cloth: [1., 'float H(vec2 u){vec2 p=u*64.;float a=abs(sin(p.x*3.14159)),b=abs(sin(p.y*3.14159)),c=mod(floor(p.x)+floor(p.y),2.);return mix(a,b,c)*.7+fb(u*8.,vec2(8.))*.3;}vec4 C(vec2 u,float h){return vec4(vec3(.42+.12*h)*(.92+.16*fb(u*6.,vec2(6.))),h*.3);}'],
    metal: [.3, 'float H(vec2 u){return vn(u*vec2(220.,6.),vec2(220.,6.))*.6+fb(u*9.,vec2(9.))*.4;}vec4 C(vec2 u,float h){return vec4(vec3(.46+.08*h),.55+.4*h);}'],
  };
  const TERR = ['rough', 'short', 'sand', 'path', 'forest', 'rock', 'ripple', 'macro'], OBJ = ['flat', 'wood', 'bark', 'planks', 'stone', 'tile', 'plaster', 'cloth', 'metal', 'rock'];   // au-delà : couches dessinées (feuillages, panneaux)
  const FBK = (m) => HEAD + N2 + MATS[m][1] + 'in vec2 v;out vec4 o;uniform float uMd;void main(){vec2 u=v*.5+.5;float h=H(u);if(uMd<.5){o=C(u,clamp(h,0.,1.));return;}float e=1./512.;vec2 d=vec2(H(u-vec2(e,0.))-H(u+vec2(e,0.)),H(u-vec2(0.,e))-H(u+vec2(0.,e)))*' + MATS[m][0].toFixed(2) + ';o=vec4(normalize(vec3(d,1.))*.5+.5,clamp(.5+.6*h,0.,1.));}';

  // ── Matrices (colonnes) ──
  const ID = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const mul = (a, b) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
  const tr = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1], sc = (x, y = x, z = x) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1];
  const rx = (a) => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; }, ry = (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; }, rz = (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; };
  const chain = (...m) => m.reduce(mul), ap = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
  const persp = (th, asp, n, f) => [1 / (th * asp), 0, 0, 0, 0, 1 / th, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0], ortho = (x, y, z) => [1 / x, 0, 0, 0, 0, 1 / y, 0, 0, 0, 0, -1 / z, 0, 0, 0, 0, 1];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const view = (e, F, R, U) => [R[0], U[0], -F[0], 0, R[1], U[1], -F[1], 0, R[2], U[2], -F[2], 0, -dot(R, e), -dot(U, e), dot(F, e), 1];
  const axes = (F) => { const f = norm(F), R = norm(cross(f, Math.abs(f[1]) > .99 ? [0, 0, 1] : [0, 1, 0])); return { F: f, R, U: cross(R, f) }; };

  // ── Maillages ── sommet de 32 octets : position, normale, uv, couleur + occlusion, matière (couche, rugosité, métal, souplesse ou teinture)
  const B = () => ({ p: [], n: [], u: [], c: [], m: [], b: [], i: [], k: 0, T: null, M: [0, .8, 0, 0], bone: null });
  function vert(b, p, n, u, c, a = 1) {
    const T = b.T; if (T) { p = ap(T, p); n = norm([T[0] * n[0] + T[4] * n[1] + T[8] * n[2], T[1] * n[0] + T[5] * n[1] + T[9] * n[2], T[2] * n[0] + T[6] * n[1] + T[10] * n[2]]); }
    b.p.push(p[0], p[1], p[2]); b.n.push(n[0], n[1], n[2]); b.u.push(u[0], u[1]); b.c.push(c[0], c[1], c[2], a); b.m.push(b.M[0], b.M[1], b.M[2], b.M[3]); if (b.bone) { const q = typeof b.bone === 'function' ? b.bone(p) : b.bone; b.b.push(q[0], q[1], q[2]); } return b.k++;
  }
  function fin(b) {
    const N = b.k, buf = new ArrayBuffer(N * 32), f = new Float32Array(buf), s = new Int8Array(buf), q = new Uint8Array(buf), c8 = (x) => Math.max(0, Math.min(255, Math.round(x * 255)));
    let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
    for (let i = 0; i < N; i++) {
      const o = i * 8, e = i * 32, x = b.p[i * 3], y = b.p[i * 3 + 1], z = b.p[i * 3 + 2]; f[o] = x; f[o + 1] = y; f[o + 2] = z; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); z0 = Math.min(z0, z); z1 = Math.max(z1, z);
      for (let k = 0; k < 3; k++) s[e + 12 + k] = Math.round(Math.max(-1, Math.min(1, b.n[i * 3 + k])) * 127); f[o + 4] = b.u[i * 2]; f[o + 5] = b.u[i * 2 + 1];
      for (let k = 0; k < 4; k++) q[e + 24 + k] = c8(b.c[i * 4 + k]); q[e + 28] = b.m[i * 4]; for (let k = 1; k < 4; k++) q[e + 28 + k] = c8(b.m[i * 4 + k]);
    }
    return { v: new Uint8Array(buf), i: new Uint32Array(b.i), sk: b.b.length ? new Float32Array(b.b) : null, c: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], r: N ? Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 : 0 };
  }
  /** Quadrilatère : c = une couleur ou quatre ; a = occlusion (une ou quatre). */
  function face(b, n, ps, us, c, a = 1) {
    const q = ps[3][0] === ps[2][0] && ps[3][1] === ps[2][1] && ps[3][2] === ps[2][2] ? 2 : 3, g = cross([ps[1][0] - ps[0][0], ps[1][1] - ps[0][1], ps[1][2] - ps[0][2]], [ps[q][0] - ps[0][0], ps[q][1] - ps[0][1], ps[q][2] - ps[0][2]]);
    if (dot(g, n) < 0) { const f = (v) => [v[1], v[0], v[3], v[2]]; ps = f(ps); us = f(us); if (typeof c[0] !== 'number') c = f(c); if (Array.isArray(a)) a = f(a); }   // sens des faces accordé à la normale
    const k = b.k; ps.forEach((p, i) => vert(b, p, n, us[i], typeof c[0] === 'number' ? c : c[i], Array.isArray(a) ? a[i] : a)); b.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  /** Surface lissée nu × nv : f(i, j) → point ; o = { wrap, c, uv, a, sg }. */
  function surf(b, nu, nv, f, o = {}) {
    const g = [], w = o.wrap, sg = o.sg || 1, W = nu + 1, k = b.k; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) g.push(f(w && i === nu ? 0 : i, j)); const at = (i, j) => g[j * W + i];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const l = w ? at((i + nu - 1) % nu, j) : at(Math.max(0, i - 1), j), r = w ? at((i + 1) % nu, j) : at(Math.min(nu, i + 1), j), d = at(i, Math.max(0, j - 1)), u = at(i, Math.min(nv, j + 1)); let n = cross([r[0] - l[0], r[1] - l[1], r[2] - l[2]], [u[0] - d[0], u[1] - d[1], u[2] - d[2]]);
      if (dot(n, n) < 1e-20 && w) { const q = j ? j - 1 : 1, m = [0, 1, 2].map((e) => { let s = 0; for (let h = 0; h < nu; h++) s += at(h, q)[e]; return s / nu; }), p = at(i, j); n = [p[0] - m[0], p[1] - m[1], p[2] - m[2]].map((e) => e * sg); }
      n = norm([n[0] * sg, n[1] * sg, n[2] * sg]); const p = at(i, j); vert(b, p, o.n ? o.n(i, j, n) : n, o.uv ? o.uv(i, j, p) : [i / nu, j / nv], typeof o.c === 'function' ? o.c(i, j, p, n) : o.c || [1, 1, 1], o.a ? o.a(i, j, p, n) : 1);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = k + j * W + i; if (sg > 0) b.i.push(a, a + 1, a + W + 1, a, a + W + 1, a + W); else b.i.push(a, a + W + 1, a + 1, a, a + W, a + W + 1); }
  }
  /** Tube le long de pts (rayon fixe ou fonction de j/n). */
  function tube(b, pts, r, seg, c, uv = [1, 1], a) {
    const n = pts.length - 1, fr = []; let X = null; for (let j = 0; j <= n; j++) { const t = norm([0, 1, 2].map((q) => pts[Math.min(n, j + 1)][q] - pts[Math.max(0, j - 1)][q])); X = X ? norm(cross(cross(t, X), t)) : norm(cross(t, Math.abs(t[1]) > .9 ? [1, 0, 0] : [0, 1, 0])); fr.push([X, cross(t, X)]); }
    let len = 0; const ls = pts.map((p, j) => (j ? len += Math.hypot(p[0] - pts[j - 1][0], p[1] - pts[j - 1][1], p[2] - pts[j - 1][2]) : 0));
    surf(b, seg, n, (i, j) => { const t = i / seg * 6.28319, q = typeof r === 'function' ? r(j / n) : r, [x, y] = fr[j], s = Math.sin(t) * q, k = Math.cos(t) * q; return [0, 1, 2].map((m) => pts[j][m] + x[m] * k + y[m] * s); }, { wrap: true, c, uv: (i, j) => [i / seg * uv[0], ls[j] * uv[1]], a });
  }
  /** Solide de révolution autour de y : prof = [[rayon, y], …] de bas en haut. */
  function lathe(b, prof, seg, c, uv = [1, 1], a) { surf(b, seg, prof.length - 1, (i, j) => { const t = i / seg * 6.28319; return [Math.cos(t) * prof[j][0], prof[j][1], Math.sin(t) * prof[j][0]]; }, { wrap: true, sg: -1, c, uv: (i, j) => [i / seg * uv[0], prof[j][1] * uv[1]], a }); }
  /** Boîte chanfreinée centrée en (x, y, z), demi-tailles hx, hy, hz ; e = chanfrein, s = tuiles/m. */
  function box(b, x, y, z, hx, hy, hz, c = [1, 1, 1], o = {}) {
    const h = [hx, hy, hz], e = Math.min(o.e === undefined ? .012 : o.e, hx * .9, hy * .9, hz * .9), g = o.g === undefined ? (hx >= hy && hx >= hz ? 0 : hy >= hz ? 1 : 2) : o.g, s = o.s || [1, 1], C = [x, y, z], rnd = Math.abs(Math.sin(x * 12.9 + y * 78.2 + z * 37.7) * 437.5) % 1;
    const uv = (q, ax) => { const u = ax === g ? (g + 1) % 3 : [0, 1, 2].find((k) => k !== ax && k !== g), v = ax === g ? (g + 2) % 3 : g; return [(q[u] + C[u] * (o.w ? 1 : 0)) * s[0] + (o.w ? 0 : rnd), (q[v] + C[v] * (o.w ? 1 : 0)) * s[1] + (o.w ? 0 : rnd * 7)]; }, put = (n, qs, ax) => { const a = cross([qs[1][0] - qs[0][0], qs[1][1] - qs[0][1], qs[1][2] - qs[0][2]], [qs[2][0] - qs[0][0], qs[2][1] - qs[0][1], qs[2][2] - qs[0][2]]); if (dot(a, n) < 0) qs.reverse(); face(b, n, qs.map((q) => [C[0] + q[0], C[1] + q[1], C[2] + q[2]]), qs.map((q) => uv(q, ax)), c, o.a || 1); };
    for (let a = 0; a < 3; a++) for (const sg of [-1, 1]) {
      const u = (a + 1) % 3, v = (a + 2) % 3, n = [0, 0, 0]; n[a] = sg; put(n, [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const q = [0, 0, 0]; q[a] = sg * h[a]; q[u] = i * (h[u] - e); q[v] = j * (h[v] - e); return q; }), a);
      if (e) for (const s2 of [-1, 1]) { const m = [0, 0, 0]; m[a] = sg * .7071; m[u] = s2 * .7071; put(m, [[0, -1], [1, -1], [1, 1], [0, 1]].map(([i, j]) => { const q = [0, 0, 0]; q[a] = sg * (h[a] - (i ? e : 0)); q[u] = s2 * (h[u] - (i ? 0 : e)); q[v] = j * (h[v] - e); return q; }), a); }
    }
  }

  M.render = {
    kit: { B, vert, fin, face, surf, tube, lathe, box, mul, chain, tr, sc, rx, ry, rz, ap, ID, dot, cross, norm, axes, OBJ },
    create(cv) {
      const gl = cv.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' }); if (!gl) return null;
      const mob = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 600, TS = mob ? 256 : 512;
      let lost = false, ext = {}, prg = {}, tex = {}, fbo = {}, w = null, quad = null, ubo = null, fr = new Float32Array(FRN), bound = [], staticDirty = true, q = mob ? 1 : 2, scale = 1; const all = [];
      const QS = [{ grass: 0, near: 22, mid: 70, sh: 1024, rf: 0, rough: 0 }, { grass: 2600, near: 32, mid: 105, sh: 1024, rf: 0, rough: 4200 }, { grass: 9000, near: 46, mid: 170, sh: 2048, rf: 1, rough: 13000 }], Q = () => QS[q];

      // Ressources
      function up(m) {
        m.va = gl.createVertexArray(); gl.bindVertexArray(m.va); m.b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, m.b); gl.bufferData(gl.ARRAY_BUFFER, m.v, gl.STATIC_DRAW);
        if (m.fmt === 'p3n3') { gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12); }
        else if (m.fmt) { gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, m.fmt, gl.FLOAT, false, m.fmt * 4, 0); }
        else { for (const [a, n, t, nr, o] of [[0, 3, gl.FLOAT, false, 0], [1, 3, gl.BYTE, true, 12], [2, 2, gl.FLOAT, false, 16], [3, 4, gl.UNSIGNED_BYTE, true, 24], [4, 4, gl.UNSIGNED_BYTE, true, 28]]) { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, n, t, nr, 32, o); } if (m.sk) { m.sb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, m.sb); gl.bufferData(gl.ARRAY_BUFFER, m.sk, gl.STATIC_DRAW); gl.enableVertexAttribArray(7); gl.vertexAttribPointer(7, 3, gl.FLOAT, false, 12, 0); } }
        if (m.i) { m.e = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.i, gl.STATIC_DRAW); } gl.bindVertexArray(null);
      }
      const mesh = (d) => { const m = Object.assign({}, d); all.push(m); up(m); return m; };
      function drop(m) { if (!m) return; const k = all.indexOf(m); if (k >= 0) all.splice(k, 1); gl.deleteVertexArray(m.va); gl.deleteBuffer(m.b); if (m.e) gl.deleteBuffer(m.e); if (m.sb) gl.deleteBuffer(m.sb); }
      /** Tampon d'instances : 8 flottants (x, y, z, échelle, lacet, teinte). */
      const inst = (v, dyn) => { const s = { v, n: v.length / 8, dyn, inst: true }; all.push(s); s.b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, s.b); gl.bufferData(gl.ARRAY_BUFFER, v, dyn ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); return s; };
      function program(vs, fs) {
        const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(h) + '\n' + s.slice(0, 60)); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
        const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; i < n; i++) { const k = gl.getActiveUniform(p, i).name, l = gl.getUniformLocation(p, k); if (l) u[k] = l; } const bi = gl.getUniformBlockIndex(p, 'Fr'); if (bi !== gl.INVALID_INDEX) gl.uniformBlockBinding(p, bi, 0); return { p, u };
      }
      const defs = (s, l) => s.replace('#version 300 es\n', '#version 300 es\n' + l.map((x) => `#define ${x}\n`).join(''));
      const SRC = { obj: [VS, FS], ter: [VT, FT], far: [VFAR, FT], gra: [VG, FG], imp: [VI, FI], wat: [VW, FW], bg: [VQ, FBG], ball: [VB, FB], pt: [VP, FP] };
      const use = (k, fl = []) => { const id = k + ':' + fl.join(); const p = prg[id] || (prg[id] = program(defs(SRC[k][0], fl), defs(SRC[k][1], fl))); gl.useProgram(p.p); if (!p.init) { p.init = 1; const S = { uShN: 0, uShF: 1, uMA: 2, uMB: 3, uTA: 4, uTB: 5, uS: 6, uD: 7, uN: 8, uH: 9, uTx: 10, uTy: 11, uRf: 12, uSk: 13 }; for (const n in S) if (p.u[n]) gl.uniform1i(p.u[n], S[n]); if (p.u.uAc) gl.uniform1f(p.u.uAc, ext.aa ? .02 : .5); } return p; };
      const bind = (u, t, k = gl.TEXTURE_2D) => { if (bound[u] === t) return; bound[u] = t; gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(k, t); };
      const fresh = (k = gl.TEXTURE_2D) => { const t = gl.createTexture(); bound[15] = null; bind(15, t, k); return t; };
      const par = (k, o) => { for (const n in o) gl.texParameteri(k, gl[n], gl[o[n]]); };
      const aniso = (k) => { if (ext.an) gl.texParameterf(k, ext.an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(mob ? 4 : 8, gl.getParameter(ext.an.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); };
      function depthT(n, f16) { const t = fresh(); gl.texStorage2D(gl.TEXTURE_2D, 1, f16 ? gl.DEPTH_COMPONENT16 : gl.DEPTH_COMPONENT24, n, n); par(gl.TEXTURE_2D, { TEXTURE_MIN_FILTER: 'LINEAR', TEXTURE_MAG_FILTER: 'LINEAR', TEXTURE_WRAP_S: 'CLAMP_TO_EDGE', TEXTURE_WRAP_T: 'CLAMP_TO_EDGE', TEXTURE_COMPARE_MODE: 'COMPARE_REF_TO_TEXTURE', TEXTURE_COMPARE_FUNC: 'LEQUAL' }); const b = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, b); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return { t, b, n }; }
      function fill() { gl.bindVertexArray(quad.va); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
      /** Cuit les couches procédurales d'un tableau de textures, puis ajoute les couches dessinées. */
      function bakeArray(names, art = []) {
        const K = gl.TEXTURE_2D_ARRAY, N = names.length + art.length, L = Math.log2(TS) + 1, fb = gl.createFramebuffer(), out = [0, 1].map(() => { const t = fresh(K); gl.texStorage3D(K, L, gl.RGBA8, TS, TS, N); return t; }); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.viewport(0, 0, TS, TS); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
        names.forEach((m, l) => { const p = program(VQ, FBK(m)); gl.useProgram(p.p); out.forEach((t, k) => { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, t, 0, l); gl.uniform1f(p.u.uMd, k); fill(); }); gl.deleteProgram(p.p); });
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); gl.enable(gl.DEPTH_TEST);
        art.forEach((d, j) => {
          const c = document.createElement('canvas'); c.width = c.height = TS; const g = c.getContext('2d', { willReadFrequently: true }); d.draw(g, TS); const px = g.getImageData(0, 0, TS, TS).data; if (d.edge) for (let i = 0; i < px.length; i += 4) if (px[i + 3] < 10) { px[i] = d.edge[0]; px[i + 1] = d.edge[1]; px[i + 2] = d.edge[2]; }
          const fl = new Uint8Array(px.length); for (let y = 0; y < TS; y++) fl.set(px.subarray((TS - 1 - y) * TS * 4, (TS - y) * TS * 4), y * TS * 4); const nm = new Uint8Array(TS * TS * 4); for (let i = 0; i < nm.length; i += 4) { nm[i] = nm[i + 1] = 128; nm[i + 2] = nm[i + 3] = 255; }
          bound[15] = null; bind(15, out[0], K); gl.texSubImage3D(K, 0, 0, 0, names.length + j, TS, TS, 1, gl.RGBA, gl.UNSIGNED_BYTE, fl); bound[15] = null; bind(15, out[1], K); gl.texSubImage3D(K, 0, 0, 0, names.length + j, TS, TS, 1, gl.RGBA, gl.UNSIGNED_BYTE, nm);
        });
        for (const t of out) { bound[15] = null; bind(15, t, K); gl.generateMipmap(K); par(K, { TEXTURE_MIN_FILTER: 'LINEAR_MIPMAP_LINEAR', TEXTURE_MAG_FILTER: 'LINEAR', TEXTURE_WRAP_S: 'REPEAT', TEXTURE_WRAP_T: 'REPEAT' }); aniso(K); } return out;
      }
      function init() {
        ext = { an: gl.getExtension('EXT_texture_filter_anisotropic'), cb: gl.getExtension('EXT_color_buffer_float'), aa: gl.getParameter(gl.SAMPLES) > 1 }; prg = {}; tex = {}; fbo = {}; bound = []; staticDirty = true;
        ubo = gl.createBuffer(); gl.bindBuffer(gl.UNIFORM_BUFFER, ubo); gl.bufferData(gl.UNIFORM_BUFFER, FRN * 4, gl.DYNAMIC_DRAW); gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, ubo);
        gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      }
      init(); quad = mesh({ v: new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), fmt: 2 });
      const iq = mesh({ v: new Float32Array([-1, 0, 1, 0, 1, 1, -1, 1]), i: new Uint32Array([0, 1, 2, 0, 2, 3]), fmt: 2 });
      const GRID = (() => { const n = 32, v = [], i = []; for (let z = 0; z <= n; z++) for (let x = 0; x <= n; x++) v.push(x / n, z / n); for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) { const a = z * (n + 1) + x; i.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); } return mesh({ v: new Float32Array(v), i: new Uint32Array(i), fmt: 2 }); })();
      const NODES = inst(new Float32Array(8 * 420), true), BALL = (() => { const v = [], i = [], a = 20, b = 28; for (let y = 0; y <= a; y++) for (let x = 0; x <= b; x++) { const f = y / a * Math.PI, t = x / b * 6.28319; v.push(Math.sin(f) * Math.cos(t), Math.cos(f), Math.sin(f) * Math.sin(t)); } for (let y = 0; y < a; y++) for (let x = 0; x < b; x++) { const p = y * (b + 1) + x, r = p + b + 1; i.push(p, p + 1, r, p + 1, r + 1, r); } return mesh({ v: new Float32Array(v), i: new Uint32Array(i), fmt: 3 }); })();
      const TUFT = (n, seg, wd) => { const v = [], i = [], r = M.world.rng(5 + n); for (let k = 0; k < n; k++) { const a = r() * 6.28, d = r() * .035, x = Math.cos(a) * d, z = Math.sin(a) * d, b = r() * 6.28, lx = Math.cos(b) * wd, lz = Math.sin(b) * wd, h = .6 + .4 * r(), tx = (r() - .5) * .1, tz = (r() - .5) * .1, s = v.length / 3; for (let j = 0; j <= seg; j++) { const f = j / seg, g = f * f; if (j === seg) v.push(x + tx * g, h, z + tz * g); else { const q = 1 - f * .6; v.push(x - lx * q + tx * g, h * f, z - lz * q + tz * g, x + lx * q + tx * g, h * f, z + lz * q + tz * g); } } for (let j = 0; j < seg; j++) { const p = s + j * 2; if (j === seg - 1) i.push(p, p + 1, p + 2); else i.push(p, p + 1, p + 2, p + 1, p + 3, p + 2); } } return mesh({ v: new Float32Array(v), i: new Uint32Array(i), fmt: 3 }); };
      const TF = TUFT(5, 1, .0045), TR = TUFT(8, 2, .0075), scatter = (n, P) => { const r = M.world.rng(n), v = new Float32Array(n * 8); for (let i = 0; i < n; i++) v.set([r() * P, r() * P, r(), r()], i * 8); return v; }, GF = inst(scatter(9000, 11), false), GL = inst(scatter(13000, 38), false);
      const PB = { n: 0, v: new Float32Array(8 * 3000), b: gl.createBuffer(), va: gl.createVertexArray() };

      function instAttr(s, off = 0) { gl.bindBuffer(gl.ARRAY_BUFFER, s.b); for (const a of [5, 6]) { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 4, gl.FLOAT, false, 32, off * 32 + (a - 5) * 16); gl.vertexAttribDivisor(a, 1); } }
      const draw = (m) => { gl.bindVertexArray(m.va); gl.drawElements(gl.TRIANGLES, m.i.length, gl.UNSIGNED_INT, 0); };
      const drawI = (m, s, n, off) => { if (!n) return; gl.bindVertexArray(m.va); instAttr(s, off); gl.drawElementsInstanced(gl.TRIANGLES, m.i.length, gl.UNSIGNED_INT, 0, n); };
      const put = (o, v) => fr.set(v, o);
      function frameU(VP, eye, o = {}) { put(0, VP); put(48, [eye[0], eye[1], eye[2], w.art.light.exp || .7]); if (o.clip !== undefined) fr[48 + 38] = o.clip; gl.bindBuffer(gl.UNIFORM_BUFFER, ubo); gl.bufferSubData(gl.UNIFORM_BUFFER, 0, fr); }

      // ── Chargement d'un monde ── A = { W, light, colors, snow, trees: [{ near, mid, w, h }], statics, rocks, far, art }
      function load(A) {
        if (w) { for (const m of w.own) drop(m); for (const k of ['S', 'D', 'N', 'H', 'sky', 'ix', 'iy']) if (tex[k]) { gl.deleteTexture(tex[k]); tex[k] = null; } }
        const W = A.W; w = { W, art: A, own: [], cam: null }; const own = (m) => { w.own.push(m); return m; }; bound = [];
        if (!tex.T) tex.T = bakeArray(TERR); if (tex.O) tex.O.forEach((t) => gl.deleteTexture(t)); tex.O = bakeArray(OBJ, A.art);
        const t2 = (f, a, b, d, lin, mip) => { const t = fresh(); gl.texStorage2D(gl.TEXTURE_2D, mip ? 11 : 1, f, W.V, W.V); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, W.V, W.V, a, b, d); if (mip) gl.generateMipmap(gl.TEXTURE_2D); par(gl.TEXTURE_2D, { TEXTURE_MIN_FILTER: mip ? 'LINEAR_MIPMAP_LINEAR' : lin ? 'LINEAR' : 'NEAREST', TEXTURE_MAG_FILTER: lin ? 'LINEAR' : 'NEAREST', TEXTURE_WRAP_S: 'CLAMP_TO_EDGE', TEXTURE_WRAP_T: 'CLAMP_TO_EDGE' }); if (mip) aniso(gl.TEXTURE_2D); return t; };
        tex.H = t2(gl.R32F, gl.RED, gl.FLOAT, W.H, false); tex.S = t2(gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, W.SF, true, true); tex.D = t2(gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, W.DF, true, true); tex.N = t2(gl.RG16F, gl.RG, gl.FLOAT, W.NM, true, true);
        w.trees = A.trees.map((t, k) => { const l = W.trees.filter((q) => q[5] === k), v = new Float32Array(l.length * 8); l.forEach((q, i) => v.set([q[0], q[1], q[2], q[3], q[4], q[6], q[7], q[8]], i * 8)); return { near: own(mesh(t.near)), mid: own(mesh(t.mid)), w: t.w, h: t.h, l, all: own(inst(v)), dn: own(inst(new Float32Array(Math.min(l.length, 1200) * 8 + 8), true)), dm: own(inst(new Float32Array(Math.min(l.length, 3000) * 8 + 8), true)), nn: 0, nm: 0 }; });
        w.statics = A.statics.map((m) => own(mesh(m))); w.rocks = A.rocks.map((r) => { const v = new Float32Array(Math.max(1, r.list.length) * 8); r.list.forEach((e, i) => v.set(e, i * 8)); return { m: own(mesh(r.mesh)), s: own(inst(v)), n: r.list.length }; });
        w.far = own(mesh({ v: A.far.v, i: A.far.i, fmt: 'p3n3' })); const R = 5200; w.water = own(mesh({ v: new Float32Array([-R, 0, -R, R, 0, -R, R, 0, R, -R, 0, R]), i: new Uint32Array([0, 2, 1, 0, 3, 2]), fmt: 3 }));
        // Boîtes de hauteur du quadtree
        const lv = [], V = W.V - 1; for (let s = 32, a = null; s <= V; s *= 2) { const n = V / s, m = new Float32Array(n * n * 2); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let lo = 1e9, hi = -1e9; if (!a) { for (let z = j * s; z <= (j + 1) * s; z += 2) for (let x = i * s; x <= (i + 1) * s; x += 2) { const h = W.H[z * W.V + x]; if (h < lo) lo = h; if (h > hi) hi = h; } } else for (const [x, z] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const k = ((j * 2 + z) * n * 2 + i * 2 + x) * 2; lo = Math.min(lo, a[k]); hi = Math.max(hi, a[k + 1]); } m[(j * n + i) * 2] = lo; m[(j * n + i) * 2 + 1] = hi; } lv.push({ s, n, m }); a = m; } w.lv = lv;
        skyBake(); atlas(); staticDirty = true; w.sel = [1e9, 1e9, -1];
        const l = A.light; put(52, [...l.dir, 0]); put(56, [...l.sun, 0]); put(60, [...l.sky, 0]); put(64, [...l.ground, 0]); put(68, [...l.fogC, 0]); put(72, [...l.fogS, 0]); put(76, [1 / W.size, 1 / W.V, W.V, W.size]); put(84, [1 / Q().sh, 1 / 2048, 0, l.fog]);
      }
      function skyBake() {
        const l = w.art.light, N = mob ? 1024 : 2048, t = fresh(), p = program(VQ, FSKY), fb = gl.createFramebuffer(); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, N, N / 2); par(gl.TEXTURE_2D, { TEXTURE_MIN_FILTER: 'LINEAR', TEXTURE_MAG_FILTER: 'LINEAR', TEXTURE_WRAP_S: 'REPEAT', TEXTURE_WRAP_T: 'CLAMP_TO_EDGE' }); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
        gl.useProgram(p.p); for (const [n, v] of [['uS', l.dir], ['uZen', l.zenith], ['uMid', l.mid], ['uFc', l.fogC], ['uFs', l.fogS], ['uSc', l.sun], ['uCl', l.cloud]]) gl.uniform3fv(p.u[n], v); gl.uniform4fv(p.u.uK, l.clouds); gl.viewport(0, 0, N, N / 2); gl.disable(gl.DEPTH_TEST); fill(); gl.enable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); gl.deleteProgram(p.p); tex.sky = t;
      }
      /** Cuit la silhouette de chaque essence (couleur et normales) pour les arbres lointains. */
      function atlas() {
        const n = w.trees.length, CW = mob ? 128 : 256, CH = CW * 2, t = [0, 1].map(() => { const x = fresh(); gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(CW * n)) + 1, gl.RGBA8, CW * n, CH); return x; }), fb = gl.createFramebuffer(), rb = gl.createRenderbuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); t.forEach((x, k) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + k, gl.TEXTURE_2D, x, 0)); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, CW * n, CH); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
        gl.clearColor(.2, .24, .16, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); bind(2, tex.O[0], gl.TEXTURE_2D_ARRAY); bind(3, tex.O[1], gl.TEXTURE_2D_ARRAY); put(80, [0, 0, 0, 0]);
        const p = use('obj', ['SWAY', 'ATLAS']); gl.uniformMatrix4fv(p.u.uM, false, ID); if (p.u.uAc) gl.uniform1f(p.u.uAc, .5);
        w.trees.forEach((k, i) => { gl.viewport(i * CW, 0, CW, CH); frameU(mul(ortho(k.w, k.h / 2, 4), view([0, k.h / 2 - .04, 2], [0, 0, -1], [1, 0, 0], [0, 1, 0])), [0, .5, 50]); draw(k.near); });
        gl.drawBuffers([gl.COLOR_ATTACHMENT0]); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); gl.deleteRenderbuffer(rb); for (const x of t) { bound[15] = null; bind(15, x); gl.generateMipmap(gl.TEXTURE_2D); par(gl.TEXTURE_2D, { TEXTURE_MIN_FILTER: 'LINEAR_MIPMAP_LINEAR', TEXTURE_MAG_FILTER: 'LINEAR', TEXTURE_WRAP_S: 'CLAMP_TO_EDGE', TEXTURE_WRAP_T: 'CLAMP_TO_EDGE' }); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 4); } [tex.ix, tex.iy] = t;
      }

      // ── Sélections ──
      const planes = (m) => { const o = []; for (const [a, s] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]]) { const p = [m[3] + s * m[a], m[7] + s * m[4 + a], m[11] + s * m[8 + a], m[15] + s * m[12 + a]], l = Math.hypot(p[0], p[1], p[2]); o.push(p.map((v) => v / l)); } return o; };
      const seen = (P, x, y, z, r) => { for (const p of P) if (p[0] * x + p[1] * y + p[2] * z + p[3] < -r) return false; return true; };
      function nodes(P, eye, k) {
        const W = w.W, v = NODES.v, top = w.lv.length - 1; let n = 0; const R0 = 62 * W.cell * k;
        const go = (l, i, j) => { const L = w.lv[l], s = L.s * W.cell, x = i * s - W.HS, z = j * s - W.HS, q = (j * L.n + i) * 2, lo = L.m[q], hi = L.m[q + 1], r = Math.hypot(s, hi - lo) / 2 + s * .22, cx = x + s / 2, cz = z + s / 2; if (!seen(P, cx, (lo + hi) / 2, cz, r)) return; const dx = Math.max(Math.abs(eye[0] - cx) - s / 2, 0), dz = Math.max(Math.abs(eye[2] - cz) - s / 2, 0), dy = Math.max(lo - eye[1], eye[1] - hi, 0), d = Math.hypot(dx, dy, dz); if (l > 0 && d < R0 * Math.pow(2, l - 1)) { for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) go(l - 1, i * 2 + a, j * 2 + b); return; } if (n < 419) { v[n * 8] = x; v[n * 8 + 1] = z; v[n * 8 + 2] = s; v[n * 8 + 3] = R0 * Math.pow(2, l); n++; } };
        go(top, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, NODES.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, v, 0, n * 8); return n;
      }
      function pickTrees(eye) {
        if (Math.hypot(eye[0] - w.sel[0], eye[2] - w.sel[1]) < 3.5 && w.sel[2] === q) return; w.sel = [eye[0], eye[2], q]; const A = Q().near, B2 = Q().mid;
        for (const t of w.trees) { let a = 0, b = 0; const src = t.all.v; for (let i = 0, n = t.l.length; i < n; i++) { const o = i * 8, dx = src[o] - eye[0], dz = src[o + 2] - eye[2], d = dx * dx + dz * dz; if (d < A * A) { if (a * 8 + 8 <= t.dn.v.length) { for (let k = 0; k < 8; k++) t.dn.v[a * 8 + k] = src[o + k]; a++; } } else if (d < B2 * B2 && b * 8 + 8 <= t.dm.v.length) { for (let k = 0; k < 8; k++) t.dm.v[b * 8 + k] = src[o + k]; b++; } } t.nn = a; t.nm = b; for (const [s, n] of [[t.dn, a], [t.dm, b]]) if (n) { gl.bindBuffer(gl.ARRAY_BUFFER, s.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, s.v, 0, n * 8); } }
      }

      // ── Passes ──
      const sunBox = (c, r, d) => { const L = w.art.light.dir, a = axes([-L[0], -L[1], -L[2]]); return mul(ortho(r, r, d), view(c, a.F, a.R, a.U)); };
      function bindAll() { bind(0, fbo.n.t); bind(1, fbo.f.t); bind(2, tex.O[0], gl.TEXTURE_2D_ARRAY); bind(3, tex.O[1], gl.TEXTURE_2D_ARRAY); bind(4, tex.T[0], gl.TEXTURE_2D_ARRAY); bind(5, tex.T[1], gl.TEXTURE_2D_ARRAY); bind(6, tex.S); bind(7, tex.D); bind(8, tex.N); bind(9, tex.H); bind(10, tex.ix); bind(11, tex.iy); bind(13, tex.sky); }
      const ONE = [1, 1, 1];
      function items(list, fl, P) {
        for (const o of list) {
          if (P && o.c && !seen(P, o.c[0], o.c[1], o.c[2], o.r || 3)) continue; const f = (o.skin ? ['SKIN'] : []).concat(o.cloth ? ['CLOTH'] : [], fl), p = use('obj', f); gl.uniformMatrix4fv(p.u.uM, false, o.M || ID); if (p.u.uTint) gl.uniform3fv(p.u.uTint, o.tint || ONE); if (o.skin) gl.uniformMatrix4fv(p.u['uBn[0]'], false, o.skin); draw(o.m);
        }
      }
      function statics(fl, P) { const p = use('obj', fl); gl.uniformMatrix4fv(p.u.uM, false, ID); if (p.u.uTint) gl.uniform3fv(p.u.uTint, ONE); for (const m of w.statics) if (!P || seen(P, m.c[0], m.c[1], m.c[2], m.r)) draw(m); if (w.rocks.length) { use('obj', ['INST'].concat(fl)); for (const r of w.rocks) drawI(r.m, r.s, r.n); } }
      function impostors(fl, near) { const p = use('imp', fl), n = w.trees.length; gl.uniform3f(p.u.uRg, near, 0, 0); w.trees.forEach((t, k) => { gl.uniform4f(p.u.uA, k / n, 1 / n, t.w, t.h); drawI(iq, t.all, t.all.n); }); }
      function treesNear(fl) { use('obj', ['INST', 'SWAY'].concat(fl)); for (const t of w.trees) { drawI(t.near, t.dn, t.nn); if (!fl.includes('DEPTH')) drawI(t.mid, t.dm, t.nm); } }
      function shadowPass(f, VP, fn) { gl.bindFramebuffer(gl.FRAMEBUFFER, f.b); gl.viewport(0, 0, f.n, f.n); gl.clear(gl.DEPTH_BUFFER_BIT); bound[0] = bound[1] = null; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); frameU(VP, [0, 0, 0]); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3); fn(); gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
      function backdrop(S, asp, flip) { const p = use('bg'); gl.depthFunc(gl.LEQUAL); gl.depthMask(false); bind(10, tex.sky); gl.uniform3fv(p.u.uF, S.F); gl.uniform3fv(p.u.uR, S.R); gl.uniform3fv(p.u.uU, S.U); gl.uniform2f(p.u.uTh, S.th * asp, S.th); fill(); bind(10, tex.ix); gl.depthMask(true); gl.depthFunc(gl.LESS); }
      function terrain(fl, S, P, k) {
        const n = nodes(P, S.eye, k), c = w.art.colors.flat(); for (const [g, f] of [['ter', fl], ['far', fl.concat('FAR')]]) { const p = use(g, f), u = p.u; if (u['uCo[0]']) gl.uniform3fv(u['uCo[0]'], c); if (u.uCup) { const q = S.cup || [0, 0, 0]; gl.uniform4f(u.uCup, q[0], q[1], q[2], w.art.rock); }; if (u.uGr) gl.uniform4fv(u.uGr, S.grid || [0, 0, 0, 0]); if (u.uTg) gl.uniform4fv(u.uTg, S.target || [0, 0, 0, 0]); if (u.uSt) gl.uniform4fv(u.uSt, S.spot || [0, 0, 0, 0]); if (u.uSnow) gl.uniform1f(u.uSnow, w.art.snowLine || 0); if (u.uCam) gl.uniform3fv(u.uCam, S.eye); if (g === 'ter') drawI(GRID, NODES, n); else draw(w.far); }
      }
      function grass(S) {
        if (!Q().rough) return; const c = w.art.colors.flat(); const p = use('gra'); gl.uniform3fv(p.u['uCo[0]'], c); gl.uniform4f(p.u.uBl, ...(S.clear || [0, 0, 0]), 0); const k = S.gf || [S.F[0] * 4, S.F[2] * 4];
        if (Q().grass && S.eye[1] - w.W.h(S.eye[0], S.eye[2]) < 6) { gl.uniform4f(p.u.uP, 11, 0, k[0], k[1]); drawI(TF, GF, Q().grass); } if (S.eye[1] - w.W.h(S.eye[0], S.eye[2]) < 22) { gl.uniform4f(p.u.uP, 38, 1, S.F[0] * 14, S.F[2] * 14); drawI(TR, GL, Q().rough); }
      }
      function points(S) {
        const zoom = cv.height / S.th * .5; gl.enable(gl.BLEND); gl.depthMask(false); gl.bindVertexArray(PB.va); gl.bindBuffer(gl.ARRAY_BUFFER, PB.b);
        for (const l of S.lines || []) { const p = use('pt'); gl.bufferData(gl.ARRAY_BUFFER, l.v.subarray(0, l.n * 8), gl.DYNAMIC_DRAW); ptAttr(); gl.uniform1f(p.u.uZ, zoom); gl.blendFunc(gl.SRC_ALPHA, l.add ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA); if (l.top) gl.disable(gl.DEPTH_TEST); gl.drawArrays(l.tri ? gl.TRIANGLES : gl.TRIANGLE_STRIP, 0, l.n); if (l.top) gl.enable(gl.DEPTH_TEST); }
        if (S.pts && S.pts.n) { const p = use('pt', ['PT']); gl.bufferData(gl.ARRAY_BUFFER, S.pts.v.subarray(0, S.pts.n * 8), gl.DYNAMIC_DRAW); ptAttr(); gl.uniform1f(p.u.uZ, zoom); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.POINTS, 0, S.pts.n); }
        gl.depthMask(true); gl.disable(gl.BLEND);
      }
      function ptAttr() { for (const [a, n, o] of [[0, 3, 0], [1, 1, 12], [2, 4, 16]]) { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, n, gl.FLOAT, false, 32, o); } }
      function balls(S) { const p = use('ball'); for (const b of S.balls || []) { gl.uniformMatrix4fv(p.u.uM, false, b.M); gl.uniform3fv(p.u.uTint, b.tint || ONE); gl.uniform1f(p.u.uLod, Math.max(0, Math.min(1, (b.d - 5) / 4))); draw(BALL); } }

      const Rn = {
        get lost() { return lost; }, get quality() { return q; }, gl, mesh, drop, load, mob,
        resize() { const d = Math.min(window.devicePixelRatio || 1, mob ? 1.75 : 2) * scale; const a = Math.max(2, Math.round(cv.clientWidth * d)), b = Math.max(2, Math.round(cv.clientHeight * d)); if (a !== cv.width || b !== cv.height) { cv.width = a; cv.height = b; } },
        setQuality(n) { q = Math.max(0, Math.min(2, n)); if (fbo.n && fbo.n.n !== Q().sh) { gl.deleteTexture(fbo.n.t); gl.deleteFramebuffer(fbo.n.b); fbo.n = null; } },
        /** Baisse la résolution, puis la qualité, quand l'appareil ne suit pas. */
        lower() { if (scale > .76) { scale = .75; Rn.resize(); return true; } if (q > 0) { Rn.setQuality(q - 1); return true; } if (scale > .56) { scale = .55; Rn.resize(); return true; } return false; },
        /** S = { t, eye, F, R, U, th, wind, focus, items, balls, lines, pts, cup, grid, target, spot } */
        frame(S) {
          if (lost || !w) return; const asp = cv.width / cv.height, l = w.art.light, W = w.W; if (!fbo.n) fbo.n = depthT(Q().sh); if (!fbo.f) fbo.f = depthT(mob ? 2048 : 4096, true);
          put(80, [S.wind[0], S.wind[1], S.t % 3600, w.art.snow || 0]); put(84, [1 / fbo.n.n, 1 / fbo.f.n, 0, l.fog]); gl.colorMask(true, true, true, true); pickTrees(S.eye);
          if (staticDirty) { const SF = sunBox([0, 12, 0], W.HS * 1.32, W.HS * 1.6); put(32, SF); bindAll(); shadowPass(fbo.f, SF, () => { statics(['DEPTH']); impostors(['DEPTH', 'SUNF'], 0); }); staticDirty = false; }
          const r = S.sr || 26, f = S.focus, tx = 2 * r / fbo.n.n, L = axes([-l.dir[0], -l.dir[1], -l.dir[2]]), a = Math.round(dot(f, L.R) / tx) * tx, b = Math.round(dot(f, L.U) / tx) * tx, d = dot(f, L.F), c = [0, 1, 2].map((i) => L.R[i] * a + L.U[i] * b + L.F[i] * d), SN = sunBox(c, r, 90); put(16, SN); bindAll();
          shadowPass(fbo.n, SN, () => { const P = planes(SN); statics(['DEPTH'], P); treesNear(['DEPTH']); items(S.items, ['DEPTH'], P); });
          bindAll(); const V = view(S.eye, S.F, S.R, S.U), VP = mul(persp(S.th, asp, S.near || .12, 7000), V), P = planes(VP); let rf = false;
          if (Q().rf && W.c.water.length && S.eye[1] > .05) {   // reflet : la scène basculée sous y = 0, vue de la même caméra
            if (!fbo.r) { const n = 768, h = 432, t = fresh(); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, n, h); par(gl.TEXTURE_2D, { TEXTURE_MIN_FILTER: 'LINEAR', TEXTURE_MAG_FILTER: 'LINEAR', TEXTURE_WRAP_S: 'CLAMP_TO_EDGE', TEXTURE_WRAP_T: 'CLAMP_TO_EDGE' }); const fb = gl.createFramebuffer(), rb = gl.createRenderbuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, n, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb); fbo.r = { t, b: fb, w: n, h }; }
            bound[12] = null; gl.activeTexture(gl.TEXTURE12); gl.bindTexture(gl.TEXTURE_2D, null); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo.r.b); gl.viewport(0, 0, fbo.r.w, fbo.r.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); frameU(VP, S.eye); const PM = planes(mul(VP, [1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
            terrain(['CLIP'], Object.assign({}, S, { grid: null, target: null, spot: null }), PM, .55); impostors(['CLIP'], 0); statics(['CLIP'], PM); gl.bindFramebuffer(gl.FRAMEBUFFER, null); bind(12, fbo.r.t); rf = true;
          }
          gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(...l.fogC, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); frameU(VP, S.eye);
          items(S.items, [], P); balls(S); statics([], P); terrain([], S, P, q === 2 ? 1 : .7); grass(S);
          if (ext.aa) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); treesNear([]); impostors([], Q().mid); if (ext.aa) gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
          backdrop(S, asp);
          { const p = use('wat'); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.uniform4fv(p.u.uWc, l.water); gl.uniform4f(p.u.uRs, 1 / cv.width, 1 / cv.height, rf ? 1 : 0, 0); gl.uniform1f(p.u.uSea, W.c.seaN ? 1 : 0); draw(w.water); gl.disable(gl.BLEND); }
          points(S); gl.bindVertexArray(null);
        },
      };
      cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; });
      cv.addEventListener('webglcontextrestored', () => { const A = w && w.art; init(); for (const m of all) { if (m.inst) { m.b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, m.b); gl.bufferData(gl.ARRAY_BUFFER, m.v, gl.DYNAMIC_DRAW); } else up(m); } PB.b = gl.createBuffer(); PB.va = gl.createVertexArray(); if (A) { w = null; load(A); } lost = false; Rn.resize(); });
      Rn.resize(); return Rn;
    },
  };
})();
