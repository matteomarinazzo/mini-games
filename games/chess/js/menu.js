import * as St from './core/store.js';
import { MODES, COLORS } from './core/rules.js';
import { CATS, PROFILES } from './core/profiles.js';

const $ = id => document.getElementById(id), NAME_KEY = 'mg_player_name', PAGE = 8;
const tabs = { solo: [$('tabSolo'), $('soloOptions')], multi: [$('tabMulti'), $('multiOptions')] };
const subs = { create: [$('subCreate'), $('createSection')], join: [$('subJoin'), $('joinSection')] };
const nameIn = $('playerNameInput');
let Net = null, tab = 'solo', cur = null, room = null, unsub = null, hb = null, stopPub = null, busy = false, going = false;
let pubs = [], page = 0, lastK = '';
const pick = { mode: null, color: null, prof: null };

const HINT = {
  'four-hands': 'Coéquipier en face, les deux autres adversaires. Jaune avec rouge, vert avec bleu.',
  'four-hands-2': 'Coéquipier à côté, un adversaire en face, l’autre de l’autre côté. Jaune avec rouge, vert avec bleu.',
  double: 'Coéquipier à côté sur le même échiquier, les deux adversaires en face. Jaune avec rouge, vert avec bleu.'
};
const modeById = id => MODES.find(m => m.id === id);
const profOf = x => PROFILES.find(p => 'ai:' + p.id === x);
const say = (id, t) => { $(id).textContent = t || ''; };

const svg = b => `<svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">${b}</svg>`;
const checker = (() => {
  let s = '';
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if ((x + y) % 2 === 0) s += `<rect class="f" x="${6 + x * 9}" y="${6 + y * 9}" width="9" height="9"/>`;
  return s + '<rect x="6" y="6" width="36" height="36"/>';
})();
const CROSS = '<polygon points="17,5 31,5 31,17 43,17 43,31 31,31 31,43 17,43 17,31 5,31 5,17 17,17"/>';
const SCH = {
  classic: svg(checker),
  three: svg('<polygon points="24,5 40.5,14.5 40.5,33.5 24,43 7.5,33.5 7.5,14.5"/><path d="M24 24V5M24 24L40.5 33.5M24 24L7.5 33.5"/>'),
  'four-hands': svg('<polygon points="17,5 31,5 31,17 43,17 43,31 31,31 31,43 17,43 17,31 5,31 5,17 17,17"/><circle cx="24" cy="38" r="2.6" fill="#e6b325" stroke="none"/><circle cx="24" cy="10" r="2.6" fill="#e03131" stroke="none"/><circle cx="38" cy="24" r="2.6" fill="#2f9e44" stroke="none"/><circle cx="10" cy="24" r="2.6" fill="#3b82f6" stroke="none"/>'),
  'four-hands-2': svg(CROSS + '<path d="M17 31L31 17"/><circle cx="24" cy="38" r="2.6" fill="#e6b325" stroke="none"/><circle cx="38" cy="24" r="2.6" fill="#e03131" stroke="none"/><circle cx="24" cy="10" r="2.6" fill="#2f9e44" stroke="none"/><circle cx="10" cy="24" r="2.6" fill="#3b82f6" stroke="none"/>'),
  double: svg('<rect x="3" y="13.5" width="42" height="21"/><path d="M24 13.5V34.5"/><circle cx="12" cy="30" r="2.4" fill="#e03131" stroke="none"/><circle cx="36" cy="30" r="2.4" fill="#e6b325" stroke="none"/><circle cx="36" cy="18" r="2.4" fill="#2f9e44" stroke="none"/><circle cx="12" cy="18" r="2.4" fill="#3b82f6" stroke="none"/>'),
  'four-players': svg('<polygon points="16.35,5.52 31.65,5.52 42.48,16.35 42.48,31.65 31.65,42.48 16.35,42.48 5.52,31.65 5.52,16.35"/><circle cx="24" cy="38.2" r="2.4" fill="#e6b325" stroke="none"/><circle cx="38.2" cy="24" r="2.4" fill="#2f9e44" stroke="none"/><circle cx="24" cy="9.8" r="2.4" fill="#e03131" stroke="none"/><circle cx="9.8" cy="24" r="2.4" fill="#3b82f6" stroke="none"/>'),
  'circular-small': svg('<circle cx="24" cy="24" r="20"/><circle cx="24" cy="24" r="14.2"/><circle cx="24" cy="24" r="8.5"/><circle cx="24" cy="41.1" r="2.4" fill="#e6b325" stroke="none"/><circle cx="41.1" cy="24" r="2.4" fill="#2f9e44" stroke="none"/><circle cx="24" cy="6.9" r="2.4" fill="#e03131" stroke="none"/><circle cx="6.9" cy="24" r="2.4" fill="#3b82f6" stroke="none"/>'),
  'circular-large': svg('<circle cx="24" cy="24" r="21"/><circle cx="24" cy="24" r="17.5"/><circle cx="24" cy="24" r="14"/><circle cx="24" cy="24" r="10.5"/><circle cx="24" cy="24" r="7"/><circle cx="24" cy="24" r="3.5"/><circle cx="24" cy="43.25" r="2.4" fill="#e6b325" stroke="none"/><circle cx="43.25" cy="24" r="2.4" fill="#2f9e44" stroke="none"/><circle cx="24" cy="4.75" r="2.4" fill="#e03131" stroke="none"/><circle cx="4.75" cy="24" r="2.4" fill="#3b82f6" stroke="none"/>'),
  'four-curves': svg('<polygon points="17.3,3 24,8.7 30.7,3 45,17.3 39.3,24 45,30.7 30.7,45 24,39.3 17.3,45 3,30.7 8.7,24 3,17.3"/><polygon points="24,16.6 31.4,24 24,31.4 16.6,24"/><circle cx="24" cy="35.4" r="2.4" fill="#e6b325" stroke="none"/><circle cx="35.4" cy="24" r="2.4" fill="#2f9e44" stroke="none"/><circle cx="24" cy="12.6" r="2.4" fill="#e03131" stroke="none"/><circle cx="12.6" cy="24" r="2.4" fill="#3b82f6" stroke="none"/>'),
  'half-boards': svg('<rect x="15.2" y="5" width="17.6" height="8.8"/><rect x="15.2" y="15" width="17.6" height="8.8"/><rect x="15.2" y="25" width="17.6" height="17.6"/><path d="M15.2 33.8H32.8" stroke-dasharray="2 2"/><circle cx="24" cy="9.4" r="2.4" fill="#3b82f6" stroke="none"/><circle cx="24" cy="19.4" r="2.4" fill="#e03131" stroke="none"/><circle cx="24" cy="29.4" r="2.4" fill="#2f9e44" stroke="none"/><circle cx="24" cy="38.2" r="2.4" fill="#e6b325" stroke="none"/>')
};

