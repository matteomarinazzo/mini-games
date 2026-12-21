// Menu: tabs, packs library, online rooms (create, public list, join by code or link) and lobby.
import { MINP, ROLE_NAME, CAMP_NAME, checkRoles, cleanCfg } from './core/engine.js';
import { S, save, myName, saveName, cutName, loadPacks, selectedPacks, buildPool } from './core/store.js';
import { $, el, btn, icon, withIcon, roleArt, toast, modal } from './core/ui.js';
import { packLibrary, packPicker } from './core/packs-ui.js';
import { settingsBoxes, settingsSummary } from './core/setup-ui.js';

const PAGE = 6, P = new URLSearchParams(location.search);
const tabs = { solo: [$('tabSolo'), $('soloOptions')], multi: [$('tabMulti'), $('multiOptions')], packs: [$('tabPacks'), $('packsOptions')] };
const subs = { create: [$('subCreate'), $('createSection')], join: [$('subJoin'), $('joinSection')] };
const nameIn = $('playerNameInput'), codeIn = $('roomCodeInput');
let N = null, cur = null, room = null, unsub = null, hb = null, stopPub = null, busy = false, pubs = [], page = 0, going = false, lsig = '', wT = 0;
const joinCode = (P.get('join') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
if (P.get('info')) toast(P.get('info'));
if (P.has('info') || P.has('join')) history.replaceState(null, '', location.pathname);

async function net() {
  N = N || await import('./net.js');
  return (await N.init()) ? N : null;
}

/* ---------- Tabs ---------- */
function switchTab(t) {
  for (const k in tabs) { tabs[k][0].classList.toggle('active', k === t); tabs[k][0].setAttribute('aria-selected', k === t); tabs[k][1].hidden = k !== t; }
  S.tab = t; save();
  if (t === 'multi') checkOnline();
  if (t === 'packs') packLibrary($('packLib'));
}
function switchSub(s) { for (const k in subs) { subs[k][0].classList.toggle('active', k === s); subs[k][1].hidden = k !== s; } }
for (const k in tabs) tabs[k][0].onclick = () => switchTab(k);
for (const k in subs) subs[k][0].onclick = () => switchSub(k);
$('soloStartBtn').onclick = () => { location.href = 'game.html'; };

for (const [id, r] of [['artCivil', 'civil'], ['artUc', 'undercover'], ['artMw', 'mrwhite']]) $(id).append(roleArt(r, 72));

/* ---------- Stats ---------- */
function stats() {
  const s = S.stats, bar = $('statsBar'), rate = s.online ? Math.round((s.wins / s.online) * 100) : 0;
  const item = (n, l) => { const d = el('div', 'st-item'); d.append(el('strong', '', String(n)), el('span', '', l)); return d; };
  bar.replaceChildren(item(s.local, 'parties sur un appareil'), item(s.online, 'parties en ligne'), item(s.online ? rate + ' %' : '–', 'victoires en ligne'), btn(withIcon('chart', 'Historique'), showHistory, 'uc-btn ghost small'));
}
function showHistory() {
  const body = el('div', 'hist');
  const r = S.stats.roles, l = el('div', 'hist-roles');
  for (const k of ['civil', 'undercover', 'mrwhite']) { const d = el('div', 'hist-role ' + k); d.append(roleArt(k, 40), el('strong', '', ROLE_NAME[k]), el('span', '', `${r[k][1]} / ${r[k][0]} victoires`)); l.append(d); }
  body.append(el('p', 'note', 'Tes rôles en ligne'), l);
  if (!S.hist.length) body.append(el('p', 'uc-modal-text', 'Aucune partie terminée pour l’instant.'));
  else {
    const ul = el('ul', 'hist-list');
    for (const h of S.hist) {
      const li = el('li'), d = new Date(h.t);
      li.append(el('span', 'hist-d', d.toLocaleDateString('fr-CH', { day: '2-digit', month: '2-digit' }) + ' · ' + (h.mode === 'online' ? 'En ligne' : 'Un appareil')),
        el('strong', '', `${CAMP_NAME[h.camp] || '?'} gagnent`), el('span', 'hist-w', Array.isArray(h.words) ? `${h.words[0]} / ${h.words[1]}` : ''));
      if (h.mode === 'online' && h.role) li.append(el('span', 'verdict-s ' + (h.win ? 'ok' : 'ko'), `${ROLE_NAME[h.role]} · ${h.win ? 'Gagné' : 'Perdu'}`));
      ul.append(li);
    }
    body.append(el('p', 'note', 'Dernières parties'), ul);
  }
  modal({ title: 'Historique', body, actions: [{ label: 'Fermer', kind: 'ghost' }] });
}

/* ---------- Online: name, availability, public rooms ---------- */
nameIn.value = myName();
nameIn.oninput = () => { const n = cutName(nameIn.value); if (n) nameIn.classList.remove('bad'); saveName(n); };
function getName() {
  const n = cutName(nameIn.value);
  if (!n) { switchTab('multi'); nameIn.focus(); nameIn.classList.add('bad'); toast('Choisis un pseudo pour jouer en ligne.'); return null; }
  saveName(n);
  return n;
}
codeIn.oninput = () => { codeIn.value = codeIn.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6); };

