// Partie : joueurs, raquettes, service, contacts et arbitrage. Aucun DOM : sert au jeu, à l'IA et aux tests.
// Repère propre à chaque joueur : X = sa droite, D = distance au filet (positif de son côté), Y = hauteur.
import * as P from './physics.js';
import { Rules } from './rules.js';
const { clamp, H } = P; export const DT = 1 / 120, SUB = 4;
export const AREA = { x: 1.7, d0: 1.5, d1: 3.5 }, REACH = { x: .82, y0: .5, y1: 1.75, arm: .4 }, SWING = .24;
export const toW = (s, X, Y, D) => (s ? [-X, Y, -D] : [X, Y, D]), toX = (s, w) => (s ? -w : w);
const SPEED = 3.2, ACC = 17;
/** Vitesse de la raquette au contact, dans le repère du joueur : [droite, haut, avant]. g = geste mesuré (m/s), y = hauteur de la balle. */
export function stroke(kind, g, y, back = 0) {
  const gx = clamp(g[0], -8, 8), gy = clamp(g[1], -8, 8), n = Math.min(8, Math.hypot(gx, gy));
  if (kind === 'slice') return [gx * .6, (-1.2 + Math.min(0, gy) * .35) * (1 - back * .75), 2.4 + n * .1 + back * .7];   // sur balle coupée : on pousse sous la balle
  if (kind === 'drive') { const hi = clamp((y - 1.12) * 2.2, 0, 1); return [gx * .42, clamp(1.1 + gy * .72 - hi * 1.6, -1.4, 6), 2.5 + n * .2 + hi * (1.4 + n * .55)]; }
  return [gx * .15, .25, 1.55];
}
/** Quantité d'effet coupé (0 à 1) dans la balle reçue par le joueur s. */
export const backspin = (s, w) => clamp((s ? w[0] : -w[0]) / 180, 0, 1);
/** Zone visée sur la table adverse, déduite du geste. */
export function target(kind, g, serve) { const n = Math.min(1, Math.hypot(g[0], g[1]) / 5), x = clamp(g[0] * .17, -.64, .64); return kind === 'slice' ? [x, serve ? .42 + n * .6 : .72 + n * .35] : kind === 'drive' ? [x, serve ? .85 + n * .35 : .9 + n * .28] : [x, .85]; }

