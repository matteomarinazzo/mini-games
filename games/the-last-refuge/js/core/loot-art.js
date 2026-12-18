import { hashText, seededRandom } from './space-regions.js';
import { MATERIALS } from './materials.js';

// V15 resources: each family has its own silhouette first, its colour second. Painted once per size.
const TAU = Math.PI * 2, LEVELS = [1, 2, 4], REACH = 22, cache = new Map(), iconUrls = new Map();
const lin = (c, x0, y0, x1, y1, ...stops) => { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; };
const rad = (c, x, y, r, ...stops) => { const g = c.createRadialGradient(x, y, 0, x, y, Math.max(.01, r)); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; };
const disc = (c, x, y, r, fill) => { c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
const shape = (c, points) => { c.beginPath(); points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); };
const ink = (c, color, width) => { c.strokeStyle = color; c.lineWidth = width; c.lineJoin = 'round'; c.stroke(); };
const line = (c, points, color, width) => { c.beginPath(); points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.lineCap = 'round'; ink(c, color, width); };
const ring = (n, r, random, wobble = .3, squash = .86) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU + .3, q = r * (1 - wobble * random()); return [Math.cos(a) * q, Math.sin(a) * q * squash]; });
/** A cut stone: every facet takes its own light. */
function facets(c, points, peak, tones, edge) {
    points.forEach((a, i) => { const b = points[(i + 1) % points.length], lit = -((a[0] + b[0]) / 2 - peak[0]) * .6 - ((a[1] + b[1]) / 2 - peak[1]) * .8; shape(c, [a, b, peak]); c.fillStyle = tones[lit > 4 ? 0 : lit > 0 ? 1 : lit > -4 ? 2 : 3]; c.fill(); ink(c, `${tones[1]}`, .35); });
    shape(c, points); ink(c, edge, 1.5);
}
function gem(c, x, y, a, l, w, tones) {
    c.save(); c.translate(x, y); c.rotate(a); const p = [[-w, 0], [-w * .86, -l * .68], [0, -l], [w * .86, -l * .68], [w, 0], [0, w * .6]];
    shape(c, [p[0], p[1], p[2], p[5]]); c.fillStyle = lin(c, -w, 0, 0, 0, tones[0], tones[1]); c.fill(); shape(c, [p[2], p[3], p[4], p[5]]); c.fillStyle = lin(c, 0, -l, w, 0, tones[2], tones[3]); c.fill(); shape(c, p); ink(c, '#0b1430', 1.2); line(c, [[-w * .48, -l * .1], [-w * .42, -l * .64]], '#ffffffd0', .8); c.restore();
}

