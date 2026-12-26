// Intelligence des joueurs contrôlés par l'hôte. Une IA ne sait que ce qu'elle voit, entend ou se rappelle : jamais la position réelle d'un adversaire.
import { Nav, SEE, SOLID, R, H } from './phys.js';
import { RANGE, HOLD, ang, turnTo } from './sim.js';
import { MODELS } from './models.js';
const hyp = Math.hypot;
/** see : portée de vue ; half : demi-champ ; gain : vitesse de repérage ; react : temps de réaction ; skip : part des cachettes négligées ; err : imprécision du tir ; mem : secondes de mémoire ; hear : ouïe. */
export const LEVEL = [
  { see: 12, half: .85, gain: .5, react: 1.0, skip: .55, err: .16, mem: 3, hear: .5, sly: 0, sus: .03 },
  { see: 18, half: 1.05, gain: 1, react: .55, skip: .28, err: .08, mem: 6, hear: .8, sly: .5, sus: .07 },
  { see: 25, half: 1.2, gain: 1.6, react: .3, skip: .08, err: .035, mem: 10, hear: 1, sly: 1, sus: .13 }];

export class Bots {
  constructor(sim, rnd = Math.random) { this.s = sim; this.r = rnd; this.L = new Map(); this.jam = new Map(); this.w = sim.w; if (!this.w.nav) { this.w.nav = new Nav(this.w.ph, this.w.spawns.concat(this.w.seekers)); for (const o of this.w.objs) this.w.bar(o); } this.nav = this.w.nav; this.nodes = Array.from({ length: 90 }, () => Math.floor(rnd() * this.nav.n)).filter((n) => !this.nav.low[n]); }
  add(a, diff) { const b = { a, D: LEVEL[diff] || LEVEL[1], diff, seen: new Map(), met: new Map(), been: new Map(), path: null, i: 0, t: 0, look: this.r(), stuck: 0, px: a.b.x, pz: a.b.z, pt: 0, mode: '', wait: 0, inp: { x: 0, z: 0, pace: 1, post: 0 }, doors: 0, near: 0, go: 0 }; this.L.set(a.u, b); return b; }
  drop(u) { this.L.delete(u); }
  reset() { for (const b of this.L.values()) Object.assign(b, { seen: new Map(), met: new Map(), been: new Map(), path: null, goal: null, mode: '', wait: 0, stuck: 0, heard: null, hold: 0, go: 0, pass: null, plan: null, calm: 0, shot: null, out: null }); }
  /** Avance toutes les IA de dt secondes. */
  update(dt) {
    const s = this.s, m = s.m; if (!m) return; const now = this.now = s.now(); this.budget = 2; for (const [k, t] of this.jam) if (now > t) { this.jam.delete(k); this.nav.block(k, 0, 0, 0); } for (const b of this.L.values()) {
      const a = b.a; if (!s.live(a.u) || a.stay || m.ph !== 'hide' && m.ph !== 'seek') { a.v = 0; continue; } const role = s.role(a.u); if (role !== b.role) { b.role = role; b.path = null; b.goal = null; b.mode = ''; b.seen.clear(); b.met.clear(); b.wait = m.ph === 'seek' && s.st(a.u) ? 2.4 : this.r() * .8; }
      if (role === 's' && m.ph !== 'seek') { a.v = 0; continue; } b.look -= dt; if (b.look <= 0) { this.watch(b, .2 - b.look); b.look = .2; } b.inp.x = b.inp.z = 0; b.inp.jump = false; b.inp.face = null; b.inp.post = a.prop >= 0 || a.spot >= 0 ? null : 0;
      if (b.wait > 0) { b.wait -= dt; if (b.scan) { a.b.yaw = turnTo(a.b.yaw, b.scan0 + Math.sin((b.scanT += dt) * 2.1) * 1.5, dt * 5); } } else { b.scan = 0; role === 's' ? this.seeker(b, dt) : this.hider(b, dt); }
      if (a.spot < 0) s.drive(a, b.inp, dt); if (m.mode === 'dark' || this.w.def.torch) a.torch = role === 's' || a.v > 1 && (b.diff === 0 || m.ph === 'hide'); a.pitch += (0 - a.pitch) * Math.min(1, dt * 3);
    }
  }

