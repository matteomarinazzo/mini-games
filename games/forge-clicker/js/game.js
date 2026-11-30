import { createGL, createCamera, MATS, matMesh } from './core/gl.js';
const KEY = 'forge-clicker';
const $ = (id) => document.getElementById(id);

const TIERS = [
    ['Pierre', 0, 1], ['Bronze', 3e5, 1.2], ['Argent', 4e7, 1.5],
    ['Or', 6e8, 2], ['Émeraude', 4e9, 3], ['Diamant', 2e10, 5]
];
const OLD_T = [0, 1e3, 2.5e4, 5e5, 1e7, 2.5e8];
const UPS = [
    { n: 'Frappe', c: 15, max: Infinity },
    { n: 'Critique', c: 50, max: Infinity },
    { n: 'Souffle', c: 100, max: Infinity },
    { n: 'Marteau autonome', c: 200, max: Infinity },
    { n: 'Veille', c: 500, max: Infinity },
    { n: 'Brasero', c: 500, max: Infinity }
];
const ITEMS = [
    { n: 'Soufflet', c: 15, p: 0.1, t: 0 },
    { n: 'Enclume', c: 100, p: 0.5, t: 100 },
    { n: 'Fourneau', c: 500, p: 4, t: 1e3 },
    { n: 'Apprenti', c: 3000, p: 10, t: 1e4 },
    { n: 'Creuset', c: 10000, p: 40, t: 1e5 },
    { n: 'Fonderie', c: 40000, p: 100, t: 1e6 },
    { n: 'Mine', c: 200000, p: 400, t: 1e7 },
    { n: 'Haut-fourneau', c: 1500000, p: 1600, t: 1e8 }
];

/* Missions : une seule active, liste fixe dans cet ordre.
   t : clk clics · crt critiques · u niveau d'amélioration (i) · o objets possédés (i) · cv gain par clic
       pps production/s · tot total gagné · off gain hors ligne encaissé d'un coup · cap déblocage du lingot (to)
   r : p prime de pépites (v) · g gains ×2 pendant v secondes · a clics automatiques ×2 pendant v secondes */
