export const TAU = Math.PI * 2;
export const M = { PLAIN: 1, TINT: .85, WIN: .7, WINP: .55, GLASS: .4, EMIS: .25 };
export function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const col = (c) => (Array.isArray(c) ? c : [(c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255]);

/* ---------- Géométrie procédurale ---------- */
export class Geo {
    constructor() { this.p = []; this.n = []; this.c = []; this.T = null; }
    at(x, y, z, ry, rx, rz, f) {
        const cy = Math.cos(ry || 0), sy = Math.sin(ry || 0), cx = Math.cos(rx || 0), sx = Math.sin(rx || 0), cz = Math.cos(rz || 0), sz = Math.sin(rz || 0);
        const Rz = [cz, -sz, 0, sz, cz, 0, 0, 0, 1], Rx = [1, 0, 0, 0, cx, -sx, 0, sx, cx], Ry = [cy, 0, sy, 0, 1, 0, -sy, 0, cy];
        const mul = (a, b) => { const o = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]; return o; };
        let R = mul(mul(Ry, Rx), Rz), t = [x, y, z];
        const old = this.T;
        if (old) { t = this.xf(t, old); R = mul(old.R, R); }
        this.T = { R, t };
        f();
        this.T = old;
    }
    xf(p, T, dir) { const R = T.R, o = [R[0] * p[0] + R[1] * p[1] + R[2] * p[2], R[3] * p[0] + R[4] * p[1] + R[5] * p[2], R[6] * p[0] + R[7] * p[1] + R[8] * p[2]]; if (!dir) { o[0] += T.t[0]; o[1] += T.t[1]; o[2] += T.t[2]; } return o; }
    v(p, n, c, m) {
        if (this.T) { p = this.xf(p, this.T); n = this.xf(n, this.T, 1); }
        this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.c.push(c[0], c[1], c[2], m);
    }
    tri(a, b, c, k, m) {
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1;
        const n = [nx / l, ny / l, nz / l], q = col(k);
        this.v(a, n, q, m); this.v(b, n, q, m); this.v(c, n, q, m);
    }
    quad(a, b, c, d, k, m) { this.tri(a, b, c, k, m); this.tri(a, c, d, k, m); }
    cube(x, y, z, w, h, d, k, m = 1, top = k) {
        const a = w / 2, b = h / 2, e = d / 2, P = (i, j, l) => [x + i * a, y + j * b, z + l * e];
        this.quad(P(-1, 1, -1), P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), top, m);
        this.quad(P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1), k, m);
        this.quad(P(1, -1, -1), P(-1, -1, -1), P(-1, 1, -1), P(1, 1, -1), k, m);
        this.quad(P(1, -1, 1), P(1, -1, -1), P(1, 1, -1), P(1, 1, 1), k, m);
        this.quad(P(-1, -1, -1), P(-1, -1, 1), P(-1, 1, 1), P(-1, 1, -1), k, m);
    }
    box(x, y, z, w, h, d, k, m, top) { this.cube(x, y + h / 2, z, w, h, d, k, m, top); }
    cyl(x, y, z, r, h, seg, k, m = 1, rt = r, caps = 3, topK = k) {
        const q = col(k), sl = (r - rt) / h;
        for (let i = 0; i < seg; i++) {
            const a0 = i / seg * TAU, a1 = (i + 1) / seg * TAU, c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
            const n0 = [c0, sl, s0], n1 = [c1, sl, s1];
            const A = [x + c0 * r, y, z + s0 * r], B = [x + c1 * r, y, z + s1 * r], C = [x + c1 * rt, y + h, z + s1 * rt], D = [x + c0 * rt, y + h, z + s0 * rt];
            this.v(A, n0, q, m); this.v(C, n1, q, m); this.v(B, n1, q, m);
            if (rt > 0) { this.v(A, n0, q, m); this.v(D, n0, q, m); this.v(C, n1, q, m); }
            if (caps & 2 && rt > 0) this.tri([x, y + h, z], C, D, topK, m);
            if (caps & 1) this.tri([x, y, z], A, B, k, m);
        }
    }
    cylX(x, y, z, r, l, seg, k, m) { this.at(x, y, z, 0, 0, -Math.PI / 2, () => this.cyl(0, -l / 2, 0, r, l, seg, k, m)); }
    cylZ(x, y, z, r, l, seg, k, m) { this.at(x, y, z, 0, Math.PI / 2, 0, () => this.cyl(0, -l / 2, 0, r, l, seg, k, m)); }
    sph(x, y, z, r, k, m = 1, seg = 8, ring = 5, sy = 1) {
        const q = col(k), P = (i, j) => { const t = j / ring * Math.PI, a = i / seg * TAU, n = [Math.sin(t) * Math.cos(a), Math.cos(t), Math.sin(t) * Math.sin(a)]; return [[x + n[0] * r, y + n[1] * r * sy, z + n[2] * r], n]; };
        for (let j = 0; j < ring; j++) for (let i = 0; i < seg; i++) {
            const [a, na] = P(i, j), [b, nb] = P(i + 1, j), [c, nc] = P(i + 1, j + 1), [d, nd] = P(i, j + 1);
            if (j > 0) { this.v(a, na, q, m); this.v(b, nb, q, m); this.v(c, nc, q, m); }
            if (j < ring - 1) { this.v(a, na, q, m); this.v(c, nc, q, m); this.v(d, nd, q, m); }
        }
    }
    roof(x, y, z, w, h, d, k, m = 1, gable = k) {
        const a = w / 2, e = d / 2, P = (i, j, l) => [x + i * a, y + j * h, z + l * e];
        this.quad(P(-1, 0, 1), P(1, 0, 1), P(1, 1, 0), P(-1, 1, 0), k, m);
        this.quad(P(1, 0, -1), P(-1, 0, -1), P(-1, 1, 0), P(1, 1, 0), k, m);
        this.tri(P(1, 0, 1), P(1, 0, -1), P(1, 1, 0), gable, m);
        this.tri(P(-1, 0, -1), P(-1, 0, 1), P(-1, 1, 0), gable, m);
    }
    hip(x, y, z, w, h, d, k, m = 1) {
        const a = w / 2, e = d / 2, r = Math.max(0, a - e), T = [[x - r, y + h, z], [x + r, y + h, z]], B = (i, l) => [x + i * a, y, z + l * e];
        this.quad(B(-1, 1), B(1, 1), T[1], T[0], k, m); this.quad(B(1, -1), B(-1, -1), T[0], T[1], k, m);
        this.tri(B(1, 1), B(1, -1), T[1], k, m); this.tri(B(-1, -1), B(-1, 1), T[0], k, m);
    }
    torus(x, y, z, R, r, seg, sr, k, m = 1) {
        const q = col(k);
        const P = (i, j) => { const a = i / seg * TAU, b = j / sr * TAU, c = Math.cos(b); return [[x + (R + r * c) * Math.cos(a), y + (R + r * c) * Math.sin(a), z + r * Math.sin(b)], [c * Math.cos(a), c * Math.sin(a), Math.sin(b)]]; };
        for (let i = 0; i < seg; i++) for (let j = 0; j < sr; j++) {
            const [a, na] = P(i, j), [b, nb] = P(i + 1, j), [c, nc] = P(i + 1, j + 1), [d, nd] = P(i, j + 1);
            this.v(a, na, q, m); this.v(b, nb, q, m); this.v(c, nc, q, m); this.v(a, na, q, m); this.v(c, nc, q, m); this.v(d, nd, q, m);
        }
    }
    stripes(x, y, z, r, h, seg, k1, k2, m = 1) {
        for (let i = 0; i < seg; i++) {
            const a0 = i / seg * TAU, a1 = (i + 1) / seg * TAU;
            this.tri([x + Math.cos(a0) * r, y, z + Math.sin(a0) * r], [x, y + h, z], [x + Math.cos(a1) * r, y, z + Math.sin(a1) * r], i & 1 ? k2 : k1, m);
        }
    }
    out() { return { p: new Float32Array(this.p), n: new Float32Array(this.n), c: new Float32Array(this.c) }; }
}

/* ---------- Niveaux ---------- */
export const MAXL = 15;
export const radiusOf = (L) => .8 * Math.pow(1.3, Math.min(MAXL, L) - 1);
export const capOf = (L) => radiusOf(L) * .86;
export function reqLevel(r) { for (let L = 1; L <= MAXL; L++) if (capOf(L) >= r) return L; return MAXL + 1; }
export const footR = (T, s) => (T.r ? T.r : Math.hypot(T.hx, T.hz)) * s;
export const objLevel = (T, s, sy) => Math.max(T.lv || 1, reqLevel(Math.max(footR(T, s), T.h * sy * .32)));

/* ---------- Catalogue ---------- */
export const TYPES = [], TI = {};
const W = 0xf3f3ef, K = 0x24262c, GR = 0x8b9099, DG = 0x4b4f58, LG = 0xc8ccd3, WOOD = 0xb07a46, DW = 0x7a4e2d, GL = 0x8cc4ee, TIRE = 0x1f2125, CH = 0xd9dee4, FOL = [0x4caf50, 0x3f9b46, 0x5dbb4a, 0x6bbf3f, 0x2f8f4a], TINT = 0xffffff;
const VEH = [0xe63946, 0x2f7bd9, 0xf4f4f4, 0x2b2d33, 0xffc23d, 0x3fae5a, 0x8a96a3, 0xff7a2e, 0x7d4cdb, 0x1fb5b5];
const BLD = [0xe8dcc8, 0xd9c5a8, 0xbfc7d2, 0xe9e2d6, 0xc9b8a6, 0xa9b8c9, 0xf0e6d2, 0xd7cfc4];
function T(id, o, build) { o.id = id; o.build = build; o.i = TYPES.length; o.var = o.var ?? .08; o.sh = o.sh ?? (o.r ? 1 : 0); if (o.r) o.hx = o.hz = o.r; TYPES.push(o); TI[id] = o; }

function wheels(g, xs, w, r = .32, t = .26) { for (const x of xs) for (const s of [-1, 1]) { g.cylZ(x, r, s * (w / 2 - t / 2 + .02), r, t, 8, TIRE); g.cylZ(x, r, s * (w / 2 + .01), r * .55, .04, 6, CH); } }
function lights(g, l, w, y, h = .14) { for (const s of [-1, 1]) { g.box(l / 2, y, s * w * .32, .06, h, .3, 0xfff6c8, M.EMIS); g.box(-l / 2, y, s * w * .34, .06, h, .28, 0xff3030, M.EMIS); } }
function car(g, l, w, h, o = {}) {
    const hb = h * .42, cs = o.cab || [-.32, .22];
    g.box(0, .22, 0, l, hb, w, TINT, M.TINT);
    g.box(l * (cs[0] + cs[1]) / 2, .22 + hb, 0, l * (cs[1] - cs[0]) + .04, h - hb - .3, w * .84, GL, M.GLASS);
    g.box(l * (cs[0] + cs[1]) / 2, h - .08, 0, l * (cs[1] - cs[0]) * .92, .08, w * .8, TINT, M.TINT);
    g.box(-l * .02, .22, 0, l * .9, .06, w + .04, K);
    wheels(g, [l * .32, -l * .32], w, o.wr || .32); lights(g, l, w, .38);
}
function windows(g, x, y, z, w, h, d, k, m = M.WIN) { g.box(x, y, z, w, h, d, k, m); }
function roofStuff(g, w, d, y, k = GR) { g.box(w * .2, y, -d * .15, w * .22, .9, d * .18, k); g.box(-w * .22, y, d * .2, w * .16, .7, d * .2, LG); g.cyl(-w * .1, y, -d * .25, Math.min(w, d) * .07, 1.1, 8, CH); }
function parapet(g, w, d, y, k) { const t = .35; g.box(0, y, d / 2 - t / 2, w, .5, t, k); g.box(0, y, -d / 2 + t / 2, w, .5, t, k); g.box(w / 2 - t / 2, y, 0, t, .5, d, k); g.box(-w / 2 + t / 2, y, 0, t, .5, d, k); }
function tree(g, tr, cr, h, k = TINT, m = M.TINT) { g.cyl(0, 0, 0, tr, h * .45, 6, DW, 1, tr * .7); g.sph(0, h * .55, 0, cr, k, m, 8, 5, .85); g.sph(cr * .35, h * .72, cr * .2, cr * .7, k, m, 7, 4); g.sph(-cr * .3, h * .7, -cr * .25, cr * .65, k, m, 7, 4); }
function umbrellaTop(g, y, r, k) { for (let i = 0; i < 8; i++) { const a0 = i / 8 * TAU, a1 = (i + 1) / 8 * TAU; g.tri([Math.cos(a0) * r, y, Math.sin(a0) * r], [0, y + r * .38, 0], [Math.cos(a1) * r, y, Math.sin(a1) * r], i & 1 ? W : k, i & 1 ? 1 : M.TINT); g.tri([Math.cos(a1) * r, y - .01, Math.sin(a1) * r], [0, y + r * .3, 0], [Math.cos(a0) * r, y - .01, Math.sin(a0) * r], i & 1 ? W : k, i & 1 ? 1 : M.TINT); } }

