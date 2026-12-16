import { load, save } from './core/storage.js';
import { SKINS, EFFECTS, CATS, EQ, isOwned } from './core/shop.js';
import { gearImage, preview } from './core/art.js';

/* ---------- Niveaux ---------- */
const RANGE = 300;
const START_X = 200;
const LEVEL = 50; // mètres par niveau

const FULL = 25000; // difficulté maximale vers 500 m
const rand = (a, b) => a + Math.random() * (b - a);
const seg = (t, x1, y1, x2, y2, more) => ({ t, x1, y1, x2, y2, ...more });

const lerp = (a, b, t) => a + (b - a) * t;
const P = (x1, y1, x2, y2) => seg('pad', x1, y1, x2, y2);
const W = (x1, y1, x2, y2) => seg('wall', x1, y1, x2, y2);
const SL = (x1, y1, x2, y2, b) => seg('slope', x1, y1, x2, y2, { b });
const old = (f) => (a, b, d) => f(a + 30, d);
const row = (c, f) => Array.from({ length: c }, (_, i) => f(i));

// Schémas réutilisables : th = thème du bloc, min = difficulté mini, n = [min, max] points d’accroche.
// make(a, b, d) reçoit le début a, la fin b du schéma et la difficulté d (0 à 1).
const LIB = [
    { th: 'mix', min: 0, n: [2, 2], make: old((x) => [P(x + 20, 570, x + 180 + rand(0, 40), 570)]) },
    { th: 'mix', min: 0, n: [2, 2], make: old((x) => [seg('slope', x, rand(440, 480), x + 270, rand(560, 600))]) },
    { th: 'mix', min: 0, n: [2, 2], make: old((x) => [seg('slope', x, rand(560, 600), x + 270, rand(440, 480))]) },
    { th: 'mix', min: 0, n: [3, 3], make: () => [] },
    { th: 'mix', min: 0, n: [2, 2], make: old((x) => [W(x + 90, -100, x + 90, rand(70, 130))]) },
    { th: 'mix', min: .12, n: [2, 2], make: old((x, d) => [seg('sticky', x + 20, 540, x + 170 + 90 * d, 540)]) },
    { th: 'mix', min: .12, n: [2, 2], make: old((x, d) => [W(x + 100, 800, x + 100, rand(470, 510) - 60 * d)]) },
    { th: 'mix', min: .25, n: [2, 2], make: old((x, d) => [seg('wall', x + 30, 500, x + 170, 500, { spin: (Math.random() < .5 ? -1 : 1) * (1 + d), r: 70 })]) },
    // Coussins
    { th: 'pad', min: 0, n: [2, 3], make: (a, b, d) => { // escalier
        const c = Math.max(5, ((b - a - 100) / 95) | 0), m = 100 + 70 * d, st = (b - a - 180) / (c - 1);
        return row(c, (i) => { const y = 600 - (1 - Math.abs(2 * i / (c - 1) - 1)) * m, x = a + 60 + i * st; return P(x, y, x + 70, y); });
    } },
    { th: 'pad', min: 0, n: [2, 3], make: (a, b, d) => { // vagues
        const c = Math.max(4, ((b - a - 100) / 110) | 0), st = (b - a - 180) / (c - 1), hi = 530 - 90 * d;
        return row(c, (i) => { const y = i % 2 ? 600 : hi, x = a + 60 + i * st; return P(x, y, x + 70, y); });
    } },
    { th: 'pad', min: .1, n: [2, 3], make: (a, b, d) => { // couloir
        const out = [P(a + 40, 650, b - 40, 650)];
        let x = a + 80;
        while (x < b - 120) {
            out.push(P(x, 430, x, 650));
            x += rand(130, 230 - 60 * d);
        }
        return out;
    } },
    { th: 'pad', min: .1, n: [2, 2], make: (a, b, d) => { // cuvette
        const cx = (a + b) / 2, hw = 150 + rand(0, 50) + 50 * d;
        return [P(cx - 60, 640, cx + 60, 640), P(cx - hw, 520, cx - hw + 55, 600), P(cx - hw + 55, 600, cx - 60, 640),
            P(cx + hw, 520, cx + hw - 55, 600), P(cx + hw - 55, 600, cx + 60, 640)];
    } },
    // Couloirs muraux
    { th: 'wall', min: 0, n: [1, 2], make: (a, b, d) => [ // mur haut + mur bas
        W(a + 20, 150 - rand(0, 90) * (1 - d), b - 20, 150 - rand(0, 90) * (1 - d)),
        W(a + 20, 390 + rand(0, 90) * (1 - d), b - 20, 390 + rand(0, 90) * (1 - d))] },
    { th: 'wall', min: .2, n: [2, 2], make: (a, b) => [ // passage étroit
        W(a + 20, rand(40, 100), b - 20, 148), W(a + 20, rand(450, 500), b - 20, 392)] },
    { th: 'wall', min: .3, n: [2, 3], make: (a, b, d) => { // chicane
        const c = Math.max(4, ((b - a - 100) / (190 - 20 * d)) | 0), st = (b - a - 120) / (c - 1);
        return row(c, (i) => { const x = a + 60 + i * st; return i % 2 ? W(x, 800, x, 330 + 10 * d) : W(x, -100, x, 300 - 10 * d); });
    } },
    // Pentes
    { th: 'slope', min: .15, n: [2, 2], make: (a, b) => { // mur puis pente haut + pente bas
        const m = a + (b - a) * .4, t = rand(70, 140), u = rand(420, 470);
        return [W(a + 20, t, m, t), W(a + 20, u, m, u), SL(m, t, b - 20, 175, 150), SL(m, u, b - 20, 390, 150)];
    } },
    { th: 'slope', min: .2, n: [2, 2], make: (a, b) => { // tunnel
        const m = (a + b) / 2;
        return [SL(a + 20, 430, m, 570, 60), SL(m, 570, b - 20, 430, 700)];
    } },
    { th: 'slope', min: .3, n: [2, 3], make: (a, b, d) => { // entonnoir
        const m = a + (b - a) * .55, t = 165 + 10 * d, u = 395 - 10 * d;
        return [SL(a + 20, 50, m, t, 350), SL(a + 20, 500, m, u, 350), SL(m, t, b - 20, t, 450), SL(m, u, b - 20, u, 450)];
    } },
    // Nouveaux (toujours ajoutés en fin de liste : map.last est sauvegardé)
    { th: 'pad', min: .2, n: [2, 2], make: (a, b, d, pts) => { // spirale en escargot, ouverte en haut à gauche
        const c = pts[0], q = (i) => {
            const t = (-70 + i * 30) * Math.PI / 180, r = 200 - i * (4 + 2 * d);
            return [c.x + Math.cos(t) * r, c.y + Math.sin(t) * r];
        };
        return row(8, (i) => P(...q(i), ...q(i + 1)));
    } },
    { th: 'pad', min: .1, n: [2, 2], make: (a, b) => { // ressort double
        const m = (a + b) / 2, id = 's' + Math.round(a);
        return [{ ...P(m - 150, 640, m - 10, 640), arm: id }, { ...P(m + 30, 510, m + 170, 510), id, lock: true }];
    } },
    { th: 'pad', min: .15, n: [2, 2], make: (a, b, d) => { // coussin piégé
        const m = (a + b) / 2;
        return [{ ...P(m - 90 - 40 * d, 590, m + 90 + 40 * d, 590), trap: true }];
    } },
    { th: 'wall', min: .2, n: [2, 2], make: (a, b, d) => { // porte tournante
        const m = (a + b) / 2;
        return [W(m, -100, m, 150), { ...W(m, 150, m, 150), door: .7 + .4 * d, r: 200 + 30 * d }];
    } },
    { th: 'wall', min: .3, n: [2, 2], make: (a, b, d) => { // sas
        const m = (a + b) / 2, k = 120 + 40 * d;
        return [{ ...W(m, -100, m, 160), move: k }, { ...W(m, 800, m, 480), move: -k }];
    } },
    { th: 'wall', min: .35, n: [2, 3], make: (a, b, d) => { // labyrinthe court
        const L = b - a, out = [];
        [.2, .5, .8].forEach((f, i) => {
            const x = a + L * f, y = i % 2 ? 340 - 40 * d : 270 + 40 * d;
            out.push(W(x, i % 2 ? 800 : -100, x, y), W(x, y, x + 90, y));
        });
        return out;
    } },
    { th: 'slope', min: .15, n: [2, 2], make: (a, b, d) => { // rampe en S
        const q = (i) => [a + 40 + (b - a - 80) * i / 12, i < 6
            ? 540 - (60 + 30 * d) * (1 - Math.cos(Math.PI * i / 6)) / 2 + 60
            : 540 - 30 * d + 140 * (1 - Math.cos(Math.PI * (i - 6) / 6)) / 2];
        return row(12, (i) => SL(...q(i), ...q(i + 1)));
    } },
    { th: 'slope', min: .2, n: [2, 2], make: (a, b) => { // rebond de pente
        const m = (a + b) / 2;
        return [SL(m - 260, 470, m - 40, 610), SL(m - 40, 610, m + 60, 620), { ...SL(m + 60, 620, m + 190, 540), kick: true }];
    } },
    { th: 'slope', min: .25, n: [2, 2], make: (a, b, d) => { // pente à double sens (miroir)
        const m = (a + b) / 2, h = 140 + 60 * d;
        return [SL(m - 250, 640, m, 640 - h), SL(m, 640 - h, m + 250, 640)];
    } },
];
const THEMES = ['mix', 'pad', 'wall', 'slope'];
const pick = (arr) => arr[(Math.random() * arr.length) | 0];