const MAXBUF = 900;
const LING = ['', 'de bronze', 'd’argent', 'd’or', 'd’émeraude', 'de diamant'];
const CH = [
    // Pierre
    { t: 'clk', n: 15, r: 'p', v: 20 },
    { t: 'o', i: 0, n: 2, r: 'p', v: 30 },
    { t: 'u', i: 0, n: 3, r: 'p', v: 50 },
    { t: 'u', i: 1, n: 3, r: 'p', v: 150 },
    { t: 'u', i: 3, n: 2, r: 'p', v: 300 },
    { t: 'cv', n: 14, r: 'g', v: 40 },
    { t: 'tot', n: 5e3, r: 'p', v: 1e3 },
    { t: 'o', i: 2, n: 2, r: 'a', v: 60 },
    { t: 'tot', n: 6e4, r: 'p', v: 6e3 },
    { t: 'cap', to: 1, r: 'g', v: 120 },
    // Bronze
    { t: 'clk', n: 700, r: 'g', v: 60 },
    { t: 'o', i: 1, n: 8, r: 'p', v: 8e4 },
    { t: 'u', i: 2, n: 30, r: 'a', v: 90 },
    { t: 'o', i: 3, n: 10, r: 'p', v: 1.2e5 },
    { t: 'u', i: 4, n: 5, r: 'p', v: 1.5e5 },
    { t: 'pps', n: 1.5e4, r: 'g', v: 90 },
    { t: 'u', i: 5, n: 4, r: 'p', v: 2e5 },
    { t: 'o', i: 5, n: 18, r: 'a', v: 120 },
    { t: 'crt', n: 500, r: 'p', v: 4e5 },
    { t: 'u', i: 0, n: 66, r: 'p', v: 5e5 },
    { t: 'tot', n: 2.5e7, r: 'g', v: 120 },
    { t: 'cap', to: 2, r: 'a', v: 180 },
    // Argent
    { t: 'clk', n: 1500, r: 'g', v: 120 },
    { t: 'o', i: 4, n: 30, r: 'p', v: 1e6 },
    { t: 'u', i: 2, n: 70, r: 'a', v: 120 },
    { t: 'pps', n: 3.5e5, r: 'g', v: 150 },
    { t: 'u', i: 1, n: 60, r: 'p', v: 4e6 },
    { t: 'crt', n: 1000, r: 'a', v: 150 },
    { t: 'o', i: 7, n: 8, r: 'p', v: 3e6 },
    { t: 'u', i: 3, n: 62, r: 'p', v: 7e6 },
    { t: 'u', i: 4, n: 10, r: 'g', v: 180 },
    { t: 'o', i: 5, n: 32, r: 'p', v: 8e6 },
    { t: 'tot', n: 4.5e8, r: 'p', v: 1.1e7 },
    { t: 'cap', to: 3, r: 'g', v: 240 },
    // Or
    { t: 'o', i: 6, n: 35, r: 'g', v: 180 },
    { t: 'u', i: 2, n: 94, r: 'p', v: 1.5e7 },
    { t: 'pps', n: 1.4e6, r: 'a', v: 180 },
    { t: 'crt', n: 1700, r: 'p', v: 1.6e7 },
    { t: 'u', i: 4, n: 16, r: 'p', v: 1.7e7 },
    { t: 'o', i: 7, n: 30, r: 'g', v: 210 },
    { t: 'clk', n: 3200, r: 'p', v: 1.9e7 },
    { t: 'u', i: 3, n: 77, r: 'a', v: 210 },
    { t: 'tot', n: 2.6e9, r: 'g', v: 210 },
    { t: 'u', i: 5, n: 10, r: 'p', v: 3e7 },
    { t: 'o', i: 4, n: 54, r: 'p', v: 3e7 },
    { t: 'cap', to: 4, r: 'a', v: 300 },
    // Émeraude
    { t: 'u', i: 0, n: 105, r: 'g', v: 240 },
    { t: 'o', i: 7, n: 42, r: 'p', v: 3.8e7 },
    { t: 'clk', n: 6500, r: 'a', v: 240 },
    { t: 'pps', n: 3.2e6, r: 'p', v: 3.9e7 },
    { t: 'u', i: 2, n: 108, r: 'g', v: 270 },
    { t: 'crt', n: 5000, r: 'p', v: 4e7 },
    { t: 'o', i: 6, n: 50, r: 'a', v: 270 },
    { t: 'u', i: 3, n: 98, r: 'p', v: 5e7 },
    { t: 'tot', n: 1.4e10, r: 'p', v: 5.1e7 },
    { t: 'o', i: 5, n: 62, r: 'g', v: 300 },
    { t: 'u', i: 1, n: 108, r: 'a', v: 300 },
    { t: 'cap', to: 5, r: 'g', v: 300 },
    // Diamant : tronçon écrit à la main, puis suite déterministe (gen)
    { t: 'u', i: 0, n: 120, r: 'p', v: 6e7 },
    { t: 'o', i: 7, n: 48, r: 'g', v: 300 },
    { t: 'clk', n: 10000, r: 'p', v: 7e7 },
    { t: 'pps', n: 6.5e6, r: 'a', v: 300 },
    { t: 'tot', n: 3.5e10, r: 'p', v: 8e7 },
    { t: 'crt', n: 9000, r: 'g', v: 300 },
    { t: 'u', i: 3, n: 112, r: 'p', v: 8e7 }
];
const START = [0];
CH.forEach((m, i) => { if (m.t === 'cap') START[m.to] = i + 1; });
const NICE = (x) => { const e = Math.pow(10, Math.floor(Math.log10(x)) - 1); return Math.round(x / e) * e; };
function gen(k) {
    const j = Math.floor(k / 7), c = k % 7, r = ['p', 'g', 'p', 'a'][k % 4];
    const m = { r, v: r === 'p' ? NICE(1e8 * Math.pow(1.3, j)) : 300 };
    if (c === 0) { m.t = 'clk'; m.n = 14000 + 4500 * j; }
    else if (c === 1) { m.t = 'u'; m.i = j % 4; m.n = [128, 116, 116, 116][m.i] + 2 * j; }
    else if (c === 2) { m.t = 'tot'; m.n = NICE(5e10 * Math.pow(1.6, j)); }
    else if (c === 3) { m.t = 'o'; m.i = 4 + j % 4; m.n = [90, 78, 62, 55][j % 4] + 2 * j; }
    else if (c === 4) { m.t = 'crt'; m.n = 12500 + 3500 * j; }
    else if (c === 5) { m.t = 'pps'; m.n = NICE(8e6 * Math.pow(1.4, j)); }
    else { m.t = 'cv'; m.n = 650 + 30 * j; }
    return m;
}
const mission = (i) => i < CH.length ? CH[i] : gen(i - CH.length);

