export const biomeStart = (i) => 40 * i * i + 360 * i;
export const biomeLen = (i) => 400 + 80 * i;

export function biomeAt(x) {
    if (!(x > 0)) return 0;
    let i = Math.floor((-360 + Math.sqrt(129600 + 160 * x)) / 80);
    if (i < 0) i = 0;
    while (i > 0 && biomeStart(i) > x) i--;
    while (biomeStart(i + 1) <= x) i++;
    return i;
}

export function hash(a, b) {
    let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1);
    h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35);
    return (h ^ (h >>> 16)) >>> 0;
}

export function palette(i, o) {
    o.h = (i * 47 + Math.floor(i / 360) * 23) % 360;
    o.s = 40 + (i * 13) % 31;
    o.l = 56 + (i * 7) % 13;
}

export const BANDS = [
    { cell: 12, x0: 10, x1: 30, p: .84, zf: 340 },
    { cell: 24, x0: 34, x1: 72, p: .6, zf: 440 },
    { cell: 96, x0: 82, x1: 200, p: .6, zf: 580 },
];

const MIX = [
    [[0, 0, 0, 1, 1, 5, 4], [2], [6]],
    [[4, 1, 1, 7], [2, 2, 3, 3, 2, 8], [6, 10]],
    [[4, 4, 1, 1, 0, 7], [2, 9], [6]],
    [[5, 5, 0, 5, 7], [], [10, 10, 6]],
    [[7, 5, 7], [8, 8, 9, 9, 2], [6]],
    [[0, 0, 0, 1, 5], [9], [6, 6, 10]],
];

const SZ = [
    [3, 2.5, 7, 8], [4, 3, 5, 5], [9, 8, 10, 24], [10, 6, 40, 55], [6, 3, 5, 3], [2.5, 5, 1.8, 3.5],
    [40, 40, 25, 40], [5, 3, 10, 8], [3, 1, 22, 10], [2, 1, 40, 15], [22, 16, 10, 16],
];

const BOXY = [2, 3, 4, 10];

export function itemAt(b, k, side, o) {
    const B = BANDS[b], id = k * 2 + side + b * 7919;
    const h = hash(id, 101 + b);
    o.on = (h & 255) / 255 < B.p;
    if (!o.on) return;
    const g = hash(id, 202 + b);
    const mid = (k + .5) * B.cell;
    o.s = mid;
    const i = biomeAt(mid), m = MIX[i === 0 ? 0 : hash(i, 11) % 6][b];
    if (!m.length) { o.on = false; return; }
    o.kind = m[(g >>> 9) % m.length];
    o.v = ((g >>> 13) & 255) / 255;
    o.u = ((g >>> 21) & 255) / 255;
    const z = SZ[o.kind];
    o.w = z[0] + z[1] * o.v;
    o.h = z[2] + z[3] * o.u;
    o.d = BOXY.includes(o.kind) ? o.w * (.8 + .4 * o.u) : o.w;
    if (o.kind === 6 || o.kind === 10) o.d = o.w;
    const jz = (((h >>> 8) & 255) / 255 - .5) * Math.max(0, B.cell - o.d - 1);
    o.s = mid + jz;
    const slack = Math.max(0, B.x1 - B.x0 - o.w);
    o.X = (side ? 1 : -1) * (B.x0 + o.w * .5 + slack * Math.pow(((h >>> 16) & 255) / 255, 1.3));
}

export const CLOUD_CELL = 90;
export function cloudAt(k, o) {
    const h = hash(k, 303);
    o.on = (h & 255) / 255 < .55;
    if (!o.on) return;
    const g = hash(k, 404);
    o.w = 36 + 40 * (((g >>> 9) & 255) / 255);
    o.d = o.w * .62;
    o.s = (k + .5) * CLOUD_CELL + (((h >>> 8) & 255) / 255 - .5) * (CLOUD_CELL - o.d - 4);
    o.X = ((g & 1) ? 1 : -1) * (30 + 230 * (((h >>> 16) & 255) / 255));
    o.Y = 80 + 80 * (((g >>> 1) & 255) / 255);
    o.h = 8 + 8 * (((g >>> 17) & 63) / 63);
}
