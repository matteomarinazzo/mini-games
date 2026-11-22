import { state, persist, setView, start, resumeGame, move, abandon, time, pause, resume, buy } from './core/state.js';
import { SKINS, EFFECTS, CATS, EQ, isOwned, theme } from './core/shop.js';
import { face } from './core/art.js';
import { PT, burst } from './core/fx.js';

const $ = (id) => document.getElementById(id);
const fmt = (ms) => {
    const s = Math.floor(ms / 1000);
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
};

const STEP = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 38;
const ABANDON_CONFIRM_MS = 3000;
const board = $('board');
const stage = $('stage');
const pauseOv = $('pauseOverlay');
const rulesOv = $('rulesOverlay');
const abandonBtn = $('abandonBtn');
let key = '';
let cells = [];
let hero = null;
let cs = 0;
let busy = false;
let queued = null;
let abandonTimer = 0;
let resumeAfterRules = false;
let tab = 'skins';
let shopMsg = '';
let sig = '';

const current = () => state.run || (state.result && state.result.run);

function place(r, ms) {
    if (!hero || !r) return;
    hero.style.transitionDuration = ms + 'ms';
    hero.style.transform = 'translate(' + r.x * cs + 'px, ' + r.y * cs + 'px)';
}

function fit() {
    if (state.view !== 'game' || !cells.length) return;
    const n = Math.round(Math.sqrt(cells.length));
    cs = Math.max(8, Math.floor(Math.min(stage.clientWidth - 24, stage.clientHeight - 24) / (n + .6)));
    board.style.setProperty('--cs', cs + 'px');
    board.style.gridTemplateColumns = 'repeat(' + n + ', ' + cs + 'px)';
    board.style.gridAutoRows = cs + 'px';
    hero.style.width = cs + 'px';
    hero.style.height = cs + 'px';
    place(current(), 0);
}

function renderGame(anim) {
    const res = state.result;
    const r = current();
    if (!r) return;
    const k = r.seed + ':' + r.w;
    if (k !== key) {
        key = k;
        board.textContent = '';
        cells = [];
        const wl = new Set(r.murs);
        for (let i = 0; i < r.w * r.h; i++) {
            const d = document.createElement('div');
            if (wl.has(i)) d.innerHTML = '<b class="wf"></b><b class="ws"></b><b class="wt"></b>';
            d.style.setProperty('--k', (i % r.w) + ((i / r.w) | 0));
            board.append(d);
            cells.push(d);
        }
        hero = document.createElement('div');
        hero.className = 'hero';
        hero.innerHTML = face(state.equip.gear);
        board.append(hero);
    }
    fit();
    const walls = new Set(r.murs);
    const paint = new Set(r.peint);
    for (let i = 0; i < cells.length; i++) {
        const x = i % r.w, y = (i / r.w) | 0;
        cells[i].className = 'c' + (walls.has(i) ? ' w' : paint.has(i) ? ' p' + ((x + y) & 1 ? ' o' : '') + ((i * 7919) % 13 < 3 ? ' s' : '') : '');
        cells[i].style.transitionDelay = '';
    }
    if (anim) {
        const total = Math.abs(r.x - anim.px) + Math.abs(r.y - anim.py);
        for (let j = anim.before; j < r.peint.length; j++) {
            const c = r.peint[j];
            const dist = Math.abs((c % r.w) - anim.px) + Math.abs(((c / r.w) | 0) - anim.py);
            cells[c].style.transitionDelay = Math.max(0, (dist - 0.5) * STEP) + 'ms';
        }
        hero.style.transform = 'translate(' + anim.px * cs + 'px, ' + anim.py * cs + 'px)';
        hero.getBoundingClientRect();
        place(r, total * STEP);
    } else {
        place(r, 0);
    }
    $('hudLabel').textContent = r.w + '×' + r.h + ' · ' + r.coups + '/' + r.par + ' coups';
    if (res) {
        $('ovSize').textContent = r.w + '×' + r.h;
        $('ovMoves').textContent = res.coups + '/' + res.par;
        $('ovTime').textContent = fmt(res.temps);
        $('ovCoins').textContent = '+' + res.pieces;
        $('ovDouble').hidden = !res.doubled;
        $('ovRecord').hidden = !res.record;
        $('ovBalance').textContent = state.coins;
    }
}

