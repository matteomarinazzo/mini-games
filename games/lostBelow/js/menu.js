import * as Net from './net.js';

const $ = id => document.getElementById(id), NAME_KEY = 'mg_player_name', PAGE = 8, MAX = Net.MAX;
const opt = { d: 'normal' };
const tabs = { solo: [$('tabSolo'), $('soloOptions')], multi: [$('tabMulti'), $('multiOptions')] };
const subs = { create: [$('subCreate'), $('createSection')], join: [$('subJoin'), $('joinSection')] };
const nameIn = $('playerNameInput');
let tab = 'solo', cur = null, room = null, unsub = null, hb = null, stopPub = null, busy = false, going = false;
let pubs = [], page = 0, lastN = -1;

const net = async () => (await Net.init()) ? Net : null;
const livePlayers = d => Net.plist(d).filter(p => p.id === Net.F.uid || Net.present(p));

function switchTab(t, persist) {
  tab = t;
  for (const k in tabs) { tabs[k][0].classList.toggle('active', k === t); tabs[k][1].style.display = k === t ? 'flex' : 'none'; }
  if (t === 'multi') watchPub();
  if (persist && !cur) Net.patch({ mode: t, phase: 'config', difficulty: opt.d });
}
function switchSub(s) {
  for (const k in subs) { subs[k][0].classList.toggle('active', k === s); subs[k][1].style.display = k === s ? 'flex' : 'none'; }
}
for (const k in tabs) tabs[k][0].onclick = () => switchTab(k, true);
for (const k in subs) subs[k][0].onclick = () => switchSub(k);

function setDiff(v) {
  if (!Net.DIFFS[v]) v = 'normal';
  opt.d = v;
  for (const id of ['diffRow', 'diffRow2']) for (const x of $(id).children) x.classList.toggle('active', x.dataset.v === v);
}
for (const id of ['diffRow', 'diffRow2']) {
  $(id).onclick = e => {
    const b = e.target.closest('[data-v]'); if (!b) return;
    setDiff(b.dataset.v);
    if (!cur) Net.patch({ mode: tab, phase: 'config', difficulty: opt.d });
  };
}

$('soloStartBtn').onclick = () => {
  Net.patch({ mode: 'solo', difficulty: opt.d, roomCode: null, color: Net.PALETTE[0], isHost: true, publicRoom: false, phase: 'game' });
  location.href = 'game.html';
};

try { nameIn.value = localStorage.getItem(NAME_KEY) || ''; } catch { /* ignore */ }
nameIn.oninput = () => {
  const n = nameIn.value.trim();
  if (n) { try { localStorage.setItem(NAME_KEY, n); } catch { /* ignore */ } }
};
function getName() {
  const n = nameIn.value.trim();
  if (n) { try { localStorage.setItem(NAME_KEY, n); } catch { /* ignore */ } }
  return n || 'Joueur';
}
$('roomCodeInput').oninput = e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6); };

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
    el.innerHTML = '<div class="pub-empty"><i>🔦</i><p>Aucune room publique.</p><small>Crée une room publique pour être rejoint.</small></div>';
    return;
  }
  for (const r of pubs.slice(page * PAGE, page * PAGE + PAGE)) {
    const c = document.createElement('button');
    c.type = 'button'; c.className = 'pub-card';
    c.innerHTML = '<div class="pub-card-left"><span class="pub-code"></span><div class="pub-card-meta"><span class="pub-players"></span><span class="pub-diff"></span></div></div><span class="pub-card-join">Rejoindre ›</span>';
    c.querySelector('.pub-code').textContent = r.code;
    c.querySelector('.pub-players').textContent = `👥 ${r.n}/${MAX}`;
    c.querySelector('.pub-diff').textContent = Net.DIFFS[r.d] || r.d || '';
    c.onclick = () => joinRoom(r.code, $('pubStatus'));
    el.append(c);
  }
}
$('pubPrev').onclick = () => { page--; renderPub(); };
$('pubNext').onclick = () => { page++; renderPub(); };

function pushPub(force) {
  if (!cur || !room || room.started || Net.hostOf(room) !== Net.F.uid) return;
  const n = livePlayers(room).length;
  if (!force && n === lastN) return;
  lastN = n;
  Net.setPublic(cur, room.public && n < MAX ? { n, d: room.difficulty } : null);
}

