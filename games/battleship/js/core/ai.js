export const GRID = 10;
export const SHIPS = [
  { id: 1, len: 5, name: 'Porte-avions' },
  { id: 2, len: 4, name: 'Croiseur' },
  { id: 3, len: 3, name: 'Destroyer' },
  { id: 4, len: 3, name: 'Sous-marin' },
  { id: 5, len: 2, name: 'Torpilleur' }
];
export const SEARCH_STRATEGIES = ['random', 'checker', 'grid', 'diagonal', 'L', 'spiral', 'center', 'edges', 'quadrants', 'density'];
export const HUNT_MODES = ['finish', 'explore'];
export const PLACEMENT_STRATEGIES = ['random', 'noBorder', 'border', 'spread', 'cluster', 'trap', 'mixed'];
export const LEVELS = ['easy', 'normal', 'hard', 'expert'];

const N = GRID;
const D4 = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const D8 = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
const NAMES = ['Barberousse', 'Surcouf', 'Jean Bart', 'Duguay-Trouin', 'Nemo', 'Crochet', 'Bonnet', 'Drake', 'Cousteau', 'Tourville'];

const inb = (r, c) => r >= 0 && c >= 0 && r < N && c < N;
const mat = v => Array.from({ length: N }, () => Array(N).fill(v));
const cells100 = () => { const o = []; for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) o.push([r, c]); return o; };
const between = (a, b, rand) => a + (b - a) * rand();
const ibetween = (a, b, rand) => Math.floor(between(a, b + 1, rand));
const pick = (a, rand) => a[Math.floor(rand() * a.length)];
const shuffle = (a, rand) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1));[a[i], a[j]] = [a[j], a[i]]; } return a; };
const wpick = (items, ws, rand) => {
  let t = 0; for (const w of ws) t += w;
  let x = rand() * t;
  for (let i = 0; i < items.length; i++) { x -= ws[i]; if (x <= 0) return items[i]; }
  return items[items.length - 1];
};

