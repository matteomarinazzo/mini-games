// Rendu WebGL2 du Minigolf, dans la lignée du Golf 3D : matières cuites sur le GPU, deux cascades d'ombres, ciel, eau réfléchissante, arbres et herbe, balle alvéolée.
// Le parcours (sol, rampes, bordures, zones) vient des données de maps.js ; chaque carte a son ambiance (TH).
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
    bark: [3., 'float H(vec2 u){float d=fb(u*vec2(5.,3.),vec2(5.,3.));return smoothstep(.15,.8,vn(vec2(u.x*14.+d*6.,u.y*4.),vec2(14.,4.)))*.7+fb(u*vec2(24.,12.),vec2(24.,12.))*.3;}vec4 C(vec2 u,float h){return vec4(mix(vec3(.24,.22,.2),vec3(.62,.58,.54),h),h*.5);}'],
    planks: [2.2, FIB + 'float H(vec2 u){float p=u.x*5.,i=floor(p),f=fract(p),g=smoothstep(0.,.05,f)*smoothstep(1.,.95,f);return (gr(vec2(u.x,fract(u.y+h1(vec2(i,3.)))))*.45+.5)*g;}vec4 C(vec2 u,float h){float i=floor(u.x*5.);return vec4(mix(vec3(.16),vec3(.6,.57,.53),smoothstep(.1,.85,h))*(.8+.4*h1(vec2(i,9.))),h);}'],
    stone: [2.4, 'vec4 bk(vec2 u){vec2 p=u*vec2(4.,8.);float r=floor(p.y);p.x+=h1(vec2(r,4.))*.8+.5*mod(r,2.);vec2 i=vec2(mod(floor(p.x),4.),r),f=fract(p);vec2 w=vec2(fb(u*16.,vec2(16.)),fb(u*16.+5.,vec2(16.)))*.12-.06;f+=w;vec2 e=min(f,1.-f)*vec2(2.,1.);return vec4(i,min(e.x,e.y),h1(i+2.));}float H(vec2 u){vec4 b=bk(u);return smoothstep(.02,.16,b.z)*(.55+.2*b.w)+fb(u*24.,vec2(24.))*.3;}vec4 C(vec2 u,float h){vec4 b=bk(u);vec3 c=mix(vec3(.42,.41,.4),vec3(.62,.6,.56),b.w)*(.65+.55*fb(u*20.,vec2(20.)));return vec4(mix(vec3(.3),c,smoothstep(.02,.12,b.z)),h*.5);}'],
    tile: [3., 'float H(vec2 u){vec2 p=u*vec2(10.,8.);float r=fract(p.y),c=abs(fract(p.x)-.5)*2.;return sqrt(max(0.,1.-c*c))*.7*(.75+.25*(1.-r))+smoothstep(0.,.12,r)*.2;}vec4 C(vec2 u,float h){vec2 i=floor(u*vec2(10.,8.));return vec4(vec3(.36+.22*h)*(.72+.5*h1(i+3.)),.3);}'],
    plaster: [.6, 'float H(vec2 u){return fb(u*14.,vec2(14.))*.6+fb(u*70.,vec2(70.))*.4;}vec4 C(vec2 u,float h){float k=fb(u*3.,vec2(3.));return vec4(vec3(.47+.06*h)*(.92+.16*k),.2);}'],
    cloth: [1., 'float H(vec2 u){vec2 p=u*64.;float a=abs(sin(p.x*3.14159)),b=abs(sin(p.y*3.14159)),c=mod(floor(p.x)+floor(p.y),2.);return mix(a,b,c)*.7+fb(u*8.,vec2(8.))*.3;}vec4 C(vec2 u,float h){return vec4(vec3(.42+.12*h)*(.92+.16*fb(u*6.,vec2(6.))),h*.3);}'],
    metal: [.3, 'float H(vec2 u){return vn(u*vec2(220.,6.),vec2(220.,6.))*.6+fb(u*9.,vec2(9.))*.4;}vec4 C(vec2 u,float h){return vec4(vec3(.46+.08*h),.55+.4*h);}'],
    rock: [3.2, 'float H(vec2 u){float s=0.,a=.5;vec2 p=u*5.;vec2 e=vec2(5.);for(int i=0;i<6;i++){s+=a*(1.-abs(vn(p,e)*2.-1.));p*=2.;e*=2.;a*=.5;}return s;}vec4 C(vec2 u,float h){float k=fb(u*4.+3.,vec2(4.));return vec4(mix(vec3(.28),vec3(.62,.61,.58),smoothstep(.35,.95,h))*(.8+.4*k),h*.5);}'],
    rough: [1.7, LY + 'float H(vec2 u){float a=ly(u,64.,12.,0.),b=ly(u,54.,11.,1.),c=ly(u,58.,11.,-1.),d=ly(u.yx,50.,11.,1.);return max(a,max(b,max(c,d))*.92)*.6+fb(u*16.,vec2(16.))*.4;}vec4 C(vec2 u,float h){float k=fb(u*6.+2.,vec2(6.)),y=vn(u*110.,vec2(110.));return vec4(mix(vec3(.3,.33,.27),mix(vec3(.53,.55,.45),vec3(.68,.62,.44),k*k*1.3),smoothstep(.3,.85,h))*(.85+.3*y),h);}'],
    short: [.9, LY + 'float H(vec2 u){float a=ly(u,128.,30.,0.),b=ly(u,116.,28.,1.),c=ly(u.yx,122.,28.,-1.);return max(a,max(b,c))*.6+fb(u*30.,vec2(30.))*.4;}vec4 C(vec2 u,float h){float k=fb(u*8.+2.,vec2(8.));return vec4(mix(vec3(.4,.42,.37),vec3(.58,.57,.5),smoothstep(.3,.85,h))*(.88+.24*k),h);}'],
    sand: [1.1, 'float H(vec2 u){float w=fb(u*6.,vec2(6.));return (sin((u.y+w*.09)*6.2832*13.)*.5+.5)*.35+fb(u*22.,vec2(22.))*.4+vn(u*200.,vec2(200.))*.25;}vec4 C(vec2 u,float h){float g=vn(u*256.,vec2(256.));return vec4(mix(vec3(.45,.44,.41),vec3(.54,.535,.52),h)*(.9+.2*g),h);}'],
    path: [1.3, VO + 'float H(vec2 u){vec2 a=vo(u*46.,46.),b=vo(u*90.+5.,90.);return smoothstep(.6,.1,a.x)*.55+smoothstep(.6,.1,b.x)*.25+fb(u*12.,vec2(12.))*.2;}vec4 C(vec2 u,float h){float k=fb(u*5.+7.,vec2(5.));return vec4(mix(vec3(.4),vec3(.58,.57,.55),h)*(.8+.4*k),h);}'],
    ripple: [2., 'float H(vec2 u){return fb(u*7.,vec2(7.))*.6+fb(u*vec2(13.,9.)+3.,vec2(13.,9.))*.4;}vec4 C(vec2 u,float h){return vec4(vec3(h),1.);}'],
    glow: [0., 'float H(vec2 u){return .5;}vec4 C(vec2 u,float h){return vec4(.5);}'],
    snow: [1.2, 'float H(vec2 u){return fb(u*5.,vec2(5.))*.8+fb(u*40.,vec2(40.))*.2;}vec4 C(vec2 u,float h){return vec4(vec3(.47+.05*h)*(.96+.08*vn(u*256.,vec2(256.))),.5);}'],
    ice: [.5, 'float H(vec2 u){float a=fb(u*4.,vec2(4.)),c=abs(vn(vec2(u.x*9.+a*5.,u.y*7.),vec2(9.,7.))-.5),d=abs(vn(vec2(u.x*31.,u.y*5.+a*3.),vec2(31.,5.))-.5);return a*.4+smoothstep(.05,0.,c)*.35+smoothstep(.03,0.,d)*.25;}vec4 C(vec2 u,float h){float a=fb(u*3.+4.,vec2(3.));return vec4(mix(vec3(.40,.46,.49),vec3(.52,.53,.54),a)+vec3(.05)*smoothstep(.5,.8,h),.9-.5*h);}'],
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
  const LAY = ['flat', 'glow', 'wood', 'bark', 'planks', 'stone', 'tile', 'plaster', 'cloth', 'metal', 'rock', 'rough', 'short', 'sand', 'path', 'ripple', 'snow', 'ice'], L = { flat: 0, glow: 1, wood: 2, bark: 3, planks: 4, stone: 5, tile: 6, plaster: 7, cloth: 8, metal: 9, rock: 10, rough: 11, short: 12, sand: 13, path: 14, ripple: 15, snow: 16, ice: 17, sign: 18, glass: 19, leaf: 20, spruce: 21, pine: 22, palm: 23 };
  const mat = (b, l, r = .8, m = 0, w = 0) => { b.M = [L[l], r, m, w]; return b; }, add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  const needles = (g, r, x, y, a, len, n, nl, h, l0, l1) => { for (let i = 0; i < n; i++) { const t = i / n, px = x + Math.cos(a) * len * t, py = y + Math.sin(a) * len * t, k = nl * (1 - t * .55) * (.7 + r() * .5); for (const s of [-1, 1]) { const q = a + s * (.95 - t * .35 + r() * .25); g.strokeStyle = `hsl(${h + r() * 34},${24 + r() * 22}%,${lerp(l0, l1, r())}%)`; g.lineWidth = 2.6; g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(q) * k, py + Math.sin(q) * k); g.stroke(); } } };
  const twig = (g, x, y, a, len, w) => { g.strokeStyle = '#4b3826'; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); g.stroke(); };
  const ARTS = () => [
    { draw(g) { g.fillStyle = '#23402f'; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 20; i++) { const x = (i % 5) * 102.4, y = Math.floor(i / 5) * 128; g.strokeStyle = '#d9b56a'; g.lineWidth = 3; g.strokeRect(x + 7, y + 7, 88.4, 114); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#d9b56a'; g.font = '700 17px sans-serif'; g.fillText('TROU', x + 51, y + 27); g.fillStyle = '#f3ead6'; g.font = '800 58px sans-serif'; g.fillText(i + 1, x + 51, y + 66); g.fillStyle = '#d9b56a'; g.font = '700 16px sans-serif'; g.fillText('PAR 3', x + 51, y + 105); } } },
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
  const STY = {
    valley: { wall: [.95, .9, .8], roof: [.72, .42, .32], trim: [.5, .36, .25], base: [.78, .74, .68], sun: [.95, .93, .86] }, lake: { wall: [.62, .5, .4], roof: [.42, .42, .44], trim: [.9, .88, .82], base: [.66, .64, .6], sun: [.85, .55, .4] }, forest: { wall: [.58, .42, .3], roof: [.36, .4, .36], trim: [.82, .74, .6], base: [.6, .58, .55], sun: [.5, .62, .45] },
    mountain: { wall: [.6, .42, .28], roof: [.38, .34, .32], trim: [.92, .88, .8], base: [.7, .68, .66], sun: [.82, .36, .3] }, royal: { wall: [.96, .93, .87], roof: [.4, .44, .5], trim: [.86, .78, .6], base: [.84, .81, .75], sun: [.36, .46, .6] }, coast: { wall: [.94, .82, .64], roof: [.84, .46, .32], trim: [.6, .4, .27], base: [.82, .76, .66], sun: [.97, .95, .9] }, champ: { wall: [.9, .89, .86], roof: [.32, .42, .38], trim: [.3, .32, .34], base: [.72, .71, .69], sun: [.3, .55, .42] },
  };
  function hip(b, x, z, hx, hz, y, h, c, ov = .7) {   // toit à quatre pans, faîtage dans la longueur
    const a = hx + ov, d = hz + ov, r = Math.max(.1, a - d), A = [x - a, y, z - d], C = [x + a, y, z - d], D = [x + a, y, z + d], E = [x - a, y, z + d], P = [x - r, y + h, z], Q = [x + r, y + h, z], k = .22, sl = Math.hypot(h, d); mat(b, 'tile', .85);
    face(b, norm([0, d, d * 0 + h]), [E, D, Q, P], [[0, 0], [2 * a * k, 0], [(a + r) * k, sl * k], [(a - r) * k, sl * k]], c); face(b, norm([0, d, -h]), [C, A, P, Q], [[0, 0], [2 * a * k, 0], [(a + r) * k, sl * k], [(a - r) * k, sl * k]], c);
    face(b, norm([h, d, 0]), [D, C, Q, Q], [[0, 0], [2 * d * k, 0], [d * k, sl * k], [d * k, sl * k]], c); face(b, norm([-h, d, 0]), [A, E, P, P], [[0, 0], [2 * d * k, 0], [d * k, sl * k], [d * k, sl * k]], c);
    mat(b, 'wood', .8); box(b, x, y - .1, z, a - .05, .1, d - .05, [.55, .42, .32], { e: .02 }); mat(b, 'tile', .8); for (const [p, q] of [[P, Q], [A, P], [E, P], [C, Q], [D, Q]]) tube(b, [p, q], .14, 6, c.map((v) => v * .9), [1, 1]);
  }
  const windowAt = (b, x, y, z, w, h, n, trim) => { const s = cross([0, 1, 0], n), P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [x + s[0] * w * i + n[0] * .04, y + h * j, z + s[2] * w * i + n[2] * .04]); mat(b, 'glass', .22, .1); face(b, n, P, [[0, 0], [1, 0], [1, 1], [0, 1]], [1, 1, 1]); mat(b, 'plaster', .8); const f = (dx, dy, hx, hy) => box(b, x + s[0] * dx + n[0] * .05, y + dy, z + s[2] * dx + n[2] * .05, Math.abs(s[0]) * hx + Math.abs(n[0]) * .07, hy, Math.abs(s[2]) * hx + Math.abs(n[2]) * .07, trim, { e: .01 }); f(0, -h - .06, w + .14, .07); f(0, h + .05, w + .1, .06); f(-w - .05, 0, .06, h); f(w + .05, 0, .06, h); };
  function parasol(b, x, y, z, c) { mat(b, 'wood', .7); tube(b, [[x, y, z], [x, y + 2.5, z]], .03, 6, [.6, .45, .32]); mat(b, 'cloth', .9); for (let k = 0; k < 8; k++) { const a = k * TAU / 8, d = (k + 1) * TAU / 8, m = (a + d) / 2, P = (t, r, h) => [x + Math.cos(t) * r, y + h, z + Math.sin(t) * r]; face(b, norm([Math.cos(m) * .4, 1, Math.sin(m) * .4]), [P(a, 1.55, 2.12), P(d, 1.55, 2.12), [x, y + 2.62, z], [x, y + 2.62, z]], [[0, 0], [1, 0], [.5, 1], [.5, 1]], c); face(b, [Math.cos(m), 0, Math.sin(m)], [P(a, 1.55, 1.95), P(d, 1.55, 1.95), P(d, 1.55, 2.12), P(a, 1.55, 2.12)], [[0, 0], [1, 0], [1, .1], [0, .1]], c.map((v) => v * .93)); } }
  function clubhouse(b, s) {   // façade vers +z, terrasse devant
    const y0 = -1.2; mat(b, 'stone', .9); box(b, 0, y0 / 2 + .1, 0, 12.7, .75, 6.2, s.base, { s: [.5, .5], e: .05 }); mat(b, 'plaster', .92); box(b, 0, 3.3, 0, 12.5, 3.1, 6, s.wall, { s: [.25, .25], e: .04 }); box(b, 15.5, 2.1, -.5, 4.2, 2, 4.6, s.wall, { s: [.25, .25], e: .04 }); mat(b, 'wood', .8); box(b, 0, 3.4, 0, 12.56, .1, 6.06, s.trim, { e: .02 });
    hip(b, 0, 0, 12.5, 6, 6.4, 2.9, s.roof); hip(b, 15.5, -.5, 4.2, 4.6, 4.1, 1.9, s.roof, .55); mat(b, 'plaster', .9); box(b, -8, 8.9, -1.6, .55, 1.4, .55, s.wall, { e: .03 }); box(b, -8, 10.35, -1.6, .7, .1, .7, s.trim);
    for (let i = -4; i <= 4; i++) { windowAt(b, i * 2.6, 5, 6, .62, .85, [0, 0, 1], s.trim); windowAt(b, i * 2.6, 5, -6, .62, .85, [0, 0, -1], s.trim); if (i) windowAt(b, i * 2.6, 1.75, 6, .85, 1.15, [0, 0, 1], s.trim); windowAt(b, i * 2.6, 1.9, -6, .7, .9, [0, 0, -1], s.trim); } for (const z of [-3, 0, 3]) { windowAt(b, -12.5, 5, z, .62, .85, [-1, 0, 0], s.trim); windowAt(b, -12.5, 1.9, z, .7, .9, [-1, 0, 0], s.trim); } for (const z of [-2.6, 1.4]) windowAt(b, 19.7, 2, z, .8, .95, [1, 0, 0], s.trim); windowAt(b, 15.5, 2, 4.1, 1.5, 1, [0, 0, 1], s.trim); windowAt(b, 0, 1.6, 6, 1.05, 1.5, [0, 0, 1], s.trim);
    // Loggia à colonnes
    mat(b, 'plaster', .85); for (let i = 0; i < 6; i++) { const x = -7.5 + i * 3; b.T = chain(b.T0, tr(x, 0, 9)); lathe(b, [[.28, 0], [.28, .16], [.2, .24], [.18, 2.55], [.25, 2.68], [.27, 2.86]], 12, s.wall, [1, .5]); b.T = b.T0; } mat(b, 'wood', .8); box(b, 0, 2.98, 9, 8, .13, .24, s.trim, { e: .02 }); for (let i = -8; i <= 8; i++) box(b, i * .95, 3.12, 7.6, .06, .08, 1.7, s.trim, { e: .01 });
    // Terrasse
    mat(b, 'stone', .9); box(b, 0, -.42, 11, 13.4, .5, 5, s.base, { s: [.4, .4], e: .04 }); for (let i = 0; i < 3; i++) box(b, 0, -.18 - i * .2, 16.2 + i * .34, 2.6, .12, .24, s.base, { s: [.5, .5], e: .03 }); mat(b, 'plaster', .85);
    for (let i = -13; i <= 13; i++) if (Math.abs(i) > 3) { b.T = chain(b.T0, tr(i, .08, 15.6)); lathe(b, [[.1, 0], [.06, .08], [.1, .3], [.06, .52], [.1, .6]], 7, s.wall, [1, 1]); b.T = b.T0; } for (const x of [-8.2, 8.2]) box(b, x, .74, 15.6, 5.1, .07, .15, s.wall, { e: .03 });
    for (const [x, z] of [[-10.5, 11.2], [-6.2, 13.2], [6.2, 13.2], [10.5, 11.2], [-2.6, 12.6], [2.8, 12]]) { parasol(b, x, .08, z, s.sun); mat(b, 'wood', .6); b.T = chain(b.T0, tr(x, .08, z)); lathe(b, [[.25, 0], [.05, .06], [.05, .7], [.55, .72], [.55, .77], [0, .78]], 14, [.72, .56, .4]); for (let k = 0; k < 4; k++) { const a = k * TAU / 4 + .6, q = [Math.cos(a) * 1.02, Math.sin(a) * 1.02]; b.T = chain(b.T0, tr(x + q[0], .08, z + q[1]), ry(-a + Math.PI / 2)); box(b, 0, .44, 0, .22, .03, .22, [.55, .4, .28], { e: .01 }); box(b, 0, .74, .21, .22, .2, .02, [.55, .4, .28], { e: .01 }); for (const [u, v] of [[-.19, -.19], [.19, -.19], [-.19, .19], [.19, .19]]) box(b, u, .21, v, .018, .21, .018, [.45, .33, .24], { e: 0 }); } b.T = b.T0; }
  }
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
  const VSF = HEAD + FR + 'layout(location=0) in vec3 aP;layout(location=1) in vec2 aD;layout(location=2) in vec4 aR;layout(location=3) in float aK;out vec3 vW;out vec2 vD;out vec4 vR;out float vK;' +
    'void main(){vW=aP;vD=aD;vR=aR;vK=aK;gl_Position=uVP*vec4(aP,1.);}';
  const FSF = HEAD + 'in vec3 vW;in vec2 vD;in vec4 vR;in float vK;uniform float uTm;out vec4 o;' +
    'void main(){if(vK<-1.5){float u=vD.x,f=fract(vD.y*2.),a=smoothstep(.2,.12,abs(f-(.72-abs(u)*.55)))*step(abs(u),.95)*vR.x;o=vec4(.7,.95,1.,a);return;}' +
    'if(vK<-.5){float u=vW.x-(vR.x+vR.z)*.5,w=vW.z-vR.y,e=min(min(vW.x-vR.x,vR.z-vW.x),min(vW.z-vR.y,vR.w-vW.z));float f=fract((w+abs(u)*.7)/.3),p=.6+.4*sin(uTm*5.);' +
    'vec3 c=mix(vec3(.1,.17,.42),vec3(.5,.84,1.)*p,smoothstep(.36,.3,f));if(e<.07)c=vec3(.92,.94,.96);o=vec4(c,1.);return;}' +
    'if(vK<.5){float a=vR.x*smoothstep(0.,.45,vD.x)*(1.-vD.y*vD.y);o=vec4(.88,.97,1.,a*.8);return;}' +
    'vec2 d=vD,q=vec2(-d.y,d.x);float u=dot(vW.xz,d)-uTm*(vK-1.),v=dot(vW.xz,q);float fu=fract(u/.5),fv=fract(v/.44)-.5;' +
    'float ar=smoothstep(.13,.08,abs(fu-(.78-abs(fv)*1.1)))*step(abs(fv),.34);' +
    'float e=min(min(vW.x-vR.x,vR.z-vW.x),min(vW.z-vR.y,vR.w-vW.z));' +
    'vec3 c=mix(vec3(.1,.36,.44),vec3(.74,.96,1.),ar*.92);c=mix(c,vec3(.62,.92,1.),smoothstep(.06,.03,e)*.85);o=vec4(c,1.);}';
  // ── Matières du parcours ── couleur en racine d'albédo, m = { l couche, r rugosité, k métal, s tuiles/m, d fibres dans la longueur }
  const col = (r, g, b, l = 'flat', ro = .85, s = 1, d = 0, k = 0) => Object.assign([r, g, b], { m: { l, r: ro, s, d, k } }), set = (c, r, g, b, l, ro, s, d) => { c[0] = r; c[1] = g; c[2] = b; c.m = { l, r: ro, s, d: d || 0, k: 0 }; };
  const FELT = col(.34, .62, .34, 'short', .95, 1.5), FELT2 = col(.30, .56, .31, 'short', .95, 1.5), SAND = col(.96, .84, .62, 'sand', .95, .9), SAND2 = SAND, ICE = col(.80, .92, 1, 'ice', .12, .5), ICE2 = ICE, WT = col(.80, .57, .37, 'wood', .55, .8, 1), WS = col(.70, .48, .30, 'wood', .65, .8, 1), WE = null, CURB = col(.86, .68, .45, 'wood', .55, .8, 1), CURBS = col(.70, .5, .32, 'wood', .65, .8, 1),
    PADA = col(.45, .85, 1, 'cloth', .7, 2), PADB = col(.16, .26, .58, 'cloth', .8, 2), PADF = col(.94, .95, .97, 'cloth', .7, 2), BUMP = col(.86, .22, .16, 'flat', .3), BUMPC = col(.97, .93, .85, 'flat', .35), RIM = col(.95, .94, .9, 'flat', .3), PCOL = [[1, .5, .14], [.3, .62, 1], [1, .82, .2], [.85, .4, 1]].map((c) => col(c[0], c[1], c[2], 'glow', .35)), DEFM = { l: 'flat', r: .9, s: 1, d: 0, k: 0 };
  const TB = () => { const b = B(); b.turf = B(); return b; };
  /** Face plate : matière portée par la couleur, texture à plat dans le repère du monde (fibres le long du plus grand côté pour le bois). */
  function pface(b, n, ps, c, m = 0) {
    const q = typeof c[0] === 'number' ? c : c[0], mt = q.m || DEFM, N = norm(n), t = m === 1 && b.turf ? b.turf : b; let V = null; t.M = [L[mt.l], mt.r, mt.k, 0];
    if (mt.d) { let best = 0; for (let i = 0; i < 4; i++) { const p = ps[i], e = ps[(i + 1) % 4], d = [e[0] - p[0], e[1] - p[1], e[2] - p[2]], l = dot(d, d); if (l > best) { best = l; V = d; } } V = V && norm(V); }
    if (!V) V = Math.abs(N[1]) > .5 ? [0, 0, 1] : [0, 1, 0]; const U = norm(cross(N, V)), o = mt.d ? Math.abs(Math.sin(ps[0][0] * 3.1 + ps[0][2] * 7.7)) * 3 : 0;
    face(t, N, ps, ps.map((p) => [dot(p, U) * mt.s * (mt.d ? 1.9 : 1) + o, dot(p, V) * mt.s * (mt.d ? .45 : 1)]), c, Math.abs(N[1]) > .5 ? 1 : ps.map((p) => clamp(.55 + p[1] * 2.6, .5, 1)));
  }
  const pbox = (b, x0, y0, z0, x1, y1, z1, c) => { const mt = (c && c.m) || DEFM; b.M = [L[mt.l], mt.r, mt.k, 0]; box(b, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2, c, Object.assign({ e: .012, s: [mt.s, mt.s], w: 1 }, mt.l === 'stone' ? { g: 1 } : null)); };
  function disc(b, cx, cz, r, yf, c, n = 24) { for (let i = 0; i < n; i++) { const a = i / n * TAU, d = (i + 1) / n * TAU, P = (t) => { const x = cx + Math.cos(t) * r, z = cz + Math.sin(t) * r; return [x, yf(x, z), z]; }, p = P(d); pface(b, [0, 1, 0], [[cx, yf(cx, cz), cz], P(a), p, p], c); } }
  function ring(b, cx, cz, r0, r1, yf, c, n = 32) { for (let i = 0; i < n; i++) { const a = i / n * TAU, d = (i + 1) / n * TAU, P = (r, t) => { const x = cx + Math.cos(t) * r, z = cz + Math.sin(t) * r; return [x, yf(x, z), z]; }; pface(b, [0, 1, 0], [P(r0, a), P(r1, a), P(r1, d), P(r0, d)], c); } }
  /** Coupe : gobelet clair, sombre au fond, cerclé de métal. */
  function pit(b, h, r, n = 28) {
    const cx = h.cup[0], cz = h.cup[1], bt = h.cupY - h.depth; mat(b, 'flat', .6); for (let i = 0; i < n; i++) { const a = i / n * TAU, d = (i + 1) / n * TAU, m = (a + d) / 2, P = (t, y) => { const x = cx + Math.cos(t) * r, z = cz + Math.sin(t) * r; return [x, y === null ? h.Gb(x, z) : y, z]; }; face(b, [-Math.cos(m), .2, -Math.sin(m)], [P(a, null), P(d, null), P(d, bt), P(a, bt)], [[0, 0], [1, 0], [1, 1], [0, 1]], [.92, .92, .88], [.9, .9, .3, .3]); }
    disc(b, cx, cz, r, () => bt, [.35, .35, .33], n);
  }
  function rim(b, x, z, r, yf) { b.M = [L.metal, .3, .8, 0]; const n = 36; surf(b, n, 4, (i, j) => { const t = i / n * TAU, a = j / 4 * Math.PI, q = r + .011 - Math.cos(a) * .011, px = x + Math.cos(t) * q, pz = z + Math.sin(t) * q; return [px, yf(px, pz) + Math.sin(a) * .006, pz]; }, { wrap: true, c: [.95, .94, .92], sg: -1 }); }
  function drum(b, cx, cz, r, y0, y1, cs, ct) { b.M = [L.flat, cs.m ? cs.m.r : .5, 0, 0]; b.T = tr(cx, 0, cz); lathe(b, [[r, y0], [r, y1 * .28], [r * 1.0, y1 * .30], [r * 1.05, y1 * .34], [r * 1.05, y1 * .62], [r, y1 * .66], [r, y1 - .02], [r - .02, y1]], 32, (i, j) => (j >= 2 && j <= 5 ? cs : ct)); lathe(b, [[r - .02, y1], [r * .5, y1 + .012], [0, y1 + .015]], 32, ct); b.M = [L.metal, .3, .8, 0]; lathe(b, [[.05, y1 + .01], [.05, y1 + .03], [.03, y1 + .04], [0, y1 + .042]], 16, [.9, .9, .92]); b.T = null; }
  const cyl = (b, cx, cz, r, y0, y1, cs, ct) => { if (cs === BUMP || cs === WS) return drum(b, cx, cz, r, y0, y1, cs === BUMP ? BUMP : col(.24, .45, .75, 'flat', .35), BUMPC); b.M = [L.stone, .85, 0, 0]; b.T = tr(cx, 0, cz); lathe(b, [[r, y0], [r, y1]], 28, [.72, .72, .74], [4, 1]); b.T = null; disc(b, cx, cz, r, () => y1, col(.7, .7, .74, 'stone', .85, 1.5), 28); };
  /** Portail : socle de pierre, anneaux lumineux, arceaux et losange flottant. */
  function gate(b, x, z, y, c) {
    const f = () => y + .016, H = y + .38, dk = Object.assign(c.map((v) => v * .22), { m: { l: 'flat', r: .25, s: 1, d: 0, k: 0 } }), hot = Object.assign(c.map((v) => .5 + .5 * v), { m: { l: 'glow', r: .55, s: 1, d: 0, k: 0 } });
    cyl(b, x, z, .3, y, y + .014, null, null); ring(b, x, z, .2, .28, f, c, 36); disc(b, x, z, .19, f, dk, 28); disc(b, x, z, .09, () => y + .018, hot, 20);
    for (const ax of [0, 1]) { b.M = [L.metal, .3, .8, 0]; const P = (R) => Array.from({ length: 33 }, (v, i) => { const t = i / 32 * TAU; return ax ? [x, H + Math.sin(t) * R, z + Math.cos(t) * R] : [x + Math.cos(t) * R, H + Math.sin(t) * R, z]; }); tube(b, P(.32), .018, 8, [.6, .62, .66]); b.M = [L.glow, .4, 0, 0]; tube(b, P(.295), .009, 6, c); }
    b.M = [L.glow, .5, 0, 0]; b.T = tr(x, H, z); lathe(b, [[0, -.13], [.085, 0], [0, .13]], 4, hot); b.T = null;
  }
  /** Bordure à arêtes adoucies : dessus, chanfreins et flancs entre u0 et u1. */
  function rail(b, X, V, e, u0, y0, u1, y1, t) {
    const c = .012, s = (y1 - y0) / (u1 - u0 || 1), l = Math.hypot(s, 1), up = [-s * e.u[0] / l, 1 / l, -s * e.u[1] / l], q = (o0, d0, o1, d1, n, m) => pface(b, n, [V(X(u0, o0), y0 + d0), V(X(u1, o0), y1 + d0), V(X(u1, o1), y1 + d1), V(X(u0, o1), y0 + d1)], m), k = .7071;
    q(c, 0, t - c, 0, up, WT); q(0, -c, c, 0, [-e.o[0] * k, k, -e.o[1] * k], WT); q(t, -c, t - c, 0, [e.o[0] * k, k, e.o[1] * k], WT);
    for (const [o, sg] of [[0, -1], [t, 1]]) pface(b, [e.o[0] * sg, 0, e.o[1] * sg], [V(X(u0, o), o ? -.25 : 0), V(X(u1, o), o ? -.25 : 0), V(X(u1, o), y1 - c), V(X(u0, o), y0 - c)], WS);
  }
  /** Fosse sous le niveau du sol (vide ou bassin) : quatre parois qui s'assombrissent et un fond. */
  function well(b, v, y, cb, cs, lo) {
    const x0 = v[0] - v[2] / 2, x1 = v[0] + v[2] / 2, z0 = v[1] - v[3] / 2, z1 = v[1] + v[3] / 2, U = [[0, 0], [1, 0], [1, 1], [0, 1]]; pface(b, [0, 1, 0], [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], cb);
    for (const [n, p, q] of [[[0, 0, 1], [x0, z0], [x1, z0]], [[0, 0, -1], [x1, z1], [x0, z1]], [[1, 0, 0], [x0, z1], [x0, z0]], [[-1, 0, 0], [x1, z0], [x1, z1]]]) { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) * cs.m.s; b.M = [L[cs.m.l], .9, 0, 0]; face(b, n, [[p[0], y, p[1]], [q[0], y, q[1]], [q[0], 0, q[1]], [p[0], 0, p[1]]], [[0, y * cs.m.s], [l, y * cs.m.s], [l, 0], [0, 0]], cs, [lo, lo, .85, .85]); }
  }
  function build(h) {
    const b = TB(), rb = b, { inPoly, inR } = M.physics, S = .05, xs = h.poly.map((p) => p[0]), zs = h.poly.map((p) => p[1]);
    const bx0 = Math.min(...xs), bz0 = Math.min(...zs), nx = Math.round((Math.max(...xs) - bx0) / S), nz = Math.round((Math.max(...zs) - bz0) / S);
    const ok = (x, z) => inPoly(x, z, h.poly) && !h.voids.some((r) => inR(x, z, r)) && !h.water.some((r) => inR(x, z, r)) && !h.ramps.some((r) => inR(x, z, r));
    const tint = (x, z, base) => {   // couleur du feutre : sable, glace, boost (bandes ⟂ à la direction), trampoline, vent
      for (const q of h.zones) if (inR(x, z, q.r)) {
        if (q.t === 1) return (Math.floor(x / .3) + Math.floor(z / .3)) & 1 ? SAND : SAND2;
        if (q.t === 2) return (Math.floor(x / .6) + Math.floor(z / .6)) & 1 ? ICE : ICE2;
        if (q.t === 3) continue;   // boost : plaque de flux dédiée (voir flow)
        { const g = q.r, u = x - g[0], w = z - (g[1] - g[3] / 2); if (Math.abs(u) > g[2] / 2 - .07 || w < .07 || w > g[3] - .07) return PADF; return (w + Math.abs(u) * .7) % .3 < .1 ? PADA : PADB; }   // trampoline : tapis bleu nuit, chevrons ∧ cyan, cadre blanc matelassé
      }
      return base;
    };
    const dp = h.poly.some((p, i) => { const q = h.poly[(i + 1) % h.poly.length]; return p[0] !== q[0] && p[1] !== q[1]; }), cell = (x, z) => ok(x, z) || (dp && [[-1, -1], [1, -1], [-1, 1], [1, 1]].some((d) => ok(x + d[0] * .015, z + d[1] * .015)));   // bords obliques : une cellule entamée est tapissée (le reste est sous la bordure)
    for (let zi = 0; zi < nz; zi++) {
      const z0 = bz0 + zi * S, zc = z0 + S / 2, base = (Math.floor(z0 / .6) & 1) ? FELT2 : FELT; let run = null, rc = null;
      for (let xi = 0; xi <= nx; xi++) {
        const x0 = bx0 + xi * S, g = xi < nx && cell(x0 + S / 2, zc), c = g ? tint(x0 + S / 2, zc, base) : null;
        if (run !== null && (!g || c !== rc)) { pface(b, [0, 1, 0], [[run, 0, z0], [x0, 0, z0], [x0, 0, z0 + S], [run, 0, z0 + S]], rc, 1); run = null; }
        if (g && run === null) { run = x0; rc = c; }
      }
    }
    for (const v of h.water) well(b, v, -.42, col(.62, .72, .70, 'path', .9, 1.6), col(.70, .68, .64, 'stone', .9, 1.4), .35);
    for (const q of h.bumpers) { const hot = q[3] >= .8; cyl(b, q[0], q[1], q[2], 0, .35, hot ? BUMP : WS, hot ? BUMPC : WT); }
    for (const v of h.voids) well(b, v, -1.1, col(.12, .12, .13, 'rock', .95, .8), col(.62, .60, .57, 'stone', .9, 1.1), 0);
    for (const r of h.ramps) {
      const x0 = r[0] - r[2] / 2, x1 = r[0] + r[2] / 2, z0 = r[1] - r[3] / 2, z1 = r[1] + r[3] / 2, a = r[4], c = r[5], ya = r[6] === 'x' ? [a, c, c, a] : [a, a, c, c];
      const T = [[x0, ya[0], z0], [x1, ya[1], z0], [x1, ya[2], z1], [x0, ya[3], z1]];
      const e1 = [T[1][0] - T[0][0], T[1][1] - T[0][1], T[1][2] - T[0][2]], e2 = [T[3][0] - T[0][0], T[3][1] - T[0][1], T[3][2] - T[0][2]];
      let n = [e2[1] * e1[2] - e2[2] * e1[1], e2[2] * e1[0] - e2[0] * e1[2], e2[0] * e1[1] - e2[1] * e1[0]]; const l = Math.hypot(...n); n = n.map((v) => v / l);
      { const yy = (x, z) => r[6] === 'x' ? a + (c - a) * (x - x0) / (x1 - x0) : a + (c - a) * (z - z0) / (z1 - z0), zs = [z0];   // feutre rayé comme le sol : coupe aux multiples de 0,6 en z
        for (let k = Math.floor(z0 / .6) + 1; k * .6 < z1 - 1e-6; k++) zs.push(k * .6); zs.push(z1);
        for (let k = 0; k < zs.length - 1; k++) { const za = zs[k], zb = zs[k + 1]; pface(b, n, [[x0, yy(x0, za), za], [x1, yy(x1, za), za], [x1, yy(x1, zb), zb], [x0, yy(x0, zb), zb]], (Math.floor((za + 1e-6) / .6) & 1) ? FELT2 : FELT, 1); } }
      pface(b, [0, 0, -1], [[x0, 0, z0], [x1, 0, z0], T[1], T[0]], WS); pface(b, [0, 0, 1], [[x0, 0, z1], [x1, 0, z1], T[2], T[3]], WS);
      pface(b, [-1, 0, 0], [[x0, 0, z0], [x0, 0, z1], T[3], T[0]], WS); pface(b, [1, 0, 0], [[x1, 0, z0], [x1, 0, z1], T[2], T[1]], WS);
    }
    const isCurbMatch = (ux, uz, emx, emz, c) => {
      if (!inR(emx, emz, c)) return false;
      if (c[2] > c[3] * 1.5 && Math.abs(ux) < .5) return false;
      if (c[3] > c[2] * 1.5 && Math.abs(uz) < .5) return false;
      return true;
    };
    for (const e of h.bsegs) {   // bordures : arêtes à sommet en pente continue (pas d'escalier)
      const t = .12, X = (u, o) => [e.a[0] + e.u[0] * u + e.o[0] * o, e.a[1] + e.u[1] * u + e.o[1] * o], V = (p, y) => [p[0], y, p[1]];
      const piece = (u0, y0, u1, y1, cA, cB, isFirst, isLast, isCurbChunk) => {
        const p0 = X(u0, 0), p1 = X(u1, 0), q1 = X(u1, t), q0 = X(u0, t), s = (y1 - y0) / (u1 - u0 || 1), l = Math.hypot(s, 1);
        if (isCurbChunk) {
          const cw = .16;
          let p0c = X(u0, t - cw), p1c = X(u1, t - cw);
          let q0c = X(u0, t), q1c = X(u1, t);
          let capA = cA || (isFirst && !e.curbCornerA), capB = cB || (isLast && !e.curbCornerB);
          if (isFirst && e.curbCornerA) {
            p0c = [p0c[0] + e.u[0] * (cw - t), p0c[1] + e.u[1] * (cw - t)];
            q0c = [q0c[0] - e.u[0] * e.ea, q0c[1] - e.u[1] * e.ea];
            capA = false;
          }
          if (isLast && e.curbCornerB) {
            p1c = [p1c[0] - e.u[0] * (cw - t), p1c[1] - e.u[1] * (cw - t)];
            q1c = [q1c[0] + e.u[0] * e.eb, q1c[1] + e.u[1] * e.eb];
            capB = false;
          }
          const gy0 = Math.max(0, h.Gb(p0c[0], p0c[1])), gy1 = Math.max(0, h.Gb(p1c[0], p1c[1]));
          const cy0 = gy0 + .065, cy1 = gy1 + .065;
          const ny = cw / Math.hypot(cw, .065), no = -.065 / Math.hypot(cw, .065);
          pface(b, [no * e.o[0] - s * e.u[0] / l * .2, ny, no * e.o[1] - s * e.u[1] / l * .2], [V(p0c, gy0), V(p1c, gy1), V(q1c, cy1), V(q0c, cy0)], CURB);
          pface(b, [e.o[0], 0, e.o[1]], [V(q0c, 0), V(q1c, 0), V(q1c, cy1), V(q0c, cy0)], CURBS);
          if (capA) pface(b, [-e.u[0], 0, -e.u[1]], [V(p0c, 0), V(q0c, 0), V(q0c, cy0), V(p0c, gy0)], CURBS);
          if (capB) pface(b, [e.u[0], 0, e.u[1]], [V(p1c, 0), V(q1c, 0), V(q1c, cy1), V(p1c, gy1)], CURBS);
          return;
        }
        rail(b, X, V, e, u0, y0, u1, y1, t);
        if (cA) pface(b, [-e.u[0], 0, -e.u[1]], [V(p0, 0), V(q0, 0), V(q0, y0), V(p0, y0)], WS); if (cB) pface(b, [e.u[0], 0, e.u[1]], [V(p1, 0), V(q1, 0), V(q1, y1), V(p1, y1)], WS);
      }, m = e.hs.length - 1;
      const curbSlice = [], gapSlice = [];
      for (let k = 0; k < m; k++) {
        const smx = e.a[0] + e.u[0] * (k + .5) / m * e.L, smz = e.a[1] + e.u[1] * (k + .5) / m * e.L;
        curbSlice.push((e.curbs || []).some((c) => isCurbMatch(e.u[0], e.u[1], smx, smz, c)));
        gapSlice.push((e.gaps || []).some((g) => inR(smx, smz, g)));
      }
      if (e.ea && !curbSlice[0]) piece(-e.ea, e.hs[0], 0, e.hs[0], true, false, false, false, false);
      if (e.eb && !curbSlice[m - 1]) piece(e.L, e.hs[m], e.L + e.eb, e.hs[m], false, true, false, false, false);
      for (let j = 0; j < m;) {
        const sl = e.hs[j + 1] - e.hs[j];
        let k = j + 1;
        while (k < m && Math.abs(e.hs[k + 1] - e.hs[k] - sl) < 1e-4 && curbSlice[k] === curbSlice[j] && gapSlice[k] === gapSlice[j]) k++;
        if (!gapSlice[j]) {
          const isFirst = j === 0, isLast = k === m;
          const cA = j > 0 || (isFirst && !e.ea), cB = k < m || (isLast && !e.eb);
          piece(j / m * e.L, e.hs[j], k / m * e.L, e.hs[k], cA, cB, isFirst, isLast, curbSlice[j]);
        }
        j = k;
      }
    }
    for (const q of h.dw) if (!q.bd) {   // murs obliques libres : prisme orienté
      const vx = -q.uz, vz = q.ux, P = (a, c) => [q.x + q.ux * a + vx * c, q.z + q.uz * a + vz * c], hl = q.l / 2, ht = q.t / 2, y0 = q.y0 || 0, c4 = [P(-hl, -ht), P(hl, -ht), P(hl, ht), P(-hl, ht)];
      const tc = q.curb ? CURB : WT, sc = q.curb ? CURBS : WS;
      pface(b, [0, 1, 0], c4.map((p) => [p[0], q.h, p[1]]), tc);
      for (let i = 0; i < 4; i++) { const p = c4[i], s = c4[(i + 1) % 4], n = [[-vx, 0, -vz], [q.ux, 0, q.uz], [vx, 0, vz], [-q.ux, 0, -q.uz]][i]; pface(b, n, [[p[0], y0, p[1]], [s[0], y0, s[1]], [s[0], q.h, s[1]], [p[0], q.h, p[1]]], sc); }
    }
    for (const w of h.walls) if (!w.bd) { const c = w.curb; pbox(b, w[0] - w[2] / 2, w[5] || 0, w[1] - w[3] / 2, w[0] + w[2] / 2, w[4], w[1] + w[3] / 2, c ? CURB : WT); }
    const cx = h.cup[0], cz = h.cup[1], cy = h.cupY, r = M.physics.CUP_R, k = .018;
    pit(b, h, r);
    rim(b, cx, cz, r, (x, z) => h.Gb(x, z));
    h.portals.forEach((p, i) => { const c = PCOL[i % PCOL.length]; for (let k = 0; k < 2; k++) gate(b, p[k * 2], p[k * 2 + 1], h.Gb(p[k * 2], p[k * 2 + 1]), c); });
    for (const p of h.puits || []) {
      const ex = p.ex !== undefined ? p.ex : p[0], ez = p.ez !== undefined ? p.ez : p[1];
      const sx = p.sx !== undefined ? p.sx : p[2], sz = p.sz !== undefined ? p.sz : p[3];
      const fy = p.fy !== undefined ? p.fy : (p.length >= 7 ? p[6] : (p[5] !== undefined ? p[5] : 0));
      let dx = p.dx, dz = p.dz;
      if (dx === undefined) {
        const dir = p[4];
        if (typeof p[4] === 'number' && typeof p[5] === 'number' && p.length >= 7) {
          dx = p[4]; dz = p[5];
        } else {
          const vx = sx - ex, vz = sz - ez, L = Math.hypot(vx, vz);
          const ux = L > 1e-4 ? vx / L : 0, uz = L > 1e-4 ? vz / L : 1;
          if (dir === 'derrière' || dir === 'derriere' || dir === 'back') { dx = -ux; dz = -uz; }
          else if (dir === 'gauche' || dir === 'left') { dx = -uz; dz = ux; }
          else if (dir === 'droite' || dir === 'right') { dx = uz; dz = -ux; }
          else if (Array.isArray(dir)) { const dl = Math.hypot(dir[0], dir[1]) || 1; dx = dir[0] / dl; dz = dir[1] / dl; }
          else { dx = ux; dz = uz; }
        }
      }
      const ey = isFinite(h.Gb(ex, ez)) ? h.Gb(ex, ez) : 0;
      // Trou d'entrée : identique à la coupe finale (bord clair RIM, intérieur noir dégradé), sans drapeau
      rim(b, ex, ez, r, () => ey);
      disc(b, ex, ez, r, () => ey + .001, [.02, .03, .02], 24);
      ring(b, ex, ez, r * .65, r, () => ey + .0012, [.06, .09, .06], 24);
      disc(b, ex, ez, r * .65, () => ey + .0014, [0, 0, 0], 20);
      // Trou de sortie : orifice circulaire vertical percé dans la paroi du mur de l'étage
      const sy = fy + .18, tx = -dz, tz = dx, nVert = 20, vr = r * .85;
      const P = (rad, a) => [sx + tx * rad * Math.cos(a) + dx * .002, sy + rad * Math.sin(a), sz + tz * rad * Math.cos(a) + dz * .002];
      for (let i = 0; i < nVert; i++) {
        const a = i / nVert * 6.2832, d = (i + 1) / nVert * 6.2832;
        pface(b, [dx, 0, dz], [P(vr, a), P(vr + .022, a), P(vr + .022, d), P(vr, d)], RIM);
      }
      const cBk = [0, 0, 0], cDk = [.02, .03, .02];
      for (let i = 0; i < nVert; i++) {
        const a = i / nVert * 6.2832, d = (i + 1) / nVert * 6.2832;
        const p0 = P(vr, a), p1 = P(vr, d);
        pface(b, [dx, 0, dz], [[sx + dx * .002, sy, sz + dz * .002], p0, p1, [sx + dx * .002, sy, sz + dz * .002]], cDk);
        const q0 = [p0[0] - dx * .04, p0[1], p0[2] - dz * .04], q1 = [p1[0] - dx * .04, p1[1], p1[2] - dz * .04];
        pface(b, [dx, 0, dz], [p0, q0, q1, p1], cBk);
      }
    }
    return { m: b, turf: b.turf };
  }
  /** Vent et boosts : même plaque (fond bleu-vert, chevrons clairs qui défilent dans le sens du souffle) + particules de traînée. */
  const FXV = 10;
  function flow(h) {
    const NEG = -Infinity, S = .1, b = { v: [], i: [], n: 0 }, zs = [], parts = [];
    for (const w of h.winds) { const l = Math.hypot(w.a[0], w.a[1]) || 1; zs.push({ r: w.r, d: [w.a[0] / l, w.a[1] / l], k: .2 * l, sp: .35 * l }); }
    for (const q of h.zones) if (q.t === 3) { const l = Math.hypot(q.d[0], q.d[1]) || 1; { const A = M.physics.BOOST_A || 8; zs.push({ r: q.r, d: [q.d[0] / l, q.d[1] / l], k: .2 * A, sp: .35 * A }); } }
    for (const q of h.zones) if (q.t === 4) zs.push({ r: q.r, d: [0, 1], k: -2, sp: 0, pad: true });
    const vtx = (x, y, z, z0) => b.v.push(x, y, z, z0.d[0], z0.d[1], z0.R[0], z0.R[1], z0.R[2], z0.R[3], 1 + z0.k);
    for (const z of zs) {
      const r = z.r, x0 = r[0] - r[2] / 2, x1 = r[0] + r[2] / 2, z0 = r[1] - r[3] / 2, z1 = r[1] + r[3] / 2; z.R = [x0, z0, x1, z1];
      for (let i = 0, nx = Math.ceil(r[2] / S - 1e-6); i < nx; i++) for (let j = 0, nz = Math.ceil(r[3] / S - 1e-6); j < nz; j++) {
        const a = x0 + i * S, c = Math.min(x1, a + S), e = z0 + j * S, f = Math.min(z1, e + S), g = h.Gb((a + c) / 2, (e + f) / 2);
        if (g === NEG || Math.hypot((a + c) / 2 - h.cup[0], (e + f) / 2 - h.cup[1]) < M.physics.CUP_R + .1) continue;
        const Y = (x, zz) => { const y = h.Gb(x, zz); return (y === NEG ? g : y) + .002; }, k = b.n;
        vtx(a, Y(a, e), e, z); vtx(c, Y(c, e), e, z); vtx(c, Y(c, f), f, z); vtx(a, Y(a, f), f, z); b.i.push(k, k + 1, k + 2, k, k + 2, k + 3); b.n += 4;
      }
      const n = z.pad ? Math.max(4, Math.min(14, Math.round(r[2] * r[3] * 2.5))) : Math.max(6, Math.min(60, Math.round(r[2] * r[3] * 5)));
      for (let i = 0; i < n; i++) parts.push({ z, x: 0, zz: 0, yo: 0, age: z.pad ? -Math.random() * 1.2 : 9, life: z.pad ? 0 : 1, len: .3, al: 1, sp: z.sp });
    }
    return { plate: { v: new Float32Array(b.v), i: b.i }, parts, sv: new Float32Array(parts.length * 4 * FXV), si: (() => { const a = new Uint16Array(parts.length * 6); for (let i = 0; i < parts.length; i++) a.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6); return a; })() };
  }
  /** Avance les particules de dt et remplit les rubans (face à la caméra `eye`). */
  function flowStep(h, parts, sv, dt, eye) {
    const hw = .012; let o = 0;
    for (const p of parts) {
      const z = p.z, R = z.R;
      if (z.pad) {   // flèches ∧ qui montent depuis le trampoline (hauteur de saut ≈ 0,5 m)
        p.age += dt;
        if (p.age > p.life) { p.x = R[0] + .2 + Math.random() * (R[2] - R[0] - .4); p.zz = R[1] + .2 + Math.random() * (R[3] - R[1] - .4); p.age = 0; p.life = .8 + Math.random() * .4; }
        const f = Math.max(0, Math.min(1, p.age / (p.life || 1))), gy = h.Gb(p.x, p.zz), y = (gy === -Infinity ? 0 : gy) + .06 + f * .5, al = Math.sin(Math.PI * f) * .9;
        let rx = eye[2] - p.zz, rz = -(eye[0] - p.x); const l = Math.hypot(rx, rz) || 1; rx *= .13 / l; rz *= .13 / l;
        const V = [[p.x - rx, y, p.zz - rz, -1, 0], [p.x + rx, y, p.zz + rz, 1, 0], [p.x + rx, y + .12, p.zz + rz, 1, 1], [p.x - rx, y + .12, p.zz - rz, -1, 1]];
        for (const v of V) { sv[o++] = v[0]; sv[o++] = v[1]; sv[o++] = v[2]; sv[o++] = v[3]; sv[o++] = v[4]; sv[o++] = al; sv[o++] = 0; sv[o++] = 0; sv[o++] = 0; sv[o++] = -2; }
        continue;
      }
      p.age += dt; p.x += z.d[0] * p.sp * dt; p.zz += z.d[1] * p.sp * dt;
      if (p.age > p.life || p.x < R[0] || p.x > R[2] || p.zz < R[1] || p.zz > R[3]) {
        p.x = R[0] + Math.random() * (R[2] - R[0]); p.zz = R[1] + Math.random() * (R[3] - R[1]); p.age = 0; p.life = .7 + Math.random() * .9;
        p.yo = .03 + Math.random() * .42; p.len = (.12 + Math.random() * .1) * z.sp + .1; p.sp = z.sp * (.85 + Math.random() * .3);
      }
      const gy = h.Gb(p.x, p.zz), y = (gy === -Infinity ? 0 : gy) + p.yo, al = Math.sin(Math.PI * Math.min(1, p.age / p.life)) * .85, dx = z.d[0], dz = z.d[1];
      let lx = -dz * (eye[1] - y), ly = dz * (eye[0] - p.x) - dx * (eye[2] - p.zz), lz = dx * (eye[1] - y); const l = Math.hypot(lx, ly, lz) || 1; lx *= hw / l; ly *= hw / l; lz *= hw / l;
      const tx = p.x - dx * p.len, tz = p.zz - dz * p.len, V = [[tx - lx, y - ly, tz - lz, 0, -1], [tx + lx, y + ly, tz + lz, 0, 1], [p.x + lx, y + ly, p.zz + lz, 1, 1], [p.x - lx, y - ly, p.zz - lz, 1, -1]];
      for (const v of V) { sv[o++] = v[0]; sv[o++] = v[1]; sv[o++] = v[2]; sv[o++] = v[3]; sv[o++] = v[4]; sv[o++] = al; sv[o++] = 0; sv[o++] = 0; sv[o++] = 0; sv[o++] = 0; }
    }
  }
  // ── Moulins : pales en bois à claire-voie ──
  function buildWindmillCrossH() { const b = B(); b.M = [L.wood, .7, 0, 0]; lathe(b, [[0, -.1], [.15, -.09], [.16, .06], [.1, .1], [0, .11]], 20, [.5, .34, .22], [2, 2]); for (let k = 0; k < 4; k++) { b.T = ry(k * Math.PI / 2); b.M = [L.wood, .65, 0, 0]; box(b, .57, 0, 0, .43, .1, .035, [.82, .6, .4], { e: .01, g: 0 }); box(b, .97, 0, 0, .03, .1, .037, [.86, .24, .18], { e: .008 }); box(b, .57, .1, 0, .43, .012, .045, [.62, .42, .27], { e: .005, g: 0 }); } b.T = null; return fin(b); }
  function buildWindmillCrossV() { const b = B(); b.T = rx(Math.PI / 2); b.M = [L.metal, .4, .6, 0]; lathe(b, [[0, -.14], [.12, -.13], [.15, .1], [.08, .15], [0, .17]], 20, [.75, .74, .72], [2, 2]); b.T = null; for (let k = 0; k < 4; k++) { b.T = rz(k * Math.PI / 2); b.M = [L.wood, .7, 0, 0]; box(b, .55, 0, 0, .45, .02, .03, [.6, .42, .28], { e: .006, g: 0 }); box(b, .62, 0, 0, .36, .034, .115, [.9, .86, .76], { e: .006, g: 0 }); for (let i = 0; i < 6; i++) box(b, .3 + i * .13, 0, 0, .008, .037, .12, [.6, .42, .28], { e: 0 }); box(b, .985, 0, 0, .015, .036, .12, [.84, .24, .18], { e: .004 }); } b.T = null; return fin(b); }
  function buildWindmillPost() { const b = B(); b.M = [L.wood, .7, 0, 0]; box(b, 0, .5, 0, .09, .5, .09, [.6, .42, .28], { e: .02 }); return fin(b); }

  // ── Ambiances des cartes ── l lumière, g sol, gc teinte, t essences [index, part], w rails, h maison, p chemin
  const SP = [[oak, .5, 7], [birch, .28, 7], [pine, .32, 9], [spruce, .27, 8], [cypress, .15, 6], [palm, .4, 7]], WOOD = [[.72, .51, .34], [.62, .43, .28], 'wood'], GREEN = [.37, .47, .22], DARK = [.30, .40, .21];
  const TH = {
    garden: { l: 'jour', g: 'rough', gc: GREEN, t: [[0, .6], [1, .4]], fl: [[.95, .85, .3], [.9, .35, .4], [.95, .95, .95], [.7, .45, .85]], h: 'valley' },
    clos: { l: 'matin', g: 'rough', gc: GREEN, t: [[4, .5], [0, .5]], fl: [[.95, .95, .95], [.95, .6, .7]], h: 'royal', w: [[.90, .88, .83], [.78, .76, .72], 'wood'] },
    dunes: { l: 'dore', g: 'sand', gc: [.84, .68, .47], t: [[5, 1]], gr: 0, rk: 9, h: 'coast', fr: [.5, .6, .35], w: [[.86, .64, .42], [.74, .52, .33], 'wood'] },
    lac: { l: 'mer', g: 'rough', gc: GREEN, t: [[3, .5], [1, .5]], lake: 1, rk: 6, h: 'lake', w: [[.72, .56, .42], [.6, .46, .34], 'wood'] },
    glace: { l: 'altitude', g: 'snow', gc: [.76, .81, .88], t: [[3, 1]], snow: 1, gr: 0, rk: 5, h: 'mountain', p: [.72, .76, .84], w: [[.62, .44, .30], [.5, .35, .24], 'wood'], fe: [[.27, .56, .50], [.24, .50, .45]] },
    flipper: { l: 'dore', g: 'rough', gc: GREEN, t: [[2, .6], [0, .4]], fl: [[.95, .5, .25], [.95, .85, .3]], h: 'champ', w: [[.84, .26, .2], [.72, .2, .16], 'wood'] },
    portails: { l: 'soir', g: 'rough', gc: DARK, t: [[3, .6], [2, .4]], rk: 5, w: [[.46, .47, .55], [.38, .39, .47], 'wood'], fe: [[.27, .50, .45], [.24, .45, .41]] },
    soufflerie: { l: 'altitude', g: 'rough', gc: [.40, .46, .24], t: [[2, .7], [3, .3]], rk: 8, h: 'mountain', wind: [4.6, 1.8] },
    fort: { l: 'jour', g: 'rough', gc: GREEN, t: [[4, .6], [0, .4]], rk: 4, h: 'royal', w: [[.80, .78, .73], [.70, .68, .64], 'stone'] },
    circuit: { l: 'matin', g: 'rough', gc: GREEN, t: [[1, .5], [0, .5]], fl: [[.95, .3, .25], [.95, .95, .95]], h: 'champ', w: [[.86, .28, .22], [.93, .92, .9], 'wood'] },
    galeries: { l: 'brume', g: 'rough', gc: DARK, t: [[3, .5], [0, .5]], rk: 7, h: 'forest', w: [[.60, .45, .33], [.5, .37, .27], 'wood'] },
    huit: { l: 'dore', g: 'rough', gc: GREEN, t: [[0, .5], [2, .5]], fl: [[.95, .75, .3], [.9, .4, .5]], h: 'valley' },
    moulin: { l: 'matin', g: 'rough', gc: [.43, .49, .23], t: [[1, .6], [0, .4]], fl: [[.95, .85, .3], [.9, .3, .25]], mill: 1, h: 'forest' },
    etages: { l: 'mer', g: 'rough', gc: GREEN, t: [[0, .4], [4, .6]], fl: [[.95, .95, .95], [.6, .5, .9]], h: 'royal', w: [[.84, .72, .56], [.72, .6, .46], 'wood'] },
  };
  const whichHole = (h) => { const Q = M.maps || {}; for (const id in Q) { const i = Q[id].holes.findIndex((o) => o.poly === h.poly); if (i >= 0) return { id, i }; } return { id: 'garden', i: 0 }; };
  const memo = {}, once = (k, f) => memo[k] || (memo[k] = f());

  /** Masque du sol : R percé sous le parcours, G chemin, B ombre de contact. */
  function maskOf(h, bb) {
    const m = 5, x = bb[0] - m, z = bb[1] - m, w = bb[2] - bb[0] + 2 * m, d = bb[3] - bb[1] + 2 * m, k = Math.min(72, 2048 / Math.max(w, d)), c = document.createElement('canvas'); c.width = Math.ceil(w * k); c.height = Math.ceil(d * k); const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.setTransform(k, 0, 0, k, -x * k, -z * k); g.lineJoin = 'miter';
    const P = () => { g.beginPath(); h.poly.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); }, R = (r) => [r[0] - r[2] / 2, r[1] - r[3] / 2, r[2], r[3]];
    P(); g.lineWidth = .14; g.strokeStyle = g.fillStyle = '#f00'; g.stroke(); g.fill(); for (const q of h.gaps || []) { g.fillStyle = '#000'; g.fillRect(...R(q)); } P(); g.fillStyle = '#f00'; g.fill();
    g.globalCompositeOperation = 'lighter'; g.filter = `blur(${(.28 * k).toFixed(1)}px)`; P(); g.lineJoin = 'round'; g.lineWidth = 1.9; g.strokeStyle = g.fillStyle = '#0f0'; g.stroke(); const s = h.start, e = h.cup; g.beginPath(); g.moveTo(s[0], s[1]); g.quadraticCurveTo(s[0] + .6, bb[1] - 2, s[0] - 2.2, z); g.lineWidth = 1.5; g.stroke(); g.beginPath(); g.moveTo(e[0], e[1]); g.quadraticCurveTo(e[0] - .5, bb[3] + 2.2, e[0] + 2, z + d); g.stroke();
    g.filter = `blur(${(.05 * k).toFixed(1)}px)`; P(); g.lineWidth = .3; g.strokeStyle = '#0000ff'; g.stroke(); g.lineWidth = .1; g.strokeStyle = '#0000c0'; for (const q of h.walls) if (!q.bd && !(q[5] > .05)) g.strokeRect(...R(q)); for (const q of h.dw) if (!q.bd) { g.beginPath(); g.moveTo(q.x - q.ux * q.l / 2, q.z - q.uz * q.l / 2); g.lineTo(q.x + q.ux * q.l / 2, q.z + q.uz * q.l / 2); g.lineWidth = q.t + .12; g.stroke(); } for (const q of h.bumpers) { g.beginPath(); g.arc(q[0], q[1], q[2], 0, TAU); g.lineWidth = .14; g.stroke(); } g.filter = 'none';
    return { cv: c, x, z, w, h: d };
  }
  /** Décor complet d'un trou. */
  function world(h, mob) {
    const { id, i } = whichHole(h), T = TH[id] || TH.garden, r = rng(id.length * 977 + i * 131 + 7), xs = h.poly.map((p) => p[0]), zs = h.poly.map((p) => p[1]), bb = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)], mx = (bb[0] + bb[2]) / 2, mz = (bb[1] + bb[3]) / 2, hx = (bb[2] - bb[0]) / 2, hz = (bb[3] - bb[1]) / 2, dist = (x, z) => Math.hypot(Math.max(0, Math.abs(x - mx) - hx), Math.max(0, Math.abs(z - mz) - hz)), W0 = T.w || WOOD, sd = i * 13 + id.length;
    set(WT, ...W0[0], W0[2], W0[2] === 'stone' ? .85 : .5, W0[2] === 'stone' ? 1.6 : .8, W0[2] !== 'stone'); set(WS, ...W0[1], W0[2], W0[2] === 'stone' ? .9 : .6, W0[2] === 'stone' ? 1.6 : .8, W0[2] !== 'stone'); const fe = T.fe || [[.27, .55, .30], [.24, .50, .275]]; for (const [c, q] of [[FELT, fe[0]], [FELT2, fe[1]]]) { c[0] = q[0]; c[1] = q[1]; c[2] = q[2]; }
    const gy = (x, z) => { const d = dist(x, z), n = noise(x * .06, z * .06, sd), n2 = noise(x * .017 + 5, z * .017, sd); let y = -.02 + sm(2.6, 12, d) * (n * .55 + .25) + sm(16, 60, d) * (n2 * 6 + 2.5) + sm(60, 200, d) * (22 + 26 * noise(x * .008, z * .008, sd + 3)); if (T.lake) y = -.02 - sm(2.7, 5, d) * 1.5 + sm(30, 60, d) * (3 + n2 * 5) + sm(60, 200, d) * (24 + 26 * noise(x * .008, z * .008, sd + 3)); return y; };
    // Sol : grille resserrée près du parcours
    const N = mob ? 72 : 100, A = [], gd = mat(B(), 'flat', .95), cc = (t) => { const s = t * 2 - 1, a = Math.abs(s); return Math.sign(s) * (a * 24 + Math.pow(a, 4) * 216); }; surf(gd, N, N, (a, b) => { const x = mx + cc(a / N), z = mz + cc(b / N); return [x, gy(x, z), z]; }, { sg: -1, c: (a, b, p) => { const k = .9 + .16 * noise(p[0] * .21, p[2] * .21, 4) + .1 * noise(p[0] * .05, p[2] * .05, 9), f = sm(18, 70, dist(p[0], p[2])) * (T.snow || T.g === 'sand' ? 0 : .35); return [T.gc[0] * k * (1 - f * .7), T.gc[1] * k * (1 - f * .45), T.gc[2] * k * (1 - f * .3)]; } });
    let house = null; const { m, turf } = build(h), S = B(), P = (x, z, a, f) => { S.T = chain(tr(x, gy(x, z), z), ry(a)); f(S); S.T = null; };
    // Végétation : proche détaillée, lisière et forêt au loin
    const V = {}, put = (k, hi, x, z, s, tn) => { const q = V[k + (hi ? 'a' : 'b')] || (V[k + (hi ? 'a' : 'b')] = []); q.push(x, gy(x, z) - .05, z, s, r() * TAU, tn * (.92 + r() * .16), tn, tn * (.9 + r() * .2)); }, pick = () => { let q = r(); for (const [k, p] of T.t) if ((q -= p) <= 0) return k; return T.t[0][0]; }, used = [], free = (x, z, d) => used.every((u) => Math.hypot(u[0] - x, u[1] - z) > d + u[2]), nn = T.g === 'sand' ? 9 : mob ? 16 : 26, nf = (mob ? 110 : 190) * (T.g === 'sand' ? .4 : 1);
    const beh = (x, z) => z < bb[1] + 1 && Math.abs(x - h.start[0]) < 3.2 + (bb[1] - z) * .25 && z > bb[1] - 11;
    if (T.h && !T.lake) used.push([mx + 15, bb[3] + 15, 15]); if (T.mill) used.push([mx - 9.5, bb[3] + 5.5, 4]);
    for (let a = 0, n = 0; n < nn && a < 900; a++) { const x = mx + (r() * 2 - 1) * (hx + 11), z = mz + (r() * 2 - 1) * (hz + 11), d = dist(x, z), k = pick(), s = SP[k][2] * (.55 + r() * .5) * .8; if (d < 2.9 + s * SP[k][1] * .42 || T.lake && d > 3 && d < 30 || beh(x, z) || !free(x, z, 1.6)) continue; used.push([x, z, .8]); put(k, 1, x, z, s, .8 + r() * .3); n++; }
    for (let a = 0, n = 0; n < nf && a < 4000; a++) { const t = r() * TAU, q = (T.lake ? 40 : 14) + Math.pow(r(), 1.5) * 62, x = mx + Math.cos(t) * (q + hx), z = mz + Math.sin(t) * (q + hz), k = pick(); if (!free(x, z, 1)) continue; put(k, 0, x, z, SP[k][2] * (.8 + r() * .6), .72 + r() * .3); n++; }
    const bushV = []; if (T.g !== 'sand') for (let a = 0, n = 0; n < (T.lake ? 6 : 14) && a < 400; a++) { const x = mx + (r() * 2 - 1) * (hx + 5), z = mz + (r() * 2 - 1) * (hz + 5), d = dist(x, z); if (d < 1.9 || d > 4.4 || T.lake && d > 2.5 || beh(x, z) || !free(x, z, .7)) continue; used.push([x, z, .4]); const s = .55 + r() * .5; bushV.push(x, gy(x, z) - .06, z, s, r() * TAU, .85 + r() * .2, .95, .9); n++; }
    const trees = Object.keys(V).map((k) => ({ m: once('t' + k, () => SP[+k[0]][0](k[1] === 'a' ? 1 : .35, 3 + +k[0])), v: new Float32Array(V[k]), sh: true })); if (bushV.length) trees.push({ m: once('bush', () => bush(1, 9)), v: new Float32Array(bushV), sh: true });
    // Accessoires
    if (T.fl) for (let a = 0, n = 0; n < 9 && a < 200; a++) { const x = mx + (r() * 2 - 1) * (hx + 3.4), z = mz + (r() * 2 - 1) * (hz + 3.4), d = dist(x, z); if (d < 1.5 || d > 3.2 || beh(x, z) || !free(x, z, .8)) continue; used.push([x, z, .5]); flowers(S, x, gy(x, z) - .02, z, .5 + r() * .45, T.fl, a + 5); n++; }
    for (let a = 0, n = 0; n < (T.rk || 3) && a < 200; a++) { const x = mx + (r() * 2 - 1) * (hx + 6), z = mz + (r() * 2 - 1) * (hz + 6), d = dist(x, z); if (d < 1.7 || beh(x, z) || !free(x, z, .7)) continue; used.push([x, z, .4]); const s = .22 + r() * .5, R0 = once('r' + a % 5, () => rock(a % 5 + 1)); append(S, R0, chain(tr(x, gy(x, z) - .05, z), ry(r() * TAU), sc(s))); n++; }
    { const sx = h.start[0] + (h.start[0] - bb[0] < 1.6 ? -(h.start[0] - bb[0]) - .62 : -1.9), sz = h.start[1] + .9; if (dist(sx, sz) > .3) P(sx, sz, Math.PI + .35, (b) => { mat(b, 'wood', .75); box(b, 0, .42, 0, .035, .46, .035, [.5, .36, .25], { e: .01 }); box(b, 0, .74, .02, .23, .27, .02, [.45, .32, .22], { e: .01 }); mat(b, 'sign', .6); const u = (i % 5) / 5, v = 1 - (Math.floor(i / 5) + 1) / 4; for (const s of [-1, 1]) { const z = .02 + s * .0215; face(b, [0, 0, s], [[-.205 * s, .495, z], [.205 * s, .495, z], [.205 * s, .985, z], [-.205 * s, .985, z]], [[u, v], [u + .2, v], [u + .2, v + .25], [u, v + .25]], [1, 1, 1]); } }); }
    for (const sg of [-1, 1]) { const x = mx + sg * (hx + 1.75), z = mz + sg * Math.min(hz * .45, 3); if (free(x, z, .5)) P(x, z, -sg * Math.PI / 2, (b) => { b.T = chain(b.T, sc(.75)); bench(b); }); }
    if (!T.lake) {   // clôture : poteaux et deux lisses, ouverte derrière le départ et le trou
      const f = 4.3, X0 = bb[0] - f, X1 = bb[2] + f, Z0 = bb[1] - f, Z1 = bb[3] + f, cF = T.snow ? [.5, .38, .28] : [.70, .54, .38], sg = (x0, z0, x1, z1) => { const l = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(l / 1.7)), Q = (t) => { const x = lerp(x0, x1, t), z = lerp(z0, z1, t); return [x, gy(x, z), z]; }; for (let k = 0; k <= n; k++) { const p = Q(k / n); mat(S, 'wood', .8); box(S, p[0], p[1] + .3, p[2], .045, .42, .045, cF, { e: .012, s: [1, .8] }); } for (let k = 0; k < n; k++) for (const y of [.28, .56]) { const p = Q(k / n), q = Q((k + 1) / n); mat(S, 'wood', .8); tube(S, [[p[0], p[1] + y, p[2]], [q[0], q[1] + y + (r() - .5) * .03, q[2]]], .026, 6, cF, [1, .8]); } }; sg(X0, Z0, mx - 2.4, Z0); sg(mx + 2.4, Z0, X1, Z0); sg(X0, Z0, X0, Z1); sg(X1, Z0, X1, Z1); sg(X0, Z1, X1, Z1);
    }
    if (T.h && !T.lake) { const x = mx + 15, z = bb[3] + 15, y = gy(x, z) + .2; house = { d: once('h' + T.h, () => { const b = B(); b.T0 = K.ID; clubhouse(b, STY[T.h]); return fin(b); }), M: chain(tr(x, y, z), ry(Math.PI * 1.17), sc(.62)) }; }
    if (T.mill) { const x = mx - 9.5, z = bb[3] + 5.5, y = gy(x, z); S.T = tr(x, y - .2, z); mat(S, 'stone', .85); lathe(S, [[2.2, 0], [2.15, 1.2]], 26, [.8, .76, .7], [9, .8]); mat(S, 'plaster', .9); lathe(S, [[2.1, 1.2], [1.5, 6]], 26, [.95, .92, .85], [4, .3]); mat(S, 'tile', .8); lathe(S, [[1.8, 5.95], [1.55, 6.3], [.9, 7.2], [0, 7.8]], 26, [.72, .4, .3], [4, 1]); S.T = null; }
    // Eau : bassins du trou et lac
    const wq = [], basin = (x0, z0, x1, z1, y) => { const k = wq.length / 3; wq.push(x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1); return k; }; h.water.forEach((q) => { const x0 = q[0] - q[2] / 2, x1 = q[0] + q[2] / 2, z0 = q[1] - q[3] / 2, z1 = q[1] + q[3] / 2; basin(x0, z0, x1, z1, -.03); }); if (T.lake) basin(mx - 260, mz - 260, mx + 260, mz + 260, -.45);
    const wat = wq.length ? { d: { v: new Float32Array(wq), i: new Uint32Array(Array.from({ length: wq.length / 12 }, (x, k) => [0, 2, 1, 0, 3, 2].map((q) => q + k * 4)).flat()), fmt: [3] }, c: T.lake ? [.015, .075, .10, .93] : [.02, .13, .16, .82], s: h.water.length ? .8 : .5 } : null;
    // Herbe autour du chemin
    let grass = null; if (T.gr !== 0) { const n = 9000, v = new Float32Array(n * 8); let k = 0; for (let a = 0; k < n && a < n * 6; a++) { const x = mx + (r() * 2 - 1) * (hx + 6.5), z = mz + (r() * 2 - 1) * (hz + 6.5), d = dist(x, z); let e = 1e9; for (let j = 0; j < h.poly.length; j++) { const p = h.poly[j], q = h.poly[(j + 1) % h.poly.length], dx = q[0] - p[0], dz = q[1] - p[1], t = clamp(((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz), 0, 1); e = Math.min(e, Math.hypot(x - p[0] - dx * t, z - p[1] - dz * t)); } if (e < 1.12 || M.physics.inPoly(x, z, h.poly) || T.lake && d > 2.8) continue; const s = (.05 + r() * .09) * (e < 1.5 ? .7 : 1), q = .85 + r() * .4; v.set([x, gy(x, z) - .005, z, s, r() * TAU, T.gc[0] * T.gc[0] * 1.5 * q, T.gc[1] * T.gc[1] * 1.5 * q, T.gc[2] * T.gc[2] * 1.5 * q], k++ * 8); } grass = { m: once('tuft', tuft), v: v.subarray(0, k * 8) }; }
    const li = Object.assign({}, LIGHT[T.l], { exp: T.l === 'soir' ? .8 : T.snow ? .5 : .6, fog: LIGHT[T.l].fog * (T.l === 'brume' ? 7 : 4) });
    return { id, i, T, bb, gy, wind: T.wind || [1.6, .7], w: { light: li, snow: T.snow ? .9 : 0, statics: [{ d: fin(turf), f: ['MASK', 'TURF'] }, { d: fin(m) }, { d: fin(S) }].concat(house ? [house] : []), ground: { d: fin(gd), a: T.g, b: 'path', s: T.g === 'sand' ? .5 : .8, sb: .9, pc: T.p || [.66, .59, .50] }, trees, grass, mask: maskOf(h, bb), water: wat, mirror: h.water.length ? -.03 : T.lake ? -.45 : undefined, far: Math.max(hx, hz) + 22, mid: [mx, 0, mz], depth: 60 } };
  }
  /** Copie un maillage fini dans b avec la matrice T. */
  function append(b, d, T) { const f = new Float32Array(d.v.buffer), s = new Int8Array(d.v.buffer), u = d.v, n = d.v.length / 32, k = b.k, T0 = b.T; b.T = T; for (let i = 0; i < n; i++) { const e = i * 32; b.M = [u[e + 28], u[e + 29] / 255, u[e + 30] / 255, u[e + 31] / 255]; vert(b, [f[i * 8], f[i * 8 + 1], f[i * 8 + 2]], [s[e + 12], s[e + 13], s[e + 14]], [f[i * 8 + 4], f[i * 8 + 5]], [u[e + 24] / 255, u[e + 25] / 255, u[e + 26] / 255], u[e + 27] / 255); } for (const q of d.i) b.i.push(k + q); b.T = T0; }
  function tuft() { const b = mat(B(), 'flat', .9), r = rng(5); for (let k = 0; k < 7; k++) { const a = r() * TAU, d = r() * .5, x = Math.cos(a) * d, z = Math.sin(a) * d, q = r() * TAU, w = .055, lx = Math.cos(q) * w, lz = Math.sin(q) * w, h = .6 + .4 * r(), tx = (r() - .5) * .6, tz = (r() - .5) * .6; b.M = [L.flat, .9, 0, 0]; const i0 = vert(b, [x - lx, 0, z - lz], [0, 1, 0], [0, 0], [1, 1, 1], .4), i1 = vert(b, [x + lx, 0, z + lz], [0, 1, 0], [1, 0], [1, 1, 1], .4); b.M = [L.flat, .9, 0, .12]; const i2 = vert(b, [x + tx, h, z + tz], [0, 1, 0], [.5, 1], [1, 1, 1], 1); b.i.push(i0, i1, i2); } return fin(b); }

  M.render = {
    build,
    create(cv) {
      const E = engine(cv, { key: 'minigolf', layers: LAY, art: ARTS(), leaves: 4, cloth: .42, extra: { flow: [VSF, FSF] } }); if (!E) return null;
      const st = (f) => E.mesh(f), pole = st((() => { const b = B(); mat(b, 'flat', .3); for (let i = 0; i < 6; i++) lathe(b, [[.0085, i * .2 - .1], [.0085, i * .2 + .1]], 10, i % 2 ? [.86, .16, .13] : [.96, .96, .94]); lathe(b, [[.0085, 1.1], [.014, 1.115], [.012, 1.135], [0, 1.142]], 10, [.95, .8, .35]); return fin(b); })()), cloth = st((() => { const b = B(); mat(b, 'cloth', .8, 0, 1); surf(b, 14, 6, (i, j) => [.009 + i / 14 * .4, 1.08 - j / 6 * .26 * (1 - .0 * i) + (j / 6 - .5) * i / 14 * .1, 0], { uv: (i, j) => [i / 14, j / 6], c: [1, 1, 1] }); return fin(b); })());
      const arrow = st((() => { const b = B(); mat(b, 'glow', .10); const c = [1, .86, .42], f = (a) => face(b, [0, 1, 0], a, [[0, 0], [1, 0], [1, 1], [0, 1]], c); f([[-.022, 0, .15], [.022, 0, .15], [.022, 0, .53], [-.022, 0, .53]]); f([[-.085, 0, .5], [0, 0, .54], [0, 0, .8], [0, 0, .8]]); f([[0, 0, .54], [.085, 0, .5], [0, 0, .8], [0, 0, .8]]); const d = [.45, .25, .05]; face(b, [0, 1, 0], [[-.034, -.004, .138], [.034, -.004, .138], [.034, -.004, .5], [-.034, -.004, .5]], [[0, 0], [1, 0], [1, 1], [0, 1]], d); face(b, [0, 1, 0], [[-.115, -.004, .483], [.115, -.004, .483], [0, -.004, .835], [0, -.004, .835]], [[0, 0], [1, 0], [1, 1], [0, 1]], d); return fin(b); })());
      const mH = st(buildWindmillCrossH()), mV = st(buildWindmillCrossV()), mP = st(buildWindmillPost()), bigSail = st((() => { const b = B(); for (let k = 0; k < 4; k++) { b.T = rz(k * Math.PI / 2 + .3); mat(b, 'wood', .8); box(b, 2, 0, 0, 2, .06, .05, [.55, .4, .28], { g: 0 }); box(b, 2.4, .32, 0, 1.5, .02, .03, [.55, .4, .28], { g: 0 }); box(b, 2.4, .62, 0, 1.5, .02, .03, [.55, .4, .28], { g: 0 }); for (let i = 0; i < 9; i++) box(b, .95 + i * .37, .32, 0, .015, .32, .025, [.55, .4, .28], { e: 0 }); mat(b, 'cloth', .9); face(b, [0, 0, -1], [[.95, .04, .03], [3.9, .04, .03], [3.9, .62, .03], [.95, .62, .03]], [[0, 0], [4, 0], [4, 1], [0, 1]], [.95, .92, .84]); } b.T = null; return fin(b); })());
      let cur = null, lt = performance.now(), T0 = 0; const spin = [];
      const scl = (x, y, z) => sc(x, y, z), roll = (k, x, y, z) => { let s = spin[k]; if (!s) s = spin[k] = { x, z, R: K.ID }; const dx = x - s.x, dz = z - s.z, l = Math.hypot(dx, dz); if (l > 1e-5 && l < 1) { const a = l / .05, ux = dz / l, uz = -dx / l, c = Math.cos(a), n = Math.sin(a), t = 1 - c; s.R = mul([t * ux * ux + c, n * uz, t * ux * uz, 0, -n * uz, c, n * ux, 0, t * ux * uz, -n * ux, t * uz * uz + c, 0, 0, 0, 0, 1], s.R); } s.x = x; s.z = z; return chain(tr(x, y, z), s.R, sc(.05)); };
      const Rn = {
        get lost() { return E.lost; }, resize() { E.resize(); },
        load(h) {
          const W = world(h, E.mob), fl = flow(h); E.load(W.w); if (cur) { E.drop(cur.f); E.drop(cur.s); } spin.length = 0;
          cur = { h, W, parts: fl.parts, sv: fl.sv, f: fl.plate.i.length ? E.mesh({ v: fl.plate.v, i: new Uint32Array(fl.plate.i), fmt: [3, 2, 4, 1] }) : null, s: fl.parts.length ? E.mesh({ v: fl.sv, i: new Uint32Array(fl.si), fmt: [3, 2, 4, 1], dyn: 1 }) : null, cup: [h.cup[0], h.cup[1], M.physics.CUP_R, h.cupY] };
        },
        /** S = { x, y, z (balle), cam (yaw), aim, arrow, shadow, gy, shaft, tint, others, wt } */
        frame(S) {
          if (E.lost || !cur) return; const now = performance.now(), dt = Math.min(.05, (now - lt) / 1000), h = cur.h; lt = now; T0 += dt;
          const asp = cv.width / cv.height, fov = asp < 1.3 ? Math.min(2, 2 * Math.atan(Math.tan(.45) * 1.3 / asp)) : .9, pit = .5, D = 5, dx = Math.sin(S.cam), dz = Math.cos(S.cam), C = camera([S.x - dx * D * Math.cos(pit), S.y + D * Math.sin(pit), S.z - dz * D * Math.cos(pit)], [S.x + dx * 1.2, S.y, S.z + dz * 1.2], fov);
          const items = [], wt = S.wt !== undefined ? S.wt : now / 1000, fm = chain(tr(h.cup[0], h.cupY - h.depth + .1, h.cup[1]), ry(-.5)); items.push({ m: pole, M: fm }, { m: cloth, M: fm, cloth: 1, tint: [.86, .10, .07] });
          for (const m of h.moulins || []) { const [mx, mz, l, w, pose, yc] = m, g0 = h.Gb(mx, mz), y0 = isFinite(g0) ? g0 : 0, a = wt * w + (m[6] || 0); if (pose === 'v') items.push({ m: mH, M: chain(tr(mx, y0 + .06 + .04, mz), ry(-a), scl(l, 1, l)) }); else { items.push({ m: mP, M: chain(tr(mx, y0, mz), scl(1, yc - y0, 1)) }); items.push({ m: mV, M: pose === 'z' ? chain(tr(mx, yc, mz), rz(a), scl(l, l, 1)) : chain(tr(mx, yc, mz), ry(Math.PI / 2), rz(a + Math.PI / 2), scl(l, l, 1)) }); } }
          if (cur.W.T.mill) { const b = cur.W.bb, x = (b[0] + b[2]) / 2 - 9.5, z = b[3] + 5.5; items.push({ m: bigSail, M: chain(tr(x, cur.W.gy(x, z) + 5.6, z - 2.15), rz(T0 * .35), sc(.95)) }); }
          const balls = [], one = (k, o, t) => { const g = isFinite(o.gy) ? o.gy : o.y - .05; if (o.shaft || isFinite(o.gy) && o.y < o.gy - .02) { spin[k] = null; return; } balls.push({ M: roll(k, o.x, o.y, o.z), tint: t ? t.map((v) => v * v * .9 + .1) : null, lod: .35, y: g, r: .1, g: 1 }); }; one(0, S, S.tint); (S.others || []).forEach((o, i) => one(i + 1, o, o.c));
          if (S.arrow && isFinite(S.gy) && !S.shaft) items.push({ m: arrow, ns: 1, M: chain(tr(S.x, S.gy + .045 + .008 * Math.sin(T0 * 4), S.z), ry(S.aim), sc(1, 1, 1 + .03 * Math.sin(T0 * 4))) });
          E.frame({ t: T0, eye: C.eye, F: C.F, R: C.R, U: C.U, th: C.th, wind: cur.W.wind, focus: [S.x + dx * 3, 0, S.z + dz * 3], sr: 9, items, balls, cup: cur.cup, after(G, VP) {
            if (!cur.f && !cur.parts.length) return; const gl = G.gl, p = G.use('flow'); gl.uniform1f(p.u.uTm, T0 % 1000); if (cur.f) { gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -2); G.draw(cur.f); gl.disable(gl.POLYGON_OFFSET_FILL); }
            if (cur.parts.length) { flowStep(h, cur.parts, cur.sv, dt, C.eye); G.dyn(cur.s, cur.sv); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); G.draw(cur.s); gl.depthMask(true); gl.disable(gl.BLEND); }
          } });
        },
      };
      return Rn;
    },
  };
})();
