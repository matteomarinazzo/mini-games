import { KINDS, ROOMS, FURN, DECOR, HANG, SEAT, PROP } from './objects.js';
import { shapeOf, pose, poseClass, canStandOnWall, dropOf } from './poses.js';

export const TRAY = 7;
/** Places in the queue: an eighth one can be unlocked once per room. */
export const placesOf = (st) => TRAY + (st.more ? 1 : 0);
/** total = objects in the room, all of them asked for. miss = share of average players who fill the tray, measured on each room. */
export const TIERS = {
    easy: { label: 'Facile', total: 45, cats: 6, qty: [3, 5], scale: 1.14, crowd: [0, .28], pile: 40, deep: 6, focus: 2.4, slack: 1, cap: 4, miss: [0, .08] },
    medium: { label: 'Moyen', total: 70, cats: 9, qty: [3, 6], scale: 1.04, crowd: [.04, .36], pile: 70, deep: 11, focus: 1.8, slack: 1, cap: 6, miss: [.1, .35] },
    hard: { label: 'Difficile', total: 95, cats: 11, qty: [3, 6], scale: .94, crowd: [.05, .38], pile: 85, deep: 13, focus: 1.8, slack: 1, cap: 7, miss: [.35, .7] },
};
const CELL = 6, FINE = 4, ROOM_TRIES = 12, GOAL_TRIES = 60, SAMPLES = 24, NEAR = 150, SLICE_MS = 25, GRAZE = .12;
const BY_CAT = {};
for (const k of Object.values(KINDS)) (BY_CAT[k.cat] ||= []).push(k.id);
export const kindsOf = (cat) => BY_CAT[cat];
export const catOf = (o) => KINDS[o.k].cat;

export function makeRng(seed) {
    let a = seed >>> 0;
    const next = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const r = { next, range: (lo, hi) => lo + next() * (hi - lo), int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)), pick: (a) => a[Math.floor(next() * a.length)] };
    r.shuffle = (list) => { const s = list.slice(); for (let i = s.length - 1; i > 0; i--) { const j = r.int(0, i); [s[i], s[j]] = [s[j], s[i]]; } return s; };
    return r;
}

/* ---------- Geometry and masks ---------- */
const RAD = Math.PI / 180;
function trig(o) {
    if (o.ca === undefined) { o.ca = Math.cos(o.r * RAD); o.sa = Math.sin(o.r * RAD); o.shape = shapeOf(o); o.bw = o.shape.bw; o.bh = o.shape.bh; }
    return o;
}
export function contains(o, x, y) {
    const mask = trig(o).shape;
    const dx = x - o.x, dy = y - o.y, lx = (dx * o.ca + dy * o.sa) / o.s * (o.f ? -1 : 1), ly = (dy * o.ca - dx * o.sa) / o.s;
    const i = Math.floor((lx / o.bw + .5) * mask.w), j = Math.floor((ly / o.bh + .5) * mask.h);
    return i >= 0 && j >= 0 && i < mask.w && j < mask.h && mask.a[j * mask.w + i] === 1;
}
export function halfSize(o) {
    trig(o);
    const c = Math.abs(o.ca), s = Math.abs(o.sa);
    return { hw: (o.bw * c + o.bh * s) / 2 * o.s, hh: (o.bw * s + o.bh * c) / 2 * o.s };
}
function cellsOf(o, gw, gh, cell = CELL) {
    const { hw, hh } = halfSize(o), out = [];
    const x0 = Math.max(0, Math.floor((o.x - hw) / cell)), x1 = Math.min(gw - 1, Math.floor((o.x + hw) / cell));
    const y0 = Math.max(0, Math.floor((o.y - hh) / cell)), y1 = Math.min(gh - 1, Math.floor((o.y + hh) / cell));
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) if (contains(o, (i + .5) * cell, (j + .5) * cell)) out.push(j * gw + i);
    return Int32Array.from(out);
}

