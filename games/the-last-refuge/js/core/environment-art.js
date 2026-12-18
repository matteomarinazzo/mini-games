import { ENVIRONMENTS } from './environments.js';
import { hashText, seededRandom } from './space-regions.js';
import { gasTexture } from './cosmos-art.js';

// V12 artwork: the same clouds, particles and bolts from the chart, the cockpit, the suit and the portholes.
const TAU = Math.PI * 2, textures = new Map();
const rgba = (hex, a) => `rgba(${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5, 7), 16)},${a})`;
// One recipe by kind of zone: gas colours, grain, drift. Each stays recognisable without its label.
const GAS = {
    nebula: { second: '#4f6fff', hot: '#f2f6ff', scale: 2.5, warp: 1.6, from: .33, gain: 2.1, alpha: .86 }, spores: { second: '#4f8f3a', hot: '#f0ffb8', scale: 4.4, warp: .9, from: .4, gain: 2.3, alpha: .8 },
    storm: { second: '#2c3670', hot: '#e6f0ff', scale: 3.1, warp: 2.1, from: .34, gain: 2.5, alpha: .92 }, dust: { second: '#7a4d2c', hot: '#ffe3bd', scale: 2.4, warp: .8, from: .34, gain: 2, alpha: .88, stretch: 4.2 },
    rays: { second: '#8f9a3a', hot: '#fff9d8', scale: 2.2, warp: .7, from: .44, gain: 1.5, alpha: .5, stretch: 2.4 }, gravity: { second: '#4a2f96', hot: '#f6e6ff', scale: 2.6, warp: .7, from: .36, gain: 2.1, alpha: .8, spiral: 4.4 }, motes: { second: '#5fb0a0', hot: '#f2fffa', scale: 2, warp: 1, from: .46, gain: 1.4, alpha: .46 }
};