$('createRoomBtn').onclick = async () => {
  if (busy) return;
  const nm = getName(), st = $('createStatus');
  busy = true; st.textContent = 'Connexion…';
  try {
    const N = await net();
    if (!N) { st.textContent = 'Multijoueur indisponible hors ligne.'; return; }
    const c = await N.create(nm, false, opt.d);
    st.textContent = ''; enter(c);
  } catch { st.textContent = 'Création impossible.'; } finally { busy = false; }
};
async function joinRoom(code, st) {
  if (busy) return;
  const nm = getName();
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
  cur = code; room = null; going = false; lastN = -1;
  Net.patch({ mode: 'multi', roomCode: code, playerId: Net.F.uid, phase: 'lobby', difficulty: opt.d });
  if (unsub) unsub();
  unsub = Net.watch(code, d => onRoom(code, d));
  clearInterval(hb);
  hb = setInterval(() => { if (room?.players?.[Net.F.uid]) { Net.beat(cur, room); pushPub(true); } }, 15000);
}
function cleanup() { if (unsub) unsub(); unsub = null; clearInterval(hb); }
function closeWait(msg) {
  cleanup(); cur = null; room = null; Net.clear();
  $('waitingOverlay').style.display = 'none';
  $('joinStatus').textContent = msg || '';
}
function go(code) {
  if (going) return; going = true;
  cleanup(); Net.attach(code, 'play');
  Net.patch({ mode: 'multi', roomCode: code, playerId: Net.F.uid, phase: 'game' });
  location.href = 'game.html';
}
function onRoom(code, d) {
  if (code !== cur || going) return;
  if (!d || !d.players?.[Net.F.uid]) { closeWait(d ? 'Tu as quitté la room.' : 'La room a été fermée.'); return; }
  room = d;
  setDiff(d.difficulty);
  Net.patch({ mode: 'multi', roomCode: code, playerId: Net.F.uid, color: d.players[Net.F.uid].color || Net.PALETTE[0], isHost: Net.hostOf(d) === Net.F.uid, publicRoom: !!d.public, difficulty: opt.d });
  if (d.started) { go(code); return; }
  Net.patch({ phase: 'lobby' });
  showWait(); pushPub();
}

function chip(p, hostId) {
  const c = document.createElement('div'), dot = document.createElement('span'), t = document.createElement('span');
  c.className = 'gs-player-chip' + (p.id === Net.F.uid ? ' me' : '') + (p.id === hostId ? ' leader' : '');
  dot.className = 'gs-dot'; dot.style.background = p.color || Net.PALETTE[0];
  t.textContent = (p.name || 'Joueur') + (p.id === Net.F.uid ? ' (toi)' : '');
  c.append(dot, t);
  if (p.id === hostId) { const b = document.createElement('span'); b.className = 'gs-host-badge'; b.textContent = 'Hôte'; c.append(b); }
  return c;
}
function showWait() {
  const d = room, uid = Net.F.uid, ps = livePlayers(d), hostId = Net.hostOf(d), host = hostId === uid;
  $('waitingOverlay').style.display = 'flex';
  $('displayRoomCode').textContent = cur;
  $('waitPublicWrap').hidden = !host;
  if (host) $('waitPublic').checked = !!d.public;
  $('waitDiff').textContent = `Difficulté : ${Net.DIFFS[d.difficulty] || d.difficulty} · ${ps.length}/${MAX} joueurs`;
  $('waitingPlayers').replaceChildren(...ps.map(p => chip(p, hostId)));
  $('startBtn').hidden = !host;
  $('waitingHint').textContent = host ? 'Tu peux lancer la partie quand tu veux.' : 'En attente du lancement par l’hôte…';
}
setInterval(() => { if (room && $('waitingOverlay').style.display !== 'none') showWait(); }, 5000);

$('waitPublic').onchange = async () => {
  if (!cur || !room || Net.hostOf(room) !== Net.F.uid) return;
  room.public = $('waitPublic').checked;
  pushPub(true);
  try { await Net.setOpen(cur, room.public); } catch { /* ignore */ }
};
$('startBtn').onclick = async () => {
  if (busy || !cur || !room) return;
  busy = true;
  try { const e = await Net.start(cur, room); $('waitingStatus').textContent = e || ''; } catch { $('waitingStatus').textContent = 'Lancement impossible.'; } finally { busy = false; }
};
$('leaveRoomBtn').onclick = async () => {
  if (!cur) return;
  const c = cur; going = true; cleanup();
  try { await Net.leave(c); } catch { /* ignore */ }
  going = false; closeWait('');
};
$('copyCodeBtn').onclick = async () => {
  const b = $('copyCodeBtn');
  try { await navigator.clipboard.writeText(cur || ''); b.textContent = 'Copié !'; } catch { b.textContent = 'Copie impossible'; }
  setTimeout(() => { b.textContent = '📋 Copier'; }, 2000);
};
addEventListener('beforeunload', () => { if (cur && room && !room.started && Net.hostOf(room) === Net.F.uid && room.public) Net.setPublic(cur, null); });

(async function restore() {
  const sv = Net.load();
  if (!sv) return;
  setDiff(sv.difficulty);
  if (sv.mode === 'solo') {
    if (sv.phase === 'game') { location.replace('game.html'); return; }
    return;
  }
  switchTab('multi', false);
  if (!sv.roomCode) return;
  const N = await net();
  if (!N) { $('createStatus').textContent = 'Multijoueur indisponible hors ligne.'; return; }
  const d = await N.get(sv.roomCode);
  if (!d || (d.started && !d.players?.[N.F.uid])) { Net.clear(); return; }
  const err = await N.join(sv.roomCode, d.players?.[N.F.uid]?.name || nameIn.value.trim() || 'Joueur', sv.color);
  if (err) { Net.clear(); $('joinStatus').textContent = err; return; }
  enter(sv.roomCode);
})();
