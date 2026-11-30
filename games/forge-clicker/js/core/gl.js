const VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aP;
layout(location=1) in vec3 aN;
layout(location=2) in vec3 aC;
uniform mat4 uVP, uM;
out vec3 vC, vN, vW;
void main() {
    vec4 w = uM * vec4(aP, 1.0);
    vW = w.xyz;
    vN = mat3(uM) * aN;
    vC = aC;
    gl_Position = uVP * w;
}`;
const FS = `#version 300 es
precision highp float;
in vec3 vC, vN, vW;
uniform vec3 uCam, uSun;
uniform float uAl, uEm, uSp, uSh, uMet;
out vec4 o;
vec3 env(vec3 r) {
    vec3 c = mix(vec3(0.14, 0.12, 0.11), vec3(0.96, 0.98, 1.0), smoothstep(-0.3, 0.7, r.y));
    c += vec3(1.0, 0.95, 0.85) * pow(max(dot(r, uSun), 0.0), 14.0) * 1.3;
    c += vec3(0.6, 0.75, 1.0) * pow(max(dot(r, normalize(vec3(0.6, 0.3, 0.5))), 0.0), 10.0) * 0.5;
    return c;
}
void main() {
    vec3 v = normalize(uCam - vW);
    vec3 n = normalize(vN);
    if (dot(n, v) < 0.0) n = -n;
    vec3 amb = mix(vec3(0.34, 0.36, 0.44), vec3(0.70, 0.74, 0.84), n.y * 0.5 + 0.5);
    float diff = max(dot(n, uSun), 0.0);
    vec3 h = normalize(uSun + v);
    float spec = pow(max(dot(n, h), 0.0), uSh) * uSp;
    vec3 lit = vC * (amb + vec3(0.72, 0.70, 0.66) * diff) + vec3(spec);
    float fr = pow(1.0 - max(dot(n, v), 0.0), 3.0);
    vec3 met = vC * env(reflect(-v, n)) * 1.1 + vec3(spec) + vC * fr * 0.25;
    vec3 col = mix(lit, met, uMet) + vC * uEm;
    o = vec4(col * uAl, uAl);
}`;
const SUN = (() => { const v = [-0.4, 0.8, -0.45], l = Math.hypot(...v); return new Float32Array(v.map(x => x / l)); })();
export const IDENT = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

function m4Mul(out, a, b) {
    for (let c = 0; c < 4; c++) {
        const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
        out[c * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
        out[c * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
        out[c * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
        out[c * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
    }
    return out;
}

export function createCamera(fov = 24, near = 0.1, far = 40) {
    const c = { fov, near, far, aspect: 1, pos: [0, 0, 0], vp: new Float32Array(16) };
    c.look = (ex, ey, ez, tx, ty, tz) => {
        let fx = tx - ex, fy = ty - ey, fz = tz - ez;
        const fl = Math.hypot(fx, fy, fz) || 1; fx /= fl; fy /= fl; fz /= fl;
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
    return c;
}

export function buf() { return { v: [], i: [] }; }
function vtx(b, p, n, c) {
    b.v.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2]);
    return b.v.length / 9 - 1;
}
export function fin(b) { return { v: new Float32Array(b.v), i: new Uint32Array(b.i) }; }

/* Polygone convexe à plat. col : [r,g,b] | [[r,g,b]...] par sommet | (n, centre) => [r,g,b]. ctr : centre du solide (normale vers l'extérieur) */
function poly(b, pts, col, ctr) {
    let nx = 0, ny = 0, nz = 0, cx = 0, cy = 0, cz = 0;
    for (let i = 0; i < pts.length; i++) {
        const p = pts[i], q = pts[(i + 1) % pts.length];
        nx += (p[1] - q[1]) * (p[2] + q[2]);
        ny += (p[2] - q[2]) * (p[0] + q[0]);
        nz += (p[0] - q[0]) * (p[1] + q[1]);
        cx += p[0]; cy += p[1]; cz += p[2];
    }
    cx /= pts.length; cy /= pts.length; cz /= pts.length;
    const l = Math.hypot(nx, ny, nz) || 1;
    let n = [nx / l, ny / l, nz / l];
    if (ctr && n[0] * (cx - ctr[0]) + n[1] * (cy - ctr[1]) + n[2] * (cz - ctr[2]) < 0) n = [-n[0], -n[1], -n[2]];
    const fn = typeof col === 'function' ? col(n, [cx, cy, cz]) : null;
    const k = pts.map((p, i) => vtx(b, p, n, fn || (Array.isArray(col[0]) ? col[i] : col)));
    for (let i = 1; i < k.length - 1; i++) b.i.push(k[0], k[i], k[i + 1]);
}
const mix = (a, c, t) => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t, a[2] + (c[2] - a[2]) * t];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const clamp = (x) => Math.max(0, Math.min(1, x));
const rnd = (s) => { s = Math.sin(s * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const L = (() => { const v = [-0.4, 0.8, -0.45], l = Math.hypot(...v); return v.map(x => x / l); })();

/* Bande entre deux anneaux de même nombre de points */
function band(b, A, B, cA, cB, ctr) {
    for (let i = 0; i < A.length; i++) {
        const j = (i + 1) % A.length;
        poly(b, [A[i], A[j], B[j], B[i]], [cA, cA, cB, cB], ctr);
    }
}
const rect = (x, z, y) => [[-x, y, -z], [x, y, -z], [x, y, z], [-x, y, z]];
const oct = (a, c, d, y) => [[-a + d, y, -c], [a - d, y, -c], [a, y, -c + d], [a, y, c - d], [a - d, y, c], [-a + d, y, c], [-a, y, c - d], [-a, y, -c + d]];
const ring = (r, n, y, o = 0) => Array.from({ length: n }, (_, i) => { const t = (i + o) / n * Math.PI * 2; return [r * Math.cos(t), y, r * Math.sin(t)]; });

/* Pierre : cube arrondi déformé, facettes à plat, fond aplati */
function stone(b) {
    const G = 6, R = [0.55, 0.42, 0.48];
    const nz = (x, y, z) => Math.sin(3.1 * x + 1.7 * y + 0.4) + Math.sin(2.3 * y + 4.1 * z + 1.3) + Math.sin(3.7 * z + 2.9 * x + 2.1) + 0.5 * Math.sin(7.3 * x + 6.1 * z + 5.2 * y);
    const P = (f, i, j) => {
        const u = i / G * 2 - 1, v = j / G * 2 - 1;
        let q = [[1, u, v], [-1, u, v], [u, 1, v], [u, -1, v], [u, v, 1], [u, v, -1]][f];
        const s = Math.pow(Math.pow(Math.abs(q[0]), 3) + Math.pow(Math.abs(q[1]), 3) + Math.pow(Math.abs(q[2]), 3), 1 / 3);
        q = q.map(x => x / s);
        const k = 1 + 0.07 * nz(q[0], q[1], q[2]);
        return [q[0] * R[0] * k, Math.max(q[1] * R[1] * k, -0.36), q[2] * R[2] * k];
    };
    const col = (n, c) => {
        const g = nz(c[0] * 2.2, c[1] * 2.2, c[2] * 2.2), t = 0.5 + 0.5 * n[1];
        let k = 0.74 + 0.28 * t + 0.07 * g;
        if (rnd(c[0] * 41 + c[1] * 17 + c[2] * 29) > 0.86) k *= 0.8;
        return mul([0.6, 0.56, 0.5], k * 0.92);
    };
    for (let f = 0; f < 6; f++) for (let i = 0; i < G; i++) for (let j = 0; j < G; j++) {
        const a = P(f, i, j), c = P(f, i + 1, j), d = P(f, i + 1, j + 1), e = P(f, i, j + 1);
        poly(b, [a, c, d], col, [0, 0, 0]);
        poly(b, [a, d, e], col, [0, 0, 0]);
    }
}

/* Lingot : tronc de pyramide biseauté, face supérieure avec empreinte */
function ingot(b, base, hi) {
    const c0 = mul(base, 0.7), c1 = mul(base, 0.95), c2 = hi, c3 = mul(base, 1.08), cd = mul(base, 0.62), cf = mul(base, 0.85);
    const ctr = [0, 0, 0];
    const R0 = rect(0.84, 0.36, -0.23), R1 = rect(0.69, 0.26, 0.15), R2 = rect(0.62, 0.2, 0.23);
    band(b, R0, R1, c0, c1, ctr);
    band(b, R1, R2, c1, c2, ctr);
    const D0 = rect(0.4, 0.085, 0.23), D1 = rect(0.35, 0.055, 0.19);
    for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        poly(b, [R2[i], R2[j], D0[j], D0[i]], c3, ctr);
    }
    band(b, D0, D1, mul(base, 1.15), cd, [0, 0.2, 0]);
    poly(b, D1, cf, [0, 0, 0]);
}

/* Émeraude : taille à gradins, allongée, culasse profonde en gradins */
function emerald(b) {
    const oy = 0.2, ctr = [0, 0, 0];
    const col = (n, c) => {
        const h = rnd(c[0] * 13.1 + c[1] * 3.3 + c[2] * 7.7);
        const t = clamp(0.5 + 0.5 * (n[0] * L[0] + n[1] * L[1] + n[2] * L[2]) + 0.5 * (h - 0.5));
        return mix([0, 0.1, 0.06], [0.24, 0.8, 0.48], t * t * 0.6 + t * 0.4);
    };
    const S = [[0.56, 0.26, 0.12, 0.42], [0.7, 0.4, 0.16, 0.32], [0.8, 0.5, 0.2, 0.2], [0.9, 0.58, 0.22, 0.06], [0.9, 0.58, 0.22, 0],
        [0.76, 0.46, 0.18, -0.2], [0.58, 0.34, 0.14, -0.42], [0.38, 0.22, 0.1, -0.6], [0.2, 0.1, 0.05, -0.75], [0.14, 0.04, 0.02, -0.82]]
        .map(([a, c, d, y]) => oct(a, c, d, y + oy));
    poly(b, S[0], col, ctr);
    for (let k = 0; k < S.length - 1; k++) for (let i = 0; i < 8; i++) {
        const j = (i + 1) % 8;
        poly(b, [S[k][i], S[k][j], S[k + 1][j], S[k + 1][i]], col, ctr);
    }
}

/* Diamant : brillant (table, étoiles, bézels, haléfis, rondiste, pavillon, colette) */
function diamond(b) {
    const oy = 0.28, ctr = [0, 0, 0], R = 0.88;
    const col = (n, c) => {
        const h = rnd(c[0] * 9.7 + c[1] * 5.3 + c[2] * 11.9);
        const t = clamp(0.5 + 0.5 * (n[0] * L[0] + n[1] * L[1] + n[2] * L[2]) + 0.6 * (h - 0.5));
        return mix([0.1, 0.2, 0.38], [0.7, 0.86, 1], t);
    };
    const T = ring(0.5, 8, 0.34 + oy), S = ring(0.72, 8, 0.2 + oy, 0.5), U = ring(R, 16, 0.08 + oy);
    const V = ring(R, 16, 0.04 + oy), H = ring(0.5, 8, -0.36 + oy, 0.5), C = [0, -0.9 + oy, 0];
    poly(b, T, col, ctr);
    for (let i = 0; i < 8; i++) {
        const i1 = (i + 1) % 8, im = (i + 7) % 8;
        poly(b, [T[i], T[i1], S[i]], col, ctr);
        poly(b, [T[i], S[im], U[2 * i]], col, ctr);
        poly(b, [T[i], U[2 * i], S[i]], col, ctr);
        poly(b, [S[i], U[2 * i], U[2 * i + 1]], col, ctr);
        poly(b, [S[i], U[2 * i + 1], U[(2 * i + 2) % 16]], col, ctr);
        poly(b, [C, H[im], V[2 * i], H[i]], col, ctr);
        poly(b, [H[i], V[2 * i], V[2 * i + 1]], col, ctr);
        poly(b, [H[i], V[2 * i + 1], V[(2 * i + 2) % 16]], col, ctr);
    }
    for (let i = 0; i < 16; i++) { const j = (i + 1) % 16; poly(b, [U[i], U[j], V[j], V[i]], col, ctr); }
}

/* Matières : maillage + réglages (vue : yaw/pit en degrés, sp/sh reflet, met métal, em lueur) */
export const MATS = [
    { yaw: 34, pit: 22, sp: 0.05, sh: 12, met: 0, em: 0, build: stone },
    { yaw: 28, pit: 24, sp: 0.35, sh: 28, met: 0.3, em: 0, build: (b) => ingot(b, [0.72, 0.42, 0.2], [1, 0.74, 0.46]) },
    { yaw: 28, pit: 24, sp: 0.7, sh: 60, met: 0.7, em: 0, build: (b) => ingot(b, [0.78, 0.82, 0.86], [1, 1, 1]) },
    { yaw: 28, pit: 24, sp: 0.65, sh: 50, met: 0.6, em: 0, build: (b) => ingot(b, [0.92, 0.7, 0.2], [1, 0.93, 0.6]) },
    { yaw: 28, pit: 34, sp: 0.5, sh: 80, met: 0.35, em: 0.06, build: emerald },
    { yaw: 28, pit: 34, sp: 0.5, sh: 90, met: 0.35, em: 0.04, build: diamond }
];

function compile(gl, vs, fs) {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
        const sh = gl.createShader(t);
        gl.shaderSource(sh, s);
        gl.compileShader(sh);
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
        gl.attachShader(p, sh);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const nm = gl.getActiveUniform(p, i).name; u[nm] = gl.getUniformLocation(p, nm); }
    return { p, u };
}

export function createGL(canvas) {
    let gl, M;
    try {
        gl = canvas.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
        if (!gl) return null;
        M = compile(gl, VS, FS);
    } catch (e) { return null; }
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.clearColor(0, 0, 0, 0);
    const SM = Math.min(4, gl.getParameter(gl.MAX_SAMPLES) || 0);
    let fbo = null, rbC = null, rbD = null;
    const R = { gl, w: 1, h: 1 };
    R.mesh = (d) => {
        const m = { vao: gl.createVertexArray(), vb: gl.createBuffer(), ib: gl.createBuffer(), count: d.i.length };
        gl.bindVertexArray(m.vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, m.vb);
        gl.bufferData(gl.ARRAY_BUFFER, d.v, gl.STATIC_DRAW);
        for (let a = 0; a < 3; a++) { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 3, gl.FLOAT, false, 36, a * 12); }
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, d.i, gl.STATIC_DRAW);
        gl.bindVertexArray(null);
        return m;
    };
    R.free = (m) => { if (m) { gl.deleteVertexArray(m.vao); gl.deleteBuffer(m.vb); gl.deleteBuffer(m.ib); } };
    R.resize = (w, h, dpr) => {
        R.w = canvas.width = Math.max(2, Math.round(w * dpr));
        R.h = canvas.height = Math.max(2, Math.round(h * dpr));
        if (SM > 1) {
            if (!fbo) { fbo = gl.createFramebuffer(); rbC = gl.createRenderbuffer(); rbD = gl.createRenderbuffer(); }
            gl.bindRenderbuffer(gl.RENDERBUFFER, rbC); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, SM, gl.RGBA8, R.w, R.h);
            gl.bindRenderbuffer(gl.RENDERBUFFER, rbD); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, SM, gl.DEPTH_COMPONENT24, R.w, R.h);
            gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
            gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rbC);
            gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rbD);
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        }
    };
    R.begin = (cam, x, y, w, h) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.enable(gl.SCISSOR_TEST);
        gl.viewport(x, y, w, h);
        gl.scissor(x, y, w, h);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.useProgram(M.p);
        const u = M.u;
        gl.uniformMatrix4fv(u.uVP, false, cam.vp);
        gl.uniform3fv(u.uCam, cam.pos);
        gl.uniform3fv(u.uSun, SUN);
        gl.uniform1f(u.uEm, 0);
        gl.uniform1f(u.uAl, 1);
    };
    R.end = () => {
        if (!fbo) return;
        gl.disable(gl.SCISSOR_TEST);
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fbo);
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
        gl.blitFramebuffer(0, 0, R.w, R.h, 0, 0, R.w, R.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    };
    R.mat = (sp, sh, met) => {
        gl.uniform1f(M.u.uSp, sp);
        gl.uniform1f(M.u.uSh, sh);
        gl.uniform1f(M.u.uMet, met);
    };
    R.draw = (m, model = IDENT, em = 0, al = 1) => {
        if (!m || !m.count) return;
        const u = M.u;
        gl.uniformMatrix4fv(u.uM, false, model);
        gl.uniform1f(u.uEm, em);
        gl.uniform1f(u.uAl, al);
        gl.bindVertexArray(m.vao);
        gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0);
    };
    return R;
}

export function matMesh(R, t) {
    const b = buf();
    MATS[t].build(b);
    return R.mesh(fin(b));
}
