import * as Net from './net.js';
import { checkRealConnection } from '../../../js/network.js';

const $ = (id) => document.getElementById(id);
const NAME_KEYS = ['mg_player_name', 'blockPuzzle_playerName'];
const PAGE = 8;
const MAX = Net.MAX;

const modeInputs = [...document.querySelectorAll('input[name="gameMode"]')];
const nameIn = $('playerNameInput');
const subs = { create: [$('subCreate'), $('createSection')], join: [$('subJoin'), $('joinSection')] };

let cur = null;
let room = null;
let unsub = null;
let hb = null;
let stopPub = null;
let busy = false;
let going = false;
let pubs = [];
let page = 0;
let lastN = -1;

const mode = () => modeInputs.find((i) => i.checked).value;
const net = async () => ((await Net.init()) ? Net : null);
const livePlayers = (d) => Net.plist(d).filter((p) => p.id === Net.F.uid || Net.present(p));

function applyMode() {
  const m = mode();
  $('challengeSettings').hidden = m !== 'defi';
  $('startGameBtn').hidden = m === 'confrontation';
  $('multiOptions').hidden = m !== 'confrontation';
  if (m === 'confrontation') watchPub();
}
modeInputs.forEach((i) => i.addEventListener('change', applyMode));

(async function checkOffline() {
  if (await checkRealConnection()) return;
  const duo = modeInputs.find((i) => i.value === 'confrontation');
  duo.disabled = true;
  duo.checked = false;
  modeInputs.find((i) => i.value === 'libre').checked = true;
  applyMode();
})();

$('startGameBtn').addEventListener('click', () => {
  const m = mode();
  const params = new URLSearchParams();
  params.set('mode', m);
  if (m === 'defi') {
    params.set('duration', document.querySelector('input[name="challengeTime"]:checked').value);
  }
  window.location.href = `game.html?${params.toString()}`;
});

function switchSub(s) {
  for (const k in subs) {
    subs[k][0].classList.toggle('active', k === s);
    subs[k][1].hidden = k !== s;
  }
}
for (const k in subs) subs[k][0].onclick = () => switchSub(k);

function readName() {
  for (const k of NAME_KEYS) {
    try {
      const v = localStorage.getItem(k);
      if (v) return v;
    } catch { }
  }
  return '';
}
function saveName(n) {
  for (const k of NAME_KEYS) {
    try { localStorage.setItem(k, n); } catch { }
  }
}
nameIn.value = readName();
nameIn.oninput = () => {
  const n = nameIn.value.trim();
  if (n) saveName(n);
};
function getName(status) {
  const n = nameIn.value.trim();
  if (!n) {
    status.textContent = 'Veuillez entrer votre prénom.';
    nameIn.focus();
    return null;
  }
  saveName(n);
  return n;
}
$('roomCodeInput').oninput = (e) => {
  e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
};

async function watchPub() {
  if (stopPub) return;
  stopPub = 1;
  const N = await net();
  if (!N) {
    stopPub = null;
    return;
  }
  stopPub = N.watchPublic((l) => {
    pubs = l;
    renderPub();
  });
}
setInterval(() => {
  if (!stopPub && mode() === 'confrontation') watchPub();
}, 4000);

function renderPub() {
  const total = pubs.length;
  const pages = Math.max(1, Math.ceil(total / PAGE));
  page = Math.max(0, Math.min(page, pages - 1));
  $('pubBadge').textContent = total;
  $('pubBadge').hidden = !total;
  $('pubCount').textContent = `${total} en ligne`;
  $('pubPrev').disabled = page === 0;
  $('pubNext').disabled = page >= pages - 1;
  $('pubPage').textContent = `Page ${page + 1} / ${pages}`;
  const el = $('pubList');
  el.replaceChildren();
  if (!total) {
    const empty = document.createElement('div');
    empty.className = 'pub-empty';
    empty.innerHTML = '<p>Aucune salle publique.</p><small>Créez une salle publique pour être rejoint.</small>';
    el.append(empty);
    return;
  }
  for (const r of pubs.slice(page * PAGE, page * PAGE + PAGE)) {
    const c = document.createElement('button');
    c.type = 'button';
    c.className = 'pub-card';
    c.innerHTML = '<div class="pub-card-left"><span class="pub-code"></span><div class="pub-card-meta"><span class="pub-host"></span><span class="pub-players"></span></div></div><span class="pub-card-join">Rejoindre ›</span>';
    c.querySelector('.pub-code').textContent = r.code;
    c.querySelector('.pub-host').textContent = r.h || 'Joueur';
    c.querySelector('.pub-players').textContent = `${r.n}/${MAX}`;
    c.onclick = () => joinRoom(r.code, $('pubStatus'));
    el.append(c);
  }
}
$('pubPrev').onclick = () => {
  page--;
  renderPub();
};
$('pubNext').onclick = () => {
  page++;
  renderPub();
};

function pushPub(force) {
  if (!cur || !room || room.started || Net.hostOf(room) !== Net.F.uid) return;
  const n = livePlayers(room).length;
  if (!force && n === lastN) return;
  lastN = n;
  const host = room.players?.[room.leaderId]?.name || 'Joueur';
  Net.setPublic(cur, room.public && n < MAX ? { n, h: host } : null);
}

