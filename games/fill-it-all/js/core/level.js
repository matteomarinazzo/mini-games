export const MIN_SIZE = 9;
export const MAX_SIZE = 13;

const PARS = { 9: [12, 15], 10: [14, 18], 11: [18, 22], 12: [20, 25], 13: [22, 27] };

const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];

function prng(a) {
    a |= 0;
    return () => {
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

export function generate(seed) {
    const rnd = prng(seed);
    const rint = (n) => (rnd() * n) | 0;
    const w = MIN_SIZE + rint(MAX_SIZE - MIN_SIZE + 1);
    const h = w;
    const [min, max] = PARS[w];
    const inb = (x, y) => x >= 0 && y >= 0 && x < w && y < h;

    for (let attempt = 0; attempt < 40; attempt++) {
        const target = min + rint(max - min + 1);
        const vis = new Uint8Array(w * h);
        const res = new Uint8Array(w * h);
        let budget = 6000;
        const sx = rint(w), sy = rint(h);
        vis[sy * w + sx] = 1;

        const rec = (x, y, n) => {
            if (n === target) return true;
            if (--budget < 0) return false;
            const order = [0, 1, 2, 3];
            for (let i = 3; i > 0; i--) {
                const j = rint(i + 1);
                [order[i], order[j]] = [order[j], order[i]];
            }
            for (const k of order) {
                const [dx, dy] = DIRS[k];
                const path = [], stops = [];
                let cx = x, cy = y;
                for (; ;) {
                    const nx = cx + dx, ny = cy + dy;
                    if (!inb(nx, ny) || res[ny * w + nx]) {
                        stops.push({ len: path.length, wall: -1 });
                        break;
                    }
                    cx = nx; cy = ny;
                    const i = cy * w + cx;
                    path.push(i);
                    const ax = cx + dx, ay = cy + dy;
                    if (inb(ax, ay) && !vis[ay * w + ax]) {
                        stops.push({ len: path.length, wall: ay * w + ax });
                        if (vis[i]) break;
                    }
                }
                for (let i = stops.length - 1; i > 0; i--) {
                    const j = rint(i + 1);
                    [stops[i], stops[j]] = [stops[j], stops[i]];
                }
                for (const s of stops) {
                    const p = path.slice(0, s.len);
                    const fresh = p.filter((i) => !vis[i]);
                    if (!fresh.length) continue;
                    const had = s.wall >= 0 && res[s.wall] === 1;
                    for (const i of fresh) vis[i] = 1;
                    if (s.wall >= 0) res[s.wall] = 1;
                    const e = p[p.length - 1];
                    if (rec(e % w, (e / w) | 0, n + 1)) return true;
                    for (const i of fresh) vis[i] = 0;
                    if (s.wall >= 0 && !had) res[s.wall] = 0;
                }
            }
            return false;
        };

        if (rec(sx, sy, 0)) {
            const murs = [];
            for (let i = 0; i < w * h; i++) if (!vis[i]) murs.push(i);
            return { w, h, murs, x: sx, y: sy, par: target };
        }
    }

    const vis = new Uint8Array(w * h);
    const sx = 0, sy = 0;
    vis[sy * w + sx] = 1;
    let x = sx, y = sy, par = 0;
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
        let moved = false;
        while (inb(x + dx, y + dy)) {
            x += dx; y += dy;
            vis[y * w + x] = 1;
            moved = true;
        }
        if (moved) par++;
    }
    const murs = [];
    for (let i = 0; i < w * h; i++) if (!vis[i]) murs.push(i);
    return { w, h, murs, x: sx, y: sy, par };
}
