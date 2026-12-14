// Géométrie procédurale : circuit (asphalte, vibreurs, gravier, herbe/terre, murs, portique, ligne de départ) et repère temporaire du mobile.
import { TRACK, frameAt, edgePoint, PIT, pitExt, inZone } from './track.js';
import { SKY } from './gl.js';

const hex = (h) => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255];
const sh = (c, k) => c.map((x) => x * k);
// Thèmes de décor : herbe (2 tons), terre extérieure, ciel (horizon / zénith), sol lointain, végétation.
const THEMES = {
  temperate: { g1: 0x4f6c35, g2: 0x57753b, out: 0x4a6332, far: 0x3f5a30, hor: [.72, .82, .92], zen: [.2, .42, .78], tree: 'pine', tc: 0x2a4e2a },
  forest: { g1: 0x2f6a2c, g2: 0x377533, out: 0x3a3a24, far: 0x1f3a1f, hor: [.62, .74, .78], zen: [.18, .38, .6], tree: 'pine', tc: 0x1f5a2a },
  snow: { g1: 0xe8eef4, g2: 0xdbe4ec, out: 0xb9c4cf, far: 0xc9d3dc, hor: [.86, .9, .95], zen: [.45, .62, .85], tree: 'snow', tc: 0xe6f0f5 },
  desert: { g1: 0xd2a860, g2: 0xc99e55, out: 0xa8793f, far: 0xb98a4a, hor: [.95, .85, .68], zen: [.35, .55, .85], tree: 'cactus', tc: 0x4f8a3a },
  tropical: { g1: 0x4f8f3e, g2: 0x579a45, out: 0xc9b98a, far: 0x2f8aa0, hor: [.7, .88, .95], zen: [.12, .5, .9], tree: 'palm', tc: 0x2f9a45 },
  autumn: { g1: 0x8a7a2e, g2: 0x7d7030, out: 0x5a4430, far: 0x4a3a22, hor: [.9, .8, .68], zen: [.4, .5, .72], tree: 'round', tc: 0xc8661e },
  volcano: { g1: 0x3a3a3e, g2: 0x333337, out: 0x2a2224, far: 0x1c1618, hor: [.85, .5, .32], zen: [.25, .2, .3], tree: 'rock', tc: 0x4a3f40 },
  dusk: { g1: 0x2e5a45, g2: 0x2a5340, out: 0x2a2c3a, far: 0x1a2a2a, hor: [.95, .6, .45], zen: [.18, .2, .45], tree: 'pine', tc: 0x1d4a38 },
  indoor: { g1: 0x5a5d63, g2: 0x55585e, out: 0x4a4d52, far: 0x2a2c31, hor: [.07, .08, .1], zen: [.05, .055, .07], tree: 'none', tc: 0x303540 },   // hall fermé : ciel sombre uni
};
/** Réapplique le ciel du thème (setWeather l'écrase). */
export function applySky() { const t = THEMES[TRACK.theme] || THEMES.temperate; SKY.hor = t.hor; SKY.zen = t.zen; SKY.gnd = hex(t.g1); SKY.mtn = TRACK.theme === 'indoor' ? 0 : 1; SKY.indoor = TRACK.theme === 'indoor'; }
const hash = (i) => { const s = Math.sin(i * 127.1) * 43758.5; return s - Math.floor(s); };
/** Matériaux interprétés par le shader (gl.js). */
export const MAT = { STD: 0, PAINT: 1, GLASS: 2, CHROME: 3, RUBBER: 4, CARBON: 5, METAL: 6, ASPH: 10, GRASS: 11, GRAVEL: 12, KERB: 13, DIRT: 14, CONC: 15, LEAF: 16, BARK: 17, FAR: 20, BLOB: 21, SNOW: 18 };
/** Conifère réaliste : tronc + étages de branches en étoile irrégulière, tombantes, teinte sombre au cœur / claire en pointe. lod 0 = détaillé, 1 = léger. */
function pine(B, cx, cz, y, sc, tc, seed, snow, lod) {
  const r1 = (k) => hash(seed * 13.7 + k * 3.1), tiers = lod ? 3 : 5, arms = lod ? 5 : 6, H = (6.8 + r1(1) * 2.6) * sc, lean = (r1(2) - .5) * .05;
  B.mat = MAT.BARK; frustum(B, cx, cz, y - .2, y + H * .35, .26 * sc, .14 * sc, lod ? 4 : 5, hex(0x4a3524));
  B.mat = MAT.LEAF;
  const dark = sh(tc, .55), mid = sh(tc, .85), lite = sh(tc, 1.15), tip = snow ? hex(0xeef3f7) : sh(tc, 1.35);
  let yb = y + H * .16;
  for (let t = 0; t < tiers; t++) {
    const f = t / tiers, hT = H * (1 - .16) / tiers * 1.55, R0 = (2.45 - f * 1.95) * sc * (.9 + r1(t + 5) * .25), top = yb + hT, ctr = [cx, yb + hT * .3, cz];
    const rot = r1(t + 9) * 6.283, n = arms * 2, ring = [];
    for (let k = 0; k < n; k++) {
      const a = rot + k * 6.283 / n, out = k & 1 ? .5 + r1(t * 31 + k) * .12 : 1 - r1(t * 17 + k) * .18, rr = R0 * out;
      ring.push([cx + Math.cos(a) * rr + lean * (yb - y), yb - (k & 1 ? -.08 : .28) * sc * (1 - f * .5), cz + Math.sin(a) * rr]);
    }
    const apex = [cx + lean * (top - y), top, cz], mid2 = (p) => [p[0] * .42 + apex[0] * .58, p[1] * .42 + apex[1] * .58, p[2] * .42 + apex[2] * .58];
    for (let k = 0; k < n; k++) {
      const a = ring[k], b = ring[(k + 1) % n], am = mid2(a), bm = mid2(b);
      aquad(B, a, b, bm, am, [k & 1 ? dark : mid, (k + 1) & 1 ? dark : mid, lite, lite], ctr);
      aquad(B, am, bm, apex, apex, [lite, lite, tip, tip], ctr);
    }
    yb += hT * .62;
  }
}
/** Boule de feuillage irrégulière (normales radiales lissées, dessous plus sombre). */
function blob(B, cx, cy, cz, rx, ry, rz, tc, seed, nu = 7, nv = 4) {
  const P = (i, j) => { const th = Math.PI * i / nv, ph = 6.283 * j / nu, k = .82 + .36 * hash(seed + ((i % nv) * 31 + (j % nu) * 7) * 1.37) * (i === 0 || i === nv ? 0 : 1) + (i === 0 || i === nv ? .18 : 0), d = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)];
    return { p: [cx + d[0] * rx * k, cy + d[1] * ry * k, cz + d[2] * rz * k], n: d, c: sh(tc, .55 + .6 * (d[1] * .5 + .5)) }; };
  for (let i = 0; i < nv; i++) for (let j = 0; j < nu; j++) { const a = P(i, j), b = P(i, j + 1), c = P(i + 1, j + 1), d = P(i + 1, j); B.quad(a.p, b.p, c.p, d.p, [a.c, b.c, c.c, d.c], [a.n, b.n, c.n, d.n]); }
}
/** Feuillu : tronc + houppier de 4 à 5 masses de feuillage. */
function broadleaf(B, cx, cz, y, sc, tc, seed) {
  B.mat = MAT.BARK; frustum(B, cx, cz, y - .2, y + 3.2 * sc, .24 * sc, .14 * sc, 5, hex(0x4d3a2a));
  B.mat = MAT.LEAF; const n = 4 + (hash(seed) > .5 ? 1 : 0);
  blob(B, cx, y + 4.2 * sc, cz, 2.2 * sc, 1.9 * sc, 2.2 * sc, tc, seed);
  for (let k = 0; k < n; k++) { const a = k * 6.283 / n + hash(seed + k) * .8, r = 1.3 * sc; blob(B, cx + Math.cos(a) * r, y + (3.4 + hash(seed + k * 3) * 1.8) * sc, cz + Math.sin(a) * r, 1.5 * sc, 1.3 * sc, 1.5 * sc, sh(tc, .9 + hash(seed + k * 5) * .25), seed + k * 11, 6, 3); }
}
/** Tube lissé le long d'une polyligne (centres pts, rayons rad), sides pans ; cols(k) = couleur de l'anneau k. */
function tubeV(B, pts, rad, sides, cols, ribs = 0) {
  const n = pts.length, R = [];
  for (let k = 0; k < n; k++) {
    const a = pts[Math.max(0, k - 1)], b = pts[Math.min(n - 1, k + 1)]; let d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const dl = Math.hypot(...d) || 1; d = d.map((x) => x / dl);
    const ref = Math.abs(d[1]) < .9 ? [0, 1, 0] : [1, 0, 0]; let u = [d[1] * ref[2] - d[2] * ref[1], d[2] * ref[0] - d[0] * ref[2], d[0] * ref[1] - d[1] * ref[0]]; const ul = Math.hypot(...u) || 1; u = u.map((x) => x / ul);
    const v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]], ring = [];
    for (let j = 0; j <= sides; j++) { const t = 6.2832 * j / sides, c = Math.cos(t), s2 = Math.sin(t), rr = rad[k] * (ribs && (j & 1) ? 1 - ribs : 1), nn = [u[0] * c + v[0] * s2, u[1] * c + v[1] * s2, u[2] * c + v[2] * s2]; ring.push([[pts[k][0] + nn[0] * rr, pts[k][1] + nn[1] * rr, pts[k][2] + nn[2] * rr], nn]); }
    R.push(ring);
  }
  for (let k = 0; k < n - 1; k++) for (let j = 0; j < sides; j++) { const a = R[k][j], b = R[k][j + 1], c = R[k + 1][j + 1], d = R[k + 1][j]; B.quad(a[0], b[0], c[0], d[0], [cols(k), cols(k), cols(k + 1), cols(k + 1)], [a[1], b[1], c[1], d[1]]); }
}
/** Cactus saguaro : tronc côtelé à sommet arrondi + 1 à 3 bras coudés. */
function saguaro(B, cx, cz, y, sc, tc, seed) {
  B.mat = MAT.LEAF; const H = (4.2 + hash(seed) * 2.6) * sc, r = .32 * sc, col = () => tc;
  const trunk = []; for (let k = 0; k <= 6; k++) trunk.push([cx, y - .2 + H * k / 6, cz]);
  tubeV(B, trunk, trunk.map((_, k) => r * (k === 6 ? .6 : 1)), 10, col, .1);
  blob(B, cx, y - .2 + H, cz, r * .82, r * .9, r * .82, tc, seed + 3, 8, 4);
  const na = 1 + Math.floor(hash(seed + 1) * 2.99);
  for (let a = 0; a < na; a++) {
    const an = hash(seed + a * 7) * 6.283, h0 = H * (.35 + hash(seed + a * 3) * .25), dx = Math.cos(an), dz = Math.sin(an), out = .75 * sc, up = H * (.25 + hash(seed + a * 5) * .2), ra = r * .7;
    const pts = [[cx, y + h0, cz], [cx + dx * out * .6, y + h0 + .05, cz + dz * out * .6], [cx + dx * out, y + h0 + .35 * sc, cz + dz * out], [cx + dx * out, y + h0 + up, cz + dz * out]];
    tubeV(B, pts, pts.map(() => ra), 8, col, .1); blob(B, pts[3][0], pts[3][1], pts[3][2], ra * .85, ra * .95, ra * .85, tc, seed + a * 11, 6, 3);
  }
}
/** Palmier : stipe courbé annelé + couronne de palmes retombantes + noix de coco. */
function palm2(B, cx, cz, y, sc, tc, seed, lod) {
  const H = (6.5 + hash(seed) * 3.5) * sc, an = hash(seed + 1) * 6.283, lean = (.6 + hash(seed + 2) * 1.4) * sc, dx = Math.cos(an), dz = Math.sin(an), pts = [];
  for (let k = 0; k <= 7; k++) { const t = k / 7, o = lean * t * t; pts.push([cx + dx * o, y - .2 + H * t, cz + dz * o]); }
  B.mat = MAT.BARK; tubeV(B, pts, pts.map((_, k) => (.27 - .1 * k / 7) * sc), lod ? 5 : 7, (k) => sh(hex(0x8a6a44), k & 1 ? .8 : 1));
  const top = pts[7], nf = lod ? 7 : 11; B.mat = MAT.LEAF;
  for (let f = 0; f < nf; f++) {
    const a = f * 6.283 / nf + hash(seed + f) * .4, ca = Math.cos(a), sa = Math.sin(a), L = (3.2 + hash(seed + f * 3) * 1.2) * sc, rise = .5 + hash(seed + f * 5) * .5, seg = lod ? 3 : 5, P2 = [];
    for (let k = 0; k <= seg; k++) { const t = k / seg; P2.push([top[0] + ca * L * t, top[1] + L * (rise * t - 1.05 * t * t) * .55, top[2] + sa * L * t, .55 * sc * Math.sin(Math.PI * Math.min(1, t * 1.15 + .05))]); }
    for (let k = 0; k < seg; k++) {
      const p0 = P2[k], p1 = P2[k + 1], w0 = p0[3], w1 = p1[3], c0 = sh(tc, .75 + .1 * k), c1 = sh(tc, .85 + .1 * k);
      const L0 = [p0[0] - sa * w0, p0[1] - .12 * w0, p0[2] + ca * w0], R0 = [p0[0] + sa * w0, p0[1] - .12 * w0, p0[2] - ca * w0], L1 = [p1[0] - sa * w1, p1[1] - .12 * w1, p1[2] + ca * w1], R1 = [p1[0] + sa * w1, p1[1] - .12 * w1, p1[2] - ca * w1];
      aquad(B, L0, p0.slice(0, 3), p1.slice(0, 3), L1, [c0, c1, c1, c0], [top[0], top[1] - 3, top[2]]);
      aquad(B, p0.slice(0, 3), R0, R1, p1.slice(0, 3), [c1, c0, c0, c1], [top[0], top[1] - 3, top[2]]);
    }
  }
  if (!lod) { B.mat = MAT.BARK; for (let k = 0; k < 3; k++) { const a = k * 2.1 + hash(seed) * 2; blob(B, top[0] + Math.cos(a) * .25 * sc, top[1] - .35 * sc, top[2] + Math.sin(a) * .25 * sc, .16 * sc, .17 * sc, .16 * sc, hex(0x5a4020), seed + k, 5, 3); } }
}
/** Rocher irrégulier à moitié enterré. */
function rock2(B, cx, cz, y, sc, col, seed) {
  B.mat = MAT.CONC; const r = (1 + hash(seed) * 1.6) * sc;
  blob(B, cx, y + r * .2, cz, r * (1 + hash(seed + 1) * .5), r * (.55 + hash(seed + 2) * .35), r * (.9 + hash(seed + 3) * .5), col, seed, 7, 4);
  if (hash(seed + 4) > .5) blob(B, cx + r * .9, y, cz - r * .4, r * .5, r * .35, r * .45, sh(col, 1.1), seed + 9, 6, 3);
}
/** Coulée / bassin de lave incandescente (émissif) cerné de basalte. */
function lava(B, cx, cz, y, sc, seed) {
  const n = 9, R = (2 + hash(seed) * 2.5) * sc, P = (k, f) => { const a = 6.283 * k / n, rr = R * f * (.75 + .5 * hash(seed + k)); return [cx + Math.cos(a) * rr, y + .05, cz + Math.sin(a) * rr]; };
  B.mat = 0; for (let k = 0; k < n; k++) B.quad([cx, y + .06, cz], P(k, .8), P(k + 1, .8), P(k + 1, .8), [[2.6, 1.1, .25], [2.0, .45, .08], [2.0, .45, .08], [2.0, .45, .08]], [0, 1, 0]);
  B.mat = MAT.CONC; for (let k = 0; k < n; k++) B.quad(P(k, .8), P(k, 1.25), P(k + 1, 1.25), P(k + 1, .8), hex(0x1e1a1a), [0, 1, 0]);
}
/** Arbre mort (volcan) : tronc nu et branches tordues. */
function deadTree(B, cx, cz, y, sc, seed) {
  B.mat = MAT.BARK; const H = (4 + hash(seed) * 2) * sc, c = () => hex(0x2e2624);
  tubeV(B, [[cx, y - .2, cz], [cx + .1, y + H * .5, cz], [cx - .1, y + H, cz + .1]], [.22 * sc, .15 * sc, .05 * sc], 6, c);
  for (let k = 0; k < 3; k++) { const a = hash(seed + k) * 6.283, h = H * (.45 + k * .15), L = (1.2 + hash(seed + k * 3)) * sc; tubeV(B, [[cx, y + h, cz], [cx + Math.cos(a) * L * .6, y + h + L * .4, cz + Math.sin(a) * L * .6], [cx + Math.cos(a) * L, y + h + L * .9, cz + Math.sin(a) * L]], [.08 * sc, .05 * sc, .015], 5, c); }
}
const AUTUMN = [0xc8661e, 0xd89a2a, 0xa8401c, 0xb8862a, 0x8c3a1a];
/** Végétation par thème : lod 0 = premier rang (détaillé), 1 = rangs du fond. */
function veg(B, theme, cx, cz, y, sc, seed, lod, tc) {
  const h = hash(seed * 1.31 + 7);
  switch (theme) {
    case 'temperate': return h < .35 ? broadleaf(B, cx, cz, y, sc * .9, sh(hex(0x3a5a2a), .85 + hash(seed) * .3), seed) : pine(B, cx, cz, y, sc, sh(tc, .9 + hash(seed) * .25), seed, false, lod);
    case 'autumn': return h < .72 ? broadleaf(B, cx, cz, y, sc * .95, sh(hex(AUTUMN[(hash(seed + 3) * 5) | 0]), .85 + hash(seed) * .3), seed) : pine(B, cx, cz, y, sc, hex(0x2c4a2a), seed, false, lod);
    case 'dusk': return h < .15 ? broadleaf(B, cx, cz, y, sc * .9, hex(0x23402e), seed) : pine(B, cx, cz, y, sc, sh(tc, .9 + hash(seed) * .25), seed, false, lod);
    case 'tropical': return h < .75 ? palm2(B, cx, cz, y, sc, sh(hex(0x3f8a34), .85 + hash(seed) * .3), seed, lod) : broadleaf(B, cx, cz, y, sc, sh(hex(0x2f7a32), .9 + hash(seed) * .25), seed);
    case 'desert': return h < .55 ? saguaro(B, cx, cz, y, sc, sh(hex(0x4f7a3a), .85 + hash(seed) * .3), seed) : h < .8 ? rock2(B, cx, cz, y, sc, sh(hex(0xa8683e), .85 + hash(seed) * .3), seed) : (B.mat = MAT.LEAF, blob(B, cx, y + .4 * sc, cz, .9 * sc, .55 * sc, .9 * sc, hex(0x7a7a4a), seed, 6, 3));
    case 'volcano': return h < .6 ? rock2(B, cx, cz, y, sc * 1.2, sh(hex(0x2a2526), .8 + hash(seed) * .4), seed) : h < .8 ? deadTree(B, cx, cz, y, sc, seed) : lava(B, cx, cz, y, sc, seed);
    case 'snow': return pine(B, cx, cz, y, sc, sh(tc, .9 + hash(seed) * .25), seed, true, lod);
    default: return pine(B, cx, cz, y, sc, sh(tc, .9 + hash(seed) * .25), seed, false, lod);
  }
}
/** Spectateurs : torse + tête, couleurs de vêtements variées. */
function crowd(B, x0, y, z0, ux, uz, rx, rz, len, seed) {
  const SHIRT = [0xc9272d, 0x2c5aa8, 0xf2b705, 0xeeeeee, 0x222428, 0x2a9d57, 0xe86a1a, 0x7a3fa0, 0x9fb7d0], SKIN = [0xe8c4a0, 0xc99a72, 0x8d5a3b, 0xf1d3b8];
  B.mat = MAT.STD;
  for (let e = -len; e < len; e += .62) {
    const h = hash(seed + e * 7.31); if (h < .22) continue;
    const px = x0 + ux * (e + (h - .5) * .2), pz = z0 + uz * (e + (h - .5) * .2), hh = .9 + hash(seed + e * 3.7) * .14;
    obox(B, px, y + .28 * hh, pz, ux, uz, .2, .28 * hh, .13, hex(SHIRT[(h * 97 | 0) % SHIRT.length]));
    obox(B, px + rx * .02, y + .66 * hh, pz + rz * .02, ux, uz, .085, .1, .085, hex(SKIN[(h * 53 | 0) % SKIN.length]));
  }
}

