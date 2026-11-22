const VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aC;
uniform mat4 uVP, uM; uniform vec3 uBody, uNS;
out vec3 vC, vN, vW;
void main(){
  vec4 w = uM * vec4(aP, 1.);
  vW = w.xyz; vN = mat3(uM) * (aN * uNS);
  vC = aC.r < 0. ? uBody * (-aC.r) : aC;
  gl_Position = uVP * w;
}`;
const FS = `#version 300 es
precision highp float;
in vec3 vC, vN, vW;
uniform vec3 uCam, uSun, uSunC, uAmb, uAmbD, uFog; uniform float uFogK, uAl, uEm;
out vec4 o;
void main(){
  vec3 v = uCam - vW; float d = length(v);
  vec3 n = normalize(vN); if (dot(n, v) < 0.) n = -n;
  vec3 c = vC;
  if (uEm < .5) c *= mix(uAmbD, uAmb, n.y * .5 + .5) + uSunC * max(dot(n, uSun), 0.);
  float f = d * uFogK;
  o = vec4(mix(c, uFog, 1. - exp(-f * f)), uAl);
}`;
const SVS = `#version 300 es
out vec2 vP; void main(){ vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); vP = p * 2. - 1.; gl_Position = vec4(vP, 1., 1.); }`;
const SFS = `#version 300 es
precision highp float; in vec2 vP;
uniform vec3 uF, uR, uU, uSun, uHor, uZen; uniform float uT, uA;
out vec4 o;
void main(){
  vec3 d = normalize(uF + uR * vP.x * uT * uA + uU * vP.y * uT);
  vec3 c = mix(uHor, uZen, pow(clamp(d.y, 0., 1.), .5));
  float s = max(dot(d, uSun), 0.);
  c += vec3(1., .88, .65) * (pow(s, 500.) * .9 + pow(s, 14.) * .22);
  o = vec4(c, 1.);
}`;

export const LIGHT = (() => { const v = [.45, .72, -.5], l = Math.hypot(...v); return v.map((x) => x / l); })();
const SKYSUN = (() => { const v = [.3, .34, .89], l = Math.hypot(...v); return v.map((x) => x / l); })();
export const IDENT = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
const ONE = new Float32Array([1, 1, 1]), WHITE = new Float32Array([1, 1, 1]);

export function createCamera(fov = 62, near = .5, far = 1600) {
    const c = { fov, near, far, aspect: 1, pos: [0, 0, 0], f: [0, 0, 1], r: [-1, 0, 0], u: [0, 1, 0], vp: new Float32Array(16) };
    c.look = (ex, ey, ez, tx, ty, tz) => {
        let fx = tx - ex, fy = ty - ey, fz = tz - ez; const fl = Math.hypot(fx, fy, fz) || 1; fx /= fl; fy /= fl; fz /= fl;
        let rx = -fz, rz = fx; const rl = Math.hypot(rx, rz) || 1; rx /= rl; rz /= rl;
        const ux = -rz * fy, uy = rz * fx - rx * fz, uz = rx * fy;
        c.pos = [ex, ey, ez]; c.f = [fx, fy, fz]; c.r = [rx, 0, rz]; c.u = [ux, uy, uz];
        const V = [rx, ux, -fx, 0, 0, uy, -fy, 0, rz, uz, -fz, 0, -(rx * ex + rz * ez), -(ux * ex + uy * ey + uz * ez), fx * ex + fy * ey + fz * ez, 1];
        const t = 1 / Math.tan(c.fov * Math.PI / 360), n = c.near, f = c.far;
        const P = [t / c.aspect, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0];
        for (let col = 0; col < 4; col++) for (let row = 0; row < 4; row++) { let s = 0; for (let k = 0; k < 4; k++) s += P[k * 4 + row] * V[col * 4 + k]; c.vp[col * 4 + row] = s; }
    };
    return c;
}

function prog(gl, vs, fs) {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
        const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h);
        if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h));
        gl.attachShader(p, h);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const nm = gl.getActiveUniform(p, i).name; u[nm] = gl.getUniformLocation(p, nm); }
    return { p, u };
}

export function createGL(canvas, { onLost, onRestored } = {}) {
    let gl = null;
    try { gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' }); } catch { gl = null; }
    if (!gl) return null;
    const R = { gl, canvas, lost: false, scale: Math.min(window.devicePixelRatio || 1, 2), meshes: [], w: 1, h: 1, hor: [.7, .8, .9], zen: [.2, .4, .8], fogK: .0047 };
    let M, S;
    const init = () => { M = prog(gl, VS, FS); S = prog(gl, SVS, SFS); gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); R.vaoE = gl.createVertexArray(); };
    R.upload = (m) => {
        m.vao = gl.createVertexArray(); gl.bindVertexArray(m.vao);
        m.vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, m.vb); gl.bufferData(gl.ARRAY_BUFFER, m.v, gl.STATIC_DRAW);
        for (let a = 0; a < 3; a++) { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 3, gl.FLOAT, false, 36, a * 12); }
        m.ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.i, gl.STATIC_DRAW);
        gl.bindVertexArray(null);
    };
    R.mesh = (d) => { const m = { v: d.v, i: d.i, count: d.i.length }; R.upload(m); R.meshes.push(m); return m; };
    R.free = (m) => { const k = R.meshes.indexOf(m); if (k >= 0) R.meshes.splice(k, 1); gl.deleteVertexArray(m.vao); gl.deleteBuffer(m.vb); gl.deleteBuffer(m.ib); };
    R.resize = () => {
        const r = canvas.getBoundingClientRect();
        R.w = canvas.width = Math.max(2, Math.round((canvas.offsetWidth || r.width) * R.scale));
        R.h = canvas.height = Math.max(2, Math.round((canvas.offsetHeight || r.height) * R.scale));
        gl.viewport(0, 0, R.w, R.h); return R.w / R.h;
    };
    R.begin = (cam) => {
        gl.viewport(0, 0, R.w, R.h); gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.useProgram(S.p); gl.disable(gl.DEPTH_TEST);
        const s = S.u;
        gl.uniform3fv(s.uF, cam.f); gl.uniform3fv(s.uR, cam.r); gl.uniform3fv(s.uU, cam.u); gl.uniform3fv(s.uSun, SKYSUN);
        gl.uniform3fv(s.uHor, R.hor); gl.uniform3fv(s.uZen, R.zen);
        gl.uniform1f(s.uT, Math.tan(cam.fov * Math.PI / 360)); gl.uniform1f(s.uA, cam.aspect);
        gl.bindVertexArray(R.vaoE); gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.enable(gl.DEPTH_TEST); gl.useProgram(M.p);
        const m = M.u;
        gl.uniformMatrix4fv(m.uVP, false, cam.vp); gl.uniform3fv(m.uCam, cam.pos); gl.uniform3fv(m.uSun, LIGHT);
        gl.uniform3f(m.uSunC, .78, .7, .56); gl.uniform3f(m.uAmb, .5, .56, .68); gl.uniform3f(m.uAmbD, .34, .32, .28);
        gl.uniform3fv(m.uFog, R.hor); gl.uniform1f(m.uFogK, R.fogK); gl.uniform1f(m.uAl, 1); gl.uniform1f(m.uEm, 0);
    };
    R.fog = (k) => gl.uniform1f(M.u.uFogK, k);
    R.draw = (mesh, model = IDENT, body = WHITE, ns = ONE, em = 0, al = 1) => {
        const u = M.u;
        gl.uniformMatrix4fv(u.uM, false, model); gl.uniform3fv(u.uBody, body); gl.uniform3fv(u.uNS, ns);
        if (em) gl.uniform1f(u.uEm, 1);
        if (al < 1) gl.uniform1f(u.uAl, al);
        gl.bindVertexArray(mesh.vao); gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_INT, 0);
        if (em) gl.uniform1f(u.uEm, 0);
        if (al < 1) gl.uniform1f(u.uAl, 1);
    };
    R.blend = (on) => {
        if (on) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); }
        else { gl.depthMask(true); gl.disable(gl.BLEND); }
    };
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); R.lost = true; onLost && onLost(); });
    canvas.addEventListener('webglcontextrestored', () => { init(); R.meshes.forEach(R.upload); R.resize(); R.lost = false; onRestored && onRestored(); });
    try { init(); } catch (e) { console.warn('[horizon] shaders :', e); return null; }
    R.resize();
    return R;
}
