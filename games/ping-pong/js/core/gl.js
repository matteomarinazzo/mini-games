// Moteur de rendu WebGL2 maison : matériaux PBR (GGX), textures procédurales, ombre portée filtrée, reflets des dalles lumineuses, instances, transparence.
export const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len: (a) => Math.hypot(a[0], a[1], a[2]), norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
};
export const I4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
export const mul = (a, b) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
export const tr = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1], sc = (x, y = x, z = x) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1];
export const rx = (a) => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; }, ry = (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; }, rz = (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; };
export const chain = (...m) => m.reduce(mul), basis = (x, y, z, p) => [...x, 0, ...y, 0, ...z, 0, ...p, 1];
/** Matrice d'un segment : axe y de a vers b, face avant tournée vers f. */
export function bone(a, b, f, w = 1, dp = w) { const d = V.sub(b, a), l = V.len(d) || 1e-4, y = V.mul(d, 1 / l); let x = V.cross(y, f); if (V.len(x) < 1e-3) x = V.cross(y, [1, 0, .01]); x = V.norm(x); const z = V.cross(x, y); return basis(V.mul(x, w), V.mul(y, l), V.mul(z, dp), a); }
const persp = (th, asp, n, f) => { const t = 1 / th; return [t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]; };
const look = (e, c, up = [0, 1, 0]) => { const z = V.norm(V.sub(e, c)), x = V.norm(V.cross(up, z)), y = V.cross(z, x); return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -V.dot(x, e), -V.dot(y, e), -V.dot(z, e), 1]; };

