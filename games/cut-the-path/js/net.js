// const FIREBASE_CONFIG = { /* apiKey, authDomain, databaseURL, projectId, appId : à reprendre de games/battleship si les modules du site ne sont pas utilisés */ };
import { newGame } from './core/rules.js';

const PUB = 'rooms/ctp_public', AL = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const F = { cfg: null, uid: null, off: 0 };
export const now = () => Date.now() + F.off;
const ref = p => F.cfg.getRef()(F.cfg.database, p);
const upd = (p, v) => F.cfg.getUpdate()(ref(p), v);
export const path = c => `rooms/ctp_${c}`;
const kill = c => upd('rooms', { ['ctp_' + c]: null, ['ctp_public/' + c]: null });
export const setOpen = (c, v) => upd(path(c), { public: !!v });
export const present = p => !!p && p.connected !== false && now() - (p.seen || 0) < 45000;
export const plist = d => Object.values(d?.players || {}).sort((a, b) => (a.seat || 0) - (b.seat || 0));
export const hostOf = d => {
  const h = d?.players?.[d.hostId];
  return h && present(h) ? d.hostId : plist(d).find(present)?.id || null;
};
const genCode = () => { let s = ''; for (let i = 0; i < 4; i++) s += AL[Math.floor(Math.random() * AL.length)]; return s; };

export async function init() {
  if (F.uid) return true;
  try {
    const net = await import('../../../js/network.js');
    if (!(await net.checkRealConnection())) return false;
    const cfg = await import('../../../js/config/firebase-config.js');
    if (!(await cfg.firebaseReady) || !cfg.auth.currentUser) return false;
    F.cfg = cfg; F.uid = cfg.auth.currentUser.uid;
    await new Promise(res => {
      const t = setTimeout(res, 2000);
      try { cfg.getOnValue()(ref('.info/serverTimeOffset'), s => { F.off = Number(s.val()) || 0; clearTimeout(t); res(); }); } catch { res(); }
    });
    return true;
  } catch (e) { console.warn(e); F.uid = null; return false; }
}

const once = p => new Promise(res => {
  let u, f = false;
  const fin = v => { if (f) return; f = true; res(v); try { u && u(); } catch { /* ignore */ } };
  try { u = F.cfg.getOnValue()(ref(p), s => fin(s.val()), () => fin(null)); } catch { fin(null); }
  if (f) try { u && u(); } catch { /* ignore */ }
});
export const get = c => once(path(c));
export const watch = (c, cb) => F.cfg.getOnValue()(ref(path(c)), s => cb(s.val()), e => console.warn(e));

let odh = null;
export function detach() { try { odh && odh.cancel(); } catch { /* ignore */ } odh = null; }
export function attach(c, st) {
  detach();
  try {
    const f = F.cfg.getOnDisconnect?.() || F.cfg.onDisconnect;
    if (!f) return;
    odh = f(ref(`${path(c)}/players/${F.uid}`));
    if (st === 'lobby') odh.remove(); else odh.update({ connected: false });
  } catch { odh = null; }
}

const mk = (name, seat) => ({ id: F.uid, name, seat, score: 0, connected: true, seen: now() });

export async function create(name, pub) {
  for (let i = 0; i < 5; i++) {
    const c = genCode();
    if (await get(c)) continue;
    await upd(path(c), { code: c, public: !!pub, hostId: F.uid, status: 'lobby', mode: 'ffa', hb: now(), players: { [F.uid]: mk(name, 0) } });
    attach(c, 'lobby');
    return c;
  }
  throw new Error('create');
}

export async function join(c, name) {
  const d = await get(c);
  if (!d) return 'Room introuvable.';
  if (d.players?.[F.uid]) {
    await upd(path(c), { [`players/${F.uid}/connected`]: true, [`players/${F.uid}/seen`]: now() });
    attach(c, d.status);
    return null;
  }
  if (d.status !== 'lobby') return 'La partie a déjà commencé.';
  if (plist(d).filter(present).length >= 4) return 'Room pleine.';
  const used = new Set(plist(d).map(p => p.seat));
  let s = 0; while (used.has(s)) s++;
  await upd(path(c), { [`players/${F.uid}`]: mk(name, s) });
  attach(c, 'lobby');
  return null;
}

