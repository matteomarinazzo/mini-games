import { load, save } from './storage.js';
import { generate } from './level.js';
import { isOwned, EQ } from './shop.js';

export const state = load();
state.result = null;

const now = () => Date.now();

export const persist = () => save(state);

export function time() {
    const r = state.run;
    if (!r) return 0;
    return r.elapsed + (r.startedAt ? now() - r.startedAt : 0);
}

function freeze() {
    const r = state.run;
    if (r && r.startedAt) {
        r.elapsed += now() - r.startedAt;
        r.startedAt = 0;
    }
}

export function resume() {
    const r = state.run;
    if (state.view === 'game' && r && !r.startedAt && !document.hidden) r.startedAt = now();
}

export function pause() {
    freeze();
    persist();
}

export function setView(v) {
    if (v !== 'game') freeze();
    if (v !== 'game') state.result = null;
    state.view = v;
    resume();
    persist();
}

function build(seed) {
    const g = generate(seed);
    return {
        seed, w: g.w, h: g.h, murs: g.murs, peint: [g.y * g.w + g.x],
        x: g.x, y: g.y, coups: 0, par: g.par, startedAt: 0, elapsed: 0,
    };
}

export function start(seed = (Math.random() * 4294967296) >>> 0) {
    state.result = null;
    state.run = build(seed);
    state.view = 'game';
    resume();
    persist();
}

export function resumeGame() {
    if (!state.run) return;
    state.view = 'game';
    resume();
    persist();
}

function win() {
    const r = state.run;
    const t = time();
    let pieces = Math.max(0, 30 - Math.floor(Math.max(0, r.coups - r.par) * 50 / r.par));
    const doubled = r.coups < r.par;
    if (doubled) pieces *= 2;
    state.coins += pieces;
    const b = state.best[r.w];
    const record = !b || r.coups < b.coups || (r.coups === b.coups && t < b.temps);
    if (record) state.best[r.w] = { coups: r.coups, temps: t, pieces };
    state.result = { coups: r.coups, par: r.par, temps: t, pieces, doubled, record, run: r };
    state.run = null;
    persist();
    import('../../../../js/utils/dailyChallenge.js').then(m => m.checkDailyChallenge({ gameId: 'fill-it-all', wins: 1 })).catch(() => {});
}

export function move(dx, dy) {
    const r = state.run;
    if (!r) return false;
    let x = r.x, y = r.y;
    const path = [];
    for (; ;) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= r.w || ny >= r.h || r.murs.includes(ny * r.w + nx)) break;
        x = nx; y = ny;
        path.push(y * r.w + x);
    }
    if (!path.length) return false;
    for (const i of path) if (!r.peint.includes(i)) r.peint.push(i);
    r.x = x; r.y = y; r.coups++;
    if (r.peint.length === r.w * r.h - r.murs.length) win();
    else persist();
    return true;
}

export function buy(cat, it) {
    let r = 'ok';
    if (!isOwned(state, cat, it)) {
        if (state.coins < it.price) return 'poor:' + (it.price - state.coins);
        state.coins -= it.price;
        state.owned[cat].push(it.id);
        r = 'bought';
    }
    state.equip[EQ[cat]] = it.id;
    persist();
    return r;
}

export function abandon() {
    state.run = null;
    state.result = null;
    state.view = 'menu';
    persist();
}
