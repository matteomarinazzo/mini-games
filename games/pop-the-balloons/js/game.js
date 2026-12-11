import { load, save, clear, loadNext, saveNext, saveRec, loadRec } from './core/storage.js';

const $ = id => document.getElementById(id);
const RM = (new URLSearchParams(location.search).get('room') || '').toUpperCase(), MULTI = /^[A-Z0-9]{6}$/.test(RM), N = MULTI ? await import('./net.js') : null;
let X = 1;
const [MP, WV, TW] = await Promise.all(['maps', 'waves', 'towers'].map(n => fetch(`js/data/${n}.json`).then(r => r.json())));
const CELL = MP.cell, COLS = MP.cols, ROWS = MP.rows;
const KEYS = Object.keys(TW).sort((a, b) => (TW[a].min || 0) - (TW[b].min || 0)), pidx = new Map();
const ALIAS = { lacet: 'peigne', meandre: 'puits' };
const UNL = ['', 'Boucle débloquée', 'Peigne débloquée', 'Puits débloqué', 'Escalier débloqué', 'Faille débloquée', 'Créneau débloqué', 'Rampe débloquée'];
const mapOf = id => MP.maps.find(m => m.id === (ALIAS[id] || id));
let MID = 'serpent', P = [], PL = 0, EP = [];
const NEXT = loadNext(), midx = () => MP.maps.findIndex(m => m.id === MID), lk = k => (TW[k].min || 0) > NEXT - 1;
const Z = k => !!TW[k].zone, PH = 100, rpC = o => Math.ceil((PH - o.h) / 2) * X, lnSeen = new Set();
const svg = $('board'), gTow = $('gTow'), gBal = $('gBal'), gPrj = $('gPrj'), gFx = $('gFx'), gRng = $('gRng'), gGrid = $('gGrid');
const dd = $('dd'), spdBtns = [...document.querySelectorAll('#spd button')];
const PX = k => TW[k].cost * X;
const shopBtns = KEYS.map(k => {
  const T = TW[k], b = document.createElement('button');
  b.type = 'button'; b.className = 'dd-i'; b.dataset.t = k;
  b.innerHTML = `<svg viewBox="-30 -30 76 60" width="54" height="43" aria-hidden="true">${k === 'piques' ? '' : '<use href="#base"/>'}<use href="#t-${k}"/></svg><span class="dd-t"><b></b><u></u></span>`;
  b.querySelector('b').textContent = T.name; b.querySelector('u').innerHTML = T.cost * X + (lk(k) ? `<small>Bloqué</small><small>Carte ${(T.min || 0) + 1}</small>` : '');
  return b;
});
const shopPx = () => shopBtns.forEach(b => { const k = b.dataset.t; b.querySelector('u').innerHTML = PX(k) + (lk(k) ? `<small>Bloqué</small><small>Carte ${(TW[k].min || 0) + 1}</small>` : ''); });
dd.append(...shopBtns);
const onPath = (c, r) => pidx.has(c + ',' + r);
const isEnd = (c, r) => (pidx.get(c + ',' + r) || []).some(i => i === 0 || i === PL);
const fits = (k, c, r) => TW[k].path ? onPath(c, r) && !isEnd(c, r) : !onPath(c, r);
const cx = c => c * CELL + CELL / 2;
let speed = 1, ghost = null, G, tw, bal, prj, fx, deck, phase, cd, t, spawned, nextSp, base, sel, selT, ended, INF = false, nid = 1, raf = 0, last = 0, msg = '', msgUntil = 0, gk = '';
const COL = ['#ffffff', '#dc7357', '#759fd6', '#ebbd57', '#5ef5a0', '#b387ff', '#ff6b8d', '#4dd1e0'], BK = Object.keys(WV.types);
let room = null, seats = [], me = -1, host = false, ready = false, unsub = null, hbT = null, back = false, GID = 0, SEED = 0, liveK = 0, liveKr = -1, lastPub = 0, mm = null, mk = 0, aN = Date.now(), done = {}, lastMsg = 0, WON = false, lastSeats = '', RND = Math.random;

const cfg = n => ({ n: WV.count.base + (n - 1) * WV.count.step, gap: Math.max(WV.gap.min, WV.gap.base - (n - 1) * WV.gap.step), speed: WV.speed.base + (n - 1) * WV.speed.step });
const pos = d => {
  const i = Math.min(EP.length - 2, Math.floor(d)), f = Math.min(1, d - i), a = EP[i], b = EP[i + 1];
  return [cx(a[0] + (b[0] - a[0]) * f), cx(a[1] + (b[1] - a[1]) * f)];
};
const occ = (c, r) => tw.some(o => o.c === c && o.r === r);
const legal = (k, c, r) => c >= 0 && c < COLS && r >= 0 && r < ROWS && !occ(c, r) && fits(k, c, r);
const f1 = n => n.toFixed(1);
const ZC = { sceau: ['#6b3a5a', .18, '#4a2840'], poison: ['#9a9a4a', .16, '#6e6e28'], prime: ['#d4a017', .16, '#8f6b12'] };
const sym = ty => ty === 'r' ? 'bal' : 'bal-' + ty;
const mixOf = n => {
  const A = WV.mix[MID] || [];
  if (n <= WV.total) return A[n - 1] || {};
  const f = 1 + (n - WV.total) * .25, o = {};
  for (const k in A[WV.total - 1] || {}) o[k] = Math.round(A[WV.total - 1][k] * f);
  return o;
};
const capOf = o => INF ? Infinity : o.t === 'lance' ? 4 : 3;
const mix = n => {
  const W = cfg(n).n, L = Array(W).fill('r'), m = mixOf(n), I = midx();
  const ok = (i, k) => i > 0 && L[i] === 'r' && L[i - 1] !== k && L[i + 1] !== k;
  for (const k of Object.keys(WV.types).reverse()) {
    const c = (WV.types[k].min || 0) > I ? 0 : m[k] || 0;
    for (let s = 0; s < c; s++) {
      const lo = Math.floor(s * W / c), hi = Math.max(lo, Math.floor((s + 1) * W / c) - 1), idx = [];
      for (let i = lo; i <= hi; i++) idx.push(i);
      const r = Math.floor(RND() * idx.length), i = [...idx.slice(r), ...idx.slice(0, r), ...L.keys()].find(q => ok(q, k));
      if (i !== undefined) L[i] = k;
    }
  }
  if (WV.types.a && (WV.types.a.min || 0) <= I && n >= 3) {
    const R = [];
    L.forEach((v, i) => { if (v === 'r') R.push(i); });
    const c = Math.min(Math.floor(R.length / 2), Math.max(1, Math.round(R.length * Math.min(.5, .1 + (n - 3) * .05))));
    for (let q = 0; q < c; q++) L[R[Math.floor((q + .5) * R.length / c)]] = 'a';
  }
  return L;
};
const snap = () => tw.map(o => o.t === 'piques' ? { t: o.t, c: o.c, r: o.r, l: o.l, h: o.h } : { t: o.t, c: o.c, r: o.r, l: o.l });
const persist = () => MULTI ? 0 : save({ map: MID, speed, wave: G.wave, lives: G.lives, gold: G.gold, towers: snap(), phase, spawned, popped: G.popped, hc: G.hc, inf: INF, base: phase === 'wave' ? base : null, bal: bal.filter(b => !b.dead).map(b => ({ ty: b.ty, hp: b.hp, max: b.max, heal: b.nh ? Math.max(0, Math.round(b.nh - t)) : null })) });
const LV = {}, STK = ['cd', 'dmg', 'n', 'sl', 'ms', 'sp', 'rad', 'dur'];
const nxtLv = (k, A) => {
  const T = TW[k], n = A.length, p = A[n - 1].S, S = { ...p }, b = {};
  if (n <= (T.zone ? 4 : 3)) {
    const j = n - 1;
    if (k === 'piques') S.dmg = n;
    else if (k === 'sceau' || k === 'prime') S.rad = p.rad + 1;
    else if (k === 'marque') { S.rad = p.rad + 1; S.dur = p.dur + 1000; }
    else if (k === 'poison') { if (n === 2) S.rad = p.rad + 1; if (n === 3) S.dmg = p.dmg + 1; if (n === 4) S.cd = p.cd - 300; }
    else {
      S.cd = T.cooldown / (1 + .125 * j); S.dmg = T.damage * (1 + .25 * j); S.sp = T.speed * (1 + .1 * j);
      if (k === 'pompe') S.n = T.count + j;
      if (k === 'gel') { S.sl = Math.min(.9, T.slow * (1 + .15 * j)); S.ms = T.slowMs * (1 + .15 * j); }
    }
  } else {
    const q = n - 3, sb = (q === 1 ? A[2] : A[q]).b;
    for (const s of STK) {
      const h = (sb[s] || 0) / 2;
      if (!(h > 0) || typeof p[s] !== 'number') continue;
      let v;
      if (s === 'dmg') { v = Math.trunc(p.dmg + h); if (v <= p.dmg) v = Math.trunc(p.dmg) + 1; }
      else if (s === 'cd') { v = Math.floor(p.cd - h); if (v >= p.cd) v = Math.ceil(p.cd) - 1; v = Math.max(T.cooldown / 4, v); }
      else if (s === 'rad') { v = Math.floor((p.rad + h) / .25 + 1e-9) * .25; if (v <= p.rad) v = p.rad + .25; }
      else if (s === 'sl') v = Math.min(.9, p.sl + h);
      else v = p[s] + h;
      S[s] = v;
    }
  }
  for (const s of STK) if (typeof S[s] === 'number' && typeof p[s] === 'number') b[s] = s === 'cd' ? p[s] - S[s] : S[s] - p[s];
  return { S, b };
};
const lv = (k, l) => {
  if (k === 'lance') return { S: { ...lv('dard', l <= 3 ? l : l - 1).S, len: TW.lance.len + .5 * Math.max(0, l - 3) }, b: {} };
  const T = TW[k], A = LV[k] || (LV[k] = [null, { S: { cd: T.cooldown, dmg: T.damage, n: T.count, sl: T.slow, ms: T.slowMs, sp: T.speed, rad: T.zone || k === 'marque' ? T.range : undefined, dur: T.dur }, b: {} }]);
  while (A.length <= l) A.push(nxtLv(k, A));
  return A[l];
};
const st = o => { const S = lv(o.t, o.l).S; return { cd: S.cd, dmg: S.dmg, n: typeof S.n === 'number' ? Math.floor(S.n + 1e-9) : undefined, sl: S.sl, ms: S.ms, sp: S.sp, rad: S.rad, len: S.len, dur: S.dur }; };
const rngOf = o => (o.t === 'marque' ? st(o).rad : TW[o.t].range) * CELL;
const lvP = (k, n) => n === 2 ? Math.floor(PX(k) / 2) : (n - 2) * PX(k);
const upCost = o => lvP(o.t, o.l + 1);
const sellVal = o => { let s = PX(o.t); for (let n = 2; n <= o.l; n++) s += lvP(o.t, n); return Math.floor(s / 2); };
const sealed = b => tw.some(o => o.t === 'sceau' && !(Math.hypot(b.x - o.x, b.y - o.y) > st(o).rad * CELL));
const note = m => { msg = m; msgUntil = performance.now() + 1600; };

