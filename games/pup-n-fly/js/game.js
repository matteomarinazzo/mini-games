import { World, PPM, GRAVITY, BIOMES, BIOME_W, scorch } from './core/world.js';
import { SLOTS, DEFAULTS, TABS, TIERS, CATALOG, getItem, isOwned, isEquipped, buy, equip, unequip, stats, chips, tier, cleanOwned, cleanEquip } from './core/shop.js';
import { TROPHIES, THINGS, WORD, WORD_PRIZE, rank, refill, cleanQuests, progress, questInfo } from './core/quests.js';
import { sfx, unlock, setMuted, isMuted, siteMuted, windLevel } from './core/audio.js';
import {
    TAU, clamp, lerp, smooth, FONT, g, clock, setCtx, setClock, INK, fill, line, paint, at, ell, rr, poly, seg, star, glyph, hh, mixCol, alpha, tone, grad, vol, cyl, orb, text, sprites,
    FXSET, TRAIL, STAND, drawDog, drawChute, STRIKE, STRIKE_HALF, DRAW, SHADOW, PATCH_DRAW, drawCoin, PAL, palette, sprite, put2, glow, TREES, PROPS, FAR, LAND, cloud, mini, front, scene,
} from './core/art.js';

const $ = (id) => document.getElementById(id);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[(Math.random() * a.length) | 0];
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const MOUSE = matchMedia('(hover: hover) and (pointer: fine)').matches;

/* ---------- Sauvegarde ---------- */
const KEY = 'pup-n-fly', BACKUP = KEY + '-backup', CORRUPT = KEY + '-corrupt', VERSION = 2;
const int = (n, max = 1e9) => (Number.isFinite(n) && n > 0 ? Math.min(max, Math.floor(n)) : 0);
const obj = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? o : null);
const parse = (raw) => { try { return obj(JSON.parse(raw)); } catch { return null; } };

const MESSAGE_MAX = 50;
// Une ligne, sans caractère invisible qui retournerait le texte, et sans emoji coupé en deux à la fin.
const cleanMsg = (v) => (typeof v === 'string' ? v : '').replace(/[\p{Cc}\s\u200B\u200E\u200F\u202A-\u202E\u2066-\u2069]+/gu, ' ').trim().slice(0, MESSAGE_MAX).replace(/[\uD800-\uDBFF]$/, '');
// Record mondial : { value, message }. Dans S.todo : un record pas encore envoyé, faute de connexion.
const cleanWorld = (r) => (obj(r) && int(r.value, 1e7) ? { value: int(r.value, 1e7), message: cleanMsg(r.message) } : null);

function cleanSave(d) {
    const owned = cleanOwned(d.owned), st = obj(d.stats) || {}, mx = obj(d.max) || {}, sn = obj(d.seen) || {}, qdone = int(d.qdone);
    return {
        coins: int(d.coins), best: int(d.best, 1e7), world: cleanWorld(d.world), todo: cleanWorld(d.todo), owned, equip: cleanEquip(d.equip, owned),
        stats: { runs: int(st.runs), meters: int(st.meters), coins: int(st.coins), perfect: int(st.perfect) },
        max: { combo: int(mx.combo, 999), alt: int(mx.alt, 1e5), speed: int(mx.speed, 1e5), air: int(mx.air, 1e5) },
        quests: refill(cleanQuests(d.quests), qdone, int(d.best, 1e7)), qdone,
        trophies: Array.isArray(d.trophies) ? TROPHIES.map((t) => t.id).filter((id) => d.trophies.includes(id)) : [],
        seen: Object.fromEntries(THINGS.filter((x) => int(sn[x.t])).map((x) => [x.t, int(sn[x.t])])),
        worlds: Array.isArray(d.worlds) ? BIOMES.map((_, i) => i).filter((i) => d.worlds.includes(i)) : [],
        word: int(d.word, 14), words: int(d.words), mute: d.mute === true,
    };
}

let seen = 0; // dernier solde connu sur le disque : seul l’écart est réécrit (plusieurs onglets)
function loadSave() {
    let raw = null, bak = null;
    try { raw = localStorage.getItem(KEY); bak = localStorage.getItem(BACKUP); } catch { return cleanSave({}); }
    let d = raw === null ? null : parse(raw);
    try {
        if (d) localStorage.setItem(BACKUP, raw);
        else if (raw !== null) localStorage.setItem(CORRUPT, raw);
    } catch { /* stockage plein */ }
    const ok = !!d;
    d = d || (bak && parse(bak)) || {};
    const s = cleanSave(d);
    seen = ok ? s.coins : 0;
    return s;
}

function save() {
    let d = null;
    try { d = parse(localStorage.getItem(KEY)); } catch { return false; }
    if (d) {
        S.coins = Math.max(0, int(d.coins) + S.coins - seen);
        S.best = Math.max(S.best, int(d.best, 1e7));
        S.owned = [...new Set([...cleanOwned(d.owned), ...S.owned])];
        if (Array.isArray(d.trophies)) S.trophies = TROPHIES.map((t) => t.id).filter((id) => S.trophies.includes(id) || d.trophies.includes(id));
    }
    try { localStorage.setItem(KEY, JSON.stringify({ ...d, ...S, v: Math.max(VERSION, int(d && d.v)) })); } catch { return false; }
    seen = S.coins;
    return true;
}
const S = loadSave();

/* ---------- Réglages ---------- */
const STEP = 1 / 120, R = 26, DRAG = .00007, VMAX = 4100;
const END = { speed: 30, hold: 1.1 }; // arrêt : vitesse (px/s) et durée (s)
const AIM = { min: .26, max: 1.42, rate: 1.75 };
const PERFECT = .87;
const PERCH = 66; // hauteur du perchoir de départ
// Marteau : axe fixe, frappe par en dessous (angles en radians, durées en secondes).
const SWING = { x: -99, y: -PERCH - 46, hit: 2.34, back: .24, strike: .13 };
const reward = (m) => Math.floor(m / 10) + Math.floor(Math.max(0, m - 500) / 14);
const recordBonus = (m, best) => (best > 0 && m > best ? Math.min(100, 10 + Math.floor((m - best) / 5)) : 0);

let world, run, G = stats(S.equip);
let mode = 'home'; // home, angle, power, swing, fly, over
let frozen = false;
let aim = { t: 0, a: .7, p: 0, q: 0 }; // q : position du curseur, p : puissance
let swing = 0, stopT = 0, shake = 0, overT = 0, flash = 0;
const d = {};

function resetDog() {
    Object.assign(d, {
        x: 0, y: -R - PERCH, px: 0, py: -R - PERCH, vx: 0, vy: 0, r: R, rot: 0, prot: 0, spin: 0, touch: 9, air: 0, field: 9, stuck: 0, hold: null,
        star: 0, magT: 0, shield: G.shield, gum: G.gum, fly: 0,
        fresh: 1, armor: G.armor, fuel: G.fuel, burn: 0, rocket: G.rocket, chute: 0, open: false, springy: G.springy, still: 0, far: 0, progT: 0,
        hurtT: 9, boomT: 9, coinT: 9, bounceT: 9, rocketT: 9, sq: 0, sqv: 0, ear: 0, earv: 0,
    });
}

function newRun(seed = (Math.random() * 4294967296) >>> 0) {
    G = stats(S.equip);
    world = new World(seed, wanted());
    run = { seed, coins: 0, meters: 0, best: S.best, credited: 0, total: 0, counted: 0, ev: {}, old: {}, news: [], combo: 0, comboT: 9, zone: 0, askT: 0, perfect: false, done: false, doubled: false, adBusy: false, live: false };
    resetDog();
    aim = { t: 0, a: .7, p: 0, q: 0 };
    swing = stopT = shake = overT = acc = flash = 0;
    banners.length = 0;
    parts.forEach((p) => { p.life = 0; });
    texts.length = 0;
    ribbon.length = 0;
}

/* ---------- Physique du chien ---------- */
const height = () => world.ground(d.x) - d.r - d.y;

function step(dt) {
    world.tick(dt);
    d.px = d.x; d.py = d.y; d.prot = d.rot;
    for (const k of ['touch', 'air', 'field', 'hurtT', 'boomT', 'coinT', 'bounceT', 'rocketT']) d[k] += dt;
    d.sqv += (-d.sq * 420 - d.sqv * 16) * dt;
    d.sq += d.sqv * dt;
    if (d.stuck > 0) d.stuck -= dt;
    if (d.star > 0) { d.star -= dt; if (d.vx < 820 && !d.hold) d.vx += 1000 * dt; }
    if (d.magT > 0) d.magT -= dt;
    if (d.hold) {
        const h = d.hold;
        world.held(d, dt, fx);
        if (h.o.t === 'tornado') d.rot += 17 * dt;
        else { const a = h.o.t === 'cannon' ? -h.o.a : h.o.t === 'firework' ? -(h.o.rot || 0) : 0; d.rot += (a + Math.round(d.rot / TAU) * TAU - d.rot) * .2; }
    } else {
        gear(dt);
        const sp = Math.hypot(d.vx, d.vy), c = d.star > 0 ? 0 : DRAG * G.drag * sp * dt;
        d.vx -= d.vx * c;
        d.vy -= d.vy * c;
        d.vy += GRAVITY * BIOMES[world.biome(d.x)].g * G.grav * (d.vy > 0 ? G.fall : 1) * dt;
        if (sp > VMAX) { d.vx *= VMAX / sp; d.vy *= VMAX / sp; }
        const n = Math.max(1, Math.ceil(sp * dt / 11)), h = dt / n; // sous-pas : jamais plus de 11 px, aucun obstacle traversé
        for (let i = 0; i < n && !d.hold; i++) {
            d.x += d.vx * h;
            d.y += d.vy * h;
            world.collide(d, h, fx);
            if (!d.hold) ground(h);
        }
        if (d.x < -260) { d.x = -260; d.vx = Math.abs(d.vx) * .4; }
        turn(dt);
        peak('speed', Math.floor(sp / PPM * 3.6));
    }
    world.collect(d, dt, d.magT > 0 ? Math.max(G.magnet, 230) : G.magnet, onCoin);
    world.update(d.x);
    d.fly = d.touch < .05 ? 0 : d.fly + dt;
    peak('air', Math.floor(d.fly));
    peak('alt', Math.floor(height() / PPM));
    const m = Math.floor(Math.max(0, d.x) / PPM), z = Math.floor(Math.max(0, d.x) / BIOME_W);
    if (m > run.meters) run.meters = m;
    if (z > run.zone) { run.zone = z; enterWorld(world.biome(d.x)); }
    if ((run.askT += dt) > .25) { run.askT = 0; checkQuests(); }
    if (d.x > d.far + 30) { d.far = d.x; d.progT = 0; } else d.progT += dt;
    d.fresh = clamp(1 - (d.progT - 8) / 8, 0, 1); // sans progression, les aides s’épuisent
    const calm = d.touch < .1 && Math.hypot(d.vx, d.vy) < END.speed && d.field > .3 && d.stuck <= 0 && !d.burn && !d.rocket && !d.gum && !d.hold && !(d.star > 0) && !(d.fuel > 0) && !world.threat(d);
    d.still = calm ? d.still + dt : 0;
    if (d.still > END.hold) finish();
}

function ground(h) {
    const gy = world.ground(d.x) - d.r;
    if (d.y < gy) return;
    const s = world.slope(d.x), L = Math.hypot(1, s), nx = s / L, ny = -1 / L, tx = 1 / L, ty = s / L;
    const m = d.star > 0 ? BIOMES[world.biome(d.x)] : world.surface(d.x), vn = d.vx * nx + d.vy * ny;
    let vt = d.vx * tx + d.vy * ty, out = 0;
    d.y = gy;
    d.touch = 0;
    if (vn >= 0) return;
    const pt = m.id ? world.patch(d.x) : null;
    if (pt && !pt.noted) note(m.id, pt);
    if (m.id === 'lava') {
        const v = scorch(pt, d, -vn);
        if (v) { d.vy = -v; run.combo = 0; FX.lava(pt); return; }
    } else if (m.id === 'water' && vt > 430 && vt > -vn * 1.1) { // ricochet
        if (pt.n++ < 6) { vt *= .95; out = Math.max(170, -vn * .66) * d.fresh; d.vx = tx * vt + nx * out; d.vy = ty * vt + ny * out; FX.skip(pt); return; }
    }
    if (vn < -85) {
        let e = Math.min(.86, m.e * (m.id ? 1 : G.bounce));
        if (d.springy > 0 && !m.id) { d.springy--; e = Math.min(.95, e * 1.45); }
        out = -vn * e * (.4 + .6 * d.fresh);
        const loss = Math.min(Math.abs(vt), (m.mu * (1 + e) * -vn * .6 + Math.abs(vt) * m.mu) / G.bounce);
        vt -= Math.sign(vt) * loss;
        d.spin += clamp(loss / 26, 0, 7) * Math.sign(vt || 1);
        landed(-vn, m);
    } else vt -= Math.sign(vt) * Math.min(Math.abs(vt), m.roll * G.roll / G.bounce * h);
    d.vx = tx * vt + nx * out;
    d.vy = ty * vt + ny * out;
}

function turn(dt) {
    const sp = Math.hypot(d.vx, d.vy);
    if (d.touch < .06) {
        if (sp > 260) d.spin = lerp(d.spin, d.vx / R * .55, 1 - Math.exp(-10 * dt));
        else {
            d.spin *= Math.exp(-9 * dt);
            const goal = Math.atan(world.slope(d.x)) + Math.round(d.rot / TAU) * TAU;
            d.rot += (goal - d.rot) * (1 - Math.exp(-9 * dt));
        }
    } else {
        d.spin *= Math.exp(-(d.burn ? 7 : .8) * dt);
        if (Math.abs(d.spin) < 2.2 || d.burn || d.open) {
            const a = d.open ? 0 : Math.atan2(d.vy, Math.max(120, Math.abs(d.vx))) * .75, goal = a + Math.round((d.rot - a) / TAU) * TAU;
            d.rot += (goal - d.rot) * (1 - Math.exp(-(d.burn ? 8 : 4) * dt));
        }
    }
    d.spin = clamp(d.spin, -16, 16);
    d.rot += d.spin * dt;
    d.earv += (-(d.ear) * 160 - d.earv * 11 + clamp(sp * .05 + Math.max(0, d.vy) * .1, 0, 210)) * dt;
    d.ear += d.earv * dt;
}

function gear(dt) {
    const h = height(), J = G.jet, sp = Math.hypot(d.vx, d.vy), low = d.touch < .1 && sp < 220;
    if (J && d.fuel > 0) {
        if (!d.burn) {
            const go = J.cruise ? d.air > .3 && d.vx < 620 : d.vy > 150 && h < 130 + d.vy * .3;
            if (go || low) d.burn = 1;
        }
        if (d.burn) {
            d.vx += J.fwd * dt;
            d.vy -= J.up * dt;
            d.fuel = Math.max(0, d.fuel - dt);
            emitFlame(dt);
            if (!d.fuel || (J.cruise ? d.vx > 1050 && d.vy < 100 : d.vy < -330)) d.burn = 0;
        }
    } else d.burn = 0;
    if (d.rocket && sp < 240 && d.touch < .2 && !(d.fuel > 0)) {
        d.rocket = 0;
        d.rocketT = 0;
        d.vx = Math.max(d.vx, 0) + 1050;
        d.vy = -980;
        d.spin = 0;
        d.progT = 0;
        kick(10);
        sfx('rocket');
        say('RELANCE !', '#ffd04a', 1.2);
        burst(d.x - 20, d.y + 10, 26, 420, 'fx');
    }
    if (d.gum && sp < 260 && d.touch < .2 && !d.rocket && !(d.fuel > 0)) { // la bulle de chewing-gum sert une seule fois
        d.gum = 0;
        d.progT = 0;
        d.hold = { o: { t: 'bubble', x: d.x, y: d.y, k: 0, n: 0, cd: 0, gum: true, big: 1.4 }, t: 1.2, v: 760, a: 0 };
        d.vx = d.vy = 0;
        sfx('pop');
        say('BLOUP !', '#ff9fd0', 1.2);
    }
    if (G.glide && d.vy > 0 && d.touch > .1) d.vx += G.glide * Math.min(d.vy, 700) * dt;
    if (G.chute) {
        if (!d.open && d.vy > G.chute + 60 && h > 190) { d.open = true; d.spin *= .2; }
        if (d.open && (h < 60 || d.vy < 40)) d.open = false;
        d.chute = lerp(d.chute, d.open ? 1 : 0, 1 - Math.exp(-11 * dt));
        if (d.open) { d.vy -= Math.max(0, d.vy - G.chute * .8) * 7 * dt; d.vx += 180 * dt; }
    }
}

/* ---------- Événements du vol ---------- */
const kick = (v) => { if (!CALM) shake = Math.min(22, shake + v); };
const squash = (v) => { d.sqv += v; };
const freeze = (t) => { stopT = Math.max(stopT, t); };
const count = (k, n = 1) => { run.ev[k] = (run.ev[k] || 0) + n; };
const peak = (k, v) => { if (v > (run.ev[k] || 0)) run.ev[k] = v; };

const GROUND_FX = { mud: 'mud', sand: 'sand', ice: 'frost', water: 'water', lava: 'fire' };
function landed(v, m) {
    d.bounceT = 0;
    run.combo = 0;
    squash(clamp(v / 130, .6, 8));
    sfx('thud', clamp(v / 900, .15, 1));
    if (v > 260) {
        if (v > 700) { kick(v / 260); part('ring', d.x, d.y + R, 0, 0, .3, clamp(v / 14, 50, 110), 'rgba(255,255,255,.8)', 0); }
        burst(d.x, d.y + R, clamp(v / 70, 5, 18) | 0, 160 + v * .14, GROUND_FX[m.id] || 'dust', true);
        if (!m.id) burst(d.x, d.y + R, clamp(v / 160, 2, 7) | 0, 220 + v * .2, 'turf', true);
    }
    if (m.id === 'mud') { d.hurtT = Math.min(d.hurtT, .2); if (v > 160) say('SPLOTCH', '#c9a06b', .8); }
    if (m.id === 'water' && v > 120) { sfx('splash'); say('PLOUF !', '#a8ecff', .9); }
}

// Chaque objet touché sans retomber au sol prolonge la chaîne et rapporte davantage.
function link() {
    const n = ++run.combo;
    peak('combo', n);
    if (n < 2) return;
    run.coins += n;
    run.comboT = 0;
    sfx('combo', Math.min(n, 12));
}

const GIFT = {
    coins: ['+20 PIÈCES', '#ffe06a', () => { run.coins += 20; burst(d.x, d.y, 18, 420, 'gold'); }],
    magnet: ['AIMANT 10 s', '#ff9fb0', () => { d.magT = 10; }],
    spring: ['4 SUPER REBONDS', '#8dffb5', () => { d.springy += 4; }],
    turbo: ['TURBO !', '#ffb24d', () => { d.vx = Math.max(d.vx, 0) + 850; d.vy = Math.min(d.vy, 0) - 420; kick(8); burst(d.x - 20, d.y, 20, 460, 'fx'); }],
    star: ['ÉTOILE 6 s', '#ffe06a', () => { d.star = 6; }],
};

