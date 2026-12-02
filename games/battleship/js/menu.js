const $ = id => document.getElementById(id), NAME_KEY = 'mg_player_name', GAME_NAME_KEY = 'battleship_playerName', SK = 'battleship', PAGE = 8;
const St = {
  load() { try { return JSON.parse(localStorage.getItem(SK)); } catch { return null; } },
  save(v) { try { localStorage.setItem(SK, JSON.stringify(v)); } catch { } },
  clear() { try { localStorage.removeItem(SK); } catch { } }
};
const tabs = { local: [$('tabLocal'), $('localOptions')], multi: [$('tabMulti'), $('multiOptions')] };
const subs = { create: [$('subCreate'), $('createSection')], join: [$('subJoin'), $('joinSection')] };
const nameIn = $('playerNameInput');
let Net = null, cur = null, room = null, unsub = null, stopPub = null, busy = false, going = false;
let pubs = [], page = 0, lastK = '';

async function net() {
  Net = Net || await import('./net.js');
  return (await Net.init()) ? Net : null;
}
function switchTab(t) {
  for (const k in tabs) { tabs[k][0].classList.toggle('active', k === t); tabs[k][1].style.display = k === t ? 'flex' : 'none'; }
  if (t === 'multi') watchPub();
}
function switchSub(s) {
  for (const k in subs) { subs[k][0].classList.toggle('active', k === s); subs[k][1].style.display = k === s ? 'flex' : 'none'; }
}
for (const k in tabs) tabs[k][0].onclick = () => switchTab(k);
for (const k in subs) subs[k][0].onclick = () => switchSub(k);
$('localStartBtn').onclick = () => { St.clear(); location.href = 'game.html?mode=local'; };

try { nameIn.value = localStorage.getItem(NAME_KEY) || localStorage.getItem(GAME_NAME_KEY) || ''; } catch { }
function saveName(n) { try { localStorage.setItem(NAME_KEY, n); localStorage.setItem(GAME_NAME_KEY, n); } catch { } }
nameIn.oninput = () => {
  const n = nameIn.value.trim();
  if (n) { nameIn.style.borderColor = ''; saveName(n); }
};
function getName() {
  const n = nameIn.value.trim();
  if (!n) { switchTab('multi'); nameIn.focus(); nameIn.style.borderColor = 'var(--rose)'; return null; }
  saveName(n);
  return n;
}
$('roomCodeInput').oninput = e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6); };

async function watchPub() {
  if (stopPub) return;
  stopPub = 1;
  const N = await net();
  if (!N) { stopPub = null; return; }
  stopPub = N.watchPublic(l => { pubs = l; renderPub(); });
}
function renderPub() {
  const total = pubs.length, pages = Math.max(1, Math.ceil(total / PAGE));
  page = Math.max(0, Math.min(page, pages - 1));
  for (const b of [$('pubBadge'), $('multiPubBadge')]) { b.textContent = total; b.hidden = !total; }
  $('pubCount').textContent = `${total} en ligne`;
  $('pubPrev').disabled = page === 0; $('pubNext').disabled = page >= pages - 1;
  $('pubPage').textContent = `Page ${page + 1} / ${pages}`;
  const el = $('pubList'); el.replaceChildren();
  if (!total) {
    el.innerHTML = '<div class="pub-empty"><i>🛥️</i><p>Aucune room publique.</p><small>Crée une room publique pour être rejoint.</small></div>';
    return;
  }
  for (const r of pubs.slice(page * PAGE, page * PAGE + PAGE)) {
    const c = document.createElement('button');
    c.type = 'button'; c.className = 'pub-card';
    c.innerHTML = '<div class="pub-card-left"><span class="pub-host-name"></span><div class="pub-card-meta"><span class="pub-code"></span><span class="pub-players"></span></div></div><span class="pub-card-join">Rejoindre ›</span>';
    c.querySelector('.pub-host-name').textContent = r.host || 'Joueur';
    c.querySelector('.pub-code').textContent = r.code;
    c.querySelector('.pub-players').textContent = `👥 ${r.n}/2`;
    c.onclick = () => joinRoom(r.code, $('pubStatus'));
    el.append(c);
  }
}
$('pubPrev').onclick = () => { page--; renderPub(); };
$('pubNext').onclick = () => { page++; renderPub(); };

function pushPub() {
  if (!cur || !room || room.started || Net.hostOf(room) !== Net.F.uid) return;
  const n = Net.plist(room).length, k = `${n}${!!room.public}`;
  if (k === lastK) return;
  lastK = k;
  const h = room.players[Net.F.uid];
  Net.setPublic(cur, room.public && n < 2 ? { host: h?.name || 'Joueur', n } : null);
}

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
  } catch (e) { console.error(e); st.textContent = 'Création impossible.'; } finally { busy = false; }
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
  } catch (e) { console.error(e); st.textContent = 'Impossible de rejoindre.'; } finally { busy = false; }
}
const handleJoin = () => joinRoom($('roomCodeInput').value.trim().toUpperCase(), $('joinStatus'));
$('joinRoomBtn').onclick = handleJoin;
$('roomCodeInput').onkeydown = e => { if (e.key === 'Enter') handleJoin(); };

