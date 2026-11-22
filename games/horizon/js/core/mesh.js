import { hash } from './world.js';
import { FIX } from './plane.js';

const TAU = 6.283185;
const tk = (c) => (typeof c === 'number' ? [-c, 0, 0] : c);
const hx = (h) => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];

function builder() {
    const v = [], ix = []; let n = 0;
    return {
        poly(ps, col) {
            col = tk(col);
            let x = 0, y = 0, z = 0;
            for (let i = 0; i < ps.length; i++) {
                const a = ps[i], b = ps[(i + 1) % ps.length];
                x += (a[1] - b[1]) * (a[2] + b[2]); y += (a[2] - b[2]) * (a[0] + b[0]); z += (a[0] - b[0]) * (a[1] + b[1]);
            }
            const l = Math.hypot(x, y, z);
            if (l < 1e-12) return;
            x /= l; y /= l; z /= l;
            for (const p of ps) v.push(p[0], p[1], p[2], x, y, z, col[0], col[1], col[2]);
            for (let i = 1; i < ps.length - 1; i++) ix.push(n, n + i, n + i + 1);
            n += ps.length;
        },
        done: () => ({ v: new Float32Array(v), i: new Uint32Array(ix) }),
    };
}

function lathe(B, prof, sides, col, o = {}) {
    const cx = o.cx || 0, cz = o.cz || 0, j = o.j || 0, sd = o.sd || 0, sx = o.sx || 1, sz = o.sz || 1;
    const rad = (i, k) => prof[i][0] * (1 + j * ((hash(i * 31 + (k % sides) * 7 + sd, 55) & 255) / 127.5 - 1));
    const pt = (i, k) => { const a = TAU * k / sides, r = rad(i, k); return [cx + Math.cos(a) * r * sx, prof[i][1], cz + Math.sin(a) * r * sz]; };
    for (let i = 0; i < prof.length - 1; i++) {
        const c = typeof col === 'function' ? col(i) : col;
        for (let k = 0; k < sides; k++) {
            const a = pt(i, k), b = pt(i, k + 1), d = pt(i + 1, k + 1), e = pt(i + 1, k);
            if (prof[i + 1][0] === 0) B.poly([a, b, d], c);
            else if (prof[i][0] === 0) B.poly([a, d, e], c);
            else B.poly([a, b, d, e], c);
        }
    }
}

const ell = (cy, rx, ry, n = 4) => {
    const p = [];
    for (let i = 0; i <= n; i++) { const t = -1.5708 + 3.1416 * i / n; p.push([Math.max(0, rx * Math.cos(t)) * (i === 0 || i === n ? 0 : 1), cy + ry * Math.sin(t)]); }
    return p;
};

function box(B, x0, y0, z0, x1, y1, z1, col) {
    const P = (a, b, c) => [a ? x1 : x0, b ? y1 : y0, c ? z1 : z0];
    B.poly([P(0, 0, 0), P(1, 0, 0), P(1, 0, 1), P(0, 0, 1)], col);
    B.poly([P(0, 1, 0), P(1, 1, 0), P(1, 1, 1), P(0, 1, 1)], col);
    B.poly([P(0, 0, 0), P(1, 0, 0), P(1, 1, 0), P(0, 1, 0)], col);
    B.poly([P(0, 0, 1), P(1, 0, 1), P(1, 1, 1), P(0, 1, 1)], col);
    B.poly([P(0, 0, 0), P(0, 0, 1), P(0, 1, 1), P(0, 1, 0)], col);
    B.poly([P(1, 0, 0), P(1, 0, 1), P(1, 1, 1), P(1, 1, 0)], col);
}

