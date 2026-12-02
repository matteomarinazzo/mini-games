import * as Net from './net.js';
import * as R from './core/rules.js';
import { createRenderer } from './core/render.js';

const $ = id => document.getElementById(id);
const NAME_KEY = 'mg_player_name';
const CLIENT_KINDS = ['reveal', 'move', 'end'];
const sv = Net.load();
const rend = createRenderer($('board'));

let mode = null, me = null, code = null, S = null, room = null, pend = null;
let lastSeq = -1, lastEv = 0, ended = false, pending = null, outN = 0, attached = false;
let manualZ = null, lastFocusZ = null, lastTurn = null;
let ticking = false, again = false, hb = null, unsub = null, toastT = 0, hazardT = 0;
const seenIn = new Set();

const toMenu = () => location.replace('index.html');
const clean = v => JSON.parse(JSON.stringify(v));
const randSeed = () => crypto.getRandomValues(new Uint32Array(1))[0];
const cssPx = n => parseFloat(getComputedStyle(document.documentElement).getPropertyValue(n)) || 0;

function toast(m) {
  const t = $('toast');
  t.textContent = m; t.classList.add('on');
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove('on'), 1800);
}
function log(m) {
  const el = document.createElement('div');
  el.textContent = m;
  $('log').prepend(el);
  while ($('log').children.length > 6) $('log').lastChild.remove();
}
const setOpen = (id, on) => $(id).classList.toggle('open', on);
const anyOpen = () => !!document.querySelector('.overlay.open');
function layout() {
  const w = innerWidth, h = innerHeight;
  rend.resize(w, h, {
    t: $('hud').offsetHeight + 12,
    r: cssPx('--inset-r'),
    b: $('bhud').offsetHeight + $('dock').offsetHeight + 20,
    l: 0
  });
}

function focusUid(g) {
  const p = g.ps[me];
  if (p && p.a && !p.e) return me;
  const c = g.order[g.cur];
  return c && g.ps[c] ? c : me;
}

function discovered(g) {
  const set = new Set([0]);
  Object.keys(g.cells).forEach(k => set.add(Number(k.split('_')[2])));
  return [...set].sort((x, y) => y - x);
}

function buildPlayers(g, cu) {
  const dc = R.DIFF[g.diff], box = $('players');
  box.replaceChildren();
  let act = null;
  g.order.forEach(u => {
    const p = g.ps[u], c = document.createElement('div'), d = document.createElement('i'), n = document.createElement('span'), lv = document.createElement('span');
    c.className = 'chip' + (u === cu && !g.over ? ' turn' : '') + (!p.a || p.e ? ' out' : '');
    d.className = 'pdot'; d.style.background = p.c;
    n.className = 'nm'; n.textContent = p.n;
    lv.className = 'lv'; lv.textContent = '[' + p.z + ']';
    const bars = document.createElement('span');
    bars.className = 'bars';
    for (let i = 0; i < dc.maxHp; i++) { const b = document.createElement('span'); b.className = 'bar' + (i < p.hp ? ' on' : ''); bars.append(b); }
    c.append(d, n, lv, bars);
    if (u === cu && !g.over && p.a && !p.e) {
      const dots = document.createElement('span');
      dots.className = 'dots';
      for (let i = 0; i < dc.maxAp; i++) { const a = document.createElement('span'); a.className = 'ap' + (i < p.ap ? ' on' : ''); dots.append(a); }
      c.append(dots);
      act = c;
    }
    if (!p.a || p.e) { const st = document.createElement('span'); st.className = 'st'; st.textContent = !p.a ? 'mort' : 'sorti'; c.append(st); }
    box.append(c);
  });
  if (act && lastTurn !== cu) box.scrollLeft = act.offsetLeft - (box.clientWidth - act.offsetWidth) / 2;
  lastTurn = cu;
}

