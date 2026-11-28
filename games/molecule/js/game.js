const MIN_SIZE = 6;
const MAX_SIZE = 10;
const MIN_ATOMS = 5;
const MAX_ATOMS = 14;
const MAX_BOND = 2;
const MAX_GEN_TRIES = 40;
const MAX_DEG = 4 * MAX_BOND;
const SLUG = 'molecule';
const MODALS = ['rules', 'records'];
const DOUBLE_TAP_MS = 400, DRAG_PX = 8, ABANDON_CONFIRM_MS = 3000, WIN_DELAY = 500, MAX_MS = 24 * 3600 * 1000;
const MESSAGE_MAX = 50, MAX_TENTHS = 24 * 3600 * 10;
const SIZES = Array.from({ length: MAX_SIZE - MIN_SIZE + 1 }, (_, i) => MIN_SIZE + i);
const GEN_SLICE_MS = 25, SOLVE_NODES = 200000, FAILS_PER_ATOM = 60, EXTRA_P = .45, LINE_BIAS = .8, DENSITY_DIV = 3, BOND_GAP = .2;

const $ = (id) => document.getElementById(id);
const rnd = (n) => Math.floor(Math.random() * n);
const wait = (ms, v) => new Promise((r) => setTimeout(() => r(v), ms));
const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
const validTime = (t) => int(t, 1, MAX_TENTHS);
const fmt = (t) => `${Math.floor(t / 600)}:${String(Math.floor(t / 10) % 60).padStart(2, '0')}.${t % 10}`;
const worldKey = (n) => `time_${n}`;
function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
}

let store = null;
try { store = window.localStorage; } catch { store = null; }

function topo(n, atoms) {
    const at = new Array(n * n).fill(-1), edges = [], edgeOf = new Map(), cellEdge = new Map();
    atoms.forEach((a, i) => { at[a.r * n + a.c] = i; });
    atoms.forEach((a, i) => {
        [[0, 1], [1, 0]].forEach(([dr, dc]) => {
            const cells = [];
            let r = a.r + dr, c = a.c + dc;
            while (r < n && c < n && at[r * n + c] < 0) { cells.push(r * n + c); r += dr; c += dc; }
            if (r >= n || c >= n || !cells.length) return;
            const j = at[r * n + c], id = edges.length;
            edges.push({ a: i, b: j });
            edgeOf.set(i * atoms.length + j, id); edgeOf.set(j * atoms.length + i, id);
            cells.forEach((x) => { if (!cellEdge.has(x)) cellEdge.set(x, []); cellEdge.get(x).push(id); });
        });
    });
    const cross = edges.map(() => []);
    cellEdge.forEach((l) => l.forEach((x) => l.forEach((y) => { if (x !== y && !cross[x].includes(y)) cross[x].push(y); })));
    return { at, edges, edgeOf, cellEdge, cross };
}
function degrees(atoms, edges, k) {
    const d = atoms.map(() => 0);
    edges.forEach((e, i) => { d[e.a] += k[i]; d[e.b] += k[i]; });
    return d;
}
function analyse(x) {
    const d = degrees(x.atoms, x.edges, x.k), seen = new Set([0]), stack = [0];
    while (stack.length) {
        const u = stack.pop();
        x.edges.forEach((e, i) => {
            if (!x.k[i]) return;
            const w = e.a === u ? e.b : e.b === u ? e.a : -1;
            if (w >= 0 && !seen.has(w)) { seen.add(w); stack.push(w); }
        });
    }
    return { d, exact: d.every((v, i) => v === x.atoms[i].v), linked: seen.size === x.atoms.length };
}