const SUF = ['', 'k', 'M', 'Md', 'B', 'T'];
function fmt(n, d) {
    if (!isFinite(n) || n < 0) n = 0;
    let s;
    if (n < 1000) {
        s = d ? String(Math.floor(n * 10 + 1e-9) / 10) : String(Math.floor(n));
    } else {
        let k = 0;
        while (n >= 1000 && k < SUF.length - 1) { n /= 1000; k++; }
        s = String(Math.floor(n * 10) / 10) + SUF[k];
    }
    return s.replace('.', ',');
}

let S = fresh();
let tier = 0, acc = 0, lastAutoFx = 0, autoG = 1;

function fresh() {
    return { pepites: 0, total: 0, lv: [0, 0, 0, 0, 0, 0], cnt: [0, 0, 0, 0, 0, 0, 0, 0], lastTick: Date.now(), tier: 0, mi: 0, clk: 0, crt: 0, offBest: 0, gEnd: 0, aEnd: 0 };
}

function load() {
    try {
        const raw = localStorage.getItem(KEY);
        if (!raw) return null;
        const o = JSON.parse(raw);
        if (!o || (o.v !== 1 && o.v !== 2)) return null;
        const num = (x) => (typeof x === 'number' && isFinite(x) && x >= 0 ? x : 0);
        const s = fresh();
        s.pepites = num(o.pepites);
        s.total = Math.max(num(o.total), s.pepites);
        s.lv = UPS.map((u, i) => Math.min(u.max, Math.floor(num(o.niveaux && o.niveaux[i]))));
        s.cnt = ITEMS.map((_, i) => Math.floor(num(o.comptes && o.comptes[i])));
        s.lastTick = typeof o.lastTick === 'number' && isFinite(o.lastTick) ? o.lastTick : Date.now();
        if (o.v === 2) {
            s.tier = Math.min(TIERS.length - 1, Math.floor(num(o.tier)));
            s.mi = Math.floor(num(o.mi));
            s.clk = Math.floor(num(o.clk));
            s.crt = Math.floor(num(o.crt));
            s.offBest = num(o.offBest);
            const lim = Date.now() + MAXBUF * 1000;
            s.gEnd = Math.min(num(o.gEnd), lim);
            s.aEnd = Math.min(num(o.aEnd), lim);
        } else {
            s.tier = oldTierOf(s.total);
            s.mi = START[s.tier];
        }
        return s;
    } catch (e) { return null; }
}

function save() {
    try {
        tick(true);
        localStorage.setItem(KEY, JSON.stringify({ v: 2, pepites: S.pepites, total: S.total, niveaux: S.lv, comptes: S.cnt, lastTick: S.lastTick, tier: S.tier, mi: S.mi, clk: S.clk, crt: S.crt, offBest: S.offBest, gEnd: S.gEnd, aEnd: S.aEnd }));
    } catch (e) { }
}

const oldTierOf = (t) => { for (let i = OLD_T.length - 1; i > 0; i--) if (t >= OLD_T[i]) return i; return 0; };
const mult = () => TIERS[tier][2];
const clickBase = () => (1 + S.lv[0]) * mult();
const critChance = () => S.lv[1] <= 20 ? 0.02 * S.lv[1] : 0.4 + 0.59 * (1 - 1 / (1 + 0.05 * (S.lv[1] - 20)));
const souffle = () => 1 + 0.1 * S.lv[2];
const cps = () => 0.5 * S.lv[3];
const offPct = () => 0.1 + 0.1 * S.lv[4];
const offMaxH = () => 1 + S.lv[5];
const unitProd = (i) => ITEMS[i].p * souffle() * mult();
const gMul = () => Date.now() < S.gEnd ? 2 : 1;
function ppsBase() {
    let b = 0;
    for (let i = 0; i < ITEMS.length; i++) b += S.cnt[i] * ITEMS[i].p;
    return b * souffle() * mult();
}
const pps = () => ppsBase() * gMul();
const upCost = (i) => Math.ceil(UPS[i].c * Math.pow(1.15, S.lv[i]));
const itemCost = (i) => Math.ceil(ITEMS[i].c * Math.pow(1.15, S.cnt[i]));
const unlocked = (i) => S.total >= ITEMS[i].t;

