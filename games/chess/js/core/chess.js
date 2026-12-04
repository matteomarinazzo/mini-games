import { layout } from './board.js';
import { MODES } from './rules.js';

const TOPO = {};
const FOUR_VARIANTS = new Set(['four-players', 'circular-small']);

export function positionKey(g) {
  const three = g.id === 'three', cells = [], rights = [];
  for (let i = 0; i < g.b.length; i++) {
    const p = g.b[i];
    cells.push(p ? p.t + p.s + (three || FOUR_VARIANTS.has(g.id) ? p.o : '') +
      (g.id === 'circular-small' ? (p.dir > 0 ? '+' : '-') : '') +
      (FOUR_VARIANTS.has(g.id) && p.t === 'P' && p.m ? '1' : '') : '-');
    if (p && p.t === 'K' && !p.m && g.id !== 'circular-small') {
      for (let j = 0; j < g.b.length; j++) {
        const q = g.b[j];
        if (q && q.t === 'R' && !q.m && q.s === p.s && q.o === p.o) rights.push(i + '>' + j);
      }
    }
  }
  return cells.join(',') + '|' + g.turn + '|' + rights.join(' ') + '|' + (g.ep ? g.ep.skip + ':' + g.ep.at + ':' + g.ep.s : '');
}

function polarTopo(id) {
  if (TOPO[id]) return TOPO[id];
  const L = layout(id, 0), cells = L.cells, m = MODES.find(x => x.id === id);
  const ix = Object.fromEntries(cells.map((c, i) => [c.id, i]));
  const ids = cells.map(c => c.id), pos = ids.map(id0 => {
    const q = /^f(\d+)r(\d+)$/.exec(id0);
    return { f: Number(q[1]), r: Number(q[2]) };
  });
  const nb = ids.map(() => [-1, -1, -1, -1]);
  const rev = ids.map(() => [-1, -1, -1, -1]);
  const dg = ids.map(() => [null, null, null, null]);
  const tc = ids.map(() => new Set());
  const fw = Array.from({ length: 4 }, () => Array(ids.length).fill(0));
  const pr = Array.from({ length: 4 }, () => Array(ids.length).fill(false));
  const pc = Array.from({ length: 4 }, () => Array(ids.length).fill(false));
  const start = Array.from({ length: 4 }, () => Array(ids.length).fill(false));
  const idsAt = (f, r) => (r < 1 || r > 4 ? -1 : ix[`f${(f + 32) % 32}r${r}`] ?? -1);
    const oppositeFile = f => {
      const sector = Math.floor(((f % 32) + 32) % 32 / 8), local = sector < 2 ? ((f % 32) + 32) % 8 : 7 - (((f % 32) + 32) % 8);
      const opposite = (sector + 2) % 4;
      return opposite * 8 + (opposite < 2 ? local : 7 - local);
    };
  for (let i = 0; i < ids.length; i++) {
    const { f, r } = pos[i], sector = Math.floor(f / 8);
    const links = [
      [idsAt(f - 1, r), 2], [idsAt(f, r + 1), 3],
      [idsAt(f + 1, r), 0], [idsAt(f, r - 1), 1]
    ];
      if (id === 'four-players' && r === 1) links[3] = [idsAt(oppositeFile(f), 1), 3];
    for (let k = 0; k < 4; k++) { nb[i][k] = links[k][0]; rev[i][k] = links[k][1]; }
    const corners = [
        [-1, -1, 2], [1, -1, 3],
        [1, 1, 0], [-1, 1, 1]
    ];
    for (let k = 0; k < 4; k++) {
        const [df, dr, otherCorner] = corners[k], dest = idsAt(f + df, r + dr);
      if (dest >= 0) dg[i][k] = [dest, otherCorner];
    }
    if (id === 'four-players' && r === 1) {
        const a = idsAt(oppositeFile(f) - 1, 1), b = idsAt(oppositeFile(f + 1), 1);
        dg[i][0] = [a, 1];
        dg[i][1] = [b, 0];
        if (a >= 0) dg[a][1] = [i, 0];
        if (b >= 0) dg[b][0] = [i, 1];
    }
    if (id === 'four-players') {
      for (let s = 0; s < 4; s++) {
        fw[s][i] = sector === s ? 3 : 1;
        pr[s][i] = sector !== s && r === 4;
        start[s][i] = sector === s && r === 3;
      }
    }
    tc[i] = new Set([i, ...nb[i].filter(j => j >= 0), ...dg[i].filter(Boolean).map(d => d[0])]);
  }
  const setup = L.pieces.map(p => ({ c: ix[p.cell], t: p.type, s: p.seat, dir: p.dir }));
  return (TOPO[id] = { n: ids.length, ix, ids, pos, nb, rev, dg, tc, fw, pr, pc, start, dark: cells.map(c => c.dark), kn: null, setup, m, center: id === 'four-players' });
}

