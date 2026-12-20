// Monde d'un parcours (relief, surfaces, obstacles, chemins), physique de la balle, voiturette et IA. Sans DOM : mêmes résultats dans le jeu, les tests et sur tous les appareils.
(function () {
  const M = globalThis.Golf, CO = M.courses, CL = M.clubs;
  const V = 1025, TAU = Math.PI * 2, clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t, sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const rng = (a) => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  // ── Bruit : opérations entières et polynômes, identique partout ──
  const hash = (x, y, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ h >>> 13, 1103515245); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  function noise(x, y, s) {
    const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * f * (f * (f * 6 - 15) + 10), v = g * g * g * (g * (g * 6 - 15) + 10);
    const a = hash(i, j, s), b = hash(i + 1, j, s), c = hash(i, j + 1, s), d = hash(i + 1, j + 1, s);
    return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
  }
  const ridge = (x, y, s) => { let t = 0, a = .5; for (let k = 0; k < 5; k++) { const n = 1 - Math.abs(noise(x, y, s + k)); t += n * n * a; x = x * 2.03 + 5.1; y = y * 2.03 + 1.7; a *= .5; } return t; };
  const smin = (a, b, k) => { const h = clamp(.5 + .5 * (b - a) / k, 0, 1); return lerp(b, a, h) - k * h * (1 - h); };

  // ── Eau : distance signée à la rive la plus proche (négative dans l'eau) ──
  function segD(x, z, a, b) { const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz || 1e-9, t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / l, 0, 1); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); }
  /** Cours d'eau : arrondi puis méandres. */
  function river(r, s) { let p = r; for (let k = 0; k < 3; k++) { const o = [p[0]]; for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1]; o.push([lerp(a[0], b[0], .25), lerp(a[1], b[1], .25)], [lerp(a[0], b[0], .75), lerp(a[1], b[1], .75)]); } o.push(p[p.length - 1]); p = o; } return resample(p, 14).map((q, i, l) => { const k = i && i < l.length - 1 ? 1 : 0; return [q[0] + k * noise(q[0] / 38, q[1] / 38, s + 50) * 15, q[1] + k * noise(q[0] / 38, q[1] / 38, s + 51) * 15]; }); }
  function waterSd(c, x, z) {
    let d = 99; const n = noise(x / 34, z / 34, c.seed + 40) * .6 + noise(x / 13, z / 13, c.seed + 41) * .22;
    for (const w of c.water) {
      let q;
      if (w.sea) { const a = w.sea[0] * Math.PI / 180; q = w.sea[1] - (x * Math.sin(a) + z * Math.cos(a)) + (noise(x / 150, z / 150, c.seed + 43) * w.sea[2]) + n * 9; }
      else if (w.r) { const p = w.p || (w.p = river(w.r, c.seed)); q = 99; for (let i = 1; i < p.length; i++) { const a = p[i - 1]; if (Math.abs(x - a[0]) + Math.abs(z - a[1]) < q * 1.42 + 22) q = Math.min(q, segD(x, z, a, p[i])); } q -= w.w * (1 + n * .55); }
      else { const l = w.l, a = (l[4] || 0) * Math.PI / 180, dx = x - l[0], dz = z - l[1], u = Math.cos(a) * dx + Math.sin(a) * dz, v = Math.cos(a) * dz - Math.sin(a) * dx, R = Math.min(l[2], l[3]), k = Math.hypot(u / l[2], v / l[3]); q = (k - 1) * R * (.55 + .45 * Math.min(1, k)) + n * Math.min(11, R * .3); }
      d = d > 90 ? Math.min(d, q) : smin(d, q, 16);
    }
    for (const i of c.isle || []) { const h = c.holes[i]; if (h) d = Math.max(d, 21 + n * 2.5 - Math.hypot(x - h[h.length - 1][0], z - h[h.length - 1][1])); }
    return d;
  }
  // ── Relief de base, défini partout (le lointain le prolonge) : grandes formes, ondulations, détail ──
  function low(c, x, z) {
    const t = c.ter, s = c.seed, HS = c.size / 2, ax = Math.abs(x / HS), az = Math.abs(z / HS), r = Math.sqrt(Math.sqrt(ax * ax * ax * ax + az * az * az * az));
    let lo = t.y + noise(x / t.L, z / t.L, s) * t.A + noise(x / t.L * 2.2 + 7, z / t.L * 2.2, s + 1) * t.A * .4;
    if (t.tilt) lo += (x * t.tilt[0] + z * t.tilt[1]) / HS * Math.min(1, 1 / Math.max(1, r));
    let e = 0; if (r > .78) { const q = (r - .78) / .22; e = t.rim * (q < 1 ? q * q : 2 * q - 1) * (r < 2 ? 1 : 2 / r); }
    if (t.mtn && r > 1.2) e += t.mtn * sm(1.2, 4.4, r) * (ridge(x / 900, z / 900, s + 9) * 1.5 - .12);
    if (c.seaN && e) e *= sm(0, 260, waterSea(c, x, z));
    return lo + e;
  }
  const mid = (c, x, z) => { const t = c.ter; return noise(x / t.LB, z / t.LB, c.seed + 2) * t.B + noise(x / t.LB * 2.1, z / t.LB * 2.1 + 3, c.seed + 3) * t.B * .45; };
  const fine = (c, x, z) => noise(x / 15, z / 15, c.seed + 4) * c.ter.C + noise(x / 6.5, z / 6.5, c.seed + 5) * c.ter.C * .35;
  const waterSea = (c, x, z) => { const w = c.seaN, a = w.sea[0] * Math.PI / 180; return w.sea[1] - (x * Math.sin(a) + z * Math.cos(a)) + noise(x / 150, z / 150, c.seed + 43) * w.sea[2]; };
  const shore = (c, h, w) => {
    if (w <= 0) return Math.max(-c.ter.dep, w * .34);
    const R = c.ter.wr; if (w >= R) return Math.max(h, 1.1); const y = .42 * sm(0, 2.2, w) + w * c.ter.bank, k = sm(0, R, w); return lerp(y, -smin(-h, -y, 2.5), k);
  };

  // ── Géométrie d'un trou ──
  /** Ligne idéale : départ, coudes, green, arrondie (Chaikin) puis rééchantillonnée. */
  function centre(h) {
    let p = h.slice(2).map((q) => q.slice()); for (let k = 0; k < 4 && p.length > 2; k++) { const o = [p[0]]; for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1]; if (i) o.push([lerp(a[0], b[0], .25), lerp(a[1], b[1], .25)]); if (i < p.length - 2) o.push([lerp(a[0], b[0], .75), lerp(a[1], b[1], .75)]); } o.push(p[p.length - 1]); p = o; }
    return resample(p, 8);
  }
  function resample(p, st) {
    const s = [0]; for (let i = 1; i < p.length; i++) s.push(s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    const L = s[s.length - 1], n = Math.max(1, Math.round(L / st)), o = []; let j = 1;
    for (let k = 0; k <= n; k++) { const t = L * k / n; while (j < p.length - 1 && s[j] < t) j++; const f = (t - s[j - 1]) / (s[j] - s[j - 1] || 1); o.push([lerp(p[j - 1][0], p[j][0], f), lerp(p[j - 1][1], p[j][1], f)]); }
    o.L = L; o.st = L / n; return o;
  }
  const at = (l, s) => { const f = clamp(s / l.st, 0, l.length - 1.0001), i = Math.floor(f); return [lerp(l[i][0], l[i + 1][0], f - i), lerp(l[i][1], l[i + 1][1], f - i)]; };
  function project(l, x, z) { let b = 1e9, s = 0; for (let i = 1; i < l.length; i++) { const a = l[i - 1], e = l[i], dx = e[0] - a[0], dz = e[1] - a[1], q = dx * dx + dz * dz || 1e-9, t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / q, 0, 1), d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); if (d < b) { b = d; s = (i - 1 + t) * l.st; } } return { s, d: b }; }

  // ── Arbres : proportions pour une hauteur de 1 ── [rayon du tronc, centre, demi-largeur et demi-hauteur du feuillage]
  const TREES = [[.021, .63, .33, .31], [.014, .6, .17, .37], [.016, .82, .2, .15], [.014, .52, .17, .46], [.012, .52, .085, .46], [.013, .93, .28, .09], [0, .48, .62, .5]];
  const BIOME = {
    valley: { mix: [[0, 5], [1, 3], [3, 1]], d: .46, h: [9, 15] }, lake: { mix: [[1, 4], [0, 3], [3, 2], [2, 1]], d: .42, h: [9, 16] }, forest: { mix: [[2, 7], [3, 2], [1, 1]], d: .6, h: [13, 21] },
    mountain: { mix: [[3, 7], [2, 1]], d: .42, h: [10, 19] }, royal: { mix: [[0, 4], [4, 2], [1, 2], [3, 1]], d: .4, h: [9, 16] }, coast: { mix: [[2, 5], [5, 2], [4, 2]], d: .34, h: [8, 14] }, champ: { mix: [[0, 4], [2, 3], [5, 1]], d: .5, h: [10, 17] },
  };

  function build(id) {
    const c = CO.def(id), S = c.size, HS = S / 2, cell = S / (V - 1), NV = V * V, H = new Float32Array(NV), DL = new Float32Array(NV).fill(56), F = [0, 1, 2, 3].map(() => new Float32Array(NV).fill(99)), WS = new Float32Array(NV), R = rng(c.seed * 977 + 5), bio = BIOME[c.biome];
    c.seaN = c.water.find((w) => w.sea) || null;
    const ix = (x) => (x + HS) / cell, box = (x0, z0, x1, z1, f) => { const a = Math.max(0, Math.floor(ix(x0))), b = Math.min(V - 1, Math.ceil(ix(x1))), e = Math.max(0, Math.floor(ix(z0))), g = Math.min(V - 1, Math.ceil(ix(z1))); for (let j = e; j <= g; j++) for (let i = a; i <= b; i++) f(j * V + i, i * cell - HS, j * cell - HS); };
    const h0 = (x, z) => { const i = clamp(Math.round(ix(x)), 0, V - 1), j = clamp(Math.round(ix(z)), 0, V - 1); return H[j * V + i]; };
    const avg = (x, z, r) => { let s = 0; for (let k = 0; k < 8; k++) s += h0(x + Math.cos(k * TAU / 8) * r, z + Math.sin(k * TAU / 8) * r); return (s + h0(x, z)) / 9; };

    // Trous : ligne, départ, green, drapeau
    const holes = c.holes.map((h, i) => {
      const line = centre(h), r = rng(c.seed * 31 + i * 101), G = h[h.length - 1], p = at(line, line.L - 30), ap = Math.atan2(G[0] - p[0], G[1] - p[1]), isle = (c.isle || []).includes(i), gr = (isle ? 13.5 : lerp(c.green[0], c.green[1], r()));
      const q = at(line, Math.min(line.L, 60)), y0 = Math.atan2(q[0] - line[0][0], q[1] - line[0][1]), dg = wrap(Math.atan2(G[0] - line[0][0], G[1] - line[0][1]) - y0), yaw = y0 + (Math.abs(dg) > .04 ? -Math.sign(dg) : hash(c.seed, i, 5) < .5 ? -1 : 1) * lerp(.1, .2, hash(i, c.seed, 7));   // départ posé de biais (6 à 11°) : au joueur de s'aligner
      const g = { x: G[0], z: G[1], r: gr, a: .13 + r() * .07, b: .05 + r() * .05, u: r() * TAU, v: r() * TAU, tx: 0, tz: 0, w1: r() * TAU, w2: r() * TAU, ap };
      const ta = ap + Math.PI + (r() - .5) * 1.6, ts = lerp(c.tilt[0], c.tilt[1], r()); g.tx = -Math.sin(ta) * ts; g.tz = -Math.cos(ta) * ts; g.und = c.und * (.6 + .6 * r());
      const ca = r() * TAU, cr = gr * (.2 + .3 * r());
      return { i, par: h[0], w: h[1], line, len: line.L, tee: { x: line[0][0], z: line[0][1], yaw }, green: g, cup: [G[0] + Math.cos(ca) * cr, G[1] + Math.sin(ca) * cr], isle, bunkers: [], rnd: r };
    });
    const greenSd = (g, x, z) => { const dx = x - g.x, dz = z - g.z, d = Math.sqrt(dx * dx + dz * dz); if (d > g.r * 1.3 + 19) return d - g.r; const t = Math.atan2(dz, dx); return d - g.r * (1 + g.a * Math.cos(2 * t + g.u) + g.b * Math.cos(3 * t + g.v)); };
    const teeSd = (t, x, z) => { const s = Math.sin(t.yaw), k = Math.cos(t.yaw), dx = x - t.x, dz = z - t.z, f = Math.abs(dx * s + dz * k) - 6.5 + 1.2, l = Math.abs(dz * s - dx * k) - 4.4 + 1.2; return Math.hypot(Math.max(0, f), Math.max(0, l)) + Math.min(0, Math.max(f, l)) - 1.2; };

    // Couloirs et fairways
    for (const h of holes) {
      const l = h.line, s0 = h.par === 3 ? Math.max(24, h.len - 46) : Math.min(62, h.len * .2), s1 = h.len - 4;
      for (let i = 1; i < l.length; i++) {
        const a = l[i - 1], b = l[i], s = i * l.st; let w = h.w * (1 + .34 * noise(s / 42, h.i * 7, c.seed + 60)) * (h.par === 3 ? .78 : 1); w = lerp(w, h.green.r * .85, sm(h.len - 60, h.len - 12, s));
        const on = s > s0 && s <= s1 + l.st, wob = h.w * .22;
        box(Math.min(a[0], b[0]) - 56, Math.min(a[1], b[1]) - 56, Math.max(a[0], b[0]) + 56, Math.max(a[1], b[1]) + 56, (k, x, z) => { const d = segD(x, z, a, b); if (d < DL[k]) DL[k] = d; if (on && d < w + 11) { const q = d - w + noise(x / 19, z / 19, c.seed + 61) * wob; if (q < F[0][k]) F[0][k] = q; } });
      }
    }
    // Relief : grandes formes tous les 4 points, ondulations et rives tous les 2, détail à chaque point
    const coarse = (st, n) => { const N = (V - 1) / st + 1; return { st, N, A: Array.from({ length: n }, () => new Float32Array(N * N)) }; }, G4 = coarse(4, 1), G2 = coarse(2, 2);
    for (const g of [G4, G2]) for (let j = 0, k = 0; j < g.N; j++) for (let i = 0; i < g.N; i++, k++) { const x = i * g.st * cell - HS, z = j * g.st * cell - HS; if (g === G4) g.A[0][k] = low(c, x, z); else { g.A[0][k] = mid(c, x, z); g.A[1][k] = waterSd(c, x, z); } }
    const pick = (g, a, i, j) => { const f = 1 / g.st, u = Math.min(i * f, g.N - 1.001), v = Math.min(j * f, g.N - 1.001), p = u | 0, q = v | 0, s = u - p, t = v - q, k = q * g.N + p, A = g.A[a]; return (A[k] * (1 - s) + A[k + 1] * s) * (1 - t) + (A[k + g.N] * (1 - s) + A[k + g.N + 1] * s) * t; };
    for (let j = 0, k = 0; j < V; j++) for (let i = 0; i < V; i++, k++) {
      const q = 1 - sm(18, 50, DL[k]), w = pick(G2, 1, i, j); WS[k] = w;
      H[k] = shore(c, pick(G4, 0, i, j) + pick(G2, 0, i, j) * (1 - .62 * q) + fine(c, i * cell - HS, j * cell - HS) * (1 - .9 * q), w); F[0][k] = Math.max(F[0][k], (c.seaN ? 17 : 5) - w);
    }
    const cb = c.club, flat = (x, z, r, b, y) => { const m = y === undefined ? avg(x, z, r * .6) : y; box(x - r - b, z - r - b, x + r + b, z + r + b, (k, u, v) => { const d = Math.hypot(u - x, v - z) - r; H[k] = lerp(m, H[k], sm(0, b, d)); }); return m; };
    const clubY = flat(cb[0], cb[1], 21, 24, Math.max(2, avg(cb[0], cb[1], 14)));
    for (const h of holes) {
      const g = h.green, t = h.tee, hg = Math.max(h.isle ? 1.5 : 1.3, avg(g.x, g.z, g.r * .7) + .45), E = g.r * 1.25 + 18;
      g.y = hg; const gy = (x, z) => hg + (x - g.x) * g.tx + (z - g.z) * g.tz + g.und * (Math.sin((x * Math.cos(g.w1) + z * Math.sin(g.w1)) * .21 + g.w2) + .6 * Math.sin((x * Math.cos(g.w2) + z * Math.sin(g.w2)) * .33 + g.w1));
      box(g.x - E, g.z - E, g.x + E, g.z + E, (k, x, z) => { const d = greenSd(g, x, z); if (d < 17) { H[k] = lerp(gy(x, z), H[k], h.isle ? sm(3, 9, d) : sm(1.2, 17, d)); if (d < F[1][k]) F[1][k] = d; } });
      t.y = Math.max(1.4, avg(t.x, t.z, 5) + .5);
      box(t.x - 20, t.z - 20, t.x + 20, t.z + 20, (k, x, z) => { const d = teeSd(t, x, z); if (d < 9) { H[k] = lerp(t.y, H[k], sm(.6, 7, d)); F[0][k] = Math.min(F[0][k], d); } });
    }

    // Bunkers : unions de disques, sur les greens et aux zones de réception
    const bunkers = [], nearWater = (x, z, m) => waterSd(c, x, z) < m;
    function bunker(h, x, z, n, r0, r1) {
      const r = h.rnd, cs = [[x, z, lerp(r0, r1, r())]]; let a = r() * TAU; for (let k = 1; k < n; k++) { const p = cs[k - 1], q = lerp(r0, r1, r()); a += (r() - .5) * 1.7; cs.push([p[0] + Math.cos(a) * (p[2] + q) * .62, p[1] + Math.sin(a) * (p[2] + q) * .62, q]); }
      for (const q of cs) { if (nearWater(q[0], q[1], q[2] + 3) || teeSd(h.tee, q[0], q[1]) < q[2] + 12) return false; for (const g of holes) if (greenSd(g.green, q[0], q[1]) < q[2] + 1.1 || teeSd(g.tee, q[0], q[1]) < q[2] + 5) return false; for (const b of bunkers) for (const e of b.cs) if (Math.hypot(q[0] - e[0], q[1] - e[1]) < q[2] + e[2] + 2) return false; if (Math.hypot(q[0] - cb[0], q[1] - cb[1]) < 40) return false; }
      const b = { cs, x: 0, z: 0, r: 0, dep: .75 + .5 * r() }; for (const q of cs) { b.x += q[0] / n; b.z += q[1] / n; } for (const q of cs) b.r = Math.max(b.r, Math.hypot(q[0] - b.x, q[1] - b.z) + q[2]);
      bunkers.push(b); h.bunkers.push(b); return true;
    }
    const bkSd = (b, x, z) => { let d = 99; for (const q of b.cs) d = smin(d, Math.hypot(x - q[0], z - q[1]) - q[2], 2.2); return d + noise(x / 3.4, z / 3.4, c.seed + 70) * .35; };
    for (const h of holes) {
      const r = h.rnd, g = h.green, ng = h.isle ? 0 : Math.round(lerp(c.bk[0], c.bk[1], r()));
      for (let k = 0, t = 0; k < ng && t < 24; t++) { const side = r() < .5 ? -1 : 1, a = g.ap + Math.PI + side * lerp(c.lvl > 2 ? .35 : .8, 2.6, r()), n = 1 + Math.floor(r() * 3), rr = [2.9, 5.2], d = g.r * 1.16 + rr[1] + 1.6 + r() * 2.2; if (bunker(h, g.x + Math.sin(a) * d, g.z + Math.cos(a) * d, n, rr[0], rr[1])) k++; }
      if (h.par > 3) { const nf = Math.round(lerp(c.bk[2], c.bk[3], r())); for (let k = 0, t = 0; k < nf && t < 16; t++) { const s = lerp(150, Math.min(h.len - 70, 240 + (h.par === 5 ? 130 : 0)), r()), p = at(h.line, s), q = at(h.line, s + 6), L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, side = r() < .5 ? -1 : 1, e = h.w + 2.5 + r() * 5; if (bunker(h, p[0] + (q[1] - p[1]) / L * e * side, p[1] - (q[0] - p[0]) / L * e * side, 2 + Math.floor(r() * 3), 3.2, c.lvl > 3 ? 7 : 5.8)) k++; } }
    }
    for (const b of bunkers) box(b.x - b.r - 6, b.z - b.r - 6, b.x + b.r + 6, b.z + b.r + 6, (k, x, z) => { const d = bkSd(b, x, z); if (d < 6) { H[k] += -b.dep * sm(.1, -1.9, d) + .26 * sm(3.6, 0, d) * sm(-1, 0, d) * sm(0, 2.2, F[1][k]); if (d < F[2][k]) F[2][k] = d; } });

    // Chemins : A* sur grille de 6 m, le réseau se partage ; l'eau se franchit sur des ponts
    const Q = 6, GN = Math.floor(S / Q), gp = (i) => i * Q + Q / 2 - HS, gi = (x) => clamp(Math.floor((x + HS) / Q), 0, GN - 1), cost = new Float32Array(GN * GN), used = new Uint8Array(GN * GN);
    const smp = (A, x, z) => A[clamp(Math.round(ix(z)), 0, V - 1) * V + clamp(Math.round(ix(x)), 0, V - 1)];
    for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
      const x = gp(i), z = gp(j), w = smp(WS, x, z), f = smp(F[0], x, z), sl = Math.hypot(h0(x + 4, z) - h0(x - 4, z), h0(x, z + 4) - h0(x, z - 4)) / 8; let q = 1 + 26 * sl * sl + .25 * noise(x / 30, z / 30, c.seed + 80);
      if (w < 2) q += 16; else if (w < 6) q += 1.5;
      if (f < 3) q += 7; else if (f < 8) q += 1.4; if (smp(F[1], x, z) < 6 || smp(F[2], x, z) < 4) q = 900; if (Math.max(Math.abs(x), Math.abs(z)) > HS - 34) q += 60; if (Math.hypot(x - cb[0], z - cb[1]) < 19) q = 500;
      for (const h of holes) if (Math.abs(x - h.tee.x) < 16 && Math.abs(z - h.tee.z) < 16 && teeSd(h.tee, x, z) < 4.2) q = 900;
      cost[j * GN + i] = Math.max(.3, q);
    }
    function route(a, b) {
      const s = gi(a[1]) * GN + gi(a[0]), e = gi(b[1]) * GN + gi(b[0]), ex = e % GN, ez = (e - ex) / GN, g = new Float32Array(GN * GN).fill(1e9), from = new Int32Array(GN * GN).fill(-1), hk = [], hv = [], done = new Uint8Array(GN * GN);
      const push = (k, v) => { let i = hk.length; hk.push(k); hv.push(v); while (i) { const p = i - 1 >> 1; if (hk[p] <= k) break; hk[i] = hk[p]; hv[i] = hv[p]; i = p; } hk[i] = k; hv[i] = v; };
      const pop = () => { const v = hv[0], k = hk.pop(), u = hv.pop(), n = hk.length; if (n) { let i = 0; for (; ;) { let m = 2 * i + 1; if (m >= n) break; if (m + 1 < n && hk[m + 1] < hk[m]) m++; if (hk[m] >= k) break; hk[i] = hk[m]; hv[i] = hv[m]; i = m; } hk[i] = k; hv[i] = u; } return v; };
      g[s] = 0; push(0, s);
      while (hk.length) {
        const v = pop(); if (done[v]) continue; done[v] = 1; if (v === e) break; const x = v % GN, z = (v - x) / GN;
        for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const u = x + dx, w = z + dz; if ((!dx && !dz) || u < 0 || w < 0 || u >= GN || w >= GN) continue; const n = w * GN + u; if (done[n]) continue; const l = dx && dz ? 1.4142 : 1, q = g[v] + l * (used[n] ? .42 : cost[n]); if (q < g[n]) { g[n] = q; from[n] = v; push(q + .4 * Math.sqrt((u - ex) * (u - ex) + (w - ez) * (w - ez)), n); } }
      }
      const p = []; for (let v = e; v >= 0; v = from[v]) { p.push([gp(v % GN), gp((v - v % GN) / GN)]); used[v] = 1; } p.reverse(); p[0] = a; p[p.length - 1] = b;
      let l = p.filter((x, i) => i % 3 === 0 || i === p.length - 1); for (let k = 0; k < 3; k++) { const n = [l[0]]; for (let i = 0; i < l.length - 1; i++) n.push([lerp(l[i][0], l[i + 1][0], .25), lerp(l[i][1], l[i + 1][1], .25)], [lerp(l[i][0], l[i + 1][0], .75), lerp(l[i][1], l[i + 1][1], .75)]); n.push(l[l.length - 1]); l = n; }
      return resample(l, 3);
    }
    const side = (x, z, yaw, d, s) => [x - Math.cos(yaw) * d * s, z + Math.sin(yaw) * d * s], bad = (p) => { const w = waterSd(c, p[0], p[1]); let q = w < 4 ? 50 : Math.max(0, 15 - w) * 2; for (const b of bunkers) if (bkSd(b, p[0], p[1]) < 4) q += 25; for (const h of holes) if (greenSd(h.green, p[0], p[1]) < 5 || teeSd(h.tee, p[0], p[1]) < 4) q += 40; if (smp(F[0], p[0], p[1]) < 2) q += 12; return q + Math.max(0, Math.max(Math.abs(p[0]), Math.abs(p[1])) - HS + 30) * 3; };
    const paths = [], bridges = [], cd = [cb[0] + Math.sin(cb[2]) * 23, cb[1] + Math.cos(cb[2]) * 23]; let prev = cd;
    for (const h of holes) {
      const t = h.tee, g = h.green, ts = [-1, 1].map((s) => side(t.x - Math.sin(t.yaw) * 2, t.z - Math.cos(t.yaw) * 2, t.yaw, 9.4, s)).sort((a, b) => bad(a) + .25 * Math.hypot(a[0] - prev[0], a[1] - prev[1]) - bad(b) - .25 * Math.hypot(b[0] - prev[0], b[1] - prev[1]))[0];
      const nx = holes[h.i + 1] ? holes[h.i + 1].tee : { x: cd[0], z: cd[1] }, gs = []; for (let k = 0; k < 24; k++) { const a = k * TAU / 24; let d = g.r * 1.2 + 8.5; if (h.isle) { d = 30; while (d < 110 && waterSd(c, g.x + Math.cos(a) * d, g.z + Math.sin(a) * d) < 13) d += 2; } gs.push([g.x + Math.cos(a) * d, g.z + Math.sin(a) * d]); }
      gs.sort((a, b) => bad(a) + .3 * Math.hypot(a[0] - nx.x, a[1] - nx.z) - bad(b) - .3 * Math.hypot(b[0] - nx.x, b[1] - nx.z)); if (h.isle) gs.sort((a, b) => Math.hypot(a[0] - g.x, a[1] - g.z) - Math.hypot(b[0] - g.x, b[1] - g.z)); h.park = ts; h.gpark = gs[0];
      for (const [a, b] of [[prev, ts], [ts, gs[0]]]) { const p = route(a, b); p.hole = h.i; paths.push(p); } if (h.isle) { const d = Math.hypot(gs[0][0] - g.x, gs[0][1] - g.z), q = (g.r + 4) / d, p = resample([gs[0], [lerp(g.x, gs[0][0], q), lerp(g.z, gs[0][1], q)]], 3); p.hole = h.i; p.foot = true; paths.push(p); } prev = gs[0];
    }
    { const p = route(prev, cd); p.hole = holes.length; paths.push(p); }
    for (const p of paths) {
      const y0 = p.map((q) => smp(H, q[0], q[1])), y = y0.map((v, i) => { let s = 0, n = 0; for (let k = -4; k <= 4; k++) if (y0[i + k] !== undefined) { s += y0[i + k]; n++; } return Math.max(.75, s / n); }), wet = p.map((q) => waterSd(c, q[0], q[1]) < 1.2), hw = 1.3; p.wet = wet;
      for (let i = 0; i < p.length;) {
        if (!wet[i]) { i++; continue; } let e = i; while (e + 1 < p.length && (wet[e + 1] || wet[e + 2])) e++;
        const i0 = Math.max(0, i - 1), e0 = Math.min(p.length - 1, e + 1), a = p[i0], b = p[e0], L = Math.hypot(b[0] - a[0], b[1] - a[1]), mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; let g = bridges.find((q) => Math.hypot(q.x - mx, q.z - mz) < 16); if (L < 3 && !g) { i = e + 1; continue; }
        if (!g) { g = { x: mx, z: mz, yaw: Math.atan2(b[0] - a[0], b[1] - a[1]), l: L / 2 + 2.4, w: 2.1, y: Math.max(1.25, y[i0], y[e0]) }; bridges.push(g); }
        const E = [-1, 1].map((q) => [g.x + Math.sin(g.yaw) * (g.l - .6) * q, g.z + Math.cos(g.yaw) * (g.l - .6) * q]); if (Math.hypot(E[0][0] - a[0], E[0][1] - a[1]) > Math.hypot(E[1][0] - a[0], E[1][1] - a[1])) E.reverse();   // le chemin emprunte l'axe du pont
        for (const [c0, q, d] of [[i0, E[0], -1], [e0, E[1], 1]]) { const dx = q[0] - p[c0][0], dz = q[1] - p[c0][1]; for (let k = 1; k < 7; k++) { const n = c0 + d * k, f = sm(7, 0, k); if (p[n] && n > 0 && n < p.length - 1) p[n] = [p[n][0] + dx * f, p[n][1] + dz * f]; } p[c0] = q; } for (let k = i; k <= e; k++) { const f = (k - i0) / (e0 - i0); p[k] = [lerp(E[0][0], E[1][0], f), lerp(E[0][1], E[1][1], f)]; wet[k] = true; }
        i = e + 1;
      }
      for (let i = 1; i < p.length; i++) {
        const a = p[i - 1], b = p[i]; if (wet[i] && wet[i - 1]) continue; const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz || 1e-9;
        box(Math.min(a[0], b[0]) - 6, Math.min(a[1], b[1]) - 6, Math.max(a[0], b[0]) + 6, Math.max(a[1], b[1]) + 6, (k, x, z) => { const t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / l, 0, 1), d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) - hw; if (d < 3.6 && d < F[3][k]) { F[3][k] = d; if (F[1][k] > 1.5 && F[2][k] > .5 && WS[k] > .8) H[k] = lerp(H[k], lerp(y[i - 1], y[i], t), .55 * sm(3.4, .2, d)); } });
      }
    }
    { // Talus adoucis entre deux chemins voisins : la pente reste praticable
      const L = [], m = .36 * cell; for (let j = 2; j < V - 2; j++) for (let i = 2; i < V - 2; i++) { const k = j * V + i; if (F[3][k] < 3.2 && F[1][k] > 1.5 && F[2][k] > .5 && WS[k] > .8) L.push(k); }
      for (let n = 0; n < 70; n++) for (let q = 0; q < L.length; q++) { const k = L[n & 1 ? L.length - 1 - q : q]; let s = 0; for (const o of [-1, 1, -V, V]) { const d = H[k] - H[k + o]; s += d > m ? m - d : d < -m ? -m - d : 0; } if (s) H[k] += s * .24; }
    }
    for (const g of bridges) for (const q of [-1, 1]) flat(g.x + Math.sin(g.yaw) * (g.l + .9) * q, g.z + Math.cos(g.yaw) * (g.l + .9) * q, 2.4, 6.5, g.y - .02);
    box(cd[0] - 10, cd[1] - 10, cd[0] + 10, cd[1] + 10, (k, x, z) => { F[3][k] = Math.min(F[3][k], Math.hypot(x - cd[0], z - cd[1]) - 6.2); });   // rond-point devant le club-house
    for (let k = 0; k < NV; k++) if (F[1][k] < .6 || F[2][k] < .3) F[3][k] = Math.max(F[3][k], 3);

    // Interrogation du terrain
    const bil = (A, x, z) => { let u = (x + HS) / cell, v = (z + HS) / cell; u = clamp(u, 0, V - 1.001); v = clamp(v, 0, V - 1.001); const i = u | 0, j = v | 0, f = u - i, g = v - j, k = j * V + i; return (A[k] * (1 - f) + A[k + 1] * f) * (1 - g) + (A[k + V] * (1 - f) + A[k + V + 1] * f) * g; };
    const obs = [], boxes = [], crowns = [], CG = 12, CN = Math.ceil(S / CG), grid = Array.from({ length: CN * CN }, () => null);
    const reg = (x, z, r, e) => { const a = clamp(Math.floor((x - r + HS) / CG), 0, CN - 1), b = clamp(Math.floor((x + r + HS) / CG), 0, CN - 1), f = clamp(Math.floor((z - r + HS) / CG), 0, CN - 1), g = clamp(Math.floor((z + r + HS) / CG), 0, CN - 1); for (let j = f; j <= g; j++) for (let i = a; i <= b; i++) (grid[j * CN + i] = grid[j * CN + i] || []).push(e); };
    const NONE = [], near = (x, z) => grid[clamp(Math.floor((z + HS) / CG), 0, CN - 1) * CN + clamp(Math.floor((x + HS) / CG), 0, CN - 1)] || NONE;
    /** Cylindre vertical solide. */
    const cyl = (x, z, r, y0, y1, o = {}) => { const e = Object.assign({ t: 0, x, z, r, y0, y1, e: .35 }, o); obs.push(e); reg(x, z, r + 1.6, e); return e; };
    /** Boîte orientée solide (x, y, z = centre). */
    const bx = (x, y, z, hx, hy, hz, yaw, o = {}) => { const e = Object.assign({ t: 1, x, y, z, hx, hy, hz, c: Math.cos(yaw), s: Math.sin(yaw), yaw, e: .4 }, o); boxes.push(e); reg(x, z, Math.hypot(hx, hz) + 1.6, e); return e; };

    // Décor posé
    const props = [], prop = (k, x, z, yaw, o) => { const p = Object.assign({ k, x, z, yaw, y: bil(H, x, z) }, o); props.push(p); return p; };
    const loc = (p, u, v) => [p.x + Math.cos(p.yaw) * u + Math.sin(p.yaw) * v, p.z - Math.sin(p.yaw) * u + Math.cos(p.yaw) * v];
    const club = prop('club', cb[0], cb[1], cb[2], { y: clubY }); bx(club.x, clubY + 3.5, club.z, 12.5, 3.8, 6, club.yaw, { k: 'mur' }); { const q = loc(club, 15.5, -.5); bx(q[0], clubY + 2, q[1], 4.2, 2.4, 4.6, club.yaw, { k: 'mur' }); }
    for (const b of bridges) { prop('bridge', b.x, b.z, b.yaw, { y: b.y, l: b.l, w: b.w }); for (const s of [-1, 1]) { const q = [b.x + Math.cos(b.yaw) * b.w * s, b.z - Math.sin(b.yaw) * b.w * s]; bx(q[0], b.y + .5, q[1], .1, .5, b.l, b.yaw, { k: 'pont' }); } }
    for (const h of holes) {
      const t = h.tee, s = h.park, sd = ((s[0] - t.x) * -Math.cos(t.yaw) + (s[1] - t.z) * Math.sin(t.yaw)) > 0 ? 1 : -1, p = side(t.x + Math.sin(t.yaw) * .5, t.z + Math.cos(t.yaw) * .5, t.yaw, 5.9, sd); t.y = bil(H, t.x, t.z); h.side = sd;
      prop('sign', p[0], p[1], t.yaw, { i: h.i }); cyl(p[0], p[1], .3, t.y - 1, t.y + 1.5, { k: 'panneau' }); for (const q of [-1, 1]) { const m = side(t.x + Math.sin(t.yaw) * 2.4, t.z + Math.cos(t.yaw) * 2.4, t.yaw, 2.5, q); prop('mark', m[0], m[1], t.yaw, {}); }
      const b = side(t.x - Math.sin(t.yaw) * 4, t.z - Math.cos(t.yaw) * 4, t.yaw, 6.4, -sd); if (waterSd(c, b[0], b[1]) > 2) { prop('bench', b[0], b[1], t.yaw + Math.PI / 2 * -sd, {}); bx(b[0], bil(H, b[0], b[1]) + .45, b[1], .85, .45, .35, t.yaw + Math.PI / 2, { k: 'banc' }); }
      for (const m of [100, 150]) if (h.len > m + 70) { const q = at(h.line, h.len - m), q2 = at(h.line, h.len - m + 4), a = Math.atan2(q2[0] - q[0], q2[1] - q[1]), r = side(q[0], q[1], a, h.w + 4.5, 1); if (waterSd(c, r[0], r[1]) > 2 && smp(F[2], r[0], r[1]) > 1.5) prop('yard', r[0], r[1], a, { m }); }
    }
    // Végétation et rochers
    const trees = [], TD = new Float32Array(NV), st = 6.4, TN = Math.floor(S / st), mixT = bio.mix.reduce((s, m) => s + m[1], 0);
    const plant = (type, x, z, hh, tint) => {
      const y = bil(H, x, z), k = TREES[type]; trees.push([x, y - .12, z, hh, R() * TAU, type, tint[0], tint[1], tint[2]]); if (k[0]) cyl(x, z, k[0] * hh, y - 1, y + hh * (k[1] - k[3] * .4), { k: 'arbre', e: .32 });
      const e = { t: 2, x, y: y + hh * k[1], z, rx: k[2] * hh, ry: k[3] * hh, id: crowns.length, low: !k[0] }; crowns.push(e); reg(x, z, e.rx, e);
      const r = Math.max(3.2, k[2] * hh * 1.25); box(x - r, z - r, x + r, z + r, (q, u, v) => { const d = Math.hypot(u - x, v - z) / r; if (d < 1) TD[q] = Math.min(1, TD[q] + (1 - d * d) * .75); });
    };
    const clear = (x, z, m) => smp(F[0], x, z) > 5 + m && smp(DL, x, z) > 15 + m * 1.6 && smp(F[1], x, z) > 7 && smp(F[2], x, z) > 2.6 && smp(F[3], x, z) > 1.5 + m * .25 && smp(WS, x, z) > 2.2 && Math.hypot(x - cb[0], z - cb[1]) > 27 + m;
    const free = (x, z, r) => !near(x, z).some((e) => e.t < 2 && e.k !== 'arbre' && Math.hypot(e.x - x, e.z - z) < r + (e.t ? Math.hypot(e.hx, e.hz) : e.r)) && !props.some((p) => p.k === 'stand' && Math.hypot(p.x - x, p.z - z) < 14) && !holes.some((h) => teeSd(h.tee, x, z) < 6.5);
    // Édifices de décor : tribunes et cabanes près d'un trou, le reste dans les espaces libres
    const SOLID = { fountain: [4.4, 1.2], light: [2.6, 17], mill: [3.4, 12], gazebo: [2.6, 4] }, slope = (x, z) => Math.hypot(bil(H, x + 3, z) - bil(H, x - 3, z), bil(H, x, z + 3) - bil(H, x, z - 3)) / 6, dist2 = (x, z) => Math.min(99, ...props.map((p) => p.k === 'stake' ? 99 : Math.hypot(p.x - x, p.z - z)));
    for (const [k, i] of c.deco || []) {
      let b = null; for (let t = 0; t < 500; t++) {
        let x = (R() - .5) * (S - 120), z = (R() - .5) * (S - 120), yaw = R() * TAU, q = 0; const h = holes[i];
        if (k === 'stand') { const a = h.green.ap + (R() - .5) * 3, d = h.green.r + 15 + R() * 9; x = h.green.x + Math.sin(a) * d; z = h.green.z + Math.cos(a) * d; yaw = a + Math.PI; } else if (k === 'hut') { const a = R() * TAU, d = 17 + R() * 16; x = h.tee.x + Math.sin(a) * d; z = h.tee.z + Math.cos(a) * d; yaw = a + Math.PI; } else if (k === 'fountain') { [x, z] = loc(club, (R() < .5 ? -1 : 1) * (18 + R() * 18), 6 + R() * 30); }
        const w = waterSd(c, x, z), big = k === 'stand' ? 9 : 4; if (w < big || smp(F[0], x, z) < big || smp(F[1], x, z) < big || smp(F[2], x, z) < big || smp(F[3], x, z) < (k === 'stand' ? 7 : 4) || slope(x, z) > .3 || dist2(x, z) < (k === 'stand' ? 24 : 10) || (h && smp(DL, x, z) < 22 && k !== 'stand' && k !== 'hut')) continue;
        if (k === 'gazebo') q = Math.abs(w - 9); else if (k === 'light') q = Math.abs(waterSea(c, x, z) - 16) - bil(H, x, z); else if (k === 'mill') q = -bil(H, x, z); if (!b || q < b[3]) b = [x, z, yaw, q]; if (k === 'stand' || k === 'hut' || k === 'fountain') break;
      }
      if (!b) continue; const p = prop(k, b[0], b[1], b[2], {}), q = SOLID[k]; if (q) { p.y = flat(p.x, p.z, q[0] + 1, 7); cyl(p.x, p.z, q[0], p.y - 1, p.y + q[1], { k: 'décor' }); } else { p.y = k === 'stand' ? avg(p.x, p.z, 5) : flat(p.x, p.z, 4.5, 7); bx(p.x, p.y + 1.8, p.z, k === 'stand' ? 10 : 3, 2.2, k === 'stand' ? 4.2 : 2.3, p.yaw, { k }); }
    }
    for (let j = 1; j < TN - 1; j++) for (let i = 1; i < TN - 1; i++) {
      const x = (i + .1 + .8 * R()) * st - HS, z = (j + .1 + .8 * R()) * st - HS, q = R(), w = R(), e = R(), edge = sm(HS - 70, HS - 12, Math.max(Math.abs(x), Math.abs(z))), dl = smp(DL, x, z);
      const gr = noise(x / 62, z / 62, c.seed + 90) * .5 + .5, den = bio.d * (.07 + 1.35 * sm(.42, .66, gr) + .3 * sm(55, 34, dl)) + edge * .42 * (c.seaN ? sm(0, 90, waterSea(c, x, z)) : 1), m = 4 + 9 * w; if (q > den || !clear(x, z, dl < 55 ? m : 4)) continue;
      const y = bil(H, x, z), sl = Math.hypot(bil(H, x + 2, z) - bil(H, x - 2, z), bil(H, x, z + 2) - bil(H, x, z - 2)) / 4; if (sl > .75 || y < .5 || !free(x, z, 3)) continue;
      let u = (e * .55 + (noise(x / 85, z / 85, c.seed + 91) * .5 + .5) * .45) * mixT, type = bio.mix[0][0]; for (const [t, p] of bio.mix) { type = t; if ((u -= p) < 0) break; }
      if (type === 5 && smp(WS, x, z) > 80 && c.biome === 'coast' && e < .7) type = 2; const v = .82 + .32 * R(), a = c.autumn ? R() < c.autumn : false, tint = a && type < 2 ? [[1.55, .62, .22], [1.7, .95, .25], [1.35, .42, .2]][Math.floor(R() * 3)].map((k) => k * v) : [v * (.9 + .25 * R()), v, v * (.85 + .2 * R())];
      plant(type, x, z, lerp(bio.h[0], bio.h[1], R()) * (type === 5 ? .72 : type === 4 ? .8 : 1) * (type === 0 ? .92 : 1), tint);
      if (R() < .22) { const bx1 = x + (R() - .5) * 7, bz = z + (R() - .5) * 7; if (clear(bx1, bz, 2) && free(bx1, bz, 1.5)) plant(6, bx1, bz, 1.1 + R() * 1.4, tint); }
    }
    const rocks = [], nr = c.rocks || 40;
    for (let k = 0, t = 0; k < nr && t < nr * 30; t++) { const x = (R() - .5) * (S - 50), z = (R() - .5) * (S - 50), r = .5 + R() * R() * 2.4, w = smp(WS, x, z); if (!clear(x, z, r + 1) || w < r || (w > 20 && R() < .45) || !free(x, z, r + 2) || near(x, z).some((e) => e.t === 0 && Math.hypot(e.x - x, e.z - z) < r + 1.2)) continue; const y = bil(H, x, z); rocks.push([x, y, z, r, R() * TAU, Math.floor(R() * 3)]); cyl(x, z, r * .86, y - 1, y + r * .72, { k: 'rocher', e: .62, rock: true }); k++; }
    // Piquets blancs : limites du terrain
    const OBL = HS - 13; for (let k = -1; k <= 1; k += 2) for (let s = -OBL; s <= OBL; s += 24) for (const [x, z] of [[s, k * OBL], [k * OBL, s]]) if (waterSd(c, x, z) > 2) prop('stake', x, z, 0, {});

    // Dérivées du relief : normales du rendu et de la physique
    const NM = new Float32Array(NV * 2); for (let j = 0, k = 0; j < V; j++) for (let i = 0; i < V; i++, k++) { const a = i ? k - 1 : k, b = i < V - 1 ? k + 1 : k, e = j ? k - V : k, f = j < V - 1 ? k + V : k; NM[k * 2] = (H[b] - H[a]) / ((b - a) * cell); NM[k * 2 + 1] = (H[f] - H[e]) / ((f - e) / V * cell); }
    const enc = (d) => clamp(Math.round(127.5 - d * 31.875), 0, 255), SF = new Uint8Array(NV * 4), DF = new Uint8Array(NV * 4);
    for (let k = 0; k < NV; k++) { const q = k * 4; SF[q] = enc(F[0][k]); SF[q + 1] = enc(F[1][k]); SF[q + 2] = enc(F[2][k]); SF[q + 3] = enc(F[3][k]); DF[q] = TD[k] * 255; DF[q + 1] = clamp(DL[k] / 56 * 255, 0, 255); DF[q + 2] = clamp(127.5 + WS[k] * 8, 0, 255); DF[q + 3] = 255; }
    const bi4 = (A, n, ch, x, z) => { let u = (x + HS) / cell, v = (z + HS) / cell; u = clamp(u, 0, V - 1.001); v = clamp(v, 0, V - 1.001); const i = u | 0, j = v | 0, f = u - i, g = v - j, k = (j * V + i) * n + ch, W = V * n; return (A[k] * (1 - f) + A[k + n] * f) * (1 - g) + (A[k + W] * (1 - f) + A[k + W + n] * f) * g; };
    for (const h of holes) { h.cupY = bil(H, h.cup[0], h.cup[1]); delete h.rnd; }

    const W = {
      id, c, size: S, HS, cell, V, H, NM, SF, DF, holes, bunkers, paths, bridges, props, trees, rocks, obs, boxes, crowns, near, club, OBL,
      h: (x, z) => bil(H, x, z),
      /** Sol porteur : terrain, ou tablier d'un pont si l'on est dessus. */
      ground(x, z, y) { const g = bil(H, x, z); for (const b of bridges) { const dx = x - b.x, dz = z - b.z; if (dx * dx + dz * dz > b.l * b.l + 9) continue; const s = Math.sin(b.yaw), k = Math.cos(b.yaw), v = dx * s + dz * k, u = dx * k - dz * s; if (Math.abs(v) <= b.l && Math.abs(u) <= b.w + .1 && (y === undefined || y > b.y - .7)) return Math.max(g, b.y); } return g; },
      deck(x, z) { for (const b of bridges) { const dx = x - b.x, dz = z - b.z, s = Math.sin(b.yaw), k = Math.cos(b.yaw); if (Math.abs(dx * s + dz * k) <= b.l && Math.abs(dx * k - dz * s) <= b.w + .1) return b; } return null; },
      grad: (x, z) => [bi4(NM, 2, 0, x, z), bi4(NM, 2, 1, x, z)],
      sd: (ch, x, z) => (127.5 - bi4(SF, 4, ch, x, z)) / 31.875,
      wet: (x, z) => bil(H, x, z) < -.03,
      ob: (x, z) => Math.abs(x) > OBL || Math.abs(z) > OBL,
      /** Relief lointain, hors du terrain jouable. */
      far: (x, z) => shore(c, low(c, x, z) + mid(c, x, z), waterSd(c, x, z)),
      surf(x, z) {
        if (Math.abs(x) > OBL || Math.abs(z) > OBL) return 'ob'; if (W.deck(x, z)) return 'path'; if (bil(H, x, z) < -.03) return 'water';
        if (W.sd(2, x, z) < 0) return 'sand'; const g = W.sd(1, x, z); if (g < 0) return 'green'; if (W.sd(3, x, z) < 0) return 'path'; if (g < 1.1) return 'fringe'; for (const h of holes) if (Math.abs(x - h.tee.x) < 9 && Math.abs(z - h.tee.z) < 9 && teeSd(h.tee, x, z) < 0) return 'tee';
        const f = W.sd(0, x, z); return f < 0 ? 'fair' : f < 2.6 ? 'semi' : 'rough';
      },
      /** Falaise et plage au bord de la mer : zone à pénalité, interdite aux joueurs (> 0 dedans). */
      cliff: (x, z) => c.seaN ? 13 - waterSea(c, x, z) : -99,
      at, project, waterSd: (x, z) => waterSd(c, x, z), teeSd: (i, x, z) => teeSd(holes[i].tee, x, z), greenSd: (i, x, z) => greenSd(holes[i].green, x, z),
    };
    return W;
  }
  M.world = { build, V, TREES, clamp, lerp, sm, wrap, rng, noise, ridge, hash, waterSd, centre, at, project, TAU };

  // ── Balle ── pas fixe de 1/240 s ; r = rayon affiché et de collision, rs = rayon réel pour l'aérodynamique et l'effet
  const BR = .0335, RS = .02135, CUP = .085, CUPD = .17, G = 9.81, DT = 1 / 240, KA = .01869;
  const SURF = {   // rendement du rebond, adhérence, frottement de roulement, traînée d'herbe (1/s), amorti à l'impact
    tee: [1, .4, .12, .06, .1], green: [.95, .42, .062, .02, .05], fringe: [.9, .42, .1, .06, .08], fair: [.9, .42, .2, .14, .17], semi: [.75, .46, .3, .4, .24], rough: [.5, .5, .5, 1.1, .34], ob: [.5, .5, .5, 1.1, .34], sand: [.12, .85, 1.05, 2.2, .55], path: [1.9, .32, .035, .01, 0], water: [0, 1, 2, 4, 1],
  };
  const LIE = { tee: 0, green: 1, fringe: 1, fair: 1, path: 1, semi: 2, rough: 3, ob: 3, sand: 4 };
  const ball = (x, y, z) => ({ x, y, z, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, s: 'rest', on: true, t: 0, air: 0, hits: 0, lx: x, lz: z, ev: null });
  const rest = (W, x, z) => ball(x, W.ground(x, z) + BR, z);

  /** Vitesse et rotation de départ. q = { c club, y cap, e réglage de hauteur (°), p puissance 0-1, sx effet latéral, sy effet arrière (+) ou avant (−), ny, np erreurs }. */
  function launch(W, b, q, lie) {
    const k = CL[q.c], l = LIE[lie] === undefined ? 1 : LIE[lie], eff = k.lie[l], yaw = q.y + (q.ny || 0), el = (k.a + clamp(q.e || 0, k.da[0], k.da[1]) + (l === 4 && !k.putt ? 4 : 0)) * Math.PI / 180;
    const v = (k.putt ? puttV(q) : k.v * speedOf(q.c, q.p)) * eff * (1 + (q.np || 0)), ce = Math.cos(el), F = [Math.sin(yaw) * ce, Math.sin(el), Math.cos(yaw) * ce], Rr = [-Math.cos(yaw), 0, Math.sin(yaw)];
    const sp = k.w * .10472 * (v / k.v) * (l === 3 ? .55 : l === 2 ? .8 : l === 4 ? .7 : 1) * (q.sy >= 0 ? 1 + .45 * (q.sy || 0) : 1 + 1.12 * q.sy), sd = -(q.sx || 0) * k.w * .10472 * .3 * (v / k.v);
    return { v: [F[0] * v, F[1] * v, F[2] * v], w: k.putt ? [F[2] * v / BR, 0, -F[0] * v / BR] : [Rr[0] * sp, sd, Rr[2] * sp] };
  }
  /** Portée du putter : quelques échelles fixes (m à pleine puissance), la plus courte qui suffit. */
  const puttMax = (d) => [4, 8, 15, 28].find((m) => m >= d * 1.25 + .6) || 45;
  const puttV = (q) => { const d = Math.max(.05, q.p * (q.m || 30)); return Math.sqrt(2 * SURF.green[2] * G * d * 1.17 * Math.pow(d, .04)); };   // calé pour rouler exactement d mètres à plat
  function strike(W, b, q, lie) { const l = launch(W, b, q, lie); [b.vx, b.vy, b.vz] = l.v; [b.wx, b.wy, b.wz] = l.w; b.s = 'fly'; b.on = !!CL[q.c].putt; b.t = 0; b.air = 0; b.hits = 0; b.lx = b.x; b.lz = b.z; b.ox = b.x; b.oz = b.z; b.ev = null; b.cr = 0; b.low = 0; return b; }

  const wind = (w, y) => w ? Math.min(1.25, Math.pow(Math.max(.02, y / 10), .2)) : 0;
  function tip(W, x, z) { const g = W.grad(x, z), l = 1 / Math.sqrt(1 + g[0] * g[0] + g[1] * g[1]); return [-g[0] * l, l, -g[1] * l]; }
  /** Trou : cylindre creux ; le bord et la paroi renvoient la balle, le fond l'arrête. */
  function cupStep(h, b) {
    const dx = b.x - h.cup[0], dz = b.z - h.cup[1], d = Math.hypot(dx, dz); if (d > CUP + BR) return false;
    const ux = d > 1e-6 ? dx / d : 1, uz = d > 1e-6 ? dz / d : 0, top = h.cupY, fl = top - CUPD, e = d - CUP;
    if (d < CUP && b.y - BR <= fl + .004) { b.y = fl + BR; b.vy = b.vy < -1 ? b.vy * -.25 : 0; const f = .9; b.vx *= f; b.vz *= f; if (Math.abs(b.vy) < .2 && Math.hypot(b.vx, b.vz) < .5) { b.s = 'cup'; return true; } }
    if (e <= 0 || b.y > top) { const dy = b.y - clamp(b.y, fl, top), r = Math.hypot(e, dy); if (r < BR && r > 1e-6) { const nx = e / r * ux, ny = dy / r, nz = e / r * uz, p = BR - r; b.x += nx * p; b.y += ny * p; b.z += nz * p; const vn = b.vx * nx + b.vy * ny + b.vz * nz; if (vn < 0) { const k = (1 + (vn < -.5 ? .28 : 0)) * vn; b.vx -= k * nx; b.vy -= k * ny; b.vz -= k * nz; b.rim = 1; } } }
    return Math.hypot(b.x - h.cup[0], b.z - h.cup[1]) < CUP && b.y < top + BR * 1.3;
  }
  function hitObs(W, b, px, py, pz) {
    for (const e of W.near(b.x, b.z)) {
      if (e.t === 0) {
        if (b.y > e.y1 + BR || b.y < e.y0) continue; const dx = b.x - px, dz = b.z - pz, l = dx * dx + dz * dz, t = l > 1e-9 ? clamp(((e.x - px) * dx + (e.z - pz) * dz) / l, 0, 1) : 1, cx = px + dx * t, cz = pz + dz * t; let nx = cx - e.x, nz = cz - e.z, d = Math.hypot(nx, nz); if (d >= e.r + BR) continue;
        if (d < 1e-5) { nx = -b.vx; nz = -b.vz; d = Math.hypot(nx, nz) || 1; } nx /= d; nz /= d; let ny = 0; if (e.rock) { ny = clamp((b.y - e.y0 - 1) / Math.max(.3, e.y1 - e.y0 - 1), 0, 1) * .8; const q = Math.hypot(1, ny); nx /= q; nz /= q; ny /= q; }
        const vn = b.vx * nx + b.vy * ny + b.vz * nz; b.x = e.x + nx * (e.r + BR + .002) / (e.rock ? Math.max(.3, Math.hypot(nx, nz)) : 1); b.z = e.z + nz * (e.r + BR + .002) / (e.rock ? Math.max(.3, Math.hypot(nx, nz)) : 1); if (vn < 0) { const k = (1 + e.e) * vn; b.vx = (b.vx - k * nx) * .82; b.vy = (b.vy - k * ny) * .82; b.vz = (b.vz - k * nz) * .82; b.wx *= .4; b.wy *= .4; b.wz *= .4; b.ev = { k: 'wood', v: -vn, rock: e.rock }; }
      } else if (e.t === 1) {
        const L = (x, y, z) => { const u = x - e.x, w = z - e.z; return [e.c * u - e.s * w, y - e.y, e.s * u + e.c * w]; }, a = L(px, py, pz), q = L(b.x, b.y, b.z), H = [e.hx + BR, e.hy + BR, e.hz + BR]; let t0 = 0, t1 = 1, ax = -1, sg = 1, ok = true;
        for (let i = 0; i < 3; i++) { const d = q[i] - a[i]; if (Math.abs(d) < 1e-9) { if (Math.abs(a[i]) > H[i]) { ok = false; break; } continue; } let u = (-H[i] - a[i]) / d, w = (H[i] - a[i]) / d; const s = u < w ? -1 : 1; if (u > w) { const m = u; u = w; w = m; } if (u > t0) { t0 = u; ax = i; sg = s; } if (w < t1) t1 = w; if (t0 > t1) { ok = false; break; } }
        if (!ok) continue; if (ax < 0) { let m = 1e9; for (let i = 0; i < 3; i++) { const p = H[i] - Math.abs(q[i]); if (p < m) { m = p; ax = i; sg = q[i] < 0 ? -1 : 1; } } }
        const n = [0, 0, 0]; n[ax] = sg; const N = [e.c * n[0] + e.s * n[2], n[1], -e.s * n[0] + e.c * n[2]], P = a.map((v, i) => v + (q[i] - v) * t0); P[ax] = sg * (H[ax] + .002); b.x = e.x + e.c * P[0] + e.s * P[2]; b.y = e.y + P[1]; b.z = e.z - e.s * P[0] + e.c * P[2];
        const vn = b.vx * N[0] + b.vy * N[1] + b.vz * N[2]; if (vn < 0) { const k = (1 + e.e) * vn; b.vx = (b.vx - k * N[0]) * .8; b.vy = (b.vy - k * N[1]) * .8; b.vz = (b.vz - k * N[2]) * .8; b.ev = { k: 'wall', v: -vn }; }
      } else {
        const dx = (b.x - e.x) / e.rx, dy = (b.y - e.y) / e.ry, dz = (b.z - e.z) / e.rx; if (dx * dx + dy * dy + dz * dz > 1) continue; const v = Math.hypot(b.vx, b.vy, b.vz); b.cr += v * DT; if (b.cr < .9) continue; b.cr = 0; b.low++;
        const r = M.world.hash(e.id, b.low, 11); if (r > (e.low ? .75 : .42)) { b.vx *= .985; b.vz *= .985; continue; } const r1 = M.world.hash(e.id, b.low, 12) - .5, r2 = M.world.hash(e.id, b.low, 13) - .5, k = .3 + .35 * M.world.hash(e.id, b.low, 14); b.vx = b.vx * k + r1 * v * .3; b.vy = b.vy * k * .7; b.vz = b.vz * k + r2 * v * .3; b.wx *= .3; b.wy *= .3; b.wz *= .3; b.ev = { k: 'leaf', v };
      }
    }
  }
  /** Un pas de 1/240 s. b.s : fly (en vol ou en roulement) → rest | cup | water | ob. w = vent [x, z]. */
  function step(W, b, h, w) {
    if (b.s !== 'fly') return; b.t += DT; const px = b.x, py = b.y, pz = b.z;
    const dcx = b.x - h.cup[0], dcz = b.z - h.cup[1], inCup = dcx * dcx + dcz * dcz < (CUP + .3) * (CUP + .3) && b.y < h.cupY + .5 && cupStep(h, b); if (b.s !== 'fly') return;
    if (!b.on || inCup) {
      const k = wind(w, b.y - W.h(b.x, b.z)), rx = b.vx - (w ? w[0] * k : 0), rz = b.vz - (w ? w[1] * k : 0), ry = b.vy, s = Math.sqrt(rx * rx + ry * ry + rz * rz), om = Math.sqrt(b.wx * b.wx + b.wy * b.wy + b.wz * b.wz), Sp = s > .5 ? om * RS / s : 0, cl = om > 1 ? clamp(-.05 + Math.sqrt(.0025 + .36 * Sp), 0, .34) : 0, cd = .225 + .16 * Math.min(1, Sp);
      let ax = -KA * cd * s * rx, ay = -G - KA * cd * s * ry, az = -KA * cd * s * rz; if (cl > 0) { const m = KA * cl * s / om; ax += m * (b.wy * rz - b.wz * ry); ay += m * (b.wz * rx - b.wx * rz); az += m * (b.wx * ry - b.wy * rx); }
      b.vx += ax * DT; b.vy += ay * DT; b.vz += az * DT; b.x += b.vx * DT; b.y += b.vy * DT; b.z += b.vz * DT; const dk = 1 - DT * .04; b.wx *= dk; b.wy *= dk; b.wz *= dk; b.air += DT;
      if (inCup) return;
      hitObs(W, b, px, py, pz);
      const g = W.ground(b.x, b.z, py); if (g < -.03 && b.y < .02) { water(b, px, pz); return; } if (b.y > g + BR) { if (b.t > 20) b.s = 'ob'; return; }
      // Impact
      const f = W.surf(b.x, b.z), q = SURF[f], n = f === 'path' && W.deck(b.x, b.z) ? [0, 1, 0] : tip(W, b.x, b.z), vn = b.vx * n[0] + b.vy * n[1] + b.vz * n[2]; b.y = g + BR; if (vn >= 0) return;
      const a = -vn, e = clamp((a > 20 ? .12 : .51 - .0375 * a + .000903 * a * a) * q[0], 0, .72); let tx = b.vx - vn * n[0], ty = b.vy - vn * n[1], tz = b.vz - vn * n[2]; const dig = q[4] * sm(1, 14, a); tx *= 1 - dig; ty *= 1 - dig; tz *= 1 - dig;
      const ux = tx - RS * (b.wy * n[2] - b.wz * n[1]), uy = ty - RS * (b.wz * n[0] - b.wx * n[2]), uz = tz - RS * (b.wx * n[1] - b.wy * n[0]), ul = Math.sqrt(ux * ux + uy * uy + uz * uz);
      if (ul > 1e-4) { const J = Math.min(2 / 7 * ul, q[1] * (1 + e) * a) / ul, jx = -ux * J, jy = -uy * J, jz = -uz * J, kk = 2.5 / RS; tx += jx; ty += jy; tz += jz; b.wx -= kk * (n[1] * jz - n[2] * jy); b.wy -= kk * (n[2] * jx - n[0] * jz); b.wz -= kk * (n[0] * jy - n[1] * jx); b.wy *= .7; }
      const up = e * a; b.vx = tx + n[0] * up; b.vy = ty + n[1] * up; b.vz = tz + n[2] * up; b.hits++; b.ev = { k: 'land', v: a, f }; b.lastF = f; if (W.ob(b.x, b.z)) { b.s = 'ob'; return; } b.lx = px; b.lz = pz;
      if (up < .42) { b.on = true; b.vx = tx; b.vy = ty; b.vz = tz; }
      return;
    }
    // Au sol : glissement freiné par l'effet, puis roulement pur
    const f = W.surf(b.x, b.z), q = SURF[f], n = f === 'path' && W.deck(b.x, b.z) ? [0, 1, 0] : tip(W, b.x, b.z), vn = b.vx * n[0] + b.vy * n[1] + b.vz * n[2]; let vx = b.vx - vn * n[0], vy = b.vy - vn * n[1], vz = b.vz - vn * n[2];
    const gx = G * n[1] * n[0], gy = -G + G * n[1] * n[1], gz = G * n[1] * n[2], gl = Math.sqrt(gx * gx + gy * gy + gz * gz), ux = vx - RS * (b.wy * n[2] - b.wz * n[1]), uy = vy - RS * (b.wz * n[0] - b.wx * n[2]), uz = vz - RS * (b.wx * n[1] - b.wy * n[0]), ul = Math.sqrt(ux * ux + uy * uy + uz * uz), sp = Math.sqrt(vx * vx + vy * vy + vz * vz);
    if (sp < .045 && 5 / 7 * gl < q[2] * 1.25 * G * n[1] && ul < .4) { b.vx = b.vy = b.vz = b.wx = b.wy = b.wz = 0; b.y = W.ground(b.x, b.z, b.y) + BR; b.s = f === 'ob' || W.ob(b.x, b.z) ? 'ob' : 'rest'; if (W.cliff(b.x, b.z) > 0) { b.rock = true; water(b); } return; }
    if (ul > .12) { const m = q[1] * G * n[1] * DT, J = Math.min(2 / 7 * ul, m) / ul, jx = -ux * J, jy = -uy * J, jz = -uz * J, kk = 2.5 / RS; vx += jx + gx * DT; vy += jy + gy * DT; vz += jz + gz * DT; b.wx -= kk * (n[1] * jz - n[2] * jy); b.wy -= kk * (n[2] * jx - n[0] * jz); b.wz -= kk * (n[0] * jy - n[1] * jx); const r = Math.max(0, 1 - q[3] * DT); vx *= r; vy *= r; vz *= r; }
    else {
      const s0 = sp || 1e-6, k = Math.min(s0, (q[2] * G * n[1] + q[3] * sp) * DT); vx += 5 / 7 * gx * DT - vx / s0 * k; vy += 5 / 7 * gy * DT - vy / s0 * k; vz += 5 / 7 * gz * DT - vz / s0 * k;
      b.wx = (n[1] * vz - n[2] * vy) / RS; b.wy = (n[2] * vx - n[0] * vz) / RS; b.wz = (n[0] * vy - n[1] * vx) / RS;
    }
    b.x += vx * DT; b.z += vz * DT; const by = b.y + vy * DT - G * DT * DT / 2, g = W.ground(b.x, b.z, py);
    if (by > g + BR + .0035 && sp > .8) { b.on = false; b.y = by; b.vx = vx; b.vy = vy; b.vz = vz; return; }
    b.y = g + BR; b.vx = vx; b.vy = vy; b.vz = vz; b.lastF = f; hitObs(W, b, px, py, pz); if (g < -.03) { water(b, px, pz); return; } if (W.ob(b.x, b.z)) { b.s = 'ob'; return; } if (f !== 'water' && W.cliff(px, pz) < 0) { b.lx = px; b.lz = pz; } if (b.t > 45) b.s = 'rest';
  }
  function water(b) { b.s = 'water'; b.wxp = b.x; b.wzp = b.z; if (!b.rock) b.y = 0; b.vx = b.vy = b.vz = 0; }
  /** Drapeau : un cylindre fin, seulement pour les balles basses. */
  function pin(h, b, px, pz) { if (b.y > h.cupY + 2.1 || b.y < h.cupY) return; const dx = b.x - px, dz = b.z - pz, l = dx * dx + dz * dz; if (l < 1e-9) return; const t = clamp(((h.cup[0] - px) * dx + (h.cup[1] - pz) * dz) / l, 0, 1), nx = px + dx * t - h.cup[0], nz = pz + dz * t - h.cup[1], d = Math.hypot(nx, nz), r = .011 + BR; if (d >= r || d < 1e-6) return; const ux = nx / d, uz = nz / d, vn = b.vx * ux + b.vz * uz; if (vn >= 0) return; b.x = h.cup[0] + ux * r; b.z = h.cup[1] + uz * r; b.vx = (b.vx - 1.22 * vn * ux) * .55; b.vz = (b.vz - 1.22 * vn * uz) * .55; b.vy *= .7; b.ev = { k: 'pin', v: -vn }; }
  function advance(W, b, h, w) { const px = b.x, pz = b.z; step(W, b, h, w); if (b.s === 'fly' && Math.abs(b.x - h.cup[0]) < 1.5 && Math.abs(b.z - h.cup[1]) < 1.5) pin(h, b, px, pz); }
  /** Un pas pour toutes les balles en jeu : chacune avance, puis celles qui se touchent échangent leur élan (masses égales). Renvoie le choc le plus fort { i, j, v }. b.m : balle déplacée par un choc. */
  const BD = 2 * BR, BE = .78;
  function group(W, bs, h, w) {
    const P0 = bs.map((b) => [b.x, b.y, b.z]); for (const b of bs) advance(W, b, h, w); let top = null;
    for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) {
      const a = bs[i], b = bs[j], p = P0[i], q = P0[j]; if ((a.s !== 'fly' && b.s !== 'fly') || (a.s !== 'fly' && a.s !== 'rest') || (b.s !== 'fly' && b.s !== 'rest')) continue;
      const rx = q[0] - p[0], ry = q[1] - p[1], rz = q[2] - p[2], r2 = rx * rx + ry * ry + rz * rz; if (r2 > 1) continue; const dx = b.x - a.x - rx, dy = b.y - a.y - ry, dz = b.z - a.z - rz, A = dx * dx + dy * dy + dz * dz, B = rx * dx + ry * dy + rz * dz, C = r2 - BD * BD; let t = 0;
      if (B >= 0 || A < 1e-14) continue; if (C > 0) { const D = B * B - A * C; if (D < 0) continue; t = (-B - Math.sqrt(D)) / A; if (t > 1) continue; } else if (r2 < BD * BD * .5) continue;   // balles posées au même point : pas de choc
      let nx = rx + dx * t, ny = ry + dy * t, nz = rz + dz * t; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l; const vn = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny + (a.vz - b.vz) * nz; if (vn <= 0) continue;
      const J = (1 + BE) / 2 * vn; for (const [o, e, k] of [[a, p, -J], [b, q, J]]) {
        o.x = e[0] + (o.x - e[0]) * t; o.y = e[1] + (o.y - e[1]) * t; o.z = e[2] + (o.z - e[2]) * t;
        if (o.s === 'rest') { o.s = 'fly'; o.on = true; o.t = o.air = o.hits = o.cr = o.low = 0; o.lx = o.ox = o.x; o.lz = o.oz = o.z; o.m = true; }
        o.vx += k * nx; o.vy += k * ny; o.vz += k * nz; if (o.on) { const g = tip(W, o.x, o.z); if (o.vx * g[0] + o.vy * g[1] + o.vz * g[2] > .42) o.on = false; }
      }
      if (!top || vn > top.v) top = { i, j, v: vn };
    }
    return top;
  }
  /** Simule jusqu'à l'arrêt (IA, tests, aperçus). */
  function run(W, b, h, w, max = 60, cb) { const n = max / DT; for (let i = 0; i < n && b.s === 'fly'; i++) { advance(W, b, h, w); if (cb && cb(b, i) === false) break; } return b; }

  // Correspondance puissance → vitesse : la distance parcourue est proportionnelle à la jauge (sol plat, sans vent)
  const FLAT = (() => { const h = { cup: [1e6, 1e6], cupY: -99 }; return { h: () => 0, ground: () => 0, deck: () => null, grad: () => [0, 0], surf: () => 'fair', near: () => [], ob: () => false, cliff: () => -99, hole: h }; })(), TAB = [];
  function dist(c, f, e = 0) { const k = CL[c], b = ball(0, BR, 0), el = (k.a + e) * Math.PI / 180, v = k.v * f, sp = k.w * .10472 * f; Object.assign(b, { vx: 0, vy: Math.sin(el) * v, vz: Math.cos(el) * v, wx: -sp, s: 'fly', on: false, cr: 0 }); let carry = 0, top = 0; run(FLAT, b, FLAT.hole, null, 40, (q) => { top = Math.max(top, q.y); if (!carry && q.hits) carry = q.z; }); return { carry, total: b.z, top }; }
  function table(c) { if (TAB[c]) return TAB[c]; const n = 14, t = []; for (let i = 0; i <= n; i++) t.push(i ? dist(c, i / n).total : 0); for (let i = 1; i <= n; i++) t[i] = Math.max(t[i], t[i - 1] + .01); const d = dist(c, 1); return TAB[c] = { t, n, max: t[n], carry: d.carry, top: d.top }; }
  function speedOf(c, p) { const T = table(c), d = clamp(p, 0, 1) * T.max; let i = 1; while (i < T.n && T.t[i] < d) i++; return (i - 1 + (d - T.t[i - 1]) / (T.t[i] - T.t[i - 1])) / T.n; }
  /** Distance totale indicative (m) d'un club à pleine puissance selon la position de la balle. */
  const reach = (c, lie = 'fair') => { if (CL[c].putt) return 45; const e = CL[c].lie[LIE[lie] === undefined ? 1 : LIE[lie]]; return e >= 1 ? table(c).max : distEff(c, e); }, RC = {};
  const distEff = (c, e) => { const k = c + ':' + e; return RC[k] || (RC[k] = dist(c, e).total); };

  /** Après une balle perdue : au bord de l'eau (jamais plus près du trou), ou retour au point de départ du coup. */
  function drop(W, b, h) {
    if (b.s === 'water') {
      const D = (x, z) => Math.hypot(x - h.cup[0], z - h.cup[1]), d0 = D(b.lx, b.lz); let best = null;
      for (let r = 1; r < 46 && !best; r += 1.5) for (let k = 0; k < 24; k++) { const a = k * TAU / 24, x = b.lx + Math.cos(a) * r, z = b.lz + Math.sin(a) * r; if (W.waterSd(x, z) < 2.6 || W.cliff(x, z) > -5 || W.ob(x, z) || D(x, z) < d0 - .5 || W.surf(x, z) === 'sand' || W.deck(x, z) || blocked(W, x, z, .8)) continue; const g = W.grad(x, z), s = Math.hypot(g[0], g[1]) + D(x, z) * .004; if (s > .5) continue; if (!best || s < best[2]) best = [x, z, s]; }
      if (best) return [best[0], best[1]];
    }
    return [b.ox, b.oz];
  }
  function blocked(W, x, z, r) { const y = W.h(x, z); for (const e of W.near(x, z)) { if (e.t === 0 && Math.hypot(e.x - x, e.z - z) < e.r + r && e.y1 > y) return e; if (e.t === 1) { const u = x - e.x, w = z - e.z, a = Math.abs(e.c * u - e.s * w) - e.hx, b = Math.abs(e.s * u + e.c * w) - e.hz; if (Math.max(a, b) < r && e.y + e.hy > y) return e; } } return null; }
  const lieOf = (W, b) => W.surf(b.x, b.z);
  /** Erreur d'un coup humain : petite, selon le club, la puissance et la position. */
  function error(c, p, lie, rnd) { const k = CL[c], l = LIE[lie] || 1, g = () => (rnd() + rnd() + rnd() - 1.5) / .5, m = [.75, .9, 1.25, 1.9, 1.7][l] * (p > .96 ? 1.35 : .55 + .45 * p); return { ny: g() * k.acc * .0105 * m, np: k.putt ? g() * .006 : g() * .009 * m }; }
  M.phys = { BR, CUP, CUPD, DT, SURF, LIE, ball, rest, strike, step: advance, group, run, launch, table, reach, dist, speedOf, puttMax, drop, blocked, lieOf, error, wind };

  // ── IA : essaie des coups dans la vraie physique, garde le meilleur, puis ajoute l'erreur de son niveau ──
  const LO = { yaw: 1.95, pow: .06, putt: 1.6, pp: .14, tries: 14, dumb: .14, read: .7 }, HI = { yaw: 1.2, pow: .038, putt: 1.05, pp: .095, tries: 24, dumb: .02, read: .92 };   // joueur moyen, bon joueur
  const gauss = () => { let a = 0; for (let i = 0; i < 6; i++) a += Math.random(); return (a - 3) / .7071; };
  const value = (W, h, b) => {   // coût d'une position : distance utile restante + pénalité de surface
    if (b.s === 'cup') return -20; const d = Math.hypot(b.x - h.cup[0], b.z - h.cup[1]); if (b.s === 'water' || b.s === 'ob') return d + 130; const f = W.surf(b.x, b.z), p = project(h.line, b.x, b.z), r = Math.max(d, (h.len - p.s) * .97);
    return r + { tee: 0, green: -9, fringe: -5, fair: 0, semi: 5, rough: 16, sand: 24, path: 8, ob: 130, water: 130 }[f] + Math.max(0, p.d - 26) * .6;
  };
  M.ai = {
    /** Générateur de coup : chaque appel à next() fait un essai, pour étaler le calcul sur plusieurs images. Résultat : paramètres du tir. */
    *plan(W, h, b0, wd, s = 0) {   // s : 0 moyen … 1 difficile
      const L = {}, lie = W.surf(b0.x, b0.z), d = Math.hypot(h.cup[0] - b0.x, h.cup[1] - b0.z), to = Math.atan2(h.cup[0] - b0.x, h.cup[1] - b0.z), PT = CL.length - 1; for (const k in LO) L[k] = lerp(LO[k], HI[k], s); L.tries = Math.round(L.tries);
      if (lie === 'green' || (lie === 'fringe' && d < 9)) {
        const m = puttMax(d); let y = to, p = clamp((d + .35) / m, .02, 1); for (let k = 0; k < 9; k++) {
          const b = strike(W, rest(W, b0.x, b0.z), { c: PT, y, p, m }, lie); let best = 1e9, bx = 0, bz = 0; run(W, b, h, null, 20, (q) => { const e = Math.hypot(q.x - h.cup[0], q.z - h.cup[1]); if (e < best) { best = e; bx = q.x; bz = q.z; } }); if (b.s === 'cup') break;
          const ex = b.x - h.cup[0], ez = b.z - h.cup[1], lat = ((h.cup[1] - bz) * Math.sin(y) - (h.cup[0] - bx) * Math.cos(y)), past = ex * Math.sin(y) + ez * Math.cos(y); y -= lat / Math.max(1.2, d) * .9; p = clamp(p * (1 - clamp((past - .4) / Math.max(2.5, d), -.35, .35) * .75), .015, 1); yield null;
        }
        return { c: PT, y: to + wrap(y - to) * L.read + gauss() * L.putt * .0105, e: 0, p: clamp(p * (1 + gauss() * L.pp), .015, 1), m, sx: 0, sy: 0 };
      }
      const p0 = project(h.line, b0.x, b0.z), cand = []; let best = null; const tee = lie === 'tee';
      for (let c = 0; c < PT; c++) { if (c === 0 && !tee) continue; const r = reach(c, lie); if (c < 4 && (lie === 'sand' || lie === 'rough') && d < 260) continue; if (r * .99 >= d) { cand.push([c, to, clamp(d / r, .12, 1)]); } else { const g = at(h.line, p0.s + r * .97); cand.push([c, Math.atan2(g[0] - b0.x, g[1] - b0.z), .98]); if (r * .85 > 60) { const q = at(h.line, p0.s + r * .84); cand.push([c, Math.atan2(q[0] - b0.x, q[1] - b0.z), .86]); } } }
      const near1 = cand.filter((q) => Math.abs(wrap(q[1] - to)) < 1.2 && reach(q[0], lie) * .99 >= d).slice(-4), long = cand.filter((q) => !(reach(q[0], lie) * .99 >= d)).slice(0, 6); let set = near1.length ? near1.slice().reverse().concat(long.slice(0, 2)) : long; if (!set.length) set = [[7, to, .8]];
      const ev = (c, y, p, e) => { const b = strike(W, rest(W, b0.x, b0.z), { c, y, p, e, sx: 0, sy: 0 }, lie); run(W, b, h, wd && L.read > .6 ? wd : null, 25); const s = value(W, h, b), q = { c, y, p, e, s, b }; if (!best || s < best.s) best = q; return q; };
      let n = 0; for (const [c, y, p] of set) { ev(c, y, p, 0); n++; yield null; if (n >= L.tries) break; }
      for (let r = 0; n < L.tries; r++) {
        const q = best, g = q.b, rx = g.x - b0.x, rz = g.z - b0.z, gl = Math.hypot(rx, rz) || 1;
        if (r === 0 && g.s !== 'cup' && reach(q.c, lie) * .99 >= d) { ev(q.c, q.y + wrap(to - Math.atan2(rx, rz)), clamp(q.p * d / gl, .08, 1), q.e); n++; yield null; continue; }
        const w = r < 3 ? 1 : .45; ev(q.c, q.y + (Math.random() - .5) * .3 * w, clamp(q.p * (1 + (Math.random() - .5) * .26 * w), .08, 1), clamp(q.e + (Math.random() - .5) * 8 * w, CL[q.c].da[0], CL[q.c].da[1])); n++; yield null;
      }
      let c = best.c; if (Math.random() < L.dumb) c = clamp(c + (Math.random() < .5 ? -1 : 1), tee ? 0 : 1, PT - 1);
      const k = lie === 'sand' ? 1.5 : lie === 'rough' ? 1.3 : 1; return { c, y: best.y + gauss() * L.yaw * .0175 * k, e: best.e, p: clamp(best.p * (1 + gauss() * L.pow * k), .06, 1), sx: 0, sy: 0 };
    },
    value,
  };

  // ── Déplacements ── voiturette : moteur, frein, braquage progressif, inertie, suspension ; marcheur : course et collisions
  const VMAX = { path: 10, tee: 5, fair: 8.8, semi: 8, rough: 6.6, sand: 2.8, green: 2, fringe: 5, ob: 4, water: 1 }, GRIP = { path: 10, fair: 6.5, semi: 6, rough: 5, sand: 3.2 }, WB = 1.6, TW = 1;
  /** Profondeur d'intrusion dans une zone interdite aux véhicules : green, départ, eau, limites. */
  function banned(W, x, z, y, foot) {
    let d = 0, k = ''; const set = (v, n) => { if (v > d) { d = v; k = n; } }, o = Math.max(Math.abs(x), Math.abs(z)) - W.OBL - (foot ? 4 : 0); set(o, 'limite'); if (W.deck(x, z) && y > W.deck(x, z).y - .7) return { d, k }; const h = W.h(x, z); set((foot ? -.12 : .16) - h, 'eau'); set(W.cliff(x, z) - (foot ? .6 : 0), 'falaise');
    if (!foot) { set(.7 - W.sd(1, x, z), 'green'); for (const t of W.holes) if (Math.abs(x - t.tee.x) < 12 && Math.abs(z - t.tee.z) < 12) set(-.1 - W.teeSd(t.i, x, z), 'départ'); } return { d, k };
  }
  /** Repousse un disque hors des obstacles ; renvoie la normale et la profondeur du contact. */
  function push(W, p, r, y, others) {
    let hit = null; const out = (nx, nz, d, o) => { p[0] += nx * d; p[1] += nz * d; if (!hit || d > hit.d) hit = { nx, nz, d, o }; };
    for (const e of W.near(p[0], p[1])) {
      if (e.t === 0 && e.y1 > y + .12 && e.y0 < y + 1.6) { const dx = p[0] - e.x, dz = p[1] - e.z, q = Math.hypot(dx, dz) || 1e-6; if (q < e.r + r) out(dx / q, dz / q, e.r + r - q, e); }
      else if (e.t === 1 && e.y + e.hy > y + .12 && e.y - e.hy < y + 1.6) { const u = p[0] - e.x, w = p[1] - e.z, a = e.c * u - e.s * w, b = e.s * u + e.c * w, ca = clamp(a, -e.hx, e.hx), cb = clamp(b, -e.hz, e.hz); let dx = a - ca, dz = b - cb, q = Math.hypot(dx, dz), d; if (q > r) continue; if (q > 1e-6) { dx /= q; dz /= q; d = r - q; } else { const ea = e.hx - Math.abs(a), eb = e.hz - Math.abs(b); if (ea < eb) { dx = Math.sign(a) || 1; dz = 0; d = ea + r; } else { dx = 0; dz = Math.sign(b) || 1; d = eb + r; } } out(e.c * dx + e.s * dz, -e.s * dx + e.c * dz, d, e); }
    }
    for (const o of others || []) { const dx = p[0] - o.x, dz = p[1] - o.z, q = Math.hypot(dx, dz) || 1e-6; if (q < o.r + r) out(dx / q, dz / q, o.r + r - q, o); } return hit;
  }
  const discs = (c) => [.62, -.62].map((k) => ({ x: c.x + Math.sin(c.yaw) * k, z: c.z + Math.cos(c.yaw) * k, r: .66 }));
  const newCart = (W, x, z, yaw) => { const c = { x, z, yaw, v: 0, u: 0, st: 0, y: 0, vy: 0, pi: 0, ro: 0, sp: 0, wy: [0, 0, 0, 0], a: 0, surf: 'path' }; c.y = W.ground(x, z); seat(W, c, 1); return c; };
  /** Appuis des quatre roues : hauteur, tangage et roulis amortis. */
  function seat(W, c, dt) {
    const s = Math.sin(c.yaw), k = Math.cos(c.yaw), w = [[.5, .8], [-.5, .8], [.5, -.8], [-.5, -.8]].map(([u, v]) => W.ground(c.x + k * u + s * v, c.z - s * u + k * v, c.y + .5)); c.wy = w; const y = (w[0] + w[1] + w[2] + w[3]) / 4, pi = -Math.atan(((w[0] + w[1]) - (w[2] + w[3])) / 2 / WB) - clamp(c.a * .009, -.05, .05), ro = Math.atan(((w[0] + w[2]) - (w[1] + w[3])) / 2 / TW) + clamp(c.v * c.v * Math.tan(c.st) / WB * .006, -.07, .07);
    if (dt >= 1) { c.y = y; c.vy = 0; c.pi = pi; c.ro = ro; return; } c.vy += ((y - c.y) * 190 - c.vy * 19) * dt; c.y += c.vy * dt; if (c.y < y - .07) { c.y = y - .07; c.vy = Math.max(0, c.vy); } if (c.y > y + .16) { c.y = y + .16; c.vy = Math.min(0, c.vy); } const f = 1 - Math.exp(-11 * dt); c.pi += (pi - c.pi) * f; c.ro += (ro - c.ro) * f;
  }
  /** q = { t: gaz -1..1, s: volant -1..1 (gauche positif) }. Renvoie { hit, zone }. */
  function drive(W, c, q, dt, others) {
    if (!(dt > 1e-6)) return { hit: 0, zone: '' };
    const f = W.surf(c.x, c.z), s = Math.sin(c.yaw), k = Math.cos(c.yaw), vm = VMAX[f] || 6, gr = W.deck(c.x, c.z) ? [0, 0] : W.grad(c.x, c.z), sl = gr[0] * s + gr[1] * k, v0 = c.v, ev = { hit: 0, zone: '' }; c.surf = f; let a = 0;
    if (q.t * c.v < -.05) a = q.t * 7.5; else if (q.t) { const m = q.t > 0 ? vm : vm * .42; a = q.t * 3.6 * Math.max(0, 1 - Math.abs(c.v) / m); } else a = -Math.sign(c.v) * Math.min(Math.abs(c.v) / dt, 1.5 + .22 * Math.abs(c.v));
    if (Math.abs(c.v) > vm) a -= Math.sign(c.v) * Math.min(5, (Math.abs(c.v) - vm) * 2.5); if (q.t || Math.abs(c.v) > .35) a -= 9.81 * sl * .5; c.v += a * dt; if (!q.t && Math.abs(c.v) < .12) c.v = 0; c.a += ((c.v - v0) / dt - c.a) * Math.min(1, dt * 8);
    const lim = .56 / (1 + .028 * c.v * c.v), ts = clamp(q.s, -1, 1) * lim; c.st += clamp(ts - c.st, -2.1 * dt, 2.1 * dt); const dy = c.v / WB * Math.tan(c.st) * dt, cd = Math.cos(dy), sd = Math.sin(dy), v = c.v * cd - c.u * sd, u = c.u * cd + c.v * sd; c.yaw = wrap(c.yaw + dy); c.v = v; c.u = -(-u) * Math.exp(-(GRIP[f] || 5) * dt) * (Math.abs(u) < .01 ? 0 : 1);
    const s2 = Math.sin(c.yaw), k2 = Math.cos(c.yaw), ox = c.x, oz = c.z, at0 = deepest(W, c); c.x += (s2 * c.v - k2 * c.u) * dt; c.z += (k2 * c.v + s2 * c.u) * dt; c.sp += c.v * dt / .235;
    for (let i = 0; i < 2; i++) { const o = i ? -.62 : .62, p = [c.x + s2 * o, c.z + k2 * o], x0 = p[0], z0 = p[1], h = push(W, p, .66, c.y, others); if (!h) continue; c.x += p[0] - x0; c.z += p[1] - z0; const vx = s2 * c.v - k2 * c.u, vz = k2 * c.v + s2 * c.u, n = vx * h.nx + vz * h.nz; if (n < 0) { ev.hit = Math.max(ev.hit, -n); const wx = vx - 1.2 * n * h.nx, wz = vz - 1.2 * n * h.nz; c.v = wx * s2 + wz * k2; c.u = -wx * k2 + wz * s2; const side = (h.nx * k2 - h.nz * s2) * (i ? -1 : 1); c.yaw = wrap(c.yaw + side * Math.min(.05, -n * .012)); } }
    const at1 = deepest(W, c); if (at1.d > at0.d + 1e-4 && at1.d > 0) { const tx = c.x, tz = c.z; c.z = oz; let b = deepest(W, c); if (b.d > at0.d + 1e-4) { c.x = ox; c.z = tz; b = deepest(W, c); if (b.d > at0.d + 1e-4) c.z = oz; } else if (Math.abs(tx - ox) < 1e-5) c.x = ox; const m = Math.hypot(c.x - ox, c.z - oz) / dt; ev.zone = at1.k; c.v = Math.sign(c.v) * Math.min(Math.abs(c.v) * .9, m + .2); }
    const up = W.h(c.x + s2 * Math.sign(c.v) * 1.2, c.z + k2 * Math.sign(c.v) * 1.2) - W.h(c.x, c.z); if (up > 1.05 && !W.deck(c.x, c.z)) { c.x = ox; c.z = oz; c.v *= -.1; ev.zone = ev.zone || 'pente'; } seat(W, c, dt); return ev;
  }
  function deepest(W, c) { const s = Math.sin(c.yaw), k = Math.cos(c.yaw); let o = { d: 0, k: '' }; const dk = W.deck(c.x, c.z); if (dk && c.y > dk.y - .7) return o; for (const [u, v] of [[.5, 1.05], [-.5, 1.05], [.5, -1.05], [-.5, -1.05]]) { const b = banned(W, c.x + k * u + s * v, c.z - s * u + k * v, c.y + .3); if (b.d > o.d) o = b; } return o; }
  const newWalker = (W, x, z, yaw) => ({ x, z, yaw, y: W.ground(x, z), v: 0, vx: 0, vz: 0, ph: 0 });
  /** q = { x, z: direction voulue (monde, norme 0..1), run }. */
  function walk(W, p, q, dt, others) {
    if (!(dt > 1e-6)) return W.surf(p.x, p.z);
    const f = W.surf(p.x, p.z), sp = (q.run ? 7 : 4.6) * (f === 'sand' ? .6 : f === 'rough' ? .9 : 1), l = Math.min(1, Math.hypot(q.x, q.z)), e = 1 - Math.exp(-9 * dt); p.vx += (q.x * sp - p.vx) * e; p.vz += (q.z * sp - p.vz) * e; if (l < .05 && Math.hypot(p.vx, p.vz) < .05) p.vx = p.vz = 0; const ox = p.x, oz = p.z, b0 = banned(W, ox, oz, p.y, true).d; p.x += p.vx * dt; p.z += p.vz * dt;
    const a = [p.x, p.z]; push(W, a, .3, p.y, others); p.x = a[0]; p.z = a[1]; const no = () => banned(W, p.x, p.z, p.y, true).d > b0 + 1e-4 || W.ground(p.x, p.z, p.y + .6) - p.y > 1.1 * Math.max(.06, Math.hypot(p.x - ox, p.z - oz)) + .35; if (no()) { const tx = p.x, tz = p.z; p.z = oz; if (no()) { p.x = ox; p.z = tz; if (no()) p.z = oz; } else p.x = tx; }
    const dx = p.x - ox, dz = p.z - oz, m = Math.hypot(dx, dz) / dt; p.v += (m - p.v) * Math.min(1, dt * 14); if (l > .05 && m > .2) p.yaw = wrap(p.yaw + wrap(Math.atan2(p.vx, p.vz) - p.yaw) * (1 - Math.exp(-11 * dt))); p.ph = (p.ph + p.v * dt / lerp(1.15, 2.5, sm(1.5, 5.5, p.v))) % 1; const g = W.ground(p.x, p.z, p.y + .6); p.y += (g - p.y) * (1 - Math.exp(-18 * dt)); return f;
  }
  M.move = { newCart, drive, seat, discs, newWalker, walk, banned, push, WB };
})();
