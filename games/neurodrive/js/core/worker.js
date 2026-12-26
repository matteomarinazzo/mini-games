// NeuroDrive – worker.js : fait tourner l'entraînement hors de la page. Le même hôte sert de solution de repli sur la page si les Workers sont indisponibles.
import { DT } from './config.js';
import { Trainer, Watch, Shard, Trial, fitness } from './trainer.js';

/** Valeurs envoyées pour chaque voiture dans une image. */
export const FIELDS = ['x', 'y', 'a', 'vx', 'vy', 'steer', 'thr', 'brk', 'state', 'surf', 'slip', 'best', 'laps', 'hits', 'lapStart', 'gate', 'gateAt', 'bestLap', 'lapTime', 'offTime', 'passed', 'gear', 'dist', 'fit'];
export const STRIDE = FIELDS.length;
const now = () => performance.now();

export class Host {
    /** post(message, transfert) envoie vers la page ; budget : temps de calcul maximal d'une tranche (ms). */
    constructor(post, budget = 14) { this.post = post; this.budget = budget; this.run = false; this.speed = 1; this.pick = -1; this.debt = 0; this.pool = []; this.list = []; this.marks = { t: now(), steps: 0, cars: 0, casts: 0, busy: 0 }; this.helpers = []; this.frameAt = 0; this.epoch = 0; this.hold = false; }

    receive(m) {
        try { this['on_' + m.t](m); } catch (e) { this.post({ t: 'error', code: e.message === 'state-invalid' ? 'state' : 'engine', detail: String(e && e.message || e) }); }
    }
    on_init(m) { this.engine = m.watch ? new Watch(m.watch) : new Trainer(m.cfg, m.state); this.auto = m.auto !== false; this.speed = m.speed; this.cores = m.helpers || 0; this.post({ t: 'ready', gen: this.engine.gen, ...this.about() }); this.frame(true); }
    on_play(m) { this.run = m.run; this.last = now(); this.debt = 0; if (m.run) this.kick(); else { for (const h of this.helpers) h.w.postMessage({ t: 'hold', on: true }); this.frame(true); } if (m.run) for (const h of this.helpers) h.w.postMessage({ t: 'hold', on: false }); }
    on_speed(m) { this.speed = m.v; this.debt = 0; this.last = now(); if (this.speed) this.recall(); if (this.run) this.kick(); }
    on_pick(m) { this.sent = ''; this.pick = m.i; this.detail = m.detail; if (!this.run) this.frame(true); }
    on_config(m) { if (this.engine.cfg && !this.engine.brains) Object.assign(this.engine.cfg, m.cfg); if ('auto' in m) this.auto = m.auto; if ('hidden' in m) this.hidden = m.hidden; if (this.hold && this.auto) this.on_next(); }
    on_next() { if (!this.hold) return; this.hold = false; this.last = now(); this.debt = 0; if (this.run) this.kick(); }
    on_restart() { this.recall(); if (this.engine.reset) this.engine.reset(); else this.engine.begin(this.engine.opts); this.frame(true); if (this.run) this.kick(); }
    on_cut() { this.recall(); if (this.engine.cut && !this.hold) { const r = this.engine.cut(); if (r) this.done(r); this.flush(); this.frame(true); if (this.run) this.kick(); } }
    on_buffer(m) { if (this.pool.length < 4) this.pool.push(m.b); }
    /** Les bilans en attente partent toujours avant l'état : la page peut donc tout écrire dans une même transaction. */
    on_save(m) { this.flush(); if (this.engine.save) { const s = this.engine.save(); this.post({ t: 'state', id: m.id, state: s }, [s.weights.buffer]); } }
    on_stop() { this.run = false; this.recall(true); this.post({ t: 'stopped' }); if (this.close) this.close(); }

