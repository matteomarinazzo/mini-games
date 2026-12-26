// Règles physiques d'une manche, sans affichage : acteurs, interactions, cachettes, objets, transformations, appareil de détection.
// Le joueur local et les IA passent par les mêmes fonctions et les mêmes contrôles.
import { MODELS } from './models.js';
import { SOLID, SEE, CAM, DOOR, H, R, EYE, SPEED, walk } from './phys.js';
import { roleOf, stOf, keyOf } from './rules.js';
export const RANGE = 6.5, CD = 1500, CDX = 3200, JUMP = 5.4, HOLD = { sw: 3500, exit: 2500 };
const hyp = Math.hypot, HEAVY = new Set(['lounger', 'nightstand', 'bigbox', 'crate', 'trash', 'barrel', 'wheelchair', 'barrier', 'grill', 'tray', 'office', 'lamp', 'iv', 'cooler']);
const ang = (a) => { a %= Math.PI * 2; return a > Math.PI ? a - Math.PI * 2 : a < -Math.PI ? a + Math.PI * 2 : a; };
export const turnTo = (a, b, k) => a + Math.max(-k, Math.min(k, ang(b - a)));
export { ang };
/** Entrée d'un rayon dans une boîte orientée [x, y, z, w, h, d, yaw], agrandie de e ; -1 si raté. */
export function rayBox(o, d, b, e = 0) { const c = Math.cos(b[6]), s = Math.sin(b[6]), px = o[0] - b[0], pz = o[2] - b[2], O = [px * c - pz * s, o[1] - b[1] - b[4] / 2, px * s + pz * c], D = [d[0] * c - d[2] * s, d[1], d[0] * s + d[2] * c], X = [b[3] / 2 + e, b[4] / 2 + e, b[5] / 2 + e]; let a = 0, z = 1e9; for (let i = 0; i < 3; i++) { if (Math.abs(D[i]) < 1e-9) { if (Math.abs(O[i]) > X[i]) return -1; continue; } let t0 = (-X[i] - O[i]) / D[i], t1 = (X[i] - O[i]) / D[i]; if (t0 > t1) [t0, t1] = [t1, t0]; if (t0 > a) a = t0; if (t1 < z) z = t1; if (a > z) return -1; } return a; }

export class Sim {
  /** io : écritures partagées { door(i, v), spot(i, u), free(i, u), take(i, u), drop(i, u, x, y, z, yaw), sw(i, u), mark(u, k, by) }. Les prises renvoient une promesse booléenne. */
  constructor(world, io) { this.w = world; this.ph = world.ph; this.io = io; this.A = new Map(); this.occ = new Map(); this.on = new Set(); this.m = null; this.last = { d: {}, o: {}, x: {} }; }
  now() { return this.io.now(); }
  /** Acteur : joueur local, IA ou joueur distant. */
  add(u, o = {}) { const a = { u, b: { x: 0, y: 0, z: 0, vy: 0, air: false, post: 0, yaw: 0 }, vx: 0, vz: 0, v: 0, pitch: 0, spot: -1, prop: -1, carry: -1, lock: false, torch: false, aim: 0, shots: 0, cd: 0, busy: 0, noise: 0, ...o }; this.A.set(u, a); return a; }
  role(u) { return this.m ? roleOf(this.m, u) : null; }
  st(u) { return this.m ? stOf(this.m)[u] || null : null; }
  /** Participe encore : ni trouvé, ni évadé, ni déconnecté. Un infecté continue comme chercheur. */
  live(u) { const s = this.st(u); return !!this.m?.ro?.[u] && (!s || s.k === 'i'); }
  grouped(u) { return this.st(u)?.k === 'g'; }
  hunted(u) { return this.live(u) && this.role(u) === 'h'; }
  place(a, x, y, z, yaw = a.b.yaw) { Object.assign(a.b, { x, y, z, yaw, vy: 0, air: false }); a.vx = a.vz = a.v = 0; }