function parseGame(s) {
    if (!s || typeof s !== 'object' || s.status !== 'play' || !int(s.n, MIN_SIZE, MAX_SIZE) || !Array.isArray(s.atoms) || !int(s.ms, 0, MAX_MS)) return null;
    const n = s.n, atoms = [];
    for (const t of s.atoms) {
        if (!Array.isArray(t) || t.length !== 3 || !int(t[0], 0, n - 1) || !int(t[1], 0, n - 1) || !int(t[2], 1, MAX_DEG)) return null;
        atoms.push({ r: t[0], c: t[1], v: t[2] });
    }
    if (atoms.length < 2 || atoms.some((a, i) => atoms.some((b, j) => j !== i && Math.abs(a.r - b.r) + Math.abs(a.c - b.c) < 2))) return null;
    const t = topo(n, atoms), ok = (k) => Array.isArray(k) && k.length === t.edges.length && k.every((v) => int(v, 0, MAX_BOND));
    if (!ok(s.k) || !ok(s.sol) || !degrees(atoms, t.edges, s.sol).every((d, i) => d === atoms[i].v)) return null;
    const sel = s.sel && int(s.sel.a, 0, atoms.length - 1) && int(s.sel.n, 1, MAX_BOND) ? { a: s.sel.a, n: s.sel.n, t: 0 } : null;
    return { n, atoms, ...t, k: s.k, sol: s.sol, sel, ms: s.ms, started: !!s.started, status: 'play', sent: false, modal: MODALS.includes(s.modal) ? s.modal : '' };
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
let g = null, drag = null, recTab = MIN_SIZE;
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
            ? { n: g.n, atoms: g.atoms.map((a) => [a.r, a.c, a.v]), k: g.k, sol: g.sol, sel: g.sel ? { a: g.sel.a, n: g.sel.n } : null, ms: Math.floor(g.ms), started: g.started, status: 'play', modal: currentModal() }
            : null;
        store.setItem(SLUG, JSON.stringify({ v: 1, best: data.best, world: data.world, game }));
    } catch {}
}

const bondLine = (ax, ay, bx, by, off) => {
    const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1, px = -dy / len * off, py = dx / len * off;
    return `<line x1="${ax + px}" y1="${ay + py}" x2="${bx + px}" y2="${by + py}"/>`;
};
const offsets = (n) => Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * BOND_GAP);

function draw(el, x, k, sel) {
    const n = x.n, d = degrees(x.atoms, x.edges, k);
    let lines = '', cells = '';
    x.edges.forEach((e, i) => {
        if (!k[i]) return;
        const a = x.atoms[e.a], b = x.atoms[e.b];
        offsets(k[i]).forEach((o) => { lines += bondLine(a.c + .5, a.r + .5, b.c + .5, b.r + .5, o); });
    });
    for (let i = 0; i < n * n; i++) {
        const j = x.at[i];
        let inner = '';
        if (j >= 0) {
            const cls = d[j] > x.atoms[j].v ? ' over' : d[j] === x.atoms[j].v ? ' full' : '';
            inner = `<div class="atom${cls}"${sel && sel.a === j ? ` data-arm="${sel.n}"` : ''}>${x.atoms[j].v}</div>`;
        }
        cells += `<div class="cell">${inner}</div>`;
    }
    el.style.setProperty('--n', n);
    el.innerHTML = `<svg class="bonds" viewBox="0 0 ${n} ${n}">${lines}<g class="gh"></g></svg>${cells}`;
}
const isWon = (x) => { if (!x) return false; const a = analyse(x); return a.exact && a.linked; };
function refreshMode() {
    if (!g) { $('modeLine').textContent = 'Molécule'; return; }
    const a = analyse(g);
    $('modeLine').textContent = a.exact && !a.linked ? 'Réseau coupé' : `${g.n}×${g.n} · Record ${data.best[g.n] ? fmt(data.best[g.n]) : '–'}`;
}
function redraw() {
    if (g) { draw(boardEl, g, g.k, g.sel); refreshMode(); }
}
function updateTime(force) {
    const s = fmt(g ? Math.floor(g.ms / 100) : 0);
    if (force || s !== shownTime) { shownTime = s; $('timeValue').textContent = s; }
}

