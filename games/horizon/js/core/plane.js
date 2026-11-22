const TAU = Math.PI * 2;

function tube(rings, ox, oy, c, n) {
    const out = [];
    for (let i = 0; i < rings.length - 1; i++) {
        const [z0, r0] = rings[i], [z1, r1] = rings[i + 1];
        for (let j = 0; j < n; j++) {
            const a = TAU * j / n, b = TAU * (j + 1) / n;
            out.push([c, [ox + Math.cos(a) * r0, oy + Math.sin(a) * r0, z0, ox + Math.cos(b) * r0, oy + Math.sin(b) * r0, z0, ox + Math.cos(b) * r1, oy + Math.sin(b) * r1, z1, ox + Math.cos(a) * r1, oy + Math.sin(a) * r1, z1]]);
        }
    }
    return out;
}

function lathe(prof, c, n) {
    const out = [];
    for (let i = 0; i < prof.length - 1; i++) {
        const [r0, y0] = prof[i], [r1, y1] = prof[i + 1];
        for (let j = 0; j < n; j++) {
            const a = TAU * j / n, b = TAU * (j + 1) / n;
            out.push([c, [Math.cos(a) * r0, y0, Math.sin(a) * r0, Math.cos(b) * r0, y0, Math.sin(b) * r0, Math.cos(b) * r1, y1, Math.sin(b) * r1, Math.cos(a) * r1, y1, Math.sin(a) * r1]]);
        }
    }
    return out;
}

function build(items) {
    const out = [];
    for (const it of items) {
        const p = it[1], b = it[3] || 0;
        out.push({ c: it[0], p, b });
        if (it[2]) out.push({ c: it[0], p: p.map((v, i) => i % 3 === 0 ? -v : v), b });
    }
    return out;
}

const tail = (c, z, w, y) => [c, [-.08, y, z, -w, y, z - .25, -w, y, z - .35, -.08, y, z - .15], 1];
const fin = (c, z, h, y) => [c, [0, y, z, 0, y + h, z - .3, 0, y + h, z - .4, 0, y, z - .2]];

