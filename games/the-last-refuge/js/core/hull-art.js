import { seededRandom } from './space-regions.js';
import { breakEdges, scatter, weather } from './surface-art.js';

// V15 hulls: the silhouette of ship-space collisions is untouched, everything inside it tells the category of
// the vessel and what happened to it. Sprites are cached by level of detail; engines and lamps stay live.
const TAU = Math.PI * 2, LODS = [64, 160, 360, 720, 1200], PAD = 1.22, CACHE_PIXELS = 8_000_000, cache = new Map();
let cachedPixels = 0, buildsLeft = 2;
export const beginHullFrame = () => { buildsLeft = 2; };
export const hullCacheStats = () => ({ sprites: cache.size, pixels: cachedPixels });

const LOOK = {
    starter: { tones: ['#d3dfde', '#7b959b', '#2d434d'], trim: '#3fb5b0', lamp: '#8df0ed' }, refuge: { tones: ['#dbe5e2', '#78959a', '#2a4049'], trim: '#3fbcc4', lamp: '#8df0ed' }, cinder: { tones: ['#b9a59a', '#6d5954', '#292024'], trim: '#f08a4a', lamp: '#ffb184' },
    civilian: { tones: ['#eceee6', '#a5b0ac', '#4a595c'], trim: '#4a86bf', lamp: '#ffe2a6' }, medium: { tones: ['#a9c0cc', '#51707f', '#1e303c'], trim: '#56aed8', lamp: '#83c9dc' }, cargo: { tones: ['#c9ab80', '#7f6748', '#352b21'], trim: '#e6a648', lamp: '#ffc98a' },
    science: { tones: ['#edf5ee', '#9db5ad', '#405652'], trim: '#4fc795', lamp: '#b9ffdf' }, military: { tones: ['#97928d', '#514f54', '#1d1e25'], trim: '#e0583f', lamp: '#ff9078' }, station: { tones: ['#c3bdda', '#6b648b', '#282542'], trim: '#ae9ce4', lamp: '#d9caff' }, antenna: { tones: ['#c9d3d6', '#728992', '#2a3d47'], trim: '#a99bea', lamp: '#d9caff' }
};
const lin = (c, x0, y0, x1, y1, ...stops) => { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; };
const rad = (c, x, y, r, ...stops) => { const g = c.createRadialGradient(x, y, 0, x, y, Math.max(.01, r)); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; };
const path = (c, p) => { c.beginPath(); p.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); };
const box = (c, x, y, w, h, r = 0) => { r = Math.max(0, Math.min(r, w / 2, h / 2)); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
const fill = (c, style, edge, width) => { c.fillStyle = style; c.fill(); if (edge) { c.strokeStyle = edge; c.lineWidth = width; c.lineJoin = 'round'; c.stroke(); } };
const line = (c, p, color, width) => { c.beginPath(); p.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.strokeStyle = color; c.lineWidth = width; c.lineCap = c.lineJoin = 'round'; c.stroke(); };
const disc = (c, x, y, r, style, edge, width) => { c.beginPath(); c.arc(x, y, r, 0, TAU); fill(c, style, edge, width); };
const INK = '#081119', STEEL = ['#c2d0d3', '#6f8790', '#2b3e48'];

/** Everything is measured with `u`, one hundredth of the half length, so details keep their proportions. */
function kit(c, hx, hy, u, look, random, wreck) {
    const X = v => v * hx, Y = v => v * hy, k = {
        X, Y, c, u, look, random,
        block(x, y, w, h, tones = STEEL, r = 1.4) { box(c, X(x) - w * u / 2, Y(y) - h * u / 2, w * u, h * u, r * u); fill(c, lin(c, 0, Y(y) - h * u / 2, 0, Y(y) + h * u / 2, ...tones), INK, .7 * u); },
        vent(x, y, w, h) { k.block(x, y, w, h, ['#3a4c55', '#182730', '#0c161c'], 1); for (let i = 1; i < 5; i++) line(c, [[X(x) - w * u * .38, Y(y) - h * u / 2 + h * u * i / 5], [X(x) + w * u * .38, Y(y) - h * u / 2 + h * u * i / 5]], '#8ca2a855', .5 * u); },
        windows(x0, x1, y, n, size = 1.5) { for (let i = 0; i < n; i++) { const lit = wreck ? random() < .14 : random() < .8, px = X(x0 + (x1 - x0) * i / Math.max(1, n - 1)); box(c, px - size * u * .9, Y(y) - size * u * .55, size * u * 1.8, size * u * 1.1, size * u * .4); fill(c, lit ? look.lamp : '#0d1b24', '#0a151c', .5 * u); if (lit) { c.fillStyle = rad(c, px, Y(y), size * u * 3, `${look.lamp}66`, `${look.lamp}00`); c.fillRect(px - size * u * 3, Y(y) - size * u * 3, size * u * 6, size * u * 6); } } },
        canopy(x, y, w, h) { c.beginPath(); c.ellipse(X(x), Y(y), w * u, h * u, 0, 0, TAU); fill(c, wreck ? lin(c, X(x) - w * u, 0, X(x) + w * u, 0, '#0b1a22', '#24424f') : lin(c, X(x) - w * u, Y(y) - h * u, X(x) + w * u, Y(y) + h * u, '#12313d', '#3f97a8', '#d9fbff'), '#0a151c', 1.1 * u); line(c, [[X(x), Y(y) - h * u], [X(x), Y(y) + h * u]], '#0a151c', .7 * u); line(c, [[X(x) - w * u * .5, Y(y) - h * u * .4], [X(x) + w * u * .5, Y(y) - h * u * .55]], '#ffffff70', .6 * u); if (wreck) line(c, [[X(x) - w * u * .3, Y(y) - h * u * .6], [X(x) + w * u * .1, Y(y)], [X(x) - w * u * .2, Y(y) + h * u * .5]], '#cfe9ee', .5 * u); },
        turret(x, y, r, angle, tones = STEEL) { c.save(); c.translate(X(x), Y(y)); disc(c, 0, 0, r * u * 1.25, '#131f27', INK, .8 * u); c.rotate(angle); for (const s of [-.34, .34]) { box(c, 0, (s - .13) * r * u, r * u * 2.1, r * u * .26, .3 * u); fill(c, lin(c, 0, (s - .13) * r * u, 0, (s + .13) * r * u, '#8fa1a6', '#26343b'), INK, .5 * u); } disc(c, 0, 0, r * u, rad(c, -r * u * .3, -r * u * .3, r * u * 1.4, ...tones), INK, .8 * u); disc(c, 0, 0, r * u * .32, look.trim, INK, .4 * u); c.restore(); },
        dome(x, y, r, inner = look.trim) { disc(c, X(x), Y(y), r * u * 1.18, lin(c, 0, Y(y) - r * u, 0, Y(y) + r * u, ...STEEL), INK, .8 * u); disc(c, X(x), Y(y), r * u, rad(c, X(x) - r * u * .35, Y(y) - r * u * .4, r * u * 1.5, wreck ? '#5c7a80' : '#eaffff', wreck ? '#20363d' : inner, '#0b2530'), '#0a151c', .7 * u); for (const a of [0, 1.05, 2.1]) line(c, [[X(x) - Math.cos(a) * r * u, Y(y) - Math.sin(a) * r * u], [X(x) + Math.cos(a) * r * u, Y(y) + Math.sin(a) * r * u]], '#0a151c66', .45 * u); c.beginPath(); c.ellipse(X(x) - r * u * .3, Y(y) - r * u * .45, r * u * .34, r * u * .16, -.6, 0, TAU); c.fillStyle = '#ffffff88'; c.fill(); },
        dish(x, y, r, angle) { c.save(); c.translate(X(x), Y(y)); c.rotate(angle); c.beginPath(); c.ellipse(0, 0, r * u, r * u * .72, 0, 0, TAU); fill(c, rad(c, -r * u * .3, -r * u * .2, r * u * 1.3, '#f4faf8', '#9fb3b5', '#42565d'), INK, .8 * u); for (let i = 1; i < 3; i++) { c.beginPath(); c.ellipse(0, 0, r * u * i / 3, r * u * .72 * i / 3, 0, 0, TAU); c.strokeStyle = '#0a151c44'; c.lineWidth = .4 * u; c.stroke(); } line(c, [[0, 0], [r * u * .8, -r * u * .5]], INK, 1.4 * u); line(c, [[0, 0], [r * u * .8, -r * u * .5]], look.trim, .7 * u); disc(c, r * u * .8, -r * u * .5, r * u * .14, '#ffe2a6', INK, .4 * u); c.restore(); },
        solar(x, y, w, h) { box(c, X(x) - w * u / 2, Y(y) - h * u / 2, w * u, h * u, .6 * u); fill(c, lin(c, X(x) - w * u / 2, Y(y) - h * u / 2, X(x) + w * u / 2, Y(y) + h * u / 2, '#5f9de0', '#234d8a', '#0f2348'), '#c9d7d8', .8 * u); c.save(); c.clip(); for (let i = 1; i < 6; i++) line(c, [[X(x) - w * u / 2 + w * u * i / 6, Y(y) - h * u], [X(x) - w * u / 2 + w * u * i / 6, Y(y) + h * u]], '#0a1730', .5 * u); line(c, [[X(x) - w * u, Y(y)], [X(x) + w * u, Y(y)]], '#0a1730', .6 * u); if (wreck) { path(c, [[X(x), Y(y) - h * u], [X(x) + w * u * .2, Y(y)], [X(x) - w * u * .1, Y(y) + h * u], [X(x) - w * u * .3, Y(y) + h * u], [X(x) - w * u * .05, Y(y)]]); c.fillStyle = '#05090e'; c.fill(); } c.restore(); },
        tube(p, width, color = '#8b5a34') { const q = p.map(([x, y]) => [X(x), Y(y)]); line(c, q, INK, (width + 1.1) * u); line(c, q, color, width * u); line(c, q.map(([x, y]) => [x, y - width * u * .22]), '#ffffff3a', width * u * .22); },
        canister(x, y, w, h, tones) { box(c, X(x) - w * u / 2, Y(y) - h * u / 2, w * u, h * u, h * u * .48); fill(c, lin(c, 0, Y(y) - h * u / 2, 0, Y(y) + h * u / 2, ...tones), INK, .7 * u); for (const s of [-.28, .28]) { c.fillStyle = '#16262e'; c.fillRect(X(x) + s * w * u - .6 * u, Y(y) - h * u / 2, 1.2 * u, h * u); } },
        stripe(points, color, alpha = 1) { c.save(); c.globalAlpha = alpha; path(c, points.map(([x, y]) => [X(x), Y(y)])); c.fillStyle = color; c.fill(); c.restore(); }
    }; return k;
}

const CATEGORY = {
    // A small scout: long canopy, two side tanks, one big engine spine.
    starter(k) { k.stripe([[-.5, -.6], [-.3, -.6], [.1, .6], [-.1, .6]], k.look.trim, .75); k.canister(-.2, -.3, 34, 9, ['#e9f1ef', '#8fa6aa', '#3b5058']); k.canister(-.2, .3, 34, 9, ['#e9f1ef', '#8fa6aa', '#3b5058']); k.block(-.46, 0, 34, 13); k.vent(-.56, 0, 12, 8); k.canopy(.46, 0, 19, 7.5); k.block(.06, 0, 18, 11); k.windows(-.02, .14, 0, 3, 1.7); k.dish(-.16, 0, 5, -.4); },
    // The refuge: a living ship, greenhouse dome, solar wings and a ring of cabins.
    refuge(k) { k.stripe([[-.3, -.95], [-.14, -.95], [-.2, -.2], [-.4, -.2]], k.look.trim, .8); k.stripe([[-.3, .95], [-.14, .95], [-.2, .2], [-.4, .2]], k.look.trim, .8); k.solar(.08, -.55, 27, 13); k.solar(.08, .55, 27, 13); k.block(-.48, 0, 34, 20); for (const y of [-.14, .14]) k.canister(-.5, y, 25, 7, ['#ffe0a8', '#c4793a', '#4d2a17']); k.dome(0, 0, 11, '#4fae7c'); k.block(.36, -.2, 22, 7); k.block(.36, .2, 22, 7); k.windows(.26, .46, -.2, 4, 1.5); k.windows(.26, .46, .2, 4, 1.5); k.canopy(.72, 0, 12, 8); k.block(.5, 0, 9, 9); k.vent(-.2, -.5, 9, 10); k.vent(-.2, .5, 9, 10); k.dish(-.22, 0, 4.4, .5); },
    // A raider: angular plates, orange war paint, guns.
    cinder(k) { for (const s of [-1, 1]) { k.stripe([[-.34, s * .95], [-.2, s * .95], [.5, s * .12], [.24, s * .12]], k.look.trim, .85); k.stripe([[.6, s * .6], [.7, s * .55], [.84, 0], [.74, 0]], k.look.trim, .7); k.turret(-.08, s * .56, 5.4, s * -.12, ['#d6b9a6', '#6d5148', '#2a1c1c']); k.tube([[-.6, s * .2], [-.3, s * .28], [.2, s * .24]], 2.6, '#8b5a34'); k.vent(-.4, s * .42, 13, 8); } k.block(-.48, 0, 36, 15, ['#8f7a72', '#463736', '#1b1417']); k.canopy(.62, 0, 14, 5.6); k.block(.14, 0, 26, 10, ['#8f7a72', '#463736', '#1b1417']); k.vent(.14, 0, 18, 6); },
    // A liner: white hull, blue line, rows and rows of windows.
    civilian(k) { k.stripe([[-.9, -.06], [.95, -.05], [.95, .05], [-.9, .06]], k.look.trim, .9); for (const [y, a, b, n] of [[-.22, -.55, .72, 15], [.22, -.6, .66, 15], [-.5, -.12, .4, 7], [.46, -.2, .3, 6]]) k.windows(a, b, y, n, 1.5); k.block(-.62, 0, 24, 13, ['#cfd6d0', '#7d8d8c', '#334246']); k.vent(-.62, 0, 14, 7); k.dome(.3, 0, 7, '#4a86bf'); k.dome(0, 0, 5, '#4a86bf'); k.canopy(.82, 0, 8, 6); k.canister(.12, -.62, 22, 5, ['#ff9d6a', '#c8553d', '#4a1a12']); k.canister(.02, .55, 22, 5, ['#ff9d6a', '#c8553d', '#4a1a12']); },
    // A patrol boat: twin hulls at the stern, missile racks, two turrets.
    medium(k) { for (const s of [-1, 1]) { k.stripe([[-.46, s * .7], [-.36, s * .7], [-.3, s * .18], [-.42, s * .18]], k.look.trim, .85); k.block(-.28, s * .46, 25, 15); for (let i = 0; i < 4; i++) disc(k.c, k.X(-.34 + i * .045), k.Y(s * .46), 2 * k.u, '#0b151c', '#c8553d', .6 * k.u); k.vent(-.56, s * .22, 16, 6); k.tube([[-.1, s * .24], [.3, s * .2], [.62, s * .2]], 2.2, '#4f8ea8'); } k.block(-.36, 0, 42, 13); k.turret(.02, 0, 6, .1); k.turret(.36, 0, 5, -.2); k.canopy(.68, -.1, 10, 6); k.block(.82, .02, 7, 8); k.windows(-.5, -.2, 0, 5, 1.4); },
    // A freighter: deck covered with containers of every company, a crane, a small bridge.
    cargo(k) { const paint = [['#d98a5c', '#8a4a2a', '#3a1c12'], ['#6fa3b0', '#37616d', '#152830'], ['#b9b58a', '#6e6a45', '#2d2a1a'], ['#b06a6a', '#6c3434', '#2a1314'], ['#8aa07c', '#4c6142', '#1d281a']]; for (const [y, x0, n] of [[-.56, -.14, 5], [-.36, -.56, 9], [-.13, -.56, 10], [.1, -.56, 9], [.33, -.5, 7], [.56, -.24, 5]]) for (let i = 0; i < n; i++) { if (k.random() < .14) { k.block(x0 + i * .125, y, 10.6, 7.6, ['#2a2219', '#1d1812', '#120e0a'], .5); continue; } k.block(x0 + i * .125, y, 11, 8, paint[Math.floor(k.random() * paint.length)], .6); for (let r = 1; r < 5; r++) line(k.c, [[k.X(x0 + i * .125) + (r / 5 - .5) * 11 * k.u, k.Y(y) - 3 * k.u], [k.X(x0 + i * .125) + (r / 5 - .5) * 11 * k.u, k.Y(y) + 3 * k.u]], '#00000044', .5 * k.u); } for (const s of [-1, 1]) k.tube([[-.6, s * .46 - .02], [.5, s * .46 - .02]], 1.6, '#e6a648'); k.tube([[.1, -.5], [.1, .5]], 3, '#e6a648'); k.block(.1, .02, 8, 10, ['#ffd58a', '#c08a35', '#4d3412']); k.block(.8, -.14, 18, 14, ['#e4d2b0', '#8c7652', '#382d1e']); k.canopy(.86, -.14, 6, 5); k.vent(-.78, 0, 12, 14); },
    // A laboratory: domes, a wide dish, sensor booms.
    science(k) { k.stripe([[-.8, -.05], [.9, -.04], [.9, .05], [-.8, .06]], k.look.trim, .8); k.tube([[-.4, .4], [-.1, .34], [.1, .6]], 2, '#4fc795'); k.tube([[-.06, -.6], [.06, -.2], [.4, -.18]], 2, '#4fc795'); k.dome(-.04, -.52, 8, '#4fc795'); k.dome(.14, .52, 8, '#6fa6ea'); k.dome(-.38, .44, 5, '#e0b04a'); k.dish(.02, 0, 12, -.35); k.block(-.5, 0, 30, 14, ['#dfe9e2', '#90a69f', '#3b4f4b']); k.windows(-.62, -.38, 0, 4, 1.6); k.vent(-.44, -.28, 12, 6); k.block(.5, 0, 24, 11, ['#dfe9e2', '#90a69f', '#3b4f4b']); k.windows(.4, .6, 0, 4, 1.6); k.canopy(.78, -.06, 9, 6); k.solar(-.1, .22, 14, 5); },
    // A warship: overlapping armour, three turrets, red marks, missile cells.
    military(k) { const armour = ['#a09a95', '#5a575c', '#222329']; for (const [x, y, w, h] of [[-.44, -.4, 26, 16], [-.5, .4, 30, 13], [.3, -.28, 44, 11], [.34, .28, 42, 11], [-.1, -.6, 13, 18], [-.14, .62, 13, 18]]) { k.block(x, y, w, h, armour, 2); k.block(x, y, w * .7, h * .5, ['#6d6a70', '#3a393f', '#1a1b21'], 1); } for (const s of [-1, 1]) k.stripe([[.5, s * .4], [.58, s * .4], [.72, s * .02], [.64, s * .02]], k.look.trim, .9); k.block(-.22, 0, 60, 13, ['#7d787a', '#403f45', '#191a20']); k.turret(-.4, 0, 6.4, .06, armour); k.turret(-.04, 0, 6.4, -.1, armour); k.turret(.36, 0, 5.6, .16, armour); for (let i = 0; i < 8; i++) disc(k.c, k.X(.12 + (i % 4) * .035), k.Y(i < 4 ? -.1 : .1), 1.5 * k.u, '#0b0d12', '#e0583f', .5 * k.u); k.canopy(.74, -.12, 8, 4.4); k.vent(-.68, 0, 12, 12); },
    // The relay: a vertical core, docking ring, arms ending in modules.
    station(k) { const t = ['#d6d0ea', '#7c759e', '#2d294a']; k.tube([[-.8, .5], [0, 0], [.8, .42]], 8, '#6b648b'); k.tube([[-.8, -.5], [0, 0], [.85, -.6]], 8, '#6b648b'); for (const [x, y, a] of [[-.78, -.5, 0], [.82, -.6, 1], [.78, .42, 0], [-.8, .5, 1]]) { k.block(x, y, 26, 22, t, 3); a ? k.dome(x, y, 7, '#ae9ce4') : k.solar(x, y, 20, 15); } k.block(0, -.72, 40, 38, t, 4); k.block(0, .72, 40, 38, t, 4); k.windows(-.12, .12, -.84, 5, 1.8); k.windows(-.12, .12, -.6, 5, 1.8); k.windows(-.12, .12, .6, 5, 1.8); k.windows(-.12, .12, .84, 5, 1.8); disc(k.c, 0, 0, 29 * k.u, lin(k.c, 0, -29 * k.u, 0, 29 * k.u, ...t), INK, 1.2 * k.u); disc(k.c, 0, 0, 22 * k.u, '#15132a', '#8f86b8', 1.4 * k.u); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; disc(k.c, Math.cos(a) * 25.5 * k.u, Math.sin(a) * 25.5 * k.u, 1.4 * k.u, k.random() < .45 ? k.look.lamp : '#26223f', INK, .4 * k.u); } k.dome(0, 0, 15, '#ae9ce4'); k.dish(0, -.94, 8, -.9); },
    // The old antenna: three lattice arms and one wide dish that lost its petals.
    antenna(k) { for (const p of [[[-.8, -.5], [0, 0]], [[.86, -.6], [0, 0]], [[.06, .92], [0, 0]]]) { k.tube(p, 7, '#5f7780'); const [[ax, ay]] = p; for (let i = 1; i < 6; i++) line(k.c, [[k.X(ax * i / 6) - 3 * k.u, k.Y(ay * i / 6) - 3 * k.u], [k.X(ax * (i + .6) / 6) + 3 * k.u, k.Y(ay * (i + .6) / 6) + 3 * k.u]], '#c9d7d8aa', .8 * k.u); k.block(ax, ay, 17, 15); disc(k.c, k.X(ax), k.Y(ay), 3 * k.u, k.look.lamp, INK, .5 * k.u); } k.dish(0, 0, 42, -.4); k.block(0, 0, 12, 12); }
};

