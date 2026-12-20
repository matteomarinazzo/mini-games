// Tout le dessin du jeu : outils, chien, équipements, objets du parcours et décors. Aucun fichier image.
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const FONT = getComputedStyle(document.documentElement).getPropertyValue('--font') || 'sans-serif';

// Contexte et horloge courants, fixés par game.js avant chaque dessin.
const main = document.createElement('canvas').getContext('2d');
export let g = main, clock = 0;
export const setCtx = (c) => { g = c; };
export const setClock = (t) => { clock = t; };

const FXSET = {
    classic: { flame: ['#fff6b8', '#ffc13d', '#ff6a2e'], c: ['#ffffff', '#ffe27a', '#ffb24d'], t: 'star' },
    plasma: { flame: ['#ffffff', '#7fe8ff', '#3a7bff'], c: ['#ffffff', '#8fefff', '#4f9bff'], t: 'spark' },
    toxic: { flame: ['#fbffc0', '#b8f53d', '#3fbf3a'], c: ['#eaff9a', '#a4f04a', '#4fd06a'], t: 'dot' },
    confetti: { flame: ['#fff6b8', '#ff8fd0', '#8f7bff'], c: ['#ff5f7e', '#ffd04a', '#55d98d', '#4fb4ff', '#c07bff'], t: 'sq' },
    frost: { flame: ['#ffffff', '#c9f5ff', '#6fb8f0'], c: ['#ffffff', '#d6f4ff', '#9fdcff'], t: 'flake' },
    sakura: { flame: ['#fff3f8', '#ffb7d5', '#ff6fa8'], c: ['#ffd3e6', '#ff9fc8', '#ffffff'], t: 'petal' },
    pixel: { flame: ['#f4ffb0', '#7cf05a', '#1fa34a'], c: ['#7cf05a', '#ffe06a', '#ff5f7e', '#4fb4ff'], t: 'px' },
    magma: { flame: ['#fff2a0', '#ff8a2e', '#c21f1f'], c: ['#ffd04a', '#ff7a2e', '#e03a1f'], t: 'dot' },
    royal: { flame: ['#fff0c0', '#d48bff', '#7a3df0'], c: ['#ffe06a', '#ffd04a', '#e0a8ff'], t: 'star' },
};
const TRAIL = {
    smoke: ['dot', ['rgba(255,255,255,.85)', 'rgba(232,240,252,.8)'], 12, 22, .7, -.05, .03], bubbles: ['bubble', ['#e6fbff', '#c5f0ff'], 8, 18, .9, -.22, .04],
    paws: ['paw', ['#8a4f2c', '#a8673a'], 15, 16, 1.1, 0, .085], stars: ['star', ['#ffe06a', '#fff6b8', '#ffc13d'], 9, 17, .75, .12, .03],
    notes: ['note', ['#ff5f7e', '#4fb4ff', '#55d98d', '#ffd04a'], 15, 19, .95, -.16, .06], snow: ['flake', ['#ffffff', '#cfeeff'], 11, 18, 1, .08, .035],
    leaves: ['leaf', ['#f07a32', '#ffc13d', '#d1402a', '#7cc04a'], 13, 19, 1, .12, .04], petals: ['petal', ['#ffd3e6', '#ff9fc8', '#ffffff'], 12, 18, 1.1, .05, .035],
    bolts: ['bolt', ['#fff6b8', '#ffe06a', '#8fefff'], 15, 24, .45, 0, .035], sparkle: ['star', ['#ffffff', '#c9f5ff', '#ffd3f2'], 5, 12, 1.1, -.04, .014],
    hearts: ['heart', ['#ff5f8f', '#ff8fb4', '#ff3f6e'], 12, 18, .8, -.12, .045], fire: ['dot', ['#fff2a0', '#ffc13d', '#ff7a2e', '#f04a2a'], 14, 26, .42, -.25, .012],
};
/* ---------- Outils de dessin ---------- */
const INK = '#2b1d3a';
const fill = (c) => { g.fillStyle = c; g.fill(); };
const line = (w = 4, c = INK) => { g.lineWidth = w; g.strokeStyle = c; g.stroke(); };
const paint = (c, w = 4) => { fill(c); line(w); };
const at = (x, y, rot, f) => { g.save(); g.translate(x, y); if (rot) g.rotate(rot); f(); g.restore(); };
const ell = (x, y, rx, ry = rx, a = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, TAU); };
function rr(x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r);
    g.closePath();
}
const poly = (...p) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); };
const seg = (...p) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); };
function star(x, y, r, n = 5, q = .48) {
    g.beginPath();
    for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n - Math.PI / 2, l = i % 2 ? r * q : r; g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); }
    g.closePath();
}
function heart(x, y, r) {
    g.beginPath(); g.moveTo(x, y + r * .9);
    g.bezierCurveTo(x - r * 1.5, y - r * .2, x - r * .7, y - r * 1.2, x, y - r * .4);
    g.bezierCurveTo(x + r * .7, y - r * 1.2, x + r * 1.5, y - r * .2, x, y + r * .9);
}
function paw(x, y, r) {
    ell(x, y + r * .25, r * .55, r * .45); g.fill();
    for (const [a, b] of [[-.62, -.2], [-.24, -.62], [.24, -.62], [.62, -.2]]) { ell(x + a * r, y + b * r, r * .2, r * .25); g.fill(); }
}
function glyph(t, s) {
    if (t === 'dot') { ell(0, 0, s / 2); g.fill(); } else if (t === 'sq') g.fillRect(-s / 2, -s / 3, s, s * .66); else if (t === 'star') { star(0, 0, s * .7); g.fill(); } else if (t === 'heart') { heart(0, 0, s * .55); g.fill(); } else if (t === 'paw') paw(0, 0, s * .9); else if (t === 'spark') { seg(-s, 0, s, 0); g.lineWidth = s * .28; g.lineCap = 'round'; g.stroke(); } else if (t === 'bubble') { ell(0, 0, s / 2); g.lineWidth = 2; g.stroke(); ell(-s * .15, -s * .18, s * .09); g.fill(); } else if (t === 'px') { const q = Math.round(s * .4) * 2; g.fillRect(-q / 2, -q / 2, q, q); } else if (t === 'petal') { g.beginPath(); g.moveTo(-s * .5, 0); g.quadraticCurveTo(0, -s * .5, s * .5, 0); g.quadraticCurveTo(0, s * .32, -s * .5, 0); g.fill(); } else if (t === 'leaf') { g.beginPath(); g.moveTo(-s * .55, 0); g.quadraticCurveTo(0, -s * .55, s * .55, 0); g.quadraticCurveTo(0, s * .55, -s * .55, 0); g.fill(); seg(-s * .7, 0, s * .3, 0); g.lineWidth = 1.5; g.strokeStyle = 'rgba(80,30,10,.5)'; g.stroke(); } else if (t === 'flake') { g.lineWidth = s * .13; g.lineCap = 'round'; for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3, x = Math.cos(a) * s * .5, y = Math.sin(a) * s * .5; seg(-x, -y, x, y); g.stroke(); } } else if (t === 'bolt') { poly(s * .1, -s * .6, -s * .35, s * .1, -s * .02, s * .08, -s * .12, s * .6, s * .36, -s * .14, s * .02, -s * .1); g.fill(); } else if (t === 'note') { ell(-s * .18, s * .32, s * .24, s * .17, -.3); g.fill(); seg(s * .04, s * .28, s * .04, -s * .5, s * .36, -s * .3); g.lineWidth = s * .12; g.stroke(); } else if (t === 'feather') { g.beginPath(); g.moveTo(-s * .6, 0); g.quadraticCurveTo(0, -s * .42, s * .6, 0); g.quadraticCurveTo(0, s * .3, -s * .6, 0); g.fill(); seg(-s * .75, 0, s * .4, 0); g.lineWidth = 1.4; g.strokeStyle = 'rgba(90,110,150,.6)'; g.stroke(); } else if (t === 'drop') { g.beginPath(); g.moveTo(0, -s * .6); g.quadraticCurveTo(s * .5, s * .1, 0, s * .45); g.quadraticCurveTo(-s * .5, s * .1, 0, -s * .6); g.fill(); } else if (t === 'brick') { rr(-s / 2, -s * .32, s, s * .64, 2); g.fill(); line(2); }
}
const hh = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
// Couleurs : lecture, mélange, éclairage. Les dégradés sont mis en cache par couleur et par étendue.
const rgbs = new Map(), tones = new Map(), vols = new Map();
function rgb(c) {
    let v = rgbs.get(c);
    if (!v) { v = c[0] === '#' ? [1, 3, 5].map((i) => parseInt(c.substr(i, 2), 16)) : c.match(/[\d.]+/g).slice(0, 3).map(Number); rgbs.set(c, v); }
    return v;
}
const mixCol = (a, b, t) => { const p = rgb(a), q = rgb(b); return 'rgb(' + p.map((v, i) => Math.round(lerp(v, q[i], t))).join() + ')'; };
const alpha = (c, a) => 'rgba(' + rgb(c).join() + ',' + a + ')';
function tone(c, k) {
    const key = c + k;
    let v = tones.get(key);
    if (!v) { v = mixCol(c, k > 0 ? '#ffffff' : '#1a1440', Math.abs(k)); tones.set(key, v); }
    return v;
}
function grad(key, make, stops) {
    let q = vols.get(key);
    if (!q) { q = make(); for (const [o, c] of stops()) q.addColorStop(o, c); vols.set(key, q); }
    return q;
}
const vol = (c, y0, y1, hi = .3, lo = -.26) => grad('v' + c + y0 + ',' + y1 + hi + lo, () => main.createLinearGradient(0, y0, 0, y1), () => [[0, tone(c, hi)], [.45, c], [1, tone(c, lo)]]);
const cyl = (c, x0, x1) => grad('c' + c + x0 + ',' + x1, () => main.createLinearGradient(x0, 0, x1, 0), () => [[0, tone(c, -.12)], [.3, tone(c, .28)], [.6, c], [1, tone(c, -.28)]]);
const orb = (c, x, y, r) => grad('o' + c + x + ',' + y + ',' + r, () => main.createRadialGradient(x - r * .3, y - r * .45, r * .08, x, y, r * 1.08), () => [[0, tone(c, .42)], [.5, c], [1, tone(c, -.26)]]);
function text(s, x, y, size, c = '#fff', w = 7, align = 'center') {
    g.font = '800 ' + size + 'px ' + FONT;
    g.textAlign = align;
    g.textBaseline = 'middle';
    if (w) { g.lineWidth = w; g.strokeStyle = INK; g.lineJoin = 'round'; g.strokeText(s, x, y); }
    g.fillStyle = c;
    g.fillText(s, x, y);
}

/* ---------- Le chien ---------- */
const SKIN = {
    caramel: { fur: '#f4a84c', dark: '#cf7d2f', belly: '#ffe6ba', ear: '#a9581f', collar: '#e8384f' },
    snow: { fur: '#ffffff', dark: '#c9d8ea', belly: '#ffffff', ear: '#d3e0ef', collar: '#2f9bf0' },
    choco: { fur: '#8d5532', dark: '#683a1c', belly: '#c58c5f', ear: '#56301a', collar: '#ffd04a' },
    husky: { fur: '#8493aa', dark: '#5f6d84', belly: '#f6f9fd', ear: '#525f74', collar: '#e8384f', eye: '#2fa4ff', mask: '#f6f9fd' },
    dalmatian: { fur: '#ffffff', dark: '#ccd5e2', belly: '#ffffff', ear: '#2e2b3b', collar: '#e8384f', deco: 'spots' },
    mint: { fur: '#8df0c4', dark: '#4cc596', belly: '#eafff6', ear: '#2fa67a', collar: '#ff7ab0' },
    candy: { fur: '#ffa6d6', dark: '#e673b2', belly: '#e3f5ff', ear: '#74c8ff', collar: '#ffffff' },
    bee: { fur: '#ffd23d', dark: '#d89b14', belly: '#fff0b0', ear: '#2e2b3b', collar: '#2e2b3b', deco: 'stripes', stripe: '#2e2b3b' },
    pirate: { fur: '#e8b27a', dark: '#b97f48', belly: '#ffe8cc', ear: '#7b4a26', collar: '#2e2b3b', deco: 'stripes', stripe: '#e8384f', base: '#ffffff' },
    hero: { fur: '#f4a84c', dark: '#cf7d2f', belly: '#ffe6ba', ear: '#a9581f', collar: '#ffd04a', deco: 'suit' },
    hotdog: { fur: '#e8794f', dark: '#b9502c', belly: '#ffb08c', ear: '#9a3c1d', collar: '#4fae35', deco: 'bun' },
    shiba: { fur: '#e9924a', dark: '#b8662a', belly: '#fff4e0', ear: '#c97434', collar: '#2fa67a', mask: '#fff4e0' },
    panda: { fur: '#ffffff', dark: '#33304a', belly: '#ffffff', ear: '#33304a', collar: '#55c46a', deco: 'panda', legs: '#33304a' },
    fox: { fur: '#f2702e', dark: '#b84a16', belly: '#ffffff', ear: '#4a2a2a', collar: '#3f7df0', mask: '#ffffff', legs: '#4a2a2a', deco: 'fox' },
    cow: { fur: '#ffffff', dark: '#d9d3de', belly: '#ffd3dc', ear: '#3a3346', collar: '#ffd04a', deco: 'spots', spot: '#3a3346', mask: '#ffc2cf' },
    tiger: { fur: '#ff9f3d', dark: '#cf6f1a', belly: '#fff6e6', ear: '#c9641a', collar: '#2e2b3b', mask: '#fff6e6', deco: 'tiger' },
    melon: { fur: '#58c45c', dark: '#2f8f45', belly: '#ff6a76', ear: '#2a7a3c', collar: '#ffffff', deco: 'melon' },
    santa: { fur: '#f6ead8', dark: '#cdb998', belly: '#ffffff', ear: '#c9a77a', collar: '#ffffff', base: '#e0343f', legs: '#e0343f', deco: 'santa' },
    ninja: { fur: '#f4a84c', dark: '#262338', belly: '#3b3754', ear: '#262338', collar: '#e8384f', base: '#34304c', legs: '#34304c', deco: 'ninja' },
    astro: { fur: '#f4a84c', dark: '#c3cedd', belly: '#ffffff', ear: '#a9581f', collar: '#ff7a3c', base: '#f4f7fc', legs: '#f4f7fc', deco: 'astro' },
    bones: { fur: '#3b3658', dark: '#252140', belly: '#3b3658', ear: '#252140', collar: '#9dff7a', deco: 'bones', eye: '#2f9d2a' },
    dino: { fur: '#6fcf5a', dark: '#3f9a3f', belly: '#f3f7b0', ear: '#3f9a3f', collar: '#ff8a3c', deco: 'dino' },
    magma: { fur: '#4a3038', dark: '#2c1a22', belly: '#ff8a2e', ear: '#2c1a22', collar: '#ffd04a', deco: 'magma', eye: '#ff5a1f' },
    rainbow: { fur: '#ffffff', dark: '#d6c9ee', belly: '#ffffff', ear: '#ff7fb5', collar: '#ffd04a', deco: 'rainbow' },
    robot: { fur: '#c3cedd', dark: '#8493a8', belly: '#e8eef6', ear: '#62728a', collar: '#2f9bf0', deco: 'robot', eye: '#2fe0ff' },
    gold: { fur: '#ffd34d', dark: '#d9961a', belly: '#fff5c2', ear: '#c27f12', collar: '#ffffff', deco: 'shine' },
    galaxy: { fur: '#5b3fb8', dark: '#37237f', belly: '#a786f0', ear: '#2a1a66', collar: '#7fe8ff', deco: 'galaxy' },
};
const STAND = { f: 0, b: 0, f2: 0, b2: 0, head: 0, ear: 0, eye: 'open', mouth: 'smile', tail: 1, sq: 0, lie: 0 };

function leg(x, y, a, c, boots) {
    at(x, y, a, () => {
        rr(-6.5, -5, 13, 24, 6.5); paint(cyl(c, -7, 7), 3.5);
        if (boots) {
            rr(-8.5, 8, 20, 12, 5); paint('#ff5f7e', 3.5);
            seg(-7, 22.5, 10, 22.5); line(4, '#ffe06a');
        } else { ell(2, 17, 8.5, 5.5); paint(vol(c, 11, 23), 3.5); seg(4, 18, 4, 21); line(1.6, 'rgba(43,29,58,.5)'); }
    });
}

function drawDog(L, p, t) {
    const s = SKIN[L.skin] || SKIN.caramel, E = L.equip, fx = FXSET[E.fx] || FXSET.classic, boots = E.special === 'boots';
    g.save();
    g.lineJoin = g.lineCap = 'round';
    g.scale(1 + p.sq * .05, 1 - p.sq * .05);
    if (p.lie) g.translate(0, p.lie * 9);
    if (s.deco === 'suit') cape(t, p);
    if (s.deco === 'ninja') for (const k of [0, 1]) { const w = Math.sin(t * 10 + k) * 5; g.beginPath(); g.moveTo(14, -15); g.quadraticCurveTo(-8, -30 - w + k * 8, -34 - k * 6, -24 + w + k * 12); line(8); line(4, '#e8384f'); }
    const limb = s.legs || s.fur;
    leg(19, 8, p.f2, s.legs ? tone(s.legs, -.2) : s.dark, boots);
    leg(-15, 8, p.b2, s.legs ? tone(s.legs, -.2) : s.dark, boots);
    const wag = Math.sin(t * 11) * 9 * p.tail; // queue
    g.beginPath(); g.moveTo(-27, -4); g.quadraticCurveTo(-44, -8, -46 + wag * .3, -27 + wag * .4);
    line(12); line(6, s.deco === 'robot' ? '#8493a8' : s.fur); line(2, 'rgba(255,255,255,.28)');
    if (s.deco === 'robot') { ell(-46 + wag * .3, -28 + wag * .4, 5); paint('#ff5f7e', 3); }
    if (s.deco === 'fox') { ell(-47 + wag * .3, -29 + wag * .4, 8, 10, -.2); paint('#ffffff', 3); }
    if (s.deco === 'dino') for (const [x, y, r] of [[-26, -15, 8], [-14, -20, 10], [0, -21, 11], [13, -19, 9]]) { poly(x - r, y + 5, x - 2, y - r, x + r, y + 5); paint('#ffd04a', 3); }
    if (E.back) BACK[E.back](t, L, fx, p);
    if (s.deco === 'bun') { rr(-38, -6, 76, 26, 13); paint('#f0b45c', 4); }
    const body = () => { g.beginPath(); g.moveTo(-18, -15); g.bezierCurveTo(-4, -20, 12, -19, 22, -14); g.bezierCurveTo(36, -6, 32, 16, 16, 17); g.bezierCurveTo(4, 14, -6, 14, -16, 17); g.bezierCurveTo(-36, 18, -36, -12, -18, -15); g.closePath(); };
    body(); fill(vol(s.base || s.fur, -20, 18, .22, -.2));
    g.save();
    body(); g.clip();
    ell(6, 19, 24, 8); fill(s.belly);
    if (s.deco === 'spots') for (const [x, y, r] of s.spot ? [[-22, -8, 11], [4, -10, 9], [-4, 8, 7], [24, 2, 8]] : [[-20, -6, 6], [-6, -11, 4], [4, 2, 6], [-12, 8, 4], [18, -8, 4], [20, 8, 5]]) { ell(x, y, r, r * .8, r > 6 ? .4 : 0); fill(s.spot || '#2e2b3b'); }
    if (s.deco === 'panda') { ell(22, 0, 13, 22, .15); fill('#33304a'); }
    if (s.deco === 'tiger') for (let i = 0; i < 6; i++) { const x = -27 + i * 10; poly(x - 3.5, -22, x + 3.5, -22, x + (i % 2 ? 3 : -2), -1 + (i % 2) * 5); fill('#3a2433'); }
    if (s.deco === 'melon') { for (let x = -30; x < 34; x += 11) { g.beginPath(); g.moveTo(x, -22); g.quadraticCurveTo(x + 4, -12, x - 1, -2); line(4, '#2f8f45'); } g.beginPath(); g.moveTo(-40, 4); g.quadraticCurveTo(0, -4, 40, 4); g.lineTo(40, 26); g.lineTo(-40, 26); g.closePath(); fill('#ff6a76'); line(3, '#eaffd0'); for (const [x, y] of [[-20, 8], [-9, 11], [3, 7], [14, 11]]) { ell(x, y, 1.7, 2.6, .2); fill('#3a2433'); } }
    if (s.deco === 'santa') { g.fillStyle = '#2e2b3b'; g.fillRect(-6, -24, 7, 48); rr(-8, -4, 11, 9, 2); fill('#ffd04a'); ell(24, -14, 11, 9); fill('#ffffff'); g.fillStyle = '#ffffff'; g.fillRect(-40, 11, 80, 8); }
    if (s.deco === 'ninja') { g.fillStyle = '#e8384f'; g.fillRect(-8, -24, 6, 48); seg(8, -20, 26, 14); line(3, '#5c5680'); }
    if (s.deco === 'astro') { rr(-6, -9, 17, 12, 3); fill('#c3cedd'); for (const [x, c] of [[-2, '#ff5f7e'], [3, '#ffd04a'], [8, '#55d98d']]) { ell(x, -4, 1.9); fill(c); } g.fillStyle = '#ff7a3c'; g.fillRect(-22, -24, 5, 48); g.fillStyle = '#3f7df0'; g.fillRect(-15, -24, 3, 48); }
    if (s.deco === 'bones') { seg(-28, -6, 22, -8); line(3.4, '#f4f7fc'); for (let i = 0; i < 5; i++) { const x = -18 + i * 8; g.beginPath(); g.moveTo(x, -8); g.quadraticCurveTo(x + 6, 0, x + 1, 9); line(3, '#f4f7fc'); } }
    if (s.deco === 'magma') { const a = .65 + .35 * Math.sin(t * 5); for (const q of [[-30, -4, -20, 2, -14, -8, -4, -2, 2, -14], [-4, -2, 6, 6, 18, 0, 30, 8], [-20, 2, -16, 14]]) { seg(...q); line(5, alpha('#ff5a1f', a * .6)); seg(...q); line(2.2, '#ffe06a'); } }
    if (s.deco === 'rainbow') ['#ff5f7e', '#ffa63d', '#ffe06a', '#6fdc7a', '#4fb4ff', '#b07bff'].forEach((c, i) => { poly(-36 + i * 12, -24, -24 + i * 12, -24, -30 + i * 12, 24, -42 + i * 12, 24); fill(c); });
    if (s.deco === 'stripes') for (let x = -26; x < 34; x += 15) { seg(x, -24, x - 3, 24); line(7, s.stripe); }
    if (s.deco === 'suit') { g.fillStyle = '#2f6fe0'; g.fillRect(-40, -24, 56, 48); g.fillStyle = '#ffd04a'; g.fillRect(-12, -24, 6, 48); star(2, 0, 8); fill('#ffd04a'); }
    if (s.deco === 'robot') { g.fillStyle = '#e8eef6'; g.fillRect(-8, -8, 18, 13); seg(-6, -1, -2, -1, 0, -6, 3, 3, 5, -1, 9, -1); line(2, '#2f9bf0'); for (const x of [-24, -15, 20]) { ell(x, -7, 2); fill('#62728a'); } seg(-14, -24, -14, 24); line(2, '#8493a8'); }
    if (s.deco === 'galaxy') for (let i = 0; i < 14; i++) { star(-28 + i * 4.4, -11 + hh(i, 2) * 22, 2.6 + 2.2 * Math.abs(Math.sin(t * 2 + i)), 4, .4); fill(i % 3 ? '#ffffff' : '#ff9fe0'); }
    ell(0, 24, 40, 13); fill('rgba(50,20,70,.2)'); ell(24, -12, 12, 9); fill('rgba(50,20,70,.16)'); ell(-5, -15, 23, 4.5, .04); fill('rgba(255,255,255,.4)');
    if (s.deco === 'shine') { const x = ((t * 60) % 130) - 60; poly(x, -24, x + 12, -24, x - 4, 24, x - 16, 24); fill('rgba(255,255,255,.65)'); }
    g.restore();
    body(); line(4);
    if (s.deco === 'bun') { rr(-40, 2, 78, 19, 10); paint('#ffc978', 4); g.beginPath(); for (let i = 0; i <= 12; i++) g.lineTo(-28 + i * 4.4, -13 + (i % 2 ? 4 : -3)); line(6.5); line(3.5, '#ffd83d'); }
    if (s.deco === 'stripes' && !s.base) { poly(-33, 6, -44, 10, -33, 13); paint('#2e2b3b', 3); }
    if (E.special && SPECIAL[E.special]) SPECIAL[E.special](t, L, p);
    leg(13, 9, p.f, s.deco === 'suit' ? '#2f6fe0' : limb, boots);
    leg(-21, 9, p.b, s.deco === 'suit' ? '#2f6fe0' : limb, boots);
    seg(13, -17, 20, 4); line(11); line(6, s.collar); ell(19, 8, 4.5); paint('#ffd04a', 2.5);
    at(25, -19, p.head, () => head(s, E, p, t, L));
    if (E.special === 'magnet') { const m = .5 + .5 * Math.sin(t * 6); at(24, 16, .5, () => { g.beginPath(); g.arc(0, 0, 8, 0, Math.PI); g.lineTo(-8, -7); g.moveTo(8, 0); g.lineTo(8, -7); g.lineCap = 'butt'; line(10); line(5.5, '#ff4a5e'); seg(-8, -7, -8, -3); line(5.5, '#f2f6fb'); seg(8, -7, 8, -3); line(5.5, '#f2f6fb'); g.lineCap = 'round'; g.globalAlpha = m * .8; g.beginPath(); g.arc(0, -6, 17, -2.4, -.74); line(2.5, '#7fe8ff'); g.globalAlpha = 1; }); }
    g.restore();
}

