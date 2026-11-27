import * as St from './core/store.js';

const $ = id => document.getElementById(id), NAME_KEY = 'mg_player_name', PAGE = 8;
const opt = { d: 'normal', n: 2, m: 'ffa' };
const tabs = { solo: [$('tabSolo'), $('soloOptions')], multi: [$('tabMulti'), $('multiOptions')] };
const subs = { create: [$('subCreate'), $('createSection')], join: [$('subJoin'), $('joinSection')] };
const nameIn = $('playerNameInput');
let Net = null, tab = 'solo', cur = null, room = null, unsub = null, hb = null, stopPub = null, busy = false, going = false;
let pubs = [], page = 0, lastN = -1;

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

/* Solo */
function seg(id, key) {
  const row = $(id);
  row.onclick = e => {
    const b = e.target.closest('[data-v]'); if (!b) return;
    opt[key] = key === 'n' ? +b.dataset.v : b.dataset.v;
    for (const x of row.children) x.classList.toggle('active', x === b);
    $('modeSoloRow').hidden = opt.n !== 4;
  };
}
seg('diffRow', 'd'); seg('cntRow', 'n'); seg('modeRow2', 'm');
$('soloStartBtn').onclick = () => {
  St.clear();
  location.href = `game.html?mode=solo&d=${opt.d}&n=${opt.n}&m=${opt.n === 4 ? opt.m : 'ffa'}`;
};

/* Pseudo */
try { nameIn.value = localStorage.getItem(NAME_KEY) || ''; } catch { /* ignore */ }
nameIn.oninput = () => {
  const n = nameIn.value.trim();
  if (n) { nameIn.style.borderColor = ''; try { localStorage.setItem(NAME_KEY, n); } catch { /* ignore */ } }
};
function getName() {
  const n = nameIn.value.trim();
  if (!n) { switchTab('multi'); nameIn.focus(); nameIn.style.borderColor = 'var(--rose)'; return null; }
  try { localStorage.setItem(NAME_KEY, n); } catch { /* ignore */ }
  return n;
}
$('roomCodeInput').oninput = e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4); };

/* Rooms publiques */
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
    el.innerHTML = '<div class="pub-empty"><i>🧱</i><p>Aucune room publique.</p><small>Crée une room publique pour être rejoint.</small></div>';
    return;
  }
  for (const r of pubs.slice(page * PAGE, page * PAGE + PAGE)) {
    const c = document.createElement('button');
    c.type = 'button'; c.className = 'pub-card';
    c.innerHTML = '<div class="pub-card-left"><span class="pub-host-name"></span><div class="pub-card-meta"><span class="pub-code"></span><span class="pub-players"></span></div></div><span class="pub-card-join">Rejoindre ›</span>';
    c.querySelector('.pub-host-name').textContent = r.host || 'Joueur';
    c.querySelector('.pub-code').textContent = r.code;
    c.querySelector('.pub-players').textContent = `👥 ${r.n}/4`;
    c.onclick = () => joinRoom(r.code, $('pubStatus'));
    el.append(c);
  }
}
$('pubPrev').onclick = () => { page--; renderPub(); };
$('pubNext').onclick = () => { page++; renderPub(); };

function pushPub(force) {
  if (!cur || !room || room.status !== 'lobby' || Net.hostOf(room) !== Net.F.uid) return;
  const n = Net.plist(room).filter(p => p.id === Net.F.uid || Net.present(p)).length;
  if (!force && n === lastN) return;
  lastN = n;
  const h = room.players[Net.F.uid];
  Net.setPublic(cur, room.public && n < 4 ? { host: h?.name || 'Joueur', n } : null);
}

/* Créer / rejoindre */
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
  if (code.length !== 4) { st.textContent = 'Code invalide.'; return; }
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
  cur = code; room = null; going = false; lastN = -1;
  St.save({ mode: 'multi', roomId: code, playerId: Net.F.uid, state: null });
  if (unsub) unsub();
  unsub = Net.watch(code, d => onRoom(code, d));
  clearInterval(hb);
  hb = setInterval(() => { if (room?.players?.[Net.F.uid]) { Net.beat(cur, room); pushPub(true); } }, 15000);
}
function cleanup() { if (unsub) unsub(); unsub = null; clearInterval(hb); }
function closeWait(msg) {
  cleanup(); cur = null; room = null; St.clear();
  $('waitingOverlay').style.display = 'none';
  $('joinStatus').textContent = msg || '';
}
function go(code) {
  if (going) return; going = true;
  cleanup(); Net.attach(code, 'play');
  St.save({ mode: 'multi', roomId: code, playerId: Net.F.uid, state: null });
  location.href = 'game.html?mode=multi&room=' + code;
}
function onRoom(code, d) {
  if (code !== cur || going) return;
  if (!d || !d.players?.[Net.F.uid]) { closeWait(d ? 'Tu as quitté la room.' : 'La room a été fermée.'); return; }
  room = d;
  if (d.status !== 'lobby') { go(code); return; }
  showWait(); pushPub();
}