const atomCount = (n) => {
    const cap = Math.max(2, Math.floor(n * n / DENSITY_DIV)), lo = Math.min(MIN_ATOMS, cap), hi = Math.min(MAX_ATOMS, cap);
    return lo + rnd(hi - lo + 1);
};
function place(n, K) {
    const occ = new Array(n * n).fill(false), list = [];
    const ok = (r, c) => !occ[r * n + c] && ![[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].some(([y, x]) => y >= 0 && x >= 0 && y < n && x < n && occ[y * n + x]);
    while (list.length < K) {
        const all = [], line = [];
        for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
            if (!ok(r, c)) continue;
            all.push([r, c]);
            if (list.some((a) => a.r === r || a.c === c)) line.push([r, c]);
        }
        const pool = line.length && Math.random() < LINE_BIAS ? line : all;
        if (!pool.length) return null;
        const [r, c] = pool[rnd(pool.length)];
        occ[r * n + c] = true; list.push({ r, c, v: 0 });
    }
    return list.sort((a, b) => a.r - b.r || a.c - b.c);
}
function makeCandidate(n, K) {
    const atoms = place(n, K);
    if (!atoms) return null;
    const t = topo(n, atoms), E = t.edges.length, k = new Array(E).fill(0), deg = atoms.map(() => 0);
    const order = shuffle([...Array(E).keys()]), uf = atoms.map((_, i) => i);
    const find = (x) => (uf[x] === x ? x : (uf[x] = find(uf[x])));
    const free = (e) => t.cross[e].every((j) => !k[j]);
    let joins = 0;
    order.forEach((e) => {
        const { a, b } = t.edges[e];
        if (find(a) === find(b) || !free(e)) return;
        uf[find(a)] = find(b); k[e] = 1; deg[a]++; deg[b]++; joins++;
    });
    if (joins !== K - 1) return null;
    order.forEach((e) => {
        const { a, b } = t.edges[e];
        if (!free(e) || Math.random() > EXTRA_P) return;
        const add = Math.min(MAX_BOND - k[e], 1 + rnd(MAX_BOND));
        if (add > 0 && deg[a] + add <= MAX_DEG && deg[b] + add <= MAX_DEG) { k[e] += add; deg[a] += add; deg[b] += add; }
    });
    atoms.forEach((a, i) => { a.v = deg[i]; });
    return { n, atoms, k, t };
}
function countSolutions(atoms, edges, cross, limit) {
    const E = edges.length, rem = atoms.map((a) => a.v), cap = atoms.map(() => 0), val = new Array(E).fill(0);
    let cnt = 0, nodes = 0, aborted = false;
    edges.forEach((e) => { cap[e.a] += MAX_BOND; cap[e.b] += MAX_BOND; });
    if (rem.some((v, i) => v > cap[i])) return 0;
    (function rec(i) {
        if (cnt >= limit || aborted) return;
        if (++nodes > SOLVE_NODES) { aborted = true; return; }
        if (i === E) { if (analyse({ atoms, edges, k: val }).linked) cnt++; return; }
        const { a, b } = edges[i];
        cap[a] -= MAX_BOND; cap[b] -= MAX_BOND;
        for (let v = 0; v <= MAX_BOND; v++) {
            if (v && cross[i].some((j) => val[j] > 0)) break;
            rem[a] -= v; rem[b] -= v;
            if (rem[a] >= 0 && rem[b] >= 0 && rem[a] <= cap[a] && rem[b] <= cap[b]) { val[i] = v; rec(i + 1); val[i] = 0; }
            rem[a] += v; rem[b] += v;
        }
        cap[a] += MAX_BOND; cap[b] += MAX_BOND;
    })(0);
    return aborted ? limit : cnt;
}
async function generate(n, token) {
    const small = 2 * n <= MIN_SIZE + MAX_SIZE;
    let K = atomCount(n), fails = 0, tries = 0, spare = null, unique = null, t0 = performance.now();
    while (tries < MAX_GEN_TRIES) {
        if (performance.now() - t0 > GEN_SLICE_MS) {
            await wait(0);
            if (token !== genToken) return null;
            t0 = performance.now();
        }
        const c = makeCandidate(n, K);
        if (!c) { if (++fails % FAILS_PER_ATOM === 0 && K > 2) K--; continue; }
        tries++;
        spare = spare || c;
        if (countSolutions(c.atoms, c.t.edges, c.t.cross, 2) !== 1) continue;
        if (!small || c.atoms.some((a) => a.v === 1)) return c;
        unique = unique || c;
    }
    return unique || spare;
}