/** Who lies on whom: an object is blocked as soon as anything in front covers any part of its silhouette. */
export class Field {
    constructor(W, H, objs, gone = []) {
        this.objs = objs;
        const n = objs.length, gw = Math.ceil(W / FINE), gh = Math.ceil(H / FINE), stack = new Array(gw * gh), over = objs.map(() => new Set());
        this.order = objs.map((_, i) => i).sort((a, b) => objs[b].z - objs[a].z);
        this.here = new Uint8Array(n).fill(1);
        this.block = new Int32Array(n);
        this.shown = new Float32Array(n);
        for (const i of this.order) {
            const cells = cellsOf(objs[i], gw, gh, FINE);
            let seen = 0;
            for (const c of cells) if (stack[c]) { for (const j of stack[c]) over[i].add(j); stack[c].push(i); } else { stack[c] = [i]; seen++; }
            this.shown[i] = seen / (cells.length || 1);
        }
        this.over = over.map((x) => [...x]);
        this.under = objs.map(() => []);
        this.over.forEach((l, i) => { this.block[i] = l.length; l.forEach((j) => this.under[j].push(i)); });
        gone.forEach((i) => this.remove(i));
    }
    remove(i) { this.here[i] = 0; for (const j of this.under[i]) this.block[j]--; }
    reset() { this.here.fill(1); this.over.forEach((l, i) => { this.block[i] = l.length; }); }
    free(i) { return this.here[i] === 1 && this.block[i] === 0; }
    hit(x, y) { for (const i of this.order) if (this.here[i] && contains(this.objs[i], x, y)) return i; return -1; }
    covers(i) { return this.over[i].filter((j) => this.here[j]); }
    /** Everything that has to leave before i, in a playable order. */
    dig(i) {
        const all = new Set(), todo = [i];
        while (todo.length) for (const j of this.over[todo.pop()]) if (this.here[j] && !all.has(j)) { all.add(j); todo.push(j); }
        return [...all].sort((a, b) => this.objs[b].z - this.objs[a].z);
    }
}

/* ---------- Rules shared by the game and the solver ---------- */
export const newState = (goals) => { const st = { slots: [null, null], queue: goals.map((_, i) => i), tray: [], extra: false, more: false }; settle(goals, st, [], []); return st; };
const slotFor = (goals, st, cat) => st.slots.findIndex((s) => s && goals[s.i].c === cat && s.v < goals[s.i].n);
function credit(goals, st, objs, id, from, ev) {
    const g = slotFor(goals, st, catOf(objs[id])), s = st.slots[g];
    s.v++; ev.push({ t: 'goal', id, g, i: s.i, from, v: s.v });
}
/** A finished category is replaced at once by the next one waiting, whatever the other slots are doing. */
function settle(goals, st, objs, ev) {
    for (let again = true; again;) {
        again = false;
        st.slots.forEach((s, g) => { if (s && s.v >= goals[s.i].n) { st.slots[g] = null; ev.push({ t: 'close', g }); } });
        st.slots.forEach((s, g) => {
            if (s) return;
            const on = st.slots.map((x) => x && goals[x.i].c), q = st.queue.findIndex((i) => !on.includes(goals[i].c));
            if (q >= 0) { const i = st.queue.splice(q, 1)[0]; st.slots[g] = { i, v: 0 }; ev.push({ t: 'next', g, i }); }
        });
        const n = st.tray.findIndex((id) => slotFor(goals, st, catOf(objs[id])) >= 0);
        if (n >= 0) { credit(goals, st, objs, st.tray.splice(n, 1)[0], 'tray', ev); again = true; }
    }
    if (!st.queue.length && st.slots.every((s) => !s)) ev.push({ t: 'win' });
}
/** Applies a pick and returns the ordered list of what happened. */
export function applyPick(goals, st, objs, i) {
    if (slotFor(goals, st, catOf(objs[i])) < 0) {
        if (st.tray.length >= placesOf(st)) return [{ t: 'lose', id: i }];
        st.tray.push(i);
        return [{ t: 'tray', id: i }];
    }
    const ev = [];
    credit(goals, st, objs, i, 'room', ev); settle(goals, st, objs, ev);
    return ev;
}
const clone = (st) => ({ slots: st.slots.map((s) => s && { ...s }), queue: st.queue.slice(), tray: st.tray.slice(), extra: st.extra, more: st.more });
export function canOpenExtra(goals, st) { const on = st.slots.map((s) => s && goals[s.i].c); return !st.extra && st.queue.some((i) => !on.includes(goals[i].c)); }
/** Third slot: opens on the waiting category that empties the tray best, among those that keep the room winnable. */
export function openExtra(goals, st, objs, field) {
    const on = st.slots.map((s) => s && goals[s.i].c), held = (i) => st.tray.filter((id) => catOf(objs[id]) === goals[i].c).length;
    const list = st.queue.filter((i, n) => !on.includes(goals[i].c) && st.queue.findIndex((j) => goals[j].c === goals[i].c) === n).sort((a, b) => Math.min(held(b), goals[b].n) - Math.min(held(a), goals[a].n));
    const open = (s, i) => { const ev = []; s.extra = true; s.slots.push(null); s.queue = [i, ...s.queue.filter((j) => j !== i)]; settle(goals, s, objs, ev); return ev; };
    const here = field.here.slice(), block = field.block.slice();
    const safe = list.find((i) => { const s = clone(st); open(s, i); const ok = solve(objs, goals, field, s).ok; field.here.set(here); field.block.set(block); return ok; });
    return open(st, safe ?? list[0]);
}

