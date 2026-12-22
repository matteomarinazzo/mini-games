import { TYPES, MAXL, radiusOf, capOf, objLevel, footR } from './city.js';
import { Brain } from './ai.js';

export const CLASSIC_T = 120, RESPAWN_T = 5, PROT_T = 2.2, COUNTDOWN = 3;
export const ZONE = { start: 150, dur: 170, min: 36, sudden: 30, hold: 150 };
const CELL = 6, SECT = 30, SC = 16;
export const VAL = (L) => Math.pow(1.9, L - 1);
export const NEED = (L) => (globalThis.NK ? globalThis.NK(L) : (5 + 1.2 * L) * Math.pow(1.82, L - 1) * .55);
export const XP_AT = []; { let s = 0; XP_AT[1] = 0; for (let L = 1; L <= MAXL; L++) { s += NEED(L); XP_AT[L + 1] = s; } }
export const levelOf = (xp) => { let L = 1; while (L < MAXL && xp >= XP_AT[L + 1]) L++; return L; };
export const progressOf = (xp, L) => (L >= MAXL ? 1 : (xp - XP_AT[L]) / (XP_AT[L + 1] - XP_AT[L]));
export const speedOf = (R) => 11.6 * Math.pow(Math.max(R, .8) / .8, -.075);
// Mort subite (Battle Royale, zone au minimum) : à niveau égal, la masse décide (20 % de plus, puis toute avance).
export const canEat = (a, b, sd = 0) => a.lvl - b.lvl >= 1 || a.R >= b.R * 1.2 || (sd > 0 && a.lvl === b.lvl && a.xp >= b.xp * sd && a.xp > b.xp);
const NAMES = ['Nova', 'Orbit', 'Quasar', 'Pulsar', 'Nébula', 'Zénith', 'Comète', 'Astra', 'Vega', 'Sirius', 'Kosmo', 'Éclipse', 'Photon', 'Gravité', 'Abysse', 'Météore', 'Cosmo', 'Lyra', 'Titan', 'Hélios', 'Draco', 'Andro', 'Rigel', 'Altaïr'];
export const PROFILES = ['hunter', 'harvester', 'prudent', 'competitive'];

