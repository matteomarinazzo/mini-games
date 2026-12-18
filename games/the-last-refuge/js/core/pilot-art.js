// V15 survivor: same white helmet and teal visor as before, now with real volumes, a pack and a pistol.
const TAU = Math.PI * 2, FRAMES = 8, S = 3, R = 26, cache = new Map(), INK = '#0b161d';
const lin = (c, x0, y0, x1, y1, ...stops) => { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; };
const rad = (c, x, y, r, ...stops) => { const g = c.createRadialGradient(x, y, 0, x, y, r); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; };
const box = (c, x, y, w, h, r) => { r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
const fill = (c, style, width = 1) => { c.fillStyle = style; c.fill(); if (width) { c.strokeStyle = INK; c.lineWidth = width; c.stroke(); } };
const limb = (c, p, color, w) => { for (const [k, q] of [[INK, w + 1.8], [color, w]]) { c.beginPath(); p.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.strokeStyle = k; c.lineWidth = q; c.lineCap = c.lineJoin = 'round'; c.stroke(); } };
function paint(c, frame, suit) {
    const a = frame / FRAMES * TAU, s = frame < 0 ? 0 : Math.sin(a), cloth = suit ? '#dfe6e2' : '#7f9aa3', trim = ['#78dce2', '#78dce2', '#ffc46a', '#c7a4ff'][suit] || '#78dce2';
    c.fillStyle = '#04090d66'; c.beginPath(); c.ellipse(0, 3, 14, 12, 0, 0, TAU); c.fill();
    limb(c, [[-4.6, 5], [-5.2, 9 + s * 4.6]], '#3f5560', 5.4); limb(c, [[4.6, 5], [5.2, 9 - s * 4.6]], '#3f5560', 5.4);
    for (const [x, k] of [[-5.2, 1], [5.2, -1]]) { box(c, x - 3, 8.4 + k * s * 4.6, 6, 5.6, 2.2); fill(c, '#22343d'); }
    // Life-support pack.
    box(c, -8.6, -1, 17.2, 12.4, 4); fill(c, lin(c, 0, -1, 0, 11, '#8ba0a6', '#465b64', '#22333c'), 1.1); for (const x of [-4.6, 4.6]) { box(c, x - 2.6, .6, 5.2, 9.4, 2.5); fill(c, lin(c, x - 2.6, 0, x + 2.6, 0, '#5d747d', '#dce8e8', '#4b616b'), .8); c.fillStyle = trim; c.fillRect(x - 1.6, 7.2, 3.2, 1.3); }
    limb(c, [[-9.4, -4], [-13, -8 - s * 1.6], [-9, -14.4]], cloth, 4.6); limb(c, [[9.4, -4], [13, -8 + s * 1.6], [7, -15.4]], cloth, 4.6);
    box(c, -10.6, -10, 21.2, 14, 6.5); fill(c, lin(c, 0, -10, 0, 4, suit ? '#f7faf6' : '#a9c0c6', cloth, '#6d858d'), 1.2); for (const x of [-10.6, 10.6]) { c.beginPath(); c.ellipse(x, -5, 3.6, 4.4, 0, 0, TAU); fill(c, lin(c, 0, -9, 0, -1, '#8ba0a6', '#3f5560'), 1); } c.fillStyle = trim; c.fillRect(-7.6, 1.2, 15.2, 1.4);
    // Pistol held in both hands, pointing where the survivor looks.
    box(c, 2.2, -22, 4, 9.6, 1.2); fill(c, lin(c, 2, 0, 6.4, 0, '#93a9af', '#33474f'), .9); c.fillStyle = trim; c.fillRect(3.3, -21.4, 1.8, 2.6); for (const [x, y] of [[-8.6, -14.6], [6.8, -15.4]]) { c.beginPath(); c.arc(x, y, 2.5, 0, TAU); fill(c, '#33474f', .9); }
    c.beginPath(); c.arc(0, -6, 9.4, 0, TAU); fill(c, rad(c, -3, -10, 15, '#ffffff', '#e2e8e2', '#8fa3a6'), 1.3); c.beginPath(); c.ellipse(0, -9.4, 7, 4.8, 0, 0, TAU); fill(c, lin(c, -7, -14, 6, -5, '#b6f5fa', '#2c6b80', '#0c2430'), 1.1); c.beginPath(); c.ellipse(-2.6, -11.2, 2.5, 1.1, -.5, 0, TAU); c.fillStyle = '#ffffffcc'; c.fill(); box(c, -1.5, -5, 3, 6.6, 1); fill(c, trim, .7); for (const x of [-8.8, 8.8]) { c.beginPath(); c.arc(x, -5.6, 1.7, 0, TAU); fill(c, '#4b616b', .8); }
}
function sprite(frame, suit) { const key = `${frame}|${suit}`; let image = cache.get(key); if (!image) { image = document.createElement('canvas'); image.width = image.height = R * 2 * S; const c = image.getContext('2d'); c.scale(S, S); c.translate(R, R); paint(c, frame, suit); cache.set(key, image); } return image; }
/** Faces up; the caller rotates. `jet` is the share of thrust really applied outside. */
export function drawPilot(ctx, { step = 0, moving = false, suit = 0, hurt = 0, fired = 0, jet = 0, time = 0 }) {
    if (jet > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (const x of [-4.6, 4.6]) { const l = (9 + 8 * jet) * (.8 + .2 * Math.sin(time * 43 + x)); ctx.fillStyle = lin(ctx, 0, 10, 0, 10 + l, '#e9fdffee', '#58c9df88', '#58c9df00'); ctx.beginPath(); ctx.moveTo(x - 2.2, 10); ctx.quadraticCurveTo(x - 1.6, 10 + l * .5, x, 10 + l); ctx.quadraticCurveTo(x + 1.6, 10 + l * .5, x + 2.2, 10); ctx.fill(); } ctx.restore(); }
    const frame = moving && !jet ? ((Math.floor(step / TAU * FRAMES) % FRAMES) + FRAMES) % FRAMES : -1, image = sprite(frame, suit), breath = moving ? 1 : 1 + Math.sin(time * 1.9) * .008; ctx.save(); ctx.scale(breath, breath); ctx.translate(0, fired * 1.6); ctx.drawImage(image, -R, -R, R * 2, R * 2);
    if (hurt > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= hurt * .8; ctx.drawImage(image, -R, -R, R * 2, R * 2); } ctx.restore();
}
