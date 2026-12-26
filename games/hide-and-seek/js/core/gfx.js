// Rendu : renderer Three.js, matière unique du jeu (couleur par sommet + couches de textures procédurales), lumière précalculée, ciel, qualité.
import * as T from '../lib/three.min.js';

/** Couches de matière : [taille du motif en mètres, relief]. Les textures sont calculées par la carte graphique au chargement, aucun fichier image. */
export const LAYERS = { paint: [1.5, .04], plaster: [1.6, .1], parquet: [2.4, 1.1], wood: [1, .8], tile: [1.2, 1.4], brick: [1, 3], concrete: [3, 1.2], asphalt: [2, 1.6], grass: [2, 2.6], dirt: [2.4, 3], fabric: [.12, 1.2], carpet: [.6, 1.6], metal: [1, .3], corrugated: [1, 5], bark: [1.2, 5], leaves: [1, 4], stone: [1.6, .5], paver: [1.2, 2], rock: [3, 5], ceiling: [1.2, .9], stripes: [.6, .3], skin: [.12, .5], denim: [.05, .9], hair: [.12, 2.2], mosaic: [.6, 1.3], cardboard: [1, .4], shingle: [1.2, 3], terrazzo: [1.5, .15], planks: [1, 1.6], facade: [6, 1.4] };
export const LAYER_ID = Object.fromEntries(Object.keys(LAYERS).map((k, i) => [k, i]));
// Rendu des couleurs : courbe AgX un peu plus contrastée et saturée.
T.ShaderChunk.tonemapping_pars_fragment = T.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', 'vec3 CustomToneMapping( vec3 color ) { color=AgXToneMapping(color); color=pow(color,vec3(1.32))*1.12; float l=dot(color,vec3(.2126,.7152,.0722)); return clamp(mix(vec3(l),color,1.22),0.,1.); }');