export function builder() {
  const v = [], ix = [], mm = [], qc = []; let n = 0;
  const B = {
    mat: 0,   // matériau courant (voir gl.js) ; quad(..., mat, pars) le surcharge ; pars = paramètre par sommet (ex. position latérale sur l'asphalte)
    sc: false,   // décor (arbres, public, grillages…) : regroupé par zones de 160 m pour n'être dessiné que s'il est visible
    quad(a, b, c, d, col, nm, mat, pars) {
      const id = mat ?? B.mat, pc = Array.isArray(col[0]) ? col : null, pn = Array.isArray(nm[0]) ? nm : null, P = [a, b, c, d];
      for (let k = 0; k < 4; k++) { const p = P[k], cc = pc ? pc[k] : col, nn = pn ? pn[k] : nm; v.push(p[0], p[1], p[2], nn[0], nn[1], nn[2], cc[0], cc[1], cc[2]); mm.push(id, pars ? pars[k] : 0); }
      ix.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4; qc.push(B.sc ? (Math.floor(a[0] / 160) + 512) * 1024 + Math.floor(a[2] / 160) + 512 : -1);
    },
    done: () => {
      const out = { v: new Float32Array(v), m: new Float32Array(mm) };
      if (!qc.some((c) => c >= 0)) { out.i = new Uint32Array(ix); return out; }
      const groups = new Map(), base = [];
      qc.forEach((c, q) => { if (c < 0) base.push(q); else { if (!groups.has(c)) groups.set(c, []); groups.get(c).push(q); } });
      const I = new Uint32Array(ix.length); let o = 0;
      const put = (q) => { for (let k = 0; k < 6; k++) I[o++] = ix[q * 6 + k]; };
      base.forEach(put); out.base = o; out.chunks = [];
      for (const qs of groups.values()) {
        const first = o; let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
        for (const q of qs) { put(q); for (let k = 0; k < 4; k++) { const j = (q * 4 + k) * 9; x0 = Math.min(x0, v[j]); x1 = Math.max(x1, v[j]); y0 = Math.min(y0, v[j + 1]); y1 = Math.max(y1, v[j + 1]); z0 = Math.min(z0, v[j + 2]); z1 = Math.max(z1, v[j + 2]); } }
        out.chunks.push({ first, count: o - first, c: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], r: Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 });
      }
      out.i = I; return out;
    },
  };
  return B;
}
/** Quad dont la normale est calculée (orientée à l'opposé de ctr). */
export function aquad(B, a, b, c, d, col, ctr) {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
  let nx = u[1] * w[2] - u[2] * w[1], ny = u[2] * w[0] - u[0] * w[2], nz = u[0] * w[1] - u[1] * w[0];
  if (!(nx || ny || nz)) { const u2 = [c[0] - b[0], c[1] - b[1], c[2] - b[2]], w2 = [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; nx = u2[1] * w2[2] - u2[2] * w2[1]; ny = u2[2] * w2[0] - u2[0] * w2[2]; nz = u2[0] * w2[1] - u2[1] * w2[0]; nx = -nx; ny = -ny; nz = -nz; }
  const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
  const mx = (a[0] + c[0]) / 2 - ctr[0], my = (a[1] + c[1]) / 2 - ctr[1], mz = (a[2] + c[2]) / 2 - ctr[2];
  if (nx * mx + ny * my + nz * mz < 0) { nx = -nx; ny = -ny; nz = -nz; }
  B.quad(a, b, c, d, col, [nx, ny, nz]);
}
export function obox(B, cx, cy, cz, ux, uz, hw, hh, hl, col) {
  const rx = -uz, rz = ux, c = (a, b, d) => [cx + rx * hw * a + ux * hl * d, cy + hh * b, cz + rz * hw * a + uz * hl * d];
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
    const b = (a + 1) % 3, d = (a + 2) % 3;
    const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, r]) => { const w = [0, 0, 0]; w[a] = s; w[b] = p; w[d] = r; return c(...w); });
    B.quad(...q, col, a === 0 ? [rx * s, 0, rz * s] : a === 1 ? [0, s, 0] : [ux * s, 0, uz * s]);
  }
}