// Petits objets
T('can', { r: .15, h: .32, cat: 'litter', tint: [0xe63946, 0x1d70d6, 0x2bb24c, 0xf4c430, 0xb8c2cc] }, (g) => { g.cyl(0, 0, 0, .15, .29, 8, TINT, M.TINT); g.cyl(0, .29, 0, .13, .03, 8, CH); });
T('bottle', { r: .12, h: .44, cat: 'litter', tint: [0x3fae5a, 0x8b5a2b, 0x7ec8e3] }, (g) => { g.cyl(0, 0, 0, .12, .28, 8, TINT, M.TINT); g.cyl(0, .28, 0, .12, .1, 8, TINT, M.TINT, .05); g.cyl(0, .38, 0, .05, .06, 6, K); });
T('cup', { r: .14, h: .3, cat: 'litter', tint: [0xe63946, 0x2f7bd9, 0xffffff] }, (g) => { g.cyl(0, 0, 0, .11, .24, 8, TINT, M.TINT, .14); g.cyl(0, .24, 0, .15, .03, 8, W); g.cyl(.04, .27, 0, .015, .1, 4, 0xff4d6d); });
T('bag', { r: .34, h: .55, cat: 'litter', tint: [0x22252b, 0x2d5a3a, 0x3a3f4a] }, (g) => { g.sph(0, .25, 0, .33, TINT, M.TINT, 7, 5, .78); g.cyl(0, .48, 0, .07, .1, 6, TINT, M.TINT, .02); });
T('cone', { r: .3, h: .74, cat: 'litter' }, (g) => { g.box(0, 0, 0, .58, .05, .58, K); g.cyl(0, .05, 0, .24, .66, 10, 0xff7a1a, 1, .03); g.cyl(0, .3, 0, .155, .13, 10, W, 1, .12, 0); });
T('hydrant', { r: .28, h: .8, cat: 'street' }, (g) => { g.cyl(0, 0, 0, .2, .08, 8, 0xc81d25); g.cyl(0, .08, 0, .15, .52, 8, 0xe63946); g.sph(0, .62, 0, .16, 0xe63946, 1, 8, 4); g.cylX(0, .42, 0, .07, .48, 6, 0xffd23f); g.cyl(0, .76, 0, .04, .06, 6, 0xffd23f); });
T('ball', { r: .27, h: .54, cat: 'litter', tint: [0xff4d6d, 0xffd23f, 0x2f7bd9, 0x3fae5a, 0xffffff] }, (g) => { g.sph(0, .27, 0, .27, TINT, M.TINT, 8, 6); g.torus(0, .27, 0, .27, .02, 12, 3, W); });
T('crate', { lv: 2, hx: .36, hz: .36, h: .64, cat: 'street' }, (g) => { g.box(0, 0, 0, .7, .62, .7, WOOD); for (const s of [-1, 1]) { g.box(0, .04, s * .355, .74, .1, .02, DW); g.box(0, .5, s * .355, .74, .1, .02, DW); g.box(s * .355, .04, 0, .02, .1, .74, DW); g.box(s * .355, .5, 0, .02, .1, .74, DW); } });
T('pot', { r: .34, h: .82, cat: 'street', tint: [0xff4d6d, 0xffd23f, 0xb36bff, 0xff8fb1] }, (g) => { g.cyl(0, 0, 0, .24, .42, 8, 0xc8643b, 1, .33); g.sph(0, .5, 0, .3, 0x3f9b46, 1, 7, 4, .8); for (let i = 0; i < 5; i++) g.sph(Math.cos(i * 1.3) * .2, .66, Math.sin(i * 1.3) * .2, .08, TINT, M.TINT, 5, 3); });
T('pigeon', { hx: .24, hz: .12, h: .32, cat: 'animal' }, (g) => { g.sph(0, .17, 0, .16, 0x9aa3ae, 1, 7, 4, .75); g.sph(.15, .27, 0, .08, 0x6d7887, 1, 6, 4); g.cylX(.24, .27, 0, .025, .06, 4, 0xffb020); g.box(-.18, .15, 0, .12, .04, .12, 0x6d7887); });
T('bollard', { r: .17, h: .9, cat: 'street' }, (g) => { g.cyl(0, 0, 0, .15, .82, 8, DG); g.cyl(0, .6, 0, .155, .12, 8, 0xffd23f); g.sph(0, .82, 0, .15, DG, 1, 8, 3); });
T('bin', { lv: 2, r: .48, h: 1.12, cat: 'street', tint: [0x2e8b57, 0x4a6fa5, 0x6b7280, 0x2f9e8f] }, (g) => { g.cyl(0, 0, 0, .4, .96, 10, TINT, M.TINT, .46); g.cyl(0, .96, 0, .5, .1, 10, DG); g.cyl(0, 1.06, 0, .2, .06, 8, DG); });
T('newsbox', { lv: 2, hx: .34, hz: .3, h: 1.08, cat: 'street', tint: [0x2f7bd9, 0xe63946, 0xffc23d] }, (g) => { g.box(0, 0, 0, .1, .4, .1, DG); g.box(0, .4, 0, .62, .66, .55, TINT, M.TINT); g.box(.315, .65, 0, .02, .3, .42, GL, M.GLASS); });
T('meter', { lv: 2, r: .16, h: 1.4, cat: 'street' }, (g) => { g.cyl(0, 0, 0, .05, 1.05, 6, GR); g.box(0, 1.05, 0, .24, .32, .18, 0x5b6573); g.box(.121, 1.18, 0, .01, .1, .12, 0xb6ffb0, M.EMIS); });
T('gnome', { r: .22, h: .62, cat: 'street' }, (g) => { g.cyl(0, 0, 0, .16, .28, 8, 0x2f7bd9, 1, .12); g.sph(0, .32, 0, .1, 0xffd1b0, 1, 6, 4); g.cyl(0, .22, .02, .1, .14, 6, W, 1, .02); g.cyl(0, .38, 0, .12, .24, 8, 0xe63946, 1, 0); });
T('bucket', { r: .26, h: .36, cat: 'beach', tint: [0xff4d6d, 0xffd23f, 0x2f9ee8, 0x3fae5a] }, (g) => { g.cyl(0, 0, 0, .18, .3, 8, TINT, M.TINT, .24); g.sph(.4, .08, 0, .2, 0xe8cf8f, 1, 6, 3, .6); });
T('cooler', { lv: 2, hx: .42, hz: .28, h: .48, cat: 'beach', tint: [0x2f7bd9, 0xe63946, 0x3fae5a] }, (g) => { g.box(0, 0, 0, .82, .36, .54, TINT, M.TINT); g.box(0, .36, 0, .84, .1, .56, W); g.box(0, .46, 0, .3, .04, .06, DG); });
T('barrel', { lv: 2, r: .42, h: 1.02, cat: 'indus', tint: [0x2f7bd9, 0xe63946, 0xffc23d, 0x3fae5a, 0x6b7280] }, (g) => { g.cyl(0, 0, 0, .4, 1.0, 10, TINT, M.TINT); for (const y of [.2, .5, .8]) g.cyl(0, y, 0, .41, .05, 10, DG, 1, .41, 0); });
T('chair', { lv: 2, hx: .3, hz: .3, h: .95, cat: 'street', tint: [0x2f7bd9, 0xffffff, 0x3fae5a, 0xe63946] }, (g) => { g.box(0, .45, 0, .52, .06, .52, TINT, M.TINT); g.box(-.24, .5, 0, .05, .45, .52, TINT, M.TINT); for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(a * .22, 0, b * .22, .04, .45, .04, DG); });
T('mailbox', { lv: 2, hx: .26, hz: .3, h: 1.32, cat: 'street', tint: [0x2f7bd9, 0xe63946, 0x2e8b57, 0x2b2d33] }, (g) => { g.box(0, 0, 0, .1, .95, .1, WOOD); g.box(0, .95, 0, .5, .3, .34, TINT, M.TINT); g.box(.2, 1.15, .18, .04, .2, .02, 0xff3b30); });
T('vending', { lv: 2, hx: .55, hz: .48, h: 2.1, cat: 'street', tint: [0xe63946, 0x2f7bd9, 0x3fae5a] }, (g) => { g.box(0, 0, 0, 1.0, 2.0, .9, TINT, M.TINT); g.box(.46, .6, 0, .1, 1.2, .7, 0xcfeeff, M.EMIS); g.box(0, 2.0, 0, 1.04, .08, .94, DG); });
T('grill', { lv: 2, r: .4, h: 1.0, cat: 'street' }, (g) => { for (let i = 0; i < 3; i++) g.cyl(Math.cos(i * 2.1) * .2, 0, Math.sin(i * 2.1) * .2, .03, .65, 4, DG); g.sph(0, .7, 0, .36, K, 1, 8, 4, .6); g.cyl(0, .92, 0, .04, .1, 4, GR); });
T('tires', { lv: 2, r: .46, h: 1.0, cat: 'indus' }, (g) => { for (let i = 0; i < 3; i++) g.cyl(i * .04 - .04, i * .33, 0, .45, .3, 10, TIRE, 1, .45, 1); g.cyl(0, .99, 0, .22, .01, 8, 0x111111); });
T('sign', { r: .4, h: 3.1, cat: 'street', tint: [0xe63946, 0x2f7bd9, 0xffc23d] }, (g) => { g.cyl(0, 0, 0, .05, 2.4, 6, LG); g.cylZ(0, 2.6, 0, .4, .06, 8, TINT, M.TINT); g.cylZ(0, 2.6, .035, .3, .02, 8, W); });
T('pallet', { lv: 2, hx: .62, hz: .52, h: .55, cat: 'indus' }, (g) => { for (const y of [0, .28]) { g.box(0, y, 0, 1.2, .08, 1.0, WOOD); for (const s of [-1, 0, 1]) g.box(s * .5, y + .08, 0, .12, .1, 1.0, DW); } g.box(0, .44, 0, .9, .1, .7, 0xd8c39a); });
T('cart', { lv: 2, hx: .42, hz: .72, h: 1.05, cat: 'street' }, (g) => { g.box(0, .45, 0, .78, .5, 1.1, CH, 1); g.box(0, .97, -.62, .7, .04, .06, 0xe63946); g.box(0, .2, 0, .7, .03, 1.0, GR); for (const a of [-1, 1]) for (const b of [-1, 1]) g.cyl(a * .3, 0, b * .45, .07, .1, 6, K); });
T('scooter', { lv: 2, hx: .85, hz: .22, h: 1.05, cat: 'veh', tint: [0x3fae5a, 0xe63946, 0x2b2d33] }, (g) => { g.box(0, .12, 0, 1.2, .08, .22, TINT, M.TINT); g.box(.55, .12, 0, .06, .92, .06, DG); g.box(.55, 1.02, 0, .06, .06, .5, K); for (const x of [-.55, .55]) g.cylZ(x, .12, 0, .12, .06, 8, TIRE); });
T('cafetable', { r: .95, h: 2.3, cat: 'street', tint: [0xe63946, 0x2f9e8f, 0xffc23d, 0x2f7bd9] }, (g) => { g.cyl(0, 0, 0, .06, 2.0, 6, GR); g.cyl(0, .72, 0, .5, .05, 10, W); for (let i = 0; i < 2; i++) g.box(Math.cos(i * 3.14) * .75, .42, 0, .34, .06, .34, DW); umbrellaTop(g, 1.9, .95, TINT); });
T('doghouse', { hx: .62, hz: .7, h: 1.12, cat: 'street', tint: [0xe63946, 0x2f7bd9, 0xb07a46] }, (g) => { g.box(0, 0, 0, 1.0, .65, 1.1, WOOD); g.roof(0, .65, 0, 1.18, .45, 1.24, TINT, M.TINT, WOOD); g.box(.505, .05, 0, .02, .4, .32, K); });
T('phonebooth', { lv: 2, hx: .55, hz: .55, h: 2.5, cat: 'street' }, (g) => { g.box(0, 0, 0, 1.0, 2.3, 1.0, 0xd62828); for (const s of [-1, 1]) { g.box(s * .505, .5, 0, .02, 1.5, .7, GL, M.GLASS); g.box(0, .5, s * .505, .7, 1.5, .02, GL, M.GLASS); } g.box(0, 2.3, 0, 1.06, .2, 1.06, 0xb51f1f); g.box(.53, 2.1, 0, .02, .14, .6, W, M.EMIS); });
T('deckchair', { hx: .38, hz: .95, h: .75, cat: 'beach', tint: [0x2f9ee8, 0xff4d6d, 0xffd23f, 0x3fae5a] }, (g) => { g.at(0, .3, .25, 0, 0, 0, () => g.box(0, 0, 0, .66, .06, 1.1, TINT, M.TINT)); g.at(0, .3, -.4, 0, -.9, 0, () => g.box(0, 0, -.35, .66, .06, .7, TINT, M.TINT)); for (const a of [-1, 1]) for (const b of [-.8, .8]) g.box(a * .3, 0, b, .04, .32, .04, W); });
T('towel', { hx: .46, hz: .96, h: .05, cat: 'beach', sh: -1, tint: [0xff4d6d, 0x2f9ee8, 0xffd23f, 0xb36bff, 0x3fae5a] }, (g) => { g.box(0, 0, 0, .9, .04, 1.9, TINT, M.TINT); for (const z of [-.6, 0, .6]) g.box(0, .04, z, .9, .01, .16, W); });
T('surfboard', { hx: .26, hz: 1.05, h: .12, cat: 'beach', tint: [0xffd23f, 0xff4d6d, 0x2f9ee8, 0xffffff] }, (g) => { g.sph(0, .06, 0, .26, TINT, M.TINT, 8, 4, .2); g.at(0, 0, 0, 0, 0, 0, () => { g.sph(0, .06, .5, .24, TINT, M.TINT, 8, 4, .2); g.sph(0, .06, -.5, .24, TINT, M.TINT, 8, 4, .2); }); g.box(0, .1, 0, .04, .02, 1.9, 0xff8c1a); });
T('bikerack', { hx: 1.0, hz: .3, h: .85, cat: 'street' }, (g) => { for (let i = -2; i <= 2; i++) g.at(i * .4, 0, 0, 0, 0, 0, () => { g.box(0, 0, -.25, .05, .8, .05, CH); g.box(0, 0, .25, .05, .8, .05, CH); g.box(0, .78, 0, .05, .05, .55, CH); }); });
T('umbrella', { r: 1.05, h: 2.5, cat: 'beach', sh: 1, tint: [0xff4d6d, 0x2f9ee8, 0xffd23f, 0x3fae5a, 0xff8c1a] }, (g) => { g.cyl(0, 0, 0, .05, 2.2, 6, W); umbrellaTop(g, 2.0, 1.05, TINT); });
T('bench', { hx: 1.05, hz: .34, h: .95, cat: 'street' }, (g) => { for (const z of [-.12, 0, .12]) g.box(0, .45, z, 2.0, .05, .1, WOOD); for (const y of [.6, .75]) g.box(0, y, -.27, 2.0, .1, .05, WOOD); for (const x of [-.8, .8]) { g.box(x, 0, 0, .07, .45, .5, K); g.box(x, .45, -.28, .07, .45, .05, K); } });
T('bike', { hx: .88, hz: .25, h: 1.05, cat: 'veh', tint: [0xe63946, 0x2f7bd9, 0x3fae5a, 0xffc23d, 0x2b2d33] }, (g) => { for (const x of [-.55, .55]) g.at(x, .36, 0, 0, 0, 0, () => g.torus(0, 0, 0, .33, .035, 12, 4, K)); g.at(0, .55, 0, 0, 0, .5, () => g.box(0, 0, 0, .9, .05, .05, TINT, M.TINT)); g.box(-.1, .4, 0, .05, .5, .05, TINT, M.TINT); g.box(-.1, .9, 0, .25, .05, .12, K); g.box(.5, .4, 0, .05, .55, .05, TINT, M.TINT); g.box(.5, .95, 0, .05, .05, .45, K); });
T('bush', { r: .95, h: 1.15, cat: 'plant', sh: 1, tint: FOL }, (g) => { g.sph(0, .5, 0, .7, TINT, M.TINT, 8, 5, .8); g.sph(.4, .45, .25, .5, TINT, M.TINT, 7, 4, .85); g.sph(-.35, .42, -.2, .52, TINT, M.TINT, 7, 4, .85); });
T('stroller', { lv: 2, hx: .6, hz: .34, h: 1.1, cat: 'street', tint: [0x2f7bd9, 0xff8fb1, 0x3fae5a] }, (g) => { g.box(0, .35, 0, .8, .4, .55, TINT, M.TINT); g.at(-.2, .75, 0, 0, 0, 0, () => g.sph(0, 0, 0, .35, TINT, M.TINT, 8, 3, .8)); g.box(.45, .4, 0, .04, .65, .5, K); for (const a of [-1, 1]) for (const b of [-1, 1]) g.cylZ(a * .3, .12, b * .3, .12, .05, 8, TIRE); });
T('moto', { hx: 1.05, hz: .36, h: 1.2, cat: 'veh', tint: [0xe63946, 0x2b2d33, 0x2f7bd9, 0xff7a2e] }, (g) => { for (const x of [-.7, .7]) g.cylZ(x, .32, 0, .32, .14, 10, TIRE); g.box(0, .45, 0, 1.1, .35, .32, TINT, M.TINT); g.box(-.25, .8, 0, .6, .12, .34, K); g.box(.6, .7, 0, .06, .45, .6, CH); g.box(.75, .7, 0, .06, .12, .14, 0xfff6c8, M.EMIS); });
T('hotdog', { hx: .95, hz: .55, h: 2.4, cat: 'street', tint: [0xe63946, 0xffc23d, 0x2f9e8f] }, (g) => { g.box(0, .3, 0, 1.7, .8, .9, W); g.box(0, 1.1, 0, 1.75, .1, .95, TINT, M.TINT); for (const s of [-1, 1]) g.cylZ(s * .55, .3, 0, .3, 1.0, 10, TIRE); g.cyl(.6, 1.2, 0, .04, .9, 4, GR); umbrellaTop(g, 2.05, .85, TINT); });
T('trafficlight', { r: .32, h: 4.3, cat: 'street' }, (g) => { g.cyl(0, 0, 0, .09, 3.2, 6, DG); g.box(0, 3.0, 0, .4, 1.2, .4, K); g.box(.21, 3.85, 0, .02, .26, .26, 0xff3030, M.EMIS); g.box(.21, 3.55, 0, .02, .26, .26, 0xffb020, M.PLAIN); g.box(.21, 3.25, 0, .02, .26, .26, 0x30ff70, M.EMIS); });
T('lamp', { r: .35, h: 4.8, cat: 'street', sh: 1 }, (g) => { g.cyl(0, 0, 0, .14, .4, 8, DG); g.cyl(0, .4, 0, .08, 4.1, 6, DG, 1, .06); g.box(.45, 4.4, 0, .9, .08, .1, DG); g.box(.85, 4.25, 0, .5, .12, .3, DG); g.box(.85, 4.18, 0, .42, .06, .24, 0xfff3c4, M.EMIS); });
T('tree', { r: 1.35, h: 4.6, cat: 'tree', sh: 1, tint: FOL }, (g) => tree(g, .18, 1.25, 4.6));
T('pine', { r: 1.3, h: 5.2, cat: 'tree', sh: 1, tint: [0x2f7a45, 0x3a8a4f, 0x2a6a3d] }, (g) => { g.cyl(0, 0, 0, .18, 1.2, 6, DW); g.cyl(0, 1.0, 0, 1.3, 1.8, 8, TINT, M.TINT, 0); g.cyl(0, 2.1, 0, 1.0, 1.6, 8, TINT, M.TINT, 0); g.cyl(0, 3.2, 0, .7, 1.9, 8, TINT, M.TINT, 0); });
T('kiosk', { hx: 1.05, hz: 1.05, h: 2.8, cat: 'shop', tint: [0x2e8b57, 0x2f7bd9, 0xe63946] }, (g) => { g.box(0, 0, 0, 1.9, 2.0, 1.9, TINT, M.TINT); g.box(.96, .9, 0, .04, .8, 1.4, GL, M.GLASS); g.hip(0, 2.0, 0, 2.1, .8, 2.1, DG); g.box(.98, 1.85, 0, .03, .15, 1.6, 0xffd23f, M.EMIS); });
T('statue', { r: .95, h: 4.4, cat: 'deco' }, (g) => { g.box(0, 0, 0, 1.8, .9, 1.8, LG); g.box(0, .9, 0, 1.3, .3, 1.3, GR); const B = 0x5f8f7d; g.cyl(0, 1.2, 0, .32, 1.6, 8, B, 1, .26); g.sph(0, 3.05, 0, .26, B); g.at(0, 2.5, 0, 0, 0, -.6, () => g.box(.4, 0, 0, .8, .14, .14, B)); g.box(.85, 2.9, 0, .1, .9, .1, B); });
T('fountain', { r: 1.5, h: 1.6, cat: 'deco' }, (g) => { g.cyl(0, 0, 0, 1.5, .5, 14, LG); g.cyl(0, .48, 0, 1.3, .04, 14, 0x5ec8f0, M.EMIS); g.cyl(0, .5, 0, .25, .8, 8, LG); g.cyl(0, 1.3, 0, .5, .12, 10, LG); g.cyl(0, 1.42, 0, .2, .2, 8, 0x8fe0ff, M.EMIS, .05); });
T('lifeguard', { hx: 1.05, hz: 1.05, h: 3.7, cat: 'beach' }, (g) => { for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(a * .7, 0, b * .7, .12, 2.0, .12, W); g.box(0, 2.0, 0, 1.7, 1.0, 1.7, 0xe63946); g.box(.86, 2.3, 0, .02, .5, 1.2, GL, M.GLASS); g.roof(0, 3.0, 0, 2.0, .7, 2.0, W); g.at(1.2, 0, 0, 0, 0, .5, () => g.box(0, 1.0, 0, .1, 2.2, .6, WOOD)); });
T('picnic', { hx: 1.05, hz: .85, h: .8, cat: 'street' }, (g) => { g.box(0, .7, 0, 1.9, .07, .75, WOOD); for (const s of [-1, 1]) { g.box(0, .42, s * .72, 1.9, .06, .3, WOOD); g.box(s * .7, 0, 0, .08, .7, 1.4, DW); } });
T('slide', { hx: .55, hz: 1.45, h: 2.3, cat: 'play' }, (g) => { for (const s of [-1, 1]) g.box(s * .35, 0, -1.1, .08, 2.2, .08, 0x2f7bd9); g.box(0, 1.9, -1.1, .8, .08, .6, 0xffd23f); g.at(0, 1.0, .1, 0, .75, 0, () => g.box(0, 0, 0, .7, .06, 2.6, 0xe63946)); });
T('swing', { hx: 1.5, hz: .7, h: 2.4, cat: 'play' }, (g) => { for (const x of [-1.4, 1.4]) for (const z of [-.6, .6]) g.at(x, 1.1, z * .5, 0, z > 0 ? -.45 : .45, 0, () => g.box(0, -1.15, 0, .1, 2.4, .1, 0x2f7bd9)); g.box(0, 2.3, 0, 2.9, .1, .1, 0x2f7bd9); for (const x of [-.6, .6]) { g.box(x, .5, 0, .02, 1.8, .02, GR); g.box(x, .45, 0, .45, .05, .25, 0xe63946); } });
T('trampoline', { r: 1.45, h: .9, cat: 'play' }, (g) => { for (let i = 0; i < 5; i++) g.cyl(Math.cos(i * 1.26) * 1.3, 0, Math.sin(i * 1.26) * 1.3, .04, .7, 4, GR); g.cyl(0, .7, 0, 1.45, .1, 16, 0x2f7bd9); g.cyl(0, .76, 0, 1.25, .05, 16, K); });
T('forklift', { hx: 1.25, hz: .62, h: 2.4, cat: 'veh' }, (g) => { g.box(-.2, .2, 0, 1.7, .9, 1.1, 0xffb020); g.box(-.4, 1.1, 0, 1.0, .06, 1.1, K); for (const s of [-1, 1]) g.box(-.4, 1.1, s * .5, .06, 1.2, .06, K); g.box(-.4, 2.3, 0, 1.0, .06, 1.1, K); g.box(.75, 0, 0, .1, 2.3, .9, DG); for (const s of [-1, 1]) g.box(1.05, .08, s * .3, .7, .06, .12, GR); wheels(g, [.4, -.75], 1.1, .28, .22); });
T('foodstand', { hx: 1.35, hz: .85, h: 2.8, cat: 'shop', tint: [0xe63946, 0x2f9e8f, 0xff8c1a, 0x7d4cdb] }, (g) => { g.box(0, 0, 0, 2.5, 1.1, 1.5, W); g.box(0, 1.1, 0, 2.6, .08, 1.6, WOOD); for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(a * 1.2, 1.1, b * .7, .08, 1.2, .08, DG); g.roof(0, 2.3, 0, 2.8, .5, 1.8, TINT, M.TINT, W); g.box(0, 1.9, .82, 1.8, .35, .04, 0xfff3c4, M.EMIS); });
// Véhicules
T('smallcar', { hx: 1.75, hz: .8, h: 1.45, cat: 'car', tint: VEH }, (g) => car(g, 3.5, 1.6, 1.45, { cab: [-.36, .2], wr: .28 }));
T('car', { hx: 2.2, hz: .93, h: 1.5, cat: 'car', tint: VEH }, (g) => car(g, 4.4, 1.86, 1.5));
T('taxi', { hx: 2.2, hz: .93, h: 1.75, cat: 'car', tint: [0xffc72c] }, (g) => { car(g, 4.4, 1.86, 1.5); g.box(-.2, 1.5, 0, .6, .2, .3, W, M.EMIS); g.box(-.2, 1.5, 0, .62, .06, .32, K); });
T('police', { hx: 2.2, hz: .93, h: 1.75, cat: 'car', tint: [0xf4f4f4] }, (g) => { car(g, 4.4, 1.86, 1.5); g.box(-.05, .45, 0, 2.0, .3, 1.88, 0x1d3f8f); g.box(-.2, 1.5, -.25, .3, .16, .4, 0xff2b2b, M.EMIS); g.box(-.2, 1.5, .25, .3, .16, .4, 0x2b6bff, M.EMIS); });
T('sports', { hx: 2.15, hz: .92, h: 1.25, cat: 'car', tint: [0xe63946, 0xffc23d, 0x2f7bd9, 0x2b2d33, 0xff7a2e] }, (g) => { g.box(0, .2, 0, 4.3, .45, 1.84, TINT, M.TINT); g.box(-.3, .65, 0, 1.7, .4, 1.5, GL, M.GLASS); g.box(-.35, 1.03, 0, 1.4, .06, 1.4, TINT, M.TINT); g.box(-2.05, .7, 0, .25, .06, 1.6, K); wheels(g, [1.35, -1.35], 1.84, .32); lights(g, 4.3, 1.84, .35); });
T('pickup', { hx: 2.55, hz: 1.02, h: 1.9, cat: 'car', tint: VEH }, (g) => { g.box(0, .3, 0, 5.1, .7, 2.0, TINT, M.TINT); g.box(.6, 1.0, 0, 1.7, .7, 1.8, GL, M.GLASS); g.box(.6, 1.7, 0, 1.6, .1, 1.76, TINT, M.TINT); g.box(-1.3, 1.0, 0, 2.3, .35, 2.0, TINT, M.TINT); g.box(-1.3, 1.0, 0, 2.1, .3, 1.8, K); wheels(g, [1.6, -1.6], 2.0, .4); lights(g, 5.1, 2.0, .6); });
T('van', { hx: 2.55, hz: 1.07, h: 2.4, cat: 'car', tint: [0xf4f4f4, 0x2f7bd9, 0xe63946, 0xffc23d, 0x8a96a3] }, (g) => { g.box(-.3, .3, 0, 4.4, 2.0, 2.1, TINT, M.TINT); g.box(2.15, .3, 0, .8, 1.0, 2.1, TINT, M.TINT); g.at(2.2, 1.3, 0, 0, 0, .55, () => g.box(0, 0, 0, .05, 1.1, 1.9, GL, M.GLASS)); g.box(-.3, 1.4, 0, 3.6, .5, 2.12, GL, M.GLASS); wheels(g, [1.6, -1.7], 2.1, .38); lights(g, 5.1, 2.1, .6); });
T('ambulance', { hx: 2.95, hz: 1.15, h: 2.9, cat: 'car' }, (g) => { g.box(-.5, .3, 0, 4.4, 2.4, 2.3, W); g.box(2.3, .3, 0, 1.3, 1.4, 2.2, W); g.box(2.25, 1.2, 0, 1.0, .5, 2.22, GL, M.GLASS); g.box(-.5, 1.0, 0, 4.42, .3, 2.32, 0xe63946); g.box(1.6, 2.7, 0, .4, .2, 1.6, 0xff2b2b, M.EMIS); wheels(g, [2.0, -1.9], 2.3, .42); lights(g, 5.9, 2.3, .6); });
T('foodtruck', { hx: 2.85, hz: 1.2, h: 3.1, cat: 'car', tint: [0xff8c1a, 0x2f9e8f, 0xff4d6d, 0x7d4cdb] }, (g) => { g.box(-.4, .35, 0, 4.4, 2.5, 2.3, TINT, M.TINT); g.box(2.2, .35, 0, 1.3, 1.5, 2.2, W); g.box(2.2, 1.3, 0, 1.0, .5, 2.22, GL, M.GLASS); g.box(-.4, 1.4, 1.16, 3.0, .9, .04, 0xfff3c4, M.EMIS); g.at(-.4, 2.4, 1.6, 0, .5, 0, () => g.box(0, 0, 0, 3.2, .06, 1.0, W)); g.box(-.4, 2.85, 0, 2.2, .5, .1, 0xffd23f, M.EMIS); wheels(g, [2.0, -1.8], 2.3, .45); });
T('truck', { hx: 3.85, hz: 1.25, h: 3.5, cat: 'veh', tint: [0xf4f4f4, 0x2f7bd9, 0xe63946, 0xffc23d, 0x3fae5a] }, (g) => { g.box(2.8, .4, 0, 1.9, 2.4, 2.4, TINT, M.TINT); g.box(3.3, 1.6, 0, .9, .8, 2.42, GL, M.GLASS); g.box(-1.0, .5, 0, 5.6, 3.0, 2.5, W); g.box(-1.0, 3.1, 0, 5.4, .06, 2.3, LG); wheels(g, [2.9, -.3, -2.8], 2.4, .5, .4); lights(g, 7.6, 2.4, .7); });
T('firetruck', { hx: 4.0, hz: 1.25, h: 3.2, cat: 'veh' }, (g) => { g.box(0, .4, 0, 8.0, 2.2, 2.5, 0xd62828); g.box(3.2, 1.6, 0, 1.4, .9, 2.52, GL, M.GLASS); g.box(-.8, 2.6, 0, 5.5, .2, .9, CH); for (let i = 0; i < 6; i++) g.box(-3 + i * .9, 2.8, 0, .08, .25, .9, CH); g.box(2.7, 2.6, 0, .4, .2, 1.6, 0xff2b2b, M.EMIS); g.box(-.5, 1.0, 0, 6, .2, 2.52, 0xffd23f); wheels(g, [3.0, -1.5, -2.9], 2.5, .5, .4); });
T('garbage', { hx: 3.7, hz: 1.25, h: 3.4, cat: 'veh' }, (g) => { g.box(2.7, .4, 0, 1.8, 2.3, 2.4, 0x3fae5a); g.box(3.2, 1.6, 0, .8, .8, 2.42, GL, M.GLASS); g.box(-1.0, .5, 0, 5.4, 2.9, 2.5, 0x2e8b57); g.cylX(-3.6, 1.8, 0, 1.1, .4, 10, 0x2e8b57); wheels(g, [2.8, -1.8, -2.8], 2.4, .5, .4); });
T('bus', { hx: 5.05, hz: 1.28, h: 3.3, cat: 'veh', tint: [0x2f7bd9, 0xe63946, 0xffc23d, 0x3fae5a, 0xff7a2e] }, (g) => { g.box(0, .35, 0, 10, 2.7, 2.55, TINT, M.TINT); g.box(0, 1.45, 0, 9.4, 1.05, 2.57, GL, M.GLASS); g.box(4.95, .8, 0, .12, 1.8, 2.3, GL, M.GLASS); g.box(-1, 3.05, 0, 3, .3, 1.6, LG); g.box(4.97, 2.65, 0, .06, .3, 1.6, 0xffb020, M.EMIS); wheels(g, [3.4, -3.2], 2.55, .5, .35); lights(g, 10, 2.55, .65); });
T('tram', { hx: 6.4, hz: 1.3, h: 3.6, cat: 'veh', tint: [0xe63946, 0x2f9e8f, 0xffc23d] }, (g) => { g.box(0, .4, 0, 12.8, 2.8, 2.6, TINT, M.TINT); g.box(0, 1.5, 0, 12.2, 1.1, 2.62, GL, M.GLASS); for (const x of [-4, 0, 4]) g.box(x, 3.2, 0, .8, .4, .5, DG); g.box(0, 3.55, 0, 3, .05, .05, DG); wheels(g, [5, 3.5, -3.5, -5], 2.5, .35, .3); });
T('boat', { hx: 1.85, hz: .72, h: 1.2, cat: 'boat', tint: [0xf4f4f4, 0xe63946, 0x2f7bd9] }, (g) => { g.box(-.2, 0, 0, 3.0, .7, 1.4, TINT, M.TINT); g.at(1.3, 0, 0, Math.PI / 4, 0, 0, () => g.box(0, 0, 0, 1.0, .7, 1.0, TINT, M.TINT)); g.box(-.3, .7, 0, 2.4, .08, 1.2, WOOD); g.box(0, .78, 0, .4, .3, 1.0, W); });
T('motorboat', { hx: 3.05, hz: 1.15, h: 2.3, cat: 'boat', tint: [0xf4f4f4, 0x2f7bd9, 0xe63946, 0xffc23d] }, (g) => { g.box(-.4, 0, 0, 4.8, 1.0, 2.2, TINT, M.TINT); g.at(2.0, 0, 0, Math.PI / 4, 0, 0, () => g.box(0, 0, 0, 1.55, 1.0, 1.55, TINT, M.TINT)); g.box(-.4, 1.0, 0, 4.4, .08, 2.0, WOOD); g.box(.3, 1.0, 0, 1.6, .9, 1.7, W); g.box(.9, 1.2, 0, .5, .6, 1.72, GL, M.GLASS); g.box(-2.85, .3, 0, .4, .8, .5, K); });
T('yacht', { hx: 5.2, hz: 1.65, h: 4.2, cat: 'boat' }, (g) => { g.box(-.6, 0, 0, 8.6, 1.6, 3.2, W); g.at(3.6, 0, 0, Math.PI / 4, 0, 0, () => g.box(0, 0, 0, 2.2, 1.6, 2.2, W)); g.box(-.6, .1, 0, 8.7, .25, 3.25, 0x1d3f8f); g.box(-.8, 1.6, 0, 5.5, 1.2, 2.6, W); g.box(-.6, 1.9, 0, 5.6, .6, 2.62, 0x2a3a52, M.GLASS); g.box(-1.2, 2.8, 0, 3.0, 1.0, 2.0, W); g.box(-1.0, 3.0, 0, 3.0, .5, 2.02, 0x2a3a52, M.GLASS); g.cyl(-1.4, 3.8, 0, .06, .5, 4, GR); });
T('container', { hx: 3.05, hz: 1.22, h: 2.6, cat: 'indus', tint: [0xd62828, 0x2f7bd9, 0x3fae5a, 0xffb020, 0x7d4cdb, 0x1fb5b5, 0xa0522d] }, (g) => { g.box(0, 0, 0, 6.1, 2.6, 2.44, TINT, M.TINT); for (let i = -5; i <= 5; i++) for (const s of [-1, 1]) g.box(i * .55, .1, s * 1.225, .08, 2.4, .02, DG); g.box(3.06, .1, 0, .02, 2.4, 2.3, DG); });
T('container2', { hx: 6.1, hz: 1.22, h: 2.6, cat: 'indus', tint: [0xd62828, 0x2f7bd9, 0x3fae5a, 0xffb020, 0x7d4cdb, 0x1fb5b5] }, (g) => { g.box(0, 0, 0, 12.2, 2.6, 2.44, TINT, M.TINT); for (let i = -10; i <= 10; i++) for (const s of [-1, 1]) g.box(i * .58, .1, s * 1.225, .08, 2.4, .02, DG); });
T('shed', { hx: 2.0, hz: 2.0, h: 3.3, cat: 'building', tint: [0xc0392b, 0x7a9a5a, 0xb07a46, 0x6a8caf] }, (g) => { g.box(0, 0, 0, 3.8, 2.4, 3.8, TINT, M.TINT); g.roof(0, 2.4, 0, 4.1, .9, 4.1, DG); g.box(1.91, 0, 0, .02, 2.0, 1.6, W); });
T('gaspump', { hx: 3.5, hz: 1.2, h: 2.2, cat: 'shop' }, (g) => { g.box(0, 0, 0, 6.8, .2, 2.2, LG); for (const x of [-2.2, 0, 2.2]) { g.box(x, .2, 0, .8, 1.7, .6, W); g.box(x, .9, .31, .6, .4, .02, 0x30ff70, M.EMIS); g.box(x, 1.9, 0, .84, .2, .64, 0xe63946); } });
T('carousel', { r: 3.4, h: 4.6, cat: 'ride' }, (g) => { g.cyl(0, 0, 0, 3.3, .5, 16, 0xffd23f); g.cyl(0, .5, 0, .6, 3.0, 10, 0xff4d6d); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, x = Math.cos(a) * 2.4, z = Math.sin(a) * 2.4; g.cyl(x, .5, z, .05, 3.0, 4, CH); g.at(x, 1.3, z, -a, 0, 0, () => { g.box(0, 0, 0, .3, .5, .9, i & 1 ? W : 0x8b5a2b); g.sph(0, .35, .45, .18, i & 1 ? W : 0x8b5a2b); }); } g.cyl(0, 3.5, 0, 3.4, .25, 16, 0xff4d6d); g.stripes(0, 3.75, 0, 3.4, 1.0, 16, 0xff4d6d, W); g.sph(0, 4.8, 0, .2, 0xffd23f, M.EMIS); for (let i = 0; i < 16; i++) g.sph(Math.cos(i / 16 * TAU) * 3.4, 3.6, Math.sin(i / 16 * TAU) * 3.4, .08, 0xfff3c4, M.EMIS, 4, 3); });
T('swingride', { r: 4.2, h: 8.5, cat: 'ride' }, (g) => { g.cyl(0, 0, 0, 1.6, .6, 12, 0x7d4cdb); g.cyl(0, .6, 0, .45, 6.8, 10, CH); g.cyl(0, 7.2, 0, 3.2, .5, 16, 0xffd23f); g.stripes(0, 7.7, 0, 3.2, .9, 16, 0x7d4cdb, 0xffd23f); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, x = Math.cos(a), z = Math.sin(a); g.at(x * 3.0, 7.2, z * 3.0, -a, 0, -.45, () => { g.box(0, -3.2, 0, .03, 3.2, .03, GR); g.box(0, -3.4, 0, .4, .1, .4, i & 1 ? 0xff4d6d : 0x2f9ee8); }); } });
T('bumper', { hx: 5.2, hz: 4.0, h: 4.2, cat: 'ride' }, (g) => { g.box(0, 0, 0, 10.2, .3, 7.8, 0x2b2d33); for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(a * 4.9, .3, b * 3.7, .2, 3.4, .2, CH); g.box(0, 3.7, 0, 10.4, .5, 8.0, 0x7d4cdb); g.box(0, 4.2, 0, 10.4, .1, 8.0, 0xff4d6d); g.box(5.21, 3.75, 0, .04, .4, 6, 0xfff3c4, M.EMIS); const cs = [0xff4d6d, 0x2f9ee8, 0xffd23f, 0x3fae5a, 0xff8c1a]; for (let i = 0; i < 7; i++) { const x = Math.cos(i * 2.1) * 3.2, z = Math.sin(i * 1.7) * 2.4; g.at(x, .3, z, i, 0, 0, () => { g.box(0, 0, 0, 1.6, .55, 1.1, cs[i % 5]); g.box(0, .3, 0, 1.75, .18, 1.25, K); g.box(-.6, .55, 0, .06, 1.6, .06, GR); }); } });
T('house', { hx: 4.0, hz: 3.6, h: 7.0, cat: 'building', solid: 1, tint: [0xf2e6d0, 0xd9e6f2, 0xf2d9d0, 0xe6f2d9, 0xfff5e0, 0xe8dcc8] }, (g) => { g.box(0, 0, 0, 7.6, 4.2, 6.8, TINT, M.WIN); g.roof(0, 4.2, 0, 8.2, 2.6, 7.4, 0xa0522d, 1, TINT); g.box(2.2, 4.6, -1.5, .7, 2.2, .7, 0x8b4a2b); g.box(3.81, 0, .8, .03, 2.1, 1.0, 0x7a4e2d); g.box(4.4, 0, .8, 1.2, .15, 1.6, LG); });
T('house2', { hx: 4.3, hz: 4.0, h: 8.6, cat: 'building', solid: 1, tint: [0xf2e6d0, 0xd9e6f2, 0xe6e0f2, 0xfff5e0, 0xdfe8d0] }, (g) => { g.box(0, 0, 0, 8.4, 6.0, 7.6, TINT, M.WIN); g.hip(0, 6.0, 0, 9.0, 2.6, 8.2, 0x5a5f6b); g.box(4.21, 0, -1.4, .03, 2.2, 1.1, 0x5a3a22); g.box(3.4, 0, 2.2, 2.4, 2.6, 3.0, TINT, M.TINT); g.box(4.61, 0, 2.2, .03, 2.2, 2.4, LG); });
T('cabin', { hx: 2.9, hz: 2.8, h: 4.6, cat: 'building', solid: 1, tint: [0xb07a46, 0x8b5a2b, 0xc9a26b] }, (g) => { g.box(0, 0, 0, 5.6, 3.0, 5.4, TINT, M.WINP); g.roof(0, 3.0, 0, 6.2, 1.6, 6.0, 0x5a3a22); g.box(2.81, 0, 0, .03, 2.1, 1.0, 0x3a2412); });
T('shop', { hx: 3.9, hz: 3.8, h: 6.4, cat: 'building', solid: 1, tint: BLD }, (g) => { g.box(0, 0, 0, 7.6, 5.6, 7.4, TINT, M.WIN); g.box(3.81, .2, 0, .03, 2.4, 6.0, GL, M.GLASS); g.at(4.3, 2.9, 0, 0, 0, -.35, () => g.box(0, 0, 0, 1.3, .08, 6.6, 0xe63946)); g.box(3.82, 3.3, 0, .05, .8, 4.5, 0xfff3c4, M.EMIS); parapet(g, 7.6, 7.4, 5.6, LG); });
T('silo', { r: 3.0, h: 13.5, cat: 'indus', solid: 1 }, (g) => { g.cyl(0, 0, 0, 3.0, 11, 14, LG); for (let y = 1; y < 11; y += 2.2) g.cyl(0, y, 0, 3.02, .15, 14, GR, 1, 3.02, 0); g.cyl(0, 11, 0, 3.0, 2.4, 14, CH, 1, .4); g.box(3.0, 0, 0, .2, 12, .6, DG); });
T('watertower', { r: 2.8, h: 15, cat: 'indus', solid: 1 }, (g) => { for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .78; g.at(Math.cos(a) * 1.4, 0, Math.sin(a) * 1.4, -a, 0, 0, () => g.at(0, 0, 0, 0, 0, .08, () => g.box(0, 0, 0, .3, 9.5, .3, GR))); } g.cyl(0, 9, 0, 2.8, 4, 14, 0x6aa0c8); g.cyl(0, 13, 0, 2.8, 2.0, 14, 0x5a8ab0, 1, .3); });
T('townhouse', { hx: 5.0, hz: 4.6, h: 13, cat: 'building', solid: 1, tint: [0xb5653d, 0xc9a27a, 0x9c5a3c, 0xd9c5a8, 0x8a6a5a] }, (g) => { g.box(0, 0, 0, 9.8, 12, 9.0, TINT, M.WIN); g.box(0, 12, 0, 10.2, .6, 9.4, LG); g.box(2, 12.6, 1, 2, 1.2, 2, GR); g.box(4.91, 0, 0, .04, 2.6, 1.6, 0x3a2a20); });
T('villa', { hx: 5.6, hz: 4.2, h: 8, cat: 'building', solid: 1, tint: [0xfff5e0, 0xf2e6d0, 0xe6f2f2] }, (g) => { g.box(-1.2, 0, 0, 8.6, 6.4, 8.2, TINT, M.WIN); g.box(3.7, 0, -1, 3.6, 3.2, 6, TINT, M.WIN); g.hip(-1.2, 6.4, 0, 9.4, 1.8, 9.0, 0xc0563a); g.box(3.7, 3.2, -1, 3.8, .3, 6.2, LG); g.box(3.7, 0, 3.0, 3.4, .1, 2.2, 0x59c9f0, M.EMIS); });
T('gasstation', { hx: 6.0, hz: 4.8, h: 6.0, cat: 'building', solid: 1 }, (g) => { for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(a * 3.6, 0, b * 2.4, .4, 5.0, .4, W); g.box(0, 5.0, 0, 11.8, .9, 9.4, W); g.box(0, 5.2, 4.71, 11.8, .5, .04, 0xe63946, M.EMIS); g.box(0, 5.2, -4.71, 11.8, .5, .04, 0xe63946, M.EMIS); for (const z of [-2.4, 2.4]) for (const x of [-2, 2]) { g.box(x, 0, z, .8, 1.7, .6, W); g.box(x, 1.7, z, .84, .2, .64, 0xe63946); } });
T('circus', { r: 6.6, h: 9.5, cat: 'ride' }, (g) => { g.cyl(0, 0, 0, 6.4, 3.4, 18, 0xe63946); g.stripes(0, 3.4, 0, 6.6, 5.0, 18, 0xe63946, 0xffd23f); g.cyl(0, 8.3, 0, .1, 1.2, 4, GR); g.box(.4, 9.1, 0, .8, .4, .03, 0x2f9ee8); g.box(6.35, 0, 0, .2, 2.6, 2.4, 0x2b1d3a); });
T('lighthouse', { r: 2.6, h: 22, cat: 'building', solid: 1 }, (g) => { g.cyl(0, 0, 0, 3.0, 1.0, 12, LG); for (let i = 0; i < 6; i++) g.cyl(0, 1 + i * 2.7, 0, 2.4 - i * .18, 2.7, 12, i & 1 ? W : 0xe63946, 1, 2.4 - (i + 1) * .18); g.cyl(0, 17.2, 0, 1.9, .4, 12, DG); g.cyl(0, 17.6, 0, 1.2, 2.0, 10, 0xfff3c4, M.EMIS); g.cyl(0, 19.6, 0, 1.6, 1.6, 10, 0xe63946, 1, .1); });
T('apartment', { hx: 6.6, hz: 6.0, h: 21, cat: 'building', solid: 1, tint: [0xe8dcc8, 0xd9c5a8, 0xc9b8a6, 0xe9e2d6, 0xb5653d, 0xd0d6de] }, (g) => { g.box(0, 0, 0, 13, 20, 11.8, TINT, M.WIN); g.box(0, 0, 0, 13.2, 1.0, 12, LG); for (let y = 4; y < 20; y += 3.2) g.box(0, y, 0, 13.3, .18, 12.1, LG); parapet(g, 13, 11.8, 20, LG); roofStuff(g, 13, 11.8, 20); });
T('store', { hx: 6.6, hz: 6.6, h: 9, cat: 'building', solid: 1, tint: [0xf0e6d2, 0xd0d6de, 0xe8dcc8] }, (g) => { g.box(0, 0, 0, 13, 8, 13, TINT, M.TINT); g.box(6.51, .2, 0, .03, 3.4, 10, GL, M.GLASS); g.box(6.6, 3.8, 0, 1.4, .3, 11, 0xe63946); g.box(6.52, 5.2, 0, .05, 1.6, 7, 0xfff3c4, M.EMIS); parapet(g, 13, 13, 8, LG); roofStuff(g, 13, 13, 8); });
T('warehouse', { hx: 6.6, hz: 5.0, h: 9, cat: 'building', solid: 1, tint: [0xb8c2cc, 0xa9b8c9, 0xc9b8a6, 0x9aa7b4] }, (g) => { g.box(0, 0, 0, 13, 6.8, 9.8, TINT, M.TINT); for (let i = 0; i < 3; i++) g.at(-4.3 + i * 4.33, 6.8, 0, 0, 0, 0, () => { g.quad([-2.16, 0, -4.9], [-2.16, 0, 4.9], [2.16, 2.0, 4.9], [2.16, 2.0, -4.9], 0x7f8a96); g.quad([2.16, 0, 4.9], [2.16, 0, -4.9], [2.16, 2.0, -4.9], [2.16, 2.0, 4.9], 0xbfe0ff, M.GLASS); }); for (const x of [-3.5, 0, 3.5]) g.box(x, 0, 4.91, 2.6, 3.4, .04, DG); });
T('hotel', { hx: 7.6, hz: 6.4, h: 27, cat: 'building', solid: 1, tint: [0xf6f2ea, 0xeae4d8, 0xdcefee] }, (g) => { g.box(0, 0, 0, 15, 4, 12.6, LG); g.box(7.51, .3, 0, .03, 3, 9, GL, M.GLASS); g.box(0, 4, 0, 14, 21, 11, TINT, M.WIN); for (let y = 6; y < 25; y += 3) g.box(0, y, 5.6, 13, .15, 1.0, W); g.box(0, 25, 0, 14.4, .6, 11.4, LG); g.box(0, 25.6, 0, 6, 1.4, .3, 0xffd23f, M.EMIS); });
T('ferris', { hx: 7.6, hz: 2.4, h: 18.5, cat: 'ride', solid: 1 }, (g) => { const R = 7.6, cy = 9.6; for (const z of [-1.2, 1.2]) { g.at(0, cy, z, 0, 0, 0, () => g.torus(0, 0, 0, R, .14, 28, 4, 0xff4d6d)); for (let i = 0; i < 12; i++) g.at(0, cy, z, 0, 0, i / 12 * TAU, () => g.box(R / 2, 0, 0, R, .1, .1, W)); for (const s of [-1, 1]) g.at(s * 2.2, 0, z * 1.6, 0, 0, s * .23, () => g.box(0, 0, 0, .35, cy + .3, .35, LG)); } g.cylZ(0, cy, 0, .5, 3, 8, CH); const cs = [0xffd23f, 0x2f9ee8, 0x3fae5a, 0xff8c1a, 0x7d4cdb, 0xff4d6d]; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; g.box(Math.cos(a) * R, cy + Math.sin(a) * R - 1.1, 0, .9, .9, 1.6, cs[i % 6]); } for (let i = 0; i < 28; i++) { const a = i / 28 * TAU; g.sph(Math.cos(a) * R, cy + Math.sin(a) * R, 1.35, .1, 0xfff3c4, M.EMIS, 4, 3); } g.box(0, 0, 0, 5, .4, 4.6, DG); });
T('coaster', { hx: 11, hz: 6.6, h: 14, cat: 'ride', solid: 1 }, (g) => { const P = (t) => [Math.cos(t) * 10, 6.5 + Math.sin(t * 2) * 4.5 + Math.cos(t * 3) * 2, Math.sin(t) * 5.6]; for (let i = 0; i < 40; i++) { const a = P(i / 40 * TAU), b = P((i + 1) / 40 * TAU), dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz); g.at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, -Math.atan2(dz, dx), 0, Math.asin(dy / l), () => g.box(0, -.15, 0, l + .05, .3, 1.2, 0xff4d6d)); if (i % 3 === 0) g.box(a[0], 0, a[2], .3, a[1] - .15, .3, LG); } for (let i = 0; i < 4; i++) { const a = P(.4 + i * .06); g.box(a[0], a[1] + .15, a[2], .9, .6, 1.0, 0xffd23f); } });
T('factory', { hx: 8.2, hz: 6.8, h: 24, cat: 'building', solid: 1, tint: [0xb8a48c, 0xa9b8c9, 0xc4b6a0, 0x9c8f80] }, (g) => { g.box(0, 0, 0, 16, 9, 13.4, TINT, M.WIN); g.box(-3, 9, 0, 9, 3, 10, TINT, M.TINT); for (const [x, z] of [[4.5, -3], [4.5, 2], [6.8, -.5]]) { g.cyl(x, 9, z, 1.0, 14, 10, 0xb5653d, 1, .8); g.cyl(x, 19, z, .86, 1, 10, W, 1, .84, 0); } g.box(0, 0, 6.71, 4, 4.5, .04, DG); g.cylX(-3, 6, -7, .6, 14, 8, GR); });
T('office', { hx: 8, hz: 8, h: 36, cat: 'building', solid: 1, tint: [0xbfc7d2, 0xa9b8c9, 0xd7cfc4, 0x9fb4c8, 0xc9d6e2] }, (g) => { g.box(0, 0, 0, 16, 5, 16, LG); g.box(8.01, .3, 0, .03, 4, 12, GL, M.GLASS); g.box(0, 5, 0, 15, 24, 15, TINT, M.WIN); g.box(0, 29, 0, 11, 5, 11, TINT, M.WIN); g.box(0, 34, 0, 11.4, .5, 11.4, LG); roofStuff(g, 11, 11, 34.5); g.cyl(0, 34.5, 0, .2, 4, 4, GR); g.sph(0, 38.5, 0, .25, 0xff3030, M.EMIS); });
T('glasstower', { hx: 7.5, hz: 7.5, h: 42, cat: 'building', solid: 1, tint: [0x7fb8e6, 0x6aa8a8, 0x8fa8d8, 0x5f9fd0] }, (g) => { g.box(0, 0, 0, 15, 40, 15, TINT, M.GLASS); for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(a * 7.4, 0, b * 7.4, .5, 40.3, .5, LG); g.box(0, 40, 0, 13, 2, 13, LG); g.box(0, 39.8, 7.52, 6, 1.2, .05, 0x9ff3ff, M.EMIS); });
T('bigware', { hx: 9.2, hz: 7.2, h: 11, cat: 'building', solid: 1, tint: [0xb8c2cc, 0xc9b8a6, 0x9aa7b4, 0xb5a28c] }, (g) => { g.box(0, 0, 0, 18.2, 9, 14.2, TINT, M.TINT); g.roof(0, 9, 0, 18.4, 2, 14.4, 0x7f8a96); for (const x of [-6, -2, 2, 6]) g.box(x, 0, 7.11, 3, 4, .04, DG); g.box(0, 6.5, 7.12, 10, 1.4, .05, 0xffd23f, M.EMIS); });
T('crane', { hx: 3, hz: 3, h: 32, cat: 'indus', solid: 1 }, (g) => { const Y = 0xffb020; g.box(0, 0, 0, 3, 1.2, 3, LG); for (let y = 1.2; y < 28; y += 2.4) { g.box(0, y, 0, 1.6, .2, 1.6, Y); for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(a * .7, y, b * .7, .2, 2.4, .2, Y); } g.box(5, 28, 0, 22, 1.0, 1.0, Y); g.box(-5, 26.6, 0, 3, 1.4, 1.6, GR); g.box(0, 28.8, 0, .3, 3.2, .3, Y); g.box(12, 18, 0, .05, 10, .05, K); g.box(12, 17.6, 0, .8, .5, .8, GR); g.box(1.4, 26.8, 0, 1.8, 1.4, 1.6, 0x2f7bd9); });
T('portcrane', { hx: 6, hz: 5, h: 34, cat: 'indus', solid: 1 }, (g) => { const B = 0x2f7bd9; for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(a * 5, 0, b * 4, 1, 22, 1, B); for (const b of [-1, 1]) g.box(0, 20, b * 4, 11, 1.2, 1, B); g.box(0, 22, 0, 34, 1.6, 2, B); g.box(-12, 23.6, 0, 6, 3, 4, LG); g.box(4, 18, 0, 3, 1.2, 2.6, 0xffb020); g.box(4, 21, 0, .1, 3, .1, K); for (const a of [-1, 1]) g.at(a * 4, 23.6, 0, 0, 0, a * .9, () => g.box(0, 6, 0, .5, 12, .5, B)); });
T('skyscraper', { hx: 10, hz: 10, h: 52, cat: 'building', solid: 1, tint: [0xa9b8c9, 0x7f9fc0, 0xbfc7d2, 0x8fa0b8, 0xc8c0b0] }, (g) => { g.box(0, 0, 0, 20, 6, 20, LG); g.box(10.01, .4, 0, .03, 5, 14, GL, M.GLASS); g.box(0, 6, 0, 18.5, 26, 18.5, TINT, M.WIN); g.box(0, 32, 0, 15, 12, 15, TINT, M.WIN); g.box(0, 44, 0, 10, 5, 10, TINT, M.WIN); g.box(0, 49, 0, 6, 1.2, 6, LG); g.cyl(0, 50.2, 0, .25, 6, 4, GR); g.sph(0, 56.2, 0, .35, 0xff3030, M.EMIS); for (const y of [32, 44]) g.box(0, y - .4, 0, 18.8 - (y - 32) * .6, .4, 18.8 - (y - 32) * .6, LG); });
T('mall', { hx: 11, hz: 10, h: 12, cat: 'building', solid: 1, tint: [0xf0e6d2, 0xe0d6c8, 0xd0d6de] }, (g) => { g.box(0, 0, 0, 22, 10, 20, TINT, M.TINT); g.box(0, 10, 0, 8, 2, 8, GL, M.GLASS); g.box(11.01, .3, 0, .03, 5, 10, GL, M.GLASS); g.box(11.3, 5.6, 0, .6, .5, 12, LG); g.box(11.05, 7, 0, .05, 2, 9, 0xff4d6d, M.EMIS); parapet(g, 22, 20, 10, LG); roofStuff(g, 22, 20, 10); });
T('ship', { hx: 15, hz: 4.2, h: 14, cat: 'boat', solid: 1 }, (g) => { g.box(-1, 0, 0, 26, 4.2, 8.2, 0x2b2d33); g.box(-1, 0, 0, 26.2, 1.2, 8.3, 0xb51f1f); g.at(12, 0, 0, Math.PI / 4, 0, 0, () => g.box(0, 0, 0, 5.8, 4.2, 5.8, 0x2b2d33)); g.box(-11, 4.2, 0, 4, 7, 7, W); g.box(-9, 9, 0, .03, 1.2, 6, 0x2a3a52, M.GLASS); g.box(-12, 11.2, 0, 1.5, 3, 1.5, 0xe63946); const cs = [0xd62828, 0x2f7bd9, 0x3fae5a, 0xffb020, 0x1fb5b5, 0x7d4cdb]; let k = 0; for (let x = -6; x < 10; x += 3.1) for (let z = -2.4; z <= 2.4; z += 2.45) for (let y = 0; y < ((x * 7 + z * 3) & 1 ? 2 : 3); y++) g.box(x, 4.2 + y * 2.6, z, 3.0, 2.55, 2.4, cs[k++ % 6]); });
T('megatower', { hx: 12, hz: 12, h: 64, cat: 'building', solid: 1, tint: [0x6f8fb0, 0x8aa0b8, 0x5f7f9f] }, (g) => { g.box(0, 0, 0, 24, 8, 24, LG); g.box(0, 8, 0, 22, 30, 22, TINT, M.GLASS); g.box(0, 38, 0, 17, 14, 17, TINT, M.GLASS); g.box(0, 52, 0, 11, 6, 11, TINT, M.GLASS); for (const y of [38, 52]) g.box(0, y - .5, 0, 22.4 - (y - 38) * .7, .5, 22.4 - (y - 38) * .7, LG); g.cyl(0, 58, 0, 1.2, 2, 8, LG); g.cyl(0, 60, 0, .25, 8, 4, CH); g.sph(0, 68, 0, .4, 0xff3030, M.EMIS); });
T('arena', { r: 17, h: 16, cat: 'building', solid: 1 }, (g) => { g.cyl(0, 0, 0, 17, 9, 24, 0xd0d6de); for (let y = 2; y < 9; y += 2.4) g.cyl(0, y, 0, 17.05, .8, 24, 0x2a3a52, M.GLASS, 17.05, 0); g.sph(0, 9, 0, 16.5, 0xf4f4f4, 1, 24, 6, .42); g.cyl(0, 8.6, 0, 17.2, .6, 24, 0xff4d6d, M.EMIS, 17.2, 0); });
T('playhouse', { hx: 1.3, hz: 1.3, h: 2.9, cat: 'play' }, (g) => { for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(a * 1.0, 0, b * 1.0, .14, 1.6, .14, WOOD); g.box(0, 1.2, 0, 2.3, .15, 2.3, WOOD); g.box(0, 1.35, 0, 2.0, .8, 2.0, 0xffd23f); g.roof(0, 2.15, 0, 2.5, .8, 2.5, 0xe63946); });
T('hedge', { hx: 2.2, hz: .45, h: 1.1, cat: 'plant', tint: FOL }, (g) => { g.box(0, 0, 0, 4.3, 1.0, .85, TINT, M.TINT); for (let i = -2; i <= 2; i++) g.sph(i * .9, 1.0, 0, .45, TINT, M.TINT, 6, 3, .5); });
T('palm', { r: 1.6, h: 6.2, cat: 'tree', sh: 1, tint: [0x3fae5a, 0x4caf50, 0x5dbb4a] }, (g) => { for (let i = 0; i < 6; i++) g.cyl(i * .12, i * .9, 0, .2 - i * .015, .92, 6, 0x9c7a4f, 1, .19 - i * .015); for (let i = 0; i < 7; i++) g.at(.7, 5.4, 0, i / 7 * TAU, 0, -.35, () => g.box(.9, 0, 0, 1.9, .06, .45, TINT, M.TINT)); g.sph(.75, 5.3, 0, .3, 0x6b4a2b); });
T('bigtree', { r: 2.1, h: 6.6, cat: 'tree', sh: 1, tint: FOL }, (g) => tree(g, .3, 2.0, 6.6));
T('oak', { r: 2.6, h: 7.8, cat: 'tree', sh: 1, tint: [0x3f9b46, 0x4c9a3a, 0x2f8f4a] }, (g) => tree(g, .4, 2.5, 7.8));
T('busstop', { hx: 1.65, hz: .65, h: 2.6, cat: 'street' }, (g) => { g.box(0, 2.4, 0, 3.3, .12, 1.3, DG); g.box(0, 0, -.6, 3.1, 2.4, .05, GL, M.GLASS); for (const x of [-1.5, 1.5]) g.box(x, 0, -.6, .1, 2.4, .1, DG); g.box(0, .45, -.35, 2.4, .08, .4, CH); g.box(1.6, .6, -.62, .04, 1.4, .02, 0xfff3c4, M.EMIS); });
T('planter', { hx: 1.4, hz: .6, h: 1.3, cat: 'plant' }, (g) => { g.box(0, 0, 0, 2.8, .6, 1.2, LG); g.sph(-.7, .7, 0, .55, 0x3f9b46, 1, 7, 4, .8); g.sph(.6, .7, 0, .6, 0x4caf50, 1, 7, 4, .8); g.sph(0, .9, 0, .25, 0xff8fb1, 1, 6, 3); });
T('streetclock', { r: .4, h: 4.2, cat: 'street' }, (g) => { g.cyl(0, 0, 0, .12, 3.4, 6, 0x2e5d4b); g.cylX(0, 3.6, 0, .4, .3, 12, 0x2e5d4b); for (const s of [-1, 1]) g.cylX(s * .16, 3.6, 0, .32, .02, 12, W, M.EMIS); g.cyl(0, 3.95, 0, .1, .3, 6, 0x2e5d4b, 1, 0); });
T('neonsign', { hx: 1.5, hz: .3, h: 4.6, cat: 'street', tint: [0xff4dd2, 0x3df2ff, 0xffe14d, 0x7dff4d] }, (g) => { for (const x of [-1.2, 1.2]) g.cyl(x, 0, 0, .08, 3.0, 6, DG); g.box(0, 3.0, 0, 3.0, 1.5, .25, 0x1b1530); g.box(0, 3.25, .14, 2.6, .25, .02, TINT, M.EMIS); g.box(0, 3.75, .14, 2.0, .25, .02, TINT, M.EMIS); g.box(0, 4.15, .14, 2.4, .15, .02, 0xffffff, M.EMIS); });
T('balloons', { r: .7, h: 2.6, cat: 'deco' }, (g) => { const cs = [0xff4d6d, 0xffd23f, 0x2f9ee8, 0x3fae5a, 0xb36bff]; g.box(0, 0, 0, .5, .8, .5, 0x8b5a2b); for (let i = 0; i < 5; i++) { const a = i * 1.26; g.sph(Math.cos(a) * .35, 2.2 + (i & 1) * .3, Math.sin(a) * .35, .28, cs[i], 1, 7, 5, 1.2); g.box(Math.cos(a) * .18, .8, Math.sin(a) * .18, .01, 1.3, .01, W); } });
T('arcade', { hx: 6.5, hz: 5.5, h: 9, cat: 'building', solid: 1, tint: [0x2b1d3a, 0x1d2b3a, 0x3a1d2b] }, (g) => { g.box(0, 0, 0, 13, 8, 11, TINT, M.TINT); g.box(6.51, .3, 0, .03, 3.4, 7, 0xff4dd2, M.EMIS); g.box(6.6, 5.0, 0, .3, 2.2, 9, 0x3df2ff, M.EMIS); g.box(6.75, 5.5, 0, .05, 1.2, 7, 0xffe14d, M.EMIS); g.box(0, 8, 0, 13.4, .5, 11.4, 0xff4dd2, M.EMIS); });
T('casino', { hx: 9, hz: 8, h: 22, cat: 'building', solid: 1 }, (g) => { g.box(0, 0, 0, 18, 7, 16, 0x2b1d3a); g.box(9.01, .3, 0, .03, 5, 10, 0xffd23f, M.EMIS); g.box(-2, 7, 0, 12, 13, 12, 0x3a2b4a, M.WIN); g.box(-2, 20, 0, 12.6, 1.2, 12.6, 0xff4dd2, M.EMIS); for (let y = 2; y < 7; y += 1.5) g.box(0, y, 8.01, 17, .2, .03, y % 3 > 1 ? 0x3df2ff : 0xff4dd2, M.EMIS); g.box(9.3, 8, 0, .4, 4, 6, 0xffd23f, M.EMIS); });
T('church', { hx: 6, hz: 4.5, h: 19, cat: 'building', solid: 1 }, (g) => { const S = 0xd8cfc0; g.box(-1.5, 0, 0, 9, 8, 8.4, S, M.WINP); g.roof(-1.5, 8, 0, 9.4, 4, 8.8, 0x5a5f6b, 1, S); g.box(4.2, 0, 0, 3.4, 13, 3.4, S, M.WINP); g.cyl(4.2, 13, 0, 2.4, 6, 4, 0x5a5f6b, 1, 0); g.box(5.91, 0, 0, .03, 3, 1.6, 0x5a3a22); });
T('school', { hx: 10, hz: 6, h: 11, cat: 'building', solid: 1 }, (g) => { g.box(0, 0, 0, 20, 9, 11.6, 0xe0c8a8, M.WIN); g.box(0, 9, 0, 20.4, .6, 12, 0xb5653d); g.box(0, 9.6, 0, 3, 1.4, 3, LG); g.box(10.01, 0, 0, .03, 3, 3, 0x5a3a22); g.box(10.02, 6, 0, .05, 1.2, 1.2, W, M.EMIS); });

