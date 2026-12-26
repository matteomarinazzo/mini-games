// Assemblage de géométrie : boîtes biseautées, cylindres, tours, tubes… fusionnés en un seul maillage par zone.
import * as T from '../lib/three.min.js';
import { LAYER_ID } from './gfx.js';
const lin = new Map(), C = new T.Color();
/** Couleur sRGB (0xrrggbb) vers linéaire, mise en cache. */
export const rgb = (h) => { let c = lin.get(h); if (!c) { C.setHex(h); c = [C.r, C.g, C.b]; lin.set(h, c); } return c; };
const v = new T.Vector3(), E = new T.Euler(), Q = new T.Quaternion(), ONE = new T.Vector3(1, 1, 1);
/** Hasard reproductible : même graine, même map sur tous les appareils. */
export const rnd = (seed) => { let s = seed >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

export class Mesher {
  constructor() { this.P = []; this.N = []; this.UV = []; this.C = []; this.M = []; this.I = []; this.m = new T.Matrix4(); this.nm = new T.Matrix3(); this.stack = []; this.col = [1, 1, 1]; this.mt = [0, 200, 0, 0]; this.used = new Set(); this.id = true; this.lay = 'paint'; this.off = 0; }
  /** Matière courante : couche, couleur, rugosité, métal, lumière propre. */
  s(layer, color, rough = .8, metal = 0, glow = 0) { this.used.add(layer); this.lay = layer; this.mt = [LAYER_ID[layer], Math.round(rough * 255), Math.round(metal * 255), Math.round(glow * 255)]; this.col = typeof color === 'number' ? rgb(color) : color; return this; }
  push(x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, sc = 1) { this.stack.push([this.m.clone(), this.id]); const k = new T.Matrix4().compose(v.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), typeof sc === 'number' ? new T.Vector3(sc, sc, sc) : new T.Vector3(...sc)); this.m.multiply(k); this.id = false; this.nm.getNormalMatrix(this.m); return this; }
  pop() { [this.m, this.id] = this.stack.pop(); this.nm.getNormalMatrix(this.m); return this; }
  /** Ajoute un sommet et renvoie son indice. */
  v(x, y, z, nx, ny, nz, u, w) {
    if (this.id) this.P.push(x, y, z), this.N.push(nx, ny, nz); else { v.set(x, y, z).applyMatrix4(this.m); this.P.push(v.x, v.y, v.z); v.set(nx, ny, nz).applyMatrix3(this.nm).normalize(); this.N.push(v.x, v.y, v.z); }
    this.UV.push(u + this.off, w + this.off * .37); this.C.push(...this.col); this.M.push(...this.mt); return this.P.length / 3 - 1;
  }
  t(a, b, c) { this.I.push(a, b, c); return this; }
  /** Boîte posée sur y, centrée en x et z. b : biseau, arêtes lissées. skip : faces à ne pas dessiner ('t' dessus, 'b' dessous…). */
  box(w, h, d, x = 0, y = 0, z = 0, b = 0, skip = '') {
    const X = w / 2, Y = h / 2, Z = d / 2, cy = y + Y; b = Math.min(b, X * .9, Y * .9, Z * .9); this.off = b ? ((x * 7.3 + z * 3.1 + y * 5.7) % 1) : 0; const id = {}, grain = this.lay === 'wood' || this.lay === 'planks' ? this.lay : '';
    const F = [['r', 1, 0, 0, Z, Y], ['l', -1, 0, 0, Z, Y], ['t', 0, 1, 0, X, Z], ['b', 0, -1, 0, X, Z], ['f', 0, 0, 1, X, Y], ['k', 0, 0, -1, X, Y]];
    for (const [k, nx, ny, nz, A, B] of F) {
      const q = []; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const a = i * (A - b), c = j * (B - b), p = nx ? [nx * X, c, -nx * a] : ny ? [a, ny * Y, -ny * c] : [nz * a, c, nz * Z]; let U = nx || nz ? a : a, V = c; if (nx) U = a; if (grain === 'wood' && B > A) [U, V] = [V, U];
        const wx = x + p[0], wz = z + p[2]; if (!b && !grain) { U = nx ? -nx * wz : ny ? wx : nz * wx; V = ny ? -wz * ny : y + Y + c; }
        q.push(this.v(x + p[0], cy + p[1], z + p[2], nx, ny, nz, U, V)); id[k + (nx ? '' : Math.sign(p[0])) + '/' + (ny ? '' : Math.sign(p[1])) + '/' + (nz ? '' : Math.sign(p[2]))] = q.at(-1);
      }
      if (!skip.includes(k)) this.I.push(q[0], q[1], q[2], q[0], q[2], q[3]);
    }
    if (b) {
      const g = (k, a, c, e) => id[`${k}${a}/${c}/${e}`];
      for (const s of [-1, 1]) for (const u of [-1, 1]) {
        const R = s > 0 ? 'r' : 'l', H = u > 0 ? 't' : 'b', D = u > 0 ? 'f' : 'k', V = s > 0 ? 't' : 'b', fl = s * u > 0;
        const e1 = [g(R, '', u, -1), g(R, '', u, 1), g(H, s, '', 1), g(H, s, '', -1)], e2 = [g(R, '', -1, u), g(R, '', 1, u), g(D, s, 1, ''), g(D, s, -1, '')], e3 = [g(V, -1, '', u), g(V, 1, '', u), g(D, 1, s, ''), g(D, -1, s, '')];
        const qd = (q, f) => (f ? this.I.push(q[0], q[1], q[2], q[0], q[2], q[3]) : this.I.push(q[0], q[2], q[1], q[0], q[3], q[2])); qd(e1, !fl); qd(e2, fl); qd(e3, !fl);
      }
      for (const a of [-1, 1]) for (const c of [-1, 1]) for (const e of [-1, 1]) { const q = [g(a > 0 ? 'r' : 'l', '', c, e), g(c > 0 ? 't' : 'b', a, '', e), g(e > 0 ? 'f' : 'k', a, c, '')]; a * c * e > 0 ? this.I.push(q[0], q[1], q[2]) : this.I.push(q[0], q[2], q[1]); }
    }
    this.off = 0; return this;
  }
  /** Surface de révolution : profil [[rayon, hauteur], …] de bas en haut. */
  lathe(pr, x = 0, y = 0, z = 0, seg = 16, sharp = false) {
    const rows = []; let L = 0; const n = pr.length, pts = sharp ? pr.flatMap((p, i) => (i && i < n - 1 ? [p, p] : [p])) : pr;
    for (let i = 0; i < pts.length; i++) {
      let a, b; if (sharp) { const k = i & 1 ? i - 1 : i; a = pts[k]; b = pts[k + 1]; } else { a = pts[Math.max(0, i - 1)]; b = pts[Math.min(pts.length - 1, i + 1)]; } let nx = b[1] - a[1], ny = a[0] - b[0]; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; if (i) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      const R = []; for (let s = 0; s <= seg; s++) { const t = s / seg * Math.PI * 2, c = Math.cos(t), q = Math.sin(t); R.push(this.v(x + c * pts[i][0], y + pts[i][1], z + q * pts[i][0], c * nx, ny, q * nx, t * Math.max(.06, pr[Math.min(1, n - 1)][0]), L)); } rows.push(R);
    }
    for (let i = 0; i < rows.length - 1; i += sharp ? 2 : 1) for (let s = 0; s < seg; s++) { const [a, b, c, d] = [rows[i][s], rows[i][s + 1], rows[i + 1][s + 1], rows[i + 1][s]]; this.I.push(a, c, b, a, d, c); } return this;
  }
  cyl(r, h, x = 0, y = 0, z = 0, seg = 14, r2 = r, caps = true) { const p = [[r, 0], [r2, h]]; if (caps) { p.unshift([0, 0]); p.push([0, h]); } return this.lathe(p, x, y, z, seg, true); }
  /** Cylindre couché ou incliné entre deux points. */
  rod(a, b, r, seg = 8, r2 = r, caps = true) { const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), h = d.length(); this.stack.push([this.m.clone(), this.id]); this.m.multiply(new T.Matrix4().compose(new T.Vector3(...a), new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()), ONE)); this.id = false; this.nm.getNormalMatrix(this.m); this.cyl(r, h, 0, 0, 0, seg, r2, caps); return this.pop(); }
  tube(pts, r, seg = 8) { for (let i = 0; i < pts.length - 1; i++) { this.rod(pts[i], pts[i + 1], r, Math.min(seg, 7), r, false); if (i) this.ball(r * 1.01, ...pts[i], 6, 4); } return this; }
  ball(r, x = 0, y = 0, z = 0, seg = 14, rows = 10, sq = [1, 1, 1], half = 1, wob = 0) { const base = []; for (let i = 0; i <= rows; i++) { const p = Math.PI * (i / rows) * half, R = []; for (let s = 0; s <= seg; s++) { const t = s / seg * Math.PI * 2, n = [Math.sin(p) * Math.cos(t), Math.cos(p), Math.sin(p) * Math.sin(t)], k = r * (1 + wob * Math.sin(n[0] * 6 + n[1] * 4 + x * 9) * Math.cos(n[2] * 7 + z * 5)); R.push(this.v(x + n[0] * k * sq[0], y + n[1] * k * sq[1], z + n[2] * k * sq[2], n[0] / sq[0], n[1] / sq[1], n[2] / sq[2], t * r, p * r)); } base.push(R); } for (let i = 0; i < rows; i++) for (let s = 0; s < seg; s++) this.I.push(base[i][s], base[i][s + 1], base[i + 1][s + 1], base[i][s], base[i + 1][s + 1], base[i + 1][s]); return this; }
  torus(R, r, x = 0, y = 0, z = 0, seg = 18, k = 8, arc = 1) { const g = []; for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2 * arc, w = []; for (let j = 0; j <= k; j++) { const b = j / k * Math.PI * 2, c = R + r * Math.cos(b); w.push(this.v(x + c * Math.cos(a), y + r * Math.sin(b), z + c * Math.sin(a), Math.cos(b) * Math.cos(a), Math.sin(b), Math.cos(b) * Math.sin(a), a * R, b * r)); } g.push(w); } for (let i = 0; i < seg; i++) for (let j = 0; j < k; j++) this.I.push(g[i][j], g[i][j + 1], g[i + 1][j + 1], g[i][j], g[i + 1][j + 1], g[i + 1][j]); return this; }
  /** Quadrilatère : quatre points dans le sens direct. */
  quad(a, b, c, d, uw = 0, vh = 0, two = false) { const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...n) || 1; for (let i = 0; i < 3; i++) n[i] /= l; const U = uw || Math.hypot(...e), V = vh || Math.hypot(...f), q = [this.v(...a, ...n, 0, 0), this.v(...b, ...n, U, 0), this.v(...c, ...n, U, V), this.v(...d, ...n, 0, V)]; this.I.push(q[0], q[1], q[2], q[0], q[2], q[3]); if (two) { this.quad(a, d, c, b, V, U); } return this; }
  /** Prisme vertical à partir d'un contour [[x, z], …] (sens horaire vu de dessus). */
  prism(pts, y, h, cap = true) { const n = pts.length; let L = 0; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, q = [this.v(a[0], y, a[1], nx, 0, nz, L, y), this.v(b[0], y, b[1], nx, 0, nz, L + l, y), this.v(b[0], y + h, b[1], nx, 0, nz, L + l, y + h), this.v(a[0], y + h, a[1], nx, 0, nz, L, y + h)]; this.I.push(q[0], q[1], q[2], q[0], q[2], q[3]); L += l; } if (cap) for (const [yy, s] of [[y + h, 1], [y, -1]]) { const q = pts.map((p) => this.v(p[0], yy, p[1], 0, s, 0, p[0], p[1])); for (let i = 1; i < n - 1; i++) s > 0 ? this.I.push(q[0], q[i], q[i + 1]) : this.I.push(q[0], q[i + 1], q[i]); } return this; }
  get empty() { return !this.I.length; }
  geo() { const g = new T.BufferGeometry(), f = (n, a, k) => g.setAttribute(n, new T.BufferAttribute(new Float32Array(a), k)); f('position', this.P, 3); const N = new Int16Array(this.N.length); for (let i = 0; i < N.length; i++) N[i] = Math.max(-1, Math.min(1, this.N[i])) * 32767; g.setAttribute('normal', new T.BufferAttribute(N, 3, true)); f('uv', this.UV, 2); f('color', this.C, 3); g.setAttribute('aMat', new T.BufferAttribute(new Uint8Array(this.M), 4, true)); g.setIndex(this.P.length / 3 > 65535 ? new T.BufferAttribute(new Uint32Array(this.I), 1) : new T.BufferAttribute(new Uint16Array(this.I), 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g; }
}