function head(s, E, p, t, L) {
    const ear = (x, y, c, a) => at(x, y, a, () => { g.beginPath(); g.moveTo(-5, -3); g.bezierCurveTo(-15, 4, -13, 25, -3, 25); g.bezierCurveTo(8, 25, 9, 6, 5, -3); g.closePath(); paint(vol(c, -4, 26, .2, -.28), 3.5); g.beginPath(); g.moveTo(-6, 4); g.quadraticCurveTo(-9, 12, -5, 19); line(2.4, 'rgba(255,255,255,.28)'); });
    const covered = ['tough', 'aero', 'rocket', 'viking'].includes(E.head);
    ear(4, -10, s.dark, -.25 + p.ear * .8);
    ell(0, -2, 19.5, 17.5); paint(orb(s.fur, 0, -2, 20), 4); g.beginPath(); for (const [x, y] of [[-6, -18], [-7, -25], [-1, -20], [1, -27], [5, -19]]) g.lineTo(x, y); g.closePath(); if (!E.head) paint(s.fur, 3);
    if (s.mask) { ell(7, 3, 11, 10); fill(s.mask); }
    if (s.deco === 'spots') { ell(-6, -11, s.spot ? 8 : 5, s.spot ? 6 : 4); fill(s.spot || '#2e2b3b'); }
    if (s.deco === 'panda') { ell(8, -6, 10, 11, .3); fill('#33304a'); }
    if (s.deco === 'tiger') for (const [x, r] of [[-9, 7], [-1, 8], [7, 6]]) { poly(x - 3, -18, x + 3, -18, x + 1, -18 + r); fill('#3a2433'); }
    if (s.deco === 'melon') for (const x of [-10, -2, 6]) { seg(x, -17, x - 2, -7); line(3, '#2f8f45'); }
    if (s.deco === 'bones') { ell(8, -5, 10, 10); fill('#f4f7fc'); rr(8, 0, 20, 11, 5); fill('#f4f7fc'); }
    if (s.deco === 'magma') { seg(-14, -6, -6, -10, -2, -16); line(2.4, '#ffb03d'); seg(-12, 6, -4, 2); line(2.4, '#ffb03d'); }
    if (s.deco === 'rainbow') for (const [x, y, c] of [[-13, -10, '#4fb4ff'], [-8, -15, '#6fdc7a'], [-1, -18, '#ffe06a'], [6, -17, '#ff7fb5']]) { ell(x, y, 5.5); paint(c, 2.5); }
    if (s.deco === 'galaxy') { star(-5, -9, 3.5, 4, .35); fill('#fff'); }
    rr(5, -2, 25, 16, 8); paint(vol(s.mask || s.belly, -2, 14, .3, -.16), 3.5); // museau
    ell(-1, 5, 5, 3.4); fill('rgba(255,110,120,.38)');
    if (p.mouth === 'open') { g.beginPath(); g.moveTo(11, 10); g.quadraticCurveTo(18, 25, 26, 10); g.closePath(); paint('#a3263c', 3); ell(18, 15.5, 4, 2.8); fill('#ff8fa0'); } else if (p.mouth === 'tongue') { rr(14, 10, 8, 14 + Math.sin(t * 9) * 1.5, 4); paint('#ff7f95', 3); seg(11, 9, 25, 9); line(3); } else if (p.mouth === 'sad') { g.beginPath(); g.arc(18, 13, 5, Math.PI * 1.15, Math.PI * 1.85); line(3); } else { g.beginPath(); g.arc(18, 5.5, 6, .35, 2.5); line(3); }
    ell(29, 0, 5, 4); paint('#2b1d3a', 1); ell(28, -1.4, 1.6, 1); fill('rgba(255,255,255,.8)');
    const ex = 8, ey = -7;
    if (p.eye === 'happy') { g.beginPath(); g.arc(ex, ey + 2, 5.5, Math.PI * 1.1, Math.PI * 1.9); line(3.5); } else if (p.eye === 'x') { seg(ex - 4, ey - 4, ex + 4, ey + 4); line(3.5); seg(ex + 4, ey - 4, ex - 4, ey + 4); line(3.5); } else if (p.eye === 'star') { star(ex, ey, 8.5); paint('#ffe06a', 2.5); } else if (p.eye === 'dizzy') { g.beginPath(); for (let i = 0; i < 20; i++) { const a = i * .6 + t * 5; g.lineTo(ex + Math.cos(a) * i * .34, ey + Math.sin(a) * i * .34); } line(2.5); } else {
        const w = p.eye === 'wide' ? 7.5 : 6, blink = p.eye === 'open' && t % 3.4 < .12;
        if (blink) { seg(ex - 5, ey, ex + 5, ey); line(3.5); } else { ell(ex, ey, w); paint('#fff', 3); ell(ex + 1.6, ey + (p.look || 0), p.eye === 'wide' ? 2.4 : 3.6); fill(s.eye || INK); ell(ex + .3, ey - 1.8, 1.5); fill('#fff'); ell(ex + 3, ey + 1.6, .8); fill('rgba(255,255,255,.8)'); }
    }
    if (p.eye === 'wide' || p.mouth === 'sad') { seg(ex - 5, ey - 12, ex + 6, ey - 13.5); line(3); }
    if (s.deco === 'stripes' && s.base) { seg(-16, -16, 18, -4); line(3); ell(ex, ey, 7.5, 7); fill(INK); }
    if (s.deco === 'stripes' && !s.base && !E.head) for (const x of [-2, 8]) { g.beginPath(); g.moveTo(x, -18); g.quadraticCurveTo(x + 2, -30, x + 8, -32); line(3.5); ell(x + 9, -33, 4); fill(INK); }
    if (s.deco === 'suit') { g.beginPath(); g.moveTo(-18, -8); g.quadraticCurveTo(6, -18, 18, -6); g.quadraticCurveTo(10, 2, -18, -1); g.closePath(); g.globalAlpha = .92; fill('#2f6fe0'); g.globalAlpha = 1; line(2.5); ell(ex, ey, 5.5); fill('#fff'); ell(ex + 1.6, ey, 3); fill(INK); }
    if (s.deco === 'ninja') { g.beginPath(); g.moveTo(-19, -5); g.bezierCurveTo(-18, -26, 16, -27, 19, -8); g.lineTo(18, -12); g.quadraticCurveTo(4, -16, -19, -10); g.closePath(); paint('#34304c', 3); g.beginPath(); g.moveTo(-19, 0); g.quadraticCurveTo(4, -1, 31, 0); g.quadraticCurveTo(30, 14, 12, 16); g.quadraticCurveTo(-14, 18, -19, 0); g.closePath(); paint('#34304c', 3); rr(-19, -17, 38, 7, 3); paint('#e8384f', 2.5); rr(2, -18, 12, 9, 2); paint('#d9e2ee', 2.5); }
    if (s.deco === 'santa' && !E.head) { g.beginPath(); g.moveTo(-18, -13); g.quadraticCurveTo(-18, -36, 0, -38); g.quadraticCurveTo(-12 - Math.sin(t * 6) * 2, -44, -30, -30); g.quadraticCurveTo(4, -56, 17, -14); g.closePath(); paint('#e0343f', 3.5); rr(-21, -18, 42, 9, 4.5); paint('#ffffff', 3.5); ell(-30, -29, 5.5); paint('#ffffff', 3); }
    if (s.deco === 'dino' && !E.head) for (const [x, r] of [[-10, 8], [1, 10]]) { poly(x - r * .8, -15, x - 2, -17 - r, x + r * .8, -15); paint('#ffd04a', 3); }
    if (s.deco === 'astro' && !E.head) { ell(6, -2, 29, 26); fill('rgba(190,235,255,.28)'); line(3.5, '#f4f7fc'); line(1.5, INK); g.beginPath(); g.arc(6, -2, 22, 3.5, 4.5); line(3.5, 'rgba(255,255,255,.85)'); }
    if (s.deco === 'robot' && !E.head) { seg(-4, -18, -4, -30); line(3.5); ell(-4, -32, 4.5); paint(t % 1 < .5 ? '#ff5f7e' : '#ffd04a', 3); }
    if (E.head) HEAD[E.head](t, L, p, FXSET[E.fx] || FXSET.classic);
    ear(covered ? -13 : -10, covered ? -2 : -9, s.ear, .18 + p.ear);
}

function cape(t, p) {
    const w = Math.sin(t * 9) * 5, k = p.f < -.5 ? 1 : .45;
    g.beginPath(); g.moveTo(14, -17); g.quadraticCurveTo(-18, -30 - w, -30 - 34 * k, -24 + w - 10 * k); g.quadraticCurveTo(-34 - 26 * k, 4 - w, -40 - 14 * k, 14 + w); g.quadraticCurveTo(-16, 0, 14, -4); g.closePath();
    paint('#e8384f', 4);
}

function flame(x, y, a, l, c, t) {
    if (!(l > 0)) return;
    at(x, y, a, () => {
        glow(0, l * .4, l * 1.25, c[1], .6);
        [1, .7, .4].forEach((k, i) => {
            const n = l * k * (1 + Math.sin(t * 60 + i * 2) * .14), w = 8 * k;
            g.beginPath(); g.moveTo(-w, 0); g.quadraticCurveTo(-w * 1.1, n * .5, 0, n); g.quadraticCurveTo(w * 1.1, n * .5, w, 0); g.closePath();
            fill(c[2 - i]);
        });
    });
}
const tank = (x, y, c, w = 15, h = 28) => { rr(x - w / 2, y - h / 2, w, h, w / 2); paint(cyl(c, x - w / 2, x + w / 2), 3.5); rr(x - w / 2 + 3, y - h / 2 + 5, 3, h * .5, 1.5); fill('rgba(255,255,255,.55)'); poly(x - w * .34, y + h / 2 - 1, x + w * .34, y + h / 2 - 1, x + w * .5, y + h / 2 + 6, x - w * .5, y + h / 2 + 6); paint('#5d6b82', 3); };

const BACK = {
    jetpack(t, L, f) { at(-10, -25, .75, () => { flame(0, 20, 0, L.burn * 40, f.flame, t); tank(0, 0, '#ff6a4a', 18, 32); rr(-9, -5, 18, 5, 2); fill('#ffffff'); }); },
    twin(t, L, f) { for (const [x, c] of [[-19, '#3f7df0'], [-1, '#4f94ff']]) at(x, -26, .75, () => { flame(0, 21, 0, L.burn * 50, f.flame, t + x); tank(0, 0, c, 17, 34); rr(-8.5, -6, 17, 5, 2); fill('#ffe06a'); }); },
    thruster(t, L, f) {
        at(-8, -25, 0, () => {
            flame(-20, 0, Math.PI / 2, L.burn * 54, f.flame, t);
            poly(-12, -7, -24, -18, -4, -8); paint('#ffb52e', 3.5);
            rr(-20, -9, 42, 18, 9); paint(vol('#55d08a', -9, 9, .4), 3.5); poly(-20, -6, -28, -9, -28, 9, -20, 6); paint('#5d6b82', 3);
            ell(11, 0, 4.5); paint('#c9f5ff', 2.5);
        });
    },
    kite(t) {
        const w = Math.sin(t * 5) * 5;
        seg(-6, -14, -24, -52 + w); line(2.5, '#ffffff');
        at(-30, -64 + w, -.35 + w * .02, () => { poly(0, -26, 20, 0, 0, 24, -20, 0); fill('#ffd04a'); poly(0, -26, 20, 0, 0, 0); fill('#ff5f7e'); poly(0, 24, -20, 0, 0, 0); fill('#4fb4ff'); poly(0, -26, 20, 0, 0, 24, -20, 0); line(3.5); g.beginPath(); g.moveTo(0, 24); g.quadraticCurveTo(-12, 34 + w, -26, 30); line(3); for (const x of [-10, -22]) { poly(x, 30, x - 6, 25, x - 6, 36); fill('#ff5f7e'); } });
    },
    balloons(t) {
        [['#ff5f7e', -34, -60], ['#4fb4ff', -2, -70], ['#ffd04a', -18, -78]].forEach(([c, x, y], i) => { const w = Math.sin(t * 2.6 + i * 2) * 4; seg(-8, -16, x + w, y + 18); line(2.2, '#ffffff'); ell(x + w, y, 15, 18); paint(orb(c, x + w, y, 18), 3.5); ell(x + w - 5, y - 7, 3.5, 5, .4); fill('rgba(255,255,255,.75)'); poly(x + w - 4, y + 22, x + w, y + 17, x + w + 4, y + 22); fill(c); });
    },
    dragon(t, L) {
        const a = L.glide ? -.3 + Math.sin(t * 3) * .07 : Math.sin(t * 11) * .42 * (L.still ? .25 : 1);
        for (const [x, c, k] of [[5, '#8f2f6f', .9], [-7, '#d8437f', 1]]) at(x, -14, a * k, () => { g.beginPath(); g.moveTo(4, 2); g.quadraticCurveTo(-6, -40, -34, -50); g.lineTo(-64, -38); g.quadraticCurveTo(-52, -30, -52, -18); g.quadraticCurveTo(-40, -22, -34, -8); g.quadraticCurveTo(-24, -14, -18, 0); g.closePath(); paint(c, 3.5); for (const q of [[-34, -50, -52, -18], [-34, -50, -34, -8], [-34, -50, -18, 0]]) { seg(...q); line(2.5, 'rgba(40,10,50,.45)'); } poly(-36, -48, -40, -62, -29, -51); paint('#ffe9b0', 2.5); });
    },
    saucer(t, L, f) {
        at(-8, -27, Math.sin(t * 4) * .04, () => {
            for (const x of [-15, 0, 15]) flame(x, 8, .5, L.burn * 34, f.flame, t + x);
            g.beginPath(); g.arc(0, -4, 15, Math.PI, 0); g.closePath(); paint('rgba(160,235,255,.85)', 3); g.beginPath(); g.arc(-3, -6, 9, 3.4, 4.6); line(2.5, '#ffffff');
            ell(0, 1, 33, 10); paint(vol('#a9b6cb', -9, 11, .5), 3.5); ell(0, -2, 22, 5); fill('rgba(255,255,255,.45)');
            for (let i = 0; i < 5; i++) { ell(-24 + i * 12, 4 + (i % 4 ? 2 : 0), 2.8); fill((Math.floor(t * 6) + i) % 3 ? '#ffe06a' : '#ff5f7e'); }
        });
    },
    wings(t, L) {
        const a = L.glide ? -.25 + Math.sin(t * 3) * .08 : Math.sin(t * 13) * .45 * (L.still ? .25 : 1);
        for (const [x, c, k] of [[6, '#cfe4fa', .9], [-6, '#ffffff', 1]]) at(x, -14, a * k, () => { g.beginPath(); g.moveTo(4, 2); g.bezierCurveTo(-4, -34, -40, -42, -54, -32); g.quadraticCurveTo(-46, -26, -48, -20); g.quadraticCurveTo(-38, -17, -38, -10); g.quadraticCurveTo(-26, -9, -24, -1); g.quadraticCurveTo(-10, 4, 4, 2); g.closePath(); paint(c, 3.5); seg(-6, -8, -34, -27); line(2.5, '#a9c6e6'); });
    },
};
const HEAD = {
    aero() { g.beginPath(); g.moveTo(20, -9); g.quadraticCurveTo(10, -27, -8, -25); g.quadraticCurveTo(-28, -20, -38, -6); g.quadraticCurveTo(-26, -2, -18, 2); g.quadraticCurveTo(-4, -10, 20, -9); g.closePath(); paint(vol('#2fc1e8', -26, 2, .35), 3.5); g.beginPath(); g.moveTo(10, -16); g.quadraticCurveTo(-8, -22, -28, -9); line(3.5, '#ffffff'); },
    tough() { g.beginPath(); g.moveTo(-20, -4); g.bezierCurveTo(-23, -32, 22, -34, 20, -9); g.lineTo(20, -8); g.quadraticCurveTo(0, -13, -20, -4); g.closePath(); paint(vol('#8c9ab0', -30, -4, .4), 3.5); seg(-1, -27, 0, -12); line(6); line(3, '#ffd04a'); for (const x of [-12, 11]) { ell(x, -14, 2.2); fill('#4d5a70'); } rr(16, -13, 9, 6, 3); paint('#ffd04a', 3); },
    cap() { g.beginPath(); g.arc(0, -8, 18.5, Math.PI * 1.04, Math.PI * 1.96); g.closePath(); paint(vol('#3f7df0', -27, -8, .35), 3.5); g.beginPath(); g.moveTo(8, -14); g.quadraticCurveTo(30, -18, 36, -9); g.quadraticCurveTo(22, -10, 8, -9); g.closePath(); paint('#ff5f7e', 3.5); ell(0, -27, 3); paint('#ffffff', 2.5); g.fillStyle = '#ffffff'; paw(2, -17, 6); },
    viking() { for (const k of [-1, 1]) { g.beginPath(); g.moveTo(k * 18 - 1, -17); g.quadraticCurveTo(k * 36, -20, k * 33, -45); g.quadraticCurveTo(k * 25, -32, k * 12 - 1, -27); g.closePath(); paint(vol('#fff3d6', -44, -20, .2, -.3), 3.5); } g.beginPath(); g.moveTo(-21, -6); g.bezierCurveTo(-24, -34, 22, -36, 21, -9); g.quadraticCurveTo(0, -14, -21, -6); g.closePath(); paint(vol('#a9b6cb', -32, -6, .4), 3.5); seg(-1, -29, 0, -12); line(6.5); line(3.5, '#ffc93c'); g.beginPath(); g.moveTo(-20, -8); g.quadraticCurveTo(0, -16, 20, -11); line(7); line(3.5, '#ffc93c'); },
    unicorn(t) { poly(3, -15, 15, -17, 17, -46); paint(vol('#fff3b0', -46, -15, .4, -.3), 3.5); for (const q of [-24, -31, -38]) { seg(6 + (-15 - q) * .32, q, 15.5, q - 3); line(2.2, '#ffa6d6'); } for (const [x, y, c] of [[-4, -19, '#ff9fd0'], [-11, -15, '#b79bff'], [-16, -8, '#8fdcff']]) { ell(x, y, 6, 5); paint(c, 3); } const q = .5 + .5 * Math.sin(t * 5); star(17, -46, 5 + q * 4, 4, .3); fill('#ffffff'); },
    crown(t) { poly(-16, -13, -19, -33, -9, -24, 0, -38, 9, -25, 19, -34, 16, -14); paint(vol('#ffd04a', -38, -13, .4, -.28), 3.5); rr(-17, -18, 34, 7, 3); paint('#ffb52e', 3); for (const [x, y, c] of [[-19, -34, '#ff5f7e'], [0, -39, '#4fb4ff'], [19, -35, '#55d98d']]) { ell(x, y, 3.4); paint(c, 2.5); } const q = (t * .6) % 2; if (q < .4) { star(8, -28, 9 * Math.sin(q / .4 * Math.PI), 4, .25); fill('#ffffff'); } },
    prop(t) { g.beginPath(); g.arc(0, -10, 17, Math.PI * 1.02, Math.PI * 1.98); g.closePath(); paint('#ff5f7e', 3.5); g.beginPath(); g.moveTo(-5, -26); g.quadraticCurveTo(-8, -17, -6, -10); g.lineTo(6, -10); g.quadraticCurveTo(8, -17, 5, -26); g.closePath(); fill('#ffe06a'); seg(0, -27, 0, -35); line(5); const w = Math.abs(Math.cos(t * 26)) * 22 + 5; ell(-w / 2, -36, w / 2, 3.4); paint('#5fd0ff', 2.5); ell(w / 2, -36, w / 2, 3.4); paint('#55e08d', 2.5); ell(0, -36, 3.4); paint('#fff', 2.5); },
    rocket(t, L, p, f) { at(-4, -20, -.15, () => { flame(-21, -6, Math.PI / 2, (L.rocketFire || 0) * 56, f.flame, t); poly(-18, 2, -27, 8, -8, 4); paint('#ffb52e', 3); poly(-18, -14, -28, -19, -8, -16); paint('#ffb52e', 3); g.beginPath(); g.moveTo(-20, -14); g.lineTo(12, -16); g.quadraticCurveTo(32, -12, 36, -5); g.quadraticCurveTo(30, 3, 12, 5); g.lineTo(-20, 4); g.closePath(); paint(vol(L.rocketUsed ? '#9aa6ba' : '#eef3fb', -16, 5), 3.5); g.beginPath(); g.moveTo(17, -15); g.quadraticCurveTo(32, -12, 36, -5); g.quadraticCurveTo(30, 3, 17, 5); g.closePath(); paint('#ff4a5e', 3); ell(2, -5, 5); paint('#7fe8ff', 3); }); },
};
const SPECIAL = {
    chute(t, L) { if (!(L.chute > .05)) { rr(-26, -17, 20, 15, 5); paint('#ff9b45', 3.5); seg(-21, -10, -11, -10); line(3, '#fff'); } },
    skate() { at(-1, 31, 0, () => { g.beginPath(); g.moveTo(-40, -7); g.quadraticCurveTo(-34, 0, -26, 0); g.lineTo(26, 0); g.quadraticCurveTo(34, 0, 40, -8); line(10); line(5, '#ff5f7e'); for (const x of [-20, 20]) { ell(x, 7, 6); paint('#ffe06a', 3); ell(x, 7, 1.8); fill(INK); } }); },
    shield(t, L) { const n = L.shield === undefined ? 3 : L.shield; if (n < 1) return; ell(0, -4, 52, 47); g.globalAlpha = .16 + .05 * Math.sin(t * 4); fill('#7fe8ff'); g.globalAlpha = .4 + .15 * n; line(3.5, '#c9f7ff'); g.beginPath(); g.arc(0, -4, 42, 3.5, 4.5); line(4, '#ffffff'); g.globalAlpha = 1; },
    clover() { at(-2, 4, .2, () => { seg(0, 2, 5, 14); line(3.5, '#1f7a3a'); for (let i = 0; i < 4; i++) at(0, 0, i * Math.PI / 2 + .78, () => { heart(0, -7, 6.5); paint('#4fd06a', 2.5); }); }); },
    gum(t, L) { if (L.gumUsed) return; const q = 6 + 3 * Math.abs(Math.sin(t * 1.4)); ell(58, -16, q); paint(orb('#ff8fc8', 58, -16, q), 2.5); ell(58 - q * .3, -16 - q * .35, q * .22); fill('#ffffff'); },
    tank() { at(-4, 13, Math.PI / 2, () => { rr(-7, -20, 14, 38, 7); paint('#ffcf3d', 3.5); rr(-7, -3, 14, 6, 1); fill('#ff6a4a'); rr(-4, -15, 3, 9, 1.5); fill('rgba(255,255,255,.7)'); }); },
};