function add(v) { S.pepites += v; S.total += v; }

const zone = $('zone'), ingot = $('ingot');

function floater(txt, crit, x, y) {
    if (zone.querySelectorAll('.float').length > 14) return;
    const el = document.createElement('span');
    el.className = 'float' + (crit ? ' crit' : '');
    el.textContent = '+' + txt;
    el.style.left = x + 'px';
    el.style.top = y + 'px';
    zone.appendChild(el);
    const a = el.animate([
        { transform: 'translate(-50%,-50%) scale(.6)', opacity: 0 },
        { transform: 'translate(-50%,-90%) scale(1.1)', opacity: 1, offset: .2 },
        { transform: 'translate(-50%,-260%) scale(1)', opacity: 0 }
    ], { duration: crit ? 1000 : 800, easing: 'ease-out' });
    a.onfinish = () => el.remove();
}

const TIER_IDS = ['pierre', 'bronze', 'argent', 'or', 'emeraude', 'diamant'];

const cv = $('gl'), R = createGL(cv), cam = createCamera(24, .5, 30), meshes = [];
let hit = -1, hitStrong = false, raf = 0;

function frame(now) {
    raf = 0;
    if (!R) return;
    let k = 0;
    if (hit >= 0) {
        const u = Math.max(0, (now - hit) / 250);
        if (u >= 1) hit = -1;
        else if (u < .28) k = 1 - Math.pow(1 - u / .28, 2);
        else { const x = (u - .28) / .72 - 1; k = 1 - (1 + 2.7 * x * x * x + 1.7 * x * x); }
    }
    const M = MATS[tier], s = hitStrong ? 1 : 0;
    const sy = 1 - (s ? .1 : .06) * k, sxz = 1 + (s ? .05 : .03) * k, ty = tier < 4 ? 0 : -(s ? .05 : .03) * k;
    const y = M.yaw * Math.PI / 180, p = M.pit * Math.PI / 180, D = 4.2;
    cam.aspect = R.w / R.h;
    cam.look(D * Math.sin(y) * Math.cos(p), D * Math.sin(p), -D * Math.cos(y) * Math.cos(p), 0, 0, 0);
    if (!meshes[tier]) meshes[tier] = matMesh(R, tier);
    R.begin(cam, 0, 0, R.w, R.h);
    R.mat(M.sp, M.sh, M.met);
    R.draw(meshes[tier], new Float32Array([sxz, 0, 0, 0, 0, sy, 0, 0, 0, 0, sxz, 0, 0, ty, 0, 1]), M.em + .3 * k);
    R.end();
    if (hit >= 0) raf = requestAnimationFrame(frame);
}

function redraw() { if (R && !raf) raf = requestAnimationFrame(frame); }

function squash(strong) {
    hit = performance.now();
    hitStrong = !!strong;
    redraw();
}

if (R) new ResizeObserver(() => {
    R.resize(ingot.clientWidth, ingot.clientHeight, Math.min(devicePixelRatio || 1, 2));
    redraw();
}).observe(ingot);

function doClick(x, y, auto) {
    const crit = Math.random() < critChance();
    const v = clickBase() * (crit ? 10 : 1) * (auto ? autoG : gMul());
    if (!auto) { S.clk++; if (crit) S.crt++; }
    add(v);
    if (auto) {
        const now = performance.now();
        if (now - lastAutoFx < 220) return;
        lastAutoFx = now;
        const r = zone.getBoundingClientRect();
        x = r.width / 2 + (Math.random() - .5) * Math.min(r.width, 300) * .6;
        y = r.height / 2 + (Math.random() - .5) * 80;
    }
    squash(crit);
    floater(fmt(v, true), crit, x, y);
}

function autoClicks(dt) {
    acc += cps() * dt;
    const n = Math.floor(acc);
    if (n < 1) return;
    acc -= n;
    if (n <= 40) {
        for (let i = 0; i < n; i++) doClick(0, 0, true);
    } else {
        add(n * clickBase() * (1 + critChance() * 9) * autoG);
    }
}