function beam(B, a, b, t, col) {
    let dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
    let ux = dy * 0 - dz * 1, uy = dz * 0 - dx * 0, uz = dx * 1 - dy * 0;
    if (Math.hypot(ux, uy, uz) < .01) { ux = 1; uy = 0; uz = 0; }
    const ul = Math.hypot(ux, uy, uz); ux /= ul; uy /= ul; uz /= ul;
    const vx = dy * uz - dz * uy, vy = dz * ux - dx * uz, vz = dx * uy - dy * ux;
    const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => [(p * ux + q * vx) * t, (p * uy + q * vy) * t, (p * uz + q * vz) * t]);
    for (let i = 0; i < 4; i++) {
        const m = c[i], n = c[(i + 1) % 4];
        B.poly([[a[0] + m[0], a[1] + m[1], a[2] + m[2]], [a[0] + n[0], a[1] + n[1], a[2] + n[2]], [b[0] + n[0], b[1] + n[1], b[2] + n[2]], [b[0] + m[0], b[1] + m[1], b[2] + m[2]]], col);
    }
}

function facade(B, n, y0, st, th, col) {
    for (let i = 0; i < n; i++) {
        const a = y0 + i * st, b = a + th, e = .506, f = .43;
        B.poly([[-f, a, -e], [f, a, -e], [f, b, -e], [-f, b, -e]], col);
        B.poly([[-f, a, e], [f, a, e], [f, b, e], [-f, b, e]], col);
        B.poly([[-e, a, -f], [-e, a, f], [-e, b, f], [-e, b, -f]], col);
        B.poly([[e, a, -f], [e, a, f], [e, b, f], [e, b, -f]], col);
    }
}

const WIN = [.2, .27, .38];

function mk(fn) { const B = builder(); fn(B); return B.done(); }

