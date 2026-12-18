import { hashText, seededRandom } from './space-regions.js';
import { DISCOVERIES } from './salvage.js';
import { LOOSE_MODELS } from './debris-art.js';
import { drawLoot } from './loot-art.js';
import { breakEdges, rockRadius, rockSurface, scatter, weather } from './surface-art.js';

// Procedural artwork for V9-V11, drawn with the same gradients, outlines and glows as the ships,
// consoles and creatures of game.js. Static objects are rasterised once per level of detail.
const TAU = Math.PI * 2, LODS = [24, 48, 96, 192, 384, 640], PAD = 1.36, CACHE_PIXELS = 12_000_000, BUILDS_PER_FRAME = 7;
const cache = new Map();
let cachedPixels = 0, buildsLeft = BUILDS_PER_FRAME;
export function beginArtFrame() { buildsLeft = BUILDS_PER_FRAME; }
export function artCacheStats() { return { sprites: cache.size, pixels: cachedPixels }; }

const poly = (c, points) => { c.beginPath(); points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); };
const rr = (c, x, y, w, h, r) => { r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
const vertical = (c, y0, y1, ...stops) => { const g = c.createLinearGradient(0, y0, 0, y1); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; };
const radial = (c, x, y, r, ...stops) => { const g = c.createRadialGradient(x, y, 0, x, y, Math.max(.01, r)); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; };
const dot = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
const glow = (c, x, y, r, color) => { c.fillStyle = radial(c, x, y, r, `${color}aa`, `${color}33`, `${color}00`); dot(c, x, y, r); };

// ---- Asteroids ---------------------------------------------------------------------------------
const ROCKS = {
    rocky: ['#8d9ca6', '#4c5c68', '#1a252f'], fractured: ['#95959a', '#53535c', '#1d1f29'], ore: ['#96897f', '#5a4c45', '#221d1e'], osmium: ['#8793ad', '#47526c', '#181e30'],
    crystal: ['#7d8fae', '#3f4d6f', '#171c33'], metal: ['#a3b5bc', '#56696f', '#1c2a31'], anomaly: ['#857a9c', '#443b5e', '#171429'], infested: ['#8b9a76', '#4c5b3d', '#1a2419']
};
// V15: what each family looks like under the same light.
const ROCK_LOOK = {
    rocky: { craters: 9, rough: 1 }, fractured: { craters: 4, rough: 1.25 }, ore: { craters: 5, rough: 1.1, veins: { color: '#ff8a3c', core: '#ffd9a0', scale: 2.5, width: .045, from: .42 } },
    osmium: { craters: 5, rough: .9, veins: { color: '#6f8cff', core: '#eef3ff', scale: 3.4, width: .032, from: .47 } }, crystal: { craters: 3, rough: 1, patch: { color: '#4f7fb0', from: .53 }, veins: { color: '#4fd8f0', core: '#dffcff', scale: 2.8, width: .03, from: .52 } },
    metal: { craters: 4, rough: .72, patch: { color: '#8a5a3a', from: .57 } }, anomaly: { craters: 3, rough: 1.15, veins: { color: '#b45cff', core: '#f6d9ff', scale: 2.1, width: .06, from: .38 } }, infested: { craters: 5, rough: 1.05, patch: { color: '#7fa043', from: .46 }, veins: { color: '#a8d94a', core: '#efffb0', scale: 3.1, width: .028, from: .5 } }
};
const OUTLINE_STEPS = 72;
function rockShape(random, family, hx, hy) {
    const radius = rockRadius(random, family); return { radius, outline: Array.from({ length: OUTLINE_STEPS }, (_, i) => { const t = i / OUTLINE_STEPS * TAU, r = radius(t) * .985; return [Math.cos(t) * hx * r, Math.sin(t) * hy * r]; }) };
}
function rockBody(c, rock, hx, hy, random, variant, spent, light, seed) {
    const look = ROCK_LOOK[variant] || ROCK_LOOK.rocky, craters = Array.from({ length: look.craters }, () => { const a = random() * TAU, d = Math.sqrt(random()) * .7; return [Math.cos(a) * d, Math.sin(a) * d, .05 + random() * random() * .2]; });
    if (spent) for (let i = 0; i < 5; i++) { const a = random() * TAU, d = .2 + random() * .4; craters.push([Math.cos(a) * d, Math.sin(a) * d, .13]); }
    const image = rockSurface({ size: Math.min(300, Math.max(16, hx * 2)), ratio: hx / hy, radius: rock.radius, seed, tones: ROCKS[variant] || ROCKS.rocky, light, craters, rough: look.rough, patch: spent ? null : look.patch, veins: spent ? null : look.veins, dim: spent ? .7 : 0 });
    c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(image, -hx, -hy, hx * 2, hy * 2);
}
function crack(c, random, hx, hy, color, width) {
    let a = random() * TAU, x = Math.cos(a) * hx * .85, y = Math.sin(a) * hy * .85; a += Math.PI + (random() - .5);
    c.strokeStyle = color; c.lineWidth = Math.max(.7, width); c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y);
    for (let i = 0; i < 5; i++) { a += (random() - .5) * 1.1; x += Math.cos(a) * hx * .24; y += Math.sin(a) * hy * .24; c.lineTo(x, y); } c.stroke();
}
const spread = (random, count, hx, hy, reach = .6) => Array.from({ length: count }, (_, i) => { const a = i / count * TAU + random() * .9, d = (.22 + random() * .78) * reach; return [Math.cos(a) * hx * d, Math.sin(a) * hy * d, .65 + random() * .7]; });
function nugget(c, x, y, r, random, light, mid, dark, shine) {
    const points = Array.from({ length: 7 }, (_, k) => { const t = k / 7 * TAU, q = r * (.78 + random() * .34); return [x + Math.cos(t) * q, y + Math.sin(t) * q * .82]; });
    glow(c, x, y, r * 2.1, mid); poly(c, points); const g = c.createLinearGradient(x - r, y - r, x + r, y + r); g.addColorStop(0, light); g.addColorStop(.42, mid); g.addColorStop(1, dark); c.fillStyle = g; c.fill(); c.strokeStyle = `${light}bb`; c.lineWidth = Math.max(.6, r * .1); c.stroke();
    c.fillStyle = shine; c.beginPath(); c.ellipse(x - r * .28, y - r * .3, r * .26, r * .14, -.6, 0, TAU); c.fill();
}
function hole(c, x, y, r) { c.fillStyle = radial(c, x, y, r, '#04080ddd', '#0a1219aa', '#0a121900'); c.beginPath(); c.ellipse(x, y, r * 1.1, r * .86, 0, 0, TAU); c.fill(); c.strokeStyle = '#c4d2cf44'; c.lineWidth = Math.max(.6, r * .12); c.beginPath(); c.ellipse(x, y, r, r * .78, 0, .2, 2.7); c.stroke(); }
function prismCluster(c, x, y, size, random, colors) {
    const count = 3 + Math.floor(random() * 3), lean = random() * TAU;
    glow(c, x, y, size * 1.5, colors[1]);
    for (let i = 0; i < count; i++) {
        const a = lean + (i - (count - 1) / 2) * .5 + (random() - .5) * .25, l = size * (.75 + random() * .6), w = size * (.17 + random() * .09);
        c.save(); c.translate(x, y); c.rotate(a);
        const g = c.createLinearGradient(-w, 0, w, 0); g.addColorStop(0, colors[0]); g.addColorStop(.45, colors[1]); g.addColorStop(1, colors[2]);
        poly(c, [[-w, 0], [-w, -l * .74], [0, -l], [w, -l * .74], [w, 0], [0, w * .7]]); c.fillStyle = g; c.fill(); c.strokeStyle = '#f0ffffaa'; c.lineWidth = Math.max(.6, w * .13); c.stroke();
        c.strokeStyle = '#ffffff88'; c.beginPath(); c.moveTo(-w * .25, -l * .1); c.lineTo(-w * .25, -l * .76); c.lineTo(0, -l); c.stroke(); c.restore();
    }
}
function drawAsteroid(c, entity, hx, hy, detail, light) {
    const random = seededRandom(hashText(entity.id)); for (let i = 0; i < 4; i++) random();
    const variant = entity.model.startsWith('asteroid-') ? entity.model.slice(9) : 'rocky', left = remaining(entity), spent = left <= 0, tones = ROCKS[variant] || ROCKS.rocky;
    
    const seed = hashText(entity.id) & 32767, family = variant === 'metal' ? 2 : variant === 'fractured' ? 2 : seed % 5;
    if (variant === 'fractured') {
        const turn = random() * TAU, pieces = 3, rock = rockShape(random, family, hx * .94, hy * .94), body = document.createElement('canvas'); body.width = Math.ceil(hx * 2.1); body.height = Math.ceil(hy * 2.1); const b = body.getContext('2d'); b.translate(body.width / 2, body.height / 2); rockBody(b, rock, hx * .94, hy * .94, random, variant, spent, light, seed);
        if (entity.state?.volatile && !spent) { c.fillStyle = radial(c, 0, 0, hx * .8, '#ffcf8f', '#ff7a3ccc', '#ff7a3c00'); dot(c, 0, 0, hx * .8); }
        for (let i = 0; i < pieces; i++) {
            const a = turn + i / pieces * TAU, e = turn + (i + 1) / pieces * TAU, mid = (a + e) / 2, far = hx * 3, jag = k => [Math.cos(a) * hx * k + Math.sin(k * 23 + i) * hx * .05, Math.sin(a) * hy * k + Math.cos(k * 17 + i) * hy * .05], jag2 = k => { const n = (i + 1) % pieces; return [Math.cos(e) * hx * k + Math.sin(k * 23 + n) * hx * .05, Math.sin(e) * hy * k + Math.cos(k * 17 + n) * hy * .05]; };
            c.save(); c.translate(Math.cos(mid) * hx * .075, Math.sin(mid) * hy * .075); const cut = [[0, 0], jag(.25), jag(.5), jag(.75), jag(1.1), [Math.cos(a) * far, Math.sin(a) * far], [Math.cos(mid) * far, Math.sin(mid) * far], [Math.cos(e) * far, Math.sin(e) * far], jag2(1.1), jag2(.75), jag2(.5), jag2(.25)]; poly(c, cut); c.clip(); c.drawImage(body, -body.width / 2, -body.height / 2);
            poly(c, rock.outline); c.clip(); c.lineJoin = 'round'; c.strokeStyle = '#05090e'; c.lineWidth = Math.max(1.4, hx * .05); poly(c, cut); c.stroke(); c.strokeStyle = entity.state?.volatile && !spent ? '#ffac6c' : '#d9d6cf77'; c.lineWidth = Math.max(.8, hx * .016); poly(c, cut); c.stroke(); c.restore();
        }
        if (!spent && detail > 0) spread(random, 3, hx, hy, .62).forEach(([x, y, s], i) => i < left * 3 ? nugget(c, x, y, hx * .075 * s, random, '#ffe0b8', '#c8875a', '#5c3626', '#fff6e2aa') : hole(c, x, y, hx * .08));
        return;
    }
    const rock = rockShape(random, family, hx * .98, hy * .98), outline = rock.outline;
    if (variant === 'crystal' && !spent) for (const [x, y, s] of spread(random, 5, hx, hy, 1).slice(0, Math.ceil(left * 5))) prismCluster(c, x * .88, y * .88, hx * .36 * s, random, ['#e4ffff', '#62cfe8', '#4a45b9']);
    rockBody(c, rock, hx * .98, hy * .98, random, variant, spent, light, seed);
    if (spent && detail > 0) { c.save(); poly(c, outline); c.clip(); for (let i = 0; i < 4; i++) crack(c, random, hx, hy, '#05090ecc', hx * .02); c.restore(); }
    const marks = spread(random, variant === 'osmium' ? 5 : variant === 'ore' ? 8 : variant === 'rocky' ? 3 : 5, hx, hy, .68), visible = Math.ceil(left * marks.length);
    c.save(); poly(c, outline); c.clip();
    if (variant === 'ore' || variant === 'osmium') {
        const colors = variant === 'ore' ? ['#ffe2bb', '#dd9157', '#6d3a24', '#fffaeebb'] : ['#f2f6ff', '#8fa6ff', '#39468f', '#ffffffdd'];
        if (!spent && detail > 0) { c.strokeStyle = `${colors[1]}99`; c.lineCap = 'round'; c.lineWidth = Math.max(1, hx * .035); for (let i = 0; i + 1 < visible; i += 1) { const [x, y] = marks[i], [u, v] = marks[i + 1]; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo((x + u) / 2 + (random() - .5) * hx * .4, (y + v) / 2 + (random() - .5) * hy * .4, u, v); c.stroke(); } }
        marks.forEach(([x, y, s], i) => i < visible ? nugget(c, x, y, hx * (variant === 'ore' ? .105 : .1) * s, random, ...colors) : hole(c, x, y, hx * .1 * s));
        if (variant === 'osmium' && !spent) { c.strokeStyle = '#f4f7ffcc'; c.lineWidth = Math.max(.7, hx * .012); marks.slice(0, Math.min(2, visible)).forEach(([x, y]) => { const s = hx * .17; c.beginPath(); c.moveTo(x - s, y); c.lineTo(x + s, y); c.moveTo(x, y - s); c.lineTo(x, y + s); c.stroke(); }); }
    } else if (variant === 'crystal') marks.forEach(([x, y, s], i) => i < visible ? prismCluster(c, x * .8, y * .8, hx * .24 * s, random, ['#e2ffff', '#66dcea', '#6a5fd6']) : hole(c, x, y, hx * .1 * s));
    else if (variant === 'metal') {
        marks.forEach(([x, y, s], i) => {
            if (i >= visible) { hole(c, x, y, hx * .13 * s); return; }
            c.save(); c.translate(x, y); c.rotate((random() - .5) * 1.3); const w = hx * .23 * s, h = hy * .22 * s; poly(c, [[-w, -h * .7], [-w * .2, -h], [w, -h * .5], [w * .8, h * .8], [-w * .5, h]]); c.fillStyle = vertical(c, -h, h, '#e0e9e4', '#7f969c', '#33474f'); c.fill(); c.strokeStyle = '#dbe6e0aa'; c.lineWidth = Math.max(.7, w * .05); c.stroke();
            if (detail > 0) { c.strokeStyle = '#1b2a32aa'; c.beginPath(); c.moveTo(-w * .7, -h * .1); c.lineTo(w * .7, h * .12); c.stroke(); c.fillStyle = '#223640'; for (const [u, v] of [[-.65, -.45], [.55, -.3], [.45, .5], [-.4, .62]]) dot(c, w * u, h * v, Math.max(.6, w * .07)); c.fillStyle = '#ffac7b'; c.fillRect(-w * .3, h * .3, w * .45, Math.max(1, h * .1)); }
            c.restore();
        });
    } else if (variant === 'anomaly') {
        c.shadowColor = '#c46bff'; c.shadowBlur = spent ? 0 : hx * .25; for (let i = 0; i < 4; i++) crack(c, random, hx, hy, spent ? '#2a2038' : i % 2 ? '#f0b8ff' : '#b06bff', hx * .04); c.shadowBlur = 0;
        if (!spent) { glow(c, 0, 0, hx * .62, '#c06bff'); poly(c, [[0, -hy * .42], [hx * .16, 0], [0, hy * .4], [-hx * .16, 0]]); c.fillStyle = vertical(c, -hy * .4, hy * .4, '#fff0ff', '#cf80ff', '#5a2fa0'); c.fill(); c.strokeStyle = '#fbe6ff'; c.lineWidth = Math.max(.8, hx * .015); c.stroke(); }
    } else if (variant === 'infested') {
        marks.forEach(([x, y, s], i) => { if (i >= visible) { hole(c, x, y, hx * .1 * s); return; } const r = hx * .13 * s; glow(c, x, y, r * 1.9, '#b4e55a'); c.fillStyle = radial(c, x - r * .3, y - r * .35, r * 1.2, '#f1ffb5', '#a2c64c', '#3c5425'); c.beginPath(); c.ellipse(x, y, r, r * .86, 0, 0, TAU); c.fill(); c.strokeStyle = '#dff59a99'; c.lineWidth = Math.max(.6, r * .08); c.stroke(); c.fillStyle = '#33461faa'; for (let k = 0; k < 3; k++) dot(c, x + (random() - .5) * r, y + (random() - .5) * r, r * .13); });
        if (detail > 0 && !spent) { c.strokeStyle = '#a5c85a66'; c.lineWidth = Math.max(.8, hx * .018); for (let i = 1; i < visible; i++) { c.beginPath(); c.moveTo(marks[i - 1][0], marks[i - 1][1]); c.quadraticCurveTo(0, 0, marks[i][0], marks[i][1]); c.stroke(); } }
    } else if (!spent && detail > 0) marks.forEach(([x, y, s], i) => i < visible ? nugget(c, x, y, hx * .055 * s, random, '#f1dcc4', '#b98560', '#57382b', '#fff8ee88') : hole(c, x, y, hx * .07));
    c.restore();
    if (variant === 'anomaly' && !spent) for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + random() * .5, x = Math.cos(a) * hx * 1.14, y = Math.sin(a) * hy * 1.14, s = hx * (.045 + random() * .05); c.fillStyle = '#d99bff'; c.shadowColor = '#b35cff'; c.shadowBlur = s * 2; poly(c, [[x, y - s * 1.5], [x + s, y], [x, y + s * 1.5], [x - s, y]]); c.fill(); c.shadowBlur = 0; }
}