async function net() {
  try { Net = Net || await import('./net.js'); return (await Net.init()) ? Net : null; } catch { return null; }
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

function renderModes(root, sel, onPick, only) {
  root.replaceChildren(...MODES.filter(m => !only || m.id === only).map(m => {
    const live = m.playable && !!onPick, e = document.createElement(live ? 'button' : 'div');
    e.className = 'mode-card' + (m.id === sel ? ' sel' : '') + (m.playable && !onPick ? ' locked' : '');
    e.innerHTML = SCH[m.id] + '<b></b><small></small><em></em>';
    e.children[1].textContent = m.name;
    e.children[2].textContent = m.desc;
    e.children[3].textContent = m.order.map(c => COLORS[c].name).join(', ');
    e.children[3].hidden = !m.order.length;
    if (!m.playable) {
      e.setAttribute('aria-disabled', 'true');
      const b = document.createElement('span');
      b.className = 'soon-badge'; b.textContent = 'Bientôt';
      e.append(b);
    } else if (live) {
      e.type = 'button';
      e.setAttribute('aria-pressed', String(m.id === sel));
      e.onclick = () => onPick(m.id);
    }
    return e;
  }));
}

function renderProfiles(root, used, sel, onPick) {
  root.replaceChildren();
  for (const c of CATS) {
    const h = document.createElement('h4'), g = document.createElement('div');
    h.textContent = c; g.className = 'prof-grid';
    for (const p of PROFILES.filter(x => x.cat === c)) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'prof' + (p.id === sel ? ' sel' : ''); b.disabled = used.includes('ai:' + p.id);
      b.innerHTML = '<b></b><small></small>';
      b.children[0].textContent = p.name; b.children[1].textContent = p.style;
      b.onclick = () => onPick(p);
      g.append(b);
    }
    root.append(h, g);
  }
}

