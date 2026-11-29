const KEY = 'forge-clicker';
const $ = (id) => document.getElementById(id);

const TIERS = [
    ['Pierre', 0, 1], ['Bronze', 1e3, 1.2], ['Argent', 2.5e4, 1.5],
    ['Or', 5e5, 2], ['Émeraude', 1e7, 3], ['Diamant', 2.5e8, 5]
];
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
let tier = 0, acc = 0, lastAutoFx = 0;

function fresh() {
    return { pepites: 0, total: 0, lv: [0, 0, 0, 0, 0, 0], cnt: [0, 0, 0, 0, 0, 0, 0, 0], lastTick: Date.now() };
}

function load() {
    try {
        const raw = localStorage.getItem(KEY);
        if (!raw) return null;
        const o = JSON.parse(raw);
        if (!o || o.v !== 1) return null;
        const num = (x) => (typeof x === 'number' && isFinite(x) && x >= 0 ? x : 0);
        const s = fresh();
        s.pepites = num(o.pepites);
        s.total = Math.max(num(o.total), s.pepites);
        s.lv = UPS.map((u, i) => Math.min(u.max, Math.floor(num(o.niveaux && o.niveaux[i]))));
        s.cnt = ITEMS.map((_, i) => Math.floor(num(o.comptes && o.comptes[i])));
        s.lastTick = typeof o.lastTick === 'number' && isFinite(o.lastTick) ? o.lastTick : Date.now();
        return s;
    } catch (e) { return null; }
}

function save() {
    try {
        tick(true);
        localStorage.setItem(KEY, JSON.stringify({ v: 1, pepites: S.pepites, total: S.total, niveaux: S.lv, comptes: S.cnt, lastTick: S.lastTick }));
    } catch (e) { }
}

const tierOf = (t) => { for (let i = TIERS.length - 1; i > 0; i--) if (t >= TIERS[i][1]) return i; return 0; };
const mult = () => TIERS[tier][2];
const clickBase = () => (1 + S.lv[0]) * mult();
const critChance = () => S.lv[1] <= 20 ? 0.02 * S.lv[1] : 0.4 + 0.59 * (1 - 1 / (1 + 0.05 * (S.lv[1] - 20)));
const souffle = () => 1 + 0.1 * S.lv[2];
const cps = () => 0.5 * S.lv[3];
const offPct = () => 0.1 + 0.1 * S.lv[4];
const offMaxH = () => 1 + S.lv[5];
const unitProd = (i) => ITEMS[i].p * souffle() * mult();
function pps() {
    let b = 0;
    for (let i = 0; i < ITEMS.length; i++) b += S.cnt[i] * ITEMS[i].p;
    return b * souffle() * mult();
}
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
const SOLIDS = ['.stone', '.metal', '.metal', '.metal', '.emerald', '.diamond'];

function squash(strong) {
    const t = tier;
    const el = ingot.querySelector(SOLIDS[t]);
    const solid = t < 4;
    const base = t === 0 ? 'rotateX(-22deg) rotateY(-34deg) ' : solid ? 'rotateX(-24deg) rotateY(-28deg) ' : '';
    const rest = base + (solid ? 'translateZ(0px) scaleY(1)' : 'translateY(0px) scale(1,1)');
    const down = base + (solid
        ? 'translateZ(-' + (strong ? 20 : 14) + 'px) scaleY(' + (strong ? .9 : .94) + ')'
        : 'translateY(' + (strong ? 5 : 3) + 'px) scale(1,' + (strong ? .9 : .94) + ')');
    el.style.willChange = 'transform';
    const a = el.animate([
        { transform: rest, easing: 'ease-out' },
        { transform: down, offset: .28, easing: 'cubic-bezier(.34,1.56,.64,1)' },
        { transform: rest }
    ], { duration: 250 });
    a.onfinish = a.oncancel = () => { el.style.willChange = ''; };
    if (solid && t > 0) {
        ingot.querySelectorAll('.spec').forEach((s) => s.animate([
            { opacity: 1, transform: 'skewX(-30deg) scaleX(1)', offset: 0 },
            { opacity: 1, transform: 'skewX(-30deg) scaleX(1.35)', offset: .3 },
            { transform: 'skewX(-30deg) scaleX(1)', offset: 1 }
        ], { duration: 250 }));
    } else if (!solid) {
        el.querySelectorAll('.glint').forEach((g) => g.animate([
            { transform: 'scale(1)' }, { transform: 'scale(1.7)', offset: .3 }, { transform: 'scale(1)' }
        ], { duration: 250 }));
    }
}

function doClick(x, y, auto) {
    const crit = Math.random() < critChance();
    const v = clickBase() * (crit ? 10 : 1);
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
        add(n * clickBase() * (1 + critChance() * 9));
    }
}

function tick(silent) {
    const now = Date.now();
    let dt = (now - S.lastTick) / 1000;
    if (!(dt > 0)) dt = 0;
    dt = Math.min(dt, offMaxH() * 3600);
    S.lastTick = now;
    if (dt > 0) {
        add(pps() * dt);
        autoClicks(dt);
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
    const c = getComputedStyle(document.body).getPropertyValue('--hud').trim();
    if (c) document.querySelector('meta[name="theme-color"]').setAttribute('content', c);
}

function render() {
    const t = tierOf(S.total);
    if (t !== tier) { const up = t > tier; tier = t; applyTier(); if (up) showTier(t); }
    setT($('pep'), fmt(S.pepites));
    setT($('pps'), fmt(pps(), true));
    setT($('tierName'), TIERS[tier][0]);
    setT($('tierMult'), '×' + String(TIERS[tier][2]).replace('.', ','));
    setT($('clickVal'), fmt(clickBase(), true));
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
    const gain = pps() * offPct() * Math.min(raw, cap) / 1000;
    if (!(gain > 0)) return;
    add(gain);
    const s = fmt(gain, true);
    setT($('oAway'), duration(raw));
    setT($('oPct'), Math.round(offPct() * 100) + ' %');
    setT($('oMax'), offMaxH() + ' h');
    setT($('oPps'), fmt(pps(), true) + '/s');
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
        $('tHow').textContent = 'Pour atteindre ' + next[0] + ' (' + m(next) + ') : gagne encore ' + fmt(rest) + ' pépites au total. Frappe, achète des objets et améliore la forge.';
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
    tier = tierOf(S.total);
    const t0 = tier;
    if (loaded) offline();
    tier = tierOf(S.total);
    if (tier > t0) pendingTier = tier;
    applyTier();
    render();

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
