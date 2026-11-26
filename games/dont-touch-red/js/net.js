// Couche Firebase du multijoueur Don't Touch Red. Rooms : rooms/dtr_<CODE>. Import dynamique : le solo reste hors ligne.
const PREFIX = 'dtr_', SAVED = 'dtr_room', PUB = 'rooms/dtr_public', AL = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const NAME_KEY = 'mg_player_name', HB = 10000, OFF = 35000, DEAD = 5 * 60 * 1000;
export const F = { fb: null, cfg: null, net: null, uid: null, offset: 0 };
export const code = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
export const validCode = (s) => /^[A-Z0-9]{6}$/.test(s);
export const genCode = () => { let s = ''; for (let i = 0; i < 6; i++) s += AL[Math.floor(Math.random() * AL.length)]; return s; };
export const gameIdOf = (c) => PREFIX + c;
export const serverNow = () => Date.now() + F.offset;
export const ts = () => { const f = F.cfg.getServerTimestamp(); return f ? f() : Date.now(); };
export const isOffline = (p) => !!p && typeof p.lastSeen === 'number' && serverNow() - p.lastSeen > OFF;
export const isPresent = (p) => !!p && !p.away && !isOffline(p);
export const isDead = (d) => { const ps = Object.values(d.players || {}); return !ps.length || ps.every((p) => typeof p.lastSeen === 'number' && serverNow() - p.lastSeen > DEAD); };
export const order = (d) => Object.entries(d.players || {}).sort((a, b) => (a[1].joined || 0) - (b[1].joined || 0));
export const hostOf = (d) => {
  const l = (d.players || {})[d.leaderId];
  if (l && (d.leaderId === F.uid || isPresent(l))) return d.leaderId;
  const f = order(d).find(([u, p]) => u === F.uid || isPresent(p));
  return f ? f[0] : null;
};
export const readSavedRoom = () => { try { return localStorage.getItem(SAVED) || null; } catch (e) { return null; } };
export const saveRoom = (c) => { try { localStorage.setItem(SAVED, c); } catch (e) { /* ignore */ } };
export const clearSavedRoom = () => { try { localStorage.removeItem(SAVED); } catch (e) { /* ignore */ } };

export async function initFb() {
  if (F.uid) return true;
  try {
    F.net = F.net || await import('../../../js/network.js');
    if (!(await F.net.checkRealConnection())) return false;
    const [cfg, fb] = await Promise.all([import('../../../js/config/firebase-config.js'), import('../../../js/firebaseWrk.js')]);
    if (!(await cfg.firebaseReady) || !cfg.auth.currentUser) return false;
    F.cfg = cfg; F.fb = fb; F.uid = cfg.auth.currentUser.uid;
    await new Promise((resolve) => {
      const t = setTimeout(resolve, 2500);
      try { cfg.getOnValue()(cfg.getRef()(cfg.database, '.info/serverTimeOffset'), (s) => { F.offset = Number(s.val()) || 0; clearTimeout(t); resolve(); }); } catch (e) { resolve(); }
    });
    return true;
  } catch (e) { console.warn(e); return false; }
}
export const watch = (c, cb) => F.cfg.getOnValue()(F.cfg.getRef()(F.cfg.database, `rooms/${gameIdOf(c)}`), (s) => cb(s.val()), (e) => console.warn('room:', e));
export function beat(c) {
  if (!c || !F.uid || !F.cfg) return;
  try { Promise.resolve(F.cfg.getUpdate()(F.cfg.getRef()(F.cfg.database, `rooms/${gameIdOf(c)}/players/${F.uid}`), { lastSeen: ts() })).catch(() => { }); } catch (e) { /* ignore */ }
}
export async function setPublic(c, info) {
  if (!c) return false;
  if (!F.uid && !(await initFb())) return false;
  try {
    await F.cfg.getUpdate()(F.cfg.getRef()(F.cfg.database, PUB), { [c]: info ? { ...info, code: c, t: serverNow() } : null });
    return true;
  } catch (e) { console.warn('setPublic', e); return false; }
}
export function watchPublic(cb) {
  if (!F.cfg || !F.cfg.getOnValue) return () => { };
  try {
    return F.cfg.getOnValue()(F.cfg.getRef()(F.cfg.database, PUB), (s) => {
      const v = s.val() || {}, t = serverNow();
      cb(Object.values(v).filter((r) => r && r.code && t - (r.t || 0) < 90000).sort((a, b) => (b.t || 0) - (a.t || 0)));
    }, () => cb([]));
  } catch (e) { console.warn(e); return () => { }; }
}
/** Départ volontaire. Dernier humain : room supprimée. En partie : le siège reste (away). */
export async function leaveRoom(c, inGame) {
  const id = gameIdOf(c), d = await F.fb.getRoom(id);
  if (!d) return;
  const others = Object.entries(d.players || {}).filter(([u, p]) => u !== F.uid && !p.away);
  if (!others.length) { await Promise.all([F.fb.deleteRoom(id), setPublic(c, null)]); return; }
  const u = {};
  if (inGame) u[`players/${F.uid}/away`] = true; else u[`players/${F.uid}`] = null;
  if (d.leaderId === F.uid) { u.leaderId = others[0][0]; setPublic(c, null); }
  await F.fb.updateRoom(id, u);
}