function topo(id) {
  if (TOPO[id]) return TOPO[id];
  if (FOUR_VARIANTS.has(id)) return polarTopo(id);
  const L = layout(id, 0), cs = L.cells, n = cs.length, ix = {}, vc = {}, xs = id === 'four-hands' || id === 'four-hands-2', am = id === 'four-hands-2' ? [2, 0, 1, 3] : [0, 1, 2, 3];
  cs.forEach((c, i) => { ix[c.id] = i; c.v.forEach(v => { (vc[v] = vc[v] || []).push(i); }); });
  const nb = cs.map((c, i) => c.v.map((a, k) => {
    const b = c.v[(k + 1) % 4], j = vc[a].find(x => x !== i && cs[x].v.includes(b));
    return j === undefined ? -1 : j;
  }));
  const dg = cs.map((c, i) => c.v.map(a => {
    if (!xs && vc[a].length !== 4) return null;
    const j = vc[a].find(x => x !== i && !nb[i].includes(x));
    return j === undefined ? null : [j, cs[j].v.indexOf(a)];
  }));
  if (id === 'three') {
    for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) {
      const center = vc[cs[i].v[k]];
      if (center.length !== 6) continue;
      dg[i][k] = center.filter(j => j !== i && cs[j].dark === cs[i].dark)
        .map(j => [j, cs[j].v.indexOf(cs[i].v[k])]);
    }
  }
  const tc = cs.map((c, i) => {
    const s = new Set();
    c.v.forEach(v => vc[v].forEach(x => { if (x !== i) s.add(x); }));
    return s;
  });
  const m = MODES.find(x => x.id === id);
  const info = cs.map(c => (id === 'three' ? { a: c.id[0], f: c.id.charCodeAt(2) - 97, r: +c.id.slice(3) } : { f: c.id.charCodeAt(0) - 97, r: +c.id.slice(1) }));
  const fw = [], pr = [], pc = [];
  for (let s = 0; s < m.seats; s++) {
    fw.push(info.map(p => (id === 'classic' ? (s === 0 ? 0 : 2) : id === 'double' ? (s % 2 ? 2 : 0) : xs ? [2, 3, 0, 1][am[s]] : (p.a === 'wbr'[s] ? 2 : 0))));
    pr.push(info.map(p => (id === 'classic' ? (s === 0 ? p.r === 8 : p.r === 1) : id === 'double' ? (s % 2 ? p.r === 1 : p.r === 8) : xs ? [p.r === 4, p.f === 3, p.r === 11, p.f === 10][am[s]] : (p.a !== 'wbr'[s] && p.r === 1))));
  }
  for (let s = 0; s < m.seats; s++) pc.push(info.map(p => (xs ? [p.f === 0 || p.f === 13, p.r === 14 || p.r === 1, p.f === 0 || p.f === 13, p.r === 14 || p.r === 1][am[s]] : false)));
  const kn = id === 'three' ? null : info.map(p => {
    const o = [];
    for (const [a, b] of [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]]) {
      const j = ix[String.fromCharCode(97 + p.f + a) + (p.r + b)];
      if (j !== undefined) o.push(j);
    }
    return o;
  });
  const setup = L.pieces.map(p => ({ c: ix[p.cell], t: p.type, s: p.seat }));
  return (TOPO[id] = { n, ix, ids: cs.map(c => c.id), nb, dg, tc, fw, pr, pc, kn, dark: cs.map(c => c.dark), setup, m });
}