function frustum(B, cx, cz, y0, y1, r0, r1, sides, col) {
  const step = 6.283185 / sides;
  for (let k = 0; k < sides; k++) {
    const a0 = k * step, a1 = (k + 1) * step;
    const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
    const p0 = [cx + r0 * c0, y0, cz + r0 * s0];
    const p1 = [cx + r0 * c1, y0, cz + r0 * s1];
    const p2 = [cx + r1 * c1, y1, cz + r1 * s1];
    const p3 = [cx + r1 * c0, y1, cz + r1 * s0];
    const cm = (c0 + c1) * 0.5, sm = (s0 + s1) * 0.5;
    const dy = y1 - y0, dr = r0 - r1;
    B.quad(p0, p1, p2, p3, col, [cm * dy, dr, sm * dy]);
  }
}

function dome(B, cx, cz, yBase, r, h, sides, col) {
  frustum(B, cx, cz, yBase, yBase + h * 0.55, r * 0.72, r, sides, col);
  frustum(B, cx, cz, yBase + h * 0.55, yBase + h, r, 0.08, sides, col);
}

function rockPoly(B, cx, cz, yBase, sc, col) {
  frustum(B, cx, cz, yBase, yBase + 1.2 * sc, 1.4 * sc, 0.9 * sc, 5, col);
  frustum(B, cx, cz, yBase + 1.2 * sc, yBase + 2.0 * sc, 0.9 * sc, 0.15 * sc, 5, col);
}

function palmTree(B, cx, cz, yBase, sc, woodCol, leafCol) {
  frustum(B, cx, cz, yBase, yBase + 5.2 * sc, 0.28 * sc, 0.16 * sc, 5, woodCol);
  const nPalms = 6;
  const tipY = yBase + 4.9 * sc, dropY = yBase + 3.8 * sc;
  for (let k = 0; k < nPalms; k++) {
    const a = k * (6.283185 / nPalms);
    const c = Math.cos(a), s = Math.sin(a);
    const midX = cx + c * 1.5 * sc, midZ = cz + s * 1.5 * sc;
    const endX = cx + c * 2.8 * sc, endZ = cz + s * 2.8 * sc;
    const px = -s * 0.25 * sc, pz = c * 0.25 * sc;
    B.quad([cx, yBase + 5.3 * sc, cz], [midX - px, tipY, midZ - pz], [midX + px, tipY, midZ + pz], [cx, yBase + 5.3 * sc, cz], leafCol, [0, 1, 0]);
    B.quad([midX - px, tipY, midZ - pz], [endX, dropY, endZ], [endX, dropY, endZ], [midX + px, tipY, midZ + pz], leafCol, [c * 0.5, 0.5, s * 0.5]);
  }
}