function buildLevels(g, fz) {
  const nav = $('levelNav'), shown = manualZ === null ? fz : manualZ;
  nav.replaceChildren();
  discovered(g).forEach(z => {
    const b = document.createElement('button'), l = document.createElement('span'), n = document.createElement('b');
    b.type = 'button';
    b.className = 'level-item' + (z === shown ? ' active' : '') + (z === fz ? ' here' : '');
    l.textContent = 'Niveau'; n.textContent = z;
    b.append(l, n);
    b.onclick = () => { manualZ = z === fz ? null : z; refresh(); };
    nav.append(b);
  });
}

function refresh() {
  const g = S;
  if (!g) return;
  const f = focusUid(g), mp = g.ps[me], fp = g.ps[f], fz = fp ? fp.z : 0;
  if (lastFocusZ !== null && fz !== lastFocusZ) manualZ = null;
  lastFocusZ = fz;
  if (manualZ !== null && !discovered(g).includes(manualZ)) manualZ = null;
  rend.setState(g, me, f, manualZ === null ? undefined : manualZ);
  $('roundNum').textContent = g.round;
  $('cardsLeft').textContent = R.cardsLeft(g);
  $('tilesLeft').textContent = R.tilesLeft(g);
  const cu = g.order[g.cur], myTurn = !g.over && cu === me && mp && mp.a && !mp.e;
  buildPlayers(g, cu);
  buildLevels(g, fz);
  $('endBtn').disabled = !myTurn || !!pending;
  if (ended) $('retryBtn').hidden = !canRestart();
}

function showEvent(ev) {
  const info = R.HAZARD_INFO[ev.k];
  if (!info) return;
  $('hazardTitle').textContent = info.title;
  $('hazardDesc').textContent = info.desc;
  $('hazardLoc').textContent = 'Niveau ' + ev.z + ' [' + ev.x + ',' + ev.y + ']';
  setOpen('hazardOverlay', true);
  rend.flash(ev);
  clearTimeout(hazardT);
  hazardT = setTimeout(() => setOpen('hazardOverlay', false), 4200);
}

function showEnd(g) {
  ended = true;
  setOpen('hazardOverlay', false);
  setOpen('pauseOverlay', false);
  const mp = g.ps[me], won = g.win && mp && mp.a;
  $('winnerTitle').textContent = won ? 'Victoire !' : 'Défaite';
  $('winnerText').textContent = won ? 'Tous les survivants ont atteint la sortie.' : g.win ? 'L’équipe est sortie, mais tu n’as pas survécu.' : g.reason;
  const out = g.order.filter(u => g.ps[u].e).map(u => g.ps[u].n), dead = g.order.filter(u => !g.ps[u].a).map(u => g.ps[u].n);
  $('exitedList').textContent = out.length ? out.join(', ') : 'personne';
  $('deadList').textContent = dead.length ? dead.join(', ') : 'personne';
  $('retryBtn').hidden = !canRestart();
  setOpen('gameOverOverlay', true);
}

function resetLocal() {
  manualZ = null; lastFocusZ = null; lastTurn = null;
  S = null; lastSeq = -1; lastEv = 0; ended = false;
  if (pending) clearTimeout(pending.t);
  pending = null;
  clearTimeout(hazardT);
  ['hazardOverlay', 'gameOverOverlay'].forEach(id => setOpen(id, false));
  $('log').replaceChildren();
}

function onState(g) {
  if (S && g.seed !== S.seed) resetLocal();
  const first = !S;
  S = g;
  if (first) { lastSeq = g.seq; lastEv = g.ev ? g.ev.n : 0; layout(); }
  else {
    if (g.seq > lastSeq) { lastSeq = g.seq; g.msgs.forEach(log); }
    if (g.ev && g.ev.n > lastEv) { lastEv = g.ev.n; showEvent(g.ev); }
  }
  if (pending && (mode === 'solo' || (g.ack[me] || 0) >= pending.n)) { clearTimeout(pending.t); pending = null; }
  refresh();
  if (g.over && !ended) showEnd(g);
}

