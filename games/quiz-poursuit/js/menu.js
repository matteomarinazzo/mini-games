import * as St from './core/storage.js';
import * as AI from './core/ai.js';

const $ = id => document.getElementById(id), NAME_KEY = 'mg_player_name', MULTI_KEY = 'quiz-poursuit-multi', PAGE = 8;
const Ms = {
  load: () => { try { return JSON.parse(sessionStorage.getItem(MULTI_KEY)) || null; } catch { return null; } },
  save: o => { try { sessionStorage.setItem(MULTI_KEY, JSON.stringify(o)); } catch {} },
  clear: () => { try { sessionStorage.removeItem(MULTI_KEY); } catch {} },
};

const d = St.load() || { settings: { ai: 3, level: 'moyen' }, game: null };
let ai = d.settings.ai, level = d.settings.level, waitAi = 0, waitLevel = level;

function mark() {
  for (const b of $('aiCount').children) b.classList.toggle('active', +b.dataset.v === ai);
  for (const b of $('aiLevel').children) b.classList.toggle('active', b.dataset.v === level);
}
$('aiCount').onclick = e => {
  const b = e.target.closest('[data-v]');
  if (b) { ai = +b.dataset.v; mark(); St.save({ settings: { ai, level } }); }
};
$('aiLevel').onclick = e => {
  const b = e.target.closest('[data-v]');
  if (b) { level = b.dataset.v; mark(); St.save({ settings: { ai, level } }); }
};
mark();

$('startBtn').onclick = () => {
  Ms.clear();
  St.save({ settings: { ai, level }, game: null });
  location.href = 'game.html?new=1';
};

const tabs = { solo: [$('tabSolo'), $('soloOptions')], multi: [$('tabMulti'), $('multiOptions')] };
const subs = { create: [$('subCreate'), $('createSection')], join: [$('subJoin'), $('joinSection')] };
const nameIn = $('playerNameInput');
let Net = null, tab = 'solo', cur = null, room = null, unsub = null, hb = null, stopPub = null, busy = false, going = false, pubs = [], page = 0, lastN = -1;

async function net() {
  Net = Net || await import('./net.js');
  return (await Net.init()) ? Net : null;
}
function switchTab(t) {
  tab = t;
  for (const k in tabs) { tabs[k][0].classList.toggle('active', k === t); tabs[k][1].style.display = k === t ? 'flex' : 'none'; }
  if (t === 'multi') watchPub();
}
function switchSub(s) {
  for (const k in subs) { subs[k][0].classList.toggle('active', k === s); subs[k][1].style.display = k === s ? 'flex' : 'none'; }
}
for (const k in tabs) tabs[k][0].onclick = () => switchTab(k);
for (const k in subs) subs[k][0].onclick = () => switchSub(k);

try { nameIn.value = localStorage.getItem(NAME_KEY) || ''; } catch {}
nameIn.oninput = () => {
  const n = nameIn.value.trim();
  if (n) { nameIn.style.borderColor = ''; try { localStorage.setItem(NAME_KEY, n); } catch {} }
};
function getName() {
  const n = nameIn.value.trim();
  if (!n) { switchTab('multi'); nameIn.focus(); nameIn.style.borderColor = 'var(--rose)'; return null; }
  try { localStorage.setItem(NAME_KEY, n); } catch {}
  return n;
}
$('roomCodeInput').oninput = e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-HJ-NP-Z2-9]/g, '').slice(0, 6); };

async function watchPub() {
  if (stopPub) return;
  stopPub = 1;
  const N = await net();
  if (!N) { stopPub = null; return; }
  stopPub = N.watchPublic(l => { pubs = l; renderPub(); });
}
setInterval(() => { if (!stopPub && tab === 'multi') watchPub(); }, 4000);
function renderPub() {
  const total = pubs.length, pages = Math.max(1, Math.ceil(total / PAGE));
  page = Math.max(0, Math.min(page, pages - 1));
  for (const b of [$('pubBadge'), $('multiPubBadge')]) { b.textContent = total; b.hidden = !total; }
  $('pubCount').textContent = `${total} en ligne`;
  $('pubPrev').disabled = page === 0; $('pubNext').disabled = page >= pages - 1;
  $('pubPage').textContent = `Page ${page + 1} / ${pages}`;
  const el = $('pubList'); el.replaceChildren();
  if (!total) {
    el.innerHTML = '<div class="pub-empty"><i>🧀</i><p>Aucune room publique.</p><small>Crée une room publique pour être rejoint.</small></div>';
    return;
  }
  for (const r of pubs.slice(page * PAGE, page * PAGE + PAGE)) {
    const c = document.createElement('button');
    c.type = 'button'; c.className = 'pub-card';
    c.innerHTML = '<div class="pub-card-left"><span class="pub-host-name"></span><div class="pub-card-meta"><span class="pub-code"></span><span class="pub-n"></span></div></div><span class="pub-card-join">Rejoindre ›</span>';
    c.querySelector('.pub-host-name').textContent = r.host || 'Joueur';
    c.querySelector('.pub-code').textContent = r.code;
    c.querySelector('.pub-n').textContent = `👥 ${r.n || 1}/6`;
    c.onclick = () => joinRoom(r.code, $('pubStatus'));
    el.append(c);
  }
}
$('pubPrev').onclick = () => { page--; renderPub(); };
$('pubNext').onclick = () => { page++; renderPub(); };

