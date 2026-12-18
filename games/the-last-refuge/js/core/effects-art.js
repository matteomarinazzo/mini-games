import { creatureInk, creatureShatters, drawCreatureHusk } from './creature-art.js';

// V15 transient effects. Nothing here is saved, counted or hit: every entry answers one real event of the
// game (a shot, a wound, a death, a blast) and disappears. The pool is capped so a crowd never drowns the screen.
const TAU = Math.PI * 2, MAX_BITS = 240, MAX_MARKS = 26, bits = [], marks = [];
const rnd = (a, b) => a + Math.random() * (b - a);
const rad = (c, x, y, r, ...stops) => { const g = c.createRadialGradient(x, y, 0, x, y, Math.max(.01, r)); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; };
export const clearEffects = () => { bits.length = marks.length = 0; };
export const effectCount = () => bits.length + marks.length;
/** `unit` is the size of one deck pixel in the space where the effect lives (1 aboard, the actor scale outside). */
function bit(x, y, options) { if (bits.length >= MAX_BITS) bits.splice(0, 12); bits.push({ x, y, vx: 0, vy: 0, size: 2, life: .5, max: .5, drag: 3, color: '#ffffff', shape: 'dot', turn: Math.random() * TAU, spin: 0, unit: 1, space: false, ...options }); }
function mark(entry) { if (marks.length >= MAX_MARKS) marks.shift(); marks.push(entry); }

export function impactFx(x, y, color, { space = false, unit = 1, angle = 0, power = 1 } = {}) {
    for (let i = 0; i < 5 * power; i++) { const a = angle + Math.PI + rnd(-1.1, 1.1), v = rnd(60, 210) * unit, life = rnd(.14, .34); bit(x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v, size: rnd(1, 2.2), life, max: life, color: i % 3 ? color : '#ffffff', shape: 'spark', unit, space }); }
    mark({ kind: 'flash', x, y, color, life: .16, max: .16, size: 11 * (.8 + power * .3), unit, space });
}
export function muzzleFx(x, y, color, angle, { space = false, unit = 1 } = {}) { mark({ kind: 'flash', x, y, color, life: .09, max: .09, size: 10, unit, space, angle }); }
export function woundFx(x, y, type, { space = false, unit = 1 } = {}) {
    const ink = creatureInk(type), hard = creatureShatters(type);
    for (let i = 0; i < 5; i++) { const a = Math.random() * TAU, v = rnd(30, 120) * unit, life = rnd(.25, .5); bit(x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v, size: rnd(1.2, 2.8), life, max: life, color: ink, shape: hard ? 'shard' : 'dot', spin: rnd(-9, 9), drag: 4.5, unit, space }); }
}
export function deathFx(e, { space = false, unit = 1 } = {}) {
    const ink = creatureInk(e.type), hard = creatureShatters(e.type), big = ['brute', 'carapace', 'matriarch', 'medusa'].includes(e.type);
    mark({ kind: 'husk', x: e.x, y: e.y, type: e.type, face: e.face, life: 1.15, max: 1.15, unit, space }); if (!space) mark({ kind: 'stain', x: e.x, y: e.y, color: ink, life: 7, max: 7, size: big ? 24 : 15, turn: Math.random() * TAU, unit, space });
    for (let i = 0; i < (big ? 22 : 13); i++) { const a = Math.random() * TAU, v = rnd(30, big ? 190 : 140) * unit, life = rnd(.4, .95); bit(e.x, e.y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v, size: rnd(1.4, big ? 5 : 3.6), life, max: life, color: i % 4 ? ink : '#f2fff4', shape: hard || i % 5 === 0 ? 'shard' : 'dot', spin: rnd(-10, 10), drag: 2.6, unit, space }); }
}
export function burstFx(x, y, { space = false, unit = 1, count = 14, colors = ['#8fa3a8', '#4b616a', '#ffb46a'], speed = 130 } = {}) { for (let i = 0; i < count; i++) { const a = Math.random() * TAU, v = rnd(speed * .25, speed) * unit, life = rnd(.35, .95); bit(x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v, size: rnd(1.6, 4.4), life, max: life, color: colors[i % colors.length], shape: i % 4 === 3 ? 'spark' : 'shard', spin: rnd(-9, 9), drag: 1.9, unit, space }); } }
/** Something comes out of a nest or an airlock: a short contraction of light where it really appears. */
export function arrivalFx(x, y, type, { space = false, unit = 1 } = {}) { mark({ kind: 'arrival', x, y, color: creatureInk(type), life: .55, max: .55, size: 26, unit, space }); }
export function smokeFx(x, y, { space = false, unit = 1, count = 3, color = '#6d7a80' } = {}) { for (let i = 0; i < count; i++) { const life = rnd(.8, 1.6); bit(x + rnd(-6, 6) * unit, y + rnd(-6, 6) * unit, { vx: rnd(-14, 14) * unit, vy: rnd(-26, -6) * unit, size: rnd(6, 13), life, max: life, color, shape: 'smoke', drag: .8, unit, space }); } }

