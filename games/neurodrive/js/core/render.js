// NeuroDrive – render.js : caméra, décor en tuiles, voitures, effets, capteurs et schéma du réseau. Lecture seule : rien ici n'agit sur la simulation.
import { TrackArt, drawCar, carShadow, curve } from './art.js';
import { FIELDS, STRIDE } from './worker.js';
import { RAY_SETS, RAY_RANGE, EXTRA_INPUTS, VEHICLES } from './config.js';
import { REPLAY_STRIDE } from './trainer.js';

const TAU = Math.PI * 2, K = Object.fromEntries(FIELDS.map((f, i) => [f, i])), TILE = 512, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export { K };
export const POP_COLORS = ['#e06c5c', '#5aa9e6', '#e0a04a', '#4fc3a1', '#b07be0', '#d8cf5a', '#7d87e8', '#8fcf5f', '#dd74b5', '#c9d3da', '#e08a6a', '#62c6d8'];
export const QUALITY = { low: { dpr: 1, tiles: 24, decor: false, shadows: false, parts: 0, skids: 300 }, medium: { dpr: 1.5, tiles: 40, decor: true, shadows: false, parts: 70, skids: 800 }, high: { dpr: 2, tiles: 72, decor: true, shadows: true, parts: 170, skids: 1600 } };
/** Du plus lent au plus rapide : orange, jaune pâle, vert, cyan. */
export const SPEED_COLORS = ['#ff7a3d', '#ffb25a', '#e6dc7a', '#93e58a', '#4ddfb4', '#28c9f2'];
const speedClass = (v) => clamp(Math.floor((v - 9) / 7), 0, 5);