const prefs = () => St.load()?.last || { mode: null, profile: null, colors: {} };
function savePref() {
  const p = prefs(), colors = { ...(p.colors || {}) };
  if (pick.mode && pick.color !== null) colors[pick.mode] = pick.color;
  St.patch({ last: { mode: pick.mode, profile: pick.prof, colors } });
}
function drawSolo() {
  const m = modeById(pick.mode), row = $('colorRow');
  renderModes($('soloModes'), pick.mode, id => {
    pick.mode = id;
    const c = prefs().colors?.[id];
    pick.color = Number.isInteger(c) && c < modeById(id).seats ? c : null;
    savePref(); drawSolo();
  });
  row.replaceChildren(...(m ? m.order.map((c, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'gs-subtab' + (pick.color === i ? ' active' : ''); b.textContent = COLORS[c].name;
    b.onclick = () => { pick.color = i; savePref(); drawSolo(); };
    return b;
  }) : []));
  $('colorHint').textContent = !m ? 'Choisis d’abord un mode.' : HINT[m.id] || '';
  renderProfiles($('soloProfiles'), [], pick.prof, p => { pick.prof = p.id; savePref(); drawSolo(); });
  $('soloPlayBtn').disabled = !(m && m.playable && pick.color !== null && PROFILES.some(p => p.id === pick.prof));
}
function openSolo() {
  const p = prefs(), m = modeById(p.mode);
  pick.mode = m && m.playable ? m.id : null;
  const c = pick.mode ? p.colors?.[pick.mode] : null;
  pick.color = Number.isInteger(c) && c < m.seats ? c : null;
  pick.prof = PROFILES.some(x => x.id === p.profile) ? p.profile : null;
  drawSolo();
  $('soloOverlay').style.display = 'flex';
}
$('soloStartBtn').onclick = openSolo;
$('soloCloseBtn').onclick = () => { $('soloOverlay').style.display = 'none'; };
$('soloPlayBtn').onclick = () => {
  const m = modeById(pick.mode), P = PROFILES.find(x => x.id === pick.prof);
  if (!m || !m.playable || pick.color === null || !P) return;
  const pool = PROFILES.filter(x => x.cat === P.cat && x.id !== P.id);
  let first = true;
  const s = Array.from({ length: m.seats }, (_, i) => (i === pick.color ? 'me' : first ? (first = false, 'ai:' + P.id) : 'ai:' + pool.shift().id));
  savePref(); St.clear();
  location.href = 'game.html?' + new URLSearchParams({ mode: 'solo', m: m.id, s: s.join(',') });
};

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
$('roomCodeInput').oninput = e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4); };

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
  const el = $('pubList');
  el.replaceChildren();
  if (!total) {
    el.innerHTML = '<div class="pub-empty"><i>▦</i><p>Aucune room publique.</p><small>Crée une room publique pour être rejoint.</small></div>';
    return;
  }
  for (const r of pubs.slice(page * PAGE, page * PAGE + PAGE)) {
    const m = modeById(r.mode) || MODES[0], c = document.createElement('button');
    c.type = 'button'; c.className = 'pub-card';
    c.innerHTML = '<div class="pub-card-left"><span class="pub-host-name"></span><div class="pub-card-meta"><span class="pub-code"></span><span class="pub-mode"></span><span class="pub-players"></span></div></div><span class="pub-card-join">Rejoindre ›</span>';
    c.querySelector('.pub-host-name').textContent = r.host || 'Joueur';
    c.querySelector('.pub-code').textContent = r.code;
    c.querySelector('.pub-mode').textContent = m.name;
    c.querySelector('.pub-players').textContent = `👥 ${r.n}/${m.seats}`;
    c.onclick = () => joinRoom(r.code, $('pubStatus'));
    el.append(c);
  }
}
$('pubPrev').onclick = () => { page--; renderPub(); };
$('pubNext').onclick = () => { page++; renderPub(); };

