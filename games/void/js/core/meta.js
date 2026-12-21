// Sauvegarde locale (clé « void »), missions quotidiennes et récompenses.
import { cleanOwned, cleanEquip, MISSION_POOL, ITEM } from './shop.js';

const KEY = 'void', BACKUP = KEY + '-backup', CORRUPT = KEY + '-corrupt', VERSION = 1;
const int = (n, max = 1e9) => (Number.isFinite(n) && n > 0 ? Math.min(max, Math.floor(n)) : 0);
const obj = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? o : null);
const parse = (raw) => { try { return obj(JSON.parse(raw)); } catch { return null; } };
const num = (v, d, a, b) => (Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : d);
export const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

const SETTINGS = { music: .45, sfx: .8, shadows: true, quality: 'auto', mouse: true, names: true, shake: true };
function cleanSettings(s) {
    s = obj(s) || {};
    return { music: num(s.music, SETTINGS.music, 0, 1), sfx: num(s.sfx, SETTINGS.sfx, 0, 1), shadows: s.shadows !== false, quality: ['auto', 'low', 'high'].includes(s.quality) ? s.quality : 'auto', mouse: s.mouse !== false, names: s.names !== false, shake: s.shake !== false };
}
const STAT_KEYS = ['games', 'classic', 'royale', 'eaten', 'kills', 'cars', 'trees', 'bld', 'coins', 'top3', 'time', 'firsts'];
function cleanMissions(m) {
    m = obj(m) || {};
    const list = Array.isArray(m.list) ? m.list.filter((q) => obj(q) && KINDS[q.k]).slice(0, 3).map((q) => ({ k: q.k, n: int(q.n, 1e6), p: int(q.p, 1e7), r: int(q.r, 1e4), done: !!q.done })) : [];
    return { day: typeof m.day === 'string' ? m.day : '', list, chest: !!m.chest };
}
function cleanSave(d) {
    const owned = cleanOwned(d.owned), st = obj(d.stats) || {}, best = obj(d.best) || {};
    return {
        v: VERSION, coins: int(d.coins), owned, eq: cleanEquip(d.eq, owned),
        best: { score: int(best.score, 1e9), lvl: int(best.lvl, 99), kills: int(best.kills, 99) }, wins: int(d.wins, 1e6),
        stats: Object.fromEntries(STAT_KEYS.map((k) => [k, int(st[k])])),
        mis: cleanMissions(d.mis), chests: int(d.chests, 1e5), set: cleanSettings(d.set),
        pid: typeof d.pid === 'string' && d.pid ? d.pid.slice(0, 32) : (Math.random().toString(36).slice(2, 12) + Date.now().toString(36)).slice(0, 32),
        todo: { classic: int(d.todo && d.todo.classic, 1e9), royale: int(d.todo && d.todo.royale, 1e6) }, lastCity: typeof d.lastCity === 'string' ? d.lastCity : '',
    };
}

