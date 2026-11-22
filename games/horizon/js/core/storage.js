import { CATS, EQ, FREE, isOwned } from './shop.js';

const KEY = 'horizon';
const PHASES = ['base', 'traction', 'vol', 'glisse', 'modale'];
const num = (v, d = 0) => (typeof v === 'number' && isFinite(v) ? v : d);
const int = (v, max) => { v = Math.floor(num(v)); return v < 0 ? 0 : v > max ? max : v; };

let store = null;
try { store = window.localStorage; } catch { store = null; }

export const defaults = () => ({
    v: 1, coins: 0, lv: [0, 0, 0, 0], best: 0, ts: 0, phase: 'base', pid: '',
    owned: { planes: [], liveries: [] }, equip: { plane: FREE.plane, livery: FREE.livery },
    f: null, res: null,
});

function sanitize(r) {
    const d = defaults();
    if (!r || typeof r !== 'object') return d;
    d.coins = int(r.coins, Number.MAX_SAFE_INTEGER);
    if (Array.isArray(r.lv)) for (let i = 0; i < 4; i++) d.lv[i] = int(r.lv[i], 100000);
    d.best = int(r.best, 1e7);
    d.ts = num(r.ts) > 0 ? r.ts : 0;
    d.pid = typeof r.pid === 'string' ? r.pid.slice(0, 32) : '';
    const o = r.owned && typeof r.owned === 'object' ? r.owned : {};
    for (const c of Object.keys(CATS)) {
        const l = Array.isArray(o[c]) ? o[c] : [];
        d.owned[c] = [...new Set(l)].filter((id) => CATS[c].some((it) => it.id === id && it.price > 0));
    }
    for (const c of Object.keys(CATS)) {
        const it = CATS[c].find((x) => x.id === (r.equip && r.equip[EQ[c]]));
        if (it && isOwned(d, c, it)) d.equip[EQ[c]] = it.id;
    }
    const f = r.f;
    if (f && typeof f === 'object' && ['x', 'alt', 'vx', 'vy', 'fuel'].every((k) => typeof f[k] === 'number' && isFinite(f[k]))) {
        d.f = { x: Math.max(0, f.x), alt: Math.max(0, f.alt), vx: Math.max(0, f.vx), vy: f.vy, fuel: Math.max(0, f.fuel) };
    }
    const x = r.res;
    if (x && typeof x === 'object' && Number.isInteger(x.dist) && Number.isInteger(x.earned)) {
        d.res = { dist: int(x.dist, 1e7), lvR: int(x.lvR, 100000), earned: int(x.earned, Number.MAX_SAFE_INTEGER), rec: !!x.rec, prev: int(x.prev, 1e7), rank: int(x.rank, 1000), wr: !!x.wr, sent: !!x.sent, draft: typeof x.draft === 'string' ? x.draft.slice(0, 50) : '', msg: typeof x.msg === 'string' ? x.msg.slice(0, 50) : '' };
    }
    if (PHASES.includes(r.phase)) d.phase = r.phase;
    if ((d.phase === 'vol' || d.phase === 'glisse') && !d.f) d.phase = 'base';
    if (d.phase === 'modale' && !d.res) d.phase = 'base';
    if (d.phase === 'traction') d.phase = 'base';
    return d;
}

export function load() {
    try { const t = store ? store.getItem(KEY) : null; return sanitize(t ? JSON.parse(t) : null); } catch { return defaults(); }
}

export function save(s) {
    try {
        if (!store) return false;
        let o = null;
        try { o = JSON.parse(store.getItem(KEY)); } catch { o = null; }
        if (o && Number.isInteger(o.best) && o.best > s.best) s.best = o.best;
        store.setItem(KEY, JSON.stringify(s));
        return true;
    } catch { return false; }
}