const pos = (e) => {
    const r = boardEl.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width * g.n, (e.clientY - r.top) / r.height * g.n];
};
function hit(e) {
    const [fx, fy] = pos(e), c = Math.floor(fx), r = Math.floor(fy);
    const i = c >= 0 && r >= 0 && c < g.n && r < g.n ? r * g.n + c : -1;
    return { fx, fy, i, atom: i >= 0 ? g.at[i] : -1 };
}
function aimLine(aIdx, fx, fy) {
    if (!g || aIdx < 0 || aIdx >= g.atoms.length) return { x: fx, y: fy, target: -1, reached: false };
    const a = g.atoms[aIdx];
    const ax = a.c + 0.5, ay = a.r + 0.5;
    const dx = fx - ax, dy = fy - ay;

    if (Math.hypot(dx, dy) < 0.05) {
        return { x: ax, y: ay, target: -1, reached: false };
    }

    // 1) 4 directions : alignement sur l'angle de 90° le plus proche
    let dr = 0, dc = 0, dist = 0;
    if (Math.abs(dx) >= Math.abs(dy)) {
        dc = dx >= 0 ? 1 : -1;
        dist = Math.abs(dx);
    } else {
        dr = dy >= 0 ? 1 : -1;
        dist = Math.abs(dy);
    }

    // Trouver la première molécule dans cette direction
    let target = -1;
    let r = a.r + dr, c = a.c + dc;
    while (r >= 0 && r < g.n && c >= 0 && c < g.n) {
        const idx = r * g.n + c;
        if (g.at[idx] >= 0) {
            target = g.at[idx];
            break;
        }
        r += dr;
        c += dc;
    }

    let x = ax, y = ay, reached = false;
    if (target >= 0) {
        const b = g.atoms[target];
        const bx = b.c + 0.5, by = b.r + 0.5;
        const distToB = Math.abs(bx - ax) + Math.abs(by - ay);

        // 2) Bloquer le trait à la molécule dès qu'elle est atteinte ou dépassée
        if (dist >= distToB - 0.4) {
            x = bx;
            y = by;
            reached = true;
        } else {
            x = ax + dc * dist;
            y = ay + dr * dist;
        }
    } else {
        // Pas de molécule dans cette direction : borner aux bords de la grille
        const maxDist = dc > 0 ? (g.n - 0.5 - ax) : dc < 0 ? (ax - 0.5) : dr > 0 ? (g.n - 0.5 - ay) : (ay - 0.5);
        const clamped = Math.max(0, Math.min(dist, Math.max(0, maxDist)));
        x = ax + dc * clamped;
        y = ay + dr * clamped;
    }

    return { x, y, target, reached };
}

function ghost(x, y) {
    if (!g || !g.sel) return;
    const a = g.atoms[g.sel.a], gh = boardEl.querySelector('.gh');
    if (!gh || !a) return;
    if (Math.hypot(x - (a.c + .5), y - (a.r + .5)) < 0.05) {
        gh.innerHTML = '';
        return;
    }
    gh.innerHTML = offsets(g.sel.n).map((o) => bondLine(a.c + .5, a.r + .5, x, y, o)).join('');
}
function link(a, b) {
    const sel = g.sel;
    g.sel = null;
    const e = g.edgeOf.get(a * g.atoms.length + b);
    if (e === undefined || a === b || g.cross[e].some((j) => g.k[j] > 0)) return;
    const room = MAX_BOND - g.k[e];
    if (room > 0) g.k[e] += Math.min(sel.n, room);
}
function tap(p) {
    const now = performance.now();
    if (p.atom >= 0) {
        if (!g.sel) g.sel = { a: p.atom, n: 1, t: now };
        else if (g.sel.a !== p.atom) link(g.sel.a, p.atom);
        else if (g.sel.n < MAX_BOND && now - g.sel.t < DOUBLE_TAP_MS) { g.sel.n++; g.sel.t = now; }
        else g.sel = null;
        return;
    }
    g.sel = null;
    const l = p.i >= 0 ? g.cellEdge.get(p.i) : null, e = l && l.find((x) => g.k[x] > 0);
    if (e !== undefined && e !== null) g.k[e]--;
}
function afterMove() {
    redraw(); save();
    if (isWon(g)) win();
}