const TEX_GLSL = /* glsl */`precision highp float; precision highp int; in vec2 vUv; out vec4 o; uniform int L, P; uniform float K, PX;
float hs(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 x, vec2 per){ vec2 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); vec2 a=mod(i,per), b=mod(i+1.,per); return mix(mix(hs(a),hs(vec2(b.x,a.y)),f.x),mix(hs(vec2(a.x,b.y)),hs(b),f.x),f.y); }
float fb(vec2 u, vec2 f){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*vn(u*f,f); f*=2.; a*=.5; } return s/.9375; }
vec3 vo(vec2 u, vec2 n){ vec2 x=u*n,i=floor(x),f=fract(x); float a=9.,b=9.,id=0.; for(int y=-1;y<=1;y++)for(int k=-1;k<=1;k++){ vec2 g=vec2(k,y),c=mod(i+g,n),q=g+vec2(hs(c+1.7),hs(c+9.1))-f; float d=dot(q,q); if(d<a){b=a;a=d;id=hs(c+3.3);}else if(d<b)b=d; } return vec3(sqrt(a),sqrt(b),id); }
/** joints d'un quadrillage : 1 sur le carreau, 0 dans le joint */
float jt(vec2 f, vec2 w){ vec2 e=min(f,1.-f); vec2 s=smoothstep(w*.4,w,e); return s.x*s.y; }
void lay(int l, vec2 u, out float h, out vec3 c, out float r){ h=.5; c=vec3(1.); r=1.; float n;
 if(l==0){ n=fb(u,vec2(70.)); h=n; c=vec3(.985+.015*fb(u,vec2(9.))); r=.85+.1*n; }
 else if(l==1){ n=fb(u,vec2(64.)); h=n*.7+.3*fb(u,vec2(140.)); c=vec3(.988+.012*fb(u,vec2(5.)))*(.985+.015*n); r=.95; }
 else if(l==2){ float R=20.,i=floor(u.y*R),x=u.x*2.+hs(vec2(i,3.))*2.,k=hs(vec2(mod(floor(x),2.),i)); vec2 f=vec2(fract(x),fract(u.y*R)); float g=jt(f,vec2(.004,.045)),w=fb(u+vec2(k*3.,k),vec2(6.,150.)); h=g*(.8+.2*w); c=vec3(1.,.97+.03*k,.93+.07*k)*(.62+.38*k)*(.78+.3*w)*(.45+.55*g); r=.55+.25*(1.-g)+.15*w; }
 else if(l==3){ float d=fb(u,vec2(2.,5.)); n=fb(u+vec2(0.,d*.06),vec2(5.,90.)); float rg=.5+.5*sin((u.y+d*.09)*6.28318*14.); h=n; c=vec3(1.,.985,.96)*(.72+.18*n+.12*rg); r=.75+.2*n; }
 else if(l==4){ vec2 q=u*3.,f=fract(q); float k=hs(mod(floor(q),3.)),g=jt(f,vec2(.022)); h=g; n=fb(u,vec2(9.)); c=mix(vec3(.55),vec3(.9+.08*k)*(.94+.07*n),g); r=mix(.95,.28+.1*n,g); }
 else if(l==5){ float R=14.,i=floor(u.y*R); vec2 q=vec2(u.x*4.+mod(i,2.)*.5,u.y*R),f=fract(q); float k=hs(vec2(mod(floor(q.x),4.),i)),g=jt(f,vec2(.05,.14)); n=fb(u,vec2(40.)); h=g*(.75+.25*n); c=mix(vec3(.86,.84,.8)*(.8+.2*n),vec3(1.,.93+.05*k,.9+.06*k)*(.55+.4*k)*(.75+.35*n),g); r=.95; }
 else if(l==6){ n=fb(u,vec2(5.)); vec3 pv=vo(u,vec2(34.)); float p=smoothstep(.13,.05,pv.x)*step(.72,pv.z)*.7,m=fb(u,vec2(60.)); h=.6+.25*m-.4*p; c=vec3(.72+.26*n)*(.92+.1*m)*(1.-.25*p); r=.85+.12*m; }
 else if(l==7){ vec3 v=vo(u,vec2(70.)); n=fb(u,vec2(6.)); h=1.-v.x; c=vec3(.62+.3*v.z)*(.75+.35*n); r=.95; }
 else if(l==8){ n=fb(u,vec2(7.)); float b=fb(u+.02*vec2(n),vec2(110.,46.)),d=fb(u,vec2(50.,120.)); h=max(b,d); c=mix(vec3(.72,.8,.55),vec3(1.05,1.,.72),n)*(.45+.75*h); r=.95; }
 else if(l==9){ vec3 v=vo(u+.03*vec2(fb(u,vec2(8.)),fb(u+.5,vec2(8.))),vec2(26.)); n=fb(u,vec2(6.)); float m=fb(u,vec2(70.)); h=(v.y-v.x)*.7+.3*m; c=mix(vec3(.72,.62,.5),mix(vec3(1.,.8,.52),vec3(.8,.66,.46),v.z),smoothstep(.05,.35,v.y-v.x)*step(.35,v.z))*(.55+.5*n)*(.8+.3*m); r=.95; }
 else if(l==10){ vec2 q=u*18.,f=fract(q)-.5; float k=mod(floor(q.x)+floor(q.y),2.); h=k>.5?1.-abs(f.x)*1.5:1.-abs(f.y)*1.5; c=vec3(.8+.2*h); r=.95; }
 else if(l==11){ n=fb(u,vec2(60.)); h=vn(u*160.,vec2(160.))*.6+.4*n; c=vec3(.62+.45*h)*(.92+.1*fb(u,vec2(5.))); r=1.; }
 else if(l==12){ n=fb(u,vec2(3.,160.)); h=n; c=vec3(.88+.12*n); r=.8+.3*n; }
 else if(l==13){ h=.5+.5*sin(u.x*6.28318*10.); n=fb(u,vec2(8.)); c=vec3(.72+.28*h)*(.85+.18*n); r=.7+.25*n; }
 else if(l==14){ vec3 v=vo(u+.02*vec2(fb(u,vec2(9.)),0.),vec2(13.,4.)); n=fb(u,vec2(40.,14.)); h=smoothstep(.0,.45,v.y-v.x)*.8+.2*n; c=vec3(1.,.95,.88)*(.35+.6*h)*(.75+.35*n); r=1.; }
 else if(l==15){ vec3 v=vo(u,vec2(15.)),w=vo(u+.37,vec2(23.)); h=max(1.-v.x*1.3,.8-w.x*1.4); c=vec3(.75+.3*v.z,1.,.6+.3*w.z)*(.25+.95*max(h,0.)); r=.85; }
 else if(l==16){ vec2 q=u*2.,f=fract(q); float k=hs(mod(floor(q),2.)+5.),g=jt(f,vec2(.006)); n=fb(u+k,vec2(4.)); float v=pow(1.-abs(2.*fb(u+vec2(n*.35,k),vec2(3.))-1.),14.); h=g; c=vec3(.88+.1*k)*(.9+.1*n)*(1.-.35*v)*(.6+.4*g); r=mix(.9,.16+.1*n,g); }
 else if(l==17){ float i=floor(u.y*10.); vec2 q=vec2(u.x*5.+mod(i,2.)*.5,u.y*10.),f=fract(q); float k=hs(vec2(mod(floor(q.x),5.),i)),g=jt(f,vec2(.04,.08)); n=fb(u,vec2(30.)); h=g*(.8+.2*n); c=vec3(.6+.35*k)*(.75+.3*n)*(.4+.6*g); r=.93; }
 else if(l==18){ n=fb(u+.08*fb(u,vec2(5.)),vec2(5.)); float m=fb(u,vec2(30.)),v=vo(u+.05*n,vec2(6.)).y-vo(u+.05*n,vec2(6.)).x; h=n*.6+.25*m+.15*smoothstep(0.,.12,v); c=vec3(.5+.45*n)*(.75+.3*m)*(.75+.25*smoothstep(0.,.08,v)); r=.95; }
 else if(l==19){ vec2 f=fract(u*2.); float g=jt(f,vec2(.022)),p=step(.72,vn(u*130.,vec2(130.))); h=g*(1.-.4*p); c=vec3(.95)*(.8+.2*g)*(1.-.16*p*g); r=.98; }
 else if(l==20){ float s=smoothstep(.45,.5,abs(fract(u.x*4.)-.5)*2.)-smoothstep(.95,1.,abs(fract(u.x*4.)-.5)*2.)*.4; n=fb(u,vec2(50.)); h=n; c=vec3(.86+.13*s)*(.97+.03*n); r=.92; }
 else if(l==21){ vec3 v=vo(u,vec2(34.)); h=1.-v.x*.6; c=vec3(1.,.985,.975)*(.96+.05*fb(u,vec2(6.))); r=.9+.15*v.x; }
 else if(l==22){ float d=.5+.5*sin((u.x+u.y)*6.28318*14.); n=fb(u,vec2(40.)); h=d; c=vec3(.74+.2*d)*(.88+.2*n); r=.97; }
 else if(l==23){ n=fb(u,vec2(90.,3.)); h=n; c=vec3(.55+.75*n); r=.6+.3*n; }
 else if(l==24){ vec2 q=u*6.,f=fract(q); float k=hs(mod(floor(q),6.)+2.),g=jt(f,vec2(.06)); h=g; c=mix(vec3(.62),vec3(.82+.18*k),g); r=mix(.9,.2,g); }
 else if(l==25){ h=.5+.5*sin(u.y*6.28318*90.); n=fb(u,vec2(12.)); c=vec3(.9+.1*n)*(.97+.03*h); r=.95; }
 else if(l==26){ float i=floor(u.y*6.); vec2 q=vec2(u.x*6.+mod(i,2.)*.5,u.y*6.),f=fract(q); float k=hs(vec2(mod(floor(q.x),6.),i)); n=fb(u,vec2(30.)); h=(1.-f.y)*smoothstep(0.,.05,min(f.x,1.-f.x)); c=vec3(.6+.35*k)*(.75+.3*n)*(.55+.45*smoothstep(0.,.12,1.-f.y))*(.7+.3*smoothstep(0.,.06,min(f.x,1.-f.x))); r=.95; }
 else if(l==27){ vec3 v=vo(u,vec2(44.)); float s=step(.55,v.z)*smoothstep(.32,.26,v.x); n=fb(u,vec2(5.)); c=mix(vec3(.9+.06*n),vec3(.55+.6*fract(v.z*7.),.55+.5*fract(v.z*13.),.5+.5*fract(v.z*19.)),s*.7); r=.35+.1*n; }
 else if(l==29){ vec2 q=u*2.,i=mod(floor(q),2.),f=fract(q); float k=hs(i+3.7),b=smoothstep(.0,.01,min(min(f.x-.27,.73-f.x),min(f.y-.27,.82-f.y))),v=smoothstep(.0,.008,min(min(f.x-.315,.685-f.x),min(f.y-.315,.775-f.y)))*smoothstep(.008,.016,abs(f.x-.5)),s=smoothstep(.0,.01,min(min(f.x-.24,.76-f.x),min(f.y-.22,.27-f.y))); n=fb(u,vec2(26.)); float bl=step(.78-.32*k,f.y)*v; h=.7-.45*b+.3*s; c=vec3(.93+.07*n)*(.94+.06*step(.02,f.y)); c=mix(c,vec3(1.08),max(b*(1.-v),s*.8)); c=mix(c,vec3(.085,.11,.14)*(.8+.6*k+.5*f.y),v); c=mix(c,vec3(.75,.72,.66),bl*.8); r=mix(.95,.14,v*(1.-bl)); }
 else { float f=fract(u.x*8.),g=smoothstep(.0,.05,min(f,1.-f)),k=hs(vec2(floor(u.x*8.),2.)); n=fb(u,vec2(120.,5.)); h=g*(.85+.15*n); c=vec3(.88+.1*k)*(.85+.15*n)*(.5+.5*g); r=.85; }
}
void main(){ float h,r; vec3 c; lay(L,vUv,h,c,r); if(P==0){ o=vec4(clamp(c,0.,1.),1.); return; } float a,b,q; vec3 z; lay(L,vUv+vec2(PX,0.),a,z,q); lay(L,vUv+vec2(0.,PX),b,z,q); vec2 g=clamp(vec2(h-a,h-b)*K,-1.,1.); o=vec4(g*.5+.5,clamp(r,0.,1.),clamp(.55+.45*h,0.,1.)); }`;