  // ── Perception ──
  /** Vrai si le faisceau d'une lampe torche tombe sur ce joueur. */
  lit(t) { for (const o of this.s.A.values()) { if (o === t || !o.torch || o.spot >= 0 || !this.s.live(o.u)) continue; const x = t.b.x - o.b.x, z = t.b.z - o.b.z; if (hyp(x, z) < 13 && Math.abs(t.b.y - o.b.y) < 3 && Math.abs(ang(Math.atan2(x, z) - o.b.yaw)) < .55) return true; } return false; }
  watch(b, dt) {
    const s = this.s, m = s.m, a = b.a, E = s.eye(a), foe = b.role === 's' ? 'h' : 's', dark = m.mode === 'dark' || this.w.dark; b.vis = null; let bd = 1e9;
    for (const t of s.A.values()) {
      if (t === a) continue; const pal = m.mode === 'reverse' && b.role === 's' && s.grouped(t.u); if (!pal && !(s.live(t.u) && s.role(t.u) === foe)) continue; const V = s.vol(t), dx = V[0] - E[0], dz = V[2] - E[2], d = hyp(dx, V[1] + V[4] * .5 - E[1], dz); let g = b.met.get(t.u) || 0;
      if (foe === 'h' && this.r() < dt * 2.5 * b.D.hear && !b.vis) { const n = t.spot >= 0 || t.prop >= 0 ? 0 : t.v > 4 ? 11 : t.v > 2.4 && t.b.post === 0 ? 6.5 : 0, loud = this.now - (t.noise || 0) < 700 ? 9 : 0, rr = Math.max(n, loud); if (d < rr) { const e = 1 + d * .22; b.heard = { x: V[0] + (this.r() - .5) * e, y: t.b.y, z: V[2] + (this.r() - .5) * e, t: this.now }; } }
      const cone = Math.abs(ang(Math.atan2(dx, dz) - a.b.yaw)); let k = 0;
      if (d < b.D.see && (cone < b.D.half || d < 1.4) && !(t.spot >= 0 && this.w.spots[t.spot].shut)) {
        const top = V[1] + V[4], f = (y) => { const l = hyp(dx, y - E[1], dz); return l < .3 || this.w.ph.ray(E[0], E[1], E[2], dx / l, (y - E[1]) / l, dz / l, l, SEE).t > l - (t.spot >= 0 ? .75 : .3); };
        if (f(V[1] + V[4] * .55) || f(top - .12)) { k = b.D.gain * (.25 + 2.4 * (1 - d / b.D.see) ** 1.5); if (t.b.post === 1) k *= .6; if (t.b.post === 2) k *= .35; k *= t.v > 3 ? 1.6 : t.v > .3 ? 1.1 : .65; if (t.spot >= 0) k *= d < 4.5 ? .3 : .04; if (t.prop >= 0) k = t.v > .3 ? k * .9 : d < 6.5 ? b.D.sus : 0; if (dark && !(t.torch && !(t.prop >= 0))) { k *= this.lit(t) ? .9 : d < 1.2 ? .4 : 0; } }
      }
      if (k > 0) g = Math.min(1.6, g + k * dt); else g = Math.max(0, g - dt * .35); b.met.set(t.u, g); if (k > 0 && g >= .75) { b.seen.set(t.u, { x: t.b.x, y: t.b.y, z: t.b.z, t: this.now, spot: t.spot, prop: t.prop, vx: t.vx || 0, vz: t.vz || 0, d }); if (d < bd) { bd = d; b.vis = t; } }
    }
    if (b.vis && b.visU !== b.vis.u) { b.visU = b.vis.u; b.first = this.now; } if (!b.vis) b.visU = null;
  }
  /** Souvenir le plus récent d'un adversaire encore en jeu. */
  recall(b, max = b.D.mem) { let r = null; for (const [u, p] of b.seen) { if (this.now - p.t > max * 1000 || !this.s.live(u) && !this.s.grouped(u)) { b.seen.delete(u); continue; } if (!r || p.t > r.t) r = p; } return r; }
  danger(b, x, z) { let d = 1e9; for (const [, p] of b.seen) if (this.now - p.t < 14000) d = Math.min(d, hyp(p.x - x, p.z - z)); return d; }