boardEl.addEventListener('pointerdown', (e) => {
    if (state !== 'play' || e.button > 0) return;
    const p = hit(e);
    g.started = true;
    drag = { x: e.clientX, y: e.clientY, a: p.atom, moved: false };
    boardEl.setPointerCapture(e.pointerId);
});
boardEl.addEventListener('pointermove', (e) => {
    if (!drag || state !== 'play') return;
    if (!drag.moved && drag.a >= 0 && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > DRAG_PX) {
        drag.moved = true;
        if (!g.sel || g.sel.a !== drag.a) g.sel = { a: drag.a, n: 1, t: 0 };
        redraw();
    }
    if (drag.moved && drag.a >= 0) {
        const [fx, fy] = pos(e);
        const aim = aimLine(drag.a, fx, fy);
        ghost(aim.x, aim.y);
    }
});
boardEl.addEventListener('pointerup', (e) => {
    const d = drag;
    drag = null;
    if (!d || state !== 'play') return;
    const p = hit(e);
    if (d.moved && d.a >= 0) {
        const [fx, fy] = pos(e);
        const aim = aimLine(d.a, fx, fy);
        const target = (aim.reached && aim.target >= 0) ? aim.target : (p.atom >= 0 ? p.atom : -1);
        if (g.sel && target >= 0 && target !== g.sel.a) link(g.sel.a, target);
        else g.sel = null;
    } else tap(p);
    afterMove();
});
boardEl.addEventListener('pointercancel', () => { drag = null; if (g && state === 'play') redraw(); });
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
    redraw(); updateTime(true);
}

async function startGame() {
    closeOverlays();
    drag = null; resumeAfterInfo = false; pendingWorld = null;
    state = 'gen';
    const token = ++genToken;
    playEl.classList.add('hidden');
    genOverlay.classList.add('open');
    const n = MIN_SIZE + rnd(MAX_SIZE - MIN_SIZE + 1);
    const r = await generate(n, token);
    if (!r || token !== genToken || state !== 'gen') return;
    g = { n, atoms: r.atoms, ...r.t, k: new Array(r.t.edges.length).fill(0), sol: r.k, sel: null, ms: 0, started: false, status: 'play', sent: false, modal: '' };
    genOverlay.classList.remove('open');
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

function fillEnd(won, tenths, k) {
    $('rowTime').hidden = !won;
    if (won) $('winTime').textContent = fmt(tenths);
    $('winRecTime').textContent = data.best[g.n] ? fmt(data.best[g.n]) : '–';
    $('winMode').textContent = `${g.n}×${g.n}`;
    $('winRecord').hidden = true; $('winNote').hidden = true;
    showWorldStat(g.n);
    draw($('endBoard'), g, k, null);
}
function showEndNote(t) { $('winNote').textContent = t; $('winNote').hidden = false; }

async function win() {
    state = 'won'; drag = null;
    g.status = 'won';
    import('../../../js/utils/dailyChallenge.js').then(m => m.checkDailyChallenge({ gameId: 'molecule', wins: 1 })).catch(() => {});
    const n = g.n, tenths = Math.max(1, Math.floor(g.ms / 100));
    const isRecord = !data.best[n] || tenths < data.best[n];
    if (isRecord) data.best[n] = tenths;
    save(); refreshMode();
    $('winTitle').textContent = '⚛️ Molécule complète !';
    fillEnd(true, tenths, g.k);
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
} else refreshMode();
requestAnimationFrame(loop);