/** Next move of a careful player who does not know the coming categories: what is asked for first, else the cheapest dig. */
function bestMove(objs, goals, st, field) {
    const asked = (i) => slotFor(goals, st, catOf(objs[i])) >= 0;
    let pick = -1, best = Infinity;
    for (let i = 0; i < objs.length; i++) {
        if (!field.here[i] || !asked(i)) continue;
        if (field.free(i)) { const c = -1 - field.under[i].length; if (c < best) { best = c; pick = i; } continue; }
        if (best < 0) continue;
        const path = field.dig(i), cost = path.filter((j) => !asked(j)).length + path.length * .01;
        if (cost < best) { best = cost; pick = path[0]; }
    }
    return pick;
}
/** Empties the room from a given state without ever using the third slot. */
export function solve(objs, goals, field, st = newState(goals), cap = placesOf(st)) {
    const moves = [];
    let peak = st.tray.length;
    for (;;) {
        const i = bestMove(objs, goals, st, field);
        if (i < 0) return { ok: false, peak, moves };
        const ev = applyPick(goals, st, objs, i);
        field.remove(i); moves.push(i);
        peak = Math.max(peak, st.tray.length);
        if (ev[0].t === 'lose' || peak > cap) return { ok: false, peak, moves };
        if (ev.some((e) => e.t === 'win')) return { ok: true, peak, moves };
    }
}
/** Share of average players who lose: they spot what is free, but dig without counting. */
function missRate(rng, objs, goals, field) {
    let lost = 0;
    for (let n = 0; n < SAMPLES; n++) {
        const st = newState(goals);
        field.reset();
        for (;;) {
            const want = [];
            for (let i = 0; i < objs.length; i++) if (field.here[i] && slotFor(goals, st, catOf(objs[i])) >= 0) want.push(i);
            const easy = want.filter((i) => field.free(i));
            const i = easy.length ? rng.pick(easy) : [0, 1, 2].map(() => field.dig(rng.pick(want))).sort((a, b) => a.length - b.length)[0][0];
            const ev = applyPick(goals, st, objs, i);
            if (ev[0].t === 'lose') { lost++; break; }
            if (ev.some((e) => e.t === 'win')) break;
            field.remove(i);
        }
    }
    field.reset();
    return lost / SAMPLES;
}