function setMap(id) {
  MID = id; P = mapOf(id).path; PL = P.length - 1; EP = [[-1, P[0][1]], ...P, [COLS, P[PL][1]]]; pidx.clear();
  P.forEach((p, i) => { const k = p[0] + ',' + p[1]; pidx.set(k, [...(pidx.get(k) || []), i]); });
  const d = `M0 ${cx(P[0][1])} L` + P.map(p => `${cx(p[0])} ${cx(p[1])}`).join(' L') + ` L${COLS * CELL} ${cx(P[PL][1])}`;
  for (const i of ['pEdge', 'pSand', 'pMid']) $(i).setAttribute('d', d);
  const gr = $('grass'), cells = [];
  gr.style.gridTemplateColumns = `repeat(${COLS},${CELL}px)`; gr.style.gridTemplateRows = `repeat(${ROWS},${CELL}px)`;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const e = document.createElement('div');
    e.className = 'gc ' + (Math.floor(c / 2) % 2 ? 'go' : 'ge') + ((c * 3 + r) % 2 ? ' gd' : '');
    e.style.gridArea = `${r + 1}/${c + 1}`;
    cells.push(e);
  }
  gr.replaceChildren(...cells);
  $('mast').setAttribute('transform', `translate(${cx(P[0][0]) - 22} ${cx(P[0][1]) - 22})`);
  $('exit').setAttribute('transform', `translate(${cx(P[PL][0])} ${cx(P[PL][1])})`);
  shopPx();
}

function reset() { bal = []; prj = []; fx = []; spawned = 0; nextSp = 0; base = null; }
function newGame() {
  G = { wave: 1, lives: WV.lives, gold: WV.gold * X, popped: 0, hc: 0 };
  tw = []; phase = 'placement'; cd = WV.autoMs; t = 0; sel = selT = null; ended = false; INF = false; speed = 1; reset();
}
const mkT = (k, c, r, l = 1, s = -1, id = nid++, h) => ({ id, h: k === 'piques' ? (Number.isInteger(h) && h >= 0 && h <= PH ? h : PH) : undefined, t: k, c, r, l, s, x: cx(c), y: cx(r), cd: k === 'poison' ? (t || 0) + TW.poison.cooldown : 0, ang: Math.PI / 2, pis: pidx.get(c + ',' + r) });
function addT(k, c, r, l = 1, s = -1, h) {
  tw.push(mkT(k, c, r, l, s, undefined, h));
}
function startWave() {
  phase = 'wave'; spawned = 0; nextSp = t; bal = []; prj = []; deck = MULTI ? deckM(G.wave) : mix(G.wave);
  base = { lives: G.lives, gold: G.gold, popped: G.popped, hc: G.hc, towers: snap() };
  for (const o of tw) o.cd = t + (o.t === 'poison' ? st(o).cd : 0);
  persist();
}
function valid(s) {
  const n = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
  const inf = !!s && s.inf === true, ts = a => {
    if (!Array.isArray(a)) return false;
    const u = new Set();
    return a.every(o => o && KEYS.includes(o.t) && n(o.c, 0, COLS - 1) && n(o.r, 0, ROWS - 1) && (o.l === undefined || n(o.l, 1, inf ? 999 : o.t === 'lance' ? 4 : 3)) && (o.h === undefined || n(o.h, 0, PH)) && fits(o.t, o.c, o.r) && !u.has(o.c + ',' + o.r) && !!u.add(o.c + ',' + o.r));
  };
  return !!s && n(s.wave, 1, inf ? 99999 : WV.total) && n(s.lives, 1, WV.lives) && n(s.gold, 0, 99999) && n(s.popped, 0, 99999) && ts(s.towers)
    && (s.phase === 'placement' || (s.phase === 'wave' && !!s.base && n(s.base.lives, 1, WV.lives) && n(s.base.gold, 0, 99999) && n(s.base.popped, 0, 99999) && ts(s.base.towers)));
}
function restore(s) {
  newGame();
  speed = [1, 2, 4, 8].includes(s.speed) ? s.speed : 1;
  INF = s.inf === true;
  const src = s.phase === 'wave' ? s.base : s;
  G = { wave: s.wave, lives: src.lives, gold: src.gold, popped: src.popped, hc: src.hc || 0 };
  for (const o of src.towers) addT(o.t, o.c, o.r, o.l || 1, -1, o.h);
  if (s.phase === 'wave') startWave();
}