function tick(silent) {
    const now = Date.now();
    let dt = (now - S.lastTick) / 1000;
    if (!(dt > 0)) dt = 0;
    dt = Math.min(dt, offMaxH() * 3600);
    const t0 = now - dt * 1000;
    S.lastTick = now;
    if (dt > 0) {
        const og = Math.max(0, Math.min(now, S.gEnd) - t0) / 1000;
        const oa = Math.max(0, Math.min(now, S.aEnd) - t0) / 1000;
        autoG = 1 + og / dt;
        add(ppsBase() * dt * autoG);
        autoClicks(dt + oa);
        autoG = 1;
    }
    if (!silent) render();
}

const setT = (el, s) => { if (el._t !== s) { el._t = s; el.textContent = s; } };
const upRows = [], itemRows = [];

function makeRow(name, onBuy, onAd) {
    const row = document.createElement('div');
    row.className = 'row';
    row.innerHTML = '<div class="info"><b></b><span class="lvl"></span><small></small></div><div class="btns"><button class="buy" type="button"></button></div>';
    row.firstChild.firstChild.textContent = name;
    const r = { row, lvl: row.querySelector('.lvl'), desc: row.querySelector('small'), btn: row.querySelector('.buy') };
    r.btn.addEventListener('click', onBuy);
    if (onAd) {
        r.ad = document.createElement('button');
        r.ad.type = 'button';
        r.ad.className = 'btn-boost-ad hidden';
        r.ad.textContent = '🎬 Vidéo';
        r.ad.title = 'Regarder une vidéo pour obtenir +5';
        r.ad.setAttribute('aria-label', 'Regarder une vidéo pour obtenir +5 : ' + name);
        r.ad.addEventListener('click', onAd);
        row.querySelector('.btns').prepend(r.ad);
    }
    return r;
}

function buildPanel() {
    UPS.forEach((u, i) => { const r = makeRow(u.n, () => buyUp(i), () => watchAd('up', i)); upRows.push(r); $('ups').appendChild(r.row); });
    ITEMS.forEach((o, i) => { const r = makeRow(o.n, () => buyItem(i), () => watchAd('item', i)); itemRows.push(r); $('items').appendChild(r.row); });
}

function buyUp(i) {
    tick(true);
    const c = upCost(i);
    if (S.lv[i] >= UPS[i].max || S.pepites < c) return;
    S.pepites -= c;
    S.lv[i]++;
    save();
    render();
}

let adBusy = false;
async function watchAd(kind, i) {
    if (adBusy) return;
    adBusy = true;
    const up = kind === 'up', n = (up ? UPS : ITEMS)[i].n;
    try {
        const { showRewardedAd } = await import('../../../js/utils/ads.js');
        await showRewardedAd({
            title: up ? 'Gagner 5 niveaux de ' + n.toLowerCase() : 'Gagner 5 objets : ' + n.toLowerCase(),
            rewardText: 'Regarde la vidéo jusqu’à la fin pour gagner ' + (up ? '5 niveaux' : '5 objets') + ' : ' + n + '.',
            onReward: () => {
                tick(true);
                (up ? S.lv : S.cnt)[i] += 5;
                save();
                render();
            }
        });
    } catch (e) { console.warn('[Ad]', e); }
    adBusy = false;
}

function buyItem(i) {
    tick(true);
    const c = itemCost(i);
    if (!unlocked(i) || S.pepites < c) return;
    S.pepites -= c;
    S.cnt[i]++;
    save();
    render();
}

function upDesc(i) {
    switch (i) {
        case 0: return '+1 clic par niveau · clic : ' + fmt(clickBase(), true);
        case 1: return '+2 % par niveau · chance : ' + Math.round(critChance() * 100) + ' % (×10)';
        case 2: return '+10 % de production par niveau · actuel : +' + S.lv[2] * 10 + ' %';
        case 3: return '+0,5 clic/s par niveau · actuel : ' + fmt(cps(), true) + ' clic/s';
        case 4: return '+10 % par niveau · hors ligne : ' + Math.round(offPct() * 100) + ' %';
        default: return '+1 h par niveau · durée max : ' + offMaxH() + ' h';
    }
}

function applyTier() {
    document.body.dataset.tier = tier;
    ingot.dataset.tier = TIER_IDS[tier];
    redraw();
    const c = getComputedStyle(document.body).getPropertyValue('--hud').trim();
    if (c) document.querySelector('meta[name="theme-color"]').setAttribute('content', c);
}