/* ---------- Génération des villes ---------- */
// Sol : [x0, z0, x1, z1, yHaut, type, couleur]. Types : 0 herbe, 1 asphalte, 2 trottoir, 3 sable, 4 eau, 5 béton, 6 terre, 7 bois, 8 peinture, 9 dallage, 10 gravier, 11 caoutchouc
const SWY = .12;
class Occ {
    constructor(H) { this.H = H; this.n = Math.ceil(H * 4); this.a = new Uint8Array(this.n * this.n); }
    r(x0, z0, x1, z1) { const n = this.n, f = (v) => Math.max(0, Math.min(n - 1, Math.floor((v + this.H) * 2))); return [f(x0), f(z0), f(x1), f(z1)]; }
    free(x0, z0, x1, z1, lim = 1) { const [a, b, c, d] = this.r(x0, z0, x1, z1); for (let j = b; j <= d; j++) for (let i = a; i <= c; i++) if (this.a[j * this.n + i] >= lim) return false; return true; }
    fill(x0, z0, x1, z1, v) { const [a, b, c, d] = this.r(x0, z0, x1, z1); for (let j = b; j <= d; j++) for (let i = a; i <= c; i++) if (this.a[j * this.n + i] < v) this.a[j * this.n + i] = v; }
}

function base(def, seed) {
    const R = rng(seed), H = def.H, occ = new Occ(H), out = { id: def.id, name: def.name, H, env: def.env, ground: [], objs: [], nav: null, spawns: [] };
    const pick = (a) => a[(R() * a.length) | 0], rr = (a, b) => a + R() * (b - a);
    const wpick = (o) => { let s = 0; for (const k in o) s += o[k]; let r = R() * s; for (const k in o) if ((r -= o[k]) <= 0) return k; return Object.keys(o)[0]; };
    const gr = (x0, z0, x1, z1, k, c, y = 0) => out.ground.push([Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1), y, k, c]);
    function add(id, x, z, rot = 0, o = {}) {
        const t = TI[id], s = o.s ?? (1 + (R() * 2 - 1) * t.var), sy = o.sy ?? s, c = Math.abs(Math.cos(rot)), si = Math.abs(Math.sin(rot));
        const ex = (c * t.hx + si * t.hz) * s + (o.pad ?? .15), ez = (si * t.hx + c * t.hz) * s + (o.pad ?? .15);
        if (Math.abs(x) + ex > H - 1 || Math.abs(z) + ez > H - 1) return false;
        if (!o.force && !occ.free(x - ex, z - ez, x + ex, z + ez)) return false;
        occ.fill(x - ex, z - ez, x + ex, z + ez, t.solid ? 2 : 1);
        out.objs.push({ t: t.i, x, z, y: o.y ?? 0, r: rot, s, sy, c: o.c ?? (t.tint ? pick(t.tint) : 0xffffff) });
        return true;
    }
    const scatter = (ids, x0, z0, x1, z1, n, o = {}) => { let k = 0; for (let i = 0; i < n * 3 && k < n; i++) if (add(typeof ids === 'string' ? ids : Array.isArray(ids) ? pick(ids) : wpick(ids), rr(x0, x1), rr(z0, z1), R() * TAU, o)) k++; return k; };
    return { R, H, occ, out, pick, rr, wpick, gr, add, scatter };
}

