const VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aP;
layout(location=1) in vec3 aN;
layout(location=2) in vec3 aC;
uniform mat4 uVP, uM;
uniform vec3 uBody;
out vec3 vC, vN, vW;
void main() {
    vec4 w = uM * vec4(aP, 1.0);
    vW = w.xyz;
    vN = mat3(uM) * aN;
    vC = aC.r < 0.0 ? uBody * (-aC.r) : aC;
    gl_Position = uVP * w;
}`;
const FS = `#version 300 es
precision highp float;
in vec3 vC, vN, vW;
uniform vec3 uCam, uSun, uFog;
uniform float uFogK, uAl, uEm;
out vec4 o;
void main() {
    vec3 v = uCam - vW;
    float d = length(v);
    vec3 n = normalize(vN);
    if (dot(n, v) < 0.0) n = -n;
    vec3 amb = mix(vec3(0.32, 0.35, 0.44), vec3(0.66, 0.72, 0.84), n.y * 0.5 + 0.5);
    float diff = max(dot(n, uSun), 0.0);
    vec3 h = normalize(uSun + normalize(v));
    float spec = pow(max(dot(n, h), 0.0), 24.0) * 0.14;
    vec3 lit = vC * (amb + vec3(0.72, 0.70, 0.66) * diff) + vec3(spec);
    vec3 col = mix(lit, vC, uEm);
    float f = 1.0 - exp(-d * uFogK);
    o = vec4(mix(col, uFog, f * (1.0 - uEm * 0.7)), uAl);
}`;
const SUN = (() => { const v = [0.42, 0.80, -0.42], l = Math.hypot(...v); return new Float32Array(v.map(x => x / l)); })();
const FOG = new Float32Array([0.027, 0.039, 0.071]);
const WHITE = new Float32Array([1, 1, 1]);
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

export function createCamera(fov = 45, near = 0.1, far = 160) {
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
function quad(b, n, p0, p1, p2, p3, c) {
    const k0 = vtx(b, p0, n, c), k1 = vtx(b, p1, n, c), k2 = vtx(b, p2, n, c), k3 = vtx(b, p3, n, c);
    b.i.push(k0, k1, k2, k0, k2, k3);
}
export function box(b, x0, y0, z0, x1, y1, z1, c) {
    quad(b, [0, 1, 0], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], c);
    quad(b, [0, -1, 0], [x0, y0, z0], [x0, y0, z1], [x1, y0, z1], [x1, y0, z0], c);
    quad(b, [-1, 0, 0], [x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1], c);
    quad(b, [1, 0, 0], [x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], c);
    quad(b, [0, 0, -1], [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], c);
    quad(b, [0, 0, 1], [x0, y0, z1], [x0, y1, z1], [x1, y1, z1], [x1, y0, z1], c);
}
function tri(b, p, q, r, c) {
    const u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], v = [r[0] - p[0], r[1] - p[1], r[2] - p[2]];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...n) || 1; n = n.map(x => x / l);
    b.i.push(vtx(b, p, n, c), vtx(b, q, n, c), vtx(b, r, n, c));
}
export function arrow(b, o, a, len, c) {
    const d = [0, 0, 0], u = [0, 0, 0], v = [0, 0, 0];
    d[a] = 1; u[(a + 1) % 3] = 1; v[(a + 2) % 3] = 1;
    const P = (t, s, r) => [0, 1, 2].map(k => o[k] + d[k] * t + u[k] * s + v[k] * r);
    const h = len - .55, w = .055, hw = .2, A = P(0, -w, -w), B = P(h, w, w);
    box(b, Math.min(A[0], B[0]), Math.min(A[1], B[1]), Math.min(A[2], B[2]), Math.max(A[0], B[0]), Math.max(A[1], B[1]), Math.max(A[2], B[2]), c);
    const C = [P(h, hw, hw), P(h, -hw, hw), P(h, -hw, -hw), P(h, hw, -hw)], T = P(len, 0, 0);
    for (let i = 0; i < 4; i++) tri(b, C[i], C[(i + 1) % 4], T, c);
    tri(b, C[0], C[1], C[2], c); tri(b, C[0], C[2], C[3], c);
}
export function fin(b) { return { v: new Float32Array(b.v), i: new Uint32Array(b.i) }; }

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
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: false, powerPreference: 'high-performance' });
    if (!gl) return null;
    const M = compile(gl, VS, FS);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.clearColor(0, 0, 0, 0);
    const SM = Math.min(4, gl.getParameter(gl.MAX_SAMPLES) || 0);
    let fbo = null, rbC = null, rbD = null;
    const R = { gl, w: 1, h: 1, fogK: 0.006 };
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
        gl.uniform3fv(u.uFog, FOG);
        gl.uniform1f(u.uFogK, R.fogK);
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
    R.draw = (m, model = IDENT, body = WHITE, em = 0, al = 1) => {
        if (!m || !m.count) return;
        const u = M.u;
        gl.uniformMatrix4fv(u.uM, false, model);
        gl.uniform3fv(u.uBody, body);
        gl.uniform1f(u.uEm, em);
        gl.uniform1f(u.uAl, al);
        gl.bindVertexArray(m.vao);
        gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0);
    };
    R.blend = (on) => {
        if (on) { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); }
        else { gl.disable(gl.BLEND); gl.depthMask(true); }
    };
    return R;
}
