const K = 'poker', START = 2000, REWARD = 150, DAY = 86400000, NAME_KEY = 'mg_player_name', PAGE = 8;
const FELTS = [
  { id: 'classic', name: 'Classique', price: 0 },
  { id: 'burgundy', name: 'Bordeaux', price: 1200 },
  { id: 'midnight', name: 'Minuit', price: 3000 },
  { id: 'gold', name: 'Or', price: 6000 },
];
const MODES = { holdem: "Texas Hold'em", blackjack: 'Blackjack' };
const $ = id => document.getElementById(id);
const fmt = n => Number(n).toLocaleString('fr-CH');
const unit = n => (n > 1 ? 'jetons' : 'jeton');
const clamp = (v, lo, hi, df) => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) && String(v).trim() !== '' ? Math.min(hi, Math.max(lo, n)) : df;
};
const defSmall = b => Math.max(1, Math.floor(b / 200));
const maxOf = m => (m === 'blackjack' ? 7 : 10);
const defMax = m => (m === 'blackjack' ? 5 : 6);
const feltId = id => (FELTS.some(f => f.id === id) ? id : 'classic');

const norm = o => {
  const x = o && typeof o === 'object' ? o : {};
  const felts = Array.isArray(x.felts) ? x.felts.filter(id => FELTS.some(f => f.id === id)) : [];
  if (!felts.includes('classic')) felts.unshift('classic');
  return {
    balance: Number.isFinite(x.balance) && x.balance >= 0 ? Math.floor(x.balance) : START,
    nextRewardAt: Number.isFinite(x.nextRewardAt) && x.nextRewardAt > 0 ? x.nextRewardAt : 0,
    adPending: x.adPending === true,
    felts: [...new Set(felts)],
    felt: felts.includes(x.felt) ? x.felt : 'classic',
    done: Array.isArray(x.done) ? x.done.filter(v => typeof v === 'string').slice(-300) : [],
    bank: x.bank === true,
    playerId: typeof x.playerId === 'string' ? x.playerId : '',
    roomId: typeof x.roomId === 'string' ? x.roomId : '',
  };
};
const load = () => { let o = null; try { o = JSON.parse(localStorage.getItem(K)); } catch {} return norm(o); };
const save = a => { try { localStorage.setItem(K, JSON.stringify(norm(a))); } catch {} return a; };
const mut = fn => { const a = load(); fn(a); return save(a); };
save(load());

const tabs = { solo: [$('tabSolo'), $('soloOptions')], multi: [$('tabMulti'), $('multiOptions')] };
const subs = { create: [$('subCreate'), $('createSection')], join: [$('subJoin'), $('joinSection')] };
const nameIn = $('playerNameInput');
let Net = null, tab = 'solo', cur = null, room = null, unsub = null, hb = null, stopPub = null, busy = false, going = false, pubs = [], page = 0, lastN = -1;
let mode = 'holdem', money = 'pleasure', smallTouched = false, maxTouched = false, tick = null, playAtt = false;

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

function renderBal() {
  const b = load().balance;
  $('balanceMenu').textContent = fmt(b); $('unitMenu').textContent = unit(b);
  $('balanceShop').textContent = fmt(b); $('unitShop').textContent = unit(b);
}

const modeBtns = [...document.querySelectorAll('#createModes .mode')];
function setMode(m) {
  mode = m;
  for (const b of modeBtns) { const on = b.dataset.mode === m; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }
  $('blindRow').hidden = m !== 'holdem';
  $('maxPlayersLabel').textContent = `Joueurs (2 à ${maxOf(m)})`;
  $('maxPlayersInput').value = maxTouched ? clamp($('maxPlayersInput').value, 2, maxOf(m), defMax(m)) : defMax(m);
}
for (const b of modeBtns) b.onclick = () => setMode(b.dataset.mode);

function setMoney(m) {
  money = m;
  for (const [id, v] of [['moneyPleasure', 'pleasure'], ['moneyBank', 'bank']]) {
    $(id).classList.toggle('on', v === m); $(id).setAttribute('aria-checked', String(v === m));
  }
}
$('moneyPleasure').onclick = () => setMoney('pleasure');
$('moneyBank').onclick = () => setMoney('bank');