const mEl = $('mission'), mName = $('mName'), mProg = $('mProg'), mRew = $('mRew');
let mq = [], mTimer = 0, mPct = -1, mTap = null;

function mCur(m) {
    switch (m.t) {
        case 'u': return S.lv[m.i];
        case 'o': return S.cnt[m.i];
        case 'cv': return clickBase();
        case 'pps': return ppsBase();
        case 'clk': return S.clk;
        case 'crt': return S.crt;
        case 'off': return S.offBest;
        default: return S.total;
    }
}
const mGoal = (m) => m.t === 'cap' ? TIERS[m.to][1] : m.n;
const mDone = (m) => mCur(m) >= mGoal(m);

function mLabel(m) {
    switch (m.t) {
        case 'clk': return 'Frappe le lingot';
        case 'crt': return 'Coups critiques';
        case 'u': return 'Amélioration : ' + UPS[m.i].n;
        case 'o': return 'Objet : ' + ITEMS[m.i].n;
        case 'cv': return 'Gain par clic';
        case 'pps': return 'Production par seconde';
        case 'tot': return 'Pépites gagnées au total';
        case 'off': return 'Hors ligne : quitte la forge, puis reviens';
        default: return 'Débloque le lingot ' + LING[m.to];
    }
}

function mProgTxt(m) {
    const c = mCur(m), g = mGoal(m), v = Math.min(c, g);
    if (m.t === 'u') return 'niveau ' + v + '/' + g;
    return fmt(v, m.t === 'cv' || m.t === 'pps') + '/' + fmt(g);
}

const secTxt = (s) => s < 60 ? s + ' s' : Math.floor(s / 60) + ' min' + (s % 60 ? ' ' + (s % 60) + ' s' : '');
const clock = (s) => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');

function rewTxt(m) {
    if (m.r === 'p') return 'Prime : +' + fmt(m.v) + ' pépites';
    return (m.r === 'g' ? '×2 gains pendant ' : '×2 clics automatiques pendant ') + secTxt(m.v);
}

function giveReward(m) {
    if (m.r === 'p') { add(m.v); return; }
    const now = Date.now(), k = m.r === 'g' ? 'gEnd' : 'aEnd';
    S[k] = Math.min(Math.max(S[k], now) + m.v * 1000, now + MAXBUF * 1000);
}

function unlockTier(to) {
    if (to <= S.tier) return;
    S.tier = to;
    tier = to;
    applyTier();
    showTier(to);
}

function mPump() {
    if (mTimer || !mq.length) return;
    mTimer = setTimeout(() => { mTimer = 0; mq.shift(); mPump(); renderMission(); }, mq[0].ms);
}

function stepMissions() {
    const first = mq.length;
    let n = 0;
    while (n < 80) {
        const m = mission(S.mi);
        if (!mDone(m)) break;
        tick(true);
        giveReward(m);
        if (n > 0) mq.push({ k: 'show', name: mLabel(m), prog: mProgTxt(m), rew: 'Récompense : ' + rewTxt(m), pct: 100, ms: 420 });
        mq.push({ k: 'ok', name: m.t === 'cap' ? '✓ Lingot ' + LING[m.to] + ' débloqué' : '✓ Mission accomplie', prog: '', rew: rewTxt(m), pct: 100, ms: 560 });
        S.mi++;
        if (m.t === 'cap') unlockTier(m.to);
        n++;
    }
    if (!n) return;
    if (n > 5) for (let i = first; i < mq.length; i++) mq[i].ms = Math.round(mq[i].ms * .45);
    mq[mq.length - 1].ms = n > 5 ? 600 : 1700;
    mPump();
    save();
}

function renderMission() {
    const it = mq[0], m = mission(S.mi);
    let name, prog, rew, pct;
    if (it) { name = it.name; prog = it.prog; rew = it.rew; pct = it.pct; }
    else {
        name = mLabel(m);
        prog = mProgTxt(m);
        rew = 'Récompense : ' + rewTxt(m);
        pct = Math.min(1, mCur(m) / mGoal(m)) * 100;
    }
    setT(mName, name);
    setT(mProg, prog);
    setT(mRew, rew);
    const p = Math.round(pct);
    if (p !== mPct) { mPct = p; mEl.style.setProperty('--p', p + '%'); }
    mEl.classList.toggle('ok', !!it && it.k === 'ok');
    mEl.classList.toggle('show', !!it && it.k === 'show');
    const tap = !it && (m.t === 'u' || m.t === 'o');
    if (tap !== mTap) {
        mTap = tap;
        mEl.classList.toggle('tap', tap);
        mEl.setAttribute('role', tap ? 'button' : 'status');
        mEl.tabIndex = tap ? 0 : -1;
    }
}

