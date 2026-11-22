import { validBoard, N } from './rules.js';

export const KEY = 'traffic-jam';
let store = null, mem = null;
try { store = window.localStorage; store.getItem(KEY); } catch { store = null; }

const int = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi;

export const blank = () => ({ v: 2, playing: false, level: 1, vehicles: null, exit: null, used: 0, limit: 0, score: 0, elapsed: 0, history: [], best: 0, bestTime: 0, world: null });

function clean(raw) {
    const d = blank();
    if (!raw || typeof raw !== 'object') return d;
    if (int(raw.best, 1, 99999)) { d.best = raw.best; if (int(raw.bestTime, 1, 864e6)) d.bestTime = raw.bestTime; }
    if (raw.world && int(raw.world.value, 1, 99999)) d.world = { value: raw.world.value, time: int(raw.world.time, 1, 864e6) ? raw.world.time : null, message: typeof raw.world.message === 'string' ? raw.world.message.slice(0, 50) : '' };
    if (!raw.playing || !int(raw.level, 1, 9999) || !int(raw.score, 0, 99999)) return d;
    d.level = raw.level;
    d.score = raw.score;
    d.elapsed = int(raw.elapsed, 0, 864e6) ? raw.elapsed : 0;
    d.playing = true;
    if (raw.vehicles === null) return d;
    if (!validBoard(raw.vehicles, raw.exit) || !int(raw.limit, 2, 60) || !int(raw.used, 0, raw.limit - 1)) return d;
    const h = raw.history;
    if (!Array.isArray(h) || h.length !== raw.used || !h.every((m) => Array.isArray(m) && int(m[0], 0, raw.vehicles.length - 1) && int(m[1], -1, N))) return d;
    d.vehicles = raw.vehicles.map(({ r, c, len, h: hz }) => ({ r, c, len, h: hz }));
    d.exit = { side: raw.exit.side, i: raw.exit.i };
    d.used = raw.used;
    d.limit = raw.limit;
    d.history = h.map((m) => [m[0], m[1]]);
    return d;
}

export function load() {
    try {
        const t = store ? store.getItem(KEY) : mem;
        return clean(t ? JSON.parse(t) : null);
    } catch { return blank(); }
}

export function save(d) {
    try {
        const t = JSON.stringify(d);
        if (store) store.setItem(KEY, t); else mem = t;
        return true;
    } catch { return false; }
}