export const MODELS = [
    {
        id: 'papier', name: 'Avion en papier', price: 0, sc: 1, pal: ['#ffffff', '#d3e0ee', '#9db6cf'], exh: [[0, -.05, -.85]],
        f: build([[0, [0, .06, 1.15, -1, .2, -.8, -.1, .02, -.8], 1], [2, [0, .05, 1.1, -.5, .11, -.78, -.1, .015, -.78], 1, -.5], [1, [0, .04, 1.1, 0, -.32, -.85, 0, 0, -.85]]]),
    },
    {
        id: 'planeur', name: 'Planeur', price: 120, sc: .72, pal: ['#f4f6fa', '#e8453c', '#3d6fb5'], exh: [[0, 0, -1.2]],
        f: build([...tube([[1.1, .01], [.95, .05], [.6, .07], [-.2, .05], [-1.2, .02]], 0, 0, 0, 5),
            [1, [-.05, .07, .3, -1.7, .1, .2, -1.7, .1, 0, -.05, .07, -.1], 1], tail(1, -1, .4, .05), fin(2, -.95, .35, .05),
            [3, [-.03, .08, .75, .03, .08, .75, .03, .13, .4, -.03, .13, .4]]]),
    },
    {
        id: 'biplan', name: 'Biplan', price: 220, sc: .85, pal: ['#d8453a', '#f1d27a', '#2f4f8a'], exh: [], prop: [0, 0, 1.03, .5],
        f: build([...tube([[.9, .1], [.5, .17], [-.3, .12], [-1.1, .03]], 0, 0, 0, 6), ...tube([[1.02, .14], [.88, .15]], 0, 0, 4, 6),
            [1, [-.12, -.1, .5, -1.2, -.1, .5, -1.2, -.1, .1, -.12, -.1, .1], 1], [1, [-.1, .3, .45, -1.2, .3, .45, -1.2, .3, .05, -.1, .3, .05], 1],
            [4, [-.7, -.1, .42, -.7, .3, .42, -.66, .3, .42, -.66, -.1, .42], 1], [4, [-.7, -.1, .12, -.7, .3, .12, -.66, .3, .12, -.66, -.1, .12], 1],
            tail(1, -.9, .5, .03), fin(2, -.85, .4, .05), [4, [-.05, .17, .1, .05, .17, .1, .05, .21, -.15, -.05, .21, -.15]]]),
    },
    {
        id: 'helices', name: 'Avion à hélices', price: 300, sc: .92, pal: ['#3f7d4e', '#c9b37a', '#d33a2c'], exh: [], prop: [0, 0, 1.03, .55],
        f: build([...tube([[.9, .1], [.5, .17], [-.3, .12], [-1.1, .03]], 0, 0, 0, 6), ...tube([[1.02, .14], [.88, .15]], 0, 0, 4, 6),
            [1, [-.12, -.07, .5, -1.15, -.05, .3, -1.15, -.05, -.1, -.12, -.07, -.25], 1], [2, [-.8, -.045, .22, -1.1, -.045, .22, -1.1, -.045, .05, -.8, -.045, .05], 1, -.4],
            tail(1, -.9, .5, .03), fin(2, -.85, .4, .05), [3, [-.07, .16, .35, .07, .16, .35, .06, .22, .05, -.06, .22, .05]],
            [4, [-.35, -.07, .2, -.36, -.3, .2, -.3, -.3, .2, -.3, -.07, .2], 1]]),
    },
    {
        id: 'hydravion', name: 'Hydravion', price: 380, sc: .9, pal: ['#e9eef5', '#2e7fc1', '#f0a32b'], exh: [], prop: [0, .3, .5, .45],
        f: build([...tube([[.95, .08], [.5, .2], [-.4, .17], [-1.15, .04]], 0, 0, 0, 6),
            ...tube([[.6, .03], [.4, .07], [-.5, .07], [-.7, .03]], -.45, -.4, 1, 5), ...tube([[.6, .03], [.4, .07], [-.5, .07], [-.7, .03]], .45, -.4, 1, 5),
            ...tube([[.45, .06], [.3, .1], [-.1, .1], [-.2, .05]], 0, .3, 4, 5),
            [1, [-.1, .27, .4, -1.3, .27, .35, -1.3, .27, -.05, -.1, .27, -.15]],
            [1, [.1, .27, .4, 1.3, .27, .35, 1.3, .27, -.05, .1, .27, -.15]],
            [4, [-.18, .15, .2, -.45, .27, .2, -.42, .27, .2, -.15, .15, .2], 1], [4, [-.45, -.38, .25, -.45, .1, .25, -.41, .1, .25, -.41, -.38, .25], 1],
            tail(1, -1, .5, .04), fin(2, -.95, .45, .04), [3, [-.08, .16, .6, .08, .16, .6, .1, .22, .3, -.1, .22, .3]]]),
    },
    {
        id: 'minijet', name: 'Mini jet', price: 500, sc: .82, pal: ['#f2f4f8', '#1c2a44', '#c9a34d'], exh: [[-.26, .08, -1.15], [.26, .08, -1.15]],
        f: build([...tube([[1.25, .01], [1.05, .09], [.5, .15], [-.6, .14], [-1.2, .08]], 0, 0, 0, 6),
            ...tube([[-.4, .07], [-.7, .09], [-1.15, .08]], -.26, .08, 1, 5), ...tube([[-.4, .07], [-.7, .09], [-1.15, .08]], .26, .08, 1, 5),
            [1, [-.14, -.06, .25, -1, -.04, -.35, -1, -.04, -.55, -.14, -.06, -.25], 1], fin(2, -.75, .5, .1), [1, [-.02, .6, -1.05, -.42, .61, -1.2, -.42, .61, -1.3, -.02, .6, -1.15], 1],
            [3, [-.06, .13, .8, .06, .13, .8, .07, .18, .55, -.07, .18, .55]]]),
    },
    {
        id: 'ligne', name: 'Avion de ligne', price: 700, sc: 1.1, pal: ['#f6f8fb', '#2f5fa8', '#e63b3b'], exh: [],
        f: build([...tube([[1.3, .02], [1.15, .1], [.8, .15], [-.7, .15], [-1.3, .05]], 0, 0, 5, 8),
            ...tube([[.4, .05], [.3, .1], [-.1, .1], [-.15, .07]], -.55, -.17, 4, 6), ...tube([[.4, .05], [.3, .1], [-.1, .1], [-.15, .07]], .55, -.17, 4, 6),
            [1, [-.14, -.1, .3, -1.3, -.02, -.45, -1.3, -.02, -.65, -.14, -.1, -.25], 1], tail(1, -1, .55, .08), fin(0, -.9, .55, .12),
            [2, [.153, .07, .9, .153, .07, -.9, .153, .1, -.9, .153, .1, .9], 1], [3, [-.06, .12, 1, .06, .12, 1, .08, .16, .85, -.08, .16, .85]]]),
    },
    {
        id: 'chasseur', name: 'Avion de chasse', price: 900, sc: .92, pal: ['#6f7f8f', '#4f5d6b', '#e8573a'], exh: [[-.07, 0, -1.1], [.07, 0, -1.1]],
        f: build([...tube([[1.4, .01], [1, .07], [.3, .13], [-.9, .12], [-1.1, .09]], 0, 0, 0, 6),
            [1, [-.12, 0, .5, -1.05, -.02, -.8, -1.05, -.02, -.95, -.1, 0, -.9], 1], [1, [-.1, .02, -.8, -.5, 0, -1.1, -.5, 0, -1.2, -.1, .02, -1], 1],
            [2, [-.2, .08, -.55, -.28, .5, -1, -.28, .5, -1.1, -.18, .08, -1], 1], [3, [-.06, .12, .9, .06, .12, .9, .07, .17, .4, -.07, .17, .4]]]),
    },
    {
        id: 'fusee', name: 'Fusée', price: 1200, sc: .85, pal: ['#e8ecf2', '#d9392e', '#3d8bd6'], exh: [[0, 0, -1]], fl: 2,
        f: build([...tube([[1.4, .01], [1.15, .1], [.7, .19]], 0, 0, 1, 8), ...tube([[.7, .19], [-.9, .2], [-1, .17]], 0, 0, 0, 8),
            [1, [-.19, 0, -.4, -.75, -.12, -1.1, -.75, -.12, -1.2, -.19, 0, -.9], 1], [1, [0, -.2, -.4, 0, -.7, -1.1, 0, -.7, -1.2, 0, -.2, -.9]],
            [1, [0, .2, -.4, 0, .7, -1.1, 0, .7, -1.2, 0, .2, -.9]], [3, [-.07, .2, .5, .07, .2, .5, .07, .22, .3, -.07, .22, .3]]]),
    },
    {
        id: 'ovni', name: 'Soucoupe', price: 1500, sc: .9, pal: ['#aeb8c6', '#6d7a8c', '#7cf0b5'], exh: [[0, -.1, -.6]],
        f: build([...lathe([[.3, .12], [.9, .02], [1.1, -.02], [.9, -.1], [.4, -.16]], 0, 12), ...lathe([[1.12, 0], [1.12, -.06]], 2, 12),
            ...lathe([[0, .36], [.18, .3], [.34, .2], [.4, .12]], 3, 10)]),
    },
];

