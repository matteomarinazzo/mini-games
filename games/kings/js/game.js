const MIN_SIZE = 5;
const MAX_SIZE = 8;

const SLUG = 'kings';
const ABANDON_CONFIRM_MS = 3000, MESSAGE_MAX = 50, WIN_DELAY = 500, MAX_TENTHS = 24 * 3600 * 10;
const PALETTE = ['#f2a7b3', '#a9d89a', '#9fe0e8', '#f7d59c', '#c8b0ee', '#f3e58f', '#e8b4e2', '#c2a58b'];
const ZONE_CAP_MAX = 3, GEN_SLICE_MS = 25, MODALS = ['rules', 'records'];
const SIZES = Array.from({ length: MAX_SIZE - MIN_SIZE + 1 }, (_, i) => MIN_SIZE + i);

const KING = '<svg viewBox="0 0 24 24"><path class="k" d="M3.5 19 2.8 8.6l5 4L12 5l4.2 7.6 5-4L20.5 19z"/><circle class="k" cx="2.8" cy="7.4" r="1.7"/><circle class="k" cx="12" cy="3.9" r="1.7"/><circle class="k" cx="21.2" cy="7.4" r="1.7"/><rect class="k" x="3.5" y="20" width="17" height="2.4" rx="1.2"/></svg>';
const dot = (c) => `<svg viewBox="0 0 24 24"><circle class="${c}" cx="12" cy="12" r="3.2"/></svg>`;

const $ = (id) => document.getElementById(id);
const rnd = (n) => Math.floor(Math.random() * n);
const wait = (ms, v) => new Promise((r) => setTimeout(() => r(v), ms));
const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
const validTime = (t) => int(t, 1, MAX_TENTHS);
const fmt = (t) => `${Math.floor(t / 600)}:${String(Math.floor(t / 10) % 60).padStart(2, '0')}.${t % 10}`;
const worldKey = (n) => `time_${n}`;

let store = null;
try { store = window.localStorage; } catch { store = null; }

function parseGame(s) {
    if (!s || typeof s !== 'object' || s.status !== 'play' || !int(s.n, MIN_SIZE, MAX_SIZE)) return null;
    const n = s.n, N = n * n;
    if (!Array.isArray(s.zone) || s.zone.length !== N || !s.zone.every((z) => int(z, 0, n - 1))) return null;
    if (!Array.isArray(s.sol) || s.sol.length !== n || !s.sol.every((c) => int(c, 0, n - 1)) || new Set(s.sol).size !== n) return null;
    if (!Array.isArray(s.cells) || s.cells.length !== N || !s.cells.every((v) => int(v, 0, 2)) || !int(s.ms, 0, 1e10)) return null;
    if (new Set(s.sol.map((c, r) => s.zone[r * n + c])).size !== n) return null;
    return { n, zone: s.zone, sol: s.sol, cells: s.cells, ms: s.ms, started: !!s.started, status: 'play', sent: false, modal: MODALS.includes(s.modal) ? s.modal : '' };
}
function load() {
    const d = { best: {}, world: {}, game: null };
    try {
        const raw = JSON.parse(store.getItem(SLUG));
        if (raw && typeof raw === 'object') {
            for (const n of SIZES) {
                if (raw.best && validTime(raw.best[n])) d.best[n] = raw.best[n];
                const w = raw.world && raw.world[n];
                if (w && typeof w === 'object' && validTime(w.value)) d.world[n] = { value: w.value, message: typeof w.message === 'string' ? w.message.slice(0, MESSAGE_MAX) : '' };
            }
            d.game = parseGame(raw.game);
        }
    } catch {}
    return d;
}

let state = 'menu';
let g = null, recTab = MIN_SIZE;
let abandonTimer = 0, resumeAfterInfo = false, pendingWorld = null, fb = null, net = null, shownTime = '', genToken = 0, navigating = false;
const data = load();

const startOverlay = $('startOverlay'), pauseOverlay = $('pauseOverlay'), winOverlay = $('winOverlay'), genOverlay = $('genOverlay');
const rulesOverlay = $('rulesOverlay'), recordsOverlay = $('recordsOverlay'), recordPopup = $('recordMessagePopup');
const abandonBtn = $('abandonBtn'), recordMsgInput = $('recordMsgInput'), saveRecordBtn = $('saveRecordMsgBtn'), boardEl = $('board'), playEl = $('play');

