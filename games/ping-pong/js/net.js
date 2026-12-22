// Réseau : rooms/ping_pong_<CODE> (Firebase commun du site, chargé à la demande : les matchs contre l’IA restent hors ligne).
// La balle n'est jamais envoyée en continu : sa trajectoire est déterminée par le dernier coup. Celui qui frappe publie l'état exact de la balle
// (position, vitesse, rotation, heure) et les deux appareils simulent la même physique à partir de là.
//   live/h  dernier lancer ou coup : fait autorité, écrit par celui qui frappe
//   live/e  fin d'échange : décidée par celui qui devait renvoyer la balle, lui seul sait s'il l'a touchée
//   live/p/<uid>  position du joueur et de sa raquette, 9 fois par seconde au plus, pour l'affichage
//   sc  score officiel, écrit par l'hôte
import { patch, read } from './core/store.js';
const PREFIX = 'ping_pong_', PUB = 'rooms/' + PREFIX + 'public', AL = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', OFF = 35000, DEAD_ROOM = 3e5;
export const MAX = 2, HB = 10000;
export const F = { fb: null, cfg: null, net: null, uid: null, off: 0 };
export const code = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
export const idOf = (c) => PREFIX + c;
export const now = () => Date.now() + F.off;
export const ts = () => { const f = F.cfg.getServerTimestamp(); return f ? f() : Date.now(); };
export const present = (p) => !!p && !p.away && !(typeof p.lastSeen === 'number' && now() - p.lastSeen > OFF);
export const order = (d) => Object.entries(d.players || {}).sort((a, b) => (a[1].joined || 0) - (b[1].joined || 0));
export const isDead = (d) => { const p = Object.values(d.players || {}); return !p.length || p.every((q) => typeof q.lastSeen === 'number' && now() - q.lastSeen > DEAD_ROOM); };
export const hostOf = (d) => { const l = (d.players || {})[d.leaderId]; if (l && (d.leaderId === F.uid || present(l))) return d.leaderId; const f = order(d).find(([u, p]) => u === F.uid || present(p)); return f ? f[0] : null; };
export const savedRoom = () => read().room, saveRoom = (c) => patch({ room: c || '' });
const genCode = () => { let s = ''; for (let i = 0; i < 6; i++) s += AL[Math.floor(Math.random() * AL.length)]; return s; };
const ref = (p) => F.cfg.getRef()(F.cfg.database, p), on = (p, cb) => F.cfg.getOnValue()(ref(p), (s) => cb(s.val()), (e) => console.warn('room:', e));
export const watch = (c, cb, sub = '') => on(`rooms/${idOf(c)}${sub}`, cb);
/** Écriture directe (temps réel) : pas de test de connexion avant chaque envoi. */
export const put = (c, v) => { try { return Promise.resolve(F.cfg.getUpdate()(ref(`rooms/${idOf(c)}`), v)).catch(() => { }); } catch { return Promise.resolve(); } };

export async function init() {
  if (F.uid) return true;
  try {
    F.net ||= await import('../../../js/network.js'); if (!(await F.net.checkRealConnection())) return false;
    const [cfg, fb] = await Promise.all([import('../../../js/config/firebase-config.js'), import('../../../js/firebaseWrk.js')]); if (!(await cfg.firebaseReady) || !cfg.auth.currentUser) return false;
    F.cfg = cfg; F.fb = fb; F.uid = cfg.auth.currentUser.uid;
    await new Promise((res) => { const t = setTimeout(res, 2500); try { on('.info/serverTimeOffset', (v) => { F.off = Number(v) || 0; clearTimeout(t); res(); }); } catch { res(); } });
    return true;
  } catch (e) { console.warn(e); return false; }
}
/** name et score sont exigés par les règles Firebase du site : sans eux, toute écriture de la room est refusée. */
const mk = (name) => ({ name, score: 0, uid: F.uid, joined: ts(), lastSeen: ts(), away: false });
export async function create(name, cfg) {
  for (let i = 0; i < 3; i++) { const c = genCode(); if (await F.fb.createRoom(idOf(c), { code: c, state: 'waiting', ...cfg, maxPlayers: MAX, numPlayers: MAX, leaderId: F.uid, public: false, createdAt: ts(), players: { [F.uid]: mk(name) } })) return c; }
  return null;
}
/** Renvoie null si tout va bien, sinon le message à afficher. */
export async function join(c, name) {
  const d = await F.fb.getRoom(idOf(c)); if (!d) return 'Room introuvable.'; if (d.players && d.players[F.uid]) { await back(c); return null; }
  if (isDead(d)) { await F.fb.deleteRoom(idOf(c)); return 'Room introuvable.'; } if (d.state !== 'waiting') return 'La partie a déjà commencé.'; if (Object.keys(d.players || {}).length >= MAX) return 'Room pleine.';
  const r = await F.fb.joinRoom(idOf(c), mk(name)); if (r === true) return null; console.warn(r); return 'Impossible de rejoindre.';
}
export const back = (c) => put(c, { [`players/${F.uid}/away`]: false, [`players/${F.uid}/lastSeen`]: ts() });
export const beat = (c) => c && F.uid && put(c, { [`players/${F.uid}/lastSeen`]: ts() });
export const setPublic = async (c, info) => { try { await F.cfg.getUpdate()(ref(PUB), { [c]: info ? { ...info, code: c, t: now() } : null }); } catch (e) { console.warn(e); } };
export const watchPublic = (cb) => on(PUB, (v) => { const t = now(); cb(Object.values(v || {}).filter((r) => r && r.code && t - (r.t || 0) < 90000).sort((a, b) => (b.t || 0) - (a.t || 0))); });
/** Départ volontaire : dernier joueur = room supprimée ; en partie, la place reste réservée pour revenir. */
export async function leave(c, inGame) {
  const d = await F.fb.getRoom(idOf(c)); if (!d) return; const o = Object.entries(d.players || {}).filter(([u, p]) => u !== F.uid && present(p));
  if (!o.length) { await Promise.all([F.fb.deleteRoom(idOf(c)), setPublic(c, null)]); return; }
  const u = {}; if (inGame) u[`players/${F.uid}/away`] = true; else u[`players/${F.uid}`] = null; if (d.leaderId === F.uid) { u.leaderId = o[0][0]; setPublic(c, null); } await put(c, u);
}

