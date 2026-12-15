import * as AI from './core/ai.js';
import * as St from './core/storage.js';
import { isCorrect } from './core/text.js';

const CATS = [
  { name: 'Géographie', color: '#2f80ed', icon: '🌍' },
  { name: 'Arts & Littérature', color: '#9b51e0', icon: '🎨' },
  { name: 'Divertissement', color: '#f25aa5', icon: '🎬' },
  { name: 'Science & Nature', color: '#27ae60', icon: '🔬' },
  { name: 'Sports & Loisirs', color: '#f2994a', icon: '⚽' },
  { name: 'Histoire', color: '#f2c94c', icon: '🏛️' },
];
const RIM = 42, SEG = 7, RR = 172, C = 200;
const NODES = {}, ADJ = {};
const link = (a, b) => { (ADJ[a] = ADJ[a] || []).push(b); (ADJ[b] = ADJ[b] || []).push(a); };
const add = (id, kind, ang, r, type, cat) => {
  const a = ang * Math.PI / 180;
  NODES[id] = { id, kind, type, cat, rot: ang, x: +(C + r * Math.cos(a)).toFixed(1), y: +(C + r * Math.sin(a)).toFixed(1) };
};
for (let k = 0; k < RIM; k++) {
  add('r' + k, 'rim', -90 + k * 360 / RIM, RR, k % SEG === 3 ? 'j' : 'c', k % 6);
  link('r' + k, 'r' + ((k + 1) % RIM));
}
add('h', 'hub', 0, 0, 'h', -1);
for (let i = 0; i < 6; i++) {
  for (let j = 1; j <= 5; j++) {
    add(`s${i}_${j}`, 'spoke', -90 + i * 60, RR - j * 23.5, 'c', (i + j) % 6);
    link(j === 1 ? 'r' + SEG * i : `s${i}_${j - 1}`, `s${i}_${j}`);
  }
  link(`s${i}_5`, 'h');
}
function reach(from, n) {
  const out = new Map();
  const go = (node, prev, left, path) => {
    if (!left) { if (!out.has(node)) out.set(node, path); return; }
    for (const nx of ADJ[node]) if (nx !== prev) go(nx, node, left - 1, [...path, nx]);
  };
  go(from, null, n, []);
  return out;
}

const $ = id => document.getElementById(id);
const NS = 'http://www.w3.org/2000/svg';
const PC = ['#ffffff', '#2a2c35', '#e5173f', '#00c9c9', '#8b5a3c', '#8e949e'];
const QP = new URLSearchParams(location.search), MULTI_KEY = 'quiz-poursuit-multi', NAME_KEY = 'mg_player_name';
const Ms = {
  load: () => { try { return JSON.parse(sessionStorage.getItem(MULTI_KEY)) || null; } catch { return null; } },
  save: o => { try { sessionStorage.setItem(MULTI_KEY, JSON.stringify(o)); } catch { } },
  clear: () => { try { sessionStorage.removeItem(MULTI_KEY); } catch { } },
};
let liveT = null, liveV = '', aiTyping = false;
let S = null, Q = [], gen = 0, walking = false, rolling = false, note = '', pawns = [], paused = false;
let M = { mode: 'solo', id: 'p0' }, room = null, Net = null, gone = false, endOpen = false, absT = 0, beatN = 0, rj = false, seenRollSeq = 0, seenMoveSeq = 0;

const isFree = it => !!it && Array.isArray(it.acceptable);
const multi = () => M.mode === 'multi';
const isHost = () => !multi() || Net.hostOf(room) === M.id;
const cur = () => S.players[S.cur];
const isMyTurn = () => { const p = cur(); return !!p && !p.ai && (!multi() || p.id === M.id); };
const canActAi = () => { const p = cur(); return !!p && p.ai && isHost(); };
const won = p => p.wedges.every(Boolean);
const save = () => {
  if (!S) return;
  if (multi()) Net.send(M.code, S, M.id);
  else St.save({ game: S });
};
const open = (id, v = true) => {
  $(id).classList.toggle('open', v);
  paused = !multi() && ($('pauseOverlay').classList.contains('open') || $('rulesOverlay').classList.contains('open'));
};
const later = (f, ms) => { const g = gen; setTimeout(function t() { if (g !== gen) return; if (paused) return void setTimeout(t, 200); f(); }, ms); };
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
const sv = (t, a, p) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (p) p.append(e); return e; };
const rand = n => Math.floor(Math.random() * n);