    about() { const e = this.engine; return { gen: e.gen, n: e.sim.n, track: e.track.id, heat: e.heat || 0, heats: e.plan ? e.plan.length : 1, phase: e.phase || 0, maxTime: e.opt ? e.opt.maxTime : 0, laps: e.opt ? e.opt.laps : 0, reach: e.reach || 0, best: e.best ? { fit: e.best.fit, lap: e.best.lap, id: e.best.id } : null, lapBest: e.lapBest || 0, lapsOn: e.zones ? Object.fromEntries(Object.entries(e.zones).map(([k, z]) => [k, z.lap])) : null }; }
    /** Planifie la tranche suivante sans jamais monopoliser le fil : les commandes passent entre deux tranches. */
    kick() { if (this.queued) return; this.queued = true; if (!this.chan) { this.chan = new MessageChannel(); this.chan.port1.onmessage = () => { this.queued = false; this.tick(); }; } if (this.speed && this.budget > 9) setTimeout(() => this.chan.port2.postMessage(0), this.speed <= 10 ? 5 : 1); else if (this.budget <= 9) setTimeout(() => this.chan.port2.postMessage(0), 4); else this.chan.port2.postMessage(0); }
    tick() {
        if (!this.run || this.hold || this.flying) return;
        const t0 = now(), e = this.engine;
        if (!this.speed && this.canShard()) { this.shard(); return; }
        let steps = Infinity;
        if (this.speed) { this.debt = Math.min(this.debt + (t0 - this.last) / 1000 / DT * this.speed, 60 * Math.max(.25, this.speed / 8)); this.last = t0; steps = Math.floor(this.debt); this.debt -= steps; }
        const end = t0 + (this.speed && this.speed <= 10 ? this.budget : this.budget * 1.6);
        while (steps > 0) {
            const alive = e.sim.alive, casts = e.sim.casts, r = e.step(); steps--; this.marks.steps++; this.marks.cars += alive;
            if (r) { this.marks.casts += casts; this.done(r); if (this.hold) break; }
            if ((this.marks.steps & 7) === 0 && now() > end) break;
        }
        if (steps !== Infinity && steps > 0) this.debt = Math.min(this.debt, 2);
        this.marks.busy += now() - t0; this.flush(true); this.frame(); this.kick();
    }
    done(r) { r.best = this.about(); this.list.push(r); if (!this.auto) { this.hold = true; this.flush(); this.frame(true); } }
    /** Bilans groupés : au plus quatre envois par seconde, seul le dernier cerveau de génération est joint. */
    flush(soft) {
        const t = now(); if (!this.list.length || (soft && this.flushed && t - this.flushed < 240 && !this.list.some((r) => r.records.length))) return;
        this.flushed = t; const list = this.list; this.list = []; list.forEach((r, k) => { r.genBest = k < list.length - 1 ? null : pack(r.genBest); if (r.bestEntry) r.bestEntry = list.slice(k + 1).some((q) => q.bestEntry) ? null : pack(r.bestEntry); r.records = r.records.map(pack); });
        this.post({ t: 'gens', list, hold: this.hold, now: this.about() });
    }
    frame(force) {
        const t = now(), gap = this.hidden ? 1e9 : !this.speed ? 140 : this.speed >= 50 ? 45 : 14;
        if (!force && t - this.frameAt < gap) return;
        this.frameAt = t; const s = this.engine.sim, n = s.n, len = n * STRIDE; let b = this.pool.pop(); if (!b || b.length !== len) b = new Float32Array(len);
        const last = STRIDE - 1; for (let f = 0; f < last; f++) { const a = s[FIELDS[f]]; for (let i = 0, k = f; i < n; i++, k += STRIDE) b[k] = a[i]; }
        for (let i = 0, k = last; i < n; i++, k += STRIDE) b[k] = fitness(s, i);
        const p = this.pick, d = this.detail && p >= 0 && p < n ? { i: p, view: s.view.slice(p * s.inputs, (p + 1) * s.inputs), act: this.engine.pop[p].brain.act ? this.engine.pop[p].brain.act.map((a) => Float32Array.from(a)) : null, out: [s.cThr[p], s.cBrk[p], s.cSteer[p]], id: this.engine.pop[p].id, from: this.engine.pop[p].from, parents: this.engine.pop[p].parents } : null;
        if (d && this.sent !== d.id + ':' + this.engine.gen) { this.sent = d.id + ':' + this.engine.gen; d.w = this.engine.pop[p].brain.w.slice(); }
        const m = this.marks, el = (t - m.t) / 1000; if (el > .9) { this.perf = { ups: m.steps / el, cars: m.cars / el, casts: m.cars / el * s.rays / 3, load: m.busy / (el * 1000), rate: m.steps * DT / el, helpers: this.helpers.length }; this.marks = { t, steps: 0, cars: 0, casts: 0, busy: 0 }; }
        this.post({ t: 'frame', b, n, clock: s.clock, alive: s.alive, gen: this.engine.gen, track: this.engine.track.id, heat: this.engine.heat || 0, heats: this.engine.plan ? this.engine.plan.length : 1, lapBest: this.engine.lapBest || 0, speed: this.speed, detail: d, perf: this.perf, flying: !!this.flying }, [b.buffer]);
    }

