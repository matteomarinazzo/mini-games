// NeuroDrive – progress.js : NeuroCrédits, déblocages, objectifs, succès et statistiques. Chaque gain est unique ou borné, donc indépendant de la vitesse de simulation.
import { TRACKS, TRACK_IDS, MAIN_TRACKS, VEHICLES, VEHICLE_IDS, STARTER, PRICES, PARTS, MAX_LEVEL, isStock, configId } from './core/config.js';
import { pushHistory, isOpen, SLOTS_FREE, SLOTS_MAX, LEDGER_MAX } from './storage.js';

export const GATE_REWARD = 6;
/** Poids des primes selon la difficulté du circuit (1 à 5), et plafond par circuit des primes de record personnel. */
const WEIGHT = [0, .35, .6, .85, 1.1, 1.4], PERSONAL_MAX = 300;
export const worth = (nc, track) => Math.round(nc * WEIGHT[TRACKS[track].level] / 10) * 10;

/** Objectifs propres à chaque circuit, payés une seule fois par circuit. */
export const MEDALS = ['bronze', 'silver', 'gold', 'platinum', 'neuro'];
export const TRACK_GOALS = [
    { id: 'half', nc: 50, ok: (c) => c.h.reach >= .5 }, { id: 'lap', nc: 200, ok: (c) => c.h.laps > 0 },
    ...[['bronze', 100], ['silver', 180], ['gold', 380], ['platinum', 900], ['neuro', 1900]].map(([id, nc]) => ({ id, nc, ok: (c) => c.profile.bestLap[c.track] > 0 && c.profile.bestLap[c.track] <= TRACKS[c.track].targets[id] })),
];
const stat = (k, n) => (c) => c.profile.stats[k] >= n, hard = (c) => TRACKS[c.track].level >= 3;
/** Objectifs généraux : payés une seule fois, sur n'importe quel circuit. */
export const GOALS = [
    { id: 'five', nc: 80, ok: (c) => c.h.done >= 5 },
    { id: 'rate50', nc: 250, ok: (c) => c.g.n >= 20 && c.h.done * 2 >= c.g.n },
    { id: 'clean', nc: 150, ok: (c) => c.h.clean > 0 },
    { id: 'streak3', nc: 500, ok: (c) => c.h.streak >= 3 && hard(c) },
    { id: 'stock', nc: 300, ok: (c) => hard(c) && c.h.bestLap > 0 && c.h.bestLap <= TRACKS[c.track].targets.silver && c.vehicle === STARTER && isStock(c) },
    { id: 'compact', nc: 250, ok: (c) => hard(c) && c.h.laps > 0 && c.pilot.hidden === 'compact' },
    { id: 'rays7', nc: 250, ok: (c) => hard(c) && c.h.laps > 0 && c.pilot.rays === 7 },
    { id: 'schools', nc: 500, ok: (c) => ['stable', 'balanced', 'aggressive', 'explore'].every((k) => c.profile.used['lap-' + k]) },
    { id: 'team', nc: 400, ok: (c) => c.profile.used.lapPilots >= 3 },
    { id: 'multi', nc: 600, ok: (c) => c.pilot.rotation && c.pilot.rotation.ids.length >= 3 && c.g.heats.length >= 3 && c.g.done > 0 },
    ...[[10, 20], [25, 30], [50, 50], [100, 90], [250, 220], [500, 400], [1000, 750], [2500, 1200], [5000, 1800]].map(([n, nc]) => ({ id: 'gens', n, nc, ok: stat('gens', n) })),
    ...[[10, 20], [100, 50], [1000, 200], [10000, 600]].map(([n, nc]) => ({ id: 'laps', n, nc, ok: stat('laps', n) })),
].map((g) => ({ ...g, key: g.n ? g.id + '-' + g.n : g.id }));

export const ACHIEVEMENTS = [
    ['create', 20], ['move', 10], ['gate', 10], ['improve', 20], ['gens10', 20], ['gens100', 80], ['firstLap', 60], ['regular', 50], ['noHit', 80], ['better', 40], ['unlock', 60], ['allTracks', 500], ['transfer', 80], ['branch', 60], ['bench', 60], ['versatile', 300], ['engineer', 30], ['garage', 150], ['car2', 100], ['collection', 600], ['speed', 120], ['hall', 20], ['export', 30], ['champion', 400],
].map(([id, nc]) => ({ id, nc }));