function drawChute(x, y, o) {
    if (o < .05) return;
    const cs = ['#ff5f7e', '#ffffff', '#ffd04a', '#ffffff', '#4fb4ff'], w = 78 * o, top = y - 130 * o;
    g.lineJoin = 'round';
    for (const k of [-1, -.4, .4, 1]) { seg(x, y - 16, x + w * k, top + 4); line(2.5); }
    for (let i = 0; i < 5; i++) {
        const a = -w + i * w * .4, b = a + w * .4;
        g.beginPath(); g.moveTo(x + a, top + 4); g.quadraticCurveTo(x + a * .72, top - 54 * o, x, top - 58 * o); g.quadraticCurveTo(x + b * .72, top - 54 * o, x + b, top + 4); g.quadraticCurveTo(x + (a + b) / 2, top - 8, x + a, top + 4); g.closePath();
        paint(cs[i], 3);
    }
}

/* ---------- Outils de frappe ---------- */
const handle = (c = '#c98a4a') => { rr(-5, -60, 10, 66, 5); paint(cyl(c, -5, 5), 3.5); rr(-5, -8, 10, 14, 5); paint('#7a4a26', 3.5); };
const mallet = (c, c2, w = 52, h = 32) => { const a = -60 - h / 2; rr(-w / 2, a, w, h, 8); paint(vol(c, a, a + h, .3, -.3), 4); rr(-w / 2, a, 10, h, 4); paint(vol(c2, a, a + h), 4); rr(w / 2 - 10, a, 10, h, 4); paint(vol(c2, a, a + h), 4); rr(-w / 2 + 13, -57 - h / 2, w - 28, 5, 2.5); fill('rgba(255,255,255,.5)'); };
const STRIKE_HALF = { hammer: 26, pan: 30, bat: 13, fish: 34, guitar: 30, comet: 31, super: 30, glove: 34, springhammer: 29, heavy: 35, thunder: 31 }; // demi-longueur de la tête
const STRIKE = {
    hammer() { handle(); mallet('#d9924c', '#b06a2c'); },
    super() { handle('#3f7df0'); mallet('#ff4a5e', '#ffd04a', 60, 38); star(0, -60, 10); paint('#ffe06a', 2.5); },
    pan() { handle('#3b3754'); ell(0, -78, 30, 30); paint(vol('#5d6b82', -108, -48, .2, -.3), 4); ell(0, -78, 22, 22); fill('#39435a'); g.beginPath(); g.arc(0, -78, 17, 3.5, 4.8); line(4, 'rgba(255,255,255,.35)'); ell(-3, -76, 12, 10, .3); fill('#ffffff'); ell(-4, -77, 5.5); fill('#ffc13d'); },
    bat() { g.beginPath(); g.moveTo(-5, 6); g.lineTo(-5, -34); g.quadraticCurveTo(-13, -62, -12, -86); g.quadraticCurveTo(0, -102, 12, -86); g.quadraticCurveTo(13, -62, 5, -34); g.lineTo(5, 6); g.closePath(); paint(cyl('#e0a05c', -13, 13), 4); for (const y of [-26, -18, -10]) { seg(-5, y, 5, y - 3); line(3.5, '#e8384f'); } rr(-7, 2, 14, 7, 3); paint('#8a5a3a', 3); rr(-12, -78, 24, 9, 2); fill('#e8384f'); },
    fish() { handle('#3f7df0'); at(2, -66, 0, () => { poly(-26, 0, -44, -16, -40, 0, -44, 16); paint('#ff8a3c', 4); g.beginPath(); g.moveTo(-30, 0); g.quadraticCurveTo(-4, -32, 34, -2); g.quadraticCurveTo(-4, 28, -30, 0); g.closePath(); paint(vol('#4fc3e8', -20, 18, .35, -.2), 4); poly(-6, -17, 4, -28, 12, -14); paint('#ff8a3c', 3.5); ell(18, -5, 5); paint('#ffffff', 2.5); ell(19, -5, 2.2); fill(INK); for (const x of [-12, -2]) { g.beginPath(); g.arc(x, 0, 8, -1, 1); line(2.5, 'rgba(255,255,255,.6)'); } seg(26, 4, 32, 3); line(2.5); }); },
    guitar() { rr(-5, -52, 10, 58, 4); paint(cyl('#8a5a3a', -5, 5), 3.5); for (let y = -46; y < 2; y += 9) { seg(-4, y, 4, y); line(1.8, '#e8eef6'); } rr(-9, 2, 18, 14, 4); paint('#2e2b3b', 3.5); g.beginPath(); g.moveTo(-8, -46); g.quadraticCurveTo(-32, -44, -28, -68); g.quadraticCurveTo(-24, -78, -32, -98); g.quadraticCurveTo(-10, -92, 0, -84); g.quadraticCurveTo(14, -94, 32, -90); g.quadraticCurveTo(22, -74, 28, -62); g.quadraticCurveTo(28, -44, 8, -46); g.closePath(); paint(vol('#ff4a5e', -98, -44, .3, -.3), 4); rr(-11, -74, 22, 6, 2); fill('#ffffff'); rr(-11, -62, 22, 6, 2); fill('#ffffff'); for (const x of [-3, 0, 3]) { seg(x, -78, x, 2); line(1.1, '#f4f7fc'); } star(20, -82, 5); fill('#ffe06a'); },
    comet() { handle('#37237f'); const p = clock * 3; for (let i = 3; i > 0; i--) { g.globalAlpha = .3 * (4 - i) / 2; ell(-i * 14, -60, 24 - i * 4, 22 - i * 5); fill(['#8fefff', '#b79bff', '#ff9fe0'][i - 1]); } g.globalAlpha = 1; ell(4, -60, 27); paint(orb('#7a4ff0', 4, -60, 27), 4); for (const [x, y, r] of [[-6, -68, 5], [12, -52, 6], [10, -72, 3.5]]) { ell(x, y, r); fill('rgba(30,10,80,.45)'); } for (let i = 0; i < 4; i++) { star(4 + Math.cos(p + i * 1.57) * 34, -60 + Math.sin(p + i * 1.57) * 12, 5, 4, .35); fill('#fff6b8'); } },
    glove() { handle('#8c9ab0'); at(4, -62, 0, () => { g.beginPath(); g.moveTo(-18, -15); g.bezierCurveTo(-4, -28, 30, -24, 30, -2); g.bezierCurveTo(30, 20, 4, 22, -18, 14); g.closePath(); paint('#ff4a5e', 4); ell(-2, 12, 13, 8, -.2); paint('#ff6a7c', 3.5); rr(-28, -15, 13, 30, 4); paint('#fff', 3.5); flame(-28, 0, Math.PI / 2, 24, ['#fff6b8', '#ffc13d', '#ff6a2e'], clock); }); },
    springhammer() { handle('#8c9ab0'); rr(-30, -76, 20, 32, 6); paint('#55d08a', 4); g.beginPath(); for (let i = 0; i <= 8; i++) g.lineTo(-10 + i * 3.4, i % 2 ? -73 : -47); line(6.5); line(3, '#e8eef6'); rr(16, -78, 13, 36, 5); paint('#ffd04a', 4); },
    heavy(flip = 1) { handle('#5d6b82'); mallet('#6b7890', '#3f495c', 70, 48); at(0, -60, flip < 0 ? Math.PI : 0, () => { g.scale(flip, 1); text('1T', 0, 0, 20, '#ffd04a', 4); }); },
    thunder() { handle('#5b3fb8'); mallet('#ffd04a', '#8f6bff', 62, 42); poly(4, -78, -12, -56, -1, -56, -6, -42, 12, -64, 1, -64); paint('#fff', 3); g.globalAlpha = .6 + .4 * Math.sin(clock * 20); seg(34, -78, 42, -70, 36, -66, 46, -56); line(3, '#8fefff'); seg(-34, -76, -43, -66, -36, -62, -44, -50); line(3, '#8fefff'); g.globalAlpha = 1; },
};

/* ---------- Objets du parcours ---------- */
const wob = (k, f = 20, z = 5) => (k < 1.4 ? Math.sin(k * f) * Math.exp(-k * z) : 0);
const chevrons = (n, x, y, dx, c) => { for (let i = 0; i < n; i++) { const a = .35 + .65 * Math.max(0, Math.sin(clock * 7 - i * 1.1)); g.globalAlpha = a; seg(x + i * dx, y - 9, x + i * dx + 9, y, x + i * dx, y + 9); line(6, c); } g.globalAlpha = 1; };
const blades = (n, r, a, c, c2) => { for (let i = 0; i < n; i++) at(0, 0, a + i * TAU / n, () => { g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(r * .5, -r * .55, r, -r * .1); g.quadraticCurveTo(r * .6, r * .15, 0, 0); g.closePath(); fill(i % 2 ? c : c2); line(2); }); };