function renderBuffs() {
    const now = Date.now();
    const g = Math.max(0, Math.ceil((S.gEnd - now) / 1000)), a = Math.max(0, Math.ceil((S.aEnd - now) / 1000));
    $('buffG').hidden = !g;
    $('buffA').hidden = !a;
    $('hudBuffs').hidden = !(g || a);
    if (g) setT($('buffG'), '×2 gains ' + clock(g));
    if (a) setT($('buffA'), '×2 clics auto ' + clock(a));
}

function focusMission() {
    if (mq.length) return;
    const m = mission(S.mi);
    if (m.t !== 'u' && m.t !== 'o') return;
    const r = (m.t === 'u' ? upRows : itemRows)[m.i];
    if (!r) return;
    openPanel();
    const body = $('panel').querySelector('.panel-body');
    body.scrollTop += r.row.getBoundingClientRect().top - body.getBoundingClientRect().top - (body.clientHeight - r.row.offsetHeight) / 2;
    r.row.classList.remove('hl');
    void r.row.offsetWidth;
    r.row.classList.add('hl');
    setTimeout(() => r.row.classList.remove('hl'), 1800);
}

function render() {
    stepMissions();
    setT($('pep'), fmt(S.pepites));
    setT($('pps'), fmt(pps(), true));
    setT($('tierName'), TIERS[tier][0]);
    setT($('tierMult'), '×' + String(TIERS[tier][2]).replace('.', ','));
    setT($('clickVal'), fmt(clickBase() * gMul(), true));
    for (let i = 0; i < UPS.length; i++) {
        const r = upRows[i], max = S.lv[i] >= UPS[i].max;
        setT(r.lvl, 'Niv. ' + S.lv[i]);
        setT(r.desc, upDesc(i));
        setT(r.btn, max ? 'Max' : fmt(upCost(i)));
        r.btn.disabled = max || S.pepites < upCost(i);
        r.ad.classList.toggle('hidden', S.pepites >= upCost(i));
    }
    for (let i = 0; i < ITEMS.length; i++) {
        const r = itemRows[i], ok = unlocked(i);
        r.row.classList.toggle('locked', !ok);
        setT(r.lvl, ok ? '× ' + S.cnt[i] : '');
        setT(r.desc, ok
            ? fmt(unitProd(i), true) + '/s chacun · produit ' + fmt(S.cnt[i] * unitProd(i), true) + '/s'
            : 'Dès ' + fmt(ITEMS[i].t) + ' pépites gagnées');
        setT(r.btn, ok ? fmt(itemCost(i)) : 'Verrouillé');
        r.btn.disabled = !ok || S.pepites < itemCost(i);
        r.ad.classList.toggle('hidden', !ok || S.pepites >= itemCost(i));
    }
    renderBuffs();
    renderMission();
}

function duration(ms) {
    if (ms < 60000) return 'moins d’1 min';
    const m = Math.floor(ms / 60000);
    if (m < 60) return m + ' min';
    const h = Math.floor(m / 60);
    if (h < 24) return m % 60 ? h + ' h ' + String(m % 60).padStart(2, '0') + ' min' : h + ' h';
    return h % 24 ? Math.floor(h / 24) + ' j ' + (h % 24) + ' h' : Math.floor(h / 24) + ' j';
}

let pendingTier = null;

function offline() {
    const now = Date.now();
    const raw = now - S.lastTick;
    S.lastTick = now;
    if (!(raw > 0)) return;
    const cap = offMaxH() * 3600e3;
    const gain = ppsBase() * offPct() * Math.min(raw, cap) / 1000;
    if (!(gain > 0)) return;
    add(gain);
    S.offBest = Math.max(S.offBest, gain);
    const s = fmt(gain, true);
    setT($('oAway'), duration(raw));
    setT($('oPct'), Math.round(offPct() * 100) + ' %');
    setT($('oMax'), offMaxH() + ' h');
    setT($('oPps'), fmt(ppsBase(), true) + '/s');
    setT($('oGain'), '+' + (s === '0' ? 'moins de 0,1' : s));
    $('oCap').hidden = raw <= cap;
    $('offOverlay').classList.add('open');
}

