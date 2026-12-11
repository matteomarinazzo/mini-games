import { load, save, clear, loadNext, loadRec } from './core/storage.js';
import * as N from './net.js';

const St = { load, save, clear };

const $ = id => document.getElementById(id), NAME_KEY = N.NAME_KEY, PAGE = 3;
const tabs = { solo: [$('tabSolo'), $('soloOptions')], multi: [$('tabMulti'), $('multiOptions')] };
let mapId = 'serpent', MAPS = [];
const subs = { create: [$('subCreate'), $('createSection')], join: [$('subJoin'), $('joinSection')] };
const nameIn = $('playerNameInput');
let tab = 'solo', cur = null, room = null, unsub = null, hb = null, stopPub = null, pubTimer = null, pubOn = false, busy = false, going = false, pubs = [], page = 0;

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

function pick(id) {
  mapId = id;
  for (const b of document.querySelectorAll('.mp-card')) { const on = b.dataset.map === id; b.classList.toggle('active', on); b.setAttribute('aria-pressed', String(on)); }
}
fetch('js/data/maps.json').then(r => r.json()).then(MP => {
  MAPS = MP.maps;
  const nx = loadNext(), rc = loadRec();
  for (const box of [$('mpSolo'), $('mpMulti')]) MP.maps.forEach((mp, i) => {
    const lock = i >= nx, on = !lock && mp.id === mapId, b = document.createElement('button'), s = document.createElement('span');
    b.type = 'button'; b.className = 'mp-card' + (on ? ' active' : ''); b.dataset.map = mp.id; b.setAttribute('aria-pressed', String(on)); b.disabled = lock;
    s.textContent = lock ? 'Bloqué' : mp.name;
    if (!lock) { const r = document.createElement('small'); r.textContent = 'Record ∞ ' + (rc[mp.id] || '—'); s.append(r); }
    b.innerHTML = `<svg viewBox="0 0 ${MP.cols * 10} ${MP.rows * 10}" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="${mp.path.map(p => `${p[0] * 10 + 5},${p[1] * 10 + 5}`).join(' ')}"/></svg>`;
    b.prepend(s); b.onclick = () => pick(mp.id); box.append(b);
  });
}).catch(() => { });

$('soloStartBtn').onclick = () => { if (MAPS.findIndex(m => m.id === mapId) >= loadNext()) return; St.clear(); location.href = 'game.html?map=' + mapId; };

try { nameIn.value = localStorage.getItem(NAME_KEY) || ''; } catch { }
nameIn.oninput = () => {
  const n = nameIn.value.trim();
  if (n) { nameIn.style.borderColor = ''; try { localStorage.setItem(NAME_KEY, n); } catch { } }
};
function getName() {
  const n = nameIn.value.trim();
  if (!n) { switchTab('multi'); nameIn.focus(); nameIn.style.borderColor = 'var(--rose)'; return null; }
  try { localStorage.setItem(NAME_KEY, n); } catch { }
  return n;
}
$('roomCodeInput').oninput = e => { e.target.value = N.code(e.target.value); };
const newPlayer = nm => ({ name: nm, score: 0, uid: N.F.uid, joined: N.ts(), lastSeen: N.ts(), away: false, nx: loadNext() });

