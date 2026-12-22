// IA : lit la trajectoire (avec retard et erreur de lecture), se déplace à vitesse limitée, choisit un coup selon son style, l'exécute avec imprécision.
import * as P from './physics.js';
import { toX, AREA, REACH, backspin } from './play.js';
const { clamp } = P, mix = (a, b, t) => a + (b - a) * t, rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a)), gs = () => (Math.random() + Math.random() + Math.random() + Math.random() - 2) * 1.2;
//            niveau  réaction vitesse main  lecture effet  angle  puissance tactique lift
const TAB = [[0, .34, .62, 5, .17, .17, .1, .5, .05, .15], [10, .3, .7, 6, .13, .14, .082, .58, .12, .22], [30, .24, .82, 7.5, .085, .095, .058, .7, .3, .4], [50, .19, .93, 9, .055, .06, .041, .82, .5, .6], [75, .14, 1.05, 11, .032, .034, .027, .95, .75, .8], [95, .1, 1.17, 13, .018, .018, .0175, 1.07, .92, 1], [100, .09, 1.2, 13.5, .014, .014, .015, 1.1, 1, 1]];
export function params(l) { let i = 0; while (i < TAB.length - 2 && TAB[i + 1][0] < l) i++; const a = TAB[i], b = TAB[i + 1], t = clamp((l - a[0]) / (b[0] - a[0]), 0, 1), q = a.map((v, k) => mix(v, b[k], t)); return { react: q[1], speed: q[2], hand: q[3], read: q[4], spin: q[5], err: q[6], power: q[7], tactic: q[8], top: q[9] }; }
// style : fréquence des coups, distance à la table, puissance, régularité
export const STYLES = {
  all: { name: 'Complet', drive: 1, top: 1, slice: .7, block: .6, smash: 1, d: 2.05, pow: 1, err: 1 },
  attack: { name: 'Attaquant', drive: 1.2, top: 2.2, slice: .25, block: .3, smash: 1.5, d: 2.2, pow: 1.12, err: 1.1 },
  defend: { name: 'Défenseur', drive: .5, top: .4, slice: 2.8, block: .5, smash: .5, d: 2.75, pow: .85, err: .82 },
  block: { name: 'Bloqueur', drive: .9, top: .3, slice: .5, block: 2.4, smash: .8, d: 1.8, pow: .92, err: .86 },
  counter: { name: 'Contreur', drive: 2.4, top: .8, slice: .3, block: 1, smash: 1.2, d: 2, pow: 1.05, err: .98 },
  spin: { name: 'Serveur à effets', drive: .8, top: 1.6, slice: 1.2, block: .4, smash: .9, d: 2.1, pow: .96, err: 1, side: 1.8 },
};

