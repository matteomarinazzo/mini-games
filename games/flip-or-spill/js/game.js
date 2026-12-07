const K = 'flip-or-spill', ALL = ['gentil', 'taquin', 'trash', 'sexy', 'profond'];
const LAB = { gentil: 'Chill', taquin: 'Roast', trash: 'Sans filtre', sexy: 'Spicy', profond: 'Profond' };
const SIDE = { pile: 'Pile', face: 'Face' };
const STEP = { setup: 'Réglage', spin: 'Tirage', pass: 'Téléphone', ask: 'Question', pick: 'Côté', coin: 'Pièce', reveal: 'Résultat' };
const P = new URLSearchParams(location.search);
const MAXN = 20, MINN = 3, MAXL = 16, ROW = 64;

import { cacheOf, startParty, pickQuestion, toss } from './net.js';
const $ = id => document.getElementById(id);
const St = {
  load: () => { try { const o = JSON.parse(localStorage.getItem(K)); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch { return {}; } },
  save: o => { try { localStorage.setItem(K, JSON.stringify(o)); } catch {} },
};
const D = St.load();
D.names = Array.isArray(D.names) ? D.names.filter(n => typeof n === 'string') : [];
D.cats = Array.isArray(D.cats) ? ALL.filter(c => D.cats.includes(c)) : ALL.slice();
cacheOf(D);
const save = () => { D.v = 1; St.save(D); };

const Q = {}, byCat = {};
let T = [];
const later = (f, ms) => { T.push(setTimeout(f, ms)); };
const stop = () => { T.forEach(clearTimeout); T = []; };
const rnd = n => Math.floor(Math.random() * n);
const shuffle = a => { const r = a.slice(); for (let i = r.length - 1; i > 0; i--) { const j = rnd(i + 1); [r[i], r[j]] = [r[j], r[i]]; } return r; };
const open = (id, v = true) => $(id).classList.toggle('open', v);

function el(t, c, x) {
  const e = document.createElement(t);
  if (c) e.className = c;
  if (x !== undefined) e.textContent = x;
  return e;
}
function btn(label, fn, c = 'btn-main') {
  const b = el('button', c, label);
  b.type = 'button';
  b.onclick = fn;
  return b;
}
function bigName(lead, name) {
  const p = el('p', 'lead', lead);
  p.append(el('strong', 'big', name));
  return p;
}

async function loadQuestions() {
  try {
    const r = await fetch(new URL('data/questions.json', import.meta.url));
    const j = await r.json();
    for (const c of j.categories) {
      byCat[c.id] = c;
      for (const q of c.questions) Q[q.id] = { text: q.text, cat: c.id };
    }
  } catch {}
}

function validGame(g) {
  if (!g || typeof g !== 'object' || !STEP[g.screen] || g.screen === 'setup') return false;
  if (D.names.length < MINN || !D.names.includes(g.who) || !Q[g.q]) return false;
  if (['pick', 'coin', 'reveal'].includes(g.screen) && !D.names.includes(g.pick)) return false;
  if (['coin', 'reveal'].includes(g.screen) && !(SIDE[g.res] && SIDE[g.side])) return false;
  return true;
}

function draw() {
  const g = D.game, pool = D.names.filter(n => n !== g.who), ws = pool.length ? pool : D.names;
  const who = ws[rnd(ws.length)];
  const all = D.cats.flatMap(c => (byCat[c] ? byCat[c].questions.map(q => q.id) : []));
  const r = pickQuestion(all, g.used, D.posees, D.parties);
  g.used = r.used;
  Object.assign(g, { screen: 'spin', who, q: r.q, pick: '', side: '', res: '' });
  save();
  render();
}
const go = (s, p = {}) => { Object.assign(D.game, p, { screen: s }); save(); render(); };

function setup(v) {
  const w = el('div', 'setup');
  const nb = el('section', 'box');
  nb.append(el('h3', '', 'Prénoms'));
  const row = el('div', 'add-row'), input = el('input');
  input.type = 'text'; input.maxLength = MAXL; input.placeholder = 'Prénom'; input.autocomplete = 'off';
  const msg = el('p', 'err');
  const add = () => {
    const n = input.value.trim();
    if (!n) { msg.textContent = 'Écris un prénom.'; return; }
    if (n.length > MAXL) { msg.textContent = '16 caractères au maximum.'; return; }
    if (D.names.some(x => x.toLocaleLowerCase() === n.toLocaleLowerCase())) { msg.textContent = 'Ce prénom est déjà dans la liste.'; return; }
    if (D.names.length >= MAXN) { msg.textContent = '20 prénoms au maximum.'; return; }
    D.names.push(n);
    save();
    render(true);
  };
  input.onkeydown = e => { if (e.key === 'Enter') add(); };
  row.append(input, btn('Ajouter', add));
  const chips = el('div', 'chips');
  for (const n of D.names) {
    const c = el('div', 'chip');
    const x = el('button', '', '✕');
    x.type = 'button';
    x.setAttribute('aria-label', `Retirer ${n}`);
    x.onclick = () => { D.names = D.names.filter(m => m !== n); save(); render(); };
    c.append(el('span', '', n), x);
    chips.append(c);
  }
  nb.append(row, msg, chips, el('p', 'note', `${D.names.length} / ${MAXN} prénoms · ${MINN} minimum`));

  const cb = el('section', 'box');
  cb.append(el('h3', '', 'Catégories'));
  const cats = el('div', 'cats');
  for (const id of ALL) {
    const l = el('label', 'check'), i = document.createElement('input');
    i.type = 'checkbox'; i.checked = D.cats.includes(id);
    i.onchange = () => { D.cats = ALL.filter(c => (c === id ? i.checked : D.cats.includes(c))); save(); render(); };
    l.append(i, LAB[id]);
    cats.append(l);
  }
  cb.append(cats);

  const ready = D.names.length >= MINN && D.cats.length > 0 && Object.keys(byCat).length > 0;
  const start = btn('Commencer', () => {
    if (!ready) return;
    startParty(D);
    D.game = { used: [], who: '' };
    draw();
  });
  start.disabled = !ready;
  const hint = el('p', 'note', D.names.length < MINN ? 'Ajoute au moins 3 prénoms.' : !D.cats.length ? 'Coche au moins une catégorie.' : '');
  const fin = el('div', 'full');
  fin.style.cssText = 'display:flex;flex-direction:column;gap:8px;align-items:center';
  fin.append(start, hint);
  w.append(nb, cb, fin);
  v.append(w);
}

function spin(v, g) {
  const n = D.names.length, target = 4 * n + D.names.indexOf(g.who);
  const box = el('div', 'reel'), tr = el('div', 'track');
  for (let i = 0; i < 6 * n; i++) tr.append(el('div', 'item', D.names[i % n]));
  tr.style.setProperty('--end', `${-(target - 1) * ROW}px`);
  box.append(tr);
  v.append(el('p', 'lead', 'Tirage au sort…'), box);
  const done = () => go('pass');
  tr.addEventListener('animationend', () => later(done, 600));
  later(done, 4500);
}

function pass(v, g) {
  v.append(bigName('Passe le téléphone à ', g.who), btn('J’ai le téléphone', () => go('ask')));
}

function ask(v, g) {
  D.posees[g.q] = D.parties;
  save();
  v.append(el('div', 'tag', LAB[Q[g.q].cat]), el('div', 'qcard', Q[g.q].text), el('p', 'lead', 'Qui ?'));
  const o = el('div', 'opts');
  for (const n of D.names) o.append(btn(n, () => go('pick', { pick: n }), 'opt'));
  v.append(o);
}

function pick(v, g) {
  v.append(bigName('', g.pick), el('p', 'lead', 'Pile ou Face ?'));
  const o = el('div', 'opts');
  for (const s of ['pile', 'face']) {
    const b = btn(SIDE[s], () => { g.side = s; save(); render(); }, 'opt' + (g.side === s ? ' on' : ''));
    o.append(b);
  }
  v.append(o);
  if (g.side) v.append(btn('Lancer la pièce', () => go('coin', { res: toss(g.side) })));
}

function coin(v, g) {
  const c = coinEl(g.res);
  v.append(c, el('p', 'lead', `${g.pick} a choisi ${SIDE[g.side]}`));
  const done = () => go('reveal');
  c.querySelector('.coin').addEventListener('animationend', () => later(done, 600));
  later(done, 2400);
}

function reveal(v, g) {
  const same = g.side === g.res;
  v.append(bigName('', g.pick), el('p', 'lead', `La pièce est tombée sur ${SIDE[g.res]}.`));
  if (same) v.append(el('p', 'lead', 'La question reste cachée.'));
  else v.append(el('div', 'tag', LAB[Q[g.q].cat]), el('div', 'qcard', Q[g.q].text), el('p', 'lead', 'Lis la question à voix haute.'));
  const b = btn('Continuer', draw);
  b.hidden = true;
  v.append(b);
  later(() => { b.hidden = false; }, 1200);
}

const VIEWS = { setup, spin, pass, ask, pick, coin, reveal };
function render(focus) {
  stop();
  const v = $('view'), g = D.game, s = g ? g.screen : 'setup';
  v.replaceChildren();
  $('tn').textContent = STEP[s];
  VIEWS[s](v, g);
  if (focus) v.querySelector('input[type=text]')?.focus();
}

let cfm = null;
function confirmBox(title, text, ok, fn) {
  $('cfmTitle').textContent = title;
  $('cfmText').textContent = text;
  $('cfmOk').textContent = ok;
  cfm = fn;
  open('confirmOverlay');
}
$('cfmCancel').onclick = () => { cfm = null; open('confirmOverlay', false); };
$('cfmOk').onclick = () => { const f = cfm; cfm = null; open('confirmOverlay', false); if (f) f(); };
const quit = () => { D.game = null; save(); location.href = 'index.html'; };
const leave = () => {
  if (D.game) confirmBox('Quitter la manche ?', 'La manche en cours sera perdue. Les prénoms restent enregistrés.', 'Quitter', quit);
  else quit();
};
$('backBtn').onclick = leave;
$('menuBtn').onclick = () => { open('pauseOverlay', false); leave(); };
$('rulesBtn').onclick = () => open('rulesOverlay');
$('rulesClose').onclick = () => open('rulesOverlay', false);
$('pauseBtn').onclick = () => open('pauseOverlay');
$('resumeBtn').onclick = () => open('pauseOverlay', false);
$('restartBtn').onclick = () => {
  open('pauseOverlay', false);
  confirmBox('Recommencer ?', 'Les prénoms et la manche seront effacés.', 'Recommencer', () => { D.names = []; D.game = null; save(); render(); });
};

const RSTEP = { ready: 'Attente', spin: 'Tirage', pick: 'Question', picked: 'Choix', choose: 'Côté', coin: 'Pièce', result: 'Résultat' };
let rdy = false, Net = null, room = null, me = '', rc = '', rname = '', rsig = '', rj = false, gone = false, sawPlay = false, selSide = '', selR = null, wk = '', drvKey = '', drvT = 0;
const nameOf = (n, id) => n.players[id]?.name || 'Joueur';
const nap = ms => new Promise(r => setTimeout(r, ms));

function reelEl(names, idx) {
  const n = names.length, target = 4 * n + Math.max(0, idx);
  const box = el('div', 'reel'), tr = el('div', 'track');
  for (let i = 0; i < 6 * n; i++) tr.append(el('div', 'item', names[i % n]));
  tr.style.setProperty('--end', `${-(target - 1) * ROW}px`);
  box.append(tr);
  return box;
}
const LAY = 12;
function coinEl(res) {
  const st = el('div', 'coin-stage'), wrap = el('div', 'coin-wrap'), c = el('div', 'coin');
  c.style.setProperty('--end', res === 'pile' ? '1080deg' : '1260deg');
  for (let i = 0; i < LAY; i++) {
    const e = el('div', 'edge');
    e.style.transform = `translateZ(calc(var(--th) * ${((i / (LAY - 1) - 0.5) * 0.9).toFixed(3)}))`;
    c.append(e);
  }
  const f = el('div', 'face front'), b = el('div', 'face back');
  f.append(el('span', '', 'Pile'));
  b.append(el('span', '', 'Face'));
  c.append(f, b);
  wrap.append(c);
  st.append(el('div', 'coin-shadow'), wrap);
  return st;
}
function qBlock(n) {
  const q = Q[n.questionId];
  return [el('div', 'tag', q ? LAB[q.cat] : ''), el('div', 'qcard', q ? q.text : '')];
}

const RV = {
  ready: v => { v.append(el('p', 'lead', 'En attente des joueurs…')); },
  spin: (v, n, a) => {
    v.append(el('p', 'lead', 'Tirage au sort…'), reelEl(a.map(p => p.name), a.findIndex(p => p.id === n.targetId)));
  },
  pick: (v, n, a) => {
    if (n.targetId === me) {
      v.append(...qBlock(n), el('p', 'lead', 'Qui ?'));
      if (n.pickId) { v.append(el('p', 'lead', 'Choix envoyé.')); return; }
      const o = el('div', 'opts');
      for (const p of a) o.append(btn(p.name, () => { if (!room.pickId) Net.put(rc, { pickId: p.id }); }, 'opt'));
      v.append(o);
    } else v.append(bigName('', nameOf(n, n.targetId)), el('p', 'lead', 'répond…'));
  },
  picked: (v, n) => { v.append(bigName('', nameOf(n, n.pickId))); },
  choose: (v, n) => {
    if (n.targetId !== me) { v.append(el('p', 'lead', `${nameOf(n, n.targetId)} choisit`)); return; }
    if (selR !== n.roundId) { selR = n.roundId; selSide = ''; }
    v.append(el('p', 'lead', 'Pile ou Face ?'));
    if (n.side) return;
    const o = el('div', 'opts');
    for (const s of ['pile', 'face']) o.append(btn(SIDE[s], () => { selSide = s; drawRoom(room, true); }, 'opt' + (selSide === s ? ' on' : '')));
    v.append(o);
    if (selSide) v.append(btn('Lancer la pièce', () => { if (!room.side) Net.put(rc, { side: selSide }); }));
  },
  coin: (v, n) => {
    if (!n.coin) { v.append(el('p', 'lead', '…')); return; }
    v.append(coinEl(n.coin), el('p', 'lead', `${nameOf(n, n.targetId)} a choisi ${SIDE[n.side] || ''}`));
  },
  result: (v, n) => {
    const same = n.side === n.coin;
    v.append(bigName('', nameOf(n, n.pickId)), el('p', 'lead', `La pièce est tombée sur ${SIDE[n.coin] || ''}.`));
    if (same) v.append(el('p', 'lead', 'La question reste cachée.'));
    else v.append(...qBlock(n));
    if (n.continueBy) return;
    const b = btn('Continuer', () => {
      if (room.continueBy) return;
      b.remove();
      Net.put(rc, { continueBy: me });
    });
    b.hidden = true;
    v.append(b);
    later(() => { b.hidden = false; }, 1200);
  },
};

function drawRoom(n, force) {
  const a = Net.actives(n);
  const sig = [n.phase, n.roundId, n.targetId, n.pickId, n.side, n.coin, n.continueBy, n.questionId, n.phase === 'pick' || n.phase === 'choose' ? a.map(p => p.id).join() : '', n.phase === 'choose' ? selSide : ''].join('|');
  if (!force && sig === rsig) return;
  rsig = sig;
  stop();
  const v = $('view');
  v.replaceChildren();
  $('tn').textContent = RSTEP[n.phase] || '';
  if (RV[n.phase]) RV[n.phase](v, n, a);
}

async function nextRound(n) {
  const t = { parties: D.parties, posees: { ...D.posees } };
  const e = await Net.next(rc, n, t);
  if (!e) { D.posees = t.posees; save(); }
}
function once(key, fn) {
  if (wk === key) return;
  wk = key;
  fn();
}
function sched(key, ms, fn) {
  if (drvKey === key) return;
  clearTimeout(drvT);
  drvKey = key;
  drvT = setTimeout(() => {
    if (room && `${room.roundId}:${room.phase}` === key && Net.leaderOf(room) === me) fn();
  }, ms);
}
function drive(n) {
  if (Net.leaderOf(n) !== me) { clearTimeout(drvT); drvKey = ''; return; }
  if (n.phase === 'lobby') return;
  const ids = Net.actives(n).map(p => p.id), has = id => ids.includes(id), k = `${n.roundId}:${n.phase}`;
  if (ids.length < 3) { once(`lobby:${n.roundId}`, () => Net.toLobby(rc, n)); return; }
  if (n.phase === 'ready') { if (Net.actives(n).every(p => p.ready)) once(`rd:${n.roundId}`, () => Net.put(rc, { phase: 'spin' })); return; }
  const need = n.phase === 'spin' || n.phase === 'pick' || n.phase === 'picked' || n.phase === 'choose' ? n.targetId : null;
  if ((need && !has(need)) || (n.phase === 'pick' && n.pickId && !has(n.pickId))) { once(`next:${n.roundId}`, () => nextRound(n)); return; }
  if (n.phase === 'spin') sched(k, 3600, () => Net.put(rc, { phase: 'pick' }));
  else if (n.phase === 'pick') { if (n.pickId) once(`pk:${n.roundId}`, () => Net.put(rc, { phase: 'picked' })); }
  else if (n.phase === 'picked') sched(k, 1200, () => Net.put(rc, { phase: 'choose' }));
  else if (n.phase === 'choose') { if (n.side) once(`co:${n.roundId}`, () => Net.put(rc, n.coin ? { phase: 'coin' } : { coin: toss(n.side), phase: 'coin' })); }
  else if (n.phase === 'coin') sched(k, 1800, () => Net.put(rc, { phase: 'result' }));
  else if (n.phase === 'result') { if (n.continueBy) once(`nx:${n.roundId}`, () => nextRound(n)); }
}

function out(search, clear) {
  if (gone) return;
  gone = true;
  stop();
  clearTimeout(drvT);
  if (clear) { D.online = { name: rname }; save(); }
  location.href = 'index.html' + (search || '');
}

function onRoomSnap(d) {
  if (gone) return;
  const n = Net.norm(d);
  if (!n) { out('', true); return; }
  const p = n.players[me];
  if (!p) {
    if (!rj) { rj = true; Net.join(rc, rname, { game: true, joinedAt: D.online?.joinedAt }).then(e => { if (e) out('', true); }).finally(() => { rj = false; }); }
    return;
  }
  if (p.away) { out(''); return; }
  if (n.phase === 'lobby') { out(sawPlay ? '?info=pas-assez' : ''); return; }
  sawPlay = true;
  if (n.phase === 'ready' && !p.ready && !rdy) { rdy = true; Net.put(rc, { [`players/${me}/ready`]: true }); }
  if (p.joinedAt !== D.online?.joinedAt) { D.online = { ...(D.online || {}), joinedAt: p.joinedAt }; save(); }
  room = n;
  if (Net.leaderOf(n) === me && n.leaderId !== me) Net.claim(rc);
  drawRoom(n);
  drive(n);
}

async function quitRoom() {
  gone = true;
  stop();
  clearTimeout(drvT);
  try { await Promise.race([Net.away(rc), nap(2500)]); } catch {}
  await Promise.race([Net.detach(), nap(1200)]);
  location.href = 'index.html';
}
function leaveRoom() {
  if (room && room.phase !== 'lobby') confirmBox('Quitter la manche ?', 'Tu retournes au salon. La manche continue sans toi.', 'Quitter', quitRoom);
  else quitRoom();
}

async function roomInit() {
  $('restartBtn').hidden = true;
  const ul = document.querySelector('#rulesOverlay ul');
  ul.replaceChildren(...['Le leader lance la manche.', 'Chacun voit son écran.', 'On désigne un prénom, qui choisit Pile ou Face.', 'La pièce décide si la question s’affiche.'].map(t => el('li', '', t)));
  $('backBtn').onclick = leaveRoom;
  $('menuBtn').onclick = () => { open('pauseOverlay', false); leaveRoom(); };
  $('tn').textContent = '…';
  await loadQuestions();
  Net = await import('./net.js');
  rc = P.get('room') || D.online?.roomId || '';
  rname = D.online?.name || '';
  if (!rc || !rname || !(await Net.init())) { out('', !rc || !rname); return; }
  me = Net.F.uid;
  const err = await Net.join(rc, rname, { game: true, joinedAt: D.online?.joinedAt });
  if (err) { out('', true); return; }
  D.online = { ...(D.online || {}), roomId: rc, playerId: me };
  save();
  Net.watch(rc, onRoomSnap);
  setInterval(() => { if (!gone && room?.players?.[me]) Net.beat(rc, room); }, 15000);
}

if (P.get('mode') === 'room') roomInit();
else {
  (async () => {
    await loadQuestions();
    if (!validGame(D.game)) D.game = null;
    else D.game.used = Array.isArray(D.game.used) ? D.game.used : [];
    save();
    render();
  })();
}