function persist(g) {
  if (g.over) Net.patch({ phase: 'menu', game: null });
  else Net.patch({ phase: 'game', game: g });
}

function diffPaths(a, b) {
  const u = {}, P = 'game/';
  const keys = new Set([...Object.keys(a || {}), ...Object.keys(b)]);
  keys.forEach(k => {
    if (k === 'in') return;
    if (k === 'cells' || k === 'ps' || k === 'ack') {
      const A = (a && a[k]) || {}, B = b[k] || {};
      Object.keys(B).forEach(i => { if (JSON.stringify(A[i]) !== JSON.stringify(B[i])) u[P + k + '/' + i] = clean(B[i]); });
      return;
    }
    if (JSON.stringify(a ? a[k] : undefined) !== JSON.stringify(b[k])) u[P + k] = b[k] === undefined ? null : clean(b[k]);
  });
  return u;
}

function curGame() {
  const g = room ? R.norm(room.game) : null;
  if (pend && g && g.seq < pend.seq) return pend;
  if (pend && !g) return pend;
  pend = null;
  return g;
}
function commit(next) {
  const base = curGame();
  pend = next;
  Net.write(code, diffPaths(base, next)).catch(() => { pend = null; });
  onState(next);
}

function writerOf(d, g) {
  const h = Net.hostOf(d);
  if (!g) return h;
  const live = g.order.filter(u => g.ps[u].a && (u === me || (d.players && d.players[u] && Net.present(d.players[u]))));
  if (h && live.includes(h)) return h;
  return live[0] || h;
}
const isWriter = () => !!room && writerOf(room, curGame()) === me;

function create(d) {
  const order = [me, ...Net.plist(d).filter(p => p.id !== me).map(p => p.id)];
  const players = order.map(u => ({ uid: u, name: d.players[u].name || 'Joueur', color: d.players[u].color || Net.PALETTE[0] }));
  const s = R.newState(randSeed(), d.difficulty, players);
  pend = s;
  Net.write(code, { game: clean(s) }).catch(() => { pend = null; });
  onState(s);
}

function step() {
  const d = room;
  if (!d || !d.started) return false;
  const g = curGame();
  if (!g) {
    if (Net.hostOf(d) !== me) return false;
    create(d);
    return true;
  }
  if (g.over || writerOf(d, g) !== me) return false;
  const now = Net.now();
  for (const u of g.order) {
    const p = g.ps[u], rp = d.players && d.players[u];
    if (!p.a) continue;
    if (!rp || (u !== me && now - (rp.seen || 0) > 120000)) {
      const r = R.act(g, u, { k: 'drop' });
      if (!r.err) { commit(r.s); return true; }
    }
  }
  const ins = (d.game && d.game.in) || {};
  for (const u of Object.keys(ins)) {
    const it = ins[u];
    if (!it || u === me || !g.ps[u] || !CLIENT_KINDS.includes(it.k)) continue;
    const n = Number(it.n) || 0;
    if (n <= (g.ack[u] || 0)) continue;
    const sig = u + ':' + n + ':' + it.base;
    if (seenIn.has(sig)) continue;
    seenIn.add(sig);
    if (Number(it.base) !== g.seq) continue;
    const r = R.act(g, u, { k: it.k, x: it.x, y: it.y, z: it.z });
    if (r.err) continue;
    r.s.ack = { ...g.ack, [u]: n };
    commit(r.s);
    return true;
  }
  const cu = g.order[g.cur], rp = d.players && d.players[cu];
  if (cu !== me && rp && !Net.present(rp)) {
    const r = R.act(g, cu, { k: 'skip' });
    if (!r.err) { commit(r.s); return true; }
  }
  return false;
}
function hostTick() {
  if (ticking) { again = true; return; }
  ticking = true;
  try {
    let n = 0, wrote;
    do { again = false; wrote = step(); } while ((wrote || again) && ++n < 60);
  } finally { ticking = false; }
}

