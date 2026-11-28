const SIZES = [5, 6, 7, 8];
const DEFAULT_SIZE = 6;
const PAL = ['#f2a7b3', '#a9d89a', '#9fe0e8', '#f7d59c', '#c8b0ee', '#f3e58f', '#e8b4e2', '#c2a58b'];
const SLUG = 'galaxies';
const MODALS = ['rules', 'records'];
const MAX_GEN_TRIES = 40, UNIQ_NODES = 2000, GROW_MAX = 5, STAR_CAP = .4, HIT_R = .34, SPIKE = .36, CORE = .075;
const DRAG_PX = 8, ABANDON_CONFIRM_MS = 3000, WIN_DELAY = 500, MAX_MS = 24 * 3600 * 1000;
const MESSAGE_MAX = 50, MAX_TENTHS = 24 * 3600 * 10;

const $ = (id) => document.getElementById(id);
const rnd = (n) => Math.floor(Math.random() * n);
const wait = (ms, v) => new Promise((r) => setTimeout(() => r(v), ms));
const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
const validTime = (t) => int(t, 1, MAX_TENTHS);
const fmt = (t) => `${Math.floor(t / 600)}:${String(Math.floor(t / 10) % 60).padStart(2, '0')}.${t % 10}`;
const worldKey = (n) => `time_${n}`;
const pick = (l) => l[rnd(l.length)];

let store = null;
try { store = window.localStorage; } catch { store = null; }

const cellsOf = (n, x, y) => {
    const cs = x % 2 ? [(x - 1) / 2] : [x / 2 - 1, x / 2], rs = y % 2 ? [(y - 1) / 2] : [y / 2 - 1, y / 2], o = [];
    rs.forEach((r) => cs.forEach((c) => o.push(r * n + c)));
    return o;
};
function mirror(n, i, s) {
    const x = 2 * s[0] - (2 * (i % n) + 1), y = 2 * s[1] - (2 * Math.floor(i / n) + 1);
    const c = (x - 1) / 2, r = (y - 1) / 2;
    return c >= 0 && r >= 0 && c < n && r < n ? r * n + c : -1;
}
const around = (n, u) => {
    const r = Math.floor(u / n), c = u % n;
    return [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].filter(([y, x]) => y >= 0 && x >= 0 && y < n && x < n).map(([y, x]) => y * n + x);
};

function check(n, st, a) {
    const k = st.length, cnt = new Array(k).fill(0), bad = new Array(k).fill(false), miss = st.map(() => []);
    const own = st.map((s) => cellsOf(n, s[0], s[1]));
    a.forEach((v) => { if (v >= 0) cnt[v]++; });
    const has = (i, j) => own[j].every((x) => a[x] === i);
    for (let i = 0; i < k; i++) {
        if (cnt[i] && !has(i, i)) bad[i] = true;
        for (let j = 0; j < k; j++) if (i !== j && has(i, j)) { bad[i] = true; bad[j] = true; }
    }
    a.forEach((v, i) => {
        if (v < 0) return;
        const q = mirror(n, i, st[v]);
        if (q < 0) miss[v].push(i); else if (a[q] !== v) miss[v].push(q);
    });
    let linked = true;
    for (let i = 0; i < k; i++) {
        if (!cnt[i]) continue;
        const s = a.indexOf(i), seen = new Set([s]), stack = [s];
        while (stack.length) around(n, stack.pop()).forEach((w) => { if (a[w] === i && !seen.has(w)) { seen.add(w); stack.push(w); } });
        if (seen.size !== cnt[i]) linked = false;
    }
    const won = linked && a.every((v) => v >= 0) && cnt.every((c) => c > 0) && !bad.some(Boolean) && miss.every((m) => !m.length);
    return { bad, miss, won };
}

