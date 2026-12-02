export const DIFF = {
  easy: { maxHp: 5, maxAp: 5, hazardCards: 30, tilesNumber: 50, exitCount: 3 },
  normal: { maxHp: 3, maxAp: 3, hazardCards: 22, tilesNumber: 75, exitCount: 3 },
  hard: { maxHp: 2, maxAp: 2, hazardCards: 18, tilesNumber: 100, exitCount: 2 },
  extreme: { maxHp: 1, maxAp: 2, hazardCards: 14, tilesNumber: 150, exitCount: 1 }
};
export const GRID = 19;
export const CENTER = 9;
export const D4 = ['n', 'e', 's', 'w'];
export const DIRS = {
  n: { dx: 0, dy: -1, opp: 's' },
  e: { dx: 1, dy: 0, opp: 'w' },
  s: { dx: 0, dy: 1, opp: 'n' },
  w: { dx: -1, dy: 0, opp: 'e' }
};

const mk = (id, dirs, weight, extra) => ({
  id,
  conn: { n: dirs.includes('n'), e: dirs.includes('e'), s: dirs.includes('s'), w: dirs.includes('w') },
  weight,
  ...(extra || {})
});

export const TILE_TYPES = [
  mk('start', 'nesw', 0, { isStart: true }),
  mk('straight-ns', 'ns', 8),
  mk('straight-ew', 'ew', 8),
  mk('corner-ne', 'ne', 6),
  mk('corner-nw', 'nw', 6),
  mk('corner-se', 'se', 6),
  mk('corner-sw', 'sw', 6),
  mk('tjunc-nes', 'nes', 5),
  mk('tjunc-new', 'new', 5),
  mk('tjunc-nsw', 'nsw', 5),
  mk('tjunc-esw', 'esw', 5),
  mk('cross', 'nesw', 4),
  mk('deadend-n', 'n', 1),
  mk('deadend-e', 'e', 1),
  mk('deadend-s', 's', 1),
  mk('deadend-w', 'w', 1),
  mk('layer-ns', 'ns', 2, { isLayer: true }),
  mk('layer-ew', 'ew', 2, { isLayer: true }),
  mk('exit-n', 'n', 0, { isExit: true }),
  mk('exit-e', 'e', 0, { isExit: true }),
  mk('exit-s', 's', 0, { isExit: true }),
  mk('exit-w', 'w', 0, { isExit: true })
];

export const DEFS = {};
TILE_TYPES.forEach(t => { DEFS[t.id] = t; });

const NONE = { n: false, e: false, s: false, w: false };
const HAZARD_POOL = ['seisme', 'effondrement', 'obscurite', 'eboulement', 'courant_air'];

export const HAZARD_INFO = {
  seisme: { title: 'Séisme', desc: 'Les secousses font s’écrouler les murs. Certains passages peuvent s’ouvrir ou se fermer.', icon: '🫨' },
  effondrement: { title: 'Effondrement', desc: 'Des rochers tombent du plafond. Les joueurs dans la zone perdent 1 PV ou un nouveau passage s’ouvre !', icon: '🪨' },
  obscurite: { title: 'Obscurité', desc: 'Les lampes vacillent. Seule la zone autour des joueurs reste visible pendant 2 tours.', icon: '🕯️' },
  eboulement: { title: 'Éboulement', desc: 'Un amas de pierres bloque un ou plusieurs passages de la tuile.', icon: '🧱' },
  courant_air: { title: 'Courant d’Air', desc: 'Un vent glacial souffle dans les tunnels. Les joueurs dans la zone perdent 1 PA à leur prochain tour.', icon: '🌬️' }
};