/** Mouvement de NeuroCrédits. Les mouvements identiques et rapprochés sont regroupés ; le journal garde les derniers. */
function book(p, kind, id, n) { const l = p.ledger, e = l[l.length - 1], now = Date.now(); if (e && e[1] === kind && e[2] === id && now - e[0] < 6e5) { e[0] = now; e[3] += n; } else l.push([now, kind, id, n]); if (l.length > LEDGER_MAX) l.splice(0, l.length - LEDGER_MAX); }
function give(p, amount, kind, id = '') { const n = Math.max(0, Math.round(amount)); if (n) { p.credits += n; p.stats.earned += n; book(p, kind, id, n); } return n; }
function pay(p, cost, kind, id) { if (!(cost > 0) || p.credits < cost) return false; p.credits -= cost; p.stats.spent += cost; book(p, kind, id, -cost); return true; }

/** Débloque un succès une seule fois. */
export function unlock(p, id, out = []) { const a = ACHIEVEMENTS.find((x) => x.id === id); if (!a || p.ach[id]) return out; p.ach[id] = Date.now(); out.push({ type: 'ach', id, nc: give(p, a.nc, 'ach', id) }); return out; }
export const openTracks = (p) => TRACK_IDS.filter((id) => isOpen(p, id));

/**
 * Applique le bilan d'une génération au profil et au pilote. Fonction pure sur ses arguments : elle peut être rejouée sur un profil relu en base.
 * Une génération compte une manche par circuit (h). Renvoie la liste des gains, dans l'ordre, avec leur motif.
 */