export function decorData() {
    const D = {};
    D.pine = mk((B) => {
        lathe(B, [[.06, 0], [.045, .22]], 6, [.36, .25, .15]);
        [[.12, .45, .5, .78], [.32, .64, .4, .9], [.52, .82, .3, 1], [.7, 1, .2, 1.12]].forEach(([y0, y1, r, c], i) => lathe(B, [[r, y0], [r * .42, y1], [0, y1 + .03]], 8, c, { j: .07, sd: i * 5 }));
    });
    D.round = mk((B) => {
        lathe(B, [[.07, 0], [.05, .5]], 6, [.36, .25, .15]);
        lathe(B, ell(.64, .5, .3, 5), 8, (i) => .78 + i * .06, { j: .08, sd: 3 });
        lathe(B, ell(.8, .34, .2, 4), 7, 1.15, { cx: -.06, cz: .05, j: .08, sd: 9 });
    });
    D.bldg = mk((B) => { box(B, -.5, 0, -.5, .5, 1, .5, 1); facade(B, 7, .08, .125, .06, WIN); });
    D.tower = mk((B) => { box(B, -.5, 0, -.5, .5, 1, .5, 1); facade(B, 18, .05, .05, .03, WIN); });
    D.roof = mk((B) => box(B, -.5, 0, -.5, .5, 1, .5, .8));
    D.ant = mk((B) => box(B, -.5, 0, -.5, .5, 1, .5, [.3, .32, .36]));
    D.hw = mk((B) => {
        box(B, -.5, 0, -.5, .5, 1, .5, 1);
        const c = [.95, .82, .45];
        for (const z of [-.502, .502]) for (const x of [-.25, .25]) B.poly([[x - .09, .5, z], [x + .09, .5, z], [x + .09, .78, z], [x - .09, .78, z]], c);
        for (const x of [-.502, .502]) { for (const z of [-.2]) B.poly([[x, .5, z - .1], [x, .5, z + .1], [x, .78, z + .1], [x, .78, z - .1]], c); B.poly([[x, 0, .12], [x, 0, .3], [x, .5, .3], [x, .5, .12]], [.35, .24, .17]); }
    });
    D.hr = mk((B) => {
        const w = .62, z = .56;
        B.poly([[-w, 0, -z], [-w, 0, z], [0, 1, z], [0, 1, -z]], 1);
        B.poly([[w, 0, -z], [w, 0, z], [0, 1, z], [0, 1, -z]], .78);
        box(B, .18, .5, .1, .34, 1.15, .26, [.5, .28, .22]);
    });
    D.hg = mk((B) => {
        B.poly([[-.5, 0, -.5], [.5, 0, -.5], [0, 1, -.5]], .9);
        B.poly([[-.5, 0, .5], [.5, 0, .5], [0, 1, .5]], .9);
    });
    D.rock = mk((B) => {
        lathe(B, [[.5, 0], [.48, .3], [.34, .75], [.12, 1], [0, 1.02]], 7, (i) => 1 - i * .06, { j: .3, sd: 1 });
        lathe(B, [[.3, 0], [.28, .25], [.14, .55], [0, .6]], 6, .82, { cx: .4, cz: .15, j: .25, sd: 7 });
    });
    D.hill = mk((B) => lathe(B, [[.5, 0], [.4, .28], [.28, .55], [.14, .8], [0, 1]], 10, (i) => 1.08 - i * .08, { j: .1, sd: 2 }));
    D.snow = mk((B) => lathe(B, [[.215, .66], [.15, .8], [.07, .91], [0, 1.005]], 10, [.96, .97, 1]));
    D.silo = mk((B) => lathe(B, [[.5, 0], [.5, .8], [.44, .86], [.28, .94], [0, 1]], 10, (i) => (i < 2 ? 1 : .86)));
    D.mesa = mk((B) => lathe(B, [[.5, 0], [.47, .2], [.44, .4], [.42, .6], [.4, .8], [.38, .96], [0, .96]], 10, (i) => [1, .86, 1.06, .9, 1, 1.15][i], { j: .05, sd: 4 }));
    D.pylon = mk((B) => {
        const c = [.3, .32, .36], r = 1.75;
        for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) beam(B, [sx * r, 0, sz * r], [sx * .35, 20, sz * .35], .12, c);
        for (const y of [6, 11, 15.5]) {
            const s = r * (1 - y / 22);
            beam(B, [-s, y, -s], [s, y, -s], .06, c); beam(B, [-s, y, s], [s, y, s], .06, c); beam(B, [-s, y, -s], [-s, y, s], .06, c); beam(B, [s, y, -s], [s, y, s], .06, c);
            beam(B, [-s, y, -s], [s, y + 4, -s], .05, c); beam(B, [s, y, s], [-s, y + 4, s], .05, c);
        }
        beam(B, [-6, 20, 0], [6, 20, 0], .15, c); beam(B, [-4.5, 23.2, 0], [4.5, 23.2, 0], .13, c);
        beam(B, [-.3, 20, 0], [-.3, 24, 0], .12, c);
    });
    D.tur = mk((B) => {
        lathe(B, [[1.5, 0], [.8, 48]], 8, [.94, .95, .97]);
        box(B, -.9, 48, -1.5, .9, 50.2, 2.4, [.9, .92, .95]);
        lathe(B, [[0, 50], [.9, 50], [.9, 50.3]], 8, [.8, .82, .86]);
    });
    D.rotor = mk((B) => {
        for (let i = 0; i < 3; i++) {
            const a = i * 2.0944, c = Math.cos(a), s = Math.sin(a), q = (r, w) => [r * -s + w * c, r * c + w * s, 2.6];
            B.poly([q(1.2, 0), q(1.6, .9), q(18, .25), q(18, -.1)], [.95, .96, .98]);
        }
        box(B, -.9, -.9, 1.4, .9, .9, 3.4, [.85, .87, .9]);
    });
    D.cloud = mk((B) => {
        const W = [.97, .98, 1];
        lathe(B, ell(.5, .5, .34, 5), 9, W, { j: .06, sd: 1 });
        lathe(B, ell(.52, .3, .3, 4), 8, W, { cx: -.3, cz: .05, j: .06, sd: 2 });
        lathe(B, ell(.52, .32, .28, 4), 8, W, { cx: .3, cz: -.05, j: .06, sd: 3 });
        lathe(B, ell(.7, .26, .24, 4), 7, W, { cx: .05, cz: .04, j: .06, sd: 4 });
    });
    D.far = mk((B) => B.poly([[-6000, -.06, 300], [6000, -.06, 300], [6000, -.06, 6000], [-6000, -.06, 6000]], 1));
    D.disc = mk((B) => lathe(B, [[1, 0], [0, 0]], 14, [0, 0, 0]));
    D.cube = mk((B) => box(B, -.5, -.5, -.5, .5, .5, .5, [1, 1, 1]));
    D.flame = mk((B) => lathe(B, [[0, 0], [.5, -.02], [.3, -.5], [0, -1.2]], 6, 1));
    D.blade = mk((B) => B.poly([[-1, -.05, 0], [1, -.05, 0], [1, .05, 0], [-1, .05, 0]], [.1, .1, .12]));
    D.pdisc = mk((B) => lathe(B, [[1, 0], [0, 0]], 14, [1, 1, 1]));
    return D;
}

