const FILES = 'abcdefghijklmnop', HEAVY = ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R'];

export const PATHS = {
  P: 'M20 5c2.8 0 5 2.2 5 5 0 1.8-1 3.4-2.4 4.2C25 16.5 27 19.5 27 24h3v6H10v-6h3c0-4.5 2-7.5 4.4-9.8C16 13.4 15 11.8 15 10c0-2.8 2.2-5 5-5Z',
  R: 'M9 35V30h3V17l-2-3V6h5v3h3V6h4v3h3V6h5v8l-2 3v13h3v5Z',
  N: 'M11 34.5C11 29 13 25 17 22 14.5 21.5 11 22.5 8 24.5L6 22C8 18 12 13 17 9.5L16.5 5 20 7.5C21 7 22 6.8 23 6.8 30 8.5 33.5 16 33 27 32.8 30 32.2 32.5 31.5 34.5Z',
  B: 'M20 3C21.4 3 22.5 4.1 22.5 5.5C22.5 6.3 22.1 7 21.6 7.4C25.4 10.2 27.5 13.6 27.5 17.5C27.5 20 26.5 22 24.8 23.4L26 28H30.5V34.5H9.5V28H14L15.2 23.4C13.5 22 12.5 20 12.5 17.5C12.5 13.6 14.6 10.2 18.4 7.4C17.9 7 17.5 6.3 17.5 5.5C17.5 4.1 18.6 3 20 3Z',
  Q: 'M9.5 34.5V29.5L5.5 11L12.5 20L14.5 7L18 19L20 4L22 19L25.5 7L27.5 20L34.5 11L30.5 29.5V34.5Z',
  K: 'M18.5 3H21.5V6H24.5V9H21.5V12C26.5 13.5 30 17 30 21.5C30 24.5 28.5 26.5 26.5 28H31V34.5H9V28H13.5C11.5 26.5 10 24.5 10 21.5C10 17 13.5 13.5 18.5 12V9H15.5V6H18.5Z'
};

const pts = a => a.map(p => p.map(n => Math.round(n * 1000) / 1000).join(',')).join(' ');
const rot = ([x, y], a, cx = 0, cy = 0) => {
  const t = a * Math.PI / 180, c = Math.cos(t), n = Math.sin(t), dx = x - cx, dy = y - cy;
  return [cx + dx * c - dy * n, cy + dx * n + dy * c];
};
const sqp = (x, y) => [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]];

function square(n, a, c, rr, put0) {
  const T = p => rot(p, a, c, c), cells = [], pieces = [], labels = [];
  for (let f = 0; f < n.f; f++) for (let r = 1; r <= n.r; r++) {
    if (n.ok && !n.ok(f, r)) continue;
    const q = sqp(f, n.r - r), P = q.map(T);
    cells.push({ id: FILES[f] + r, pts: pts(P), v: q.map(p => p.join(',')), x: (P[0][0] + P[2][0]) / 2, y: (P[0][1] + P[2][1]) / 2, s: 1, dark: (f + r) % 2 === 1 });
  }
  put0(T, pieces, labels);
  return { viewBox: n.vb, size: 1.1, ow: .034, seam: .02, font: n.font, light: '#efe6d4', dark: '#b58863', line: null, lw: 0, cells, pieces, labels };
}

function classic(me) {
  return square({ f: 8, r: 8, vb: '-0.6 -0.6 9.2 9.2', font: .34 }, me === 1 ? 180 : 0, 4, null, (T, pieces, labels) => {
    const add = (cell, type, seat, x, y) => { const [X, Y] = T([x, y]); pieces.push({ cell, type, seat, x: X, y: Y }); };
    for (let f = 0; f < 8; f++) {
      add(FILES[f] + 1, HEAVY[f], 0, f + .5, 7.5);
      add(FILES[f] + 2, 'P', 0, f + .5, 6.5);
      add(FILES[f] + 8, HEAVY[f], 1, f + .5, .5);
      add(FILES[f] + 7, 'P', 1, f + .5, 1.5);
      const [X, Y] = T([f + .5, 8.33]);
      labels.push({ text: FILES[f], x: X, y: Y });
    }
    for (let r = 1; r <= 8; r++) { const [X, Y] = T([-.3, 8.5 - r]); labels.push({ text: String(r), x: X, y: Y }); }
  });
}