export function newGame(id) {
  const tp = topo(id), m = tp.m;
  const g = {
    id, tp, m, n: m.seats, b: new Array(tp.n).fill(null), out: new Array(m.seats).fill(false),
    tm: m.colors.map((_, s) => (m.teams ? m.teams.findIndex(t => t.includes(s)) : s)),
    turn: 0, over: false, res: '', win: [], chk: false, last: null, ep: null, mv: 0, mated: [], conq: null, annex: null, rk: null
  };
  tp.setup.forEach(p => { g.b[p.c] = { t: p.t, s: p.s, o: p.s, m: false, dir: p.dir }; });
  g.seen = new Map([[positionKey(g), 1]]);
  if (FOUR_VARIANTS.has(id)) resolveFourTurn(g);
  return g;
}

function orth(tp, b, i, k, out) {
  let c = i, e = k;
  const seen = new Set([i]);
  for (;;) {
    const j = tp.nb[c][e];
    if (j < 0 || seen.has(j)) return;
    seen.add(j);
    out.push(j);
    if (b[j]) return;
    const back = tp.rev?.[c]?.[e] ?? tp.nb[j].indexOf(c);
    e = (back + 2) % 4;
    c = j;
  }
}

function diag(tp, b, i, k, out) {
  const walk = (c, e, seen) => {
    for (const [j, corner] of diagonalOptions(tp, c, e)) {
      if (seen.has(j)) continue;
      out.push(j);
      if (!b[j]) walk(j, (corner + 2) % 4, new Set([...seen, j]));
    }
  };
  walk(i, k, new Set([i]));
}

function diagonalOptions(tp, i, edge) {
  const d = tp.dg[i][edge];
  if (!d) return [];
  return Array.isArray(d[0]) ? d : [d];
}

function polarStep(g, i, edge) {
  const j = g.tp.nb[i][edge];
  if (j < 0) return null;
  const back = g.tp.rev?.[i]?.[edge] ?? g.tp.nb[j].indexOf(i);
  if (back < 0) return null;
  return { to: j, back, straight: (back + 2) % 4 };
}

function knightReach(g, i) {
  const tp = g.tp, out = new Set();
  for (let d = 0; d < 4; d++) {
    const first = polarStep(g, i, d);
    if (!first) continue;
    for (const side of [(first.back + 1) % 4, (first.back + 3) % 4]) {
      const a = polarStep(g, first.to, side);
      if (a) {
        const b = polarStep(g, a.to, a.straight);
        if (b) out.add(b.to);
      }
    }
    const second = polarStep(g, first.to, first.straight);
    if (!second) continue;
    const back = second.back;
    for (const side of [(back + 1) % 4, (back + 3) % 4]) {
      const a = polarStep(g, second.to, side);
      if (a) out.add(a.to);
    }
  }
  return Array.from(out).filter(j => tp.dark[j] !== tp.dark[i]);
}

function pawnForward(g, i, p) {
  if (g.id === 'circular-small') return p.dir > 0 ? 2 : 0;
  return g.tp.fw[p.s][i];
}

function pawnCaptureCorners(g, i, p) {
  const f = pawnForward(g, i, p);
  if (g.id === 'circular-small') return p.dir > 0 ? [1, 2] : [0, 3];
  if (g.id === 'three') return f === 0 ? [0, 1] : [2, 3];
  return f === 3 ? [0, 1] : [2, 3];
}

function circularPromotes(g, to, p) {
  const f = g.tp.pos[to].f;
  if (p.dir > 0) return f === ((8 * (p.s + 1) + 30) % 32);
  return f === ((8 * p.s + 22) % 32);
}