function newGame(ai, level) {
  let me = 'Toi';
  try { me = localStorage.getItem('mg_player_name') || me; } catch { }
  const base = [{ id: 'p0', name: me, ai: false, level: null }];
  for (let i = 1; i <= ai; i++) base.push({ id: 'p' + i, name: 'IA ' + i, ai: true, level });
  return {
    v: 1, cur: 0, phase: 'roll', dice: null, dests: [], pend: null, winner: null, used: [[], [], [], [], [], []],
    players: base.map(p => ({ ...p, pos: 'h', wedges: Array(6).fill(false), skill: p.ai ? AI.makeSkill(level) : Array(6).fill(0.5) })),
  };
}

const hexPt = (r, i) => { const a = (-120 + i * 60) * Math.PI / 180; return `${+(200 + r * Math.cos(a)).toFixed(2)},${+(200 + r * Math.sin(a)).toFixed(2)}`; };
const pie = (r, i) => {
  const a0 = (-90 + i * 60) * Math.PI / 180, a1 = a0 + Math.PI / 3, f = v => +v.toFixed(2);
  return `M0 0L${f(r * Math.cos(a0))} ${f(r * Math.sin(a0))}A${r} ${r} 0 0 1 ${f(r * Math.cos(a1))} ${f(r * Math.sin(a1))}Z`;
};

function buildBoard() {
  const b = $('board'); b.replaceChildren();
  const df = sv('defs', {}, b), rg = sv('radialGradient', { id: 'bg', cx: '50%', cy: '50%', r: '50%' }, df);
  sv('stop', { offset: '0%', 'stop-color': '#1d2540' }, rg);
  sv('stop', { offset: '100%', 'stop-color': '#0d1224' }, rg);
  const fl = sv('filter', { id: 'sh', x: '-20%', y: '-20%', width: '140%', height: '140%' }, df);
  sv('feDropShadow', { dx: 0, dy: 1.5, stdDeviation: 1.3, 'flood-color': '#000', 'flood-opacity': .55 }, fl);
  sv('circle', { cx: 200, cy: 200, r: 197, fill: 'url(#bg)', stroke: 'rgba(255,255,255,.3)', 'stroke-width': 2 }, b);
  sv('circle', { cx: 200, cy: 200, r: 188, fill: 'none', stroke: 'rgba(255,255,255,.08)', 'stroke-width': 1 }, b);
  sv('circle', { cx: 200, cy: 200, r: RR, fill: 'none', stroke: 'rgba(255,255,255,.12)', 'stroke-width': 14 }, b);
  for (let i = 0; i < 6; i++) {
    const a = (-90 + i * 60) * Math.PI / 180;
    sv('line', { x1: 200, y1: 200, x2: +(200 + RR * Math.cos(a)).toFixed(2), y2: +(200 + RR * Math.sin(a)).toFixed(2), stroke: 'rgba(255,255,255,.12)', 'stroke-width': 12 }, b);
  }
  const cg = sv('g', { filter: 'url(#sh)' }, b);
  for (const n of Object.values(NODES)) {
    const g = sv('g', { 'data-id': n.id, class: 'node' }, cg), t = `translate(${n.x} ${n.y}) rotate(${n.rot})`;
    if (n.type === 'h') {
      sv('polygon', { points: [0, 1, 2, 3, 4, 5].map(i => hexPt(44, i)).join(' '), fill: '#0b0f1d', stroke: '#f5c842', 'stroke-width': 2.5, 'stroke-linejoin': 'round' }, g);
      for (let i = 0; i < 6; i++) sv('polygon', { points: `200,200 ${hexPt(40, i)} ${hexPt(40, (i + 1) % 6)}`, fill: CATS[i].color, class: 'cell' }, g);
    } else if (n.type === 'j') {
      sv('circle', { cx: n.x, cy: n.y, r: 11, fill: '#fff6d8', class: 'cell jk' }, g);
      sv('text', { x: n.x, y: n.y + 5, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 800, fill: '#14161f' }, g).textContent = '?';
    } else {
      const w = 20, h = n.kind === 'rim' ? 21 : 20;
      sv('rect', { x: -w / 2, y: -h / 2, width: w, height: h, rx: 4.5, transform: t, fill: CATS[n.cat].color, class: 'cell' }, g);
      sv('rect', { x: -w / 2 + 2, y: -h / 2 + 2, width: w - 4, height: h - 4, rx: 3, transform: t, fill: 'none', class: 'hl' }, g);
    }
    sv('circle', { cx: n.x, cy: n.y, r: n.type === 'h' ? 44 : 14, class: 'hit' }, g);
  }
  const pg = sv('g', {}, b);
  pawns = S.players.map((_, i) => {
    const g = sv('g', { class: 'pawn' }, pg);
    sv('circle', { cy: 1.6, r: 11.5, class: 'ps' }, g);
    sv('circle', { r: 11, fill: PC[i], class: 'pr' }, g);
    g._s = CATS.map((_, j) => sv('path', { d: pie(6.5, j), fill: PC[i], stroke: PC[i], 'stroke-width': .6, 'stroke-linejoin': 'round' }, g));
    sv('circle', { r: 6.5, class: 'pi' }, g);
    return g;
  });
}

