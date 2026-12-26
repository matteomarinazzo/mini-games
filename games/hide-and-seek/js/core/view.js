// Affichage : scène, map chargée à la demande, personnages et objets, caméra à la troisième personne, lampes torches, faisceaux et effets.
import * as T from '../lib/three.min.js';
import { Gfx, dress, U } from './gfx.js';
import { World, nest } from './world.js';
import { Human, loadHuman, gadgets } from './human.js';
import { MODELS, den } from './models.js';
import { Mesher } from './mesher.js';
import { Phys, SOLID, SEE, CAM } from './phys.js';
import { readLook, WINS, INTROS, ENDS } from './data.js';
import { rayBox, ang } from './sim.js';
const V = T.Vector3, hyp = Math.hypot, tv = new V(), tw = new V(), damp = (a, b, k) => a + (b - a) * Math.min(1, k);
let defs = null;
const mapDef = async (id) => { defs ||= Promise.all([import('./maps1.js'), import('./maps2.js')]).then(([a, b]) => ({ ...a.MAPS1, ...b.MAPS2 })); return (await defs)[id]; };
export class View {
  constructor(canvas, set) {
    this.set = set; this.canvas = canvas; this.g = new Gfx(canvas, set); this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(66, 1, .07, 420); this.cam.rotation.order = 'YXZ'; this.H = new Map(); this.P = new Map(); this.fx = []; this.d = 3; this.side = 0; this.ch = 1.6; this.py = null; this.slow = 0; this.n = 0; this.ms = 16; this.lost = false;
    canvas.addEventListener('webglcontextlost', this.onLost = (e) => { e.preventDefault(); this.lost = true; this.fail?.(); });
    this.blob = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: 'varying vec2 u; void main(){ u=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 u; void main(){ float d=1.-min(1.,length(u)); gl_FragColor=vec4(0.,0.,0.,d*d*.62); }' })); this.blobs = [];
  }
  async ready(base) { await loadHuman(base, this.g.name === 'low'); this.gad ||= gadgets(); }
  /** Charge une map et libère complètement la précédente. */
  async load(id, dark) {
    const def = await mapDef(id); if (!def) throw new Error('Map inconnue : ' + id); this.clear(); this.w = new World(this.g, id, def, dark); this.dark = dark; this.env = dress(this.g, this.scene, def.env, dark); U.uLamp.value = 1; this.lum = null; this.scene.add(this.w.group); const light = this.set.light || 1; this.g.r.toneMappingExposure *= dark ? light : 1 + (light - 1) * .5;
    this.torchy = dark || !!def.torch; this.spots = []; if (this.torchy) for (let i = 0; i < this.g.q.spots; i++) { const s = new T.SpotLight(0xfff0d2, 0, 17, dark ? .62 : .46, dark ? .7 : .55, dark ? .9 : 1.5); if (this.g.q.shadow && i < (this.g.name === 'high' ? 2 : 1)) { s.castShadow = true; s.shadow.mapSize.set(512, 512); s.shadow.camera.near = .25; s.shadow.camera.far = dark ? 24 : 17; s.shadow.bias = -.002; s.shadow.normalBias = .02; } this.scene.add(s, s.target); this.spots.push(s); }
    this.cam.far = Math.max(60, this.g.q.far * (def.env.out === 0 ? .7 : 2.4)); this.cam.updateProjectionMatrix(); this.py = null; return this.w;
  }
  /** Noir complet : plus aucune lumière que celle des lampes torches. Sans effet hors du mode Dans le noir. */
  black(on) {
    on = !!(on && this.dark); if (on === !!this.lum) return; const S = this.scene, E = this.env, C = [U.uSkyC.value, U.uGndC.value, U.uAmb.value, S.fog.color], K = [U.uLamp, U.uGlow, U.uRefl];
    if (on) { this.lum = { c: C.map((v) => v.clone()), k: K.map((u) => u.value), e: S.environmentIntensity, s: E.sun?.intensity }; for (const v of C) v.set(0, 0, 0); for (const u of K) u.value = 0; S.environmentIntensity = 0; } else { const l = this.lum; this.lum = null; C.forEach((v, i) => v.copy(l.c[i])); K.forEach((u, i) => { u.value = l.k[i]; }); S.environmentIntensity = l.e; if (E.sun) E.sun.intensity = l.s; }
    if (E.sun) { if (on) E.sun.intensity = 0; E.sun.shadow.autoUpdate = !on; } if (E.sky) E.sky.visible = !on; this.g.r.setClearColor(S.fog.color, 1);
  }
  clear() { this.unpeek(); this.wipe(); for (const s of this.spots || []) { this.scene.remove(s, s.target); s.shadow?.map?.dispose(); s.dispose(); } this.spots = []; if (this.w) { this.w.dispose(); this.env.free(); if (this.env.sky) { this.scene.remove(this.env.sky); this.env.sky.geometry.dispose(); this.env.sky.material.dispose(); } this.w = null; } for (const f of this.fx) this.scene.remove(f.o); this.fx = []; }
  /** Retire tous les personnages. */
  wipe() { for (const u of [...this.H.keys()]) this.remove(u); for (const m of this.P.values()) this.scene.remove(m); this.P.clear(); for (const b of this.blobs) b.visible = false; }
  remove(u) { const h = this.H.get(u); if (h) { for (const k of ['scan', 'torch']) h.equip(k, null); h.cone?.removeFromParent(); h.dispose(); this.H.delete(u); } const p = this.P.get(u); if (p) { this.scene.remove(p); this.P.delete(u); } }
  human(u, look) { let h = this.H.get(u); if (!h) { h = new Human(this.g, readLook(look)); h.key = look; h.root.visible = false; h.ry = null; this.scene.add(h.root); this.H.set(u, h); } return h; }

  // ── Personnages et objets portés ──
  /** list : acteurs à montrer [{ a, look, seek }] ; me : acteur suivi ; sim : simulation. */
  actors(list, dt, sim, now) {
    const c = this.cam.position, q = this.g.q, seen = new Set(); let bi = 0; this.n++; const T0 = []; for (const { a, look, seek } of list) {
      const b = a.b; seen.add(a.u); const h = this.human(a.u, look), si = a.spot >= 0 ? a.spot : a.host ?? -1, s = si >= 0 ? this.w.spots[si] : null, d = hyp(b.x - c.x, b.y - c.y, b.z - c.z), shut = s?.shut; h.equip('scan', seek ? this.gad.scan : null); h.equip('torch', this.torchy && a.prop < 0 ? this.gad.torch : null); h.band(seek);
      // apparence d'objet
      let p = this.P.get(a.u); if (a.prop >= 0) { const o = this.w.objs[a.prop], g = this.w.objGeo(o.type, o.o); if (!p) { p = new T.Mesh(g, this.g.solid); p.castShadow = p.receiveShadow = true; this.scene.add(p); this.P.set(a.u, p); } if (p.geometry !== g) p.geometry = g; p.position.set(b.x, b.y, b.z); p.rotation.y = b.yaw; p.visible = !a.ghost || d > .9; h.root.visible = false; if (h.cone) h.cone.visible = false; if (a.torch) T0.push([d, a, h]); continue; } if (p) { this.scene.remove(p); this.P.delete(a.u); }
      const far = d > q.chars || shut && !a.show; h.detail(a.me ? (q.chars < 30 ? 1 : 0) : d < q.chars * .09 ? 0 : d < q.chars * .3 ? 1 : 2); h.root.visible = !far && !(a.ghost && this.near < .75); if (h.ry == null || Math.abs(b.y - h.ry) > .6) h.ry = b.y; h.ry = b.air ? b.y : damp(h.ry, b.y, dt * 16); h.root.position.set(b.x, h.ry, b.z); h.root.rotation.y = b.yaw; if (a.torch && !shut) T0.push([d, a, h]); if (far) { if (h.cone) h.cone.visible = false; continue; }
      h.acc = (h.acc || 0) + dt; if (d > 18 && (this.n + (a.seat || 0)) % (d > 32 ? 3 : 2)) continue; const st = this.st ||= {}; st.v = a.v; st.post = b.post; st.air = b.air; st.vy = b.vy; st.pitch = a.pitch; st.aim = seek && a.aim > now; st.carry = a.carry >= 0; st.hide = s ? s.pose : a.stay ? 'crouch' : null; st.back = a.back; st.turn = 0; st.look = 0; h.update(Math.min(.1, h.acc), st); h.acc = 0;
      if (b.post < 2 && !b.air && d < 24) { let m = this.blobs[bi]; if (!m) { m = this.blob.clone(); this.blobs.push(m); this.scene.add(m); } bi++; m.visible = true; m.position.set(b.x, h.ry + .012, b.z); m.scale.setScalar(b.post ? 1.05 : .82); }
    }
    for (; bi < this.blobs.length; bi++) this.blobs[bi].visible = false; for (const u of this.H.keys()) if (!seen.has(u)) this.remove(u);
    for (const { a } of list) if (a.carry >= 0) { const o = this.w.objs[a.carry]; if (o.held !== a.u && !a.me) continue; const p = sim.hold(a); o.mesh.position.set(p[0], p[1], p[2]); o.mesh.rotation.y = p[3]; }
    if (this.torchy) this.torches(T0, dt);
  }
  /** Portée d'une lampe sans ombre portée : elle s'arrête un peu après l'obstacle, pour ne pas éclairer la pièce d'à côté. */
  reach(s, y, p) { let m = 2; for (const [i, j] of [[0, 0], [.3, 0], [-.3, 0], [0, .3], [0, -.3]]) { const c = Math.cos(p + j); m = Math.max(m, this.w.ph.ray(s.x, s.y, s.z, Math.sin(y + i) * c, Math.sin(p + j), Math.cos(y + i) * c, 14, SEE).t); } return Math.min(17, m * 1.25 + .5); }
  torches(L, dt) {
    L.sort((x, y) => !!y[1].me - !!x[1].me || x[0] - y[0]); for (let i = 0; i < this.spots.length; i++) { const s = this.spots[i], t = L[i]; if (!t) { s.intensity = 0; continue; } const [, a, h] = t, b = a.b, y = a.me ? this.yaw : b.yaw, p = a.pitch * (a.me ? 1 : 1), c = Math.cos(p), H0 = a.prop >= 0 ? .5 : b.post === 2 ? .25 : b.post ? .85 : 1.25, fx = Math.sin(y) * c, fz = Math.cos(y) * c; const Y = (h.ry ?? b.y) + H0, R = (u, l) => Math.max(0, Math.min(l, this.w.ph.ray(b.x, Y, b.z, Math.sin(u), 0, Math.cos(u), .8, SOLID | SEE).t - .14)), f1 = R(y, .32), r1 = R(y + Math.PI / 2, .2); s.position.set(b.x + Math.sin(y) * f1 + Math.cos(y) * r1, Y, b.z + Math.cos(y) * f1 - Math.sin(y) * r1); s.target.position.set(s.position.x + fx * 6, s.position.y + Math.sin(p) * 6, s.position.z + fz * 6); if (a.me && this.dark && !this.den) { const C = this.cam.position, k = (this.d || 3) + 7; s.target.position.set(C.x + fx * k, C.y + Math.sin(p) * k, C.z + fz * k); } s.intensity = damp(s.intensity, this.dark ? 30 : 42, dt * 14); s.distance = s.castShadow ? (this.dark ? 24 : 17) : this.reach(s.position, y, p); }
    for (const [d, a, h] of L) { if (!h.cone) { const g = new T.PlaneGeometry(1, 1); h.cone = new T.Mesh(coneGeo(), coneMat()); g.dispose(); this.scene.add(h.cone); } const b = a.b, y = a.me ? this.yaw : b.yaw; h.cone.visible = this.set.eff !== false && d < 40 && !(a.me && this.near < 1.2) && a.prop < 0; h.cone.position.set(b.x + Math.sin(y) * .35 + Math.cos(y) * .2, (h.ry ?? b.y) + (b.post === 2 ? .25 : b.post ? .85 : 1.25), b.z + Math.cos(y) * .35 - Math.sin(y) * .2); h.cone.rotation.set(-a.pitch, y, 0, 'YXZ'); } for (const h of this.H.values()) if (h.cone && !L.some((t) => t[2] === h)) h.cone.visible = false;
  }

  // ── Caméra ──
  /** Caméra d'épaule : L { yaw, pitch }, dist choisie. Un mur la rapproche aussitôt, elle recule ensuite doucement. */
  follow(a, L, dt, dist, snap = false) {
    const b = a.b, ph = this.w.ph, C = this.cam, si = a.spot >= 0 ? a.spot : a.host ?? -1, s = si >= 0 ? this.w.spots[si] : null; if (s) { this.peek(s, L); return; } this.unpeek(); const prop = a.prop >= 0 ? MODELS[this.w.objs[a.prop].type].s[1] : 0, H0 = prop ? Math.max(.55, prop + .25) : s ? (s.pose === 'stand' ? 1.55 : .95) : [1.56, 1.02, .5][b.post]; if (snap || this.py == null || Math.abs(this.py - b.y) > 1.2) { this.py = b.y; if (snap) { this.ch = H0; this.d = dist; } } this.py = b.air ? b.y : damp(this.py, b.y, dt * 13); this.ch = damp(this.ch, H0, dt * 9); this.side = damp(this.side, prop || s || a.stay ? .12 : a.seek || this.lum ? .6 : .36, dt * 6);
    const p = Math.max(-1.15, Math.min(1.2, L.pitch)), cp = Math.cos(p), f = [Math.sin(L.yaw) * cp, Math.sin(p), Math.cos(L.yaw) * cp], r = [-Math.cos(L.yaw), 0, Math.sin(L.yaw)], x = b.x, y = this.py + this.ch, z = b.z, low = y - this.py < 1.25, M = low ? CAM | SOLID | SEE : CAM; const not = a.carry >= 0 ? this.w.objs[a.carry] : null; ph.thru = true;
    const e = ph.ray(x, y, z, r[0], 0, r[2], this.side + .2, M, not).t - .2, sd = Math.max(0, Math.min(this.side, e)), X = x + r[0] * sd, Z = z + r[2] * sd, up = [-Math.sin(L.yaw) * f[1], cp, -Math.cos(L.yaw) * f[1]]; let t = dist + .2; for (const [i, j] of [[0, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]]) { const h = ph.ray(X + (r[0] * i + up[0] * j) * .13, y + up[1] * j * .13, Z + (r[2] * i + up[2] * j) * .13, -f[0], -f[1], -f[2], dist + .2, M, not).t; if (h < t) t = h; } ph.thru = false; t = Math.max(.05, t - .2); for (let q = 0; q < 6 && this.solid(X - f[0] * t, y - f[1] * t, Z - f[2] * t); q++) t *= .6;
    this.d = t < this.d ? damp(this.d, t, dt * 30) : damp(this.d, t, dt * 3); if (this.d > t + .12) this.d = t + .12; this.near = this.d; C.position.set(X - f[0] * this.d, y - f[1] * this.d, Z - f[2] * this.d); C.rotation.set(p, L.yaw + Math.PI, 0); this.yaw = L.yaw;
  }
  /** Vrai si un point se trouve dans un volume qui bloque la caméra. */
  solid(x, y, z) { let i = false; this.w.ph.near(x, z, .05, (c) => { if (c.f & CAM && y > c.y0 - .03 && y < c.y1 + .03 && Phys.d2(c, x, z) < .0025) i = true; }); return i; }
  /** Vue depuis l'intérieur d'une cachette : décor intérieur propre au joueur, regard limité à l'ouverture. */
  peek(s, L) {
    let d = this.den; if (d?.s !== s) { this.unpeek(); const g = new Mesher(), c = s.box, own = ['stall', 'tent', 'container', 'woodpile', 'caravan', 'scanner', 'log', 'alcove', 'hotpipe'].includes(s.type), x = own ? s.x : c[0], z = own ? s.z : c[2], yaw = Math.atan2(s.out[0] - x, s.out[2] - z), y = c[1], [e, back] = den(g, s), m = new T.Mesh(g.geo(), this.g.inside); m.position.set(x, y, z); m.rotation.y = yaw; if (s.type === 'bush') { const l = this.g.leafIn; if (l.map !== this.g.foliage.map) { l.map = this.g.foliage.map; l.needsUpdate = true; } m.add(new T.Mesh(nest(), l)); } this.scene.add(m); d = this.den = { s, m, yaw, eye: [x + Math.sin(yaw) * back, y + e, z + Math.cos(yaw) * back] }; U.uDenC.value.set(c[0], y + c[4] / 2 + .07, c[2], 1); const k = s.type === 'curtain' || s.type === 'alcove' ? .2 : .06; U.uDenH.value.set(c[3] / 2 + k, c[4] / 2 + .055, c[5] / 2 + k, c[6]); if (s.type === 'woodpile' || s.type === 'scanner' || s.type === 'log') { U.uDenC.value.set(s.x, y + c[4] / 2 + .07, s.z, 1); U.uDenH.value.set(...(s.type === 'log' ? [1.5, .5, .48] : [1.1, .85, s.type === 'scanner' ? .5 : .46]), c[6]); } }
    const e = d.eye, a = ang(L.yaw - d.yaw); L.yaw = d.yaw + Math.max(-1.05, Math.min(1.05, a)); L.pitch = Math.max(-.5, Math.min(.5, L.pitch)); this.cam.position.set(e[0], e[1], e[2]); this.cam.rotation.set(L.pitch, L.yaw + Math.PI, 0); this.near = 0; this.yaw = L.yaw; this.peeking = 1;
  }
  unpeek() { this.peeking = false; if (!this.den) return; this.den.m.removeFromParent(); this.den.m.traverse((o) => o.geometry?.dispose()); this.den = null; U.uDenC.value.w = 0; }
  orbit(x, y, z, yaw, dist, h) { const C = this.cam, t = this.w.ph.ray(x, y, z, Math.sin(yaw), h, Math.cos(yaw), dist + .25, CAM).t - .25, k = Math.max(.8, t); C.position.set(x + Math.sin(yaw) * k, y + h * k, z + Math.cos(yaw) * k); C.lookAt(x, y, z); this.near = 9; this.yaw = yaw; this.unpeek(); }
  /** Décale l'image pour laisser la place à un panneau : fractions de la largeur et de la hauteur. */
  shift(x, y) { const k = x + ',' + y; if (this.sk === k) return; this.sk = k; if (x || y) this.cam.setViewOffset(this.wd, this.hg, x * this.wd, y * this.hg, this.wd, this.hg); else this.cam.clearViewOffset(); }
  free(p, L) { this.cam.position.set(p[0], p[1], p[2]); this.cam.rotation.set(L.pitch, L.yaw + Math.PI, 0); this.near = 9; this.yaw = L.yaw; this.unpeek(); }
  dir(out = [0, 0, 0]) { this.cam.getWorldDirection(tv); out[0] = tv.x; out[1] = tv.y; out[2] = tv.z; return out; }
  /** Point monde vers l'écran, en pixels ; null si derrière. */
  toScreen(x, y, z) { tw.set(x, y, z).project(this.cam); return tw.z > 1 || tw.z < -1 ? null : [(tw.x * .5 + .5) * this.wd, (-tw.y * .5 + .5) * this.hg]; }

  // ── Effets ──
  beam(a, to, hit) { const h = this.H.get(a.u), s = new V(); if (h?.root.visible && a.prop < 0) h.hand(s); else s.set(a.b.x, a.b.y + 1.2, a.b.z); const e = tv.set(...to), l = s.distanceTo(e); if (l < .05) return; const m = new T.Mesh(this.cylG ||= new T.CylinderGeometry(1, 1, 1, 8, 1, true).translate(0, .5, 0), new T.MeshBasicMaterial({ color: hit ? 0x7dffb0 : 0x46e0ff, transparent: true, opacity: .9, blending: T.AdditiveBlending, depthWrite: false, fog: false })); m.position.copy(s); m.quaternion.setFromUnitVectors(new V(0, 1, 0), tw.copy(e).sub(s).normalize()); m.scale.set(.012, l, .012); this.push(m, .32, (k) => { m.material.opacity = .9 * (1 - k); m.scale.x = m.scale.z = .012 + .02 * k; }); this.ring(to, hit ? 0x7dffb0 : 0x46e0ff, hit ? 1.1 : .45, .45); }
  ring(p, c, r, t) { const m = new T.Mesh(this.ringG ||= new T.RingGeometry(.82, 1, 36), new T.MeshBasicMaterial({ color: c, transparent: true, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false, fog: false })); m.position.set(...p); m.quaternion.copy(this.cam.quaternion); this.push(m, t, (k) => { m.scale.setScalar(Math.max(.01, r * (1 - (1 - k) ** 3))); m.material.opacity = 1 - k; }); }
  /** Gerbe d'éclats : capture, infection, évasion. */
  burst(p, c, n = 46) { if (this.set.eff === false) { this.ring(p, c, 1.2, .5); return; } const N = Math.round(n * (this.g.name === 'low' ? .5 : 1)), P = new Float32Array(N * 3), S = []; for (let i = 0; i < N; i++) { P.set(p, i * 3); const a = Math.random() * 6.283, u = Math.random() * 2 - 1, q = Math.sqrt(1 - u * u), v = 1.2 + Math.random() * 2.2; S.push(Math.cos(a) * q * v, u * v + 1, Math.sin(a) * q * v); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); const m = new T.Points(g, new T.PointsMaterial({ color: c, size: .075, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false })); m.frustumCulled = false; let last = 0; this.push(m, .9, (k) => { const dt = (k - last) * .9; last = k; for (let i = 0; i < N * 3; i += 3) { S[i + 1] -= 5 * dt; P[i] += S[i] * dt; P[i + 1] += S[i + 1] * dt; P[i + 2] += S[i + 2] * dt; } g.attributes.position.needsUpdate = true; m.material.opacity = 1 - k * k; }, () => g.dispose()); this.ring(p, c, 1.6, .7); }
  push(o, T1, f, end) { this.scene.add(o); this.fx.push({ o, t: 0, T: T1, f, end }); }

  resize(w, h) { this.wd = w; this.hg = h; this.g.resize(w, h); this.cam.aspect = w / h; this.cam.fov = w < h ? 78 : 66; this.sk = null; this.cam.clearViewOffset(); }
  render(dt) {
    if (this.lost || !this.w) return; U.uTime.value += dt; for (let i = this.fx.length - 1; i >= 0; i--) { const f = this.fx[i]; f.t += dt; const k = f.t / f.T; if (k >= 1) { this.scene.remove(f.o); f.o.material.dispose(); f.end?.(); this.fx.splice(i, 1); } else f.f(k); } const c = this.cam.position; this.env.follow(c.x, c.y, c.z); this.w.update(dt, c); const sh = this.g.r.shadowMap; if (this.g.name !== 'high' && !this.torchy) { sh.autoUpdate = false; sh.needsUpdate = this.n % 2 === 0; } else sh.autoUpdate = true; this.g.r.render(this.scene, this.cam);
  }
  /** Mesure la cadence et baisse la résolution interne si l'appareil ne suit pas ; renvoie vrai après un ajustement. */
  watch(ms) { this.ms += (Math.min(200, ms) - this.ms) * .05; if (this.set.pr) return false; this.slow = this.ms > 30 ? this.slow + ms : Math.max(0, this.slow - ms * 2); if (this.slow < 3000) return false; this.slow = 0; if (this.g.lower()) { this.g.resize(this.wd, this.hg); return true; } return false; }
  info() { const i = this.g.r.info; return { calls: i.render.calls, tris: i.render.triangles, geos: i.memory.geometries, tex: i.memory.textures, progs: i.programs?.length }; }
  dispose() { this.clear(); this.canvas.removeEventListener('webglcontextlost', this.onLost); this.blob.geometry.dispose(); this.blob.material.dispose(); this.cylG?.dispose(); this.ringG?.dispose(); if (this.gad) for (const g of Object.values(this.gad)) g.dispose(); this.g.dispose(); }
  anim(kind, look) { const l = readLook(look); return kind === 'win' ? WINS[l.v][0] : kind === 'end' ? ENDS[l.e][0] : INTROS[l.p][0]; }
}
let cg = null, cm = null;
const coneGeo = () => (cg ||= new T.CylinderGeometry(1.75, .02, 4.2, 24, 1, true).rotateX(Math.PI / 2).translate(0, 0, 2.1)), coneMat = () => (cm ||= new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, vertexShader: 'varying float k; varying float e; void main(){ k=position.z/4.2; vec4 p=modelViewMatrix*vec4(position,1.); vec3 n=normalize(normalMatrix*normal); e=abs(dot(n,normalize(p.xyz))); gl_Position=projectionMatrix*p; }', fragmentShader: 'varying float k; varying float e; void main(){ float a=(1.-k)*(1.-k)*e*e*.16; gl_FragColor=vec4(vec3(1.,.93,.78)*a,a); }' }));