function pop(b, n = 1) {
  if (b.dead) return;
  if (n > 0 && b.mk > t) n *= 2;
  b.hp -= n;
  if (b.hp > 0) return;
  b.dead = true; G.popped++; G.gold++;
  for (const o of tw) if (o.t === 'prime' && !(Math.hypot(b.x - o.x, b.y - o.y) > st(o).rad * CELL)) G.gold++;
  fx.push({ x: b.x, y: b.y, t0: t, ty: b.ty });
  persist();
}
function lanceLine(p) {
  const [bx, by] = pos(Math.max(0, p.tg.d - .05)), a = Math.atan2(by - p.tg.y, bx - p.tg.x), L = p.len * CELL, ux = Math.cos(a), uy = Math.sin(a), x0 = p.tg.x, y0 = p.tg.y;
  for (const b of bal) {
    if (b.dead || b === p.tg) continue;
    const dx = b.x - x0, dy = b.y - y0, u = dx * ux + dy * uy;
    if (u >= 0 && u <= L && Math.abs(dx * uy - dy * ux) <= 12) pop(b, 1);
  }
  fx.push({ k: 'ln', id: nid++, x: x0, y: y0, a, l: L, t0: t });
}
function step(dt) {
  t += dt;
  fx = fx.filter(e => t - e.t0 < 320);
  if (phase === 'placement') { cd -= dt; if (cd <= 0) startWave(); return; }
  const W = cfg(G.wave);
  while (spawned < deck.length && t >= nextSp) { { const ty = WV.types[deck[spawned]] ? deck[spawned] : 'r', H = WV.types[ty]; bal.push({ id: nid++, d: 0, cell: -1, sl: 0, ss: 0, sp: H.spd || 1, ng: !!H.nogel, c0: -1, hit: new Set(), sn: new Set(), mk: 0, x: 0, y: 0, ty, hp: H.hp, max: H.hp, nh: H.heal ? t + H.heal : 0, fl: 0 }); } spawned++; nextSp += W.gap; }
  for (const b of bal) {
    if (b.dead) continue;
    const c0 = b.cell;
    b.d += W.speed * b.sp * (b.sl > t ? 1 - b.ss : 1) * dt / 1000;
    [b.x, b.y] = pos(b.d);
    const ce = Math.round(b.d) - 1;
    b.c0 = c0; b.cell = ce;
    if (b.d >= EP.length - 1) { b.dead = true; G.lives = Math.max(0, G.lives - Math.ceil(b.hp)); persist(); }
  }
  for (const o of tw) {
    if (o.t !== 'piques' || o.h <= 0) continue;
    const dm = st(o).dmg, lo = (b) => Math.max(0, b.c0), hi = (b) => Math.min(PL, b.cell);
    for (const b of bal) {
      if (b.dead || b.ty === 'a' || b.hit.has(o.id)) continue;
      let h = false;
      for (let i = lo(b); i <= hi(b); i++) if (o.pis.includes(i)) { h = true; break; }
      if (h) { b.hit.add(o.id); pop(b, dm); if (--o.h <= 0) break; }
    }
  }
  for (const b of bal) {
    if (b.dead || !b.nh) continue;
    const H = WV.types[b.ty];
    while (t >= b.nh) {
      b.nh += H.heal;
      for (const o of bal) if (o !== b && !o.dead && o.hp < o.max && !sealed(o)) { o.hp = Math.min(o.max, o.hp + 1); o.fl = performance.now() + 500; }
    }
  }
  for (const o of tw) {
    if (o.t !== 'poison') continue;
    const S = st(o), R = S.rad * CELL;
    while (t >= o.cd) {
      o.cd += S.cd;
      for (const b of bal) if (!b.dead && !(Math.hypot(b.x - o.x, b.y - o.y) > R)) pop(b, S.dmg);
    }
  }
  for (const o of tw) {
    if (o.t === 'piques' || Z(o.t) || t < o.cd) continue;
    const T = TW[o.t], S = st(o), R = rngOf(o);
    let best = null;
    for (const b of bal) {
      if (b.dead || Math.hypot(b.x - o.x, b.y - o.y) > R) continue;
      if (!best || b.d > best.d) best = b;
    }
    if (!best) continue;
    o.cd = t + (S.cd || 0);
    o.ang = Math.atan2(best.y - o.y, best.x - o.x);
    if (o.t === 'marque') { best.mk = t + S.dur; continue; }
    if (o.t === 'pompe') {
      const sp = T.spread * Math.PI / 180 / (S.n - 1);
      for (let k = 0; k < S.n; k++) prj.push({ k: 'dart', x: o.x, y: o.y, a: o.ang + (k - (S.n - 1) / 2) * sp, v: S.sp, left: R + 24 });
    } else prj.push({ k: o.t === 'gel' ? 'drop' : o.t === 'lance' ? 'lance' : 'dart', x: o.x, y: o.y, a: o.ang, v: S.sp, tg: best, dmg: S.dmg, sl: S.sl, ms: S.ms, big: o.t === 'sniper', sid: o.t === 'sniper' ? o.id : 0, ox: o.x, oy: o.y, len: S.len });
  }
  for (const p of prj) {
    const s = p.v * dt / 1000;
    if (p.tg) {
      if (p.tg.dead) { p.dead = true; continue; }
      const dx = p.tg.x - p.x, dy = p.tg.y - p.y, dd = Math.hypot(dx, dy);
      p.a = Math.atan2(dy, dx);
      if (dd <= s + 8) { p.dead = true; if (p.dmg) { let d = p.dmg; if (p.sid) { d = p.tg.sn.has(p.sid) ? 1 : p.dmg + 1; p.tg.sn.add(p.sid); } pop(p.tg, d); if (p.k === 'lance') lanceLine(p); } else if (!p.tg.ng) { if (p.tg.sl <= t || p.sl >= p.tg.ss) p.tg.ss = p.sl; p.tg.sl = Math.max(p.tg.sl, t + p.ms); } }
      else { p.x += dx / dd * s; p.y += dy / dd * s; }
    } else {
      p.x += Math.cos(p.a) * s; p.y += Math.sin(p.a) * s; p.left -= s;
      const h = bal.find(b => !b.dead && Math.hypot(b.x - p.x, b.y - p.y) < 14);
      if (h) { p.dead = true; pop(h); } else if (p.left <= 0) p.dead = true;
    }
  }
  prj = prj.filter(p => !p.dead);
  bal = bal.filter(b => !b.dead);
  if (G.lives <= 0) return end(false);
  if (spawned >= deck.length && !bal.length) {
    if (G.wave >= WV.total && !INF) return end(true);
    if (INF && !MULTI) saveRec(MID, G.wave);
    G.wave++; phase = 'placement'; cd = WV.autoMs; prj = []; base = null; persist();
  }
}
function end(win) {
  if (MULTI) { endM(win); pub(true); return; }
  ended = true; clear();
  let add = '';
  if (win) {
    const i = midx(), nn = Math.min(MP.maps.length, i + 2);
    if (nn > loadNext() && MP.maps[i + 1]) { saveNext(nn); add = `\n${UNL[i + 1]}`; }
  }
  $('endInfBtn').hidden = !win; $('endNextBtn').hidden = !(win && MP.maps[midx() + 1]); $('endNewBtn').hidden = win;
  $('endTitle').textContent = win ? 'Victoire !' : 'Défaite';
  $('endTitle').classList.toggle('bad', !win);
  $('endInfo').textContent = win
    ? `Vies restantes : ${G.lives}\nBallons éclatés : ${G.popped}\nOr restant : ${G.gold}${add}`
    : `Vague atteinte : ${INF ? G.wave : G.wave + '/' + WV.total}\nBallons éclatés : ${G.popped}${INF ? `\nRecord infini : ${loadRec()[MID] || 0}` : ''}`;
  open('endOverlay');
}

