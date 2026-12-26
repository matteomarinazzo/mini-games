// NeuroDrive – sim.js : physique des voitures, capteurs, portes et arbitrage. Pas fixe, indépendant du rendu, du réseau neuronal et de l'algorithme génétique.
import { DT, DECIDE, G, SURF, SURFACES, RAY_SETS, RAY_RANGE, EXTRA_INPUTS, LIMITS } from './config.js';
import { sin, cos, atan, atan2, wrap, PI, TAU } from './math.js';
import { field, KERB, GATE_MARGIN } from './track.js';

/** États et motifs d'élimination (codes traduits par l'interface). */
export const RUN = 0;
export const OUT = { IDLE: 1, WALL: 2, CIRCLES: 3, REVERSE: 4, LOST: 5, OFFTRACK: 6, CRASH: 7, TIME: 8, DONE: 9 };
const F = (n) => new Float64Array(n), I = (n) => new Int32Array(n);

/** Braquage utile à une vitesse donnée : plein angle à basse vitesse, puis juste de quoi atteindre la limite des pneus. */
export const steerReach = (p, v) => Math.min(p.steer, (p.lf + p.lr) * G * 1.15 / Math.max(1, v * v) + p.steer * .27);

export class Sim {
    /**
     * @param track  circuit construit par getTrack()
     * @param spec   paramètres physiques (buildSpec)
     * @param count  nombre de voitures
     * @param opt    { rays, laps, maxTime, stall, offTrack, collisions, endless, starts } ; starts : [{ lat, turn }] décale le départ de chaque voiture (banc d'essai)
     */
    constructor(track, spec, count, opt) {
        this.track = track; this.spec = spec; this.n = count; this.opt = { ...LIMITS, laps: 1, rays: 9, endless: false, ...opt };
        this.angles = RAY_SETS[this.opt.rays].map((d) => d * PI / 180); this.rays = this.angles.length; this.inputs = this.rays + EXTRA_INPUTS.length;
        this.rayCos = this.angles.map(cos); this.raySin = this.angles.map(sin);
        for (const k of ['x', 'y', 'a', 'vx', 'vy', 'r', 'steer', 'thr', 'brk', 'cSteer', 'cThr', 'cBrk', 'shift', 's', 'lat', 'progress', 'best', 'bestAt', 'dist', 'offTime', 'offNow', 'idle', 'back', 'spin', 'hitAt', 'lapStart', 'lapTime', 'bestLap', 'firstLap', 'slip', 'time', 'speedSum', 'slideTime', 'lapSum', 'lapSq', 'offLap', 'wallTime', 'lapHits0', 'gateAt']) this[k] = F(count);
        for (const k of ['state', 'gate', 'passed', 'laps', 'hits', 'surf', 'gear', 'node', 'cleanLaps', 'streak', 'moved']) this[k] = I(count);
        this.view = new Float32Array(count * this.inputs);
        this.steps = 0; this.alive = count; this.casts = 0;
        this.setup();
    }
    get clock() { return this.steps * DT; }
    setup() {
        const t = this.track, back = Math.round(9 / t.ds), k = t.n - back, starts = this.opt.starts;
        for (let i = 0; i < this.n; i++) {
            const o = starts && starts[i % starts.length] || { lat: 0, turn: 0 }, side = o.lat * t.half[k];
            this.x[i] = t.x[k] - t.ty[k] * side; this.y[i] = t.y[k] + t.tx[k] * side; this.a[i] = atan2(t.ty[k], t.tx[k]) + o.turn; this.node[i] = k; this.s[i] = k * t.ds; this.gear[i] = 1;
            this.gate[i] = 0; this.progress[i] = this.best[i] = 0; this.hitAt[i] = -9;
        }
    }
    /** Fait avancer une voiture d'un pas à partir de ses commandes cThr, cBrk et cSteer. */
    move(i) {
        const p = this.spec, t = this.track, v0 = this.vx[i], sf = SURFACES[this.surf[i]];
        /* Actionneurs : la direction et les pédales ont un temps de réponse et une vitesse maximale. */
        const reach = steerReach(p, v0), goal = this.cSteer[i] * reach, lag = DT / p.steerLag, want = (goal - this.steer[i]) * (lag > 1 ? 1 : lag), lim = p.steerRate * DT;
        const st = this.steer[i] += want > lim ? lim : want < -lim ? -lim : want;
        this.thr[i] += (this.cThr[i] - this.thr[i]) * p.resp; this.brk[i] += (this.cBrk[i] - this.brk[i]) * Math.min(1, DT / p.brakeLag);
        const thr = this.thr[i], brk = this.brk[i] < .02 ? 0 : this.brk[i], sp = Math.abs(v0), wb = p.lf + p.lr;

        /* Boîte : couple coupé pendant le passage des rapports. */
        const top = p.revs * 1.12, g = this.gear[i], up = top * g / p.gears * (.62 + .38 * g / p.gears);
        if (this.shift[i] > 0) this.shift[i] -= DT;
        else if (v0 > up && g < p.gears) { this.gear[i]++; this.shift[i] = p.shift; }
        else if (g > 1) { const q = g - 1; if (v0 < top * q / p.gears * (.62 + .38 * q / p.gears) * .86) { this.gear[i]--; this.shift[i] = p.shift * .5; } }
        const over = v0 > p.revs ? Math.max(0, 1 - (v0 - p.revs) / 4) : 1, pull = this.shift[i] > 0 ? .1 : 1;
        let drive = thr * Math.min(p.force, p.power * p.eff / Math.max(v0, 6)) * sf.push * over * pull;

        /* Charge par essieu : poids, appui et transfert longitudinal. */
        const down = p.down * v0 * v0, load = p.mass * G + down, ax = (drive - brk * p.brake) / p.mass, tr = Math.max(-.3, Math.min(.3, ax * p.cg / (G * wb)));
        const zf = Math.max(200, load * (p.lr / wb - tr)), zr = Math.max(200, load * (p.lf / wb + tr)), mu = p.grip * (sf.grip + p.rough * (1 - sf.grip)), mf = mu * zf, mr = mu * p.rear * zr;

        /* Pneus : force latérale en fonction de l'angle de dérive, limitée par l'effort longitudinal (cercle d'adhérence). */
        const vs = Math.max(sp, 3), af = atan2(this.vy[i] + p.lf * this.r[i], vs) - (v0 < 0 ? -st : st), ar = atan2(this.vy[i] - p.lr * this.r[i], vs);
        let bf = brk * p.brake * p.bias, br = brk * p.brake * (1 - p.bias);
        /* Répartiteur de freinage et antipatinage : l'essieu arrière garde de quoi tenir le virage. */
        const slide = Math.min(1, Math.abs(ar) * 7);
        br = Math.min(br, mr * (.82 - .3 * slide)); drive = Math.min(drive, mr * (1.25 - (.35 + .5 * p.trac) * slide));
        const slipF = bf / mf, slipR = Math.max(br, drive) / mr;
        const keep = (q, aid) => (q < .95 ? 1 : 1 - (1 - aid) * Math.min(1, (q - .95) * 2.4));   // roue bloquée ou qui patine : l'ABS et l'antipatinage limitent la perte
        const kf = keep(slipF, p.abs), kr = keep(slipR, drive > br ? p.trac : p.abs);
        bf = Math.min(bf, mf * (.8 + .2 * kf)); br = Math.min(br, mr * (.8 + .2 * kr)); drive = Math.min(drive, mr * (.82 + .18 * kr));
        const cf = Math.sqrt(Math.max(.04, 1 - (bf / mf) ** 2)) * (.45 + .55 * kf), cr = Math.sqrt(Math.max(.04, 1 - (Math.max(br, drive) / mr) ** 2)) * (.45 + .55 * kr);
        let yf = -mf * cf * sin(p.slide * atan(p.stiff * af)), yr = -mr * cr * sin((p.slide - .16) * atan(p.stiff * 1.12 * ar));
        if (this.surf[i] === SURF.KERB) { const w = sin(this.dist[i] * 2.1) * .06 * load * Math.min(1, sp / 20); yf += w; yr -= w * .7; }

        const sign = v0 > .2 ? 1 : v0 < -.2 ? -1 : v0 * 5, cs = cos(st), sn = sin(st);
        const fx = drive - (bf + br) * sign - p.drag * v0 * sp - (p.roll + sf.drag * Math.min(1, sp / 8)) * p.mass * sign - yf * sn;
        const blend = sp < 2.5 ? 0 : sp > 6 ? 1 : (sp - 2.5) / 3.5;
        let vx = v0 + (fx / p.mass + blend * this.vy[i] * this.r[i]) * DT;
        const iz = p.mass * p.lf * p.lr * p.inertia;
        let vy = this.vy[i] + ((yf * cs + yr) / p.mass - v0 * this.r[i]) * DT, r = (this.r[i] + (p.lf * yf * cs - p.lr * yr) / iz * DT) * (1 - p.damp * sp * DT);
        if (blend < 1) { const rk = v0 * sn / cs / wb, vk = rk * p.lr, soft = .25; vy = blend * vy + (1 - blend) * (this.vy[i] + (vk - this.vy[i]) * soft); r = blend * r + (1 - blend) * (this.r[i] + (rk - this.r[i]) * soft); }
        if (brk > .05 && v0 > 0 && vx < 0) vx = 0;
        r = Math.max(-5, Math.min(5, r));
        this.slip[i] = Math.max(Math.abs(ar), Math.abs(af)) * Math.min(1, sp / 6);
        const a = this.a[i] = wrap(this.a[i] + r * DT), ca = cos(a), sa = sin(a), dx = (vx * ca - vy * sa) * DT, dy = (vx * sa + vy * ca) * DT;
        this.x[i] += dx; this.y[i] += dy; this.vx[i] = vx; this.vy[i] = vy; this.r[i] = r;
        const d = Math.sqrt(dx * dx + dy * dy); this.dist[i] += d; this.speedSum[i] += d;
        if (this.slip[i] > .16 && sp > 8) this.slideTime[i] += DT;
        this.walls(i, t);
        this.locate(i, t);
    }
    /** Barrières : la coque est repoussée le long de la normale et la vitesse d'impact est absorbée. */
    walls(i, t) {
        const p = this.spec, ca = cos(this.a[i]), sa = sin(this.a[i]); let touch = false;
        for (let k = 0; k < 2; k++) {
            const o = k ? p.back : p.front, px = this.x[i] + ca * o, py = this.y[i] + sa * o, d = field(t, t.wall, px, py);
            if (d >= p.hull) continue;
            let nx = field(t, t.wall, px + 1, py) - field(t, t.wall, px - 1, py), ny = field(t, t.wall, px, py + 1) - field(t, t.wall, px, py - 1), l = Math.sqrt(nx * nx + ny * ny);
            if (l < 1e-6) { nx = t.x[this.node[i]] - px; ny = t.y[this.node[i]] - py; l = Math.sqrt(nx * nx + ny * ny) || 1; }
            nx /= l; ny /= l; touch = true;
            const push = Math.min(1.5, p.hull - d); this.x[i] += nx * push; this.y[i] += ny * push;
            const wx = this.vx[i] * ca - (this.vy[i] + this.r[i] * o) * sa, wy = this.vx[i] * sa + (this.vy[i] + this.r[i] * o) * ca, vn = wx * nx + wy * ny;
            if (vn >= 0) continue;
            if (vn < -2.2 && this.clock - this.hitAt[i] > .6) { this.hits[i]++; this.hitAt[i] = this.clock; }
            const arm = o * (ca * ny - sa * nx), im = 1 / p.mass, ii = 1 / (p.mass * 1.9), j = -1.22 * vn / (im + arm * arm * ii), tx = -ny, ty = nx, vt = wx * tx + wy * ty, jt = Math.max(-.32 * j, Math.min(.32 * j, -vt / (im * 1.6)));
            const ix = (nx * j + tx * jt) * im, iy = (ny * j + ty * jt) * im;
            this.vx[i] += ix * ca + iy * sa; this.vy[i] += -ix * sa + iy * ca; this.r[i] = Math.max(-5, Math.min(5, this.r[i] + (arm * j + o * (ca * ty - sa * tx) * jt) * ii * .7));
        }
        if (touch) this.wallTime[i] += DT;
    }
    /** Position sur le circuit : échantillon le plus proche, abscisse, écart latéral et surface. */
    locate(i, t) {
        const px = this.x[i], py = this.y[i], gx = Math.max(0, Math.min(t.w - 1, Math.round(px))), gy = Math.max(0, Math.min(t.h - 1, Math.round(py)));
        const k = t.near[gy * t.w + gx], dx = px - t.x[k], dy = py - t.y[k], lat = -dx * t.ty[k] + dy * t.tx[k], al = Math.abs(lat), h = t.half[k];
        this.node[i] = k; this.lat[i] = lat; this.s[i] = k * t.ds + Math.max(-t.ds, Math.min(t.ds, dx * t.tx[k] + dy * t.ty[k]));
        this.surf[i] = al <= h ? SURF.ASPHALT : al <= h + KERB && (lat > 0 ? t.kerbR : t.kerbL)[k] ? SURF.KERB : (lat > 0 ? t.gravR : t.gravL)[k] && al > h + KERB ? SURF.GRAVEL : SURF.GRASS;
    }
    /** Portes, tours, chronos et élimination. */
    referee(i, ps) {
        const t = this.track, L = t.length, now = this.clock, o = this.opt;
        let ds = this.s[i] - ps; if (ds > L / 2) ds -= L; else if (ds < -L / 2) ds += L;
        const sp = Math.abs(this.vx[i]), al = Math.abs(this.lat[i]), rel = wrap(this.a[i] - atan2(t.ty[this.node[i]], t.tx[this.node[i]]));
        this.time[i] = now;
        const gs = t.gates[this.gate[i]] * t.ds;
        let past = this.s[i] - gs; if (past > L / 2) past -= L; else if (past < -L / 2) past += L;
        const jump = Math.abs(ds) > 8;
        if (!jump && ds > 0 && past >= 0 && past - ds < 0 && al <= t.half[this.node[i]] + GATE_MARGIN) {
            const cross = now - DT * past / ds;
            if (this.gate[i] === 0) {
                if (this.passed[i] > 0) this.lap(i, cross);
                this.lapStart[i] = cross; this.offLap[i] = this.offTime[i]; this.lapHits0[i] = this.hits[i];
            }
            this.gateAt[i] = cross - this.lapStart[i];
            if (this.onGate) this.onGate(i, this.gate[i], cross);
            this.passed[i]++; this.gate[i] = (this.gate[i] + 1) % t.gates.length;
            past -= t.gateGap;
        }
        /* Progression en mètres utiles : portes franchies + avancée vers la suivante, seulement si la voiture est dans le bon tronçon. */
        if (this.passed[i] > 0 && past < 0 && past > -t.gateGap - 4) this.progress[i] = this.passed[i] * t.gateGap + past;
        if (this.progress[i] > this.best[i] + 1) { this.best[i] = this.progress[i]; this.bestAt[i] = now; this.spin[i] = 0; }
        this.spin[i] += this.r[i] * DT;
        if (sp > 3) this.moved[i] = 1;
        this.idle[i] = sp < .8 ? this.idle[i] + DT : 0;
        const away = this.surf[i] >= SURF.GRASS;
        if (away) { this.offTime[i] += DT; this.offNow[i] += DT; } else this.offNow[i] = 0;
        if (Math.abs(rel) > 2 && sp > 2) this.back[i] += DT;
        if (o.endless && this.state[i] === RUN) { if (now - this.bestAt[i] > 8) this.stop(i, OUT.LOST); return; }

        const still = now - this.bestAt[i];
        if (o.laps && this.laps[i] >= o.laps) this.stop(i, OUT.DONE);
        else if (this.hits[i] > o.collisions) this.stop(i, OUT.CRASH);
        else if (this.idle[i] > 2 && now > 2.5) this.stop(i, field(t, t.wall, this.x[i] + cos(this.a[i]) * (this.spec.front + 1.15), this.y[i] + sin(this.a[i]) * (this.spec.front + 1.15)) < 1 ? OUT.WALL : OUT.IDLE);
        else if (this.offNow[i] > o.offTrack) this.stop(i, OUT.OFFTRACK);
        else if (Math.abs(this.spin[i]) > TAU * 1.6 && still > 1.5) this.stop(i, OUT.CIRCLES);
        else if (still > o.stall) this.stop(i, Math.abs(rel) > 2 ? OUT.REVERSE : now - this.hitAt[i] < 1.5 ? OUT.WALL : OUT.LOST);
        else if (now >= o.maxTime) this.stop(i, OUT.TIME);
    }
    lap(i, at) {
        const time = at - this.lapStart[i], clean = this.hits[i] === this.lapHits0[i] && this.offTime[i] - this.offLap[i] < .05;
        this.laps[i]++; this.lapTime[i] = time; this.lapSum[i] += time; this.lapSq[i] += time * time; if (this.laps[i] === 1) this.firstLap[i] = time;
        if (clean) { this.cleanLaps[i]++; this.streak[i]++; } else this.streak[i] = 0;
        const record = !this.bestLap[i] || time < this.bestLap[i]; if (record) this.bestLap[i] = time;
        if (this.onLap) this.onLap(i, time, at, record, clean);
    }
    stop(i, why) { if (this.state[i] === RUN) { this.state[i] = why; this.alive--; } }

