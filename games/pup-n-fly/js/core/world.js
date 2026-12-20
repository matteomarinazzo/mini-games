export const PPM = 40; // pixels par mètre
export const CHUNK = 1600;
export const GRAVITY = 900;
const PER = 3, SW = CHUNK / PER;
const AHEAD = 5200, BEHIND = 2600, FLAT = 900;
export const BIOME_W = 250 * PPM;

// e : rebond, mu : frottement à l’impact, roll : freinage au roulement, g : gravité.
export const BIOMES = [
    { name: 'Prairie', icon: '🌾', e: .56, mu: .14, roll: 290, g: 1, desc: 'Des moulins, des pommiers et un départ en douceur.' },
    { name: 'Plage', icon: '🏖️', e: .5, mu: .17, roll: 360, g: 1, desc: 'Le sable freine, mais l’eau fait ricocher.' },
    { name: 'Forêt d’automne', icon: '🍂', e: .55, mu: .15, roll: 300, g: 1, desc: 'Des feuilles rousses et des citrouilles.' },
    { name: 'Monts enneigés', icon: '❄️', e: .47, mu: .06, roll: 140, g: 1, desc: 'Ça rebondit peu, mais ça glisse très loin.' },
    { name: 'Canyon', icon: '🏜️', e: .58, mu: .14, roll: 290, g: 1, desc: 'De la roche rouge et des geysers brûlants.' },
    { name: 'Pays des bonbons', icon: '🍭', e: .66, mu: .12, roll: 280, g: 1, desc: 'Un sol en guimauve, le plus rebondissant de tous.' },
    { name: 'Nuit étoilée', icon: '🌙', e: .56, mu: .14, roll: 290, g: 1, desc: 'Un château, des aurores et des lucioles.' },
    { name: 'Jungle', icon: '🌴', e: .56, mu: .16, roll: 320, g: 1, desc: 'Des temples oubliés, des lianes et des mares.' },
    { name: 'Ville', icon: '🏙️', e: .54, mu: .1, roll: 220, g: 1, desc: 'Le bitume roule bien, et les néons éclairent la nuit.' },
    { name: 'Volcan', icon: '🌋', e: .56, mu: .15, roll: 310, g: 1, desc: 'La lave brûle les pattes, mais quel rebond !' },
    { name: 'Fonds marins', icon: '🐠', e: .52, mu: .15, roll: 330, g: .8, desc: 'Sous l’eau, le chien est plus léger.' },
    { name: 'Lune', icon: '🚀', e: .6, mu: .13, roll: 300, g: .62, desc: 'Presque pas de gravité : des bonds immenses.' },
];
const PATCH = {
    mud: { id: 'mud', e: .06, mu: .5, roll: 1500 },
    sand: { id: 'sand', e: .25, mu: .28, roll: 720 },
    ice: { id: 'ice', e: .42, mu: .015, roll: 30 },
    lava: { id: 'lava', e: .2, mu: .3, roll: 620 },
    water: { id: 'water', e: .12, mu: .34, roll: 1050 },
};
export const LETTERS = ['W', 'O', 'U', 'F'];
const GIFTS = ['coins', 'magnet', 'spring', 'turbo', 'star'];