/* ---------- Room layout ---------- */
function buildLayout(rng, env, W, H) {
    const E = ROOMS[env], ax = Math.round(W * rng.range(.4, .6)), ay = Math.round(Math.min(400, Math.max(285, H * .27)));
    const furn = [], decor = [], ext = { R: W - ax, L: ax };
    const s1 = rng.pick(['R', 'L']), s2 = s1 === 'R' ? 'L' : 'R';
    const lead = rng.pick(E.first), rest = rng.shuffle(E.furn.filter((k) => k !== lead));
    const end = { [s1]: 22, [s2]: FURN[lead].d + 44 };
    const add = (s, k) => { furn.push({ k, s, at: Math.round(end[s]) }); end[s] += FURN[k].w + (rng.next() < .45 ? rng.range(84, 130) : rng.range(22, 44)); };
    add(s1, lead);
    for (const s of [s2, s1, s2, s1, s2, s1]) {
        if (end[s] > ext[s] + 180) continue;
        const i = rest.findIndex((k) => end[s] + FURN[k].w * .55 < ext[s] || end[s] > ext[s] - 60);
        if (i >= 0) add(s, rest.splice(i, 1)[0]);
    }
    for (const k of rng.shuffle(E.decor)) {
        const d = DECOR[k], m = k === 'window' ? 44 : 14;
        let spot = null;
        for (let t = 0; t < 26 && !spot; t++) {
            const s = rng.pick(['R', 'L']), a = rng.range(26 + m, Math.max(30 + m, ext[s] - d.w * .6)), z = d.z + Math.min(90, a * .16);
            if (ay + a / 2 - z < 4) continue;
            const high = Math.max(0, ...furn.filter((f) => f.s === s && f.at < a + d.w + m && f.at + FURN[f.k].w > a - m).map((f) => FURN[f.k].h + (k === 'shelf' && FURN[f.k].tops.length ? 110 : 12)));
            if (z - d.h - (d.draw3 ? 24 : 0) < high) continue;
            if (decor.some((o) => o.s === s && o.at - 20 < a + d.w + m && o.at + DECOR[o.k].w + 20 > a - m)) continue;
            spot = { k, s, at: Math.round(a), z: Math.round(z) };
        }
        if (spot) decor.push(spot);
    }
    const uv = (x, y) => [(y - ay) + (x - ax) / 2, (y - ay) - (x - ax) / 2];
    const mids = [];
    if (rng.next() < .6) {
        const k = rng.pick(E.mids), o = FURN[k], [u, v] = uv(W * rng.range(.32, .68), ay + (H - ay) * rng.range(.5, .68));
        const cand = { k, u: Math.round(u - o.w / 2), v: Math.round(v - o.d / 2) };
        const clear = (s, a, b) => furn.filter((f) => f.s === s).every((f) => b > FURN[f.k].d + 70 || a > f.at + FURN[f.k].w + 60 || a + o.w < f.at - 60);
        if (clear('R', cand.u, cand.v) && clear('L', cand.v, cand.u)) mids.push(cand);
    }
    const [ru, rv] = uv(W * rng.range(.42, .58), ay + (H - ay) * .62);
    const rug = rng.next() < .85 ? { u: Math.round(ru), v: Math.round(rv), r: Math.round(rng.range(210, 300) * Math.min(1.15, W / 1000)), round: rng.next() < .5, c: rng.int(0, 2) } : null;
    return { env, pal: rng.int(0, E.pals.length - 1), wall: rng.pick(E.walls), floor: rng.pick(E.floors), ax, ay, furn, decor, mids, rug };
}