const towerSvg = o => {
  const body = o.t === 'piques'
    ? `<use href="#t-piques"/>`
    : `<use href="#base"/>` + (o.t === 'gel' || o.t === 'marque' || Z(o.t) ? `<use href="#t-${o.t}"/>` : `<g transform="rotate(${f1(o.ang * 57.2958)})"><use href="#t-${o.t}"/></g>`);
  const pq = o.t === 'piques' ? `<g class="pq"><rect class="pq-t" x="-18" y="-31" width="36" height="3" rx="1.5"/><rect class="pq-f" x="-18" y="-31" width="${f1(36 * Math.max(0, o.h) / PH)}" height="3" rx="1.5"/></g>` : '';
  const mk = o.l > 1 ? `<g pointer-events="none"><circle cx="19" cy="-19" r="8" fill="#e0c48a" stroke="#16191c" stroke-width="1.5"/><text x="19" y="-19" text-anchor="middle" dominant-baseline="central" font-family="Fredoka,Nunito,system-ui,sans-serif" font-size="11" font-weight="700" fill="#101612">${o.l}</text></g>` : '';
  const ow = MULTI && o.s >= 0 ? `<circle cx="-19" cy="-19" r="6" fill="${COL[o.s % 8]}" stroke="${o.s === me ? '#e0c48a' : '#16191c'}" stroke-width="2" pointer-events="none"/>` : '';
  return `<g transform="translate(${o.x} ${o.y})">${o.t === 'piques' && o.h <= 0 ? `<g opacity=".5" style="filter:grayscale(1)">${body}</g>` : body}${pq}${mk}${ow}</g>`;
};
const fxSvg = e => {
  const a = (t - e.t0) / 320;
  if (a >= 1) return '';
  if (e.k === 'ln') return `<line x1="${f1(e.x)}" y1="${f1(e.y)}" x2="${f1(e.x + Math.cos(e.a) * e.l)}" y2="${f1(e.y + Math.sin(e.a) * e.l)}" stroke="#d0d7de" stroke-width="2" stroke-linecap="round" opacity="${f1(1 - a)}"/>`;
  let s = `<use href="#${sym(e.ty)}" transform="translate(${f1(e.x)} ${f1(e.y)}) scale(${f1(1.25 * (1 + a * .7))})" opacity="${f1(1 - a)}"/>`;
  for (let k = 0; k < 6; k++) {
    const an = k * Math.PI / 3 + .3;
    s += `<path d="M0 0L6-2.5 2.5 3.5Z" fill="${WV.types[e.ty].col}" opacity="${f1(1 - a)}" transform="translate(${f1(e.x + Math.cos(an) * a * 32)} ${f1(e.y + Math.sin(an) * a * 32)}) rotate(${f1(k * 60 + a * 160)})"/>`;
  }
  return s;
};
function draw() {
  gTow.innerHTML = tw.map(towerSvg).join('');
  const now = performance.now();
  gBal.innerHTML = bal.map(b => `<g transform="translate(${f1(b.x)} ${f1(b.y)})">${b.mk > t ? `<g pointer-events="none" fill="none" stroke="#e8eef8"><circle r="19" stroke-width="1.5"/><circle r="${f1(22 + 3 * Math.sin(now / 140))}" stroke-width="1" opacity="${f1(.55 + .35 * Math.sin(now / 140))}"/><path d="M0-27V-21M0 21V27M-27 0H-21M21 0H27" stroke-width="2" stroke-linecap="round" transform="rotate(${f1(now / 12 % 360)})"/></g><circle r="15" fill="#e8eef8" opacity="${f1(.16 + .08 * Math.sin(now / 140))}" pointer-events="none"/>` : ''}<g transform="scale(1.25)">${b.ty === 'v' ? `<circle r="26" fill="url(#gGl)" opacity="${f1(.35 + .2 * Math.sin(now / 350))}"/>` : ''}<use href="#${sym(b.ty)}"/>${b.sl > t ? '<use href="#ice"/>' : ''}</g><g class="hb"><rect class="hb-t" x="-14" y="-30" width="28" height="4" rx="2"/><rect class="hb-f${b.fl > now ? ' heal' : ''}" x="-14" y="-30" width="${f1(28 * b.hp / b.max)}" height="4" rx="2"/></g></g>`).join('');
  gPrj.innerHTML = prj.map(p => `<use href="#${p.k}" transform="translate(${f1(p.x)} ${f1(p.y)}) rotate(${f1(p.a * 57.2958)}) scale(${p.big ? 1.4 : 1})"/>`).join('');
  gFx.innerHTML = fx.map(fxSvg).join('');
  const key = sel ? sel + ':' + tw.map(o => o.id).join(',') : '';
  if (key !== gk) {
    gk = key;
    if (!sel) gGrid.innerHTML = '';
    else {
      let d = '', r = '';
      for (let i = 0; i <= COLS; i++) d += `M${i * CELL} 0V${ROWS * CELL}`;
      for (let j = 0; j <= ROWS; j++) d += `M0 ${j * CELL}H${COLS * CELL}`;
      for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) if (legal(sel, i, j)) r += `<rect x="${i * CELL + 3}" y="${j * CELL + 3}" width="${CELL - 6}" height="${CELL - 6}" rx="8" fill="rgba(224,196,138,.16)" stroke="rgba(224,196,138,.35)"/>`;
      gGrid.innerHTML = `<path d="${d}" fill="none" stroke="rgba(243,239,230,.14)" stroke-width="1"/>${r}`;
    }
  }
  const o = tw.find(x => x.id === selT);
  const rc = (x, y, rad, s) => `<circle pointer-events="none" cx="${x}" cy="${y}" r="${rad}" fill="rgba(224,196,138,${s ? .16 : .06})" stroke="rgba(160,128,70,${s ? .95 : .4})" stroke-width="${s ? 2.5 : 1.5}"/>`;
  const r2 = (x, y, rad, s) => `<circle pointer-events="none" cx="${x}" cy="${y}" r="${rad}" fill="none" stroke="rgba(160,128,70,${s ? .95 : .4})" stroke-width="${s ? 2.5 : 1.5}" stroke-dasharray="7 6"/>`;
  const zc = (x, y, rad, k, s) => `<circle pointer-events="none" cx="${x}" cy="${y}" r="${rad}" fill="${ZC[k][0]}" fill-opacity="${ZC[k][1]}" stroke="${ZC[k][2]}" stroke-width="${s ? 3 : 1.5}"/>`;
  let h = tw.filter(x => Z(x.t)).map(x => zc(x.x, x.y, st(x).rad * CELL, x.t, x.id === selT)).join('') + tw.filter(x => x.t !== 'piques' && !Z(x.t) && x.id !== selT).map(x => rc(x.x, x.y, rngOf(x), 0)).join('') + tw.filter(x => x.t === 'lance').map(x => r2(x.x, x.y, rngOf(x) + st(x).len * CELL, x.id === selT)).join('');
  if (o && !Z(o.t)) h += o.t === 'piques'
    ? `<rect pointer-events="none" x="${o.c * CELL + 2}" y="${o.r * CELL + 2}" width="${CELL - 4}" height="${CELL - 4}" rx="10" fill="rgba(224,196,138,.12)" stroke="#e0c48a" stroke-width="2"/>`
    : rc(o.x, o.y, rngOf(o), 1);
  if (sel && ghost && legal(sel, ghost.c, ghost.r)) {
    const x = cx(ghost.c), y = cx(ghost.r);
    h += (sel === 'piques' ? '' : Z(sel) ? zc(x, y, TW[sel].range * CELL, sel, 1) : rc(x, y, TW[sel].range * CELL, 1)) + (sel === 'lance' ? r2(x, y, (TW.lance.range + TW.lance.len) * CELL, 1) : '') + `<g pointer-events="none" opacity=".6" transform="translate(${x} ${y})">${sel === 'piques' ? '<use href="#t-piques"/>' : `<use href="#base"/><use href="#t-${sel}"/>`}</g>`;
  }
  gRng.innerHTML = h;
}
const setT = (id, v) => { const e = $(id); v = String(v); if (e.textContent !== v) e.textContent = v; };
function sync() {
  if (sel && (lk(sel) || G.gold < PX(sel))) sel = null;
  setT('tn', INF ? `${G.wave} · ∞` : `${G.wave} / ${WV.total}`); const lv = `${G.lives} vie${G.lives > 1 ? 's' : ''}`; setT('sL', lv); setT('hL', lv); setT('sG', `${G.gold} pièce${G.gold > 1 ? 's' : ''}`);
  $('burger').classList.toggle('on', !!sel);
  for (const b of spdBtns) { const on = +b.dataset.s === speed; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); b.disabled = MULTI && !host; }
  $('restartBtn').hidden = MULTI && !host;
  for (const b of shopBtns) { const k = b.dataset.t; b.disabled = lk(k) || G.gold < PX(k); b.classList.toggle('on', sel === k); }
  const o = tw.find(x => x.id === selT);
  $('acts').hidden = !o;
  $('sellBtn').disabled = !o || (MULTI && o.s !== me) || (!!o && o.t === 'piques' && o.h <= 0); setT('sellBtn', o ? `Vendre +${sellVal(o)}` : 'Vendre');
  const uc = o && o.l < capOf(o) ? upCost(o) : 0;
  $('upBtn').disabled = !o || o.l >= capOf(o) || G.gold < uc; setT('upBtn', !o ? 'Améliorer' : o.l >= capOf(o) ? 'Max' : `Améliorer −${uc}`);
  const rp = o && o.t === 'piques' ? rpC(o) : 0;
  $('repBtn').hidden = !o || o.t !== 'piques'; $('repBtn').disabled = rp <= 0 || G.gold < rp || ended; setT('repBtn', rp > 0 ? `Réparer −${rp}` : 'Réparer');
  $('waveBtn').disabled = phase !== 'placement';
  tipSync();
  setT('info', performance.now() < msgUntil ? msg : MULTI && o && seats[o.s] ? `${TW[o.t].name} de ${seats[o.s].n}` : phase === 'placement' ? `Vague ${G.wave} · départ dans ${Math.max(0, Math.ceil(cd / 1000))} s` : `Vague ${G.wave} en cours`);
}

const TXT = {
  dard: 'Tire un dard guidé sur le ballon le plus avancé à portée. Le dard inflige ses dégâts au ballon touché.',
  pompe: 'Tire plusieurs plombs en éventail vers le ballon le plus avancé. Chaque plomb blesse le premier ballon qu’il croise. Portée courte.',
  gel: 'Lance une goutte sur le ballon le plus avancé à portée. Elle ralentit le ballon pendant un temps, sans le blesser. Sans effet sur les ballons gris.',
  sniper: 'Tire de très loin sur le ballon le plus avancé. Le tir est rapide et suit sa cible, mais la recharge est longue. Le premier tir sur un ballon retire 1 de plus.',
  piques: 'Se pose sur le chemin. Blesse chaque ballon qui passe dessus, une seule fois par case, sans délai.',
  sceau: 'Se pose à côté du chemin. Aucun ballon dans sa zone ne se soigne. Ne tire pas, ne blesse pas, ne ralentit pas. Deux sceaux ne se cumulent pas.',
  poison: 'Se pose à côté du chemin. À chaque coup, retire des points à chaque ballon dont le centre est dans sa zone. Deux poisons se cumulent.',
  marque: 'Se pose à côté du chemin. Marque le ballon le plus avancé à portée pendant sa durée : chaque coup qui retire des points en retire le double. Deux marques ne se cumulent pas.',
  lance: 'Tire comme le dard sur le ballon le plus avancé. Derrière le premier ballon touché, un trait droit retire 1 à chaque ballon qu’il croise. Un virage le rate.',
  prime: 'Se pose à côté du chemin. Ne retire rien, ne ralentit pas, ne tire pas. Chaque ballon qui éclate avec son centre dans sa zone rapporte 1 pièce de plus. Les zones se cumulent.'
};
const fmt = v => String(+v.toFixed(2)).replace('.', ',');
const stats = (k, l) => {
  const T = TW[k], S = st({ t: k, l }), r = [];
  if (T.zone) r.push(['Rayon', S.rad, 8, 'cases']); else if (k === 'marque') { r.push(['Portée', S.rad, 8, 'cases']); r.push(['Durée de la marque', S.dur / 1000, 8, 's']); } else if (T.range) r.push(['Portée', T.range, 5, 'cases']);
  if (k === 'piques' || T.damage > 0) r.push([k === 'pompe' ? 'Dégâts par plomb' : k === 'poison' ? 'Dégâts par coup' : k === 'sniper' ? 'Premier coup' : k === 'lance' ? 'Premier ballon' : 'Dégâts', k === 'sniper' ? S.dmg + 1 : S.dmg, k === 'sniper' ? 4 : 3, 'pts']);
  if (k === 'sniper') r.push(['Coups suivants', 1, 4, 'pts']);
  if (k === 'lance') r.push(['Trait', S.len, 8, 'cases']);
  if (k === 'pompe') { r.push(['Plombs', S.n, 6, 'plombs']); r.push(['Dispersion', T.spread, 60, '°']); }
  if (k === 'gel') { r.push(['Ralentissement', S.sl * 100, 100, '%']); r.push(['Durée', S.ms / 1000, 3, 's']); }
  if (k !== 'piques' && T.cooldown) r.push(['Recharge', S.cd / 1000, 3, 's', 1]);
  if (T.speed) r.push(['Vitesse du tir', S.sp / CELL, 20, 'cases/s']);
  return r;
};
const fill = x => Math.max(.04, Math.min(1, x[4] ? (x[2] - x[1]) / x[2] : x[1] / x[2]));
let tk = '';
function tipSync() {
  const o = tw.find(x => x.id === selT), k = sel || (o && o.t), l = sel ? 1 : o ? o.l : 0, up = !sel && !!o && l < capOf(o), key = k ? k + l + (sel ? 's' : '') : '';
  if (key === tk) return;
  tk = key;
  const e = $('tip'); e.hidden = !k;
  if (!k) return;
  const a = stats(k, l), b = up ? stats(k, l + 1) : null;
  e.innerHTML = `<b class="tip-n">${TW[k].name}${sel ? '' : ' · niv. ' + l + (l >= capOf(o) ? ' (max)' : '')}</b><p class="tip-d">${TXT[k]}</p>` + a.map((x, i) => {
    const y = b && b[i], f = fill(x), n = y ? fill(y) : f, ch = !!y && y[1] !== x[1];
    return `<div class="tr"><div class="tl"><span>${x[0]}</span><span class="tv">${fmt(x[1])} ${x[3]}${ch ? `<em> → ${fmt(y[1])} ${y[3]}</em>` : ''}</span></div><div class="tb"><i style="width:${f * 100}%"></i>${ch && n > f ? `<i class="up" style="left:${f * 100}%;width:${(n - f) * 100}%"></i>` : ''}</div></div>`;
  }).join('');
}
const anyOpen = () => !!document.querySelector('.cq-overlay.open');
const running = () => !document.hidden && !ended && (MULTI || !anyOpen());
function kick() {
  cancelAnimationFrame(raf); raf = 0; last = 0;
  if (running()) raf = requestAnimationFrame(frame);
}
function frame(ts) {
  raf = 0;
  if (!running()) return;
  const dt = last ? Math.min(50, ts - last) : 0;
  last = ts;
  if (!MULTI || ready) {
    let rem = dt * speed;
    while (rem > 0 && !ended) { const s = Math.min(50, rem); if (MULTI && !host) cstep(s); else step(s); rem -= s; }
    if (MULTI && host) pub();
  }
  draw(); sync();
  if (running()) raf = requestAnimationFrame(frame);
}
function open(id, v = true) { $(id).classList.toggle('open', v); kick(); }

