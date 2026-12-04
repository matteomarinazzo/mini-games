import { MODES } from './core/rules.js';
import { PROFILES } from './core/profiles.js';

const PUB = 'rooms/chess_public', AL = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const F = { cfg: null, uid: null, off: 0 };
export const now = () => Date.now() + F.off;
const ref = p => F.cfg.getRef()(F.cfg.database, p);
const upd = (p, v) => F.cfg.getUpdate()(ref(p), v);
export const path = c => `rooms/chess_${c}`;
const kill = c => upd('rooms', { ['chess_' + c]: null, ['chess_public/' + c]: null });
export const setOpen = (c, v) => upd(path(c), { public: !!v });
export const present = p => !!p && p.connected !== false && now() - (p.seen || 0) < 45000;
export const plist = d => Object.values(d?.players || {}).sort((a, b) => (a.seat || 0) - (b.seat || 0));
export const hostOf = d => {
  const h = d?.players?.[d.hostId];
  return h && present(h) ? d.hostId : plist(d).find(present)?.id || null;
};
const genCode = () => { let s = ''; for (let i = 0; i < 4; i++) s += AL[Math.floor(Math.random() * AL.length)]; return s; };

export const modeOf = d => MODES.find(m => m.id === d?.mode && m.playable) || MODES[0];
const raw = (d, i) => String(d?.seats?.['s' + i] || '');
export const occ = d => {
  const m = modeOf(d), out = [];
  for (let i = 0; i < m.seats; i++) {
    const v = raw(d, i);
    out.push(v.startsWith('ai:') ? v : v && (v === F.uid || present(d?.players?.[v])) ? v : '');
  }
  return out;
};
const grp = (m, s) => (m.teams ? m.teams.findIndex(g => g.includes(s)) : -1);
const dest = (m, o, s, from) => (m.teams ? (m.teams[grp(m, s)].find(i => !o[i] || i === from) ?? -1) : o[s] ? -1 : s);
const blank = () => { const s = {}, a = {}; for (let i = 0; i < 4; i++) { s['s' + i] = ''; a['s' + i] = ''; } return { s, a }; };
const fail = () => 'Action impossible.';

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
export const movesOf = d => {
  const v = d && d.moves, a = [];
  if (v && typeof v === 'object') for (const k of Object.keys(v)) { const i = Number(k); if (Number.isInteger(i) && i >= 0 && i < 5000) a[i] = v[k]; }
  return Array.from(a, m => (m && typeof m.from === 'string' && typeof m.to === 'string' ? m : null));
};
export const move = (c, n, m) => upd(path(c), { ['moves/' + n]: m });
export const watch = (c, cb) => F.cfg.getOnValue()(ref(path(c)), s => cb(s.val()), () => { });

let odh = null;
export function detach() { try { odh && odh.cancel(); } catch { } odh = null; }
export function attach(c, st) {
  detach();
  try {
    const f = F.cfg.getOnDisconnect?.() || F.cfg.onDisconnect;
    if (!f) return;
    odh = f(ref(`${path(c)}/players/${F.uid}`));
    if (st === 'lobby') odh.remove(); else odh.update({ connected: false });
  } catch { odh = null; }
}

const mk = (name, seat, team) => ({ id: F.uid, name, seat, score: 0, connected: true, seen: now(), team });

export async function create(name, pub) {
  for (let i = 0; i < 5; i++) {
    const c = genCode();
    if (await get(c)) continue;
    const { s, a } = blank();
    s.s0 = F.uid;
    await upd(path(c), {
      code: c, public: !!pub, hostId: F.uid, status: 'lobby', mode: MODES[0].id, rm: 0, hb: now(),
      state: '', turn: 0, wl: [0, 0, 0, 0], winner: -1, mv: { n: 0, s: 0, a: 'x' }, moves: [],
      seats: s, teams: '', ai: a, players: { [F.uid]: mk(name, 0, -1) }
    });
    attach(c, 'lobby');
    return c;
  }
  throw new Error('create');
}