export const hash = (a, b) => {
    let h = Math.imul(a ^ 0x9E3779B9, 0x85EBCA6B) ^ Math.imul(b + 0x7F4A7C15, 0xC2B2AE35);
    h = Math.imul(h ^ (h >>> 15), 0x2C1B3C6D);
    return (h ^ (h >>> 13)) >>> 0;
};
export function rng(seed) {
    let a = seed | 0;
    return () => {
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

const REACH = { tramp: 110, spring: 80, mush: 130, ramp: 160, fan: 500, current: 330, turbine: 230, cannon: 110, barrel: 80, brick: 90, wall: 90, web: 110, wind: 420, spikes: 110, bone: 60, bumper: 100, geyser: 70, bubble: 90, portal: 100, gate: 0, ring: 40, balloon: 120, goose: 70, ufo: 120, firework: 70, cat: 90, tornado: 130, storm: 140, gift: 80, letter: 70 };

/* ---------- Schémas de parcours ----------
   g : B = aide (propulsion, rebond), N = neutre, M = obstacle. min : difficulté minimale. only : mondes concernés. */
const PATTERNS = [
    { g: 'B', w: 3, min: 0, make: (b, x) => { b.add('tramp', x + 90); b.arc(x + 150, b.g(x) - 170, 250, 150, 6); } },
    { g: 'B', w: 2, min: 0, make: (b, x) => { b.add('spring', x + 150); for (let i = 0; i < 6; i++) b.coin(x + 175 + i * 12, b.g(x) - 190 - i * 62); } },
    { g: 'B', w: 2, min: 0, make: (b, x) => { b.add('mush', x + 80); b.add('mush', x + 380, { s: .8 }); b.arc(x + 110, b.g(x) - 230, 240, 70, 5); } },
    { g: 'B', w: 2, min: 0, make: (b, x) => { b.add('ramp', x + 100); b.add('fan', x + 270, { dir: 'right' }); b.line(x + 230, b.g(x) - 130, 6, 46, -16); } },
    { g: 'B', w: 2, min: 0, make: (b, x) => { b.add('barrel', x + 100); b.ring(x + 330, b.g(x) - 330, 62, 8); b.coin(x + 330, b.g(x) - 330, 5); } },
    { g: 'B', w: 1.6, min: .05, make: (b, x) => { // canon et pièces sur sa trajectoire
        const a = b.rand(.6, .95), y = b.g(x + 90) - 62, v = 1350;
        b.add('cannon', x + 90, { a });
        for (let i = 0; i < 9; i++) { const t = .16 + i * .075; b.coin(x + 90 + Math.cos(a) * v * t, y - Math.sin(a) * v * t + .5 * GRAVITY * t * t); }
    } },
    { g: 'B', w: 2, min: 0, make: (b, x) => { b.add('fan', x + 160, { dir: 'up' }); for (let i = 0; i < 5; i++) b.coin(x + 160, b.g(x) - 110 - i * 56); b.add('bone', x + 160, { y: b.g(x) - 420 }); } },
    { g: 'B', w: 1.5, min: .05, make: (b, x) => { b.add('tramp', x + 80); b.add('turbine', x + 330, { y: b.g(x) - 330 }); b.line(x + 130, b.g(x) - 180, 4, 42, -34); } },
    { g: 'B', w: 1.5, min: .05, make: (b, x) => { b.add('ramp', x + 90); b.add('current', x + 350, { y: b.g(x) - 230, w: 300, h: 150, a: -.45 }); b.line(x + 230, b.g(x) - 170, 6, 44, -21); } },
    { g: 'B', w: 1, min: .2, make: (b, x) => { b.add('barrel', x + 70); b.add('barrel', x + 190); b.add('barrel', x + 310); b.arc(x + 60, b.g(x) - 300, 320, 60, 7); } },
    { g: 'B', w: 1.6, min: 0, make: (b, x) => { b.add('cat', x + 150); b.arc(x + 210, b.g(x) - 150, 230, 90, 6); } },
    { g: 'B', w: 1.6, min: 0, make: (b, x) => { for (const [dx, h] of [[110, 130], [250, 250], [385, 140]]) b.add('bumper', x + dx, { y: b.g(x + dx) - h }); b.line(x + 160, b.g(x) - 215, 4, 60, 0); b.coin(x + 250, b.g(x) - 120, 5); } },
    { g: 'B', w: 1.6, min: 0, make: (b, x) => { b.add('bubble', x + 170, { y: b.g(x) - 78 }); b.line(x + 225, b.g(x) - 110, 7, 46, -28); } },
    { g: 'B', w: 1.5, min: 0, make: (b, x) => { const a = .9, v = 1450; b.add('firework', x + 130, { a }); for (let i = 1; i < 9; i++) { const t = i * .085, q = a - t * .55; b.coin(x + 130 + Math.cos(q) * v * t, b.g(x) - 50 - Math.sin(q) * v * t); } } },
    { g: 'B', w: 1.6, min: 0, make: (b, x) => { b.add('tramp', x + 70); [[190, 260, -.5], [305, 335, -.3], [425, 370, -.08]].forEach(([dx, h, a]) => b.add('ring', x + dx, { y: b.g(x) - h, a })); } },
    { g: 'B', w: 1.3, min: 0, make: (b, x) => { b.add('balloon', x + 240, { y: b.g(x) - 190, c: Math.floor(b.rand(0, 4)) }); b.arc(x + 130, b.g(x) - 290, 230, 80, 6); } },
    { g: 'B', w: 1, min: .03, make: (b, x) => b.portal(x + 190, b.g(x) - 125) },
    { g: 'B', w: 1.1, min: .08, make: (b, x) => { b.add('tornado', x + 230); b.ring(x + 230, b.g(x) - 200, 90, 8); } },
    { g: 'B', w: 4, min: 0, only: [1, 4, 7, 8, 9, 10], make: (b, x) => { b.add('geyser', x + 200, { ph: b.rand(0, 3) }); for (let i = 0; i < 6; i++) b.coin(x + 200, b.g(x) - 130 - i * 58); b.add('bone', x + 200, { y: b.g(x) - 500 }); } },
    { g: 'B', w: 4, min: 0, only: [9], make: (b, x) => { b.add('lava', x + 240, { w: 340 }); b.arc(x + 90, b.g(x) - 170, 300, 90, 7); } },

    { g: 'N', w: 1.4, min: 0, make: (b, x) => { b.gift(x + 230, b.g(x) - 130); b.arc(x + 120, b.g(x) - 190, 220, 60, 5); } },
    { g: 'N', w: 1.2, min: 0, make: (b, x) => { for (let i = 0; i < 3; i++) b.add('goose', x + 110 + i * 95, { y: b.g(x) - 190 - (i === 1 ? 46 : 0), vx: 70 }); } },
    { g: 'N', w: 7, min: 0, only: [3], make: (b, x) => { b.add('ice', x + 250, { w: 420 }); b.line(x + 70, b.g(x) - 42, 8, 50, 0); } },
    { g: 'N', w: 3, min: 0, make: (b, x) => b.arc(x + 80, b.g(x) - 60, 320, 120, 8) },
    { g: 'N', w: 2, min: 0, make: (b, x) => b.line(x + 60, b.g(x) - 45, 8, 48, 0) },
    { g: 'N', w: 1.5, min: 0, make: (b, x) => { b.add('bone', x + 230, { y: b.g(x) - 120 }); b.ring(x + 230, b.g(x) - 120, 70, 8); } },
    { g: 'N', w: 1.5, min: 0, make: (b, x) => { for (let i = 0; i < 9; i++) b.coin(x + 60 + i * 44, b.g(x) - 130 + Math.sin(i * .9) * 60); } },
    { g: 'N', w: 1, min: 0, make: (b, x) => { b.add('barrel', x + 220); b.line(x + 300, b.g(x) - 230, 4, 46, -20); } },

    { g: 'M', w: 4, min: 0, only: [0, 1, 7, 8], make: (b, x) => { b.add('water', x + 240, { w: b.rand(280, 400) }); for (let i = 0; i < 3; i++) b.arc(x + 90 + i * 110, b.g(x) - 46, 90, 44, 4); } },
    { g: 'M', w: 1.4, min: .05, make: (b, x) => { b.add('storm', x + 240, { y: b.g(x) - b.rand(230, 300) }); b.line(x + 90, b.g(x) - 60, 7, 48, 0); } },
    { g: 'M', w: 2.4, min: 0, make: (b, x) => { b.add('brick', x + 230, { h: b.rand(150, 190) }); b.line(x + 300, b.g(x) - 60, 4, 46, 0); } },
    { g: 'M', w: 2, min: 0, make: (b, x) => { b.add('mud', x + 220, { w: b.rand(220, 340) }); b.arc(x + 80, b.g(x) - 130, 280, 90, 6); } },
    { g: 'M', w: 2, min: 0, only: [0, 1, 2, 4, 5, 6, 10], make: (b, x) => { b.add('sand', x + 230, { w: b.rand(260, 380) }); b.line(x + 90, b.g(x) - 90, 6, 52, 0); } },
    { g: 'M', w: 1.6, min: .05, make: (b, x) => b.add('web', x + 240, { y: b.g(x) - b.rand(90, 150) }) },
    { g: 'M', w: 1.6, min: .1, make: (b, x) => { b.add('spikes', x + 220); b.arc(x + 110, b.g(x) - 120, 220, 70, 5); } },
    { g: 'M', w: 1.6, min: .1, make: (b, x) => { b.add('wind', x + 240, { y: b.g(x) - b.rand(170, 260), w: 380, h: 220 }); b.line(x + 80, b.g(x) - 60, 5, 60, 0); } },
    // Béton : toujours précédé d’une aide pour pouvoir passer par-dessus.
    { g: 'M', w: 1.8, min: .08, make: (b, x) => { b.add('spring', x + 70); b.add('wall', x + 400, { h: b.rand(80, 110) }); b.line(x + 120, b.g(x) - 220, 5, 44, -24); } },
    { g: 'M', w: 1.6, min: .25, make: (b, x) => { b.add('tramp', x + 80); b.add('wall', x + 420, { h: b.rand(100, 150) }); b.arc(x + 160, b.g(x) - 250, 260, 60, 5); } },
    { g: 'M', w: 1.4, min: .3, make: (b, x) => { b.add('brick', x + 130, { h: 160 }); b.add('brick', x + 370, { h: 200 }); b.line(x + 195, b.g(x) - 60, 3, 50, 0); } },
    { g: 'M', w: 1.2, min: .35, make: (b, x) => { b.add('spikes', x + 100); b.add('brick', x + 330, { h: 180 }); } },
    { g: 'M', w: 1.2, min: .4, make: (b, x) => { b.add('mud', x + 160, { w: 240 }); b.add('web', x + 380, { y: b.g(x) - 130 }); } },
    { g: 'M', w: 1.2, min: .45, make: (b, x) => { b.add('ramp', x + 90); b.add('wind', x + 330, { y: b.g(x) - 260, w: 300, h: 260 }); b.line(x + 180, b.g(x) - 190, 5, 50, -20); } },
    { g: 'M', w: 1.2, min: .5, make: (b, x) => { b.add('sand', x + 130, { w: 220 }); b.add('spikes', x + 360); } },
];

const PAW = [[0, 22, 5], [-34, -6, 1], [-14, -30, 1], [14, -30, 1], [34, -6, 1]];
const SKY = [
    (b, x, y) => b.arc(x, y, 300, 110, 8),
    (b, x, y) => b.line(x, y, 7, 48, b.rand(-18, 18)),
    (b, x, y) => { b.ring(x + 120, y, 80, 10); b.coin(x + 120, y, 5); },
    (b, x, y) => { for (const [px, py, v] of PAW) b.coin(x + 100 + px * 1.5, y + py * 1.5, v); },
    (b, x, y) => { for (let i = 0; i < 9; i++) b.coin(x + i * 44, y + Math.sin(i * .9) * 56); },
];

// Figures aériennes : [poids, altitude minimale de l’étage, tracé].
const AIR = [
    [5, 0, (b, x, y) => SKY[Math.floor(b.rand(0, SKY.length))](b, x, y)],
    [1.4, 0, (b, x, y) => { b.add('turbine', x + 120, { y }); b.line(x + 230, y - 14, 4, 46, -12); }],
    [1.4, 0, (b, x, y) => { b.add('current', x + 170, { y, w: 340, h: 170, a: b.rand(-.6, -.1) }); b.line(x + 60, y + 20, 5, 46, -14); }],
    [.8, 0, (b, x, y) => { b.add('bone', x + 120, { y }); b.ring(x + 120, y, 70, 8); }],
    [.7, 0, (b, x, y) => b.add('wind', x + 200, { y, w: 380, h: 240 })],
    [1.5, 0, (b, x, y) => { for (let i = 0; i < 3; i++) b.add('ring', x + 60 + i * 190, { y: y - Math.sin(i * 1.5) * 26, a: -.22 + i * .12 }); b.line(x + 95, y - 10, 3, 34, -3); b.line(x + 285, y - 24, 3, 34, 0); }],
    [1.2, 0, (b, x, y) => { b.add('balloon', x + 150, { y, c: Math.floor(b.rand(0, 4)) }); b.arc(x + 50, y - 110, 220, 70, 6); }],
    [1.1, 0, (b, x, y) => { for (let i = 0; i < 3; i++) b.add('goose', x + 60 + i * 100, { y: y - (i === 1 ? 50 : 0), vx: 90 }); }],
    [.9, 0, (b, x, y) => { b.add('bubble', x + 120, { y }); b.line(x + 180, y - 40, 6, 46, -28); }],
    [.9, 0, (b, x, y) => b.gift(x + 150, y)],
    [1, 300, (b, x, y) => b.add('storm', x + 180, { y })],
    [1.3, 1000, (b, x, y) => { b.add('ufo', x + 160, { y }); b.ring(x + 160, y + 150, 60, 7); }],
];

export class World {
    constructor(seed, want = LETTERS) {
        this.seed = seed >>> 0;
        this.want = want; // lettres du mot WOUF encore à trouver
        const r = rng(this.seed);
        this.p1 = r() * 6.28; this.p2 = r() * 6.28; this.p3 = r() * 6.28;
        this.order = BIOMES.map((_, i) => i); // la prairie d’abord, puis un ordre propre à chaque partie
        for (let i = this.order.length - 1; i > 1; i--) { const j = 1 + Math.floor(r() * i); [this.order[i], this.order[j]] = [this.order[j], this.order[i]]; }
        this.chunks = [];
        this.next = 0;
        this.last = null;
        this.bad = 0;
        this.clock = 0;
        this.update(0);
    }

    difficulty(x) { return 1 - Math.exp(-Math.max(0, x / PPM - 60) / 900); }

    ground(x) {
        if (x < 600) return 0;
        const a = smooth((x - 600) / 3000) * (24 + 34 * this.difficulty(x));
        return a * (.5 * Math.sin(x / 410 + this.p1) + .8 * Math.sin(x / 910 + this.p2) + 1.2 * Math.sin(x / 2300 + this.p3));
    }

    slope(x) { return (this.ground(x + 6) - this.ground(x - 6)) / 12; }

    biome(x) { return this.order[Math.floor(Math.max(0, x) / BIOME_W) % BIOMES.length]; }

    surface(x) {
        const ci = Math.floor(x / CHUNK);
        for (const c of this.chunks) {
            if (c.i !== ci) continue;
            for (const p of c.patches) if (Math.abs(x - p.x) < p.w / 2) return PATCH[p.t];
        }
        return BIOMES[this.biome(x)];
    }

    patch(x) {
        const ci = Math.floor(x / CHUNK);
        for (const c of this.chunks) if (c.i === ci) for (const p of c.patches) if (Math.abs(x - p.x) < p.w / 2) return p;
        return null;
    }

    update(x) {
        while (this.next * CHUNK < x + AHEAD) this.gen(this.next++);
        while (this.chunks.length && (this.chunks[0].i + 1) * CHUNK < x - BEHIND) this.chunks.shift();
    }

    gen(i) {
        const r = rng(hash(this.seed, i)), x0 = i * CHUNK, c = { i, objs: [], patches: [], coins: [] };
        const ground = (x) => this.ground(x);
        const biome = (x) => this.biome(x);
        const b = {
            rand: (lo, hi) => lo + r() * (hi - lo),
            g: ground,
            add(t, x, o = {}) {
                const y = ground(x), ob = { t, x, y, gy: y, b: biome(x), k: 9, n: 0, cd: 0, dead: false, reach: REACH[t], ...o };
                if (PATCH[t]) c.patches.push(ob); else c.objs.push(ob);
            },
            gift(x, y) { b.add('gift', x, { y, kind: GIFTS[Math.floor(r() * GIFTS.length)] }); },
            portal(x, y) {
                const tx = x + b.rand(950, 1500), ty = ground(tx) - b.rand(230, 420);
                b.add('portal', x, { y, tx, ty });
                b.add('gate', tx, { y: ty });
                b.line(tx + 70, ty - 4, 5, 46, -6);
            },
            coin(x, y, v = 1) { c.coins.push({ x, y: Math.min(y, ground(x) - 34), v, ph: x * .02, got: false }); },
            line(x, y, n, dx, dy) { for (let k = 0; k < n; k++) b.coin(x + k * dx, y + k * dy); },
            arc(x, y, w, h, n) { for (let k = 0; k < n; k++) { const t = k / (n - 1); b.coin(x + t * w, y - Math.sin(t * Math.PI) * h); } },
            ring(x, y, rad, n) { for (let k = 0; k < n; k++) b.coin(x + Math.cos(k / n * 6.283) * rad, y + Math.sin(k / n * 6.283) * rad); },
        };
        const sure = Math.floor(r() * PER); // au moins une aide par portion
        for (let s = 0; s < PER; s++) {
            const x = x0 + s * SW, d = this.difficulty(x);
            if (x < FLAT) { if (x > 300) b.arc(x, -190, 300, 90, 6); continue; }
            const t = r(), bad = .2 + .42 * d;
            let g = s === sure || x < FLAT + SW * 1.5 ? 'B' : t < bad ? 'M' : t < bad + .24 + .1 * d ? 'N' : 'B';
            if (g === 'M' && this.bad >= 2) g = 'N'; // jamais plus de deux obstacles d’affilée
            this.bad = g === 'M' ? this.bad + 1 : 0;
            const bi = this.biome(x + SW / 2), pool = PATTERNS.filter((p) => p.g === g && p.min <= d && p !== this.last && (!p.only || p.only.includes(bi)));
            let pick = r() * pool.reduce((a, p) => a + p.w, 0), p = pool[0];
            for (const q of pool) { p = q; if ((pick -= q.w) <= 0) break; }
            this.last = p;
            p.make(b, x + 20);
        }
        if (i > 0) { // étages aériens
            [[330, 620], [700, 1150], [1250, 2100], [2300, 3400]].forEach(([lo, hi], k) => {
                if (r() > [.85, .8, .75, .7][k]) return;
                const x = x0 + b.rand(80, CHUNK - 480), y = ground(x) - b.rand(lo, hi), pool = AIR.filter((q) => q[1] <= lo);
                let q = r() * pool.reduce((a, z) => a + z[0], 0), f = pool[0];
                for (const z of pool) { f = z; if ((q -= z[0]) <= 0) break; }
                f[2](b, x, y);
            });
            if (this.want.length && r() < .26) { const x = x0 + b.rand(200, CHUNK - 200); b.add('letter', x, { y: ground(x) - b.rand(70, 380), c: this.want[Math.floor(r() * this.want.length)] }); }
        }
        this.chunks.push(c);
    }

    tick(dt) {
        this.clock += dt;
        for (const c of this.chunks) for (const o of c.objs) {
            o.k += dt;
            if (o.cd > 0) o.cd -= dt;
            if (o.vx) o.x += o.vx * dt;
            if (o.ph !== undefined) o.now = (this.clock + o.ph) % 2.4; // cycle du geyser
            if (o.leave >= 0) { o.leave += dt; o.y -= 1100 * o.leave * dt; o.dead = o.leave > 1.5; }
        }
    }

    // Un baril amorcé à proximité peut encore relancer le chien.
    threat(d) {
        for (const c of this.chunks) for (const o of c.objs) if (o.fuse > 0 && !o.dead && Math.abs(o.x - d.x) < 320) return true;
        return false;
    }

    collect(d, dt, magnet, cb) {
        const ci = Math.floor(d.x / CHUNK);
        for (const c of this.chunks) {
            if (c.i < ci - 1 || c.i > ci + 1) continue;
            for (const q of c.coins) {
                if (q.got) continue;
                const dx = d.x - q.x, dy = d.y - q.y, lim = magnet || 60;
                if (dx > lim || dx < -lim || dy > lim || dy < -lim) continue;
                const dist = Math.hypot(dx, dy);
                if (dist < d.r + (q.v > 1 ? 26 : 20)) { q.got = true; cb(q); } else if (magnet && dist < magnet) {
                    const s = Math.min(dist, (500 + Math.hypot(d.vx, d.vy) * 1.25) * dt);
                    q.x += dx / dist * s;
                    q.y += dy / dist * s;
                }
            }
        }
    }

    collide(d, dt, fx) {
        const ci = Math.floor(d.x / CHUNK);
        for (const c of this.chunks) {
            if (c.i < ci - 1 || c.i > ci + 1) continue;
            for (const o of c.objs) {
                if (o.dead) continue;
                if (o.fuse > 0 && (o.fuse -= dt) <= 0) { explode(o, d, fx, this); continue; }
                if (Math.abs(d.x - o.x) < o.reach) HIT[o.t](o, d, dt, fx, this);
                if (d.hold) return;
            }
        }
    }

    // Le chien est porté par un objet (canon, bulle, soucoupe, fusée, tornade).
    held(d, dt, fx) {
        const h = d.hold;
        h.t -= dt;
        RIDE[h.o.t](h.o, d, h, dt, fx);
        d.y = Math.min(d.y, this.ground(d.x) - d.r);
        if (h.t > 0) return;
        d.hold = null;
        h.o.k = 0;
        d.air = 0;
    }
}

// Chaque réutilisation affaiblit l’objet : impossible de rebondir sans fin au même endroit.
function spend(o, d) {
    o.n++;
    return Math.pow(.8, Math.max(0, o.n - 2)) * d.fresh;
}

const grab = (o, d, t) => {
    d.hold = { o, t, v: Math.hypot(d.vx, d.vy), a: 0 };
    d.vx = d.vy = 0;
    o.k = 0;
};
const ease = (d, x, y, dt, r = 16) => { const q = Math.min(1, dt * r); d.x += (x - d.x) * q; d.y += (y - d.y) * q; };

const RIDE = {
    cannon(o, d, h, dt, fx) {
        ease(d, o.x, o.y - 62, dt);
        if (h.t > 0) return;
        const v = clamp(Math.max(1350, h.v * 1.12), 1350, 2300) * spend(o, d);
        d.x = o.x + Math.cos(o.a) * 70;
        d.y = o.y - 62 - Math.sin(o.a) * 70;
        d.vx = Math.cos(o.a) * v;
        d.vy = -Math.sin(o.a) * v;
        o.cd = 1.2;
        o.loaded = false;
        fx('cannon', o, v);
    },
    bubble(o, d, h, dt, fx) {
        o.x += clamp(h.v * .45, 260, 620) * dt;
        o.y -= 230 * dt;
        ease(d, o.x, o.y, dt, 14);
        if (h.t > 0) return;
        d.vx = Math.max(h.v * .92, 560) + 160 * d.fresh;
        d.vy = -420 * d.fresh;
        o.dead = true;
        fx('pop', o, 1);
    },
    ufo(o, d, h, dt, fx) {
        h.a = Math.min(1, h.a + dt * 2.2);
        o.x += 1400 * h.a * dt;
        ease(d, o.x, o.y + 72, dt, 10 + 30 * h.a);
        if (h.t > 0) return;
        d.vx = 1350 * d.fresh;
        d.vy = -520 * d.fresh;
        o.leave = 0;
        fx('drop', o, 1);
    },
    firework(o, d, h, dt, fx) {
        h.a += dt;
        const a = o.a - h.a * .55, v = 1450;
        o.x += Math.cos(a) * v * dt;
        o.y -= Math.sin(a) * v * dt;
        o.rot = a;
        ease(d, o.x - 6, o.y - 12, dt, 40);
        if (h.t > 0) return;
        d.vx = 1180 * d.fresh;
        d.vy = -430 * d.fresh;
        o.dead = true;
        fx('bang', o, 1);
    },
    tornado(o, d, h, dt, fx) {
        h.a += dt * 15;
        ease(d, o.x + Math.cos(h.a) * 46, o.y - 90 - (.85 - h.t) * 260, dt, 20);
        if (h.t > 0) return;
        const f = spend(o, d);
        d.vx = Math.max(h.v * .7, 820) * f;
        d.vy = -900 * f;
        o.cd = 2;
        fx('eject', o, f);
    },
};

// Étoile : rien ne gêne le chien. Bouclier : chaque obstacle évité en consomme un.
function guard(o, d, fx) {
    if (d.star > 0) return true;
    if (!(d.shield > 0)) return false;
    d.shield--;
    fx('shield', o, 1);
    return true;
}

const launch = (o, d, vx, vy) => {
    d.vx = vx;
    d.vy = vy;
    d.air = 0;
    o.k = 0;
    o.cd = .16;
};

// Cercle contre boîte pleine (o.x ± w/2, du sol à h). Renvoie la normale.
const N = { x: 0, y: 0 };
function box(o, d, w, h) {
    const l = o.x - w / 2, r = o.x + w / 2, top = o.y - h;
    if (d.x > l && d.x < r && d.y > top) { // centre à l’intérieur : sortir par le côté d’arrivée
        N.y = 0;
        N.x = d.vx > 0 ? -1 : 1;
        d.x = N.x < 0 ? l - d.r : r + d.r;
        return true;
    }
    const qx = clamp(d.x, l, r), qy = Math.max(top, d.y), dx = d.x - qx, dy = d.y - qy, dist = Math.hypot(dx, dy);
    if (dist >= d.r || !dist) return false;
    N.x = dx / dist;
    N.y = dy / dist;
    d.x = qx + N.x * d.r;
    d.y = qy + N.y * d.r;
    return true;
}

function explode(o, d, fx, w) {
    o.dead = true;
    o.fuse = 0;
    const dx = d.x - o.x, dy = d.y - (o.y - 30), dist = Math.hypot(dx, dy) || 1, f = Math.max(0, 1 - (dist - 50) / 230) * d.fresh;
    if (f > 0) {
        d.vx = d.vx * .9 + (dx / dist * 420 + 220) * f;
        d.vy = Math.min(d.vy, 0) * .35 + (dy / dist * 260 - 840) * f;
        d.air = 0;
    }
    fx('boom', o, f);
    for (const c of w.chunks) for (const q of c.objs) if (q.t === 'barrel' && !q.dead && !(q.fuse > 0) && Math.abs(q.x - o.x) < 170) q.fuse = .14;
}

function solid(o, d, dt, fx, w, h, rest) {
    if (!box(o, d, w, h)) return 0;
    const vn = d.vx * N.x + d.vy * N.y;
    if (N.y < -.7) d.touch = 0;
    if (vn >= 0) return 0;
    const e = -vn < 70 ? 0 : rest;
    d.vx -= (1 + e) * vn * N.x;
    d.vy -= (1 + e) * vn * N.y;
    if (N.y < -.7) d.vx -= Math.sign(d.vx) * Math.min(Math.abs(d.vx), 300 * dt);
    if (vn < -140) fx('hit', o, -vn);
    return -vn;
}

const HIT = {
    tramp(o, d, dt, fx) {
        if (o.cd > 0 || d.vy < 0 || !box(o, d, 136, 46)) return;
        const v = clamp(d.vy * 1.06 + 160, 660, 1700) * spend(o, d);
        launch(o, d, Math.max(d.vx, 110), -v);
        fx('tramp', o, v);
    },
    spring(o, d, dt, fx) {
        if (o.cd > 0 || d.vy < 0 || !box(o, d, 60, 66)) return;
        const v = (1120 + d.vy * .25) * spend(o, d);
        launch(o, d, Math.max(d.vx * .94, 120), -v);
        fx('spring', o, v);
    },
    mush(o, d, dt, fx) {
        const s = o.s || 1, cx = o.x, cy = o.y - 66 * s, dx = d.x - cx, dy = d.y - cy, dist = Math.hypot(dx, dy) || 1;
        if (o.cd > 0 || dist > d.r + 64 * s || (d.vx * dx + d.vy * dy) > 0) return;
        const nx = dx / dist, ny = dy / dist, vn = Math.abs(d.vx * nx + d.vy * ny), v = clamp(vn + 320, 760, 1500) * spend(o, d);
        d.x = cx + nx * (d.r + 64 * s);
        d.y = Math.min(cy + ny * (d.r + 64 * s), o.y - d.r);
        launch(o, d, Math.max(d.vx * .95 + nx * v * .3, 130), -v * (.62 + .38 * Math.max(0, -ny)));
        fx('mush', o, v);
    },
    ramp(o, d, dt, fx) {
        if (o.cd > 0) return;
        const W = 190, H = 88, u = (d.x - (o.x - W / 2)) / W, top = o.y - H * clamp(u, 0, 1);
        if (u > 1) { // dos vertical
            if (d.x - d.r < o.x + W / 2 && d.y > o.y - H && d.vx < 0) { d.x = o.x + W / 2 + d.r; d.vx *= -.3; }
            return;
        }
        if (u < -.1 || d.y + d.r < top || d.vx < -40) return;
        const a = .46, v = clamp(Math.abs(d.vx) + Math.max(0, d.vy) * .6 + 190, 700, 2200) * spend(o, d);
        d.y = top - d.r;
        launch(o, d, Math.cos(a) * v, -Math.sin(a) * v);
        o.cd = .5;
        fx('ramp', o, v);
    },
    fan(o, d, dt, fx) {
        if (o.dir === 'up') {
            const h = o.y - d.y;
            if (Math.abs(d.x - o.x) > 80 || h > 420) return;
            const f = (1 - h / 420) * d.fresh;
            d.vy -= (700 + 2900 * f) * dt * Math.min(1, f * 3);
            if (d.vx < 260) d.vx += 260 * dt;
            if (f > .15) d.field = 0;
        } else {
            const x = d.x - o.x, h = o.y - d.y;
            if (x < -20 || x > 440 || h > 190) return;
            const f = (1 - Math.max(0, x) / 440) * d.fresh;
            d.vx += 2400 * f * dt;
            d.vy -= 520 * f * dt;
            if (f > .15) d.field = 0;
        }
        if (o.k > .6) { o.k = 0; fx('fan', o, 1); }
    },
    current(o, d, dt, fx) {
        const ex = 1 - Math.abs(d.x - o.x) / (o.w / 2 + 20), ey = 1 - Math.abs(d.y - o.y) / (o.h / 2 + 20);
        if (ex <= 0 || ey <= 0) return;
        const f = smooth(Math.min(ex, ey) * 3) * d.fresh;
        d.vx += Math.cos(o.a) * 1300 * f * dt;
        d.vy += (Math.sin(o.a) * 1300 - GRAVITY * .8 - d.vy * 1.4) * f * dt;
        if (f > .2) d.field = 0;
        if (o.k > .6) { o.k = 0; fx('current', o, 1); }
    },
    turbine(o, d, dt, fx) {
        const dx = o.x - d.x, dy = o.y - d.y, dist = Math.hypot(dx, dy) || 1;
        if (o.cd > 0 || dist > 210) return;
        if (dist > 74) { // aspiration
            if (dx > -30) { d.vx += dx / dist * 700 * dt; d.vy += dy / dist * 1500 * dt; }
            return;
        }
        const f = spend(o, d);
        d.vx = Math.max(d.vx, 200) + 640 * f;
        d.vy = d.vy * .3 - 260 * f;
        d.air = 0;
        o.k = 0;
        o.cd = 1.2;
        fx('turbine', o, f);
    },
    cannon(o, d, dt, fx) {
        if (o.cd > 0 || o.n > 2 || Math.hypot(d.x - o.x, d.y - (o.y - 50)) > d.r + 44) return;
        o.loaded = true;
        grab(o, d, .55);
        fx('load', o, 1);
    },
    barrel(o, d, dt, fx, w) {
        if (Math.hypot(d.x - o.x, d.y - (o.y - 32)) < d.r + 32) explode(o, d, fx, w);
    },
    brick(o, d, dt, fx) {
        const w = 46;
        const sp2 = d.vx * d.vx + d.vy * d.vy, vx = d.vx, vy = d.vy;
        const vn = solid(o, d, dt, fx, w, o.h, .3);
        if (!vn) return;
        const need = (d.star > 0 ? 1 : 430) * (o.crack ? .3 : 1) * (.45 + .55 * d.armor); // seuil en énergie : v² ≥ need²
        if (vn * vn < need * need) {
            if (vn > 60) { o.crack = true; o.k = 0; }
            return;
        }
        const keep = Math.sqrt(Math.max(.3, 1 - .75 * d.armor * need * need / sp2));
        d.vx = vx * keep;
        d.vy = vy * keep;
        o.dead = true;
        fx('break', o, Math.sqrt(sp2));
    },
    wall(o, d, dt, fx) {
        if (solid(o, d, dt, fx, 54, o.h, .22 + .26 * (1 - d.armor)) > 60) o.k = 0;
    },
    web(o, d, dt, fx) {
        if (Math.hypot(d.x - o.x, d.y - o.y) > 78) {
            if (o.in) { o.dead = true; fx('tear', o, 1); }
            return;
        }
        if (!o.in) {
            if (guard(o, d, fx)) { o.dead = true; fx('tear', o, 1); return; }
            o.in = 1e-6; o.k = 0; fx('web', o, 1);
        }
        o.in += dt;
        const f = Math.exp(-3.4 * (.4 + .6 * d.armor) * dt);
        d.vx *= f;
        d.vy *= f;
        d.stuck = .12;
        if (o.in > .32) { o.dead = true; fx('tear', o, 1); }
    },
    wind(o, d, dt, fx) {
        const ex = 1 - Math.abs(d.x - o.x) / (o.w / 2), ey = 1 - Math.abs(d.y - o.y) / (o.h / 2);
        if (ex <= 0 || ey <= 0 || d.vx < 60 || d.star > 0) return;
        d.vx -= 760 * smooth(Math.min(ex, ey) * 3) * dt;
        if (o.k > .6) { o.k = 0; fx('wind', o, 1); }
    },
    spikes(o, d, dt, fx) {
        if (o.cd > 0 || o.n > 2 || Math.abs(d.x - o.x) > 56 + d.r * .4 || d.y + d.r < o.y - 24 || d.vy < 0) return;
        o.n++;
        if (guard(o, d, fx)) { d.vy = -Math.max(320, d.vy * .5); o.cd = .7; return; }
        d.vx *= 1 - .55 * d.armor;
        d.vy = -Math.min(300, 140 + d.vy * .25);
        o.k = 0;
        o.cd = .7;
        fx('spikes', o, 1);
    },
    bone(o, d, dt, fx) {
        if (Math.hypot(d.x - o.x, d.y - o.y) > d.r + 30) return;
        o.dead = true;
        d.vx += 130 * d.fresh;
        fx('bone', o, 1);
    },
    bumper(o, d, dt, fx) {
        const dx = d.x - o.x, dy = d.y - o.y, dist = Math.hypot(dx, dy) || 1;
        if (o.cd > 0 || dist > d.r + 40) return;
        const nx = dx / dist, ny = dy / dist, v = clamp(Math.hypot(d.vx, d.vy) * .5 + 560, 700, 1500) * spend(o, d);
        launch(o, d, Math.max(nx * v * .75 + d.vx * .5, 120), ny * v * .85 - 170);
        fx('bumper', o, v);
    },
    geyser(o, d, dt, fx) {
        const h = o.y - d.y;
        if (!(o.now <= 1.25) || Math.abs(d.x - o.x) > 56 || h > 440) return;
        if (h < 130 && o.cd <= 0) {
            const f = spend(o, d);
            launch(o, d, Math.max(d.vx * .95, 340 * f), -1260 * f);
            o.cd = 1;
            fx('geyser', o, f);
        } else if (o.cd <= 0) d.vy -= 2600 * d.fresh * dt;
    },
    bubble(o, d, dt, fx) {
        if (Math.hypot(d.x - o.x, d.y - o.y) > d.r + 44) return;
        grab(o, d, 1.15);
        o.big = 1.4;
        fx('bubble', o, 1);
    },
    portal(o, d, dt, fx) {
        if (o.n || Math.abs(d.x - o.x) > 34 || Math.abs(d.y - o.y) > 84) return;
        o.n = 1;
        o.k = 0;
        d.x = o.tx + 30;
        d.y = o.ty;
        d.vx = Math.max(d.vx * 1.06, 560) * d.fresh;
        d.vy = -Math.abs(d.vy) * .35 - 180 * d.fresh;
        d.air = 0;
        fx('portal', o, 1);
    },
    ring(o, d, dt, fx) {
        if (o.n || Math.abs(d.x - o.x) > 24 || Math.abs(d.y - o.y) > 70) return;
        o.n = 1;
        o.k = 0;
        d.vx = Math.max(d.vx, 0) + Math.cos(o.a) * 250 * d.fresh;
        d.vy = d.vy * .55 + Math.sin(o.a) * 520 * d.fresh - 60;
        d.air = 0;
        fx('ring', o, 1);
    },
    balloon(o, d, dt, fx) {
        const dx = d.x - o.x, dy = d.y - o.y, dist = Math.hypot(dx, dy) || 1;
        if (o.cd > 0 || dist > d.r + 64 || d.vx * dx + d.vy * dy > 0) return;
        const nx = dx / dist, ny = dy / dist, v = clamp(Math.hypot(d.vx, d.vy) * .45 + 520, 720, 1400) * spend(o, d);
        launch(o, d, Math.max(d.vx * .9 + nx * v * .3, 160), -v * (.5 + .5 * Math.max(0, -ny)));
        o.dead = o.n > 2;
        fx('balloon', o, v);
    },
    goose(o, d, dt, fx) {
        if (o.leave >= 0 || Math.hypot(d.x - o.x, d.y - o.y) > d.r + 26) return;
        o.leave = 0;
        launch(o, d, d.vx + 60 * d.fresh, -Math.max(400, Math.abs(d.vy) * .55 + 240) * d.fresh);
        fx('goose', o, 1);
    },
    ufo(o, d, dt, fx) {
        const h = d.y - o.y, dx = o.x - d.x;
        if (o.leave >= 0 || h < -40 || h > 380 || Math.abs(dx) > 60 + h * .16) return;
        if (h < 110) { grab(o, d, 1.35); fx('ufo', o, 1); return; }
        d.vy -= (4200 + d.vy * 3) * dt;
        d.vx += (dx * 14 - d.vx * 5) * dt;
        d.field = 0;
    },
    firework(o, d, dt, fx) {
        if (Math.abs(d.x - o.x) > d.r + 22 || d.y + d.r < o.y - 104) return;
        grab(o, d, .72);
        o.y -= 52;
        fx('fuse', o, 1);
    },
    cat(o, d, dt, fx) {
        if (o.cd > 0 || o.n > 1 || Math.hypot((d.x - o.x) * .7, d.y - (o.y - 24)) > d.r + 26) return;
        const f = spend(o, d);
        launch(o, d, Math.max(d.vx * .85 + 480, 720) * f, -Math.max(780, d.vy * .7) * f);
        o.cd = .8;
        fx('cat', o, f);
    },
    tornado(o, d, dt, fx) {
        const h = o.y - d.y;
        if (o.cd > 0 || o.n > 1 || h > 320 || Math.abs(d.x - o.x) > 34 + h * .22) return;
        grab(o, d, .85);
        fx('tornado', o, 1);
    },
    storm(o, d, dt, fx) {
        const h = d.y - o.y;
        if (o.cd > 0 || Math.abs(d.x - o.x) > 92 || h < -52 || h > 190) return;
        o.cd = 2;
        o.k = 0;
        if (guard(o, d, fx)) return;
        d.vx *= 1 - .4 * d.armor;
        d.vy = Math.max(d.vy, 0) + 320 * d.armor;
        fx('storm', o, 1);
    },
    gift(o, d, dt, fx) {
        if (Math.hypot(d.x - o.x, d.y - o.y) > d.r + 34) return;
        o.dead = true;
        fx('gift', o, 1);
    },
    letter(o, d, dt, fx) {
        if (Math.hypot(d.x - o.x, d.y - o.y) > d.r + 32) return;
        o.dead = true;
        fx('letter', o, 1);
    },
};

// La lave renvoie le chien en l’air. Chaque passage la refroidit. Renvoie 0 quand elle est dure.
export function scorch(p, d, v) {
    if (p.n > 3 || d.star > 0) return 0;
    const f = spend(p, d);
    d.vx *= 1 - .13 * d.armor;
    return clamp(v * .55 + 560, 560, 980) * f;
}
