import { seededRandom } from './space-regions.js';
import { fbm } from './surface-art.js';

// V15 deep space: a far sun that explains every highlight of the game, two sheets of nebula and three layers of
// stars. All of it is prepared once and only moved by parallax, where thousands of arcs were drawn per frame.
const STAR_VARIANTS = 4, LAYERS = [[.13, 30, .42], [.38, 26, .66], [1, 20, .95]];
let stars = null, sheets = null;
const rgb = hex => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
/** Gas painted per pixel from warped noise: filaments, pockets and dark lanes. `fade` closes it into a disc. */
export function gasTexture({ size = 256, seed = 1, colors, scale = 3, warp = 1.3, from = .42, gain = 2.2, alpha = .9, stretch = 1, spiral = 0, fade = true, tile = false }) {
    const surface = document.createElement('canvas'); surface.width = surface.height = size; const c = surface.getContext('2d'), image = c.createImageData(size, size), out = image.data, A = rgb(colors[0]), B = rgb(colors[1]), C = rgb(colors[2] || '#ffffff');
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        let u = x / size * 2 - 1, v = y / size * 2 - 1; const d = Math.hypot(u, v); if (fade && d >= 1) continue;
        if (spiral) { const a = Math.atan2(v, u) + (1 - d) * spiral; u = Math.cos(a) * d; v = Math.sin(a) * d; }
        let p = u * scale + 20, q = v * scale * stretch + 20; const w = fbm(p + 3, q + 9, seed + 500, 3) - .5, z = fbm(p - 7, q + 2, seed + 900, 3) - .5; p += w * warp * 2.4; q += z * warp * 2.4;
        const body = fbm(p, q, seed, 5), thin = 1 - Math.abs(fbm(p * 1.7 + 11, q * 1.7, seed + 1700, 4) * 2 - 1), lane = fbm(p * .8 + 40, q * .8, seed + 2600, 3); let k = Math.max(0, (body - from) * gain) + Math.max(0, thin - .8) * .9 * body; k *= Math.min(1, Math.max(.12, (lane - .3) * 3.4));
        if (fade) k *= Math.min(1, (1 - d) * 2.6); if (tile) { const edge = Math.min(x, y, size - 1 - x, size - 1 - y) / (size * .22); k *= Math.min(1, edge); } k = Math.min(1, k); if (k <= .003) continue;
        const m = Math.min(1, Math.max(0, (fbm(p * .6 + 70, q * .6, seed + 3400, 3) - .34) * 3)), hot = Math.max(0, k - .6) * 1.5, o = (y * size + x) * 4; for (let i = 0; i < 3; i++) out[o + i] = (A[i] + (B[i] - A[i]) * m) * (1 - hot) + C[i] * hot; out[o + 3] = 255 * k * alpha;
    }
    c.putImageData(image, 0, 0); return surface;
}
function starSheets() {
    return LAYERS.map(([, count, strength], depth) => Array.from({ length: STAR_VARIANTS }, (_, variant) => {
        const random = seededRandom(depth * 91 + variant * 17 + 5); random();
        return Array.from({ length: count * 2 }, (_, i) => { const x = random(), y = random(), dust = i >= count, size = dust ? .45 : .55 + random() ** 3 * (1.1 + depth * .8), tint = random(); return { x, y, size, alpha: dust ? strength * .34 : strength * (.35 + random() * .65), tint: tint > .9 ? 0 : tint > .74 ? 1 : tint > .4 ? 2 : 3 }; });
    }));
}
const STAR_TINTS = ['#ffd9b0', '#a9c8ff', '#e6f6ff', '#9ab8d0'];
let flares = null, backdrop = null;
const flareSprites = () => STAR_TINTS.map(color => { const image = document.createElement('canvas'); image.width = image.height = 24; const c = image.getContext('2d'), g = c.createRadialGradient(12, 12, 0, 12, 12, 12); g.addColorStop(0, '#ffffff'); g.addColorStop(.13, color); g.addColorStop(.3, `${color}55`); g.addColorStop(1, `${color}00`); c.fillStyle = g; c.fillRect(0, 0, 24, 24); return image; });
/** Gas, sun and base colour move so slowly that a quarter-size picture is repainted only when they shift. */
function paintBackdrop(w, h, x, y, zoom, rotation, calm) {
    const k = .25, ox = x * Math.sqrt(zoom), oy = y * Math.sqrt(zoom), known = backdrop;
    if (known && known.w === w && known.h === h && Math.abs(known.ox - ox) < 26 && Math.abs(known.oy - oy) < 26 && Math.abs(known.rotation - rotation) < .004 && Math.abs(known.calm - calm) < .04) return known.canvas;
    const surface = known?.canvas || document.createElement('canvas'); if (surface.width !== Math.ceil(w * k) || surface.height !== Math.ceil(h * k)) { surface.width = Math.ceil(w * k); surface.height = Math.ceil(h * k); }
    const c = surface.getContext('2d', { alpha: false }); c.setTransform(k, 0, 0, k, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    const bg = c.createRadialGradient(w * .3, h * .22, 12, w * .5, h * .52, Math.max(w, h) * .95); bg.addColorStop(0, '#11263c'); bg.addColorStop(.42, '#081524'); bg.addColorStop(1, '#02060d'); c.fillStyle = bg; c.fillRect(0, 0, w, h);
    c.translate(w / 2, h / 2); c.rotate(-rotation); const turned = Math.abs(Math.sin(rotation)) > .001, hw = turned ? Math.hypot(w, h) / 2 : w / 2, hh = turned ? hw : h / 2, span = Math.max(w, h), strength = 1 - calm * .62;
    for (const [sheet, depth, size, alpha] of [[0, .035, 1.5, .85], [1, .07, 1.05, .7]]) { const s = span * size, sx = -((ox * depth) % s), sy = -((oy * depth) % s); c.globalAlpha = alpha * strength; for (let j = -2; j <= 1; j++) for (let i = -2; i <= 1; i++) { const px = sx + i * s + (j & 1) * s * .5 + s * .2, py = sy + j * s * .72 + s * .1; if (px > hw || px + s < -hw || py > hh || py + s * .9 < -hh) continue; c.drawImage(sheets[sheet], px, py, s, s * .9); } }
    // The sun sits where every rock and hull is lit from.
    const sx = -hw * .78 - Math.max(-40, Math.min(40, x * .0012)), sy = -hh * .86 - Math.max(-30, Math.min(30, y * .0012)), r = span * .42; c.globalCompositeOperation = 'lighter'; c.globalAlpha = .55 * strength; const sun = c.createRadialGradient(sx, sy, 0, sx, sy, r); sun.addColorStop(0, '#fffaf0'); sun.addColorStop(.022, '#fff0d0e6'); sun.addColorStop(.06, '#ffd9a05c'); sun.addColorStop(.2, '#9fb8d824'); sun.addColorStop(.5, '#7fb0e00d'); sun.addColorStop(1, '#7fb0e000'); c.fillStyle = sun; c.fillRect(sx - r, sy - r, r * 2, r * 2);
    backdrop = { canvas: surface, w, h, ox, oy, rotation, calm }; return surface;
}
/**
 * Fills the view. `x`,`y` = world point at the centre, `rotation` = heading of a hull whose deck stays level.
 * `calm` = 0..1 lowers the decoration on the chart, where symbols must win.
 */
export function drawCosmos(ctx, w, h, { x = 0, y = 0, zoom = 1, time = 0, rotation = 0, calm = 0 } = {}) {
    stars ||= starSheets(); flares ||= flareSprites(); sheets ||= [gasTexture({ seed: 41, colors: ['#2c5f9e', '#5b3fa0', '#8fc8e8'], scale: 2.1, from: .4, gain: 1.7, alpha: .62, tile: true }), gasTexture({ seed: 977, colors: ['#1f6f78', '#37417f', '#c08fd0'], scale: 2.7, from: .44, gain: 1.9, alpha: .55, tile: true })];
    ctx.save(); ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = true; ctx.drawImage(paintBackdrop(w, h, x, y, zoom, rotation, calm), 0, 0, w, h);
    ctx.translate(w / 2, h / 2); ctx.rotate(-rotation); const turned = Math.abs(Math.sin(rotation)) > .001, hw = turned ? Math.hypot(w, h) / 2 : w / 2, hh = turned ? hw : h / 2, dim = 1 - calm * .35;
    let chunk = 3072; while (chunk * zoom < 260 && chunk < 1e9) chunk *= 2; const size = chunk * zoom, parts = Math.max(1, Math.min(8, Math.round(size / 420))), part = size / parts;
    LAYERS.forEach(([depth], layer) => {
        const cx = x * depth, cy = y * depth;
        for (let j = Math.floor((cy - hh / zoom) / chunk); j <= Math.floor((cy + hh / zoom) / chunk); j++) for (let i = Math.floor((cx - hw / zoom) / chunk); i <= Math.floor((cx + hw / zoom) / chunk); i++) {
            const hash = (Math.imul(i | 0, 374761393) ^ Math.imul(j | 0, 668265263) ^ layer * 7919) >>> 0, px = (i * chunk - cx) * zoom, py = (j * chunk - cy) * zoom;
            for (let v = 0; v < parts; v++) for (let u = 0; u < parts; u++) {
                const ax = px + u * part, ay = py + v * part; if (ax > hw || ay > hh || ax + part < -hw || ay + part < -hh) continue;
                for (const star of stars[layer][(hash + u * 3 + v * 5) % STAR_VARIANTS]) { const sx = ax + star.x * part, sy = ay + star.y * part; if (sx < -hw || sy < -hh || sx > hw || sy > hh) continue; ctx.globalAlpha = star.alpha * dim; if (star.size > 1.1) { const q = star.size * 5; ctx.drawImage(flares[star.tint], sx - q, sy - q, q * 2, q * 2); } else { ctx.fillStyle = STAR_TINTS[star.tint]; const q = star.size * 1.7; ctx.fillRect(sx, sy, q, q); } }
            }
            // A single bright star per chunk keeps twinkling.
            if (layer === 2) { const bx = px + ((hash % 997) / 997) * size, by = py + ((hash % 613) / 613) * size; if (bx < -hw || by < -hh || bx > hw || by > hh) continue; const beat = .55 + .45 * Math.sin(time * 1.3 + hash % 7), l = 5 + beat * 6; ctx.globalAlpha = beat * .8 * (1 - calm * .5); ctx.fillStyle = '#e9f7ff'; ctx.fillRect(bx - 1, by - 1, 2, 2); ctx.fillRect(bx - l, by - .35, l * 2, .7); ctx.fillRect(bx - .35, by - l, .7, l * 2); }
        }
    });
    ctx.restore();
}