  // ── État partagé de la map ──
  /** Applique portes, objets, cachettes et interrupteurs reçus ; now : sans animation, au chargement. */
  apply(s, now = false) {
    s ||= {}; const L = this.last, w = this.w, num = (k) => { const n = +String(k).slice(1); return Number.isInteger(n) && n >= 0 ? n : -1; };
    for (const k in s.d || {}) { const d = w.doors[num(k)], v = s.d[k]; if (!d || L.d[k] === v || ![0, 1, -1].includes(v)) continue; L.d[k] = v; w.setDoor(d, v !== 0, v || d.dir, now); if (!now) this.io.fx?.('door', d); }
    const seen = new Set(); for (const k in s.o || {}) { const o = w.objs[num(k)], v = s.o[k]; if (!o) continue; seen.add(k); if (L.o[k] === v) continue; L.o[k] = v; if (typeof v !== 'string') continue; if (v[0] === '@') w.hold(o, v.slice(1)); else { const p = v.split(',').map(Number), B = w.def.bounds; if (p.length === 4 && p.every(Number.isFinite) && p[0] > B[0] * 100 && p[0] < B[2] * 100 && p[2] > B[1] * 100 && p[2] < B[3] * 100 && Math.abs(p[1]) < 6000) { w.setObj(o, p[0] / 100, p[1] / 100, p[2] / 100, p[3] / 100); if (!now) this.io.fx?.('obj', o); } } }
    this.occ.clear(); for (const k in s.s || {}) { const i = num(k); if (w.spots[i] && typeof s.s[k] === 'string') this.occ.set(i, s.s[k]); }
    for (const k in s.x || {}) { const i = num(k); if (w.switches[i] && !this.on.has(i)) { this.on.add(i); if (!now) this.io.fx?.('switch', w.switches[i]); } } this.exits(!now);
  }
  need() { return Math.min(this.w.switches.length, this.m?.set?.sw ?? 2); }
  exits(fx) { const esc = this.m?.mode === 'escape', on = esc && this.on.size >= this.need(); for (const e of this.w.exits) if (e.on !== on || !e.seen || e.vis !== esc) { e.seen = true; e.vis = esc; this.w.setExit(e, on, esc); } if (on && !this.opened) { this.opened = true; if (fx) this.io.fx?.('exits'); } }
  reset() { this.w.resetWorld(); this.occ.clear(); this.on.clear(); this.opened = false; this.last = { d: {}, o: {}, x: {} }; }

