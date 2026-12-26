// NeuroDrive – storage.js : IndexedDB (pilotes, populations, records, profil) et localStorage « neurodrive » (préférences légères). Ne dépend d'aucune page.
import { VERSION, TRACKS, TRACK_IDS, FIRST_TRACK, V1_TRACK, VEHICLES, STARTER, PARTS, STOCK, cleanLevels, cleanSetup, cleanRotation, unlockedBy, RAY_SETS, HIDDEN_SETS, PROFILES, POPULATIONS, layersFor } from './core/config.js';
import { Brain, weightCount, packWeights, unpackWeights } from './core/brain.js';

const DB = 'neurodrive', DB_VERSION = 2, STORES = ['pilots', 'states', 'hof', 'kv', 'evals'], LS = 'neurodrive';
export const HISTORY_MAX = 360, HOF_MAX = 60, SLOTS_FREE = 8, SLOTS_MAX = 24, FILE_MAX = 6e6, BENCH_MAX = 20, LEDGER_MAX = 60;
const obj = (o) => !!o && typeof o === 'object' && !Array.isArray(o), num = (v, d = 0, a = 0, b = 1e15) => (Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d), str = (v, d, n) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, n) : d);
const color = (v, d) => (/^#[0-9a-f]{6}$/i.test(v) ? v : d), pick = (v, set, d) => (set.includes(v) ? v : d), flags = (o) => { const r = {}; if (obj(o)) for (const [k, v] of Object.entries(o)) if (/^[\w-]{1,40}$/.test(k) && v > 0) r[k] = v; return r; };
export const uid = () => Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);

/* ─── Préférences (localStorage) ─── */
/** Téléphone ou tablette à peu de cœurs : réglages de départ plus légers. */
export const WEAK = typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1 && (navigator.hardwareConcurrency || 4) <= 4;
export const PREFS = {
    v: 1, lang: 'auto', quality: 'auto', particles: true, shadows: true, skids: true, decor: true, sensors: false, trails: true, vectors: false, gates: false, ghost: true,
    speed: 2, population: WEAK ? 20 : 50, profile: 'balanced', maxTime: 0, laps: 0, auto: true, pauseRecord: false, background: true, notify: true, telemetry: true, net: false, netLevel: 'simple', stats: false, expert: false, debug: false,
    tutorial: false, view: '', pilot: '', camera: 'full', benchLaps: 3, benchStarts: 5,
};
export const prefs = {
    read() {
        const o = { ...PREFS };
        try { const d = JSON.parse(localStorage.getItem(LS) || 'null'); if (obj(d)) for (const k in PREFS) if (typeof d[k] === typeof PREFS[k]) o[k] = d[k]; } catch { /* illisible : valeurs par défaut */ }
        if (!['auto', 'FR', 'EN'].includes(o.lang)) o.lang = 'auto'; if (!['auto', 'low', 'medium', 'high'].includes(o.quality)) o.quality = 'auto'; if (!POPULATIONS.includes(o.population)) o.population = 50; if (!PROFILES[o.profile]) o.profile = 'balanced';
        return o;
    },
    patch(p) { const o = { ...this.read(), ...p }; try { localStorage.setItem(LS, JSON.stringify(o)); return true; } catch { return false; } },
};