function reach(g, i, p) {
  const tp = g.tp, b = g.b, out = [], t = p.t;
  if (t === 'N' && (FOUR_VARIANTS.has(g.id) || g.id === 'three')) {
    out.push(...knightReach(g, i));
  } else if (t === 'N' && tp.kn) {
    for (const j of tp.kn[i]) out.push(j);
  } else if (t === 'N') {
    for (let k = 0; k < 4; k++) {
      const a = tp.nb[i][k];
      if (a < 0) continue;
      const c = tp.nb[a][(tp.nb[a].indexOf(i) + 2) % 4];
      if (c < 0) continue;
      const f = tp.nb[c].indexOf(a);
      for (const q of [1, 3]) {
        const d = tp.nb[c][(f + q) % 4];
        if (d >= 0) out.push(d);
      }
    }
  } else if (t === 'K') {
    for (let k = 0; k < 4; k++) {
      if (!(g.id === 'four-players' && tp.pos[i].r === 1 && k === 3) && tp.nb[i][k] >= 0) out.push(tp.nb[i][k]);
      for (const [j] of diagonalOptions(tp, i, k)) out.push(j);
    }
  } else if (t === 'P') {
    for (const e of pawnCaptureCorners(g, i, p)) for (const [j] of diagonalOptions(tp, i, e)) out.push(j);
  } else {
    for (let k = 0; k < 4; k++) {
      if (t !== 'B') orth(tp, b, i, k, out);
      if (t !== 'R') diag(tp, b, i, k, out);
    }
  }
  return FOUR_VARIANTS.has(g.id) || g.id === 'three' ? Array.from(new Set(out)) : out;
}

function hit(g, cell, tm) {
  const b = g.b;
  for (let i = 0; i < b.length; i++) {
    const p = b[i];
    if (!p || g.out[p.o] || g.tm[p.o] === tm) continue;
    if (reach(g, i, p).includes(cell)) return true;
  }
  return false;
}

function kingAt(g, s) {
  for (let i = 0; i < g.b.length; i++) if (g.b[i] && g.b[i].t === 'K' && g.b[i].o === s) return i;
  return -1;
}

function check(g, s) {
  const k = kingAt(g, s);
  return k >= 0 && hit(g, k, g.tm[s]);
}

export const isInCheck = (g, s = g.turn) => check(g, s);
export function attackers(g, cell, seat = g.turn) {
  let n = 0;
  for (let i = 0; i < g.b.length; i++) {
    const p = g.b[i];
    if (p && !g.out[p.o] && g.tm[p.o] !== g.tm[seat] && reach(g, i, p).includes(cell)) n++;
  }
  return n;
}

function touching(g, c) {
  for (const x of g.tp.tc[c]) if (g.b[x] && g.b[x].t === 'K') return true;
  return false;
}

function pseudo(g, i) {
  const tp = g.tp, b = g.b, p = b[i], tm = g.tm[p.o], out = [];
  if (p.t === 'P') {
    const f = pawnForward(g, i, p), one = tp.nb[i][f];
    if (one >= 0 && !b[one]) {
      out.push({ to: one });
      const canDouble = g.id === 'four-players' ? tp.start[p.s][i] : !p.m;
      if (canDouble) {
        const back = FOUR_VARIANTS.has(g.id) ? tp.rev[i][f] : tp.nb[one].indexOf(i);
        const forward = (back + 2) % 4;
        const two = tp.nb[one][forward];
        if (two >= 0 && !b[two]) out.push({ to: two, dbl: true, skip: one });
      }
    }
    for (const e of pawnCaptureCorners(g, i, p)) {
      for (const [j] of diagonalOptions(tp, i, e)) {
        const q = b[j];
        if (q) { if (g.tm[q.o] !== tm) out.push({ to: j, cap: j }); }
        else if (g.ep && g.ep.skip === j && g.tm[g.ep.s] !== tm &&
          (FOUR_VARIANTS.has(g.id) ? (b[g.ep.at]?.t === 'P' && b[g.ep.at]?.o === g.ep.s) : tp.nb[i].includes(g.ep.at))) out.push({ to: j, cap: g.ep.at });
      }
    }
    out.forEach(mv => {
      if (g.id === 'circular-small' ? circularPromotes(g, mv.to, p) : (tp.pr[p.s][mv.to] || tp.pc[p.s][mv.to])) mv.pr = true;
    });
    return out;
  }
  for (const j of reach(g, i, p)) {
    const q = b[j];
    if (!q) out.push({ to: j });
    else if (g.tm[q.o] !== tm) out.push({ to: j, cap: j });
  }
  if (p.t === 'K' && !p.m && g.id !== 'circular-small') {
    const f = tp.fw[p.s][i];
    for (const k of [(f + 1) % 4, (f + 3) % 4]) {
      const path = [];
      let c = i, e = k;
      for (;;) {
        const j = tp.nb[c][e];
        if (j < 0) break;
        path.push(j);
        if (b[j]) break;
        e = (tp.nb[j].indexOf(c) + 2) % 4;
        c = j;
      }
      const end = path[path.length - 1], q = end === undefined ? null : b[end];
      if (q && q.t === 'R' && q.s === p.s && q.o === p.o && !q.m && path.length >= 3) out.push({ to: path[1], castle: { from: end, to: path[0] } });
    }
  }
  return out;
}

