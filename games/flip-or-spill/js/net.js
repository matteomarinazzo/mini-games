const PRE = 'flip_or_spill_', AL = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', CATS = ['gentil', 'taquin', 'trash', 'sexy', 'profond'], MAXP = 20, STALE = 120000, WIN = 10;
const PH = ['lobby', 'ready', 'spin', 'pick', 'picked', 'choose', 'coin', 'result'];
export const F = { cfg: null, uid: null, off: 0 };
export const now = () => Date.now() + F.off;
const ref = p => F.cfg.getRef()(F.cfg.database, p);
const upd = (p, v) => F.cfg.getUpdate()(ref(p), v);
export const path = c => `rooms/${PRE}${c}`;
const kill = c => upd('rooms', { [PRE + c]: null, [`${PRE}public/${c}`]: null });
const genCode = () => { let s = ''; for (let i = 0; i < 6; i++) s += AL[Math.floor(Math.random() * AL.length)]; return s; };
const mk = (name, joinedAt, away) => ({ id: F.uid, name, joinedAt: joinedAt || now(), away: !!away, ready: false, score: 0 });
const ord = (a, b) => a.joinedAt - b.joinedAt || (a.id < b.id ? -1 : 1);
const oldest = ps => { const all = Object.values(ps).sort(ord); return (all.find(p => !p.away) || all[0])?.id || ''; };
export const actives = n => Object.values(n?.players || {}).filter(p => !p.away).sort(ord);
export const put = (c, u) => upd(path(c), u).catch(() => {});
export const claim = c => upd(path(c), { leaderId: F.uid }).catch(() => {});
export const toss = side => (Math.random() < 0.6 ? (side === 'pile' ? 'face' : 'pile') : side);

export function cacheOf(D) {
  D.parties = Number.isInteger(D.parties) && D.parties >= 0 ? D.parties : 0;
  const p = D.posees && typeof D.posees === 'object' && !Array.isArray(D.posees) ? D.posees : {};
  for (const k of Object.keys(p)) if (!Number.isInteger(p[k])) delete p[k];
  D.posees = p;
  return D;
}
export function startParty(D) {
  cacheOf(D);
  D.parties += 1;
  for (const k of Object.keys(D.posees)) if (D.parties > D.posees[k] + WIN) delete D.posees[k];
  return D;
}
export function pickQuestion(all, used, posees, parties) {
  const blocked = i => posees[i] !== undefined && parties <= posees[i] + WIN;
  const ign = !all.some(i => !blocked(i)), ok = i => ign || !blocked(i);
  let u = used, av = all.filter(i => !u.includes(i) && ok(i));
  if (!av.length) { u = u.filter(i => !all.includes(i)); av = all.filter(ok); }
  const q = av[Math.floor(Math.random() * av.length)];
  return { q, used: [...u, q] };
}

let QS = null;
export async function questions() {
  if (QS) return QS;
  try {
    const j = await (await fetch(new URL('data/questions.json', import.meta.url))).json();
    const r = {};
    for (const c of j.categories) r[c.id] = c.questions.map(q => q.id);
    QS = r;
  } catch { return {}; }
  return QS;
}

export function norm(d) {
  if (!d || typeof d !== 'object') return null;
  const players = {};
  const raw = d.players && typeof d.players === 'object' ? d.players : {};
  for (const [k, v] of Object.entries(raw)) players[k] = { id: k, name: String(v?.name || 'Joueur'), joinedAt: Number(v?.joinedAt) || 0, away: !!v?.away, ready: !!v?.ready };
  const rc = Array.isArray(d.categories) ? d.categories : Object.values(d.categories || {});
  let categories = CATS.filter(c => rc.includes(c));
  if (!categories.length) categories = CATS.slice();
  const str = k => (typeof d[k] === 'string' && d[k] ? d[k] : null);
  const sd = k => (d[k] === 'pile' || d[k] === 'face' ? d[k] : null);
  const ru = Array.isArray(d.used) ? d.used : Object.values(d.used || {});
  return {
    code: String(d.code || ''), public: !!d.public, status: String(d.status || 'lobby'), hb: Number(d.hb) || 0,
    leaderId: typeof d.leaderId === 'string' ? d.leaderId : '', maxPlayers: MAXP, categories, players,
    names: Object.values(players).filter(p => !p.away).map(p => p.name),
    phase: PH.includes(d.phase) ? d.phase : 'lobby', roundId: Number.isInteger(d.roundId) ? d.roundId : null,
    targetId: str('targetId'), lastTargetId: str('lastTargetId'), questionId: str('questionId'), pickId: str('pickId'),
    side: sd('side'), coin: sd('coin'), continueBy: str('continueBy'), used: ru.filter(x => typeof x === 'string'),
  };
}
export const leaderOf = n => { const p = n?.players?.[n.leaderId]; return p && !p.away ? n.leaderId : oldest(n?.players || {}); };

export const setPub = (c, n) => upd(`rooms/${PRE}public`, {
  [c]: n ? { code: c, host: n.players[leaderOf(n)]?.name || 'Joueur', hb: now(), categories: n.categories, count: Object.keys(n.players).length } : null,
}).catch(() => {});
export const setOpen = async (c, v, n) => {
  await upd(path(c), { public: !!v });
  return setPub(c, v ? n : null);
};
export const setCats = async (c, l, n) => {
  try { await upd(path(c), { categories: l }); if (n?.public) await setPub(c, { ...n, categories: l }); } catch {}
};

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
export async function detach() { const h = odh; odh = null; try { if (h) await h.cancel(); } catch {} }
export function attach(c) {
  try { odh && odh.cancel(); } catch {}
  odh = null;
  try {
    const f = F.cfg.getOnDisconnect?.() || F.cfg.onDisconnect;
    if (!f) return;
    odh = f(ref(path(c)));
    odh.update({ [`players/${F.uid}`]: null, [`names/${F.uid}`]: null });
  } catch { odh = null; }
}