/** Uniformes partagés par toutes les matières. */
export const U = { tAlb: { value: null }, tNrm: { value: null }, uSlot: { value: new Float32Array(32) }, uInv: { value: new Float32Array(32).fill(1) }, tLit: { value: null }, tDir: { value: null }, uGrid: { value: new T.Vector4(0, 0, 1, 1) }, uLev: { value: new T.Vector4(-1e3, 1e3, 1e3, 1e3) }, uSkyC: { value: new T.Color(.5, .6, .8) }, uGndC: { value: new T.Color(.2, .18, .15) }, uAmb: { value: new T.Color(.02, .02, .025) }, uLamp: { value: 1 }, uGlow: { value: 1 }, uRefl: { value: 1 }, uSunMask: { value: 0 }, uTime: { value: 0 }, uWind: { value: 0 }, tBody: { value: null }, tBodyN: { value: null }, uOut: { value: 1 }, uDenC: { value: new T.Vector4(0, 0, 0, 0) }, uDenH: { value: new T.Vector4(1, 1, 1, 0) } };

const V_PARS = /* glsl */`attribute vec4 aMat; varying vec4 vMat; varying vec2 vUvm; varying vec3 vWp; uniform float uTime, uWind;`;
const V_MAIN = /* glsl */`{ vec4 q=vec4(transformed,1.);
#ifdef USE_INSTANCING
 q=instanceMatrix*q;
#endif
 vWp=(modelMatrix*q).xyz; vMat=aMat; vUvm=uv; }`;
