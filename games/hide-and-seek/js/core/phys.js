// Collisions simplifiées (boîtes orientées dans une grille), contrôleur de personnage, lancer de rayon et navigation des IA.
export const SOLID = 1, SEE = 2, CAM = 4, DOOR = 8, MOV = 16;
export const R = .27, STEP = .36, GRAV = 17, H = [1.74, 1.12, .46], EYE = [1.6, 1.0, .32], SPEED = { walk: 1.75, run: 3.35, sprint: 5.2, crouch: 1.65, prone: .85 };
const CS = 2;

export class Phys {
  /** b : limites [x0, z0, x1, z1] ; terrain : hauteur du sol en un point (extérieur) ou null. */
  constructor(b, terrain) { this.b = b; this.h = terrain || null; this.w = Math.ceil((b[2] - b[0]) / CS) + 2; this.d = Math.ceil((b[3] - b[1]) / CS) + 2; this.cells = new Map(); this.stamp = 0; this.all = new Set(); this.thru = false; }
  key(x, z) { return (Math.floor((x - this.b[0]) / CS) + 1) + (Math.floor((z - this.b[1]) / CS) + 1) * this.w; }
  span(c) { const a = Math.abs(c.c), s = Math.abs(c.s), ex = c.hx * a + c.hz * s, ez = c.hx * s + c.hz * a, o = []; for (let i = Math.floor((c.x - ex - this.b[0]) / CS); i <= Math.floor((c.x + ex - this.b[0]) / CS); i++) for (let j = Math.floor((c.z - ez - this.b[1]) / CS); j <= Math.floor((c.z + ez - this.b[1]) / CS); j++) o.push(i + 1 + (j + 1) * this.w); return o; }
  /** Boîte de dimensions w × h × d posée en y, tournée de yaw autour de la verticale. */
  add(x, y, z, w, h, d, yaw = 0, f = 7, ref = null) { const c = { x, z, hx: w / 2, hz: d / 2, y0: y, y1: y + h, c: Math.cos(yaw), s: Math.sin(yaw), f, ref, k: 0, q: null }; this.link(c); return c; }
  link(c) { c.q = this.span(c); for (const k of c.q) { const l = this.cells.get(k); l ? l.push(c) : this.cells.set(k, [c]); } this.all.add(c); return c; }
  unlink(c) { if (!c.q) return; for (const k of c.q) { const l = this.cells.get(k), i = l ? l.indexOf(c) : -1; if (i >= 0) l.splice(i, 1); } c.q = null; this.all.delete(c); }
  set(c, x, y, z, yaw) { const h = c.y1 - c.y0; this.unlink(c); c.x = x; c.z = z; c.y0 = y; c.y1 = y + h; c.c = Math.cos(yaw); c.s = Math.sin(yaw); this.link(c); }
  near(x, z, r, cb) { const n = ++this.stamp, i0 = Math.floor((x - r - this.b[0]) / CS) + 1, i1 = Math.floor((x + r - this.b[0]) / CS) + 1, j0 = Math.floor((z - r - this.b[1]) / CS) + 1, j1 = Math.floor((z + r - this.b[1]) / CS) + 1; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const l = this.cells.get(i + j * this.w); if (l) for (let a = 0; a < l.length; a++) { const c = l[a]; if (c.k !== n) { c.k = n; cb(c); } } } }
  /** Distance² du point à la boîte (vue de dessus), 0 à l'intérieur. */
  static d2(c, x, z) { const dx = x - c.x, dz = z - c.z, u = Math.abs(dx * c.c - dz * c.s) - c.hx, v = Math.abs(dx * c.s + dz * c.c) - c.hz, a = u > 0 ? u : 0, b = v > 0 ? v : 0; return a * a + b * b; }
  /** Appui le plus haut sous un disque de rayon r, au plus up au-dessus de y. */
  ground(x, z, r, y, up = STEP, skip = 0, not = null) { let g = this.h ? this.h(x, z) : -50; this.on = null; this.near(x, z, r, (c) => { if (!(c.f & SOLID) || c.f & skip || c.y1 > y + up || c.y1 <= g || c === not || c.ref && c.ref === not) return; if (Phys.d2(c, x, z) < r * r) { g = c.y1; this.on = c; } }); return g; }
  /** Plafond : dessous le plus bas au-dessus de y. */
  roof(x, z, r, y, skip = 0, not = null) { let g = 1e3; this.near(x, z, r, (c) => { if (!(c.f & SOLID) || c.f & skip || c.y0 < y || c.y0 >= g || c.ref && c.ref === not) return; if (Phys.d2(c, x, z) < r * r) g = c.y0; }); return g; }
  /** Vrai si un cylindre tient à cet endroit sans rien toucher. */
  free(x, y, z, r, h, skip = 0, not = null) { let ok = true; const e = r * r - 1e-4; this.near(x, z, r, (c) => { if (!ok || !(c.f & SOLID) || c.f & skip || c.ref && c.ref === not || c.y0 >= y + h || c.y1 <= y + .04) return; if (Phys.d2(c, x, z) < e) ok = false; }); return ok && (!this.h || this.h(x, z) < y + .3); }
  /** Repousse p hors des volumes ; renvoie vrai s'il y a eu contact. */
  push(p, r, h, step, not = null) {
    let hit = false; for (let it = 0; it < 3; it++) {
      let any = false; this.near(p.x, p.z, r, (c) => {
        if (!(c.f & SOLID) || c.y0 >= p.y + h - .02 || c.y1 <= p.y + step || c.ref && c.ref === not) return; const dx = p.x - c.x, dz = p.z - c.z, u = dx * c.c - dz * c.s, v = dx * c.s + dz * c.c, cu = Math.max(-c.hx, Math.min(c.hx, u)), cv = Math.max(-c.hz, Math.min(c.hz, v)); let a = u - cu, b = v - cv, d = a * a + b * b; if (d >= r * r) return; let nu, nv;
        if (d < 1e-9) { const ex = c.hx - Math.abs(u), ez = c.hz - Math.abs(v); if (ex < ez) { nu = u + (ex + r) * (u < 0 ? -1 : 1) - u; nv = 0; } else { nv = (ez + r) * (v < 0 ? -1 : 1); nu = 0; } } else { d = Math.sqrt(d); const k = (r - d) / d; nu = a * k; nv = b * k; }
        p.x += nu * c.c + nv * c.s; p.z += -nu * c.s + nv * c.c; any = hit = true; this.last = c;
      }); if (!any) break;
    }
    const e = r * .5, b = this.b; if (p.x < b[0] + e) p.x = b[0] + e; if (p.x > b[2] - e) p.x = b[2] - e; if (p.z < b[1] + e) p.z = b[1] + e; if (p.z > b[3] - e) p.z = b[3] - e; return hit;
  }
  /** Vrai si un disque réduit pénètre franchement dans un volume. */
  deep(x, y, z, r, h, step, not = null) { let i = false; const e = r * r; this.near(x, z, r, (c) => { if (i || !(c.f & SOLID) || c.y0 >= y + h - .02 || c.y1 <= y + step || c.ref && c.ref === not) return; if (Phys.d2(c, x, z) < e) i = true; }); return i; }
  /** Rayon : renvoie { t, c } du premier volume touché (t = max si rien). */
  ray(ox, oy, oz, dx, dy, dz, max, mask = SEE, not = null) {
    let best = max, hit = null; const n = ++this.stamp; let i = Math.floor((ox - this.b[0]) / CS), j = Math.floor((oz - this.b[1]) / CS); const si = dx > 0 ? 1 : -1, sj = dz > 0 ? 1 : -1, ax = Math.abs(dx) > 1e-9 ? CS / Math.abs(dx) : 1e9, az = Math.abs(dz) > 1e-9 ? CS / Math.abs(dz) : 1e9;
    let tx = Math.abs(dx) > 1e-9 ? ((i + (dx > 0 ? 1 : 0)) * CS + this.b[0] - ox) / dx : 1e9, tz = Math.abs(dz) > 1e-9 ? ((j + (dz > 0 ? 1 : 0)) * CS + this.b[1] - oz) / dz : 1e9, t = 0;
    for (let g = 0; g < 200 && t <= best; g++) {
      const l = this.cells.get(i + 1 + (j + 1) * this.w); if (l) for (let a = 0; a < l.length; a++) {
        const c = l[a]; if (c.k === n) continue; c.k = n; if (!(c.f & mask) || c === not || c.ref && c.ref === not) continue; const px = ox - c.x, pz = oz - c.z, u = px * c.c - pz * c.s, v = px * c.s + pz * c.c, du = dx * c.c - dz * c.s, dv = dx * c.s + dz * c.c; let t0 = 0, t1 = best;
        if (Math.abs(du) < 1e-9) { if (Math.abs(u) > c.hx) continue; } else { let a0 = (-c.hx - u) / du, a1 = (c.hx - u) / du; if (a0 > a1) [a0, a1] = [a1, a0]; if (a0 > t0) t0 = a0; if (a1 < t1) t1 = a1; if (t0 > t1) continue; }
        if (Math.abs(dv) < 1e-9) { if (Math.abs(v) > c.hz) continue; } else { let a0 = (-c.hz - v) / dv, a1 = (c.hz - v) / dv; if (a0 > a1) [a0, a1] = [a1, a0]; if (a0 > t0) t0 = a0; if (a1 < t1) t1 = a1; if (t0 > t1) continue; }
        if (Math.abs(dy) < 1e-9) { if (oy < c.y0 || oy > c.y1) continue; } else { let a0 = (c.y0 - oy) / dy, a1 = (c.y1 - oy) / dy; if (a0 > a1) [a0, a1] = [a1, a0]; if (a0 > t0) t0 = a0; if (a1 < t1) t1 = a1; if (t0 > t1) continue; } if (t0 < best && !(this.thru && !t0)) { best = t0; hit = c; }
      }
      if (tx < tz) { t = tx; tx += ax; i += si; } else { t = tz; tz += az; j += sj; }
    }
    if (this.h) { const st = .4; for (let q = st; q < best; q += st) if (this.h(ox + dx * q, oz + dz * q) > oy + dy * q) { best = q - st * .5; hit = null; this.earth = true; break; } } return { t: best, c: hit };
  }
  /** Ligne de vue libre entre deux points. */
  sees(a, b, mask = SEE, not = null) { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], d = Math.hypot(dx, dy, dz); if (d < 1e-3) return true; return this.ray(a[0], a[1], a[2], dx / d, dy / d, dz / d, d, mask, not).t >= d - .03; }
  /** Cherche une position libre autour d'un point (sortie de cachette, réapparition…). */
  spot(x, y, z, r = R, h = H[0], not = null) { for (let k = 0; k < 40; k++) { const a = k * 2.4, d = k ? .16 * Math.sqrt(k) * 1.6 : 0, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d, g = this.ground(X, Z, r * .6, y + .15, STEP); if (Math.abs(g - y) < .7 && this.free(X, g, Z, r, h, 0, not) && (!k || this.sees([x, y + .8, z], [X, g + .8, Z], SOLID, not))) return { x: X, y: g, z: Z }; } return null; }
}

