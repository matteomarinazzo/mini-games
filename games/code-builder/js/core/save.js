// Sauvegarde unique (clé « code-builder »), versionnée. Chaque niveau est repéré par sa clé de texte :
// on peut réordonner ou insérer des niveaux sans abîmer une partie. Les meilleurs résultats ne peuvent jamais baisser.
import { LEVELS } from './levels.js';
export const KEY = 'code-builder', VERSION = 2, COUNT = LEVELS.length;
const fresh = () => ({ v: VERSION, current: LEVELS[0].key, open: {}, best: {}, runs: {}, settings: { sound: true, haptic: true }, seenRules: false });
const int = (v, a, b, d) => Number.isInteger(v) && v >= a && v <= b ? v : d;
const obj = v => v && typeof v === 'object' && !Array.isArray(v);

export const starsFor = tries => tries === 1 ? 3 : tries <= 4 ? 2 : 1;

// v1 : 20 niveaux repérés par leur numéro
const V1 = ['cles', 'page', 'pesee', 'calculatrice', 'microscope', 'allumette', 'cardan', 'laser', 'engrenages', 'cinema', 'reflet', 'soleil', 'cables', 'radio', 'bruit', 'sculpture', 'billes', 'dalles', 'pliage', 'coffre'];
const MIGRATIONS = {
    1: d => {
        const map = o => Object.fromEntries(Object.entries(obj(o) ? o : {}).filter(([n]) => V1[n - 1]).map(([n, v]) => [V1[n - 1], v]));
        return { ...d, v: 2, best: map(d.best), runs: map(d.runs), current: V1[d.current - 1], open: Object.fromEntries(V1.slice(0, int(d.unlocked, 1, 20, 1)).map(k => [k, 1])) };
    }
};

function clean(d) {
    const o = { ...fresh(), ...d, open: {}, best: {}, runs: {}, settings: { ...fresh().settings, ...(obj(d.settings) ? d.settings : {}) } };
    for (const k in obj(d.best) ? d.best : {}) if (obj(d.best[k]) && int(d.best[k].t, 1, 1e9, 0)) o.best[k] = { t: d.best[k].t, s: starsFor(d.best[k].t) };
    for (const k in obj(d.open) ? d.open : {}) if (d.open[k]) o.open[k] = 1;
    for (const k in obj(d.runs) ? d.runs : {}) {
        const r = d.runs[k];
        if (obj(r)) o.runs[k] = {
            rev: int(r.rev, 1, 1e6, 1), s: obj(r.s) ? r.s : null, in: typeof r.in === 'string' && /^[\d ]{0,4}$/.test(r.in) ? r.in : '',
            tries: int(r.tries, 0, 1e9, 0), hint: int(r.hint, 0, 2, 0), won: int(r.won, 1, 1e9, 0)
        };
    }
    if (!LEVELS.some(l => l.key === o.current)) o.current = LEVELS[0].key;
    return o;
}

function read() {
    let raw = null;
    try { raw = localStorage.getItem(KEY); } catch { return null; }
    if (!raw) return null;
    try {
        let d = JSON.parse(raw);
        if (!obj(d)) throw 0;
        for (let v = Math.max(1, int(d.v, 0, 1e6, 1)); v < VERSION; v++) d = MIGRATIONS[v](d);
        return clean(d);
    } catch {
        try { localStorage.setItem(KEY + '-backup', raw); } catch { }     // illisible : on garde une copie avant de repartir
        return null;
    }
}

export const data = read() || fresh();

// Un niveau s'ouvre quand le précédent est terminé ; ouvert une fois, il le reste
export const unlocked = id => { const l = LEVELS[id - 1]; return !!l && (id === 1 || !!data.open[l.key] || !!data.best[l.key] || !!data.best[LEVELS[id - 2].key]); };

export function commit() {
    const disk = read();                                                  // un autre onglet a pu progresser entre-temps
    if (disk) {
        Object.assign(data.open, disk.open);
        for (const k in disk.best) if (!data.best[k] || disk.best[k].t < data.best[k].t) data.best[k] = disk.best[k];
        for (const k in disk.runs) if (k !== data.current) data.runs[k] = disk.runs[k];
    }
    try { localStorage.setItem(KEY, JSON.stringify(data)); return true; } catch { return false; }
}

// Ne garde de l'état sauvegardé que ce qui a la même forme que l'état de départ
export function restore(start, saved) {
    const o = structuredClone(start);
    if (!obj(saved)) return o;
    for (const k in start) {
        const a = start[k], b = saved[k];
        if (b === undefined || (a === null ? false : b === null || typeof a !== typeof b || Array.isArray(a) !== Array.isArray(b))) continue;
        o[k] = obj(a) && obj(b) ? restore(a, b) : structuredClone(b);
    }
    return o;
}

const blank = level => ({ rev: level.rev || 1, s: structuredClone(level.start), in: '', tries: 0, hint: data.runs[level.key]?.hint || 0, won: 0 });
export function openRun(level) {
    const old = data.runs[level.key], r = data.runs[level.key] = { ...blank(level), ...old, s: restore(level.start, old && old.rev === (level.rev || 1) ? old.s : null), rev: level.rev || 1 };
    r.in = r.in.slice(0, level.code.length);
    data.current = level.key; data.open[level.key] = 1;
    return r;
}
// Nouvelle partie sur ce niveau uniquement : les indices déjà lus restent lisibles
export const resetRun = level => data.runs[level.key] = blank(level);

export function win(level, tries) {
    const old = data.best[level.key], better = !old || tries < old.t;
    if (better) data.best[level.key] = { t: tries, s: starsFor(tries) };
    if (LEVELS[level.id]) data.open[LEVELS[level.id].key] = 1;
    return { better: better && !!old };
}

export const totals = (list = LEVELS) => {
    const b = list.map(l => data.best[l.key]).filter(Boolean);
    return { done: b.length, stars: b.reduce((a, x) => a + x.s, 0), max: list.length * 3 };
};