function currentModal() {
    return rulesOverlay.classList.contains('open') ? 'rules' : recordsOverlay.classList.contains('open') ? 'records' : '';
}
function save() {
    if (!store) return;
    try {
        const game = g && g.status === 'play'
            ? { n: g.n, zone: g.zone, sol: g.sol, cells: g.cells, ms: Math.floor(g.ms), started: g.started, status: 'play', modal: currentModal() }
            : null;
        store.setItem(SLUG, JSON.stringify({ v: 1, best: data.best, world: data.world, game }));
    } catch {}
}

function conflicts(n, zone, cells) {
    const k = [];
    cells.forEach((v, i) => { if (v === 2) k.push(i); });
    const bad = new Set(), rows = new Set(), cols = new Set();
    for (let a = 0; a < k.length; a++) for (let b = a + 1; b < k.length; b++) {
        const ra = Math.floor(k[a] / n), ca = k[a] % n, rb = Math.floor(k[b] / n), cb = k[b] % n;
        const sr = ra === rb, sc = ca === cb;
        if (sr || sc || zone[k[a]] === zone[k[b]] || (Math.abs(ra - rb) < 2 && Math.abs(ca - cb) < 2)) {
            bad.add(k[a]); bad.add(k[b]);
            if (sr) rows.add(ra);
            if (sc) cols.add(ca);
        }
    }
    return { bad, rows, cols, kings: k.length };
}
const isWon = (x) => !!x && conflicts(x.n, x.zone, x.cells).kings === x.n && conflicts(x.n, x.zone, x.cells).bad.size === 0;
const solCells = (x) => { const c = new Array(x.n * x.n).fill(0); x.sol.forEach((col, r) => { c[r * x.n + col] = 2; }); return c; };

const LINE = ['rgba(27, 42, 68, .2)', '#1b2a44'];

function blocked(n, zone, cells) {
    const a = new Set();
    cells.forEach((v, i) => {
        if (v !== 2) return;
        const r = Math.floor(i / n), c = i % n;
        for (let j = 0; j < n * n; j++) {
            const rj = Math.floor(j / n), cj = j % n;
            if (j !== i && (rj === r || cj === c || zone[j] === zone[i] || (Math.abs(rj - r) < 2 && Math.abs(cj - c) < 2))) a.add(j);
        }
    });
    return a;
}

function draw(el, n, zone, cells, auto) {
    const { bad, rows, cols } = conflicts(n, zone, cells);
    const aut = auto ? blocked(n, zone, cells) : new Set();
    let h = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
        const i = r * n + c, z = zone[i], s = cells[i];
        const e = (y, x) => +(y < 0 || x < 0 || y >= n || x >= n || zone[y * n + x] !== z);
        const t = e(r - 1, c), rt = e(r, c + 1), b = e(r + 1, c), l = e(r, c - 1);
        const cls = (bad.has(i) ? ' bad' : '') + (rows.has(r) || cols.has(c) ? ' rc' : '');
        const inner = s === 2 ? KING : s === 1 ? dot('d') : aut.has(i) ? dot('a') : '';
        h += `<div class="cell${cls}" data-i="${i}" style="background:${PALETTE[z]};border-width:${1 + t}px ${1 + rt}px ${1 + b}px ${1 + l}px;border-color:${LINE[t]} ${LINE[rt]} ${LINE[b]} ${LINE[l]}">${inner}</div>`;
    }
    el.style.setProperty('--n', n);
    el.innerHTML = h;
}
const redraw = () => { if (g) draw(boardEl, g.n, g.zone, g.cells, true); };

function updateTime(force) {
    const s = fmt(g ? Math.floor(g.ms / 100) : 0);
    if (force || s !== shownTime) { shownTime = s; $('timeValue').textContent = s; }
}
function refreshBest() {
    $('modeLine').textContent = g ? `${g.n}×${g.n} · Record ${data.best[g.n] ? fmt(data.best[g.n]) : '–'}` : 'Rois';
}