const leave = () => { const fin = ended; ended = true; if (MULTI) return quit(fin); clear(); location.href = 'index.html'; };
function restart() {
  if (MULTI) { if (host) { open('pauseOverlay', false); launch(MID); } return; }
  clear(); newGame();
  for (const i of ['pauseOverlay', 'endOverlay']) $(i).classList.remove('open');
  persist(); sync(); draw(); kick();
}

const A = v => Array.isArray(v) ? v : (v && typeof v === 'object' ? Object.values(v) : []);
const upd = u => { try { return Promise.resolve(N.F.fb.updateRoom(N.gameIdOf(RM), u)).catch(() => { }); } catch { return Promise.resolve(); } };
const rng = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let z = Math.imul(a ^ a >>> 15, 1 | a); z = z + Math.imul(z ^ z >>> 7, 61 | z) ^ z; return ((z ^ z >>> 14) >>> 0) / 4294967296; };
const deckM = n => {
  const w = Math.min(n, WV.total), q = n > WV.total ? X + n - WV.total : X, o = [];
  RND = rng(SEED + w * 7919); const L = mix(w); RND = Math.random;
  for (let i = 0; i < q; i++) o.push(...L);
  return o;
};
const nxOf = i => +room?.players?.[seats[i]?.u]?.nx || 1;
const say = (i, m) => { mm = [++mk, i, m]; if (i === me) note(m); };
function exec(i, a) {
  if (ended || !a) return;
  if (a.t === 'w') { if (phase === 'placement') startWave(); return; }
  if (a.t === 'p') {
    const k = a.k;
    if (!KEYS.includes(k) || !Number.isInteger(a.c) || !Number.isInteger(a.r) || (TW[k].min || 0) > nxOf(i) - 1) return;
    if (!legal(k, a.c, a.r)) return say(i, occ(a.c, a.r) ? 'Case occupée' : 'Case invalide');
    if (G.gold < PX(k)) return say(i, 'Pièces insuffisantes');
    G.gold -= PX(k); addT(k, a.c, a.r, 1, i);
    return;
  }
  const o = tw.find(x => x.id === a.id);
  if (!o) return;
  if (a.t === 's') { if (o.s === i && !(o.t === 'piques' && o.h <= 0)) { G.gold += sellVal(o); tw = tw.filter(x => x !== o); } }
  else if (a.t === 'u' && o.l < capOf(o)) { const c = upCost(o); if (G.gold < c) return say(i, 'Pièces insuffisantes'); G.gold -= c; o.l++; }
  else if (a.t === 'r' && o.t === 'piques' && o.h < PH) { const c = rpC(o); if (G.gold < c) return say(i, 'Pièces insuffisantes'); G.gold -= c; o.h = PH; }
}
function act(t, a) {
  const m = { t, ...a };
  if (host) { exec(me, m); pub(true); } else upd({ [`acts/${N.F.uid}/a${++aN}`]: m });
}
const snapshot = () => ({
  g: GID, m: MID, x: X, sd: SEED, w: G.wave, lv: G.lives, gd: G.gold, pp: G.popped, ph: phase === 'wave' ? 1 : 0, sp: speed, i: INF ? 1 : 0, cd: Math.round(cd), e: ended ? (WON ? 1 : 2) : 0, sn: spawned, ns: Math.round(nextSp - t), ms: mm,
  tw: tw.map(o => [o.id, KEYS.indexOf(o.t), o.c, o.r, o.l, o.s, o.h]),
  b: bal.map(b => [b.id, BK.indexOf(b.ty), +b.hp.toFixed(2), +b.d.toFixed(3), Math.max(0, Math.round(b.sl - t)), +b.ss.toFixed(2), b.nh ? Math.max(0, Math.round(b.nh - t)) : 0, Math.max(0, Math.round((b.mk || 0) - t))]),
  ln: fx.filter(e => e.k === 'ln').map(e => [e.id, Math.round(e.x), Math.round(e.y), Math.round(e.a * 1000), Math.round(e.l), Math.round(Math.max(0, 320 - (t - e.t0)))]),
  p: prj.map(p => [p.id || (p.id = nid++), p.k === 'drop' ? 1 : p.k === 'lance' ? 2 : 0, Math.round(p.x), Math.round(p.y), Math.round(p.a * 1000), Math.round(p.v), p.tg ? p.tg.id : 0, p.big ? 1 : 0, Math.round(p.left || 0)])
});
function pub(force, ex) {
  const n = performance.now();
  if (!force && n - lastPub < (phase === 'wave' ? 140 : 700)) return;
  lastPub = n;
  upd({ ...ex, live: { k: ++liveK, j: JSON.stringify(snapshot()) } });
}
function hostInit(mid, ex) {
  X = seats.length; GID++; SEED = Math.random() * 2147483647 | 0; setMap(mapOf(mid) ? mapOf(mid).id : 'serpent');
  newGame(); shopPx(); ready = true; WON = false;
  $('mPick').hidden = true; open('waitOverlay', false); open('mEndOverlay', false); kick();
  pub(true, ex);
}
function launch(mid) {
  const d = room;
  if (!d || !host) return;
  const ps = N.order(d), keep = ps.filter(([u, p]) => u === N.F.uid || N.isPresent(p)).map(x => x[0]).sort((a, b) => (b === N.F.uid) - (a === N.F.uid)).slice(0, d.maxPlayers || 8);
  const ex = { mapId: mid, seats: keep.map(u => ({ u, n: d.players[u].name || 'Joueur' })) };
  ps.forEach(([x]) => { if (!keep.includes(x)) ex[`players/${x}`] = null; });
  seats = keep.map(u => ({ u, n: d.players[u].name || 'Joueur' })); lastSeats = JSON.stringify(seats); me = 0;
  hostInit(mid, ex);
}
function restoreHost(s) {
  const m = mapOf(s.m) ? s.m : 'serpent';
  if (m !== MID) setMap(m);
  X = s.x; GID = s.g; SEED = s.sd; INF = !!s.i; speed = s.sp; t = 0; shopPx(); reset();
  G = { wave: s.w, lives: s.lv, gold: s.gd, popped: s.pp, hc: 0 };
  phase = s.ph ? 'wave' : 'placement'; cd = s.cd; sel = selT = null; fx = [];
  tw = s.tw.map(([id, ki, c, r, l, o, h]) => mkT(KEYS[ki], c, r, l, o, id, h));
  nid = Math.max(nid, 0, ...s.tw.map(a => a[0]), ...s.b.map(a => a[0])) + 1;
  spawned = s.sn; nextSp = t + s.ns; deck = s.ph ? deckM(G.wave) : null; mk = Math.max(mk, lastMsg, s.ms ? s.ms[0] : 0);
  for (const [id, ti, hp, d, sl, ss, nh, mkr] of s.b) {
    const ty = BK[ti], H = WV.types[ty], ce = Math.round(d) - 1, b = { id, d, cell: ce, sl: t + sl, ss, sp: H.spd || 1, ng: !!H.nogel, c0: ce, hit: new Set(tw.filter(o => o.pis && o.pis.includes(ce)).map(o => o.id)), sn: new Set(), mk: mkr ? t + mkr : 0, x: 0, y: 0, ty, hp, max: H.hp, nh: nh ? t + nh : 0, fl: 0 };
    [b.x, b.y] = pos(d); bal.push(b);
  }
  ended = !!s.e; WON = s.e === 1; ready = true;
  open('waitOverlay', false);
  if (ended) endM(WON); else { open('mEndOverlay', false); kick(); }
}
function fresh(s) {
  GID = s.g;
  if (s.m !== MID && mapOf(s.m)) setMap(s.m);
  X = s.x; shopPx(); tw = []; bal = []; prj = []; fx = []; sel = selT = null; INF = false;
  if (ended) { ended = false; open('mEndOverlay', false); }
  $('mPick').hidden = true;
}
function applySnap(s) {
  if (s.g !== GID || s.m !== MID) fresh(s);
  X = s.x; G.wave = s.w; G.lives = s.lv; G.gold = s.gd; G.popped = s.pp; phase = s.ph ? 'wave' : 'placement'; speed = s.sp; INF = !!s.i; cd = s.cd;
  const ot = new Map(tw.map(o => [o.id, o]));
  tw = s.tw.map(([id, ki, c, r, l, o, h]) => { const x = ot.get(id) || mkT(KEYS[ki], c, r, l, o, id, h); x.l = l; x.s = o; if (x.t === 'piques') x.h = Number.isInteger(h) && h >= 0 && h <= PH ? h : PH; return x; });
  if (selT && !tw.some(x => x.id === selT)) selT = null;
  const ob = new Map(bal.map(b => [b.id, b])), ids = new Set(), nb = [], now = performance.now();
  for (const [id, ti, hp, d, sl, ss, nh, mkr] of s.b) {
    const ty = BK[ti], H = WV.types[ty]; let b = ob.get(id);
    if (!b) b = { id, d, sl: 0, ss: 0, sp: H.spd || 1, x: 0, y: 0, ty, hp, max: H.hp, fl: 0, mk: 0 };
    else { if (hp > b.hp) b.fl = now + 500; b.d = Math.abs(d - b.d) > .4 ? d : b.d + (d - b.d) * .5; }
    b.hp = hp; b.sl = t + sl; b.ss = ss; b.mk = t + (mkr || 0); [b.x, b.y] = pos(b.d); ids.add(id); nb.push(b);
  }
  for (const b of ob.values()) if (!ids.has(b.id) && b.d < EP.length - 1.5) fx.push({ x: b.x, y: b.y, t0: t, ty: b.ty });
  bal = nb;
  for (const [id, x, y, a, l, rem] of s.ln || []) if (!lnSeen.has(id)) { lnSeen.add(id); fx.push({ k: 'ln', id, x, y, a: a / 1000, l, t0: t - (320 - rem) }); }
  const op = new Map(prj.map(p => [p.id, p]));
  prj = s.p.map(([id, dr, x, y, a, v, tg, big, left]) => {
    let p = op.get(id);
    if (!p) p = { id, k: dr === 1 ? 'drop' : dr === 2 ? 'lance' : 'dart', x, y, a: a / 1000, big: !!big, left };
    else { p.x += (x - p.x) * .5; p.y += (y - p.y) * .5; }
    p.v = v; p.tid = tg; if (!tg) p.a = a / 1000;
    return p;
  });
  if (s.ms && s.ms[0] > lastMsg) { lastMsg = s.ms[0]; if (s.ms[1] === me) note(s.ms[2]); }
  if (!ready) { ready = true; open('waitOverlay', false); kick(); }
  if (s.e) { if (!ended) endM(s.e === 1); }
  else if (ended) { ended = false; open('mEndOverlay', false); kick(); }
}
function cstep(dt) {
  t += dt; fx = fx.filter(e => t - e.t0 < 320);
  if (phase === 'placement') { cd = Math.max(0, cd - dt); return; }
  const W = cfg(G.wave);
  for (const b of bal) { b.d += W.speed * b.sp * (b.sl > t ? 1 - b.ss : 1) * dt / 1000; [b.x, b.y] = pos(b.d); }
  bal = bal.filter(b => b.d < EP.length - 1);
  for (const o of tw) {
    if (o.t === 'piques' || Z(o.t)) continue;
    const R = rngOf(o); let best = null;
    for (const b of bal) { if (Math.hypot(b.x - o.x, b.y - o.y) > R) continue; if (!best || b.d > best.d) best = b; }
    if (best) o.ang = Math.atan2(best.y - o.y, best.x - o.x);
  }
  for (const p of prj) {
    const s = p.v * dt / 1000;
    if (p.tid) {
      const g = bal.find(b => b.id === p.tid);
      if (!g) { p.dead = true; continue; }
      const dx = g.x - p.x, dy = g.y - p.y, dd = Math.hypot(dx, dy);
      p.a = Math.atan2(dy, dx);
      if (dd <= s + 8) p.dead = true; else { p.x += dx / dd * s; p.y += dy / dd * s; }
    } else {
      p.x += Math.cos(p.a) * s; p.y += Math.sin(p.a) * s; p.left -= s;
      if (p.left <= 0 || bal.some(b => Math.hypot(b.x - p.x, b.y - p.y) < 14)) p.dead = true;
    }
  }
  prj = prj.filter(p => !p.dead);
}
function endM(win) {
  ended = true; WON = win; let add = '';
  if (win) {
    const i = midx(), nn = Math.min(MP.maps.length, i + 2);
    if (nn > loadNext() && MP.maps[i + 1]) { saveNext(nn); add = `\n${UNL[i + 1]}`; }
  }
  upd({ [`players/${N.F.uid}/nx`]: loadNext() });
  $('mTitle').textContent = win ? 'Victoire !' : 'Défaite';
  $('mTitle').classList.toggle('bad', !win);
  $('mInfo').textContent = win
    ? `Vies restantes : ${G.lives}\nBallons éclatés : ${G.popped}\nOr restant : ${G.gold}${add}`
    : `Vague atteinte : ${INF ? G.wave : G.wave + '/' + WV.total}\nBallons éclatés : ${G.popped}`;
  endBtns(); open('mEndOverlay');
}
function endBtns() {
  $('mInfBtn').hidden = !WON; $('mInfBtn').disabled = !host; $('mPickBtn').disabled = !host;
  $('mWait').textContent = host ? '' : 'En attente de l’auteur.';
  if (!host) $('mPick').hidden = true;
}
function buildPick() {
  const box = $('mPick'), nx = loadNext(); box.replaceChildren();
  MP.maps.forEach((mp, i) => {
    const lock = i >= nx, b = document.createElement('button'), sp = document.createElement('span');
    b.type = 'button'; b.className = 'mp-card' + (mp.id === MID ? ' active' : ''); b.disabled = lock;
    sp.textContent = lock ? 'Bloqué' : mp.name;
    b.innerHTML = `<svg viewBox="0 0 ${COLS * 10} ${ROWS * 10}" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="${mp.path.map(q => `${q[0] * 10 + 5},${q[1] * 10 + 5}`).join(' ')}"/></svg>`;
    b.prepend(sp); b.onclick = () => { if (host) launch(mp.id); };
    box.append(b);
  });
}
function bye(m) {
  N.clearSavedRoom(); if (unsub) unsub(); unsub = null; clearInterval(hbT);
  ready = false; ended = true; $('wTitle').textContent = m; open('waitOverlay');
}
async function quit(fin) {
  if (unsub) unsub(); unsub = null; clearInterval(hbT);
  if (N.F.uid) {
    try { await Promise.race([N.leaveRoom(RM, !fin), new Promise(r => setTimeout(r, 2500))]); } catch { }
    if (fin) N.clearSavedRoom();
  }
  location.href = 'index.html';
}
function onRoom(d) {
  if (!d) return bye('La room a été fermée.');
  if (!d.players || !d.players[N.F.uid]) return bye('Tu as quitté la room.');
  room = d;
  const sl = A(d.seats).map(x => ({ u: x.u, n: x.n })), key = JSON.stringify(sl);
  if (key !== lastSeats) { lastSeats = key; seats = sl; me = seats.findIndex(x => x.u === N.F.uid); }
  if (!seats.length) return;
  if (me < 0) return bye('Tu n’es pas dans cette partie.');
  if (d.players[N.F.uid].away) { if (!back) { back = true; upd({ [`players/${N.F.uid}/away`]: false, [`players/${N.F.uid}/lastSeen`]: N.ts() }); } } else back = false;
  const ih = N.hostOf(d) === N.F.uid;
  if (ih && !host) {
    host = true;
    let s = null;
    if (d.live) { try { s = JSON.parse(d.live.j); } catch { } }
    if (s) { liveK = d.live.k; restoreHost(s); } else hostInit(d.mapId);
    if (ended) endBtns();
  } else if (!ih && host) { host = false; liveKr = -1; if (ended) endBtns(); }
  if (host && ready) {
    const del = {}; let any = false;
    seats.forEach((st, i) => {
      const a = d.acts && d.acts[st.u];
      if (!a) return;
      for (const kk of Object.keys(a).sort((p, q) => +p.slice(1) - +q.slice(1))) {
        const n = +kk.slice(1);
        if (n > (done[st.u] || 0)) { done[st.u] = n; exec(i, a[kk]); any = true; }
        del[`acts/${st.u}/${kk}`] = null;
      }
    });
    if (any) pub(true);
    if (Object.keys(del).length) upd(del);
  }
  if (!host && d.live && d.live.k > liveKr) {
    liveKr = d.live.k;
    try { applySnap(JSON.parse(d.live.j)); } catch { }
  }
  if (!ready) { $('wTitle').textContent = 'En attente de l’auteur…'; open('waitOverlay'); }
}

