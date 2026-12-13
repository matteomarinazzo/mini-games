(function () {
  const $ = (s) => document.querySelector(s), SLOTS = 10;
  const KEY = 'penalty', obj = (o) => !!o && typeof o === 'object' && !Array.isArray(o), mkDef = () => ({ v: 1, lang: 'fr', name: '', sound: true, maps: { '1': { best: 0, played: 0 } } });
  const TX = { fr: { names: ['Gardien fixe', 'Gardien mobile', 'Plongeon', 'Lucarnes', 'Défenseur', 'Enroulée', 'Défenseurs', 'Petite cage', 'Coup franc', 'Corner'], best: 'Meilleur : ', pts: ' pts', avail: 'Disponible', soon: 'Bientôt disponible', tot: ' pts au total', ai: 'IA ', player: 'Joueur', pseudo: 'Entre un pseudo.', conn: 'Connexion…', offline: 'Multijoueur indisponible hors ligne.', createFail: 'Création impossible.', badCode: 'Code invalide.', search: 'Recherche…', notFound: 'Room introuvable.', started: 'La partie a déjà commencé.', full: 'Room pleine ({n} joueurs).', joinFail: 'Impossible de rejoindre.', resumeFail: 'Reprise impossible.', left: 'Tu as quitté la room.', closed: 'La room a été fermée.', upto: 'Jusqu’à 8 joueurs', meTag: ' (toi)', pubOne: '1 room publique disponible', pubMany: '{n} rooms publiques disponibles', online: '{n} en ligne', page: 'Page {a} / {b}', noPub: 'Aucune room publique en attente.', noPubHint: 'Crée une room publique pour que d’autres joueurs te rejoignent !', joinCard: 'Rejoindre ›', pres1: '{n} joueur présent (max 8). ', presN: '{n} joueurs présents (max 8). ', needMore: 'Ajoute des IA ou attends un autre joueur.', canStart: 'Tu peux lancer la partie.', hostStarts: 'L’hôte lance la partie.', copied: 'Copié !', copyFail: 'Copie impossible', copy: 'Copier le code' } };
  let data = mkDef(), safe = true;
  let aiN = (() => { try { const s = JSON.parse(sessionStorage.getItem('penalty')); return s && s.mode === 'ia' && [2, 3, 4].includes(s.n) ? s.n : 2; } catch (e) { return 2; } })();
  const NEED = { '2': 5, '3': 10, '4': 15, '5': 17, '6': 21, '7': 26, '8': 31, '9': 36, '10': 41 };
  const recOf = (d, id) => { const b = d && d.maps && d.maps[id] && d.maps[id].best; return Number.isFinite(b) && b > 0 ? b : 0; };
  const sumOf = (d, id) => { let t = 0; for (let k = 1; k < +id; k++) t += recOf(d, String(k)); return t; };
  const isOpen = (d, id) => id === '1' || (!!NEED[id] && (!!(d && d.maps && d.maps[id] && d.maps[id].open) || sumOf(d, id) >= NEED[id]));
  const entry = (d, id) => { if (!obj(d.maps[id])) d.maps[id] = { best: 0, played: 0 }; return d.maps[id]; };
  function unlock(d) { if (!obj(d.maps)) return false; let changed = false; for (const k in NEED) if (isOpen(d, k) && !entry(d, k).open) { entry(d, k).open = true; changed = true; } return changed; }
  function save() { if (!safe) return; try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { } }
  (function load() {
    let raw; try { raw = localStorage.getItem(KEY); } catch (e) { safe = false; return; }
    if (raw === null) { save(); return; }
    let d; try { d = JSON.parse(raw); } catch (e) { safe = false; return; }
    if (!obj(d)) { safe = false; return; }
    let changed = false;
    if (d.v === undefined) { d.v = 1; changed = true; }
    if (d.lang === undefined) { d.lang = 'fr'; changed = true; }
    if (d.name === undefined) { d.name = ''; changed = true; }
    if (d.sound === undefined) { d.sound = true; changed = true; }
    if (d.maps === undefined) { d.maps = {}; changed = true; }
    if (obj(d.maps)) {
      if (d.maps['1'] === undefined) { d.maps['1'] = { best: 0, played: 0 }; changed = true; }
      else if (obj(d.maps['1'])) {
        if (d.maps['1'].best === undefined) { d.maps['1'].best = 0; changed = true; }
        if (d.maps['1'].played === undefined) { d.maps['1'].played = 0; changed = true; }
      }
    }
    if (unlock(d)) changed = true;
    data = d; if (changed) save();
  })();
  const tx = TX[data.lang] || TX.fr;
  const best = (id) => recOf(data, id);
  const open = (i) => isOpen(data, String(i));
  const top = () => open(10) ? 10 : open(9) ? 9 : open(8) ? 8 : open(7) ? 7 : open(6) ? 6 : open(5) ? 5 : open(4) ? 4 : open(3) ? 3 : open(2) ? 2 : 1;
  const mem = (map) => { try { sessionStorage.setItem(KEY, JSON.stringify({ mode: 'solo', map })); } catch (e) { } };
  const go = (id) => { if (!isOpen(data, id)) return; mem(id); location.href = 'game.html'; };
  function show(v) {
    for (const s of document.querySelectorAll('.view')) s.hidden = s.id !== 'v-' + v;
    window.scrollTo(0, 0); const wp = document.querySelector('.wrap'); if (wp) wp.scrollTop = 0;
    if (v === 'solo') solo(); else if (v === 'ia') ia(); else if (v === 'multi') multi();
  }
  const seg = (el, val) => { for (const b of el.children) b.classList.toggle('on', +b.dataset.n === val); };
  function ia() { seg($('#ain'), aiN); }
  for (const b of $('#ain').children) b.onclick = () => { aiN = +b.dataset.n; ia(); };
  $('#playIa').onclick = () => { try { sessionStorage.setItem(KEY, JSON.stringify({ mode: 'ia', n: aiN })); } catch (e) { } location.href = 'game.html'; };
  function solo() {
    const el = $('#maps'); el.innerHTML = '';
    for (let i = 1; i <= SLOTS; i++) {
      const b = document.createElement('button'); b.type = 'button'; const o = open(i), id = String(i), name = tx.names[i - 1] || '';
      const t = o ? (best(id) > 0 ? tx.best + best(id) + tx.pts : tx.avail) : NEED[id] ? NEED[id] + tx.pts : tx.soon;
      b.className = 'map' + (o ? (i === top() ? ' on' : '') : ' lock');
      b.innerHTML = '<i></i><span><b></b><small></small></span>'; b.firstChild.textContent = o ? '⚽' : '🔒'; b.lastChild.firstChild.textContent = name; b.lastChild.lastChild.textContent = t; b.title = name ? name + ' · ' + t : t;
      if (o) b.onclick = () => go(id); else { b.disabled = true; b.setAttribute('aria-disabled', 'true'); }
      el.append(b);
    }
  }
  $('#play').onclick = () => go(String(top()));
  const N = window.Minigolf.net;
  let tab = 'create', waitAiCount = 0, cur = null, unsub = null, hb = null, redirecting = false, busy = false, roomData = null;
  let publicRooms = [], pubPage = 0, stopPubWatch = null, pubTimer = null, pubOn = false;
  const PUB_PAGE_SIZE = 3, fmt = (s, n) => s.replace('{n}', n);
  function multi() {
    $('#rcreate').hidden = tab !== 'create'; $('#rjoin').hidden = tab !== 'join';
    for (const b of $('#rtabs').children) b.classList.toggle('on', b.dataset.t === tab);
    startPublicWatch();
    renderPublicRooms();
  }
  for (const b of $('#rtabs').children) b.onclick = () => { tab = b.dataset.t; multi(); };
  $('#jcode').oninput = (e) => { e.target.value = N.code(e.target.value); };
  const stx = (m) => { $('#st').textContent = m || ''; };
  const newPlayer = (nm) => ({ name: nm, score: 0, uid: N.F.uid, joined: N.ts(), lastSeen: N.ts(), away: false });
  (() => {
    const d = N.readStore(); let v = d && typeof d.name === 'string' ? d.name : '';
    if (!v) { try { v = localStorage.getItem(N.NAME_KEY) || ''; } catch (e) { } if (v) N.patchStore('name', v); }
    $('#name').value = v;
  })();
  $('#name').oninput = () => N.patchStore('name', $('#name').value.trim());
  function pseudo() {
    const v = $('#name').value.trim();
    if (!v) { $('#name').focus(); stx(tx.pseudo); return null; }
    N.patchStore('name', v);
    return v;
  }
  async function startPublicWatch() {
    if (stopPubWatch) return;
    if (!(await N.initFb())) return;
    stopPubWatch = N.watchPublic((list) => { publicRooms = list || []; renderPublicRooms(); });
  }
  setInterval(() => { if (!stopPubWatch && !$('#v-multi').hidden) startPublicWatch(); }, 4000);
  function renderPublicRooms() {
    const el = $('#pubList'); if (!el) return;
    const total = publicRooms.length, badge = $('#pubBadge');
    badge.textContent = String(total); badge.hidden = total === 0;
    $('#pubAlert').hidden = total === 0 || tab === 'join';
    $('#pubAlertTxt').textContent = total > 1 ? fmt(tx.pubMany, total) : tx.pubOne;
    $('#pubCount').textContent = fmt(tx.online, total);
    const totalPages = Math.max(1, Math.ceil(total / PUB_PAGE_SIZE));
    if (pubPage >= totalPages) pubPage = totalPages - 1;
    if (pubPage < 0) pubPage = 0;
    $('#pubPrev').disabled = pubPage === 0; $('#pubNext').disabled = pubPage >= totalPages - 1;
    $('#pubPage').textContent = tx.page.replace('{a}', pubPage + 1).replace('{b}', totalPages);
    el.innerHTML = '';
    if (!total) {
      el.innerHTML = '<div class="pub-empty"><i>⚽</i><p></p><small></small></div>';
      el.querySelector('p').textContent = tx.noPub; el.querySelector('small').textContent = tx.noPubHint;
      return;
    }
    for (const r of publicRooms.slice(pubPage * PUB_PAGE_SIZE, pubPage * PUB_PAGE_SIZE + PUB_PAGE_SIZE)) {
      const card = document.createElement('button');
      card.type = 'button'; card.className = 'pub-card';
      card.innerHTML = '<div class="pub-card-left"><div class="pub-card-host"><span class="pub-host-name"></span></div><div class="pub-card-meta"><span class="pub-code"></span><span class="pub-players"></span></div></div><span class="pub-card-join"></span>';
      card.querySelector('.pub-host-name').textContent = r.host || tx.player;
      card.querySelector('.pub-code').textContent = r.code;
      card.querySelector('.pub-players').textContent = `👥 ${r.n || 1}/${r.max || 8}`;
      card.querySelector('.pub-card-join').textContent = tx.joinCard;
      card.onclick = () => { $('#jcode').value = r.code; join(); };
      el.appendChild(card);
    }
  }
  $('#pubPrev').onclick = () => { if (pubPage > 0) { pubPage--; renderPublicRooms(); } };
  $('#pubNext').onclick = () => { if (pubPage < Math.ceil(publicRooms.length / PUB_PAGE_SIZE) - 1) { pubPage++; renderPublicRooms(); } };
  $('#pubAlertBtn').onclick = () => { tab = 'join'; multi(); };
  function syncPublic(d) {
    const on = cur && d && N.hostOf(d) === N.F.uid && !!d.public && d.state === 'waiting';
    clearInterval(pubTimer); pubTimer = null;
    if (!on) { if (pubOn && cur) { pubOn = false; N.setPublic(cur, null); } return; }
    pubOn = true;
    const push = () => {
      const r = roomData;
      if (!r || !cur || N.hostOf(r) !== N.F.uid || !r.public || r.state !== 'waiting') { if (pubOn && cur) { pubOn = false; N.setPublic(cur, null); } return; }
      const h0 = r.players && r.players[r.leaderId], present = N.order(r).filter(([u, p]) => u === N.F.uid || N.isPresent(p)).length, ai = r.aiCount !== undefined ? r.aiCount : (waitAiCount || 0);
      return N.setPublic(cur, { host: (h0 && h0.name) || tx.player, mapId: '1', n: present + ai, humans: present, ai, max: r.maxPlayers || 8 });
    };
    push();
    pubTimer = setInterval(push, 15000);
  }
  $('#createBtn').onclick = async () => {
    if (busy) return; const nm = pseudo(); if (!nm) return;
    busy = true; stx(tx.conn);
    try {
      if (!(await N.initFb())) { stx(tx.offline); return; }
      let made = null;
      for (let i = 0; i < 3 && !made; i++) {
        const c = N.genCode();
        const ok = await N.F.fb.createRoom(N.gameIdOf(c), { code: c, state: 'waiting', mapId: '1', maxPlayers: 8, fillWithAI: false, aiCount: 0, leaderId: N.F.uid, public: false, createdAt: N.ts(), players: { [N.F.uid]: newPlayer(nm) } });
        if (ok) made = c;
      }
      if (!made) throw new Error('createRoom');
      stx(''); enter(made);
    } catch (e) { console.error(e); stx(tx.createFail); }
    finally { busy = false; }
  };
  $('#joinBtn').onclick = join;
  $('#jcode').onkeydown = (e) => { if (e.key === 'Enter') join(); };
  async function join() {
    if (busy) return; const nm = pseudo(); if (!nm) return;
    const code = $('#jcode').value.trim().toUpperCase();
    if (code.length !== 6) { stx(tx.badCode); return; }
    busy = true; stx(tx.search);
    try {
      if (!(await N.initFb())) { stx(tx.offline); return; }
      const id = N.gameIdOf(code), d = await N.F.fb.getRoom(id);
      if (!d) { stx(tx.notFound); return; }
      if (d.players && d.players[N.F.uid]) { await rejoin(code, d); stx(''); return; }
      if (N.isDead(d)) { await N.F.fb.deleteRoom(id); stx(tx.notFound); return; }
      if (d.state !== 'waiting') { stx(tx.started); return; }
      if (Object.keys(d.players || {}).length >= (d.maxPlayers || 8)) { stx(fmt(tx.full, d.maxPlayers || 8)); return; }
      const r = await N.F.fb.joinRoom(id, newPlayer(nm));
      if (r !== true) { console.warn('joinRoom', r); stx(tx.joinFail); return; }
      stx(''); enter(code);
    } catch (e) { console.error(e); stx(tx.joinFail); }
    finally { busy = false; }
  }
  async function rejoin(code, d) {
    if (d.state === 'playing') {
      await N.F.fb.updateRoom(N.gameIdOf(code), { [`players/${N.F.uid}/away`]: false, [`players/${N.F.uid}/lastSeen`]: N.ts() });
      go2(code);
    } else enter(code);
  }
  (async function restore() {
    const c = N.readSavedRoom();
    if (!c || !(await N.initFb())) return;
    const d = await N.F.fb.getRoom(N.gameIdOf(c));
    if (!d || !d.players || !d.players[N.F.uid] || (d.state !== 'waiting' && d.state !== 'playing')) { N.clearSavedRoom(); return; }
    show('multi');
    if (d.state === 'playing') { $('#resumeBtn').hidden = false; $('#resumeBtn').onclick = () => rejoin(c, d).catch(() => stx(tx.resumeFail)); } else enter(c);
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
    cur = null; roomData = null; waitAiCount = 0; N.clearSavedRoom(); show('multi'); stx(m || '');
  }
  function go2(code) {
    if (redirecting) return; redirecting = true;
    if (pubTimer) { clearInterval(pubTimer); pubTimer = null; }
    if (pubOn && cur) { pubOn = false; N.setPublic(cur, null); }
    if (unsub) unsub(); unsub = null; clearInterval(hb);
    N.write({ mode: 'multi', roomCode: code, resume: true });
    try { sessionStorage.setItem(KEY, JSON.stringify({ mode: 'multi' })); } catch (e) { }
    location.href = 'game.html';
  }
  function onRoom(code, d) {
    if (code !== cur || redirecting) return;
    if (!d || !d.players || !d.players[N.F.uid]) { reset(d ? tx.left : tx.closed); return; }
    roomData = d;
    if (d.aiCount !== undefined && N.hostOf(d) !== N.F.uid) waitAiCount = d.aiCount;
    if (d.state === 'playing' && d.seats) { go2(code); return; }
    showWait();
  }
  function showWait() {
    const d = roomData; if (!d) return;
    show('wait'); $('#wcode').textContent = cur; $('#wmode').textContent = tx.upto;
    const hum = N.order(d), isHost = N.hostOf(d) === N.F.uid, present = hum.filter(([u, p]) => u === N.F.uid || N.isPresent(p)).length, maxAi = Math.max(0, 8 - hum.length);
    waitAiCount = Math.min(waitAiCount, maxAi);
    const pubWrap = $('#waitPublicWrap'); pubWrap.hidden = !isHost;
    if (isHost) { $('#waitPublic').checked = !!d.public; syncPublic(d); }
    const chips = hum.map(([u, p]) => {
      const c = document.createElement('div');
      c.className = 'chip' + (u === N.F.uid ? ' me' : '') + (u !== N.F.uid && !N.isPresent(p) ? ' off' : '');
      c.textContent = (p.name || tx.player) + (u === d.leaderId ? ' \u2605' : '') + (u === N.F.uid ? tx.meTag : '');
      return c;
    });
    for (let i = 0; i < waitAiCount; i++) { const c = document.createElement('div'); c.className = 'chip chip-ia'; c.textContent = tx.ai + (i + 1); chips.push(c); }
    $('#chips').replaceChildren(...chips);
    $('#iaRow').hidden = !isHost;
    if (isHost) { $('#iaCount').textContent = waitAiCount + ' IA'; $('#iaMinus').disabled = waitAiCount <= 0; $('#iaPlus').disabled = waitAiCount >= maxAi; }
    const total = present + waitAiCount;
    $('#startBtn').hidden = !isHost; $('#startBtn').disabled = total < 2;
    $('#whint').textContent = fmt(present > 1 ? tx.presN : tx.pres1, present) + (isHost ? (total < 2 ? tx.needMore : tx.canStart) : tx.hostStarts);
  }
  setInterval(() => { if (roomData && !$('#v-wait').hidden) showWait(); }, 5000);
  $('#waitPublic').addEventListener('change', async () => {
    if (!cur || !roomData || N.hostOf(roomData) !== N.F.uid) return;
    const isPub = $('#waitPublic').checked;
    roomData.public = isPub; syncPublic(roomData);
    try { await N.F.fb.updateRoom(N.gameIdOf(cur), { public: isPub }); } catch (e) { }
  });
  const aiStep = async (k) => {
    if (!cur || !roomData || N.hostOf(roomData) !== N.F.uid) return;
    const maxAi = Math.max(0, 8 - N.order(roomData).length), n = waitAiCount + k;
    if (n < 0 || n > maxAi) return;
    waitAiCount = n; showWait();
    try { await N.F.fb.updateRoom(N.gameIdOf(cur), { aiCount: waitAiCount }); } catch (e) { }
  };
  $('#iaPlus').onclick = () => aiStep(1);
  $('#iaMinus').onclick = () => aiStep(-1);
  $('#startBtn').onclick = async () => {
    if (busy || !cur) return; busy = true;
    try {
      const id = N.gameIdOf(cur), d = await N.F.fb.getRoom(id);
      if (!d || d.state !== 'waiting' || N.hostOf(d) !== N.F.uid) return;
      if (pubTimer) { clearInterval(pubTimer); pubTimer = null; }
      if (pubOn) { pubOn = false; await N.setPublic(cur, null); }
      const ps = N.order(d), max = d.maxPlayers || 8, keep = ps.filter(([u, p]) => u === N.F.uid || N.isPresent(p)).map((x) => x[0]).slice(0, max);
      const seats = keep.map((u) => ({ u, n: d.players[u].name || tx.player }));
      const aiCount = Math.min(Math.max(0, d.aiCount !== undefined ? d.aiCount : waitAiCount), max - seats.length);
      for (let i = 1; i <= aiCount; i++) seats.push({ u: '', n: tx.ai + i });
      if (seats.length < 2) return;
      const up = { mapId: '1', state: 'playing', leaderId: N.F.uid, seats };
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
    try { await navigator.clipboard.writeText(cur || ''); $('#copyBtn').textContent = tx.copied; } catch (e) { $('#copyBtn').textContent = tx.copyFail; }
    setTimeout(() => { $('#copyBtn').textContent = tx.copy; }, 2000);
  };
  addEventListener('beforeunload', () => { if (pubOn && cur && roomData && N.hostOf(roomData) === N.F.uid) N.setPublic(cur, null); });
  for (const b of document.querySelectorAll('[data-go]')) b.onclick = () => show(b.dataset.go);
  for (const b of document.querySelectorAll('[data-back]')) b.onclick = () => show('home');
  const ro = $('#rulesOverlay'), rc = () => ro.classList.remove('open');
  $('#rulesBtn').onclick = () => ro.classList.add('open'); $('#rulesClose').onclick = rc; ro.onclick = (e) => { if (e.target === ro) rc(); };
  addEventListener('keydown', (e) => { if (e.key === 'Escape') rc(); });
  $('#tot').textContent = best('1') + best('2') + best('3') + best('4') + best('5') + best('6') + best('7') + best('8') + best('9') + best('10') + tx.tot;
  show('home');
})();
(function () {
  const cv = document.getElementById('logo'), gl = cv && cv.getContext('webgl', { antialias: true });
  if (!gl) return;
  const b = { v: [], i: [], n: 0 }, F = (1 + Math.sqrt(5)) / 2, unit = (v) => { const l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; };
  const mix = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t], d2 = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  const V = []; for (const a of [-1, 1]) for (const c of [-F, F]) V.push([0, a, c], [a, c, 0], [c, 0, a]);
  const near = (i, j) => i !== j && d2(V[i], V[j]) < 2.1;
  function tri(p, q, r, col) {
    const S = 4, s0 = b.n, row = (i) => i * (i + 1) / 2;
    for (let i = 0; i <= S; i++) for (let j = 0; j <= i; j++) { const n = unit(mix(p, mix(q, r, i ? j / i : 0), i / S)); b.v.push(n[0], n[1], n[2], n[0], n[1], n[2], col[0], col[1], col[2], 4); b.n++; }
    for (let i = 0; i < S; i++) for (let j = 0; j <= i; j++) { const a = s0 + row(i) + j, c = s0 + row(i + 1) + j; b.i.push(a, c, c + 1); if (j < i) b.i.push(a, c + 1, a + 1); }
  }
  function panel(pts, col) {
    const m = [0, 1, 2].map((k) => pts.reduce((t, p) => t + p[k], 0) / pts.length), inner = pts.map((p) => mix(m, p, .93)), seam = [.2, .22, .25];
    pts.forEach((p, i) => { const j = (i + 1) % pts.length; tri(m, inner[i], inner[j], col); tri(inner[i], p, pts[j], seam); tri(inner[i], pts[j], inner[j], seam); });
  }
  for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++) if (near(i, j) && near(j, k) && near(i, k)) {
    const A = V[i], C = V[j], D = V[k]; panel([mix(A, C, 1 / 3), mix(A, C, 2 / 3), mix(C, D, 1 / 3), mix(C, D, 2 / 3), mix(D, A, 1 / 3), mix(D, A, 2 / 3)], [.95, .95, .93]);
  }
  V.forEach((a, i) => {
    const n = unit(a), pts = V.map((v, j) => near(i, j) ? mix(a, v, 1 / 3) : null).filter(Boolean), e = unit([0, 1, 2].map((k) => pts[0][k] - a[k]));
    const f = [n[1] * e[2] - n[2] * e[1], n[2] * e[0] - n[0] * e[2], n[0] * e[1] - n[1] * e[0]], ang = (p) => Math.atan2((p[0] - a[0]) * f[0] + (p[1] - a[1]) * f[1] + (p[2] - a[2]) * f[2], (p[0] - a[0]) * e[0] + (p[1] - a[1]) * e[1] + (p[2] - a[2]) * e[2]);
    panel(pts.sort((p, q) => ang(p) - ang(q)), [.04, .045, .06]);
  });
  const EYE = [0, 2.4, -8], P0 = [0, .11, 0], d = [0, P0[1] - EYE[1], P0[2] - EYE[2]], l = Math.hypot(d[1], d[2]), fy = d[1] / l, fz = d[2] / l;
  const pr = gl.createProgram();
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(pr, o); };
  sh(gl.VERTEX_SHADER, 'attribute vec3 p;attribute vec3 c;uniform vec2 f;varying vec3 n;varying vec3 k;void main(){n=p;k=c;gl_Position=vec4(-p.x*.98,(p.y*f.y-p.z*f.x)*.98,(p.y*f.x+p.z*f.y)*.5,1.);}');
  sh(gl.FRAGMENT_SHADER, 'precision mediump float;varying vec3 n;varying vec3 k;uniform vec3 e;void main(){vec3 m=normalize(n),v=normalize(e-m*.11),l=normalize(vec3(-.45,.75,-.5));float df=max(dot(m,l),0.),sp=max(dot(m,normalize(l+v)),0.),rm=pow(1.-max(dot(m,v),0.),3.);gl_FragColor=vec4(k*(mix(.4,.66,m.y*.5+.5)+.6*df)+vec3(.4)*pow(sp,48.)+vec3(.14,.22,.2)*rm,1.);}');
  gl.linkProgram(pr); gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(b.v), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(b.i), gl.STATIC_DRAW);
  [['p', 0], ['c', 24]].forEach(([name, off]) => { const at = gl.getAttribLocation(pr, name); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 3, gl.FLOAT, false, 40, off); });
  gl.uniform2f(gl.getUniformLocation(pr, 'f'), fy, fz); gl.uniform3f(gl.getUniformLocation(pr, 'e'), EYE[0] - P0[0], EYE[1] - P0[1], EYE[2] - P0[2]);
  const draw = () => { gl.enable(gl.DEPTH_TEST); gl.viewport(0, 0, cv.width, cv.height); gl.drawElements(gl.TRIANGLES, b.i.length, gl.UNSIGNED_SHORT, 0); };
  cv.addEventListener('webglcontextlost', (ev) => ev.preventDefault());
  draw(); addEventListener('pageshow', draw);
})();
