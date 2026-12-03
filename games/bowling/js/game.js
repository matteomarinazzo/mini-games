(function () {
  'use strict';
  const B = window.Bowling, P = B.physics, C = B.career, N = B.net, $ = (s) => document.getElementById(s), cfg = N.read() || N.defaults;
  if (cfg.mode !== 'solo') return;
  const map = B.maps[cfg.mapId] && C.open(cfg.mapId) ? B.maps[cfg.mapId] : B.maps.classic, lane = map.lane, LW = lane.width / 2 - P.R, cv = $('gl'), stage = $('stage'), board = $('board');
  const RQ = matchMedia('(orientation: portrait) and (max-width: 700px) and (pointer: coarse)'), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  let R = null; try { R = B.render.create(cv); } catch (e) { R = null; }
  if (!R) { document.body.innerHTML = '<p style="color:#f1ede0;padding:2em;font:16px sans-serif">WebGL indisponible sur cet appareil.</p>'; return; }
  R.load(lane);
  let run, world, st = 'aim', timer = 0, bx = 0, cd = -3, cx = 0, modal = null, tt = 0, act = null, tr = [], sb = 10, last = performance.now();
  const keys = {};

  function hud() {
    const s = C.state(run.r, map.id), fr = C.frames(run.r, map.id), pg = $('hProg');
    $('hHole').textContent = `${s.over ? 10 : s.f + 1}/10`; $('hStr').textContent = s.over ? '–' : s.b + 1; $('hGoal').textContent = map.id === 'cent' ? 3000 : 300; $('hTot').textContent = C.score(run.r, map.id);
    board.classList.toggle('cent', map.id === 'cent');
    board.innerHTML = fr.map((q, k) => `<div${!s.over && k === s.f ? ' class="on"' : ''}><span class="r">${(k === 9 ? [0, 1, 2] : [0, 1]).map((j) => `<i>${q.m[j] || ''}</i>`).join('')}</span><b>${q.t === null ? '' : q.t}</b></div>`).join('');
    if (pg.childElementCount !== 10) pg.innerHTML = '<i></i>'.repeat(10);
    Array.prototype.forEach.call(pg.children, (e, k) => { e.className = s.over || k < s.f ? 'done' : k === s.f ? 'cur' : ''; });
  }
  function toast(t, ms = 1500) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), ms); }
  function start(saved) {
    run = saved || { r: [], m: Array(map.id === 'cent' ? 100 : 10).fill(true), id: map.id };
    world = P.createWorld(lane, N.clock); P.rack(world, run.m); sb = run.m.filter(Boolean).length; P.addBall(world, bx); st = 'aim'; hud();
  }
  function openModal(id) { for (const m of document.querySelectorAll('.modal')) m.hidden = m.id !== id; modal = id; act = null; tr = []; keys.l = keys.r = false; }
  function closeModal() { for (const m of document.querySelectorAll('.modal')) m.hidden = true; modal = null; }
  function land() {
    const k = P.knocked(world), b = world.ball, prev = C.state(run.r, map.id);
    run.r.push(k);
    toast(b.gut && !b.hit ? 'Gouttière : 0' : k === sb ? (prev.fresh ? 'Strike !' : 'Spare !') : k ? `${k} quille${k > 1 ? 's' : ''}` : 'Raté');
    st = C.state(run.r, map.id).over ? 'fin' : 'pause'; timer = 1.5; hud();
  }
  function next() {
    P.sweep(world);
    if (C.state(run.r, map.id).fresh) P.rack(world);
    run.m = world.pins.map((p) => !p.out); sb = run.m.filter(Boolean).length; C.saveRun(run);
    P.addBall(world, bx); st = 'aim'; hud();
  }
  function finish() {
    const sc = C.score(run.r, map.id), r = C.finish(sc, map.id), mk = C.frames(run.r, map.id).flatMap((q) => q.m), x = mk.filter((m) => m === 'X').length, s = mk.filter((m) => m === '/').length;
    $('eTot').textContent = `Score : ${sc} pts`;
    $('eSub').textContent = `${x} strike${x > 1 ? 's' : ''} · ${s} spare${s > 1 ? 's' : ''}`;
    $('eBest').textContent = (r.record ? 'Nouveau record : ' : 'Meilleur score : ') + r.best + ' pts';
    const ix = B.mapList.findIndex((m) => m.id === map.id), nx = B.mapList[ix + 1], bn = $('bNext');
    bn.hidden = !(nx && C.open(nx.id));
    if (!bn.hidden) { bn.textContent = `Jouer ${nx.name}`; bn.onclick = () => { C.clearRun(); N.write({ mapId: nx.id, resume: false }); location.reload(); }; }
    st = 'end'; openModal('mEnd');
  }
  function restart() { C.clearRun(); start(null); closeModal(); }
  function shoot() {
    const n = tr.length, a = tr[0], z = tr[n - 1], dx = z[0] - a[0], dy = z[1] - a[1];
    if (n < 3 || Math.hypot(dx, dy) < 40 || dy > -20) { toast('Lance vers le haut'); return; }
    let j = n - 1, len = 0;
    while (j > 0 && z[2] - tr[j - 1][2] < 140) j--;
    for (let i = j; i < n - 1; i++) len += Math.hypot(tr[i + 1][0] - tr[i][0], tr[i + 1][1] - tr[i][1]);
    const u = len / Math.max(16, z[2] - tr[j][2]) * 1000 / Math.min(stage.clientWidth, stage.clientHeight), v = clamp(1.5 + 1.5 * u, 1.5, P.VMAX);
    const m = tr[n >> 1], d1 = [m[0] - a[0], m[1] - a[1]], d2 = [z[0] - m[0], z[1] - m[1]], dl = Math.atan2(d1[0] * d2[1] - d1[1] * d2[0], d1[0] * d2[0] + d1[1] * d2[1]);
    const sp = Math.sign(dl) * Math.max(0, Math.abs(dl) - .14);
    P.throw(world, v, clamp(Math.atan2(dx, -dy) * .1, -.045, .045), clamp(sp * v * .12, -P.SMAX, P.SMAX));
    st = 'roll';
  }
  function update(dt) {
    if (st === 'aim') { bx = clamp(bx + ((keys.r ? 1 : 0) - (keys.l ? 1 : 0)) * .6 * dt, -LW, LW); world.ball.x = bx; }
    else if (st === 'roll') { P.step(world, dt); if (P.settled(world)) land(); }
    else if (st === 'pause' || st === 'fin') { P.step(world, dt); timer -= dt; if (timer <= 0) { if (st === 'fin') finish(); else next(); } }
  }
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000), b = world.ball; last = now;
    if (!modal && !R.lost) update(dt);
    const far = map.id === 'cent' ? 19 : 14.2, tg = st === 'aim' ? -3 : st === 'roll' ? clamp(b.d - 3.4, -3, far) : far;
    cd += (tg - cd) * (1 - Math.exp(-(st === 'roll' ? 3.5 : 2) * dt)); cx += (b.x - cx) * (1 - Math.exp(-5 * dt));
    R.top = board.offsetTop + board.offsetHeight + 8;
    R.frame({ ball: b, pins: world.pins, cd, cx, t: N.clock(), shake: world.shake || 0 });
  }

  const pt = (e) => RQ.matches ? [e.clientY, innerWidth - e.clientX, e.timeStamp] : [e.clientX, e.clientY, e.timeStamp];
  cv.addEventListener('pointerdown', (e) => {
    if (act !== null || e.button > 0 || st !== 'aim' || modal) return;
    act = e.pointerId; tr = [pt(e)];
    try { cv.setPointerCapture(e.pointerId); } catch (x) { act = e.pointerId; }
    e.preventDefault();
  });
  cv.addEventListener('pointermove', (e) => { if (e.pointerId === act) tr.push(pt(e)); });
  const end = (e) => {
    if (e.pointerId !== act) return;
    act = null;
    if (e.type === 'pointerup' && st === 'aim' && !modal) { tr.push(pt(e)); shoot(); }
    tr = [];
  };
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(ev, end);
  stage.addEventListener('contextmenu', (e) => e.preventDefault());
  for (const [id, k] of [['bL', 'l'], ['bR', 'r']]) {
    const b = $(id);
    b.addEventListener('pointerdown', (e) => { keys[k] = true; e.preventDefault(); });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, () => { keys[k] = false; });
  }
  const K = { arrowleft: 'l', a: 'l', q: 'l', arrowright: 'r', d: 'r' };
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === 'escape') { if (modal === 'mPause' || modal === 'mRules') closeModal(); else if (!modal) openModal('mPause'); return; }
    if (K[k]) { keys[K[k]] = true; e.preventDefault(); }
  });
  addEventListener('keyup', (e) => { const a = K[e.key.toLowerCase()]; if (a) keys[a] = false; });
  addEventListener('blur', () => { keys.l = keys.r = false; });
  $('bPause').onclick = () => openModal('mPause'); $('bRules').onclick = () => openModal('mRules'); $('bRulesClose').onclick = closeModal; $('bResume').onclick = closeModal;
  $('bRestart').onclick = restart; $('bAgain').onclick = restart;
  $('bMenu').onclick = $('bMenu2').onclick = () => { C.clearRun(); location.href = 'index.html'; };
  const updateVP = () => { document.documentElement.style.setProperty('--vh', innerHeight + 'px'); document.documentElement.style.setProperty('--vw', innerWidth + 'px'); R.resize(); };
  updateVP(); addEventListener('resize', updateVP); addEventListener('orientationchange', updateVP);
  if (window.ResizeObserver) new ResizeObserver(() => R.resize()).observe(stage);

  const loaded = C.loadRun(), saved = loaded && loaded.id === map.id ? loaded : null;
  if (!(cfg.resume && saved)) C.clearRun();
  N.write({ resume: true });
  start(cfg.resume ? saved : null);
  requestAnimationFrame(frame);
})();