const FX = {
    tramp: (o) => { squash(6); sfx('boing'); say('BOING !', '#7fe8ff'); burst(o.x, o.y - 50, 8, 240, 'fx', true); d.spin += rand(-4, 7); },
    spring: (o) => { squash(8); sfx('spring'); say('ZBOING !', '#ff9fd0'); burst(o.x, o.y - 70, 9, 280, 'fx', true); d.spin += rand(3, 8); },
    mush: () => { squash(6); sfx('boing', .7); say('POING !', '#ffb0a0'); burst(d.x, d.y + 14, 10, 220, 'spore', true); d.spin += rand(2, 6); },
    ramp: () => { sfx('whoosh'); say('ZOOM !', '#ffd04a'); burst(d.x, d.y + 20, 10, 260, 'fx', true); d.spin = 1; kick(2); },
    fan: () => { sfx('whoosh'); say('FSSHH', '#e8fbff', .7); },
    current: () => { },
    turbine: (o) => { sfx('rocket'); say('TURBO !', '#ffe26a', 1.2); kick(6); burst(o.x, o.y, 18, 420, 'fx'); d.spin = 0; },
    load: () => { sfx('thud'); kick(2); ribbon.length = 0; },
    cannon: () => { sfx('boom'); say('FEU !', '#ff9b45', 1.3); kick(13); freeze(.05); d.spin = 0; d.boomT = .35; burst(d.x, d.y, 22, 380, 'smoke'); part('flash', d.x, d.y, 0, 0, .35, 190, '#ffc46a', 0); burst(d.x, d.y, 14, 560, 'fx'); },
    boom: (o, f) => {
        sfx('boom');
        kick(6 + 10 * f); burst(o.x, o.y - 30, 24, 460, 'fire'); burst(o.x, o.y - 30, 12, 240, 'smoke'); burst(o.x, o.y - 30, 8, 520, 'wood');
        part('flash', o.x, o.y - 30, 0, 0, .45, 230, '#ffb04a', 0); part('ring', o.x, o.y - 30, 0, 0, .4, 130, '#fff4c0', 0);
        if (f > 0) { d.boomT = 0; d.spin += rand(6, 11); freeze(.05); say('BOUM !', '#ff7a3c', 1.4); link(); }
    },
    break: (o) => {
        sfx('crack');
        kick(9); freeze(.045); d.hurtT = .25; squash(4);
        run.coins += G.smash;
        say('CRAC !' + (G.smash ? ' +' + G.smash : ''), '#ffb27a', 1.2);
        for (let i = 0; i < 20; i++) part('brick', o.x + rand(-20, 20), o.y - rand(0, o.h), d.vx * .4 + rand(-160, 260), rand(-460, 40), rand(.7, 1.3), rand(9, 16), pick(['#e2694a', '#c9502f', '#f08a66']), 1);
        burst(o.x, o.y - o.h / 2, 10, 220, 'smoke');
    },
    hit: (o, v) => { if (o.t === 'wall') note('wall', o); if (d.hurtT < .12) return; d.hurtT = 0; sfx('thud'); kick(clamp(v / 90, 2, 11)); squash(clamp(v / 120, 2, 8)); burst(d.x, d.y, 8, 260, 'star'); if (v > 260) say('AÏE !', '#ffffff', 1.1); d.spin -= 3; },
    web: () => say('GLOUPS', '#e6ecff', .8),
    tear: (o) => burst(o.x, o.y, 10, 160, 'thread'),
    wind: () => { },
    spikes: () => { d.hurtT = 0; sfx('thud'); kick(6); squash(5); say('OUILLE !', '#ff9aa8', 1.1); burst(d.x, d.y + 16, 8, 260, 'star', true); d.spin += 5; },
    bone: (o) => {
        const n = 5 * G.luck;
        run.coins += n;
        d.coinT = 0;
        if (G.jet) d.fuel = Math.min(G.fuel, d.fuel + G.fuel * .25);
        sfx('ding');
        say('OS DORÉ +' + n, '#ffd04a', 1.1);
        burst(o.x, o.y, 16, 300, 'gold');
    },
    bumper: (o) => { sfx('ding', .8); squash(6); kick(4); freeze(.025); say(pick(['DING !', 'TCHAC !', 'BING !']), '#ff9fd0'); burst((d.x + o.x) / 2, (d.y + o.y) / 2, 12, 380, 'star'); part('ring', o.x, o.y, 0, 0, .3, 90, '#ffe06a', 0); d.spin += rand(-9, 9); },
    geyser: (o) => { sfx('splash'); squash(5); kick(4); say(o.b === 9 ? 'BLOUARG !' : 'PSCHHH !', o.b === 9 ? '#ffb27a' : '#c9f5ff', 1.1); burst(o.x, o.y - 40, 18, 520, o.b === 9 ? 'fire' : 'water', true); d.spin += rand(-5, 5); },
    bubble: (o) => { sfx('pop'); say('BLOUP', '#d6f4ff', .9); burst(o.x, o.y, 8, 140, 'foam'); d.spin = 0; },
    pop: (o) => { sfx('pop'); burst(o.x, o.y, 18, 320, 'foam'); part('ring', o.x, o.y, 0, 0, .25, 70, '#ffffff', 0); },
    portal: (o) => {
        sfx('portal');
        burst(o.x, o.y, 16, 320, 'magic');
        d.px = d.x; d.py = d.y;
        ribbon.length = 0;
        world.update(d.x);
        snapCamera();
        flash = 1;
        say('HOP ! +' + Math.round((o.tx - o.x) / PPM) + ' m', '#9fe8ff', 1.2);
        burst(d.x, d.y, 18, 420, 'magic');
    },
    ring: (o) => { sfx('ding', 1 + .1 * Math.min(6, run.combo)); part('ring', o.x, o.y, 0, 0, .35, 110, '#8dffb5', 0); burst(o.x, o.y, 8, 300, 'gold'); d.spin *= .3; },
    balloon: (o) => { sfx('boing'); squash(6); say(o.dead ? 'PSSSCHIT !' : 'BOOMP !', '#ffd3a8'); burst(d.x, d.y + 16, 8, 220, 'fx', true); if (o.dead) { sfx('pop'); burst(o.x, o.y, 22, 360, 'spore'); } d.spin += rand(-4, 6); },
    goose: (o) => { sfx('honk'); squash(4); say('COIN COIN !', '#ffffff', .95); burst(o.x, o.y, 12, 260, 'feather'); d.spin += rand(2, 6); },
    ufo: (o) => { sfx('ufo'); say('BIP BIP BIP', '#c9ffb0', 1.1); d.spin = 0; burst(o.x, o.y + 40, 10, 200, 'magic'); },
    drop: () => { sfx('whoosh'); say('AU REVOIR !', '#c9ffb0'); kick(3); },
    fuse: (o) => { sfx('rocket'); say('ACCROCHE-TOI !', '#ffd04a', 1.1); kick(7); burst(o.x, o.y + 40, 18, 340, 'smoke', true); },
    bang: (o) => { sfx('bang'); kick(11); freeze(.04); d.boomT = .3; part('flash', o.x, o.y, 0, 0, .45, 250, '#fff0b8', 0); for (const c of ['#ff5f7e', '#ffd04a', '#4fb4ff', '#8dffb5']) for (let i = 0; i < 11; i++) { const a = Math.random() * TAU, s = rand(220, 620); part('spark', o.x, o.y, Math.cos(a) * s, Math.sin(a) * s, rand(.6, 1.1), rand(6, 12), c, .25); } },
    cat: () => { sfx('meow'); kick(6); freeze(.06); squash(6); d.hurtT = .3; say('MIAOU !!', '#d8ff7a', 1.35); burst(d.x - 10, d.y + 10, 10, 360, 'star'); d.spin += 9; },
    tornado: () => { sfx('whoosh'); say('OUUUUUH', '#e6eefb', 1.1); },
    eject: () => { sfx('whoosh'); kick(7); d.spin += 11; burst(d.x, d.y, 16, 380, 'dust'); },
    storm: () => { sfx('zap'); kick(10); freeze(.06); flash = .6; d.hurtT = -.25; say('BZZZT !', '#fff3a0', 1.3); burst(d.x, d.y, 14, 420, 'bolt'); d.spin += 4; },
    shield: () => { sfx('shield'); say('BLOQUÉ !', '#9fe8ff', 1.1); part('ring', d.x, d.y, 0, 0, .35, 100, '#9fe8ff', 0); },
    gift: (o) => { const [s, c, f] = GIFT[o.kind]; sfx('gift'); f(); say(s, c, 1.2); burst(o.x, o.y, 22, 380, 'party'); },
    letter: (o) => {
        const i = WORD.indexOf(o.c), bit = 1 << i;
        sfx('letter');
        burst(o.x, o.y, 16, 320, 'gold');
        if (S.word & bit) { run.coins += 5; say('DÉJÀ TROUVÉE +5', '#ffe06a'); return; }
        S.word |= bit;
        if (S.word < (1 << WORD.length) - 1) { world.want = wanted(); say('LETTRE ' + o.c + ' !', '#8dffb5', 1.2); banner('🔤', [...WORD].map((c, k) => (S.word >> k & 1 ? c : '_')).join(' '), 'Réunis les 4 lettres pour ' + WORD_PRIZE + ' pièces', '#8dffb5'); return; }
        S.word = 0;
        S.words++;
        world.want = wanted();
        run.coins += WORD_PRIZE;
        d.star = Math.max(d.star, 5);
        sfx('record');
        banner('📣', 'W O U F !', 'Mot complété : +' + WORD_PRIZE + ' pièces', '#ffd75e');
        burst(d.x, d.y, 40, 560, 'party');
    },
    skip: () => { sfx('splash'); say('PLIC !', '#a8ecff', .9); burst(d.x, d.y + R, 12, 320, 'water', true); },
    lava: () => { sfx('sizzle'); d.hurtT = .05; squash(5); kick(4); say('CHAUD CHAUD !', '#ffb27a', 1.1); burst(d.x, d.y + R, 16, 380, 'fire', true); d.spin += rand(-3, 6); },
};
// Objet du carnet correspondant à chaque événement, et événements qui prolongent un combo.
const THING = { load: 'cannon', fuse: 'firework' };
const SEEN = new Set(THINGS.map((x) => x.t)), LINKS = new Set(['tramp', 'spring', 'mush', 'ramp', 'turbine', 'cannon', 'bumper', 'geyser', 'bubble', 'portal', 'ring', 'balloon', 'goose', 'ufo', 'fuse', 'cat', 'tornado']);
const ONCE = new Set(['fan', 'current', 'wind']);
function note(k, o) {
    if (!SEEN.has(k) || (ONCE.has(k) && o.noted)) return;
    if (o) o.noted = true;
    S.seen[k] = (S.seen[k] || 0) + 1;
    count(k);
}
const fx = (name, o, v) => {
    note(THING[name] || (name === 'cannon' ? '' : name), o);
    if (LINKS.has(name)) link();
    FX[name](o, v);
};
const wanted = () => [...WORD].filter((_, i) => !(S.word >> i & 1));

function onCoin(q) {
    const n = q.v > 1 ? q.v * G.luck : q.v;
    run.coins += n;
    d.coinT = 0;
    S.stats.coins += n;
    count('coins', n);
    sfx('coin');
    part('ring', q.x, q.y, 0, 0, .28, q.v > 1 ? 46 : 30, '#fff0a0', 0);
    for (let i = 0; i < (q.v > 1 ? 9 : 4); i++) part('star', q.x, q.y, rand(-150, 150) + d.vx * .2, rand(-190, 60), rand(.3, .55), rand(5, 9), '#ffe06a', .5);
    if (q.v > 1) say('+' + n, '#ffe06a', .9);
}

// Entrée dans un monde : annonce, et petite prime à la première visite.
function enterWorld(bi) {
    const B = BIOMES[bi], first = !S.worlds.includes(bi);
    count('worlds');
    if (first) { S.worlds.push(bi); run.coins += 15; }
    sfx('world');
    banner(B.icon, B.name, first ? 'Nouveau monde découvert ! +15 pièces' : B.desc, first ? '#8dffb5' : '#ffd75e');
}

/* ---------- Missions et trophées ---------- */
const facts = () => ({
    best: Math.max(S.best, run.meters), meters: S.stats.meters, coins: S.stats.coins, runs: S.stats.runs, perfect: S.stats.perfect,
    alt: S.max.alt, speed: S.max.speed, air: S.max.air, combo: S.max.combo, worlds: S.worlds.length, things: THINGS.filter((x) => S.seen[x.t]).length,
    words: S.words, quests: S.qdone, cat: S.seen.cat || 0, owned: S.owned.length,
});

function checkQuests() {
    if (run.closed) return; // partie finie : ses compteurs ne valent pas pour les nouvelles missions
    run.ev.meters = run.meters;
    const won = progress(S.quests, run.ev, run.old);
    run.old = { ...run.ev };
    if (!won.length) return;
    for (const m of won) {
        const q = questInfo(m);
        S.quests.splice(S.quests.indexOf(m), 1);
        S.qdone++;
        reap(q.icon, 'Mission réussie', q.text, q.prize);
    }
    save();
}
// Gain versé tout de suite, à part du total de la partie (la vidéo ×2 ne le concerne pas).
function reap(icon, title, txt, prize) {
    S.coins += prize;
    run.news.push({ icon, txt, prize });
    sfx('quest');
    banner(icon, title + ' : +' + prize, txt, '#8dffb5');
}
function checkTrophies() {
    const f = facts();
    for (const t of TROPHIES) {
        if (S.trophies.includes(t.id) || f[t.k] < t.n) continue;
        S.trophies.push(t.id);
        reap(t.icon, 'Trophée « ' + t.name + ' »', t.t, t.coin);
    }
}

/* ---------- Déroulement ---------- */
function startRun() {
    if (run && run.live && !run.done) settle();
    newRun();
    S.quests = refill(S.quests, S.qdone, S.best);
    mode = 'angle';
    lastTap = performance.now();
    closeAll();
    setView('play');
    snapCamera();
}

function goHome() {
    if (run && run.live && !run.done) settle();
    mode = 'home';
    newRun();
    closeAll();
    setView('home');
    snapCamera();
    offerMessage();
}

let lastTap = 0;
function tap() {
    const t = performance.now();
    unlock();
    if (frozen || t - lastTap < 200) return;
    if (mode === 'angle') { mode = 'power'; aim.t = 0; squash(2); sfx('tap'); } else if (mode === 'power') {
        mode = 'swing';
        swing = 0;
        sfx('swing');
        run.perfect = aim.p >= PERFECT - G.perfect;
    } else return;
    lastTap = t;
}

function strike() {
    const p = aim.p, v = (800 + 1550 * p) * G.power * (run.perfect ? 1.06 : 1);
    d.vx = Math.cos(aim.a) * v * G.vx;
    d.vy = -Math.sin(aim.a) * v * G.vy;
    d.spin = 0;
    d.rot = -aim.a * .7;
    d.boomT = .3;
    mode = 'fly';
    run.live = true;
    S.stats.runs++;
    count('runs');
    count('worlds');
    if (!S.worlds.includes(0)) S.worlds.push(0);
    sfx('hit', .6 + .4 * p);
    if (run.perfect) { S.stats.perfect++; count('perfect'); sfx('perfect'); say('PARFAIT !', '#8dffb5', 1.5); burst(d.x, d.y, 18, 520, 'gold'); }
    kick(8 + 8 * p);
    freeze(.07);
    squash(9);
    burst(d.x - 28, d.y + 12, 22, 520, 'fx');
    burst(d.x - 10, d.y + 30, 14, 280, 'dust', true);
    part('flash', d.x - 30, d.y + 10, 0, 0, .3, 170, '#fff0b8', 0);
    part('ring', d.x - 26, d.y + 10, 0, 0, .35, 110, '#ffffff', 0);
}

// Crédite uniquement ce qui ne l’a pas encore été : appelable plusieurs fois sans double gain.
function settle() {
    run.reward = Math.round(reward(run.meters) * G.gain);
    run.rec = recordBonus(run.meters, run.best);
    run.bonus = run.rec + (run.perfect ? 5 : 0);
    run.total = run.coins + run.reward + run.bonus;
    S.coins += run.total - run.credited;
    run.credited = run.total;
    S.best = Math.max(S.best, run.meters);
    S.stats.meters += run.meters - run.counted;
    run.counted = run.meters;
    for (const k of ['combo', 'alt', 'speed', 'air']) S.max[k] = Math.max(S.max[k], run.ev[k] || 0);
    checkQuests();
    checkTrophies();
    save();
}

function finish() {
    if (run.done) return;
    run.done = true;
    windLevel(0);
    settle();
    run.closed = true;
    S.quests = refill(S.quests, S.qdone, S.best);
    save();
    mode = 'over';
    overT = 0;
    const r = run;
    checkWorld();
    if (r.meters >= 100) import('../../../js/utils/dailyChallenge.js').then((m) => m.checkDailyChallenge({ gameId: 'pup-n-fly', wins: 1 })).catch(() => { });
    if (r.meters <= r.best) sfx('over');
    setTimeout(() => { if (run === r && mode === 'over') showOver(); }, 900);
}

/* ---------- Canvas et caméra ---------- */
const canvas = $('view');
const main = canvas.getContext('2d');
let W = 1, H = 1, dpr = 1, cap = 2, rich = true, dirty = true; // rich : effets de lumière et premier plan flou
const cam = { x: 0, y: 0, k: 1, lead: 0 };