  // ── Déplacement ──
  dims(a) { if (a.prop >= 0) return this.size(a.prop); return { r: R, h: H[a.b.post] }; }
  size(i) { const s = MODELS[this.w.objs[i].type].s; return { r: Math.max(.1, Math.min(.42, (s[0] + s[2]) / 4 * .95)), h: Math.min(1.8, s[1]), s }; }
  setPost(a, p) { const b = a.b; if (a.prop >= 0 || b.air || p === b.post) return false; if (H[p] > H[b.post] && !this.ph.free(b.x, b.y + .02, b.z, R * .92, H[p], 0)) return false; if (p === 2) { const f = [Math.sin(b.yaw), Math.cos(b.yaw)]; if (!this.ph.free(b.x + f[0] * .3, b.y + .3, b.z + f[1] * .3, .12, .14) || !this.ph.free(b.x - f[0] * .3, b.y + .3, b.z - f[1] * .3, .12, .14)) this.ph.push(b, R * 1.7, H[2], .36); } b.post = p; return true; }
  /** i : { x, z } direction monde (norme 0 à 1), pace 0 marche, 1 course, 2 sprint, jump, post, face (yaw imposé). */
  drive(a, i, dt) {
    const b = a.b; if (a.spot >= 0 || a.fix) { a.vx = a.vz = a.v = 0; return; } if (i.post != null && i.post !== b.post) this.setPost(a, i.post);
    let mx = i.x || 0, mz = i.z || 0, l = hyp(mx, mz); if (l > 1) { mx /= l; mz /= l; l = 1; } if (a.lock) mx = mz = l = 0; const heavy = a.carry >= 0 && HEAVY.has(this.w.objs[a.carry].type), pace = i.pace ?? 1; let s = b.post === 2 ? SPEED.prone : b.post === 1 ? SPEED.crouch : [SPEED.walk, SPEED.run, SPEED.sprint][pace]; if (a.prop >= 0) s = [1.4, 2.4, 3.4][pace]; if (a.carry >= 0) s = Math.min(s, heavy ? 1.6 : 3.1);
    const k = Math.min(1, dt * (b.air ? 2.2 : 11)); a.vx += (mx * s - a.vx) * k; a.vz += (mz * s - a.vz) * k; if (l < .05 && hyp(a.vx, a.vz) < .08) a.vx = a.vz = 0;
    const x0 = b.x, y0 = b.y, z0 = b.z, held = a.carry >= 0 ? this.w.objs[a.carry] : null; if (a.prop >= 0) { const q = this.size(a.prop); b.r = q.r; b.h = q.h; } else { b.r = b.h = 0; } const wasAir = b.air; if (i.jump && !b.air && b.post === 0 && !heavy && !a.lock) { b.vy = JUMP; b.air = true; b.y += .01; a.noise = this.now(); }
    walk(this.ph, b, a.vx, a.vz, dt, held); this.guard(b, x0, y0, z0); if (heavy && held) { const p = this.hold(a); if (!this.ph.free(p[0], p[1] + .12, p[2], .22, .5, 0, held) && this.ph.free(x0, y0 + .02, z0, R * .8, H[b.post], 0, held)) { b.x = x0; b.z = z0; b.y = y0; a.vx = a.vz = 0; } }
    if (wasAir && !b.air) a.land = b.fall; const d = hyp(b.x - x0, b.z - z0) / Math.max(1e-4, dt); a.v += (Math.min(d, 7) - a.v) * Math.min(1, dt * 14); if (i.face != null) { b.yaw = turnTo(b.yaw, i.face, dt * 14); a.back = l > .1 && Math.cos(ang(Math.atan2(mx, mz) - b.yaw)) < -.3; } else { a.back = false; if (l > .05 && !a.lock) b.yaw = turnTo(b.yaw, Math.atan2(mx, mz), dt * (heavy ? 3 : 11)); }
  }
  /** Dernier filet : un déplacement dont la trajectoire coupe un mur est annulé. */
  guard(b, x, y, z) { const dx = b.x - x, dz = b.z - z, d = hyp(dx, dz); if (d < .02) return; const P = this.ph; P.thru = true; const h = P.ray(x, y + .4, z, dx / d, 0, dz / d, d, SOLID); P.thru = false; if (h.c && h.c.ref === 'wall' && h.t < d - .01) { b.x = x; b.z = z; if (!b.air) b.y = y; } }
  eye(a) { const b = a.b; if (a.spot >= 0) { const s = this.w.spots[a.spot]; return [s.x + Math.sin(s.yaw) * .1, s.pose === 'lie' ? s.y + .25 : s.pose === 'crouch' ? s.y + .75 : s.y + 1.5, s.z + Math.cos(s.yaw) * .1]; } if (a.prop >= 0) return [b.x, b.y + Math.max(.3, this.size(a.prop).h * .85), b.z]; return [b.x, b.y + EYE[b.post], b.z]; }
  /** Volume touché par l'appareil de détection. */
  vol(a) { const b = a.b; if (a.spot >= 0) return this.w.spots[a.spot].box; if (a.prop >= 0) { const s = MODELS[this.w.objs[a.prop].type].s; return [b.x, b.y, b.z, s[0], s[1], s[2], b.yaw]; } return b.post === 2 ? [b.x, b.y, b.z, .5, .42, 1.7, b.yaw] : [b.x, b.y, b.z, .5, H[b.post], .5, b.yaw]; }