const F_PARS = /* glsl */`precision highp sampler2DArray; varying vec4 vMat; varying vec2 vUvm; varying vec3 vWp;
uniform sampler2DArray tAlb,tNrm,tLit,tDir; uniform float uSlot[32],uInv[32]; uniform vec4 uGrid,uLev; uniform vec3 uSkyC,uGndC,uAmb; uniform float uLamp,uGlow,uRefl,uSunMask; uniform float uOut; uniform vec4 uDenC,uDenH; vec4 gN; vec4 gL; vec4 gD;
void gridAt(vec3 n){ vec3 p=vWp+n*.24; float l=step(uLev.y,p.y)+step(uLev.z,p.y)+step(uLev.w,p.y); vec3 t=vec3((p.xz-uGrid.xy)*uGrid.zw,l); vec2 io=step(vec2(0.),t.xy)*step(t.xy,vec2(1.)); float ins=io.x*io.y; gL=mix(vec4(0.,0.,0.,uOut),texture(tLit,t),ins); gL.rgb*=gL.rgb*5.; gD=mix(vec4(.5,.5,1.,1.),texture(tDir,t),ins); gD.xy=gD.xy*2.-1.; float base=l<.5?uLev.x:l<1.5?uLev.y:l<2.5?uLev.z:uLev.w; gD.z=mix(gD.z,1.,smoothstep(.0,.9,vWp.y-base)); }`;

