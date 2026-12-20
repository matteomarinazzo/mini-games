(function () {
  const $ = (s) => document.querySelector(s), K = window.Golf, ST = K.store, A = K.courses;
  const MAPS = A.list(), best = (id) => A.best(id) || null, D0 = ST.read();
  const seg = (el, val) => { for (const b of el.children) b.classList.toggle('on', +b.dataset.n === val); };
  /** Choix de la partie : session de l'onglet + dernier choix dans la sauvegarde. */
  const mem = (v, fresh) => { const o = Object.assign({ mode: 'solo' }, v); try { sessionStorage.setItem('golf', JSON.stringify(o)); } catch (e) { } const { len, ...keep } = o; ST.patch(Object.assign({}, keep, fresh ? { run: null } : null)); };
  const go = (v) => { mem(v, true); location.href = 'game.html'; };
  const last = A.open(String(D0.map)) ? String(D0.map) : '1', C = { solo: last, ia: last, room: last, len: {}, cart: D0.cart !== false, ai: [1, 2, 3].includes(D0.ai) ? D0.ai : 1 };

  const N = K.net, M = { maps: Object.fromEntries(MAPS.map((x) => [x.id, x])) };
  let tab = 'create', waitAiCount = 0, cur = null, unsub = null, hb = null, redirecting = false, busy = false, roomData = null;
  let publicRooms = [], pubPage = 0, stopPubWatch = null, pubTimer = null, pubOn = false;
  const PUB_PAGE_SIZE = 3;
  function show(v) {
    for (const s of document.querySelectorAll('.view')) s.hidden = s.id !== 'v-' + v;
    window.scrollTo(0, 0); const wp = document.querySelector('.wrap'); if (wp) wp.scrollTop = 0;
    if (v === 'solo') solo(); else if (v === 'ia') ia(); else if (v === 'multi') multi();
  }
  const mk = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
  function maps(el, sel, pick) {
    el.innerHTML = '';
    for (const m of MAPS) {
      const b = document.createElement('button'); b.type = 'button'; const o = m.open;
      b.className = 'map' + (o ? (m.id === sel ? ' on' : '') : ' lock');
      const bs = best(m.id), t = o ? (bs !== null ? `Meilleur : ${bs} pts` : m.info) : `${m.need} pts · ${m.info}`;
      b.innerHTML = '<i></i><span><b></b><small></small></span>'; b.firstChild.textContent = m.icon; b.lastChild.firstChild.textContent = m.name; b.lastChild.lastChild.textContent = t; b.title = m.name + ' · ' + t;
      if (o) b.onclick = () => pick(m.id); else { b.disabled = true; b.setAttribute('aria-disabled', 'true'); }
      el.append(b);
    }
  }
  /** Nombre de trous du parcours choisi. */
  function sheet(len, id) {
    const m = M.maps[id], ls = A.lens(id), n = C.len[id] = ls.includes(C.len[id]) ? C.len[id] : m.n;
    $(len).replaceChildren(...ls.map((k) => { const b = mk('button', k === n ? 'on' : '', `${k} trous`); b.type = 'button'; b.onclick = () => { C.len[id] = k; sheet(len, id); }; return b; }));
  }
  const cartSeg = (el, txt) => { seg($(el), C.cart ? 1 : 0); if (txt) $(txt).textContent = C.cart ? 'Tu conduis jusqu’à ta balle, puis jusqu’au départ suivant.' : 'Tu passes directement d’un coup à l’autre.'; };
  for (const [el, re] of [['#scart', () => solo()], ['#rcart', () => multi()]]) for (const b of $(el).children) b.onclick = () => { C.cart = b.dataset.n === '1'; ST.patch({ cart: C.cart }); re(); };
  /** Partie locale interrompue : proposée dans l'écran de son mode. */
  const resume = (id, ia) => { const r = ST.read().run, b = $(id); b.hidden = !(r && r.v === 1 && (r.mode === 'ia') === ia); b.onclick = () => { mem({ mode: ia ? 'ia' : 'solo', map: r.map }); location.href = 'game.html'; }; };
  function solo() { maps($('#maps'), C.solo, (id) => { C.solo = id; solo(); }); sheet('#slen', C.solo); cartSeg('#scart', '#scartTxt'); resume('#runSolo', false); }
  $('#play').onclick = () => go({ map: C.solo, len: C.len[C.solo], cart: C.cart });
  function ia() { maps($('#imaps'), C.ia, (id) => { C.ia = id; ia(); }); sheet('#ilen', C.ia); seg($('#ain'), C.ai); resume('#runIa', true); }
  for (const b of $('#ain').children) b.onclick = () => { C.ai = +b.dataset.n; ST.patch({ ai: C.ai }); ia(); };
  $('#playIa').onclick = () => go({ mode: 'ia', ai: C.ai, map: C.ia, len: C.len[C.ia] });

  // ── Multijoueur : flux de room (créer, rejoindre, salle d’attente, présence, quitter, reconnexion) ──
  function multi() {
    maps($('#rmaps'), C.room, (id) => { C.room = id; multi(); }); sheet('#rlen', C.room); cartSeg('#rcart');
    $('#rcreate').hidden = tab !== 'create'; $('#rjoin').hidden = tab !== 'join';
    for (const b of $('#rtabs').children) b.classList.toggle('on', b.dataset.t === tab);
    startPublicWatch();
    renderPublicRooms();
  }
  for (const b of $('#rtabs').children) b.onclick = () => { tab = b.dataset.t; multi(); };
  $('#jcode').oninput = (e) => { e.target.value = N.code(e.target.value); };

  const st = (m) => { $('#st').textContent = m || ''; };
  const newPlayer = (nm) => ({ name: nm, score: 0, uid: N.F.uid, joined: N.ts(), lastSeen: N.ts(), away: false });
  $('#name').value = K.name.get(); $('#name').addEventListener('input', () => K.name.set($('#name').value));
  function pseudo() {
    const v = $('#name').value.trim();
    if (!v) { $('#name').focus(); st('Entre un pseudo.'); return null; }
    K.name.set(v);
    return v;
  }

  // ── Rooms publiques (index léger sous rooms/golf_public) ──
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
          <i>⛳</i>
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
      card.querySelector('.pub-map-pill').textContent = `${r.mapIcon || '⛳'} ${r.mapName || 'Parcours'}`;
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
        mapName: mp ? `${mp.name} · ${r.len || mp.n} tr.` : 'Parcours',
        mapIcon: mp?.icon || '⛳',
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
          code: c, state: 'waiting', mapId: C.room, len: C.len[C.room], cart: C.cart, maxPlayers: 8, fillWithAI: false,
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
    mem({ mode: 'multi', map: d && M.maps[d.mapId] ? d.mapId : '1' }); location.href = 'game.html';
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
    $('#wmode').textContent = `${mp ? mp.name : 'Parcours'} · ${d.len || (mp && mp.n) || 9} trous · jusqu’à 8 joueurs`; seg($('#wcart'), d.cart === false ? 0 : 1);
    const hum = N.order(d);
    const isHost = N.hostOf(d) === N.F.uid; for (const b of $('#wcart').children) b.disabled = !isHost;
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

  for (const b of $('#wcart').children) b.onclick = async () => { if (!cur || !roomData || N.hostOf(roomData) !== N.F.uid) return; roomData.cart = b.dataset.n === '1'; showWait(); try { await N.F.fb.updateRoom(N.gameIdOf(cur), { cart: roomData.cart }); } catch (e) { console.warn(e); } };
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
      const up = { mapId: A.open(d.mapId) ? d.mapId : '1', state: 'playing', leaderId: N.F.uid, seats };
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