// ── Géométrie : chaque forme ajoute position 3, normale 3, uv 2, couleur 3 ──
export class Geo {
  constructor() { this.v = []; this.i = []; }
  vert(p, n, u, c) { this.v.push(...p, ...n, ...u, ...c); return this.v.length / 11 - 1; }
  quad(a, b, c, d, col = [1, 1, 1], uv = [0, 0, 1, 1]) { const n = V.norm(V.cross(V.sub(b, a), V.sub(d, a))), k = this.vert(a, n, [uv[0], uv[1]], col); this.vert(b, n, [uv[2], uv[1]], col); this.vert(c, n, [uv[2], uv[3]], col); this.vert(d, n, [uv[0], uv[3]], col); this.i.push(k, k + 1, k + 2, k, k + 2, k + 3); return this; }
  /** Boîte centrée ; uv en mètres × s. */
  box(c, h, col = [1, 1, 1], s = 1) { const [x, y, z] = c, [a, b, d] = h, q = (p1, p2, p3, p4, w, t) => this.quad(p1, p2, p3, p4, col, [0, 0, w * s, t * s]); q([x - a, y - b, z + d], [x + a, y - b, z + d], [x + a, y + b, z + d], [x - a, y + b, z + d], 2 * a, 2 * b); q([x + a, y - b, z - d], [x - a, y - b, z - d], [x - a, y + b, z - d], [x + a, y + b, z - d], 2 * a, 2 * b); q([x + a, y - b, z + d], [x + a, y - b, z - d], [x + a, y + b, z - d], [x + a, y + b, z + d], 2 * d, 2 * b); q([x - a, y - b, z - d], [x - a, y - b, z + d], [x - a, y + b, z + d], [x - a, y + b, z - d], 2 * d, 2 * b); q([x - a, y + b, z + d], [x + a, y + b, z + d], [x + a, y + b, z - d], [x - a, y + b, z - d], 2 * a, 2 * d); q([x - a, y - b, z - d], [x + a, y - b, z - d], [x + a, y - b, z + d], [x - a, y - b, z + d], 2 * a, 2 * d); return this; }
  /** Surface de révolution autour de y : profil [[rayon, y, couleur?]], ex = aplatissement en z. */
  lathe(pf, seg = 20, col = [1, 1, 1], ex = 1, m = null, ox = 0) {
    const n = pf.length, k0 = this.v.length / 11; for (let i = 0; i < n; i++) { const [r, y, c] = pf[i], a = pf[Math.max(0, i - 1)], b = pf[Math.min(n - 1, i + 1)], dr = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dr, dy) || 1; for (let j = 0; j <= seg; j++) { const t = j / seg * Math.PI * 2, s = Math.sin(t), q = Math.cos(t); let p = [r * s + ox * (y), y, r * q * ex], nn = V.norm([s * dy / l, -dr / l, q * dy / l / ex]); if (m) { p = xf(m, p); nn = V.norm(xn(m, nn)); } this.vert(p, nn, [j / seg, i / (n - 1)], c || col); } }
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) { const a = k0 + i * (seg + 1) + j, b = a + seg + 1; this.i.push(a, a + 1, b + 1, a, b + 1, b); } return this;
  }
  ball(c, r, col = [1, 1, 1], seg = 18, sy = 1, sz = 1) { const pf = []; for (let i = 0; i <= seg / 2; i++) { const a = -Math.PI / 2 + Math.PI * i / (seg / 2); pf.push([Math.max(1e-4, Math.cos(a) * r), Math.sin(a) * r * sy]); } return this.lathe(pf, seg, col, sz, tr(...c)); }
  tube(a, b, r, col = [1, 1, 1], seg = 10, r2 = r) { const m = bone(a, b, [0, 0, 1]); return this.lathe([[1e-4, 0], [r, 0], [r2, 1], [1e-4, 1]], seg, col, 1, m); }
  /** Contour plan (x, y) extrudé en z de -h à h, dessus et dessous. */
  slab(pts, h, col, cb = col, cs = col) { const n = pts.length, cx = pts.reduce((s, p) => s + p[0], 0) / n, cy = pts.reduce((s, p) => s + p[1], 0) / n; for (const s of [1, -1]) { const k = this.vert([cx, cy, h * s], [0, 0, s], [.5, .5], s > 0 ? col : cb); for (const p of pts) this.vert([p[0], p[1], h * s], [0, 0, s], [p[0] * 6 + .5, p[1] * 6 + .5], s > 0 ? col : cb); for (let i = 0; i < n; i++) { const a = k + 1 + i, b = k + 1 + (i + 1) % n; s > 0 ? this.i.push(k, a, b) : this.i.push(k, b, a); } } for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n], nn = V.norm([q[1] - p[1], p[0] - q[0], 0]), k = this.vert([p[0], p[1], -h], nn, [0, 0], cs); this.vert([q[0], q[1], -h], nn, [1, 0], cs); this.vert([q[0], q[1], h], nn, [1, 1], cs); this.vert([p[0], p[1], h], nn, [0, 1], cs); this.i.push(k, k + 1, k + 2, k, k + 2, k + 3); } return this; }
}
const xf = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
/** Normale : inverse de l'échelle propre de chaque axe (matrices à axes orthogonaux). */
const xn = (m, n) => { const o = [0, 0, 0]; for (let k = 0; k < 3; k++) { const a = [m[k * 4], m[k * 4 + 1], m[k * 4 + 2]], l = V.dot(a, a) || 1; for (let i = 0; i < 3; i++) o[i] += a[i] * n[k] / l; } return o; };
export { xf };