$('createRoomBtn').onclick = async () => {
  if (busy) return;
  const nm = getName(); if (!nm) return;
  const st = $('createStatus');
  busy = true; st.textContent = 'Connexion…';
  try {
    const N = await net();
    if (!N) { st.textContent = 'Multijoueur indisponible hors ligne.'; return; }
    const c = await N.create(nm, false);
    st.textContent = ''; enter(c);
  } catch { st.textContent = 'Création impossible.'; } finally { busy = false; }
};
async function joinRoom(code, st) {
  if (busy) return;
  const nm = getName(); if (!nm) return;
  if (code.length !== 6) { st.textContent = 'Code invalide.'; return; }
  busy = true; st.textContent = 'Recherche…';
  try {
    const N = await net();
    if (!N) { st.textContent = 'Multijoueur indisponible hors ligne.'; return; }
    const err = await N.join(code, nm);
    if (err) { st.textContent = err; return; }
    st.textContent = ''; enter(code);
  } catch { st.textContent = 'Impossible de rejoindre.'; } finally { busy = false; }
}
const handleJoin = () => joinRoom($('roomCodeInput').value.trim().toUpperCase(), $('joinStatus'));
$('joinRoomBtn').onclick = handleJoin;
$('roomCodeInput').onkeydown = e => { if (e.key === 'Enter') handleJoin(); };

function enter(code) {
  cur = code; room = null; going = false; lastN = -1; waitAi = 0;
  Ms.save({ mode: 'multi', roomId: code, playerId: Net.F.uid });
  if (unsub) unsub();
  unsub = Net.watch(code, d => onRoom(code, d));
  clearInterval(hb);
  hb = setInterval(() => { if (room?.players?.[Net.F.uid]) { Net.beat(cur, room); pushPub(true); } }, 15000);
}
function pushPub(force) {
  if (!cur || !room || room.status !== 'lobby' || Net.hostOf(room) !== Net.F.uid) return;
  const n = Object.keys(room.players).length;
  if (!force && n === lastN) return;
  lastN = n;
  Net.setPublic(cur, room.public && n < 6 ? { host: room.players[Net.F.uid]?.name || 'Joueur', n } : null);
}
function cleanup() { if (unsub) unsub(); unsub = null; clearInterval(hb); }
function closeWait(msg) {
  cleanup(); cur = null; room = null; Ms.clear();
  $('waitingOverlay').style.display = 'none';
  $('joinStatus').textContent = msg || '';
}
function go(code) {
  if (going) return; going = true;
  cleanup(); Net.detach();
  Ms.save({ mode: 'multi', roomId: code, playerId: Net.F.uid });
  location.href = 'game.html?mode=multi&room=' + code;
}
function onRoom(code, d) {
  if (code !== cur || going) return;
  if (!d || !d.players?.[Net.F.uid]) { closeWait(d ? 'Tu as quitté la room.' : 'La room a été fermée.'); return; }
  room = d;
  if (d.aiCount !== undefined && Net.hostOf(d) !== Net.F.uid) waitAi = d.aiCount;
  if (d.aiLevel && Net.hostOf(d) !== Net.F.uid) waitLevel = d.aiLevel;
  if (d.status !== 'lobby') { go(code); return; }
  showWait(); pushPub();
}