function infoText() {
  const p = cur(), h = isMyTurn();
  switch (S.phase) {
    case 'roll': return (!multi() && note) || (h ? 'À ton tour : lance le dé.' : `Au tour de ${p.name} : lance le dé…`);
    case 'move': return h ? `Tu as fait ${S.dice} : touche une case en surbrillance.` : `${p.name} a fait ${S.dice} et choisit sa case…`;
    case 'joker': return h ? 'Case joker : choisis la catégorie.' : `${p.name} choisit une catégorie…`;
    case 'hub': return won(p) ? (h ? 'Question finale : choisis ta catégorie.' : `${p.name} tente la question finale…`) : (h ? 'Au centre : choisis une catégorie manquante.' : `${p.name} choisit une catégorie…`);
    case 'question': return `Question de ${CATS[S.pend.cat].name}`;
    default: return '';
  }
}

function render() {
  const p = cur(), h = isMyTurn();
  $('wedges').replaceChildren(...S.players.map((q, i) => {
    const c = el('div', 'wc' + (i === S.cur && S.phase !== 'over' ? ' cur' : '')), d = el('span');
    c.style.setProperty('--pc', PC[i]);
    c.title = `${q.name} : ${q.wedges.filter(Boolean).length}/6 parts`;
    CATS.forEach((k, j) => { const m = el('em', q.wedges[j] ? 'on' : ''); m.style.setProperty('--c', k.color); d.append(m); });
    c.append(el('i'), el('b', '', q.name), d);
    return c;
  }));
  const move = S.phase === 'move' && !walking && h;
  document.querySelectorAll('#board .node').forEach(g => g.classList.toggle('dest', move && S.dests.includes(g.dataset.id)));
  pawns.forEach((g, i) => g._s.forEach((e, j) => { const on = S.players[i].wedges[j], f = on ? CATS[j].color : PC[i]; e.setAttribute('fill', f); e.setAttribute('stroke', on ? 'rgba(0,0,0,.55)' : f); }));
  if (!walking) pawns.forEach((g, i) => {
    const q = S.players[i], same = S.players.filter(x => x.pos === q.pos), o = (same.indexOf(q) - (same.length - 1) / 2) * 11, n = NODES[q.pos];
    g.style.transform = `translate(${n.x + o}px,${n.y}px)`;
    g.classList.toggle('cur', i === S.cur);
  });
  $('info').textContent = infoText();
  if (!rolling) $('dice').textContent = S.dice ?? '🎲';
  const ac = $('acts'); ac.replaceChildren();
  if (S.phase === 'roll' && h) { const b = el('button', 'btn-sky', 'Lancer le dé'); b.onclick = roll; ac.append(b); }
  if ((S.phase === 'joker' || S.phase === 'hub') && h) {
    const all = S.phase === 'joker' || won(p), grid = el('div', 'catgrid');
    CATS.forEach((k, i) => {
      if (!all && p.wedges[i]) return;
      const b = el('button', 'catbtn', `${k.icon} ${k.name}`);
      b.style.setProperty('--c', k.color); b.onclick = () => choose(i); grid.append(b);
    });
    ac.append(grid);
  }
  if (S.phase === 'question') renderQ(); else open('qOverlay', false);
  if (S.phase === 'over') {
    const w = S.players[S.winner], mine = w && w.id === M.id;
    const rk = S.players.map((q, i) => ({ q, i, n: q.wedges.filter(Boolean).length })).sort((x, y) => (y.i === S.winner) - (x.i === S.winner) || y.n - x.n);
    $('winTitle').textContent = mine ? '🏆 Tu as gagné la partie !' : `🏆 ${w ? w.name : 'Fin'} gagne la partie`;
    $('winTitle').classList.toggle('bad', !mine);
    $('winInfo').textContent = mine ? 'Les six parts et la question finale : bravo !' : 'Tu feras mieux la prochaine fois.';
    $('winRank').replaceChildren(...rk.map((r, k) => { const li = el('li'); li.append(el('span', '', `${k + 1}. ${r.q.name}`), el('span', '', `${r.n}/6`)); return li; }));
    $('winAgain').hidden = multi() && !isHost();
    open('winOverlay');
  } else if (!endOpen) open('winOverlay', false);
}

