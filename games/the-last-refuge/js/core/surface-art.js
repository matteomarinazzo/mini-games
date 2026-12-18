// V15 surfaces: per-pixel lit rock and the wear pass shared by everything built of metal. Used only while a
// sprite is being rasterised, never per frame.
const TAU = Math.PI * 2;
const TABLE = (() => { const out = new Float32Array(65536); let s = 9241; for (let i = 0; i < out.length; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; out[i] = (s >>> 8 & 0xffff) / 65535; } return out; })();
function noise(x, y, seed) {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), at = (a, b) => TABLE[(a * 157 + b * 2713 + seed) & 65535];
    const top = at(ix, iy) + (at(ix + 1, iy) - at(ix, iy)) * u, low = at(ix, iy + 1) + (at(ix + 1, iy + 1) - at(ix, iy + 1)) * u; return top + (low - top) * v;
}
export const fbm = (x, y, seed, octaves = 4) => { let sum = 0, gain = .5, total = 0; for (let i = 0; i < octaves; i++) { sum += noise(x, y, seed + i * 911) * gain; total += gain; gain *= .5; x = x * 2.03 + 7.1; y = y * 2.03 - 3.7; } return sum / total; };
const rgb = hex => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];

/** Five families of silhouettes; the radius never leaves the collision ellipse. */
export function rockRadius(random, family) {
    const a = random() * TAU, b = random() * TAU, d = random() * TAU, corners = 7 + Math.floor(random() * 4), cut = Array.from({ length: corners }, () => .72 + random() * .28), bite = random() * TAU;
    return angle => {
        const t = ((angle % TAU) + TAU) % TAU; let r;
        if (family === 2) { const k = t / TAU * corners, i = Math.floor(k), f = k - i, p = cut[i % corners], q = cut[(i + 1) % corners], w = TAU / corners; r = p * q * Math.sin(w) / (p * Math.sin(w * f) + q * Math.sin(w * (1 - f))); }
        else if (family === 3) r = .74 + .24 * Math.abs(Math.cos(t - a)) ** 1.4 + .03 * Math.sin(t * 5 + b);
        else r = .86 + .085 * Math.sin(t * 2 + a) + .05 * Math.sin(t * 3 + b) + .03 * Math.sin(t * 6 + d);
        if (family === 4) { const gap = Math.abs(Math.atan2(Math.sin(t - bite), Math.cos(t - bite))); r -= .26 * Math.exp(-((gap / .34) ** 2)); }
        return Math.min(1, Math.max(.5, r + (fbm(Math.cos(t) * 4 + 9, Math.sin(t) * 4 + 9, 77 + Math.floor(a * 900), 3) - .5) * .13));
    };
}
/**
 * Rasterises a lit boulder. `tones` = light, mid, dark; `veins` paints a mineral network that glows on its own;
 * `patch` covers part of the surface with a second matter (moss, ice, rust); `light` is the angle of the sun.
 */