function surfacesOf(L, W, H) {
    const tops = [], hang = [], seat = [], prop = [];
    /* F faces the room on the right wall; mirrored on the left wall, it has the direction of a side. */
    const edge = (list, s, at, e, cap, v0 = 0) => {
        const on = (t) => { const [u, v] = e.f === 'F' ? [at + t, v0 + e.q] : [at + e.q, v0 + t]; return { x: L.ax + (s === 'L' ? -1 : 1) * (u - v), y: L.ay + (u + v) / 2 - e.z, g: L.ay + (u + v) / 2 }; };
        list.push({ dir: (e.f === 'F') === (s === 'R') ? 'A' : 'B', t: e.t, z: e.drop ?? e.z, cap: cap || 1 + Math.floor((e.hi - e.lo) / 95), used: 0, at: (rng) => on(rng.range(e.lo, e.hi)) });
    };
    const add = (s, at, [a, b, w, d, z]) => {
        const at2 = (u, v) => ({ x: L.ax + (s === 'L' ? -1 : 1) * (u - v), y: L.ay + (u + v) / 2 - z, g: L.ay + (u + v) / 2 });
        tops.push({ wide: w + d + 58, cap: Math.max(1, Math.round(w * d / 7200)), at: (rng) => at2(at + a + rng.next() * w, b + rng.next() * d), used: 0 });
    };
    for (const f of L.furn) for (const t of FURN[f.k].tops) add(f.s, f.at, t);
    for (const d of L.decor) for (const t of DECOR[d.k].tops || []) add(d.s, d.at, [t[0], t[1], t[2], t[3], d.z]);
    for (const m of L.mids) for (const t of FURN[m.k].tops) add('R', 0, [m.u + t[0], m.v + t[1], t[2], t[3], t[4]]);
    for (const f of L.furn) {
        const o = FURN[f.k], gap = Math.min(...L.furn.filter((n) => n.s === f.s && n.at > f.at).map((n) => n.at - f.at - o.w), 999) > 74;
        for (const e of HANG[f.k] || []) if (e.f === 'F' || gap) edge(hang, f.s, f.at, e);
        for (const e of SEAT[f.k] || []) edge(seat, f.s, f.at, e, 1);
        if (PROP.includes(f.k)) { edge(prop, f.s, f.at, { f: 'F', q: o.d + 5, z: 0, lo: 44, hi: o.w - 44 }); if (gap) edge(prop, f.s, f.at, { f: 'S', q: o.w + 5, z: 0, lo: o.d * .4, hi: o.d * .7 }, 1); }
    }
    for (const d of L.decor) for (const e of DECOR[d.k].hang || []) edge(hang, d.s, d.at, { ...e, z: d.z, drop: 200 });
    for (const m of L.mids) for (const e of HANG[m.k] || []) edge(hang, 'R', m.u, e, 0, m.v);
    const blocked = (u, v) => u < 16 || v < 16
        || L.furn.some((f) => { const o = FURN[f.k], [a, b] = f.s === 'R' ? [u, v] : [v, u]; return b < o.d + 26 && a > f.at - o.d && a < f.at + o.w + 22; })
        || L.mids.some((m) => { const o = FURN[m.k]; return u > m.u - o.h && u < m.u + o.w + 20 && v > m.v - o.h && v < m.v + o.d + 20; });
    const floor = (x, y) => { const s = y - L.ay, d = (x - L.ax) / 2; return !blocked(s + d, s - d) && y < H && x > 0 && x < W; };
    return { tops, hang, seat, prop, floor };
}