function resize() {
    W = canvas.clientWidth || innerWidth;
    H = canvas.clientHeight || innerHeight;
    dpr = Math.min(cap, devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    const l = document.querySelector('.logo'), pn = document.querySelector('.home-panel');
    if (pn.offsetParent) { homeBox.logo = l.offsetTop + l.offsetHeight; homeBox.panel = pn.offsetTop; }
    dirty = true;
    if (world) snapCamera();
}

const short = () => innerHeight <= 520;
const homeBox = { logo: 110, panel: 400 }; // bas du logo et haut du panneau d’accueil, en pixels du canvas
const baseZoom = () => clamp(Math.min(W / 540, H / 580), .5, 1.6);

// Position visée : le chien reste près du centre, le sol reste visible à basse altitude.
function frameGoal(x, y) {
    const gy = world.ground(x), kb = baseZoom();
    if (mode === 'home') {
        if (short()) { const k = clamp(H / 480, .7, 2); return { k, x: x + .2 * W / k, y: gy - .22 * H / k }; }
        const line = homeBox.panel - 16, k = clamp(Math.min(W / 300, (line - homeBox.logo) / 162), .6, 1.9);
        return { k, x: x - 22, y: gy - (line - H / 2) / k };
    }
    const sp = Math.hypot(d.vx, d.vy), fly = mode === 'fly' || mode === 'over';
    const k = kb * (fly ? 1 - .24 * smooth((sp - 700) / 1900) - .12 * smooth((gy - y - 300) / 1200) : 1.02);
    const ahead = fly ? (mode === 'over' && W > 900 ? .16 : .1) : .17;
    return { k, x: x + ahead * W / k, y: Math.min(gy - (fly ? .24 : short() ? .06 : .2) * H / k, y + .04 * H / k) };
}

function snapCamera() {
    const f = frameGoal(d.x, d.y);
    Object.assign(cam, f);
}

function moveCamera(dt, x, y) {
    const f = frameGoal(x, y), e = (r) => 1 - Math.exp(-r * dt);
    cam.k += (f.k - cam.k) * e(2.2);
    const vx = d.hold ? (d.x - d.px) / STEP : d.vx, vy = d.hold ? (d.y - d.py) / STEP : d.vy;
    if (mode === 'fly' && stopT <= 0) { cam.x += vx * dt; cam.y += vy * dt * .6; } // anticipation : pas de retard à grande vitesse
    cam.x += (f.x - cam.x) * e(5);
    cam.y += (f.y - cam.y) * e(6);
    const mx = W / cam.k, my = H / cam.k;
    cam.x = clamp(cam.x, x - .22 * mx, x + .3 * mx);
    cam.y = clamp(cam.y, y - .3 * my, y + .3 * my);
}

/* ---------- Particules et textes ---------- */
const parts = Array.from({ length: 360 }, () => ({ life: 0, max: 1, t: 'dot', x: 0, y: 0, vx: 0, vy: 0, s: 1, c: '#fff', gr: 0, rot: 0, w: 0 }));
const texts = [], ribbon = [];
let pi = 0;

function part(t, x, y, vx, vy, life, s, c, gr = 0) {
    const p = parts[pi = (pi + 1) % parts.length];
    p.t = t; p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.life = p.max = life; p.s = s; p.c = c; p.gr = gr;
    p.rot = Math.random() * TAU; p.w = rand(-9, 9);
}

const BURST = {
    dust: ['dot', ['#ffffff', '#f2e6cf', '#e3d3b4'], 7, 13, .1], mud: ['dot', ['#7a4a26', '#5e3719', '#976235'], 5, 12, 1], sand: ['dot', ['#ffe6a0', '#f3c765'], 4, 10, .7],
    smoke: ['dot', ['#ffffff', '#dfe3ee', '#b9bfd2'], 14, 26, -.12], fire: ['dot', ['#fff6b8', '#ffc13d', '#ff6a2e'], 10, 24, 0], wood: ['brick', ['#d8442f', '#8c2a20'], 8, 14, 1],
    star: ['star', ['#fff6b8', '#ffffff'], 7, 12, .3], spore: ['dot', ['#ffd6c9', '#fff3e6'], 5, 10, -.05], thread: ['spark', ['#ffffff'], 6, 10, .3], gold: ['star', ['#ffe06a', '#fff3b0'], 7, 13, .4],
    water: ['drop', ['#ffffff', '#bfeeff', '#6fcdf2'], 7, 15, .9], foam: ['bubble', ['#ffffff', '#d6f4ff'], 6, 16, -.06], feather: ['feather', ['#ffffff', '#e6eefb'], 11, 18, .12], bolt: ['bolt', ['#fff3a0', '#ffffff', '#8fefff'], 14, 24, .1],
    magic: ['star', ['#c9b0ff', '#7fe8ff', '#ffffff'], 7, 14, -.05], frost: ['flake', ['#ffffff', '#d6f4ff'], 8, 15, .3], party: ['sq', ['#ff5f7e', '#ffd04a', '#55d98d', '#4fb4ff', '#c07bff'], 8, 14, .45],
};
function burst(x, y, n, v, kind, up) {
    const e = FXSET[S.equip.fx], P = PAL[world.biome(x)], b = kind === 'fx' ? [e.t, e.c, 6, 13, .5] : kind === 'turf' ? ['dot', [P.grass[0], P.grass[1], P.soil[0]], 4, 9, 1] : BURST[kind];
    for (let i = 0; i < n; i++) {
        const a = up ? -Math.random() * Math.PI : Math.random() * TAU, s = v * rand(.3, 1);
        part(b[0], x, y, Math.cos(a) * s, Math.sin(a) * s, rand(.35, .85), rand(b[2], b[3]), pick(b[1]), b[4]);
    }
}
const say = (s, c, z = 1) => {
    if (texts.length > 4) texts.shift();
    const n = texts.filter((t) => t.t < .35).length;
    texts.push({ s, c, z, x: d.x + 10, y: d.y - 52 - n * 34, t: 0 });
};

let flameT = 0, trailT = 0;
function emitFlame(dt) {
    if ((flameT += dt) < .016) return;
    flameT = 0;
    const c = FXSET[S.equip.fx].flame, a = d.rot + Math.PI / 2 + .75;
    for (const o of S.equip.back === 'twin' ? [-14, 2] : S.equip.back === 'saucer' ? [-20, -8, 4] : [-8]) {
        const x = d.x + Math.cos(d.rot) * o + Math.sin(d.rot) * 8, y = d.y + Math.sin(d.rot) * o - Math.cos(d.rot) * 8;
        part('dot', x, y, d.vx * .55 + Math.cos(a) * 420 + rand(-40, 40), d.vy * .55 + Math.sin(a) * 420 + rand(-40, 40), rand(.18, .34), rand(11, 19), pick(c));
    }
}

function emitTrail(dt) {
    if (d.star > 0 && Math.random() < .7) part('star', d.x + rand(-20, 20), d.y + rand(-20, 20), d.vx * .1, d.vy * .1, rand(.4, .8), rand(8, 15), pick(['#ff5f7e', '#ffd04a', '#8dffb5', '#4fb4ff', '#c07bff']), 0);
    const id = S.equip.trail;
    if (id === 'rainbow') {
        if (d.hold) return;
        ribbon.push(d.x, d.y);
        if (ribbon.length > 72) ribbon.splice(0, 2);
        return;
    }
    const t = TRAIL[id];
    if (!t || (trailT += dt) < t[6] || Math.hypot(d.vx, d.vy) < 120 || d.hold) return;
    trailT = 0;
    part(t[0], d.x + rand(-10, 10), d.y + rand(-10, 10), d.vx * .08, d.vy * .08, t[4] * rand(.8, 1.2), rand(t[2], t[3]), pick(t[1]), t[5]);
}

function stepParts(dt) {
    for (const b of banners.slice(0, 1)) b.t += dt;
    run.comboT += dt;
    flash = Math.max(0, flash - dt * 2.6);
    for (const p of parts) {
        if (p.life <= 0) continue;
        p.life -= dt;
        p.vy += p.gr * 900 * dt;
        const f = Math.exp(-(p.gr > .8 ? .4 : 2.2) * dt);
        p.vx *= f; p.vy *= f;
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.rot += p.w * dt;
    }
    for (let i = texts.length - 1; i >= 0; i--) if ((texts[i].t += dt) > 1) texts.splice(i, 1);
}

/* ---------- Décor ---------- */
const P0 = (x) => { // couleurs à cet endroit, fondues à l’approche du monde suivant
    const q = Math.max(0, x) / BIOME_W, n = Math.floor(q), o = world.order;
    return palette(o[n % o.length], o[(n + 1) % o.length], clamp((q % 1 - .86) / .14, 0, 1));
};

let skyKey = '', soilG = null, soilKey = '';
const skyPic = document.createElement('canvas'), bloom = document.createElement('canvas');
function paintSky(P, a) {
    const old = g, sea = P.i === 10, moon = P.i === 11, sx = W * .8, sy = H * .19 + a * 60, r = Math.min(W, H) * .062 + 8;
    const rad = (R, st, x = sx, y = sy) => { const z = g.createRadialGradient(x, y, 0, x, y, R); st.forEach((c) => z.addColorStop(...c)); fill(z); };
    skyPic.width = Math.ceil(W * .6); skyPic.height = Math.ceil(H * .6);
    setCtx(skyPic.getContext('2d'));
    g.scale(.6, .6);
    const q = g.createLinearGradient(0, 0, 0, H * .86);
    [[0, '#050a2c'], [.34, '#142a70'], [.7, '#3567b8'], [1, '#7fb4ea']].forEach(([o, deep], i) => q.addColorStop(o, mixCol(P.sky[i], deep, sea ? 0 : a * .92)));
    g.fillStyle = q;
    g.fillRect(0, 0, W, H);
    if (!sea && !moon) { // lueur de l’horizon et voiles de nuages d’altitude
        at(W * .62, H * .74, 0, () => { g.scale(1, .34); ell(0, 0, W * .75); rad(W * .75, [[0, alpha(P.sun, .55 * (1 - a) * (1 - P.night * .6))], [1, alpha(P.sun, 0)]], 0, 0); });
        for (let i = 0; i < 16; i++) { const x = hh(i, 81) * W, y = H * (.05 + hh(i, 82) * .42), w = W * (.1 + hh(i, 83) * .22), z = g.createRadialGradient(0, 0, 0, 0, 0, w); z.addColorStop(0, 'rgba(255,255,255,' + .2 * P.cl * (1 - a * .6) + ')'); z.addColorStop(1, 'rgba(255,255,255,0)'); at(x, y, -.06 + hh(i, 84) * .1, () => { g.scale(1, .05 + hh(i, 85) * .05); ell(0, 0, w); fill(z); }); }
    }
    if (sea) { // rayons venus de la surface
        at(W * .62, -H * .1, 0, () => { g.scale(1, H * .75 / W); ell(0, 0, W * .8); rad(W * .8, [[0, 'rgba(255,255,255,.8)'], [1, 'rgba(255,255,255,0)']], 0, 0); });
        for (let i = 0; i < 9; i++) { const x = W * (.12 + i * .1 + hh(i, 5) * .05), w = W * (.02 + hh(i, 6) * .035), z = g.createLinearGradient(0, 0, 0, H * .85); z.addColorStop(0, 'rgba(255,255,255,.34)'); z.addColorStop(1, 'rgba(255,255,255,0)'); poly(x, -10, x + w, -10, x + w * 2.6 - W * .13, H * .85, x - W * .16, H * .85); fill(z); }
    } else if (moon) { // la Terre, vue de la Lune
        const R = r * 2.1, y = sy + R * .25;
        ell(sx, y, R * 2.1); rad(R * 2.1, [[0, 'rgba(110,190,255,.75)'], [.5, 'rgba(90,160,255,.3)'], [1, 'rgba(90,160,255,0)']], sx, y);
        ell(sx, y, R); fill(orb('#3f9bf0', sx, y, R)); g.save(); g.clip();
        for (const [x, z, w, h, t] of [[-.35, -.35, .42, .3, .4], [.1, .1, .3, .46, -.3], [.55, -.4, .34, .26, .2], [-.5, .5, .3, .2, 0], [.5, .6, .3, .18, .5]]) { ell(sx + x * R, y + z * R, w * R, h * R, t); fill('#6fcf6a'); }
        for (const [x, z, w] of [[-.2, -.1, .6], [.3, -.62, .4], [.1, .52, .5]]) { ell(sx + x * R, y + z * R, w * R, R * .07, -.15); fill('rgba(255,255,255,.8)'); }
        ell(sx + R * .42, y + R * .4, R * 1.05); g.globalCompositeOperation = 'source-atop'; rad(R * 1.5, [[0, 'rgba(6,8,40,.65)'], [.7, 'rgba(6,8,40,.25)'], [1, 'rgba(6,8,40,0)']], sx + R * .9, y + R * .9); g.restore();
    } else if (P.night > .5) {
        ell(sx, sy, r * 5); rad(r * 5, [[0, 'rgba(206,216,255,.55)'], [.35, 'rgba(160,180,255,.2)'], [1, 'rgba(160,180,255,0)']]);
        ell(sx, sy, r * 1.15); fill(orb('#fff3d0', sx, sy, r * 1.15));
        for (const [x, y, z] of [[-.35, -.2, .22], [.34, .28, .28], [.1, -.56, .14], [-.18, .5, .13], [.55, -.2, .1]]) { ell(sx + x * r, sy + y * r, z * r); fill('rgba(205,190,150,.5)'); ell(sx + x * r + 1.5, sy + y * r + 1.5, z * r * .8); fill('rgba(255,246,214,.35)'); }
    } else {
        const R = r * 9;
        ell(sx, sy, R); rad(R, [[0, alpha(P.sun, .95)], [.22, alpha(P.sun, .5)], [.55, alpha(P.sun, .16)], [1, alpha(P.sun, 0)]]);
        for (let i = 0; i < 12; i++) { const w = .07 + .05 * (i % 3), z = i * TAU / 12 + .2, l = R * (.7 + .3 * (i % 2)); g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + Math.cos(z - w) * l, sy + Math.sin(z - w) * l); g.lineTo(sx + Math.cos(z + w) * l, sy + Math.sin(z + w) * l); g.closePath(); rad(l, [[0, 'rgba(255,255,255,.28)'], [.4, 'rgba(255,255,255,.12)'], [1, 'rgba(255,255,255,0)']]); }
        ell(sx, sy, r * 1.34); fill(alpha(P.sun, .5)); ell(sx, sy, r * 1.04); rad(r * 1.04, [[0, P.core], [.62, P.core], [1, P.sun]]);
    }
    // Lumière qui se pose sur toute la scène, en très basse définition.
    bloom.width = Math.ceil(W / 8); bloom.height = Math.ceil(H / 8);
    setCtx(bloom.getContext('2d'));
    g.scale(1 / 8, 1 / 8);
    const B = Math.max(W, H) * .85, by = sea ? -H * .1 : sy;
    ell(sx, by, B); rad(B, [[0, alpha(sea ? '#bff8ff' : moon || P.night > .5 ? '#8fa6ff' : P.sun, .5)], [.3, alpha(sea ? '#7fe0f0' : P.sun, P.night > .5 || moon ? .06 : .2)], [1, alpha(P.sun, 0)]], sx, by);
    setCtx(old);
}
function drawSky(P, alt) {
    const a = Math.round(clamp((alt - 1500) / 6000, 0, 1) * 20) / 20, key = P.key + a + ':' + W + 'x' + H;
    if (key !== skyKey) { skyKey = key; paintSky(P, a); }
    g.drawImage(skyPic, 0, 0, W, H);
    const dark = P.i === 10 ? 0 : Math.max(P.night, a);
    if (dark > .05) {
        for (let i = 0; i < 90; i++) { const x = ((hh(i, 1) * W * 1.2 - cam.x * .02) % W + W) % W, y = hh(i, 2) * H * .8, s = .7 + hh(i, 3) ** 3 * 2; g.globalAlpha = dark * (.35 + .65 * Math.abs(Math.sin(clock * 1.3 + i))); ell(x, y, s); fill(i % 7 ? '#ffffff' : i % 2 ? '#ffd9a8' : '#a8d4ff'); if (s > 1.9) { seg(x - s * 3, y, x + s * 3, y); line(.8, 'rgba(255,255,255,.7)'); seg(x, y - s * 3, x, y + s * 3); line(.8, 'rgba(255,255,255,.7)'); } }
        const s = (clock % 7) / .9; // étoile filante
        if (s < 1) { const x = W * (.15 + hh(Math.floor(clock / 7), 5) * .5) + s * 260, y = H * .08 + s * 110; g.globalAlpha = dark * Math.sin(s * Math.PI); seg(x - 80, y - 34, x, y); line(2.5, '#ffffff'); }
    }
    if (P.i === 6 && P.night > .3 && !CALM) for (let k = 0; k < 3; k++) { // aurore
        g.beginPath();
        for (let i = 0; i <= 14; i++) g.lineTo(W * i / 14, H * (.22 + k * .07) + Math.sin(i * .6 + clock * (.25 + k * .08) + k) * H * .05);
        for (let i = 14; i >= 0; i--) g.lineTo(W * i / 14, H * (.05 + k * .05) + Math.sin(i * .5 + clock * .2 + k * 2) * H * .05);
        g.closePath(); g.globalAlpha = P.night * (.18 + .05 * Math.sin(clock + k));
        const q = g.createLinearGradient(0, H * (.03 + k * .05), 0, H * (.26 + k * .07)), c = ['#5ef5c0', '#5bc8f5', '#b48bff'][k]; q.addColorStop(0, alpha(c, 0)); q.addColorStop(1, c); fill(q);
    }
    g.globalAlpha = 1;
}

// Couche de parallaxe : f = 0 immobile, 1 = vitesse du sol.
function layer(f, w, cb) {
    const k = cam.k, off = cam.x * f, a = Math.floor((off - W / 2 / k) / w) - 1, b = Math.ceil((off + W / 2 / k) / w) + 1;
    for (let i = a; i <= b; i++) cb(i, (i * w - off) * k + W / 2);
}
const eachSet = (P, cb) => { for (const [i, a] of P.mix) { g.globalAlpha = a; cb(i, PAL[i], a); } g.globalAlpha = 1; };
// Monde d’un élément selon l’endroit où il entre à l’écran : il n’en change plus ensuite.
const worldAt = (x) => world.biome(x + BIOME_W * .07);
const WOOD = [1, .42, 1, 1, .6, .8, 1, 1, .7, .6, .8, .3]; // densité des bois, par monde
const hillY = (u, s) => .5 + .27 * Math.sin(u / 250 + s) + .13 * Math.sin(u / 104 + s * 2.3) + .1 * Math.sin(u / 610 + s * .7);

// end : en dessous, la couche suivante recouvre tout, inutile de peindre.
function hills(f, y, A, c, s, bush, end) {
    const k = cam.k, st = bush ? 9 : 18;
    if (y - A * k * 1.2 > H) return;
    const B = Math.min(H + 10, end);
    const top = () => { for (let x = -20; x <= W + 20; x += st) { const u = cam.x * f + (x - W / 2) / k; g.lineTo(x, y - (hillY(u, s) * A + (bush ? 7 * Math.abs(Math.sin(u / 11)) + 6 * Math.abs(Math.sin(u / 17 + 1)) : 0)) * k); } };
    g.beginPath(); g.moveTo(-20, B); top(); g.lineTo(W + 20, B); g.closePath();
    g.save(); g.translate(0, y); g.scale(1, k); g.fillStyle = vol(c, -A, 40, .26, -.16); g.fill(); g.restore();
    g.beginPath(); top(); line(2.5 * k, alpha(tone(c, .6), .55));
}
function mist(y, h, c, a, end) {
    if (y - h > H) return;
    const q = grad('mist' + c, () => main.createLinearGradient(0, -1, 0, 0), () => [[0, alpha(c, 0)], [1, alpha(c, 1)]]);
    g.save(); g.globalAlpha = a; g.translate(0, y); g.scale(1, h); g.fillStyle = q; g.fillRect(0, -1, W, 1); g.restore();
    end = Math.min(H, end);
    if (y < end) { g.globalAlpha = a; g.fillStyle = c; g.fillRect(0, y, W, end - y); g.globalAlpha = 1; }
}

