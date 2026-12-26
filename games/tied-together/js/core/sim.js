// Simulation pure (aucun DOM) : pas fixe 60 Hz, tout l'état dynamique tient dans un Float64Array « S ».
// save()/load() = copie de tableau : sert aux checkpoints, à la reprise après F5, au réseau (prédiction + correction) et aux tests.
// Corde : fil tendu de longueur maximale fixe. Il s'enroule sur les coins du décor et les poulies, et transmet les forces d'un joueur à l'autre.
import { kit } from './kit.js';

export const T = 32, PW = 26, PH = 26, ROPE = 180, G = .5, JV = 9.2, RUN = 3.3, MAXP = 8;
export const L_ = 1, R_ = 2, J_ = 4, A_ = 8, X_ = 16;                 // bits d'entrée : gauche, droite, saut, action, retour checkpoint
const GF = 10, PF = 20, EF = 5, WM = 14;                            // tailles des blocs : global, joueur, entité, enroulements
export const TK = 0, CP = 1, FL = 2, DEAD = 3, DONE = 4, RST = 5, TIME = 6;
export const X = 0, Y = 1, VX = 2, VY = 3, GR = 4, COY = 5, BUF = 6, FC = 7, HK = 8, BR = 9, PV = 10, JH = 11, ON = 12, RID = 13, INX = 14, CD = 15, LX = 16, LY = 17, SQ = 18, RUNT = 19;
const DX = PW / 2, DY = PH / 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const FR = 1.1, WALK = .72, HOLD = 2.6, AIR = .3;
const LATE = 9, EDGE = 12, REACH = 48;                                // tolérances : saut un peu trop tard ou trop tôt (images), rebord manqué de peu sans et avec corde tendue (pixels)
export const HOOKR = 44;                                            // portée des crochets (pixels)
const TIGHT = [26, 26, 26, 26, 26, 24, 22, 21, 20];                    // largeur de contact selon le nombre de joueurs : une grande équipe se serre pour tenir sur les plateformes
const HEAVY = .4, SHOVE = .2, DEEP = 13;                             // part de la vitesse gardée en entraînant un joueur (baisser = plus lent) ; frottement d'un joueur entraîné ; recouvrement au-delà duquel deux joueurs ne se repoussent pas (même crochet)

/** Expression de signal : 'a', '!a', 'a&b', 'a|b'. */
const compile = (s) => { if (!s) return null; const or = s.split('|').map((p) => p.split('&').map((q) => { q = q.trim(); return q[0] === '!' ? [q.slice(1), false] : [q, true]; })); return or; };

export class Sim {
  constructor(level, n) {
    this.level = level; this.n = n; this.W = level.size[0]; this.H = level.size[1];
    this.events = []; this.quiet = false;
    this.ents = level.build(kit).flat().map((e, i) => ({ ...e, i, cond: compile(e.on) }));
    const g = this.grid = new Uint8Array(this.W * this.H);
    for (const e of this.ents) if (e.k === 'solid') for (let y = Math.max(0, e.y); y < Math.min(this.H, e.y + e.h); y++) for (let x = Math.max(0, e.x); x < Math.min(this.W, e.x + e.w); x++) g[y * this.W + x] = 1;
    this.by = (k) => this.ents.filter((e) => e.k === k);
    this.dyn = this.ents.filter((e) => ['door', 'mover', 'crate', 'blink', 'fall', 'plat', 'scale'].includes(e.k));
    this.sigIds = [...new Set(this.ents.filter((e) => e.id).map((e) => e.id))]; this.sig = {};
    this.hooks = this.by('hook'); this.surf = this.ents.filter((e) => e.k === 'ice' || e.k === 'belt'); this.zones = this.by('zone'); this.hot = this.ents.filter((e) => e.k === 'spike' || e.k === 'saw' || e.k === 'laser');
    this.cps = this.by('cp'); this.exit = this.by('exit')[0]; this.crates = this.by('crate'); this.trig = this.ents.filter((e) => e.k === 'plate' || e.k === 'key' || e.k === 'lever'); this.springs = this.by('spring');
    // boîtes courantes des entités mobiles, en pixels
    const m = this.ents.length; this.bx = new Float64Array(m); this.by_ = new Float64Array(m); this.bw = new Float64Array(m); this.bh = new Float64Array(m); this.act = new Uint8Array(m); this.mdx = new Float64Array(m); this.mdy = new Float64Array(m);
    for (const e of this.ents) { this.bx[e.i] = e.x * T; this.by_[e.i] = e.y * T; this.bw[e.i] = (e.w || 1) * T; this.bh[e.i] = (e.h || 1) * T; }
    this.E0 = GF + MAXP * PF; this.W0 = this.E0 + m * EF; this.S = new Float64Array(this.W0 + (MAXP - 1) * (WM + 1)); this.back = null;
    this.corners(); this.field();
    this.reset();
  }