export function rockSurface({ size, ratio = 1, radius, seed = 1, tones, light = -2.3, craters = [], veins = null, patch = null, rough = 1, dim = 0 }) {
    const w = Math.max(6, Math.round(ratio >= 1 ? size : size * ratio)), h = Math.max(6, Math.round(ratio >= 1 ? size / ratio : size)), surface = document.createElement('canvas'); surface.width = w; surface.height = h;
    const c = surface.getContext('2d'), image = c.createImageData(w, h), out = image.data, height = new Float32Array(w * h), edge = new Float32Array(w * h), radii = new Float32Array(361); for (let i = 0; i <= 360; i++) radii[i] = radius(i / 360 * TAU);
    const detail = w >= 90 ? 4 : 3;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const u = (x + .5) / w * 2 - 1, v = (y + .5) / h * 2 - 1, t = (Math.atan2(v, u) / TAU + 1) % 1 * 360, i = t | 0, d = Math.hypot(u, v) / (radii[i] + (radii[i + 1] - radii[i]) * (t - i)), k = y * w + x; edge[k] = d; if (d > 1.08) continue;
        let z = Math.sqrt(Math.max(0, 1 - Math.min(1, d) ** 2.6)) * .78 + (fbm(u * 2.1 + 5, v * 2.1 + 5, seed, detail) - .5) * .5 * rough; const ridge = 1 - Math.abs(noise(u * 4.4 + 31, v * 4.4 + 17, seed + 37) * 2 - 1); z += ridge * ridge * .07 * rough;
        for (const p of craters) { const q = Math.hypot(u - p[0], (v - p[1])) / p[2]; if (q < 1) z += (q * q - 1) * p[2] * .62 + (q > .78 ? (q - .78) * p[2] * .8 : 0); else if (q < 1.4) z += (1.4 - q) * p[2] * .44; } height[k] = z;
    }
    const L = [Math.cos(light) * .74, Math.sin(light) * .74, .66], A = rgb(tones[0]), B = rgb(tones[1]), D = rgb(tones[2]), V = veins && rgb(veins.color), V2 = veins && rgb(veins.core || '#ffffff'), P = patch && rgb(patch.color), step = w / 2;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const k = y * w + x, d = edge[k]; if (d > 1.04) continue; const left = height[x ? k - 1 : k], right = height[x < w - 1 ? k + 1 : k], up = height[y ? k - w : k], down = height[y < h - 1 ? k + w : k], gx = (left - right) * step * .5, gy = (up - down) * step * .5 * (h / w), n = 1 / Math.sqrt(gx * gx + gy * gy + 1), lit = Math.max(0, (gx * L[0] + gy * L[1] + L[2]) * n);
        const u = (x + .5) / w * 2 - 1, v = (y + .5) / h * 2 - 1, soil = fbm(u * 3.3 + 50, v * 3.3 + 20, seed + 400, 3), grain = TABLE[(x * 71 + y * 4099 + seed) & 65535] - .5, s = Math.min(1, Math.max(0, (soil - .28) * 1.9));
        let r, g, b; if (s < .5) { r = D[0] + (B[0] - D[0]) * s * 2; g = D[1] + (B[1] - D[1]) * s * 2; b = D[2] + (B[2] - D[2]) * s * 2; } else { r = B[0] + (A[0] - B[0]) * (s - .5) * 1.5; g = B[1] + (A[1] - B[1]) * (s - .5) * 1.5; b = B[2] + (A[2] - B[2]) * (s - .5) * 1.5; }
        if (P) { const m = Math.min(1, Math.max(0, (fbm(u * 2.6 + 80, v * 2.6 + 12, seed + 71, 3) - patch.from) * 7)); r += (P[0] - r) * m; g += (P[1] - g) * m; b += (P[2] - b) * m; }
        const power = .3 + lit * 1.24 + grain * .09; r *= power; g *= power; b *= power; const rim = Math.max(0, d - .74) / .26, away = Math.max(0, -(u * L[0] + v * L[1])); r += rim * rim * away * 26; g += rim * rim * away * 46; b += rim * rim * away * 74;
        if (V) { const f = Math.abs(fbm(u * veins.scale + 3, v * veins.scale + 60, seed + 1300, 3) * 2 - 1), mask = fbm(u * 1.7 + 9, v * 1.7 + 4, seed + 3000, 2); if (mask > veins.from) { const glow = Math.max(0, 1 - f / (veins.width * 4)), core = Math.max(0, 1 - f / veins.width), q = Math.min(1, (mask - veins.from) * 9); r += (V[0] * glow * .42 + (V2[0] - r) * core * .9) * q; g += (V[1] * glow * .42 + (V2[1] - g) * core * .9) * q; b += (V[2] * glow * .42 + (V2[2] - b) * core * .9) * q; } }
        if (dim) { const grey = (r + g + b) / 3; r += (grey - r) * dim; g += (grey - g) * dim; b += (grey - b) * dim; r *= 1 - dim * .3; g *= 1 - dim * .3; b *= 1 - dim * .3; }
        const o = k * 4; out[o] = r; out[o + 1] = g; out[o + 2] = b; out[o + 3] = 255 * Math.min(1, Math.max(0, (1.005 - d) * w * .24));
    }
    c.putImageData(image, 0, 0); return surface;
}

