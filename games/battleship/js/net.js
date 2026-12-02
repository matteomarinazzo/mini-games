const KEY = 'battleship', PUB = `rooms/${KEY}_public`, AL = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', MAX = 2;
export const F = { cfg: null, uid: null, off: 0 };
export const now = () => Date.now() + F.off;
const ref = p => F.cfg.getRef()(F.cfg.database, p);
const upd = (p, v) => F.cfg.getUpdate()(ref(p), v);
export const path = c => `rooms/${KEY}_${c}`;
const kill = c => upd('rooms', { [`${KEY}_${c}`]: null, [`${KEY}_public/${c}`]: null });
export const present = p => !!p && p.connected !== false;
export const plist = d => Object.values(d?.players || {}).sort((a, b) => (a.seat || 0) - (b.seat || 0));
export const hostOf = d => (d?.players?.[d.leaderId] ? d.leaderId : plist(d)[0]?.id || null);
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
  } catch (e) { console.warn(e); F.uid = null; return false; }
}

const once = p => new Promise(res => {
  let u, f = false;
  const fin = v => { if (f) return; f = true; res(v); try { u && u(); } catch {} };
  try { u = F.cfg.getOnValue()(ref(p), s => fin(s.val()), () => fin(null)); } catch { fin(null); }
  if (f) try { u && u(); } catch {}
});
export const get = c => once(path(c));
export const watch = (c, cb) => F.cfg.getOnValue()(ref(path(c)), s => cb(s.val()), e => console.warn(e));

const od = p => { const f = F.cfg.getOnDisconnect?.() || F.cfg.onDisconnect; return f ? f(ref(p)) : null; };
let odh = null, om = '', op = null;
export function detach() { try { odh && odh.cancel(); } catch {} odh = null; om = ''; }
export function attach(c, m) {
  if (om === c + m) return;
  detach();
  try {
    odh = od(m === 'solo' ? path(c) : `${path(c)}/players/${F.uid}`);
    if (!odh) return;
    if (m === 'play') odh.update({ connected: false }); else odh.remove();
    om = c + m;
  } catch { odh = null; }
}
export const sync = (c, d) => attach(c, d.started ? 'play' : plist(d).length < MAX ? 'solo' : 'lobby');

const mk = (name, seat) => ({ id: F.uid, uid: F.uid, name, seat, score: 0, connected: true });

export async function create(name, pub) {
  for (let i = 0; i < 5; i++) {
    const c = genCode();
    if (await get(c)) continue;
    await upd(path(c), {
      roomID: c, leader: name, leaderId: F.uid, public: !!pub, started: false, state: 'waiting', numPlayers: MAX,
      createdAt: now(), currentTurn: F.uid, grid: Array(10).fill(0).map(() => Array(10).fill(0)), players: { [F.uid]: mk(name, 0) }
    });
    attach(c, 'solo');
    return c;
  }
  throw new Error('create');
}

export async function join(c, name) {
  const d = await get(c);
  if (!d) return 'Room introuvable.';
  if (d.players?.[F.uid]) {
    await upd(path(c), { [`players/${F.uid}/connected`]: true });
    attach(c, d.started ? 'play' : 'lobby');
    return null;
  }
  if (d.started) return 'La partie a déjà commencé.';
  if (plist(d).length >= MAX) return 'Room pleine.';
  const used = new Set(plist(d).map(p => p.seat));
  let s = 0; while (used.has(s)) s++;
  await upd(path(c), { [`players/${F.uid}`]: mk(name, s) });
  attach(c, 'lobby');
  return null;
}

export function takeover(c, d) {
  if (d.started || !d.players?.[F.uid] || d.players[d.leaderId] || hostOf(d) !== F.uid) return;
  return upd(path(c), { leaderId: F.uid, leader: d.players[F.uid].name }).catch(() => { });
}

export const setOpen = (c, v) => upd(path(c), { public: !!v });

export async function setPublic(c, info) {
  try {
    if (op) { try { op.cancel(); } catch {} op = null; }
    if (info) { op = od(`${PUB}/${c}`); if (op) op.remove(); }
    await upd(PUB, { [c]: info ? { ...info, code: c, max: MAX, t: now() } : null });
    return true;
  } catch (e) { console.warn(e); return false; }
}

export async function leave(c) {
  detach();
  const d = await get(c);
  if (!d) return;
  const others = plist(d).filter(p => p.id !== F.uid && present(p));
  if (!others.length) { await setPublic(c, null); return kill(c); }
  const u = d.started ? { [`players/${F.uid}/connected`]: false } : { [`players/${F.uid}`]: null };
  if (d.leaderId === F.uid) { u.leaderId = others[0].id; u.leader = others[0].name; u.public = false; await setPublic(c, null); }
  return upd(path(c), u);
}

export function watchPublic(cb) {
  return F.cfg.getOnValue()(ref(PUB), s => {
    const out = [];
    for (const r of Object.values(s.val() || {})) if (r && r.n > 0 && r.n < MAX) out.push(r);
    cb(out.sort((a, b) => (b.t || 0) - (a.t || 0)));
  }, () => cb([]));
}

export async function start(c, d) {
  if (plist(d).filter(present).length < MAX) return 'Il faut 2 joueurs.';
  await upd(path(c), { started: true, state: 'placement', placementStartTime: Date.now(), readyStatus: {}, public: false });
  await setPublic(c, null);
  return null;
}