function extend(map, px) {
    while (map.x < px + 2000) {
        const d = Math.min(1, map.x / FULL);
        const ok = (i) => LIB[i].min <= d;
        const th = pick(THEMES.filter((t) => LIB.some((l, i) => l.th === t && ok(i))).concat('mix'));
        const cnt = th === 'mix' ? 1 : 1 + ((Math.random() * (1 + 3.5 * d)) | 0);
        for (let c = 0; c < cnt; c++) {
            const pool = LIB.map((_, i) => i).filter((i) => LIB[i].th === th && ok(i) && i !== map.last);
            const i = pick(pool.length ? pool : [3]), L = LIB[i], from = map.x;
            const n = L.n[0] + ((Math.random() * (L.n[1] - L.n[0] + 1)) | 0);
            for (let k = 0; k < n; k++) {
                map.x += 400 + 100 * d + rand(0, 40);
                map.y = Math.min(320, Math.max(190, map.y + rand(-1, 1) * (30 + 60 * d)));
                map.anchors.push({ x: map.x, y: map.y });
            }
            map.solids.push(...L.make(from, map.x, d, map.anchors.slice(-n)));
            map.last = i;
        }
    }
    map.anchors = map.anchors.filter((a) => a.x > px - 1500);
    map.solids = map.solids.filter((s) => Math.max(s.x1, s.x2) > px - 1500);
}

function createMap() {
    const y = rand(200, 280);
    const map = { x: START_X + 120, y, last: -1, anchors: [{ x: START_X + 120, y }], solids: [] };
    extend(map, START_X);
    return map;
}