let online = null;
async function checkOnline() {
  if (!online) online = !!(await net());
  $('onlineOff').hidden = online;
  for (const b of document.querySelectorAll('.needs-online')) b.disabled = !online;
  if (online) watchPub();
  return online;
}
function watchPub() {
  if (stopPub) return;
  stopPub = N.watchPublic(l => { pubs = l; renderPub(); });
}
function renderPub() {
  const total = pubs.length, pages = Math.max(1, Math.ceil(total / PAGE));
  page = Math.max(0, Math.min(page, pages - 1));
  for (const b of [$('pubBadge'), $('multiPubBadge')]) { b.textContent = total; b.hidden = !total; }
  $('pubCount').textContent = `${total} room${total > 1 ? 's' : ''}`;
  $('pubPrev').disabled = page === 0; $('pubNext').disabled = page >= pages - 1;
  $('pubPage').textContent = `Page ${page + 1} / ${pages}`;
  const list = $('pubList');
  if (!total) {
    const e = el('div', 'pub-empty');
    e.append(icon('search', 28), el('p', '', 'Aucune room publique.'), el('small', '', 'Crée une room publique pour être rejoint.'));
    list.replaceChildren(e);
    return;
  }
  list.replaceChildren(...pubs.slice(page * PAGE, page * PAGE + PAGE).map(r => {
    const full = r.count >= r.max, open = r.status === 'lobby' && !full;
    const c = el('div', 'pub-card' + (open ? '' : ' closed')), left = el('div', 'pub-card-left'), meta = el('div', 'pub-card-meta');
    meta.append(el('span', '', `Hôte : ${r.host}`), el('span', 'pub-places', `${r.count} / ${r.max}`), el('span', 'pub-state ' + r.status, r.status === 'lobby' ? (full ? 'Complète' : 'En attente') : 'En cours'));
    left.append(el('span', 'pub-host-name', r.name), meta);
    const b = btn('Rejoindre', () => joinRoom(r.code, $('pubStatus')), 'uc-btn small');
    b.disabled = !open;
    c.append(left, b);
    return c;
  }));
}
$('pubPrev').onclick = () => { page--; renderPub(); };
$('pubNext').onclick = () => { page++; renderPub(); };
setInterval(() => { if (pubs.length) renderPub(); }, 30000);

/* ---------- Create / join ---------- */
async function create() {
  if (busy) return;
  const nm = getName(); if (!nm) return;
  const st = $('createStatus');
  busy = true; st.textContent = 'Création…';
  try {
    if (!(await checkOnline())) { st.textContent = 'Mode en ligne indisponible.'; return; }
    const c = await N.create(nm, $('roomNameInput').value.replace(/\s+/g, ' ').trim().slice(0, 30));
    st.textContent = '';
    enter(c, nm);
  } catch { st.textContent = 'Création impossible, réessaie.'; } finally { busy = false; }
}
$('createRoomBtn').onclick = create;