export class Scene {
    constructor(canvas, track, o = {}) {
        this.c = canvas; this.x = canvas.getContext('2d', { alpha: false }); this.track = track; this.art = new TrackArt(track);
        this.opt = { particles: true, shadows: true, skids: true, decor: true, sensors: false, trails: true, vectors: false, gates: false, ghost: true, values: false, ...o };
        this.cam = { mode: 'full', x: track.w / 2, y: track.h / 2, z: 1, tx: track.w / 2, ty: track.h / 2, tz: 1, zoom: 9, snap: true }; this.pad = { l: 0, r: 0, t: 0, b: 0 };
        this.looks = new Map(); this.tiles = new Map(); this.sprites = new Map(); this.skids = []; this.parts = []; this.trail = []; this.pick = -1; this.lead = -1; this.cost = 0; this.setQuality(o.quality || 'high');
        const s = document.createElement('canvas'); s.width = s.height = 64; const g = s.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.5, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); this.puff = {}; for (const [k, c] of [['dust', '#a08c66'], ['smoke', '#c4ced6'], ['spark', '#ffb054']]) { const q = document.createElement('canvas'); q.width = q.height = 64; const h = q.getContext('2d'); h.drawImage(s, 0, 0); h.globalCompositeOperation = 'source-in'; h.fillStyle = c; h.fillRect(0, 0, 64, 64); this.puff[k] = q; }
    }
    /** Change de circuit (pilote polyvalent) en gardant les décors déjà dessinés. */
    setTrack(track) {
        if (track === this.track) return; this.looks.set(this.track.id, { art: this.art, tiles: this.tiles, base: this.base }); const o = this.looks.get(track.id);
        this.track = track; this.art = o ? o.art : new TrackArt(track); this.art.turn = this.turn; this.tiles = o ? o.tiles : new Map(); this.base = o ? o.base : null; this.skids = []; this.parts = []; this.trail = []; this.prev = null; this.resize(); this.cam.x = this.cam.tx = track.w / 2; this.cam.y = this.cam.ty = track.h / 2; this.cam.snap = true;
    }
    setQuality(q) { if (this.level === q) return; this.level = q; this.q = QUALITY[q]; this.flush(); this.resize(); }
    set(o) { const redo = ['decor', 'shadows'].some((k) => k in o && o[k] !== this.opt[k]); Object.assign(this.opt, o); if (redo) this.flush(); }
    flush() { this.looks.clear(); this.tiles.clear(); this.base = null; this.sprites.clear(); }
    resize() { const r = this.c.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, this.q.dpr); this.w = Math.max(1, r.width); this.h = Math.max(1, r.height); if (this.c.width !== Math.round(this.w * d) || this.c.height !== Math.round(this.h * d)) { this.c.width = Math.round(this.w * d); this.c.height = Math.round(this.h * d); } this.d = d; const aw = this.w - this.pad.l - this.pad.r, ah = this.h - this.pad.t - this.pad.b, turn = ah > aw * 1.12; if (turn !== this.turn) { this.turn = this.art.turn = turn; this.looks.clear(); this.tiles.clear(); this.base = null; this.cam.snap = true; } this.fit = turn ? Math.min(aw / (this.track.h + 18), ah / (this.track.w + 14)) : Math.min(aw / (this.track.w + 14), ah / (this.track.h + 18)); }
    /** Écran tenu en hauteur : le circuit est tourné d'un quart de tour pour occuper la place disponible. */
    span() { const c = this.cam, l = c.ox / c.z, r = (this.w - c.ox) / c.z, t = c.oy / c.z, b = (this.h - c.oy) / c.z; return this.turn ? [c.x - t, c.y - r, c.x + b, c.y + l] : [c.x - l, c.y - t, c.x + r, c.y + b]; }

    /* ─── Images reçues ─── */
    push(f) {
        const old = this.cur; const same = old && old.gen === f.gen && old.heat === f.heat; if (!same) this.trail = [];
        if (this.prev && this.prev.b !== f.b) this.free = this.prev.b; this.prev = same && old.n === f.n && f.clock >= old.clock && f.clock - old.clock < .35 ? old : null; if (old && !this.prev) this.free = old.b;
        f.at = performance.now(); this.gap = old ? clamp(f.at - old.at, 6, 90) : 16; this.cur = f; if (this.prev) this.effects(this.prev, f);
        if (f.detail) this.detail = f.detail; const p = this.focus; if (p !== this.trailOf) { this.trail = []; this.trailOf = p; } if (p >= 0 && p < f.n && f.b[p * STRIDE + K.state] === 0) { const o = p * STRIDE, l = this.trail, e = l[l.length - 1]; const gap = e ? (e[0] - f.b[o]) ** 2 + (e[1] - f.b[o + 1]) ** 2 : 9; if (gap > 260) l.length = 0; if (gap > 2.2) { l.push([f.b[o], f.b[o + 1], f.b[o + K.vx]]); if (l.length > 1800) l.splice(0, 300); } }
        const b = this.free; this.free = null; return b;
    }
    get focus() { return this.pick >= 0 ? this.pick : this.lead; }
    select(i) { this.pick = i; this.trail = []; this.detail = null; }
    effects(a, f) {
        const q = this.q, many = f.n > 60; if (f.clock - a.clock <= 0) return;
        for (let i = 0; i < f.n; i++) {
            const o = i * STRIDE; if (a.b[o + K.state] !== 0) continue; const x = f.b[o], y = f.b[o + 1], v = Math.abs(f.b[o + K.vx]), sf = f.b[o + K.surf], sl = f.b[o + K.slip], an = f.b[o + 2], hit = f.b[o + K.hits] > a.b[o + K.hits], focus = i === this.pick || i === this.lead;
            if (this.opt.skids && v > 7 && (sl > .17 || (sf >= 2 && !many)) && (!many || focus || i % 3 === 0)) for (const s of [.74, -.74]) { const ca = Math.cos(an), sa = Math.sin(an), pa = a.b[o + 2], cb = Math.cos(pa), sb = Math.sin(pa); this.skids.push([a.b[o] - cb * 1.4 - sb * s, a.b[o + 1] - sb * 1.4 + cb * s, x - ca * 1.4 - sa * s, y - sa * 1.4 + ca * s, sf >= 2 ? 1 : 0]); }
            if (!this.opt.particles || !q.parts || (many && !focus && !hit)) continue;
            if (hit) for (let k = 0; k < 9; k++) this.puffs('spark', x + Math.cos(an) * 1.8, y + Math.sin(an) * 1.8, .35, 7, .35);
            if (sf >= 2 && v > 6 && Math.random() < .5) this.puffs('dust', x - Math.cos(an) * 2, y - Math.sin(an) * 2, 1.5, 1.6, .9); else if (sl > .3 && v > 9 && Math.random() < .5) this.puffs('smoke', x - Math.cos(an) * 1.6, y - Math.sin(an) * 1.6, 1.3, 1, .8);
        }
        if (this.skids.length > q.skids) this.skids.splice(0, this.skids.length - q.skids);
    }
    puffs(k, x, y, r, v, life) { if (this.parts.length >= this.q.parts) this.parts.shift(); const a = Math.random() * TAU; this.parts.push({ k, x, y, r, vx: Math.cos(a) * v * Math.random(), vy: Math.sin(a) * v * Math.random(), life, t: 0 }); }
    clear() { this.skids = []; this.parts = []; this.trail = []; this.cur = this.prev = null; }

    /* ─── Caméra ─── */
    mode(m) { this.cam.mode = m; this.cam.snap = false; if (m === 'free') { this.cam.tx = this.cam.x; this.cam.ty = this.cam.y; this.cam.tz = this.cam.z; } }
    aim(dt) {
        const c = this.cam, f = this.cur, cx = this.track.w / 2, cy = this.track.h / 2; let who = c.mode === 'best' ? this.lead : c.mode === 'pick' ? this.pick : -1;
        if (this.follow) { c.tx = this.follow.x; c.ty = this.follow.y; c.tz = Math.max(this.fit * 1.2, c.zoom); }
        else if (who >= 0 && f && who < f.n) { const o = who * STRIDE, v = f.b[o + K.vx]; c.tx = f.b[o] + Math.cos(f.b[o + 2]) * v * .32; c.ty = f.b[o + 1] + Math.sin(f.b[o + 2]) * v * .32; c.tz = Math.max(this.fit * 1.2, c.zoom); }
        else if (c.mode !== 'free') { c.tx = cx; c.ty = cy; c.tz = this.fit; }
        const near = c.mode === 'free' ? 16 : 5, k = c.snap ? 1 : 1 - Math.exp(-dt * near), kz = c.snap ? 1 : 1 - Math.exp(-dt * (c.mode === 'free' ? 16 : 3.2)); c.snap = false;
        c.z += (c.tz - c.z) * kz; c.x += (c.tx - c.x) * k; c.y += (c.ty - c.y) * k;
        c.ox = (this.w + this.pad.l - this.pad.r) / 2; c.oy = (this.h + this.pad.t - this.pad.b) / 2;
    }
    zoom(f, px, py) { const c = this.cam; if (c.mode === 'best' || c.mode === 'pick') { c.zoom = clamp(c.zoom * f, 2.2, 34); return; } if (c.mode !== 'free') this.mode('free'); const z = clamp(c.tz * f, this.fit * .7, 40), sx = (px ?? c.ox) - c.ox, sy = (py ?? c.oy) - c.oy, ux = this.turn ? sy : sx, uy = this.turn ? -sx : sy; c.tx += ux / c.tz - ux / z; c.ty += uy / c.tz - uy / z; c.tz = z; this.bound(); }
    pan(dx, dy) { const c = this.cam; if (c.mode !== 'free') this.mode('free'); c.tx -= (this.turn ? dy : dx) / c.tz; c.ty -= (this.turn ? -dx : dy) / c.tz; this.bound(); }
    bound() { const c = this.cam; c.tx = clamp(c.tx, -40, this.track.w + 40); c.ty = clamp(c.ty, -40, this.track.h + 40); }
    world(px, py) { const c = this.cam, sx = (px - c.ox) / c.z, sy = (py - c.oy) / c.z; return this.turn ? [c.x + sy, c.y - sx] : [c.x + sx, c.y + sy]; }
    /** Voiture la plus proche d'un point de l'écran, en privilégiant celles qui roulent. */
    carAt(px, py) { const f = this.cur; if (!f) return -1; const [x, y] = this.world(px, py), lim = Math.max(5, 26 / this.cam.z); let best = -1, bd = lim * lim; for (let i = 0; i < f.n; i++) { const o = i * STRIDE, d = ((f.b[o] - x) ** 2 + (f.b[o + 1] - y) ** 2) * (f.b[o + K.state] === 0 ? 1 : 4); if (d < bd) { bd = d; best = i; } } return best; }

    /* ─── Décor ─── */
    paint(ctx, x, y, w, h, z) { this.art.paint(ctx, [x, y, x + w, y + h], z, { decor: this.opt.decor && this.q.decor, shadows: this.opt.shadows && this.q.shadows }); }
    ground() {
        const c = this.cam, g = this.x, z = c.z * this.d, M = 210;
        if (!this.base) { const s = Math.min(1.8, 1900 / (this.track.w + M * 2)); this.base = document.createElement('canvas'); this.base.width = Math.round((this.track.w + M * 2) * s); this.base.height = Math.round((this.track.h + M * 2) * s); const b = this.base.getContext('2d', { alpha: false }); b.setTransform(s, 0, 0, s, M * s, M * s); this.paint(b, -M, -M, this.track.w + M * 2, this.track.h + M * 2, s); }
        g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = this.art.look.ground; g.fillRect(0, 0, this.c.width, this.c.height);
        if (this.turn) g.setTransform(0, z, -z, 0, (c.ox + c.y * c.z) * this.d, (c.oy - c.x * c.z) * this.d); else g.setTransform(z, 0, 0, z, (c.ox - c.x * c.z) * this.d, (c.oy - c.y * c.z) * this.d); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
        g.drawImage(this.base, -M, -M, this.track.w + M * 2, this.track.h + M * 2);
        const bz = Math.pow(2, Math.ceil(Math.log2(Math.max(.5, z)) * 2 - .05) / 2), [x0, y0, x1, y1] = this.span(); let budget = this.cost > 20 ? 1 : 3;
        if (this.bz !== bz) { this.oz = this.bz; this.bz = bz; }
        const seen = (b, make) => { const s = TILE / b; let full = true; for (let j = Math.floor(Math.max(y0, -M) / s); j * s < Math.min(y1, this.track.h + M); j++) for (let i = Math.floor(Math.max(x0, -M) / s); i * s < Math.min(x1, this.track.w + M); i++) { const k = b.toFixed(3) + ':' + i + ':' + j; let t = this.tiles.get(k); if (!t) { full = false; if (!make || budget <= 0) continue; budget--; t = document.createElement('canvas'); t.width = t.height = TILE + 2; const u = t.getContext('2d', { alpha: false }); u.setTransform(b, 0, 0, b, 1 - i * TILE, 1 - j * TILE); this.paint(u, i * s - 1 / b, j * s - 1 / b, s + 2 / b, s + 2 / b, b); } else this.tiles.delete(k); this.tiles.set(k, t); g.drawImage(t, i * s - 1 / b, j * s - 1 / b, s + 2 / b, s + 2 / b); } return full; };
        if (this.oz && this.oz !== bz && !this.whole) seen(this.oz, false); this.whole = seen(bz, true);
        while (this.tiles.size > this.q.tiles) this.tiles.delete(this.tiles.keys().next().value);
    }
    sprite(key, main, second, number, px) {
        const b = Math.pow(2, Math.ceil(Math.log2(clamp(px, 1, 46)) * 2) / 2), k = key + '|' + main + second + number + '|' + b.toFixed(2); let s = this.sprites.get(k);
        if (!s) { if (this.sprites.size > 160) this.sprites.clear(); s = document.createElement('canvas'); s.width = Math.ceil(5.4 * b); s.height = Math.ceil(2.6 * b); const g = s.getContext('2d'); g.setTransform(b, 0, 0, b, s.width / 2, s.height / 2); drawCar(g, { vehicle: key, main, second, number, detail: b > 7 }); this.sprites.set(k, s); }
        return s;
    }

    /* ─── Image complète ─── */
    draw(now, ui) {
        const t0 = performance.now(), dt = Math.min(.1, (now - (this.last || now)) / 1000); this.last = now; this.aim(dt);
        const g = this.x, c = this.cam, z = c.z, f = this.cur; this.ground(); g.lineCap = g.lineJoin = 'round';
        if (this.skids.length) for (const kind of [0, 1]) { g.strokeStyle = kind ? 'rgba(70,54,32,.34)' : 'rgba(9,11,13,.42)'; g.lineWidth = Math.max(.24, .7 / z); g.beginPath(); for (const s of this.skids) if (s[4] === kind) { g.moveTo(s[0], s[1]); g.lineTo(s[2], s[3]); } g.stroke(); }
        if (this.opt.gates) this.gates(g, z, f);
        if (ui.replay && this.opt.trails) this.line(g, ui.replay, z, .62);
        if (this.opt.trails && this.trail.length > 3) { g.strokeStyle = '#ffffff'; g.globalAlpha = .75; g.lineWidth = Math.max(.3, 1.6 / z); g.beginPath(); this.trail.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); g.globalAlpha = 1; }
        if (ui.ghost && this.opt.ghost) this.solo(g, ui.ghost, z, { vehicle: ui.ghostCar, main: '#dff6ff', second: '#8fb9c9', number: '', alpha: .42 });
        if (f) this.cars(g, f, now, ui, z);
        if (ui.solo) this.solo(g, ui.solo, z, { vehicle: ui.vehicle, ...ui.car, alpha: 1, detail: true, ring: '#19c8f0' });
        for (let i = this.parts.length - 1; i >= 0; i--) { const p = this.parts[i]; p.t += dt; if (p.t > p.life) { this.parts.splice(i, 1); continue; } p.x += p.vx * dt; p.y += p.vy * dt; const u = p.t / p.life, r = p.r * (p.k === 'spark' ? 1 : 1 + u * 2.2); g.globalAlpha = (1 - u) * (p.k === 'spark' ? .95 : .34); g.drawImage(this.puff[p.k], p.x - r, p.y - r, r * 2, r * 2); } g.globalAlpha = 1;
        this.cost += (performance.now() - t0 - this.cost) * .1;
    }
    place(f, i, now) { const o = i * STRIDE, b = f.b, p = this.prev, u = p ? clamp((now - f.at) / this.gap, 0, 1) : 1; if (!p || u >= 1) return [b[o], b[o + 1], b[o + 2]]; const a = p.b; let d = b[o + 2] - a[o + 2]; if (d > Math.PI) d -= TAU; else if (d < -Math.PI) d += TAU; return [a[o] + (b[o] - a[o]) * u, a[o + 1] + (b[o + 1] - a[o + 1]) * u, a[o + 2] + d * u]; }
    cars(g, f, now, ui, z) {
        const len = VEHICLES[ui.vehicle].length, k = Math.max(1, (this.w < 700 ? 11 : 15) / (len * z)), px = z * k * this.d, x0 = c0(this, 0), y0 = c0(this, 1), pad = 6 * k, order = [], few = ui.few && f.n > 12;
        for (let pass = 0; pass < 2; pass++) for (let i = 0; i < f.n; i++) { const dead = f.b[i * STRIDE + K.state] !== 0; if (dead === !pass && i !== this.pick && i !== this.lead && !(few && i % Math.ceil(f.n / 10))) order.push(i); }
        if (this.lead >= 0 && this.lead !== this.pick && this.lead < f.n) order.push(this.lead); if (this.pick >= 0 && this.pick < f.n) order.push(this.pick);
        for (const i of order) {
            const o = i * STRIDE, [x, y, a] = this.place(f, i, now), dead = f.b[o + K.state] !== 0, hot = i === this.pick || i === this.lead;
            if (x + pad < x0[0] || x - pad > x0[1] || y + pad < y0[0] || y - pad > y0[1]) continue;
            const own = ui.watch || i === 0 && ui.bestFirst, main = own ? (f.n > 1 && ui.watch && i ? POP_COLORS[i] : ui.car.main) : POP_COLORS[i % POP_COLORS.length], second = own ? ui.car.second : '#12181d';
            g.save(); g.translate(x, y); g.rotate(a);
            if (hot && !dead) { const col = i === this.pick ? '#19c8f0' : '#54e07f', r = 3.6 * k; g.strokeStyle = col; g.lineWidth = Math.max(.16, 1.8 / z); g.globalAlpha = .9; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); g.globalAlpha = .12; g.fillStyle = col; g.fill(); }
            g.globalAlpha = dead ? (hot ? .55 : .2) : 1; g.scale(k, k);
            if (z > 6 && (hot || f.n < 14)) { if (this.opt.shadows) carShadow(g, ui.vehicle, a); drawCar(g, { vehicle: ui.vehicle, main, second, number: own ? ui.car.number : i + 1, steer: f.b[o + K.steer], brake: f.b[o + K.brk], detail: true, lights: hot && this.q.shadows && !dead }); }
            else { const s = this.sprite(ui.vehicle, main, second, own ? ui.car.number : i + 1, px); g.drawImage(s, -2.7, -1.3, 5.4, 2.6); }
            g.restore();
            if (i === this.focus && !dead) { if (this.opt.sensors) this.sensors(g, x, y, a, z); if (this.opt.vectors) this.vectors(g, f.b, o, x, y, a, z); }
        }
        g.globalAlpha = 1;
    }
    solo(g, p, z, o) { const k = Math.max(1, (this.w < 700 ? 12 : 16) / (4.5 * z)); g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.globalAlpha = o.alpha; if (o.ring) { g.strokeStyle = o.ring; g.lineWidth = Math.max(.16, 1.8 / z); g.beginPath(); g.arc(0, 0, 3.6 * k, 0, TAU); g.stroke(); } g.scale(k, k); if (o.alpha === 1 && this.opt.shadows) carShadow(g, o.vehicle, p.a); drawCar(g, { vehicle: o.vehicle, main: o.main, second: o.second, number: o.number, steer: (p.steer || 0) * .3, brake: p.brk, detail: z > 5, lights: o.alpha === 1 && z > 6 && this.q.shadows }); g.restore(); g.globalAlpha = 1; }
    /** Trajectoire enregistrée, colorée selon la vitesse. */
    line(g, r, z, a) { if (!r.paths) { r.paths = SPEED_COLORS.map(() => new Path2D()); const f = r.f, S = REPLAY_STRIDE; for (let i = 1; i < r.n; i++) { const p = r.paths[speedClass(f[i * S + 3])]; p.moveTo(f[(i - 1) * S], f[(i - 1) * S + 1]); p.lineTo(f[i * S], f[i * S + 1]); } } g.globalAlpha = a; g.lineWidth = Math.max(.45, 2.2 / z); r.paths.forEach((p, i) => { g.strokeStyle = SPEED_COLORS[i]; g.stroke(p); }); g.globalAlpha = 1; }
    gates(g, z, f) { const t = this.track, q = this.focus, next = f && q >= 0 && q < f.n ? f.b[q * STRIDE + K.gate] : -1; t.gates.forEach((i, k) => { const h = t.half[i] + 1.2; g.strokeStyle = k === next ? '#54e07f' : 'rgba(25,200,240,.5)'; g.lineWidth = Math.max(k === next ? .5 : .2, (k === next ? 2.6 : 1.1) / z); g.beginPath(); g.moveTo(t.x[i] + t.ty[i] * h, t.y[i] - t.tx[i] * h); g.lineTo(t.x[i] - t.ty[i] * h, t.y[i] + t.tx[i] * h); g.stroke(); }); }
    sensors(g, x, y, a, z) {
        const d = this.detail; if (!d || d.i !== this.focus) return; const n = d.view.length - EXTRA_INPUTS.length, ang = RAY_SETS[n], ox = x + Math.cos(a) * 1.2, oy = y + Math.sin(a) * 1.2;
        for (let k = 0; k < n; k++) {
            const v = d.view[k], len = v * v * RAY_RANGE, q = a + ang[k] * Math.PI / 180, ex = ox + Math.cos(q) * len, ey = oy + Math.sin(q) * len, near = 1 - Math.min(1, len / 40);
            g.strokeStyle = v < 0 ? '#ff8a3d' : near > .7 ? '#ff8a3d' : near > .35 ? '#e6dc7a' : '#19c8f0'; g.globalAlpha = .75; g.lineWidth = Math.max(.12, 1.1 / z); g.beginPath(); g.moveTo(ox, oy); g.lineTo(ex, ey); g.stroke(); g.globalAlpha = 1; g.fillStyle = g.strokeStyle; g.beginPath(); g.arc(ex, ey, Math.max(.35, 2.6 / z), 0, TAU); g.fill();
            if (this.opt.values && z > 4) { g.fillStyle = '#eef4f8'; g.font = `600 ${11 / z}px Onest, system-ui, sans-serif`; g.textAlign = 'center'; g.save(); g.translate(ex + Math.cos(q) * 13 / z, ey + Math.sin(q) * 13 / z); if (this.turn) g.rotate(-Math.PI / 2); g.fillText(Math.round(len) + ' m', 0, 0); g.restore(); }
        }
    }
    vectors(g, b, o, x, y, a, z) { const v = b[o + K.vx], w = b[o + K.vy], ca = Math.cos(a), sa = Math.sin(a), arrow = (dx, dy, col) => { const l = Math.hypot(dx, dy); if (l < .6) return; const q = Math.atan2(dy, dx), h = Math.max(.7, 6 / z); g.strokeStyle = g.fillStyle = col; g.lineWidth = Math.max(.22, 2 / z); g.beginPath(); g.moveTo(x, y); g.lineTo(x + dx, y + dy); g.stroke(); g.beginPath(); g.moveTo(x + dx + Math.cos(q) * h, y + dy + Math.sin(q) * h); g.lineTo(x + dx + Math.cos(q + 2.4) * h, y + dy + Math.sin(q + 2.4) * h); g.lineTo(x + dx + Math.cos(q - 2.4) * h, y + dy + Math.sin(q - 2.4) * h); g.fill(); }; arrow(ca * 9, sa * 9, 'rgba(238,244,248,.85)'); arrow((v * ca - w * sa) * .45, (v * sa + w * ca) * .45, '#54e07f'); }
}
const c0 = (s, axis) => { const b = s.span(); return axis ? [b[1], b[3]] : [b[0], b[2]]; };

