import { N, pos, setPos, occupy, slides, canExit, exitPos, outPos, dirOf } from './core/rules.js';
import { generate } from './core/generate.js';
import { load, save } from './core/storage.js';
import { vehicleSvg } from './core/art.js';
import { initOnline, isOnline, fetchWorld, submitWorld, validScore, better, hasFb, MSG_MAX } from './core/records.js';

const COLORS = ['#4cc9f0', '#52d17c', '#ffd60a', '#a78bfa', '#2ec4b6', '#f4a261', '#4361ee', '#b7e34a', '#f78fb3'];
const RED = '#e63946';
const KEY_MS = 550, TOAST_MS = 950, MENU = '../../index.html';

const $ = (id) => document.getElementById(id);
const boardEl = $('board'), exitEl = $('exit'), toastEl = $('toast')
const startOv = $('startOverlay'), rulesOv = $('rulesOverlay'), pauseOv = $('pauseOverlay'), endOv = $('gameoverOverlay'), recOv = $('recordsOverlay'), popOv = $('recordMessagePopup');
const msgInput = $('recordMsgInput'), saveBtn = $('saveRecordMsgBtn');
const wait = (ms, v) => new Promise((r) => setTimeout(() => r(v), ms));
const show = (o) => o.classList.add('open'), hide = (o) => o.classList.remove('open');
const closeAll = () => [startOv, rulesOv, pauseOv, endOv, recOv, popOv].forEach(hide);

const pad2 = (n) => String(n).padStart(2, '0');
function fmtClock(ms) {
    const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60);
    return h ? `${h}:${pad2(m)}:${pad2(s % 60)}` : `${m}:${pad2(s % 60)}`;
}
const fmtDur = (ms) => `${fmtClock(ms)},${Math.floor(ms / 100) % 10}`;
const fmtRec = (s, t) => (s ? (t ? `${s} · ${fmtClock(t)}` : `${s}`) : '—');

let D = load();
let mode = 'start', sel = -1, drag = null, kb = null, kbTimer = 0, pending = null, run = 0, last = performance.now();
const els = [];

function persist() { save(D); }
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function put(i, q) {
    const v = D.vehicles[i], p = q === undefined ? pos(v) : q, e = els[i];
    e.style.left = `${(v.h ? p : v.c) * 100 / N}%`;
    e.style.top = `${(v.h ? v.r : p) * 100 / N}%`;
    e.style.width = `${(v.h ? v.len : 1) * 100 / N}%`;
    e.style.height = `${(v.h ? 1 : v.len) * 100 / N}%`;
}

function lane() {
    const { side: s, i } = D.exit, cs = 100 / N, T = 6, st = exitEl.style;
    st.cssText = '';
    exitEl.dataset.s = s;
    if (s === 1 || s === 3) {
        st.top = `${i * cs}%`; st.height = `${cs}%`; st.width = `calc(${T}% + 4px)`;
        st.left = s === 1 ? 'calc(100% - 1px)' : `calc(-${T}% - 3px)`;
    } else {
        st.left = `${i * cs}%`; st.width = `${cs}%`; st.height = `calc(${T}% + 4px)`;
        st.top = s === 2 ? 'calc(100% - 1px)' : `calc(-${T}% - 3px)`;
    }
}

function build() {
    els.forEach((e) => e.remove());
    els.length = 0;
    const dir = dirOf(D.exit);
    D.vehicles.forEach((v, i) => {
        const e = document.createElement('div');
        e.className = `v ${v.h ? 'h' : 'vt'}${i ? '' : ' red'}`;
        e.dataset.i = i;
        e.tabIndex = 0;
        e.setAttribute('role', 'button');
        e.setAttribute('aria-label', i ? (v.len > 2 ? 'Camion' : 'Voiture') : 'Voiture rouge');
        e.style.setProperty('--col', i ? COLORS[(i - 1) % COLORS.length] : RED);
        e.innerHTML = vehicleSvg(i, v.len, v.h, i ? (i % 2 ? 1 : -1) : dir, !i);
        boardEl.appendChild(e);
        els.push(e);
        put(i);
    });
    lane();
    select(-1);
}

function select(i) {
    sel = i;
    els.forEach((e, k) => e.classList.toggle('sel', k === i));
}

function renderWorld() { $('worldVal').textContent = D.world ? fmtRec(D.world.value, D.world.time) : '—'; }
function renderTime() { const s = fmtClock(D.elapsed); if ($('timeValue').textContent !== s) $('timeValue').textContent = s; }