$('createRoomBtn').onclick = async () => {
  if (busy) return;
  const st = $('createStatus');
  const nm = getName(st);
  if (!nm) return;
  busy = true;
  st.textContent = 'Connexion…';
  try {
    const N = await net();
    if (!N) {
      st.textContent = 'Le mode Duo est indisponible hors ligne.';
      return;
    }
    const c = await N.create(nm, false);
    st.textContent = '';
    enter(c);
  } catch {
    st.textContent = 'Erreur lors de la création de la salle. Réessayez.';
  } finally {
    busy = false;
  }
};

async function joinRoom(code, st) {
  if (busy) return;
  const nm = getName(st);
  if (!nm) return;
  if (code.length !== 6) {
    st.textContent = 'Code de 6 caractères requis.';
    return;
  }
  busy = true;
  st.textContent = 'Recherche…';
  try {
    const N = await net();
    if (!N) {
      st.textContent = 'Le mode Duo est indisponible hors ligne.';
      return;
    }
    const err = await N.join(code, nm);
    if (err) {
      st.textContent = err;
      return;
    }
    st.textContent = '';
    enter(code);
  } catch {
    st.textContent = 'Impossible de rejoindre la salle.';
  } finally {
    busy = false;
  }
}
const handleJoin = () => joinRoom($('roomCodeInput').value.trim().toUpperCase(), $('joinStatus'));
$('joinRoomBtn').onclick = handleJoin;
$('roomCodeInput').onkeydown = (e) => {
  if (e.key === 'Enter') handleJoin();
};

function enter(code) {
  cur = code;
  room = null;
  going = false;
  lastN = -1;
  if (unsub) unsub();
  unsub = Net.watch(code, (d) => onRoom(code, d));
  clearInterval(hb);
  hb = setInterval(() => {
    if (room?.players?.[Net.F.uid]) {
      Net.beat(cur, room);
      pushPub(true);
    }
  }, 15000);
}
function cleanup() {
  if (unsub) unsub();
  unsub = null;
  clearInterval(hb);
}
function closeWait(msg) {
  cleanup();
  cur = null;
  room = null;
  $('waitingOverlay').classList.remove('open');
  $('joinStatus').textContent = msg || '';
}
function go(code) {
  if (going) return;
  going = true;
  cleanup();
  Net.attach(code, 'play');
  window.location.href = `game.html?id=${code}&mode=confrontation`;
}
function onRoom(code, d) {
  if (code !== cur || going) return;
  if (!d || !d.players?.[Net.F.uid]) {
    closeWait(d ? 'Vous avez quitté la salle.' : 'La salle a été fermée.');
    return;
  }
  room = d;
  if (d.started) {
    go(code);
    return;
  }
  showWait();
  pushPub();
}

function chip(p, hostId) {
  const c = document.createElement('div');
  const t = document.createElement('span');
  c.className = 'gs-player-chip' + (p.id === Net.F.uid ? ' me' : '');
  t.textContent = (p.name || 'Joueur') + (p.id === Net.F.uid ? ' (vous)' : '');
  c.append(t);
  if (p.id === hostId) {
    const b = document.createElement('span');
    b.className = 'gs-host-badge';
    b.textContent = 'Leader';
    c.append(b);
  }
  return c;
}
function showWait() {
  const d = room;
  const ps = livePlayers(d);
  const hostId = Net.hostOf(d);
  const host = hostId === Net.F.uid;
  $('waitingOverlay').classList.add('open');
  $('displayRoomCode').textContent = cur;
  $('waitPublicWrap').hidden = !host;
  if (host) $('waitPublic').checked = !!d.public;
  $('waitingPlayers').replaceChildren(...ps.map((p) => chip(p, hostId)));
  $('startBtn').hidden = !host;
  $('startBtn').disabled = ps.length < MAX;
  if (host) $('waitingHint').textContent = ps.length < MAX ? 'En attente du deuxième joueur…' : 'Tout le monde est là !';
  else $('waitingHint').textContent = 'En attente du lancement par le leader…';
}
setInterval(() => {
  if (room && $('waitingOverlay').classList.contains('open')) showWait();
}, 5000);

$('waitPublic').onchange = async () => {
  if (!cur || !room || Net.hostOf(room) !== Net.F.uid) return;
  room.public = $('waitPublic').checked;
  pushPub(true);
  try { await Net.setOpen(cur, room.public); } catch { }
};
$('startBtn').onclick = async () => {
  if (busy || !cur || !room) return;
  busy = true;
  try {
    const e = await Net.start(cur, room);
    $('waitingStatus').textContent = e || '';
  } catch {
    $('waitingStatus').textContent = 'Lancement impossible.';
  } finally {
    busy = false;
  }
};
$('leaveRoomBtn').onclick = async () => {
  if (!cur) return;
  const c = cur;
  going = true;
  cleanup();
  try { await Net.leave(c); } catch { }
  going = false;
  closeWait('');
};
$('copyCodeBtn').onclick = async () => {
  const b = $('copyCodeBtn');
  try {
    await navigator.clipboard.writeText(cur || '');
    b.textContent = 'Copié !';
  } catch {
    b.textContent = 'Copie impossible';
  }
  setTimeout(() => { b.textContent = 'Copier'; }, 2000);
};
addEventListener('beforeunload', () => {
  if (cur && room && !room.started && Net.hostOf(room) === Net.F.uid && room.public) Net.setPublic(cur, null);
});

applyMode();
