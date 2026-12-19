import { svgFor, boxOf } from './objects.js';

/* Every object keeps its single SVG drawing. Here it becomes a small surface that follows what it lies on:
   fabrics fold over edges, cushions sink into a corner, thin things lie in the plane of the floor.
   Space is the one of the furniture: a and b along the walls, z up; screen = (a - b, (a + b) / 2 - z). */
const INK = [74, 42, 64];
const SOFT = new Set(['tshirt', 'socks', 'overalls', 'hoodie', 'dress', 'beachtowel']);
const PILLOW = new Set(['square', 'round', 'star', 'heart', 'cloud']);
const THIN = { comic: 3, notebook: 6, frame: 6, hammer: 9, wrench: 6, screwdriver: 9, saw: 4, hairbrush: 8, bone: 6, wand: 5, rope: 6, gamepad: 10, xylophone: 8, sandals: 5 };
const UPRIGHT = new Set(['comic', 'notebook', 'frame']);
/** Number of variants of each pose. e: over an edge, b: over a backrest, r: on the roof, a: over an armrest or a rim, h: thrown flat, l: leaning on a backrest, g: lying cushion, f: flat thin object, w: against a wall. */
const VARIANTS = { e: 3, b: 2, r: 2, a: 2, h: 5, l: 4, g: 4, f: 8, w: 2 };
export const poseClass = (k) => (SOFT.has(k) ? 'soft' : PILLOW.has(k) ? 'pillow' : THIN[k] ? 'thin' : '');
export const canStandOnWall = (k) => UPRIGHT.has(k);
const ALLOWED = { soft: /^([ebra][AB]|h)\d$/, pillow: /^(l[AB]|g)\d$/, thin: /^(w[AB]|f)\d$/ };
export const validPose = (k, p) => p === '' || (typeof p === 'string' && ALLOWED[poseClass(k)]?.test(p) && Number(p.at(-1)) < VARIANTS[p[0]] && (p[0] !== 'w' || UPRIGHT.has(k)));
export const pose = (rng, type, dir = '') => `${type}${dir}${rng.int(0, VARIANTS[type] - 1)}`;

/* Cross sections followed by a fabric, from the inside to the outside; the second point is the edge it hangs from. World units. */
const SECTION = { e: [[-400, 0], [0, 0], [0, -700]], b: [[-46, 0], [0, 0], [0, -80], [100, -80], [100, -500]], r: [[-106, 108], [0, 0], [0, -700]], a: [[-42, 0], [0, 0], [0, -700]] };
const SHARE = { e: [.34, .46, .58], b: [.3, .42], r: [.5, .66], a: [.34, .42] };
/** Length of fabric under the edge, in drawing units: the support has to be high enough. */
export const dropOf = (k, p) => (p[0] === 'e' ? boxOf(k).h * .92 * (1 - SHARE.e[Number(p.at(-1))]) : 0);

