import * as St from './core/store.js';
import { MODES, COLORS } from './core/rules.js';
import { PROFILES } from './core/profiles.js';
import { layout, PATHS } from './core/board.js';
import * as Ch from './core/chess.js';
import { chooseMove } from './core/ai.js';
import { GUIDE } from './core/guide.js';

const $ = id => document.getElementById(id), Q = new URLSearchParams(location.search), NS = 'http://www.w3.org/2000/svg';
let Net = null, code = '', room = null, gone = false, ready = false, sig = '', last = null;
let G = null, C = null, L = null, svg = null, lh = null, ld = null, lp = null, sel = -1, dst = new Map(), dn = null, used = 0, wrote = -1, tm = 0;
let pend = null, hh = false, log = [], sd = [], endG = null, endTm = 0;
const aiJobs = new Set();

const multi = () => Q.get('mode') === 'multi';
const first = s => String(s || 'Joueur').split(' ')[0];
const open = (id, v = true) => $(id).classList.toggle('open', v);
const info = t => { $('info').textContent = t; };
const home = () => { location.replace('index.html'); };
const profName = x => first(PROFILES.find(p => 'ai:' + p.id === x)?.name);
const fp = g => g.mv + '|' + g.turn + '|' + g.over + '|' + g.out.map(Number).join('') + '|' + g.b.map(p => (p ? p.t + p.s + p.o + (p.m ? 1 : 0) : '-')).join(',');

function guide(show) {
  const t = C && GUIDE[C.m.id];
  if (!t) { open('rulesOverlay', false); return; }
  $('rulesBody').replaceChildren(...t.flatMap(([h, p]) => {
    const a = document.createElement('h3'), b = document.createElement('p');
    a.textContent = h;
    b.textContent = p;
    return [a, b];
  }));
  if (show) open('rulesOverlay');
}

function shut() {
  pend = null;
  if (hh) { hh = false; history.back(); }
}

function sv(t, a, p) {
  const e = document.createElementNS(NS, t);
  for (const k in a) e.setAttribute(k, a[k]);
  if (p) p.append(e);
  return e;
}

