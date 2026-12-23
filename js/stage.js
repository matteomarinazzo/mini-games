// stage.js — La salle : décor WebGL rendu à la demande + jeux à la une posés dedans.
// La lumière du sol prend la couleur du logo affiché. Aucun rendu quand rien ne bouge.

const VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const FRAG = `precision highp float;
uniform vec2 uRes,uVp;uniform float uScale,uCam,uPow,uStand,uHue,uRgb;uniform vec3 uGlow,uLed,uSide,uFar,uWall;
const float W=4.6,H=3.3,D=15.,EYE=1.45;
float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
// Lumière du jeu sur une surface : elle s'ajoute sur un mur sombre, elle colore un mur clair
vec3 lit(vec3 c,float a){
  float k=smoothstep(.25,.5,uWall.g);
  vec3 n=uGlow/max(max(uGlow.r,uGlow.g),max(uGlow.b,.01));
  return c*mix(vec3(1.),n,k*min(a*1.1,.85))+uGlow*a*(1.-.75*k);
}
// Couleur d'une rangée de tubes (row : 0 au centre, 1 sur les côtés) à une distance donnée
vec3 led(float row,float dist){
  vec3 c=mix(mix(uLed,uSide,row),uFar,smoothstep(3.,14.,dist));
  vec3 h=clamp(abs(fract(uHue+dist*.11+row*.2+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.);
  return mix(c,h*h*1.7+.06,uRgb);
}
vec3 tubes(vec2 q,float s){
  vec3 a=vec3(0.);
  for(int i=-1;i<=1;i++){
    float dx=q.x-float(i)*2.3;
    float z=mod(q.y+(i==0?1.6:0.),3.2)-1.6;
    float r=length(vec2(max(abs(dx)-.035,0.),max(abs(z)-1.12,0.)));
    a+=led(abs(float(i)),-q.y)*exp(-r*r/(2.*s*s))*(.05/(s+.05));
  }
  return a;
}
vec3 ceilingC(vec2 q){
  return uWall*.42+(tubes(q,.012)*3.2+(tubes(q,.16)*.55+tubes(q,.6)*.35)*.3)*uPow;
}
vec3 wallC(float y,float along){
  float base=.085/(y*y*.9+.05)+.16*exp(-y*1.1);
  float strip=smoothstep(.055,.02,abs(y-.05))*4.;
  float joint=smoothstep(0.,.012,abs(fract(along/2.3)-.5)*2.3);
  float fall=exp(-max(along-9.,0.)*.09);
  vec3 c=uWall*(.32+.85*exp(-(H-y)*1.2)*uPow)*mix(vec3(1.),led(1.,along),.6);
  return lit(c,(base*.40+strip)*fall)*mix(.55,1.,joint);
}
vec3 backC(vec2 q){
  float y=q.y;vec2 k=q-vec2(0.,1.5);
  vec3 c=uWall*(.4+.7*exp(-(H-y)*.9)*uPow);
  return lit(c,.025/(y*y+.05)+.26*exp(-y*.55)+smoothstep(.07,.03,abs(y-.06))*4.+.30*exp(-dot(k,k)*.28));
}
void main(){
  vec2 uv=(gl_FragCoord.xy-uVp*uRes)/uRes.y*uScale;
  vec3 o=vec3(uCam,EYE,0.),d=normalize(vec3(uv,-1.));
  float tx=d.x>0.?(W-o.x)/d.x:(-W-o.x)/min(d.x,-1e-5);
  float ty=d.y>0.?(H-EYE)/d.y:-EYE/min(d.y,-1e-5);
  float tz=D/-d.z,t=min(tx,min(ty,tz));
  vec3 p=o+d*t,c;
  if(t==tz)c=backC(p.xy);
  else if(t==tx)c=wallC(p.y,-p.z);
  else if(d.y>0.)c=ceilingC(p.xz);
  else{
    float wd=W-abs(p.x);vec3 e=vec3(0.);
    for(int i=-1;i<=1;i++){float dx=p.x-float(i)*2.3;e+=H*H/pow(H*H+dx*dx,1.5)*mix(vec3(1.),led(abs(float(i)),-p.z),.6);}
    vec3 dif=uWall*(.08*mix(vec3(1.),uLed,.6)+e*.95*uPow);
    vec2 s=p.xz-vec2(0.,-uStand);
    dif=lit(dif,.05/(wd*wd+.07)*.55+.05*exp(-wd*.7)+.20*exp(-(s.x*s.x*.6+s.y*s.y*.4)));
    vec3 r=vec3(d.x,-d.y,d.z),h;
    float ry=H/r.y,rx=r.x>0.?(W-p.x)/r.x:(-W-p.x)/min(r.x,-1e-5),rz=(D+p.z)/-r.z;
    float t2=min(rx,min(ry,rz));vec3 q=p+r*t2;
    if(t2==rz)h=backC(q.xy);
    else if(t2==rx)h=wallC(max(q.y,0.),-q.z);
    else h=uWall*.42+(tubes(q.xz,.03+t2*.02)*1.35+tubes(q.xz,.5)*.12)*uPow;
    float f=.09+.91*pow(1.-max(-d.y,0.),3.);
    c=dif*(.92+.08*hash(floor(p.xz*60.)))+h*f*.85;
    c*=mix(.8,1.,smoothstep(0.,.014,abs(fract(p.z/2.3)-.5)*2.3));
  }
  c*=1.05;c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);
  c=pow(c,vec3(1./2.2))+(hash(gl_FragCoord.xy)-.5)/170.;
  gl_FragColor=vec4(c,1.);
}`;