const images = new Map(), textures = new Map(), puffs = new Map(), plates = new Map();
export async function loadKind(id) {
    if (images.has(id)) return;
    const img = new Image();
    await new Promise((ok, ko) => { img.onload = ok; img.onerror = ko; img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgFor(id, 400))}`; });
    images.set(id, img);
}
export const newCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
function texture(id, px) {
    const key = `${id}|${px}`;
    if (!textures.has(key)) {
        const b = boxOf(id), z = px / Math.max(b.w, b.h), c = newCanvas(b.w * z, b.h * z), x = c.getContext('2d', { willReadFrequently: true });
        x.drawImage(images.get(id), 0, 0, c.width, c.height);
        textures.set(key, { w: c.width, h: c.height, d: x.getImageData(0, 0, c.width, c.height).data });
    }
    return textures.get(key);
}

const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
const dice = (seed) => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const ease = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
/** Soft floor: anything pushed under the limit spreads just above it. */
const rest = (x, soft) => (x > soft * 3 ? x : soft * Math.log(1 + Math.exp(x / soft)));

/* ---------- Surfaces ---------- */
function section(type, s) {
    const pts = SECTION[type].map(([q, z]) => [q / s, z / s]);
    const raw = (l) => {
        if (l < 0) { const [x, y] = pts[0], n = Math.hypot(x, y); return [x * -l / n, y * -l / n]; }
        for (let i = 1; i < pts.length - 1; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], n = Math.hypot(x1 - x0, y1 - y0); if (l <= n || i === pts.length - 2) return [x0 + (x1 - x0) * l / n, y0 + (y1 - y0) * l / n]; l -= n; }
        return pts.at(-1);
    };
    const at = (l, r = 9) => { const a = raw(l - r), b = raw(l), c = raw(l + r); return [(a[0] + 2 * b[0] + c[0]) / 4, (a[1] + 2 * b[1] + c[1]) / 4]; };
    return { at, back: Math.hypot(...pts[0]) };
}
function fabric(id, p, s, rnd) {
    const b = boxOf(id), type = p[0], path = section(type, s), len = b.h * .92, wid = b.w * .45, share = SHARE[type][Number(p.at(-1))], l0 = Math.max(-share * len, type === 'e' ? -1e3 : -path.back + 3);
    const ph = rnd() * 6.28, ph2 = rnd() * 6.28, k1 = 5.5 + rnd() * 2, sway = (rnd() - .5) * 12, tilt = (rnd() - .5) * .16;
    return (u, v) => {
        const x = u * 2 - 1, l = Math.max(l0, (v - share + x * tilt) * len), h = ease(l / 50), top = 1 - h, [q0, z0] = path.at(l), [q1, z1] = path.at(l + 1);
        const tq = q1 - q0, tz = z1 - z0, n = Math.hypot(tq, tz) || 1;
        const pleat = Math.sin(x * k1 + ph + l * .012) * .62 + Math.sin(x * k1 * 1.9 + ph2) * .38, crease = Math.sin(x * 4.2 + l * .09 + ph2) * Math.sin(l * .07 - x * 2.4 + ph);
        const d = 3 + h * 7.5 * (pleat + 1) + top * 3.4 * (crease + 1);
        return [x * wid * (1 - .13 * h) + sway * h * h * (l / len) + top * 2 * Math.sin(l * .11 + ph), q0 - tz / n * d, z0 + tq / n * d];
    };
}
function thrown(id, p, rnd) {
    const b = boxOf(id), turn = -Math.PI / 4 + [0, .5, -.55, 1.25, -1.3][Number(p.at(-1))], c = Math.cos(turn), n = Math.sin(turn);
    const folds = Array.from({ length: 4 }, (_, i) => { const a = rnd() * 3.14; return { x: Math.cos(a), y: Math.sin(a), o: (rnd() - .5) * b.w * .5, h: (i ? 5 : 9) + rnd() * 4, w: 7 + rnd() * 5, pull: 2.5 + rnd() * 3 }; });
    return (u, v) => {
        let x = (u - .5) * b.w * 1.02, y = (v - .5) * b.h * 1.02, z = 0;
        const flat = (1 - Math.abs(u * 2 - 1) ** 3) * (1 - Math.abs(v * 2 - 1) ** 3);
        for (const f of folds) { const d = x * f.x + y * f.y - f.o, g = Math.exp(-((d / f.w) ** 2)); z += f.h * g; const t = Math.tanh(d / (f.w * 2)) * f.pull; x -= f.x * t; y -= f.y * t; }
        z = 2.5 + (z + 2.2 * Math.sin(x * .13 + y * .06) * Math.sin(y * .15)) * (.15 + .85 * flat);
        return [x * c - y * n, x * n + y * c, Math.max(.6, z)];
    };
}
/** How far each point of a cushion is from its seam (0 to 1): this is what inflates it. Same for every pose. */
const N = 40;
function puffOf(id) {
    if (puffs.has(id)) return puffs.get(id);
    const tex = texture(id, 96), solid = new Uint8Array((N + 1) ** 2);
    let dist = new Float32Array((N + 1) ** 2);
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) solid[j * (N + 1) + i] = tex.d[(Math.min(tex.h - 1, Math.round(j / N * tex.h)) * tex.w + Math.min(tex.w - 1, Math.round(i / N * tex.w))) * 4 + 3] > 120 ? 1 : 0;
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
        let m = solid[j * (N + 1) + i] ? 144 : 0;
        if (m) for (let y = -12; y <= 12; y++) for (let x = -12; x <= 12; x++) { const X = i + x, Y = j + y, q = x * x + y * y; if (q < m && (X < 0 || Y < 0 || X > N || Y > N || !solid[Y * (N + 1) + X])) m = q; }
        dist[j * (N + 1) + i] = Math.sqrt(m) / 12;
    }
    for (let n = 0; n < 3; n++) { const d = dist, e = d.slice(); for (let j = 1; j < N; j++) for (let i = 1; i < N; i++) { const o = j * (N + 1) + i; e[o] = (d[o] * 2 + d[o - 1] + d[o + 1] + d[o - N - 1] + d[o + N + 1]) / 6; } dist = e; }
    puffs.set(id, dist);
    return dist;
}
function cushion(id, p, rnd) {
    const b = boxOf(id), dist = puffOf(id);
    const thick = (u, v) => { const x = u * N, y = v * N, i = Math.min(N - 1, x | 0), j = Math.min(N - 1, y | 0), fx = x - i, fy = y - j, o = j * (N + 1) + i; const t = (dist[o] * (1 - fx) + dist[o + 1] * fx) * (1 - fy) + (dist[o + N + 1] * (1 - fx) + dist[o + N + 2] * fx) * fy; return 18 * Math.max(0, 1 - (1 - t) ** 2) ** .68; };
    const v0 = Number(p.at(-1)), lean = p[0] === 'l', roll = (lean ? [-.14, .1, .34, -.36] : [-.6, -1.1, -.2, -1.6])[v0] + (rnd() - .5) * .1, cr = Math.cos(roll), sr = Math.sin(roll), w = b.w * (lean ? .9 : .84), h = b.h * (lean ? .92 : .84);
    const yaw = lean ? [.16, -.2, .05, -.06][v0] : 0, tip = lean ? .36 : 0, cy = Math.cos(yaw), sy = Math.sin(yaw), ct = Math.cos(tip), st = Math.sin(tip), rise = (Math.abs(w * sr) + Math.abs(h * cr)) / 2 * .93;
    return (face) => (u, v) => {
        const x0 = (u - .5) * w, y0 = (v - .5) * h, x = x0 * cr - y0 * sr, y = x0 * sr + y0 * cr, t = thick(u, v) * (face < 0 ? -.45 : 1);
        if (!lean) return [x, y, rest(9 + t + x * .1, 2.4)];
        const q = y * st + t * ct, a = x * cy + q * sy;
        return [a, rest(9 + q * cy - x * sy + rise * st * .5, 3), rest(rise * ct - y * ct + t * st, 3)];
    };
}

/* ---------- Rendering ---------- */
const LIGHT = [.16, .6, .84];
/** Fills a grid of surface points with the drawing: depth buffer, smooth shading from the folds. */
function paintGrid(out, zb, W, H, tex, at, flip, m, n, res, ox, oy, dark) {
    const P = new Float32Array((m + 1) * (n + 1) * 4), Q = [];
    for (let j = 0; j <= n; j++) for (let i = 0; i <= m; i++) { const q = at(i / m, j / n); Q.push(flip ? [q[1], -q[0], q[2]] : q); }
    const g = (i, j) => Q[Math.max(0, Math.min(n, j)) * (m + 1) + Math.max(0, Math.min(m, i))];
    for (let j = 0; j <= n; j++) for (let i = 0; i <= m; i++) {
        const a = g(i - 1, j), b = g(i + 1, j), c = g(i, j - 1), d = g(i, j + 1), ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - c[0], vy = d[1] - c[1], vz = d[2] - c[2];
        let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
        const l = (Math.hypot(x, y, z) || 1) * (x + y + z < 0 ? -1 : 1), q = g(i, j), o = (j * (m + 1) + i) * 4;
        x /= l; y /= l; z /= l;
        P[o] = (q[0] - q[1] - ox) * res; P[o + 1] = ((q[0] + q[1]) / 2 - q[2] - oy) * res; P[o + 2] = q[0] + q[1] + q[2];
        P[o + 3] = (.5 + .64 * (x * LIGHT[0] + y * LIGHT[1] + z * LIGHT[2])) * dark;
    }
    const tri = (i0, j0, i1, j1, i2, j2) => {
        const A = (j0 * (m + 1) + i0) * 4, B = (j1 * (m + 1) + i1) * 4, C = (j2 * (m + 1) + i2) * 4;
        const x0 = P[A], y0 = P[A + 1], x1 = P[B], y1 = P[B + 1], x2 = P[C], y2 = P[C + 1], area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
        if (Math.abs(area) < 1e-4) return;
        const xa = Math.max(0, Math.floor(Math.min(x0, x1, x2))), xb = Math.min(W - 1, Math.ceil(Math.max(x0, x1, x2))), ya = Math.max(0, Math.floor(Math.min(y0, y1, y2))), yb = Math.min(H - 1, Math.ceil(Math.max(y0, y1, y2)));
        for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
            const w1 = ((x - x0) * (y2 - y0) - (x2 - x0) * (y - y0)) / area, w2 = ((x1 - x0) * (y - y0) - (x - x0) * (y1 - y0)) / area, w0 = 1 - w1 - w2;
            if (w0 < -.001 || w1 < -.001 || w2 < -.001) continue;
            const d = w0 * P[A + 2] + w1 * P[B + 2] + w2 * P[C + 2], o = y * W + x;
            if (d < zb[o]) continue;
            const tx = (w0 * i0 + w1 * i1 + w2 * i2) / m * (tex.w - 1), ty = (w0 * j0 + w1 * j1 + w2 * j2) / n * (tex.h - 1);
            const X = Math.max(0, Math.min(tex.w - 2, tx | 0)), Y = Math.max(0, Math.min(tex.h - 2, ty | 0)), fx = Math.min(1, tx - X), fy = Math.min(1, ty - Y), T = (Y * tex.w + X) * 4, T2 = T + tex.w * 4, D = tex.d;
            const mixAt = (c) => (D[T + c] * (1 - fx) + D[T + 4 + c] * fx) * (1 - fy) + (D[T2 + c] * (1 - fx) + D[T2 + 4 + c] * fx) * fy, al = mixAt(3) / 255;
            if (al < .04) continue;
            const s = w0 * P[A + 3] + w1 * P[B + 3] + w2 * P[C + 3], up = Math.max(0, s - 1) * 210, e = o * 4, ba = out[e + 3] / 255, na = al + ba * (1 - al);
            for (let c = 0; c < 3; c++) { const v = Math.min(255, mixAt(c) / Math.max(al, .2) * Math.min(al + .2, 1) * Math.min(1, s) + up) ; out[e + c] = (v * al + out[e + c] * ba * (1 - al)) / na; }
            out[e + 3] = na * 255;
            if (al > .7) zb[o] = d;
        }
    };
    for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) { tri(i, j, i + 1, j, i, j + 1); tri(i + 1, j, i + 1, j + 1, i, j + 1); }
    return Q;
}
/** Dark contour around the whole silhouette, like the line of the SVG drawings. */
function contour(c, r) {
    const o = newCanvas(c.width, c.height), x = o.getContext('2d');
    for (let i = 0; i < 10; i++) x.drawImage(c, Math.cos(i * .628) * r, Math.sin(i * .628) * r);
    x.globalCompositeOperation = 'source-in'; x.fillStyle = `rgb(${INK})`; x.fillRect(0, 0, o.width, o.height);
    x.globalCompositeOperation = 'source-over'; x.drawImage(c, 0, 0);
    return o;
}
const PAD = 5;
function bakeSurface(o, res) {
    const p = o.p, flip = p[1] === 'B', rnd = dice(hash(`${o.k}${p.replace(/[AB]/, '')}`)), pillow = p[0] === 'l' || p[0] === 'g';
    const tex = texture(o.k, res < .8 ? 96 : 320), soft = pillow ? cushion(o.k, p, rnd) : null, faces = pillow ? [[soft(-1), .82], [soft(1), 1]] : [[p[0] === 'h' ? thrown(o.k, p, rnd) : fabric(o.k, p, o.s, rnd), 1]];
    const m = res < .8 ? 14 : pillow ? 60 : 40, n = res < .8 ? 16 : pillow ? 60 : 44;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const [at] of faces) for (let j = 0; j <= 16; j++) for (let i = 0; i <= 16; i++) { const q = at(i / 16, j / 16), a = flip ? q[1] : q[0], b = flip ? -q[0] : q[1], X = a - b, Y = (a + b) / 2 - q[2]; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); }
    x0 -= PAD; y0 -= PAD; x1 += PAD; y1 += PAD;
    const c = newCanvas((x1 - x0) * res, (y1 - y0) * res), x = c.getContext('2d'), im = x.createImageData(c.width, c.height), zb = new Float32Array(c.width * c.height).fill(-1e9);
    for (const [at, dark] of faces) paintGrid(im.data, zb, c.width, c.height, tex, at, flip, m, n, res, x0, y0, dark);
    x.putImageData(im, 0, 0);
    return { src: contour(c, (pillow ? .35 : .9) * res), w: c.width / res, h: c.height / res, ax: -x0, ay: -y0 };
}
/** Front and side of a thin object, drawn once per size. */
function plateOf(id, z) {
    const key = `${id}|${z}`;
    if (!plates.has(key)) {
        const b = boxOf(id), [front, side] = [0, 1].map(() => newCanvas(b.w * z, b.h * z)), x = side.getContext('2d');
        front.getContext('2d').drawImage(images.get(id), 0, 0, front.width, front.height);
        /* side: the colours of the drawing melted together, without its lines */
        const k = 9 / Math.max(front.width, front.height), melt = newCanvas(front.width * k, front.height * k);
        melt.getContext('2d').drawImage(front, 0, 0, melt.width, melt.height);
        for (let i = 0; i < 8; i++) x.drawImage(melt, 0, 0, side.width, side.height);
        x.globalCompositeOperation = 'source-atop'; x.fillStyle = `rgba(${INK},.3)`; x.fillRect(0, 0, side.width, side.height);
        x.globalCompositeOperation = 'destination-in'; x.drawImage(front, 0, 0);
        plates.set(key, { front, side });
    }
    return plates.get(key);
}
/** Thin objects stay stiff: the drawing is laid in the plane of the support and given an edge. */
function bakePlate(o, res) {
    const p = o.p, b = boxOf(o.k), { front, side } = plateOf(o.k, res < .8 ? 1 : Math.ceil(res * 2) / 2 + .5), T = THIN[o.k], v = Number(p.at(-1)), wall = p[0] === 'w';
    let U, V, step;
    if (wall) { const d = [.16, .24][v], f = p[1] === 'B' ? -1 : 1; U = [.9, .45 * f]; V = [-d * f, .96 + d / 2]; step = [f, -.5]; }
    else { const t = v * Math.PI / 4 + .3, c = Math.cos(t), s = Math.sin(t), k = .86; U = [c * k * 1.08, s * k * .6]; V = [-s * k * 1.08, c * k * .6]; step = [0, -1]; }
    const X = (x, y) => [x * U[0] + y * V[0], x * U[1] + y * V[1]], w = b.w / 2, h = b.h / 2, at = [[-w, -h], [w, -h], [w, h], [-w, h]].map(([x, y]) => X(x, wall ? y - h : y));
    const xs = at.flatMap((q) => [q[0], q[0] + step[0] * T]), ys = at.flatMap((q) => [q[1], q[1] + step[1] * T]), x0 = Math.min(...xs) - PAD, y0 = Math.min(...ys) - PAD, x1 = Math.max(...xs) + PAD, y1 = Math.max(...ys) + PAD;
    const c = newCanvas((x1 - x0) * res, (y1 - y0) * res), x = c.getContext('2d');
    const stamp = (src, k) => { x.setTransform(U[0] * res, U[1] * res, V[0] * res, V[1] * res, (step[0] * k - x0) * res, (step[1] * k - y0) * res); x.drawImage(src, -w, wall ? -b.h : -h, b.w, b.h); };
    const from = wall ? T : 0, to = wall ? 0 : T, n = Math.ceil(T * res / 1.2);
    for (let i = 0; i < n; i++) stamp(side, from + (to - from) * i / n);
    stamp(front, to);
    x.setTransform(1, 0, 0, 1, 0, 0);
    return { src: contour(c, .8 * res), w: c.width / res, h: c.height / res, ax: -x0, ay: -y0 };
}
const fitted = (o) => (o.p && 'bra'.includes(o.p[0]) ? o.s.toFixed(2) : '');
export const artKey = (o) => `${o.k}|${o.p || ''}|${fitted(o)}`;
/** Drawing of an object in its pose, res = pixels per drawing unit; (ax, ay) = the point that touches the support. */
export function artOf(o, res) {
    if (!o.p) { const b = boxOf(o.k); return { src: images.get(o.k), w: b.w, h: b.h, ax: b.w / 2, ay: b.h }; }
    return o.p[0] === 'f' || o.p[0] === 'w' ? bakePlate(o, res) : bakeSurface(o, res);
}

/* ---------- Silhouettes used by the occlusion and the clicks ---------- */
const MASK = 72, shapes = new Map();
export function shapeOf(o) {
    const key = artKey(o);
    let s = shapes.get(key);
    if (!s) {
        const b = boxOf(o.k), art = artOf(o, Math.min(.75, MASK / Math.max(b.w, b.h))), z = MASK / Math.max(art.w, art.h), c = newCanvas(art.w * z, art.h * z), x = c.getContext('2d', { willReadFrequently: true });
        x.drawImage(art.src, 0, 0, c.width, c.height);
        const px = x.getImageData(0, 0, c.width, c.height).data, a = new Uint8Array(c.width * c.height);
        for (let i = 0; i < a.length; i++) a[i] = px[i * 4 + 3] > 110 ? 1 : 0;
        s = { w: c.width, h: c.height, a, bw: art.w, bh: art.h, ax: art.ax, ay: art.ay };
        shapes.set(key, s);
    }
    return s;
}