function showWait() {
  const d = room, ps = Object.values(d.players), host = Net.hostOf(d) === Net.F.uid;
  const maxAi = Math.max(0, 6 - ps.length);
  waitAi = Math.min(waitAi, maxAi);
  $('waitingOverlay').style.display = 'flex';
  $('displayRoomCode').textContent = cur;
  $('waitPublicWrap').hidden = !host;
  if (host) $('waitPublic').checked = !!d.public;

  const chips = ps.map(p => {
    const c = document.createElement('div');
    c.className = 'gs-player-chip' + (p.id === Net.F.uid ? ' me' : '') + (p.id === Net.hostOf(d) ? ' leader' : '');
    c.textContent = (p.name || 'Joueur') + (p.id === Net.F.uid ? ' (toi)' : '');
    return c;
  });
  for (let i = 0; i < waitAi; i++) {
    const c = document.createElement('div');
    c.className = 'gs-player-chip chip-ia';
    c.textContent = `IA ${i + 1}`;
    chips.push(c);
  }
  $('waitingPlayers').replaceChildren(...chips);

  $('iaRow').hidden = !host;
  if (host) {
    $('iaCount').textContent = `${waitAi} IA`;
    $('iaMinus').disabled = waitAi <= 0;
    $('iaPlus').disabled = waitAi >= maxAi;
  }
  $('waitAiLevel').hidden = !host || waitAi <= 0;
  for (const b of $('waitAiLevel').children) b.classList.toggle('active', b.dataset.v === waitLevel);

  const total = ps.length + waitAi;
  $('multiStartBtn').hidden = !host; $('multiStartBtn').disabled = total < 2;
  $('waitingHint').textContent = `${ps.length} joueur${ps.length > 1 ? 's' : ''} présent${ps.length > 1 ? 's' : ''} (max 6). ` +
    (!host ? 'L’hôte lance la partie.' : total < 2 ? 'Ajoute des IA ou attends un autre joueur.' : 'Tu peux lancer la partie.');
}

$('iaPlus').onclick = async () => {
  if (!cur || !room || Net.hostOf(room) !== Net.F.uid) return;
  const maxAi = Math.max(0, 6 - Object.keys(room.players).length);
  if (waitAi >= maxAi) return;
  waitAi++;
  showWait();
  await Net.setAi(cur, waitAi, waitLevel);
};
$('iaMinus').onclick = async () => {
  if (!cur || !room || Net.hostOf(room) !== Net.F.uid) return;
  if (waitAi <= 0) return;
  waitAi--;
  showWait();
  await Net.setAi(cur, waitAi, waitLevel);
};
$('waitAiLevel').onclick = async e => {
  const b = e.target.closest('[data-v]');
  if (!b || !cur || !room || Net.hostOf(room) !== Net.F.uid) return;
  waitLevel = b.dataset.v;
  showWait();
  await Net.setAi(cur, waitAi, waitLevel);
};

$('waitPublic').onchange = async () => {
  if (!cur || !room || Net.hostOf(room) !== Net.F.uid) return;
  room.public = $('waitPublic').checked;
  pushPub(true);
  try { await Net.setOpen(cur, room.public); } catch {}
};

function buildMultiGame(d) {
  const humans = Object.values(d.players).map(p => ({ id: p.id, name: p.name || 'Joueur', ai: false, level: null }));
  const extraAi = Math.min(waitAi, Math.max(0, 6 - humans.length));
  const players = [...humans];
  for (let i = 1; i <= extraAi; i++) players.push({ id: 'ai' + i, name: 'IA ' + i, ai: true, level: waitLevel });
  return {
    v: 1, cur: Math.floor(Math.random() * players.length), phase: 'roll', dice: null, dests: [], pend: null, winner: null, used: [[], [], [], [], [], []],
    aiCount: extraAi, aiLevel: waitLevel,
    players: players.map(p => ({ ...p, pos: 'h', wedges: Array(6).fill(false), skill: p.ai ? AI.makeSkill(waitLevel) : Array(6).fill(0.5) })),
  };
}

$('multiStartBtn').onclick = async () => {
  if (busy || !cur || !room) return;
  busy = true;
  try { const e = await Net.start(cur, room, buildMultiGame(room)); $('waitingStatus').textContent = e || ''; } catch {} finally { busy = false; }
};
$('leaveRoomBtn').onclick = async () => {
  if (!cur) return;
  const c = cur; going = true; cleanup();
  try { await Net.leave(c); } catch {}
  going = false; closeWait('');
};
$('copyCodeBtn').onclick = async () => {
  const b = $('copyCodeBtn');
  try { await navigator.clipboard.writeText(cur || ''); b.textContent = 'Copié !'; } catch { b.textContent = 'Copie impossible'; }
  setTimeout(() => { b.textContent = 'Copier'; }, 2000);
};

(async function restore() {
  const reload = performance.getEntriesByType?.('navigation')?.[0]?.type === 'reload', sv = Ms.load();
  if (!sv) return;
  if (!reload) {
    Ms.clear();
    if (sv.mode === 'multi' && sv.roomId) { const N = await net(); if (N) N.leave(sv.roomId).catch(() => {}); }
    return;
  }
  if (sv.mode !== 'multi' || !sv.roomId) return;
  const N = await net();
  if (!N) return;
  const d = await N.get(sv.roomId);
  if (!d) { Ms.clear(); return; }
  switchTab('multi');
  if (d.status !== 'lobby') { cur = sv.roomId; going = false; go(sv.roomId); return; }
  const err = await N.join(sv.roomId, d.players?.[N.F.uid]?.name || nameIn.value.trim() || 'Joueur');
  if (err) { Ms.clear(); return; }
  enter(sv.roomId);
})();