const DRAW = {
    tramp(o) {
        const q = wob(o.k) * 20;
        for (const s of [-1, 1]) { seg(s * 56, -34, s * 44, 8); line(11); line(5, '#a9b6cb'); }
        seg(-40, -8, 40, -8); line(8); line(3, '#a9b6cb');
        g.beginPath(); g.moveTo(-58, -38); g.quadraticCurveTo(0, -38 + 12 + q * 1.6, 58, -38); g.lineTo(58, -32); g.quadraticCurveTo(0, -20 + q * 1.6, -58, -32); g.closePath(); paint(vol('#3c3856', -40, -20), 3);
        for (const s of [-1, 1]) { rr(s * 56 - 17, -47, 34, 17, 8); paint(vol('#2f9bf0', -47, -30), 4); rr(s * 56 - 10, -43, 14, 4, 2); fill('rgba(255,255,255,.6)'); }
        g.globalAlpha = .75; seg(-12, -60 + q * .4, 0, -72 + q * .4, 12, -60 + q * .4); line(5, '#ffffff'); g.globalAlpha = 1;
    },
    spring(o) {
        const h = 56 * (1 + wob(o.k, 24, 4.5) * .75);
        rr(-32, -8, 64, 16, 6); paint(vol('#6d7c96', -8, 8));
        g.beginPath(); for (let i = 0; i <= 8; i++) g.lineTo(i % 2 ? 18 : -18, -8 - i * (h - 12) / 8); line(11); line(5, '#e8eef6'); line(1.6, '#ffffff');
        rr(-33, -h - 12, 66, 18, 8); paint(vol('#ff4f93', -h - 12, -h + 6)); rr(-24, -h - 8, 34, 4, 2); fill('rgba(255,255,255,.65)');
    },
    mush(o) {
        const s = o.s || 1, q = wob(o.k, 18, 4) * .2;
        g.scale(s * (1 + q), s * (1 - q));
        g.beginPath(); g.moveTo(-24, 8); g.quadraticCurveTo(-16, -30, -22, -58); g.lineTo(22, -58); g.quadraticCurveTo(16, -30, 24, 8); g.closePath(); paint(cyl('#f9e6c4', -24, 24));
        for (const x of [-8, 9]) { ell(x, -30, 3.2, 4.4); fill(INK); } g.beginPath(); g.arc(0, -25, 5, .3, 2.8); line(2.5);
        g.beginPath(); g.moveTo(-76, -54); g.bezierCurveTo(-72, -152, 72, -152, 76, -54); g.quadraticCurveTo(0, -34, -76, -54); g.closePath(); paint(orb('#f2463f', 0, -88, 80));
        for (const [x, y, r] of [[-38, -86, 13], [4, -106, 15], [42, -80, 11], [-4, -66, 9]]) { ell(x, y, r, r * .85); fill('#fff6ea'); }
        g.beginPath(); g.moveTo(-58, -82); g.quadraticCurveTo(-40, -116, -8, -122); line(5, 'rgba(255,255,255,.5)');
    },
    ramp(o) {
        poly(-98, 12, 95, 12, 95, -88); paint(vol('#e0994c', -88, 12));
        g.save(); poly(-98, 12, 95, 12, 95, -88); g.clip();
        for (let x = -60; x < 95; x += 31) { seg(x, 20, x, -100); line(3, '#b97434'); }
        g.restore(); poly(-98, 12, 95, 12, 95, -88); line(4);
        seg(-98, 0, 95, -88); line(14); line(7, '#ff5f7e'); seg(-94, -4, 92, -90); line(2, 'rgba(255,255,255,.55)');
        at(0, -42, -.46, () => chevrons(4, -52, -16, 26, '#ffe06a'));
    },
    fan(o) {
        const a = clock * 22;
        if (o.dir === 'up') {
            for (let i = 0; i < 5; i++) { const t = (clock * 1.5 + i * .2) % 1; g.globalAlpha = (1 - t) * .75; const x = (i - 2) * 26; g.beginPath(); g.moveTo(x, -40 - t * 300); g.quadraticCurveTo(x + 8, -62 - t * 300, x, -84 - t * 300); line(5, '#ffffff'); }
            g.globalAlpha = 1;
            rr(-58, -26, 116, 38, 10); paint(vol('#3f7df0', -26, 12)); ell(0, -26, 50, 12); paint('#23406e');
            g.save(); ell(0, -26, 46, 9.5); g.clip(); for (let i = 0; i < 4; i++) { const w = Math.cos(a + i * TAU / 4) * 46; seg(0, -26, w, -26 + Math.sin(a + i * TAU / 4) * 8); line(9, '#8fdcff'); } g.restore();
            ell(0, -26, 7, 4); paint('#ffd04a', 2.5);
            at(0, -5, -Math.PI / 2, () => chevrons(1, -4, 0, 0, '#ffffff'));
            return;
        }
        for (let i = 0; i < 5; i++) { const t = (clock * 1.6 + i * .2) % 1; g.globalAlpha = (1 - t) * .75; const y = -66 + (i - 2) * 22; seg(50 + t * 330, y, 92 + t * 330, y); line(5, '#ffffff'); }
        g.globalAlpha = 1;
        seg(0, -20, 0, 6); line(16); line(9, '#a9b6cb'); rr(-34, 0, 68, 13, 6); paint(vol('#3f7df0', 0, 13));
        ell(2, -66, 26, 52); paint('#23406e'); g.save(); g.translate(4, -66); g.scale(.46, 1); blades(4, 46, a, '#8fdcff', '#d6f4ff'); g.restore(); ell(4, -66, 22, 47); line(3, 'rgba(255,255,255,.75)'); ell(6, -66, 6, 9); paint(orb('#ffd04a', 6, -66, 9), 3);
    },
    current(o) {
        const w = o.w / 2, h = o.h / 2;
        g.rotate(o.a);
        ell(0, 0, w, h * .8); g.globalAlpha = .2; fill('#ffffff'); g.globalAlpha = 1;
        for (let i = 0; i < 6; i++) {
            const t = (clock * .95 + i * .17) % 1, y = (i - 2.5) * h * .27, x = -w * .85 + t * w * 1.45;
            g.globalAlpha = Math.sin(t * Math.PI) * .9;
            g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 24, y - 12, x + 44, y + 12, x + 70, y); if (i % 2) g.bezierCurveTo(x + 88, y - 6, x + 84, y - 22, x + 72, y - 16);
            line(5, i % 3 ? '#ffffff' : '#a8f0ff');
        }
        g.globalAlpha = 1;
    },
    turbine(o) {
        const y = Math.sin(clock * 2 + o.x) * 6, hot = o.k < .5;
        g.translate(0, y);
        for (const s of [-1, 1]) { seg(s * 12, -56, s * 26, -98); line(3); ell(s * 28, -122, 21, 26); paint(orb(s < 0 ? '#ff5f7e' : '#ffc93c', s * 28, -122, 25), 3.5); ell(s * 28 - 7, -131, 5, 8, .4); fill('rgba(255,255,255,.6)'); }
        for (let i = 0; i < 3; i++) { const t = (clock * 2 + i / 3) % 1; g.globalAlpha = (1 - t) * .8; seg(52 + t * 90, (i - 1) * 24, 84 + t * 90, (i - 1) * 24); line(6, '#ffe06a'); }
        g.globalAlpha = 1;
        poly(30, -40, 62, -28, 62, 28, 30, 40); paint(vol('#ff9b45', -40, 40));
        glow(-6, 0, hot ? 150 : 96, hot ? '#ffd27a' : '#7fd8ff', hot ? .9 : .4); ell(0, 0, 42, 60); paint(hot ? '#ffe06a' : vol('#eef3fb', -60, 60)); ell(-5, 0, 31, 47); paint('#23406e', 3.5);
        g.save(); g.translate(-5, 0); g.scale(.64, 1); blades(6, 44, clock * 26, '#7fe8ff', '#c9f5ff'); g.restore(); ell(-5, 0, 8, 12); paint(orb('#ff4a5e', -5, 0, 12), 3);
    },
    cannon(o) {
        const r = o.k < .5 ? Math.sin(Math.min(1, o.k * 6) * Math.PI) * 16 : 0, load = o.loaded, sh = load ? Math.sin(clock * 60) * 2 : 0;
        at(0, -50, -o.a, () => {
            g.translate(-r + sh, 0);
            const q = vol('#3f7df0', -30, 30, .42, -.36); poly(-34, -24, 60, -30, 60, 30, -34, 24); paint(q); ell(-34, 0, 24); paint(q); g.fillStyle = q; g.fillRect(-34, -21, 14, 42);
            poly(-10, -25.5, 6, -26.5, 6, 26.5, -10, 25.5); fill(vol('#ffd04a', -27, 27)); rr(54, -37, 17, 74, 7); paint(vol('#ffd04a', -37, 37)); star(28, 0, 12); fill('#ffffff'); rr(-24, -18, 66, 6, 3); fill('rgba(255,255,255,.4)');
            if (load) { glow(-58, -4, 40, '#ffb52e'); ell(-58, -4, 6 + Math.random() * 5); fill('#fff0a8'); }
        });
        poly(-36, 6, 30, 6, 8, -40, -16, -40); paint(vol('#b97434', -40, 6));
        ell(-4, -8, 24); paint(orb('#ff4a5e', -4, -8, 24)); ell(-4, -8, 13); paint('#ffd9a0', 3); for (let i = 0; i < 3; i++) at(-4, -8, i * Math.PI / 3, () => { seg(-13, 0, 13, 0); line(3); }); ell(-4, -8, 4.5); fill(INK);
    },
    barrel(o) {
        const hot = o.fuse > 0, s = hot ? 1 + Math.sin(clock * 70) * .05 : 1;
        g.scale(s, s);
        g.beginPath(); g.moveTo(-24, -62); g.quadraticCurveTo(-34, -30, -24, 4); g.lineTo(24, 4); g.quadraticCurveTo(34, -30, 24, -62); g.closePath(); paint(hot ? '#ffb52e' : cyl('#ef3f34', -30, 30));
        for (const y of [-52, -12]) { rr(-30, y, 60, 8, 3); paint(cyl('#ffd04a', -30, 30), 3); }
        ell(0, -62, 24, 7); paint('#b32a22', 3.5);
        g.beginPath(); g.moveTo(0, -42); g.bezierCurveTo(14, -32, 14, -16, 0, -16); g.bezierCurveTo(-14, -16, -12, -28, -6, -32); g.quadraticCurveTo(-3, -28, 0, -42); g.closePath(); paint('#fff', 2.5); ell(0, -21, 4, 5); fill('#ff9b45');
        g.beginPath(); g.moveTo(0, -64); g.quadraticCurveTo(4, -78, 14, -76); line(4); glow(15, -77, 26, '#ffd27a', .8); star(15, -77, 8 + Math.sin(clock * 24) * 3, 6, .4); fill('#ffe06a');
    },
    brick(o) {
        const w = 46, h = o.h;
        rr(-w / 2, -h, w, h + 14, 4); fill('#f0d2bd');
        g.save(); rr(-w / 2, -h, w, h + 14, 4); g.clip();
        for (let y = 12, i = 0; y > -h - 18; y -= 18, i++) for (let x = -w; x < w; x += 27) { rr(x + (i % 2 ? 13 : 0) - 10, y - 15, 24, 14, 2.5); fill((i + (x > 0)) % 3 ? '#e8734f' : '#d65a39'); }
        g.fillStyle = grad('bw', () => main.createLinearGradient(-23, 0, 23, 0), () => [[0, 'rgba(255,255,255,.22)'], [.4, 'rgba(255,255,255,0)'], [1, 'rgba(50,10,30,.34)']]); g.fillRect(-w / 2, -h, w, h + 14); g.restore(); rr(-w / 2, -h, w, h + 14, 4); line(4);
        rr(-w / 2 - 6, -h - 10, w + 12, 15, 4); paint(cyl('#f0d9c6', -29, 29), 4);
        if (o.crack) { seg(-18, -h * .75, -4, -h * .6, -12, -h * .45, 8, -h * .35, 0, -h * .15); line(4); seg(-4, -h * .6, 16, -h * .68); line(3.5); }
    },
    wall(o) {
        const w = 54, h = o.h, q = wob(o.k, 40, 8) * 3;
        g.translate(q, 0);
        rr(-w / 2, -h, w, h + 14, 5); paint(cyl('#a3aec1', -27, 27)); rr(-w / 2 + 5, -h + 26, 9, h - 30, 4); fill('rgba(255,255,255,.4)');
        g.save(); rr(-w / 2, -h, w, 22, 5); g.clip(); g.fillStyle = '#ffd04a'; g.fillRect(-w / 2, -h, w, 22); for (let x = -w; x < w; x += 20) { poly(x, -h + 22, x + 10, -h + 22, x + 24, -h, x + 14, -h); fill(INK); } g.restore();
        rr(-w / 2, -h, w, 22, 5); line(4);
        for (const [x, y] of [[-14, -h + 36], [14, -h + 36], [-14, -8], [14, -8]]) { ell(x, y, 3); fill('#6b7890'); }
    },
    web(o) {
        const gy = o.gy - o.y + 10, q = o.in ? Math.sin(clock * 50) * 3 : Math.sin(clock * 2 + o.x) * 1.5;
        for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 84, gy); g.quadraticCurveTo(s * 74, 0, s * 82, -92); line(15); line(8, '#8a5a3a'); seg(s * 80, -50, s * 100, -72); line(10); line(4.5, '#8a5a3a'); }
        g.lineCap = 'round';
        const P = (i, r) => [Math.cos(i * TAU / 10) * 78 * r + q * (1 - r), Math.sin(i * TAU / 10) * 78 * r];
        g.beginPath(); for (let i = 0; i < 10; i++) { g.moveTo(q, 0); g.lineTo(...P(i, 1.05)); }
        for (const r of [.28, .5, .74, .98]) for (let i = 0; i < 10; i++) { const a = P(i, r), b = P(i + 1, r), m = P(i + .5, r * .88); g.moveTo(...a); g.quadraticCurveTo(...m, ...b); }
        line(4.5, 'rgba(43,29,58,.45)'); line(2.4, '#ffffff');
        at(30, 34 + Math.sin(clock * 3) * 5, 0, () => { ell(0, 0, 9); fill(INK); for (const s of [-1, 1]) for (const a of [-5, 0, 5]) { seg(0, a * .5, s * 10, a - 3, s * 15, a + 4); line(2); } for (const x of [-3, 3.5]) { ell(x, -2, 2.6); fill('#fff'); } });
    },
    wind(o) {
        const w = o.w / 2, h = o.h / 2;
        for (let i = 0; i < 7; i++) { const t = (clock * 1.3 + hh(i, 4)) % 1, x = w * .7 - t * w * 1.7, y = (i - 3) * h * .26; g.globalAlpha = Math.sin(t * Math.PI) * .85; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x - 22, y - 9, x - 40, y + 9, x - 64, y); line(5, i % 2 ? '#6f7fa6' : '#aab8d6'); }
        g.globalAlpha = 1;
        at(w * .78, 0, Math.sin(clock * 5) * .04, () => {
            g.beginPath(); g.arc(-30, 12, 26, 1.6, 4.4); g.arc(-8, -22, 30, 3.3, 5.6); g.arc(28, -8, 28, 4.5, 7.4); g.arc(4, 20, 26, .6, 2.4); g.closePath(); paint(vol('#b4bfd8', -54, 48), 4);
            for (const x of [-22, 2]) { seg(x - 7, -16 + (x < 0 ? 0 : 5), x + 7, -11 + (x < 0 ? 0 : -5)); line(4); ell(x, -3, 4); fill(INK); }
            ell(-18, 15, 8 + Math.sin(clock * 14) * 1.5, 9); paint('#57658c', 3);
        });
    },
    spikes(o) {
        rr(-62, -6, 124, 16, 5); paint(vol('#66758e', -6, 10));
        for (let i = 0; i < 7; i++) { const x = -51 + i * 17, h = 24 + (o.k < .3 ? Math.sin(o.k * 30 + i) * 5 : 0); poly(x - 9, -5, x, -5 - h, x + 9, -5); paint(cyl('#d5deeb', x - 9, x + 9), 3); seg(x - 3, -9, x, -h + 4); line(2.5, '#ffffff'); }
        for (let i = 0; i < 5; i++) { poly(-52 + i * 24, 8, -44 + i * 24, 8, -38 + i * 24, -4, -46 + i * 24, -4); fill('#ff5f5f'); }
    },
    bone(o) {
        g.translate(0, Math.sin(clock * 3 + o.x) * 6);
        for (let i = 0; i < 8; i++) at(0, 0, clock * .8 + i * TAU / 8, () => { poly(-6, -24, 0, -50, 6, -24); g.globalAlpha = .45; fill('#fff3b0'); g.globalAlpha = 1; });
        glow(0, 0, 74, '#ffd27a', .8);
        g.rotate(-.5 + Math.sin(clock * 2) * .2);
        g.beginPath(); g.arc(-22, -8, 9, 2.2, 5.4); g.lineTo(16, -6); g.arc(22, -8, 9, 4, 7.4); g.arc(22, 8, 9, 5.2, 8.6); g.lineTo(-16, 6); g.arc(-22, 8, 9, .9, 4.1); g.closePath(); paint(vol('#ffcb3d', -18, 18, .5, -.2), 4); seg(-14, -2, 12, -2); line(3, '#fff6c9');
    },
    bumper(o) {
        const hot = o.k < .25, q = 1 + wob(o.k, 30, 7) * .22;
        for (const s of [-1, 1]) { const w = Math.abs(Math.cos(clock * 24 + s)) * 14 + 4; seg(s * 34, -14, s * 46, -34); line(7); line(3, '#a9b6cb'); ell(s * 46, -37, w, 3.4); paint('#c9f5ff', 2.5); }
        g.scale(q, q);
        glow(0, 0, hot ? 130 : 80, hot ? '#ffe06a' : '#ff7fb5', hot ? .95 : .4);
        ell(0, 0, 40); paint(vol('#ffffff', -40, 40, .1, -.22)); ell(0, 0, 32); paint(hot ? '#ffe06a' : orb('#ff4f93', 0, 0, 32), 3.5);
        for (let i = 0; i < 10; i++) { const a = i * TAU / 10 + clock * .6; ell(Math.cos(a) * 36, Math.sin(a) * 36, 2.6); fill((i + Math.floor(clock * 5)) % 2 ? '#ffe06a' : '#ff9b45'); }
        star(0, 0, 19); paint(hot ? '#ff4f93' : '#ffffff', 3); ell(-12, -18, 9, 5, -.6); fill('rgba(255,255,255,.6)');
    },
    geyser(o) {
        const t = o.now, on = t < 1.25, lava = o.b === 9, c = lava ? ['#fff2a0', '#ff8a2e', '#c2301f'] : o.b === 8 ? ['#ffffff', '#a8e6ff', '#4fb4ff'] : ['#ffffff', '#c9f5ff', '#7fd0f0'], up = on ? smooth(t * 5) * smooth((1.25 - t) * 5) : 0;
        if (up > .02) {
            const H0 = 400 * up;
            g.globalAlpha = .9;
            for (const [w, q] of [[46, 2], [32, 1], [16, 0]]) { g.beginPath(); g.moveTo(-w * .55, 0); for (let i = 0; i <= 20; i++) g.lineTo(-w * (.55 + i * .027) + Math.sin(clock * 16 + i * .55 + q) * 4, -H0 * i / 20); g.arc(0, -H0, w * 1.09, Math.PI, 0); for (let i = 20; i >= 0; i--) g.lineTo(w * (.55 + i * .027) + Math.sin(clock * 15 + i * .6 + q) * 4, -H0 * i / 20); g.closePath(); fill(c[q]); }
            for (let i = 0; i < 8; i++) { const a = hh(i, 3) * 2 - 1, z = (clock * 1.6 + hh(i, 4)) % 1; ell(a * (40 + 40 * z), -H0 + (z * z * 120 - z * 60), 12 * (1 - z * .6)); fill(c[i % 2]); }
            g.globalAlpha = 1;
        } else for (let i = 0; i < 3; i++) { const z = (clock * .9 + i / 3) % 1; g.globalAlpha = (1 - z) * .7; ell(Math.sin(i * 4 + clock) * 10, -24 - z * 46, 5 + z * 9); fill(c[1]); g.globalAlpha = 1; }
        if (o.b === 8) { rr(-17, -44, 34, 52, 7); paint(cyl('#ff4a5e', -17, 17)); rr(-22, -50, 44, 12, 5); paint('#ff6a7c', 3.5); ell(0, -22, 8); paint('#ffd04a', 3); for (const s of [-1, 1]) { rr(s * 22 - 6, -30, 12, 14, 4); paint('#c9303f', 3); } return; }
        poly(-58, 10, -40, -16, -24, -24, 22, -25, 42, -14, 58, 10); paint(vol(lava ? '#6a3a3c' : '#b08a6a', -25, 10)); ell(0, -23, 25, 7); paint(lava ? '#ff7a2e' : '#4a3a4a', 3);
        for (const [x, y, w] of [[-38, 2, 11], [32, 4, 13], [6, -4, 10]]) { ell(x, y, w, w * .5); fill('rgba(255,255,255,.16)'); }
    },
    bubble(o) {
        const r = 44 + Math.sin(clock * 5) * 1.5, s = 1 + Math.sin(clock * 4 + o.x) * .035, y = o.in ? 0 : Math.sin(clock * 2 + o.x) * 6;
        g.translate(0, y);
        g.scale(s * (o.big || 1), (2 - s) * (o.big || 1));
        ell(0, 0, r); fill(grad('bub', () => main.createRadialGradient(-10, -14, 4, 0, 0, 45), () => [[0, 'rgba(255,255,255,.08)'], [.7, 'rgba(190,240,255,.16)'], [.88, 'rgba(255,170,230,.35)'], [1, 'rgba(255,255,255,.85)']]));
        line(2.5, 'rgba(255,255,255,.9)');
        g.beginPath(); g.arc(0, 0, r - 9, 3.5, 4.6); line(6, 'rgba(255,255,255,.85)'); g.beginPath(); g.arc(0, 0, r - 8, .5, 1.1); line(4, 'rgba(255,200,240,.7)'); ell(-24, 8, 3); fill('#ffffff');
    },
    portal(o) { gate(o, ['#ffd04a', '#ff7a3c', '#ff4f93'], o.n ? Math.max(0, 1 - o.k * 1.6) : 1, 1); },
    gate(o) { gate(o, ['#7fe8ff', '#4f7bff', '#9b5cff'], 1, -1); },
    ring(o) {
        const done = o.n > 0, q = done ? Math.min(1, o.k * 2.2) : 0;
        if (q >= 1) return;
        g.globalAlpha = 1 - q;
        g.rotate(o.a);
        g.scale(1 + q * .7, 1 + q * .7);
        glow(0, 0, 96, done ? '#8dffb5' : '#ffd27a', .5);
        const c = done ? '#8dffb5' : '#ffc93c';
        g.beginPath(); g.ellipse(0, 0, 19, 62, 0, Math.PI * .5, Math.PI * 1.5); line(15); line(8, tone(c, -.2));
        g.globalAlpha *= .5; for (let i = 0; i < 2; i++) { const z = (clock * 2.4 + i * .5) % 1; seg(-12 + z * 34, -14, 2 + z * 34, 0, -12 + z * 34, 14); line(5, '#ffffff'); } g.globalAlpha = 1 - q;
        g.beginPath(); g.ellipse(0, 0, 19, 62, 0, -Math.PI * .5, Math.PI * .5); line(16); line(9, c); g.beginPath(); g.ellipse(-1, 0, 18, 60, 0, -1.2, .4); line(2.5, 'rgba(255,255,255,.85)');
        g.globalAlpha = 1;
    },
    balloon(o) {
        const c = ['#ff5f7e', '#ffb53d', '#4fb4ff', '#8f7bff'][o.c || 0], q = wob(o.k, 18, 4) * .16, y = Math.sin(clock * 1.4 + o.x) * 5;
        g.translate(0, y);
        for (const s of [-1, 1]) { seg(s * 26, 54, s * 15, 92); line(2.5); }
        rr(-19, 90, 38, 25, 7); paint(vol('#b97434', 90, 115), 3.5); for (const k of [97, 105]) { seg(-17, k, 17, k); line(2, 'rgba(70,34,12,.4)'); } rr(-22, 86, 44, 8, 4); paint('#8a5428', 3);
        glow(0, 72, 24, '#ffd27a', .8); ell(0, 72, 5, 8 + Math.sin(clock * 30) * 2); fill('#ffe06a');
        g.scale(1 + q, 1 - q);
        const body = () => { g.beginPath(); g.moveTo(-18, 62); g.bezierCurveTo(-44, 44, -70, 22, -66, -12); g.bezierCurveTo(-60, -84, 60, -84, 66, -12); g.bezierCurveTo(70, 22, 44, 44, 18, 62); g.closePath(); };
        body(); fill(orb(c, 0, -6, 68)); g.save(); body(); g.clip();
        for (const [x, w] of [[-42, 13], [0, 15], [42, 13]]) { ell(x, 0, w, 76); fill('rgba(255,255,255,.82)'); }
        ell(-26, -34, 20, 13, -.6); fill('rgba(255,255,255,.4)'); ell(24, 36, 60, 34); fill('rgba(40,10,70,.14)'); g.restore(); body(); line(4);
        rr(-20, 56, 40, 9, 4); paint(tone(c, -.2), 3);
    },
    goose(o) {
        const f = Math.sin(clock * (o.leave >= 0 ? 26 : 11) + o.x * .02), a = o.leave >= 0;
        g.rotate(a ? -.5 : Math.sin(clock * 2 + o.x) * .06);
        at(2, -4, -f * .85, () => { g.beginPath(); g.moveTo(10, 2); g.quadraticCurveTo(0, -34, -26, -40); g.quadraticCurveTo(-18, -14, -12, 2); g.closePath(); paint('#b9c9de', 3); });
        g.beginPath(); g.moveTo(-34, -6); g.quadraticCurveTo(-10, -16, 16, -10); g.quadraticCurveTo(30, -8, 36, -20); g.quadraticCurveTo(40, -30, 50, -28); g.quadraticCurveTo(58, -24, 54, -16); g.quadraticCurveTo(46, 8, 18, 14); g.quadraticCurveTo(-14, 18, -34, -6); g.closePath(); paint(vol('#f7fbff', -28, 16, .1, -.22), 3.5);
        poly(54, -25, 71, -20, 54, -16); paint('#ff9b45', 3); if (a) { poly(55, -17, 68, -11, 53, -12); paint('#e0742a', 2.5); }
        ell(49, -22, 2.6); fill(INK); seg(44, -28, 53, -25); line(a ? 2.5 : 0.01);
        at(-2, -4, f * .95, () => { g.beginPath(); g.moveTo(12, 3); g.quadraticCurveTo(4, -36, -24, -44); g.quadraticCurveTo(-30, -34, -24, -28); g.quadraticCurveTo(-30, -18, -20, -14); g.quadraticCurveTo(-20, 0, -10, 5); g.closePath(); paint('#ffffff', 3.5); });
        seg(-12, 12, -24, 18); line(5); line(2.5, '#ff9b45');
    },
    ufo(o) {
        const y = Math.sin(clock * 2.2 + o.x) * 6;
        if (!(o.leave >= 0)) { g.globalAlpha = .34 + .08 * Math.sin(clock * 8); poly(-34, 14, 34, 14, 108, 380, -108, 380); fill(grad('beam', () => main.createLinearGradient(0, 14, 0, 380), () => [[0, 'rgba(190,255,160,.95)'], [1, 'rgba(160,255,190,0)']])); g.globalAlpha = .6; for (let i = 0; i < 3; i++) { const z = 1 - (clock * .8 + i / 3) % 1; ell(0, 30 + z * 320, 36 + z * 62, 9 + z * 8); line(3, 'rgba(230,255,210,' + (1 - z) * .9 + ')'); } g.globalAlpha = 1; }
        g.translate(0, y);
        g.rotate(o.leave >= 0 ? -.35 : Math.sin(clock * 1.7) * .06);
        glow(0, 8, 120, '#b8ff9f', .5);
        g.beginPath(); g.arc(0, -8, 33, Math.PI, 0); g.closePath(); fill('rgba(170,235,255,.65)');
        ell(0, -20, 13, 15); paint('#8de86a', 3); for (const s of [-1, 1]) { ell(s * 5.5, -22, 4, 5.5, s * .3); fill(INK); ell(s * 5.5 - 1, -24, 1.4); fill('#ffffff'); } g.beginPath(); g.arc(0, -14, 4, .3, 2.8); line(2);
        g.beginPath(); g.arc(0, -8, 33, Math.PI, 0); g.closePath(); line(3.5); g.beginPath(); g.arc(-4, -10, 24, 3.4, 4.5); line(4, 'rgba(255,255,255,.85)');
        ell(0, 2, 74, 19); paint(vol('#9aa9d0', -17, 21, .5, -.3)); ell(0, -4, 52, 9); fill('rgba(255,255,255,.35)'); ell(0, 15, 30, 7); paint('#c9ffb0', 3);
        for (let i = 0; i < 7; i++) { const a = (i - 3) / 3; ell(a * 60, 5 + (1 - a * a) * 7, 4.5); paint((i + Math.floor(clock * 7)) % 3 ? '#ffe06a' : '#ff5f7e', 2); }
    },
    firework(o) {
        const fly = o.rot !== undefined;
        if (!fly) { poly(-34, 8, 34, 8, 26, -4, -26, -4); paint(vol('#8c9ab0', -4, 8)); seg(20, 2, 20, -92); line(9); line(4, '#c9d5e6'); for (const y of [-30, -76]) { seg(4, y, 20, y); line(6); line(2.5, '#c9d5e6'); } g.translate(0, -52); g.rotate(-.12); } else g.rotate(Math.PI / 2 - o.rot);
        if (fly) flame(0, 42, 0, 74, ['#ffffff', '#ffd04a', '#ff5f3d'], clock);
        for (const s of [-1, 1]) { poly(s * 13, 12, s * 30, 44, s * 13, 38); paint('#ffb52e', 3.5); }
        rr(-15, -34, 30, 76, 6); paint(cyl('#ff4a5e', -15, 15)); g.save(); rr(-15, -34, 30, 76, 6); g.clip(); for (let y = -50; y < 60; y += 22) { poly(-16, y + 14, 16, y, 16, y + 9, -16, y + 23); fill('#ffffff'); } g.restore(); rr(-15, -34, 30, 76, 6); line(4);
        poly(-21, -32, 0, -66, 21, -32); paint(vol('#4f7bff', -66, -32, .35)); star(0, 6, 9); paint('#ffe06a', 2.5);
        if (!fly) { g.beginPath(); g.moveTo(0, 42); g.quadraticCurveTo(-12, 50, -20, 44); line(3.5); glow(-21, 43, 20, '#ffd27a', .8); star(-21, 43, 6 + Math.sin(clock * 22) * 2, 6, .4); fill('#ffe06a'); }
    },
    cat(o) {
        const up = o.k < 1.1, z = up ? Math.sin(Math.min(1, o.k * 4) * Math.PI) : 0, b = Math.sin(clock * 2.2) * 1.2;
        ell(0, 0, 58, 15); paint(vol('#5b7bff', -14, 15, .3), 4); ell(0, -5, 44, 9); fill('#8fa6ff');
        if (up) { // réveil en sursaut
            g.beginPath(); g.moveTo(-34, -8); g.quadraticCurveTo(-58, -40, -46, -78); line(15); line(8, '#6d6a8a');
            g.beginPath(); g.moveTo(-34, -4); g.bezierCurveTo(-38, -56, 20, -62, 26, -4); g.closePath(); paint(vol('#7c789c', -50, -4)); for (let i = 0; i < 5; i++) { poly(-28 + i * 10, -34 - 6 * Math.sin(i * .8 + .4), -24 + i * 10, -50 - 8 * Math.sin(i * .8 + .4), -19 + i * 10, -36 - 6 * Math.sin(i * .8 + .4)); fill('#6d6a8a'); }
            at(20, -14, -1.1 + z * 1.6, () => { rr(0, -7, 42, 14, 7); paint('#8f8bb0', 3.5); for (const y of [-5, 0, 5]) { seg(41, y, 50, y - 1); line(2.5, '#ffffff'); } });
        } else {
            g.beginPath(); g.moveTo(-38, -6); g.bezierCurveTo(-48, -40 - b, 34, -44 - b, 36, -6); g.closePath(); paint(vol('#7c789c', -38, -4)); for (const x of [-22, -10, 2]) { g.beginPath(); g.moveTo(x, -33 - b); g.quadraticCurveTo(x + 4, -26, x + 1, -20); line(3.5, '#5a5678'); }
            g.beginPath(); g.moveTo(-36, -4); g.quadraticCurveTo(-20, 6, 12, 1); line(13); line(7, '#6d6a8a');
        }
        at(up ? 22 : 26, up ? -46 : -20, up ? -.1 : .12, () => {
            for (const s of [-1, 1]) { poly(s * 15, -8, s * 17, -29, s * 3, -17); paint('#7c789c', 3.5); poly(s * 13, -13, s * 14.5, -23, s * 7, -16); fill('#ff9fc0'); }
            ell(0, 0, 20, 17); paint(orb('#8f8bb0', 0, 0, 20)); ell(0, 7, 9, 6); fill('#e6e3f5');
            if (up) { for (const s of [-1, 1]) { ell(s * 8, -3, 5.5, 6); paint('#d8ff7a', 2.5); rr(s * 8 - 1.2, -7, 2.4, 8, 1.2); fill(INK); seg(s * 3, -10, s * 13, -14); line(3); } ell(0, 9, 6, 6); paint('#a3263c', 2.5); poly(-4, 5, -2, 9, 0, 5); fill('#fff'); poly(0, 5, 2, 9, 4, 5); fill('#fff'); } else { for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 8, -4, 4.5, .3, 2.8); line(2.6); } g.beginPath(); g.arc(-3, 7, 3, .2, 2.9); g.moveTo(6, 7.6); g.arc(3, 7, 3, .2, 2.9); line(2); }
            poly(-2.5, 2, 2.5, 2, 0, 5); fill('#ff7f95'); for (const s of [-1, 1]) for (const y of [3, 7]) { seg(s * 10, y, s * 25, y - 2 + (y - 3)); line(1.5, 'rgba(255,255,255,.8)'); }
        });
        if (!up) for (let i = 0; i < 3; i++) { const q = (clock * .45 + i / 3) % 1; g.globalAlpha = Math.sin(q * Math.PI); text('z', 46 + q * 26, -42 - q * 46, 13 + q * 13, '#ffffff', 4); g.globalAlpha = 1; }
    },
    tornado(o) {
        const t = clock * 7;
        g.globalAlpha = .9;
        for (let i = 0; i < 11; i++) { const y = -8 - i * 28, w = 20 + i * 8.6, x = Math.sin(t * .5 + i * .55) * (4 + i * 1.6), q = i / 10; ell(x, y, w, 12 + i * 1.2); fill(mixCol('#8d9cc0', '#e6eefb', q)); ell(x, y, w, 12 + i * 1.2); line(2.5, 'rgba(43,29,58,.55)'); g.beginPath(); g.ellipse(x, y, w * .8, 7 + i * .8, 0, t + i, t + i + 2.2); line(4, 'rgba(255,255,255,.85)'); }
        g.globalAlpha = 1;
        for (let i = 0; i < 7; i++) { const a = t * .8 + i * .9, y = -20 - ((clock * 90 + i * 50) % 290); at(Math.cos(a) * (40 - y * .22), y, a, () => { if (i % 3) { rr(-6, -3, 12, 6, 2); paint(['#b97434', '#7cc04a', '#ffd04a'][i % 3], 2); } else { ell(0, 0, 6, 3.4); paint('#7cc04a', 2); } }); }
        for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const q = (clock * 1.3 + i / 3) % 1; g.globalAlpha = (1 - q) * .6; ell(s * (16 + q * 46), 4 - q * 10, 8 + q * 12); fill('#e8e0d4'); g.globalAlpha = 1; }
    },
    storm(o) {
        const on = o.k < .35, y = Math.sin(clock * 1.5 + o.x) * 4;
        g.translate(0, y);
        for (let i = 0; i < 9; i++) { const q = (clock * 1.8 + hh(i, 6)) % 1, x = -66 + i * 16; g.globalAlpha = .75 * (1 - q); seg(x, 30 + q * 120, x - 5, 46 + q * 120); line(3.5, '#8fd0ff'); } g.globalAlpha = 1;
        const z = on ? 1 : clock * .7 + o.x % 1; if (on || z % 1 < .1) { glow(0, 70, 150, '#fff3a0', .7); poly(6, 26, -26, 92, -4, 90, -20, 168, 30, 76, 8, 78, 30, 26); paint('#ffe85a', 4); poly(8, 34, -8, 78, 8, 74); fill('#ffffff'); }
        const P0 = [[-54, 4, 30], [-18, -20, 40], [28, -14, 38], [60, 6, 27], [0, 12, 34], [-30, 14, 26], [34, 14, 26]];
        for (const [x, q, r] of P0) { ell(x, q, r + 4); fill(INK); } for (const [x, q, r] of P0) { ell(x, q, r); fill(orb(on ? '#8f9cc8' : '#5c6690', x, q, r)); }
        for (const s of [-1, 1]) { seg(s * 20 - 8, -10 + (s < 0 ? -3 : 3), s * 20 + 8, -10 + (s < 0 ? 3 : -3)); line(4.5, '#1c1836'); ell(s * 20, 2, 5.5, 6.5); fill('#ffffff'); ell(s * 20 + s * -1, 3, 3); fill('#1c1836'); } g.beginPath(); g.arc(0, 24, 8, Math.PI * 1.15, Math.PI * 1.85); line(4, '#1c1836');
    },
    gift(o) {
        const y = Math.sin(clock * 1.8 + o.x) * 8, a = Math.sin(clock * 1.5 + o.x) * .12;
        g.translate(0, y); g.rotate(a);
        for (let i = 0; i < 8; i++) at(0, 0, clock * .5 + i * TAU / 8, () => { poly(-7, -30, 0, -60, 7, -30); g.globalAlpha = .3; fill('#fff3b0'); g.globalAlpha = 1; });
        for (const x of [-38, -14, 14, 38]) { seg(x * .5, -24, x, -70); line(2, 'rgba(43,29,58,.8)'); }
        g.beginPath(); g.moveTo(-46, -66); g.bezierCurveTo(-42, -122, 42, -122, 46, -66); for (let i = 2; i >= -1; i--) g.quadraticCurveTo((i - .5) * 23 + 11, -74, (i - 1) * 23, -66); g.closePath(); paint(vol('#ffffff', -112, -64, .1, -.12), 3.5); g.save(); g.clip(); for (const x of [-35, 12]) { rr(x, -124, 23, 64, 1); fill('rgba(255,79,147,.9)'); } g.restore();
        glow(0, 0, 66, '#ff9fe0', .6);
        rr(-25, -22, 50, 46, 6); paint(vol('#9b5cff', -22, 24, .35)); rr(-7, -22, 14, 46, 1); fill('#ffd04a'); rr(-29, -28, 58, 15, 5); paint(vol('#b78bff', -28, -13, .3), 3.5); rr(-7, -28, 14, 15, 2); fill('#ffd04a'); for (const s of [-1, 1]) { ell(s * 10, -34, 10, 6.5, s * -.5); paint('#ffd04a', 3); } ell(0, -31, 4.5); paint('#ff9b45', 2.5);
        text('?', 0, 6, 25, '#ffffff', 5);
    },
    letter(o) {
        const c = { W: '#ff5f7e', O: '#ffb52e', U: '#3fc46a', F: '#3f9bff' }[o.c], s = Math.cos(clock * 2 + o.x * .01);
        g.translate(0, Math.sin(clock * 2.4 + o.x) * 7); g.rotate(Math.sin(clock * 1.7 + o.x) * .12);
        glow(0, 0, 78, c, .75); for (let i = 0; i < 3; i++) { const a = clock * 1.5 + i * 2.1; star(Math.cos(a) * 46, Math.sin(a) * 40, 6, 4, .3); fill('#ffffff'); }
        rr(-27, -27, 54, 54, 14); paint(vol(c, -27, 27, .4, -.25), 4.5); rr(-21, -21, 42, 42, 9); line(2.5, 'rgba(255,255,255,.6)'); poly(-27 + 30 + s * 20, -25, -27 + 40 + s * 20, -25, -27 + 24 + s * 20, 25, -27 + 14 + s * 20, 25); fill('rgba(255,255,255,.22)'); text(o.c, 0, 2, 36, '#ffffff', 7);
    },
};
// Portail : anneau tourbillonnant, ouvert à l’entrée comme à la sortie.
function gate(o, cs, a, dir) {
    if (a <= 0) return;
    const w = Math.sin(clock * 2 + o.x) * 3;
    g.globalAlpha = a;
    g.translate(0, w);
    glow(0, 0, 150, cs[1], .75);
    ell(0, 0, 40, 84); paint(cs[2], 5);
    g.save(); ell(0, 0, 38, 81); g.clip();
    for (let i = 0; i < 5; i++) { const q = 1 - ((clock * .8 * dir + i / 5) % 1 + 1) % 1; ell(0, 0, 38 * q, 81 * q); fill(i % 2 ? cs[0] : cs[1]); }
    for (let i = 0; i < 4; i++) { g.beginPath(); for (let k = 0; k < 12; k++) { const r = k / 11, n = clock * 4 * dir + i * 1.57 + r * 2.6; g.lineTo(Math.cos(n) * 36 * r, Math.sin(n) * 78 * r); } line(4, 'rgba(255,255,255,.55)'); }
    ell(0, 0, 9, 19); fill('#ffffff'); g.restore();
    ell(0, 0, 40, 84); line(13); line(7, cs[0]); g.beginPath(); g.ellipse(0, 0, 40, 84, 0, 3.4, 4.5); line(3, '#ffffff');
    for (let i = 0; i < 6; i++) { const n = clock * 2 * dir + i * 1.05; star(Math.cos(n) * 56, Math.sin(n) * 100, 5 + Math.sin(clock * 6 + i) * 2, 4, .3); fill('#ffffff'); }
    g.globalAlpha = 1;
}
const SHADOW = { tramp: 74, spring: 42, mush: 52, ramp: 112, fan: 66, cannon: 60, barrel: 42, brick: 44, wall: 48, spikes: 72, geyser: 62, firework: 40, cat: 64, tornado: 46 };
const PATCH_DRAW = { mud: ['#6e4323', '#8d5a33', '#4d2c14'], sand: ['#f3cf7c', '#ffe6a8', '#d9a94c'], ice: ['#a8e4ff', '#ffffff', '#6fb8e6'], lava: ['#ff6a2a', '#ffd75e', '#b3261e'], water: ['#3fb4ea', '#c9f5ff', '#1f7fc0'] };