/** Vrai si un corps ne peut avancer d'aucun côté. */
function wedged(ph, b, not) { for (let k = 0; k < 8; k++) { const d = k * .785, c = { ...b, sim: 1 }; for (let i = 0; i < 14; i++) { const t = Math.atan2(Math.sin(d - c.yaw), Math.cos(d - c.yaw)); c.yaw += Math.max(-.4, Math.min(.4, t)); walk(ph, c, Math.sin(d) * .9, Math.cos(d) * .9, .05, not); } if (Math.hypot(c.x - b.x, c.z - b.z) > .25) return false; } return true; }
/** Place libre la plus proche, même si le corps est pris dans une barrière mince. */
function clear(ph, b, not) { for (const r of [R * 1.3, R]) { const p = ph.spot(b.x, b.y, b.z, r, H[1], not); if (p) return p; } for (const d of [.35, .55]) for (let k = 0; k < 8; k++) { const p = ph.spot(b.x + Math.cos(k * .785) * d, b.y, b.z + Math.sin(k * .785) * d, R, H[1], not); if (p) return p; } return null; }
/** Déplacement d'un corps b { x, y, z, vy, air, post, yaw, r?, h? } avec une vitesse voulue. r et h remplacent le gabarit humain (Prop Hunt). */
export function walk(ph, b, vx, vz, dt, not = null) {
  const h = b.h || H[b.post], R0 = b.r || R, n = Math.max(1, Math.ceil(Math.hypot(vx, vz) * dt / .13)); b.hit = false; const sx = b.x, sz = b.z;
  for (let i = 0; i < n; i++) {
    const x0 = b.x, z0 = b.z, st = b.air ? .12 : STEP; b.x += vx * dt / n; b.z += vz * dt / n; if (ph.push(b, R0, h, st, not)) b.hit = true;
    if (b.post === 2) for (const k of [.52, -.5]) { const m = Math.abs(k), ux = Math.sin(b.yaw) * k / m, uz = Math.cos(b.yaw) * k / m, t = ph.ray(b.x, b.y + h * .86, b.z, ux, 0, uz, m, SOLID, not).t; if (t < m) { b.x -= ux * (m - t + .02); b.z -= uz * (m - t + .02); b.hit = true; } /* un mur mince ne se traverse pas en pivotant */ const q = { x: b.x + ux * m, y: b.y, z: b.z + uz * m }, x = q.x, z = q.z; if (ph.push(q, R * .8, h, STEP, not)) { b.x += q.x - x; b.z += q.z - z; b.hit = true; } }
    if (b.post === 2 && b.hit) { ph.push(b, R0, h, st, not); const dx = b.x - x0, dz = b.z - z0, d = Math.hypot(dx, dz); if (d > 1e-4 && ph.ray(x0, b.y + h * .86, z0, dx / d, 0, dz / d, d, SOLID, not).t < d) { b.x = x0; b.z = z0; } }
    // pris entre deux volumes : mieux vaut ne pas avancer que d'entrer dans l'un d'eux
    if (b.hit && ph.deep(b.x, b.y, b.z, R0 * .72, h, st, not)) { if (!ph.deep(x0, b.y, z0, R0 * .72, h, st, not) || ph.deep(b.x, b.y, b.z, .07, h, st, not) && !ph.deep(x0, b.y, z0, .07, h, st, not)) { b.x = x0; b.z = z0; b.jam = 0; } else if ((b.jam = (b.jam || 0) + dt / n) > .35) { b.jam = 0; const p = ph.spot(b.x, b.y, b.z, R0, h, not); if (p) Object.assign(b, p); } }
  }
  // garde-fou : jamais hors de la map
  const g0 = ph.b; if (b.x < g0[0] + .1 || b.x > g0[2] - .1 || b.z < g0[1] + .1 || b.z > g0[3] - .1) { b.x = sx; b.z = sz; }
  // coincé entre des meubles, sans issue dans aucune direction : le joueur se dégage, accroupi, vers la place libre la plus proche
  if (!b.air && !b.r && !b.sim && Math.hypot(vx, vz) > .2) { const w = b.wed ||= { x: b.x, z: b.z, t: 0 }; if (Math.hypot(b.x - w.x, b.z - w.z) > .12) { w.x = b.x; w.z = b.z; w.t = 0; } else if ((w.t += dt) > .9) { w.t = 0; const p = wedged(ph, b, not) && clear(ph, b, not); if (p) Object.assign(b, { x: p.x, y: p.y, z: p.z, post: Math.max(1, b.post === 2 ? 1 : b.post) }); } }
  if (b.air) {
    b.vy -= GRAV * dt; if (b.vy < -22) b.vy = -22; let y = b.y + b.vy * dt; if (b.vy > 0) { const c = ph.roof(b.x, b.z, R0 * .8, b.y + h * .6, 0, not); if (y + h > c) { y = Math.max(b.y, c - h); b.vy = 0; } } const g = ph.ground(b.x, b.z, R0 * .7, Math.max(b.y, y), .13, 0, not); if (b.vy <= 0 && y <= g) { y = g; b.air = false; b.fall = -b.vy; b.vy = 0; } b.y = y;
  } else { const g = ph.ground(b.x, b.z, R0 * .7, b.y, STEP, 0, not); if (g < b.y - .42) { b.air = true; b.vy = 0; } else b.y = g; b.on = ph.on; }
  if (b.y < -30) { b.y = 2; b.vy = 0; }
}