/* ─── Schéma du réseau neuronal ─── */
/** names : libellés des entrées puis des sorties ; level : 'simple' ou 'full'. */
export function drawNet(canvas, d, brainW, layers, names, level) {
    const r = canvas.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1); if (!r.width) return; if (canvas.width !== Math.round(r.width * dpr) || canvas.height !== Math.round(r.height * dpr)) { canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr); }
    const g = canvas.getContext('2d'), W = r.width, H = r.height; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); if (!d || !d.act) return;
    const full = level === 'full', rays = layers[0] - EXTRA_INPUTS.length, mid = rays >> 1, show = full ? layers.map((n) => Array.from({ length: n }, (_, i) => i)) : layers.map((n, l) => (l ? Array.from({ length: Math.min(n, 8) }, (_, i) => i) : [mid - 2, mid - 1, mid, mid + 1, mid + 2, rays, rays + 3, rays + 9]));
    const left = full ? 88 : 88, right = 84, X = (l) => left + (W - left - right) * l / (layers.length - 1), Y = (l, k) => { const n = show[l].length, gap = Math.min((H - 16) / n, l && l === layers.length - 1 ? 46 : 26); return H / 2 + (k - (n - 1) / 2) * gap; };
    if (brainW) for (let l = 1, base = 0; l < layers.length; l++) { const m = layers[l - 1]; show[l].forEach((n, k) => show[l - 1].forEach((j, q) => { const w = brainW[base + n * (m + 1) + j], s = w * d.act[l - 1][j]; if (Math.abs(s) < (full ? .16 : .1)) return; g.strokeStyle = s > 0 ? '#19c8f0' : '#ff8a3d'; g.globalAlpha = Math.min(.75, Math.abs(s) * .6); g.lineWidth = Math.min(2.4, .5 + Math.abs(s)); g.beginPath(); g.moveTo(X(l - 1), Y(l - 1, q)); g.lineTo(X(l), Y(l, k)); g.stroke(); })); base += layers[l] * (m + 1); }
    g.globalAlpha = 1; g.textBaseline = 'middle';
    layers.forEach((n, l) => show[l].forEach((i, k) => { const v = d.act[l][i], x = X(l), y = Y(l, k), R = l === layers.length - 1 ? 7 : full ? 4.2 : 5.5; g.fillStyle = '#0f1418'; g.beginPath(); g.arc(x, y, R, 0, TAU); g.fill(); g.fillStyle = v >= 0 ? '#19c8f0' : '#ff8a3d'; g.globalAlpha = .12 + .88 * Math.min(1, Math.abs(v)); g.fill(); g.globalAlpha = 1; g.strokeStyle = 'rgba(190,208,220,.5)'; g.lineWidth = 1; g.stroke();
        if (l === 0) { g.fillStyle = '#b4c3ce'; g.font = `500 ${full ? 10 : 11}px Onest, system-ui, sans-serif`; g.textAlign = 'right'; g.fillText(names[i], x - R - 5, y); }
        if (l === layers.length - 1) { g.textAlign = 'left'; g.fillStyle = '#eef4f8'; g.font = '600 11px Onest, system-ui, sans-serif'; g.fillText(names[layers[0] + i], x + R + 6, y - 6); g.font = '700 12px Onest, system-ui, sans-serif'; g.fillStyle = '#b4c3ce'; g.fillText(d.out[i].toFixed(2), x + R + 6, y + 8); } }));
}
/** Petit tracé du circuit pour les fiches et les menus. */
export function outline(track) { const p = new Path2D(), pts = []; for (let i = 0; i < track.n; i += 6) pts.push([track.x[i], track.y[i]]); curve(p, pts, true); return p; }
