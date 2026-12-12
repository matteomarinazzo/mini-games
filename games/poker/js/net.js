const PUB = 'rooms/poker_public', LED = 'rooms/poker_led', AL = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', AK = 'poker', START = 2000, EXPIRE = 120000;
export const F = { cfg: null, uid: null, off: 0 };
export const now = () => Date.now() + F.off;
const ref = p => F.cfg.getRef()(F.cfg.database, p);
const upd = (p, v) => F.cfg.getUpdate()(ref(p), v);
export const update = upd;
export const path = c => `rooms/poker_${c}`;
const kill = c => upd('rooms', { [`poker_${c}`]: null, [`poker_public/${c}`]: null });
export const setOpen = (c, v) => upd(path(c), { public: !!v });
export const setPublic = (c, info) => upd(PUB, {
  [c]: info ? { code: c, host: info.host, mode: info.mode, moneyMode: info.moneyMode, buyIn: info.buyIn, felt: info.felt, count: info.count, max: info.max, hb: now() } : null,
}).catch(() => { });
export const hostOf = d => (d?.players?.[d.hostId] ? d.hostId : Object.keys(d?.players || {})[0] || null);
const genCode = () => { let s = ''; for (let i = 0; i < 6; i++) s += AL[Math.floor(Math.random() * AL.length)]; return s; };
const mk = name => ({ id: F.uid, name, score: 0, at: now(), on: true, tb: false, seen: now() });
export const expired = m => now() - (Number(m?.seen) || 0) > EXPIRE;
export const here = m => !!m && m.tb === true && m.on !== false && now() - (Number(m.seen) || 0) < 45000;

const rd = () => { try { const o = JSON.parse(localStorage.getItem(AK)); return o && typeof o === 'object' ? o : {}; } catch { return {}; } };
const wr = o => { try { localStorage.setItem(AK, JSON.stringify(o)); return true; } catch { return false; } };
export const balance = () => { const b = rd().balance; return Number.isFinite(b) && b >= 0 ? Math.floor(b) : START; };
export function debit(n) {
  const o = rd(), b = balance();
  if (!(n > 0) || b < n) return false;
  o.balance = b - n;
  o.bank = true;
  return wr(o);
}
export function credit(n, id) {
  const o = rd(), d = Array.isArray(o.done) ? o.done : [];
  if (id && d.includes(id)) return 2;
  o.balance = balance() + Math.floor(n);
  if (id) { d.push(id); o.done = d.slice(-300); }
  return wr(o) ? 1 : 0;
}
export function claim(cb) {
  return F.cfg.getOnValue()(ref(`${LED}/${F.uid}`), s => {
    const v = s.val();
    if (!v) return;
    const dels = {};
    let any = false;
    for (const [k, e] of Object.entries(v)) {
      const a = Math.floor(Number(e && e.a));
      const r = a > 0 ? credit(a, 'L' + k) : 2;
      if (r) dels[k] = null;
      if (r === 1) any = true;
    }
    if (Object.keys(dels).length) upd(`${LED}/${F.uid}`, dels).catch(() => { });
    if (any && cb) cb();
  }, () => { });
}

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
  const fin = v => { if (f) return; f = true; res(v); try { u && u(); } catch { } };
  try { u = F.cfg.getOnValue()(ref(p), s => fin(s.val()), () => fin(null)); } catch { fin(null); }
  if (f) try { u && u(); } catch { }
});
export const get = c => once(path(c));
export const watch = (c, cb) => F.cfg.getOnValue()(ref(path(c)), s => cb(s.val()), () => { });

let odh = null;
export async function detach() {
  const o = odh;
  odh = null;
  try { if (o) await o.cancel(); } catch { }
}
export function attach(c, play) {
  const o = odh;
  odh = null;
  try { o && o.cancel(); } catch { }
  try {
    const f = F.cfg.getOnDisconnect?.() || F.cfg.onDisconnect;
    if (!f) return;
    if (play) {
      odh = f(ref(`${path(c)}/players/${F.uid}/on`));
      odh.set(false);
    } else {
      odh = f(ref(`${path(c)}/players/${F.uid}`));
      odh.remove();
    }
  } catch { odh = null; }
}

export async function create(name, cfg) {
  for (let i = 0; i < 5; i++) {
    const c = genCode();
    if (await get(c)) continue;
    const room = {
      code: c, public: !!cfg.public, hostId: F.uid, leaderId: F.uid, status: 'lobby', hb: now(),
      mode: cfg.mode, moneyMode: cfg.moneyMode, buyIn: cfg.buyIn, maxPlayers: cfg.maxPlayers, felt: cfg.felt,
      players: { [F.uid]: mk(name) },
    };
    if (cfg.mode === 'holdem') { room.smallBlind = cfg.smallBlind; room.bigBlind = cfg.bigBlind; }
    await upd(path(c), room);
    attach(c, false);
    return c;
  }
  throw new Error('create');
}

export async function join(c, name) {
  const d = await get(c);
  if (!d) return 'Room introuvable.';
  const m = d.players?.[F.uid];
  if (!m) {
    if (Object.keys(d.players || {}).length >= (Number(d.maxPlayers) || 6)) return 'Room pleine.';
    await upd(path(c), { [`players/${F.uid}`]: mk(name) });
  } else if (expired(m)) {
    await upd(path(c), { [`players/${F.uid}`]: mk(m.name || name) });
  } else {
    await upd(path(c), { [`players/${F.uid}/on`]: true, [`players/${F.uid}/tb`]: false, [`players/${F.uid}/seen`]: now() });
  }
  attach(c, d.status === 'play');
  return null;
}

export async function table(c) {
  await upd(path(c), { [`players/${F.uid}/on`]: true, [`players/${F.uid}/tb`]: true, [`players/${F.uid}/seen`]: now() });
  attach(c, true);
}

export function beat(c, d, tb) {
  if (!d?.players?.[F.uid]) return;
  const u = { hb: now() };
  if (hostOf(d) === F.uid && d.hostId !== F.uid) u.hostId = F.uid;
  if (tb) {
    u[`players/${F.uid}/on`] = true;
    u[`players/${F.uid}/tb`] = true;
    u[`players/${F.uid}/seen`] = now();
  }
  return upd(path(c), u).catch(() => { });
}

export async function leave(c) {
  await detach();
  const d = await get(c);
  if (!d) return;
  const o = Object.keys(d.players || {}).filter(i => i !== F.uid);
  if (!o.length) return kill(c);
  const u = { [`players/${F.uid}`]: null };
  if (d.hostId === F.uid) u.hostId = o.find(i => d.players[i]?.tb === true && d.players[i]?.on !== false) || o[0];
  return upd(path(c), u);
}

export function watchPublic(cb) {
  return F.cfg.getOnValue()(ref(PUB), s => {
    const v = s.val() || {}, t = now(), out = [], dead = {};
    for (const [c, r] of Object.entries(v)) {
      if (!r || t - (r.hb || 0) > 120000) { dead['poker_public/' + c] = null; } else out.push(r);
    }
    if (Object.keys(dead).length) upd('rooms', dead).catch(() => { });
    cb(out.sort((a, b) => (b.hb || 0) - (a.hb || 0)));
  }, () => cb([]));
}