const VS = `#version 300 es
precision highp float;layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec2 aU;layout(location=3)in vec3 aC;layout(location=4)in vec4 aI;layout(location=5)in vec4 aJ;
uniform mat4 uVP,uM,uS;uniform float uInst,uT;out vec3 vW,vN,vC;out vec2 vU;out vec4 vS;
void main(){vec3 p=aP,n=aN;vC=aC;if(uInst>.5){float s=sin(aI.w),c=cos(aI.w);p.y+=max(0.,sin(uT*(4.+aJ.w)+aJ.w*37.))*.05*uInst*step(.4,p.y)-.05;p=vec3(c*p.x+s*p.z,p.y,c*p.z-s*p.x)+aI.xyz;n=vec3(c*n.x+s*n.z,n.y,c*n.z-s*n.x);if(aC.r<.02&&aC.g>.98)vC=aJ.rgb;}else{vec3 a=uM[0].xyz,b=uM[1].xyz,d=uM[2].xyz;n=a*n.x/dot(a,a)+b*n.y/dot(b,b)+d*n.z/dot(d,d);p=(uM*vec4(p,1.)).xyz;}
vW=p;vN=n;vU=aU;vS=uS*vec4(p+normalize(n)*.012,1.);gl_Position=uVP*vec4(p,1.);}`;
const FS = `#version 300 es
precision highp float;precision highp sampler2DShadow;in vec3 vW,vN,vC;in vec2 vU;in vec4 vS;out vec4 o;
uniform sampler2D uTex;uniform sampler2DShadow uSh;uniform vec3 uE,uKeyD,uKeyC,uSky,uGnd,uTint,uEm;uniform vec4 uMat;uniform vec4 uLamp[8];uniform vec3 uLampC;uniform float uCeil,uA,uFog;uniform vec3 uFogC;uniform vec4 uPt[6];uniform vec3 uPc[6];
float shadow(){vec3 p=vS.xyz/vS.w*.5+.5;if(p.x<0.||p.x>1.||p.y<0.||p.y>1.||p.z>1.)return 1.;float s=0.,z=p.z-.0016;float a=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5)*6.2832;vec2 r=vec2(cos(a),sin(a))*(1.6/2048.);
s+=texture(uSh,vec3(p.xy+r,z));s+=texture(uSh,vec3(p.xy-r,z));s+=texture(uSh,vec3(p.xy+vec2(-r.y,r.x),z));s+=texture(uSh,vec3(p.xy+vec2(r.y,-r.x),z));s+=texture(uSh,vec3(p.xy+r*2.2,z));s+=texture(uSh,vec3(p.xy-r*2.2,z));s+=texture(uSh,vec3(p.xy+vec2(-r.y,r.x)*2.2,z));s+=texture(uSh,vec3(p.xy+vec2(r.y,-r.x)*2.2,z));return s*.125;}
void main(){vec4 t=texture(uTex,vU);if(t.a<(uMat.z>.5?.02:.35))discard;vec3 alb=t.rgb*t.rgb*vC*uTint;vec3 N=normalize(vN),V=normalize(uE-vW);if(dot(N,V)<0.)N=-N;float r=clamp(uMat.x*(1.25-.5*t.a),.05,1.),me=uMat.y,a2=r*r*r*r,nv=max(dot(N,V),.02);vec3 F0=mix(vec3(.04),alb,me);
float s=shadow();vec3 L=uKeyD,H=normalize(L+V);float nl=max(dot(N,L),0.),nh=max(dot(N,H),0.),d=nh*nh*(a2-1.)+1.;vec3 F=F0+(1.-F0)*pow(1.-max(dot(V,H),0.),5.);vec3 c=(alb*(1.-me)*.95+F*min(a2/(3.14159*d*d)*.25/(nl*.5+nv*.5+.05),6.))*uKeyC*nl*s;
float up=N.y*.5+.5,ao=mix(.55,1.,smoothstep(0.,.5,vW.y+max(N.y,0.)*.35))*mix(.8,1.,s);c+=alb*(1.-me)*mix(uGnd,uSky,up)*ao;
for(int i=0;i<6;i++){if(uPt[i].w<=0.)continue;vec3 q=uPt[i].xyz-vW;float k=dot(q,q);q/=sqrt(k);float w=max(dot(N,q)*.8+.2,0.);vec3 h=normalize(q+V);float g=pow(max(dot(N,h),0.),mix(90.,6.,r))*(1.-r)*.6;c+=(alb*w+g)*uPc[i]*uPt[i].w/(1.+k*1.4);}
vec3 R=reflect(-V,N);vec3 en=mix(uGnd,uSky,smoothstep(-.3,.6,R.y))*.9;if(R.y>.02){vec3 h=vW+R*((uCeil-vW.y)/R.y);float so=.06+r*2.4;for(int i=0;i<8;i++){if(uLamp[i].z<=0.)continue;vec2 e=abs(h.xz-uLamp[i].xy)-uLamp[i].zw;vec2 k=smoothstep(vec2(so),vec2(-so),e);en+=uLampC*k.x*k.y*(1.-r*.65);}}
vec3 Fe=F0+(max(vec3(1.-r),F0)-F0)*pow(1.-nv,5.);c+=en*Fe*mix(.85,1.3,me)*(1.-r*.45)*mix(1.,s,.25);
c+=uEm*t.rgb*vC;float di=length(uE-vW);c=mix(c,uFogC,1.-exp(-di*uFog));c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);o=vec4(pow(clamp(c,0.,1.),vec3(.4545)),uA*(uMat.z>.5?t.a:1.));}`;
const FD = `#version 300 es
precision highp float;in vec2 vU;uniform sampler2D uTex;void main(){if(texture(uTex,vU).a<.35)discard;}`;
const VT = `#version 300 es
precision highp float;layout(location=0)in vec3 aP;layout(location=1)in vec4 aC;uniform mat4 uVP;out vec4 c;void main(){c=aC;gl_Position=uVP*vec4(aP,1.);}`;
const FT = `#version 300 es
precision highp float;in vec4 c;out vec4 o;void main(){o=vec4(c.rgb*c.a,c.a);}`;

