// Physique du tennis de table (unités SI, aucun DOM) : même résultat partout, pas fixe de 1/480 s indépendant de l'affichage.
// Repère : x à droite, y en haut, z vers le joueur 0. Table centrée en (0, 0,76, 0). Joueur 0 côté z > 0, joueur 1 côté z < 0.
export const H = 1 / 480, G = 9.81, R = .02, M = .0027;
export const TABLE = { L: 2.74, W: 1.525, Y: .76, T: .03 }, NET = { H: .1525, X: TABLE.W / 2 + .1525 };
const HL = TABLE.L / 2, HW = TABLE.W / 2, KD = .125, KM = .0034, SPIN = .12;   // traînée (1/m), effet Magnus, amortissement de la rotation (1/s)
const E_T = .9, MU_T = .24, INV = 1 / 2.5;                                     // table : restitution, frottement ; balle creuse : I = 2/3 m r²
export const ball = (p = [0, 1, 0], v = [0, 0, 0], w = [0, 0, 0]) => ({ p: p.slice(), v: v.slice(), w: w.slice() });
export const copy = (b) => ball(b.p, b.v, b.w);
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const len = (a) => Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]);

/** Impulsion de contact : normale n (vers la balle), vitesse u de la surface, restitution e, frottement mu, adhérence élastique k. */
export function contact(b, n, u, e, mu, k) {
  const v = b.v, w = b.w, rx = v[0] - u[0], ry = v[1] - u[1], rz = v[2] - u[2], vn = rx * n[0] + ry * n[1] + rz * n[2]; if (vn >= 0) return 0;
  // glissement au point de contact : vitesse tangentielle + rotation × rayon
  const cx = -(w[1] * n[2] - w[2] * n[1]) * R, cy = -(w[2] * n[0] - w[0] * n[2]) * R, cz = -(w[0] * n[1] - w[1] * n[0]) * R;
  let tx = rx - vn * n[0] + cx, ty = ry - vn * n[1] + cy, tz = rz - vn * n[2] + cz; const s = Math.sqrt(tx * tx + ty * ty + tz * tz), jn = -(1 + e) * vn;
  let q = INV * (1 + k); if (s > 1e-6 && q * s > mu * jn) q = mu * jn / s; tx *= -q; ty *= -q; tz *= -q;
  v[0] += jn * n[0] + tx; v[1] += jn * n[1] + ty; v[2] += jn * n[2] + tz;
  const f = 1.5 / R; w[0] -= (n[1] * tz - n[2] * ty) * f; w[1] -= (n[2] * tx - n[0] * tz) * f; w[2] -= (n[0] * ty - n[1] * tx) * f; return -vn;
}
const UP = [0, 1, 0], ZERO = [0, 0, 0];

