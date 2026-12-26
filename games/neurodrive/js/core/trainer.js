// NeuroDrive – trainer.js : déroule les générations (simulation, fitness, sélection, records). Utilisable dans un Worker comme sur la page.
import { DT, VERSION, LIMITS, EXTRA_INPUTS, TRACKS, BENCH, buildSpec, configId, layersFor, cleanLevels, cleanSetup, cleanRotation, rotationId } from './config.js';
import { Rng } from './math.js';
import { getTrack } from './track.js';
import { Sim, OUT } from './sim.js';
import { Brain, weightCount, evolve, diversity } from './brain.js';

export const PHASE = { SURVIVE: 1, NAVIGATE: 2, LAP: 3, REPEAT: 4, PERFORM: 5 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ─── Fitness ─── une seule échelle pour tous les circuits : chaque composante est rapportée à la longueur ou au temps de référence du circuit.
   sans tour   : 0 à 1000 (part du circuit réellement parcourue, un peu d'allure) ;
   avec un tour : 2000 au départ, +1000 par tour supplémentaire, + jusqu'à 2500 selon le chrono. Les pénalités ne dépassent jamais 290.
   La progression ne compte que des portes franchies dans l'ordre : tourner sur place ou rester immobile ne rapporte rien. */
export function fitness(sim, i) {
    const L = sim.track.length, ref = sim.track.def.ref, laps = sim.laps[i], part = clamp(sim.best[i] / L - laps, 0, 1), pace = sim.best[i] / Math.max(4, sim.bestAt[i]);
    const loss = Math.min(75, sim.hits[i] * 12) + Math.min(120, sim.offTime[i] * 7) + Math.min(65, sim.back[i] * 12) + Math.min(30, sim.slideTime[i] * 1.5);
    if (!laps) { const run = Math.min(sim.best[i], L) / L; return Math.max(0, 1000 * run * (.92 + .08 * Math.min(1, pace * ref / L / 1.4)) - loss * Math.min(1, run * 2.5)); }
    const mean = sim.lapSum[i] / laps, spread = laps > 1 ? Math.sqrt(Math.max(0, sim.lapSq[i] / laps - mean * mean)) : 0;
    const chrono = (t) => 2500 * clamp((1.6 - t / ref) / 1.1733, 0, 1);
    return 2000 + 1000 * (laps - 1 + (laps < sim.opt.laps ? part : 0)) + .7 * chrono(sim.bestLap[i]) + .3 * chrono(mean) - Math.min(40, spread * 3) - loss;
}
/** Trois mesures séparées, de 0 à 1 : progression (tours demandés), maîtrise (sans sortie ni choc), vitesse (chrono rapporté au temps de référence). */
export function parts(sim, i) {
    const need = Math.max(1, sim.opt.laps), progress = Math.min(1, Math.max(sim.laps[i], sim.best[i] / sim.track.length) / need), fault = sim.offTime[i] + 2 * sim.hits[i] + sim.back[i];
    return { progress, control: progress > .02 ? 1 - clamp(fault / Math.max(6, sim.time[i] * .3), 0, 1) : 0, speed: sim.bestLap[i] ? clamp((1.6 - sim.bestLap[i] / sim.track.def.ref) / .85, 0, 1) : 0 };
}
/** Score sur 100, comparable entre circuits : 50 pour la progression, 10 pour la maîtrise, 40 pour la vitesse. */
export const grade = (m) => 50 * m.progress + 10 * m.control * m.progress + 40 * m.speed;

/* ─── Replays ─── un tour échantillonné à 12 Hz, 7 valeurs par point en entiers 16 bits. */
export const REPLAY_EVERY = 5, REPLAY_STRIDE = 7;
const SCALE = [40, 40, 10000, 300, 30000, 30000, 30000];
const toB64 = (a) => { const u = new Uint8Array(a.buffer); let s = ''; for (let i = 0; i < u.length; i += 4096) s += String.fromCharCode(...u.subarray(i, i + 4096)); return btoa(s); };
export function decodeReplay(r) {
    const b = atob(r.data), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
    const q = new Int16Array(u.buffer), n = Math.floor(q.length / REPLAY_STRIDE), f = new Float32Array(n * REPLAY_STRIDE);
    for (let i = 0; i < f.length; i++) f[i] = q[i] / SCALE[i % REPLAY_STRIDE];
    return { n, dt: r.every * DT, time: r.time, offset: r.offset, splits: r.splits, f };
}
/** Position interpolée à l'instant t (secondes depuis la ligne). */
export function sampleReplay(r, t, out = {}) {
    const p = clamp((t - r.offset) / r.dt, 0, r.n - 1.001), i = Math.floor(p), k = p - i, a = i * REPLAY_STRIDE, b = a + REPLAY_STRIDE, f = r.f, mix = (q) => f[a + q] + (f[b + q] - f[a + q]) * k;
    let da = f[b + 2] - f[a + 2]; if (da > Math.PI) da -= 2 * Math.PI; else if (da < -Math.PI) da += 2 * Math.PI;
    out.x = mix(0); out.y = mix(1); out.a = f[a + 2] + da * k; out.v = mix(3); out.steer = mix(4); out.thr = mix(5); out.brk = mix(6);
    return out;
}
/** Rejoue un cerveau seul, à l'identique, en enregistrant son meilleur tour et ses temps intermédiaires. */
export function record(track, spec, brain, opt) {
    const sim = new Sim(track, spec, 1, opt), drive = driver(sim, [brain]);
    let cur = [], splits = [], keep = null, from = 0;
    sim.onGate = (i, g, at) => { if (g > 0) splits[g - 1] = +(at - sim.lapStart[0]).toFixed(4); };
    sim.onLap = (i, time, at, best) => { if (best) keep = { every: REPLAY_EVERY, time, offset: from, splits: splits.slice(), q: cur.concat(row()) }; };
    const row = () => [sim.x[0], sim.y[0], sim.a[0], sim.vx[0], sim.cSteer[0], sim.cThr[0], sim.cBrk[0]].map((v, k) => clamp(Math.round(v * SCALE[k]), -32767, 32767));
    let laps = -1;
    while (sim.alive && sim.steps < 60 * 1200) {
        sim.step(drive);
        if (sim.passed[0] > 0 && sim.laps[0] !== laps) { laps = sim.laps[0]; cur = []; splits = []; }
        if (laps >= 0 && (sim.steps % REPLAY_EVERY === 0 || !cur.length)) { if (!cur.length) { while (sim.steps % REPLAY_EVERY) sim.step(drive); from = sim.clock - sim.lapStart[0]; } cur.push(...row()); }
    }
    if (!keep) return null;
    const { q, ...r } = keep; r.data = toB64(Int16Array.from(q)); return { ...r, hits: sim.hits[0], laps: sim.laps[0] };
}

/** Entrées dont le signe s'inverse quand on regarde la situation dans un miroir. */
const ODD = new Set(['lateral', 'yaw', 'heading', 'gateDir', 'offset', 'curveNear', 'curveFar']);
/**
 * Relie les cerveaux aux commandes. Chaque décision combine deux lectures : la scène telle quelle et sa version en miroir (rayons inversés, signes retournés).
 * Ce qui est appris dans un virage à gauche sert donc aussi à droite.
 */
export function driver(sim, brains) {
    const n = sim.inputs, r = sim.rays, flip = new Float32Array(n), sign = EXTRA_INPUTS.map((k) => (ODD.has(k) ? -1 : 1));
    return (i, view, at) => {
        const b = brains[i];
        for (let k = 0; k < r; k++) flip[k] = view[at + r - 1 - k];
        for (let k = r; k < n; k++) flip[k] = view[at + k] * sign[k - r];
        let o = b.run(flip); const thr = o[0], brk = o[1], steer = o[2];
        o = b.run(view, at);
        sim.cThr[i] = .5 + .25 * (o[0] + thr); sim.cBrk[i] = Math.max(0, (o[1] + brk) * .5); sim.cSteer[i] = (o[2] - steer) * .5;
    };
}

/** Champs du simulateur nécessaires au bilan d'une génération. */
const RESULTS = ['state', 'best', 'bestAt', 'laps', 'hits', 'offTime', 'back', 'slideTime', 'lapSum', 'lapSq', 'bestLap', 'dist', 'time', 'cleanLaps', 'moved', 'passed'];
/** Simule une partie de la population jusqu'au bout. Les voitures étant indépendantes, le résultat est identique à une simulation en un seul bloc. */
export class Shard {
    constructor(job) {
        const m = weightCount(job.layers); this.from = job.from; this.count = job.weights.length / m;
        const brains = Array.from({ length: this.count }, (_, i) => new Brain(job.layers, job.weights.slice(i * m, (i + 1) * m)));
        this.sim = new Sim(getTrack(job.track), job.spec, this.count, job.opt); this.streakMax = 0; this.drive = driver(this.sim, brains);
        this.sim.onLap = (i) => { if (this.sim.streak[i] > this.streakMax) this.streakMax = this.sim.streak[i]; };
    }
    run(steps) { while (steps-- > 0 && this.sim.alive) this.sim.step(this.drive); return !this.sim.alive; }
    result() { const o = { from: this.from, count: this.count, steps: this.sim.steps, streakMax: this.streakMax }; for (const k of RESULTS) o[k] = this.sim[k]; return o; }
}
/** Observation : un ou plusieurs cerveaux roulent sans limite de tours. Une voiture bloquée repart de la grille. */
export class Watch {
    constructor(cfg) {
        this.track = getTrack(cfg.track); this.cfg = cfg; this.brains = cfg.brains.map((b) => Brain.fromJSON(b));
        this.spec = buildSpec(cfg.vehicle, cfg.levels, cfg.setup); this.reset();
    }
    reset() { this.sim = new Sim(this.track, this.spec, this.brains.length, { rays: this.cfg.rays, laps: 0, endless: true }); this.drive = driver(this.sim, this.brains); this.pop = this.brains.map((brain, i) => ({ brain, id: i, from: 'watch', parents: [] })); this.gen = 0; this.wait = 0; }
    step() { if (this.sim.alive) { this.sim.step(this.drive); if (!this.sim.alive) this.wait = 150; } else if (--this.wait <= 0) this.reset(); return null; }
}

/** Circuits d'une génération. L'ordre au hasard ne dépend que de la graine et du numéro : il est donc reproductible et sans effet sur l'évolution. */
export function planOf(cfg, gen) {
    const r = cfg.rotation; if (!r) return [cfg.track];
    const n = r.ids.length, per = r.per || n, list = r.ids.slice();
    if (r.order === 'seed') { const g = new Rng((cfg.seed ^ Math.imul(gen, 0x9e3779b1)) >>> 0); for (let i = n - 1; i > 0; i--) { const j = g.int(i + 1), v = list[i]; list[i] = list[j]; list[j] = v; } return list.slice(0, per); }
    return Array.from({ length: per }, (_, k) => list[((gen - 1) * per + k) % n]);
}
const zone = () => ({ reach: 0, rate: 0, lap: 0 });

export class Trainer {
    /**
     * @param cfg { track, rotation, vehicle, levels, setup, rays, hidden, population, profile, seed, laps (0 = auto), maxTime (0 = auto), tune }
     * @param state état produit par save(), ou null pour un nouveau pilote
     * Une génération compte une manche, ou une par circuit pour un pilote polyvalent : les mêmes cerveaux y sont notés sur chaque circuit avant la sélection.
     */
    constructor(cfg, state) {
        this.layers = layersFor(cfg.rays, cfg.hidden); this.setup(cfg);
        this.rng = new Rng(cfg.seed); this.gen = 1; this.nextId = 1; this.best = null; this.stag = 0; this.zones = {}; this.pop = null;
        if (state) this.restore(state);
        /* Transfert, branche ou reprise sans population : on repart du cerveau fourni, entouré de variantes. */
        if (!this.pop && cfg.from) { const b = Brain.fromJSON(cfg.from); if (b.layers.join() !== this.layers.join()) throw new Error('state-invalid'); this.pop = evolve([{ brain: b, fit: 0, id: this.nextId }], { brain: b, id: this.nextId }, cfg.population, 'explore', 1, this.rng, this.layers).map((c) => ({ ...c, id: c.from === 'best' ? this.nextId : ++this.nextId })); this.nextId++; for (const id of this.tracks) this.zones[id] = { ...zone(), reach: Math.min(.9, cfg.fromReach || 0) }; this.gen = cfg.gen || 1; }
        if (!this.pop) this.pop = Array.from({ length: cfg.population }, () => ({ brain: Brain.random(this.layers, this.rng), from: 'new', parents: [], id: this.nextId++ }));
        /* Reprise en cours de génération : mêmes voitures, mêmes limites, puis avance rapide jusqu'au pas sauvegardé. */
        const opts = state && (state.opts || (state.opt ? [state.opt] : null)), resume = opts && (state.step > 0 || state.heat > 0) && state.config === this.config && state.physics === VERSION.physics;
        if (!resume) this.resize();
        this.begin(resume ? opts : null); if (resume) { while (this.heat < (state.heat || 0)) this.step(); this.skip(state.step); }
    }
    setup(cfg) {
        const rotation = cleanRotation(cfg.rotation); this.cfg = { ...cfg, rotation, levels: cleanLevels(cfg.levels), setup: cleanSetup(cfg.setup) }; this.spec = buildSpec(cfg.vehicle, cfg.levels, cfg.setup);
        this.tracks = rotation ? rotation.ids : [cfg.track]; this.config = configId(this.cfg); if (rotation) this.config = rotationId(rotation) + '|' + this.config;
    }
    at(id) { return this.zones[id] || (this.zones[id] = zone()); }
    phaseOf(id) { const z = this.at(id); return z.reach >= 1 ? (z.rate < .2 ? PHASE.REPEAT : PHASE.PERFORM) : z.reach >= .55 ? PHASE.LAP : z.reach >= .12 ? PHASE.NAVIGATE : PHASE.SURVIVE; }
    get phase() { return Math.min(...this.tracks.map((id) => this.phaseOf(id))); }
    get reach() { return Math.min(...this.tracks.map((id) => this.at(id).reach)); }
    get rate() { return Math.min(...this.tracks.map((id) => this.at(id).rate)); }
    get lapBest() { return this.at(this.track.id).lap; }
    limits(id) {
        const z = this.at(id), L = getTrack(id).length, ref = TRACKS[id].ref, laps = this.cfg.laps || (this.phaseOf(id) >= PHASE.REPEAT ? 2 : 1), auto = z.lap ? laps * z.lap * 1.25 + 10 : 12 + Math.min(1, z.reach + .15) * L / 18;
        return { rays: this.cfg.rays, laps, maxTime: Math.min(this.cfg.maxTime || Math.max(LIMITS.maxTime * Math.max(1, laps / 2), laps * ref * 1.6), Math.max(LIMITS.minTime, auto)) };
    }
    /** Début d'une génération, ou nouvel essai de la même si `opts` est fourni. */
    begin(opts) {
        this.plan = planOf(this.cfg, this.gen); this.opts = opts ? opts.map((o) => ({ ...o, rays: this.cfg.rays })) : this.plan.map((id) => this.limits(id)); this.origin = { rng: this.rng.state() };
        this.sums = this.pop.map(() => ({ sum: 0, min: Infinity })); this.done = []; this.start(0);
    }
    /** Début d'une manche. */
    start(heat) {
        this.heat = heat; this.track = getTrack(this.plan[heat]); this.opt = this.opts[heat]; const s = this.sim = new Sim(this.track, this.spec, this.pop.length, this.opt); s.streakMax = 0;
        s.onLap = (i) => { if (s.streak[i] > s.streakMax) s.streakMax = s.streak[i]; };
        this.drive = driver(s, this.pop.map((p) => p.brain));
    }
    /** Change la taille de la population sans perdre les meilleurs (placés en tête). */
    resize() {
        const n = this.cfg.population;
        if (this.pop.length > n) this.pop.length = n;
        while (this.pop.length < n) this.pop.push({ brain: Brain.random(this.layers, this.rng), from: 'new', parents: [], id: this.nextId++ });
    }
    /** Un pas de simulation. Renvoie le bilan quand la génération se termine, sinon null. */
    step() { this.sim.step(this.drive); return this.sim.alive ? null : this.close(); }
    /** Reçoit une manche calculée ailleurs, par paquets de voitures (voir Shard). */
    adopt(list) {
        const s = this.sim; s.streakMax = 0; s.alive = 0;
        for (const p of list) { for (const k of RESULTS) for (let i = 0; i < p.count; i++) s[k][p.from + i] = p[k][i]; s.steps = Math.max(s.steps, p.steps); s.streakMax = Math.max(s.streakMax, p.streakMax); }
        return this.close();
    }
    skip(steps) { while (this.sim.steps < steps && this.sim.alive) this.sim.step(this.drive); }
    /** Met fin à la manche à la demande du joueur : les voitures encore en piste sont notées en l'état. */
    cut() { for (let i = 0; i < this.sim.n; i++) this.sim.stop(i, OUT.TIME); return this.close(); }

    /** Fin d'une manche : bilan par circuit, puis manche suivante ou fin de génération. */
    close() {
        const s = this.sim, n = s.n, L = this.track.length, z = this.at(this.track.id), h = { track: this.track.id, bestLap: 0, laps: 0, done: 0, multi: 0, clean: 0, gateMax: 0, reach: 0, hits: 0, dist: 0, time: 0, moved: 0, clock: s.clock, streak: s.streakMax, why: {}, fit: 0, fits: new Float64Array(n), lapOf: Float64Array.from(s.bestLap), record: null }; let by = -1;
        for (let i = 0; i < n; i++) {
            const f = h.fits[i] = fitness(s, i), q = this.sums[i]; q.sum += f; q.min = Math.min(q.min, f); h.fit = Math.max(h.fit, f);
            h.laps += s.laps[i]; if (s.laps[i]) h.done++; if (s.laps[i] > 1) h.multi++; h.hits += s.hits[i]; h.dist += s.dist[i]; h.time += s.time[i]; h.clean += s.cleanLaps[i]; h.moved += s.moved[i]; h.gateMax = Math.max(h.gateMax, s.passed[i]); h.why[s.state[i]] = (h.why[s.state[i]] || 0) + 1;
            h.reach = Math.max(h.reach, s.best[i] / L); if (s.bestLap[i] && (!h.bestLap || s.bestLap[i] < h.bestLap)) { h.bestLap = s.bestLap[i]; by = i; }
        }
        h.info = (i) => ({ lap: h.lapOf[i], laps: s.laps[i], reach: s.best[i] / L, hits: s.hits[i], parts: parts(s, i) });
        if (h.bestLap && (!z.lap || h.bestLap < z.lap - 1e-9)) h.record = { by, opt: this.opt };
        this.done.push(h);
        if (this.heat + 1 < this.plan.length) { this.start(this.heat + 1); return null; }
        return this.finish();
    }

    finish() {
        const n = this.pop.length, H = this.done, m = H.length, solo = m === 1 && !this.cfg.rotation, rows = [], total = (k) => H.reduce((a, h) => a + h[k], 0), top_ = (k) => Math.max(...H.map((h) => h[k]));
        let sum = 0; const why = {};
        /* Polyvalent : la moyenne des manches, tirée vers la plus faible pour qu'aucun circuit ne soit abandonné. */
        for (let i = 0; i < n; i++) { const q = this.sums[i], fit = m === 1 ? q.sum : .6 * q.sum / m + .4 * q.min; rows.push({ i, fit, brain: this.pop[i].brain, id: this.pop[i].id }); sum += fit; }
        for (const h of H) for (const k in h.why) why[k] = (why[k] || 0) + h.why[k];
        const entry = (r) => { const e = { brain: r.brain.clone(), fit: r.fit, id: r.id, gen: this.gen }; if (solo) return { ...e, ...H[0].info(r.i) }; const on = Object.fromEntries(H.map((h) => [h.track, h.info(r.i)])), all = Object.values(on); return { ...e, lap: 0, laps: Math.min(...all.map((q) => q.laps)), reach: Math.min(...all.map((q) => q.reach)), hits: all.reduce((a, q) => a + q.hits, 0), on }; };
        const old = this.best, held = old ? rows.find((r) => r.id === old.id) : null, partial = !solo && m < this.tracks.length; if (held) old.fit = held.fit;   // même cerveau, même circuit : la note est recalculée à chaque génération
        rows.sort((a, b) => b.fit - a.fit || a.i - b.i);
        const top = rows[0], div = diversity(this.pop.map((p) => p.brain)), limit = Object.keys(why).length === 1 && why[OUT.DONE] ? 'done' : why[OUT.TIME] ? 'time' : 'out';
        const out = {
            gen: this.gen, phase: this.phase, n, bestFit: top.fit, avgFit: sum / n, bestLap: solo ? H[0].bestLap : 0, laps: total('laps'), done: Math.min(...H.map((h) => h.done)), hits: total('hits'), dist: total('dist'), time: total('time'), clean: total('clean'), moved: top_('moved'), gateMax: top_('gateMax'), why, limit, diversity: div, streak: top_('streak'), clock: total('clock'), reach: Math.min(...H.map((h) => h.reach)),
            multi: total('multi'), profile: this.cfg.profile, track: this.cfg.track, rotation: this.cfg.rotation, vehicle: this.cfg.vehicle, levels: this.cfg.levels, setup: this.cfg.setup, hidden: this.cfg.hidden, rays: this.cfg.rays,
            config: this.config, topId: top.id, topFrom: this.pop[top.i].from, boost: this.boost || 1, newBest: false, records: [], genBest: entry(top),
        };
        /* Le meilleur cerveau historique ne change que s'il est réellement battu, sur les mêmes circuits. */
        if (!old || (top.id !== old.id && top.fit > old.fit + 1e-6)) { this.best = entry(top); out.newBest = true; out.bestEntry = entry(top); if (!old || top.fit > old.fit * 1.0005 + .2) this.stag = 0; else this.stag++; } else this.stag++;
        for (const h of H) {
            const z = this.at(h.track);
            if (h.record) {
                const b = rows.find((r) => r.i === h.record.by), rep = record(getTrack(h.track), this.spec, b.brain, h.record.opt);
                if (rep) { z.lap = rep.time; out.records.push({ ...entry(b), ...h.info(b.i), on: undefined, fit: h.fits[b.i], track: h.track, lap: rep.time, replay: rep }); }
            }
            z.reach = Math.max(z.reach, h.reach); z.rate = z.rate * .8 + h.done / n * .2;
        }
        out.heats = H.map(({ info, fits, lapOf, record: r, ...h }) => h);
        this.boost = partial ? 1 : 1 + clamp((this.stag - 8) / 12, 0, 1.6) + (div < .1 && this.stag > 3 ? .6 : 0);
        const next = evolve(rows, this.best, this.cfg.population, this.cfg.profile, this.boost, this.rng, this.layers, this.cfg.tune);
        this.pop = next.map((c) => ({ ...c, id: c.from === 'best' || c.from === 'elite' ? c.parents[0] : this.nextId++ }));
        this.gen++; this.begin();
        return out;
    }

    /** État complet et autonome : population de début de génération, manche et pas déjà joués, hasard. La simulation étant déterministe, la reprise est exacte. */
    save() {
        const m = weightCount(this.layers), w = new Float32Array(m * this.pop.length);
        this.pop.forEach((p, i) => w.set(p.brain.w, i * m));
        const b = this.best;
        return {
            v: VERSION.net, physics: VERSION.physics, score: VERSION.score, config: this.config, layers: this.layers, gen: this.gen, heat: this.heat, step: this.sim.steps, opts: this.opts, rng: this.origin.rng, nextId: this.nextId, stag: this.stag, zones: structuredClone(this.zones), boost: this.boost || 1,
            count: this.pop.length, weights: w, ids: this.pop.map((p) => p.id), from: this.pop.map((p) => p.from), parents: this.pop.map((p) => p.parents),
            best: b ? { ...b, brain: undefined, w: b.brain.w.slice() } : null,
        };
    }
    /** Recharge un état. Si la voiture ou le circuit a changé, les cerveaux sont gardés mais les scores repartent de zéro. */
    restore(st) {
        const m = weightCount(this.layers);
        if (st.v !== VERSION.net || st.layers.join() !== this.layers.join() || !(st.weights instanceof Float32Array) || st.weights.length !== m * st.count || !st.count) throw new Error('state-invalid');
        this.pop = Array.from({ length: st.count }, (_, i) => ({ brain: new Brain(this.layers, st.weights.slice(i * m, (i + 1) * m)), from: st.from[i] || 'elite', parents: st.parents[i] || [], id: st.ids[i] }));
        if (this.pop.some((p) => !p.brain.valid())) throw new Error('state-invalid');
        this.rng = new Rng(st.rng); this.gen = st.gen; this.nextId = st.nextId;
        /* La première version notait un seul circuit, sans zones. */
        const zones = st.zones || { [this.cfg.track]: { reach: st.reach || 0, rate: st.rate || 0, lap: st.lapBest || 0 } };
        const same = st.config === this.config && st.physics === VERSION.physics, best = st.best ? { ...st.best, brain: new Brain(this.layers, st.best.w.slice()) } : null;
        if (best) delete best.w;
        if (same) { this.stag = st.stag; this.boost = st.boost; this.zones = structuredClone(zones); this.best = best; return; }
        const known = Math.max(0, ...Object.values(zones).map((z) => z.reach));
        for (const id of this.tracks) this.zones[id] = { ...zone(), reach: Math.min(.9, zones[id] ? zones[id].reach : known) };
        if (best) { this.pop.unshift({ brain: best.brain, from: 'best', parents: [best.id], id: best.id }); this.pop.pop(); }
    }
}

/* ─── Banc d'essai ─── aucune évolution : les poids sont lus dans une copie et ne changent jamais. */
/** Départs du banc : le départ normal, puis des positions décalées tirées d'une graine fixe. Identiques pour tous les concurrents. */
export function benchStarts(n, seed = BENCH.seed) { const g = new Rng(seed), out = [{ lat: 0, turn: 0 }]; while (out.length < n) out.push({ lat: (g.next() - .5) * .9, turn: (g.next() - .5) * .14 }); return out; }
export class Trial {
    /** job { track, vehicle, levels, setup, rays, brain, laps, starts, seed } */
    constructor(job) {
        const t = getTrack(job.track), n = Math.max(1, job.starts || BENCH.starts), laps = Math.max(1, job.laps || BENCH.laps), b = Brain.fromJSON(job.brain); this.laps = laps;
        this.sim = new Sim(t, buildSpec(job.vehicle, job.levels, job.setup), n, { rays: job.rays, laps, maxTime: 15 + laps * t.def.ref * BENCH.slack, starts: benchStarts(n, job.seed) }); this.drive = driver(this.sim, Array.from({ length: n }, () => b));
    }
    run(steps) { while (steps-- > 0 && this.sim.alive) this.sim.step(this.drive); return !this.sim.alive; }
    result() {
        const s = this.sim, n = s.n, need = this.laps * s.track.gates.length, o = { score: 0, progress: 0, control: 0, speed: 0, laps: 0, lapsMax: n * this.laps, full: 0, starts: n, gates: 0, gatesMax: need * n, lap: 0, mean: 0, spread: 0, hits: 0, off: 0, dist: 0 }; let sum = 0, sq = 0, fly = 0;   // régularité : tours lancés seulement, le premier part arrêté
        for (let i = 0; i < n; i++) {
            const p = parts(s, i); o.score += grade(p) / n; o.progress += p.progress / n; o.control += p.control / n; o.speed += p.speed / n; o.laps += s.laps[i]; if (s.laps[i] >= this.laps) o.full++;
            o.gates += Math.min(need, Math.max(0, s.passed[i] - 1)); if (s.bestLap[i] && (!o.lap || s.bestLap[i] < o.lap)) o.lap = s.bestLap[i]; if (s.laps[i] > 1) { const f = s.firstLap[i]; fly += s.laps[i] - 1; sum += s.lapSum[i] - f; sq += s.lapSq[i] - f * f; } o.hits += s.hits[i]; o.off += s.offTime[i]; o.dist += s.dist[i];
        }
        if (fly) { o.mean = sum / fly; o.spread = Math.sqrt(Math.max(0, sq / fly - o.mean * o.mean)); }
        for (const k in o) o[k] = +o[k].toFixed(4); return o;
    }
}