/* ---------- Jeu ---------- */
const $ = (id) => document.getElementById(id);
const paused = () => !!document.querySelector('.overlay.open');
const canvas = $('view');
const g = canvas.getContext('2d');
const state = load();
const STEP = 1 / 120;
const R = 14;
const meters = (x) => Math.max(0, Math.floor((x - START_X) / 50));
const persist = () => save(state);

let p = null;
let map = null;
let hook = null;
let rope = 0;
let held = false;
let ball = false;
let spin = 0;
let camX = 0;
let last = 0;
let acc = 0;
let saved = 0;
let record = 0;
let clock = 0;

function resume() {
    parts.length = 0;
    touch = -9;
    jumpX = -1e9;
    p = state.run;
    map = p.map;
    extend(map, p.x);
    hook = null;
    held = false;
    ball = false;
    record = state.best;
    camX = p.x;
}

function start() {
    state.run = { v: 3, x: START_X, y: 300, vx: 0, vy: 0, max: START_X, started: false, map: createMap() };
    state.view = 'game';
    resume();
    persist();
}

// Extrémités d’un segment à l’instant t (murs pivotants, porte tournante, sas).
function ends(s, t = clock) {
    if (s.door) {
        const a = Math.PI / 2 + Math.sin(t * s.door) * 1.25;
        return { x1: s.x1, y1: s.y1, x2: s.x1 + Math.cos(a) * s.r, y2: s.y1 + Math.sin(a) * s.r };
    }
    if (s.move) return { x1: s.x1, y1: s.y1, x2: s.x2, y2: s.y2 + s.move * (1 - Math.cos(t * 1.6)) / 2 };
    if (!s.spin) return s;
    const cx = (s.x1 + s.x2) / 2, cy = (s.y1 + s.y2) / 2, a = t * s.spin;
    const hx = Math.cos(a) * s.r, hy = Math.sin(a) * s.r;
    return { x1: cx - hx, y1: cy - hy, x2: cx + hx, y2: cy + hy };
}

function nearest(e, x, y) {
    const dx = e.x2 - e.x1, dy = e.y2 - e.y1;
    const t = Math.max(0, Math.min(1, ((x - e.x1) * dx + (y - e.y1) * dy) / (dx * dx + dy * dy || 1)));
    return { x: e.x1 + dx * t, y: e.y1 + dy * t, t };
}

// Le grappin ne s’accroche qu’aux ronds (points d’accroche).
function target() {
    return closest();
}

let relT = -9, pressT = 0, restLen = 170;
// Au lancement : point d’accroche le plus proche, quelle que soit la distance.
function closest() {
    let best = null, score = Infinity;
    for (const a of map.anchors) {
        const d = Math.hypot(a.x - p.x, a.y - p.y);
        if (d < score) { score = d; best = a; }
    }
    return best;
}

function attach(force) {
    hook = force ? closest() : target();
    if (hook) {
        rope = Math.hypot(hook.x - p.x, hook.y - p.y);
        restLen = 170;
    }
}

// Saut de secours : posé et presque immobile (sans grappin).
let touch = -9, jumpX = -1e9, jumpDir = 1;
const stuck = () => p.started && clock - touch < .15 && Math.hypot(p.vx, p.vy) < 160;

function press() {
    if (state.view !== 'game' || !state.run || paused() || held) return;
    if (stuck()) { // ce premier appui fait bondir, le suivant lance le grappin
        jumpDir = Math.abs(p.x - jumpX) < 60 ? -jumpDir : 1; // coincé au même endroit : autre sens
        jumpX = p.x;
        p.vx = 280 * jumpDir;
        p.vy = -780;
        touch = -9;
        return;
    }
    held = true;
    pressT = clock;
    const first = !p.started;
    p.started = true;
    attach(first);
}

function release() {
    if (held && hook) {
        const dx = hook.x - p.x, dy = hook.y - p.y, d = Math.hypot(dx, dy) || 1;
        p.vx += (dx / d) * 130;
        p.vy += (dy / d) * 130 - 60;
    }
    held = false;
    hook = null;
    relT = clock;
}

// Collision pleine sur les deux faces : le joueur reste du côté d’où il vient.
function collide(s, px, py) {
    const e = ends(s);
    const q = nearest(e, p.x, p.y);
    const min = R + 9;
    const len = Math.hypot(e.x2 - e.x1, e.y2 - e.y1);
    let nx = -(e.y2 - e.y1) / len, ny = (e.x2 - e.x1) / len;
    // Le côté se juge sur la position précédente de l’obstacle : un mur mobile ne traverse pas le joueur.
    const o = ends(s, clock - STEP);
    const side = (px - o.x1) * -(o.y2 - o.y1) + (py - o.y1) * (o.x2 - o.x1) < 0 ? -1 : 1;
    nx *= side;
    ny *= side;
    if (q.t > 0 && q.t < 1) {
        if ((p.x - q.x) * nx + (p.y - q.y) * ny >= min) return;
    } else {
        const d = Math.hypot(p.x - q.x, p.y - q.y);
        if (d >= min || !d) return;
        nx = (p.x - q.x) / d;
        ny = (p.y - q.y) / d;
    }
    p.x = q.x + nx * min;
    p.y = q.y + ny * min;
    const vn = p.vx * nx + p.vy * ny;
    if (vn < 0) {
        p.vx -= vn * nx;
        p.vy -= vn * ny;
    }
    if (s.t === 'pad') {
        // Piégé : rebondit seulement en boule (sans grappin). Ressort haut : après le premier.
        if (vn < -20 && !s.lock && !(s.trap && hook)) {
            const v = Math.max(-vn * 1.05, ny > -.5 ? 650 : 850);
            p.vx += nx * v;
            p.vy += ny * v;
            s.hit = clock;
            if (s.arm) for (const o2 of map.solids) if (o2.id === s.arm) o2.lock = false;
        }
        return;
    }
    if (ny > -.5) return;
    touch = clock;
    // Sur le plat, le joueur roule doucement vers l’avant.
    if (!hook && Math.abs(nx) <= .03 && p.vx > -20 && p.vx < 140) p.vx += 260 * STEP;
    if (s.kick && q.t > .6) p.vy = Math.min(p.vy, -750);
    if (s.t === 'slope' || (s.t !== 'sticky' && Math.abs(nx) > .03)) {
        ball = true;
    } else if (s.t === 'sticky') {
        ball = true;
        p.vx *= .99;
        p.vy *= .99;
    }
}

