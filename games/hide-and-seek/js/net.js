// Réseau : rooms/hide_and_seek_<CODE> dans la base Firebase commune du site, chargée à la demande.
//   players/<uid>  pseudo, apparence, prêt, présence      match  phase, rôles, états, scores (transactions)
//   w/<manche>     portes, objets, cachettes, interrupteurs   p/<place>  position compacte      em/<place>  emotes
// Si Firebase est injoignable, une room locale garde le jeu utilisable contre des IA : elle est annoncée comme telle et reste sur cet appareil.
export { VERSION } from './core/data.js';
import { MAXP, VERSION, clean, cleanName, packLook, readLook, randomLook, BOT_NAMES } from './core/data.js';
import { deviceId } from './core/store.js';
import { begin } from './core/rules.js';
const PRE = 'hide_and_seek_', PUB = PRE + 'public', AL = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', LK = 'hide-and-seek-local';
export const HB = 10000, OFF = 35000, DEAD = 3e5;
export const F = { uid: null, off: 0, local: false, cfg: null, up: true };
export const now = () => Date.now() + F.off;
export const code = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);

// ── Accès à la base : Firebase ou room locale, même interface ──
const fb = {
  ref: (p) => F.cfg.getRef()(F.cfg.database, 'rooms/' + p), get: async (p) => { const s = await F.cfg.getGet()(fb.ref(p)); return s.exists() ? s.val() : null; }, update: (p, v) => F.cfg.getUpdate()(fb.ref(p), v),
  tx: async (p, fn) => { const r = await F.cfg.getRunTransaction()(fb.ref(p), fn, { applyLocally: false }); return { ok: r.committed, val: r.snapshot.val() }; }, on: (p, cb) => F.cfg.getOnValue()(fb.ref(p), (s) => cb(s.val()), (e) => console.warn('room', e?.message || e)), ts: () => F.cfg.getServerTimestamp()?.() ?? Date.now(),
};
const lc = {
  T: null, L: new Set(), load() { if (!lc.T) try { lc.T = JSON.parse(localStorage.getItem(LK)) || {}; } catch { lc.T = {}; } return lc.T; }, at(p) { let o = lc.load(); for (const k of p.split('/')) { if (o == null || typeof o !== 'object') return null; o = o[k]; } return o ?? null; },
  put(p, v) { const k = p.split('/'), last = k.pop(); let o = lc.load(); for (const x of k) { if (o[x] == null || typeof o[x] !== 'object') o[x] = {}; o = o[x]; } if (v == null) delete o[last]; else o[last] = JSON.parse(JSON.stringify(v), (a, b) => (b === null ? undefined : b)); },
  fire(ps) { for (const l of lc.L) if (ps.some((p) => p === l.p || p.startsWith(l.p + '/') || l.p.startsWith(p + '/'))) queueMicrotask(() => lc.L.has(l) && l.cb(structuredClone(lc.at(l.p)))); clearTimeout(lc.t); lc.t = setTimeout(lc.save, 250); }, save() { try { localStorage.setItem(LK, JSON.stringify(lc.T || {})); } catch { /* quota */ } },
  get: async (p) => structuredClone(lc.at(p)), update: async (p, v) => { const ps = Object.keys(v).map((k) => p + '/' + k); ps.forEach((q, i) => lc.put(q, Object.values(v)[i])); lc.fire(ps); }, tx: async (p, fn) => { const r = fn(structuredClone(lc.at(p))); if (r === undefined) return { ok: false, val: lc.at(p) }; lc.put(p, r); lc.fire([p]); return { ok: true, val: lc.at(p) }; }, on: (p, cb) => { const l = { p, cb }; lc.L.add(l); queueMicrotask(() => lc.L.has(l) && cb(structuredClone(lc.at(p)))); return () => lc.L.delete(l); }, ts: () => Date.now(),
};
let db = fb;
if (typeof addEventListener === 'function') addEventListener('pagehide', () => { if (F.local) lc.save(); });
export async function init() {
  if (F.uid && !F.local) return true;
  try {
    const net = await import('../../../js/network.js'); if (!(await net.checkRealConnection())) return false; const cfg = await import('../../../js/config/firebase-config.js'); if (!(await cfg.firebaseReady) || !cfg.auth?.currentUser) return false; F.cfg = cfg; F.uid = cfg.auth.currentUser.uid; F.local = false; db = fb;
    await new Promise((res) => { const t = setTimeout(res, 2500); try { cfg.getOnValue()(cfg.getRef()(cfg.database, '.info/serverTimeOffset'), (s) => { F.off = Number(s.val()) || 0; clearTimeout(t); res(); }); cfg.getOnValue()(cfg.getRef()(cfg.database, '.info/connected'), (s) => { F.up = !!s.val(); F.onLink?.(F.up); }); } catch { res(); } }); return true;
  } catch (e) { console.warn(e); return false; }
}
export function initLocal() { F.local = true; F.uid = deviceId(); F.off = 0; db = lc; return true; }