  // ── Déplacement ──
  /** Prépare un chemin vers un point ; faux si le calcul est reporté ou impossible. */
  goto(b, x, y, z, fear = false) {
    if (this.budget <= 0) return false; this.budget--; const N = this.nav, p = a0(b), s = N.node(p.x, p.y, p.z), e = N.node(x, y, z, 6); let F = null; if (fear && b.seen.size) { const P = [...b.seen.values()].filter((q) => this.now - q.t < 14000); if (P.length) F = (n) => { let c = 0; for (const q of P) { const d = hyp(N.X[n] - q.x, N.Z[n] - q.z) + Math.abs(N.Y[n] - q.y); if (d < 9) c += (9 - d) * .3; } return c; }; }
    const r = N.path(s, e, F); if (!r) { b.fail = (b.fail || 0) + 1; if (b.fail > 3) { b.fail = 0; b.goal = null; b.wait = .4; } b.path = null; return false; } b.fail = 0; b.path = r; b.i = 0; b.end = [x, y, z]; b.len = r.reduce((l, q, i) => l + (i ? hyp(q[0] - r[i - 1][0], q[2] - r[i - 1][2]) : hyp(q[0] - p.x, q[2] - p.z)), 0); return true;
  }
  /** Suit le chemin ; vrai à l'arrivée. */
  follow(b, dt, pace, near = .32) {
    const s = this.s, a = b.a, p = a.b; if (!b.path) return true; let q = b.path[b.i]; while (q && hyp(q[0] - p.x, q[2] - p.z) < (b.i < b.path.length - 1 ? .34 : near) && Math.abs(q[1] - p.y) < 1.1) q = b.path[++b.i]; if (!q) { b.path = null; return true; }
    let dx = q[0] - p.x, dz = q[2] - p.z; const l = hyp(dx, dz) || 1; dx /= l; dz /= l; if (b.side > 0) { b.side -= dt; const k = b.sd; [dx, dz] = [dx * .35 + dz * k, dz * .35 - dx * k]; }
    for (const d of this.w.doors) { if (d.open && d.a > .5) continue; const cx = d.x - p.x, cz = d.z - p.z, c = hyp(cx, cz); if (c > 1.5 || Math.abs(d.y - p.y) > 1.2) continue; const across = d.ax === 'x' ? dx * Math.sign(cx) : dz * Math.sign(cz), off = Math.abs(d.ax === 'x' ? cz : cx); if (across < .25 || off > d.w / 2 + .25) continue; if (!d.open && this.now > b.doors) { b.doors = this.now + 700; s.act(a, { k: 'door', i: d.i }); b.pass = { d, t: this.now }; } if (d.a < .55) { dx = dz = 0; b.pt = Math.max(b.pt, 0); b.px = p.x + 9; } }
    if (b.pass && b.role === 'h' && b.D.sly && hyp(b.pass.d.x - p.x, b.pass.d.z - p.z) > 1.1 && b.pass.d.open && this.now - b.pass.t > 900) { if (this.r() < .5 * b.D.sly) s.act(a, { k: 'door', i: b.pass.d.i }); b.pass = null; }
    const nx = b.path[b.i + 1]; b.inp.x = dx; b.inp.z = dz; b.inp.pace = pace; b.inp.post = a.prop >= 0 ? null : q[3] || nx && nx[3] && l < .8 || p.post === 1 && !this.w.ph.free(p.x, p.y + .02, p.z, R * .9, H[0]) ? 1 : 0; this.unstick(b, dt, q); return false;
  }
  unstick(b, dt, q) {
    const a = b.a, p = a.b; b.pt += dt; if (b.pt < .9) return; const d = hyp(p.x - b.px, p.z - b.pz); b.px = p.x; b.pz = p.z; b.pt = 0; if (d > .3) { b.stuck = Math.max(0, b.stuck - 1); return; } b.stuck++; if (b.stuck === 1) { b.side = .5; b.sd = this.r() < .5 ? 1 : -1; b.inp.jump = p.post === 0 && a.prop < 0; return; }
    if (b.stuck === 2 || b.stuck === 4) { let o = null, bd = 1.3; for (const x of this.w.objs) { const e = hyp(x.x - p.x, x.z - p.z); if (!x.held && x.mov && e < bd && Math.abs(x.y - p.y) < .6) { bd = e; o = x; } } if (o && a.carry < 0 && a.prop < 0) { this.s.act(a, { k: 'take', i: o.i }); b.shift = this.now + 900; return; } this.nav.block('ia' + b.a.u, q[0], q[2], .5); this.jam.set('ia' + b.a.u, this.now + 6000); b.path = null; if (b.end) this.goto(b, ...b.end, b.role === 'h'); return; }
    if (b.stuck > 4) { b.stuck = 0; b.path = null; b.goal = null; b.mode = ''; const f = this.w.ph.free(p.x, p.y + .02, p.z, R * .8, H[p.post]) ? null : this.w.ph.spot(p.x, p.y, p.z, R, H[p.post]); if (f) Object.assign(p, f); }
  }
  /** Repose un objet dégagé du passage. */
  carry(b) { const a = b.a; if (a.carry < 0 || this.now < (b.shift || 0)) return; this.s.act(a, { k: 'drop' }).then((e) => { if (e) b.shift = this.now + 500; }); }
  around(b, t) { b.wait = t; b.scan = 1; b.scan0 = b.a.b.yaw; b.scanT = 0; }