function four(me, id) {
  const R = [180, -90, 0, 90], ii = id === 'four-hands-2', am = ii ? [2, 0, 1, 3] : [0, 1, 2, 3], sa = ii ? [1, 2, 0, 3] : [0, 1, 2, 3];
  return square({ f: 14, r: 14, vb: '-0.3 -0.3 14.6 14.6', font: 0, ok: (f, r) => (f >= 3 && f <= 10) || (r >= 4 && r <= 11) }, -R[am[me]], 7, null, (T, pieces) => {
    const put = (f, r, type, seat) => { const [X, Y] = T([f + .5, 14.5 - r]); pieces.push({ cell: FILES[f] + r, type, seat: sa[seat], x: X, y: Y }); };
    for (let i = 0; i < 8; i++) {
      put(3 + i, 1, HEAVY[i], 2); put(3 + i, 2, 'P', 2);
      put(3 + i, 14, HEAVY[i], 0); put(3 + i, 13, 'P', 0);
      put(13, 4 + i, HEAVY[i], 1); put(12, 4 + i, 'P', 1);
      put(0, 4 + i, HEAVY[i], 3); put(1, 4 + i, 'P', 3);
    }
  });
}

function double(me) {
  const T = p => rot(p, me === 1 || me === 3 ? 180 : 0, 8, 4), cells = [], pieces = [], labels = [];
  for (let f = 0; f < 16; f++) for (let r = 1; r <= 8; r++) {
    const q = sqp(f, 8 - r), P = q.map(T);
    cells.push({ id: FILES[f] + r, pts: pts(P), v: q.map(p => p.join(',')), x: (P[0][0] + P[2][0]) / 2, y: (P[0][1] + P[2][1]) / 2, s: 1, dark: (f + r) % 2 === 1 });
  }
  const add = (cell, type, seat, x, y) => { const [X, Y] = T([x, y]); pieces.push({ cell, type, seat, x: X, y: Y }); };
  for (const [o, low, high] of [[0, 2, 3], [8, 0, 1]]) {
    for (let i = 0; i < 8; i++) {
      const f = o + i;
      add(FILES[f] + 1, HEAVY[i], low, f + .5, 7.5);
      add(FILES[f] + 2, 'P', low, f + .5, 6.5);
      add(FILES[f] + 8, HEAVY[i], high, f + .5, .5);
      add(FILES[f] + 7, 'P', high, f + .5, 1.5);
    }
  }
  for (let f = 0; f < 16; f++) { const [X, Y] = T([f + .5, 8.33]); labels.push({ text: FILES[f], x: X, y: Y }); }
  for (let r = 1; r <= 8; r++) { const [X, Y] = T([-.3, 8.5 - r]); labels.push({ text: String(r), x: X, y: Y }); }
  const a = T([8, 0]), b = T([8, 8]);
  return { viewBox: '-0.6 -0.6 17.2 9.2', size: 1.1, ow: .034, seam: .02, font: .34, light: '#f0d9b5', dark: '#b58863', line: null, lw: 0, joint: { x1: a[0], y1: a[1], x2: b[0], y2: b[1], c: '#3a2a1a', w: .06 }, cells, pieces, labels };
}