export function moves(g, i) {
  const p = g.b[i];
  if (!p) return [];
  const teamRules = FOUR_VARIANTS.has(g.id);
  const res = [], pt = g.m.teams ? g.m.teams.find(t => t.includes(p.o)).find(x => x !== p.o) : -1, pc0 = pt >= 0 && check(g, pt);
  for (const mv of pseudo(g, i)) {
    if (teamRules && mv.cap !== undefined && g.b[mv.cap]?.t === 'K') continue;
    if (mv.castle && check(g, p.o)) continue;
    if (mv.castle && g.id === 'four-players') {
      let at = i, safe = true;
      for (const to of [mv.castle.to, mv.to]) {
        const fromPiece = g.b[at], toPiece = g.b[to];
        g.b[at] = null; g.b[to] = p;
        if (check(g, p.o)) safe = false;
        g.b[to] = toPiece; g.b[at] = fromPiece;
        at = to;
        if (!safe) break;
      }
      if (!safe) continue;
    }
    const saved = [[i, g.b[i]], [mv.to, g.b[mv.to]]];
    if (mv.cap !== undefined && mv.cap !== mv.to) saved.push([mv.cap, g.b[mv.cap]]);
    if (mv.castle) saved.push([mv.castle.from, g.b[mv.castle.from]], [mv.castle.to, g.b[mv.castle.to]]);
    g.b[i] = null;
    if (mv.cap !== undefined) g.b[mv.cap] = null;
    if (mv.castle) { g.b[mv.castle.to] = g.b[mv.castle.from]; g.b[mv.castle.from] = null; }
    g.b[mv.to] = p;
    const ok = !check(g, p.o) && (teamRules || g.id === 'three' || !(p.t === 'K' && touching(g, mv.to))) &&
      (pt < 0 || teamRules || pc0 || !check(g, pt));
    for (let q = saved.length - 1; q >= 0; q--) g.b[saved[q][0]] = saved[q][1];
    if (ok) res.push(mv);
  }
  return res;
}

function any(g, s) {
  for (let i = 0; i < g.b.length; i++) if (g.b[i] && g.b[i].o === s && moves(g, i).length) return true;
  return false;
}

function teamAttacksKing(g, team) {
  for (let k = 0; k < g.b.length; k++) {
    const king = g.b[k];
    if (!king || king.t !== 'K' || g.out[king.o] || g.tm[king.o] === team) continue;
    for (let i = 0; i < g.b.length; i++) {
      const p = g.b[i];
      if (p && !g.out[p.o] && g.tm[p.o] === team && reach(g, i, p).includes(k)) return true;
    }
  }
  return false;
}

function endFour(g, winnerTeam, res = 'mat', checked = false) {
  g.over = true; g.res = res; g.chk = checked;
  g.win = winnerTeam < 0 ? [] : g.m.teams.find(t => g.tm[t[0]] === winnerTeam).slice();
}

function resolveFourTurn(g) {
  const team = g.tm[g.turn];
  if (teamAttacksKing(g, team)) { endFour(g, team); return; }
  g.chk = check(g, g.turn);
  if (!any(g, g.turn)) {
    if (g.chk) endFour(g, 1 - team, 'mat', true);
    else endFour(g, -1, 'pat', false);
  }
}

function advanceFour(g, from) {
  g.mated = [];
  g.turn = (from + 1) % 4;
  resolveFourTurn(g);
}