function step() {
    clock += STEP;
    if (!p.started) return;
    if (held && !hook) attach();
    const px = p.x, py = p.y;
    p.vy += 1300 * STEP;
    p.x += p.vx * STEP;
    p.y += p.vy * STEP;
    if (hook) {
        const dx = p.x - hook.x, dy = p.y - hook.y, d = Math.hypot(dx, dy) || 1;
        const nx = dx / d, ny = dy / d, out = p.vx * nx + p.vy * ny;
        p.x = hook.x + nx * rope;
        p.y = hook.y + ny * rope;
        p.vx -= out * nx;
        p.vy -= out * ny;
    }
    if (p.x < 0) {
        p.x = 0;
        p.vx = Math.abs(p.vx) / 2;
    }
    const v = Math.hypot(p.vx, p.vy);
    if (v > 1100) {
        p.vx *= 1100 / v;
        p.vy *= 1100 / v;
    }
    if (p.x < 0) {
        p.x = 0;
        p.vx = Math.abs(p.vx) / 2;
    }
    ball = false;
    for (const s of map.solids) {
        const rr = (s.r || 0) + 60;
        if (Math.min(s.x1, s.x2) - rr < p.x && Math.max(s.x1, s.x2) + rr > p.x) collide(s, px, py);
    }
    if (!hook) ball = true;
    if (ball) spin += (p.vx * STEP) / R;
    p.max = Math.max(p.max, p.x);
    extend(map, p.x);
    if (p.y > 740) over();
}

function over() {
    const d = meters(p.max);
    state.best = Math.max(state.best, d);
    const c = Math.floor(d / 10);
    state.coins += c;
    state.run = null;
    state.view = 'menu';
    held = false;
    hook = null;
    persist();
    state.view = 'game';
    showOver(d, record, c);
    if (d >= 50) import('../../../js/utils/dailyChallenge.js').then(m => m.checkDailyChallenge({ gameId: 'hook-it-up', wins: 1 })).catch(() => {});
}

function line(x1, y1, x2, y2) {
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x2, y2);
    g.stroke();
}

function dot(x, y, r, color) {
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fill();
}

function solid(s) {
    const e = ends(s);
    const stroke = (color, w) => {
        g.strokeStyle = color;
        g.lineWidth = w;
        line(e.x1, e.y1, e.x2, e.y2);
    };
    if (s.t === 'pad') {
        const k = clock - (s.hit ?? -9);
        const squash = k < .35 ? Math.sin((k / .35) * Math.PI) * 7 : 0;
        const dx = e.x2 - e.x1, dy = e.y2 - e.y1, L = Math.hypot(dx, dy), n = Math.max(1, Math.round(L / 70));
        let ang = Math.atan2(dy, dx);
        if (ang > Math.PI / 2) ang -= Math.PI;
        if (ang < -Math.PI / 2) ang += Math.PI;
        const l = L / n - 4, t = 18 - squash;
        for (let i = 0; i < n; i++) {
            const f = (i + .5) / n;
            g.save();
            g.translate(e.x1 + dx * f, e.y1 + dy * f);
            g.rotate(ang);
            g.beginPath();
            g.moveTo(-l / 2 + t / 2, -t / 2);
            g.lineTo(l / 2 - t / 2, -t / 2);
            g.arc(l / 2 - t / 2, 0, t / 2, -Math.PI / 2, Math.PI / 2);
            g.lineTo(-l / 2 + t / 2, t / 2);
            g.arc(-l / 2 + t / 2, 0, t / 2, Math.PI / 2, Math.PI * 1.5);
            g.closePath();
            g.fillStyle = '#000';
            g.fill();
            g.clip();
            g.fillStyle = s.lock ? '#64748b' : s.trap ? '#ffc13d' : '#fff';
            g.fillRect(-l / 2, -t / 2, l, t / 2 - .5);
            g.restore();
        }
        return;
    }
    stroke('#000', 18);
    if (s.t === 'sticky') stroke('#c084fc', 8);
    if (s.spin) dot((e.x1 + e.x2) / 2, (e.y1 + e.y2) / 2, 6, '#fff');
    if (s.door) dot(e.x1, e.y1, 7, '#fff');
    if (s.move) dot(e.x2, e.y2, 6, '#fff');
}

const hh = (i, k) => {
    const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
    return v - Math.floor(v);
};