/* Salon */
function chip(p) {
  const c = document.createElement('div');
  c.className = 'gs-player-chip' + (p.id === Net.F.uid ? ' me' : '') + (p.id === room.hostId ? ' leader' : '');
  c.textContent = (p.name || 'Joueur') + (p.id === Net.F.uid ? ' (toi)' : '');
  return c;
}
function renderTeams(ps, host) {
  for (const t of [0, 1]) {
    const L = ps.filter(p => p.team === t), col = $('col' + t);
    col.replaceChildren(...L.map(p => {
      const b = document.createElement('button'), a = document.createElement('span');
      b.type = 'button'; b.className = 'ct-chip' + (p.id === Net.F.uid ? ' me' : '');
      b.append((p.name || 'Joueur') + (p.id === Net.F.uid ? ' (toi)' : ''), a);
      a.textContent = t ? '‹' : '›';
      b.disabled = !(host || p.id === Net.F.uid);
      b.onclick = () => Net.setTeam(cur, p.id, 1 - t);
      return b;
    }));
    col.parentElement.classList.toggle('ok', L.length === 2);
  }
}
function showWait() {
  const d = room, uid = Net.F.uid, ps = Net.plist(d).filter(p => p.id === uid || Net.present(p));
  const n = ps.length, host = Net.hostOf(d) === uid, teams = d.mode === 'teams' && n === 4;
  $('waitingOverlay').style.display = 'flex';
  $('displayRoomCode').textContent = cur;
  $('waitPublicWrap').hidden = !host;
  if (host) $('waitPublic').checked = !!d.public;
  if (host && d.mode === 'teams' && n < 4) Net.setMode(cur, 'ffa', d);
  $('modeRow').hidden = n < 4;
  for (const b of $('modeRow').children) { b.classList.toggle('active', b.dataset.m === (teams ? 'teams' : 'ffa')); b.disabled = !host; }
  $('teamBoard').hidden = !teams; $('waitingPlayers').hidden = teams;
  if (teams) renderTeams(ps, host); else $('waitingPlayers').replaceChildren(...ps.map(chip));
  const ok = n >= 2 && (!teams || ps.filter(p => p.team === 0).length === 2);
  $('startBtn').hidden = !host; $('startBtn').disabled = !ok;
  $('waitingHint').textContent = !host ? 'L’hôte lance la partie.' : n < 2 ? 'Attends un autre joueur.' : teams && !ok ? 'Il faut 2 joueurs par équipe.' : 'Tu peux lancer la partie.';
}
setInterval(() => { if (room && $('waitingOverlay').style.display !== 'none') showWait(); }, 5000);

$('waitPublic').onchange = async () => {
  if (!cur || !room || Net.hostOf(room) !== Net.F.uid) return;
  room.public = $('waitPublic').checked;
  pushPub(true);
  try { await Net.setOpen(cur, room.public); } catch { /* ignore */ }
};
$('modeRow').onclick = e => {
  const b = e.target.closest('[data-m]');
  if (b && room && Net.hostOf(room) === Net.F.uid) Net.setMode(cur, b.dataset.m, room);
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
addEventListener('beforeunload', () => { if (cur && room && Net.hostOf(room) === Net.F.uid && room.public) Net.setPublic(cur, null); });

/* F5 : restauration. Retour normal au menu : cache vidé (et room quittée). */
(async function restore() {
  const reload = performance.getEntriesByType?.('navigation')?.[0]?.type === 'reload', sv = St.load();
  if (!sv) return;
  if (!reload) {
    St.clear();
    if (sv.mode === 'multi' && sv.roomId) { const N = await net(); if (N) N.leave(sv.roomId).catch(() => { }); }
    return;
  }
  if (sv.mode === 'solo' && sv.state) { location.replace('game.html?mode=solo'); return; }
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