export function buildTrackMesh() {
  const { N, P, T, ds, kerbL, kerbR } = TRACK, B = builder(), H = TRACK.half, G = H + TRACK.gravel, IN = TRACK.theme === 'indoor', KO = !!TRACK.kart, MX = !!TRACK.hall, hall = (i) => MX && TRACK.hallN[((i % N) + N) % N] === 1;   // IN : hall de karting ; KO : karting en extérieur (vrai décor, gravier + vibreurs, sans stands)
  // Largeur max des bandes herbe/terre : on ne recouvre jamais une autre portion du circuit (dn = distance à la portion la plus proche, hors voisinage)
  // et, côté intérieur d'un virage, on reste sous le rayon de courbure (sinon la bande se replie sur elle-même).
  const dn = new Float32Array(N).fill(1e9), yn = new Float32Array(N), Kc = TRACK.K;
  for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
    const d = Math.hypot(P[i * 3] - P[j * 3], P[i * 3 + 2] - P[j * 3 + 2]); if (d > 400) continue;
    if (Math.min(j - i, N - (j - i)) * ds < 1.7 * d + 25) continue;   // même virage (épingle comprise) : géré par la courbure
    if (d < dn[i]) { dn[i] = d; yn[i] = P[j * 3 + 1]; } if (d < dn[j]) { dn[j] = d; yn[j] = P[i * 3 + 1]; }
  }
  // pente du terrain : assez forte pour que son bord passe sous la route de la portion voisine (sinon une « montagne » la domine)
  const SL0 = new Float32Array(N), S = new Float32Array(N);
  for (let k = 0; k < N; k++) SL0[k] = dn[k] > 1e8 ? 0 : Math.max(0, Math.min(.6, (P[k * 3 + 1] - yn[k] + 1.5) / Math.max(Math.min(70, dn[k] - G - 1.5) - G - .5, 10)));
  for (let k = 0; k < N; k++) { let a = 0; for (let d = -8; d <= 8; d++) a += SL0[(k + d + N) % N]; S[k] = a / 17; }
  const lim = (k, sg) => Math.max(G + .5, Math.min(dn[k] - G - 1.5, Kc[k] * sg > 0 ? .85 / Math.abs(Kc[k]) : 1e9));
  const pt = (i, o, dy) => { i %= N; const q = edgePoint(TRACK, i, o < 0 ? -1 : 1, Math.abs(o)); return [q[0], P[i * 3 + 1] + dy, q[1]]; };
  const lerp = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
  const nrm = (i) => {
    const j = (i + 1) % N, k = (i + N - 1) % N, tx = T[i * 2], tz = T[i * 2 + 1], ty = (P[j * 3 + 1] - P[k * 3 + 1]) / (2 * ds), l = Math.hypot(tx, ty, tz);
    const rz = tx, rx = -tz, x = -rz * ty, y = rz * tx - rx * tz, z = rx * ty, m = Math.hypot(x, y, z); return [x / m, y / m, z / m];
  };
  const band = (i, sg, fa, fb, dya, dyb, col, mat, pa = 0, pb = 0) => {
    const j = (i + 1) % N, a0 = fa(i), b0 = fb(i), a1 = fa(j), b1 = fb(j);
    if (b0 - a0 < .01 && b1 - a1 < .01) return;
    const f = (d, k) => typeof d === 'function' ? d(k) : d;
    B.quad(pt(i, sg * a0, f(dya, i)), pt(i, sg * b0, f(dyb, i)), pt(j, sg * b1, f(dyb, j)), pt(j, sg * a1, f(dya, j)), col, nrm(i), mat, [pa, pb, pb, pa]);
  };
  const TH = THEMES[TRACK.theme] || THEMES.temperate; SKY.hor = TH.hor; SKY.zen = TH.zen; SKY.gnd = hex(TH.g1); SKY.mtn = IN ? 0 : 1; SKY.indoor = IN;
  const HILLG = ['temperate', 'forest', 'tropical', 'autumn', 'dusk'].includes(TRACK.theme);
  const C = { asp: hex(0x404247), line: hex(0xe9e9e6), kr: hex(0xc8261d), kw: hex(0xeeeeea), gr: hex(0xa89c82), wl: hex(0xd3d5d6), wd: hex(0xc3c6c9), wt: hex(0x8d9196), pit: hex(0x4a4d53), g1: hex(TH.g1), g2: hex(TH.g2), out: hex(TH.out) };
  C.gr = hex({ snow: 0xc3c8cf, volcano: 0x3d3739, desert: 0xc2a173, autumn: 0xa89478 }[TRACK.theme] || 0xa89c82);   // bac à gravier selon le décor
  if (IN) { C.wl = C.wd = hex(0x7d828a); C.gr = hex(0x5a5d63); C.asp = hex(0x4c4f55); }
   // barrières grises unies, dégagement = sol béton (ni gravier ni vibreurs), asphalte lissé
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N;
    for (const sg of [-1, 1]) {
      const kw = sg > 0 ? kerbR : kerbL, nm = nrm(i);
      band(i, sg, () => H - .45, () => H - .15, .02, .02, C.line, MAT.KERB);
      for (let h = 0; h < 2; h++) {   // vibreur bombé : bord intérieur, crête, bord extérieur
        const u0 = h / 2, u1 = (h + 1) / 2, w0 = kw[i], w1 = kw[j], col = (i * 2 + h) & 1 ? C.kr : C.kw;
        if ((w0 > 0 || w1 > 0) && !hall(i)) {
          const A = lerp(pt(i, sg * H, .02), pt(j, sg * H, .02), u0), A2 = lerp(pt(i, sg * H, .02), pt(j, sg * H, .02), u1);
          const Bc = lerp(pt(i, sg * (H + w0 * .4), .085), pt(j, sg * (H + w1 * .4), .085), u0), Bc2 = lerp(pt(i, sg * (H + w0 * .4), .085), pt(j, sg * (H + w1 * .4), .085), u1);
          const Cc = lerp(pt(i, sg * (H + w0), .03), pt(j, sg * (H + w1), .03), u0), Cc2 = lerp(pt(i, sg * (H + w0), .03), pt(j, sg * (H + w1), .03), u1);
          const up = [0, -50, 0]; B.mat = MAT.KERB;
          aquad(B, A, Bc, Bc2, A2, col, up); aquad(B, Bc, Cc, Cc2, Bc2, col, up);
          B.mat = 0;
        }
      }
      band(i, sg, (k) => H + (hall(k) ? 0 : kw[k]), () => G, -.04, -.04, hall(i) ? sh(hex(0x5a5d63), .92 + .08 * hash(i + sg * 7)) : C.gr, IN || hall(i) ? MAT.CONC : MAT.GRAVEL);
      const inn = [sg * T[i * 2 + 1], 0, -sg * T[i * 2]], col = hall(i) ? hex(i & 2 ? 0x6b7078 : 0x62676e) : i & 1 ? C.wl : C.wd;
      if (!(sg === PIT.sg && Math.max(pitExt(i * ds), pitExt(j * ds)) >= G - H)) {   // pas de mur extérieur là où la voie des stands le traverse
        B.mat = MAT.CONC;
        B.quad(pt(i, sg * G, -.1), pt(i, sg * G, 1.25), pt(j, sg * G, 1.25), pt(j, sg * G, -.1), col, inn);
        B.quad(pt(i, sg * G, 1.25), pt(i, sg * (G + .5), 1.25), pt(j, sg * (G + .5), 1.25), pt(j, sg * G, 1.25), C.wt, [0, 1, 0]);
        B.quad(pt(i, sg * (G + .5), -.1), pt(i, sg * (G + .5), 1.25), pt(j, sg * (G + .5), 1.25), pt(j, sg * (G + .5), -.1), C.wd, inn.map((x) => -x));
        if (!IN && !hall(i)) {   // glissière double + grillage de sécurité (poteaux, câbles)
          B.mat = MAT.METAL; B.sc = true; const gv = hex(0xa7adb3);
          for (const [y0, y1] of [[.42, .68], [.82, 1.08]]) { B.quad(pt(i, sg * (G - .06), y0), pt(i, sg * (G - .06), y1), pt(j, sg * (G - .06), y1), pt(j, sg * (G - .06), y0), gv, inn); B.quad(pt(i, sg * (G - .06), y1), pt(i, sg * (G - .01), y1 + .02), pt(j, sg * (G - .01), y1 + .02), pt(j, sg * (G - .06), y1), sh(gv, 1.1), [0, 1, 0]); }
          if (!KO) {
            if (i % 2 === 0) { const g = frameAt(i * ds), px = g.x + g.rx * sg * (G + .25), pz = g.z + g.rz * sg * (G + .25); obox(B, px, P[i * 3 + 1] + 2.75, pz, g.tx, g.tz, .05, 1.5, .05, hex(0x5b6168)); }
            for (const yy of [2.2, 3.2, 4.2]) B.quad(pt(i, sg * (G + .2), yy), pt(i, sg * (G + .2), yy + .025), pt(j, sg * (G + .2), yy + .025), pt(j, sg * (G + .2), yy), hex(0x6a7178), inn);
          }
        }
        B.mat = 0; B.sc = false;
      }
      const gd = (k) => -.1 - S[k] * (Math.min(70, lim(k, sg)) - G - .5);
      if (!IN && !hall(i)) band(i, sg, () => G + .5, (k) => Math.min(70, lim(k, sg)), -.1, gd, (i / 5 | 0) & 1 ? C.g1 : C.g2, HILLG ? MAT.GRASS : TRACK.theme === 'snow' ? MAT.SNOW : MAT.DIRT);
      if (!IN && !hall(i)) band(i, sg, (k) => Math.min(70, lim(k, sg)), (k) => Math.min(160, lim(k, sg)), gd, (k) => Math.min(-35, gd(k) - 10), C.out, HILLG ? MAT.GRASS : TRACK.theme === 'snow' ? MAT.SNOW : MAT.DIRT);
    }
    for (let q = 0; q < 6; q++) { const a = -1 + q / 3, b = -1 + (q + 1) / 3; band(i, 1, () => H * a, () => H * b, 0, 0, C.asp, MAT.ASPH, a, b); }
    {   // voie des stands : asphalte (rampes comprises), muret et ligne de séparation voie rapide / voie des box
      const e0 = pitExt(i * ds), e1 = pitExt(j * ds), ps = PIT.sg;
      if (e0 > 0 || e1 > 0) band(i, ps, () => H, (k) => H + pitExt(k * ds), .035, .035, C.pit, MAT.ASPH, .65, .65);
      if (e0 >= PIT.FULL - .01 && e1 >= PIT.FULL - .01) {
        const a0 = H + 2.5, a1 = H + 3.5, inw = [ps * T[i * 2 + 1], 0, -ps * T[i * 2]], pc = i & 2 ? C.kr : C.kw;
        B.quad(pt(i, ps * a0, 0), pt(i, ps * a0, .9), pt(j, ps * a0, .9), pt(j, ps * a0, 0), pc, inw);
        B.quad(pt(i, ps * a1, 0), pt(i, ps * a1, .9), pt(j, ps * a1, .9), pt(j, ps * a1, 0), pc, inw.map((x) => -x));
        B.quad(pt(i, ps * a0, .9), pt(i, ps * a1, .9), pt(j, ps * a1, .9), pt(j, ps * a0, .9), C.wl, [0, 1, 0]);
        band(i, ps, () => H + 10.4, () => H + 10.6, .045, .045, C.line, MAT.KERB);
      }
    }
  }
  // portique + ligne de départ à s = 250 m
  const S0 = TRACK.startIdx * ds, f = frameAt(S0), q = (s, o, dy) => { const g = frameAt(s); return [g.x + g.rx * o, g.y + dy, g.z + g.rz * o]; };
  B.mat = MAT.KERB;
  for (let c = 0; c < 2 * H; c++) for (let r = 0; r < 2; r++)
    B.quad(q(S0 + r * .8, -H + c, .03), q(S0 + r * .8, -H + c + 1, .03), q(S0 + r * .8 + .8, -H + c + 1, .03), q(S0 + r * .8 + .8, -H + c, .03), (c + r) & 1 ? hex(0x131313) : hex(0xf4f4f4), [0, 1, 0]);
  const post = hex(0x3a3f46), beam = hex(0xb8222a);
  B.mat = MAT.METAL; for (const sg of [-1, 1]) { obox(B, f.x + f.rx * sg * (H + 1.4), f.y + 3.5, f.z + f.rz * sg * (H + 1.4), f.tx, f.tz, .4, 3.5, .4, post); obox(B, f.x + f.rx * sg * (H + 1.4), f.y + .25, f.z + f.rz * sg * (H + 1.4), f.tx, f.tz, .6, .25, .6, hex(0x8a8f95)); }
  B.mat = MAT.CARBON; obox(B, f.x, f.y + 7.2, f.z, f.tx, f.tz, H + 1.8, .55, .5, beam);
  obox(B, f.x - f.tx * .52, f.y + 7.2, f.z - f.tz * .52, f.tx, f.tz, H * .55, .38, .03, hex(0x101214));   // panneau d'affichage
  obox(B, f.x - f.tx * .54, f.y + 7.2, f.z - f.tz * .54, f.tx, f.tz, H * .5, .3, .01, [.2, 1.25, 1.4]);
  B.mat = 0;
  // décor : tribunes au départ, bannières sur le mur de la ligne droite, arbres / rochers / cactus en bordure
  const stand = (o, sg) => {
    B.sc = true;
    const base = frameAt(S0 - 20), ux = base.tx, uz = base.tz, rx = base.rx * sg, rz = base.rz * sg;
    const hl = 38, conc = hex(0x8a929e), darkP = hex(0x282c34);
    // Rampe / soubassement arrière incliné de la tribune (au lieu d'un cube)
    for (let r = 0; r < 5; r++) {
      const dist = o + r * 1.7;
      const yPlat = base.y + 0.6 + r * 1.1;
      const colSeat = hex(r % 2 === 0 ? 0xc9272d : 0x2c5aa8);
      // Marche en béton
      B.mat = MAT.CONC; obox(B, base.x + rx * dist, yPlat, base.z + rz * dist, ux, uz, 0.9, 0.25, hl, conc);
      // Rangée de sièges profilés (dossier + assise) + public
      B.mat = MAT.CARBON; obox(B, base.x + rx * (dist + 0.45), yPlat + 0.45, base.z + rz * (dist + 0.45), ux, uz, 0.12, 0.35, hl - 0.5, colSeat);
      obox(B, base.x + rx * (dist + 0.15), yPlat + 0.32, base.z + rz * (dist + 0.15), ux, uz, 0.3, 0.06, hl - 0.5, colSeat);
      crowd(B, base.x + rx * (dist + 0.1), yPlat + 0.3, base.z + rz * (dist + 0.1), ux, uz, rx, rz, hl - 0.6, r * 101 + sg * 7);
    }
    // Toit en auvent incliné vers la piste (angle d'auvent aérodynamique)
    const roofX = base.x + rx * (o + 4.2), roofZ = base.z + rz * (o + 4.2);
    B.mat = MAT.METAL; obox(B, roofX, base.y + 7.8, roofZ, ux, uz, 5.2, 0.16, hl + 1.5, hex(0xe9ecef)); B.mat = MAT.CARBON;
    obox(B, base.x + rx * (o + 9.0), base.y + 3.6, base.z + rz * (o + 9.0), ux, uz, 0.1, 3.6, hl, hex(0x4a515a));   // mur arrière
    // Bandeau frontal publicitaire sur l'auvent
    obox(B, base.x + rx * (o - 0.6), base.y + 7.4, base.z + rz * (o - 0.6), ux, uz, 0.1, 0.45, hl + 1.5, hex(0xc9272d));
    // Poteaux arrière fins en acier
    for (const e of [-hl + 2, 0, hl - 2]) {
      obox(B, base.x + rx * (o + 8.8) + ux * e, base.y + 4.0, base.z + rz * (o + 8.8) + uz * e, ux, uz, 0.22, 4.0, 0.22, darkP);
    }
    B.mat = 0; B.sc = false;
  };
  for (const sd of [-1, 1]) if (!IN && !KO && sd !== PIT.sg) stand(G + 7, sd);   // pas de tribune du côté des stands
  // gradins aux virages serrés : côté extérieur, seulement si la place est libre
  if (!IN && !KO) {
    let last = -1e9, n = 0;
    for (let i = 0; i < N; i++) {
      const k = Math.abs(Kc[i]); if (k < .011 || dn[i] < 130) continue;
      let top = true; for (let d = -30; d <= 30; d++) if (Math.abs(Kc[(i + d + N) % N]) > k) { top = false; break; }
      const s = i * ds, dd = Math.abs(((s - S0 + TRACK.length * 1.5) % TRACK.length) - TRACK.length / 2);
      const sg = Kc[i] > 0 ? -1 : 1, o = G + 7;
      if (!top || dd < 250 || s - last < 350 || o + 12 > Math.min(70, lim(i, sg))) continue;
      last = s; n++; B.sc = true;
      const b = frameAt(s), ux = b.tx, uz = b.tz, hl = 24, at = (f) => [b.x + b.rx * sg * f, b.z + b.rz * sg * f];
      const conc = hex(0x8a929e), darkP = hex(0x282c34);
      for (let r = 0; r < 4; r++) {
        const [x, z] = at(o + r * 1.6);
        const yP = b.y + 0.5 + r * 0.95;
        B.mat = MAT.CONC; obox(B, x, yP, z, ux, uz, 0.85, 0.22, hl, conc);
        B.mat = MAT.CARBON; obox(B, x + b.rx * sg * 0.42, yP + 0.42, z + b.rz * sg * 0.42, ux, uz, 0.1, 0.32, hl - 0.4, hex((r + n) % 2 === 0 ? 0xc9272d : 0x2c5aa8));
        obox(B, x + b.rx * sg * 0.12, yP + 0.3, z + b.rz * sg * 0.12, ux, uz, 0.28, 0.06, hl - 0.4, hex((r + n) % 2 === 0 ? 0xc9272d : 0x2c5aa8));
        crowd(B, x + b.rx * sg * 0.08, yP + 0.28, z + b.rz * sg * 0.08, ux, uz, b.rx * sg, b.rz * sg, hl - 0.6, i * 3 + r * 17);
        B.mat = 0;
      }
      const [rx, rz] = at(o + 3.6);
      obox(B, rx, b.y + 6.4, rz, ux, uz, 3.8, 0.14, hl + 0.8, hex(0xe9ecef));
      obox(B, at(o - 0.2)[0], b.y + 6.0, at(o - 0.2)[1], ux, uz, 0.1, 0.38, hl + 0.8, hex(0x2c5aa8));
      for (const e of [-hl + 1, hl - 1]) {
        const [px, pz] = at(o + 6.2);
        obox(B, px + ux * e, b.y + 3.2, pz + uz * e, ux, uz, 0.18, 3.2, 0.18, darkP);
      }
    }
  }
  B.sc = false;
  if (!IN && !KO) {   // stands : rangée de garages, box du joueur (vert), panneaux d'entrée / sortie
    const ps = PIT.sg, F0 = PIT.FULL, sA = -PIT.back + PIT.T, sB = PIT.fwd - PIT.T, DOORS = [0xc9272d, 0x2c5aa8, 0xf2b705, 0xeeeeee], lime = [.25, .85, .3];
    const at = (d, a) => { const g = frameAt(S0 + d); return [g.x + g.rx * ps * a, g.y, g.z + g.rz * ps * a, g]; };
    const pq = (d, a, dy) => { const [x, y, z] = at(d, a); return [x, y + dy, z]; };
    let n = 0;
    for (let d = sA + 6; d + 6 <= sB; d += 12, n++) {
      const mine = Math.abs(d - PIT.boxD) < 6, [x, y, z, g] = at(d, H + F0 + 3.6), [fx, , fz] = at(d, H + F0 + .15);
      // bâtiment des stands : rez (box), étage vitré (loges), toit en casquette, bandeau d'équipe
      const P2 = (o) => at(d, H + F0 + o), [ux2, , uz2] = [g.tx, 0, g.tz];
      B.mat = MAT.CONC; obox(B, x, y + 2.2, z, ux2, uz2, 3.5, 2.2, 6.0, hex(0xc4c8cc));
      { const [px, , pz] = P2(.2); obox(B, px + ux2 * 5.85, y + 2.2, pz + uz2 * 5.85, ux2, uz2, .3, 2.2, .25, hex(0x9aa0a6)); }
      { const [px, , pz] = P2(3.9); obox(B, px, y + 6.0, pz, ux2, uz2, 3.8, 1.6, 6.0, hex(0xd5d8db)); }
      B.mat = MAT.GLASS; { const [px, , pz] = P2(.05); obox(B, px, y + 6.1, pz, ux2, uz2, .06, 1.05, 5.75, hex(0x22303c)); }
      B.mat = MAT.METAL; { const [px, , pz] = P2(.0); obox(B, px, y + 6.1, pz, ux2, uz2, .09, .06, 5.9, hex(0x8c939a)); obox(B, px, y + 7.2, pz, ux2, uz2, .1, .05, 5.9, hex(0x8c939a)); }
      { const [px, , pz] = P2(2.6); obox(B, px, y + 7.75, pz, ux2, uz2, 4.8, .14, 6.05, hex(0xe6e9ec)); }
      B.mat = MAT.CARBON; { const [px, , pz] = P2(-.02); obox(B, px, y + 4.75, pz, ux2, uz2, .05, .32, 5.9, hex(0x1b1e23)); obox(B, px - g.rx * ps * .02, y + 4.75, pz - g.rz * ps * .02, ux2, uz2, .03, .07, 5.5, mine ? lime : hex(DOORS[n & 3])); }
      const open = !mine && n % 3 === 1;
      if (open) {   // box ouvert : intérieur sombre, néons au plafond, pneus empilés
        B.mat = MAT.STD; { const [ox, , oz] = P2(.04); obox(B, ox, y + 1.9, oz, ux2, uz2, .03, 1.9, 4.6, hex(0x1c1f23)); }
        { const [ix, , iz] = P2(-.01); obox(B, ix, y + 3.55, iz, ux2, uz2, .01, .05, 4.2, [2.1, 2.1, 2.0]); }
        { const [ix, , iz] = P2(-.01); obox(B, ix, y + .5, iz, ux2, uz2, .01, .5, 4.4, hex(0x2c3036)); }
      } else {      // rideau métallique à lames
        B.mat = MAT.METAL; obox(B, fx, y + 1.9, fz, ux2, uz2, .1, 1.9, 4.6, mine ? lime : sh(hex(DOORS[n & 3]), .9));
        for (let k = 0; k < 9; k++) { const [lx, , lz] = P2(.02); obox(B, lx, y + .25 + k * .42, lz, ux2, uz2, .03, .025, 4.6, sh(mine ? lime : hex(DOORS[n & 3]), .65)); }
      }
      B.mat = 0;
      if (mine) { const [sx, sy, sz] = at(d, H + F0 + 1); obox(B, sx, sy + 4.9, sz, g.tx, g.tz, .3, .5, 5, lime); }
    }
    const rect = (d0, d1, a0, a1, col, dy) => B.quad(pq(d0, a0, dy), pq(d0, a1, dy), pq(d1, a1, dy), pq(d1, a0, dy), col, [0, 1, 0]);
    const bd = PIT.boxD, A0 = H + 10.6, A1 = H + F0 - .6;
    rect(bd - 6, bd + 6, A0, A1, [.12, .3, .14], .045);
    rect(bd - 6, bd - 5.6, A0, A1, lime, .05); rect(bd + 5.6, bd + 6, A0, A1, lime, .05); rect(bd - 6, bd + 6, A0, A0 + .35, lime, .05); rect(bd - 6, bd + 6, A1 - .35, A1, lime, .05);
    for (const d of [-PIT.back + 6, PIT.fwd - 6]) { const [x, y, z, g] = at(d, H + 4); obox(B, x, y + 2, z, g.tx, g.tz, .15, 2, .15, hex(0x30343a)); obox(B, x, y + 4.4, z, g.tx, g.tz, 2.2, .8, .1, lime); }
  }
  const BC = [0xc9272d, 0x2c5aa8, 0xf2b705, 0x2a9d57, 0xeeeeee];
  for (let i = 0; i < N; i++) {
    const g = frameAt(i * ds), d = Math.abs(((i * ds - S0 + TRACK.length * 1.5) % TRACK.length) - TRACK.length / 2);
    if (!IN && !hall(i) && i % 5 === 0 && (d > TRACK.length / 2 - 300 || d < 220)) for (const sg of [-1, 1]) if (!(sg === PIT.sg && pitExt(i * ds) > 0)) B.mat = MAT.CARBON, obox(B, g.x + g.rx * sg * (G + .25), g.y + 1.7, g.z + g.rz * sg * (G + .25), g.tx, g.tz, .04, .45, 8, hex(BC[(i / 5 + (sg > 0 ? 2 : 0)) % 5 | 0]));
  }
  B.mat = 0;
  B.mat = 0; B.sc = true;
  const VT = TRACK.theme in THEMES ? TRACK.theme : 'temperate';
  for (let i = 0; i < (IN ? 0 : N); i += 3) for (const sg of [-1, 1]) {   // premier rang
    const hs = hash(i * 3 + sg * 11); if (hs < .25 || hall(i) || (sg === PIT.sg && pitExt(i * ds) > 0)) continue;
    const o = G + 3 + hs * 7; if (o + 5 > Math.min(70, lim(i, sg))) continue;
    const g = frameAt(i * ds), cx = g.x + g.rx * sg * o + g.tx * (hash(i + 77) - .5) * 6, cz = g.z + g.rz * sg * o + g.tz * (hash(i + 77) - .5) * 6, y = P[i * 3 + 1] - .1 - S[i] * (o - G - .5), sc = .8 + hash(i + 5) * .8;
    veg(B, VT, cx, cz, y, sc, i * 2 + sg, 0, hex(TH.tc));
  }
  if (!IN) for (let i = 2; i < N; i += 3) for (const sg of [-1, 1]) {   // buissons au pied du grillage
    if (VT === 'snow' || VT === 'volcano' || hall(i) || (sg === PIT.sg && pitExt(i * ds) > 0) || hash(i * 2.3 + sg) < .45) continue;
    const o = G + 1.6 + hash(i + sg * 5) * 2.5; if (o + 2 > Math.min(70, lim(i, sg))) continue;
    const g = frameAt(i * ds), cx = g.x + g.rx * sg * o, cz = g.z + g.rz * sg * o, y = P[i * 3 + 1] - .1 - S[i] * (o - G - .5), r = .6 + hash(i * 3 + sg) * .7;
    const bc = VT === 'desert' ? hex(0x7d7a4c) : VT === 'autumn' ? hex(AUTUMN[(i + sg + 5) % 5]) : sh(hex(TH.tc), 1.1 + hash(i) * .3);
    B.mat = MAT.LEAF; blob(B, cx, y + r * .5, cz, r * 1.3, r * .75, r * 1.1, bc, i * 13 + sg, 6, 3);
  }
  if (!IN && !KO) for (let i = 1; i < N; i += 4) for (const sg of [-1, 1]) {   // rangs du fond (forêt / paysage profond)
    if (hall(i) || (sg === PIT.sg && pitExt(i * ds) > 0)) continue;
    for (let r = 0; r < 2; r++) {
      const hs = hash(i * 5.3 + sg * 3 + r * 91); if (hs < (VT === 'desert' || VT === 'volcano' ? .55 : .3)) continue;
      const o = G + 14 + r * 16 + hs * 12; if (o + 4 > Math.min(66, lim(i, sg))) continue;
      const g = frameAt(i * ds), j = (hash(i * 1.7 + r) - .5) * 10, cx = g.x + g.rx * sg * o + g.tx * j, cz = g.z + g.rz * sg * o + g.tz * j, y = P[i * 3 + 1] - .1 - S[i] * (o - G - .5);
      veg(B, VT, cx, cz, y, .95 + hash(i + r * 3) * .75, i * 7 + r + sg * 3, 1, hex(TH.tc));
    }
  }
  B.mat = 0; B.sc = false;
  if (KO) {   // karting extérieur : murs de pneus en bord de gravier (côté extérieur des virages), petite tribune + paddock (tentes, conteneurs) au départ, panneaux de freinage
    const blk = hex(0x16181c), red = hex(0xc9272d), wht = hex(0xeeeeee), conc = hex(0x8a929e), darkP = hex(0x282c34), TENT = [0xc9272d, 0x2c5aa8, 0xf2b705, 0xeeeeee], CONT = [0x2c5aa8, 0x2a9d57, 0xc26a1c];
    for (let i = 0; i < N; i += 2) {   // piles de pneus : 3 hauteurs, bandes rouges / blanches / noires tous les 5 piles
      const k = Kc[i]; if (Math.abs(k) < .011 || hall(i)) continue;
      const sg = k > 0 ? -1 : 1, g = frameAt(i * ds), cx = g.x + g.rx * sg * (G - .75), cz = g.z + g.rz * sg * (G - .75), grp = (i / 2 | 0) % 6, col = grp < 2 ? blk : grp < 4 ? red : wht;
      for (let h = 0; h < 3; h++) obox(B, cx, g.y + .17 + h * .34, cz, g.tx, g.tz, .45, .17, 1.9, h === 1 ? blk : col);
    }
    const si = TRACK.startIdx, spot = (sg, o, d) => !hall(Math.round((S0 + d) / ds)) && o + 10 < Math.min(70, lim(((Math.round((S0 + d) / ds) % N) + N) % N, sg));
    const sgS = lim(si, 1) >= lim(si, -1) ? 1 : -1, oS = G + 6;
    if (spot(sgS, oS, -14)) {   // petite tribune couverte face à la ligne de départ
      const b = frameAt(S0 - 14), ux = b.tx, uz = b.tz, rx = b.rx * sgS, rz = b.rz * sgS, hl = 15;
      for (let r = 0; r < 3; r++) {
        const d = oS + r * 1.5, y = b.y + .5 + r * .9;
        obox(B, b.x + rx * d, y, b.z + rz * d, ux, uz, .8, .22, hl, conc);
        obox(B, b.x + rx * (d + .2), y + .42, b.z + rz * (d + .2), ux, uz, .32, .32, hl - .4, hex(r % 2 ? 0xc9272d : 0x2c5aa8));
      }
      obox(B, b.x + rx * (oS + 3.2), b.y + 4.6, b.z + rz * (oS + 3.2), ux, uz, 3.6, .14, hl + 1, hex(0xe9ecef));
      obox(B, b.x + rx * (oS - .5), b.y + 4.3, b.z + rz * (oS - .5), ux, uz, .1, .4, hl + 1, hex(0xc9272d));
      for (const e of [-hl + 1, 0, hl - 1]) obox(B, b.x + rx * (oS + 5.8) + ux * e, b.y + 2.3, b.z + rz * (oS + 5.8) + uz * e, ux, uz, .18, 2.3, .18, darkP);
    }
    for (let n = 0; n < 5; n++) {   // paddock : tentes aux couleurs variées, puis conteneurs, derrière le mur du côté de la tribune
      const d = 18 + n * 13, o = G + 5;
      if (!spot(sgS, o, d)) continue;
      const b = frameAt(S0 + d), cx = b.x + b.rx * sgS * o, cz = b.z + b.rz * sgS * o;
      if (n < 3) { obox(B, cx, b.y + 1.1, cz, b.tx, b.tz, 2.8, 1.1, 3.2, hex(0xdfe3e8)); frustum(B, cx, cz, b.y + 2.2, b.y + 3.6, 4.6, .25, 4, hex(TENT[(n + (si & 3)) & 3])); }
      else obox(B, cx, b.y + 1.3, cz, b.tx, b.tz, 1.2, 1.3, 3.0, hex(CONT[n - 3]));
    }
    for (let i = 0; i < N; i++) {   // panneaux de freinage 75 / 50 / 25 m avant chaque gros virage, côté extérieur, près du mur
      const k = Math.abs(Kc[i]); if (k < .02 || hall(i)) continue;
      let isStart = true; for (let d = 1; d <= 6; d++) if (Math.abs(Kc[(i - d + N) % N]) >= .02) { isStart = false; break; }
      if (!isStart) continue;
      const sg = Kc[i] > 0 ? -1 : 1;
      for (const [m, c] of [[75, hex(0xf2f2f2)], [50, hex(0xf2b705)], [25, hex(0xc9272d)]]) {
        const j = ((i - Math.round(m / ds)) % N + N) % N, g = frameAt(j * ds), px = g.x + g.rx * sg * (G - 1.1), pz = g.z + g.rz * sg * (G - 1.1);
        obox(B, px, g.y + .6, pz, g.tx, g.tz, .06, .6, .06, darkP); obox(B, px, g.y + 1.4, pz, g.tx, g.tz, .3, .3, .05, c);
      }
    }
  }
  if (IN || MX) {   // hall de karting (MX : circuit mixte, hall = rectangle TRACK.hall, murs percés de portes) : sol béton, murs sombres + bandeau néon, colonnes, plafond avec rampes lumineuses
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let i = 0; i < N; i++) { x0 = Math.min(x0, P[i * 3]); x1 = Math.max(x1, P[i * 3]); z0 = Math.min(z0, P[i * 3 + 2]); z1 = Math.max(z1, P[i * 3 + 2]); }
    x0 -= 45; x1 += 45; z0 -= 45; z1 += 45; if (MX) [x0, z0, x1, z1] = TRACK.hall;
    const CH = 12, hy = -.12, wc = hex(0x303540), neon = [.4, 1.9, 2.2], lamp = [2.2, 2.1, 1.9], col = hex(0x252932);
    B.quad([x0, hy, z0], [x1, hy, z0], [x1, hy, z1], [x0, hy, z1], hex(0x5a5d63), [0, 1, 0]);
    B.quad([x0, CH, z0], [x1, CH, z0], [x1, CH, z1], [x0, CH, z1], hex(0x1b1e25), [0, -1, 0]);
    const wall = (ax, az, bx, bz, nx, nz) => { for (const [y0, y1, c] of [[hy, CH, wc], [3, 3.35, neon]]) { const o = y0 === 3 ? .06 : 0; B.quad([ax + nx * o, y0, az + nz * o], [bx + nx * o, y0, bz + nz * o], [bx + nx * o, y1, bz + nz * o], [ax + nx * o, y1, az + nz * o], c, [nx, 0, nz]); } };
    if (!MX) { wall(x0, z0, x1, z0, 0, 1); wall(x1, z0, x1, z1, -1, 0); wall(x1, z1, x0, z1, 0, -1); wall(x0, z1, x0, z0, 1, 0); }
    if (!MX) for (let x = x0 + 20; x < x1; x += 40) { obox(B, x, CH / 2, z0 + .5, 1, 0, .5, CH / 2, .5, col); obox(B, x, CH / 2, z1 - .5, 1, 0, .5, CH / 2, .5, col); }
    if (!MX) for (let z = z0 + 20; z < z1; z += 40) { obox(B, x0 + .5, CH / 2, z, 1, 0, .5, CH / 2, .5, col); obox(B, x1 - .5, CH / 2, z, 1, 0, .5, CH / 2, .5, col); }
    for (let x = x0 + 16; x < x1; x += 26) for (let z = z0 + 16; z < z1; z += 26) obox(B, x, CH - .3, z, 1, 0, .5, .12, 4, lamp);
    // décor du hall (primitives seulement) : poutres et gaines au plafond, plinthe, portes roulantes + issues de secours, joints de dalle, colonnes, piles de pneus à l'extérieur des virages, caisses, palettes, fûts, étagères
    const stl = hex(0x20242c), duct = hex(0x8b9099), door = hex(0x39414d), skirt = hex(0x4a505a), joint = hex(0x4e5157), blk = hex(0x16181c), wood = hex(0x7a6244), wood2 = hex(0x6a553b), card = hex(0xa88a5e), drums = [hex(0x2b4a7a), hex(0x55595f), hex(0x6b2a24)], rack = hex(0x3d5a80), rbeam = hex(0xc26a1c), base = hex(0xc9a227), exit = [.15, 1.4, .35];
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, nd = (x, z) => { let m = 1e9; for (let i = 0; i < N; i += 2) { const d = (P[i * 3] - x) ** 2 + (P[i * 3 + 2] - z) ** 2; if (d < m) m = d; } return Math.sqrt(m); };
    if (MX) {   // murs du hall mixte : percés d'une porte (linteau + cadre rayé) à chaque passage de la piste ; toit visible de dessus
      const W4 = [[x0, z0, x1, z0, 0, 1], [x1, z0, x1, z1, -1, 0], [x1, z1, x0, z1, 0, -1], [x0, z1, x0, z0, 1, 0]], GH = G + 3, gp = [[], [], [], []], yel = hex(0xf2b705);
      for (let i = 0; i < N; i++) if (hall(i) !== hall(i + 1)) {
        const x = P[i * 3], z = P[i * 3 + 2], d = [Math.abs(z - z0), Math.abs(x - x1), Math.abs(z - z1), Math.abs(x - x0)], sd = d.indexOf(Math.min(...d));
        gp[sd].push([x - x0, z - z0, x1 - x, z1 - z][sd]);
      }
      B.quad([x0, CH + .08, z0], [x0, CH + .08, z1], [x1, CH + .08, z1], [x1, CH + .08, z0], hex(0x6a7078), [0, 1, 0]);
      W4.forEach(([ax, az, bx, bz, nx, nz], sd) => {
        const len = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / len, dz = (bz - az) / len, at = (t, y, o) => [ax + dx * t + nx * o, y, az + dz * t + nz * o], nn = [nx, 0, nz], rv = [-nx, 0, -nz], G2 = gp[sd].sort((p, q) => p - q), iv = []; let a0 = 0;
        for (const t of G2) { if (t - GH > a0) iv.push([a0, t - GH]); a0 = t + GH; } if (a0 < len) iv.push([a0, len]);
        const face = (t0, t1, y0, y1, o, c) => { B.quad(at(t0, y0, o), at(t1, y0, o), at(t1, y1, o), at(t0, y1, o), c, nn); B.quad(at(t1, y0, o - .08), at(t0, y0, o - .08), at(t0, y1, o - .08), at(t1, y1, o - .08), c, rv); };
        for (const [t0, t1] of iv) {
          face(t0, t1, hy, CH, 0, wc); face(t0, t1, hy, 1.2, .03, skirt);
          B.quad(at(t0, 3, .06), at(t1, 3, .06), at(t1, 3.35, .06), at(t0, 3.35, .06), neon, nn);
          for (let t = t0 + 14; t < t1 - 14; t += 40) { B.quad(at(t - 4, hy, .05), at(t + 4, hy, .05), at(t + 4, 5.2, .05), at(t - 4, 5.2, .05), door, nn); B.quad(at(t - .7, 5.8, .07), at(t + .7, 5.8, .07), at(t + .7, 6.25, .07), at(t - .7, 6.25, .07), exit, nn); }
          for (let t = t0 + 10; t < t1 - 6; t += 30) { const p = at(t, 0, 0); obox(B, p[0], CH / 2, p[2], nx, nz, .5, CH / 2, .5, col); }
        }
        for (const t of G2) {
          face(t - GH, t + GH, 6.2, CH, 0, wc);
          for (let c = 0; c < 8; c++) { const p = at(t - GH + (c + .5) * GH / 4, 0, 0); obox(B, p[0], 6.0, p[2], nx, nz, GH / 8, .3, .5, c & 1 ? blk : yel); }
          for (const e of [-GH, GH]) { const p = at(t + e, 0, 0); obox(B, p[0], 3.1, p[2], nx, nz, .4, 3.1, .5, stl); }
        }
      });
    }
    for (let x = x0 + 3; x < x1; x += 26) obox(B, x, CH - .9, cz, 0, 1, .25, .35, (z1 - z0) / 2, stl);
    for (let z = z0 + 3; z < z1; z += 26) obox(B, cx, CH - 1.3, z, 1, 0, .25, .35, (x1 - x0) / 2, stl);
    obox(B, cx, CH - 2.2, z0 + 9, 1, 0, .6, .6, (x1 - x0) / 2, duct); obox(B, cx, CH - 2.2, z1 - 9, 1, 0, .6, .6, (x1 - x0) / 2, duct);
    obox(B, x0 + 9, CH - 2.2, cz, 0, 1, .6, .6, (z1 - z0) / 2, duct); obox(B, x1 - 9, CH - 2.2, cz, 0, 1, .6, .6, (z1 - z0) / 2, duct);
    for (const [ax, az, bx, bz, nx, nz] of MX ? [] : [[x0, z0, x1, z0, 0, 1], [x1, z0, x1, z1, -1, 0], [x1, z1, x0, z1, 0, -1], [x0, z1, x0, z0, 1, 0]]) {
      const len = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / len, dz = (bz - az) / len, at = (t, y, o) => [ax + dx * t + nx * o, y, az + dz * t + nz * o];
      B.quad(at(0, hy, .03), at(len, hy, .03), at(len, 1.2, .03), at(0, 1.2, .03), skirt, [nx, 0, nz]);   // plinthe
      for (let t = 40; t < len - 20; t += 40) {
        B.quad(at(t - 4, hy, .05), at(t + 4, hy, .05), at(t + 4, 5.2, .05), at(t - 4, 5.2, .05), door, [nx, 0, nz]);   // porte roulante
        B.quad(at(t - .7, 5.8, .07), at(t + .7, 5.8, .07), at(t + .7, 6.25, .07), at(t - .7, 6.25, .07), exit, [nx, 0, nz]);   // issue de secours (lumineuse)
      }
    }
    for (let x = x0 + 12; x < x1; x += 12) B.quad([x - .03, hy + .02, z0], [x + .03, hy + .02, z0], [x + .03, hy + .02, z1], [x - .03, hy + .02, z1], joint, [0, 1, 0]);
    for (let z = z0 + 12; z < z1; z += 12) B.quad([x0, hy + .02, z - .03], [x1, hy + .02, z - .03], [x1, hy + .02, z + .03], [x0, hy + .02, z + .03], joint, [0, 1, 0]);
    for (let x = x0 + 60; x < x1 - 20; x += 60) for (let z = z0 + 60; z < z1 - 20; z += 60) if (nd(x, z) > G + 6) { obox(B, x, CH / 2, z, 1, 0, .6, CH / 2, .6, col); obox(B, x, .6, z, 1, 0, .66, .6, .66, base); }
    for (let i = 0; i < N; i += 3) {   // piles de pneus derrière le mur, côté extérieur des virages
      const k = Kc[i]; if (Math.abs(k) < .012 || (MX && !hall(i))) continue;
      const o = -Math.sign(k) * (TRACK.wall + 1.3), px = P[i * 3] - T[i * 2 + 1] * o, pz = P[i * 3 + 2] + T[i * 2] * o, tx = T[i * 2], tz = T[i * 2 + 1];
      for (const e of [-.5, .5]) for (let h = 0; h < 3; h++) obox(B, px + tx * e, .17 + h * .34, pz + tz * e, tx, tz, .45, .17, .24, blk);
    }
    for (let gx = x0 + 14, a = 0; gx < x1 - 10; gx += 22) for (let gz = z0 + 14; gz < z1 - 10; gz += 22, a++) {
      const px = gx + (hash(a * 3 + 1) - .5) * 10, pz = gz + (hash(a * 3 + 2) - .5) * 10, r = hash(a * 3 + 3), an = hash(a + 99) * 6.283, ux = Math.cos(an), uz = Math.sin(an), rx = -uz, rz = ux;
      if (nd(px, pz) < G + 6) continue;
      if (r < .3) { obox(B, px, .6, pz, ux, uz, .6, .6, .6, wood); obox(B, px + rx * 1.25, .6, pz + rz * 1.25, ux, uz, .6, .6, .6, wood2); obox(B, px + rx * .6, 1.75, pz + rz * .6, -uz, ux, .55, .55, .55, wood); }
      else if (r < .5) { obox(B, px, .08, pz, ux, uz, .6, .08, .6, wood2); obox(B, px, .56, pz, ux, uz, .5, .4, .5, card); obox(B, px + ux * .1, 1.36, pz + uz * .1, -uz, ux, .45, .4, .45, card); }
      else if (r < .68) for (let d = 0; d < 3; d++) obox(B, px + ux * (d - 1) * .8, .45, pz + uz * (d - 1) * .8, 1, 0, .35, .45, .35, drums[(a + d) % 3]);
      else if (r < .86) {
        for (const e of [-1.4, 1.4]) for (const d of [-.45, .45]) obox(B, px + ux * e + rx * d, 1.25, pz + uz * e + rz * d, 1, 0, .06, 1.25, .06, rack);
        for (const y of [1.2, 2.5]) for (const d of [-.45, .45]) obox(B, px + rx * d, y, pz + rz * d, ux, uz, .05, .07, 1.45, rbeam);
        obox(B, px, 1.62, pz, ux, uz, .4, .35, 1.0, card); obox(B, px, 2.92, pz, ux, uz, .4, .3, .8, wood);
      } else for (const e of [-.5, .5]) for (let h = 0; h < 3; h++) obox(B, px + ux * e, .17 + h * .34, pz + uz * e, ux, uz, .45, .17, .24, blk);
    }
  }
  let minY = 1e9; for (let i = 0; i < N; i++) minY = Math.min(minY, P[i * 3 + 1]);
  const Y = IN ? -45 : minY - 3, E = 6000, ym = [0, 1, 0], g = hex(TH.far);   // sol lointain juste sous la piste : les talus s'y fondent en collines
  B.quad([-E, Y, -E], [E, Y, -E], [E, Y, E], [-E, Y, E], g, ym, TRACK.theme === 'tropical' ? 19 : MAT.FAR);
  return B.done();
}