// Décor en lignes, par couches de parallaxe.
function decor(l, r) {
    g.lineCap = g.lineJoin = 'round';
    const layer = (f, w, cb) => {
        const off = camX * (1 - f);
        for (let i = Math.floor((l - off) / w) - 1; i * w + off < r; i++) cb(i, i * w + off, w);
    };
    g.setLineDash([]);
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(141,200,232,.10)';
    layer(.15, 90, (i, x, w) => { // montagnes lointaines
        const y1 = 600 - 150 * hh(i, 1), y2 = 600 - 150 * hh(i + 1, 1), m = 600 - 190 * hh(i, 2);
        g.beginPath();
        g.moveTo(x, y1);
        g.lineTo(x + w / 2, m);
        g.lineTo(x + w, y2);
        g.stroke();
    });
    g.strokeStyle = 'rgba(141,200,232,.16)';
    g.lineWidth = 2;
    layer(.25, 700, (i, x) => { // étoiles et croix
        for (let j = 0; j < 7; j++) {
            const sx = x + hh(i, j + 10) * 700, sy = 30 + hh(i, j + 20) * 330, t = 4 + hh(i, j + 30) * 5 + Math.sin(clock * 2 + j + i) * 1.5;
            g.beginPath();
            g.moveTo(sx - t, sy); g.lineTo(sx + t, sy);
            g.moveTo(sx, sy - t); g.lineTo(sx, sy + t);
            g.stroke();
        }
    });
    layer(.35, 420, (i, x) => { // nuages en contour
        const y = 70 + hh(i, 3) * 230, cx = x + 60 + hh(i, 4) * 200, s = 22 + hh(i, 5) * 16;
        g.beginPath();
        g.moveTo(cx - s * 2.2, y);
        g.arc(cx - s * 1.2, y, s, Math.PI, Math.PI * 1.9);
        g.arc(cx + s * .3, y - s * .4, s * 1.3, Math.PI * 1.1, Math.PI * 1.95);
        g.arc(cx + s * 1.7, y, s * .9, Math.PI * 1.2, Math.PI * .1);
        g.lineTo(cx - s * 2.2, y + s * .9);
        g.stroke();
        g.beginPath();
        g.moveTo(cx - s * 1.6, y + s * 1.5); g.lineTo(cx + s * 1.2, y + s * 1.5);
        g.stroke();
    });
    g.strokeStyle = 'rgba(141,200,232,.20)';
    layer(.5, 300, (i, x) => { // anneaux pointillés flottants
        g.setLineDash([4, 7]);
        g.beginPath();
        g.arc(x + hh(i, 6) * 260, 120 + hh(i, 7) * 360, 16 + hh(i, 8) * 30, 0, 7);
        g.stroke();
        g.setLineDash([]);
    });
    g.strokeStyle = 'rgba(141,200,232,.22)';
    g.lineWidth = 3;
    layer(.65, 60, (i, x, w) => { // collines et sapins en contour
        const y = 690 - 36 * Math.sin(i * .5) - 24 * Math.sin(i * 1.3), y2 = 690 - 36 * Math.sin((i + 1) * .5) - 24 * Math.sin((i + 1) * 1.3);
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + w, y2);
        g.stroke();
        if (hh(i, 9) > .6) {
            g.beginPath();
            g.moveTo(x + 10, y - 2); g.lineTo(x + 22, y - 34); g.lineTo(x + 34, y - 2);
            g.moveTo(x + 14, y - 14); g.lineTo(x + 30, y - 14);
            g.stroke();
        }
    });
}

function draw() {
    const W = canvas.clientWidth, H = canvas.clientHeight, dpr = devicePixelRatio || 1;
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
    }
    const k = Math.min(H / 720, W / 560);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    camX += (p.x - camX) * .15;
    const ox = W * .3 - camX * k, oy = (H - 720 * k) / 2;
    g.setTransform(k * dpr, 0, 0, k * dpr, ox * dpr, oy * dpr);
    const l = -ox / k - 100, r = l + W / k + 200;
    decor(l, r);
    g.lineCap = 'round';
    for (const s of map.solids) {
        if (Math.max(s.x1, s.x2) > l - 100 && Math.min(s.x1, s.x2) < r + 100) solid(s);
    }
    const t = hook || (state.run && target());
    for (const a of map.anchors) {
        if (a.x < l || a.x > r) continue;
        g.strokeStyle = a === t ? '#ff4f7b' : '#fff';
        g.lineWidth = 2;
        g.setLineDash([5, 6]);
        g.beginPath();
        g.arc(a.x, a.y, 28, 0, 7);
        g.stroke();
        g.setLineDash([]);
        dot(a.x, a.y, 10, a === t ? '#ff4f7b' : '#fff');
    }
    drawParts();
    g.strokeStyle = '#e0f4ff';
    if (hook) {
        g.lineWidth = 3;
        line(p.x, p.y - 8, hook.x, hook.y);
    }
    g.strokeStyle = HERO;
    const s = Math.max(-10, Math.min(10, -p.vx / 50)), x = p.x, y = p.y;
    g.lineWidth = 5;
    if (ball) {
        dot(x, y + 8, 14, HERO);
        g.strokeStyle = 'rgba(0,0,0,.35)';
        line(x, y + 8, x + Math.cos(spin) * 11, y + 8 + Math.sin(spin) * 11);
    } else {
        line(x, y - 8, x + s * .5, y + 8);
        line(x + s * .5, y + 8, x + s - 7, y + 22);
        line(x + s * .5, y + 8, x + s + 7, y + 22);
        line(x, y - 6, x + (hook ? (hook.x - x) * .1 : s - 10), y + (hook ? -20 : 4));
        line(x, y - 6, x + s + 10, y + 4);
        dot(x, y - 17, 9, HERO);
    }
    if (ball) gear(x, y + 8, 14);
    else gear(x, y - 17, 9);
    if (!hook && stuck()) {
        g.fillStyle = '#e0f4ff';
        g.font = '700 22px Fredoka, sans-serif';
        g.textAlign = 'center';
        g.fillText('Appuie pour bondir', x, y - 45);
    }
    if (!p.started) {
        g.fillStyle = '#e0f4ff';
        g.font = '700 26px Fredoka, sans-serif';
        g.textAlign = 'center';
        g.fillText('Maintiens pour te lancer', x + 60, 440);
    }
}