const coinFace = (r) => sprite('coin' + r, r * 2 + 8, r * 2 + 8, () => {
    g.translate(0, -r - 4);
    ell(0, 0, r); fill(vol('#f5a623', -r, r)); line(3.5, '#7a4208');
    ell(0, 0, r * .76); fill(vol('#ffd94f', -r, r, .5, -.12)); line(1.5, '#c97f10');
    g.save(); ell(0, 0, r * .76); g.clip(); poly(-r, r * .3, r * .3, -r, r * .62, -r, -r, r * .66); fill('rgba(255,255,255,.4)'); g.restore();
    g.fillStyle = '#c97f10'; paw(.6, 1, r * .5); g.fillStyle = '#fff0a8'; paw(0, 0, r * .5);
}, 3);
function drawCoin(q) {
    const big = q.v > 1, r = big ? 21 : 14, c = Math.cos(clock * 3.4 + q.ph), w = Math.max(.14, Math.abs(c)), y = q.y + Math.sin(clock * 2.4 + q.ph) * 3, s = coinFace(r), e = (1 - w) * r * .34 * (Math.sin(clock * 3.4 + q.ph) > 0 ? 1 : -1);
    if (big) glow(q.x, y, 58, '#ffd27a', .55);
    ell(q.x + e, y, r * w + 1.6, r + 1.6); g.fillStyle = '#8a4e0a'; g.fill();
    g.drawImage(s, q.x - s.w * w / 2, y - s.h / 2, s.w * w, s.h);
    const t = (clock * .7 + q.ph * 1.7) % 3;
    if (t < .4) { star(q.x + r * .4, y - r * .5, 11 * Math.sin(t / .4 * Math.PI), 4, .22); g.fillStyle = '#ffffff'; g.fill(); }
}

/* ---------- Décor ---------- */
// far, mid, near : reliefs ; haze : brume ; grass [clair, moyen, foncé] ; soil [haut, bas, strate] ; fl : fleurs.
// bush : collines boisées ; flat : sol lisse ; cl : opacité des nuages ; air : animaux du ciel ; night : étoiles.
const PAL = [
    { sky: ['#1c78e0', '#4fb2fa', '#aee2ff', '#f6fcff'], haze: '#e2f5ff', far: '#8fb6e6', mid: '#8ad878', near: '#4fb264', grass: ['#c2f662', '#74d040', '#3d9c3a'], soil: ['#bb7c46', '#633a24', '#9a6236'], leaf: '#58bd47', sun: '#fff0a8', set: 'alp', bush: 1, fl: ['#ffffff', '#ff8fc0', '#ffe06a', '#b79bff'] },
    { sky: ['#0a82d8', '#36bdf0', '#a4ecfa', '#fff5d6'], haze: '#fff8de', far: '#6fb7d6', mid: '#f4d892', near: '#e6bf70', grass: ['#fff3bd', '#fadb88', '#dfae52'], soil: ['#e3b060', '#9c662b', '#cb9445'], leaf: '#3fbd6c', sun: '#fff6c2', set: 'sea' },
    { sky: ['#d05a3a', '#f79a52', '#ffd292', '#fff3d4'], haze: '#ffe6ba', far: '#c98c78', mid: '#e29248', near: '#b85c34', grass: ['#ffdb70', '#f0a63b', '#b8661f'], soil: ['#935532', '#452415', '#744022'], leaf: '#f0742c', sun: '#ffe49a', set: 'hill', bush: 1, fl: ['#ffffff', '#ff8f5f', '#ffe06a', '#d1402a'] },
    { sky: ['#3a78d0', '#82b8f2', '#cfe8ff', '#ffffff'], haze: '#f6fcff', far: '#9db9e2', mid: '#bcd6f2', near: '#96bae4', grass: ['#ffffff', '#ecf6ff', '#b3d2f2'], soil: ['#98bae0', '#4d6f9c', '#7d9fc7'], leaf: '#3f9488', sun: '#ffffff', set: 'alp', bush: 1 },
    { sky: ['#2a7ad4', '#78b8ee', '#ffd5a4', '#ffecca'], haze: '#ffdfb6', far: '#d98563', mid: '#d87448', near: '#b45132', grass: ['#ffcb8a', '#f29a54', '#b85f30'], soil: ['#bd5630', '#5c2214', '#963f25'], leaf: '#5fb258', sun: '#fff1bd', set: 'mesa', fl: ['#ff7fb5', '#ffe06a'] },
    { sky: ['#ee5aac', '#ff9ace', '#ffd2ea', '#fff8fc'], haze: '#ffecf7', far: '#d9a0ee', mid: '#f6add8', near: '#be90f4', grass: ['#ffdaee', '#ff98cc', '#dd5ba3'], soil: ['#975b4c', '#4a2826', '#7a463b'], leaf: '#ff6fa8', sun: '#fff3d6', set: 'gum', bush: 1, fl: ['#ffffff', '#5fc8ff', '#ffe06a'] },
    { sky: ['#090e36', '#20287c', '#5a4fb4', '#ba90d6'], haze: '#7d6cc6', far: '#3d4596', mid: '#313d88', near: '#232e6a', grass: ['#84f6c4', '#39b48b', '#1e7266'], soil: ['#403e80', '#17153c', '#302e64'], leaf: '#2f9490', sun: '#fff4d2', set: 'crystal', bush: 1, night: 1, cl: .5, fl: ['#9ff0ff', '#c9b0ff'] },
    { sky: ['#0c8a94', '#3cc2a4', '#b4f0c4', '#fdfcda'], haze: '#dcf8d2', far: '#58ae92', mid: '#46a862', near: '#2c8250', grass: ['#b4f054', '#58c43e', '#237c3a'], soil: ['#8e5d3a', '#3d2417', '#6f4529'], leaf: '#34a850', sun: '#fff7b8', set: 'jungle', bush: 1, fl: ['#ff5f93', '#ffb53d', '#ffffff', '#c07bff'] },
    { sky: ['#1b1456', '#5a329a', '#dd5aa4', '#ffb880'], haze: '#f094ac', far: '#54409a', mid: '#41347e', near: '#2d2766', grass: ['#e2e8f6', '#a4aecb', '#66719a'], soil: ['#4f5678', '#20233c', '#3b4060'], leaf: '#3fb87c', sun: '#ffb27a', core: '#ffe9c4', set: 'city', flat: 1, night: .42, cl: .55 },
    { sky: ['#260c1e', '#701e2c', '#e0562e', '#ffbe62'], haze: '#ff9c5c', far: '#5c2a3a', mid: '#4c2432', near: '#341926', grass: ['#9c7a7e', '#624850', '#38262e'], soil: ['#4c3038', '#190d13', '#6e3230'], leaf: '#5a3a3a', sun: '#ff9a4a', core: '#ffdca0', set: 'volc', cl: .4, air: 'none' },
    { sky: ['#a6f6ec', '#3ec6e6', '#1a86c8', '#0e5ba4'], haze: '#2c9ed0', far: '#2184bc', mid: '#1c72a8', near: '#145a86', grass: ['#ffefb8', '#f5d38a', '#c99a52'], soil: ['#dcad69', '#7a5230', '#b98a50'], leaf: '#ff7f6a', sun: '#f0fffb', set: 'reef', cl: 0, air: 'fish' },
    { sky: ['#03040e', '#0a0d26', '#1d224c', '#40467c'], haze: '#5a6096', far: '#6d729a', mid: '#969bbc', near: '#787da2', grass: ['#f8f9ff', '#ccd1e4', '#8c92b0'], soil: ['#a4a9c6', '#484d70', '#7d82a4'], leaf: '#7fe8ff', sun: '#ffffff', set: 'moon', night: 1, cl: 0, air: 'none' },
];
// Mélange de deux mondes voisins, recalculé seulement quand la proportion change.
const pal = { key: '' };
function palette(i, j, q) {
    const t = Math.round(q * 16) / 16, key = i + ':' + j + ':' + t;
    if (key === pal.key) return pal;
    const a = PAL[i], b = PAL[j], m = (c, e) => mixCol(c, e, t), n = (k, z) => lerp(a[k] ?? z, b[k] ?? z, t);
    Object.assign(pal, { key, sky: a.sky.map((c, k) => m(c, b.sky[k])), grass: a.grass.map((c, k) => m(c, b.grass[k])), soil: a.soil.map((c, k) => m(c, b.soil[k])), night: n('night', 0), cl: n('cl', 1), core: m(a.core || '#ffffff', b.core || '#ffffff'), i: t > .5 ? j : i });
    for (const k of ['haze', 'far', 'mid', 'near', 'sun']) pal[k] = m(a[k], b[k]);
    for (const k of ['bush', 'flat', 'fl', 'air', 'set']) pal[k] = PAL[pal.i][k];
    pal.mix = t ? [[i, 1 - t], [j, t]] : [[i, 1]];
    for (const k of sprites.keys()) { const w = parseInt(k, 10); if (w >= 0 && w !== i && w !== j && w !== pal.old) sprites.delete(k); } // images des mondes quittés
    pal.old = i;
    if (vols.size > 1400) vols.clear();
    return pal;
}
const sprites = new Map();
function sprite(key, w, h, f, res = 2) {
    let c = sprites.get(key);
    if (!c) {
        c = document.createElement('canvas');
        c.width = w * res; c.height = h * res; c.w = w; c.h = h;
        const old = g;
        g = c.getContext('2d');
        g.scale(res, res); g.translate(w / 2, h); g.lineJoin = g.lineCap = 'round';
        f();
        g = old;
        sprites.set(key, c);
    }
    return c;
}
// Pose un sprite, pied en (x, y).
const put2 = (s, x, y, z = 1, f = 1) => { if (f < 0) at(x, y, 0, () => { g.scale(-1, 1); g.drawImage(s, -s.w * z / 2, -s.h * z, s.w * z, s.h * z); }); else g.drawImage(s, x - s.w * z / 2, y - s.h * z, s.w * z, s.h * z); };