const buyVal = () => clamp($('buyInInput').value, 100, 100000, 1000);
const smallVal = () => { const b = buyVal(); return clamp($('smallBlindInput').value, 1, Math.max(1, Math.floor(b / 2)), defSmall(b)); };
function syncBlinds() {
  if (!smallTouched) $('smallBlindInput').value = defSmall(buyVal());
  $('bigBlindValue').textContent = fmt(smallVal() * 2);
}
const digits = (el, n) => { el.value = el.value.replace(/\D/g, '').slice(0, n); };
$('buyInInput').oninput = e => { digits(e.target, 6); syncBlinds(); };
$('buyInInput').onchange = e => { e.target.value = buyVal(); if (smallTouched) $('smallBlindInput').value = smallVal(); syncBlinds(); };
$('smallBlindInput').oninput = e => { digits(e.target, 6); smallTouched = true; syncBlinds(); };
$('smallBlindInput').onchange = e => { e.target.value = smallVal(); syncBlinds(); };
$('maxPlayersInput').oninput = e => { digits(e.target, 2); maxTouched = true; };
$('maxPlayersInput').onchange = e => { e.target.value = clamp(e.target.value, 2, maxOf(mode), defMax(mode)); };
syncBlinds();

const oppVal = () => clamp($('soloOppInput').value, 1, 9, 3);
const soloBuy = () => clamp($('soloBuyInput').value, 100, 100000, 1000);
function syncSolo() {
  const s = defSmall(soloBuy());
  $('soloBlindValue').textContent = `${fmt(s)} / ${fmt(s * 2)}`;
}
$('soloOppInput').oninput = e => digits(e.target, 1);
$('soloOppInput').onchange = e => { e.target.value = oppVal(); };
$('soloBuyInput').oninput = e => { digits(e.target, 6); syncSolo(); };
$('soloBuyInput').onchange = e => { e.target.value = soloBuy(); syncSolo(); };
syncSolo();

const soloBtns = [...document.querySelectorAll('#soloModes .mode')];
let soloMode = 'holdem';
const bjBots = () => clamp($('soloBjBots').value, 0, 6, 2);
const bjBuy = () => clamp($('soloBjBuy').value, 100, 100000, 1000);
function syncBj() {
  const lo = Math.max(1, Math.floor(bjBuy() / 100)), hi = Math.min(bjBuy(), 20 * lo);
  $('soloBjBet').textContent = `${fmt(lo)} à ${fmt(hi)}`;
}
function setSolo(m) {
  soloMode = m;
  for (const b of soloBtns) { const on = b.dataset.mode === m; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }
  $('soloHe').hidden = m !== 'holdem';
  $('soloBj').hidden = m !== 'blackjack';
  $('soloTutoWrap').hidden = m !== 'holdem';
}
for (const b of soloBtns) b.onclick = () => setSolo(b.dataset.mode);
$('soloBjBots').oninput = e => digits(e.target, 1);
$('soloBjBots').onchange = e => { e.target.value = bjBots(); };
$('soloBjBuy').oninput = e => { digits(e.target, 6); syncBj(); };
$('soloBjBuy').onchange = e => { e.target.value = bjBuy(); syncBj(); };
syncBj();

const BJ_TUTO_KEY = 'poker/blackjackTutorialDone';
const bjTutoDone = () => { try { return localStorage.getItem(BJ_TUTO_KEY) === '1'; } catch { return false; } };
$('soloBjTuto').checked = !bjTutoDone();
if (location.hash === '#blackjack') {
  setSolo('blackjack');
  try { history.replaceState(null, '', location.pathname + location.search); } catch {}
} else if (location.hash === '#online') {
  switchTab('multi');
  try { history.replaceState(null, '', location.pathname + location.search); } catch {}
}

const TUTO_KEY = 'poker/tutorialDone', TABLE_KEY = 'poker/table';
const tutoDone = () => { try { return localStorage.getItem(TUTO_KEY) === '1'; } catch { return false; } };
$('soloTuto').checked = !tutoDone();
$('soloStartBtn').onclick = () => {
  if (soloMode === 'blackjack') {
    const bots = bjBots(), prize = bjBuy();
    $('soloBjBots').value = bots;
    $('soloBjBuy').value = prize;
    try { localStorage.setItem(TABLE_KEY, JSON.stringify({ v: 1, fresh: true, game: 'blackjack', tutorial: $('soloBjTuto').checked, cfg: { bots, buyIn: prize, felt: feltId(load().felt) } })); } catch { return; }
    location.href = 'game.html';
    return;
  }
  const buyIn = soloBuy(), small = defSmall(buyIn), felt = feltId(load().felt);
  $('soloOppInput').value = oppVal();
  $('soloBuyInput').value = buyIn;
  const run = { v: 1, fresh: true, tutorial: $('soloTuto').checked, cfg: { opponents: oppVal(), buyIn, smallBlind: small, bigBlind: small * 2, felt } };
  try { localStorage.setItem(TABLE_KEY, JSON.stringify(run)); } catch { return; }
  location.href = 'game.html';
};

