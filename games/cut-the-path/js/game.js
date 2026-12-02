import * as R from './core/rules.js';
import * as St from './core/store.js';

const $ = id => document.getElementById(id), COL = ['#5bc8f5', '#ef476f', '#3fe08f', '#b8f35a'];
const G = .28, P = 1 + G, T = 9 + 8 * G, NAME_KEY = 'mg_player_name', Q = new URLSearchParams(location.search);
const board = $('board'), pct = v => v / T * 100 + '%';
let S = null, C = { mode: 'solo' }, room = null, Net = null, pv = null, paused = false, ready = false, endOpen = false, gone = false;
let aiT = 0, endT = 0, beatN = 0, absAt = 0;
const cells = [], pawns = [];

const nm = s => C.names[s] || 'Joueur';
const mine = () => (C.mode === 'solo' ? 0 : room?.players?.[C.id]?.seat ?? -1);
const my = () => !!S && !S.win && S.order[S.t] === mine();
const isHost = () => C.mode === 'solo' || (!!room && Net.hostOf(room) === C.id);
const open = (id, v = true) => $(id).classList.toggle('open', v);
const info = t => { $('info').textContent = t; };
const persist = () => (C.mode === 'solo'
  ? St.save({ mode: 'solo', roomId: null, playerId: 'p0', diff: C.diff, n: C.n, tm: C.tm, names: C.names, state: S })
  : St.patch({ state: S }));

/* ───────── IA ───────── */
const aiHist = [[], [], [], []];
let aiLastK = -1;
function trackAiPos(St0, s) {
  if (St0.k <= 1 || St0.k < aiLastK) for (let i = 0; i < 4; i++) aiHist[i].length = 0;
  aiLastK = St0.k;
  const p = St0.pos[s];
  if (!p) return;
  const key = p[0] * 9 + p[1], h = aiHist[s];
  if (h[h.length - 1] !== key) { h.push(key); if (h.length > 6) h.shift(); }
}
function repeatPenalty(s, r, c) {
  const key = r * 9 + c, h = aiHist[s];
  if (!h.length) return 0;
  let pen = 0;
  if (h.length >= 2 && h[h.length - 2] === key) pen += 2.5;
  for (let i = 0; i < h.length; i++) if (h[i] === key) pen += 0.7;
  return pen;
}
function ev(St0, me, d) {
  const tm = St0.mode === 'teams' ? R.teamOf(me) : -1, o = [];
  let a = 0, na = 0;
  for (const s of St0.order) { if (s === me || R.teamOf(s) === tm) { a += d[s]; na++; } else o.push(d[s]); }
  const minO = Math.min(...o), avgO = o.reduce((x, y) => x + y, 0) / o.length;
  return (0.75 * minO + 0.25 * avgO) - a / na;
}
const res = (St0, s, c) => c.T || (c.T = R.withWall(St0, s, c.a[1], c.a[2], c.a[3]));
function cands(St0, s, k) {
  const out = [], E = R.edges(St0.walls), baseD = R.dists(St0, E), baseV = ev(St0, s, baseD);
  for (const [r, c] of R.moves(St0, s, E)) {
    const Tn = R.apply(St0, ['m', r, c], s), d = R.dists(Tn);
    const v = Tn.win ? 1e3 : ev(St0, s, d) - repeatPenalty(s, r, c) + (baseD[s] - d[s]) * 0.05;
    out.push({ a: ['m', r, c], T: Tn, d, v });
  }
  if (St0.wl[s] > 0) {
    const conserve = St0.wl[s] <= 2 ? 0.35 : 0.12;
    for (const w of R.ALL) {
      if (!R.wallFree(St0, ...w)) continue;
      const d = R.wallDists(St0, ...w);
      if (!d) continue;
      const v = ev(St0, s, d);
      if (v <= baseV + 0.35) continue;
      const selfHurt = Math.max(0, d[s] - baseD[s]) * 0.4;
      out.push({ a: ['w', ...w], d, v: v - conserve - selfHurt });
    }
  }
  return out.sort((x, y) => y.v - x.v).slice(0, k);
}
function aiEasy(St0, s) {
  if (St0.wl[s] > 0 && Math.random() < .15) {
    for (let i = 0; i < 30; i++) { const w = R.ALL[Math.random() * 128 | 0]; if (R.canWall(St0, s, ...w)) return ['w', ...w]; }
  }
  const E = R.edges(St0.walls), D = R.field(E, s), mv = R.moves(St0, s, E);
  if (!mv.length) return aiNormal(St0, s);
  mv.sort((p, q) => (D[p[0] * 9 + p[1]] + repeatPenalty(s, p[0], p[1])) - (D[q[0] * 9 + q[1]] + repeatPenalty(s, q[0], q[1])) || Math.random() - .5);
  return ['m', ...mv[0]];
}
function aiNormal(St0, s) {
  const L = cands(St0, s, 999);
  if (L.length) return L[0].a;
  if (St0.wl[s] > 0) for (const w of R.ALL) if (R.canWall(St0, s, ...w)) return ['w', ...w];
  return ['x'];
}
function aiHard(St0, s) {
  const L = cands(St0, s, 10);
  if (!L.length) return aiNormal(St0, s);
  let best = L[0], bv = -1e9;
  for (const c of L) {
    const Tn = res(St0, s, c);
    let v;
    if (Tn.win) v = Tn.win.seat < 0 ? 0 : 1e3;
    else {
      const nx = Tn.order[Tn.t], ally = nx === s || (Tn.mode === 'teams' && R.teamOf(nx) === R.teamOf(s));
      const vs = cands(Tn, nx, 6).map(r => (r.T?.win ? (ally ? 1e3 : -1e3) : ev(Tn, s, r.d)));
      v = vs.length ? (ally ? Math.max(...vs) : Math.min(...vs)) : c.v;
    }
    if (v > bv) { bv = v; best = c; }
  }
  return best.a;
}
const pick = (St0, s, d) => { trackAiPos(St0, s); return (d === 'easy' ? aiEasy : d === 'hard' ? aiHard : aiNormal)(St0, s); };

