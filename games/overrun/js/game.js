import { getMap, loadShop, saveShop, upVal, loadDiff, saveDiff } from './core/maps.js';
import { step as think, mkProfile } from './core/ai.js';

const FAC = { rive: 1, breche: 2, masse: 3, duel: 1, trio: 1, delta: 2 };
const K = 'overrun', RG = 3, SP = 2.2, ARC = 1.3, EA = .3, D1 = .4, DF = .35;
const BG = '#d2d2d2', NE = '#a3a3a3';
const COL = ['#3eb4e8', '#e0245e', '#ff9f43', '#ffd23f', '#43d17a', '#b07cff', '#ff7ac8', '#b8e04a', '#c98a5b', '#2ec4b6', '#ff6a3d'];
const DK = COL.map(c => 'rgb(' + [1, 3, 5].map(i => Math.round(parseInt(c.substr(i, 2), 16) * .35)).join() + ')');
const RGB = [...COL, NE].map(c => [1, 3, 5].map(i => parseInt(c.substr(i, 2), 16)));
const sh = [];
const col = o => o < 0 ? NE : COL[o];
const base = o => o < 0 ? '#fff' : DK[o];
const seed0 = () => Math.random() * 4294967296 | 0;
let dirty = 0;

const rnd = S => {
  const a = S.rs = (S.rs + 0x6D2B79F5) | 0;
  let t = Math.imul(a ^ a >>> 15, 1 | a);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
};

function newGame(M, seed) {
  const S = { map: M.id, seed, rs: seed | 0, t: 0, st: 'play', regs: M.regs.map(r => ({ o: -1, n: r.n, f: 0 })), pk: [], ai: [], up: upVal(loadShop().lv), dl: loadDiff()[M.id] | 0, paid: null };
  M.starts.forEach((r, k) => { S.regs[r].o = k; });
  S.regs[M.starts[0]].n = 20 + S.up.gar;
  for (let i = 1; i < M.starts.length; i++) { const a = mkProfile(() => rnd(S), S.up, S.dl); S.ai.push(a); S.regs[M.starts[i]].n = a.gar; }
  return S;
}

function send(S, M, o, i, j) {
  const g = S.regs[i];
  if (S.st !== 'play' || i === j || g.o !== o || g.n < 2) return false;
  const a = M.regs[i].c, b = M.regs[j].c, D = Math.hypot(b[0] - a[0], b[1] - a[1]), T = Math.min(6.4, 4 * (.42 + .0105 * D));
  const v = D / (T - EA / 2), n = g.n - 1;
  S.pk.push({ o, i, j, n, k: 0, t0: S.t, D, T, v, dr: Math.min(RG / v, 3 / Math.max(1, Math.ceil(n / 5) - 1)) });
  g.n = 1; dirty = 1;
  return true;
}

function land(S, p) {
  const g = S.regs[p.j];
  if (g.o === p.o) { g.n++; return; }
  if (g.n > 0) g.n--;
  if (!g.n) { if (g.o === 0) S.lr = p.j; g.o = p.o; g.f = 0; dirty = 1; }
}

function step(S, M, dt) {
  S.t += dt;
  for (const g of S.regs) {
    if (g.o < 0) continue;
    const pl = g.o === 0, cap = pl ? S.up.cap : Infinity;
    if (g.n >= cap) { g.f = 0; continue; }
    g.f += dt * (pl ? S.up.rate : S.ai[g.o - 1].pr || 1);
    const k = g.f | 0;
    if (k) { g.n = Math.min(cap, g.n + k); g.f -= k; }
  }
  const A = [];
  for (const p of S.pk) {
    const dr = p.dr;
    for (let k = p.k; k < p.n; k++) { const ta = p.t0 + (k / 5 | 0) * dr + p.T; if (ta > S.t) break; A.push([ta, k, p]); }
  }
  if (A.length) {
    A.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    for (const a of A) { land(S, a[2]); a[2].k++; }
    S.pk = S.pk.filter(p => p.k < p.n);
  }
  const has = o => S.regs.some(g => g.o === o) || S.pk.some(p => p.o === o);
  if (!has(0)) S.st = 'lost';
  else if (!S.ai.some((_, i) => has(i + 1))) S.st = 'won';
  if (S.st === 'play') think(S, M, dt, (o, i, j) => send(S, M, o, i, j), () => rnd(S));
}

