// NeuroDrive – track.js : construit un circuit à partir de ses points (ligne centrale, champs de distance, portes). Aucun pixel n'est lu pendant la simulation.
import { TRACKS } from './config.js';
import { atan2, wrap, sin, cos } from './math.js';

export const STEP = 2;           // écart entre deux échantillons de la ligne centrale (m)
export const KERB = 1.15;        // largeur d'une bordure (m)
export const GATE_MARGIN = 5;    // une porte dépasse la piste de 5 m de chaque côté
const FAR = -6;

const cache = new Map();
export function getTrack(id) {
    if (!TRACKS[id]) throw new Error('Circuit inconnu : ' + id);
    if (!cache.has(id)) cache.set(id, build(TRACKS[id]));
    return cache.get(id);
}

/** Lignes droites raccordées par des arcs, échantillonnées régulièrement puis lissées pour des entrées de virage progressives. */
function centerline(def) {
    const c = def.corners, n = c.length, dense = [], push = (x, y, k, f) => { const a = c[k], b = c[(k + 1) % n]; dense.push([x, y, ...[3, 4, 5].map((q) => a[q] + (b[q] - a[q]) * f)]); };
    const arcs = c.map((p, i) => {
        const a = c[(i + n - 1) % n], b = c[(i + 1) % n], ux = p[0] - a[0], uy = p[1] - a[1], vx = b[0] - p[0], vy = b[1] - p[1], lu = Math.sqrt(ux * ux + uy * uy), lv = Math.sqrt(vx * vx + vy * vy);
        const turn = wrap(atan2(vy, vx) - atan2(uy, ux)), cut = p[2] * sin(Math.abs(turn) / 2) / cos(Math.abs(turn) / 2);
        return { turn, cut, ux: ux / lu, uy: uy / lu, vx: vx / lv, vy: vy / lv, inX: p[0] - ux / lu * cut, inY: p[1] - uy / lu * cut, outX: p[0] + vx / lv * cut, outY: p[1] + vy / lv * cut, r: p[2] };
    });
    for (let i = 0; i < n; i++) {
        const a = arcs[i], b = arcs[(i + 1) % n], side = a.turn > 0 ? 1 : -1, cx = a.inX - a.uy * a.r * side, cy = a.inY + a.ux * a.r * side, m = Math.max(4, Math.ceil(Math.abs(a.turn) * a.r * 2));
        for (let q = 0; q < m; q++) { const t = a.turn * q / m, s = sin(t), k = cos(t), rx = a.inX - cx, ry = a.inY - cy; push(cx + rx * k - ry * s, cy + rx * s + ry * k, i, 0); }
        const dx = b.inX - a.outX, dy = b.inY - a.outY, l = Math.sqrt(dx * dx + dy * dy), q = Math.max(1, Math.ceil(l * 2));
        for (let k = 0; k < q; k++) push(a.outX + dx * k / q, a.outY + dy * k / q, i, k / q);
        if (i === n - 1) dense.mark = dense.length - Math.round(q * (1 - def.start));
    }
    return smooth(resample(resample(dense, dense.mark), 0), 4);
}
/** Points régulièrement espacés d'environ STEP mètres, en commençant à l'indice donné. */
function resample(src, first) {
    const N = src.length, at = (i) => src[(i + first) % N], acc = [0];
    for (let i = 0; i < N; i++) { const a = at(i), b = at(i + 1), dx = b[0] - a[0], dy = b[1] - a[1]; acc.push(acc[i] + Math.sqrt(dx * dx + dy * dy)); }
    const total = acc[N], m = Math.round(total / STEP), out = [];
    for (let i = 0, j = 0; i < m; i++) { const s = i * total / m; while (acc[j + 1] <= s) j++; const f = (s - acc[j]) / (acc[j + 1] - acc[j]), b = at(j + 1); out.push(at(j).map((v, k) => v + (b[k] - v) * f)); }
    return out;
}
function smooth(p, r) {
    const n = p.length, w = []; let sum = 0;
    for (let k = -r; k <= r; k++) { w.push(r + 1 - Math.abs(k)); sum += r + 1 - Math.abs(k); }
    return resample(p.map((_, i) => p[0].map((__, c) => { let v = 0; for (let k = -r; k <= r; k++) v += p[(i + k + n) % n][c] * w[k + r]; return v / sum; })), 0);
}

