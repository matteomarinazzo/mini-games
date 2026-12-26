// NeuroDrive – art.js : dessin vectoriel du circuit et des voitures (Canvas 2D). Aucun effet sur la simulation ; aucune image stockée.
import { KERB } from './track.js';
import { VEHICLES } from './config.js';

const TAU = Math.PI * 2;
/** Hasard propre au décor : ne touche jamais les générateurs de l'évolution. */
const noise = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

/* ─── Géométrie du circuit pour le dessin ─── */
/** Ligne décalée de la ligne centrale. off : nombre ou fonction (i) → décalage, positif à droite. */
function offset(t, off, from = 0, to = t.n) {
    const out = [];
    for (let q = from; q <= to; q++) { const i = ((q % t.n) + t.n) % t.n, d = typeof off === 'function' ? off(i, q) : off; out.push([t.x[i] - t.ty[i] * d, t.y[i] + t.tx[i] * d]); }
    return out;
}
/** Courbe lissée passant par les milieux des segments. */
export function curve(p, pts, closed) {
    const n = pts.length; if (n < 3) return;
    if (closed) { const a = pts[n - 1], b = pts[0]; p.moveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); for (let i = 0; i < n; i++) { const c = pts[i], d = pts[(i + 1) % n]; p.quadraticCurveTo(c[0], c[1], (c[0] + d[0]) / 2, (c[1] + d[1]) / 2); } p.closePath(); }
    else { p.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < n - 1; i++) { const c = pts[i], d = pts[i + 1]; p.quadraticCurveTo(c[0], c[1], (c[0] + d[0]) / 2, (c[1] + d[1]) / 2); } p.lineTo(pts[n - 1][0], pts[n - 1][1]); }
}
const pathOf = (pts, closed) => { const p = new Path2D(); curve(p, pts, closed); return p; };
const loop = (pts) => (pts.length > 1 ? pts.slice(0, -1) : pts);

/** Tracé des barrières : contour du champ de distance, suivi avec interpolation puis lissé en courbes. C'est la limite réelle des collisions. */
function contours(t) {
    const { w, h, wall } = t, seg = new Map(), key = (x, y) => Math.round(x * 64) * 1e6 + Math.round(y * 64), pt = new Map();
    const link = (a, b) => { const ka = key(...a), kb = key(...b); pt.set(ka, a); pt.set(kb, b); for (const [u, v] of [[ka, kb], [kb, ka]]) { if (!seg.has(u)) seg.set(u, []); seg.get(u).push(v); } };
    for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) {
        const k = y * w + x, a = wall[k], b = wall[k + 1], c = wall[k + w + 1], d = wall[k + w], m = (a > 0) | (b > 0) << 1 | (c > 0) << 2 | (d > 0) << 3;
        if (!m || m === 15) continue;
        const T = [x + a / (a - b), y], R = [x + 1, y + b / (b - c)], B = [x + d / (d - c), y + 1], L = [x, y + a / (a - d)];
        const s = { 1: [L, T], 2: [T, R], 3: [L, R], 4: [R, B], 6: [T, B], 7: [L, B], 8: [B, L], 9: [B, T], 11: [B, R], 12: [R, L], 13: [R, T], 14: [T, L], 5: [L, T, R, B], 10: [T, R, B, L] }[m];
        for (let i = 0; i < s.length; i += 2) link(s[i], s[i + 1]);
    }
    const out = [], seen = new Set();
    for (const start of seg.keys()) {
        if (seen.has(start)) continue;
        const line = []; let cur = start;
        while (cur !== undefined && !seen.has(cur)) { seen.add(cur); line.push(pt.get(cur)); cur = seg.get(cur).find((v) => !seen.has(v)); }
        if (line.length < 40) continue;
        let p = line; const n = p.length;
        for (let pass = 0; pass < 3; pass++) p = p.map((_, i) => { let x = 0, y = 0; for (let k = -4; k <= 4; k++) { const q = p[(i + k + n) % n]; x += q[0]; y += q[1]; } return [x / 9, y / 9]; });
        out.push(p.filter((_, i) => i % 3 === 0));
    }
    return out;
}
/** Suites d'échantillons consécutifs vérifiant un drapeau. */
function runs(flag, n) {
    const out = []; let first = 0; while (first < n && flag[first]) first++;
    if (first === n) return [[0, n]];
    for (let q = first, s = -1; q <= first + n; q++) { const on = q < first + n && flag[q % n]; if (on && s < 0) s = q; else if (!on && s >= 0) { if (q - s > 2) out.push([s, q - 1]); s = -1; } }
    return out;
}