function renderQ() {
  const pd = S.pend, it = Q[pd.cat][pd.q], p = cur(), k = CATS[pd.cat], h = isMyTurn();
  $('qCat').textContent = `${k.icon} ${k.name}`; $('qCat').style.setProperty('--qc', k.color);
  $('qWho').textContent = pd.kind === 'final' ? (h ? 'Question finale' : `Question finale de ${p.name}`) : (h ? 'À toi de répondre' : `${p.name} répond…`);
  $('qText').textContent = it.question;
  if (isFree(it)) return renderFree(pd, it, h);
  $('qAns').dataset.k = '';
  $('qAns').replaceChildren(...pd.order.map((o, i) => {
    const ok = pd.order[i] === it.bonne;
    const b = el('button', 'ans' + (pd.pick !== null ? (ok ? ' ok' : i === pd.pick ? ' ko' : '') : ''), it.reponses[o]);
    b.disabled = !h || pd.pick !== null; b.onclick = () => answer(i);
    return b;
  }));
  open('qOverlay');
}

function live(v) {
  if (!multi()) return;
  liveV = v;
  if (liveT) return;
  liveT = setTimeout(() => {
    liveT = null;
    if (S && S.phase === 'question' && S.pend && S.pend.pick === null && isMyTurn()) { S.pend.txt = liveV.slice(0, 80); save(); }
  }, 80);
}

function renderFree(pd, it, h) {
  const box = $('qAns'), key = pd.cat + ':' + pd.q;
  if (pd.pick === null && h) {
    if (box.dataset.k === key && box.querySelector('input')) { open('qOverlay'); return; }
    box.dataset.k = key;
    const inp = el('input', 'qin'), ok = el('button', 'btn-sky', 'Valider');
    inp.type = 'text'; inp.maxLength = 80; inp.placeholder = 'Ta réponse…';
    inp.autocomplete = 'off'; inp.autocapitalize = 'none'; inp.spellcheck = false; inp.setAttribute('aria-label', 'Ta réponse');
    const go = () => { const v = inp.value.trim(); if (v) answerFree(v); };
    inp.value = pd.txt || '';
    inp.oninput = () => { ok.disabled = !inp.value.trim(); live(inp.value); };
    inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); go(); } };
    ok.disabled = !inp.value.trim(); ok.onclick = go;
    box.replaceChildren(inp, ok);
    open('qOverlay');
    setTimeout(() => inp.focus(), 60);
    return;
  }
  box.dataset.k = '';
  if (pd.pick === null) { box.replaceChildren(el('div', 'ans', pd.txt ? pd.txt + '▏' : '…')); open('qOverlay'); return; }
  const good = isCorrect(pd.txt || '', it.acceptable), kids = [el('div', 'ans ' + (good ? 'ok' : 'ko'), pd.txt || '—')];
  if (!good) kids.push(el('div', 'ans ok', `Bonne réponse : ${it.acceptable[0]}`));
  box.replaceChildren(...kids);
  open('qOverlay');
}