/** Aperçu de la personnalisation : un seul personnage sur un socle, tourné au doigt ou à la souris. */
export class Preview {
  constructor(canvas, set, base = './') { this.c = canvas; this.base = base; this.g = new Gfx(canvas, { ...set, quality: set.quality || '' }); this.s = new T.Scene(); this.cam = new T.PerspectiveCamera(26, 1, .1, 60); this.yaw = .35; this.raf = 0; this.last = 0; }
  async start(look) {
    await loadHuman(this.base, this.g.name === 'low'); const G = this.g, L = new Uint8Array(64), D = new Uint8Array(64).fill(128); for (let i = 0; i < 16; i++) { L[i * 4] = 98; L[i * 4 + 1] = 92; L[i * 4 + 2] = 84; L[i * 4 + 3] = 120; D[i * 4 + 2] = 255; } G.layers([]); G.light({ w: 4, h: 4, n: 1, s: 20, x: -40, z: -40, lev: [0], lit: L, dir: D }); this.env = dress(G, this.s, { out: 0, dir: [.45, .7, .9], sun: 2.4, fog: [[.028, .062, .068], .001] }, false); this.env.sky.visible = false; G.r.setClearColor(0x14282b, 1);
    this.base3 = new T.Mesh(new T.CylinderGeometry(.62, .68, .1, 48).translate(0, -.05, 0), new T.MeshStandardMaterial({ color: 0x2c4a4d, roughness: .7 })); this.base3.receiveShadow = true; this.s.add(this.base3); this.set(look); this.size(); const f = (t) => { this.raf = requestAnimationFrame(f); const dt = Math.min(.05, (t - this.last) / 1000); this.last = t; if (this.c.offsetParent) this.draw(dt); }; this.raf = requestAnimationFrame(f);
    let x = null; this.c.onpointerdown = (e) => { x = e.clientX; this.c.setPointerCapture(e.pointerId); }; this.c.onpointermove = (e) => { if (x == null) return; this.yaw += (e.clientX - x) * .012; x = e.clientX; }; this.c.onpointerup = this.c.onpointercancel = () => { x = null; };
  }
  set(look) { if (!this.h) { this.h = new Human(this.g, look); this.s.add(this.h.root); } else this.h.setLook(look); }
  play(id) { this.h?.play(id); }
  size() { const w = this.c.clientWidth, h = this.c.clientHeight; if (!w || !h) return; this.w = w; this.hh = h; this.g.resize(w, h); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  draw(dt) { if (this.c.clientWidth !== this.w || this.c.clientHeight !== this.hh) this.size(); this.h.root.rotation.y = this.yaw; this.h.update(dt, { v: 0, post: 0 }); const d = 4.75 / Math.min(1, this.cam.aspect * 1.25); this.cam.position.set(0, 1.15, d); this.cam.lookAt(0, .88, 0); this.env.follow(0, 0, 0); this.g.r.render(this.s, this.cam); }
  dispose() { cancelAnimationFrame(this.raf); this.h?.dispose(); this.base3?.geometry.dispose(); this.base3?.material.dispose(); this.env?.free(); this.g.dispose(); }
}