function pump() {
  clearTimeout(aiT);
  if (C.mode !== 'solo' || !S || S.win || paused) return;
  const s = S.order[S.t];
  if (!C.ai(s)) return;
  aiT = setTimeout(() => {
    if (!S || S.win || S.order[S.t] !== s) return;
    const a = pick(S, s, C.diff);
    commit(R.apply(S, a, s) || R.apply(S, ['x'], s, true), a, s);
  }, 450);
}

/* ───────── Rendu ───────── */
function build() {
  board.replaceChildren(); cells.length = 0;
  for (let r = 0; r < 9; r++) for (let c = 0; c < 9; c++) {
    const e = document.createElement('div');
    e.className = 'cell';
    e.style.cssText = `left:${pct(c * P)};top:${pct(r * P)};width:${pct(1)};height:${pct(1)}`;
    board.append(e); cells.push(e);
  }
  const wl = document.createElement('div'); wl.id = 'wl'; board.append(wl);
  const side = ['left:0;right:0;top:-9px;height:5px', 'left:0;right:0;bottom:-9px;height:5px', 'top:0;bottom:0;right:-9px;width:5px', 'top:0;bottom:0;left:-9px;width:5px'];
  for (const s of S.order) {
    const b = document.createElement('div'); b.className = 'bar'; b.style.cssText = side[s] + ';background:' + COL[s]; board.append(b);
    const p = document.createElement('div'); p.className = 'pawn';
    p.style.cssText = `width:${pct(.78)};height:${pct(.78)};--c:${COL[s]}`;
    board.append(p); pawns[s] = p;
  }
}
function wall(w, cls) {
  const e = document.createElement('div'), h = w[2] === 0;
  e.className = 'wall' + (cls ? ' ' + cls : '');
  e.style.cssText = h
    ? `left:${pct(w[1] * P)};top:${pct(w[0] * P + 1)};width:${pct(2 + G)};height:${pct(G)}`
    : `left:${pct(w[1] * P + 1)};top:${pct(w[0] * P)};width:${pct(G)};height:${pct(2 + G)}`;
  return e;
}
function render() {
  if (!S) return;
  const me = mine(), cur = S.order[S.t], mt = my(), hs = mt ? R.moves(S, me) : [];
  cells.forEach((e, i) => {
    const on = hs.some(m => m[0] * 9 + m[1] === i);
    e.classList.toggle('hint', on);
    if (on) e.style.setProperty('--c', COL[me]);
  });
  for (const s of S.order) {
    const p = S.pos[s], e = pawns[s];
    e.style.left = pct(p[1] * P + .11); e.style.top = pct(p[0] * P + .11);
    e.textContent = nm(s).charAt(0).toUpperCase();
    e.classList.toggle('cur', s === cur && !S.win); e.classList.toggle('done', !!S.done[s]);
  }
  const wl = $('wl');
  wl.replaceChildren(...S.walls.map(w => wall(w)));
  if (pv && mt) { const e = wall(pv, R.canWall(S, me, ...pv) ? 'pv' : 'pv bad'); wl.append(e); }
  $('pl').replaceChildren(...S.order.map(s => {
    const e = document.createElement('span'), off = C.mode === 'multi' && room && !Net.present(Object.values(room.players).find(p => p.seat === s));
    e.className = 'pc' + (s === cur && !S.win ? ' cur' : '') + (s === mine() ? ' me' : '') + (off ? ' off' : '');
    e.style.setProperty('--c', COL[s]);
    e.innerHTML = '<i></i><b></b><u></u>';
    e.children[1].textContent = nm(s) + (S.mode === 'teams' ? ` · É${R.teamOf(s) + 1}` : '');
    e.children[2].textContent = '🧱' + S.wl[s];
    return e;
  }));
  const tn = $('tn');
  tn.textContent = S.win ? 'Fin' : mt ? 'À toi' : nm(cur);
  tn.style.color = COL[cur];
  info(S.win ? '' : mt ? (S.done[me] ? 'Pose un mur' : 'Avance ou pose un mur') : C.mode === 'solo' && C.ai(cur) ? 'L’IA réfléchit…' : `Tour de ${nm(cur)}`);
}