/* ─── Valeurs par défaut et validation ─── */
export const STAT_KEYS = ['playTime', 'trainTime', 'simTime', 'pilots', 'gens', 'cars', 'brains', 'laps', 'hits', 'dist', 'earned', 'spent'];
export function newProfile() {
    return {
        k: 'profile', v: VERSION.data, rev: 0, credits: 0, slots: SLOTS_FREE, vehicle: STARTER, track: FIRST_TRACK, cars: Object.fromEntries(Object.keys(VEHICLES).map((id) => [id, newCar(id)])), stats: Object.fromEntries(STAT_KEYS.map((s) => [s, 0])),
        gates: {}, bestLap: {}, valid: {}, open: {}, byTrack: {}, records: {}, ach: {}, goals: {}, used: {}, caps: {}, ledger: [],
    };
}
/** own : date d'achat (0 = pas encore achetée) ; owned : niveaux achetés ; levels et setup : ce qui est monté. */
const newCar = (id) => ({ name: VEHICLES[id].name, main: VEHICLES[id].main, second: id === 'endurance' ? '#1d6fd1' : '#f3f7fa', number: 7, own: id === STARTER ? 1 : 0, owned: STOCK(), levels: STOCK(), setup: cleanSetup() });
export const isOpen = (p, id) => !!TRACKS[id] && (!!p.open[id] || unlockedBy(p.valid, id));
/** Conversion d'un profil de la première version : un seul circuit (Synapse Ring), une seule voiture. Tout reste rattaché à ce circuit ; rien n'est effacé. */
function fromV1(d) {
    const s = obj(d.stats) ? d.stats : {}, goals = {}; for (const [k, v] of Object.entries(obj(d.goals) ? d.goals : {})) goals[/^(half|lap|bronze|silver|gold|platinum|neuro)$/.test(k) ? k + '@' + V1_TRACK : k] = v;
    const c = obj(d.cars) && obj(d.cars[STARTER]) ? { ...d.cars[STARTER] } : null; if (c && c.name === 'ND-01 Axon') c.name = VEHICLES[STARTER].name;
    return { ...d, v: 2, goals, slots: num(d.slots, 4) + SLOTS_FREE - 4, cars: c ? { [STARTER]: c } : {}, valid: { [V1_TRACK]: num(s.laps) }, open: { [V1_TRACK]: Date.now() }, byTrack: { [V1_TRACK]: { gens: num(s.gens), laps: num(s.laps), fit: 0 } }, news: true };
}
/** Remet un profil lu dans un format sûr. Les futures versions se convertissent ici, champ par champ, sans rien effacer. */
export function cleanProfile(d) {
    const p = newProfile(); if (!obj(d)) return p; if (!(d.v >= 2)) d = fromV1(d);
    p.rev = num(d.rev); p.credits = Math.floor(num(d.credits)); p.slots = Math.floor(num(d.slots, SLOTS_FREE, SLOTS_FREE, SLOTS_MAX));
    for (const id in VEHICLES) { const c = obj(d.cars) && obj(d.cars[id]) ? d.cars[id] : null; if (!c) continue; const o = p.cars[id]; o.name = str(c.name, o.name, 18); o.main = color(c.main, o.main); o.second = color(c.second, o.second); o.number = Math.floor(num(c.number, 7, 0, 999)); if (id !== STARTER) o.own = num(c.own); o.owned = cleanLevels(c.owned); o.levels = cleanLevels(c.levels); o.setup = cleanSetup(c.setup); for (const k of PARTS) o.levels[k] = Math.min(o.levels[k], o.owned[k]); }
    p.vehicle = pick(d.vehicle, Object.keys(VEHICLES).filter((id) => p.cars[id].own), STARTER);
    for (const k of STAT_KEYS) p.stats[k] = num(obj(d.stats) && d.stats[k]);
    p.ach = flags(d.ach); p.used = flags(d.used); if (obj(d.goals)) for (const [k, v] of Object.entries(d.goals)) if (/^[\w@-]{1,40}$/.test(k) && v > 0) p.goals[k] = v;
    for (const t of TRACK_IDS) {
        if (obj(d.gates) && d.gates[t] > 0) p.gates[t] = Math.floor(num(d.gates[t])); if (obj(d.bestLap) && d.bestLap[t] > 0) p.bestLap[t] = d.bestLap[t]; if (obj(d.valid) && d.valid[t] > 0) p.valid[t] = Math.floor(num(d.valid[t])); if (obj(d.open) && d.open[t] > 0) p.open[t] = d.open[t];
        const b = obj(d.byTrack) && d.byTrack[t]; if (obj(b)) p.byTrack[t] = { gens: num(b.gens), laps: num(b.laps), fit: num(b.fit) }; const c = obj(d.caps) && d.caps[t]; if (c > 0) p.caps[t] = num(c);
    }
    p.track = pick(d.track, TRACK_IDS.filter((t) => isOpen(p, t)), FIRST_TRACK);
    if (obj(d.records)) for (const [k, r] of Object.entries(d.records)) if (obj(r) && r.lap > 0) p.records[k] = r;
    if (Array.isArray(d.ledger)) p.ledger = d.ledger.filter((r) => Array.isArray(r) && r.length === 4 && Number.isFinite(r[0]) && typeof r[1] === 'string' && Number.isFinite(r[3])).slice(-LEDGER_MAX);
    if (typeof d.pid === 'string') p.pid = d.pid.slice(0, 40); if (d.news) p.news = true;
    return p;
}
export const PILOT_STATS = ['gens', 'cars', 'laps', 'done', 'hits', 'dist', 'simTime', 'realTime', 'bestFit', 'bestLap', 'bestLapGen', 'avgFit', 'diversity', 'rate', 'gates', 'reach'];
/** Un pilote est une branche d'entraînement : une population, un circuit (ou une rotation), une voiture. parent : { id, name, gen, track, kind } ; laps et skills : meilleurs tours et évaluations par circuit. */
export function newPilot(o) {
    const t = Date.now(), rotation = cleanRotation(o.rotation);
    return { id: uid(), v: VERSION.data, name: o.name, created: t, updated: t, seed: o.seed >>> 0, rays: o.rays, hidden: o.hidden, track: rotation ? rotation.ids[0] : o.track, rotation, vehicle: o.vehicle, levels: cleanLevels(o.levels), setup: cleanSetup(o.setup), profile: o.profile, population: o.population, tune: null, gen: 1, phase: 1, stats: Object.fromEntries(PILOT_STATS.map((s) => [s, 0])), history: [], marks: {}, laps: {}, skills: {}, best: null, genBest: null, parent: o.parent || null };
}
export const tracksOf = (p) => (p.rotation ? p.rotation.ids : [p.track]);
const cleanEntry = (e) => { if (!obj(e)) return null; try { Brain.fromJSON(e.brain); } catch { return null; } return { ...e, fit: num(e.fit), lap: num(e.lap), gen: Math.floor(num(e.gen)), laps: Math.floor(num(e.laps)), ...(e.setup ? { setup: cleanSetup(e.setup) } : {}) }; };
/** Résultat d'évaluation : uniquement des nombres connus, plus la configuration. */
const RESULT = ['score', 'progress', 'control', 'speed', 'laps', 'lapsMax', 'full', 'starts', 'gates', 'gatesMax', 'lap', 'mean', 'spread', 'hits', 'off', 'gen', 'at', 'physics'];
export function cleanResult(r) { if (!obj(r) || !Number.isFinite(r.score)) return null; const o = {}; for (const k of RESULT) o[k] = num(r[k]); if (typeof r.config === 'string') o.config = r.config.slice(0, 120); return o; }
export function cleanPilot(d) {
    if (!obj(d) || typeof d.id !== 'string' || !d.id) return null;
    if (!RAY_SETS[d.rays] || !HIDDEN_SETS[d.hidden]) return null;
    const old = !(d.v >= 2), track = pick(d.track, TRACK_IDS, old ? V1_TRACK : FIRST_TRACK), par = d.parent;
    const p = newPilot({ name: str(d.name, 'Pilote', 20), seed: num(d.seed, 1), rays: +d.rays, hidden: d.hidden, track, rotation: d.rotation, vehicle: pick(d.vehicle, Object.keys(VEHICLES), STARTER), levels: d.levels, setup: d.setup, profile: pick(d.profile, Object.keys(PROFILES), 'balanced'), population: pick(d.population, POPULATIONS, 50), parent: obj(par) ? { name: str(par.name, '?', 20), gen: num(par.gen), id: str(par.id, '', 40), track: pick(par.track, TRACK_IDS, old ? V1_TRACK : ''), kind: pick(par.kind, ['branch', 'transfer', 'import'], 'branch') } : null });
    p.id = d.id; p.created = num(d.created, p.created); p.updated = num(d.updated, p.updated); p.gen = Math.floor(num(d.gen, 1, 1)); p.phase = Math.floor(num(d.phase, 1, 1, 5));
    for (const k of PILOT_STATS) p.stats[k] = num(obj(d.stats) && d.stats[k]);
    if (Array.isArray(d.history)) p.history = d.history.filter((r) => Array.isArray(r) && r.length >= 9 && r.every(Number.isFinite)).slice(-HISTORY_MAX - 40);
    if (obj(d.marks)) for (const [k, r] of Object.entries(d.marks)) if (obj(r) && r.lap > 0) p.marks[k] = r;
    for (const t of TRACK_IDS) { if (obj(d.laps) && d.laps[t] > 0) p.laps[t] = d.laps[t]; const s = obj(d.skills) && d.skills[t]; if (obj(s)) { const now = cleanResult(s.now), ref = cleanResult(s.ref); if (now || ref) p.skills[t] = { ref, now }; } }
    if (old && p.stats.bestLap) p.laps[track] = p.stats.bestLap;
    if (obj(d.tune)) { const t = {}; if (Number.isFinite(d.tune.rate)) t.rate = num(d.tune.rate, .25, .01, .6); if (Number.isFinite(d.tune.power)) t.power = num(d.tune.power, .12, .01, .6); if (Object.keys(t).length) p.tune = t; }
    p.best = cleanEntry(d.best); p.genBest = cleanEntry(d.genBest); return p;
}
export function cleanBench(d) {
    if (!obj(d) || typeof d.id !== 'string' || !Array.isArray(d.rows)) return null;
    const rows = d.rows.map((q) => { const r = obj(q) && cleanResult(q.r); return r && TRACKS[q.track] && VEHICLES[q.vehicle] ? { track: q.track, vehicle: q.vehicle, levels: cleanLevels(q.levels), setup: cleanSetup(q.setup), name: str(q.name, '?', 40), gen: num(q.gen), src: str(q.src, '', 160), r } : null; }).filter(Boolean).slice(0, 200);
    return rows.length ? { id: d.id, at: num(d.at), laps: num(d.laps, 1), starts: num(d.starts, 1), physics: num(d.physics, 1), rows } : null;
}
function cleanHof(d) { const e = cleanEntry(d); if (!e || typeof d.id !== 'string' || !TRACKS[d.track] || !VEHICLES[d.vehicle]) return null; e.levels = cleanLevels(d.levels); e.setup = cleanSetup(d.setup); e.locked = !!d.locked; if (e.replay && (typeof e.replay.data !== 'string' || !(e.replay.every > 0) || !Array.isArray(e.replay.splits))) e.replay = null; return e; }
/** Vérifie une population sauvegardée avant de la confier au moteur. */
export function validState(s, pilot) {
    if (!obj(s) || !(s.weights instanceof Float32Array) || !Array.isArray(s.layers)) return false;
    if (s.layers.join() !== layersFor(pilot.rays, pilot.hidden).join() || !(s.count > 0) || s.weights.length !== weightCount(s.layers) * s.count || !Array.isArray(s.ids) || s.ids.length !== s.count || !Array.isArray(s.rng) || s.rng.length !== 4) return false;
    for (const v of s.weights) if (!Number.isFinite(v)) return false;
    return true;
}