function step() {
  const p = cur(), h = isMyTurn(), aiTurn = canActAi();
  if (S.phase === 'move' && !S.dests.length && (h || aiTurn)) S.dests = [...reach(p.pos, S.dice).keys()];
  if (S.phase === 'question' && !Q[S.pend.cat][S.pend.q] && (h || aiTurn)) { S.pend = null; S.phase = 'roll'; }
  render();
  switch (S.phase) {
    case 'roll': if (aiTurn) later(roll, 900); break;
    case 'move':
      if (aiTurn) later(() => moveTo(AI.pickDest(p, S.dests, NODES)), 1000);
      else if (h && S.dests.length === 1) later(() => moveTo(S.dests[0]), 700);
      break;
    case 'joker': if (aiTurn) later(() => choose(AI.pickCat(p, 'joker')), 900); break;
    case 'hub': if (aiTurn) later(() => choose(AI.pickCat(p, won(p) ? 'final' : 'hub')), 900); break;
    case 'question':
      if (S.pend.pick !== null && (h || aiTurn)) { const it = Q[S.pend.cat][S.pend.q]; later(resolve, isFree(it) && !isCorrect(S.pend.txt || '', it.acceptable) ? 2600 : 1400); }
      else if (aiTurn && !aiTyping) later(aiAnswer, 1600);
      break;
  }
}

function roll() {
  if (S.phase !== 'roll' || rolling) return;
  rolling = true; note = '';
  if (multi()) {
    S.rolling = { i: S.cur, seq: (S.rolling?.seq || 0) + 1 };
    seenRollSeq = S.rolling.seq;
    save();
  }
  let k = 0;
  const g = gen, t = setInterval(() => {
    if (g !== gen) { clearInterval(t); rolling = false; return; }
    if (paused) return;
    $('dice').textContent = 1 + rand(6);
    if (++k < 8) return;
    clearInterval(t); rolling = false;
    S.rolling = null;
    S.dice = 1 + rand(6); S.dests = [...reach(cur().pos, S.dice).keys()]; S.phase = 'move';
    save(); step();
  }, 70);
}

function moveTo(id) {
  if (S.phase !== 'move' || walking || !S.dests.includes(id)) return;
  const p = cur(), path = reach(p.pos, S.dice).get(id) || [id], g = gen;
  walking = true;
  if (multi()) {
    S.moving = { i: S.cur, path, seq: (S.moving?.seq || 0) + 1 };
    seenMoveSeq = S.moving.seq;
    save();
  }
  render();
  let i = 0;
  const tick = () => {
    if (g !== gen) return;
    if (paused) { setTimeout(tick, 200); return; }
    if (i < path.length) {
      const n = NODES[path[i++]];
      pawns[S.cur].style.transform = `translate(${n.x}px,${n.y}px)`;
      setTimeout(tick, 220);
      return;
    }
    walking = false; cur().pos = id; S.dests = []; S.moving = null;
    const n = NODES[id];
    if (n.type === 'h') S.phase = 'hub';
    else if (n.type === 'j') S.phase = 'joker';
    else return ask(n.cat, 'q');
    save(); step();
  };
  tick();
}

$('board').onclick = e => {
  const g = e.target.closest('[data-id]');
  if (g && isMyTurn() && S.phase === 'move') moveTo(g.dataset.id);
};

function choose(c) {
  const p = cur();
  if (S.phase !== 'joker' && S.phase !== 'hub') return;
  ask(c, S.phase === 'joker' ? 'q' : won(p) ? 'final' : 'hub');
}