/* ───────── Actions ───────── */
function commit(Tn, a, seat, f) {
  if (!Tn) return false;
  S = Tn; pv = null; persist();
  if (C.mode === 'multi') Net.send(C.code, S, seat, a, f);
  render();
  if (S.win) showEnd(700); else pump();
  return true;
}
const shake = () => { board.classList.remove('shake'); void board.offsetWidth; board.classList.add('shake'); };
const act = a => { const s = mine(); if (!commit(R.apply(S, a, s), a, s, false)) { shake(); pv = null; render(); } };

function hit(e) {
  const b = board.getBoundingClientRect();
  const ux = (e.clientX - b.left) / b.width * T, uy = (e.clientY - b.top) / b.width * T;
  const ix = Math.max(0, Math.min(8, Math.floor(ux / P))), iy = Math.max(0, Math.min(8, Math.floor(uy / P)));
  const fx = ux - ix * P, fy = uy - iy * P, inX = fx <= 1, inY = fy <= 1;
  if (inX && inY && fx > .17 && fx < .83 && fy > .17 && fy < .83) return { c: [iy, ix] };
  const j = u => Math.max(0, Math.min(7, Math.round((u + G / 2) / P) - 1));
  const horiz = inX && inY ? Math.min(fy, 1 - fy) < Math.min(fx, 1 - fx) : inX || !inY;
  if (horiz) { const gy = inY ? (fy < .5 ? iy - 1 : iy) : iy; return gy < 0 || gy > 7 ? null : { w: [gy, j(ux), 0] }; }
  const gx = inX ? (fx < .5 ? ix - 1 : ix) : ix;
  return gx < 0 || gx > 7 ? null : { w: [j(uy), gx, 1] };
}
board.addEventListener('pointerup', e => {
  if (!my() || paused) return;
  const h = hit(e), me = mine();
  if (!h) { pv = null; return render(); }
  if (h.c) {
    if (R.moves(S, me).some(m => m[0] === h.c[0] && m[1] === h.c[1])) act(['m', ...h.c]); else { pv = null; render(); }
    return;
  }
  const w = h.w;
  if (S.wl[me] <= 0) { info('Plus de murs'); return shake(); }
  if (pv && pv[0] === w[0] && pv[1] === w[1] && pv[2] === w[2]) {
    if (R.canWall(S, me, ...w)) act(['w', ...w]); else { shake(); pv = null; render(); }
  } else { pv = w; render(); }
});

/* ───────── Fin / menus ───────── */
function showEnd(delay) {
  clearTimeout(endT);
  const run = () => {
    const w = S.win, me = mine(), tm = w.team >= 0;
    const ok = tm ? R.teamOf(me) === w.team : w.seat === me;
    if (C.mode === 'solo' && ok) import('../../../js/utils/dailyChallenge.js').then(m => m.checkDailyChallenge({ gameId: 'cut-the-path', wonVsAi: true })).catch(() => { });
    let t = w.seat < 0 ? 'Égalité' : tm ? (ok ? 'Victoire de ton équipe !' : `Équipe ${w.team + 1} gagne`) : ok ? 'Victoire !' : `${nm(w.seat)} gagne`;
    $('endTitle').textContent = t; $('endTitle').classList.toggle('bad', !ok && w.seat >= 0);
    $('endInfo').textContent = tm ? S.order.filter(s => R.teamOf(s) === w.team).map(nm).join(' + ') : '';
    const b = $('endNewBtn');
    if (C.mode === 'solo') { b.textContent = 'Rejouer'; b.disabled = false; }
    else {
      const all = Object.values(room.players).every(Net.present), h = isHost();
      b.textContent = h ? 'Revanche' : 'En attente de l’hôte…'; b.disabled = !h || !all;
      if (h && !all) $('endInfo').textContent = 'Un joueur a quitté la room.';
    }
    open('endOverlay');
  };
  if (endOpen) run(); else { endOpen = true; endT = setTimeout(run, delay); }
}
async function restart() {
  if (C.mode === 'solo') {
    S = R.newGame(C.n, C.tm); pv = null; endOpen = false; persist();
    open('endOverlay', false); render(); pump();
  } else if (isHost()) { const e = await Net.rematch(C.code, room); if (e) info(e); }
}
async function quit() {
  if (C.mode === 'multi') { try { await Promise.race([Net.leave(C.code), new Promise(r => setTimeout(r, 3000))]); } catch { /* ignore */ } }
  St.clear(); location.href = 'index.html';
}
function out(msg) {
  if (gone) return; gone = true; St.clear(); info(msg);
  setTimeout(() => { location.href = 'index.html'; }, 1500);
}
$('rulesBtn').onclick = () => open('rulesOverlay');
$('rulesClose').onclick = () => open('rulesOverlay', false);
$('pauseBtn').onclick = () => { paused = true; $('restartBtn').hidden = !isHost(); open('pauseOverlay'); };
$('resumeBtn').onclick = () => { paused = false; open('pauseOverlay', false); pump(); };
$('restartBtn').onclick = () => { paused = false; open('pauseOverlay', false); restart(); };
$('menuBtn').onclick = $('endQuitBtn').onclick = quit;
$('endNewBtn').onclick = restart;

