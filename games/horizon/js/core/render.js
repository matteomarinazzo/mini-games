import { createGL, createCamera } from './gl.js';
import { biomeAt, biomeStart, palette, itemAt, BANDS, CLOUD_CELL, cloudAt } from './world.js';
import { decorData, terrainData, roadData, ridgeData, planeData } from './mesh.js';

const D = 9, ZN = .6, TERR = 720, ROADL = 656;
const f3 = (a) => a.map((c) => c.map((x) => x / 255));
const TREE = f3([[40, 112, 52], [52, 128, 60], [30, 92, 60], [76, 132, 48]]), LEAF = f3([[62, 140, 62], [96, 150, 56], [46, 118, 70], [120, 150, 60]]);
const WALL = f3([[205, 198, 188], [176, 182, 190], [150, 160, 172], [196, 170, 140], [160, 140, 130]]), ROOF = f3([[168, 64, 52], [120, 70, 56], [70, 80, 96], [150, 90, 60]]);
const ROCK = f3([[132, 128, 122], [150, 134, 116], [116, 118, 126]]), HILL = f3([[110, 124, 96], [132, 120, 100], [100, 114, 124]]), MESA = f3([[196, 124, 82], [178, 110, 76]]);
const METAL = f3([[204, 208, 214], [182, 192, 204]]);
const A = { h: 0, s: 0, l: 0 }, B = { h: 0, s: 0, l: 0 }, it = { on: false, s: 0, X: 0, w: 0, h: 0, d: 0, kind: 0, v: 0, u: 0 }, cl = { on: false, s: 0, X: 0, Y: 0, w: 0, h: 0, d: 0 };
const HOR = new Float32Array(3), ZEN = new Float32Array(3), GRD = new Float32Array(3), RD = new Float32Array(3), RG = new Float32Array(3), BODY = new Float32Array(3), BODY2 = new Float32Array(3);
const M16 = new Float32Array(16), NS = new Float32Array(3), CAM = createCamera(), ORG = new Float32Array([1, .55, .15]), YEL = new Float32Array([1, .95, .65]), WH = new Float32Array([1, 1, 1]);
const SH = new Float32Array(5 * 400);
let G = null, cv, W = 0, H = 0, ME = {}, TE, RO, RI, FA, pitchS = 0, pitchC = .15, lastT = 0, shN = 0;
const skin = { m: null, pal: null, parts: null, c: [WH, WH, WH] };

const pick = (a, v) => a[Math.min(a.length - 1, (v * a.length) | 0)];
const hex = (h) => new Float32Array([parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255]);