function candidate(n) {
    const N = n * n, a = new Array(N).fill(-1), stars = [], cap = Math.ceil(N * STAR_CAP);
    let free = N;
    while (free) {
        const p = pick(a.map((v, i) => (v < 0 ? i : -1)).filter((i) => i >= 0)), r = Math.floor(p / n), c = p % n;
        const isFree = (y, x) => y >= 0 && x >= 0 && y < n && x < n && a[y * n + x] < 0;
        const kinds = [[[2 * c + 1, 2 * r + 1]], [], []];
        around(n, p).forEach((q) => { if (a[q] < 0) kinds[1].push([c + (q % n) + 1, r + Math.floor(q / n) + 1]); });
        for (let y = r - 1; y <= r; y++) for (let x = c - 1; x <= c; x++) {
            if (isFree(y, x) && isFree(y, x + 1) && isFree(y + 1, x) && isFree(y + 1, x + 1)) kinds[2].push([2 * x + 2, 2 * y + 2]);
        }
        const s = pick(pick(kinds.filter((l) => l.length)));
        const zone = cellsOf(n, s[0], s[1]), id = stars.length;
        stars.push(s);
        zone.forEach((i) => { a[i] = id; });
        free -= zone.length;
        for (let want = zone.length + rnd(GROW_MAX + 1); zone.length < want;) {
            const opts = [];
            zone.forEach((u) => around(n, u).forEach((w) => {
                const q = a[w] < 0 ? mirror(n, w, s) : -1;
                if (q >= 0 && q !== w && a[q] < 0) opts.push([w, q]);
            }));
            if (!opts.length) break;
            const [w, q] = pick(opts);
            a[w] = id; a[q] = id; zone.push(w, q); free -= 2;
        }
        if (stars.length > cap) return null;
    }
    return { stars, a };
}
function tiling(n) {
    const N = n * n, a = new Array(N).fill(-1), stars = [];
    const put = (cells, s) => { cells.forEach((i) => { a[i] = stars.length; }); stars.push(s); };
    for (let i = 0; i < N; i++) {
        if (a[i] >= 0) continue;
        const r = Math.floor(i / n), c = i % n, right = c + 1 < n && a[i + 1] < 0, down = r + 1 < n && a[i + n] < 0;
        if (right && down && a[i + n + 1] < 0 && rnd(3) === 0) put([i, i + 1, i + n, i + n + 1], [2 * c + 2, 2 * r + 2]);
        else if (right && rnd(2)) put([i, i + 1], [2 * c + 2, 2 * r + 1]);
        else if (down && rnd(2)) put([i, i + n], [2 * c + 1, 2 * r + 2]);
        else put([i], [2 * c + 1, 2 * r + 1]);
    }
    return { stars, a };
}
function countSolutions(n, st, ctx) {
    const N = n * n, a = new Array(N).fill(-1), own = new Array(N).fill(-1);
    let found = 0;
    st.forEach((s, i) => cellsOf(n, s[0], s[1]).forEach((k) => { own[k] = i; }));
    (function rec(i) {
        if (found > 1 || ctx.nodes > UNIQ_NODES) return;
        ctx.nodes++;
        while (i < N && a[i] >= 0) i++;
        if (i === N) { if (check(n, st, a).won) found++; return; }
        for (let s = 0; s < st.length; s++) {
            if (own[i] >= 0 && own[i] !== s) continue;
            const q = mirror(n, i, st[s]);
            if (q < 0 || (q !== i && a[q] >= 0)) continue;
            a[i] = s; a[q] = s;
            rec(i + 1);
            a[i] = -1; a[q] = -1;
        }
    })(0);
    return found;
}
function generate(n) {
    const ctx = { nodes: 0 };
    for (let t = 0; t < MAX_GEN_TRIES; t++) {
        const c = candidate(n);
        if (c && (countSolutions(n, c.stars, ctx) < 2 || ctx.nodes > UNIQ_NODES)) return c;
    }
    return tiling(n);
}