  // ── Objets ──
  /** Position d'un objet porté ou poussé, déduite de son porteur. */
  hold(a, i = a.carry) { const o = this.w.objs[i], s = MODELS[o.type].s, b = a.b, f = [Math.sin(b.yaw), Math.cos(b.yaw)], heavy = HEAVY.has(o.type), d = heavy ? .34 + s[2] / 2 : .32 + Math.min(.35, s[2] / 2), x = b.x + f[0] * d, z = b.z + f[1] * d; return [x, heavy ? (b.air ? b.y : Math.max(b.y - .4, this.ph.ground(x, z, .1, b.y, .3, 0, o))) : b.y + (b.post === 0 ? Math.max(.5, .98 - s[1] * .5) : .28), z, b.yaw]; }
  heavy(i) { return HEAVY.has(this.w.objs[i]?.type); }
  dropAt(a) { const o = this.w.objs[a.carry], s = MODELS[o.type].s, b = a.b, r = Math.min(s[0], s[2]) / 2 * .9, y0 = this.eye(a)[1] - .3; for (const [t, d] of [[0, 1], [0, .8], [.5, 1], [-.5, 1], [1, 1], [-1, 1], [1.6, 1], [-1.6, 1], [2.4, 1], [-2.4, 1], [3.14, 1]]) { const y = b.yaw + t, l = (.32 + Math.max(s[0], s[2]) / 2) * d + .02, x = b.x + Math.sin(y) * l, z = b.z + Math.cos(y) * l, g = this.ph.ground(x, z, r, b.y, s[1] < .56 && !HEAVY.has(o.type) ? .92 : .36, 0, o); if (g < b.y - .8) continue; if (this.ph.free(x, g + .02, z, r, s[1] * .95, 0, o) && this.ph.sees([b.x, y0, b.z], [x, Math.max(g + s[1] / 2, y0 - .4), z], SOLID, o)) return [x, g, z, y]; } return null; }