const $ = id => document.getElementById(id);
const cv = $('cv'), cx = cv.getContext('2d');
const load = () => { try { return JSON.parse(localStorage.getItem(K)); } catch { return null; } };
const C = load(), M = C && getMap(C.S ? C.S.map : C.map);
if (!M) { location.replace('index.html'); throw new Error('no game'); }
let S = C.S || newGame(M, C.seed), cam = C.cam || null;
if (!S.up) S.up = { cap: 25, rate: 1, gar: 0, gain: 1 };
const store = () => { try { localStorage.setItem(K, JSON.stringify({ v: 1, S, cam })); } catch { /* ignore */ } };

const paths = M.regs.map(r => { const p = new Path2D(); r.p.forEach((q, k) => k ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1])); p.closePath(); return p; });
const edges = new Path2D(); paths.forEach(p => edges.addPath(p));
const clipP = new Path2D(); clipP.rect(0, 0, M.w, M.h);
const SH = 10, SS = 3, shadow = document.createElement('canvas');
shadow.width = (M.w + 2 * SH) * SS | 0; shadow.height = (M.h + 2 * SH) * SS | 0;
{
  const s = shadow.getContext('2d');
  s.shadowColor = 'rgba(30,40,55,.38)'; s.shadowBlur = 22; s.shadowOffsetY = 7;
  s.fillStyle = BG; s.fillRect(SH * SS, SH * SS, M.w * SS, M.h * SS);
}

let W, H, dpr, ST, SB, PT, PB, zmin, zmax, anim = 0, openZ = 1;
const fsz = (r, d) => Math.min(r.ir * .62, (r.rm * .9 - r.rd * 1.5) / (.62 * d));
function clampCam() {
  const z = cam.z = Math.min(zmax, Math.max(zmin, cam.z)), hw = W / 2 / z, hh = H / 2 / z;
  cam.x = M.w * z + 28 <= W ? M.w / 2 : Math.min(M.w - hw + 14 / z, Math.max(hw - 14 / z, cam.x));
  cam.y = M.h * z + PT + PB <= H ? M.h / 2 - (PT - PB) / 2 / z : Math.min(M.h - hh + PB / z, Math.max(hh - PT / z, cam.y));
}
function openCam() {
  const r = M.regs[M.starts[0]];
  cam = { x: r.c[0], y: r.c[1], z: openZ };
  clampCam();
}
function resize() {
  dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight;
  cv.width = W * dpr; cv.height = H * dpr;
  const s = getComputedStyle($('sa'));
  ST = parseFloat(s.paddingTop) || 0; SB = parseFloat(s.paddingBottom) || 0; PT = ST + 60; PB = SB + 14;
  zmin = Math.min((W - 28) / M.w, (H - PT - PB) / M.h);
  zmax = Math.max(12, zmin * 1.8);
  openZ = Math.min(zmax, Math.max(zmin, 15 / fsz(M.regs[M.starts[0]], 2)));
  if (cam) clampCam();
}
resize();
if (cam) clampCam(); else openCam();
addEventListener('resize', resize);

const regionAt = (sx, sy) => {
  const x = (sx - W / 2) / cam.z + cam.x, y = (sy - H / 2) / cam.z + cam.y;
  for (let i = 0; i < M.regs.length; i++) {
    const r = M.regs[i], b = r.bb;
    if (x < b[0] || x > b[2] || y < b[1] || y > b[3]) continue;
    let in_ = false;
    for (let a = 0, c = r.p.length - 1; a < r.p.length; c = a++) {
      const P = r.p[a], Q = r.p[c];
      if ((P[1] > y) !== (Q[1] > y) && x < (Q[0] - P[0]) * (y - P[1]) / (Q[1] - P[1]) + P[0]) in_ = !in_;
    }
    if (in_) return i;
  }
  return -1;
};
const pick = (sx, sy) => {
  const reg = regionAt(sx, sy);
  if (reg >= 0 && S.regs[reg]?.o === 0 && S.regs[reg].n >= 2) return reg;
  const z = cam.z, x = (sx - W / 2) / z + cam.x, y = (sy - H / 2) / z + cam.y;
  let best = -1, bd = 1e9;
  S.regs.forEach((g, i) => {
    if (g.o !== 0 || g.n < 2) return;
    const r = M.regs[i], d = Math.hypot(x - r.c[0], y - r.c[1]);
    if (d <= Math.max(22 / z, r.rd + 8 / z) && d < bd) { bd = d; best = i; }
  });
  return best;
};
const mm = () => {
  const s = Math.min(120, W * .32) / M.w;
  return { s, w: M.w * s, h: M.h * s, x: W - M.w * s - 10, y: H - M.h * s - 10 - SB };
};
const inMM = (x, y) => { if (!M.mini) return false; const m = mm(); return x >= m.x - 6 && x <= m.x + m.w + 6 && y >= m.y - 6 && y <= m.y + m.h + 6; };
const mmGo = (x, y) => { const m = mm(); cam.x = (x - m.x) / m.s; cam.y = (y - m.y) / m.s; clampCam(); };
function zoomAt(sx, sy, nz, tx = sx, ty = sy) {
  const z = cam.z, wx = (sx - W / 2) / z + cam.x, wy = (sy - H / 2) / z + cam.y;
  cam.z = Math.min(zmax, Math.max(zmin, nz));
  cam.x = wx - (tx - W / 2) / cam.z; cam.y = wy - (ty - H / 2) / cam.z;
  clampCam();
}