export function rng(seed) {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PLACE_BASE = {
  random: { edge: 0, touch: 0, parallel: 0, corner: 0, orient: 0 },
  noBorder: { edge: -2.5, touch: 0, parallel: 0, corner: 0, orient: 0 },
  border: { edge: 2.5, touch: 0, parallel: 0, corner: 0, orient: 0 },
  spread: { edge: 0, touch: -3, parallel: 0, corner: 0, orient: 0 },
  cluster: { edge: 0, touch: 2.5, parallel: 1, corner: 0, orient: 0 },
  trap: { edge: -0.6, touch: 1.6, parallel: 2.4, corner: 1.4, orient: 0 }
};

const LEVEL_CFG = {
  easy: { search: ['random', 'random', 'L', 'spiral', 'edges', 'quadrants'], parity: 0, noise: 0.5, sloppy: [0.2, 0.35], finish: 0.7, line: 0.4, smart: 0, budget: [4, 10], pend: [2, 3], place: ['random', 'random', 'border', 'noBorder'], tempo: [700, 1500] },
  normal: { search: ['checker', 'diagonal', 'grid', 'quadrants', 'L', 'spiral', 'center'], parity: 0.5, noise: 0.3, sloppy: [0.04, 0.1], finish: 0.6, line: 0.8, smart: 0.3, budget: [6, 14], pend: [2, 3], place: ['random', 'noBorder', 'spread', 'border', 'cluster'], tempo: [550, 1200] },
  hard: { search: ['checker', 'diagonal', 'grid', 'density', 'density'], parity: 1, noise: 0.2, sloppy: [0, 0.03], finish: 0.5, line: 1, smart: 1, budget: [6, 16], pend: [2, 4], place: ['noBorder', 'spread', 'cluster', 'trap', 'mixed'], tempo: [450, 1000] },
  expert: { search: ['density', 'density', 'density', 'checker'], parity: 1, noise: 0.12, sloppy: [0, 0], finish: 0.7, line: 1, smart: 1, budget: [8, 20], pend: [2, 4], place: ['trap', 'mixed', 'trap', 'spread', 'cluster'], tempo: [350, 850] }
};

function placementProfile(strategy, rand) {
  let w;
  if (strategy === 'mixed') {
    w = { edge: between(-2, 2, rand), touch: between(-2, 2, rand), parallel: between(0, 2, rand), corner: between(0, 1.5, rand), orient: between(-1, 1, rand) };
  } else {
    const b = PLACE_BASE[strategy] || PLACE_BASE.random;
    w = {};
    for (const k in b) w[k] = b[k] * between(0.7, 1.3, rand);
    w.orient = strategy === 'random' ? 0 : between(-0.5, 0.5, rand);
  }
  return { strategy, ...w, order: rand() < 0.5 ? 'long' : 'random' };
}

export function createProfile(opts = {}) {
  const seed = (opts.seed ?? Math.random() * 4294967296) >>> 0;
  const rand = rng(seed);
  let level = opts.level || 'normal';
  if (level === 'random') level = pick(LEVELS, rand);
  const L = LEVEL_CFG[level] || LEVEL_CFG.normal;
  const search = SEARCH_STRATEGIES.includes(opts.search) ? opts.search : pick(L.search, rand);
  const place = PLACEMENT_STRATEGIES.includes(opts.placement) ? opts.placement : pick(L.place, rand);
  const mode = HUNT_MODES.includes(opts.hunt) ? opts.hunt : (rand() < L.finish ? 'finish' : 'explore');
  return {
    seed,
    name: opts.name || pick(NAMES, rand),
    level,
    placement: placementProfile(place, rand),
    search: { strategy: search, parity: rand() < L.parity, offset: ibetween(0, 5, rand), noise: L.noise * between(0.5, 1.2, rand) },
    hunt: {
      mode,
      budget: mode === 'finish' ? 0 : ibetween(L.budget[0], L.budget[1], rand),
      maxPending: ibetween(L.pend[0], L.pend[1], rand),
      line: rand() < L.line,
      smart: rand() < L.smart
    },
    sloppy: between(L.sloppy[0], L.sloppy[1], rand),
    tempo: { min: L.tempo[0], max: L.tempo[1] }
  };
}

function placeScore(g, cs, h, p, len) {
  let edge = 0, touch = 0, par = 0, corner = 0;
  const own = new Set(cs.map(([r, c]) => r * N + c));
  const pr = h ? [[-1, 0], [1, 0]] : [[0, -1], [0, 1]];
  for (const [r, c] of cs) {
    if (r === 0 || c === 0 || r === N - 1 || c === N - 1) edge++;
    if ((r === 0 || r === N - 1) && (c === 0 || c === N - 1)) corner = 1;
    for (const [dr, dc] of D8) {
      const rr = r + dr, cc = c + dc;
      if (inb(rr, cc) && g[rr][cc] && !own.has(rr * N + cc)) touch++;
    }
    for (const [dr, dc] of pr) {
      const rr = r + dr, cc = c + dc;
      if (inb(rr, cc) && g[rr][cc]) par++;
    }
  }
  return (p.edge * edge + p.touch * touch + p.parallel * par) / len + p.corner * corner + p.orient * (h ? 1 : -1);
}

const ZERO = { strategy: 'random', edge: 0, touch: 0, parallel: 0, corner: 0, orient: 0, order: 'random' };

export function placeFleet(p, rand = Math.random) {
  for (let t = 0; t < 60; t++) {
    const g = mat(0);
    const ships = p.order === 'random' ? shuffle(SHIPS.slice(), rand) : SHIPS.slice().sort((a, b) => b.len - a.len);
    let ok = true;
    for (const s of ships) {
      const opts = [], ws = [];
      for (const h of [true, false]) {
        for (let r = 0; r < N; r++) {
          for (let c = 0; c < N; c++) {
            const cs = [];
            let free = true;
            for (let i = 0; i < s.len; i++) {
              const rr = h ? r : r + i, cc = h ? c + i : c;
              if (!inb(rr, cc) || g[rr][cc]) { free = false; break; }
              cs.push([rr, cc]);
            }
            if (free) { opts.push(cs); ws.push(Math.exp(placeScore(g, cs, h, p, s.len))); }
          }
        }
      }
      if (!opts.length) { ok = false; break; }
      for (const [r, c] of wpick(opts, ws, rand)) g[r][c] = s.id;
    }
    if (ok) return g;
  }
  return p === ZERO ? mat(0) : placeFleet(ZERO, rand);
}

function buildOrder(strategy, rand) {
  const all = cells100();
  const ring = (k) => {
    const o = [], a = k, b = N - 1 - k;
    for (let c = a; c <= b; c++) o.push([a, c]);
    for (let r = a + 1; r <= b; r++) o.push([r, b]);
    for (let c = b - 1; c >= a; c--) o.push([b, c]);
    for (let r = b - 1; r > a; r--) o.push([r, a]);
    return o;
  };
  let o;
  if (strategy === 'random') return shuffle(all, rand);
  if (strategy === 'checker') {
    o = all.filter(([r, c]) => (r + c) % 2 === 0).concat(all.filter(([r, c]) => (r + c) % 2 === 1));
  } else if (strategy === 'grid') {
    const pr = ([r, c]) => (r % 2 === 1 && c % 2 === 1 ? 0 : r % 2 === 0 && c % 2 === 0 ? 1 : 2);
    o = all.slice().sort((x, y) => pr(x) - pr(y));
  } else if (strategy === 'diagonal') {
    o = all.slice().sort((x, y) => ((x[0] + x[1]) % 3) - ((y[0] + y[1]) % 3) || (x[0] + x[1]) - (y[0] + y[1]) || x[0] - y[0]);
  } else if (strategy === 'L') {
    o = [];
    for (let i = 0; i < N; i++) {
      for (let c = i; c < N; c++) o.push([i, c]);
      for (let r = i + 1; r < N; r++) o.push([r, i]);
    }
  } else if (strategy === 'spiral' || strategy === 'center') {
    o = [];
    for (let k = 0; k < N / 2; k++) o.push(...ring(k));
    if (strategy === 'center') o.reverse();
  } else if (strategy === 'edges') {
    o = [];
    for (let k = 0; k < N / 2; k++) o.push(...shuffle(ring(k), rand));
  } else if (strategy === 'quadrants') {
    const h = N / 2, qs = [[], [], [], []];
    for (const [r, c] of all) qs[(r >= h ? 2 : 0) + (c >= h ? 1 : 0)].push([r, c]);
    o = [];
    for (const q of shuffle(qs, rand)) o.push(...shuffle(q, rand));
    return o;
  } else return shuffle(all, rand);
  const t = rand() < 0.5, fr = rand() < 0.5, fc = rand() < 0.5;
  return o.map(([r, c]) => {
    if (t) [r, c] = [c, r];
    if (fr) r = N - 1 - r;
    if (fc) c = N - 1 - c;
    return [r, c];
  });
}

export function createShooter(profile, rand = Math.random) {
  const tried = mat(0), hits = [], rem = SHIPS.slice();
  let pending = 0;
  const order = buildOrder(profile.search.strategy, rand);

  const untried = () => { const o = []; for (const [r, c] of cells100()) if (!tried[r][c]) o.push([r, c]); return o; };
  const minLen = () => Math.min(...rem.map(s => s.len));

  function heat(boost) {
    const H = mat(0);
    for (const s of rem) {
      for (const h of [true, false]) {
        for (let r = 0; r < N; r++) {
          for (let c = 0; c < N; c++) {
            let cov = 0, ok = true;
            const cs = [];
            for (let i = 0; i < s.len; i++) {
              const rr = h ? r : r + i, cc = h ? c + i : c;
              if (!inb(rr, cc)) { ok = false; break; }
              const t = tried[rr][cc];
              if (t === 1 || t === 3) { ok = false; break; }
              if (t === 2) cov++; else cs.push([rr, cc]);
            }
            if (!ok) continue;
            let w = 1;
            if (boost && hits.length) { if (!cov) continue; w = Math.pow(12, cov); } else if (cov) continue;
            for (const [rr, cc] of cs) H[rr][cc] += w;
          }
        }
      }
    }
    return H;
  }

  function best(H, noise, from) {
    let b = null, bv = 0;
    for (const [r, c] of from || untried()) {
      if (tried[r][c] || H[r][c] <= 0) continue;
      const v = H[r][c] * (1 + noise * rand()) + rand() * 1e-6;
      if (v > bv) { bv = v; b = [r, c]; }
    }
    return b;
  }

  function search() {
    const s = profile.search;
    if (s.strategy === 'density') {
      const b = best(heat(false), s.noise);
      if (b) return b;
    } else {
      const k = s.parity ? minLen() : 1;
      if (k > 1) for (const [r, c] of order) if (!tried[r][c] && (r + c) % k === s.offset % k) return [r, c];
      for (const [r, c] of order) if (!tried[r][c]) return [r, c];
    }
    return pick(untried(), rand);
  }

  function components() {
    const seen = new Set(), key = (r, c) => r * N + c, hs = new Set(hits.map(([r, c]) => key(r, c))), out = [];
    for (const [r0, c0] of hits) {
      if (seen.has(key(r0, c0))) continue;
      const comp = [], q = [[r0, c0]];
      seen.add(key(r0, c0));
      while (q.length) {
        const [r, c] = q.pop();
        comp.push([r, c]);
        for (const [dr, dc] of D4) {
          const rr = r + dr, cc = c + dc;
          if (inb(rr, cc) && hs.has(key(rr, cc)) && !seen.has(key(rr, cc))) { seen.add(key(rr, cc)); q.push([rr, cc]); }
        }
      }
      out.push(comp);
    }
    return out.sort((a, b) => b.length - a.length);
  }

  function hunt() {
    const H = profile.hunt.smart ? heat(true) : null;
    for (const comp of components()) {
      let cand = [];
      const sameR = comp.every(([r]) => r === comp[0][0]), sameC = comp.every(([, c]) => c === comp[0][1]);
      if (comp.length > 1 && profile.hunt.line && (sameR || sameC)) {
        if (sameR) {
          const cs = comp.map(([, c]) => c), r = comp[0][0];
          cand = [[r, Math.min(...cs) - 1], [r, Math.max(...cs) + 1]];
        } else {
          const rs = comp.map(([r]) => r), c = comp[0][1];
          cand = [[Math.min(...rs) - 1, c], [Math.max(...rs) + 1, c]];
        }
        cand = cand.filter(([r, c]) => inb(r, c) && !tried[r][c]);
      }
      if (!cand.length) {
        const seen = new Set();
        for (const [r, c] of comp) for (const [dr, dc] of D4) {
          const rr = r + dr, cc = c + dc;
          if (inb(rr, cc) && !tried[rr][cc] && !seen.has(rr * N + cc)) { seen.add(rr * N + cc); cand.push([rr, cc]); }
        }
      }
      if (!cand.length) continue;
      if (H) {
        const b = best(H, profile.search.noise * 0.5, cand);
        if (b) return b;
      }
      return pick(cand, rand);
    }
    hits.length = 0;
    return null;
  }

  function nextShot() {
    if (!rem.length) return null;
    const hunting = hits.length && (profile.hunt.mode === 'finish' || pending >= profile.hunt.budget || hits.length >= profile.hunt.maxPending);
    if (rand() < profile.sloppy) return pick(untried(), rand);
    if (hunting) { const h = hunt(); if (h) return h; }
    return search();
  }

  function infer(r, c, len) {
    const has = (a, b) => hits.some(([x, y]) => x === a && y === b);
    for (const h of [true, false]) {
      let a = 0, b = 0;
      while (has(h ? r : r - a - 1, h ? c - a - 1 : c)) a++;
      while (has(h ? r : r + b + 1, h ? c + b + 1 : c)) b++;
      if (a + b + 1 >= len) {
        const st = Math.min(a, len - 1), o = [];
        for (let i = -st; i < len - st; i++) o.push(h ? [r, c + i] : [r + i, c]);
        return o;
      }
    }
    return [[r, c]];
  }

  function report(r, c, res) {
    tried[r][c] = res.hit ? 2 : 1;
    if (res.hit) hits.push([r, c]);
    if (res.sunk) {
      const i = rem.findIndex(s => (res.sunk.id != null ? s.id === res.sunk.id : s.len === res.sunk.len));
      if (i >= 0) rem.splice(i, 1);
      const cs = res.sunk.cells || infer(r, c, res.sunk.len || (i >= 0 ? 0 : 2));
      for (const [a, b] of cs) {
        tried[a][b] = 3;
        const j = hits.findIndex(([x, y]) => x === a && y === b);
        if (j >= 0) hits.splice(j, 1);
      }
    }
    pending = hits.length ? pending + 1 : 0;
  }

  return { nextShot, report, remaining: () => rem.map(s => s.id) };
}

export function resolveShot(fleet, shots, r, c) {
  const id = fleet[r][c];
  if (!id) return { hit: false, sunk: null };
  const cs = [];
  for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) if (fleet[a][b] === id) cs.push([a, b]);
  const sunk = cs.every(([a, b]) => (a === r && b === c) || shots[a][b]);
  return { hit: true, sunk: sunk ? { id, len: cs.length, cells: cs } : null };
}

export const allSunk = (fleet, shots) => fleet.every((row, r) => row.every((v, c) => !v || shots[r][c]));

export function createAI(opts = {}) {
  const seed = (opts.seed ?? Math.random() * 4294967296) >>> 0;
  const profile = opts.profile || createProfile({ ...opts, seed });
  const grid = placeFleet(profile.placement, rng(profile.seed ^ 0xA5A5A5A5));
  const shooter = createShooter(profile, rng(profile.seed ^ 0x5A5A5A5A));
  return {
    profile,
    grid,
    nextShot: shooter.nextShot,
    report: shooter.report,
    remaining: shooter.remaining,
    delay: () => profile.tempo.min + Math.random() * (profile.tempo.max - profile.tempo.min)
  };
}