/** Un pas de H. ev(type, info) : 'table' (côté 0 ou 1), 'edge', 'net', 'floor'. */
export function step(b, ev) {
  const p = b.p, v = b.v, w = b.w, s = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]), d = KD * s, x0 = p[0], y0 = p[1], z0 = p[2];
  const ax = -d * v[0] + KM * (w[1] * v[2] - w[2] * v[1]), ay = -d * v[1] + KM * (w[2] * v[0] - w[0] * v[2]) - G, az = -d * v[2] + KM * (w[0] * v[1] - w[1] * v[0]);
  p[0] += v[0] * H + ax * H * H * .5; p[1] += v[1] * H + ay * H * H * .5; p[2] += v[2] * H + az * H * H * .5; v[0] += ax * H; v[1] += ay * H; v[2] += az * H; const k = 1 - SPIN * H; w[0] *= k; w[1] *= k; w[2] *= k;
  // table
  const top = TABLE.Y + R;
  if (p[1] < top && y0 >= top - .004 && v[1] < 0 && Math.abs(p[0]) < HW + R * .6 && Math.abs(p[2]) < HL + R * .6) {
    if (Math.abs(p[0]) <= HW && Math.abs(p[2]) <= HL) { p[1] = top; const i = contact(b, UP, ZERO, E_T - clamp(-v[1] - 3, 0, 6) * .012, MU_T, 0); ev && ev('table', { side: p[2] > 0 ? 0 : 1, x: p[0], z: p[2], v: i }); }
    else { const ox = clamp(p[0], -HW, HW), oz = clamp(p[2], -HL, HL), n = [p[0] - ox, p[1] - TABLE.Y, p[2] - oz], l = len(n); if (l < R && l > 0) { const m = [n[0] / l, n[1] / l, n[2] / l]; const i = contact(b, m, ZERO, .8, MU_T, 0); if (i) ev && ev(m[1] > .35 ? 'table' : 'edge', { side: p[2] > 0 ? 0 : 1, x: p[0], z: p[2], v: i, edge: true }); } }
  } else if (p[1] < TABLE.Y && p[1] > TABLE.Y - TABLE.T - R && Math.abs(p[0]) < HW + R && Math.abs(p[2]) < HL + R && (Math.abs(x0) >= HW + R || Math.abs(z0) >= HL + R)) { const n = Math.abs(z0) >= HL + R ? [0, 0, Math.sign(z0)] : [Math.sign(x0), 0, 0]; p[0] = x0; p[2] = z0; const i = contact(b, n, ZERO, .6, .2, 0); ev && ev('edge', { side: z0 > 0 ? 0 : 1, x: p[0], z: p[2], v: i }); }
  // filet : maille souple qui absorbe, bande supérieure qui laisse rouler la balle
  if ((z0 > 0) !== (p[2] > 0) || Math.abs(p[2]) < R) {
    const ny = TABLE.Y + NET.H; if (Math.abs(p[0]) < NET.X && p[1] > TABLE.Y - .02) {
      if (p[1] < ny - R * .3) { if (Math.sign(v[2]) === Math.sign(p[2] - z0) && Math.abs(p[2]) < R + Math.abs(v[2]) * H * 2 && (z0 > 0 ? v[2] < 0 : v[2] > 0)) { const i = Math.abs(v[2]); p[2] = z0 > 0 ? R : -R; v[2] *= -.12; v[0] *= .45; v[1] *= .55; w[0] *= .3; w[1] *= .3; w[2] *= .3; if (i > .2) ev && ev('net', { x: p[0], y: p[1], v: i }); } }
      else if (p[1] < ny + R) { const n = [0, p[1] - ny, p[2]], l = len(n); if (l < R && l > 1e-6) { n[1] /= l; n[2] /= l; const i = contact(b, n, ZERO, .35, .15, 0); if (i > .05) { p[1] += (R - l) * n[1]; p[2] += (R - l) * n[2]; ev && ev('net', { x: p[0], y: p[1], v: i, cord: true }); } } }
    }
  }
  if (p[1] < R && v[1] < 0) { p[1] = R; const i = contact(b, UP, ZERO, .72, .35, 0); ev && ev('floor', { x: p[0], z: p[2], v: i }); }
}

// ── Raquette : revêtement adhérent. off = écart au centre (0 = plein centre, 1 = bord) : moins de vitesse et de contrôle. ──
export const RUBBER = { e: .78, mu: 1.05, k: .62 };
export function strike(b, n, u, off = 0) { const o = clamp(off, 0, 1), i = contact(b, n, u, RUBBER.e * (1 - .3 * o * o) - clamp(len(b.v) - 14, 0, 14) * .008, RUBBER.mu, RUBBER.k * (1 - .4 * o)); return i; }
/** Normale de la raquette du joueur s : lacet (vers sa droite +) et inclinaison (ouverte +), en radians. */
export function normal(s, yaw, pitch) { const c = Math.cos(pitch), d = s === 0 ? -1 : 1; return [Math.sin(yaw) * c, Math.sin(pitch), d * Math.cos(yaw) * c]; }

/** Vol libre : renvoie la suite des rebonds et le passage au filet, jusqu'au sol, à tmax ou à la fin demandée. */
export function fly(b0, tmax = 2.2, stop = 9) {
  const b = copy(b0), o = { hits: [], net: null, clear: null, t: 0, b }; let t = 0, z = b.p[2];
  const ev = (k, i) => { o.hits.push({ k, t, ...i }); };
  while (t < tmax) { step(b, ev); t += H; if (o.clear === null && (z > 0) !== (b.p[2] > 0)) o.clear = b.p[1] - TABLE.Y - NET.H; z = b.p[2]; const h = o.hits; if (h.length && (h.length >= stop || h.at(-1).k === 'floor')) break; }
  o.t = t; return o;
}
/** Échantillons de trajectoire (tous les dt) pour l'IA et le repère à l'écran. */
export function trace(b0, tmax = 1.6, dt = 1 / 60) { const b = copy(b0), out = []; let t = 0, n = Math.round(dt / H), bounces = 0, side = -1, dead = false; const ev = (k, i) => { if (k === 'table') { if (side === i.side) bounces++; else { bounces = 1; side = i.side; } } else if (k === 'floor') dead = true; }; while (t < tmax && !dead) { for (let i = 0; i < n; i++) step(b, ev); t += dt; out.push({ t, p: b.p.slice(), v: b.v.slice(), w: b.w.slice(), bounces, side }); } return out; }