let pz = 0, ru = 0;
const hold = () => pz || ru;
const show = (id, v) => { $(id).hidden = !v; };
const P = new Map();
let mode = '', src = -1, tgt = -1, px = 0, py = 0, pd = 1, pm = [0, 0];
cv.addEventListener('pointerdown', e => {
  if ((e.pointerType === 'mouse' && e.button) || hold()) return;
  cv.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]);
  if (P.size === 2) {
    const [a, b] = [...P.values()];
    mode = 'zoom'; src = tgt = -1; pd = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; pm = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    return;
  }
  if (P.size > 2) return;
  anim = 0; px = e.clientX; py = e.clientY; mode = e.pointerType === 'mouse' ? 'pan' : '';
  if (inMM(px, py)) { mode = 'mm'; mmGo(px, py); return; }
  const i = S.st === 'play' ? pick(px, py) : -1;
  if (i >= 0) { mode = 'send'; src = i; tgt = -1; }
});
cv.addEventListener('pointermove', e => {
  const o = P.get(e.pointerId);
  if (!o) return;
  o[0] = e.clientX; o[1] = e.clientY;
  if (mode === 'zoom') {
    if (P.size !== 2) return;
    const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    zoomAt(pm[0], pm[1], cam.z * d / pd, mx, my); pd = d; pm = [mx, my];
  } else if (mode === 'pan') {
    cam.x -= (e.clientX - px) / cam.z; cam.y -= (e.clientY - py) / cam.z; px = e.clientX; py = e.clientY; clampCam();
  } else if (mode === 'send') {
    px = e.clientX; py = e.clientY;
    const t = regionAt(px, py); tgt = t === src ? -1 : t;
  } else if (mode === 'mm') mmGo(e.clientX, e.clientY);
});
const up = e => {
  if (!P.delete(e.pointerId)) return;
  if (e.type === 'pointerup' && mode === 'send' && !P.size) {
    const t = regionAt(e.clientX, e.clientY);
    if (t >= 0 && t !== src && send(S, M, 0, src, t)) store();
  }
  if (!P.size) { mode = ''; src = tgt = -1; }
};
cv.addEventListener('pointerup', up);
cv.addEventListener('pointercancel', up);
cv.addEventListener('wheel', e => { e.preventDefault(); zoomAt(e.clientX, e.clientY, cam.z * Math.exp(-e.deltaY * .0015)); }, { passive: false });
cv.addEventListener('contextmenu', e => e.preventDefault());