// ── Lecture et écriture dans une room ──
const P = (c, s = '') => PRE + c + (s ? '/' + s : '');
export const get = (c, s) => db.get(P(c, s)), on = (c, s, cb) => db.on(P(c, s), cb), ts = () => db.ts();
export const put = async (c, v) => { try { await db.update(P(c), v); return true; } catch (e) { console.warn('écriture refusée', e?.message || e); return false; } };
export const tx = async (c, s, fn) => { try { return await db.tx(P(c, s), fn); } catch (e) { console.warn('transaction', e?.message || e); return { ok: false, val: null }; } };

// ── Rooms ──
export const present = (p) => !!p && (p.bot || !p.away && now() - (Number(p.lastSeen) || 0) < OFF);
export const list = (d) => Object.entries(d?.players || {}).filter(([, p]) => p && typeof p === 'object').sort((a, b) => (a[1].bot ? 1 : 0) - (b[1].bot ? 1 : 0) || (a[1].joined || 0) - (b[1].joined || 0) || (a[0] < b[0] ? -1 : 1));
export const humans = (d) => list(d).filter(([, p]) => !p.bot);
export const isDead = (d) => humans(d).every(([, p]) => now() - (Number(p.lastSeen) || 0) > DEAD);
/** Hôte effectif : celui inscrit tant qu'il est là, sinon le plus ancien joueur présent. */
export const hostOf = (d) => { const l = d?.players?.[d.leaderId]; if (l && (d.leaderId === F.uid || present(l))) return d.leaderId; return humans(d).find(([u, p]) => u === F.uid || present(p))?.[0] || null; };
/** name et score sont exigés par les règles Firebase du site pour chaque joueur. */
const mk = (name, look) => ({ name: cleanName(name) || 'Joueur', score: 0, uid: F.uid, joined: ts(), lastSeen: ts(), away: false, ready: false, look: packLook(look) });
const gen = () => { const a = crypto.getRandomValues(new Uint8Array(6)); return Array.from(a, (x) => AL[x % AL.length]).join(''); };
export async function create(name, look, settings) { const s = clean(settings); for (let i = 0; i < 5; i++) { const c = gen(); if (await db.get(P(c))) continue; await db.update(P(c), { code: c, v: VERSION, state: 'lobby', leaderId: F.uid, public: false, numPlayers: s.max, createdAt: ts(), ep: 0, settings: s, players: { [F.uid]: { ...mk(name, look), ready: true } }, match: null, w: null, p: null, em: null, kicked: null }); return c; } return null; }
/** Rejoint une room ; renvoie null si tout va bien, sinon le message à afficher. */
export async function join(c, name, look) {
  const d = await db.get(P(c)); if (!d || !d.players) return 'Room introuvable. Vérifie le code.'; if (d.players[F.uid]) { await back(c); return null; } if (d.kicked?.[F.uid]) return 'Tu as été expulsé de cette room.'; if (isDead(d)) { await kill(c); return 'Cette room est fermée.'; } if ((d.v || 0) !== VERSION) return 'Version différente du jeu : rechargez la page des deux côtés.'; if (d.state !== 'lobby') return 'La partie a déjà commencé.';
  const max = clean(d.settings).max; let full = false; const r = await db.tx(P(c, 'players'), (ps) => { const q = ps || {}; if (q[F.uid]) return q; full = false; const ids = Object.keys(q); if (ids.length >= max) { const b = ids.filter((u) => q[u].bot).sort().at(-1); if (!b) { full = true; return undefined; } delete q[b]; } q[F.uid] = mk(name, look); return q; }); return r.ok ? null : full ? `Room complète (${max} joueurs).` : 'Impossible de rejoindre. Réessaie.';
}
export const back = (c) => put(c, { [`players/${F.uid}/away`]: false, [`players/${F.uid}/lastSeen`]: ts() });
export const beat = (c) => put(c, { [`players/${F.uid}/lastSeen`]: ts() });
const kill = async (c) => { try { await db.update(PUB, { [c]: null }); } catch { /* facultatif */ } try { await db.update('', { [PRE + c]: null }); } catch { await db.update(P(c), { players: null, match: null, state: null, code: null }).catch(() => { }); } };
/** Ferme la room pour tout le monde. */
export const close = (c) => kill(c);
/** Départ volontaire. En partie, la place reste réservée pour revenir. Dernier humain : la room est supprimée. */
export async function leave(c, inGame) { const d = await db.get(P(c)); if (!d?.players?.[F.uid]) return; const o = humans(d).filter(([u, p]) => u !== F.uid && present(p)); if (!o.length) return kill(c); const u = inGame ? { [`players/${F.uid}/away`]: true } : { [`players/${F.uid}`]: null }; if (d.leaderId === F.uid) u.leaderId = o[0][0]; await put(c, u); }
export const kick = (c, u) => put(c, u.startsWith('b') && u.length < 5 ? { [`players/${u}`]: null } : { [`players/${u}`]: null, [`kicked/${u}`]: true });
export async function addBot(c, d, diff) { const ps = d.players || {}, n = Object.keys(ps).length; if (n >= clean(d.settings).max) return false; let k = 1; while (ps['b' + k]) k++; const used = new Set(Object.values(ps).map((p) => p.name)), nm = BOT_NAMES.filter((x) => !used.has(x + ' (IA)')); const name = (nm[Math.floor(Math.random() * nm.length)] || 'IA ' + k) + ' (IA)'; return put(c, { [`players/b${k}`]: { name, score: 0, bot: true, diff, look: packLook(randomLook()), joined: Date.now(), ready: true } }); }
/** Lance ou relance une partie pour toute la room : nouvel identifiant, tout est remis à zéro d'un seul coup. */
export async function launch(c, d) { const ids = list(d).filter(([u, p]) => u === F.uid || present(p)).map((x) => x[0]).slice(0, MAXP); if (ids.length < 2) return false; const nm = {}; for (const u of ids) nm[u] = cleanName(d.players[u].name) || 'Joueur'; const ep = (Number(d.ep) || 0) + 1, u = { state: 'playing', ep, match: begin(d.settings, ids, nm, ep, now()), w: null, p: null, em: null, numPlayers: clean(d.settings).max }; for (const [x, p] of humans(d)) if (!ids.includes(x) && !p.away) u[`players/${x}`] = null; return put(c, u); }
export const toLobby = (c, d) => { const u = { state: 'lobby', match: null, w: null, p: null, em: null }; for (const [x, p] of humans(d || {})) { u[`players/${x}/ready`] = x === d.leaderId; if (p.away) u[`players/${x}`] = null; } for (const k of Object.keys(u)) if (/^players\/[^/]+\/ready$/.test(k) && u[k.replace('/ready', '')] === null) delete u[k]; return put(c, u); };

// ── Liste publique ──
export const setPublic = async (c, info) => { if (F.local) return; try { await db.update(PUB, { [c]: info ? { ...info, code: c, t: now() } : null }); } catch (e) { console.warn(e); } };
export const pubInfo = (d) => { const s = clean(d.settings); return { host: cleanName(d.players?.[hostOf(d)]?.name) || 'Joueur', n: Object.keys(d.players || {}).length, b: list(d).filter(([, p]) => p.bot).length, max: s.max, mode: s.mode, map: s.map, pick: s.pick, st: d.state === 'lobby' ? 'lobby' : 'play', v: VERSION }; };
export const watchPublic = (cb) => db.on(PUB, (v) => { const t = now(), out = [], old = {}; for (const [c, r] of Object.entries(v || {})) { if (!r || code(r.code) !== c || t - (r.t || 0) > 3 * DEAD) old[c] = null; else if (t - (r.t || 0) < 75000) out.push(r); } if (Object.keys(old).length) db.update(PUB, old).catch(() => { }); cb(out.sort((a, b) => (a.st === 'lobby' ? 0 : 1) - (b.st === 'lobby' ? 0 : 1) || (b.t || 0) - (a.t || 0))); });
export { readLook };
