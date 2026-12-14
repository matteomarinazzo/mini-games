// Couche WebGL2 maison : contexte, shaders, ciel, caméra, perte de contexte.
// Rendu « réaliste » : éclairage par pixel en espace linéaire, matériaux (peinture vernie, verre, chrome, gomme, carbone,
// asphalte, herbe, gravier, béton, feuillage…), reflets d'environnement (ciel analytique), ombres portées du soleil
// (shadow map orthographique qui suit la caméra), ciel avec nuages et montagnes lointaines, brume, tonemapping ACES.
// Les draws sont mis en file entre begin() et flush() pour pouvoir rendre la passe d'ombre avant la passe principale.
import { GFX, GFX_PARAMS } from './gfx.js';

// --- GLSL commun : bruit, ciel analytique, tonemapping
const COMMON = `
float h12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h12(i), h12(i + vec2(1, 0)), f.x), mix(h12(i + vec2(0, 1)), h12(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int k = 0; k < 4; k++){ s += a * vn(p); p = p * 2.03 + vec2(17.1, 9.2); a *= .5; } return s; }
vec3 lin(vec3 c){ return pow(max(c, 0.), vec3(2.2)); }
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
vec3 outc(vec3 c, float e){ return pow(aces(c * e), vec3(1. / 2.2)); }
uniform vec3 uHor, uZen, uSun, uCloudC, uGnd; uniform float uSunStr, uCloud, uTime, uMtn, uQ;
// radiance du ciel dans la direction d (sans disque solaire si nosun)
vec3 skyRad(vec3 d, float nosun){
  vec3 H = lin(uHor), Z = lin(uZen);
  float y = d.y;
  vec3 c = mix(H, Z, pow(clamp(y, 0., 1.), .5));
  float s = max(dot(d, uSun), 0.);
  c += H * .35 * pow(s, 6.) * uSunStr;                                  // halo de diffusion autour du soleil
  if (y < 0.) c = mix(H * .9, lin(uGnd) * .4 + H * .07, smoothstep(0., -.06, y));   // sous l'horizon : sol réfléchi
  if (uMtn > 0. && y > -.02 && y < .16) {                               // chaînes de montagnes lointaines (silhouettes brumeuses)
    float a = atan(d.z, d.x);
    float h1 = .028 + .05 * fbm(vec2(a * 2.2, 1.3)) - .012, h2 = .012 + .03 * fbm(vec2(a * 4.1 + 7., 4.7));
    vec3 far = mix(H, Z * .9 + vec3(.02, .03, .03), .28), nearM = mix(H, lin(uGnd) * .7 + Z * .25, .45);
    if (y < h1) c = mix(c, far, uMtn * smoothstep(h1, h1 - .002, y));
    if (y < h2) c = mix(c, nearM, uMtn * smoothstep(h2, h2 - .002, y));
  }
  if (uCloud > 0. && y > .01 && (nosun < .5 || uQ > .5)) {                                          // nuages (fbm projeté sur un plafond)
    float sp = mix(1., 6., smoothstep(.6, 1., uCloud));   // nuages bas de pluie qui défilent vite
    vec2 uv = d.xz / (y + .08) * mix(.9, .6, smoothstep(.6, 1., uCloud)) + vec2(uTime * .006, uTime * .004) * sp;
    float n = fbm(uv * 1.3) * .75 + fbm(uv * 4.1) * .25;
    float cov = smoothstep(.62 - uCloud * .45, .9 - uCloud * .3, n) * smoothstep(.01, .18, y);
    vec3 cc = lin(uCloudC) * (1. + .5 * pow(s, 4.) * uSunStr) * mix(1., .78, smoothstep(.55, 1., n));
    c = mix(c, cc, cov * .92);
  }
  if (nosun < .5) c += vec3(1., .9, .7) * (pow(s, 900.) * 60. + pow(s, 60.) * .6) * uSunStr;
  return c;
}
`;

const VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aC; layout(location=3) in vec2 aM;
uniform mat4 uVP, uM, uLVP; uniform vec3 uBody;
out vec3 vC; out vec3 vW; out vec3 vN; out vec2 vM; out vec4 vL; out vec3 vO;
void main(){
  vec4 w = uM * vec4(aP, 1.); vec3 n = normalize(mat3(uM) * aN);
  vec3 c = aC.r < 0. ? uBody * (-aC.r) : aC;
  float m = aM.x; if (aC.r < 0. && m < .5) m = 1.;        // couleur de carrosserie → peinture vernie
  vC = c; vW = w.xyz; vN = n; vM = vec2(m, aM.y); vO = aP;
  vL = uLVP * vec4(w.xyz + n * .06, 1.);
  gl_Position = uVP * w;
}`;

const FS = `#version 300 es
precision highp float;
precision highp sampler2DShadow;
in vec3 vC; in vec3 vW; in vec3 vN; in vec2 vM; in vec4 vL; in vec3 vO;
uniform vec3 uFog, uCam, uSunC, uAmb;
uniform float uFogD, uAl, uWet, uExp, uShOn, uShTex, uIn;
uniform sampler2DShadow uSh;
out vec4 o;
${COMMON}
float shadowAt(){
  if (uShOn < .5) return 1.;
  vec3 p = vL.xyz * .5 + .5;
  vec2 e = abs(p.xy - .5);
  float edge = smoothstep(.5, .42, max(e.x, e.y));
  if (edge <= 0. || p.z > 1.) return 1.;
  float t = 1. / uShTex, z = p.z - .0008, s = 0.;
  s += texture(uSh, vec3(p.xy + vec2(-.6, -.6) * t, z));
  s += texture(uSh, vec3(p.xy + vec2(.6, -.6) * t, z));
  s += texture(uSh, vec3(p.xy + vec2(-.6, .6) * t, z));
  s += texture(uSh, vec3(p.xy + vec2(.6, .6) * t, z));
  return mix(1., s * .25, edge);
}
void main(){
  float dist = distance(vW, uCam);
  vec3 c = vC; float mat = floor(vM.x + .5), par = vM.y;
  vec3 V = (uCam - vW) / max(dist, 1e-4);
  // émissif (phares, feux, néons) : couleur > 1
  if (max(c.r, max(c.g, c.b)) > 1.01) {
    vec3 e = lin(min(c, vec3(4.))) * 1.6;
    o = vec4(outc(mix(e, lin(uFog), 1. - exp(-dist * uFogD * .6)), uExp), uAl); return;
  }
  vec3 N = dot(vN, vN) > 1e-10 ? normalize(vN) : vec3(0., 1., 0.); if (dot(N, V) < 0.) N = -N;
  vec3 alb = lin(c);
  float rough = .75, f0 = .04, env = 0., wrap = 0., alpha = uAl;
  vec2 P = vW.xz; float fd = (1. - smoothstep(18., 90., dist)) * uQ, fd2 = (1. - smoothstep(6., 35., dist)) * uQ;
  if (mat == 1.) { rough = .32; env = 1.; }                                   // peinture vernie
  else if (mat == 2.) { alb *= .35; rough = .05; f0 = .07; env = 1.4; }       // verre
  else if (mat == 3.) { rough = .22; f0 = 1.; env = 1.; }                     // chrome / métal poli
  else if (mat == 4.) { rough = .88; alb *= .9; }                             // gomme
  else if (mat == 5.) { rough = .4; env = .45; }                              // carbone / plastique semi-brillant
  else if (mat == 6.) { rough = .5; f0 = .55; env = .6; }                     // métal brossé / galvanisé
  else if (mat == 10.) {                                                      // asphalte : granulat, rapiéçages, gomme de trajectoire, poussière en bord
    float big = fbm(P * .045), mid = vn(P * 1.7), fine = vn(P * 22.), lat = par;
    alb *= .78 + .38 * big + .14 * (mid - .5) * fd + .22 * (fine - .5) * fd2;
    alb *= 1. - .3 * exp(-lat * lat * 3.2) * (.75 + .25 * vn(P * .3));
    alb = mix(alb, alb * 1.35 + .004, smoothstep(.72, .97, abs(lat)));
    rough = .9;
  } else if (mat == 11.) {                                                    // herbe
    float a = fbm(P * .09), b = vn(P * 1.3), cl = vn(P * 7.);
    alb *= .7 + .55 * a + .18 * (b - .5) + .14 * (cl - .5) * fd;
    alb = mix(alb, alb * vec3(1.25, 1.1, .7), smoothstep(.55, .8, fbm(P * .02 + 3.)) * .7);   // zones plus sèches
    alb = mix(vec3(dot(alb, vec3(.3, .59, .11))), alb, .78) * .78;
    rough = .95; wrap = .25;
  } else if (mat == 12.) {                                                    // gravier
    float g = vn(P * 9.) * .55 + vn(P * 26.) * .45, g2 = vn(P * 2.3);
    alb *= mix(1., .45 + 1.1 * g, fd2) * (.85 + .3 * g2); rough = .95;
  } else if (mat == 13.) { alb *= .92 + .1 * vn(P * 3.); rough = .45; env = .25; }   // vibreur peint
  else if (mat == 14.) { alb *= .7 + .6 * fbm(P * .05) + .12 * (vn(P * 2.) - .5); rough = .95; }   // terre / talus
  else if (mat == 15.) {                                                      // béton
    float n = vn(vec2(P.x + P.y, vW.y) * vec2(1.5, 6.)) , n2 = fbm(vec2(P.x - P.y, vW.y * 3.) * .7);
    alb *= .8 + .25 * n2 + .08 * (n - .5); rough = .85;
  } else if (mat == 16.) {                                                    // feuillage
    float n = vn(vec2(vW.x + vW.z, vW.y) * 2.3 + vW.zx * .7), n2 = vn(vW.xz * .4 + vW.y * .2);
    alb *= .6 + .55 * n * fd + .25 * n2 + (1. - fd) * .27; alb = mix(vec3(dot(alb, vec3(.3, .59, .11))), alb, .8) * .9; rough = .9; wrap = .45;
  } else if (mat == 18.) { alb *= .92 + .1 * fbm(P * .08) + .06 * (vn(P * 3.) - .5) * fd; rough = .55; env = .25; f0 = .03;   // neige
  } else if (mat == 19.) { alb *= .55 + .2 * fbm(P * .01); rough = .12 + .1 * vn(P * .5); env = 1.; f0 = .02; N = normalize(N + vec3(vn(P * .7 + uTime * .3) - .5, 0., vn(P * .7 - uTime * .25) - .5) * .06);   // mer
  } else if (mat == 17.) { alb *= .7 + .5 * vn(vec2((vW.x + vW.z) * 9., vW.y * .8)); rough = .95; }   // écorce
  else if (mat == 20.) {                                                      // terrain lointain : prairies + massifs forestiers
    float f = fbm(P * .006), m = fbm(P * .02 + 5.);
    alb *= .75 + .45 * m; alb = mix(alb, alb * vec3(.45, .55, .45), smoothstep(.48, .56, f));
    alb = mix(vec3(dot(alb, vec3(.3, .59, .11))), alb, .8) * .85; rough = 1.;
  }       // terrain lointain
  else if (mat == 21.) {                                                      // ombre de contact sous les voitures (alpha radial)
    vec2 q = vec2(vO.x / 1.15, vO.z / 2.75); float r = dot(q, q);
    o = vec4(0., 0., 0., uAl * (1. - smoothstep(.25, 1., r)) * .62); return;
  }
  // piste mouillée : sols plus sombres et miroir
  float wet = (uWet > 0. && N.y > .45 && mat != 1. && mat != 2. && mat != 3.) ? uWet : 0.;
  if (wet > 0.) {
    float pud = smoothstep(.45, .75, fbm(P * .08));
    alb *= mix(1., .55, wet); rough = mix(rough, mix(.25, .03, pud), wet); env = max(env, wet * (.6 + .6 * pud)); f0 = max(f0, .04);
  }
  vec3 L = uSun; float ndl = dot(N, L);
  float dif = max((ndl + wrap) / (1. + wrap), 0.);
  float sh = ndl > -.2 ? shadowAt() : 1.;
  vec3 Hh = normalize(L + V); float ndh = max(dot(N, Hh), 0.), ndv = max(dot(N, V), 1e-3);
  float gl = 2. / max(rough * rough * rough * rough, 1e-4) - 2.;
  float Fv = f0 + (1. - f0) * pow(1. - ndv, 5.);
  float spec = (gl + 8.) / 25.13 * pow(ndh, gl) * (f0 + (1. - f0) * pow(1. - max(dot(Hh, V), 0.), 5.));
  vec3 sun = uSunC * 3.1 * uSunStr;
  vec3 hemi = uIn > .5 ? uAmb * mix(.75, 1.25, N.y * .5 + .5) : mix(lin(uGnd) * .55 + lin(uHor) * .15, lin(uZen) * .55 + lin(uHor) * .55, N.y * .5 + .5) * (uAmb / vec3(.42, .48, .58)) * 1.15;
  float ao = mat >= 10. && mat <= 14. ? 1. : mix(.65, 1., clamp(N.y * .5 + .6, 0., 1.));
  vec3 kd = f0 > .9 ? vec3(0.) : alb;
  vec3 col = kd * (sun * dif * sh + hemi * ao);
  vec3 spc = (f0 > .9 ? alb : vec3(1.)) * spec * max(ndl, 0.) * sh * sun * (rough > .8 ? .25 : 1.);
  col += spc;
  if (env > 0.) {                                                             // reflet du ciel (vernis / verre / chrome / eau)
    vec3 R = reflect(-V, N);
    vec3 e = skyRad(R, 1.);
    float occ = mix(.35, 1., smoothstep(-.1, .25, R.y)) * mix(sh, 1., .5);
    vec3 F = f0 > .9 ? alb * (.4 + .6 * Fv) : vec3(mat == 1. ? .04 + .96 * pow(1. - ndv, 5.) : Fv);
    col = mix(col, col * (1. - F * .5), env) + e * F * env * occ * (1. - rough * .6);
  }
  if (mat == 2.) alpha = uAl;
  vec3 fogc = lin(uFog);
  col = mix(col, fogc, 1. - exp(-dist * uFogD));
  o = vec4(outc(col, uExp), alpha);
}`;

const SVS = `#version 300 es
out vec2 vP; void main(){ vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2)); vP=p*2.-1.; gl_Position=vec4(vP,1.,1.); }`;
const SFS = `#version 300 es
precision highp float; in vec2 vP;
uniform vec3 uF, uR, uU; uniform float uT, uA, uExp;
out vec4 o;
${COMMON}
void main(){
  vec3 d = normalize(uF + uR * vP.x * uT * uA + uU * vP.y * uT);
  o = vec4(outc(skyRad(d, 0.), uExp), 1.);
}`;
// post-traitement pluie (gouttes sur l'objectif / la visière, filets chassés par l'air, flou, brume, vignettage)
const PVS = `#version 300 es
out vec2 vP; void main(){ vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2)); vP=p*2.-1.; gl_Position=vec4(vP,0.,1.); }`;
const PFS = `#version 300 es
precision highp float; in vec2 vP; out vec4 o;
uniform sampler2D uTex; uniform vec2 uRes; uniform float uTime, uDrops, uBlur, uHaze, uSpd, uSeed; uniform vec3 uFog;
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
vec3 beads(vec2 q, float t, float dens){
  vec2 id = floor(q), f = fract(q) - .5; float n = h21(id + uSeed);
  if(n > dens) return vec3(0.);
  vec2 c = (vec2(h21(id+3.1), h21(id+5.7)) - .5)*.6;
  float ph = fract(t*(.08 + .12*h21(id+8.3)) + n*17.);
  float r = (.1 + .2*h21(id+7.7)) * smoothstep(0., .03, ph) * (1. - smoothstep(.55, 1., ph));
  vec2 d = f - c; float m = smoothstep(r, r*.75, length(d));
  return vec3(d/max(r,1e-3)*m, m);
}
vec3 runs(vec2 q, float t, float flow){
  q.y -= t*flow; vec2 id = floor(q), f = fract(q) - .5; float n = h21(id*1.7 + uSeed);
  if(n > .45) return vec3(0.);
  float cx = (h21(id+2.2) - .5)*.6, r = .12 + .12*h21(id+4.4), hy = (h21(id+6.6) - .5)*.4;
  vec2 d = vec2(f.x - cx, f.y - hy);
  float head = smoothstep(r, r*.6, length(d*vec2(1., .7)));
  float tr = smoothstep(r*.45, 0., abs(d.x)) * step(d.y, 0.) * smoothstep(-.5, 0., d.y) * .55;
  float m = max(head, tr);
  return vec3(vec2(d.x/r, d.y/r*.4)*m, m);
}
void main(){
  vec2 uv = vP*.5 + .5, asp = vec2(uRes.x/uRes.y, 1.), p = uv*asp;
  float still = 1. - smoothstep(12., 45., uSpd), moving = smoothstep(4., 25., uSpd);
  vec3 b1 = beads(p*7., uTime, .42*(.35+.65*still)), b2 = beads(p*13. + 7., uTime*1.3, .5*(.3+.7*still));
  vec2 cp = p - vec2(asp.x*.5, .35); float ang = atan(cp.x, cp.y + .6)*.6;
  vec2 fp = vec2(cos(ang)*p.x - sin(ang)*p.y, sin(ang)*p.x + cos(ang)*p.y);
  vec3 r1 = runs(fp*vec2(16., 4.5), uTime, -uSpd*.045) * moving;
  vec2 off = (b1.xy*b1.z + b2.xy*b2.z*.7 + r1.xy*.8) * uDrops;
  float m = clamp(b1.z + b2.z*.8 + r1.z, 0., 1.) * uDrops;
  vec2 suv = uv - off*.035;
  float rad = uBlur*2.2 + m*5.; vec2 px = 1./uRes;
  vec3 col = texture(uTex, suv).rgb*.2;
  for(int i = 0; i < 8; i++){ float a = float(i)*.785398 + .39; col += texture(uTex, suv + vec2(cos(a), sin(a))*rad*px).rgb*.1; }
  vec2 nd = b1.xy*b1.z + b2.xy*b2.z + r1.xy;
  col *= 1. - .28*smoothstep(.55, 1., length(nd))*m;
  col += vec3(.22)*pow(max(0., dot(normalize(vec3(-nd, .6)), normalize(vec3(-.35, .55, .75)))), 24.)*m;
  col = mix(col, uFog, uHaze*(.55 + .45*(1. - uv.y)));
  vec2 vc = uv - .5; col *= 1. - uHaze*.9*dot(vc, vc);
  o = vec4(col, 1.);
}`;
// passe d'ombre : profondeur seule vue du soleil
const DVS = `#version 300 es
layout(location=0) in vec3 aP; uniform mat4 uLVP, uM; void main(){ gl_Position = uLVP * uM * vec4(aP, 1.); }`;
const DFS = `#version 300 es
precision mediump float; out vec4 o; void main(){ o = vec4(1.); }`;

// soleil un peu plus bas que l'original : ombres plus longues et lumière plus « photo »
const SUN = (() => { const v = [.5, .62, .38], l = Math.hypot(...v); return v.map((x) => x / l); })();
export const SKY = { hor: [.72, .82, .92], zen: [.2, .42, .78], gnd: [.32, .42, .26], mtn: 1, indoor: false };

export function createCamera(fov = 65, near = .5, far = 5000) {
  const c = { fov, near, far, aspect: 1, pos: [0, 0, 0], f: [0, 0, -1], r: [1, 0, 0], u: [0, 1, 0], vp: new Float32Array(16) };
  c.look = (ex, ey, ez, tx, ty, tz) => {
    if (!Number.isFinite(ex) || !Number.isFinite(ey) || !Number.isFinite(ez) || !Number.isFinite(tx) || !Number.isFinite(ty) || !Number.isFinite(tz)) return;
    let fx = tx - ex, fy = ty - ey, fz = tz - ez; const fl = Math.hypot(fx, fy, fz) || 1; fx /= fl; fy /= fl; fz /= fl;
    let rx = -fz, rz = fx; const rl = Math.hypot(rx, rz) || 1; rx /= rl; rz /= rl;
    const ux = -rz * fy, uy = rz * fx - rx * fz, uz = rx * fy;
    c.pos = [ex, ey, ez]; c.f = [fx, fy, fz]; c.r = [rx, 0, rz]; c.u = [ux, uy, uz];
    const V = [rx, ux, -fx, 0, 0, uy, -fy, 0, rz, uz, -fz, 0, -(rx * ex + rz * ez), -(ux * ex + uy * ey + uz * ez), fx * ex + fy * ey + fz * ez, 1];
    const t = 1 / Math.tan(c.fov * Math.PI / 360), n = c.near, f = c.far;
    const Pm = [t / c.aspect, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0];
    for (let col = 0; col < 4; col++) for (let row = 0; row < 4; row++) { let s = 0; for (let k = 0; k < 4; k++) s += Pm[k * 4 + row] * V[col * 4 + k]; c.vp[col * 4 + row] = s; }
  };
  return c;
}
const WHITE = [1, 1, 1];
export const IDENT = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
/** Matrice modèle : colonnes droite, haut, avant (vecteurs 3), position. */
export function basis(m, r, u, f, p) { m.set([r[0], r[1], r[2], 0, u[0], u[1], u[2], 0, f[0], f[1], f[2], 0, p[0], p[1], p[2], 1]); return m; }

function prog(gl, vs, fs) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h);
    if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h));
    gl.attachShader(p, h);
  }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const nm = gl.getActiveUniform(p, i).name; u[nm] = gl.getUniformLocation(p, nm); }
  return { p, u };
}

// Réglages de rendu
const EXPOSURE = .62, SH_SIZE = 2048, SH_EXT = 62, SH_DEPTH = 320;

export function createGL(canvas, { onLost, onRestored } = {}) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const R = { gl, canvas, lost: false, scale: Math.min(devicePixelRatio || 1, 1.5), meshes: [], w: 1, h: 1 };
  let M, S, D, PP, shTex = null, shFB = null;
  const POST = { w: 0, h: 0, ms: null, depth: null, msFB: null, tex: null, texFB: null }; let postOn = false;
  const LVP = new Float32Array(16);
  const init = () => {
    M = prog(gl, VS, FS); S = prog(gl, SVS, SFS); D = prog(gl, DVS, DFS); PP = prog(gl, PVS, PFS); POST.w = 0;
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); R.vaoE = gl.createVertexArray();
    gl.disableVertexAttribArray(3); gl.vertexAttrib2f(3, 0, 0);
    shTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, shTex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SH_SIZE, SH_SIZE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    shFB = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, shFB);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shTex, 0);
    gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { shFB = null; }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };
  R.upload = (m) => {
    m.vao = gl.createVertexArray(); gl.bindVertexArray(m.vao);
    m.vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, m.vb); gl.bufferData(gl.ARRAY_BUFFER, m.v, gl.STATIC_DRAW);
    for (let a = 0; a < 3; a++) { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 3, gl.FLOAT, false, 36, a * 12); }
    if (m.m && m.m.length) { m.mb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, m.mb); gl.bufferData(gl.ARRAY_BUFFER, m.m, gl.STATIC_DRAW); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 2, gl.FLOAT, false, 8, 0); }
    m.ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.i, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
  };
  /** data = { v: Float32Array (pos3 nor3 col3), i: Uint32Array, m?: Float32Array (matériau, paramètre) } */
  R.mesh = (data) => { const m = { v: data.v, i: data.i, m: data.m, count: data.i.length, chunks: data.chunks || null, base: data.base ?? data.i.length }; R.upload(m); R.meshes.push(m); return m; };
  R.resize = (scale = R.scale) => {
    R.scale = scale; const r = canvas.getBoundingClientRect();
    R.w = canvas.width = Math.max(2, Math.round((canvas.offsetWidth || r.width) * scale)); R.h = canvas.height = Math.max(2, Math.round((canvas.offsetHeight || r.height) * scale));
    gl.viewport(0, 0, R.w, R.h); return R.w / R.h;
  };

  R.weather = {
    type: 'dry',
    wet: 0,
    fogD: 0.0006,
    fogC: null,
    sunC: [0.85, 0.78, 0.65],
    amb: [0.42, 0.48, 0.58],
    sunStr: 1.0,
    cloud: 0.32,
    cloudC: [0.96, 0.97, 0.99],
  };

  R.setWeather = (wType) => {
    R.weather.type = wType;
    if (wType === 'light_rain') {
      R.weather.wet = 0.65;
      R.weather.fogD = 0.0013;
      R.weather.fogC = [0.55, 0.60, 0.66];
      R.weather.sunC = [0.36, 0.36, 0.40];
      R.weather.amb = [0.34, 0.38, 0.44];
      R.weather.sunStr = 0.25;
      R.weather.cloud = 0.8;
      R.weather.cloudC = [0.56, 0.60, 0.66];
      SKY.hor = [0.55, 0.60, 0.66];
      SKY.zen = [0.26, 0.32, 0.42];
    } else if (wType === 'heavy_rain') {
      R.weather.wet = 1.0;
      R.weather.fogD = 0.0024;
      R.weather.fogC = [0.44, 0.48, 0.53];
      R.weather.sunC = [0.2, 0.21, 0.24];
      R.weather.amb = [0.31, 0.34, 0.4];
      R.weather.sunStr = 0.06;
      R.weather.cloud = 0.98;
      R.weather.cloudC = [0.32, 0.35, 0.40];
      SKY.hor = [0.44, 0.48, 0.53];
      SKY.zen = [0.2, 0.23, 0.29];
    } else {
      R.weather.wet = 0;
      R.weather.fogD = 0.0006;
      R.weather.fogC = null;
      R.weather.sunC = [0.85, 0.78, 0.65];
      R.weather.amb = [0.42, 0.48, 0.58];
      R.weather.sunStr = 1.0;
      R.weather.cloud = 0.32;
      R.weather.cloudC = [0.96, 0.97, 0.99];
    }
  };

  // --- File de draws (begin → flush) : permet la passe d'ombre avant la passe principale
  const Q = [], POOL = []; let qn = 0, queuing = false, CAM = null, TIME = 0;
  const entry = () => { if (qn >= POOL.length) POOL.push({ mesh: null, model: new Float32Array(16), body: new Float32Array(3), first: 0, count: 0, alpha: 1, ch: null, vis: true }); return POOL[qn++]; };
  const SHC = [0, 0, 0];
  const shadowsOn = () => !!shFB && !SKY.indoor && GFX.level >= 2 && R.weather.sunStr > .15;

  const setCommon = (u) => {
    gl.uniform3fv(u.uHor, SKY.hor); gl.uniform3fv(u.uZen, SKY.zen); gl.uniform3fv(u.uSun, SUN); gl.uniform3fv(u.uGnd, SKY.gnd || [.3, .35, .25]);
    gl.uniform1f(u.uSunStr, R.weather.sunStr); gl.uniform1f(u.uCloud, R.weather.cloud); gl.uniform3fv(u.uCloudC, R.weather.cloudC); gl.uniform1f(u.uTime, TIME);
    gl.uniform1f(u.uMtn, SKY.mtn ?? 1); gl.uniform1f(u.uExp, EXPOSURE); gl.uniform1f(u.uQ, GFX.level >= 2 ? 1 : 0);
  };
  const bindMain = () => {
    gl.useProgram(M.p);
    const m = M.u; gl.uniformMatrix4fv(m.uVP, false, CAM.vp); gl.uniform3fv(m.uCam, CAM.pos);
    gl.uniform3fv(m.uSunC, R.weather.sunC); gl.uniform3fv(m.uAmb, R.weather.amb); gl.uniform3fv(m.uFog, R.weather.fogC || SKY.hor); gl.uniform1f(m.uFogD, R.weather.fogD); gl.uniform1f(m.uAl, 1);
    gl.uniform1f(m.uWet, R.weather.wet); gl.uniform1f(m.uIn, SKY.indoor ? 1 : 0); setCommon(m);
    const sh = shadowsOn(); gl.uniform1f(m.uShOn, sh ? 1 : 0); gl.uniform1f(m.uShTex, SH_SIZE); gl.uniformMatrix4fv(m.uLVP, false, LVP);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, shTex); gl.uniform1i(m.uSh, 1); gl.activeTexture(gl.TEXTURE0);
  };
  /** Matrice lumière orthographique centrée devant la caméra, calée sur la grille de texels (pas de scintillement). */
  const lightMatrix = () => {
    const L = SUN, up = Math.abs(L[1]) > .95 ? [0, 0, 1] : [0, 1, 0];
    let X = [up[1] * L[2] - up[2] * L[1], up[2] * L[0] - up[0] * L[2], up[0] * L[1] - up[1] * L[0]]; const xl = Math.hypot(...X); X = X.map((v) => v / xl);
    const Y = [L[1] * X[2] - L[2] * X[1], L[2] * X[0] - L[0] * X[2], L[0] * X[1] - L[1] * X[0]];
    const fl = Math.hypot(CAM.f[0], CAM.f[2]) || 1, ahead = SH_EXT * .55;
    const c = [CAM.pos[0] + CAM.f[0] / fl * ahead, CAM.pos[1], CAM.pos[2] + CAM.f[2] / fl * ahead];
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], tx = 2 * SH_EXT / SH_SIZE;
    SHC[0] = c[0]; SHC[1] = c[1]; SHC[2] = c[2];
    const cx = Math.floor(dot(X, c) / tx) * tx, cy = Math.floor(dot(Y, c) / tx) * tx, cz = dot(L, c);
    const E = SH_EXT, Dd = SH_DEPTH / 2, ex = cx, ey = cy, ez = cz + Dd;   // œil = centre + L·Dd (en coordonnées lumière)
    // lignes : X/E, Y/E, -L/Dd ; translations
    LVP.set([X[0] / E, Y[0] / E, -L[0] / Dd, 0, X[1] / E, Y[1] / E, -L[1] / Dd, 0, X[2] / E, Y[2] / E, -L[2] / Dd, 0, -ex / E, -ey / E, ez / Dd - 1, 1]);
  };

  const drawSky = () => {
    gl.useProgram(S.p); gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
    const u = S.u; gl.uniform3fv(u.uF, CAM.f); gl.uniform3fv(u.uR, CAM.r); gl.uniform3fv(u.uU, CAM.u);
    gl.uniform1f(u.uT, Math.tan(CAM.fov * Math.PI / 360)); gl.uniform1f(u.uA, CAM.aspect); setCommon(u);
    gl.bindVertexArray(R.vaoE); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
  };
  const raw = (mesh, model, body, first, count) => {
    gl.uniformMatrix4fv(M.u.uM, false, model); gl.uniform3fv(M.u.uBody, body); gl.bindVertexArray(mesh.vao); gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, first * 4);
  };
  const rawAlpha = (mesh, model, body, first, count, alpha) => {
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    gl.uniform1f(M.u.uAl, alpha); raw(mesh, model, body, first, count);
    gl.uniform1f(M.u.uAl, 1); gl.depthMask(true); gl.disable(gl.BLEND);
  };

  // --- Cible hors écran (MSAA) pour le post-traitement de pluie
  const postTargets = (W, H) => {
    if (POST.w === W && POST.h === H) return;
    if (POST.ms) { gl.deleteRenderbuffer(POST.ms); gl.deleteRenderbuffer(POST.depth); gl.deleteTexture(POST.tex); gl.deleteFramebuffer(POST.msFB); gl.deleteFramebuffer(POST.texFB); }
    const smp = Math.min(4, gl.getParameter(gl.MAX_SAMPLES) || 0);
    POST.ms = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, POST.ms); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, smp, gl.RGBA8, W, H);
    POST.depth = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, POST.depth); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, smp, gl.DEPTH_COMPONENT24, W, H);
    POST.msFB = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, POST.msFB); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, POST.ms); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, POST.depth);
    POST.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, POST.tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, W, H);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    POST.texFB = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, POST.texFB); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, POST.tex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); POST.w = W; POST.h = H;
  };
  /** Réglages du post-traitement de pluie (posés par rain.js) : null = désactivé. */
  R.post = null;
  /** Fin de frame : applique le post-traitement de pluie (après pluie / fumée, avant la lecture du canvas par le pare-brise). */
  R.end = () => {
    if (!postOn) return; postOn = false; const P = R.post || { drops: 0, blur: 0, haze: 0, spd: 0, seed: 0 }, W = R.w, H = R.h;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, POST.msFB); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, POST.texFB);
    gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    gl.useProgram(PP.p); const u = PP.u;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, POST.tex); gl.uniform1i(u.uTex, 0);
    gl.uniform2f(u.uRes, W, H); gl.uniform1f(u.uTime, TIME); gl.uniform1f(u.uDrops, P.drops); gl.uniform1f(u.uBlur, P.blur); gl.uniform1f(u.uHaze, P.haze); gl.uniform1f(u.uSpd, P.spd); gl.uniform1f(u.uSeed, P.seed || 0);
    const f = R.weather.fogC || SKY.hor; gl.uniform3fv(u.uFog, f);
    gl.bindVertexArray(R.vaoE); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null); gl.enable(gl.DEPTH_TEST);
  };
  /** Prépare la frame (caméra, temps). Les draws suivants sont mis en file jusqu'à flush(). */
  R.begin = (cam, time = 0) => {
    if (queuing) R.flush();
    if (postOn) R.end();
    CAM = cam; TIME = time; qn = 0; Q.length = 0; queuing = true;
  };
  /** Rend la file : passe d'ombre (soleil), ciel, puis la scène. Appelé avant les effets qui ont leur propre programme GL. */
  R.flush = () => {
    if (!queuing) return; queuing = false;
    if (shadowsOn()) {
      lightMatrix();
      gl.bindFramebuffer(gl.FRAMEBUFFER, shFB); gl.viewport(0, 0, SH_SIZE, SH_SIZE); gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(D.p); gl.uniformMatrix4fv(D.u.uLVP, false, LVP); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3);
      const RR = SH_EXT * 1.45;
      for (const e of Q) if (e.alpha >= 1 && !e.mesh.noShadow && (!e.ch || Math.hypot(e.ch.c[0] - SHC[0], e.ch.c[2] - SHC[2]) < RR + e.ch.r)) { gl.uniformMatrix4fv(D.u.uM, false, e.model); gl.bindVertexArray(e.mesh.vao); gl.drawElements(gl.TRIANGLES, e.count, gl.UNSIGNED_INT, e.first * 4); }
      gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    postOn = !!(R.post && R.post.on) && GFX.level >= 1;
    if (postOn) { postTargets(R.w, R.h); gl.bindFramebuffer(gl.FRAMEBUFFER, POST.msFB); }
    gl.viewport(0, 0, R.w, R.h); gl.clear(gl.DEPTH_BUFFER_BIT);
    drawSky(); bindMain();
    for (const e of Q) { if (!e.vis) continue; if (e.alpha < 1) rawAlpha(e.mesh, e.model, e.body, e.first, e.count, e.alpha); else raw(e.mesh, e.model, e.body, e.first, e.count); }
    gl.bindVertexArray(null);
  };
  const push = (mesh, model, body, first, count, alpha, ch = null, vis = true) => {
    if (!queuing) { if (!CAM || !vis) return; bindMain(); if (alpha < 1) rawAlpha(mesh, model, body, first, count, alpha); else raw(mesh, model, body, first, count); return; }
    const e = entry(); e.mesh = mesh; e.model.set(model); e.body[0] = body[0]; e.body[1] = body[1]; e.body[2] = body[2]; e.first = first; e.count = count; e.alpha = alpha; e.ch = ch; e.vis = vis; Q.push(e);
  };
  /** Mesh découpé en zones (décor du circuit, repère monde) : la base est toujours dessinée, chaque zone seulement si elle est devant la caméra et à portée. */
  const pushChunks = (mesh, model, body) => {
    push(mesh, model, body, 0, mesh.base, 1);
    const P = CAM.pos, F = CAM.f, dmax = Math.sqrt(GFX_PARAMS[GFX.level][1]) * 1.15 + 150;
    for (const c of mesh.chunks) {
      const dx = c.c[0] - P[0], dy = c.c[1] - P[1], dz = c.c[2] - P[2], d = Math.hypot(dx, dy, dz);
      push(mesh, model, body, c.first, c.count, 1, c, d - c.r < dmax && dx * F[0] + dy * F[1] + dz * F[2] > -c.r);
    }
  };
  R.draw = (mesh, model = IDENT, body = WHITE) => mesh.chunks && CAM ? pushChunks(mesh, model, body) : push(mesh, model, body, 0, mesh.count, 1);
  R.drawRange = (mesh, model = IDENT, body = WHITE, first = 0, count = mesh.count) => push(mesh, model, body, first, count, 1);
  /** Objet semi-transparent (fumée) : blending alpha, écriture de profondeur coupée, restauré ensuite. */
  R.drawAlpha = (mesh, model = IDENT, body = WHITE, alpha = .5) => push(mesh, model, body, 0, mesh.count, Math.min(alpha, .9999));

  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); R.lost = true; queuing = false; onLost && onLost(); });
  canvas.addEventListener('webglcontextrestored', () => { init(); R.meshes.forEach(R.upload); R.resize(); R.lost = false; onRestored && onRestored(); });
  init(); R.resize();
  return R;
}
