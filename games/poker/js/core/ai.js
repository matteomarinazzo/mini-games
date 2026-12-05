import { evaluate } from './holdem.js';

const RK = '23456789TJQKA';
const cache = new Map();

const T1 = new Set(['AA', 'KK', 'QQ', 'JJ', 'AKs', 'AKo', 'AQs']);
const T2 = new Set(['TT', '99', '88', 'AQo', 'AJs', 'ATs', 'KQs', 'KJs', 'QJs', 'JTs']);
const T3 = new Set(['77', '66', '55', 'AJo', 'ATo', 'KQo', 'KJo', 'KTs', 'QJo', 'QTs', 'J9s', 'T9s', '98s', 'A9s', 'A8s', 'A7s', 'A5s', 'A4s', 'A3s', 'A2s']);
const T4 = new Set(['44', '33', '22', 'A9o', 'KTo', 'QTo', 'JTo', 'K9s', 'Q9s', 'T8s', '97s', '87s', '76s', '65s', '54s']);

function hash(str, seed) {
  let h = 2166136261 ^ seed;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

function traits(id) {
  let t = cache.get(id);
  if (!t) {
    t = { caution: 0.3 + 0.4 * hash(id, 1), aggression: 0.3 + 0.4 * hash(id, 2), bluff: 0.02 + 0.08 * hash(id, 3) };
    cache.set(id, t);
  }
  return t;
}

function preflop(hole, t) {
  const a = hole[0] % 13, b = hole[1] % 13;
  const hi = Math.max(a, b), lo = Math.min(a, b);
  const suited = Math.floor(hole[0] / 13) === Math.floor(hole[1] / 13);
  const k = hi === lo ? RK[hi] + RK[lo] : RK[hi] + RK[lo] + (suited ? 's' : 'o');
  const base = T1.has(k) ? 0.86 : T2.has(k) ? 0.72 : T3.has(k) ? 0.6 : T4.has(k) ? 0.5 : 0.22 + 0.1 * (hi / 12);
  return base - (t.caution - 0.5) * 0.1;
}

function equity(hole, board, opps, rng) {
  const used = new Set([...hole, ...board]);
  const rest = [];
  for (let c = 0; c < 52; c++) if (!used.has(c)) rest.push(c);
  const need = 5 - board.length;
  const k = need + 2 * opps;
  let win = 0;
  for (let d = 0; d < 80; d++) {
    for (let i = 0; i < k; i++) {
      const j = i + Math.floor(rng() * (rest.length - i));
      const x = rest[i];
      rest[i] = rest[j];
      rest[j] = x;
    }
    const full = board.concat(rest.slice(0, need));
    const mine = evaluate(hole.concat(full));
    let best = -1, ties = 0;
    for (let o = 0; o < opps; o++) {
      const sc = evaluate([rest[need + 2 * o], rest[need + 2 * o + 1], ...full]);
      if (sc > best) { best = sc; ties = 1; }
      else if (sc === best) ties++;
    }
    if (mine > best) win += 1;
    else if (mine === best) win += 1 / (ties + 1);
  }
  return win / 80;
}

export function decide({ id, view: v, bluffed = false, rng = Math.random }) {
  const t = traits(id);
  const pre = v.board.length === 0;
  const opps = Math.max(1, v.opps);
  const e = pre ? preflop(v.hole, t) : equity(v.hole, v.board, opps, rng);
  const callAmt = v.callAmt;
  const potBefore = Math.max(v.bb, v.pot - callAmt);
  const need = callAmt > 0 ? callAmt / (v.pot + callAmt) : 0;
  const required = need + 0.03 + (t.caution - 0.5) * 0.2 + 0.06 * Math.min(2, callAmt / potBefore);
  const short = v.stack <= Math.max(8 * v.bb, v.pot);
  const coversOdds = callAmt === 0 || e >= required;
  const shove = v.canAllIn && ((short && e >= 0.55 && coversOdds) || e >= 0.9 || (callAmt > 0 && !v.canCall && e >= required));
  if (shove) return { type: 'allin' };
  if (callAmt > 0 && !v.canCall) return { type: 'fold' };
  const facing = pre ? v.currentBet > v.bb : callAmt > 0;
  const thr = (facing ? 0.76 : 0.6) - (t.aggression - 0.5) * 0.12;
  if (v.canRaise && e >= thr) {
    const frac = 0.5 + 0.5 * ((t.aggression - 0.3) / 0.4);
    const to = Math.max(v.minTo, Math.min(v.maxTo, Math.round(v.currentBet + frac * (v.pot + callAmt))));
    if (to < v.maxTo) return { type: 'raise', amount: to };
  }
  if (callAmt === 0 && !pre && !bluffed && v.canRaise && e < 0.4 && opps <= 2 && rng() < t.bluff) {
    const to = Math.max(v.minTo, Math.min(v.maxTo, Math.round((0.5 + 0.25 * rng()) * v.pot)));
    if (to < v.maxTo) return { type: 'raise', amount: to, bluff: true };
  }
  if (callAmt === 0) return { type: 'check' };
  return e >= required ? { type: 'call' } : { type: 'fold' };
}
