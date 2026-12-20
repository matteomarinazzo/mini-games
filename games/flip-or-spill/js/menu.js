const K = 'flip-or-spill', ALL = ['gentil', 'taquin', 'trash', 'sexy', 'profond'];
const LAB = { gentil: 'Chill', taquin: 'Roast', trash: 'Sans filtre', sexy: 'Spicy', profond: 'Profond' };
const PAGE = 8, MAXL = 16, MAXP = 20;
const St = {
  load: () => { try { const o = JSON.parse(localStorage.getItem(K)); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch { return {}; } },
  save: o => { try { localStorage.setItem(K, JSON.stringify(o)); } catch {} },
};
const D = St.load();
const save = () => { D.v = 1; St.save(D); };
const onl = () => (D.online && typeof D.online === 'object' ? D.online : {});
// Pseudo commun à tout le site (mg_player_name) ; l'ancien pseudo du jeu ne sert que de secours.
const NAME_KEY = 'mg_player_name', cut = v => (typeof v === 'string' ? v.trim().slice(0, MAXL).trim() : '');
const siteName = () => { try { return cut(localStorage.getItem(NAME_KEY)); } catch { return ''; } };
const myName = () => { const n = siteName(); return n && n !== 'Joueur' ? n : cut(onl().name) || n; };
const saveName = n => {
  D.online = { ...onl(), name: n };
  save();
  if (n && n !== siteName()) try { localStorage.setItem(NAME_KEY, n); } catch {}
};

const $ = id => document.getElementById(id);
const tabs = { solo: [$('tabSolo'), $('soloOptions')], multi: [$('tabMulti'), $('multiOptions')] };
const subs = { create: [$('subCreate'), $('createSection')], join: [$('subJoin'), $('joinSection')] };
const nameIn = $('playerNameInput');
let Net = null, tab = 'solo', cur = null, room = null, unsub = null, hb = null, stopPub = null, busy = false, pubs = [], page = 0, going = false, lastPub = '';
let info = new URLSearchParams(location.search).get('info') === 'pas-assez' ? 'Pas assez de joueurs.' : '';

async function net() {
  Net = Net || await import('./net.js');
  return (await Net.init()) ? Net : null;
}
function switchTab(t) {
  tab = t;
  for (const k in tabs) { tabs[k][0].classList.toggle('active', k === t); tabs[k][1].style.display = k === t ? 'flex' : 'none'; }
  D.tab = t; save();
  if (t === 'multi') watchPub();
}
function switchSub(s) {
  for (const k in subs) { subs[k][0].classList.toggle('active', k === s); subs[k][1].style.display = k === s ? 'flex' : 'none'; }
}
for (const k in tabs) tabs[k][0].onclick = () => switchTab(k);
for (const k in subs) subs[k][0].onclick = () => switchSub(k);

$('soloStartBtn').onclick = () => { D.tab = 'solo'; save(); location.href = 'game.html'; };

nameIn.value = myName();
nameIn.oninput = () => {
  const n = cut(nameIn.value);
  if (n) nameIn.style.borderColor = '';
  saveName(n);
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
    el.innerHTML = '<div class="pub-empty"><i>🔐</i><p>Aucune room publique.</p><small>Crée une room publique pour être rejoint.</small></div>';
    return;
  }
  for (const r of pubs.slice(page * PAGE, page * PAGE + PAGE)) {
    const c = document.createElement('button');
    c.type = 'button'; c.className = 'pub-card';
    c.innerHTML = '<div class="pub-card-left"><span class="pub-host-name"></span><div class="pub-card-meta"><span class="pub-code"></span><span class="pub-places"></span></div><span class="pub-cats"></span></div><span class="pub-card-join">Rejoindre ›</span>';
    c.querySelector('.pub-host-name').textContent = r.host;
    c.querySelector('.pub-code').textContent = r.code;
    c.querySelector('.pub-places').textContent = `👥 ${r.count}/${MAXP}`;
    c.querySelector('.pub-cats').textContent = r.categories.map(x => LAB[x]).join(' · ');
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
    const c = await N.create(nm);
    st.textContent = ''; enter(c, nm);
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
    st.textContent = ''; enter(code, nm);
  } catch { st.textContent = 'Impossible de rejoindre.'; } finally { busy = false; }
}
const handleJoin = () => joinRoom($('roomCodeInput').value.trim().toUpperCase(), $('joinStatus'));
$('joinRoomBtn').onclick = handleJoin;
$('roomCodeInput').onkeydown = e => { if (e.key === 'Enter') handleJoin(); };