function readCfg() {
  const buyIn = buyVal();
  const c = { mode, moneyMode: money, buyIn, public: false, maxPlayers: clamp($('maxPlayersInput').value, 2, maxOf(mode), defMax(mode)), felt: load().felt };
  if (mode === 'holdem') { c.smallBlind = smallVal(); c.bigBlind = c.smallBlind * 2; }
  return c;
}
function roomCfg(d) {
  const x = d || {}, buyIn = clamp(x.buyIn, 100, 100000, 1000), small = clamp(x.smallBlind, 1, 100000, defSmall(buyIn));
  const md = x.mode === 'blackjack' ? 'blackjack' : 'holdem';
  return {
    mode: md,
    moneyMode: x.moneyMode === 'bank' ? 'bank' : 'pleasure',
    buyIn, maxPlayers: clamp(x.maxPlayers, 2, maxOf(md), defMax(md)), felt: feltId(x.felt), smallBlind: small, bigBlind: small * 2,
  };
}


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
    el.innerHTML = '<div class="pub-empty"><p>Aucune room publique.</p><small>Crée une room publique pour être rejoint.</small></div>';
    return;
  }
  for (const r of pubs.slice(page * PAGE, page * PAGE + PAGE)) {
    const cf = roomCfg(r), max = clamp(r.max, 2, maxOf(cf.mode), defMax(cf.mode)), count = clamp(r.count, 1, max, 1);
    const c = document.createElement('button');
    c.type = 'button'; c.className = 'pub-card';
    c.innerHTML = '<div class="pub-card-left"><span class="pub-host-name"></span><div class="pub-card-meta"><span class="felt-dot"></span><span class="pub-code"></span><span class="pub-mode"></span><span class="pub-seats"></span></div></div><span class="pub-card-join">Rejoindre ›</span>';
    c.querySelector('.pub-host-name').textContent = typeof r.host === 'string' && r.host ? r.host : 'Joueur';
    c.querySelector('.felt-dot').dataset.felt = cf.felt;
    c.querySelector('.pub-code').textContent = typeof r.code === 'string' ? r.code : '';
    c.querySelector('.pub-mode').textContent = `${MODES[cf.mode]} · ${fmt(cf.buyIn)}`;
    c.querySelector('.pub-seats').textContent = `${count}/${max}`;
    c.onclick = () => joinRoom(typeof r.code === 'string' ? r.code : '', $('pubStatus'));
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
    const c = await N.create(nm, readCfg());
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
  cur = code; room = null; going = false; lastN = -1; playAtt = false;
  mut(a => { a.roomId = code; a.playerId = Net.F.uid || ''; });
  if (unsub) unsub();
  unsub = Net.watch(code, d => onRoom(code, d));
  clearInterval(hb);
  hb = setInterval(() => { if (room?.players?.[Net.F.uid]) { Net.beat(cur, room); pushPub(true); } }, 15000);
}
function pushPub(force) {
  if (!cur || !room || Net.hostOf(room) !== Net.F.uid) return;
  const n = Object.keys(room.players).length, cf = roomCfg(room);
  if (!force && n === lastN) return;
  lastN = n;
  Net.setPublic(cur, room.public === true && n < cf.maxPlayers
    ? { host: room.players[Net.F.uid]?.name || 'Joueur', mode: cf.mode, moneyMode: cf.moneyMode, buyIn: cf.buyIn, felt: cf.felt, count: n, max: cf.maxPlayers }
    : null);
}
function cleanup() { if (unsub) unsub(); unsub = null; clearInterval(hb); }
function closeWait(msg) {
  cleanup(); cur = null; room = null;
  mut(a => { a.roomId = ''; });
  $('waitingOverlay').style.display = 'none';
  $('joinStatus').textContent = msg || '';
}
function onRoom(code, d) {
  if (code !== cur || going) return;
  if (!d || !d.players || !d.players[Net.F.uid]) { closeWait(d ? 'Tu as quitté la room.' : 'La room a été fermée.'); return; }
  room = d;
  if (d.status === 'play' && !playAtt) { playAtt = true; Net.attach(code, true); }
  showWait(); pushPub();
}