function randomPerm(n) {
    const p = [], used = new Array(n).fill(false);
    (function rec(r) {
        if (r === n) return true;
        const cols = [...Array(n).keys()].sort(() => Math.random() - .5);
        for (const c of cols) {
            if (used[c] || (r && Math.abs(c - p[r - 1]) < 2)) continue;
            used[c] = true; p[r] = c;
            if (rec(r + 1)) return true;
            used[c] = false;
        }
        return false;
    })(0);
    return p;
}
function paint(n, perm) {
    const N = n * n, zone = new Int8Array(N).fill(-1), size = new Array(n).fill(1), cap = new Array(n).fill(Infinity);
    const ids = [...Array(n).keys()].sort(() => Math.random() - .5);
    perm.forEach((c, r) => { zone[r * n + c] = ids[r]; });
    cap[rnd(n)] = 1 + rnd(ZONE_CAP_MAX);
    for (let left = N - n; left > 0; left--) {
        const opts = [];
        for (let i = 0; i < N; i++) {
            if (zone[i] >= 0) continue;
            const r = Math.floor(i / n), c = i % n;
            for (const [y, x] of [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]) {
                if (y < 0 || x < 0 || y >= n || x >= n) continue;
                const z = zone[y * n + x];
                if (z >= 0 && size[z] < cap[z]) opts.push([i, z]);
            }
        }
        if (!opts.length) return null;
        const [i, z] = opts[rnd(opts.length)];
        zone[i] = z; size[z]++;
    }
    return Array.from(zone);
}
function countSolutions(n, zone, limit) {
    let cnt = 0;
    (function rec(r, cm, zm, pc) {
        if (r === n) { cnt++; return cnt >= limit; }
        for (let c = 0; c < n; c++) {
            if ((cm >> c) & 1 || Math.abs(c - pc) < 2) continue;
            const z = zone[r * n + c];
            if ((zm >> z) & 1) continue;
            if (rec(r + 1, cm | (1 << c), zm | (1 << z), c)) return true;
        }
        return false;
    })(0, 0, 0, -9);
    return cnt;
}
async function generate(n, token) {
    for (;;) {
        const t = performance.now();
        while (performance.now() - t < GEN_SLICE_MS) {
            const sol = randomPerm(n), zone = paint(n, sol);
            if (zone && countSolutions(n, zone, 2) === 1) return { zone, sol };
        }
        await wait(0);
        if (token !== genToken) return null;
    }
}

const DOUBLE_CLICK_MS = 500;
let lastClickTime = 0, lastClickIndex = -1;

boardEl.addEventListener('click', (e) => {
    const el = e.target.closest('.cell');
    if (state !== 'play' || !el) return;
    const i = Number(el.dataset.i);
    g.started = true;
    const now = performance.now();
    const isDoubleClick = (lastClickIndex === i && (now - lastClickTime) < DOUBLE_CLICK_MS);

    if (isDoubleClick) {
        g.cells[i] = 2;
        lastClickIndex = -1;
        lastClickTime = 0;
    } else {
        if (g.cells[i] === 2) {
            g.cells[i] = 0;
            lastClickIndex = -1;
            lastClickTime = 0;
        } else if (g.cells[i] === 1) {
            g.cells[i] = 0;
            lastClickIndex = i;
            lastClickTime = now;
        } else {
            g.cells[i] = 1;
            lastClickIndex = i;
            lastClickTime = now;
        }
    }
    redraw(); save();
    if (isWon(g)) win();
});
boardEl.addEventListener('contextmenu', (e) => e.preventDefault());

const infoOpen = () => rulesOverlay.classList.contains('open') || recordsOverlay.classList.contains('open');
function closeOverlays() {
    [startOverlay, pauseOverlay, winOverlay, genOverlay, rulesOverlay, recordsOverlay, recordPopup].forEach((o) => o.classList.remove('open'));
    resetAbandon();
}
function resetAbandon() {
    clearTimeout(abandonTimer);
    abandonBtn.classList.remove('confirm');
    abandonBtn.textContent = 'Abandonner';
}
function showBoard() {
    playEl.classList.remove('hidden');
    redraw(); updateTime(true); refreshBest();
}