function loop(now) {
    const dt = Math.min(.05, (now - last) / 1000 || 0);
    last = now;
    if (state.view === 'game' && p) {
        if (state.run && !paused()) {
            acc += dt;
            fx(dt);
            while (acc >= STEP && state.run) {
                step();
                acc -= STEP;
            }
            if (now - saved > 1000 && state.run) {
                saved = now;
                persist();
            }
        }
        draw();
        const d = meters(p.max), n = Math.floor(d / LEVEL) + 1;
        $('hudScore').textContent = d + ' m';
        $('levelNow').textContent = n;
        $('levelNext').textContent = n + 1;
        $('levelFill').style.width = ((d % LEVEL) / LEVEL) * 100 + '%';
    }
    requestAnimationFrame(loop);
}

/* ---------- Skin, accessoires, traînée ---------- */
let HERO = '#ff4f7b';
const applyEquip = () => { HERO = (SKINS.find((s) => s.id === state.equip.skin) || SKINS[0]).color; };
const PT = {
    spark: { n: 2, sh: 'sq', c: ['#fde047', '#fff', '#fbbf24'], s: .15, sp: .9, d: 550 },
    bubble: { n: 2, sh: 'ring', c: ['#bae6fd', '#e0f2fe'], s: .3, sp: .5, up: 1, d: 900 },
    snow: { n: 3, sh: '', c: ['#fff', '#e0f2fe'], s: .13, sp: .7, dn: 1, d: 1000 },
    smoke: { n: 2, sh: '', c: ['rgba(205,215,230,.6)'], s: .35, sp: .5, up: 1, d: 1000 },
    confetti: { n: 3, sh: 'sq', c: 0, s: .17, sp: 1.1, d: 750 },
    heart: { n: 1, sh: 'heart', c: ['#fb7185', '#f43f5e', '#fda4af'], s: .5, sp: .5, up: 1, d: 900 },
    star: { n: 2, sh: 'star', c: ['#fde047', '#fff7ae'], s: .3, sp: .9, d: 700 },
    glitter: { n: 3, sh: 'sq', c: ['#fff', '#fde68a', '#a5f3fc'], s: .1, sp: 1, d: 500 },
    flame: { n: 3, sh: '', c: ['#f97316', '#fbbf24', '#ef4444'], s: .22, sp: .4, up: 1.2, d: 650 },
    rainbow: { n: 3, sh: 'star', c: 0, s: .26, sp: .9, d: 750 },
};
const CS = 36, parts = [];
let emitT = 0;
const NOFX = matchMedia('(prefers-reduced-motion: reduce)').matches;

function gear(x, y, r) {
    const im = gearImage(state.equip.gear), k = r / 45;
    if (im) g.drawImage(im, x - 80 * k, y - 120 * k, 160 * k, 170 * k);
}

function fx(dt) {
    for (let i = parts.length - 1; i >= 0; i--) {
        parts[i].a += dt;
        if (parts[i].a >= parts[i].d) parts.splice(i, 1);
    }
    const e = EFFECTS.find((x) => x.id === state.equip.effect), pt = e && PT[e.pt];
    if (!pt || NOFX || !p.started || parts.length > 220) return;
    emitT += dt;
    if (emitT < .05) return;
    emitT = 0;
    for (let i = 0; i < pt.n; i++) {
        const a = Math.random() * 6.28, r = CS * pt.sp * (.4 + Math.random() * .6), v = pt.up || pt.dn || 0;
        parts.push({
            x: p.x, y: p.y, a: 0, d: pt.d / 1000, sh: pt.sh, s: pt.s * CS, rot: Math.random() * 6 - 3,
            c: pt.c ? pt.c[(Math.random() * pt.c.length) | 0] : 'hsl(' + ((Math.random() * 360) | 0) + ',90%,60%)',
            dx: Math.cos(a) * r * (v ? .5 : 1) - p.vx * .12, dy: v ? (pt.up ? -r * pt.up : r * pt.dn) : Math.sin(a) * r,
        });
    }
}

function drawParts() {
    for (const q of parts) {
        const k = q.a / q.d, x = q.x + q.dx * k, y = q.y + q.dy * k;
        g.globalAlpha = Math.max(0, 1 - k);
        g.fillStyle = g.strokeStyle = q.c;
        if (q.sh === 'sq') {
            g.save(); g.translate(x, y); g.rotate(q.rot * k * 3); g.fillRect(-q.s / 2, -q.s / 2, q.s, q.s); g.restore();
        } else if (q.sh === 'ring') {
            g.lineWidth = 2; g.beginPath(); g.arc(x, y, q.s / 2, 0, 7); g.stroke();
        } else if (q.sh === 'heart' || q.sh === 'star') {
            g.font = q.s * 1.6 + 'px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
            g.fillText(q.sh === 'heart' ? '♥' : '★', x, y);
        } else {
            g.beginPath(); g.arc(x, y, q.s / 2, 0, 7); g.fill();
        }
    }
    g.globalAlpha = 1;
    g.textBaseline = 'alphabetic';
}

/* ---------- Record mondial (Firebase) ---------- */
const SLUG = 'hook_it_up', FKEY = 'distance', MESSAGE_MAX = 50;
const wait = (ms) => new Promise((ok) => setTimeout(() => ok(null), ms));

async function online() {
    const [fb, net] = await Promise.all([import('../../../js/firebaseWrk.js'), import('../../../js/network.js')]);
    return (await net.checkRealConnection()) ? fb : null;
}