function grid(C, o) {
    const { H, R, gr, add, out, rr, pick } = C, RW = o.RW, SW = o.SW;
    const span = (a, b, pitch) => { const n = Math.max(1, Math.round((b - a) / pitch)), p = (b - a) / n, v = []; for (let i = 0; i <= n; i++) v.push(a + i * p + (i > 0 && i < n ? rr(-p * .12, p * .12) : 0)); return v; };
    const E = H - RW / 2 - 1.5, xs = span(-E, E, o.pitch), zs = span(o.z0 ?? -E, o.z1 ?? E, o.pitchZ || o.pitch);
    const blocks = [];
    for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < xs.length - 1; i++)
        blocks.push({ i, j, x0: xs[i] + RW / 2 + SW, x1: xs[i + 1] - RW / 2 - SW, z0: zs[j] + RW / 2 + SW, z1: zs[j + 1] - RW / 2 - SW, kind: null });
    const zMin = zs[0] - RW / 2, zMax = zs[zs.length - 1] + RW / 2;
    for (const x of xs) gr(x - RW / 2, zMin, x + RW / 2, zMax, 1, o.road, .01);
    for (const z of zs) gr(-E - RW / 2, z - RW / 2, E + RW / 2, z + RW / 2, 1, o.road, .012);
    const ok = new Uint8Array(xs.length * zs.length).fill(1);
    return { xs, zs, RW, SW, blocks, ok, E };
}

