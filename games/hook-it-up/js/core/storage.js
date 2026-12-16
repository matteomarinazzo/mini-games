import { CATS, EQ, FREE, isOwned } from './shop.js';

const KEY = 'hook-it-up';
const num = (n) => Number.isFinite(n);
const obj = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? o : {});

function read() {
    try {
        return obj(JSON.parse(localStorage.getItem(KEY)));
    } catch (e) {
        return {};
    }
}

function cleanRun(r) {
    if (!r || r.v !== 3 || !r.map || !Array.isArray(r.map.anchors) || !Array.isArray(r.map.solids) || !num(r.map.x) || !['x', 'y', 'vx', 'vy', 'max'].every((k) => num(r[k]))) return null;
    if (r.x < 0 || r.x > 1e8 || r.max < r.x - 1 || r.y > 720) return null;
    return { v: 3, map: r.map, x: r.x, y: r.y, vx: r.vx, vy: r.vy, max: r.max, started: !!r.started };
}

const cleanBest = (b) => (num(b) && b > 0 ? Math.floor(b) : 0);

const cleanWorld = (w) => (w && cleanBest(w.value) ? { value: cleanBest(w.value), message: String(w.message || '').slice(0, 50) } : null);

const cleanOwned = (d, c) => [...new Set(Array.isArray(obj(d.owned)[c]) ? d.owned[c] : [])].filter((id) => CATS[c].some((it) => it.id === id && it.price > 0));

export function load() {
    const d = read();
    const run = cleanRun(d.run);
    const s = {
        view: d.view === 'game' && run ? 'game' : 'menu',
        best: cleanBest(d.best),
        world: cleanWorld(d.world),
        run,
        coins: cleanBest(d.coins),
        owned: { skins: [], gear: [], effects: [] },
        equip: { skin: FREE.skin, gear: FREE.gear, effect: FREE.effect },
    };
    for (const c of Object.keys(CATS)) s.owned[c] = cleanOwned(d, c);
    for (const c of Object.keys(CATS)) {
        const id = obj(d.equip)[EQ[c]];
        const it = CATS[c].find((x) => x.id === id);
        if (it && isOwned(s, c, it)) s.equip[EQ[c]] = id;
    }
    return s;
}

export function save(s) {
    const d = read();
    s.best = Math.max(s.best, cleanBest(d.best));
    const owned = {};
    for (const c of Object.keys(CATS)) owned[c] = [...new Set([...cleanOwned(d, c), ...s.owned[c]])];
    try {
        localStorage.setItem(KEY, JSON.stringify({
            ...d, v: 3, view: s.view === 'game' ? 'game' : 'menu', best: s.best, world: s.world || d.world || null,
            run: s.run, coins: s.coins, owned, equip: s.equip,
        }));
    } catch (e) {
        return false;
    }
    return true;
}
