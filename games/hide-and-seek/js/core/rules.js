// Déroulement d'une partie : fonctions pures, appliquées par transaction sur l'état partagé. Elles donnent le même résultat quel que soit le client qui les exécute.
import { MAP_IDS, clean, fits, seekersFor } from './data.js';
export const RESULT = 13000, FINAL = 26000, WAIT = 14000;
export const keyOf = (m) => `${m.ep}r${m.r}`;
export const stOf = (m) => m.st?.[keyOf(m)] || {};
/** Rôle effectif : un cacheur infecté compte comme chercheur. */
export const roleOf = (m, u) => (stOf(m)[u]?.k === 'i' ? 's' : m.ro?.[u] || null);
export const hiders = (m) => Object.keys(m.ro || {}).filter((u) => m.ro[u] === 'h');
export const seekers = (m) => Object.keys(m.ro || {}).filter((u) => m.ro[u] === 's');
/** Encore en jeu dans son rôle de départ. */
export const active = (m, u) => !stOf(m)[u];
const shuffle = (a, r) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/** Tirage équilibré : d'abord ceux qui ont le moins tenu le rôle minoritaire, puis ceux qui ne l'avaient pas à la manche précédente, puis le hasard. */
export function draw(ids, set, hist = {}, last = {}, rnd = Math.random) { const n = seekersFor(ids.length, set), rev = set.mode === 'reverse', need = rev ? 1 : n, L = shuffle(ids.slice(), rnd).sort((a, b) => (hist[a] || 0) - (hist[b] || 0) || (last[a] || 0) - (last[b] || 0)), pick = new Set(L.slice(0, need)), ro = {}; for (const u of ids) ro[u] = pick.has(u) !== rev ? 's' : 'h'; const h = { ...hist }, l = {}; for (const u of pick) { h[u] = (h[u] || 0) + 1; l[u] = 1; } return { ro, hist: h, last: l }; }
export function pickMap(set, prev, rnd = Math.random) { const ok = MAP_IDS.filter((m) => fits(m, set.mode)), l = ok.length > 1 ? ok.filter((m) => m !== prev) : ok; return l[Math.floor(rnd() * l.length)]; }

/** Nouvelle partie. ids : participants ; names : noms figés pour les résultats. */
export function begin(settings, ids, names, ep, now, rnd = Math.random) {
  const set = clean(settings), d = draw(ids, set, {}, {}, rnd), seat = {}; ids.forEach((u, i) => { seat[u] = i; });
  return { id: `${now.toString(36)}${Math.floor(rnd() * 1296).toString(36)}`, ep, rev: 1, n: set.rounds, r: 1, ph: 'prep', end: now + set.prep * 1000, map: set.pick === 'random' ? pickMap(set, null, rnd) : set.map, mode: set.mode, set, seed: Math.floor(rnd() * 1e6), ro: d.ro, hist: d.hist, last: d.last, seat, nm: names, sc: {}, rw: {} };
}
/** Résultat de la manche s'il est décidé : 'h' cacheurs, 's' chercheurs, 'x' annulée, null sinon. */
export function outcome(m, timeUp = false) {
  const st = stOf(m), H = hiders(m), S = seekers(m), left = H.filter((u) => !st[u]), out = (u) => st[u]?.k === 'd';
  if (m.mode === 'reverse') { const h = H[0]; if (!h || out(h)) return 'x'; const seek = S.filter((u) => !st[u]); if (!S.some((u) => !out(u))) return 'x'; if (seek.length <= 1 && S.length > 1) return 'g'; if (S.length === 1 && !seek.length) return 'g'; return timeUp ? 'g' : null; }
  if (!H.some((u) => !out(u))) return 's'; if (!S.some((u) => !out(u)) && !H.some((u) => st[u]?.k === 'i')) return 'h';
  if (m.mode === 'escape') { const need = needed(m), esc = H.filter((u) => st[u]?.k === 'e').length; if (esc >= need) return 'h'; if (esc + left.length < need || timeUp) return 's'; return null; }
  if (!left.length) return 's'; return timeUp ? 'h' : null;
}
export const needed = (m) => Math.max(1, Math.ceil(hiders(m).length * (m.set.esc || 50) / 100));