function finish(C, G, o) {
    const { out, gr, add, R, rr, pick, wpick, H } = C, { xs, zs, RW, SW, blocks } = G;
    const inMerged = (x, z) => G.merged && G.merged.some((m) => x > m[0] - 1 && x < m[2] + 1 && z > m[1] - 1 && z < m[3] + 1);
    const nearX = (v) => xs.some((x) => Math.abs(x - v) < RW / 2 + SW + 3), nearZ = (v) => zs.some((z) => Math.abs(z - v) < RW / 2 + SW + 3);
    const paint = o.paint ?? 0xf4f4f0;
    for (let a = 0; a < xs.length; a++) for (let b = 0; b < zs.length - 1; b++) {
        const x = xs[a], z0 = zs[b] + RW / 2 + 1.2, z1 = zs[b + 1] - RW / 2 - 1.2;
        if (inMerged(x, (z0 + z1) / 2)) continue;
        for (let z = z0 + 1; z < z1 - 2.5; z += 6) gr(x - .09, z, x + .09, z + 3, 8, paint, .03);
        for (let k = 0; k < 6; k++) { const zz = zs[b] + RW / 2 + .4 + k * 0; gr(x - RW / 2 + .6 + k * (RW - 1.2) / 6, zs[b] + RW / 2 + .3, x - RW / 2 + .6 + k * (RW - 1.2) / 6 + .55, zs[b] + RW / 2 + 1.0, 8, paint, .031); gr(x - RW / 2 + .6 + k * (RW - 1.2) / 6, zs[b + 1] - RW / 2 - 1.0, x - RW / 2 + .6 + k * (RW - 1.2) / 6 + .55, zs[b + 1] - RW / 2 - .3, 8, paint, .031); }
        if (R() < o.park) for (let z = z0 + 4; z < z1 - 4; z += rr(6.5, 9)) if (!nearZ(z)) add(wpick(o.parked), x + (R() < .5 ? -1 : 1) * (RW / 2 - 1.3), z, Math.PI / 2 + (R() < .5 ? 0 : Math.PI), { pad: .2 });
        if (R() < o.traffic) { const z = rr(z0 + 6, z1 - 6); if (!nearZ(z)) add(wpick(o.moving), x + (R() < .5 ? -1 : 1) * RW / 4.2, z, R() < .5 ? Math.PI / 2 : -Math.PI / 2, { pad: .3 }); }
    }
    for (let b = 0; b < zs.length; b++) for (let a = 0; a < xs.length - 1; a++) {
        const z = zs[b], x0 = xs[a] + RW / 2 + 1.2, x1 = xs[a + 1] - RW / 2 - 1.2;
        if (inMerged((x0 + x1) / 2, z)) continue;
        for (let x = x0 + 1; x < x1 - 2.5; x += 6) gr(x, z - .09, x + 3, z + .09, 8, paint, .03);
        for (let k = 0; k < 6; k++) { const zz = z - RW / 2 + .6 + k * (RW - 1.2) / 6; gr(xs[a] + RW / 2 + .3, zz, xs[a] + RW / 2 + 1.0, zz + .55, 8, paint, .031); gr(xs[a + 1] - RW / 2 - 1.0, zz, xs[a + 1] - RW / 2 - .3, zz + .55, 8, paint, .031); }
        if (R() < o.park) for (let x = x0 + 4; x < x1 - 4; x += rr(6.5, 9)) if (!nearX(x)) add(wpick(o.parked), x, z + (R() < .5 ? -1 : 1) * (RW / 2 - 1.3), R() < .5 ? 0 : Math.PI, { pad: .2 });
        if (R() < o.traffic) { const x = rr(x0 + 6, x1 - 6); if (!nearX(x)) add(wpick(o.moving), x, z + (R() < .5 ? -1 : 1) * RW / 4.2, R() < .5 ? 0 : Math.PI, { pad: .3 }); }
    }
    for (let j = 0; j < zs.length; j++) for (let i = 0; i < xs.length; i++) if (inMerged(xs[i], zs[j])) G.ok[j * xs.length + i] = 0;
    for (let k = 0; k < o.litterRoad; k++) { const v = R() < .5, x = v ? pick(xs) + rr(-RW / 2 + .5, RW / 2 - .5) : rr(-H + 3, H - 3), z = v ? rr(-H + 3, H - 3) : pick(zs) + rr(-RW / 2 + .5, RW / 2 - .5); if (!inMerged(x, z) && Math.abs(z) < H - 2 && Math.abs(x) < H - 2) add(wpick(o.litter), x, z, R() * TAU, { pad: .05 }); }
    out.nav = { xs, zs, ok: Array.from(G.ok) };
    let nodes = []; for (let j = 0; j < zs.length; j++) for (let i = 0; i < xs.length; i++) if (G.ok[j * xs.length + i] && i > 0 && j > 0 && i < xs.length - 1 && j < zs.length - 1) nodes.push([xs[i], zs[j]]);
    if (nodes.length < 16) for (let j = 0; j < zs.length; j++) for (let i = 0; i < xs.length; i++) if (G.ok[j * xs.length + i] && (i === 0 || j === 0 || i === xs.length - 1 || j === zs.length - 1) && (i + j) % 2) nodes.push([xs[i], zs[j]]);
    const sp = [nodes.splice((R() * nodes.length) | 0, 1)[0]];
    while (sp.length < 13 && nodes.length) { let bi = 0, bd = -1; nodes.forEach((n, i) => { const d = Math.min(...sp.map((s) => Math.hypot(s[0] - n[0], s[1] - n[1]))) + R() * 6; if (d > bd) { bd = d; bi = i; } }); sp.push(nodes.splice(bi, 1)[0]); }
    out.spawns = sp;
    gr(-H - 400, -H - 400, H + 400, H + 400, o.outK ?? 0, o.out, -.02);
    const B = .8, Y = .45, BC = o.barrier || 0x3a2d6a;
    for (const [x0, z0, x1, z1] of [[-H - B, -H - B, H + B, -H + .2], [-H - B, H - .2, H + B, H + B], [-H - B, -H, -H + .2, H], [H - .2, -H, H + B, H]]) gr(x0, z0, x1, z1, 5, BC, Y);
    for (const [x0, z0, x1, z1] of [[-H - .2, -H - .5, H + .2, -H - .2], [-H - .2, H + .2, H + .2, H + .5], [-H - .5, -H, -H - .2, H], [H + .2, -H, H + .5, H]]) gr(x0, z0, x1, z1, 12, o.glow || 0x8b5cff, Y + .01);
    return out;
}