/** Ajoute un cerveau à une population sauvegardée, à la place de sa dernière voiture. Les autres cerveaux ne bougent pas ; la génération en cours recommence. Dimensions déjà vérifiées par l'appelant. */
export function inject(state, weights) {
    const s = structuredClone(state), m = weightCount(s.layers); if (weights.length !== m) throw new Error('net-size');
    s.weights.set(weights, (s.count - 1) * m); s.ids[s.count - 1] = s.nextId++; s.from[s.count - 1] = 'transfer'; s.parents[s.count - 1] = []; s.step = 0; s.heat = 0; return s;
}

/* ─── Base ─── */
const wait = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
export class Store {
    constructor() { this.db = null; this.memory = null; this.issue = null; }
    /** Ouvre la base. En cas d'échec, le jeu reste utilisable en mémoire et `issue` explique pourquoi. */
    async open() {
        try {
            if (!globalThis.indexedDB) throw new Error('absent');
            this.db = await new Promise((ok, no) => {
                const r = indexedDB.open(DB, DB_VERSION), late = setTimeout(() => no(new Error('timeout')), 6000);
                r.onupgradeneeded = () => { for (const s of STORES) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s, { keyPath: s === 'kv' ? 'k' : 'id' }); };
                r.onsuccess = () => { clearTimeout(late); ok(r.result); }; r.onerror = () => { clearTimeout(late); no(r.error); };
            });
            this.db.onversionchange = () => this.db.close();
        } catch (e) { this.issue = 'unavailable'; this.memory = Object.fromEntries(STORES.map((s) => [s, new Map()])); console.warn('NeuroDrive : IndexedDB indisponible', e); }
        return this;
    }
    async all(store) { if (this.memory) return [...this.memory[store].values()]; return wait(this.db.transaction(store).objectStore(store).getAll()); }
    async get(store, key) { if (this.memory) return this.memory[store].get(key); return wait(this.db.transaction(store).objectStore(store).get(key)); }
    /**
     * Écrit tout dans une seule transaction : soit l'ensemble est enregistré, soit rien ne change.
     * ops : { put: { store: [objets] }, del: { store: [clés] } } ; sync(profilEnBase) permet de fusionner avec un autre onglet avant l'écriture du profil.
     */
    async write(ops, sync) {
        for (const s in ops.put || {}) for (const o of ops.put[s]) if (!obj(o) || !(s === 'kv' ? o.k : o.id)) throw new Error('empty-write');
        const latest = (d) => (d && !(d.v >= 2) ? cleanProfile(d) : d);
        if (this.memory) { const cur = this.memory.kv.get('profile'); const p = sync && sync(latest(cur)); if (p) this.memory.kv.set('profile', p); for (const s in ops.put || {}) for (const o of ops.put[s]) this.memory[s].set(s === 'kv' ? o.k : o.id, o); for (const s in ops.del || {}) for (const k of ops.del[s]) this.memory[s].delete(k); return; }
        const names = new Set([...Object.keys(ops.put || {}), ...Object.keys(ops.del || {})]); if (sync) names.add('kv');
        return new Promise((ok, no) => {
            let tx; try { tx = this.db.transaction([...names], 'readwrite'); } catch (e) { no(e); return; }
            tx.oncomplete = () => ok(); tx.onabort = () => no(tx.error || new Error('abort')); tx.onerror = () => { };
            const rest = () => { for (const s in ops.put || {}) for (const o of ops.put[s]) tx.objectStore(s).put(o); for (const s in ops.del || {}) for (const k of ops.del[s]) tx.objectStore(s).delete(k); };
            if (!sync) { rest(); return; }
            const r = tx.objectStore('kv').get('profile'); r.onsuccess = () => { try { const p = sync(latest(r.result)); if (p) tx.objectStore('kv').put(p); rest(); } catch (e) { tx.abort(); no(e); } };
        });
    }
    /** Charge tout sauf les populations. Un enregistrement illisible est copié en quarantaine, jamais effacé. */
    async load() {
        const [raw, pilots, hof, evals] = await Promise.all([this.get('kv', 'profile'), this.all('pilots'), this.all('hof'), this.all('evals')]);
        const quarantine = [], good = (list, fn) => list.map((d) => { const c = fn(d); if (!c) quarantine.push({ k: 'bad:' + (d && d.id || uid()), at: Date.now(), data: d }); return c; }).filter(Boolean);
        let profile;
        if (raw && (!obj(raw) || !obj(raw.stats))) { quarantine.push({ k: 'bad:profile', at: Date.now(), data: raw }); profile = cleanProfile(await this.get('kv', 'profile:bak')); this.repaired = true; } else profile = cleanProfile(raw);
        const out = { profile, pilots: good(pilots, cleanPilot).sort((a, b) => a.created - b.created), hof: good(hof, cleanHof).sort((a, b) => b.at - a.at), evals: good(evals, cleanBench).sort((a, b) => b.at - a.at), fresh: !raw && !pilots.length };
        /* Première ouverture après la version 1 : l'original est archivé tel quel, puis le profil converti est enregistré. */
        this.migrated = !!raw && obj(raw.stats) && !(raw.v >= 2);
        try { const put = [...quarantine]; if (this.repaired) put.push(profile); if (this.migrated) put.push({ k: 'archive:v1', at: Date.now(), data: structuredClone(raw), pilots: pilots.map((p) => ({ id: p.id, name: p.name, track: p.track })) }, profile); if (raw && !this.repaired) put.push({ ...structuredClone(raw), k: 'profile:bak' }); if (put.length) await this.write({ put: { kv: put, ...(this.migrated ? { pilots: out.pilots, hof: out.hof } : {}) } }); } catch { /* la copie de secours n'est pas indispensable */ }
        this.damaged = quarantine.length; return out;
    }
    /** Population d'un pilote : dernière sauvegarde valide, sinon copie précédente. */
    async state(pilot) { for (const k of [pilot.id, pilot.id + ':bak']) { const s = await this.get('states', k); if (validState(s, pilot)) return { state: s, backup: k !== pilot.id }; } return { state: null, backup: false }; }
    async usage() { try { const e = await navigator.storage.estimate(); return { used: e.usage || 0, quota: e.quota || 0, persistent: await navigator.storage.persisted() }; } catch { return null; } }
    persist() { try { return navigator.storage.persist(); } catch { return Promise.resolve(false); } }
}
/** Empêche deux onglets d'entraîner le même pilote. Renvoie une fonction de libération, ou null si le pilote est déjà pris. */
export function lockPilot(id) {
    if (!navigator.locks) return Promise.resolve(() => { });
    return new Promise((ok) => { navigator.locks.request('neurodrive:' + id, { ifAvailable: true }, (l) => (l ? new Promise((free) => ok(free)) : ok(null))).catch(() => ok(() => { })); });
}
/** Ajoute une génération à l'historique ; au-delà de la limite, les points les plus anciens sont regroupés deux par deux. */
export function pushHistory(h, r) {
    h.push(r); if (h.length <= HISTORY_MAX) return h;
    const half = Math.floor(h.length / 2), out = [], m = (a, b) => (a + b) / 2;
    for (let i = 0; i < half - 1; i += 2) { const a = h[i], b = h[i + 1]; out.push([b[0], Math.max(a[1], b[1]), m(a[2], b[2]), a[3] && b[3] ? Math.min(a[3], b[3]) : a[3] || b[3], m(a[4], b[4]), m(a[5], b[5]), m(a[6], b[6]), m(a[7], b[7]), b[8]].map((v) => +v.toFixed(3))); }
    return out.concat(h.slice(half - half % 2));
}