function showWait(t) {
  $('waitText').textContent = t;
  setOpen('waitOverlay', true);
}

function onRoom(d) {
  if (!d || !d.players || !d.players[me]) { Net.clear(); toMenu(); return; }
  room = d;
  if (!d.started) { showWait('En attente du lancement…'); return; }
  if (!attached) { attached = true; Net.attach(code, 'play'); }
  const g = curGame();
  if (!g) { showWait('L’hôte prépare la grotte…'); hostTick(); return; }
  setOpen('waitOverlay', false);
  onState(g);
  hostTick();
}

function send(it) {
  const n = Math.max(outN, S.ack[me] || 0) + 1, body = { n, k: it.k, base: S.seq };
  outN = n;
  if (it.x != null) { body.x = it.x; body.y = it.y; }
  if (it.z != null) body.z = it.z;
  pending = {
    n,
    t: setTimeout(() => {
      if (pending && pending.n === n) { pending = null; toast('Coup refusé.'); refresh(); }
    }, 2600)
  };
  Net.write(code, { ['game/in/' + me]: body }).catch(() => {
    if (pending) clearTimeout(pending.t);
    pending = null; toast('Envoi impossible.'); refresh();
  });
  refresh();
}

function dispatch(it) {
  if (!S || ended) return;
  const e = R.check(S, me, it);
  if (e) { toast(e); return; }
  if (mode === 'solo') {
    const r = R.act(S, me, it);
    if (r.err) { toast(r.err); return; }
    persist(r.s);
    onState(r.s);
    return;
  }
  if (pending) return;
  if (isWriter()) {
    const r = R.act(curGame(), me, it);
    if (r.err) { toast(r.err); return; }
    commit(r.s);
    return;
  }
  send(it);
}

function tap(px, py) {
  if (!S || S.over || anyOpen() || py < $('hud').offsetHeight) return;
  const c = rend.cellAt(px, py);
  if (!c) return;
  const p = S.ps[me];
  if (!p || !p.a || p.e) { toast('Tu observes la partie.'); return; }
  if (manualZ !== null && manualZ !== p.z) { toast('Tu regardes un autre niveau.'); return; }
  if (S.order[S.cur] !== me) { toast('Ce n’est pas ton tour.'); return; }
  if (p.ap <= 0) { toast('Plus de points d’action.'); return; }
  if (R.revealable(S, me).some(e => e.x === c.x && e.y === c.y)) { dispatch({ k: 'reveal', x: c.x, y: c.y }); return; }
  const mv = R.movable(S, me), m = mv.find(v => v.x === c.x && v.y === c.y && v.z === p.z) || mv.find(v => v.x === c.x && v.y === c.y);
  if (m) { dispatch({ k: 'move', x: m.x, y: m.y, z: m.z }); return; }
  toast('Case hors de portée.');
}