async function startGame() {
    closeOverlays();
    lastClickIndex = -1; lastClickTime = 0;
    resumeAfterInfo = false; pendingWorld = null;
    state = 'gen';
    const token = ++genToken;
    playEl.classList.add('hidden');
    genOverlay.classList.add('open');
    const n = MIN_SIZE + rnd(MAX_SIZE - MIN_SIZE + 1);
    const r = await generate(n, token);
    if (!r || token !== genToken || state !== 'gen') return;
    g = { n, zone: r.zone, sol: r.sol, cells: new Array(n * n).fill(0), ms: 0, started: false, status: 'play', sent: false, modal: '' };
    genOverlay.classList.remove('open');
    state = 'play';
    showBoard(); save();
}

function pauseGame(openModal = true) {
    if (navigating || state !== 'play') return;
    state = 'paused';
    if (openModal) { resetAbandon(); pauseOverlay.classList.add('open'); }
    save();
}
function resumeGame() {
    if (state !== 'paused') return;
    closeOverlays();
    resumeAfterInfo = false;
    state = 'play';
    save();
}

function fillEnd(n, tenths, won) {
    $('rowTime').hidden = !won;
    if (won) $('winTime').textContent = fmt(tenths);
    $('winRecTime').textContent = data.best[n] ? fmt(data.best[n]) : '–';
    $('winMode').textContent = `${n}×${n}`;
    $('winRecord').hidden = true; $('winNote').hidden = true;
    showWorldStat(n);
    draw($('endBoard'), n, g.zone, solCells(g), false);
}
function showEndNote(t) { $('winNote').textContent = t; $('winNote').hidden = false; }

async function win() {
    state = 'won';
    g.status = 'won';
    import('../../../js/utils/dailyChallenge.js').then(m => m.checkDailyChallenge({ gameId: 'kings', wins: 1 })).catch(() => {});
    const n = g.n, tenths = Math.max(1, Math.floor(g.ms / 100));
    const isRecord = !data.best[n] || tenths < data.best[n];
    if (isRecord) data.best[n] = tenths;
    save(); refreshBest();
    $('winTitle').textContent = '👑 Grille résolue !';
    fillEnd(n, tenths, true);
    $('winRecord').textContent = '🏆 Nouveau record !';
    $('winRecord').hidden = !isRecord;

    pendingWorld = null;
    if (fb && await Promise.race([isOnline(), wait(2500, false)]) && state === 'won') {
        const w = await Promise.race([fetchWorld(fb, n), wait(2500, null)]);
        if (w && w.ok) {
            setWorldCache(n, w.value === null ? null : { value: w.value, message: w.message });
            showWorldStat(n);
            if (w.value === null || tenths < w.value) pendingWorld = { size: n, tenths };
        }
    }
    await wait(WIN_DELAY);
    if (state !== 'won') return;
    if (pendingWorld) openWorldPopup(); else winOverlay.classList.add('open');
}

function giveUp() {
    if (state !== 'paused') return;
    state = 'over'; resumeAfterInfo = false; pendingWorld = null;
    g.status = 'over'; save();
    closeOverlays();
    $('winTitle').textContent = '🏳️ Partie abandonnée';
    fillEnd(g.n, 0, false);
    showEndNote('Partie abandonnée : aucun temps enregistré.');
    winOverlay.classList.add('open');
}

const toMenu = () => { navigating = true; save(); window.location.href = '../../index.html'; };

document.addEventListener('keydown', (e) => {
    if (e.target.closest && e.target.closest('input, textarea')) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === 'escape') {
        if (infoOpen()) closeInfo();
        else if (state === 'play') pauseGame();
        else if (state === 'paused') resumeGame();
    } else if (k === 'enter' && state === 'menu' && startOverlay.classList.contains('open') && !infoOpen()) startGame();
});
['touchmove', 'gesturestart'].forEach((ev) =>
    document.addEventListener(ev, (e) => { if (!e.target.closest('.modal')) e.preventDefault(); }, { passive: false }));