function build(def) {
    const pts = centerline(def), n = pts.length;
    let length = 0;
    for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; length += Math.sqrt((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2); }
    const ds = length / n;
    const F = () => new Float64Array(n), x = F(), y = F(), tx = F(), ty = F(), curv = F(), half = F(), runL = F(), runR = F();
    for (let i = 0; i < n; i++) { x[i] = pts[i][0]; y[i] = pts[i][1]; half[i] = pts[i][2]; runL[i] = pts[i][3]; runR[i] = pts[i][4]; }
    for (let i = 0; i < n; i++) {
        const a = (i + n - 1) % n, b = (i + 1) % n, dx = x[b] - x[a], dy = y[b] - y[a], l = Math.sqrt(dx * dx + dy * dy);
        tx[i] = dx / l; ty[i] = dy / l;
    }
    const raw = F();
    for (let i = 0; i < n; i++) { const a = (i + n - 2) % n, b = (i + 2) % n; raw[i] = wrap(atan2(ty[b], tx[b]) - atan2(ty[a], tx[a])) / (4 * ds); }
    for (let i = 0; i < n; i++) { let s = 0; for (let k = -3; k <= 3; k++) s += raw[(i + k + n) % n]; curv[i] = s / 7; }

    /* Bordures à la corde et en sortie des virages marqués, graviers du côté extérieur des virages lents. Gauche = -normale. */
    const kerbL = new Uint8Array(n), kerbR = new Uint8Array(n), gravL = new Uint8Array(n), gravR = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
        const c = curv[i];
        if (Math.abs(c) < .0085) continue;
        const inner = c > 0 ? kerbR : kerbL, outer = c > 0 ? kerbL : kerbR;
        inner[i] = 1;
        for (let k = 4; k <= 14; k++) outer[(i + k) % n] = 1;
        if (Math.abs(c) > .026) for (let k = -2; k <= 14; k++) (c > 0 ? gravL : gravR)[(i + k + n) % n] = 1;
    }
    for (let i = 0; i < n; i++) { if (runL[i] < 13) gravL[i] = 0; if (runR[i] < 13) gravR[i] = 0; }

    /* Grille de 1 m : edge = distance au bord de l'asphalte (positive sur la piste), wall = distance à la barrière, near = échantillon le plus proche. */
    const w = def.w + 1, h = def.h + 1, edge = new Float32Array(w * h).fill(FAR), wall = new Float32Array(w * h).fill(FAR), near = new Uint16Array(w * h), best = new Float32Array(w * h).fill(1e9);
    for (let i = 0; i < n; i++) {
        const R = half[i] + Math.max(runL[i], runR[i]) + 7, x0 = Math.max(0, Math.floor(x[i] - R)), x1 = Math.min(w - 1, Math.ceil(x[i] + R)), y0 = Math.max(0, Math.floor(y[i] - R)), y1 = Math.min(h - 1, Math.ceil(y[i] + R));
        for (let gy = y0; gy <= y1; gy++) for (let gx = x0; gx <= x1; gx++) {
            const dx = gx - x[i], dy = gy - y[i], d2 = dx * dx + dy * dy, k = gy * w + gx;
            if (d2 < best[k]) { best[k] = d2; near[k] = i; }
            const along = Math.abs(dx * tx[i] + dy * ty[i]), lat = -dx * ty[i] + dy * tx[i], al = Math.abs(lat);
            if (al > R || along > .6 * ds + al * Math.abs(curv[i]) * ds) continue;
            const e = half[i] - al, b = Math.min(half[i] + runR[i] - lat, half[i] + runL[i] + lat);
            if (e > edge[k]) edge[k] = e;
            if (b > wall[k]) wall[k] = b;
        }
    }
    const gates = [], count = def.checkpoints;
    for (let k = 0; k < count; k++) gates.push(Math.round(k * n / count) % n);
    const track = { def, id: def.id, n, ds, length, x, y, tx, ty, curv, half, runL, runR, kerbL, kerbR, gravL, gravR, w, h, edge, wall, near, gates, gateGap: length / count };
    track.turns = findTurns(track);
    return track;
}

/** Virages détectés sur la courbure, numérotés dans l'ordre du tour. */
function findTurns(t) {
    const out = [], lim = .0075;
    let start = -1, peak = 0, at = 0, sum = 0;
    for (let i = 0; i <= t.n; i++) {
        const c = t.curv[i % t.n], on = Math.abs(c) > lim, sameSide = start < 0 || Math.sign(c) === Math.sign(t.curv[at]);
        if (on && sameSide && i < t.n) { if (start < 0) { start = i; peak = 0; sum = 0; } sum += c * t.ds; if (Math.abs(c) > peak) { peak = Math.abs(c); at = i; } }
        else if (start >= 0) { if (Math.abs(sum) > .3) out.push({ i: at, from: start, to: i, radius: 1 / peak, angle: sum }); start = -1; if (on && i < t.n) i--; }
    }
    return out.map((v, k) => ({ ...v, n: k + 1 }));
}

/** Interpolation bilinéaire d'un champ de la grille. */
export function field(t, f, px, py) {
    const gx = px | 0, gy = py | 0;
    if (px < 0 || py < 0 || gx >= t.w - 1 || gy >= t.h - 1) return FAR;
    const fx = px - gx, fy = py - gy, k = gy * t.w + gx, a = f[k], c = f[k + t.w];
    return (a + (f[k + 1] - a) * fx) * (1 - fy) + (c + (f[k + t.w + 1] - c) * fx) * fy;
}