function fourPlayers(me) {
  const cells = [], pieces = [], H = 4 * (1 + Math.SQRT2), D = (H + 4) / 2;
  const rotate = ([x, y], deg) => {
    const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    return [x * c - y * s, x * s + y * c];
  };
  const baseVertex = (u, depth) => {
    const left = [-4, H], right = [4, H], lm = [-D, D], rm = [D, D], center = [0, 0];
    if (u === 0) return left.map((v, k) => v + (lm[k] - v) * depth / 4);
    if (u === 8) return right.map((v, k) => v + (rm[k] - v) * depth / 4);
    if (depth <= 2) return [-4 + u, H - depth * 1.15];
    const inner = u <= 4
      ? [-D + D * u / 4, D - D * u / 4]
      : [D * (u - 4) / 4, D - D * (u - 4) / 4];
    if (depth === 4) return inner;
    const middle = [-4 + u, H - 2.3];
    return middle.map((v, k) => (v + inner[k]) / 2);
  };
  const vertex = (seat, u, depth) => rotate(baseVertex(u, depth), -seat * 90 + me * 90);
  for (let r = 4; r >= 1; r--) for (let f = 0; f < 32; f++) {
    const seat = Math.floor(f / 8), u = f % 8, depth = 4 - r;
    const q = [vertex(seat, u, depth), vertex(seat, u + 1, depth), vertex(seat, u + 1, depth + 1), vertex(seat, u, depth + 1)];
    const x = q.reduce((s, p) => s + p[0], 0) / 4, y = q.reduce((s, p) => s + p[1], 0) / 4;
    const side = Math.min(...q.map((p, k) => Math.hypot(p[0] - q[(k + 1) % 4][0], p[1] - q[(k + 1) % 4][1])).filter(n => n > .001));
    const sector = Math.floor(f / 8), file = sector < 2 ? f % 8 : 7 - (f % 8);
    cells.push({ id: `f${f}r${r}`, pts: pts(q), v: q.map(p => p.join(',')), x, y, s: side, dark: (file + r + (sector >= 2 ? 1 : 0)) % 2 === 1 });
  }
  const order = [HEAVY, HEAVY, HEAVY.slice().reverse(), HEAVY.slice().reverse()];
  for (let seat = 0; seat < 4; seat++) for (let i = 0; i < 8; i++) {
    const f = seat * 8 + (seat < 2 ? i : 7 - i);
    pieces.push({ cell: `f${f}r4`, type: order[seat][i], seat });
    pieces.push({ cell: `f${f}r3`, type: 'P', seat });
  }
  const outline = pts([[-4, H], [4, H], [H, 4], [H, -4], [4, -H], [-4, -H], [-H, -4], [-H, 4]].map(p => rotate(p, me * 90)));
  const pieceCenters = cells.map(c => {
    const match = /^f(\d+)r(\d+)$/.exec(c.id), f = Number(match[1]), r = Number(match[2]), seat = Math.floor(f / 8), u = f % 8;
    const y = r === 4 ? H - .575 : r === 3 ? H - 1.725 : c.y;
    return r >= 3 ? rotate([-3.5 + u, y], -seat * 90 + me * 90) : [c.x, c.y];
  });
  return { viewBox: `${-H - .3} ${-H - .3} ${2 * H + .6} ${2 * H + .6}`, size: 1.1, variableSize: true, pieceSize: .9, pieceCenters, ow: .034, seam: 0, font: 0, light: '#efe6d4', dark: '#b58863', line: '#3a2a1a', lw: .035, join: 'miter', outline, cells, pieces, labels: [] };
}

function circularSmall(me) {
  const cells = [], pieces = [], dashes = [], cx = 8, cy = 8, inner = 2.35, outer = 7;
  const angle = f => (90 - f * 11.25 + me * 90) * Math.PI / 180;
  const vertex = (f, ring) => {
    const a = angle(f), r = inner + (outer - inner) * ring / 4;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  };
  const add = (f, r, type, seat, dir) => pieces.push({ cell: `f${f}r${r}`, type, seat, dir });
  for (let r = 4; r >= 1; r--) for (let f = 0; f < 32; f++) {
    const q = [vertex(f, r - 1), vertex(f + 1, r - 1), vertex(f + 1, r), vertex(f, r)];
    const x = q.reduce((s, p) => s + p[0], 0) / 4, y = q.reduce((s, p) => s + p[1], 0) / 4;
    const side = Math.min(...q.map((p, k) => Math.hypot(p[0] - q[(k + 1) % 4][0], p[1] - q[(k + 1) % 4][1])).filter(n => n > .001));
    cells.push({ id: `f${f}r${r}`, pts: pts(q), v: q.map(p => p.join(',')), x, y, s: side, dark: (f + r) % 2 === 1 });
  }
  for (let seat = 0; seat < 4; seat++) {
    const q = (seat * 8) % 32, kingFile = q, queenFile = (q + 31) % 32;
    ['R', 'N', 'B', 'K'].forEach((type, n) => add(kingFile, 4 - n, type, seat));
    ['R', 'N', 'B', 'Q'].forEach((type, n) => add(queenFile, 4 - n, type, seat));
    for (let r = 1; r <= 4; r++) {
      add((q + 1) % 32, r, 'P', seat, 1);
      add((q + 30) % 32, r, 'P', seat, -1);
    }
    for (const boundary of [q, (q + 31) % 32]) {
      const a = vertex(boundary, 0), b = vertex(boundary, 4);
      dashes.push(`M${a[0]} ${a[1]}L${b[0]} ${b[1]}`);
    }
  }
  return { viewBox: '0 0 16 16', size: 1.1, variableSize: true, pieceSize: .9, ow: .034, seam: 0, font: 0, light: '#efe6d4', dark: '#b58863', line: '#3a2a1a', lw: .025, join: 'round', cells, pieces, labels: [], dashes };
}