export function create(cv, { shadow = 2048 } = {}) {
  const gl = cv.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' }); if (!gl) return null; let lost = false;
  const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), k = a.name.replace('[0]', ''); u[k] = gl.getUniformLocation(p, a.name); } return { p, u }; };
  const main = prog(VS, FS), depth = prog(VS, FD), line = prog(VT, FT), an = gl.getExtension('EXT_texture_filter_anisotropic');
  const sh = gl.createTexture(), fb = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, sh); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, shadow, shadow); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, sh, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  const tb = gl.createBuffer(), ta = gl.createVertexArray(); gl.bindVertexArray(ta); gl.bindBuffer(gl.ARRAY_BUFFER, tb); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 12); gl.bindVertexArray(null);
  gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); let scale = 1;
  const G = {
    gl, get lost() { return lost; },
    mesh(geo, inst) { const a = gl.createVertexArray(), b = gl.createBuffer(), i = gl.createBuffer(), big = geo.v.length / 11 > 65535; gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(geo.v), gl.STATIC_DRAW); [[0, 3, 0], [1, 3, 12], [2, 2, 24], [3, 3, 32]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 44, o); }); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, big ? new Uint32Array(geo.i) : new Uint16Array(geo.i), gl.STATIC_DRAW); let n = 0, ib = null; if (inst) { ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(inst), gl.STATIC_DRAW); for (const [l, o] of [[4, 0], [5, 16]]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, o); gl.vertexAttribDivisor(l, 1); } n = inst.length / 8; } gl.bindVertexArray(null); return { a, n: geo.i.length, t: big ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, inst: n, free() { gl.deleteVertexArray(a); gl.deleteBuffer(b); gl.deleteBuffer(i); if (ib) gl.deleteBuffer(ib); } }; },
    /** Texture depuis un canvas 2D (mipmaps, répétition si puissance de 2). */
    tex(c, rep = true) { const t = gl.createTexture(), up = () => { gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const w = rep ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8); }; up(); return { t, up, free: () => gl.deleteTexture(t) }; },
    resize(w, h) { const d = Math.min(window.devicePixelRatio || 1, 2) * scale; cv.width = Math.max(2, Math.round(w * d)); cv.height = Math.max(2, Math.round(h * d)); },
    lower() { if (scale <= .5) return false; scale = Math.max(.5, scale - .17); return true; },
    /** S : { eye, at, th, env, items: [{ m: mesh, M, mat }], lines: Float32Array, t } */
    frame(S) {
      if (lost) return; const E = S.env, all = E.items.concat(S.items), kd = V.norm(E.key.dir), c = [0, .4, 0], le = V.add(c, V.mul(kd, 9)), LV = mul([1 / 4.2, 0, 0, 0, 0, 1 / 4.6, 0, 0, 0, 0, -1 / 9, 0, 0, 0, -1, 1], look(le, c, [0, 0, -1]));
      const pass = (P, sm) => { gl.useProgram(P.p); gl.uniform1i(P.u.uTex, 0); if (P.u.uT) gl.uniform1f(P.u.uT, S.t); let last = null; for (const k of all) { if (sm && k.mat.noShadow) continue; if (!sm && !!k.mat.alpha !== S._al) continue; const m = k.mat; if (m !== last) { last = m; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, (m.tex || white).t); if (!sm) { gl.uniform4f(P.u.uMat, m.rough ?? .6, m.metal || 0, m.alpha ? 1 : 0, 0); gl.uniform3fv(P.u.uTint, m.color || [1, 1, 1]); gl.uniform3fv(P.u.uEm, m.glow || [0, 0, 0]); gl.uniform1f(P.u.uA, m.opacity ?? 1); } if (m.two) gl.disable(gl.CULL_FACE); else gl.enable(gl.CULL_FACE); } gl.uniformMatrix4fv(P.u.uM, false, k.M || I4); gl.uniform1f(P.u.uInst, k.m.inst ? (S.cheer || .15) : 0); if (k.m.inst) gl.uniform1f(P.u.uInst, 1); gl.bindVertexArray(k.m.a); if (k.m.inst) gl.drawElementsInstanced(gl.TRIANGLES, k.m.n, k.m.t, 0, k.m.inst); else gl.drawElements(gl.TRIANGLES, k.m.n, k.m.t, 0); } };
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, shadow, shadow); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3); gl.useProgram(depth.p); gl.uniformMatrix4fv(depth.u.uVP, false, LV); pass(depth, true); gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(...E.clear, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); const VP = mul(persp(S.th, cv.width / cv.height, .06, 70), look(S.eye, S.at)), u = main.u; gl.useProgram(main.p); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, sh); gl.uniform1i(u.uSh, 1);
      gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniformMatrix4fv(u.uS, false, LV); gl.uniform3fv(u.uE, S.eye); gl.uniform3fv(u.uKeyD, kd); gl.uniform3fv(u.uKeyC, E.key.color); gl.uniform3fv(u.uSky, E.sky); gl.uniform3fv(u.uGnd, E.ground); gl.uniform3fv(u.uLampC, E.lampC); gl.uniform1f(u.uCeil, E.ceil); gl.uniform1f(u.uFog, E.fog || 0); gl.uniform3fv(u.uFogC, E.fogC || E.clear);
      const la = new Float32Array(32), pa = new Float32Array(24), pc = new Float32Array(18); (E.lamps || []).slice(0, 8).forEach((l, i) => la.set(l, i * 4)); (S.points || E.points || []).slice(0, 6).forEach((l, i) => { pa.set([...l.p, l.k], i * 4); pc.set(l.c, i * 3); }); gl.uniform4fv(u.uLamp, la); gl.uniform4fv(u.uPt, pa); gl.uniform3fv(u.uPc, pc);
      S._al = false; pass(main, false); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); S._al = true; pass(main, false);
      if (S.lines && S.lines.length) { gl.useProgram(line.p); gl.uniformMatrix4fv(line.u.uVP, false, VP); gl.disable(gl.CULL_FACE); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(ta); gl.bindBuffer(gl.ARRAY_BUFFER, tb); gl.bufferData(gl.ARRAY_BUFFER, S.lines, gl.DYNAMIC_DRAW); gl.drawArrays(gl.TRIANGLES, 0, S.lines.length / 7); }
      gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE); gl.bindVertexArray(null); S.VP = VP;
    },
  };
  const w = document.createElement('canvas'); w.width = w.height = 1; const q = w.getContext('2d'); q.fillStyle = '#fff'; q.fillRect(0, 0, 1, 1); const white = G.tex(w); G.white = white;
  cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; }); cv.addEventListener('webglcontextrestored', () => location.reload()); return G;
}