const EYE = 1.45;
const SCALE = 1.05;
const AUTOPLAY_MS = 7000;

const hexToLinear = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.pow(v / 255, 2.2));
};
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

// ─── COULEUR DOMINANTE D'UN LOGO ─────────────────────────────────────────────
// Couleur et marges transparentes sont lues une seule fois par jeu puis mémorisées :
// rien à renseigner pour un nouveau jeu. Format : id -> [couleur, zoom, décalage x, décalage y, hauteur visible]
const GLOW_KEY = 'mg_logos_v1';
let glowCache = {};
try { glowCache = JSON.parse(localStorage.getItem(GLOW_KEY) || '{}'); } catch { glowCache = {}; }
let glowCtx = null;
let glowSaveTimer = null;

export const cachedGlow = (id) => glowCache[id]?.[0] || null;

// Variables CSS d'un logo : lumière (--g) et recadrage (--fit) des logos dessinés trop petits dans leur image
export function logoStyle(id) {
  const c = glowCache[id];
  return c ? `--g:${c[0]};--fit:scale(${c[1]}) translate(${c[2]}%,${c[3]}%)` : '';
}

export function readLogo(id, img) {
  if (glowCache[id]) return glowCache[id];
  const S = 32;
  if (!glowCtx) {
    const c = document.createElement('canvas');
    c.width = c.height = S;
    glowCtx = c.getContext('2d', { willReadFrequently: true });
  }
  glowCtx.clearRect(0, 0, S, S);
  glowCtx.drawImage(img, 0, 0, S, S);
  const px = glowCtx.getImageData(0, 0, S, S).data;
  const bins = Array.from({ length: 24 }, () => [0, 0, 0]); // poids, sin, cos de la teinte
  let x0 = S, y0 = S, x1 = 0, y1 = 0;
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 128) continue;
    const x = (i / 4) % S, y = Math.floor(i / 4 / S);
    x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1);
    const r = px[i], g = px[i + 1], b = px[i + 2];
    const mx = Math.max(r, g, b), c = (mx - Math.min(r, g, b)) / 255;
    if (c < 0.22) continue;
    let h = mx === r ? ((g - b) / 255 / c) % 6 : mx === g ? (b - r) / 255 / c + 2 : (r - g) / 255 / c + 4;
    h = ((h / 6) + 1) % 1;
    // Le bleu et le jaune des lettrages sont partout : on les pondère pour laisser parler le reste
    const w = c * c * (h > 0.53 && h < 0.68 ? 0.45 : h > 0.07 && h < 0.17 ? 0.6 : 1);
    const bin = bins[Math.floor(h * 24) % 24];
    bin[0] += w; bin[1] += Math.sin(h * 2 * Math.PI) * w; bin[2] += Math.cos(h * 2 * Math.PI) * w;
  }
  let best = 0, bestV = -1, total = 0;
  bins.forEach((bin, k) => {
    total += bin[0];
    const v = bin[0] + 0.6 * (bins[(k + 23) % 24][0] + bins[(k + 1) % 24][0]);
    if (v > bestV) { bestV = v; best = k; }
  });
  let hex = '#cdd2dc'; // logo presque gris : lumière blanche froide
  if (total > 2) {
    const h = (Math.atan2(bins[best][1], bins[best][2]) / (2 * Math.PI) + 1) % 1;
    const f = (n) => { const k = (n + h * 12) % 12; return Math.round(255 * (0.58 - 0.38 * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); };
    hex = `#${[f(0), f(8), f(4)].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
  }
  const zoom = x1 > x0 ? Math.min(1.45, S / Math.max(x1 - x0, y1 - y0)) : 1;
  const pct = (a, b) => +(((S - a - b) / 2 / S) * 100).toFixed(1);
  glowCache[id] = [hex, +zoom.toFixed(3), x1 > x0 ? pct(x0, x1) : 0, x1 > x0 ? pct(y0, y1) : 0, x1 > x0 ? +(((y1 - y0) / S) * zoom).toFixed(3) : 1];
  clearTimeout(glowSaveTimer);
  glowSaveTimer = setTimeout(() => {
    try { localStorage.setItem(GLOW_KEY, JSON.stringify(glowCache)); } catch { /* stockage plein ou bloqué */ }
  }, 400);
  return glowCache[id];
}

// ─── DÉCOR ───────────────────────────────────────────────────────────────────
function createRoom(canvas) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const compile = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
  gl.bindAttribLocation(prog, 0, 'p');
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const loc = {};
  ['uRes', 'uVp', 'uScale', 'uCam', 'uPow', 'uStand', 'uHue', 'uRgb', 'uGlow', 'uLed', 'uSide', 'uFar', 'uWall'].forEach((n) => { loc[n] = gl.getUniformLocation(prog, n); });

  return (s, quality) => {
    const w = Math.max(1, Math.round(s.w * quality)), h = Math.max(1, Math.round(s.h * quality));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
    gl.uniform2f(loc.uRes, w, h);
    gl.uniform2f(loc.uVp, s.vx, s.vy);
    gl.uniform1f(loc.uScale, SCALE);
    gl.uniform1f(loc.uCam, s.cam);
    gl.uniform1f(loc.uPow, s.pow);
    gl.uniform1f(loc.uStand, s.stand);
    gl.uniform3fv(loc.uGlow, s.glow);
    gl.uniform1f(loc.uHue, s.hue);
    gl.uniform1f(loc.uRgb, s.room[13]);
    ['uWall', 'uLed', 'uSide', 'uFar'].forEach((n, i) => gl.uniform3fv(loc[n], s.room.slice(i * 3, i * 3 + 3)));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}

// ─── FILE DE JEUX ────────────────────────────────────────────────────────────
export function createStage({ root, onChange, onLaunch }) {
  const canvas = root.querySelector('.stage-room');
  const line = root.querySelector('.stage-line');
  const dots = root.querySelector('.stage-dots');
  const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.body.classList.contains('eco-mode');

  let draw = createRoom(canvas);
  if (!draw) root.classList.add('no-gl');
  canvas.addEventListener('webglcontextlost', () => { draw = null; root.classList.add('no-gl'); });

  let ids = [], els = [], index = 0;
  let pos = 0, posTo = 0;
  let cam = 0, camTo = 0;
  let glow = hexToLinear('#8f9bb8'), glowFrom = glow, glowTo = glow, glowT = 1;
  let room = [], roomFrom = room, roomTo = room; // murs, 3 couleurs de tubes, intensité, arc-en-ciel
  let view = { w: 1, h: 1, vx: 0.66, vy: 0.56, stand: 4.3, tall: 2.15 };
  let raf = 0, last = 0, quality = 0, slow = 0;
  let timer = 0, onScreen = true, held = false, touched = false;

  const measure = () => {
    const w = root.clientWidth, h = root.clientHeight;
    const stacked = w <= 1020; // salle au-dessus du texte
    // Résolution du décor : plus fine sur un petit écran, puis réduite par step() si la machine peine
    const dpr = window.devicePixelRatio || 1;
    quality ||= stacked ? Math.min(dpr, 1.6) : w > 1700 ? Math.min(dpr, 0.9) : Math.min(dpr, 1.2);
    view = stacked
      ? { w, h, vx: 0.5, vy: 0.73, stand: 4.9, tall: 1.72, spread: 0.6 }
      : { w, h, vx: 0.67, vy: 0.55, stand: 4.15, tall: 2.3, spread: 1 };
  };

  // Projection identique à celle du shader : les logos sont vraiment posés sur le sol
  const place = () => {
    const n = ids.length;
    const px = view.h / SCALE;
    els.forEach((el, i) => {
      let k = i - pos;
      k -= Math.round(k / n) * n;
      const a = Math.abs(k);
      const z = view.stand + a * 2.5;
      const x = Math.sign(k) * (Math.min(a, 1) * 3.15 + Math.max(a - 1, 0) * 0.9) * view.spread;
      const size = (view.tall / z) * px;
      const cx = view.vx * view.w + ((x - cam) / z) * px;
      const foot = (1 - view.vy) * view.h + (EYE / z) * px;
      const fade = Math.max(0, Math.min(1, (1.7 - a) / 0.6));
      el.style.transform = `translate3d(${(cx - 128).toFixed(1)}px,${(foot - 256).toFixed(1)}px,0) scale(${(size / 256).toFixed(4)})`;
      el.style.opacity = fade.toFixed(3);
      el.style.zIndex = String(20 - Math.round(a * 4));
      el.style.visibility = fade <= 0 ? 'hidden' : 'visible';
      el.style.setProperty('--dim', Math.min(a, 1).toFixed(3));
    });
  };

  const paint = () => {
    place();
    // La lumière baisse un instant au changement de jeu, comme un interrupteur
    const dip = glowT < 1 ? 1 - 0.4 * Math.sin(Math.PI * glowT) : 1;
    draw?.({ ...view, cam, pow: dip * room[12], hue: pos * 0.12, glow: glow.map((v) => v * (glowT < 1 ? 0.75 + 0.25 * dip : 1)), room }, quality);
  };

  const step = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    if (last && now - last > 34) { if (++slow > 8 && quality > 0.45) { quality *= 0.7; slow = 0; } } else slow = 0;
    last = now;
    pos += (posTo - pos) * (1 - Math.exp(-dt * 7));
    cam += (camTo - cam) * (1 - Math.exp(-dt * 5));
    if (glowT < 1) {
      glowT = Math.min(1, glowT + dt / 0.6);
      const k = glowT * glowT * (3 - 2 * glowT);
      glow = mix(glowFrom, glowTo, k);
      room = mix(roomFrom, roomTo, k);
    }
    const done = Math.abs(posTo - pos) < 0.002 && Math.abs(camTo - cam) < 0.002 && glowT >= 1;
    if (done) { pos = posTo; cam = camTo; }
    paint();
    raf = done ? 0 : requestAnimationFrame(step);
  };
  const wake = () => { if (!raf) { last = 0; raf = requestAnimationFrame(step); } };

  // Fait passer la salle à une autre lumière (jeu affiché) ou à un autre éclairage (thème)
  const relight = (nextGlow, nextRoom) => {
    [glowFrom, glowTo, roomFrom, roomTo] = [glow, nextGlow, room, nextRoom];
    glowT = calm() ? 1 : 0;
    if (glowT) { glow = glowTo; room = roomTo; }
    wake();
  };
  const lightFrom = (id) => {
    const hex = cachedGlow(id);
    if (hex) relight(hexToLinear(hex), roomTo);
  };

  const go = (i, byUser = false) => {
    const n = ids.length;
    if (!n) return;
    let delta = i - index;
    delta -= Math.round(delta / n) * n;
    index = ((i % n) + n) % n;
    posTo += delta;
    if (calm()) pos = posTo;
    if (byUser) touched = true;
    const id = ids[index];
    root.style.setProperty('--g', cachedGlow(id) || '');
    els.forEach((el, k) => el.classList.toggle('is-front', k === index));
    [...dots.children].forEach((d, k) => d.setAttribute('aria-current', String(k === index)));
    lightFrom(id);
    onChange(id, index);
    schedule();
  };

  const schedule = () => {
    clearTimeout(timer);
    if (touched || held || !onScreen || document.hidden || calm() || ids.length < 2) return;
    timer = setTimeout(() => go(index + 1), AUTOPLAY_MS);
  };

  const setItems = (list, nameOf) => {
    ids = list;
    pos = posTo = index = 0;
    line.innerHTML = ids.map((id) => `
      <button type="button" class="stage-item" tabindex="-1">
        <img src="assets/logos/${id}.webp" width="256" height="256" alt="" draggable="false" />
        <span class="stage-mirror" aria-hidden="true"><img src="assets/logos/${id}.webp" width="256" height="256" alt="" draggable="false" /></span>
      </button>`).join('');
    els = [...line.children];
    els.forEach((el, i) => {
      const img = el.querySelector('img');
      const ready = () => {
        // Recadrage, puis on descend le logo pour que son bas visible touche le sol
        const drop = (1 - readLogo(ids[i], img)[4]) * 50;
        el.style.cssText += `;${logoStyle(ids[i])};--drop:${drop.toFixed(1)}%`;
        if (i === index) { root.style.setProperty('--g', cachedGlow(ids[i])); lightFrom(ids[i]); }
      };
      if (img.complete && img.naturalWidth) ready(); else img.addEventListener('load', ready, { once: true });
      el.addEventListener('click', () => { if (i === index) onLaunch(ids[i]); else go(i, true); });
    });
    dots.innerHTML = ids.map(() => '<button type="button"></button>').join('');
    [...dots.children].forEach((d, i) => d.addEventListener('click', () => go(i, true)));
    label(nameOf);
    measure();
    go(0);
  };

  const label = (nameOf) => {
    els.forEach((el, i) => el.setAttribute('aria-label', nameOf(ids[i])));
    [...dots.children].forEach((d, i) => d.setAttribute('aria-label', nameOf(ids[i])));
  };

  // L'éclairage vient des variables du thème (home.css)
  const applyTheme = () => {
    const css = getComputedStyle(document.body);
    const read = (name) => css.getPropertyValue(name).trim();
    const next = [
      ...['--room', '--led', '--led-side', '--led-far'].flatMap((n) => hexToLinear(read(n))),
      Number(read('--led-power')), Number(read('--led-rgb')),
    ];
    if (!room.length) room = roomFrom = roomTo = next;
    else if (next.some((v, i) => v !== roomTo[i])) relight(glowTo, next);
  };
  applyTheme();
  new MutationObserver(applyTheme).observe(document.body, { attributes: true, attributeFilter: ['data-theme'] });

  root.querySelector('.stage-prev')?.addEventListener('click', () => go(index - 1, true));
  root.querySelector('.stage-next')?.addEventListener('click', () => go(index + 1, true));
  root.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') go(index - 1, true);
    if (e.key === 'ArrowRight') go(index + 1, true);
  });

  root.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { held = true; schedule(); } });
  root.addEventListener('pointerleave', () => { held = false; camTo = 0; wake(); schedule(); });
  root.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || calm()) return;
    camTo = (e.clientX / view.w - 0.5) * 0.7;
    wake();
  });
  root.addEventListener('focusin', () => { held = true; schedule(); });
  root.addEventListener('focusout', () => { held = false; schedule(); });

  let x0 = 0, y0 = 0;
  root.addEventListener('touchstart', (e) => { x0 = e.changedTouches[0].clientX; y0 = e.changedTouches[0].clientY; }, { passive: true });
  root.addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) go(index + (dx < 0 ? 1 : -1), true);
  }, { passive: true });

  document.addEventListener('visibilitychange', schedule);
  new IntersectionObserver(([en]) => { onScreen = en.isIntersecting; schedule(); }).observe(root);
  new ResizeObserver(() => { measure(); wake(); }).observe(root);

  return { setItems, relabel: label, go, get current() { return ids[index]; } };
}