function enter(code) {
  cur = code; room = null; going = false; lastK = '';
  St.save({ mode: 'multi', roomId: code, playerId: Net.F.uid, state: null });
  if (unsub) unsub();
  unsub = Net.watch(code, d => onRoom(code, d));
}
function cleanup() { if (unsub) unsub(); unsub = null; }
function closeWait(msg) {
  cleanup(); if (Net) Net.detach(); cur = null; room = null; St.clear();
  $('waitingOverlay').style.display = 'none';
  $('joinStatus').textContent = msg || '';
}
function go(code) {
  if (going) return; going = true;
  cleanup(); Net.attach(code, 'play');
  St.save({ mode: 'multi', roomId: code, playerId: Net.F.uid, state: null });
  location.href = `game.html?id=${code}&mode=confrontation`;
}
function onRoom(code, d) {
  if (code !== cur || going) return;
  if (!d || !d.players?.[Net.F.uid]) { closeWait(d ? 'Tu as quitté la room.' : 'La room a été fermée.'); return; }
  room = d;
  if (d.started) { go(code); return; }
  Net.sync(code, d); Net.takeover(code, d); showWait(); pushPub();
}

function chip(p) {
  const c = document.createElement('div');
  c.className = 'gs-player-chip' + (p.id === Net.F.uid ? ' me' : '') + (p.id === Net.hostOf(room) ? ' leader' : '');
  c.textContent = (p.name || 'Joueur') + (p.id === Net.F.uid ? ' (toi)' : '');
  if (p.id === Net.hostOf(room)) { const s = document.createElement('small'); s.textContent = 'hôte'; c.append(s); }
  return c;
}
function showWait() {
  const d = room, ps = Net.plist(d), n = ps.length, host = Net.hostOf(d) === Net.F.uid;
  $('waitingOverlay').style.display = 'flex';
  $('displayRoomCode').textContent = cur;
  $('waitingPlayers').replaceChildren(...ps.map(chip));
  $('waitPublicWrap').hidden = !host;
  if (host) $('waitPublic').checked = !!d.public;
  $('startBtn').hidden = !host; $('startBtn').disabled = n < 2;
  $('waitingHint').textContent = !host ? 'L’hôte lance la partie.' : n < 2 ? 'Attends un autre joueur.' : 'Tu peux commencer.';
}

$('waitPublic').onchange = async () => {
  if (!cur || !room || Net.hostOf(room) !== Net.F.uid) return;
  room.public = $('waitPublic').checked;
  pushPub();
  try { await Net.setOpen(cur, room.public); } catch { }
};
$('startBtn').onclick = async () => {
  if (busy || !cur || !room) return;
  busy = true;
  try { const e = await Net.start(cur, room); $('waitingStatus').textContent = e || ''; } catch (e) { console.error(e); } finally { busy = false; }
};
$('leaveRoomBtn').onclick = async () => {
  if (!cur) return;
  const c = cur; going = true; cleanup();
  try { await Net.leave(c); } catch (e) { console.error(e); }
  going = false; closeWait('');
};
$('copyCodeBtn').onclick = async () => {
  const b = $('copyCodeBtn');
  try { await navigator.clipboard.writeText(cur || ''); b.textContent = 'Copié !'; } catch { b.textContent = 'Copie impossible'; }
  setTimeout(() => { b.textContent = '📋 Copier'; }, 2000);
};

(async function restore() {
  const reload = performance.getEntriesByType?.('navigation')?.[0]?.type === 'reload', sv = St.load();
  if (!sv) return;
  if (!reload) {
    St.clear();
    if (sv.mode === 'multi' && sv.roomId) { const N = await net(); if (N) N.leave(sv.roomId).catch(() => { }); }
    return;
  }
  if (sv.mode !== 'multi' || !sv.roomId) return;
  const N = await net();
  if (!N) return;
  const d = await N.get(sv.roomId);
  if (!d) { St.clear(); return; }
  switchTab('multi');
  if (d.started) {
    if (d.players?.[N.F.uid]) { cur = sv.roomId; going = false; go(sv.roomId); } else St.clear();
    return;
  }
  const err = await N.join(sv.roomId, d.players?.[N.F.uid]?.name || nameIn.value.trim() || 'Joueur');
  if (err) { St.clear(); return; }
  enter(sv.roomId);
})();
