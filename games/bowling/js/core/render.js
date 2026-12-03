(function () {
  const B = window.Bowling = window.Bowling || {}, P = B.physics;
  const VS = 'attribute vec3 aP;attribute vec3 aN;attribute vec3 aC;uniform mat4 uVP;uniform mat4 uM;varying vec3 vC;varying vec3 vN;varying vec3 vW;void main(){vec4 w=uM*vec4(aP,1.);vW=w.xyz;vN=(uM*vec4(aN,0.)).xyz;vC=aC;gl_Position=uVP*w;}';
  const FS = '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\nvarying vec3 vC;varying vec3 vN;varying vec3 vW;uniform vec3 uEye;uniform float uSp;uniform float uA;void main(){vec3 n=normalize(vN),l=normalize(vec3(.3,.9,-.35)),h=normalize(l+normalize(uEye-vW));gl_FragColor=vec4(vC*(.42+.62*max(dot(n,l),0.))+vec3(uSp*pow(max(dot(n,h),0.),48.)),uA);}';
  const CLEAR = [.027, .039, .102], I3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const CAR = [.11, .1, .18], APP = [.5, .33, .18], LA = [.66, .44, .22], LB = [.61, .4, .2], DA = [.76, .53, .29], DB = [.71, .49, .27], FOUL = [.1, .06, .04], GUT = [.06, .06, .09], CAP = [.14, .14, .22];
  const PIT = [.05, .05, .08], WALL = [.13, .16, .3], CEIL = [.05, .06, .11], MASK = [.2, .22, .42], ACC = [.9, .36, .25], CREAM = [.97, .96, .9], RED = [.85, .15, .15];
  const PROF = [[0, .03], [.02, .037], [.05, .05], [.085, .058], [.115, .06], [.15, .055], [.19, .04], [.225, .029], [.25, .0245], [.28, .027], [.31, .036], [.345, .0385], [.37, .034], [.38, 0]];

  const mul = (a, b) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
  const persp = (f, a, n, z) => { const t = 1 / Math.tan(f / 2); return [t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (z + n) / (n - z), -1, 0, 0, 2 * z * n / (n - z), 0]; };
  const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  function look(e, t) {
    const f = norm([t[0] - e[0], t[1] - e[1], t[2] - e[2]]), s = norm(cross(f, [0, 1, 0])), u = cross(s, f);
    return [s[0], u[0], -f[0], 0, s[1], u[1], -f[1], 0, s[2], u[2], -f[2], 0, -dot(s, e), -dot(u, e), dot(f, e), 1];
  }
  const model = (x, y, z, r, s) => [r[0] * s, r[3] * s, r[6] * s, 0, r[1] * s, r[4] * s, r[7] * s, 0, r[2] * s, r[5] * s, r[8] * s, 0, x, y, z, 1];
  const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  const qmat = (q) => { const [x, y, z, w] = q; return [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]; };
  const tilt = (ax, az, th) => { const c = Math.cos(th), s = Math.sin(th), k = 1 - c; return [c + k * ax * ax, -s * az, k * ax * az, s * az, c, -s * ax, k * ax * az, s * ax, c + k * az * az]; };

  const vert = (a, p, n, c) => a.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2]);
  const quad = (a, p0, p1, p2, p3, n, c) => { for (const p of [p0, p1, p2, p0, p2, p3]) vert(a, p, n, c); };
  function cuboid(a, x0, x1, y0, y1, z0, z1, c) {
    quad(a, [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [0, 1, 0], c);
    quad(a, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], c);
    quad(a, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], c);
    quad(a, [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [0, 0, -1], c);
    quad(a, [x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], [1, 0, 0], c);
    quad(a, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], c);
  }
  function bar(c) { const a = []; cuboid(a, -.5, .5, 0, 1, -.5, .5, c); return a; }
  const wbox = (o) => [o.x1 - o.x0, 0, 0, 0, 0, 2 * P.R, 0, 0, 0, 0, o.d1 - o.d0, 0, (o.x0 + o.x1) / 2, 0, -(o.d0 + o.d1) / 2, 1];
  function lathe() {
    const a = [], N = 14;
    for (let i = 0; i < PROF.length - 1; i++) {
      const c = i === 7 || i === 9 ? RED : CREAM, p = PROF[Math.max(0, i - 1)], q = PROF[i + 1], p2 = PROF[i], q2 = PROF[Math.min(PROF.length - 1, i + 2)];
      for (let j = 0; j < N; j++) {
        const f0 = j / N * 6.2832, f1 = (j + 1) / N * 6.2832;
        const v = (r, h, f, sl) => [[r * Math.cos(f), h, r * Math.sin(f)], norm([Math.cos(f), sl, Math.sin(f)])];
        const s0 = -(q[1] - p[1]) / (q[0] - p[0]), s1 = -(q2[1] - p2[1]) / (q2[0] - p2[0]);
        const A = v(PROF[i][1], PROF[i][0], f0, s0), Bv = v(PROF[i][1], PROF[i][0], f1, s0), Cv = v(PROF[i + 1][1], PROF[i + 1][0], f1, s1), Dv = v(PROF[i + 1][1], PROF[i + 1][0], f0, s1);
        for (const k of [A, Bv, Cv, A, Cv, Dv]) vert(a, k[0], k[1], c);
      }
    }
    const r0 = PROF[0][1];
    for (let j = 0; j < N; j++) {
      const f0 = j / N * 6.2832, f1 = (j + 1) / N * 6.2832;
      for (const p of [[0, 0, 0], [r0 * Math.cos(f1), 0, r0 * Math.sin(f1)], [r0 * Math.cos(f0), 0, r0 * Math.sin(f0)]]) vert(a, p, [0, -1, 0], CREAM);
    }
    return a;
  }
  function sphere(r) {
    const a = [], LA_ = 20, LO = 32, pt = (i, j) => { const t = i / LA_ * Math.PI, f = j / LO * 6.2832; return [Math.sin(t) * Math.cos(f), Math.cos(t), Math.sin(t) * Math.sin(f)]; };
    for (let i = 0; i < LA_; i++) for (let j = 0; j < LO; j++) {
      const c = [.14, .29, .84], q = [pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1)];
      for (const k of [0, 1, 2, 0, 2, 3]) vert(a, q[k].map((v) => v * r), q[k], c);
    }
    const hole = (dir, angR) => {
      const n = norm(dir), u = norm(cross(Math.abs(n[1]) < .9 ? [0, 1, 0] : [1, 0, 0], n)), v = cross(n, u), S = 18;
      const ring = (ang, rad, k) => { const ca = Math.cos(ang), sa = Math.sin(ang), ck = Math.cos(k), sk = Math.sin(k); return [0, 1, 2].map((d) => (n[d] * ca + (u[d] * ck + v[d] * sk) * sa) * rad); };
      const c0 = n.map((d) => d * r * 1.004), DARK = [.02, .02, .035], RIM = [.06, .11, .28];
      for (let j = 0; j < S; j++) {
        const k0 = j / S * 6.2832, k1 = (j + 1) / S * 6.2832;
        const i0 = ring(angR * .82, r * 1.004, k0), i1 = ring(angR * .82, r * 1.004, k1);
        const o0 = ring(angR, r * 1.0035, k0), o1 = ring(angR, r * 1.0035, k1);
        for (const p of [c0, i0, i1]) vert(a, p, n, DARK);
        for (const p of [i0, o0, o1, i0, o1, i1]) vert(a, p, n, RIM);
      }
    };
    hole([0, .84, .54], .165);
    hole([-.23, .93, .18], .125);
    hole([.23, .93, .18], .125);
    return a;
  }
  function disc() {
    const a = [];
    for (let j = 0; j < 16; j++) { const f0 = j / 16 * 6.2832, f1 = (j + 1) / 16 * 6.2832; for (const p of [[0, 0, 0], [Math.cos(f0), 0, Math.sin(f0)], [Math.cos(f1), 0, Math.sin(f1)]]) vert(a, p, [0, 1, 0], [0, 0, 0]); }
    return a;
  }

  B.render = {
    create(cv) {
      const gl = cv.getContext('webgl', { antialias: true }) || cv.getContext('experimental-webgl');
      if (!gl) throw new Error('webgl');
      let pr, loc, st, pm, bm, dm, wf, lane = null, lost = false, qb = [0, 0, 0, 1], pb = null;
      const buf = (arr) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.STATIC_DRAW); return { b, n: arr.length / 9 }; };
      const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
      function build() {
        pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
        if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
        gl.useProgram(pr);
        loc = { aP: gl.getAttribLocation(pr, 'aP'), aN: gl.getAttribLocation(pr, 'aN'), aC: gl.getAttribLocation(pr, 'aC') };
        for (const k of ['uVP', 'uM', 'uEye', 'uSp', 'uA']) loc[k] = gl.getUniformLocation(pr, k);
        for (const k of ['aP', 'aN', 'aC']) gl.enableVertexAttribArray(loc[k]);
        gl.enable(gl.DEPTH_TEST); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -1);
        pm = buf(lathe()); bm = buf(sphere(P.R)); dm = buf(disc()); wf = buf(bar(CREAM));
        st = lane ? stat(lane) : null;
      }
      function stat(l) {
        const W = l.width / 2, G = l.gutter, L = l.length, A = l.approach, E = L + P.DECK + (l.id === 'cent' ? 13 * .3048 * Math.cos(Math.PI / 6) : 0), bw = l.width / 21, a = [], S = W + G + .3, apron = l.id === 'cent' ? W + G + .4 : 3;
        const box = (x0, x1, y0, y1, d0, d1, c) => cuboid(a, x0, x1, y0, y1, -d1, -d0, c);
        box(-apron, apron, -.6, -.1, -A - 1.2, E, CAR); box(-3, 3, -.6, -.3, E, E + 1.4, PIT); box(-W, W, -.1, 0, -A, 0, APP);
        for (let i = 0; i < (l.id === 'cent' ? 21 : 21); i++) { const x0 = -W + i * bw, o = i % 2; box(x0, x0 + bw, -.1, 0, 0, L - .6, o ? LA : LB); box(x0, x0 + bw, -.1, 0, L - .6, E, o ? DA : DB); }
        box(-W, W, 0, .004, -.03, .03, FOUL);
        for (const s of [-1, 1]) {
          box(Math.min(s * W, s * (W + G)), Math.max(s * W, s * (W + G)), -.1, -.06, 0, E, GUT);
          box(Math.min(s * (W + G), s * S), Math.max(s * (W + G), s * S), -.1, .03, 0, E, CAP);
          if (l.id !== 'cent') box(Math.min(s * 3, s * 3.1), Math.max(s * 3, s * 3.1), -.6, 3.3, -A - 1.3, E + 1.5, WALL);
          if (l.id !== 'cent') box(Math.min(s * 2.98, s * 3), Math.max(s * 2.98, s * 3), 1.2, 1.3, -A - 1.2, E + 1.4, ACC);
        }
        box(-S, S, .9, 1.9, E - .02, E + 1.3, MASK); box(-S, S, -.4, 1, E + .9, E + 1, PIT);
        box(-3.1, 3.1, -.6, 3.3, E + 1.4, E + 1.5, WALL); box(-3, 3, 2.2, 2.3, E + 1.38, E + 1.4, ACC);
        if (l.id !== 'cent') { box(-3.1, 3.1, -.6, 3.3, -A - 1.3, -A - 1.2, WALL); box(-3.1, 3.1, 3.3, 3.4, -A - 1.3, E + 1.5, CEIL); }
        return buf(a);
      }
      const draw = (m, M, sp, al) => {
        gl.bindBuffer(gl.ARRAY_BUFFER, m.b);
        gl.vertexAttribPointer(loc.aP, 3, gl.FLOAT, false, 36, 0); gl.vertexAttribPointer(loc.aN, 3, gl.FLOAT, false, 36, 12); gl.vertexAttribPointer(loc.aC, 3, gl.FLOAT, false, 36, 24);
        gl.uniformMatrix4fv(loc.uM, false, new Float32Array(M)); gl.uniform1f(loc.uSp, sp); gl.uniform1f(loc.uA, al);
        gl.drawArrays(gl.TRIANGLES, 0, m.n);
      };
      build();
      const Rn = {
        top: 0,
        get lost() { return lost; },
        load(l) { lane = l; st = stat(l); },
        resize() {
          const d = Math.min(2, window.devicePixelRatio || 1), w = Math.max(1, Math.round(cv.clientWidth * d)), h = Math.max(1, Math.round(cv.clientHeight * d));
          if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
        },
        frame(S) {
          if (lost || !st) return;
          const W = cv.width, Hh = cv.height, t = Math.min(Hh - 1, Math.round(Rn.top * W / (cv.clientWidth || W))), h = Hh - t, b = S.ball, E = lane.length + P.DECK + (lane.id === 'cent' ? 13 * .3048 * Math.cos(Math.PI / 6) : 0);
          gl.viewport(0, 0, W, Hh); gl.clearColor(CLEAR[0], CLEAR[1], CLEAR[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
          gl.viewport(0, 0, W, h);
          const far = lane.id === 'cent' ? 19 : 14.2, f = Math.max(0, Math.min(1, (S.cd + 3) / (far + 3))), sh = S.shake ? Math.sin(S.t * 90) * S.shake * .12 : 0, shY = S.shake ? Math.cos(S.t * 115) * S.shake * .08 : 0, eye = [S.cx * .4 + sh, 1.5 - .65 * f + shY, -S.cd], tg = [S.cx * .15 + sh * .6, .1 + shY * .6, -Math.min(S.cd + (lane.id === 'cent' ? 16 : 10), E + .4)];
          gl.uniformMatrix4fv(loc.uVP, false, new Float32Array(mul(persp(lane.id === 'cent' ? 1.02 : .8, W / h, .05, 70), look(eye, tg)))); gl.uniform3fv(loc.uEye, eye);
          gl.disable(gl.BLEND); draw(st, model(0, 0, 0, I3, 1), .18, 1);
          if (lane.obstacles && lane.obstacles.length) for (const o of P.walls(lane, S.t)) draw(wf, wbox(o), .2, 1);
          gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
          for (const p of S.pins) if (!p.out && !p.gone) draw(dm, model(p.x, .003, -p.d, I3, .07), 0, .32);
          if (!b.gut && !b.off) draw(dm, model(b.x, .003, -b.d, I3, .1), 0, .32);
          gl.depthMask(true); gl.disable(gl.BLEND);
          for (const p of S.pins) {
            if (p.out || (p.gone && p.gt > .8)) continue;
            const th = p.down || p.gone ? p.th : p.wb * Math.sin(p.wp), fl = p.gone ? -4.9 * p.gt * p.gt : 0;
            draw(pm, model(p.x, fl + .035 * Math.sin(Math.abs(th)), -p.d, tilt(-p.fd, -p.fx, th), 1), .35, 1);
          }
          const z = -b.d;
          if (!b.go && b.d === 0 && pb && pb[1] < -.5) qb = [0, 0, 0, 1];
          else if (pb) { const dx = b.x - pb[0], dz = z - pb[1], l = Math.hypot(dx, dz); if (l > 0 && l < .5) { const a = l / P.R / 2, s = Math.sin(a) / l; qb = qmul([dz * s, 0, -dx * s, Math.cos(a)], qb); } }
          pb = [b.x, z];
          draw(bm, model(b.x, b.y, z, qmat(qb), 1), .7, 1);
        },
      };
      cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; });
      cv.addEventListener('webglcontextrestored', () => { build(); Rn.resize(); lost = false; });
      Rn.resize();
      return Rn;
    },
  };
})();