const clone = o => JSON.parse(JSON.stringify(o));
const mix = a => {
  a = (a + 0x6D2B79F5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
export const hash = (seed, a, b) => mix((mix((seed | 0) ^ Math.imul((a | 0) + 1, 0x9E3779B1)) * 4294967296 | 0) ^ Math.imul((b | 0) + 1, 0x85EBCA6B));
const stream = (seed, salt) => { let i = 0; return () => hash(seed, salt, i++); };
const shuffle = (arr, rnd) => {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
};

const memo = new Map();
export function buildStack(seed, diff) {
  const mk2 = 's' + seed + diff;
  if (memo.has(mk2)) return memo.get(mk2);
  const dc = DIFF[diff] || DIFF.normal, rnd = stream(seed, 1), pool = [];
  TILE_TYPES.forEach(t => { if (t.isExit || t.isStart) return; for (let i = 0; i < t.weight; i++) pool.push(t.id); });
  const main = [];
  for (let i = 0; i <= dc.tilesNumber; i++) main.push(pool[Math.floor(rnd() * pool.length)]);
  shuffle(main, rnd);
  const pos = [], seg = Math.floor((dc.tilesNumber - 30) / dc.exitCount);
  for (let i = 0; i < dc.exitCount; i++) {
    const s = 30 + i * seg, e = s + seg - 1;
    pos.push(s + Math.floor(rnd() * (e - s + 1)));
  }
  pos.sort((a, b) => b - a);
  pos.forEach(p => main.splice(p, 0, 'exit'));
  memo.set(mk2, main);
  return main;
}
export function buildDeck(seed, diff) {
  const mk2 = 'd' + seed + diff;
  if (memo.has(mk2)) return memo.get(mk2);
  const dc = DIFF[diff] || DIFF.normal, rnd = stream(seed, 2), cards = [];
  for (let i = 0; i < dc.hazardCards; i++) cards.push(HAZARD_POOL[i % HAZARD_POOL.length]);
  shuffle(cards, rnd);
  cards.push('out-of-time');
  memo.set(mk2, cards);
  return cards;
}

export const K = (x, y, z) => x + '_' + y + '_' + z;
export const inb = (x, y) => x >= 0 && x < GRID && y >= 0 && y < GRID;
export const cell = (s, x, y, z) => (inb(x, y) ? s.cells[K(x, y, z)] || null : null);
export const conn = t => (DEFS[t] ? DEFS[t].conn : NONE);
export const isExit = t => typeof t === 'string' && t.startsWith('exit-');
export const tilesLeft = s => Math.max(0, buildStack(s.seed, s.diff).length - s.ti);
export const cardsLeft = s => Math.max(0, buildDeck(s.seed, s.diff).length - s.hi);
export const eligible = (s, u) => !!s.ps[u] && s.ps[u].a && !s.ps[u].e;

export function newState(seed, diff, players) {
  if (!DIFF[diff]) diff = 'normal';
  const dc = DIFF[diff], ps = {};
  players.forEach(p => {
    ps[p.uid] = { n: p.name || 'Joueur', c: p.color, hp: dc.maxHp, ap: dc.maxAp, x: CENTER, y: CENTER, z: 0, a: true, e: false, k: false };
  });
  return {
    v: 1, seed, diff, ti: 0, hi: 0, round: 1, cur: 0,
    order: players.map(p => p.uid), ps,
    cells: { [K(CENTER, CENTER, 0)]: { t: 'start' } },
    dk: 0, tm: 0, seq: 0, msgs: ['L’expédition commence.'], ack: {},
    over: false, win: false, reason: ''
  };
}

export function norm(g) {
  if (!g || !g.ps || !g.cells) return null;
  const s = { ...g };
  s.order = Array.isArray(g.order) ? g.order : Object.values(g.order || {});
  s.msgs = Array.isArray(g.msgs) ? g.msgs : Object.values(g.msgs || {});
  s.ack = g.ack || {};
  ['ti', 'hi', 'dk', 'tm', 'seq', 'cur', 'round'].forEach(k => { s[k] = Number(g[k]) || 0; });
  s.over = !!g.over; s.win = !!g.win; s.reason = g.reason || '';
  if (g.ev) s.ev = { ...g.ev, m: Array.isArray(g.ev.m) ? g.ev.m : Object.values(g.ev.m || {}) };
  delete s.in;
  return s;
}

export function revealable(s, u) {
  const p = s.ps[u], out = [];
  if (!p) return out;
  const c = cell(s, p.x, p.y, p.z);
  if (!c) return out;
  const co = conn(c.t);
  for (const d of D4) {
    if (!co[d]) continue;
    const nx = p.x + DIRS[d].dx, ny = p.y + DIRS[d].dy;
    if (!inb(nx, ny) || cell(s, nx, ny, p.z)) continue;
    out.push({ dir: d, x: nx, y: ny, z: p.z });
  }
  return out;
}

export function movable(s, u) {
  const p = s.ps[u], out = [];
  if (!p) return out;
  const c = cell(s, p.x, p.y, p.z);
  if (!c) return out;
  const co = conn(c.t);
  for (const d of D4) {
    if (!co[d]) continue;
    const { dx, dy, opp } = DIRS[d], nx = p.x + dx, ny = p.y + dy;
    const nb = cell(s, nx, ny, p.z);
    if (nb && nb.t && conn(nb.t)[opp]) { out.push({ x: nx, y: ny, z: p.z, stairs: !!(DEFS[nb.t] && DEFS[nb.t].isLayer) }); continue; }
    if (DEFS[c.t] && DEFS[c.t].isLayer && typeof c.l === 'number') {
      const o = cell(s, nx, ny, c.l);
      if (o && o.t && conn(o.t)[opp]) out.push({ x: nx, y: ny, z: c.l, stairs: false });
    }
  }
  return out;
}

function reach(s, x, y, z, range) {
  const res = [], seen = new Set([K(x, y, z)]), q = [{ x, y, d: 0 }];
  while (q.length) {
    const { x: cx, y: cy, d } = q.shift(), c = cell(s, cx, cy, z);
    if (!c) continue;
    res.push({ x: cx, y: cy });
    if (d >= range) continue;
    const co = conn(c.t);
    for (const dir of D4) {
      if (!co[dir]) continue;
      const nx = cx + DIRS[dir].dx, ny = cy + DIRS[dir].dy, nb = cell(s, nx, ny, z);
      if (nb && conn(nb.t)[DIRS[dir].opp] && !seen.has(K(nx, ny, z))) { seen.add(K(nx, ny, z)); q.push({ x: nx, y: ny, d: d + 1 }); }
    }
  }
  return res;
}

function finish(s, win, reason) {
  s.over = true; s.win = win; s.reason = reason;
  s.msgs.push(win ? 'Victoire ! L’expédition est un succès.' : 'Défaite : ' + reason);
}
function checkWin(s) {
  if (s.over) return;
  const al = s.order.filter(u => s.ps[u].a);
  if (!al.length) { finish(s, false, 'Tous les explorateurs sont morts.'); return; }
  if (al.every(u => s.ps[u].e)) finish(s, true, '');
}
function kill(s, u, why) {
  const p = s.ps[u];
  p.a = false; p.hp = 0;
  s.msgs.push(p.n + ' est mort (' + why + ').');
}

function place(s, id, tx, ty, tz, dir, idx) {
  const opp = DIRS[dir].opp, c = {};
  if (id === 'exit') {
    c.t = 'exit-' + opp;
    s.cells[K(tx, ty, tz)] = c;
    s.msgs.push('La sortie est révélée !');
    return c.t;
  }
  const def = DEFS[id], open = D4.filter(d => def.conn[d]).length;
  if (def.conn[opp]) c.t = id;
  else {
    const cands = TILE_TYPES.filter(t => !t.isExit && !t.isStart && t.conn[opp] && D4.filter(d => t.conn[d]).length === open);
    if (cands.length) c.t = cands[Math.floor(hash(s.seed, 11, idx) * cands.length)].id;
    else {
      const fb = TILE_TYPES.find(t => !t.isExit && !t.isStart && t.conn[opp] && t.conn[dir]);
      c.t = fb ? fb.id : 'cross';
    }
  }
  if (DEFS[c.t].isLayer) {
    const oz = (dir === 's' || dir === 'e') ? tz - 1 : tz + 1;
    c.l = oz;
    s.cells[K(tx, ty, oz)] = { t: c.t, l: tz };
    s.msgs.push('Escalier posé : niveaux ' + tz + ' et ' + oz + '.');
  } else s.msgs.push('Tuile révélée.');
  s.cells[K(tx, ty, tz)] = c;
  return c.t;
}

function stepTo(s, u, tx, ty, tz, cost) {
  const p = s.ps[u], tc = cell(s, tx, ty, tz), oz = p.z;
  let z = tz;
  if (tc && DEFS[tc.t] && DEFS[tc.t].isLayer && typeof tc.l === 'number') {
    z = tc.l;
    s.msgs.push(p.n + (z < oz ? ' descend' : ' monte') + ' au niveau ' + z + '.');
  }
  p.x = tx; p.y = ty; p.z = z; p.ap -= cost; s.tm++;
  if (!s.cells[K(tx, ty, z)]) s.cells[K(tx, ty, z)] = { t: tc ? tc.t : 'cross' };
  if (isExit(s.cells[K(tx, ty, z)].t)) {
    p.e = true;
    s.msgs.push(p.n + ' atteint la sortie !');
    checkWin(s);
  }
}

function startTurn(s, i) {
  s.cur = i;
  const p = s.ps[s.order[i]], dc = DIFF[s.diff];
  p.ap = dc.maxAp;
  if (p.k) {
    p.ap = Math.max(0, p.ap - 1); p.k = false;
    s.msgs.push(p.n + ' est encore fatigué par le courant d’air (−1 PA).');
  }
}

function drawEvent(s) {
  const deck = buildDeck(s.seed, s.diff);
  if (s.hi >= deck.length) { finish(s, false, 'Plus de cartes évènements.'); return; }
  const idx = s.hi, card = deck[s.hi++], r = j => hash(s.seed, 100 + idx, j);
  if (card === 'out-of-time') { s.msgs.push('Temps écoulé.'); finish(s, false, 'Le temps est écoulé.'); return; }
  const live = s.order.filter(u => eligible(s, u));
  let tc = null, tp = null;
  if (live.length) {
    tp = s.ps[live[Math.floor(r(0) * live.length)]];
    tc = { x: tp.x, y: tp.y, z: tp.z };
  } else {
    const ks = Object.keys(s.cells).filter(k => s.cells[k].t !== 'start').sort();
    if (ks.length) { const [x, y, z] = ks[Math.floor(r(0) * ks.length)].split('_').map(Number); tc = { x, y, z }; }
  }
  if (!tc) { checkWin(s); return; }
  const c = s.cells[K(tc.x, tc.y, tc.z)], m = [];
  if (c) {
    if (card === 'seisme') {
      m.push('Séisme !');
      const pool = TILE_TYPES.filter(t => !t.isStart && !t.isExit && !t.isLayer && t.weight > 0);
      c.t = pool[Math.floor(r(1) * pool.length)].id;
      m.push('Structure modifiée en [' + tc.x + ',' + tc.y + '].');
    } else if (card === 'effondrement') {
      m.push('Effondrement !');
      if (r(1) < 0.3) {
        const def = DEFS[c.t], closed = def ? D4.filter(d => !def.conn[d]) : [];
        if (closed.length) {
          const side = closed[Math.floor(r(2) * closed.length)];
          const better = TILE_TYPES.find(t => t.conn[side] && !t.isStart && !t.isExit && !t.isLayer);
          if (better) { c.t = better.id; m.push('Un passage s’est ouvert en ' + side.toUpperCase() + ' !'); }
        }
      } else {
        m.push('Des débris tombent !');
        let hit = false;
        s.order.forEach(u => {
          const p = s.ps[u];
          if (p.a && !p.e && p.x === tc.x && p.y === tc.y && p.z === tc.z) {
            p.hp = Math.max(0, p.hp - 1); hit = true;
            m.push(p.n + ' est blessé (−1 PV). Reste : ' + p.hp + '.');
            if (p.hp <= 0) kill(s, u, 'écrasé par des rochers');
          }
        });
        if (!hit) m.push('Heureusement, personne n’était là.');
      }
    } else if (card === 'obscurite') {
      m.push('Obscurité !');
      s.dk = 3;
      m.push('Toutes les lampes faiblissent.');
    } else if (card === 'eboulement') {
      m.push('Éboulement !');
      const count = 1 + Math.floor(r(1) * 3);
      const cand = TILE_TYPES.filter(t => !t.isStart && !t.isExit && !t.isLayer)
        .sort((a, b) => D4.filter(d => a.conn[d]).length - D4.filter(d => b.conn[d]).length)[0];
      c.t = cand.id;
      m.push(count + ' passage(s) bouché(s) !');
    } else if (card === 'courant_air') {
      m.push('Courant d’air !');
      const area = reach(s, tc.x, tc.y, tc.z, 3);
      let hit = false;
      s.order.forEach(u => {
        const p = s.ps[u];
        if (p.a && !p.e && p.z === tc.z && area.some(t => t.x === p.x && t.y === p.y)) {
          p.k = true; hit = true;
          m.push(p.n + ' est essoufflé (−1 PA au prochain tour).');
        }
      });
      if (!hit) m.push('Le vent siffle sans toucher personne.');
    }
  }
  m.forEach(x => s.msgs.push(x));
  s.ev = { n: ((s.ev && s.ev.n) || 0) + 1, k: card, x: tc.x, y: tc.y, z: tc.z, m };
  checkWin(s);
}

function advance(s) {
  const n = s.order.length, ok = i => eligible(s, s.order[i]);
  if (!s.order.some(u => eligible(s, u))) { checkWin(s); return; }
  let next = (s.cur + 1) % n, t = 0;
  while (!ok(next) && t < n) { next = (next + 1) % n; t++; }
  if (t < n && next <= s.cur) {
    s.round++;
    drawEvent(s);
    if (s.over) return;
    if (s.dk > 0) {
      s.dk = Math.max(0, s.dk - 1);
      if (s.dk === 0) s.msgs.push('La lumière revient !');
    }
    if (!ok(next)) {
      let m = next;
      do { m = (m + 1) % n; } while (!ok(m));
      next = m;
    }
  }
  startTurn(s, next);
}

export function check(s, u, it) {
  if (s.over) return 'La partie est terminée.';
  const p = s.ps[u];
  if (!p || !p.a) return 'Tu ne peux plus agir.';
  if (s.order[s.cur] !== u) return 'Ce n’est pas ton tour.';
  if (p.e) return 'Tu es déjà sorti.';
  if (it.k === 'end') return null;
  if (p.ap <= 0) return 'Plus de points d’action.';
  if (it.k === 'reveal') {
    if (!revealable(s, u).some(e => e.x === it.x && e.y === it.y)) return 'Case hors de portée.';
    if (s.ti >= buildStack(s.seed, s.diff).length) return 'La pile est vide.';
    return null;
  }
  if (it.k === 'move') {
    if (!movable(s, u).some(m => m.x === it.x && m.y === it.y && m.z === it.z)) return 'Case hors de portée.';
    return null;
  }
  return 'Action inconnue.';
}

export function act(s0, u, it) {
  if (it.k === 'skip' || it.k === 'drop') {
    const p = s0.ps[u];
    if (!p || s0.over || !p.a) return { err: 'Action impossible.' };
    const s = clone(s0);
    s.msgs = [];
    if (it.k === 'skip') {
      if (s.order[s.cur] !== u) return { err: 'Action impossible.' };
      s.msgs.push(p.n + ' est injoignable : son tour est passé.');
      advance(s);
    } else {
      kill(s, u, 'a quitté l’expédition');
      checkWin(s);
      if (!s.over && s.order[s.cur] === u) advance(s);
    }
    s.seq++;
    return { s };
  }
  const err = check(s0, u, it);
  if (err) return { err };
  const s = clone(s0), p = s.ps[u];
  s.msgs = [];
  if (it.k === 'end') advance(s);
  else {
    if (it.k === 'reveal') {
      const e = revealable(s, u).find(v => v.x === it.x && v.y === it.y), idx = s.ti, id = buildStack(s.seed, s.diff)[s.ti++];
      place(s, id, e.x, e.y, e.z, e.dir, idx);
      stepTo(s, u, e.x, e.y, e.z, 1);
    } else stepTo(s, u, it.x, it.y, it.z, 1);
    if (!s.over && (p.e || p.ap <= 0 || !p.a)) advance(s);
  }
  s.seq++;
  return { s };
}
