(function () {
  'use strict';
  const M = window.Archery, $ = (s) => document.getElementById(s), P = M.phys, A = M.maps, SC = M.scene, K = M.render.kit, N = M.net, { chain, tr, rx, ry, rz, sc, ap } = K;
  const cv = $('gl'), stage = $('stage');
  let RD = null; try { RD = M.render.create(cv); } catch (e) { console.error(e); RD = null; }
  if (!RD) { document.body.innerHTML = '<p style="color:#f3ead6;padding:2em;font:16px sans-serif">WebGL indisponible sur cet appareil.</p>'; return; }
  const NV = 3, NA = 5, TB = 3, DRAW = 1.25, MINW = .16, VTH = .75, BS = .82, LENV = 1.05, clamp = P.clamp, lerp = (a, b, t) => a + (b - a) * t, sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const mk = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };

  // ── Configuration : session de l'onglet, sinon dernier choix sauvegardé ──
  const store = () => M.store.read(), DB = store();
  let SS = null; try { SS = JSON.parse(sessionStorage.getItem('archery')); } catch (e) { SS = null; }
  if (!SS || typeof SS !== 'object') SS = { mode: DB.mode, ai: DB.ai, map: DB.map };
  const ON = SS.mode === 'multi';
  let run = !ON && DB.run && typeof DB.run === 'object' && DB.run.v === 1 ? DB.run : null;
  const IA = ON || (run ? run.ia === true : SS.mode === 'ia'), NAI = clamp(Math.round(run ? run.n - 1 : +SS.ai) || 1, 1, 3);
  const myName = M.name.get();
  const players = [{ name: myName && myName !== 'Joueur' ? myName : 'Toi', ai: false }].concat(IA ? Array.from({ length: NAI }, (x, i) => ({ name: 'IA ' + (i + 1), ai: true })) : []);
  const DYE = [[.95, .78, .3], [.82, .22, .16], [.2, .46, .85], [.22, .66, .3], [.95, .5, .12], [.56, .34, .85], [.92, .4, .6], [.2, .72, .76]], PC = ['#f0cd62', '#d9533f', '#5b93dd', '#56b867', '#f09440', '#a77be0', '#ee86ab', '#4dc4cf'];
  let cfg = ON ? N.read() : null; if (ON && !(cfg && N.validCode(cfg.roomCode)) && N.validCode(DB.room)) cfg = { roomCode: DB.room };
  if (ON && !(cfg && N.validCode(cfg.roomCode))) { location.replace('index.html'); return; }
  let MAP = '1', E = null, best = 0, clk = 0, pick = null, wd = [0, 0], soundOn = DB.sound !== false;
  const now = () => ON ? N.serverNow() / 1000 : clk;
  let me = 0, host = !ON, room = null, unsub = null, hbT = null, back = false, game = 0, gid = '', seq = 0, seen = 0, pend = null, shot = null, shotId = '', mine = '', aimT = 0, live = true, linked = false, gone = false;
  if (ON) players.length = 0;
  const TARGET = 'target';

  // ── Partie ──
  let arrows = [], res = [], st = 'aim', timer = 0, cur = 0, rnd = 0, tie = null, end = null, PL = [], modal = null, tt = 0, act = null, gs = null, plan = null, aiT = .7;
  const list = () => tie || players.map((x, i) => i), total = (p) => p.rd.slice(0, NV).reduce((s, r) => s + (r ? r.t : 0), 0), sumOf = (r) => r.reduce((a, b) => a + b, 0);
  const tid = () => `${game}.${rnd}.${cur}.${arrows.length}`;
  const canShoot = () => live && st === 'aim' && !modal && after > .5 && arrows.length < NA && !!players[cur] && !players[cur].ai && (!ON || (cur === me && mine !== tid()));
  const turnText = () => (tie ? 'Départage · ' : '') + (cur === me ? 'À ton tour' : `Au tour de ${players[cur].name}`);
  const upd = (u) => { if (gone) return Promise.resolve(); try { return Promise.resolve(N.F.fb.updateRoom(N.gameIdOf(cfg.roomCode), u)).then((ok) => { if (ok === false) mine = ''; }).catch(() => { mine = ''; }); } catch (e) { mine = ''; } };
  const member = (i) => room && room.players && room.players[players[i].u];
  const auto = (i) => players[i].ai || (ON && i !== me && !(member(i) && N.isPresent(member(i))));

  // ── Sons (Web Audio, coupés par le réglage du jeu ou celui du site) ──
  const SFX = (() => {
    let c = null, nb = null, out = null, pull = null, amb = null; const ok = () => { let s = true; try { s = localStorage.getItem('mg_sound') !== 'false'; } catch (e) { } return soundOn && s; };
    function ctx() {
      if (!c) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; c = new C(); out = c.createGain(); out.gain.value = .8; out.connect(c.destination); nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      if (c.state !== 'running') c.resume().catch(() => { }); return c;
    }
    const env = (g, t, a, v, d) => { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); };
    function noise(t, f0, f1, q, v, a, d, type = 'bandpass') { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = nb; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + a + d); env(g, t, a, v, d); s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + a + d + .05); }
    function tone(t, f0, f1, v, a, d, type = 'sine') { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + a + d); env(g, t, a, v, d); o.connect(g); g.connect(out); o.start(t); o.stop(t + a + d + .05); }
    const stop = () => { if (pull) { const p = pull; pull = null; try { p.g.gain.cancelScheduledValues(c.currentTime); p.g.gain.setTargetAtTime(.0001, c.currentTime, .02); p.s.stop(c.currentTime + .15); } catch (e) { } } };
    return {
      ok, stop,
      draw() { if (!ok() || !ctx()) return; stop(); const t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = nb; s.loop = true; s.playbackRate.value = .35; f.type = 'bandpass'; f.Q.value = 7; f.frequency.setValueAtTime(240, t); f.frequency.linearRampToValueAtTime(760, t + DRAW); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.16, t + .2); g.gain.linearRampToValueAtTime(.28, t + DRAW * .9); g.gain.linearRampToValueAtTime(.025, t + DRAW + .25); s.connect(f); f.connect(g); g.connect(out); s.start(t); pull = { s, g }; },
      full() { if (!ok() || !ctx()) return; const t = c.currentTime; tone(t, 190, 150, .07, .008, .09, 'triangle'); noise(t, 1500, 900, 9, .12, .004, .06); },
      creak() { if (!ok() || !ctx()) return; noise(c.currentTime, 420 + Math.random() * 200, 360, 14, .12, .02, .12); },
      release(w) { stop(); if (!ok() || !ctx()) return; const t = c.currentTime, v = .25 + .3 * w; tone(t, 240, 92, v, .003, .2, 'triangle'); tone(t, 118, 74, v * .7, .004, .32); noise(t, 2600, 700, 1.2, v * .7, .002, .07); noise(t + .02, 1500, 480, 2.4, .12 * w, .05, .42); },
      hit(on) { if (!ok() || !ctx()) return; const t = c.currentTime; if (on === TARGET || on === 'part') { tone(t, 165, 62, .6, .002, .16); noise(t, 900, 240, .9, .5, .002, .1, 'lowpass'); noise(t + .015, 3200, 1900, 6, .05, .004, .16); } else if (on === 'disc') { [523, 1290, 2210].forEach((f, i) => tone(t, f, f * .985, .2 / (i + 1), .002, .7 - i * .15, 'triangle')); noise(t, 4200, 2600, 3, .2, .001, .05); } else if (on === 'water') { noise(t, 900, 260, 1.1, .4, .006, .3); noise(t + .05, 2600, 900, 1.6, .14, .02, .4); tone(t + .03, 520, 180, .1, .01, .16); } else if (on === 'solid') { tone(t, 300, 120, .35, .002, .1, 'triangle'); noise(t, 2200, 600, 1.5, .35, .002, .08); } else if (on === 'ground') noise(t, 520, 130, .8, .42, .003, .15, 'lowpass'); },
      score(p) { if (!ok() || !ctx()) return; const t = c.currentTime + .16; if (!p) { tone(t, 196, 147, .12, .02, .3, 'triangle'); return; } const n = p >= 9 ? [659, 880, p === 10 ? 1319 : 1047] : p >= 7 ? [587, 784] : [494]; n.forEach((f, i) => { tone(t + i * .085, f, f, .13, .008, .34, 'triangle'); tone(t + i * .085, f * 2, f * 2, .035, .006, .22); }); },
      end(win) { if (!ok() || !ctx()) return; (win ? [523, 659, 784, 1047] : [523, 494, 440]).forEach((f, i) => tone(c.currentTime + i * .13, f, f, .13, .01, .5, 'triangle')); },
      unlock() { if (ok()) ctx(); }, on(v) { soundOn = v; if (v) try { localStorage.setItem('mg_sound', 'true'); } catch (e) { } },
      sleep(h) { if (c) { if (h) c.suspend(); else c.resume(); } },
      ambient() { if (!ok()) { if (amb) { amb.s.stop(); amb = null; } return; } if (amb || !ctx()) return; const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain(); s.buffer = nb; s.loop = true; s.playbackRate.value = .6; f.type = 'lowpass'; f.frequency.value = 330; g.gain.value = .035; l.frequency.value = .13; lg.gain.value = .018; l.connect(lg); lg.connect(g.gain); l.start(); s.connect(f); f.connect(g); g.connect(out); s.start(); amb = { s }; },
    };
  })();

  // ── HUD ──
  const num = (x) => x.toFixed(1).replace('.', ',');
  function hud() {
    const pl = PL[cur]; if (!pl) return; const sl = $('hSlots').children, pg = $('hProg'), nb = Math.max(NV, rnd + 1);
    $('hMap').textContent = A.def(MAP).name; $('hRnd').textContent = rnd < NV ? `${rnd + 1}/${NV}` : `+${rnd - NV + 1}`;
    $('hLeft').textContent = `Flèches · ${NA - arrows.length}`;
    for (let k = 0; k < NA; k++) { sl[k].textContent = res[k] !== undefined ? res[k] : ''; sl[k].className = res[k] !== undefined ? 'done p' + res[k] : k === res.length && st !== 'end' ? 'cur' : ''; }
    $('hRt').textContent = sumOf(res); $('hTot').textContent = pl.total;
    if (IA) $('hTot').previousElementSibling.textContent = cur === me ? 'Total' : players[cur].name; else $('hBest').textContent = Math.max(best, 0);
    const s = Math.hypot(wd[0], wd[1]); $('hWs').textContent = num(s); $('hWd').style.transform = `rotate(${Math.atan2(wd[1], wd[0])}rad)`; $('hWd').parentElement.title = num(s) + ' m/s';
    if (pg.childElementCount !== nb) pg.innerHTML = '<i></i>'.repeat(nb);
    Array.prototype.forEach.call(pg.children, (e, k) => { e.className = st === 'end' || k < rnd ? 'done' : k === rnd ? 'cur' : ''; }); board();
  }
  function board() {
    const el = $('board'); if (!IA) return; const l = list(), at = l.indexOf(cur), hd = mk('div', 'hd'); hd.append(mk('i'), mk('span', '', 'Joueur'), mk('em', '', 'Fl.'), mk('b', '', 'Total'));
    el.replaceChildren(hd, ...players.map((p, k) => {
      const i0 = l.indexOf(k), done = st === 'end' || i0 < at, r = mk('div', st !== 'end' && k === cur ? 'on' : done ? 'dn' : ''), i = mk('i'); i.style.background = PC[k % 8];
      r.append(i, mk('span', '', p.name), mk('em', '', st !== 'end' && k === cur ? `${arrows.length}/${NA}` : i0 < 0 ? '–' : done ? `${NA}/${NA}` : '–'), mk('b', '', PL[k].total)); return r;
    }));
  }
  function toast(t, ms = 1500) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), ms); }
  const chip = (p) => mk('i', 'pt p' + p, p), chips = (r) => { const c = mk('span', 'chips'); c.append(...r.map(chip)); return c; };
  function popup(a) {
    const e = $('pts'), w = world(a), on = a.on === TARGET, q = project(on ? centre() : w), r = on ? .86 / (Math.abs(w[2]) * CAM.th) * stage.clientHeight / 2 : 14; e.replaceChildren(chip(a.pts), document.createTextNode(a.pts === 10 ? 'Plein centre !' : ['Manqué', 'Blanc', 'Noir', 'Bleu', 'Rouge', 'Or'][Math.ceil(a.pts / 2)]));
    e.style.transform = `translate(${clamp(q[0] - r - 12 - e.offsetWidth, 8, stage.clientWidth - 130)}px, ${clamp(q[1] - 40, 64, stage.clientHeight - 60)}px)`; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on');
  }
  function openModal(id) { for (const m of document.querySelectorAll('.modal')) m.hidden = m.id !== id; modal = id; cancel(); }
  function closeModal() { for (const m of document.querySelectorAll('.modal')) m.hidden = true; modal = null; }

  // ── Sauvegarde : locale (clé archery), ou état de la room écrit par l'hôte ──
  const r4 = (v) => v.map((x) => Math.round(x * 1e4) / 1e4);
  const snap = () => ({ v: 1, map: MAP, ia: IA, n: players.length, id: gid, rnd, cur, tie, wd, PL, res, ar: arrows.filter((a) => a.s !== 'fly').map((a) => ({ p: r4(a.p), d: r4(a.d || [0, 0, -1]), on: a.on, pts: a.pts, m: a.m || 0 })), g: game, k: seq, clk: Math.round(clk * 1e3) / 1e3, end: st === 'end' });
  function saveRun(fly) {
    if (ON) {
      if (!host) return; const r = room && room.st ? JSON.parse(room.st) : null;   // un autre hôte a déjà écrit plus loin : on ne l'écrase pas
      if (r && r.k > seq && r.g >= game) { host = false; pend = room.st; return; }
      seq++; seen = seq; upd({ st: JSON.stringify(snap()), state: st === 'end' ? 'ended' : 'playing' }); return;
    }
    M.store.patch({ run: st === 'end' ? null : Object.assign(snap(), fly ? { shot: fly } : null) });
  }
  const okR = (r) => Array.isArray(r) && r.length <= NA && r.every((x) => Number.isInteger(x) && x >= 0 && x <= 10), okV = (v) => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);
  function loadRun(r) {
    try {
      if (!r || r.v !== 1 || r.n !== players.length || !Number.isInteger(r.rnd) || r.rnd < 0 || r.rnd >= NV + TB || !Number.isInteger(r.cur) || r.cur < 0 || r.cur >= players.length) return false;
      if (!Array.isArray(r.PL) || r.PL.length !== players.length || !r.PL.every((p) => p && Number.isFinite(p.total) && Array.isArray(p.rd) && p.rd.every((x) => !x || (okR(x.res) && Number.isFinite(x.t))))) return false;
      if (!okR(r.res) || !Array.isArray(r.ar) || r.ar.length !== r.res.length || !r.ar.every((a) => a && okV(a.p) && okV(a.d)) || !Array.isArray(r.wd) || !r.wd.every(Number.isFinite)) return false;
      PL = r.PL; rnd = r.rnd; cur = r.cur; tie = Array.isArray(r.tie) ? r.tie : null; res = r.res; wd = r.wd; gid = String(r.id || ''); if (!ON && Number.isFinite(r.clk)) clk = r.clk;
      arrows = r.ar.map((a) => ({ p: a.p, d: a.d, on: a.on, pts: a.pts, m: a.m || 0, s: 'stuck' })); st = res.length ? 'res' : 'aim'; timer = .6; plan = null; aiT = .7; hud(); return true;
    } catch (e) { return false; }
  }

  // ── Déroulé : chacun tire sa volée complète, puis le suivant ──
  function blow() { const w = A.def(MAP).wind || 1, s = w * (.25 + .75 * Math.random()), a = (Math.random() < .5 ? -1 : 1) * (Math.PI / 2 + (Math.random() - .5) * 1.1); wd = [Math.round(Math.sin(a) * s * 100) / 100, Math.round(Math.cos(a) * s * 100) / 100]; }
  function newVolley() { if (cur === list()[0]) blow(); arrows = []; res = []; st = 'aim'; timer = 0; plan = null; aiT = .7; hud(); saveRun(); if (IA) toast(turnText(), 1400); }
  function newGame() { game++; gid = ON ? `${cfg.roomCode}.${game}` : Date.now().toString(36); cur = 0; rnd = 0; tie = null; end = null; PL = players.map(() => ({ rd: [], total: 0 })); newVolley(); }
  function restart() {
    if (!host) return; closeModal(); const id = pick || MAP; pick = null; const go = A.open(id) ? id : '1';
    const start = () => { if (ON) upd({ mapId: MAP }); else { try { SS.map = MAP; sessionStorage.setItem('archery', JSON.stringify(SS)); } catch (e) { } M.store.patch({ map: MAP }); } newGame(); };
    if (go === MAP) start(); else withMap(go, start);
  }
  const keyOf = (p) => [p.total, ...p.rd.slice(NV).map((x) => x ? x.t : -1)], cmp = (a, b) => { const x = keyOf(a), y = keyOf(b); for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (y[i] === undefined ? -1 : y[i]) - (x[i] === undefined ? -1 : x[i]); if (d) return d; } return 0; };
  const leaders = () => { const b = PL.slice().sort(cmp)[0]; return PL.map((p, i) => i).filter((i) => cmp(PL[i], b) === 0); };
  function endTurn() {
    const l = list(), i = l.indexOf(cur);
    if (i < l.length - 1) cur = l[i + 1];
    else if (rnd < NV - 1) { rnd++; cur = 0; }
    else { const t = leaders(); if (t.length > 1 && rnd < NV + TB - 1) { tie = t; rnd++; cur = t[0]; } else { st = 'end'; tie = null; hud(); saveRun(); finish(); return; } }
    newVolley();
  }
  /** Carrière : enregistrée dès que les 15 flèches du joueur sont tirées, une seule fois par partie. */
  function commit() {
    const p = PL[me]; if (end || !p || !p.rd[NV - 1] || p.rd[NV - 1].res.length < NA) return;
    if (store().last === gid) { end = { best: A.best(MAP), record: false, gain: 0, total: A.total(), opened: [], next: null }; return; }
    end = A.save(MAP, p.total); M.store.patch({ last: gid }); best = end.best;
  }
  const finish = () => { commit(); if (IA) showRank(); else showEnd(); };
  function apply(src) {
    const before = [game, rnd, cur].join(), n = res.length, first = !PL.length, o = JSON.parse(src), step = () => {
      if (o.g !== game) end = null; game = o.g; seq = seen = o.k; if (!loadRun(o)) return; commit();
      const turned = first || before !== [game, rnd, cur].join();
      if (o.end) { st = 'end'; hud(); if (modal !== 'mRank') showRank(); return; }
      if (modal === 'mRank' || modal === 'mWait') closeModal();
      if (turned) toast(turnText(), 1400); else if (res.length > n) timer = 1;
    };
    if (o.map !== MAP || !E) withMap(o.map || '1', step); else step();
  }

  // ── Tir ──
  function shoot(y, p, w) { const t = now(); if (!host) { mine = shotId = tid(); upd({ [`players/${N.F.uid}/act`]: { tid: mine, y, p, w, t } }); } fire(y, p, w, t); }
  function fire(y, p, w, t0) {
    const id = tid(), a = Object.assign(P.launch(y, p, w), { t0, el: 0, s: 'fly', acc: clamp(now() - t0, 0, .6), from: null });
    if (host) { const s = { id, y, p, w, t: t0 }; if (ON) upd({ shot: s }); else saveRun(s); }
    V.y = y; V.p = p; V.w = w; const tip = ap(bowM(w), [SC.XA, SC.YA, SC.restZ + .79 * pull(w) - LENV]), b = P.basis(y, p), k = thOf(w) / VTH, q = [0, 1, 2].map((i) => P.EYE[i] + b.R[i] * tip[0] * k + b.U[i] * tip[1] * k - b.F[i] * tip[2]);
    a.from = q.map((v, i) => v - a.p[i]); a.p0 = a.p.slice(); arrows.push(a); trail.length = 0; st = 'fly'; plan = null; after = 0; bow.d0 = pull(w); SFX.release(w); hud();
  }
  function impact(a) {
    SFX.hit(a.on); SFX.score(a.pts); popup(a); const w = world(a), c = { target: [.86, .7, .4], part: [.55, .38, .22], solid: [.62, .46, .28], disc: [1, .78, .4], water: E.lava ? [3, 1.2, .3] : [.75, .88, .95], ground: E.dust || [.3, .42, .16] }[a.on];
    if (a.on === TARGET) shake = 1;
    if (c) for (let i = 0; i < 26; i++) burst.push({ p: w.slice(), v: [(Math.random() - .5) * 1.8, Math.random() * 1.7, .3 + Math.random() * 1.5], c: c.map((x) => x * (.75 + Math.random() * .4)), t: 0, l: .35 + Math.random() * .45, s: .012 + Math.random() * .02 });
    if (!host) { hud(); return; }
    const pl = PL[cur]; res.push(a.pts); pl.rd[rnd] = { res: res.slice(), t: sumOf(res) }; pl.total = total(pl); st = 'res'; timer = 1.15; commit(); hud(); saveRun();
  }

  // ── Visée, oscillation, IA et joueurs distants ──
  const V = { y: 0, p: -.012, w: 0 }, bow = { d0: 0, up: 0, d: 0, nk: 0, last: -1 }, trail = [], burst = []; let after = 9, hold = 0, shake = 0, zoom = 0, full = false, crk = 0;
  const power = (t) => 1 - Math.pow(1 - clamp(t / DRAW, 0, 1), 1.6), thOf = (w) => Math.max(lerp(.36, .236, sm(0, .92, w)), .24 / (cv.width / cv.height));
  /** Tremblement : discret pendant la tension, il grandit si l'on garde l'arc à pleine puissance. */
  function sway(t, h, w) { const over = Math.max(0, h - DRAW), a = .0004 + .0009 * w + (over ? .0007 + .0046 * Math.pow(Math.min(1, over / 4.5), 1.5) : 0); return [a * (Math.sin(t * 1.9) + .6 * Math.sin(t * 3.3 + 1) + .3 * Math.sin(t * 7.1 + 2)) / 1.3, a * (Math.sin(t * 2.3 + 4) + .55 * Math.sin(t * 3.9 + 2) + .3 * Math.sin(t * 8.3)) / 1.3]; }
  function cancel() { if (gs) SFX.stop(); gs = null; act = null; }
  function drive(dt) {
    const T = performance.now() / 1000, b = A.def(MAP).base, rest = Math.atan2(b[1] - P.EYE[1], -b[2]); after += dt; let q = null, k = 1;
    if (gs) {
      hold += dt; const w = power(hold), s = sway(T, hold, w), r = sm(0, .55, hold); q = { y: gs.y + gs.oy * r + s[0], p: gs.p + gs.op * r + s[1], w };
      if (w >= 1 && !full) { full = true; SFX.full(); } if (hold > DRAW + 1.2 && (crk -= dt) < 0) { crk = .7 + Math.random() * .6; SFX.creak(); }
    } else if (st === 'aim' && after > .5) {
      if (plan) { const u = clamp((now() - plan.t0) / (plan.t1 - plan.t0), 0, 1), e = sm(0, .86, u), s = sway(T, 1 + u, 1); q = { y: lerp(plan.sy, plan.y, e) + s[0] * (1 - u), p: lerp(plan.sp, plan.p, e) + s[1] * (1 - u), w: Math.min(plan.w, power(u * 1.5 * DRAW)) }; k = 12; }
      else if (ON && cur !== me && players[cur]) { const m = member(cur), x = m && m.aim; if (x && x.tid === tid()) { q = { y: clamp(+x.y || 0, -.6, .6), p: clamp(+x.p || 0, -.5, .5), w: clamp(+x.w || 0, 0, 1) }; k = 9; } }
    }
    if (q) { const f = k === 1 ? 1 : 1 - Math.exp(-k * dt); V.y = lerp(V.y, q.y, f); V.p = lerp(V.p, q.p, f); V.w = lerp(V.w, q.w, f); }
    else if (st !== 'fly' && after > .85) { const f = 1 - Math.exp(-3.4 * dt); V.y = lerp(V.y, 0, f); V.p = lerp(V.p, rest, f); V.w = 0; } else V.w = 0;
    const held = !!q, up = held ? V.w : after < .6 ? 1 : 0; bow.up = held ? lerp(bow.up, up, 1 - Math.exp(-26 * dt)) : lerp(bow.up, up, 1 - Math.exp(-6 * dt));
    bow.d = held ? pull(V.w) : after < 1 ? bow.d0 * Math.exp(-after * 60) + .045 * Math.sin(after * 170) * Math.exp(-after * 13) : 0; zoom = lerp(zoom, held ? V.w : after < .95 ? 1 : 0, 1 - Math.exp(-(held ? 14 : 4.5) * dt));
    bow.nk = st === 'aim' && after > .5 ? Math.min(1, bow.nk + dt * 4) : 0;
    const g = $('gauge'); g.classList.toggle('on', held); if (held) { $('gfill').style.clipPath = `inset(${(100 - V.w * 100).toFixed(1)}% 0 0 0 round 999px)`; $('gval').textContent = Math.round(V.w * 100) + ' %'; } g.classList.toggle('max', held && V.w > .995); g.classList.toggle('late', held && hold > DRAW + 2);
  }
  function update(dt) {
    if (!live) return;   // liaison coupée : la partie attend, personne n'avance seul
    if (ON && !host) {
      if (pend && st !== 'fly') { const p = pend; pend = null; apply(p); }
      if (st === 'res' && (timer -= dt) <= 0) { if (res.length >= NA) st = 'wait'; else { st = 'aim'; hud(); } }
      if (shot && PL.length && st === 'aim' && shot.id === tid() && shotId !== shot.id) { shotId = shot.id; fire(+shot.y, +shot.p, +shot.w, +shot.t); }
      if (st === 'aim' && PL.length && players[cur].ai && !plan) ghost();
    }
    if (!PL.length) return;
    if (ON && cur === me && gs && (aimT += dt) > .1) { aimT = 0; upd({ [`players/${N.F.uid}/aim`]: { tid: tid(), y: Math.round(V.y * 1e4) / 1e4, p: Math.round(V.p * 1e4) / 1e4, w: Math.round(V.w * 100) / 100 } }); }
    if (host && IA && st === 'aim') {
      if (auto(cur)) {
        if (plan && now() >= plan.t1) fire(plan.y, plan.p, plan.w, plan.t1);
        else if (!plan && (aiT -= dt) <= 0) { const t0 = now(), s = M.ai.shot(MAP, cur, wd, t0 + 1.5 + Math.random() * .7, E); plan = { y: s.y, p: s.p, w: s.w, t0, t1: s.t, sy: s.y + (Math.random() - .5) * .07, sp: s.p - .03 - Math.random() * .03 }; }
      } else if (ON && cur !== me) { const m = member(cur), a = m && m.act; if (a && a.tid === tid()) fire(clamp(+a.y || 0, -.6, .6), clamp(+a.p || 0, -.5, .5), clamp(+a.w || 0, MINW, 1), Math.abs(now() - a.t) < 3 ? +a.t : now()); }
    }
    for (const a of arrows) {
      if (a.s !== 'fly') continue; a.acc += dt; while (a.acc >= P.H && a.s === 'fly') { P.step(a, MAP, wd, E); a.acc -= P.H; }
      if (a.s !== 'fly') { if (st === 'fly') impact(a); if (!host) { st = 'res'; timer = 8; } }
    }
    if (!host) return;
    if (st === 'res' && (timer -= dt) <= 0) { if (arrows.length >= NA) endTurn(); else { st = 'aim'; aiT = .25; hud(); } }
  }
  /** Spectateur d'une IA : l'arc se bande à l'écran en attendant le tir réel envoyé par l'hôte. */
  function ghost() { const t0 = now(), s = M.ai.solve(MAP, wd, t0 + 1.6, 1, (Math.random() - .5) * .3, (Math.random() - .5) * .3); plan = { y: s.y, p: s.p, w: 1, t0: t0 + .4, t1: t0 + 2.2, sy: s.y + (Math.random() - .5) * .07, sp: s.p - .05 }; }

  // ── Rendu ──
  const mesh = (l) => l.map((b) => Object.assign({}, b, { mesh: RD.mesh(K.fin(b.mesh)) })), BOW = mesh(SC.bowBody()), PIN = mesh(SC.pin(SC.BAR - SC.SIGHT[0], true)), PIN2 = mesh(SC.pin(SC.BAR - SC.SIGHT[0], false)), NOCK = mesh(SC.arrow(1, LENV)), FLY = mesh(SC.arrow(1.9)), WHEEL = mesh(SC.wheel());
  const dynMesh = (o, f) => { const b = K.B(); f(b); const d = K.fin(b)[0], m = RD.reg({ v: d.v, i: d.i, dyn: true }); return Object.assign({ mesh: [m], set(g) { const q = K.B(); g(q); RD.rewrite(m, K.fin(q)[0].v); } }, o); };
  const LIMBS = dynMesh({ tex: 'wood', rough: .24, nrm: .18 }, (b) => SC.limbs(b, 0)), STRING = dynMesh({ tex: 'cloth', rough: .8, nrm: 0 }, (b) => SC.string(b, 0, [0, SC.YA, SC.restZ], 0));
  let TG = null, EX = [], FLAG = null, MOTES = null; const PB = RD.reg({ v: new Float32Array(8 * 420), dyn: true }), TB2 = RD.reg({ v: new Float32Array(8 * 64), dyn: true });
  function setMap(id) {
    MAP = id; best = A.best(id); const e = SC.env(id);
    if (e !== E) {
      for (const b of e.batches) { if (!b.raw) { b.raw = K.fin(b.mesh); if (b.inst) b.ri = b.inst; } b.mesh = RD.mesh(b.raw.map((q) => ({ v: q.v, i: q.i }))); if (b.ri) b.inst = RD.reg({ v: b.ri.v, n: b.ri.n }); }
      if (!e.dyn) { e.tg = e.target.list.map((b) => Object.assign({}, b, { mesh: K.fin(b.mesh) })); for (const x of e.extra) x.raw = x.list.map((b) => Object.assign({}, b, { mesh: K.fin(b.mesh) })); e.dyn = e.tg.concat(...e.extra.map((x) => x.raw), BOW, LIMBS, STRING, PIN, NOCK, FLY, [{ tex: 'flag' }, { tex: 'coil' }]); }
      if (TG) for (const b of TG) b.mesh.forEach(RD.drop); const up = (l) => l.map((b) => Object.assign({}, b, { mesh: RD.mesh(b.mesh.map((q) => ({ v: q.v, i: q.i }))) })); TG = up(e.tg);
      for (const l of EX) for (const b of l) b.mesh.forEach(RD.drop); EX = e.extra.map((x) => up(x.raw));
      if (FLAG) RD.drop(FLAG.mesh[0]); FLAG = e.flags.length ? dynMesh({ tex: 'flag', rough: .9, nrm: 0, snow: 0 }, (b) => e.flags.forEach((f, i) => SC.clothFlag(b, f, 0, wd, i % 2))) : null;
      if (MOTES) RD.drop(MOTES.m); const o = e.motes, v = new Float32Array(o.n * 8); for (let i = 0; i < o.n; i++) v.set([Math.random() * o.box[0], Math.random() * o.box[1], Math.random() * o.box[2], o.size * (.6 + Math.random() * .9), ...o.c.slice(0, 3), o.c[3] * (.5 + Math.random() * .5)], i * 8);
      MOTES = { m: RD.reg({ v }), n: o.n, vel: o.vel, box: [...o.box, 1], o: [0, o.box[1] / 2 - .4, -o.box[2] / 2 - .5] };
      RD.load(e); E = e;
    }
    hud();
  }
  function withMap(id, then) { $('load').classList.remove('off'); requestAnimationFrame(() => setTimeout(() => { setMap(id); $('load').classList.add('off'); last = performance.now(); if (then) then(); }, 30)); }
  const pull = (w) => 1 - Math.pow(1 - clamp(w, 0, 1), 2.5);   // la corde part plus vite que la puissance affichée : l'encoche reste hors champ
  /** Pose de l'arc, up = 0 (repos) à 1 (bandé). La virgule est fixe sur sa réglette : c'est la hauteur de l'arc qui l'amène sur l'impact estimé. */
  function bowM(up) {
    const e = 1 - sm(0, .75, up), M0 = chain(tr(.195 + .1 * e, 0, -.8), rz(-.05 - .3 * e), rx(-.05 * e), sc(BS)), q = ap(M0, SC.SIGHT);
    return chain(tr(0, Math.max(-.665, Math.tan(P.sight(up)) / thOf(up) * VTH * -q[2] - q[1]), 0), M0);
  }
  const poseM = (p, d, s) => { const a = K.axes(d); return [a.R[0] * s, a.R[1] * s, a.R[2] * s, 0, a.U[0] * s, a.U[1] * s, a.U[2] * s, 0, -a.F[0] * s, -a.F[1] * s, -a.F[2] * s, 0, p[0], p[1], p[2], 1]; };
  const centre = () => A.pos(MAP, now());
  const world = (a) => P.place(a, MAP, now()).p;
  let CAM = null; const project = (p) => { const c = CAM, d = [p[0] - c.eye[0], p[1] - c.eye[1], p[2] - c.eye[2]], z = K.dot(d, c.F), w = stage.clientWidth, h = stage.clientHeight; return [w / 2 + K.dot(d, c.R) / (z * c.th) * h / 2, h / 2 - K.dot(d, c.U) / (z * c.th) * h / 2]; };
  const put = (l, m, dye) => l.map((b) => Object.assign({}, b, { M: m }, b.dye ? { tint: dye || DYE[cur % 8] } : null));
  function render() {
    const t = performance.now() / 1000, c = centre(), b = P.basis(V.y, V.p), th = thOf(zoom), items = [], k = shake * Math.sin(t * 46) * .011, TM = chain(tr(c[0], c[1], c[2]), rz(A.roll(MAP, now())), rx(k)), sp = Math.hypot(wd[0], wd[1]);
    CAM = { eye: P.EYE, F: b.F, R: b.R, U: b.U, th }; items.push(...put(TG, TM));
    const m = A.def(MAP); for (const w of E.target.wheels) items.push(...put(WHEEL, chain(tr(c[0] + w[0], c[1] + w[1], c[2] + w[2]), rz(-c[0] / .112))));
    EX.forEach((x, i) => { const q = E.extra[i].M(now(), c, t); for (const X of typeof q[0] === 'number' ? [q] : q) items.push(...put(x, X)); });
    for (const a of arrows) {
      if (a.on === 'lost' || a.on === 'water') continue; const q0 = a.s === 'fly' ? null : P.place(a, MAP, now()); let p = q0 ? q0.p : a.p, d = q0 ? q0.d : K.norm(a.v), s = 1;
      if (a.s === 'fly') { const g = Math.hypot(a.p[0] - a.p0[0], a.p[1] - a.p0[1], a.p[2] - a.p0[2]), e = 1 - sm(0, 6, g); s = lerp(.36, 1.75, sm(0, 7, g)) - .75 * sm(9, Math.hypot(c[0] - P.EYE[0], c[2]) - .5, g); p = p.map((v, i) => v + a.from[i] * e); const q = .035 * Math.exp(-a.el * 7) * Math.sin(a.el * 75); d = K.norm([d[0] + q, d[1], d[2]]); if (a.el > .02) { trail.push(p.slice()); if (trail.length > 18) trail.shift(); } }
      else if (a.s === 'stuck' && after < .9 && a === arrows[arrows.length - 1]) { const q = .03 * Math.exp(-(a.wob = (a.wob || 0) + fdt) * 9) * Math.sin(a.wob * 95); d = K.norm([d[0], d[1] + q, d[2]]); }
      items.push(...put(FLY, poseM(p, d, s)));
    }
    for (const q of E.spare) items.push(...put(FLY, chain(tr(q[0], q[1], q[2]), rz(q[3]), rx(-Math.PI / 2)), [.8, .72, .55]));
    if (FLAG) { FLAG.set((g) => E.flags.forEach((f, i) => SC.clothFlag(g, f, t, wd, i % 2))); items.push(FLAG); }
    // Arc, corde, flèche encochée, viseur
    if (Math.abs(bow.d - bow.last) > .0015) { LIMBS.set((g) => SC.limbs(g, bow.d)); bow.last = bow.d; }
    const BM = bowM(bow.up), nz = SC.restZ + .79 * Math.max(0, bow.d), tw = after < 1.2 ? .02 * Math.sin(after * 210) * Math.exp(-after * 7) : 0; STRING.set((g) => SC.string(g, Math.max(-.05, bow.d), [0, SC.YA, nz], tw));
    const vm = put([...BOW, LIMBS, STRING], BM); if (bow.nk) vm.push(...put(NOCK, chain(BM, tr(SC.XA, SC.YA, nz - LENV + .5 * (1 - sm(0, 1, bow.nk))))));
    const pin = (l, dy) => put(l, chain(BM, tr(SC.SIGHT[0], SC.SIGHT[1] + dy, SC.SIGHT[2]))); vm.push(...pin(PIN, 0));
    for (const d of m.pins || []) vm.push(...pin(PIN2, Math.tan(P.mark(d)) / thOf(1) * VTH * .905 / BS));
    // Particules
    const v = PB.v; let n = 0; const add = (p, s, q, al) => { if (n < 420) v.set([p[0], p[1], p[2], s, q[0], q[1], q[2], al], n++ * 8); };
    for (let i = burst.length - 1; i >= 0; i--) { const q = burst[i]; q.t += fdt; if (q.t > q.l) { burst.splice(i, 1); continue; } q.v[1] -= 6 * fdt; for (let j = 0; j < 3; j++) q.p[j] += q.v[j] * fdt; add(q.p, q.s * (1 + q.t * 2), q.c, 1 - q.t / q.l); }
    if (E.smoke) for (let j = 25; j >= 0; j--) { const u = (t * .022 + j / 26) % 1, f = E.smoke; add([f[0] + Math.sin(j * 2.4) * 10 * (.5 + u) + u * u * 70, f[1] + u * 125, f[2] + Math.cos(j * 1.7) * 8], 26 + 46 * u, u < .22 ? [.62 - u * 1.9, .2 - u * .5, .07] : [.2, .09, .075], .5 * sm(0, .08, u) * sm(1, .45, u)); }
    const nb = n;
    E.fire.forEach((f, i) => { for (let j = 0; j < 13; j++) { const u = (t * 1.5 + j / 13 + i * .37) % 1, w = (1 - u) * .05; add([f[0] + Math.sin(t * 5 + j * 2.4) * w, f[1] - .06 + u * .48, f[2] + Math.cos(t * 4 + j * 1.7) * w], .26 * (1 - u * .75), [1, .62 - u * .35, .2 - u * .15], .5 * (1 - u)); } add([f[0], f[1], f[2] + .1], 1.9 + .2 * Math.sin(t * 11 + i), [1, .5, .18], .2); });
    for (const f of E.lamps) { add(f, .5 + .03 * Math.sin(t * 7 + f[2]), [1, .66, .3], .7); add(f, 1.7, [1, .5, .18], .16); }
    const pts = [Object.assign({}, MOTES)]; if (nb) pts.push({ m: PB, n: nb }); if (n > nb) pts.push({ m: { b: PB.b, v: PB.v, dyn: true }, n, add: true });
    if (trail.length > 2 && (st === 'fly' || after < .9)) { let j = 0; trail.forEach((p, i) => { const f = i / (trail.length - 1), w = .034 * f, al = .5 * f * f * (st === 'fly' ? 1 : clamp(1.6 - after * 2, 0, 1)); for (const s of [-1, 1]) TB2.v.set([p[0] + b.R[0] * w * s, p[1] + b.R[1] * w * s - .004, p[2] + b.R[2] * w * s, 1, 1, .98, .9, al], j++ * 8); }); pts.push({ m: TB2, n: j, line: true }); }
    const S = { t, eye: P.EYE, F: b.F, R: b.R, U: b.U, th, items, pts, c, wind: [wd[0] * .16, wd[1] * .16], vm: { th: VTH, items: vm } }, cam = $('cam'), show = arrows.some((a) => a.s !== 'fly') && st !== 'end'; if (cam.hidden === show) cam.hidden = !show;
    if (show) { const near = m.discs ? .6 : 1, e = [c[0] + .5 * near, c[1] + .22 * near, c[2] + 2.75 * near], a = K.axes([c[0] - e[0], c[1] - e[1], c[2] - e[2]]); S.cam = { x: cam.offsetLeft, y: cam.offsetTop, w: cam.offsetWidth, h: cam.offsetHeight, eye: e, F: a.F, R: a.R, U: a.U, th: .33 / near }; }
    $('hDist').textContent = Math.round(Math.hypot(c[0], c[2])) + ' m';
    RD.frame(S);
  }
  let last = performance.now(), fdt = 0, pT = 0, pN = 0, low = 0;
  function frame(T) {
    requestAnimationFrame(frame); const raw = (T - last) / 1000; last = T; fdt = clamp(raw, 0, .05); if (!E) return;
    if (!modal) clk += fdt; if ((ON || !modal) && !RD.lost) { drive(fdt); update(fdt); } shake = Math.max(0, shake - fdt * 3.2);
    if (!E) return; render();
    if (raw < .25 && !document.hidden && low < 5) { pT += raw; if (++pN >= 60) { if (pT / pN > .027) { if (RD.lower()) low++; else low = 9; } pT = pN = 0; } }
  }

  // ── Commandes : maintenir pour bander, déplacer pour viser, relâcher pour tirer ──
  const RQ = matchMedia('(orientation: portrait) and (max-width: 700px) and (pointer: coarse)'), pos = (e) => RQ.matches ? [e.clientY, -e.clientX] : [e.clientX, e.clientY];
  cv.addEventListener('pointerdown', (e) => {
    SFX.ambient(); if (act !== null || e.button > 0 || !canShoot()) return; act = e.pointerId; const q = pos(e), a = Math.random() * Math.PI * 2, r = .022 + Math.random() * .022;
    gs = { x: q[0], y0: q[1], y: V.y, p: V.p, oy: Math.cos(a) * r, op: -Math.abs(Math.sin(a) * r) - .012, k: e.pointerType === 'mouse' ? .62 : .8 }; hold = 0; full = false; crk = 0; SFX.draw(); try { cv.setPointerCapture(e.pointerId); } catch (x) { } e.preventDefault();
  });
  cv.addEventListener('pointermove', (e) => {
    if (e.pointerId !== act || !gs) return; const q = pos(e), s = 2 * thOf(zoom) / (stage.clientHeight || 1) * gs.k; gs.y = clamp(gs.y + (q[0] - gs.x) * s, -.5, .5); gs.p = clamp(gs.p - (q[1] - gs.y0) * s, -.3, .4); gs.x = q[0]; gs.y0 = q[1];
  });
  const gend = (e) => { if (e.pointerId !== act || !gs) return; const ok = e.type === 'pointerup' && canShoot() && V.w >= MINW; const a = [V.y, V.p, V.w]; cancel(); if (ok) shoot(...a); };
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(ev, gend);
  stage.addEventListener('contextmenu', (e) => e.preventDefault()); document.addEventListener('touchmove', (e) => { if (gs && e.cancelable) e.preventDefault(); }, { passive: false });
  addEventListener('blur', cancel); document.addEventListener('visibilitychange', () => { if (document.hidden) cancel(); SFX.sleep(document.hidden); });
  addEventListener('keydown', (e) => { if (e.ctrlKey || e.metaKey || e.altKey || e.key !== 'Escape') return; if (gs) cancel(); else if (modal === 'mPause' || modal === 'mRules') closeModal(); else if (!modal) openModal('mPause'); });
  const snd = () => { $('bSound').textContent = 'Son : ' + (SFX.ok() ? 'activé' : 'coupé'); }; snd(); for (const e of ['touchend', 'click']) addEventListener(e, SFX.unlock, { passive: true, capture: true });
  $('bSound').onclick = () => { SFX.on(!SFX.ok()); M.store.patch({ sound: soundOn }); snd(); SFX.ambient(); };
  $('bPause').onclick = () => openModal('mPause'); $('bRules').onclick = () => openModal('mRules'); $('bRulesClose').onclick = closeModal; $('bResume').onclick = closeModal;
  $('bRestart').onclick = restart; $('bAgain').onclick = restart; $('bRank').onclick = restart;
  $('bMenu').onclick = $('bMenu2').onclick = $('bMenu4').onclick = () => { if (ON) return leave(); location.href = 'index.html'; };   // la partie locale reste sauvegardée : le menu propose de la reprendre
  const updateVP = () => { document.documentElement.style.setProperty('--vh', window.innerHeight + 'px'); document.documentElement.style.setProperty('--vw', window.innerWidth + 'px'); };
  updateVP(); addEventListener('resize', updateVP); addEventListener('orientationchange', updateVP);
  if (window.ResizeObserver) new ResizeObserver(() => RD.resize()).observe(stage); addEventListener('resize', () => RD.resize());

  // ── Résultats ──
  const cells = (p) => Array.from({ length: Math.max(NV, p.rd.length) }, (x, i) => { const r = p.rd[i], c = mk('div', 'rc'); if (i >= NV && !r) return null; c.append(mk('span', 'rl', i < NV ? `Volée ${i + 1}` : 'Départage'), r ? chips(r.res) : mk('span', '', '–'), mk('b', '', r ? r.t : 0)); return c; }).filter(Boolean);
  function career(el) {
    const o = end; el.hidden = !o; if (!o) return; const l = mk('div', 'ln'), b = mk('b', '', `${o.total} pts`); if (o.gain > 0) b.append(mk('em', '', ` +${o.gain}`)); l.append(mk('span', '', 'Carrière'), b); const out = [l];
    if (o.next) { const p = mk('div', 'pb'), i = mk('i'); i.style.width = clamp(o.next.have / o.next.need * 100, 0, 100) + '%'; p.append(i); out.push(p, mk('span', '', `Encore ${o.next.need - o.next.have} pts pour « ${o.next.name} »`)); }
    for (const n of o.opened) out.push(mk('div', 'new', `🏹 Nouvelle map : ${n}`)); el.replaceChildren(...out);
  }
  function nextBtn(id) { const b = $(id), n = A.list()[+MAP]; b.hidden = !(host && n && n.open); if (b.hidden) return; b.textContent = `Jouer ${n.name}`; b.onclick = () => { pick = n.id; restart(); }; }
  const daily = () => import('../../../js/utils/dailyChallenge.js').then((m) => m.checkDailyChallenge({ gameId: 'archery', wins: 1, score: PL[me].total })).catch(() => { });
  function showEnd() {
    daily(); hud(); SFX.end(end && end.record); $('eTot').textContent = `${PL[0].total} pts`; $('eSub').replaceChildren(...cells(PL[0]));
    $('eBest').textContent = (end.record ? 'Nouveau record : ' : 'Record : ') + best + ' pts'; career($('eCar')); nextBtn('bNext'); openModal('mEnd');
  }
  function showRank() {
    const rows = PL.map((p, k) => ({ k, p, name: players[k].name })).sort((a, b) => cmp(a.p, b.p) || a.k - b.k); let rk = 0; rows.forEach((r, i) => { if (i === 0 || cmp(r.p, rows[i - 1].p)) rk = i + 1; r.rk = rk; });
    $('rMap').textContent = A.def(MAP).name;
    $('rList').replaceChildren(...rows.map((r) => { const el = mk('div', 'rp' + (r.k === me ? ' me' : '')), h = mk('div', 'rh'), nm = mk('div', 'nm'), row = mk('div', 'rr'); nm.append(mk('span', 'nn', r.name)); if (r.k === me) nm.append(mk('span', 'tag', 'toi')); h.append(mk('span', 'rk r' + Math.min(r.rk, 4), r.rk), nm, mk('b', 'rt', r.p.total)); row.append(...cells(r.p)); el.append(h, row); return el; }));
    const my = rows.find((r) => r.k === me), wn = rows.filter((r) => r.rk === 1), ri = (a, b) => { const d = mk('div', 'ri'); d.append(mk('small', '', a), mk('b', '', b)); return d; };
    $('rInfo').replaceChildren(ri('Ta place', `${my.rk}${my.rk === 1 ? 'er' : 'e'} sur ${players.length}${rows.some((o) => o !== my && o.rk === my.rk) ? ' ex æquo' : ''}`), ri(wn.length > 1 ? 'Ex æquo' : 'Vainqueur', `${wn.map((r) => r.name).join(' · ')}\n${wn[0].p.total} pts${wn[0].p.rd.length > NV ? ' (départage)' : ''}`));
    career($('rCar')); if (my.rk === 1) daily(); SFX.end(my.rk === 1); pick = A.open(MAP) ? MAP : '1';
    const maps = () => $('rankMaps').replaceChildren(...A.list().map((m) => { const b = mk('button', 'rmap-btn' + (!m.open ? ' lock' : m.id === pick ? ' on' : ''), m.name); b.append(mk('span', '', m.open ? '3 volées' : `🔒 ${m.need} pts`)); if (m.open) b.onclick = () => { pick = m.id; maps(); }; else b.disabled = true; return b; }));
    maps(); $('rMapPick').hidden = !host; $('bRank').disabled = !host; $('bRank').textContent = host ? 'Rejouer' : 'En attente de l’hôte'; nextBtn('bNext2'); openModal('mRank');
  }

  // ── En ligne : l'hôte fait foi, les autres envoient leur visée et leur tir ──
  function bye(msg) { N.clearSavedRoom(); if (unsub) unsub(); unsub = null; clearInterval(hbT); $('wTitle').textContent = msg; $('wTxt').textContent = ''; openModal('mWait'); }
  async function leave() {
    gone = true; live = false;   // plus aucune écriture : une room supprimée ne doit pas renaître
    if (unsub) unsub(); unsub = null; clearInterval(hbT);
    if (N.F.uid) { try { await Promise.race([N.leaveRoom(cfg.roomCode, st !== 'end'), new Promise((r) => setTimeout(r, 2500))]); } catch (e) { } if (st === 'end') N.clearSavedRoom(); }
    location.href = 'index.html';
  }
  /** Coupure réseau : on gèle la partie ; au retour, l'hôte toujours en place republie son état. */
  function onLink(up) {
    if (up) { const was = live; live = linked = true; if (!was) { toast('Connexion rétablie', 1400); N.beat(cfg.roomCode); mine = ''; setTimeout(() => { if (live && host && PL.length && st !== 'fly') saveRun(); }, 1500); } }
    else if (linked && live) { live = false; cancel(); toast('Connexion perdue, reconnexion…', 6e5); }
  }
  function onRoom(d) {
    if (!d) return bye('La room a été fermée.'); if (!d.players || !d.players[N.F.uid]) return bye('Tu as quitté la room.');
    room = d; shot = d.shot || null;
    if (!players.length) {
      const l = d.seats ? Object.values(d.seats) : []; if (!l.length) return; players.push(...l.map((x) => ({ u: x.u || '', name: String(x.n || 'Joueur'), ai: !x.u })));
      me = players.findIndex((x) => x.u === N.F.uid); if (me < 0) return bye('Tu n’es pas dans cette partie.'); $('wTitle').textContent = 'En attente de l’hôte…';
    }
    if (d.players[N.F.uid].away && !back) { back = true; upd({ [`players/${N.F.uid}/away`]: false, [`players/${N.F.uid}/lastSeen`]: N.ts() }); }
    const k = d.st ? JSON.parse(d.st).k : 0;
    if (d.st && (!PL.length || (!host && k > seen))) { seen = k; if (!PL.length) { apply(d.st); shot = null; } else pend = d.st; }
    const ih = N.hostOf(d) === N.F.uid;
    if (ih !== host) {
      if (host && d.st) { seen = 0; pend = d.st; shot = null; }   // remplacé pendant une coupure : l'état de la room fait foi
      host = ih; $('bRestart').hidden = !host; if (host && d.leaderId !== N.F.uid) upd({ leaderId: N.F.uid });   // le nouvel hôte se déclare : l'ancien ne reprend pas la main à son retour
      if (host && PL.length) { if (pend) { const p = pend; pend = null; apply(p); } if (st === 'end') showRank(); else { arrows.length = res.length; st = res.length ? 'res' : 'aim'; timer = 1; aiT = .9; plan = null; } }
    }
    if (host && !PL.length && !d.st) { if (modal === 'mWait') closeModal(); withMap(A.open(d.mapId) ? d.mapId : '1', newGame); PL = players.map(() => ({ rd: [], total: 0 })); }
  }

  if (ON) {
    $('bRestart').hidden = true; $('wTitle').textContent = 'Connexion…'; openModal('mWait'); $('load').classList.add('off');
    N.initFb().then((ok) => { if (!ok) return bye('Connexion impossible.'); const u1 = N.watch(cfg.roomCode, onRoom), u2 = N.watchLink(onLink); unsub = () => { u1(); u2(); }; N.beat(cfg.roomCode); hbT = setInterval(() => N.beat(cfg.roomCode), N.HB); }).catch(() => bye('Connexion impossible.'));
    $('bMenu3').onclick = leave;
  } else withMap(run ? (A.def(run.map) && A.open(run.map) ? run.map : '1') : A.open(String(SS.map)) ? String(SS.map) : '1', () => {
    if (run && loadRun(run)) { game = run.g || 1; toast('Partie reprise', 1500); const s = run.shot; if (s && s.id === tid()) { st = 'aim'; after = 9; clk = s.t; fire(+s.y, +s.p, +s.w, +s.t); } }
    else { newGame(); if (!Object.values(store().maps || {}).some((m) => m && m.played)) toast('Maintiens pour bander, déplace pour viser, relâche pour tirer', 6500); }   // une flèche partie avant la fermeture est rejouée à l'identique
  });
  requestAnimationFrame(frame);
})();