/** Points et bilan d'une manche. */
export function score(m, win, now) {
  const st = stOf(m), H = hiders(m), S = seekers(m), p = {}, t0 = m.t0 || now, add = (u, v) => { p[u] = (p[u] || 0) + v; }, dur = Math.max(1, (now - t0) / 1000), secs = (u) => Math.max(0, ((st[u]?.t || now) - t0) / 1000), T = Math.max(1, m.set.seek), rows = {};
  for (const u of Object.keys(m.ro)) { p[u] = 0; rows[u] = { ro: m.ro[u], k: st[u]?.k || '', t: Math.round(secs(u)), f: Object.values(st).filter((s) => s.by === u && (s.k === 'f' || s.k === 'i')).length }; }
  if (m.mode === 'reverse') { const g = S.filter((u) => st[u]?.k === 'g').sort((a, b) => st[a].n - st[b].n); g.forEach((u, i) => add(u, Math.max(40, 200 - i * 20))); if (H[0]) add(H[0], 60 + Math.round(Math.min(1, secs(g[0]) / T) * 140)); const late = S.filter((u) => !st[u]); return { win, p, rows, late, first: g[0] || null, dur: Math.round(dur) }; }
  for (const u of S) add(u, rows[u].f * 100); for (const u of H) { const k = st[u]?.k; if (rows[u].f) add(u, rows[u].f * 100); add(u, Math.round(Math.min(1, secs(u) / T) * 100)); if (!k && win === 'h') add(u, 150); if (k === 'e') add(u, 220); }
  if (win === 'h' || win === 's') for (const u of Object.keys(m.ro)) if (m.ro[u] === win && st[u]?.k !== 'd') add(u, 50); return { win, p, rows, dur: Math.round(dur) };
}
/** A gagné la manche ? Sert aux statistiques et au classement. */
export const won = (m, u) => { const r = m.res; if (!r || r.win === 'x' || !r.rows?.[u] || r.rows[u].k === 'd') return false; if (r.win === 'g') return !(r.late || []).includes(u); if (m.mode === 'escape' && m.ro[u] === 'h') return r.win === 'h'; return m.ro[u] === r.win; };
/** Classement : points, puis manches gagnées. */
export const ranking = (m) => Object.keys(m.nm || {}).sort((a, b) => (m.sc?.[b] || 0) - (m.sc?.[a] || 0) || (m.rw?.[b] || 0) - (m.rw?.[a] || 0) || (m.seat[a] || 0) - (m.seat[b] || 0));

/** Transition suivante, ou undefined si rien n'est à faire. ctx : { now, ids présents, ready, rnd }. */
export function step(m, ctx) {
  if (!m || !m.ph) return undefined; const { now, rnd = Math.random } = ctx, o = structuredClone(m); o.rev = (m.rev || 0) + 1; const go = (ph, ms) => { o.ph = ph; o.end = now + ms; return o; };
  if (m.ph === 'prep') { if (now < m.end || !ctx.ready && now < m.end + WAIT) return undefined; return go('hide', m.set.hide * 1000); }
  if (m.ph === 'hide') { const x = outcome(m); if (x) return finish(o, x, now); if (now < m.end) return undefined; o.t0 = now; return go('seek', m.set.seek * 1000); }
  if (m.ph === 'seek') { const w = outcome(m, now >= m.end); return w ? finish(o, w, now) : undefined; }
  if (m.ph === 'result') {
    if (now < m.end) return undefined; const ids = ctx.ids.filter((u) => m.seat[u] != null); if (m.r >= m.n || ids.length < 2) { return go('end', FINAL); }
    const d = draw(ids, m.set, m.hist, m.last, rnd); Object.assign(o, { r: m.r + 1, ro: d.ro, hist: d.hist, last: d.last, seed: Math.floor(rnd() * 1e6), res: null, st: null, t0: null }); if (m.set.pick === 'random') o.map = pickMap(m.set, m.map, rnd); else if (m.set.pick === 'vote') o.map = elect(m, rnd); o.vt = null; o.opts = null; return go('prep', m.set.prep * 1000);
  }
  return undefined;
}
function finish(o, win, now) { const r = score(o, win, now); o.res = r; o.sc = { ...o.sc }; o.rw = { ...o.rw }; for (const u in r.p) o.sc[u] = (o.sc[u] || 0) + r.p[u]; for (const u of Object.keys(o.ro)) if (won(o, u)) o.rw[u] = (o.rw[u] || 0) + 1; if (o.set.pick === 'vote' && o.r < o.n) { const l = MAP_IDS.filter((m) => fits(m, o.mode) && m !== o.map); o.opts = []; while (o.opts.length < 3 && l.length) o.opts.push(l.splice(Math.floor(Math.random() * l.length), 1)[0]); } o.ph = 'result'; o.end = now + RESULT + (o.opts ? 4000 : 0); return o; }
/** Map élue : le plus de voix, tirage au sort en cas d'égalité ou sans aucun vote. */
export function elect(m, rnd = Math.random) { const o = m.opts || []; if (!o.length) return pickMap(m.set, m.map, rnd); const c = o.map((x) => Object.values(m.vt || {}).filter((v) => v === x).length), b = Math.max(...c), l = o.filter((x, i) => c[i] === b); return l[Math.floor(rnd() * l.length)]; }
