import * as Ch from './chess.js';
import { PROFILES, CATS } from './profiles.js';

const VALUE = { P: 100, N: 320, B: 330, R: 500, Q: 900, K: 0 };
const CENTERS = new WeakMap();
const LIMITS = [
  { ms: 40, depth: 2, spread: 80 }, { ms: 120, depth: 3, spread: 30 },
  { ms: 120, depth: 3, spread: 30 }, { ms: 350, depth: 4, spread: 0 },
  { ms: 350, depth: 4, spread: 0 }, { ms: 1000, depth: Infinity, spread: 0 }
];
const now = () => globalThis.performance?.now?.() ?? Date.now();
const pause = () => new Promise(resolve => setTimeout(resolve, 0));
const otherTeam = (g, a, b) => g.tm[a] === g.tm[b];

function copy(g) {
  return { ...g, b: g.b.map(p => p && { ...p }), out: g.out.slice(), seen: new Map(g.seen) };
}

function moves(g) {
  const list = [];
  for (let from = 0; from < g.b.length; from++) {
    const p = g.b[from];
    if (p && p.o === g.turn) for (const m of Ch.moves(g, from)) list.push({ from, to: m.to, promo: m.pr ? 'q' : undefined, cap: m.cap, pr: m.pr });
  }
  return list;
}

function identity(m) { return m ? `${m.from}>${m.to}${m.promo || ''}` : ''; }

function order(g, list, ttMove, killers = new Set()) {
  return list.map((m, index) => {
    const attacker = g.b[m.from], victim = g.b[m.cap ?? m.to];
    let score = identity(m) === ttMove ? 1e9 : 0;
    if (victim) score += 100000 + VALUE[victim.t] * 10 - VALUE[attacker.t];
    if (m.pr) score += VALUE.Q - VALUE.P;
    if (killers.has(identity(m))) score += 1000;
    const child = copy(g);
    Ch.play(child, m.from, m.to, m.promo);
    if (child.chk) score += 10000;
    return { m, score, index };
  }).sort((a, b) => b.score - a.score || a.index - b.index).map(x => x.m);
}

function centerDistance(tp, i) {
  let distances = CENTERS.get(tp);
  if (!distances) {
    const xy = tp.ids.map(id => {
      const match = id.match(/^(?:[a-z]+-)?([a-p])(\d+)$/);
      if (!match) return [0, 0];
      return [match[1].charCodeAt(0) - 97, Number(match[2])];
    });
    const cx = xy.reduce((s, p) => s + p[0], 0) / xy.length, cy = xy.reduce((s, p) => s + p[1], 0) / xy.length;
    distances = xy.map(p => Math.abs(p[0] - cx) + Math.abs(p[1] - cy));
    CENTERS.set(tp, distances);
  }
  return distances[i];
}

function positional(g, i, p) {
  const tp = g.tp;
  if (p.t === 'P') {
    let c = i, remaining = 0, seen = new Set();
    while (remaining < 16 && !seen.has(c)) {
      seen.add(c);
      const forward = g.id === 'circular-small' ? (p.dir > 0 ? 2 : 0) : tp.fw[p.s][c];
      const next = tp.nb[c][forward];
      if (next < 0) break;
      c = next; remaining++;
    }
    return (16 - remaining) * 3;
  }
  if (p.t === 'N' || p.t === 'B') return Math.max(0, 8 - centerDistance(tp, i)) * (p.t === 'N' ? 4 : 2);
  if (p.t === 'K') {
    const queen = g.b.some(q => q?.t === 'Q' && !g.out[q.o]);
    if (queen) return -centerDistance(tp, i) * 3;
    return Math.max(0, 8 - centerDistance(tp, i)) * 4;
  }
  return 0;
}

function evaluate(g) {
  if (g.over) {
    if (g.res === 'pat' || g.res === 'rep' || g.res === 'nul') return 0;
    const winners = g.win || [];
    const currentTeamWon = winners.some(s => otherTeam(g, s, g.turn));
    return currentTeamWon ? 100000 : -100000;
  }
  const score = new Array(g.n).fill(0);
  for (let i = 0; i < g.b.length; i++) {
    const p = g.b[i];
    if (!p || g.out[p.o]) continue;
    score[p.o] += VALUE[p.t] + positional(g, i, p);
  }
  for (let s = 0; s < g.n; s++) if (!g.out[s] && Ch.isInCheck(g, s)) {
    const king = g.b.findIndex(p => p?.t === 'K' && p.o === s);
    score[s] -= 35 * Math.max(1, Ch.attackers(g, king, s));
  }
  const raw = score.slice();
  for (const s of score.keys()) {
    if (g.out[s]) continue;
    const allies = raw.reduce((n, x, i) => n + (i !== s && otherTeam(g, i, s) ? x : 0), 0);
    const foes = raw.filter((_, i) => !g.out[i] && !otherTeam(g, i, s));
    score[s] = (g.m.teams ? raw[s] + allies : raw[s]) - Math.max(0, ...foes);
  }
  const mobility = Math.min(30, moves(g).length) * 2;
  return score[g.turn] + mobility;
}