/**
 * Angle de raquette d'un coup : la vitesse de la raquette u est imposée par le geste, on cherche l'inclinaison et le lacet
 * qui amènent la balle vers la cible. Rien n'est triché : si le geste est trop fort, trop mou ou trop bas, aucun angle ne convient
 * et la balle part dehors ou dans le filet. serve : la balle doit d'abord rebondir dans le camp du serveur.
 */
export function aim(b, s, u, target, { serve = false, off = 0, fine = 9, power = [1] } = {}) {
  const other = 1 - s, sg = s === 0 ? -1 : 1; let best = null;
  const shot = (yaw, pit, gain) => {
    const q = copy(b), n = normal(s, yaw, pit), g = gain === 1 ? u : [u[0] * gain, u[1] * gain, u[2] * gain]; if (!strike(q, n, g, off)) return null; const f = fly(q, 1.8, serve ? 3 : 1), h = f.hits; let x, z, pen = 0;
    if (serve) {
      const a = h[0], c = h.findIndex((k, i) => i > 0 && k.k === 'table' && k.side === other), e = c > 0 ? h[c] : h.at(-1) || { x: q.p[0], z: 0 }; x = e.x ?? 0; z = e.z ?? 0;
      if (!a || a.k !== 'table' || a.side !== s) pen += 3 + (a && a.z ? Math.abs(a.z) * .2 : 0); if (c < 0) pen += 2; else if (c > 1) pen += 1.2; if (h.some((k, i) => k.k === 'net' && (c < 0 || i < c))) pen += 1.2; if (f.clear !== null) pen += Math.max(0, f.clear - .22) * 1.5 + Math.max(0, .05 - f.clear) * 8;
    } else {
      const e = h[0] || { x: f.b.p[0], z: f.b.p[2], k: 'none' }; x = e.x; z = e.k === 'net' ? 0 : e.z; if (e.k === 'net') pen += .9 + Math.max(0, .15 - (e.y - TABLE.Y)) * 2; else if (e.k !== 'table' || e.side !== other) pen += .35;
      if (f.clear !== null && e.k !== 'net') pen += Math.max(0, .03 - f.clear) * 6 + Math.max(0, f.clear - .4) * .6;                 // assez haut pour passer, sans cloche inutile
    }
    const dx = x - target[0], dz = (z - target[1]) * sg, r = { yaw, pit, gain, n, b: q, f, dx, dz, pen, err: Math.hypot(dx, dz) + pen + (serve ? 0 : Math.abs(Math.log(gain)) * .5) }; if (!best || r.err < best.err) best = r; return r;
  };
  const gains = serve ? [.6, .8, 1, 1.25, 1.55] : power, N = serve ? 14 : 18, lo = -.95, hi = .95, hp0 = (hi - lo) / N, vz = Math.abs(b.v[2]), uf = Math.abs(u[2]), dist = Math.max(.6, Math.abs(target[1] - b.p[2]));
  // premier lacet : renvoi de la vitesse latérale reçue vers la cible
  let yaw = clamp(((.78 * vz + 1.78 * uf) * (target[0] - b.p[0]) / dist - b.v[0] * .35 - u[0] * .65) / (1.78 * (vz + uf) + .5), -.9, .9); const yaw0 = yaw;
  for (const g of gains) for (let i = 0; i <= N; i++) shot(yaw0, lo + hp0 * i, g); if (!best) return null; let hp = hp0 * .5;
  for (let i = 0; i < fine; i++) {
    const p = best.pit, g = best.gain; yaw = best.yaw; const d = Math.max(1, Math.abs(target[1] - b.p[2])); if (Math.abs(best.dx) > .015) shot(yaw - clamp(best.dx / d * .5, -.3, .3), p, g);
    yaw = best.yaw; shot(yaw, p + hp, g); shot(yaw, p - hp, g); if (serve) { shot(yaw, p, g * 1.07); shot(yaw, p, g / 1.07); } if (best.pit === p) hp *= .55; if (best.err < .03) break;
  }
  return best;
}