$('pb').onclick = () => { pz = 1; store(); show('pa', 1); };
$('pc').onclick = () => { pz = 0; show('pa', 0); };
$('rb').onclick = () => { ru = 1; show('ru', 1); };
$('rc').onclick = () => { ru = 0; show('ru', 0); };
const menu = () => { store(); location.href = 'index.html'; };
const again = () => {
  S = newGame(M, seed0()); pz = ru = 0;['pa', 'ru', 'en'].forEach(i => show(i, 0));
  P.clear(); mode = ''; src = tgt = -1; anim = 0; openCam(); store();
};
$('pm').onclick = $('em').onclick = menu;
$('pr').onclick = $('er').onclick = again;
function revive() {
  if (S.st !== 'lost' || !(S.lr >= 0)) return;
  const g = S.regs[S.lr], r = M.regs[S.lr];
  g.o = 0; g.n = 20 + S.up.gar; g.f = 0; S.lr = -1; S.rv = 1; S.st = 'play'; dirty = 0; sv = 0;
  pz = 0;['pa', 'en'].forEach(i => show(i, 0));
  P.clear(); mode = ''; src = tgt = -1;
  anim = { t: -1, a: { ...cam }, b: { x: r.c[0], y: r.c[1], z: cam.z } };
  store();
}
$('ev').onclick = async () => {
  if (S.st !== 'lost' || !(S.lr >= 0)) return;
  try {
    const { showRewardedAd } = await import('../../../js/utils/ads.js');
    await showRewardedAd({
      title: 'Revivre',
      rewardText: 'Regarde la vidéo jusqu’à la fin pour revivre.',
      onReward: revive,
    });
  } catch (e) { console.warn('[Ad]', e); }
};
let rend = () => { };
function dbl() {
  const x = S.paid - (S.dbl || 0);
  if (!(x > 0) || S.st === 'play') return;
  const sh = loadShop(); sh.coins += x; saveShop(sh); S.dbl = S.paid;
  rend(); store();
}
$('ei').onclick = async e => {
  if (!e.target.closest('#ed')) return;
  try {
    const { showRewardedAd } = await import('../../../js/utils/ads.js');
    await showRewardedAd({
      title: 'Doubler la récompense',
      rewardText: 'Regarde la vidéo jusqu’à la fin pour doubler tes pièces.',
      onReward: dbl,
    });
  } catch (err) { console.warn('[Ad]', err); }
};
function endGame() {
  pz = 1; show('pa', 0);
  const w = S.st === 'won', par = 60 * (M.starts.length - 1), m = S.t / 60 | 0, s = String(S.t % 60 | 0).padStart(2, '0');
  if (w) import('../../../js/utils/dailyChallenge.js').then(m => m.checkDailyChallenge({ gameId: 'overrun', wonVsAi: true })).catch(() => {});
  const gn = S.up.gain || 1, fc = FAC[M.id];
  const base = w ? Math.min(100, Math.max(50, Math.round(100 - 50 * S.t / par))) : Math.min(30, Math.round(30 * S.t / par)), pay = Math.round(base * fc * gn);
  if (S.paid == null || pay > S.paid) {
    const sh = loadShop(); sh.coins += pay - (S.paid || 0); saveShop(sh); S.paid = pay;
  }
  $('ev').hidden = w || !(S.lr >= 0);
  const dl = S.dl | 0, f1 = v => String(+v.toFixed(1)).replace('.', ',');
  if (w && !S.dd && !S.rv) { S.dd = 1; const d = loadDiff(); d[M.id] = (d[M.id] | 0) + 1; saveDiff(d); }
  const chip = (a, b) => `<span class="ek"><small>${a}</small>${b}</span>`;
  const lv = !w ? '' : S.rv
    ? `<div class="el"><small>Niveau IA</small><div class="en"><span>${dl}</span></div><em>inchangé · victoire après Revivre</em></div>`
    : `<div class="el up"><small>Niveau IA</small><div class="en"><span>${dl}</span><i>→</i><span class="nw">${dl + 1}</span></div><em>Les IA joueront mieux sur cette carte</em></div>`;
  $('et').textContent = w ? '🏆 Victoire !' : 'Défaite'; $('et').className = w ? '' : 'bad';
  rend = () => {
    const x = S.paid - (S.dbl || 0), chips = [chip('Base', base)];
    if (fc > 1) chips.push(chip('Carte', `×${fc}`));
    if (gn > 1) chips.push(chip('Gain', `×${f1(gn)}`));
    if (S.dbl) chips.push(chip('Pub', `+${S.dbl}`));
    $('ei').innerHTML = `<div class="et">⏱ ${m}:${s}</div><div class="ec"><small>Pièces gagnées</small><b>+${S.paid + (S.dbl || 0)} 🪙</b><div class="eks">${chips.join('')}</div></div>${lv}${x > 0 ? `<button type="button" class="btn-boost-ad" id="ed">🎬 Doubler les gains (+${x} 🪙)</button>` : ''}<div class="ef">Total : ${loadShop().coins} 🪙</div>`;
  };
  rend(); show('en', 1); store();
}
document.addEventListener('visibilitychange', () => { if (document.hidden && S.st === 'play' && !hold()) { pz = 1; show('pa', 1); store(); } });
addEventListener('pagehide', store);