// ---- Debris, containers, tanks and wreck remains -------------------------------------------------
const steel = (c, hy, top = '#9db0b4', mid = '#52686f', low = '#1b2b34') => vertical(c, -hy, hy, top, mid, low);
const rivets = (c, points, r) => { for (const [x, y] of points) { c.fillStyle = '#14232b'; dot(c, x, y, r); c.strokeStyle = '#cddad477'; c.lineWidth = Math.max(.4, r * .4); c.stroke(); } };
function torn(c, points, w) { c.strokeStyle = '#ffac7b'; c.shadowColor = '#ff7d45'; c.shadowBlur = w * 3; c.lineWidth = w; c.lineJoin = 'round'; c.beginPath(); points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); c.shadowBlur = 0; }
const outlineOf = (c, w, color = '#a8c0bf') => { c.strokeStyle = color; c.lineWidth = Math.max(.9, w); c.lineJoin = 'round'; c.stroke(); };

const DEBRIS_ART = {
    ...LOOSE_MODELS,
    'hull-plate'(c, x, y, r, d) {
        const p = [[-x, -y * .5], [-x * .45, -y * .95], [x * .2, -y * .78], [x * .62, -y], [x, -y * .2], [x * .74, y * .3], [x * .9, y * .8], [x * .1, y * .7], [-x * .34, y], [-x * .86, y * .42]];
        poly(c, p); c.fillStyle = steel(c, y, '#8ea4aa', '#4d646d', '#1c2d37'); c.fill(); outlineOf(c, x * .04);
        c.save(); poly(c, p); c.clip(); c.strokeStyle = '#0f1d2699'; c.lineWidth = x * .05; for (const u of [-.42, .12, .6]) { c.beginPath(); c.moveTo(x * u, -y); c.lineTo(x * (u + .07), y); c.stroke(); } c.strokeStyle = '#d5e3df3a'; c.beginPath(); c.moveTo(-x, -y * .1); c.lineTo(x, y * .12); c.stroke(); c.restore();
        torn(c, [p[4], p[5], p[6]], x * .05); if (d) rivets(c, [[-x * .7, -y * .3], [-x * .2, -y * .55], [x * .4, -y * .55], [-x * .55, y * .35], [x * .35, y * .4]], x * .035);
    },
    'armor-slab'(c, x, y, r, d) {
        const p = [[-x, -y * .35], [-x * .62, -y], [x * .5, -y], [x, -y * .3], [x * .72, y * .62], [x * .2, y], [-x * .72, y * .82]];
        c.save(); c.translate(x * .04, y * .1); poly(c, p); c.fillStyle = '#0c161d'; c.fill(); c.restore();
        poly(c, p); c.fillStyle = steel(c, y, '#c9b88c', '#7a6b4d', '#2d2a24'); c.fill(); outlineOf(c, x * .04, '#e6d6a8');
        poly(c, p.map(([u, v]) => [u * .76, v * .72])); c.fillStyle = steel(c, y, '#a08e66', '#5c5140', '#26241f'); c.fill(); outlineOf(c, x * .025, '#d9c68f88');
        c.save(); poly(c, p.map(([u, v]) => [u * .76, v * .72])); c.clip(); c.fillStyle = '#f0c05a66'; for (let i = -3; i < 5; i++) { poly(c, [[i * x * .3, y * .3], [i * x * .3 + x * .13, y * .3], [i * x * .3 - x * .05, y * .72], [i * x * .3 - x * .18, y * .72]]); c.fill(); } c.restore();
        if (d) rivets(c, p.map(([u, v]) => [u * .87, v * .85]), x * .035);
    },
    'hull-rib'(c, x, y, r, d) {
        for (const s of [-1, 1]) { c.strokeStyle = '#1a2a33'; c.lineWidth = y * .34; c.lineCap = 'butt'; c.beginPath(); c.ellipse(0, y * 1.1, x * .94, y * (s > 0 ? 1.8 : 1.05), 0, Math.PI * 1.08, Math.PI * 1.92); c.stroke(); c.strokeStyle = s > 0 ? '#8ba2a8' : '#647c85'; c.lineWidth = y * .2; c.stroke(); }
        c.strokeStyle = '#9fb5b6'; c.lineWidth = x * .045; for (let i = -3; i <= 3; i++) { const a = Math.PI * 1.5 + i * .34; c.beginPath(); c.moveTo(Math.cos(a) * x * .9, y * 1.1 + Math.sin(a) * y * 1.75); c.lineTo(Math.cos(a + .1) * x * .9, y * 1.1 + Math.sin(a + .1) * y * 1.08); c.stroke(); }
        torn(c, [[-x * .97, y * .46], [-x * .84, y * .6], [-x * .9, y * .78]], x * .03); torn(c, [[x * .95, y * .5], [x * .84, y * .66], [x * .9, y * .84]], x * .03);
    },
    'engine-part'(c, x, y, r, d) {
        rr(c, -x * .95, -y * .55, x * 1.05, y * 1.1, y * .2); c.fillStyle = steel(c, y); c.fill(); outlineOf(c, x * .035);
        poly(c, [[x * .08, -y * .6], [x * .95, -y * .98], [x * .95, y * .98], [x * .08, y * .6]]); c.fillStyle = vertical(c, -y, y, '#798f97', '#2b3f49', '#101b23'); c.fill(); outlineOf(c, x * .035);
        c.fillStyle = radial(c, x * .84, 0, y * .95, '#ffbd7c88', '#c9683c55', '#10182000'); c.beginPath(); c.ellipse(x * .86, 0, x * .12, y * .82, 0, 0, TAU); c.fill();
        c.strokeStyle = '#0e1b23'; c.lineWidth = x * .05; for (const u of [-.72, -.5, -.28, -.06]) { c.beginPath(); c.moveTo(x * u, -y * .5); c.lineTo(x * u, y * .5); c.stroke(); }
        c.fillStyle = '#86e0a8'; c.shadowColor = '#86e0a8'; c.shadowBlur = x * .1; c.fillRect(-x * .84, -y * .1, x * .05, y * .22); c.shadowBlur = 0; torn(c, [[-x * .95, -y * .3], [-x * .84, -y * .05], [-x * .96, y * .25]], x * .04);
    },
    'circuit-rack'(c, x, y, r, d) {
        rr(c, -x * .94, -y * .92, x * 1.88, y * 1.84, x * .12); c.fillStyle = steel(c, y, '#82999b', '#405761', '#1b2c35'); c.fill(); outlineOf(c, x * .05);
        for (let i = 0; i < 4; i++) { const v = -y * .72 + i * y * .38; rr(c, -x * .78, v, x * 1.56, y * .28, x * .04); c.fillStyle = i === 2 ? '#0b151b' : '#17303a'; c.fill(); c.strokeStyle = '#6cd9c255'; c.lineWidth = x * .02; c.stroke(); if (i === 2) continue; for (let k = 0; k < 5; k++) { const on = r() < .55; c.fillStyle = on ? (r() < .7 ? '#7ce5ce' : '#f0c783') : '#2a424b'; if (on) { c.shadowColor = c.fillStyle; c.shadowBlur = x * .12; } c.fillRect(-x * .66 + k * x * .29, v + y * .09, x * .14, y * .1); c.shadowBlur = 0; } }
        torn(c, [[x * .5, -y * .92], [x * .62, -y * .7], [x * .9, -y * .62]], x * .05);
    },
    'cable-coil'(c, x, y, r, d) {
        for (const [q, color] of [[.84, '#a0633e'], [.66, '#56707a'], [.5, '#c48a4f'], [.34, '#3f8c86']]) { c.strokeStyle = '#0d171d'; c.lineWidth = x * .2; c.beginPath(); c.ellipse(0, 0, x * q, y * q, q * 2, 0, TAU); c.stroke(); c.strokeStyle = color; c.lineWidth = x * .13; c.stroke(); c.strokeStyle = '#fff3d93a'; c.lineWidth = x * .03; c.beginPath(); c.ellipse(-x * .02, -y * .04, x * q, y * q, q * 2, 3.4, 5.4); c.stroke(); }
        c.strokeStyle = '#c48a4f'; c.lineWidth = x * .1; c.lineCap = 'round'; c.beginPath(); c.moveTo(x * .7, y * .4); c.quadraticCurveTo(x * 1.05, y * .7, x * .86, y * .98); c.stroke(); c.fillStyle = '#ffe4a8'; c.shadowColor = '#ffb85a'; c.shadowBlur = x * .25; dot(c, x * .86, y * .97, x * .06); c.shadowBlur = 0;
    },
    'module-broken'(c, x, y, r, d) {
        rr(c, -x * .95, -y * .85, x * 1.9, y * 1.7, x * .16); c.fillStyle = steel(c, y, '#82999b', '#405761', '#22343e'); c.fill(); outlineOf(c, x * .04); rr(c, -x * .74, -y * .62, x * 1.48, y * .94, x * .08); c.fillStyle = vertical(c, -y * .6, y * .3, '#e6a67b', '#643f40', '#2a2229'); c.fill(); outlineOf(c, x * .03, '#ef906d');
        c.strokeStyle = '#fff0dcaa'; c.lineWidth = x * .025; c.beginPath(); c.moveTo(-x * .2, -y * .6); c.lineTo(x * .02, -y * .2); c.lineTo(-x * .22, y * .02); c.lineTo(x * .12, y * .3); c.moveTo(x * .02, -y * .2); c.lineTo(x * .5, -y * .34); c.stroke();
        for (let i = 0; i < 4; i++) { c.fillStyle = i === 1 ? '#e89a70' : '#93aaa9'; c.fillRect(-x * .66 + i * x * .34, y * .5, x * .2, y * .12); }
    },
    'crate-standard'(c, x, y, r, d, s) { crate(c, x, y, s, '#b89562', '#7b6040', '#3b2f24', '#e6cb94', '#72d7e9'); },
    'crate-tech'(c, x, y, r, d, s) {
        crate(c, x, y, s, '#7fa4ad', '#3f5f6b', '#1b303a', '#b4dde0', '#86e0a8'); if (s.opened) return;
        for (let i = 0; i < 3; i++) { c.fillStyle = i === 1 ? '#86e0a8' : '#4f7f86'; c.shadowColor = '#86e0a8'; c.shadowBlur = i === 1 ? x * .2 : 0; c.fillRect(-x * .5 + i * x * .38, -y * .48, x * .24, y * .12); } c.shadowBlur = 0;
    },
    'crate-damaged'(c, x, y, r, d, s) {
        crate(c, x, y, { ...s, opened: true }, '#94805f', '#5f4d39', '#2d261f', '#c9b284', '#ff9a62'); torn(c, [[x * .3, -y * .9], [x * .48, -y * .5], [x * .9, -y * .36]], x * .05); torn(c, [[-x * .9, y * .3], [-x * .58, y * .46], [-x * .5, y * .9]], x * .05);
    },
    'container-storage'(c, x, y, r, d, s) {
        c.fillStyle = '#050c12aa'; rr(c, -x * .96, -y * .8, x * 1.96, y * 1.76, y * .14); c.fill(); rr(c, -x * .97, -y * .9, x * 1.94, y * 1.74, y * .14); c.fillStyle = steel(c, y, '#6f9aa2', '#37565f', '#172a33'); c.fill(); outlineOf(c, x * .025, '#a4cdd0');
        c.strokeStyle = '#0d1b2299'; c.lineWidth = x * .035; for (let i = -5; i <= 5; i++) { c.beginPath(); c.moveTo(i * x * .165, -y * .74); c.lineTo(i * x * .165, y * .68); c.stroke(); }
        c.fillStyle = '#e4c68d'; c.fillRect(-x * .9, -y * .16, x * .42, y * .24); c.fillStyle = '#1a2a31'; c.fillRect(-x * .84, -y * .09, x * .12, y * .1); c.fillRect(-x * .66, -y * .09, x * .12, y * .1);
        if (s.opened) { rr(c, x * .3, -y * .7, x * .56, y * 1.34, y * .08); c.fillStyle = '#04090d'; c.fill(); outlineOf(c, x * .025, '#82a6ab'); if (!s.empty) glow(c, x * .58, 0, y * .7, '#f0d18e'); poly(c, [[x * .86, -y * .9], [x * 1.16, -y * .72], [x * 1.16, y * .6], [x * .86, y * .84]]); c.fillStyle = '#2c474f'; c.fill(); outlineOf(c, x * .02); }
        else { c.fillStyle = '#72d7e9'; c.shadowColor = '#72d7e9'; c.shadowBlur = y * .3; c.fillRect(x * .74, -y * .22, x * .05, y * .44); c.shadowBlur = 0; }
    },
    'container-rare'(c, x, y, r, d, s) {
        const hex = k => Array.from({ length: 8 }, (_, i) => { const a = (i + .5) / 8 * TAU; return [Math.cos(a) * x * k, Math.sin(a) * y * k]; });
        glow(c, 0, 0, x * 1.25, s.opened && s.empty ? '#5b6a78' : '#b48bff'); poly(c, hex(1)); c.fillStyle = steel(c, y, '#a69ac4', '#524a78', '#1d1a33'); c.fill(); outlineOf(c, x * .04, '#dccdff'); poly(c, hex(.74)); c.fillStyle = s.opened ? '#080812' : steel(c, y, '#6f659a', '#352f57', '#17142b'); c.fill(); outlineOf(c, x * .03, '#f0d18e');
        if (s.opened) { if (!s.empty) glow(c, 0, 0, x * .62, '#f3d9a0'); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .4; c.save(); c.rotate(a); c.translate(x * .88, 0); rr(c, 0, -y * .24, x * .2, y * .48, x * .04); c.fillStyle = '#4b4370'; c.fill(); outlineOf(c, x * .02, '#cdbdf5'); c.restore(); } }
        else { c.strokeStyle = '#f0d18e'; c.lineWidth = x * .05; c.beginPath(); c.arc(0, 0, x * .3, 0, TAU); c.stroke(); c.fillStyle = '#ffe9b8'; c.shadowColor = '#f0c060'; c.shadowBlur = x * .3; dot(c, 0, 0, x * .12); c.shadowBlur = 0; for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .785; c.beginPath(); c.moveTo(Math.cos(a) * x * .3, Math.sin(a) * y * .3); c.lineTo(Math.cos(a) * x * .66, Math.sin(a) * y * .66); c.stroke(); } }
    },
    'tank-small': tank, 'tank-medium': tank, 'tank-large': tank,
    'tank-wreck'(c, x, y, r, d, s) {
        c.fillStyle = '#2a3e47'; for (const u of [-.55, .5]) { rr(c, x * u - x * .07, -y * 1.04, x * .14, y * 2.08, y * .1); c.fill(); outlineOf(c, x * .018, '#8da6a6'); } c.save(); c.scale(.94, .86); tank(c, x, y, r, d, s); c.restore();
        if (s.damaged) { torn(c, [[-x * .3, -y * .74], [-x * .16, -y * .36], [-x * .3, -y * .04], [-x * .12, y * .26]], x * .035); c.fillStyle = '#05090dcc'; c.beginPath(); c.ellipse(-x * .2, -y * .3, x * .05, y * .14, .3, 0, TAU); c.fill(); }
    },
    'crate-military'(c, x, y, r, d, s) { crate(c, x, y, s, '#8f9a76', '#4f5a42', '#22291f', '#c9d3a4', s.locked ? '#ff796c' : '#b4e58a'); if (s.opened) return; c.save(); rr(c, -x * .92, -y * .92, x * 1.84, y * 1.8, x * .14); c.clip(); c.fillStyle = '#f0c05a88'; for (let i = -3; i < 5; i++) { poly(c, [[i * x * .32, y * .52], [i * x * .32 + x * .15, y * .52], [i * x * .32 - x * .02, y * .86], [i * x * .32 - x * .17, y * .86]]); c.fill(); } c.restore(); lockMark(c, x, y, s); },
    'chest-tech'(c, x, y, r, d, s) {
        const p = [[-x * .95, -y * .3], [-x * .62, -y * .92], [x * .62, -y * .92], [x * .95, -y * .3], [x * .95, y * .62], [x * .7, y * .92], [-x * .7, y * .92], [-x * .95, y * .62]]; glow(c, 0, 0, x * 1.15, s.opened && s.empty ? '#5b6a78' : '#66dcea'); poly(c, p); c.fillStyle = steel(c, y, '#a9cbd2', '#3c6473', '#122632'); c.fill(); outlineOf(c, x * .04, '#bdeef2');
        poly(c, p.map(([u, v]) => [u * .74, v * .72])); c.fillStyle = s.opened ? '#050b10' : steel(c, y, '#5f8c98', '#23424e', '#0f1f28'); c.fill(); outlineOf(c, x * .025, '#7ee6f2'); if (s.opened) { if (!s.empty) { glow(c, 0, 0, x * .6, '#7ee6f2'); prismCluster(c, 0, y * .28, x * .34, r, ['#e2ffff', '#66dcea', '#6a5fd6']); } return; }
        c.strokeStyle = '#7ee6f2aa'; c.lineWidth = x * .03; for (const q of [-1, 1]) { c.beginPath(); c.moveTo(q * x * .2, 0); c.lineTo(q * x * .46, 0); c.lineTo(q * x * .58, y * .34); c.stroke(); dot(c, q * x * .58, y * .34, x * .035); } lockMark(c, x, y, s, '#7ee6f2');
    },
    'container-industrial'(c, x, y, r, d, s) {
        c.fillStyle = '#050c12aa'; rr(c, -x * .96, -y * .8, x * 1.96, y * 1.76, y * .1); c.fill(); rr(c, -x * .97, -y * .92, x * 1.94, y * 1.8, y * .1); c.fillStyle = steel(c, y, '#c98a5c', '#80502f', '#38231a'); c.fill(); outlineOf(c, x * .025, '#e9b68c'); c.strokeStyle = '#2b170daa'; c.lineWidth = x * .03; for (let i = -4; i <= 4; i++) { c.beginPath(); c.moveTo(i * x * .2, -y * .78); c.lineTo(i * x * .2, y * .74); c.stroke(); }
        c.fillStyle = '#e9e1cf'; c.fillRect(-x * .86, -y * .3, x * .3, y * .34); c.fillStyle = '#80502f'; for (let i = 0; i < 4; i++) c.fillRect(-x * .82 + i * x * .06, -y * .24, x * .03, y * .22); for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { c.fillStyle = '#2a343a'; c.fillRect(u * x * .97 - (u > 0 ? x * .09 : 0), v * y * .9 - (v > 0 ? y * .2 : 0), x * .09, y * .2); }
        if (s.opened) { rr(c, x * .22, -y * .72, x * .6, y * 1.42, y * .06); c.fillStyle = '#04080c'; c.fill(); outlineOf(c, x * .02, '#e9b68c'); if (!s.empty) { glow(c, x * .52, 0, y * .72, '#f0c783'); nugget(c, x * .45, y * .16, y * .24, r, '#ffe2bb', '#dd9157', '#6d3a24', '#fffaeebb'); nugget(c, x * .62, -y * .14, y * .2, r, '#f0fbff', '#9fc6d6', '#3e6474', '#ffffffaa'); } } else { c.fillStyle = '#86e0a8'; c.shadowColor = '#86e0a8'; c.shadowBlur = y * .3; c.fillRect(x * .84, -y * .12, x * .04, y * .26); c.shadowBlur = 0; }
    },
    'storage-module'(c, x, y, r, d, s) {
        for (const q of [-1, 1]) { rr(c, q * x * .86 - x * .12, -y * .36, x * .24, y * .72, x * .05); c.fillStyle = steel(c, y, '#6d858c', '#34474f', '#141f27'); c.fill(); outlineOf(c, x * .02, '#93acb0'); } const p = Array.from({ length: 8 }, (_, i) => { const a = (i + .5) / 8 * TAU; return [Math.cos(a) * x * .88, Math.sin(a) * y]; }); poly(c, p); c.fillStyle = steel(c, y, '#b4c4c4', '#5c747b', '#1f3039'); c.fill(); outlineOf(c, x * .03, '#d3e2df');
        c.fillStyle = s.opened ? '#050b10' : vertical(c, -y * .5, y * .5, '#3b5963', '#172a34'); c.beginPath(); c.ellipse(0, 0, x * .5, y * .56, 0, 0, TAU); c.fill(); outlineOf(c, x * .035, '#9fd9dd'); if (s.opened) { if (!s.empty) { glow(c, 0, 0, x * .5, '#73d6d2'); for (const [u, v, k] of [[-.18, .1, '#73d6d2'], [.16, .14, '#ddb077'], [0, -.18, '#73d6d2']]) { c.fillStyle = k; rr(c, x * u - x * .1, y * v - y * .1, x * .2, y * .2, x * .04); c.fill(); } } return; }
        c.strokeStyle = '#b4dde0'; c.lineWidth = x * .05; c.beginPath(); c.arc(0, 0, Math.min(x, y) * .28, 0, TAU); c.stroke(); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .4; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * x * .25, Math.sin(a) * y * .3); c.stroke(); } if (d) rivets(c, p.map(([u, v]) => [u * .84, v * .82]), x * .03);
    },
    capsule(c, x, y, r, d, s) {
        c.fillStyle = '#050c12aa'; rr(c, -x * .9, -y * .74, x * 1.84, y * 1.72, y * .8); c.fill(); rr(c, -x * .95, -y * .9, x * 1.9, y * 1.8, y * .86); c.fillStyle = steel(c, y, '#eef2ea', '#a3b1ae', '#45565b'); c.fill(); outlineOf(c, x * .03, '#f5faf2'); c.fillStyle = '#e8794f'; c.fillRect(-x * .5, -y * .88, x * .14, y * 1.76); c.fillRect(x * .44, -y * .88, x * .08, y * 1.76);
        rr(c, -x * .28, -y * .52, x * .64, y * 1.04, y * .3); c.fillStyle = s.opened ? '#050b10' : vertical(c, -y * .5, y * .5, '#8fe6ee', '#2b7c90', '#123844'); c.fill(); outlineOf(c, x * .025, '#dffafa'); if (s.opened) { if (!s.empty) { glow(c, x * .04, 0, x * .4, '#86e0a8'); c.fillStyle = '#86e0a8'; c.fillRect(-x * .02, -y * .26, x * .12, y * .52); c.fillRect(-x * .1, -y * .1, x * .28, y * .2); } } else { c.fillStyle = '#ffffff77'; c.beginPath(); c.ellipse(-x * .06, -y * .24, x * .12, y * .1, -.3, 0, TAU); c.fill(); c.fillStyle = '#ff796c'; c.shadowColor = '#ff796c'; c.shadowBlur = x * .2; dot(c, x * .74, 0, x * .05); c.shadowBlur = 0; }
    },
    'fuel-canister'(c, x, y, r, d, s) {
        for (const v of [-.48, .48]) { rr(c, -x * .92, y * v - y * .4, x * 1.84, y * .8, y * .34); c.fillStyle = vertical(c, y * v - y * .4, y * v + y * .4, '#ffd79b', '#c4793a', '#4d2a17'); c.fill(); outlineOf(c, x * .04, '#ffe6bd'); c.fillStyle = '#17262e'; c.fillRect(x * .66, y * v - y * .14, x * .2, y * .28); } c.fillStyle = '#2a343a'; for (const u of [-.5, .3]) c.fillRect(x * u, -y * .94, x * .14, y * 1.88);
        if (s.opened) { c.fillStyle = s.empty ? '#1a242a' : '#ffc47b'; c.shadowColor = '#ffc47b'; c.shadowBlur = s.empty ? 0 : x * .3; dot(c, -x * .1, 0, x * .16); c.shadowBlur = 0; outlineOf(c, x * .03, '#0d171d'); } else { c.fillStyle = '#0f1a21'; dot(c, -x * .1, 0, x * .18); c.fillStyle = '#ffc47b'; poly(c, [[-x * .1, -y * .22], [x * .0, y * .05], [-x * .1, y * .2], [-x * .2, y * .05]]); c.fill(); }
    },
    'energy-cell'(c, x, y, r, d, s) {
        const spent = s.opened && s.empty, tint = spent ? '#5b6a78' : '#7ee6f2'; glow(c, 0, 0, x * 1.2, tint); rr(c, -x * .92, -y * .72, x * 1.84, y * 1.44, y * .24); c.fillStyle = steel(c, y, '#9fb4bd', '#3d5560', '#14232c'); c.fill(); outlineOf(c, x * .035, tint); rr(c, -x * .62, -y * .42, x * 1.24, y * .84, y * .2); c.fillStyle = '#071219'; c.fill(); outlineOf(c, x * .02, '#0d1b22');
        if (!spent) for (let i = 0; i < 4; i++) { c.fillStyle = vertical(c, -y * .34, y * .34, '#eaffff', '#62cfe8', '#2f6f9e'); c.shadowColor = tint; c.shadowBlur = x * .18; c.fillRect(-x * .54 + i * x * .29, -y * .32, x * .18, y * .64); } c.shadowBlur = 0; c.fillStyle = '#d9c17f'; for (const q of [-1, 1]) c.fillRect(q * x * .96 - (q > 0 ? x * .1 : 0), -y * .26, x * .1, y * .52);
    },
    relic(c, x, y, r, d, s) {
        const tint = s.opened ? '#6d7c88' : DISCOVERIES[s.discovery]?.tint || '#f0d18e'; glow(c, 0, 0, x * 1.35, tint); c.strokeStyle = `${tint}cc`; c.lineWidth = x * .035; for (let i = 0; i < 3; i++) { c.beginPath(); c.ellipse(0, 0, x * .96, y * .34, i / 3 * Math.PI, 0, TAU); c.stroke(); }
        const p = Array.from({ length: 6 }, (_, i) => [Math.cos(i / 6 * TAU + .52) * x * .5, Math.sin(i / 6 * TAU + .52) * y * .56]); poly(c, p); c.fillStyle = steel(c, y * .6, '#e8e6d8', '#6a6f7d', '#1d2230'); c.fill(); outlineOf(c, x * .04, tint); poly(c, p.map(([u, v]) => [u * .58, v * .58])); c.fillStyle = s.opened ? '#0a1016' : radial(c, 0, 0, x * .32, '#ffffff', tint, `${tint}66`); c.fill(); outlineOf(c, x * .025, '#f8f4e4');
    },
    'shuttle-half'(c, x, y, r, d, s) {
        const p = [[x, 0], [x * .78, -y * .34], [x * .34, -y * .58], [x * .1, -y * .96], [-x * .3, -y * .9], [-x * .42, -y * .56], [-x * .66, -y * .62], [-x * .56, -y * .26], [-x * .82, -y * .1], [-x * .6, y * .14], [-x * .9, y * .36], [-x * .5, y * .6], [-x * .26, y * .92], [x * .14, y * .9], [x * .36, y * .56], [x * .78, y * .34]];
        shipSkin(c, p, x, y, '#b0b9bb'); poly(c, [[x * .88, 0], [x * .68, -y * .22], [x * .4, -y * .26], [x * .4, y * .26], [x * .68, y * .22]]); c.fillStyle = vertical(c, -y * .26, y * .26, '#3c6f7c', '#12313d', '#0a1820'); c.fill(); outlineOf(c, x * .012, '#8cc9cf'); c.strokeStyle = '#cdeef066'; c.beginPath(); c.moveTo(x * .52, -y * .2); c.lineTo(x * .66, y * .16); c.stroke();
        for (const v of [-.32, .32]) for (let i = 0; i < 3; i++) { c.fillStyle = '#0a161d'; c.beginPath(); c.ellipse(x * (.18 - i * .2), y * v, x * .045, y * .06, 0, 0, TAU); c.fill(); outlineOf(c, x * .008, '#9cbac077'); } torn(c, p.slice(5, 12), x * .02);
    },
    'wreck-section'(c, x, y, r, d, s) {
        const p = [[-x * .92, -y * .36], [-x * .6, -y * .88], [-x * .1, -y * .74], [x * .22, -y], [x * .56, -y * .66], [x * .48, -y * .3], [x * .94, -y * .16], [x * .74, y * .22], [x, y * .5], [x * .42, y * .74], [x * .2, y * .52], [-x * .16, y * .98], [-x * .62, y * .7], [-x * .72, y * .3], [-x, y * .12]];
        shipSkin(c, p, x, y, '#83c9dc'); c.save(); poly(c, p); c.clip();
        for (const [u, v, w, h] of [[-.56, -.46, .42, .34], [-.04, -.52, .36, .38], [-.5, .08, .5, .36], [.12, -.02, .42, .34]]) { rr(c, x * u, y * v, x * w, y * h, x * .03); c.fillStyle = '#0b1720'; c.fill(); outlineOf(c, x * .012, '#6d8c94'); c.fillStyle = '#17303c'; c.fillRect(x * (u + .04), y * (v + .06), x * (w - .08), y * .06); }
        c.fillStyle = '#ffce8a'; c.shadowColor = '#ffb45a'; c.shadowBlur = x * .07; dot(c, x * .2, -y * .36, x * .016); dot(c, -x * .2, y * .28, x * .014); c.restore(); c.shadowBlur = 0; torn(c, p.slice(4, 9), x * .015); torn(c, [p[13], p[14], p[0]], x * .015);
    },
    'engine-bell'(c, x, y, r, d, s) {
        poly(c, [[-x, -y * .42], [-x * .35, -y * .5], [x * .5, -y * .96], [x * .98, -y * .9], [x * .98, y * .9], [x * .5, y * .96], [-x * .35, y * .5], [-x, y * .42]]); c.fillStyle = steel(c, y, '#a7b7b6', '#4a5f68', '#131f28'); c.fill(); outlineOf(c, x * .022);
        c.strokeStyle = '#0d191faa'; c.lineWidth = x * .03; for (const u of [-.1, .14, .38, .62]) { c.beginPath(); c.ellipse(x * u, 0, x * .06, y * (.56 + (u + .1) * .5), 0, -1.5, 1.5); c.stroke(); } c.fillStyle = radial(c, x * .9, 0, y * .95, '#ffc98f99', '#b5603a66', '#0a121900'); c.beginPath(); c.ellipse(x * .92, 0, x * .1, y * .84, 0, 0, TAU); c.fill(); outlineOf(c, x * .015, '#c9d6cf');
        for (const v of [-.34, 0, .34]) { rr(c, -x * .96, y * v - y * .1, x * .5, y * .2, y * .06); c.fillStyle = '#22363f'; c.fill(); outlineOf(c, x * .012, '#8da6a6'); } torn(c, [[-x, -y * .4], [-x * .86, -y * .08], [-x * .98, y * .1], [-x * .88, y * .4]], x * .022);
    },
    'old-installation'(c, x, y, r, d, s) {
        c.fillStyle = '#07131b99'; c.beginPath(); c.ellipse(0, y * .2, x, y * .84, 0, 0, TAU); c.fill(); const p = [[-x * .84, -y * .44], [-x * .5, -y * .86], [x * .5, -y * .86], [x * .86, -y * .4], [x * .78, y * .56], [x * .4, y * .84], [-x * .56, y * .84], [-x * .86, y * .46]]; poly(c, p); c.fillStyle = steel(c, y, '#91a5a5', '#526a72', '#20333c'); c.fill(); outlineOf(c, x * .03);
        c.fillStyle = '#172933'; c.beginPath(); c.ellipse(0, -y * .04, x * .5, y * .42, 0, 0, TAU); c.fill(); outlineOf(c, x * .03, '#86e0a8'); c.save(); c.rotate(-.7); rr(c, -x * .1, -y * .12, x * .92, y * .24, y * .08); c.fillStyle = vertical(c, -y * .12, y * .12, '#e0e8dc', '#778d91', '#344951'); c.fill(); outlineOf(c, x * .02); c.restore();
        c.fillStyle = '#7ee6f2'; c.shadowColor = '#7ee6f2'; c.shadowBlur = x * .2; dot(c, 0, -y * .04, x * .1); c.shadowBlur = 0; torn(c, [p[4], p[5], [x * .1, y * .62]], x * .03);
    }
};
/** A closed padlock on the lid: red shackle while locked, open and green once decoded. */
function lockMark(c, x, y, s, tint = '#b4e58a') {
    const color = s.locked ? '#ff796c' : tint, w = Math.min(x, y) * .3; rr(c, -w, -w * .5, w * 2, w * 1.6, w * .25); c.fillStyle = '#101b22'; c.fill(); outlineOf(c, w * .16, color); c.strokeStyle = color; c.lineWidth = w * .26; c.beginPath(); c.arc(s.locked ? 0 : w * .5, -w * .5, w * .62, Math.PI, TAU); c.stroke(); c.fillStyle = color; c.shadowColor = color; c.shadowBlur = w; dot(c, 0, w * .26, w * .24); c.shadowBlur = 0;
}
function shipSkin(c, p, x, y, accent) {
    poly(c, p); c.fillStyle = vertical(c, -y, y, '#5f747d', '#233744', '#0f1a24'); c.shadowColor = accent; c.shadowBlur = x * .04; c.fill(); c.shadowBlur = 0; outlineOf(c, x * .014, accent); c.save(); poly(c, p); c.clip(); c.strokeStyle = '#a8c5cb2e'; c.lineWidth = x * .01; for (let i = -4; i <= 4; i++) { c.beginPath(); c.moveTo(-x, y * i * .2); c.lineTo(x, y * i * .15); c.stroke(); } c.strokeStyle = '#b5c9cc40'; c.lineWidth = x * .016; for (const u of [-.5, -.15, .2, .55]) { c.beginPath(); c.moveTo(x * u, -y); c.lineTo(x * u, y); c.stroke(); } c.restore();
}
function crate(c, x, y, s, light, mid, dark, edge, lamp) {
    c.fillStyle = '#050c12aa'; rr(c, -x * .88, -y * .78, x * 1.84, y * 1.78, x * .14); c.fill(); rr(c, -x * .92, -y * .92, x * 1.84, y * 1.8, x * .14); c.fillStyle = vertical(c, -y, y, light, mid, dark); c.fill(); outlineOf(c, x * .045, edge);
    if (s.opened) {
        rr(c, -x * .68, -y * .66, x * 1.36, y * 1.28, x * .08); c.fillStyle = '#05090d'; c.fill(); outlineOf(c, x * .03, '#0d171d'); if (!s.empty) { glow(c, 0, y * .02, x * .72, lamp); c.fillStyle = lamp; for (const [u, v, q] of [[-.26, .12, .15], [.18, -.1, .18], [.2, .3, .12]]) { rr(c, x * (u - q), y * (v - q), x * q * 2, y * q * 2, x * .05); c.fill(); } }
        c.save(); c.translate(-x * .3, -y * .98); c.rotate(-.22); rr(c, -x * .78, -y * .3, x * 1.6, y * .34, x * .08); c.fillStyle = vertical(c, -y * .3, y * .06, light, mid); c.fill(); outlineOf(c, x * .035, edge); c.restore(); return;
    }
    rr(c, -x * .72, -y * .72, x * 1.44, y * 1.4, x * .08); c.fillStyle = vertical(c, -y * .7, y * .7, mid, dark); c.fill(); outlineOf(c, x * .025, `${edge}88`); c.fillStyle = edge; for (const u of [-.46, .34]) c.fillRect(x * u, -y * .9, x * .12, y * 1.76); rivets(c, [[-x * .78, -y * .78], [x * .78, -y * .78], [-x * .78, y * .74], [x * .78, y * .74]], x * .05);
    rr(c, -x * .17, -y * .16, x * .34, y * .32, x * .05); c.fillStyle = '#12212a'; c.fill(); c.fillStyle = lamp; c.shadowColor = lamp; c.shadowBlur = x * .25; dot(c, 0, 0, x * .075); c.shadowBlur = 0;
}
function tank(c, x, y, r, d, s) {
    const dead = s.exploded, empty = s.fuel <= 0, accent = s.volatile && !empty ? '#ff8a4c' : empty ? '#8b9aa0' : '#ffc47b';
    c.fillStyle = '#050c12aa'; rr(c, -x * .92, -y * .72, x * 1.88, y * 1.72, y * .8); c.fill();
    if (dead) { const p = [[-x * .95, 0], [-x * .7, -y * .8], [-x * .1, -y * .86], [x * .02, -y * .3], [x * .3, -y * .66], [x * .2, 0], [x * .56, y * .3], [x * .1, y * .5], [-x * .06, y * .9], [-x * .7, y * .8]]; poly(c, p); c.fillStyle = steel(c, y, '#5d5450', '#322c2c', '#100f12'); c.fill(); outlineOf(c, x * .03, '#8d7a70'); torn(c, p.slice(2, 9), x * .035); return; }
    rr(c, -x * .95, -y * .86, x * 1.9, y * 1.72, y * .84); c.fillStyle = empty ? steel(c, y, '#8d999b', '#4a575c', '#1a242a') : steel(c, y, '#c6cbb9', '#6c766c', '#262f31'); c.fill(); outlineOf(c, x * .03, accent); c.fillStyle = '#ffffff33'; rr(c, -x * .72, -y * .62, x * 1.4, y * .2, y * .1); c.fill();
    c.fillStyle = '#17262e'; for (const u of [-.56, .44]) c.fillRect(x * u, -y * .86, x * .1, y * 1.72); c.save(); rr(c, -x * .95, -y * .86, x * 1.9, y * 1.72, y * .84); c.clip(); c.fillStyle = `${accent}77`; if (s.volatile && !empty) for (let i = -3; i < 4; i++) { poly(c, [[i * x * .26, y * .35], [i * x * .26 + x * .12, y * .35], [i * x * .26 - x * .04, y * .9], [i * x * .26 - x * .16, y * .9]]); c.fill(); } c.restore();
    const level = s.fuelMax ? Math.max(0, Math.min(1, s.fuel / s.fuelMax)) : 0; rr(c, -x * .36, -y * .2, x * .72, y * .42, y * .1); c.fillStyle = '#071016'; c.fill(); outlineOf(c, x * .02, '#a8c0bf'); if (level > 0) { c.fillStyle = accent; c.shadowColor = accent; c.shadowBlur = y * .4; rr(c, -x * .32, -y * .12, x * .64 * level, y * .26, y * .05); c.fill(); c.shadowBlur = 0; }
    c.fillStyle = '#2a3e47'; rr(c, x * .84, -y * .26, x * .16, y * .52, y * .08); c.fill(); outlineOf(c, x * .02); if (!empty && level < .55) torn(c, [[x * .6, -y * .84], [x * .68, -y * .56], [x * .6, -y * .36]], x * .025);
}

