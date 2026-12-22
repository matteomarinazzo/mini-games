// Réseau : rooms/tied_together_<CODE> (Firebase commun du site, chargé à la demande : le mode local reste hors ligne).
// Architecture : l'hôte fait autorité et simule tout le monde ; chaque client simule en avance avec ses propres touches,
// puis se recale sur l'état de l'hôte en rejouant ses entrées non encore prises en compte (prédiction + correction).
//   live/s  état compact, 12 fois par seconde au plus (écart avec l'état initial du niveau, connu de tous)
//   live/f  état des mécanismes au dernier checkpoint (écrit seulement quand il change)
//   live/i/<uid>  « numéro:touches », envoyé à chaque changement et deux fois par seconde au repos
import { patch, read } from './core/store.js';
const PREFIX = 'tied_together_', PUB = 'rooms/' + PREFIX + 'public', AL = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', OFF = 35000, DEAD_ROOM = 3e5;
export const MAX = 8, HB = 10000;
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
export async function create(name, lv) {
  for (let i = 0; i < 3; i++) { const c = genCode(); if (await F.fb.createRoom(idOf(c), { code: c, state: 'waiting', lv, maxPlayers: MAX, numPlayers: MAX, leaderId: F.uid, public: false, createdAt: ts(), players: { [F.uid]: mk(name) } })) return c; }
  return null;
}
/** Renvoie null si tout va bien, sinon le message à afficher. */
export async function join(c, name) {
  const d = await F.fb.getRoom(idOf(c)); if (!d) return 'Room introuvable.'; if (d.players && d.players[F.uid]) { await back(c); return null; }
  if (isDead(d)) { await F.fb.deleteRoom(idOf(c)); return 'Room introuvable.'; } if (d.state !== 'waiting') return 'La partie a déjà commencé.'; if (Object.keys(d.players || {}).length >= MAX) return `Room pleine (${MAX} joueurs).`;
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

// ── État compact : uniquement les nombres qui diffèrent de l'état initial ──
const q2 = (v) => { const r = Math.round(v * 100) / 100; return r === 0 ? '0' : String(r).replace(/^(-?)0\./, '$1.'); };
export function pack(S, S0) { let o = '', run = false; for (let i = 0; i < S.length; i++) { if (Math.abs(S[i] - S0[i]) < .005) { run = false; continue; } o += run ? ',' + q2(S[i]) : `${o ? ';' : ''}${i.toString(36)}:${q2(S[i])}`; run = true; } return o; }
export function unpack(str, S0) { const S = S0.slice(); if (str) for (const b of str.split(';')) { const k = b.indexOf(':'); let i = parseInt(b.slice(0, k), 36); for (const v of b.slice(k + 1).split(',')) S[i++] = +v; } return S; }

const SEND = 5, STALL = 6000;
/** Session d'un niveau en ligne. sim : simulation locale ; seats : uid de chaque place. */
export class Session {
  constructor(c, seats, ep, sim, host, cb) {
    Object.assign(this, { c, seats, ep, sim, host, cb }); this.me = seats.indexOf(F.uid); this.S0 = sim.save(); this.B0 = sim.back.slice(); this.off = []; this.lt = 0; this.seq = 1; this.hist = [{ s: 0, t: 0, b: 0 }]; this.sent = -1; this.sentAt = 0;
    this.inp = seats.map(() => 0); this.queue = seats.map(() => []); this.ack = seats.map(() => 0); this.ackT = seats.map(() => 0); this.heard = seats.map(() => performance.now()); this.lastSnap = performance.now(); this.cp = -2; this.pend = null; this.fixes = 0;
    this.off.push(watch(c, (v) => this.onSnap(v), '/live/s'), watch(c, (v) => { this.full = v; if (!this.host) this.gears(); }, '/live/f'));
    seats.forEach((u, i) => { if (u !== F.uid) this.off.push(watch(c, (v) => this.onInput(i, v), '/live/i/' + u)); });
  }
  stop() { for (const f of this.off) try { f && f(); } catch { /* déjà fermé */ } this.off = []; }
  /** Mécanismes au dernier checkpoint, tels qu'enregistrés dans la room. */
  gears() { const f = typeof this.full === 'string' ? this.full.split('|') : []; if (+f[0] !== this.ep || +f[1] !== this.sim.S[1]) return; const b = unpack(f[2], this.B0); if (b.every(Number.isFinite)) this.sim.back = b; }
  /** Retour après un rechargement, hôte compris : on repart de l'état enregistré dans la room, jamais d'un niveau neuf. */
  restore(live) { const p = typeof live?.s === 'string' ? live.s.split('|') : []; if (p.length < 4 || +p[0] !== this.ep) return false; const S = unpack(p[3], this.S0); if (!S.every(Number.isFinite)) return false; this.sim.load(S); this.full = live.f; this.gears(); return true; }
  onInput(i, v) { if (typeof v !== 'string') return; const [e, s, b] = v.split(':').map(Number); if (e !== this.ep) return; this.heard[i] = performance.now(); if (this.host) { const q = this.queue[i]; if (s < (q.at(-1)?.s ?? this.ack[i])) q.length = 0; if (q.length < 6) q.push({ s, b }); else q[5] = { s, b }; } }
  sendInput(b, force) { const n = performance.now(); if (!force && b === this.sent && n - this.sentAt < 500) return; this.sent = b; this.sentAt = n; const s = this.seq++; this.hist.push({ s, t: this.lt, b }); if (this.hist.length > 90) this.hist.splice(0, 30); put(this.c, { [`live/i/${F.uid}`]: `${this.ep}:${s}:${b}` }); }
  bitsAt(t) { let b = 0; for (const h of this.hist) { if (h.t > t) break; b = h.b; } return b; }

  /** Un pas local. bits : touches de ce joueur. */
  tick(bits) {
    this.lt++; const s = this.sim;
    if (this.host) {
      this.inp[this.me] = bits; this.seats.forEach((u, i) => { if (i === this.me) return; const q = this.queue[i]; if (q.length && (this.lt - this.ackT[i] >= 2 || !this.ackT[i])) { const x = q.shift(); this.inp[i] = x.b; this.ack[i] = x.s; this.ackT[i] = this.lt; } });
      s.step(this.inp); if (this.lt % 30 === 0) { this.presence(); this.sendInput(bits, true); } if (this.lt % SEND === 0) this.sendSnap();
    } else { if (this.pend) { const v = this.pend; this.pend = null; this.correct(v); } this.sendInput(bits); this.inp[this.me] = bits; for (let i = 0; i < this.seats.length; i++) if (i !== this.me) this.inp[i] = s.p(i, 10); s.step(this.inp); }
  }
  presence() { const n = performance.now(); this.seats.forEach((u, i) => { if (i === this.me) return; const ok = n - this.heard[i] < STALL, was = !!this.sim.p(i, 12); if (ok !== was) { this.sim.setOn(i, ok); this.inp[i] = 0; this.cb.presence?.(i, ok); } }); }
  sendSnap() {
    const s = this.sim, body = pack(s.S, this.S0).replace(/^0:[^,;]*/, '0:0'); const still = body === this.lastBody; if (still && this.lt % 30) return; this.lastBody = body;
    const u = { 'live/s': `${this.ep}|${this.lt}|${this.ack.map((a, i) => (i === this.me ? '' : a + '.' + (this.lt - this.ackT[i]))).join(',')}|${pack(s.S, this.S0)}` }; if (s.S[1] !== this.cp) { this.cp = s.S[1]; u['live/f'] = `${this.ep}|${this.cp}|${pack(s.back, this.B0)}`; } put(this.c, u);
  }
  onSnap(v) { if (this.host || typeof v !== 'string') return; const p = v.split('|'); if (+p[0] !== this.ep) return; this.lastSnap = performance.now(); this.pend = p; }
  /** Recalage : état de l'hôte, puis rejeu des pas écoulés depuis avec nos propres touches. */
  correct(p) {
    const s = this.sim, S = unpack(p[3], this.S0), [ack, age] = (p[2].split(',')[this.me] || '0.0').split('.').map(Number), T0 = S[0], was = s.S[0];
    const h = this.hist.find((q) => q.s === ack); let k = h ? this.lt - h.t - age : 6; if (Math.abs(T0 + k - was) <= 2) k = was - T0; k = Math.max(0, Math.min(40, k)); const base = this.lt - k;
    const before = this.cb.before?.(); s.load(S); this.gears();
    s.quiet = true; const inp = this.seats.map((u, i) => s.p(i, 10)); for (let j = 1; j <= k; j++) { if (s.S[3] > 0 || s.S[4]) break; inp[this.me] = this.bitsAt(base + j); s.step(inp); } s.quiet = false; this.fixes++; this.cb.after?.(before);
  }
  /** Reprise de l'autorité quand l'hôte a disparu : la simulation locale devient la référence. */
  promote() { this.host = true; this.lt = Math.max(this.lt, 1); this.queue = this.seats.map(() => []); this.ackT = this.seats.map(() => this.lt); this.heard = this.seats.map(() => performance.now()); this.cp = -2; this.lastBody = ''; }
  demote() { this.host = false; this.lastSnap = performance.now(); this.hist = [{ s: this.seq, t: this.lt, b: 0 }]; }
  hostSilent() { return !this.host && performance.now() - this.lastSnap > STALL; }
  /** Première place encore active, hors hôte disparu : c'est elle qui reprend la main. */
  heir(oldHost) { const n = performance.now(); return this.seats.findIndex((u, i) => u !== oldHost && (i === this.me || n - this.heard[i] < STALL / 2)); }
}