function parseGame(s) {
    if (!s || typeof s !== 'object' || s.status !== 'play' || !SIZES.includes(s.n) || !Array.isArray(s.stars) || !Array.isArray(s.a) || !Array.isArray(s.sol) || !int(s.ms, 0, MAX_MS)) return null;
    const n = s.n, N = n * n, k = s.stars.length;
    if (!int(k, 1, N)) return null;
    for (const t of s.stars) if (!Array.isArray(t) || t.length !== 2 || !int(t[0], 1, 2 * n - 1) || !int(t[1], 1, 2 * n - 1)) return null;
    const ids = (l, lo) => l.length === N && l.every((v) => int(v, lo, k - 1));
    if (!ids(s.a, -1) || !ids(s.sol, 0) || !check(n, s.stars, s.sol).won) return null;
    return { n, stars: s.stars.map((t) => [t[0], t[1]]), a: s.a.slice(), sol: s.sol.slice(), sel: int(s.sel, 0, k - 1) ? s.sel : -1, ms: s.ms, started: !!s.started, status: 'play', sent: false, modal: MODALS.includes(s.modal) ? s.modal : '' };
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
let g = null, drag = null, recTab = DEFAULT_SIZE;
let abandonTimer = 0, resumeAfterInfo = false, pendingWorld = null, fb = null, net = null, shownTime = '', navigating = false;
const data = load();

const startOverlay = $('startOverlay'), pauseOverlay = $('pauseOverlay'), winOverlay = $('winOverlay');
const rulesOverlay = $('rulesOverlay'), recordsOverlay = $('recordsOverlay'), recordPopup = $('recordMessagePopup');
const abandonBtn = $('abandonBtn'), recordMsgInput = $('recordMsgInput'), saveRecordBtn = $('saveRecordMsgBtn'), boardEl = $('board'), playEl = $('play');

function currentModal() {
    return rulesOverlay.classList.contains('open') ? 'rules' : recordsOverlay.classList.contains('open') ? 'records' : '';
}
function save() {
    if (!store) return;
    try {
        const game = g && g.status === 'play'
            ? { n: g.n, stars: g.stars, a: g.a, sol: g.sol, sel: g.sel, ms: Math.floor(g.ms), started: g.started, status: 'play', modal: currentModal() }
            : null;
        store.setItem(SLUG, JSON.stringify({ v: 1, best: data.best, world: data.world, game }));
    } catch {}
}

function starPath(x, y) {
    const R = SPIKE, f = (p, q) => `Q${x} ${y} ${p} ${q}`;
    return `M${x} ${y - R}${f(x + R, y)}${f(x, y + R)}${f(x - R, y)}${f(x, y - R)}Z`;
}
function draw(el, n, st, a, sel, hints) {
    const err = hints ? check(n, st, a) : null;
    let lines = '', cells = '', ghost = '', dots = '';
    const seg = (x1, y1, x2, y2) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
    for (let i = 0; i < n * n; i++) {
        const v = a[i], r = Math.floor(i / n), c = i % n;
        cells += `<div class="cell"${v >= 0 ? ` style="background:${PAL[v % PAL.length]}"` : ''}></div>`;
        if (v < 0) continue;
        if (r === 0 || a[i - n] !== v) lines += seg(c, r, c + 1, r);
        if (r === n - 1 || a[i + n] !== v) lines += seg(c, r + 1, c + 1, r + 1);
        if (c === 0 || a[i - 1] !== v) lines += seg(c, r, c, r + 1);
        if (c === n - 1 || a[i + 1] !== v) lines += seg(c + 1, r, c + 1, r + 1);
    }
    if (err) err.miss.forEach((l) => new Set(l).forEach((i) => { ghost += `<rect x="${i % n + .1}" y="${Math.floor(i / n) + .1}" width=".8" height=".8"/>`; }));
    st.forEach((s, i) => {
        const cx = s[0] / 2, cy = s[1] / 2;
        if (i === sel) dots += `<circle class="ring" cx="${cx}" cy="${cy}" r=".4"/>`;
        const cl = `st${err && err.bad[i] ? ' bad' : ''}`;
        dots += `<path class="${cl}" d="${starPath(cx, cy)}"/><circle class="${cl}" cx="${cx}" cy="${cy}" r="${CORE}"/>`;
    });
    el.style.setProperty('--n', n);
    el.innerHTML = `<svg class="lines" viewBox="0 0 ${n} ${n}">${lines}<g class="gh">${ghost}</g>${dots}</svg>${cells}`;
}
function refreshMode() {
    $('modeLine').textContent = g ? `${g.n}×${g.n} · Record ${data.best[g.n] ? fmt(data.best[g.n]) : '–'}` : 'Galaxies';
}
function redraw() {
    if (g) { draw(boardEl, g.n, g.stars, g.a, g.sel, true); refreshMode(); }
}
function updateTime(force) {
    const s = fmt(g ? Math.floor(g.ms / 100) : 0);
    if (force || s !== shownTime) { shownTime = s; $('timeValue').textContent = s; }
}

function pos(e) {
    const r = boardEl.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width * g.n, (e.clientY - r.top) / r.height * g.n];
}
function hit(e) {
    const [fx, fy] = pos(e), c = Math.floor(fx), r = Math.floor(fy);
    let star = -1, best = HIT_R;
    g.stars.forEach((s, i) => { const d = Math.hypot(s[0] / 2 - fx, s[1] / 2 - fy); if (d < best) { best = d; star = i; } });
    return { i: c >= 0 && r >= 0 && c < g.n && r < g.n ? r * g.n + c : -1, star };
}
function paint(i) {
    if (i < 0 || g.sel < 0 || g.a[i] === g.sel || mirror(g.n, i, g.stars[g.sel]) < 0) return;
    g.a[i] = g.sel;
}
function tap(p) {
    if (p.star >= 0) g.sel = g.sel === p.star ? -1 : p.star;
    else if (p.i >= 0) { if (g.a[p.i] >= 0) g.a[p.i] = -1; else paint(p.i); }
}
function afterMove() {
    redraw(); save();
    if (check(g.n, g.stars, g.a).won) win();
}