  // ── Interactions ──
  /** Un mur ou une porte sépare-t-il l'acteur de ce point ? */
  clear(a, x, y, z, ref) { const e = this.eye(a), d = hyp(x - e[0], y - e[1], z - e[2]); if (d < .05) return true; const h = this.ph.ray(e[0], e[1], e[2], (x - e[0]) / d, (y - e[1]) / d, (z - e[2]) / d, d, SOLID | SEE, ref); return h.t >= d - .05 || !!h.c && h.c.ref !== 'wall' && h.c.ref !== 'slab' && !(h.c.f & DOOR) && h.t > d - 1.3; }
  /** Meilleure action possible ici, dans la direction regardée (yaw). */
  hint(a, yaw = a.b.yaw) {
    const m = this.m, u = a.u, b = a.b, w = this.w; if (!m || !this.live(u) || a.busy) return null; const role = this.role(u), ph = m.ph; if (ph !== 'hide' && ph !== 'seek' || role === 's' && ph !== 'seek') return null; const hid = role === 'h';
    if (a.spot >= 0) return a.stay ? null : { k: 'leave', i: a.spot, t: 'Sortir' }; if (a.stay) return null; if (a.carry >= 0) return { k: 'drop', i: a.carry, t: this.heavy(a.carry) ? 'Lâcher' : 'Poser' };
    let best = null, bs = 1e9; const f = [Math.sin(yaw), Math.cos(yaw)], test = (x, z, y, max, bias, make) => { const dx = x - b.x, dz = z - b.z, d = hyp(dx, dz); if (d > max || Math.abs(y - b.y) > 1.5) return; const c = d < .3 ? 1 : (dx * f[0] + dz * f[1]) / d; if (c < -.15) return; const s = d * (1.7 - c) + bias; if (s < bs) { const h = make(d); if (h) { best = h; bs = s; } } };
    if (m.mode === 'escape' && hid && ph === 'seek') for (const q of w.switches) if (!this.on.has(q.i)) test(q.bx, q.bz, q.y, 1.35, -1, () => ({ k: 'sw', i: q.i, t: 'Lever l’interrupteur', hold: HOLD.sw }));
    for (const d of w.doors) { const hw = d.w / 2, x = d.ax === 'x' ? d.x : Math.max(d.x - hw, Math.min(d.x + hw, b.x)), z = d.ax === 'x' ? Math.max(d.z - hw, Math.min(d.z + hw, b.z)) : d.z; test(x, z, d.y, 1.25, d.open ? .5 : 0, () => ({ k: 'door', i: d.i, t: d.open ? 'Fermer' : 'Ouvrir' })); }
    for (const s of w.spots) { const q = s.box; if (Math.abs(q[0] - b.x) > 4 || Math.abs(q[2] - b.z) > 4) continue; const o = hyp(s.out[0] - b.x, s.out[2] - b.z), c = Math.cos(q[6]), n = Math.sin(q[6]), px = b.x - q[0], pz = b.z - q[2], du = Math.max(0, Math.abs(px * c - pz * n) - q[3] / 2), dv = Math.max(0, Math.abs(px * n + pz * c) - q[5] / 2), e = hyp(du, dv); if (o > 1.15 && e > .55) continue; if (a.prop >= 0) continue; test((q[0] + s.out[0]) / 2, (q[2] + s.out[2]) / 2, s.oy, 3, -.35, () => (this.clear(a, s.x, s.y + (s.pose === 'lie' ? .25 : .7), s.z) || o < .9) && (hid ? (this.occ.has(s.i) && this.occ.get(s.i) !== u ? { k: 'full', i: s.i, t: 'Cachette occupée' } : { k: 'hide', i: s.i, t: `Se cacher : ${s.say}` }) : { k: 'search', i: s.i, t: `Fouiller : ${s.say}` })); }
    if (b.post < 2 || m.mode === 'prop') for (const o of w.objs) { if (o.held || Math.abs(o.x - b.x) > 2.2 || Math.abs(o.z - b.z) > 2.2) continue; const s = MODELS[o.type].s, r = Math.max(s[0], s[2]) / 2; if (m.mode === 'prop' && hid) { if (o.prop && o.i !== a.prop) test(o.x, o.z, o.y - (o.y > b.y + 1 ? .6 : 0), 1.1 + r, -.1, () => this.clear(a, o.x, o.y + s[1] / 2, o.z, o) && { k: 'prop', i: o.i, t: 'Prendre l’apparence' }); } else if (o.mov && a.prop < 0) test(o.x, o.z, o.y - (o.y > b.y + 1 ? .6 : 0), .85 + r, .25, () => this.clear(a, o.x, o.y + s[1] / 2, o.z, o) && { k: 'take', i: o.i, t: HEAVY.has(o.type) ? 'Déplacer' : 'Prendre' }); }
    return best;
  }
  /** Exécute une action ; renvoie null si tout va bien, sinon le message à afficher. */
  async act(a, h) {
    const w = this.w, b = a.b, u = a.u; if (!h || a.busy) return null; const guard = async (f) => { a.busy = 1; try { return await f(); } finally { a.busy = 0; } }; const key = this.m && keyOf(this.m), same = () => this.m && keyOf(this.m) === key;
    if (h.k === 'door') { const d = w.doors[h.i]; if (d.open) { if (w.doorBusy(d, [...this.A.values()].filter((x) => this.live(x.u) && x.spot < 0).map((x) => x.b))) return 'Quelqu’un gêne la porte.'; this.io.door(h.i, 0); } else this.io.door(h.i, d.ax === 'x' ? (b.x < d.x ? 1 : -1) : (b.z < d.z ? 1 : -1)); a.did = 'reach'; a.noise = this.now(); return null; }
    if (h.k === 'hide') return guard(async () => { if (!(await this.io.spot(h.i, u))) return 'Cette cachette est déjà occupée.'; if (!same() || !this.live(u)) { this.io.free(h.i, u); return null; } this.enter(a, h.i); return null; });
    if (h.k === 'leave') { this.leave(a); return null; }
    if (h.k === 'take') return guard(async () => { if (!(await this.io.take(h.i, u))) return 'Quelqu’un tient déjà cet objet.'; if (!same()) return null; a.carry = h.i; w.hold(w.objs[h.i], u); return null; });
    if (h.k === 'drop') { const p = this.dropAt(a); if (!p) return 'Pas assez de place pour poser l’objet.'; const i = a.carry; a.carry = -1; w.setObj(w.objs[i], ...p); this.io.drop(i, u, ...p); a.did = 'reach'; return null; }
    if (h.k === 'prop') { const o = w.objs[h.i], q = this.size(h.i); if (!o.prop || o.held) return null; const S = MODELS[o.type].s; if (hyp(o.x - b.x, o.z - b.z) > 1.7 + Math.max(S[0], S[2]) / 2 || !this.clear(a, o.x, o.y + S[1] / 2, o.z, o)) return 'Cet objet est trop loin.'; if (!this.ph.free(b.x, b.y + .03, b.z, q.r * .96, q.h, 0)) { const p = this.ph.spot(b.x, b.y, b.z, q.r, q.h); if (!p) return 'Pas assez de place pour cette apparence.'; Object.assign(b, p); } a.prop = h.i; a.lock = false; b.post = 0; b.yaw = Math.round(b.yaw / (Math.PI / 2)) * (Math.PI / 2); a.changed = this.now(); return null; }
    if (h.k === 'sw') { this.io.sw(h.i, u); a.did = 'reach'; a.noise = this.now(); return null; }
    return null;
  }
  enter(a, i) { const s = this.w.spots[i], b = a.b; a.spot = i; a.prop = -1; this.place(a, s.x, s.y, s.z, s.yaw); b.post = s.pose === 'lie' ? 2 : s.pose === 'crouch' ? 1 : 0; a.torch = false; a.lock = false; }
  leave(a, tell = true) { const s = this.w.spots[a.spot]; if (!s) return; const p = this.ph.spot(...s.out) || { x: s.out[0], y: s.out[1], z: s.out[2] }, i = a.spot; a.spot = -1; this.place(a, p.x, p.y, p.z, Math.atan2(p.x - s.x, p.z - s.z)); a.b.post = this.ph.free(p.x, p.y + .02, p.z, R * .9, H[0]) ? 0 : 1; if (tell) this.io.free(i, a.u); }
  /** Reprend forme humaine si la place le permet. */
  human(a) { const b = a.b; if (a.prop < 0) return null; b.r = b.h = 0; for (const p of [0, 1]) { if (this.ph.free(b.x, b.y + .02, b.z, R * .92, H[p])) { a.prop = -1; a.lock = false; b.post = p; return null; } const q = this.ph.spot(b.x, b.y, b.z, R, H[p]); if (q) { Object.assign(b, q); a.prop = -1; a.lock = false; b.post = p; return null; } } return 'Pas assez de place pour reprendre ta forme.'; }
  /** Libère tout ce que tient un acteur qui quitte la manche. */
  release(a) { if (a.spot >= 0) this.leave(a); if (a.carry >= 0) { const i = a.carry, p = this.dropAt(a) || [a.b.x, a.b.y, a.b.z, a.b.yaw]; a.carry = -1; this.w.setObj(this.w.objs[i], ...p); this.io.drop(i, a.u, ...p); } a.prop = -1; a.lock = false; }