function three(me) {
  const R = 50, H = R * Math.sqrt(3) / 2, KEYS = ['w', 'b', 'r'], PHI = { w: 0, b: 240, r: 120 };
  const G = [0, .3, .58, .8, 1];
  const rad = d => d * Math.PI / 180;
  const V0 = [-R / 2, -H], BM = [0, -H], M5 = [-R * .75, -H / 2], O = [0, 0];
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const rotp = (p, d) => { const t = rad(d), c = Math.cos(t), s = Math.sin(t); return [p[0] * c - p[1] * s, p[0] * s + p[1] * c]; };
  const mir = p => [-p[0], p[1]];
  const X = [0, 1, 2, 3, 4].map(i => {
    const u = i / 4, B = mix(V0, BM, u), E = mix(M5, O, u), len = Math.hypot(E[0] - B[0], E[1] - B[1]);
    const a0 = rad(90 + 30 * (1 - u) * (1 - u)), a1 = rad(120 - 30 * u * u), d0 = [Math.cos(a0), Math.sin(a0)], d1 = [Math.cos(a1), Math.sin(a1)];
    return G.map(t => {
      const t2 = t * t, t3 = t2 * t, h0 = 2 * t3 - 3 * t2 + 1, h1 = t3 - 2 * t2 + t, h2 = -2 * t3 + 3 * t2, h3 = t3 - t2;
      return [0, 1].map(c => h0 * B[c] + h1 * len * d0[c] + h2 * E[c] + h3 * len * d1[c]);
    });
  });
  const base = PHI[KEYS[me]], scr = p => { const q = rotp(p, -base); return [q[0], -q[1]]; };
  const vk = p => Math.round(p[0] * 1e3) + ',' + Math.round(p[1] * 1e3);
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const cells = [], pieces = [], labels = [], bb = [1e9, 1e9, -1e9, -1e9];
  const grow = (x, y, e) => { bb[0] = Math.min(bb[0], x - e); bb[1] = Math.min(bb[1], y - e); bb[2] = Math.max(bb[2], x + e); bb[3] = Math.max(bb[3], y + e); };
  let minS = 1e9;
  KEYS.forEach((k, seat) => {
    for (let f = 0; f < 8; f++) for (let r = 1; r <= 4; r++) {
      const m = f >= 4, i = m ? 7 - f : f, j = r - 1;
      const q = [X[i][j], X[i + 1][j], X[i + 1][j + 1], X[i][j + 1]].map(p => rotp(m ? mir(p) : p, PHI[k]));
      const P = q.map(scr), x = (P[0][0] + P[2][0]) / 2, y = (P[0][1] + P[2][1]) / 2;
      const w = (dist(P[0], P[1]) + dist(P[3], P[2])) / 2, h = (dist(P[1], P[2]) + dist(P[0], P[3])) / 2, s = Math.min(w, h);
      minS = Math.min(minS, s);
      P.forEach(p => grow(p[0], p[1], 0));
      const id = `${k}-${FILES[f]}${r}`;
      cells.push({ id, pts: pts(P), v: q.map(vk), x, y, s, dark: (f + r) % 2 === 1 });
      if (r <= 2) pieces.push({ cell: id, type: r === 1 ? HEAVY[f] : 'P', seat, x, y });
    }
  });
  const off = 3.2;
  KEYS.forEach(k => {
    for (let f = 0; f < 8; f++) {
      const [x, y] = scr(rotp([-R / 2 + (f + .5) * R / 8, -H - off], PHI[k]));
      labels.push({ text: FILES[f], x, y });
    }
  });
  const V1 = [R / 2, -H], M1 = [R * .75, -H / 2], nrm = [Math.cos(rad(330)), Math.sin(rad(330))];
  for (let r = 1; r <= 4; r++) {
    const p = mix(V1, M1, (G[r - 1] + G[r]) / 2), [x, y] = scr(rotp([p[0] + nrm[0] * off, p[1] + nrm[1] * off], base));
    labels.push({ text: String(r), x, y });
  }
  labels.forEach(t => grow(t.x, t.y, 1.6));
  const outline = pts([240, 300, 0, 60, 120, 180].map(a => scr([R * Math.cos(rad(a)), R * Math.sin(rad(a))])));
  const m = 1;
  return {
    viewBox: `${(bb[0] - m).toFixed(2)} ${(bb[1] - m).toFixed(2)} ${(bb[2] - bb[0] + 2 * m).toFixed(2)} ${(bb[3] - bb[1] + 2 * m).toFixed(2)}`,
    size: 40 * .9 * minS / 29, ow: .038 * minS, seam: 0, font: 2.3, light: '#f0d9b5', dark: '#b58863', line: '#3a2a1a', lw: .16, join: 'miter', outline, cells, pieces, labels
  };
}

export function layout(id, me) {
  const f = id === 'three' ? three : id === 'four-hands' || id === 'four-hands-2' ? four : id === 'double' ? double : id === 'four-players' ? fourPlayers : id === 'circular-small' ? circularSmall : classic;
  return f(me, id);
}