const glowDot = (c) => sprite('glow' + c, 128, 128, () => { const q = g.createRadialGradient(0, -64, 0, 0, -64, 64); q.addColorStop(0, alpha(mixCol(c, '#ffffff', .55), .95)); q.addColorStop(.3, alpha(c, .5)); q.addColorStop(1, alpha(c, 0)); g.fillStyle = q; g.fillRect(-64, -128, 128, 128); }, 1);
function glow(x, y, r, c, a = 1) {
    const old = g.globalAlpha;
    g.globalAlpha = old * a;
    g.drawImage(glowDot(c), x - r, y - r, r * 2, r * 2);
    g.globalAlpha = old;
}

// Feuillage : silhouette éclairée du haut vers le bas, puis touches de lumière et d’ombre.
function crown(cs, c, edge = 4) {
    const top = Math.min(...cs.map(([, y, r]) => y - r)), bot = Math.max(...cs.map(([, y, r]) => y + r)), v = vol(c, top, bot, .24, -.34);
    for (const [x, y, r] of cs) { ell(x, y, r + edge); fill(tone(c, -.52)); }
    for (const [x, y, r] of cs) { ell(x, y, r); fill(v); }
    cs.forEach(([x, y, r], i) => {
        g.beginPath(); g.arc(x, y, r * .8, 2.2, 4.9); line(r * .2, alpha(tone(c, .5), .17));
        g.beginPath(); g.arc(x, y, r * .84, .1, 1.9); line(r * .2, alpha(tone(c, -.5), .13));
        for (let k = 0; k < 5; k++) { const a = hh(i, k) * TAU, q = r * .62 * hh(k, i); ell(x + Math.cos(a) * q, y + Math.sin(a) * q - r * .1, r * .13, r * .07, a); fill(alpha(tone(c, k % 2 ? .5 : -.35), .4)); }
    });
}
const trunk = (w, h, c) => { g.beginPath(); g.moveTo(-w * .9, 4); g.quadraticCurveTo(-w * .4, -h * .3, -w * .42, -h); g.lineTo(w * .42, -h); g.quadraticCurveTo(w * .4, -h * .3, w * .9, 4); g.closePath(); fill(cyl(c, -w * .7, w * .7)); line(3.5, tone(c, -.5)); for (const x of [-.14, .12]) { seg(w * x, -h * .2, w * x * 1.3, -h * .6); line(2, tone(c, -.25)); } };
const snowCap = (...p) => { poly(...p); fill('#ffffff'); };

const TREES = {
    0: [(c) => { trunk(13, 84, '#8f6040'); crown([[-34, -92, 30], [34, -90, 30], [-18, -126, 32], [22, -128, 30], [0, -98, 36], [2, -150, 24]], c); },
        (c) => { trunk(9, 46, '#7d5236'); crown([[0, -58, 23], [-9, -82, 21], [10, -92, 22], [-6, -112, 20], [7, -126, 18], [0, -146, 15], [1, -160, 9]], tone(c, -.12)); },
        (c) => { trunk(11, 70, '#9a6a48'); crown([[-26, -86, 28], [26, -84, 28], [0, -112, 32]], tone(c, .12)); for (const [x, y] of [[-30, -80], [-8, -104], [20, -92], [34, -74], [4, -72], [8, -126]]) { ell(x, y, 6); fill(orb('#f0443a', x, y, 6)); line(1.5, '#8c1f1c'); } }],
    1: [(c) => palm(c, 1), (c) => palm(c, -.7),
        () => { seg(0, 4, 8, -118); line(8, '#7a6a5a'); line(4, '#f6efe2'); at(8, -116, .12, () => { g.beginPath(); g.moveTo(-70, 6); g.quadraticCurveTo(-52, -44, 0, -48); g.quadraticCurveTo(52, -44, 70, 6); for (let i = 3; i >= -3; i--) g.quadraticCurveTo(i * 20 + 4, -6, i * 20 - 10, 6); g.closePath(); fill(vol('#ff5f6e', -48, 6)); g.save(); g.clip(); for (const x of [-44, 0, 44]) { poly(0, -50, x - 12, 10, x + 12, 10); fill('#fff8ec'); } g.restore(); line(3.5, '#8f2634'); }); ell(44, -2, 34, 7); fill('#5fc3ef'); line(3, '#2a7ba8'); }],
    2: [(c) => { trunk(13, 80, '#7a4a2e'); crown([[-34, -88, 30], [32, -92, 31], [-14, -122, 33], [22, -130, 27], [0, -94, 36]], c); },
        (c) => { trunk(11, 74, '#6e4028'); crown([[-26, -84, 28], [28, -86, 27], [0, -116, 32], [-4, -144, 20]], '#d9402e'); },
        () => { trunk(8, 78, '#e8e0d4'); for (const y of [-18, -36, -58]) { seg(-4, y, 3, y - 1); line(3, '#5a4a44'); } crown([[-20, -92, 24], [20, -96, 24], [0, -122, 27]], '#f7bd34'); }],
    3: [(c) => fir(c, 1, true), (c) => fir(tone(c, -.15), .78, true),
        () => { for (const [y, r] of [[-26, 30], [-68, 22], [-100, 16]]) { ell(0, y, r); fill(orb('#eaf3ff', 0, y, r)); line(3, '#8fb0d6'); } for (const x of [-5, 5]) { ell(x, -104, 2.4); fill(INK); } poly(0, -99, 20, -95, 0, -93); fill('#ff8a3c'); rr(-19, -86, 38, 8, 4); fill('#e8384f'); rr(8, -84, 9, 22, 4); fill('#c92a40'); rr(-18, -120, 36, 6, 3); fill('#33405e'); rr(-12, -142, 24, 24, 3); fill(vol('#42527a', -142, -118)); for (const y of [-62, -74]) { ell(2, y, 2.6); fill(INK); } seg(-20, -70, -42, -88); line(4, '#7a5238'); seg(20, -70, 42, -84); line(4, '#7a5238'); }],
    4: [(c) => cactus(c, 1), (c) => cactus(tone(c, -.08), .72),
        () => { poly(-70, 4, -58, -60, -34, -92, 22, -98, 46, -66, 62, -40, 70, 4); fill(vol('#d97a4c', -98, 4)); line(3.5, '#7c3a22'); poly(-34, -92, 22, -98, 30, -78, -20, -74); fill('#f5b183'); for (const y of [-56, -34, -14]) { seg(-58, y, 56, y + 3); line(3, 'rgba(110,44,24,.35)'); } }],
    5: [() => lolly('#ff5f93', 40), () => lolly('#5fc8ff', 33),
        () => { g.beginPath(); g.moveTo(0, 4); g.lineTo(0, -104); g.arc(24, -104, 24, Math.PI, 0); g.lineTo(48, -88); line(24, '#a83358'); line(17, '#ffffff'); g.setLineDash([13, 13]); g.lineCap = 'butt'; line(17, '#f04a6c'); g.setLineDash([]); g.lineCap = 'round'; g.beginPath(); g.moveTo(-5, 4); g.lineTo(-5, -104); line(3, 'rgba(255,255,255,.6)'); }],
    6: [(c) => fir(c, 1, false), (c) => fir(tone(c, -.2), .8, false),
        () => { for (const [x, h, r, c] of [[-26, 46, 26, '#4fd8e8'], [22, 78, 36, '#b06bff'], [48, 30, 18, '#ff7ad0']]) { glow(x, -h - 8, r * 2, c, .75); g.beginPath(); g.moveTo(x - r * .2, 4); g.lineTo(x - r * .16, -h); g.lineTo(x + r * .16, -h); g.lineTo(x + r * .2, 4); g.closePath(); fill(cyl('#cfd3ff', x - r * .2, x + r * .2)); g.beginPath(); g.moveTo(x - r, -h + 3); g.bezierCurveTo(x - r * .9, -h - r * 1.2, x + r * .9, -h - r * 1.2, x + r, -h + 3); g.quadraticCurveTo(x, -h - 6, x - r, -h + 3); g.closePath(); fill(vol(c, -h - r, -h + 4)); line(3, tone(c, -.55)); for (const [a, b, q] of [[-.4, -.35, .14], [.2, -.55, .17], [.55, -.2, .1]]) { ell(x + a * r, -h + b * r, q * r); fill('rgba(255,255,255,.75)'); } } }],
    7: [(c) => { trunk(17, 112, '#6a4a34'); for (const [x, h] of [[-38, 96], [-14, 70], [30, 88], [44, 60]]) { g.beginPath(); g.moveTo(x, -118); g.quadraticCurveTo(x + 8, -118 + h * .5, x - 3, -118 + h); line(3.5, '#2a6a34'); for (let i = 1; i < 5; i++) { ell(x + 4 - i * 1.2, -118 + h * i / 5, 4, 2.6, .6); fill('#5cc24a'); } } crown([[-46, -124, 28], [44, -122, 30], [-20, -148, 34], [24, -154, 32], [0, -122, 34]], c); for (const [x, y] of [[-30, -132], [12, -140], [38, -116]]) { for (let i = 0; i < 5; i++) { ell(x + Math.cos(i * 1.257) * 5, y + Math.sin(i * 1.257) * 5, 4); fill('#ff5f93'); } ell(x, y, 2.6); fill('#ffe06a'); } },
        (c) => { for (const [x, y, r, a, q] of [[-46, -62, 34, -.7, -.16], [48, -70, 33, .65, -.12], [-20, -104, 36, -.28, 0], [26, -118, 34, .3, .06], [4, -58, 38, .05, .12]]) { g.beginPath(); g.moveTo(0, 4); g.quadraticCurveTo(x * .2, y * .5, x * .8, y + r * .5); line(7, tone(c, -.55)); line(3.5, tone(c, -.15)); at(x, y, a, () => { // feuilles de monstera
            const k = tone(c, q), leafy = () => { g.beginPath(); g.moveTo(0, r * .72); g.bezierCurveTo(-r * 1.35, r * .95, -r * 1.25, -r * .55, 0, -r * 1.1); g.bezierCurveTo(r * 1.25, -r * .55, r * 1.35, r * .95, 0, r * .72); g.closePath(); };
            leafy(); fill(vol(k, -r * 1.1, r, .28, -.28)); g.save(); leafy(); g.clip(); for (const s of [-1, 1]) for (const z of [-.42, -.02, .4]) { poly(s * r * 1.3, r * (z + .12), s * r * .52, r * (z + .2), s * r * 1.3, r * (z + .34)); fill(tone(c, -.55)); seg(0, r * (z + .3), s * r * .7, r * z); line(1.8, alpha(tone(c, .5), .7)); } g.restore(); leafy(); line(3, tone(c, -.55)); seg(0, r * .72, 0, -r * .95); line(2.6, tone(c, .45)); }); } },
        () => { rr(-34, -18, 68, 24, 4); fill(vol('#8f9a86', -18, 6)); line(3.5, '#47523f'); rr(-26, -96, 52, 80, 7); fill(cyl('#a6b29a', -26, 26)); line(3.5, '#47523f'); for (const s of [-1, 1]) { rr(s * 11 - 7, -78, 14, 11, 3); fill('#3c463a'); glow(s * 11, -72, 12, '#8dffb5', .7); ell(s * 11, -72, 2.6); fill('#d8ffe4'); } poly(-5, -66, 5, -66, 8, -50, -8, -50); fill('#8a967e'); line(2.5, '#47523f'); rr(-15, -42, 30, 13, 3); fill('#3c463a'); for (let i = 0; i < 4; i++) { rr(-13 + i * 7, -42, 5, 6, 1); fill('#e2e8d6'); } rr(-32, -110, 64, 18, 5); fill(vol('#b7c2aa', -110, -92)); line(3.5, '#47523f'); for (const [x, y, w] of [[-20, -108, 16], [14, -104, 12], [-22, -20, 14]]) { ell(x, y, w, 5); fill('#5cae4a'); } }],
    8: [(c) => { rr(-24, -20, 48, 26, 5); fill(vol('#8f9ab8', -20, 6)); line(3.5, '#39405e'); trunk(9, 84, '#6e5040'); crown([[-22, -88, 24], [22, -90, 24], [0, -114, 28], [0, -88, 24]], c); for (let i = 0; i < 9; i++) { const x = -30 + hh(i, 2) * 60, y = -72 - hh(i, 3) * 60; glow(x, y, 9, '#ffe9a8', .9); ell(x, y, 1.9); fill('#fffbe0'); } },
        () => { rr(-9, -8, 18, 14, 4); fill(vol('#4a5275', -8, 6)); line(3, '#171a35'); seg(0, -6, 0, -150); line(10, '#171a35'); line(5, '#65709c'); g.beginPath(); g.moveTo(0, -148); g.quadraticCurveTo(0, -172, 30, -170); line(9, '#171a35'); line(4.5, '#65709c'); g.globalAlpha = .34; poly(22, -158, 50, -158, 92, 4, -14, 4); fill(grad('lamp', () => main.createLinearGradient(0, -158, 0, 4), () => [[0, 'rgba(255,232,160,.9)'], [1, 'rgba(255,232,160,0)']])); g.globalAlpha = 1; glow(36, -160, 50, '#ffe29a', .95); rr(20, -172, 32, 13, 6); fill('#39405e'); line(3, '#171a35'); rr(24, -161, 24, 5, 2); fill('#fff6cf'); },
        () => { for (const x of [-34, 34]) { seg(x, 4, x, -74); line(9, '#171a35'); line(4.5, '#65709c'); } rr(-66, -146, 132, 78, 8); fill('#1c1c44'); line(4.5, '#ff4fa0'); glow(0, -108, 76, '#ff4fa0', .4); rr(-58, -138, 116, 62, 5); line(2, '#7fe8ff'); g.fillStyle = '#ffe06a'; paw(-30, -108, 22); text('PUP', 24, -116, 25, '#7fe8ff', 0); text('HOTEL', 24, -94, 13, '#ff9fd0', 0); }],
    9: [() => { g.beginPath(); g.moveTo(-12, 4); g.quadraticCurveTo(-4, -50, -8, -118); g.lineTo(2, -116); g.quadraticCurveTo(4, -50, 12, 4); g.closePath(); fill(cyl('#4a3038', -10, 10)); line(3.5, '#1c0f16'); for (const q of [[-4, -62, -34, -96, -38, -122], [0, -78, 30, -108, 28, -134], [-5, -100, -18, -132], [2, -48, 26, -62, 40, -84]]) { seg(...q); line(9, '#1c0f16'); seg(...q); line(4.5, '#5a3c44'); } for (const [x, y] of [[-38, -122], [28, -134], [40, -84], [-18, -132]]) { glow(x, y, 16, '#ff8a2e', .9); ell(x, y, 2.6); fill('#ffe06a'); } },
        () => { poly(-46, 4, -34, -58, -16, -82, -4, -132, 14, -98, 20, -66, 38, -42, 48, 4); fill(vol('#5c3a46', -132, 4, .2, -.35)); line(3.5, '#1c0f16'); for (const q of [[-2, -118, -8, -88, 4, -62, -6, -30, 4, 0], [4, -62, 22, -44, 24, -20], [-8, -88, -22, -66]]) { seg(...q); line(6, '#e0452a'); seg(...q); line(2.6, '#ffd75e'); } glow(0, -60, 66, '#ff6a2a', .4); },
        () => { for (const [x, w, h, a] of [[-24, 13, 72, -.24], [24, 15, 88, .2], [0, 17, 116, 0]]) at(x, 4, a, () => { poly(-w, 0, -w * .9, -h * .7, 0, -h, w * .9, -h * .66, w, 0); fill(vol('#3f3566', -h, 0, .35, -.35)); line(3.5, '#120b22'); poly(-w * .9, -h * .7, 0, -h, -w * .1, 0, -w, 0); fill('rgba(190,150,255,.26)'); seg(-w * .1, -h * .94, -w * .1, 0); line(2, 'rgba(220,200,255,.5)'); }); }],
    10: [() => { for (const [x, h, k, c] of [[-22, 118, 1, '#3fa05a'], [2, 158, -1, '#4fb868'], [24, 104, 1, '#37905a']]) { g.beginPath(); g.moveTo(x - 6, 4); for (let i = 1; i <= 8; i++) g.lineTo(x + Math.sin(i * .9) * 9 * k - 7 + i * .6, -h * i / 8); for (let i = 8; i >= 1; i--) g.lineTo(x + Math.sin(i * .9) * 9 * k + 7 - i * .6, -h * i / 8); g.lineTo(x + 6, 4); g.closePath(); fill(vol(c, -h, 4, .3, -.35)); line(3, tone(c, -.55)); for (let i = 1; i < 8; i++) { const y = -h * i / 8, u = x + Math.sin(i * .9) * 9 * k, s = i % 2 ? 1 : -1; g.beginPath(); g.moveTo(u, y); g.quadraticCurveTo(u + s * 16, y - 16, u + s * 24, y - 6); g.quadraticCurveTo(u + s * 12, y + 2, u, y); g.closePath(); fill(tone(c, .12)); line(2, tone(c, -.55)); } } },
        (c) => { const b = (x, y, a, l, w) => { const X = x + Math.cos(a) * l, Y = y + Math.sin(a) * l; arms.push([x, y, X, Y, w]); if (w > 8) { b(X, Y, a - .5, l * .74, w * .72); b(X, Y, a + .46, l * .7, w * .72); } }, arms = []; b(0, 4, -1.57, 42, 22); b(-4, -20, -2.4, 34, 14); b(4, -14, -.75, 32, 14); for (const o of [7, 0]) for (const [x, y, X, Y, w] of arms) { seg(x, y, X, Y); line(w + o, o ? tone(c, -.5) : c); } for (const [, , X, Y, w] of arms) { ell(X - w * .15, Y - w * .1, w * .24); fill(tone(c, .5)); } },
        () => { ell(-30, -22, 36, 30); fill(orb('#ff9fc8', -30, -22, 34)); line(3.5, '#9a3a6a'); for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(-30, -22, 6 + i * 6, i, i + 2.6); line(2.6, 'rgba(154,58,106,.6)'); } ell(28, -16, 26, 22); fill(orb('#ffd04a', 28, -16, 25)); line(3.5, '#9a6a14'); for (let i = 0; i < 9; i++) { ell(14 + hh(i, 3) * 28, -28 + hh(i, 4) * 22, 2.6); fill('rgba(154,106,20,.6)'); } g.beginPath(); g.moveTo(-2, -40); for (const x of [-6, 4, 14]) { g.moveTo(x, -34); g.quadraticCurveTo(x - 10 + x, -66, x * 1.8, -84); } line(8, '#5a2f8a'); line(4.5, '#b07bff'); }],
    11: [() => { for (const s of [-1, 1]) { seg(s * 14, -34, s * 34, 2); line(7, '#2a2d4a'); line(3.5, '#c9d0e6'); ell(s * 35, 3, 9, 4); fill('#c9d0e6'); line(2.5, '#2a2d4a'); } poly(-26, -34, -20, -58, 20, -58, 26, -34); fill(cyl('#ffc93c', -24, 24)); line(3.5, '#5a3a14'); rr(-24, -100, 48, 44, 12); fill(cyl('#eef1fa', -24, 24)); line(3.5, '#2a2d4a'); ell(0, -80, 12); fill(orb('#4fb4ff', 0, -80, 12)); line(3.5, '#2a2d4a'); seg(14, -98, 26, -124); line(3.5, '#2a2d4a'); glow(27, -126, 14, '#ff5f7e', .9); ell(27, -126, 4); fill('#ff5f7e'); poly(-9, -34, 9, -34, 14, -20, -14, -20); fill('#65709c'); line(3, '#2a2d4a'); },
        () => { seg(-26, 4, 0, -44, 26, 4); line(8, '#2a2d4a'); seg(-26, 4, 0, -44, 26, 4); line(4, '#aeb6d2'); seg(0, -44, 0, 2); line(4, '#aeb6d2'); at(2, -78, -.6, () => { g.beginPath(); g.moveTo(-46, -8); g.quadraticCurveTo(0, 44, 46, -8); g.closePath(); fill(vol('#f4f6fc', -8, 20, .1, -.35)); line(3.5, '#2a2d4a'); ell(0, -8, 46, 9); fill('#b9c1dc'); line(3, '#2a2d4a'); seg(0, -6, 0, -40); line(3.5, '#2a2d4a'); ell(0, -42, 6); fill(orb('#ff7a3c', 0, -42, 6)); line(2.5, '#2a2d4a'); }); },
        (c) => { glow(0, -50, 100, c, .45); for (const [x, w, h, a, q] of [[-26, 12, 60, -.34, '#8f9bff'], [26, 13, 70, .3, c], [0, 17, 112, .02, '#b48bff']]) at(x, 4, a, () => { poly(-w, 0, -w, -h * .72, 0, -h, w, -h * .7, w, 0); fill(vol(q, -h, 0, .5, -.3)); line(3.5, tone(q, -.55)); poly(-w, 0, -w, -h * .72, 0, -h, -w * .15, 0); fill('rgba(255,255,255,.35)'); }); }],
};
function palm(c, k) {
    g.scale(k, Math.abs(k));
    g.beginPath(); g.moveTo(-10, 4); g.quadraticCurveTo(-4, -80, 20, -140); g.lineTo(32, -136); g.quadraticCurveTo(14, -70, 12, 4); g.closePath(); fill(cyl('#c08a52', -6, 24)); line(3.5, '#5f3c1f');
    for (let i = 0; i < 8; i++) { const t = i / 8, x = -8 + t * t * 30; seg(x + 1, -8 - i * 16, x + 15, -10 - i * 16); line(2.5, 'rgba(95,60,31,.5)'); }
    for (const a of [-3.1, -2.5, .35, -1.9, -.15, -1.1, -.6]) at(27, -140, a, () => { g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(36, -24, 80, 12); for (let i = 5; i > 0; i--) g.lineTo(i * 14 - 4, 4 + (i % 2) * 9); g.closePath(); fill(vol(tone(c, a < -1.5 ? -.15 : 0), -14, 12)); line(3, tone(c, -.55)); g.beginPath(); g.moveTo(4, -1); g.quadraticCurveTo(38, -15, 72, 7); line(2, tone(c, .35)); });
    for (const [x, y] of [[19, -132], [32, -130], [26, -124]]) { ell(x, y, 7); fill(orb('#8a5630', x, y, 7)); line(2, '#3f2410'); }
}
function fir(c, k, snow) {
    g.scale(k, k);
    trunk(10, 34, '#6e4c36');
    [[60, -22, 58], [49, -60, 54], [37, -98, 50], [24, -132, 42]].forEach(([w, y, h]) => {
        const f = (o) => { g.beginPath(); g.moveTo(0, y - h - o); g.quadraticCurveTo(w * .3, y - h * .45, w + o, y + o * .5); for (let i = 3; i >= -3; i--) g.lineTo(i * w / 3.6, y + (i % 2 ? 8 : -2)); g.lineTo(-w - o, y + o * .5); g.quadraticCurveTo(-w * .3, y - h * .45, 0, y - h - o); g.closePath(); };
        f(0); fill(cyl(c, -w, w)); line(3.5, tone(c, -.5));
        if (snow) { g.beginPath(); g.moveTo(0, y - h); g.quadraticCurveTo(w * .22, y - h * .5, w * .6, y - h * .24); g.lineTo(w * .3, y - h * .34); g.lineTo(w * .12, y - h * .16); g.lineTo(-w * .12, y - h * .36); g.lineTo(-w * .36, y - h * .18); g.lineTo(-w * .6, y - h * .24); g.quadraticCurveTo(-w * .22, y - h * .5, 0, y - h); g.closePath(); fill('#ffffff'); } else { g.beginPath(); g.moveTo(3, y - h + 5); g.quadraticCurveTo(w * .3, y - h * .42, w * .86, y - 5); line(2.5, 'rgba(150,235,255,.5)'); }
    });
}
function cactus(c, k) {
    g.scale(k, k);
    for (const o of [1, 0]) {
        const w = (a) => (o ? line(a + 7, tone(c, -.55)) : line(a, c));
        seg(0, 0, 0, -118); w(30); g.beginPath(); g.moveTo(0, -42); g.quadraticCurveTo(40, -40, 38, -80); w(19); g.beginPath(); g.moveTo(0, -60); g.quadraticCurveTo(-38, -60, -36, -96); w(19);
    }
    for (const [x, a, b] of [[-8, 0, -118], [8, 0, -118], [34, -50, -80], [-32, -68, -96]]) { seg(x, a, x, b); line(3, tone(c, x < 0 && x > -10 ? .35 : -.2)); }
    for (const [x, y, r] of [[0, -136, 11], [38, -94, 8], [-36, -110, 8]]) { for (let i = 0; i < 5; i++) { ell(x + Math.cos(i * 1.257) * r * .6, y + Math.sin(i * 1.257) * r * .6, r * .46); fill('#ff7fb5'); } ell(x, y, r * .35); fill('#ffe06a'); }
}
function lolly(c, r) {
    seg(0, 4, 0, -100); line(13, '#b7a3bd'); line(8, '#ffffff'); ell(0, -100 - r * .6, r); fill(orb(c, 0, -100 - r * .6, r));
    g.save(); ell(0, -100 - r * .6, r); g.clip(); g.beginPath(); for (let i = 0; i < 52; i++) { const a = i * .34, q = i * r / 48; g.lineTo(Math.cos(a) * q, -100 - r * .6 + Math.sin(a) * q); } line(7, 'rgba(255,255,255,.92)'); ell(-r * .35, -100 - r, r * .34, r * .2, -.6); fill('rgba(255,255,255,.5)'); g.restore();
    ell(0, -100 - r * .6, r); line(4, tone(c, -.5)); for (const s of [-1, 1]) { poly(0, -92, s * 19, -102, s * 17, -82); fill('#ffd166'); line(2.5, '#a8741a'); }
}