async function readWorld(fb) {
    const raw = await fb.getFirebaseRecordData(SLUG, FKEY);
    const value = Number(raw && typeof raw === 'object' ? raw.value : raw);
    return { value: Number.isInteger(value) && value > 0 ? value : 0, message: String((raw && raw.message) || '').slice(0, MESSAGE_MAX) };
}

async function fetchWorld() {
    try {
        return await Promise.race([online().then((fb) => (fb ? readWorld(fb) : null)), wait(4000)]);
    } catch (e) {
        return null;
    }
}

async function submitWorld(value, message) {
    const send = async () => {
        const fb = await online();
        if (!fb) return null;
        const cur = await readWorld(fb);
        if (value <= cur.value) return cur;
        const rec = { value, message: message.trim().slice(0, MESSAGE_MAX), timestamp: Date.now() };
        return (await fb.setFirebaseLeaderboard(SLUG, FKEY, rec)) === true ? rec : null;
    };
    try {
        return await Promise.race([send(), wait(6000)]);
    } catch (e) {
        return null;
    }
}

/* ---------- Interface ---------- */
const pauseOv = $('pauseOverlay'), rulesOv = $('rulesOverlay'), winOv = $('winOverlay'), recOv = $('recordsOverlay'), msgOv = $('recordMessagePopup');
const abandonBtn = $('abandonBtn');
let abandonTimer = 0, pending = 0, token = 0;

function showRecords() {
    const w = state.world;
    $('recBest').textContent = state.best ? state.best + ' m' : '–';
    $('recWorld').textContent = w ? w.value + ' m' : '–';
    $('recMsg').textContent = w && w.message ? '« ' + w.message + ' »' : '';
    $('recMsg').hidden = !(w && w.message);
}

function setWorld(w) {
    state.world = w ? { value: w.value, message: w.message } : null;
    persist();
    showRecords();
}

async function showOver(d, rec, c) {
    const t = ++token;
    $('ovDist').textContent = d + ' m';
    $('ovBest').textContent = state.best + ' m';
    $('ovWorld').textContent = state.world ? state.world.value + ' m' : '–';
    $('ovRecord').hidden = d <= rec;
    $('ovCoins').textContent = '+' + c;
    $('ovBalance').textContent = state.coins;
    $('coins').textContent = state.coins;
    winOv.classList.add('open');
    const w = await fetchWorld();
    if (!w) return;
    setWorld(w.value ? w : null);
    $('ovWorld').textContent = w.value ? w.value + ' m' : '–';
    if (t !== token || d < 1 || d <= w.value) return;
    pending = d;
    $('recordMsgInput').value = '';
    $('recordCharCounter').textContent = '0/' + MESSAGE_MAX;
    $('saveRecordMsgBtn').disabled = false;
    msgOv.classList.add('open');
    $('recordMsgInput').focus();
}

async function saveWorld() {
    const btn = $('saveRecordMsgBtn');
    if (!pending || btn.disabled) return;
    btn.disabled = true;
    btn.textContent = 'Enregistrement...';
    const w = await submitWorld(pending, $('recordMsgInput').value);
    if (w) {
        setWorld(w);
        $('ovWorld').textContent = w.value + ' m';
    }
    pending = 0;
    btn.textContent = 'Sauvegarder';
    msgOv.classList.remove('open');
}

let tab = 'skins', shopMsg = '';

function render() {
    token++;
    applyEquip();
    const v = state.view, game = v === 'game', r = state.run;
    $('play').hidden = !game;
    $('hudLabel').hidden = game;
    $('hudLabel').textContent = v === 'shop' ? 'Boutique' : 'Hook it Up';
    $('hudScore').hidden = !game;
    $('levelRow').hidden = !game;
    $('pauseBtn').hidden = !game;
    $('coins').textContent = state.coins;
    $('shopCoins').textContent = state.coins;
    $('startOverlay').classList.toggle('open', v === 'menu');
    $('shopOverlay').classList.toggle('open', v === 'shop');
    winOv.classList.remove('open');
    $('continueBtn').hidden = !r;
    if (r) $('continueBtn').textContent = 'Reprendre la partie · ' + meters(r.max) + ' m';
    $('menuMsg').textContent = r ? 'Jouer remplace la partie en cours.' : state.best ? 'Record : ' + state.best + ' m' : '';
    if (v === 'shop') renderShop();
    $('app').classList.remove('boot');
}

function pv(cat, it) {
    const box = document.createElement('div');
    box.className = 'pvbox';
    if (cat === 'effects') {
        const f = document.createElement('div'), pt = PT[it.pt];
        f.className = 'pvfx';
        if (pt) {
            [[8, 10], [38, 6], [22, 28], [44, 34], [6, 44], [28, 50]].forEach(([x, y], i) => {
                const e = document.createElement('i');
                e.className = pt.sh || 'dot';
                if (pt.sh === 'heart') e.textContent = '♥';
                if (pt.sh === 'star') e.textContent = '★';
                e.style.setProperty('--pc', pt.c ? pt.c[i % pt.c.length] : 'hsl(' + i * 60 + ',90%,60%)');
                e.style.left = x + 'px';
                e.style.top = y + 'px';
                f.append(e);
            });
        }
        box.append(f);
    } else {
        const im = document.createElement('img');
        im.alt = '';
        im.src = cat === 'skins' ? preview('none', it.color) : preview(it.id, HERO);
        box.append(im);
    }
    return box;
}