function start() {
  build(); ready = true; render();
  if (S.win) { endOpen = false; showEnd(0); } else pump();
}

/* ───────── Solo ───────── */
function initSolo() {
  const sv = St.load();
  if (sv && sv.mode === 'solo' && sv.state) {
    S = sv.state; C = { mode: 'solo', diff: sv.diff, n: sv.n, tm: sv.tm, names: sv.names };
  } else {
    const n = Math.min(4, Math.max(2, +Q.get('n') || 2)), tm = n === 4 && Q.get('m') === 'teams' ? 'teams' : 'ffa';
    let me = ''; try { me = localStorage.getItem(NAME_KEY) || ''; } catch { /* ignore */ }
    C = {
      mode: 'solo', diff: ['easy', 'normal', 'hard'].includes(Q.get('d')) ? Q.get('d') : 'normal', n, tm,
      names: tm === 'teams' ? [me || 'Toi', 'Allié', 'IA 1', 'IA 2'] : [me || 'Toi', 'IA 1', 'IA 2', 'IA 3']
    };
    S = R.newGame(n, tm);
  }
  C.ai = s => s !== 0;
  persist(); start();
}

/* ───────── Multi ───────── */
function onRoom(d) {
  if (gone) return;
  if (!d) return out('La room a été fermée.');
  room = d;
  if (!d.players?.[C.id]) return out('Tu as été retiré de la room.');
  if (d.status === 'lobby' || !d.state) return out('');
  C.names = []; for (const p of Object.values(d.players)) C.names[p.seat] = p.name;
  const snap = JSON.parse(d.state);
  if (!S) S = snap;
  else if (d.mv && d.mv.n === S.k + 1) { const Tn = R.apply(S, d.mv.a, d.mv.s, !!d.mv.f); if (Tn) S = Tn; else info('Coup refusé'); }
  else if (snap.k !== S.k) { S = snap; pv = null; }
  St.patch({ state: S });
  if (!ready) { start(); Net.attach(C.code, 'play'); Net.beat(C.code, d); return; }
  if (!S.win && endOpen) { endOpen = false; open('endOverlay', false); }
  render();
  if (S.win) showEnd(700);
}
function tick() {
  if (!room?.players?.[C.id] || !S) return;
  if (beatN++ % 3 === 0) Net.beat(C.code, room);
  if (S.win || Net.hostOf(room) !== C.id) return;
  const s = S.order[S.t], p = Object.values(room.players).find(q => q.seat === s);
  if (p && p.id !== C.id && !Net.present(p)) {
    absAt = absAt || Date.now();
    if (Date.now() - absAt > 4000) { absAt = 0; commit(R.apply(S, ['x'], s, true), ['x'], s, true); }
  } else absAt = 0;
}
async function initMulti() {
  const sv = St.load(), code = Q.get('room') || sv?.roomId;
  if (!code) return out('');
  Net = await import('./net.js');
  if (!(await Net.init())) return out('Multijoueur indisponible hors ligne.');
  C = { mode: 'multi', code, id: Net.F.uid, names: [], ai: () => false };
  St.save({ mode: 'multi', roomId: code, playerId: C.id, state: sv?.state || null });
  Net.watch(code, onRoom);
  setInterval(tick, 5000);
}

if (Q.get('mode') === 'multi') initMulti(); else initSolo();