/* ---------- Goals and objects ---------- */
/** Writes the goals while playing the room, so that together they ask for every object and stay within the tray. */
function draftGoals(rng, T, objs, field) {
    const left = {}, goals = [], st = { slots: [null, null], queue: [], tray: [], extra: false };
    objs.forEach((o) => { left[catOf(o)] = (left[catOf(o)] || 0) + 1; });
    const add = () => {
        const on = st.slots.map((s) => s && goals[s.i].c), pool = Object.keys(left).filter((c) => left[c] > 0 && !on.includes(c));
        if (!pool.length) return false;
        const press = 1 + (st.tray.length / T.cap) * 3, held = (c) => st.tray.filter((id) => catOf(objs[id]) === c).length;
        const reach = pool.map((c) => objs.reduce((n, o, i) => n + (catOf(o) === c && field.free(i) ? 1 : 0), held(c)));
        const w = pool.map((c, i) => (.2 + reach[i] + press * held(c)) ** T.focus);
        let x = rng.next() * w.reduce((a, b) => a + b, 0), k = 0;
        while (k < pool.length - 1 && (x -= w[k]) > 0) k++;
        const c = pool[k], all = left[c];
        let n = Math.min(all, rng.int(T.qty[0], T.qty[1]), Math.max(T.qty[0], reach[k] + T.slack));
        if (all - n > 0 && all - n < T.qty[0]) n = all <= T.qty[1] + 1 ? all : all - T.qty[0];
        left[c] -= n; goals.push({ c, n }); st.queue.push(goals.length - 1);
        return true;
    };
    field.reset();
    for (let left0 = objs.length; left0 > 0; left0--) {
        while (st.slots.includes(null) && add()) settle(goals, st, objs, []);
        const i = bestMove(objs, goals, st, field);
        if (i < 0) break;
        if (applyPick(goals, st, objs, i)[0].t === 'lose' || st.tray.length > T.cap) break;
        field.remove(i);
    }
    while (st.slots.includes(null) && add()) settle(goals, st, objs, []);
    const ok = !field.here.includes(1) && !st.tray.length;
    field.reset();
    return ok ? goals : null;
}

