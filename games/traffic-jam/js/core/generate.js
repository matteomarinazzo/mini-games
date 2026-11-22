import { N, MAX_MIN, levelCfg, occupy, slides, canExit, pos, setPos, rotate } from './rules.js';
import { solve } from './solver.js';

const SOLVE_MS = 40, BUDGET_MS = 200, FINAL_MS = 400, PLACE_TRIES = 30;
const FALLBACK = { e: { side: 1, i: 2 }, min: 5, vs: [{ r: 2, c: 1, len: 2, h: true }, { r: 0, c: 3, len: 3, h: false }, { r: 2, c: 4, len: 2, h: false }, { r: 3, c: 2, len: 2, h: true }, { r: 4, c: 3, len: 2, h: true }, { r: 0, c: 4, len: 2, h: true }, { r: 4, c: 5, len: 2, h: false }] };

const ri = (n, r) => Math.floor(r() * n);
const between = (a, b, r) => a + ri(b - a + 1, r);

function place(cfg, e, rnd) {
    const others = between(cfg.others[0], cfg.others[1], rnd);
    const trucks = Math.min(others, between(cfg.trucks[0], cfg.trucks[1], rnd));
    const lens = [];
    for (let i = 0; i < others; i++) lens.push(i < trucks ? 3 : 2);
    const vs = [{ r: e.i, c: 4, len: 2, h: true }];
    const occ = occupy(vs);
    for (let c = 0; c < N; c++) occ[e.i * N + c] = 255;
    for (const len of lens) {
        let done = false;
        for (let t = 0; t < PLACE_TRIES && !done; t++) {
            const h = rnd() < 0.5, r = ri(h ? N : N - len + 1, rnd), c = ri(h ? N - len + 1 : N, rnd);
            const cells = [];
            for (let k = 0; k < len; k++) cells.push(h ? r * N + c + k : (r + k) * N + c);
            if (cells.some((x) => occ[x])) continue;
            cells.forEach((x) => { occ[x] = 1; });
            vs.push({ r, c, len, h });
            done = true;
        }
        if (!done) return null;
    }
    const back = 1 + ri(3, rnd), opts = slides(vs, 0, e, occupy(vs), false);
    let q = 4 - back;
    while (q < 4 && !opts.includes(q)) q++;
    setPos(vs[0], q);
    for (let i = vs.length - 1; i > 1; i--) { const j = 1 + ri(i, rnd); [vs[i], vs[j]] = [vs[j], vs[i]]; }
    return vs;
}

function onCorridor(v, q, row, front) {
    return !v.h && v.c >= front && q <= row && row < q + v.len && !(v.r <= row && row < v.r + v.len);
}

function weight(vs, e) {
    const occ = occupy(vs), front = pos(vs[0]) + vs[0].len;
    let w = 0;
    for (let i = 1; i < vs.length; i++) {
        const v = vs[i];
        if (v.h || v.c < front || v.r > e.i || e.i >= v.r + v.len) continue;
        w += 1 + (slides(vs, i, e, occ, false).some((q) => q + v.len <= e.i || q > e.i) ? 0 : 3);
    }
    return w;
}

function mix(vs, e, depth, rnd) {
    let last = -1;
    for (let s = 0; s < depth; s++) {
        const occ = occupy(vs), front = pos(vs[0]) + vs[0].len;
        let all = [];
        for (let pass = 0; pass < 2 && !all.length; pass++)
            for (let i = 0; i < vs.length; i++) {
                if (pass === 0 && i === last) continue;
                for (const q of slides(vs, i, e, occ, false)) all.push([i, q]);
            }
        if (!all.length) return;
        let m;
        if (s * 2 < depth) {
            const pref = all.filter(([i, q]) => i && onCorridor(vs[i], q, e.i, front));
            const list = pref.length && rnd() < 0.75 ? pref : all;
            m = list[ri(list.length, rnd)];
        } else if (rnd() < 0.25) m = all[ri(all.length, rnd)];
        else {
            let best = -1;
            for (const c of all) {
                const old = pos(vs[c[0]]);
                setPos(vs[c[0]], c[1]);
                const w = weight(vs, e) + rnd();
                setPos(vs[c[0]], old);
                if (w > best) { best = w; m = c; }
            }
        }
        setPos(vs[m[0]], m[1]);
        last = m[0];
    }
}

function attempt(cfg, hi, rnd) {
    const e = { side: 1, i: ri(N, rnd) };
    const vs = place(cfg, e, rnd);
    if (!vs) return null;
    mix(vs, e, hi + 6 + ri(7, rnd), rnd);
    if (canExit(vs, e)) return null;
    const s = solve(vs, e, MAX_MIN, performance.now() + SOLVE_MS);
    if (s.status !== 'ok' || s.min < 2) return null;
    return { vs, e, min: s.min, multi: new Set(s.path.map((m) => m[0])).size >= 2 };
}

function finish(vs, e, min, cfg, rnd) {
    const r = rotate(vs, e, ri(4, rnd));
    return { vehicles: r.vehicles, exit: r.exit, limit: min + cfg.extra };
}

export async function generate(level, rnd = Math.random) {
    const cfg = levelCfg(level), t0 = performance.now();
    const lo = cfg.band[0], hi = cfg.band[1];
    let near = null, best = null, last = t0;
    const tick = async () => {
        if (performance.now() - last > 12) { await new Promise((r) => setTimeout(r, 0)); last = performance.now(); }
    };
    while (performance.now() - t0 < BUDGET_MS) {
        const r = attempt(cfg, cfg.band[1], rnd);
        if (r && r.multi) {
            if (r.min >= lo && r.min <= hi) return finish(r.vs, r.e, r.min, cfg, rnd);
            if (r.min < lo && r.min >= lo - 2 && (!near || r.min > near.min)) near = r;
            if (r.min <= MAX_MIN && (!best || r.min > best.min)) best = r;
        }
        await tick();
    }
    if (near) return finish(near.vs, near.e, near.min, cfg, rnd);
    if (best && best.min >= 4) return finish(best.vs, best.e, best.min, cfg, rnd);
    const t1 = performance.now();
    while (performance.now() - t1 < FINAL_MS) {
        const r = attempt(cfg, cfg.band[1], rnd);
        if (r && r.multi && r.min >= 4 && r.min <= MAX_MIN) return finish(r.vs, r.e, r.min, cfg, rnd);
        await tick();
    }
    return finish(FALLBACK.vs.map((v) => ({ ...v })), FALLBACK.e, FALLBACK.min, cfg, rnd);
}
