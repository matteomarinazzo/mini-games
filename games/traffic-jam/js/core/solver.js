import { N, pos, line, dirOf } from './rules.js';

export function solve(vs, e, maxMoves, deadline) {
    const n = vs.length, len = vs.map((v) => v.len), hz = vs.map((v) => v.h), fx = vs.map(line), d = dirOf(e);
    const pw = [1];
    for (let i = 0; i < n; i++) pw.push(pw[i] * 6);
    let k0 = 0;
    vs.forEach((v, i) => { k0 += pos(v) * pw[i]; });
    const keys = [k0], par = [-1], mv = [0], dep = [0], seen = new Set([k0]);
    const occ = new Uint8Array(N * N), ps = new Int8Array(n);
    for (let h = 0; h < keys.length; h++) {
        if ((h & 255) === 255 && performance.now() > deadline) return { status: 'timeout' };
        const dd = dep[h];
        if (dd >= maxMoves) return { status: 'hard' };
        let k = keys[h];
        occ.fill(0);
        for (let i = 0; i < n; i++) {
            const p = k % 6;
            k = (k - p) / 6;
            ps[i] = p;
            const f = fx[i];
            for (let j = 0; j < len[i]; j++) occ[hz[i] ? f * N + p + j : (p + j) * N + f] = 1;
        }
        let free = true;
        for (let q = d > 0 ? ps[0] + len[0] : ps[0] - 1; q >= 0 && q < N; q += d) if (hz[0] ? occ[fx[0] * N + q] : occ[q * N + fx[0]]) { free = false; break; }
        if (free) {
            const path = [];
            for (let x = h; par[x] >= 0; x = par[x]) path.push([mv[x] >> 3, mv[x] & 7]);
            path.reverse();
            path.push([0, -1]);
            return { status: 'ok', min: dd + 1, path };
        }
        for (let i = 0; i < n; i++) {
            const p = ps[i], f = fx[i], h1 = hz[i];
            const add = (np) => {
                const nk = keys[h] + (np - p) * pw[i];
                if (seen.has(nk)) return;
                seen.add(nk); keys.push(nk); par.push(h); mv.push(i * 8 + np); dep.push(dd + 1);
            };
            for (let q = p - 1; q >= 0 && !(h1 ? occ[f * N + q] : occ[q * N + f]); q--) add(q);
            for (let q = p + len[i]; q < N && !(h1 ? occ[f * N + q] : occ[q * N + f]); q++) add(q - len[i] + 1);
        }
    }
    return { status: 'hard' };
}