  // ── Géométrie fixe ──
  solidCell(x, y) { return x >= 0 && y >= 0 && x < this.W && y < this.H && this.grid[y * this.W + x] === 1; }
  /** Coins convexes du décor + coins des poulies : les seuls points où la corde peut se plier. */
  corners() {
    const c = [];
    for (let y = 0; y <= this.H; y++) for (let x = 0; x <= this.W; x++) { const s = this.solidCell(x - 1, y - 1) + this.solidCell(x, y - 1) + this.solidCell(x - 1, y) + this.solidCell(x, y); if (s === 1 && x > 0 && x < this.W) c.push([x * T, y * T]); }
    for (const e of this.ents) if (e.k === 'peg') { const px = e.x * T + T / 2, py = e.y * T + T / 2; c.push([px - 5, py - 5], [px + 5, py - 5], [px + 5, py + 5], [px - 5, py + 5]); }
    c.sort((a, b) => a[0] - b[0]); this.cx = Float64Array.from(c, (p) => p[0]); this.cy = Float64Array.from(c, (p) => p[1]);
    this.col = new Int32Array(this.W + 2); let i = 0; for (let x = 0; x <= this.W + 1; x++) { while (i < c.length && c[i][0] < x * T) i++; this.col[x] = i; }
  }
  /** Distance (en cases) jusqu'à la sortie : sert à savoir qui est « le plus avancé » et à la barre de progression. */
  field(shut) {
    const W = this.W, H = this.H, d = this.dist = new Float32Array(W * H).fill(1e6), ex = this.exit; if (!ex) return;
    // une case loin de tout appui coûte plus cher : le chemin suit les plateformes au lieu de couper dans le vide
    const cost = new Uint8Array(W * H).fill(4), near = (x0, x1, y0, y1) => { for (let y = Math.max(0, Math.floor(y0)); y < Math.min(H, y1); y++) for (let x = Math.max(0, Math.floor(x0)); x < Math.min(W, x1); x++) cost[y * W + x] = 1; };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (this.grid[y * W + x] && !this.solidCell(x, y - 1)) near(x - 2, x + 3, y - 3, y);
    for (const e of this.ents) { if (e.k === 'spring') near(e.x - 1, e.x + 2, e.y - 6, e.y + 1); else if (e.k === 'zone' && e.ay < 0) near(e.x, e.x + e.w, e.y - 1, e.y + e.h); else if (e.k === 'zone' && e.g) near(e.x, e.x + e.w, e.y, e.y + e.h); else if (e.k === 'hook') near(e.x - 4, e.x + 5, e.y - 1, e.y + 6); else if (e.circ) near(e.x - e.circ, e.x + e.w + e.circ, e.y - e.circ - 2, e.y + e.circ + 1); else if (e.w && e.way) near(Math.min(e.x, e.x + (e.to ? e.to[0] : 0)) - 1, Math.max(e.x, e.x + (e.to ? e.to[0] : 0)) + e.w + 1, Math.min(e.y, e.y + (e.to ? e.to[1] : 0)) - 3, Math.max(e.y, e.y + (e.to ? e.to[1] : 0)) + 1); }
    if (shut) for (const e of this.ents) if (e.k === 'door' && !this.test(e.cond)) for (let y = e.y | 0; y < Math.min(H, e.y + e.h); y++) cost[y * W + e.x] = 60;
    let q = []; const push = (r, v) => { (q[v] || (q[v] = [])).push(r); d[r] = v; };
    for (let y = ex.y; y < ex.y + 2; y++) for (let x = ex.x; x < ex.x + 3; x++) if (x < W && y < H) push(y * W + x, 0);
    for (let v = 0; v < q.length; v++) for (const r of q[v] || []) { if (d[r] !== v) continue; const x = r % W, y = (r / W) | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = x + a, w = y + b; if (u < 0 || w < 0 || u >= W || w >= H) continue; const k = w * W + u, c = v + cost[r]; if (!this.grid[k] && d[k] > c) push(k, c); } }
    const s = this.level.start; this.d0 = this.distAt(s[0] * T, s[1] * T) || 1;
  }
  distAt(px, py) { const x = clamp((px / T) | 0, 0, this.W - 1), y = clamp((py / T) | 0, 0, this.H - 1); return this.dist[y * this.W + x]; }
  progress() { let b = 1e6; for (let i = 0; i < this.n; i++) if (this.p(i, ON)) b = Math.min(b, this.distAt(this.p(i, X) + DX, this.p(i, Y) + DY)); return clamp(1 - b / this.d0, 0, 1); }
  leader() { let b = 1e7, k = 0; for (let i = 0; i < this.n; i++) if (this.p(i, ON)) { const d = this.distAt(this.p(i, X) + DX, this.p(i, Y) + DY); if (d < b) { b = d; k = i; } } return k; }

  // ── Accès à l'état ──
  p(i, f) { return this.S[GF + i * PF + f]; }
  e(i, f = 0) { return this.S[this.E0 + i * EF + f]; }
  setE(i, f, v) { this.S[this.E0 + i * EF + f] = v; }
  save() { return this.S.slice(); }
  load(s) { this.S.set(s); this.place(); }
  emit(t, a) { if (!this.quiet) this.events.push([t, a]); }

  reset() {
    this.S.fill(0); this.S[CP] = -1;
    for (const e of this.ents) { if (e.k === 'crate') { this.setE(e.i, 0, e.x * T); this.setE(e.i, 1, e.y * T); } if (e.k === 'mover') this.setE(e.i, 0, e.ph || 0); }
    for (let i = 0; i < this.n; i++) this.S[GF + i * PF + ON] = 1;
    this.back = this.S.slice(this.E0, this.W0); this.spawn(); this.place();
  }
  spawnPoint() { const c = this.S[CP]; return c >= 0 ? [this.cps[c].x, this.cps[c].y] : this.level.start; }
  /** Sol disponible autour du point de départ, en pixels. */
  ground(sx, sy) { const ok = (c) => !this.solidCell(c, sy) && !this.crates.some((e) => this.e(e.i) < (c + 1) * T && this.e(e.i) + this.bw[e.i] > c * T && this.e(e.i, 1) < (sy + 1) * T - 1 && this.e(e.i, 1) + this.bh[e.i] > sy * T) && (this.solidCell(c, sy + 1) || this.dyn.some((e) => e.k === 'plat' && c >= e.x && c < e.x + (e.w || 1) && e.y === sy + 1)); let a = sx, b = sx; while (sx - a < 5 && a > 0 && ok(a - 1)) a--; while (b - sx < 5 && b < this.W - 1 && ok(b + 1)) b++; return [a * T, (b + 1) * T]; }
  /** Départ côte à côte ; quand la place manque, les suivants se tiennent sur la tête des premiers. */
  spawn() {
    const [sx, sy] = this.spawnPoint(), on = this.onList(), n = on.length, [a, b] = this.ground(sx, sy), row = clamp(Math.floor((b - a - 4 - PW) / (TIGHT[n] + .5)) + 1, 1, n), gap = row > 1 ? Math.min(30, (b - a - 4 - PW) / (row - 1)) : 0, x0 = clamp(sx * T + 3 + (row - 1) / 2 * gap, a + 2 + (row - 1) * gap, b - 2 - PW);
    on.forEach((i, r) => {
      const o = GF + i * PF, S = this.S, pv = S[o + PV]; for (let f = 0; f < PF; f++) if (f !== ON) S[o + f] = 0;
      S[o + X] = x0 - (r % row) * gap; S[o + Y] = (sy + 1) * T - PH * (1 + Math.floor(r / row)); S[o + FC] = 1; S[o + PV] = pv; S[o + LX] = S[o + X] + DX; S[o + LY] = S[o + Y] + DY;
    });
    this.S.fill(0, this.W0);
  }
  /** Retour de toute l'équipe au dernier checkpoint ; les mécanismes reprennent l'état qu'ils avaient à ce moment-là. */
  respawn() { this.S.set(this.back, this.E0); this.S[DEAD] = 0; this.S[RST] = 0; this.spawn(); this.place(); this.emit('respawn'); }
  setOn(i, v) { if (!!this.p(i, ON) === !!v) return; this.S[GF + i * PF + ON] = v ? 1 : 0; this.respawn(); }
  onList() { const o = []; for (let i = 0; i < this.n; i++) if (this.S[GF + i * PF + ON]) o.push(i); return o; }

  // ── Signaux et entités mobiles ──
  test(c) { if (!c) return true; for (const and of c) { let ok = true; for (const [id, v] of and) if (!!this.sig[id] !== v) { ok = false; break; } if (ok) return true; } return false; }
  signals() { for (const id of this.sigIds) this.sig[id] = false; for (const e of this.trig) if (e.id && this.e(e.i) > 0) this.sig[e.id] = true; }
  moverAt(e, u) {
    if (e.circ) { const a = (u / e.per + (e.a0 || 0)) * 2 * Math.PI; return [e.x * T + Math.cos(a) * e.circ * T, e.y * T + Math.sin(a) * e.circ * T]; }
    const s = e.sig ? u : .5 - .5 * Math.cos(2 * Math.PI * u / e.per); return [(e.x + e.to[0] * s) * T, (e.y + e.to[1] * s) * T];
  }
  /** Recalcule les boîtes à partir de l'état (après load, ou au début d'un pas). */
  place() {
    this.signals(); const t = this.S[TK];
    for (const e of this.ents) {
      const i = e.i;
      switch (e.k) {
        case 'door': { const o = this.e(i); this.act[i] = o < .98 ? 1 : 0; const d = e.h * T * (1 - o); this.bh[i] = d; if (e.up === false) this.by_[i] = (e.y + e.h) * T - d; break; }
        case 'mover': { const q = this.moverAt(e, e.cond ? this.e(i) : t + (e.ph || 0)); this.bx[i] = q[0]; this.by_[i] = q[1]; this.act[i] = 1; break; }
        case 'hook': case 'saw': { if (e.per) { const q = this.moverAt(e, t + (e.ph || 0)); this.bx[i] = q[0]; this.by_[i] = q[1]; } break; }
        case 'crate': this.bx[i] = this.e(i); this.by_[i] = this.e(i, 1); this.act[i] = 1; break;
        case 'fall': this.by_[i] = e.y * T + this.e(i, 1); this.act[i] = this.e(i, 1) < 400 ? 1 : 0; break;
        case 'blink': this.act[i] = this.e(i) ? 1 : 0; break;
        case 'plat': this.act[i] = 1; break;
        case 'scale': this.by_[i] = (e.y + this.e(i) * e.range) * T; this.act[i] = 1; break;
        case 'laser': this.act[i] = this.test(e.cond) && (!e.per || ((t + (e.ph || 0)) % e.per) < e.per * (e.duty || .5)) ? 1 : 0; break;
        case 'zone': this.act[i] = this.test(e.cond) && (!e.per || ((t + (e.ph || 0)) % e.per) < e.per * (e.duty || .5)) ? 1 : 0; break;
      }
    }
  }

  // ── Collisions ──
  cellHit(x, y, w, h) {
    const x0 = Math.floor(x / T), x1 = Math.ceil((x + w) / T) - 1, y0 = Math.floor(y / T), y1 = Math.ceil((y + h) / T) - 1;
    for (let b = y0; b <= y1; b++) for (let a = x0; a <= x1; a++) if (this.solidCell(a, b)) return true; return false;
  }
  isBlock(e) { return this.act[e.i] && !e.way && e.k !== 'plat' && e.k !== 'scale'; }
  over(i, x, y, w, h) { return x < this.bx[i] + this.bw[i] && x + w > this.bx[i] && y < this.by_[i] + this.bh[i] && y + h > this.by_[i]; }
  free(x, y, w, h, skip) { if (this.cellHit(x, y, w, h)) return false; for (const e of this.dyn) if (e.i !== skip && this.isBlock(e) && this.over(e.i, x, y, w, h)) return false; return true; }
  /** Déplacement horizontal avec arrêt net. Renvoie 0, 1 (décor) ou 2 + index d'entité. */
  goX(o, dx) {
    const S = this.S, y = S[o + Y]; let nx = S[o + X] + dx, hit = 0; const mx = this.W * T - PW; if (nx < 0) { nx = 0; hit = 1; } else if (nx > mx) { nx = mx; hit = 1; }
    if (dx > 0) { const c = Math.ceil((nx + PW) / T) - 1; for (let b = Math.floor(y / T), e = Math.ceil((y + PH) / T) - 1; b <= e; b++) if (this.solidCell(c, b) && S[o + X] + PW <= c * T + .01) { nx = Math.min(nx, c * T - PW); hit = 1; } }
    else if (dx < 0) { const c = Math.floor(nx / T); for (let b = Math.floor(y / T), e = Math.ceil((y + PH) / T) - 1; b <= e; b++) if (this.solidCell(c, b) && S[o + X] >= (c + 1) * T - .01) { nx = Math.max(nx, (c + 1) * T); hit = 1; } }
    for (const e of this.dyn) if (this.isBlock(e)) { const i = e.i; if (y + PH <= this.by_[i] + .01 || y >= this.by_[i] + this.bh[i] - .01) continue; if (dx > 0 && S[o + X] + PW <= this.bx[i] + 1 && nx + PW > this.bx[i]) { nx = Math.min(nx, this.bx[i] - PW); hit = 2 + i; } else if (dx < 0 && S[o + X] >= this.bx[i] + this.bw[i] - 1 && nx < this.bx[i] + this.bw[i]) { nx = Math.max(nx, this.bx[i] + this.bw[i]); hit = 2 + i; } }
    S[o + X] = nx; return hit;
  }
  goY(o, dy) {
    const S = this.S, x = S[o + X], y = S[o + Y]; let ny = y + dy, hit = 0; const c0 = Math.floor(x / T), c1 = Math.ceil((x + PW) / T) - 1;
    if (dy >= 0) {
      const b = Math.ceil((ny + PH) / T) - 1; if (y + PH <= b * T + .01) for (let a = c0; a <= c1; a++) if (this.solidCell(a, b)) { ny = b * T - PH; hit = 1; break; }
      for (const e of this.dyn) { const i = e.i; if (!this.act[i] || x >= this.bx[i] + this.bw[i] || x + PW <= this.bx[i]) continue; const top = this.by_[i]; if (y + PH <= top + Math.max(2, Math.abs(this.mdy[i]) + 1) && ny + PH >= top) { ny = top - PH; hit = 2 + i; } }
    } else {
      const b = Math.floor(ny / T); if (y >= (b + 1) * T - .01) for (let a = c0; a <= c1; a++) if (this.solidCell(a, b)) {
        const lo = a * T, hi = lo + T;                            // coin accroché de peu : on glisse à côté au lieu de se cogner
        if (x + PW - lo <= 7 && this.free(lo - PW, ny, PW, PH)) { S[o + X] = lo - PW; break; } if (hi - x <= 7 && this.free(hi, ny, PW, PH)) { S[o + X] = hi; break; }
        ny = (b + 1) * T; hit = 1; break;
      }
      for (const e of this.dyn) if (this.isBlock(e) && this.over(e.i, x, ny, PW, PH) && y >= this.by_[e.i] + this.bh[e.i] - 1) { ny = this.by_[e.i] + this.bh[e.i]; hit = 2 + e.i; }
    }
    S[o + Y] = ny; return hit;
  }

  // ── Corde : enroulement exact par balayage de triangle ──
  /** Premier coin rencontré quand le brin pivote autour de P, de A vers B. */
  sweep(px, py, ax, ay, bx, by) {
    const s = (ax - px) * (by - py) - (ay - py) * (bx - px); if (Math.abs(s) < 1e-7) return -1; const g = s > 0 ? 1 : -1;
    const x0 = Math.min(px, ax, bx), x1 = Math.max(px, ax, bx), y0 = Math.min(py, ay, by), y1 = Math.max(py, ay, by); let best = -1, bt = 1e9;
    for (let i = this.col[clamp(Math.floor(x0 / T), 0, this.W)], z = this.col[clamp(Math.floor(x1 / T) + 1, 0, this.W + 1)]; i < z; i++) {
      const cx = this.cx[i], cy = this.cy[i]; if (cx < x0 || cx > x1 || cy < y0 || cy > y1) continue; const dx = cx - px, dy = cy - py, d2 = dx * dx + dy * dy; if (d2 < 1e-6) continue;
      const u = g * ((ax - px) * dy - (ay - py) * dx), v = g * (dx * (by - py) - dy * (bx - px)); if (u < -1e-7 || v <= 1e-7) continue;
      if (g * ((bx - ax) * (cy - ay) - (by - ay) * (cx - ax)) <= 1e-7) continue;            // au-delà du bout du brin
      const q = u / Math.sqrt(d2); if (q < bt - 1e-9 || (Math.abs(q - bt) <= 1e-9 && d2 > ((this.cx[best] - px) ** 2 + (this.cy[best] - py) ** 2))) { bt = q; best = i; }
    }
    return best;
  }
  /** Bout d'une corde déplacé de A0 à A1. dir = 1 : côté du premier joueur ; -1 : côté du second. ox, oy = autre bout. */
  drag(w, dir, a0x, a0y, a1x, a1y, ox, oy) {
    const S = this.S;
    for (let k = 0; k < 10; k++) {
      const n = S[w]; let px = ox, py = oy; if (n) { const c = Math.abs(dir > 0 ? S[w + 1] : S[w + n]) - 1; px = this.cx[c]; py = this.cy[c]; }
      const c = this.sweep(px, py, a0x, a0y, a1x, a1y); if (c < 0 || n >= WM) break;
      const x = this.cx[c], y = this.cy[c], cr = dir > 0 ? (x - a1x) * (py - y) - (y - a1y) * (px - x) : (x - px) * (a1y - y) - (y - py) * (a1x - x), id = (cr >= 0 ? 1 : -1) * (c + 1);
      if (dir > 0) { for (let q = n; q >= 1; q--) S[w + q + 1] = S[w + q]; S[w + 1] = id; } else S[w + n + 1] = id; S[w] = n + 1;
      // point de A0A1 aligné avec le pivot et le coin : le brin restant repart de là
      const ex = a1x - a0x, ey = a1y - a0y, fx = x - px, fy = y - py, de = ex * fy - ey * fx; if (Math.abs(de) > 1e-9) { const t = clamp(((px - a0x) * fy - (py - a0y) * fx) / de, 0, 1); a0x += ex * t; a0y += ey * t; }
    }
    for (let k = 0; k < 10; k++) {                                                           // déroulement
      const n = S[w]; if (!n) break; const id = dir > 0 ? S[w + 1] : S[w + n], c = Math.abs(id) - 1, x = this.cx[c], y = this.cy[c]; let qx = ox, qy = oy;
      if (n > 1) { const d = Math.abs(dir > 0 ? S[w + 2] : S[w + n - 1]) - 1; qx = this.cx[d]; qy = this.cy[d]; }
      const cr = dir > 0 ? (x - a1x) * (qy - y) - (y - a1y) * (qx - x) : (x - qx) * (a1y - y) - (y - qy) * (a1x - x); if (cr * Math.sign(id) > 0) break;
      if (dir > 0) for (let q = 1; q < n; q++) S[w + q] = S[w + q + 1]; S[w + n] = 0; S[w] = n - 1;
      const c2 = this.sweep(qx, qy, x, y, a1x, a1y); if (c2 >= 0 && c2 !== c) { const u = this.cx[c2], v = this.cy[c2], r = dir > 0 ? (u - a1x) * (qy - v) - (v - a1y) * (qx - u) : (u - qx) * (a1y - v) - (v - qy) * (a1x - u), m = S[w], nid = (r >= 0 ? 1 : -1) * (c2 + 1); if (dir > 0) { for (let q = m; q >= 1; q--) S[w + q + 1] = S[w + q]; S[w + 1] = nid; } else S[w + m + 1] = nid; S[w] = m + 1; break; }
    }
  }
  wrapRopes(on) {
    const S = this.S;
    for (let r = 0; r + 1 < on.length; r++) {
      const a = GF + on[r] * PF, b = GF + on[r + 1] * PF, w = this.W0 + r * (WM + 1), ax = S[a + X] + DX, ay = S[a + Y] + DY, bx = S[b + X] + DX, by = S[b + Y] + DY;
      this.drag(w, 1, S[a + LX], S[a + LY], ax, ay, S[b + LX], S[b + LY]); this.drag(w, -1, S[b + LX], S[b + LY], bx, by, ax, ay);
    }
    for (const i of on) { const o = GF + i * PF; S[o + LX] = S[o + X] + DX; S[o + LY] = S[o + Y] + DY; }
  }
  /** Points de passage de la corde r (du joueur a au joueur b), pour le calcul et l'affichage. */
  path(r, a, b) { const S = this.S, w = this.W0 + r * (WM + 1), o = [[this.p(a, X) + DX, this.p(a, Y) + DY]]; for (let k = 1; k <= S[w]; k++) { const c = Math.abs(S[w + k]) - 1; o.push([this.cx[c], this.cy[c]]); } o.push([this.p(b, X) + DX, this.p(b, Y) + DY]); return o; }
  ropeInfo(on, R) {
    const S = this.S; let m = 0;
    for (let r = 0; r + 1 < on.length; r++) {
      const a = GF + on[r] * PF, b = GF + on[r + 1] * PF, w = this.W0 + r * (WM + 1), n = S[w], ax = S[a + X] + DX, ay = S[a + Y] + DY, bx = S[b + X] + DX, by = S[b + Y] + DY; let q = R[m] || (R[m] = {}); q.a = a; q.b = b; q.l = 0; let fx = bx, fy = by, gx = ax, gy = ay, len = 0;
      if (n) { const c = Math.abs(S[w + 1]) - 1, d = Math.abs(S[w + n]) - 1; fx = this.cx[c]; fy = this.cy[c]; gx = this.cx[d]; gy = this.cy[d]; for (let k = 1; k < n; k++) { const u = Math.abs(S[w + k]) - 1, v = Math.abs(S[w + k + 1]) - 1; len += Math.hypot(this.cx[u] - this.cx[v], this.cy[u] - this.cy[v]); } }
      const da = Math.hypot(fx - ax, fy - ay) || 1e-6, db = Math.hypot(gx - bx, gy - by) || 1e-6; q.ux = (fx - ax) / da; q.uy = (fy - ay) / da; q.wx = (gx - bx) / db; q.wy = (gy - by) / db; q.len = n ? len + da + db : da; q.sl = ROPE - q.len; m++;
    }
    return m;
  }

  // ── Contacts entre joueurs : on ne se traverse pas, on se pousse ──
  /** Paires proches (moins de « far » pixels) : a à gauche de b, ou a au-dessus de b (up). À plus de quatre, la sortie est trop étroite : on s'y superpose. */
  pairs(on, far, side) {
    const cw = TIGHT[on.length], S = this.S, K = this.K || (this.K = []), many = on.length > 4; let m = 0;
    for (let u = 0; u < on.length; u++) for (let v = u + 1; v < on.length; v++) {
      let a = GF + on[u] * PF, b = GF + on[v] * PF; const gx = Math.abs(S[a + X] - S[b + X]) - cw, gy = Math.abs(S[a + Y] - S[b + Y]) - PH;
      if (gx > far || gy > far || S[a + HK] || S[b + HK] || (many && S[a + INX] && S[b + INX])) continue;
      const h = gy < -4 && gx > -DEEP && (gx > -5 || gx > gy); if (!h && (side || gx > -5 || gy < -DEEP)) continue;
      const f = h ? X : Y; if (S[a + f] > S[b + f]) { const t = a; a = b; b = t; } if (!h && S[a + RID] === (b - GF) / PF + 1 && !this.C[(a - GF) / PF].wu) continue;
      const q = K[m] || (K[m] = {}); q.a = a; q.b = b; q.f = f; q.up = !h; q.gap = h ? gx : gy; q.l = 0; m++;
    }
    return m;
  }
  /** Attelages : un marcheur entraîne ceux qu'il pousse (contact) et ceux qu'il tire (corde tendue), de proche en proche, sauf s'ils sont ancrés.
   *  Plus il y a de monde à entraîner, plus il est lent ; à plusieurs marcheurs, la charge se partage. Un joueur coincé bloque ceux qui le touchent. */
  haul(on, m, mr) {
    const C = this.C, K = this.K, R = this.R, id = (o) => (o - GF) / PF, walks = (c, d) => c.gr && !c.br && c.w && c.dir === d;
    for (let k = 1; k < on.length; k++) for (let q = 0; q < m; q++) { if (K[q].gap >= .1) continue; const a = C[id(K[q].a)], b = C[id(K[q].b)]; if (K[q].up) { if (a.wu) b.wu = 1; continue; } if (a.wl) b.wl = 1; if (b.wr) a.wr = 1; }
    for (const i of on) {
      if (!walks(C[i], C[i].dir) || !C[i].dir) continue;
      const seen = new Map([[i, C[i].dir]]), todo = [i], load = []; let crew = 1;
      const add = (j, d, u, v) => {                                                          // u : le voisin est entraîné par ce côté ; v : sens dans lequel il part
        if (seen.has(j)) return; const c = C[j]; if (walks(c, d)) { crew++; seen.set(j, d); todo.push(j); return; }
        if (!u || !c.w || c.br || (c.gr && c.dir)) return; seen.set(j, v); load.push(j); if (c.gr) todo.push(j);
      };
      while (todo.length) {
        const x = todo.pop(), d = seen.get(x), o = C[x].o;
        for (let q = 0; q < m; q++) { const { a, b, up, gap } = K[q]; if (up || gap > 1.5 || (a !== o && b !== o)) continue; add(id(a === o ? b : a), d, (a === o) === (d > 0), d); }
        for (let q = 0; q < mr; q++) { const t = R[q]; if (t.sl > 1.5 || (t.a !== o && t.b !== o)) continue; const f = t.a === o, u = f ? t.ux : t.wx, v = f ? t.wx : t.ux; add(id(f ? t.b : t.a), d, u * d < -.2, Math.abs(v) > .2 ? Math.sign(v) : d); }
      }
      if (!load.length) continue; C[i].f = Math.max(C[i].f, WALK); C[i].tv = C[i].dir * RUN * Math.min(.7, HEAVY / Math.sqrt(load.length / crew)); for (const j of load) if (C[j].gr) C[j].f = Math.min(C[j].f, SHOVE, .5 * crew / load.length);
    }
  }
  /** Après le déplacement : écarte doucement ceux qui se recouvrent encore (arrivée en diagonale, plateforme, sortie du crochet). */
  separate(on) {
    const S = this.S;
    for (let it = 0; it < 3; it++) {
      const m = this.pairs(on, -.01); if (!m) return;
      for (let q = 0; q < m; q++) {
        const { a, b, f, up } = this.K[q], w = up ? PH : TIGHT[on.length], p = Math.min(up ? 4 : 2, S[a + f] + w - S[b + f]); if (p <= 0) continue; const go = (o, d) => { const z = S[o + f]; if (up) this.goY(o, d); else this.goX(o, d); return Math.abs(S[o + f] - z); };
        const da = go(a, -p / 2), db = go(b, p / 2), k = p - da - db; if (k > .001) { if (da < db) go(b, k); else go(a, -k); }
      }
    }
  }
  /** File de joueurs collée à la caisse e, du côté d'où l'on pousse vers d : ceux qui la touchent, puis ceux qui se tiennent derrière. */
  queue(on, e, d) {
    const S = this.S, i = e.i, set = on.filter((j) => { const o = GF + j * PF; return !S[o + HK] && S[o + Y] + PH > this.by_[i] + 2 && S[o + Y] < this.by_[i] + this.bh[i] - 2 && Math.abs(d > 0 ? this.bx[i] - S[o + X] - PW : S[o + X] - this.bx[i] - this.bw[i]) < 1.8; }); if (!set.length) return set;
    const m = this.pairs(on, 1.8, true); for (let k = 0; k < set.length; k++) { const o = GF + set[k] * PF; for (let q = 0; q < m; q++) { const { a, b } = this.K[q], z = d > 0 ? (b === o ? a : 0) : a === o ? b : 0, j = (z - GF) / PF; if (z && !set.includes(j)) set.push(j); } }
    return set;
  }
  /** Poussée sur chaque caisse. Elle ne bouge pas si, de l'autre côté, la file est coincée contre un obstacle. */
  pushCrates(on) {
    const S = this.S, C = this.C;
    for (const e of this.crates) {
      const Q = [this.queue(on, e, 1), this.queue(on, e, -1)]; Q.forEach((q, k) => { const d = k ? -1 : 1; for (const j of q) if (C[j].gr && C[j].dir === d) { e.push += d; C[j].pc = e; } });
      if (e.push) { const d = Math.sign(e.push); for (const j of Q[d > 0 ? 1 : 0]) { const o = GF + j * PF; if (!this.free(S[o + X] + d * 2, S[o + Y] + 1, PW, PH - 3, e.i)) e.push = 0; } }
    }
  }
  /** Joueur du dessous de la pile (soi-même si on touche le sol). */
  base(j) { for (let k = 0; k < MAXP && this.p(j, RID); k++) j = this.p(j, RID) - 1; return j; }

  // ── Un pas de 1/60 s ──
  step(inp) {
    const S = this.S; S[TK]++;
    if (S[DONE]) return; if (S[DEAD] > 0) { if (--S[DEAD] <= 0) this.respawn(); return; }
    S[TIME]++;
    const on = this.onList(), n = on.length; if (!n) return;
    this.stepEnts(on);
    const C = this.C || (this.C = Array.from({ length: MAXP }, () => ({}))), R = this.R || (this.R = []);
    // 1. entrées, sauts, actions, forces
    let rst = 0;
    for (const i of on) {
      const o = GF + i * PF, b = inp[i] | 0, pv = S[o + PV], c = C[i], dir = (b & R_ ? 1 : 0) - (b & L_ ? 1 : 0); S[o + PV] = b; if (b & X_) rst++;
      if (dir) S[o + FC] = dir; if (S[o + CD] > 0) S[o + CD]--; if (S[o + SQ]) S[o + SQ] *= .8;
      const jp = (b & J_) && !(pv & J_), ap = (b & A_) && !(pv & A_); if (jp) S[o + BUF] = LATE; else if (S[o + BUF] > 0) S[o + BUF]--;
      let gr = S[o + GR]; if (gr) S[o + COY] = LATE; else if (S[o + COY] > 0) S[o + COY]--;
      if (ap) for (const e of this.trig) if (e.k === 'lever' && this.over(e.i, S[o + X] - 8, S[o + Y] - 8, PW + 16, PH + 16)) { this.setE(e.i, 0, this.e(e.i) ? 0 : 1); this.emit('lever', e.i); S[o + CD] = 12; }
      // crochet
      if (S[o + HK]) { if (S[o + BUF] > 0 || (ap && S[o + CD] <= 0)) { if (S[o + BUF] > 0) { S[o + VY] = -8.6; S[o + VX] = dir * RUN; this.emit('jump', i); } S[o + HK] = 0; S[o + BUF] = 0; S[o + CD] = 18; S[o + JH] = 1; } }
      else if ((b & A_) && S[o + CD] <= 0 && !gr) for (const e of this.hooks) { const hx = this.bx[e.i] + T / 2, hy = this.by_[e.i] + T / 2, dx = hx - S[o + X] - DX, dy = hy - S[o + Y] - DY; if (dx * dx + dy * dy < HOOKR * HOOKR) { S[o + HK] = e.i + 1; S[o + CD] = 10; S[o + VX] = S[o + VY] = 0; gr = S[o + GR] = 0; this.emit('hook', i); break; } }
      c.w = S[o + HK] ? 0 : 1; c.o = o; c.dir = dir; c.tn = 0; c.pc = null;
      if (!S[o + HK]) {
        if (S[o + BUF] > 0 && (gr || S[o + COY] > 0)) {
          let load = 0; for (const j of on) if (S[GF + j * PF + RID] === i + 1) load = 1;
          S[o + VY] = load ? -6.2 : -JV; if (gr >= 2) { S[o + VX] += this.mdx[gr - 2]; S[o + VY] += Math.min(0, this.mdy[gr - 2]); } S[o + BUF] = S[o + COY] = 0; S[o + JH] = 1; S[o + SQ] = -.35; gr = S[o + GR] = 0; S[o + RID] = 0; this.emit('jump', i);
        } else if (S[o + JH] && !(b & J_)) { if (S[o + VY] < -3) S[o + VY] *= .5; S[o + JH] = 0; }
        if (S[o + VY] >= 0) S[o + JH] = 0;
        let g = G, ax = 0; const cx = S[o + X] + DX, cy = S[o + Y] + DY;
        for (const z of this.zones) if (this.act[z.i] && this.over(z.i, cx, cy, 0, 0)) { if (z.g !== undefined) g *= z.g; ax += z.ax || 0; g += z.ay || 0; }
        S[o + VY] = Math.min(S[o + VY] + g, 11); S[o + VX] += ax;
      }
      const br = !!gr && !!(b & A_) && !S[o + RID]; if (br && !S[o + BR]) this.emit('brace', i); S[o + BR] = br ? 1 : 0;
      // moteur au sol = contrainte bornée (frottement) ; en l'air = petite poussée
      c.gr = gr; c.br = br; c.tv = br ? 0 : dir * RUN; c.f = br ? HOLD : dir && S[o + VX] * dir >= -.05 ? WALK : FR; c.m = 0; c.nn = 0; c.cv = -1; c.sv = 0;
      if (gr) { const f = this.surface(o); if (f) { if (f.k === 'ice') c.f = br ? 1.6 : dir ? .12 : .035; else c.sv = f.v * (this.test(f.cond) ? 1 : f.alt || 0); } if (S[o + RID]) c.cv = S[o + RID] - 1; }
      else if (dir && !S[o + HK]) { const v = S[o + VX]; if (v * dir < RUN) S[o + VX] = dir > 0 ? Math.min(RUN, v + AIR) : Math.max(-RUN, v - AIR); }
      c.wl = S[o + X] <= .01 || !this.free(S[o + X] - 1, S[o + Y] + 1, PW, PH - 3) ? 1 : 0; c.wr = S[o + X] >= this.W * T - PW - .01 || !this.free(S[o + X] + 1, S[o + Y] + 1, PW, PH - 3) ? 1 : 0; if (c.wl && c.wr) c.wl = c.wr = 0; c.wu = n > 1 && !this.free(S[o + X] + 7, S[o + Y] - 1, PW - 14, 4) ? 1 : 0;
    }
    if (rst >= Math.ceil(n / 2)) { if (++S[RST] > 45) { this.kill(-1); return; } } else S[RST] = 0;
    // 2. résolution simultanée : cordes, frottements, appuis
    const m = this.ropeInfo(on, R), kc = this.pairs(on, 40), K = this.K; this.haul(on, kc, m);
    for (let it = 0, z = 10 + 2 * n; it < z; it++) {
      for (let q = 0; q < m; q++) {
        const r = R[it & 1 ? m - 1 - q : q], ia = (r.a - GF) / PF, ib = (r.b - GF) / PF, wa = C[ia].w, wb = C[ib].w; if (wa + wb === 0) continue;
        const pd = -(r.ux * S[r.a + VX] + r.uy * S[r.a + VY]) - (r.wx * S[r.b + VX] + r.wy * S[r.b + VY]), bd = r.sl >= 0 ? r.sl : Math.max(-6, r.sl * .35), l = Math.max(0, r.l + (pd - bd) / (wa + wb)), d = l - r.l; r.l = l; if (!d) continue;
        S[r.a + VX] += r.ux * d * wa; S[r.a + VY] += r.uy * d * wa; S[r.b + VX] += r.wx * d * wb; S[r.b + VY] += r.wy * d * wb;
      }
      for (const i of on) {
        const c = C[i], o = c.o; if (!c.w) continue;
        if (c.gr) {
          const cvx = c.cv >= 0 ? S[GF + c.cv * PF + VX] : c.sv, cvy = c.cv >= 0 ? S[GF + c.cv * PF + VY] : 0, d = clamp(c.m + c.tv + cvx - S[o + VX], -c.f, c.f) - c.m; c.m += d; S[o + VX] += d;
          const nn = Math.max(0, c.nn + S[o + VY] - cvy); S[o + VY] -= nn - c.nn; c.nn = nn;
        }
        if (c.wl && S[o + VX] < 0) S[o + VX] = 0; if (c.wr && S[o + VX] > 0) S[o + VX] = 0; if (c.wu && S[o + VY] < 0) S[o + VY] = 0;
      }
      for (let q = 0; q < kc; q++) { const k = K[q], v = k.up ? VY : VX; if (k.up && C[(k.b - GF) / PF].gr) continue; const l = Math.max(0, k.l + (S[k.a + v] - S[k.b + v] - Math.max(0, k.gap)) / 2), d = l - k.l; if (d) { k.l = l; S[k.a + v] -= d; S[k.b + v] += d; } }
    }
    for (const i of on) if (C[i].gr && Math.abs(S[C[i].o + VY]) < .06) S[C[i].o + VY] = 0;
    let ten = 0; for (let q = 0; q < m; q++) { const l = R[q].ten = R[q].l; if (l > ten) ten = l; if (l > .05) { C[(R[q].a - GF) / PF].tn = 1; C[(R[q].b - GF) / PF].tn = 1; } } if (ten > 2.2) this.emit('taut', ten);
    // 3. déplacement avec collisions
    for (const e of this.crates) e.push = 0;
    const order = on.slice().sort((a, b) => S[GF + b * PF + Y] - S[GF + a * PF + Y]);
    for (const i of order) {
      const c = C[i], o = c.o, S0 = S[o + VY];
      if (S[o + HK]) { const h = S[o + HK] - 1; S[o + X] += (this.bx[h] + T / 2 - DX - S[o + X]) * .35; S[o + Y] += (this.by_[h] + T / 2 + 16 - DY - S[o + Y]) * .35; S[o + VX] = S[o + VY] = 0; S[o + GR] = 0; continue; }
      const sp = Math.hypot(S[o + VX], S[o + VY]); if (sp > 17) { S[o + VX] *= 17 / sp; S[o + VY] *= 17 / sp; }
      const hx = this.goX(o, S[o + VX]); if (hx) S[o + VX] = 0;
      if (c.dir && !c.gr) this.mantle(o, c);
      const y0 = S[o + Y], hy = this.goY(o, S[o + VY]); let gr = 0, rid = 0;
      if (hy && S[o + VY] >= 0) gr = hy; else if (hy) S[o + VY] = 0;
      if (!gr && S[o + VY] >= 0 && c.gr && !hy) {                                              // reste collé à un appui mobile
        const s = S[o + Y]; const k = this.goY(o, 3); if (k >= 2 && this.act[k - 2]) gr = k; else if (k === 1) gr = 1; else S[o + Y] = s;
      }
      if (!gr && S[o + VY] >= 0) for (const j of on) if (j !== i) {                             // debout sur la tête d'un coéquipier
        const q = GF + j * PF, top = S[q + Y]; if (S[q + RID] === i + 1 || Math.abs(S[q + X] - S[o + X]) > PW - 5) continue;
        if (y0 + PH <= top + 4 + Math.max(0, S[q + VY] < 0 ? -S[q + VY] : 0) && S[o + Y] + PH >= top - 1 && S[o + VY] >= S[q + VY] - .6) { const d = top - PH - S[o + Y]; if (d < 0) this.goY(o, d); else S[o + Y] += d; gr = 1; rid = j + 1; break; }
      }
      if (gr) { if (!c.gr && S0 > 3) { S[o + SQ] = Math.min(.4, S0 * .04); this.emit('land', i); } S[o + VY] = rid ? Math.min(S[o + VY], S[GF + (rid - 1) * PF + VY]) : 0; }
      S[o + GR] = gr; S[o + RID] = rid; if (gr && Math.abs(S[o + VX] - c.sv) > .4) S[o + RUNT] += (S[o + VX] - c.sv); else if (!gr) S[o + RUNT] += S[o + VX] * .4;
      for (const e of this.springs) if (S[o + VY] >= 0 && gr && this.over(e.i, S[o + X] + 4, S[o + Y] + PH - 6, PW - 8, 8)) { S[o + VY] = -e.v; S[o + VX] += e.vx || 0; S[o + GR] = 0; S[o + RID] = 0; S[o + JH] = 0; S[o + COY] = 0; S[o + SQ] = -.4; this.setE(e.i, 0, 14); this.emit('spring', e.i); }
    }
    this.pushCrates(on); this.stepCrates(on); this.separate(on); this.wrapRopes(on); this.stepTriggers(on);
  }
  /** Rebord : un joueur qui pousse vers un bord manqué de peu se hisse dessus ; quand la corde tire, il monte de plus bas. */
  mantle(o, c) {
    const S = this.S, x = S[o + X], y = S[o + Y], feet = y + PH, max = c.tn ? REACH : EDGE; if (S[o + VY] < -4) return;
    const up = (d) => { S[o + VY] = Math.min(S[o + VY], -Math.sqrt(2 * G * (d + 5))); };
    const col = c.dir > 0 ? Math.floor((x + PW + 2) / T) : Math.floor((x - 2) / T), low = Math.floor((feet - 1) / T);
    for (let row = low, d; (d = feet - row * T) <= max; row--) if (this.solidCell(col, row) && !this.solidCell(col, row - 1)) { if (this.free(x + c.dir * 5, row * T - PH - 1, PW, PH) && this.free(x, row * T - PH - 1, PW, PH)) up(d); return; }
    if (S[o + VY] < -1) return;
    for (const e of this.dyn) {
      const i = e.i, k = feet - this.by_[i], x0 = this.bx[i], x1 = x0 + this.bw[i]; if (!this.act[i] || k <= 0 || k > (e.way ? max : EDGE) || e.k === 'door') continue;
      if (e.way ? x + PW > x0 - 3 && x < x1 + 3 : c.dir > 0 ? Math.abs(x + PW - x0) < 3 : Math.abs(x - x1) < 3) if (this.free(x + c.dir * 5, this.by_[i] - PH - 1, PW, PH, i)) { up(k); return; }
    }
  }
  surface(o) { const S = this.S, x = S[o + X] + DX, y = S[o + Y] + PH; for (const e of this.surf) if (x >= this.bx[e.i] && x <= this.bx[e.i] + this.bw[e.i] && Math.abs(y - this.by_[e.i]) < 3) return e; return null; }

  stepEnts(on) {
    const S = this.S; this.signals();
    for (const e of this.ents) {
      const i = e.i;
      if (e.k === 'fall') e.w8 = e.wait * (1 + .3 * (on.length - 2));                   // plus de monde à passer = plus de temps
      if (e.k === 'door') { const o = this.e(i), open = this.test(e.cond); let v = clamp(o + (open ? .08 : -.12), 0, 1); if (!open && v < o) { const h = e.h * T * (1 - v), y = e.up === false ? (e.y + e.h) * T - h : e.y * T; for (const j of on) if (this.rect(j, e.x * T, y, e.w * T, h)) v = o; for (const c of this.crates) if (this.over(c.i, e.x * T, y, e.w * T, h)) v = o; } if (open && !o) this.emit('door', i); if (v !== o) this.setE(i, 0, v); }
      else if (e.k === 'mover' && e.cond) { const u = this.e(i); let v = u; if (e.sig) v = clamp(u + (this.test(e.cond) ? 1 : -1) / e.per, 0, 1); else if (this.test(e.cond)) v = (u + 1) % e.per; this.setE(i, 0, v); }
      else if (e.k === 'fall') {
        const st = this.e(i); if (st === 0) { for (const j of on) if (this.p(j, GR) === i + 2) { this.setE(i, 0, 1); this.emit('crack', i); break; } }
        else { this.setE(i, 0, st + 1); if (st > e.w8) { this.setE(i, 2, Math.min(9, this.e(i, 2) + .4)); this.setE(i, 1, this.e(i, 1) + this.e(i, 2)); } if (st > e.w8 + 150) { let ok = true; for (const j of on) if (this.rect(j, e.x * T, e.y * T, e.w * T, T * .5)) ok = false; if (ok) { this.setE(i, 0, 0); this.setE(i, 1, 0); this.setE(i, 2, 0); } } }
      } else if (e.k === 'blink') { e.d8 = 1 - (1 - (e.duty || .5)) * (1.2 - .1 * on.length); const w = (S[TK] + (e.ph || 0)) % e.per < e.per * e.d8 && this.test(e.cond); let v = w ? 1 : 0; if (v && !this.e(i)) for (const j of on) if (this.rect(j, e.x * T, e.y * T, e.w * T, e.h * T)) v = 0; this.setE(i, 0, v); }
      else if (e.k === 'scale' && e.b !== undefined) {                                        // balance : deux plateaux liés
        const q = this.ents.find((k) => k.k === 'scale' && k.pair === e.pair && k !== e); let w = 0; for (const j of on) { let g = this.p(j, GR), r = j; for (let k = 0; k < 8 && this.p(r, RID); k++) { r = this.p(r, RID) - 1; g = this.p(r, GR); } if (g === i + 2) w++; else if (g === q.i + 2) w--; } for (const c of this.crates) { const g = this.e(c.i, 3); const m = this.mass(c, on.length); if (g === i + 2) w += m; else if (g === q.i + 2) w -= m; }
        const v = clamp(this.e(i, 1) * .9 + clamp(w, -3, 3) * .0009, -.011, .011); let s = clamp(this.e(i) + v, -1, 1); this.setE(i, 1, s === 1 || s === -1 ? 0 : v); this.setE(i, 0, s); this.setE(q.i, 0, -s);
      } else if (e.k === 'spring' && this.e(i) > 0) this.setE(i, 0, this.e(i) - 1);
      else if (e.k === 'plate' && this.e(i) > 0 && !e.latch) this.setE(i, 0, this.e(i) - 1);
    }
    const ox = this.ox || (this.ox = new Float64Array(this.ents.length)), oy = this.oy || (this.oy = new Float64Array(this.ents.length)); for (const e of this.dyn) { ox[e.i] = this.bx[e.i]; oy[e.i] = this.by_[e.i]; } this.place();
    for (const e of this.dyn) { const i = e.i; this.mdx[i] = this.bx[i] - ox[i]; this.mdy[i] = e.k === 'door' ? 0 : this.by_[i] - oy[i]; if (e.k === 'fall' && Math.abs(this.mdy[i]) > 40) this.mdy[i] = 0; }
    for (const c of this.crates) { const g = this.e(c.i, 3); if (g >= 2) { const q = g - 2; if (this.mdx[q] || this.mdy[q]) { const nx = this.bx[c.i] + this.mdx[q], ny = this.by_[c.i] + this.mdy[q]; if (!this.cellHit(nx, ny, this.bw[c.i], this.bh[c.i])) { this.mdx[c.i] = this.mdx[q]; this.mdy[c.i] = this.mdy[q]; this.bx[c.i] = nx; this.by_[c.i] = ny; this.setE(c.i, 0, nx); this.setE(c.i, 1, ny); } } } }
    // passagers entraînés, joueurs poussés
    for (const i of on) {
      const o = GF + i * PF; if (S[o + HK]) continue; let g = S[o + GR], r = i; for (let k = 0; k < 8 && this.p(r, RID); k++) { r = this.p(r, RID) - 1; g = this.p(r, GR); }
      if (g >= 2) { const q = g - 2; if (this.act[q]) { if (this.mdx[q]) this.goX(o, this.mdx[q]); if (this.mdy[q]) { if (this.mdy[q] < 0) { const y = S[o + Y]; this.by_[q] += 1e4; const h = this.goY(o, this.mdy[q]); this.by_[q] -= 1e4; if (h && S[o + Y] - y - this.mdy[q] > 3) { this.kill(i); return; } } else this.goY(o, this.mdy[q]); } } }
      for (const e of this.dyn) if (e.k === 'mover' && !e.way && this.rect(i, this.bx[e.i], this.by_[e.i], this.bw[e.i], this.bh[e.i], .5)) {
        const q = e.i, l = S[o + X] + PW - this.bx[q], rr = this.bx[q] + this.bw[q] - S[o + X], u = S[o + Y] + PH - this.by_[q], d = this.by_[q] + this.bh[q] - S[o + Y], k = Math.min(l, rr, u, d); let nx = S[o + X], ny = S[o + Y];
        if (k === l) nx -= l; else if (k === rr) nx += rr; else if (k === u) ny -= u; else ny += d;
        if (this.cellHit(nx + 1, ny + 1, PW - 2, PH - 2)) { this.kill(i); return; } S[o + X] = nx; S[o + Y] = ny; if (k === d && S[o + VY] < 0) S[o + VY] = 0;
      }
    }
  }
  rect(i, x, y, w, h, e = 0) { const a = this.p(i, X), b = this.p(i, Y); return a + e < x + w && a + PW - e > x && b + e < y + h && b + PH - e > y; }

  /** Une caisse lestée pèse plus lourd quand l'équipe est nombreuse, sinon personne ne pourrait monter sur l'autre plateau. */
  mass(c, n) { return c.m > 1 ? c.m + n - 2 : 1; }

  stepCrates(on) {
    for (const e of this.crates) {
      const i = e.i, w = this.bw[i], h = this.bh[i], need = Math.min(e.need || 1, on.length); let x = this.bx[i], y = this.by_[i], vy = this.e(i, 2); const x0 = x, y0 = y, d = Math.abs(e.push) >= need ? Math.sign(e.push) * 1.7 : this.surf.some((q) => q.k === 'ice' && x + w / 2 > this.bx[q.i] && x + w / 2 < this.bx[q.i] + this.bw[q.i] && Math.abs(y + h - this.by_[q.i]) < 3) ? this.e(i, 4) : 0;
      if (d && this.e(i, 3)) { this.bx[i] = -1e6; let nx = x + d; if (nx < 0 || nx + w > this.W * T || !this.free(nx, y, w, h - .5, i)) nx = d > 0 ? Math.floor((x + .01) / T) * T + (T - (w % T || T)) : x; if (this.free(nx, y, w, h - .5, i) && Math.abs(nx - x) <= 2) { x = nx; if (this.S[TK] % 14 === 0) this.emit('push', i); } this.bx[i] = x; } this.setE(i, 4, x - x0);
      vy = Math.min(vy + G, 9); let ny = y + vy, g = 0; const b = Math.ceil((ny + h) / T) - 1;
      for (let c = Math.floor(x / T), z = Math.ceil((x + w) / T) - 1; c <= z; c++) if (this.solidCell(c, b) && y + h <= b * T + .01) { ny = b * T - h; g = 1; }
      for (const q of this.dyn) { const j = q.i; if (j === i || !this.act[j] || x >= this.bx[j] + this.bw[j] || x + w <= this.bx[j]) continue; if (y + h <= this.by_[j] + 3 && ny + h >= this.by_[j]) { ny = this.by_[j] - h; g = 2 + j; } }
      if (g) { if (vy > 3) this.emit('thud', i); vy = 0; } y = ny; this.bx[i] = x; this.by_[i] = y; this.setE(i, 0, x); this.setE(i, 1, y); this.setE(i, 2, vy); this.setE(i, 3, g);
      if (x !== x0) for (const j of on) if (this.C[j].pc === e && this.C[j].dir === Math.sign(d)) this.goX(GF + j * PF, x - x0);
      for (const j of on) { const o = GF + j * PF; if (this.p(j, GR) === i + 2 && (x !== x0 || y !== y0)) { this.goX(o, x - x0); this.S[o + Y] = y - PH; } else if (this.rect(j, x, y, w, h, .5) && this.p(j, GR) !== i + 2) { const l = this.p(j, X) + PW / 2 < x + w / 2; this.S[o + X] = l ? x - PW : x + w; } }
      if (y > this.H * T + 60) { this.setE(i, 0, e.x * T); this.setE(i, 1, e.y * T); this.setE(i, 2, 0); }
    }
  }

  stepTriggers(on) {
    const S = this.S, n = on.length;
    for (const e of this.trig) {
      const i = e.i;
      if (e.k === 'plate') { let c = 0; for (const j of on) if (this.rect(this.base(j), e.x * T + 3, e.y * T + T - 8, e.w * T - 6, 8)) c++; for (const q of this.crates) if (this.over(q.i, e.x * T + 3, e.y * T + T - 8, e.w * T - 6, 8)) c += q.m || 1; const need = e.need === 'all' ? n : e.need === 'half' ? Math.max(1, n >> 1) : Math.min(e.need || 1, n); if (c >= need) { if (!(this.e(i) > 0)) this.emit('plate', i); this.setE(i, 0, 1 + (e.hold || 1)); } this.setE(i, 1, c); }
      else if (e.k === 'key' && !this.e(i)) for (const j of on) if (this.rect(j, e.x * T + 4, e.y * T + 4, T - 8, T - 8)) { this.setE(i, 0, 1); this.emit('key', i); break; }
    }
    this.signals();
    let all = !!this.exit && this.test(this.exit.cond);
    for (const j of on) { const inx = this.exit && this.rect(j, this.exit.x * T, this.exit.y * T, 3 * T, 2 * T) ? 1 : 0; if (inx && !this.p(j, INX)) this.emit('in', j); S[GF + j * PF + INX] = inx; if (!inx) all = false; }
    if (all) { S[DONE] = 1; this.emit('done'); return; }
    this.cps.forEach((c, k) => { if (k > S[CP]) for (const j of on) if (this.rect(j, c.x * T, (c.y - 1) * T, T, 2 * T)) { S[CP] = k; this.back = S.slice(this.E0, this.W0); this.emit('cp', k); break; } });
    for (const j of on) {
      if (this.p(j, Y) > this.H * T + 40) { this.kill(j); return; }
      for (const e of this.hot) {
        const i = e.i; if (e.k === 'saw') { const r = e.r * T, cx = this.bx[i] + T / 2, cy = this.by_[i] + T / 2, x = clamp(cx, this.p(j, X) + 3, this.p(j, X) + PW - 3), y = clamp(cy, this.p(j, Y) + 3, this.p(j, Y) + PH - 3); if ((x - cx) ** 2 + (y - cy) ** 2 < r * r * .82) { this.kill(j); return; } }
        else if (e.k === 'laser') { if (this.act[i] && this.rect(j, this.bx[i] + 10, this.by_[i] + 10, this.bw[i] - 20, this.bh[i] - 20, 4)) { this.kill(j); return; } }
        else { const v = e.d === 'l' || e.d === 'r'; if (this.rect(j, this.bx[i] + (v ? (e.d === 'l' ? 18 : 0) : 5), this.by_[i] + (v ? 5 : e.d === 'd' ? 0 : 18), v ? 14 : this.bw[i] - 10, v ? this.bh[i] - 10 : 14, 4)) { this.kill(j); return; } }
      }
    }
  }
  kill(i) { const S = this.S; if (S[DEAD] || S[DONE]) return; S[DEAD] = 42; if (i >= 0) S[FL]++; this.emit(i >= 0 ? 'die' : 'giveup', i); }
}
