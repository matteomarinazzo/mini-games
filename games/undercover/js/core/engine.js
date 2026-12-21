// Pure game rules, shared by the local mode (and mirrored in functions/api/undercover.js for the online mode).
export const CIV = 'civil', UC = 'undercover', MW = 'mrwhite';
export const MINP = 3, MAXP = 20, MINW = 4, MAXL = 16;
export const TALK = [0, 30, 60, 90, 120, 180], VOTE = [0, 30, 60, 90, 120];
export const ROLE_NAME = { civil: 'Civil', undercover: 'Undercover', mrwhite: 'Mr White' };
export const CAMP_NAME = { civil: 'Les Civils', undercover: 'Les Undercover', mrwhite: 'Mr White' };
const AUTO = { 3: [1, 0], 4: [1, 0], 5: [1, 1], 6: [1, 1], 7: [2, 1], 8: [2, 1], 9: [2, 1], 10: [2, 1], 11: [2, 1], 12: [3, 1] };

export const rnd = n => Math.floor(Math.random() * n);
export function shuffle(a, r = rnd) {
  const o = a.slice();
  for (let i = o.length - 1; i > 0; i--) { const j = r(i + 1); [o[i], o[j]] = [o[j], o[i]]; }
  return o;
}

export function autoRoles(n) {
  const [uc, mw] = AUTO[n] || [Math.max(1, Math.floor(n / 4)), n >= MINW ? 1 : 0];
  return { uc, mw };
}
/** '' when the split is playable, otherwise the reason. */
export function checkRoles(n, uc, mw) {
  if (n < MINP) return `Il faut au moins ${MINP} joueurs.`;
  if (n > MAXP) return `${MAXP} joueurs au maximum.`;
  if (!Number.isInteger(uc) || uc < 0 || (mw !== 0 && mw !== 1)) return 'Répartition invalide.';
  if (mw && n < MINW) return `Mr White demande au moins ${MINW} joueurs.`;
  if (uc + mw < 1) return 'Il faut au moins un Undercover ou un Mr White.';
  const civ = n - uc - mw;
  if (civ < 2) return 'Il faut au moins 2 Civils.';
  if (uc >= civ) return 'Trop d’Undercover : ils gagneraient dès le départ.';
  return '';
}
export function maxUc(n, mw) {
  let u = 0;
  while (u < n && !checkRoles(n, u + 1, mw)) u++;
  return u;
}
/** Settings with defaults, every value clamped. `n` = number of players (roles follow it when auto). */
export function cleanCfg(c, n) {
  c = c && typeof c === 'object' ? c : {};
  const pick = (v, list, d) => (list.includes(v) ? v : d);
  const o = {
    auto: c.auto !== false, uc: Number.isInteger(c.uc) ? c.uc : 1, mw: c.mw ? 1 : 0,
    know: c.know !== false, reveal: c.reveal !== false, order: c.order !== false,
    talk: pick(c.talk, TALK, 90), vote: pick(c.vote, VOTE, 0),
  };
  if (n !== undefined) {
    const m = Math.max(MINP, Math.min(MAXP, n));
    if (o.auto) Object.assign(o, autoRoles(m));
    if (m < MINW) o.mw = 0;
    o.uc = Math.max(o.mw ? 0 : 1, Math.min(o.uc, maxUc(m, o.mw)));
  }
  return o;
}

export const normWord = s => String(s || '').normalize('NFC').toLocaleLowerCase('fr')
  .replace(/[’‘`´]/g, "'").replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/[-‐–]/g, ' ').replace(/\s+/g, ' ').trim();
export const sameWord = (a, b) => !!normWord(a) && normWord(a) === normWord(b);
export const pairKey = p => `${normWord(p[0])}|${normWord(p[1])}`;
export const cleanWord = s => String(s || '').replace(/\s+/g, ' ').trim();

/** Random pair, avoiding the recently played ones while possible. */
export function pickPair(pool, recent = [], r = rnd) {
  if (!pool.length) return null;
  const used = new Set(recent);
  const fresh = pool.filter(p => !used.has(pairKey(p)));
  const from = fresh.length ? fresh : pool;
  return from[r(from.length)];
}

/** ids in seat order -> { id: role } */
export function deal(ids, uc, mw, r = rnd) {
  const bag = [...Array(uc).fill(UC), ...Array(mw).fill(MW)];
  while (bag.length < ids.length) bag.push(CIV);
  const s = shuffle(bag, r), roles = {};
  ids.forEach((id, i) => { roles[id] = s[i]; });
  return roles;
}

/** Speaking order of the living players. Mr White never opens the round. */
export function speakOrder(alive, roles, random, round, r = rnd) {
  let o = random ? shuffle(alive, r) : alive.map((_, i) => alive[(i + round - 1) % alive.length]);
  if (o.length > 1 && roles[o[0]] === MW) {
    const k = o.findIndex(id => roles[id] !== MW);
    if (k > 0) o = [...o.slice(k), ...o.slice(0, k)];
  }
  return o;
}

/** ballots { voter: target } -> { counts, top } (top = most voted ids). */
export function tally(ballots) {
  const counts = {};
  for (const t of Object.values(ballots || {})) if (t) counts[t] = (counts[t] || 0) + 1;
  const max = Math.max(0, ...Object.values(counts));
  return { counts, top: max ? Object.keys(counts).filter(k => counts[k] === max) : [] };
}

/** Winning camp or null. Mr White also wins when he survives to the final duel. */
export function winner(roles, alive) {
  let c = 0, u = 0, w = 0;
  for (const id of alive) { const r = roles[id]; if (r === UC) u++; else if (r === MW) w++; else c++; }
  if (!u && !w) return CIV;
  if (u && u >= c) return UC;
  if (w && !u && c <= 1) return MW;
  return null;
}
export const winners = (roles, camp) => Object.keys(roles).filter(id => roles[id] === camp);