const BN = { r: 'Rouge', b: 'Bleu', j: 'Jaune', p: 'Violet', v: 'Vert', o: 'Rose', g: 'Gris', a: 'Acier' };
const li = a => '<ul>' + a.map(x => `<li>${x}</li>`).join('') + '</ul>';
const blk = (svg, name, a) => `<section class="rl-b"><div class="rl-h">${svg}<h3>${name}</h3></div>${li(a)}</section>`;
const cardOf = i => `Carte ${i + 1} · ${MP.maps[i].name}`;
const pts = n => `${n} point${n > 1 ? 's' : ''}`;
const prog = (k, mx) => {
  const L = []; for (let l = 1; l <= mx; l++) L.push(stats(k, l));
  return L[0].filter(r => r[0] !== 'Dégâts par plomb').map(r => {
    const i = L[0].indexOf(r), v = L.map(a => a[i][1]);
    return `${r[0]} : ${v.every(x => x === v[0]) ? fmt(v[0]) : v.map(fmt).join(' → ')} ${r[3]}`;
  });
};
const TE = {
  dard: ['Tire un dard guidé sur le ballon le plus avancé à portée.', 'Le dard retire ses dégâts au ballon touché.'],
  pompe: ['Tire des plombs en éventail vers le ballon le plus avancé.', 'Chaque plomb retire 1 point au premier ballon qu’il croise.', 'Un plomb ne suit pas sa cible.'],
  gel: ['Lance une goutte guidée sur le ballon le plus avancé.', 'La goutte ralentit le ballon sans le blesser.'],
  sniper: ['Tire de loin sur le ballon le plus avancé.', 'Le tir suit sa cible.', 'Le premier tir de ce Sniper sur un ballon retire 1 de plus que ses dégâts.', 'Ses tirs suivants sur ce ballon retirent 1.'],
  piques: ['Touche chaque ballon qui passe dessus, une seule fois.', 'Chaque ballon touché use la pique d’un coup, quels que soient les dégâts.', `Elle tient ${PH} coups, puis reste au sol, grisée et inactive : on ne peut ni la vendre ni poser dessus, seulement la réparer.`, `<strong>Réparer</strong> remet les ${PH} coups.`, 'Réparer coûte 1 pièce pour deux coups manquants, arrondi vers le haut.', `Le bouton est fermé à ${PH} coups.`, 'Réparer ne change ni le niveau, ni la position, ni la vente.'],
  sceau: ['Aucun ballon dont le centre est dans sa zone ne se soigne.', 'Ne tire pas, ne blesse pas, ne ralentit pas.', 'Deux sceaux ne se cumulent pas.'],
  poison: ['À chaque coup, retire des points à chaque ballon dont le centre est dans sa zone.', 'Deux poisons se cumulent.'],
  marque: ['Marque le ballon le plus avancé à portée, pour la durée affichée.', 'La marque reste si le ballon sort de la portée.', 'Une nouvelle marque sur le même ballon relance la durée.', 'Un ballon marqué perd le double de points à chaque coup qui lui en retire.', 'Plusieurs marques ne se cumulent pas : les dégâts restent doublés, jamais triplés.', 'Une Pique perd toujours un seul coup.', 'Un anneau clair entoure le ballon marqué.', 'Elle n’a pas de recharge.', 'Elle ne blesse pas.'],
  lance: ['Tire sur le ballon le plus avancé, comme le Dard.', 'Le premier ballon touché perd les dégâts affichés.', 'Un trait droit part ensuite de ce ballon, dans l’axe du chemin, vers les ballons qui suivent.', 'Chaque autre ballon dont le centre est dans ce trait perd 1 point.', 'Le trait ne suit pas le chemin : un virage le rate.', 'Il s’arrête au bout de sa longueur.'],
  prime: ['Ne retire rien. Chaque ballon qui éclate avec son centre dans sa zone rapporte 1 pièce de plus par Prime ; les zones se cumulent ; un ballon qui sort ne rapporte rien.']
};
const RB = [
  () => li([
    `Ouvre la <strong>Boutique</strong> et choisis une tourelle.`,
    'Tape une case libre pour la poser.',
    'Les cases possibles s’affichent.',
    'La tourelle choisie reste choisie tant que tu as assez de pièces.',
    'Tape une tourelle posée pour la sélectionner.',
    'Ses caractéristiques s’affichent.',
    'Tape une case sans rien de choisi pour tout désélectionner.',
    'Tu peux poser, améliorer et vendre à tout moment, même pendant une vague.',
    `Tu commences avec ${WV.lives} vies et ${WV.gold * X} pièces.`,
    'Chaque ballon éclaté donne 1 pièce, quel que soit son type.',
    'Dard, Pompe, Gel, Sniper, Marque et Lance visent le ballon le plus avancé à portée.',
    '<strong>Vague suivante</strong> lance la vague.',
    `Sans appui, la vague part au bout de ${WV.autoMs / 1000} s.`,
    'Le même délai repart entre deux vagues.',
    'Vitesse : x1, x2, x4 ou x8.',
    '<strong>Pause</strong> ouvre le menu Pause : Reprendre, Recommencer, Menu.',
    'Échap ouvre aussi la pause.',
    'En solo, la partie s’arrête tant qu’une fenêtre est ouverte.',
    '<strong>Recommencer</strong> repart de zéro sur la même carte.',
    'En solo, <strong>Menu</strong> et la flèche en haut à gauche ramènent au menu et effacent la partie en cours.',
    'Si tu recharges la page, la partie reprend.',
    'Une vague en cours repart alors de son début.'
  ]),
  () => blk('', 'Tous les ballons', ['Une barre au-dessus de chaque ballon montre ses points de vie.']) + BK.map(ty => {
    const H = WV.types[ty], a = [`${pts(H.hp)} de vie.`];
    if (H.min) a.push(`Apparaît dès la ${cardOf(H.min)}.`);
    if (ty === 'v') a.push(`Toutes les ${fmt(H.heal / 1000)} s, il soigne de 1 point chaque autre ballon blessé.`);
    if (ty === 'o') a.push(`Il avance ${fmt(H.spd)} fois plus vite.`);
    if (ty === 'g') a.push('Il ignore le Gel.');
    if (ty === 'a') a.push('Il remplace des rouges, à partir de la vague 3, jusqu’à la moitié d’entre eux.', 'Les Piques ne le touchent pas.');
    return blk(`<svg viewBox="-20 -20 40 40" width="36" height="36" aria-hidden="true"><use href="#${sym(ty)}"/></svg>`, BN[ty], a);
  }).join(''),
  () => blk('', 'Toutes les tourelles', [
    '<strong>Améliorer</strong> monte la tourelle sélectionnée d’un niveau.',
    'Le niveau s’affiche sur la tourelle dès le niveau 2.',
    'Le niveau 2 coûte la moitié du prix de la tourelle, arrondie vers le bas.',
    'Le niveau 3 coûte le prix de la tourelle.',
    'Chaque niveau suivant coûte une fois le prix de plus.',
    'Niveau maximum : 3. La Lance monte jusqu’à 4.',
    '<strong>Vendre</strong> rend la moitié du prix de la tourelle et de ses améliorations, arrondie vers le bas.'
  ]) + KEYS.map(k => {
    const T = TW[k], mx = k === 'lance' ? 4 : 3, up = []; for (let n = 2; n <= mx; n++) up.push(lvP(k, n));
    const a = [`Prix : ${PX(k)} pièces.`, T.path ? 'Se pose sur le chemin, ni sur la case de départ ni sur celle de sortie.' : 'Se pose à côté du chemin.'];
    if (T.min) a.push(`Bloquée tant que la ${cardOf(T.min)} n’est pas débloquée. Ensuite, utilisable sur toutes les cartes.`);
    a.push(...TE[k], ...prog(k, mx), `Améliorer : ${up.join(', puis ')} pièces.`);
    return blk(`<svg viewBox="-30 -30 76 60" width="54" height="43" aria-hidden="true">${k === 'piques' ? '' : '<use href="#base"/>'}<use href="#t-${k}"/></svg>`, T.name, a);
  }).join(''),
  () => li([
    '<strong>Continuer en infini</strong> s’offre après la victoire sur la vague 12.',
    'Tu gardes tes tourelles, tes pièces et tes vies.',
    'Le numéro de vague continue, affiché avec ∞.',
    'Seule la défaite arrête la partie.',
    'Après la vague 12, chaque type de ballon de la vague 12 est multiplié par 1 + 0,25 par vague de plus, arrondi.',
    'En multijoueur, la vague 12 est jouée en plusieurs exemplaires : le nombre de joueurs plus le nombre de vagues après la 12.',
    'Le niveau maximum disparaît.',
    'Le prix du niveau n est (n − 2) fois le prix de la tourelle.',
    'Chaque niveau au-delà du 3 continue d’améliorer la tourelle.',
    'La recharge ne descend pas sous le quart de sa valeur de départ.',
    'Le ralentissement ne dépasse pas 90 %.',
    'En solo, le record de chaque carte est la dernière vague terminée.',
    'Le menu l’affiche, ainsi que l’écran de défaite.'
  ]),
  () => li([
    `Tu gagnes en terminant la vague ${WV.total} avec au moins une vie.`,
    'Tu perds quand tes vies tombent à 0.',
    'Un ballon qui atteint la sortie disparaît.',
    'Il retire une vie par point de vie restant, arrondi vers le haut.',
    'Victoire : vies restantes, ballons éclatés, or restant.',
    'Défaite : vague atteinte, ballons éclatés.',
    'Après une victoire : <strong>Continuer en infini</strong>, <strong>Jouer sur la prochaine map</strong> s’il y en a une, <strong>Menu</strong>.',
    'Après une défaite : <strong>Recommencer</strong>, <strong>Menu</strong>.',
    'Gagner une carte débloque la carte suivante.',
    `Ordre des cartes : ${MP.maps.map(m => m.name).join(', ')}.`,
    'L’écran de fin indique la carte débloquée.'
  ]),
  () => li([
    'Tout le monde joue ensemble sur la même carte.',
    'Les pièces et les vies sont communes.',
    'Une salle accueille jusqu’à 8 joueurs.',
    'Le nombre de joueurs multiplie l’or de départ.',
    'Il multiplie aussi les prix des tourelles, des améliorations et de la réparation.',
    'Chaque vague est jouée en autant d’exemplaires que de joueurs.',
    'Chaque tourelle porte la couleur de son propriétaire.',
    'Son nom s’affiche quand tu la sélectionnes.',
    'Tout le monde peut améliorer et réparer toutes les tourelles.',
    'On ne vend que les siennes.',
    'Chaque joueur ne pose que les tourelles ouvertes par sa propre progression.',
    'Tout le monde peut lancer la vague.',
    'Seul l’auteur change la vitesse et recommence.',
    'Le menu Pause n’arrête pas la partie.',
    'Si l’auteur part, un autre joueur reprend.',
    'À la fin, l’auteur peut <strong>Choisir une carte</strong> ou lancer <strong>Infini</strong> après une victoire.',
    'Les autres attendent l’auteur.'
  ])
];
const RTn = ['Jouer', 'Ballons', 'Tourelles', 'Infini', 'Fin', 'Multijoueur'];
const rlTab = i => {
  const bs = [...$('rlTabs').children];
  bs.forEach((b, j) => { b.classList.toggle('on', j === i); b.setAttribute('aria-selected', String(j === i)); b.tabIndex = j === i ? 0 : -1; });
  $('rlBody').innerHTML = RB[i]();
  $('rlBody').scrollTop = 0;
  bs[i].scrollIntoView({ block: 'nearest', inline: 'nearest' });
};
const rlOpen = () => {
  const bar = $('rlTabs');
  if (!bar.children.length) {
    RTn.forEach((n, i) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'tab'); b.textContent = n; b.onclick = () => rlTab(i); bar.append(b); });
    bar.onkeydown = e => {
      const k = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0, c = [...bar.children].findIndex(b => b.classList.contains('on'));
      if (!k) return;
      const n = (c + k + RTn.length) % RTn.length; rlTab(n); bar.children[n].focus(); e.preventDefault();
    };
  }
  open('rulesOverlay'); rlTab(0); bar.scrollLeft = 0;
};