function pushPub(force) {
  if (!cur || !room || room.status !== 'lobby' || Net.hostOf(room) !== Net.F.uid) return;
  const m = Net.modeOf(room), n = Net.occ(room).filter(Boolean).length;
  const p = Net.plist(room).filter(x => x.id === Net.F.uid || Net.present(x)).length, k = m.id + ':' + n + ':' + !!room.public;
  if (!force && k === lastK) return;
  lastK = k;
  const h = room.players[Net.F.uid];
  Net.setPublic(cur, room.public && n < m.seats ? { host: h?.name || 'Joueur', n, p, mode: m.id, max: m.seats } : null);
}

$('createRoomBtn').onclick = async () => {
  if (busy) return;
  const nm = getName();
  if (!nm) return;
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
  const nm = getName();
  if (!nm) return;
  if (code.length !== 4) { st.textContent = 'Code invalide.'; return; }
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
  cur = code; room = null; going = false; lastK = '';
  St.patch({ mode: 'multi', roomId: code, playerId: Net.F.uid });
  if (unsub) unsub();
  unsub = Net.watch(code, d => onRoom(code, d));
  clearInterval(hb);
  hb = setInterval(() => { if (room?.players?.[Net.F.uid]) { Net.beat(cur, room); pushPub(true); } }, 15000);
}
function cleanup() { if (unsub) unsub(); unsub = null; clearInterval(hb); }
function closeWait(msg) {
  cleanup(); cur = null; room = null; St.clear();
  $('profileOverlay').style.display = 'none';
  $('waitingOverlay').style.display = 'none';
  $('joinStatus').textContent = msg || '';
}
function go(code) {
  if (going) return;
  going = true;
  cleanup(); Net.attach(code, 'play');
  St.patch({ mode: 'multi', roomId: code, playerId: Net.F.uid });
  location.href = 'game.html?mode=multi&room=' + code;
}
function onRoom(code, d) {
  if (code !== cur || going) return;
  if (!d || !d.players?.[Net.F.uid]) { closeWait(d ? 'Tu as quitté la room.' : 'La room a été fermée.'); return; }
  room = d;
  if (d.status !== 'lobby') { go(code); return; }
  showWait(); pushPub();
}

const act = async p => { say('waitingStatus', (await p) || ''); };
function openProfiles(used, onPick) {
  renderProfiles($('profileList'), used, null, p => { $('profileOverlay').style.display = 'none'; onPick(p); });
  $('profileOverlay').style.display = 'flex';
}
$('profileClose').onclick = () => { $('profileOverlay').style.display = 'none'; };