  // ── Chercheur ──
  seeker(b, dt) {
    const s = this.s, a = b.a, m = s.m, p = a.b, D = b.D; this.carry(b); if (a.prop >= 0) s.human(a); if (b.shot) { this.shoot(b, dt); return; }
    const T = b.vis && this.now - b.first > D.react * 1000 ? b.vis : null; if (T) {
      const V = s.vol(T), d = hyp(V[0] - p.x, V[2] - p.z), y = Math.atan2(V[0] - p.x, V[2] - p.z), rev = m.mode === 'reverse'; b.mode = 'chase'; b.goal = null; b.inp.face = y; if (d < (rev ? 3 : RANGE - .7) && this.now > a.cd && a.carry < 0) { b.shot = { u: T.u, t: .12 + D.react * .35 }; return; }
      if (d > 2.1) { if (!b.path || !b.end || hyp(b.end[0] - V[0], b.end[2] - V[2]) > 1.1) this.goto(b, T.b.x, T.b.y, T.b.z); this.follow(b, dt, d > 4 ? 2 : 1); if (d < 7) b.inp.face = y; } else b.path = null; return;
    }
    const R0 = this.recall(b); if (R0 && b.mode !== 'last' && b.lastT !== R0.t) { b.lastT = R0.t; if (this.goto(b, R0.x + (R0.vx || 0) * .6, R0.y, R0.z + (R0.vz || 0) * .6) || this.goto(b, R0.x, R0.y, R0.z)) { b.mode = 'last'; b.goal = null; } }
    if (b.mode === 'last') { if (this.follow(b, dt, 2, .7)) { b.mode = ''; this.near5(b); this.around(b, 1.1); } return; }
    if (b.heard && this.now - b.heard.t < 2500 && b.mode !== 'hear' && this.now > (b.deaf || 0)) { if (this.goto(b, b.heard.x, b.heard.y, b.heard.z)) { b.mode = 'hear'; b.goal = null; b.deaf = this.now + 7000; } b.heard = null; }
    if (b.mode === 'hear') { if (this.follow(b, dt, 1, .9)) { b.mode = ''; this.near5(b); this.around(b, 1); } return; }
    if (!b.goal) { b.goal = this.next(b); if (b.goal) b.path = null; } if (!b.goal) return; const g = b.goal; if (!b.path && !g.at) { if (!this.goto(b, g.x, g.y, g.z)) return; }
    if (!g.at) { if (!this.follow(b, dt, this.pace(b), .3)) return; g.at = true; g.t = 0; }
    b.been.set(g.id, this.now); g.t += dt; if (g.k === 'spot') { const q = this.w.spots[g.i], y = Math.atan2(q.x - p.x, q.z - p.z); p.yaw = turnTo(p.yaw, y, dt * 7); if (g.t > .3 + D.react * .4 && this.now > a.cd) { b.goal = null; s.search(a, g.i); b.wait = .45 + this.r() * .5; } return; }
    if (g.k === 'obj') { const o = this.w.objs[g.i], y = Math.atan2(o.x - p.x, o.z - p.z); p.yaw = turnTo(p.yaw, y, dt * 6); if (g.t > .7 + D.react && this.now > a.cd) { b.goal = null; const M = MODELS[o.type].s; if (!o.held) this.fireAt(b, [o.x, o.y + M[1] * .5, o.z], .5); b.wait = .6; } return; }
    b.goal = null; this.around(b, .7 + this.r() * .9);
  }
  pace(b) { return b.diff === 0 ? 1 : b.path && b.path.length - b.i > 3 && this.s.m.end - this.now < 60000 ? 2 : 1; }
  shoot(b, dt) { const s = this.s, a = b.a, t = s.A.get(b.shot.u), p = a.b; if (!t || !s.hunted(t.u) && !s.grouped(t.u)) { b.shot = null; return; } const V = s.vol(t); b.inp.face = Math.atan2(V[0] - p.x, V[2] - p.z); a.aim = this.now + 400; b.shot.t -= dt; const d = hyp(V[0] - p.x, V[2] - p.z), r = V[1] + V[4] * .55 - s.eye(a)[1]; a.pitch += (Math.atan2(r, Math.max(.4, d)) - a.pitch) * Math.min(1, dt * 10); if (d > 3) { b.inp.x = (V[0] - p.x) / d * .5; b.inp.z = (V[2] - p.z) / d * .5; } if (b.shot.t > 0) return; b.shot = null; this.fireAt(b, [V[0], V[1] + V[4] * .55, V[2]], 1 + Math.min(1, t.v / 5)); }
  fireAt(b, P, k) { const s = this.s, a = b.a, e = s.eye(a), er = b.D.err * k * .5, n = () => (this.r() + this.r() - 1) * er, x = P[0] - e[0], y = P[1] - e[1], z = P[2] - e[2], l = hyp(x, y, z) || 1; const d = [x / l + n(), y / l + n() * .6, z / l + n()], q = hyp(...d); a.b.yaw = Math.atan2(x, z); s.fire(a, e, d.map((v) => v / q), .06); }
  /** Prochaine zone à inspecter : proche, pas vue récemment, pas déjà visée par un équipier. */
  next(b) {
    const s = this.s, m = s.m, p = b.a.b, C = [], add = (k, i, x, y, z, w) => C.push({ k, i, x, y, z, w, id: k + i }), r = this.r; for (const q of this.w.spots) if (r() < .75) add('spot', q.i, ...q.out, 0); this.w.pois.forEach((q, i) => r() < .4 && add('poi', i, q[0], q[1], q[2], 4)); for (let i = 0; i < 6; i++) { const n = this.nodes[Math.floor(r() * this.nodes.length)]; if (n != null) add('node', n, this.nav.X[n], this.nav.Y[n], this.nav.Z[n], 6); }
    if (m.mode === 'escape') { for (const e of this.w.exits) add('exit', e.i, e.x, e.y, e.z, s.opened ? -3 : 14); for (const q of this.w.switches) if (!s.on.has(q.i)) add('sw', q.i, q.x, q.y, q.z, 12); } if (m.mode === 'prop') for (const o of this.w.objs) if (o.prop && !o.held && r() < .12) { const n = this.nav.node(o.x, o.y, o.z, 6); if (n >= 0) add('obj', o.i, this.nav.X[n], this.nav.Y[n], this.nav.Z[n], 7); }
    let best = null, bs = 1e9; for (const c of C) { const v = b.been.get(c.id), d = hyp(c.x - p.x, c.z - p.z) + Math.abs(c.y - p.y) * 4; let q = d + c.w + r() * (8 + 10 * (2 - b.diff)); if (v) q += 70 * Math.exp(-(this.now - v) / (c.k === 'exit' || c.k === 'sw' ? 15000 : 80000)); for (const o of this.L.values()) if (o !== b && o.role === 's' && o.goal && hyp(o.goal.x - c.x, o.goal.z - c.z) < 5) q += 14; if (q < bs) { bs = q; best = c; } } if (best?.k === 'spot' && r() < b.D.skip) { b.been.set(best.id, this.now); best.k = 'poi'; } return best;
  }
  /** Après avoir perdu une piste, les cachettes proches redeviennent prioritaires. */
  near5(b) { const p = b.a.b; for (const q of this.w.spots) if (hyp(q.x - p.x, q.z - p.z) < 6 && Math.abs(q.y - p.y) < 1.5) b.been.delete('spot' + q.i); }