function hud() {
    $('scoreValue').textContent = D.score;
    $('lvlVal').textContent = D.level;
    const m = $('movesVal');
    m.textContent = D.vehicles ? `${D.used} / ${D.limit}` : '– / –';
    m.classList.toggle('warn', !!D.vehicles && D.limit - D.used <= 1);
    renderTime();
    renderWorld();
}

function shake(el) {
    el.classList.remove('nope');
    void el.offsetWidth;
    el.classList.add('nope');
}

function toast(t) {
    toastEl.textContent = t;
    toastEl.classList.add('show');
    setTimeout(() => toastEl.classList.remove('show'), TOAST_MS - 150);
}

function setBoard(g) {
    D.vehicles = g.vehicles; D.exit = g.exit; D.limit = g.limit; D.used = 0; D.history = [];
    build();
    hud();
}

function slideOut(i, rem, speed) {
    const v = D.vehicles[i], e = els[i], b = boardEl.getBoundingClientRect(), cell = b.width / N, d = dirOf(D.exit);
    const start = rem !== null ? exitPos(v, D.exit) + rem / cell : pos(v);
    const sp = clamp(speed || 0, 8, 30);
    const target = v.h
        ? (d > 0 ? (innerWidth - b.left) / cell + 1 : -b.left / cell - v.len - 1)
        : (d > 0 ? (innerHeight - b.top) / cell + 1 : -b.top / cell - v.len - 1);
    const ms = Math.abs(target - start) / sp * 1000;
    e.style.transition = 'none';
    e.style.transform = '';
    put(i, start);
    void e.offsetWidth;
    e.style.transition = `${v.h ? 'left' : 'top'} ${ms}ms linear`;
    put(i, target);
    return ms;
}

function doMove(i, q, rem = null, speed = 0) {
    const v = D.vehicles[i], from = pos(v);
    if (mode !== 'play' || q === from) return;
    if (!slides(D.vehicles, i, D.exit).includes(q)) { shake(els[i]); put(i); return; }
    const out = i === 0 && q === exitPos(v, D.exit);
    D.history.push([i, from]);
    D.used++;
    const e = els[i];
    if (out) { e.classList.add('gone'); win(slideOut(i, rem, speed)); return; }
    if (rem !== null) { e.style.transition = 'none'; e.style.transform = `translate(${v.h ? rem : 0}px, ${v.h ? 0 : rem}px)`; }
    setPos(v, q); put(i);
    if (rem !== null) { void e.offsetWidth; e.style.transition = ''; e.style.transform = ''; }
    hud();
    persist();
    if (D.used >= D.limit) endRun();
}

let tjSessionWins = 0;
async function win(exitMs = 0) {
    mode = 'won';
    tjSessionWins++;
    import('../../../js/utils/dailyChallenge.js').then(m => m.checkDailyChallenge({ gameId: 'traffic-jam', wins: tjSessionWins })).catch(() => {});
    const gain = D.limit - D.used, lvl = D.level;
    D.score += gain; D.level++;
    D.vehicles = null; D.history = []; D.used = 0; D.limit = 0;
    persist(); hud();
    toast(`Niveau ${lvl} réussi ! +${gain}`);
    const id = ++run;
    try {
        const [g] = await Promise.all([generate(D.level), wait(Math.max(TOAST_MS, exitMs + 50))]);
        if (id !== run || mode !== 'won') return;
        setBoard(g);
        mode = 'play';
        last = performance.now();
        hud();
        persist();
    } catch { if (id === run) endRun(); }
}

// ─── Gestes ───
const cellOf = (e) => {
    const b = boardEl.getBoundingClientRect();
    return { r: clamp(Math.floor((e.clientY - b.top) / b.height * N), 0, N - 1), c: clamp(Math.floor((e.clientX - b.left) / b.width * N), 0, N - 1) };
};