function ask(c, kind) {
  let pool = Q[c].map((_, i) => i).filter(i => !S.used[c].includes(i));
  if (!pool.length) { S.used[c] = []; pool = Q[c].map((_, i) => i); }
  const q = pool[rand(pool.length)], order = [0, 1, 2, 3];
  for (let i = 3; i > 0; i--) { const j = rand(i + 1);[order[i], order[j]] = [order[j], order[i]]; }
  S.used[c].push(q);
  S.pend = { cat: c, q, order, kind, pick: null };
  S.phase = 'question'; save(); step();
}

function answer(i) {
  if (S.phase !== 'question' || !isMyTurn() || S.pend.pick !== null) return;
  S.pend.pick = i; save(); step();
}
function answerFree(t) {
  if (S.phase !== 'question' || !isMyTurn() || S.pend.pick !== null) return;
  clearTimeout(liveT); liveT = null;
  S.pend.txt = String(t).trim().slice(0, 80); S.pend.pick = 0; save(); step();
}
function aiAnswer() {
  const pd = S.pend;
  if (S.phase !== 'question' || !pd || pd.pick !== null) return;
  const it = Q[pd.cat][pd.q];
  if (isFree(it)) {
    if (aiTyping) return;
    let target = it.acceptable[0];
    if (!AI.answers(cur(), pd.cat)) {
      const alts = Q[pd.cat].filter(x => x !== it).map(x => isFree(x) ? x.acceptable[0] : x.reponses[x.bonne]).filter(t => !isCorrect(t, it.acceptable));
      target = alts.length ? alts[rand(alts.length)] : 'Je ne sais pas';
    }
    aiTyping = true;
    const g = gen; let i = 0;
    const tick = () => {
      if (g !== gen || gone) { aiTyping = false; return; }
      if (paused) { setTimeout(tick, 200); return; }
      const q = S.pend;
      if (S.phase !== 'question' || !q || q.pick !== null) { aiTyping = false; return; }
      if (i < target.length) { q.txt = target.slice(0, ++i); save(); render(); setTimeout(tick, 90 + rand(80)); return; }
      aiTyping = false; q.pick = 0; save(); step();
    };
    tick();
    return;
  }
  const right = pd.order.indexOf(it.bonne), wrong = [0, 1, 2, 3].filter(x => x !== right);
  pd.pick = AI.answers(cur(), pd.cat) ? right : wrong[rand(3)];
  save(); step();
}

function resolve() {
  const pd = S.pend;
  if (S.phase !== 'question' || !pd || pd.pick === null) return;
  const p = cur(), it = Q[pd.cat][pd.q], k = CATS[pd.cat].name;
  const ok = isFree(it) ? isCorrect(pd.txt || '', it.acceptable) : pd.order[pd.pick] === it.bonne;
  S.pend = null;
  if (!ok) { note = ''; return endTurn(`${p.ai ? p.name : 'Tu'} ${p.ai ? 'se trompe' : 'te trompes'}.`); }
  if (pd.kind === 'final') { S.winner = S.cur; S.phase = 'over'; save(); return step(); }
  const gain = !p.wedges[pd.cat];
  p.wedges[pd.cat] = true; S.phase = 'roll'; S.dice = null;
  note = gain ? `Part « ${k} » gagnée ! ${p.ai ? p.name + ' rejoue' : 'Rejoue'}.` : `Bonne réponse, part déjà acquise. ${p.ai ? p.name + ' rejoue' : 'Rejoue'}.`;
  save(); step();
}

function endTurn(msg) {
  S.cur = (S.cur + 1) % S.players.length; S.phase = 'roll'; S.dice = null; S.pend = null; S.dests = [];
  const n = cur();
  note = `${msg} ${n.ai ? 'Au tour de ' + n.name + '.' : 'À toi de jouer.'}`;
  save(); step();
}