function rgb(h, s, l, o) {
    h = ((h % 360) + 360) % 360; s = Math.max(0, Math.min(100, s)) / 100; l = Math.max(0, Math.min(100, l)) / 100;
    const a = s * Math.min(l, 1 - l), f = (n) => { const k = (n + h / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
    o[0] = f(0); o[1] = f(8); o[2] = f(4);
}

function colors(x) {
    const i = biomeAt(x), end = biomeStart(i + 1);
    let t = (x - (end - 90)) / 90;
    t = t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);
    palette(i, A); palette(i + 1, B);
    let dh = B.h - A.h; if (dh > 180) dh -= 360; else if (dh < -180) dh += 360;
    const h = A.h + dh * t, s = A.s + (B.s - A.s) * t, l = A.l + (B.l - A.l) * t;
    rgb(h + 24, s - 8, Math.min(86, l + 16), HOR); rgb(h, s, Math.max(18, l - 34), ZEN); rgb(h + 100, s - 10, l - 14, GRD); rgb(h, 12, 27, RD);
    rgb(h + 30, s - 10, l - 6, RG);
    for (let j = 0; j < 3; j++) RG[j] = RG[j] * .6 + HOR[j] * .4;
}

const tint = (c, o = BODY) => { for (let j = 0; j < 3; j++) o[j] = c[j] * .88 + GRD[j] * .12; return o; };

function put(mesh, sx, sy, sz, tx, ty, tz, body) {
    M16.fill(0); M16[15] = 1;
    M16[0] = sx; M16[5] = sy; M16[10] = sz; M16[12] = tx; M16[13] = ty; M16[14] = tz;
    NS[0] = 1 / (sx * sx); NS[1] = 1 / (sy * sy); NS[2] = 1 / (sz * sz);
    G.draw(mesh, M16, body, NS);
}

function basis(r, u, f, p) {
    M16.set([r[0], r[1], r[2], 0, u[0], u[1], u[2], 0, f[0], f[1], f[2], 0, p[0], p[1], p[2], 1]);
}

export function init(canvas) {
    cv = canvas;
    G = createGL(canvas);
    if (!G) return false;
    const d = decorData();
    for (const k of Object.keys(d)) ME[k] = G.mesh(d[k]);
    TE = G.mesh(terrainData(TERR)); RI = G.mesh(roadData(ROADL)); RO = G.mesh(ridgeData());
    resize();
    return true;
}

export function setSkin(m, pal) {
    skin.m = m; skin.pal = pal; skin.c = pal.slice(0, 3).map(hex);
    if (!G) return;
    if (skin.parts) skin.parts.forEach((p) => G.free(p));
    skin.parts = planeData(m).map((x) => G.mesh(x));
}

export function resize() {
    W = window.innerWidth; H = window.innerHeight;
    if (G) G.resize();
}

export const maxPull = () => Math.max(80, Math.min(H * .22, 170));

function shadow(x, z, rx, rz, a) {
    if (shN >= SH.length - 5) return;
    SH[shN++] = x; SH[shN++] = z; SH[shN++] = rx; SH[shN++] = rz; SH[shN++] = a;
}

function drawItem(o, z, t) {
    const k = o.kind, X = o.X, w = o.w, h = o.h, d = o.d, v = o.v, u = o.u;
    if (k === 0) put(ME.pine, w, h, w, X, 0, z, tint(pick(TREE, v)));
    else if (k === 1) put(ME.round, w, h, w, X, 0, z, tint(pick(LEAF, v)));
    else if (k === 2 || k === 3) {
        const c = tint(pick(WALL, v));
        put(k === 2 ? ME.bldg : ME.tower, w, h, d, X, 0, z, c);
        if (k === 2 && u > .55) put(ME.roof, w * .5, h * .1, d * .5, X, h, z, c);
        if (k === 3) {
            put(ME.roof, w * .6, h * .07, d * .6, X, h, z, c);
            if (z < 300) put(ME.ant, w * .04, h * .16, w * .04, X, h * 1.06, z, c);
        }
    } else if (k === 4) {
        const h1 = h * .62, hr = h * .38;
        put(ME.hw, w, h1, d, X, 0, z, tint(pick(WALL, v)));
        put(ME.hr, w, hr, d, X, h1, z, tint(pick(ROOF, u), BODY2));
        put(ME.hg, w, hr, d, X, h1, z, BODY);
    } else if (k === 5) put(ME.rock, w, h, w, X, 0, z, tint(pick(ROCK, v)));
    else if (k === 6) {
        put(ME.hill, w, h, d, X, 0, z, tint(pick(HILL, v)));
        if (h > 42) put(ME.snow, w, h, d, X, 0, z, BODY);
    } else if (k === 7) put(ME.silo, w, h, w, X, 0, z, tint(pick(METAL, v)));
    else if (k === 8) { const s = h / 24; put(ME.pylon, s, s, s, X, 0, z, BODY); }
    else if (k === 9) {
        const s = h / 50, th = t * .0009 * (1 + u) + v * 6, c = Math.cos(th) * s, n = Math.sin(th) * s;
        put(ME.tur, s, s, s, X, 0, z, BODY);
        basis([c, n, 0], [-n, c, 0], [0, 0, s], [X, 49 * s, z]);
        G.draw(ME.rotor, M16, BODY, WH);
    } else put(ME.mesa, w, h, d, X, 0, z, tint(pick(MESA, v)));
    if (z < 150 && (k < 5 && k !== 8 || k === 7)) {
        const q = k === 2 || k === 3 ? .62 : .55, off = Math.min(w * .7, h * .28);
        shadow(X - .62 * off, z + .69 * off, w * q + off * .35, d * q + off * .35, .3);
    }
}

function decor(cs, t) {
    shN = 0;
    for (let b = 0; b < 3; b++) {
        const Bd = BANDS[b], c = Bd.cell;
        for (let k = Math.floor((cs - 45) / c), e = Math.floor((cs + Bd.zf + 45) / c); k <= e; k++) {
            for (let s = 0; s < 2; s++) {
                itemAt(b, k, s, it);
                if (!it.on) continue;
                const z = it.s - cs;
                if (z + it.d * .5 < ZN || z - it.d * .5 > Bd.zf) continue;
                drawItem(it, z, t);
            }
        }
    }
}

function clouds(cs) {
    for (let k = Math.floor((cs - 50) / CLOUD_CELL), e = Math.floor((cs + 640) / CLOUD_CELL); k <= e; k++) {
        cloudAt(k, cl);
        if (!cl.on) continue;
        const z = cl.s - cs;
        if (z + cl.d * .5 < ZN || z - cl.d * .5 > 620) continue;
        put(ME.cloud, cl.w, cl.h * 1.5, cl.d, cl.X, cl.Y, z, WH);
    }
}

export function draw(cam, f, pull, ratio, t) {
    if (!G || G.lost) return;
    let dt = (t - lastT) / 1000; lastT = t; if (!(dt > 0) || dt > .1) dt = .016;
    colors(cam);
    const cs = cam - D, alt = f.alt, sp = Math.hypot(f.vx, f.vy);
    pitchC += (.15 + .22 * Math.tanh(alt / 80) - pitchC) * (1 - Math.exp(-dt * 4));
    const asp = G.w / G.h, camY = alt + 3.2;
    CAM.aspect = asp; CAM.fov = 62 + Math.min(18, Math.max(0, 1 - asp) * 30) + Math.min(8, sp * .2);
    CAM.look(0, camY, 0, 0, camY - Math.sin(pitchC) * 50, Math.cos(pitchC) * 50);
    G.hor = HOR; G.zen = ZEN;
    G.begin(CAM);

    G.fog(.0006);
    const ox = -((cs * .03) % 628);
    put(RO, 1, 1, 1, ox, 0, 0, RG);
    G.fog(G.fogK);
    put(ME.far, 1, 1, 1, 0, 0, 0, GRD);
    put(TE, 1, 1, 1, 0, 0, Math.floor(cs / 60) * 60 - cs - 60, GRD);
    put(RI, 1, 1, 1, 0, 0, Math.floor(cs / 16) * 16 - cs - 16, RD);

    decor(cs, t);
    clouds(cs);

    const m = skin.m, sc = .7 * m.sc, tp = f.air ? Math.max(-.5, Math.min(.5, Math.atan2(f.vy, f.vx) * 1.6)) : 0;
    pitchS += (tp - pitchS) * (1 - Math.exp(-dt * 7));
    const roll = f.air ? Math.sin(t * .0017) * .05 : 0, cp = Math.cos(pitchS), spn = Math.sin(pitchS), cr = Math.cos(roll), sr = Math.sin(roll);
    const r = [cr, sr * cp, -sr * spn], u = [-sr, cr * cp, -cr * spn], fw = [0, spn, cp];
    const pz = D - 3.4 * ratio, py = alt + .3 * sc, P = [0, py, pz];
    basis(r.map((x) => x * sc), u.map((x) => x * sc), fw.map((x) => x * sc), P);
    NS[0] = NS[1] = NS[2] = 1 / (sc * sc);
    for (let i = 0; i < 6; i++) G.draw(skin.parts[i], M16, i < 3 ? skin.c[i] : WH, NS);

    G.blend(true);
    for (let i = 0; i < shN; i += 5) {
        M16.set([SH[i + 2], 0, 0, 0, 0, 1, 0, 0, 0, 0, SH[i + 3], 0, SH[i], .1, SH[i + 1], 1]);
        NS[0] = NS[1] = NS[2] = 1; G.draw(ME.disc, M16, WH, NS, 0, SH[i + 4]);
    }
    const sr2 = sc * .95 * (1 + alt / 40);
    M16.set([sr2 * 1.3, 0, 0, 0, 0, 1, 0, 0, 0, 0, sr2 * 1.3, 0, 0, .16, D, 1]);
    G.draw(ME.disc, M16, WH, NS, 0, .34 / (1 + alt / 50));
    if (m.prop) {
        const [qx, qy, qz, qr] = m.prop, pp = [P[0] + (r[0] * qx + u[0] * qy + fw[0] * qz) * sc, P[1] + (r[1] * qx + u[1] * qy + fw[1] * qz) * sc, P[2] + (r[2] * qx + u[2] * qy + fw[2] * qz) * sc], q = qr * sc;
        basis(r.map((x) => x * q), fw.map((x) => x * sc), u.map((x) => x * q), pp);
        G.draw(ME.pdisc, M16, WH, WH, 1, .18);
        const th = t * .05, c = Math.cos(th) * q, s = Math.sin(th) * q;
        basis([r[0] * c + u[0] * s, r[1] * c + u[1] * s, r[2] * c + u[2] * s], [-r[0] * s + u[0] * c, -r[1] * s + u[1] * c, -r[2] * s + u[2] * c], fw.map((x) => x * sc), pp);
        G.draw(ME.blade, M16, WH, WH, 1, .85);
    }
    if (f.thr) {
        for (let i = 0; i < m.exh.length; i++) {
            const e = m.exh[i], ep = [P[0] + (r[0] * e[0] + u[0] * e[1] + fw[0] * e[2]) * sc, P[1] + (r[1] * e[0] + u[1] * e[1] + fw[1] * e[2]) * sc, P[2] + (r[2] * e[0] + u[2] * e[1] + fw[2] * e[2]) * sc];
            const fs = sc * (m.fl || 1) * (.32 + .1 * Math.sin(t * .04 + i * 2));
            basis(r.map((x) => x * fs * .6), fw.map((x) => x * fs), u.map((x) => x * fs * .6), ep);
            G.draw(ME.flame, M16, ORG, WH, 1, .9);
            basis(r.map((x) => x * fs * .35), fw.map((x) => x * fs * .7), u.map((x) => x * fs * .35), ep);
            G.draw(ME.flame, M16, YEL, WH, 1, .95);
        }
    }
    if (pull > 0) {
        const len = 3.4 * ratio;
        M16.set([.05, 0, 0, 0, 0, .05, 0, 0, 0, 0, len, 0, 0, py, D - len / 2, 1]);
        G.draw(ME.cube, M16, WH, WH, 1, .8);
    }
    G.blend(false);
}