function buildObjects(rng, T, ramp, L, W, H, cats) {
    const list = [], count = cats.map(() => T.qty[0]), top = Math.ceil(T.total / cats.length * 1.7);
    for (let n = T.total - cats.length * T.qty[0]; n > 0;) { const i = rng.int(0, cats.length - 1); if (count[i] < top) { count[i]++; n--; } }
    cats.forEach((c, i) => { let bag = []; for (let n = 0; n < count[i]; n++) { if (!bag.length) bag = rng.shuffle(BY_CAT[c]); list.push(bag.pop()); } });

    const gw = Math.ceil(W / CELL), gh = Math.ceil(H / CELL), occ = new Array(gw * gh), objs = [];
    const S = surfacesOf(L, W, H), fit = Math.sqrt(W * H / 1.35e6) * (W > H ? .93 : 1), spots = [];
    const floorAt = (cx, cy, r) => { for (let t = 0; t < 40; t++) { const a = rng.next() * 6.283, d = r * Math.sqrt(rng.next()), x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d * .7; if (S.floor(x, y)) return { x, y, g: y, d: d / r }; } return null; };
    const anyFloor = () => { for (let t = 0; t < 80; t++) { const x = rng.range(50, W - 50), y = rng.range(L.ay, H - 14); if (S.floor(x, y)) return { x, y, g: y, d: 1 }; } return { x: W / 2, y: H - 120, g: H - 120, d: 1 }; };
    const piles = Array.from({ length: Math.round(W * H / 2.6e5) }, () => { const c = anyFloor(); return { x: c.x, y: c.y, r: rng.range(130, 230) }; });
    const inside = (o, hw, hh) => o.x - hw > 2 && o.x + hw < W - 2 && o.y - hh > 4 && o.y + hh < H - 4;
    /** Picks a support suited to the nature of the object: its pose and its anchor come with it. */
    const support = (k, cls, s, tops) => {
        const list = cls === 'soft' ? rng.next() < .8 && S.hang.filter((e) => e.t !== 'e' || dropOf(k, 'e2') * s < e.z) : cls === 'pillow' ? (rng.next() < .7 && S.seat) || (rng.next() < .3 && S.prop) : canStandOnWall(k) && rng.next() < .45 && S.prop;
        const free = list ? list.filter((e) => e.used < e.cap) : [];
        if (free.length) {
            const e = rng.pick(free), type = cls === 'soft' ? e.t : cls === 'pillow' ? 'l' : 'w';
            let p = pose(rng, type, e.dir);
            for (let t = 0; t < 4 && type === 'e' && dropOf(k, p) * s > e.z; t++) p = t < 3 ? pose(rng, type, e.dir) : `e${e.dir}2`;
            return { use: e, p, ...e.at(rng), lift: 0 };
        }
        const top = tops && rng.pick(S.tops);
        if (top && top.used >= top.cap) return null;
        const pile = !top && rng.next() < .7 && rng.pick(piles), q = top ? top.at(rng) : (pile && floorAt(pile.x, pile.y, pile.r)) || anyFloor();
        return { use: top || null, p: cls ? pose(rng, { soft: 'h', pillow: 'g', thin: 'f' }[cls]) : '', ...q, lift: top ? 0 : (1 - q.d) * T.pile * rng.next() };
    };
    const place = (k, i, tops, loose) => {
        const K = KINDS[k], cls = poseClass(k), want = loose ? 0 : rng.range(T.crowd[0], T.crowd[1] + ramp * .06);
        /* sections of backrests and roofs are cut to the size of the fabric: one size per room keeps them exact */
        const s = Math.round(K.scale * T.scale * fit * (cls === 'soft' ? 1 : rng.range(.93, 1.08)) * 100) / 100;
        const lying = K.rot >= 90 && K.cat !== 'balls' ? rng.pick([rng.range(-8, 8), rng.range(66, 112), rng.range(-112, -66)]) : 0, f = !cls && rng.next() < .5 && k !== 'blocks' ? 1 : 0;
        let best = null;
        for (let t = 0; t < 30; t++) {
            const at = support(k, cls, s, tops);
            if (!at) continue;
            const r = cls ? 0 : K.cat === 'balls' && K.rot >= 90 ? rng.range(-180, 180) : K.rot >= 90 ? (at.use ? 0 : lying) : rng.range(-K.rot, K.rot) * (at.use ? .12 : .4);
            const o = { k, p: at.p, x: at.x, y: 0, r: Math.round(r), s, f, z: at.g + at.lift * .6 + rng.next() * .5 }, { hw, hh } = halfSize(o), sh = o.shape;
            if (cls) { o.x += (sh.bw / 2 - sh.ax) * s; o.y = at.y - at.lift + (sh.bh / 2 - sh.ay) * s; } else o.y = at.y - at.lift - hh * .8;
            if (at.use && at.use.wide < hw * 2) continue;
            if (!inside(o, hw, hh)) {
                if (at.use) continue;
                o.x = Math.min(W - hw - 3, Math.max(hw + 3, o.x)); o.y = Math.min(H - hh - 5, Math.max(hh + 5, o.y));
            }
            const cells = cellsOf(o, gw, gh);
            let over = 0; const hits = new Map();
            for (const c of cells) if (occ[c] && occ[c].length) { over++; for (const q of occ[c]) hits.set(q, (hits.get(q) || 0) + 1); }
            let graze = 0; for (const [q, n] of hits) if (n < GRAZE * Math.min(cells.length, spots[q].cells.length)) graze++;
            const twin = objs.some((q) => q && q.k === k && Math.hypot(q.x - o.x, q.y - o.y) < NEAR * fit) ? .35 : 0;
            const score = Math.abs(over / (cells.length || 1) - want) + twin + graze * .22;
            if (!best || score < best.score) best = { o, cells, score, use: at.use };
            if (score < .04) break;
        }
        if (!best) return false;
        if (best.use) best.use.used++;
        for (const c of best.cells) (occ[c] ||= []).push(i);
        spots[i] = best; objs[i] = best.o;
        return true;
    };
    const order = rng.shuffle(list), small = new Set(['cages', 'baskets']);
    const room = S.tops.reduce((a, t) => a + t.cap, 0);
    let onTop = 0;
    order.forEach((k, i) => { const tops = onTop < room * .9 && KINDS[k].cat !== 'balls' && !small.has(KINDS[k].cat) && rng.next() < (poseClass(k) ? .35 : .5); if (tops && place(k, i, true)) onTop++; else if (!place(k, i, false)) place(k, i, false, true); });
    const rank = () => { objs.map((o, i) => [o.z, i]).sort((a, b) => a[0] - b[0]).forEach(([, i], r) => { objs[i].rank = r; }); };
    const again = (i, loose) => { for (const c of spots[i].cells) occ[c].splice(occ[c].indexOf(i), 1); if (spots[i].use) spots[i].use.used--; const old = objs[i]; objs[i] = null; if (!place(order[i], i, false, loose)) { objs[i] = old; spots[i].use = null; for (const c of spots[i].cells) (occ[c] ||= []).push(i); } };
    /* Nothing may be lost from sight, and no object may hide under more than T.deep others: the ones that chain the heaps together are moved aside. */
    for (let pass = 0; pass < 14; pass++) {
        rank();
        const F = new Field(W, H, objs.map((o) => ({ ...o, z: o.rank }))), digs = objs.map((_, i) => F.dig(i));
        const lost = objs.map((_, i) => i).filter((i) => F.shown[i] < .1), deep = digs.filter((d) => d.length > T.deep);
        if (!lost.length && !deep.length) break;
        const link = new Map();
        for (const d of deep) for (const i of d) link.set(i, (link.get(i) || 0) + digs[i].length);
        lost.forEach((i) => again(i, true));
        [...link].filter(([i]) => !lost.includes(i)).sort((a, b) => b[1] - a[1]).slice(0, 4).forEach(([i]) => again(i, true));
    }
    rank();
    return objs.map((o) => ({ k: o.k, p: o.p, x: Math.round(o.x), y: Math.round(o.y), r: o.r, s: o.s, f: o.f, z: o.rank }));
}