function renderShop() {
    document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('on', t.dataset.tab === tab));
    const grid = $('shopGrid');
    grid.textContent = '';
    const eq = state.equip[EQ[tab]];
    for (const it of CATS[tab]) {
        const owned = isOwned(state, tab, it), on = eq === it.id;
        const card = document.createElement('div');
        card.className = 'shop-item' + (on ? ' eq' : '');
        const name = document.createElement('span');
        name.className = 'shop-name';
        name.textContent = it.name;
        const btn = document.createElement('button');
        btn.className = 'btn-sky' + (on ? ' on' : owned ? ' secondary' : ' gold');
        btn.textContent = on ? 'Équipé' : owned ? 'Équiper' : '🪙 ' + it.price;
        btn.disabled = on;
        btn.addEventListener('click', () => shopAct(it));
        card.append(pv(tab, it), name, btn);
        grid.append(card);
    }
    $('shopMsg').textContent = shopMsg;
}

function shopAct(it) {
    let s = 'ok';
    if (!isOwned(state, tab, it)) {
        if (state.coins < it.price) s = 'poor:' + (it.price - state.coins);
        else {
            state.coins -= it.price;
            state.owned[tab].push(it.id);
            s = 'bought';
        }
    }
    if (s.startsWith('poor')) shopMsg = 'Il te manque ' + s.slice(5) + ' pièces.';
    else {
        state.equip[EQ[tab]] = it.id;
        shopMsg = s === 'bought' ? it.name + ' acheté et équipé !' : it.name + ' équipé.';
        persist();
    }
    render();
}

const go = (v) => () => {
    shopMsg = '';
    state.view = v;
    render();
    persist();
};

function resetAbandon() {
    clearTimeout(abandonTimer);
    abandonBtn.classList.remove('confirm');
    abandonBtn.textContent = 'Abandonner';
}

function openPause() {
    if (state.view !== 'game' || !state.run) return;
    release();
    persist();
    resetAbandon();
    pauseOv.classList.add('open');
}

function closePause() {
    pauseOv.classList.remove('open');
    resetAbandon();
}

function toHub() {
    persist();
    location.href = '../../index.html';
}

$('playBtn').addEventListener('click', () => {
    start();
    render();
});
$('winAgain').addEventListener('click', () => {
    start();
    render();
});
$('continueBtn').addEventListener('click', () => {
    state.view = 'game';
    resume();
    persist();
    render();
});
$('recordsBtn').addEventListener('click', async () => {
    release();
    showRecords();
    recOv.classList.add('open');
    $('recStatus').textContent = 'Synchronisation...';
    const w = await fetchWorld();
    if (w) setWorld(w.value ? w : null);
    $('recStatus').textContent = w ? 'À jour (Cloud)' : 'Hors ligne (dernier record connu)';
});
$('recordsClose').addEventListener('click', () => recOv.classList.remove('open'));
recOv.addEventListener('click', (e) => {
    if (e.target === recOv) recOv.classList.remove('open');
});
$('saveRecordMsgBtn').addEventListener('click', saveWorld);
$('recordMsgInput').addEventListener('input', () => {
    $('recordCharCounter').textContent = $('recordMsgInput').value.length + '/' + MESSAGE_MAX;
});
$('recordMsgInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') saveWorld();
});
$('shopBtn').addEventListener('click', go('shop'));
$('winShop').addEventListener('click', go('shop'));
$('shopBack').addEventListener('click', go('menu'));
$('shopClose').addEventListener('click', go('menu'));
$('shopTabs').addEventListener('click', (e) => {
    const t = e.target.closest('.tab');
    if (!t) return;
    tab = t.dataset.tab;
    shopMsg = '';
    render();
});
$('winMenu').addEventListener('click', toHub);
$('menuPauseBtn').addEventListener('click', toHub);
$('pauseBtn').addEventListener('click', openPause);
$('resumeBtn').addEventListener('click', closePause);
abandonBtn.addEventListener('click', () => {
    if (abandonBtn.classList.contains('confirm')) {
        closePause();
        state.best = Math.max(state.best, meters(state.run.max));
        state.run = null;
        state.view = 'menu';
        persist();
        render();
        return;
    }
    abandonBtn.classList.add('confirm');
    abandonBtn.textContent = 'Confirmer l\'abandon ?';
    abandonTimer = setTimeout(resetAbandon, 3000);
});
$('rulesBtn').addEventListener('click', () => {
    release();
    rulesOv.classList.add('open');
});
$('rulesClose').addEventListener('click', () => rulesOv.classList.remove('open'));
rulesOv.addEventListener('click', (e) => {
    if (e.target === rulesOv) rulesOv.classList.remove('open');
});

const stage = $('stage');
stage.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    stage.setPointerCapture(e.pointerId);
    press();
});
stage.addEventListener('pointerup', release);
stage.addEventListener('pointercancel', release);
stage.addEventListener('contextmenu', (e) => e.preventDefault());

document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') {
        if (msgOv.classList.contains('open')) return;
        if (recOv.classList.contains('open')) recOv.classList.remove('open');
        else if (rulesOv.classList.contains('open')) rulesOv.classList.remove('open');
        else if (pauseOv.classList.contains('open')) closePause();
        else openPause();
    } else if (e.code === 'Space' && state.view === 'game' && !paused()) {
        e.preventDefault();
        if (!e.repeat) press();
    }
});
document.addEventListener('keyup', (e) => {
    if (e.code === 'Space') release();
});
document.addEventListener('visibilitychange', () => {
    if (document.hidden) openPause();
});
addEventListener('blur', release);
addEventListener('pagehide', () => persist());
addEventListener('pageshow', (e) => {
    if (e.persisted) openPause();
});

render();
if (state.view === 'game' && state.run) {
    resume();
    openPause();
}
requestAnimationFrame(loop);