const ease = t => t * t * (3 - 2 * t), easeOut = t => 1 - (1 - t) * (1 - t);
const hh = (a, b) => { const v = Math.sin(a * 12.9898 + b * 7.31) * 43758.5453; return v - Math.floor(v); };
let bar = null;

function drawRonds(z) {
  const t = S.t, rr = Math.min(10, Math.max(3.5, z * 1.6)) / 2 / z;
  for (const p of S.pk) {
    const a = M.regs[p.i].c, b = M.regs[p.j].c, ux = (b[0] - a[0]) / p.D, uy = (b[1] - a[1]) / p.D, wx = -uy, wy = ux;
    const dr = p.dr, end = Math.min(p.n, (Math.floor((t - p.t0) / dr) + 1) * 5);
    cx.fillStyle = DK[p.o]; cx.beginPath();
    for (let k = p.k; k < end; k++) {
      const r = k / 5 | 0, m = Math.min(5, p.n - r * 5), age = t - p.t0 - r * dr;
      if (age < 0) continue;
      const q = Math.min(p.D, age < EA ? p.v * age * age / (2 * EA) : p.v * (age - EA / 2));
      const c = k - r * 5 - (m - 1) / 2, rho = q > .75 * p.D ? ease((q - .75 * p.D) / (.25 * p.D)) : 0;
      const sl = c * SP * (1 - rho), sf = ARC * (1 - c * c / 4) * (1 - rho);
      let ol, of;
      if (age < D1) {
        const e = ease(age / D1), th = (hh(k, p.t0) - .5) * 2.4, mg = .8 + hh(p.t0, k) * 2.6;
        ol = Math.sin(th) * mg * e; of = Math.cos(th) * mg * e;
      } else if (age < D1 + DF) {
        const e = easeOut((age - D1) / DF), th = (hh(k, p.t0) - .5) * 2.4, mg = .8 + hh(p.t0, k) * 2.6;
        ol = Math.sin(th) * mg + (sl - Math.sin(th) * mg) * e; of = Math.cos(th) * mg + (sf - Math.cos(th) * mg) * e;
      } else {
        const wf = Math.min(1, (age - D1 - DF) * 3) * (1 - rho) * .3;
        ol = sl + Math.sin(t * 5 + k * 1.9) * wf; of = sf + Math.cos(t * 4.3 + k * 2.3) * wf;
      }
      const x = a[0] + ux * (q + of) + wx * ol, y = a[1] + uy * (q + of) + wy * ol;
      cx.moveTo(x + rr, y); cx.arc(x, y, rr, 0, 6.2832);
    }
    cx.fill();
  }
}