function showWait() {
  const d = room, ps = Object.values(d.players), host = Net.hostOf(d) === Net.F.uid, cf = roomCfg(d);
  $('waitingOverlay').style.display = 'flex';
  $('displayRoomCode').textContent = cur;
  $('waitPublicWrap').hidden = !host;
  if (host) $('waitPublic').checked = !!d.public;
  const rows = [
    ['Jeu', MODES[cf.mode]],
    ['Jetons', cf.moneyMode === 'bank' ? 'Banque' : 'Plaisir'],
    ['Buy-in', `${fmt(cf.buyIn)} ${unit(cf.buyIn)}`],
  ];
  if (cf.mode === 'holdem') rows.push(['Blindes', `${fmt(cf.smallBlind)} / ${fmt(cf.bigBlind)}`]);
  else {
    const lo = Math.max(1, Math.floor(cf.buyIn / 100));
    rows.push(['Mises', `${fmt(lo)} à ${fmt(lo * 20)}`]);
  }
  rows.push(['Joueurs', `${ps.length}/${cf.maxPlayers}`]);
  const info = $('waitInfo'); info.replaceChildren();
  for (const [k, v] of rows) {
    const r = document.createElement('div'), a = document.createElement('span'), b = document.createElement('span');
    r.className = 'wait-row'; a.className = 'wait-k'; b.className = 'wait-v'; a.textContent = k; b.textContent = v;
    r.append(a, b); info.append(r);
  }
  const fr = document.createElement('div'), fa = document.createElement('span'), fb = document.createElement('span'), dot = document.createElement('span');
  fr.className = 'wait-row'; fa.className = 'wait-k'; fb.className = 'wait-v'; fa.textContent = 'Tapis';
  dot.className = 'felt-dot'; dot.dataset.felt = cf.felt;
  fb.append(dot, ' ' + FELTS.find(f => f.id === cf.felt).name);
  fr.append(fa, fb); info.append(fr);
  $('waitingPlayers').replaceChildren(...ps.map(p => {
    const c = document.createElement('div');
    c.className = 'gs-player-chip' + (p.id === Net.F.uid ? ' me' : '') + (p.id === Net.hostOf(d) ? ' leader' : '');
    c.textContent = (p.name || 'Joueur') + (p.id === Net.F.uid ? ' (toi)' : '');
    return c;
  }));
  $('startBtn').hidden = false;
  $('startBtn').disabled = false;
  $('startBtn').textContent = 'Aller à la table';
  $('waitingHint').textContent = d.status === 'play' ? 'La table est ouverte.' : host ? 'Ouvre la table, les autres te rejoignent.' : 'Salle d’attente.';
}