let grain = null;
function grainPattern(c) {
    if (!grain) { grain = document.createElement('canvas'); grain.width = grain.height = 128; const g = grain.getContext('2d'), image = g.createImageData(128, 128); for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const brushed = TABLE[(y * 977 + 11) & 65535] * .5 + TABLE[(y * 131 + (x >> 4) * 17) & 65535] * .5, value = 92 + (TABLE[(x * 31 + y * 1777) & 65535] * .55 + brushed * .45) * 74, o = (y * 128 + x) * 4; image.data[o] = image.data[o + 1] = image.data[o + 2] = value; image.data[o + 3] = 255; } g.putImageData(image, 0, 0); }
    return c.createPattern(grain, 'repeat');
}
const copyOf = source => { const layer = document.createElement('canvas'); layer.width = source.width; layer.height = source.height; const c = layer.getContext('2d'); c.drawImage(source, 0, 0); return [layer, c]; };
/** Wear, dust, burns, scratches and one consistent light on an already painted metal sprite. */
export function weather(surface, random, { light = -2.3, wear = 1, burn = 0, rust = '#8a4a24' } = {}) {
    const c = surface.getContext('2d'), w = surface.width, h = surface.height, size = Math.max(w, h); c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
    const [grainLayer, g] = copyOf(surface); g.globalCompositeOperation = 'source-in'; g.fillStyle = grainPattern(g); g.fillRect(0, 0, w, h); c.globalCompositeOperation = 'overlay'; c.globalAlpha = .62; c.drawImage(grainLayer, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-atop';
    const blot = (x, y, r, color, a) => { const s = c.createRadialGradient(x, y, 0, x, y, r); s.addColorStop(0, color + Math.round(a * 255).toString(16).padStart(2, '0')); s.addColorStop(1, color + '00'); c.fillStyle = s; c.fillRect(x - r, y - r, r * 2, r * 2); };
    for (let i = 0; i < 7 * wear; i++) blot(random() * w, random() * h, size * (.05 + random() * .12), random() < .45 ? rust : '#05090e', .12 + random() * .26);
    for (let i = 0; i < burn; i++) { const x = w * (.2 + random() * .6), y = h * (.2 + random() * .6), r = size * (.08 + random() * .13); blot(x, y, r, '#020305', .8); blot(x, y, r * .5, '#ff6a2a', .09); }
    c.lineCap = 'round'; for (let i = 0; i < 16 * wear; i++) { const x = random() * w, y = random() * h, a = random() * TAU, l = size * (.015 + random() * .07); c.strokeStyle = random() < .6 ? 'rgba(232,244,246,.28)' : 'rgba(3,8,12,.42)'; c.lineWidth = Math.max(.6, size * .003); c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
    const lx = Math.cos(light), ly = Math.sin(light), sun = c.createLinearGradient(w / 2 + lx * w * .5, h / 2 + ly * h * .5, w / 2 - lx * w * .5, h / 2 - ly * h * .5); sun.addColorStop(0, 'rgba(240,250,255,.24)'); sun.addColorStop(.42, 'rgba(240,250,255,0)'); sun.addColorStop(.58, 'rgba(2,6,12,0)'); sun.addColorStop(1, 'rgba(2,6,12,.5)'); c.fillStyle = sun; c.fillRect(0, 0, w, h);
    const shift = Math.max(1, size * .009); for (const [sign, color, alpha] of [[1, '#f2fbff', .62], [-1, '#01040a', .6]]) { const [rim, r] = copyOf(surface); r.globalCompositeOperation = 'source-in'; r.fillStyle = color; r.fillRect(0, 0, w, h); r.globalCompositeOperation = 'destination-out'; r.drawImage(surface, -lx * shift * sign, -ly * shift * sign); c.globalAlpha = alpha; c.drawImage(rim, 0, 0); } c.restore();
}
/** Irregular bites in a silhouette, with the torn rim left dark and hot. */
export function breakEdges(surface, random, count, scale) {
    const c = surface.getContext('2d'), w = surface.width, h = surface.height; c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
    for (let i = 0; i < count; i++) {
        const a = random() * TAU, x = w / 2 + Math.cos(a) * w * .36, y = h / 2 + Math.sin(a) * h * .36, r = Math.min(w, h) * scale * (.55 + random() * .7), points = Array.from({ length: 8 }, (_, k) => { const t = k / 8 * TAU, q = r * (.5 + random() * .7); return [x + Math.cos(t) * q, y + Math.sin(t) * q]; }), trace = () => { c.beginPath(); points.forEach(([u, v], k) => k ? c.lineTo(u, v) : c.moveTo(u, v)); c.closePath(); };
        c.globalCompositeOperation = 'source-atop'; c.lineJoin = 'round'; trace(); c.strokeStyle = '#04080c'; c.lineWidth = r * .42; c.stroke(); trace(); c.strokeStyle = '#ff9a5a99'; c.lineWidth = r * .14; c.stroke(); c.globalCompositeOperation = 'destination-out'; trace(); c.fill();
    }
    c.restore();
}
/** Loose fragments floating around a broken piece; they belong to its picture and never collide. */
export function scatter(surface, random, count, tones = ['#7f959c', '#4b616a', '#b58a5c'], grain = 1) {
    const c = surface.getContext('2d'), w = surface.width, h = surface.height, s = Math.max(w, h); c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'destination-over';
    for (let i = 0; i < count; i++) { const a = random() * TAU, k = .37 + random() * .1, x = w / 2 + Math.cos(a) * w * k, y = h / 2 + Math.sin(a) * h * k, r = s * (.008 + random() * .02) * grain, t = random() * TAU; c.fillStyle = tones[Math.floor(random() * tones.length)]; c.strokeStyle = '#0a131a'; c.lineWidth = Math.max(.5, r * .2); c.beginPath(); for (let q = 0; q < 4; q++) { const v = t + q / 4 * TAU, m = r * (.6 + random() * .8); c.lineTo(x + Math.cos(v) * m, y + Math.sin(v) * m); } c.closePath(); c.fill(); c.stroke(); }
    c.restore();
}