export function applyGeneration(p, pilot, g) {
    const out = [], s = p.stats, q = pilot && pilot.stats, who = pilot || g;
    s.gens++; s.cars += g.n; s.brains += g.n; s.laps += g.laps; s.hits += g.hits; s.dist += g.dist; s.simTime += g.time;
    if (g.moved) unlock(p, 'move', out); if (g.gateMax > 1) unlock(p, 'gate', out); if (g.newBest && g.gen > 1) unlock(p, 'improve', out); if (s.gens >= 10) unlock(p, 'gens10', out); if (s.gens >= 100) unlock(p, 'gens100', out);
    if (g.laps) unlock(p, 'firstLap', out); if (g.multi) unlock(p, 'regular', out); if (g.clean) unlock(p, 'noHit', out);
    for (const h of g.heats) {
        const id = h.track, T = TRACKS[id], b = p.byTrack[id] || (p.byTrack[id] = { gens: 0, laps: 0, fit: 0 }); b.gens++; b.laps += h.laps; b.fit = Math.max(b.fit, h.fit);
        /* Portes découvertes : une prime par porte jamais atteinte, une seule fois par circuit. */
        const seen = Math.min(T.checkpoints, h.gateMax - 1), known = p.gates[id] || 0; if (seen > known) { p.gates[id] = seen; out.push({ type: 'gates', n: seen - known, nc: give(p, (seen - known) * GATE_REWARD, 'gates', id) }); }
        if (h.laps) {
            const before = openTracks(p); p.valid[id] = (p.valid[id] || 0) + h.laps;
            for (const t of openTracks(p)) { if (!before.includes(t)) { out.push({ type: 'track', id: t, nc: 0 }); unlock(p, 'unlock', out); } if (!p.open[t]) p.open[t] = Date.now(); }
            if (MAIN_TRACKS.every((t) => p.valid[t])) unlock(p, 'allTracks', out);
        }
        if (h.bestLap > 0) {
            const prev = p.bestLap[id] || 0, mine = pilot ? pilot.laps[id] || 0 : 0;
            if (!prev || h.bestLap < prev) { p.bestLap[id] = h.bestLap; if (prev) { out.push({ type: 'record', id, nc: give(p, T.prize * Math.log(prev / h.bestLap), 'record', id) }); unlock(p, 'better', out); } }
            else if (mine && h.bestLap < mine) { const nc = Math.min(PERSONAL_MAX - (p.caps[id] || 0), Math.round(T.prize * .2 * Math.log(mine / h.bestLap))); if (nc >= 1) { p.caps[id] = (p.caps[id] || 0) + nc; out.push({ type: 'personal', id, nc: give(p, nc, 'personal', id) }); } }
            if (T.level >= 3) p.used['lap-' + g.profile] = 1; if (pilot && !Object.keys(pilot.laps).length) p.used.lapPilots = (p.used.lapPilots || 0) + 1;
            if (pilot && (!mine || h.bestLap < mine)) pilot.laps[id] = h.bestLap;
        }
        const c = { profile: p, pilot: who, track: id, vehicle: who.vehicle, levels: who.levels, setup: who.setup, g, h };
        for (const o of TRACK_GOALS) { const key = o.id + '@' + id; if (!p.goals[key] && o.ok(c)) { p.goals[key] = Date.now(); out.push({ type: 'goal', id: o.id, track: id, nc: give(p, worth(o.nc, id), 'goal', key) }); } }
        for (const o of GOALS) if (!p.goals[o.key] && o.ok(c)) { p.goals[o.key] = Date.now(); out.push({ type: 'goal', id: o.id, n: o.n, nc: give(p, o.nc, 'goal', o.key) }); }
        if (p.goals['gold@' + id] && T.level >= 3) unlock(p, 'speed', out); if (p.goals['neuro@' + id] && T.level >= 3) unlock(p, 'champion', out);
    }
    if (q) {
        q.gens++; q.cars += g.n; q.laps += g.laps; q.done += g.done; q.hits += g.hits; q.dist += g.dist; q.simTime += g.time; q.avgFit = g.avgFit; q.diversity = g.diversity; q.rate = g.done / g.n; q.gates = Math.max(q.gates, Math.max(0, g.gateMax - 1)); q.reach = Math.max(q.reach, g.reach);
        q.bestFit = Math.max(q.bestFit, g.bestFit); if (g.bestLap && (!q.bestLap || g.bestLap < q.bestLap)) { q.bestLap = g.bestLap; q.bestLapGen = g.gen; }
        pilot.gen = g.gen + 1; pilot.phase = g.phase; pilot.updated = Date.now();
        pilot.history = pushHistory(pilot.history, [g.gen, g.bestFit, g.avgFit, g.bestLap, g.done / g.n, g.laps, g.diversity, g.hits, g.phase].map((v) => +(+v).toFixed(3)));
    }
    return out;
}
/** Record d'une configuration. Renvoie true seulement si l'ancien temps est battu. */
export function applyRecord(p, pilot, r) {
    const id = configId({ ...pilot, track: r.track }), mark = { lap: r.lap, gen: r.gen, fit: r.fit, at: Date.now(), levels: { ...pilot.levels }, setup: { ...pilot.setup }, vehicle: pilot.vehicle, track: r.track }, old = p.records[id], mine = pilot.marks[id];
    if (!old || r.lap < old.lap) p.records[id] = { ...mark, pilot: pilot.id, name: pilot.name };
    if (mine && mine.lap <= r.lap) return false;
    pilot.marks[id] = mark; return true;
}
/** Succès liés à une évaluation terminée : rows = [{ track, r }] pour un même cerveau. */
export function applyEvaluation(p, rows, out = []) { if (rows.filter((q) => q.r.full > 0).length >= 3) unlock(p, 'versatile', out); return out; }

/* ─── Garage ─── */
export const nextPrice = (car, part) => (car.owned[part] >= MAX_LEVEL ? 0 : PRICES[car.owned[part] + 1]);
export function buyUpgrade(p, vehicle, part) {
    const car = p.cars[vehicle], cost = nextPrice(car, part); if (!car.own || !pay(p, cost, 'part', part)) return null;
    car.owned[part]++; car.levels[part] = car.owned[part];
    const out = unlock(p, 'engineer'); if (PARTS.filter((k) => car.owned[k] > 1).length >= 4) unlock(p, 'garage', out); return out;
}
/** Une voiture s'achète après un tour valide sur le circuit demandé. */
export const carReady = (p, id) => !VEHICLES[id].after || (p.valid[VEHICLES[id].after] || 0) > 0;
export function buyCar(p, id) { const c = p.cars[id]; if (!c || c.own || !carReady(p, id) || !pay(p, VEHICLES[id].price, 'car', id)) return null; c.own = Date.now(); p.vehicle = id; const out = unlock(p, 'car2'); if (VEHICLE_IDS.every((k) => p.cars[k].own)) unlock(p, 'collection', out); return out; }
export const slotPrice = (p) => 200 + (p.slots - SLOTS_FREE) * 100;
export function buySlot(p) { if (p.slots >= SLOTS_MAX || !pay(p, slotPrice(p), 'slot', '')) return false; p.slots++; return true; }
