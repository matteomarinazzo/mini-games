import * as N from './net.js';

const NAME_KEY = N.NAME_KEY;
const $ = id => document.getElementById(id);

const tabs = {
    solo: [$('tabSolo'), $('soloOptions')],
    multi: [$('tabMulti'), $('multiOptions')],
};
const subTabs = {
    create: [$('subCreate'), $('createSection')],
    join: [$('subJoin'), $('joinSection')],
};
const playerNameInput = $('playerNameInput');
let tab = 'solo', sub = 'create', cur = null, unsub = null, hb = null, redirecting = false, busy = false, roomData = null;
let publicRooms = [], pubPage = 0, stopPubWatch = null, pubTimer = null, pubOn = false;
const PAGE = 3;

function switchTab(t) {
    tab = t;
    for (const k in tabs) {
        tabs[k][0].classList.toggle('active', k === t);
        tabs[k][1].style.display = k === t ? 'flex' : 'none';
    }
    if (t === 'multi') startPublicWatch();
}
function switchSub(s) {
    sub = s;
    for (const k in subTabs) {
        subTabs[k][0].classList.toggle('active', k === s);
        subTabs[k][1].style.display = k === s ? 'flex' : 'none';
    }
    if (s === 'join') startPublicWatch();
}
for (const k in tabs) tabs[k][0].addEventListener('click', () => switchTab(k));
for (const k in subTabs) subTabs[k][0].addEventListener('click', () => switchSub(k));

$('soloStartBtn').addEventListener('click', () => { location.href = 'game.html?mode=solo'; });

try { playerNameInput.value = localStorage.getItem(NAME_KEY) || ''; } catch { /* ignore */ }
playerNameInput.addEventListener('input', () => {
    const n = playerNameInput.value.trim();
    if (n) {
        playerNameInput.style.borderColor = '';
        try { localStorage.setItem(NAME_KEY, n); } catch { /* ignore */ }
    }
});
function getPlayerName() {
    const n = playerNameInput.value.trim();
    if (!n) {
        if (tab !== 'multi') switchTab('multi');
        playerNameInput.focus();
        playerNameInput.style.borderColor = 'var(--rose)';
        return null;
    }
    playerNameInput.style.borderColor = '';
    try { localStorage.setItem(NAME_KEY, n); } catch { /* ignore */ }
    return n;
}
const newPlayer = nm => ({ name: nm, score: 0, uid: N.F.uid, joined: N.ts(), lastSeen: N.ts(), away: false });
$('roomCodeInput').addEventListener('input', e => { e.target.value = N.code(e.target.value); });

// ── Rooms publiques ──
async function startPublicWatch() {
    if (stopPubWatch) return;
    if (!(await N.initFb())) return;
    if (stopPubWatch) return;
    stopPubWatch = N.watchPublic(list => { publicRooms = list || []; renderPublic(); });
}
setInterval(() => { if (!stopPubWatch && tab !== 'solo') startPublicWatch(); }, 4000);

function renderPublic() {
    const total = publicRooms.length;
    for (const b of [$('pubBadge'), $('multiPubBadge')]) { if (b) { b.textContent = total; b.hidden = !total; } }
    $('pubCount').textContent = `${total} en ligne`;
    const pages = Math.max(1, Math.ceil(total / PAGE));
    pubPage = Math.max(0, Math.min(pubPage, pages - 1));
    $('pubPrev').disabled = pubPage === 0;
    $('pubNext').disabled = pubPage >= pages - 1;
    $('pubPage').textContent = `Page ${pubPage + 1} / ${pages}`;
    const el = $('pubList'); el.innerHTML = '';
    if (!total) {
        el.innerHTML = '<div class="pub-empty"><i>🟥</i><p>Aucune room publique en attente.</p><small>Crée une room publique pour que d’autres joueurs te rejoignent !</small></div>';
        return;
    }
    for (const r of publicRooms.slice(pubPage * PAGE, pubPage * PAGE + PAGE)) {
        const c = document.createElement('button');
        c.type = 'button'; c.className = 'pub-card';
        c.innerHTML = '<div class="pub-card-left"><span class="pub-host-name"></span><div class="pub-card-meta"><span class="pub-code"></span><span class="pub-players"></span></div></div><span class="pub-card-join">Rejoindre ›</span>';
        c.querySelector('.pub-host-name').textContent = r.host || 'Joueur';
        c.querySelector('.pub-code').textContent = r.code;
        c.querySelector('.pub-players').textContent = `👥 ${r.n || 1}/${r.max || 8}`;
        c.onclick = () => joinRoom(r.code, $('pubStatus'));
        el.appendChild(c);
    }
}
$('pubPrev').onclick = () => { if (pubPage > 0) { pubPage--; renderPublic(); } };
$('pubNext').onclick = () => { pubPage++; renderPublic(); };