/* ─── Décor propre à chaque circuit ─── bâtiments : [x, y, largeur, hauteur, angle, genre]. Couleurs : sol, herbe, tonte, vibreurs, arbres. wood : densité des bois. */
const PINE = [['#1f4a35', '#2d6446', '#3f7f59'], ['#1c4138', '#275a4b', '#377561'], ['#2a4a2c', '#3b653a', '#52804c']];
const LOOK = { ground: '#141b1d', glow: '38,58,48', grass: '#2f5039', mow: '140,196,128', gravel: '#8d8069', kerb: '#d3343c', wood: .15, trees: PINE };
const SCENERY = {
    'training-oval': {
        look: { ground: '#17211e', glow: '52,78,58', grass: '#38603f', mow: '164,214,140', kerb: '#2f86d0', wood: .55 },
        buildings: [[250, 157, 130, 12, 0, 'pit'], [204, 133, 48, 20, 0, 'lab'], [270, 133, 40, 18, 0, 'garage'], [334, 150, 11, 11, 0, 'tower'], [262, 236, 170, 13, 0, 'stand'], [262, 1, 120, 11, 0, 'stand']], paddock: [148, 116, 224, 49],
    },
    'rookie-ring': {
        look: { ground: '#19211c', glow: '66,82,48', grass: '#446240', mow: '176,208,132', kerb: '#e08a2e', wood: .3, trees: [['#2a4a2c', '#3b653a', '#52804c'], ['#39522a', '#4e6e37', '#688c49'], ['#234631', '#326045', '#467c5a']] },
        buildings: [[262, 272, 150, 14, 0, 'pit'], [190, 240, 52, 25, 0, 'lab'], [262, 241, 44, 23, 0, 'garage'], [350, 268, 11, 11, 0, 'tower'], [276, 349, 190, 13, 0, 'stand'], [556, 232, 12, 84, 0, 'stand'], [286, 66, 46, 18, 0, 'garage']], paddock: [128, 220, 262, 64],
    },
    'technical-lab': {
        look: { ground: '#151a20', glow: '40,58,72', grass: '#2b4a49', mow: '128,190,186', gravel: '#7d8288', kerb: '#1aa7b8', wood: .75, trees: [['#1c4138', '#275a4b', '#377561'], ['#1b3a42', '#275059', '#386b74'], ['#22443a', '#305d4e', '#437864']] },
        buildings: [[300, 331, 160, 12, 0, 'pit'], [226, 312, 50, 16, 0, 'garage'], [414, 324, 40, 22, 0, 'garage'], [470, 98, 72, 44, 0, 'lab'], [160, 100, 62, 34, 0, 'lab'], [172, 176, 40, 40, 0, 'garage'], [306, 74, 44, 26, 0, 'garage'], [300, 134, 13, 13, 0, 'tower'], [300, 402, 200, 13, 0, 'stand'], [512, 312, 30, 16, 0, 'garage']], paddock: [140, 298, 320, 43],
    },
    'apex-circuit': {
        look: { ground: '#1b1b17', glow: '84,70,40', grass: '#4d5534', mow: '196,194,120', gravel: '#9a8462', kerb: '#d3343c', wood: -.35, trees: [['#5a3a1c', '#8a5a26', '#b87e38'], ['#3d4a22', '#58692e', '#7a8c42'], ['#5c2c1e', '#8a4228', '#b45e36']] },
        buildings: [[340, 377, 160, 12, 0, 'pit'], [270, 343, 52, 25, 0, 'lab'], [345, 343, 46, 24, 0, 'garage'], [424, 371, 12, 12, 0, 'tower'], [370, 446, 210, 13, 0, 'stand'], [590, 205, 60, 20, 0, 'garage'], [396, 14, 110, 11, 0, 'stand'], [714, 340, 11, 80, 0, 'stand']], paddock: [222, 322, 240, 64],
    },
    'neural-gp': {
        look: { ground: '#12151d', glow: '46,54,84', grass: '#2a4440', mow: '128,186,170', gravel: '#80786c', kerb: '#e0b02e', wood: .85, trees: [['#17363a', '#22494c', '#326163'], ['#1c4138', '#275a4b', '#377561'], ['#1d3345', '#2a475d', '#3c607a']] },
        buildings: [[590, 427, 180, 13, 0, 'pit'], [530, 392, 60, 27, 0, 'lab'], [612, 392, 48, 25, 0, 'garage'], [702, 419, 13, 13, 0, 'tower'], [600, 495, 260, 14, 0, 'stand'], [200, 1, 200, 12, 0, 'stand'], [700, 186, 56, 62, 0, 'lab'], [566, 202, 80, 44, 0, 'garage'], [468, 236, 46, 70, 0, 'garage'], [190, 186, 150, 20, 0, 'garage'], [180, 281, 150, 24, 0, 'garage'], [208, 92, 130, 16, 0, 'garage'], [440, 330, 34, 34, .3, 'garage'], [815, 180, 12, 110, 0, 'stand']], paddock: [488, 366, 236, 68],
    },
    'synapse-ring': {
        name: [250, 376, 0], buildings: [[190, 328, 150, 17, 0, 'pit'], [150, 290, 58, 30, 0, 'lab'], [226, 291, 46, 24, 0, 'garage'], [272, 330, 12, 12, 0, 'tower'], [300, 414, 130, 13, 0, 'stand'], [470, 414, 90, 12, 0, 'stand'], [472, 1, 74, 10, 0, 'stand'], [8, 262, 10, 54, .1, 'stand'], [468, 90, 30, 20, .1, 'garage'], [520, 316, 30, 18, 0, 'garage'], [156, 124, 30, 15, 0, 'garage']],
        paddock: [84, 268, 218, 84], keep: [[84, 262, 222, 92], [240, 398, 300, 40], [420, -14, 110, 26], [-6, 226, 26, 74], [446, 76, 44, 32], [498, 300, 44, 34], [134, 110, 46, 30]],
    },
};
for (const s of Object.values(SCENERY)) { s.look = { ...LOOK, ...s.look }; if (!s.keep) s.keep = s.buildings.map(([x, y, w, h]) => [x - w / 2 - 6, y - h / 2 - 6, w + 12, h + 12]).concat([s.paddock]); }
export const lookOf = (id) => (SCENERY[id] ? SCENERY[id].look : LOOK);