boardEl.addEventListener('pointerdown', (e) => {
    if (mode !== 'play' || drag) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    commitKb();
    e.preventDefault();
    try { boardEl.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    if (e.target.closest('#exit')) { drag = { id: e.pointerId, i: -2 }; return; }
    const b = boardEl.getBoundingClientRect(), cell = b.width / N, p = cellOf(e);
    const i = occupy(D.vehicles)[p.r * N + p.c] - 1;
    drag = { id: e.pointerId, i, p, x0: e.clientX, y0: e.clientY, cell, moved: false, off: 0, lo: 0, hi: 0 };
    if (i >= 0) {
        select(i);
        const base = pos(D.vehicles[i]), o = slides(D.vehicles, i, D.exit).concat(base);
        drag.lo = Math.min(...o) - base;
        drag.hi = Math.max(...o) - base;
    }
});

boardEl.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id || drag.i < 0) return;
    e.preventDefault();
    const v = D.vehicles[drag.i], d = v.h ? e.clientX - drag.x0 : e.clientY - drag.y0;
    if (Math.abs(d) > 6) drag.moved = true;
    if (!drag.moved) return;
    const hs = drag.hist || (drag.hist = []);
    hs.push([e.timeStamp, d / drag.cell]);
    while (hs.length > 2 && e.timeStamp - hs[0][0] > 120) hs.shift();
    drag.off = clamp(d / drag.cell, drag.lo, drag.hi);
    const el = els[drag.i], px = drag.off * drag.cell;
    el.classList.add('drag');
    el.style.transform = `translate(${v.h ? px : 0}px, ${v.h ? 0 : px}px)`;
    if (drag.i === 0) {
        const t = exitPos(v, D.exit) - pos(v);
        if (Math.abs(drag.off - t) < 0.3 && canExit(D.vehicles, D.exit)) {
            const g = drag; drag = null;
            try { boardEl.releasePointerCapture(g.id); } catch { /* ignore */ }
            el.classList.remove('drag');
            doMove(0, exitPos(v, D.exit), (g.off - t) * g.cell, speedOf(g, e.timeStamp));
            return;
        }
    }
});

function speedOf(g, now) {
    const h = g.hist;
    if (!h || h.length < 2 || now - h[h.length - 1][0] > 100) return 0;
    const dt = h[h.length - 1][0] - h[0][0];
    return dt > 0 ? (h[h.length - 1][1] - h[0][1]) / dt * 1000 * dirOf(D.exit) : 0;
}

function abortDrag() {
    if (!drag) return;
    const g = drag; drag = null;
    try { boardEl.releasePointerCapture(g.id); } catch { /* ignore */ }
    if (g.i >= 0 && els[g.i]) { els[g.i].classList.remove('drag'); els[g.i].style.transform = ''; }
}

function endDrag(e, cancel) {
    if (!drag || e.pointerId !== drag.id) return;
    const g = drag; drag = null;
    try { boardEl.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
    if (g.i === -2) { if (!cancel) tryExit(); return; }
    if (g.i >= 0) {
        const el = els[g.i];
        el.classList.remove('drag');
        if (g.moved && !cancel && mode === 'play') {
            const n = Math.round(g.off), base = pos(D.vehicles[g.i]);
            if (n !== 0) { doMove(g.i, base + n, (g.off - n) * g.cell, g.i === 0 ? speedOf(g, e.timeStamp) : 0); return; }
        }
        el.style.transform = '';
        return;
    }
    if (!cancel) tapCell(g.p);
}
boardEl.addEventListener('pointerup', (e) => endDrag(e, false));
boardEl.addEventListener('pointercancel', (e) => endDrag(e, true));
boardEl.addEventListener('contextmenu', (e) => e.preventDefault());

function tapCell(p) {
    if (sel < 0) return;
    const v = D.vehicles[sel], base = pos(v), x = v.h ? p.c : p.r;
    if ((v.h ? p.r : p.c) !== (v.h ? v.r : v.c)) { select(-1); return; }
    if (x >= base && x < base + v.len) return;
    const q = x < base ? x : x - v.len + 1;
    if (slides(D.vehicles, sel, D.exit).includes(q)) doMove(sel, q); else shake(els[sel]);
}

function tryExit() {
    if (canExit(D.vehicles, D.exit)) { select(0); doMove(0, exitPos(D.vehicles[0], D.exit)); } else shake(exitEl);
}

// ─── Clavier ───
function cancelKb() {
    if (!kb) return;
    clearTimeout(kbTimer);
    put(kb.i);
    kb = null;
}
function commitKb() {
    if (!kb) return;
    clearTimeout(kbTimer);
    const { i, from, q } = kb;
    kb = null;
    if (q !== from) doMove(i, q); else put(i);
}
function keyStep(dl) {
    const v = D.vehicles[sel];
    if (!kb || kb.i !== sel) { commitKb(); kb = { i: sel, from: pos(v), q: pos(v), opts: slides(D.vehicles, sel, D.exit) }; }
    const nq = kb.q + dl;
    if (nq !== kb.from && !kb.opts.includes(nq)) { shake(els[sel]); return; }
    kb.q = nq;
    put(sel, nq);
    clearTimeout(kbTimer);
    kbTimer = setTimeout(commitKb, KEY_MS);
}

document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || (e.target.closest && e.target.closest('input'))) return;
    const k = e.key;
    if (k === 'Escape') {
        if (rulesOv.classList.contains('open')) closeRules();
        else if (recOv.classList.contains('open')) hide(recOv);
        else if (mode === 'play') pauseGame();
        else if (mode === 'pause') resumeGame();
        return;
    }
    if (k === 'Enter' && mode === 'start' && startOv.classList.contains('open') && !rulesOv.classList.contains('open')) { startRun(); return; }
    if (mode !== 'play') return;
    if ((k === 'Enter' || k === ' ') && e.target.dataset && e.target.dataset.i !== undefined) { e.preventDefault(); commitKb(); select(+e.target.dataset.i); return; }
    if (sel < 0 || !k.startsWith('Arrow')) return;
    const h = D.vehicles[sel].h;
    if (h ? k !== 'ArrowLeft' && k !== 'ArrowRight' : k !== 'ArrowUp' && k !== 'ArrowDown') return;
    e.preventDefault();
    keyStep(k === 'ArrowLeft' || k === 'ArrowUp' ? -1 : 1);
});