function finish() {
  if (endOpen || !S) return;
  endOpen = true; clearTimeout(absT);
  const rk = S.players.map((q, i) => ({ q, i, n: q.wedges.filter(Boolean).length })).sort((x, y) => y.n - x.n);
  $('winTitle').textContent = 'Partie terminée';
  $('winTitle').classList.toggle('bad', rk[0]?.q.id !== M.id);
  $('winInfo').textContent = 'Un joueur a quitté la partie.';
  $('winRank').replaceChildren(...rk.map((r, k) => { const li = el('li'); li.append(el('span', '', `${k + 1}. ${r.q.name}`), el('span', '', `${r.n}/6`)); return li; }));
  $('winAgain').hidden = true;
  open('winOverlay');
}

function normGame(g) {
  if (!g || !Array.isArray(g.players)) return null;
  return {
    ...g,
    dests: Array.isArray(g.dests) ? g.dests : [],
    used: Array.from({ length: 6 }, (_, i) => Array.isArray(g.used?.[i]) ? g.used[i] : []),
    pend: g.pend ? { ...g.pend, pick: g.pend.pick ?? null } : null,
    winner: g.winner ?? null,
    players: g.players.map(p => ({
      ...p,
      wedges: Array.from({ length: 6 }, (_, j) => !!p.wedges?.[j]),
      skill: Array.from({ length: 6 }, (_, j) => Number(p.skill?.[j] ?? 0.5)),
    })),
  };
}

function restart() {
  gen++; aiTyping = false; rolling = false; walking = false; note = ''; endOpen = false;
  if (multi()) {
    if (!isHost() || !room) return;
    const humans = Object.values(room.players || {}).map(p => ({ id: p.id, name: p.name || 'Joueur', ai: false, level: null }));
    const extraAi = Math.min(S?.aiCount || 0, Math.max(0, 6 - humans.length));
    const lv = S?.aiLevel || 'moyen';
    const players = [...humans];
    for (let i = 1; i <= extraAi; i++) players.push({ id: 'ai' + i, name: 'IA ' + i, ai: true, level: lv });
    S = {
      v: 1, cur: Math.floor(Math.random() * players.length), phase: 'roll', dice: null, dests: [], pend: null, winner: null, used: [[], [], [], [], [], []],
      aiCount: extraAi, aiLevel: lv,
      players: players.map(p => ({ ...p, pos: 'h', wedges: Array(6).fill(false), skill: p.ai ? AI.makeSkill(lv) : Array(6).fill(0.5) })),
    };
    ['winOverlay', 'qOverlay', 'pauseOverlay'].forEach(i => open(i, false));
    buildBoard(); save(); step();
    return;
  }
  S = newGame(S.players.length - 1, S.players[1].level || 'moyen');
  ['winOverlay', 'qOverlay', 'pauseOverlay'].forEach(i => open(i, false));
  save(); buildBoard(); step();
}

async function quit() {
  gone = true; clearTimeout(absT);
  if (multi()) {
    try { await Promise.race([Net.leave(M.code), new Promise(r => setTimeout(r, 3000))]); } catch { }
    Ms.clear();
  }
  location.href = 'index.html';
}
function out(msg) {
  if (gone) return; gone = true; Ms.clear(); $('info').textContent = msg;
  setTimeout(() => { location.href = 'index.html'; }, 1500);
}

$('backBtn').onclick = () => { if (!multi() || S?.phase === 'over' || endOpen || confirm('Quitter la partie ?')) quit(); };
$('rulesBtn').onclick = () => open('rulesOverlay');
$('rulesClose').onclick = () => open('rulesOverlay', false);
$('pauseBtn').onclick = () => { $('restartBtn').hidden = multi(); open('pauseOverlay'); };
$('resumeBtn').onclick = () => open('pauseOverlay', false);
$('restartBtn').onclick = () => { open('pauseOverlay', false); restart(); };
$('menuBtn').onclick = $('winMenu').onclick = quit;
$('winAgain').onclick = restart;

