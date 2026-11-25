// WebGL1 maison : un programme (ambiant + une directionnelle + spéculaire acier, brume de poussière), meshes batchés, boule/cochonnet/ombre/flèche/pointillés en meshes à uniforms. Aucune texture.
// Une seule scène : build(map) fabrique le gravier, les murs pleins (pourtour + blocs), les pins et cyprès, le ciel. Caméra derrière le joueur ; cam 0 → 1 : elle se relève pour montrer les distances.
(function () {
  const M = window.Petanque = window.Petanque || {};
  const VS = 'attribute vec3 aP;attribute vec3 aN;attribute vec3 aC;attribute float aM;uniform mat4 uVP;uniform vec3 uOff;uniform vec3 uSc;uniform vec2 uRX;uniform vec2 uRY;uniform vec3 uMul;varying vec3 vC;varying vec3 vN;varying vec3 vW;varying float vM;' +
    'void main(){vec3 p=aP*uSc,n=aN;' +
    'p=vec3(p.x,p.y*uRX.x+p.z*uRX.y,p.z*uRX.x-p.y*uRX.y);n=vec3(n.x,n.y*uRX.x+n.z*uRX.y,n.z*uRX.x-n.y*uRX.y);' +
    'p=vec3(uRY.x*p.x+uRY.y*p.z,p.y,uRY.x*p.z-uRY.y*p.x);n=vec3(uRY.x*n.x+uRY.y*n.z,n.y,uRY.x*n.z-uRY.y*n.x);' +
    'vec3 w=p+uOff;vC=aC*uMul;vN=n;vW=w;vM=aM;gl_Position=uVP*vec4(w,1.);}';
  // vM : 0 mat, 1 gravier (grain), 2 bois, 3 acier, 4 sans éclairage (ciel, traits, ombres).
  const FS = '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n' +
    'varying vec3 vC;varying vec3 vN;varying vec3 vW;varying float vM;uniform vec3 uEye;uniform float uA;' +
    'void main(){vec3 c=vC;if(vM>3.5){gl_FragColor=vec4(c,uA);return;}vec3 n=normalize(vN),L=normalize(vec3(.4,.8,.3));float d=max(dot(n,L),0.);' +
    'if(vM>.5&&vM<1.5){float k=fract(sin(dot(floor(vW.xz*55.),vec2(12.9898,78.233)))*43758.5453),k2=fract(sin(dot(floor(vW.xz*9.),vec2(39.3,11.7)))*14375.8);c*=.9+.16*k+.08*k2;}' +
    'c*=.5+.62*d;vec3 h=normalize(L+normalize(uEye-vW));' +
    'if(vM>2.5){c+=vec3(.75)*pow(max(dot(n,h),0.),48.)+vec3(.1,.12,.14)*(1.-abs(n.y));}else if(vM>1.5){c+=vec3(.12)*pow(max(dot(n,h),0.),14.);}' +
    'float f=clamp((length(uEye-vW)-35.)/90.,0.,1.);c=mix(c,vec3(.74,.77,.78),f*.85);gl_FragColor=vec4(c,uA);}';

  // ── Palette ──
  const GRAV = [.80, .66, .42], OUT1 = [.66, .56, .40], OUT2 = [.62, .53, .38], WALL = [.80, .46, .30], WALL2 = [.68, .38, .24], TOPC = [.94, .86, .68];
  const STEEL = [.68, .70, .74], WOOD = [.92, .76, .48], HALO = [.98, .93, .8], LINE = [.99, .95, .82], ARROW = [.92, .42, .2], DOT = [.99, .95, .82];
  const TR = [.36, .24, .12], PN1 = [.16, .32, .2], PN2 = [.2, .38, .22], CY = [.12, .27, .17], ST1 = [.58, .52, .44], ST2 = [.5, .45, .38], HILL = [.5, .58, .64];
  const SKY = [[.78, .8, .8], [.68, .75, .8], [.58, .68, .77], [.48, .6, .72], [.42, .54, .68]];

  // ── Géométrie ──
  const B = () => ({ v: [], i: [] });
  function vtx(b, p, n, c, m) { b.v.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], m); return b.v.length / 10 - 1; }
  function face(b, n, pts, c, m) { const k = pts.map((p) => vtx(b, p, n, c, m || 0)); b.i.push(k[0], k[1], k[2], k[0], k[2], k[3]); }
  function box(b, x0, y0, z0, x1, y1, z1, c, m) {
    face(b, [0, 1, 0], [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], c, m);
    face(b, [-1, 0, 0], [[x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]], c, m); face(b, [1, 0, 0], [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], c, m);
    face(b, [0, 0, -1], [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], c, m); face(b, [0, 0, 1], [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], c, m);
  }
  function cone(b, cx, cy, cz, r, h, seg, c, m) {
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * 6.2832, a1 = (i + 1) / seg * 6.2832, am = (a0 + a1) / 2, nn = [Math.cos(am) * h, r, Math.sin(am) * h], l = Math.hypot(nn[0], nn[1], nn[2]), n = [nn[0] / l, nn[1] / l, nn[2] / l];
      const k = [vtx(b, [cx + Math.cos(a0) * r, cy, cz + Math.sin(a0) * r], n, c, m), vtx(b, [cx + Math.cos(a1) * r, cy, cz + Math.sin(a1) * r], n, c, m), vtx(b, [cx, cy + h, cz], n, c, m)]; b.i.push(k[0], k[1], k[2]);
    }
  }
  function cyl(b, cx, cy, cz, r, h, seg, c, m) {
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * 6.2832, a1 = (i + 1) / seg * 6.2832, am = (a0 + a1) / 2, n = [Math.cos(am), 0, Math.sin(am)];
      face(b, n, [[cx + Math.cos(a0) * r, cy, cz + Math.sin(a0) * r], [cx + Math.cos(a1) * r, cy, cz + Math.sin(a1) * r], [cx + Math.cos(a1) * r, cy + h, cz + Math.sin(a1) * r], [cx + Math.cos(a0) * r, cy + h, cz + Math.sin(a0) * r]], c, m);
    }
  }
  function sphere(c, m) {
    const b = B(), la = 10, lo = 16;
    for (let i = 0; i <= la; i++) for (let j = 0; j <= lo; j++) { const a = i / la * Math.PI - Math.PI / 2, t = j / lo * 6.2832, p = [Math.cos(a) * Math.cos(t), Math.sin(a), Math.cos(a) * Math.sin(t)]; vtx(b, p, p, c, m); }
    for (let i = 0; i < la; i++) for (let j = 0; j < lo; j++) { const k = i * (lo + 1) + j; b.i.push(k, k + 1, k + lo + 1, k + 1, k + lo + 2, k + lo + 1); }
    return fin(b);
  }
  function disc(c, m) { const b = B(); vtx(b, [0, 0, 0], [0, 1, 0], c, m); for (let j = 0; j <= 20; j++) { const t = j / 20 * 6.2832; vtx(b, [Math.cos(t), 0, Math.sin(t)], [0, 1, 0], c, m); if (j) b.i.push(0, j, j + 1); } return fin(b); }
  function ring(c, m) { const b = B(); for (let j = 0; j <= 24; j++) { const t = j / 24 * 6.2832; vtx(b, [Math.cos(t) * .8, 0, Math.sin(t) * .8], [0, 1, 0], c, m); vtx(b, [Math.cos(t), 0, Math.sin(t)], [0, 1, 0], c, m); if (j) { const k = j * 2; b.i.push(k - 2, k - 1, k, k - 1, k + 1, k); } } return fin(b); }
  function fin(b) { return { v: new Float32Array(b.v), i: new Uint16Array(b.i) }; }
  const rng = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;

  /** Triangulation d’un polygone simple (sens trigonométrique) par oreilles. → indices de triangles. */
  function ears(Pq) {
    const idx = Pq.map((_, i) => i), out = [], cr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    while (idx.length > 3) {
      let cut = false;
      for (let i = 0; i < idx.length && !cut; i++) {
        const ia = idx[(i + idx.length - 1) % idx.length], ib = idx[i], ic = idx[(i + 1) % idx.length], a = Pq[ia], bq = Pq[ib], c = Pq[ic]; if (cr(a, bq, c) <= 1e-9) continue;
        if (idx.every((k) => k === ia || k === ib || k === ic || !(cr(a, bq, Pq[k]) >= -1e-9 && cr(bq, c, Pq[k]) >= -1e-9 && cr(c, a, Pq[k]) >= -1e-9))) { out.push(ia, ib, ic); idx.splice(i, 1); cut = true; }
      }
      if (!cut) break;
    }
    if (idx.length === 3) out.push(idx[0], idx[1], idx[2]);
    return out;
  }
  function tri(b, n, p0, p1, p2, c, m) { b.i.push(vtx(b, p0, n, c, m), vtx(b, p1, n, c, m), vtx(b, p2, n, c, m)); }
  const dSeg = (x, z, a, c) => { const dx = c[0] - a[0], dz = c[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };

  /** Scène d’une map : sol (polygone), murs et blocs, pins et cyprès, muret, collines, ciel. */
  function build(map) {
    const b = B(), sk = B(), poly = map.poly, np = poly.length, D = map.zmax, bx = Math.max(Math.abs(map.xmin), Math.abs(map.xmax)), cz = D / 2;
    let seed = 7; for (const ch of map.id) seed = (seed * 31 + ch.charCodeAt(0)) % 100003; const r = rng(seed + 11);
    const inP = (x, z) => M.physics.inside(poly, x, z), dEdge = (x, z) => { let d = 1e9; for (let i = 0; i < np; i++) d = Math.min(d, dSeg(x, z, poly[i], poly[(i + 1) % np])); return d; };
    for (let xi = -6; xi < 6; xi++) for (let zi = -2; zi < Math.ceil(D / 6) + 8; zi++) face(b, [0, 1, 0], [[xi * 6, -.02, zi * 6], [xi * 6 + 6, -.02, zi * 6], [xi * 6 + 6, -.02, zi * 6 + 6], [xi * 6, -.02, zi * 6 + 6]], ((xi ^ zi) & 1) ? OUT2 : OUT1, 0);
    const T = ears(poly); for (let k = 0; k < T.length; k += 3) tri(b, [0, 1, 0], [poly[T[k]][0], 0, poly[T[k]][1]], [poly[T[k + 1]][0], 0, poly[T[k + 1]][1]], [poly[T[k + 2]][0], 0, poly[T[k + 2]][1]], GRAV, 1);
    const h = M.physics.WH, t = .12, nrm = (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; };
    for (let i = 0; i < np; i++) {   // murs du pourtour : face intérieure + face extérieure pleine hauteur, chapeau, angles convexes
      const a = poly[i], c = poly[(i + 1) % np], pv = poly[(i + np - 1) % np], u = nrm(a, c), up = nrm(pv, a), nx = -u[1], nz = u[0], mx = -up[1], mz = up[0], col = Math.abs(nz) > Math.abs(nx) ? WALL : WALL2;
      const ax = a[0] - nx * t, az = a[1] - nz * t, cx2 = c[0] - nx * t, cz2 = c[1] - nz * t;
      face(b, [nx, 0, nz], [[a[0], 0, a[1]], [c[0], 0, c[1]], [c[0], h, c[1]], [a[0], h, a[1]]], col, 0);
      face(b, [-nx, 0, -nz], [[cx2, 0, cz2], [ax, 0, az], [ax, h, az], [cx2, h, cz2]], col, 0);
      face(b, [0, 1, 0], [[a[0], h, a[1]], [c[0], h, c[1]], [cx2, h, cz2], [ax, h, az]], TOPC, 0);
      if (up[0] * u[1] - up[1] * u[0] > 1e-6) {
        const px = a[0] - mx * t, pz = a[1] - mz * t, dx = ax - px, dz = az - pz, dl = Math.hypot(dx, dz);
        tri(b, [0, 1, 0], [a[0], h, a[1]], [px, h, pz], [ax, h, az], TOPC, 0);
        if (dl > 1e-6) face(b, [dz / dl, 0, -dx / dl], [[px, 0, pz], [ax, 0, az], [ax, h, az], [px, h, pz]], Math.abs(dx) > Math.abs(dz) ? WALL : WALL2, 0);
      }
    }
    for (const bl of map.blocks || []) {   // blocs pleins : faces vers l’extérieur + dessus
      const nb = bl.length;
      for (let i = 0; i < nb; i++) { const a = bl[i], c = bl[(i + 1) % nb], u = nrm(a, c), nx = u[1], nz = -u[0], col = Math.abs(nz) > Math.abs(nx) ? WALL : WALL2; face(b, [nx, 0, nz], [[a[0], 0, a[1]], [c[0], 0, c[1]], [c[0], h, c[1]], [a[0], h, a[1]]], col, 0); }
      const Tb = ears(bl); for (let k = 0; k < Tb.length; k += 3) tri(b, [0, 1, 0], [bl[Tb[k]][0], h, bl[Tb[k]][1]], [bl[Tb[k + 1]][0], h, bl[Tb[k + 1]][1]], [bl[Tb[k + 2]][0], h, bl[Tb[k + 2]][1]], TOPC, 0);
    }
    const pine = (x, z, s) => { cyl(b, x, 0, z, .12 * s, 1.1 * s, 6, TR, 0); cone(b, x, .9 * s, z, 1.3 * s, 1.6 * s, 9, PN1, 0); cone(b, x, 1.8 * s, z, 1.0 * s, 1.5 * s, 9, PN2, 0); cone(b, x, 2.6 * s, z, .7 * s, 1.4 * s, 9, PN1, 0); };
    const cypress = (x, z, s) => { cyl(b, x, 0, z, .1 * s, .6 * s, 6, TR, 0); cone(b, x, .5 * s, z, .55 * s, 4.6 * s, 9, CY, 0); };
    const trees = [];
    for (let k = 0; k < 600 && trees.length < 34; k++) {   // arbres tirés autour du terrain, jamais dessus ni trop près du bord
      const x = (r() * 2 - 1) * (bx + 9), z = -2 + r() * (D + 16), s = .8 + r() * .7, pn = r() < .55;
      if (inP(x, z) || dEdge(x, z) < 1.8 || trees.some((q) => Math.hypot(q[0] - x, q[1] - z) < 2.4)) continue;
      trees.push([x, z]); if (pn) pine(x, z, s); else cypress(x, z, s);
    }
    for (let x = -bx - 6; x < bx + 6; x += 3 + r() * 1.5) { const z = D + 4 + r() * 4, s = .8 + r() * .7; if (r() < .5) pine(x, z, s); else cypress(x, z, s); }
    box(b, -22, 0, D + 12, 22, .9, D + 12.6, ST1, 0); box(b, -22, .9, D + 12, 22, 1, D + 12.6, ST2, 0);
    for (let k = 0, n = 0; k < 200 && n < 6; k++) { const x = (r() * 2 - 1) * (bx + 4), z = -1 + r() * (D + 2), d = dEdge(x, z); if (inP(x, z) || d < .4 || d > 3.5) continue; n++; box(b, x, 0, z, x + .25 + r() * .3, .16 + r() * .12, z + .25 + r() * .3, ST1, 0); }
    for (let i = 0; i < 18; i++) { const a = i / 18 * 6.2832 + r() * .2; cone(b, Math.cos(a) * 85, -2, cz + Math.sin(a) * 85, 22 + r() * 12, 12 + r() * 14, 10, HILL, 0); }
    const SR = 120, nl = SKY.length - 1, nn = 16;   // dôme : couleur par anneau, dégradé horizon → zénith
    for (let i = 0; i <= nl; i++) for (let j = 0; j <= nn; j++) { const a = i / nl * Math.PI / 2 * .98, tt = j / nn * 6.2832; vtx(sk, [SR * Math.cos(a) * Math.cos(tt), SR * Math.sin(a) - 4, cz + SR * Math.cos(a) * Math.sin(tt)], [0, -1, 0], SKY[i], 4); }
    for (let i = 0; i < nl; i++) for (let j = 0; j < nn; j++) { const k = i * (nn + 1) + j; sk.i.push(k, k + 1, k + nn + 1, k + 1, k + nn + 2, k + nn + 1); }
    return { main: fin(b), sky: fin(sk) };
  }

  // ── Matrices (colonne-major) ──
  function persp(f, a, n, fa) { const t = 1 / Math.tan(f / 2); return [t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (fa + n) / (n - fa), -1, 0, 0, 2 * fa * n / (n - fa), 0]; }
  function look(e, c) {
    let zx = e[0] - c[0], zy = e[1] - c[1], zz = e[2] - c[2], l = Math.hypot(zx, zy, zz); zx /= l; zy /= l; zz /= l;
    let xx = zz, xy = 0, xz = -zx; l = Math.hypot(xx, xz) || 1; xx /= l; xz /= l;   // cross(up, z), up = (0,1,0)
    const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    return [xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0, -(xx * e[0] + xy * e[1] + xz * e[2]), -(yx * e[0] + yy * e[1] + yz * e[2]), -(zx * e[0] + zy * e[1] + zz * e[2]), 1];
  }
  function mul(a, b) { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; }
  const lerp = (a, b, k) => a + (b - a) * k;

  M.render = {
    create(cv) {
      const gl = cv.getContext('webgl', { antialias: true, alpha: false }) || cv.getContext('experimental-webgl');
      if (!gl) throw new Error('webgl');
      let lost = false, cur = null, pm = null, vp = null; const u = {}, all = [];
      const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
      function init() {
        pm = gl.createProgram(); gl.attachShader(pm, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pm, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pm);
        if (!gl.getProgramParameter(pm, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pm));
        for (const n of ['uVP', 'uOff', 'uSc', 'uRX', 'uRY', 'uMul', 'uEye', 'uA']) u[n] = gl.getUniformLocation(pm, n);
        gl.enable(gl.DEPTH_TEST); gl.useProgram(pm);
      }
      const up = (m) => { m.b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, m.b); gl.bufferData(gl.ARRAY_BUFFER, m.g.v, gl.STATIC_DRAW); m.e = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.g.i, gl.STATIC_DRAW); };
      const mk = (g) => { const m = { g, n: g.i.length }; up(m); all.push(m); return m; };
      function draw(m, off, sc, ry, rx, mulc, a) {
        gl.uniform3f(u.uOff, off[0], off[1], off[2]); gl.uniform3f(u.uSc, sc[0], sc[1], sc[2]); gl.uniform2f(u.uRY, Math.cos(ry || 0), Math.sin(ry || 0)); gl.uniform2f(u.uRX, Math.cos(rx || 0), Math.sin(rx || 0));
        const c = mulc || [1, 1, 1]; gl.uniform3f(u.uMul, c[0], c[1], c[2]); gl.uniform1f(u.uA, a === undefined ? 1 : a);
        gl.bindBuffer(gl.ARRAY_BUFFER, m.b); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.e);
        for (const [n, loc, sz, off2] of [['aP', 0, 3, 0], ['aN', 0, 3, 12], ['aC', 0, 3, 24], ['aM', 0, 1, 36]]) { const l = gl.getAttribLocation(pm, n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, sz, gl.FLOAT, false, 40, off2); }
        gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0);
      }
      init();
      const ball = mk(sphere(STEEL, 3)), jack = mk(sphere(WOOD, 2)), dot = mk(sphere(DOT, 4)), shadow = mk(disc([.12, .08, .04], 4)), halo = mk(ring(HALO, 4));
      const seg = mk((() => { const b = B(); box(b, -.5, 0, 0, .5, 1, 1, LINE, 4); return fin(b); })());
      const TINT = [[1, 1, 1], [1.04, .97, .9], [.9, .96, 1.05]], VB = 1, VJ = 1, VG = 9.81;   // VB, VJ : 1 = tailles réelles
      const Rn = {
        get lost() { return lost; },
        load(map) {
          if (cur) for (const m of [cur.main, cur.sky]) { all.splice(all.indexOf(m), 1); gl.deleteBuffer(m.b); gl.deleteBuffer(m.e); }
          const s = build(map); cur = { main: mk(s.main), sky: mk(s.sky), map };
        },
        resize() { const d = Math.min(window.devicePixelRatio || 1, 2); cv.width = Math.max(2, Math.round(cv.clientWidth * d)); cv.height = Math.max(2, Math.round(cv.clientHeight * d)); },
        /** Position écran (px CSS) d’un point du monde, ou [−999, −999] s’il est derrière la caméra. */
        project(x, y, z) {
          if (!vp) return [-999, -999];
          const a = vp[0] * x + vp[4] * y + vp[8] * z + vp[12], b = vp[1] * x + vp[5] * y + vp[9] * z + vp[13], w = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
          return w <= 0 ? [-999, -999] : [(a / w * .5 + .5) * cv.clientWidth, (1 - (b / w * .5 + .5)) * cv.clientHeight];
        },
        /** S = { cam (yaw de la caméra : elle tourne avec la visée), up (0 derrière le joueur → 1 vue relevée), yaw, pitch, arrow, hold, jack:{x,z}, objs:[{kind,x,y,z,r,i,c (teinte RGB)}], hc (teinte de la boule en main), lines:[{x0,z0,x1,z1}] } */
        frame(S) {
          if (lost || !cur) return;
          gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(.74, .77, .78, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
          const asp = cv.width / cv.height, fov = asp < 1.3 ? Math.min(2, 2 * Math.atan(Math.tan(.45) * 1.3 / asp)) : .9, k = S.up * S.up * (3 - 2 * S.up), j = S.jack, st = M.START, dx = Math.sin(S.cam), dz = Math.cos(S.cam);
          const eb = [st[0] - dx * .9, 1.55, st[1] - dz * .9], tb = [st[0] + dx * 7, .35, st[1] + dz * 7], eu = [j.x * .3, 3.8, j.z - 5], tu = [j.x, 0, j.z + .2];
          const eye = [lerp(eb[0], eu[0], k), lerp(eb[1], eu[1], k), lerp(eb[2], eu[2], k)], tg = [lerp(tb[0], tu[0], k), lerp(tb[1], tu[1], k), lerp(tb[2], tu[2], k)];
          vp = mul(persp(fov, asp, .1, 260), look(eye, tg));
          gl.useProgram(pm); gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniform3f(u.uEye, eye[0], eye[1], eye[2]);
          gl.depthMask(false); draw(cur.sky, [0, 0, 0], [1, 1, 1], 0); gl.depthMask(true);
          gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1, 1); draw(cur.main, [0, 0, 0], [1, 1, 1], 0); gl.polygonOffset(-2, -2);
          gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
          draw(halo, [j.x, .004, j.z], [.22, 1, .22], 0, 0, null, .7);
          const sh1 = (x, y, z, r) => draw(shadow, [x, .003, z], [r * 1.1, 1, r * 1.1], 0, 0, null, .32 / (1 + Math.max(0, y - r) * 1.2));
          for (const o of S.objs) sh1(o.x, o.y, o.z, o.r * (o.kind === 'j' ? VJ : VB));
          if (S.hold) sh1(st[0], P0Y, st[1], .0375 * VB);
          gl.depthMask(true); gl.disable(gl.BLEND);
          for (const l of S.lines || []) { const dx = l.x1 - l.x0, dz = l.z1 - l.z0; draw(seg, [l.x0, .005, l.z0], [.035, .004, Math.hypot(dx, dz)], Math.atan2(dx, dz)); }
          for (const o of S.objs) { const v = o.kind === 'j' ? VJ : VB; draw(o.kind === 'j' ? jack : ball, [o.x, o.y + o.r * (v - 1), o.z], [o.r * v, o.r * v, o.r * v], 0, 0, o.kind === 'j' ? null : (o.c || TINT[(o.i || 0) % 3])); }
          if (S.hold) { const r = .0375 * VB; draw(ball, [st[0], P0Y, st[1]], [r, r, r], 0, 0, S.hc || TINT[(S.hold - 1) % 3]); }
          gl.disable(gl.POLYGON_OFFSET_FILL);
          if (S.arrow) {
            const v = 6, c = Math.cos(S.pitch), vx = Math.sin(S.yaw) * c * v, vy = Math.sin(S.pitch) * v, vz = Math.cos(S.yaw) * c * v;
            for (let n = 1; n <= 22; n++) { const t = .04 + n * .04; draw(dot, [st[0] + vx * t, P0Y + vy * t - VG * t * t / 2, st[1] + vz * t], [.018, .018, .018], 0); }
          }
        },
      };
      const P0Y = .5;   // hauteur de lâcher (= P.Y0)
      cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; });
      cv.addEventListener('webglcontextrestored', () => { init(); all.forEach(up); Rn.resize(); lost = false; });
      Rn.resize(); return Rn;
    },
  };
})();