/** Ajoute à une matière standard : couches de textures, lumière précalculée par étage et masque du soleil. */
export function patch(mat, o = {}) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + V_PARS).replace('#include <project_vertex>', (o.wind ? `#ifdef USE_INSTANCING\n{ float ph=instanceMatrix[3].x*.7+instanceMatrix[3].z*.9; float w=uWind*position.y*position.y*${o.wind}; transformed.x+=sin(uTime*1.4+ph)*w; transformed.z+=cos(uTime*1.1+ph*1.3)*w; }\n#endif\n` : '') + V_MAIN + '\n#include <project_vertex>');
    let f = s.fragmentShader.replace('#include <common>', '#include <common>\n' + F_PARS);
    if (!o.flat) {
      f = f.replace('#include <color_fragment>', `#include <color_fragment>\n int li=int(vMat.x*255.+.5); vec3 tuv=vec3(vUvm*uInv[li],uSlot[li]); gN=texture(tNrm,tuv); diffuseColor.rgb*=texture(tAlb,tuv).rgb*1.22;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(vMat.y*(.35+.75*gN.z),.06,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vMat.z;')
        .replace('#include <normal_fragment_maps>', `{ vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition); vec2 s0=dFdx(vUvm),s1=dFdy(vUvm); vec3 N=normal,a=cross(q1,N),b=cross(N,q0); vec3 tt=a*s0.x+b*s1.x,bb=a*s0.y+b*s1.y; float d=max(dot(tt,tt),dot(bb,bb)); if(d>0.){ float k=inversesqrt(d); vec2 g=(gN.xy*2.-1.)${o.soft ? '*' + o.soft : ''}; normal=normalize(N+(tt*g.x+bb*g.y)*k*faceDirection); } }`)
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*vMat.w*uGlow*3.2;');
    } else f = f.replace('#include <color_fragment>', '#include <color_fragment>\n gN=vec4(.5,.5,1.,1.);');
    // personnages : atlas (couleur + transparence, relief) là où aMat.w vaut 1, couches procédurales ailleurs ; aMat.z donne le type (tissu, peau, poil, œil)
    if (o.body) f = f.replace('uniform sampler2DArray tAlb', 'uniform sampler2D tBody,tBodyN; vec3 gB; uniform sampler2DArray tAlb')
      .replace('vec3 tuv=vec3(vUvm*uInv[li],uSlot[li]); gN=texture(tNrm,tuv); diffuseColor.rgb*=texture(tAlb,tuv).rgb*1.22;', `float at=step(.5,vMat.w),ty=floor(vMat.z*255./64.+.5); vec3 tuv=vec3(vUvm*mix(vec2(1.),vec2(7.7,8.66),at)*uInv[li],uSlot[li]); gN=texture(tNrm,tuv); vec4 bt=texture(tBody,vUvm); vec2 px=vec2(textureSize(tBody,0))*max(abs(dFdx(vUvm)),abs(dFdy(vUvm))); bt.a*=1.+.22*max(0.,log2(max(px.x,px.y))); float cl=1.-min(ty,1.); gB=vec3((texture(tBodyN,vUvm).xy*2.-1.)*cl*at,at); vec3 al=texture(tAlb,tuv).rgb*1.22; diffuseColor.rgb*=mix(al,bt.rgb*mix(vec3(1.),al,.35*cl),at); diffuseColor.a=mix(1.,min(bt.a,1.),at); gN.xy=mix(gN.xy,mix(vec2(.5),gN.xy,cl*.55+step(.5,ty)*step(ty,1.5)*.5),at); gN.zw=mix(gN.zw,vec2(.85,1.),at*step(.5,ty));`)
      .replace('float metalnessFactor=vMat.z;', 'float metalnessFactor=vMat.z*(1.-gB.z);').replace('normal=normalize(N+(tt*g.x+bb*g.y)*k*faceDirection);', 'normal=normalize(N+(tt*(g.x+gB.x*1.5)+bb*(g.y-gB.y*1.5))*k*faceDirection);').replace('diffuseColor.rgb*vMat.w*uGlow*3.2', 'diffuseColor.rgb*0.');
    // vue depuis une cachette : le meuble réel s'efface dans son volume, l'intérieur dessiné pour le joueur prend sa place
    if (!o.den) f = f.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n if(uDenC.w>.5){ vec3 q=vWp-uDenC.xyz; float c=cos(uDenH.w),s=sin(uDenH.w); vec3 e=abs(vec3(q.x*c-q.z*s,q.y,q.x*s+q.z*c)); if(all(lessThan(e,uDenH.xyz))) discard; }');
    if (o.leaf) f = f.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal*=faceDirection; nonPerturbedNormal=normal;');
    f = f.replace('#include <lights_fragment_begin>', 'gridAt(inverseTransformDirection(nonPerturbedNormal,viewMatrix));\n' + T.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color*=mix(1.,smoothstep(.35,.75,gL.a),uSunMask);'))
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
 { vec3 wn=inverseTransformDirection(normal,viewMatrix); float lit=length(gD.xy); vec3 ld=normalize(vec3(gD.x,max(.25,1.15-lit),gD.y)); float hl=.5+.5*dot(wn,ld); vec3 lamp=gL.rgb*uLamp*mix(.26,1.12,hl*hl${o.leaf ? '*.6+.3' : ''}); float up=wn.y*.5+.5; vec3 sky=mix(uGndC,uSkyC,up)*gL.a; float ao=gD.z*mix(1.,gN.w,.6);
 irradiance=(lamp+sky+uAmb)*ao*PI; radiance*=(dot(lamp,vec3(.4))+dot(uSkyC,vec3(.45))*gL.a+dot(uAmb,vec3(.3)))*ao*uRefl; }`);
    s.fragmentShader = f;
  };
  mat.customProgramCacheKey = () => 'hs' + JSON.stringify(o); return mat;
}

/** Réglages par niveau de qualité. */
export const QUALITY = {
  low: { pr: .8, tex: 256, shadow: 0, spots: 2, veg: .35, far: 60, chars: 25, aa: false },
  medium: { pr: 1.25, tex: 256, shadow: 1024, spots: 3, veg: .7, far: 95, chars: 45, aa: true },
  high: { pr: 2, tex: 512, shadow: 2048, spots: 5, veg: 1, far: 150, chars: 90, aa: true },
};
/** Estimation de la puissance : carte graphique annoncée, cœurs et mémoire, jamais la seule taille d'écran. */
export function guessQuality() {
  let gpu = ''; try { const g = document.createElement('canvas').getContext('webgl2'), e = g?.getExtension('WEBGL_debug_renderer_info'); gpu = String(e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : g?.getParameter(g.RENDERER) || '').toLowerCase(); g?.getExtension('WEBGL_lose_context')?.loseContext(); } catch { /* information facultative */ }
  const mobile = matchMedia('(pointer: coarse)').matches, cores = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 4;
  if (/swiftshader|llvmpipe|software|basic render/.test(gpu)) return 'low';
  if (/rtx|radeon rx|geforce|apple m\d|arc\b/.test(gpu)) return 'high';
  if (mobile) return /adreno \(tm\) (7|8)\d\d|apple gpu|mali-g7(1\d|[789])|xclipse/.test(gpu) && cores >= 6 ? 'medium' : 'low';
  return cores >= 8 && mem >= 8 ? 'high' : 'medium';
}

