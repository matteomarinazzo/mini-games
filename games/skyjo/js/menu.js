import * as NT from './net.js';

const $ = id => document.getElementById(id), PAGE = 8, N = NT.N;
const ls = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } } };
const opt = { m: ls.get('skyjo_mode') === 'crazy' ? 'crazy' : 'classic', n: Math.min(8, Math.max(2, parseInt(ls.get('skyjo_n')) || 2)) };
const tabs = { solo: [$('tabSolo'), $('soloOptions')], multi: [$('tabMulti'), $('multiOptions')] };
const subs = { create: [$('subCreate'), $('createSection')], join: [$('subJoin'), $('joinSection')] };
const nameIn = $('playerNameInput'), overlay = $('waitingOverlay');
let tab = 'solo', cur = null, room = null, unsub = null, hb = null, stopPub = null, busy = false, going = false;
let pubs = [], page = 0, lastPub = '';

function pick(set, k) {
    for (const x in set) { set[x][0].classList.toggle('active', x === k); set[x][1].style.display = x === k ? 'flex' : 'none'; }
}
function switchTab(t) { tab = t; pick(tabs, t); if (t === 'multi') watchPub(); }
for (const k in tabs) tabs[k][0].onclick = () => switchTab(k);
for (const k in subs) subs[k][0].onclick = () => pick(subs, k);

/* Solo */
function seg(id, key) {
    const row = $(id), paint = () => { for (const b of row.children) { b.classList.toggle('active', b.dataset.v === String(opt[key])); b.setAttribute('aria-pressed', b.dataset.v === String(opt[key])); } };
    row.onclick = e => { const b = e.target.closest('[data-v]'); if (b) { opt[key] = key === 'n' ? +b.dataset.v : b.dataset.v; paint(); } };
    paint();
}
seg('soloMode', 'm'); seg('cntRow', 'n');
$('soloStartBtn').onclick = () => {
    ls.set('skyjo_n', opt.n); ls.set('skyjo_mode', opt.m);
    try { localStorage.removeItem('skyjo'); } catch { /* ignore */ }
    const seed = new URLSearchParams(location.search).get('seed');
    location.href = `game.html?players=${opt.n}&mode=${opt.m}` + (seed ? `&seed=${encodeURIComponent(seed)}` : '');
};

/* Pseudo */
nameIn.value = ls.get(NT.NAME_KEY) || '';
nameIn.oninput = () => { const n = nameIn.value.trim(); if (n) { nameIn.style.borderColor = ''; ls.set(NT.NAME_KEY, n); } };
function getName() {
    const n = nameIn.value.trim();
    if (!n) { switchTab('multi'); nameIn.focus(); nameIn.style.borderColor = 'var(--rose)'; return null; }
    ls.set(NT.NAME_KEY, n);
    return n;
}
$('roomCodeInput').oninput = e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4); };

/* Rooms publiques */
async function watchPub() {
    if (stopPub) return;
    stopPub = 1;
    stopPub = (await NT.initFb()) ? NT.watchPublic(l => { pubs = l; renderPub(); }) : null;
}
setInterval(() => { if (!stopPub && tab === 'multi') watchPub(); }, 4000);
function renderPub() {
    const total = pubs.length, pages = Math.max(1, Math.ceil(total / PAGE)), el = $('pubList');
    page = Math.max(0, Math.min(page, pages - 1));
    for (const b of [$('pubBadge'), $('multiPubBadge')]) { b.textContent = total; b.hidden = !total; }
    $('pubCount').textContent = `${total} en ligne`;
    $('pubPrev').disabled = page === 0; $('pubNext').disabled = page >= pages - 1;
    $('pubPage').textContent = `Page ${page + 1} / ${pages}`;
    if (!total) {
        el.innerHTML = '<div class="pub-empty"><i>🃏</i><p>Aucune room publique.</p><small>Crée une room publique pour être rejoint.</small></div>';
        return;
    }
    el.replaceChildren(...pubs.slice(page * PAGE, page * PAGE + PAGE).map(r => {
        const c = document.createElement('button');
        c.type = 'button'; c.className = 'pub-card';
        c.innerHTML = '<div class="pub-card-left"><span class="pub-host-name"></span><div class="pub-card-meta"><span class="pub-code"></span><span class="pub-players"></span><span class="pub-mode"></span></div></div><span class="pub-card-join">Rejoindre ›</span>';
        c.querySelector('.pub-host-name').textContent = r.host || 'Joueur';
        c.querySelector('.pub-code').textContent = r.code;
        c.querySelector('.pub-players').textContent = `👥 ${r.n}/${NT.MAX}`;
        c.querySelector('.pub-mode').textContent = r.mode === 'crazy' ? 'Crazy' : 'Classique';
        c.onclick = () => join(r.code, $('pubStatus'));
        return c;
    }));
}
renderPub();
$('pubPrev').onclick = () => { page--; renderPub(); };
$('pubNext').onclick = () => { page++; renderPub(); };