let seen = { coins: 0, wins: 0 };
export function load() {
    let raw = null, bak = null;
    try { raw = localStorage.getItem(KEY); bak = localStorage.getItem(BACKUP); } catch { return cleanSave({}); }
    let d = raw === null ? null : parse(raw);
    try { if (d) localStorage.setItem(BACKUP, raw); else if (raw !== null) localStorage.setItem(CORRUPT, raw); } catch { /* plein */ }
    const ok = !!d;
    d = d || (bak && parse(bak)) || {};
    const s = cleanSave(d);
    seen = ok ? { coins: s.coins, wins: s.wins } : { coins: 0, wins: 0 };
    if (!ok && bak) seen = { coins: s.coins, wins: s.wins };
    return s;
}
// Fusionne avec le disque (autre onglet) avant d'écrire : un état vide n'écrase jamais une sauvegarde valide.
export function save(S) {
    let d = null;
    try { d = parse(localStorage.getItem(KEY)); } catch { return false; }
    if (d) {
        const D = cleanSave(d);
        S.coins = Math.max(0, D.coins + S.coins - seen.coins);
        S.wins = Math.max(0, D.wins + S.wins - seen.wins);
        S.owned = [...new Set([...D.owned, ...S.owned])];
        for (const k of ['score', 'lvl', 'kills']) S.best[k] = Math.max(S.best[k], D.best[k]);
        for (const k of STAT_KEYS) S.stats[k] = Math.max(S.stats[k], D.stats[k]);
        S.chests = Math.max(S.chests, D.chests);
        if (D.mis.day === S.mis.day && D.mis.day) S.mis.list.forEach((q, i) => { const o = D.mis.list[i]; if (o && o.k === q.k) { q.p = Math.max(q.p, o.p); q.done = q.done || o.done; } }), S.mis.chest = S.mis.chest || D.mis.chest;
    }
    try { localStorage.setItem(KEY, JSON.stringify({ ...S, v: VERSION })); } catch { return false; }
    seen = { coins: S.coins, wins: S.wins };
    return true;
}