    /** Distance libre dans une direction : positive jusqu'au bord de la piste, négative (vers le retour en piste) quand la voiture est dehors. */
    cast(px, py, dx, dy, inside) {
        const t = this.track; let d = 0; this.casts++;
        if (inside) { for (let k = 0; k < 40; k++) { const e = field(t, t.edge, px + dx * d, py + dy * d); if (e < .12) return d; d += e > .6 ? e * .98 : .6; if (d >= RAY_RANGE) return RAY_RANGE; } return d; }
        for (let k = 0; k < 40; k++) { const qx = px + dx * d, qy = py + dy * d, e = field(t, t.edge, qx, qy); if (e > 0) return -d; if (field(t, t.wall, qx, qy) < 0) return -RAY_RANGE; d += e < -.8 ? -e : .8; if (d >= RAY_RANGE) return -RAY_RANGE; }
        return -RAY_RANGE;
    }
    /** Remplit les entrées du réseau : rayons normalisés puis mesures embarquées, toutes entre -1 et 1 environ. */
    sense(i) {
        const t = this.track, v = this.view, o = i * this.inputs, ca = cos(this.a[i]), sa = sin(this.a[i]), eye = this.spec.eye, px = this.x[i] + ca * eye, py = this.y[i] + sa * eye, inside = field(t, t.edge, px, py) >= .12;
        for (let k = 0; k < this.rays; k++) { const c = this.rayCos[k], s = this.raySin[k], d = this.cast(px, py, ca * c - sa * s, sa * c + ca * s, inside); v[o + k] = d >= 0 ? Math.sqrt(d / RAY_RANGE) : -Math.sqrt(-d / RAY_RANGE); }
        const n = this.node[i], q = o + this.rays, h = t.half[n], tn = t.gates[this.gate[i]], gx = t.x[tn] - this.x[i], gy = t.y[tn] - this.y[i];
        const near = (n + Math.round(22 / t.ds)) % t.n, far = (n + Math.round(62 / t.ds)) % t.n;
        v[q] = this.vx[i] / 60; v[q + 1] = this.vy[i] / 8; v[q + 2] = this.r[i] / 2;
        v[q + 3] = wrap(this.a[i] - atan2(t.ty[n], t.tx[n])) / 1.6;
        v[q + 4] = wrap(atan2(gy, gx) - this.a[i]) / PI; v[q + 5] = Math.min(1.5, Math.sqrt(gx * gx + gy * gy) / t.gateGap);
        v[q + 6] = Math.max(-2, Math.min(2, this.lat[i] / h)); v[q + 7] = this.surf[i] === SURF.ASPHALT ? 0 : this.surf[i] === SURF.KERB ? .3 : 1; v[q + 8] = Math.min(1.5, this.slip[i] * 3);
        v[q + 9] = Math.max(-1.5, Math.min(1.5, t.curv[near] * 28)); v[q + 10] = Math.max(-1.5, Math.min(1.5, t.curv[far] * 28));
    }
    /** Un pas pour toutes les voitures encore en piste. decide(i, view, offset) écrit cThr, cBrk et cSteer. */
    step(decide) {
        const think = this.steps % DECIDE === 0;
        for (let i = 0; i < this.n; i++) {
            if (this.state[i] !== RUN) continue;
            if (think) { this.sense(i); decide(i, this.view, i * this.inputs); }
            const ps = this.s[i]; this.move(i); this.referee(i, ps);
        }
        this.steps++;
    }
}