function build(m, names, me) {
  shut();
  endG = null;
  clearTimeout(endTm);
  C = { m, names, me, nn: names.map((n, i) => (i === me && n === 'Vous' ? '' : n)) };
  L = layout(m.id, me);
  sel = -1; dn = null; dst = new Map();
  svg = sv('svg', { viewBox: L.viewBox, preserveAspectRatio: 'xMidYMid meet', role: 'img', 'aria-label': m.name });
  L.cells.forEach((c, i) => {
    const fill = c.dark ? L.dark : L.light;
    sv('polygon', { points: c.pts, fill, stroke: L.line || fill, 'stroke-width': L.line ? L.lw : L.seam, 'stroke-linejoin': L.join || 'round', 'data-id': c.id, 'data-i': i, class: 'sq' }, svg);
  });
  if (L.outline) sv('polygon', { points: L.outline, fill: 'none', stroke: L.line, 'stroke-width': L.lw * 2.4, 'stroke-linejoin': 'miter', class: 'ol' }, svg);
  if (L.joint) sv('line', { x1: L.joint.x1, y1: L.joint.y1, x2: L.joint.x2, y2: L.joint.y2, stroke: L.joint.c, 'stroke-width': L.joint.w, class: 'ol' }, svg);
  for (const d of L.dashes || []) sv('path', { d, fill: 'none', stroke: '#6b6257', 'stroke-width': L.lw * 1.5, 'stroke-dasharray': '.12 .12', class: 'ol' }, svg);
  for (const t of L.labels) {
    const e = sv('text', { x: t.x, y: t.y, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': L.font, fill: '#c4b8a4', class: 'lbl' }, svg);
    e.textContent = t.text;
  }
  lh = sv('g', { class: 'mk' }, svg);
  ld = sv('g', { class: 'mk' }, svg);
  lp = sv('g', {}, svg);
  svg.addEventListener('pointerdown', onDown);
  svg.addEventListener('pointermove', onMove);
  svg.addEventListener('pointerup', onUp);
  svg.addEventListener('pointercancel', onCancel);
  $('board').replaceChildren(svg);
  $('pl').replaceChildren(...names.map((n, i) => {
    const e = document.createElement('span'), d = document.createElement('i'), b = document.createElement('b');
    e.className = 'pc';
    e.style.setProperty('--c', COLORS[m.colors[i]].hex);
    b.textContent = n;
    e.append(d, b);
    return e;
  }));
  if ($('rulesOverlay').classList.contains('open')) guide(false);
}

const place = (p, x, y, z, c) => `translate(${x} ${y}) scale(${((L.pieceSize || (L.variableSize && c ? c.s : L.size)) / 40) * z}) translate(-20 -18)`;

function mine(i) {
  const p = G.b[i];
  if (!p || G.over || p.o !== C.me || G.turn !== C.me) return false;
  return multi() ? !!room && String(room.seats?.['s' + G.turn] || '') === Net.F.uid : true;
}

function render() {
  if (pend && (G.over || G.b[pend.from] !== pend.p || !mine(pend.from))) shut();
  if (sel >= 0 && !mine(sel)) sel = -1;
  svg.querySelectorAll('.drag').forEach(e => e.remove());
  lh.replaceChildren(); ld.replaceChildren(); lp.replaceChildren();
  const fill = (i, c) => sv('polygon', { points: L.cells[i].pts, fill: c }, lh);
  if (G.last) { fill(G.last.from, 'rgba(46,160,67,.5)'); fill(G.last.to, 'rgba(46,160,67,.5)'); }
  if (pend) { fill(pend.from, 'rgba(46,160,67,.5)'); fill(pend.to, 'rgba(46,160,67,.5)'); }
  if (sel >= 0) fill(sel, 'rgba(46,160,67,.26)');
  dst = new Map();
  if (sel >= 0) Ch.dests(G, sel).forEach(m => dst.set(m.to, m));
  dst.forEach((m, to) => {
    const c = L.cells[to];
    if (G.b[to]) sv('circle', { cx: c.x, cy: c.y, r: c.s * .43, fill: 'none', stroke: 'rgba(70,70,70,.6)', 'stroke-width': c.s * .08 }, ld);
    else sv('circle', { cx: c.x, cy: c.y, r: c.s * .14, fill: 'rgba(70,70,70,.55)' }, ld);
  });
  G.b.forEach((p, i) => {
    if (!p || (pend && i === pend.to)) return;
    const at = pend && i === pend.from ? pend.to : i, c = L.cells[at], center = L.pieceCenters?.[at], x = center?.[0] ?? c.x, y = center?.[1] ?? c.y;
    const e = sv('g', { class: 'piece', 'data-i': i, transform: place(p, x, y, i === sel && !L.pieceSize ? 1.06 : 1, c) }, lp);
    const k = (L.pieceSize || (L.variableSize ? c.s : L.size)) / 40;
    sv('path', { d: PATHS[p.t], fill: COLORS[C.m.colors[p.s]].hex, stroke: '#000', 'stroke-width': 2 * L.ow / k, 'stroke-linejoin': 'round', 'paint-order': 'stroke' }, e);
  });
  if (pend) drawPromo();
  hud();
  if (!G.over) { endG = null; clearTimeout(endTm); open('endOverlay', false); }
  else if (endG !== G) {
    const g = G;
    endG = g;
    clearTimeout(endTm);
    endTm = setTimeout(() => { if (G === g && g.over) { ending(); open('endOverlay'); } }, 333);
  }
}

function note() {
  const g = G, n = C.m.colors.map(c => COLORS[c].name.toLowerCase() + 's');
  if (g.over) return '';
  if (C.m.id === 'three' && g.out[C.me]) return 'Vous êtes éliminé · 3e place';
  if (g.annex) return 'Les ' + n[g.annex.lost] + ' passent aux ' + n[g.annex.by];
  return g.chk ? 'Échec' : '';
}

function ending() {
  const g = G, me = C.me, t = $('endT'), r = $('endR'), l = $('endL'), a = $('endA');
  const nm = s => COLORS[C.m.colors[s]].name;
  const row = (s, lab) => {
    const e = document.createElement('div'), d = document.createElement('i'), b = document.createElement('b');
    e.className = 'er' + (s === me ? ' me' : '');
    e.style.setProperty('--c', COLORS[C.m.colors[s]].hex);
    if (lab) { const x = document.createElement('small'); x.textContent = lab; e.append(x); }
    b.textContent = nm(s) + (C.nn[s] ? ' · ' + C.nn[s] : '');
    e.append(d, b);
    if (s === me) { const v = document.createElement('em'); v.textContent = 'Vous'; e.append(v); }
    return e;
  };
  const rows = [];
  let title = '', res = '';
  if (g.res === 'rep') {
    title = 'Triple répétition';
    if (C.m.id === 'three' && g.rk) {
      let k = 1;
      g.rk.forEach(grp => {
        const lab = ['Premier', 'Deuxième', 'Troisième'][k - 1] + (grp.length > 1 ? ' ex æquo' : '');
        grp.forEach(s => rows.push(row(s, lab)));
        k += grp.length;
      });
    } else {
      res = 'Match nul';
      if (C.m.teams) C.m.colors.forEach((c, s) => rows.push(row(s)));
    }
  } else if (C.m.id === 'three') {
    if (!g.rk) title = 'Match nul';
    else {
      title = g.res === 'mat' ? 'Échec et mat' : g.res === 'pat' ? 'Pat' : 'Égalité';
      let k = 1;
      g.rk.forEach(grp => {
        const lab = ['Premier', 'Deuxième', 'Troisième'][k - 1] + (grp.length > 1 ? ' ex æquo' : '');
        grp.forEach(s => rows.push(row(s, lab)));
        k += grp.length;
      });
    }
  } else if (g.res === 'mat') {
    title = 'Échec et mat';
    res = g.win.includes(me) ? 'Vous avez gagné' : 'Vous avez perdu';
    if (C.m.teams) g.win.forEach(s => rows.push(row(s)));
  } else { title = 'Pat'; res = 'Match nul'; }
  const btn = (txt, fn, sec) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn-sky' + (sec ? ' secondary' : '');
    b.textContent = txt;
    b.onclick = fn;
    return b;
  };
  t.textContent = title;
  r.textContent = res;
  l.replaceChildren(...rows);
  a.replaceChildren(...(multi() ? [btn('Quitter', quit)] : [btn('Rejouer', again), btn('Menu', quit, true)]));
  open('pauseOverlay', false);
  open('rulesOverlay', false);
  shut();
}

function ask(from, to) {
  pend = { from, to, p: G.b[from] };
  history.pushState({ pr: 1 }, '');
  hh = true;
}

function drawPromo() {
  const c = L.cells[pend.to], ctm = svg.getScreenCTM(), sz = Math.max(c.s, ctm ? 44 / ctm.a : 0), vb = svg.viewBox.baseVal;
  const dir = c.y + sz * 3.5 > vb.y + vb.height ? -1 : 1, hex = COLORS[C.m.colors[pend.p.s]].hex, g = sv('g', { class: 'pmg' }, lp);
  [['Q', 'Dame', 'q'], ['R', 'Tour', 'r'], ['B', 'Fou', 'b'], ['N', 'Cavalier', 'n']].forEach(([t, lab, k], j) => {
    const y = c.y + dir * j * sz, e = sv('g', { class: 'pmo' }, g);
    sv('rect', { x: c.x - sz / 2, y: y - sz / 2, width: sz, height: sz, fill: j % 2 ? '#e3d6bd' : '#f7efdf', stroke: '#2a1f16', 'stroke-width': sz * .035 }, e);
    sv('path', { d: PATHS[t], transform: 'translate(' + c.x + ' ' + (y - sz * .08) + ') scale(' + (sz * .6 / 40) + ') translate(-20 -18)', fill: hex, stroke: '#000', 'stroke-width': 2.2, 'stroke-linejoin': 'round', 'paint-order': 'stroke' }, e);
    const x = sv('text', { x: c.x, y: y + sz * .37, 'text-anchor': 'middle', 'font-size': sz * .17, fill: '#2a1f16' }, e);
    x.textContent = lab;
    e.addEventListener('click', () => pick(k));
  });
}

function pick(k) {
  const d = pend;
  if (!d) return;
  shut();
  doMove(d.from, d.to, k);
}

function cancel() {
  if (!pend) return;
  shut();
  sel = -1;
  render();
}

function hud() {
  const n = C.names, g = G;
  $('lab').textContent = C.m.name;
  $('tn').textContent = g.over ? (g.res === 'mat' ? 'Échec et mat' : g.res === 'pat' ? 'Pat' : 'Match nul') : 'Tour de ' + n[g.turn] + (g.chk ? ' · Échec' : '');
  info(!g.over && !g.mv ? 'Position de départ' : '');
  const t = note(), bn = $('bn');
  bn.textContent = t;
  bn.classList.toggle('on', !!t);
  Array.from($('pl').children).forEach((e, i) => {
    e.classList.toggle('cur', !g.over && i === g.turn);
    e.classList.toggle('out', !!g.out[i]);
  });
}

const cellAt = (x, y) => {
  const e = document.elementFromPoint(x, y), t = e && e.closest ? e.closest('[data-i]') : null;
  return t ? Number(t.getAttribute('data-i')) : -1;
};

function drag(e) {
  const pt = svg.createSVGPoint();
  pt.x = e.clientX; pt.y = e.clientY;
  const q = pt.matrixTransform(svg.getScreenCTM().inverse());
  dn.el.setAttribute('transform', place(null, q.x, q.y, L.pieceSize ? 1 : 1.05, L.cells[dn.i]));
}

function onDown(e) {
  if (dn || !G || pend || (e.pointerType === 'mouse' && e.button !== 0)) return;
  const i = cellAt(e.clientX, e.clientY);
  dn = { id: e.pointerId, x: e.clientX, y: e.clientY, i, go: false, own: i >= 0 && mine(i), el: null };
  try { svg.setPointerCapture(e.pointerId); } catch {}
}

function onMove(e) {
  if (!dn || e.pointerId !== dn.id) return;
  if (!dn.go) {
    if (!dn.own || Math.hypot(e.clientX - dn.x, e.clientY - dn.y) < 6) return;
    dn.go = true;
    sel = dn.i;
    render();
    dn.el = lp.querySelector('[data-i="' + sel + '"]');
    if (!dn.el) { dn = null; return; }
    dn.el.setAttribute('pointer-events', 'none');
    dn.el.setAttribute('class', 'drag');
    svg.append(dn.el);
  }
  e.preventDefault();
  drag(e);
}

function onUp(e) {
  if (!dn || e.pointerId !== dn.id) return;
  const d = dn;
  dn = null;
  try { svg.releasePointerCapture(e.pointerId); } catch {}
  if (d.go) {
    const i = cellAt(e.clientX, e.clientY);
    if (i >= 0 && dst.has(i)) commit(sel, i); else render();
    return;
  }
  const i = d.i;
  if (sel >= 0 && i >= 0 && dst.has(i)) commit(sel, i);
  else if (i >= 0 && mine(i)) { sel = i === sel ? -1 : i; render(); }
  else { sel = -1; render(); }
}

function onCancel(e) {
  if (!dn || e.pointerId !== dn.id) return;
  const d = dn;
  dn = null;
  if (d.go) render();
}

function rec(from, to, promo) {
  const r = { from: L.cells[from].id, to: L.cells[to].id };
  if (promo) r.promo = promo;
  return r;
}

function save() {
  if (multi()) return;
  St.patch({ solo: { m: C.m.id, s: sd, me: C.me, mv: log, fp: fp(G) } });
}

function send(r) {
  if (wrote === used) return;
  wrote = used;
  Promise.resolve(Net.move(code, used, r)).catch(() => { wrote = -1; });
}

function doMove(from, to, promo) {
  sel = -1;
  if (multi()) { send(rec(from, to, promo)); render(); return; }
  if (Ch.play(G, from, to, promo)) { log.push(rec(from, to, promo)); save(); }
  render();
  tick();
}

function commit(from, to) {
  const mv = dst.get(to);
  if (!mv) { render(); return; }
  sel = -1;
  if (mv.pr) { ask(from, to); render(); return; }
  doMove(from, to);
}

function tick() {
  clearTimeout(tm);
  if (gone || multi() || !G || G.over || G.turn === C.me) return;
  tm = setTimeout(async () => {
    const root = G, key = Ch.positionKey(root), profileId = (sd[root.turn] || '').slice(3);
    const current = () => !gone && G === root && !root.over && root.turn !== C.me && Ch.positionKey(root) === key;
    const m = await chooseMove(root, profileId, current);
    if (m && current() && Ch.play(root, m.from, m.to, m.promo)) { log.push(rec(m.from, m.to, m.promo)); save(); }
    render();
    tick();
  }, 300);
}

async function quit() {
  gone = true;
  clearTimeout(tm);
  if (multi() && Net && code) { try { await Promise.race([Net.leave(code), new Promise(r => setTimeout(r, 3000))]); } catch {} }
  if (multi()) St.clear(); else St.drop('solo');
  location.href = 'index.html';
}
function out(msg) {
  if (gone) return;
  gone = true; St.clear(); clearTimeout(tm); info(msg);
  setTimeout(() => { location.href = 'index.html'; }, 1500);
}
$('backBtn').onclick = () => { if (pend) { cancel(); return; } if (!multi() || confirm('Quitter la partie ?')) quit(); };
$('rulesBtn').onclick = () => guide(true);
$('rulesClose').onclick = () => open('rulesOverlay', false);
$('rulesOverlay').addEventListener('click', e => { if (e.target === e.currentTarget) open('rulesOverlay', false); });
$('pauseBtn').onclick = () => { $('restartBtn').hidden = multi(); open('pauseOverlay'); };
$('resumeBtn').onclick = () => open('pauseOverlay', false);
function again() {
  open('pauseOverlay', false);
  if (!last) return;
  clearTimeout(tm);
  St.drop('solo');
  log = [];
  build(...last);
  G = Ch.newGame(last[0].id);
  render();
  tick();
}
$('restartBtn').onclick = again;
document.addEventListener('pointerdown', e => {
  if (!pend || (e.target.closest && e.target.closest('.pmg')) || $('backBtn').contains(e.target)) return;
  e.stopPropagation();
  cancel();
}, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && pend) cancel(); });
window.addEventListener('popstate', () => { if (pend) { hh = false; cancel(); } });
$('menuBtn').onclick = quit;