    /* ─── Mode MAX sur plusieurs cœurs : la population est partagée entre quelques Workers auxiliaires. ─── */
    canShard() { return this.cores > 1 && !this.engine.brains && this.engine.sim.steps === 0 && this.engine.sim.n >= 30 && !this.noHelp; }
    shard() {
        const e = this.engine;
        try { while (this.helpers.length < this.cores) { const w = new Worker(import.meta.url, { type: 'module' }), h = { w }; w.onmessage = (m) => this.landed(h, m.data); w.onerror = () => { this.noHelp = true; this.recall(true); if (this.run) this.kick(); }; this.helpers.push(h); } } catch { this.noHelp = true; this.recall(true); this.kick(); return; }
        const n = e.pop.length, k = this.helpers.length, m = e.pop[0].brain.w.length; this.flying = { parts: [], need: 0, epoch: ++this.epoch, t: now() };
        for (let h = 0, from = 0; h < k; h++) { const to = Math.round((h + 1) * n / k), w = new Float32Array((to - from) * m); for (let i = from; i < to; i++) w.set(e.pop[i].brain.w, (i - from) * m); if (to > from) { this.flying.need++; this.helpers[h].w.postMessage({ t: 'shard', epoch: this.epoch, job: { track: e.track.id, spec: e.spec, layers: e.layers, opt: e.opt, from, weights: w } }, [w.buffer]); } from = to; }
    }
    landed(h, m) {
        const f = this.flying; if (!f || m.epoch !== f.epoch) return;
        if (m.t === 'fail') { this.noHelp = true; this.recall(true); if (this.run) this.kick(); return; }
        f.parts.push(m.part); if (f.parts.length < f.need) return;
        this.flying = null; let cars = 0; for (const p of f.parts) for (let i = 0; i < p.count; i++) cars += p.time[i] / DT;
        this.marks.cars += cars; this.marks.steps += Math.max(...f.parts.map((p) => p.steps)); this.marks.busy += now() - f.t;
        const r = this.engine.adopt(f.parts); if (r) this.done(r); this.flush(true); this.frame(); if (this.run) this.kick();
    }
    /** Abandonne un calcul partagé : la génération repart de son début, sans perte puisqu'elle est déterministe. */
    recall(kill) { if (this.flying) { this.flying = null; this.epoch++; for (const h of this.helpers) h.w.postMessage({ t: 'drop' }); } if (kill) { for (const h of this.helpers) h.w.terminate(); this.helpers = []; } }
}
const pack = (r) => ({ ...r, brain: r.brain.toJSON ? r.brain.toJSON() : r.brain });

/* ─── Banc d'essai ─── une liste d'essais, l'un après l'autre et sans rendu. next(i, résultat) après chaque essai ; stop() abandonne. */
export class Bench {
    constructor(jobs, next, end, budget = 14) { this.jobs = jobs; this.next = next; this.end = end; this.budget = budget; this.i = 0; this.chan = new MessageChannel(); this.chan.port1.onmessage = () => this.tick(); this.kick(); }
    kick() { this.chan.port2.postMessage(0); }
    stop() { this.jobs = null; }
    tick() {
        if (!this.jobs) return; if (this.i >= this.jobs.length) { this.jobs = null; this.end(); return; }
        try { if (!this.cur) this.cur = new Trial(this.jobs[this.i]); const t = now() + this.budget; let over = false; while (!over && now() < t) over = this.cur.run(20); if (over) { this.next(this.i++, this.cur.result()); this.cur = null; } } catch (e) { this.cur = null; this.next(this.i++, { error: String(e && e.message || e) }); }
        this.kick();
    }
}

/* ─── Côté Worker ─── */
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
    let host = null, job = null, epoch = 0, hold = false, bench = null; const ch = new MessageChannel();
    ch.port1.onmessage = () => { if (!job || hold) return; try { const t = now() + 12; let end = false; while (!end && now() < t) end = job.run(24); if (end) { const part = job.result(); job = null; postMessage({ t: 'part', epoch, part }); } else ch.port2.postMessage(0); } catch { job = null; postMessage({ t: 'fail', epoch }); } };
    self.onmessage = ({ data: m }) => {
        if (m.t === 'shard') { epoch = m.epoch; try { job = new Shard(m.job); ch.port2.postMessage(0); } catch { postMessage({ t: 'fail', epoch }); } return; }
        if (m.t === 'drop') { job = null; return; }
        if (m.t === 'bench') { if (bench) bench.stop(); bench = new Bench(m.jobs, (i, result) => postMessage({ t: 'trial', i, result }), () => postMessage({ t: 'benchEnd' })); return; }
        if (m.t === 'benchStop') { if (bench) bench.stop(); return; }
        if (m.t === 'hold') { hold = m.on; if (!hold && job) ch.port2.postMessage(0); return; }
        if (!host) { host = new Host((d, tr) => postMessage(d, tr || [])); host.close = () => self.close(); }
        host.receive(m);
    };
}