document.addEventListener('visibilitychange', () => { if (document.hidden) { pauseGame(); save(); } });
let blurReady = false;
window.addEventListener('load', () => { setTimeout(() => { blurReady = true; }, 500); });
window.addEventListener('blur', () => { if (blurReady) pauseGame(); });
window.addEventListener('pagehide', save);

$('playBtn').addEventListener('click', startGame);
$('pauseBtn').addEventListener('click', () => pauseGame());
$('resumeBtn').addEventListener('click', resumeGame);
$('restartBtn').addEventListener('click', startGame);
abandonBtn.addEventListener('click', () => {
    if (abandonBtn.classList.contains('confirm')) { giveUp(); return; }
    abandonBtn.classList.add('confirm');
    abandonBtn.textContent = 'Confirmer l\'abandon ?';
    abandonTimer = setTimeout(resetAbandon, ABANDON_CONFIRM_MS);
});
$('menuPauseBtn').addEventListener('click', toMenu);
$('winAgainBtn').addEventListener('click', startGame);
$('winMenuBtn').addEventListener('click', toMenu);

function openInfo(el) {
    if (state === 'play') { pauseGame(false); resumeAfterInfo = true; }
    el.classList.add('open');
    save();
}
function closeInfo() {
    rulesOverlay.classList.remove('open'); recordsOverlay.classList.remove('open');
    if (resumeAfterInfo) { resumeAfterInfo = false; resumeGame(); } else save();
}
function fillRecords() {
    document.querySelectorAll('#recTabs .diff-btn').forEach((o) => {
        const s = Number(o.dataset.size) === recTab;
        o.classList.toggle('selected', s); o.setAttribute('aria-pressed', s);
    });
    $('recBest').textContent = data.best[recTab] ? fmt(data.best[recTab]) : '–';
    renderWorldCard($('recWorld'), data.world[recTab]);
}
SIZES.forEach((s) => {
    const b = document.createElement('button');
    b.className = 'diff-btn'; b.dataset.size = s; b.textContent = `${s}×${s}`; b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => { recTab = s; fillRecords(); fillWorldRecord(); });
    $('recTabs').appendChild(b);
});
$('rulesBtn').addEventListener('click', () => openInfo(rulesOverlay));
$('rulesClose').addEventListener('click', closeInfo);
$('recordsBtn').addEventListener('click', () => { recTab = g ? g.n : MIN_SIZE; fillRecords(); openInfo(recordsOverlay); fillWorldRecord(); });
$('recordsClose').addEventListener('click', closeInfo);
[rulesOverlay, recordsOverlay].forEach((o) => o.addEventListener('click', (e) => { if (e.target === o) closeInfo(); }));

async function isOnline() {
    try { return net ? !!(await Promise.resolve(net.checkRealConnection())) : false; } catch { return false; }
}
async function initOnline() {
    try {
        [fb, net] = await Promise.all([import('../../../js/firebaseWrk.js'), import('../../../js/network.js')]);
    } catch { fb = net = null; }
}
function parseWorld(raw) {
    let value = raw, message = '';
    if (raw && typeof raw === 'object') { value = raw.value; if (typeof raw.message === 'string') message = raw.message.slice(0, MESSAGE_MAX); }
    return { value: validTime(value) ? value : null, message };
}
async function fetchWorld(f, n) {
    if (!f || !SIZES.includes(n)) return { ok: false, value: null, message: '' };
    try { return { ok: true, ...parseWorld(await f.getFirebaseRecordData(SLUG, worldKey(n))) }; } catch { return { ok: false, value: null, message: '' }; }
}
async function submitWorld(f, n, tenths, message = '') {
    const fail = { written: false, beaten: false, value: null, message: '' };
    if (!f || !SIZES.includes(n) || !validTime(tenths)) return fail;
    const cur = await fetchWorld(f, n);
    if (!cur.ok) return fail;
    if (cur.value !== null && tenths >= cur.value) return { written: false, beaten: true, value: cur.value, message: cur.message };
    const msg = String(message || '').trim().slice(0, MESSAGE_MAX);
    try {
        const ok = (await f.setFirebaseLeaderboard(SLUG, worldKey(n), { value: tenths, message: msg, timestamp: Date.now() })) === true;
        return ok ? { written: true, beaten: false, value: tenths, message: msg } : { ...fail, value: cur.value, message: cur.message };
    } catch { return { ...fail, value: cur.value, message: cur.message }; }
}
function setWorldCache(n, rec) {
    if (rec) data.world[n] = rec; else delete data.world[n];
    save();
}
function renderWorldCard(valueEl, rec) {
    valueEl.textContent = rec ? fmt(rec.value) : '–';
    const card = valueEl.closest('.record-card');
    card.querySelectorAll('.rc-message').forEach((m) => m.remove());
    if (rec && rec.message) { const m = document.createElement('span'); m.className = 'rc-message'; m.textContent = `« ${rec.message} »`; card.appendChild(m); }
}
function showWorldStat(n) { const w = data.world[n]; $('winWorld').textContent = w ? fmt(w.value) : '–'; }

