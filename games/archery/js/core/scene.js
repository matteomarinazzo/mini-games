// Modèles 3D (arc, flèche, cible) et décors des maps. Chaque obstacle est posé une seule fois : il sert au rendu ET aux collisions.
(function () {
  const M = window.Archery, K = M.render.kit, { B, fin, face, surf, tube, lathe, box, vert, chain, tr, sc, rx, ry, rz, norm, cross } = K, P = M.phys, TAU = 6.28319;
  const lerp = (a, b, t) => a + (b - a) * t, clamp = P.clamp, sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const hs = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return lerp(lerp(hs(i, j), hs(i + 1, j), a), lerp(hs(i, j + 1), hs(i + 1, j + 1), a), b); };
  const fb = (x, y, o = 4) => { let s = 0, a = .5; for (let k = 0; k < o; k++) { s += a * vn(x, y); x = x * 2 + 13.7; y = y * 2 + 7.3; a *= .5; } return s; };
  const ridge = (x, y, o = 5) => { let s = 0, a = .5; for (let k = 0; k < o; k++) { const n = 1 - Math.abs(vn(x, y) * 2 - 1); s += a * n * n; x = x * 2.03 + 5.1; y = y * 2.03 + 9.2; a *= .5; } return s; };
  const rng = (s) => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const WOOD = [.62, .5, .4], DARK = [.34, .22, .15], GREY = [.62, .58, .54], IRON = [.2, .2, .21], BRASS = [.82, .58, .24];

  // ── Textures dessinées ──
  const ART = {
    face: {
      w: 1024, h: 1024, draw(g, w) {
        const c = w / 2, u = c / .765, r = rng(5), ring = P.RING * u; g.fillStyle = '#e9dfc6'; g.fillRect(0, 0, w, w);
        const col = ['#f1ebdc', '#f1ebdc', '#23211f', '#23211f', '#2170ab', '#2170ab', '#b92720', '#b92720', '#e6ab1c', '#e6ab1c'];
        for (let i = 0; i < 10; i++) { g.beginPath(); g.arc(c, c, ring * (10 - i), 0, TAU); g.fillStyle = col[i]; g.fill(); g.lineWidth = 2.6; g.strokeStyle = i === 3 ? '#e8e2d4' : '#2a2724'; g.stroke(); }
        g.beginPath(); g.arc(c, c, ring * .5, 0, TAU); g.lineWidth = 1.6; g.stroke(); g.beginPath(); g.moveTo(c - 7, c); g.lineTo(c + 7, c); g.moveTo(c, c - 7); g.lineTo(c, c + 7); g.stroke();
        g.font = `700 ${ring * .42 | 0}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
        for (let i = 1; i < 10; i++) { const d = ring * (10 - i + .5); g.fillStyle = i === 3 || i === 4 ? '#e8e2d4' : 'rgba(30,26,22,.85)'; for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) g.fillText(i, c + x * d, c + y * d); }
        for (let i = 0; i < 2600; i++) { g.fillStyle = r() < .5 ? 'rgba(70,52,30,.05)' : 'rgba(255,250,235,.05)'; g.fillRect(r() * w, r() * w, 1 + r() * 9, 1 + r() * 2); }
        for (let i = 0; i < 26; i++) { const a = r() * TAU, d = Math.sqrt(r()) * .6 * u, x = c + Math.cos(a) * d, y = c + Math.sin(a) * d; g.fillStyle = 'rgba(28,20,12,.8)'; g.beginPath(); g.arc(x, y, 3.2, 0, TAU); g.fill(); g.strokeStyle = 'rgba(245,235,210,.5)'; g.lineWidth = 1.4; g.beginPath(); g.arc(x, y, 4.6, r() * 3, 3 + r() * 3); g.stroke(); }
        const v = g.createRadialGradient(c, c, u * .45, c, c, u * .78); v.addColorStop(0, 'rgba(90,64,30,0)'); v.addColorStop(1, 'rgba(90,64,30,.28)'); g.fillStyle = v; g.fillRect(0, 0, w, w);
      },
    },
    leaf: {
      w: 1024, h: 1024, edge: [62, 84, 36], draw(g) {
        const r = rng(11), gr = (a, b) => `hsl(${80 + r() * 28},${26 + r() * 17}%,${lerp(a, b, r())}%)`;
        const needles = (x, y, a, len, n, nl, l0, l1) => { for (let i = 0; i < n; i++) { const t = i / n, px = x + Math.cos(a) * len * t, py = y + Math.sin(a) * len * t, k = nl * (1 - t * .55) * (.7 + r() * .5); for (const s of [-1, 1]) { const q = a + s * (.95 - t * .35 + r() * .25); g.strokeStyle = `hsl(${96 + r() * 34},${26 + r() * 20}%,${lerp(l0, l1, r())}%)`; g.lineWidth = 2.4; g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(q) * k, py + Math.sin(q) * k); g.stroke(); } } };
        const twig = (x, y, a, len, w) => { g.strokeStyle = '#4b3826'; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); g.stroke(); };
        g.save(); g.beginPath(); g.rect(0, 0, 508, 508); g.clip(); twig(4, 256, 0, 440, 8);   // branche de sapin (haut gauche)
        for (let i = 0; i < 15; i++) { const t = i / 15, x = 14 + t * 420, l = (1 - t * .78) * 215 * (.8 + r() * .3); for (const s of [-1, 1]) { const a = s * (.92 - t * .3); twig(x, 256, a, l, 3.4); needles(x, 256, a, l, 34, 25, 18, 36); } } needles(20, 256, 0, 470, 80, 30, 24, 44); g.restore();
        g.save(); g.translate(768, 256); g.beginPath(); g.rect(-252, -252, 504, 504); g.clip();   // touffe de feuilles (haut droite)
        for (let i = 0; i < 9; i++) twig(0, 0, r() * TAU, 190, 3);
        for (let i = 0; i < 620; i++) { const t = i / 620, a = r() * TAU, d = Math.sqrt(r()) * 228 * (.52 + .48 * vn(a * 2.3 + 4, 3.5)) , l = 13 + r() * 12; g.save(); g.translate(Math.cos(a) * d, Math.sin(a) * d); g.rotate(r() * TAU); g.fillStyle = gr(9 + t * 14, 18 + t * 24); g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(0, -l * .72, l, 0); g.quadraticCurveTo(0, l * .72, -l, 0); g.fill(); g.strokeStyle = 'rgba(225,235,170,.22)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-l, 0); g.lineTo(l, 0); g.stroke(); g.restore(); } g.restore();
        g.save(); g.beginPath(); g.rect(0, 516, 508, 508); g.clip(); g.fillStyle = '#3d2f22'; g.fillRect(248, 560, 12, 464);   // sapin entier pour les lointains (bas gauche)
        for (let i = 0; i < 46; i++) { const t = i / 46, y = 540 + t * 440, w = 12 + Math.pow(t, .85) * 205; for (let k = 0; k < 26; k++) { const x = (r() * 2 - 1) * w; g.strokeStyle = `hsl(${104 + r() * 30},${24 + r() * 16}%,${13 + r() * 15 + (1 - Math.abs(x) / w) * 2}%)`; g.lineWidth = 5 + r() * 5; g.beginPath(); g.moveTo(254 + x * .45, y - 6); g.lineTo(254 + x, y + 10 + Math.abs(x) * .22 + r() * 10); g.stroke(); } } g.restore();
        g.save(); g.translate(768, 768); g.beginPath(); g.rect(-252, -252, 504, 504); g.clip();   // fougère et herbes hautes (bas droite)
        for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (i - 4) * .3 + (r() - .5) * .1; needles(0, 240, a, 400 * (.75 + r() * .3), 46, 46, 24, 46); } g.restore();
      },
    },
    sign: {
      w: 512, h: 256, draw(g, w, h) {
        g.fillStyle = '#e9dec3'; g.fillRect(0, 0, w, h); g.fillStyle = '#3a2a1b'; g.font = '800 92px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        ['6 m', '12 m', '18 m', '24 m'].forEach((t, i) => { const x = 128 + (i % 2) * 256, y = 64 + (i >> 1) * 128; g.fillText(t, x, y + 4); g.strokeStyle = '#3a2a1b'; g.lineWidth = 6; g.strokeRect(x - 118, y - 54, 236, 108); });
        const r = rng(3); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(60,40,20,${r() * .12})`; g.fillRect(r() * w, r() * h, 2 + r() * 14, 1.5); }
      },
    },
    flag: {
      w: 512, h: 512, draw(g, w, h) {
        const cloth = (x, c0, c1) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, c0); q.addColorStop(1, c1); g.fillStyle = q; g.fillRect(x, 0, 256, h); };
        cloth(0, '#2f6b41', '#1f4a2d'); cloth(256, '#8c2f26', '#5f1d18'); g.strokeStyle = '#e2b659'; g.fillStyle = '#e2b659';
        for (const x of [0, 256]) {   // bannières : deux flèches croisées sous une couronne de feuilles
          g.lineWidth = 12; g.strokeRect(x + 14, 14, 228, h - 28); g.save(); g.translate(x + 128, 250); g.lineWidth = 11; g.lineCap = 'round';
          for (const s of [-1, 1]) { g.save(); g.rotate(s * .62); g.beginPath(); g.moveTo(0, 104); g.lineTo(0, -92); g.stroke(); g.beginPath(); g.moveTo(0, -124); g.lineTo(-17, -84); g.lineTo(17, -84); g.fill(); g.lineWidth = 7; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(-17, 112 - i * 15); g.lineTo(0, 98 - i * 15); g.lineTo(17, 112 - i * 15); g.stroke(); } g.lineWidth = 11; g.restore(); }
          for (let i = 0; i < 14; i++) { const a = Math.PI * (.12 + .76 * i / 13); g.save(); g.translate(Math.cos(a) * 92, Math.sin(a) * 92 + 44); g.rotate(a + .5); g.beginPath(); g.ellipse(0, 0, 14, 6, 0, 0, TAU); g.fill(); g.restore(); } g.restore();
        }
      },
    },
  };

  // ── Outils de pose ──
  const S = () => { const o = {}; return (k) => o[k] || (o[k] = B()); };
  /** Poutre de p à q (section 2w × 2d). */
  function beam(b, p, q, w, d, o = {}) {
    const D = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], L = Math.hypot(...D), y = norm(D), x = norm(cross(y, Math.abs(y[2]) > .95 ? [1, 0, 0] : [0, 0, 1])), z = cross(x, y), T = b.T, N = [x[0], x[1], x[2], 0, y[0], y[1], y[2], 0, z[0], z[1], z[2], 0, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, 1];
    b.T = T ? K.mul(T, N) : N; box(b, 0, 0, 0, w, L / 2, d, Object.assign({ g: 1 }, o)); b.T = T;
  }
  /** Empile des petites boîtes de collision le long d'une poutre inclinée. */
  function solid(list, p, q, w) { const n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) / .22)); for (let i = 0; i < n; i++) { const t = (i + .5) / n; list.push([lerp(p[0], q[0], t), lerp(p[1], q[1], t), lerp(p[2], q[2], t), w + Math.abs(q[0] - p[0]) / n / 2, Math.abs(q[1] - p[1]) / n / 2 + w, w + Math.abs(q[2] - p[2]) / n / 2, 0]); } }
  /** Étirement vertical (cordes et chaînes de hauteur 1). */
  const sy = (y) => [1, 0, 0, 0, 0, y, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  /** Chaîne de hauteur 1 : n maillons alternés. */
  function links(b, n) { for (let k = 0; k < n; k++) { const h = .62 / n, o = k % 2; tube(b, Array.from({ length: 13 }, (x, i) => { const a = i / 12 * TAU, u = Math.cos(a) * .02; return [o ? u : 0, (k + .5) / n + Math.sin(a) * h, o ? 0 : u]; }), .0075, 6, [.46, .44, .43]); } }
  const inst = (list) => { const v = new Float32Array(list.length * 8); list.forEach((e, i) => v.set(e, i * 8)); return { v, n: list.length }; };

  // ── Végétation ──
  const UVQ = { pine: [0, .5], leaf: [.5, .5], far: [0, 0], fern: [.5, 0] };
  const card = (b, k, o, x, y, n, c, a) => { const [u, v] = UVQ[k], e = .004, s = .492; face(b, n, [[o[0] - y[0], o[1] - y[1], o[2] - y[2]], [o[0] + x[0] - y[0], o[1] + x[1] - y[1], o[2] + x[2] - y[2]], [o[0] + x[0] + y[0], o[1] + x[1] + y[1], o[2] + x[2] + y[2]], [o[0] + y[0], o[1] + y[1], o[2] + y[2]]], [[u + e, v + e], [u + e + s, v + e], [u + e + s, v + e + s], [u + e, v + e + s]], c, a); };
  /** Sapin de hauteur 1 : tronc + étages de branches croisées. */
  function pine(seed) {
    const r = rng(seed), t = B(), f = B(), bend = (r() - .5) * .03;
    tube(t, Array.from({ length: 7 }, (x, i) => [bend * Math.sin(i / 2), i / 6 * .97 - .03, 0]), (k) => lerp(.021, .003, k), 8, [.75, .68, .62], [3, 6]);
    for (let j = 0, y = .13; y < .985; j++) {
      const k = (y - .13) / .86, L = Math.pow(1 - k, .82) * .235 + .022, n = k > .85 ? 4 : 6, o = r() * TAU;
      for (let i = 0; i < n; i++) {
        const a = o + i / n * TAU + (r() - .5) * .4, l = L * (.82 + r() * .34), dr = lerp(-.42, .5, k) + (r() - .5) * .2, d = [Math.cos(a) * Math.cos(dr), Math.sin(dr), Math.sin(a) * Math.cos(dr)], s = [-Math.sin(a), 0, Math.cos(a)], up = cross(s, d), w = l * .62;
        for (const q of [-.55, .6]) { const h = [0, 1, 2].map((m) => (s[m] * Math.cos(q) + up[m] * Math.sin(q)) * w), N = norm([d[0] * .55 + up[0] * .3, .75, d[2] * .55 + up[2] * .3]), ao = .55 + .3 * k; card(f, 'pine', [bend * Math.sin(y * 3), y, 0], d.map((v) => v * l), h, N, [[ao * .55, ao * .55, ao * .55], [1, 1, 1], [1, 1, 1], [ao * .55, ao * .55, ao * .55]], [0, l * .25, l * .25, 0]); }
      }
      y += .05 - k * .018;
    }
    return { t, f };
  }
  /** Feuillu de hauteur 1 : tronc, charpentières, masses de feuilles. */
  function oak(seed, bush) {
    const r = rng(seed), t = B(), f = B(), bl = [], C = bush ? .3 : .64;
    if (!bush) {
      tube(t, Array.from({ length: 8 }, (x, i) => [Math.sin(i * .8 + seed) * .012, i / 7 * .6 - .02, Math.cos(i * .7) * .01]), (k) => lerp(.034, .014, k) + (k < .1 ? .012 * (1 - k * 10) : 0), 10, [.8, .72, .64], [3, 5]);
      for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + r(), y = .32 + r() * .24, l = .2 + r() * .12, e = [Math.cos(a) * l, y + .12 + r() * .16, Math.sin(a) * l]; tube(t, [0, .33, .66, 1].map((q) => [e[0] * q, lerp(y, e[1], q * q * .4 + q * .6), e[2] * q]), (k) => lerp(.013, .004, k), 6, [.75, .68, .6], [2, 5]); bl.push([e[0], e[1] + .03, e[2], .15 + r() * .05]); }
      bl.push([0, .82, 0, .18], [.06, .7, -.05, .19], [-.08, .66, .07, .18]);
    } else for (let i = 0; i < 5; i++) bl.push([(r() - .5) * .6, .24 + r() * .18, (r() - .5) * .6, .26 + r() * .1]);
    for (const c of bl) for (let i = 0, n = bush ? 15 : 17; i < n; i++) {
      const u = r() * 2 - 1, a = r() * TAU, q = Math.sqrt(1 - u * u), N = [Math.cos(a) * q, u, Math.sin(a) * q], d = c[3] * (.45 + .5 * Math.sqrt(r())), o = [c[0] + N[0] * d, c[1] + N[1] * d, c[2] + N[2] * d], z = r() * TAU, s = c[3] * (bush ? .62 : .72), X = K.axes(norm([N[0] + r() - .5, N[1] + r() - .5, N[2] + r() - .5])), x = [0, 1, 2].map((m) => (X.R[m] * Math.cos(z) + X.U[m] * Math.sin(z)) * s), y = [0, 1, 2].map((m) => (X.U[m] * Math.cos(z) - X.R[m] * Math.sin(z)) * s);
      const g = norm([o[0], (o[1] - C) * 1.1 + .16, o[2]]), ao = clamp(.42 + (o[1] - C) * 1.1 + Math.hypot(o[0], o[2]) * 1.1, .3, 1.05), w = .05; card(f, 'leaf', [o[0] - x[0], o[1] - x[1], o[2] - x[2]], x.map((v) => v * 2), y, norm([g[0] + N[0] * .5, g[1] + N[1] * .5 + .25, g[2] + N[2] * .5]), [ao, ao, ao], w);
    }
    return { t, f };
  }
  /** Bambou : chaume à nœuds et feuillage sur la moitié haute. */
  function bamboo(seed) {
    const r = rng(seed), t = B(), f = B(), bend = .05 + r() * .05, at = (y) => [bend * y * y, y, bend * .4 * y * y];
    tube(t, Array.from({ length: 25 }, (x, i) => at(i / 24)), (k) => lerp(.0085, .002, k) * (Math.round(k * 24) % 2 ? 1.16 : 1), 7, [.5, .72, .24], [1, 1]);
    for (let i = 0; i < 46; i++) { const y = lerp(.42, 1, Math.pow(r(), .8)), o = at(y), a = r() * TAU, l = (1.15 - y) * .16 + .05, d = [Math.cos(a) * l, -.02 - r() * .04, Math.sin(a) * l], s = [-Math.sin(a) * l * .45, .03, Math.cos(a) * l * .45]; card(f, 'fern', o, d, s, norm([d[0], .1, d[2]]), [.8, .95, .5], l * .4); }
    return { t, f };
  }
  /** Cyprès : fuseau dense. */
  function cypress(seed) {
    const r = rng(seed), t = B(), f = B(); tube(t, [[0, -.02, 0], [0, .12, 0]], .014, 7, [.6, .5, .4], [2, 4]);
    for (let i = 0; i < 230; i++) { const y = .05 + .95 * r(), w = .088 * Math.pow(Math.sin(Math.min(1, y * 1.02) * Math.PI * .92 + .12), .7), a = r() * TAU, s = .058 * (1.25 - y * .6), N = [Math.cos(a), 0, Math.sin(a)], o = [N[0] * w * .75, y - s, N[2] * w * .75], k = .55 + .5 * r(); card(f, 'leaf', [o[0] + N[2] * s * .6, o[1], o[2] - N[0] * s * .6], [-N[2] * s * 1.2, 0, N[0] * s * 1.2], [N[0] * .01, s, N[2] * .01], norm([N[0], .35, N[2]]), [k * .55, k * .72, k * .6], .02); }
    return { t, f };
  }
  /** Fougère : couronne de frondes retombantes. */
  function fern(seed, n = 9) {
    const r = rng(seed), f = B(); for (let i = 0; i < n; i++) { const a = i / n * TAU + r() * .5, c = Math.cos(a), s = Math.sin(a), l = .75 + r() * .3; card(f, 'fern', [s * .34, .0, -c * .34], [-s * .68, 0, c * .68], [c * l * .42, .34 + r() * .16, s * l * .42], norm([c * .3, 1, s * .3]), [.9, 1, .75], .14); }
    return { t: B(), f };
  }
  /** Cactus candélabre. */
  function cactus(seed) {
    const r = rng(seed), t = B(), rib = (pts, q) => { const n = pts.length - 1; surf(t, 24, n, (i, j) => { const a = i / 24 * TAU, p = pts[j], e = pts[Math.min(n, j + 1)], o = pts[Math.max(0, j - 1)], F = norm([e[0] - o[0], e[1] - o[1], e[2] - o[2]]), X = norm(cross(F, [0, 0, 1])), Y = cross(X, F), k = j / n, w = q * (i % 2 ? 1 : .8) * (k > .93 ? Math.sqrt(Math.max(0, 1 - Math.pow((k - .93) / .07, 2))) : 1); return [0, 1, 2].map((m) => p[m] + (X[m] * Math.cos(a) + Y[m] * Math.sin(a)) * w); }, { wrap: true, sg: -1, c: (i) => i % 2 ? [.42, .62, .24] : [.2, .34, .13], uv: (i, j) => [i / 4, j / 3] }); };
    rib(Array.from({ length: 16 }, (x, i) => [0, i / 15 * 1.02 - .02, 0]), .062);
    for (const s of [-1, 1]) { const y = .34 + r() * .16, h = .28 + r() * .2, a = r() * .8 * s; rib(Array.from({ length: 15 }, (x, i) => { const k = i / 14, q = Math.min(1, k * 3), d = .19 * Math.sin(q * 1.5708); return [s * d * Math.cos(a), y + .07 * (1 - Math.cos(q * 1.5708)) + Math.max(0, k - .333) * 1.5 * h, d * Math.sin(a)]; }), .042); }
    return { t, f: B() };
  }
  /** Arbre mort, calciné. */
  function dead(seed) {
    const r = rng(seed), t = B(), go = (o, d, l, w, k) => { const e = [0, 1, 2].map((m) => o[m] + d[m] * l), q = [0, 1, 2].map((m) => (o[m] + e[m]) / 2 + (r() - .5) * l * .18); tube(t, [o, q, e], (u) => lerp(w, w * .55, u), k > 1 ? 5 : 8, [.3, .26, .25], [2, 4]); if (k < 3) for (let i = 0; i < 3; i++) go(i ? e : q, norm([d[0] + (r() - .5) * 1.7, d[1] * .8 + r() * .5, d[2] + (r() - .5) * 1.7]), l * (.55 + r() * .2), w * .55, k + 1); };
    go([0, -.03, 0], [.05, 1, 0], .42, .04, 0); return { t, f: B() };
  }
  /** Touffe d'herbe : brins courbes à deux segments, normales vers le ciel pour se fondre dans le sol. */
  function tuft(seed, n, c0, c1, k1 = 1) {
    const r = rng(seed), b = B();
    for (let i = 0; i < n; i++) {
      const a = r() * TAU, d = r() * .55, x = Math.cos(a) * d, z = Math.sin(a) * d, h = .55 + r() * .5, l = .22 + r() * .4, q = r() * TAU, w = (.05 + r() * .03) * k1, s = [Math.cos(q) * w, 0, Math.sin(q) * w], L = [-Math.sin(q) * l, 0, Math.cos(q) * l], N = norm([L[0] * .5, 1, L[2] * .5]), m = r() * .35 + .75, k = room3(b);
      const cm = (t) => c0.map((v, j) => lerp(v, c1[j], t) * m), p = (t, e) => [x + L[0] * t * t + s[0] * e, h * t * (1 - .12 * t), z + L[2] * t * t + s[2] * e];
      vert(b, p(0, -1), N, [0, 0], cm(0), 0); vert(b, p(0, 1), N, [1, 0], cm(0), 0); vert(b, p(.55, .75), N, [1, .5], cm(.6), .3 * h); vert(b, p(.55, -.75), N, [0, .5], cm(.6), .3 * h); vert(b, p(1, 0), N, [.5, 1], cm(1), h); b.i.push(k, k + 1, k + 2, k, k + 2, k + 3, k + 3, k + 2, k + 4);
    }
    return b;
  }
  const room3 = (b) => b.n;

  // ── Flèche : pointe à l'origine, vers -z. k = épaisseur (les flèches lointaines sont grossies pour rester lisibles) ──
  const LEN = .8;
  function arrow(k, len = LEN) {
    const b = B(), f = B(), m = B(), Z = rx(Math.PI / 2), r = .0034 * k;
    m.T = Z; lathe(m, [[0, 0], [r * .55, .012], [r * 1.12, .03], [r * 1.16, .05], [r * .98, .054]], 10, [.75, .76, .8], [1, 8]); m.T = null;
    b.T = Z; lathe(b, [[r, .05], [r, len - .2]], 10, [.34, .22, .13], [1, 3]); lathe(b, [[r * 1.06, len - .2], [r * 1.06, len - .012]], 10, [.75, .66, .5], [1, 3]); lathe(b, [[r * 1.1, len - .205], [r * 1.14, len - .2], [r * 1.1, len - .195]], 10, BRASS, [1, 1]); lathe(b, [[r, len - .012], [r * 1.25, len - .004], [r * 1.1, len + .006], [0, len + .007]], 10, [.85, .8, .7], [1, 1]); b.T = null;
    for (let q = 0; q < 3; q++) {   // empennage en plumes, bord arrière relevé
      const a = q / 3 * TAU + Math.PI / 2, c = Math.cos(a), s = Math.sin(a), N = [-s, c, 0], H = .0165 * (k > 1 ? k * 1.05 : 1), L = .095 * (k > 1 ? 1.7 : 1), z1 = len - .03, g = [0, .12, .3, .5, .72, .9, 1];
      const top = (t) => H * Math.sin(Math.min(1, t * 1.06) * 1.75) * (t > .95 ? .82 : 1), col = q ? [1, 1, 1] : [1.6, 1.5, 1.3];
      for (let i = 0; i < 6; i++) { const u = g[i], v = g[i + 1], p = (t, e) => { const d = r + (e ? top(t) : 0); return [c * d + (e ? s * .002 * k : 0), s * d, z1 - L * (1 - t)]; }; face(f, N, [p(u, 0), p(v, 0), p(v, 1), p(u, 1)], [[u, 0], [v, 0], [v, 1], [u, 1]], [col.map((x) => x * .7), col.map((x) => x * .7), col, col]); }
    }
    return [{ mesh: b, tex: 'wood', rough: .45, nrm: .4 }, { mesh: f, tex: 'cloth', rough: .9, nrm: .5, dye: true }, { mesh: m, tex: 'metal', rough: .3, metal: 1 }];
  }

  // ── Arc recourbé : poignée lamellée sculptée, branches souples recalculées selon la tension, corde, viseur ──
  const RISER = [[-.285, 0, .037, .0205, .0065], [-.25, 0, .035, .021, .011], [-.2, 0, .027, .0205, .0175], [-.145, 0, .015, .0185, .0235], [-.1, 0, .005, .0165, .0245], [-.06, 0, 0, .0158, .0205], [-.01, 0, -.002, .0152, .0188], [.022, 0, -.009, .0168, .0235], [.04, .001, -.012, .0188, .0268], [.052, .0125, -.012, .0102, .0262], [.1, .013, -.0105, .0096, .024], [.16, .0128, -.004, .01, .0242], [.182, .002, 0, .0182, .0242], [.215, 0, .012, .0202, .0215], [.262, 0, .028, .021, .0135], [.325, 0, .037, .0205, .0065]];
  const YA = .06, XA = -.001, LIMB = .5, SIGHT = [-.2457, .1525, -.128], BAR = -.0855;   // passage de la flèche dans la fenêtre ; longueur d'une branche
  const key = (y, k) => { let i = 0; while (i < RISER.length - 2 && RISER[i + 1][0] < y) i++; const a = RISER[i], b = RISER[i + 1], t = sm(0, 1, (y - a[0]) / (b[0] - a[0])); return lerp(a[k], b[k], t); };
  function bowBody() {
    const w = B(), g = B(), m = B(), st = B(), E = 2.7, ny = 110, y0 = RISER[0][0], y1 = RISER[RISER.length - 1][0];
    const sec = (y, t, k = 1) => { const c = Math.cos(t), s = Math.sin(t); return [key(y, 1) + Math.sign(c) * Math.pow(Math.abs(c), 2 / E) * key(y, 3) * k, y, key(y, 2) + Math.sign(s) * Math.pow(Math.abs(s), 2 / E) * key(y, 4) * k]; };
    surf(w, 44, ny, (i, j) => sec(lerp(y0, y1, j / ny), i / 44 * TAU), { wrap: true, sg: -1, uv: (i, j) => [i / 44 * .28, j / ny * .5], c: (i, j, p) => { const d = p[2] - key(p[1], 2) - Math.sin(p[1] * 9 + .6) * .006, x = Math.abs(d); return x < .0021 ? [.55, .38, .2] : x < .0034 ? [.05, .02, .012] : [.16, .062, .03]; } });
    for (const [a, b] of [[y0, 1], [y1, 1]]) surf(w, 20, 1, (i, j) => j ? sec(a, i / 20 * TAU) : [0, a, key(a, 2)], { wrap: true, sg: a > 0 ? 1 : -1, c: [.12, .05, .025] });
    surf(g, 28, 26, (i, j) => sec(lerp(-.083, .018, j / 26), i / 28 * TAU, 1.07), { wrap: true, sg: -1, uv: (i, j) => [i / 28 * 1.2 + j * .02, j / 26 * 1.3], c: (i, j) => (j < 2 || j > 24 ? [.04, .02, .012] : [.095, .045, .024]) });   // gaine de cuir
    const ringAt = (y, k = 1.05) => surf(m, 30, 4, (i, j) => sec(y + (j - 2) * .0014, i / 30 * TAU, k + (j === 0 || j === 4 ? -.05 : 0)), { wrap: true, sg: -1, c: BRASS, uv: (i, j) => [i / 6, j / 4] });
    ringAt(-.086, 1.1); ringAt(.0205, 1.1); ringAt(.2); ringAt(-.175);
    for (const y of [.285, -.25]) { m.T = chain(tr(0, y, key(y, 2) - key(y, 4) - .001), rx(-Math.PI / 2)); lathe(m, [[.0072, -.002], [.0078, .002], [.006, .0045], [.0024, .0045], [.0024, .002], [0, .002]], 14, BRASS); m.T = null; }
    tube(m, [[.003, YA - .0055, -.016], [-.004, YA - .0055, -.016], [-.0075, YA - .002, -.016]], .0011, 6, [.7, .7, .74]);   // repose-flèche
    box(m, .0245, .125, -.012, .0022, .03, .009, { c: BRASS, e: .001 }); box(m, .0265, .125, -.07, .0016, .0042, .062, { c: [.3, .3, .32], e: .001 }); box(m, -.0285, .125, -.128, .057, .0034, .0016, { c: [.3, .3, .32], e: .0008 });   // platine, rallonge et potence du viseur
    box(m, -.0855, .128, -.128, .0032, .083, .0016, { c: [.34, .34, .36], e: .0008 });   // réglette graduée
    for (let i = 0; i < 15; i++) box(st, -.0855 - (i % 5 ? .0012 : 0), .0525 + i * .0108, -.1262, i % 5 ? .0016 : .0028, .0004, .0002, { c: [2, 1.9, 1.6], e: 0 });
    return [{ mesh: w, tex: 'wood', rough: .34, nrm: .3 }, { mesh: g, tex: 'cloth', rough: .62, nrm: 1.1 }, { mesh: m, tex: 'metal', rough: .3, metal: 1, nrm: .5 }, { mesh: st, tex: 'cloth', rough: .9, nrm: 0 }];
  }
  /** Virgule du viseur : origine au centre du point. side = longueur de la tige jusqu'à la réglette. */
  function pin(side, big) {
    const c = B(), m = B(), k = big ? 1 : .62, col = big ? [.1, .95, .16] : [1, .5, .06];
    tube(c, [0, .12, .3, .5, .75, 1].map((t) => [-.016 * k * t * t - .0005, .004 * k - .027 * k * t, 0]), (t) => Math.max(.0005, k * .0066 * Math.pow(1 - t, .7)), 8, col);
    c.T = chain(tr(0, .0005, 0), sc(.0072 * k)); const ball = (b, q) => surf(b, 14, 8, (i, j) => { const a = i / 14 * TAU, e = (j / 8 - .5) * Math.PI; return [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)]; }, { wrap: true, sg: -1, c: q }); ball(c, col); c.T = null; m.T = chain(tr(-.0004, -.0012 * k, -.011 * k), sc(.0092 * k)); ball(m, [.02, .022, .02]); m.T = null;
    tube(m, [[side, .0008, 0], [side * .5, .0008, 0], [.006 * k, .0006, 0]], .0008, 6, [.3, .3, .32]); if (big) box(m, side, .0008, .0006, .0052, .0062, .0034, { c: BRASS, e: .0012 });
    return [{ mesh: c, tex: 'metal', rough: 1, nrm: 0, tint: [1.5, 1.5, 1.5] }, { mesh: m, tex: 'metal', rough: .35, metal: 1, nrm: .3 }];
  }
  /** Ligne moyenne d'une branche pour la tension d : points (y, z) et angles. */
  function limbLine(d, up) {
    const N = 26, L = LIMB / N, o = [up ? .318 : .278, .037], pt = [[o[0], o[1], .32]]; let y = o[0], z = o[1];
    for (let i = 0; i < N; i++) { const s = (i + .5) / N, a = .32 + .24 * s - 1.12 * sm(.6, 1, s) + d * (.1 + .66 * s * (1 - .42 * s)); y += Math.cos(a) * L; z += Math.sin(a) * L; pt.push([y, z, a]); }
    return pt;
  }
  const SEC = [[-1, -.55], [-.86, -1], [0, -1], [.86, -1], [1, -.55], [1, .55], [.86, 1], [0, 1], [-.86, 1], [-1, .55]];
  function limbs(b, d) {
    for (const up of [1, 0]) {
      const l = limbLine(d, up), n = l.length - 1, q = up ? 1 : -1;
      surf(b, 10, n, (i, j) => { const s = j / n, [y, z, a] = l[j], w = lerp(.0205, .0078, Math.pow(s, 1.15)) * (s > .985 ? .6 : 1), t = lerp(.0062, .0026, s) + (s > .86 ? .0016 * sm(.86, .93, s) : 0), e = SEC[i % 10]; return [e[0] * w, (y - Math.sin(a) * e[1] * t) * q, z + Math.cos(a) * e[1] * t]; },
        { wrap: true, sg: -q, uv: (i, j) => [i / 10 * .3 + up * .4, j / n * .55], c: (i, j) => { const s = j / n; return s > .955 ? [.6, .52, .38] : s > .945 || s < .02 ? [.5, .32, .1] : i % 5 === 4 || i % 5 === 0 ? [.55, .4, .22] : i > 5 ? [.15, .06, .03] : [.11, .042, .022]; } });
    }
  }
  /** Extrémités de la corde (gorges des branches). */
  const tips = (d) => [1, 0].map((up) => { const l = limbLine(d, up), p = l[l.length - 2]; return [0, p[0] * (up ? 1 : -1), p[1] + .004]; });
  function string(b, d, nock, tw) {
    const [t, u] = tips(d), N = 24, seg = (p, q, s) => tube(b, Array.from({ length: N + 1 }, (x, i) => { const k = i / N, v = tw * Math.sin(k * Math.PI * (nock ? 1 : 1)); return [lerp(p[0], q[0], k) + v * s, lerp(p[1], q[1], k), lerp(p[2], q[2], k) + v * .4]; }), (k) => ((nock ? k > .86 : k > .42 && k < .58) || k < .05 ? .0016 : .001) * (nock ? 1 - .72 * d * k : 1), 6, [.4, .34, .25], [1, 30]);
    if (nock) { seg(t, nock, 1); seg(u, nock, 1); } else seg(t, u, 1);
  }
  const restZ = (() => { const [t, u] = tips(0); return lerp(u[2], t[2], (YA - u[1]) / (t[1] - u[1])); })();

  // ── Cible : face imprimée, paille enroulée, support propre à la map ──
  function target(env) {
    const f = B(), c = B(), w = B(), m = B(), parts = [], R = P.BOSS;
    surf(f, 64, 1, (i, j) => { const a = i / 64 * TAU; return j ? [Math.cos(a) * .765, Math.sin(a) * .765, .003] : [0, 0, .003]; }, { wrap: true, n: () => [0, 0, 1], c: [.8, .8, .8], uv: (i, j) => j ? [.5 + .4985 * Math.cos(i / 64 * TAU), .5 + .4985 * Math.sin(i / 64 * TAU)] : [.5, .5] });
    const prof = [[.7, .001], [R - .045, 0]]; for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI / 2; prof.push([R - .045 + Math.sin(a) * .045, -.045 + Math.cos(a) * .045]); } for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI / 2; prof.push([R - .045 + Math.cos(a) * .045, -P.THICK + .045 - Math.sin(a) * .045]); } prof.push([.3, -P.THICK], [0, -P.THICK]);
    let l = 0; const ls = prof.map((p, j) => (j ? l += Math.hypot(p[0] - prof[j - 1][0], p[1] - prof[j - 1][1]) : 0));
    surf(c, 72, prof.length - 1, (i, j) => { const a = i / 72 * TAU; return [Math.cos(a) * prof[j][0], Math.sin(a) * prof[j][0], prof[j][1]]; }, { wrap: true, sg: -1, uv: (i, j) => [i / 72 * 3, ls[j] * 2.6], c: [.8, .76, .66] });
    for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2; m.T = chain(tr(Math.cos(a) * .735, Math.sin(a) * .735, .003), rx(Math.PI / 2)); lathe(m, [[.011, 0], [.011, .003], [.006, .006], [0, .0065]], 10, [.7, .7, .72]); m.T = null; }
    const G = -({ castle: 1.02, canyon: 1.02, snow: 1.1, lake: 1.25 }[env] || 1.4), col = env === 'snow' ? [.5, .42, .36] : WOOD, z = -P.THICK - .05;   // niveau où reposent les pieds, sous le centre
    const leg = (p, q) => { beam(w, p, q, .042, .034, { c: col }); solid(parts, p, q, .04); }, rope = B();
    if (env === 'garden') {   // traverses à manchons, guidées par les montants du torii
      for (const y of [-.5, .5]) { box(w, 0, y, z - .07, 1.32, .05, .04, { c: col, g: 0 }); parts.push([0, y, z - .07, 1.32, .05, .04, 0]); for (const x of [-1.38, 1.38]) { box(w, x, y, z + .13, .2, .09, .03, { c: DARK }); box(w, x, y, z - .27, .2, .09, .03, { c: DARK }); for (const k of [-1, 1]) box(m, x + k * .18, y, z - .07, .02, .09, .2, { c: IRON }); parts.push([x, y, z - .07, .2, .09, .24, 0]); } }
      for (const x of [-.34, .34]) { box(w, x, .74, z, .05, .12, .06, { c: col }); }
    } else if (env === 'forest') {   // deux montants accrochés aux poulies du câble
      for (const x of [-.48, .48]) { leg([x, -.6, z], [x, 1.97, z]); box(m, x, 1.95, z, .06, .05, .05, { c: IRON }); }
    } else if (env === 'farm') {   // deux cordes nouées à l'anneau du portique
      for (const x of [-.46, .46]) { const p = [x, .72, -.13], q = [0, 2.6, -.13]; tube(rope, [p, q], .015, 8, [.9, .74, .48], [1, 12]); solid(parts, p, q, .012); m.T = tr(x, .74, -.13); lathe(m, [[.026, -.05], [.034, 0], [.026, .05]], 10, IRON); m.T = null; }
    } else if (env === 'volcano') { box(m, 0, .83, -.13, .5, .035, .07, { c: IRON }); parts.push([0, .83, -.13, .5, .035, .07, 0]); for (const x of [-.4, .4]) box(m, x, .72, z, .05, .16, .04, { c: IRON }); }
    else { leg([-.3, .98, z - .02], [-.78, G, z + .1]); leg([.3, .98, z - .02], [.78, G, z + .1]); leg([0, 1.02, z - .08], [0, G, z - .85]); }
    beam(w, [-.62, -.865, -.1], [.62, -.865, -.1], .05, .12, { c: col }); parts.push([0, -.865, -.1, .62, .05, .12, 0]); beam(w, [-.42, .72, z], [.42, .72, z], .04, .03, { c: col }); beam(w, [-.56, -.45, z], [.56, -.45, z], .04, .03, { c: col });
    for (const x of [-.42, .42]) { box(w, x, -.8, -.1, .03, .05, .13, { c: col }); m.T = chain(tr(x, -.865, .022), rx(Math.PI / 2)); lathe(m, [[.014, 0], [.014, .004], [0, .009]], 10, IRON); m.T = null; }
    const wheels = [];
    if (env === 'forest') for (const x of [-.48, .48]) wheels.push([x, 2.04, z]);
    if (env === 'castle' || env === 'canyon') {   // chariot sur rails transversaux
      box(w, 0, G - .05, z - .3, 1.02, .04, .62, { c: col, g: 0 }); parts.push([0, G - .05, z - .3, 1.02, .05, .62, 0]); for (const x of [-.98, .98]) box(w, x, G - .09, z - .3, .05, .07, .64, { c: DARK });
      for (const x of [-.7, .7]) for (const q of [.28, -.88]) wheels.push([x, G - .16, z + q]);
    } else if (env === 'snow') {   // traîneau sur rails dans l'axe du tir
      box(w, 0, G - .03, z - .32, .86, .035, .6, { c: col, g: 2 }); parts.push([0, G - .03, z - .32, .86, .05, .6, 0]);
      for (const x of [-.6, .6]) { beam(w, [x, G - .17, z + .42], [x, G - .17, z - 1.06], .035, .05, { c: DARK }); for (const q of [-.8, .16]) box(w, x, G - .09, z + q, .03, .06, .04, { c: DARK }); tube(m, Array.from({ length: 9 }, (o, i) => { const a = i / 8 * 1.7; return [x, G - .2 + (1 - Math.cos(a)) * .17, z + .42 + Math.sin(a) * .17]; }), .014, 8, IRON); }
    }
    if (env === 'canyon') parts.push([0, -1.2, .05, 3.4, .06, .07, 0], [0, -1.2, -1.12, 3.4, .06, .07, 0]);
    if (env === 'lake') {   // radeau de rondins
      for (let i = 0; i < 7; i++) { w.T = chain(tr((i - 3) * .36, G - .24, z - .3), rx(Math.PI / 2)); lathe(w, [[0, -1.2], [.15, -1.2], [.165, -1.14], [.165, 1.14], [.15, 1.2], [0, 1.2]], 14, i % 2 ? [.62, .5, .38] : [.72, .58, .44], [2, .6]); w.T = null; }
      for (let i = 0; i < 9; i++) box(w, 0, G - .035, z - 1.32 + i * .255, 1.22, .03, .115, { c: i % 2 ? col : GREY, g: 0 }); parts.push([0, G - .15, z - .3, 1.24, .2, 1.2, 0]);
      for (const x of [-1.06, 1.06]) for (const q of [-.95, .85]) tube(rope, Array.from({ length: 13 }, (o, i) => [x + Math.cos(i / 12 * TAU) * .2, G - .2 + Math.sin(i / 12 * TAU) * .19, z - .3 + q]), .018, 6, [.9, .74, .48], [1, 12]);
      for (const x of [-1.02, 1.02]) { box(w, x, G + .22, z - 1.3, .035, .25, .035, { c: DARK }); } tube(rope, [0, .25, .5, .75, 1].map((t) => [lerp(-1.02, 1.02, t), G + .42 - Math.sin(t * Math.PI) * .12, z - 1.3]), .012, 6, [.9, .74, .48], [1, 12]);
    }
    return { parts, wheels, list: [{ mesh: rope, tex: 'cloth', rough: .9, nrm: .9 }, { mesh: f, tex: 'face', rough: .82, nrm: 0, snow: 0 }, { mesh: c, tex: 'coil', rough: .9, nrm: 1.1 }, { mesh: w, tex: 'wood', rough: .75, nrm: .9 }, { mesh: m, tex: 'metal', rough: .45, metal: 1 }] };
  }
  function wheel() { const w = B(), m = B(); w.T = m.T = rx(Math.PI / 2); lathe(w, [[0, -.025], [.1, -.025], [.1, .025], [0, .025]], 20, WOOD, [3, 1]); lathe(m, [[.098, -.028], [.112, -.028], [.112, .028], [.098, .028]], 22, IRON, [6, 4]); lathe(m, [[.022, .02], [.022, .045], [0, .048]], 10, IRON); w.T = m.T = null; for (let i = 0; i < 4; i++) { w.T = rz(i * Math.PI / 4); box(w, 0, 0, .028, .012, .09, .006, { c: DARK, e: .003 }); } return [{ mesh: w, tex: 'wood', nrm: .8 }, { mesh: m, tex: 'metal', rough: .5, metal: 1 }]; }

  // ── Décors ──
  const polar = (b, r0, r1, nr, na, h, col, a, uv, az = 1.75) => surf(b, na, nr, (i, j) => { const r = r0 * Math.pow(r1 / r0, j / nr), t = (i / na * 2 - 1) * az, x = Math.sin(t) * r, z = -Math.cos(t) * r; return [x, h(x, z), z]; }, { uv: (i, j, p) => [p[0] * uv, p[2] * uv], c: (i, j, p, n) => col(p, n), a: a ? (i, j, p) => a(p[0], p[2]) : 0 });
  /** Barrière : poteaux et lisses, avec collisions. */
  function fence(w, W, pts, h, o = {}) {
    const c = o.c || GREY, r = rng(o.s || 1);
    for (let k = 0; k < pts.length - 1; k++) {
      const [x0, z0] = pts[k], [x1, z1] = pts[k + 1], L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / 2.3), ya = Math.atan2(x1 - x0, z1 - z0);
      for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n), z = lerp(z0, z1, i / n), y = W.ground(x, z), q = h + (r() - .5) * .08; w.T = chain(tr(x, y, z), ry(ya + (r() - .5) * .12), rx((r() - .5) * .05)); box(w, 0, q / 2 - .1, 0, .055, q / 2 + .1, .055, { c, e: .014 }); w.T = null; W.cyls.push([x, z, .06, y - .2, y + q]); }
      for (let i = 0; i < n; i++) for (const f of [.38, .8]) { const a = i / n, b = (i + 1) / n, xa = lerp(x0, x1, a), za = lerp(z0, z1, a), xb = lerp(x0, x1, b), zb = lerp(z0, z1, b), p = [xa, W.ground(xa, za) + h * f + (r() - .5) * .05, za], q = [xb, W.ground(xb, zb) + h * f + (r() - .5) * .05, zb]; beam(w, p, q, .026, .06, { c }); W.boxes.push([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, .028, .065, L / n / 2, ya]); }
    }
  }
  /** Botte de paille ficelée. */
  function bale(s, W, x, y, z, a, hx = .55, hy = .28, hz = .3) { const b = s('straw'), c = s('cloth'); b.T = c.T = chain(tr(x, y, z), ry(a)); box(b, 0, 0, 0, hx, hy, hz, { e: .05, s: [1.3, 1.1], c: [1, .95, .84] }); for (const k of [-.5, .5]) for (const q of [[0, hy + .004, 0, .008, .004, hz - .03], [0, 0, hz + .004, .008, hy - .03, .004]]) box(c, k * hx + q[0], q[1], q[2], q[3], q[4], q[5], { e: 0, c: [.42, .28, .14] }); b.T = c.T = null; W.boxes.push([x, y, z, hx, hy, hz, a]); }
  function barrel(s, W, x, z, h = .95, r = .34) { const b = s('wood'), m = s('metal'), y = W.ground(x, z), pr = [0, .15, .35, .5, .65, .85, 1].map((t) => [r * (.8 + .2 * Math.sin(t * Math.PI)), t * h]); b.T = m.T = tr(x, y, z); lathe(b, [...pr, [r * .74, h], [r * .72, h - .04], [0, h - .04]], 22, WOOD, [6, 1]); for (const t of [.1, .3, .7, .9]) { const q = r * (.8 + .2 * Math.sin(t * Math.PI)) + .006; lathe(m, [[q, t * h - .025], [q + .003, t * h], [q, t * h + .025]], 22, IRON, [4, 3]); } b.T = m.T = null; W.cyls.push([x, z, r, y, y + h]); }
  function crate(s, W, x, y, z, a, h) { const b = s('wood'); b.T = chain(tr(x, y + h, z), ry(a)); box(b, 0, 0, 0, h * .95, h * .95, h * .95, { c: WOOD, e: .005, s: [1.2, .8] }); for (const i of [-1, 1]) for (const j of [-1, 1]) { box(b, i * h * .9, j * h * .9, 0, h * .1, h * .1, h, { c: DARK }); box(b, i * h * .9, 0, j * h * .9, h * .1, h, h * .1, { c: DARK }); box(b, 0, i * h * .9, j * h * .9, h, h * .1, h * .1, { c: DARK }); } b.T = null; W.boxes.push([x, y + h, z, h, h, h, a]); }
  /** Panneau de distance. */
  function sign(s, W, x, z, k, a) { const b = s('wood'), g = s('sign'), y = W.ground(x, z); b.T = g.T = chain(tr(x, y, z), ry(a)); box(b, 0, .42, -.03, .035, .5, .03, { c: GREY }); box(b, 0, .82, 0, .3, .16, .014, { c: WOOD, g: 0 }); const u = (k % 2) * .5, v = k < 2 ? .5 : 0; face(g, [0, 0, 1], [[-.28, .68, .0155], [.28, .68, .0155], [.28, .96, .0155], [-.28, .96, .0155]], [[u + .02, v + .03], [u + .48, v + .03], [u + .48, v + .47], [u + .02, v + .47]], [1, 1, 1]); b.T = g.T = null; W.boxes.push([x, y + .82, z, .3, .16, .03, a]); }
  /** Chalet : soubassement de pierre, murs en bois, toit débordant, porte, fenêtres (lumière allumée si glow). */
  function hut(s, W, x, z, a, o = {}) {
    const y = W.ground(x, z) - .1, w = s('planks'), st = s('stone'), rf = s('roof'), b = s('wood'), T = chain(tr(x, y, z), ry(a)), hx = o.hx || 2.6, hz = o.hz || 2, H = 2.35, top = 1.35, g = s('glow');
    for (const q of [w, st, rf, b, g]) q.T = T;
    box(st, 0, .25, 0, hx + .08, .35, hz + .08, { e: .03, s: [.55, .55], g: 1 }); box(w, 0, .6 + H / 2 - .3, 0, hx, H / 2, hz, { e: 0, s: [.5, .5], g: 1, c: [.72, .56, .42] });
    const yt = .6 + H - .3;
    for (const q of [-1, 1]) { face(w, [q, 0, 0], [[q * hx, yt, -hz], [q * hx, yt, hz], [q * hx, yt + top, 0], [q * hx, yt + top, 0]], [[0, 0], [2, 0], [1, 1], [1, 1]], [.72, .56, .42]); for (const k of [-1, 1]) { box(b, q * hx, .3 + H / 2 + .02, k * hz, .09, H / 2, .09, { c: DARK }); } }
    for (const q of [-1, 1]) { const L = Math.hypot(hz + .5, top * (hz + .5) / hz), an = Math.atan2(top, hz); rf.T = chain(T, tr(0, yt + top + .06, 0), rx(q * an), tr(0, 0, q * L / 2)); box(rf, 0, 0, 0, hx + .55, .05, L / 2, { e: .012, s: [.55, .55], g: 2, c: o.roof || [.62, .42, .32] }); }
    box(b, 0, yt + top + .05, 0, hx + .6, .06, .06, { c: DARK, g: 0 }); box(st, hx * .45, yt + top * .9, -hz * .35, .28, .75, .28, { e: .02, s: [.6, .6] });
    box(b, -hx * .42, 1.25, hz + .02, .46, .95, .04, { c: [.4, .26, .17] }); box(b, -hx * .42, 2.24, hz + .05, .58, .06, .06, { c: DARK, g: 0 });
    for (const [px, pz, r] of [[hx * .42, hz + .03, 0], [hx + .03, 0, Math.PI / 2]]) { b.T = g.T = chain(T, tr(px, 1.55, pz), ry(r)); box(b, 0, 0, 0, .52, .42, .03, { c: DARK }); for (const i of [-1, 1]) for (const j of [-1, 1]) box(g, i * .22, j * .17, .022, .185, .14, .012, { e: 0, c: o.glow ? [5, 2.9, 1] : [.1, .14, .17] }); for (const i of [-1, 1]) box(b, i * .74, 0, .02, .2, .46, .02, { c: o.shut || [.2, .34, .2] }); }
    for (const q of [w, st, rf, b, g]) q.T = null;
    W.boxes.push([x, y + 1.5, z, hx, 1.6, hz, a]);
  }
  const rockMesh = (b, x, y, z, s, seed) => { const T = b.T; b.T = chain(tr(x, y, z), ry(seed * 1.7), sc(s)); surf(b, 16, 10, (i, j) => { const a = i / 16 * TAU, e = (j / 10 - .5) * Math.PI, d = [Math.cos(a) * Math.cos(e), Math.sin(e) * .7, Math.sin(a) * Math.cos(e)], r = .72 + .5 * fb(d[0] * 1.6 + seed * 3.1 + 20, d[1] * 1.6 + d[2] * 1.3 + 20, 3); return d.map((v) => v * r); }, { wrap: true, sg: -1, uv: (i, j) => [i / 16 * 1.4, j / 10 * .8], c: [.92, .9, .86] }); b.T = T; };
  /** Fanion au bout d'un mât : le tissu est recalculé avec le vent (clothFlag). */
  function pole(s, W, x, z, h) { const b = s('wood'), m = s('metal'), y = W.ground(x, z); b.T = m.T = tr(x, y, z); lathe(b, [[.04, -.1], [.036, h * .5], [.024, h]], 10, [.8, .72, .6], [1, .6]); lathe(m, [[.03, h], [.045, h + .04], [.03, h + .08], [0, h + .13]], 10, BRASS); b.T = m.T = null; W.cyls.push([x, z, .04, y, y + h]); W.flags.push([x, y + h - .12, z]); }
  function clothFlag(b, f, t, wd, k) {
    const sp = Math.hypot(wd[0], wd[1]), a = sp > .05 ? Math.atan2(wd[0], wd[1]) : .6, lift = clamp(sp / 2.4, .06, 1), L = 1.05, H = .5, [u0, u1] = k ? [.5, 1] : [0, .5];
    surf(b, 14, 5, (i, j) => { const q = i / 14, v = j / 5, w = Math.sin(q * 7 - t * (3 + sp * 2.2) + k) * .075 * q * (.5 + lift) + Math.sin(q * 12 - t * 5.3) * .02 * q, dr = (1 - lift) * 1.15, r = L * q; return [f[0] + Math.sin(a) * r * Math.cos(dr) + Math.cos(a) * w, f[1] - v * H * (1 - q * .62) - H * .31 * q - r * Math.sin(dr), f[2] + Math.cos(a) * r * Math.cos(dr) - Math.sin(a) * w]; }, { sg: -1, uv: (i, j) => [lerp(u0 + .03, u1 - .03, j / 5), lerp(.95, .1, i / 14)], a: 0 });
  }

  const far = (list, r, n, rmin, rmax, W, s0, s1, az, tint) => { for (let i = 0; i < n; i++) { const a = (r() * 2 - 1) * az, d = lerp(rmin, rmax, Math.sqrt(r())), x = Math.sin(a) * d, z = -Math.cos(a) * d; list.push([x, W.ground(x, z) - .3, z, lerp(s0, s1, r()), r() * TAU, ...tint(r)]); } };
  const farTree = () => { const b = B(); for (const a of [0, 1.05, 2.1]) { const c = Math.cos(a) * .3, s = Math.sin(a) * .3; card(b, 'far', [-c, .5, -s], [c * 2, 0, s * 2], [0, .5, 0], [0, .9, .3], [1, 1, 1]); } return b; };

  const E = {
    // Map 1 : stand de tir en plein air, été, montagnes
    range() {
      const s = S(), W = world((x, z) => { const d = Math.hypot(x, z), q = Math.abs(x); return sm(6.5, 18, q) * (fb(x * .09 + 40, z * .09 + 40, 3) - .36) * 1.5 + sm(30, 62, -z) * .9 + sm(46, 150, d) * (fb(x * .016 + 9, z * .016 + 3) * 22 - 4) + sm(120, 520, d) * ridge(x * .0042 + 3.3, z * .0042 + 8.1) * 210 + 175 * Math.exp(-((x + 70) * (x + 70) + (z + 470) * (z + 470)) / 15000) * (.55 + ridge(x * .012, z * .012)); });
      const r = rng(21), w = s('wood');
      fence(w, W, [[-6.4, 2], [-6.4, -27]], 1.05, { s: 3 }); fence(w, W, [[6.4, 2], [6.4, -27]], 1.05, { s: 4 });
      for (let j = 0; j < 3; j++) for (let i = 0; i < 5 - (j === 2 ? 2 : j); i++) bale(s, W, (i - (4 - (j === 2 ? 2 : j)) / 2) * 1.14 + (r() - .5) * .05, .28 + j * .56, -22.4 + (r() - .5) * .08, (r() - .5) * .07);
      bale(s, W, -4.6, .28, -20.6, .7); bale(s, W, -4.1, .28, -21.6, -.2); bale(s, W, -4.4, .84, -21, .35);
      for (const [k, z] of [[0, -6], [1, -12], [2, -18]]) { sign(s, W, -4.9, z, k, .22); box(s('lime'), 0, -.004, z - .02, 4.4, .006, .035, { e: 0, c: [1.25, 1.22, 1.14], s: [1, 1] }); }
      hut(s, W, 13.5, -28, -.62); pole(s, W, -3.7, -19.4, 4.3); pole(s, W, 3.7, -19.4, 4.3);
      // Banc, râtelier et flèches de réserve
      w.T = chain(tr(4.7, 0, -9.2), ry(-1.25)); box(w, 0, .45, 0, .95, .03, .2, { c: WOOD, g: 0 }); for (const x of [-.75, .75]) { box(w, x, .22, 0, .04, .22, .17, { c: WOOD }); } box(w, 0, .2, 0, .72, .04, .025, { c: WOOD, g: 0 }); w.T = null; W.boxes.push([4.7, .45, -9.2, .95, .04, .2, -1.25]);
      w.T = tr(-3.5, 0, -7.2); for (const x of [-.42, .42]) { beam(w, [x, 0, .2], [x, 1.02, 0], .025, .025, { c: WOOD }); beam(w, [x, 0, -.2], [x, 1.02, 0], .025, .025, { c: WOOD }); } box(w, 0, .98, 0, .52, .035, .06, { c: WOOD, g: 0 }); box(w, 0, .4, 0, .48, .025, .05, { c: WOOD, g: 0 }); w.T = null; W.boxes.push([-3.5, .7, -7.2, .5, .35, .06, 0]);
      const spare = [-.3, -.18, -.05, .08, .2, .33].map((x) => [x - 3.5, 1.17 + r() * .05, -7.13, (r() - .5) * .1]);
      barrel(s, W, 5.5, -13.4); barrel(s, W, 5.7, -14.3, .9, .32);
      for (let i = 0; i < 16; i++) { const a = r() < .5 ? -1 : 1, x = a * (7.2 + r() * 9), z = -5 - r() * 38; rockMesh(s('rock'), x, W.ground(x, z) + .02, z, .16 + r() * .42, i + 1); }
      // Guirlande de fanions entre les mâts
      for (let i = 0; i < 22; i++) { const t = (i + .5) / 22, x = lerp(-3.7, 3.7, t), y = 4.15 - Math.sin(t * Math.PI) * .75, k = i % 2; face(s('flag'), [0, .2, 1], [[x - .13, y, -19.4], [x + .13, y, -19.4], [x, y - .32, -19.36], [x, y - .32, -19.36]], [[k * .5 + .03, .93], [k * .5 + .06, .93], [k * .5 + .05, .9], [k * .5 + .05, .9]], k ? [1, 1, 1] : [1, 1, 1], [0, 0, .3, .3]); }
      tube(w, Array.from({ length: 23 }, (x, i) => [lerp(-3.7, 3.7, i / 22), 4.16 - Math.sin(i / 22 * Math.PI) * .75, -19.4]), .008, 5, DARK);
      const pines = [], oaks = [], bush = [], grass = [], fw = [], dist = [];
      const free = (x, z, m) => !(Math.abs(x) < 7.4 + m && z > -30) && Math.hypot(x - 13.5, z + 28) > 5.4 + m;
      for (const [x, z, h] of [[-11.5, -24, 9.5], [-9.2, -31, 11], [-14, -17, 8.4], [9.6, -34, 10.5], [17.5, -19, 9], [-11, -39, 11.5], [9, -42, 10], [-17, -33, 12], [21, -33, 12.5], [-15, -46, 12], [13, -47, 12]]) pines.push([x, W.ground(x, z) - .1, z, h, r() * TAU, .9 + r() * .2, .95 + r() * .15, .85 + r() * .2]);
      for (const [x, z, h] of [[-10.6, -11.5, 6.6], [11.8, -13, 7], [-18, -24, 8.6], [8.4, -24.5, 6.2], [15.5, -39, 9], [-12.5, -42, 9.6], [24, -24, 9]]) oaks.push([x, W.ground(x, z) - .1, z, h, r() * TAU, .95 + r() * .25, .95 + r() * .15, .7 + r() * .3]);
      for (let i = 0; i < 70; i++) { const x = (r() * 2 - 1) * 52, z = -30 - r() * 48; if (free(x, z, 1) && Math.abs(x + 2) > -z * .2 - 1) (r() < .6 ? pines : oaks).push([x, W.ground(x, z) - .15, z, 8 + r() * 6, r() * TAU, .8 + r() * .3, .85 + r() * .25, .7 + r() * .3]); }
      for (let i = 0; i < 34; i++) { const q = r() < .5 ? -1 : 1, x = q * (7.6 + r() * 8), z = -8 - r() * 28; if (free(x, z, .2)) bush.push([x, W.ground(x, z) - .08, z, .7 + r() * 1.1, r() * TAU, .85 + r() * .4, .9 + r() * .3, .6 + r() * .4]); }
      const blade = (x, z, h) => grass.push([x, W.ground(x, z) - .01, z, h, r() * TAU, .85 + r() * .45, .85 + r() * .3, .7 + r() * .5]);
      for (let i = 0; i < 5200; i++) { const z = -2.4 - Math.pow(r(), 1.7) * 24, x = (r() * 2 - 1) * 5.9; blade(x, z, .06 + r() * .045); }
      for (let i = 0; i < 4200; i++) { const z = -2.5 - Math.pow(r(), 1.4) * 36, x = (r() < .5 ? -1 : 1) * (6 + Math.pow(r(), 1.5) * 13); blade(x, z, .13 + r() * .2); }
      shuffle(grass, r);
      for (let i = 0; i < 420; i++) { const z = -4 - r() * 30, x = (r() < .5 ? -1 : 1) * (6.6 + r() * 11), k = r(); fw.push([x, W.ground(x, z), z, .16 + r() * .12, r() * TAU, ...(k < .45 ? [2.6, 2.6, 2.4] : k < .75 ? [2.8, 2, .3] : [1.5, .9, 2.4])]); }
      far(dist, r, 900, 78, 300, W, 11, 19, 1.35, (q) => { const k = .7 + q() * .4; return [k, k, k * .95]; });
      const gnd = B(), hill = B(); polar(gnd, 1, 92, 46, 110, W.ground, () => [1, 1, 1], (x, z) => Math.max(sm(1.7, .2, Math.abs(x)) * sm(-21, -17.6, z) * sm(-14.4, -17, z) * .75, sm(2.6, .6, Math.hypot(x * .8, z + 1)) * .7, Math.abs(x) > 6 ? .12 * fb(x * .4, z * .4, 2) : 0), 1);
      polar(hill, 90, 900, 30, 150, W.ground, (p, n) => { const f = sm(60, 20, p[1]) * sm(.5, .8, n[1]), sn = sm(78, 122, p[1] + fb(p[0] * .02, p[2] * .02) * 50) * sm(.45, .7, n[1]); return [0, 1, 2].map((k) => lerp(lerp([.62, .6, .6][k], [.16, .24, .1][k], f), [2.1, 2.2, 2.4][k], sn)); }, null, .012);
      return finish(W, s, {
        light: { dir: norm([-.55, .62, .5]), sun: [2.75, 2.35, 1.75], sky: [.34, .46, .72], ground: [.15, .15, .09], zenith: [.07, .2, .55], mid: [.25, .48, .88], fogC: [.52, .68, .86], fogS: [.95, .86, .7], fog: .0028, cloud: [1.15, 1.12, 1.08], clouds: [1.15, 3.2, .4, .5] }, lane: [4.4, .09, 1.1],
        veg: [[pine(4), pines, 11], [oak(7), oaks, 7], [oak(9, true), bush]], grass, tuft: tuft(2, 6, [.08, .12, .03], [.4, .52, .17]), flowers: fw, dist, gnd, hill, tex2: 'dirt', tex1: 'grass', spare,
        motes: { n: 60, size: .012, c: [1, .95, .75, .35], vel: [.12, .03, .05], box: [14, 4, 16] },
      });
    },
    // Map 2 : cour d'un château au soleil couchant
    castle() {
      const s = S(), W = world((x, z) => { const d = Math.hypot(x, z); return sm(40, 200, d) * (fb(x * .014 + 5, z * .014 + 2) * 34 - 9) + sm(170, 620, d) * ridge(x * .0036 + 1.3, z * .0036 + 2.7) * 120 + (Math.abs(x) < 10 && z > -33 ? (fb(x * .5, z * .5, 2) - .4) * .05 * sm(3, 6, Math.abs(x)) : 0); });
      const r = rng(8), st = s('stone'), w = s('wood'), U = { s: [.42, .42], e: .02, g: 1 }, STN = [1, .95, .86];
      const wall = (x0, z0, x1, z1, h, t = .6) => {
        const L = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(-(z1 - z0), x1 - x0); st.T = chain(tr((x0 + x1) / 2, 0, (z0 + z1) / 2), ry(a)); box(st, 0, h / 2 - .2, 0, L / 2, h / 2 + .2, t, Object.assign({ g: 0, c: STN }, U)); box(st, 0, h + .07, 0, L / 2, .09, t + .12, Object.assign({ g: 0, c: [.9, .84, .76] }, U)); box(st, 0, .35, 0, L / 2, .4, t + .1, Object.assign({ g: 0, c: [.8, .75, .68] }, U));
        for (let i = 0, n = Math.round(L / 1.5); i < n; i++) box(st, (i + .5) / n * L - L / 2, h + .55, t - .18, .42, .42, .2, Object.assign({ g: 0, c: STN }, U)); st.T = null; W.boxes.push([(x0 + x1) / 2, h / 2, (z0 + z1) / 2, L / 2, h / 2 + .5, t, a]);
      };
      const tower = (x, z, R, h, rf) => { st.T = tr(x, 0, z); lathe(st, [[R * 1.12, -.3], [R * 1.1, .8], [R, 1.1], [R, h], [R * 1.12, h + .35], [R * 1.12, h + 1], [R * .9, h + 1]], 30, STN, [R * 2.4, .42]); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; st.T = chain(tr(x, h + 1.3, z), ry(a), tr(R * 1.02, 0, 0)); box(st, 0, 0, 0, .2, .36, .34, Object.assign({ c: STN }, U)); } st.T = null; for (const a of [.5, 1.6, 2.6]) { const g = s('glow'); g.T = chain(tr(x, h * .62, z), ry(a), tr(0, 0, R - .005)); box(g, 0, 0, 0, .09, .42, .03, { e: 0, c: [.02, .018, .015] }); g.T = null; } if (rf) { const b = s('roof'); b.T = tr(x, h + 1, z); lathe(b, [[R * 1.06, 0], [R * .55, rf * .48], [R * .12, rf * .94], [0, rf]], 28, [.5, .26, .18], [R * 2, .5]); b.T = null; pole(s, W, x, z, 0); W.flags.pop(); W.cyls.pop(); const m = s('metal'); m.T = tr(x, h + rf + .9, z); lathe(m, [[.04, 0], [.03, 1.9], [0, 1.95]], 8, IRON); m.T = null; W.flags.push([x, h + rf + 2.8, z]); } W.cyls.push([x, z, R, 0, h + 1]); };
      wall(-11, 5, -11, -33, 5.2); wall(11, -33, 11, 5, 5.2); wall(-11, -34, -2.4, -34, 5.6); wall(2.4, -34, 11, -34, 5.6);
      // Châtelet d'entrée : deux montants, arc, herse
      for (const q of [-1, 1]) { box(st, q * 2.5, 3.8, -33.8, .95, 4, 1.1, Object.assign({ c: STN, g: 1 }, U)); W.boxes.push([q * 2.5, 3.8, -33.8, .95, 4, 1.1, 0]); }
      box(st, 0, 6.3, -33.8, 1.7, 1.5, 1.05, Object.assign({ c: STN, g: 0 }, U)); W.boxes.push([0, 6.3, -33.8, 1.7, 1.5, 1.05, 0]); for (let i = 0; i < 5; i++) box(st, (i - 2) * 1.3, 8.2, -32.9, .4, .42, .2, Object.assign({ c: STN }, U));
      for (let i = 0; i < 9; i++) { const a0 = Math.PI * i / 9, a1 = Math.PI * (i + 1) / 9, p = (a, q) => [Math.cos(a) * q, 3.2 + Math.sin(a) * q]; const A = p((a0 + a1) / 2, 1.72); st.T = chain(tr(A[0], A[1], -32.75), rz((a0 + a1) / 2)); box(st, 0, 0, 0, .22, .3, .16, Object.assign({ c: [.86, .8, .72] }, U)); st.T = null; }
      for (let i = 0; i < 7; i++) beam(w, [(i - 3) * .44, 0, -34.2], [(i - 3) * .44, 5, -34.2], .045, .045, { c: DARK }); for (let i = 0; i < 9; i++) beam(w, [-1.6, .3 + i * .55, -34.15], [1.6, .3 + i * .55, -34.15], .04, .03, { c: DARK }); W.boxes.push([0, 2.5, -34.2, 1.6, 2.5, .06, 0]);
      tower(-11, -34, 3, 8, 4.6); tower(11, -34, 3, 8, 4.6); tower(-19, -62, 4.4, 17, 7); tower(17, -66, 5, 21, 8);
      box(st, -1, 10, -68, 8, 10, 6, Object.assign({ c: [.7, .64, .58] }, U)); for (const x of [-9, -3.6, 1.6, 7]) box(st, x, 8.6, -61.8, .8, 8.6, .5, Object.assign({ c: [.74, .68, .61] }, U)); for (let i = 0; i < 8; i++) box(st, -8 + i * 2, 20.7, -62.2, .62, .7, .3, Object.assign({ c: STN }, U)); const rk = s('roof'); rk.T = chain(tr(-1, 20, -68), sc(1)); lathe(rk, [[9.6, 0], [5, 4.6], [0, 9]], 4, [.46, .25, .18], [8, .4]); rk.T = null; for (let i = 0; i < 3; i++) for (const y of [9.5, 14]) box(s('glow'), -6.3 + i * 5.3, y, -61.95, .32, .85, .06, { e: 0, c: i % 2 ? [.03, .025, .02] : [2.6, 1.1, .25] });
      // Galerie couverte à droite, avec poteaux et toit
      for (let i = 0; i < 7; i++) { const z = -3 - i * 4; beam(w, [7.6, 0, z], [7.6, 2.75, z], .1, .1, { c: WOOD, e: .02 }); beam(w, [7.6, 2.15, z], [8.4, 2.75, z], .06, .06, { c: WOOD }); beam(w, [7.6, 2.8, z], [10.5, 3.5, z], .07, .09, { c: WOOD }); W.cyls.push([7.6, z, .12, 0, 2.8]); if (i < 6) for (const q of [-1, 1]) beam(w, [7.6, 2.2, z - 2 + q * 2], [7.6, 2.72, z - 2 + q * 1.35], .05, .05, { c: WOOD }); }
      beam(w, [7.6, 2.82, -2.6], [7.6, 2.82, -27.4], .1, .09, { c: WOOD }); const rf = s('roof'); rf.T = chain(tr(8.85, 3.28, -15), rz(Math.atan2(.72, 2.9))); box(rf, 0, 0, 0, 1.85, .05, 12.9, { c: [.55, .32, .23], s: [.5, .5], g: 0, e: .012 }); rf.T = null; W.boxes.push([8.85, 3.2, -15, 1.7, .4, 12.9, 0]);
      // Rail transversal du chariot
      for (const z of [-17.95, -19.12]) { beam(w, [-4, .2, z], [4, .2, z], .05, .07, { c: GREY }); W.boxes.push([0, .2, z, 4, .06, .07, 0]); beam(s('metal'), [-4, .262, z], [4, .262, z], .006, .02, { c: IRON, e: 0 }); } for (let i = 0; i < 9; i++) box(w, -3.8 + i * .95, .075, -18.53, .09, .07, .85, { c: DARK, g: 2 });
      for (const q of [-1, 1]) { beam(w, [q * 4.05, 0, -18.2], [q * 4.05, .85, -18.2], .08, .08, { c: DARK }); beam(w, [q * 4.05, 0, -18.9], [q * 4.05, .85, -18.9], .08, .08, { c: DARK }); box(w, q * 4.05, .75, -18.55, .09, .09, .5, { c: DARK, g: 2 }); W.boxes.push([q * 4.05, .45, -18.55, .1, .45, .45, 0]); }
      for (let j = 0; j < 3; j++) for (let i = 0; i < 8 - j; i++) bale(s, W, (i - (7 - j) / 2) * 1.14 + (r() - .5) * .06, .28 + j * .56, -23.2 + (r() - .5) * .1, (r() - .5) * .08);
      // Puits
      st.T = tr(-7.2, 0, -14.5); lathe(st, [[1.02, -.1], [1.02, .78], [1.1, .8], [1.1, .95], [.74, .95], [.74, .1]], 22, STN, [3, .5]); st.T = null; W.cyls.push([-7.2, -14.5, 1.05, 0, .95]); for (const q of [-1, 1]) { beam(w, [-7.2 + q * .95, .6, -14.5], [-7.2 + q * .95, 2.25, -14.5], .06, .06, { c: WOOD }); rf.T = chain(tr(-7.2, 2.45, -14.5), rx(q * .62), tr(0, 0, q * .5)); box(rf, 0, 0, 0, 1.25, .03, .58, { c: [.55, .33, .24], s: [.8, .8], g: 2 }); rf.T = null; } beam(w, [-8.2, 1.95, -14.5], [-6.2, 1.95, -14.5], .05, .05, { c: WOOD }); tube(s('cloth'), [[-7.2, 1.95, -14.5], [-7.2, 1.2, -14.46]], .015, 6, [.6, .46, .28]);
      barrel(s, W, 6.6, -9.4); barrel(s, W, 6.9, -10.3, .95, .33); barrel(s, W, -9.4, -8.6); barrel(s, W, -9.2, -20.4); barrel(s, W, -8.4, -20.9, .9, .31); crate(s, W, 9.1, 0, -19, .2, .42); crate(s, W, 9.2, .84, -19.1, .5, .34); crate(s, W, 8.9, 0, -20.2, -.15, .4); crate(s, W, -9.3, 0, -24.6, .3, .45);
      bale(s, W, -8.3, .28, -6.4, .5); bale(s, W, -8.5, .84, -6.5, .35); bale(s, W, -8.9, .28, -7.3, 1.3);
      // Râtelier de lances et grandes bannières
      beam(w, [-10.1, 1.5, -10], [-10.1, 1.5, -13], .05, .05, { c: WOOD }); for (let i = 0; i < 6; i++) { const z = -10.3 - i * .48; beam(w, [-9.5, 0, z], [-10.2, 2.7, z], .018, .018, { c: GREY, e: .006 }); const m = s('metal'); m.T = chain(tr(-10.2, 2.7, z), rz(.25)); lathe(m, [[.02, 0], [.055, .09], [0, .36]], 4, [.6, .6, .64]); m.T = null; }
      const ban = (x, y, z, a, k, h, q) => { const f = s('flag'); f.T = chain(tr(x, y, z), ry(a)); const N = 8; for (let j = 0; j < N; j++) { const v0 = j / N, v1 = (j + 1) / N; face(f, [0, 0, 1], [[-q, -h * v0, .02 + Math.sin(v0 * 5) * .03], [q, -h * v0, .02 - Math.sin(v0 * 5) * .03], [q, -h * v1, .02 - Math.sin(v1 * 5) * .03], [-q, -h * v1, .02 + Math.sin(v1 * 5) * .03]], [[k * .5, 1 - v0], [k * .5 + .5, 1 - v0], [k * .5 + .5, 1 - v1], [k * .5, 1 - v1]], [1, 1, 1], [v0 * .1, v0 * .1, v1 * .1, v1 * .1]); } f.T = null; const T = w.T; w.T = chain(tr(x, y + .04, z), ry(a)); box(w, 0, 0, .04, q + .12, .035, .035, { c: DARK, g: 0 }); w.T = T; };
      ban(-5.6, 4.9, -33.3, 0, 0, 3.2, .8); ban(5.6, 4.9, -33.3, 0, 1, 3.2, .8); for (const [z, k] of [[-8, 1], [-18, 0], [-27, 1]]) ban(-10.32, 4.5, z, Math.PI / 2, k, 2.6, .66);
      const fire = []; for (const [x, z, a] of [[-3.7, -32.6, 0], [3.7, -32.6, 0], [-10.25, -13.6, 1], [-10.25, -23, 1]]) { const m = s('metal'), y = 2.7; beam(w, a ? [x - .1, y - .35, z] : [x, y - .35, z - .15], a ? [x + .22, y + .2, z] : [x, y + .2, z + .16], .03, .03, { c: DARK }); m.T = tr(x + (a ? .24 : 0), y + .2, z + (a ? 0 : .18)); lathe(m, [[.03, -.04], [.09, .02], [.1, .12], [.085, .12]], 10, IRON); m.T = null; fire.push([x + (a ? .24 : 0), y + .4, z + (a ? 0 : .18)]); }
      const grass = [], dist = [], oaks = [], bush = []; for (let i = 0; i < 3800; i++) { const q = r() < .5 ? -1 : 1, x = q * (3.2 + Math.pow(r(), .8) * 7), z = -2.6 - Math.pow(r(), 1.3) * 30; if (fb(x * .35 + 9, z * .35 + 4, 2) < .4 - .05 * Math.abs(x) / 10 || Math.hypot(x + 7.2, z + 14.5) < 1.3) continue; grass.push([x, W.ground(x, z) - .01, z, .06 + r() * .13, r() * TAU, 1 + r() * .4, .85 + r() * .25, .6 + r() * .3]); } shuffle(grass, r);
      for (const [x, z, h] of [[-15.5, -20, 9], [-16, -44, 11], [15.6, -42, 11], [17, -28, 9.5], [-24, -50, 13], [27, -52, 13]]) oaks.push([x, -.2, z, h, r() * TAU, 1.5 + r() * .4, 1.02, .5]); for (const [x, z] of [[-10, -29.5], [-9.6, -31.4], [9.4, -31.2], [-10.1, -17.2], [5.9, -32.3]]) bush.push([x, -.05, z, .9 + r() * .5, r() * TAU, 1.1, 1, .6]);
      far(dist, r, 600, 110, 330, W, 12, 18, 1.2, (q) => { const k = .75 + q() * .3; return [k * 1.35, k * 1.02, k * .7]; });
      const gnd = B(), hill = B(); polar(gnd, 1, 92, 46, 110, W.ground, () => [1, .97, .9], (x, z) => clamp(1.02 - sm(3.2, 8.5, Math.abs(x)) * .62 + (fb(x * .3 + 3, z * .3 + 8, 3) - .45) * 1.1, 0, 1), 1);
      polar(hill, 90, 900, 26, 130, W.ground, (p, n) => { const f = sm(70, 30, p[1]) * sm(.5, .8, n[1]); return [0, 1, 2].map((k) => lerp([.62, .54, .5][k], [.3, .27, .12][k], f)); }, null, .012);
      return finish(W, s, {
        light: { dir: norm([-.62, .36, .66]), sun: [3.1, 1.6, .68], sky: [.27, .28, .45], ground: [.17, .11, .07], zenith: [.07, .12, .33], mid: [.36, .27, .4], fogC: [.8, .42, .3], fogS: [1.2, .6, .28], fog: .0036, cloud: [1.25, .6, .42], clouds: [.9, 11, 6.3, .45], vm: .9 }, lane: [0, 0, 1],
        veg: [[oak(12), oaks, 2], [oak(9, true), bush]], grass, tuft: tuft(5, 8, [.16, .16, .05], [.62, .55, .2]), dist, gnd, hill, tex1: 'grass', tex2: 'dirt', fire, dust: [.6, .48, .34],
        motes: { n: 130, size: .014, c: [1, .8, .5, .5], vel: [.16, .05, -.08], box: [16, 5, 20] },
      });
    },
    // Map 3 : col enneigé, rails dans l'axe du tir
    snow() {
      const s = S(), W = world((x, z) => { const d = Math.hypot(x, z), q = Math.abs(x); return sm(2.2, 9, q) * (fb(x * .16 + 60, z * .16 + 20, 3) - .2) * 1.15 + sm(8, 30, q) * fb(x * .05 + 7, z * .05 + 2, 3) * 4.5 + sm(32, 70, -z) * 2.4 * fb(x * .05 + 1, z * .05 + 4, 2) + sm(50, 170, d) * (fb(x * .013 + 2, z * .013 + 11) * 40 - 8) + sm(110, 480, d) * ridge(x * .0046 + 6.2, z * .0046 + 1.7) * 290; });
      const r = rng(31), w = s('wood'), TR = [.48, .4, .34];
      for (const x of [-.6, .6]) { beam(w, [x, .1, -10.2], [x, .1, -27.9], .05, .05, { c: TR }); W.boxes.push([x, .1, -19, .05, .05, 8.9, 0]); beam(s('metal'), [x, .153, -10.2], [x, .153, -27.9], .02, .004, { c: [.45, .47, .5], e: 0 }); } for (let i = 0; i < 24; i++) box(w, (r() - .5) * .05, .035, -10.5 - i * .74, .98, .05, .1, { c: DARK, g: 0 });
      for (const z of [-10.1, -28]) { for (const x of [-.85, .85]) { beam(w, [x, -.1, z], [x, .62, z], .075, .075, { c: DARK }); W.cyls.push([x, z, .08, 0, .62]); } beam(w, [-1, .5, z], [1, .5, z], .07, .07, { c: DARK }); if (z < -20) W.boxes.push([0, .5, z, 1, .08, .08, 0]); }
      const lamps = []; for (let i = 0; i < 4; i++) for (const q of [-1, 1]) { const x = q * 2.7, z = -8.4 - i * 6.2, y = W.ground(x, z), m = s('metal'), g = s('glow'); box(w, x, y + .9, z, .055, 1.05, .055, { c: TR, e: .014 }); beam(w, [x, y + 1.82, z], [x - q * .42, y + 1.82, z], .035, .035, { c: TR }); beam(w, [x, y + 1.45, z], [x - q * .3, y + 1.8, z], .022, .022, { c: TR }); m.T = g.T = tr(x - q * .38, y + 1.5, z); lathe(m, [[.02, .28], [.03, .25], [.1, .19], [.085, .18]], 6, IRON); lathe(m, [[.085, 0], [.095, -.02], [0, -.03]], 6, IRON); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; box(m, Math.cos(a) * .082, .09, Math.sin(a) * .082, .006, .095, .006, { c: IRON, e: 0 }); } lathe(g, [[.03, 0], [.05, .06], [.035, .14], [0, .17]], 8, [9, 4.6, 1.3]); m.T = g.T = null; W.cyls.push([x, z, .06, y, y + 1.95]); lamps.push([x - q * .38, y + 1.58, z]); }
      fence(w, W, [[-5.4, 0], [-5.2, -12], [-6, -26]], .95, { c: TR, s: 5 }); fence(w, W, [[5.2, 0], [5.6, -14], [5.2, -26]], .95, { c: TR, s: 9 });
      hut(s, W, -11.6, -25, .62, { glow: true, roof: [.45, .36, .32], shut: [.42, .14, .1] }); pole(s, W, 2.9, -28.6, 4.4); pole(s, W, -2.9, -28.6, 4.4);
      for (let j = 0; j < 3; j++) for (let i = 0; i < 4 - (j > 1); i++) bale(s, W, (i - (3 - (j > 1)) / 2) * 1.14 + (r() - .5) * .06, .34 + j * .56 + W.ground(0, -31), -31 + (r() - .5) * .1, (r() - .5) * .08);
      for (let i = 0; i < 9; i++) beam(w, [6.6 + (i % 3) * .34 + (i > 5 ? .2 : i > 2 ? .1 : 0), W.ground(7, -10.5) + .14 + Math.floor(i / 3) * .27, -9.4], [6.6 + (i % 3) * .34 + (i > 5 ? .2 : i > 2 ? .1 : 0), W.ground(7, -10.5) + .14 + Math.floor(i / 3) * .27, -11.6], .13, .13, { c: TR, e: .05 });
      for (let i = 0; i < 26; i++) { const q = r() < .5 ? -1 : 1, x = q * (3.6 + Math.pow(r(), 1.4) * 15), z = -6 - r() * 36; rockMesh(s('rock'), x, W.ground(x, z) - .05, z, .25 + r() * .8, i + 3); if (Math.abs(x) < 9) W.cyls.push([x, z, .3, -1, W.ground(x, z) + .25]); }
      const pines = [], dist = [], grass = [], free = (x, z) => Math.abs(x) > 6.4 && Math.hypot(x + 11.6, z + 25) > 5.6;
      for (const [x, z, h] of [[-8.2, -13.5, 7.6], [8, -17, 8.2], [-12, -15.5, 9.5], [12.5, -12, 9], [9.4, -26, 10], [-7.4, -33, 10.5], [5.4, -37, 11], [15.5, -24, 11], [-17, -20, 11], [0, -43, 12], [-13, -36, 12]]) pines.push([x, W.ground(x, z) - .1, z, h, r() * TAU, .8 + r() * .2, .95, .95 + r() * .15]);
      for (let i = 0; i < 95; i++) { const x = (r() * 2 - 1) * 58, z = -26 - r() * 52; if (free(x, z)) pines.push([x, W.ground(x, z) - .15, z, 8 + r() * 7, r() * TAU, .7 + r() * .25, .85 + r() * .15, .95 + r() * .15]); }
      for (let i = 0; i < 380; i++) { const q = r() < .5 ? -1 : 1, x = q * (2.2 + r() * 11), z = -4 - r() * 28; grass.push([x, W.ground(x, z) - .02, z, .16 + r() * .24, r() * TAU, 1.1, .95, .7]); }
      far(dist, r, 1000, 78, 330, W, 11, 19, 1.35, (q) => { const k = .75 + q() * .35; return [k * .85, k * .95, k * 1.1]; });
      const gnd = B(), hill = B(); polar(gnd, 1, 92, 52, 130, W.ground, () => [1, 1, 1], (x, z) => (Math.abs(x) < 1.6 && z < -9 && z > -29 ? .2 : 0) + sm(.55, .68, fb(x * .12 + 4, z * .12 + 9, 3)) * .1, 1);
      polar(hill, 90, 900, 34, 170, W.ground, (p, n) => { const sn = sm(.42, .74, n[1] + (fb(p[0] * .03, p[2] * .03, 3) - .45) * .5); return [0, 1, 2].map((k) => lerp([.42, .44, .5][k], [2, 2.2, 2.5][k], sn)); }, null, .012);
      return finish(W, s, {
        light: { dir: norm([.6, .34, .6]), sun: [1.45, 1.02, .8], sky: [.2, .28, .47], ground: [.13, .17, .27], zenith: [.05, .09, .24], mid: [.2, .26, .46], fogC: [.36, .42, .6], fogS: [.8, .55, .5], fog: .0036, cloud: [.75, .56, .58], clouds: [.8, 2.2, 7.4, .46] }, snow: 1, lane: [0, 0, 1],
        veg: [[pine(6), pines, 14]], grass, tuft: tuft(8, 6, [.3, .22, .12], [.85, .68, .4]), dist, gnd, hill, tex1: 'snow', tex2: 'dirt', lamps,
        motes: { n: 900, size: .034, c: [1, 1, 1, .85], vel: [.5, -1.15, .15], box: [22, 9, 26], snow: true },
      });
    },
    // Map 4 : canyon et vieille mine, cible sur un pont roulant (latéral + profondeur)
    canyon() {
      const s = S(), W = world((x, z) => { const q = Math.abs(x), d = Math.hypot(x, z); return sm(5, 13, q) * fb(x * .15 + 3, z * .15 + 8, 3) * 1.6 + sm(60, 130, d) * fb(x * .02, z * .02, 3) * 9; });
      const r = rng(17), w = s('wood'), m = s('metal'), rk = s('rock'), TB = [.74, .52, .36], band = (h) => { const k = vn(h * 1.15 + 3, 1.5), q = vn(h * 4.1, 7.2); return [lerp(1.15, 2.3, k) * (.8 + .4 * q), lerp(.42, 1.12, k * k) * (.8 + .4 * q), lerp(.2, .66, k * k) * (.8 + .4 * q)]; };
      // Parois stratifiées, puis mesas au loin
      for (const q of [-1, 1]) for (const [x0, h, z0, z1, sd] of [[9.2, 8.5, 8, -46, 3], [17, 19, 4, -74, 9]]) surf(rk, 96, 30, (i, j) => { const z = lerp(z0, z1, i / 96), k = j / 30, H = h * (.72 + .5 * fb(z * .06 + sd * q, sd, 2)), y = -.6 + Math.min(1, k * 1.12) * H, st = Math.floor(k * 6) / 6, e = (fb(z * .11 + sd + q * 5, 2.2, 3) - .5) * 9 + (fb(z * .55 + sd, y * .6 + q * 9, 3) - .5) * 1.7 + st * 2.2 + (k > .9 ? (k - .9) * 70 : 0); return [q * (x0 + e + (z < -30 ? (z + 30) * -.05 : 0)), y, z]; }, { sg: q, uv: (i, j, p) => [p[2] * .2, p[1] * .26], c: (i, j, p) => band(p[1]) });
      for (const [x, z, R, h] of [[-34, -190, 34, 46], [30, -240, 42, 62], [78, -170, 26, 38], [-96, -230, 40, 70], [4, -330, 30, 58], [-64, -330, 22, 80]]) surf(rk, 46, 16, (i, j) => { const a = i / 46 * TAU, k = j / 16, f = k < .45 ? lerp(1.7, 1, k / .45) : k > .95 ? (1 - k) * 20 : 1 - (k - .45) * .14, q = R * f * (.82 + .4 * fb(Math.cos(a) * 1.7 + x, Math.sin(a) * 1.7 + z, 3)); return [x + Math.cos(a) * q, Math.min(1, k * 1.06) * h - 2, z + Math.sin(a) * q]; }, { wrap: true, sg: -1, uv: (i, j) => [i / 46 * 22, j / 16 * 7], c: (i, j, p) => band(p[1] * .16).map((v) => v * .8) });
      // Voies du pont roulant, butoirs
      for (const q of [-1, 1]) { beam(w, [q * 3.5, .03, -12.2], [q * 3.5, .03, -27.2], .07, .06, { c: GREY }); beam(m, [q * 3.5, .098, -12.2], [q * 3.5, .098, -27.2], .022, .008, { c: IRON, e: 0 }); W.boxes.push([q * 3.5, .05, -19.7, .07, .06, 7.5, 0]); for (const z of [-12.2, -27.2]) { box(w, q * 3.5, .3, z, .1, .34, .1, { c: DARK }); W.boxes.push([q * 3.5, .3, z, .1, .34, .1, 0]); } }
      for (let i = 0; i < 16; i++) box(w, 0, -.02, -12.6 - i * .95, 3.85, .05, .1, { c: [.5, .38, .28], g: 0 });
      const bw = B(), bm = B(); for (const z of [.05, -1.12]) { beam(bw, [-3.5, .2, z], [3.5, .2, z], .05, .07, { c: WOOD }); beam(bm, [-3.5, .262, z], [3.5, .262, z], .006, .02, { c: IRON, e: 0 }); } for (const q of [-1, 1]) { box(bw, q * 3.5, .34, -.53, .085, .08, .92, { c: DARK, g: 2 }); for (const z of [.05, -1.12]) box(bm, q * 3.5, .42, z, .1, .012, .1, { c: IRON }); }
      // Entrée de mine, wagonnet, château d'eau, réserve de bois
      w.T = chain(tr(-6.6, 0, -15), ry(1.15)); for (const q of [-1, 1]) box(w, q * 1.15, 1.25, 0, .16, 1.35, .16, { c: TB }); box(w, 0, 2.65, 0, 1.6, .17, .18, { c: TB }); for (const q of [-1, 1]) beam(w, [q * 1.1, 1.9, .05], [q * .55, 2.5, .05], .08, .08, { c: TB }); box(w, 0, 1.2, -.5, 1.05, 1.4, .05, { c: [.03, .022, .018], e: 0 }); w.T = null; W.boxes.push([-6.6, 1.3, -15, 1.4, 1.5, .3, 1.15]);
      w.T = m.T = rk.T = chain(tr(-4.9, 0, -12.9), ry(.95)); box(w, 0, .62, 0, .48, .3, .72, { c: [.5, .38, .3], g: 2 }); for (const z of [-.6, 0, .6]) box(m, 0, .62, z, .5, .32, .03, { c: IRON }); for (const x of [-.4, .4]) for (const z of [-.42, .42]) { const T = m.T; m.T = chain(T, tr(x, .19, z), rz(Math.PI / 2)); lathe(m, [[0, -.05], [.19, -.05], [.19, .05], [0, .05]], 18, IRON); m.T = T; } w.T = m.T = null; for (let i = 0; i < 9; i++) rockMesh(rk, (r() - .5) * .6, .95 + r() * .1, (r() - .5) * 1.1, .2 + r() * .1, i + 40); rk.T = null; W.boxes.push([-4.9, .6, -12.9, .5, .6, .74, .95]);
      const tx = 7, tz = -23.5; for (const x of [-1, 1]) for (const z of [-1, 1]) { beam(w, [tx + x * 1.15, -.2, tz + z * 1.15], [tx + x * .85, 4.1, tz + z * .85], .1, .1, { c: TB }); solid(W.boxes, [tx + x * 1.15, 0, tz + z * 1.15], [tx + x * .85, 4.1, tz + z * .85], .08); } for (const z of [-1, 1]) { beam(w, [tx - 1.1, 1, tz + z * 1.08], [tx + .95, 3.2, tz + z * .95], .05, .05, { c: TB }); beam(w, [tx + 1.1, 1, tz + z * 1.08], [tx - .95, 3.2, tz + z * .95], .05, .05, { c: TB }); } box(w, tx, 4.18, tz, 1.45, .09, 1.45, { c: TB });
      w.T = m.T = tr(tx, 4.25, tz); lathe(w, [[0, 0], [1.3, 0], [1.22, 2], [0, 2]], 26, [.66, .47, .34], [9, .7]); for (const y of [.25, 1, 1.75]) lathe(m, [[1.31 - y * .04, y - .04], [1.325 - y * .04, y], [1.31 - y * .04, y + .04]], 26, IRON, [8, 4]); w.T = null; const ro = s('roof'); ro.T = tr(tx, 6.2, tz); lathe(ro, [[1.6, 0], [.8, .55], [0, 1.1]], 12, [.6, .4, .3], [6, .8]); ro.T = m.T = null; W.cyls.push([tx, tz, 1.3, 4.1, 7.2]);
      crate(s, W, 4.9, W.ground(4.9, -11), -11, .3, .38); crate(s, W, 5.6, W.ground(5.6, -11.7), -11.7, -.2, .34); crate(s, W, 5, W.ground(4.9, -11) + .76, -11.1, .7, .28); barrel(s, W, 5.9, -9.6); barrel(s, W, -5.3, -8.8); barrel(s, W, 4.7, -20.6, .95, .34); sign(s, W, -4.6, -6, 0, .22); sign(s, W, -4.7, -18, 2, .22);
      fence(w, W, [[-4.6, 1], [-4.8, -7.4]], .95, { c: TB, s: 2 }); fence(w, W, [[4.6, 1], [4.8, -8.4]], .95, { c: TB, s: 6 });
      for (let j = 0; j < 3; j++) for (let i = 0; i < 6 - j; i++) bale(s, W, (i - (5 - j) / 2) * 1.14 + (r() - .5) * .06, .28 + j * .56, -29 + (r() - .5) * .1, (r() - .5) * .08);
      for (let i = 0; i < 46; i++) { const q = r() < .5 ? -1 : 1, x = q * (5 + Math.pow(r(), 1.2) * 5), z = -4 - r() * 34; if (q < 0 && Math.abs(z + 14) < 3.4 || q > 0 && Math.abs(z + 23) < 2.5) continue; rk.T = tr(x, W.ground(x, z) - .02, z); const n = rk.n; rockMesh(rk, 0, 0, 0, .16 + r() * (Math.abs(x) > 7 ? 1.1 : .4), i + 3); for (let k = n; k < rk.n; k++) { const o = k * 12 + 8; rk.v[o] *= 1.75; rk.v[o + 1] *= .8; rk.v[o + 2] *= .45; } rk.T = null; }
      const cact = [], bush = [], grass = [], dist = []; for (const [x, z, h] of [[-7.4, -21.5, 3.3], [6.4, -15.8, 2.7], [8, -30, 4], [-6.2, -27.5, 2.5], [-8.8, -33, 4.2], [5.7, -33, 2.8], [2.8, -39, 3.6], [-3.6, -42, 3.4], [7.6, -6.2, 2.3], [12, -52, 4.4], [-11, -56, 4.6], [5, -60, 4]]) { cact.push([x, W.ground(x, z) - .05, z, h, r() * TAU, 1, 1, 1]); if (z > -35) W.cyls.push([x, z, h * .07, -1, h]); }
      for (let i = 0; i < 46; i++) { const q = r() < .5 ? -1 : 1, x = q * (4.3 + r() * 6), z = -5 - r() * 45; bush.push([x, W.ground(x, z) - .06, z, .3 + r() * .55, r() * TAU, 3 + r(), 1.5, 1.2]); }
      for (let i = 0; i < 900; i++) { const q = r() < .5 ? -1 : 1, x = q * (2.2 + r() * 8), z = -3 - r() * 34; if (fb(x * .4, z * .4 + 3, 2) < .42) continue; grass.push([x, W.ground(x, z) - .01, z, .12 + r() * .24, r() * TAU, 1 + r() * .3, 1, .9]); } shuffle(grass, r);
      const gnd = B(), hill = B(); polar(gnd, 1, 92, 50, 110, W.ground, (p) => { const k = .85 + .4 * fb(p[0] * .2, p[2] * .2, 2); return [1.55 * k, .88 * k, .58 * k]; }, (x, z) => sm(5, 9, Math.abs(x)) * .55 + .5 * (fb(x * .25, z * .25, 3) - .42), 1);
      polar(hill, 90, 900, 22, 110, W.ground, () => [1.7, .95, .6], null, .012);
      return finish(W, s, {
        light: { dir: norm([-.42, .62, .62]), sun: [3.1, 2.35, 1.6], sky: [.32, .4, .6], ground: [.32, .17, .09], zenith: [.06, .2, .52], mid: [.3, .5, .82], fogC: [.9, .7, .52], fogS: [1.1, .85, .58], fog: .0023, cloud: [1.2, 1.1, 1], clouds: [1.2, 8.3, 2.2, .52] }, lane: [0, 0, 1],
        veg: [[cactus(3), cact], [oak(9, true), bush]], grass, tuft: tuft(5, 8, [.26, .2, .08], [.85, .66, .32]), dist, gnd, hill, tex1: 'dirt', tex2: 'rock', dust: [.85, .5, .3],
        extra: [{ list: [{ mesh: bw, tex: 'wood', nrm: .9, rough: .8 }, { mesh: bm, tex: 'metal', rough: .5, metal: 1 }], M: (t, c) => tr(0, 0, c[2]) }, { list: wheel(), M: (t, c) => [-3.5, 3.5].flatMap((x) => [.12, -1.2].map((z) => chain(tr(x, .205, c[2] + z), ry(Math.PI / 2), rz(c[2] / .112), sc(.9)))) }],
        motes: { n: 170, size: .016, c: [1, .85, .62, .4], vel: [.5, .03, .1], box: [16, 4, 20] },
      });
    },
    // Map 5 : jardin japonais, cible hissée dans un torii
    garden() {
      const P5 = [[-7.6, -10.5, 4], [-7, -16.5, 3.7], [-3.6, -23.6, 3.4], [2.6, -25, 3.3], [8, -23, 3.1]], pd = (x, z) => P5.reduce((a, c) => Math.min(a, Math.hypot(x - c[0], z - c[1]) - c[2] + (vn(x * .9, z * .9) - .5) * .5), 9), WY = -.16;
      const s = S(), W = world((x, z) => { const q = Math.abs(x), d = Math.hypot(x, z), b = sm(5, 16, q) * fb(x * .12 + 4, z * .12 + 2, 3) * 1.9 + sm(36, 80, d) * fb(x * .03, z * .03 + 3, 3) * 9 + sm(140, 520, d) * ridge(x * .0036 + 4.1, z * .0036 + 2.3) * 70 + sm(90, 260, d) * 230 * Math.exp(-Math.pow(Math.hypot(x - 92, z + 560) / 150, 1.15)); return d > 60 ? b : lerp(b, -1.1, sm(.5, -1, pd(x, z))); });
      W.liquid = (x, z) => pd(x, z) < .4 ? WY : null;
      const r = rng(29), w = s('wood'), st = s('stone'), rf = s('roof'), pl = s('planks'), g = s('glow'), RED = [1.35, .2, .1], INK = [.12, .1, .1], TZ = -18.34;
      // Torii : il guide la cible
      for (const q of [-1, 1]) { w.T = tr(q * 1.38, 0, TZ); lathe(w, [[.15, 0], [.145, 3], [.13, 6.1]], 20, RED, [2, .4]); lathe(w, [[.18, 0], [.18, .5], [.15, .52]], 20, INK, [2, .6]); w.T = st.T = null; st.T = tr(q * 1.38, 0, TZ); lathe(st, [[.36, -.2], [.36, .1], [.27, .16], [0, .16]], 18, [1, 1, 1], [2, .5]); st.T = null; W.cyls.push([q * 1.38, TZ, .15, 0, 6.1]); }
      box(w, 0, 5.42, TZ, 1.95, .12, .075, { c: RED }); box(w, 0, 5.75, TZ, .13, .22, .06, { c: INK }); for (let i = 0; i < 12; i++) { const a = (i - 6) / 6, b = (i - 5) / 6, y = (u) => 6.2 + Math.pow(Math.abs(u), 2.6) * .26; beam(w, [a * 2.3, y(a) - .16, TZ], [b * 2.3, y(b) - .16, TZ], .11, .11, { c: RED, e: 0 }); beam(w, [a * 2.5, y(a) + .02, TZ], [b * 2.5, y(b) + .02, TZ], .08, .17, { c: INK, e: 0 }); } W.boxes.push([0, 5.42, TZ, 1.95, .12, .08, 0], [0, 6.15, TZ, 2.45, .25, .17, 0]);
      for (let i = 0; i < 5; i++) { const x = (i - 2) * .56; if (Math.abs(x) > .3) face(s('flag'), [0, 0, 1], [[x - .09, 5.3, TZ + .12], [x + .09, 5.3, TZ + .12], [x + .09, 4.92, TZ + .15], [x - .09, 4.92, TZ + .15]], [[.02, .5], [.04, .5], [.04, .46], [.02, .46]], [5, 5.4, 5], [0, 0, .12, .12]); }
      // Lanternes de pierre
      const lamps = []; const toro = (x, z, k = 1) => { const y = W.ground(x, z); st.T = chain(tr(x, y, z), sc(k)); lathe(st, [[.34, -.1], [.34, .12], [.16, .2], [.13, .85], [.28, .98], [.3, 1.08], [.2, 1.1]], 6, [1.1, 1.08, 1.02], [2, .6]); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .785; box(st, Math.cos(a) * .2, 1.27, Math.sin(a) * .2, .045, .17, .045, { c: [1.1, 1.08, 1.02] }); } lathe(st, [[.2, 1.43], [.5, 1.45], [.46, 1.55], [.16, 1.76], [.1, 1.78], [.11, 1.9], [0, 2.02]], 6, [1, 1, .94], [2, .6]); st.T = null; g.T = chain(tr(x, y, z), sc(k)); box(g, 0, 1.27, 0, .12, .13, .12, { e: 0, c: [6, 3.4, 1.3] }); g.T = null; lamps.push([x, y + 1.27 * k, z]); W.cyls.push([x, z, .3 * k, y, y + 2 * k]); };
      toro(-2.9, -7.6); toro(3, -10.4); toro(3.4, -18.6, 1.1); toro(-3, -19.6, .95);
      // Pont rouge arqué sur l'étang, pas japonais
      const bx = (u) => [lerp(-10.6, -3.2, u), .12 + Math.sin(u * Math.PI) * 1.05, -13.6]; for (let i = 0; i < 26; i++) { const p = bx((i + .5) / 26), a = Math.cos((i + .5) / 26 * Math.PI) * 1.05 * Math.PI / 7.4; w.T = chain(tr(...p), rz(Math.atan(a))); box(w, 0, 0, 0, .135, .03, .62, { c: [.8, .5, .36], g: 2 }); w.T = null; }
      for (const q of [-.62, .62]) { for (let i = 0; i < 14; i++) { const a = bx(i / 14), b = bx((i + 1) / 14); for (const [h, t] of [[-.1, .07], [.45, .03], [.8, .045]]) beam(w, [a[0], a[1] + h, a[2] + q], [b[0], b[1] + h, b[2] + q], t, t, { c: RED, e: 0 }); } for (let i = 0; i <= 7; i++) { const a = bx(i / 7); box(w, a[0], a[1] + .4, a[2] + q, .05, .5, .05, { c: RED }); box(w, a[0], a[1] + .93, a[2] + q, .065, .04, .065, { c: INK }); } } W.boxes.push([-6.9, .85, -13.6, 2.6, .7, .66, 0]);
      for (let i = 0; i < 7; i++) { st.T = chain(tr(3.9 + Math.sin(i * 1.1) * .5, 0, -3.6 - i * 1.5), ry(i)); lathe(st, [[.46, -.1], [.45, .05], [.38, .075], [0, .08]], 9, [1.05, 1.04, 1], [1.6, .7]); st.T = null; }
      // Mur d'enceinte et pagode
      for (const [x0, x1] of [[-21, -12.5], [-12.5, -1.4], [4.6, 13], [13, 21]]) { const cx = (x0 + x1) / 2, h = (x1 - x0) / 2, z = -32 - Math.abs(cx) * .05, y = W.ground(cx, z) * .5; box(st, cx, y + .2, z, h, .6, .28, { s: [.5, .5], e: .02 }); box(pl, cx, y + 1.5, z, h, .85, .2, { c: [2.6, 2.5, 2.2], e: 0, s: [.01, .01] }); for (let i = 0; i <= 4; i++) box(w, lerp(x0, x1, i / 4), y + 1.5, z, .08, .86, .23, { c: DARK }); for (const q of [-1, 1]) { rf.T = chain(tr(cx, y + 2.62, z), rx(q * .5), tr(0, 0, q * .34)); box(rf, 0, 0, 0, h + .15, .05, .4, { c: [.35, .4, .46], s: [.7, .7], g: 2 }); rf.T = null; } W.boxes.push([cx, y + 1.2, z, h, 1.6, .3, 0]); }
      const pgx = -15, pgz = -55, py = W.ground(pgx, pgz) - .5; for (let i = 0; i < 5; i++) { const k = 1 - i * .13, y = py + i * 3.1; box(pl, pgx, y + 1.6, pgz, 2.6 * k, 1.3, 2.6 * k, { c: [2, 1.8, 1.5], e: 0, s: [.2, .2] }); for (const a of [-1, 0, 1]) for (const q of [-1, 1]) box(w, pgx + a * 2.6 * k, y + 1.6, pgz + q * 2.62 * k, .13, 1.35, .13, { c: RED }); box(w, pgx, y + .5, pgz, 3 * k, .08, 3 * k, { c: RED }); surf(rf, 32, 5, (a, j) => { const t = (a / 32 * 4) % 4, sd = Math.floor(t), u = (t - sd) * 2 - 1, v = j / 5, R = lerp(4.9, 2.2, v) * k, e = Math.pow(Math.abs(u), 3) * (1 - v) * .65, p = [[u, 1], [1, -u], [-u, -1], [-1, u]][sd]; return [pgx + p[0] * R, y + 3 + v * v * 1.1 + e + v * .25, pgz + p[1] * R]; }, { wrap: true, sg: 1, uv: (a, j) => [a / 32 * 10, j / 5 * 1.6], c: [.36, .4, .46] }); } w.T = tr(pgx, py + 16.6, pgz); lathe(w, [[.3, 0], [.12, .5], [.3, .8], [.1, 1.1], [.22, 1.5], [.06, 1.8], [0, 3.4]], 10, BRASS); w.T = null;
      const rk = s('rock'); for (let i = 0, n = 0; i < 1500 && n < 92; i++) { const x = -12 + r() * 23, z = -4.5 - r() * 25, d = pd(x, z); if (Math.abs(d - .25) > .16 || (Math.abs(x) < 1.9 && z > -20.4)) continue; n++; const k = .22 + r() * .42; rockMesh(rk, x, WY + .02, z, k, n); if (k > .35) W.cyls.push([x, z, k * .7, -1, WY + k * .55]); }
      const gnd = B(), hill = B(), wt = B(), lil = s('cloth'); for (let i = 0; i < 260; i++) { const x = -12 + r() * 23, z = -5 - r() * 24; if (pd(x, z) > -.55 || fb(x * .5, z * .5, 2) < .46) continue; const R = .13 + r() * .17, a0 = r() * TAU, y = WY + .012 + r() * .006; surf(lil, 14, 1, (a, j) => { const a1 = a0 + a / 14 * 5.8; return [x + Math.cos(a1) * R * j, y + j * .004, z + Math.sin(a1) * R * j]; }, { n: () => [0, 1, 0], c: [.16, .42, .12] }); if (r() < .24) for (let k = 0; k < 8; k++) { const a = k / 8 * TAU, c = Math.cos(a), q = Math.sin(a); face(lil, norm([c, 1, q]), [[x, y + .02, z], [x + c * .06 - q * .03, y + .06, z + q * .06 + c * .03], [x + c * .11, y + .11, z + q * .11], [x + c * .06 + q * .03, y + .06, z + q * .06 - c * .03]], [[0, 0], [.1, 0], [.1, .1], [0, .1]], [1.9, .75, 1.05]); } }
      surf(wt, 40, 40, (i, j) => [lerp(-13, 12, i / 40), WY, lerp(-4, -31, j / 40)], { n: () => [0, 1, 0], c: [.05, .12, .09], a: (i, j, p) => sm(-.1, .35, pd(p[0], p[2])) * .25 });
      const cher = [], pin = [], bam = [], bush = [], grass = [], dist = [], fw = [], CH = () => { const k = .85 + r() * .35; return [8.6 * k, 1.75 * k, 8.2 * k]; };
      for (const [x, z, h] of [[6.2, -8.5, 5.4], [-11.8, -21.5, 7], [7.6, -17.2, 6.4], [-5.6, -28.4, 6.4], [9.4, -28.6, 7], [-13.6, -8, 6], [2.6, -30.4, 5.6], [13, -14, 6.6]]) { cher.push([x, W.ground(x, z) - .1, z, h, r() * TAU, ...CH()]); if (z > -34) W.cyls.push([x, z, h * .03, 0, h * .4]); }
      for (let i = 0; i < 24; i++) { const x = (r() * 2 - 1) * 46, z = -37 - r() * 28; if (Math.hypot(x - pgx, z - pgz) > 8) (r() < .35 ? cher : pin).push([x, W.ground(x, z) - .1, z, 6 + r() * 5, r() * TAU, ...(r() < .35 ? CH() : [.9, 1, .8])]); } for (const q of cher) if (q[2] < -36 && q[5] < 2) q.splice(5, 3, ...CH());
      for (let i = 0; i < 95; i++) { const q = r() < .62 ? 1 : -1, x = q * (q > 0 ? 8.4 + r() * 7 : 14 + r() * 7), z = -9 - r() * 22; if (q > 0 && Math.abs(z + 17) < 2.4 && x < 10) continue; bam.push([x, W.ground(x, z) - .05, z, 5.5 + r() * 4, r() * TAU, .85 + r() * .4, .95 + r() * .2, .8]); }
      for (let i = 0; i < 60; i++) { const x = (r() * 2 - 1) * 14, z = -4 - r() * 26; if (Math.abs(x) < 3.6 && z > -22 || pd(x, z) < .7) continue; bush.push([x, W.ground(x, z) - .04, z, .5 + r() * .8, r() * TAU, ...(r() < .4 ? [9, 1.5, 4.5] : [1.1, 1.3, .8])]); }
      for (let i = 0; i < 7200; i++) { const x = (r() < .5 ? -1 : 1) * (2.5 + Math.pow(r(), 1.3) * 11), z = -2.6 - Math.pow(r(), 1.2) * 29; if (pd(x, z) < .3) continue; grass.push([x, W.ground(x, z) - .01, z, .05 + r() * .07, r() * TAU, .8 + r() * .3, 1.05 + r() * .2, .7]); } shuffle(grass, r);
      far(dist, r, 620, 80, 280, W, 9, 16, 1.35, (q) => { const k = .8 + q() * .4; return q() < .22 ? [k * 5, k * 1.5, k * 4.6] : [k, k * 1.05, k]; });
      polar(gnd, 1, 92, 70, 150, W.ground, (p) => Math.abs(p[0]) < 2.4 ? [1.5, 1.5, 1.5] : [.85, 1.12, .75], (x, z) => Math.max(sm(2.5, 2.25, Math.abs(x)) * sm(-21.5, -20.5, z), sm(.5, .1, pd(x, z))), 1);
      polar(hill, 90, 900, 34, 160, W.ground, (p, n) => { const sn = sm(92, 135, p[1] + fb(p[0] * .03, p[2] * .03) * 46); return [0, 1, 2].map((k) => lerp(lerp([.3, .42, .26][k], [.55, .58, .78][k], sm(20, 80, p[1])), [2.2, 2.2, 2.4][k], sn)); }, null, .012);
      const rp = B(); for (const x of [-.34, .34]) tube(rp, [[x, 0, 0], [x, 1, 0]], .012, 7, [.95, .8, .5], [1, 14]);
      return finish(W, s, {
        light: { dir: norm([.46, .6, .62]), sun: [2.6, 2.15, 1.75], sky: [.4, .45, .6], ground: [.17, .17, .13], zenith: [.16, .34, .68], mid: [.46, .58, .84], fogC: [.88, .78, .82], fogS: [1.1, .9, .84], fog: .0038, cloud: [1.25, 1.12, 1.15], clouds: [1, 5.2, 9.5, .46] }, lane: [0, 0, 1],
        veg: [[oak(7), cher, 9], [pine(4), pin, 0], [bamboo(5), bam, 70], [oak(9, true), bush]], grass, tuft: tuft(2, 6, [.07, .14, .04], [.3, .52, .16]), dist, gnd, hill, tex1: 'grass', tex2: 'dirt', lamps, water: { y: WY, mesh: wt, tint: [1, 1, 1] }, dust: [.8, .76, .68],
        extra: [{ list: [{ mesh: rp, tex: 'cloth', rough: .9, nrm: .8 }], M: (t, c) => chain(tr(c[0], c[1] + .8, c[2] - .13), sy(5.36 - c[1] - .8)) }],
        motes: { n: 330, size: .034, c: [1, .72, .82, .95], vel: [.55, -.42, .2], box: [18, 7, 22] },
      });
    },
    // Map 6 : sous-bois, cible sur un câble qui passe derrière les troncs
    forest() {
      const s = S(), W = world((x, z) => { const q = Math.abs(x); return sm(2.4, 9, q) * (fb(x * .18 + 12, z * .18 + 31, 3) - .18) * 1.5 + sm(26, 60, -z) * 3 * fb(x * .05, z * .05, 2) + sm(60, 200, Math.hypot(x, z)) * 22 * fb(x * .012, z * .012, 3); });
      const r = rng(41), w = s('wood'), bk = s('bark'), m = s('metal'), leaf = B(), TK = [];
      const trunk = (x, z, R, h, k = 1) => { const y = W.ground(x, z), sd = x * 3.1 + z * 1.7; surf(bk, 26, 20, (i, j) => { const a = i / 26 * TAU, v = Math.pow(j / 20, 1.5), fl = 1 + 1.25 * Math.exp(-v * h * 2.6) * (.55 + .75 * Math.abs(Math.sin(a * 2.5 + sd))), q = R * fl * lerp(1, .62, v) * (.93 + .14 * vn(a * 3 + sd + 40, v * h * .6 + 9)); return [x + Math.cos(a) * q + Math.sin(v * 3 + sd) * .16 * v * k, y - .12 + v * h, z + Math.sin(a) * q]; }, { wrap: true, sg: -1, uv: (i, j) => [i / 26 * Math.max(1, Math.round(R * 5)), Math.pow(j / 20, 1.5) * h * .34], c: (i, j) => { const mo = sm(.35, 0, j / 20) * (Math.cos(i / 26 * TAU + sd) * .5 + .5); return [lerp(.82, .4, mo), lerp(.74, .62, mo), lerp(.66, .24, mo)]; } }); W.cyls.push([x, z, R, y - .2, h]); TK.push([x, z, R]); };
      trunk(-4.7, -21.5, .4, 15); trunk(4.7, -21.5, .4, 15); trunk(-1.4, -16.6, .23, 13); trunk(1.52, -18, .25, 14);   // deux arbres porteurs, deux arbres devant la cible
      for (const [x, z, R] of [[-3.6, -10.4, .34], [4.1, -12.2, .38], [-5.8, -15.2, .46], [6.4, -17.6, .44], [-3.3, -25.6, .36], [3, -26.4, .4], [-7.6, -8.4, .5], [7.8, -8, .48], [.4, -29.5, .42], [-8.4, -21, .44], [9, -24, .5], [-5.6, -30, .42], [6.2, -31, .44], [-10.4, -14, .5], [11, -14.5, .5], [-1.9, -34, .4], [3.4, -36, .42]]) trunk(x, z, R, 13 + r() * 5);
      for (const z of [-21.42, -21.58]) tube(m, [[-4.5, 3.42, z], [4.5, 3.42, z]], .011, 6, IRON, [1, 4]); for (const q of [-1, 1]) for (const y of [3.36, 3.48]) { m.T = tr(q * 4.7, y, -21.5); lathe(m, [[.43, -.03], [.45, 0], [.43, .03]], 20, IRON); m.T = null; } W.boxes.push([0, 3.42, -21.5, 4.4, .015, .09, 0]);
      // Rameau pendant devant la cible, tronc couché, souche, champignons
      tube(bk, [[-1.4, 3.5, -16.6], [-.9, 3.36, -16.2], [-.3, 3.14, -15.95], [.3, 2.82, -15.9]], (k) => lerp(.05, .012, k), 7, [.8, .72, .62], [1, 3]); for (let i = 0; i < 34; i++) { const t = r(), o = [lerp(-1.1, .36, t), lerp(3.38, 2.78, t) - r() * .34, -16 + (r() - .5) * .5], a = r() * TAU, l = .17 + r() * .1; card(leaf, 'leaf', [o[0] - Math.cos(a) * l, o[1], o[2] - Math.sin(a) * l], [Math.cos(a) * l * 2, 0, Math.sin(a) * l * 2], [0, l, 0], norm([Math.sin(a), .7, -Math.cos(a)]), [1.2, 1.35, .7], .05); }
      bk.T = chain(tr(5.2, .28, -6.8), ry(.5), rz(Math.PI / 2)); surf(bk, 22, 16, (i, j) => { const a = i / 22 * TAU, q = .34 * (.92 + .16 * vn(a * 3 + 9, j * .5)); return [Math.cos(a) * q, (j / 16 - .5) * 4.6, Math.sin(a) * q]; }, { wrap: true, sg: -1, uv: (i, j) => [i / 11, j / 11], c: (i) => Math.cos(i / 22 * TAU) > .2 ? [.42, .64, .26] : [.8, .7, .6] }); w.T = bk.T; for (const q of [-2.29, 2.29]) lathe(w, [[.33, q], [.16, q + Math.sign(q) * .01], [0, q + Math.sign(q) * .01]], 20, [1, .84, .6], [2, 2]); w.T = bk.T = null; W.boxes.push([5.2, .3, -6.8, 2.3, .33, .33, .5]);
      for (const [x, z, R] of [[-2.9, -6.4, .34], [3, -15.4, .3]]) { const y = W.ground(x, z); bk.T = w.T = tr(x, y, z); lathe(bk, [[R * 1.45, -.1], [R * 1.1, .12], [R, .42]], 20, [.7, .66, .54], [3, 1.6]); lathe(w, [[R, .42], [R * .5, .425], [0, .425]], 20, [1, .85, .62], [2, 2]); bk.T = w.T = null; W.cyls.push([x, z, R, y, y + .42]); }
      const cl = s('cloth'); for (let i = 0; i < 46; i++) { const c = TK[i % TK.length], a = r() * TAU, d = c[2] * 1.9 + r() * .5, x = c[0] + Math.cos(a) * d, z = c[1] + Math.sin(a) * d, y = W.ground(x, z), k = .05 + r() * .07, red = r() < .45; cl.T = chain(tr(x, y, z), rx((r() - .5) * .3), sc(k)); lathe(cl, [[.26, 0], [.2, .9]], 8, [1.3, 1.25, 1.1]); lathe(cl, [[.2, .82], [1, .78], [.92, 1.12], [.5, 1.42], [0, 1.52]], 12, red ? [1.1, .12, .06] : [.9, .6, .32]); cl.T = null; }
      const ferns = [], bush = [], pines = [], oaks = [], grass = [], dist = []; const clear = (x, z, d) => TK.every((c) => Math.hypot(x - c[0], z - c[1]) > c[2] + d);
      for (let i = 0; i < 560; i++) { const x = (r() < .5 ? -1 : 1) * (2.1 + Math.pow(r(), 1.2) * 13), z = -4 - r() * 34; if (clear(x, z, .25)) ferns.push([x, W.ground(x, z) - .03, z, .8 + r() * .9, r() * TAU, .8 + r() * .7, 1 + r() * .5, .7]); }
      for (const [x, z, k] of [[-1.9, -15.2, .95], [-.75, -17.4, .7], [1.1, -16.4, .78], [2.2, -17, .95], [-.2, -18.6, .62]]) ferns.push([x, W.ground(x, z) - .03, z, k, r() * TAU, 1.5, 1.6, .8]);   // fougères au pied de la cible
      for (let i = 0; i < 46; i++) { const x = (r() < .5 ? -1 : 1) * (3.4 + r() * 12), z = -6 - r() * 32; if (clear(x, z, .7)) bush.push([x, W.ground(x, z) - .06, z, .7 + r() * 1.2, r() * TAU, .7, .9, .6]); }
      for (const c of TK.slice().sort((a, b) => Math.abs(b[0]) - Math.abs(a[0]))) if (c[1] < -7) oaks.push([c[0], 4.6 + r() * 1.5, c[1], 11 + r() * 4, r() * TAU, 1.5 + r() * .7, 1.6 + r() * .5, .8]);
      for (let i = 0; i < 62; i++) { const x = (r() * 2 - 1) * 40, z = -30 - r() * 34; pines.push([x, W.ground(x, z) - .2, z, 13 + r() * 9, r() * TAU, .9, 1, .8]); } for (let i = 0; i < 18; i++) { const x = (r() < .5 ? -1 : 1) * (11 + r() * 9), z = -8 - r() * 24; pines.push([x, W.ground(x, z) - .2, z, 10 + r() * 7, r() * TAU, .95, 1, .8]); }
      for (let i = 0; i < 4600; i++) { const x = (r() * 2 - 1) * 11, z = -2.6 - Math.pow(r(), 1.3) * 28; if (fb(x * .5 + 3, z * .5, 2) < .42 || !clear(x, z, .12)) continue; grass.push([x, W.ground(x, z) - .01, z, .07 + r() * .12, r() * TAU, .8 + r() * .5, .95 + r() * .3, .7]); } shuffle(grass, r);
      for (let i = 0; i < 34; i++) { const x = (r() < .5 ? -1 : 1) * (2.2 + r() * 9), z = -4 - r() * 28, k = .18 + r() * .5; rockMesh(s('rock'), x, W.ground(x, z), z, k, i + 5); }
      far(dist, r, 700, 60, 190, W, 15, 24, 1.35, (q) => { const k = .7 + q() * .5; return [k, k * 1.1, k * .8]; });
      const gnd = B(), hill = B(); polar(gnd, 1, 92, 50, 120, W.ground, (p) => Math.abs(p[0]) < 2.2 ? [.82, .78, .66] : [.62, .78, .5], (x, z) => sm(2.2, .6, Math.abs(x)) * .85 + .7 * (fb(x * .35 + 5, z * .35, 3) - .4), 1); polar(hill, 90, 900, 16, 80, W.ground, () => [.2, .32, .14], null, .012);
      return finish(W, s, {
        light: { dir: norm([-.13, .62, .77]), sun: [3.1, 2.6, 1.5], sky: [.3, .4, .31], ground: [.12, .14, .06], zenith: [.25, .42, .42], mid: [.55, .7, .5], fogC: [.46, .6, .4], fogS: [1, 1, .6], fog: .0062, cloud: [1.1, 1.15, .9], clouds: [1, 2, 3, .5], vm: .85 }, lane: [0, 0, 1],
        veg: [[{ t: B(), f: oak(12).f }, oaks, oaks.filter((o) => Math.abs(o[0]) > 7).length], [pine(6), pines, 0], [fern(3), ferns, 0], [{ t: B(), f: leaf }, [[0, 0, 0, 1, 0, 1, 1, 1]]], [oak(9, true), bush]], grass, tuft: tuft(2, 6, [.05, .1, .03], [.28, .44, .13]), dist, gnd, hill, tex1: 'grass', tex2: 'dirt', dust: [.36, .28, .18],
        motes: { n: 190, size: .02, c: [1, 1, .62, .55], vel: [.07, .04, .05], box: [14, 5, 22] },
      });
    },
    // Map 7 : ferme en automne, cible pendue à un portique
    farm() {
      const s = S(), W = world((x, z) => { const q = Math.abs(x), d = Math.hypot(x, z); return sm(8, 22, q) * fb(x * .08 + 2, z * .08 + 5, 3) * 1.6 + sm(40, 130, d) * (fb(x * .014 + 6, z * .014 + 1) * 26 - 7) + sm(160, 600, d) * ridge(x * .0032 + 9.3, z * .0032 + 4.7) * 70; });
      const r = rng(53), w = s('wood'), m = s('metal'), st = s('stone'), pl = s('planks'), rf = s('roof'), cl = s('cloth'), OAK = [.78, .58, .4], PZ = -18.13, RED = [1.15, .2, .12], WH = [1.7, 1.6, 1.45];
      // Portique de la cible
      for (const q of [-1, 1]) { for (const z of [-.95, .95]) { const a = [q * 2.75, -.1, PZ + z], b = [q * 2.5, 4.35, PZ]; beam(w, a, b, .085, .085, { c: OAK }); solid(W.boxes, a, b, .075); } beam(w, [q * 2.68, 1.2, PZ - .7], [q * 2.68, 1.2, PZ + .7], .05, .05, { c: OAK }); beam(w, [q * 2.56, 3.35, PZ], [q * 1.75, 4.25, PZ], .06, .06, { c: OAK }); } box(w, 0, 4.38, PZ, 3, .11, .11, { c: OAK }); W.boxes.push([0, 4.38, PZ, 3, .11, .11, 0]); m.T = tr(0, 4.2, PZ); lathe(m, [[.03, .1], [.05, .02], [.03, -.04], [0, -.05]], 10, IRON); m.T = null;
      // Grange rouge, silo
      const gx = 12.5, gz = -31, T = chain(tr(gx, W.ground(gx, gz) - .2, gz), ry(-.42)); for (const q of [w, pl, rf, st]) q.T = T;
      box(st, 0, .2, 0, 4.1, .4, 3.4, { s: [.5, .5], e: .03 }); box(pl, 0, 2.3, 0, 4, 2, 3.3, { e: 0, g: 1, s: [.5, .5], c: RED });
      for (const q of [-1, 1]) face(pl, [0, 0, q], [[-4, 4.3, q * 3.3], [4, 4.3, q * 3.3], [2.6, 6, q * 3.3], [-2.6, 6, q * 3.3]], [[0, 0], [4, 0], [3.3, .9], [.7, .9]], RED), face(pl, [0, 0, q], [[-2.6, 6, q * 3.3], [2.6, 6, q * 3.3], [0, 7, q * 3.3], [0, 7, q * 3.3]], [[0, 0], [2.6, 0], [1.3, .6], [1.3, .6]], RED);
      for (const q of [-1, 1]) { for (const [a, b] of [[[4.35, 4.02], [2.6, 6.08]], [[2.6, 6.08], [0, 7.1]]]) { const L = Math.hypot(a[0] - b[0], a[1] - b[1]); rf.T = chain(T, tr(q * (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0), rz(-q * Math.atan2(b[1] - a[1], a[0] - b[0]))); box(rf, 0, 0, 0, L / 2 + .04, .06, 3.75, { c: [.5, .44, .42], s: [.5, .5], g: 0 }); } } rf.T = null;
      box(pl, 0, 1.75, 3.33, 1.35, 1.45, .05, { c: [.9, .15, .09], e: 0, g: 1 }); for (const q of [-1, 1]) { box(w, q * 1.4, 1.75, 3.4, .09, 1.55, .05, { c: WH }); beam(w, [q * 1.35, .35, 3.4], [q * .02, 3.15, 3.4], .06, .03, { c: WH }); beam(w, [q * .02, .35, 3.4], [q * 1.35, 3.15, 3.4], .06, .03, { c: WH }); box(w, q * 4, 2.3, 3.32, .1, 2, .06, { c: WH }); } box(w, 0, 3.25, 3.4, 1.5, .09, .05, { c: WH }); box(w, 0, 1.75, 3.4, .07, 1.5, .05, { c: WH }); box(w, 0, 5.3, 3.36, .62, .5, .04, { c: [.06, .04, .03], e: 0 }); for (const [x, y, a, b] of [[0, 5.82, .7, .07], [0, 4.78, .7, .07], [-.66, 5.3, .07, .55], [.66, 5.3, .07, .55]]) box(w, x, y, 3.4, a, b, .05, { c: WH }); for (const q of [w, pl, st]) q.T = null;
      m.T = tr(18.5, -.3, -36); lathe(m, [[1.7, 0], [1.7, 8.5], [1.5, 9.2], [.9, 9.9], [0, 10.2]], 26, [.75, .75, .78], [12, .4]); m.T = null;
      // Moulin : la tour est fixe, les ailes tournent
      const mx = -13, mz = -37, my = W.ground(mx, mz) - .3; st.T = tr(mx, my, mz); lathe(st, [[2.5, 0], [1.75, 7.4], [1.75, 7.5], [0, 7.5]], 26, [1.5, 1.42, 1.28], [6, .4]); st.T = null; rf.T = tr(mx, my + 7.4, mz); lathe(rf, [[2.05, 0], [1.5, 1], [.6, 1.9], [0, 2.2]], 18, [.46, .34, .28], [8, .8]); rf.T = null; box(w, mx + .1, my + 1.1, mz + 2.22, .5, 1.1, .12, { c: DARK }); for (const y of [3.4, 5.4]) box(w, mx + .1, my + y, mz + 2.28 - y * .1, .28, .36, .1, { c: DARK }); beam(w, [mx, my + 7.9, mz], [mx, my + 7.9, mz + 2.5], .13, .13, { c: DARK });
      const bl = B(), sail = B(); for (let i = 0; i < 4; i++) { bl.T = sail.T = rz(i * Math.PI / 2); box(bl, 0, 2.5, 0, .07, 2.5, .05, { c: OAK }); for (let k = 0; k < 8; k++) box(bl, .42, 1.15 + k * .52, .02, .42, .025, .02, { c: OAK }); box(bl, .84, 2.95, .02, .025, 1.9, .02, { c: OAK }); box(sail, .42, 2.95, -.01, .4, 1.85, .006, { c: [1.25, 1.12, .9], e: 0 }); } bl.T = sail.T = null;
      // Épouvantail, charrette, citrouilles, meules
      const ex = -5, ez = -14.5; box(w, ex, 1, ez, .04, 1.1, .04, { c: OAK }); box(w, ex, 1.5, ez, .85, .035, .035, { c: OAK }); cl.T = tr(ex, 0, ez); lathe(cl, [[.3, .78], [.27, 1.1], [.2, 1.55], [.07, 1.66]], 12, [.42, .16, .1]); for (const q of [-1, 1]) { cl.T = chain(tr(ex, 1.5, ez), rz(q * Math.PI / 2)); lathe(cl, [[.1, .12], [.1, .7], [.12, .74]], 9, [.42, .16, .1]); } cl.T = tr(ex, 1.82, ez); lathe(cl, [[0, -.17], [.12, -.12], [.165, .02], [.12, .14], [0, .18]], 14, [1.1, .86, .52]); lathe(cl, [[.34, .1], [.33, .115], [.16, .13], [.13, .34], [0, .37]], 14, [.36, .24, .12]); cl.T = null; W.cyls.push([ex, ez, .22, 0, 2]);
      const pk = (x, z, k, y) => { const b = y === undefined ? W.ground(x, z) : y; cl.T = chain(tr(x, b + .68 * k, z), ry(x * 9), rx((r() - .5) * .3), sc(k)); surf(cl, 40, 14, (i, j) => { const a = i / 40 * TAU, e = (j / 14 - .5) * Math.PI, q = Math.cos(e) * (.88 + .12 * Math.abs(Math.cos(a * 5))); return [Math.cos(a) * q, Math.sin(e) * .74 - .12 * Math.pow(Math.abs(Math.sin(e)), 8) * Math.sign(Math.sin(e)), Math.sin(a) * q]; }, { wrap: true, sg: -1, c: (i) => (Math.abs(Math.cos(i / 40 * TAU * 5)) < .35 ? [.62, .15, .02] : [1.15, .36, .05]) }); tube(cl, [[0, .58, 0], [.03, .78, 0], [.12, .92, .04]], .08, 6, [.3, .34, .12]); cl.T = null; W.cyls.push([x, z, k * .85, b, b + k * 1.3]); };
      for (const [x, z, k] of [[-3.3, -8.6, .3], [-3.8, -9.2, .22], [-3.1, -9.4, .17], [3.7, -11.2, .34], [4.4, -10.8, .24], [4.1, -11.9, .2], [-4.4, -13.9, .24], [-5.5, -14, .3], [5, -22.5, .32], [5.7, -22, .24], [-4.2, -22.6, .28], [3.2, -6.6, .2], [-6.4, -18.4, .34], [6.8, -14.6, .3]]) pk(x, z, k); for (let i = 0; i < 24; i++) pk((r() < .5 ? -1 : 1) * (6.2 + r() * 7), -8 - r() * 22, .16 + r() * .16);
      const wx = 6.4, wz = -18.4; w.T = chain(tr(wx, 0, wz), ry(-.5)); box(w, 0, .82, 0, .75, .05, 1.35, { c: OAK, g: 2 }); for (const q of [-1, 1]) { for (const y of [1.02, 1.28]) box(w, q * .78, y, 0, .03, .09, 1.35, { c: OAK, g: 2 }); beam(w, [q * .35, .7, 1.3], [q * .3, .35, 2.7], .04, .04, { c: OAK }); } w.T = null; W.boxes.push([wx, 1, wz, .8, .4, 1.4, -.5]); for (let i = 0; i < 5; i++) bale(s, W, wx + Math.sin(-.5) * (i % 2 ? .42 : -.42) * (i < 4 ? 1 : 0), 1.16 + (i > 1 ? .5 : 0) + (i > 3 ? .5 : 0), wz + Math.cos(-.5) * (i % 2 ? .6 : -.6) * (i < 4 ? 1 : 0), -.5 + (r() - .5) * .1, .62, .25, .3);
      for (const q of [-1, 1]) { const T2 = chain(tr(wx, 0, wz), ry(-.5), tr(q * .95, .56, 0), rz(Math.PI / 2)); w.T = m.T = T2; lathe(w, [[.48, -.04], [.55, -.04], [.55, .04], [.48, .04], [.48, -.04]], 26, DARK, [6, 2]); lathe(m, [[.55, -.045], [.565, 0], [.55, .045]], 26, IRON); lathe(w, [[0, -.08], [.1, -.08], [.1, .08], [0, .08]], 12, DARK); for (let i = 0; i < 5; i++) { w.T = chain(T2, ry(i * Math.PI / 5)); box(w, 0, 0, 0, .5, .025, .025, { c: OAK, g: 0 }); } w.T = m.T = null; }
      const sw = s('straw'); for (const [x, z, k] of [[-8.6, -24.5, 1], [-10.8, -21.6, .9], [8.4, -24.6, .95], [-9.6, -14, .85]]) { const y = W.ground(x, z); sw.T = chain(tr(x, y + .72 * k, z), ry(x), rz(Math.PI / 2), sc(k)); lathe(sw, [[0, -.62], [.66, -.62], [.75, -.54], [.75, .54], [.66, .62], [0, .62]], 30, [1.05, .92, .68], [5, 1.4]); sw.T = null; W.cyls.push([x, z, .72 * k, y, y + 1.45 * k]); }
      for (let j = 0; j < 3; j++) for (let i = 0; i < 6 - j; i++) bale(s, W, (i - (5 - j) / 2) * 1.14 + (r() - .5) * .06, .28 + j * .56, -22.6 + (r() - .5) * .1, (r() - .5) * .08); barrel(s, W, 4.2, -14.6); barrel(s, W, -4.6, -19.4, .9, .32);
      fence(w, W, [[-6.6, 2], [-6.8, -12]], 1.05, { c: OAK, s: 3 }); fence(w, W, [[6, 2], [6.4, -13]], 1.05, { c: OAK, s: 8 }); sign(s, W, -3.3, -12, 1, .22);
      const oaks = [], corn = [], bush = [], grass = [], dist = [], fw = [], AU = () => { const k = r(), q = .85 + r() * .35; return k < .45 ? [8.4 * q, 1.75 * q, .6 * q] : k < .7 ? [6.2 * q, 2.3 * q, .5 * q] : [5.6 * q, .75 * q, .5 * q]; };
      for (const [x, z, h] of [[-9.8, -18.5, 7.6], [10.6, -21, 7.4], [-6.6, -29, 8], [4.4, -33.5, 8.4], [-19, -30, 10], [20, -27, 9.5], [-15, -17, 8.4], [14.5, -15, 8], [-2, -42, 9.6]]) oaks.push([x, W.ground(x, z) - .1, z, h, r() * TAU, ...AU()]);
      for (let i = 0; i < 52; i++) { const x = (r() * 2 - 1) * 58, z = -44 - r() * 34; if (Math.hypot(x - mx, z - mz) > 8) oaks.push([x, W.ground(x, z) - .15, z, 8 + r() * 5, r() * TAU, ...AU()]); }
      for (let i = 0; i < 15; i++) for (let j = 0; j < 46; j++) { const x = -3 + i * .86 + (r() - .5) * .16 - 7 * (i > 6 ? -1 : 1) * 0, z = -27.5 - j * .34; if (j < 38 && Math.abs(x - 1.6) < 6 && Math.hypot(x - 4.4, z + 33.5) > 1) corn.push([x, W.ground(x, z) - .05, z, 1.9 + r() * .5, r() * TAU, 5.4 + r() * 2, 3 + r() * .5, 1.1]); }
      for (let i = 0; i < 30; i++) { const x = (r() < .5 ? -1 : 1) * (7.4 + r() * 8), z = -6 - r() * 26; bush.push([x, W.ground(x, z) - .06, z, .6 + r() * .8, r() * TAU, ...AU().map((v) => v * .6)]); }
      for (let i = 0; i < 8600; i++) { const z = -2.5 - Math.pow(r(), 1.5) * 30, x = (r() * 2 - 1) * (Math.abs(z) < 24 ? 12 : 16), n = Math.abs(x) < 4.5; grass.push([x, W.ground(x, z) - .01, z, (n ? .05 : .12) + r() * (n ? .06 : .22), r() * TAU, 1 + r() * .4, .9 + r() * .2, .8]); } shuffle(grass, r);
      far(dist, r, 760, 84, 300, W, 11, 18, 1.35, (q) => { const k = .8 + q() * .4, a = q(); return a < .55 ? [7 * k, 1.9 * k, .8 * k] : a < .8 ? [6 * k, 3 * k, 1 * k] : [k, k, k]; });
      const gnd = B(), hill = B(); polar(gnd, 1, 92, 48, 110, W.ground, (p) => Math.hypot(p[0], p[2]) > 34 && fb(p[0] * .05, p[2] * .05, 2) > .45 ? [2.1, 1.5, .7] : [1.3, 1, .6], (x, z) => sm(2, .4, Math.abs(x)) * .62 * sm(-23, -19, z) + .35 * (fb(x * .3, z * .3, 3) - .4), 1);
      polar(hill, 90, 900, 26, 130, W.ground, (p) => { const k = fb(p[0] * .02, p[2] * .02, 3); return k > .46 ? [1.2, .75, .32] : [.75, .32, .12]; }, null, .012);
      return finish(W, s, {
        light: { dir: norm([.6, .46, .62]), sun: [3.1, 2.05, 1.12], sky: [.3, .35, .52], ground: [.2, .14, .07], zenith: [.1, .22, .5], mid: [.42, .5, .68], fogC: [.9, .68, .46], fogS: [1.2, .8, .45], fog: .0034, cloud: [1.3, 1, .78], clouds: [1.1, 1.3, 4.4, .47] }, lane: [0, 0, 1],
        veg: [[oak(12), oaks, 8], [fern(8, 7), corn.map((c) => { c[3] *= 1; return c; }), 0], [oak(9, true), bush]], grass, tuft: tuft(5, 7, [.22, .17, .05], [.78, .58, .2]), dist, gnd, hill, tex1: 'grass', tex2: 'dirt', dust: [.55, .4, .24],
        extra: [{ list: [{ mesh: bl, tex: 'wood', nrm: .8 }, { mesh: sail, tex: 'cloth', nrm: .6, rough: .9 }], M: (t, c, u) => chain(tr(mx, my + 7.9, mz + 2.55), rz(u * .42), sc(1.05)) }],
        motes: { n: 150, size: .04, c: [.95, .42, .1, .9], vel: [.6, -.5, .15], box: [18, 7, 22] },
      });
    },
    // Map 8 : lac de montagne au matin, cible sur un radeau
    lake() {
      const WY = -.35, s = S(), shore = (x, z) => Math.hypot(x / 36, (z + 31) / 33) + (fb(x * .07 + 3, z * .07 + 6, 2) - .4) * .22, W = world((x, z) => { const d = Math.hypot(x, z), b = sm(.93, 1.08, shore(x, z)); return lerp(-2.6, .35 + sm(1, 1.9, shore(x, z)) * fb(x * .05, z * .05, 3) * 6, b) + 3.6 * Math.exp(-((x + 14) * (x + 14) + (z + 18) * (z + 18)) / 26) + 3.1 * Math.exp(-((x - 13) * (x - 13) + (z + 27) * (z + 27)) / 14) + sm(62, 200, d) * fb(x * .012 + 3, z * .012 + 7) * 34 + sm(130, 520, d) * ridge(x * .0043 + 1.2, z * .0043 + 6.4) * 260; });
      W.liquid = () => WY;
      const r = rng(61), w = s('wood'), m = s('metal'), cl = s('cloth'), OAK = [.66, .56, .46];
      // Ponton du tireur
      for (let i = 0; i < 26; i++) box(w, (r() - .5) * .04, -.035, 2.9 - i * .215, 1.55, .03, .1, { c: [.6 + r() * .12, .52 + r() * .08, .44], g: 0 }); for (const x of [-1.3, 1.3]) { beam(w, [x, -.13, 3], [x, -.13, -2.55], .06, .07, { c: OAK }); for (const z of [-2.35, .2, 2.6]) { w.T = tr(x * 1.14, 0, z); lathe(w, [[.1, -2.4], [.1, z < -2 ? .62 : .3], [.085, z < -2 ? .65 : .33], [0, z < -2 ? .66 : .34]], 14, OAK, [2, .6]); w.T = null; if (z < -2) W.cyls.push([x * 1.14, z, .1, -2, .65]); } } W.boxes.push([0, -.06, .2, 1.55, .06, 2.8, 0]); for (const q of [-1, 1]) tube(cl, Array.from({ length: 9 }, (x, i) => { const a = i / 8; return [q * 1.48, .52 - Math.sin(a * Math.PI) * .28, lerp(-2.35, .2, a) ]; }), .016, 7, [.9, .74, .48], [1, 10]);
      // Barque amarrée, cabane sur la presqu'île, rochers
      const hull = (b, k, c) => surf(b, 14, 22, (i, j) => { const u = j / 22 * 2 - 1, a = (i / 14 - .5) * Math.PI * 1.04, wd = Math.pow(1 - Math.pow(Math.abs(u), 2.6), .6) * .56 * k, h = .1 + u * u * .16; return [Math.sin(a) * wd, h + .1 - Math.cos(a) * (.4 * k) * (1 - Math.pow(Math.abs(u), 5) * .7), u * 1.5 * (k < 1 ? .985 : 1)]; }, { sg: k < 1 ? -1 : 1, uv: (i, j) => [i / 14 * 1.4, j / 22 * 1.6], c }); const hb = B(); hull(hb, 1, [.22, .42, .36]); hull(hb, .93, [.8, .62, .44]); for (const z of [-.75, .05, .8]) box(hb, 0, .06, z, .46 - Math.abs(z) * .14, .022, .12, { c: OAK, g: 0 }); for (const q of [-1, 1]) beam(hb, [q * .2, .12, -1.1], [q * .34, .2, 1.1], .022, .022, { c: [.85, .68, .46] });
      hut(s, W, -14.2, -19, .95, { glow: true, roof: [.42, .4, .36], shut: [.2, .34, .36] }); for (let i = 0; i < 44; i++) { const x = (r() * 2 - 1) * 24, z = -4 - r() * 34, y = W.ground(x, z); if (y < -.75 || y > .5) continue; rockMesh(s('rock'), x, y, z, .35 + r() * .9, i + 2); W.cyls.push([x, z, .3, -2, y + .3]); } for (const [x, z, k] of [[5.8, -11.5, .8], [6.6, -12.2, .5], [-5.2, -8.2, .6], [9.2, -19, 1], [-7.4, -24.5, .9], [4.9, -27, .7]]) { rockMesh(s('rock'), x, WY, z, k, k * 30 | 0); W.cyls.push([x, z, k * .7, -2, WY + k * .55]); }
      // Nénuphars, bouées, canards
      for (let i = 0; i < 190; i++) { const c = [[-4.6, -6.6], [5.4, -8.6], [-6.8, -13], [7.4, -15.4], [3.8, -5]][i % 5], x = c[0] + (r() + r() - 1) * 1.9, z = c[1] + (r() + r() - 1) * 1.9, R = .13 + r() * .16, a0 = r() * TAU, y = WY + .014 + r() * .006; if (Math.abs(x) < 1.9 && z > -3) continue; surf(cl, 14, 1, (a, j) => { const q = a0 + a / 14 * 5.8; return [x + Math.cos(q) * R * j, y + j * .004, z + Math.sin(q) * R * j]; }, { n: () => [0, 1, 0], c: [.17, .4, .13] }); if (r() < .2) for (let k = 0; k < 8; k++) { const a = k / 8 * TAU, e = Math.cos(a), q = Math.sin(a); face(cl, norm([e, 1, q]), [[x, y + .02, z], [x + e * .06 - q * .03, y + .06, z + q * .06 + e * .03], [x + e * .11, y + .11, z + q * .11], [x + e * .06 + q * .03, y + .06, z + q * .06 - e * .03]], [[0, 0], [.1, 0], [.1, .1], [0, .1]], [1.7, 1.6, 1.3]); } }
      const bu = B(), dk = B(), ball = (b, x, y, z, a, h, l, c) => surf(b, 16, 10, (i, j) => { const q = i / 16 * TAU, e = (j / 10 - .5) * Math.PI; return [x + Math.cos(q) * Math.cos(e) * a, y + Math.sin(e) * h, z + Math.sin(q) * Math.cos(e) * l]; }, { wrap: true, sg: -1, c }); lathe(bu, [[0, -.2], [.2, -.14], [.26, .02], [.2, .16], [.07, .24], [.06, .5], [0, .51]], 18, [1.1, .2, .1]); lathe(bu, [[.262, -.03], [.264, .02], [.252, .07]], 18, [1.7, 1.65, 1.5]);
      ball(dk, 0, .06, 0, .12, .1, .2, [.5, .38, .26]); ball(dk, 0, .1, .17, .05, .07, .1, [.3, .22, .16]); ball(dk, 0, .21, -.15, .055, .06, .062, [.06, .3, .16]); tube(dk, [[0, .1, -.13], [0, .2, -.15]], .038, 8, [.95, .9, .8]); box(dk, 0, .2, -.225, .02, .008, .035, { c: [1.1, .62, .1], e: 0 });
      const pines = [], grass = [], dist = [], bush = []; for (let i = 0; i < 900 && pines.length < 150; i++) { const a = (r() * 2 - 1) * 1.25, d = 14 + r() * 74, x = Math.sin(a) * d, z = -Math.cos(a) * d, y = W.ground(x, z); if (y < .1 || Math.hypot(x + 14.2, z + 19) < 4.2 || (x < -9 && z > -19 && x > -13)) continue; pines.push([x, y - .15, z, 7 + r() * 7, r() * TAU, .8 + r() * .25, .9 + r() * .2, .85 + r() * .2]); }
      for (let i = 0; i < 24000 && grass.length < 5200; i++) { const x = (r() * 2 - 1) * 26, z = 1 - r() * 48, y = W.ground(x, z); if (y < -.75 || y > 1.4) continue; const rd = y < -.1; if (!rd && r() < .4) continue; grass.push([x, y - .02, z, rd ? .9 + r() * .8 : .2 + r() * .25, r() * TAU, rd ? 1 : .8, rd ? 1 : 1.1, rd ? .7 : .6]); } for (let i = 0; i < 420; i++) { const q = r() < .5 ? -1 : 1, x = q * (2.6 + Math.pow(r(), 1.3) * 4), z = -1.4 - r() * 3.6 - Math.abs(x) * .3; if (fb(x * .8, z * .8, 2) > .45) grass.push([x, WY - .25, z, .75 + r() * .7, r() * TAU, 1, 1, .7]); } shuffle(grass, r);
      far(dist, r, 1200, 72, 300, W, 11, 19, 1.35, (q) => { const k = .7 + q() * .35; return [k * .85, k * .95, k]; }); const keep = dist.filter((d) => d[1] > -.4); dist.length = 0; dist.push(...keep);
      const gnd = B(), hill = B(), wt = B(); polar(gnd, 1, 92, 56, 140, W.ground, () => [.85, .95, .75], (x, z) => sm(.35, -.2, W.ground(x, z)), 1); polar(hill, 90, 900, 34, 170, W.ground, (p, n) => { const f = sm(70, 26, p[1]) * sm(.5, .8, n[1]), sn = sm(88, 136, p[1] + fb(p[0] * .02, p[2] * .02) * 50) * sm(.42, .68, n[1]); return [0, 1, 2].map((k) => lerp(lerp([.5, .54, .62][k], [.13, .22, .13][k], f), [2, 2.2, 2.5][k], sn)); }, null, .012);
      surf(wt, 120, 60, (i, j) => { const q = .6 * Math.pow(92 / .6, j / 60), t = (i / 120 * 2 - 1) * 1.8; return [Math.sin(t) * q, WY, -Math.cos(t) * q]; }, { n: () => [0, 1, 0], c: [.035, .1, .12], a: (i, j, p) => sm(-.9, -.3, W.ground(p[0], p[2])) * .55 });
      return finish(W, s, {
        light: { dir: norm([.62, .42, .55]), sun: [2.7, 2, 1.45], sky: [.34, .42, .6], ground: [.1, .14, .14], zenith: [.1, .24, .52], mid: [.36, .5, .76], fogC: [.78, .74, .78], fogS: [1.15, .86, .66], fog: .0034, cloud: [1.25, 1, .9], clouds: [1, 6.2, 1.4, .45] }, lane: [0, 0, 1],
        veg: [[pine(4), pines, 0]], grass, tuft: tuft(5, 11, [.08, .11, .04], [.42, .46, .18], .36), dist, gnd, hill, tex1: 'grass', tex2: 'dirt', water: { y: WY, mesh: wt, tint: [1, 1, 1] }, dust: [.4, .42, .24],
        extra: [{ list: [{ mesh: hb, tex: 'wood', nrm: .7, rough: .7 }], M: (t, c, u) => chain(tr(3.7, WY + .02 + Math.sin(u * 1.1) * .03, -5.4), ry(.7), rz(Math.sin(u * .9) * .03), rx(Math.sin(u * .7) * .015)) }, { list: [{ mesh: bu, tex: 'cloth', rough: .5, nrm: 0 }], M: (t, c, u) => [[-3.3, -12], [3.3, -12], [-3.6, -22], [3.6, -22]].map((p, i) => chain(tr(p[0], WY + .05 + Math.sin(u * 1.6 + i * 2) * .04, p[1]), rz(Math.sin(u * 1.2 + i) * .13), rx(Math.sin(u * 1.4 + i * 3) * .1))) }, { list: [{ mesh: dk, tex: 'cloth', rough: .8, nrm: .3 }], M: (t, c, u) => [0, 1, 2, 3].map((i) => { const a = u * .06 + i * .13, x = -5.6 + Math.cos(a) * 2.4, z = -16 + Math.sin(a) * 4; return chain(tr(x, WY + .01 + Math.sin(u * 2 + i) * .01, z), ry(Math.atan2(Math.sin(a) * 2.4, -Math.cos(a) * 4)), sc(i ? .8 : 1.25)); }) }],
        motes: { n: 70, size: .016, c: [1, .95, .8, .4], vel: [.1, .02, .04], box: [14, 3, 18] },
      });
    },
    // Map 9 : temple en ruine au bord de la mer, boucliers mobiles devant la cible
    ruins() {
      const s = S(), W = world((x, z) => { const d = Math.hypot(x, z), q = Math.abs(x), e = sm(35, 56, -z + q * .3); return lerp(sm(6.5, 16, q) * fb(x * .11 + 8, z * .11 + 3, 3) * 1.7 * sm(44, 30, -z), -9, e) + sm(330, 480, d) * sm(.42, .72, fb(x * .0034 + 4.3, z * .0034 + 1.6, 3)) * 74 * (.45 + ridge(x * .007, z * .007)); });
      const r = rng(71), st = s('marble'), w = s('wood'), m = s('metal'), U = { s: [.4, .4], e: .02 }, MB = [.8, .77, .7], SEA = -4.5;
      const drum = (x, y, z, R, h, T) => { st.T = T || tr(x, y, z); const n = 40; surf(st, n * 2, 1, (i, j) => { const a = i / (n * 2) * TAU, q = R * (j ? .985 : 1) * (1 - .07 * Math.abs(Math.sin(a * 10))); return [Math.cos(a) * q, j * h, Math.sin(a) * q]; }, { wrap: true, sg: -1, uv: (i, j) => [i / 80 * 3, j * h * .5 + y * .37], c: (i) => (i % 8 < 4 ? MB : MB.map((v) => v * .86)) }); for (const j of [0, 1]) surf(st, 40, 1, (i, k) => [Math.cos(i / 40 * TAU) * R * .97 * k, j * h, Math.sin(i / 40 * TAU) * R * .97 * k], { wrap: true, n: () => [0, j ? 1 : -1, 0], uv: (i, k, p) => [p[0], p[2]], c: MB }); st.T = null; };
      const column = (x, z, h, cap = true) => { const y = W.ground(x, z) - .05, R = .42; box(st, x, y + .12, z, .62, .14, .62, Object.assign({ c: MB }, U)); for (let k = 0, q = y + .26; q < y + h - .01; k++) { const H = Math.min(1.05, y + h - q); drum(x, q, z, R * (1 - .17 * (q - y) / 5.4), H - .012); q += H; } if (cap) { st.T = tr(x, y + h, z); lathe(st, [[.35, 0], [.38, .06], [.56, .26], [.58, .3]], 30, MB, [3, 1]); st.T = null; box(st, x, y + h + .38, z, .62, .09, .62, Object.assign({ c: MB }, U)); } W.cyls.push([x, z, R * .95, y, y + h]); };
      // Portique du temple au fond, colonnes brisées sur les côtés
      for (let k = 0; k < 3; k++) { box(st, 0, .12 + k * .24, -30.6, 8.6 - k * .4, .13, 3.4 - k * .4, Object.assign({ c: MB, g: 0 }, U)); W.boxes.push([0, .12 + k * .24, -30.6, 8.6 - k * .4, .13, 3.4 - k * .4, 0]); } const yb = .74; for (let i = 0; i < 6; i++) { const x = (i - 2.5) * 2.75, h = i === 4 ? 2.3 : 5.1; st.T = null; for (let k = 0, q = yb; q < yb + h - .01; k++) { const H = Math.min(1.05, yb + h - q); drum(x, q, -29, .46 * (1 - .17 * (q - yb) / 5.2), H - .012); q += H; } if (i !== 4) { st.T = tr(x, yb + h, -29); lathe(st, [[.38, 0], [.41, .06], [.6, .26], [.62, .3]], 30, MB, [3, 1]); st.T = null; box(st, x, yb + h + .38, -29, .66, .09, .66, Object.assign({ c: MB }, U)); } W.cyls.push([x, -29, .43, yb, yb + h]); }
      box(st, -2.75, 6.6, -29, 4.8, .34, .55, Object.assign({ c: MB, g: 0 }, U)); box(st, -2.75, 7.15, -29, 4.8, .24, .5, Object.assign({ c: [1.1, 1.04, .92], g: 0 }, U)); for (let i = 0; i < 12; i++) box(st, -7.3 + i * .83, 7.15, -28.47, .16, .22, .04, Object.assign({ c: MB }, U)); box(st, -2.75, 7.48, -29, 4.95, .1, .68, Object.assign({ c: MB, g: 0 }, U)); for (const n of [1, -1]) face(st, [0, 0, n], [[-7.6, 7.58, -29 + n * .4], [1.4, 7.58, -29 + n * .4], [.2, 8.1, -29 + n * .4], [-2.9, 9.3, -29 + n * .4]], [[0, 0], [3.6, 0], [3.2, .3], [1.9, .8]], MB); for (const [a, b] of [[[-7.8, 7.6], [-2.9, 9.45]], [[-2.9, 9.45], [.4, 8.15]]]) beam(st, [a[0], a[1], -29], [b[0], b[1], -29], .1, .62, Object.assign({ c: MB }, U)); W.boxes.push([-2.75, 7, -29, 4.8, .75, .55, 0]);
      for (const [x, z, h, c] of [[-4.4, -9, 4.6, true], [4.6, -8.2, 2.1, false], [-4.6, -15.2, 1.3, false], [4.7, -14.8, 4.9, true], [-4.8, -22.4, 3.2, false], [4.9, -22.6, 1.7, false]]) column(x, z, h, c);
      for (const [x, z, a, n] of [[6.6, -11, .6, 3], [-6.8, -19, -.5, 4], [-3.4, -25.2, 1.35, 2]]) for (let i = 0; i < n; i++) { const y = W.ground(x, z) + .36, px = x + Math.cos(a) * (i * 1.14), pz = z - Math.sin(a) * (i * 1.14); drum(0, 0, 0, .4, 1, chain(tr(px, y, pz), ry(a), rz(-Math.PI / 2 + (i % 2) * .05), ry(i))); W.boxes.push([px + Math.cos(a) * .5, y, pz - Math.sin(a) * .5, .5, .36, .36, a]); }
      for (let i = 0; i < 30; i++) { const q = r() < .5 ? -1 : 1, x = q * (3 + r() * 6), z = -5 - r() * 22, k = .1 + r() * .24; st.T = chain(tr(x, W.ground(x, z) + k * .5, z), ry(r() * 3), rx((r() - .5) * .7), rz((r() - .5) * .7)); box(st, 0, 0, 0, k * 1.5, k * .8, k, Object.assign({ c: MB }, U, { e: k * .12 })); st.T = null; if (Math.abs(x) < 4.5) W.cyls.push([x, z, k, 0, k * 1.2]); }
      for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) { const x = (j - 1) * 1.42, z = -3.4 - i * 1.42; if (r() < .16) continue; st.T = chain(tr(x, -.06 + r() * .025, z), ry((r() - .5) * .05)); box(st, 0, 0, 0, .68, .07, .68, Object.assign({ c: ((k) => MB.map((v) => v * k))(.72 + r() * .28), g: 0 }, U)); st.T = null; }
      // Potences des boucliers, mur de repos des flèches
      for (const [z, h, x0] of [[-16.6, 3.4, 2.35], [-18, 4.6, 2.85]]) { for (const q of [-1, 1]) { box(w, q * x0, h / 2, z, .085, h / 2 + .15, .085, { c: [.6, .44, .32] }); W.boxes.push([q * x0, h / 2, z, .085, h / 2 + .15, .085, 0]); beam(w, [q * x0, h - .7, z], [q * (x0 - .6), h, z], .05, .05, { c: [.6, .44, .32] }); beam(w, [q * x0, .02, z - .6], [q * x0, .75, z], .05, .05, { c: [.6, .44, .32] }); } box(w, 0, h + .06, z, x0 + .25, .075, .075, { c: [.6, .44, .32] }); W.boxes.push([0, h + .06, z, x0 + .25, .075, .075, 0]); }
      for (let j = 0; j < 3; j++) for (let i = 0; i < 5 - j; i++) bale(s, W, (i - (4 - j) / 2) * 1.14 + (r() - .5) * .06, .28 + j * .56, -23.8 + (r() - .5) * .1, (r() - .5) * .08);
      const amph = (x, z, k, c) => { const b = s('cloth'), y = W.ground(x, z); b.T = chain(tr(x, y, z), sc(k)); lathe(b, [[.1, 0], [.13, .04], [.1, .1], [.3, .5], [.34, .78], [.24, 1.02], [.1, 1.14], [.09, 1.3], [.15, 1.36], [.11, 1.36], [0, 1.2]], 22, c, [5, 4]); for (const q of [-1, 1]) tube(b, [[q * .09, 1.26, 0], [q * .25, 1.24, 0], [q * .29, 1.08, 0], [q * .24, .98, 0]], .025, 7, c); b.T = null; W.cyls.push([x, z, .32 * k, y, y + 1.3 * k]); }; amph(-3.6, -10.6, .9, [1.1, .45, .22]); amph(-3.1, -11.2, .7, [.95, .38, .18]); amph(3.7, -13.2, .95, [1.1, .45, .22]); amph(3.6, -21.6, .8, [1, .42, .2]);
      const fire = []; for (const [x, z] of [[-3.5, -20.6], [3.4, -19.6]]) { m.T = tr(x, 0, z); lathe(m, [[.28, 0], [.05, .08], [.04, 1], [.12, 1.06], [.32, 1.24], [.3, 1.26], [0, 1.14]], 18, BRASS, [3, 1]); m.T = null; fire.push([x, 1.36, z]); W.cyls.push([x, z, .16, 0, 1.25]); }
      // Boucliers de bronze
      const sh = B(), ch = B(); sh.T = rx(Math.PI / 2); lathe(sh, [[.42, -.03], [.42, .002], [.395, .012], [.37, .002], [.34, -.004], [.2, .03], [.1, .052], [.09, .075], [0, .09]], 44, (i, j) => (j < 4 ? [.9, .6, .24] : [.72, .4, .15]), [6, 5]); lathe(sh, [[.42, -.03], [.2, 0], [0, .02]], 30, [.2, .12, .06]); sh.T = null; for (let i = 0; i < 8; i++) { sh.T = rz(i * Math.PI / 4); face(sh, [0, 0, 1], [[-.028, .12, .06], [.028, .12, .06], [.006, .32, .022], [-.006, .32, .022]], [[0, 0], [.1, 0], [.1, .3], [0, .3]], [1.15, .86, .42]); sh.T = null; } links(ch, 16);
      const DS = M.maps.def('9').discs, cyp = [], ol = [], bush = [], grass = [], dist = [], fw = [];
      for (const [x, z, h] of [[-8.6, -12, 7], [8.8, -17, 8], [-10, -26, 8.6], [10.4, -27, 8.4], [-13, -19, 7.6], [13.6, -12, 7.4], [-15, -31, 9], [16, -33, 9], [-7.4, -33.6, 7.4], [12, -36, 8], [-12, -37, 8.4], [19, -24, 8.6]]) cyp.push([x, W.ground(x, z) - .1, z, h, r() * TAU, 1.4, 1.4, 1.1]); for (const [x, z, h] of [[8, -6.5, 3.8], [-9.4, -7, 4], [-10.6, -31.5, 4.6], [13, -21, 4.4], [8.6, -33, 4]]) ol.push([x, W.ground(x, z) - .05, z, h, r() * TAU, 2.6, 2, 3]);
      for (let i = 0; i < 34; i++) { const x = (r() < .5 ? -1 : 1) * (5.6 + r() * 9), z = -4 - r() * 31; bush.push([x, W.ground(x, z) - .06, z, .4 + r() * .7, r() * TAU, ...(r() < .35 ? [9, 1.3, 5.4] : [1.9, 1.7, 1.5])]); }
      for (let i = 0; i < 6400; i++) { const x = (r() * 2 - 1) * 13, z = -2.6 - Math.pow(r(), 1.3) * 33; if (Math.abs(x) < 2.2 && z > -16 || fb(x * .35, z * .35 + 6, 2) < .36 || (Math.abs(x) < 9 && z < -27)) continue; grass.push([x, W.ground(x, z) - .01, z, .07 + r() * .2, r() * TAU, 1 + r() * .3, 1, .85]); } shuffle(grass, r); for (let i = 0; i < 260; i++) { const x = (r() < .5 ? -1 : 1) * (2.8 + r() * 9), z = -4 - r() * 24; fw.push([x, W.ground(x, z), z, .14 + r() * .1, r() * TAU, ...(r() < .6 ? [2.6, .3, .16] : [2.7, 2.5, 2])]); }
      const gnd = B(), hill = B(), wt = B(); polar(gnd, 1, 92, 50, 120, W.ground, () => [1.65, 1.12, .78], (x, z) => .55 * (fb(x * .3 + 2, z * .3, 3) - .35) + sm(2.4, 1.4, Math.abs(x)) * .4, 1); polar(hill, 90, 900, 36, 170, W.ground, (p) => p[1] < -3 ? [.8, .75, .6] : [.62, .6, .46], null, .012); polar(wt, 34, 900, 26, 70, () => SEA, () => [.012, .15, .3], null, 1);
      return finish(W, s, {
        light: { dir: norm([-.52, .6, .58]), sun: [3.2, 2.7, 2.05], sky: [.36, .46, .68], ground: [.26, .22, .15], zenith: [.05, .2, .58], mid: [.24, .5, .9], fogC: [.66, .78, .9], fogS: [1.05, .94, .76], fog: .0019, cloud: [1.25, 1.2, 1.12], clouds: [1.3, 12, 3.6, .54] }, lane: [0, 0, 1],
        veg: [[cypress(4), cyp], [oak(7), ol], [oak(9, true), bush]], grass, tuft: tuft(5, 7, [.2, .18, .07], [.78, .68, .34]), flowers: fw, dist, gnd, hill, tex1: 'grass', tex2: 'dirt', fire, water: { y: SEA, mesh: wt, tint: [1, 1, 1], far: true, dull: .62 }, dust: [.7, .6, .42],
        extra: [{ list: [{ mesh: sh, tex: 'metal', rough: .34, metal: 1, nrm: .6 }], M: (t) => DS.map((d) => { const p = M.maps.disc(d, t); return tr(p[0], p[1], p[2]); }) }, { list: [{ mesh: ch, tex: 'metal', rough: .5, metal: 1 }], M: (t) => DS.map((d) => { const p = M.maps.disc(d, t); return chain(tr(p[0], p[1] + d.r, p[2] - .01), sy(d.top - p[1] - d.r)); }) }],
        motes: { n: 80, size: .013, c: [1, .95, .8, .4], vel: [.22, .03, .05], box: [14, 4, 18] },
      });
    },
    // Map 10 : forge du volcan, cible enchaînée à un pont roulant
    volcano() {
      const LY = -.5, rv = (x, z) => Math.min(Math.abs(Math.abs(x) - 8.2 - Math.sin(z * .22 + (x > 0 ? 1 : 3)) * 1.5) - 2.3, 31.5 + z + Math.sin(x * .3) * 1.4);
      const s = S(), W = world((x, z) => { const d = Math.hypot(x, z), b = sm(5, 20, Math.abs(x)) * fb(x * .2 + 2, z * .2 + 4, 3) * 2.2 + sm(50, 140, d) * fb(x * .02 + 1, z * .02, 3) * 13 + sm(150, 420, d) * ridge(x * .006 + 3, z * .006 + 5) * 44; return d > 70 ? b : lerp(b, -1.6, sm(.5, -.5, rv(x, z)) * sm(70, 52, d)); });
      W.liquid = (x, z) => rv(x, z) < .6 && Math.hypot(x, z) < 66 ? LY : null;
      const r = rng(83), st = s('stone'), m = s('metal'), rk = s('rock'), U = { s: [.42, .42], e: .03 }, BS = [.34, .3, .3], FE = [.24, .24, .28], DR = [.2, .175, .18];
      // Portique d'acier : deux rails en hauteur, le pont avance, le chariot glisse, les chaînes montent et descendent
      for (const q of [-1, 1]) { for (const z of [-12.6, -19.3, -26]) { const x = q * 4; box(st, x, .3, z, .5, .45, .5, Object.assign({ c: BS }, U)); box(m, x, 2.9, z, .13, 2.4, .13, { c: FE, g: 1 }); for (const y of [.8, 2.9, 4.9]) box(m, x, y, z, .17, .05, .17, { c: BRASS }); beam(m, [x, 4.2, z], [x, 5.1, z - .9], .06, .06, { c: FE }); beam(m, [x, 4.2, z], [x, 5.1, z + .9], .06, .06, { c: FE }); W.boxes.push([x, 2.6, z, .15, 2.7, .15, 0], [x, .3, z, .5, .45, .5, 0]); } box(m, q * 4, 5.3, -19.3, .12, .1, 7.5, { c: FE, g: 2 }); box(m, q * 4, 5.42, -19.3, .05, .03, 7.5, { c: [.5, .5, .52], g: 2 }); W.boxes.push([q * 4, 5.3, -19.3, .12, .12, 7.5, 0]); }
      const br = B(), tl = B(), ch = B(); for (const z of [-.2, .2]) { box(br, 0, 5.62, z, 4.2, .07, .045, { c: FE, g: 0 }); for (let i = 0; i < 12; i++) beam(br, [-4 + i * .7, 5.57, z], [-3.65 + i * .7, 5.67, -z], .018, .018, { c: FE }); } for (const q of [-1, 1]) { box(br, q * 4, 5.62, 0, .16, .1, .42, { c: BRASS }); } box(tl, 0, 5.6, 0, .42, .14, .32, { c: BRASS }); box(tl, 0, 5.42, 0, .5, .05, .1, { c: FE }); tl.T = chain(tr(0, 5.78, 0), rz(Math.PI / 2)); lathe(tl, [[0, -.3], [.16, -.3], [.16, -.26], [.11, -.24], [.11, .24], [.16, .26], [.16, .3], [0, .3]], 20, FE, [4, 4]); tl.T = null; for (const x of [-.4, .4]) { ch.T = tr(x, 0, 0); links(ch, 17); } ch.T = null;
      // Dallage de basalte, murets, enclumes, braseros
      for (let i = 0; i < 17; i++) for (let j = 0; j < 4; j++) { if (r() < .12) continue; st.T = chain(tr((j - 1.5) * 1.5 + (r() - .5) * .05, -.07 + r() * .04, -3.6 - i * 1.46), ry((r() - .5) * .05)); box(st, 0, 0, 0, .72, .08, .7, Object.assign({ c: ((k) => BS.map((v) => v * k))(.9 + r() * .7), g: 0 }, U)); st.T = null; }
      const fire = []; for (const [x, z] of [[-3.1, -10], [3.1, -10], [-2.9, -28.2], [2.9, -28.2]]) { box(st, x, .4, z, .34, .5, .34, Object.assign({ c: BS }, U)); m.T = tr(x, .9, z); lathe(m, [[.14, 0], [.2, .08], [.4, .3], [.37, .32], [0, .18]], 16, FE); m.T = null; fire.push([x, 1.36, z]); W.boxes.push([x, .6, z, .36, .6, .36, 0]); }
      for (const [x, z, a] of [[-4.2, -7.4, .5], [4.5, -15.6, -.6]]) { const y = W.ground(x, z); st.T = m.T = chain(tr(x, y, z), ry(a)); box(st, 0, .25, 0, .4, .32, .34, Object.assign({ c: BS }, U)); box(m, 0, .62, 0, .16, .08, .13, { c: FE }); box(m, 0, .78, 0, .42, .1, .17, { c: FE }); m.T = chain(m.T, tr(.4, .8, 0), rz(-Math.PI / 2)); lathe(m, [[.1, 0], [.06, .2], [0, .36]], 12, FE); st.T = m.T = null; W.boxes.push([x, y + .5, z, .42, .5, .34, a]); } barrel(s, W, -4.6, -13.4); barrel(s, W, 3.6, -6.8); crate(s, W, 4.9, W.ground(4.9, -20.5), -20.5, .3, .36);
      const wall = (x0, x1, z, h) => { for (let y = 0; y < h; y++) for (let x = x0 + (y % 2) * .5; x < x1; x += 1.02) { const k = (r() - .5) * .08; box(st, x, .24 + y * .5, z + k, .5, .245, .36, Object.assign({ c: ((k) => BS.map((v) => v * k))(1 + r() * .7), g: 0 }, U)); } W.boxes.push([(x0 + x1) / 2, h * .25, z, (x1 - x0) / 2 + .3, h * .25, .4, 0]); }; wall(-2.4, 2.8, -28.6, 5);
      // Aiguilles d'obsidienne et rochers
      const spike = (x, z, R, h, sd) => { const y = W.ground(x, z) - .4; surf(rk, 7, 6, (i, j) => { const a = i / 7 * TAU + sd, k = j / 6, q = R * Math.pow(1 - k, .8) * (.75 + .5 * hs(i + sd * 7 | 0, 3)); return [x + Math.cos(a) * q + Math.sin(sd * 5) * k * h * .16, y + k * h, z + Math.sin(a) * q + Math.cos(sd * 3) * k * h * .12]; }, { wrap: true, sg: -1, uv: (i, j) => [i / 7 * 2, j / 6 * h * .4], c: DR }); if (z > -34) W.cyls.push([x, z, R * .55, y, y + h * .5]); };
      for (const [x, z, R, h] of [[-5.2, -17.4, .5, 1.9], [5.4, -12.6, .46, 1.6], [-12.4, -14, 1.4, 5.4], [12.6, -19, 1.5, 6.2], [-13, -25, 1.7, 7], [13, -9, 1.2, 4.4], [-5.5, -24, .6, 2.4], [5.6, -24.8, .62, 2.6], [-11.6, -7, 1, 3.6], [15, -29, 2, 8.5], [-17, -33, 2.3, 9], [-7, -41, 1.8, 6], [6.5, -43, 1.9, 7]]) for (let k = 0; k < 4; k++) spike(x + (k ? (r() - .5) * R * 2.4 : 0), z + (k ? (r() - .5) * R * 2.4 : 0), R * (k ? .55 : 1), h * (k ? .35 + r() * .35 : 1), r() * 6);
      const sh0 = rk.n; for (let i = 0, n = 0; i < 900 && n < 95; i++) { const x = (r() * 2 - 1) * 14, z = -4 - r() * 34, d = rv(x, z); if (d < -.3 || d > 1.1 || Math.abs(x) < 4.6 && z > -29) continue; n++; rk.T = tr(x, W.ground(x, z), z); const k = rk.n; rockMesh(rk, 0, 0, 0, .2 + r() * .6, n + 4); for (let q = k; q < rk.n; q++) for (let c = 8; c < 11; c++) rk.v[q * 12 + c] *= .34; rk.T = null; }
      const lava = B(); surf(lava, 110, 64, (i, j) => { const q = 2 * Math.pow(33, j / 64), t = (i / 110 * 2 - 1) * 1.8; return [Math.sin(t) * q, LY, -Math.cos(t) * q]; }, { n: () => [0, 1, 0], a: (i, j, p) => sm(-.7, .25, rv(p[0], p[2])) * .55 });
      const tree = [], grass = [], dist = []; for (const [x, z, h] of [[-5.9, -10.6, 3.4], [5.8, -18.6, 3.8], [-6, -29, 4], [12, -14, 5], [-13.4, -19.5, 5.4], [4.6, -5.8, 2.6]]) tree.push([x, W.ground(x, z), z, h, r() * TAU, 1, 1, 1]); for (let i = 0; i < 30; i++) { const x = (r() * 2 - 1) * 50, z = -46 - r() * 34; tree.push([x, W.ground(x, z) - .1, z, 5 + r() * 5, r() * TAU, 1, 1, 1]); }
      for (let i = 0; i < 500; i++) { const x = (r() < .5 ? -1 : 1) * (3 + r() * 3), z = -3 - r() * 24; if (rv(x, z) > .6 && fb(x, z, 2) > .48) grass.push([x, W.ground(x, z) - .01, z, .08 + r() * .14, r() * TAU, 1, 1, 1]); }
      const gnd = B(), hill = B(); polar(gnd, 1, 92, 70, 150, W.ground, (p) => { const g = sm(1.2, -.2, rv(p[0], p[2])) * sm(66, 50, Math.hypot(p[0], p[2])); return [.42 + g * 1.4, .36 + g * .12, .36]; }, () => 0, 1);
      polar(hill, 90, 900, 30, 140, W.ground, () => [.17, .14, .15], null, .012);
      surf(rk, 260, 90, (i, j) => {   // cône du volcan et ses coulées
        const a = i / 260 * TAU, v = j / 90, o = Math.max(0, v - .93) / .07, q = v < .93 ? 17 + 150 * Math.pow(1 - v / .93, 1.5) : 17 - 9 * o, e = fb(Math.cos(a) * 3 + 9, Math.sin(a) * 3 + v * 2 + 9, 4) - .47, h = v < .93 ? 104 * v / .93 : 104 - 22 * o; return [44 + Math.cos(a) * q * (1 + e * .5), -4 + h + e * 12 * (1 - o), -330 + Math.sin(a) * q * (1 + e * .5)];
      }, { wrap: true, sg: -1, uv: (i, j) => [i / 260 * 26, j / 90 * 8], c: (i, j) => { const a = i / 260 * TAU, v = j / 90, t = Math.abs(((i / 260 * 11 + (fb(v * 3.4 + 2, Math.round(i / 260 * 11) % 11 * 3.1, 3) - .45) * 1.1 + 22.5) % 1) - .5), g = Math.max(sm(.13, .05, t + (1 - v) * .05) * sm(.16 + .5 * hs(Math.round(i / 260 * 11) % 11, 4), .72, v), sm(.9, .95, v + .02 * Math.sin(a * 9))); return [lerp(.17, 34, g), lerp(.14, 6.5, g), lerp(.15, .5, g)]; } });
      const lights = [[-6.4, -.1, -9], [6.4, -.1, -12.5], [-6.3, -.1, -18.5], [6.4, -.1, -21]].map((p) => [...p, 2.6]);
      return finish(W, s, {
        light: { dir: norm([-.46, .52, .7]), sun: [1.75, 1.15, .85], sky: [.26, .19, .24], ground: [.5, .15, .05], zenith: [.035, .022, .05], mid: [.2, .075, .085], fogC: [.3, .085, .05], fogS: [.5, .17, .08], fog: .0036, cloud: [.42, .2, .18], clouds: [.9, 4.5, 7.7, .36], vm: 1.25 }, lane: [0, 0, 1],
        veg: [[dead(5), tree, 6]], grass, tuft: tuft(5, 6, [.06, .04, .03], [.3, .2, .12]), dist, gnd, hill, tex1: 'rock', tex2: 'dirt', fire, lights, lava: { mesh: lava }, smoke: [44, 92, -330], dust: [.3, .26, .25],
        extra: [{ list: [{ mesh: br, tex: 'metal', rough: .5, metal: 1 }], M: (t, c) => tr(0, 0, c[2] - .13) }, { list: [{ mesh: tl, tex: 'metal', rough: .5, metal: 1 }], M: (t, c) => tr(c[0], 0, c[2] - .13) }, { list: [{ mesh: ch, tex: 'metal', rough: .45, metal: 1 }], M: (t, c) => chain(tr(c[0], c[1] + .8, c[2] - .13), sy(5.4 - c[1] - .8)) }],
        motes: { n: 420, size: .03, c: [1, .45, .12, .95], vel: [.25, .85, .12], box: [18, 8, 24] },
      });
    },
  };
  function shuffle(a, r) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } }
  const world = (ground) => ({ ground, boxes: [], cyls: [], parts: [], flags: [] });
  const MAT = { wood: { rough: .8, nrm: 1 }, planks: { rough: .85, nrm: 1 }, bark: { rough: .92, nrm: 1.3 }, marble: { rough: .6, nrm: .7 }, stone: { rough: .92, nrm: 1.2 }, roof: { rough: .88, nrm: 1.2 }, straw: { rough: .95, nrm: 1.2 }, rock: { rough: .92, nrm: 1.2 }, metal: { rough: .45, metal: 1, nrm: .5 }, cloth: { rough: .9, nrm: .8 }, lime: { tex: 'snow', rough: .95, nrm: .4, snow: 0, decal: true, cast: false }, sign: { rough: .8, nrm: 0, snow: 0, cast: false }, flag: { rough: .9, nrm: 0, sway: true, two: true, snow: 0 }, glow: { tex: 'metal', rough: .3, nrm: 0, snow: 0, cast: false } };
  /** Assemble les lots de rendu d'un décor. */
  function finish(W, s, o) {
    const L = []; for (const k in MAT) { const b = s(k); if (b.n || b.parts.length) L.push(Object.assign({ tex: k, cast: true, mesh: b }, MAT[k])); }
    L.push({ tex: o.tex1, tex2: o.tex2, ground: true, nrm: o.snow ? .7 : .9, rough: .95, snow: 0, mesh: o.gnd }, { tex: 'rock', nrm: 1.3, rough: .95, snow: o.snow ? .25 : 0, mesh: o.hill, far: true });
    if (o.water) L.push({ tex: 'snow', water: true, nrm: .5, metal: o.water.dull || 0, mesh: o.water.mesh, tint: o.water.tint, far: o.water.far }); if (o.lava) L.push({ tex: 'rock', water: true, lava: true, mesh: o.lava.mesh });
    for (const [t, list, near] of o.veg) { const n = near === undefined ? list.length : near; if (t.t.n) L.push({ tex: 'bark', nrm: 1, mesh: t.t, inst: inst(list.map((e) => (e[5] > 2 ? [...e.slice(0, 5), 1, 1, 1] : e))), cast: true, shadowN: n, snow: 0 }); L.push({ tex: 'leaf', alpha: true, sway: true, mesh: t.f, inst: inst(list), cast: true, shadowN: n, snow: o.snow ? .8 : 0 }); }
    L.push({ tex: 'cloth', nrm: 0, rough: 1, sway: true, lod: true, snow: 0, mesh: o.tuft, inst: inst(o.grass), far: true });
    if (o.flowers) { const b = B(); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, c = Math.cos(a) * .2, q = Math.sin(a) * .2; face(b, [0, 1, 0], [[0, 1, 0], [c - q * .5, 1.05, q + c * .5], [c * 1.3, 1.08, q * 1.3], [c + q * .5, 1.05, q - c * .5]], [[0, 0], [1, 0], [1, 1], [0, 1]], [1, 1, 1], .4); } for (const d of [-.02, .02]) face(b, [0, 1, 0], [[d, 0, 0], [-d, 0, 0], [-d, 1, 0], [d, 1, 0]], [[0, 0], [1, 0], [1, 1], [0, 1]], [.05, .12, .02], [0, 0, .4, .4]); L.push({ tex: 'cloth', nrm: 0, rough: 1, sway: true, mesh: b, inst: inst(o.flowers), far: true }); }
    L.push({ tex: 'leaf', alpha: true, mesh: farTree(), inst: inst(o.dist), far: true, snow: o.snow ? .7 : 0 });
    return Object.assign(W, { light: o.light, lane: o.lane, snow: o.snow || 0, batches: L, art: ART, fire: o.fire || [], lamps: o.lamps || [], lights: lamps8([...(o.fire || []).map((p) => [p[0], p[1] + .1, p[2], 2.6]), ...(o.lamps || []).map((p) => [...p, 1]), ...(o.lights || [])]), lightC: [1, .5, .17], motes: o.motes, spare: o.spare || [], extra: o.extra || [], dust: o.dust || (o.snow ? [.95, .97, 1] : null), lava: !!o.lava, smoke: o.smoke, mirror: o.water ? o.water.y : undefined });
  }

  const lamps8 = (l) => { if (!l.length) return null; const a = new Float32Array(32); l.slice(0, 8).forEach((p, i) => a.set(p, i * 4)); return a; };

  const cache = {};
  M.scene = {
    /** Décor + collisions d'une map (construits une fois). */
    env(id) { const k = M.maps.def(id).env || 'range'; if (!cache[k]) { const e = E[k](); e.target = target(k); e.parts = e.target.parts; cache[k] = e; } return cache[k]; },
    arrow, bowBody, limbs, string, tips, pin, wheel, clothFlag, art: ART, LEN, YA, XA, restZ, SIGHT, BAR,
  };
})();