function advance2(g, from) {
  g.mated = [];
  for (let k = 1; k <= g.n; k++) {
    const t = (from + k) % g.n;
    if (g.out[t]) continue;
    if (any(g, t)) { g.turn = t; g.chk = check(g, t); return; }
    if (check(g, t)) {
      (g.m.teams ? g.m.teams.find(x => x.includes(t)) : [t]).forEach(x => { g.out[x] = true; });
      g.mated.push(t);
      const alive = new Set(g.out.map((o, s) => (o ? -1 : g.tm[s])).filter(x => x >= 0));
      if (alive.size <= 1) {
        g.over = true; g.res = 'mat'; g.turn = t; g.chk = true;
        g.win = g.out.map((o, s) => s).filter(s => !g.out[s]);
        return;
      }
    } else if (g.n === 2) {
      g.over = true; g.res = 'pat'; g.turn = t; g.chk = false;
      return;
    }
  }
  g.over = true; g.res = 'pat'; g.chk = false;
}

function weak(g) {
  let c = 0, t = '';
  for (const p of g.b) if (p && p.t !== 'K') { c++; t = p.t; }
  return c === 0 || (c === 1 && (t === 'B' || t === 'N'));
}

function done(g, res, rk, t, chk) {
  g.over = true; g.res = res; g.rk = rk; g.turn = t; g.chk = chk;
  g.win = rk ? rk[0].slice() : [];
}

function conquer(g, lost, by) {
  for (let i = 0; i < g.b.length; i++) {
    const p = g.b[i];
    if (!p || p.o !== lost) continue;
    if (p.t === 'K') g.b[i] = null; else p.o = by;
  }
  g.out[lost] = true;
  g.conq = { by, lost };
  g.annex = { lost, by };
  g.mated = [lost];
  g.ep = null;
}

function advance3(g, from) {
  g.mated = [];
  g.annex = null;
  let t;
  if (!g.conq) {
    t = (from + 1) % 3;
    if (any(g, t)) { g.turn = t; g.chk = check(g, t); return; }
    if (!check(g, t)) { done(g, 'pat', null, t, false); return; }
    conquer(g, t, from);
    t = 3 - t - from;
  } else t = [0, 1, 2].find(x => x !== from && !g.out[x]);
  const lost = g.conq.lost, two = [Math.min(from, t), Math.max(from, t)];
  if (weak(g)) { done(g, 'nul', [two, [lost]], t, false); return; }
  if (any(g, t)) { g.turn = t; g.chk = check(g, t); return; }
  if (check(g, t)) { done(g, 'mat', [[from], [t], [lost]], t, true); return; }
  done(g, 'pat', [two, [lost]], t, false);
}

export function play(g, from, to, promo) {
  if (g.over) return null;
  const p = g.b[from];
  if (!p || p.o !== g.turn) return null;
  const mv = moves(g, from).find(x => x.to === to);
  if (!mv) return null;
  let up = null;
  if (mv.pr) {
    if (typeof promo !== 'string' || promo.length !== 1 || !'qrbn'.includes(promo)) return null;
    up = promo.toUpperCase();
  }
  if (mv.cap !== undefined) g.b[mv.cap] = null;
  if (mv.castle) {
    const r = g.b[mv.castle.from];
    g.b[mv.castle.from] = null;
    g.b[mv.castle.to] = r;
    r.m = true;
  }
  g.b[from] = null;
  g.b[to] = p;
  p.m = true;
  if (up) p.t = up;
  g.ep = mv.dbl ? { skip: mv.skip, at: to, s: p.o } : null;
  g.last = { from, to };
  g.mv++;
  if (g.id === 'three') advance3(g, p.o);
  else if (FOUR_VARIANTS.has(g.id)) advanceFour(g, p.o);
  else advance2(g, p.o);
  if (!g.over) {
    const k = positionKey(g), c = (g.seen.get(k) || 0) + 1;
    g.seen.set(k, c);
    if (c >= 3) {
      g.over = true; g.res = 'rep'; g.chk = false; g.win = [];
      g.rk = g.conq ? [[0, 1, 2].filter(x => !g.out[x]), [g.conq.lost]] : null;
    }
  }
  return { from, to, pr: !!up };
}

export function step(g, r) {
  const a = g.tp.ix[r && r.from], b = g.tp.ix[r && r.to];
  return a === undefined || b === undefined ? null : play(g, a, b, r.promo);
}

export const dests = (g, i) => (g.b[i] && g.b[i].o === g.turn && !g.over ? moves(g, i) : []);