function breach(k, x, y, r) {
    const { c, u, random } = k, px = k.X(x), py = k.Y(y), n = 12, R = r * u, tilt = random() * TAU, p = Array.from({ length: n }, (_, i) => { const a = (i + random() * .6) / n * TAU, q = R * (.74 + random() * .42), v = Math.cos(a) * q * 1.5, w = Math.sin(a) * q * .82; return [px + v * Math.cos(tilt) - w * Math.sin(tilt), py + v * Math.sin(tilt) + w * Math.cos(tilt)]; });
    c.save(); c.globalCompositeOperation = 'source-atop'; c.fillStyle = rad(c, px, py, R * 2.6, '#020406d8', '#02040672', '#02040600'); c.beginPath(); c.arc(px, py, R * 2.6, 0, TAU); c.fill(); c.restore();
    path(c, p); fill(c, '#060d13', INK, 2.4 * u); c.save(); path(c, p); c.clip();
    // What the plates were hiding: deck beams, a severed pipe, a few wires and the last embers.
    for (const q of [-.8, -.1, .62]) { c.fillStyle = '#22343e'; c.fillRect(px + q * R, py - R * 1.4, R * .2, R * 2.8); c.fillStyle = '#4c646e'; c.fillRect(px + q * R, py - R * 1.4, R * .05, R * 2.8); }
    c.fillStyle = '#1a2932'; c.fillRect(px - R * 2, py + R * .3, R * 4, R * .2); line(c, [[px - R * 1.6, py - R * .34], [px - R * .2, py - R * .3]], '#6d4a2e', R * .14); line(c, [[px + R * .5, py - R * .26], [px + R * 1.6, py - R * .3]], '#6d4a2e', R * .14);
    c.fillStyle = rad(c, px + R * .2, py + R * .1, R * 1.1, '#ff7a323c', '#ff7a3200'); c.fillRect(px - R * 2, py - R * 2, R * 4, R * 4); for (let i = 0; i < 3; i++) { const a = random() * TAU; c.beginPath(); c.moveTo(px - R * .2, py - R * .3); c.quadraticCurveTo(px + Math.cos(a) * R * .4, py + R * .1, px + Math.cos(a) * R * .6, py + Math.sin(a) * R * .5); c.strokeStyle = ['#d6573f', '#58b7c9', '#e0b04a'][i]; c.lineWidth = R * .06; c.stroke(); }
    path(c, p); c.strokeStyle = '#000000aa'; c.lineWidth = R * .34; c.stroke(); c.restore();
    path(c, p); c.strokeStyle = '#93a7ac'; c.lineWidth = .7 * u; c.stroke(); c.setLineDash([R * .45, R * 1.1]); c.strokeStyle = '#ffa468'; c.lineWidth = .6 * u; c.stroke(); c.setLineDash([]);
    for (let i = 1; i < n; i += 5) { const [ax, ay] = p[i], [bx, by] = p[(i + 1) % n], mx = (ax + bx) / 2, my = (ay + by) / 2; path(c, [[ax, ay], [bx, by], [mx + (mx - px) * .5, my + (my - py) * .5]]); fill(c, '#a9bcc0', INK, .6 * u); }
}
function engineBlock(k, y, hx, hy) {
    const { c, u } = k, py = y * hy, h = 8.4 * u; box(c, -hx * .9, py - h, hx * .24, h * 2, 2 * u); fill(c, lin(c, 0, py - h, 0, py + h, '#93a7ad', '#3c525c', '#16242c'), INK, .9 * u); path(c, [[-hx * .88, py - h * .78], [-hx * 1.04, py - h * 1.08], [-hx * 1.04, py + h * 1.08], [-hx * .88, py + h * .78]]); fill(c, lin(c, 0, py - h, 0, py + h, '#b7a68f', '#5d5046', '#1f1916'), INK, .9 * u); c.beginPath(); c.ellipse(-hx * 1.035, py, 2.4 * u, h, 0, 0, TAU); fill(c, '#0a0f13', '#d2bfa0', .9 * u); for (const s of [-.45, 0, .45]) line(c, [[-hx * .86, py + s * h * 1.5], [-hx * .69, py + s * h * 1.5]], '#0a151c88', .8 * u);
}
export const engineRows = model => Array.from({ length: model.engineCount || 0 }, (_, i) => model.engineCount === 1 ? 0 : (i - (model.engineCount - 1) / 2) * .34);