$('waitPublic').onchange = async () => {
  if (!cur || !room || Net.hostOf(room) !== Net.F.uid) return;
  room.public = $('waitPublic').checked;
  pushPub(true);
  try { await Net.setOpen(cur, room.public); } catch {}
};
$('startBtn').onclick = async () => {
  if (!cur || !room || going) return;
  const c = cur;
  try { localStorage.setItem(TABLE_KEY, JSON.stringify({ v: 1, room: c })); } catch { return; }
  going = true;
  cleanup();
  await Net.detach();
  location.href = 'game.html';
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

const hms = ms => {
  const s = Math.max(0, Math.ceil(ms / 1000)), p = n => String(n).padStart(2, '0');
  return `${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`;
};
function renderReward() {
  const a = load(), left = a.nextRewardAt - Date.now(), ready = left <= 0;
  $('claimBtn').disabled = !ready;
  $('rewardTimer').textContent = ready ? 'Disponible.' : `Prochaine récompense dans ${hms(left)}`;
  $('adBox').hidden = !a.adPending;
}
function renderShop() {
  const a = load(), list = $('feltList'); list.replaceChildren();
  for (const f of FELTS) {
    const own = a.felts.includes(f.id), eq = a.felt === f.id, short = f.price - a.balance;
    const row = document.createElement('div'), dot = document.createElement('span'), tx = document.createElement('span');
    const nm = document.createElement('b'), d = document.createElement('small'), btn = document.createElement('button');
    row.className = 'felt-row' + (eq ? ' eq' : '');
    dot.className = 'felt-dot big'; dot.dataset.felt = f.id;
    nm.textContent = f.name;
    d.textContent = own ? (eq ? 'Équipé' : 'Possédé') : `${fmt(f.price)} jetons`;
    tx.append(nm, d);
    if (!own && short > 0) {
      const need = document.createElement('small');
      need.className = 'felt-need'; need.textContent = `Il manque ${fmt(short)} ${unit(short)}`;
      tx.append(need);
    }
    btn.type = 'button'; btn.className = 'btn' + (own ? ' btn-outline' : ' btn-primary');
    btn.textContent = own ? (eq ? 'Équipé' : 'Équiper') : 'Acheter';
    btn.disabled = own ? eq : short > 0;
    btn.onclick = () => (own ? equipFelt(f.id) : buyFelt(f.id));
    row.append(dot, tx, btn); list.append(row);
  }
}
function buyFelt(id) {
  const a = load(), f = FELTS.find(x => x.id === id);
  if (!f || a.felts.includes(id) || a.balance < f.price) { renderShop(); return; }
  a.balance -= f.price; a.felts.push(id); save(a);
  renderBal(); renderShop();
}
function equipFelt(id) {
  const a = load();
  if (!a.felts.includes(id)) { renderShop(); return; }
  a.felt = id; save(a); renderShop();
}
function showShop() {
  $('mainMenu').hidden = true; $('shopView').hidden = false;
  $('rewardStatus').textContent = '';
  renderBal(); renderShop(); renderReward();
  clearInterval(tick); tick = setInterval(renderReward, 1000);
  window.scrollTo(0, 0);
}
function hideShop() {
  clearInterval(tick); tick = null;
  $('shopView').hidden = true; $('mainMenu').hidden = false;
  renderBal();
}
$('shopBtn').onclick = showShop;
$('shopBack').onclick = hideShop;
addEventListener('pagehide', () => { clearInterval(tick); tick = null; });

$('claimBtn').onclick = () => {
  const t = Date.now(), a = load();
  if (t < a.nextRewardAt) { renderReward(); return; }
  a.balance += REWARD; a.nextRewardAt = t + DAY; a.adPending = true; save(a);
  renderBal(); renderShop(); renderReward();
  $('rewardStatus').textContent = `+${REWARD} jetons.`;
};

function grantAd() {
  const a = load();
  if (!a.adPending) { renderReward(); return; }
  a.balance += REWARD; a.adPending = false; save(a);
  renderBal();
  if (!$('shopView').hidden) { renderShop(); renderReward(); }
}
$('adBtn').onclick = async () => {
  if (document.getElementById('mgRewardAdModal')) return;
  if (!load().adPending) { renderReward(); return; }
  try {
    const m = await import('../../../js/utils/ads.js');
    await m.showRewardedAd({
      title: 'Poker : récompense quotidienne doublée',
      rewardText: 'Regarde la vidéo jusqu’à la fin pour recevoir 150 jetons de plus.',
      onReward: grantAd,
    });
  } catch { $('rewardStatus').textContent = 'Publicité indisponible.'; }
};

renderBal();

if (load().bank) net().then(N => { if (N) N.claim(renderBal); }).catch(() => {});

(async function restore() {
  const reload = performance.getEntriesByType?.('navigation')?.[0]?.type === 'reload', sv = load();
  if (!sv.roomId) return;
  if (!reload) {
    mut(a => { a.roomId = ''; });
    const N = await net();
    if (!N) return;
    const d0 = await N.get(sv.roomId);
    if (d0 && d0.status !== 'play') N.leave(sv.roomId).catch(() => {});
    return;
  }
  const N = await net();
  if (!N) return;
  const d = await N.get(sv.roomId);
  if (!d) { mut(a => { a.roomId = ''; }); return; }
  switchTab('multi');
  const err = await N.join(sv.roomId, d.players?.[N.F.uid]?.name || nameIn.value.trim() || 'Joueur');
  if (err) { mut(a => { a.roomId = ''; }); return; }
  enter(sv.roomId);
})();