/* ---------- Missions quotidiennes ---------- */
const nb = (n) => n.toLocaleString('fr-CH').replace(/[’']/g, '\u00a0');
export const KINDS = {
    eat: { n: [150, 300, 500], t: (n) => `Absorbe ${nb(n)} objets`, i: 'eat' },
    lvl: { n: [7, 9, 11], run: 1, t: (n) => `Atteins le niveau ${n} en une partie`, i: 'lvl' },
    classic: { n: [2, 3, 5], t: (n) => `Termine ${n} parties Classique`, i: 'clock' },
    royale: { n: [1, 2, 3], t: (n) => `Termine ${n} Battle Royale`, i: 'crown' },
    kills: { n: [2, 4, 7], t: (n) => `Avale ${n} adversaire${n > 1 ? 's' : ''}`, i: 'kill' },
    top3: { n: [1, 2, 3], t: (n) => `Termine ${n} partie${n > 1 ? 's' : ''} dans le Top 3`, i: 'podium' },
    brwin: { n: [1], t: () => 'Gagne une Battle Royale', i: 'crown' },
    cars: { n: [25, 50, 90], t: (n) => `Absorbe ${n} voitures`, i: 'car' },
    trees: { n: [20, 40, 70], t: (n) => `Absorbe ${n} arbres`, i: 'tree' },
    bld: { n: [2, 5, 10], t: (n) => `Absorbe ${n} bâtiment${n > 1 ? 's' : ''}`, i: 'bld' },
    score: { n: [20000, 40000, 70000], run: 1, t: (n) => `Marque ${nb(n)} points en une partie Classique`, i: 'star' },
    first: { n: [1, 2], t: (n) => n > 1 ? `Termine 1er en Classique ${n} fois` : 'Termine 1er en Classique', i: 'podium' },
};
export const PRIZE = [60, 100, 160];
export const CHEST_COINS = 250;
function seeded(s) { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; }
export function refreshMissions(S) {
    const d = today();
    if (S.mis.day === d && S.mis.list.length === 3) return false;
    const R = seeded('void-' + d), keys = Object.keys(KINDS), pick = [];
    while (pick.length < 3) { const k = keys[(R() * keys.length) | 0]; if (!pick.includes(k) && !(k === 'brwin' && pick.includes('royale'))) pick.push(k); }
    S.mis = { day: d, chest: false, list: pick.map((k) => { const K = KINDS[k], t = Math.min(K.n.length - 1, (R() * K.n.length) | 0); return { k, n: K.n[t], p: 0, r: PRIZE[Math.min(2, t + (K.n.length === 1 ? 2 : 0))], done: false }; }) };
    return true;
}
function missions(S, add, runv, out) {
    for (const q of S.mis.list) {
        if (q.done) continue;
        if (KINDS[q.k].run) q.p = Math.max(q.p, runv[q.k] || 0); else q.p += add[q.k] || 0;
        if (q.p >= q.n) { q.p = q.n; q.done = true; S.coins += q.r; out.coins += q.r; out.done.push(q); }
    }
    if (!S.mis.chest && S.mis.list.length && S.mis.list.every((q) => q.done)) {
        S.mis.chest = true; S.chests++;
        const id = MISSION_POOL.find((i) => !S.owned.includes(i));
        if (id) { S.owned.push(id); out.chest = { item: ITEM[id] }; } else { S.coins += CHEST_COINS; out.coins += CHEST_COINS; out.chest = { coins: CHEST_COINS }; }
    }
}
export const missionText = (q) => KINDS[q.k].t(q.n);
export const missionIcon = (q) => KINDS[q.k].i;

/* ---------- Partie en cours : tout est crédité au fil de l'eau (F5, onglet fermé, abandon) ---------- */
const PLACE_C = [80, 55, 40, 28, 22, 18, 15, 12, 10, 8, 6, 5, 4], PLACE_R = [160, 95, 70, 52, 40, 32, 26, 21, 17, 13, 10, 8, 6];
const CUM = ['eaten', 'kills', 'cars', 'trees', 'bld'];
export function reward(res, final) {
    const rows = [];
    if (res.mode === 'classic') { rows.push(['Score', Math.floor(res.score / 600)]); if (final) rows.push([`Classement (${res.place}e)`, PLACE_C[res.place - 1] || 0]); }
    else if (final) rows.push([res.place === 1 ? 'Victoire royale' : `Classement (${res.place}e)`, PLACE_R[res.place - 1] || 0]);
    rows.push([`Niveau ${res.lvl}`, res.lvl * (res.mode === 'classic' ? 4 : 3)]);
    if (res.kills) rows.push([`Éliminations (${res.kills})`, res.kills * (res.mode === 'classic' ? 10 : 15)]);
    return { rows, total: rows.reduce((a, r) => a + r[1], 0) };
}
export const newRun = (S) => ({ coins: 0, d: {}, mis: [], chest: null, prev: { ...S.best }, final: false });
export function settle(S, run, res, final) {
    if (run.final) return null;
    refreshMissions(S);
    const st = S.stats, dl = {};
    for (const k of CUM) { const v = res[k] || 0; dl[k] = Math.max(0, v - (run.d[k] || 0)); run.d[k] = Math.max(v, run.d[k] || 0); st[k] += dl[k]; }
    const tm = Math.round(res.time); st.time += Math.max(0, tm - (run.d.time || 0)); run.d.time = Math.max(tm, run.d.time || 0);
    if (res.mode === 'classic') S.best.score = Math.max(S.best.score, res.score);
    S.best.lvl = Math.max(S.best.lvl, res.lvl); S.best.kills = Math.max(S.best.kills, res.kills);
    const r = reward(res, final), gain = Math.max(0, r.total - run.coins);
    S.coins += gain; st.coins += gain; run.coins += gain;
    const win = final && res.mode === 'royale' && res.place === 1;
    const add = { eat: dl.eaten, kills: dl.kills, cars: dl.cars, trees: dl.trees, bld: dl.bld };
    if (final) Object.assign(add, { classic: res.mode === 'classic' ? 1 : 0, royale: res.mode === 'royale' ? 1 : 0, top3: res.place <= 3 ? 1 : 0, brwin: win ? 1 : 0, first: res.mode === 'classic' && res.place === 1 ? 1 : 0 });
    const out = { done: [], coins: 0, chest: null, r };
    missions(S, add, { lvl: res.lvl, score: res.mode === 'classic' ? res.score : 0 }, out);
    run.mis.push(...out.done); if (out.chest) run.chest = out.chest;
    if (final) { run.final = true; st.games++; st[res.mode]++; if (res.place <= 3) st.top3++; if (res.mode === 'classic' && res.place === 1) st.firsts++; if (win) S.wins++; }
    return out;
}