export class Gfx {
  constructor(canvas, set) {
    this.set = set; this.name = set.quality && QUALITY[set.quality] ? set.quality : guessQuality(); const q = this.q = { ...QUALITY[this.name] };
    if (set.shadows === false) q.shadow = 0; if (set.shadowQ && q.shadow) q.shadow = { low: 1024, medium: 1536, high: 2048 }[set.shadowQ] || q.shadow; if (set.veg != null) q.veg *= set.veg; if (set.far) q.far *= set.far; if (set.pr) q.pr = Math.min(q.pr, set.pr);
    const r = this.r = new T.WebGLRenderer({ canvas, antialias: q.aa, powerPreference: 'high-performance', stencil: false });
    r.toneMapping = T.CustomToneMapping; r.shadowMap.enabled = q.shadow > 0; r.shadowMap.type = T.PCFShadowMap; r.info.autoReset = true; this.scale = 1;
    const std = (p, o) => patch(new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, ...p }), o);
    this.solid = std({}); this.skin = std({ side: T.DoubleSide, alphaTest: .42 }, { soft: .8, body: 1 }); this.skin.alphaToCoverage = q.aa; this.skin.shadowSide = T.BackSide; this.inside = std({ color: 0x8a8a8a }, { den: 1 }); this.leafIn = std({ map: null, alphaTest: .45, side: T.DoubleSide, roughness: .8, color: 0x6f8062 }, { flat: 1, leaf: 1, den: 1 }); this.glass = std({ transparent: true, opacity: .22, depthWrite: false, side: T.DoubleSide }, { flat: 1 }); this.glass.vertexColors = true; this.glass.roughness = .06;
    this.water = std({ transparent: true, opacity: .78, roughness: .08, depthWrite: false }, { flat: 1, water: 1 });
    this.foliage = std({ map: null, alphaTest: .45, side: T.DoubleSide, roughness: .8 }, { flat: 1, leaf: 1, wind: .012 }); this.shut = new T.MeshBasicMaterial({ color: 0 });
    this.pmrem = new T.PMREMGenerator(r); this.envs = {};
  }
  /** Calcule les couches de textures utiles à la map (deux tableaux de textures : couleur, relief + rugosité). */
  layers(names) {
    const list = [...new Set([...names, 'skin', 'fabric', 'denim', 'hair', 'paint', 'metal', 'wood'])], key = list.slice().sort().join(); if (this.lkey === key) return; this.lkey = key; this.free('ta'); this.free('tn');
    const S = this.q.tex, r = this.r, mk = () => { const t = new T.WebGLArrayRenderTarget(S, S, list.length, { depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter }); t.texture.wrapS = t.texture.wrapT = T.RepeatWrapping; t.texture.anisotropy = this.name === 'low' ? 1 : 4; return t; };
    this.ta = mk(); this.tn = mk(); const m = new T.RawShaderMaterial({ glslVersion: T.GLSL3, depthTest: false, depthWrite: false, uniforms: { L: { value: 0 }, P: { value: 0 }, K: { value: 1 }, PX: { value: 1 / S } }, vertexShader: 'in vec3 position; in vec2 uv; out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy*2.,0.,1.); }', fragmentShader: TEX_GLSL }), q = new T.Mesh(new T.PlaneGeometry(1, 1), m), sc = new T.Scene(), cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); q.frustumCulled = false; sc.add(q); const tm = r.toneMapping; r.toneMapping = 0;
    list.forEach((n, i) => { const id = LAYER_ID[n]; U.uSlot.value[id] = i; U.uInv.value[id] = 1 / LAYERS[n][0]; m.uniforms.L.value = id; m.uniforms.K.value = LAYERS[n][1] * S / 256 * .8; for (const [p, t] of [[0, this.ta], [1, this.tn]]) { m.uniforms.P.value = p; r.setRenderTarget(t, i); r.render(sc, cam); } });
    r.setRenderTarget(null); r.toneMapping = tm; q.geometry.dispose(); m.dispose(); U.tAlb.value = this.ta.texture; U.tNrm.value = this.tn.texture;
  }
  /** Lumière précalculée : lev = hauteurs des étages, lit/dir = octets RGBA par étage. */
  light(g) {
    this.free('tl'); this.free('td'); const mk = (d) => { const t = new T.DataArrayTexture(d, g.w, g.h, g.n); t.format = T.RGBAFormat; t.type = T.UnsignedByteType; t.minFilter = t.magFilter = T.LinearFilter; t.wrapS = t.wrapT = T.ClampToEdgeWrapping; t.needsUpdate = true; return t; };
    this.tl = mk(g.lit); this.td = mk(g.dir); U.tLit.value = this.tl; U.tDir.value = this.td; U.uGrid.value.set(g.x, g.z, 1 / (g.w * g.s), 1 / (g.h * g.s)); const l = g.lev; U.uLev.value.set(l[0], l[1] ?? 1e4, l[2] ?? 1e4, l[3] ?? 1e4);
  }
  /** Reflets : petite scène d'ambiance convertie une seule fois par type. */
  env(kind) {
    if (this.envs[kind]) return this.envs[kind]; const s = new T.Scene(), add = (g, c, p, sc, k = 1) => { const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: new T.Color(...c).multiplyScalar(k), side: T.BackSide })); m.position.set(...p); m.scale.set(...sc); s.add(m); return m; }, sp = new T.SphereGeometry(1, 24, 16);
    if (kind === 'out') { const g = sp.clone(), P = g.attributes.position, C = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { const y = P.getY(i), k = Math.max(0, y), h = y < 0 ? [.16, .15, .13] : [.75 - .5 * k, .85 - .42 * k, 1 - .2 * k]; C.set(h, i * 3); } g.setAttribute('color', new T.BufferAttribute(C, 3)); const m = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide })); m.scale.setScalar(50); s.add(m); add(sp, [1, .9, .7], [18, 22, 12], [3, 3, 3], 16); }
    else { const b = new T.BoxGeometry(1, 1, 1); add(b, [.32, .3, .28], [0, 0, 0], [12, 6, 12]); for (const [x, z] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) { const l = add(sp, [1, .95, .85], [x, 2.7, z], [.9, .12, .9], 9); l.material.side = T.DoubleSide; } }
    const t = this.pmrem.fromScene(s, .04).texture; s.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); return (this.envs[kind] = t);
  }
  /** Textures des personnages, partagées par tous. */
  people(t) { U.tBody.value = t[0]; U.tBodyN.value = t[1]; }
  free(k) { this[k]?.dispose(); this[k] = null; }
  resize(w, h) { this.r.setPixelRatio(Math.min(devicePixelRatio || 1, this.q.pr) * this.scale); this.r.setSize(w, h, false); }
  /** Baisse la résolution interne si l'appareil ne suit pas ; renvoie vrai tant qu'il reste une marge. */
  lower() { if (this.scale <= .5) return false; this.scale = Math.max(.5, this.scale - .15); return true; }
  dispose() { for (const k of ['ta', 'tn', 'tl', 'td']) this.free(k); for (const e of Object.values(this.envs)) e.dispose(); this.pmrem.dispose(); this.r.dispose(); }
}