function enter(code, name) {
  cur = code; room = null; going = false; lastPub = '';
  D.online = { name, playerId: Net.F.uid, roomId: code };
  D.tab = 'multi';
  save();
  if (unsub) unsub();
  unsub = Net.watch(code, d => onRoom(code, d));
  clearInterval(hb);
  hb = setInterval(() => { if (room?.players?.[Net.F.uid]) Net.beat(cur, room); }, 15000);
}
function cleanup() { if (unsub) unsub(); unsub = null; clearInterval(hb); }
async function go(code) {
  if (going) return;
  going = true;
  cleanup();
  await Promise.race([Net.detach(), new Promise(r => setTimeout(r, 1200))]);
  location.href = 'game.html?mode=room&room=' + code;
}
function closeWait(msg) {
  cleanup(); cur = null; room = null;
  D.online = { name: onl().name || '' };
  save();
  $('waitingOverlay').style.display = 'none';
  $('joinStatus').textContent = msg || '';
}
function onRoom(code, d) {
  if (code !== cur || going) return;
  const n = Net.norm(d);
  if (!n || !n.players[Net.F.uid]) { closeWait(n ? 'Tu as quitté la room.' : 'La room a été fermée.'); return; }
  room = n;
  const pk = Object.keys(n.players).length + n.categories.join();
  if (Net.leaderOf(n) === Net.F.uid && n.public && pk !== lastPub) { lastPub = pk; Net.setPub(cur, n); }
  if (n.players[Net.F.uid].joinedAt !== onl().joinedAt) { D.online = { ...onl(), joinedAt: n.players[Net.F.uid].joinedAt }; save(); }
  if (Net.leaderOf(n) === Net.F.uid && n.leaderId !== Net.F.uid) Net.claim(cur);
  if (n.phase !== 'lobby' && !n.players[Net.F.uid].away) { go(code); return; }
  showWait();
}

function showWait() {
  const n = room, me = Net.F.uid, lead = Net.leaderOf(n) === me;
  const ps = Object.values(n.players).sort((a, b) => a.joinedAt - b.joinedAt);
  $('waitingOverlay').style.display = 'flex';
  $('displayRoomCode').textContent = cur;
  $('waitPublicWrap').hidden = !lead;
  if (lead) $('waitPublic').checked = n.public;
  const w = $('waitCats');
  w.className = 'gs-cat-grid';
  w.replaceChildren();
  for (const id of ALL) {
    const l = document.createElement('label'), i = document.createElement('input'), t = document.createElement('span');
    l.className = 'pub-check'; i.type = 'checkbox'; i.checked = n.categories.includes(id); i.disabled = !lead;
    if (lead) i.onchange = () => toggleCat(id, i);
    t.textContent = LAB[id];
    l.append(i, t);
    w.append(l);
  }
  $('waitingPlayers').replaceChildren(...ps.map(p => {
    const c = document.createElement('div');
    c.className = 'gs-player-chip' + (p.id === me ? ' me' : '') + (p.id === Net.leaderOf(n) ? ' leader' : '');
    c.textContent = p.name + (p.id === me ? ' (toi)' : '');
    return c;
  }));
  const sb = $('startBtn'), act = Net.actives(n).length;
  sb.hidden = false;
  sb.textContent = lead ? 'Lancer' : 'En attente';
  sb.setAttribute('aria-disabled', lead && n.phase === 'lobby' && act >= 3 ? 'false' : 'true');
  $('waitingHint').textContent = `${ps.length} / ${MAXP} joueurs · 3 joueurs minimum` + (n.phase !== 'lobby' ? ' · Manche en cours' : '');
  if (info) { $('waitingStatus').textContent = info; info = ''; }
}
function toggleCat(id, i) {
  if (!cur || !room || Net.leaderOf(room) !== Net.F.uid) return;
  const set = new Set(room.categories);
  if (i.checked) set.add(id); else set.delete(id);
  if (!set.size) { i.checked = true; $('waitingStatus').textContent = 'Garde au moins une catégorie.'; return; }
  $('waitingStatus').textContent = '';
  room.categories = ALL.filter(c => set.has(c));
  Net.setCats(cur, room.categories, room);
}
$('startBtn').onclick = async () => {
  if ($('startBtn').getAttribute('aria-disabled') === 'true' || busy || !cur || !room || Net.leaderOf(room) !== Net.F.uid) return;
  busy = true;
  try {
    const t = { parties: D.parties, posees: { ...(D.posees || {}) } };
    const e = await Net.launch(cur, room, t);
    if (e) $('waitingStatus').textContent = e;
    else { D.parties = t.parties; D.posees = t.posees; save(); }
  } catch {} finally { busy = false; }
};
$('waitPublic').onchange = () => {
  if (!cur || !room || Net.leaderOf(room) !== Net.F.uid) return;
  room.public = $('waitPublic').checked;
  Net.setOpen(cur, room.public, room);
};
$('leaveRoomBtn').onclick = async () => {
  if (!cur) return;
  const c = cur; cleanup();
  try { await Net.leave(c); } catch {}
  closeWait('');
};
$('copyCodeBtn').onclick = async () => {
  const b = $('copyCodeBtn');
  try { await navigator.clipboard.writeText(cur || ''); b.textContent = 'Copié !'; } catch { b.textContent = 'Copie impossible'; }
  setTimeout(() => { b.textContent = 'Copier'; }, 2000);
};

(async function restore() {
  if (D.tab === 'multi') switchTab('multi');
  const o = onl();
  if (!o.roomId || !o.name) return;
  const N = await net();
  if (!N) return;
  switchTab('multi');
  const err = await N.join(o.roomId, o.name, { joinedAt: o.joinedAt });
  if (err) { D.online = { name: o.name }; save(); return; }
  enter(o.roomId, o.name);
})();