['touchmove', 'gesturestart'].forEach((ev) =>
    document.addEventListener(ev, (e) => { if (!e.target.closest('.modal')) e.preventDefault(); }, { passive: false }));

// ─── Chrono / pause ───
setInterval(() => {
    const n = performance.now();
    if (mode === 'play') { D.elapsed += Math.min(n - last, 500); renderTime(); }
    last = n;
}, 100);
setInterval(() => { if (mode === 'play') persist(); }, 5000);

function pauseGame(open = true) {
    if (mode !== 'play') return;
    commitKb();
    abortDrag();
    mode = 'pause';
    if (open) show(pauseOv);
    persist();
    hud();
}
function resumeGame() {
    if (mode !== 'pause') return;
    closeAll();
    mode = 'play';
    last = performance.now();
    hud();
}
function closeRules() { hide(rulesOv); resumeGame(); }

document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });
window.addEventListener('blur', () => pauseGame());
window.addEventListener('pagehide', () => { commitKb(); if (D.playing) persist(); });

// ─── Flux ───
async function startRun() {
    if (mode === 'gen') return;
    mode = 'gen';
    run++;
    closeAll();
    D.level = 1; D.score = 0; D.elapsed = 0;
    pending = null;
    const g = await generate(1);
    D.playing = true;
    setBoard(g);
    mode = 'play';
    last = performance.now();
    hud();
    persist();
}

function setWorldStatus(t) { $('goWorldStatus').textContent = t; }

async function endRun() {
    if (mode === 'end') return;
    mode = 'end';
    run++;
    commitKb();
    abortDrag();
    const reached = D.vehicles ? D.level : D.level - 1, sc = D.score, ms = Math.round(D.elapsed);
    const mine = { value: sc, time: ms };
    const isRecord = validScore(sc) && better(mine, D.best ? { value: D.best, time: D.bestTime || null } : null);
    if (isRecord) { D.best = sc; D.bestTime = ms; }
    D.playing = false; D.vehicles = null; D.history = []; D.used = 0; D.limit = 0;
    persist(); hud();
    $('goEmoji').textContent = isRecord ? '🏆' : '🚧';
    $('goTitle').textContent = isRecord ? 'Nouveau record !' : 'Plus de coups !';
    $('goScore').textContent = sc;
    $('goLevel').textContent = Math.max(1, reached);
    $('goDuration').textContent = fmtDur(ms);
    $('goBest').textContent = D.best ? `${D.best} · ${fmtDur(D.bestTime)}` : '—';
    setWorldStatus('');
    pending = null;
    if (validScore(sc) && hasFb() && await Promise.race([isOnline(), wait(2500, false)]) && mode === 'end') {
        const w = await Promise.race([fetchWorld(), wait(2500, null)]);
        if (w && w.ok) {
            D.world = w.value === null ? null : { value: w.value, time: w.time, message: w.message };
            persist(); renderWorld();
            if (w.value === null || better(mine, w)) { pending = mine; setWorldStatus('🌍 Record mondial battu !'); }
            else setWorldStatus(`Record mondial : ${fmtRec(w.value, w.time)}`);
        } else setWorldStatus('Record mondial indisponible.');
    } else if (validScore(sc)) setWorldStatus('Hors ligne : record mondial indisponible.');
    await wait(450);
    if (mode !== 'end') return;
    show(endOv);
    if (pending) {
        msgInput.value = ''; $('recordCharCounter').textContent = `0/${MSG_MAX}`;
        saveBtn.disabled = false; saveBtn.textContent = 'Sauvegarder';
        show(popOv);
    }
}