/* ─── Export et import ─── */
const FORMAT = 'neurodrive', b64State = (s) => ({ ...s, weights: packWeights(s.weights), best: s.best ? { ...s.best, w: packWeights(s.best.w) } : null });
export function exportPilot(pilot, state, records) { return { format: FORMAT, kind: 'pilot', version: VERSION.data, physics: VERSION.physics, net: VERSION.net, date: new Date().toISOString(), pilot, state: state ? b64State(state) : null, records: records || [] }; }
export function exportBrain(entry, pilot) { return { format: FORMAT, kind: 'brain', version: VERSION.data, physics: entry.physics || VERSION.physics, net: VERSION.net, date: new Date().toISOString(), rays: pilot.rays, hidden: pilot.hidden, name: pilot.name, entry }; }
export function exportAll(data, states) { return { format: FORMAT, kind: 'full', version: VERSION.data, physics: VERSION.physics, net: VERSION.net, date: new Date().toISOString(), profile: data.profile, pilots: data.pilots, hof: data.hof, evals: data.evals || [], states: states.map(b64State) }; }
export function download(name, data) {
    const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' })), a = document.createElement('a');
    a.href = url; a.download = name.replace(/[^\p{L}\p{N}._ -]/gu, '').trim().replace(/\s+/g, '-') + '.neurodrive.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
}
const fail = (code) => { const e = new Error(code); e.code = code; throw e; };
function readState(raw, pilot) {
    if (!raw) return null;
    let s; try { s = { ...raw, weights: unpackWeights(raw.weights), best: raw.best ? { ...raw.best, w: unpackWeights(raw.best.w) } : null }; } catch { fail('weights'); }
    if (!validState(s, pilot)) fail('weights');
    if (s.best && s.best.w.length !== weightCount(s.layers)) fail('weights');
    return { ...s, id: pilot.id };
}
/**
 * Lit un fichier importé. Rien n'est écrit ici : le contenu est entièrement vérifié puis rendu à la page, qui demande au joueur quoi en faire.
 * Erreurs possibles : size, json, format, version, content, network, weights.
 */