function remaining(entity) {
    const state = entity.state || {}, total = Object.values(state.materials || {}).reduce((sum, value) => sum + value, 0), initial = state.initial || total || 1;
    return total <= 0 ? 0 : Math.max(.01, Math.min(1, total / initial));
}
function stateKey(entity) {
    const s = entity.state || {};
    if (s.kind === 'container') return `c${s.opened ? 1 : 0}${s.opened && entity.emptied ? 1 : 0}${s.locked ? 'l' : ''}`;
    if (s.kind === 'discovery') return `d${s.opened ? 1 : 0}`;
    if (s.kind === 'tank') return `t${s.exploded ? 'x' : Math.ceil(s.fuel / Math.max(1, s.fuelMax) * 6)}`;
    return `m${Math.ceil(remaining(entity) * 5)}`;
}
export const hasRegionArt = entity => entity.type === 'asteroid' || !!DEBRIS_ART[entity.model];


// Pieces torn from a structure lose parts of their silhouette; closed containers and tanks stay whole.
const BROKEN = { 'hull-plate': [2, .2], 'armor-slab': [1, .18], 'module-broken': [1, .2], 'crate-damaged': [1, .18], 'wreck-section': [3, .13], 'shuttle-half': [2, .12], 'engine-part': [1, .16], 'circuit-rack': [1, .16], 'old-installation': [1, .14], 'tank-wreck': [1, .12], 'hull-fragment': [2, .22], 'metal-panel': [2, .2], equipment: [1, .18], 'engine-fragment': [1, .18] };
const SCORCHED = new Set(['wreck-section', 'shuttle-half', 'engine-bell', 'engine-part', 'engine-fragment', 'hull-fragment', 'hull-plate', 'module-broken', 'tank-wreck', 'crate-damaged']);
function buildSprite(entity, size) {
    const span = Math.max(entity.width, entity.height), scale = size / (span * PAD), width = Math.max(4, Math.ceil(entity.width * PAD * scale)), height = Math.max(4, Math.ceil(entity.height * PAD * scale * 1.06));
    const surface = document.createElement('canvas'); surface.width = width; surface.height = height;
    const c = surface.getContext('2d'); c.translate(width / 2, height / 2); const hx = entity.width * scale / 2, hy = entity.height * scale / 2, detail = size >= 192 ? 2 : size >= 48 ? 1 : 0, light = -2.3 - (entity.rotation || 0);
    if (entity.type === 'asteroid') { drawAsteroid(c, entity, hx, hy, detail, light); buildsLeft -= size >= 192 ? 4 : 0; return surface; }
    const random = seededRandom(hashText(entity.id)), seed = hashText(entity.id); random(); const model = entity.model, broken = BROKEN[model];
    c.save(); if (broken) c.scale(seed & 1 ? -1 : 1, seed & 2 ? -1 : 1); DEBRIS_ART[model](c, hx * .96, hy * .94, random, detail > 0, { ...entity.state, empty: entity.emptied, variant: seed >>> 3 }); c.restore();
    if (detail > 0) { if (broken) breakEdges(surface, random, broken[0], broken[1]); weather(surface, random, { light, wear: broken ? 1.5 : .8, burn: SCORCHED.has(model) ? 2 : 0 }); if (broken || SCORCHED.has(model)) scatter(surface, random, 7); }
    return surface;
}
/** Draws a cached sprite centred on 0,0 in the current transform; `pixels` is its size on screen. */
export function drawRegionSprite(ctx, entity, pixels) {
    const wanted = LODS.findIndex(size => size >= pixels), index = wanted < 0 ? LODS.length - 1 : wanted, base = `${entity.id}|${stateKey(entity)}|`;
    let sprite = cache.get(base + index);
    if (sprite) { cache.delete(base + index); cache.set(base + index, sprite); }
    else {
        if (buildsLeft <= 0) for (let offset = 1; offset < LODS.length && !sprite; offset++) sprite = cache.get(base + (index - offset)) || cache.get(base + (index + offset));
        if (!sprite) {
            if (buildsLeft <= -24) { ctx.fillStyle = entity.type === 'asteroid' ? '#4c5c68' : '#596e79'; ctx.beginPath(); ctx.ellipse(0, 0, entity.width * .46, entity.height * .46, 0, 0, TAU); ctx.fill(); return; }
            buildsLeft--; sprite = buildSprite(entity, LODS[index]); cache.set(base + index, sprite); cachedPixels += sprite.width * sprite.height;
            while (cachedPixels > CACHE_PIXELS && cache.size > 1) { const [key, old] = cache.entries().next().value; cache.delete(key); cachedPixels -= old.width * old.height; }
        }
    }
    ctx.drawImage(sprite, -entity.width * PAD / 2, -entity.height * PAD * 1.06 / 2, entity.width * PAD, entity.height * PAD * 1.06);
}
// Kept for a page still running the previous game.js from its cache while this file is already the new one.
export { drawMaterialIcon, materialIconUrl } from './loot-art.js';
export const CREATURE_ART = {}, drawMaterialLoot = (ctx, loot, selected = false) => drawLoot(ctx, loot, { selected });