export class TrackArt {
    constructor(track) {
        const t = this.t = track, H = t.half, sc = this.sc = SCENERY[track.id] || { buildings: [], keep: [], look: LOOK }; this.look = sc.look;
        const edge = (s, d) => loop(offset(t, (i) => s * (H[i] + d)));
        this.walls = contours(t); this.wallPath = new Path2D(); for (const w of this.walls) curve(this.wallPath, w, true);
        this.road = new Path2D(); curve(this.road, edge(1, 0), true); curve(this.road, edge(-1, 0), true);
        this.lines = [1, -1].map((s) => pathOf(edge(s, -.35), true)); this.center = pathOf(loop(offset(t, 0)), true);
        this.kerbs = []; this.gravel = [];
        for (const [flag, s] of [[t.kerbR, 1], [t.kerbL, -1]]) for (const [a, b] of runs(flag, t.n)) {
            const taper = (q) => Math.min(1, (q - a + .4) / 3, (b - q + .4) / 3), inner = offset(t, (i) => s * (H[i] - .05), a, b), outer = offset(t, (i, q) => s * (H[i] + KERB * taper(q)), a, b), p = new Path2D();
            curve(p, inner.concat(outer.reverse()), false); p.closePath();
            this.kerbs.push({ shape: p, line: pathOf(offset(t, (i) => s * (H[i] + KERB / 2), a, b), false), lip: pathOf(outer, false) });
        }
        for (const [flag, s, run] of [[t.gravR, 1, t.runR], [t.gravL, -1, t.runL]]) for (const [a, b] of runs(flag, t.n)) {
            if (b - a < 6) continue;
            const open = (q) => Math.min(1, (q - a) / 4, (b - q) / 4), inn = (i, q) => H[i] + KERB + .5 + (1 - Math.sqrt(Math.max(0, open(q)))) * (run[i] - 2), p = new Path2D();
            curve(p, offset(t, (i, q) => s * inn(i, q), a, b).concat(offset(t, (i) => s * (H[i] + run[i] + 3), a, b).reverse()), false); p.closePath();
            const rake = [.25, .45, .65, .85].map((f) => pathOf(offset(t, (i) => s * (H[i] + KERB + 1 + (run[i] - 2) * f), a + 3, b - 3), false));
            this.gravel.push({ shape: p, rake });
        }
        this.racing = pathOf(loop(offset(t, (i) => { let c = 0; for (let k = -12; k <= 12; k++) c += t.curv[(i + k + t.n) % t.n]; return Math.max(-3.6, Math.min(3.6, c / 25 * 130)); })), true);
        /* Bandes de tonte parallèles à la piste. */
        this.mow = []; for (const s of [1, -1]) for (const d of [3.4, 9.6, 15.8]) this.mow.push(pathOf(edge(s, d), true));
        this.trees = []; const blocked = (x, y) => sc.keep.some((k) => x > k[0] - 3 && x < k[0] + k[2] + 3 && y > k[1] - 3 && y < k[1] + k[3] + 3);
        for (let gy = -205, n = 1; gy < t.h + 205; gy += 9.5) for (let gx = -205; gx < t.w + 205; gx += 9.5, n++) {
            const x = gx + (noise(n) - .5) * 9, y = gy + (noise(n + .3) - .5) * 9, cl = Math.sin(x * .021 + 1.3) + Math.cos(y * .027 - x * .011) + Math.sin((x + y) * .043) * .6;
            if (cl < sc.look.wood + noise(n + .7) * .8 || blocked(x, y)) continue;
            const ix = Math.round(x), iy = Math.round(y);
            if (ix >= 0 && iy >= 0 && ix < t.w && iy < t.h && t.wall[iy * t.w + ix] > -4.5) continue;
            let near = false; for (const w of this.walls) for (let k = 0; k < w.length && !near; k += 2) near = Math.abs(w[k][0] - x) < 5.5 && Math.abs(w[k][1] - y) < 5.5;
            if (!near) this.trees.push([x, y, 2.6 + noise(n + .9) * 2.2, noise(n + .5)]);
        }
        this.masts = []; for (const w of this.walls) for (let k = 0, m = Math.max(3, Math.round(w.length / 34)); k < m; k++) this.masts.push(w[Math.floor(k * w.length / m)]);
    }