$('backBtn').onclick = leave;
$('rulesBtn').onclick = rlOpen;
$('rulesClose').onclick = () => open('rulesOverlay', false);
$('pauseBtn').onclick = () => open('pauseOverlay');
$('resumeBtn').onclick = () => open('pauseOverlay', false);
$('restartBtn').onclick = restart;
$('menuBtn').onclick = leave;
$('endNewBtn').onclick = restart;
$('endInfBtn').onclick = () => {
  INF = true; ended = false; G.wave++; phase = 'placement'; cd = WV.autoMs; prj = []; base = null;
  open('endOverlay', false); persist(); sync(); draw();
};
$('endNextBtn').onclick = () => { ended = true; location.href = 'game.html?map=' + MP.maps[midx() + 1].id; };
$('endQuitBtn').onclick = leave;
$('mQuitBtn').onclick = leave;
$('wMenuBtn').onclick = leave;
$('mPickBtn').onclick = () => { if (!host) return; buildPick(); $('mPick').hidden = !$('mPick').hidden; };
$('mInfBtn').onclick = () => {
  if (!host || !ended || !WON || INF) return;
  INF = true; ended = false; G.wave++; phase = 'placement'; cd = WV.autoMs; prj = []; base = null;
  open('mEndOverlay', false); pub(true); kick();
};
$('waveBtn').onclick = () => { if (phase === 'placement' && !ended) { if (MULTI) return act('w'); startWave(); sync(); } };
$('sellBtn').onclick = () => {
  const o = tw.find(x => x.id === selT);
  if (!o || (o.t === 'piques' && o.h <= 0)) return;
  if (MULTI) { if (o.s === me) { act('s', { id: o.id }); selT = null; } return; }
  G.gold += sellVal(o);
  tw = tw.filter(x => x !== o); selT = null; persist(); sync(); draw();
};
$('upBtn').onclick = () => {
  const o = tw.find(x => x.id === selT);
  if (!o || o.l >= capOf(o) || ended) return;
  const c = upCost(o);
  if (G.gold < c) return;
  if (MULTI) return act('u', { id: o.id });
  G.gold -= c; o.l++; persist(); sync(); draw();
};
$('repBtn').onclick = () => {
  const o = tw.find(x => x.id === selT);
  if (!o || o.t !== 'piques' || o.h >= PH || ended) return;
  const c = rpC(o);
  if (G.gold < c) return;
  if (MULTI) return act('r', { id: o.id });
  G.gold -= c; o.h = PH; persist(); sync(); draw();
};
for (const b of spdBtns) b.onclick = () => { if (MULTI && !host) return; speed = +b.dataset.s; persist(); if (MULTI) pub(true); sync(); };
const closeDd = () => { dd.hidden = true; $('burger').setAttribute('aria-expanded', 'false'); };
$('burger').onclick = () => { dd.hidden = !dd.hidden; $('burger').setAttribute('aria-expanded', String(!dd.hidden)); };
for (const b of shopBtns) b.onclick = () => { sel = sel === b.dataset.t ? null : b.dataset.t; selT = null; closeDd(); sync(); draw(); };
svg.addEventListener('click', e => {
  closeDd();
  if (ended || anyOpen()) return;
  const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
  const c = Math.floor(q.x / CELL), r = Math.floor(q.y / CELL), m = svg.getScreenCTM(), hw = Math.max(CELL / 2, 22 / Math.hypot(m.a, m.b));
  const o = tw.find(x => x.c === c && x.r === r) || (sel ? null : tw.filter(x => Math.abs(q.x - x.x) <= hw && Math.abs(q.y - x.y) <= hw).sort((a, b) => Math.hypot(q.x - a.x, q.y - a.y) - Math.hypot(q.x - b.x, q.y - b.y))[0]);
  if (o) { sel = null; selT = o.id; }
  else if (sel) {
    if (!legal(sel, c, r)) note('Case invalide');
    else if (G.gold < PX(sel)) note('Pièces insuffisantes');
    else if (MULTI) { act('p', { k: sel, c, r }); selT = null; }
    else { G.gold -= PX(sel); addT(sel, c, r); selT = null; persist(); if (G.gold < PX(sel)) sel = null; }
  } else selT = null;
  sync(); draw();
});
svg.addEventListener('pointermove', e => {
  if (e.pointerType === 'touch') return;
  const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
  ghost = { c: Math.floor(q.x / CELL), r: Math.floor(q.y / CELL) };
});
svg.addEventListener('pointerleave', () => { ghost = null; });
addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (!dd.hidden) return closeDd();
  const is = id => $(id).classList.contains('open');
  if (is('rulesOverlay')) open('rulesOverlay', false);
  else if (is('pauseOverlay')) open('pauseOverlay', false);
  else if (!anyOpen() && !ended) open('pauseOverlay');
});
document.addEventListener('visibilitychange', kick);

if (MULTI) {
  setMap('serpent'); newGame(); $('wTitle').textContent = 'Connexion…'; open('waitOverlay');
  N.initFb().then(ok => {
    if (!ok) return bye('Connexion impossible.');
    unsub = N.watch(RM, onRoom); N.beat(RM); hbT = setInterval(() => N.beat(RM), N.HB);
  }).catch(() => bye('Connexion impossible.'));
  sync(); draw(); kick();
} else {
const sv = load();
setMap(mapOf(sv?.map)?.id || 'serpent');
if (valid(sv)) restore(sv); else { const pm = mapOf(new URLSearchParams(location.search).get('map')); setMap(pm && MP.maps.indexOf(pm) < NEXT ? pm.id : 'serpent'); newGame(); }
persist(); sync(); draw(); kick();
}