// Petits éléments posés au sol, deux par monde.
const PROPS = {
    0: [(c) => crown([[-22, -12, 15], [20, -13, 16], [0, -20, 18]], c, 3), () => { for (const x of [-38, 0, 38]) { poly(x - 6, 4, x - 6, -34, x, -42, x + 6, -34, x + 6, 4); fill(vol('#f2e6d2', -42, 4)); line(3, '#8c7458'); } for (const y of [-27, -11]) { rr(-50, y, 100, 7, 3); fill('#fff7e8'); line(2.5, '#8c7458'); } }],
    1: [() => { poly(-34, 4, -28, -24, 28, -24, 34, 4); fill(vol('#f5cf7c', -24, 4)); line(3, '#a87a35'); for (const x of [-20, 0, 20]) { poly(x - 9, -22, x - 7, -40 - (x ? 0 : 12), x + 7, -40 - (x ? 0 : 12), x + 9, -22); fill(vol('#ffdf96', -52, -22)); line(3, '#a87a35'); } seg(0, -52, 0, -70); line(2.5, '#7a5a3a'); poly(1, -70, 17, -64, 1, -58); fill('#ff5f6e'); }, () => { at(0, -10, .3, () => { star(0, 0, 18, 5, .5); fill(orb('#ff9460', 0, 0, 18)); line(3, '#a84a20'); for (let i = 0; i < 5; i++) { const a = i * 1.257 - 1.57; ell(Math.cos(a) * 8, Math.sin(a) * 8, 1.6); fill('#ffe0c4'); } }); }],
    2: [() => { for (const x of [-11, 11, 0]) { ell(x, -14, 14, 16); fill(orb('#ff8f2e', x, -14, 16)); line(3, '#a34a10'); } g.beginPath(); g.moveTo(0, -29); g.quadraticCurveTo(2, -40, 10, -41); line(5, '#5a7a2e'); }, () => { for (let i = 0; i < 13; i++) at(-30 + i * 5, -4 - Math.sin(i / 12 * 3.14) * 13 + (i % 3) * 3, i * 1.7, () => { ell(0, 0, 8, 4.5); fill(['#f07a32', '#ffc13d', '#d1402a'][i % 3]); line(1.5, 'rgba(90,30,10,.55)'); }); }],
    3: [() => { g.beginPath(); g.moveTo(-46, 4); g.quadraticCurveTo(-34, -24, -6, -22); g.quadraticCurveTo(24, -34, 46, 4); g.closePath(); fill(vol('#f4f9ff', -30, 4)); line(3, '#a3c1e2'); }, () => { for (const [x, w, h, a] of [[-16, 11, 40, -.22], [14, 12, 54, .14], [0, 9, 30, 0]]) at(x, 4, a, () => { poly(-w, 0, -w * .8, -h * .7, 0, -h, w * .8, -h * .66, w, 0); fill(vol('#9fdcff', -h, 0)); line(3, '#4a86ba'); seg(-w * .3, -h * .2, -w * .2, -h * .66); line(3, '#ffffff'); }); }],
    4: [() => { for (const [x, r] of [[-18, 18], [16, 22], [0, 13]]) { poly(x - r, 4, x - r * .8, -r * .8, x - r * .1, -r * 1.15, x + r * .75, -r * .7, x + r, 4); fill(vol('#cf7a52', -r * 1.1, 4)); line(3, '#7c3a22'); } }, () => { ell(0, -18, 21); line(3, '#8a5a34'); for (let i = 0; i < 9; i++) { ell(0, -18, 21, 5 + i * 2, i * .7); line(2, i % 2 ? '#c99357' : '#a6713c'); } }],
    5: [() => { poly(-22, -22, 22, -22, 15, 4, -15, 4); fill(cyl('#ffb04a', -22, 22)); line(3, '#9c5c18'); for (const x of [-10, 0, 10]) { seg(x, -20, x * .8, 2); line(2, 'rgba(156,92,24,.6)'); } for (const [y, w] of [[-26, 25], [-38, 18], [-48, 10]]) { ell(0, y, w, 9); fill(vol('#fff0f7', y - 9, y + 9)); line(3, '#c46a9a'); } ell(0, -59, 6); fill(orb('#f0443a', 0, -59, 6)); line(2, '#8c1f1c'); }, () => { for (const [x, c] of [[-25, '#5fc8ff'], [0, '#ff5f93'], [24, '#8dde5a']]) { ell(x, -10, 14, 15); fill(orb(c, x, -10, 15)); line(3, tone(c, -.5)); ell(x - 4, -17, 4, 2.5, -.5); fill('rgba(255,255,255,.8)'); } }],
    6: [() => { seg(0, 4, 0, -66); line(9, '#171a3c'); line(4, '#59609c'); seg(0, -62, 18, -68); line(7, '#171a3c'); glow(20, -50, 46, '#ffd27a', .9); rr(11, -62, 18, 22, 5); fill(vol('#ffe9a8', -62, -40)); line(3, '#171a3c'); }, (c) => { crown([[-20, -12, 14], [18, -13, 15], [0, -19, 17]], tone(c, -.2), 3); for (const [x, y] of [[-20, -18], [4, -26], [18, -12], [-4, -10]]) { glow(x, y, 12, '#9ff0ff', .8); ell(x, y, 2.4); fill('#e6fdff'); } }],
    7: [(c) => { crown([[-24, -12, 15], [22, -13, 16], [0, -22, 19]], tone(c, -.08), 3); for (const [x, y, q] of [[-16, -20, '#ffb53d'], [10, -28, '#ff5f93'], [24, -14, '#ffffff']]) { for (let i = 0; i < 5; i++) { ell(x + Math.cos(i * 1.257) * 4.5, y + Math.sin(i * 1.257) * 4.5, 3.6); fill(q); } ell(x, y, 2.2); fill('#ffe06a'); } }, () => { at(0, 0, .12, () => { rr(-13, -54, 26, 60, 4); fill(cyl('#a6b29a', -13, 13)); line(3, '#47523f'); rr(-18, -62, 36, 12, 3); fill('#b7c2aa'); line(3, '#47523f'); for (const y of [-40, -24]) { seg(-8, y, 8, y); line(2.5, '#6a765e'); } ell(-8, -60, 10, 4); fill('#5cae4a'); }); poly(20, 4, 24, -14, 42, -16, 48, 4); fill(vol('#a6b29a', -16, 4)); line(3, '#47523f'); }],
    8: [() => { rr(-15, -42, 30, 46, 5); fill(cyl('#ff5f7e', -15, 15)); line(3, '#4a1428'); rr(-10, -35, 20, 9, 2); fill('#4a1428'); rr(-19, -48, 38, 9, 4); fill('#ff8fa6'); line(3, '#4a1428'); rr(22, -22, 22, 26, 3); fill(vol('#c99a5c', -22, 4)); line(3, '#5a3a1c'); seg(22, -9, 44, -9); line(2, '#5a3a1c'); }, () => { poly(-40, 4, -34, -24, 34, -24, 40, 4); fill(vol('#ffc93c', -24, 4)); line(3.5, '#171a35'); g.save(); g.clip(); for (let x = -60; x < 60; x += 22) { poly(x, 6, x + 11, 6, x + 23, -26, x + 12, -26); fill('#2b2b4a'); } g.restore(); for (const x of [-26, 26]) { glow(x, -32, 22, '#ff8a3c', .9); ell(x, -31, 7); fill(orb('#ff9b45', x, -31, 7)); line(2.5, '#171a35'); } }],
    9: [() => { for (const [x, r] of [[-20, 18], [16, 24], [0, 14]]) { poly(x - r, 4, x - r * .8, -r * .8, x - r * .1, -r * 1.15, x + r * .75, -r * .7, x + r, 4); fill(vol('#5c3f48', -r * 1.1, 4, .2, -.35)); line(3, '#1c0f16'); } seg(8, -18, 14, -8, 10, 2); line(4, '#e0452a'); seg(8, -18, 14, -8, 10, 2); line(1.8, '#ffd75e'); }, () => { ell(0, 0, 40, 8); fill('#1c0f16'); ell(0, -1, 34, 6); fill(vol('#ff7a2e', -7, 5, .5, -.2)); glow(0, -4, 46, '#ff7a2e', .7); for (const [x, r] of [[-14, 5], [8, 7]]) { ell(x, -5, r, r * .8); fill('#ffd75e'); } }],
    10: [() => { at(0, -14, 0, () => { g.beginPath(); g.moveTo(0, 14); for (let i = -4; i <= 4; i++) g.quadraticCurveTo(i * 8 - 4, -32 + i * i * .9, i * 8 + 1, -20 + i * i * 1.3); g.closePath(); fill(vol('#ffb7d5', -30, 14)); line(3, '#a8487a'); for (let i = -3; i <= 3; i++) { seg(0, 12, i * 8, -20 + i * i * 1.4); line(2, 'rgba(168,72,122,.55)'); } }); }, () => { rr(-26, -26, 52, 30, 4); fill(vol('#a8663a', -26, 4)); line(3.5, '#4a2614'); g.beginPath(); g.moveTo(-28, -26); g.quadraticCurveTo(-26, -50, 0, -50); g.quadraticCurveTo(26, -50, 28, -26); g.closePath(); fill(vol('#c47c48', -50, -26)); line(3.5, '#4a2614'); for (const [x, y] of [[-14, -27], [-4, -30], [7, -28], [16, -26]]) { ell(x, y, 5.5); fill('#ffd04a'); line(1.8, '#a8741a'); } glow(0, -28, 34, '#ffe06a', .6); rr(-5, -24, 10, 11, 2); fill('#ffd04a'); line(2.5, '#4a2614'); }],
    11: [() => { ell(0, -2, 46, 10); fill('#8c92b0'); line(3, '#555a7c'); ell(0, -3, 36, 6.5); fill(vol('#5d6288', -10, 4, -.1, .25)); ell(-34, -8, 8, 5); fill('#c3c8dc'); ell(30, -8, 10, 6); fill('#d6daea'); }, () => { seg(0, 4, 0, -74); line(6, '#2a2d4a'); line(2.8, '#e8ecf8'); g.beginPath(); g.moveTo(2, -74); g.quadraticCurveTo(22, -80, 46, -72); g.lineTo(46, -46); g.quadraticCurveTo(22, -54, 2, -48); g.closePath(); fill(vol('#ff5f7e', -80, -46)); line(3, '#2a2d4a'); g.fillStyle = '#ffffff'; paw(23, -61, 11); }],
};

