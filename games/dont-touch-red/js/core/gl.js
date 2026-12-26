// Moteur WebGL2 maison pour Don't Touch Red : sol LED en shader, reflets planaires, bloom, squelette par uniforms, qualité adaptative.
export const BONES = 18, NLED = 224;
const HEAD = `#version 300 es
precision highp float; precision highp int;
`;
const COMMON = `
uniform vec3 uCam, uStrip, uAmb;
uniform float uT;
uniform sampler2D uGlow;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec3 floorL(vec2 p) {
    vec3 g = texture(uGlow, p / 48. + .5).rgb;
    return vec3(1., .05, .03) * g.r * 3.2 + vec3(.05, 1., .42) * g.g * 1.7 + vec3(.50, .64, 1.) * g.b * .34;
}
float lamps(vec2 q, float s) {
    vec2 c = abs(mod(q + 4., 8.) - 4.);
    return smoothstep(1.7 + s, 1.7 - s, c.x) * smoothstep(.34 + s, .34 - s, c.y);
}
float neon(vec3 p) {
    vec2 a = abs(p.xz); float dw = 24. - max(a.x, a.y), u = a.x > a.y ? p.z : p.x;
    float d = abs(mod(u + 400., 8.) - 4.);
    return exp(-max(dw, 0.) * .75) * (.8 * exp(-abs(p.y - 7.3) * 1.7) + .6 * exp(-abs(p.y - .3) * 2.1) + .6 * exp(-d * 2.1));
}
vec3 enc(vec3 x, vec2 f) {
    x = max(x, 0.);
    x = clamp(x * (2.51 * x + .03) / (x * (2.43 * x + .59) + .14), 0., 1.);
    return pow(x, vec3(.4545)) + (hash(f) - .5) / 180.;
}`;