export function beat(c, d) {
  if (!d?.players?.[F.uid]) return;
  const t = now(), u = { [`players/${F.uid}/seen`]: t, [`players/${F.uid}/connected`]: true, hb: t };
  if (hostOf(d) === F.uid) {
    if (d.hostId !== F.uid) u.hostId = F.uid;
    if (d.status === 'lobby') for (const p of plist(d)) if (p.id !== F.uid && t - (p.seen || 0) > 60000) u[`players/${p.id}`] = null;
  }
  return upd(path(c), u).catch(() => { });
}

export async function leave(c) {
  detach();
  const d = await get(c);
  if (!d) return;
  const others = plist(d).filter(p => p.id !== F.uid && present(p));
  if (!others.length) return kill(c);
  const u = d.status === 'lobby' ? { [`players/${F.uid}`]: null } : { [`players/${F.uid}/connected`]: false };
  if (d.hostId === F.uid) { u.hostId = others[0].id; u.public = false; await upd(PUB, { [c]: null }).catch(() => { }); }
  return upd(path(c), u);
}

export async function setPublic(c, info) {
  try { await upd(PUB, { [c]: info ? { ...info, code: c, max: 4, t: now() } : null }); return true; } catch (e) { console.warn(e); return false; }
}

export function watchPublic(cb) {
  return F.cfg.getOnValue()(ref(PUB), s => {
    const v = s.val() || {}, t = now(), out = [], dead = {};
    for (const [c, r] of Object.entries(v)) {
      if (!r || !(r.n > 0) || t - (r.t || 0) > 120000) { dead['ctp_public/' + c] = null; dead['ctp_' + c] = null; }
      else if (r.n < 4) out.push(r);
    }
    if (Object.keys(dead).length) upd('rooms', dead).catch(() => { });
    cb(out.sort((a, b) => (b.t || 0) - (a.t || 0)));
  }, () => cb([]));
}

export function setMode(c, mode, d) {
  const u = { mode };
  plist(d).filter(present).forEach((p, i) => { u[`players/${p.id}/team`] = mode === 'teams' ? (i < 2 ? 0 : 1) : null; });
  return upd(path(c), u);
}
export const setTeam = (c, id, t) => upd(path(c), { [`players/${id}/team`]: t });

const fresh = (S, extra) => ({ status: 'play', state: JSON.stringify(S), turn: S.order[0], wl: S.wl, winner: null, mv: null, hb: now(), ...extra });

export async function start(c, d) {
  const ps = plist(d).filter(present).slice(0, 4), n = ps.length, tm = d.mode === 'teams' && n === 4;
  if (n < 2) return 'Il faut au moins 2 joueurs.';
  if (tm && ps.filter(p => p.team === 0).length !== 2) return 'Il faut 2 joueurs par équipe.';
  const seat = {};
  if (tm) { let a = 0, b = 2; ps.forEach(p => { seat[p.id] = p.team === 0 ? a++ : b++; }); } else ps.forEach((p, i) => { seat[p.id] = i; });
  const u = fresh(newGame(n, tm ? 'teams' : 'ffa'), { public: false, mode: tm ? 'teams' : 'ffa', rm: 0 });
  for (const p of plist(d)) { if (seat[p.id] === undefined) u[`players/${p.id}`] = null; else u[`players/${p.id}/seat`] = seat[p.id]; }
  await upd(path(c), u);
  await upd(PUB, { [c]: null }).catch(() => { });
  return null;
}

export async function rematch(c, d) {
  const ps = plist(d);
  if (!ps.every(present)) return 'Un joueur a quitté la room.';
  await upd(path(c), fresh(newGame(ps.length, d.mode), { rm: (d.rm || 0) + 1 }));
  return null;
}

export const send = (c, S, seat, a, f) => upd(path(c), {
  state: JSON.stringify(S), turn: S.order[S.t], wl: S.wl, status: S.win ? 'end' : 'play', hb: now(),
  winner: S.win ? (S.win.team >= 0 ? 't' + S.win.team : S.win.seat) : null,
  mv: { n: S.k, s: seat, a, ...(f ? { f: 1 } : {}) },
}).catch(e => console.warn(e));