function showTier(t) {
    if ($('offOverlay').classList.contains('open')) { pendingTier = t; return; }
    const cur = TIERS[t], prev = TIERS[t - 1], next = TIERS[t + 1];
    const m = (x) => '×' + String(x[2]).replace('.', ',');
    $('tTitle').textContent = 'Nouvelle matière : ' + cur[0];
    $('tMult').textContent = prev ? m(prev) + ' → ' + m(cur) : m(cur);
    $('tTotal').textContent = fmt(S.total);
    $('tRowNext').hidden = $('tRowRest').hidden = !next;
    if (next) {
        const rest = Math.max(0, next[1] - S.total);
        $('tNext').textContent = next[0] + ' (' + fmt(next[1]) + ')';
        $('tRest').textContent = fmt(rest);
        $('tHow').textContent = 'Pour atteindre ' + next[0] + ' (' + m(next) + ') : gagne encore ' + fmt(rest) + ' pépites au total. Frappe, achète des objets et améliore la forge, puis valide la mission de déblocage.';
    } else {
        $('tHow').textContent = 'C’est la matière la plus rare : il n’y a pas de palier suivant.';
    }
    $('tierOverlay').classList.add('open');
}

function closeOff() {
    closeOv('offOverlay');
    if (pendingTier !== null) { const t = pendingTier; pendingTier = null; showTier(t); }
}

function openOv(id) { closePanel(); $(id).classList.add('open'); }
function closeOv(id) { $(id).classList.remove('open'); }
function closeAll() { ['rulesOverlay', 'resetOverlay'].forEach(closeOv); closePanel(); }
function openPanel() { document.body.classList.add('panel-open'); }
function closePanel() { document.body.classList.remove('panel-open'); }

function reset() {
    try { localStorage.removeItem(KEY); } catch (e) { }
    S = fresh();
    acc = 0;
    mq = [];
    clearTimeout(mTimer);
    mTimer = 0;
    pendingTier = null;
    closeOv('offOverlay');
    closeOv('tierOverlay');
    zone.querySelectorAll('.float').forEach((e) => e.remove());
    tier = 0;
    applyTier();
    closeAll();
    render();
}

function init() {
    buildPanel();
    const loaded = load();
    if (loaded) S = loaded;
    tier = S.tier;
    if (loaded) offline();
    applyTier();
    render();
    if (loaded) save();

    zone.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        const r = zone.getBoundingClientRect();
        tick(true);
        doClick(e.clientX - r.left, e.clientY - r.top, false);
        render();
    });
    zone.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        if (e.repeat) return;
        tick(true);
        doClick(zone.clientWidth / 2, zone.clientHeight / 2, false);
        render();
    });
    zone.addEventListener('contextmenu', (e) => e.preventDefault());

    $('burger').addEventListener('click', openPanel);
    mEl.addEventListener('click', focusMission);
    mEl.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); focusMission(); } });
    $('panelClose').addEventListener('click', closePanel);
    $('scrim').addEventListener('click', closePanel);
    $('rulesBtn').addEventListener('click', () => openOv('rulesOverlay'));
    $('rulesClose').addEventListener('click', () => closeOv('rulesOverlay'));
    $('rulesOverlay').addEventListener('click', (e) => { if (e.target.id === 'rulesOverlay') closeOv('rulesOverlay'); });
    $('resetBtn').addEventListener('click', () => openOv('resetOverlay'));
    $('resetCancel').addEventListener('click', () => closeOv('resetOverlay'));
    $('resetOk').addEventListener('click', reset);
    $('resetOverlay').addEventListener('click', (e) => { if (e.target.id === 'resetOverlay') closeOv('resetOverlay'); });
    $('offClose').addEventListener('click', closeOff);
    $('tierClose').addEventListener('click', () => closeOv('tierOverlay'));
    document.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape') return;
        if ($('tierOverlay').classList.contains('open')) closeOv('tierOverlay');
        else if ($('offOverlay').classList.contains('open')) closeOff();
        else closeAll();
    });

    document.addEventListener('visibilitychange', () => { if (document.hidden) save(); else tick(); });
    window.addEventListener('pagehide', save);
    setInterval(tick, 100);
    setInterval(save, 5000);
}

init();
