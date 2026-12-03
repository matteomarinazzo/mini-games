(function () {
  'use strict';
  const B = window.Bowling, P = B.physics, C = B.career, N = B.net, $ = (s) => document.getElementById(s), cfg = N.read() || N.defaults;
  if (cfg.mode !== 'ia' && cfg.mode !== 'multi') return;
  const online = cfg.mode === 'multi';
  if (online ? !N.validCode(cfg.roomCode) : cfg.resume) { location.replace('index.html'); return; }
  let map = B.maps[cfg.mapId] && (online || C.open(cfg.mapId)) ? B.maps[cfg.mapId] : B.maps.classic, lane = map.lane, LW = lane.width / 2 - P.R, rankMapId = map.id;
  cfg.mapId = map.id;
  const cv = $('gl'), stage = $('stage'), board = $('board'), NP = 4 + 7 * (map.id === 'cent' ? 100 : 10);
  const RQ = matchMedia('(orientation: portrait) and (max-width: 700px) and (pointer: coarse)'), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  let R = null; try { R = B.render.create(cv); } catch (e) { R = null; }
  if (!R) { document.body.innerHTML = '<p style="color:#f1ede0;padding:2em;font:16px sans-serif">WebGL indisponible sur cet appareil.</p>'; return; }
  R.load(lane);
  board.classList.add('vs');
  if (!online) N.write({ resume: true });

  let seats = [], me = 0, S = null, world = null, host = !online, room = null, unsub = null, hbT = null, back = false, hh = null;
  let simT = false, liveT = 0, liveK = 0, liveKr = -1, snaps = [], ai = null, endT = null, ended = false, nextT = 0, sent = -1, lastV = -1, profDirty = false;
  let cd = -3, cx = 0, bx = 0, rbx = 0, rbxTid = -1, rAim = null, aimT = 0, aimSentTid = -1, aimSent = 0, modal = null, tt = 0, act = null, tr = [], last = performance.now();
  const keys = {}, prof = {}, sum = (a) => a.reduce((x, y) => x + y, 0), A = (v) => Array.isArray(v) ? v : (v && typeof v === 'object' ? Object.values(v) : []);
  const upd = (u) => { if (!online) return Promise.resolve(); try { return Promise.resolve(N.F.fb.updateRoom(N.gameIdOf(cfg.roomCode), u)).catch(() => { }); } catch (e) { return Promise.resolve(); } };
  const q = (v, d) => +(+v || 0).toFixed(d);

  function setSeats(list) {
    let na = 0;
    seats = list.map((s) => { const a = !s.u; return { u: s.u || '', n: a ? (++na === 1 ? 'IA' : 'IA ' + na) : String(s.n || 'Joueur'), ai: a }; });
    me = online ? seats.findIndex((s) => s.u === N.F.uid) : 0;
  }
  const auto = (i) => {
    const s = seats[i]; if (s.ai) return true; if (!online) return false;
    const p = room && room.players && room.players[s.u]; return !(s.u === N.F.uid || (p && N.isPresent(p)));
  };
  const myTurn = () => !!S && S.ph === 'aim' && S.k === me && sent !== S.tid && !simT && !ended && !snaps.length;
  const canAim = () => myTurn() && !modal;

  const profOf = (i) => { const k = 'p' + i; if (!prof[k]) { prof[k] = B.ai.profile(); profDirty = true; } return prof[k]; };
  function saveProf() { if (online && host && profDirty) { profDirty = false; upd({ prof: JSON.parse(JSON.stringify(prof)) }); } }
  function loadProf(d) { if (!d.prof) return; for (const k of Object.keys(d.prof)) if (!prof[k] && d.prof[k] && d.prof[k].kind) prof[k] = d.prof[k]; }

  const pm = (a) => { const x = A(a); return Array.from({ length: 10 }, (_, i) => x[i] === undefined ? 1 : (+x[i] ? 1 : 0)); };
  function norm(r) {
    const n = seats.length;
    return {
      v: +r.v || 0, tid: +r.tid || 0, F: clamp(+r.F || 0, 0, 9), k: clamp(+r.k || 0, 0, n - 1), ph: r.ph === 'next' || r.ph === 'end' ? r.ph : 'aim',
      r: seats.map((_, i) => A(r.r && r.r[i]).map(Number)), m: pm(r.m), mn: pm(r.mn), bx: seats.map((_, i) => +(r.bx && r.bx[i]) || 0),
      ev: String(r.ev || ''),
    };
  }
  function pub() {
    S.v++; lastV = S.v; if (S.ev) toast(S.ev, 1700);
    const u = { st: S, state: S.ph === 'end' ? 'ended' : 'playing' };
    if (online) u.mapId = cfg.mapId;
    upd(u);
  }
  function buildWorld(mask) {
    world = P.createWorld(lane, N.clock); P.rack(world, mask || S.m); P.addBall(world, S.bx[S.k]);
    snaps = []; liveKr = -1; bx = S.bx[S.k]; rbx = bx; rbxTid = S.tid; ai = null;
  }
  function onState(r) {
    const s2 = norm(r); if (S && s2.v <= lastV) return;
    const old = S; lastV = s2.v; S = s2;
    if (S.ph !== 'end' && ended) { ended = false; endT = null; if (modal === 'mRank') closeModal(); }
    if (!old || old.tid !== S.tid) { buildWorld(S.ph === 'next' ? S.mn : S.m); sent = -1; }
    if (S.ph === 'end' && endT === null && !ended) endT = 1.8;
    if (S.ev) toast(S.ev, 1700);
    if (modal === 'mWait') closeModal();
    hud();
  }

  function enterAim(ev) {
    S.ph = 'aim'; S.tid++; S.ev = ev || ''; simT = false;
    buildWorld(); hud(); pub();
  }
  function hostInit() {
    seats.forEach((s, i) => { if (s.ai) profOf(i); }); saveProf();
    S = { v: S ? S.v + 1 : 0, tid: S ? S.tid + 1 : 0, F: 0, k: 0, ph: 'aim', r: seats.map(() => []), m: Array(10).fill(1), mn: Array(10).fill(1), bx: seats.map(() => 0), ev: '' };
    ended = false; endT = null; nextT = 0; sent = -1; cd = -3; if (modal === 'mWait') closeModal(); enterAim('');
  }
  function resumeHost() { simT = false; ai = null; if (S.ph === 'aim') enterAim(S.ev); else if (S.ph === 'next') nextT = 1.2; }

  function submit(i, x, ang, v, spin) {
    if (!host || !S || S.ph !== 'aim' || i !== S.k || simT || ended) return;
    x = clamp(+x || 0, -LW, LW); ang = clamp(+ang || 0, -.045, .045); v = clamp(+v || 0, 1.5, P.VMAX); spin = clamp(+spin || 0, -P.SMAX, P.SMAX);
    S.bx[i] = x; bx = x; world.ball.x = x; ai = null; simT = true; liveT = 0;
    P.throw(world, v, ang, spin); pubLive(); hud();
  }
  function simStep(dt) {
    P.step(world, dt);
    if ((liveT += dt) >= .08) { liveT = 0; pubLive(); }
    if (P.settled(world)) resolve();
  }
  function resolve() {
    pubLive(); simT = false;
    const t = S.k, b = world.ball, kn = P.knocked(world), sb = sum(S.m), nm = seats[t].n, prev = C.state(S.r[t], map.id);
    S.r[t].push(kn);
    S.mn = world.pins.map((p) => !p.out && !p.down && !p.gone ? 1 : 0);
    const s = C.state(S.r[t], map.id), cont = !s.over && s.f === S.F;
    S.ev = `${nm} : ` + (b.gut && !b.hit ? 'Gouttière : 0' : kn === sb ? (prev.fresh ? 'Strike !' : 'Spare !') : kn ? `${kn} quille${kn > 1 ? 's' : ''}` : 'Raté');
    S.ph = !cont && S.F === 9 && S.k === seats.length - 1 ? 'end' : 'next';
    nextT = 1.5; if (S.ph === 'end') endT = 1.8;
    hud(); pub();
  }
  function next() {
    const t = S.k, s = C.state(S.r[t], map.id);
    if (!s.over && s.f === S.F) { S.m = s.fresh ? Array(10).fill(1) : S.mn.slice(); enterAim(''); return; }
    S.m = Array(10).fill(1); S.k++;
    if (S.k >= seats.length) { S.k = 0; S.F++; }
    enterAim('');
  }

  function pubLive() {
    if (!online || !host || !S || !world || !world.ball) return;
    const b = world.ball, a = [q(b.x, 3), q(b.d, 3), q(b.y, 3), (b.gut ? 1 : 0) + (b.off ? 2 : 0) + (world.shake > 0 ? 4 : 0)];
    for (const p of world.pins) a.push(q(p.x, 3), q(p.d, 3), q(p.down || p.gone ? p.th : p.wb * Math.sin(p.wp), 3), q(p.fx, 2), q(p.fd, 2), p.out ? 3 : p.gone ? 2 : p.down ? 1 : 0, q(p.gt, 2));
    upd({ live: { tid: S.tid, k: ++liveK, b: a } });
  }
  function interp() {
    const rt = performance.now() - 120; while (snaps.length > 2 && snaps[1].t <= rt) snaps.shift();
    const a = snaps[0], b = snaps[1];
    if (!b || rt >= b.t) return (b || a).b;
    const f = clamp((rt - a.t) / (b.t - a.t), 0, 1), o = a.b.map((v, i) => v + (b.b[i] - v) * f), s = f < .5 ? a.b : b.b;
    o[3] = s[3];
    for (let j = 0; j < world.pins.length; j++) { const i = 4 + j * 7; o[i + 3] = s[i + 3]; o[i + 4] = s[i + 4]; o[i + 5] = s[i + 5]; }
    return o;
  }
  function view(o) {
    const bl = world.ball; bl.x = o[0]; bl.d = o[1]; bl.y = o[2]; bl.gut = (o[3] & 1) === 1; bl.off = (o[3] & 2) === 2; world.shake = (o[3] & 4) === 4 ? .35 : 0;
    world.pins.forEach((p, j) => {
      const i = 4 + j * 7, f = Math.round(o[i + 5]);
      p.x = o[i]; p.d = o[i + 1]; p.th = o[i + 2]; p.wb = o[i + 2]; p.wp = Math.PI / 2; p.fx = o[i + 3]; p.fd = o[i + 4]; p.gt = o[i + 6];
      p.out = f === 3; p.gone = f === 2; p.down = f === 1;
    });
  }

  function toast(x, ms = 1500) { const e = $('toast'); e.textContent = x; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), ms); }
  function hud() {
    if (!S) return;
    const t = S.k, s = C.state(S.r[t], map.id), pg = $('hProg'), sc = $('hTot');
    $('hHole').textContent = `${Math.min(S.F + 1, 10)}/10`; $('hStr').textContent = s.over ? '–' : s.b + 1;
    sc.textContent = seats[t].n; sc.previousElementSibling.textContent = 'Joue'; sc.parentNode.classList.remove('ok');
    board.classList.toggle('cent', map.id === 'cent');
    if (pg.childElementCount !== 10) pg.innerHTML = '<i></i>'.repeat(10);
    Array.prototype.forEach.call(pg.children, (e, j) => { e.className = S.ph === 'end' || j < S.F ? 'done' : j === S.F ? 'cur' : ''; });
    $('bRestart').hidden = online && !host;
    const ba = $('bRank'); ba.disabled = online && !host; ba.textContent = ba.disabled ? 'En attente de l’hôte' : (rankMapId !== cfg.mapId && B.maps[rankMapId] ? `Jouer sur ${B.maps[rankMapId].name}` : 'Rejouer');
    const row = (cls, a, b, c, d) => { const r = document.createElement('div'); r.className = cls; const dot = document.createElement('i'), nm = document.createElement('span'), e = document.createElement('em'), v = document.createElement('b'); nm.textContent = b; e.textContent = c; v.textContent = d; r.append(dot, nm, e, v); return r; };
    board.replaceChildren(row('hd', '', 'Joueur', 'Frame', 'Score'), ...seats.map((p, i) => {
      const fm = C.frames(S.r[i], map.id)[Math.min(S.F, 9)].m.filter((x) => x !== '').join(' ');
      return row((i === t && S.ph !== 'end' ? 'on' : '') + (i === me ? ' me' : '') + (S.ph !== 'end' && i < S.k ? ' dn' : ''), '', p.n, fm, C.score(S.r[i], map.id));
    }));
  }
  function openModal(id) { for (const m of document.querySelectorAll('.modal')) m.hidden = m.id !== id; modal = id; act = null; tr = []; keys.l = keys.r = false; }
  function closeModal() { for (const m of document.querySelectorAll('.modal')) m.hidden = true; modal = null; }
  function setMap(id) {
    cfg.mapId = id; rankMapId = id; map = B.maps[id]; lane = map.lane; LW = lane.width / 2 - P.R; R.load(lane); N.write({ mapId: id }); $('rMap').textContent = map.name;
  }
  function renderRankMaps() {
    const el = $('rankMaps'); if (!el) return;
    el.innerHTML = '';
    B.mapList.forEach((m) => {
      const b = document.createElement('button'), i = document.createElement('i'), n = document.createElement('b'), s = document.createElement('span'), ok = C.open(m.id);
      b.type = 'button'; b.className = 'rmap-btn' + (rankMapId === m.id ? ' on' : ''); b.disabled = !ok;
      i.textContent = ok ? m.icon || '🎳' : '🔒'; n.textContent = m.name; s.textContent = ok ? m.info || '' : `Il manque ${C.missing(m.id)} pts`; b.append(i, n, s);
      b.onclick = () => {
        if (!ok) return;
        rankMapId = m.id; renderRankMaps();
        const br = $('bRank');
        if (br && !br.disabled) br.textContent = rankMapId !== cfg.mapId ? `Jouer sur ${B.maps[rankMapId].name}` : 'Rejouer';
      };
      el.append(b);
    });
  }
  function showEnd() {
    if (ended) return; ended = true;
    const tot = seats.map((_, i) => C.score(S.r[i], map.id)), best = Math.max(...tot), win = seats.filter((_, i) => tot[i] === best).map((p) => p.n);
    const ord = seats.map((_, i) => i).sort((a, b) => tot[b] - tot[a] || a - b), rk = []; let r = 0, pv = null;
    ord.forEach((i, j) => { if (tot[i] !== pv) { r = j + 1; pv = tot[i]; } rk[i] = r; });
    const el = (tg, c, x) => { const e = document.createElement(tg); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; }, pt = (v) => `${v} pt${Math.abs(v) > 1 ? 's' : ''}`;
    $('rMap').textContent = map.name;
    const hr = el('tr'); ['Rang', 'Joueur', 'Score'].concat(Array.from({ length: 10 }, (_, j) => 'F' + (j + 1))).forEach((x, j) => hr.append(el('th', j < 3 ? 'k' + j : '', x)));
    $('rHead').replaceChildren(hr);
    $('rBody').replaceChildren(...ord.map((i) => {
      const tr2 = el('tr', i === me ? 'me' : ''), c0 = el('td', 'k0'), c1 = el('td', 'k1'), nm = el('div', 'nm'), fr = C.frames(S.r[i], map.id);
      c0.append(el('span', 'rk r' + Math.min(rk[i], 4), rk[i])); nm.append(el('span', 'nn', seats[i].n)); if (i === me && seats[i].n !== 'Toi') nm.append(el('span', 'tag', 'Toi')); c1.append(nm);
      tr2.append(c0, c1, el('td', 'k2', tot[i])); for (let j = 0; j < 10; j++) tr2.append(el('td', '', fr[j].t === null ? '–' : fr[j].t));
      return tr2;
    }));
    const mk = C.frames(S.r[me], map.id).flatMap((x) => x.m), x = mk.filter((m) => m === 'X').length, sp = mk.filter((m) => m === '/').length;
    const info = [[win.length > 1 ? 'Résultat' : 'Vainqueur', win.length > 1 ? 'Égalité' : win[0]], ['Ton score', pt(tot[me])], ['Écart avec le premier', tot[me] === best ? 'Premier' : `-${pt(best - tot[me])}`],
      ['Tes strikes · tes spares', `${x} strike${x > 1 ? 's' : ''}\n${sp} spare${sp > 1 ? 's' : ''}`]];
    $('rInfo').replaceChildren(...info.map(([l, v]) => { const d = el('div', 'ri'); d.append(el('small', '', l), el('b', '', v)); return d; }));
    const pick = $('rMapPick');
    if (pick) { pick.hidden = !host; if (host) { rankMapId = cfg.mapId; renderRankMaps(); } }
    hud(); openModal('mRank');
  }
  function bye(msg) {
    N.clearSavedRoom(); if (unsub) unsub(); unsub = null; clearInterval(hbT);
    $('wTitle').textContent = msg; $('wTxt').textContent = ''; openModal('mWait');
  }
  async function leave() {
    if (unsub) unsub(); unsub = null; clearInterval(hbT);
    if (online && N.F.uid) {
      const fin = !!S && S.ph === 'end';
      try { await Promise.race([N.leaveRoom(cfg.roomCode, !fin), new Promise((r) => setTimeout(r, 2500))]); } catch (e) { location.href = 'index.html'; return; }
      if (fin) N.clearSavedRoom();
    }
    location.href = 'index.html';
  }

  function aiStep(dt) {
    if (!ai) ai = { pl: B.ai.plan(lane, profOf(S.k), N.clock(), bx), w: map.id === 'cent' ? 0 : .7, z: 0 };
    if (map.id === 'cent' && ai.z === 0) ai.z = .35;
    const d = ai.pl.x - bx, stp = .6 * dt;
    ai.w -= dt;
    if (Math.abs(d) <= stp) { bx = ai.pl.x; ai.z += dt; } else bx += Math.sign(d) * stp;
    if (ai.w <= 0 && ai.z >= .35 && N.clock() >= ai.pl.at) { const pl = ai.pl; ai = null; submit(S.k, pl.x, pl.ang, pl.v, pl.spin); }
  }
  function update(dt) {
    if (host) {
      if (S.ph === 'aim') {
        if (simT) simStep(dt);
        else if (auto(S.k)) aiStep(dt);
        else ai = null;
      } else {
        P.step(world, dt);
        if (world.t < 16 && (liveT += dt) >= .08) { liveT = 0; pubLive(); }
        if (S.ph === 'next' && (nextT -= dt) <= 0) next();
      }
    }
    if (endT !== null && !ended) { endT -= dt; if (endT <= 0) showEnd(); }
    if (!host && snaps.length) view(interp());
    const aiming = S.ph === 'aim' && !simT && !snaps.length, mine = aiming && S.k === me && sent !== S.tid && !ended, ctl = mine || (aiming && host && auto(S.k));
    if (mine && !modal) bx = clamp(bx + ((keys.r ? 1 : 0) - (keys.l ? 1 : 0)) * .6 * dt, -LW, LW);
    if (online && ctl) {
      aimT += dt;
      if (aimT > .1 && (aimSentTid !== S.tid || Math.abs(bx - aimSent) > .002)) { aimT = 0; aimSentTid = S.tid; aimSent = bx; upd({ aim: { tid: S.tid, x: q(bx, 3) } }); }
    }
    const ry = rAim && rAim.tid === S.tid ? +rAim.x || 0 : S.bx[S.k];
    if (rbxTid !== S.tid) { rbx = ry; rbxTid = S.tid; } else rbx += (ry - rbx) * (1 - Math.exp(-16 * dt));
    if (aiming) world.ball.x = ctl ? bx : rbx;
  }
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (!S || !world) return;
    if (!R.lost && (online || !modal)) update(dt);
    if (map.id === 'cent' && S.ph === 'aim' && cd === -3) cd = -6;
    const far = map.id === 'cent' ? 19 : 14.2, b = world.ball, rolling = (host && simT) || snaps.length > 0, tg = S.ph !== 'aim' ? far : rolling ? clamp(b.d - 3.4, -3, far) : -3;
    cd += (tg - cd) * (1 - Math.exp(-(rolling && S.ph === 'aim' ? 3.5 : 2) * dt)); cx += (b.x - cx) * (1 - Math.exp(-5 * dt));
    R.top = $('hud').offsetHeight;
    R.frame({ ball: b, pins: world.pins, cd, cx, t: N.clock(), shake: world.shake || 0 });
  }

  function launch(v, ang, spin) {
    sent = S.tid;
    if (host) { submit(me, bx, ang, v, spin); return; }
    try { Promise.resolve(N.F.fb.updateRoom(N.gameIdOf(cfg.roomCode), { act: { tid: S.tid, seat: me, u: seats[me].u, x: q(bx, 3), ang: q(ang, 5), v: q(v, 3), spin: q(spin, 4) } })).catch(() => { sent = -1; }); } catch (e) { sent = -1; }
  }
  function shoot() {
    const m = tr.length, a = tr[0], z = tr[m - 1], dx = z[0] - a[0], dy = z[1] - a[1];
    if (m < 3 || Math.hypot(dx, dy) < 40 || dy > -20) { toast('Lance vers le haut'); return; }
    let j = m - 1, len = 0;
    while (j > 0 && z[2] - tr[j - 1][2] < 140) j--;
    for (let i = j; i < m - 1; i++) len += Math.hypot(tr[i + 1][0] - tr[i][0], tr[i + 1][1] - tr[i][1]);
    const u = len / Math.max(16, z[2] - tr[j][2]) * 1000 / Math.min(stage.clientWidth, stage.clientHeight), v = clamp(1.5 + 1.5 * u, 1.5, P.VMAX);
    const p = tr[m >> 1], d1 = [p[0] - a[0], p[1] - a[1]], d2 = [z[0] - p[0], z[1] - p[1]], dl = Math.atan2(d1[0] * d2[1] - d1[1] * d2[0], d1[0] * d2[0] + d1[1] * d2[1]);
    const sp = Math.sign(dl) * Math.max(0, Math.abs(dl) - .14);
    launch(v, clamp(Math.atan2(dx, -dy) * .1, -.045, .045), clamp(sp * v * .12, -P.SMAX, P.SMAX));
  }

  const pt = (e) => RQ.matches ? [e.clientY, innerWidth - e.clientX, e.timeStamp] : [e.clientX, e.clientY, e.timeStamp];
  cv.addEventListener('pointerdown', (e) => {
    if (act !== null || e.button > 0 || !canAim()) return;
    act = e.pointerId; tr = [pt(e)];
    try { cv.setPointerCapture(e.pointerId); } catch (x) { act = e.pointerId; }
    e.preventDefault();
  });
  cv.addEventListener('pointermove', (e) => { if (e.pointerId === act) tr.push(pt(e)); });
  const end = (e) => {
    if (e.pointerId !== act) return;
    act = null;
    if (e.type === 'pointerup' && canAim()) { tr.push(pt(e)); shoot(); }
    tr = [];
  };
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(ev, end);
  stage.addEventListener('contextmenu', (e) => e.preventDefault());
  for (const [id, key] of [['bL', 'l'], ['bR', 'r']]) {
    const b = $(id);
    b.addEventListener('pointerdown', (e) => { keys[key] = true; e.preventDefault(); });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, () => { keys[key] = false; });
  }
  const K = { arrowleft: 'l', a: 'l', q: 'l', arrowright: 'r', d: 'r' };
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const key = e.key.toLowerCase();
    if (key === 'escape') { if (modal === 'mPause' || modal === 'mRules') closeModal(); else if (!modal) openModal('mPause'); return; }
    if (K[key]) { keys[K[key]] = true; e.preventDefault(); }
  });
  addEventListener('keyup', (e) => { const a = K[e.key.toLowerCase()]; if (a) keys[a] = false; });
  addEventListener('blur', () => { keys.l = keys.r = false; });
  $('bPause').onclick = () => openModal('mPause'); $('bRules').onclick = () => openModal('mRules'); $('bRulesClose').onclick = closeModal; $('bResume').onclick = closeModal;
  $('bRestart').onclick = () => { if (host) { closeModal(); hostInit(); } };
  $('bMenu').onclick = $('bMenu2').onclick = $('bMenu3').onclick = $('bMenu4').onclick = leave;
  $('bRank').onclick = async () => {
    if (!host) return;
    if (rankMapId !== cfg.mapId && B.maps[rankMapId] && (online || C.open(rankMapId))) {
      setMap(rankMapId);
      if (online) await upd({ mapId: rankMapId });
    }
    closeModal(); hostInit();
  };
  const updateVP = () => { document.documentElement.style.setProperty('--vh', innerHeight + 'px'); document.documentElement.style.setProperty('--vw', innerWidth + 'px'); R.resize(); };
  updateVP(); addEventListener('resize', updateVP); addEventListener('orientationchange', updateVP);
  if (window.ResizeObserver) new ResizeObserver(() => R.resize()).observe(stage);

  function onRoom(d) {
    if (!d) return bye('La room a été fermée.');
    if (!d.players || !d.players[N.F.uid]) return bye('Tu as quitté la room.');
    room = d; rAim = d.aim || null; loadProf(d);
    if (d.mapId && d.mapId !== cfg.mapId && B.maps[d.mapId]) setMap(d.mapId);
    if (!seats.length) {
      const sl = A(d.seats); if (!sl.length) return;
      setSeats(sl); if (me < 0) return bye('Tu n’es pas dans cette partie.');
      $('wTitle').textContent = 'En attente de l’hôte…';
    }
    if (d.players[N.F.uid].away && !back) { back = true; upd({ [`players/${N.F.uid}/away`]: false, [`players/${N.F.uid}/lastSeen`]: N.ts() }); }
    if (!S && d.st) onState(d.st);
    const ih = N.hostOf(d) === N.F.uid;
    if (ih && !host) { host = true; if (S) resumeHost(); } else if (!ih && host) { host = false; simT = false; ai = null; }
    if (hh !== host) { hh = host; hud(); }
    if (host && !S) hostInit();
    if (!host && d.st) onState(d.st);
    const l = d.live;
    if (!host && S && l && l.tid === S.tid && l.k > liveKr) {
      const b = A(l.b).map(Number);
      if (b.length === NP && b.every(isFinite)) { liveKr = l.k; snaps.push({ t: performance.now(), b }); if (snaps.length > 40) snaps.shift(); }
    }
    const a = d.act;
    if (host && a && S && S.ph === 'aim' && !simT && a.tid === S.tid && a.seat === S.k && a.u === seats[S.k].u) submit(S.k, a.x, a.ang, a.v, a.spin);
  }

  if (online) {
    $('wTitle').textContent = 'Connexion…'; $('wTxt').textContent = ''; openModal('mWait');
    N.initFb().then((ok) => {
      if (!ok) return bye('Connexion impossible.');
      unsub = N.watch(cfg.roomCode, onRoom); N.beat(cfg.roomCode); hbT = setInterval(() => N.beat(cfg.roomCode), N.HB);
    }).catch(() => bye('Connexion impossible.'));
  } else {
    setSeats([{ u: 'moi', n: 'Toi' }].concat(Array.from({ length: cfg.aiCount }, () => ({ u: '', n: '' }))));
    hostInit();
  }
  requestAnimationFrame(frame);
})();