const VS = HEAD + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; layout(location=3) in uvec4 aX;
uniform mat4 uVP, uB[${BONES}];
uniform float uFlip;
out vec3 vW, vN; out vec4 vC; out vec2 vU; flat out int vM;
void main() {
    mat4 m = uB[aX.x];
    vec4 w = m * vec4(aP, 1.);
    vW = w.xyz; vN = mat3(m) * aN; vC = aC; vM = int(aX.y); vU = vec2(aX.zw) / 255.;
    gl_Position = uVP * vec4(w.x, w.y * uFlip, w.z, 1.);
}`;

// Matières : 0 métal sombre, 1 coque du robot, 2 peinture brillante, 3 lumière du robot, 4 acier, 5 visière, 6 mur, 7 néon, 8 émissif fixe, 9 obstacle, 10 néon d'obstacle
const FS = HEAD + COMMON + `
in vec3 vW, vN; in vec4 vC; in vec2 vU; flat in int vM;
uniform vec3 uBody, uAcc, uPl; uniform float uLit;
out vec4 o;
vec3 env(vec3 p, vec3 r, float s) {
    vec3 c = vec3(.010, .014, .026) + uAmb * .10;
    if (r.y < -.02) {
        float t = min(p.y / -r.y, 7.);
        c += floorL(p.xz + r.xz * t) * .55;
    } else {
        vec2 q = p.xz + r.xz * (8. - p.y) / max(r.y, .06);
        c += vec3(.86, .93, 1.) * lamps(q, .25 + s) * 1.7 * smoothstep(.04, .3, r.y);
        c += uStrip * .55 * smoothstep(.22, .0, abs(r.y - .20));
    }
    return c;
}
void main() {
    vec3 V = uCam - vW; float d = length(V); V /= d;
    vec3 n = normalize(vN); float nv = clamp(dot(n, V), 0., 1.);
    vec3 c; float g = 0.;
    if (vM >= 9) {   // obstacle entre la caméra et le joueur : tramé pour garder le robot visible
        vec3 ab = uPl - uCam; float t = clamp(dot(vW - uCam, ab) / dot(ab, ab), 0., .93), k = length(vW - uCam - ab * t);
        if (t < .93 && k < 1.15) { vec2 q = mod(floor(gl_FragCoord.xy), 2.); if (q.x + q.y * 2. < 3.4 * (1.15 - k) / .5) discard; }
    }
    if (vM == 3 || vM == 7 || vM == 8 || vM == 10) {
        vec3 e = vM == 3 ? uAcc * uLit : vM == 7 ? uStrip : vec3(1.);
        c = vC.rgb * e * (vM == 3 ? 1.5 : 1.7) + vC.rgb * dot(e, vec3(.33)) * nv * nv * (vM == 8 ? .15 : vM == 3 ? .16 : .55);
        g = vC.a * (vM == 3 ? uLit : 1.);
        if (vM == 3) c += vec3(.008);
    } else {
        vec3 a = vC.rgb; float f0 = .05, s = .5, sp = .35, w = 0.;
        if (vM == 1) { a *= uBody; f0 = .06; s = .12; sp = .9; }
        else if (vM == 2) { f0 = .06; s = .15; sp = .8; }
        else if (vM == 4) { f0 = .42; s = .2; sp = 1.; a *= .55; }
        else if (vM == 5) { f0 = .10; s = .04; sp = 1.; }
        else if (vM == 6 || vM == 9) { w = 1.; a *= .93 + .14 * hash(floor(vec2(vW.x + vW.z, vW.y * 9.) * vec2(3., 9.))); }
        a *= a;
        vec3 up = vec3(.46, .56, .76) * (.05 + .42 * pow(n.y * .5 + .5, 2.));
        vec3 dn = floorL(vW.xz + n.xz * .8) * (w > .5 ? .62 - .5 * n.y : .42 - .48 * n.y) * exp(-max(vW.y, 0.) * (w > .5 ? .55 : .62));
        vec3 L = normalize(vec3(.35, .85, -.4)); float df = max(dot(n, L), 0.);
        c = a * (up + dn + vec3(.70, .74, .82) * df * (w > .5 ? .25 : .80) + uAmb * .22);
        c += a * uStrip * neon(vW) * 1.9;
        vec3 r = reflect(-V, n); float fr = f0 + (1. - f0) * pow(1. - nv, 5.);
        c += env(vW, r, s) * fr * sp * (vM == 4 ? vC.rgb * 1.6 : vec3(1.));
        if (w < .5) c += (uStrip * .20 + dn * .05) * pow(1. - nv, 3.) * (vM == 0 ? .5 : 1.);
        else c += uStrip * neon(vW) * .05;
        g = 0.;
    }
    float fg = 1. - exp(-d * .009);
    o = vec4(enc(mix(c, vec3(.006, .010, .020) + uAmb * .05, fg), gl_FragCoord.xy), g);
}`;

const FLOOR = HEAD + COMMON + `
in vec3 vW, vN; in vec4 vC; in vec2 vU; flat in int vM;
uniform sampler2D uLed, uRefl;
uniform vec2 uRes; uniform vec4 uZA, uZB, uFt, uWv; uniform float uRf;
out vec4 o;
float inR(vec2 p, vec4 z) { vec2 q = step(abs(p - z.xy), z.zw); return q.x * q.y; }
void main() {
    vec2 p = vW.xz; vec3 V = uCam - vW; float d = length(V); V /= d;
    vec2 g = (p + 16.) * 7., gx = dFdx(g), gy = dFdy(g);
    float px = max(length(gx), length(gy)), glow = 0., gloss, inA = step(max(abs(p.x), abs(p.y)), 16.);
    vec3 col, rn = vec3(0.), gm = texture(uGlow, p / 48. + .5).rgb;
    if (inA > .5) {
        vec2 ce = floor(g), f = g - ce - .5, t = mod(g, 14.), et = min(t, 14. - t);
        float e = min(et.x, et.y), near = 1. - smoothstep(.34, .8, px), r = length(f);
        const float R = .375;
        float act = smoothstep(1. - min(px, 1.) * .5, 1. + min(px, 1.) * .5, e);
        vec2 lc = (ce + .5) / 7. - 16.;
        float red = near > .0 ? texelFetch(uLed, ivec2(ce), 0).r : 0.;
        if (near < 1.) {
            vec2 a = length(gx) > length(gy) ? gx : gy, u = g / 224.; a /= 224.;
            float rf = (texture(uLed, u - a * .375).r + texture(uLed, u - a * .125).r + texture(uLed, u + a * .125).r + texture(uLed, u + a * .375).r) * .25;
            red = mix(rf, red, near);
        }
        float zb = inR(lc, uZB), za = inR(lc, uZA), gr = max(zb, za * .55);
        gr *= .82 + .18 * sin(length(lc - (zb > .5 ? uZB.xy : uZA.xy)) * 3.2 - uT * 4.2);
        float wh = 1.; vec2 q = lc - uFt.xy; float fd = length(q);
        wh += 1.5 * uFt.w * exp(-fd * fd * 2.2) + 1.6 * uFt.z * exp(-pow((fd - (1. - uFt.z) * 3.4) * 2.2, 2.));
        float wv = uWv.w * exp(-pow((length(lc - uWv.xy) - uWv.z) * 1.1, 2.));
        vec3 lw = vec3(.62, .74, .95) * .30 * wh + vec3(.10, 1., .5) * wv * .7;
        float on = max(red, gr);
        vec3 le = mix(lw, vec3(.03, 1., .34) * 1.15, step(.02, gr) * gr);
        le = mix(le, vec3(1.25, .010, .006) * (.22 + 1.5 * red), smoothstep(.02, .5, red));
        float lit = clamp(max(red * 1.05, gr * .62) + wv * .25 + (wh - 1.) * .05, 0., 1.);
        vec3 pan = vec3(.011, .013, .019) * (.7 + .3 * hash(ce));
        pan += vec3(.030, .040, .062) * smoothstep(.16, .05, abs(e - .42)) * near;
        pan *= smoothstep(.0, .22, e);
        float dm = smoothstep(R + px * .6, R - px * .6, r) * act, h = clamp(1. - r / R, 0., 1.);
        vec3 nl = vec3(f.x, sqrt(max(R * R - r * r, .0)) + .06, f.y); nl = normalize(nl);
        float hi = pow(max(dot(nl, normalize(normalize(vec3(.35, .85, -.4)) + V)), 0.), 60.);
        vec3 lens = le * (.30 + 1.9 * h * h) + (vec3(1.) * on * .85 + le * .9 * (1. - min(on, 1.))) * h * h * h * (on > .02 ? red > .02 ? vec3(1., .30, .20) : vec3(.5, 1., .7) : vec3(1.)) + hi * vec3(.55, .62, .75) * .5;
        float halo = exp(-r * r * 7.) * act;
        vec3 nc = mix(pan + le * halo * (.10 + .30 * lit), lens, dm);
        vec3 fc = pan + le * act * .52;
        col = mix(fc, nc, near);
        glow = lit * act * mix(.42, dm + halo * .25, near);
        rn = vec3(f.x, 0., f.y) * dm * near;
        gloss = mix(1., .25, dm * near) * smoothstep(0., .3, e);
    } else {
        vec2 t = mod(p, 2.), et = min(t, 2. - t); float e = min(et.x, et.y), a = max(fwidth(p.x), fwidth(p.y));
        float s = smoothstep(.02, .02 + a + .02, e);
        vec2 k = abs(fract(p * 5.) - .5); float tr = smoothstep(.42, .5, max(k.x, k.y)) * (1. - smoothstep(.02, .08, a));
        col = vec3(.016, .020, .031) * (.75 + .5 * hash(floor(p * .5))) * s * (1. - tr * .35);
        col += vec3(.035, .045, .07) * smoothstep(.05, .0, abs(e - .05)) * (1. - smoothstep(.01, .06, a));
        gloss = .75 * s;
    }
    vec3 sp = vec3(1., .05, .03) * gm.r * .30 + vec3(.05, 1., .42) * gm.g * .13;
    col += sp * (inA > .5 ? .55 : 1.) + uStrip * neon(vec3(p.x, 0., p.y)) * .16;
    float F = mix(.14, .85, pow(1. - clamp(V.y, 0., 1.), 4.)) * gloss;
    if (uRf > .5) {
        vec3 a = texture(uRefl, gl_FragCoord.xy / uRes + rn.xz * vec2(.04, .07)).rgb; col += a * a * 1.25 * F;
    } else {
        vec3 r = reflect(-V, vec3(0., 1., 0.)); vec2 q = p + r.xz * 8. / max(r.y, .05);
        col += (vec3(.8, .9, 1.) * lamps(q, .5) * .8 + uStrip * .25 * smoothstep(.3, .0, abs(r.y - .22))) * F * step(max(abs(q.x), abs(q.y)), 24.);
    }
    float fg = 1. - exp(-d * .009);
    o = vec4(enc(mix(col, vec3(.006, .010, .020) + uAmb * .05, fg), gl_FragCoord.xy), glow * (1. - fg * .5));
}`;

// Effets : 0 ombre douce, 1 rideau de lumière, 2 faisceau, 3 verre
const FX = HEAD + COMMON + `
in vec3 vW, vN; in vec4 vC; in vec2 vU; flat in int vM;
uniform vec3 uCol; uniform float uAl;
out vec4 o;
void main() {
    vec3 V = normalize(uCam - vW), n = normalize(vN);
    if (vM == 0) { vec2 q = vU * 2. - 1.; float a = smoothstep(1., .1, length(q)); o = vec4(0., 0., 0., a * a * uAl); return; }
    if (vM == 1) {
        float h = vU.y, a = pow(1. - h, 2.2) * (.75 + .25 * sin(h * 22. - uT * 5.)) + smoothstep(.05, .0, h) * .5;
        o = vec4(uCol * a * uAl, a * uAl * .35); return;
    }
    if (vM == 2) {
        float k = abs(dot(n.xz, normalize(V.xz))), h = vW.y / 8.;
        float a = k * k * (.85 - .55 * h) * (.82 + .18 * sin(vW.y * 5. - uT * 7.));
        o = vec4((uCol + vec3(.5) * pow(k, 6.)) * a * uAl, a * uAl * .6); return;
    }
    float nv = abs(dot(n, V)), f = pow(1. - nv, 3.);
    float st = smoothstep(.06, .0, abs(fract((vW.x + vW.z) * .25 + vW.y * .35) - .5) - .02) * .035;
    vec3 c = uStrip * .35 + floorL(vW.xz) * .35 + vec3(.10, .14, .20);
    o = vec4(enc(c, gl_FragCoord.xy), .045 + f * .22 + st);
}`;

const QVS = HEAD + `out vec2 u; void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); u = p; gl_Position = vec4(p * 2. - 1., 0., 1.); }`;
const DOWN = HEAD + `in vec2 u; uniform sampler2D uS; uniform vec2 uD; uniform float uK; out vec4 o;
vec3 s(vec2 p) { vec4 c = texture(uS, p); return uK > .5 ? c.rgb * c.rgb * c.a : c.rgb; }
void main() { o = vec4((s(u + uD) + s(u - uD) + s(u + vec2(uD.x, -uD.y)) + s(u + vec2(-uD.x, uD.y))) * .25, 1.); }`;
const BLUR = HEAD + `in vec2 u; uniform sampler2D uS; uniform vec2 uD; out vec4 o;
void main() { o = vec4(texture(uS, u).rgb * .227 + (texture(uS, u + uD * 1.385).rgb + texture(uS, u - uD * 1.385).rgb) * .316 + (texture(uS, u + uD * 3.231).rgb + texture(uS, u - uD * 3.231).rgb) * .0703, 1.); }`;
const COMP = HEAD + `in vec2 u; uniform sampler2D uS, uB1, uB2; uniform float uBl, uHit; uniform vec2 uRes; out vec4 o;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
void main() {
    vec3 c = texture(uS, u).rgb;
    if (uBl > .5) { vec3 b = texture(uB1, u).rgb * .75 + texture(uB2, u).rgb * 1.15; b = sqrt(clamp(b, 0., 1.)) * smoothstep(0., .02, max(b.r, max(b.g, b.b))); c = 1. - (1. - c) * (1. - b * .62); }
    vec2 q = u - .5; float v = dot(q, q);
    c *= 1. - v * .75;
    c = mix(c, vec3(.75, .02, .03), uHit * (.12 + v * 1.1));
    o = vec4(c + (hash(gl_FragCoord.xy) - .5) / 200., 1.);
}`;

export function m4Mul(out, a, b) {
    for (let c = 0; c < 4; c++) {
        const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
        out[c * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
        out[c * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
        out[c * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
        out[c * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
    }
    return out;
}

export function m4TRS(out, tx, ty, tz, rx, ry, rz) {
    const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
    // R = Ry * Rx * Rz (yaw, puis pitch, puis roll)
    out[0] = cy * cz + sy * sx * sz; out[1] = cx * sz; out[2] = -sy * cz + cy * sx * sz; out[3] = 0;
    out[4] = -cy * sz + sy * sx * cz; out[5] = cx * cz; out[6] = sy * sz + cy * sx * cz; out[7] = 0;
    out[8] = sy * cx; out[9] = -sx; out[10] = cy * cx; out[11] = 0;
    out[12] = tx; out[13] = ty; out[14] = tz; out[15] = 1;
    return out;
}

export function createCamera(fov = 62, near = 0.1, far = 90) {
    const c = { fov, near, far, aspect: 1, pos: [0, 0, 0], vp: new Float32Array(16) };
    c.look = (ex, ey, ez, tx, ty, tz) => {
        let fx = tx - ex, fy = ty - ey, fz = tz - ez;
        const fl = Math.hypot(fx, fy, fz) || 1; fx /= fl; fy /= fl; fz /= fl;
        // Repère monde (+X droite, +Y haut, +Z avant) cohérent avec les contrôles du jeu
        let rx = fz, rz = -fx;
        const rl = Math.hypot(rx, rz) || 1; rx /= rl; rz /= rl;
        const ux = fy * rz, uy = fz * rx - fx * rz, uz = -fy * rx;
        c.pos = [ex, ey, ez];
        const V = [
            rx, ux, -fx, 0,
            0, uy, -fy, 0,
            rz, uz, -fz, 0,
            -(rx * ex + rz * ez), -(ux * ex + uy * ey + uz * ez), fx * ex + fy * ey + fz * ez, 1
        ];
        const t = 1 / Math.tan(c.fov * Math.PI / 360), n = c.near, f = c.far;
        const P = [
            t / c.aspect, 0, 0, 0,
            0, t, 0, 0,
            0, 0, (f + n) / (n - f), -1,
            0, 0, 2 * f * n / (n - f), 0
        ];
        m4Mul(c.vp, P, V);
    };
    c.project = (wx, wy, wz, w, h) => {
        const m = c.vp;
        const cx = m[0] * wx + m[4] * wy + m[8] * wz + m[12];
        const cy = m[1] * wx + m[5] * wy + m[9] * wz + m[13];
        const cw = m[3] * wx + m[7] * wy + m[11] * wz + m[15];
        if (cw <= 0.1) return null;
        return [(cx / cw * 0.5 + 0.5) * w, (0.5 - cy / cw * 0.5) * h, cw];
    };
    return c;
}

// ── Géométrie : c = couleur, m = matière, b = os, g = halo ──
export const buf = () => ({ p: [], n: [], x: [], i: [], c: [1, 1, 1], m: 0, b: 0, g: 0 });
export const pen = (b, c, m = 0, g = 0) => { b.c = c; b.m = m; b.g = g; return b; };
export function vtx(b, p, n, u = 0, v = 0) {
    b.p.push(p[0], p[1], p[2]); b.n.push(n[0], n[1], n[2]);
    b.x.push(b.c[0] * 255, b.c[1] * 255, b.c[2] * 255, b.g * 255, b.b, b.m, u * 255, v * 255);
    return b.p.length / 3 - 1;
}
function tri(b, n, i, j, k) {
    const p = b.p, ax = p[j * 3] - p[i * 3], ay = p[j * 3 + 1] - p[i * 3 + 1], az = p[j * 3 + 2] - p[i * 3 + 2], bx = p[k * 3] - p[i * 3], by = p[k * 3 + 1] - p[i * 3 + 1], bz = p[k * 3 + 2] - p[i * 3 + 2];
    if ((ay * bz - az * by) * n[0] + (az * bx - ax * bz) * n[1] + (ax * by - ay * bx) * n[2] < 0) b.i.push(i, k, j); else b.i.push(i, j, k);
}
export function polyFan(b, n, pts) {
    const k0 = vtx(b, pts[0], n); let prev = vtx(b, pts[1], n);
    for (let i = 2; i < pts.length; i++) { const cur = vtx(b, pts[i], n); tri(b, n, k0, prev, cur); prev = cur; }
}
export function quad(b, n, p0, p1, p2, p3, uv) {
    const u = uv || [[0, 0], [1, 0], [1, 1], [0, 1]], k = [p0, p1, p2, p3].map((p, i) => vtx(b, p, n, u[i][0], u[i][1]));
    tri(b, n, k[0], k[1], k[2]); tri(b, n, k[0], k[2], k[3]);
}
export function box(b, x0, y0, z0, x1, y1, z1, bev = 0) {
    if (!bev) {
        quad(b, [0, 1, 0], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]);
        if (y0 > 0.001) quad(b, [0, -1, 0], [x0, y0, z0], [x0, y0, z1], [x1, y0, z1], [x1, y0, z0]);
        quad(b, [-1, 0, 0], [x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]);
        quad(b, [1, 0, 0], [x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]);
        quad(b, [0, 0, -1], [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]);
        quad(b, [0, 0, 1], [x0, y0, z1], [x0, y1, z1], [x1, y1, z1], [x1, y0, z1]);
        return;
    }
    // boîte à arêtes biseautées (24 faces utiles)
    const lo = [x0, y0, z0], hi = [x1, y1, z1], q = Math.SQRT1_2, P = (s, k) => s.map((v, a) => (v < 0 ? lo[a] : hi[a]) - (a === k ? 0 : v * bev));
    for (let a = 0; a < 3; a++) {
        const u = (a + 1) % 3, v = (a + 2) % 3;
        for (const s of [-1, 1]) {
            const S = (i, j) => { const r = [0, 0, 0]; r[a] = s; r[u] = i; r[v] = j; return r; }, n = [0, 0, 0]; n[a] = s;
            quad(b, n, P(S(-1, -1), a), P(S(1, -1), a), P(S(1, 1), a), P(S(-1, 1), a));
            for (const t of [-1, 1]) {
                const e = [0, 0, 0]; e[a] = s * q; e[u] = t * q;
                const A = [0, 0, 0], B = [0, 0, 0]; A[a] = B[a] = s; A[u] = B[u] = t; A[v] = -1; B[v] = 1;
                quad(b, e, P(A, a), P(B, a), P(B, u), P(A, u));
            }
        }
    }
    for (let k = 0; k < 8; k++) { const s = [k & 1 ? 1 : -1, k & 2 ? 1 : -1, k & 4 ? 1 : -1]; polyFan(b, s.map(v => v * .577), [P(s, 0), P(s, 1), P(s, 2)]); }
}
// Coque : anneaux [y, rx, rz, cx, cz] à section superelliptique ; anneau doublé = arête vive. a0/a1 : arc partiel.
export function loft(b, rings, { e = 2, n = 14, a0 = 0, a1 = 6.283185, m = null, cap = true } = {}) {
    const full = a1 - a0 > 6.28, N = full ? n : n + 1, rs = rings.map(r => [r[0], r[1], r[2] ?? r[1], r[3] || 0, r[4] || 0]);
    if (cap && full) {
        const f = rs[0], l = rs[rs.length - 1];
        if (f[1] > .002) rs.unshift([f[0], 0, 0, f[3], f[4]], [...f]);
        if (l[1] > .002) rs.push([...l], [l[0], 0, 0, l[3], l[4]]);
    }
    const P = [], Nn = [], pw = 2 / e, idx = [];
    for (const r of rs) for (let j = 0; j < N; j++) {
        const a = a0 + (a1 - a0) * j / n, c = Math.cos(a), s = Math.sin(a);
        P.push([r[3] + r[1] * Math.sign(c) * Math.abs(c) ** pw, r[0], r[4] + r[2] * Math.sign(s) * Math.abs(s) ** pw]); Nn.push([0, 0, 0]);
    }
    const M = full ? N : N - 1;
    const add = (i, j, k) => {
        const A = P[i], B = P[j], C = P[k], ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
        const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
        if (x * x + y * y + z * z < 1e-16) return;
        for (const q of [i, j, k]) { Nn[q][0] += x; Nn[q][1] += y; Nn[q][2] += z; }
        idx.push(i, j, k);
    };
    for (let i = 0; i < rs.length - 1; i++) {
        const A = rs[i], B = rs[i + 1]; if (A.every((v, k) => Math.abs(v - B[k]) < 1e-7)) continue;
        for (let j = 0; j < M; j++) { const p = i * N + j, q = i * N + (j + 1) % N; add(p, q, p + N); add(q, q + N, p + N); }
    }
    let s = 0; for (let k = 0; k < P.length; k++) { const r = rs[k / N | 0]; s += Nn[k][0] * (P[k][0] - r[3]) + Nn[k][2] * (P[k][2] - r[4]); }
    const sg = s < 0 ? -1 : 1, base = b.p.length / 3;
    const col = b.c, nr = rs.length, ao = b.m === 1 || b.m === 2 || b.m === 0;
    P.forEach((p, k) => {
        const ri = k / N | 0, ed = Math.min(ri, nr - 1 - ri); if (ao && full && cap) { const q = ed < 2 ? .45 : ed < 3 ? .72 : 1; b.c = col.map(v => v * q); }
        const w = Nn[k], l = Math.hypot(w[0], w[1], w[2]) * sg || 1; let q = p, nn = [w[0] / l, w[1] / l, w[2] / l];
        if (m) { q = xp(m, p, 1); nn = xp(m, nn, 0); }
        vtx(b, q, nn);
    });
    b.c = col;
    for (let k = 0; k < idx.length; k += 3) if (sg > 0) b.i.push(base + idx[k], base + idx[k + 1], base + idx[k + 2]); else b.i.push(base + idx[k], base + idx[k + 2], base + idx[k + 1]);
}
export function skin(b, rings, y0, y1, off, c, half, e = 2, n = 6, ny = 5) {
    const at_ = y => { let i = 0; while (i < rings.length - 2 && rings[i + 1][0] < y) i++; const A = rings[i], B = rings[i + 1], k = Math.max(0, Math.min(1, (y - A[0]) / ((B[0] - A[0]) || 1))); return [y, A[1] + (B[1] - A[1]) * k + off, A[2] + (B[2] - A[2]) * k + off, (A[3] || 0) + ((B[3] || 0) - (A[3] || 0)) * k, (A[4] || 0) + ((B[4] || 0) - (A[4] || 0)) * k]; };
    const ys = [y0, y1]; for (const r of rings) if (r[0] > y0 && r[0] < y1) ys.push(r[0]); for (let k = 1; k < ny; k++) ys.push(y0 + (y1 - y0) * k / ny);
    loft(b, ys.sort((a, z) => a - z).filter((y, i, a) => !i || y - a[i - 1] > 1e-4).map(at_), { e, n, a0: c - half, a1: c + half });
}
const xp = (m, p, w) => [0, 1, 2].map(i => m[i] * p[0] + m[4 + i] * p[1] + m[8 + i] * p[2] + m[12 + i] * w);
export const at = (x, y, z, rx = 0, ry = 0, rz = 0) => m4TRS(new Float32Array(16), x, y, z, rx, ry, rz);
export function ball(b, x, y, z, r, o = {}) {
    const R = []; for (let k = -4; k <= 4; k++) { const a = k / 4 * 1.5708; R.push([y + r * Math.sin(a), Math.abs(k) === 4 ? 0 : r * Math.cos(a), Math.abs(k) === 4 ? 0 : r * Math.cos(a), x, z]); }
    loft(b, R, { n: o.n || 12, cap: false });
}
export function fin(b) {
    const n = b.p.length / 3, ab = new ArrayBuffer(n * 24), f = new Float32Array(ab), s = new Int8Array(ab), u = new Uint8Array(ab);
    for (let k = 0; k < n; k++) {
        for (let a = 0; a < 3; a++) { f[k * 6 + a] = b.p[k * 3 + a]; s[k * 24 + 12 + a] = Math.max(-127, Math.min(127, Math.round(b.n[k * 3 + a] * 127))); }
        for (let a = 0; a < 8; a++) u[k * 24 + 16 + a] = Math.max(0, Math.min(255, Math.round(b.x[k * 8 + a])));
    }
    return { v: u, i: n > 65535 ? new Uint32Array(b.i) : new Uint16Array(b.i) };
}

function compile(gl, vs, fs) {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
        const sh = gl.createShader(t);
        gl.shaderSource(sh, s); gl.compileShader(sh);
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(sh));
        gl.attachShader(p, sh); gl.deleteShader(sh);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
    for (let i = 0; i < n; i++) { const nm = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[nm] = gl.getUniformLocation(p, nm); }
    return { p, u };
}

const ID18 = new Float32Array(BONES * 16);
for (let k = 0; k < BONES; k++) for (let a = 0; a < 4; a++) ID18[k * 16 + a * 5] = 1;
// d : densité max, px : pixels max, ms : MSAA, rf : échelle des reflets, bl : bloom
const QUAL = [{ d: .75, px: 5e5, ms: 0, rf: 0, bl: 0 }, { d: 1, px: 1e6, ms: 2, rf: 0, bl: 1 }, { d: 1.25, px: 1.8e6, ms: 4, rf: .4, bl: 1 }, { d: 2, px: 3.2e6, ms: 4, rf: .5, bl: 1 }];

export function createGL(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (!gl) return null;
    const R = { gl, w: 1, h: 1, q: 3, cw: 1, ch: 1, dpr: 1, lost: false, S: { t: 0, strip: [.12, .45, 1], amb: [0, 0, 0], za: [0, 0, 0, 0], zb: [0, 0, 0, 0], ft: [0, 0, 0, 0], wv: [0, 0, 0, 0], pl: [0, 0, 0], hit: 0 } };
    let P = {}, T = {}, F = null, cam = null, cur = null, flip = 1;
    const tex = (w, h, ifmt, fmt, fil, data = null) => {
        const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, gl.UNSIGNED_BYTE, data);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, fil); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, fil);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        return t;
    };
    const target = (w, h, depth, ms) => {
        const t = { w, h, f: gl.createFramebuffer(), t: null, r: [] }, rb = (fmt, a) => {
            const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r);
            if (ms) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, fmt, w, h); else gl.renderbufferStorage(gl.RENDERBUFFER, fmt, w, h);
            gl.framebufferRenderbuffer(gl.FRAMEBUFFER, a, gl.RENDERBUFFER, r); t.r.push(r);
        };
        gl.bindFramebuffer(gl.FRAMEBUFFER, t.f);
        if (ms) rb(gl.RGBA8, gl.COLOR_ATTACHMENT0);
        else { t.t = tex(w, h, gl.RGBA8, gl.RGBA, gl.LINEAR); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.t, 0); }
        if (depth) rb(gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT);
        return t;
    };
    const drop = t => { if (!t) return; gl.deleteFramebuffer(t.f); if (t.t) gl.deleteTexture(t.t); t.r.forEach(r => gl.deleteRenderbuffer(r)); };
    const freeF = () => { if (F) { [F.ms, F.sc, F.rf, F.rb, F.a, F.b, F.c, F.d].forEach(drop); F = null; } };
    const alloc = () => {
        freeF(); if (gl.isContextLost()) return;
        const Q = QUAL[R.q], s = Math.min(R.dpr, Q.d, Math.sqrt(Q.px / (R.cw * R.ch))), mx = gl.getParameter(gl.MAX_SAMPLES) | 0;
        R.w = canvas.width = Math.max(2, Math.round(R.cw * s)); R.h = canvas.height = Math.max(2, Math.round(R.ch * s));
        const w = R.w, h = R.h, ms = Math.min(Q.ms, mx), d = k => [Math.max(2, Math.ceil(w / k)), Math.max(2, Math.ceil(h / k))];
        F = { sc: target(w, h, !ms, 0), ms: ms ? target(w, h, true, ms) : null, rf: Q.rf ? target(Math.ceil(w * Q.rf), Math.ceil(h * Q.rf), true, 0) : null, rb: Q.rf ? target(Math.ceil(w * Q.rf), Math.ceil(h * Q.rf), 0, 0) : null };
        if (Q.bl) { F.a = target(...d(4), 0, 0); F.b = target(...d(4), 0, 0); F.c = target(...d(12), 0, 0); F.d = target(...d(12), 0, 0); }
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    };
    R.init = () => {
        P = { s: compile(gl, VS, FS), f: compile(gl, VS, FLOOR), x: compile(gl, VS, FX), dn: compile(gl, QVS, DOWN), bl: compile(gl, QVS, BLUR), cp: compile(gl, QVS, COMP) };
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        T = { led: tex(NLED, NLED, gl.R8, gl.RED, gl.LINEAR), glow: tex(48, 48, gl.RGBA8, gl.RGBA, gl.LINEAR), vao: gl.createVertexArray() };
        gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.depthFunc(gl.LEQUAL);
        F = null;
    };
    R.mesh = (d, dyn = false) => {
        const m = { vao: gl.createVertexArray(), vb: gl.createBuffer(), ib: gl.createBuffer(), count: 0, ty: gl.UNSIGNED_SHORT, dyn };
        gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, m.vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib);
        for (let a = 0; a < 4; a++) gl.enableVertexAttribArray(a);
        gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 24, 12);
        gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 24, 16); gl.vertexAttribIPointer(3, 4, gl.UNSIGNED_BYTE, 24, 20);
        gl.bindVertexArray(null);
        if (d) R.update(m, d);
        return m;
    };
    R.update = (m, d) => {
        m.count = d.i.length; if (!m.count) return;
        const use = m.dyn ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW;
        m.ty = d.i instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
        gl.bindVertexArray(m.vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, m.vb); gl.bufferData(gl.ARRAY_BUFFER, d.v, use);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, d.i, use);
        gl.bindVertexArray(null);
    };
    R.resize = (w, h, dpr) => { R.cw = Math.max(2, w); R.ch = Math.max(2, h); R.dpr = dpr; if (!R.lost) alloc(); return R.cw / R.ch; };
    R.setQ = q => { q = Math.max(0, Math.min(3, q)); if (q === R.q) return; R.q = q; if (!R.lost) alloc(); };
    R.leds = (led, glow) => {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, T.led); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NLED, NLED, gl.RED, gl.UNSIGNED_BYTE, led);
        gl.bindTexture(gl.TEXTURE_2D, T.glow); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 48, 48, gl.RGBA, gl.UNSIGNED_BYTE, glow);
    };
    const bindT = (k, t) => { gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, t); };
    const use = pr => {
        if (cur === pr) return pr.u; cur = pr; gl.useProgram(pr.p);
        const u = pr.u, S = R.S;
        gl.uniformMatrix4fv(u.uVP, false, cam.vp); gl.uniform1f(u.uFlip, flip);
        gl.uniform3f(u.uCam, cam.pos[0], cam.pos[1] * flip, cam.pos[2]);
        gl.uniform3fv(u.uStrip, S.strip); gl.uniform3fv(u.uAmb, S.amb); gl.uniform1f(u.uT, S.t);
        gl.uniform1i(u.uGlow, 0); gl.uniformMatrix4fv(u.uB, false, ID18); pr.id = true;
        return u;
    };
    const el = m => { gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.count, m.ty, 0); };
    const W3 = new Float32Array([1, 1, 1]);
    R.solid = (m, pal, body, acc, lit = 1) => {
        if (!m || !m.count) return;
        const u = use(P.s);
        if (pal || !P.s.id) { gl.uniformMatrix4fv(u.uB, false, pal || ID18); P.s.id = !pal; }
        gl.uniform3fv(u.uBody, body || W3); gl.uniform3fv(u.uAcc, acc || W3); gl.uniform1f(u.uLit, lit);
        gl.uniform3fv(u.uPl, flip > 0 ? R.S.pl : [0, -99, 0]);
        el(m);
    };
    R.floor = m => {
        const u = use(P.f), S = R.S;
        gl.uniform1i(u.uLed, 1); gl.uniform1i(u.uRefl, 2); gl.uniform2f(u.uRes, R.w, R.h);
        gl.uniform4fv(u.uZA, S.za); gl.uniform4fv(u.uZB, S.zb); gl.uniform4fv(u.uFt, S.ft); gl.uniform4fv(u.uWv, S.wv);
        gl.uniform1f(u.uRf, F.rf ? 1 : 0); el(m);
    };
    R.fx = (m, col, al, add, pal) => {
        if (!m || !m.count) return;
        const u = use(P.x);
        if (pal || !P.x.id) { gl.uniformMatrix4fv(u.uB, false, pal || ID18); P.x.id = !pal; }
        gl.uniform3fv(u.uCol, col); gl.uniform1f(u.uAl, al);
        if (add) gl.blendFunc(gl.ONE, gl.ONE); else gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE_MINUS_SRC_ALPHA);
        el(m);
    };
    const pass = (pr, src, dst, x, y, k) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, dst.f); gl.viewport(0, 0, dst.w, dst.h);
        gl.useProgram(pr.p); bindT(0, src.t); gl.uniform1i(pr.u.uS, 0); gl.uniform2f(pr.u.uD, x, y); if (k !== undefined) gl.uniform1f(pr.u.uK, k);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    // refl() : scène reflétée ; main() : scène opaque ; fx() : transparents
    R.frame = (c, refl, main, fx) => {
        if (R.lost || !F) return;
        cam = c;
        const clear = t => { gl.bindFramebuffer(gl.FRAMEBUFFER, t.f); gl.viewport(0, 0, t.w, t.h); gl.clearColor(.02, .03, .05, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); };
        gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthMask(true);
        bindT(2, null); bindT(1, T.led); bindT(0, T.glow); gl.activeTexture(gl.TEXTURE0);
        if (F.rf) { flip = -1; cur = null; gl.frontFace(gl.CCW); clear(F.rf); refl(); gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.DEPTH_ATTACHMENT]);
            gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.bindVertexArray(T.vao);
            pass(P.bl, F.rf, F.rb, 1 / F.rf.w, 0); pass(P.bl, F.rb, F.rf, 0, 1.6 / F.rf.h);
            gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); bindT(2, F.rf.t); bindT(0, T.glow); }
        const m = F.ms || F.sc;
        flip = 1; cur = null; gl.frontFace(gl.CW); clear(m); main();
        gl.enable(gl.BLEND); gl.depthMask(false); gl.disable(gl.CULL_FACE); fx();
        gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.depthMask(true); cur = null;
        if (F.ms) {
            gl.bindFramebuffer(gl.READ_FRAMEBUFFER, F.ms.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, F.sc.f);
            gl.blitFramebuffer(0, 0, R.w, R.h, 0, 0, R.w, R.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
            gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
        }
        gl.bindVertexArray(T.vao);
        if (F.a) {
            pass(P.dn, F.sc, F.a, 1 / R.w, 1 / R.h, 1);
            pass(P.bl, F.a, F.b, 1 / F.a.w, 0); pass(P.bl, F.b, F.a, 0, 1 / F.a.h);
            pass(P.dn, F.a, F.c, .8 / F.a.w, .8 / F.a.h, 0);
            for (let k = 0; k < 2; k++) { pass(P.bl, F.c, F.d, (1 + k) / F.c.w, 0); pass(P.bl, F.d, F.c, 0, (1 + k) / F.c.h); }
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, R.w, R.h);
        gl.useProgram(P.cp.p); const u = P.cp.u;
        bindT(0, F.sc.t); if (F.a) { bindT(1, F.a.t); bindT(2, F.c.t); }
        gl.uniform1i(u.uS, 0); gl.uniform1i(u.uB1, 1); gl.uniform1i(u.uB2, 2); gl.uniform1f(u.uBl, F.a ? 1 : 0); gl.uniform1f(u.uHit, R.S.hit);
        gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null);
    };
    R.init();
    return R;
}
