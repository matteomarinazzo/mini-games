// Rendu WebGL2 des Fléchettes, dans la lignée du Golf 3D : cible en sisal à fils d'acier, fléchettes en métal, salle éclairée, ombres portées.
// game.js place les objets (cible mobile, porte, corde, fléchettes) ; ici chacun est remplacé par un modèle détaillé, aux mêmes dimensions.
(function () {
  const M = window.Minigolf = window.Minigolf || {};
  const TAU = Math.PI * 2, clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t, sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const rng = (a) => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const hs2 = (x, y, s) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296 * 2 - 1; };
  const noise = (x, y, s = 0) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return lerp(lerp(hs2(i, j, s), hs2(i + 1, j, s), a), lerp(hs2(i, j + 1, s), hs2(i + 1, j + 1, s), a), b); };
  const N2 = 'float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float vn(vec2 p,vec2 e){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);i=mod(i,e);vec2 j=mod(i+1.,e);return mix(mix(h1(i),h1(vec2(j.x,i.y)),f.x),mix(h1(vec2(i.x,j.y)),h1(j),f.x),f.y);}float fb(vec2 p,vec2 e){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p,e);p=p*2.+17.;e*=2.;a*=.5;}return s;}';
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

  const K = { ID };
  const VO = 'vec2 vo(vec2 p,float e){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(float(x),float(y)),c=mod(i+g,e),o=g+vec2(h1(c),h1(c+71.))*.86+.07-f;float d=dot(o,o);if(d<a){b=a;a=d;}else if(d<b)b=d;}return sqrt(vec2(a,b));}';
  const FIB = 'float gr(vec2 u){float d=fb(u*vec2(4.,2.),vec2(4.,2.));return vn(vec2(u.x*22.+d*9.,u.y*2.),vec2(22.,2.))*.55+vn(vec2(u.x*96.+d*20.,u.y*5.),vec2(96.,5.))*.3+vn(u*vec2(256.,24.),vec2(256.,24.))*.15;}';
  const LY = 'float ly(vec2 u,float a,float b,float s){return vn(vec2(u.x*a+u.y*a*s,u.y*b),vec2(a,b));}';
  const MATS = {
    flat: [0., 'float H(vec2 u){return .5;}vec4 C(vec2 u,float h){return vec4(.5,.5,.5,.5);}'],
    wood: [1.4, FIB + 'float H(vec2 u){return gr(u);}vec4 C(vec2 u,float h){float k=fb(u*vec2(6.,2.)+3.,vec2(6.,2.));return vec4(mix(vec3(.36,.33,.29),vec3(.6,.57,.52),smoothstep(.2,.8,h))*(.82+.36*k),h);}'],
    planks: [2.2, FIB + 'float H(vec2 u){float p=u.x*5.,i=floor(p),f=fract(p),g=smoothstep(0.,.05,f)*smoothstep(1.,.95,f);return (gr(vec2(u.x,fract(u.y+h1(vec2(i,3.)))))*.45+.5)*g;}vec4 C(vec2 u,float h){float i=floor(u.x*5.);return vec4(mix(vec3(.16),vec3(.6,.57,.53),smoothstep(.1,.85,h))*(.8+.4*h1(vec2(i,9.))),h);}'],
    stone: [2.4, 'vec4 bk(vec2 u){vec2 p=u*vec2(4.,8.);float r=floor(p.y);p.x+=h1(vec2(r,4.))*.8+.5*mod(r,2.);vec2 i=vec2(mod(floor(p.x),4.),r),f=fract(p);vec2 w=vec2(fb(u*16.,vec2(16.)),fb(u*16.+5.,vec2(16.)))*.12-.06;f+=w;vec2 e=min(f,1.-f)*vec2(2.,1.);return vec4(i,min(e.x,e.y),h1(i+2.));}float H(vec2 u){vec4 b=bk(u);return smoothstep(.02,.16,b.z)*(.55+.2*b.w)+fb(u*24.,vec2(24.))*.3;}vec4 C(vec2 u,float h){vec4 b=bk(u);vec3 c=mix(vec3(.42,.41,.4),vec3(.62,.6,.56),b.w)*(.65+.55*fb(u*20.,vec2(20.)));return vec4(mix(vec3(.3),c,smoothstep(.02,.12,b.z)),h*.5);}'],
    plaster: [.6, 'float H(vec2 u){return fb(u*14.,vec2(14.))*.6+fb(u*70.,vec2(70.))*.4;}vec4 C(vec2 u,float h){float k=fb(u*3.,vec2(3.));return vec4(vec3(.47+.06*h)*(.92+.16*k),.2);}'],
    cloth: [1., 'float H(vec2 u){vec2 p=u*64.;float a=abs(sin(p.x*3.14159)),b=abs(sin(p.y*3.14159)),c=mod(floor(p.x)+floor(p.y),2.);return mix(a,b,c)*.7+fb(u*8.,vec2(8.))*.3;}vec4 C(vec2 u,float h){return vec4(vec3(.42+.12*h)*(.92+.16*fb(u*6.,vec2(6.))),h*.3);}'],
    metal: [.3, 'float H(vec2 u){return vn(u*vec2(220.,6.),vec2(220.,6.))*.6+fb(u*9.,vec2(9.))*.4;}vec4 C(vec2 u,float h){return vec4(vec3(.46+.08*h),.55+.4*h);}'],
    glow: [0., 'float H(vec2 u){return .5;}vec4 C(vec2 u,float h){return vec4(.5);}'],
    sisal: [1.1, 'float H(vec2 u){return vn(u*210.,vec2(210.))*.6+vn(u*96.+3.,vec2(96.))*.4;}vec4 C(vec2 u,float h){float k=fb(u*9.,vec2(9.));return vec4(mix(vec3(.38),vec3(.56),smoothstep(.2,.8,h))*(.88+.24*k),h*.5);}'],
    cuir: [.8, 'float H(vec2 u){return fb(u*60.,vec2(60.));}vec4 C(vec2 u,float h){return vec4(vec3(.42+.16*h),.4+.3*h);}'],
    brique: [2.6, 'vec3 bk(vec2 u){vec2 p=u*vec2(5.,14.);float r=floor(p.y);p.x+=.5*mod(r,2.);vec2 i=vec2(mod(floor(p.x),5.),r),f=fract(p);f+=vec2(fb(u*30.,vec2(30.))-.5,fb(u*30.+5.,vec2(30.))-.5)*vec2(.05,.12);vec2 e=min(f,1.-f)*vec2(2.8,1.);return vec3(min(e.x,e.y),h1(i+2.),h1(i+9.));}float H(vec2 u){vec3 b=bk(u);return smoothstep(.03,.15,b.x)*(.6+.15*b.y)+fb(u*40.,vec2(40.))*.25;}vec4 C(vec2 u,float h){vec3 b=bk(u);vec3 c=mix(vec3(.40),vec3(.58),b.y)*(.75+.5*fb(u*26.,vec2(26.)));return vec4(mix(vec3(.50,.55,.60),c,smoothstep(.04,.11,b.x)),h*.4);}'],
    coil: [2.6, 'float H(vec2 u){float s=fract(u.y*10.),t=vn(vec2(u.x*150.+u.y*300.,u.y*20.),vec2(150.,20.));return sqrt(max(0.,1.-pow(abs(s*2.-1.),2.)))*.7+t*.3;}vec4 C(vec2 u,float h){float k=step(.9,fract(u.x*24.+floor(u.y*10.)*.37));return vec4(mix(mix(vec3(.4,.28,.12),vec3(.9,.75,.44),smoothstep(.2,.95,h)),vec3(.42,.3,.16),k*.6),h*.5);}'],
  };
  // ── Programmes ──
  const HEAD = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2DArray;precision highp sampler2DShadow;\n';
  const FR = `layout(std140) uniform Fr{mat4 uVP;mat4 uSN;mat4 uSF;vec4 uEye;vec4 uSun;vec4 uSunC;vec4 uSky;vec4 uGnd;vec4 uFogC;vec4 uFogS;vec4 uCup;vec4 uWd;vec4 uPx;};
#define uT uWd.z
`;   // uCup : trou percé (x, z, rayon, y) ; uWd : vent x, z, temps, neige ; uPx : texels d'ombre proche et lointaine, plan du reflet, brume
  const FRN = 88;
  const LIT = `uniform sampler2DShadow uShN,uShF;
vec3 tone(vec3 c){c*=uEye.w;c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(.4545));}
float pcf(sampler2DShadow s,vec3 p,float e){return (texture(s,p+vec3(-.6*e,-.35*e,0.))+texture(s,p+vec3(.35*e,-.6*e,0.))+texture(s,p+vec3(.6*e,.35*e,0.))+texture(s,p+vec3(-.35*e,.6*e,0.)))*.25;}
float shade(vec3 w,vec3 N){vec4 q=uSN*vec4(w+N*NO1,1.);vec3 p=q.xyz*.5+.5;vec2 a=abs(q.xy);float k=1.-smoothstep(.82,.98,max(a.x,a.y)),n=1.,f=1.;
 if(k>0.)n=pcf(uShN,vec3(p.xy,p.z-.0005),uPx.x);if(k<1.){vec4 r=uSF*vec4(w+N*NO2,1.);vec3 t=r.xyz*.5+.5;if(max(abs(r.x),abs(r.y))<.995)f=pcf(uShF,vec3(t.xy,t.z-.0012),uPx.y*1.3);}return mix(f,n,k);}
vec3 fog(vec3 c,vec3 w){vec3 v=w-uEye.xyz;float d=length(v);v/=d;float f=1.-exp(-pow(d*uPx.w,1.25));f*=mix(1.,.55,smoothstep(0.,.25,v.y));return mix(c,mix(uFogC.rgb,uFogS.rgb,pow(max(dot(v,uSun.xyz),0.),6.)),f);}
vec3 amb(vec3 N){return mix(uGnd.rgb,uSky.rgb,N.y*.5+.5);}
uniform vec4 uLp[6];uniform vec3 uLc[6];uniform int uLn;
vec3 lamps(vec3 w,vec3 N,vec3 V,vec3 alb,float r,vec3 F0){vec3 c=vec3(0.);for(int i=0;i<uLn;i++){vec3 q=uLp[i].xyz-w;float k=dot(q,q);vec3 l=q*inversesqrt(k),h=normalize(l+V);float a=uLp[i].w/(.15+k),nl=max(dot(N,l),0.),nh=max(dot(N,h),0.),e=2./(r*r*r*r+.002);c+=uLc[i]*a*nl*(alb+F0*pow(nh,e)*min(e,900.)*.04);}return c;}
`;
  const VS = HEAD + FR + `layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec2 aU;layout(location=3) in vec4 aC;layout(location=4) in vec4 aM;layout(location=5) in vec4 aI;layout(location=6) in vec4 aJ;layout(location=7) in vec3 aB;
uniform mat4 uM;uniform mat4 uBn[16];uniform vec3 uTint;uniform float uCl;out vec3 vW,vN;out vec2 vU;out vec4 vC;flat out int vL;out vec3 vR;
#ifdef TRI
out vec3 vT,vTn;uniform float uTs;
#endif
void main(){vec3 p=aP,n=aN;
#ifdef TRI
vT=aP*uTs;vTn=aN;
#endif
vC=aC;vC.rgb*=vC.rgb;vU=aU;vL=int(aM.x*255.+.5);vR=aM.yzw;
#ifdef SKIN
mat4 b=uBn[int(aB.x+.5)]*aB.z+uBn[int(aB.y+.5)]*(1.-aB.z);p=(b*vec4(p,1.)).xyz;n=mat3(b)*n;
#endif
#ifdef INST
float cs=cos(aJ.x),sn=sin(aJ.x);p*=aI.w;p=vec3(cs*p.x+sn*p.z,p.y,cs*p.z-sn*p.x)+aI.xyz;n=vec3(cs*n.x+sn*n.z,n.y,cs*n.z-sn*n.x);
if(vL<BK0||vL>BK1)vC.rgb*=aJ.yzw;
#else
p=(uM*vec4(p,1.)).xyz;n=mat3(uM)*n;vC.rgb*=mix(vec3(1.),uTint,aM.w);
#endif
#ifdef SWAY
float q=uT*1.35+p.x*.5+p.z*.4;p.xz+=aM.w*(uWd.xy*(.4+.6*sin(q)*sin(q*.37+1.))*.05+vec2(.02,.014)*sin(uT*2.3+p.x*3.7+p.z*4.1+p.y));
#endif
#ifdef CLOTH
float f=aU.x,wv=sin(uT*7.-f*6.5)*.5+sin(uT*4.3-f*4.+aU.y*1.5)*.5,sp=clamp(length(uWd.xy)/5.,0.,1.);p.y-=f*f*(1.-sp)*.22*uCl;p+=normalize(vec3(uWd.y,0.,-uWd.x)+vec3(.001))*wv*f*(.05+.08*sp)*uCl;
#endif
#ifdef CLIP
p.y=2.*uPx.z-p.y;n.y=-n.y;
#endif
vW=p;vN=n;gl_Position=uVP*vec4(p,1.);}`;
  // Drapeaux : GROUND sol à deux matières percé par le masque, MASK occlusion dessinée au sol, TURF percé par la coupe, REFL sol réfléchissant, LAMP lampes
  const FS = HEAD + FR + LIT + `in vec3 vW,vN;in vec2 vU;in vec4 vC;flat in int vL;in vec3 vR;uniform sampler2DArray uMA,uMB;uniform float uAc;uniform sampler2D uGm,uRf;uniform vec4 uMk,uGc,uRs;uniform vec3 uPc;out vec4 o;
#ifdef TRI
in vec3 vT,vTn;vec4 tri(sampler2DArray s,float l,vec3 w){return texture(s,vec3(vT.zy,l))*w.x+texture(s,vec3(vT.xz,l))*w.y+texture(s,vec3(vT.xy,l))*w.z;}
#endif
void main(){
#ifdef CLIP
if(vW.y>uPx.z+.002)discard;
#endif
#ifdef TURF
if(uCup.z>0.&&vN.y>.5&&abs(vW.y-uCup.w)<.05&&distance(vW.xz,uCup.xy)<uCup.z)discard;
#endif
vec4 mk=vec4(0.);
#ifdef MASK
vec2 mq=(vW.xz-uMk.xy)*uMk.zw;mk=texture(uGm,mq);if(max(abs(mq.x-.5),abs(mq.y-.5))>.499)mk=vec4(0.);
#endif
#ifdef GROUND
if(mk.r>.5)discard;vec2 vUu=vW.xz*uGc.z;vec4 t=texture(uMA,vec3(vUu,uGc.x)),t2=texture(uMA,vec3(vUu.yx*.23+.31,uGc.x));t.rgb*=t2.rgb*2.;
#elif defined(TRI)
vec3 tw=pow(abs(normalize(vTn)),vec3(4.));tw/=tw.x+tw.y+tw.z;vec4 t=tri(uMA,float(vL),tw);
#else
vec4 t=texture(uMA,vec3(vU,float(vL)));
#endif
#ifdef SWAY
bool leaf=vL>=LF0;if(leaf){float a=(t.a-.42)/max(fwidth(t.a),.0001)+.5;if(a<uAc)discard;t.a=a;
#ifndef DEPTH
vec3 gn=normalize(cross(dFdx(vW),dFdy(vW)));float eg=abs(dot(gn,normalize(uEye.xyz-vW)));if(eg<.3&&fract(sin(dot(gl_FragCoord.yx,vec2(12.9898,78.233)))*43758.5)>smoothstep(.04,.3,eg))discard;
#endif
}
#endif
#ifdef DEPTH
o=vec4(1.);
#else
vec3 N=normalize(vN),V=normalize(uEye.xyz-vW),L=uSun.xyz,alb=t.rgb*t.rgb*4.*vC.rgb;float ao=vC.a,s=shade(vW,N),nl=dot(N,L);vec3 c;
if(vL==GLOW){o=vec4(tone(fog(vC.rgb*(1.+5.*vR.x),vW)),1.);return;}
if(vL>=EMI){o=vec4(tone(fog(alb*(.5+4.*vR.x),vW)),1.);return;}
#ifdef SWAY
if(leaf){s=mix(.2,1.,s);float w=max(nl*.6+.4,0.),tr=pow(max(dot(-V,L),0.),3.);c=alb*ao*(amb(N)*1.5+uSunC.rgb*s*(w*.9+tr*.6));c=mix(c,vec3(.62,.7,.8)*(amb(N)+uSunC.rgb*s*max(nl,0.)),uWd.w*smoothstep(.35,.95,N.y+t.r*.3));o=vec4(tone(fog(c,vW)),clamp(t.a,0.,1.));return;}
if(vL==0){float tr=pow(max(dot(-V,L),0.),2.);c=alb*ao*(amb(vec3(0.,1.,0.))+uSunC.rgb*s*(uSun.y*.85+.12+tr*.45*ao));o=vec4(tone(fog(c,vW)),1.);return;}
#endif
if(!gl_FrontFacing&&N.y<.95)N=-N;
vec4 nm;float lay=float(vL),rr=vR.x,mt=vR.y;
#ifdef GROUND
nm=texture(uMB,vec3(vUu,uGc.x));float w=smoothstep(.36,.6,mk.g+(t.a-.5)*.5*step(.02,mk.g));alb*=.8+.5*t2.a;if(w>0.){vec4 d=texture(uMA,vec3(vW.xz*uGc.w,uGc.y));alb=mix(alb,d.rgb*d.rgb*4.*uPc,w);nm=mix(nm,texture(uMB,vec3(vW.xz*uGc.w,uGc.y)),w);t.a=mix(t.a,d.a,w);}rr=.95;
vec3 Tn=vec3(1.,0.,0.),Bn=vec3(0.,0.,1.);float k=1./(1.+dot(uEye.xyz-vW,uEye.xyz-vW)*.004);
#elif defined(TRI)
nm=tri(uMB,lay,tw);vec3 Tn=normalize(cross(N,abs(N.y)>.9?vec3(1.,0.,0.):vec3(0.,1.,0.))),Bn=cross(N,Tn);float k=1.;
#else
nm=texture(uMB,vec3(vU,lay));vec3 p1=dFdx(vW),p2=dFdy(vW);vec2 u1=dFdx(vU),u2=dFdy(vU);vec3 a=cross(p2,N),b=cross(N,p1),Tn=a*u1.x+b*u2.x,Bn=a*u1.y+b*u2.y;float k=max(dot(Tn,Tn),dot(Bn,Bn));k=k>0.?inversesqrt(k):0.;
#endif
vec3 n=nm.xyz*2.-1.;N=normalize(N+(Tn*n.x+Bn*n.y)*k);ao*=nm.a*(1.-.62*mk.b);nl=max(dot(N,L),0.);
float r=clamp(rr*(1.25-.5*t.a),.06,1.),r4=r*r*r*r;vec3 H=normalize(L+V);float nh=max(dot(N,H),0.),nv=max(dot(N,V),.001),d=nh*nh*(r4-1.)+1.,D=r4/(3.1416*d*d+1e-5),fr=pow(1.-max(dot(V,H),0.),5.),fe=pow(1.-nv,5.);

#ifndef TURF
float sn=uWd.w*smoothstep(.55,.85,N.y);alb=mix(alb,vec3(.62,.68,.76),sn);r=mix(r,.8,sn);
#endif

vec3 F0=mix(vec3(.04),alb,mt),sp=(F0+(1.-F0)*fr)*D*.25/(mix(nl,1.,r*.5)*mix(nv,1.,r*.5)+.02),R=reflect(-V,N),er=mix(uGnd.rgb*.9,mix(uFogC.rgb,uSky.rgb*1.3,smoothstep(0.,.6,R.y)),smoothstep(-.15,.1,R.y))*(1.-r*.5)*ao;
c=alb*(1.-mt)*(amb(N)*ao+uSunC.rgb*nl*s)+min(sp,vec3(8.))*uSunC.rgb*nl*s+(F0+(1.-F0)*fe*(1.-r)*(1.-r))*er;
#ifdef TURF
c+=alb*pow(1.-nv,3.)*(amb(N)+uSunC.rgb*s*.5)*.6;
#endif
if(uLn>0)c+=lamps(vW,N,V,alb*(1.-mt),r,F0)*ao;
o=vec4(tone(fog(c,vW)),1.);
#ifdef REFL
vec4 q=texture(uRf,gl_FragCoord.xy*uRs.xy+n.xy*uRs.w);float kr=clamp((uRs.z+(1.-uRs.z)*fe)*(1.-r*.6)*q.a,0.,1.);o.rgb=mix(o.rgb,max(q.rgb,o.rgb*.35),kr);
#endif
#endif
}`;
  const VQ = HEAD + 'layout(location=0) in vec2 aQ;out vec2 v;void main(){v=aQ;gl_Position=vec4(aQ,.99999,1.);}';
  // Eau : ondes, reflet du ciel et de la scène, fond visible de près
  const VW = HEAD + FR + 'layout(location=0) in vec3 aP;out vec3 vW;void main(){vW=aP;gl_Position=uVP*vec4(aP,1.);}';
  const FW = HEAD + FR + LIT + `in vec3 vW;out vec4 o;uniform sampler2D uRf,uSk;uniform sampler2DArray uMB;uniform vec4 uWc,uRs;
vec3 skyAt(vec3 d){return pow(textureLod(uSk,vec2(atan(d.x,-d.z)*.15915+.5,(asin(clamp(d.y,-1.,1.))+.17)/1.74),0.).rgb,vec3(2.2))*1.15;}
void main(){vec2 g=vW.xz;vec3 V=uEye.xyz-vW;float di=length(V);V/=di;vec2 wd=normalize(uWd.xy+vec2(.01))*uT;vec3 a=texture(uMB,vec3(g*uRs.w+wd*.05,float(RIP))).xyz*2.-1.,b=texture(uMB,vec3(g*uRs.w*.31-wd.yx*.03,float(RIP))).xyz*2.-1.;vec2 n=(a.xy*.6+b.xy)*.13/(1.+di*.03);vec3 N=normalize(vec3(n.x,1.,n.y)),R=reflect(-V,N);R.y=abs(R.y);vec3 rf=skyAt(R);
if(uRs.z>0.){vec4 q=texture(uRf,clamp(gl_FragCoord.xy*uRs.xy+n*vec2(.5,.9)*min(1.,6./di),.002,.998));rf=mix(rf,q.rgb*q.rgb,q.a);}
float fe=.05+.95*pow(1.-max(dot(N,V),0.),4.),s=shade(vW,vec3(0.,1.,0.)),ca=pow(max(0.,1.-abs(a.x*1.6+b.y*1.2)),9.)*.35;vec3 c=mix(uWc.rgb*(1.+ca*2.),uWc.rgb*.45,1.-max(dot(N,V),0.))*(amb(vec3(0.,1.,0.))+uSunC.rgb*.7*s);c=mix(c,rf,min(1.,fe));c+=uSunC.rgb*pow(max(dot(reflect(-V,normalize(vec3(n.x*1.6,1.,n.y*1.6))),uSun.xyz),0.),260.)*4.*s;o=vec4(tone(fog(c,vW)),uWc.w);}`;
  // Balle de golf alvéolée (réseau de Fibonacci)
  const VB = HEAD + FR + 'layout(location=0) in vec3 aP;uniform mat4 uM;out vec3 vO,vN,vW;void main(){vO=aP;vN=normalize(mat3(uM)*aP);vec4 p=uM*vec4(aP,1.);vW=p.xyz;gl_Position=uVP*p;}';
  const FB = HEAD + FR + LIT + `in vec3 vO,vN,vW;out vec4 o;uniform mat4 uM;uniform vec3 uTint;uniform vec4 uBl;void main(){vec3 p=normalize(vO),N=normalize(vN),V=normalize(uEye.xyz-vW);float ao=1.;vec3 alb=vec3(.88,.88,.86)*uTint;
if(uBl.x<1.){const float n=240.;float best=9.;vec3 bc=p;float i0=floor((1.-p.y)*n*.5);for(int k=-21;k<=21;k++){float i=i0+float(k);if(i<0.||i>=n)continue;float y=1.-(2.*i+1.)/n,r=sqrt(max(0.,1.-y*y)),a=i*2.39996;vec3 q=vec3(cos(a)*r,y,sin(a)*r);float d=distance(p,q);if(d<best){best=d;bc=q;}}float r=best/.104;if(r<1.){vec3 t=(p-bc)/.104,no=normalize(p-t*r*r*.0-t*.5);N=normalize(mix(normalize(mat3(uM)*no),N,uBl.x));ao=mix(.68+.32*r,1.,uBl.x);}}
float s=shade(vW,N*.5),nl=max(dot(N,uSun.xyz),0.);vec3 H=normalize(uSun.xyz+V);float fe=pow(1.-max(dot(N,V),0.),5.),gy=clamp((vW.y-uBl.y)/uBl.z,0.,1.);ao*=.45+.55*smoothstep(0.,.7,gy);
vec3 c=alb*(amb(N)*ao+uBl.w*vec3(.05,.12,.04)*(1.-gy)+uSunC.rgb*nl*s)+uSunC.rgb*s*pow(max(dot(N,H),0.),70.)*.5+fe*.3*uSky.rgb;if(uLn>0)c+=lamps(vW,N,V,alb,.25,vec3(.04))*ao;o=vec4(tone(fog(c,vW)),1.);}`;
  const FBK = (m) => HEAD + N2 + MATS[m][1] + 'in vec2 v;out vec4 o;uniform float uMd;void main(){vec2 u=v*.5+.5;float h=H(u);if(uMd<.5){o=C(u,clamp(h,0.,1.));return;}float e=1./512.;vec2 d=vec2(H(u-vec2(e,0.))-H(u+vec2(e,0.)),H(u-vec2(0.,e))-H(u+vec2(0.,e)))*' + MATS[m][0].toFixed(2) + ';o=vec4(normalize(vec3(d,1.))*.5+.5,clamp(.5+.6*h,0.,1.));}';

  /** Moteur. o = { key, layers: matières cuites, art: couches dessinées, leaves: nombre de feuillages (en dernier), extra: { nom: [vs, fs] } } */
  function engine(cv, o) {
    const gl = cv.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' }); if (!gl) return null;
    const mob = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 600, TS = mob ? 256 : 512, LAY = o.layers, NL = LAY.length + o.art.length, DEF = `#define EMI ${o.emit || 255}\n#define NO1 ${(o.nb || .02).toFixed(4)}\n#define NO2 ${((o.nb || .02) * 6).toFixed(4)}\n#define LF0 ${NL - (o.leaves || 0)}\n#define GLOW ${LAY.indexOf('glow')}\n#define RIP ${Math.max(0, LAY.indexOf('ripple'))}\n#define BK0 ${LAY.indexOf(o.fixed || 'bark') < 0 ? 99 : LAY.indexOf(o.fixed || 'bark')}\n#define BK1 ${LAY.indexOf(o.fixed || 'bark')}\n`;
    const QS = [{ s: .7, px: 6e5, sh: 1024, gr: 0, rf: 0 }, { s: 1, px: 1.1e6, sh: 1024, gr: .35, rf: 0 }, { s: 1.5, px: 1.9e6, sh: 2048, gr: .7, rf: .4 }, { s: 2, px: 3.6e6, sh: 2048, gr: 1, rf: .5 }];
    let lost = false, ext = {}, prg = {}, tex = {}, fbo = {}, w = null, quad = null, ubo = null, bound = [], dirty = true, q = mob ? 2 : 3, lamps = null; const fr = new Float32Array(FRN), all = [], ID = K.ID;
    const Z = { n: 0, s: 0, skip: 30, big: 0, from: -1, avg: 0, lock: false, t: 0 }; try { const v = sessionStorage.getItem(o.key + ':q'); if (v) { q = Math.max(0, Math.min(3, parseInt(v, 10) || 0)); Z.lock = v[1] === '!'; } } catch (e) { /* stockage indisponible */ }
    const Q = () => QS[q];
    function up(m) {
      if (m.inst) { m.b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, m.b); gl.bufferData(gl.ARRAY_BUFFER, m.v, gl.DYNAMIC_DRAW); return; }
      m.va = gl.createVertexArray(); gl.bindVertexArray(m.va); m.b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, m.b); gl.bufferData(gl.ARRAY_BUFFER, m.v, m.dyn ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
      if (m.fmt) { let of = 0; const st = m.fmt.reduce((a, b) => a + b, 0) * 4; m.fmt.forEach((n, a) => { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, n, gl.FLOAT, false, st, of); of += n * 4; }); }
      else { for (const [a, n, t, nr, of] of [[0, 3, gl.FLOAT, false, 0], [1, 3, gl.BYTE, true, 12], [2, 2, gl.FLOAT, false, 16], [3, 4, gl.UNSIGNED_BYTE, true, 24], [4, 4, gl.UNSIGNED_BYTE, true, 28]]) { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, n, t, nr, 32, of); } if (m.sk) { m.sb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, m.sb); gl.bufferData(gl.ARRAY_BUFFER, m.sk, gl.STATIC_DRAW); gl.enableVertexAttribArray(7); gl.vertexAttribPointer(7, 3, gl.FLOAT, false, 12, 0); } }
      if (m.i) { m.e = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.i, gl.STATIC_DRAW); } gl.bindVertexArray(null);
    }
    const mesh = (d, x) => { const m = Object.assign({}, d, x); all.push(m); up(m); return m; };
    const inst = (v) => { const s = { v, n: v.length / 8, inst: true }; all.push(s); up(s); return s; };
    function drop(m) { if (!m) return; const k = all.indexOf(m); if (k >= 0) all.splice(k, 1); if (m.va) gl.deleteVertexArray(m.va); gl.deleteBuffer(m.b); if (m.e) gl.deleteBuffer(m.e); if (m.sb) gl.deleteBuffer(m.sb); }
    function program(vs, fs) {
      const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); gl.deleteShader(h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
      const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; i < n; i++) { const k = gl.getActiveUniform(p, i).name, l = gl.getUniformLocation(p, k); if (l) u[k.replace('[0]', '')] = l; } const bi = gl.getUniformBlockIndex(p, 'Fr'); if (bi !== gl.INVALID_INDEX) gl.uniformBlockBinding(p, bi, 0); return { p, u };
    }
    const SRC = Object.assign({ obj: [VS, FS], wat: [VW, FW], bg: [VQ, FBG], ball: [VB, FB] }, o.extra || {});
    const defs = (s, l) => s.replace('#version 300 es\n', '#version 300 es\n' + DEF + l.map((x) => `#define ${x}\n`).join(''));
    const bind = (u, t, k = gl.TEXTURE_2D) => { if (bound[u] === t) return; bound[u] = t; gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(k, t); };
    const S0 = { uShN: 0, uShF: 1, uMA: 2, uMB: 3, uGm: 4, uRf: 5, uSk: 6, uTx: 6 };
    const use = (k, fl = []) => {
      const id = k + ':' + fl.join(), p = prg[id] || (prg[id] = program(defs(SRC[k][0], fl), defs(SRC[k][1], fl))); gl.useProgram(p.p);
      if (!p.init) { p.init = 1; for (const n in S0) if (p.u[n]) gl.uniform1i(p.u[n], S0[n]); if (p.u.uAc) gl.uniform1f(p.u.uAc, ext.aa ? .02 : .5); if (p.u.uCl) gl.uniform1f(p.u.uCl, o.cloth || 1); }
      if (p.u.uLn && p.lv !== lamps) { p.lv = lamps; const n = lamps ? lamps.length : 0; gl.uniform1i(p.u.uLn, n); if (n) { gl.uniform4fv(p.u.uLp, lamps.flatMap((l) => l.p)); gl.uniform3fv(p.u.uLc, lamps.flatMap((l) => l.c)); } }
      if (w && p.wv !== w) { p.wv = w; const G = w.o.ground; if (p.u.uMk) gl.uniform4fv(p.u.uMk, w.mk || [0, 0, 0, 0]); if (p.u.uGc && G) gl.uniform4f(p.u.uGc, LAY.indexOf(G.a), LAY.indexOf(G.b || G.a), G.s || .5, G.sb || .8); if (p.u.uPc && G) gl.uniform3fv(p.u.uPc, G.pc || [1, 1, 1]); }
      return p;
    };
    const fresh = (k = gl.TEXTURE_2D) => { const t = gl.createTexture(); bound[15] = null; bind(15, t, k); return t; };
    const par = (k, x) => { for (const n in x) gl.texParameteri(k, gl[n], gl[x[n]]); };
    const aniso = (k) => { if (ext.an) gl.texParameterf(k, ext.an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(mob ? 4 : 8, gl.getParameter(ext.an.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); };
    const CLAMP = { TEXTURE_WRAP_S: 'CLAMP_TO_EDGE', TEXTURE_WRAP_T: 'CLAMP_TO_EDGE' }, LINE = { TEXTURE_MIN_FILTER: 'LINEAR', TEXTURE_MAG_FILTER: 'LINEAR' };
    function depthT(n) { const t = fresh(); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, n, n); par(gl.TEXTURE_2D, Object.assign({ TEXTURE_COMPARE_MODE: 'COMPARE_REF_TO_TEXTURE', TEXTURE_COMPARE_FUNC: 'LEQUAL' }, LINE, CLAMP)); const b = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, b); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return { t, b, n }; }
    const dropF = (k) => { const f = fbo[k]; if (!f) return; gl.deleteTexture(f.t); gl.deleteFramebuffer(f.b); if (f.r) gl.deleteRenderbuffer(f.r); fbo[k] = null; };
    function fill() { gl.bindVertexArray(quad.va); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    const layer = (d, l) => {   // couche dessinée au canvas 2D
      const c = document.createElement('canvas'); c.width = c.height = TS; const g = c.getContext('2d', { willReadFrequently: true }); g.save(); g.scale(TS / 512, TS / 512); d.draw(g); g.restore(); const px = g.getImageData(0, 0, TS, TS).data; if (d.edge) for (let i = 0; i < px.length; i += 4) if (px[i + 3] < 10) { px[i] = d.edge[0]; px[i + 1] = d.edge[1]; px[i + 2] = d.edge[2]; }
      const fl = new Uint8Array(px.length); for (let y = 0; y < TS; y++) fl.set(px.subarray((TS - 1 - y) * TS * 4, (TS - y) * TS * 4), y * TS * 4); const nm = new Uint8Array(TS * TS * 4); for (let i = 0; i < nm.length; i += 4) { nm[i] = nm[i + 1] = 128; nm[i + 2] = nm[i + 3] = 255; }
      [fl, nm].forEach((a, k) => { bound[15] = null; bind(15, tex.O[k], gl.TEXTURE_2D_ARRAY); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, l, TS, TS, 1, gl.RGBA, gl.UNSIGNED_BYTE, a); });
    };
    function mips() { for (const t of tex.O) { bound[15] = null; bind(15, t, gl.TEXTURE_2D_ARRAY); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); } }
    function bake() {
      const A = gl.TEXTURE_2D_ARRAY, fb = gl.createFramebuffer(); tex.O = [0, 1].map(() => { const t = fresh(A); gl.texStorage3D(A, Math.log2(TS) + 1, gl.RGBA8, TS, TS, NL); par(A, { TEXTURE_MIN_FILTER: 'LINEAR_MIPMAP_LINEAR', TEXTURE_MAG_FILTER: 'LINEAR', TEXTURE_WRAP_S: 'REPEAT', TEXTURE_WRAP_T: 'REPEAT' }); aniso(A); return t; });
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.viewport(0, 0, TS, TS); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      LAY.forEach((m, l) => { const p = program(VQ, FBK(MATS[m] ? m : 'flat')); gl.useProgram(p.p); tex.O.forEach((t, k) => { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, t, 0, l); gl.uniform1f(p.u.uMd, k); fill(); }); gl.deleteProgram(p.p); });
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); gl.enable(gl.DEPTH_TEST); o.art.forEach((d, j) => layer(d, LAY.length + j)); mips();
    }
    function init() {
      ext = { an: gl.getExtension('EXT_texture_filter_anisotropic'), aa: gl.getParameter(gl.SAMPLES) > 1 }; prg = {}; tex = {}; fbo = {}; bound = []; dirty = true;
      ubo = gl.createBuffer(); gl.bindBuffer(gl.UNIFORM_BUFFER, ubo); gl.bufferData(gl.UNIFORM_BUFFER, FRN * 4, gl.DYNAMIC_DRAW); gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, ubo); gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    }
    init(); quad = mesh({ v: new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), fmt: [2] }); bake();
    const BALL = (() => { const v = [], i = [], a = 22, b = 30; for (let y = 0; y <= a; y++) for (let x = 0; x <= b; x++) { const f = y / a * Math.PI, t = x / b * TAU; v.push(Math.sin(f) * Math.cos(t), Math.cos(f), Math.sin(f) * Math.sin(t)); } for (let y = 0; y < a; y++) for (let x = 0; x < b; x++) { const p = y * (b + 1) + x, r = p + b + 1; i.push(p, p + 1, r, p + 1, r + 1, r); } return mesh({ v: new Float32Array(v), i: new Uint32Array(i), fmt: [3] }); })();
    const draw = (m, n) => { gl.bindVertexArray(m.va); if (n) gl.drawElementsInstanced(gl.TRIANGLES, m.i.length, gl.UNSIGNED_INT, 0, n); else gl.drawElements(gl.TRIANGLES, m.i.length, gl.UNSIGNED_INT, 0); };
    const drawI = (m, s, n) => { if (!n) return; gl.bindVertexArray(m.va); gl.bindBuffer(gl.ARRAY_BUFFER, s.b); for (const a of [5, 6]) { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 4, gl.FLOAT, false, 32, (a - 5) * 16); gl.vertexAttribDivisor(a, 1); } gl.drawElementsInstanced(gl.TRIANGLES, m.i.length, gl.UNSIGNED_INT, 0, n); };
    const put = (a, v) => fr.set(v, a);
    function frameU(VP, eye) { put(0, VP); put(48, [eye[0], eye[1], eye[2], w.o.light.exp || .7]); gl.bindBuffer(gl.UNIFORM_BUFFER, ubo); gl.bufferSubData(gl.UNIFORM_BUFFER, 0, fr); }
    function skyBake() {
      const l = w.o.light, id = l.zenith ? [l.dir, l.zenith, l.mid, l.fogC, l.clouds].join() : ''; if (tex.sky && tex.skyId === id) return; if (tex.sky) gl.deleteTexture(tex.sky); tex.sky = null; tex.skyId = id; if (!id) return; const N = mob ? 1024 : 2048, t = fresh(), p = program(VQ, FSKY), fb = gl.createFramebuffer(); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, N, N / 2); par(gl.TEXTURE_2D, Object.assign({}, LINE, { TEXTURE_WRAP_S: 'REPEAT', TEXTURE_WRAP_T: 'CLAMP_TO_EDGE' })); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      gl.useProgram(p.p); for (const [n, v] of [['uS', l.dir], ['uZen', l.zenith], ['uMid', l.mid], ['uFc', l.fogC], ['uFs', l.fogS], ['uSc', l.sun], ['uCl', l.cloud]]) if (p.u[n]) gl.uniform3fv(p.u[n], v); gl.uniform4fv(p.u.uK, l.clouds); gl.viewport(0, 0, N, N / 2); gl.disable(gl.DEPTH_TEST); fill(); gl.enable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); gl.deleteProgram(p.p); tex.sky = t;
    }
    function maskT() {
      const m = w.o.mask; if (tex.mask) gl.deleteTexture(tex.mask); tex.mask = null; w.mk = null; if (!m) return; const t = fresh(); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, m.cv); gl.generateMipmap(gl.TEXTURE_2D); par(gl.TEXTURE_2D, Object.assign({}, CLAMP, { TEXTURE_MIN_FILTER: 'LINEAR_MIPMAP_LINEAR', TEXTURE_MAG_FILTER: 'LINEAR' })); aniso(gl.TEXTURE_2D); tex.mask = t; w.mk = [m.x, m.z, 1 / m.w, 1 / m.h];
    }
    /** W = { light, statics: [{ d: maillage, f: drapeaux }], ground, trees: [{ m, v, sh }], grass: { m, v }, mask, water: { d, c, s }, mirror: hauteur, far: demi-côté, lamps, snow } */
    function load(W) {
      if (w) w.own.forEach(drop); w = { o: W, own: [] }; const own = (m) => { w.own.push(m); return m; }; bound = [];
      w.st = W.statics.map((s) => ({ m: own(mesh(s.d)), f: s.f || [], ns: s.ns, M: s.M })); w.gr = W.ground ? own(mesh(W.ground.d)) : null; w.trees = (W.trees || []).filter((t) => t.v.length).map((t) => ({ m: own(mesh(t.m)), s: own(inst(t.v)), n: t.v.length / 8, sh: t.sh })); w.grass = W.grass ? { m: own(mesh(W.grass.m)), s: own(inst(W.grass.v)), n: W.grass.v.length / 8 } : null; w.wat = W.water ? own(mesh(W.water.d)) : null; lamps = W.lamps || null;
      skyBake(); maskT(); const l = W.light; put(52, [...l.dir, 0]); put(56, [...l.sun, 0]); put(60, [...l.sky, 0]); put(64, [...l.ground, 0]); put(68, [...l.fogC, 0]); put(72, [...l.fogS, 0]); dirty = true;
    }
    const sunBox = (c, r, d) => { const L = w.o.light.dir, a = axes([-L[0], -L[1], -L[2]]); return mul(ortho(r, r, d), view(c, a.F, a.R, a.U)); };
    function bindAll() { bind(0, fbo.n.t); bind(1, fbo.f.t); bind(2, tex.O[0], gl.TEXTURE_2D_ARRAY); bind(3, tex.O[1], gl.TEXTURE_2D_ARRAY); bind(4, tex.mask); bind(6, tex.sky); }
    const ONE = [1, 1, 1];
    function items(L, fl) { for (const i of L) { if (i.hide) continue; const f = (i.skin ? ['SKIN'] : []).concat(i.cloth ? ['CLOTH'] : [], i.f && !fl.includes('DEPTH') ? i.f : [], fl), p = use('obj', f); gl.uniformMatrix4fv(p.u.uM, false, i.M || ID); if (p.u.uTint) gl.uniform3fv(p.u.uTint, i.tint || ONE); if (p.u.uTs) gl.uniform1f(p.u.uTs, i.ts || 3); if (i.skin) gl.uniformMatrix4fv(p.u.uBn, false, i.skin); if (p.u.uRs) gl.uniform4f(p.u.uRs, 1 / cv.width, 1 / cv.height, fbo.ok ? i.rf || .2 : 0, i.rn || .01); draw(i.m); } }
    function statics(fl) { const dp = fl.includes('DEPTH'); for (const s of w.st) { if (dp && s.ns || s.f.includes('REFL') && fl.includes('CLIP')) continue; const p = use('obj', (dp ? [] : s.f).concat(fl)); gl.uniformMatrix4fv(p.u.uM, false, s.M || ID); if (p.u.uTint) gl.uniform3fv(p.u.uTint, ONE); if (p.u.uRs) gl.uniform4f(p.u.uRs, 1 / cv.width, 1 / cv.height, fbo.ok ? w.o.rf || .2 : 0, w.o.rn || .01); draw(s.m); } }
    function trees(fl) { if (!w.trees.length) return; use('obj', ['INST', 'SWAY'].concat(fl)); for (const t of w.trees) if (!fl.includes('DEPTH') || t.sh !== false) drawI(t.m, t.s, t.n); }
    function shadowPass(f, VP, fn) { gl.bindFramebuffer(gl.FRAMEBUFFER, f.b); gl.viewport(0, 0, f.n, f.n); gl.clear(gl.DEPTH_BUFFER_BIT); bound[0] = bound[1] = null; for (const u of [0, 1]) { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, null); } frameU(VP, [0, 0, 0]); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 3); fn(); gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
    function balls(L, d0) { if (!L || !L.length) return; if (d0) { const p = use('obj', ['DEPTH', 'BALLD']); for (const b of L) { gl.uniformMatrix4fv(p.u.uM, false, b.M); draw(BALL); } return; } const p = use('ball'); for (const b of L) { gl.uniformMatrix4fv(p.u.uM, false, b.M); gl.uniform3fv(p.u.uTint, b.tint || ONE); gl.uniform4f(p.u.uBl, b.lod || 0, b.y || 0, b.r || .1, b.g || 0); draw(BALL); } }
    /** Qualité adaptative : baisse par paliers, revient au départ si ce n'est pas le GPU qui limite. */
    function adapt() {
      const now = performance.now(); let ms = now - Z.t; Z.t = now; if (Z.lock || document.hidden) return; if (ms > 250) { if (++Z.big < 3) return; ms = 250; } else Z.big = 0;
      if (Z.skip > 0) { Z.skip -= Math.max(1, ms / 25); return; } Z.s += ms; if (++Z.n < 50 && (Z.s < 1300 || Z.n < 5)) return; const a = Z.s / Z.n; Z.n = Z.s = 0; if (a < 21) { Z.from = -1; return; }
      if (Z.from < 0) { Z.from = q; Z.avg = a; } if (q > 0) setQ(q - (a > 60 ? 2 : 1)); else { Z.lock = true; if (a > Z.avg * .9 && a < 36) setQ(Z.from); } Z.skip = 12; try { sessionStorage.setItem(o.key + ':q', String(q)); } catch (e) { /* ok */ }
    }
    function setQ(n) { q = Math.max(0, Math.min(3, n)); dropF('n'); dropF('r'); bound = []; E.resize(); }
    const E = {
      gl, mob, mesh, inst, drop, load, use, bind, draw, layer(d, j) { layer(d, LAY.length + j); mips(); }, get lost() { return lost; }, get q() { return q; }, setQ,
      resize() { const W = cv.clientWidth, H = cv.clientHeight; if (!W || !H) return; const s = Math.min(window.devicePixelRatio || 1, Q().s, Math.sqrt(Q().px / (W * H))) * (q === 0 && (window.devicePixelRatio || 1) <= 1 ? .7 : 1), a = Math.max(2, Math.round(W * s)), b = Math.max(2, Math.round(H * s)); if (a !== cv.width || b !== cv.height) { cv.width = a; cv.height = b; dropF('r'); } },
      dyn(m, v) { gl.bindBuffer(gl.ARRAY_BUFFER, m.b); gl.bufferData(gl.ARRAY_BUFFER, v, gl.DYNAMIC_DRAW); m.v = v; },
      /** S = { t, eye, F, R, U, th, near, wind, focus, sr, items, balls, cup, after(E, VP) } */
      frame(S) {
        if (lost || !w) return; adapt(); const asp = cv.width / cv.height, l = w.o.light, W = w.o; if (!fbo.n) fbo.n = depthT(Q().sh); if (!fbo.f) fbo.f = depthT(2048);
        const wd = S.wind || [1.2, .5]; put(76, S.cup || [0, 0, 0, 0]); put(80, [wd[0], wd[1], S.t % 3600, W.snow || 0]); put(84, [1 / fbo.n.n, 1 / fbo.f.n, W.mirror || 0, l.fog]); gl.colorMask(true, true, true, true);
        if (dirty) { const R = W.far || 40, SF = sunBox(W.mid || [0, 0, 0], R, R * 2.2); put(32, SF); bindAll(); shadowPass(fbo.f, SF, () => { statics(['DEPTH']); trees(['DEPTH']); }); dirty = false; }
        const r = S.sr || 9, f = S.focus, tx = 2 * r / fbo.n.n, L = axes([-l.dir[0], -l.dir[1], -l.dir[2]]), a = Math.round(dot(f, L.R) / tx) * tx, b = Math.round(dot(f, L.U) / tx) * tx, d = dot(f, L.F), c = [0, 1, 2].map((i) => L.R[i] * a + L.U[i] * b + L.F[i] * d), SN = sunBox(c, r, W.depth || 40); put(16, SN);
        shadowPass(fbo.n, SN, () => { bind(2, tex.O[0], gl.TEXTURE_2D_ARRAY); bind(3, tex.O[1], gl.TEXTURE_2D_ARRAY); statics(['DEPTH']); trees(['DEPTH']); items(S.items.filter((i) => !i.ns), ['DEPTH']); balls(S.balls, true); }); bindAll();
        const V = view(S.eye, S.F, S.R, S.U), PJ = persp(S.th, asp, S.near || .08, 900), VP = (PJ[9] -= S.oy || 0, mul(PJ, V)); fbo.ok = false; E.vp = VP;
        if (Q().rf && W.mirror !== undefined && S.eye[1] > W.mirror) {
          if (!fbo.r) { const n = Math.ceil(cv.width * Q().rf), h = Math.ceil(cv.height * Q().rf), t = fresh(); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, n, h); par(gl.TEXTURE_2D, Object.assign({}, LINE, CLAMP)); const fb = gl.createFramebuffer(), rb = gl.createRenderbuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, n, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb); fbo.r = { t, b: fb, r: rb, w: n, h }; }
          bound[5] = null; gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, null); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo.r.b); gl.viewport(0, 0, fbo.r.w, fbo.r.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); frameU(VP, S.eye); items(S.items.filter((i) => !i.nr), ['CLIP']); statics(['CLIP']); trees(['CLIP']); if (S.mirror) S.mirror(E); gl.bindFramebuffer(gl.FRAMEBUFFER, null); bind(5, fbo.r.t); fbo.ok = true;
        }
        gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(...(W.clear || l.fogC), 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); frameU(VP, S.eye);
        items(S.items, []); balls(S.balls); statics([]); if (w.gr) { const p = use('obj', w.mk ? ['MASK', 'GROUND'] : ['GROUND']); gl.uniformMatrix4fv(p.u.uM, false, ID); gl.uniform3fv(p.u.uTint, ONE); draw(w.gr); }
        if (w.grass && Q().gr) { use('obj', ['INST', 'SWAY']); drawI(w.grass.m, w.grass.s, Math.floor(w.grass.n * Q().gr)); }
        if (ext.aa) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); trees([]); if (ext.aa) gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
        if (tex.sky) { const p = use('bg'); gl.depthFunc(gl.LEQUAL); gl.depthMask(false); gl.uniform3fv(p.u.uF, S.F); gl.uniform3fv(p.u.uR, S.R); gl.uniform3fv(p.u.uU, S.U); gl.uniform2f(p.u.uTh, S.th * asp, S.th); fill(); gl.depthMask(true); gl.depthFunc(gl.LESS); }
        if (w.wat) { const p = use('wat'); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.uniform4fv(p.u.uWc, W.water.c); gl.uniform4f(p.u.uRs, 1 / cv.width, 1 / cv.height, fbo.ok ? 1 : 0, W.water.s || .6); draw(w.wat); gl.disable(gl.BLEND); }
        if (S.after) S.after(E, VP); gl.bindVertexArray(null);
      },
    };
    cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; });
    cv.addEventListener('webglcontextrestored', () => { init(); all.forEach(up); bake(); lost = false; if (w) { skyBake(); maskT(); } E.resize(); if (o.onRestore) o.onRestore(); });
    E.resize(); return E;
  }
  /** Caméra : regarde de e vers t, champ vertical f (rad). */
  const camera = (e, t, f, roll) => { const a = axes([t[0] - e[0], t[1] - e[1], t[2] - e[2]]); return { eye: e, F: a.F, R: a.R, U: a.U, th: Math.tan(f / 2) }; };
  const FSKY = HEAD + N2 + `in vec2 v;out vec4 o;uniform vec3 uS,uZen,uMid,uFc,uFs,uSc,uCl;uniform vec4 uK;vec3 tone(vec3 c){c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(.4545));}
float dn(vec2 p){return fb(p,vec2(4096.))*.75+fb(p*3.7+9.,vec2(4096.))*.25;}
void main(){float az=v.x*3.14159,el=(v.y*.5+.5)*1.74-.17;vec3 d=vec3(sin(az)*cos(el),sin(el),-cos(az)*cos(el));float y=max(d.y,0.),sd=max(dot(d,uS),0.);vec3 hz=mix(uFc,uFs,pow(sd,6.)),c=mix(hz,uMid,smoothstep(0.,.2,y));c=mix(c,uZen,smoothstep(.1,.8,y));c+=uSc*(pow(sd,1400.)*9.+pow(sd,70.)*.16+pow(sd,9.)*.07);
if(d.y>.004){vec2 p=d.xz/(d.y+.14)*uK.x+uK.yz+400.;vec2 q=vec2(fb(p*.5,vec2(4096.)),fb(p*.5+31.,vec2(4096.)))*.7;float w=dn(p+q),a=smoothstep(uK.w,uK.w+.22,w),l=dn(p+normalize(uS.xz+vec2(.001))*.17+q),li=clamp(.64+(w-l)*3.2,.22,1.25);vec3 cc=mix(uCl*.6+uMid*.22,uCl*1.12,li)+uSc*pow(sd,10.)*.3*(1.-a*.6);cc=mix(hz,cc,smoothstep(0.,.17,d.y));c=mix(c,cc,a*smoothstep(.01,.12,d.y)*.94);}o=vec4(tone(c),1.);}`;
  const FBG = HEAD + 'in vec2 v;out vec4 o;uniform sampler2D uTx;uniform vec3 uF,uR,uU;uniform vec2 uTh;void main(){vec3 d=normalize(uF+uR*v.x*uTh.x+uU*v.y*uTh.y);vec2 q=vec2(atan(d.x,-d.z)*.15915+.5,(asin(clamp(d.y,-1.,1.))+.17)/1.74);vec3 c=textureLod(uTx,vec2(q.x,clamp(q.y,.002,.998)),0.).rgb;o=vec4(c+(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5)-.5)/255.,1.);}';
  const LAY = ['flat', 'glow', 'wood', 'planks', 'stone', 'plaster', 'cloth', 'metal', 'sisal', 'cuir', 'brique', 'coil'], L = { flat: 0, glow: 1, wood: 2, planks: 3, stone: 4, plaster: 5, cloth: 6, metal: 7, sisal: 8, cuir: 9, brique: 10, coil: 11, ardoise: 12, affiche: 13 };
  const mat = (b, l, r = .8, m = 0, w = 0) => { b.M = [L[l], r, m, w]; return b; }, add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  const ARTS = () => [
    { draw(g) { g.fillStyle = '#20302b'; g.fillRect(0, 0, 512, 512); const r = rng(4); for (let i = 0; i < 260; i++) { g.strokeStyle = `rgba(220,230,225,${r() * .05})`; g.lineWidth = 6 + r() * 22; g.beginPath(); const x = r() * 512, y = r() * 512; g.moveTo(x, y); g.lineTo(x + (r() - .5) * 160, y + (r() - .5) * 60); g.stroke(); } g.save(); g.scale(1, .625); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(242,240,228,.92)'; g.font = '700 74px "Comic Sans MS", "Segoe Print", cursive'; g.fillText('SCORE', 256, 78); g.strokeStyle = 'rgba(242,240,228,.75)'; g.lineWidth = 5; g.beginPath(); g.moveTo(40, 130); g.lineTo(472, 134); g.moveTo(256, 140); g.lineTo(254, 780); g.stroke(); g.font = '600 66px "Comic Sans MS", "Segoe Print", cursive'; const A = ['60', '45', '26', '100', '41'], Q = ['57', '60', '19', '85', '36']; for (let i = 0; i < 5; i++) { g.fillStyle = 'rgba(242,240,228,.88)'; g.fillText(A[i], 148, 210 + i * 104); g.fillStyle = 'rgba(255,206,120,.88)'; g.fillText(Q[i], 364, 210 + i * 104); } g.strokeStyle = 'rgba(255,120,100,.8)'; g.beginPath(); g.moveTo(84, 742); g.lineTo(212, 738); g.stroke(); g.restore(); } },
    { draw(g) { const v = g.createLinearGradient(0, 0, 0, 512); v.addColorStop(0, '#f1e3c2'); v.addColorStop(1, '#dcc291'); g.fillStyle = v; g.fillRect(0, 0, 512, 512); g.save(); g.scale(1, .7); g.translate(256, 300); for (const [r, c] of [[190, '#1f1a17'], [168, '#b6202a'], [140, '#f1e3c2'], [112, '#1e6b45'], [84, '#f1e3c2'], [56, '#b6202a'], [26, '#1f1a17']]) { g.fillStyle = c; g.beginPath(); g.arc(0, 0, r, 0, 6.2832); g.fill(); } g.restore(); g.save(); g.scale(1, .7); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#1f1a17'; g.font = '800 64px Georgia, serif'; g.fillText('REPLAY', 256, 566); g.fillText('GAMES', 256, 634); g.strokeStyle = '#b6202a'; g.lineWidth = 8; g.strokeRect(20, 20, 472, 690); g.restore(); } },
  ];
  // ── Salle de jeu ── tout est mesuré depuis le centre de la cible (hauteur YC, profondeur ZB)
  const BR = .17, YC = 1.73, ZB = 2.37, NR = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5], DEG = Math.PI / 180;
  const RED = [.84, .10, .13], GRN = [.08, .56, .30], CREAM = [.95, .87, .68], DARK = [.17, .15, .14], RUB = [.14, .13, .13], WIRE = [.86, .87, .90], OAK = [.66, .44, .28];
  const TH = {   // mur : matière, teinte, tuiles/m, lambris, lumière
    1: { m: 'planks', c: [.15, .31, .23], s: 1.5, p: [.46, .30, .19] }, 2: { m: 'brique', c: [.70, .36, .28], s: 1.9, p: [.40, .27, .18] }, 3: { m: 'plaster', c: [.24, .36, .50], s: .8, p: [.62, .44, .30] }, 4: { m: 'planks', c: [.62, .44, .30], s: 1.4, p: [.34, .22, .15] }, 5: { m: 'brique', c: [.72, .69, .64], s: 1.9, p: [.44, .31, .21] },
    6: { m: 'stone', c: [.55, .51, .46], s: 1.5, p: [.36, .25, .17] }, 7: { m: 'plaster', c: [.52, .20, .22], s: .8, p: [.50, .34, .23] }, 8: { m: 'planks', c: [.40, .42, .45], s: 1.3, p: [.28, .22, .19] }, 9: { m: 'brique', c: [.40, .42, .46], s: 1.9, p: [.52, .37, .25] }, 10: { m: 'planks', c: [.50, .34, .23], s: 1.1, p: [.30, .20, .14] },
  };
  const GL = [
    [[[.2, 0], [.8, 0], [1, .25], [1, 1.75], [.8, 2], [.2, 2], [0, 1.75], [0, .25], [.2, 0]]], [[[.15, 1.65], [.55, 2], [.55, 0]], [[.15, 0], [.95, 0]]], [[[0, 1.7], [.25, 2], [.75, 2], [1, 1.75], [1, 1.25], [0, 0], [1, 0]]], [[[0, 1.8], [.2, 2], [.8, 2], [1, 1.8], [1, 1.25], [.75, 1], [.35, 1]], [[.75, 1], [1, .75], [1, .2], [.8, 0], [.2, 0], [0, .2]]], [[[.75, 0], [.75, 2], [0, .6], [1, .6]]],
    [[[1, 2], [.1, 2], [0, 1.05], [.7, 1.2], [1, .9], [1, .25], [.8, 0], [.2, 0], [0, .2]]], [[[.9, 2], [.3, 2], [0, 1.6], [0, .25], [.2, 0], [.8, 0], [1, .25], [1, .8], [.8, 1.05], [.2, 1.05], [0, .8]]], [[[0, 2], [1, 2], [.35, 0]]], [[[.2, 1], [0, 1.25], [0, 1.75], [.2, 2], [.8, 2], [1, 1.75], [1, 1.25], [.8, 1], [.2, 1]], [[.2, 1], [0, .75], [0, .25], [.2, 0], [.8, 0], [1, .25], [1, .75], [.8, 1]]], [[[.1, 0], [.7, 0], [1, .4], [1, 1.75], [.8, 2], [.2, 2], [0, 1.75], [0, 1.2], [.2, .95], [.8, .95], [1, 1.2]]],
  ];
  const FWD = [0, 0, -1], P3 = (u, v, d) => [-u, v, -d], pol = (r, a, d) => P3(r * BR * Math.sin(a), r * BR * Math.cos(a), d);   // u vers la droite du joueur, d vers lui
  /** Cible complète, centrée sur l'origine, face vers −z. */
  function boardMesh() {
    const b = B(), sec = (r0, r1, a0, a1, c, n) => { for (let i = 0; i < n; i++) { const p = lerp(a0, a1, i / n), q = lerp(a0, a1, (i + 1) / n), P = [pol(r0, p, 0), pol(r1, p, 0), pol(r1, q, 0), pol(r0, q, 0)]; face(b, FWD, P, P.map((v) => [v[0] * 7, v[1] * 7]), c, r1 <= 1 ? 1 : [1, .8, .8, 1]); } }, ring = (r, w, d, n = 96) => tube(b, Array.from({ length: n + 1 }, (x, i) => pol(r, i / n * TAU, d)), w, 5, WIRE, [1, 40]), rev = (pf, c, m, ro, n = 96, us = 18) => { mat(b, m, ro); surf(b, n, pf.length - 1, (i, j) => pol(pf[j][0], i / n * TAU, pf[j][1]), { wrap: true, sg: 1, c, uv: (i, j) => [j * .12, i / n * us] }); };
    mat(b, 'sisal', .92); for (let i = 0; i < 20; i++) { const k = i % 2 === 0, a0 = (i * 18 - 9) * DEG, a1 = a0 + 18 * DEG; for (const [r0, r1, m] of [[.094, .582, 0], [.582, .629, 1], [.629, .953, 0], [.953, 1, 1]]) sec(r0, r1, a0, a1, m ? (k ? RED : GRN) : k ? DARK : CREAM, 4); } sec(0, .037, 0, TAU, RED, 24); sec(.037, .094, 0, TAU, GRN, 32); mat(b, 'cuir', .7); sec(1, 1.38, 0, TAU, RUB, 80);
    // Grillage, cercles et chiffres en fil d'acier
    mat(b, 'metal', .3, .85); for (const r of [.037, .094, .582, .629, .953, 1]) ring(r, r < .1 ? .0011 : .00095, .0008, r < .1 ? 36 : 96); for (let i = 0; i < 20; i++) { const a = (i * 18 - 9) * DEG; tube(b, [pol(.094, a, .0008), pol(1.0, a, .0008)], .00095, 5, WIRE, [1, 40]); } ring(1.03, .0013, .0014); ring(1.335, .0013, .0014);
    NR.forEach((n, i) => { const a = i * 18 * DEG, cu = 1.18 * BR * Math.sin(a), cv = 1.18 * BR * Math.cos(a), h = .185 * BR, w = h * .52, gp = w * .3, s = String(n), tw = s.length * w + (s.length - 1) * gp; [...s].forEach((ch, k) => { const ox = cu - tw / 2 + k * (w + gp), oy = cv - h / 2; for (const l of GL[+ch]) tube(b, l.map((p) => P3(ox + p[0] * w, oy + p[1] * h / 2, .0024)), .0023, 6, WIRE, [1, 40]); }); });
    rev([[1.38, .001], [1.40, .007], [1.44, .010], [1.66, .010], [1.73, .007], [1.76, 0], [1.76, -.034]], OAK, 'wood', .5, 96, 5); rev([[1.375, .004], [1.40, .0085], [1.425, .0045]], [.92, .74, .38], 'metal', .3); mat(b, 'flat', .9); { const P = []; for (let i = 0; i < 48; i++) { const p = i / 48 * TAU, q = (i + 1) / 48 * TAU; face(b, [0, 0, 1], [pol(0, 0, -.034), pol(1.76, p, -.034), pol(1.76, q, -.034), pol(1.76, q, -.034)], [[0, 0], [1, 0], [1, 1], [0, 1]], [.2, .16, .13]); } }
    return fin(b);
  }
  /** Fléchette : pointe à l'origine, corps vers −x. */
  function dartMesh() {
    const b = B(), rv = (pf, c, m, ro, k, n = 14) => { mat(b, m, ro, k); surf(b, n, pf.length - 1, (i, j) => { const t = i / n * TAU; return [pf[j][0], pf[j][1] * Math.cos(t), pf[j][1] * Math.sin(t)]; }, { wrap: true, sg: 1, c, uv: (i, j) => [i / n, pf[j][0] * 30] }); };
    rv([[0, .0001], [-.026, .0011], [-.030, .0012], [-.032, .0021]], [.86, .87, .9], 'metal', .22, .95); const g = [[-.032, .0021], [-.036, .0034]]; for (let i = 0; i < 11; i++) { const x = -.037 - i * .0031, r = .0036 + .0004 * Math.sin(i / 10 * Math.PI); g.push([x, r], [x - .0018, r], [x - .0020, r - .0006], [x - .0029, r - .0006]); } g.push([-.0725, .0034], [-.077, .0026]); rv(g, [.80, .76, .70], 'metal', .3, .9, 18); rv([[-.077, .0026], [-.079, .0030], [-.081, .0024], [-.107, .0021], [-.112, .0026], [-.116, .0012]], [.10, .10, .11], 'flat', .3, 0); return fin(b);
  }
  function flightMesh() { const b = B(); for (let q = 0; q < 4; q++) { const f = q * Math.PI / 2 + Math.PI / 4, c = Math.cos(f), s = Math.sin(f), P = (x, r) => [x, r * c, r * s], o = [[-.108, .0016], [-.121, .0165], [-.131, .0200], [-.147, .0195], [-.150, .0165], [-.150, .0016]]; mat(b, 'cloth', .45, 0, 1); for (let i = 1; i < o.length - 1; i++) { const T = [o[0], o[i], o[i + 1]]; for (const g of [1, -1]) { const z = .00025 * g, n = norm([-1.1, -s * g, c * g]), V = T.map((p) => { const v = P(p[0], p[1]); return [v[0], v[1] - s * z, v[2] + c * z]; }); face(b, n, [V[0], V[1], V[2], V[2]], T.concat([T[2]]).map((p) => [p[0] * 30, p[1] * 30]), [1, 1, 1], [.7, 1, 1, 1]); } } mat(b, 'flat', .5); } return fin(b); }

  /** Mur, lambris et objets, dans le repère du mur (z = 0 au ras du mur, face vers −z). */
  function wallMesh(T, id) {
    const b = B(), N = 44, H = 24, s = T.s; mat(b, T.m, T.m === 'plaster' ? .95 : .8); surf(b, N, H, (i, j) => [lerp(1.7, -1.7, i / N), lerp(-1.75, 1.15, j / H), 0], { sg: -1, c: T.c, uv: (i, j, p) => (T.m === 'planks' ? [p[0] * s, p[1] * s * .5] : [p[0] * s, p[1] * s]), a: (i, j, p) => clamp(.10 + 1.0 * Math.exp(-(p[0] * p[0] * 1.9 + (p[1] - .02) * (p[1] - .02) * 3.2)), 0, 1) });
    // Lambris bas et cimaise
    const pc = T.p; for (let i = -5; i <= 5; i++) { mat(b, 'wood', .55); box(b, i * .3, -.95, -.012, .146, .56, .012, pc, { e: .006, g: 1, s: [1.2, .6], a: .75 }); } mat(b, 'wood', .4); box(b, 0, -.375, -.022, 1.7, .018, .022, pc.map((v) => v * 1.12), { e: .008, g: 0, s: [1.6, .5] }); box(b, 0, -.40, -.012, 1.7, .012, .013, pc.map((v) => v * .9), { e: .004, g: 0, s: [1.6, .5] });
    const frame = (x, y, w, h, l, c) => { mat(b, 'wood', .45); for (const g of [-1, 1]) { box(b, x + g * (w + .012), y, -.014, .014, h + .026, .014, c, { e: .005, g: 1, s: [1.6, .8] }); box(b, x, y + g * (h + .012), -.014, w + .026, .014, .014, c, { e: .005, g: 0, s: [1.6, .8] }); } mat(b, l, l === 'ardoise' ? .9 : .35); face(b, FWD, [[x + w, y - h, -.006], [x - w, y - h, -.006], [x - w, y + h, -.006], [x + w, y + h, -.006]], [[0, 0], [1, 0], [1, 1], [0, 1]], l === 'ardoise' ? [.60, .60, .60] : [.74, .72, .68], .95); };
    frame(.62, .03, .125, .20, 'ardoise', [.52, .35, .22]); frame(-.62, .06, .115, .165, 'affiche', [.24, .17, .13]); mat(b, 'wood', .5); box(b, .62, -.205, -.03, .14, .008, .03, [.52, .35, .22], { e: .003, g: 0 }); mat(b, 'flat', .8); for (const [x, c] of [[.58, [.95, .95, .92]], [.66, [.95, .75, .4]]]) box(b, x, -.193, -.03, .022, .005, .005, c, { e: .002 });
    // Appliques en laiton
    for (const g of [-1, 1]) { const x = g * .92; mat(b, 'metal', .3, .85); b.T = chain(tr(x, .16, 0), rx(-Math.PI / 2)); lathe(b, [[.035, 0], [.035, .008], [.01, .014], [.008, .07], [0, .072]], 18, [.92, .74, .38]); b.T = tr(x, .15, -.075); lathe(b, [[.022, -.012], [.026, 0], [.012, .006]], 18, [.92, .74, .38]); mat(b, 'glow', .75); lathe(b, [[.02, .004], [.034, .03], [.030, .065], [.012, .085], [0, .088]], 18, [1, .80, .50]); b.T = null; } return fin(b);
  }
  const legB = () => ({ v: [], i: [], n: 0 }), legFin = (b) => ({ v: new Float32Array(b.v), i: new Uint16Array(b.i) });
  function legFace(b, n, ps, c, m = 0) { ps.forEach((p, i) => { const q = typeof c[0] === 'number' ? c : c[i]; b.v.push(p[0], p[1], p[2], n[0], n[1], n[2], q[0], q[1], q[2], m); }); const k = b.n; b.i.push(k, k + 1, k + 2, k, k + 2, k + 3); b.n += 4; }

  M.render = {
    kit: { B: legB, face: legFace, fin: legFin },
    create(cv) {
      const E = engine(cv, { key: 'darts', layers: LAY, art: ARTS(), leaves: 0, nb: .0022 }); if (!E) return null; let cur = null, T0 = 0, lt = performance.now(); const mk = {};
      const get = (k) => mk[k] || (mk[k] = E.mesh(k === 'board' ? boardMesh() : k === 'body' ? dartMesh() : k === 'flight' ? flightMesh() : k === 'ret' ? (() => { const b = B(), an = (r0, r1, c, d, l) => { mat(b, l, l === 'glow' ? .22 : .9); for (let i = 0; i < 36; i++) { const p = i / 36 * TAU, q = (i + 1) / 36 * TAU, P = (r, a) => [r * Math.cos(a), r * Math.sin(a), d]; face(b, FWD, [P(r0, p), P(r1, p), P(r1, q), P(r0, q)], [[0, 0], [1, 0], [1, 1], [0, 1]], c); } }; an(.0098, .0127, [1, .80, .20], -.004, 'glow'); an(.0084, .0141, [.02, .02, .02], -.0036, 'flat'); return fin(b); })() : k === 'rope' ? (() => { const b = mat(B(), 'coil', .9); tube(b, [[0, 0, -.006], [0, .5, -.006], [0, 1, -.006]], .0042, 8, [.82, .68, .46], [1, 6]); return fin(b); })() : (() => { const b = mat(B(), 'metal', .3, .85); b.T = rx(-Math.PI / 2); lathe(b, [[.016, 0], [.016, .004], [.006, .007], [.005, .018], [.009, .021], [0, .024]], 18, [.92, .74, .38]); b.T = null; return fin(b); })()));
      return {
        get lost() { return E.lost; }, resize() { E.resize(); },
        /** Les maillages d'origine ne servent plus que de repères : kind = floor, back, board, body, flight, ret, rope, hook. */
        mesh: (d, kind) => ({ v: d.v, i: d.i, kind }),
        scene(S) {
          if (E.lost) return; const id = String(S.map || '1'); if (!cur || cur.id !== id) { const T = TH[id] || TH[1], f = mat(B(), 'planks', .5); face(f, [0, 1, 0], [[-3, 0, -2], [3, 0, -2], [3, 0, 3], [-3, 0, 3]], [[0, 0], [6, 0], [6, 2], [0, 2]], [.55, .38, .26]); if (cur) E.drop(cur.wall); cur = { id, wall: E.mesh(wallMesh(T, id)) }; E.load({ light: { dir: norm([.34, .66, -.72]), sun: [2.75, 2.45, 2.05], sky: [.30, .29, .31], ground: [.22, .17, .13], fogC: [.17, .13, .10], fogS: [.17, .13, .10], fog: 0, exp: .64 }, statics: [{ d: fin(f) }], lamps: [-1, 1].map((g) => ({ p: [g * .92, YC + .19, ZB - .12, .030], c: [1, .66, .34] })), far: 3, mid: [0, YC, ZB], depth: 4, clear: [.05, .04, .03] }); }
          const now = performance.now(); T0 += Math.min(.05, (now - lt) / 1000); lt = now; const C = camera(S.eye, S.tg, S.fov), items = [];
          for (const o of S.items) { const k = o.m.kind, f = o.off || [0, 0, 0], s = o.sc || [1, 1, 1]; if (k === 'floor') continue; if (k === 'back') { items.push({ m: cur.wall, M: tr(f[0], YC + f[1], ZB + .036 + f[2]) }); continue; } const g = k === 'board', loc = g && o.yaw === undefined; items.push({ m: get(k), M: chain(tr(f[0], f[1] + (loc ? YC : 0), f[2] + (loc ? ZB : 0)), ry(o.yaw || 0), rz(o.rotZ || 0), rx(o.roll || 0), sc(s[0], s[1], s[2])), tint: g ? null : k === 'flight' && o.mul ? o.mul.map((v) => Math.min(1, v * v * 1.05 + .06)) : null, ns: k === 'ret' }); }
          E.frame({ t: T0, eye: C.eye, F: C.F, R: C.R, U: C.U, th: C.th, near: .12, wind: [0, 0], focus: [0, YC, ZB], sr: .62, items, balls: [] });
        },
      };
    },
  };
})();