function seatRow(s, m, o, host, uid, d) {
  const x = o[s], mine = x === uid, p = profOf(x), movable = !!m.teams && (mine || (!!p && host));
  const e = document.createElement('div'), b = document.createElement('button'), dot = document.createElement('i'), t = document.createElement('span');
  e.className = 'seat-row';
  b.type = 'button'; b.className = 'ct-chip' + (mine ? ' me' : '');
  dot.className = 'sdot'; dot.style.background = COLORS[m.colors[s]].hex;
  t.className = 'seat-txt';
  t.textContent = COLORS[m.colors[s]].name + ' · ' + (x ? (p ? p.name : d.players?.[x]?.name || 'Joueur') + (mine ? ' (toi)' : '') : 'Libre');
  b.append(dot, t);
  if (movable) { const a = document.createElement('span'); a.textContent = m.teams[0].includes(s) ? '›' : '‹'; b.append(a); }
  b.disabled = !!x && !mine && !movable;
  b.onclick = () => {
    if (!x) return act(Net.take(cur, room, s));
    if (mine) return act(m.teams ? Net.side(cur, room, s) : Net.vacate(cur, room));
    if (movable) act(Net.side(cur, room, s));
  };
  e.append(b);
  if (host && !x) {
    const a = document.createElement('button');
    a.type = 'button'; a.className = 'ct-mini'; a.textContent = '+ Profil'; a.setAttribute('aria-label', 'Ajouter un profil');
    a.onclick = () => openProfiles(o, q => act(Net.putAi(cur, room, s, q.id)));
    e.append(a);
  } else if (host && p) {
    const a = document.createElement('button');
    a.type = 'button'; a.className = 'ct-mini'; a.textContent = '✕'; a.setAttribute('aria-label', 'Retirer le profil');
    a.onclick = () => act(Net.dropAi(cur, room, s));
    e.append(a);
  }
  return e;
}
function drawSeats(m, o, host, uid, d) {
  const cols = document.createElement('div'), ord = document.createElement('p');
  cols.className = 'seat-cols' + (m.teams ? ' ct-teams' : '');
  if (m.teams) {
    cols.replaceChildren(...m.teams.map((g, t) => {
      const c = document.createElement('div'), h = document.createElement('h4');
      c.className = 'ct-col' + (g.every(s => o[s]) ? ' ok' : '');
      h.textContent = `Équipe ${t + 1} · ` + g.map(s => COLORS[m.colors[s]].name.toLowerCase()).join(' + ');
      c.append(h, ...g.map(s => seatRow(s, m, o, host, uid, d)));
      return c;
    }));
  } else cols.replaceChildren(...Array.from({ length: m.seats }, (_, s) => seatRow(s, m, o, host, uid, d)));
  ord.className = 'order-line';
  ord.textContent = 'Ordre des tours : ' + m.order.map(c => COLORS[c].name.toLowerCase()).join(', ') + '.';
  $('roomSeats').replaceChildren(cols, ord);
}
function showWait() {
  const d = room, uid = Net.F.uid, host = Net.hostOf(d) === uid, m = Net.modeOf(d), o = Net.occ(d);
  $('waitingOverlay').style.display = 'flex';
  $('displayRoomCode').textContent = cur;
  $('waitPublicWrap').hidden = !host;
  if (host) $('waitPublic').checked = !!d.public;
  $('roomModeLabel').textContent = host ? 'Mode' : 'Mode choisi par l’hôte';
  renderModes($('roomModes'), m.id, host ? id => act(Net.setMode(cur, id, room)) : null, host ? null : m.id);
  drawSeats(m, o, host, uid, d);
  const free = o.filter(x => !x).length;
  const seatless = Net.plist(d).filter(p => (p.id === uid || Net.present(p)) && !o.includes(p.id)).length;
  $('fillBtn').hidden = !(host && free >= 2 && o.some(x => x.startsWith('ai:')));
  $('startBtn').hidden = !host; $('startBtn').disabled = !(!free && !seatless);
  $('waitingHint').textContent = !host ? 'L’hôte lance la partie.'
    : free ? `Il reste ${free} place${free > 1 ? 's' : ''} libre${free > 1 ? 's' : ''}.`
      : seatless ? 'Chaque joueur doit avoir une place.' : 'Tu peux lancer la partie.';
}
setInterval(() => { if (room && $('waitingOverlay').style.display !== 'none') showWait(); }, 5000);

$('waitPublic').onchange = async () => {
  if (!cur || !room || Net.hostOf(room) !== Net.F.uid) return;
  room.public = $('waitPublic').checked;
  pushPub(true);
  try { await Net.setOpen(cur, room.public); } catch {}
};
$('fillBtn').onclick = () => { if (cur && room) act(Net.fillAi(cur, room)); };
$('startBtn').onclick = async () => {
  if (busy || !cur || !room) return;
  busy = true;
  try { say('waitingStatus', (await Net.start(cur, room)) || ''); } catch { say('waitingStatus', 'Lancement impossible.'); } finally { busy = false; }
};
$('leaveRoomBtn').onclick = async () => {
  if (!cur) return;
  const c = cur;
  going = true; cleanup();
  try { await Net.leave(c); } catch {}
  going = false; closeWait('');
};
$('copyCodeBtn').onclick = async () => {
  const b = $('copyCodeBtn');
  try { await navigator.clipboard.writeText(cur || ''); b.textContent = 'Copié !'; } catch { b.textContent = 'Copie impossible'; }
  setTimeout(() => { b.textContent = 'Copier'; }, 2000);
};
addEventListener('beforeunload', () => { if (cur && room && Net.hostOf(room) === Net.F.uid && room.public) Net.setPublic(cur, null); });

(async function restore() {
  const reload = performance.getEntriesByType?.('navigation')?.[0]?.type === 'reload', sv = St.load();
  if (!sv?.mode) return;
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