const balloonPic = (c) => sprite('balloon' + c, 110, 150, () => { g.translate(0, -62); seg(-16, 28, -9, 46, 9, 46, 16, 28); line(2, '#6b4a3a'); rr(-11, 44, 22, 15, 4); fill(vol('#b97434', 44, 59)); line(2.5, '#5f3a1c'); const b = () => { g.beginPath(); g.moveTo(-15, 30); g.bezierCurveTo(-64, -10, -44, -76, 0, -76); g.bezierCurveTo(44, -76, 64, -10, 15, 30); g.closePath(); }; b(); fill(orb(c, 0, -26, 52)); g.save(); b(); g.clip(); for (const q of [-30, 30]) { ell(q, -22, 10, 60); fill('rgba(255,255,255,.75)'); } ell(0, -22, 9, 62); fill('rgba(255,255,255,.6)'); g.restore(); b(); line(3, tone(c, -.45)); });
const whalePic = () => sprite('whale', 260, 120, () => { g.translate(0, -56); g.beginPath(); g.moveTo(-70, 0); g.bezierCurveTo(-40, -52, 60, -56, 104, -8); g.bezierCurveTo(112, 22, 40, 44, -10, 32); g.quadraticCurveTo(-50, 24, -84, -8); g.lineTo(-120, -34); g.quadraticCurveTo(-96, -20, -92, -22); g.quadraticCurveTo(-96, -34, -84, -46); g.quadraticCurveTo(-82, -20, -70, 0); g.closePath(); fill(vol('#2f86b8', -50, 40, .3, -.2)); g.beginPath(); g.moveTo(104, -6); g.bezierCurveTo(112, 22, 40, 44, -10, 32); g.quadraticCurveTo(50, 20, 104, -6); g.closePath(); fill('rgba(226,248,255,.7)'); ell(74, -10, 3.4); fill('#0e2a44'); g.beginPath(); g.moveTo(20, 18); g.quadraticCurveTo(6, 44, -16, 46); g.quadraticCurveTo(-6, 26, 2, 14); g.closePath(); fill('#2874a4'); });
const satPic = () => sprite('sat', 150, 90, () => { g.translate(0, -45); for (const s of [-1, 1]) { rr(s * 46 - 22, -15, 44, 30, 3); fill(vol('#3f6fe0', -15, 15)); line(2.5, '#1a2050'); for (const x of [-11, 0, 11]) { seg(s * 46 + x, -15, s * 46 + x, 15); line(1.5, 'rgba(255,255,255,.5)'); } } seg(-24, 0, 24, 0); line(5, '#aeb6d2'); rr(-14, -18, 28, 36, 5); fill(cyl('#ffd04a', -14, 14)); line(3, '#1a2050'); ell(0, -24, 13, 6); fill('#e8ecf8'); line(2.5, '#1a2050'); });
// Grands repères du ciel, entre les reliefs et le parcours.
function travellers(P, base) {
    const k = cam.k;
    if (P.air === 'none' && P.i !== 11) return;
    layer(.2, 1500, (i, x) => {
        if (hh(i, 8) < .3) return;
        const y = base(.2) - (330 + hh(i, 10) * 260) * k + Math.sin(clock * .6 + i) * 7, n = ((i % 3) + 3) % 3;
        if (P.i === 10) at(x + 300 * k + clock * 9 % 60, y + 90 * k, Math.sin(clock * .5 + i) * .06, () => { g.globalAlpha = .75; put2(whalePic(), 0, 60 * k, k * 1.25); g.globalAlpha = 1; });
        else if (P.i === 11) at(x + 300 * k, y - 60 * k, .3 + Math.sin(clock * .3 + i) * .2, () => put2(satPic(), 0, 45 * k, k));
        else put2(balloonPic(['#ff5f7e', '#ffb53d', '#8f7bff'][n]), x + 300 * k, y + 60 * k, k * .95);
    });
}

const fishPic = (c) => sprite('fish' + c, 44, 28, () => { g.translate(0, -14); poly(-8, 0, -20, -9, -20, 9); fill(tone(c, -.15)); ell(2, 0, 14, 8); fill(vol(c, -8, 8, .4, -.2)); ell(9, -2, 2); fill('#12304a'); seg(-1, -6, -1, 6); line(2.5, 'rgba(255,255,255,.7)'); });
const jellyPic = () => sprite('jelly', 90, 130, () => { for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * 11, -70); g.bezierCurveTo(i * 11 - 10, -48, i * 11 + 10, -30, i * 11 - 3, -8 - Math.abs(i) * 6); line(4, 'rgba(255,170,230,.75)'); } g.beginPath(); g.moveTo(-36, -68); g.bezierCurveTo(-36, -132, 36, -132, 36, -68); for (let i = 2; i >= -1; i--) g.quadraticCurveTo((i - .5) * 18 + 9, -58, (i - 1) * 18, -68); g.closePath(); fill(vol('#ff9fe0', -118, -62, .5, -.1)); line(2.5, 'rgba(255,255,255,.75)'); });
const rockPic = (v) => sprite('aster' + v, 110, 90, () => { g.translate(0, -44); g.beginPath(); for (let i = 0; i < 11; i++) { const a = i * TAU / 11, r = 32 + hh(i, v) * 13; g.lineTo(Math.cos(a) * r * 1.15, Math.sin(a) * r * .85); } g.closePath(); fill(vol('#9a94b8', -36, 36, .3, -.4)); line(3, '#3a3658'); for (const [x, y, r] of [[-12, -8, 8], [12, 8, 10], [14, -16, 5]]) { ell(x, y, r, r * .75); fill('rgba(40,34,70,.35)'); } });
// Nuages traversés en altitude (ou poissons, ou astéroïdes) : ils rendent la vitesse et la hauteur visibles.
function highSky(P) {
    const k = cam.k, f = .78, cw = 620, ch = 430, ox = cam.x * f, oy = cam.y * f, hw = W / 2 / k, hhh = H / 2 / k;
    if (-cam.y + hhh < 620 / f) return;
    const tint = mixCol(P.sky[1], '#ffffff', P.night > .5 ? .12 : .5), j0 = Math.floor((oy - hhh) / ch) - 1, j1 = Math.min(-2, Math.ceil((oy + hhh) / ch) + 1);
    for (let i = Math.floor((ox - hw) / cw) - 1; i <= Math.ceil((ox + hw) / cw); i++) for (let j = j0; j <= j1; j++) {
        const r = hh(i, j * 3 + 1);
        if (r < .4) continue;
        const x = (i * cw + hh(i, j + 40) * 300 - ox) * k + W / 2, y = (j * ch + hh(i, j + 60) * 240 - oy) * k + H / 2, z = k * (.9 + hh(i, j + 80) * .8);
        if (P.i === 10) {
            if (r > .82) put2(jellyPic(), x, y + Math.sin(clock * 1.4 + i) * 12 * k, z);
            else for (let n = 0; n < 6; n++) put2(fishPic(['#ffb53d', '#ff7f9a', '#7fe8ff'][((i + j) % 3 + 3) % 3]), x + (hh(n, i) * 150 + (clock * 40) % 80) * k, y + (hh(n, j) * 90 + Math.sin(clock * 3 + n) * 5) * k, z * .85);
        } else if (P.i === 11) at(x, y, clock * .25 * (r - .7) * 3 + i, () => put2(rockPic(((i % 3) + 3) % 3), 0, 44 * z * .8, z * .8));
        else { const s = cloud(((i + j) % 3 + 3) % 3, tint); g.globalAlpha = .9 * Math.max(.45, P.cl); g.drawImage(s, x, y, s.w * z, s.h * z); g.globalAlpha = 1; }
    }
}

function backdrop(P) {
    const k = cam.k, gy = world.ground(cam.x), base = (f) => H / 2 + (gy * f - cam.y * f + (1 - f) * .24 * H / k) * k, alt = -cam.y, z0 = Math.max(.62, k);
    const far = base(.1), mid = base(.26), near = base(.5), floor = base(1) + 150 * k, tint = mixCol(P.sky[1], '#ffffff', P.night > .5 ? .12 : .45), dim = P.night > .5;
    if (P.cl > .05) layer(.05, 460, (i, x) => { const s = cloud(((i % 3) + 3) % 3, tint), z = .95 + hh(i, 5) * .55; g.globalAlpha = .62 * P.cl; g.drawImage(s, x + hh(i, 6) * 200 * k, H * (.2 + hh(i, 7) * .2) + alt * .02 * k, s.w * z * z0, s.h * z * z0); });
    g.globalAlpha = 1;
    eachSet(P, (bi, Q, al) => {
        if (Q.set === 'sea' && far - 70 * k < H) { // mer : horizon fixe, reflets
            const top = far - 78 * k;
            g.save(); g.translate(0, far + 40 * k); g.scale(1, 118 * k); g.fillStyle = vol('#2fa9d8', -1, 0, .34, -.16); g.fillRect(0, -1, W, 1); g.restore();
            g.lineCap = 'round';
            for (let i = 0; i < 46; i++) { const y = top + 6 * k + hh(i, 41) ** 1.6 * 98 * k, x = ((hh(i, 42) * W * 1.2 - cam.x * .12 * k + Math.sin(clock * .7 + i) * 8) % W + W) % W, w = (6 + 22 * (y - top) / (100 * k)) * k; g.globalAlpha = al * (.25 + .5 * Math.abs(Math.sin(clock * 1.6 + i * 1.7))); seg(x, y, x + w, y); line(2 * k, '#ffffff'); }
            for (let i = 0; i < 18; i++) { const y = top + (4 + i * 5.4) * k, w = (10 + i * 3.6 + Math.sin(clock * 2.4 + i * 1.3) * 8) * k; g.globalAlpha = al * .5 * (1 - i / 20); seg(W * .8 - w, y, W * .8 + w, y); line(2.6 * k, '#fff6c9'); } // reflet du soleil
            g.globalAlpha = al;
            layer(.14, 620, (i, x) => { if (hh(i, 43) < .45) return; at(x + hh(i, 44) * 300 * k, top + 34 * k + Math.sin(clock * 1.2 + i) * 2, Math.sin(clock + i) * .04, () => { g.scale(k * .8, k * .8); poly(-26, -6, 26, -6, 17, 8, -18, 8); fill('#f4f7fc'); line(2.5, '#49627e'); seg(0, -6, 0, -60); line(3, '#6e4c36'); poly(3, -58, 3, -10, 28, -12); fill(hh(i, 45) > .5 ? '#ff6f61' : '#ffd166'); poly(-3, -50, -3, -10, -20, -12); fill('#ffffff'); }); });
        }
        if (far - 290 * k < H) layer(.1, 520, (i, x) => { const v = ((i % 3) + 3) % 3; if (Q.set === 'sea' && v === 1) return; put2(sprite(bi + 'far' + v, 780, 290, () => FAR[Q.set](Q, v), 1.3), x + hh(i, 2) * 90 * k, Q.set === 'sea' ? far - 70 * k : far + 8 * k, k * (.86 + hh(i, 3) * .24)); });
    });
    if (far < H) { g.fillStyle = tone(P.mid, .12); g.fillRect(0, far + 4 * k, W, Math.max(0, Math.min(H, mid + 6 * k) - far)); }
    mist(far + 10 * k, 170 * k, P.haze, dim ? .5 : .62, mid + 6 * k);
    if (P.cl > .05) layer(.14, 640, (i, x) => { const s = cloud(((i * 7 % 3) + 3) % 3, tint), z = .62 + hh(i, 25) * .34; g.globalAlpha = .96 * P.cl; g.drawImage(s, x + hh(i, 26) * 320 * k - clock * 5 % 10, H * (.04 + hh(i, 27) * .22) + alt * .07 * k, s.w * z * z0, s.h * z * z0); });
    g.globalAlpha = 1;
    travellers(P, base);
    hills(.26, mid, 150, P.mid, 1.7, false, near + 6 * k);
    if (mid - 260 * k < H) {
        layer(.26, 46, (i, x) => { const r = hh(i, 61), u = i * 46; if (r < .5) return; const y = mid - hillY(u, 1.7) * 150 * k; g.globalAlpha = .5; ell(x, y + (10 + r * 46) * k, (7 + r * 9) * k, (3 + r * 3) * k); fill(tone(P.mid, r > .75 ? .22 : -.16)); g.globalAlpha = 1; });
        layer(.26, 62, (i, x) => { // petits bois au loin
            const u = i * 62, bi = worldAt((u - 700) / .26 + 700);
            if (hh(i, 91) > WOOD[bi] * .54) return;
            const y = mid - hillY(u, 1.7) * 150 * k;
            g.globalAlpha = .82; put2(mini(bi, hh(i, 92) > .62 ? 1 : 0), x, y + (6 + hh(i, 93) * 20) * k, k * (.44 + hh(i, 94) * .2)); g.globalAlpha = 1;
        });
        layer(.26, 880, (i, x) => {
            const u = i * 880 + 300, bi = worldAt((u - 700) / .26 + 700), y = mid - hillY(u, 1.7) * 150 * k + 6 * k, X = x + 300 * k;
            ell(X, y + 3 * k, 60 * k, 11 * k); fill(tone(P.mid, .2));
            put2(sprite(bi + 'land', 130, 136, LAND[bi]), X, y + 6 * k, k);
            if (bi === 0) at(X, y - 76 * k, clock * .9 + i, () => { g.scale(k, k); for (let b = 0; b < 4; b++) { g.rotate(Math.PI / 2); seg(0, 0, 0, -48); line(3, '#8a6a50'); poly(1, -14, 12, -16, 12, -48, 1, -48); fill('rgba(255,255,255,.92)'); line(1.5, '#a08468'); } ell(0, 0, 4); fill('#8a5a3a'); });
            if (bi === 8) at(X, y - 56 * k, clock * .4, () => { g.scale(k, k); for (let b = 0; b < 10; b++) { g.rotate(TAU / 10); seg(0, 0, 0, -46); line(1.6, '#b7a8ff'); glow(0, -46, 13, b % 2 ? '#ffe06a' : '#ff6fb5', .9); ell(0, -46, 4.4); fill(b % 2 ? '#ffe06a' : '#ff6fb5'); } ell(0, 0, 5); fill('#ffffff'); });
            if (bi === 3 || bi === 9) for (let j = 0; j < 4; j++) { const t = (clock * .28 + j / 4) % 1, v = bi === 9; g.globalAlpha = (1 - t) * .55; ell(X + ((v ? 0 : 19) + t * 26 + Math.sin(t * 6) * 4) * k, y - ((v ? 96 : 68) + t * 60) * k, ((v ? 9 : 5) + t * (v ? 24 : 13)) * k); fill(v ? mixCol('#ffb060', '#5a3a4a', Math.round(t * 8) / 8) : '#ffffff'); }
            g.globalAlpha = 1;
        });
    }
    mist(mid + 26 * k, 120 * k, P.haze, dim ? .3 : .4, near + 6 * k);
    if (P.air !== 'none') layer(.36, 620, (i, x) => { // oiseaux ou bancs de poissons
        if (hh(i, 11) < .4) return;
        const y = base(.36) - (240 + hh(i, 12) * 420) * k, f = Math.sin(clock * 7 + i * 2) * 8;
        if (P.air === 'fish') { for (let j = 0; j < 7; j++) put2(fishPic(['#ffb53d', '#ff7f9a', '#7fe8ff'][((i % 3) + 3) % 3]), x + (hh(j, i) * 170 + hh(i, 13) * 260 + clock * 22 % 90) * k, y + (120 + hh(j, i + 3) * 90 + Math.sin(clock * 3 + j) * 5) * k, k * .8); return; }
        for (let j = 0; j < 3; j++) { const bx = x + (j * 34 + hh(i, 13) * 300) * k, by = y + (j === 1 ? -12 : 4) * k; g.beginPath(); g.moveTo(bx - 13 * k, by - f * k); g.quadraticCurveTo(bx - 5 * k, by - 7 * k, bx, by); g.quadraticCurveTo(bx + 5 * k, by - 7 * k, bx + 13 * k, by - f * k); g.quadraticCurveTo(bx + 5 * k, by - 2 * k, bx, by + 4 * k); g.quadraticCurveTo(bx - 5 * k, by - 2 * k, bx - 13 * k, by - f * k); fill(dim ? '#c3c9ff' : 'rgba(52,70,118,.85)'); }
    });
    if (near - 220 * k < H) layer(.5, 58, (i, x) => { // lisière sur la colline la plus proche
        const u = i * 58, bi = worldAt((u - 700) / .5 + 700);
        if (hh(i, 95) > WOOD[bi] * .7) return;
        const y = near - hillY(u, 4.1) * 92 * k;
        put2(mini(bi, hh(i, 96) > .58 ? 1 : 0), x + hh(i, 98) * 24 * k, y + 12 * k, k * (.74 + hh(i, 97) * .42), hh(i, 99) > .5 ? 1 : -1);
    });
    hills(.5, near, 92, P.near, 4.1, P.bush, floor);
    mist(near + 60 * k, 90 * k, P.haze, dim ? .12 : .2, floor);
    highSky(P);
    const tb = base(.74);
    if (tb - 220 * k < H) layer(.74, 235, (i, x) => {
        if (hh(i, 14) < .2) return;
        const bi = worldAt((i * 235 - 700) / .74 + 700);
        const r = hh(i, 15), v = r > .84 ? 2 : r > .42 ? 0 : 1, z = k * (.78 + hh(i, 16) * .36), X = x + hh(i, 17) * 90 * k;
        g.globalAlpha = .22; ell(X + 12 * z, tb + 37 * k, 58 * z, 8 * z); fill('#1a1440'); g.globalAlpha = 1;
        put2(sprite(bi + 'tree' + v, 200, 226, () => TREES[bi][v](PAL[bi].leaf)), X, tb + 40 * k, z, bi !== 8 && hh(i, 18) > .5 ? 1 : bi === 8 ? 1 : -1);
    });
}

// Ombre portée au pied des objets.
const shade = (x, w, a = .26) => { const y = world.ground(x); g.save(); g.translate(x - w * .12, y + 7); g.rotate(Math.atan(world.slope(x))); ell(0, 0, w, 7); fill('rgba(20,16,50,' + a + ')'); g.restore(); };

// Grain du sol : une petite tuile répétée, une seule pour tous les mondes.
let grainP = null;
function grain() {
    if (!grainP) {
        const c = document.createElement('canvas'), x = c.getContext('2d');
        c.width = c.height = 192;
        for (let i = 0; i < 260; i++) { const r = .8 + hh(i, 1) ** 3 * 3.4, a = hh(i, 2) * 192, b = hh(i, 3) * 192; x.fillStyle = i % 2 ? 'rgba(255,255,255,.13)' : 'rgba(20,5,30,.15)'; for (const [p, q] of [[0, 0], [192, 0], [-192, 0], [0, 192], [0, -192]]) { x.beginPath(); x.ellipse(a + p, b + q, r * 1.5, r, 0, 0, TAU); x.fill(); } }
        grainP = main.createPattern(c, 'repeat');
    }
    return grainP;
}
const BURIED = [ // trésors enfouis, un par monde
    (c) => boneShape(c), (c) => { g.beginPath(); g.moveTo(0, 9); for (let i = -2; i <= 2; i++) g.lineTo(i * 6, -9 + Math.abs(i) * 4); g.closePath(); fill(c); }, (c) => boneShape(c), () => { poly(-9, 8, -5, -9, 3, -14, 10, 8); fill('rgba(220,244,255,.75)'); },
    (c) => { ell(0, 0, 12, 10); fill(c); ell(-4, -1, 3, 4); ell(4, -1, 3, 4); fill('rgba(60,20,10,.6)'); rr(-5, 8, 10, 5, 1); fill(c); }, () => { ell(0, 0, 9); fill('#ff8fc8'); ell(-3, -3, 2.6, 1.8); fill('#ffffff'); poly(-8, 0, -17, -6, -17, 6); fill('#ff8fc8'); poly(8, 0, 17, -6, 17, 6); fill('#ff8fc8'); },
    () => { glow(0, 0, 26, '#9b8bff', .7); poly(-7, 8, -9, -4, 0, -14, 8, -3, 6, 8); fill('#b9a8ff'); }, (c) => { rr(-10, -12, 20, 24, 4); fill(c); ell(-4, -3, 2.4); fill('rgba(50,30,20,.6)'); ell(4, -3, 2.4); fill('rgba(50,30,20,.6)'); rr(-5, 4, 10, 3, 1); fill('rgba(50,30,20,.6)'); },
    () => { rr(-34, -7, 68, 14, 7); fill(vol('#7d88ac', -7, 7)); rr(-12, -10, 9, 20, 2); fill('#98a4c6'); rr(12, -10, 9, 20, 2); fill('#98a4c6'); }, () => { glow(0, 0, 40, '#ff6a2a', .8); ell(0, 0, 17, 7, .3); fill('#ff8a2e'); ell(-3, -1, 9, 3, .3); fill('#ffe06a'); },
    () => { star(0, 0, 11, 5, .5); fill('#ff9a6a'); }, () => { glow(0, 0, 30, '#7fe8ff', .7); poly(-8, 9, -10, -3, -1, -15, 9, -4, 7, 9); fill('#a8f0ff'); },
];
const boneShape = (c) => { g.beginPath(); g.arc(-13, -4, 5, 2.2, 5.4); g.lineTo(10, -3); g.arc(13, -4, 5, 4, 7.4); g.arc(13, 4, 5, 5.2, 8.6); g.lineTo(-10, 3); g.arc(-13, 4, 5, .9, 4.1); g.closePath(); fill(c); };

