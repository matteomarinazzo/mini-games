// Ordre de jeu : à chaque manche, les sièges se suivent dans l’ordre (boule 1, 2, 3) en partant du siège qui commence : le créateur à la manche 1, puis celui qui a marqué la manche précédente (sans point : même départ).
// Multijoueur : « ia » (tout en local, toi contre 1 à 3 IA) et « multi » (room Firebase, 2 à 8 sièges, humains + IA). Une manche : chacun lance trois boules, la boule la plus éloignée du cochonnet joue.
// Fin de manche : le plus proche marque un point par boule plus proche que la meilleure boule adverse. Trois manches, le plus de points gagne. Rien n’est écrit dans la carrière solo.
// Réseau : la physique est déterministe (pas fixe 1/240) → seul le lancer { n, seat, yaw, pitch, p } circule ; chacun le simule. À l’arrêt, l’hôte publie les positions (snap) : elles font foi (resynchronisation, reconnexion).
// L’hôte joue aussi les sièges IA et ceux des joueurs absents.
(function () {
  'use strict';
  const M = window.Petanque, P = M.physics, C = M.career, N = M.net, $ = (s) => document.getElementById(s), cfg = N.read(), MULTI = !!cfg && cfg.mode === 'multi';
  if (!cfg || (cfg.mode !== 'ia' && !MULTI) || !M.maps[cfg.mapId]) return;   // game.js renvoie au menu
  if (!MULTI && !C.isUnlocked(cfg.mapId)) { location.replace('index.html'); return; }
  if (!MULTI && cfg.resume) { location.replace('index.html'); return; }   // rafraîchir une partie IA renvoie au menu
  if (MULTI && !N.validCode(cfg.roomCode)) { location.replace('index.html'); return; }
  let map = M.maps[cfg.mapId], rankMapId = cfg.mapId;
  const NB = 3, MAN = 3, MINP = 8, DEG = Math.PI / 180, PMIN = 8 * DEG, PMAX = 50 * DEG, YMAX = 75 * DEG, cv = $('gl'), stage = $('stage'), G = $('gauge');
  let R = null; try { R = M.render.create(cv); } catch (e) { R = null; }
  if (!R) { document.body.innerHTML = '<p style="color:#f6ecd6;padding:2em;font:16px sans-serif">WebGL indisponible sur cet appareil.</p>'; return; }
  if (!MULTI) N.write({ resume: true });

  // 8 couleurs de boules (= siège) : blanc, terre cuite, bleu, or, vert, rose, violet, turquoise
  const COL = [[1, 1, 1], [1.5, .72, .55], [.7, .95, 1.5], [1.5, 1.25, .55], [.62, 1.35, .7], [1.5, .66, 1.1], [1, .72, 1.5], [.55, 1.35, 1.3]];
  const HEX = ['#e9edf2', '#e8895c', '#6fa3e8', '#ebbd57', '#6fce7e', '#e87fb8', '#a98ae8', '#5fd0c8'];
  let seats = [], n = 0, me = 0, uid = null, room = null, hb = null, unsub = null, leaving = false, pend = null, waitT = 0;
  const code = cfg.roomCode, rid = () => N.gameIdOf(code);
  if (!MULTI) { seats = [{ n: 'Toi', ai: false, u: '' }].concat(Array.from({ length: cfg.aiCount }, (_, i) => ({ n: 'IA ' + (i + 1), ai: true, u: '' }))); n = seats.length; }
  const arr = (v) => Array.isArray(v) ? v : v && typeof v === 'object' ? Object.keys(v).sort((a, b) => a - b).map((k) => v[k]) : [];
  const VM = {}, vmax = () => VM[map.id] || (VM[map.id] = P.vmaxFor(map));
  let S = null, world = null, own = [], ball = null, ph = 'aim', timer = 0, yaw = 0, pitch = 30 * DEG, cam = 0, camK = 0, power = 0, act = null, gdrag = false, cdrag = false, cx = 0, cy = 0, modal = null, tt = 0, aiT = null, aiPlan = null, lines = [], labels = [], told = {}, ended = false;
  const keys = {}, prof = [], profOf = (i) => prof[i] || (prof[i] = M.ai.profile()), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), sum = (a) => a.reduce((x, y) => x + y, 0), f2 = (v) => C.fmt(v), r2 = (v) => Math.round(v * 100) / 100, A = (i) => seats[i];

  // ── qui fait quoi ──
  const mine = (i) => MULTI ? seats[i].u === uid : i === 0;
  const presentU = (u) => u === uid || !!(room && room.players && room.players[u] && N.isPresent(room.players[u]));
  const isAuto = (i) => seats[i].ai || (MULTI && !presentU(seats[i].u));   // IA ou joueur absent : joué par l’hôte
  const hostNow = () => !MULTI || (!!room && N.hostOf(room) === uid);
  const send = (up) => { try { Promise.resolve(N.F.fb.updateRoom(rid(), up)).catch(() => { }); } catch (e) { /* ignore */ } };

  // ── mesures ──
  const dOf = (o) => o.out ? Infinity : Math.max(0, Math.hypot(o.x - world.jack.x, o.z - world.jack.z) - P.RB - P.RJ);
  const best = (i) => { let b = Infinity; world.balls.forEach((o, k) => { if (own[k] === i) b = Math.min(b, dOf(o)); }); return b; };
  const myTurn = () => !!S && ph === 'aim' && mine(S.turn) && !ended;
  const canAim = () => myTurn() && !modal;

  // ── affichage ──
  function toast(t, ms = 1500) { const e = $('toast'); e.style.top = 'auto'; e.style.bottom = '6%'; e.textContent = t; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), ms); }
  function setPower(p) { power = p; $('gfill').style.clipPath = `inset(0 0 ${100 - p}% 0)`; $('gval').textContent = Math.round(p); }
  function clearLabels() { for (const l of labels) l.el.remove(); labels = []; lines = []; }
  function hud() {
    if (!S) return;
    const pg = $('hProg'), sc = $('hTot'), th = NB - S.left[S.turn];
    $('hHole').previousElementSibling.textContent = 'Manche'; $('hHole').textContent = `${Math.min(S.m + 1, MAN)}/${MAN}`;
    $('hStr').previousElementSibling.textContent = 'Boule'; $('hStr').textContent = `${Math.max(1, Math.min(NB, ph === 'aim' ? th + 1 : th))}/${NB}`;
    sc.previousElementSibling.textContent = 'Joue'; sc.textContent = A(S.turn).n; sc.parentNode.classList.remove('ok');
    if (pg.childElementCount !== MAN) pg.innerHTML = '<i></i>'.repeat(MAN);
    Array.prototype.forEach.call(pg.children, (e, k) => { e.className = k < S.m || (ph === 'end') ? 'done' : k === S.m ? 'cur' : ''; });
    const row = (cls, c, nm, pips, d, pt) => { const r = document.createElement('div'); r.className = cls; const dot = document.createElement('i'); if (c) dot.style.background = c; const a = document.createElement('span'), p = document.createElement('small'), e = document.createElement('em'), t = document.createElement('b'); a.textContent = nm; p.textContent = pips; e.textContent = d; t.textContent = pt; r.append(dot, a, p, e, t); return r; };
    $('board').replaceChildren(row('hd', '', 'Joueur', 'Boules', 'Plus près', 'Pts'), ...seats.map((s, i) => { const b = best(i); return row(i === S.turn && ph !== 'end' ? 'on' : '', HEX[i], s.n, '●'.repeat(Math.max(0, S.left[i])) + '○'.repeat(Math.max(0, NB - S.left[i])), Number.isFinite(b) ? f2(b) : '—', sum(S.pts[i])); }));
  }
  function openModal(id) { for (const m of document.querySelectorAll('.modal')) m.hidden = m.id !== id; modal = id; act = null; gdrag = cdrag = false; setPower(0); }
  function closeModal() { for (const m of document.querySelectorAll('.modal')) m.hidden = true; modal = null; }

  // ── réseau ──
  function publishShot(s) { send({ shot: s }); }
  function publishSnap() {
    send({ snap: { n: S.n, m: S.m, left: S.left.slice(), last: S.last, own: own.slice(), j: [world.jack.x, world.jack.z], b: world.balls.map((o) => [o.x, o.z, o.out ? 1 : 0]), pts: S.pts.map((a) => a.slice()) } });
  }
  /** Reconstruit le monde et le score depuis un snap (positions de l’hôte = vérité). */
  function loadWorld(sn) {
    world = P.createWorld(map); const j = arr(sn.j); world.jack.x = +j[0]; world.jack.z = +j[1]; own = [];
    const ow = arr(sn.own); arr(sn.b).forEach((e, k) => { const q = arr(e), o = P.addBall(world, +q[0], +q[1]); if (+q[2]) { o.out = true; o.y = -9; } own.push(+ow[k]); });
    S.n = +sn.n || 0; S.m = +sn.m || 0; S.left = seats.map((_, i) => +arr(sn.left)[i]); S.last = +sn.last || 0;
    const pt = arr(sn.pts); S.pts = seats.map((_, i) => { const r = arr(pt[i]); return Array.from({ length: MAN }, (_, k) => +r[k] || 0); });
    S.start = startOf(S.m); ball = null; told = {}; clearLabels();
  }
  function onRoom(d) {
    if (leaving) return;
    if (!d || !d.players || !d.players[uid]) { N.clearSavedRoom(); leaving = true; location.replace('index.html'); return; }
    if (d.state === 'waiting') { leaving = true; location.replace('index.html'); return; }   // l’hôte a relancé la salle d’attente
    room = d; if (!S) return;
    const sh = d.shot; if (sh && +sh.n > S.n && (!pend || +sh.n > pend.n)) pend = { n: +sh.n, seat: +sh.seat, yaw: +sh.yaw, pitch: +sh.pitch, p: +sh.p };
    if (modal === 'mRank') setRankBtn();
  }
  async function toMenu() {
    if (MULTI && !leaving) { leaving = true; if (unsub) unsub(); clearInterval(hb); try { await N.leaveRoom(code, !ended); } catch (e) { console.error(e); } if (ended) N.clearSavedRoom(); }
    location.href = 'index.html';
  }

  // ── déroulement ──
  /** Siège qui commence la manche m : 0 à la première, puis le marqueur de la manche précédente (égalité : inchangé). */
  function startOf(m) { let s = 0; for (let k = 0; k < m; k++) { const w = S.pts.findIndex((r) => r[k] > 0); if (w >= 0) s = w; } return s; }
  function newManche(m) {
    world = P.createWorld(map); own = []; ball = null; clearLabels(); told = {}; aiT = null; aiPlan = null;
    S.m = m; S.left = seats.map(() => NB); S.start = startOf(m); S.turn = S.start; S.last = (S.turn + n - 1) % n; ph = 'aim'; setPower(0); hud(); announce(true);
  }
  function newGame() { S = { m: 0, turn: 0, last: 0, left: [], pts: seats.map(() => new Array(MAN).fill(0)), n: 0 }; ended = false; prof.length = 0; newManche(0); }
  function announce(first) {
    if (!S) return; const t = S.turn;
    if (mine(t) && (MULTI || first === false)) toast('À toi de jouer !', 1400); else if (isAuto(t) && first) toast(`${A(t).n} commence`, 1200);
  }
  /** Siège suivant : ordre fixe à partir du siège de départ, boule après boule (-1 = manche finie). Calculé depuis les boules restantes : identique chez tous. */
  function pickNext() { const left = sum(S.left); return left <= 0 ? -1 : (S.start + ((n * NB - left) % n)) % n; }
  function fire(yw, pt, pw, remote) {
    const seat = S.turn; ball = P.addBall(world, 0, P.Z0, P.Y0, false); own.push(seat); P.hit(world, ball, yw, pt, vmax() * Math.sqrt(pw / 100));
    S.left[seat]--; S.last = seat; S.n++; yaw = yw; pitch = pt; if (remote) { cam = yw; ry = yw; } told = {}; ph = 'roll'; aiT = null; aiPlan = null; setPower(0); hud();
    if (MULTI && !remote) publishShot({ n: S.n, seat, yaw: yw, pitch: pt, p: pw });
  }
  function afterThrow() {
    ball = null; const nx = pickNext();
    if (nx < 0) return endManche();
    S.turn = nx; ph = 'aim'; aiT = null; aiPlan = null; hud(); announce(false);
  }
  function endManche() {
    ph = 'show'; timer = 3.8; clearLabels();
    const bs = seats.map((_, i) => r2(best(i))), mn = Math.min(...bs), uniq = bs.filter((v) => v === mn).length === 1, w = bs.indexOf(mn); let pts = 0;
    if (Number.isFinite(mn) && uniq) { const opp = Math.min(...bs.filter((_, i) => i !== w)); world.balls.forEach((o, k) => { if (own[k] === w && !o.out && r2(dOf(o)) < opp) pts++; }); }
    S.pts.forEach((a, i) => { a[S.m] = i === w ? pts : 0; });
    seats.forEach((s, i) => {   // la meilleure boule de chaque joueur : trait + distance
      let bk = -1, bd = Infinity; world.balls.forEach((o, k) => { if (own[k] === i && !o.out) { const d = dOf(o); if (d < bd) { bd = d; bk = k; } } });
      if (bk < 0) return; const o = world.balls[bk], el = document.createElement('div'); el.className = 'dl'; el.style.borderColor = HEX[i]; el.textContent = `${s.n} · ${f2(bd)}`; stage.appendChild(el);
      lines.push({ x0: world.jack.x, z0: world.jack.z, x1: o.x, z1: o.z }); labels.push({ el, x: (world.jack.x + o.x) / 2, z: (world.jack.z + o.z) / 2 });
    });
    toast(pts ? `${A(w).n} marque ${pts} point${pts > 1 ? 's' : ''} !` : Number.isFinite(mn) ? 'Égalité : personne ne marque' : 'Aucune boule sur le terrain', 3200); hud();
  }
  function afterShow() {
    if (S.m + 1 < MAN) newManche(S.m + 1); else { ph = 'end'; hud(); showEnd(); }
  }

  // ── classement ──
  function showEnd() {
    ended = true;
    const tot = seats.map((_, i) => sum(S.pts[i])), top = Math.max(...tot), win = seats.filter((_, i) => tot[i] === top).map((s) => s.n);
    const ord = seats.map((_, i) => i).sort((a, b) => tot[b] - tot[a] || a - b), rk = []; let r = 0, pv = null;
    ord.forEach((i, k) => { if (tot[i] !== pv) { r = k + 1; pv = tot[i]; } rk[i] = r; });   // égalité : même rang, le suivant saute
    const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; }, pt = (v) => `${v} point${v > 1 ? 's' : ''}`;
    const hr = el('tr'); ['Rang', 'Joueur', 'Pts'].concat(Array.from({ length: MAN }, (_, k) => 'M' + (k + 1))).forEach((t, k) => hr.append(el('th', k < 3 ? 'k' + k : '', t)));
    $('rHead').replaceChildren(hr);
    $('rBody').replaceChildren(...ord.map((i) => {
      const tr = el('tr', mine(i) ? 'me' : ''), c0 = el('td', 'k0'), c1 = el('td', 'k1'), nm = el('div', 'nm'), dot = el('i'); dot.style.background = HEX[i];
      c0.append(el('span', 'rk r' + Math.min(rk[i], 4), rk[i])); nm.append(dot, el('span', 'nn', seats[i].n)); c1.append(nm);
      tr.append(c0, c1, el('td', 'k2', tot[i])); for (let k = 0; k < MAN; k++) tr.append(el('td', '', S.pts[i][k]));
      return tr;
    }));
    const my = S.pts[me], bm = my.indexOf(Math.max(...my));
    const info = [[win.length > 1 ? 'Résultat' : 'Vainqueur', win.length > 1 ? 'Égalité' : win[0]], ['Ton total', pt(tot[me])], ['Écart avec le premier', tot[me] === top ? 'Premier' : '−' + pt(top - tot[me])], ['Ta meilleure manche', `Manche ${bm + 1} · ${pt(my[bm])}`]];
    $('rInfo').replaceChildren(...info.map(([l, v]) => { const d = el('div', 'ri'); d.append(el('small', '', l), el('b', '', v)); return d; }));
    rankMapId = map.id; $('rMapPick').hidden = MULTI; if (!MULTI) renderRankMaps(); setRankBtn(); openModal('mRank');
  }
  function setRankBtn() {
    const b = $('bRank');
    if (MULTI) { const h = hostNow(); b.hidden = !h; b.textContent = 'Retour à la salle'; $('rMap').textContent = map.name + (h ? '' : ' · en attente de l’hôte'); return; }
    $('rMap').textContent = map.name; b.textContent = rankMapId !== map.id ? `Jouer sur ${M.maps[rankMapId].name}` : 'Rejouer';
  }
  function renderRankMaps() {
    const el = $('rankMaps'); el.innerHTML = '';
    M.mapList.forEach((m) => {
      const b = document.createElement('button'), open = C.status(m.id).open; b.type = 'button'; b.className = 'rmap-btn' + (rankMapId === m.id ? ' on' : '') + (open ? '' : ' lock');
      const i = document.createElement('i'), nm = document.createElement('b'), sm = document.createElement('span'); i.textContent = open ? m.icon : '🔒'; nm.textContent = m.name; sm.textContent = open ? `Seuil ${f2(m.thr)}` : 'Verrouillée'; b.append(i, nm, sm);
      if (open) b.onclick = () => { rankMapId = m.id; renderRankMaps(); setRankBtn(); }; else b.disabled = true;
      el.append(b);
    });
  }
  function replay() {
    if (rankMapId !== map.id && M.maps[rankMapId]) { map = M.maps[rankMapId]; cfg.mapId = map.id; N.write({ mapId: map.id }); R.load(map); }
    closeModal(); newGame();
  }
  /** Multi : l’hôte rouvre la salle d’attente, tout le monde y retourne (onRoom). */
  function resetRoom() { if (hostNow()) send({ state: 'waiting', seats: null, shot: null, snap: null }); }

  // ── boucle ──
  function update(dt) {
    if (MULTI && pend && ph === 'aim') {   // lancer reçu d’un autre client (ou rejoué après reconnexion)
      if (pend.n <= S.n) pend = null;
      else if (pend.n === S.n + 1 && pend.seat === S.turn) { const s = pend; pend = null; fire(s.yaw, s.pitch, s.p, true); }
    }
    if (ph === 'aim') {
      const t = S.turn, auto = isAuto(t);
      if (auto) {
        if (hostNow()) {
          if (aiT === null) { aiT = seats[t].ai ? .5 : 1.5; toast(`${A(t).n} ${seats[t].ai ? 'réfléchit…' : 'est absent : l’IA joue'}`, 900); }
          else if ((aiT -= dt) <= 0) { if (!aiPlan) { aiPlan = M.ai.plan(world, own, t, n, profOf(t), vmax()); aiT = .9; } else { const p = aiPlan; fire(p.yaw, p.pitch, p.power); } }   // visée visible .9 s, puis lancer
        }
      } else if (mine(t)) { yaw = clamp(yaw + ((keys.l ? 1 : 0) - (keys.r ? 1 : 0)) * 1.5 * dt, -YMAX, YMAX); pitch = clamp(pitch + ((keys.u ? 1 : 0) - (keys.dn ? 1 : 0)) * .7 * dt, PMIN, PMAX); }
      pushAim(dt); const ra = remoteAim();
      if (ra) { if (rk !== ra.k) { rk = ra.k; ry = ra.yaw; rp = ra.pitch; } const f = 1 - Math.exp(-14 * dt); ry += (ra.yaw - ry) * f; rp += (ra.pitch - rp) * f; }
      const ty = ra ? ry : auto ? (aiPlan ? aiPlan.yaw : cam) : mine(t) ? yaw : cam; cam += (ty - cam) * (1 - Math.exp(-9 * dt));   // la caméra tourne avec la visée ; figée pendant le lancer
    } else if (ph === 'roll') {
      P.step(world, dt);
      if (ball.out && !told.b) { told.b = 1; toast(`${A(S.last).n} : boule sortie du terrain`); }
      if (world.jackBack && !told.j) { told.j = 1; toast('Cochonnet ramené au bord'); }
      const done = P.settled(world) || world.t > P.MAX_T, sn = MULTI && room && room.snap;
      if (MULTI && !hostNow()) {
        if (sn && +sn.n === S.n) { P.freeze(world); loadWorld(sn); afterThrow(); }   // positions de l’hôte
        else if (done) { P.freeze(world); ph = 'wait'; waitT = 4; }
      } else if (done) { P.freeze(world); if (MULTI) publishSnap(); afterThrow(); }
    } else if (ph === 'wait') {   // fini chez moi : j’attends les positions de l’hôte (4 s max, sinon je continue avec les miennes)
      const sn = room && room.snap;
      if (hostNow()) { publishSnap(); afterThrow(); }
      else if (sn && +sn.n === S.n) { loadWorld(sn); afterThrow(); }
      else if ((waitT -= dt) <= 0) afterThrow();
    } else if (ph === 'show') { if ((timer -= dt) <= 0) afterShow(); }
    camK += ((ph === 'show' || ph === 'end' ? 1 : 0) - camK) * (1 - Math.exp(-3.5 * dt));
  }
  // visée des autres : le joueur (ou l’hôte pour une IA) publie sa visée ~8×/s ; les autres l’affichent lissée
  let aimSent = 0, aimKey = '', ry = 0, rp = 0, rk = '';
  function remoteAim() {
    if (!MULTI || !room || !room.aim || !S || ph !== 'aim') return null;
    const a = room.aim, t = S.turn; if (mine(t) || (isAuto(t) && hostNow()) || +a.k !== S.n + 1 || +a.seat !== t) return null;
    return { yaw: +a.yaw, pitch: +a.pitch, k: a.k + ':' + a.seat };
  }
  function pushAim(dt) {
    if (!MULTI || ph !== 'aim') return; aimSent -= dt; if (aimSent > 0) return;
    const t = S.turn, a = isAuto(t) ? (hostNow() ? aiPlan : null) : mine(t) ? { yaw, pitch } : null; if (!a) return;
    const key = (S.n + 1) + ':' + t + ':' + a.yaw.toFixed(3) + ':' + a.pitch.toFixed(3); if (key === aimKey) return;
    aimKey = key; aimSent = .12; send({ aim: { k: S.n + 1, seat: t, yaw: a.yaw, pitch: a.pitch } });
  }
  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (!S || !world) return;
    if ((!modal || MULTI) && !R.lost) update(dt);   // en room, la partie continue derrière une fenêtre
    G.hidden = !myTurn();
    const t = S.turn, auto = isAuto(t), objs = [];
    objs.push({ kind: 'j', x: world.jack.x, y: world.jack.y, z: world.jack.z, r: world.jack.r, i: 0 });
    world.balls.forEach((o, k) => { if (!o.out) objs.push({ kind: 'b', x: o.x, y: o.y, z: o.z, r: o.r, i: k, c: COL[own[k]] }); });
    const shown = auto && aiPlan, human = mine(t), ra = remoteAim();
    R.frame({
      cam, up: camK, yaw: ra ? ry : shown ? aiPlan.yaw : yaw, pitch: ra ? rp : shown ? aiPlan.pitch : pitch, arrow: ph === 'aim' && !modal && (human || !!shown || !!ra), hold: ph === 'aim' ? 1 : 0, hc: COL[t], jack: world.jack, lines, objs,
    });
    for (const l of labels) { const q = R.project(l.x, .08, l.z); l.el.style.left = q[0] + 'px'; l.el.style.top = q[1] + 'px'; }
  }

  // ── entrées : un seul pointeur actif. La vue règle direction et angle ; la jauge règle seulement la force ──
  const RQ = matchMedia('(orientation: portrait) and (max-width: 700px) and (pointer: coarse)');   // = règle de pivot de game.css
  const setP = (e) => { const r = G.getBoundingClientRect(), v = RQ.matches ? (r.right - e.clientX) / (r.width || 1) : (e.clientY - r.top) / (r.height || 1); setPower(Math.round(Math.max(0, Math.min(100, v * 100)))); };
  G.addEventListener('pointerdown', (e) => { if (act !== null || e.button > 0 || !canAim()) return; act = e.pointerId; gdrag = true; try { G.setPointerCapture(e.pointerId); } catch (x) { /* ok */ } setP(e); e.preventDefault(); });
  G.addEventListener('pointermove', (e) => { if (e.pointerId === act && gdrag) setP(e); });
  const gend = (e) => { if (e.pointerId !== act || !gdrag) return; gdrag = false; act = null; const p = power; setPower(0); if (e.type === 'pointerup' && p >= MINP && canAim()) fire(yaw, pitch, p); };
  G.addEventListener('pointerup', gend); G.addEventListener('pointercancel', gend); G.addEventListener('lostpointercapture', gend);
  cv.addEventListener('pointerdown', (e) => { if (act !== null || e.button > 0) return; act = e.pointerId; cdrag = true; cx = RQ.matches ? e.clientY : e.clientX; cy = RQ.matches ? -e.clientX : e.clientY; try { cv.setPointerCapture(e.pointerId); } catch (x) { /* ok */ } e.preventDefault(); });
  cv.addEventListener('pointermove', (e) => {
    if (e.pointerId !== act || !cdrag) return;
    const nx = RQ.matches ? e.clientY : e.clientX, ny = RQ.matches ? -e.clientX : e.clientY, dx = nx - cx, dy = ny - cy; cx = nx; cy = ny;
    if (canAim()) { yaw = clamp(yaw - dx * .005, -YMAX, YMAX); pitch = clamp(pitch - dy * .003, PMIN, PMAX); toast(`Angle ${Math.round(pitch / DEG)}°`, 700); }   // haut = angle plus haut
  });
  const cend = (e) => { if (e.pointerId === act && cdrag) { act = null; cdrag = false; } };
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(ev, cend);
  stage.addEventListener('contextmenu', (e) => e.preventDefault());
  const K = { arrowleft: 'l', a: 'l', q: 'l', arrowright: 'r', d: 'r', arrowup: 'u', w: 'u', z: 'u', arrowdown: 'dn', s: 'dn' };
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase();
    if (k === 'escape') { if (modal === 'mPause' || modal === 'mRules') closeModal(); else if (!modal) openModal('mPause'); return; }
    if (K[k] && !modal) { keys[K[k]] = true; e.preventDefault(); }
  });
  addEventListener('keyup', (e) => { const a = K[e.key.toLowerCase()]; if (a) keys[a] = false; });
  addEventListener('blur', () => { keys.l = keys.r = keys.u = keys.dn = false; });
  $('bPause').onclick = () => openModal('mPause'); $('bRules').onclick = () => openModal('mRules'); $('bRulesClose').onclick = closeModal; $('bResume').onclick = closeModal;
  $('bRestart').hidden = MULTI;   // en room : pas de « Recommencer », seulement Reprendre et Menu
  $('bRestart').onclick = () => { closeModal(); newGame(); }; $('bRank').onclick = MULTI ? resetRoom : replay;
  $('bMenu').onclick = $('bMenu4').onclick = toMenu;
  const updateVP = () => { document.documentElement.style.setProperty('--vh', window.innerHeight + 'px'); document.documentElement.style.setProperty('--vw', window.innerWidth + 'px'); };
  updateVP(); addEventListener('resize', updateVP); addEventListener('orientationchange', updateVP);
  if (window.ResizeObserver) new ResizeObserver(() => R.resize()).observe(stage); addEventListener('resize', () => R.resize());
  requestAnimationFrame(frame);

  // ── démarrage ──
  async function boot() {
    const back = () => { N.clearSavedRoom(); location.replace('index.html'); };
    if (!(await N.initFb())) return back();
    uid = N.F.uid; let d = null; try { d = await N.F.fb.getRoom(rid()); } catch (e) { /* ignore */ }
    if (!d || !d.players || !d.players[uid] || d.state !== 'playing' || !arr(d.seats).length) return back();
    seats = arr(d.seats).map((s) => ({ n: s.n || 'Joueur', u: s.u || '', ai: !s.u })); n = seats.length; me = seats.findIndex((s) => s.u === uid); if (me < 0) return back();
    room = d; map = M.maps[d.mapId] || map; rankMapId = map.id;
    send({ [`players/${uid}/away`]: false, [`players/${uid}/lastSeen`]: N.ts() }); N.saveRoom(code);
    clearInterval(hb); hb = setInterval(() => N.beat(code), N.HB);
    R.load(map); S = { m: 0, turn: 0, last: 0, left: [], pts: seats.map(() => new Array(MAN).fill(0)), n: 0 };
    const sn = d.snap;
    if (sn && arr(sn.b).length) { loadWorld(sn); ph = 'aim'; afterThrow(); } else newManche(0);   // reconnexion : on repart des positions publiées
    cam = yaw; const sh = d.shot; if (sh && +sh.n > S.n) pend = { n: +sh.n, seat: +sh.seat, yaw: +sh.yaw, pitch: +sh.pitch, p: +sh.p };   // lancer en cours : rejoué
    unsub = N.watch(code, onRoom);
  }
  if (MULTI) boot(); else { R.load(map); newGame(); cam = yaw; }
})();