  // ── Appareil de détection ──
  /** Tir de détection depuis e dans la direction d : premier obstacle, puis cible valable la plus proche. */
  scan(a, e, d, assist = .05, max = RANGE) {
    const wall = this.ph.ray(e[0], e[1], e[2], d[0], d[1], d[2], max, SEE | CAM), hard = wall.c && (typeof wall.c.ref === 'string' || wall.c.f & DOOR) || !wall.c; let best = null, bt = max; for (const t of this.A.values()) { if (t === a || !this.hunted(t.u) && !(this.m.mode === 'reverse' && this.grouped(t.u))) continue; const v = this.vol(t), q = rayBox(e, d, v, assist); if (q < 0 || q >= bt) continue; if (q > wall.t + (hard ? .02 : t.spot >= 0 || t.host >= 0 ? .4 : .06)) continue; best = t; bt = q; }
    const at = best ? bt : wall.t; return { u: best?.u || null, t: at, p: [e[0] + d[0] * at, e[1] + d[1] * at, e[2] + d[2] * at], obj: !best && wall.c?.ref?.type && wall.c.ref.prop ? wall.c.ref : null, solid: wall.t < max };
  }
  /** Tente une capture ; toutes les conditions sont vérifiées ici, la transaction finale n'accepte qu'un seul gagnant. */
  async fire(a, e, d, assist) {
    const m = this.m, t = this.now(); if (!m || m.ph !== 'seek' || t >= m.end || !this.live(a.u) || this.role(a.u) !== 's' || t < a.cd || a.carry >= 0 || a.busy) return null; const r = this.scan(a, e, d, assist); a.shots++; a.shot = r; a.aim = t + 900; a.cd = t + (r.obj && m.mode === 'prop' ? CDX : CD); if (r.u) r.ok = await this.catch(a, r.u); return r;
  }
  /** Fouille d'une cachette à portée de main. */
  async search(a, i) { const m = this.m, t = this.now(), s = this.w.spots[i]; if (!s || m?.ph !== 'seek' || t >= m.end || !this.live(a.u) || this.role(a.u) !== 's' || t < a.cd || hyp(s.out[0] - a.b.x, s.out[2] - a.b.z) > 3.2) return null; a.cd = t + CD; a.did = 'reach'; const o = [...this.A.values()].find((x) => x.spot === i && (this.hunted(x.u) || this.grouped(x.u))) || (this.occ.has(i) && this.hunted(this.occ.get(i)) ? { u: this.occ.get(i) } : null); this.io.fx?.('search', s); if (!o) return { u: null }; return { u: o.u, ok: await this.catch(a, o.u) }; }
  catch(a, u) { const m = this.m; if (m.mode === 'reverse') return this.io.mark(a.u, 'g', u); return this.io.mark(u, m.mode === 'infection' ? 'i' : 'f', a.u); }
  /** Sardines : place d'un joueur qui a rejoint le groupe, autour du cacheur ou dans sa cachette. */
  join(a, h, n) { a.stay = true; a.carry = -1; if (h.spot >= 0) { const s = this.w.spots[h.spot], k = ((n % 5) - 2) * .16, c = Math.cos(s.yaw), q = Math.sin(s.yaw), d = s.shut ? 0 : (n % 3) * .14; a.host = h.spot; this.place(a, s.x + c * k + q * d, s.y, s.z - q * k + c * d, s.yaw + k); a.b.post = s.pose === 'lie' ? 2 : s.pose === 'crouch' ? 1 : 0; } else { const y = n * 2.4 + h.b.yaw, p = this.ph.spot(h.b.x + Math.sin(y) * (.5 + n * .03), h.b.y, h.b.z + Math.cos(y) * (.5 + n * .03), R * .7, H[1]) || h.b; a.host = -1; this.place(a, p.x, p.y, p.z, y + Math.PI); a.b.post = Math.max(1, h.b.post === 2 ? 1 : h.b.post); } a.torch = false; }
  /** Sortie ouverte dans laquelle se tient un cacheur. */
  door(a) { if (this.m?.mode !== 'escape' || !this.hunted(a.u) || a.spot >= 0) return null; return this.w.exits.find((e) => e.on && hyp(e.x - a.b.x, e.z - a.b.z) < e.r && Math.abs(e.y - a.b.y) < 1.4) || null; }
}