export function parseImport(text) {
    if (typeof text !== 'string' || !text.length || text.length > FILE_MAX * 4) fail('size');
    let d; try { d = JSON.parse(text); } catch { fail('json'); }
    if (!obj(d) || d.format !== FORMAT || !['pilot', 'brain', 'full'].includes(d.kind)) fail('format');
    if (!(d.version >= 1) || d.version > VERSION.data || d.net !== VERSION.net) fail('version');
    const old = d.physics !== VERSION.physics;
    if (d.kind === 'pilot') {
        if (text.length > FILE_MAX) fail('size');
        const pilot = cleanPilot(d.pilot); if (!pilot) fail('content'); if (d.pilot.best && !pilot.best) fail('network');
        return { kind: 'pilot', pilot, state: readState(d.state, pilot), records: (Array.isArray(d.records) ? d.records : []).map(cleanHof).filter(Boolean).slice(0, 20), old };
    }
    if (d.kind === 'brain') {
        if (!RAY_SETS[d.rays] || !HIDDEN_SETS[d.hidden]) fail('network');
        const entry = cleanEntry(d.entry); if (!entry || entry.brain.layers.join() !== layersFor(+d.rays, d.hidden).join()) fail('network');
        return { kind: 'brain', name: str(d.name, 'Import', 20), rays: +d.rays, hidden: d.hidden, entry: { ...entry, levels: cleanLevels(entry.levels), setup: cleanSetup(entry.setup) }, old };
    }
    if (!Array.isArray(d.pilots) || !obj(d.profile)) fail('content');
    const pilots = d.pilots.map((p) => cleanPilot(p) || fail('content')).slice(0, 40), ids = new Map(pilots.map((p) => [p.id, p]));
    const states = (Array.isArray(d.states) ? d.states : []).filter((s) => obj(s) && ids.has(s.id)).map((s) => readState(s, ids.get(s.id)));
    return { kind: 'full', profile: cleanProfile(d.profile), pilots, states, hof: (Array.isArray(d.hof) ? d.hof : []).map(cleanHof).filter(Boolean), evals: (Array.isArray(d.evals) ? d.evals : []).map(cleanBench).filter(Boolean).slice(0, BENCH_MAX), old, date: str(d.date, '', 30) };
}