export async function join(c, name) {
  const d = await get(c);
  if (!d) return 'Salle introuvable.';
  if (d.players?.[F.uid]) {
    const m0 = modeOf(d), s0 = [0, 1, 2, 3].find(i => raw(d, i) === F.uid) ?? -1;
    await upd(path(c), {
      [`players/${F.uid}/connected`]: true, [`players/${F.uid}/seen`]: now(),
      [`players/${F.uid}/seat`]: s0, [`players/${F.uid}/team`]: s0 >= 0 && m0.teams ? grp(m0, s0) : -1
    });
    attach(c, d.status);
    return null;
  }
  if (d.status !== 'lobby') return 'La partie a déjà commencé.';
  const m = modeOf(d), o = occ(d);
  const humans = plist(d).filter(present).length, ais = o.filter(x => x.startsWith('ai:')).length;
  if (humans + ais >= m.seats) return 'Salle pleine.';
  let t = -1;
  if (m.teams) {
    const cnt = m.teams.map(g => g.filter(i => o[i]).length), ord = cnt[0] <= cnt[1] ? [0, 1] : [1, 0];
    for (const gi of ord) { t = m.teams[gi].find(i => !o[i]) ?? -1; if (t >= 0) break; }
  } else t = o.findIndex(x => !x);
  const u = { [`players/${F.uid}`]: mk(name, t, t >= 0 && m.teams ? grp(m, t) : -1) };
  if (t >= 0) u[`seats/s${t}`] = F.uid;
  await upd(path(c), u);
  attach(c, 'lobby');
  return null;
}

export function beat(c, d) {
  if (!d?.players?.[F.uid]) return;
  const t = now(), u = { [`players/${F.uid}/seen`]: t, [`players/${F.uid}/connected`]: true, hb: t };
  if (hostOf(d) === F.uid) {
    if (d.hostId !== F.uid) u.hostId = F.uid;
    if (d.status === 'lobby') {
      for (const p of plist(d)) if (p.id !== F.uid && t - (p.seen || 0) > 60000) u[`players/${p.id}`] = null;
      for (let i = 0; i < 4; i++) {
        const v = raw(d, i), p = d.players?.[v];
        if (v && !v.startsWith('ai:') && v !== F.uid && (!p || t - (p.seen || 0) > 60000)) u[`seats/s${i}`] = '';
      }
    }
  }
  return upd(path(c), u).catch(() => { });
}

export async function leave(c) {
  detach();
  const d = await get(c);
  if (!d) return;
  const others = plist(d).filter(p => p.id !== F.uid && present(p));
  if (!others.length) return kill(c);
  const u = {};
  if (d.status === 'lobby') {
    u[`players/${F.uid}`] = null;
    for (let i = 0; i < 4; i++) if (raw(d, i) === F.uid) u[`seats/s${i}`] = '';
  } else u[`players/${F.uid}/connected`] = false;
  if (d.hostId === F.uid) { u.hostId = others[0].id; u.public = false; await upd(PUB, { [c]: null }).catch(() => { }); }
  return upd(path(c), u);
}

export async function setPublic(c, info) {
  try { await upd(PUB, { [c]: info ? { ...info, code: c, t: now() } : null }); return true; } catch { return false; }
}

export function watchPublic(cb) {
  return F.cfg.getOnValue()(ref(PUB), s => {
    const v = s.val() || {}, t = now(), out = [], dead = {};
    for (const [c, r] of Object.entries(v)) {
      const m = MODES.find(x => x.id === r?.mode && x.playable);
      if (!r || !(r.p > 0) || t - (r.t || 0) > 120000) { dead['chess_public/' + c] = null; dead['chess_' + c] = null; }
      else if (m && r.n < m.seats) out.push(r);
    }
    if (Object.keys(dead).length) upd('rooms', dead).catch(() => { });
    cb(out.sort((a, b) => (b.t || 0) - (a.t || 0)));
  }, () => cb([]));
}

export async function take(c, d, s) {
  const m = modeOf(d), o = occ(d), me = F.uid, from = o.indexOf(me), t = dest(m, o, s, from);
  if (t < 0) return m.teams ? 'Équipe complète.' : 'Place prise.';
  if (t === from) return null;
  const u = {};
  if (from >= 0) u[`seats/s${from}`] = '';
  u[`seats/s${t}`] = me;
  u[`players/${me}/seat`] = t;
  u[`players/${me}/team`] = m.teams ? grp(m, t) : -1;
  return upd(path(c), u).then(() => null, fail);
}

export async function vacate(c, d) {
  const o = occ(d), me = F.uid, from = o.indexOf(me);
  if (from < 0) return null;
  return upd(path(c), { [`seats/s${from}`]: '', [`players/${me}/seat`]: -1, [`players/${me}/team`]: -1 }).then(() => null, fail);
}

