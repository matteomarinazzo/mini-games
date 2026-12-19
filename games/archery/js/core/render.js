// WebGL1 maison (lignée de Fléchettes 3D) étendu pour l'extérieur : matériaux texturés cuits sur le GPU, relief, ombres portées, brume, ciel, végétation instanciée, particules.
(function () {
  const M = window.Archery = window.Archery || {};
  const HP = '#extension GL_OES_standard_derivatives : enable\n#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n';
  const TONE = 'vec3 tone(vec3 c){c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(.4545));}';
  const STRIDE = 12;   // position 3, normale 3, uv 2, couleur 3, a (souplesse au vent, ou mélange du sol)

  // ── Shader principal. INST instances, ALPHA feuillage, SWAY vent, GROUND sol à deux matières, WATER eau, LAVA lave, CLIP reflet (rien sous la surface), VM premier plan (arc) ──
  const VS = 'attribute vec3 aP;attribute vec3 aN;attribute vec2 aU;attribute vec4 aC;attribute vec4 aI;attribute vec4 aJ;uniform mat4 uVP,uM,uSM,uSD;uniform float uT;uniform vec2 uWd;' +
    'varying vec3 vW,vN,vS,vD;varying vec2 vU;varying vec4 vC;' +
    'void main(){vec3 p=aP,n=aN;vC=aC;vU=aU;\n' +
    '#ifdef INST\nfloat cs=cos(aJ.x),sn=sin(aJ.x);p*=aI.w;p=vec3(cs*p.x+sn*p.z,p.y,cs*p.z-sn*p.x);n=vec3(cs*n.x+sn*n.z,n.y,cs*n.z-sn*n.x);vC.rgb*=aJ.yzw;p+=aI.xyz;\n' +
    '#else\np=(uM*vec4(p,1.)).xyz;n=(uM*vec4(n,0.)).xyz;\n#endif\n' +
    '#ifdef SWAY\nfloat q=uT*1.6+p.x*.35+p.z*.27;p.xz+=aC.a*(uWd*(.35+.65*sin(q)*sin(q*.37+1.))+vec2(.012,.008)*sin(uT*3.1+p.x*2.+p.z*3.));\n#endif\n' +
    '#ifdef DEPTH\ngl_Position=uVP*vec4(p,1.);vW=gl_Position.xyz;\n#else\nvW=p;vN=n;vec3 o=p+normalize(n)*.035;vS=(uSM*vec4(o,1.)).xyz*.5+.5;vD=(uSD*vec4(o,1.)).xyz*.5+.5;gl_Position=uVP*vec4(p,1.);\n#endif\n}';
  const FS = HP + 'varying vec3 vW,vN,vS,vD;varying vec2 vU;varying vec4 vC;uniform sampler2D uTex,uNrm,uTxB,uNmB,uSh,uSh2;uniform vec3 uEye,uSun,uSunC,uSky,uGnd,uFogC,uFogS,uUp,uTint;uniform vec4 uMat;uniform vec3 uLane;uniform float uFog,uPx,uAc;uniform vec4 uLp[8];uniform vec3 uLc;uniform float uT,uCy;uniform mat4 uRV;' + TONE +
    '\n#ifdef DEPTH\nvoid main(){\n#ifdef ALPHA\nif(texture2D(uTex,vU).a<.45)discard;\n#endif\n' +
    'vec4 c=fract(clamp(vW.z*.5+.5,0.,.9999)*vec4(1.,255.,65025.,16581375.));gl_FragColor=c-c.yzww*vec4(1./255.,1./255.,1./255.,0.);}\n#else\n' +
    'float up(vec4 c){return dot(c,vec4(1.,1./255.,1./65025.,1./16581375.));}' +
    'float sh(sampler2D s,vec3 p,float z,float b){vec2 e=min(p.xy,1.-p.xy);if(min(e.x,e.y)<.004||p.z>.999)return 1.;vec2 q=p.xy*z-1.,f=fract(q);q=(floor(q)+.5)/z;float d=p.z-b,i=1./z;\n' +
    '#define T(x,y) step(d,up(texture2D(s,q+vec2(x,y)*i)))\n' +
    'vec3 a=vec3(T(0.,0.)*(1.-f.x)+T(1.,0.)+T(2.,0.)*f.x,T(0.,1.)*(1.-f.x)+T(1.,1.)+T(2.,1.)*f.x,T(0.,2.)*(1.-f.x)+T(1.,2.)+T(2.,2.)*f.x);return (a.x*(1.-f.y)+a.y+a.z*f.y)*.25;}' +
    '\n#ifdef WATER\nvoid main(){vec3 V=uEye-vW;float di=length(V);V/=di;vec2 g=vW.xz;vec3 fg=mix(uFogC,uFogS,pow(max(dot(-V,uSun),0.),5.)),c;float f=1.-exp(-pow(di*uFog,1.35));\n' +
    '#ifdef LAVA\nvec4 a=texture2D(uTex,g*.11+vec2(uT*.004,uT*.013)),b=texture2D(uTex,g*.31+vec2(-uT*.006,uT*.02));float h=a.a*1.3+b.a*.7,k=smoothstep(.62,.3,h+.05*sin(uT*.7+g.x+g.y))+vC.a;c=mix(vec3(.035,.02,.018)*(.5+h),mix(vec3(1.7,.16,.015),vec3(5.5,1.9,.25),k*k),smoothstep(0.,.5,k));\n' +
    '#else\nvec3 a=texture2D(uNrm,g*.23+vec2(uT*.024,uT*.015)).xyz*2.-1.,b=texture2D(uNrm,g*.071-vec2(uT*.011,-uT*.014)).xyz*2.-1.;vec2 n=(a.xy+b.xy*1.4)*uMat.z/(1.+di*.035);vec3 N=normalize(vec3(n.x,1.,n.y));' +
    'vec4 q=uRV*vec4(vW,1.);vec2 u=q.xy/q.w*.5+.5+n*vec2(.07,.16);vec3 rf=texture2D(uTxB,clamp(u,.003,.997)).rgb;rf=rf*rf*1.15;float s=min(sh(uSh,vS,uPx,.002),sh(uSh2,vD,1024.,.003)),fe=.04+.96*pow(1.-max(dot(N,V),0.),4.)*(1.-uMat.y);' +
    'c=mix(vC.rgb*uTint*(uSky*1.2+uSunC*.4*(.35+.65*s)),rf,fe);c+=uSunC*pow(max(dot(reflect(-V,N),uSun),0.),260.)*3.*s;c=mix(c,(uSky+uSunC*.5*s)*.75,vC.a*smoothstep(.35,.75,a.x*.5+.5+.18*sin(uT*1.3+g.x*2.+g.y*1.7)));\n#endif\n' +
    'gl_FragColor=vec4(tone(mix(c,fg,f)),1.);}\n#else\n' +
    'void main(){\n#ifdef CLIP\nif(vW.y<uCy)discard;\n#endif\nvec3 N=normalize(vN),V=normalize(uEye-vW),L=uSun,alb;float ao=1.,gl=1.;\n' +
    '#ifdef GROUND\nvec2 g=vW.xz;vec4 t=texture2D(uTex,g*.61),t2=texture2D(uTex,g*.173+.31),m=texture2D(uTex,g*.013);alb=mix(t.rgb,t2.rgb,.42);alb*=alb;alb*=.72+.62*m.g*m.g*2.2;' +
    'vec3 n=mix(texture2D(uNrm,g*.61).xyz,texture2D(uNrm,g*.173+.31).xyz,.35)*2.-1.;' +
    'if(abs(g.x)<uLane.x){float k=smoothstep(uLane.x,uLane.x-.15,abs(g.x));alb*=1.+uLane.y*k*(smoothstep(-.06,.06,sin(g.x*3.14159/uLane.z))*2.-1.);}' +
    'float w=smoothstep(.34,.66,vC.a+(t.a-.5)*.7+(m.r-.4)*.35);if(w>.001){vec4 d=texture2D(uTxB,g*.37);alb=mix(alb,d.rgb*d.rgb,w);n=mix(n,texture2D(uNmB,g*.37).xyz*2.-1.,w);}' +
    'alb*=vC.rgb;float fd=1./(1.+dot(uEye-vW,uEye-vW)*.0009);N=normalize(N+vec3(n.x,0.,n.y)*uMat.z*fd);ao=.72+.28*t.a;\n' +
    '#else\nvec4 t=texture2D(uTex,vU);alb=t.rgb*t.rgb*vC.rgb*uTint;\n' +
    '#ifdef ALPHA\nfloat al=(t.a-.45)/max(fwidth(t.a),.0001)+.5;if(al<uAc)discard;if(dot(N,V)<0.)N=-N;\n' +
    '#else\n#ifdef TWO\nif(dot(N,V)<0.)N=-N;\n#endif\nvec4 nm=texture2D(uNrm,vU);ao=nm.a;gl=t.a;vec3 p1=dFdx(vW),p2=dFdy(vW);vec2 u1=dFdx(vU),u2=dFdy(vU);vec3 a=cross(p2,N),b=cross(N,p1),Tn=a*u1.x+b*u2.x,Bn=a*u1.y+b*u2.y;float k=max(dot(Tn,Tn),dot(Bn,Bn));' +
    'if(k>0.){k=inversesqrt(k);vec3 n=nm.xyz*2.-1.;N=normalize(N+(Tn*n.x+Bn*n.y)*k*uMat.z);}\n#endif\n#endif\n' +
    'float uy=dot(N,uUp);\n#ifdef ALPHA\nfloat sn=uMat.w*smoothstep(.5,1.15,uy*.8+(t.g-.25)*1.3+(vC.r-.6)*.7);\n#else\nfloat sn=uMat.w*smoothstep(.45,.8,uy+(ao-.75)*.5);\n#endif\nalb=mix(alb,vec3(.8,.86,.95)\n#ifdef ALPHA\n*.72\n#endif\n,sn);' +
    'float s=1.;\n#ifndef VM\nfloat nl0=max(dot(N,L),0.);s=min(sh(uSh,vS,uPx,.0009+.0012*(1.-nl0)),sh(uSh2,vD,1024.,.0022));\n#endif\n' +
    'float nl=dot(N,L);vec3 amb=mix(uGnd,uSky,uy*.5+.5)*ao,c;\n' +
    '#ifdef ALPHA\nfloat wr=max(nl*.65+.35,0.),tr=pow(max(dot(-V,L),0.),4.);c=alb*(amb+uSunC*s*(wr*.95+tr*.9*(1.-uMat.w*.6)));\n' +
    '#else\nnl=max(nl,0.);vec3 H=normalize(L+V);float nh=max(dot(N,H),0.),nv=max(dot(N,V),.001),r=clamp(mix(uMat.x,uMat.x*(1.35-.7*gl),.8)+sn*.3,.06,1.),r4=r*r*r*r,d=nh*nh*(r4-1.)+1.,D=r4/(3.1416*d*d+1e-5),fr=pow(1.-max(dot(V,H),0.),5.),fe=pow(1.-nv,5.);' +
    'vec3 F0=mix(vec3(.04),alb,uMat.y),sp=(F0+(1.-F0)*fr)*D*.25/(mix(nl,1.,r*.5)*mix(nv,1.,r*.5)+.02);vec3 R=reflect(-V,N);float ry=dot(R,uUp);vec3 er=mix(uGnd*.8,uSky*1.15,smoothstep(-.25,.35,ry))*(1.-r*.55)*ao;' +
    'c=alb*(1.-uMat.y)*(amb+uSunC*nl*s)+min(sp,vec3(6.))*uSunC*nl*s+(F0+(1.-F0)*fe*(1.-r)*(1.-r)*.6)*er*mix(.55,1.,uMat.y);\n#endif\n' +
    '#ifdef LAMP\nfor(int i=0;i<8;i++){vec3 q=uLp[i].xyz-vW;float k=dot(q,q);c+=alb*uLc*uLp[i].w*max(dot(N,q)*inversesqrt(k)*.75+.25,0.)/(.35+k);}\n#endif\n#ifndef VM\nfloat di=length(uEye-vW);float f=1.-exp(-pow(di*uFog,1.35));c=mix(c,mix(uFogC,uFogS,pow(max(dot(-V,L),0.),5.)),f);\n#endif\n' +
    'gl_FragColor=vec4(tone(c),\n#ifdef ALPHA\nclamp(al,0.,1.)\n#else\n1.\n#endif\n);}\n#endif\n#endif\n';

  // ── Ciel : cuit une fois (dégradé, soleil, nuages éclairés), puis échantillonné par direction ──
  const VQ = 'attribute vec3 aP;varying vec2 v;void main(){v=aP.xy;gl_Position=vec4(aP.xy,.99999,1.);}';
  const NOISE = 'float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}' +
    'float vn(vec2 p,vec2 e){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);i=mod(i,e);vec2 j=mod(i+1.,e);return mix(mix(h1(i),h1(vec2(j.x,i.y)),f.x),mix(h1(vec2(i.x,j.y)),h1(j),f.x),f.y);}' +
    'float fb(vec2 p,vec2 e){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p,e);p=p*2.+17.;e*=2.;a*=.5;}return s;}';
  const AZ = '1.5', E0 = '-.12', E1 = '.95';   // fenêtre cuite : ±86° en azimut, -7° à 54° en hauteur
  const FSKY = HP + NOISE + TONE + 'varying vec2 v;uniform vec3 uSun,uZen,uMid,uFogC,uFogS,uSunC,uCl;uniform vec4 uK;' +
    'float dn(vec2 p){return fb(p,vec2(4096.))*.75+fb(p*3.7+9.,vec2(4096.))*.25;}' +
    'void main(){float az=v.x*' + AZ + ',el=mix(' + E0 + ',' + E1 + ',v.y*.5+.5);vec3 d=vec3(sin(az)*cos(el),sin(el),-cos(az)*cos(el));float y=max(d.y,0.),sd=max(dot(d,uSun),0.);' +
    'vec3 hz=mix(uFogC,uFogS,pow(sd,5.));vec3 c=mix(hz,uMid,smoothstep(0.,.22,y));c=mix(c,uZen,smoothstep(.12,.75,y));c+=uSunC*(pow(sd,900.)*6.+pow(sd,60.)*.16+pow(sd,8.)*.07);' +
    'if(d.y>.005){vec2 p=d.xz/(d.y+.16)*uK.x+uK.yz+400.;float w=dn(p+vec2(fb(p*.5,vec2(4096.)),0.)*.9);float a=smoothstep(uK.w,uK.w+.2,w),l=dn(p+normalize(uSun.xz+vec2(.001))*.16+vec2(fb(p*.5,vec2(4096.)),0.)*.9);' +
    'float li=clamp(.62+(w-l)*3.2,.2,1.25);vec3 cc=mix(uCl*.62+uMid*.22,uCl*1.12,li)+uSunC*pow(sd,10.)*.35*(1.-a*.6);cc=mix(hz,cc,smoothstep(0.,.16,d.y));c=mix(c,cc,a*smoothstep(.01,.12,d.y)*.94);}gl_FragColor=vec4(tone(c),1.);}';
  const FBG = HP + 'varying vec2 v;uniform sampler2D uTex;uniform vec3 uF,uR,uU;uniform vec2 uTh;void main(){vec3 d=normalize(uF+uR*v.x*uTh.x+uU*v.y*uTh.y);vec2 q=vec2(atan(d.x,-d.z)/' + AZ + '*.5+.5,(asin(d.y)-(' + E0 + '))/(' + E1 + '-(' + E0 + ')));' +
    'vec3 c=texture2D(uTex,clamp(q,.001,.999)).rgb;gl_FragColor=vec4(c+(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5)-.5)/255.,1.);}';

  // ── Points et rubans ──
  const VP = 'attribute vec3 aP;attribute float aS;attribute vec4 aC;uniform mat4 uVP;uniform float uT,uZ;uniform vec3 uVel,uO;uniform vec4 uBx;varying vec4 vC;void main(){vec3 p=aP;vC=aC;if(uBx.w>0.){p=mod(p+uVel*uT+vec3(sin(uT*.7+aP.y*9.),0.,cos(uT*.6+aP.x*9.))*.12*uBx.w,uBx.xyz)-uBx.xyz*.5+uO;}gl_Position=uVP*vec4(p,1.);gl_PointSize=clamp(aS*uZ/gl_Position.w,1.,220.);}';
  const FP = HP + 'varying vec4 vC;\n#ifdef PT\nvoid main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vC.rgb,vC.a*smoothstep(1.,.15,r));}\n#else\nvoid main(){gl_FragColor=vC;}\n#endif\n';

  // ── Matières : relief H et couleur C sur une tuile répétable (fibres dans le sens de v) ──
  const VO = 'vec2 vo(vec2 p,float e){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(float(x),float(y)),c=mod(i+g,e),o=g+vec2(h1(c),h1(c+71.))*.86+.07-f;float d=dot(o,o);if(d<a){b=a;a=d;}else if(d<b)b=d;}return sqrt(vec2(a,b));}';
  const FIB = 'float gr(vec2 u){float d=fb(u*vec2(4.,2.),vec2(4.,2.));return vn(vec2(u.x*22.+d*9.,u.y*2.),vec2(22.,2.))*.55+vn(vec2(u.x*96.+d*20.,u.y*5.),vec2(96.,5.))*.3+vn(u*vec2(256.,24.),vec2(256.,24.))*.15;}';
  const MATS = {
    wood: [1.6, FIB + 'float H(vec2 u){return gr(u);}vec4 C(vec2 u,float h){float k=fb(u*vec2(6.,2.)+3.,vec2(6.,2.));return vec4(mix(vec3(.47,.35,.24),vec3(.8,.66,.48),smoothstep(.2,.8,h))*(.82+.36*k),h);}'],
    planks: [2.2, FIB + 'float H(vec2 u){float p=u.x*5.,i=floor(p),f=fract(p),g=smoothstep(0.,.05,f)*smoothstep(1.,.95,f);return (gr(vec2(u.x,fract(u.y+h1(vec2(i,3.)))))*.45+.5)*g;}vec4 C(vec2 u,float h){float i=floor(u.x*5.);return vec4(mix(vec3(.2,.14,.1),vec3(.74,.6,.44),smoothstep(.1,.85,h))*(.75+.45*h1(vec2(i,9.))),h);}'],
    bark: [3., 'float H(vec2 u){float d=fb(u*vec2(5.,3.),vec2(5.,3.));return smoothstep(.15,.8,vn(vec2(u.x*14.+d*6.,u.y*4.),vec2(14.,4.)))*.7+fb(u*vec2(24.,12.),vec2(24.,12.))*.3;}vec4 C(vec2 u,float h){return vec4(mix(vec3(.2,.15,.11),vec3(.56,.46,.37),h),h*.5);}'],
    grass: [1.5, 'float ly(vec2 u,float a,float b,float s){return vn(vec2(u.x*a+u.y*a*s,u.y*b),vec2(a,b));}float H(vec2 u){float a=ly(u,72.,14.,0.),b=ly(u,60.,12.,1.),c=ly(u,66.,12.,-1.),d=ly(u.yx,58.,12.,1.);return max(a,max(b,max(c,d))*.92)*.55+fb(u*18.,vec2(18.))*.45;}' +
      'vec4 C(vec2 u,float h){float k=fb(u*6.+2.,vec2(6.)),y=vn(u*120.,vec2(120.));return vec4(mix(vec3(.19,.26,.11),mix(vec3(.39,.49,.2),vec3(.56,.55,.31),k*k*1.4),smoothstep(.3,.85,h))*(.84+.32*y),h);}'],
    dirt: [2., VO + 'float H(vec2 u){vec2 a=vo(u*13.,13.),b=vo(u*31.+5.,31.);float s=step(.55,h1(floor(u*13.)));return fb(u*8.,vec2(8.))*.55+smoothstep(.42,.1,a.x)*.16*s+smoothstep(.45,.1,b.x)*.1;}vec4 C(vec2 u,float h){float k=fb(u*5.+7.,vec2(5.));return vec4(mix(vec3(.36,.28,.2),vec3(.72,.62,.49),smoothstep(.2,.8,h*.7+k*.4)),h);}'],
    stone: [2.6, 'vec4 bk(vec2 u){vec2 p=u*vec2(4.,8.);float r=floor(p.y);p.x+=h1(vec2(r,4.))*.8+.5*mod(r,2.);vec2 i=vec2(mod(floor(p.x),4.),r),f=fract(p);vec2 w=vec2(fb(u*16.,vec2(16.)),fb(u*16.+5.,vec2(16.)))*.12-.06;f+=w;vec2 e=min(f,1.-f)*vec2(2.,1.);return vec4(i,min(e.x,e.y),h1(i+2.));}' +
      'float H(vec2 u){vec4 b=bk(u);return smoothstep(.02,.16,b.z)*(.55+.2*b.w)+fb(u*24.,vec2(24.))*.3;}vec4 C(vec2 u,float h){vec4 b=bk(u);float k=fb(u*5.,vec2(5.));vec3 c=mix(vec3(.58,.54,.48),vec3(.74,.68,.58),b.w)*(.65+.55*fb(u*20.,vec2(20.)));c=mix(vec3(.4,.36,.3),c,smoothstep(.02,.12,b.z));return vec4(mix(c,c*vec3(.72,.78,.55),smoothstep(.5,.75,k)*.6),h*.5);}'],
    marble: [1.2, 'float H(vec2 u){return fb(u*9.,vec2(9.))*.55+fb(u*44.,vec2(44.))*.45;}vec4 C(vec2 u,float h){float d=fb(u*5.,vec2(5.)),v=abs(vn(u*3.+d*3.,vec2(3.))-.5),w=abs(vn(u*7.+d*4.+2.,vec2(7.))-.5);vec3 c=mix(vec3(.9,.87,.8),vec3(.62,.59,.55),smoothstep(.07,0.,v)*.55+smoothstep(.04,0.,w)*.3);return vec4(c*(.74+.34*smoothstep(.2,.6,h))*mix(vec3(1.),vec3(.92,.86,.72),smoothstep(.45,.75,d)),.3+h*.5);}'],
    rock: [3.4, 'float H(vec2 u){float s=0.,a=.5;vec2 p=u*5.;vec2 e=vec2(5.);for(int i=0;i<6;i++){s+=a*(1.-abs(vn(p,e)*2.-1.));p*=2.;e*=2.;a*=.5;}return s;}vec4 C(vec2 u,float h){float k=fb(u*4.+3.,vec2(4.));return vec4(mix(vec3(.34,.33,.32),vec3(.72,.7,.67),smoothstep(.35,.95,h))*(.8+.4*k),h*.5);}'],
    straw: [2.4, 'float ly(vec2 u,float a,float b,float s){return vn(vec2(u.x*a+u.y*a*s,u.y*b),vec2(a,b));}float H(vec2 u){float a=ly(u,90.,7.,0.),b=ly(u,70.,6.,1.),c=ly(u,76.,6.,-1.),d=ly(u.yx,80.,6.,0.)*.8;return max(max(a,b),max(c,d));}vec4 C(vec2 u,float h){float k=fb(u*7.,vec2(7.));return vec4(mix(vec3(.45,.32,.14),vec3(.93,.79,.47),smoothstep(.45,.98,h))*(.8+.4*k),h*.6);}'],
    roof: [3., FIB + 'float H(vec2 u){vec2 p=u*vec2(9.,8.);float r=floor(p.y);p.x+=.5*mod(r,2.);vec2 f=fract(p),i=vec2(mod(floor(p.x),9.),r);float g=smoothstep(0.,.06,f.x)*smoothstep(1.,.94,f.x);return (1.-f.y)*.7*g+gr(u)*.2+h1(i)*.1;}' +
      'vec4 C(vec2 u,float h){vec2 p=u*vec2(9.,8.);float r=floor(p.y);p.x+=.5*mod(r,2.);vec2 i=vec2(mod(floor(p.x),9.),r);return vec4(mix(vec3(.26,.2,.16),vec3(.72,.6,.48),smoothstep(0.,.8,h))*(.7+.5*h1(i+5.)),h*.5);}'],
    snow: [1., 'float H(vec2 u){return fb(u*5.,vec2(5.))*.8+fb(u*40.,vec2(40.))*.2;}vec4 C(vec2 u,float h){float g=h1(floor(u*512.));return vec4(mix(vec3(.84,.89,.96),vec3(.97,.98,1.),smoothstep(.3,.7,h))*(.97+.05*g),.4+.6*step(.985,g));}'],
    cloth: [1.4, 'float H(vec2 u){vec2 p=u*64.;float a=abs(sin(p.x*3.14159)),b=abs(sin(p.y*3.14159)),c=mod(floor(p.x)+floor(p.y),2.);return mix(a,b,c)*.7+fb(u*8.,vec2(8.))*.3;}vec4 C(vec2 u,float h){return vec4(vec3(.72+.28*h)*(.86+.2*fb(u*6.,vec2(6.))),h*.4);}'],
    metal: [.5, 'float H(vec2 u){return vn(u*vec2(220.,6.),vec2(220.,6.))*.6+fb(u*9.,vec2(9.))*.4;}vec4 C(vec2 u,float h){return vec4(vec3(.82+.18*h),.55+.5*h);}'],
    coil: [2.6, 'float H(vec2 u){float s=fract(u.y*10.),t=vn(vec2(u.x*150.+u.y*300.,u.y*20.),vec2(150.,20.));return sqrt(max(0.,1.-pow(abs(s*2.-1.),2.)))*.7+t*.3;}vec4 C(vec2 u,float h){float k=step(.9,fract(u.x*24.+floor(u.y*10.)*.37));return vec4(mix(mix(vec3(.4,.28,.12),vec3(.9,.75,.44),smoothstep(.2,.95,h)),vec3(.42,.3,.16),k*.6),h*.5);}'],
  };
  const FBK = (m) => HP + NOISE + MATS[m][1] + 'varying vec2 v;uniform float uMd;void main(){vec2 u=v*.5+.5;float h=H(u);if(uMd<.5){gl_FragColor=C(u,clamp(h,0.,1.));return;}float e=1./512.;vec2 d=vec2(H(u-vec2(e,0.))-H(u+vec2(e,0.)),H(u-vec2(0.,e))-H(u+vec2(0.,e)))*' + MATS[m][0].toFixed(2) + ';gl_FragColor=vec4(normalize(vec3(d,1.))*.5+.5,clamp(.45+.65*h,0.,1.));}';

  // ── Matrices (colonnes) ──
  const ID = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const mul = (a, b) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
  const tr = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1], sc = (s) => [s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, 0, 0, 0, 1];
  const rx = (a) => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; };
  const ry = (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; };
  const rz = (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; };
  const chain = (...m) => m.reduce(mul), ap = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
  const persp = (th, asp, n, f) => [1 / (th * asp), 0, 0, 0, 0, 1 / th, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0];
  const ortho = (x, y, z) => [1 / x, 0, 0, 0, 0, 1 / y, 0, 0, 0, 0, -1 / z, 0, 0, 0, 0, 1];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const view = (e, F, R, U) => [R[0], U[0], -F[0], 0, R[1], U[1], -F[1], 0, R[2], U[2], -F[2], 0, -dot(R, e), -dot(U, e), dot(F, e), 1];
  const axes = (F) => { const f = norm(F), R = norm(cross(f, Math.abs(f[1]) > .99 ? [0, 0, 1] : [0, 1, 0])); return { F: f, R, U: cross(R, f) }; };

  // ── Maillages : sommets transformés par b.T, découpés à 65 000 sommets ──
  const B = () => ({ v: [], i: [], n: 0, parts: [], T: null });
  function room(b, n) { if (b.n + n > 65000) { b.parts.push({ v: new Float32Array(b.v), i: new Uint16Array(b.i) }); b.v = []; b.i = []; b.n = 0; } return b.n; }
  function vert(b, p, n, u, c, a = 0) {
    const T = b.T; if (T) { p = ap(T, p); n = norm([T[0] * n[0] + T[4] * n[1] + T[8] * n[2], T[1] * n[0] + T[5] * n[1] + T[9] * n[2], T[2] * n[0] + T[6] * n[1] + T[10] * n[2]]); }
    b.v.push(p[0], p[1], p[2], n[0], n[1], n[2], u[0], u[1], c[0], c[1], c[2], a); b.n++;
  }
  const fin = (b) => { if (b.n) { b.parts.push({ v: new Float32Array(b.v), i: new Uint16Array(b.i) }); b.v = []; b.i = []; b.n = 0; } return b.parts; };
  /** Quadrilatère ; c = une couleur ou quatre ; a = un poids ou quatre. */
  function face(b, n, ps, us, c, a = 0) { const k = room(b, 4); ps.forEach((p, i) => vert(b, p, n, us[i], typeof c[0] === 'number' ? c : c[i], Array.isArray(a) ? a[i] : a)); b.i.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  /** Surface lissée nu × nv : f(i, j) → point ; normales par différences, o = { wrap, c, uv, a, sg }. */
  function surf(b, nu, nv, f, o = {}) {
    const g = [], w = o.wrap, sg = o.sg || 1, W = nu + 1, k = room(b, W * (nv + 1));
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) g.push(f(w && i === nu ? 0 : i, j));
    const at = (i, j) => g[j * W + i];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const l = w ? at((i + nu - 1) % nu, j) : at(Math.max(0, i - 1), j), r = w ? at((i + 1) % nu, j) : at(Math.min(nu, i + 1), j), d = at(i, Math.max(0, j - 1)), u = at(i, Math.min(nv, j + 1));
      let n = cross([r[0] - l[0], r[1] - l[1], r[2] - l[2]], [u[0] - d[0], u[1] - d[1], u[2] - d[2]]);
      if (n[0] * n[0] + n[1] * n[1] + n[2] * n[2] < 1e-22 && w) {   // pôle d'un solide : la normale est l'axe, vu depuis l'anneau voisin
        const q = j ? j - 1 : 1, k3 = Math.floor(nu / 3), a = at(0, q), b1 = at(k3, q), c = at(2 * k3, q); n = cross([b1[0] - a[0], b1[1] - a[1], b1[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]); const s = (at(i, j)[0] - a[0]) * n[0] + (at(i, j)[1] - a[1]) * n[1] + (at(i, j)[2] - a[2]) * n[2];
        const m = [0, 1, 2].map((e) => a[e] + b1[e] + c[e] - 3 * at(0, j ? Math.max(0, j - 2) : Math.min(nv, 2))[e]), k4 = Math.abs(s) > 1e-12 ? s : m[0] * n[0] + m[1] * n[1] + m[2] * n[2]; if (k4 * sg < 0) n = n.map((e) => -e);
      }
      n = norm([n[0] * sg, n[1] * sg, n[2] * sg]);
      const p = at(i, j); vert(b, p, o.n ? o.n(i, j, n) : n, o.uv ? o.uv(i, j, p) : [i / nu, j / nv], typeof o.c === 'function' ? o.c(i, j, p, n) : o.c || [1, 1, 1], o.a ? o.a(i, j, p) : 0);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = k + j * W + i; b.i.push(a, a + 1, a + W + 1, a, a + W + 1, a + W); }
  }
  /** Tube le long de pts (rayon fixe ou fonction de j/n). */
  function tube(b, pts, r, seg, c, uv = [1, 1], a) {
    const n = pts.length - 1, fr = []; let X = null;
    for (let j = 0; j <= n; j++) { const t = norm([0, 1, 2].map((q) => pts[Math.min(n, j + 1)][q] - pts[Math.max(0, j - 1)][q])); X = X ? norm(cross(cross(t, X), t)) : norm(cross(t, Math.abs(t[1]) > .9 ? [1, 0, 0] : [0, 1, 0])); fr.push([X, cross(t, X)]); }
    let len = 0; const ls = pts.map((p, j) => (j ? len += Math.hypot(p[0] - pts[j - 1][0], p[1] - pts[j - 1][1], p[2] - pts[j - 1][2]) : 0));
    surf(b, seg, n, (i, j) => { const t = i / seg * 6.28319, q = typeof r === 'function' ? r(j / n) : r, [x, y] = fr[j], s = Math.sin(t) * q, k = Math.cos(t) * q; return [0, 1, 2].map((m) => pts[j][m] + x[m] * k + y[m] * s); }, { wrap: true, c, uv: (i, j) => [i / seg * uv[0], ls[j] * uv[1]], a });
  }
  /** Solide de révolution autour de y : prof = [[rayon, y], …]. */
  function lathe(b, prof, seg, c, uv = [1, 1]) { surf(b, seg, prof.length - 1, (i, j) => { const t = i / seg * 6.28319; return [Math.cos(t) * prof[j][0], prof[j][1], Math.sin(t) * prof[j][0]]; }, { wrap: true, sg: -1, c, uv: (i, j) => [i / seg * uv[0], prof[j][1] * uv[1]] }); }
  /** Boîte chanfreinée centrée en (x, y, z) ; e = chanfrein, g = axe des fibres, s = [tuiles/m en travers, tuiles/m le long]. */
  function box(b, x, y, z, hx, hy, hz, o = {}) {
    const h = [hx, hy, hz], e = Math.min(o.e === undefined ? .008 : o.e, hx * .9, hy * .9, hz * .9), c = o.c || [1, 1, 1], g = o.g === undefined ? (hx >= hy && hx >= hz ? 0 : hy >= hz ? 1 : 2) : o.g, s = o.s || [2, .6], C = [x, y, z], rnd = Math.abs(Math.sin(x * 12.9 + y * 78.2 + z * 37.7) * 437.5) % 1;
    const uv = (q, ax) => { const u = ax === g ? (g + 1) % 3 : [0, 1, 2].find((k) => k !== ax && k !== g), v = ax === g ? (g + 2) % 3 : g; return [q[u] * s[0] + rnd, q[v] * (ax === g ? s[0] : s[1]) + rnd * 7]; };
    const put = (n, qs, ax) => face(b, n, qs.map((q) => [C[0] + q[0], C[1] + q[1], C[2] + q[2]]), qs.map((q) => uv(q, ax)), c);
    for (let a = 0; a < 3; a++) for (const sg of [-1, 1]) {
      const u = (a + 1) % 3, v = (a + 2) % 3, n = [0, 0, 0]; n[a] = sg;
      put(n, [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const q = [0, 0, 0]; q[a] = sg * h[a]; q[u] = i * (h[u] - e); q[v] = j * (h[v] - e); return q; }), a);
      if (e) for (const s2 of [-1, 1]) {   // arête entre les faces a et u
        const m = [0, 0, 0]; m[a] = sg * .7071; m[u] = s2 * .7071;
        put(m, [[0, -1], [1, -1], [1, 1], [0, 1]].map(([i, j]) => { const q = [0, 0, 0]; q[a] = sg * (h[a] - (i ? e : 0)); q[u] = s2 * (h[u] - (i ? 0 : e)); q[v] = j * (h[v] - e); return q; }), a);
      }
    }
  }

  M.render = {
    kit: { B, fin, face, surf, tube, lathe, box, vert, mul, chain, tr, sc, rx, ry, rz, ap, ID, dot, cross, norm, axes },
    create(cv) {
      const gl = cv.getContext('webgl', { antialias: true, alpha: false, powerPreference: 'high-performance' }); if (!gl) return null;
      const small = matchMedia('(pointer: coarse)').matches, TS = small ? 256 : 512, SHZ = small ? 1536 : 2048;
      let lost = false, ext = {}, prg = {}, tex = {}, fbo = {}, env = null, scale = 1, stamp = 0, quad = null, shadowDirty = true; const all = [], frameU = {};
      function up(m) {
        m.b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, m.b); gl.bufferData(gl.ARRAY_BUFFER, m.v, m.dyn ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
        if (m.i) { m.e = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.i, gl.STATIC_DRAW); }
      }
      const reg = (m) => { all.push(m); up(m); return m; };
      function drop(m) { const k = all.indexOf(m); if (k >= 0) all.splice(k, 1); gl.deleteBuffer(m.b); if (m.e) gl.deleteBuffer(m.e); }
      function program(vs, fs, at) {
        const p = gl.createProgram();
        for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
        at.forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p);
        if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
        const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; i < n; i++) { const k = gl.getActiveUniform(p, i).name; u[k] = gl.getUniformLocation(p, k); }
        return { p, u, st: -1 };
      }
      const defs = (s, l) => { const d = l.map((x) => `#define ${x}\n`).join(''); return s.startsWith('#extension') ? s.replace('\n', '\n' + d) : d + s; };
      const lit = (fl) => prg[fl] || (prg[fl] = program(defs(VS, fl.split(',')), defs(FS, fl.split(',')), ['aP', 'aN', 'aU', 'aC', 'aI', 'aJ']));
      const flat = (pt) => prg['f' + pt] || (prg['f' + pt] = program(VP, pt ? defs(FP, ['PT']) : FP, ['aP', 'aS', 'aC']));
      function bind(unit, t) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); }
      function target(w, h, depth, mip) {
        const t = gl.createTexture(); bind(0, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        const f = depth ? gl.NEAREST : gl.LINEAR; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : f);
        const w0 = mip ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w0); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w0);
        const b = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, b); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
        if (depth) { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, r); }
        return { t, b, w, h };
      }
      function fill(p) { gl.bindBuffer(gl.ARRAY_BUFFER, quad); for (let a = 1; a < 6; a++) gl.disableVertexAttribArray(a); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
      const aniso = () => { if (ext.an) gl.texParameterf(gl.TEXTURE_2D, ext.an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(small ? 4 : 8, gl.getParameter(ext.an.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); };
      /** Cuit une matière : couleur + brillance, puis normale + creux. */
      function bake(m) {
        if (tex[m]) return; const p = program(VQ, FBK(m), ['aP']), o = [];
        gl.useProgram(p.p); gl.disable(gl.DEPTH_TEST); gl.viewport(0, 0, TS, TS);
        for (const k of [0, 1]) { const t = target(TS, TS, false, true); gl.uniform1f(p.u.uMd, k); fill(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); bind(0, t.t); gl.generateMipmap(gl.TEXTURE_2D); aniso(); gl.deleteFramebuffer(t.b); o.push(t.t); }
        gl.enable(gl.DEPTH_TEST); gl.deleteProgram(p.p); tex[m] = o;
      }
      /** Texture dessinée (face de cible, feuillage, panneaux) : canvas 2D → mipmaps ; les pixels transparents gardent une teinte pour éviter les liserés. */
      function paint(k, d) {
        if (tex[k]) return; const c = document.createElement('canvas'); c.width = d.w; c.height = d.h; const g = c.getContext('2d', { willReadFrequently: true }); d.draw(g, d.w, d.h);
        const px = g.getImageData(0, 0, d.w, d.h); if (d.edge) for (let i = 0; i < px.data.length; i += 4) if (px.data[i + 3] < 8) { px.data[i] = d.edge[0]; px.data[i + 1] = d.edge[1]; px.data[i + 2] = d.edge[2]; }
        const t = gl.createTexture(); bind(0, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, d.w, d.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(px.data.buffer)); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); aniso();
        tex[k] = [t, tex.flat];
      }
      function init() {
        ext = { an: gl.getExtension('EXT_texture_filter_anisotropic') || gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic'), in: gl.getExtension('ANGLE_instanced_arrays'), dv: gl.getExtension('OES_standard_derivatives'), aa: gl.getParameter(gl.SAMPLES) > 1 };
        prg = {}; tex = {}; fbo = {}; shadowDirty = true;
        quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), gl.STATIC_DRAW);
        tex.flat = gl.createTexture(); bind(0, tex.flat); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([128, 128, 255, 255]));
        fbo.s = target(SHZ, SHZ, true); fbo.d = target(1024, 1024, true); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
      }
      function skyBake() {
        const W = small ? 1024 : 2048, p = program(VQ, FSKY, ['aP']), l = env.light, t = target(W, W / 2, false, false);
        gl.useProgram(p.p); gl.disable(gl.DEPTH_TEST); gl.viewport(0, 0, W, W / 2);
        gl.uniform3fv(p.u.uSun, l.dir); gl.uniform3fv(p.u.uZen, l.zenith); gl.uniform3fv(p.u.uMid, l.mid); gl.uniform3fv(p.u.uFogC, l.fogC); gl.uniform3fv(p.u.uFogS, l.fogS); gl.uniform3fv(p.u.uSunC, l.sun); gl.uniform3fv(p.u.uCl, l.cloud); gl.uniform4fv(p.u.uK, l.clouds);
        fill(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(t.b); gl.enable(gl.DEPTH_TEST); gl.deleteProgram(p.p); tex.sky = [t.t];
      }
      /** Matrice d'ombre : boîte orientée vers le soleil, centrée sur c, demi-tailles r et profondeur d. */
      const sunBox = (c, r, r2, d) => { const L = env.light.dir, a = axes([-L[0], -L[1], -L[2]]); return mul(ortho(r, r2, d), view(c, a.F, a.R, a.U)); };
      function textures() { for (const b of env.batches.concat(env.dyn || [])) { for (const k of [b.tex, b.tex2]) if (k) { if (MATS[k]) bake(k); else paint(k, env.art[k]); } } }
      function drawBatch(b, flags, depth) {
        const fl = flags.concat(b.inst ? 'INST' : [], b.alpha ? 'ALPHA' : [], b.sway ? 'SWAY' : [], b.ground && !depth ? 'GROUND' : [], b.two && !depth ? 'TWO' : [], b.water && !depth ? 'WATER' : [], b.lava && !depth ? 'LAVA' : [], env.lights && !depth && flags[0] !== 'VM' && !b.far ? 'LAMP' : []).join(','), p = lit(fl || 'STD'), u = p.u;
        if (b.inst && !ext.in) return;
        gl.useProgram(p.p); if (p.st !== stamp) { p.st = stamp; for (const k in frameU) if (u[k]) { const v = frameU[k]; if (typeof v === 'number') gl.uniform1f(u[k], v); else if (v.length === 16) gl.uniformMatrix4fv(u[k], false, v); else gl[`uniform${v.length}fv`](u[k], v); } for (const [k, n] of [['uTex', 0], ['uNrm', 1], ['uTxB', 2], ['uNmB', 3], ['uSh', 4], ['uSh2', 5]]) if (u[k]) gl.uniform1i(u[k], n); }
        if (u.uM) gl.uniformMatrix4fv(u.uM, false, b.M || ID);
        if (u.uMat) gl.uniform4f(u.uMat, b.rough === undefined ? .85 : b.rough, b.metal || 0, b.nrm === undefined ? 1 : b.nrm, b.snow === undefined ? (flags[0] === 'VM' ? 0 : env.snow || 0) : b.snow);
        if (u['uLp[0]'] && p.ls !== env) { p.ls = env; gl.uniform4fv(u['uLp[0]'], env.lights); gl.uniform3fv(u.uLc, env.lightC); }
        if (u.uTint) gl.uniform3fv(u.uTint, b.tint || [1, 1, 1]);
        const t = tex[b.tex]; if (u.uTex) bind(0, t[0]); if (u.uNrm) bind(1, t[1]); if (u.uTxB) { if (b.water) bind(2, fbo.r2.t); else { bind(2, tex[b.tex2][0]); bind(3, tex[b.tex2][1]); } }
        for (const m of b.mesh) {
          gl.bindBuffer(gl.ARRAY_BUFFER, m.b); const A = [[3, 0], [3, 12], [2, 24], [4, 32]]; for (let a = 0; a < 4; a++) { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, A[a][0], gl.FLOAT, false, STRIDE * 4, A[a][1]); }
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.e);
          if (b.inst) {
            const n = depth && b.shadowN !== undefined ? b.shadowN : Math.floor(b.inst.n * (b.lod ? lod : 1)); gl.bindBuffer(gl.ARRAY_BUFFER, b.inst.b);
            for (let a = 4; a < 6; a++) { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 4, gl.FLOAT, false, 32, (a - 4) * 16); ext.in.vertexAttribDivisorANGLE(a, 1); }
            ext.in.drawElementsInstancedANGLE(gl.TRIANGLES, m.i.length, gl.UNSIGNED_SHORT, 0, n);
            for (let a = 4; a < 6; a++) { ext.in.vertexAttribDivisorANGLE(a, 0); gl.disableVertexAttribArray(a); }
          } else { gl.disableVertexAttribArray(4); gl.disableVertexAttribArray(5); gl.drawElements(gl.TRIANGLES, b.count || m.i.length, gl.UNSIGNED_SHORT, 0); }
        }
      }
      let lod = small ? .5 : 1, mirrorDirty = true;
      const RX = 1.9, RY = .9;   // reflet : fenêtre fixe sous l'horizon (l'œil du tireur ne bouge pas)
      /** Fond du ciel pour une caméra (axes et demi-champs). */
      function backdrop(F, R, U, x, y) { gl.depthFunc(gl.LEQUAL); gl.depthMask(false); const p = prg.bg || (prg.bg = program(VQ, FBG, ['aP'])); gl.useProgram(p.p); gl.uniform1i(p.u.uTex, 0); bind(0, tex.sky[0]); gl.uniform3fv(p.u.uF, F); gl.uniform3fv(p.u.uR, R); gl.uniform3fv(p.u.uU, U); gl.uniform2f(p.u.uTh, x, y); fill(); gl.depthMask(true); gl.depthFunc(gl.LESS); }
      /** Reflet dans l'eau : décor cuit une fois (r1), puis chaque image le décor et la cible par-dessus (r2). */
      function mirror(S) {
        const y = env.mirror, w = small ? 512 : 1024; if (!fbo.r1) for (const k of ['r1', 'r2']) { fbo[k] = target(w, w / 2, true); bind(0, fbo[k].t); for (const q of [gl.TEXTURE_MAG_FILTER, gl.TEXTURE_MIN_FILTER]) gl.texParameteri(gl.TEXTURE_2D, q, gl.LINEAR); mirrorDirty = true; }
        const V = mul([1, 0, 0, 0, 0, 2, 0, 0, 0, 0, 1, 0, 0, 1, 0, 1], mul(persp(RY, RX / RY, .12, 1100), view(S.eye, [0, 0, -1], [1, 0, 0], [0, 1, 0]))); frameU.uRV = V; frameU.uCy = y - .02; frameU.uEye = S.eye;
        const pass = (f, list, bg) => { gl.bindFramebuffer(gl.FRAMEBUFFER, f.b); gl.viewport(0, 0, f.w, f.h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); bg(); stamp++; frameU.uVP = mul(V, [1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 2 * y, 0, 1]); for (const b of list) drawBatch(b, ['CLIP']); };
        if (mirrorDirty) { pass(fbo.r1, env.batches.filter((b) => !b.water && !b.lod), () => backdrop([0, RY / 2, -1], [1, 0, 0], [0, -1, 0], RX, RY / 2)); mirrorDirty = false; }
        pass(fbo.r2, S.items, () => { const p = prg.cp || (prg.cp = program(VQ, HP + 'varying vec2 v;uniform sampler2D uTex;void main(){gl_FragColor=texture2D(uTex,v*.5+.5);}', ['aP'])); gl.useProgram(p.p); gl.uniform1i(p.u.uTex, 0); bind(0, fbo.r1.t); gl.disable(gl.DEPTH_TEST); fill(); gl.enable(gl.DEPTH_TEST); });
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      }
      function shadowPass(f, vp, list) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, f.b); gl.viewport(0, 0, f.w, f.h); gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        stamp++; frameU.uVP = vp; for (const b of list) drawBatch(b, ['DEPTH'], true); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      }
      function points(list) {
        for (const q of list) {
          if (!q.n) continue; const p = flat(q.line ? 0 : 1); gl.useProgram(p.p); gl.uniformMatrix4fv(p.u.uVP, false, frameU.uVP); gl.uniform1f(p.u.uT, frameU.uT); gl.uniform1f(p.u.uZ, q.zoom); gl.uniform4fv(p.u.uBx, q.box || [0, 0, 0, 0]); gl.uniform3fv(p.u.uVel, q.vel || [0, 0, 0]); gl.uniform3fv(p.u.uO, q.o || [0, 0, 0]);
          gl.bindBuffer(gl.ARRAY_BUFFER, q.m.b); if (q.m.dyn) gl.bufferData(gl.ARRAY_BUFFER, q.m.v, gl.DYNAMIC_DRAW);
          for (const [a, s, o] of [[0, 3, 0], [1, 1, 12], [2, 4, 16]]) { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, s, gl.FLOAT, false, 32, o); } for (let a = 3; a < 6; a++) gl.disableVertexAttribArray(a);
          gl.blendFunc(gl.SRC_ALPHA, q.add ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(q.line ? gl.TRIANGLE_STRIP : gl.POINTS, 0, q.n);
        }
      }
      init();
      const Rn = {
        get lost() { return lost; },
        mesh: (parts) => parts.map((d) => reg(d)), reg, drop,
        /** Réécrit un maillage dynamique (mêmes indices). */
        rewrite(m, v) { m.v = v; gl.bindBuffer(gl.ARRAY_BUFFER, m.b); gl.bufferData(gl.ARRAY_BUFFER, v, gl.DYNAMIC_DRAW); },
        /** Charge un décor : E = { light, batches, dyn, art, snow, lane, fog }. */
        load(E) {
          if (env) for (const b of env.batches) { b.mesh.forEach(drop); if (b.inst) drop(b.inst); }
          env = E; textures(); skyBake(); shadowDirty = mirrorDirty = true;
        },
        resize() { const d = Math.min(window.devicePixelRatio || 1, 2) * scale; cv.width = Math.max(2, Math.round(cv.clientWidth * d)); cv.height = Math.max(2, Math.round(cv.clientHeight * d)); },
        /** Baisse la résolution puis la densité d'herbe quand l'appareil ne suit pas. */
        lower() { if (scale > .55) { scale = Math.max(.55, scale - .15); Rn.resize(); return true; } if (lod > .3) { lod = .3; return true; } return false; },
        /** S = { t, eye, F, R, U, th (tan demi-champ vertical), items, pts, c (centre de la cible), vm: { th, items }, cam: { x, y, w, h, eye, F, R, U, th } } */
        frame(S) {
          if (lost || !env) return; const l = env.light, asp = cv.width / cv.height;
          if (shadowDirty) { env.SM = sunBox([0, 0, -15], 21, 19, 60); shadowPass(fbo.s, env.SM, env.batches.filter((b) => b.cast)); shadowDirty = false; }
          const SD = sunBox(S.c, 1.9, 1.9, 8); frameU.uT = S.t; frameU.uWd = S.wind || [0, 0]; shadowPass(fbo.d, SD, S.items);
          bind(4, fbo.s.t); bind(5, fbo.d.t);
          Object.assign(frameU, { uSM: env.SM, uSD: SD, uSun: l.dir, uSunC: l.sun, uSky: l.sky, uGnd: l.ground, uFogC: l.fogC, uFogS: l.fogS, uFog: l.fog, uPx: SHZ, uUp: [0, 1, 0], uLane: env.lane || [0, 0, 1], uAc: ext.aa ? .02 : .5 });
          if (env.mirror !== undefined) mirror(S);
          const world = (C, as, full) => {
            stamp++; frameU.uVP = mul(persp(C.th, as, .12, 1100), view(C.eye, C.F, C.R, C.U)); frameU.uEye = C.eye;
            for (const b of env.batches) if (!b.alpha && (full || !b.far)) { if (b.decal) { gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -2); } drawBatch(b, []); if (b.decal) gl.disable(gl.POLYGON_OFFSET_FILL); }
            for (const b of S.items) drawBatch(b, []);
            backdrop(C.F, C.R, C.U, C.th * as, C.th);
            gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); for (const b of env.batches) if (b.alpha && (full || !b.far)) drawBatch(b, []); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
            gl.enable(gl.BLEND); gl.depthMask(false); points(S.pts.map((q) => Object.assign({ zoom: cv.height / C.th * .5 }, q))); gl.depthMask(true); gl.disable(gl.BLEND);
          };
          gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); world(S, asp, true);
          if (S.vm) {   // arc au premier plan : sa propre projection, éclairé dans le repère de la caméra
            gl.clear(gl.DEPTH_BUFFER_BIT); stamp++; const k = (v) => [dot(v, S.R), dot(v, S.U), -dot(v, S.F)];
            Object.assign(frameU, { uVP: persp(S.vm.th, asp, .04, 6), uEye: [0, 0, 0], uSun: k(l.dir), uUp: k([0, 1, 0]), uSunC: l.sun.map((x) => x * (l.vm || 1)) });
            for (const b of S.vm.items) drawBatch(b, ['VM']); Object.assign(frameU, { uSun: l.dir, uUp: [0, 1, 0], uSunC: l.sun });
          }
          if (S.cam) {
            const d = cv.width / cv.clientWidth, c = S.cam, x = Math.round(c.x * d), y = Math.round(cv.height - (c.y + c.h) * d), w = Math.round(c.w * d), h = Math.round(c.h * d);
            gl.enable(gl.SCISSOR_TEST); gl.viewport(x, y, w, h); gl.scissor(x, y, w, h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); world(c, w / h, false); gl.disable(gl.SCISSOR_TEST);
          }
        },
      };
      cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; });
      cv.addEventListener('webglcontextrestored', () => { init(); all.forEach(up); lost = false; if (env) { textures(); skyBake(); mirrorDirty = true; } Rn.resize(); });
      Rn.resize(); return Rn;
    },
  };
})();
