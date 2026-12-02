export const KEY = 'lostBelowConfig';
export const PALETTE = ['#d9822b', '#4fa3c7', '#8fbf5a', '#c4524a', '#9b7ed0', '#e0c34a', '#4cb8a4', '#d77aa6'];
export const DIFFS = { easy: 'Facile', normal: 'Normal', hard: 'Difficile', extreme: 'Extrême' };
export const MAX = 8;

const PUB = 'rooms/lostBelow_public', AL = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const F = { cfg: null, uid: null, off: 0 };

export const load = () => { try { const s = JSON.parse(localStorage.getItem(KEY)); return s && s.v === 1 ? s : null; } catch { return null; } };
export const save = o => {
  try {
    localStorage.setItem(KEY, JSON.stringify({ v: 1, mode: 'solo', difficulty: 'normal', roomCode: null, playerId: '', color: PALETTE[0], isHost: false, publicRoom: false, phase: 'menu', ...o }));
  } catch { /* ignore */ }
};
export const patch = o => {
  const s = load() || {};
  save({ ...s, playerId: s.playerId || 'p_' + Math.random().toString(36).slice(2, 10), ...o });
};
export const clear = () => { try { localStorage.removeItem(KEY); } catch { /* ignore */ } };

export const now = () => Date.now() + F.off;
const ref = p => F.cfg.getRef()(F.cfg.database, p);
const upd = (p, v) => F.cfg.getUpdate()(ref(p), v);
export const path = c => `rooms/lostBelow_${c}`;
const kill = c => upd('rooms', { ['lostBelow_' + c]: null, ['lostBelow_public/' + c]: null });
export const present = p => !!p && p.connected !== false && now() - (p.seen || 0) < 45000;
export const plist = d => Object.values(d?.players || {}).sort((a, b) => (a.seat || 0) - (b.seat || 0));
export const hostOf = d => {
  const h = d?.players?.[d.leaderId];
  return h && present(h) ? d.leaderId : plist(d).find(present)?.id || null;
};
const genCode = () => { let s = ''; for (let i = 0; i < 6; i++) s += AL[Math.floor(Math.random() * AL.length)]; return s; };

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
  } catch { F.uid = null; return false; }
}

const once = p => new Promise(res => {
  let u, f = false;
  const fin = v => { if (f) return; f = true; res(v); try { u && u(); } catch { /* ignore */ } };
  try { u = F.cfg.getOnValue()(ref(p), s => fin(s.val()), () => fin(null)); } catch { fin(null); }
  if (f) try { u && u(); } catch { /* ignore */ }
});
export const get = c => once(path(c));
export const watch = (c, cb) => F.cfg.getOnValue()(ref(path(c)), s => cb(s.val()), () => { });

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

const mk = (name, seat) => ({ id: F.uid, name, seat, color: PALETTE[seat], score: 0, connected: true, seen: now() });

export async function create(name, pub, diff) {
  for (let i = 0; i < 5; i++) {
    const c = genCode();
    if (await get(c)) continue;
    await upd(path(c), { code: c, public: !!pub, difficulty: diff, leaderId: F.uid, status: 'lobby', started: false, hb: now(), players: { [F.uid]: mk(name, 0) } });
    attach(c, 'lobby');
    return c;
  }
  throw new Error('create');
}

export async function join(c, name, color) {
  const d = await get(c);
  if (!d) return 'Room introuvable.';
  if (d.players?.[F.uid]) {
    await upd(path(c), { [`players/${F.uid}/connected`]: true, [`players/${F.uid}/seen`]: now() });
    attach(c, d.started ? 'play' : 'lobby');
    return null;
  }
  if (d.started) return 'La partie a déjà commencé.';
  const live = plist(d).filter(present);
  if (!live.length && now() - (d.hb || 0) > 60000) { await kill(c); return 'Room introuvable.'; }
  if (live.length >= MAX) return 'Room pleine.';
  const used = new Set(live.map(p => p.seat));
  let s = PALETTE.indexOf(color);
  if (s < 0 || used.has(s)) { s = 0; while (used.has(s)) s++; }
  await upd(path(c), { [`players/${F.uid}`]: mk(name, s) });
  attach(c, 'lobby');
  return null;
}

export async function beat(c, d) {
  if (!d?.players?.[F.uid]) return;
  const t = now();
  await upd(path(c), { [`players/${F.uid}/seen`]: t, [`players/${F.uid}/connected`]: true }).catch(() => { });
  if (hostOf(d) !== F.uid) return;
  const u = { hb: t };
  if (d.leaderId !== F.uid) u.leaderId = F.uid;
  if (!d.started) for (const p of plist(d)) if (p.id !== F.uid && t - (p.seen || 0) > 60000) u[`players/${p.id}`] = null;
  return upd(path(c), u).catch(() => { });
}

export const setOpen = (c, v) => upd(path(c), { public: !!v });

export async function leave(c) {
  detach();
  const d = await get(c);
  if (!d) return;
  const others = plist(d).filter(p => p.id !== F.uid && present(p));
  if (!others.length) return kill(c);
  const u = d.started ? { [`players/${F.uid}/connected`]: false } : { [`players/${F.uid}`]: null };
  if (d.leaderId === F.uid) { u.leaderId = others[0].id; u.public = false; await upd(PUB, { [c]: null }).catch(() => { }); }
  return upd(path(c), u);
}

export async function setPublic(c, info) {
  try { await upd(PUB, { [c]: info ? { ...info, code: c, max: MAX, t: now() } : null }); return true; } catch { return false; }
}

export function watchPublic(cb) {
  return F.cfg.getOnValue()(ref(PUB), s => {
    const v = s.val() || {}, t = now(), out = [], dead = {};
    for (const [c, r] of Object.entries(v)) {
      if (!r || !(r.n > 0) || t - (r.t || 0) > 120000) { dead['lostBelow_public/' + c] = null; dead['lostBelow_' + c] = null; }
      else if (r.n < MAX) out.push(r);
    }
    if (Object.keys(dead).length) upd('rooms', dead).catch(() => { });
    cb(out.sort((a, b) => (b.t || 0) - (a.t || 0)));
  }, () => cb([]));
}

export async function start(c, d) {
  if (!plist(d).some(present)) return 'Aucun joueur présent.';
  const u = { started: true, status: 'play', public: false, hb: now() };
  for (const p of plist(d)) if (p.id !== F.uid && !present(p)) u[`players/${p.id}`] = null;
  await upd(path(c), u);
  await upd(PUB, { [c]: null }).catch(() => { });
  return null;
}

export const write = (c, v) => upd(path(c), v);