export class World {
    constructor(city, mode, o = {}) {
        this.city = city; this.mode = mode; this.H = city.H; this.t = 0; this.cd = o.countdown ?? COUNTDOWN; this.over = false; this.ev = [];
        this.zoneR = this.H * 1.5; this.sd = 0;
        this.objs = city.objs.map((d, i) => {
            const T = TYPES[d.t], s = d.s, sy = d.sy, lvl = objLevel(T, s, sy), fr = footR(T, s), re = Math.max(fr, T.h * sy * .32);
            const val = Math.max(1, Math.round(VAL(lvl) * (.55 + .45 * Math.min(1, Math.pow(re / capOf(lvl), 1.5))) * 10) / 10);
            return { i, t: d.t, T, x: d.x, z: d.z, y: d.y, r: d.r, s, sy, c: d.c, hx: T.hx * s, hz: T.hz * s, h: T.h * sy, round: !!T.r, fr, lvl, val, solid: !!T.solid, cs: Math.cos(d.r), sn: Math.sin(d.r), st: 0, tipF: -1, tip: 0, phi: 0 };
        });
        const n = this.gn = Math.ceil(2 * this.H / CELL) + 1, sn = this.sn = Math.ceil(2 * this.H / SECT) + 1, scn = this.scn = Math.ceil(2 * this.H / SC) + 1;
        this.cells = Array.from({ length: n * n }, () => []);
        this.sect = Array.from({ length: sn * sn }, (_, k) => ({ k, x: ((k % sn) + .5) * SECT - this.H, z: (Math.floor(k / sn) + .5) * SECT - this.H, v: new Float32Array(MAXL + 2), sx: new Float32Array(MAXL + 2), sz: new Float32Array(MAXL + 2), n: new Uint16Array(MAXL + 2) }));
        this.scells = Array.from({ length: scn * scn }, () => []);
        this.left = 0;
        for (const o of this.objs) {
            this.cells[this.ci(o.x, o.z)].push(o.i);
            const S = this.sect[this.si(o.x, o.z)]; S.v[o.lvl] += o.val; S.sx[o.lvl] += o.x * o.val; S.sz[o.lvl] += o.z * o.val; S.n[o.lvl]++; this.left++;
            if (o.solid) { const e = o.round ? o.fr : Math.abs(o.cs) * o.hx + Math.abs(o.sn) * o.hz, f = o.round ? o.fr : Math.abs(o.sn) * o.hx + Math.abs(o.cs) * o.hz; this.scan(o.x - e - 3, o.z - f - 3, o.x + e + 3, o.z + f + 3, (k) => this.scells[k].push(o)); }
        }
        this.falling = []; this.tipping = [];
        const pr = o.profiles || PROFILES, names = [...NAMES].sort(() => Math.random() - .5), sp = [...city.spawns].sort(() => Math.random() - .5);
        this.holes = [];
        const N = o.n ?? 13;
        for (let k = 0; k < N; k++) {
            const me = k === 0 && !o.noPlayer, p = sp[k % sp.length];
            const h = { id: k, me, name: me ? (o.name || 'Toi') : names[k % names.length], prof: me ? null : pr[(k - 1 + pr.length) % pr.length], x: p[0], z: p[1], vx: 0, vz: 0, ix: 0, iz: 0, lvl: 1, xp: 0, score: 0, R: radiusOf(1), Rv: 0, alive: true, dead: 0, prot: 0, kills: 0, deaths: 0, place: 0, skin: o.skins ? o.skins[k] : null, st: { eat: 0, car: 0, tree: 0, bld: 0, veh: 0, maxL: 1 }, last: 0, lvT: 0 };
            if (!me) h.brain = new Brain(h, this, k);
            this.holes.push(h);
        }
        this.player = this.holes.find((h) => h.me) || null;
    }
    ci(x, z) { const n = this.gn; return Math.min(n - 1, Math.max(0, Math.floor((z + this.H) / CELL))) * n + Math.min(n - 1, Math.max(0, Math.floor((x + this.H) / CELL))); }
    si(x, z) { const n = this.sn; return Math.min(n - 1, Math.max(0, Math.floor((z + this.H) / SECT))) * n + Math.min(n - 1, Math.max(0, Math.floor((x + this.H) / SECT))); }
    scan(x0, z0, x1, z1, f) { const n = this.scn, H = this.H, c = (v) => Math.min(n - 1, Math.max(0, Math.floor((v + H) / SC))); for (let j = c(z0); j <= c(z1); j++) for (let i = c(x0); i <= c(x1); i++) f(j * n + i); }
    near(x, z, r, f) {
        const n = this.gn, H = this.H, c = (v) => Math.min(n - 1, Math.max(0, Math.floor((v + H) / CELL)));
        for (let j = c(z - r); j <= c(z + r); j++) for (let i = c(x - r); i <= c(x + r); i++) { const L = this.cells[j * n + i]; for (let k = 0; k < L.length; k++) { const o = this.objs[L[k]]; if (o.st < 2) f(o); } }
    }
    // Un trou de niveau lvl peut-il occuper ce point (centre), avec la marge e ?
    blocked(x, z, lvl, e) {
        const H = this.H; if (Math.abs(x) > H - 1 || Math.abs(z) > H - 1) return true;
        const n = this.scn, k = Math.min(n - 1, Math.max(0, Math.floor((z + H) / SC))) * n + Math.min(n - 1, Math.max(0, Math.floor((x + H) / SC)));
        for (const o of this.scells[k]) { if (o.st >= 2 || o.lvl <= lvl) continue; const dx = x - o.x, dz = z - o.z; if (o.round) { if (dx * dx + dz * dz < (o.fr + e) * (o.fr + e)) return true; continue; } const lx = o.cs * dx - o.sn * dz, lz = o.sn * dx + o.cs * dz; if (Math.abs(lx) < o.hx + e && Math.abs(lz) < o.hz + e) return true; }
        return false;
    }
    margin(h) { return Math.min(h.R * .32, 2.6); }
    collide(h) {
        const H = this.H, e = this.margin(h), n = this.scn;
        for (let it = 0; it < 2; it++) {
            const k = Math.min(n - 1, Math.max(0, Math.floor((h.z + H) / SC))) * n + Math.min(n - 1, Math.max(0, Math.floor((h.x + H) / SC)));
            for (const o of this.scells[k]) {
                if (o.st >= 2 || o.lvl <= h.lvl) continue;
                const dx = h.x - o.x, dz = h.z - o.z;
                if (o.round) { const d = Math.hypot(dx, dz), m = o.fr + e; if (d < m && d > 1e-4) { h.x = o.x + dx / d * m; h.z = o.z + dz / d * m; const vn = (h.vx * dx + h.vz * dz) / d; if (vn < 0) { h.vx -= vn * dx / d; h.vz -= vn * dz / d; } } continue; }
                let lx = o.cs * dx - o.sn * dz, lz = o.sn * dx + o.cs * dz; const px = o.hx + e - Math.abs(lx), pz = o.hz + e - Math.abs(lz);
                if (px <= 0 || pz <= 0) continue;
                let nx, nz; if (px < pz) { lx += Math.sign(lx || 1) * px; nx = o.cs * Math.sign(lx); nz = -o.sn * Math.sign(lx); } else { lz += Math.sign(lz || 1) * pz; nx = o.sn * Math.sign(lz); nz = o.cs * Math.sign(lz); }
                h.x = o.x + o.cs * lx + o.sn * lz; h.z = o.z - o.sn * lx + o.cs * lz;
                const vn = h.vx * nx + h.vz * nz; if (vn < 0) { h.vx -= vn * nx; h.vz -= vn * nz; }
            }
        }
        const m = H - 1; h.x = Math.max(-m, Math.min(m, h.x)); h.z = Math.max(-m, Math.min(m, h.z));
        if (this.mode === 'royale') { const d = Math.hypot(h.x, h.z), zr = Math.max(4, this.zoneR); if (d > zr) { h.x *= zr / d; h.z *= zr / d; } }
    }
    get timeLeft() { return Math.max(0, CLASSIC_T - this.t); }
    get alive() { return this.holes.filter((h) => h.alive).length; }
    step(dt) {
        this.frame = (this.frame || 0) + 1;
        if (this.over) return;
        if (this.cd > 0) { this.cd -= dt; if (this.cd <= 0) this.ev.push({ e: 'go' }); for (const h of this.holes) this.anim(h, dt); return; }
        this.t += dt;
        if (this.mode === 'royale' && this.t > ZONE.start) {
            this.zoneR = Math.max(ZONE.min, this.H * 1.5 - (this.H * 1.5 - ZONE.min) * Math.min(1, (this.t - ZONE.start) / ZONE.dur));
            const end = ZONE.start + ZONE.dur; if (this.t > end) { this.zoneR = Math.max(4, ZONE.min - (ZONE.min - 4) * Math.min(1, (this.t - end) / 60)); if (!this.sd) this.ev.push({ e: 'sudden' }); this.sd = this.t > end + ZONE.sudden ? 1.0001 : 1.2; }
        }
        for (const h of this.holes) {
            if (!h.alive) continue;
            if (h.dead > 0) { h.dead -= dt; if (h.dead <= 0) this.respawn(h); continue; }
            if (h.prot > 0) h.prot -= dt;
            if (h.brain) h.brain.update(dt);
            const v = speedOf(h.R), l = Math.hypot(h.ix, h.iz), m = l > 1 ? 1 / l : 1, k = Math.min(1, dt * 9);
            h.vx += (h.ix * m * v - h.vx) * k; h.vz += (h.iz * m * v - h.vz) * k;
            h.x += h.vx * dt; h.z += h.vz * dt;
            this.collide(h);
            this.anim(h, dt);
            this.absorb(h);
        }
        for (const o of this.tipping) if (o.tipF !== this.frame && o.st === 1) { o.st = 0; o.tip = 0; this.ev.push({ e: 'untip', o }); }
        this.tipping = this.tipping.filter((o) => o.st === 1);
        this.fall(dt);
        this.captures();
        this.checkEnd();
    }
    anim(h, dt) {
        const Rt = radiusOf(h.lvl); h.Rv += ((Rt - h.R) * 90 - h.Rv * 11) * dt; h.R += h.Rv * dt; if (Math.abs(Rt - h.R) < .002 && Math.abs(h.Rv) < .01) h.R = Rt;
        h.lvT = Math.max(0, h.lvT - dt);
    }
    absorb(h) {
        const R = Math.min(h.R, radiusOf(h.lvl) * 1.03), R2 = R * R;
        this.near(h.x, h.z, R, (o) => {
            if (o.lvl > h.lvl) return;
            const dx = o.x - h.x, dz = o.z - h.z, d2 = dx * dx + dz * dz;
            if (d2 > R2) return;
            let far; if (o.round) far = Math.sqrt(d2) + o.fr; else { const lx = o.cs * dx - o.sn * dz, lz = o.sn * dx + o.cs * dz; far = Math.hypot(Math.abs(lx) + o.hx, Math.abs(lz) + o.hz); }
            if (far <= R) { this.startFall(o, h); return; }
            if (o.st === 1 && o.tipH !== h && o.tipF === this.frame) return;
            const d = Math.sqrt(d2), a = Math.min(.42, (R - d) / Math.max(.5, o.fr) * .35);
            if (o.st === 0) { o.st = 1; this.tipping.push(o); this.ev.push({ e: 'tip', o }); }
            o.tipF = this.frame; o.tipH = h; o.tip = a; o.phi = Math.atan2(dz, dx);
        });
    }
    startFall(o, h) {
        const was = o.st; o.st = 2; o.owner = h; o.fx = o.x - h.x; o.fz = o.z - h.z; o.fy = o.y; o.vy = 0; o.tilt = was === 1 ? o.tip : 0; o.phi = Math.atan2(o.fz, o.fx); o.paid = false; o.wx = o.x; o.wz = o.z;
        this.falling.push(o);
        this.cells[this.ci(o.x, o.z)] = this.cells[this.ci(o.x, o.z)].filter((i) => i !== o.i);
        const S = this.sect[this.si(o.x, o.z)]; S.v[o.lvl] -= o.val; S.sx[o.lvl] -= o.x * o.val; S.sz[o.lvl] -= o.z * o.val; S.n[o.lvl]--; this.left--;
        this.ev.push({ e: 'absorb', o, h, was });
    }
    fall(dt) {
        for (const o of this.falling) {
            const h = o.owner, live = h.alive && h.dead <= 0, k = Math.exp(-dt * (3 + 6 / Math.max(1, h.R)));
            o.fx *= k; o.fz *= k;
            o.vy += (22 + h.R * 2.2) * dt; o.fy -= o.vy * dt;
            o.tilt = Math.min(1.35, o.tilt + dt * (1.6 + 4 / Math.max(1, o.fr)));
            if (live) { o.wx = h.x + o.fx; o.wz = h.z + o.fz; }
            if (!o.paid && o.fy + o.h * .5 < 0) { o.paid = true; if (live) this.credit(h, o); }
            if (o.fy < -(o.h + h.R * 1.8 + 2)) { o.st = 3; this.ev.push({ e: 'gone', o }); }
        }
        this.falling = this.falling.filter((o) => o.st === 2);
    }
    gain(h, xp, pts) {
        h.xp += xp; h.score += Math.round(pts);
        const L = levelOf(h.xp);
        if (L > h.lvl) { h.lvl = L; h.lvT = 1; h.st.maxL = Math.max(h.st.maxL, L); this.ev.push({ e: 'level', h }); }
    }
    credit(h, o) {
        h.last = this.t; h.st.eat++;
        const c = o.T.cat; if (c === 'car') h.st.car++; else if (c === 'tree') h.st.tree++; else if (c === 'building') h.st.bld++; if (c === 'car' || c === 'veh' || c === 'boat') h.st.veh++;
        this.gain(h, o.val, o.val * 10);
        this.ev.push({ e: 'credit', o, h });
    }
    captures() {
        const A = this.holes;
        for (const a of A) {
            if (!a.alive || a.dead > 0) continue;
            for (const b of A) {
                if (a === b || !b.alive || b.dead > 0 || b.prot > 0 || !canEat(a, b, this.sd)) continue;
                const d = Math.hypot(a.x - b.x, a.z - b.z);
                if (d + b.R * .45 > a.R) continue;
                this.kill(a, b);
            }
        }
    }
    kill(a, b) {
        a.kills++; b.deaths++;
        const xp = b.xp * .3 + VAL(b.lvl) * 3, pts = 250 * b.lvl + b.score * .12;
        this.gain(a, xp, pts);
        b.killer = a; b.vx = b.vz = 0; b.deathT = this.t;
        if (this.mode === 'royale') { b.place = this.alive; b.alive = false; this.ev.push({ e: 'elim', a, b }); }
        else { b.dead = RESPAWN_T; this.ev.push({ e: 'eaten', a, b }); }
    }
    respawn(h) {
        h.xp = Math.floor(h.xp * .7); h.lvl = levelOf(h.xp); h.R = radiusOf(h.lvl) * .3; h.Rv = 0; h.prot = PROT_T;
        const nav = this.city.nav, cand = [];
        for (let j = 0; j < nav.zs.length; j++) for (let i = 0; i < nav.xs.length; i++) if (nav.ok[j * nav.xs.length + i]) cand.push([nav.xs[i], nav.zs[j]]);
        let best = cand[0], bd = -1;
        for (const c of cand) { let m = 1e9; for (const o of this.holes) if (o !== h && o.alive && o.dead <= 0 && o.lvl > h.lvl) m = Math.min(m, Math.hypot(o.x - c[0], o.z - c[1]) - o.R); m += Math.random() * 30; if (m > bd) { bd = m; best = c; } }
        h.x = best[0]; h.z = best[1]; h.vx = h.vz = 0;
        this.ev.push({ e: 'respawn', h });
    }
    ranking() {
        const A = [...this.holes];
        if (this.mode === 'classic') return A.sort((a, b) => b.score - a.score || b.lvl - a.lvl);
        return A.sort((a, b) => (b.alive - a.alive) || (a.alive ? b.xp - a.xp : a.place - b.place));
    }
    checkEnd() {
        if (this.mode === 'classic') { if (this.t >= CLASSIC_T) this.end(); return; }
        const n = this.alive;
        if (n <= 1 || this.t > ZONE.start + ZONE.dur + ZONE.hold) this.end();
    }
    end() {
        if (this.over) return;
        this.over = true;
        const r = this.ranking(); r.forEach((h, i) => { if (h.alive || this.mode === 'classic') h.place = i + 1; });
        this.ev.push({ e: 'end', winner: r[0] });
    }
}