async function watchPub() {
  if (stopPub) return;
  stopPub = 1;
  if (!(await N.initFb())) { stopPub = null; return; }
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
    el.innerHTML = '<div class="pub-empty"><p>Aucune room publique.</p><small>Crée une room publique pour être rejoint.</small></div>';
    return;
  }
  for (const r of pubs.slice(page * PAGE, page * PAGE + PAGE)) {
    const c = document.createElement('button');
    c.type = 'button'; c.className = 'pub-card';
    c.innerHTML = '<div class="pub-card-left"><span class="pub-host-name"></span><div class="pub-card-meta"><span class="pub-code"></span><span class="pub-map"></span><span class="pub-n"></span></div></div><span class="pub-card-join">Rejoindre ›</span>';
    c.querySelector('.pub-host-name').textContent = r.host || 'Joueur';
    c.querySelector('.pub-code').textContent = r.code;
    c.querySelector('.pub-map').textContent = r.mapName || '';
    c.querySelector('.pub-n').textContent = `👥 ${r.n || 1}/${r.max || 8}`;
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
    if (!(await N.initFb())) { st.textContent = 'Multijoueur indisponible hors ligne.'; return; }
    let made = null;
    for (let i = 0; i < 3 && !made; i++) {
      const c = N.genCode();
      const ok = await N.F.fb.createRoom(N.gameIdOf(c), {
        code: c, state: 'waiting', mapId, maxPlayers: 8, fillWithAI: false,
        aiCount: 0, leaderId: N.F.uid, public: false, createdAt: N.ts(),
        players: { [N.F.uid]: newPlayer(nm) }
      });
      if (ok) made = c;
    }
    if (!made) throw new Error('createRoom');
    st.textContent = ''; enter(made);
  } catch { st.textContent = 'Création impossible.'; } finally { busy = false; }
};
async function joinRoom(code, st) {
  if (busy) return;
  const nm = getName(); if (!nm) return;
  if (code.length !== 6) { st.textContent = 'Code invalide.'; return; }
  busy = true; st.textContent = 'Recherche…';
  try {
    if (!(await N.initFb())) { st.textContent = 'Multijoueur indisponible hors ligne.'; return; }
    const id = N.gameIdOf(code), d = await N.F.fb.getRoom(id);
    if (!d) { st.textContent = 'Room introuvable.'; return; }
    if (d.players && d.players[N.F.uid]) { await rejoin(code, d); st.textContent = ''; return; }
    if (N.isDead(d)) { await N.F.fb.deleteRoom(id); st.textContent = 'Room introuvable.'; return; }
    if (d.state !== 'waiting') { st.textContent = 'La partie a déjà commencé.'; return; }
    if (Object.keys(d.players || {}).length >= (d.maxPlayers || 8)) { st.textContent = `Room pleine (${d.maxPlayers || 8} joueurs).`; return; }
    const r = await N.F.fb.joinRoom(id, newPlayer(nm));
    if (r !== true) { st.textContent = 'Impossible de rejoindre.'; return; }
    st.textContent = ''; enter(code);
  } catch { st.textContent = 'Impossible de rejoindre.'; } finally { busy = false; }
}
const handleJoin = () => joinRoom($('roomCodeInput').value.trim().toUpperCase(), $('joinStatus'));
$('joinRoomBtn').onclick = handleJoin;
$('roomCodeInput').onkeydown = e => { if (e.key === 'Enter') handleJoin(); };
async function rejoin(code, d) {
  if (d.state === 'playing') {
    await N.F.fb.updateRoom(N.gameIdOf(code), { [`players/${N.F.uid}/away`]: false, [`players/${N.F.uid}/lastSeen`]: N.ts() });
    go2(code);
  } else enter(code);
}

function enter(code) {
  cur = code; room = null; going = false; N.saveRoom(code);
  if (unsub) unsub();
  unsub = N.watch(code, d => onRoom(code, d));
  clearInterval(hb); N.beat(code); hb = setInterval(() => N.beat(code), N.HB);
}
function stopPubPush() {
  if (pubTimer) { clearInterval(pubTimer); pubTimer = null; }
  if (pubOn && cur) { pubOn = false; N.setPublic(cur, null); }
}
function closeWait(msg) {
  stopPubPush();
  if (unsub) unsub(); unsub = null; clearInterval(hb);
  cur = null; room = null; N.clearSavedRoom();
  $('waitingOverlay').style.display = 'none';
  $('joinStatus').textContent = msg || '';
}
function go2(code) {
  if (going) return; going = true;
  stopPubPush();
  if (unsub) unsub(); unsub = null; clearInterval(hb);
  location.href = 'game.html?room=' + code;
}
function onRoom(code, d) {
  if (code !== cur || going) return;
  if (!d || !d.players?.[N.F.uid]) { closeWait(d ? 'Tu as quitté la room.' : 'La room a été fermée.'); return; }
  room = d;
  if (d.state === 'playing' && d.seats) { go2(code); return; }
  showWait();
}
function syncPublic(d) {
  clearInterval(pubTimer); pubTimer = null;
  if (!(d.public && d.state === 'waiting')) { if (pubOn && cur) { pubOn = false; N.setPublic(cur, null); } return; }
  pubOn = true;
  const push = () => {
    const r = room;
    if (!r || !cur || N.hostOf(r) !== N.F.uid || !r.public || r.state !== 'waiting') { if (pubOn && cur) { pubOn = false; N.setPublic(cur, null); } return; }
    const mp = MAPS.find(m => m.id === r.mapId), n = N.order(r).filter(([u, p]) => u === N.F.uid || N.isPresent(p)).length;
    return N.setPublic(cur, { host: r.players?.[r.leaderId]?.name || 'Joueur', mapId: r.mapId, mapName: mp ? mp.name : '', n, max: r.maxPlayers || 8 });
  };
  push();
  pubTimer = setInterval(push, 15000);
}
function showWait() {
  const d = room, ps = N.order(d), host = N.hostOf(d) === N.F.uid, n = ps.filter(([u, p]) => u === N.F.uid || N.isPresent(p)).length;
  $('waitingOverlay').style.display = 'flex';
  $('displayRoomCode').textContent = cur;
  $('waitPublicWrap').hidden = !host;
  if (host) { $('waitPublic').checked = !!d.public; syncPublic(d); }
  $('waitingPlayers').replaceChildren(...ps.map(([u, p]) => {
    const c = document.createElement('div');
    c.className = 'gs-player-chip' + (u === N.F.uid ? ' me' : '') + (u === N.hostOf(d) ? ' leader' : '') + (u !== N.F.uid && !N.isPresent(p) ? ' off' : '');
    c.textContent = (p.name || 'Joueur') + (u === N.F.uid ? ' (toi)' : '');
    return c;
  }));
  $('startBtn').hidden = !host;
  $('startBtn').disabled = n < 2;
  $('waitingHint').textContent = `${n} joueur${n > 1 ? 's' : ''} présent${n > 1 ? 's' : ''} (max ${d.maxPlayers || 8}). ` + (host ? (n < 2 ? 'Attends un autre joueur.' : 'Tu peux lancer la partie.') : 'L’auteur lance la partie.');
}
setInterval(() => { if (room && $('waitingOverlay').style.display === 'flex') showWait(); }, 5000);