/** Worlds keep the aspect of the screen that created them; the view letterboxes afterwards. */
export function worldSize(vw, vh) {
    const r = vw / vh;
    return r < 1 ? { W: 1000, H: Math.round(Math.min(1640, Math.max(1080, 1000 / r))) } : { W: Math.round(Math.min(1760, Math.max(1080, 1000 * r))), H: 1000 };
}

export function pickEnv(seed, last) { const r = makeRng(seed ^ 0x5bd1e995), all = Object.keys(ROOMS).filter((e) => e !== last); return r.pick(all); }

/** Rooms are proven winnable without the third slot, then kept only if average players find them as hard as the tier says. */
export async function generate({ seed, tier, level, env, W, H }, alive = () => true) {
    const T = TIERS[tier], ramp = Math.min(1, (level - 1) / 8), mid = (T.miss[0] + T.miss[1]) / 2;
    let near = null, t0 = performance.now();
    for (let t = 0; t < ROOM_TRIES || !near; t++) {
        const sub = (seed + Math.imul(t, 0x9E3779B1)) >>> 0, rng = makeRng(sub), layout = buildLayout(rng, env, W, H);
        const objs = buildObjects(rng, T, ramp, layout, W, H, rng.shuffle(ROOMS[env].cats).slice(0, T.cats)), field = new Field(W, H, objs);
        for (let q = 0; q < GOAL_TRIES; q++) {
            if (performance.now() - t0 > SLICE_MS) { await new Promise((r) => setTimeout(r, 0)); t0 = performance.now(); }
            if (!alive()) return null;
            const goals = draftGoals(rng, T, objs, field);
            if (!goals || !isValid(objs, goals)) continue;
            const res = solve(objs, goals, field, undefined, T.cap);
            field.reset();
            if (!res.ok) continue;
            const miss = missRate(rng, objs, goals, field), out = { seed: sub, W, H, layout, objs, goals, miss, peak: res.peak };
            if (miss >= T.miss[0] && miss <= T.miss[1]) return out;
            if (!near || Math.abs(miss - mid) < Math.abs(near.miss - mid)) near = out;
        }
    }
    return near;
}

/** Every object of the room is asked for exactly once. */
export function isValid(objs, goals) {
    const n = {};
    for (const o of objs) n[catOf(o)] = (n[catOf(o)] || 0) + 1;
    for (const g of goals) n[g.c] = (n[g.c] || 0) - g.n;
    return Object.values(n).every((v) => v === 0);
}