export class AI {
  constructor(s, level = 50, style = 'all') { this.s = s; this.p = params(level); this.st = STYLES[style] || STYLES.all; this.plan = null; this.t = 0; this.readAt = 0; this.serveAt = 0; this.home = [0, this.st.d]; this.out = { mx: 0, md: 0, tx: .2, ty: 1, g: [0, 0], hit: null, toss: false, plan: null }; }
  attach(pl) { pl.speed = this.p.speed; pl.hand = this.p.hand; }
  /** À appeler à chaque événement de la partie. */
  event(k, i) { if (k === 'hit' && i.s !== this.s) { this.plan = null; this.readAt = this.t + this.p.react * rnd(.85, 1.2); this.reads = 0; } else if (k === 'hit') this.plan = null; else if (k === 'point' || k === 'let') this.plan = null; }
  update(G, dt) {
    this.t += dt; const o = this.out, me = G.pl[this.s], foe = G.pl[1 - this.s]; o.hit = null; o.toss = false; o.plan = null; o.g = [0, 0];
    if ((G.phase === 'hold' || G.phase === 'toss') && G.rules.server === this.s) return this.serve(G, me, foe, o); this.serveAt = 0;
    if (G.phase === 'live' && G.rules.last !== this.s) { if (this.t >= this.readAt) { this.look(G, me); this.readAt = this.t + (this.reads < 3 ? .1 : .16); } } else this.plan = null;
    const q = this.plan; let gx = this.home[0], gd = this.home[1];
    if (q) { const side = q.X - me.x > -.12 ? 1 : -1; q.side ??= side; gx = q.X - q.side * .34; gd = q.D + REACH.arm + (q.shot?.kind === 'block' ? 0 : .2); } else if (G.phase === 'hold') { gx = 0; gd = Math.max(1.9, this.st.d - .1); }
    const ex = gx - me.x, ed = clamp(gd, AREA.d0, AREA.d1) - me.d, k = 7; o.mx = Math.abs(ex) < .03 ? 0 : clamp(ex * k, -1, 1); o.md = Math.abs(ed) < .03 ? 0 : clamp(ed * k, -1, 1);
    if (!q) { o.tx = me.x + .2; o.ty = 1; return o; }
    const left = q.at - G.t; o.tx = q.X; o.ty = q.Y; if (left > .45) o.ty = q.Y - .08; else if (left < .14) { o.tx = toX(this.s, G.b.p[0] + G.b.v[0] * .025) + q.nx; o.ty = G.b.p[1] + G.b.v[1] * .025 + q.ny; }
    if (!q.shot && left < .18) q.shot = this.choose(G, q, foe);
    if (q.shot && !q.swung && q.shot.kind !== 'block' && left < clamp((me.d - REACH.arm - q.D) / 2.9, .03, .15)) { q.swung = true; o.hit = q.shot.kind; o.plan = q.shot; }
    return o;
  }
  /** Lecture de la trajectoire : l'erreur diminue à mesure que la balle approche. */
  look(G, me) {
    const tr = P.trace(G.b, 1.5, 1 / 60), s = this.s, bnc = G.rules.bounced ? 1 : 0; let best = null, seen = G.rules.bounced; this.reads++;
    for (const q of tr) {
      if (q.side === s && q.bounces === 1) seen = true; if (!seen) continue; if (q.side === s && q.bounces > (bnc ? 0 : 1)) break; const D = q.p[2] * (s ? -1 : 1), X = toX(s, q.p[0]), Y = q.p[1]; if (D < .74 || D > 3.2 || Y < .55 || Y > 1.65) continue;
      const need = Math.max(0, Math.abs(X - me.x) - .5) / (3 * this.p.speed) + Math.max(0, Math.abs(D + .6 - me.d) - .3) / (3 * this.p.speed), late = Math.max(0, need - q.t), c = late * 14 + Math.abs(Y - 1.02) * 1.3 + Math.abs(D + .6 - this.st.d) * .75 + (q.v[1] > 0 ? 0 : .08) + (D < 1.25 ? (1.25 - D) * 1.2 : 0); if (!best || c < best.c) best = { c, X, Y, D, t: q.t, w: q.w, v: q.v };
    }
    if (!best) { if (!tr.some((q) => q.side === s)) this.plan = null; return; }
    const n = this.p.read * clamp(best.t / .5, .12, 1.3), o = this.plan; this.plan = { X: best.X + gs() * n, Y: best.Y + gs() * n * .6, nx: gs() * this.p.read * .32, ny: gs() * this.p.read * .32, D: best.D, at: G.t + best.t, w: best.w, v: best.v, side: o?.side, shot: o?.shot, swung: o?.swung };
  }
  choose(G, q, foe) {
    const p = this.p, st = this.st, s = this.s, wx = q.w[0] * (s ? -1 : 1), sp = P.len(q.v), high = q.Y > 1.16, back = wx < -60 ? 1 : 0;    // wx < 0 : balle coupée reçue
    const w = { slice: st.slice * (back ? 1.4 : .7) * (sp > 8 ? .6 : 1), block: st.block * (sp > 7 ? 1.6 : .35), top: st.top * p.top * (q.Y < 1.1 ? 1.2 : .5), drive: st.drive * (back ? .6 : 1.1), smash: high ? st.smash * 3 * p.top + .2 : 0 };
    let t = rnd(Object.values(w).reduce((a, b) => a + b, 0)), kind = 'drive'; for (const k in w) { t -= w[k]; if (t <= 0) { kind = k; break; } }
    const pw = p.power * st.pow * rnd(.9, 1.1), side = (st.side || 1) * rnd(-1, 1); let u;
    if (kind === 'slice') { const bk = backspin(s, q.w); u = [side * .8, (-.9 - rnd(.9) * p.top) * (1 - bk * .7), 2.5 + rnd(.4) + bk * .7]; } else if (kind === 'top') u = [side * .7, 2 + 3 * p.top * rnd(.7, 1), 2.3 + 1.1 * pw]; else if (kind === 'smash') u = [side * .3, -.4, 2.8 + 3.6 * pw]; else if (kind === 'block') u = [0, .2, clamp(1.9 - sp * .11, .5, 1.6)]; else u = [side * .6, 1 + p.top * .5, 1.9 + 1.25 * pw];
    // placement : loin de l'adversaire quand le niveau le permet
    const fx = toX(s, toX(1 - s, foe.x)), far = fx > 0 ? -1 : 1, X = Math.random() < p.tactic ? far * rnd(.3, .62) : rnd(-.45, .45), Z = kind === 'slice' ? (Math.random() < p.tactic * .35 ? .5 : rnd(.8, 1.1)) : rnd(.78, 1.12);
    const hard = 1 + Math.max(0, sp - 6) * .07 + Math.abs(wx) / 420, miss = P.len(q.w) / 260 * p.spin; const e = p.err * st.err;
    return { kind: kind === 'top' || kind === 'smash' ? 'drive' : kind, u, target: [X, Z], dp: gs() * e * hard + gs() * miss, dy: gs() * e * 1.1 * hard };
  }
  serve(G, me, foe, o) {
    const S = this.sv; if (!this.serveAt) { this.serveAt = this.t + rnd(.9, 1.6); const lv = this.p, short = Math.random() < .25 + lv.tactic * .3, sl = Math.random() < (this.st === STYLES.spin ? .6 : .4), sd = (this.st.side || 1) * rnd(-1.6, 1.6) * lv.top; this.sv = { x: rnd(-.45, .35), y: rnd(.98, 1.06), kind: sl ? 'slice' : 'drive', u: sl ? [sd, -1.1 - lv.top, 1.9 + lv.power * .5] : [sd, .8 + 1.8 * lv.top, 1.9 + 1.7 * lv.power], target: [rnd(-.5, .5), short ? rnd(.4, .6) : rnd(.85, 1.15)], dp: gs() * lv.err * .3, dy: gs() * lv.err * .5 }; return o; }
    o.tx = S.x + .22; o.ty = S.y; const ex = S.x - me.x, ed = 1.95 - me.d; o.mx = Math.abs(ex) < .03 ? 0 : clamp(ex * 6, -1, 1); o.md = Math.abs(ed) < .03 ? 0 : clamp(ed * 6, -1, 1);
    if (G.phase === 'hold') { if (this.t > this.serveAt && Math.abs(ex) < .1) o.toss = true; } else if (!me.sw && G.b.v[1] < 0 && G.b.p[1] < me.ry + .07 + Math.abs(G.b.v[1]) * .02) { o.hit = S.kind; o.plan = S; } return o;
  }
}