  // ── Cacheur ──
  hider(b, dt) {
    const s = this.s, a = b.a, m = s.m, p = a.b, now = this.now; if (a.carry >= 0) { this.carry(b); } if (a.held) return; const thr = b.vis ? b.seen.get(b.vis.u) : null, D = b.D;
    if (m.ph === 'seek' && thr && a.spot < 0 && b.mode !== 'flee') { const near = thr.d < (a.prop >= 0 ? 2 + D.sly * .6 : 7 + D.sly * 4), calm = a.prop >= 0 ? a.v < .1 && this.r() > .1 : b.mode === 'lie' && thr.d > 4.5; if (near && !calm && now - (b.first || 0) > D.react * 1000) { this.flee(b); } }
    if (b.mode === 'flee') { if (!b.path) { b.mode = ''; b.goal = null; } else { if (this.follow(b, dt, 2)) { b.mode = ''; b.goal = null; if (b.vis) { this.flee(b); return; } b.go = this.now + 9000 + this.r() * 16000; if (b.dest?.k === 'spot') this.settle(b, b.dest); } return; } }
    if (a.spot >= 0) { b.calm = (b.calm || 0) + dt; if (m.ph === 'seek' && m.mode !== 'reverse' && b.calm > (b.moveAt ||= 45 + this.r() * 90) && !b.vis && this.danger(b, p.x, p.z) > 12 || m.mode === 'escape' && m.ph === 'seek' && this.ready(b) && !b.vis) { s.leave(a); b.calm = 0; b.moveAt = 0; b.goal = null; b.mode = ''; } return; }
    if (m.mode === 'escape' && m.ph === 'seek' && this.ready(b)) { this.escape(b, dt); return; }
    if (b.mode === 'lie') { b.calm = (b.calm || 0) + dt; b.inp.post = a.prop >= 0 ? null : b.low; if (b.calm > (b.moveAt ||= 50 + this.r() * 80) && !b.vis && m.ph === 'seek' && m.mode !== 'reverse') { b.calm = 0; b.moveAt = 0; b.mode = ''; b.goal = null; } return; }
    if (!b.goal) { b.goal = this.nest(b); b.path = null; } const g = b.goal; if (!g) return; if (!b.path && !g.at && !this.goto(b, g.x, g.y, g.z, m.ph === 'seek')) return; if (!g.at) { const left = (m.end - now) / 1000; if (!this.follow(b, dt, m.ph === 'hide' && (left < b.len / 3 + 6 || b.diff > 0) ? 2 : 1, .3)) return; g.at = true; } this.settle(b, g);
  }
  /** Temps d'attente avant de tenter l'évasion, différent pour chaque IA. */
  ready(b) { b.go ||= this.now + 4000 + this.r() * (b.diff === 2 ? 40000 : 65000); return this.now > b.go; }
  /** Choisit une cachette, un recoin ou un objet à imiter, selon ce qui est atteignable. */
  nest(b) {
    const s = this.s, m = s.m, a = b.a, p = a.b, r = this.r, S = this.w.seekers[0], t = m.ph === 'hide' ? Math.max(3, (m.end - this.now) / 1000 - 2) * 3 : 60; const C = [], D2 = (x, y, z) => hyp(x - p.x, z - p.z) * 1.25 + Math.abs(y - p.y) * 4;
    if (m.mode === 'prop' && a.prop < 0) { for (const o of this.w.objs) if (o.prop && !o.held) { const d = D2(o.x, o.y, o.z), z = s.size(o.i); if (d < t * .7) C.push({ k: 'copy', i: o.i, x: o.x, y: o.y, z: o.z, q: r() * 14 + d * .35 + (z.h > 1.3 ? 5 : 0) + (z.h < .35 ? -3 : 0) }); } }
    else if (m.mode === 'prop') { for (let i = 0; i < 26; i++) { const o = this.w.objs[Math.floor(r() * this.w.objs.length)], n = this.nav.node(o.x + (r() - .5) * 3, o.y, o.z + (r() - .5) * 3, 5); if (n < 0) continue; const x = this.nav.X[n], y = this.nav.Y[n], z = this.nav.Z[n], d = D2(x, y, z); if (d < t * .6) C.push({ k: 'pose', x, y, z, q: r() * 10 + d * .3 - Math.min(14, hyp(x - S[0], z - S[2])) * .4 + (this.wall(x, y, z) ? 0 : 5) }); } }
    else {
      for (const q of this.w.spots) { if (s.occ.has(q.i)) continue; const d = D2(...q.out); if (d > t) continue; C.push({ k: 'spot', i: q.i, x: q.out[0], y: q.out[1], z: q.out[2], q: r() * (12 + 8 * (2 - b.diff)) + d * .18 - Math.min(26, hyp(q.x - S[0], q.z - S[2])) * .35 * (b.diff ? 1 : .3) + (this.danger(b, q.x, q.z) < 10 ? 30 : 0) + (b.lastSpot === q.i ? 25 : 0) }); }
      if (m.mode !== 'reverse') for (let i = 0; i < 10; i++) { const n = this.nodes[Math.floor(r() * this.nodes.length)]; if (n == null) continue; const x = this.nav.X[n], y = this.nav.Y[n], z = this.nav.Z[n], d = D2(x, y, z); if (d < t && this.wall(x, y, z)) C.push({ k: 'lie', x, y, z, q: r() * 14 + d * .2 + 5 - Math.min(26, hyp(x - S[0], z - S[2])) * .3 + (this.danger(b, x, z) < 10 ? 30 : 0) }); }
    } for (const o of this.L.values()) if (o !== b && o.goal) for (const c of C) if (o.goal.k === c.k && (c.k === 'spot' ? o.goal.i === c.i : hyp(o.goal.x - c.x, o.goal.z - c.z) < 1.2)) c.q += 40; C.sort((x, y) => x.q - y.q); return C[0] || { k: 'lie', x: p.x, y: p.y, z: p.z, at: true };
  }
  /** Vrai si un mur ou un meuble est tout proche : une position moins exposée. */
  wall(x, y, z) { for (let i = 0; i < 4; i++) { const t = i * Math.PI / 2; if (this.w.ph.ray(x, y + .7, z, Math.sin(t), 0, Math.cos(t), .85, SOLID | SEE).t < .85) return true; } return false; }
  settle(b, g) {
    const s = this.s, a = b.a; b.goal = null; b.calm = 0; b.moveAt = 0; if (g.k === 'spot') { if (this.s.occ.has(g.i)) { b.wait = .2; return; } b.lastSpot = g.i; b.wait = .5; s.act(a, { k: 'hide', i: g.i }).then((e) => { if (e) b.goal = null; }); return; }
    if (g.k === 'copy') { b.wait = .4; const h = s.hint({ ...a, b: a.b }, Math.atan2(this.w.objs[g.i].x - a.b.x, this.w.objs[g.i].z - a.b.z)); s.act(a, h?.k === 'prop' ? h : { k: 'prop', i: g.i }).then((e) => { if (!e) { a.b.yaw = this.w.objs[g.i].yaw; b.goal = null; } }); return; }
    b.mode = 'lie'; b.path = null; if (g.k === 'pose') { a.b.yaw = Math.round(a.b.yaw / (Math.PI / 2)) * (Math.PI / 2); return; } b.low = this.r() < .4 ? 2 : 1;
  }
  flee(b) { const p = b.a.b, r = this.r; let best = null, bs = -1e9; for (let i = 0; i < 22; i++) { const q = this.w.spots[Math.floor(r() * this.w.spots.length)], n = this.nodes[Math.floor(r() * this.nodes.length)], c = i % 2 && q && !this.s.occ.has(q.i) && this.s.m.mode !== 'prop' ? { k: 'spot', i: q.i, x: q.out[0], y: q.out[1], z: q.out[2] } : n != null ? { k: 'lie', x: this.nav.X[n], y: this.nav.Y[n], z: this.nav.Z[n] } : null; if (!c) continue; const d = hyp(c.x - p.x, c.z - p.z), e = Math.min(24, this.danger(b, c.x, c.z)), v = e * 1.4 - Math.abs(d - 13) * .4 + r() * 6; if (v > bs) { bs = v; best = c; } } if (best && this.goto(b, best.x, best.y, best.z, true)) { b.mode = 'flee'; b.dest = best; b.goal = null; if (b.a.prop >= 0 && b.D.sly < 1) this.s.human(b.a); } }
  // ── Évasion ──
  escape(b, dt) {
    const s = this.s, a = b.a, p = a.b, open = s.opened, L = open ? this.w.exits : this.w.switches.filter((q) => !s.on.has(q.i)); if (!L.length) return; const e = b.out && L.includes(b.out) ? b.out : null;
    if (!e || !b.path && !b.near) { let best = null, bs = 1e9; for (const q of L) { const d = hyp(q.x - p.x, q.z - p.z) + Math.abs(q.y - p.y) * 4 + Math.max(0, 14 - this.danger(b, q.x, q.z)) * 3 + this.r() * 8; let o = 0; if (!open) for (const x of this.L.values()) if (x !== b && x.out === q) o += 12; if (d + o < bs) { bs = d + o; best = q; } } if (!this.goto(b, best.x, best.y, best.z, true)) return; b.out = best; b.hold = 0; b.near = 0; b.mode = 'out'; }
    if (!b.near) { if (!this.follow(b, dt, b.vis ? 2 : 1, open ? .5 : .35)) return; b.near = 1; b.hold = 0; } const q = b.out; if (hyp(q.x - p.x, q.z - p.z) > 1.3) { b.near = 0; b.path = null; return; } b.hold += dt * 1000; if (!open) { p.yaw = turnTo(p.yaw, Math.atan2(q.bx - p.x, q.bz - p.z), dt * 6); if (b.hold > HOLD.sw * 1.15) { s.act(a, { k: 'sw', i: q.i }); b.near = 0; b.out = null; b.path = null; b.wait = .3; } } else if (s.door(a) && b.hold > HOLD.exit * 1.1 && !b.gone) { b.gone = true; s.io.mark(a.u, 'e', a.u).then(() => { b.gone = false; }); }
  }
}
const a0 = (b) => b.a.b;