/** Dôme de ciel : dégradé, nuages, soleil ou lune et étoiles. */
export function skyDome(o) {
  const m = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: new T.Color(...o.top) }, b: { value: new T.Color(...o.hor) }, c: { value: new T.Color(...o.sunC) }, d: { value: new T.Vector3(...o.sun).normalize() }, n: { value: o.night ? 1 : 0 }, k: { value: o.clouds ?? .5 }, t: U.uTime, R: { value: new T.Vector4(...(o.ridge || [0, 0, 0, 0])) } }, vertexShader: 'varying vec3 v; void main(){ v=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position*400.,1.); gl_Position=p.xyww; }', fragmentShader: `varying vec3 v; uniform vec3 a,b,c,d; uniform float n,k,t; uniform vec4 R; float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); } float N(vec2 x){ vec2 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); } float F(vec2 p){ float s=0.,q=.5; for(int i=0;i<5;i++){ s+=q*N(p); p=p*2.03+7.; q*=.5; } return s; }
 void main(){ vec3 q=normalize(v); float y=max(q.y,0.); vec3 col=mix(b,a,pow(y,.45)); float s=max(dot(q,d),0.); col+=c*(pow(s,900.)*8.*(1.-n*.7)+pow(s,14.)*.22+pow(s,3.)*.08); if(n>.5){ vec2 g=q.xz/(abs(q.y)+.3)*90.; float z=h(floor(g)); col+=step(.994,z)*smoothstep(.35,.0,length(fract(g)-.5))*y*vec3(.8,.85,1.); } if(q.y>.02){ vec2 p=q.xz/(q.y+.18)*1.6+t*.004; float w=smoothstep(.62-k*.22,.95,F(p)+.18)*smoothstep(.02,.25,q.y); col=mix(col,mix(b*1.05,vec3(1.)*max(max(b.r,b.g),b.b)*1.25,.6),w*.8); }
 if(R.x>0.){ float e=q.y/max(length(q.xz),.001),az=atan(q.z,q.x); vec2 u=normalize(q.xz); for(int i=0;i<3;i++){ float f=float(i),H; vec3 g; if(R.x<1.5){ float m=1.-abs(2.*F(u*(2.6+f*1.9)+f*17.3+R.w)-1.),v=F(u*(9.+f*7.)+f*5.1); H=R.y*(1.15-f*.34)*(.35+.75*m*m+.22*v); g=mix(mix(vec3(.2,.27,.33),vec3(.1,.15,.09),f*.42),b,.72-f*.2); float sn=smoothstep(R.z*.75,R.z*1.2,e)*smoothstep(.42,.6,v+.3*m); if(R.z>0.) g=mix(g,b*1.25+.06,sn*.75); } else { float c=az*(26.+f*13.),id=floor(c),w=h(vec2(id,f+R.w)),x=fract(c); H=R.y*(1.2-f*.3)*(.3+.9*w*w)*step(.04,x); if(w>.86) H*=1.5-abs(x-.5); g=mix(vec3(.3,.31,.33)*(.7+.5*h(vec2(id,f+3.))),b,.74-f*.18); vec2 wn=fract(vec2(c*5.,e*150.)); g*=1.-.14*step(.35,wn.x)*step(.4,wn.y); if(n>.5) g+=vec3(.5,.36,.16)*step(.35,wn.x)*step(.4,wn.y)*step(.72,h(floor(vec2(c*5.,e*150.))+f)); } col=mix(col,g,smoothstep(.0015,-.0015,e-H)); } }
 gl_FragColor=vec4(col,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }` }); const s = new T.Mesh(new T.SphereGeometry(1, 32, 20), m); s.frustumCulled = false; s.renderOrder = -10; s.userData.keep = false; return s;
}