function terrain(P, l, r) {
    const bot = cam.y + H / cam.k / 2 + 10, a = Math.floor(l / 24) * 24;
    if (world.ground(cam.x) - 90 > bot) return;
    if (soilKey !== P.key) { soilKey = P.key; soilG = main.createLinearGradient(0, -30, 0, 380); soilG.addColorStop(0, tone(P.soil[0], .1)); soilG.addColorStop(.45, mixCol(P.soil[0], P.soil[1], .5)); soilG.addColorStop(1, P.soil[1]); }
    const edge = (o, A, f) => { for (let x = a; x <= r + 24; x += 24) g.lineTo(x, world.ground(x) + o + (A ? Math.sin(x * f + o) * A : 0)); };
    const body = () => { g.beginPath(); g.moveTo(a, bot); edge(0); g.lineTo(r + 30, bot); g.closePath(); };
    body(); fill(soilG);
    for (const [o, w, q] of [[74, 20, .42], [138, 30, .34], [228, 40, .28]]) { // strates
        if (world.ground(cam.x) + o > bot + 40) break;
        g.beginPath(); edge(o, 7, .011); for (let x = Math.ceil(r / 24) * 24 + 24; x >= a; x -= 24) g.lineTo(x, world.ground(x) + o + w + Math.sin(x * .017 + o) * 7); g.closePath(); g.globalAlpha = q; fill(P.soil[2]);
        g.beginPath(); edge(o, 7, .011); line(2, alpha(tone(P.soil[0], .4), .5));
    }
    g.globalAlpha = 1;
    if (rich) { body(); fill(grain()); }
    for (let x = Math.floor(l / 96) * 96; x < r; x += 96) { // cailloux, racines et trésors enfouis
        const i = Math.round(x / 96), y = world.ground(x) + 54 + hh(i, 20) * 190, px = x + hh(i, 21) * 80, s = 5 + hh(i, 22) * 12;
        if (P.bush && hh(i, 26) > .62) { const ry = world.ground(px) + 16; g.beginPath(); g.moveTo(px, ry); g.bezierCurveTo(px + 8, ry + 14, px - 10, ry + 26, px + 4, ry + 44); line(4, alpha(tone(P.soil[1], -.15), .55)); seg(px, ry + 20, px + 13, ry + 32); line(2.5, alpha(tone(P.soil[1], -.15), .55)); }
        if (y > bot + 20) continue;
        if (hh(i, 25) > .86) at(px, y + 14, (hh(i, 24) - .5) * (P.i === 8 ? .1 : 2), () => BURIED[P.i](alpha(tone(P.soil[0], .62), .88)));
        else at(px, y, hh(i, 24) - .5, () => { ell(1, 2.5, s + 1.5, s * .66 + 1.5); fill(alpha(tone(P.soil[1], -.4), .5)); ell(0, 0, s, s * .66); fill(vol(tone(P.soil[2], .18), -10, 10, .3, -.3)); ell(-s * .25, -s * .24, s * .48, s * .18, -.2); fill(alpha('#ffffff', .3)); });
    }
    const A = P.flat ? 0 : 1, band = (o, c, q) => { g.beginPath(); edge(0); for (let x = Math.ceil(r / 24) * 24 + 24; x >= a; x -= 8) g.lineTo(x, world.ground(x) + o + A * (q ? Math.abs(Math.sin(x * .058 + o)) * q + Math.sin(x * .021) * 3 : 0)); g.closePath(); fill(c); };
    band(30, alpha(tone(P.soil[1], -.4), .28), 14); band(25, alpha(tone(P.soil[1], -.4), .4), 13); band(19, P.grass[2], 13); band(13, P.grass[1], 11); band(5, P.grass[0], 3);
    if (P.flat) { // trottoir : dalles et bordure
        for (let x = Math.floor(l / 64) * 64; x < r; x += 64) { const y = world.ground(x); seg(x, y + 1, x - 5, y + 17); line(2, 'rgba(40,46,80,.45)'); }
    } else {
        g.beginPath(); // brins d’herbe
        const st = cam.k < .6 ? 14 : 8, sway = Math.sin(clock * 1.6) * 2;
        for (let x = Math.floor(l / st) * st; x < r; x += st) { const i = Math.round(x / st), y = world.ground(x), h = 4 + hh(i, 31) * (P.bush ? 10 : 6), q = (hh(i, 32) - .5) * 9 + sway * hh(i, 33); g.moveTo(x - 3, y + 2); g.lineTo(x + q, y - h); g.lineTo(x + 3, y + 2); }
        fill(P.grass[1]);
    }
    if (P.i === 9) for (let x = Math.floor(l / 130) * 130; x < r; x += 130) { const i = Math.round(x / 130), y = world.ground(x); if (hh(i, 27) < .4) continue; g.globalAlpha = .6 + .4 * Math.sin(clock * 2 + i); seg(x, y + 6, x + 12, y + 18, x + 5, y + 32, x + 20, y + 48); line(6, '#e0452a'); seg(x, y + 6, x + 12, y + 18, x + 5, y + 32, x + 20, y + 48); line(2.4, '#ffd75e'); g.globalAlpha = 1; }
    g.beginPath(); edge(.5); line(2.4, alpha(tone(P.grass[0], .6), .85));
    for (const c of world.chunks) for (const p of c.patches) if (p.x + p.w > l && p.x - p.w < r) drawPatch(p);
    for (let x = Math.floor(l / 270) * 270; x < r + 60; x += 270) { // buissons, barrières, rochers
        const i = Math.round(x / 270), q = hh(i, 51), X = x + hh(i, 52) * 190;
        if (q < .28 || X < 160 || world.surface(X).id) continue;
        const bi = worldAt(X), v = q > .66 ? 1 : 0;
        put2(sprite(bi + 'prop' + v, 130, 100, () => { g.translate(0, -8); PROPS[bi][v](PAL[bi].leaf); }), X, world.ground(X) + 10, .82 + hh(i, 53) * .34);
    }
    if (P.fl) for (let x = Math.floor(l / 58) * 58; x < r; x += 58) { // fleurs
        const i = Math.round(x / 58), h = hh(i, 30), px = x + h * 36, y = world.ground(px);
        if (h < .58 || world.surface(px).id) continue;
        const q = 9 + hh(i, 34) * 10, c = P.fl[((i % P.fl.length) + P.fl.length) % P.fl.length], w = Math.sin(clock * 1.6 + i) * 1.4;
        if (P.night > .5) glow(px + w, y - q - 3, 16, c, .5);
        g.beginPath(); g.moveTo(px, y + 2); g.quadraticCurveTo(px - 1, y - q * .5, px + w, y - q); line(2.4, P.grass[2]); ell(px + 4, y - q * .4, 4, 1.8, -.5); fill(P.grass[2]);
        for (let j = 0; j < 5; j++) { ell(px + w + Math.cos(j * 1.257) * 4, y - q - 3 + Math.sin(j * 1.257) * 4, 3); fill(c); } ell(px + w, y - q - 3, 2.4); fill('#ffb52e');
    }
}

function drawPatch(p) {
    const C = PATCH_DRAW[p.t], n = 16, x0 = p.x - p.w / 2, dx = p.w / n, sand = p.t === 'sand', ice = p.t === 'ice', wet = p.t === 'water', hot = p.t === 'lava', cold = hot && p.n > 3, G0 = (i) => world.ground(x0 + i * dx);
    const lift = (i) => (sand ? 5 + Math.abs(Math.sin(i * 1.3 + p.x)) * 7 : wet || hot ? Math.sin(i * 1.1 + clock * (hot ? 2 : 3)) * 2 : ice ? 3 : 2) * (i % n ? 1 : 0);
    if (hot && !cold) glow(p.x, G0(8) - 10, p.w * .62, '#ff7a2e', .55 + .12 * Math.sin(clock * 3));
    g.beginPath();
    for (let i = 0; i <= n; i++) g.lineTo(x0 + i * dx, G0(i) - lift(i));
    for (let i = n; i >= 0; i--) g.lineTo(x0 + i * dx, G0(i) + (ice ? 16 : wet ? 46 : 34) * Math.sin(i / n * Math.PI) ** (wet ? .6 : 1));
    g.closePath();
    g.save(); g.translate(0, world.ground(p.x)); g.fillStyle = vol(cold ? '#5c3f48' : C[0], -12, wet ? 46 : 34, .3, -.34); g.fill(); g.restore(); line(4);
    for (let i = 1; i < n; i++) {
        const x = x0 + i * dx, y = G0(i);
        if (sand) { ell(x, y + 6 + hh(i, 2) * 9, 2.4); fill(i % 2 ? C[1] : C[2]); }
        else if (ice) { if (i % 3 === 0) { seg(x, y + 2, x + 16, y + 9); line(2.5, 'rgba(255,255,255,.75)'); } }
        else if (wet) { const q = Math.sin(clock * 1.5 + i * 1.9); g.globalAlpha = .35 + .35 * Math.abs(q); seg(x - 9, y + 8 + hh(i, 6) * 16, x + 9 + q * 4, y + 8 + hh(i, 6) * 16); line(2.5, '#ffffff'); g.globalAlpha = 1; }
        else if (hot) { if (cold) { if (i % 3 === 1) { seg(x - 8, y + 4, x, y + 11, x + 9, y + 6); line(2.5, '#e0452a'); } } else if (i % 2) { ell(x, y + 9 + hh(i, 4) * 8, 13, 4); fill(C[1]); } else { const t = (clock * .9 + hh(i, p.x)) % 1; ell(x, y + 2 - t * 8, 3 + t * 8); fill(alpha('#ffb03d', 1 - t * .7)); if (t < .5) { ell(x + 5, y - 10 - t * 46, 3 * (1 - t)); fill('#ffe06a'); } } }
        else if (i % 3) { ell(x, y + 8 + hh(i, 4) * 8, 13, 3.4); fill(i % 2 ? C[1] : C[2]); } else { const t = (clock * .8 + hh(i, p.x)) % 1; ell(x, y + 2 - t * 7, 3 + t * 7); fill(alpha(C[1], 1 - t * .6)); line(2, C[2]); ell(x - 2, y - t * 8, 1.6); fill('rgba(255,255,255,.7)'); }
    }
    g.beginPath(); for (let i = 1; i <= n - 1; i++) g.lineTo(x0 + i * dx, G0(i) - lift(i) + 3); line(3, 'rgba(255,255,255,' + (sand || wet ? .6 : ice ? .95 : hot ? (cold ? .12 : .5) : .28) + ')');
    if (sand) { const x = p.x + p.w / 2 - 26; at(x, world.ground(x) - 6, .1, () => { poly(-11, 0, -8, -20, 8, -20, 11, 0); fill(cyl('#ff5f7e', -11, 11)); line(3); seg(-5, -20, 0, -31, 5, -20); line(3); }); }
    if (wet) for (const [q, s] of [[.16, 1], [.82, -1]]) { const x = x0 + p.w * q, y = world.ground(x) + 4 + Math.sin(clock * 2 + s) * 1.5; ell(x, y, 17, 5); fill('#4fb85c'); line(2.5, '#1f6a3a'); if (s > 0) { for (let j = 0; j < 5; j++) { ell(x + Math.cos(j * 1.257) * 5, y - 6 + Math.sin(j * 1.257) * 3, 4, 3); fill('#ffb7d5'); } ell(x, y - 7, 2.4); fill('#ffe06a'); } }
}

// Ambiance propre à chaque monde, en espace écran. [nombre, vitesse x, vitesse y]
const AIRS = [[14, 8, -4], [10, 4, 0], [22, -34, 46], [48, -16, 62], [16, 90, 4], [20, -10, 30], [22, 5, -5], [20, -8, 12], [16, 6, -10], [40, 18, -70], [34, 4, -52], [14, 3, 6]];
function ambient(P, high) {
    if (CALM) return;
    eachSet(P, (bi, Q, al) => {
        const [n, vx, vy] = AIRS[bi];
        if (bi < 10) al *= high;
        if (al < .03) return;
        for (let i = 0; i < n; i++) {
            const r = hh(i, 71), q = hh(i, 72), dep = .5 + r * .7;
            const x = (((r * W * 1.4 + clock * vx * dep - cam.x * cam.k * dep * .9 + Math.sin(clock * (.6 + q) + i) * 24) % (W + 80)) + W + 80) % (W + 80) - 40, y = (((q * H * 1.3 + clock * vy * dep - cam.y * cam.k * dep * .5 + Math.cos(clock * .7 + i) * 12) % (H + 60)) + H + 60) % (H + 60) - 30;
            g.globalAlpha = al * (.55 + .4 * q);
            if (bi === 0) { if (i < 6) { if (y > H * .68) continue; const f = Math.abs(Math.sin(clock * 9 + i)); at(x, y, .3, () => { g.fillStyle = ['#ffb53d', '#ff8fc0', '#8fd0ff'][i % 3]; ell(-4 * f - 1, -3, 4.5 * f + 1, 5.5); g.fill(); ell(4 * f + 1, -3, 4.5 * f + 1, 5.5); g.fill(); ell(-3 * f - 1, 3, 3 * f + 1, 3.5); g.fill(); ell(3 * f + 1, 3, 3 * f + 1, 3.5); g.fill(); rr(-1, -6, 2, 11, 1); fill('#3a2b40'); }); } else { ell(x, y, 1.6 + r); fill('#fffbe0'); } }
            else if (bi === 1) { const s = Math.abs(Math.sin(clock * 2 + i * 2)); g.globalAlpha *= s; star(x, y, 5 * s + 1, 4, .25); fill('#ffffff'); }
            else if (bi === 2) at(x, y, clock * (1 + q) + i, () => { g.scale(1, .4 + .6 * Math.abs(Math.sin(clock * 2 + i))); ell(0, 0, 7 * dep, 4 * dep); fill(['#f07a32', '#ffc13d', '#d1402a'][i % 3]); seg(-6 * dep, 0, 6 * dep, 0); line(1, 'rgba(90,30,10,.5)'); });
            else if (bi === 3) { ell(x, y, 1.5 + 2.8 * dep * q); fill('#ffffff'); }
            else if (bi === 4) { seg(x, y, x + 18 + 22 * q, y - 1); line(1.6, 'rgba(255,226,180,.75)'); }
            else if (bi === 5) at(x, y, clock + i, () => { rr(-5, -1.6, 10, 3.2, 1.6); fill(['#ff5f93', '#ffd166', '#5fc8ff', '#7ee08a'][i % 4]); });
            else if (bi === 7 && i % 3 === 0) at(x, y, clock * .8 + i, () => { g.scale(1, .5 + .5 * Math.abs(Math.sin(clock + i))); ell(0, 0, 9 * dep, 4 * dep); fill('#5cc24a'); });
            else if (bi === 9) { const s = .5 + .5 * Math.sin(clock * 6 + i * 2); glow(x, y, 11 * dep, '#ff7a2e', s); ell(x, y, 1.2 + 1.6 * dep); fill(i % 3 ? '#ffc24a' : '#fff0b0'); }
            else if (bi === 10) { const s = 2 + 7 * q * dep; ell(x, y, s); fill('rgba(255,255,255,.14)'); line(1.4, 'rgba(255,255,255,.8)'); ell(x - s * .3, y - s * .3, s * .22); fill('#ffffff'); }
            else if (bi === 11) { ell(x, y, 1 + 1.6 * q); fill('rgba(214,220,246,.8)'); }
            else { const s = .4 + .6 * Math.abs(Math.sin(clock * 1.5 + i * 1.9)), c = bi === 8 ? ['#ff8fd0', '#7fe8ff', '#ffe06a'][i % 3] : bi === 7 ? '#fff6a8' : '#d9ff8a'; glow(x, y, 15 * dep, c, s); ell(x, y, 1.8); fill('#fbffd8'); }
        }
    });
}

// Feuillages flous au tout premier plan.
function foreground() {
    const k = cam.k, y = H + 30 * k + Math.max(0, world.ground(cam.x) - cam.y - .24 * H / k) * k * 1.3;
    if (y - 150 * k > H || mode === 'home' || mode === 'angle' || mode === 'power') return;
    layer(1.5, 760, (i, x) => { if (hh(i, 101) < .45) return; put2(front(worldAt(cam.x)), x + hh(i, 102) * 300 * k, y, k * (.8 + hh(i, 103) * .4)); });
}

function signs(l, r) {
    for (let n = Math.max(1, Math.floor((l - 200) / BIOME_W)); n * BIOME_W < r + 200; n++) { // portique à l’entrée de chaque monde
        const x = n * BIOME_W, bi = world.order[n % world.order.length], c = PAL[bi].leaf, y = world.ground(x);
        if (x < l - 200) continue;
        at(x, y, 0, () => {
            for (const s of [-1, 1]) { const q = world.ground(x + s * 108) - y; ell(s * 108, q + 5, 26, 6); fill('rgba(20,16,50,.25)'); rr(s * 108 - 9, -214, 18, 220 + q, 6); paint(cyl('#f4f7fc', s * 108 - 9, s * 108 + 9), 4); for (let i = 0; i < 6; i++) { poly(s * 108 - 7, -30 - i * 34, s * 108 + 7, -42 - i * 34, s * 108 + 7, -28 - i * 34, s * 108 - 7, -16 - i * 34); fill(c); } ell(s * 108, -220, 12); paint(orb('#ffd04a', s * 108, -220, 12), 3.5); }
            const w = Math.sin(clock * 2 + n) * 3, nm = BIOMES[bi].name.toUpperCase();
            g.beginPath(); g.moveTo(-116, -206); g.quadraticCurveTo(0, -226 + w, 116, -206); g.lineTo(116, -152); g.quadraticCurveTo(0, -172 + w, -116, -152); g.closePath(); paint(vol(c, -216, -150, .28, -.25), 4.5);
            text(nm, 0, -187 + w * .5, Math.min(27, 330 / nm.length), '#ffffff', 6);
        });
    }
    const s = 100 * PPM;
    for (let x = Math.max(1, Math.ceil((l - 100) / s)) * s; x < r + 100; x += s) if (x % BIOME_W) at(x, world.ground(x), 0, () => {
        ell(2, 6, 18, 4); fill('rgba(20,16,50,.25)'); seg(0, 6, 0, -64); line(13); line(7, '#b97434'); rr(-48, -98, 96, 42, 10); paint(vol('#fff3d6', -98, -56, .3, -.1)); rr(-43, -93, 86, 32, 7); line(2.5, '#e0a24a'); text(x / PPM + ' m', 0, -76, 22, INK, 0);
    });
    if (run.best > 0) {
        const x = run.best * PPM;
        if (x > l - 100 && x < r + 100) at(x, world.ground(x), 0, () => {
            seg(0, 6, 0, -190); line(12); line(6, '#f4f7fc'); const w = Math.sin(clock * 4) * 6;
            g.beginPath(); g.moveTo(3, -188); g.quadraticCurveTo(45, -200 + w, 92, -184); g.lineTo(82, -162); g.lineTo(94, -142); g.quadraticCurveTo(45, -156 + w, 3, -142); g.closePath(); paint(vol('#ff4a5e', -194, -142)); text('RECORD', 43, -166 + w * .3, 17, '#fff', 4);
        });
    }
}