function renderMenu() {
    const r = state.run;
    $('continueBtn').hidden = !r;
    if (r) $('continueBtn').textContent = 'Reprendre la partie · ' + r.coups + '/' + r.par + ' coups';
    $('menuMsg').textContent = r ? 'Jouer remplace la partie en cours.' : '';
}

function tick() {
    if (state.view !== 'game') return;
    $('hudTime').textContent = fmt(state.run ? time() : state.result ? state.result.temps : 0);
}

function render(anim) {
    const v = state.view;
    applyTheme();
    $('play').hidden = v !== 'game';
    $('hudTime').hidden = v !== 'game';
    $('pauseBtn').hidden = v !== 'game';
    $('coins').textContent = state.coins;
    $('shopCoins').textContent = state.coins;
    $('startOverlay').classList.toggle('open', v === 'menu');
    $('shopOverlay').classList.toggle('open', v === 'shop');
    $('winOverlay').classList.toggle('open', v === 'game' && !!state.result && !busy);
    if (v === 'menu') {
        $('hudLabel').textContent = 'Fill it All';
        renderMenu();
    } else if (v === 'game') {
        renderGame(anim);
    } else {
        $('hudLabel').textContent = 'Boutique';
        renderShop();
    }
    tick();
    $('app').classList.remove('boot');
}

function applyTheme() {
    const e = state.equip, n = e.skin + '|' + e.gear + '|' + e.effect;
    if (n === sig) return;
    sig = n;
    const st = document.documentElement.style;
    for (const [k, v] of Object.entries(theme((SKINS.find((s) => s.id === e.skin) || SKINS[0]).color))) st.setProperty(k, v);
    const fx = EFFECTS.find((s) => s.id === e.effect);
    board.dataset.fx = (fx && fx.fx) || '';
    if (hero) hero.innerHTML = face(e.gear);
}

function trail(px, py, dx, dy, n) {
    const e = EFFECTS.find((s) => s.id === state.equip.effect), p = e && PT[e.pt];
    if (!p || !STEP) return;
    const top = hero.offsetTop, left = hero.offsetLeft;
    for (let i = 0; i <= n; i++) {
        setTimeout(() => burst(board, p, (px + dx * i + .5) * cs + left, top + (py + dy * i + .5) * cs, cs), i * STEP);
    }
}

function preview(cat, it) {
    const box = document.createElement('div');
    box.className = 'pvbox';
    if (cat === 'effects') {
        const g = document.createElement('div');
        g.className = 'pvfx';
        if (it.fx) g.dataset.fx = it.fx;
        for (let i = 0; i < 9; i++) {
            const c = document.createElement('div'), x = i % 3, y = (i / 3) | 0;
            c.className = 'c p' + ((x + y) & 1 ? ' o' : '') + (i % 4 === 1 ? ' s' : '');
            c.style.setProperty('--k', x + y);
            g.append(c);
        }
        const p = PT[it.pt];
        if (p) for (let i = 0; i < 6; i++) burst(g, p, 8 + (i * 37) % 50, 10 + (i * 23) % 46, 40, true);
        box.append(g);
    } else {
        const v = document.createElement('div');
        v.className = 'pv';
        if (cat === 'skins') for (const [k, val] of Object.entries(theme(it.color))) v.style.setProperty(k, val);
        v.innerHTML = '<div class="hero">' + face(cat === 'gear' ? it.id : 'none') + '</div>';
        box.append(v);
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
        card.append(preview(tab, it), name, btn);
        grid.append(card);
    }
    $('shopMsg').textContent = shopMsg;
}

function shopAct(it) {
    const s = buy(tab, it);
    shopMsg = s === 'bought' ? it.name + ' acheté et équipé !' : s === 'ok' ? it.name + ' équipé.' : 'Il te manque ' + s.slice(5) + ' pièces.';
    render();
}

const locked = () => busy || !!document.querySelector('.overlay.open');

function act(dx, dy) {
    if (state.view !== 'game' || !state.run) return;
    if (busy) {
        queued = [dx, dy];
        return;
    }
    if (locked()) return;
    const r = state.run;
    const anim = { px: r.x, py: r.y, before: r.peint.length };
    if (!move(dx, dy)) return;
    const total = Math.abs(r.x - anim.px) + Math.abs(r.y - anim.py);
    busy = true;
    hero.style.setProperty('--ex', dx);
    hero.style.setProperty('--ey', dy);
    render(anim);
    trail(anim.px, anim.py, dx, dy, total);
    setTimeout(() => {
        busy = false;
        render();
        if (queued) {
            const q = queued;
            queued = null;
            act(q[0], q[1]);
        }
    }, total * STEP + 40);
}