boardEl.addEventListener('pointerdown', (e) => {
    if (state !== 'play' || e.button > 0) return;
    const p = hit(e);
    g.started = true;
    drag = { x: e.clientX, y: e.clientY, star: p.star, i: p.i, moved: false, snap: g.a.slice() };
    boardEl.setPointerCapture(e.pointerId);
});
boardEl.addEventListener('pointermove', (e) => {
    if (!drag || state !== 'play') return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > DRAG_PX) {
        drag.moved = true;
        if (drag.star >= 0) g.sel = drag.star;
        paint(drag.i);
    }
    if (drag.moved) { paint(hit(e).i); redraw(); }
});
boardEl.addEventListener('pointerup', (e) => {
    const d = drag;
    drag = null;
    if (!d || state !== 'play') return;
    if (!d.moved) tap(hit(e));
    afterMove();
});
boardEl.addEventListener('pointercancel', () => { if (drag && g) g.a = drag.snap; drag = null; if (g && state === 'play') redraw(); });
boardEl.addEventListener('contextmenu', (e) => e.preventDefault());

const infoOpen = () => rulesOverlay.classList.contains('open') || recordsOverlay.classList.contains('open');
function closeOverlays() {
    [startOverlay, pauseOverlay, winOverlay, rulesOverlay, recordsOverlay, recordPopup].forEach((o) => o.classList.remove('open'));
    resetAbandon();
}
function resetAbandon() {
    clearTimeout(abandonTimer);
    abandonBtn.classList.remove('confirm');
    abandonBtn.textContent = 'Abandonner';
}
function showBoard() {
    playEl.classList.remove('hidden');
    redraw(); updateTime(true);
}

function startGame() {
    closeOverlays();
    drag = null; resumeAfterInfo = false; pendingWorld = null;
    const n = pick(SIZES);
    const r = generate(n);
    g = { n, stars: r.stars, a: new Array(n * n).fill(-1), sol: r.a, sel: -1, ms: 0, started: false, status: 'play', sent: false, modal: '' };
    state = 'play';
    showBoard(); save();
}

function pauseGame(openModal = true) {
    if (navigating || state !== 'play') return;
    state = 'paused'; drag = null;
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

function fillEnd(won, tenths, arr) {
    $('rowTime').hidden = !won;
    if (won) $('winTime').textContent = fmt(tenths);
    $('winRecTime').textContent = data.best[g.n] ? fmt(data.best[g.n]) : '–';
    $('winMode').textContent = `${g.n}×${g.n}`;
    $('winRecord').hidden = true; $('winNote').hidden = true;
    showWorldStat(g.n);
    draw($('endBoard'), g.n, g.stars, arr, -1, false);
}
function showEndNote(t) { $('winNote').textContent = t; $('winNote').hidden = false; }

async function win() {
    state = 'won'; drag = null;
    g.status = 'won';
    import('../../../js/utils/dailyChallenge.js').then(m => m.checkDailyChallenge({ gameId: 'galaxies', wins: 1 })).catch(() => {});
    const n = g.n, tenths = Math.max(1, Math.floor(g.ms / 100));
    const isRecord = !data.best[n] || tenths < data.best[n];
    if (isRecord) data.best[n] = tenths;
    save(); refreshMode();
    $('winTitle').textContent = '✨ Grille complète !';
    fillEnd(true, tenths, g.a);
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
    fillEnd(false, 0, g.sol);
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
$('playBtn').addEventListener('click', startGame);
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
    b.className = 'diff-btn'; b.dataset.size = s; b.setAttribute('aria-pressed', 'false');
    b.textContent = `${s}×${s}`;
    b.addEventListener('click', () => { recTab = s; fillRecords(); fillWorldRecord(); });
    $('recTabs').appendChild(b);
});
$('rulesBtn').addEventListener('click', () => openInfo(rulesOverlay));
$('rulesClose').addEventListener('click', closeInfo);
$('recordsBtn').addEventListener('click', () => { recTab = g ? g.n : DEFAULT_SIZE; fillRecords(); openInfo(recordsOverlay); fillWorldRecord(); });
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
    if (!g || g.sent || g.status !== 'won') { pendingWorld = null; recordPopup.classList.remove('open'); winOverlay.classList.add('open'); return; }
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
} else refreshMode();
requestAnimationFrame(loop);