// Messages en haut de l’écran : nouveau monde, mission, trophée.
const banners = [];
const banner = (icon, title, sub, c = '#ffd75e') => { if (banners.length < 6) banners.push({ icon, title, sub, c, t: 0 }); };
function drawBanner() {
    const b = banners[0];
    if (!b) return;
    const L = 2.3, q = clamp(Math.min(b.t / .28, (L - b.t) / .3), 0, 1), e = 1 - (1 - q) ** 3, z = Math.min(1, W / 420), w = 344, h = 62;
    if (b.t > L) { banners.shift(); return; }
    at(W / 2, -44 + e * 86, 0, () => {
        g.scale(z, z); g.globalAlpha = q;
        rr(-w / 2, -h / 2 + 5, w, h, 20); fill('rgba(6,30,76,.35)');
        rr(-w / 2, -h / 2, w, h, 20); fill(vol('#1a66c2', -31, 31, .1, -.3)); line(3.5, b.c);
        ell(-w / 2 + 32, 0, 22); fill('rgba(5,32,80,.5)'); g.font = '25px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffffff'; g.fillText(b.icon, -w / 2 + 32, 2);
        const f = (s, y, n, c, wt) => { g.font = wt + ' ' + n + 'px ' + FONT; const m = g.measureText(s).width, v = Math.min(1, (w - 84) / m); g.textAlign = 'left'; g.save(); g.translate(-w / 2 + 64, y); g.scale(v, v); g.fillStyle = c; g.fillText(s, 0, 0); g.restore(); };
        f(b.title, -11, 19, b.c, 700); f(b.sub, 12, 15, '#ffffff', 600);
    });
    g.globalAlpha = 1;
}

/* ---------- Scène ---------- */
function pose(t) {
    const p = { ...STAND, sq: clamp(d.sq * 14, -7, 7), ear: clamp(d.ear, -.3, 1.5) }, sp = Math.hypot(d.vx, d.vy);
    if (mode === 'home' || mode === 'angle' || mode === 'power') {
        const b = Math.sin(t * 3.2);
        return Object.assign(p, { head: b * .05 - (mode === 'home' ? 0 : aim.a * .22), mouth: 'tongue', sq: p.sq + b * .5, ear: Math.sin(t * 2.1) * .08, eye: mode === 'home' && t % 6 > 4.9 ? 'happy' : 'open' });
    }
    if (mode === 'swing') return Object.assign(p, { f: -.3, b: .3, eye: 'wide', mouth: 'sad', head: -.25, ear: .35, look: 0, tail: 0, sq: 3 });
    if (d.hold) return Object.assign(p, d.hold.o.t === 'bubble' ? { eye: 'happy', mouth: 'tongue', f: -.2, b: .2, tail: 1 } : { eye: 'wide', mouth: 'open', f: -1.2, b: 1.2, ear: 1 });
    if (d.star > 0) return Object.assign(p, { f: -1.5, f2: -1.3, b: 1.4, b2: 1.6, eye: 'star', mouth: 'open', tail: 1 });
    const flail = Math.sin(t * 19);
    if (d.still > .25 || mode === 'over') {
        const won = mode === 'over' && run.meters > run.best && overT > .4;
        return won ? Object.assign(p, { mouth: 'tongue', eye: 'star', tail: 1.6, sq: Math.sin(t * 9) * 2 }) : Object.assign(p, { f: -1.35, f2: -1.2, b: 1.35, b2: 1.2, lie: 1, eye: 'dizzy', mouth: 'tongue', tail: .25, head: .18 });
    }
    if (d.boomT < .7) return Object.assign(p, { f: -1.9 + flail * .25, f2: -.7 - flail * .25, b: 1.7 - flail * .25, b2: .6 + flail * .25, eye: 'wide', mouth: 'open', ear: 1.5, tail: 0 });
    if (d.hurtT < .5) return Object.assign(p, { f: -.9, f2: -.3, b: .9, b2: .3, eye: 'x', mouth: 'open', head: -.2 });
    if (d.stuck > 0) return Object.assign(p, { f: -.6, b: .6, eye: 'x', mouth: 'sad', tail: 0 });
    if (d.touch < .1 && sp < 260) { const w = Math.sin(d.x * .09) * clamp(sp / 130, 0, 1); return Object.assign(p, { f: -w * .8, f2: w * .8, b: w * .8, b2: -w * .8, mouth: 'tongue' }); }
    if (d.coinT < .32) return Object.assign(p, { f: -1.5, f2: -1.2, b: 1, b2: 1.2, eye: 'happy', mouth: 'open' });
    if (d.bounceT < .22) return Object.assign(p, { f: -.6, f2: -.2, b: .7, b2: .3, eye: 'happy', mouth: 'open' });
    if (d.open) return Object.assign(p, { f: -.15 + flail * .04, f2: .1, b: .15, b2: -.1, eye: 'happy', mouth: 'tongue' });
    if (d.burn || d.rocketT < .8 || d.vy < 120) return Object.assign(p, { f: -1.45, f2: -1.25, b: 1.3, b2: 1.5, eye: d.burn || d.rocketT < .8 ? 'happy' : 'open', mouth: 'open', tail: .4, head: -.08 });
    return Object.assign(p, { f: -1 + flail * .55, f2: -1 - flail * .55, b: .9 - flail * .5, b2: .9 + flail * .5, eye: d.vy > 620 ? 'wide' : 'open', mouth: d.vy > 620 ? 'open' : 'smile', tail: .3 });
}

const look = { skin: 'caramel', equip: {}, burn: 0, chute: 0, glide: false, still: true, rocketUsed: false, rocketFire: 0, shield: 3, gumUsed: false };
function dogLook() {
    look.skin = S.equip.skin; look.equip = S.equip; look.burn = d.burn ? 1 : 0; look.chute = d.chute; look.still = mode !== 'fly';
    look.glide = mode === 'fly' && d.vy > 60 && d.touch > .1; look.rocketUsed = !!G.rocket && !d.rocket; look.rocketFire = clamp(1 - d.rocketT / .8, 0, 1); look.shield = d.shield; look.gumUsed = !d.gum;
    return look;
}

function drawRibbon() {
    const n = ribbon.length;
    if (n < 6) return;
    const cs = ['#ff4a5e', '#ff9b45', '#ffe06a', '#55e08d', '#4fb4ff', '#a678ff'];
    g.lineCap = 'round';
    cs.forEach((c, j) => {
        g.strokeStyle = c;
        for (let i = 2; i < n; i += 2) {
            const a = i / n, o = (j - 2.5) * 7 * a;
            g.globalAlpha = a * .95;
            g.lineWidth = 7.6 * a + .5;
            const dx = ribbon[i] - ribbon[i - 2], dy = ribbon[i + 1] - ribbon[i - 1], L = Math.hypot(dx, dy) || 1, nx = -dy / L * o, ny = dx / L * o;
            g.beginPath(); g.moveTo(ribbon[i - 2] + nx, ribbon[i - 1] + ny); g.lineTo(ribbon[i] + nx, ribbon[i + 1] + ny); g.stroke();
        }
    });
    g.globalAlpha = 1;
}

function drawParts() {
    for (const p of parts) {
        if (p.life <= 0) continue;
        const a = p.life / p.max;
        g.save();
        g.translate(p.x, p.y);
        g.fillStyle = g.strokeStyle = p.c;
        if (p.t === 'flash') glow(0, 0, p.s * (1.5 - a * .5), p.c, a); else if (p.t === 'ring') { g.globalAlpha = a; ell(0, 0, p.s * (1 - a * a)); g.lineWidth = 7 * a + 1; g.stroke(); } else {
            g.globalAlpha = Math.min(1, a * 1.8);
            g.rotate(p.t === 'spark' ? Math.atan2(p.vy, p.vx) : p.t === 'heart' || p.t === 'bubble' || p.t === 'paw' ? Math.sin(p.rot) * .3 : p.rot);
            glyph(p.t, p.s * (p.t === 'dot' ? .35 + .65 * a : 1));
        }
        g.restore();
    }
}

function drawLauncher() {
    if (mode === 'fly' && d.x > 1800) return;
    shade(16, 52); shade(SWING.x, 40); shade(-236, 74);
    put2(sprite('kennel', 170, 150, () => { // niche
        g.translate(0, -8);
        rr(-54, -70, 108, 76, 5); paint(cyl('#e0954f', -54, 54)); for (const y of [-52, -34, -16]) { seg(-52, y, 52, y); line(2.5, 'rgba(110,56,22,.4)'); }
        g.beginPath(); g.moveTo(-23, 6); g.lineTo(-23, -26); g.arc(0, -26, 23, Math.PI, 0); g.lineTo(23, 6); g.closePath(); paint(vol('#4a2c22', -50, 6, .1, -.3));
        poly(-70, -62, 0, -124, 70, -62, 58, -54, 0, -104, -58, -54); paint(vol('#ef4f4a', -124, -54));
        rr(-30, -82, 60, 22, 6); paint(vol('#fff0cc', -82, -60), 3); text('PUP', 0, -70, 15, INK, 0);
        ell(36, 3, 17, 5); paint(vol('#4fb4ff', -2, 8), 3);
    }), -236, 10);
    for (let i = 0; i < 9; i++) { // fanions
        const t = i / 9, f = (q) => [lerp(-236, SWING.x, q), lerp(-112, SWING.y, q) + Math.sin(q * Math.PI) * 20], [x0, y0] = f(t), [x1, y1] = f(t + 1 / 9);
        seg(x0, y0, x1, y1); line(2.5); poly(x0 + 2, y0, x1 - 2, y1, (x0 + x1) / 2 + Math.sin(clock * 3 + i) * 2, (y0 + y1) / 2 + 17); paint(['#ff5f7e', '#ffd04a', '#4fb4ff', '#55d98d'][i % 4], 2.5);
    }
    poly(-18, 6, 52, 6, 42, -PERCH, -8, -PERCH); paint(cyl('#cf9152', -18, 52));
    for (const y of [-18, -42]) { seg(-14, y, 47, y); line(2.5, 'rgba(110,56,22,.5)'); }
    star(17, -30, 11); paint('#ffd04a', 3);
    rr(-18, -PERCH - 8, 66, 12, 5); paint(vol('#ff5f7e', -PERCH - 8, -PERCH + 4, .4));
    const { x, y } = SWING, id = S.equip.strike;
    seg(x - 24, 4, x, -26, x + 24, 4); line(13); line(6, '#96602c');
    seg(x, 4, x, y); line(17); line(10, '#b97434'); seg(x - 2, 2, x - 2, y); line(2.5, 'rgba(255,220,170,.5)');
    at(x, y, hammerAngle(STRIKE_HALF[id]), () => { g.scale(-1.12, 1.12); STRIKE[id](-1); });
    ell(x, y, 8); paint(orb('#ffd04a', x, y, 8), 3.5);
}

// Repos, élan vers l’arrière, frappe remontante sous le chien, puis accompagnement.
function hammerAngle(half) {
    const hit = SWING.hit + (half - 26) / 60, t = swing - SWING.back;
    if (mode === 'swing') return hit + (t < 0 ? lerp(1.25, 2.5, smooth(swing / SWING.back)) : 2.5 * (1 - (t / SWING.strike) ** 2));
    if (mode === 'fly' || mode === 'over') return hit - 1.05 * (1 - Math.exp(-11 * (t - SWING.strike)));
    return hit + 1.25 + Math.sin(clock * 2.2) * .06;
}

function drawAim() {
    const x = d.x, y = d.y, a = aim.a, p = mode === 'power' ? aim.p : .55, L0 = 62, L1 = L0 + (80 + p * 90) * (short() ? .7 : 1);
    g.beginPath(); g.moveTo(x + Math.cos(AIM.min) * 52, y - Math.sin(AIM.min) * 52); g.arc(x, y, 52, -AIM.min, -AIM.max, true); g.arc(x, y, 158, -AIM.max, -AIM.min); g.closePath(); fill('rgba(255,255,255,.28)');
    g.setLineDash([2, 9]); g.beginPath(); g.arc(x, y, 158, -AIM.max, -AIM.min); line(4, '#ffffff'); g.setLineDash([]);
    at(x, y, -a, () => { poly(L0, -11, L1 - 34, -13, L1 - 38, -31, L1, 0, L1 - 38, 31, L1 - 34, 13, L0, 11); const q = g.createLinearGradient(L0, 0, L1, 0); q.addColorStop(0, '#ffe06a'); q.addColorStop(1, '#ff4a3e'); paint(q, 5); rr(L0 + 8, -6, Math.max(4, L1 - L0 - 58), 4, 2); fill('rgba(255,255,255,.65)'); });
    text(Math.round(a * 180 / Math.PI) + '°', x + Math.cos(a) * (L1 + 34), y - Math.sin(a) * (L1 + 30), 25);
}

function drawGauge() {
    const w = Math.min(W - 48, 400), h = 34, x = (W - w) / 2, y = Math.min(H - 80, H * .84), z = (1 - PERFECT + G.perfect) / 2;
    const s = mode === 'swing' ? '' : (MOUSE ? 'Clique' : 'Touche') + ' pour bloquer ' + (mode === 'angle' ? 'l’angle' : 'la puissance');
    if (mode !== 'angle') {
        rr(x - 6, y - 6, w + 12, h + 12, 23); fill('rgba(16,82,160,.95)'); line(3, '#ffd75e');
        rr(x, y, w, h, 17);
        const q = g.createLinearGradient(x, 0, x + w, 0);
        [[0, '#f0443a'], [.2, '#ff8a3c'], [.36, '#ffd04a'], [.5, '#55d98d'], [.64, '#ffd04a'], [.8, '#ff8a3c'], [1, '#f0443a']].forEach((c) => q.addColorStop(...c));
        g.save(); g.clip(); fill(q);
        g.fillStyle = '#ffffff'; g.fillRect(x + w * (.5 - z), y, w * z * 2, h); g.fillStyle = 'rgba(40,190,110,' + (.65 + .35 * Math.sin(clock * 9)) + ')'; g.fillRect(x + w * (.5 - z), y, w * z * 2, h); g.restore();
        at(x + w * aim.q, y + h / 2, 0, () => { rr(-6, -26, 12, 52, 6); paint('#ffffff', 4); });
        text('PARFAIT', x + w / 2, y - 20, 14, '#8dffb5', 5);
        text(Math.round(aim.p * 100) + ' %', clamp(x + w * aim.q, x + 24, x + w - 24), y + h + 24, 18, '#fff', 5);
    }
    if (s) {
        const ty = mode === 'angle' ? y + h / 2 : y - 66, fs = Math.min(21, W / 20);
        g.font = '800 ' + fs + 'px ' + FONT;
        const tw = g.measureText(s).width + 34, b = 1 + Math.sin(clock * 5) * .02;
        at(W / 2, ty, 0, () => { g.scale(b, b); rr(-tw / 2, -21, tw, 42, 21); fill('rgba(16,82,160,.95)'); line(3, '#ffd75e'); text(s, 0, 1, fs, '#ffffff', 0); });
    }
}

function speedLines(sp) {
    const a = smooth((sp - 1300) / 1100);
    if (a <= 0 || CALM) return;
    const r = Math.atan2(d.vy, d.vx);
    g.save(); g.translate(W / 2, H / 2); g.rotate(r); g.lineCap = 'round';
    const R0 = Math.hypot(W, H) / 2;
    for (let i = 0; i < 14; i++) { const t = (clock * (2 + hh(i, 1) * 2) + hh(i, 2)) % 1, y = (hh(i, 3) * 2 - 1) * R0; if (Math.abs(y) < 70) continue; g.globalAlpha = a * .5 * Math.sin(t * Math.PI); seg(R0 - t * R0 * 2, y, R0 - t * R0 * 2 + 90 + 90 * hh(i, 4), y); g.lineWidth = 2 + hh(i, 5) * 3; g.strokeStyle = '#fff'; g.stroke(); }
    g.restore();
    g.globalAlpha = 1;
}

// Sillage d’air derrière le chien, puis cône de vitesse.
function wake(x, y, vx, vy) {
    const sp = Math.hypot(vx, vy), a = smooth((sp - 900) / 1500);
    if (a <= 0 || CALM) return;
    at(x, y, Math.atan2(vy, vx), () => {
        const L = 90 + sp * .11, q = g.createLinearGradient(0, 0, -L, 0);
        q.addColorStop(0, 'rgba(255,255,255,' + .5 * a + ')'); q.addColorStop(1, 'rgba(255,255,255,0)');
        poly(6, -24, 6, 24, -L, 3, -L, -3); fill(q);
        for (const o of [-22, 22]) { seg(-10, o, -L * .9, o * .5); line(3, q); }
        if (sp > 2500) for (let i = 0; i < 3; i++) { g.globalAlpha = a * (.6 - i * .17); g.beginPath(); g.moveTo(-30 - i * 22, -46 - i * 7); g.quadraticCurveTo(62 - i * 16, 0, -30 - i * 22, 46 + i * 7); line(5 - i, '#ffffff'); }
    });
    g.globalAlpha = 1;
}

const OVER = { bubble: 1, tornado: 1 }; // dessinés par-dessus le chien qu’ils portent
function drawObj(o) {
    if (SHADOW[o.t]) shade(o.x, SHADOW[o.t]);
    g.save(); g.translate(o.x, o.y); DRAW[o.t](o); g.restore();
}