// ── Navigation : grille multi-étages calculée depuis les collisions réelles ──
const DX = [1, -1, 0, 0, 1, 1, -1, -1], DZ = [0, 0, 1, -1, 1, -1, 1, -1];
export class Nav {
  constructor(ph, seeds, cell = .36) {
    this.ph = ph; this.cs = cell; this.X = []; this.Y = []; this.Z = []; this.low = []; this.map = new Map(); this.adj = []; this.bad = new Map(); const q = []; const b = ph.b; this.w = Math.ceil((b[2] - b[0]) / cell) + 2;
    const at = (i, j, y) => { const k = i + j * this.w, l = this.map.get(k); if (l) for (const n of l) if (Math.abs(this.Y[n] - y) < .55) return n; let x = b[0] + (i + .5) * cell, z = b[1] + (j + .5) * cell; if (x < b[0] + .3 || x > b[2] - .3 || z < b[1] + .3 || z > b[3] - .3) return -1; let g = ph.ground(x, z, .16, y, .44, DOOR | MOV); if (g < y - .5 || g < -40) return -1; if (l) for (const n of l) if (Math.abs(this.Y[n] - g) < .3) return n; let lo = 0; if (!ph.free(x, g + STEP, z, .25, 1.7 - STEP, DOOR | MOV)) {
        // dans un escalier étroit, le nœud se décale pour rester entre les rampes
        let ok = false; if (ph.flights?.some((s) => Math.abs(x - s[0]) < s[2] && Math.abs(z - s[1]) < s[3])) for (const [u, v] of [[.12, 0], [-.12, 0], [0, .12], [0, -.12], [.17, 0], [-.17, 0], [0, .17], [0, -.17]]) { const G = ph.ground(x + u, z + v, .16, y, .44, DOOR | MOV); if (G > y - .5 && ph.free(x + u, G + STEP, z + v, .25, 1.7 - STEP, DOOR | MOV)) { x += u; z += v; g = G; ok = true; break; } }
        if (!ok) { if (!ph.free(x, g + STEP, z, .25, 1.1 - STEP, DOOR | MOV)) return -1; lo = 1; } } const n = this.X.length; this.X.push(x); this.Y.push(g); this.Z.push(z); this.low.push(lo); l ? l.push(n) : this.map.set(k, [n]); q.push([n, i, j]); return n; };
    for (const s of seeds) at(Math.floor((s[0] - b[0]) / cell), Math.floor((s[2] - b[1]) / cell), s[1] + .05);
    for (let h = 0; h < q.length && h < 90000; h++) { const [n, i, j] = q[h], y = this.Y[n], A = new Int32Array(8).fill(-1); for (let d = 0; d < 8; d++) { if (d > 3 && (A[DX[d] > 0 ? 0 : 1] < 0 || A[DZ[d] > 0 ? 2 : 3] < 0)) continue; const m = at(i + DX[d], j + DZ[d], y); if (m >= 0 && Math.abs(this.Y[m] - y) < .5) A[d] = m; } this.adj[n] = A; }
    this.n = this.X.length; this.g = new Float32Array(this.n); this.from = new Int32Array(this.n); this.mark = new Int32Array(this.n); this.run = 0; this.f = new Float32Array(this.n);
  }
  /** Nœud le plus proche d'un point. */
  node(x, y, z, r = 5) { const b = this.ph.b, i0 = Math.floor((x - b[0]) / this.cs), j0 = Math.floor((z - b[1]) / this.cs); let best = -1, bd = 1e9; for (let k = 0; k <= r; k++) { for (let j = j0 - k; j <= j0 + k; j++) for (let i = i0 - k; i <= i0 + k; i++) { if (Math.max(Math.abs(i - i0), Math.abs(j - j0)) !== k) continue; const l = this.map.get(i + j * this.w); if (l) for (const n of l) { const d = (this.X[n] - x) ** 2 + (this.Z[n] - z) ** 2 + ((this.Y[n] - y) * 2.5) ** 2; if (d < bd) { bd = d; best = n; } } } if (best >= 0 && k > 0) break; } return bd < 9 ? best : -1; }
  /** Pénalité temporaire autour d'un obstacle déplacé. */
  block(id, x, z, r) { const s = new Set(), b = this.ph.b; if (r) for (let i = Math.floor((x - r - b[0]) / this.cs); i <= (x + r - b[0]) / this.cs; i++) for (let j = Math.floor((z - r - b[1]) / this.cs); j <= (z + r - b[1]) / this.cs; j++) for (const n of this.map.get(i + j * this.w) || []) s.add(n); this.bad.set(id, s); this.cost = null; }
  costs() { if (!this.cost) { this.cost = new Uint8Array(this.n); for (const s of this.bad.values()) for (const n of s) this.cost[n] = 1; } return this.cost; }
  /** A* ; fear(n) ajoute un coût (zones surveillées). Renvoie une liste de points simplifiée. */
  path(a, b, fear = null, cap = 40000) {
    if (a < 0 || b < 0) return null; const { X, Y, Z, g, f, from, mark, adj, low } = this, C = this.costs(), id = ++this.run, H_ = [a], bx = X[b], by = Y[b], bz = Z[b]; const est = (n) => Math.hypot(X[n] - bx, Z[n] - bz) + Math.abs(Y[n] - by) * 1.5; mark[a] = id; g[a] = 0; f[a] = est(a); from[a] = -1; const done = this.done ||= new Int32Array(this.n); let it = 0;
    const up = (i) => { const n = H_[i]; while (i) { const p = (i - 1) >> 1; if (f[H_[p]] <= f[n]) break; H_[i] = H_[p]; i = p; } H_[i] = n; }, down = () => { const top = H_[0], n = H_.pop(); if (H_.length) { let i = 0; const L = H_.length; for (; ;) { let c = i * 2 + 1; if (c >= L) break; if (c + 1 < L && f[H_[c + 1]] < f[H_[c]]) c++; if (f[H_[c]] >= f[n]) break; H_[i] = H_[c]; i = c; } H_[i] = n; } return top; };
    while (H_.length && it++ < cap) { const n = down(); if (n === b) { const r = []; for (let k = b; k >= 0; k = from[k]) r.push(k); r.reverse(); return this.pull(r); } if (done[n] === id) continue; done[n] = id; const A = adj[n]; if (!A) continue; for (let d = 0; d < 8; d++) { const m = A[d]; if (m < 0 || done[m] === id) continue; const c = g[n] + (d > 3 ? 1.414 : 1) * this.cs * (1 + C[m] * 9 + low[m] * 1.5) + (fear ? fear(m) : 0); if (mark[m] !== id || c < g[m]) { mark[m] = id; g[m] = c; f[m] = c + est(m); from[m] = n; H_.push(m); up(H_.length - 1); } } } return null;
  }
  /** Marche en ligne droite possible entre deux nœuds ? */
  line(a, b) { const dx = this.X[b] - this.X[a], dz = this.Z[b] - this.Z[a], d = Math.hypot(dx, dz), n = Math.ceil(d / (this.cs * .5)), C = this.costs(); let y = this.Y[a]; if (Math.abs(this.Y[b] - y) > .3) return false; const B = this.ph.b; for (let i = 1; i <= n; i++) { const x = this.X[a] + dx * i / n, z = this.Z[a] + dz * i / n, l = this.map.get(Math.floor((x - B[0]) / this.cs) + Math.floor((z - B[1]) / this.cs) * this.w); let m = -1; if (l) for (const k of l) if (Math.abs(this.Y[k] - y) < .25) m = k; if (m < 0 || C[m] || this.low[m]) return false; y = this.Y[m]; } return true; }
  pull(r) { const o = []; let i = 0; while (i < r.length - 1) { let j = Math.min(r.length - 1, i + 28); while (j > i + 1 && !this.line(r[i], r[j])) j = j > i + 6 ? j - 3 : j - 1; i = j; o.push([this.X[r[i]], this.Y[r[i]], this.Z[r[i]], this.low[r[i]]]); } return o; }
}
