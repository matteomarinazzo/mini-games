(function () {
  const $ = (s) => document.querySelector(s), KEY = 'darts';
  const MAPS = window.Minigolf.darts.list(), best = (id) => window.Minigolf.darts.best(id) || null;
  const seg = (el, val) => { for (const b of el.children) b.classList.toggle('on', +b.dataset.n === val); };
  const mem = (k, v) => { try { sessionStorage.setItem('darts', JSON.stringify(Object.assign({ mode: 'solo' }, v))); } catch (e) {  } };
  function saveAi(n) {
    try {
      const raw = localStorage.getItem(KEY); let d;
      if (raw === null) d = { v: 1, lang: 'fr', name: '', sound: true, ai: 1, maps: { '1': { best: 0, played: 0 } } };
      else { d = JSON.parse(raw); if (!d || typeof d !== 'object' || Array.isArray(d)) return; }
      d.ai = n; localStorage.setItem(KEY, JSON.stringify(d));
    } catch (e) {  }
  }
  function savedAi() {
    try { const d = JSON.parse(localStorage.getItem(KEY)); return d && [1, 2, 3].includes(d.ai) ? d.ai : 1; } catch (e) { return 1; }
  }
  let mapId = '1', imap = '1', aiN = savedAi();

  const N = window.Minigolf.net, M = { maps: Object.fromEntries(MAPS.filter((x) => x.coded).map((x) => [x.id, x])) };
  let rmap = '1', tab = 'create', waitAiCount = 0, cur = null, unsub = null, hb = null, redirecting = false, busy = false, roomData = null;
  let publicRooms = [], pubPage = 0, stopPubWatch = null, pubTimer = null, pubOn = false;
  const PUB_PAGE_SIZE = 3;
  function show(v) {
    for (const s of document.querySelectorAll('.view')) s.hidden = s.id !== 'v-' + v;
    window.scrollTo(0, 0); const wp = document.querySelector('.wrap'); if (wp) wp.scrollTop = 0;
    if (v === 'solo') solo(); else if (v === 'ia') ia(); else if (v === 'multi') multi();
  }
  function maps(el, sel, pick) {
    el.innerHTML = '';
    for (const m of MAPS) {
      const b = document.createElement('button'); b.type = 'button'; const o = m.open;
      b.className = 'map' + (o ? (m.id === sel ? ' on' : '') : ' lock');
      const bs = best(m.id), t = o ? (bs !== null ? `Meilleur : ${bs} pts` : m.info) : m.coded ? `${m.need} pts` : 'Bientôt disponible';
      b.innerHTML = '<i></i><span><b></b><small></small></span>'; b.firstChild.textContent = o ? m.icon : '🔒'; b.lastChild.firstChild.textContent = m.name; b.lastChild.lastChild.textContent = t; b.title = m.name + ' · ' + t;
      if (o) b.onclick = () => pick(m.id); else { b.disabled = true; b.setAttribute('aria-disabled', 'true'); }
      el.append(b);
    }
  }
  function solo() { maps($('#maps'), mapId, (id) => { mapId = id; solo(); }); }
  const fresh = () => { try { localStorage.removeItem('darts/run'); } catch (e) { } };
  $('#play').onclick = () => { fresh(); mem('x', { map: mapId }); location.href = 'game.html'; };
  function ia() { maps($('#imaps'), imap, (id) => { imap = id; ia(); }); seg($('#ain'), aiN); }
  for (const b of $('#ain').children) b.onclick = () => { aiN = +b.dataset.n; saveAi(aiN); ia(); };
  $('#playIa').onclick = () => { fresh(); mem('x', { mode: 'ia', ai: aiN, map: imap }); location.href = 'game.html'; };

  // ── Multijoueur : flux de room (créer, rejoindre, salle d’attente, présence, quitter, reconnexion) ──
  function multi() {
    maps($('#rmaps'), rmap, (id) => { rmap = id; multi(); });
    $('#rcreate').hidden = tab !== 'create'; $('#rjoin').hidden = tab !== 'join';
    for (const b of $('#rtabs').children) b.classList.toggle('on', b.dataset.t === tab);
    startPublicWatch();
    renderPublicRooms();
  }
  for (const b of $('#rtabs').children) b.onclick = () => { tab = b.dataset.t; multi(); };
  $('#jcode').oninput = (e) => { e.target.value = N.code(e.target.value); };

  const st = (m) => { $('#st').textContent = m || ''; };
  const newPlayer = (nm) => ({ name: nm, score: 0, uid: N.F.uid, joined: N.ts(), lastSeen: N.ts(), away: false });
  try { $('#name').value = localStorage.getItem(N.NAME_KEY) || ''; } catch (e) { /* ignore */ }
  function pseudo() {
    const v = $('#name').value.trim();
    if (!v) { $('#name').focus(); st('Entre un pseudo.'); return null; }
    try { localStorage.setItem(N.NAME_KEY, v); } catch (e) { /* ignore */ }
    return v;
  }

  // ── Rooms publiques (index léger sous rooms/darts_public) ──
  async function startPublicWatch() {
    if (stopPubWatch) return;
    if (!(await N.initFb())) return;
    stopPubWatch = N.watchPublic((list) => {
      publicRooms = list || [];
      renderPublicRooms();
    });
  }
  setInterval(() => { if (!stopPubWatch && !$('#v-multi').hidden) startPublicWatch(); }, 4000);

  function renderPublicRooms() {
    const el = $('#pubList'); if (!el) return;
    const total = publicRooms.length;
    const badge = $('#pubBadge');
    if (badge) {
      badge.textContent = String(total);
      badge.hidden = total === 0;
    }
    const alertEl = $('#pubAlert');
    if (alertEl) {
      alertEl.hidden = total === 0 || tab === 'join';
      const txt = $('#pubAlertTxt');
      if (txt) txt.textContent = `${total} room${total > 1 ? 's' : ''} publique${total > 1 ? 's' : ''} disponible${total > 1 ? 's' : ''}`;
    }
    const countEl = $('#pubCount');
    if (countEl) countEl.textContent = `${total} en ligne`;

    const totalPages = Math.max(1, Math.ceil(total / PUB_PAGE_SIZE));
    if (pubPage >= totalPages) pubPage = totalPages - 1;
    if (pubPage < 0) pubPage = 0;

    const prevBtn = $('#pubPrev');
    const nextBtn = $('#pubNext');
    const pageInfo = $('#pubPage');
    if (prevBtn) prevBtn.disabled = pubPage === 0;
    if (nextBtn) nextBtn.disabled = pubPage >= totalPages - 1;
    if (pageInfo) pageInfo.textContent = `Page ${pubPage + 1} / ${totalPages}`;

    el.innerHTML = '';
    if (!total) {
      el.innerHTML = `
        <div class="pub-empty">
          <i>🎯</i>
          <p>Aucune room publique en attente.</p>
          <small>Crée une room publique pour que d’autres joueurs te rejoignent !</small>
        </div>
      `;
      return;
    }

    const start = pubPage * PUB_PAGE_SIZE;
    const pageItems = publicRooms.slice(start, start + PUB_PAGE_SIZE);
    for (const r of pageItems) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'pub-card';
      card.innerHTML = `
        <div class="pub-card-left">
          <div class="pub-card-host">
            <span class="pub-host-name"></span>
            <span class="pub-map-pill"></span>
          </div>
          <div class="pub-card-meta">
            <span class="pub-code"></span>
            <span class="pub-players"></span>
          </div>
        </div>
        <span class="pub-card-join">Rejoindre ›</span>
      `;
      card.querySelector('.pub-host-name').textContent = r.host || 'Joueur';
      card.querySelector('.pub-map-pill').textContent = `${r.mapIcon || '🎯'} ${r.mapName || 'Map 1'}`;
      card.querySelector('.pub-code').textContent = r.code;
      const n = r.n || 1, max = r.max || 8;
      card.querySelector('.pub-players').textContent = `👥 ${n}/${max}`;
      card.onclick = () => {
        $('#jcode').value = r.code;
        join();
      };
      el.appendChild(card);
    }
  }

  $('#pubPrev').onclick = () => { if (pubPage > 0) { pubPage--; renderPublicRooms(); } };
  $('#pubNext').onclick = () => {
    const totalPages = Math.ceil(publicRooms.length / PUB_PAGE_SIZE);
    if (pubPage < totalPages - 1) { pubPage++; renderPublicRooms(); }
  };
  $('#pubAlertBtn').onclick = () => { tab = 'join'; multi(); };

  function syncPublic(d) {
    const isHost = cur && d && N.hostOf(d) === N.F.uid;
    const on = isHost && !!d.public && d.state === 'waiting';
    clearInterval(pubTimer); pubTimer = null;
    if (!on) {
      if (pubOn && cur) { pubOn = false; N.setPublic(cur, null); }
      return;
    }
    pubOn = true;
    const push = () => {
      const r = roomData;
      if (!r || !cur || N.hostOf(r) !== N.F.uid || !r.public || r.state !== 'waiting') {
        if (pubOn && cur) { pubOn = false; N.setPublic(cur, null); }
        return;
      }
      const me = r.players?.[r.leaderId];
      const mp = M.maps[r.mapId];
      const hum = N.order(r);
      const present = hum.filter(([u, p]) => u === N.F.uid || N.isPresent(p)).length;
      const ai = r.aiCount !== undefined ? r.aiCount : (waitAiCount || 0);
      return N.setPublic(cur, {
        host: me?.name || 'Joueur',
        mapId: r.mapId || '1',
        mapName: mp ? mp.name : 'Map 1',
        mapIcon: mp?.icon || '🎯',
        n: present + ai,
        humans: present,
        ai,
        max: r.maxPlayers || 8,
      });
    };
    push();
    pubTimer = setInterval(push, 15000);
  }

  $('#createBtn').onclick = async () => {
    if (busy) return; const nm = pseudo(); if (!nm) return;
    busy = true; st('Connexion…');
    try {
      if (!(await N.initFb())) { st('Multijoueur indisponible hors ligne.'); return; }
      let made = null;
      for (let i = 0; i < 3 && !made; i++) {
        const c = N.genCode();
        const ok = await N.F.fb.createRoom(N.gameIdOf(c), {
          code: c, state: 'waiting', mapId: rmap, maxPlayers: 8, fillWithAI: false,
          aiCount: 0, leaderId: N.F.uid, public: false, createdAt: N.ts(),
          players: { [N.F.uid]: newPlayer(nm) }
        });
        if (ok) made = c;
      }
      if (!made) throw new Error('createRoom');
      st(''); enter(made);
    } catch (e) { console.error(e); st('Création impossible.'); }
    finally { busy = false; }
  };
  $('#joinBtn').onclick = join;
  $('#jcode').onkeydown = (e) => { if (e.key === 'Enter') join(); };
  async function join() {
    if (busy) return; const nm = pseudo(); if (!nm) return;
    const code = $('#jcode').value.trim().toUpperCase();
    if (code.length !== 6) { st('Code invalide.'); return; }
    busy = true; st('Recherche…');
    try {
      if (!(await N.initFb())) { st('Multijoueur indisponible hors ligne.'); return; }
      const id = N.gameIdOf(code), d = await N.F.fb.getRoom(id);
      if (!d) { st('Room introuvable.'); return; }
      if (d.players && d.players[N.F.uid]) { await rejoin(code, d); st(''); return; }
      if (N.isDead(d)) { await N.F.fb.deleteRoom(id); st('Room introuvable.'); return; }
      if (d.state !== 'waiting') { st('La partie a déjà commencé.'); return; }
      if (Object.keys(d.players || {}).length >= (d.maxPlayers || 8)) { st(`Room pleine (${d.maxPlayers || 8} joueurs).`); return; }
      const r = await N.F.fb.joinRoom(id, newPlayer(nm));
      if (r !== true) { console.warn('joinRoom', r); st('Impossible de rejoindre.'); return; }
      st(''); enter(code);
    } catch (e) { console.error(e); st('Impossible de rejoindre.'); }
    finally { busy = false; }
  }
  /** Retour d’un joueur déjà inscrit : reprend son siège (away = false). */
  async function rejoin(code, d) {
    if (d.state === 'playing') {
      await N.F.fb.updateRoom(N.gameIdOf(code), { [`players/${N.F.uid}/away`]: false, [`players/${N.F.uid}/lastSeen`]: N.ts() });
      go2(code, d);
    } else enter(code);
  }
  // Reprise après actualisation / retour au menu
  (async function restore() {
    const c = N.readSavedRoom();
    if (!c || !(await N.initFb())) return;
    const d = await N.F.fb.getRoom(N.gameIdOf(c));
    if (!d || !d.players || !d.players[N.F.uid] || (d.state !== 'waiting' && d.state !== 'playing')) { N.clearSavedRoom(); return; }
    show('multi');
    if (d.state === 'playing') { $('#resumeBtn').hidden = false; $('#resumeBtn').onclick = () => rejoin(c, d).catch(() => st('Reprise impossible.')); } else enter(c);
  })();

  function enter(code) {
    cur = code; roomData = null; redirecting = false; N.saveRoom(code);
    if (unsub) unsub();
    unsub = N.watch(code, (d) => onRoom(code, d));
    clearInterval(hb); N.beat(code); hb = setInterval(() => N.beat(code), N.HB);
  }
  function reset(m) {
    if (pubTimer) { clearInterval(pubTimer); pubTimer = null; }
    if (pubOn && cur) { pubOn = false; N.setPublic(cur, null); }
    if (unsub) unsub(); unsub = null; clearInterval(hb);
    cur = null; roomData = null; waitAiCount = 0; N.clearSavedRoom(); show('multi'); st(m || '');
  }
  function go2(code, d) {
    if (redirecting) return; redirecting = true;
    if (pubTimer) { clearInterval(pubTimer); pubTimer = null; }
    if (pubOn && cur) { pubOn = false; N.setPublic(cur, null); }
    if (unsub) unsub(); unsub = null; clearInterval(hb);
    N.write({ mode: 'multi', mapId: d && M.maps[d.mapId] ? d.mapId : '1', roomCode: code, resume: true });
    mem('x', { mode: 'multi' }); location.href = 'game.html';
  }
  function onRoom(code, d) {
    if (code !== cur || redirecting) return;
    if (!d || !d.players || !d.players[N.F.uid]) { reset(d ? 'Tu as quitté la room.' : 'La room a été fermée.'); return; }
    roomData = d;
    if (d.aiCount !== undefined && N.hostOf(d) !== N.F.uid) waitAiCount = d.aiCount;
    if (d.state === 'playing' && d.seats) { go2(code, d); return; }   // la room est prête : l’hôte a lancé
    showWait();
  }
  function showWait() {
    const d = roomData; if (!d) return;
    show('wait'); $('#wcode').textContent = cur;
    const mp = M.maps[d.mapId];
    $('#wmode').textContent = `${mp ? mp.name : 'Map 1'} · jusqu'` + "'" + `à 8 joueurs`;
    const hum = N.order(d);
    const isHost = N.hostOf(d) === N.F.uid;
    const present = hum.filter(([u, p]) => u === N.F.uid || N.isPresent(p)).length;
    const maxAi = Math.max(0, 8 - hum.length);
    waitAiCount = Math.min(waitAiCount, maxAi);

    const pubWrap = $('#waitPublicWrap');
    if (pubWrap) {
      pubWrap.hidden = !isHost;
      if (isHost) $('#waitPublic').checked = !!d.public;
    }
    if (isHost) syncPublic(d);

    const chips = hum.map(([u, p]) => {
      const c = document.createElement('div');
      c.className = 'chip' + (u === N.F.uid ? ' me' : '') + (u !== N.F.uid && !N.isPresent(p) ? ' off' : '');
      c.textContent = (p.name || 'Joueur') + (u === d.leaderId ? ' \u2605' : '') + (u === N.F.uid ? ' (toi)' : '');
      return c;
    });
    for (let i = 0; i < waitAiCount; i++) {
      const c = document.createElement('div');
      c.className = 'chip chip-ia';
      c.textContent = 'IA ' + (i + 1);
      chips.push(c);
    }
    $('#chips').replaceChildren(...chips);
    const iaRow = $('#iaRow'); iaRow.hidden = !isHost;
    if (isHost) {
      $('#iaCount').textContent = waitAiCount + ' IA';
      $('#iaMinus').disabled = waitAiCount <= 0;
      $('#iaPlus').disabled = waitAiCount >= maxAi;
    }
    const total = present + waitAiCount;
    $('#startBtn').hidden = !isHost;
    $('#startBtn').disabled = total < 2;
    $('#whint').textContent = `${present} joueur${present > 1 ? 's' : ''} présent${present > 1 ? 's' : ''} (max 8). ` +
      (isHost ? (total < 2 ? 'Ajoute des IA ou attends un autre joueur.' : 'Tu peux lancer la partie.') : 'L\u2019h\u00f4te lance la partie.');

  }
  setInterval(() => { if (roomData && !$('#v-wait').hidden) showWait(); }, 5000);

  $('#waitPublic')?.addEventListener('change', async () => {
    if (!cur || !roomData || N.hostOf(roomData) !== N.F.uid) return;
    const isPub = $('#waitPublic').checked;
    roomData.public = isPub;
    syncPublic(roomData);
    try { await N.F.fb.updateRoom(N.gameIdOf(cur), { public: isPub }); } catch (e) {}
  });

  $('#iaPlus').onclick = async () => {
    if (!cur || !roomData || N.hostOf(roomData) !== N.F.uid) return;
    const hum = N.order(roomData);
    const maxAi = Math.max(0, 8 - hum.length);
    if (waitAiCount >= maxAi) return;
    waitAiCount++;
    showWait();
    try { await N.F.fb.updateRoom(N.gameIdOf(cur), { aiCount: waitAiCount }); } catch (e) {}
  };
  $('#iaMinus').onclick = async () => {
    if (!cur || !roomData || N.hostOf(roomData) !== N.F.uid) return;
    if (waitAiCount <= 0) return;
    waitAiCount--;
    showWait();
    try { await N.F.fb.updateRoom(N.gameIdOf(cur), { aiCount: waitAiCount }); } catch (e) {}
  };

  $('#startBtn').onclick = async () => {
    if (busy || !cur) return; busy = true;
    try {
      const id = N.gameIdOf(cur), d = await N.F.fb.getRoom(id);
      if (!d || d.state !== 'waiting' || N.hostOf(d) !== N.F.uid) return;
      if (pubTimer) { clearInterval(pubTimer); pubTimer = null; }
      if (pubOn) { pubOn = false; await N.setPublic(cur, null); }
      const ps = N.order(d), max = d.maxPlayers || 8, keep = ps.filter(([u, p]) => u === N.F.uid || N.isPresent(p)).map((x) => x[0]).sort((a, b) => (b === N.F.uid) - (a === N.F.uid)).slice(0, max);   // l’hôte qui lance = siège 0 = couleur 1
      const seats = keep.map((u) => ({ u, n: d.players[u].name || 'Joueur' }));
      const aiCount = Math.min(Math.max(0, d.aiCount !== undefined ? d.aiCount : waitAiCount), max - seats.length);
      for (let i = 1; i <= aiCount; i++) seats.push({ u: '', n: 'IA ' + i });
      if (seats.length < 2) return;   // room pas prête : rien n’est lancé
      const up = { mapId: window.Minigolf.darts.open(d.mapId) ? d.mapId : '1', state: 'playing', leaderId: N.F.uid, seats };
      ps.forEach(([x]) => { if (!keep.includes(x)) up[`players/${x}`] = null; });
      await N.F.fb.updateRoom(id, up);
    } catch (e) { console.error(e); }
    finally { busy = false; }
  };
  $('#leaveBtn').onclick = async () => {
    if (!cur) return; const c = cur; redirecting = true;
    if (pubTimer) { clearInterval(pubTimer); pubTimer = null; }
    if (pubOn) { pubOn = false; N.setPublic(c, null); }
    if (unsub) unsub(); unsub = null; clearInterval(hb);
    try { await N.leaveRoom(c, false); } catch (e) { console.error(e); }
    redirecting = false; reset('');
  };
  $('#copyBtn').onclick = async () => {
    try { await navigator.clipboard.writeText(cur || ''); $('#copyBtn').textContent = 'Copié !'; } catch (e) { $('#copyBtn').textContent = 'Copie impossible'; }
    setTimeout(() => { $('#copyBtn').textContent = 'Copier le code'; }, 2000);
  };

  window.addEventListener('beforeunload', () => {
    if (pubOn && cur && roomData && N.hostOf(roomData) === N.F.uid) {
      N.setPublic(cur, null);
    }
  });

  for (const b of document.querySelectorAll('[data-go]')) b.onclick = () => show(b.dataset.go);
  for (const b of document.querySelectorAll('[data-back]')) b.onclick = () => show('home');
  const ro = $('#rulesOverlay'), rc = () => ro.classList.remove('open');
  $('#rulesBtn').onclick = () => ro.classList.add('open'); $('#rulesClose').onclick = rc; ro.onclick = (e) => { if (e.target === ro) rc(); };
  addEventListener('keydown', (e) => { if (e.key === 'Escape') rc(); });
  $('#tot').textContent = `${MAPS.reduce((s, x) => s + (best(x.id) || 0), 0)} pts au total`;
  show('home');
})();