function sidewalk(C, G, b, o) {
    const { gr, add, R, rr, pick, wpick } = C, SW = G.SW;
    const X0 = b.x0 - SW, X1 = b.x1 + SW, Z0 = b.z0 - SW, Z1 = b.z1 + SW;
    gr(X0, Z0, X1, Z1, 2, o.sw, SWY);
    const sides = [[X0, Z0, X1, Z0, 0, 1], [X0, Z1, X1, Z1, 0, -1], [X0, Z0, X0, Z1, 1, 1], [X1, Z0, X1, Z1, 1, -1]];
    for (const [ax, az, bx, bz, vert, inw] of sides) {
        const L = vert ? bz - az : bx - ax, P = (t, d) => vert ? [ax + inw * d, az + t] : [ax + t, az + inw * d], rot = vert ? (inw > 0 ? 0 : Math.PI) : (inw > 0 ? -Math.PI / 2 : Math.PI / 2);
        const lampStep = o.lampStep || 16;
        for (let t = 3; t < L - 3; t += lampStep) { const [x, z] = P(t, .55); add(o.lamp || 'lamp', x, z, rot + Math.PI, { y: SWY, pad: .05 }); }
        for (let t = 2 + lampStep / 2; t < L - 3; t += lampStep) if (R() < o.trees) { const [x, z] = P(t, 1.3); add(pick(o.treeT || ['tree']), x, z, R() * TAU, { y: SWY, pad: .05 }); }
        for (let t = 2.5; t < L - 2.5; t += rr(2.2, 4.5)) { if (R() > o.props) continue; const [x, z] = P(t, rr(.5, SW - .5)); add(wpick(o.furn), x, z, rot + (R() < .3 ? R() * TAU : 0), { y: SWY, pad: .08 }); }
        for (let k = 0; k < L * o.litter; k++) { const [x, z] = P(rr(1, L - 1), rr(.3, SW - .3)); add(wpick(o.litterT), x, z, R() * TAU, { y: SWY, pad: .02 }); }
    }
}

const LIT = { can: 4, cup: 3, bag: 3, bottle: 2, cone: 1, pigeon: 1, ball: .5 };
const FURN = { bin: 4, hydrant: 2, bench: 3, newsbox: 1.5, meter: 1.5, sign: 1.5, bikerack: 1, bike: 2, bollard: 2, pot: 1.5, mailbox: .6, vending: .6, phonebooth: .3, trafficlight: .5, scooter: 1, busstop: .4, planter: .8, streetclock: .2 };