export async function create(name) {
  for (let i = 0; i < 5; i++) {
    const c = genCode();
    if (await get(c)) continue;
    await upd(path(c), {
      code: c, public: false, status: 'lobby', hb: now(), leaderId: F.uid, maxPlayers: MAXP,
      categories: CATS.slice(), names: { [F.uid]: name }, players: { [F.uid]: mk(name) },
      phase: 'lobby', used: null, roundId: null, targetId: null, lastTargetId: null, questionId: null, pickId: null, side: null, coin: null, continueBy: null,
    });
    attach(c);
    return c;
  }
  throw new Error('create');
}

export async function join(c, name, o = {}) {
  const d = await get(c);
  if (!d) return 'Room introuvable.';
  const n = norm(d);
  if (!n.players[F.uid]) {
    if (Object.keys(n.players).length >= MAXP) return 'Complet.';
    const low = name.toLocaleLowerCase();
    if (Object.values(n.players).some(p => p.name.toLocaleLowerCase() === low)) return 'Ce prénom est déjà pris dans la room.';
    const u = { [`players/${F.uid}`]: mk(name, o.joinedAt, n.phase !== 'lobby' && !o.game), [`names/${F.uid}`]: name, hb: now() };
    if (!n.players[n.leaderId]) u.leaderId = F.uid;
    await upd(path(c), u);
  }
  attach(c);
  return null;
}

export function beat(c, n) {
  if (!n?.players?.[F.uid]) return;
  const u = { hb: now() };
  const lead = leaderOf(n) === F.uid;
  if (lead && n.leaderId !== F.uid) u.leaderId = F.uid;
  if (lead && n.public) setPub(c, n);
  return upd(path(c), u).catch(() => {});
}

export async function leave(c) {
  await detach();
  const n = norm(await get(c));
  if (!n) return;
  const rest = Object.fromEntries(Object.entries(n.players).filter(([k]) => k !== F.uid));
  if (!Object.keys(rest).length) return kill(c);
  const u = { [`players/${F.uid}`]: null, [`names/${F.uid}`]: null };
  if (n.leaderId === F.uid || !rest[n.leaderId] || rest[n.leaderId].away) u.leaderId = oldest(rest);
  return upd(path(c), u);
}

const lobbyPatch = n => {
  const u = { phase: 'lobby', status: 'lobby', roundId: null, targetId: null, lastTargetId: null, questionId: null, pickId: null, side: null, coin: null, continueBy: null, used: null };
  for (const k of Object.keys(n.players)) { u[`players/${k}/away`] = false; u[`players/${k}/ready`] = false; }
  return u;
};
export const toLobby = (c, n) => put(c, lobbyPatch(n));

export async function away(c) {
  const n = norm(await get(c));
  if (!n || !n.players[F.uid]) return;
  const rest = Object.fromEntries(Object.entries(n.players).filter(([k]) => k !== F.uid));
  if (n.phase !== 'lobby' && Object.values(rest).filter(p => !p.away).length < 3) return upd(path(c), lobbyPatch(n));
  const u = { [`players/${F.uid}/away`]: true };
  if (leaderOf(n) === F.uid) { const o = oldest(rest); if (o && !rest[o].away) u.leaderId = o; }
  return upd(path(c), u);
}

async function round(c, n, t, first) {
  const qs = await questions(), ids = actives(n).map(p => p.id);
  if (ids.length < 3) return 'Pas assez de joueurs.';
  const pool = ids.filter(i => i !== n.targetId), cand = pool.length ? pool : ids;
  const all = n.categories.flatMap(k => qs[k] || []);
  if (!all.length) return 'Questions indisponibles.';
  cacheOf(t);
  const r = pickQuestion(all, n.used, t.posees, t.parties);
  const u = {
    status: 'play', phase: first ? 'ready' : 'spin', roundId: (n.roundId || 0) + 1, targetId: cand[Math.floor(Math.random() * cand.length)], lastTargetId: n.targetId,
    questionId: r.q, pickId: null, side: null, coin: null, continueBy: null, used: r.used, hb: now(),
  };
  if (first) for (const k of Object.keys(n.players)) u[`players/${k}/ready`] = false;
  await upd(path(c), u);
  t.posees[r.q] = t.parties;
  return null;
}
export const next = (c, n, t) => round(c, n, t || {});
export function launch(c, n, t) {
  startParty(t);
  return round(c, { ...n, used: [], targetId: null, roundId: 0 }, t, true);
}

export function watchPublic(cb) {
  return F.cfg.getOnValue()(ref(`rooms/${PRE}public`), s => {
    const v = s.val() || {}, t = now(), out = [], dead = {};
    for (const [c, r] of Object.entries(v)) {
      if (!r || typeof r !== 'object' || t - (Number(r.hb) || 0) > STALE) { dead[`${PRE}public/${c}`] = null; dead[PRE + c] = null; continue; }
      const rc = Array.isArray(r.categories) ? r.categories : Object.values(r.categories || {});
      let categories = CATS.filter(x => rc.includes(x));
      if (!categories.length) categories = CATS.slice();
      out.push({ code: c, host: String(r.host || 'Joueur'), hb: Number(r.hb) || 0, categories, count: Number(r.count) || 0 });
    }
    if (Object.keys(dead).length) upd('rooms', dead).catch(() => {});
    cb(out.sort((a, b) => b.hb - a.hb));
  }, () => cb([]));
}