export class Play {
  /** opts : { win, first, assist: [a0, a1] (0 à 1), radius: [r0, r1] } */
  constructor(o = {}) { this.o = o; this.rules = o.rules || new Rules(o.win || 2, o.first || 0); this.assist = o.assist || [1, 1]; this.radius = o.radius || [.15, .1]; this.t = 0; this.ev = []; this.pl = [0, 1].map((s) => ({ s, x: 0, d: 2.05, vx: 0, vd: 0, rx: .2, ry: 1, rd: 1.65, rvx: 0, rvy: 0, sw: null, g: [0, 0], lag: 0 })); this.stats = [0, 1].map(() => ({ aces: 0, winners: 0, faults: 0, max: 0, hits: 0 })); this.long = 0; this.ready(); }
  emit(k, i) { this.ev.push([k, i || {}]); }
  /** Mise en place d'un point : balle dans la main du serveur. */
  ready() { this.phase = 'hold'; this.hold = 0; this.frozen = false; this.pl.forEach((p) => { p.gap = undefined; p.miss = false; }); this.b = P.ball(); this.wait = 0; this.tossed = 0; this.carry(); }
  carry() { const p = this.pl[this.rules.server], w = toW(p.s, p.rx, clamp(p.ry, .86, 1.15) - .02, p.rd - .16); this.b.p = w; this.b.v = [0, 0, 0]; this.b.w = [0, 0, 0]; }
  /** in = [entrée joueur 0, entrée joueur 1] : { mx, md, tx, ty, g, hit: null | 'drive' | 'slice', toss } */
  step(inp) {
    this.t += DT; for (const p of this.pl) this.move(p, inp[p.s] || {}); const R = this.rules, sv = R.server;
    if (this.phase === 'hold') { this.carry(); this.hold += DT; const i = inp[sv] || {}; if (i.toss && this.hold > .35 && !this.pl[sv].net) { this.phase = 'toss'; this.tossed = 0; this.b.v = [0, 2.55, 0]; this.emit('toss', { s: sv }); } }
    else if (this.phase === 'toss') { this.tossed += DT; this.fly(); if (this.phase === 'toss' && this.b.p[1] < .72 && this.b.v[1] < 0 && !this.pl[sv].net && !this.frozen) { const p = this.pl[sv]; if (p.miss) { p.miss = false; this.rules.floor(); this.finish(); } else { this.ready(); this.hold = .1; } } }
    else if (this.phase === 'live') { this.live += DT; this.fly(); if (this.phase === 'live' && this.live > 7 && !this.frozen) { R.floor(); this.finish(); } }
    else if (this.phase === 'dead') { this.fly(); this.wait -= DT; if (this.wait <= 0) this.next(); }
  }
  next() { const r = this.rules, o = r.score(this.res); this.emit(o.match >= 0 ? 'match' : o.set >= 0 ? 'set' : o.let ? 'let' : 'score', { ...o, winner: this.res.winner, why: this.res.why }); if (o.match < 0) this.ready(); else this.phase = 'over'; }
  finish() {
    if (this.phase === 'dead' || !this.rules.res) return;
    if (this.remote) {                                                                     // en ligne : seul celui qui devait renvoyer la balle décide
      const R = this.rules, r = R.res, mine = R.prev === 'serve' && r.why !== 'obstruction' ? R.server === 0 : R.last !== 0; if (!mine) { R.undo(); this.frozen = true; return; } this.frozen = true; this.remote.sendEnd(r); return;
    }
    this.settle();
  }
  /** Fin d'échange validée. */
  settle(res) {
    if (res) this.rules.res = res; if (this.phase === 'dead' || this.phase === 'over' || !this.rules.res) return; this.frozen = false; const r = this.res = this.rules.res, w = r.winner; this.phase = 'dead'; this.wait = r.why === 'let' ? 1.1 : 1.7; this.long = Math.max(this.long, this.rules.shots);
    if (w >= 0) { if (r.why === 'serve' || r.why === 'missed') this.stats[1 - w].faults++; else if (r.why === 'winner' || r.why === 'twice') { this.stats[w].winners++; if (this.rules.shots === 1) this.stats[w].aces++; } else this.stats[1 - w].faults++; } this.emit('point', { ...r, shots: this.rules.shots });
  }
  move(p, i) {
    if (p.net) return;                                                                     // joueur distant : position reçue du réseau
    let mx = i.mx || 0, md = i.md || 0; const n = Math.hypot(mx, md); if (n > 1) { mx /= n; md /= n; } const k = p.speed || 1, a = ACC * DT;
    p.vx += clamp(mx * SPEED * k - p.vx, -a, a); p.vd += clamp(md * SPEED * k - p.vd, -a, a); p.x += p.vx * DT; p.d += p.vd * DT; if (Math.abs(p.x) > AREA.x) { p.x = clamp(p.x, -AREA.x, AREA.x); p.vx = 0; } if (p.d < AREA.d0 || p.d > AREA.d1) { p.d = clamp(p.d, AREA.d0, AREA.d1); p.vd = 0; }
    const tx = clamp(i.tx ?? p.x + .22, p.x - REACH.x, p.x + REACH.x), ty = clamp(i.ty ?? 1, REACH.y0, REACH.y1), mr = (p.hand || 14) * DT, dx = tx - p.rx, dy = ty - p.ry, q = Math.hypot(dx, dy), f = q > mr ? mr / q : 1; p.rx += dx * f; p.ry += dy * f; p.g = i.g || [0, 0];
    if (i.hit && (!p.sw || p.sw.t > SWING * .6)) { p.sw = { t: 0, kind: i.hit, plan: i.plan || null }; if (this.phase === 'toss' && p.s === this.rules.server) p.miss = true; this.emit('swing', { s: p.s, kind: i.hit }); }
    let o = 0; if (p.sw) { p.sw.t += DT; const u = p.sw.t / SWING; if (u >= 1.6) p.sw = null; else o = u < 1 ? Math.sin(u * Math.PI * .5) * .44 : .44 * (1 - (u - 1) / .6); } p.rd = p.d - REACH.arm - o;
  }
  fly() {
    const R = this.rules, b = this.b;
    for (let k = 0; k < SUB; k++) {
      if (!this.frozen && (this.phase === 'toss' || this.phase === 'live')) for (const p of this.pl) if (!p.net && (this.phase === 'toss' ? p.s === R.server : p.s !== R.last) && this.touch(p)) break;
      P.step(b, (e, i) => this.bounce(e, i)); 
    }
  }
  bounce(e, i) {
    this.emit(e, i); if (this.frozen || (this.phase !== 'live' && this.phase !== 'toss')) return; const R = this.rules; let r = null;
    if (e === 'table') r = R.table(i.side); else if (e === 'net') r = R.cord(); else r = R.floor(); if (r) this.finish();
  }
  /** Contact continu : la balle traverse le plan de la raquette dans le rayon utile. */
  touch(p) {
    const b = this.b, s = p.s, sg = s ? -1 : 1, D = b.p[2] * sg, X = toX(s, b.p[0]), gap = D + P.R - p.rd, was = p.gap; p.gap = gap; if (was === undefined || was > 0 || gap < 0 || gap > .5) return false;
    const dx = X - p.rx, dy = b.p[1] - p.ry, q = Math.hypot(dx, dy), rad = this.radius[s]; if (q > rad) return false; const act = p.sw && p.sw.t < SWING * 1.05; if (this.phase === 'toss' && !act) return false;
    this.impact(p, act ? p.sw.kind : 'block', dx / rad, dy / rad, q / rad); return true;
  }
  impact(p, kind, ox, oy, off) {
    const b = this.b, s = p.s, serve = this.phase === 'toss', plan = p.sw?.plan, g = p.g, u = plan?.u || stroke(kind, g, b.p[1], serve ? 0 : backspin(s, b.w)), T = plan?.target || target(kind, g, serve), U = s ? [-u[0], u[1], u[2]] : [u[0], u[1], -u[2]], tg = s ? [-T[0], T[1]] : [T[0], -T[1]], o = clamp(off - .35, 0, 1) * .8, clean = (1 - clamp(off * 1.15 - .2, 0, 1)) * (p.sw && !serve ? 1 - clamp(Math.abs(p.sw.t / SWING - .55) * 2.2 - .35, 0, 1) : 1), a = this.assist[s] + (1 - this.assist[s]) * clean;   // un contact propre et bien minuté oriente parfaitement la raquette
    let dead = false; if (!serve && !this.rules.bounced) { const h = P.fly(b, 1.5, 1).hits[0]; dead = !h || h.k !== 'table' || h.side !== s; }
    const r = P.aim(b, s, U, tg, { serve, off: o, power: a > .5 ? [1, .8, 1.25, 1.5] : [1] }), base = kind === 'slice' ? .34 : .06; let pit = r ? base + (r.pit - base) * (serve ? Math.max(a, .95) : a) : base, yaw = r ? r.yaw * (.35 + .65 * a) : 0; const loose = serve ? .2 : 1.12 - a;
    pit += oy * .1 * loose + (plan?.dp || 0); yaw += (s ? -1 : 1) * ox * .12 * loose + (plan?.dy || 0); if (serve && !plan) { pit += (Math.random() - .5) * .024; yaw += (Math.random() - .5) * .03; } const gain = r ? r.gain : 1, V = gain === 1 ? U : U.map((v) => v * gain), sp = Math.hypot(b.v[0], b.v[1], b.v[2]);
    P.strike(b, P.normal(s, yaw, pit), V, o); if (p.sw) p.sw.done = true; this.onHit && this.onHit({ s, kind, dead }, b); const res = this.rules.hit(s, dead), v = P.len(b.v), st = this.stats[s]; st.hits++; st.max = Math.max(st.max, v); if (this.phase === 'toss') { this.phase = 'live'; } this.live = 0; p.miss = false; for (const q of this.pl) q.gap = undefined;
    this.emit('hit', { s, kind, v, in: sp, off, e: r ? r.err : 9, n: this.rules.shots, serve, spin: b.w.slice(), p: b.p.slice(), vel: b.v.slice(), res: !!res }); if (res) this.finish();
  }
  /** Coup reçu du réseau : état exact de la balle juste après le contact, avancé de dt secondes. */
  remoteHit(s, st, dt, info) { if (this.phase === 'dead' || this.phase === 'over') return; const b = this.b; this.frozen = false; b.p = st.p.slice(); b.v = st.v.slice(); b.w = st.w.slice(); const serve = this.phase !== 'live', res = this.rules.hit(s, !!info.dead); this.stats[s].hits++; this.stats[s].max = Math.max(this.stats[s].max, P.len(b.v)); this.phase = 'live'; this.live = 0; for (const q of this.pl) q.gap = undefined; this.emit('hit', { s, kind: info.kind || 'drive', v: P.len(b.v), in: 0, off: 0, n: this.rules.shots, serve, spin: b.w.slice(), p: b.p.slice(), vel: b.v.slice(), remote: true, res: !!res }); if (res) this.finish(); for (let t = 0; t < dt && this.phase === 'live'; t += H) P.step(b, (e, i) => this.bounce(e, i)); }
  /** Lancer de service reçu du réseau. */
  remoteToss(s, dt) { if (this.phase !== 'hold' || this.rules.server !== s) return; this.carry(); this.phase = 'toss'; this.tossed = 0; this.b.v = [0, 2.55, 0]; this.emit('toss', { s }); for (let t = 0; t < dt; t += H) P.step(this.b); }
}