function initSolo() {
  const m = MODES.find(x => x.id === Q.get('m')), s = (Q.get('s') || '').split(','), me = s.indexOf('me');
  if (!m || !m.playable || s.length !== m.seats || me < 0 || s.some(x => x !== 'me' && !PROFILES.some(p => 'ai:' + p.id === x))) return home();
  let nm = '';
  try { nm = localStorage.getItem('mg_player_name') || ''; } catch {}
  const mine0 = first(nm.trim() || 'Vous');
  sd = s;
  last = [m, s.map(x => (x === 'me' ? mine0 : profName(x))), me];
  build(...last);
  G = Ch.newGame(m.id);
  const b = St.load()?.solo;
  if (b !== undefined) {
    const r = restore(b);
    if (!r) { St.drop('solo'); return home(); }
  }
  render();
  tick();
}

function restore(b) {
  if (!b || typeof b !== 'object' || typeof b.m !== 'string' || !Array.isArray(b.s) || !Array.isArray(b.mv) || typeof b.fp !== 'string') return 0;
  if (b.m !== C.m.id || b.me !== C.me || b.s.join(',') !== sd.join(',')) return 2;
  const g = Ch.newGame(C.m.id);
  for (const r of b.mv) if (!r || typeof r.from !== 'string' || typeof r.to !== 'string' || !Ch.step(g, r)) return 0;
  if (fp(g) !== b.fp) return 0;
  G = g;
  log = b.mv.map(r => ({ ...r }));
  return 1;
}