function onRoom(d) {
  if (gone) return;
  if (!d) return S ? finish() : out('La room a été fermée.');
  room = d;
  if (!d.players?.[M.id]) {
    if (d.status !== 'end' && !rj) { rj = true; Net.join(M.code, M.name).then(e => e && out(e)).finally(() => { rj = false; }); }
    return;
  }
  if (d.status === 'lobby' || !d.game) return out('');
  const g = normGame(d.game);
  if (!g) return out('Partie invalide.');
  const first = !S || S.players.length !== g.players.length;
  S = g;
  endOpen = false;
  if (first) {
    seenRollSeq = g.rolling?.seq || 0;
    seenMoveSeq = g.moving?.seq || 0;
    buildBoard();
  } else {
    if (g.rolling && g.rolling.seq !== seenRollSeq && !rolling) {
      seenRollSeq = g.rolling.seq;
      const seqGen = gen;
      rolling = true;
      let k = 0;
      const t = setInterval(() => {
        if (seqGen !== gen || gone) { clearInterval(t); rolling = false; return; }
        $('dice').textContent = 1 + rand(6);
        if (++k < 8) return;
        clearInterval(t);
        rolling = false;
        render();
      }, 70);
    }
    if (g.moving && g.moving.seq !== seenMoveSeq && Array.isArray(g.moving.path) && pawns[g.moving.i] && !walking) {
      seenMoveSeq = g.moving.seq;
      const mv = g.moving, seqGen = gen;
      walking = true;
      render();
      let idx = 0;
      const walkTick = () => {
        if (seqGen !== gen || gone) { walking = false; return; }
        if (idx < mv.path.length) {
          const nd = NODES[mv.path[idx++]];
          if (nd && pawns[mv.i]) pawns[mv.i].style.transform = `translate(${nd.x}px,${nd.y}px)`;
          setTimeout(walkTick, 220);
          return;
        }
        walking = false;
        step();
      };
      walkTick();
      return;
    }
  }
  step();
  if (d.status === 'end') return finish();
  const humans = g.players.filter(p => !p.ai).map(p => p.id);
  if (humans.some(i => !d.players[i])) absT = absT || setTimeout(finish, 6000);
  else { clearTimeout(absT); absT = 0; }
}

const hudEl = document.querySelector('.hud'), hudRight = document.querySelector('.hud-right'), wedgesEl = $('wedges'), plEl = $('pl');
function syncWedgesSlot() {
  if (!hudEl || !hudRight || !wedgesEl || !plEl) return;
  if (window.matchMedia('(max-width: 720px)').matches) {
    if (wedgesEl.parentNode !== plEl) plEl.append(wedgesEl);
  } else if (wedgesEl.parentNode !== hudEl) {
    hudEl.insertBefore(wedgesEl, hudRight);
  }
}
syncWedgesSlot();
window.addEventListener('resize', syncWedgesSlot);

(async function init() {
  try {
    const all = await (await fetch(new URL('./data/questions.json', import.meta.url))).json();
    Q = CATS.map(c => all.filter(x => x.categorie === c.name));
    if (Q.some(a => a.length < 10)) throw new Error();
  } catch { $('info').textContent = 'Impossible de charger les questions.'; return; }

  if (QP.get('mode') === 'multi') {
    const sv = Ms.load(), code = QP.get('room') || sv?.roomId;
    if (!code) return out('');
    Net = await import('./net.js');
    if (!(await Net.init())) return out('Multijoueur indisponible hors ligne.');
    let me = ''; try { me = localStorage.getItem(NAME_KEY) || ''; } catch { }
    M = { mode: 'multi', code, id: Net.F.uid, name: me || 'Joueur' };
    $('info').textContent = 'Connexion…';
    const err = await Net.join(code, M.name);
    if (err) return out(err);
    Ms.save({ mode: 'multi', roomId: code, playerId: M.id });
    Net.watch(code, onRoom);
    setInterval(() => { if (!gone && room?.players?.[M.id] && beatN++ % 3 === 0) Net.beat(M.code, room); }, 5000);
    return;
  }

  const d = St.load(), set = d ? d.settings : { ai: 3, level: 'moyen' };
  if (QP.has('new') || !d || !d.game) {
    S = newGame(set.ai, set.level);
    history.replaceState(null, '', 'game.html');
    save();
  } else S = d.game;
  S.used = Array.from({ length: 6 }, (_, c) => (Array.isArray(S.used?.[c]) ? S.used[c] : []).filter(i => Number.isInteger(i) && i >= 0 && i < Q[c].length));
  buildBoard(); step();
})();