    /** Dessine la zone visible. ctx est déjà en mètres. px : pixels par mètre ; o : { decor, shadows, detail } */
    paint(ctx, box, px, o) {
        const t = this.t, seen = (x, y, r) => x + r > box[0] && x - r < box[2] && y + r > box[1] && y - r < box[3];
        ctx.lineJoin = ctx.lineCap = 'round';
        const K = this.look; ctx.fillStyle = K.ground; ctx.fillRect(box[0], box[1], box[2] - box[0], box[3] - box[1]);
        if (o.decor) {
            /* Terrain hors piste : grandes nappes douces. */
            for (let k = 0; k < 80; k++) { const x = noise(k + 40) * (t.w + 420) - 210, y = noise(k + 90) * (t.h + 420) - 210, r = 40 + noise(k + 7) * 70; if (!seen(x, y, r)) continue; const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, k % 3 ? `rgba(${K.glow},.42)` : 'rgba(9,14,16,.5)'); g.addColorStop(1, 'rgba(20,27,29,0)'); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); }
            if (this.sc.paddock) { const deep = this.sc.paddock[3] > 58; const [x, y, w, h] = this.sc.paddock; ctx.fillStyle = '#2a3036'; ctx.beginPath(); ctx.roundRect(x, y, w, h, 7); ctx.fill(); ctx.strokeStyle = 'rgba(210,225,235,.14)'; ctx.lineWidth = .25; for (let k = 0; deep && k < 26; k++) { ctx.beginPath(); ctx.moveTo(x + 8 + k * 3.4 + 118, y + 42); ctx.lineTo(x + 8 + k * 3.4 + 118, y + 49); ctx.stroke(); } }
        }
        /* Herbe entre les barrières */
        ctx.save(); ctx.clip(this.wallPath, 'evenodd');
        ctx.fillStyle = K.grass; ctx.fillRect(box[0], box[1], box[2] - box[0], box[3] - box[1]);
        for (const [w, a] of [[3.1, .07], [2.2, .06]]) { ctx.strokeStyle = `rgba(${K.mow},${a})`; ctx.lineWidth = w; for (const p of this.mow) ctx.stroke(p); }
        for (const g of this.gravel) { ctx.fillStyle = K.gravel; ctx.fill(g.shape); ctx.strokeStyle = 'rgba(58,48,34,.55)'; ctx.lineWidth = .5; ctx.stroke(g.shape); if (px > 2.4) { ctx.strokeStyle = 'rgba(214,198,164,.28)'; ctx.lineWidth = .32; for (const r of g.rake) ctx.stroke(r); } }
        ctx.strokeStyle = 'rgba(8,14,12,.42)'; ctx.lineWidth = 3.2; ctx.stroke(this.wallPath);
        ctx.restore();

        /* Piste */
        ctx.strokeStyle = 'rgba(8,12,12,.35)'; ctx.lineWidth = 1.6; ctx.stroke(this.road);
        ctx.fillStyle = '#3b4148'; ctx.fill(this.road, 'evenodd');
        ctx.save(); ctx.clip(this.road, 'evenodd');
        for (let k = 0; k < 34; k++) { const i = Math.floor(noise(k + 3) * t.n), x = t.x[i], y = t.y[i], l = 9 + noise(k + 5) * 16; if (!seen(x, y, 30)) continue; ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(t.ty[i], t.tx[i])); ctx.fillStyle = k % 2 ? 'rgba(18,22,26,.09)' : 'rgba(150,164,176,.035)'; ctx.beginPath(); ctx.roundRect(-l, -9 + (k % 3) * 6, l * 2, 7, 3.4); ctx.fill(); ctx.restore(); }
        for (const [w, a] of [[6.4, .1], [4.4, .12], [2.6, .14]]) { ctx.strokeStyle = `rgba(14,17,21,${a})`; ctx.lineWidth = w; ctx.stroke(this.racing); }
        ctx.restore();
        for (const k of this.kerbs) { ctx.fillStyle = '#e9edf0'; ctx.fill(k.shape); ctx.save(); ctx.clip(k.shape); ctx.strokeStyle = K.kerb; ctx.lineWidth = KERB * 2.4; ctx.lineCap = 'butt'; ctx.setLineDash([2.1, 2.1]); ctx.stroke(k.line); ctx.restore(); }
        ctx.strokeStyle = 'rgba(236,241,245,.82)'; ctx.lineWidth = Math.max(.24, .7 / px); for (const l of this.lines) ctx.stroke(l);
        this.marks(ctx, px);

        /* Barrières : ombre, rail métallique, liseré clair */
        if (o.shadows) { ctx.save(); ctx.translate(.7, .9); ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = 1.1; ctx.stroke(this.wallPath); ctx.restore(); }
        ctx.strokeStyle = '#59646e'; ctx.lineWidth = Math.max(1, 1.5 / px); ctx.stroke(this.wallPath);
        ctx.strokeStyle = '#c3ced7'; ctx.lineWidth = Math.max(.34, .8 / px); ctx.stroke(this.wallPath);

        if (!o.decor) return;
        for (const b of this.sc.buildings) if (seen(b[0], b[1], Math.max(b[2], b[3]))) building(ctx, b, px, o);
        if (o.shadows) { ctx.fillStyle = 'rgba(3,7,8,.34)'; ctx.beginPath(); for (const [x, y, r] of this.trees) if (seen(x, y, r + 3)) { ctx.moveTo(x + 1.5 + r, y + 1.9); ctx.arc(x + 1.5, y + 1.9, r, 0, TAU); } ctx.fill(); }
        for (const [x, y, r, c] of this.trees) if (seen(x, y, r)) tree(ctx, x, y, r, c, px, K.trees);
        for (const [x, y] of this.masts) if (seen(x, y, 24)) {
            if (o.shadows) { const g = ctx.createRadialGradient(x, y, 0, x, y, 22); g.addColorStop(0, 'rgba(226,240,255,.17)'); g.addColorStop(1, 'rgba(226,240,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 22, 0, TAU); ctx.fill(); }
            ctx.fillStyle = '#e8f2f8'; ctx.beginPath(); ctx.arc(x, y, .85, 0, TAU); ctx.fill();
        }
        for (const v of t.turns) {
            const s = v.angle > 0 ? -1 : 1, i = v.i, d = s * (t.half[i] + (s > 0 ? t.runR : t.runL)[i] + 6.5), x = t.x[i] - t.ty[i] * d, y = t.y[i] + t.tx[i] * d;
            if (!seen(x, y, 6)) continue;
            ctx.save(); ctx.translate(x, y); if (this.turn) ctx.rotate(-Math.PI / 2);
            ctx.fillStyle = '#0f1518'; ctx.strokeStyle = 'rgba(210,225,235,.5)'; ctx.lineWidth = .3; ctx.beginPath(); ctx.roundRect(-4.6, -3.1, 9.2, 6.2, 1.5); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#eef4f8'; ctx.font = '700 4.4px Anybody, Onest, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(v.n, 0, .25); ctx.restore();
        }
    }
    /** Ligne de départ, grille, nom du circuit. */
    marks(ctx, px) {
        const t = this.t, h = t.half[0], at = (i, fn) => { const k = ((i % t.n) + t.n) % t.n; ctx.save(); ctx.translate(t.x[k], t.y[k]); ctx.rotate(Math.atan2(t.ty[k], t.tx[k])); fn(); ctx.restore(); };
        at(0, () => { const n = 14, s = h * 2 / n; ctx.fillStyle = '#f2f5f7'; ctx.fillRect(-s, -h, s * 2, h * 2); ctx.fillStyle = '#14181c'; ctx.beginPath(); for (let k = 0; k < n; k++) ctx.rect(k % 2 ? 0 : -s, -h + k * s, s, s); ctx.fill(); });
        ctx.strokeStyle = 'rgba(240,245,248,.62)'; ctx.lineWidth = .22;
        for (let k = 0; k < 8; k++) at(-3 - k * 3, () => { const y = k % 2 ? 3 : -3; ctx.beginPath(); ctx.moveTo(-1.6, y - 1.35); ctx.lineTo(2.9, y - 1.35); ctx.lineTo(2.9, y + 1.35); ctx.lineTo(-1.6, y + 1.35); ctx.stroke(); });
        if (px > 1.2) at(Math.round(46 / t.ds), () => { ctx.fillStyle = 'rgba(238,244,248,.34)'; ctx.font = '800 5.4px Anybody, Onest, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(t.def.name.toUpperCase(), 0, .3); });
        for (const f of [1 / 3, 2 / 3]) at(Math.round(t.n * f), () => { ctx.fillStyle = 'rgba(80,214,255,.5)'; ctx.fillRect(-.2, -h + .4, .4, h * 2 - .8); });
    }
}

function tree(ctx, x, y, r, c, px, tones) {
    const tone = tones[c > .66 ? 0 : c > .33 ? 1 : 2];
    ctx.fillStyle = tone[0]; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    if (px < 1.6) return;
    ctx.fillStyle = tone[1]; ctx.beginPath(); for (let k = 0; k < 5; k++) { const a = k * TAU / 5 + c * 6, q = r * .42; ctx.moveTo(x + Math.cos(a) * q + r * .46 - r * .1, y + Math.sin(a) * q - r * .08); ctx.arc(x + Math.cos(a) * q - r * .1, y + Math.sin(a) * q - r * .08, r * .46, 0, TAU); } ctx.fill();
    ctx.fillStyle = tone[2]; ctx.beginPath(); ctx.arc(x - r * .28, y - r * .3, r * .36, 0, TAU); ctx.fill();
}
function building(ctx, [x, y, w, h, a, kind], px, o) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); const X = -w / 2, Y = -h / 2, box = (bx, by, bw, bh, r, f) => { ctx.fillStyle = f; ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, r); ctx.fill(); };
    if (o.shadows) box(X + 2.6, Y + 3.2, w, h, 1.6, 'rgba(0,0,0,.42)');
    if (kind === 'stand') {
        const wide = w >= h, n = 6; box(X, Y, w, h, 1.4, '#4a545e');
        for (let k = 0; k < n; k++) { ctx.fillStyle = k % 2 ? '#5d6a76' : '#525e69'; if (wide) ctx.fillRect(X + 1, Y + 1 + k * (h - 2) / n, w - 2, (h - 2) / n); else ctx.fillRect(X + 1 + k * (w - 2) / n, Y + 1, (w - 2) / n, h - 2); }
        const len = wide ? w : h; for (let k = 0; k < len * 1.6; k++) { const u = noise(k + len) * (len - 4) + 2, v = 1.6 + Math.floor(noise(k + 2.2) * n) * ((wide ? h : w) - 2) / n; ctx.fillStyle = ['#e8eef2', '#41d9ff', '#ff9d4a', '#93a1ad', '#7dff9a'][k % 5]; ctx.globalAlpha = .8; ctx.beginPath(); ctx.arc(X + (wide ? u : v), Y + (wide ? v : u), .42, 0, TAU); ctx.fill(); } ctx.globalAlpha = 1;
    } else if (kind === 'tower') {
        box(X, Y, w, h, 3, '#626e79'); box(X + 1.4, Y + 1.4, w - 2.8, h - 2.8, 2.2, '#1f2a33'); ctx.fillStyle = '#41d9ff'; ctx.beginPath(); ctx.arc(0, 0, 1.6, 0, TAU); ctx.fill();
    } else {
        const roof = ctx.createLinearGradient(0, Y, 0, -Y); roof.addColorStop(0, kind === 'lab' ? '#7b8894' : '#69747f'); roof.addColorStop(1, kind === 'lab' ? '#59656f' : '#4d5761'); box(X, Y, w, h, 1.6, roof);
        ctx.strokeStyle = 'rgba(230,240,248,.3)'; ctx.lineWidth = .35; ctx.beginPath(); ctx.roundRect(X + .8, Y + .8, w - 1.6, h - 1.6, 1.1); ctx.stroke();
        if (kind === 'pit') { for (let k = 0; k < 14; k++) { ctx.fillStyle = k % 2 ? '#3c464f' : '#444f59'; ctx.fillRect(X + 3 + k * (w - 6) / 14, Y + 3, (w - 6) / 14 - .8, h * .42); } ctx.fillStyle = '#41d9ff'; ctx.fillRect(X + 3, -Y - 2.6, w - 6, .7); }
        else if (kind === 'lab') { for (let k = 0; k < 4; k++) box(X + 4 + k * (w - 8) / 4, Y + 4, (w - 8) / 4 - 2, h * .34, .8, '#22333f'); ctx.fillStyle = '#eaf4fa'; ctx.font = '800 5.2px Anybody, Onest, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; if (px > 1.4) ctx.fillText('NEURODRIVE', 0, h * .22); }
        else for (let k = 0; k < 3; k++) box(X + 2.5 + k * (w - 5) / 3, Y + 3, (w - 5) / 3 - 1.6, h - 6, .7, k % 2 ? '#3f4a54' : '#47535e');
    }
    ctx.restore();
}