const raw = (d, i) => String(d?.seats?.['s' + i] || '');

function sync(list) {
  if (list.length < used) { G = Ch.newGame(C.m.id); used = 0; wrote = -1; }
  while (used < list.length) {
    const r = list[used++];
    if (r) Ch.step(G, r);
  }
}

async function drive(d, s) {
  if (G.over || wrote === used || Net.hostOf(d) !== Net.F.uid || !s[G.turn].startsWith('ai:')) return;
  const root = G, key = Ch.positionKey(root), index = used, profileId = s[root.turn].slice(3);
  const job = index + '|' + key + '|' + profileId;
  if (aiJobs.has(job)) return;
  aiJobs.add(job);
  const current = () => !gone && multi() && G === root && !root.over && used === index &&
    room?.status === 'play' && Net.hostOf(room) === Net.F.uid && raw(room, root.turn) === s[root.turn] &&
    Ch.positionKey(root) === key;
  try {
    const m = await chooseMove(root, profileId, current);
    if (m && current()) send(rec(m.from, m.to, m.promo));
  } finally { aiJobs.delete(job); }
}

function onRoom(d) {
  if (gone) return;
  if (!d) return out('La salle a été fermée.');
  if (!d.players?.[Net.F.uid]) return out('Tu as été retiré de la salle.');
  room = d;
  if (d.status === 'lobby') return out('');
  if (!ready) { ready = true; Net.attach(code, 'play'); Net.beat(code, d); }
  const m = Net.modeOf(d), s = Array.from({ length: m.seats }, (_, i) => raw(d, i));
  if (s.some(x => !x)) return;
  const me = Math.max(0, s.indexOf(Net.F.uid)), k = m.id + '|' + s.join(',') + '|' + me;
  let dirty = false;
  if (k !== sig) {
    sig = k;
    build(m, s.map(x => (x.startsWith('ai:') ? profName(x) : first(d.players?.[x]?.name))), me);
    G = Ch.newGame(m.id);
    used = 0; wrote = -1; dirty = true;
  }
  const before = used;
  sync(Net.movesOf(d));
  if (dirty || used !== before) render();
  drive(d, s);
}

async function initMulti() {
  const sv0 = St.load();
  code = Q.get('room') || sv0?.roomId || '';
  if (!code) return home();
  try { Net = await import('./net.js'); } catch { return out('Multijoueur indisponible.'); }
  if (!(await Net.init())) return out('Multijoueur indisponible hors ligne.');
  St.patch({ mode: 'multi', roomId: code, playerId: Net.F.uid });
  Net.watch(code, onRoom);
  setInterval(() => { if (!gone && room?.players?.[Net.F.uid]) Net.beat(code, room); }, 15000);
}

if (multi()) initMulti(); else initSolo();