export async function putAi(c, d, s, id) {
  if (hostOf(d) !== F.uid) return 'Réservé à l’hôte.';
  const m = modeOf(d), o = occ(d);
  if (o.includes('ai:' + id)) return 'Profil déjà en jeu.';
  const t = dest(m, o, s, -1);
  if (t < 0) return m.teams ? 'Équipe complète.' : 'Place prise.';
  return upd(path(c), { [`seats/s${t}`]: 'ai:' + id, [`ai/s${t}`]: id }).then(() => null, fail);
}

export async function dropAi(c, d, s) {
  if (hostOf(d) !== F.uid) return 'Réservé à l’hôte.';
  if (!occ(d)[s]?.startsWith('ai:')) return null;
  return upd(path(c), { [`seats/s${s}`]: '', [`ai/s${s}`]: '' }).then(() => null, fail);
}

export async function side(c, d, s) {
  const m = modeOf(d), o = occ(d), me = F.uid, x = o[s];
  if (!m.teams || !x) return null;
  const isAi = x.startsWith('ai:');
  if (!(x === me || (isAi && hostOf(d) === me))) return fail();
  const to = m.teams[1 - grp(m, s)].find(i => !o[i]);
  if (to === undefined) return 'Équipe complète.';
  const u = { [`seats/s${s}`]: '', [`seats/s${to}`]: x };
  if (isAi) { u[`ai/s${s}`] = ''; u[`ai/s${to}`] = x.slice(3); } else { u[`players/${me}/seat`] = to; u[`players/${me}/team`] = grp(m, to); }
  return upd(path(c), u).then(() => null, fail);
}

export async function setMode(c, id, d) {
  if (hostOf(d) !== F.uid) return 'Réservé à l’hôte.';
  const m = MODES.find(x => x.id === id);
  if (!m) return 'Mode inconnu.';
  if (!m.playable) return 'Bientôt disponible.';
  if (d.mode === id) return null;
  const u = { mode: id, teams: '' };
  if (m.teams) { const t = {}; for (let i = 0; i < m.seats; i++) t['s' + i] = grp(m, i); u.teams = t; }
  for (let i = 0; i < 4; i++) { u[`seats/s${i}`] = ''; u[`ai/s${i}`] = ''; }
  for (const p of plist(d)) { u[`players/${p.id}/seat`] = -1; u[`players/${p.id}/team`] = -1; }
  return upd(path(c), u).then(() => null, fail);
}

export async function start(c, d) {
  if (hostOf(d) !== F.uid) return 'Réservé à l’hôte.';
  const m = modeOf(d);
  if (d.mode !== m.id) return 'Mode indisponible.';
  const o = occ(d), live = plist(d).filter(p => p.id === F.uid || present(p)).map(p => p.id);
  if (!o.every(Boolean)) return 'Il reste des places libres.';
  if (live.some(id => !o.includes(id))) return 'Chaque joueur doit avoir une place.';
  const u = {
    status: 'play', mode: m.id, rm: 0, turn: 0, wl: [0, 0, 0, 0], winner: -1, mv: { n: 0, s: 0, a: 'x' }, moves: [],
    hb: now(), public: false, state: JSON.stringify({ mode: m.id, seats: o, k: 0 })
  };
  for (const p of plist(d)) if (!live.includes(p.id)) u[`players/${p.id}`] = null;
  try { await upd(path(c), u); } catch { return fail(); }
  await upd(PUB, { [c]: null }).catch(() => { });
  return null;
}

export async function fillAi(c, d) {
  if (hostOf(d) !== F.uid) return 'Réservé à l’hôte.';
  const o = occ(d), em = o.map((x, i) => (x ? -1 : i)).filter(i => i >= 0), ids = o.filter(x => x.startsWith('ai:')).map(x => x.slice(3));
  const base = PROFILES.find(p => p.id === ids[0]);
  if (!base || em.length < 2) return null;
  const pool = PROFILES.filter(p => p.cat === base.cat && !ids.includes(p.id)), u = {};
  for (const s of em) {
    const p = pool.shift();
    if (!p) break;
    u[`seats/s${s}`] = 'ai:' + p.id;
    u[`ai/s${s}`] = p.id;
  }
  if (!Object.keys(u).length) return 'Plus de profil dans cette catégorie.';
  return upd(path(c), u).then(() => null, fail);
}