function syncPublic(d) {
    const on = cur && d && N.hostOf(d) === N.F.uid && !!d.public && d.state === 'waiting';
    clearInterval(pubTimer); pubTimer = null;
    if (!on) { if (pubOn && cur) { pubOn = false; N.setPublic(cur, null); } return; }
    pubOn = true;
    const push = () => {
        const r = roomData;
        if (!r || !cur || N.hostOf(r) !== N.F.uid || !r.public || r.state !== 'waiting') {
            if (pubOn && cur) { pubOn = false; N.setPublic(cur, null); }
            return;
        }
        const n = N.order(r).filter(([u, p]) => u === N.F.uid || N.isPresent(p)).length;
        return N.setPublic(cur, { host: r.players?.[r.leaderId]?.name || 'Joueur', n, max: r.maxPlayers || 8 });
    };
    push();
    pubTimer = setInterval(push, 15000);
}

// ── Créer / rejoindre ──
$('createRoomBtn').addEventListener('click', async () => {
    if (busy) return;
    const nm = getPlayerName(); if (!nm) return;
    const st = $('createStatus');
    busy = true; st.textContent = 'Connexion…';
    try {
        if (!(await N.initFb())) { st.textContent = 'Multijoueur indisponible hors ligne.'; return; }
        let made = null;
        for (let i = 0; i < 3 && !made; i++) {
            const c = N.genCode();
            const ok = await N.F.fb.createRoom(N.gameIdOf(c), {
                code: c, state: 'waiting', maxPlayers: 8, leaderId: N.F.uid, public: false, createdAt: N.ts(),
                players: { [N.F.uid]: newPlayer(nm) },
            });
            if (ok) made = c;
        }
        if (!made) throw new Error('createRoom');
        st.textContent = ''; enter(made);
    } catch (e) { console.error(e); st.textContent = 'Création impossible.'; }
    finally { busy = false; }
});

async function joinRoom(code, st) {
    if (busy) return;
    const nm = getPlayerName(); if (!nm) return;
    if (code.length !== 6) { st.textContent = 'Code invalide.'; return; }
    busy = true; st.textContent = 'Recherche…';
    try {
        if (!(await N.initFb())) { st.textContent = 'Multijoueur indisponible hors ligne.'; return; }
        const id = N.gameIdOf(code), d = await N.F.fb.getRoom(id);
        if (!d) { st.textContent = 'Room introuvable.'; return; }
        if (d.players && d.players[N.F.uid]) { await rejoin(code, d); st.textContent = ''; return; }
        if (N.isDead(d)) { await N.F.fb.deleteRoom(id); st.textContent = 'Room introuvable.'; return; }
        if (d.state !== 'waiting') { st.textContent = 'La partie a déjà commencé.'; return; }
        const max = d.maxPlayers || 8;
        if (Object.keys(d.players || {}).length >= max) { st.textContent = `Room pleine (${max} joueurs).`; return; }
        const r = await N.F.fb.joinRoom(id, newPlayer(nm));
        if (r !== true) { st.textContent = 'Impossible de rejoindre.'; return; }
        st.textContent = ''; enter(code);
    } catch (e) { console.error(e); st.textContent = 'Impossible de rejoindre.'; }
    finally { busy = false; }
}
const handleJoin = () => joinRoom($('roomCodeInput').value.trim().toUpperCase(), $('joinStatus'));
$('joinRoomBtn').addEventListener('click', handleJoin);
$('roomCodeInput').addEventListener('keydown', e => { if (e.key === 'Enter') handleJoin(); });

async function rejoin(code, d) {
    if (d.state === 'playing' && d.seats) {
        await N.F.fb.updateRoom(N.gameIdOf(code), { [`players/${N.F.uid}/away`]: false, [`players/${N.F.uid}/lastSeen`]: N.ts() });
        go(code);
    } else enter(code);
}
(async function restore() {
    const c = N.readSavedRoom();
    if (!c || !(await N.initFb())) return;
    const d = await N.F.fb.getRoom(N.gameIdOf(c));
    if (!d || !d.players || !d.players[N.F.uid] || (d.state !== 'waiting' && d.state !== 'playing')) { N.clearSavedRoom(); return; }
    switchTab('multi');
    rejoin(c, d).catch(() => { });
})();

