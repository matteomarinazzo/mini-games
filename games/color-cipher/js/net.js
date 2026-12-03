const PUB = 'rooms/cc_public', AL = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const F = { cfg: null, uid: null, off: 0 };
export const now = () => Date.now() + F.off;
const ref = p => F.cfg.getRef()(F.cfg.database, p);
const upd = (p, v) => F.cfg.getUpdate()(ref(p), v);
export const path = c => `rooms/cc_${c}`;
const kill = c => upd('rooms', { ['cc_' + c]: null, ['cc_public/' + c]: null });
export const setOpen = (c, v) => upd(path(c), { public: !!v });
export const setPublic = (c, info) => upd(PUB, { [c]: info ? { code: c, host: info.host, hb: now() } : null }).catch(() => {});
export const hostOf = d => (d?.players?.[d.hostId] ? d.hostId : Object.keys(d?.players || {})[0] || null);
const genCode = () => { let s = ''; for (let i = 0; i < 6; i++) s += AL[Math.floor(Math.random() * AL.length)]; return s; };
const mk = name => ({ id: F.uid, name, score: 0 });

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
  const fin = v => { if (f) return; f = true; res(v); try { u && u(); } catch {} };
  try { u = F.cfg.getOnValue()(ref(p), s => fin(s.val()), () => fin(null)); } catch { fin(null); }
  if (f) try { u && u(); } catch {}
});
export const get = c => once(path(c));
export const watch = (c, cb) => F.cfg.getOnValue()(ref(path(c)), s => cb(s.val()), () => {});

let odh = null;
export function detach() { try { odh && odh.cancel(); } catch {} odh = null; }
export function attach(c) {
  detach();
  try {
    const f = F.cfg.getOnDisconnect?.() || F.cfg.onDisconnect;
    if (!f) return;
    odh = f(ref(`${path(c)}/players/${F.uid}`));
    odh.remove();
  } catch { odh = null; }
}

export async function create(name, pub) {
  for (let i = 0; i < 5; i++) {
    const c = genCode();
    if (await get(c)) continue;
    await upd(path(c), { code: c, public: !!pub, hostId: F.uid, status: 'lobby', hb: now(), players: { [F.uid]: mk(name) } });
    attach(c);
    return c;
  }
  throw new Error('create');
}

export async function join(c, name) {
  const d = await get(c);
  if (!d) return 'Room introuvable.';
  if (d.status === 'end') return 'La partie est terminée.';
  if (!d.players?.[F.uid]) {
    if (d.status === 'lobby' ? Object.keys(d.players || {}).length >= 2 : d.scores?.[F.uid] === undefined) return d.status === 'lobby' ? 'Room pleine.' : 'La partie a déjà commencé.';
    await upd(path(c), { [`players/${F.uid}`]: mk(name) });
  }
  attach(c);
  return null;
}

export function beat(c, d) {
  if (!d?.players?.[F.uid]) return;
  const u = { hb: now() };
  if (hostOf(d) === F.uid && d.hostId !== F.uid) u.hostId = F.uid;
  return upd(path(c), u).catch(() => {});
}

export async function leave(c) {
  detach();
  const d = await get(c);
  if (!d) return;
  const o = Object.keys(d.players || {}).filter(i => i !== F.uid);
  if (!o.length) return kill(c);
  const u = { [`players/${F.uid}`]: null };
  if (d.status === 'lobby') { if (d.hostId === F.uid) { u.hostId = o[0]; u.public = false; await setPublic(c, null); } } else u.status = 'end';
  return upd(path(c), u);
}

export function watchPublic(cb) {
  return F.cfg.getOnValue()(ref(PUB), s => {
    const v = s.val() || {}, t = now(), out = [], dead = {};
    for (const [c, r] of Object.entries(v)) {
      if (!r || t - (r.hb || 0) > 120000) { dead['cc_public/' + c] = null; dead['cc_' + c] = null; } else out.push(r);
    }
    if (Object.keys(dead).length) upd('rooms', dead).catch(() => {});
    cb(out.sort((a, b) => b.hb - a.hb));
  }, () => cb([]));
}

export const send = (c, S, by, extra) => upd(path(c), {
  n: S.n, setter: S.setter, secret: S.secret || null, tries: S.tries.length ? S.tries : null, scores: S.scores, by, status: 'play', hb: now(), ...extra,
}).catch(() => {});

export async function start(c, d) {
  const ids = Object.keys(d.players || {}), h = hostOf(d);
  if (ids.length !== 2) return 'Il faut 2 joueurs.';
  await setPublic(c, null);
  await send(c, { n: 1, setter: ids[Math.floor(Math.random() * 2)], secret: '', tries: [], scores: { [ids[0]]: 0, [ids[1]]: 0 } }, h, { public: false });
  return null;
}