function park(C, b, o = {}) {
    const { gr, add, scatter, R, rr, pick } = C, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, y = SWY + .005;
    gr(b.x0, b.z0, b.x1, b.z1, 0, o.grass || 0x6cc04a, y);
    gr(cx - 1.4, b.z0, cx + 1.4, b.z1, 10, 0xd9c9a3, y + .005); gr(b.x0, cz - 1.4, b.x1, cz + 1.4, 10, 0xd9c9a3, y + .005);
    add(o.center || (R() < .5 ? 'fountain' : 'statue'), cx, cz, 0, { y, force: true });
    for (const [dx, dz, r] of [[1, 0, 0], [-1, 0, Math.PI], [0, 1, -Math.PI / 2], [0, -1, Math.PI / 2]]) for (let t = 4; t < Math.min(b.x1 - b.x0, b.z1 - b.z0) / 2 - 2; t += 5) add(R() < .7 ? 'bench' : 'bin', cx + dx * t + dz * 2.3, cz + dz * t + dx * 2.3, r + Math.PI / 2 * (dz ? 0 : 1), { y });
    scatter(o.trees || { tree: 4, bigtree: 2, oak: 1, pine: 1, bush: 3 }, b.x0 + 1, b.z0 + 1, b.x1 - 1, b.z1 - 1, ((b.x1 - b.x0) * (b.z1 - b.z0)) / 55, { y });
    scatter({ picnic: 2, pot: 1, lamp: 1.5, bush: 2, balloons: .3, hotdog: .4 }, b.x0 + 1, b.z0 + 1, b.x1 - 1, b.z1 - 1, 8, { y });
    scatter({ ball: 2, pigeon: 3, can: 2, cup: 2, bag: 1, bottle: 1 }, b.x0 + .5, b.z0 + .5, b.x1 - .5, b.z1 - .5, ((b.x1 - b.x0) * (b.z1 - b.z0)) / 30, { y, pad: .05 });
}
function playground(C, b) {
    const { gr, add, scatter } = C, y = SWY + .005;
    gr(b.x0, b.z0, b.x1, b.z1, 0, 0x6cc04a, y); gr(b.x0 + 3, b.z0 + 3, b.x1 - 3, b.z1 - 3, 11, 0xd8674a, y + .005);
    scatter({ slide: 2, swing: 2, trampoline: 1.5, playhouse: 1.5, bench: 2, picnic: 1 }, b.x0 + 3, b.z0 + 3, b.x1 - 3, b.z1 - 3, 9, { y, pad: .6 });
    scatter({ tree: 3, bush: 3, bigtree: 1 }, b.x0 + 1, b.z0 + 1, b.x1 - 1, b.z1 - 1, 10, { y });
    scatter({ ball: 4, bucket: 2, stroller: 1, can: 1, cup: 1, bin: 1 }, b.x0 + 1, b.z0 + 1, b.x1 - 1, b.z1 - 1, 30, { y, pad: .05 });
}
function plaza(C, b, o = {}) {
    const { gr, add, scatter, R } = C, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, y = SWY + .005;
    gr(b.x0, b.z0, b.x1, b.z1, 9, o.tile || 0xd8cdb8, y);
    add(R() < .5 ? 'fountain' : 'statue', cx, cz, 0, { y, force: true, s: 1.3 });
    scatter({ kiosk: 1, cafetable: 3, foodstand: 1, planter: 2, bench: 2, tree: 2, hotdog: .7, balloons: .4, streetclock: .4, vending: .6 }, b.x0 + 1, b.z0 + 1, b.x1 - 1, b.z1 - 1, ((b.x1 - b.x0) * (b.z1 - b.z0)) / 45, { y, pad: .4 });
    scatter({ pigeon: 4, chair: 2, can: 2, cup: 2, bag: 1, pot: 1 }, b.x0 + .5, b.z0 + .5, b.x1 - .5, b.z1 - .5, ((b.x1 - b.x0) * (b.z1 - b.z0)) / 28, { y, pad: .05 });
}
function parking(C, b, o = {}) {
    const { gr, add, R, wpick, scatter } = C, y = SWY + .005;
    gr(b.x0, b.z0, b.x1, b.z1, 1, o.asph || 0x55595f, y);
    for (let x = b.x0 + 1.5; x < b.x1 - 1.5; x += 2.8) for (const z of [b.z0 + 1, b.z1 - 6]) gr(x, z, x + .12, z + 5, 8, 0xf4f4f0, y + .01);
    for (let x = b.x0 + 2.9; x < b.x1 - 1.5; x += 2.8) for (const [z, r] of [[b.z0 + 3.5, Math.PI / 2], [b.z1 - 3.5, -Math.PI / 2]]) if (R() < (o.fill ?? .78)) add(wpick(o.cars || { car: 6, smallcar: 3, van: 1.5, pickup: 1, sports: .5, taxi: .3 }), x, z, r + (R() < .5 ? Math.PI : 0), { y, pad: .05 });
    scatter({ cart: 2, cone: 2, can: 2, bag: 1, bin: 1 }, b.x0 + 1, b.z0 + 6, b.x1 - 1, b.z1 - 6, 14, { y });
}
function buildings(C, b, ids, o = {}) {
    const { gr, add, R, pick, scatter, rr } = C, y = SWY + .005, w = b.x1 - b.x0, d = b.z1 - b.z0;
    gr(b.x0, b.z0, b.x1, b.z1, o.k ?? 9, o.tile || 0xcfc7b8, y);
    const lot = (x0, z0, x1, z1, rot) => {
        const sw = Math.abs(Math.sin(rot)) > .5, fits = ids.map((id) => { const t = TI[id], ax = sw ? t.hz : t.hx, az = sw ? t.hx : t.hz; return [id, Math.min(o.max || 1.15, (x1 - x0 - 1.4) / (2 * ax), (z1 - z0 - 1.4) / (2 * az))]; }).filter((f) => f[1] >= .8);
        if (!fits.length) return false;
        const [id, s0] = pick(fits), h = rr(o.hmin || .85, o.hmax || 1.2);
        for (let s = s0; s >= .78; s -= .07) if (add(id, (x0 + x1) / 2, (z0 + z1) / 2, rot, { y, s, sy: s * h, pad: 0 })) return true;
        return false;
    };
    if ((o.n ?? 4) === 1 || R() < (o.single ?? .4)) { if (lot(b.x0, b.z0, b.x1, b.z1, -Math.PI / 2)) { scatter(o.extra || { tree: 2, planter: 1.5, bench: 1, bin: 1.5, bike: 1, pot: 1, bush: 1 }, b.x0 + .5, b.z0 + .5, b.x1 - .5, b.z1 - .5, (o.nx ?? 10) + 6, { y }); scatter(LIT, b.x0 + .3, b.z0 + .3, b.x1 - .3, b.z1 - .3, o.nl ?? 14, { y, pad: .03 }); return; } }
    const keep = ids; ids = o.mid || ['shop', 'townhouse', 'shop', 'house2', 'cabin', 'kiosk'];
    const cols = w > 22 ? 2 : 1, rows = d > 22 ? 2 : 1;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
        const x0 = b.x0 + i * w / cols, x1 = x0 + w / cols, z0 = b.z0 + j * d / rows, z1 = z0 + d / rows;
        const rot = o.face ?? (j === rows - 1 ? -Math.PI / 2 : rows > 1 ? Math.PI / 2 : i === 0 ? Math.PI : 0);
        if (!lot(x0, z0, x1, z1, rot)) lot(x0, z0, x1, z1, rot + Math.PI / 2);
    }
    ids = keep;
    scatter(o.extra || { tree: 2, planter: 1.5, bench: 1, bin: 1.5, bike: 1, pot: 1, bush: 1 }, b.x0 + .5, b.z0 + .5, b.x1 - .5, b.z1 - .5, o.nx ?? 10, { y });
    scatter(LIT, b.x0 + .3, b.z0 + .3, b.x1 - .3, b.z1 - .3, o.nl ?? 14, { y, pad: .03 });
}
function houses(C, b, o = {}) {
    const { gr, add, R, pick, rr, wpick, scatter } = C, y = SWY + .005, d = b.z1 - b.z0, mid = (b.z0 + b.z1) / 2;
    gr(b.x0, b.z0, b.x1, b.z1, 0, o.grass || 0x78c850, y);
    for (const [z0, z1, face] of [[b.z0, mid, 1], [mid, b.z1, -1]]) {
        let x = b.x0;
        while (x < b.x1 - 9) {
            const lw = Math.min(b.x1 - x, rr(11, 14)), cx = x + lw / 2, front = face > 0 ? z0 : z1, cz = front + face * (d / 4 + .8);
            const id = wpick(o.types || { house: 4, house2: 3, villa: 1, cabin: 1 }), t = TI[id], rot = face > 0 ? Math.PI / 2 : -Math.PI / 2;
            const s = Math.min(1.05, (lw - 3) / (2 * t.hz), (d / 2 - 4) / (2 * t.hx));
            if (s > .6) add(id, cx - 1.2, cz + face * .8, rot, { y, s, sy: s });
            gr(cx + lw / 2 - 3.6, front, cx + lw / 2 - .8, front + face * 6.5, 5, 0xc9c4b8, y + .006);
            if (R() < .8) add(pick(['car', 'smallcar', 'pickup', 'van', 'sports']), cx + lw / 2 - 2.2, front + face * 3.3, face > 0 ? Math.PI / 2 : -Math.PI / 2, { y, pad: .05 });
            add('mailbox', cx - lw / 2 + 1, front + face * .6, rot, { y });
            if (R() < .5) add('hedge', cx, (face > 0 ? z1 : z0) - face * .7, 0, { y, pad: .05 });
            scatter({ tree: 2, bush: 3, bigtree: 1, doghouse: .6, grill: .8, gnome: 1.4, trampoline: .3, swing: .2, pot: 1, ball: 1.2, chair: 1, bike: .6, stroller: .3, shed: .25, playhouse: .2 }, x + .6, Math.min(z0, z1) + .6, x + lw - .6, Math.max(z0, z1) - .6, 9, { y });
            x += lw;
        }
    }
}
function yard(C, b, o) {
    const { gr, add, scatter, R, wpick, rr, pick } = C, y = SWY + .005, w = b.x1 - b.x0, d = b.z1 - b.z0;
    gr(b.x0, b.z0, b.x1, b.z1, 5, o.k || 0xa8a49a, y);
    if (o.big) buildings(C, { x0: b.x0, z0: b.z0, x1: b.x1, z1: b.z0 + d * .55 }, o.big, { single: .5, mid: o.mid || ['shed', 'cabin', 'shop', 'warehouse'], n: 2, tile: o.k || 0xa8a49a, k: 5, nx: 0, nl: 0, max: 1.1, hmin: .9, hmax: 1.15 });
    const z0 = o.big ? b.z0 + d * .58 : b.z0 + 1;
    if (o.containers) for (let x = b.x0 + 4; x < b.x1 - 4; x += 6.6) for (let z = z0 + 2; z < b.z1 - 2; z += 3) if (R() < .75) { const id = R() < .3 && x < b.x1 - 14 ? 'container2' : 'container'; const st = R() < .4 ? 2 : 1; if (add(id, x + (id === 'container2' ? 3 : 0), z, 0, { y, s: 1, pad: .25 })) { if (st > 1) C.out.objs.push({ ...C.out.objs[C.out.objs.length - 1], y: y + 2.6, c: pick(TI[id].tint) }); } }
    scatter(o.items, b.x0 + .6, z0, b.x1 - .6, b.z1 - .6, o.n || 30, { y, pad: .1 });
    scatter({ barrel: 3, pallet: 3, crate: 3, tires: 2, cone: 2, can: 1, bag: 1, bottle: 1 }, b.x0 + .4, b.z0 + .4, b.x1 - .4, b.z1 - .4, o.small || 40, { y, pad: .05 });
}