/** Banc d'essai : mesures obtenues avec la même physique que la course, sur une piste plate et infinie. */
export function bench(spec) {
    const flat = { x: [0], y: [0], tx: [1], ty: [0], half: [1e9], n: 1, ds: 1, length: 1e9, gates: [0], gateGap: 1e9, w: 2, h: 2, near: [0], edge: new Float32Array(4), wall: new Float32Array(4), curv: [0] };
    const s = new Sim(flat, spec, 1, { rays: 7 }); s.walls = () => { }; s.locate = () => { };
    const drive = (thr, brk, steer) => { s.cThr[0] = thr; s.cBrk[0] = brk; s.cSteer[0] = steer; s.move(0); }, reset = (v) => { for (const k of ['x', 'y', 'a', 'vy', 'r', 'steer', 'thr', 'brk', 'shift']) s[k][0] = 0; s.vx[0] = v; s.gear[0] = 1; };
    reset(0); let t100 = 0, k = 0; while (s.vx[0] < 27.778 && k < 3000) { drive(1, 0, 0); k++; } t100 = k * DT;
    for (k = 0; k < 4200; k++) drive(1, 0, 0); const top = s.vx[0] * 3.6;
    reset(27.778); s.gear[0] = 3; k = 0; while (s.vx[0] > .5 && k < 1200) { drive(0, 1, 0); k++; } const stop = s.x[0];
    let lat = 0; for (let q = 1; q <= 20; q++) { reset(25); for (k = 0; k < 150; k++) drive(s.vx[0] < 25 ? .6 : 0, 0, q / 20); lat = Math.max(lat, Math.abs(s.vx[0] * s.r[0]) / G); }
    reset(20); k = 0; while (s.steer[0] < .9 * steerReach(spec, 20) && k < 200) { drive(.2, 0, 1); k++; } const turn = k * DT;
    /* Changement d'appui à 100 km/h : gauche, droite, puis volant droit ; on retient l'angle de glisse maximal. */
    reset(27.778); let slide = 0; for (k = 0; k < 110; k++) { drive(.35, 0, k < 24 ? .8 : k < 54 ? -.8 : 0); slide = Math.max(slide, Math.abs(atan2(s.vy[0], Math.max(1, s.vx[0]))) * 180 / PI); }
    return { t100, top, stop, grip: lat, turn, slide, mass: spec.mass, power: spec.power / 735.5, radius: (spec.lf + spec.lr) / (sin(spec.steer) / cos(spec.steer)) };
}