/* ─── Voitures ─── vues du dessus, en mètres, l'avant vers +x. Une silhouette par modèle, décrite par sa moitié gauche.
   half : carrosserie ; nose : panneau de la seconde couleur ; glass, shine : vitrage ; wing : [x, longueur, demi-largeur] ; arches : pneus visibles ; lamps : phares ; tail : feux ; plate : pastille du numéro. */
const MODELS = {
    'nd-01': (l, w) => ({
        half: [[l, 0], [l, .3], [l - .1, .56], [l - .24, .78], [l - .44, w - .04], [l - .8, w], [l - 1.25, w], [l - 1.6, w - .06], [l - 1.95, w - .15], [l - 2.3, w - .18], [-.4, w - .15], [-.75, w - .03], [-1.1, w], [-l + .6, w], [-l + .3, w - .03], [-l + .14, w - .12], [-l + .1, .4], [-l + .1, 0]],
        nose: [[l - .05, 0], [l - .08, .2], [l - .3, .3], [l - .9, .34], [l - 1.35, .46], [l - 1.5, .4], [l - 1.52, 0]], glass: [[.78, 0], [.74, .24], [.5, .46], [.1, .54], [-.35, .5], [-.72, .34], [-.82, .16], [-.84, 0]], shine: [[.68, 0], [.62, .2], [.42, .37], [.2, .42], [.16, .3], [.3, .16], [.32, 0]],
        wing: [-l - .06, .36, w - .04], arches: [[l - .95, w - .22], [-l + .82, w - .24]], lamps: [[l - .5, .66]], tail: [-l + .24, .7], plate: -1.32, spine: true,
    }),
    /* Petite voiture ouverte : museau court, arceau, pas d'aileron. */
    sprint: (l, w) => ({
        half: [[l, 0], [l - .02, .34], [l - .14, .6], [l - .36, w - .07], [l - .72, w], [l - 1.1, w - .01], [l - 1.45, w - .1], [-.1, w - .13], [-.6, w - .06], [-l + .95, w], [-l + .5, w - .02], [-l + .18, w - .16], [-l + .03, .42], [-l, 0]],
        nose: [[l - .03, 0], [l - .06, .26], [l - .25, .36], [l - .8, .3], [l - 1.2, .28], [l - 1.28, 0]], glass: [[.62, 0], [.58, .34], [.36, .56], [.02, .6], [-.4, .56], [-.72, .42], [-.8, 0]], shine: [[.56, 0], [.52, .3], [.34, .47], [.26, .42], [.34, .2], [.38, 0]],
        wing: null, arches: [[l - .78, w - .13], [-l + .74, w - .14]], lamps: [[l - .3, .56]], tail: [-l + .1, .52], plate: -1.22, hoop: [-.62, .44],
    }),
    /* Pistarde : grande lame avant, taille étroite, aileron large et haut. */
    grip: (l, w) => ({
        half: [[l - .1, 0], [l - .1, .5], [l - .22, .74], [l - .42, w - .04], [l - .8, w], [l - 1.2, w - .02], [l - 1.5, w - .2], [.1, w - .26], [-.35, w - .2], [-.72, w - .02], [-1.1, w], [-l + .62, w], [-l + .34, w - .08], [-l + .24, .5], [-l + .24, 0]],
        nose: [[l - .16, 0], [l - .2, .4], [l - .5, .44], [l - 1.1, .22], [l - 1.2, 0]], glass: [[.66, 0], [.62, .28], [.4, .48], [0, .52], [-.42, .44], [-.7, .26], [-.76, 0]], shine: [[.58, 0], [.54, .24], [.36, .39], [.18, .42], [.2, .26], [.3, .12], [.32, 0]],
        wing: [-l - .1, .46, w + .02], lip: [l - .16, .2, w - .02], arches: [[l - .84, w - .17], [-l + .8, w - .18]], lamps: [[l - .4, .7]], tail: [-l + .36, .6], plate: -1.14, vents: [[l - 1.18, .52, .3]],
    }),
    /* Longue GT : capot long, toit fermé, quatre phares additionnels. */
    endurance: (l, w) => ({
        half: [[l, 0], [l - .02, .5], [l - .12, .8], [l - .34, w - .04], [l - .7, w], [l - 1.4, w], [l - 1.8, w - .05], [0, w - .08], [-.7, w - .05], [-1.2, w], [-l + .5, w], [-l + .2, w - .06], [-l + .08, w - .2], [-l + .06, 0]],
        nose: [[l - .04, 0], [l - .06, .24], [l - .3, .26], [l - 1.55, .2], [l - 1.62, 0]], glass: [[.72, 0], [.7, .4], [.48, .66], [.1, .7], [-.75, .66], [-1.15, .5], [-1.24, 0]], shine: [[.64, 0], [.62, .36], [.44, .58], [.3, .56], [.4, .3], [.44, 0]], roof: [[.22, 0], [.2, .5], [-.7, .5], [-.78, 0]],
        wing: [-l - .02, .32, w - .08], arches: [[l - .98, w - .14], [-l + .92, w - .15]], lamps: [[l - .26, .74], [l - .1, .4], [l - .08, .16]], tail: [-l + .16, .72], plate: -.26, spine: false,
    }),
    /* Hanches larges, prises d'air, double échappement. */
    turbo: (l, w) => ({
        half: [[l, 0], [l - .04, .2], [l - .2, .5], [l - .46, .78], [l - .8, w - .08], [l - 1.25, w - .05], [l - 1.6, w - .16], [.1, w - .24], [-.4, w - .16], [-.8, w], [-1.3, w + .02], [-l + .55, w], [-l + .22, w - .1], [-l + .08, .55], [-l + .12, 0]],
        nose: [[l - .06, 0], [l - .14, .16], [l - .6, .3], [l - 1.3, .5], [l - 1.42, .42], [l - 1.2, .2], [l - 1.1, 0]], glass: [[.82, 0], [.76, .24], [.46, .48], [0, .56], [-.36, .48], [-.6, .32], [-.66, 0]], shine: [[.72, 0], [.66, .2], [.42, .38], [.2, .43], [.18, .28], [.32, .14], [.34, 0]],
        wing: [-l - .02, .24, w - .16], arches: [[l - 1.02, w - .2], [-l + .86, w - .18]], lamps: [[l - .42, .6]], tail: [-l + .2, .62], plate: -1.02, vents: [[-.62, w - .3, .42], [-1.62, .3, .5], [-1.62, .12, .5]], pipes: [-l + .04, .24],
    }),
    /* Prototype fermé : bulle étroite, ailes couvrant les roues, dérive centrale, aileron pleine largeur. */
    prototype: (l, w) => ({
        half: [[l - .06, 0], [l - .04, .3], [l, .55], [l - .04, .84], [l - .22, w - .03], [l - .6, w], [l - 1.5, w], [l - 1.9, w - .08], [.1, w - .12], [-.7, w - .04], [-1.1, w], [-l + .4, w], [-l + .2, w - .05], [-l + .2, .3], [-l + .2, 0]],
        nose: [[l - .1, 0], [l - .1, .22], [l - .5, .3], [l - 1.2, .3], [l - 1.55, .38], [l - 1.62, 0]], glass: [[.74, 0], [.68, .22], [.4, .38], [0, .4], [-.4, .3], [-.7, .16], [-.76, 0]], shine: [[.64, 0], [.58, .17], [.36, .29], [.16, .32], [.16, .2], [.28, .1], [.3, 0]],
        wing: [-l - .1, .42, w], arches: [], lamps: [[l - .26, .74], [l - .5, .82]], tail: [-l + .3, .84], plate: -1.3, spine: true, vents: [[l - 1.02, .66, .5], [-1.4, .62, .6]], channel: true,
    }),
};
const body = new Map();
function shapes(id) {
    if (body.has(id)) return body.get(id);
    const v = VEHICLES[id] || VEHICLES['nd-01'], l = v.length / 2, w = v.width / 2, m = MODELS[v.id](l, w), P = (f) => { const p = new Path2D(); f(p); return p; }, mirror = (h) => h.concat(h.slice(1, -1).reverse().map(([x, y]) => [x, -y])), full = (h) => h && P((p) => curve(p, mirror(h), true)), both = (f) => P((p) => { f(p, 1); f(p, -1); });
    const s = {
        l, w, hull: full(m.half), nose: full(m.nose), glass: full(m.glass), shine: full(m.shine), roof: full(m.roof), spine: m.spine && P((p) => { p.roundRect(-l + .3, -.075, l - 1.05, .15, .07); }),
        wing: m.wing && P((p) => { p.roundRect(m.wing[0], -m.wing[2], m.wing[1], m.wing[2] * 2, .1); }), fins: m.wing && both((p, k) => { p.roundRect(m.wing[0] - .06, k > 0 ? m.wing[2] - .06 : -m.wing[2] - .04, m.wing[1] + .14, .1, .04); }),
        lip: m.lip && P((p) => { p.roundRect(m.lip[0], -m.lip[2], m.lip[1], m.lip[2] * 2, .08); }), vents: m.vents && both((p, k) => { for (const [x, y, n] of m.vents) p.roundRect(x - n / 2, k * y - .06, n, .12, .05); }),
        hoop: m.hoop, pipes: m.pipes, channel: m.channel && both((p, k) => { p.roundRect(l - 1.7, k * .5 - .045, 1.5, .09, .04); }), arches: m.arches.flatMap(([x, y], k) => [[x, y, k], [x, -y, k]]), lamps: m.lamps, tail: m.tail, plate: m.plate,
    };
    body.set(id, s); return s;
}
/** o : { vehicle, main, second, number, steer, brake, detail, lights } */
export function drawCar(ctx, o) {
    const s = shapes(o.vehicle);
    if (o.lights) { ctx.save(); ctx.translate(s.l + 6.2, 0); ctx.scale(1, .42); const g = ctx.createRadialGradient(-4.5, 0, 0, 0, 0, 7.4); g.addColorStop(0, 'rgba(214,240,255,.3)'); g.addColorStop(.55, 'rgba(214,240,255,.09)'); g.addColorStop(1, 'rgba(214,240,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 7.4, 0, TAU); ctx.fill(); ctx.restore(); }
    ctx.fillStyle = '#0c0f12';
    for (const [x, y, k] of s.arches) { ctx.save(); ctx.translate(x, y); if (!k) ctx.rotate(o.steer || 0); ctx.beginPath(); ctx.roundRect(-.37, -.19, .74, .38, .1); ctx.fill(); ctx.restore(); }
    if (s.lip) { ctx.fillStyle = '#12171b'; ctx.fill(s.lip); }
    ctx.fillStyle = o.main; ctx.fill(s.hull);
    if (o.detail) {
        ctx.save(); ctx.clip(s.hull); const g = ctx.createLinearGradient(0, -s.w, 0, s.w); g.addColorStop(0, 'rgba(255,255,255,.34)'); g.addColorStop(.42, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.4)'); ctx.fillStyle = g; ctx.fillRect(-s.l, -s.w, s.l * 2, s.w * 2);
        ctx.fillStyle = 'rgba(8,11,14,.8)'; if (o.vehicle === 'nd-01' || !MODELS[o.vehicle]) for (const y of [1, -1]) { ctx.beginPath(); ctx.ellipse(-.3, y * .66, .42, .07, y * -.08, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.ellipse(s.l - .95, y * .78, .3, .035, 0, 0, TAU); ctx.fill(); }
        if (s.vents) ctx.fill(s.vents); if (s.channel) ctx.fill(s.channel); ctx.restore();
    }
    ctx.fillStyle = o.second; ctx.fill(s.nose); if (s.spine) ctx.fill(s.spine);
    ctx.fillStyle = '#0d151b'; ctx.fill(s.glass);
    if (s.roof) { ctx.fillStyle = o.main; ctx.fill(s.roof); }
    if (o.detail) { ctx.fillStyle = 'rgba(150,214,240,.5)'; ctx.fill(s.shine); }
    if (s.hoop) { const [x, y] = s.hoop; ctx.strokeStyle = o.second; ctx.lineWidth = .1; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, -y); ctx.lineTo(x, y); ctx.stroke(); if (o.detail) { ctx.fillStyle = '#eef4f8'; ctx.beginPath(); ctx.arc(-.22, .24, .17, 0, TAU); ctx.fill(); } }
    if (s.pipes) { ctx.fillStyle = '#9aa7b1'; for (const k of [1, -1]) { ctx.beginPath(); ctx.arc(s.pipes[0], k * s.pipes[1], .09, 0, TAU); ctx.fill(); } }
    if (s.wing) { ctx.fillStyle = '#12171b'; ctx.fill(s.wing); ctx.fillStyle = o.second; ctx.fill(s.fins); }
    if (o.detail) {
        ctx.fillStyle = '#effaff'; for (const [x, q] of s.lamps) for (const y of [q, -q]) { ctx.beginPath(); ctx.ellipse(x, y, q < .5 ? .07 : .16, q < .5 ? .07 : .09, y > 0 ? -.5 : .5, 0, TAU); ctx.fill(); }
        ctx.save(); ctx.translate(s.plate, 0); ctx.fillStyle = '#f4f7f9'; ctx.beginPath(); ctx.arc(0, 0, .4, 0, TAU); ctx.fill(); ctx.rotate(Math.PI / 2); ctx.fillStyle = '#10161a'; ctx.font = '700 .54px Anybody, Onest, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(o.number ?? '', 0, .035); ctx.restore();
    }
    ctx.fillStyle = o.brake > .1 ? '#ff4a3d' : '#7e211c'; for (const y of [s.tail[1], -s.tail[1]]) { ctx.beginPath(); ctx.roundRect(s.tail[0], y - .16, .1, .32, .04); ctx.fill(); }
}
export function carShadow(ctx, id, a) { const s = shapes(id), c = Math.cos(-a), n = Math.sin(-a), dx = .32, dy = .42; ctx.save(); ctx.translate(dx * c - dy * n, dx * n + dy * c); ctx.fillStyle = 'rgba(0,0,0,.38)'; ctx.fill(s.hull); ctx.restore(); }