function draw(mixT) {
    const x = lerp(d.px, d.x, mixT), y = lerp(d.py, d.y, mixT), rot = lerp(d.prot, d.rot, mixT), P = P0(cam.x), alt = world.ground(d.x) - d.y;
    setCtx(main);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    g.lineJoin = g.lineCap = 'round';
    drawSky(P, alt);
    const sx = shake > .2 ? Math.sin(clock * 91) * shake : 0, sy = shake > .2 ? Math.cos(clock * 77) * shake : 0, k = cam.k;
    g.save();
    g.translate(sx, sy);
    backdrop(P);
    g.restore();
    g.setTransform(k * dpr, 0, 0, k * dpr, (W / 2 - cam.x * k + sx) * dpr, (H / 2 - cam.y * k + sy) * dpr);
    const hw = W / k / 2 + 30, l = cam.x - hw, r = cam.x + hw, t = cam.y - H / k / 2 - 90, b = cam.y + H / k / 2 + 90, ho = d.hold, rider = ho && OVER[ho.o.t] ? ho.o : null;
    terrain(P, l, r);
    signs(l, r);
    if (l < 400) drawLauncher();
    for (const c of world.chunks) {
        for (const o of c.objs) {
            const ex = o.w ? o.w / 2 + 30 : 150;
            if (o.dead || o === rider || o.x + ex < l || o.x - ex - (o.t === 'fan' ? 420 : 0) > r || o.y + (o.t === 'ufo' ? 380 : 0) < t || o.y - 470 > b) continue;
            drawObj(o);
        }
        for (const q of c.coins) if (!q.got && q.x > l && q.x < r && q.y > t && q.y < b) drawCoin(q);
    }
    if (S.equip.trail === 'rainbow') drawRibbon();
    if (mode === 'fly' && alt > R + 12) { const q = clamp(1 - alt / 900, .12, 1); ell(x, world.ground(x) + 5, 34 * q, 7 * q); fill('rgba(30,20,50,' + .35 * q + ')'); }
    if (mode === 'angle' || mode === 'power') drawAim();
    const mag = d.magT > 0 ? 230 : G.magnet;
    if (mag && mode === 'fly' && !CALM) { const q = (clock * 1.4) % 1; g.globalAlpha = (1 - q) * .35; ell(x, y, mag * (1 - q * .7)); line(3, '#7fe8ff'); g.globalAlpha = 1; }
    if (mode === 'fly' && !ho) wake(x, y, d.vx, d.vy);
    if (d.star > 0) for (let i = 0; i < 3; i++) glow(x + Math.cos(clock * 5 + i * 2.1) * 10, y + Math.sin(clock * 5 + i * 2.1) * 10, 86, ['#ff9fd0', '#ffe06a', '#9fe8ff'][i], .5);
    else glow(x, y, 74, '#ffffff', P.night > .3 ? .42 : .26); // léger halo : le chien ressort sur tous les décors
    drawChute(x, y, d.chute);
    if (!ho || ho.o.t !== 'cannon' || ho.t > .42) at(x, y, rot, () => drawDog(dogLook(), pose(clock), clock));
    if (rider) { if (rider.gum) glow(rider.x, rider.y, 80, '#ff8fc8', .7); drawObj(rider); }
    if (mode === 'over' && !(run.meters > run.best)) for (let i = 0; i < 3; i++) { const a = clock * 3 + i * 2.1; star(x + 26 + Math.cos(a) * 26, y - 40 + Math.sin(a) * 8, 8); paint('#ffe06a', 2.5); }
    drawParts();
    for (const s of texts) { const q = s.t; g.globalAlpha = clamp((1 - q) * 3, 0, 1); at(s.x, s.y - q * 54, -.06, () => { const z = s.z * (q < .12 ? .5 + q * 5 : 1.1 - Math.min(.1, (q - .12))) / Math.max(.75, k); g.scale(z, z); text(s.s, 0, 0, 24, s.c, 7); }); }
    g.globalAlpha = 1;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    ambient(P, clamp(1.6 - alt / 1100, 0, 1));
    if (rich) {
        foreground();
        g.globalCompositeOperation = 'screen';
        g.globalAlpha = .62;
        g.drawImage(bloom, 0, 0, W, H);
        g.globalCompositeOperation = 'source-over';
        g.globalAlpha = 1;
    }
    if (mode === 'fly') { speedLines(Math.hypot(d.vx, d.vy)); drawCombo(); }
    if (mode === 'angle' || mode === 'power' || mode === 'swing') drawGauge();
    if (flash > 0) { g.globalAlpha = flash * .8; g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
    drawBanner();
}

// Combo et bonus en cours, en bas à gauche.
function drawCombo() {
    const z = Math.min(1, W / 520), rows = [];
    if (run.combo > 1) rows.push(['COMBO ×' + run.combo, '#ffd75e', Math.max(0, 1 - run.comboT * 4) * .25, null]);
    if (d.star > 0) rows.push(['★ ÉTOILE', '#ffe06a', 0, d.star / 6]);
    if (d.magT > 0) rows.push(['AIMANT', '#ff9fb0', 0, d.magT / 10]);
    if (G.shield && d.shield > 0) rows.push(['BOUCLIER ×' + d.shield, '#9fe8ff', 0, null]);
    rows.forEach(([s, c, q, bar], i) => at(16, H - 30 - i * 42 * z, 0, () => {
        g.scale(z * (1 + q), z * (1 + q));
        text(s, 0, 0, i || run.combo < 2 ? 18 : 26, c, 6, 'left');
        if (bar !== null) { rr(0, 13, 104, 7, 3.5); fill('rgba(43,29,58,.6)'); rr(1, 14, 102 * clamp(bar, 0, 1), 5, 2.5); fill(c); }
    }));
}

/* ---------- HUD ---------- */
const shown = {};
const put = (id, v) => { if (shown[id] !== v) { shown[id] = v; $(id).textContent = v; } };
function hud() {
    const play = mode !== 'home', h = Math.round(height() / PPM);
    put('coins', play ? run.coins : S.coins);
    put('hudLabel', !play ? 'Pup\'n\'Fly' : (S.best && W <= 560 ? 'Record ' + S.best + ' m' : BIOMES[world.biome(d.x)].name + (S.best ? ' · Record ' + S.best + ' m' : '')) + (W > 560 && mode === 'fly' && h > 2 ? ' · Altitude ' + h + ' m' : ''));
    put('menuMsg', (S.best ? 'Record : ' + S.best + ' m · ' : '') + 'Rang : ' + rank(S.qdone).name);
    put('questDot', S.quests.length);
    put('hudScore', run.meters + ' m');
    const fuel = !!G.jet && mode === 'fly';
    if (shown.fuel !== fuel) { shown.fuel = fuel; $('fuel').hidden = !fuel; }
    if (fuel) { const f = Math.round(d.fuel / G.fuel * 50) / 50; if (shown.f !== f) { shown.f = f; $('fuelFill').style.transform = 'scaleX(' + f + ')'; } }
}

/* ---------- Interface ---------- */
const OV = ['shopOverlay', 'questOverlay', 'pauseOverlay', 'overOverlay', 'recordsOverlay', 'rulesOverlay', 'recordMessagePopup'];
const isOpen = (id) => $(id).classList.contains('open');
const sync = () => { const v = OV.some((id) => id !== 'overOverlay' && id !== 'recordMessagePopup' && isOpen(id)); if (v !== frozen) { frozen = v; acc = 0; dirty = true; if (v) windLevel(0); } };
const open = (id) => { $(id).classList.add('open'); sync(); const b = $(id).querySelector('.btn-sky, .modal-close'); if (b && id !== 'shopOverlay' && id !== 'questOverlay') b.focus({ preventScroll: true }); };
const close = (id) => { $(id).classList.remove('open'); sync(); if (id !== 'recordMessagePopup') offerMessage(); };
function closeAll() { OV.forEach((id) => $(id).classList.remove('open')); sync(); }
function setView(v) {
    $('app').dataset.view = v;
    $('hudScore').hidden = v === 'home';
    $('pauseBtn').hidden = v === 'home';
    dirty = true;
}

const inRun = () => mode === 'angle' || mode === 'power' || mode === 'swing' || mode === 'fly';
function pause() { if (inRun() && !frozen) open('pauseOverlay'); }

let countId = 0;
function countUp(el, to, done) {
    const id = ++countId, t0 = performance.now(), from = 0;
    const f = (t) => {
        if (id !== countId) return;
        const q = CALM ? 1 : clamp((t - t0) / 800, 0, 1);
        el.textContent = Math.round(lerp(from, to, 1 - (1 - q) ** 3)) + ' m';
        if (q < 1) requestAnimationFrame(f); else done && done();
    };
    f(t0);
}

function showOver() {
    const rec = run.meters > run.best && run.meters > 0;
    $('ovTitle').textContent = rec ? 'Incroyable !' : run.meters >= run.best * .8 && run.best > 0 ? 'Tout près du record !' : run.meters > 300 ? 'Joli vol !' : 'Atterrissage !';
    $('ovRecord').hidden = !rec;
    $('ovBest').textContent = S.best + ' m';
    $('ovCoins').textContent = '+' + run.coins;
    $('ovReward').textContent = '+' + run.reward;
    $('ovBonusRow').hidden = !run.bonus;
    $('ovBonusLabel').textContent = 'Bonus ' + [run.rec && 'record', run.perfect && 'tir parfait'].filter(Boolean).join(' et ');
    $('ovBonus').textContent = '+' + run.bonus;
    $('ovTotal').textContent = run.total;
    $('ovNews').replaceChildren(...run.news.slice(0, 3).map((n) => { const e = el('div', 'news'); e.append(el('span', '', n.icon), el('b', '', n.txt), el('i', '', '+' + n.prize)); return e; }));
    if (run.news.length > 3) $('ovNews').append(el('div', 'news more', 'et ' + (run.news.length - 3) + ' autre' + (run.news.length > 4 ? 's' : '')));
    if (rec) { sfx('record'); for (let i = 0; i < 4; i++) burst(d.x + rand(-160, 160), d.y - rand(40, 200), 22, 420, 'party'); }
    setAd(run.total > 0 ? 'ready' : 'none');
    showWorld();
    open('overOverlay');
    countUp($('ovDist'), run.meters);
    offerMessage();
}

/* ---------- Publicité récompensée (js/utils/ads.js, comme Overrun) ---------- */
const AD_TEXT = {
    ready: () => '🎬 Doubler les gains (+' + run.total + ')', loading: () => 'Chargement de la vidéo…', playing: () => 'Vidéo en cours…',
    done: () => '✓ Gains doublés : +' + run.total, off: () => 'Vidéo indisponible · Réessayer', none: () => '',
};
function setAd(st) {
    const b = $('adBtn');
    b.dataset.state = st;
    b.hidden = st === 'none';
    b.textContent = AD_TEXT[st]();
    b.disabled = st === 'loading' || st === 'playing' || st === 'done';
    for (const id of ['againBtn', 'ovShop', 'ovHome']) $(id).disabled = st === 'loading' || st === 'playing';
}

async function watchAd() {
    const r = run;
    if (!r.done || r.doubled || r.adBusy || !(r.total > 0)) return;
    r.adBusy = true;
    setAd('loading');
    let played = false, over = false, mo = null;
    const show = (st) => { if (r === run) setAd(st); };
    const end = (st) => {
        if (over) return;
        over = true;
        if (mo) mo.disconnect();
        r.adBusy = false;
        show(r.doubled ? 'done' : st);
        offerMessage();
    };
    try {
        const { showRewardedAd } = await import('../../../js/utils/ads.js');
        const ok = await showRewardedAd({
            title: 'Doubler les pièces',
            rewardText: 'Regarde la vidéo jusqu’à la fin pour recevoir ' + r.total + ' pièces de plus.',
            onReward: () => { // seul point de crédit du bonus
                if (r.doubled) return;
                r.doubled = true;
                S.coins += r.total;
                save();
                end('done');
                if (r === run) $('ovTotal').textContent = r.total * 2;
            },
            onClose: () => end(played ? 'ready' : 'off'),
        });
        if (!ok) { end('off'); return; }
        const l = $('mgAdLoading');
        if (l && !over) {
            mo = new MutationObserver(() => { if (!over && l.style.display === 'none') { played = true; show('playing'); } });
            mo.observe(l, { attributes: true, attributeFilter: ['style'] });
        }
    } catch (e) {
        console.warn('[Ad]', e);
        end('off');
    }
}

/* ---------- Record mondial (Firebase : leaderboards/pup_n_fly/distance, comme Hook It Up) ---------- */
const SLUG = 'pup_n_fly', FKEY = 'distance';
const wait = (ms) => new Promise((ok) => setTimeout(() => ok(null), ms));

async function online() {
    const [net, cfg] = await Promise.all([import('../../../js/network.js'), import('../../../js/config/firebase-config.js')]);
    if (!(await net.checkRealConnection()) || !(await cfg.firebaseReady) || !cfg.getGet() || !cfg.getSet()) return null;
    return { cfg, at: cfg.getRef()(cfg.database, `leaderboards/${SLUG}/${FKEY}`) };
}
// Lecture directe : une erreur doit remonter. Prise pour « aucun record », elle ferait écraser le vrai.
async function readWorld({ cfg, at }) {
    const snap = await cfg.getGet()(at), raw = snap.exists() ? snap.val() : null;
    return cleanWorld(typeof raw === 'number' ? { value: raw } : raw) || { value: 0, message: '' };
}
async function attempt(job, ms) {
    try { return await Promise.race([online().then((net) => net && job(net)), wait(ms)]); } catch (e) { console.warn('[Pup\'n\'Fly] record mondial indisponible', e); return null; }
}
const fetchWorld = () => attempt(readWorld, 4000);
// Renvoie le record en place après l’envoi, ou null si rien n’a pu être enregistré.
const submitWorld = (value, message) => attempt(async (net) => {
    const cur = await readWorld(net);
    if (value <= cur.value) return cur;
    await net.cfg.getSet()(net.at, { value, message, timestamp: Date.now() });
    return { value, message };
}, 6000);

const quote = (m) => '«\u00a0' + m + '\u00a0»';
function showWorld() {
    const w = S.world;
    $('recBest').textContent = S.best ? S.best + ' m' : '–';
    $('recWorld').textContent = $('ovWorld').textContent = w ? w.value + ' m' : '–';
    $('recMsg').textContent = w && w.message ? quote(w.message) : '';
    $('recMsg').hidden = !(w && w.message);
}
function setWorld(w) {
    S.world = w.value ? w : null;
    save();
    showWorld();
}

// Après un vol : met à jour le record mondial, et demande le message s’il est battu.
async function checkWorld() {
    const w = S.todo ? await submitWorld(S.todo.value, S.todo.message) : await fetchWorld();
    if (!w) return;
    S.todo = null;
    setWorld(w);
    pending = S.best > w.value ? S.best : 0;
    offerMessage();
}

async function showRecords() {
    showWorld();
    open('recordsOverlay');
    $('recStatus').textContent = 'Synchronisation...';
    const w = await fetchWorld();
    if (w) setWorld(w);
    $('recStatus').textContent = w ? 'À jour (Cloud)' : 'Hors ligne (dernier record connu)';
}

/* ---------- Message du record mondial ---------- */
let pending = 0, kept = false; // pending : distance du record dont le message n’est pas encore demandé
// Sur les résultats ou à l’accueil seulement, jamais par-dessus une autre fenêtre ni une vidéo.
function offerMessage() {
    if (!pending || run.adBusy || !(mode === 'home' || (mode === 'over' && isOpen('overOverlay'))) || OV.some((id) => id !== 'overOverlay' && isOpen(id))) return;
    const i = $('recordMsgInput');
    i.value = '';
    countMsg();
    setMsgState('Sauvegarder');
    open('recordMessagePopup');
    i.focus();
}
function countMsg() { $('recordCharCounter').textContent = $('recordMsgInput').value.length + '/' + MESSAGE_MAX; }
function setMsgState(label, note = '') {
    kept = !!note;
    $('saveRecordMsgBtn').textContent = label;
    $('saveRecordMsgBtn').disabled = label === 'Enregistrement...';
    $('recordMsgInput').readOnly = label !== 'Sauvegarder';
    $('recordMsgNote').textContent = note;
}
async function saveMessage() {
    if ($('saveRecordMsgBtn').disabled) return;
    if (!kept) {
        const rec = { value: pending, message: cleanMsg($('recordMsgInput').value) };
        setMsgState('Enregistrement...');
        const w = await submitWorld(rec.value, rec.message);
        pending = 0;
        if (!w) { // rien n’est perdu : nouvel essai après le prochain vol
            S.todo = rec;
            save();
            setMsgState('Fermer', 'Connexion impossible. Ton record et ton message partiront au prochain vol.');
            return;
        }
        setWorld(w);
    }
    close('recordMessagePopup');
}

/* ---------- Boutique ---------- */
let tab = 'strike', trying = null, buyT = 0;
const shopView = { ctx: null, w: 0, h: 0, t: 0 };

function fitCanvas(c, w, h) {
    const r = Math.min(2, devicePixelRatio || 1);
    c.width = Math.round(w * r); c.height = Math.round(h * r);
    const x = c.getContext('2d');
    x.setTransform(r, 0, 0, r, 0, 0);
    x.lineJoin = x.lineCap = 'round';
    return x;
}
function withCtx(c, f) { const old = g; setCtx(c); g.save(); f(); g.restore(); setCtx(old); }

function showcase(equipped, o = {}) {
    return { skin: equipped.skin, equip: equipped, burn: o.burn || 0, chute: 0, glide: false, still: true, rocketUsed: false, rocketFire: o.burn ? .8 : 0 };
}
function trailRow(id, x, y, w, t) {
    if (id === 'none') return;
    if (id === 'rainbow') { ['#ff4a5e', '#ff9b45', '#ffe06a', '#55e08d', '#4fb4ff', '#a678ff'].forEach((c, i) => { g.beginPath(); for (let k = 0; k <= 10; k++) g.lineTo(x - w * k / 10, y - 13 + i * 5 + Math.sin(k * .7 + t * 4) * 4); line(5.4, c); }); return; }
    const q = TRAIL[id];
    for (let i = 0; i < 9; i++) { const u = ((i / 9 + t * .7) % 1); at(x - u * w, y + Math.sin(i * 2.4) * 11 - u * 12, 0, () => { g.globalAlpha = 1 - u * .85; g.fillStyle = g.strokeStyle = q[1][i % q[1].length]; glyph(q[0], lerp(q[3], q[2], u) * .9); g.globalAlpha = 1; }); }
}

function icon(c, it) {
    const h = c.clientHeight || 84, x = fitCanvas(c, c.clientWidth || 160, h);
    let w = c.clientWidth || 160;
    withCtx(x, () => {
        g.translate(w / 2, h / 2);
        g.scale(h / 84, h / 84);
        w *= 84 / h;
        if (it.slot === 'strike') { g.rotate(.5); g.translate(0, it.id === 'pan' || it.id === 'guitar' ? 33 : it.id === 'bat' ? 30 : 26); g.scale(.74, .74); STRIKE[it.id](); return; }
        const e = { ...DEFAULTS, skin: it.slot === 'skin' ? it.id : S.equip.skin, [it.slot]: it.id };
        if (it.slot === 'trail') { trailRow(it.id, 4, 2, w * .46, .2); g.translate(w * .2, 4); g.scale(.62, .62); } else if (it.slot === 'fx') {
            const f = FXSET[it.id]; g.translate(6, 8); g.scale(.78, .78); e.back = 'jetpack'; drawDog(showcase(e, { burn: 1 }), STAND, .5);
            for (let i = 0; i < 9; i++) at(30 + Math.cos(i * .7 - 1.6) * (34 + (i % 3) * 8), -12 + Math.sin(i * .7 - 1.6) * 34, i, () => { g.fillStyle = g.strokeStyle = f.c[i % f.c.length]; glyph(f.t, 11); }); return;
        } else if (it.id === 'kite' || it.id === 'balloons') { g.translate(10, 19); g.scale(.62, .62); } else if (it.id === 'gum') { g.translate(-14, 4); g.scale(.74, .74); } else if (it.id === 'shield' || it.id === 'skate') { g.translate(0, 2); g.scale(.72, .72); } else if (it.id === 'chute' && it.slot === 'special') { g.translate(0, 26); g.scale(.46, .46); drawChute(0, 0, 1); } else { g.translate(2, it.slot === 'head' ? 13 : it.slot === 'back' ? 9 : 4); g.scale(.84, .84); }
        drawDog(showcase(e, { burn: it.mod && (it.mod.jet || it.mod.rocket) ? 1 : 0 }), { ...STAND, mouth: 'smile' }, .5);
    });
}

function drawShopDog(dt) {
    const c = $('shopDog'), w = c.clientWidth, h = c.clientHeight;
    if (!w) return;
    if (!shopView.ctx || shopView.w !== w || shopView.h !== h) Object.assign(shopView, { ctx: fitCanvas(c, w, h), w, h });
    shopView.t += dt;
    const t = shopView.t, e = { ...S.equip, ...(trying ? { [trying.slot]: trying.id } : {}) };
    const save0 = clock;
    setClock(t);
    withCtx(shopView.ctx, () => {
        const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#58b8f2'); q.addColorStop(1, '#d8f4ff');
        g.fillStyle = q; g.fillRect(0, 0, w, h);
        ell(w / 2, h * 1.12, w * .8, h * .36); fill('#86dc4c');
        const k = Math.min(w / 190, h / 150) * 1.18, fly = !!(e.back || e.trail !== 'none' || (trying && (trying.slot === 'fx' || trying.slot === 'trail'))), y = fly ? Math.sin(t * 2.4) * 5 - 6 : 0;
        g.translate(w * (e.trail === 'none' ? .48 : .58), h * .64 + y * k);
        g.scale(k, k);
        if (trying && trying.slot === 'strike') { at(-62, 24, -.35 + Math.sin(t * 2) * .12, () => { g.scale(.8, .8); STRIKE[e.strike](); }); g.translate(14, 0); }
        trailRow(e.trail, -26, 2, 84, t);
        if (e.special === 'chute' && (!trying || trying.id === 'chute')) { g.translate(0, 18); g.scale(.72, .72); drawChute(0, 0, .85 + Math.sin(t * 2) * .03); }
        const p = fly ? { ...STAND, f: -1.35, f2: -1.2, b: 1.25, b2: 1.4, mouth: 'open', ear: Math.sin(t * 5) * .12 - .2, tail: .6 } : { ...STAND, mouth: 'tongue', head: Math.sin(t * 3) * .05, sq: Math.sin(t * 3) * .5, ear: Math.sin(t * 2) * .08 };
        drawDog(showcase(e, { burn: .6 + .4 * Math.sin(t * 3) }), p, t);
    });
    setClock(save0);
}

const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };

const shopMsg = (s) => { $('shopMsg').textContent = s || 'Touche un objet pour l’essayer sur ton chien.'; };
function renderShop(keep) {
    const grid = $('shopGrid'), top = grid.scrollTop;
    $('shopCoins').textContent = S.coins;
    $('shopTabs').replaceChildren(...TABS.map((t) => {
        const b = el('button', 'tab', t.name);
        b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', t.id === tab);
        b.onclick = () => { tab = t.id; trying = null; shopMsg(); renderShop(); };
        return b;
    }));
    $('slots').replaceChildren(...Object.entries(SLOTS).map(([s, n]) => {
        const it = getItem(s, S.equip[s]), e = el('div', 'slot' + (it ? '' : ' empty'));
        e.append(el('small', '', n), el('b', '', it ? it.name : 'Vide'));
        return e;
    }));
    const cards = [];
    grid.replaceChildren(...TABS.find((t) => t.id === tab).groups.flatMap(([slot, title]) => {
        const box = el('div', 'shop-grid');
        for (const it of CATALOG.filter((x) => x.slot === slot)) { const c = card(it); cards.push([c.querySelector('canvas'), it]); box.append(c); }
        return [el('h3', '', title), box];
    }));
    cards.forEach(([c, it]) => icon(c, it));
    grid.scrollTop = keep ? top : 0;
}

function card(it) {
    const own = isOwned(S, it), eq = isEquipped(S, it), lv = tier(it), c = el('div', 'shop-item t' + lv + (eq ? ' eq' : trying === it ? ' try' : '')), nm = el('div', 'shop-name');
    nm.append(el('span', '', it.name));
    if (own) nm.append(el('small', '', eq ? 'Équipé' : 'Possédé'));
    const ch = el('div', 'chips');
    for (const x of chips(it)) ch.append(el('span', 'chip' + (x.good ? '' : ' bad'), x.text));
    const b = el('button');
    b.type = 'button';
    if (!own) {
        const miss = it.price - S.coins;
        b.className = 'btn-sky gold';
        b.textContent = '🪙 ' + it.price + (miss > 0 ? ' · manque ' + miss : '');
        b.disabled = miss > 0;
    } else if (eq) {
        const fixed = DEFAULTS[it.slot] === it.id;
        b.className = 'btn-sky on';
        b.textContent = fixed ? 'Équipé' : 'Retirer';
        b.disabled = fixed;
    } else { b.className = 'btn-sky secondary'; b.textContent = 'Équiper'; }
    b.onclick = (e) => { e.stopPropagation(); act(it); };
    c.onclick = () => { trying = eq ? null : it; document.querySelectorAll('.shop-item.try').forEach((x) => x.classList.remove('try')); if (trying) c.classList.add('try'); shopMsg(eq || own ? '' : 'Aperçu : ' + it.name); };
    if (lv > 1) c.append(el('span', 'tier', TIERS[lv]));
    c.append(el('canvas'), nm, el('p', 'shop-desc', it.desc));
    if (ch.children.length) c.append(ch);
    c.append(b);
    return c;
}

function act(it) {
    const t = performance.now();
    if (t - buyT < 450) return; // un double appui n’achète pas puis ne retire pas
    if (!isOwned(S, it)) {
        const r = buy(S, it);
        if (!r.ok) { sfx('nope'); shopMsg('Il te manque ' + r.missing + ' pièces.'); return; }
        buyT = t;
        sfx('buy');
        shopMsg(it.name + ' acheté et équipé !');
    } else if (isEquipped(S, it)) { unequip(S, it.slot); shopMsg(it.name + ' retiré.'); } else { equip(S, it); shopMsg(it.name + ' équipé.'); }
    trying = null;
    checkTrophies();
    if (!save()) shopMsg('Sauvegarde impossible : le stockage du navigateur est bloqué ou plein.');
    if (mode === 'home' || mode === 'over') G = stats(S.equip);
    renderShop(true);
}

function openShop() {
    trying = null;
    shopMsg();
    open('shopOverlay');
    renderShop();
    $('shopClose').focus({ preventScroll: true });
}

/* ---------- Défis : missions, trophées et carnet ---------- */
const QTABS = [['quests', 'Missions'], ['cups', 'Trophées'], ['book', 'Carnet']];
let qtab = 'quests';
const bar = (v) => { const b = el('div', 'bar'), i = el('i'); i.style.width = clamp(v, 0, 1) * 100 + '%'; b.append(i); return b; };
const row = (icon, title, txt, v, n, prize, done) => {
    const r = el('div', 'quest' + (done ? ' done' : '')), m = el('div', 'quest-main');
    m.append(el('b', '', title));
    if (txt) m.append(el('p', '', txt));
    if (!done) m.append(bar(v / n), el('small', '', Math.min(v, n).toLocaleString('fr-CH') + ' / ' + n.toLocaleString('fr-CH')));
    r.append(el('span', 'quest-icon', icon), m, el('span', 'quest-prize', done ? '✓' : '🪙 ' + prize));
    return r;
};
const QVIEW = {
    quests() {
        const k = rank(S.qdone), head = el('div', 'rank'), w = el('div', 'word');
        head.append(el('span', '', 'Rang ' + (k.i + 1)), el('b', '', k.name), bar(k.part), el('small', '', k.next ? S.qdone + ' / ' + k.next + ' missions pour le rang suivant' : S.qdone + ' missions réussies, rang maximal'));
        [...WORD].forEach((c, i) => w.append(el('span', S.word >> i & 1 ? 'on' : '', c)));
        return [head, el('h3', '', 'Missions en cours'), ...S.quests.map((m) => { const q = questInfo(m); return row(q.icon, q.text, '', m.have, m.n, q.prize); }), el('h3', '', 'Le mot WOUF'), w, el('p', 'hint', 'Attrape les lettres en vol. Le mot complet rapporte ' + WORD_PRIZE + ' pièces et 5 secondes d’étoile.')];
    },
    cups() {
        const f = facts(), done = (t) => S.trophies.includes(t.id);
        return [el('p', 'hint', S.trophies.length + ' trophées sur ' + TROPHIES.length), ...[...TROPHIES].sort((a, b) => done(a) - done(b)).map((t) => row(t.icon, t.name, t.t, f[t.k], t.n, t.coin, done(t)))];
    },
    book() {
        const draws = [], tile = (name, txt, known, fn) => {
            const c = el('div', 'tile' + (known ? '' : ' locked')), v = el('canvas');
            c.append(v, el('b', '', known ? name : '???'), el('p', '', known ? txt : 'À découvrir en jouant'));
            draws.push([v, fn, known]);
            return c;
        };
        const w = el('div', 'tiles'), o = el('div', 'tiles');
        w.append(...BIOMES.map((b, i) => tile(b.icon + ' ' + b.name, b.desc, i === 0 || S.worlds.includes(i), (cw, ch) => scene(i, cw, ch))));
        o.append(...THINGS.map((x) => tile(x.name, x.d + (S.seen[x.t] ? ' Vu ' + S.seen[x.t] + ' fois.' : ''), !!S.seen[x.t], (cw, ch) => thing(x, cw, ch))));
        requestAnimationFrame(() => draws.forEach(([v, fn, known]) => {
            const cw = v.clientWidth || 150, ch = v.clientHeight || 84;
            withCtx(fitCanvas(v, cw, ch), () => { fn(cw, ch); if (!known) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(6,34,84,.93)'; g.fillRect(0, 0, cw, ch); g.globalCompositeOperation = 'source-over'; text('?', cw / 2, ch / 2, 34, '#ffd75e', 5); } });
        }));
        return [el('h3', '', 'Mondes · ' + BIOMES.filter((_, i) => i === 0 || S.worlds.includes(i)).length + ' / ' + BIOMES.length), w, el('h3', '', 'Objets du parcours · ' + THINGS.filter((x) => S.seen[x.t]).length + ' / ' + THINGS.length), o];
    },
};
// Dessin d’un objet du carnet, hors du monde.
function thing(x, w, h) {
    const q = g.createLinearGradient(0, 0, 0, h);
    q.addColorStop(0, '#4fb2fa'); q.addColorStop(1, '#d4f2ff');
    g.fillStyle = q; g.fillRect(0, 0, w, h);
    g.lineJoin = g.lineCap = 'round';
    if (x.patch) {
        const C = PATCH_DRAW[x.t], y = h * .56;
        rr(-10, y - 4, w + 20, h, 4); fill('#8a5a36'); rr(-10, y - 4, w + 20, 9, 4); fill('#74d040');
        g.beginPath(); g.moveTo(w * .14, y - 5); for (let i = 1; i < 8; i++) g.lineTo(w * (.14 + i * .09), y - 6 - Math.sin(i * 1.4) * 2.5); g.lineTo(w * .86, y - 5); g.quadraticCurveTo(w * .5, y + h * .5, w * .14, y - 5); g.closePath(); paint(C[0], 3);
        for (let i = 0; i < 5; i++) { ell(w * (.27 + i * .115), y + 4 + (i % 2) * 5, 6, 2.4); fill(C[1 + i % 2]); }
        return;
    }
    at(w / 2, h / 2 + x.y * h / 84, 0, () => { const z = x.s * h / 84; g.scale(z, z); DRAW[x.draw || x.t]({ t: x.t, x: 0, y: 0, gy: 0, k: 9, n: 0, cd: 0, b: 0, ph: 0, ...x.o }); });
}
function renderQuests() {
    $('questTabs').replaceChildren(...QTABS.map(([id, name]) => {
        const b = el('button', 'tab', name);
        b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', id === qtab);
        b.onclick = () => { qtab = id; sfx('ui'); renderQuests(); };
        return b;
    }));
    $('questBody').replaceChildren(...QVIEW[qtab]());
    $('questBody').scrollTop = 0;
}
function openQuests() {
    qtab = 'quests';
    open('questOverlay');
    renderQuests();
    $('questClose').focus({ preventScroll: true });
}

/* ---------- Son ---------- */
function soundUI() {
    for (const b of document.querySelectorAll('.sound')) {
        b.textContent = isMuted() ? '🔇' : '🔊';
        b.setAttribute('aria-pressed', !isMuted());
        b.title = b.ariaLabel = siteMuted() ? 'Son coupé dans les réglages du site' : isMuted() ? 'Activer le son' : 'Couper le son';
        b.disabled = siteMuted();
    }
}
function toggleSound() {
    S.mute = !S.mute;
    setMuted(S.mute);
    save();
    unlock();
    sfx('ui');
    soundUI();
}

/* ---------- Commandes ---------- */
const on = (id, f) => $(id).addEventListener('click', f);
document.querySelectorAll('.sound').forEach((b) => b.addEventListener('click', toggleSound));
on('questBtn', openQuests);
on('questClose', () => close('questOverlay'));
on('playBtn', startRun);
on('againBtn', startRun);
on('restartBtn', startRun);
on('menuPauseBtn', goHome);
on('ovHome', goHome);
on('shopBtn', openShop);
on('ovShop', openShop);
on('shopClose', () => close('shopOverlay'));
on('boardBtn', showRecords);
on('recordsBtn', showRecords);
on('recordsClose', () => close('recordsOverlay'));
on('saveRecordMsgBtn', saveMessage);
$('recordMsgInput').addEventListener('input', countMsg);
$('recordMsgInput').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); saveMessage(); } });
on('infoBtn', () => open('rulesOverlay'));
on('rulesBtn', () => open('rulesOverlay'));
on('rulesClose', () => close('rulesOverlay'));
on('pauseBtn', pause);
on('resumeBtn', () => { lastTap = performance.now(); close('pauseOverlay'); });
on('adBtn', watchAd);
for (const id of ['shopOverlay', 'questOverlay', 'recordsOverlay', 'rulesOverlay']) $(id).addEventListener('click', (e) => { if (e.target === $(id)) close(id); });

document.addEventListener('pointerdown', unlock, { passive: true });
document.addEventListener('click', (e) => { if (e.target.closest('.btn-sky, .icon-btn, .modal-close')) sfx('ui'); });
canvas.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button) return;
    e.preventDefault();
    if (mode === 'home') pet(e.offsetX, e.offsetY); else tap();
});
// Caresse sur l’écran d’accueil : le chien aboie.
function pet(px, py) {
    const x = cam.x + (px - W / 2) / cam.k, y = cam.y + (py - H / 2) / cam.k;
    if (frozen || Math.hypot(x - d.x, y - d.y) > 80) return;
    unlock();
    sfx('bark');
    squash(7);
    say(pick(['WOUF !', 'WAF !', 'OUAF OUAF !']), '#ffffff', 1);
    for (let i = 0; i < 7; i++) part('heart', d.x + rand(-26, 34), d.y - rand(10, 40), rand(-60, 60), rand(-150, -60), rand(.8, 1.3), rand(13, 20), pick(['#ff5f8f', '#ff8fb4', '#ffd75e']), -.05);
}
canvas.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || $('mgRewardAdModal') || isOpen('recordMessagePopup')) return;
    if (e.key === 'Escape') {
        const top = ['rulesOverlay', 'recordsOverlay', 'questOverlay', 'shopOverlay', 'pauseOverlay'].find(isOpen);
        if (top) close(top); else pause();
    } else if ((e.code === 'Space' || e.code === 'Enter') && !frozen && (mode === 'angle' || mode === 'power')) {
        e.preventDefault();
        if (!e.repeat) tap();
    }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
// Fermeture en plein vol : les gains déjà acquis sont crédités.
addEventListener('pagehide', () => { if (run.live && !run.done) { pause(); settle(); } });
addEventListener('resize', resize);
if (window.ResizeObserver) new ResizeObserver(resize).observe(canvas);

/* ---------- Boucle ---------- */
let acc = 0, last = 0, slow = 0, frames = 0;
function update(dt) {
    setClock(clock + dt);
    shake *= Math.exp(-7 * dt);
    if (mode === 'angle') {
        aim.t += dt * AIM.rate;
        aim.a = lerp(AIM.min, AIM.max, .5 - .5 * Math.cos(aim.t));
    } else if (mode === 'power') {
        aim.t += dt * .86 * G.gauge;
        const q = aim.t % 2;
        aim.q = q < 1 ? q : 2 - q;
        aim.p = 1 - Math.abs(2 * aim.q - 1);
    } else if (mode === 'swing' && (swing += dt) >= SWING.back + SWING.strike) strike();
    if (mode === 'over') overT += dt;
    if (mode === 'fly') {
        if (stopT > 0) stopT -= dt;
        else {
            swing += dt;
            acc += dt;
            while (acc >= STEP && mode === 'fly') { step(STEP); acc -= STEP; }
            emitTrail(dt);
        }
    } else {
        d.px = d.x; d.py = d.y; d.prot = d.rot;
        if (mode !== 'over') { d.sqv += (-d.sq * 420 - d.sqv * 16) * dt; d.sq += d.sqv * dt; }
        world.tick(dt);
        if (mode === 'over') { const goal = Math.round(d.rot / TAU) * TAU + Math.atan(world.slope(d.x)); d.rot += (goal - d.rot) * (1 - Math.exp(-8 * dt)); }
    }
    stepParts(dt);
    moveCamera(dt, lerp(d.px, d.x, acc / STEP), lerp(d.py, d.y, acc / STEP));
}

function frame(now) {
    requestAnimationFrame(frame);
    const raw = (now - last) / 1000 || 0, dt = Math.min(.05, raw);
    last = now;
    if (raw < .2 && mode === 'fly' && !frozen) { // appareil lent : moins d’effets, puis moins de définition
        slow += raw;
        if (++frames >= 90) { if (slow / frames > .023) { if (rich) rich = false; else if (cap > 1) { cap -= .5; resize(); } } slow = frames = 0; }
    }
    if (isOpen('shopOverlay')) drawShopDog(dt);
    if (frozen && !dirty) return;
    if (!frozen) { update(dt); windLevel(mode === 'fly' && d.touch > .1 ? clamp((Math.hypot(d.vx, d.vy) - 500) / 2200, 0, 1) : 0); }
    dirty = false;
    draw(mode === 'fly' ? acc / STEP : 1);
    hud();
}

setMuted(S.mute);
soundUI();
newRun();
resize();
setView('home');
$('app').classList.remove('boot');
if (document.fonts) document.fonts.ready.then(() => { sprites.clear(); dirty = true; resize(); }); // textes peints avant l’arrivée de la police
requestAnimationFrame(frame);