// ── Position compacte ──
const n36 = (n) => Math.round(n).toString(36), f36 = (s) => parseInt(s, 36);
/** seq, heure, x, y, z (cm), yaw, pitch (millirad), drapeaux, cachette, apparence, objet porté, tirs. */
export const pack = (a, t) => { const b = a.b; return [n36(t), n36(b.x * 100), n36(b.y * 100), n36(b.z * 100), n36(ang(b.yaw) * 1000), n36((a.pitch || 0) * 1000), n36(b.post | (b.air ? 4 : 0) | (a.torch ? 8 : 0) | (a.aim > t ? 16 : 0) | (a.back ? 32 : 0) | (a.lock ? 64 : 0) | (a.stay ? 128 : 0)), n36(a.spot), n36(a.prop), n36(a.carry), n36(a.shots % 1000)].join(','); };
/** Lecture prudente : toute valeur absente, infinie ou hors limites rejette la position entière. */
export function unpack(s, w) { if (typeof s !== 'string' || s.length > 120) return null; const v = s.split(',').map(f36); if (v.length !== 11 || !v.every(Number.isFinite)) return null; const [t, x, y, z, yaw, pi, f, spot, prop, carry, shots] = v, B = w.def.bounds; if (x < B[0] * 100 - 100 || x > B[2] * 100 + 100 || z < B[1] * 100 - 100 || z > B[3] * 100 + 100 || Math.abs(y) > 6000 || (f & 3) > 2 || f < 0 || f > 255) return null; const ix = (i, l) => (i >= 0 && i < l.length ? i : -1), pr = ix(prop, w.objs); return { t, x: x / 100, y: y / 100, z: z / 100, yaw: yaw / 1000, pitch: Math.max(-1.5, Math.min(1.5, pi / 1000)), post: f & 3, air: !!(f & 4), torch: !!(f & 8), aim: !!(f & 16), back: !!(f & 32), lock: !!(f & 64), stay: !!(f & 128), spot: ix(spot, w.spots), prop: pr >= 0 && w.objs[pr].prop ? pr : -1, carry: ix(carry, w.objs), shots }; }
