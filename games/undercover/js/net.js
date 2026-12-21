// Online mode on the platform room system: rooms/undercover_<CODE> (+ rooms/undercover_public).
// Secrets never travel in clear: each role is sealed for its player (ECDH P-256 + AES-GCM),
// each ballot is a SHA-256 commitment revealed only once everyone has voted.
import { S, save } from './core/store.js';

const PRE = 'undercover_', AL = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const MAXP = 20, STALE = 50000, GONE = 120000, BEAT = 20000;
export const F = { cfg: null, uid: null, off: 0 };
export const now = () => Date.now() + F.off;
const ref = p => F.cfg.getRef()(F.cfg.database, p);
const upd = (p, v) => F.cfg.getUpdate()(ref(p), v);
export const path = c => `rooms/${PRE}${c}`;
const PUB = `rooms/${PRE}public`;
export const put = (c, u) => upd(path(c), u).then(() => true, () => false);
export const ts = () => { const f = F.cfg.getServerTimestamp?.(); return f ? f() : now(); };

export async function init() {
  if (F.uid) return true;
  try {
    const net = await import('../../../js/network.js');
    if (!(await net.checkRealConnection())) return false;
    const cfg = await import('../../../js/config/firebase-config.js');
    if (!(await cfg.firebaseReady) || !cfg.auth?.currentUser) return false;
    F.cfg = cfg; F.uid = cfg.auth.currentUser.uid;
    await new Promise(res => {
      const t = setTimeout(res, 2000);
      try { cfg.getOnValue()(ref('.info/serverTimeOffset'), s => { F.off = Number(s.val()) || 0; clearTimeout(t); res(); }); } catch { res(); }
    });
    return true;
  } catch { F.uid = null; return false; }
}

const once = p => new Promise(res => {
  let u, f = false;
  const fin = v => { if (f) return; f = true; res(v); try { u && u(); } catch {} };
  try { u = F.cfg.getOnValue()(ref(p), s => fin(s.val()), () => fin(null)); } catch { fin(null); }
  if (f) try { u && u(); } catch {}
});
export const get = c => once(path(c));
export const watch = (c, cb) => F.cfg.getOnValue()(ref(path(c)), s => cb(s.val()), () => {});

/* ---------- Room helpers ---------- */
export const arr = v => (Array.isArray(v) ? v.filter(x => x != null) : v && typeof v === 'object' ? Object.values(v) : []);
export const fresh = p => !!p && now() - (Number(p.seen) || 0) < STALE;
export const byJoin = ps => Object.keys(ps || {}).sort((a, b) => (ps[a].joinedAt || 0) - (ps[b].joinedAt || 0) || (a < b ? -1 : 1));
export const capOf = r => { const m = Number(r?.settings?.max); return Number.isInteger(m) ? Math.max(3, Math.min(MAXP, m)) : 12; };
/** Room leader: the recorded one while connected, otherwise the oldest connected player. */
export function leaderOf(r) {
  const ps = r?.players || {};
  if (r?.leaderId && fresh(ps[r.leaderId])) return r.leaderId;
  return byJoin(ps).find(id => fresh(ps[id])) || r?.leaderId || '';
}
const mk = (name, pk) => ({ name, score: 0, joinedAt: now(), seen: now(), pk });
const genCode = () => { let s = ''; for (let i = 0; i < 5; i++) s += AL[Math.floor(Math.random() * AL.length)]; return s; };