function draw() {
  const z = cam.z, ox = W / 2 - cam.x * z, oy = H / 2 - cam.y * z, X = x => x * z + ox, Y = y => y * z + oy;
  cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cx.fillStyle = BG; cx.fillRect(0, 0, W, H);
  const FC = [], TC = [];
  S.regs.forEach((g, i) => {
    const t = .45 * Math.min(1, (g.n / 40) ** .7), c = RGB[g.o < 0 ? RGB.length - 1 : g.o];
    sh[i] = sh[i] === undefined ? t : sh[i] + (t - sh[i]) * .12;
    const k = c.map(v => Math.round(v * (1 - sh[i])));
    FC[i] = `rgb(${k})`; TC[i] = .299 * k[0] + .587 * k[1] + .114 * k[2] < 100 ? '#fff' : '#1a1a1a';
  });
  cx.drawImage(shadow, X(-SH), Y(-SH), (M.w + 2 * SH) * z, (M.h + 2 * SH) * z);
  cx.save();
  cx.setTransform(z * dpr, 0, 0, z * dpr, ox * dpr, oy * dpr);
  cx.clip(clipP);
  S.regs.forEach((g, i) => { cx.fillStyle = FC[i]; cx.fill(paths[i]); });
  if (tgt >= 0) { cx.fillStyle = 'rgba(255,255,255,.34)'; cx.fill(paths[tgt]); }
  cx.strokeStyle = BG; cx.lineWidth = 2 / z; cx.lineJoin = 'round'; cx.stroke(edges);
  S.regs.forEach((g, i) => { const r = M.regs[i]; cx.fillStyle = base(g.o); cx.beginPath(); cx.arc(r.c[0], r.c[1], r.rd, 0, 6.2832); cx.fill(); });
  drawRonds(z);
  cx.restore();

  cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cx.textAlign = 'center'; cx.textBaseline = 'middle';
  M.regs.forEach((r, i) => {
    const s = '' + S.regs[i].n, f = fsz(r, s.length), fp = f * z;
    if (fp < 5) return;
    const x = X(r.c[0] + r.tx * (r.rd * 1.4 + .31 * f * s.length + .15));
    if (x < -50 || x > W + 50) return;
    cx.font = `700 ${fp}px system-ui,sans-serif`; cx.fillStyle = TC[i];
    cx.fillText(s, x, Y(r.c[1]) + fp * .04);
  });

  if (mode === 'send' && src >= 0) {
    const c = M.regs[src].c, ax = X(c[0]), ay = Y(c[1]), tc = tgt >= 0 ? M.regs[tgt].c : null;
    const ex = tc ? X(tc[0]) : px, ey = tc ? Y(tc[1]) : py, L = Math.hypot(ex - ax, ey - ay), r0 = M.regs[src].rd * z;
    if (L > r0 + 14) {
      const dx = (ex - ax) / L, dy = (ey - ay) / L, nx = -dy, ny = dx, e = L - Math.min(26, L - r0), s0 = r0 * .8;
      const pt = (d, n) => [ax + dx * d + nx * n, ay + dy * d + ny * n];
      cx.beginPath();
      [pt(s0, 5), pt(e, 5), pt(e, 15), [ex, ey], pt(e, -15), pt(e, -5), pt(s0, -5)].forEach((q, k) => k ? cx.lineTo(q[0], q[1]) : cx.moveTo(q[0], q[1]));
      cx.closePath(); cx.lineJoin = 'round'; cx.lineWidth = 4; cx.strokeStyle = '#fff'; cx.stroke(); cx.fillStyle = DK[0]; cx.fill();
    }
  }

  const tr = new Array(M.starts.length + 1).fill(0);
  S.regs.forEach(g => { tr[g.o + 1] += g.n; });
  S.pk.forEach(p => { tr[p.o + 1] += p.n - p.k; });
  if (!bar) bar = tr.slice();
  const order = [...tr.keys()].slice(1).concat(0), bx = 60, bw = W - 120, by = ST + 26;
  let tot = 0, x = bx;
  tr.forEach((v, i) => { bar[i] += (v - bar[i]) * .15; tot += bar[i]; });
  cx.fillStyle = 'rgba(20,30,48,.25)'; cx.fillRect(bx - 2, by - 2, bw + 4, 12);
  for (const i of order) {
    const w = tr[i] > 0 || bar[i] > .5 ? bw * bar[i] / (tot || 1) : 0;
    if (w < .6) continue;
    cx.fillStyle = col(i - 1); cx.fillRect(x, by, Math.max(0, w - 1), 8); x += w;
  }

  if (M.mini) {
    const m = mm();
    cx.fillStyle = 'rgba(255,255,255,.85)'; cx.fillRect(m.x - 3, m.y - 3, m.w + 6, m.h + 6);
    cx.setTransform(m.s * dpr, 0, 0, m.s * dpr, m.x * dpr, m.y * dpr);
    cx.save(); cx.clip(clipP);
    S.regs.forEach((g, i) => { cx.fillStyle = FC[i]; cx.fill(paths[i]); });
    cx.strokeStyle = BG; cx.lineWidth = 1 / m.s; cx.stroke(edges);
    cx.strokeStyle = '#1a1a1a'; cx.lineWidth = 2 / m.s;
    cx.strokeRect(cam.x - W / 2 / z, cam.y - H / 2 / z, W / z, H / z);
    cx.restore();
  }
}

let last = 0, sv = 0;
function frame(ts) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (ts - last) / 1000 || 0); last = ts;
  if (!hold() && S.st === 'play') {
    step(S, M, dt);
    if (S.st !== 'play') endGame();
    else if (dirty || (sv += dt) >= 1) { dirty = 0; sv = 0; store(); }
  }
  if (anim) {
    if (anim.t < 0) anim.t = ts;
    const k = Math.min(1, (ts - anim.t) / 260), e = 1 - (1 - k) ** 3, a = anim.a, b = anim.b;
    cam.x = a.x + (b.x - a.x) * e; cam.y = a.y + (b.y - a.y) * e; cam.z = a.z + (b.z - a.z) * e; clampCam();
    if (k >= 1) anim = 0;
  }
  draw();
}
if (S.st !== 'play') endGame();
else store();
requestAnimationFrame(frame);
