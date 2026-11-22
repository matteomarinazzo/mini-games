import { MIN_SIZE, MAX_SIZE } from './level.js';
import { CATS, EQ, FREE, isOwned } from './shop.js';

const KEY = 'fill_it_all';
const VIEWS = ['menu', 'shop', 'game'];
const int = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi;

const fresh = () => ({
    v: 1,
    view: 'menu',
    coins: 0,
    owned: { skins: [], gear: [], effects: [] },
    equip: { skin: FREE.skin, gear: FREE.gear, effect: FREE.effect },
    best: {},
    run: null,
});

function cleanBest(b) {
    if (!b || typeof b !== 'object') return null;
    if (!int(b.coups, 1, 1e6) || !Number.isFinite(b.temps) || b.temps < 0 || !int(b.pieces, 0, 1e9)) return null;
    return { coups: b.coups, temps: b.temps, pieces: b.pieces };
}

function cleanRun(r) {
    if (!r || typeof r !== 'object') return null;
    if (!int(r.w, MIN_SIZE, MAX_SIZE) || r.h !== r.w) return null;
    const n = r.w * r.h;
    const cells = (a) => Array.isArray(a) && a.every((i) => int(i, 0, n - 1));
    if (!cells(r.murs) || !cells(r.peint)) return null;
    if (!int(r.x, 0, r.w - 1) || !int(r.y, 0, r.h - 1) || !int(r.coups, 0, 1e6) || !int(r.par, 1, 99)) return null;
    if (!int(r.seed, 0, 4294967295) || !Number.isFinite(r.elapsed) || r.elapsed < 0) return null;
    const pos = r.y * r.w + r.x;
    if (r.murs.includes(pos) || !r.peint.includes(pos) || r.peint.some((i) => r.murs.includes(i))) return null;
    if (r.peint.length >= n - r.murs.length) return null;
    return {
        seed: r.seed, w: r.w, h: r.h, murs: r.murs, peint: r.peint,
        x: r.x, y: r.y, coups: r.coups, par: r.par, startedAt: 0, elapsed: r.elapsed,
    };
}

export function load() {
    const s = fresh();
    try {
        const d = JSON.parse(localStorage.getItem(KEY));
        if (d && typeof d === 'object') {
            if (int(d.coins, 0, 1e9)) s.coins = d.coins;
            for (let n = MIN_SIZE; n <= MAX_SIZE; n++) {
                const b = cleanBest(d.best && d.best[n]);
                if (b) s.best[n] = b;
            }
            for (const c of Object.keys(CATS)) {
                const l = d.owned && Array.isArray(d.owned[c]) ? d.owned[c] : [];
                s.owned[c] = [...new Set(l)].filter((id) => CATS[c].some((it) => it.id === id && it.price > 0));
            }
            for (const c of Object.keys(CATS)) {
                const id = d.equip && d.equip[EQ[c]];
                const it = CATS[c].find((x) => x.id === id);
                if (it && isOwned(s, c, it)) s.equip[EQ[c]] = id;
            }
            s.run = cleanRun(d.run);
            if (VIEWS.includes(d.view)) s.view = d.view;
        }
    } catch (e) {
        s.run = null;
    }
    if (s.view === 'game' && !s.run) s.view = 'menu';
    return s;
}

export function save(s) {
    try {
        localStorage.setItem(KEY, JSON.stringify({
            v: 1, view: s.view, coins: s.coins, owned: s.owned, equip: s.equip, best: s.best, run: s.run,
        }));
    } catch (e) {
        return false;
    }
    return true;
}