function terminalNoMoves(g, list, ply) {
  if (list.length) return null;
  return Ch.isInCheck(g) ? -100000 + ply : 0;
}

export async function chooseMove(g, profileId, isCurrent = () => true) {
  if (!g || g.over || !isCurrent()) return null;
  const rootMoves = moves(g);
  if (!rootMoves.length) return null;
  const profile = PROFILES.find(p => p.id === profileId);
  const tier = Math.max(0, CATS.indexOf(profile?.cat || 'Débutant'));
  const cfg = LIMITS[tier], start = now(), end = start + cfg.ms;
  const rootKey = Ch.positionKey(g);
  let completed = null;
  let completedDepth = 0;
  const table = new Map();
  const killers = new Map();
  let nodes = 0, abortAt = Infinity;

  function touch() {
    nodes++;
    if ((nodes & 255) === 0 && now() >= abortAt) throw 'slice';
  }
  function quiesce(pos, alpha, beta, ply, qleft, extensionAvailable) {
    touch();
    const checked = Ch.isInCheck(pos);
    const all = moves(pos), noMoves = terminalNoMoves(pos, all, ply);
    if (noMoves !== null) return noMoves;
    if (checked && extensionAvailable) qleft++;
    if (qleft <= 0) return evaluate(pos);
    let best = checked ? -Infinity : evaluate(pos);
    if (!checked) { if (best >= beta) return best; alpha = Math.max(alpha, best); }
    const candidates = all;
    for (const m of order(pos, candidates, '', new Set())) {
      const child = copy(pos);
      Ch.play(child, m.from, m.to, m.promo);
      if (!checked && !child.chk && m.cap === undefined && !m.pr) continue;
      const v = -quiesce(child, -beta, -alpha, ply + 1, qleft - 1, checked ? false : extensionAvailable);
      if (v > best) best = v;
      if (v > alpha) alpha = v;
      if (alpha >= beta) break;
    }
    return best;
  }
  function search(pos, depth, alpha, beta, ply, extensionAvailable = true) {
    touch();
    if (pos.over) return evaluate(pos) > 0 ? 100000 - ply : evaluate(pos) < 0 ? -100000 + ply : 0;
    const checked = Ch.isInCheck(pos);
    if (checked && extensionAvailable) depth++;
    if (depth <= 0) return quiesce(pos, alpha, beta, ply, 4, true);
    const key = Ch.positionKey(pos), entry = table.get(key), a0 = alpha;
    if (entry && entry.depth >= depth) {
      if (entry.flag === 0) return entry.score;
      if (entry.flag < 0) beta = Math.min(beta, entry.score); else alpha = Math.max(alpha, entry.score);
      if (alpha >= beta) return entry.score;
    }
    const list = moves(pos), noMoves = terminalNoMoves(pos, list, ply);
    if (noMoves !== null) return noMoves;
    let best = -Infinity, bestMove = null;
    const ks = killers.get(ply) || new Set();
    for (const m of order(pos, list, entry?.move || '', ks)) {
      const child = copy(pos);
      Ch.play(child, m.from, m.to, m.promo);
      const value = -search(child, depth - 1, -beta, -alpha, ply + 1, extensionAvailable && !checked);
      if (value > best) { best = value; bestMove = m; }
      if (value > alpha) alpha = value;
      if (alpha >= beta) {
        if (m.cap === undefined) { ks.add(identity(m)); killers.set(ply, ks); }
        break;
      }
    }
    table.set(key, { depth, score: best, flag: best <= a0 ? 1 : best >= beta ? -1 : 0, move: identity(bestMove) });
    return best;
  }

  const rootSearch = depth => {
    abortAt = depth === 1 ? Infinity : Math.min(end, now() + 40);
    const ordered = order(g, rootMoves, completed?.moveKey || '', new Set());
    let best = -Infinity, scored = [];
    for (const m of ordered) {
      const child = copy(g);
      Ch.play(child, m.from, m.to, m.promo);
      const value = -search(child, depth - 1, -Infinity, Infinity, 1);
      scored.push({ move: m, value });
      if (value > best) best = value;
    }
    const bestMove = scored.find(x => x.value === best)?.move;
    return { move: bestMove, moveKey: identity(bestMove), value: best, scored };
  };

  try { completed = rootSearch(1); completedDepth = 1; } catch { return null; }
  for (let depth = 2; depth <= cfg.depth; depth++) {
    if (now() >= end || !isCurrent()) break;
    try { completed = rootSearch(depth); completedDepth = depth; }
    catch { if (now() < end && isCurrent()) { await pause(); depth--; continue; } break; }
    if (now() < end) await pause();
  }
  if (!isCurrent() || Ch.positionKey(g) !== rootKey || g.over || !completed?.scored?.length) return null;
  if (cfg.spread && completedDepth >= cfg.depth) {
    const cutoff = completed.value - cfg.spread;
    const near = completed.scored.filter(x => x.value >= cutoff);
    return near[Math.floor(Math.random() * near.length)]?.move || completed.move;
  }
  return completed.move;
}
