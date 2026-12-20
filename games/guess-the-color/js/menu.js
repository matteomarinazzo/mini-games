const K = 'guess-the-color';
const read = () => { try { const o = JSON.parse(localStorage.getItem(K)); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch { return {}; } };
const cache = read();
const save = v => { Object.assign(cache, v); try { localStorage.setItem(K, JSON.stringify({ ...read(), ...v })); } catch {} };
const St = {
  load: () => { try { return JSON.parse(sessionStorage.getItem(K)) || null; } catch { return null; } },
  save: o => { try { sessionStorage.setItem(K, JSON.stringify(o)); } catch {} },
  clear: () => { try { sessionStorage.removeItem(K); } catch {} },
};

const $ = id => document.getElementById(id), NAME_KEY = 'mg_player_name', PAGE = 8;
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

// Pseudo commun à tout le site (mg_player_name) ; l'ancien pseudo du jeu ne sert que de secours.
const cut = v => (typeof v === 'string' ? v.trim().slice(0, 15).trim() : '');
const siteName = () => { try { return cut(localStorage.getItem(NAME_KEY)); } catch { return ''; } };
const myName = () => { const n = siteName(); return n && n !== 'Joueur' ? n : cut(cache.name) || n; };
const saveName = n => { save({ name: n }); if (n !== siteName()) try { localStorage.setItem(NAME_KEY, n); } catch {} };
nameIn.value = myName();
nameIn.oninput = () => {
  const n = cut(nameIn.value);
  if (n) { nameIn.style.borderColor = ''; saveName(n); }
};
function getName() {
  const n = cut(nameIn.value);
  if (!n) { switchTab('multi'); nameIn.focus(); nameIn.style.borderColor = 'var(--rose)'; return null; }
  saveName(n);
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
    el.innerHTML = '<div class="pub-empty"><i>🎨</i><p>Aucune room publique.</p><small>Crée une room publique pour être rejoint.</small></div>';
    return;
  }
  for (const r of pubs.slice(page * PAGE, page * PAGE + PAGE)) {
    const c = document.createElement('button');
    c.type = 'button'; c.className = 'pub-card';
    c.innerHTML = '<div class="pub-card-left"><span class="pub-host-name"></span><div class="pub-card-meta"><span class="pub-code"></span><span class="pub-n"></span></div></div><span class="pub-card-join">Rejoindre ›</span>';
    c.querySelector('.pub-host-name').textContent = r.host || 'Joueur';
    c.querySelector('.pub-code').textContent = r.code;
    c.querySelector('.pub-n').textContent = `👥 ${r.n || 1}/8`;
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
let aiN = [1, 2, 3].includes(cache.ai) ? cache.ai : 2;
const soloAiGroup = $('soloAiGroup');
function renderSoloAi() {
  if (!soloAiGroup) return;
  for (const b of soloAiGroup.children) b.classList.toggle('on', +b.dataset.n === aiN);
}
if (soloAiGroup) {
  renderSoloAi();
  for (const b of soloAiGroup.children) {
    b.onclick = () => { aiN = +b.dataset.n; save({ ai: aiN }); renderSoloAi(); };
  }
}
$('soloStartBtn').onclick = () => {
  St.clear();
  try { localStorage.removeItem(`${K}/solo`); } catch {}
  location.href = 'game.html?mode=solo&n=' + (aiN + 1);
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
  cur = code; room = null; going = false; lastN = -1;
  St.save({ mode: 'multi', roomId: code, playerId: Net.F.uid });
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
  Net.setPublic(cur, room.public && n < 8 ? { n, host: room.players[Net.F.uid]?.name || 'Joueur' } : null);
}
function cleanup() { if (unsub) unsub(); unsub = null; clearInterval(hb); }
function closeWait(msg) {
  cleanup(); cur = null; room = null; St.clear();
  $('waitingOverlay').style.display = 'none';
  $('joinStatus').textContent = msg || '';
}
function go(code) {
  if (going) return; going = true;
  cleanup(); Net.detach();
  St.save({ mode: 'multi', roomId: code, playerId: Net.F.uid });
  location.href = 'game.html?mode=multi&room=' + code;
}
function onRoom(code, d) {
  if (code !== cur || going) return;
  if (!d || !d.players?.[Net.F.uid]) { closeWait(d ? 'Tu as quitté la room.' : 'La room a été fermée.'); return; }
  room = d;
  if (d.status !== 'lobby') { go(code); return; }
  showWait(); pushPub();
}

function showWait() {
  const d = room, ps = Object.values(d.players), host = Net.hostOf(d) === Net.F.uid;
  $('waitingOverlay').style.display = 'flex';
  $('displayRoomCode').textContent = cur;
  $('waitPublicWrap').hidden = !host;
  if (host) $('waitPublic').checked = !!d.public;
  $('waitingPlayers').replaceChildren(...ps.map(p => {
    const c = document.createElement('div');
    c.className = 'gs-player-chip' + (p.id === Net.F.uid ? ' me' : '') + (p.id === Net.hostOf(d) ? ' leader' : '');
    c.textContent = (p.name || 'Joueur') + (p.id === Net.F.uid ? ' (toi)' : '');
    return c;
  }));
  $('startBtn').hidden = !host; $('startBtn').disabled = ps.length < 2;
  $('waitingHint').textContent = !host ? 'L’hôte lance la partie.' : ps.length < 2 ? 'Attends un autre joueur.' : 'Tu peux lancer la partie.';
}

$('waitPublic').onchange = async () => {
  if (!cur || !room || Net.hostOf(room) !== Net.F.uid) return;
  room.public = $('waitPublic').checked;
  pushPub(true);
  try { await Net.setOpen(cur, room.public); } catch {}
};
$('startBtn').onclick = async () => {
  if (busy || !cur || !room) return;
  busy = true;
  try { const e = await Net.start(cur, room); $('waitingStatus').textContent = e === 'need2' ? 'Il faut 2 joueurs.' : e || ''; } catch {} finally { busy = false; }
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
  const reload = performance.getEntriesByType?.('navigation')?.[0]?.type === 'reload', sv = St.load();
  if (!sv) return;
  if (!reload) {
    St.clear();
    if (sv.mode === 'multi' && sv.roomId) { const N = await net(); if (N) N.leave(sv.roomId).catch(() => {}); }
    return;
  }
  if (sv.mode !== 'multi' || !sv.roomId) return;
  const N = await net();
  if (!N) return;
  const d = await N.get(sv.roomId);
  if (!d) { St.clear(); return; }
  switchTab('multi');
  if (d.status !== 'lobby') { cur = sv.roomId; going = false; go(sv.roomId); return; }
  const err = await N.join(sv.roomId, d.players?.[N.F.uid]?.name || nameIn.value.trim() || 'Joueur');
  if (err) { St.clear(); return; }
  enter(sv.roomId);
})();