async function joinRoom(code, st) {
  if (busy) return;
  const nm = getName(); if (!nm) return;
  if (code.length < 5) { st.textContent = 'Code invalide.'; return; }
  busy = true; st.textContent = 'Connexion…';
  try {
    if (!(await checkOnline())) { st.textContent = 'Mode en ligne indisponible.'; return; }
    const err = await N.join(code, nm);
    if (err) { st.textContent = err; return; }
    st.textContent = '';
    if ((await N.get(code))?.status !== 'lobby') { S.online = { name: nm, roomId: code }; save(); go(code); return; }
    enter(code, nm);
  } catch { st.textContent = 'Impossible de rejoindre.'; } finally { busy = false; }
}
$('joinRoomBtn').onclick = () => joinRoom(codeIn.value.trim(), $('joinStatus'));
codeIn.onkeydown = e => { if (e.key === 'Enter') joinRoom(codeIn.value.trim(), $('joinStatus')); };

/* ---------- Lobby ---------- */
function enter(code, name) {
  cur = code; room = null; going = false; lsig = '';
  S.online = { ...S.online, name, roomId: code }; save();
  if (unsub) unsub();
  unsub = N.watch(code, d => onRoom(code, d));
  clearInterval(hb);
  const beat = () => { if (room) N.beat(cur, room); };
  hb = setInterval(() => { beat(); drawLobby(); }, N.BEAT / 2);
}
function cleanup() { if (unsub) unsub(); unsub = null; clearInterval(hb); }
function closeLobby(msg) {
  cleanup(); cur = null; room = null;
  S.online = { name: S.online.name || '' }; save();
  $('lobby').hidden = true; document.body.classList.remove('locked');
  if (msg) toast(msg);
}
function go(code) {
  if (going) return;
  going = true; cleanup();
  location.href = 'game.html?mode=room&room=' + code;
}
function onRoom(code, d) {
  if (code !== cur || going) return;
  if (!d || !d.code) { closeLobby('La room a été fermée.'); return; }
  if (!d.players?.[N.F.uid]) { closeLobby('Tu n’es plus dans la room.'); return; }
  const first = !room;
  room = d;
  if (d.status !== 'lobby') { go(code); return; }
  if (first) N.beat(cur, room);
  drawLobby();
}
const isHost = () => !!room && N.leaderOf(room) === N.F.uid;
const cfgOf = () => cleanCfg(room.settings, Object.keys(room.players || {}).length);
function writeSettings(patch) {
  if (!isHost()) return;
  const n = Object.keys(room.players || {}).length, s = { ...cleanCfg({ ...room.settings, ...patch }, n), max: patch.max ?? room.settings?.max ?? 12 };
  const sel = selectedPacks();
  s.packs = sel.map(p => p.name).slice(0, 30); s.pairs = buildPool(sel).length;
  room.settings = s; lsig = ''; drawLobby();
  clearTimeout(wT);
  wT = setTimeout(async () => { if (!(await N.put(cur, { settings: s }))) toast('Réglage non enregistré, réessaie.'); }, 250);
}
function drawLobby() {
  if (!room || !cur) return;
  const me = N.F.uid, ps = room.players || {}, ids = N.byJoin(ps), n = ids.length, host = isHost(), s = room.settings || {};
  const lead = N.leaderOf(room), sig = JSON.stringify([ids, ids.map(id => [ps[id].name, N.fresh(ps[id])]), lead, room.public, room.name, s, host && S.mode + S.sel.join() + S.custom.length]);
  if (sig === lsig && !$('lobby').hidden) return;
  lsig = sig;
  const box = $('lobbyBox'), top = box.scrollTop, cfg = cfgOf();
  const head = el('div', 'lb-head');
  head.append(el('h2', '', room.name || 'Salle'), el('span', 'lb-vis ' + (room.public ? 'public' : 'private'), room.public ? 'Publique' : 'Privée'));
  const codeBox = el('div', 'gs-room-code-display');
  codeBox.append(el('span', 'gs-room-label', 'Code de la room'), el('div', 'gs-room-code', cur));
  const cb = el('div', 'lb-copy');
  cb.append(btn(withIcon('copy', 'Copier le code'), e => copy(cur, e.currentTarget), 'uc-btn ghost small'), btn(withIcon('link', 'Copier le lien'), e => copy(`${location.origin}${location.pathname}?join=${cur}`, e.currentTarget), 'uc-btn ghost small'));
  codeBox.append(cb);
  const nodes = [head, codeBox];
  if (host) {
    const t = el('label', 'pub-check'), i = el('input');
    i.type = 'checkbox'; i.checked = !!room.public;
    i.onchange = async () => {
      if (!(await N.put(cur, { public: i.checked }))) { toast('Réglage non enregistré, réessaie.'); i.checked = !i.checked; return; }
      N.setPub(cur, { ...room, public: i.checked });
    };
    t.append(i, el('span', '', 'Room publique (visible par tous)'));
    nodes.push(t);
  }
  const pl = el('div', 'lb-players');
  for (const id of ids) {
    const p = ps[id], on = N.fresh(p), c = el('div', 'lb-player' + (id === me ? ' me' : '') + (on ? '' : ' away'));
    c.append(el('span', 'dot ' + (on ? 'on' : 'off')), el('span', 'lb-pn', p.name + (id === me ? ' (toi)' : '')));
    if (id === lead) { const h = el('span', 'lb-host'); h.append(icon('crown', 14), el('span', '', 'Hôte')); c.append(h); }
    if (!on) c.append(el('span', 'lb-away', 'Déconnecté'));
    pl.append(c);
  }
  const cap = Number(s.max) || 12, ph = el('div', 'lb-sec');
  ph.append(el('h3', '', 'Joueurs'), el('span', 'lb-count', `${n} / ${cap}`));
  nodes.push(ph, pl);
  const ch = el('div', 'lb-sec');
  ch.append(el('h3', '', 'Configuration'));
  nodes.push(ch);
  if (host) {
    const [rb, ob] = settingsBoxes(cfg, n, writeSettings, { cap: { value: cap, min: n } });
    const pb = el('section', 'box'), pk = el('div');
    pb.append(el('h3', '', 'Packs de mots'), el('p', 'note', 'Tes packs servent à toute la salle.'), pk);
    nodes.push(rb, pb, ob);
    packPicker(pk, () => writeSettings({}));
  } else nodes.push(settingsSummary(cfg, n, Array.isArray(s.packs) ? s.packs.map(String) : []));
  const away = ids.filter(id => !N.fresh(ps[id]) && id !== me);
  const err = n < MINP ? `${MINP} joueurs minimum pour lancer.` : checkRoles(n, cfg.uc, cfg.mw) || (away.length ? `En attente de ${away.map(id => ps[id].name).join(', ')}.` : '');
  const hint = el('p', 'uc-err center', host ? err : err || 'L’hôte lance la partie quand tout le monde est prêt.');
  if (!host && !err) hint.className = 'note center';
  nodes.push(hint);
  if (host) {
    const sb = btn(withIcon('play', 'Lancer la partie'), start, 'uc-btn gold big');
    sb.disabled = !!err;
    nodes.push(sb);
  }
  nodes.push(btn('Quitter la room', leave, 'uc-btn danger-ghost'));
  box.replaceChildren(...nodes);
  box.scrollTop = top;
  $('lobby').hidden = false; document.body.classList.add('locked');
}
async function copy(text, b) {
  const old = [...b.childNodes];
  try { await navigator.clipboard.writeText(text); b.replaceChildren(icon('check', 18), el('span', '', 'Copié !')); }
  catch { b.replaceChildren(el('span', '', 'Copie impossible')); }
  setTimeout(() => b.replaceChildren(...old), 1800);
}
async function start(e) {
  const b = e.currentTarget;
  if (busy || !isHost()) return;
  busy = true; b.disabled = true;
  const { startGame } = await import('./core/online.js');
  const err = await startGame(N, cur, room).catch(() => 'Lancement impossible, réessaie.');
  busy = false;
  if (err) { toast(err); b.disabled = false; }
}
async function leave() {
  if (!cur) return;
  const c = cur;
  cleanup();
  await N.leave(c).catch(() => {});
  closeLobby('');
}

/* ---------- Boot ---------- */
(async function boot() {
  await loadPacks();
  stats();
  switchTab(joinCode ? 'multi' : S.tab);
  if (joinCode) { switchSub('join'); codeIn.value = joinCode; }
  const o = S.online;
  if (o.roomId && o.name) {
    if (!(await checkOnline())) return;
    const err = await N.join(o.roomId, o.name).catch(() => 'erreur');
    if (err) { S.online = { name: o.name }; save(); }
    else if ((await N.get(o.roomId))?.status !== 'lobby') { go(o.roomId); return; }
    else { switchTab('multi'); enter(o.roomId, o.name); return; }
  }
  if (joinCode && cutName(nameIn.value)) joinRoom(joinCode, $('joinStatus'));
})();
window.addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