function paintHull(size, spec) {
    const { id, model, ratio, seed, wreck, wear, light } = spec, scale = size / PAD, hx = scale / 2 * Math.min(1, ratio), hy = hx / ratio, surface = document.createElement('canvas'); surface.width = Math.ceil(hx * 2 * PAD); surface.height = Math.ceil(hy * 2 * PAD);
    const c = surface.getContext('2d'), random = seededRandom(seed), u = Math.min(hx, hy * 1.75) / 100, look = LOOK[id] || LOOK.medium, k = kit(c, hx, hy, u, look, random, wreck), hull = model.hull.map(([x, y]) => [x * hx, y * hy]); random(); c.translate(surface.width / 2, surface.height / 2);
    const lattice = id === 'antenna';
    for (const y of lattice ? [] : engineRows(model)) engineBlock(k, y, hx, hy);
    if (!lattice) {
        path(c, hull); fill(c, lin(c, 0, -hy, 0, hy, ...look.tones), INK, 2.2 * u); c.save(); path(c, hull); c.clip();
        // Individual plates, each with its own tone, seams and bolts.
        for (let y = -hy, j = 0; y < hy; j++) { const h = hy * (.15 + random() * .17); for (let x = -hx - random() * hx * .14; x < hx;) { const w = hx * (.07 + random() * .2), tone = random(); c.fillStyle = tone < .3 ? `rgba(255,255,255,${.03 + random() * .1})` : tone < .62 ? `rgba(4,10,16,${.03 + random() * .15})` : tone < .7 ? `${look.trim}1a` : 'rgba(0,0,0,0)'; c.fillRect(x, y, w, h); line(c, [[x, y], [x, y + h]], '#08111948', .45 * u); if (w > hx * .15 && tone > .5) for (const q of [.16, .84]) { c.fillStyle = '#08111966'; c.fillRect(x + w * q, y + h * .44, .9 * u, .9 * u); } x += w; } line(c, [[-hx, y], [hx, y]], '#08111955', .5 * u); line(c, [[-hx, y + .6 * u], [hx, y + .6 * u]], '#ffffff1c', .4 * u); y += h; }
        path(c, hull); c.strokeStyle = '#ffffff38'; c.lineWidth = 5 * u; c.stroke(); path(c, hull); c.strokeStyle = `${look.trim}bb`; c.lineWidth = 2.6 * u; c.stroke(); CATEGORY[id]?.(k); c.restore();
    } else CATEGORY.antenna(k);
    const holes = model.damage.map(([x1, y1, x2, y2]) => [(x1 + x2) / 2, (y1 + y2) / 2]);
    if (wreck && !lattice) { for (const [x, y] of holes) breach(k, x * .82, y * .82, id === 'station' ? 7 : 8 + random() * 3.5); for (const [x, y] of [[-.18 + random() * .3, (random() - .5) * .3], [.3 + random() * .25, (random() - .5) * .36]]) breach(k, x, y, 5.5 + random() * 5); if (id !== 'station' && !model.actorHeight) breakEdges(surface, random, 3, .1); }
    else if (wear > 0) holes.slice(0, wear).forEach(([x, y]) => breach(k, x * .8, y * .8, 2.6 + wear * .9));
    weather(surface, random, { light, wear: wreck ? 2 : .5 + wear * .5, burn: wreck ? 3 : wear }); if (wreck) scatter(surface, random, 18, undefined, .42); return surface;
}
/** Draws the hull centred on 0,0, nose to the right, in the current transform. `pixels` = length on screen. */
export function drawHull(ctx, { id, model, width, height, pixels, seed = 1, wreck = false, wear = 0, light = 0 }) {
    const wanted = LODS.findIndex(size => size >= pixels), index = wanted < 0 ? LODS.length - 1 : wanted, turn = wreck ? Math.round(light * 4) / 4 : 0, base = `${id}|${seed}|${wreck ? 1 : 0}|${wear}|${turn}|`; let sprite = cache.get(base + index);
    if (sprite) { cache.delete(base + index); cache.set(base + index, sprite); }
    else {
        if (buildsLeft <= 0) for (let offset = 1; offset < LODS.length && !sprite; offset++) sprite = cache.get(base + (index - offset)) || cache.get(base + (index + offset));
        if (!sprite) { buildsLeft--; sprite = paintHull(LODS[index], { id, model, ratio: width / height, seed, wreck, wear, light: turn }); cache.set(base + index, sprite); cachedPixels += sprite.width * sprite.height; while (cachedPixels > CACHE_PIXELS && cache.size > 1) { const [key, old] = cache.entries().next().value; cache.delete(key); cachedPixels -= old.width * old.height; } }
    }
    ctx.drawImage(sprite, -width * PAD / 2, -height * PAD / 2, width * PAD, height * PAD);
}
/** Idle glow and thrust: the flame only exists while the engine really pushes. */
export function drawEngineFire(ctx, { model, width, height, rows, time, color }) {
    const hx = width / 2, hy = height / 2, all = engineRows(model);
    rows.forEach((row, i) => {
        if (!row.powered) return; const y = all[i] * hy, x = -hx * 1.03, flick = .9 + .1 * Math.sin(time * 41 + i * 2.1) * Math.sin(time * 17 + i), r = Math.min(hy * .12, hx * .07); ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = rad(ctx, x, y, r * 1.5, `${color}aa`, `${color}33`, `${color}00`); ctx.beginPath(); ctx.arc(x, y, r * 1.5, 0, TAU); ctx.fill();
        if (row.thrust > .02) { const l = hx * (.16 + .34 * row.thrust) * flick; for (const [w, k, stops] of [[1.15, 1, [`${color}cc`, `${color}55`, `${color}00`]], [.6, .62, ['#ffffffee', '#c9fff6aa', '#c9fff600']]]) { ctx.fillStyle = lin(ctx, x, 0, x - l * k, 0, ...stops); ctx.beginPath(); ctx.moveTo(x, y - r * w * .8); ctx.quadraticCurveTo(x - l * k * .35, y - r * w, x - l * k, y); ctx.quadraticCurveTo(x - l * k * .35, y + r * w, x, y + r * w * .8); ctx.closePath(); ctx.fill(); } for (let d = 1; d < 4; d++) { ctx.fillStyle = `rgba(255,255,255,${.34 - d * .08})`; ctx.beginPath(); ctx.ellipse(x - l * d * .17, y, r * .22, r * (.42 - d * .08), 0, 0, TAU); ctx.fill(); } }
        ctx.restore();
    });
}
/** Position lights: red to port, green to starboard, a white beat on the spine. Dead wrecks flicker instead. */
export function drawHullLamps(ctx, { id, width, height, wreck, time, seed = 0 }) {
    const hx = width / 2, hy = height / 2, r = Math.max(width * .006, .5), lamp = (x, y, color, a) => { if (a <= .02) return; ctx.globalAlpha = a; ctx.fillStyle = rad(ctx, x * hx, y * hy, r * 4, `${color}ff`, `${color}55`, `${color}00`); ctx.beginPath(); ctx.arc(x * hx, y * hy, r * 4, 0, TAU); ctx.fill(); ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x * hx, y * hy, r * .6, 0, TAU); ctx.fill(); };
    ctx.save(); const keep = ctx.globalAlpha; ctx.globalCompositeOperation = 'lighter';
    if (wreck) { const beat = Math.sin(time * 7.3 + seed) * Math.sin(time * 2.9 + seed * 2) > .72 ? .8 : 0; lamp(-.12, -.18, LOOK[id]?.lamp || '#ffce8a', keep * beat); lamp(.42, .12, '#ff8a4c', keep * (Math.sin(time * 1.7 + seed) > .86 ? .7 : 0)); }
    else { const blink = (time * .9) % 1 < .16 ? 1 : .25; lamp(-.1, -.46, '#ff5a4c', keep * blink); lamp(-.1, .46, '#5affa0', keep * blink); lamp(.9, 0, '#ffffff', keep * ((time * .9 + .5) % 1 < .12 ? .95 : .2)); }
    ctx.restore();
}