export function stepEffects(dt) {
    for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.life -= dt; if (b.life <= 0) { bits.splice(i, 1); continue; } const k = Math.exp(-b.drag * dt); b.vx *= k; b.vy *= k; b.x += b.vx * dt; b.y += b.vy * dt; b.turn += b.spin * dt; }
    for (let i = marks.length - 1; i >= 0; i--) { marks[i].life -= dt; if (marks[i].life <= 0) marks.splice(i, 1); }
}
/** Stains and husks, under the living. */
export function drawGroundEffects(ctx, space, pixels = 1) {
    for (const m of marks) {
        if (m.space !== space || m.kind !== 'stain' && m.kind !== 'husk') continue; const a = m.life / m.max; ctx.save(); ctx.translate(m.x, m.y); ctx.scale(m.unit, m.unit);
        if (m.kind === 'stain') { ctx.globalAlpha = Math.min(1, a * 2.2) * .42; ctx.rotate(m.turn); ctx.fillStyle = m.color; for (const [x, y, r] of [[0, 0, 1], [.8, .35, .42], [-.75, .5, .5], [.2, -.86, .36], [-.6, -.6, .28], [1.25, -.3, .18]]) { ctx.beginPath(); ctx.ellipse(x * m.size * .6, y * m.size * .6, m.size * r * .6, m.size * r * .42, x, 0, TAU); ctx.fill(); } }
        else { const gone = 1 - a, hit = Math.min(1, gone * 7); ctx.globalAlpha = a < .55 ? a / .55 : 1; ctx.rotate(m.face + Math.PI / 2 + gone * .35); ctx.scale((1 + hit * .12) * (1 - gone * .08), (1 - hit * .2) * (1 - gone * .1)); drawCreatureHusk(ctx, m.type, pixels * m.unit); }
        ctx.restore();
    }
}
/** Sparks, shards, smoke and flashes, above everything that moves. */
export function drawAirEffects(ctx, space) {
    ctx.save();
    for (const b of bits) {
        if (b.space !== space) continue; const a = b.life / b.max, s = b.size * b.unit; ctx.globalAlpha = Math.min(1, a * 1.8) * (b.shape === 'smoke' ? .34 : 1);
        if (b.shape === 'spark') { const v = Math.hypot(b.vx, b.vy) || 1, l = Math.min(s * 7, v * .045); ctx.strokeStyle = b.color; ctx.lineWidth = s * .75; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - b.vx / v * l, b.y - b.vy / v * l); ctx.stroke(); }
        else if (b.shape === 'shard') { ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.turn); ctx.fillStyle = b.color; ctx.strokeStyle = '#081018aa'; ctx.lineWidth = s * .2; ctx.beginPath(); ctx.moveTo(-s, -s * .5); ctx.lineTo(s * .4, -s * .8); ctx.lineTo(s, s * .3); ctx.lineTo(-s * .3, s * .8); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); }
        else if (b.shape === 'smoke') { const r = s * (2 - a); ctx.fillStyle = rad(ctx, b.x, b.y, r, b.color, `${b.color}88`, `${b.color}00`); ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, TAU); ctx.fill(); }
        else { ctx.fillStyle = b.color; ctx.beginPath(); ctx.arc(b.x, b.y, s * (.5 + a * .5), 0, TAU); ctx.fill(); }
    }
    ctx.globalCompositeOperation = 'lighter';
    for (const m of marks) {
        if (m.space !== space) continue; const a = m.life / m.max, s = m.size * m.unit;
        if (m.kind === 'flash') { const r = s * (1.5 - a * .5); ctx.globalAlpha = a; ctx.fillStyle = rad(ctx, m.x, m.y, r, '#ffffff', `${m.color}aa`, `${m.color}00`); ctx.beginPath(); ctx.arc(m.x, m.y, r, 0, TAU); ctx.fill(); ctx.strokeStyle = m.color; ctx.lineWidth = 1.2 * m.unit; for (let i = 0; i < 4; i++) { const t = i * 1.57 + (m.angle || .4); ctx.beginPath(); ctx.moveTo(m.x + Math.cos(t) * r * .3, m.y + Math.sin(t) * r * .3); ctx.lineTo(m.x + Math.cos(t) * r * 1.2, m.y + Math.sin(t) * r * 1.2); ctx.stroke(); } }
        else if (m.kind === 'arrival') { ctx.globalAlpha = a * .8; ctx.strokeStyle = m.color; ctx.lineWidth = 2.2 * m.unit; ctx.beginPath(); ctx.arc(m.x, m.y, s * a, 0, TAU); ctx.stroke(); ctx.fillStyle = rad(ctx, m.x, m.y, s, `${m.color}66`, `${m.color}00`); ctx.beginPath(); ctx.arc(m.x, m.y, s, 0, TAU); ctx.fill(); }
    }
    ctx.restore();
}
/** Laser: soft halo, coloured body, white core, all within the real segment of the shot. */
export function drawBeam(ctx, shot, unit = 1) {
    const a = Math.max(0, Math.min(1, shot.life / shot.maxLife)); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    const heavy = shot.weapon === 'rail', ion = shot.weapon === 'ion', trace = wobble => { ctx.beginPath(); ctx.moveTo(shot.x1, shot.y1); if (wobble) { const dx = shot.x2 - shot.x1, dy = shot.y2 - shot.y1, l = Math.hypot(dx, dy) || 1, n = Math.max(3, Math.min(14, Math.round(l / (18 * unit)))); for (let i = 1; i < n; i++) { const k = i / n, off = Math.sin(i * 2.4 + shot.life * 160) * 5 * unit; ctx.lineTo(shot.x1 + dx * k - dy / l * off, shot.y1 + dy * k + dx / l * off); } } ctx.lineTo(shot.x2, shot.y2); };
    for (const [width, alpha, color] of [[heavy ? 15 : 10, .22, shot.color], [heavy ? 6.5 : 4, .75, shot.color], [heavy ? 2.6 : 1.5, 1, '#ffffff']]) { trace(ion); ctx.globalAlpha = a * alpha; ctx.strokeStyle = color; ctx.lineWidth = width * unit * (.5 + a * .5); ctx.stroke(); } ctx.restore();
}
/** Explosion kept inside its real radius: flash, fire lobes, shock ring, smoke. */
export function drawBlast(ctx, blast) {
    const k = 1 - blast.life / blast.max, r = blast.radius, seed = (blast.x * 13 + blast.y * 7) % 6; ctx.save();
    for (let i = 0; i < 9; i++) { const t = seed + i * 2.4, d = r * (.16 + k * .62) * (.5 + (i * 37 % 10) / 18), q = r * (.18 + (i % 3) * .06) * (.6 + k * 1.1), x = blast.x + Math.cos(t) * d, y = blast.y + Math.sin(t) * d; ctx.globalAlpha = Math.max(0, .5 * (1 - k) * Math.min(1, k * 4)); ctx.fillStyle = rad(ctx, x, y, q, '#3a2c28', '#2a262888', '#2a262800'); ctx.beginPath(); ctx.arc(x, y, q, 0, TAU); ctx.fill(); }
    ctx.globalCompositeOperation = 'lighter'; const heat = Math.max(0, 1 - k * 1.5);
    for (let i = 0; i < 8; i++) { const t = seed * 2 + i * .785, d = r * (.08 + k * .5) * (.6 + (i * 53 % 10) / 20), q = r * (.3 - k * .1), x = blast.x + Math.cos(t) * d, y = blast.y + Math.sin(t) * d; ctx.globalAlpha = heat * .8; ctx.fillStyle = rad(ctx, x, y, q, '#fff2c8', '#ff9a42', '#c4361a66', '#c4361a00'); ctx.beginPath(); ctx.arc(x, y, q, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = Math.max(0, 1 - k * 4); ctx.fillStyle = rad(ctx, blast.x, blast.y, r * .7, '#ffffff', '#ffe6b0aa', '#ffe6b000'); ctx.beginPath(); ctx.arc(blast.x, blast.y, r * .7, 0, TAU); ctx.fill();
    ctx.globalAlpha = (1 - k) * .5; ctx.strokeStyle = '#ffd9a8'; ctx.lineWidth = r * .022 * (1 - k) + r * .005; ctx.beginPath(); ctx.arc(blast.x, blast.y, r * (.3 + .7 * Math.sqrt(k)), 0, TAU); ctx.stroke(); ctx.restore();
}
/** Toxic cloud: several slow puffs, a few rising bubbles, an edge that shows its true reach. */
export function drawCloud(ctx, cloud, x, y, radius, time) {
    const a = Math.min(1, cloud.life / 1.5); ctx.save(); ctx.globalAlpha = a;
    for (let i = 0; i < 7; i++) { const t = i * .9 + time * (.16 + i % 3 * .05), d = radius * (.2 + (i % 3) * .17), px = x + Math.cos(t) * d, py = y + Math.sin(t) * d, r = radius * (.42 + .07 * Math.sin(time + i)); ctx.fillStyle = rad(ctx, px, py, r, '#c8f06a3c', '#7fae3a2e', '#7fae3a00'); ctx.beginPath(); ctx.arc(px, py, r, 0, TAU); ctx.fill(); }
    ctx.strokeStyle = '#c8f06a'; ctx.lineWidth = radius * .02; ctx.globalAlpha = a * .34; ctx.setLineDash([radius * .16, radius * .13]); ctx.lineDashOffset = time * radius * .12; ctx.beginPath(); ctx.arc(x, y, radius * .97, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    for (let i = 0; i < 6; i++) { const k = (time * .4 + i * .17) % 1, t = i * 2.4; ctx.globalAlpha = a * (1 - k) * .8; ctx.fillStyle = '#e3ff9a'; ctx.beginPath(); ctx.arc(x + Math.cos(t) * radius * .62 * (.3 + k * .7), y + Math.sin(t) * radius * .62 * (.3 + k * .7), radius * .022 * (1.4 - k), 0, TAU); ctx.fill(); } ctx.restore();
}