/** One gas bank per zone, painted once from noise then only stretched. */
function cloudTexture(region, tint) {
    const key = `${region.id}`; if (textures.has(key)) return textures.get(key);
    const { second, hot, ...recipe } = GAS[ENVIRONMENTS[region.environment].visual], surface = gasTexture({ size: 288, seed: hashText(`cloud:${region.id}`) & 16383, colors: [tint, second, hot], ...recipe }); textures.set(key, surface); return surface;
}
/** Draws a whole zone centred on x,y: used on the chart, in flight, in EVA and through the portholes. */
export function drawEnvironmentCloud(ctx, region, tint, x, y, radius, time, opacity = 1, layers = 2) {
    if (!region.environment) return; const texture = cloudTexture(region, tint), reach = radius * 1.1;
    ctx.save(); ctx.globalAlpha *= opacity; ctx.translate(x, y);
    for (const [spin, scale, alpha] of [[.006, 1, .95], [-.011, .84, .55]].slice(0, layers)) { ctx.save(); ctx.rotate(time * spin); ctx.globalAlpha *= alpha; ctx.drawImage(texture, -reach * scale, -reach * scale, reach * 2 * scale, reach * 2 * scale); ctx.restore(); }
    ctx.restore();
}
function bolt(ctx, x1, y1, x2, y2, random, width, color) {
    const steps = 9, dx = x2 - x1, dy = y2 - y1, length = Math.hypot(dx, dy) || 1, points = [[x1, y1]];
    for (let i = 1; i < steps; i++) { const off = (random() - .5) * length * .16; points.push([x1 + dx * i / steps - dy / length * off, y1 + dy * i / steps + dx / length * off]); } points.push([x2, y2]);
    const path = () => { ctx.beginPath(); points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); };
    ctx.lineJoin = 'round'; ctx.strokeStyle = rgba(color, .28); ctx.lineWidth = width * 5; path(); ctx.strokeStyle = color; ctx.lineWidth = width * 1.9; path(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = width * .8; path();
    const [bx, by] = points[4]; ctx.strokeStyle = rgba(color, .75); ctx.lineWidth = width; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + (random() - .5) * length * .5, by + length * .18 * random()); ctx.stroke();
}
/** Particles live in fixed world cells, so they stay put when the camera moves; nothing is stored. */
export function drawEnvironmentParticles(ctx, region, tint, bounds, zoom, time) {
    if (!region.environment || zoom < .11) return;
    const visual = ENVIRONMENTS[region.environment].visual, cell = zoom < .42 ? 420 : 210, r = region.radius;
    const x0 = Math.floor(Math.max(bounds.left, region.x - r) / cell), x1 = Math.ceil(Math.min(bounds.right, region.x + r) / cell), y0 = Math.floor(Math.max(bounds.top, region.y - r) / cell), y1 = Math.ceil(Math.min(bounds.bottom, region.y + r) / cell); if ((x1 - x0) * (y1 - y0) > 420) return;
    const count = { nebula: 3, spores: 5, storm: 3, dust: 7, rays: 2, gravity: 4, motes: 4 }[visual]; ctx.save(); ctx.lineCap = 'round';
    for (let cy = y0; cy < y1; cy++) for (let cx = x0; cx < x1; cx++) {
        const random = seededRandom((Math.imul(cx, 374761393) ^ Math.imul(cy, 668265263) ^ region.count) >>> 0); random();
        for (let i = 0; i < count; i++) {
            const bx = (cx + random()) * cell, by = (cy + random()) * cell, phase = random() * TAU, q = random(), away = Math.hypot(bx - region.x, by - region.y); if (away > r * .97) continue; const fade = Math.min(1, (r - away) / (r * .25));
            if (visual === 'dust') { const slide = ((time * (150 + q * 190) + phase * 90) % cell) - cell / 2, x = bx + slide, y = by + slide * .22, alpha = (1 - Math.abs(slide) / (cell / 2)) * .62 * fade; ctx.strokeStyle = rgba(tint, alpha); ctx.lineWidth = .8 + q * 1.6; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 16 - q * 24, y - 4 - q * 5); ctx.stroke(); }
            else if (visual === 'spores') { const x = bx + Math.sin(time * .5 + phase) * 22, y = by + Math.cos(time * .4 + phase) * 16, s = 1.6 + q * 3.4; ctx.fillStyle = rgba(tint, .16 * fade); ctx.beginPath(); ctx.arc(x, y, s * 2.4, 0, TAU); ctx.fill(); ctx.fillStyle = rgba(tint, (.5 + .3 * Math.sin(time * 2 + phase)) * fade); ctx.beginPath(); ctx.arc(x, y, s, 0, TAU); ctx.fill(); }
            // Radiation: isotopes that decay on the spot, a spark and a faint halo, never a long yellow streak.
            else if (visual === 'rays') { const beat = (time * (.35 + q * .4) + phase) % 1, spark = beat < .16 ? 1 - beat / .16 : 0, x = bx + Math.sin(time * .3 + phase) * 9, y = by + Math.cos(time * .26 + phase) * 9; ctx.fillStyle = rgba('#e9efc0', (.2 + spark * .6) * fade); ctx.beginPath(); ctx.arc(x, y, 1 + q * 1.2, 0, TAU); ctx.fill(); if (spark > .05) { ctx.strokeStyle = rgba(tint, spark * .45 * fade); ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, 4 + beat * 60, 0, TAU); ctx.stroke(); for (let k = 0; k < 3; k++) { const a = phase + k * 2.1; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * 3, y + Math.sin(a) * 3); ctx.lineTo(x + Math.cos(a) * (5 + beat * 50), y + Math.sin(a) * (5 + beat * 50)); ctx.stroke(); } } }
            else { const x = bx + Math.sin(time * .22 + phase) * 14, y = by + Math.cos(time * .18 + phase) * 12, s = .9 + q * 1.9; ctx.fillStyle = rgba(q > .6 ? '#ffffff' : tint, (.3 + .35 * Math.sin(time * 1.4 + phase) ** 2) * fade); ctx.beginPath(); ctx.arc(x, y, s, 0, TAU); ctx.fill(); }
        }
    }
    ctx.restore();
    // Storms flicker on their own; these distant bolts never hurt, only the circled ones do.
    if (visual === 'storm' || region.environment === 'ion') { const beat = Math.floor(time * 1.7), random = seededRandom((beat * 7919 + region.count) >>> 0); random(); const age = time * 1.7 - beat; if (age < .22 && random() < (visual === 'storm' ? .8 : .35)) { const a = random() * TAU, d = Math.sqrt(random()) * r * .8, x = region.x + Math.cos(a) * d, y = region.y + Math.sin(a) * d, b = random() * TAU, l = 240 + random() * 380; ctx.save(); ctx.globalAlpha = 1 - age / .22; bolt(ctx, x, y, x + Math.cos(b) * l, y + Math.sin(b) * l, random, 2.2, tint); ctx.restore(); } }
}
/** Gravity wells: spiral arms and a dark core sized like the area that really hurts. */
export function drawGravityWells(ctx, region, tint, time, zoom, x = region.x, y = region.y, scale = 1) {
    for (const [dx, dy, reach] of region.wells || []) {
        const cx = x + dx * scale, cy = y + dy * scale, r = reach * scale; ctx.save(); ctx.translate(cx, cy);
        const haze = ctx.createRadialGradient(0, 0, 0, 0, 0, r * .62); haze.addColorStop(0, rgba(tint, .42)); haze.addColorStop(.4, rgba(tint, .13)); haze.addColorStop(1, rgba(tint, 0)); ctx.fillStyle = haze; ctx.beginPath(); ctx.arc(0, 0, r * .62, 0, TAU); ctx.fill();
        ctx.lineCap = 'round'; for (let arm = 0; arm < 5; arm++) { ctx.strokeStyle = rgba(arm % 2 ? '#ffffff' : tint, arm % 2 ? .2 : .42); ctx.lineWidth = Math.max(1 / zoom, r * .006); ctx.beginPath(); for (let i = 0; i <= 26; i++) { const t = i / 26, a = arm / 5 * TAU - time * .5 + t * 3.6, d = r * (.07 + t * .5); i ? ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d * .86) : ctx.moveTo(Math.cos(a) * d, Math.sin(a) * d * .86); } ctx.stroke(); }
        const core = 78 * scale, hole = ctx.createRadialGradient(0, 0, 0, 0, 0, core); hole.addColorStop(0, '#010207'); hole.addColorStop(.72, '#05030c'); hole.addColorStop(.9, rgba(tint, .85)); hole.addColorStop(1, rgba(tint, 0)); ctx.fillStyle = hole; ctx.beginPath(); ctx.arc(0, 0, core, 0, TAU); ctx.fill(); ctx.restore();
    }
}
/** The circle closes in on the point of impact, then the bolt falls inside it. */
export function drawStrike(ctx, strike, zoom, time) {
    ctx.save(); const color = strike.tint || '#7fb4ff';
    if (strike.remaining > 0) {
        const ratio = strike.remaining / strike.total, flicker = .55 + .45 * Math.sin(time * (12 + (1 - ratio) * 30)); ctx.fillStyle = rgba(color, .07 + flicker * .09); ctx.strokeStyle = color; ctx.lineWidth = 2 / zoom; ctx.beginPath(); ctx.arc(strike.x, strike.y, strike.radius, 0, TAU); ctx.fill(); ctx.setLineDash([8 / zoom, 6 / zoom]); ctx.stroke(); ctx.setLineDash([]);
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5 / zoom; ctx.globalAlpha = .5 + flicker * .5; ctx.beginPath(); ctx.arc(strike.x, strike.y, Math.max(4, strike.radius * ratio), 0, TAU); ctx.stroke();
    } else {
        const age = -strike.remaining / .35; ctx.globalAlpha = Math.max(0, 1 - age); const random = seededRandom(hashText(`${strike.x}:${strike.y}:${Math.floor(age * 3)}`)); random(); for (let i = 0; i < 3; i++) { const a = -1.9 + random() * .7; bolt(ctx, strike.x + (random() - .5) * strike.radius * .7, strike.y + (random() - .5) * strike.radius * .5, strike.x + Math.cos(a) * strike.radius * 4.2, strike.y + Math.sin(a) * strike.radius * 4.2, random, Math.max(2, 1.6 / zoom), color); }
        const flash = ctx.createRadialGradient(strike.x, strike.y, 0, strike.x, strike.y, strike.radius); flash.addColorStop(0, 'rgba(255,255,255,.85)'); flash.addColorStop(.35, rgba(color, .6)); flash.addColorStop(1, rgba(color, 0)); ctx.fillStyle = flash; ctx.beginPath(); ctx.arc(strike.x, strike.y, strike.radius, 0, TAU); ctx.fill();
    }
    ctx.restore();
}
/** What the gas hides beyond the sight radius, in screen space and centred on the traveller. */
export function drawSightVeil(ctx, w, h, x, y, radius, tint, density) {
    if (density <= .02) return; const inner = Math.max(30, radius * .5), g = ctx.createRadialGradient(x, y, inner, x, y, Math.max(inner + 40, radius * 1.12));
    g.addColorStop(0, rgba(tint, 0)); g.addColorStop(.55, mix(tint, .4 * density)); g.addColorStop(1, mix(tint, .97 * density)); ctx.save(); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); ctx.restore();
}
function mix(hex, alpha) { const k = .13, p = i => Math.round(parseInt(hex.slice(i, i + 2), 16) * k + [6, 12, 24][(i - 1) / 2] * (1 - k)); return `rgba(${p(1)},${p(3)},${p(5)},${alpha})`; }
/** Full-screen signs of a state of the suit: contamination or scrambled electronics. */
export function drawSuitAlert(ctx, w, h, { contamination = 0, disrupted = 0, abrasion = 0 }, time) {
    if (contamination > 20) { const k = Math.min(1, (contamination - 20) / 80), g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .34, w / 2, h / 2, Math.hypot(w, h) * .56); g.addColorStop(0, 'rgba(150,200,60,0)'); g.addColorStop(1, `rgba(150,200,60,${(.13 + .24 * k) * (.85 + .15 * Math.sin(time * 2.2))})`); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); }
    if (disrupted > 0) { const random = seededRandom(Math.floor(time * 16) * 977 + 5); random(); ctx.fillStyle = 'rgba(160,190,255,.1)'; for (let i = 0; i < 9; i++) ctx.fillRect(0, random() * h, w, 1 + random() * 7); }
    if (abrasion > 0) { const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .4, w / 2, h / 2, Math.hypot(w, h) * .56); g.addColorStop(0, 'rgba(232,150,90,0)'); g.addColorStop(1, `rgba(232,150,90,${.16 * abrasion})`); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); }
}