export function terrainData(L) {
    const g = builder(), P = 60, X = 900;
    for (let z = 0; z < L; z += P) {
        g.poly([[-X, 0, z], [X, 0, z], [X, 0, z + P / 2], [-X, 0, z + P / 2]], 1);
        g.poly([[-X, 0, z + P / 2], [X, 0, z + P / 2], [X, 0, z + P], [-X, 0, z + P]], .9);
    }
    g.poly([[-5.9, .04, 0], [5.9, .04, 0], [5.9, .04, L], [-5.9, .04, L]], 1.22);
    return g.done();
}

export function roadData(L) {
    const r = builder(), R = 4.5, e = .35;
    for (let z = 0; z < L; z += 16) {
        r.poly([[-R, .08, z], [R, .08, z], [R, .08, z + 8], [-R, .08, z + 8]], 1);
        r.poly([[-R, .08, z + 8], [R, .08, z + 8], [R, .08, z + 16], [-R, .08, z + 16]], .94);
    }
    for (let z = 0; z < L; z += 8) {
        const c1 = (z / 8) & 1 ? [.92, .93, .95] : [.86, .2, .24];
        for (const s of [-1, 1]) {
            const a = s * R, b = s * (R - e);
            r.poly([[a, .12, z], [b, .12, z], [b, .12, z + 8], [a, .12, z + 8]], c1);
        }
        r.poly([[-.14, .12, z], [.14, .12, z], [.14, .12, z + 4], [-.14, .12, z + 4]], [.92, .93, .95]);
    }
    return r.done();
}

export function ridgeData() {
    const r = builder(), P = 628, W = P * 5, S = 16 * 5;
    for (const [zz, base, f1, f2, c, k] of [[1000, 120, 1, 3, 1, 1], [820, 60, 2, 5, 2, .84]]) {
        const h = (x) => base * (.55 + .3 * Math.sin(x * TAU * f1 / P + c) + .15 * Math.sin(x * TAU * f2 / P + c * 2));
        for (let i = 0; i < S; i++) {
            const x0 = -W / 2 + i * (W / S), x1 = x0 + W / S;
            r.poly([[x0, 0, zz], [x1, 0, zz], [x1, h(x1), zz], [x0, h(x0), zz]], k);
        }
    }
    return r.done();
}

export function planeData(m) {
    const B = Array.from({ length: 6 }, builder);
    for (const f of m.f) {
        const p = f.p, ps = [];
        for (let i = 0; i < p.length; i += 3) ps.push([p[i], p[i + 1], p[i + 2]]);
        B[f.c].poly(ps, f.c < 3 ? 1 : hx(FIX[f.c]));
    }
    return B.map((b) => b.done());
}