const isHost = () => !!room && NT.hostOf(room) === N.uid;
function pushPub(force) {
    if (!cur || !room || room.state !== 'waiting' || !isHost()) return;
    const n = NT.here(room).length, on = !!room.public && n < NT.MAX, key = `${on}|${n}|${NT.modeOf(room)}`;
    if (key === lastPub && !(force && on)) return;
    if (!on && !lastPub) { lastPub = key; return; }
    lastPub = key;
    NT.setPublic(cur, on ? { host: room.players[N.uid].name || 'Joueur', n, mode: NT.modeOf(room) } : null);
}

/* Créer / rejoindre */
async function online(st, wait, fail, fn) {
    if (busy) return;
    const nm = getName(); if (!nm) return;
    busy = true; st.textContent = wait;
    try { st.textContent = (await NT.initFb()) ? (await fn(nm)) || '' : 'Multijoueur indisponible hors ligne.'; }
    catch (e) { console.error(e); st.textContent = fail; } finally { busy = false; }
}
$('createRoomBtn').onclick = () => online($('createStatus'), 'Connexion…', 'Création impossible.', async nm => { enter(await NT.create(nm)); });
const join = (code, st) => code.length !== 4 ? void (st.textContent = 'Code invalide.') : online(st, 'Recherche…', 'Impossible de rejoindre.', async nm => {
    const id = NT.gameIdOf(code), d = await N.fb.getRoom(id);
    if (!d) return 'Room introuvable.';
    if (d.players?.[N.uid]) return void await rejoin(code, d);
    if (NT.isDead(d)) { await N.fb.deleteRoom(id); return 'Room introuvable.'; }
    if (d.state !== 'waiting') return 'La partie a déjà commencé.';
    if (NT.order(d).length >= NT.MAX) return 'Room pleine (8 joueurs).';
    if (await N.fb.joinRoom(id, NT.newPlayer(nm)) !== true) return 'Impossible de rejoindre.';
    enter(code);
});
const handleJoin = () => join($('roomCodeInput').value.trim().toUpperCase(), $('joinStatus'));
$('joinRoomBtn').onclick = handleJoin;
$('roomCodeInput').onkeydown = e => { if (e.key === 'Enter') handleJoin(); };

async function rejoin(code, d) {
    if (d.state !== 'playing') return enter(code);
    await N.fb.updateRoom(NT.gameIdOf(code), { [`players/${N.uid}/away`]: false, [`players/${N.uid}/lastSeen`]: NT.ts() });
    go(code);
}
(async function restore() {
    const c = NT.readSavedRoom();
    if (!c || !(await NT.initFb())) return;
    const d = await N.fb.getRoom(NT.gameIdOf(c));
    if (!d?.players?.[N.uid]) { NT.clearSavedRoom(); return; }
    switchTab('multi');
    if (d.state !== 'playing') return enter(c);
    $('resumeBtn').hidden = false;
    $('resumeBtn').onclick = () => rejoin(c, d).catch(() => { $('createStatus').textContent = 'Reprise impossible.'; });
})();

