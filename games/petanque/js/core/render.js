// Rendu WebGL2 de la Pétanque, dans la lignée du Golf 3D : matières cuites sur le GPU, ombres en deux cascades, ciel, village, arbres, boules d'acier striées.
// Le terrain (polygone, blocs, cochonnet) vient des données de maps.js ; chaque carte a son ambiance (TH).
(function () {
  const M = window.Petanque = window.Petanque || {};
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
    bark: [3., 'float H(vec2 u){float d=fb(u*vec2(5.,3.),vec2(5.,3.));return smoothstep(.15,.8,vn(vec2(u.x*14.+d*6.,u.y*4.),vec2(14.,4.)))*.7+fb(u*vec2(24.,12.),vec2(24.,12.))*.3;}vec4 C(vec2 u,float h){return vec4(mix(vec3(.24,.22,.2),vec3(.62,.58,.54),h),h*.5);}'],
    planks: [2.2, FIB + 'float H(vec2 u){float p=u.x*5.,i=floor(p),f=fract(p),g=smoothstep(0.,.05,f)*smoothstep(1.,.95,f);return (gr(vec2(u.x,fract(u.y+h1(vec2(i,3.)))))*.45+.5)*g;}vec4 C(vec2 u,float h){float i=floor(u.x*5.);return vec4(mix(vec3(.16),vec3(.6,.57,.53),smoothstep(.1,.85,h))*(.8+.4*h1(vec2(i,9.))),h);}'],
    stone: [2.4, 'vec4 bk(vec2 u){vec2 p=u*vec2(4.,8.);float r=floor(p.y);p.x+=h1(vec2(r,4.))*.8+.5*mod(r,2.);vec2 i=vec2(mod(floor(p.x),4.),r),f=fract(p);vec2 w=vec2(fb(u*16.,vec2(16.)),fb(u*16.+5.,vec2(16.)))*.12-.06;f+=w;vec2 e=min(f,1.-f)*vec2(2.,1.);return vec4(i,min(e.x,e.y),h1(i+2.));}float H(vec2 u){vec4 b=bk(u);return smoothstep(.02,.16,b.z)*(.55+.2*b.w)+fb(u*24.,vec2(24.))*.3;}vec4 C(vec2 u,float h){vec4 b=bk(u);vec3 c=mix(vec3(.42,.41,.4),vec3(.62,.6,.56),b.w)*(.65+.55*fb(u*20.,vec2(20.)));return vec4(mix(vec3(.3),c,smoothstep(.02,.12,b.z)),h*.5);}'],
    tile: [3., 'float H(vec2 u){vec2 p=u*vec2(10.,8.);float r=fract(p.y),c=abs(fract(p.x)-.5)*2.;return sqrt(max(0.,1.-c*c))*.7*(.75+.25*(1.-r))+smoothstep(0.,.12,r)*.2;}vec4 C(vec2 u,float h){vec2 i=floor(u*vec2(10.,8.));return vec4(vec3(.36+.22*h)*(.72+.5*h1(i+3.)),.3);}'],
    plaster: [.6, 'float H(vec2 u){return fb(u*14.,vec2(14.))*.6+fb(u*70.,vec2(70.))*.4;}vec4 C(vec2 u,float h){float k=fb(u*3.,vec2(3.));return vec4(vec3(.47+.06*h)*(.92+.16*k),.2);}'],
    cloth: [1., 'float H(vec2 u){vec2 p=u*64.;float a=abs(sin(p.x*3.14159)),b=abs(sin(p.y*3.14159)),c=mod(floor(p.x)+floor(p.y),2.);return mix(a,b,c)*.7+fb(u*8.,vec2(8.))*.3;}vec4 C(vec2 u,float h){return vec4(vec3(.42+.12*h)*(.92+.16*fb(u*6.,vec2(6.))),h*.3);}'],
    metal: [.3, 'float H(vec2 u){return vn(u*vec2(220.,6.),vec2(220.,6.))*.6+fb(u*9.,vec2(9.))*.4;}vec4 C(vec2 u,float h){return vec4(vec3(.46+.08*h),.55+.4*h);}'],
    rock: [3.2, 'float H(vec2 u){float s=0.,a=.5;vec2 p=u*5.;vec2 e=vec2(5.);for(int i=0;i<6;i++){s+=a*(1.-abs(vn(p,e)*2.-1.));p*=2.;e*=2.;a*=.5;}return s;}vec4 C(vec2 u,float h){float k=fb(u*4.+3.,vec2(4.));return vec4(mix(vec3(.28),vec3(.62,.61,.58),smoothstep(.35,.95,h))*(.8+.4*k),h*.5);}'],
    rough: [1.7, LY + 'float H(vec2 u){float a=ly(u,64.,12.,0.),b=ly(u,54.,11.,1.),c=ly(u,58.,11.,-1.),d=ly(u.yx,50.,11.,1.);return max(a,max(b,max(c,d))*.92)*.6+fb(u*16.,vec2(16.))*.4;}vec4 C(vec2 u,float h){float k=fb(u*6.+2.,vec2(6.)),y=vn(u*110.,vec2(110.));return vec4(mix(vec3(.3,.33,.27),mix(vec3(.53,.55,.45),vec3(.68,.62,.44),k*k*1.3),smoothstep(.3,.85,h))*(.85+.3*y),h);}'],
    forest: [2.2, LY + VO + 'float H(vec2 u){float a=ly(u,40.,5.,1.),b=ly(u,44.,5.,-1.),c=ly(u.yx,42.,5.,0.);vec2 v=vo(u*14.,14.);return max(a,max(b,c))*.55+smoothstep(.5,.1,v.x)*.25+fb(u*9.,vec2(9.))*.3;}vec4 C(vec2 u,float h){float k=fb(u*7.,vec2(7.)),q=vn(u*60.,vec2(60.));return vec4(mix(vec3(.32,.28,.24),vec3(.66,.56,.44),smoothstep(.3,.85,h))*mix(vec3(1.),vec3(.82,1.08,.78),smoothstep(.45,.6,k))*(.8+.4*q),h);}'],
    path: [1.3, VO + 'float H(vec2 u){vec2 a=vo(u*46.,46.),b=vo(u*90.+5.,90.);return smoothstep(.6,.1,a.x)*.55+smoothstep(.6,.1,b.x)*.25+fb(u*12.,vec2(12.))*.2;}vec4 C(vec2 u,float h){float k=fb(u*5.+7.,vec2(5.));return vec4(mix(vec3(.4),vec3(.58,.57,.55),h)*(.8+.4*k),h);}'],
    ripple: [2., 'float H(vec2 u){return fb(u*7.,vec2(7.))*.6+fb(u*vec2(13.,9.)+3.,vec2(13.,9.))*.4;}vec4 C(vec2 u,float h){return vec4(vec3(h),1.);}'],
    glow: [0., 'float H(vec2 u){return .5;}vec4 C(vec2 u,float h){return vec4(.5);}'],
    grav: [1.6, VO + 'float H(vec2 u){vec2 a=vo(u*58.,58.),b=vo(u*120.+5.,120.);return smoothstep(.55,.1,a.x)*.4+smoothstep(.6,.1,b.x)*.35+fb(u*9.,vec2(9.))*.25;}vec4 C(vec2 u,float h){float k=fb(u*5.+7.,vec2(5.)),q=h1(floor(u*180.));return vec4(mix(vec3(.38,.365,.34),vec3(.57,.56,.54),h)*(.84+.24*k)*(.9+.2*q),h);}'],
    boule: [1.1, 'float g(float v,float c){return smoothstep(.0045,.002,abs(v-c));}float H(vec2 u){float v=u.y;return 1.-max(max(max(g(v,.30),g(v,.34)),max(g(v,.66),g(v,.70))),max(g(v,.48),g(v,.52)));}vec4 C(vec2 u,float h){float s=vn(u*vec2(60.,9.),vec2(60.,9.)),k=fb(u*8.,vec2(8.));return vec4(vec3(.36+.14*h)*(.9+.14*s),.45+.35*k);}'],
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
  const LAY = ['flat', 'glow', 'wood', 'bark', 'planks', 'stone', 'tile', 'plaster', 'cloth', 'metal', 'rock', 'rough', 'forest', 'path', 'ripple', 'grav', 'boule'], L = { flat: 0, glow: 1, wood: 2, bark: 3, planks: 4, stone: 5, tile: 6, plaster: 7, cloth: 8, metal: 9, rock: 10, rough: 11, forest: 12, path: 13, ripple: 14, grav: 15, boule: 16, glass: 17, leaf: 18, spruce: 19, pine: 20, palm: 21 };
  const mat = (b, l, r = .8, m = 0, w = 0) => { b.M = [L[l], r, m, w]; return b; }, add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  const needles = (g, r, x, y, a, len, n, nl, h, l0, l1) => { for (let i = 0; i < n; i++) { const t = i / n, px = x + Math.cos(a) * len * t, py = y + Math.sin(a) * len * t, k = nl * (1 - t * .55) * (.7 + r() * .5); for (const s of [-1, 1]) { const q = a + s * (.95 - t * .35 + r() * .25); g.strokeStyle = `hsl(${h + r() * 34},${24 + r() * 22}%,${lerp(l0, l1, r())}%)`; g.lineWidth = 2.6; g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(q) * k, py + Math.sin(q) * k); g.stroke(); } } };
  const twig = (g, x, y, a, len, w) => { g.strokeStyle = '#4b3826'; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); g.stroke(); };
  const ARTS = () => [
    { draw(g) { const v = g.createLinearGradient(0, 0, 320, 512); v.addColorStop(0, '#5f7688'); v.addColorStop(.35, '#34444f'); v.addColorStop(.55, '#54697a'); v.addColorStop(1, '#202a31'); g.fillStyle = v; g.fillRect(0, 0, 512, 512); g.fillStyle = '#b9b2a2'; for (const [x, y, w, h] of [[0, 0, 512, 34], [0, 478, 512, 34], [0, 0, 34, 512], [478, 0, 34, 512], [240, 0, 32, 512], [0, 168, 512, 20], [0, 324, 512, 20]]) g.fillRect(x, y, w, h); } },
    { edge: [74, 96, 40], draw(g) { const r = rng(11); g.translate(256, 256); for (let i = 0; i < 9; i++) twig(g, 0, 0, r() * TAU, 190, 3); for (let i = 0; i < 640; i++) { const t = i / 640, a = r() * TAU, d = Math.sqrt(r()) * 234 * (.56 + .44 * Math.abs(noise(a * 2.3 + 4, 3.5, 7))), l = 12 + r() * 12; g.save(); g.translate(Math.cos(a) * d, Math.sin(a) * d); g.rotate(r() * TAU); g.fillStyle = `hsl(${84 + r() * 30},${26 + r() * 18}%,${lerp(15 + t * 12, 24 + t * 20, r())}%)`; g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(0, -l * .75, l, 0); g.quadraticCurveTo(0, l * .75, -l, 0); g.fill(); g.restore(); } } },
    { edge: [44, 70, 46], draw(g) { const r = rng(12); twig(g, 4, 256, 0, 440, 8); for (let i = 0; i < 15; i++) { const t = i / 15, x = 14 + t * 420, l = (1 - t * .78) * 215 * (.8 + r() * .3); for (const s of [-1, 1]) { const a = s * (.92 - t * .3); twig(g, x, 256, a, l, 3.4); needles(g, r, x, 256, a, l, 36, 26, 98, 20, 40); } } needles(g, r, 20, 256, 0, 470, 80, 32, 98, 26, 46); } },
    { edge: [70, 92, 52], draw(g) { const r = rng(13); g.translate(256, 256); for (let i = 0; i < 34; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 150, x = Math.cos(a) * d, y = Math.sin(a) * d; twig(g, x * .4, y * .4, a, d * .7, 3); for (let k = 0; k < 46; k++) { const q = r() * TAU, l = 46 + r() * 42; g.strokeStyle = `hsl(${84 + r() * 34},${24 + r() * 20}%,${lerp(20, 46, r() * .5 + i / 68)}%)`; g.lineWidth = 2.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(q) * l, y + Math.sin(q) * l); g.stroke(); } } } },
    { edge: [86, 104, 48], draw(g) { const r = rng(14); g.strokeStyle = '#8d8a4c'; g.lineWidth = 9; g.beginPath(); g.moveTo(0, 256); g.lineTo(506, 256); g.stroke(); for (let i = 0; i < 74; i++) { const t = i / 74, x = t * 500, l = 225 * Math.pow(Math.sin(Math.min(1, t * .92 + .14) * Math.PI), .55) * (.85 + r() * .2); for (const s of [-1, 1]) { g.strokeStyle = `hsl(${74 + r() * 24},${32 + r() * 18}%,${24 + r() * 24}%)`; g.lineWidth = 7.5; g.beginPath(); g.moveTo(x, 256); g.quadraticCurveTo(x + l * .34, 256 + s * l * .5, x + l * .5, 256 + s * l); g.stroke(); } } } },
  ];
  const card = (b, o, x, y, n, c, a, w) => { const m = b.M; const P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [o[0] + x[0] * i + y[0] * j, o[1] + x[1] * i + y[1] * j, o[2] + x[2] * i + y[2] * j]), U = [[0, 0], [1, 0], [1, 1], [0, 1]], k = b.k; P.forEach((p, i) => { b.M = [m[0], m[1], m[2], Array.isArray(w) ? w[i] : w]; vert(b, p, n, U[i], c, Array.isArray(a) ? a[i] : a); }); b.M = m; b.i.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  const ball3 = (r) => { const u = r() * 2 - 1, a = r() * TAU, q = Math.sqrt(1 - u * u); return [Math.cos(a) * q, u, Math.sin(a) * q]; };
  function blob(b, r, cs, per, size, C, col, flex, flat = 1) {
    for (const c of cs) for (let i = 0; i < per; i++) {
      const N = ball3(r), d = c[3] * (.5 + .5 * Math.sqrt(r())), o = [c[0] + N[0] * d, c[1] + N[1] * d * flat, c[2] + N[2] * d], z = r() * TAU, s = c[3] * size * (.85 + .3 * r()), X = axes(norm(add(N, ball3(r), .8))), x = [0, 1, 2].map((m) => (X.R[m] * Math.cos(z) + X.U[m] * Math.sin(z)) * s), y = [0, 1, 2].map((m) => (X.U[m] * Math.cos(z) - X.R[m] * Math.sin(z)) * s);
      const g = norm([o[0], (o[1] - C) * 1.1 + .1, o[2]]), ao = clamp(.5 + (o[1] - C) * .95 + Math.hypot(o[0], o[2]) * .9 + N[1] * .12, .34, 1); card(b, o, x, y, norm([g[0] + N[0] * .5, g[1] + N[1] * .5 + .2, g[2] + N[2] * .5]), col, ao, flex);
    }
  }
  function oak(n, seed) {
    const r = rng(seed), b = B(), bl = [], hi = n > .6, bk = [.62, .55, .48]; mat(b, 'bark', .95); tube(b, Array.from({ length: hi ? 7 : 3 }, (x, i, a) => { const k = i / (hi ? 6 : 2); return [Math.sin(k * 4.6 + seed) * .012, k * .6 - .03, Math.cos(k * 4) * .01]; }), (k) => lerp(.032, .013, k) + (k < .12 ? .014 * (1 - k * 8) : 0), hi ? 9 : 5, bk, [3, 5]);
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + r(), y = .32 + r() * .24, l = .2 + r() * .12, e = [Math.cos(a) * l, y + .12 + r() * .16, Math.sin(a) * l]; if (hi) tube(b, [0, .5, 1].map((q) => [e[0] * q, lerp(y, e[1], q * q * .4 + q * .6), e[2] * q]), (k) => lerp(.012, .004, k), 5, bk, [2, 5]); bl.push([e[0], e[1] + .03, e[2], .15 + r() * .05]); }
    bl.push([0, .83, 0, .17], [.07, .7, -.05, .19], [-.09, .66, .07, .18]); mat(b, 'leaf', .9); blob(b, r, bl, hi ? 24 : 8, hi ? .52 : .92, .62, [.5, .51, .48], .5); return fin(b);
  }
  function birch(n, seed) {
    const r = rng(seed), b = B(), hi = n > .6, bl = []; mat(b, 'bark', .9); tube(b, Array.from({ length: hi ? 6 : 3 }, (x, i) => { const k = i / (hi ? 5 : 2); return [Math.sin(k * 3 + seed) * .014, k * .9 - .03, 0]; }), (k) => lerp(.017, .004, k), hi ? 8 : 5, [.92, .91, .87], [2, 6]);
    for (let i = 0; i < 15; i++) { const k = i / 14, w = .145 * Math.sin(Math.PI * (.14 + .8 * k)), a = i * 2.4; bl.push([Math.cos(a) * w * .6, .26 + k * .66, Math.sin(a) * w * .6, .075 + .05 * Math.sin(Math.PI * k)]); } mat(b, 'leaf', .9); blob(b, r, bl, hi ? 16 : 5, hi ? .66 : 1.2, .56, [.56, .57, .47], .6); return fin(b);
  }
  function pine(n, seed) {
    const r = rng(seed), b = B(), hi = n > .6, bl = [], bk = [.68, .53, .42], bend = (k) => [Math.sin(k * 2.4 + seed) * .022 * k, k * .9 - .03, Math.cos(k * 2) * .016 * k]; mat(b, 'bark', .95); tube(b, Array.from({ length: hi ? 8 : 4 }, (x, i) => bend(i / (hi ? 7 : 3))), (k) => lerp(.0185, .007, k) + (k < .1 ? .006 * (1 - k * 10) : 0), hi ? 9 : 5, bk, [2, 9]);
    for (let i = 0; i < 12; i++) { const a = i * 2.4 + r() * .6, y = .66 + r() * .24, l = (.06 + .13 * r()) * (1.25 - (y - .66) * 2.2), o = bend(y / .9), e = [o[0] + Math.cos(a) * l, y + .03 + r() * .05, o[2] + Math.sin(a) * l]; if (hi) tube(b, [[o[0], y - .03, o[2]], [(o[0] + e[0]) / 2, y - .005, (o[2] + e[2]) / 2], e], (k) => lerp(.006, .002, k), 4, bk, [1, 4]); bl.push([e[0], e[1] + .015, e[2], .062 + r() * .035]); } bl.push([bend(1)[0], .94, bend(1)[2], .07], [0, .86, 0, .08]);
    mat(b, 'pine', .9); blob(b, r, bl, hi ? 14 : 5, hi ? .78 : 1.25, .8, [.5, .53, .48], .35, .62); return fin(b);
  }
  function spruce(n, seed) {
    const r = rng(seed), b = B(), hi = n > .6; mat(b, 'bark', .95); tube(b, [0, .5, 1].map((k) => [0, k * .97 - .03, 0]), (k) => lerp(.018, .003, k), hi ? 7 : 4, [.55, .46, .4], [3, 6]); mat(b, 'spruce', .9);
    for (let y = .1; y < .985;) { const k = (y - .1) / .89, l0 = Math.pow(1 - k, .86) * .2 + .016, m = hi ? (k > .85 ? 4 : 7) : 4, o = r() * TAU; for (let i = 0; i < m; i++) { const a = o + i / m * TAU + (r() - .5) * .4, l = l0 * (.82 + r() * .34), dr = lerp(-.5, .4, k) + (r() - .5) * .2, d = [Math.cos(a) * Math.cos(dr), Math.sin(dr), Math.sin(a) * Math.cos(dr)], s = [-Math.sin(a), 0, Math.cos(a)], u = cross(s, d), w = l * (hi ? .7 : .95); for (const q of hi ? [-.85, .85] : [.1]) { const h = [0, 1, 2].map((j) => (s[j] * Math.cos(q) + u[j] * Math.sin(q)) * w), ao = .62 + .3 * k; card(b, [d[0] * l / 2, y + d[1] * l / 2, d[2] * l / 2], d.map((v) => v * l / 2), h, norm([d[0] * .7, .62, d[2] * .7]), [.6, .62, .6], [ao * .45, ao, ao, ao * .45], [0, .4, .4, 0]); } } y += (hi ? .034 : .07) - k * .01; } return fin(b);
  }
  function cypress(n, seed) {
    const r = rng(seed), b = B(), hi = n > .6, N = hi ? 190 : 60; mat(b, 'bark', .95); tube(b, [[0, -.03, 0], [0, .3, 0]], .01, 5, [.6, .5, .42], [2, 5]); mat(b, 'leaf', .9);
    for (let i = 0; i < N; i++) { const y = .05 + .94 * (i + r()) / N, w = .078 * Math.pow(Math.sin(Math.min(1, y * 1.02) * Math.PI * .92 + .12), .7), a = r() * TAU, s = (hi ? .05 : .085) * (1.25 - y * .6), q = [Math.cos(a), 0, Math.sin(a)], o = [q[0] * w * .75, y, q[2] * w * .75]; card(b, o, [-q[2] * s * .8, 0, q[0] * s * .8], [q[0] * s * .25, s * 1.25, q[2] * s * .25], norm([q[0], .25, q[2]]), [.42, .48, .42], .55 + .45 * r(), .12); } return fin(b);
  }
  function palm(n, seed) {
    const r = rng(seed), b = B(), hi = n > .6, bend = (k) => [.07 * k * k, k * .95 - .02, .02 * Math.sin(k * 2)]; mat(b, 'bark', .95); tube(b, Array.from({ length: hi ? 14 : 5 }, (x, i) => bend(i / (hi ? 13 : 4))), (k) => lerp(.024, .015, k) + (k < .08 ? .008 : 0) + (hi ? .0016 * Math.sin(k * 150) : 0), hi ? 9 : 5, [.72, .62, .5], [2, 10]); const T = bend(1); mat(b, 'palm', .8);
    for (let i = 0, N = hi ? 20 : 11; i < N; i++) { const a = i * 2.4, up = lerp(1.05, -.25, i / N), l = .3 * (.85 + r() * .3), d = [Math.cos(a), 0, Math.sin(a)], s = [-d[2], 0, d[0]], S = hi ? 4 : 2; let p = T.slice(), e = up; const k0 = b.k; for (let j = 0; j <= S; j++) { const u = j / S, w = .085, tn = norm([d[0] * Math.cos(e), Math.sin(e), d[2] * Math.cos(e)]), nn = norm(cross(tn, s)), N2 = norm([nn[0] * Math.sign(nn[1] || 1), Math.abs(nn[1]) + .3, nn[2] * Math.sign(nn[1] || 1)]); for (const q of [-1, 1]) { b.M = [L.palm, .7, 0, u * .5]; vert(b, [p[0] + s[0] * w * q, p[1] - .03 * u * (q * q), p[2] + s[2] * w * q], N2, [u, q * .5 + .5], [.62, .62, .56], .6 + .4 * u); } p = add(p, tn, l / S); e -= 1.5 / S * (.6 + .5 * r()); } for (let j = 0; j < S; j++) { const q = k0 + j * 2; b.i.push(q, q + 1, q + 3, q, q + 3, q + 2); } }
    return fin(b);
  }
  function bush(n, seed) { const r = rng(seed), b = B(), hi = n > .6, bl = []; for (let i = 0; i < 6; i++) bl.push([(r() - .5) * .75, .32 + r() * .22, (r() - .5) * .75, .32 + r() * .1]); mat(b, 'leaf', .9); blob(b, r, bl, hi ? 20 : 7, hi ? .46 : .85, .3, [.46, .48, .43], .12); return fin(b); }
  function rock(seed) { const b = mat(B(), 'rock', .95), q = [.9, .62, .78]; surf(b, 18, 11, (i, j) => { const t = i / 18 * TAU, f = j / 11 * Math.PI, d = [Math.sin(f) * Math.cos(t), -Math.cos(f), Math.sin(f) * Math.sin(t)], k = 1 + .34 * noise(d[0] * 1.5 + seed * 9, d[1] * 1.5 + d[2] * 1.7, seed) + .13 * noise(d[0] * 4 + d[2] * 3, d[1] * 4 + 5, seed + 3); return [d[0] * k * q[0], d[1] * k * q[1] + .18, d[2] * k * q[2]]; }, { wrap: true, sg: -1, c: [.84, .82, .78], uv: (i, j, p) => [(p[0] + p[2] * .6) * .7, (p[1] + p[2] * .35) * .7], a: (i, j, p) => clamp(.55 + p[1] * .7, .45, 1) }); return fin(b); }
  function hip(b, x, z, hx, hz, y, h, c, ov = .7) {   // toit à quatre pans, faîtage dans la longueur
    const a = hx + ov, d = hz + ov, r = Math.max(.1, a - d), A = [x - a, y, z - d], C = [x + a, y, z - d], D = [x + a, y, z + d], E = [x - a, y, z + d], P = [x - r, y + h, z], Q = [x + r, y + h, z], k = .22, sl = Math.hypot(h, d); mat(b, 'tile', .85);
    face(b, norm([0, d, d * 0 + h]), [E, D, Q, P], [[0, 0], [2 * a * k, 0], [(a + r) * k, sl * k], [(a - r) * k, sl * k]], c); face(b, norm([0, d, -h]), [C, A, P, Q], [[0, 0], [2 * a * k, 0], [(a + r) * k, sl * k], [(a - r) * k, sl * k]], c);
    face(b, norm([h, d, 0]), [D, C, Q, Q], [[0, 0], [2 * d * k, 0], [d * k, sl * k], [d * k, sl * k]], c); face(b, norm([-h, d, 0]), [A, E, P, P], [[0, 0], [2 * d * k, 0], [d * k, sl * k], [d * k, sl * k]], c);
    mat(b, 'wood', .8); box(b, x, y - .1, z, a - .05, .1, d - .05, [.55, .42, .32], { e: .02 }); mat(b, 'tile', .8); for (const [p, q] of [[P, Q], [A, P], [E, P], [C, Q], [D, Q]]) tube(b, [p, q], .14, 6, c.map((v) => v * .9), [1, 1]);
  }
  const windowAt = (b, x, y, z, w, h, n, trim) => { const s = cross([0, 1, 0], n), P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [x + s[0] * w * i + n[0] * .04, y + h * j, z + s[2] * w * i + n[2] * .04]); mat(b, 'glass', .22, .1); face(b, n, P, [[0, 0], [1, 0], [1, 1], [0, 1]], [1, 1, 1]); mat(b, 'plaster', .8); const f = (dx, dy, hx, hy) => box(b, x + s[0] * dx + n[0] * .05, y + dy, z + s[2] * dx + n[2] * .05, Math.abs(s[0]) * hx + Math.abs(n[0]) * .07, hy, Math.abs(s[2]) * hx + Math.abs(n[2]) * .07, trim, { e: .01 }); f(0, -h - .06, w + .14, .07); f(0, h + .05, w + .1, .06); f(-w - .05, 0, .06, h); f(w + .05, 0, .06, h); };
  function parasol(b, x, y, z, c) { mat(b, 'wood', .7); tube(b, [[x, y, z], [x, y + 2.5, z]], .03, 6, [.6, .45, .32]); mat(b, 'cloth', .9); for (let k = 0; k < 8; k++) { const a = k * TAU / 8, d = (k + 1) * TAU / 8, m = (a + d) / 2, P = (t, r, h) => [x + Math.cos(t) * r, y + h, z + Math.sin(t) * r]; face(b, norm([Math.cos(m) * .4, 1, Math.sin(m) * .4]), [P(a, 1.55, 2.12), P(d, 1.55, 2.12), [x, y + 2.62, z], [x, y + 2.62, z]], [[0, 0], [1, 0], [.5, 1], [.5, 1]], c); face(b, [Math.cos(m), 0, Math.sin(m)], [P(a, 1.55, 1.95), P(d, 1.55, 1.95), P(d, 1.55, 2.12), P(a, 1.55, 2.12)], [[0, 0], [1, 0], [1, .1], [0, .1]], c.map((v) => v * .93)); } }
  function flowers(b, x, y, z, rad, cs, seed) { const r = rng(seed); mat(b, 'flat', .9); for (let i = 0, n = Math.round(rad * rad * 60); i < n; i++) { const a = r() * TAU, d = Math.sqrt(r()) * rad, h = .16 + r() * .16 + .12 * (1 - d / rad), s = .028 + r() * .022, c = cs[Math.floor(r() * cs.length)], q = [x + Math.cos(a) * d, y + h, z + Math.sin(a) * d], e = r() * TAU, u = [Math.cos(e) * s, r() * s * .7, Math.sin(e) * s], v = [-Math.sin(e) * s, r() * s * .7, Math.cos(e) * s]; face(b, [0, 1, 0], [add(q, u), add(q, v), add(q, u, -1), add(q, v, -1)], [[0, 0], [1, 0], [1, 1], [0, 1]], c); const w = .008, g = [.42, .58, .28].map((k) => k * (.8 + r() * .4)); face(b, [0, 1, 0], [[q[0] - w, y - .05, q[2]], [q[0] + w, y - .05, q[2]], [q[0] + w * 2.6, y + h * .75, q[2] + w * 2], [q[0] - w * 2.6, y + h * .75, q[2] - w * 2]], [[0, 0], [1, 0], [1, 1], [0, 1]], g, [.7, .7, 1, 1]); } }
  function bench(b) { mat(b, 'wood', .7); for (let i = 0; i < 4; i++) box(b, 0, .45, -.2 + i * .13, .8, .022, .055, [.66, .46, .3], { e: .01 }); for (let i = 0; i < 3; i++) box(b, 0, .62 + i * .13, -.27 - i * .035, .8, .05, .018, [.66, .46, .3], { e: .01 }); mat(b, 'metal', .5, .6); for (const x of [-.66, .66]) { tube(b, [[x, 0, .2], [x, .43, .18], [x, .43, -.22], [x, .95, -.36]], .022, 6, [.22, .23, .24]); tube(b, [[x, 0, -.3], [x, .43, -.2]], .022, 6, [.22, .23, .24]); } }
  const LIGHT = {
    matin: { dir: norm([-.55, .58, .46]), sun: [2.75, 2.35, 1.72], sky: [.36, .48, .72], ground: [.17, .18, .1], zenith: [.08, .22, .58], mid: [.27, .5, .9], fogC: [.56, .7, .86], fogS: [1, .88, .68], fog: .00062, cloud: [1.15, 1.12, 1.08], clouds: [1.15, 3.2, .4, .52], water: [.02, .075, .085, .9] },
    jour: { dir: norm([.42, .68, -.5]), sun: [2.85, 2.6, 2.1], sky: [.4, .52, .78], ground: [.18, .19, .12], zenith: [.07, .22, .6], mid: [.26, .5, .92], fogC: [.58, .72, .9], fogS: [.95, .92, .82], fog: .00055, cloud: [1.2, 1.18, 1.15], clouds: [1.05, 8.2, 1.4, .5], water: [.018, .085, .11, .7] },
    brume: { dir: norm([.6, .42, .5]), sun: [2.7, 2.1, 1.35], sky: [.36, .42, .52], ground: [.16, .15, .1], zenith: [.16, .3, .56], mid: [.42, .56, .74], fogC: [.66, .7, .7], fogS: [1.15, .92, .62], fog: .0012, cloud: [1.1, 1.05, 1], clouds: [.9, 5.1, 9.5, .5], water: [.02, .06, .05, 1.1] },
    altitude: { dir: norm([-.5, .55, -.55]), sun: [3, 2.75, 2.3], sky: [.36, .5, .82], ground: [.17, .18, .14], zenith: [.04, .15, .5], mid: [.18, .42, .88], fogC: [.5, .66, .9], fogS: [.95, .88, .8], fog: .00045, cloud: [1.25, 1.22, 1.2], clouds: [1.3, 2.4, 7.7, .52], water: [.012, .1, .12, .55] },
    dore: { dir: norm([.66, .4, .42]), sun: [3, 2.2, 1.28], sky: [.35, .42, .62], ground: [.19, .16, .09], zenith: [.09, .2, .5], mid: [.36, .5, .78], fogC: [.74, .72, .7], fogS: [1.25, .95, .55], fog: .00078, cloud: [1.25, 1.1, .95], clouds: [1, 12.4, 3.1, .5], water: [.022, .07, .07, .9] },
    mer: { dir: norm([.5, .6, -.46]), sun: [3, 2.65, 2.05], sky: [.4, .54, .82], ground: [.2, .19, .13], zenith: [.05, .2, .58], mid: [.24, .5, .95], fogC: [.6, .76, .92], fogS: [1.02, .94, .8], fog: .0005, cloud: [1.2, 1.18, 1.15], clouds: [1.25, 6.6, 5.2, .56], water: [.01, .07, .125, .32] },
    soir: { dir: norm([-.68, .3, .5]), sun: [3.1, 1.85, .88], sky: [.32, .36, .56], ground: [.18, .13, .08], zenith: [.08, .15, .42], mid: [.38, .4, .62], fogC: [.82, .6, .48], fogS: [1.4, .82, .4], fog: .0008, cloud: [1.3, .86, .66], clouds: [.95, 11.2, 6.3, .5], water: [.02, .06, .07, .9] },
  };
  // ── Décor extérieur commun : relief, forêt, touffes, copie de maillages ──
  const memo = {}, once = (k, f) => memo[k] || (memo[k] = f()), SP = [[oak, .5, 7], [birch, .28, 7], [pine, .32, 9], [spruce, .27, 8], [cypress, .15, 6], [palm, .4, 7]];
  function append(b, d, T) { const f = new Float32Array(d.v.buffer), s = new Int8Array(d.v.buffer), u = d.v, n = d.v.length / 32, k = b.k, T0 = b.T; b.T = T; for (let i = 0; i < n; i++) { const e = i * 32; b.M = [u[e + 28], u[e + 29] / 255, u[e + 30] / 255, u[e + 31] / 255]; vert(b, [f[i * 8], f[i * 8 + 1], f[i * 8 + 2]], [s[e + 12], s[e + 13], s[e + 14]], [f[i * 8 + 4], f[i * 8 + 5]], [u[e + 24] / 255, u[e + 25] / 255, u[e + 26] / 255], u[e + 27] / 255); } for (const q of d.i) b.i.push(k + q); b.T = T0; }
  function tuft() { const b = mat(B(), 'flat', .9), r = rng(5); for (let k = 0; k < 7; k++) { const a = r() * TAU, d = r() * .5, x = Math.cos(a) * d, z = Math.sin(a) * d, q = r() * TAU, w = .055, lx = Math.cos(q) * w, lz = Math.sin(q) * w, h = .6 + .4 * r(), tx = (r() - .5) * .6, tz = (r() - .5) * .6; b.M = [L.flat, .9, 0, 0]; const i0 = vert(b, [x - lx, 0, z - lz], [0, 1, 0], [0, 0], [1, 1, 1], .4), i1 = vert(b, [x + lx, 0, z + lz], [0, 1, 0], [1, 0], [1, 1, 1], .4); b.M = [L.flat, .9, 0, .12]; const i2 = vert(b, [x + tx, h, z + tz], [0, 1, 0], [.5, 1], [1, 1, 1], 1); b.i.push(i0, i1, i2); } return fin(b); }
  /** Sol : grille resserrée au centre. gc = teinte ; gy = relief. */
  function groundMesh(mx, mz, gy, gc, mob, near = 24, far = 216, tint) { const N = mob ? 72 : 100, b = mat(B(), 'flat', .95), cc = (t) => { const s = t * 2 - 1, a = Math.abs(s); return Math.sign(s) * (a * near + Math.pow(a, 4) * far); }; surf(b, N, N, (i, j) => { const x = mx + cc(i / N), z = mz + cc(j / N); return [x, gy(x, z), z]; }, { sg: -1, c: (i, j, p) => { const k = .9 + .16 * noise(p[0] * .21, p[2] * .21, 4) + .1 * noise(p[0] * .05, p[2] * .05, 9), f = tint ? sm(18, 70, Math.hypot(p[0] - mx, p[2] - mz)) * tint : 0; return [gc[0] * k * (1 - f * .7), gc[1] * k * (1 - f * .45), gc[2] * k * (1 - f * .3)]; } }); return fin(b); }
  /** Listes d'instances d'arbres : place(k, proche, x, z, taille, teinte), puis list(). */
  function flora(r, gy) { const V = {}; return { put(k, hi, x, z, s, t) { const q = V[k + (hi ? 'a' : 'b')] || (V[k + (hi ? 'a' : 'b')] = []); q.push(x, gy(x, z) - .05, z, s, r() * TAU, t * (.92 + r() * .16), t, t * (.9 + r() * .2)); }, bush(x, z, s) { (V.bush || (V.bush = [])).push(x, gy(x, z) - .06, z, s, r() * TAU, .85 + r() * .2, .95, .9); }, list: () => Object.keys(V).map((k) => ({ m: k === 'bush' ? once('bush', () => bush(1, 9)) : once('t' + k, () => SP[+k[0]][0](k[1] === 'a' ? 1 : .35, 3 + +k[0])), v: new Float32Array(V[k]), sh: true })) }; }
  const pickOf = (t, r) => { let q = r(); for (const [k, p] of t) if ((q -= p) <= 0) return k; return t[0][0]; };
  // ── Ambiances ── l lumière, g sol autour, gc teinte, cc terrain, t essences, vil village
  const GREEN = [.37, .47, .22], TERRE = [.66, .55, .42], TH = {
    gravier: { l: 'jour', g: 'path', gc: TERRE, cc: [0.61, 0.51, 0.39], t: [[0, 1]], vil: 1, caf: 1 },
    place: { l: 'dore', g: 'stone', gc: [.74, .68, .60], cc: [0.65, 0.52, 0.38], t: [[0, 1]], vil: 1, caf: 1, font: 1 },
    pointe: { l: 'matin', g: 'forest', gc: [.56, .48, .36], cc: [0.61, 0.50, 0.38], t: [[2, .8], [4, .2]], gr: .5 },
    alveole: { l: 'mer', g: 'path', gc: [.74, .64, .50], cc: [0.65, 0.55, 0.41], t: [[5, .6], [4, .4]], vil: 1, sea: 1 },
    coude: { l: 'jour', g: 'rough', gc: GREEN, cc: [0.59, 0.50, 0.37], t: [[0, .6], [1, .4]], gr: 1, fl: 1 },
    fer: { l: 'soir', g: 'path', gc: TERRE, cc: [0.65, 0.51, 0.39], t: [[4, .6], [0, .4]], vil: 1, caf: 1 },
    sablier: { l: 'dore', g: 'forest', gc: [.60, .50, .36], cc: [0.65, 0.52, 0.38], t: [[2, 1]], gr: .4 },
    lacet: { l: 'altitude', g: 'rough', gc: [.40, .46, .24], cc: [0.56, 0.50, 0.42], t: [[3, .7], [2, .3]], gr: 1, rk: 9 },
    etoile: { l: 'brume', g: 'rough', gc: [.32, .42, .21], cc: [0.59, 0.50, 0.39], t: [[3, .4], [0, .6]], gr: 1, rk: 6 },
    croix: { l: 'mer', g: 'rough', gc: GREEN, cc: [0.62, 0.53, 0.41], t: [[4, .5], [0, .5]], gr: .8, vil: 1, fl: 1 },
  };
  const dSeg = (x, z, a, c) => { const dx = c[0] - a[0], dz = c[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
  /** Maison de village : crépi, volets, porte, toit de tuiles. Façade vers +z. */
  function mas(b, hx, hz, h, wall, roof, shut, r) {
    b.T0 = b.T; mat(b, 'plaster', .92); box(b, 0, h / 2 - .3, 0, hx, h / 2 + .3, hz, wall, { s: [.3, .3], e: .03 }); mat(b, 'stone', .9); box(b, 0, .1, 0, hx + .04, .5, hz + .04, [.72, .66, .56], { s: [.6, .6], e: .02, g: 1 }); hip(b, 0, 0, hx, hz, h, 1.1 + hz * .22, roof, .4);
    const n = Math.max(1, Math.round(hx / 1.5)), fl = Math.max(1, Math.floor(h / 2.6)); for (let f = 0; f < fl; f++) for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * (2 * hx / n), y = 1.45 + f * 2.5; if (f === 0 && i === (n >> 1)) { mat(b, 'planks', .7); box(b, x, 1.0, hz + .03, .48, 1.02, .05, shut, { s: [.8, .5], e: .01 }); mat(b, 'stone', .85); box(b, x, 2.1, hz + .04, .66, .1, .08, [.78, .72, .62], { e: .02 }); continue; } windowAt(b, x, y, hz, .4, .56, [0, 0, 1], [.92, .88, .8]); mat(b, 'planks', .75); for (const s of [-1, 1]) box(b, x + s * .78, y, hz + .05, .26, .62, .025, shut, { s: [1.2, .5], e: .008 }); }
    mat(b, 'plaster', .9); box(b, hx * .5, h + 1.3, 0, .28, .8, .28, wall, { e: .02 }); b.T0 = null;
  }
  function lampPost(b) { mat(b, 'metal', .45, .5); lathe(b, [[.13, 0], [.13, .1], [.07, .2], [.045, .5], [.035, 2.6], [.07, 2.66], [.03, 2.75]], 12, [.16, .19, .18]); lathe(b, [[.12, 2.75], [.17, 3.05], [.2, 3.08], [.08, 3.22], [0, 3.3]], 6, [.16, .19, .18]); mat(b, 'glow', .06); lathe(b, [[.1, 2.78], [.145, 3.04]], 6, [1, .9, .68]); }
  function cafe(b, x, z, c) { const T = b.T; b.T = T; parasol(b, x, 0, z, c); mat(b, 'metal', .4, .5); const Q = chain(T || K.ID, tr(x, 0, z)); b.T = Q; lathe(b, [[.22, 0], [.04, .05], [.04, .7], [.42, .72], [.42, .75], [0, .76]], 18, [.86, .85, .8]); for (let k = 0; k < 3; k++) { const a = k * TAU / 3 + .6; b.T = chain(Q, tr(Math.cos(a) * .8, 0, Math.sin(a) * .8), ry(-a + Math.PI / 2)); mat(b, 'wood', .6); box(b, 0, .45, 0, .2, .02, .2, [.62, .42, .28], { e: .01 }); box(b, 0, .74, .19, .2, .16, .015, [.62, .42, .28], { e: .01 }); mat(b, 'metal', .5, .5); for (const [u, v] of [[-.17, -.17], [.17, -.17], [-.17, .17], [.17, .17]]) box(b, u, .22, v, .012, .22, .012, [.2, .22, .22], { e: 0 }); } b.T = T; }
  function fountain(b) { mat(b, 'stone', .8); lathe(b, [[1.5, 0], [1.5, .5], [1.62, .54], [1.62, .64], [1.38, .64], [1.38, .3]], 28, [.8, .76, .68], [5, .8]); lathe(b, [[.3, 0], [.22, .5], [.16, 1.1], [.62, 1.32], [.66, 1.4], [.1, 1.32], [.09, 1.8], [.16, 1.9], [0, 2]], 18, [.8, .76, .68], [3, .8]); mat(b, 'flat', .06, .1); lathe(b, [[1.4, .5], [0, .52]], 28, [.38, .56, .6]); lathe(b, [[.62, 1.37], [0, 1.38]], 18, [.45, .62, .66]); }
  const poleWall = (b, x0, z0, x1, z1, y, h) => { const l = Math.hypot(x1 - x0, z1 - z0); b.T = chain(tr((x0 + x1) / 2, y, (z0 + z1) / 2), ry(-Math.atan2(z1 - z0, x1 - x0))); mat(b, 'stone', .9); box(b, 0, h / 2, 0, l / 2, h / 2, .2, [.76, .70, .60], { s: [.7, .7], e: .03, g: 1 }); box(b, 0, h + .04, 0, l / 2 + .03, .05, .25, [.84, .78, .68], { s: [.7, .7], e: .02 }); b.T = null; };

  function maskOf(map, bb) {
    const m = 4, x = bb[0] - m, z = bb[1] - m, w = bb[2] - bb[0] + 2 * m, d = bb[3] - bb[1] + 2 * m, k = Math.min(80, 2048 / Math.max(w, d)), c = document.createElement('canvas'); c.width = Math.ceil(w * k); c.height = Math.ceil(d * k); const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.setTransform(k, 0, 0, k, -x * k, -z * k);
    const P = (q) => { g.beginPath(); q.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); }; g.globalCompositeOperation = 'lighter'; P(map.poly); g.lineWidth = .12; g.lineJoin = 'round'; g.strokeStyle = g.fillStyle = '#0f0'; g.stroke(); g.fill(); g.filter = `blur(${(.045 * k).toFixed(1)}px)`; g.lineWidth = .3; g.strokeStyle = '#0000ff'; g.stroke(); for (const b of map.blocks || []) { P(b); g.lineWidth = .16; g.stroke(); }
    g.filter = `blur(${(.35 * k).toFixed(1)}px)`; g.globalAlpha = .16; g.beginPath(); g.arc(M.START[0], M.START[1], .3, 0, TAU); g.fillStyle = '#00f'; g.fill(); g.filter = 'none'; return { cv: c, x, z, w, h: d };
  }
  function world(map, mob) {
    const T = TH[map.id] || TH.gravier, r = rng(map.id.length * 911 + map.id.charCodeAt(0) * 17), poly = map.poly, np = poly.length, bb = [map.xmin, 0, map.xmax, map.zmax], mx = (bb[0] + bb[2]) / 2, mz = bb[3] / 2, hx = (bb[2] - bb[0]) / 2, hz = bb[3] / 2, inP = (x, z) => M.physics.inside(poly, x, z), dE = (x, z) => { let d = 1e9; for (let i = 0; i < np; i++) d = Math.min(d, dSeg(x, z, poly[i], poly[(i + 1) % np])); return d; }, dist = (x, z) => Math.hypot(Math.max(0, Math.abs(x - mx) - hx), Math.max(0, Math.abs(z - mz) - hz)), sd = map.id.length;
    const flat = T.vil ? 26 : 5, gy = (x, z) => { const d = dist(x, z), n = noise(x * .05, z * .05, sd), n2 = noise(x * .017 + 5, z * .017, sd); if (T.sea && z > bb[3] + 9) return -sm(bb[3] + 9, bb[3] + 16, z) * 2.5; return sm(flat, flat + 14, d) * (n * .7 + .5) + sm(flat + 14, flat + 60, d) * (n2 * 7 + 4) + sm(70, 210, d) * (26 + 28 * noise(x * .008, z * .008, sd + 3)); };
    const S = B(), F = flora(r, gy), used = [], free = (x, z, d) => used.every((u) => Math.hypot(u[0] - x, u[1] - z) > d + u[2]), h = M.physics.WH, W1 = [.60, .43, .29], W2 = [.48, .34, .23];
    // Bordures en traverses de bois, arêtes adoucies
    const nrm = (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[0] - p[0]) / l, (q[1] - p[1]) / l, l]; }, t = .12, e = .012;
    const quad = (n, a, b, c, d, u0, u1, v0, v1, cl, ao) => { face(S, norm(n), [a, b, c, d], [[v0, u0], [v0, u1], [v1, u1], [v1, u0]], cl, ao || 1); };
    for (let i = 0; i < np; i++) {
      const a = poly[i], c = poly[(i + 1) % np], u = nrm(a, c), nx = -u[1], nz = u[0], up = nrm(poly[(i + np - 1) % np], a), un = nrm(c, poly[(i + 2) % np]), mit = (v) => clamp((v[0] * nz - v[1] * nx) === 0 ? 0 : 0, 0, 0), ex = (p, q) => { const cr = p[0] * q[1] - p[1] * q[0], ct = p[0] * q[0] + p[1] * q[1]; return cr > 1e-6 ? t * Math.tan(Math.atan2(cr, ct) / 2) : cr < -1e-6 ? -t * Math.tan(Math.atan2(-cr, ct) / 2) : 0; }, ea = ex(up, u), eb = ex(u, un), P = (s, o, y) => { const k = s ? u[2] + eb * o / t : -ea * o / t; return [a[0] + u[0] * k - nx * o, y, a[1] + u[1] * k - nz * o]; }, l = u[2] * .45, o0 = r() * 3; mat(S, 'wood', .7);
      quad([0, 1, 0], P(0, e, h), P(1, e, h), P(1, t - e, h), P(0, t - e, h), o0, o0 + l, 0, .24, W1); quad([nx, 1, nz], P(0, 0, h - e), P(1, 0, h - e), P(1, e, h), P(0, e, h), o0, o0 + l, 0, .03, W1); quad([-nx, 1, -nz], P(0, t, h - e), P(1, t, h - e), P(1, t - e, h), P(0, t - e, h), o0, o0 + l, 0, .03, W1);
      quad([nx, 0, nz], P(0, 0, -.02), P(1, 0, -.02), P(1, 0, h - e), P(0, 0, h - e), o0, o0 + l, .3, .5, W2, [.55, .55, 1, 1]); quad([-nx, 0, -nz], P(0, t, -.05), P(1, t, -.05), P(1, t, h - e), P(0, t, h - e), o0, o0 + l, .3, .5, W2, [.5, .5, 1, 1]);
    }
    for (const bl of map.blocks || []) { const xs = bl.map((p) => p[0]), zs = bl.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs); mat(S, 'stone', .85); box(S, (x0 + x1) / 2, h / 2, (z0 + z1) / 2, (x1 - x0) / 2, h / 2, (z1 - z0) / 2, [.80, .76, .68], { e: .014, s: [1.6, 1.6], w: 1, g: 1 }); }
    // Village autour de la place
    const WALLS = [[.93, .80, .60], [.95, .87, .72], [.88, .66, .48], [.94, .90, .80], [.90, .74, .58]], SH = [[.40, .56, .62], [.36, .48, .36], [.66, .34, .28], [.46, .52, .66], [.78, .72, .58]], RF = [.80, .46, .32];
    if (T.vil) for (let i = 0, a = 0; a < 26; a++) { const th = -.35 + a / 26 * TAU, R = 1, dx = Math.sin(th), dz = Math.cos(th), k = Math.min((hx + 13) / Math.max(.001, Math.abs(dx)), (hz + 12.5) / Math.max(.001, Math.abs(dz))) * R + r() * 2, x = mx + dx * k, z = mz + dz * k; if (T.sea && z > bb[3] + 3 || !free(x, z, 3.6) || z < -12) continue; const w = 2.4 + r() * 1.6; used.push([x, z, w]); S.T = chain(tr(x, 0, z), ry(Math.atan2(-dx, -dz))); mas(S, w, 2 + r() * .8, r() < .6 ? 5.2 : 3.4 + r(), WALLS[i % 5], RF.map((v) => v * (.9 + r() * .15)), SH[(i * 3 + 1) % 5], r); S.T = null; i++; }
    if (T.caf) { const x = mx + hx + 4.2, z = mz + 2; for (const [u, v] of [[0, 0], [2.6, 1.4], [.4, 3.2]]) if (free(x + u, z + v, .6)) { cafe(S, x + u, z + v, [[.86, .34, .26], [.95, .92, .84], [.86, .34, .26]][v > 3 ? 2 : v > 1 ? 1 : 0]); used.push([x + u, z + v, 1.2]); } }
    if (T.font) { const x = mx - hx - 3.6, z = bb[3] + 1.5; S.T = tr(x, 0, z); fountain(S); S.T = null; used.push([x, z, 1.9]); }
    if (T.vil) for (const [x, z] of [[mx - hx - 1.6, 2.2], [mx + hx + 1.6, 2.2], [mx - hx - 1.6, bb[3] + .6], [mx + hx + 1.6, bb[3] + .6]]) { S.T = tr(x, 0, z); lampPost(S); S.T = null; used.push([x, z, .4]); }
    if (T.sea) poleWall(S, mx - 34, bb[3] + 7, mx + 34, bb[3] + 7, 0, .7); else if (!T.vil) { poleWall(S, mx - hx - 9, bb[3] + 5, mx + hx + 9, bb[3] + 5, 0, .75); }
    for (const [x, z, a] of [[mx - hx - 1.5, mz, Math.PI / 2], [mx + hx + 1.5, mz - 2.6, -Math.PI / 2]]) if (dE(x, z) > .5 && free(x, z, .5)) { S.T = chain(tr(x, gy(x, z), z), ry(a)); bench(S); S.T = null; used.push([x, z, 1]); }
    // Arbres d'alignement, puis lointains
    const okT = (x, z) => !(z < 1 && Math.abs(x) < 2.6) && !(T.sea && z > bb[3] + 6);
    for (let a = 0, n = 0; n < (T.vil ? 9 : 16) && a < 900; a++) { const x = mx + (r() * 2 - 1) * (hx + 8), z = mz + (r() * 2 - 1) * (hz + 8), k = pickOf(T.t, r), s = SP[k][2] * (T.vil ? .72 : .6 + r() * .45); if (inP(x, z) || dE(x, z) < 1.5 || !okT(x, z) || !free(x, z, T.vil ? 1.8 : 1.4)) continue; used.push([x, z, 1]); F.put(k, 1, x, z, s, .85 + r() * .25); n++; }
    for (let a = 0, n = 0; n < (mob ? 90 : 160) && a < 3000; a++) { const q = r() * TAU, R = (T.vil ? 32 : 13) + Math.pow(r(), 1.4) * 60, x = mx + Math.cos(q) * (R + hx), z = mz + Math.sin(q) * (R + hz), k = pickOf(T.t, r); if (T.sea && z > bb[3] + 5 || !free(x, z, 1)) continue; F.put(k, 0, x, z, SP[k][2] * (.8 + r() * .5), .72 + r() * .3); n++; }
    for (let a = 0, n = 0; n < 9 && a < 300; a++) { const x = mx + (r() * 2 - 1) * (hx + 6), z = mz + (r() * 2 - 1) * (hz + 6); if (inP(x, z) || dE(x, z) < 1.1 || !okT(x, z) || !free(x, z, .6)) continue; used.push([x, z, .5]); if (T.vil) { S.T = tr(x, gy(x, z), z); mat(S, 'tile', .8); lathe(S, [[.2, 0], [.3, .34], [.34, .36], [.34, .42], [.28, .42], [.27, .36], [0, .36]], 16, [.86, .52, .36], [3, 1]); S.T = null; F.bush(x, z, .5); } else F.bush(x, z, .5 + r() * .5); n++; }
    if (T.fl) for (let a = 0, n = 0; n < 8 && a < 200; a++) { const x = mx + (r() * 2 - 1) * (hx + 3), z = mz + (r() * 2 - 1) * (hz + 3); if (inP(x, z) || dE(x, z) < .9 || !okT(x, z) || !free(x, z, .6)) continue; used.push([x, z, .5]); flowers(S, x, gy(x, z) - .02, z, .5 + r() * .5, [[.7, .5, .9], [.95, .85, .35], [.95, .95, .95]], a + 3); n++; }
    for (let a = 0, n = 0; n < (T.rk || 0) && a < 200; a++) { const x = mx + (r() * 2 - 1) * (hx + 7), z = mz + (r() * 2 - 1) * (hz + 7); if (inP(x, z) || dE(x, z) < .9 || !okT(x, z) || !free(x, z, .6)) continue; used.push([x, z, .5]); append(S, once('r' + a % 5, () => rock(a % 5 + 1)), chain(tr(x, gy(x, z) - .05, z), ry(r() * TAU), sc(.25 + r() * .55))); n++; }
    let grass = null; if (T.gr) { const n = Math.round(8000 * T.gr), v = new Float32Array(n * 8), g = T.g === 'forest' ? GREEN : T.gc; let k = 0; for (let a = 0; k < n && a < n * 5; a++) { const x = mx + (r() * 2 - 1) * (hx + 7), z = mz + (r() * 2 - 1) * (hz + 7); if (inP(x, z) || dE(x, z) < .2) continue; const q = .85 + r() * .4; v.set([x, gy(x, z) - .005, z, .05 + r() * .1, r() * TAU, g[0] * g[0] * 1.5 * q, g[1] * g[1] * 1.5 * q, g[2] * g[2] * 1.5 * q], k++ * 8); } grass = { m: once('tuft', tuft), v: v.subarray(0, k * 8) }; }
    const sea = T.sea ? { d: { v: new Float32Array([mx - 700, -.9, bb[3] + 8, mx + 700, -.9, bb[3] + 8, mx + 700, -.9, bb[3] + 860, mx - 700, -.9, bb[3] + 860]), i: new Uint32Array([0, 2, 1, 0, 3, 2]), fmt: [3] }, c: [.012, .075, .12, .96], s: .35 } : null, li = Object.assign({}, LIGHT[T.l], { exp: T.l === 'soir' ? .78 : .6, fog: LIGHT[T.l].fog * (T.l === 'brume' ? 6 : T.sea ? 1 : 3) });
    return { T, w: { light: li, statics: [{ d: fin(S) }], ground: { d: groundMesh(mx, mz, gy, T.gc, mob, 26, 260, T.g === 'rough' ? .35 : 0), a: T.g, b: 'grav', s: T.g === 'stone' ? .5 : T.g === 'rough' ? .8 : .7, sb: 1.1, pc: T.cc }, trees: F.list(), grass, mask: maskOf(map, bb), water: sea, far: Math.max(hx, hz) + 26, mid: [mx, 0, mz], depth: 60 } };
  }

  M.render = {
    create(cv) {
      const E = engine(cv, { key: 'petanque', layers: LAY, art: ARTS(), leaves: 4 }); if (!E) throw new Error('webgl2');
      const ballM = (l, r, k, c) => { const b = B(); mat(b, l, r, k, 1); surf(b, 28, 18, (i, j) => { const f = j / 18 * Math.PI, t = i / 28 * TAU; return [Math.sin(f) * Math.cos(t), -Math.cos(f), Math.sin(f) * Math.sin(t)]; }, { wrap: true, sg: -1, c, uv: (i, j) => [i / 28 * 2, j / 18] }); return E.mesh(fin(b)); };
      const ball = ballM('boule', .28, .95, [.93, .94, .96]), jack = ballM('wood', .5, 0, [.98, .62, .20]), dot = (() => { const b = B(); mat(b, 'glow', .06); surf(b, 10, 6, (i, j) => { const f = j / 6 * Math.PI, t = i / 10 * TAU; return [Math.sin(f) * Math.cos(t), -Math.cos(f), Math.sin(f) * Math.sin(t)]; }, { wrap: true, sg: -1, c: [1, .50, .12] }); return E.mesh(fin(b)); })();
      const halo = (() => { const b = B(); mat(b, 'glow', .08); for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, d = (i + 1) / 40 * TAU, P = (r, t) => [Math.cos(t) * r, 0, Math.sin(t) * r]; face(b, [0, 1, 0], [P(.80, a), P(1, a), P(1, d), P(.80, d)], [[0, 0], [1, 0], [1, 1], [0, 1]], [1, .42, .06]); } return E.mesh(fin(b)); })(), seg = (() => { const b = B(); mat(b, 'glow', .06); face(b, [0, 1, 0], [[-.5, 1, 0], [.5, 1, 0], [.5, 1, 1], [-.5, 1, 1]], [[0, 0], [1, 0], [1, 1], [0, 1]], [1, .46, .10]); return E.mesh(fin(b)); })();
      const TINT = [[1, 1, 1], [1.04, .97, .9], [.9, .96, 1.05]], VG = 9.81, P0Y = .5, spin = []; let cur = null, T0 = 0, lt = performance.now();
      const roll = (k, x, y, z, r) => { let s = spin[k]; if (!s) s = spin[k] = { x, z, R: rx(.7 + k) }; const dx = x - s.x, dz = z - s.z, l = Math.hypot(dx, dz); if (l > 1e-5 && l < 1) { const a = l / r, ux = dz / l, uz = -dx / l, c = Math.cos(a), n = Math.sin(a), t = 1 - c; s.R = mul([t * ux * ux + c, n * uz, t * ux * uz, 0, -n * uz, c, n * ux, 0, t * ux * uz, -n * ux, t * uz * uz + c, 0, 0, 0, 0, 1], s.R); } s.x = x; s.z = z; return chain(tr(x, y, z), s.R, sc(r)); };
      const Rn = {
        get lost() { return E.lost; }, resize() { E.resize(); },
        load(map) { cur = Object.assign(world(map, E.mob), { map }); E.load(cur.w); spin.length = 0; },
        /** Position écran (px CSS) d’un point du monde, ou [−999, −999] s’il est derrière la caméra. */
        project(x, y, z) { const v = E.vp; if (!v) return [-999, -999]; const a = v[0] * x + v[4] * y + v[8] * z + v[12], b = v[1] * x + v[5] * y + v[9] * z + v[13], w = v[3] * x + v[7] * y + v[11] * z + v[15]; return w <= 0 ? [-999, -999] : [(a / w * .5 + .5) * cv.clientWidth, (1 - (b / w * .5 + .5)) * cv.clientHeight]; },
        /** S = { cam (yaw de la caméra : elle tourne avec la visée), up (0 derrière le joueur → 1 vue relevée), yaw, pitch, arrow, hold, jack:{x,z}, objs:[{kind,x,y,z,r,i,c (teinte RGB)}], hc (teinte de la boule en main), lines:[{x0,z0,x1,z1}] } */
        frame(S) {
          if (E.lost || !cur) return; const now = performance.now(), dt = Math.min(.05, (now - lt) / 1000); lt = now; T0 += dt;
          const asp = cv.width / cv.height, fov = asp < 1.3 ? Math.min(2, 2 * Math.atan(Math.tan(.45) * 1.3 / asp)) : .9, k = S.up * S.up * (3 - 2 * S.up), j = S.jack, st = M.START, dx = Math.sin(S.cam), dz = Math.cos(S.cam);
          const eb = [st[0] - dx * .9, 1.55, st[1] - dz * .9], tb = [st[0] + dx * 7, .35, st[1] + dz * 7], eu = [j.x * .3, 3.8, j.z - 5], tu = [j.x, 0, j.z + .2], mixv = (a, b) => a.map((v, i) => lerp(v, b[i], k)), C = camera(mixv(eb, eu), mixv(tb, tu), fov), items = [];
          items.push({ m: halo, ns: 1, nr: 1, M: chain(tr(j.x, .005, j.z), sc(.22, 1, .22)) }); for (const l of S.lines || []) { const x = l.x1 - l.x0, z = l.z1 - l.z0; items.push({ m: seg, ns: 1, M: chain(tr(l.x0, .004, l.z0), ry(Math.atan2(x, z)), sc(.035, .004, Math.hypot(x, z))) }); }
          S.objs.forEach((o, i) => items.push({ m: o.kind === 'j' ? jack : ball, M: roll(i, o.x, o.y, o.z, o.r), tint: o.kind === 'j' ? null : o.c || TINT[(o.i || 0) % 3] })); if (S.hold) items.push({ m: ball, M: chain(tr(st[0], P0Y, st[1]), rx(.5), sc(.0375)), tint: S.hc || TINT[(S.hold - 1) % 3] });
          if (S.arrow) { const v = 6, c = Math.cos(S.pitch), vx = Math.sin(S.yaw) * c * v, vy = Math.sin(S.pitch) * v, vz = Math.cos(S.yaw) * c * v; for (let n = 1; n <= 22; n++) { const t = .04 + n * .04, y = P0Y + vy * t - VG * t * t / 2; if (y > .01) items.push({ m: dot, ns: 1, M: chain(tr(st[0] + vx * t, y, st[1] + vz * t), sc(.018 * (1 - n * .018))) }); } }
          E.frame({ t: T0, eye: C.eye, F: C.F, R: C.R, U: C.U, th: C.th, near: .1, wind: [1.4, .6], focus: k > .5 ? [j.x, 0, j.z] : [dx * 5, 0, st[1] + dz * 5], sr: k > .5 ? 5 : 8, items, balls: [] });
        },
      };
      return Rn;
    },
  };
})();