function resetAbandon() {
    clearTimeout(abandonTimer);
    abandonBtn.classList.remove('confirm');
    abandonBtn.textContent = 'Abandonner';
}

function openPause() {
    if (state.view !== 'game' || !state.run) return;
    resumeAfterRules = false;
    pause();
    resetAbandon();
    pauseOv.classList.add('open');
}

function closePause() {
    pauseOv.classList.remove('open');
    resetAbandon();
    resume();
    persist();
}

function openRules() {
    if (state.view === 'game' && state.run && !pauseOv.classList.contains('open')) {
        pause();
        resumeAfterRules = true;
    }
    rulesOv.classList.add('open');
}

function closeRules() {
    rulesOv.classList.remove('open');
    if (resumeAfterRules) {
        resumeAfterRules = false;
        resume();
        persist();
    }
}

const go = (v) => () => {
    queued = null;
    shopMsg = '';
    setView(v);
    render();
};

$('playBtn').addEventListener('click', () => {
    start();
    render();
});
$('continueBtn').addEventListener('click', () => {
    resumeGame();
    render();
});
$('shopBtn').addEventListener('click', go('shop'));
$('shopBack').addEventListener('click', go('menu'));
$('shopClose').addEventListener('click', go('menu'));
$('shopTabs').addEventListener('click', (e) => {
    const t = e.target.closest('.tab');
    if (!t) return;
    tab = t.dataset.tab;
    shopMsg = '';
    render();
});
$('winShop').addEventListener('click', go('shop'));
$('winMenu').addEventListener('click', () => {
    pause();
    location.href = '../../index.html';
});
$('winAgain').addEventListener('click', () => {
    start();
    render();
});
$('pauseBtn').addEventListener('click', openPause);
$('resumeBtn').addEventListener('click', closePause);
abandonBtn.addEventListener('click', () => {
    if (abandonBtn.classList.contains('confirm')) {
        resetAbandon();
        pauseOv.classList.remove('open');
        queued = null;
        abandon();
        render();
        return;
    }
    abandonBtn.classList.add('confirm');
    abandonBtn.textContent = 'Confirmer l\'abandon ?';
    abandonTimer = setTimeout(resetAbandon, ABANDON_CONFIRM_MS);
});
$('menuPauseBtn').addEventListener('click', () => {
    pause();
    location.href = '../../index.html';
});
$('rulesBtn').addEventListener('click', openRules);
$('rulesClose').addEventListener('click', closeRules);
rulesOv.addEventListener('click', (e) => {
    if (e.target === rulesOv) closeRules();
});

const KEYS = {
    arrowup: [0, -1], w: [0, -1], z: [0, -1],
    arrowdown: [0, 1], s: [0, 1],
    arrowleft: [-1, 0], a: [-1, 0], q: [-1, 0],
    arrowright: [1, 0], d: [1, 0],
};

document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === 'escape') {
        if (rulesOv.classList.contains('open')) closeRules();
        else if (pauseOv.classList.contains('open')) closePause();
        else openPause();
        return;
    }
    const d = KEYS[k];
    if (!d || state.view !== 'game') return;
    e.preventDefault();
    act(d[0], d[1]);
});

let touch = null;
stage.addEventListener('pointerdown', (e) => {
    touch = { id: e.pointerId, x: e.clientX, y: e.clientY };
    stage.setPointerCapture(e.pointerId);
});
stage.addEventListener('pointermove', (e) => {
    if (!touch || touch.id !== e.pointerId) return;
    const dx = e.clientX - touch.x, dy = e.clientY - touch.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    touch = null;
    if (Math.abs(dx) > Math.abs(dy)) act(dx > 0 ? 1 : -1, 0);
    else act(0, dy > 0 ? 1 : -1);
});
const endTouch = () => {
    touch = null;
};
stage.addEventListener('pointerup', endTouch);
stage.addEventListener('pointercancel', endTouch);

document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return;
    if (state.view === 'game' && state.run) openPause();
    else pause();
});
addEventListener('pagehide', pause);
addEventListener('pageshow', (e) => {
    if (e.persisted) openPause();
});
addEventListener('resize', fit);

setInterval(tick, 250);
render();
if (state.view === 'game' && state.run) openPause();