$('waitPublic').onchange = async () => {
  if (!cur || !room || N.hostOf(room) !== N.F.uid) return;
  room.public = $('waitPublic').checked;
  syncPublic(room);
  try { await N.F.fb.updateRoom(N.gameIdOf(cur), { public: room.public }); } catch { }
};
$('startBtn').onclick = async () => {
  if (busy || !cur) return; busy = true;
  try {
    const id = N.gameIdOf(cur), d = await N.F.fb.getRoom(id);
    if (!d || d.state !== 'waiting' || N.hostOf(d) !== N.F.uid) return;
    stopPubPush();
    await N.setPublic(cur, null);
    const ps = N.order(d), max = d.maxPlayers || 8, keep = ps.filter(([u, p]) => u === N.F.uid || N.isPresent(p)).map(x => x[0]).sort((a, b) => (b === N.F.uid) - (a === N.F.uid)).slice(0, max);
    if (keep.length < 2) return;
    const up = { state: 'playing', leaderId: N.F.uid, seats: keep.map(u => ({ u, n: d.players[u].name || 'Joueur' })) };
    ps.forEach(([x]) => { if (!keep.includes(x)) up[`players/${x}`] = null; });
    await N.F.fb.updateRoom(id, up);
  } catch { } finally { busy = false; }
};
$('leaveRoomBtn').onclick = async () => {
  if (!cur) return;
  const c = cur; going = true; stopPubPush();
  if (unsub) unsub(); unsub = null; clearInterval(hb);
  try { await N.leaveRoom(c, false); } catch { }
  going = false; closeWait('');
};
$('copyCodeBtn').onclick = async () => {
  const b = $('copyCodeBtn');
  try { await navigator.clipboard.writeText(cur || ''); b.textContent = 'Copié !'; } catch { b.textContent = 'Copie impossible'; }
  setTimeout(() => { b.textContent = 'Copier'; }, 2000);
};
addEventListener('beforeunload', () => { if (pubOn && cur && room && N.hostOf(room) === N.F.uid) N.setPublic(cur, null); });

(async function restore() {
  const reload = performance.getEntriesByType?.('navigation')?.[0]?.type === 'reload', sv = St.load();
  if (sv) { if (reload) { location.replace('game.html'); return; } St.clear(); }
  const c = N.readSavedRoom();
  if (!c || !(await N.initFb())) return;
  const d = await N.F.fb.getRoom(N.gameIdOf(c));
  if (!d || !d.players?.[N.F.uid] || (d.state !== 'waiting' && d.state !== 'playing')) { N.clearSavedRoom(); return; }
  switchTab('multi');
  if (d.state === 'playing') { const b = $('resumeRoomBtn'); b.hidden = false; b.onclick = () => rejoin(c, d).catch(() => { $('createStatus').textContent = 'Reprise impossible.'; }); } else enter(c);
})();