export const modelOf = (id) => MODELS.find((m) => m.id === id) || MODELS[0];

const L = [-.307, .768, -.563];
export const FIX = [0, 0, 0, '#9fd8f5', '#2b3140', '#f4f6fa'], HEX = {};
const rgb = (h) => HEX[h] || (HEX[h] = [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);
let RX = 0, RY = 0, RZ = 0;

export function drawPlane(cx, m, pal, X, Y, S, o) {
    const s = S * m.sc, t = o.t || 0;
    const cy = Math.cos(o.yaw || 0), sy = Math.sin(o.yaw || 0), cp = Math.cos(o.pitch || 0), sp = Math.sin(o.pitch || 0), cr = Math.cos(o.roll || 0), sr = Math.sin(o.roll || 0);
    const rot = (x, y, z) => {
        const a = x * cy + z * sy, c = -x * sy + z * cy, b = y * cp + c * sp;
        RZ = -y * sp + c * cp; RX = a * cr - b * sr; RY = a * sr + b * cr;
    };
    const px = () => X + RX * s / (1 + RZ * .22), py = () => Y - RY * s / (1 + RZ * .22);
    cx.save();
    cx.lineJoin = 'round'; cx.lineCap = 'round';
    if (m.prop) {
        const [qx, qy, qz, qr] = m.prop;
        cx.fillStyle = 'rgba(255,255,255,.17)'; cx.beginPath();
        for (let j = 0; j < 14; j++) { const a = TAU * j / 14; rot(qx + qr * Math.cos(a), qy + qr * Math.sin(a), qz); j ? cx.lineTo(px(), py()) : cx.moveTo(px(), py()); }
        cx.fill();
        cx.strokeStyle = 'rgba(25,25,30,.7)'; cx.lineWidth = Math.max(1.5, s * .03); cx.beginPath();
        const th = t * .06;
        for (let j = 0; j < 2; j++) {
            const a = th + j * Math.PI;
            rot(qx, qy, qz); cx.moveTo(px(), py());
            rot(qx + qr * Math.cos(a), qy + qr * Math.sin(a), qz); cx.lineTo(px(), py());
        }
        cx.stroke();
    }
    const fs = m.f, n = fs.length, R = new Array(n), key = new Array(n), idx = new Array(n);
    for (let i = 0; i < n; i++) {
        const p = fs[i].p, r = [];
        let zs = 0;
        for (let j = 0; j < p.length; j += 3) { rot(p[j], p[j + 1], p[j + 2]); r.push(RX, RY, RZ); zs += RZ; }
        R[i] = r; key[i] = zs / (p.length / 3) + fs[i].b; idx[i] = i;
    }
    idx.sort((a, b) => key[b] - key[a]);
    cx.lineWidth = Math.max(.6, s * .012); cx.strokeStyle = 'rgba(0,0,0,.2)';
    for (const i of idx) {
        const r = R[i], f = fs[i];
        let nx = (r[4] - r[1]) * (r[8] - r[2]) - (r[5] - r[2]) * (r[7] - r[1]);
        let ny = (r[5] - r[2]) * (r[6] - r[0]) - (r[3] - r[0]) * (r[8] - r[2]);
        let nz = (r[3] - r[0]) * (r[7] - r[1]) - (r[4] - r[1]) * (r[6] - r[0]);
        const l = Math.hypot(nx, ny, nz);
        let k = .75;
        if (l > 1e-7) { if (nz > 0) { nx = -nx; ny = -ny; nz = -nz; } k = .45 + .55 * Math.max(0, (nx * L[0] + ny * L[1] + nz * L[2]) / l); }
        const c = rgb(f.c < 3 ? pal[f.c] : FIX[f.c]);
        cx.fillStyle = `rgb(${c[0] * k | 0},${c[1] * k | 0},${c[2] * k | 0})`;
        cx.beginPath();
        for (let j = 0; j < r.length; j += 3) {
            const q = 1 / (1 + r[j + 2] * .22), sx = X + r[j] * s * q, sy2 = Y - r[j + 1] * s * q;
            j ? cx.lineTo(sx, sy2) : cx.moveTo(sx, sy2);
        }
        cx.closePath(); cx.fill(); cx.stroke();
    }
    if (o.thr) {
        const e = m.exh, fl = m.fl || 1;
        for (let i = 0; i < e.length; i++) {
            rot(e[i][0], e[i][1], e[i][2]);
            const x = px(), y = py(), rr = s * fl * (.08 + .03 * Math.sin(t * .04 + i * 2));
            cx.fillStyle = 'rgba(255,140,40,.85)'; cx.beginPath(); cx.arc(x, y, rr, 0, TAU); cx.fill();
            cx.fillStyle = 'rgba(255,240,170,.95)'; cx.beginPath(); cx.arc(x, y, rr * .55, 0, TAU); cx.fill();
        }
    }
    cx.restore();
}