function cityModern(def, seed) {
    const C = base(def, seed), G = grid(C, { RW: 10, SW: 3, pitch: 44, road: 0x4e5259 });
    const SWO = { sw: 0xb9b3a7, trees: .7, props: .45, furn: FURN, litter: .55, litterT: LIT, treeT: ['tree', 'tree', 'bigtree'] };
    for (const b of G.blocks) {
        sidewalk(C, G, b, SWO);
        const k = C.wpick({ towers: 24, mid: 22, park: 14, plaza: 10, parking: 9, shops: 12, build: 4, mall: 4, play: 3 });
        if (k === 'towers') buildings(C, b, ['office', 'glasstower', 'skyscraper', 'office', 'hotel'], { single: .55, mid: ['townhouse', 'shop', 'house2'], hmin: .8, hmax: 1.1 });
        else if (k === 'mid') buildings(C, b, ['apartment', 'store', 'apartment', 'church', 'hotel'], { mid: ['townhouse', 'shop', 'house2', 'shop'], single: .5 });
        else if (k === 'park') park(C, b);
        else if (k === 'play') playground(C, b);
        else if (k === 'plaza') plaza(C, b);
        else if (k === 'parking') parking(C, b);
        else if (k === 'shops') buildings(C, b, ['store', 'mall'], { single: .15, mid: ['shop', 'shop', 'townhouse', 'cabin', 'kiosk'], extra: { cafetable: 3, foodstand: 1, bike: 2, planter: 2, tree: 1, hotdog: .5 }, nx: 14 });
        else if (k === 'mall') buildings(C, b, ['mall'], { n: 1, max: 1.0 });
        else yard(C, b, { k: 0xb09a7a, big: ['apartment'], items: { crane: .3, container: 1, cone: 4, pallet: 3, forklift: 1, truck: .6, barrel: 2 }, n: 18 });
    }
    return finish(C, G, { park: .55, traffic: .7, parked: { car: 6, smallcar: 3, taxi: 1, van: 1.5, pickup: 1, sports: .6, police: .4, bus: .5, moto: .8 }, moving: { car: 5, taxi: 2, bus: 1.5, van: 1, truck: .8, police: .4, ambulance: .2 }, litter: LIT, litterRoad: 260, out: 0x5f9a4a });
}
function citySuburb(def, seed) {
    const C = base(def, seed), G = grid(C, { RW: 8, SW: 2.6, pitch: 40, road: 0x55585e });
    const SWO = { sw: 0xc2bba9, trees: .9, props: .3, furn: { bin: 3, hydrant: 2, mailbox: 2, sign: 1.5, bench: 1, bike: 1.5, pot: 1.5, bush: 2, scooter: 1, bollard: .5 }, litter: .35, litterT: LIT, treeT: ['tree', 'bigtree', 'oak', 'pine'], lampStep: 20 };
    for (const b of G.blocks) {
        sidewalk(C, G, b, SWO);
        const k = C.wpick({ houses: 60, park: 10, play: 7, shops: 7, school: 3, church: 3, gas: 4, parking: 2 });
        if (k === 'houses') houses(C, b);
        else if (k === 'park') park(C, b, { trees: { tree: 3, oak: 3, pine: 2, bigtree: 2, bush: 3 } });
        else if (k === 'play') playground(C, b);
        else if (k === 'shops') buildings(C, b, ['store', 'school'], { single: .2, mid: ['shop', 'shop', 'cabin', 'house'], extra: { cafetable: 2, bike: 2, planter: 2, foodstand: 1, cart: 2 }, nx: 14 });
        else if (k === 'school') buildings(C, b, ['school'], { n: 1, max: 1.0, extra: { tree: 3, bench: 2, bike: 4, ball: 3, bikerack: 2 }, nx: 16 });
        else if (k === 'church') buildings(C, b, ['church'], { n: 1, max: 1.05, extra: { tree: 3, bench: 2, bush: 3, pot: 2 }, nx: 12 });
        else if (k === 'gas') buildings(C, b, ['gasstation'], { n: 1, tile: 0x6a6d72, k: 1, extra: { car: 2, cone: 2, vending: 1, cart: 1 }, nx: 6 });
        else parking(C, b, { cars: { car: 5, smallcar: 3, pickup: 2, van: 1.5 } });
    }
    return finish(C, G, { park: .4, traffic: .35, parked: { car: 5, smallcar: 4, pickup: 2, van: 1.5, sports: .4 }, moving: { car: 5, smallcar: 2, pickup: 1, van: 1, bus: .5, garbage: .4, foodtruck: .2 }, litter: LIT, litterRoad: 160, out: 0x6aa84f });
}
function cityIndus(def, seed) {
    const C = base(def, seed), G = grid(C, { RW: 11, SW: 2.4, pitch: 54, road: 0x4a4d52 });
    const SWO = { sw: 0xa9a499, trees: .25, props: .4, furn: { barrel: 3, pallet: 2, crate: 2, cone: 3, sign: 1.5, bin: 1.5, hydrant: 1.5, bollard: 2, tires: 1, bike: .5 }, litter: .4, litterT: { can: 3, bag: 3, bottle: 2, cone: 2, cup: 1 }, treeT: ['tree'], lampStep: 18 };
    for (const b of G.blocks) {
        sidewalk(C, G, b, SWO);
        const k = C.wpick({ ware: 26, fact: 20, cont: 18, depot: 12, silo: 10, scrap: 8, build: 4, office: 3 });
        if (k === 'ware') yard(C, b, { big: ['warehouse', 'bigware'], items: { forklift: 2, truck: 1, pallet: 4, crate: 3, barrel: 3, container: 1, van: .5 }, n: 24 });
        else if (k === 'fact') yard(C, b, { big: ['factory', 'factory', 'bigware'], items: { barrel: 4, tires: 2, forklift: 1, truck: .8, pallet: 3, watertower: .3 }, n: 22 });
        else if (k === 'cont') yard(C, b, { containers: 1, k: 0x9a968c, items: { forklift: 1.5, truck: 1, barrel: 2, portcrane: .2 }, n: 10, small: 24 });
        else if (k === 'depot') { parking(C, b, { cars: { truck: 4, garbage: 1, van: 2, pickup: 1.5, firetruck: .4 }, fill: .55, asph: 0x4e5156 }); }
        else if (k === 'silo') yard(C, b, { big: ['silo', 'watertower', 'silo'], items: { silo: 1.5, barrel: 4, pallet: 2, tires: 1, forklift: 1 }, n: 16 });
        else if (k === 'scrap') yard(C, b, { k: 0x8a7a64, items: { tires: 6, barrel: 4, smallcar: 2, car: 1.5, crate: 3, pallet: 3, container: 1, shed: .5 }, n: 50, small: 60 });
        else if (k === 'build') yard(C, b, { k: 0xb09a7a, items: { crane: .5, cone: 5, pallet: 3, container: 1, forklift: 1, barrel: 2, truck: .5 }, n: 26 });
        else buildings(C, b, ['apartment', 'office'], { mid: ['shop', 'cabin', 'shed', 'townhouse'], tile: 0xb0aca2 });
    }
    return finish(C, G, { park: .5, traffic: .6, parked: { truck: 3, van: 3, pickup: 2.5, car: 3, smallcar: 2, forklift: 1, garbage: .5 }, moving: { truck: 4, van: 2, pickup: 1, car: 2, garbage: .6 }, litter: { can: 3, bag: 3, bottle: 2, cone: 1, tires: .5 }, litterRoad: 220, paint: 0xffd23f, out: 0x8a8a6a });
}
function cityDowntown(def, seed) {
    const C = base(def, seed), G = grid(C, { RW: 8.5, SW: 3.6, pitch: 35, road: 0x45484f });
    const SWO = { sw: 0xb3aa9b, trees: .45, props: .65, furn: { ...FURN, newsbox: 3, phonebooth: 1, vending: 1.2, hotdog: .6, streetclock: .5, kiosk: .3 }, litter: .8, litterT: LIT, lampStep: 13 };
    for (const b of G.blocks) {
        sidewalk(C, G, b, SWO);
        const k = C.wpick({ towers: 34, apt: 26, plaza: 10, shops: 14, park: 5, church: 3, parking: 4, mega: 4 });
        if (k === 'towers') buildings(C, b, ['skyscraper', 'glasstower', 'office', 'office'], { single: .55, mid: ['townhouse', 'shop', 'townhouse', 'kiosk'], hmin: .9, hmax: 1.25, nx: 6 });
        else if (k === 'mega') buildings(C, b, ['megatower'], { n: 1, max: 1.0 });
        else if (k === 'apt') buildings(C, b, ['apartment', 'hotel', 'office'], { single: .35, mid: ['townhouse', 'townhouse', 'shop', 'house2'], hmin: .9, hmax: 1.3 });
        else if (k === 'plaza') plaza(C, b, { tile: 0xd6c6aa });
        else if (k === 'shops') buildings(C, b, ['store'], { single: .15, mid: ['shop', 'townhouse', 'kiosk', 'shop'], extra: { cafetable: 3, newsbox: 2, foodstand: 1, hotdog: 1, bike: 2, vending: 1 }, nx: 16 });
        else if (k === 'park') park(C, b, { trees: { tree: 3, bigtree: 2, bush: 3 } });
        else if (k === 'church') buildings(C, b, ['church'], { n: 1 });
        else parking(C, b, { cars: { taxi: 3, car: 5, smallcar: 2, sports: 1, van: 1, police: .5 } });
    }
    return finish(C, G, { park: .7, traffic: .9, parked: { taxi: 4, car: 5, smallcar: 2, van: 1.5, police: .6, moto: 1.5, bus: .6, foodtruck: .4 }, moving: { taxi: 5, car: 4, bus: 2, police: .6, ambulance: .4, van: 1, truck: .5, tram: .4 }, litter: LIT, litterRoad: 300, paint: 0xf4e8a0, out: 0x50604a });
}
function cityCoast(def, seed) {
    const C = base(def, seed), { H, gr, add, scatter, R, rr, pick } = C, ZB = 54;
    const G = grid(C, { RW: 9, SW: 3, pitch: 42, road: 0x50545a, z1: ZB });
    const SWO = { sw: 0xd2c6ad, trees: .8, props: .45, furn: { ...FURN, cafetable: 1, surfboard: .5, cooler: .5 }, litter: .5, litterT: { ...LIT, bucket: .5 }, treeT: ['palm', 'palm', 'tree'] };
    for (const b of G.blocks) {
        sidewalk(C, G, b, SWO);
        const k = C.wpick({ hotel: 24, villas: 18, shops: 16, plaza: 10, park: 10, apt: 12, parking: 6, play: 4 });
        if (k === 'hotel') buildings(C, b, ['hotel', 'hotel', 'apartment'], { single: .6, mid: ['villa', 'shop', 'house2'], tile: 0xe8dcc0, extra: { palm: 3, cafetable: 2, planter: 2, umbrella: 1, deckchair: 2 }, nx: 14 });
        else if (k === 'villas') houses(C, b, { types: { villa: 4, house: 2, house2: 2 }, grass: 0x84cc5a });
        else if (k === 'shops') buildings(C, b, ['store'], { single: .15, mid: ['shop', 'shop', 'kiosk', 'cabin'], tile: 0xe8dcc0, extra: { cafetable: 3, surfboard: 2, cooler: 1, bike: 2, foodstand: 1, palm: 1 }, nx: 16 });
        else if (k === 'plaza') plaza(C, b, { tile: 0xeadcc0 });
        else if (k === 'park') park(C, b, { trees: { palm: 4, tree: 2, bush: 3 } });
        else if (k === 'apt') buildings(C, b, ['apartment', 'hotel'], { mid: ['townhouse', 'villa', 'shop'], tile: 0xe8dcc0 });
        else if (k === 'play') playground(C, b);
        else parking(C, b);
    }
    const zP = ZB + G.RW / 2 + 1, zS = zP + 5, zW = H - 26, xP = 28;
    gr(-H, zP - 1, H, zP + 4, 7, 0xb98a5a, SWY);
    for (let x = -H + 4; x < H - 4; x += 12) add(R() < .5 ? 'palm' : 'lamp', x, zP + 1.5, -Math.PI / 2, { y: SWY });
    for (let x = -H + 8; x < H - 6; x += rr(4, 8)) add(C.wpick({ bench: 3, bin: 2, cafetable: 1.5, hotdog: .7, balloons: .5, bike: 1, surfboard: .8 }), x, zP + 3, -Math.PI / 2, { y: SWY });
    gr(-H, zS, xP, zW, 3, 0xf0d9a0, .02);
    gr(-H, zW, xP, H, 4, 0x3fb2d6, .0);
    gr(xP, zS, H, zW + 6, 5, 0xb6b2a8, SWY);
    gr(xP, zW + 6, H, H, 4, 0x2f9cc4, .0);
    scatter({ umbrella: 5, towel: 6, deckchair: 5, ball: 3, bucket: 4, surfboard: 2, cooler: 2, lifeguard: .4, palm: .8, foodstand: .4, kiosk: .2, can: 2, cup: 2, bottle: 1 }, -H + 2, zS + 1, xP - 2, zW - 1, 480, { y: .02, pad: .15 });
    scatter({ boat: 5, motorboat: 3, yacht: 1, ball: 2 }, -H + 4, zW + 2, xP - 4, H - 3, 20, { y: 0, pad: 1.5 });
    for (let x = xP + 10; x < H - 10; x += 26) add('portcrane', x, zW + 2, Math.PI / 2, { y: SWY, pad: .5 });
    add('ship', (xP + H) / 2 + 4, H - 6.5, 0, { y: 0, force: true });
    add('lighthouse', H - 8, zS + 8, 0, { y: SWY });
    for (let x = xP + 4; x < H - 18; x += 6.6) for (let z = zS + 4; z < zW - 6; z += 3) if (R() < .6) add(R() < .25 ? 'container2' : 'container', x, z, 0, { y: SWY, pad: .3 });
    scatter({ forklift: 3, truck: 2, barrel: 6, pallet: 6, crate: 6, bollard: 4, cone: 3, tires: 2 }, xP + 1, zS + 1, H - 2, zW + 5, 90, { y: SWY });
    scatter({ boat: 4, motorboat: 3 }, xP + 2, zW + 7, H - 3, H - 14, 8, { y: 0, pad: 1 });
    G.merged = [[-H, zP - 2, H, H]];
    return finish(C, G, { park: .5, traffic: .6, parked: { car: 5, smallcar: 3, sports: 1, van: 1, pickup: 1, moto: 1.2, taxi: .6 }, moving: { car: 5, bus: 1, taxi: 1, van: 1, foodtruck: .4, sports: .5 }, litter: { ...LIT, bucket: .6 }, litterRoad: 200, out: 0x2f9cc4, outK: 4 });
}
function cityFun(def, seed) {
    const C = base(def, seed), { gr, add, scatter, R, rr, pick } = C;
    const G = grid(C, { RW: 10, SW: 3.2, pitch: 46, road: 0x3e4048 });
    const SWO = { sw: 0xb8a9c9, trees: .5, props: .55, furn: { ...FURN, neonsign: 1.5, balloons: 1, hotdog: 1, foodstand: .5, vending: 1 }, litter: .8, litterT: { ...LIT, ball: 1 }, lampStep: 14 };
    const n = G.xs.length - 1, i0 = Math.floor(n / 2) - 1, j0 = Math.floor((G.zs.length - 1) / 2) - 1;
    const bA = G.blocks.find((b) => b.i === i0 && b.j === j0), bB = G.blocks.find((b) => b.i === i0 + 2 && b.j === j0 + 2) || G.blocks.find((b) => b.i === i0 + 1 && b.j === j0 + 1);
    const P = { x0: bA.x0, z0: bA.z0, x1: bB.x1, z1: bB.z1 };
    for (const b of G.blocks) {
        if (b.x0 >= P.x0 - 1 && b.x1 <= P.x1 + 1 && b.z0 >= P.z0 - 1 && b.z1 <= P.z1 + 1) continue;
        sidewalk(C, G, b, SWO);
        const k = C.wpick({ casino: 16, arcade: 16, hotel: 14, parking: 12, plaza: 12, food: 12, park: 6, arena: 4, play: 4 });
        if (k === 'casino') buildings(C, b, ['casino', 'arcade'], { single: .6, mid: ['arcade', 'shop', 'kiosk'], tile: 0x3a3048, extra: { neonsign: 3, balloons: 1, cafetable: 1, vending: 1 }, nx: 10 });
        else if (k === 'arcade') buildings(C, b, ['arcade', 'store'], { single: .2, mid: ['arcade', 'shop', 'shop', 'kiosk'], tile: 0x3a3048, extra: { neonsign: 3, vending: 2, hotdog: 1, foodstand: 1 }, nx: 12 });
        else if (k === 'hotel') buildings(C, b, ['hotel', 'glasstower', 'casino'], { single: .7, mid: ['arcade', 'shop'], tile: 0x3a3048 });
        else if (k === 'parking') parking(C, b, { asph: 0x3a3c44 });
        else if (k === 'plaza') plaza(C, b, { tile: 0x6a5a80 });
        else if (k === 'food') buildings(C, b, ['store'], { single: 0, mid: ['kiosk', 'shop', 'cabin'], tile: 0x6a5a80, extra: { foodtruck: 2, foodstand: 3, hotdog: 2, cafetable: 4, balloons: 1, neonsign: 1 }, nx: 22 });
        else if (k === 'arena') buildings(C, b, ['arena'], { n: 1, max: 1.0, tile: 0x5a4a70 });
        else if (k === 'play') playground(C, b);
        else park(C, b, { grass: 0x4a9a50 });
    }
    const y = SWY + .005;
    gr(P.x0 - G.SW, P.z0 - G.SW, P.x1 + G.SW, P.z1 + G.SW, 2, 0xb8a9c9, SWY);
    gr(P.x0, P.z0, P.x1, P.z1, 9, 0x8a6aa8, y);
    const cx = (P.x0 + P.x1) / 2, cz = (P.z0 + P.z1) / 2, w = P.x1 - P.x0, d = P.z1 - P.z0;
    gr(cx - 2, P.z0, cx + 2, P.z1, 10, 0xe8c87a, y + .005); gr(P.x0, cz - 2, P.x1, cz + 2, 10, 0xe8c87a, y + .005);
    add('ferris', P.x0 + w * .25, P.z0 + d * .25, 0, { y, force: true, s: 1.25 });
    add('coaster', P.x0 + w * .72, P.z0 + d * .27, 0, { y, force: true });
    add('circus', P.x0 + w * .27, P.z0 + d * .74, 0, { y, force: true });
    add('bumper', P.x0 + w * .74, P.z0 + d * .74, 0, { y, force: true });
    add('carousel', cx, cz, 0, { y, force: true, s: 1.2 });
    scatter({ carousel: 1, swingride: 1.2, ferris: .2 }, P.x0 + 6, P.z0 + 6, P.x1 - 6, P.z1 - 6, 5, { y, pad: 1 });
    scatter({ foodstand: 4, hotdog: 4, balloons: 4, kiosk: 2, foodtruck: 1.5, neonsign: 2, cafetable: 3, bench: 4, bin: 4, lamp: 3, palm: 2, planter: 2, vending: 2, statue: .5, fountain: .5 }, P.x0 + 1, P.z0 + 1, P.x1 - 1, P.z1 - 1, 120, { y });
    scatter({ ball: 4, cup: 4, can: 3, bag: 2, bottle: 2, pigeon: 1, chair: 2, stroller: 1 }, P.x0 + .5, P.z0 + .5, P.x1 - .5, P.z1 - .5, 260, { y, pad: .05 });
    G.merged = [[P.x0 - G.SW, P.z0 - G.SW, P.x1 + G.SW, P.z1 + G.SW]];
    return finish(C, G, { park: .6, traffic: .6, parked: { car: 5, taxi: 2, sports: 1.5, van: 1, foodtruck: .8, moto: 1, police: .3 }, moving: { taxi: 4, car: 4, bus: 1.5, foodtruck: .5, police: .5 }, litter: { ...LIT, ball: 1.5 }, litterRoad: 260, paint: 0xff9df0, out: 0x2c2a3a });
}

const env = (o) => ({ sun: o.sun, sunC: o.sunC, sky: o.sky, gnd: o.gnd, fog: o.fog, night: o.night || 0, shadow: o.shadow ?? .32, exp: o.exp ?? 1 });
const nrm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
export const CITIES = [
    { id: 'modern', name: 'Modern City', desc: 'Gratte-ciel, parcs et grandes avenues', H: 150, gen: cityModern, env: env({ sun: nrm([.45, .85, .35]), sunC: [1.05, 1, .92], sky: [.55, .66, .82], gnd: [.34, .33, .3], fog: [.66, .8, .93] }) },
    { id: 'suburbia', name: 'Suburbia', desc: 'Maisons, jardins et rues calmes', H: 146, gen: citySuburb, env: env({ sun: nrm([-.55, .7, .45]), sunC: [1.12, .98, .82], sky: [.6, .66, .78], gnd: [.38, .34, .28], fog: [.88, .86, .8] }) },
    { id: 'industrial', name: 'Industrial Zone', desc: 'Usines, entrepôts et conteneurs', H: 156, gen: cityIndus, env: env({ sun: nrm([.3, .8, -.5]), sunC: [.95, .93, .9], sky: [.6, .62, .66], gnd: [.36, .35, .33], fog: [.72, .72, .7], shadow: .24 }) },
    { id: 'downtown', name: 'Downtown', desc: 'Centre dense au coucher du soleil', H: 138, gen: cityDowntown, env: env({ sun: nrm([-.7, .5, .35]), sunC: [1.25, .9, .6], sky: [.55, .5, .62], gnd: [.36, .3, .26], fog: [.95, .72, .55], night: .25 }) },
    { id: 'coastal', name: 'Coastal City', desc: 'Plage, port et front de mer', H: 150, gen: cityCoast, env: env({ sun: nrm([.35, .9, .2]), sunC: [1.08, 1.04, .96], sky: [.55, .7, .86], gnd: [.4, .37, .3], fog: [.7, .86, .96] }) },
    { id: 'fun', name: 'Entertainment City', desc: 'Manèges, casinos et néons', H: 150, gen: cityFun, env: env({ sun: nrm([.4, .65, .55]), sunC: [.78, .72, 1], sky: [.42, .4, .64], gnd: [.28, .22, .32], fog: [.2, .14, .3], night: 1, shadow: .2, exp: 1.12 }) },
];
export function buildCity(id, seed) { const d = CITIES.find((c) => c.id === id) || CITIES[0]; return d.gen(d, seed); }
export function previewCity() {
    const g = [[-80, -80, 80, 80, 0, 9, 0x2a2540]];
    for (let i = -4; i <= 4; i++) for (let j = -3; j <= 3; j++) if ((i + j) & 1) g.push([i * 4 - 2, j * 4 - 2, i * 4 + 2, j * 4 + 2, .004, 9, 0x332d4d]);
    return { id: 'preview', name: 'Aperçu', H: 30, env: { sun: [.36, .8, .48], sunC: [.75, .7, .95], sky: [.5, .46, .72], gnd: [.26, .22, .34], fog: [.09, .06, .18], night: .7, shadow: .25, exp: 1 }, ground: g, objs: [], nav: null, spawns: [[0, 0]] };
}
