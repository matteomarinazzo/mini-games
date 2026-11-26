// Moteur WebGL2 maison pour Don't Touch Red : Z-buffer GPU, éclairage directionnel + émissif, primitives 3D et matrices hiérarchiques.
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

export function m4TRS(out, tx, ty, tz, rx, ry, rz, sx = 1, sy = 1, sz = 1) {
    const cx = Math.cos(rx), sxr = Math.sin(rx);
    const cy = Math.cos(ry), syr = Math.sin(ry);
    const cz = Math.cos(rz), szr = Math.sin(rz);
    // R = Ry * Rx * Rz (ordre naturel personnage : yaw puis pitch puis roll)
    const r00 = cy * cz + syr * sxr * szr, r01 = -cy * szr + syr * sxr * cz, r02 = syr * cx;
    const r10 = cx * szr, r11 = cx * cz, r12 = -sxr;
    const r20 = -syr * cz + cy * sxr * szr, r21 = syr * szr + cy * sxr * cz, r22 = cy * cx;
    out[0] = r00 * sx; out[1] = r10 * sx; out[2] = r20 * sx; out[3] = 0;
    out[4] = r01 * sy; out[5] = r11 * sy; out[6] = r21 * sy; out[7] = 0;
    out[8] = r02 * sz; out[9] = r12 * sz; out[10] = r22 * sz; out[11] = 0;
    out[12] = tx; out[13] = ty; out[14] = tz; out[15] = 1;
    return out;
}

export function createCamera(fov = 62, near = 0.1, far = 160) {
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

// ── Builders de géométrie 3D ──
export function buf() { return { v: [], i: [] }; }
export function vtx(b, p, n, c) {
    b.v.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2]);
    return b.v.length / 9 - 1;
}
export function quad(b, n, p0, p1, p2, p3, c) {
    const k0 = vtx(b, p0, n, c), k1 = vtx(b, p1, n, c), k2 = vtx(b, p2, n, c), k3 = vtx(b, p3, n, c);
    b.i.push(k0, k1, k2, k0, k2, k3);
}
export function polyFan(b, n, pts, c) {
    if (pts.length < 3) return;
    const k0 = vtx(b, pts[0], n, c);
    let prev = vtx(b, pts[1], n, c);
    for (let i = 2; i < pts.length; i++) {
        const cur = vtx(b, pts[i], n, c);
        b.i.push(k0, prev, cur);
        prev = cur;
    }
}
export function box(b, x0, y0, z0, x1, y1, z1, c, skipBottom = false) {
    quad(b, [0, 1, 0], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], c);
    if (!skipBottom) quad(b, [0, -1, 0], [x0, y0, z0], [x0, y0, z1], [x1, y0, z1], [x1, y0, z0], c);
    quad(b, [-1, 0, 0], [x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1], c);
    quad(b, [1, 0, 0], [x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], c);
    quad(b, [0, 0, -1], [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], c);
    quad(b, [0, 0, 1], [x0, y0, z1], [x0, y1, z1], [x1, y1, z1], [x1, y0, z1], c);
}
export function cylY(b, y0, y1, rTop, rBot, seg, c) {
    const top = [], bot = [];
    for (let i = 0; i < seg; i++) {
        const a0 = i / seg * 6.283185, a1 = (i + 1) / seg * 6.283185, am = (a0 + a1) * 0.5;
        const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
        const n = [Math.cos(am), 0, Math.sin(am)];
        quad(b, n, [c0 * rBot, y0, s0 * rBot], [c1 * rBot, y0, s1 * rBot], [c1 * rTop, y1, s1 * rTop], [c0 * rTop, y1, s0 * rTop], c);
        top.push([c0 * rTop, y1, s0 * rTop]);
        bot.unshift([c0 * rBot, y0, s0 * rBot]);
    }
    polyFan(b, [0, 1, 0], top, c);
    polyFan(b, [0, -1, 0], bot, c);
}
export function discY(seg, c) {
    const b = buf(), k0 = vtx(b, [0, 0, 0], [0, 1, 0], c);
    for (let i = 0; i <= seg; i++) {
        const a = i / seg * 6.283185;
        vtx(b, [Math.cos(a), 0, Math.sin(a)], [0, 1, 0], c);
        if (i) b.i.push(k0, i, i + 1);
    }
    return fin(b);
}
export function fin(b) {
    return { v: new Float32Array(b.v), i: new Uint32Array(b.i) };
}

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
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    if (!gl) return null;
    const M = compile(gl, VS, FS);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.clearColor(FOG[0], FOG[1], FOG[2], 1);

    const R = { gl, w: 1, h: 1, fogK: 0.006 };
    R.mesh = (d, dynamic = false) => {
        const m = { vao: gl.createVertexArray(), vb: gl.createBuffer(), ib: gl.createBuffer(), count: d ? d.i.length : 0, dyn: dynamic, vcap: d ? d.v.byteLength : 0, icap: d ? d.i.byteLength : 0 };
        gl.bindVertexArray(m.vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, m.vb);
        gl.bufferData(gl.ARRAY_BUFFER, d ? d.v : 0, dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
        for (let a = 0; a < 3; a++) { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 3, gl.FLOAT, false, 36, a * 12); }
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, d ? d.i : 0, dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
        gl.bindVertexArray(null);
        return m;
    };
    R.update = (m, d) => {
        m.count = d.i.length;
        if (!m.count) return;
        const use = m.dyn ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW;
        gl.bindVertexArray(m.vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, m.vb);
        if (d.v.byteLength > m.vcap) { m.vcap = Math.ceil(d.v.byteLength * 1.5); gl.bufferData(gl.ARRAY_BUFFER, m.vcap, use); }
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, d.v);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib);
        if (d.i.byteLength > m.icap) { m.icap = Math.ceil(d.i.byteLength * 1.5); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.icap, use); }
        gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, d.i);
        gl.bindVertexArray(null);
    };
    R.free = (m) => {
        if (!m) return;
        gl.deleteVertexArray(m.vao); gl.deleteBuffer(m.vb); gl.deleteBuffer(m.ib);
    };
    R.resize = (w, h, dpr) => {
        R.w = canvas.width = Math.max(2, Math.round(w * dpr));
        R.h = canvas.height = Math.max(2, Math.round(h * dpr));
        gl.viewport(0, 0, R.w, R.h);
        return R.w / R.h;
    };
    R.begin = (cam) => {
        gl.viewport(0, 0, R.w, R.h);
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
    R.blend = (on, add) => {
        if (on) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, add ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); }
        else { gl.disable(gl.BLEND); gl.depthMask(true); }
    };
    return R;
}