const PAINT = {
    // Alpha: a torn teal gland still holding its luminous needles.
    a(c, random) {
        c.fillStyle = '#00000055'; c.beginPath(); c.ellipse(1, 6, 15, 7, 0, 0, TAU); c.fill();
        for (const [x, y, u, v] of [[-9, 3, -17, 9], [-6, 7, -9, 15], [8, 5, 16, 11], [4, 8, 7, 15.5]]) { line(c, [[x, y], [(x + u) / 2 + 1, (y + v) / 2 - 2], [u, v]], '#0a1f24', 4.4); line(c, [[x, y], [(x + u) / 2 + 1, (y + v) / 2 - 2], [u, v]], '#2f6f73', 2.4); }
        c.beginPath(); c.moveTo(-13, 3); c.bezierCurveTo(-14, -6, -6, -10, 1, -9); c.bezierCurveTo(10, -10, 15, -2, 12, 4); c.bezierCurveTo(9, 11, -10, 12, -13, 3); c.closePath(); c.fillStyle = rad(c, -3, -3, 16, '#4c8f90', '#1e4b51', '#0b2329'); c.fill(); ink(c, '#06161a', 1.8); c.beginPath(); c.ellipse(0, 0, 9, 5.6, -.1, 0, TAU); c.fillStyle = rad(c, 0, 0, 9, '#d8fffa', '#3fd0c8', '#0d4a50'); c.fill(); ink(c, '#a6fff2aa', .8);
        for (const [x, y, a, l, w] of [[-5, 2, -.75, 11, 2.4], [5.4, 2, .8, 12, 2.6], [-1.4, 2, -.22, 17, 3.2], [2.8, 3, .28, 14, 2.8]]) gem(c, x, y, a, l, w, ['#f0fffc', '#79ece0', '#1f9aa4', '#0c4a63']);
    },
    // Bêta: a round amber comb, sealed cells, resin dripping from the break.
    b(c, random) {
        c.fillStyle = '#00000055'; c.beginPath(); c.ellipse(1, 7, 14.5, 7, 0, 0, TAU); c.fill(); for (const [x, y, l] of [[-7, 9, 5], [2, 11, 6], [8, 8, 4]]) { line(c, [[x, y - 3], [x, y + l]], '#5c3312', 3.6); line(c, [[x, y - 3], [x, y + l]], '#e8953a', 1.9); disc(c, x, y + l, 1.9, '#ffc56b'); }
        const p = ring(11, 14.6, random, .13, .92); shape(c, p); c.fillStyle = rad(c, -4, -5, 19, '#b97a3c', '#6d3e1a', '#2b1609'); c.fill(); ink(c, '#1c0e05', 1.8); shape(c, p.map(([x, y]) => [x * .86, y * .86])); ink(c, '#f0b46a66', .8);
        for (const [x, y, s] of [[0, -.5, 1], [-7.6, -4.4, .92], [7.6, -4.4, .92], [0, -8.6, .86], [-7.2, 3.8, .86], [7.2, 3.8, .86], [0, 7.4, .72]]) { const r = 4.3 * s, h = Array.from({ length: 6 }, (_, i) => [x + Math.cos(i / 6 * TAU + .52) * r, y + Math.sin(i / 6 * TAU + .52) * r]); shape(c, h); c.fillStyle = rad(c, x - 1, y - 1.4, r * 1.5, '#fff3c4', '#ffb547', '#a85715'); c.fill(); ink(c, '#4a260c', 1.1); disc(c, x - r * .34, y - r * .4, r * .24, '#ffffffcc'); }
    },
    ore(c, random) { for (const [x, y, r, n] of [[6, 5, 8, 7], [-4, -1, 12, 9]]) { c.save(); c.translate(x, y); facets(c, ring(n, r, random, .26), [-r * .12, -r * .22], ['#a58c7c', '#7c6353', '#543f35', '#2f221d'], '#150d0a'); line(c, [[-r * .7, r * .1], [-r * .2, -r * .15], [r * .1, r * .3], [r * .66, r * .02]], '#5a240b', 2.6); line(c, [[-r * .7, r * .1], [-r * .2, -r * .15], [r * .1, r * .3], [r * .66, r * .02]], '#ff9d4d', 1.5); line(c, [[-r * .2, -r * .15], [-r * .05, -r * .6]], '#ffb56e', 1.2); for (const [u, v] of [[-.42, -.36], [.36, .42], [.3, -.36]]) { disc(c, u * r, v * r, r * .13, '#ffc88c'); disc(c, u * r - .4, v * r - .5, r * .05, '#ffffff'); } c.restore(); } },
    alloy(c) { const bar = (x, y, w) => { shape(c, [[x - w, y + 5], [x - w * .74, y - 1.6], [x + w * .74, y - 1.6], [x + w, y + 5]]); c.fillStyle = lin(c, 0, y - 1.6, 0, y + 5, '#9fb9c8', '#44606f', '#22333d'); c.fill(); ink(c, '#0d171d', 1.4); shape(c, [[x - w * .74, y - 1.6], [x - w * .56, y - 5.4], [x + w * .56, y - 5.4], [x + w * .74, y - 1.6]]); c.fillStyle = lin(c, x - w * .7, 0, x + w * .7, 0, '#d4e6ee', '#ffffff', '#b4cbd7'); c.fill(); ink(c, '#0d171d', 1.1); c.fillStyle = '#5c7c8c'; c.fillRect(x - 2.4, y - 4.3, 4.8, 1.2); line(c, [[x - w * .8, y + 2.4], [x + w * .8, y + 2.4]], '#ffffff33', .7); }; bar(-7, 8, 8.4); bar(7.4, 8, 8.4); bar(0, -2, 9.4); },
    crystal(c) { disc(c, 0, 0, 18, rad(c, 0, 0, 18, '#6fe9ff3a', '#6f8cff18', '#6f8cff00')); const t = ['#f3ffff', '#86ecfa', '#3a78d6', '#2a2a86'], v = ['#fbf3ff', '#b4a6ff', '#6b4ad0', '#2c1b6e']; gem(c, -6, 7, -.72, 15, 3, v); gem(c, 7, 7, .78, 14, 3, t); gem(c, -2.6, 8, -.24, 21, 3.8, t); gem(c, 3.4, 8, .26, 17, 3.2, v); c.beginPath(); c.ellipse(0, 9, 10, 3.6, 0, 0, TAU); c.fillStyle = '#2b3650'; c.fill(); ink(c, '#0b1430', 1.2); },
    osmium(c, random) { const p = ring(8, 13, random, .1, .94); facets(c, p, [-2.4, -3.2], ['#eef3ff', '#9fb2ea', '#51649f', '#1f2a55'], '#0a1026'); shape(c, p.map(([x, y]) => [x * .5 - 1.2, y * .5 - 1.6])); c.fillStyle = '#c6d4ff'; c.fill(); ink(c, '#ffffff99', .7); c.fillStyle = '#ffffff'; for (const [x, y, r] of [[-5.6, -6.4, 6.4], [6.4, 4.4, 3.4]]) shape(c, [[x, y - r], [x + r * .14, y - r * .14], [x + r, y], [x + r * .14, y + r * .14], [x, y + r], [x - r * .14, y + r * .14], [x - r, y], [x - r * .14, y - r * .14]]), c.fill(); },
    plating(c) { const hex = (k, dx = 0, dy = 0) => Array.from({ length: 6 }, (_, i) => [Math.cos(i / 6 * TAU) * 14 * k + dx, Math.sin(i / 6 * TAU) * 13 * k + dy]); shape(c, hex(1, 1.4, 2.6)); c.fillStyle = '#2a2114'; c.fill(); ink(c, '#120d07', 1.4); shape(c, hex(1)); c.fillStyle = lin(c, -10, -12, 10, 12, '#f5e3b2', '#a98a54', '#5a4526'); c.fill(); ink(c, '#1c140a', 1.6); shape(c, hex(.7)); c.fillStyle = lin(c, -8, -8, 8, 8, '#6d5734', '#b79a62'); c.fill(); ink(c, '#1c140a', 1); shape(c, hex(.4)); c.fillStyle = lin(c, 0, -5, 0, 5, '#fff3cf', '#937544'); c.fill(); ink(c, '#1c140a', .9); for (const [x, y] of hex(.85)) { disc(c, x, y, 1.4, '#1c140a'); disc(c, x - .3, y - .3, .8, '#fff3cf'); } },
    component(c) { for (const u of [-6, -2, 2, 6]) for (const [x, y, w, h] of [[u - .9, -14, 1.8, 28], [-14, u - .9, 28, 1.8]]) { c.fillStyle = lin(c, x, y, x + w, y + h, '#fff0b8', '#b08a3c'); c.fillRect(x, y, w, h); } c.beginPath(); c.rect(-10, -10, 20, 20); c.fillStyle = lin(c, -10, -10, 10, 10, '#3f7d68', '#1c4038', '#0f2622'); c.fill(); ink(c, '#06120f', 1.6); c.strokeStyle = '#9fe8c0'; c.lineWidth = .7; c.beginPath(); for (const [a, b, d, e] of [[-8, -7, -4, -7], [-8, 4, -5, 4], [8, -5, 5, -5], [8, 6, 4, 6], [-6, 8, -6, 5], [5, -8, 5, -6]]) { c.moveTo(a, b); c.lineTo(d, e); } c.stroke(); c.beginPath(); c.rect(-5, -5, 10, 10); c.fillStyle = '#0c1714'; c.fill(); ink(c, '#4c7c6b', 1); c.fillStyle = '#8affc0'; c.fillRect(-2.6, -2.6, 5.2, 5.2); c.fillStyle = '#eafff3'; c.fillRect(-2.6, -2.6, 2.2, 2.2); disc(c, 7, -7, 1.1, '#ff9a62'); },
    bio(c) { for (const [x, y, u, v, m, n] of [[-8, 5, -15, 8, -16, 2], [7, 7, 13, 13, 16, 9], [-2, 9, -4, 16, 1, 17]]) { c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(u, v, m, n); ink(c, '#3c0f20', 4); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(u, v, m, n); ink(c, '#c45674', 2.2); } c.beginPath(); c.moveTo(-11, 1); c.bezierCurveTo(-13, -10, -2, -14, 4, -9); c.bezierCurveTo(13, -10, 15, 2, 9, 7); c.bezierCurveTo(4, 13, -9, 12, -11, 1); c.closePath(); c.fillStyle = rad(c, -3, -4, 17, '#ffc9d4', '#d0607f', '#6d2139', '#350d1c'); c.fill(); ink(c, '#2a0a16', 1.7); c.beginPath(); c.moveTo(-8, 2); c.quadraticCurveTo(-3, -3, 1, 1); c.quadraticCurveTo(5, 5, 9, 0); c.moveTo(1, 1); c.quadraticCurveTo(0, 6, -3, 8); c.moveTo(-3, -1.6); c.quadraticCurveTo(-2, -7, 2, -9); ink(c, '#7a1f3c', 1.1); for (const [x, y, r] of [[-5, -5, 2.2], [5, -4, 2.8], [2, 6, 1.9]]) { disc(c, x, y, r, rad(c, x - .6, y - .7, r * 1.3, '#fff4f6', '#f08ba4', '#8f3350')); } c.beginPath(); c.ellipse(-4.6, -8, 3.4, 1.3, -.5, 0, TAU); c.fillStyle = '#ffffff88'; c.fill(); },
    anomaly(c) { disc(c, 0, 0, 20, rad(c, 0, 0, 20, '#c06bff66', '#7a2fe022', '#7a2fe000')); const orbit = (a, b) => { c.beginPath(); c.ellipse(0, 0, 16, 5.6, -.42, a, b); ink(c, '#2a0c4a', 3); c.beginPath(); c.ellipse(0, 0, 16, 5.6, -.42, a, b); ink(c, '#e9b8ff', 1.3); }; orbit(Math.PI, TAU); facets(c, [[0, -16], [5.6, -5], [7, 2], [0, 16], [-7, 2], [-5.6, -5]], [-1, -2], ['#fdeaff', '#d08cff', '#7a38cf', '#34107a'], '#170530'); c.beginPath(); c.ellipse(0, -1, 2.6, 5.4, 0, 0, TAU); c.fillStyle = '#12021f'; c.fill(); ink(c, '#ffd9ff', .8); orbit(0, Math.PI); for (const [x, y] of [[13, -10], [-13, 9], [-11, -11]]) { shape(c, [[x, y - 3], [x + 1.6, y], [x, y + 3], [x - 1.6, y]]); c.fillStyle = '#e0a3ff'; c.fill(); } }
};
function sprite(id, level) {
    const key = `${id}${level}`; let image = cache.get(key); if (image) return image; const scale = LEVELS[level]; image = document.createElement('canvas'); image.width = image.height = REACH * 2 * scale; const c = image.getContext('2d'); c.translate(REACH * scale, REACH * scale); c.scale(scale, scale); PAINT[id](c, seededRandom(hashText(`loot:${id}`))); cache.set(key, image); return image;
}
/** Draws an icon whose half-size is `s`, in any transform. */
export function drawMaterialIcon(c, id, s = 10, pixels = 2) { if (!PAINT[id]) return; const r = s * REACH / 15; c.drawImage(sprite(id, pixels > 2 ? 2 : pixels > 1 ? 1 : 0), -r, -r, r * 2, r * 2); }
export function materialIconUrl(id) {
    if (!iconUrls.has(id)) { const surface = document.createElement('canvas'); surface.width = surface.height = 72; const c = surface.getContext('2d'); c.translate(36, 36); drawMaterialIcon(c, id, 25, 4); iconUrls.set(id, surface.toDataURL('image/png')); }
    return iconUrls.get(id);
}
const COLORS = { a: '#73e6dc', b: '#ffb85a' };
/** Remains and materials on the deck or adrift: same light base, gentle hover, quantity, and a letter for Alpha and Bêta. */
export function drawLoot(c, loot, { time = 0, pixels = 1, selected = false, label = true } = {}) {
    const color = COLORS[loot.type] || MATERIALS[loot.type].color, vital = !!COLORS[loot.type], beat = Math.sin(time * 2.2 + (loot.spin || 0) * 3);
    c.save(); c.globalAlpha *= .55 + beat * .1; c.fillStyle = rad(c, 0, 0, 21, `${color}77`, `${color}2b`, `${color}00`); c.beginPath(); c.arc(0, 0, 21, 0, TAU); c.fill(); c.restore();
    c.save(); c.translate(0, beat * 1.1); c.rotate(vital ? Math.sin(loot.spin || 0) * .5 : Math.sin(loot.spin || 0) * .22); drawMaterialIcon(c, loot.type, vital ? 12 : 11, pixels * 1.2); c.restore();
    if (label) { c.textAlign = 'center'; c.lineJoin = 'round'; c.font = '800 9px sans-serif'; const text = `${vital ? loot.type === 'a' ? 'A' : 'B' : ''}${loot.amount > 1 ? `${vital ? ' ' : ''}×${loot.amount}` : ''}`; if (text) { c.strokeStyle = '#07111dee'; c.lineWidth = 3; c.strokeText(text, 0, -17); c.fillStyle = vital ? color : '#eaf6f4'; c.fillText(text, 0, -17); } }
    if (selected) { c.strokeStyle = color; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, 22, 0, TAU); c.stroke(); }
}
