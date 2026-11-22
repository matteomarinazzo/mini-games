export const N = 6, MAX_MIN = 20;

export function levelCfg(L) {
    if (L <= 1) return { others: [4, 5], trucks: [0, 1], band: [6, 8], extra: 3 };
    if (L <= 3) return { others: [5, 6], trucks: [1, 1], band: [8, 11], extra: 2 };
    if (L <= 6) return { others: [6, 7], trucks: [1, 2], band: [11, 15], extra: 2 };
    if (L <= 10) return { others: [7, 8], trucks: [2, 2], band: [14, 18], extra: 1 };
    return { others: [8, 9], trucks: [2, 3], band: [16, 20], extra: 1 };
}

export const pos = (v) => (v.h ? v.c : v.r);
export const line = (v) => (v.h ? v.r : v.c);
export const setPos = (v, q) => { if (v.h) v.c = q; else v.r = q; };
export const dirOf = (e) => (e.side === 1 || e.side === 2 ? 1 : -1);
export const exitPos = (v, e) => (dirOf(e) > 0 ? N - v.len + 1 : -1);
export const outPos = (v, e) => (dirOf(e) > 0 ? N : -v.len);

export function occupy(vs, skip = -1) {
    const o = new Uint8Array(N * N);
    for (let i = 0; i < vs.length; i++) {
        if (i === skip) continue;
        const v = vs[i];
        for (let k = 0; k < v.len; k++) o[v.h ? v.r * N + v.c + k : (v.r + k) * N + v.c] = i + 1;
    }
    return o;
}

export function canExit(vs, e, occ = occupy(vs)) {
    const v = vs[0], p = pos(v), f = line(v), d = dirOf(e);
    for (let q = d > 0 ? p + v.len : p - 1; q >= 0 && q < N; q += d) if (v.h ? occ[f * N + q] : occ[q * N + f]) return false;
    return true;
}

export function slides(vs, i, e, occ = occupy(vs), withExit = true) {
    const v = vs[i], p = pos(v), f = line(v), out = [];
    const at = (q) => (v.h ? occ[f * N + q] : occ[q * N + f]);
    for (let q = p - 1; q >= 0 && !at(q); q--) out.push(q);
    for (let q = p + v.len; q < N && !at(q); q++) out.push(q - v.len + 1);
    if (withExit && i === 0 && canExit(vs, e, occ)) out.push(exitPos(v, e));
    return out;
}

export function rotate(vs, e, k) {
    let a = vs.map((v) => ({ ...v })), x = { ...e };
    for (let t = 0; t < k; t++) {
        a = a.map((v) => (v.h ? { r: v.c, c: N - 1 - v.r, len: v.len, h: false } : { r: v.c, c: N - v.r - v.len, len: v.len, h: true }));
        x = { side: (x.side + 1) % 4, i: x.side === 1 || x.side === 3 ? N - 1 - x.i : x.i };
    }
    return { vehicles: a, exit: x };
}

const int = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi;

export function validBoard(vs, e) {
    if (!e || !int(e.side, 0, 3) || !int(e.i, 0, N - 1)) return false;
    if (!Array.isArray(vs) || vs.length < 5 || vs.length > 10) return false;
    const seen = new Uint8Array(N * N);
    for (let i = 0; i < vs.length; i++) {
        const v = vs[i];
        if (!v || typeof v.h !== 'boolean' || !int(v.len, 2, 3) || !int(v.r, 0, N - 1) || !int(v.c, 0, N - 1)) return false;
        if (v.h ? v.c + v.len > N : v.r + v.len > N) return false;
        for (let k = 0; k < v.len; k++) {
            const x = v.h ? v.r * N + v.c + k : (v.r + k) * N + v.c;
            if (seen[x]) return false;
            seen[x] = 1;
        }
    }
    const r = vs[0], horiz = e.side === 1 || e.side === 3;
    return r.len === 2 && r.h === horiz && line(r) === e.i;
}