function enter(code) {
    cur = code; roomData = null; redirecting = false; N.saveRoom(code);
    if (unsub) unsub();
    unsub = N.watch(code, d => onRoom(code, d));
    clearInterval(hb); N.beat(code); hb = setInterval(() => N.beat(code), N.HB);
}
function cleanup() {
    clearInterval(pubTimer); pubTimer = null;
    if (pubOn && cur) { pubOn = false; N.setPublic(cur, null); }
    if (unsub) unsub(); unsub = null; clearInterval(hb);
}
function closeWait(msg) {
    cleanup(); cur = null; roomData = null; N.clearSavedRoom();
    $('waitingOverlay').style.display = 'none';
    $('joinStatus').textContent = msg || '';
}
function go(code) {
    if (redirecting) return; redirecting = true;
    cleanup();
    location.href = 'game.html?mode=multi&room=' + code;
}
function onRoom(code, d) {
    if (code !== cur || redirecting) return;
    if (!d || !d.players || !d.players[N.F.uid]) { closeWait(d ? 'Tu as quitté la room.' : 'La room a été fermée.'); return; }
    roomData = d;
    if (d.state === 'playing' && d.seats) { go(code); return; }
    showWait();
}
function showWait() {
    const d = roomData; if (!d) return;
    $('waitingOverlay').style.display = 'flex';
    $('displayRoomCode').textContent = cur;
    const hum = N.order(d), isHost = N.hostOf(d) === N.F.uid;
    const present = hum.filter(([u, p]) => u === N.F.uid || N.isPresent(p)).length;
    $('waitPublicWrap').hidden = !isHost;
    if (isHost) { $('waitPublic').checked = !!d.public; syncPublic(d); }
    $('waitingPlayers').replaceChildren(...hum.map(([u, p]) => {
        const c = document.createElement('div');
        c.className = 'gs-player-chip' + (u === d.leaderId ? ' leader' : '') + (u === N.F.uid ? ' me' : '') + (u !== N.F.uid && !N.isPresent(p) ? ' offline' : '');
        c.textContent = (p.name || 'Joueur') + (u === N.F.uid ? ' (toi)' : '');
        return c;
    }));
    $('startBtn').hidden = !isHost;
    $('startBtn').style.display = isHost ? '' : 'none';
    $('startBtn').disabled = present < 2;
    $('waitingHint').textContent = `${present}/${d.maxPlayers || 8} joueur${present > 1 ? 's' : ''}. ` +
        (isHost ? (present < 2 ? 'Attends un autre joueur.' : 'Tu peux lancer la partie.') : 'L’hôte lance la partie.');
}
setInterval(() => { if (roomData && $('waitingOverlay').style.display !== 'none') showWait(); }, 5000);

$('waitPublic').addEventListener('change', async () => {
    if (!cur || !roomData || N.hostOf(roomData) !== N.F.uid) return;
    const v = $('waitPublic').checked;
    roomData.public = v; syncPublic(roomData);
    try { await N.F.fb.updateRoom(N.gameIdOf(cur), { public: v }); } catch { /* ignore */ }
});

$('startBtn').onclick = async () => {
    if (busy || !cur) return; busy = true;
    try {
        const id = N.gameIdOf(cur), d = await N.F.fb.getRoom(id);
        if (!d || d.state !== 'waiting' || N.hostOf(d) !== N.F.uid) return;
        clearInterval(pubTimer); pubTimer = null;
        if (pubOn) { pubOn = false; await N.setPublic(cur, null); }
        const ps = N.order(d), max = d.maxPlayers || 8;
        const keep = ps.filter(([u, p]) => u === N.F.uid || N.isPresent(p)).map(x => x[0]).sort((a, b) => (b === N.F.uid) - (a === N.F.uid)).slice(0, max);
        if (keep.length < 2) return;
        const seats = keep.map(u => ({ u, n: d.players[u].name || 'Joueur' }));
        const up = { state: 'playing', leaderId: N.F.uid, seats, seed: 1 + Math.floor(Math.random() * 2e9), startAt: N.serverNow() + 4000 };
        ps.forEach(([x]) => { if (!keep.includes(x)) up[`players/${x}`] = null; });
        await N.F.fb.updateRoom(id, up);
    } catch (e) { console.error(e); }
    finally { busy = false; }
};
$('leaveRoomBtn').onclick = async () => {
    if (!cur) return; const c = cur; redirecting = true;
    cleanup();
    try { await N.leaveRoom(c, false); } catch (e) { console.error(e); }
    redirecting = false; closeWait('');
};
$('copyCodeBtn').onclick = async () => {
    const b = $('copyCodeBtn');
    try { await navigator.clipboard.writeText(cur || ''); b.textContent = 'Copié !'; } catch { b.textContent = 'Copie impossible'; }
    setTimeout(() => { b.textContent = '📋 Copier'; }, 2000);
};
addEventListener('beforeunload', () => { if (pubOn && cur && roomData && N.hostOf(roomData) === N.F.uid) N.setPublic(cur, null); });