const r4 = (v) => Math.round(v * 1e4) / 1e4, turn = (v) => [-v[0], v[1], -v[2]];
/** Duel en ligne. Chaque joueur se voit du côté 0 : les coups reçus sont tournés d'un demi-tour. */
export class Duel {
  constructor(c, uids, play, cb) { Object.assign(this, { c, uids, play, cb }); this.me = uids.indexOf(F.uid); this.foe = uids[1 - this.me]; this.off = []; this.r = 0; this.k = 0; this.seen = ''; this.heard = performance.now(); this.lat = .08; this.sentP = ''; this.pAt = 0; this.applied = -1;
    this.off.push(watch(c, (v) => this.onHit(v), '/live/h'), watch(c, (v) => this.onEnd(v), '/live/e'), watch(c, (v) => this.onPos(v), '/live/p/' + this.foe), watch(c, (v) => this.cb.score(v), '/sc')); }
  stop() { this.dead = true; for (const f of this.off) try { f && f(); } catch { /* déjà fermé */ } this.off = []; }
  /** Nouvel échange numéro r (nombre de points joués, services à rejouer compris). */
  rally(r) { this.r = r; this.k = 0; this.endSent = false; if (this.late && this.late.r === r) { const v = this.late; this.late = null; this.apply(v); } }
  sendToss() { put(this.c, { 'live/h': JSON.stringify({ r: this.r, k: 0, u: F.uid, t: now() }) }); }
  /** Arrondit l'état de la balle : l'appareil qui frappe et celui qui reçoit repartent exactement des mêmes nombres. */
  sendHit(i, b) { for (const q of [b.p, b.v, b.w]) for (let a = 0; a < 3; a++) q[a] = r4(q[a]); this.k++; put(this.c, { 'live/h': JSON.stringify({ r: this.r, k: this.k, u: F.uid, t: now(), p: b.p, v: b.v, w: b.w, a: i.kind, d: i.dead ? 1 : 0 }) }); }
  onHit(v) { if (typeof v !== 'string') return; let m; try { m = JSON.parse(v); } catch { return; } if (m.u === F.uid || m.u !== this.foe) return; this.heard = performance.now(); if (m.r > this.r) { this.late = m; return; } if (m.r === this.r) this.apply(m); }
  apply(m) { const dt = Math.max(0, Math.min(.7, (now() - m.t) / 1000)); this.lat += (dt - this.lat) * .2; if (m.k === 0) { this.cb.toss(dt); return; } if (m.k <= this.k) return; this.k = m.k; this.cb.hit({ p: turn(m.p), v: turn(m.v), w: turn(m.w) }, dt, { kind: m.a, dead: !!m.d }); }
  /** w : 1 si l'hôte de la partie (place 0) gagne le point, 0 si c'est l'autre, -1 à rejouer. */
  sendEnd(res) { if (this.endSent) return; this.endSent = true; const w = res.winner < 0 ? -1 : res.winner === 0 ? this.me : 1 - this.me; put(this.c, { 'live/e': JSON.stringify({ r: this.r, w, y: res.why, u: F.uid }) }); this.cb.end({ winner: res.winner, why: res.why }); }
  onEnd(v) { if (typeof v !== 'string') return; let m; try { m = JSON.parse(v); } catch { return; } if (m.u !== this.foe || m.r !== this.r || this.endSent) return; this.endSent = true; this.heard = performance.now(); this.cb.end({ winner: m.w < 0 ? -1 : m.w === this.me ? 0 : 1, why: m.y }); }
  /** Retour en jeu : si l'échange en cours était déjà jugé avant le rechargement, on applique ce résultat au lieu de le rejouer. */
  late0(v) { let m; try { m = JSON.parse(v); } catch { return false; } if (!m || m.r !== this.r || this.endSent) return !!this.endSent; this.endSent = true; this.cb.end({ winner: m.w < 0 ? -1 : m.w === this.me ? 0 : 1, why: m.y }); return true; }
  sendPos(p, x) { if (this.dead) return; const t = performance.now(), s = [p.x, p.d, p.rx, p.ry].map((v) => Math.round(v * 100) / 100).join(',') + ',' + (x || 0); if (t - this.pAt < 110 || (s === this.sentP && t - this.pAt < 1500)) return; this.pAt = t; this.sentP = s; put(this.c, { [`live/p/${F.uid}`]: s + ',' + (Math.floor(t / 100) % 1000) }); }
  onPos(v) { if (typeof v !== 'string') return; this.heard = performance.now(); const a = v.split(',').map(Number); if (a.slice(0, 4).every(Number.isFinite)) this.cb.pos(a); }
  silent() { return performance.now() - this.heard; }
}