/* Silhouettes lointaines */
function alp(c, snow, v) {
    for (const [x, h, w] of [[-170, 150 + v * 24, 150], [165, 175 - v * 18, 165], [0, 262 - v * 22, 215]]) {
        poly(x - w, 0, x - w * .62, -h * .36, x - w * .44, -h * .46, x - w * .16, -h * .84, x, -h, x + w * .14, -h * .86, x + w * .34, -h * .55, x + w * .52, -h * .46, x + w, 0); fill(vol(tone(c, .14), -h, 0, .12, -.12));
        poly(x - w, 0, x - w * .62, -h * .36, x - w * .44, -h * .46, x - w * .16, -h * .84, x, -h, x - w * .04, -h * .76, x + w * .08, -h * .6, x - w * .08, -h * .42, x + w * .04, -h * .24, x - w * .1, 0); fill(alpha(tone(c, -.3), .38));
        poly(x + w * .34, -h * .55, x + w * .22, -h * .36, x + w * .34, -h * .2, x + w * .24, 0, x + w, 0, x + w * .52, -h * .46); fill(alpha(tone(c, -.2), .2));
        const q = snow ? .5 : .28;
        snowCap(x, -h, x + w * .14, -h * .86, x + w * q * .62, -h * (1 - q), x + w * q * .34, -h * (1 - q * .72), x + w * .03, -h * (1 - q * 1.16), x - w * .1, -h * (1 - q * .7), x - w * q * .58, -h * (1 - q * .96), x - w * .16, -h * .84);
        poly(x, -h, x - w * .04, -h * (1 - q * .5), x + w * .03, -h * (1 - q * 1.16), x - w * .1, -h * (1 - q * .7), x - w * q * .58, -h * (1 - q * .96), x - w * .16, -h * .84); fill('rgba(120,160,215,.38)');
    }
}
const FAR = {
    alp: (P, v) => alp(P.far, P.grass[0] === '#ffffff', v),
    hill: (P, v) => { for (const [x, h, w, k] of [[-150, 130 + v * 12, 230, 0], [170, 150 - v * 14, 240, 0], [10, 190, 260, .1]]) { g.beginPath(); g.moveTo(x - w, 0); g.bezierCurveTo(x - w * .5, -h * .4, x - w * .35, -h, x, -h); g.bezierCurveTo(x + w * .35, -h, x + w * .5, -h * .4, x + w, 0); g.closePath(); fill(vol(tone(P.far, k), -h, 0, .2, -.1)); for (let i = 0; i < 26; i++) { const t = -.8 + i / 16, y = -h * Math.max(0, 1 - t * t * 1.15); if (y > -12) continue; poly(x + t * w * .6 - 5, y + 10, x + t * w * .6, y - 9 - hh(i, v) * 8, x + t * w * .6 + 5, y + 10); fill(alpha(tone(P.far, -.22), .55)); } } },
    sea: (P, v) => { if (v === 1) return; const c = v ? '#5fae8e' : '#6db59a'; g.beginPath(); g.moveTo(-130, 0); g.bezierCurveTo(-100, -50, -60, -96 - v * 12, -16, -74); g.bezierCurveTo(10, -112 - v * 10, 60, -90, 84, -42); g.quadraticCurveTo(112, -20, 136, 0); g.closePath(); fill(vol(c, -112, 0, .25, -.12)); g.beginPath(); g.moveTo(-130, 0); g.bezierCurveTo(-100, -50, -60, -96 - v * 12, -16, -74); g.quadraticCurveTo(-30, -40, -8, 0); g.closePath(); fill('rgba(30,90,100,.2)'); rr(-146, -5, 296, 8, 4); fill('#f7e3ad'); },
    mesa: (P, v) => { for (const [x, h, w] of [[-165, 150 + v * 20, 92], [150, 120 + v * 26, 108], [0, 214 - v * 22, 104]]) { poly(x - w * 1.5, 0, x - w * 1.02, -h * .42, x - w * .86, -h * .5, x - w * .8, -h, x + w * .72, -h, x + w * .82, -h * .52, x + w * 1.04, -h * .42, x + w * 1.55, 0); fill(vol(P.far, -h, 0, .2, -.18)); for (const [a, k] of [[.96, .8], [.74, .82], [.6, .86]]) { poly(x - w * k, -h * a, x + w * k * .94, -h * a, x + w * k * .95, -h * (a - .07), x - w * k, -h * (a - .07)); fill(alpha(tone(P.far, -.28), .34)); } poly(x - w * 1.5, 0, x - w * 1.02, -h * .42, x - w * .86, -h * .5, x - w * .8, -h, x - w * .42, -h, x - w * .5, -h * .48, x - w * .3, 0); fill(alpha(tone(P.far, -.3), .3)); } },
    gum: (P, v) => { for (const [x, h, w, c] of [[-165, 130, 120, '#9fd0ff'], [160, 150 + v * 14, 130, '#c79bf5'], [0, 206 - v * 18, 150, '#f29ad0']]) { g.beginPath(); g.moveTo(x - w, 0); g.bezierCurveTo(x - w * .92, -h * 1.22, x + w * .92, -h * 1.22, x + w, 0); g.closePath(); fill(vol(c, -h, 0, .3, -.14)); g.beginPath(); g.moveTo(x - w * .7, -h * .58); g.bezierCurveTo(x - w * .5, -h * 1.12, x + w * .5, -h * 1.12, x + w * .7, -h * .58); for (let i = 3; i >= -3; i--) g.quadraticCurveTo(x + (i * .2 + .1) * w, -h * (i % 2 ? .3 : .42), x + i * .2 * w - w * .1, -h * .58); g.closePath(); fill('rgba(255,255,255,.78)'); for (let i = 0; i < 12; i++) { at(x + (hh(i, v) - .5) * w, -h * (.62 + hh(i, v + 3) * .26), hh(i, 7) * 6, () => { rr(-6, -2, 12, 4, 2); fill(['#ff5f93', '#ffd166', '#5fc8ff', '#7ee08a'][i % 4]); }); } } },
    crystal: (P, v) => { alp(P.far, false, v); for (const [x, h, w] of [[-92, 92, 18], [-70, 62, 14], [112, 110, 20], [136, 70, 14]]) { glow(x, -h * .5, h * .9, '#7fb6ff', .35); poly(x - w, 0, x - w, -h * .72, x, -h, x + w, -h * .7, x + w, 0); fill(vol('#8fa6ff', -h, 0, .4, -.3)); poly(x - w, 0, x - w, -h * .72, x, -h, x - w * .1, 0); fill('rgba(255,255,255,.22)'); } },
    jungle: (P, v) => { for (const [x, h, w, k] of [[-190, 150 + v * 16, 110, 0], [180, 178 - v * 20, 120, .06], [0, 226 - v * 16, 130, .12]]) { g.beginPath(); g.moveTo(x - w, 0); g.bezierCurveTo(x - w * .8, -h * .5, x - w * .7, -h, x - w * .2, -h); g.bezierCurveTo(x + w * .5, -h * 1.02, x + w * .72, -h * .6, x + w, 0); g.closePath(); fill(vol(tone(P.far, k), -h, 0, .24, -.12)); for (let i = 0; i < 20; i++) { const t = -.75 + i / 13, y = -h * (1 - t * t) * .96; ell(x + t * w * .8, y, 15, 10); fill(alpha(tone(P.far, i % 2 ? .18 : -.1), .6)); } if (x === 0) { const X = x + 26; g.beginPath(); g.moveTo(X - 7, -h * .8); g.lineTo(X + 8, -h * .8); g.lineTo(X + 13, 0); g.lineTo(X - 12, 0); g.closePath(); fill(vol('#e9fffb', -h * .8, 0, .1, -.08)); for (let i = 0; i < 3; i++) { seg(X - 4 + i * 4, -h * .78, X - 7 + i * 7, 0); line(1.6, 'rgba(120,200,215,.7)'); } ell(X, -2, 30, 9); fill('rgba(255,255,255,.75)'); } } },
    city: (P, v) => { for (let n = 0; n < 2; n++) for (let i = 0; i < 11; i++) { const w = 34 + hh(i, v + n * 5) * 30, x = -350 + i * 66 + n * 26, h = (n ? 70 : 120) + hh(i + 3, v + n) * (n ? 90 : 140), c = tone(P.far, n ? -.16 : .12); g.fillStyle = vol(c, -h, 0, .12, -.2); g.fillRect(x - w / 2, -h, w, h); const q = Math.floor(hh(i, v + 9) * 4); if (q === 0) { seg(x, -h, x, -h - 34); line(3, c); glow(x, -h - 35, 12, '#ff5f7e', .9); } else if (q === 1) { poly(x - w / 2, -h, x, -h - 22, x + w / 2, -h); fill(c); } else if (q === 2) { g.fillStyle = c; g.fillRect(x - w * .3, -h - 12, w * .6, 14); } for (let a = 0; a < Math.floor(w / 10) - 1; a++) for (let b = 0; b < Math.floor(h / 15) - 1; b++) if (hh(i * 13 + a, b * 7 + v + n) > .52) { g.fillStyle = hh(a + i, b) > .3 ? 'rgba(255,222,140,.9)' : 'rgba(150,225,255,.85)'; g.fillRect(x - w / 2 + 7 + a * 10, -h + 9 + b * 15, 5, 7); } } },
    volc: (P, v) => { for (const [x, h, w] of [[-195, 130 + v * 20, 140], [190, 150 - v * 12, 150], [0, 236 - v * 14, 200]]) { const r = w * .17; poly(x - w, 0, x - w * .5, -h * .48, x - r, -h, x + r, -h, x + w * .52, -h * .46, x + w, 0); fill(vol(P.far, -h, 0, .14, -.3)); poly(x - w, 0, x - w * .5, -h * .48, x - r, -h, x - r * .2, -h * .96, x - w * .18, -h * .5, x - w * .3, 0); fill(alpha(tone(P.far, -.4), .4)); if (x === 0 || v === 1) { glow(x, -h, 74, '#ff7a2e', .85); ell(x, -h, r, 7); fill('#ffb03d'); for (const q of [[-.5, -.96, -.8, -.7, -.5, -.46, -1.3, -.16], [.35, -.96, .7, -.66, .45, -.4, .95, -.1]]) { const z = q.map((a, i) => (i % 2 ? a * h : x + a * r * 1.4)); seg(...z); line(8, 'rgba(255,90,30,.5)'); seg(...z); line(3.6, '#ffc24a'); } } } },
    reef: (P, v) => { for (const [x, h, w, k] of [[-180, 120 + v * 24, 130, 0], [180, 150 - v * 20, 120, .06], [0, 196 - v * 18, 120, .1]]) { g.beginPath(); g.moveTo(x - w, 0); g.bezierCurveTo(x - w * .7, -h * .3, x - w * .5, -h * .9, x - w * .22, -h * .94); g.bezierCurveTo(x - w * .1, -h * 1.08, x + w * .2, -h * 1.04, x + w * .3, -h * .8); g.bezierCurveTo(x + w * .6, -h * .6, x + w * .6, -h * .2, x + w, 0); g.closePath(); fill(vol(tone(P.far, k), -h, 0, .22, -.2)); for (let i = 0; i < 7; i++) { const t = -.55 + i * .17, y = -h * (.94 - t * t * 1.5); seg(x + t * w, y + 6, x + t * w - 5, y - 18 - hh(i, v) * 14); line(5, tone(P.far, k + .1)); seg(x + t * w, y + 4, x + t * w + 9, y - 12 - hh(i, v + 2) * 12); line(4, tone(P.far, k + .1)); } } },
    moon: (P, v) => { for (const [x, h, w] of [[-190, 90 + v * 22, 150], [185, 118 - v * 12, 160], [0, 164 - v * 14, 180]]) { poly(x - w, 0, x - w * .62, -h * .5, x - w * .3, -h * .66, x - w * .08, -h, x + w * .16, -h * .82, x + w * .4, -h * .74, x + w * .66, -h * .34, x + w, 0); fill(vol(P.far, -h, 0, .2, -.2)); poly(x - w * .08, -h, x + w * .16, -h * .82, x + w * .4, -h * .74, x + w * .66, -h * .34, x + w, 0, x + w * .2, 0, x + w * .1, -h * .4); fill('rgba(18,20,50,.32)'); for (const [a, b, r] of [[-.4, -.28, 13], [-.1, -.5, 9], [-.62, -.16, 8]]) { ell(x + a * w, b * h, r, r * .5); fill('rgba(30,32,64,.3)'); } } },
};
// Repère unique de chaque monde, posé sur la colline du milieu.
const LAND = {
    0: () => { poly(-19, 4, -13, -74, 13, -74, 19, 4); fill(cyl('#fff4e2', -19, 19)); line(2.5, '#a08468'); poly(-17, -72, 0, -98, 17, -72); fill(vol('#e2574a', -98, -72)); line(2.5, '#8c2a20'); rr(-6, -18, 12, 22, 6); fill('#8a5a3a'); ell(0, -50, 5); fill('#7fc8f0'); },
    1: () => { poly(-15, 4, -10, -92, 10, -92, 15, 4); fill(cyl('#ffffff', -15, 15)); for (const y of [-24, -60]) { poly(-13.6, y + 16, -12.4, y, 12.4, y, 13.6, y + 16); fill('#f0564a'); } poly(-15, 4, -10, -92, 10, -92, 15, 4); line(2.5, '#8a6a5a'); glow(0, -102, 34, '#fff2a8', .8); rr(-8, -110, 16, 18, 3); fill('#ffe98a'); line(2.5, '#8a6a5a'); poly(-12, -110, 0, -124, 12, -110); fill('#d8433a'); line(2.5, '#8c2a20'); },
    2: () => { rr(-30, -40, 60, 44, 2); fill(cyl('#c9402e', -30, 30)); line(2.5, '#6a1c12'); poly(-38, -38, -22, -62, 0, -72, 22, -62, 38, -38); fill(vol('#8a4a34', -72, -38)); line(2.5, '#4f2416'); rr(-12, -24, 24, 28, 2); fill('#f6e6d0'); seg(-12, -24, 12, 4); line(3, '#c9402e'); seg(12, -24, -12, 4); line(3, '#c9402e'); },
    3: () => { rr(-28, -32, 56, 36, 2); fill(cyl('#a86d44', -28, 28)); line(2.5, '#5a3420'); for (const y of [-22, -12, -2]) { seg(-27, y, 27, y); line(2, 'rgba(70,38,20,.4)'); } poly(-38, -30, 0, -62, 38, -30); fill(vol('#ffffff', -62, -26)); line(2.5, '#8fb0d6'); glow(-11, -14, 22, '#ffd27a', .9); rr(-18, -21, 13, 13, 2); fill('#ffe08a'); line(2, '#5a3420'); rr(6, -22, 13, 26, 2); fill('#6e4128'); rr(14, -64, 10, 20, 2); fill('#8c6a5a'); },
    4: () => { g.beginPath(); g.moveTo(-56, 4); g.quadraticCurveTo(-54, -84, 0, -88); g.quadraticCurveTo(56, -84, 58, 4); g.lineTo(32, 4); g.quadraticCurveTo(30, -50, 0, -54); g.quadraticCurveTo(-28, -50, -30, 4); g.closePath(); fill(vol('#d8794c', -88, 4)); line(2.5, '#7c3a22'); g.beginPath(); g.moveTo(-48, -44); g.quadraticCurveTo(-36, -74, 0, -78); g.quadraticCurveTo(38, -74, 50, -42); line(5, 'rgba(255,205,160,.5)'); },
    5: () => { rr(-28, -38, 56, 42, 3); fill(cyl('#c98748', -28, 28)); line(2.5, '#6e4120'); poly(-38, -34, 0, -74, 38, -34); fill(vol('#fff3fa', -74, -34)); line(2.5, '#c46a9a'); for (let i = -3; i <= 3; i++) { ell(i * 11, -34, 5.5); fill(i % 2 ? '#ff5f93' : '#5fc8ff'); } rr(-8, -20, 16, 24, 8); fill('#ff8fbf'); line(2, '#ffffff'); for (const x of [-19, 19]) { ell(x, -20, 5); fill('#ffe98a'); line(2, '#ffffff'); } },
    7: () => { for (let i = 0; i < 5; i++) { const w = 56 - i * 10, y = 4 - i * 17; rr(-w, y - 17, w * 2, 18, 1); fill(vol('#a6b29a', y - 17, y, .15, -.2)); line(2, '#47523f'); } rr(-14, -96, 28, 16, 1); fill('#8f9a86'); line(2, '#47523f'); rr(-6, -92, 12, 12, 1); fill('#2c352a'); poly(-11, 4, -7, -80, 7, -80, 11, 4); fill('#c3cdb6'); line(2, '#47523f'); for (let y = -74; y < 2; y += 8) { seg(-9, y, 9, y); line(1.4, 'rgba(71,82,63,.6)'); } for (const [x, y] of [[-40, -12], [34, -30], [-20, -62], [46, 0]]) { ell(x, y, 11, 4.5); fill('#4fae4a'); } },
    8: () => { poly(-34, 4, 0, -62, 34, 4); line(6, '#1c1c44'); poly(-34, 4, 0, -62, 34, 4); line(3, '#b7a8ff'); ell(0, -62, 48); line(5, '#1c1c44'); ell(0, -62, 48); line(2.6, '#ff6fb5'); ell(0, -62, 40); line(1.8, '#7fe8ff'); },
    9: () => { poly(-60, 4, -34, -44, -15, -96, 15, -96, 36, -42, 62, 4); fill(vol('#6a3a48', -96, 4, .15, -.3)); line(2.5, '#1c0f16'); glow(0, -98, 46, '#ff8a2e', .95); ell(0, -96, 15, 5); fill('#ffd04a'); for (const q of [[-6, -94, -14, -64, -4, -40, -20, 0], [7, -94, 16, -58, 10, -34, 26, -2]]) { seg(...q); line(6, '#e0452a'); seg(...q); line(2.8, '#ffd75e'); } },
    10: () => { at(0, -6, -.14, () => { g.beginPath(); g.moveTo(-56, -34); g.lineTo(54, -30); g.quadraticCurveTo(46, 10, 20, 14); g.lineTo(-30, 14); g.quadraticCurveTo(-50, 6, -56, -34); g.closePath(); fill(vol('#8a5a3a', -34, 14, .1, -.35)); line(2.5, '#3a2014'); for (const y of [-20, -8]) { seg(-50, y, 48, y + 2); line(1.8, 'rgba(40,20,10,.5)'); } for (const x of [-30, -8, 14]) { ell(x, -13, 5); fill('#1c3a5a'); line(1.8, '#3a2014'); } seg(-8, -32, -14, -96); line(5, '#3a2014'); seg(-8, -32, -14, -96); line(2.4, '#a8744a'); seg(28, -30, 32, -70); line(4, '#3a2014'); poly(-12, -90, 18, -80, 12, -50, -9, -46); fill('rgba(226,240,244,.75)'); line(2, '#3a2014'); }); },
    11: () => { for (const s of [-1, 1]) { poly(s * 12, -30, s * 30, 4, s * 12, -4); fill('#ff5f7e'); line(2.5, '#2a2d4a'); } g.beginPath(); g.moveTo(-15, -6); g.quadraticCurveTo(-24, -70, 0, -116); g.quadraticCurveTo(24, -70, 15, -6); g.closePath(); fill(cyl('#f4f6fc', -18, 18)); line(2.5, '#2a2d4a'); g.beginPath(); g.moveTo(-11, -88); g.quadraticCurveTo(-6, -106, 0, -116); g.quadraticCurveTo(6, -106, 11, -88); g.closePath(); fill('#ff5f7e'); line(2.5, '#2a2d4a'); ell(0, -62, 8); fill(orb('#4fb4ff', 0, -62, 8)); line(2.5, '#2a2d4a'); poly(-9, -6, 9, -6, 13, 4, -13, 4); fill('#65709c'); line(2.5, '#2a2d4a'); },
    6: () => { for (const [x, w, h] of [[-30, 11, 62], [30, 11, 54], [0, 16, 92]]) { rr(x - w, -h, w * 2, h + 4, 1); fill(cyl('#2c346f', x - w, x + w)); poly(x - w - 4, -h, x, -h - w * 2.2, x + w + 4, -h); fill(vol('#5b4aa6', -h - w * 2.2, -h)); } rr(-32, -34, 64, 38, 1); fill('#262d62'); for (const [x, y] of [[-30, -46], [30, -40], [0, -70], [0, -46], [-14, -18], [14, -18]]) { glow(x, y, 15, '#ffcf6a', .9); rr(x - 3, y - 5, 6, 10, 3); fill('#ffe39a'); } },
};

// Cumulus : volumes éclairés par le haut, base ombrée de la couleur du ciel.
const PUFF = [
    [[-104, -34, 28], [-74, -56, 36], [-34, -82, 46], [16, -90, 50], [62, -66, 42], [100, -40, 28], [-50, -40, 36], [-4, -48, 46], [46, -40, 38]],
    [[-70, -30, 24], [-40, -52, 34], [4, -62, 40], [46, -44, 32], [74, -28, 20], [-10, -32, 32], [28, -30, 28]],
    [[-124, -28, 22], [-92, -44, 30], [-50, -62, 38], [-6, -54, 38], [40, -74, 44], [86, -50, 34], [122, -30, 22], [-66, -32, 30], [14, -36, 40], [66, -32, 32]],
];
const cloud = (v, c) => sprite('cloud' + v + c, 320, 160, () => {
    const P = PUFF[v], lo = mixCol(c, '#ffffff', .34), hi = '#ffffff', x0 = Math.min(...P.map((p) => p[0] - p[2] * .6)), x1 = Math.max(...P.map((p) => p[0] + p[2] * .6));
    for (const [x, y, r] of P) { ell(x, y, r); fill(hi); }
    rr(x0, -36, x1 - x0, 28, 14); fill(hi);
    g.globalCompositeOperation = 'source-atop';
    for (const [x, y, r] of P) { const q = g.createRadialGradient(x - r * .3, y - r * .4, r * .2, x, y, r * 1.08); q.addColorStop(0, hi); q.addColorStop(.62, hi); q.addColorStop(1, lo); ell(x, y, r); fill(q); }
    let q = g.createLinearGradient(0, -66, 0, -8); q.addColorStop(0, alpha(c, 0)); q.addColorStop(1, alpha(c, .82)); g.fillStyle = q; g.fillRect(-160, -66, 320, 66);
    for (const [x, y, r] of P) { g.beginPath(); g.arc(x, y, r * .86, 3.5, 4.9); line(r * .13, 'rgba(255,255,255,.75)'); }
    q = g.createRadialGradient(0, -20, 10, 0, -10, 120); q.addColorStop(0, alpha(hi, .35)); q.addColorStop(1, alpha(hi, 0)); g.fillStyle = q; g.fillRect(-160, -60, 320, 60);
});

// Petits arbres voilés de brume, pour boiser les collines.
const mini = (bi, v) => sprite(bi + 'mini' + v, 92, 100, () => {
    g.scale(.42, .42);
    TREES[bi][v](PAL[bi].leaf);
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = alpha(mixCol(PAL[bi].near, PAL[bi].haze, .35), .5);
    g.fillRect(-300, -400, 600, 500);
}, 1.6);

// Premier plan flou : dessiné en très basse définition puis agrandi.
const FRONT = {
    leaf: (c) => { for (let i = 0; i < 9; i++) at(-150 + i * 38, 10, -.9 + hh(i, 2) * 1.8, () => { const l = 70 + hh(i, 3) * 60; g.beginPath(); g.moveTo(-5, 0); g.quadraticCurveTo(-24, -l * .5, 0, -l); g.quadraticCurveTo(24, -l * .5, 5, 0); g.closePath(); fill(tone(c, -.35 + hh(i, 4) * .25)); }); },
    blade: (c) => { for (let i = 0; i < 46; i++) { const x = -165 + i * 7.3, h = 40 + hh(i, 5) * 66; poly(x - 6, 10, x + (hh(i, 6) - .5) * 44, -h, x + 6, 10); fill(tone(c, -.4 + hh(i, 7) * .3)); } },
    rock: (c) => { for (const [x, r] of [[-110, 62], [-30, 84], [70, 70], [140, 46]]) { poly(x - r, 12, x - r * .7, -r * .6, x - r * .1, -r * .9, x + r * .6, -r * .6, x + r, 12); fill(tone(c, -.3 - hh(x, 2) * .15)); } },
    ball: (c) => { for (const [x, r] of [[-120, 48], [-46, 66], [44, 56], [118, 42]]) { ell(x, 4, r); fill(tone(c, -.25 - hh(x, 3) * .15)); } },
};
const FRONT_OF = ['blade', 'blade', 'leaf', 'ball', 'rock', 'ball', 'blade', 'leaf', 'rock', 'rock', 'leaf', 'rock'];
const front = (bi) => sprite(bi + 'front', 560, 190, () => FRONT[FRONT_OF[bi]](bi === 10 ? '#2f9a78' : bi === 8 ? '#2a2650' : PAL[bi].grass[2]), .16);

// Vignette d’un monde pour le carnet : ciel, relief, colline, arbre et sol.
function scene(bi, w, h) {
    const P = PAL[bi], k = h / 190, q = g.createLinearGradient(0, 0, 0, h * .8);
    P.sky.forEach((c, i) => q.addColorStop([0, .34, .7, 1][i], c));
    g.fillStyle = q; g.fillRect(0, 0, w, h);
    if (P.night) for (let i = 0; i < 16; i++) { ell(hh(i, 1) * w, hh(i, 2) * h * .5, .6 + hh(i, 3)); fill('rgba(255,255,255,.85)'); }
    if (bi !== 10) { glow(w * .8, h * .22, h * .5, P.sun, .8); ell(w * .8, h * .22, h * .075); fill(P.night > .5 ? '#fff3d0' : P.core || '#ffffff'); }
    if (P.cl !== 0) { const c = cloud(1, mixCol(P.sky[1], '#ffffff', .4)); g.globalAlpha = .9 * (P.cl ?? 1); g.drawImage(c, w * .04, h * .06, c.w * k * .7, c.h * k * .7); g.globalAlpha = 1; }
    const hill = (y, A, c, s) => { g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 6) g.lineTo(x, y - Math.sin(x / w * 4 + s) * A); g.lineTo(w, h); g.closePath(); fill(c); };
    if (P.set !== 'sea') at(w * .36, h * .74, 0, () => { g.scale(k * .62, k * .62); FAR[P.set](P, 0); }); else { g.fillStyle = '#2fa9d8'; g.fillRect(0, h * .5, w, h * .3); }
    hill(h * .72, h * .05, P.mid, 1);
    at(w * .62, h * .7, 0, () => { g.scale(k * .62, k * .62); LAND[bi](); });
    hill(h * .8, h * .03, P.near, 3);
    at(w * .2, h * .87, 0, () => { g.scale(k * .52, k * .52); TREES[bi][0](P.leaf); });
    hill(h * .86, h * .008, P.soil[0], 0); hill(h * .86, h * .008, P.grass[2], 0); g.save(); g.translate(0, h * .05); hill(h * .86, h * .008, P.soil[0], 0); g.restore(); g.save(); g.translate(0, 0); g.beginPath(); g.rect(0, h * .84, w, h * .03); g.fillStyle = P.grass[1]; g.fill(); g.restore();
}

export {
    INK, fill, line, paint, at, ell, rr, poly, seg, star, heart, paw, glyph, hh, mixCol, alpha, tone, grad, vol, cyl, orb, text, vols, sprites,
    FXSET, TRAIL, SKIN, STAND, drawDog, drawChute, STRIKE, STRIKE_HALF, DRAW, SHADOW, PATCH_DRAW, drawCoin, wob,
    PAL, palette, sprite, put2, glow, TREES, PROPS, FAR, LAND, cloud, mini, front, scene,
};