/** Ambiance d'une map : soleil, ciel, brouillard, reflets. Renvoie { sun, sky, follow(x, y, z) }. */
export function dress(G, scene, e, dark) {
  const out = e.out, night = dark, C = (c, k = 1) => new T.Color(...c).multiplyScalar(k); let skyC = e.skyC || [.62, .74, .95], gnd = e.gnd || [.3, .28, .24], sunC = e.sunC || [1, .93, .8], si = e.sun ?? 3.4, top = e.top || [.16, .36, .72], hor = e.hor || [.68, .8, .92];
  if (night) { skyC = [.05, .075, .14]; gnd = [.018, .02, .028]; sunC = [.45, .6, 1]; si = e.sun === 0 ? 0 : .32; top = [.006, .012, .035]; hor = [.03, .045, .085]; }
  U.uSkyC.value.set(...skyC).multiplyScalar(e.skyI ?? .62); U.uGndC.value.set(...gnd).multiplyScalar(.6); U.uAmb.value.set(...(night ? [.03, .035, .05] : e.amb || [.028, .027, .026])); U.uGlow.value = 1; U.uOut.value = e.sun === 0 ? 0 : 1; U.uRefl.value = night ? .8 : 1; U.uWind.value = out ? 1 : .4; scene.environment = G.env(out ? 'out' : 'in'); scene.environmentIntensity = night ? .25 : 1;
  const f = e.fog || (out ? [hor, .0046] : [[.1, .1, .11], .006]); scene.fog = new T.FogExp2(night ? C(e.sun === 0 ? [.008, .01, .012] : [.014, .02, .036]) : C(f[0]), night ? Math.max(.022, f[1]) : f[1]); scene.background = null; G.r.setClearColor(scene.fog.color, 1); G.r.toneMappingExposure = e.exp ?? (night ? 1.5 : 1.35); const o = { sun: null, sky: null };
  const d = new T.Vector3(...(e.dir || [.5, .8, .35])).normalize(); if (e.sun !== 0) { const s = o.sun = new T.DirectionalLight(C(sunC), si); s.position.copy(d); if (G.q.shadow) { s.castShadow = true; const m = s.shadow, k = o.span = e.span || (G.name === 'high' ? 26 : 20); m.mapSize.set(G.q.shadow, G.q.shadow); Object.assign(m.camera, { left: -k, right: k, top: k, bottom: -k, near: 1, far: 110 }); m.bias = -.0012; m.normalBias = .012; m.radius = 2; } scene.add(s, s.target); U.uSunMask.value = G.q.shadow ? 0 : 1; o.sky = skyDome({ top, hor, sunC, sun: d.toArray(), night, clouds: e.clouds, ridge: e.ridge }); scene.add(o.sky); }
  o.follow = (x, y, z) => { const s = o.sun; if (!s) return; const st = o.span ? o.span * 2 / (G.q.shadow || 1024) * 8 : 1, q = Math.round(x / st) * st, r = Math.round(z / st) * st; s.target.position.set(q, 0, r); s.position.set(q + d.x * 60, d.y * 60, r + d.z * 60); s.target.updateMatrixWorld(); };
  o.free = () => { if (o.sun) { scene.remove(o.sun, o.sun.target); o.sun.shadow?.map?.dispose(); o.sun.dispose?.(); } }; return o;
}