/* Salle d'attente */
function cleanup() { if (unsub) unsub(); unsub = null; clearInterval(hb); }
function enter(code) {
    cleanup();
    cur = code; room = null; going = false; lastPub = ''; NT.saveRoom(code); NT.beat(code);
    unsub = NT.watch(code, d => onRoom(code, d));
    hb = setInterval(() => { NT.beat(code); pushPub(true); }, NT.HEARTBEAT_MS);
}
function closeWait(msg) {
    cleanup(); cur = null; room = null; NT.clearSavedRoom();
    overlay.style.display = 'none'; $('joinStatus').textContent = $('waitingStatus').textContent = '';
    if (msg) { pick(subs, 'join'); $('joinStatus').textContent = msg; }
}
function go(code) {
    if (going) return;
    going = true; cleanup();
    location.href = `game.html?room=${encodeURIComponent(code)}`;
}
function onRoom(code, d) {
    if (code !== cur || going) return;
    if (!d?.players?.[N.uid]) return closeWait(d ? 'Tu as quitté la room.' : 'La room a été fermée.');
    room = d;
    if (d.state === 'playing') return go(code);
    showWait(); pushPub();
}
function showWait() {
    const n = NT.here(room).length, host = isHost(), hid = NT.hostOf(room), m = NT.modeOf(room);
    overlay.style.display = 'flex';
    $('displayRoomCode').textContent = cur;
    $('waitPublicWrap').hidden = !host;
    $('waitPublic').checked = !!room.public;
    for (const b of $('modeRow').children) { b.classList.toggle('active', b.dataset.m === m); b.disabled = !host; }
    $('waitingPlayers').replaceChildren(...NT.order(room).map(([u, p]) => {
        const c = document.createElement('div'), me = u === N.uid;
        c.className = 'gs-player-chip' + (me ? ' me' : !NT.isPresent(p) ? ' offline' : '') + (u === hid ? ' leader' : '');
        c.textContent = (p.name || 'Joueur') + (me ? ' (toi)' : '');
        return c;
    }));
    $('startBtn').hidden = !host; $('startBtn').disabled = n < 2;
    $('waitingHint').textContent = `${n}/${NT.MAX} · ` + (!host ? 'L’hôte lance la partie.' : n < 2 ? 'Attends un autre joueur.' : 'Tu peux lancer la partie.');
}
setInterval(() => { if (room && overlay.style.display !== 'none') showWait(); }, 5000);

$('waitPublic').onchange = e => {
    if (!isHost()) return;
    room.public = e.target.checked;
    lastPub = lastPub || 'x'; pushPub(true);
    N.fb.updateRoom(NT.gameIdOf(cur), { public: room.public });
};
$('modeRow').onclick = e => {
    const b = e.target.closest('[data-m]');
    if (b && isHost()) N.fb.updateRoom(NT.gameIdOf(cur), { mode: b.dataset.m, rules: { crazy: b.dataset.m === 'crazy' } });
};
$('startBtn').onclick = async () => {
    if (busy || !cur) return;
    busy = true;
    try {
        const code = cur, id = NT.gameIdOf(code), d = await N.fb.getRoom(id);
        if (!d || d.state !== 'waiting') return;
        const seats = NT.here(d).map(x => x[0]).slice(0, NT.MAX);
        if (seats.length < 2) { $('waitingStatus').textContent = 'Il faut au moins 2 joueurs.'; return; }
        const u = {
            state: 'playing', public: false, leaderId: N.uid,
            'log/0': { s: -1, a: { type: 'start', seed: (Math.random() * 4294967296) >>> 0, seats, mode: NT.modeOf(d) }, t: NT.serverNow() }
        };
        for (const [x] of NT.order(d)) if (!seats.includes(x)) u[`players/${x}`] = null;
        if (d.public) await NT.setPublic(code, null);
        await N.fb.updateRoom(id, u);
    } catch (e) { console.error(e); } finally { busy = false; }
};
$('leaveRoomBtn').onclick = async () => {
    if (!cur) return;
    const c = cur; going = true; cleanup();
    try { await NT.leaveRoom(c, false); } catch (e) { console.error(e); }
    going = false; closeWait('');
};
$('copyCodeBtn').onclick = async () => {
    const b = $('copyCodeBtn');
    try { await navigator.clipboard.writeText(cur || ''); b.textContent = 'Copié !'; } catch { b.textContent = 'Copie impossible'; }
    setTimeout(() => { b.textContent = '📋 Copier'; }, 2000);
};
addEventListener('beforeunload', () => { if (cur && !going && isHost() && room.public) NT.setPublic(cur, null); });