function bindInput() {
  const cv = $('board'), pts = new Map();
  let g0 = 0, ok = false, sx = 0, sy = 0;
  const dist = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; };
  cv.addEventListener('pointerdown', e => {
    cv.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 1) { ok = true; sx = e.clientX; sy = e.clientY; } else { ok = false; g0 = dist(); }
  });
  cv.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 2) { const d = dist(); rend.zoom(d / g0); g0 = d; ok = false; }
    else if (Math.hypot(e.clientX - sx, e.clientY - sy) > 12) ok = false;
  });
  cv.addEventListener('pointerup', e => {
    const one = pts.size === 1;
    pts.delete(e.pointerId);
    if (one && ok) tap(e.clientX, e.clientY);
    ok = false;
  });
  cv.addEventListener('pointercancel', e => { pts.delete(e.pointerId); ok = false; });
  cv.addEventListener('wheel', e => { e.preventDefault(); rend.zoom(e.deltaY < 0 ? 1.12 : 1 / 1.12); }, { passive: false });
  $('zoomIn').onclick = () => rend.zoom(1.25);
  $('zoomOut').onclick = () => rend.zoom(0.8);
  $('endBtn').onclick = () => dispatch({ k: 'end' });
  $('rulesBtn').onclick = () => setOpen('rulesOverlay', true);
  $('rulesClose').onclick = () => setOpen('rulesOverlay', false);
  $('hazardOk').onclick = () => { clearTimeout(hazardT); setOpen('hazardOverlay', false); };
  $('pauseBtn').onclick = openPause;
  $('resumeBtn').onclick = () => setOpen('pauseOverlay', false);
  $('restartBtn').onclick = restart;
  $('retryBtn').onclick = restart;
  $('menuBtn').onclick = () => leave();
  $('menuBtn2').onclick = () => leave();
  $('waitMenuBtn').onclick = () => leave();
  $('backBtn').onclick = e => { e.preventDefault(); leave(); };
  addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    if ($('pauseOverlay').classList.contains('open')) setOpen('pauseOverlay', false);
    else if (!anyOpen() && !ended) openPause();
  });
  addEventListener('resize', layout);
}

function canRestart() {
  return mode === 'solo' || (mode === 'multi' && isWriter());
}

function openPause() {
  if (ended || anyOpen()) return;
  $('restartBtn').hidden = !canRestart();
  setOpen('pauseOverlay', true);
}

function restart() {
  setOpen('pauseOverlay', false);
  if (!S || !canRestart()) return;
  if (mode === 'solo') {
    let name = S.ps[me] ? S.ps[me].n : 'Joueur';
    const g = R.newState(randSeed(), S.diff, [{ uid: me, name, color: S.ps[me] ? S.ps[me].c : Net.PALETTE[0] }]);
    persist(g);
    resetLocal();
    onState(g);
    return;
  }
  if (!isWriter()) return;
  const players = S.order.filter(u => room.players && room.players[u]).map(u => ({ uid: u, name: S.ps[u].n, color: S.ps[u].c }));
  const g = R.newState(randSeed(), S.diff, players);
  pend = g;
  Net.write(code, { game: clean(g) }).catch(() => { pend = null; });
  resetLocal();
  onState(g);
}

async function leave() {
  clearInterval(hb);
  if (unsub) { unsub(); unsub = null; }
  if (mode === 'multi') {
    try { await Net.leave(code); } catch { /* ignore */ }
    Net.clear();
  } else Net.patch({ phase: 'menu', game: null });
  location.href = 'index.html';
}

async function main() {
  if (!sv || sv.phase !== 'game') { toMenu(); return; }
  bindInput();
  layout();
  rend.start();
  if (sv.mode === 'solo') {
    mode = 'solo';
    me = sv.playerId;
    let g = sv.game ? R.norm(sv.game) : null;
    if (!g || g.v !== 1 || g.diff !== sv.difficulty || !g.ps[me] || g.over) {
      let name = 'Joueur';
      try { name = localStorage.getItem(NAME_KEY) || name; } catch { /* ignore */ }
      g = R.newState(randSeed(), sv.difficulty, [{ uid: me, name, color: sv.color || Net.PALETTE[0] }]);
      persist(g);
    }
    onState(g);
    return;
  }
  mode = 'multi';
  if (!sv.roomCode || !(await Net.init())) { toMenu(); return; }
  me = Net.F.uid;
  if (sv.playerId !== me) { toMenu(); return; }
  code = sv.roomCode;
  const d = await Net.get(code);
  if (!d || !d.players || !d.players[me]) { toMenu(); return; }
  const err = await Net.join(code, d.players[me].name || 'Joueur', sv.color);
  if (err) { toMenu(); return; }
  unsub = Net.watch(code, onRoom);
  hb = setInterval(() => { if (room && room.players && room.players[me]) Net.beat(code, room); }, 15000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && room && room.players && room.players[me]) Net.beat(code, room); });
}

main();