async function fillWorldRecord() {
    const tab = recTab, status = $('recStatus');
    status.textContent = 'Synchronisation...';
    if (!fb || !(await isOnline())) { if (tab === recTab) status.textContent = 'Hors ligne (dernier record connu)'; return; }
    const r = await Promise.race([fetchWorld(fb, tab), wait(4000, null)]);
    if (tab !== recTab) return;
    if (!r || !r.ok) { status.textContent = 'Erreur de connexion'; return; }
    setWorldCache(tab, r.value === null ? null : { value: r.value, message: r.message });
    renderWorldCard($('recWorld'), data.world[tab]);
    status.textContent = 'À jour (Cloud)';
}

function openWorldPopup() {
    recordMsgInput.value = ''; $('recordCharCounter').textContent = `0/${MESSAGE_MAX}`;
    saveRecordBtn.disabled = false; saveRecordBtn.textContent = 'Sauvegarder';
    recordPopup.classList.add('open');
    setTimeout(() => recordMsgInput.focus(), 100);
}
async function saveWorldRecord() {
    if (!pendingWorld || saveRecordBtn.disabled) return;
    const p = pendingWorld;
    if (!g || g.sent || g.status !== 'won' || !isWon(g)) { pendingWorld = null; recordPopup.classList.remove('open'); winOverlay.classList.add('open'); return; }
    g.sent = true;
    saveRecordBtn.disabled = true; saveRecordBtn.textContent = 'Enregistrement...';
    const r = await Promise.race([submitWorld(fb, p.size, p.tenths, recordMsgInput.value), wait(6000, null)]);
    pendingWorld = null;
    recordPopup.classList.remove('open');
    if (r && r.written) {
        setWorldCache(p.size, { value: r.value, message: r.message });
        $('winRecord').textContent = '🌍 Record mondial !'; $('winRecord').hidden = false;
    } else if (r && r.beaten) {
        setWorldCache(p.size, { value: r.value, message: r.message });
        showEndNote('Un meilleur record mondial vient d\'être enregistré.');
    } else showEndNote('Record mondial non enregistré (connexion ?).');
    showWorldStat(p.size);
    if (state === 'won') winOverlay.classList.add('open');
}
saveRecordBtn.addEventListener('click', saveWorldRecord);
recordMsgInput.addEventListener('input', () => { $('recordCharCounter').textContent = `${recordMsgInput.value.length}/${MESSAGE_MAX}`; });
recordMsgInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') saveWorldRecord(); });

let lastT = performance.now(), lastSec = -1;
function loop(now) {
    const dt = Math.min(now - lastT, 250);
    lastT = now;
    if (state === 'play' && g.started) {
        g.ms += dt; updateTime(false);
        const sec = Math.floor(g.ms / 1000);
        if (sec !== lastSec) { lastSec = sec; save(); }
    }
    requestAnimationFrame(loop);
}

initOnline();
if (data.game) {
    g = data.game;
    state = 'paused';
    startOverlay.classList.remove('open');
    pauseOverlay.classList.add('open');
    if (g.modal === 'rules') rulesOverlay.classList.add('open');
    if (g.modal === 'records') { recTab = g.n; fillRecords(); recordsOverlay.classList.add('open'); fillWorldRecord(); }
    showBoard();
} else refreshBest();
requestAnimationFrame(loop);