/* ---------- Crypto ---------- */
const enc = new TextEncoder(), dec = new TextDecoder(), ECDH = { name: 'ECDH', namedCurve: 'P-256' }, sub = crypto.subtle;
const b64 = b => { let s = ''; for (const x of new Uint8Array(b)) s += String.fromCharCode(x); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
/** Key pair of this device for a room, kept in localStorage so a reload can still read the role. */
export async function keys(code) {
  if (S.keys[code]) return S.keys[code];
  const p = await sub.generateKey(ECDH, true, ['deriveKey']);
  const k = { pub: JSON.stringify(await sub.exportKey('jwk', p.publicKey)), priv: JSON.stringify(await sub.exportKey('jwk', p.privateKey)), t: Date.now() };
  S.keys = { ...S.keys, [code]: k };
  save();
  return k;
}
async function shared(priv, pub) {
  const a = await sub.importKey('jwk', JSON.parse(priv), ECDH, false, ['deriveKey']);
  const b = await sub.importKey('jwk', JSON.parse(pub), ECDH, false, []);
  return sub.deriveKey({ name: 'ECDH', public: b }, a, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function seal(priv, pub, o) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return { iv: b64(iv), ct: b64(await sub.encrypt({ name: 'AES-GCM', iv }, await shared(priv, pub), enc.encode(JSON.stringify(o)))) };
}
export async function unseal(priv, pub, box) {
  try { return JSON.parse(dec.decode(await sub.decrypt({ name: 'AES-GCM', iv: unb64(box.iv) }, await shared(priv, pub), unb64(box.ct)))); } catch { return null; }
}
export const sha = async s => hex(await sub.digest('SHA-256', enc.encode(s)));
export const salt = () => hex(crypto.getRandomValues(new Uint8Array(16)));

/* ---------- Rooms ---------- */
export async function create(name, title) {
  for (let i = 0; i < 6; i++) {
    const c = genCode();
    if (await get(c)) continue;
    const k = await keys(c), room = { code: c, name: title || `Salle de ${name}`, public: false, status: 'lobby', hb: now(), leaderId: F.uid, createdAt: now(), settings: { max: 12 }, players: { [F.uid]: mk(name, k.pub) } };
    await upd(path(c), { ...room, game: null });
    return c;
  }
  throw new Error('create');
}
/** null when in, otherwise the reason. Rejoining a room (lobby or game) keeps the seat. */
export async function join(c, name) {
  const d = await get(c);
  if (!d || !d.code) return 'Room introuvable.';
  const ps = d.players || {}, k = await keys(c);
  if (ps[F.uid]) { await upd(`${path(c)}/players/${F.uid}`, { seen: ts(), pk: k.pub, ...(d.status === 'lobby' ? { name } : {}) }); return null; }
  if (d.status !== 'lobby') return 'Partie en cours : impossible de rejoindre.';
  const lead = leaderOf(d), ghosts = Object.keys(ps).filter(id => id !== lead && now() - (Number(ps[id].seen) || 0) > GONE);
  if (Object.keys(ps).length - ghosts.length >= capOf(d)) return 'La room est complète.';
  const low = name.toLocaleLowerCase('fr');
  if (Object.entries(ps).some(([id, p]) => !ghosts.includes(id) && String(p.name).toLocaleLowerCase('fr') === low)) return 'Ce pseudo est déjà pris dans la room.';
  const u = { [`players/${F.uid}`]: mk(name, k.pub), hb: now() };
  for (const id of ghosts) u[`players/${id}`] = null;
  await upd(path(c), u);
  if (d.public) setPub(c, { ...d, players: { ...ps, [F.uid]: { name } } });
  return null;
}
const kill = c => upd('rooms', { [PRE + c]: null, [`${PRE}public/${c}`]: null });
export async function leave(c) {
  const d = await get(c);
  if (!d?.players?.[F.uid]) return;
  const rest = { ...d.players };
  delete rest[F.uid];
  if (!Object.keys(rest).length) return kill(c);
  const u = { [`players/${F.uid}`]: null };
  if (d.leaderId === F.uid) u.leaderId = byJoin(rest).find(id => fresh(rest[id])) || byJoin(rest)[0];
  if (d.status !== 'lobby' && d.game) {
    // The dealer alone knows the roles: if he leaves, the game is cancelled.
    if (d.game.dealer === F.uid) Object.assign(u, { status: 'lobby', game: null });
    else u[`game/left/${F.uid}`] = true;
  }
  await upd(path(c), u);
  if (d.public) setPub(c, { ...d, players: rest, leaderId: u.leaderId || d.leaderId, status: u.status || d.status });
}
export function beat(c, r) {
  const me = F.uid;
  if (!r?.players?.[me]) return;
  upd(`${path(c)}/players/${me}`, { seen: ts() }).catch(() => {});
  if (leaderOf(r) === me) {
    const u = { hb: now() };
    if (r.leaderId !== me) u.leaderId = me;
    put(c, u);
    if (r.public) setPub(c, r);
  }
}
export const setPub = (c, r) => upd(PUB, {
  [c]: r && r.public ? { code: c, name: String(r.name || 'Salle'), host: r.players?.[leaderOf(r)]?.name || 'Joueur', count: Object.keys(r.players || {}).length, max: capOf(r), status: r.status === 'lobby' ? 'lobby' : 'play', hb: now() } : null,
}).catch(() => {});
export function watchPublic(cb) {
  return F.cfg.getOnValue()(ref(PUB), s => {
    const v = s.val() || {}, t = now(), out = [], dead = {};
    for (const [c, r] of Object.entries(v)) {
      if (!r || typeof r !== 'object' || t - (Number(r.hb) || 0) > GONE) { dead[`${PRE}public/${c}`] = null; dead[PRE + c] = null; continue; }
      out.push({ code: c, name: String(r.name || 'Salle'), host: String(r.host || 'Joueur'), count: Number(r.count) || 0, max: Number(r.max) || 12, status: r.status === 'lobby' ? 'lobby' : 'play', hb: Number(r.hb) || 0 });
    }
    if (Object.keys(dead).length) upd('rooms', dead).catch(() => {});
    cb(out.sort((a, b) => (a.status === 'lobby' ? 0 : 1) - (b.status === 'lobby' ? 0 : 1) || b.hb - a.hb));
  }, () => cb([]));
}
