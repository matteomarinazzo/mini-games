import { radiusOf } from './city.js';

const TAU = Math.PI * 2;
const P = {
    hunter: { hunt: 46, det: 1, risk: 1, far: 30, local: 1, greed: 1.6 },
    harvester: { hunt: 13, det: 1.1, risk: .9, far: 70, local: 1.25, greed: .7 },
    prudent: { hunt: 9, det: 1.65, risk: 1.6, far: 40, local: 1, greed: .5 },
    competitive: { hunt: 22, det: 1.1, risk: 1, far: 55, local: 1.1, greed: 1 },
};

const eats = (a, b, sd = 0) => a.lvl - b.lvl >= 1 || a.R >= b.R * 1.2 || (sd > 0 && a.lvl === b.lvl && a.xp >= b.xp * sd && a.xp > b.xp);
const spd = (R) => 11.6 * Math.pow(Math.max(R, .8) / .8, -.075);

export class Brain {
    constructor(h, w, k) {
        this.h = h; this.w = w; this.base = P[h.prof] || P.harvester; this.tk = (k * .037) % .15;
        this.state = 'harvest'; this.tx = h.x; this.tz = h.z; this.obj = null; this.prey = null; this.path = []; this.slow = 0; this.ban = new Map(); this.pban = new Map();
        this.side = Math.random() < .5 ? 1 : -1; this.detour = 0; this.dx = 0; this.dz = 0; this.wob = Math.random() * TAU; this.sector = -1; this.chase = 0; this.stuck = 0;
        this.skill = .82 + Math.random() * .3;
    }
    get p() {
        const w = this.w, h = this.h, b = this.base, o = { ...b }, late = w.mode === 'royale' ? Math.min(1, w.t / 240) : 0;
        if (h.prof === 'competitive') {
            const rk = w.ranking().indexOf(h) + 1, tl = w.mode === 'classic' ? w.timeLeft : 999;
            if (rk <= 3) { o.hunt = 42; o.greed = 1.5; }
            else if (rk > 6 && tl < 60) { o.det = .7; o.risk = .6; o.hunt = 50; o.greed = 1.8; }
        }
        o.hunt += late * 40; o.det *= 1 - late * .25;
        return o;
    }
    update(dt) {
        this.tk -= dt; this.wob += dt * (.7 + Math.random() * .3);
        if (this.detour > 0) this.detour -= dt;
        if (this.state === 'hunt') this.chase += dt;
        if (this.tk <= 0) { this.tk = .11 + Math.random() * .07 / this.skill; this.think(); }
        this.steer(dt);
    }
    others(f) { for (const o of this.w.holes) if (o !== this.h && o.alive && o.dead <= 0) f(o, Math.hypot(o.x - this.h.x, o.z - this.h.z)); }
    think() {
        const h = this.h, w = this.w, p = this.p;
        let thr = null, td = 1e9, threats = [];
        this.others((o, d) => {
            if (eats(o, h, this.w.sd) && h.prot <= 0) { const det = (9 + 2.2 * o.R + spd(o.R) * .9) * p.det, e = d - o.R; if (e < det) { threats.push([o, e, det]); if (e / det < td) { td = e / det; thr = o; } } }
        });
        if (thr && td < 1) { this.state = 'flee'; this.flee(threats); return; }
        if (this.state === 'flee' && thr && td < 1.35) { this.flee(threats); return; }
        let prey = null, pv = 0;
        if (h.prot <= 0) this.others((o, d) => {
            if (!eats(h, o, this.w.sd) || o.prot > 0 || (this.pban.get(o) || 0) > w.t) return;
            const e = d - h.R, lim = p.hunt + h.R * 1.5;
            if (e > lim) return;
            const v = (o.lvl + 1) * (o === this.prey ? 1.6 : 1) / (e + 6) * p.greed;
            if (v > pv && !this.w.blocked(o.x, o.z, h.lvl, w.margin(h))) { pv = v; prey = o; }
        });
        if (prey && prey === this.prey && this.chase > 7) { this.pban.set(prey, w.t + 6); prey = null; }
        if (prey) {
            if (this.prey !== prey) this.chase = 0;
            this.prey = prey; this.state = 'hunt'; this.obj = null;
            const d = Math.hypot(prey.x - h.x, prey.z - h.z), t = Math.min(1.3, d / (spd(h.R) + 1)) * this.skill;
            this.goto(prey.x + prey.vx * t, prey.z + prey.vz * t, true);
            return;
        }
        if (this.prey) { this.prey = null; this.chase = 0; }
        this.harvest(p, threats);
    }
    flee(threats) {
        const h = this.h, w = this.w, e = w.margin(h);
        let best = null, bs = -1e9;
        for (let i = 0; i < 16; i++) {
            const a = i / 16 * TAU, dx = Math.cos(a), dz = Math.sin(a);
            let s = 0;
            for (const [o, ed, det] of threats) { const ax = h.x - o.x, az = h.z - o.z, l = Math.hypot(ax, az) || 1; s += (dx * ax + dz * az) / l * (1.5 - ed / det); }
            let free = 0; for (let k = 1; k <= 6; k++) { if (w.blocked(h.x + dx * k * 3, h.z + dz * k * 3, h.lvl, e)) break; free = k; }
            s += free / 6 * 1.4;
            const nx = h.x + dx * 20, nz = h.z + dz * 20; s -= (Math.max(0, Math.abs(nx) - w.H + 15) + Math.max(0, Math.abs(nz) - w.H + 15)) * .08;
            if (w.mode === 'royale') s -= Math.max(0, Math.hypot(nx, nz) - w.zoneR + 10) * .1;
            if (s > bs) { bs = s; best = [dx, dz]; }
        }
        this.path = []; this.obj = null;
        this.tx = h.x + best[0] * 25; this.tz = h.z + best[1] * 25;
    }
    harvest(p, threats) {
        const h = this.h, w = this.w, R = Math.min(h.R, radiusOf(h.lvl)), rl = (6 + 4.5 * R) * p.local, now = w.t;
        if (this.obj && (this.obj.st >= 2 || this.obj.lvl > h.lvl)) this.obj = null;
        const hx = h.vx, hz = h.vz, hs = Math.hypot(hx, hz) || 1;
        let best = null, bv = 0, n = 0;
        w.near(h.x, h.z, rl, (o) => {
            if (o.lvl > h.lvl || o.fr > R * .98 || (this.ban.get(o) || 0) > now) return;
            const dx = o.x - h.x, dz = o.z - h.z, d = Math.hypot(dx, dz) + .01;
            if (d > rl) return;
            let v = o.val / Math.pow(d + 1.5 + R * .2, 1.15) * (1.25 + (dx * hx + dz * hz) / (d * hs)) * (o === this.obj ? 1.5 : 1);
            for (const [t, , det] of threats) { const td = Math.hypot(o.x - t.x, o.z - t.z) - t.R; if (td < det * 1.2) v *= .3; }
            n++;
            if (v > bv) { bv = v; best = o; }
        });
        if (best) { this.obj = best; this.state = 'harvest'; this.goto(best.x, best.z, false); return; }
        this.obj = null;
        if (this.state === 'roam' && this.path.length && Math.random() > .08) return;
        let bs = -1, bk = -1;
        const claims = new Map(); for (const o of w.holes) if (o.brain && o !== h && o.brain.sector >= 0) claims.set(o.brain.sector, (claims.get(o.brain.sector) || 0) + 1);
        for (const S of w.sect) {
            let v = 0; for (let L = 1; L <= h.lvl; L++) v += S.v[L] * (L === h.lvl ? 1.4 : L < h.lvl - 3 ? .5 : 1);
            if (v <= 0) continue;
            const d = Math.hypot(S.x - h.x, S.z - h.z);
            let s = v / (d + p.far) * (1 - Math.min(.8, (claims.get(S.k) || 0) * .3)) * (.85 + Math.random() * .3);
            this.others((o, dd) => { if (eats(o, h, this.w.sd)) { const sd = Math.hypot(S.x - o.x, S.z - o.z); if (sd < 40) s *= 1 - (1 - sd / 40) * .6 * p.risk; } });
            if (w.mode === 'royale' && Math.hypot(S.x, S.z) > w.zoneR - 8) s *= .05;
            if (s > bs) { bs = s; bk = S.k; }
        }
        if (bk < 0) { this.sector = -1; this.state = 'roam'; const a = Math.random() * TAU; this.goto(h.x + Math.cos(a) * 40, h.z + Math.sin(a) * 40, false); return; }
        const S = w.sect[bk]; let sv = 0, sx = 0, sz = 0; for (let L = 1; L <= h.lvl; L++) { sv += S.v[L]; sx += S.sx[L]; sz += S.sz[L]; }
        this.sector = bk; this.state = 'roam';
        this.goto(sv > 0 ? sx / sv : S.x, sv > 0 ? sz / sv : S.z, false);
    }
    goto(x, z, direct) {
        const h = this.h, w = this.w;
        const far = Math.hypot(x - h.x, z - h.z);
        const same = Math.hypot(x - this.tx, z - this.tz) < 6 && this.path.length;
        this.tx = x; this.tz = z;
        if (same && !direct) return;
        this.path = [];
        if (far > 14 && this.ray(h.x, h.z, x, z)) this.route(x, z);
    }
    ray(x0, z0, x1, z1) {
        const h = this.h, w = this.w, e = w.margin(h), d = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(d / 2.5);
        for (let i = 1; i < n; i++) { const t = i / n; if (w.blocked(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, h.lvl, e)) return true; }
        return false;
    }
    route(x, z) {
        const nav = this.w.city.nav; if (!nav) return;
        const { xs, zs, ok } = nav, W = xs.length, Hn = zs.length, h = this.h;
        const near = (px, pz, los) => { let b = -1, bd = 1e9; for (let j = 0; j < Hn; j++) for (let i = 0; i < W; i++) { if (!ok[j * W + i]) continue; const d = Math.hypot(xs[i] - px, zs[j] - pz); if (d < bd && (!los || d < 8 || !this.ray(px, pz, xs[i], zs[j]))) { bd = d; b = j * W + i; } } return b; };
        let s = near(h.x, h.z, true); if (s < 0) s = near(h.x, h.z, false);
        const g = near(x, z, false); if (s < 0 || g < 0) return;
        const dist = new Float32Array(W * Hn).fill(1e9), prev = new Int32Array(W * Hn).fill(-1), done = new Uint8Array(W * Hn);
        dist[s] = 0;
        for (;;) {
            let u = -1, bd = 1e9; for (let k = 0; k < W * Hn; k++) if (!done[k] && dist[k] < bd) { bd = dist[k]; u = k; }
            if (u < 0 || u === g) break; done[u] = 1;
            const ui = u % W, uj = (u / W) | 0;
            for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const i = ui + di, j = uj + dj; if (i < 0 || j < 0 || i >= W || j >= Hn) continue; const v = j * W + i; if (!ok[v]) continue; const nd = bd + Math.hypot(xs[i] - xs[ui], zs[j] - zs[uj]); if (nd < dist[v]) { dist[v] = nd; prev[v] = u; } }
        }
        const pts = []; for (let k = g; k >= 0; k = prev[k]) { pts.unshift([xs[k % W], zs[(k / W) | 0]]); if (k === s) break; }
        this.path = pts;
    }
    steer(dt) {
        const h = this.h, w = this.w, e = w.margin(h), v = spd(h.R);
        let tx = this.tx, tz = this.tz;
        while (this.path.length) { const q = this.path[0], d = Math.hypot(q[0] - h.x, q[1] - h.z); if (d < 2.5 + h.R * .3 || (this.path.length > 1 && !this.ray(h.x, h.z, this.path[1][0], this.path[1][1]))) this.path.shift(); else { tx = q[0]; tz = q[1]; break; } }
        if (!this.path.length && this.ray(h.x, h.z, tx, tz) === false) { /* direct */ }
        let dx = tx - h.x, dz = tz - h.z; const d = Math.hypot(dx, dz);
        if (d < .05) { h.ix = h.iz = 0; return; }
        dx /= d; dz /= d;
        let mag = 1;
        if (this.state === 'harvest' && !this.path.length) mag = Math.max(.3, Math.min(1, d / (h.R * .9 + 1.2)));
        if (this.state !== 'harvest') { const s = Math.sin(this.wob) * .12; const c = Math.cos(s), sn = Math.sin(s); [dx, dz] = [dx * c - dz * sn, dx * sn + dz * c]; }
        this.others((o, od) => {
            if (od > o.R + h.R + 8) return;
            const ax = h.x - o.x, az = h.z - o.z, l = od || 1;
            if (eats(o, h, this.w.sd)) { const k = Math.max(0, 1 - (od - o.R) / (o.R + 10)) * 1.3; dx += ax / l * k; dz += az / l * k; }
            else if (!eats(h, o, this.w.sd)) { const k = Math.max(0, 1 - (od - o.R - h.R) / 4) * .5; dx += ax / l * k; dz += az / l * k; }
        });
        if (this.detour > 0) { dx = this.dx; dz = this.dz; }
        let l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
        const look = 1.5 + h.R * .45 + v * .3;
        if (w.blocked(h.x + dx * look, h.z + dz * look, h.lvl, e)) {
            let found = false;
            for (const a of [.45, .9, 1.35, 1.8, 2.3]) for (const sg of [this.side, -this.side]) {
                const c = Math.cos(a * sg), s = Math.sin(a * sg), nx = dx * c - dz * s, nz = dx * s + dz * c;
                if (!w.blocked(h.x + nx * look, h.z + nz * look, h.lvl, e) && !w.blocked(h.x + nx * look * .5, h.z + nz * look * .5, h.lvl, e)) { dx = nx; dz = nz; found = true; this.side = sg; break; }
                if (found) break;
            }
            if (!found) { dx = -dx; dz = -dz; }
        }
        h.ix = dx * mag; h.iz = dz * mag;
        const sp = Math.hypot(h.vx, h.vz);
        if (mag > .6 && sp < v * .3) this.slow += dt; else this.slow = Math.max(0, this.slow - dt * 2);
        if (this.slow > .5) {
            this.slow = 0; this.stuck++;
            if (this.obj) this.ban.set(this.obj, w.t + 6);
            this.obj = null; this.side = -this.side;
            const a = Math.atan2(dz, dx) + (Math.random() < .5 ? 1 : -1) * (1.2 + Math.random() * 1.2);
            this.dx = Math.cos(a); this.dz = Math.sin(a); this.detour = .7;
            if (this.stuck % 3 === 0) this.route(this.tx, this.tz); else this.path = [];
            this.tk = Math.min(this.tk, .05);
        }
    }
}