async function saveWorld() {
    if (!pending || saveBtn.disabled) return;
    const rec = pending;
    saveBtn.disabled = true; saveBtn.textContent = 'Enregistrement...';
    const r = await Promise.race([submitWorld(rec.value, rec.time, msgInput.value), wait(6000, null)]);
    pending = null;
    hide(popOv);
    if (r && r.written) {
        D.world = { value: r.value, time: r.time, message: r.message }; persist();
        setWorldStatus('🌍 Record mondial publié !');
    } else if (r && r.beaten) {
        D.world = { value: r.value, time: r.time, message: r.message }; persist();
        setWorldStatus('Un autre joueur a battu ce record entre-temps.');
    } else setWorldStatus('Record mondial non publié : connexion indisponible.');
    renderWorld();
}

// ─── Records ───
function renderRecords() {
    $('recPersonalScore').textContent = D.best || '—';
    $('recPersonalTime').textContent = D.best && D.bestTime ? fmtDur(D.bestTime) : '—';
    $('recGlobalScore').textContent = D.world ? D.world.value : '—';
    $('recGlobalTime').textContent = D.world && D.world.time ? fmtDur(D.world.time) : '—';
}

$('recordsBtn').addEventListener('click', async () => {
    if (mode === 'end' || mode === 'gen') return;
    pauseGame();
    show(recOv);
    renderRecords();
    $('recStatus').textContent = 'Synchronisation...';
    const card = $('recGlobalCard');
    const addMsg = (msg) => {
        card.querySelectorAll('.rc-message').forEach((m) => m.remove());
        if (!msg) return;
        const m = document.createElement('span'); m.className = 'rc-message'; m.textContent = `« ${msg} »`; card.appendChild(m);
    };
    addMsg(D.world && D.world.message);
    try {
        if (hasFb() && await isOnline()) {
            const w = await fetchWorld();
            if (w.ok) {
                D.world = w.value === null ? null : { value: w.value, time: w.time, message: w.message };
                persist(); renderWorld(); renderRecords(); addMsg(w.message);
                $('recStatus').textContent = 'À jour (Cloud)';
            } else $('recStatus').textContent = 'Erreur de connexion';
        } else $('recStatus').textContent = 'Hors ligne (Records locaux)';
    } catch { $('recStatus').textContent = 'Erreur de connexion'; }
});
$('recordsClose').addEventListener('click', () => hide(recOv));
recOv.addEventListener('click', (e) => { if (e.target === recOv) hide(recOv); });

// ─── Boutons ───
$('playBtn').addEventListener('click', startRun);
$('startRulesBtn').addEventListener('click', () => show(rulesOv));
$('rulesBtn').addEventListener('click', () => { pauseGame(false); show(rulesOv); });
$('rulesClose').addEventListener('click', closeRules);
rulesOv.addEventListener('click', (e) => { if (e.target === rulesOv) closeRules(); });
$('pauseBtn').addEventListener('click', () => pauseGame());
$('resumeBtn').addEventListener('click', resumeGame);
$('restartPauseBtn').addEventListener('click', startRun);
$('menuPauseBtn').addEventListener('click', () => { persist(); window.location.href = MENU; });
$('goRestartBtn').addEventListener('click', startRun);
$('goMenuBtn').addEventListener('click', () => { window.location.href = MENU; });
saveBtn.addEventListener('click', saveWorld);
msgInput.addEventListener('input', () => { $('recordCharCounter').textContent = `${msgInput.value.length}/${MSG_MAX}`; });
msgInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') saveWorld(); });

// ─── Init ───
const onlineReady = initOnline().then(async () => {
    if (!hasFb() || !(await isOnline())) return;
    const w = await fetchWorld();
    if (w.ok) { D.world = w.value === null ? null : { value: w.value, time: w.time, message: w.message }; persist(); renderWorld(); }
});

(async function init() {
    hud();
    if (!D.playing) return;
    closeAll();
    if (!D.vehicles) {
        mode = 'gen';
        try { const g = await generate(D.level); setBoard(g); } catch { endRun(); return; }
    } else build();
    mode = 'pause';
    hud();
    show(pauseOv);
})();
void onlineReady;
