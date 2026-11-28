// Orchestration de la partie : une map = trois boules lancées une à une depuis le même pas de tir, mesure, fin. La physique est dans core/physics.js, les données dans core/maps.js.
(function () {
  'use strict';
  const M = window.Petanque, P = M.physics, C = M.career, N = M.net, $ = (s) => document.getElementById(s);
  const cfg = N.read();
  if (!cfg || !M.maps[cfg.mapId]) { location.replace('index.html'); return; }
  if (cfg.mode !== 'solo') return;   // IA et room : js/versus.js
  if (!C.isUnlocked(cfg.mapId)) { location.replace('index.html'); return; }
  const map = M.maps[cfg.mapId], MI = C.idx(map.id), NXT = M.mapList[MI + 1], NB = 3, MINP = 8, DEG = Math.PI / 180, PMIN = 8 * DEG, PMAX = 50 * DEG, YMAX = 75 * DEG, cv = $('gl'), stage = $('stage');
  let R = null; try { R = M.render.create(cv); } catch (e) { R = null; }
  if (!R) { document.body.innerHTML = '<p style="color:#f6ecd6;padding:2em;font:16px sans-serif">WebGL indisponible sur cet appareil.</p>'; return; }
  const VMAX = P.vmaxFor(map);
  let run, world, ball = null, yaw = 0, pitch = 30 * DEG, st = 'intro', timer = 0, power = 0, act = null, gdrag = false, cdrag = false, cx = 0, cy = 0, modal = null, tt = 0, camK = 0, cam = 0, lines = [], labels = [], told = {};
  const keys = {}, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), f2 = (v) => C.fmt(v);

  const dists = () => run.balls.map((b) => b.out ? map.d : C.round2(Math.max(0, Math.hypot(b.x - run.jack.x, b.z - run.jack.z) - P.RB - P.RJ)));
  function hud() {
    const ds = dists(), pg = $('hProg'), av = ds.length ? C.avg(ds) : null, ok = !!run.res && run.res.beaten;
    $('hHole').textContent = `${Math.min(run.bi + 1, NB)}/${NB}`; $('hStr').textContent = `${MI + 1}/${M.mapList.length}`; $('hTot').textContent = av === null ? '—' : f2(av); $('hGoal').textContent = f2(map.thr);
    $('hTot').parentNode.classList.toggle('ok', ok);
    if (pg.childElementCount !== NB) pg.innerHTML = '<i></i>'.repeat(NB);
    Array.prototype.forEach.call(pg.children, (e, k) => { e.className = k < run.bi ? 'done' : k === run.bi ? 'cur' : ''; });
  }
  function toast(t, ms = 1500) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), ms); }
  function setPower(p) { power = p; $('gfill').style.clipPath = `inset(0 0 ${100 - p}% 0)`; $('gval').textContent = Math.round(p); }
  function clearLabels() { for (const l of labels) l.el.remove(); labels = []; lines = []; }
  function newRun() { const j = M.jackPos(map); run = { id: map.id, bi: 0, balls: [], jack: { x: j[0], z: j[1] }, yaw: 0, pitch: 30 * DEG, power: 0, shot: null, playing: true, d: null, res: null, done: false }; }
  function load() {
    world = P.createWorld(map); world.jack.x = run.jack.x; world.jack.z = run.jack.z;
    for (const b of run.balls) { const o = P.addBall(world, b.x, b.z); if (b.out) { o.out = true; o.y = -9; } }
    yaw = cam = run.yaw; pitch = run.pitch; ball = null; clearLabels(); setPower(0); hud();
  }
  function openModal(id) { for (const m of document.querySelectorAll('.modal')) m.hidden = m.id !== id; modal = id; act = null; gdrag = cdrag = false; setPower(0); }
  function closeModal() { for (const m of document.querySelectorAll('.modal')) m.hidden = true; modal = null; }

  function fire(p, again) {
    if (again) { yaw = cam = run.shot.yaw; pitch = run.shot.pitch; } else { run.shot = { yaw, pitch, p }; run.yaw = yaw; run.pitch = pitch; run.power = p; C.saveRun(run); }   // positions d’avant le lancer + le lancer : rejouable à l’identique
    ball = P.addBall(world, 0, P.Z0, P.Y0, false); P.hit(world, ball, yaw, pitch, VMAX * Math.sqrt(p / 100)); told = {}; st = 'roll'; hud();
  }
  function settle() {
    run.balls = world.balls.map((b) => ({ x: b.x, z: b.z, out: !!b.out })); run.jack = { x: world.jack.x, z: world.jack.z }; run.shot = null; run.bi++; ball = null;
    if (run.bi >= NB) finish(); else { st = 'aim'; C.saveRun(run); hud(); }
  }
  function finish() {
    run.d = dists(); run.res = C.finish(map.id, run.d); C.saveRun(run); hud(); startShow();   // record et déblocage écrits tout de suite
  }
  function startShow() {
    clearLabels(); st = 'show'; timer = 2.4;
    run.balls.forEach((b, i) => {
      if (b.out) return; lines.push({ x0: run.jack.x, z0: run.jack.z, x1: b.x, z1: b.z });
      const el = document.createElement('div'); el.className = 'dl'; el.textContent = `${i + 1} · ${f2(run.d[i])}`; stage.appendChild(el); labels.push({ el, x: (run.jack.x + b.x) / 2, z: (run.jack.z + b.z) / 2 });
    });
    const o = run.balls.map((b, i) => b.out ? i + 1 : 0).filter(Boolean); if (o.length) toast(`Boule ${o.join(' et ')} sortie : ${f2(map.d)}`, 2200);
  }
  function showEnd() {
    const d = run.d, r = run.res, g = $('eGoal'), bn = $('bNext'), nx = NXT;
    if (r.beaten) import('../../../js/utils/dailyChallenge.js').then(m => m.checkDailyChallenge({ gameId: 'petanque', wins: 1 })).catch(() => {});
    $('eTot').textContent = `Moyenne : ${f2(r.avg)}`;
    $('eSub').textContent = d.map((v, i) => `Boule ${i + 1} : ${f2(v)}${run.balls[i].out ? ' (hors terrain)' : ''}`).join('\n');
    g.className = 'goal ' + (r.beaten ? 'ok' : 'ko');
    if (r.beaten) g.textContent = nx ? `✔ Seuil ${f2(map.thr)} atteint : ${nx.name} est débloquée.` : `✔ Seuil ${f2(map.thr)} atteint : le parcours est terminé !`;
    else g.textContent = `✘ Seuil ${f2(map.thr)} : il faut une moyenne de ${f2(map.thr)} ou moins${nx ? ` pour débloquer ${nx.name}` : ' pour terminer le parcours'}.`;
    bn.hidden = !(nx && r.beaten); if (nx) { bn.textContent = `Map suivante : ${nx.name}`; bn.onclick = () => { N.write({ mapId: nx.id, resume: false }); location.reload(); }; }
    const bd = C.bestD(map.id); $('eBest').textContent = (r.record ? 'Nouveau record : ' : 'Record : ') + f2(r.best) + (bd && !r.record ? ` (${bd.map((v) => v.toFixed(2).replace('.', ',')).join(' · ')})` : '');
    openModal('mEnd');
  }
  function restart() { C.clearRun(); newRun(); load(); st = 'aim'; C.saveRun(run); closeModal(); }
  const canAim = () => st === 'aim' && !modal;

  function update(dt) {
    if (st === 'aim') {
      yaw = clamp(yaw + ((keys.l ? 1 : 0) - (keys.r ? 1 : 0)) * 1.5 * dt, -YMAX, YMAX); pitch = clamp(pitch + ((keys.u ? 1 : 0) - (keys.dn ? 1 : 0)) * .7 * dt, PMIN, PMAX);
    } else if (st === 'roll') {
      P.step(world, dt);
      if (ball.out && !told.b) { told.b = 1; toast('Boule sortie du terrain'); }
      if (world.jackBack && !told.j) { told.j = 1; toast('Cochonnet ramené au bord'); }
      if (P.settled(world) || world.t > P.MAX_T) { P.freeze(world); settle(); }
    } else if (st === 'show') {
      timer -= dt; if (timer <= 0) { st = 'end'; run.done = true; run.playing = false; C.saveRun(run); showEnd(); }
    }
    if (st === 'aim' || st === 'intro') cam += (yaw - cam) * (1 - Math.exp(-9 * dt));   // la caméra tourne avec la visée, la flèche reste au centre ; figée pendant le lancer
    camK += ((st === 'show' || st === 'end' ? 1 : 0) - camK) * (1 - Math.exp(-3.5 * dt));
  }
  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (!modal && !R.lost) update(dt);
    R.frame({
      cam, up: camK, yaw, pitch, arrow: st === 'aim' && !modal, hold: st === 'aim' || st === 'intro' ? Math.min(run.bi + 1, NB) : 0, jack: world.jack, lines,
      objs: world.objs.filter((o) => !o.out).map((o) => ({ kind: o.kind, x: o.x, y: o.y, z: o.z, r: o.r, i: world.balls.indexOf(o) })),
    });
    for (const l of labels) { const q = R.project(l.x, .08, l.z); l.el.style.left = q[0] + 'px'; l.el.style.top = q[1] + 'px'; }
  }

  // entrées : un seul pointeur actif. La vue règle direction et angle ; la jauge règle seulement la force.
  const G = $('gauge');
  const RQ = matchMedia('(orientation: portrait) and (max-width: 700px) and (pointer: coarse)');   // = règle de pivot de game.css
  const setP = (e) => { const r = G.getBoundingClientRect(), v = RQ.matches ? (r.right - e.clientX) / (r.width || 1) : (e.clientY - r.top) / (r.height || 1); setPower(Math.round(Math.max(0, Math.min(100, v * 100)))); };
  G.addEventListener('pointerdown', (e) => { if (act !== null || e.button > 0 || !canAim()) return; act = e.pointerId; gdrag = true; try { G.setPointerCapture(e.pointerId); } catch (x) { /* ok */ } setP(e); e.preventDefault(); });
  G.addEventListener('pointermove', (e) => { if (e.pointerId === act && gdrag) setP(e); });
  const gend = (e) => { if (e.pointerId !== act || !gdrag) return; gdrag = false; act = null; const p = power; setPower(0); if (e.type === 'pointerup' && p >= MINP && canAim()) fire(p); };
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
    if (K[k]) { keys[K[k]] = true; e.preventDefault(); }
  });
  addEventListener('keyup', (e) => { const a = K[e.key.toLowerCase()]; if (a) keys[a] = false; });
  addEventListener('blur', () => { keys.l = keys.r = keys.u = keys.dn = false; });
  $('bPause').onclick = () => openModal('mPause'); $('bRules').onclick = () => openModal('mRules'); $('bRulesClose').onclick = closeModal; $('bResume').onclick = closeModal;
  $('bStart').onclick = () => { closeModal(); st = 'aim'; };
  $('bRestart').onclick = restart; $('bAgain').onclick = restart; $('bMenu2').onclick = () => { location.href = 'index.html'; };
  $('bMenu').onclick = () => { location.href = 'index.html'; };   // la partie reste sauvegardée : « Reprendre » dans le menu
  const updateVP = () => { document.documentElement.style.setProperty('--vh', window.innerHeight + 'px'); document.documentElement.style.setProperty('--vw', window.innerWidth + 'px'); };
  updateVP(); addEventListener('resize', updateVP); addEventListener('orientationchange', updateVP);
  if (window.ResizeObserver) new ResizeObserver(() => R.resize()).observe(stage); addEventListener('resize', () => R.resize());

  const saved = C.loadRun(), resume = cfg.resume && saved && saved.id === map.id && saved.playing;
  R.load(map);
  if (cfg.resume && saved && saved.id === map.id && saved.done) { run = saved; load(); st = 'end'; camK = 1; startShow(); st = 'end'; showEnd(); }
  else if (resume) {
    run = saved; load();
    if (run.d) startShow(); else if (run.shot) fire(run.shot.p, true); else st = 'aim';
  } else { C.clearRun(); newRun(); load(); C.saveRun(run); openModal('mIntro'); }
  N.write({ resume: true });
  requestAnimationFrame(frame);
})();
