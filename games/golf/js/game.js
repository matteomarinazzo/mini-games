// Partie de Golf 3D : tours, tir, caméra, voiturette, scores, sauvegarde et jeu en ligne. Monde et physique : core/world.js ; rendu : core/render.js et core/scene.js.
(function () {
  'use strict';
  const M = window.Golf, $ = (s) => document.getElementById(s), P = M.phys, A = M.courses, MV = M.move, SC = M.scene, K = M.render.kit, N = M.net, CL = M.clubs, { chain, tr, rx, ry, rz, sc } = K, { clamp, lerp, sm, wrap, TAU } = M.world;
  const cv = $('gl'), stage = $('stage'), PT = CL.length - 1, LIMIT = 6, XTRA = 3, NEAR = 25, D2R = Math.PI / 180;
  let RD = null; try { RD = M.render.create(cv); } catch (e) { console.error(e); RD = null; }
  if (!RD) { document.body.innerHTML = '<p style="color:#f6f1e2;padding:2em;font:16px sans-serif">WebGL 2 indisponible sur cet appareil.</p>'; return; }
  const mk = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; }, plu = (n, w) => `${n} ${w}${n > 1 ? 's' : ''}`, num = (x) => x.toFixed(1).replace('.', ',');

  // ── Configuration : session de l'onglet, sinon dernier choix sauvegardé ──
  const store = () => M.store.read(), DB = store();
  let SS = null; try { SS = JSON.parse(sessionStorage.getItem('golf')); } catch (e) { SS = null; }
  if (!SS || typeof SS !== 'object') SS = { mode: DB.mode, ai: DB.ai, map: DB.map, cart: DB.cart };
  const ON = SS.mode === 'multi', run = !ON && DB.run && DB.run.v === 1 && A.all[+DB.run.map - 1] && Array.isArray(DB.run.P) && DB.run.P.length >= 1 && DB.run.P.length < 5 ? DB.run : null, MODE = ON ? 'multi' : (run ? run.mode : SS.mode) === 'ia' ? 'ia' : 'solo', MULTI = MODE !== 'solo';
  const NAI = MODE === 'ia' ? clamp(Math.round(run ? run.P.length - 1 : +SS.ai) || 1, 1, 3) : 0;
  let cfg = ON ? N.read() : null; if (ON && !(cfg && N.validCode(cfg.roomCode)) && N.validCode(DB.room)) cfg = { roomCode: DB.room };
  if (ON && !(cfg && N.validCode(cfg.roomCode))) { location.replace('index.html'); return; }
  const players = ON ? [] : [{ name: ((n) => n && n !== 'Joueur' ? n : 'Toi')(M.name.get()), ai: false }].concat(Array.from({ length: NAI }, (x, i) => ({ name: 'IA ' + (i + 1), ai: true })));
  const PC = ['#e8604c', '#4d8fe0', '#ecbc42', '#5ec27a', '#a77be0', '#f09440', '#ea86b6', '#45c1c9'], DYE = PC.map((h) => [1, 3, 5].map((k) => Math.pow(parseInt(h.slice(k, k + 2), 16) / 255, 2.2) * 1.05)), BODY = DYE.map((d) => d.map((v) => lerp(1, v, .72)));
  let soundOn = DB.sound !== false, me = 0, host = !ON, room = null, unsub = null, hbT = null, back = false, live = true, linked = false, gone = false;

  // ── État partagé G (l'hôte fait foi) ── h trou, cur joueur actif, tn numéro de tour, ph play | next | end ; P : s coups par trou fini, c coups du trou, b balle, d fini, t balle en jeu
  // En ligne avec voiturette : chacun joue un coup (tout le monde suit le tireur), r a joué, f d'où ; puis mv = 1, déplacement libre jusqu'aux balles.
  let G = null, W = null, H = null, MAP = '0', seq = 0, seen = 0, pend = null, mine = '', lastShot = '', end = null, pick = null;
  const CF = { cart: ON ? false : MODE === 'solo' && (run ? run.cart === true : SS.cart !== false) };
  const holeAt = (h) => W.holes[h % W.holes.length], parAt = (h) => holeAt(h).par, tid = () => `${G.g}.${G.h}.${G.tn}`, list = () => G.tie || G.P.map((x, i) => i), sumN = (p) => p.s.slice(0, G.n).reduce((a, b) => a + b, 0), relOf = (p) => p.s.slice(0, G.n).reduce((a, b, i) => a + b - parAt(i), 0), cartOn = () => !!(G && G.cart && MODE !== 'ia'), rounds = () => ON && cartOn(), free = () => cartOn() && (!ON || G.ph === 'next' || !!G.mv);
  const dCup = (i) => Math.hypot(G.P[i].b[0] - H.cup[0], G.P[i].b[1] - H.cup[1]), upd = (u) => { if (gone) return Promise.resolve(); try { return Promise.resolve(N.F.fb.updateRoom(N.gameIdOf(cfg.roomCode), u)).then((ok) => { if (ok === false) mine = ''; return ok; }).catch(() => { mine = ''; }); } catch (e) { mine = ''; return Promise.resolve(); } };
  const member = (i) => room && room.players && room.players[players[i].u], auto = (i) => players[i].ai || (ON && i !== me && !(member(i) && N.isPresent(member(i)))), myTurn = () => !!G && G.ph === 'play' && G.cur === me && !G.P[me].d;

  // ── Sons (Web Audio, coupés par le réglage du jeu ou celui du site) ──
  const SFX = (() => {
    let c = null, nb = null, out = null, amb = null, mot = null; const ok = () => { let s = true; try { s = localStorage.getItem('mg_sound') !== 'false'; } catch (e) { } return soundOn && s; };
    function ctx() { if (!c) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; c = new C(); out = c.createGain(); out.gain.value = .8; out.connect(c.destination); nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } if (c.state !== 'running') c.resume().catch(() => { }); return c; }
    const env = (g, t, a, v, d) => { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(.0002, v), t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); };
    function noise(t, f0, f1, q, v, a, d, type = 'bandpass') { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = nb; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + a + d); env(g, t, a, v, d); s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + a + d + .05); }
    function tone(t, f0, f1, v, a, d, type = 'sine') { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + a + d); env(g, t, a, v, d); o.connect(g); g.connect(out); o.start(t); o.stop(t + a + d + .05); }
    const go = (f) => (...a) => { if (ok() && ctx()) f(c.currentTime, ...a); };
    return {
      ok, whoosh: go((t, p) => noise(t, 500, 2400, 1.6, .05 + .22 * p, .12, .14)),
      hit: go((t, k, p, lie) => { if (k === 'Putter') { tone(t, 1500, 900, .16 + .1 * p, .001, .05, 'triangle'); noise(t, 2600, 1200, 2, .08, .001, .03); return; } const w = k === 'Bois' || k === 'Hybride'; tone(t, w ? 1250 : 1850, w ? 620 : 1100, .3 + .25 * p, .001, w ? .16 : .08, 'triangle'); noise(t, w ? 3400 : 2600, 700, .9, .35 + .3 * p, .001, .06); if (lie === 'sand') noise(t, 1500, 300, .7, .6, .004, .25); else if (!w || lie === 'rough') noise(t, 620, 160, .8, .25 + .2 * p, .002, .12, 'lowpass'); }),
      land: go((t, f, v) => { const g = clamp(v / 18, .04, 1); if (f === 'sand') noise(t, 900, 220, .8, .5 * g, .003, .2); else if (f === 'path') { tone(t, 1300, 800, .3 * g, .001, .05, 'triangle'); noise(t, 3000, 1500, 2, .25 * g, .001, .04); } else noise(t, f === 'rough' ? 420 : 300, 90, .8, .55 * g, .003, .12, 'lowpass'); }),
      wood: go((t, v) => { tone(t, 330, 140, .4 * clamp(v / 15, .1, 1), .002, .12, 'triangle'); noise(t, 1500, 500, 1.4, .4 * clamp(v / 15, .1, 1), .001, .07); }), leaf: go((t) => noise(t, 3800, 2200, .9, .16, .02, .16)), pin: go((t) => { tone(t, 900, 860, .25, .001, .35, 'triangle'); noise(t, 4200, 2600, 4, .12, .001, .05); }),
      clack: go((t, v) => { const g = clamp(v / 6, .08, 1); tone(t, 2300, 1500, .4 * g, .001, .04, 'triangle'); noise(t, 4200, 2200, 2.5, .3 * g, .001, .03); }), splash: go((t) => { noise(t, 900, 240, 1, .6, .006, .42); noise(t + .06, 2800, 900, 1.5, .22, .02, .5); tone(t + .04, 420, 140, .12, .01, .2); }), cup: go((t) => { [0, .07, .125, .17].forEach((d, i) => { tone(t + d, 760 - i * 60, 520 - i * 40, .3 / (i + 1), .001, .06, 'triangle'); noise(t + d, 1600, 700, 3, .16 / (i + 1), .001, .04); }); }),
      res: go((t, d) => { const n = d <= -2 ? [523, 659, 784, 1047, 1319] : d === -1 ? [523, 659, 784, 1047] : d === 0 ? [523, 659, 784] : d === 1 ? [494, 440] : [440, 392, 330]; n.forEach((f, i) => { tone(t + i * .11, f, f, .13, .01, .4, 'triangle'); tone(t + i * .11, f * 2, f * 2, .03, .01, .3); }); if (d < 0) for (let i = 0; i < 26; i++) noise(t + .15 + Math.random() * 1.1, 1600 + Math.random() * 900, 1100, 2.5, .07, .002, .03); }),
      bump: go((t, v) => { noise(t, 300, 80, .8, clamp(v / 6, .1, .7), .003, .16, 'lowpass'); tone(t, 140, 70, clamp(v / 8, .08, .4), .003, .14); }), door: go((t) => { noise(t, 700, 300, 1.5, .2, .004, .07); tone(t + .05, 220, 160, .12, .004, .08, 'triangle'); }), ui: go((t) => tone(t, 880, 880, .05, .002, .05, 'triangle')),
      motor(v) { if (!ok() || v === null) { if (mot) { const m = mot; mot = null; m.g.gain.setTargetAtTime(.0001, c.currentTime, .08); setTimeout(() => { try { m.o.stop(); m.p.stop(); m.n.stop(); } catch (e) { } }, 500); } return; } if (!ctx()) return; if (!mot) { const o = c.createOscillator(), p = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter(), n = c.createBufferSource(), nf = c.createBiquadFilter(), ng = c.createGain(); o.type = 'sawtooth'; p.type = 'triangle'; f.type = 'lowpass'; f.frequency.value = 520; g.gain.value = .0001; n.buffer = nb; n.loop = true; nf.type = 'lowpass'; nf.frequency.value = 260; ng.gain.value = .3; o.connect(f); p.connect(f); f.connect(g); n.connect(nf); nf.connect(ng); ng.connect(g); g.connect(out); o.start(); p.start(); n.start(); mot = { o, p, g, n, f }; } const k = Math.abs(v), t = c.currentTime; mot.o.frequency.setTargetAtTime(58 + k * 17, t, .08); mot.p.frequency.setTargetAtTime(174 + k * 52, t, .08); mot.f.frequency.setTargetAtTime(380 + k * 90, t, .1); mot.g.gain.setTargetAtTime(k < .15 ? .004 : .02 + k * .0075, t, .1); },
      ambient() { if (!ok()) { if (amb) { clearInterval(amb.t); amb.s.stop(); amb = null; } return; } if (amb || !ctx()) return; const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain(); s.buffer = nb; s.loop = true; s.playbackRate.value = .6; f.type = 'lowpass'; f.frequency.value = 360; g.gain.value = .03; l.frequency.value = .11; lg.gain.value = .016; l.connect(lg); lg.connect(g.gain); l.start(); s.connect(f); f.connect(g); g.connect(out); s.start(); amb = { s, t: setInterval(() => { if (document.hidden || !ok() || Math.random() < .45) return; const t = c.currentTime, b = 2300 + Math.random() * 1900, n = 2 + Math.floor(Math.random() * 4); for (let i = 0; i < n; i++) tone(t + i * .13, b * (1 + Math.random() * .12), b * (.9 + Math.random() * .25), .012 + Math.random() * .012, .012, .07); }, 2600) }; },
      unlock() { if (ok()) ctx(); }, on(v) { soundOn = v; if (v) try { localStorage.setItem('mg_sound', 'true'); } catch (e) { } },
      sleep(h) { if (c) { if (h) c.suspend(); else c.resume(); } },
    };
  })();

  // ── Modèles et avatars ──
  const MS = { cart: RD.mesh(SC.cart()), wheel: RD.mesh(SC.wheel()), steer: RD.mesh(SC.steer()), pole: RD.mesh(SC.flagPole()), cloth: RD.mesh(SC.flagCloth()), cup: RD.mesh(SC.cup()), arrow: RD.mesh(SC.arrow()), man: SC.SKINS.map((v) => RD.mesh(SC.golfer(v))), club: CL.map((c) => RD.mesh(SC.club(c.id))) };
  /** Avatar : w marcheur, c voiturette, in au volant, balle affichée b, tampon réseau buf. */
  let AV = []; const rotI = () => [1, 0, 0, 0, 1, 0, 0, 0, 1];
  function avatars() { AV = G.P.map((p, i) => { const s = slot(i); return { w: MV.newWalker(W, s[0], s[1], s[2]), c: null, in: false, R: rotI(), buf: [] }; }); if (cartOn()) AV.forEach((a, i) => { if (!players[i].ai) a.c = parked(i, holeAt(G.h)); }); }
  /** Place d'attente au départ : sur le côté, en retrait. */
  function slot(i, h = holeAt(G.h)) { const t = h.tee, s = Math.sin(t.yaw), k = Math.cos(t.yaw), u = h.side * (3.4 + (i % 4) * .9), v = -1.5 - Math.floor(i / 4) * 1.2 - (i % 2) * .5; return [t.x + s * v - k * u, t.z + k * v + s * u, t.yaw - h.side * .9]; }
  /** Stationnement au bord du chemin, les voiturettes l'une derrière l'autre. */
  function parked(i, h) { const p = W.paths.find((q) => q.hole === h.i && Math.hypot(q[0][0] - h.park[0], q[0][1] - h.park[1]) < 3) || W.paths[0], n = p.length, k = Math.min(n - 2, 1 + i), a = p[k], b = p[k + 1], yaw = Math.atan2(b[0] - a[0], b[1] - a[1]); return i < 2 || n > i + 3 ? MV.newCart(W, a[0], a[1], yaw) : near(a[0], a[1], i) || MV.newCart(W, a[0], a[1], yaw); }
  /** Endroit libre et autorisé pour une voiturette autour d'un point, avec de la place pour manœuvrer. */
  function near(x, z, i = 0, r0 = 3.5) { const I = W.holes.find((h) => h.isle && Math.hypot(x - h.green.x, z - h.green.z) < h.green.r + 14); if (I) { x = I.gpark[0]; z = I.gpark[1]; }   // un green en île se rejoint à pied : la voiturette attend sur la rive
    for (const [gap, room] of [[2.2, 2.5], [.9, 1.5]]) for (let r = r0; r < 40; r += 1.5) for (let k = 0; k < 16; k++) { const a = (k + i * .37) * TAU / 16, u = x + Math.cos(a) * r, v = z + Math.sin(a) * r, y = W.ground(u, v), g = W.grad(u, v); if (Math.hypot(g[0], g[1]) > .4 || W.waterSd(u, v) < 3 || [[0, 0], [gap, 0], [-gap, 0], [0, gap], [0, -gap]].some(([p, q]) => MV.banned(W, u + p, v + q, y).d > 0)) continue; if (MV.push(W, [u, v], room, y, AV.filter((o) => o.c).flatMap((o) => MV.discs(o.c)))) continue; return MV.newCart(W, u, v, Math.atan2(u - x, v - z)); } return null; }

  // ── HUD ──
  function hud() {
    if (!G || !H) return; const i = G.cur >= 0 ? G.cur : me, p = G.P[i], pg = $('hProg'), n = Math.max(G.n, G.h + 1); $('hMap').textContent = W.c.name; $('hHole').textContent = G.h < G.n ? `${G.h + 1}/${G.n}` : `+${G.h - G.n + 1}`; $('hPar').textContent = H.par; $('hStr').textContent = p.c + (shot && shot.i === i && shot.ph !== 'swing' && !shot.res ? 1 : 0);
    $('hWho').textContent = MULTI ? (i === me ? 'Toi' : players[i].name) : 'Score'; $('hTot').textContent = A.rel(relOf(p)); if (pg.childElementCount !== n) pg.innerHTML = '<i></i>'.repeat(n); Array.prototype.forEach.call(pg.children, (e, k) => { e.className = G.ph === 'end' || k < G.h ? 'done' : k === G.h ? 'cur' : ''; }); board();
  }
  function board() {
    const el = $('board'); if (!MULTI) return; const hd = mk('div', 'hd'); hd.append(mk('i'), mk('span', '', 'Joueur'), mk('em', '', 'Trou'), mk('em', '', 'Coups'), mk('b', '', 'Total'));
    el.replaceChildren(hd, ...players.map((pl, k) => { const p = G.P[k], out = !list().includes(k), r = mk('div', G.ph === 'play' && k === G.cur ? 'on' : p.d || out ? 'dn' : ''), i = mk('i'); i.style.background = PC[k % 8]; r.append(i, mk('span', '', k === me ? `${pl.name}` : pl.name), mk('em', '', p.d ? '⛳' : out ? '–' : `${Math.round(dCup(k))} m`), mk('em', '', p.c), mk('b', '', A.rel(relOf(p)))); return r; }));
  }
  let tt = 0; function toast(t, ms = 1600) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), ms); }
  let modal = null; function openModal(id) { for (const m of document.querySelectorAll('.modal')) m.hidden = m.id !== id; modal = id; release(); cancelG(); keys.clear(); }
  function closeModal() { for (const m of document.querySelectorAll('.modal')) m.hidden = true; modal = null; last = performance.now(); }
  const turnText = () => (G.tie ? 'Trou supplémentaire · ' : '') + (G.cur === me ? 'À ton tour' : `Au tour de ${players[G.cur].name}`);
  /** Tableau des coups : trous terminés, trou en cours, totaux. */
  function table(el) {
    const t = mk('table'), n = Math.max(G.n, ...G.P.map((p) => p.s.length), G.ph === 'end' ? 0 : G.h + 1), row = (c, a, f) => { const r = mk('tr', c); r.append(mk(c === 'h' ? 'th' : 'td', 'k', a)); for (let i = 0; i < n; i++) { const [x, k] = f(i); r.append(mk(c === 'h' ? 'th' : 'td', k, x)); } return r; }, add = (r, x) => { r.append(mk(r.className === 'h' ? 'th' : 'td', 't', x)); return r; };
    t.append(add(row('h', 'Trou', (i) => [i < G.n ? i + 1 : `+${i - G.n + 1}`, i === G.h && G.ph !== 'end' ? 'cur' : '']), 'Total'), add(row('p', 'Par', (i) => [parAt(i), '']), Array.from({ length: G.n }, (x, i) => parAt(i)).reduce((a, b) => a + b, 0)));
    G.P.forEach((p, k) => t.append(add(row(k === me && MULTI ? 'me' : '', players[k].name, (i) => { const v = p.s[i]; if (v === undefined) return [i === G.h && G.ph === 'play' && p.c ? p.c : '–', 'x']; const d = v - parAt(i); return [v, d <= -2 ? 'eg' : d === -1 ? 'bi' : d === 0 ? '' : d === 1 ? 'bo' : 'db']; }), sumN(p) ? `${sumN(p)} (${A.rel(relOf(p))})` : '–'))); el.replaceChildren(t);
  }

  // ── Sauvegarde : locale (clé golf), ou état de la room écrit par l'hôte ──
  const r2 = (x) => Math.round(x * 100) / 100, r3 = (x) => Math.round(x * 1e3) / 1e3;
  const snap = () => ({ v: 1, g: G.g, id: G.id, map: MAP, n: G.n, cart: G.cart, h: G.h, ph: G.ph, mv: G.mv ? 1 : 0, cur: G.cur, tn: G.tn, w: G.w, tie: G.tie || null, P: G.P.map((p) => ({ s: p.s, c: p.c, b: p.b.map(r3), d: p.d ? 1 : 0, t: p.t ? 1 : 0, y: p.y, r: p.r ? 1 : 0, f: p.f || 0 })) });
  function saveRun() {
    if (!G || !W) return; if (ON) { if (!host) return; const r = room && room.st ? JSON.parse(room.st) : null; if (r && r.k > seq && r.g >= G.g) { host = false; pend = room.st; return; } seq++; seen = seq; out = { st: JSON.stringify(Object.assign(snap(), { k: seq })), state: G.ph === 'end' ? 'ended' : 'playing' }; upd(out); return; }
    const a = AV[me], L = a ? { w: [r2(a.w.x), r2(a.w.z), r2(a.w.yaw)], c: a.c ? [r2(a.c.x), r2(a.c.z), r2(a.c.yaw)] : null, in: a.in, aim: ctrl === 'aim', club: aim.c, y: r3(aim.y), y0: r3(aim.y0), e: r2(aim.e) } : null;
    M.store.patch({ run: G.ph === 'end' ? null : Object.assign(snap(), { mode: MODE, L, shot: shot && !shot.res ? { id: shot.id, q: shot.q } : null }) });
  }
  function valid(r) {
    try { if (!r || r.v !== 1 || !A.all[+r.map - 1] || !Array.isArray(r.P) || r.P.length !== players.length || !Number.isInteger(r.h) || r.h < 0 || r.h >= r.n + XTRA || !A.lens(r.map).includes(r.n) || !Array.isArray(r.w) || !r.w.every(Number.isFinite)) return false; return r.P.every((p) => p && Array.isArray(p.s) && p.s.every((x) => Number.isInteger(x) && x > 0) && Number.isInteger(p.c) && p.c >= 0 && Array.isArray(p.b) && p.b.length === 2 && p.b.every(Number.isFinite) && (!p.f || (p.f.length === 2 && p.f.every(Number.isFinite)))) && Number.isInteger(r.cur) && r.cur < r.P.length; } catch (e) { return false; }
  }

  // ── Déroulé (hôte) ──
  function newWind() { const w = W.c.wind, s = lerp(w[0], w[1], Math.random()), a = Math.random() * TAU; return [r2(Math.sin(a) * s), r2(Math.cos(a) * s)]; }
  function order() {
    const l = list().filter((i) => !G.P[i].d && !(rounds() && G.P[i].r)); if (!l.length) return -1; const hon = (i) => { const s = G.P[i].s; return s.length ? s[s.length - 1] : 0; };
    return l.sort((a, b) => { const d = dCup(b) - dCup(a); return Math.abs(d) > .4 ? d : hon(a) - hon(b) || a - b; })[0];
  }
  function newGame(n, cart) { G = { g: (G ? G.g : 0) + 1, id: '', n, cart: !!cart, h: 0, ph: 'play', mv: 0, cur: 0, tn: 0, w: [0, 0], tie: null, P: players.map(() => ({ s: [], c: 0, b: [0, 0], d: 0, t: 0, r: 0, f: 0 })) }; G.id = ON ? `${cfg.roomCode}.${G.g}` : Date.now().toString(36); end = null; H = holeAt(0); avatars(); startHole(0); }
  function startHole(h) {
    G.h = h; H = holeAt(h); G.w = newWind(); G.ph = 'play'; G.mv = 0; const x = H.tee.x + Math.sin(H.tee.yaw) * 1.2, z = H.tee.z + Math.cos(H.tee.yaw) * 1.2; G.P.forEach((p) => { p.c = 0; p.d = 0; p.t = 0; p.r = 0; p.f = 0; p.b = [r3(x), r3(z)]; }); G.P.forEach((p, i) => { if (!list().includes(i)) p.d = 1; }); G.cur = order(); G.tn++; onHole(); saveRun();
  }
  /** Le coup est terminé : pénalités, balle replacée, joueur suivant. */
  function resolve() {
    const s = shot, p = G.P[s.i], b = s.b; s.res = true; p.c++; p.r = 1; p.f = p.t ? s.from.map(r3) : 0; p.t = 1;
    if (b.s === 'cup') { p.d = 1; p.b = H.cup.slice(); } else if (b.s === 'water' || b.s === 'ob') { p.c++; p.b = P.drop(W, b, H); } else p.b = [b.x, b.z]; p.b = p.b.map(r3); const l = Math.hypot(p.b[0] - s.from[0], p.b[1] - s.from[1]); p.y = r3(b.s !== 'ob' && l > .3 ? Math.atan2(p.b[0] - s.from[0], p.b[1] - s.from[1]) : s.dir);   // même position au millimètre chez tous les joueurs
    for (const o of s.o) if (o.b.m) { const q = G.P[o.i]; if (o.b.s === 'cup') { q.d = 1; q.b = H.cup.slice(); } else if (o.b.s === 'rest') q.b = [o.b.x, o.b.z]; q.b = q.b.map(r3); }   // balle chassée à l'eau ou hors limites : elle revient à sa place, sans pénalité
    if (!p.d && p.c >= H.par + LIMIT) { p.c = H.par + LIMIT; p.d = 1; } G.cur = order(); G.tn++; if (G.cur < 0) { if (list().every((i) => G.P[i].d)) holeDone(); else endRound(); } saveRun();
  }
  /** Tout le monde a joué : chacun rejoint sa balle, sauf si elles sont toutes à quelques pas. */
  function endRound() { if (G.P.some((p, i) => !p.d && !auto(i) && !close(i))) G.mv = 1; else newRound(); }
  function newRound() { G.mv = 0; G.P.forEach((p) => { p.r = 0; }); G.cur = order(); }
  const close = (i) => { const p = G.P[i], f = p.f || [H.tee.x, H.tee.z]; return Math.hypot(p.b[0] - f[0], p.b[1] - f[1]) < NEAR; };
  function holeDone() {
    for (const i of list()) G.P[i].s.push(G.P[i].c); G.cur = -1; G.ph = 'next'; if (G.h + 1 < G.n) return;
    if (!MULTI) { G.ph = 'end'; return; } let l = G.tie; if (!l) { const m = Math.min(...G.P.map(sumN)); l = G.P.map((p, i) => i).filter((i) => sumN(G.P[i]) === m); } else { const m = Math.min(...l.map((i) => G.P[i].c)); l = l.filter((i) => G.P[i].c === m); }
    G.tie = l; if (l.length < 2 || G.h + 1 >= G.n + XTRA) G.ph = 'end';
  }
  /** Carrière : enregistrée dès que les trous de la partie sont finis, une seule fois. */
  function commit() { const p = G.P[me]; if (end || !p || p.s.length < G.n) return; if (store().last === G.id) { end = { pts: 0, best: A.best(MAP), record: false, strokes: sumN(p), low: A.low(MAP), lowRec: false, gain: 0, total: A.total(), opened: [], next: null }; return; } end = A.save(MAP, p.s.slice(0, G.n)); M.store.patch({ last: G.id }); }
  function restart() {
    if (!host) return; closeModal(); const id = pick && A.open(pick) ? pick : MAP, n = id === MAP ? G.n : A.count(id), c = G.cart; pick = null; CF.cart = c; shot = null; const go = () => { if (ON) upd({ mapId: MAP, len: n, shot: null }); else { SS.map = MAP; SS.len = n; try { sessionStorage.setItem('golf', JSON.stringify(SS)); } catch (e) { } M.store.patch({ map: MAP }); } newGame(n, c); }; if (id === MAP) go(); else withMap(id, go);
  }

  // ── Déroulé (chaque joueur) ── ctrl : aim tir, walk déplacement, watch spectateur
  let ctrl = 'watch', shot = null, plan = null, aiT = 0, intro = null, ready = -1, holeT = 0, look = { y: 0, p: .22, t: 9 }, viewT = false, rdy = '', mvT = 0;
  const aim = { c: 0, y: 0, y0: 0, e: 0, p: 0, sx: 0, sy: 0, m: 10, lie: 'tee' };
  function onHole() {
    H = holeAt(G.h); shot = null; plan = null; ready = -1; holeT = 0; viewT = false; AV.forEach((a) => { a.R = rotI(); }); intro = { t: 0, d: H.par === 3 ? 3.6 : 5 }; if (modal === 'mHole') closeModal();
    if (!cartOn()) AV.forEach((a, i) => { const s = slot(i); a.w = MV.newWalker(W, s[0], s[1], s[2]); a.in = false; }); hud(); beginTurn(true); if (!MULTI) toast(`Trou ${G.h + 1} · Par ${H.par} · ${Math.round(H.len)} m`, 2600);
  }
  function beginTurn(first) {
    plan = null; aiT = first ? 1.2 : .5; shot = null; viewT = false; hud(); if (G.ph !== 'play') return; if (G.mv) return roam(); if (rounds()) gather(); if (MULTI && !first) toast(turnText(), 1500); else if (MULTI) toast(`Trou ${G.h + 1} · Par ${H.par} · ${turnText()}`, 2600);
    if (myTurn() && (!free() || (!G.P[me].t && Math.hypot(AV[me].w.x - G.P[me].b[0], AV[me].w.z - G.P[me].b[1]) < 12 && !AV[me].in))) enterAim(); else if (free()) { if (ctrl !== 'walk') enterWalk(); } else { ctrl = 'watch'; ui(); }
  }
  /** Joueur qui a déjà rentré sa balle : il garde sa place, il est peut-être en route vers le départ suivant. */
  const early = (i) => G.P[i].d && !G.P[i].r && !players[i].ai;
  /** Les coups commencent : plus personne ne se déplace, toutes les caméras suivent le tireur. */
  function gather() { if (ctrl === 'walk') { posT = 9; pubPos(0); release(); keys.clear(); jend(); } AV.forEach((a, i) => { if (players[i].ai) return; if (a.c) a.c.v = 0; a.w.v = 0; if (!early(i)) a.in = false; }); act = null; }
  /** Les coups sont joués : chacun reprend son personnage, tourné vers sa balle ou le départ suivant. */
  function roam() { const a = AV[me], g = goal(); rdy = ''; mvT = 0; posT = 9; AV.forEach((o) => { o.key = ''; o.buf = []; }); if (!a.in && g && !early(me)) a.w = MV.newWalker(W, a.w.x, a.w.z, Math.atan2(g.x - a.w.x, g.z - a.w.z)); if (G.ph !== 'play') return; enterWalk(); toast(goalText(), 2400); }
  const goalText = () => { const g = goal(); return !g ? 'Trou terminé' : g.k === 'tee' ? `Direction : départ du trou ${g.n || 'supplémentaire'}` : close(me) ? 'Ta balle est juste là' : 'Rejoins ta balle'; };
  function enterAim(y = facing(me)) { ctrl = 'aim'; release(); const p = G.P[me], b = p.b; aim.lie = W.surf(b[0], b[1]); if (!p.t) aim.lie = 'tee'; const d = dCup(me); aim.m = P.puttMax(d); aim.c = suggest(d, aim.lie); aim.y = aim.y0 = wrap(y); aim.e = 0; aim.p = 0; aim.sx = aim.sy = 0; spinUI(); ui(); }
  function enterWalk() { ctrl = 'walk'; const a = AV[me]; look.y = a.in ? a.c.yaw : a.w.yaw; look.p = .2; look.t = 9; viewT = false; ui(); }
  /** Club conseillé : le plus court qui atteint le trou, sinon le plus long jouable de cette position. */
  function suggest(d, lie) { if (lie === 'green' || (lie === 'fringe' && d < 14)) return PT; if (lie === 'sand' && d < 75) return 8; for (let c = PT - 1; c >= 0; c--) { if (c === 0 && lie !== 'tee') continue; if (c < 4 && (lie === 'rough' || lie === 'sand')) continue; if (P.reach(c, lie) >= d * .99) return c; } return lie === 'tee' ? 0 : lie === 'rough' || lie === 'sand' ? 4 : 1; }
  /** Orientation quand un joueur se met à la balle : droit devant au départ, puis sur la ligne de son dernier coup, côté trou. */
  function facing(i) { const p = G.P[i]; if (!p.t || !Number.isFinite(p.y)) return H.tee.yaw; return Math.cos(Math.atan2(H.cup[0] - p.b[0], H.cup[1] - p.b[1]) - p.y) < 0 ? wrap(p.y + Math.PI) : p.y; }
  const shotQ = () => ({ c: aim.c, y: r3(aim.y), e: aim.c === PT ? 0 : r2(aim.e), p: r3(aim.p), m: aim.m, sx: r2(aim.sx), sy: r2(aim.sy) });
  function shoot() {
    if (!myTurn() || shot || ctrl !== 'aim' || (ON && mine === tid())) return; const q = shotQ(), er = P.error(q.c, q.p, aim.lie, Math.random); q.ny = Math.round(er.ny * 1e5) / 1e5; q.np = Math.round(er.np * 1e5) / 1e5; intro = null; viewT = false;
    if (!host) { mine = tid(); sent = Object.assign({ tid: mine }, q); upd({ [`players/${N.F.uid}/act`]: sent }); reT = 0; } fire(me, q);
  }
  /** Lance le geste : la balle part au contact. Même calcul chez tous les joueurs. */
  function fire(i, q) { const p = G.P[i]; const o = G.P.map((x, k) => ({ i: k, b: P.rest(W, x.b[0], x.b[1]) })).filter(({ i: k }) => k !== i && G.P[k].t && !G.P[k].d); shot = { id: tid(), i, q, o, ph: 'swing', t: 0, T: q.c === PT ? 1.15 : 1.5, b: P.rest(W, p.b[0], p.b[1]), lie: p.t ? W.surf(p.b[0], p.b[1]) : 'tee', acc: 0, trail: [], tm: 0, res: false, d0: dCup(i), dir: q.y, from: p.b.slice(), w: 0 }; shot.all = [shot.b, ...o.map((x) => x.b)]; lastShot = shot.id; plan = null; if (host && ON) upd({ shot: { id: shot.id, q } }); else if (!ON) saveRun(); ui(); hud(); }
  const club = () => CL[aim.c];

  // ── Boucle ──
  let T = 0, fdt = 0; const keys = new Set(), joy = { x: 0, y: 0, id: null };
  function update(dt) {
    if (!G || !W) return; if (!live || !(dt > 1e-5)) return; T += dt;
    if (ON && !host) { if (pend && !(shot && (shot.ph !== 'done' || shot.tm < .5))) { const p = pend; pend = null; apply(p); } const s = room && room.shot; if (s && G.ph === 'play' && !shot && s.id === tid() && lastShot !== s.id && okQ(s.q)) fire(G.cur, s.q); }
    if (intro && (intro.t += dt / intro.d) >= 1) intro = null;
    if (host && G.ph === 'play' && !shot && G.cur >= 0) {
      if (auto(G.cur)) aiTurn(dt); else if (ON && G.cur !== me) { const m = member(G.cur), a = m && m.act; if (a && a.tid === tid() && okQ(a)) fire(G.cur, cleanQ(a)); }
    }
    if (shot) stepShot(dt); if (ctrl === 'walk') control(dt); remote(dt); pubAim(dt); resend(dt); if (cartOn() || MODE === 'ia' || ON) standins();
    if (G.ph === 'next' && host) { holeT += dt; if (!cartOn() && MULTI && holeT > (ON ? 9 : 14)) nextHole(); if (cartOn() && everyoneReady()) nextHole(); }
    if (G.mv && host && (mvT = late().length ? 0 : mvT + dt) > .8) { newRound(); G.tn++; beginTurn(); saveRun(); }
  }
  /** Joueurs attendus à leur balle. */
  const late = () => G.mv ? players.map((p, i) => i).filter((i) => !G.P[i].d && !auto(i) && !close(i) && (i === me ? rdy : (member(i) || {}).tee) !== tid()) : [];
  /** Visée partagée avec les autres joueurs, seulement quand elle change. */
  let aT = 0, aSig = ''; function pubAim(dt) { if (!ON || ctrl !== 'aim' || shot || (aT += dt) < .18) return; aT = 0; const s = `${tid()}|${r3(aim.y)}|${aim.c}`; if (s === aSig) return; aSig = s; upd({ [`players/${N.F.uid}/aim`]: { tid: tid(), y: r3(aim.y), c: aim.c } }); }
  const okQ = (q) => q && Number.isInteger(q.c) && CL[q.c] && ['y', 'p'].every((k) => Number.isFinite(q[k])), cleanQ = (a) => ({ c: a.c, y: wrap(+a.y), e: clamp(+a.e || 0, CL[a.c].da[0], CL[a.c].da[1]), p: clamp(+a.p, 0, 1), m: clamp(+a.m || 30, 4, 45), sx: clamp(+a.sx || 0, -1, 1), sy: clamp(+a.sy || 0, -1, 1), ny: clamp(+a.ny || 0, -.12, .12), np: clamp(+a.np || 0, -.1, .1) });
  function nextHole() { if (G.ph === 'next') startHole(G.h + 1); }
  const everyoneReady = () => players.every((p, i) => { if (auto(i) || (G.tie && !G.tie.includes(i) && i !== me)) return true; if (i === me) return ready === G.h + 1; const m = member(i); return !!m && m.tee === `${G.g}.${G.h + 1}`; });
  function aiTurn(dt) {
    if ((aiT -= dt) > 0 || intro) return; const p = G.P[G.cur];
    if (!plan) { plan = { g: M.ai.plan(W, H, P.rest(W, p.b[0], p.b[1]), G.w, MODE === 'ia' ? M.world.hash(parseInt(G.id, 36) % 1e6, G.cur, 3) : 0), q: null, t: 0 }; }
    if (!plan.q) { const t0 = performance.now(); while (performance.now() - t0 < 7) { const r = plan.g.next(); if (r.done) { plan.q = r.value; break; } } return; } plan.t += dt; if (plan.t > 1.1) { const q = plan.q; q.y = r3(q.y); q.p = r3(q.p); q.e = r2(q.e); q.m = q.m || 30; fire(G.cur, q); }
  }
  const LIEN = { tee: 'départ', fair: 'fairway', semi: 'semi-rough', rough: 'rough', sand: 'bunker', green: 'green', fringe: 'bord du green', path: 'chemin', ob: 'hors limites', water: 'eau' };
  function stepShot(dt) {
    const s = shot, hit = s.q.c === PT ? SC.PHIT : SC.HIT; s.t += dt / s.T; s.w += dt;
    if (s.ph === 'swing') { if (!s.wh && s.t > hit - .14 && s.q.c !== PT) { s.wh = true; SFX.whoosh(s.q.p); } if (s.t >= hit) { s.ph = 'fly'; s.w = 0; P.strike(W, s.b, s.q, s.lie); SFX.hit(CL[s.q.c].kind, s.q.p, s.lie); if (s.lie === 'sand') burst(s.b, 46, [.86, .76, .55], 3.4); else if (s.q.c !== PT && s.lie !== 'tee') burst(s.b, 14, [.24, .36, .12], 2.6); hud(); } return; }
    if (s.ph === 'fly') {
      s.acc += dt * (s.fast || 1); let n = 0; const moving = () => s.all.some((b) => b.s === 'fly');
      while (s.acc >= P.DT && moving() && n++ < 4000) { const k = P.group(W, s.all, H, G.w); s.acc -= P.DT; if (k) clash(s, k); for (const b of s.all) { if (b.ev) event(b); if (b.rim) { b.rim = 0; if (T - (s.rt || 0) > .15) { s.rt = T; SFX.cup(); } } } }
      if (!moving()) { s.ph = 'done'; s.tm = 0; s.acc = 0; landed(s); }
      return;
    }
    s.tm += dt; if (s.tm > (s.b.s === 'cup' ? 1.5 : s.b.s === 'rest' ? 1.15 : 1.7)) { if (!s.res && host) resolve(); if (s.res || host) after(s); }
  }
  const of = (i) => /^[aeiouyàâéèêîôh]/i.test(players[i].name) ? `d’${players[i].name}` : `de ${players[i].name}`;
  /** Deux balles se touchent. */
  function clash(s, k) { SFX.clack(k.v); if (k.i || k.v < .1 || s.hit === k.j) return; s.hit = k.j; const j = s.o[k.j - 1].i, it = j === me ? 'ta balle' : `la balle ${of(j)}`; toast(s.i === me ? `Tu touches ${it} !` : `${players[s.i].name} touche ${it} !`, 1500); }
  /** Balle affichée d'un joueur pendant un coup : la sienne s'il tire, ou si un choc l'a déplacée. */
  const ballNow = (i) => { if (!shot || shot.ph === 'swing') return null; if (shot.i === i) return shot.b; const o = shot.o.find((x) => x.i === i); return o && o.b.m ? o.b : null; };
  /** Message et effets à l'arrêt de la balle. */
  function landed(s) {
    const b = s.b, d = Math.hypot(b.x - H.cup[0], b.z - H.cup[1]), who = s.i === me ? '' : players[s.i].name + ' · ';
    if (b.s === 'cup') { SFX.cup(); const n = G.P[s.i].c + 1; toast(who + (n === 1 ? 'Trou en un !' : 'Dans le trou !'), 1700); if (n < H.par) confetti(H.cup[0], H.cupY, H.cup[1]); } else if (b.s === 'water' && b.rock) toast(who + 'Dans les rochers : 1 coup de pénalité', 2200); else if (b.s === 'water') { SFX.splash(); for (let k = 0; k < 60; k++) parts.push(part([b.wxp, .05, b.wzp], [(Math.random() - .5) * 2.4, 2 + Math.random() * 4, (Math.random() - .5) * 2.4], [.8, .9, .95], .5 + Math.random() * .5, .05 + Math.random() * .06)); toast(who + 'À l’eau : 1 coup de pénalité', 2200); } else if (b.s === 'ob') toast(who + 'Hors limites : 1 coup de pénalité', 2200);
    else toast(`${who}${s.q.c === PT ? '' : Math.round(Math.hypot(b.x - s.from[0], b.z - s.from[1])) + ' m · '}${LIEN[W.surf(b.x, b.z)]} · ${d < 10 ? num(d) : Math.round(d)} m du trou`, 1900); if (s.i === me && b.s === 'rest' && navigator.vibrate) try { navigator.vibrate(12); } catch (e) { }
    for (const o of s.o) if (o.b.m && o.b.s !== 'rest') { const it = o.i === me ? 'Ta balle' : `La balle ${of(o.i)}`; if (o.b.s === 'cup') { SFX.cup(); toast(`${it} tombe dans le trou !`, 2200); } else toast(`${it} est replacée, sans pénalité`, 2200); }
  }
  /** Suite du coup, une fois l'état connu : déplacement, coup suivant ou fin du trou. */
  function after(s) {
    const mineShot = s.i === me; if (mineShot && cartOn() && !ON) { const a = AV[me], g = stance(s.from, s.dir, s.q.c); const b = G.P[me].b; a.w = MV.newWalker(W, g[0], g[1], G.P[me].d ? s.dir : Math.atan2(b[0] - g[0], b[1] - g[1])); a.in = false; } shot = null; viewT = false;
    if (G.ph === 'play') { if (mineShot && cartOn() && !ON && !G.P[me].d) enterWalk(); beginTurn(); } else showHole(); if (ON || MODE !== 'ia') saveLocal();
  }
  let out = null, sent = null, reT = 0;
  /** Écriture perdue (réseau instable) : l'état de l'hôte, le tir ou l'arrivée au départ sont renvoyés tant que la room ne les contient pas. */
  function resend(dt) {
    if (!ON || !room || (reT += dt) < 2.5) return; reT = 0; const m = member(me) || {};
    if (host) { if (out && (!room.st || JSON.parse(room.st).k < seq)) upd(out); } else if (sent && G.ph === 'play' && sent.tid === tid() && (m.act || {}).tid !== sent.tid) upd({ [`players/${N.F.uid}/act`]: sent });
    if (cartOn() && G.ph === 'next' && ready === G.h + 1 && m.tee !== `${G.g}.${ready}`) upd({ [`players/${N.F.uid}/tee`]: `${G.g}.${ready}` }); if (G.mv && rdy === tid() && m.tee !== rdy) upd({ [`players/${N.F.uid}/tee`]: rdy });
  }
  let saveT = 0; const saveLocal = () => { if (!ON) saveRun(); };
  function showHole() {
    hud(); commit(); const p = G.P[me], out = G.tie && !G.tie.includes(me) && G.h >= G.n, par = H.par, n = p.c; release();
    if (G.ph === 'end') { if (MULTI) showRank(); else showEnd(); return; }
    $('oHole').textContent = `Trou ${G.h < G.n ? G.h + 1 : 'supplémentaire'} · Par ${par}`; $('oLab').textContent = out ? 'Trou terminé' : A.label(par, n); $('oStr').textContent = out ? '' : plu(n, 'coup'); if (!out) SFX.res(n - par);
    $('oSub').textContent = `${G.tie ? 'Égalité en tête : trou supplémentaire. ' : `Total ${A.rel(relOf(p))} après ${plu(p.s.length, 'trou')}. `}${cartOn() ? 'Rejoins le départ suivant avec ta voiturette.' : ''}`; $('oRank').replaceChildren(...(MULTI ? ranking().map((r) => rankRow(r)) : []));
    const b = $('bGo'); b.disabled = !cartOn() && !host; b.textContent = b.disabled ? 'En attente de l’hôte' : 'Continuer'; openModal('mHole'); if (cartOn()) { if (ON) roam(); ctrl = 'walk'; ui(); }
  }
  $('bGo').onclick = () => { closeModal(); if (cartOn()) { enterWalk(); toast(goalText(), 2400); } else if (host) nextHole(); };

  // ── État reçu de l'hôte ──
  function apply(src) {
    const o = typeof src === 'string' ? JSON.parse(src) : src; if (!valid(o)) return; const first = !G, b0 = G ? [G.g, G.h, G.tn, G.ph, G.cart].join() : '', step = () => {
      const gg = G ? G.g : -1, hh = G ? G.h : -1, pp = G ? G.ph : '', cc = G ? G.cart : null; if (gg !== o.g) end = null; G = { g: o.g, id: o.id, n: o.n, cart: o.cart, h: o.h, ph: o.ph, mv: o.mv ? 1 : 0, cur: o.cur, tn: o.tn, w: o.w, tie: o.tie || null, P: o.P.map((p) => ({ s: p.s || [], c: p.c, b: p.b, d: p.d, t: p.t, y: p.y, r: p.r, f: p.f })) }; seq = seen = o.k || seq; H = holeAt(G.h); if (first || gg !== G.g || !AV.length) avatars(); if (first) comeBack(); commit(); const over = shot && shot.id !== tid(); if (over) shot.res = true; if (modal === 'mWait' || (modal === 'mRank' && G.ph !== 'end')) closeModal();
      if (!first && cc !== G.cart) cartChanged(); if (G.ph === 'play') { if (first || gg !== G.g || hh !== G.h) { onHole(); if (G.P.some((p) => p.c)) intro = null; } else if (over) after(shot); else if (!shot && b0 !== [G.g, G.h, G.tn, G.ph, G.cart].join()) beginTurn(); } else if (pp !== G.ph || first) { if (shot) after(shot); else showHole(); } hud();
    }; if (o.map !== MAP) withMap(o.map, step); else step();
  }
  /** Retour dans la room : personnage et voiturette là où on les avait laissés. */
  function comeBack() { const a = AV[me], o = (member(me) || {}).pos, f = G.P[me].f; if (!cartOn() || !Array.isArray(o) || !o.every(Number.isFinite) || Math.floor(o[9] / 1e4) !== G.g) return; a.c = MV.newCart(W, o[6], o[7], o[8]); if (o[9] === stamp() || early(me)) { a.w = MV.newWalker(W, o[1], o[2], o[3]); a.in = o[0] === 1; } else if (f) a.w = MV.newWalker(W, f[0], f[1], 0); }
  /** Passage voiturette ↔ classique en cours de partie : personne ne perd sa balle ni son score. */
  function cartChanged() { AV.forEach((a, i) => { if (players[i].ai) return; if (cartOn()) { const b = G.P[i].t ? G.P[i].b : null, s = b ? [b[0], b[1]] : slot(i); if (b) a.w = MV.newWalker(W, b[0] + 1.2, b[1], 0); a.in = false; a.c = near(s[0], s[1], i, 4) || parked(i, H); } else { a.c = null; a.in = false; } }); act = null; if (!cartOn()) { SFX.motor(null); if (ctrl === 'walk') release(); if (G.ph === 'play' && !shot) { ctrl = 'watch'; if (myTurn()) enterAim(); } else if (G.ph === 'next') { if (ctrl === 'walk') { ctrl = 'watch'; if (host) nextHole(); } } } else if (G.ph === 'play' && free() && !myTurn()) enterWalk(); ui(); }
  function setCart(v) { if (!host || MODE === 'ia' || G.cart === v) return; if (ON && G.ph === 'play') { const m = G.mv, c = G.cur; newRound(); if (m) G.tn++; else G.cur = c; } G.cart = v; CF.cart = v; if (!ON) { SS.cart = v; M.store.patch({ cart: v }); try { sessionStorage.setItem('golf', JSON.stringify(SS)); } catch (e) { } } else upd({ cart: v }); cartChanged(); hud(); saveRun(); toast(v ? 'Voiturette activée' : 'Mode classique', 1500); }

  // ── Déplacements : à pied et en voiturette ──
  const goal = () => { const p = G.P[me]; if (G.ph === 'next' || (p.d && !G.tie)) { const last1 = G.h + 1 >= G.n && !G.tie; if (last1 && G.ph !== 'next') return null; const h = holeAt(G.h + 1), x = h.tee.x, z = h.tee.z; return { k: 'tee', x, z, n: G.h + 1 < G.n ? G.h + 2 : null }; } return p.d ? null : { k: 'ball', x: p.b[0], z: p.b[1] }; };
  let act = null;
  function control(dt) {
    const a = AV[me], others = AV.flatMap((o) => (o.c && o !== a && (o.in || !(a.ghost > T)) ? MV.discs(o.c) : [])), fx = Math.sin(look.y), fz = Math.cos(look.y), k = (x, y) => (keys.has(x) || keys.has(y) ? 1 : 0); let u = k('d', 'arrowright') - k('a', 'arrowleft'), v = k('w', 'arrowup') - k('s', 'arrowdown'); if (keys.has('q') && !keys.has('a')) u -= 1; if (keys.has('z') && !keys.has('w')) v += 1; if (joy.id !== null) { u = joy.x; v = -joy.y; } if (modal) u = v = 0; look.t += dt;
    const n = Math.max(1, Math.round(dt * 120)), h = dt / n; let ev = { hit: 0, zone: '' };
    if (a.in) { for (let i = 0; i < n; i++) { const e = MV.drive(W, a.c, { t: clamp(v, -1, 1), s: clamp(-u, -1, 1) }, h, others); if (e.hit > ev.hit) ev.hit = e.hit; if (e.zone) ev.zone = e.zone; } a.w.x = a.c.x; a.w.z = a.c.z; a.w.y = a.c.y; a.w.yaw = a.c.yaw; SFX.motor(a.c.v); if (look.t > 1.1 && Math.abs(a.c.v) > 1) look.y = wrap(look.y + wrap(a.c.yaw - look.y) * (1 - Math.exp(-2.4 * dt))); a.jam = Math.abs(v) > .3 && Math.abs(a.c.v) < .5 ? (a.jam || 0) + dt : Math.max(0, (a.jam || 0) - dt * (Math.abs(a.c.v) > 1.5 ? 9 : .2)); if (ev.hit > 1 && T - (a.bt || 0) > .3) { a.bt = T; SFX.bump(ev.hit); } if (Math.abs(a.c.v) > 4 && (a.c.surf === 'rough' || a.c.surf === 'sand') && Math.random() < dt * 30) { const s = Math.random() < .5 ? -.5 : .5; parts.push(part([a.c.x + Math.cos(a.c.yaw) * s - Math.sin(a.c.yaw) * .9, a.c.y + .05, a.c.z - Math.sin(a.c.yaw) * s - Math.cos(a.c.yaw) * .9], [(Math.random() - .5), .6 + Math.random(), (Math.random() - .5)], a.c.surf === 'sand' ? [.82, .72, .5] : [.3, .36, .16], .5, .07)); } }
    else { SFX.motor(null); const l = Math.hypot(u, v) || 1, m = Math.min(1, l), q = { x: (fx * v - fz * u) / l * m, z: (fz * v + fx * u) / l * m, run: keys.has('shift') }; if (a.c) others.push(...MV.discs(a.c)); for (let i = 0; i < n; i++) MV.walk(W, a.w, q, h, others); if (a.c) { a.c.v *= Math.exp(-3 * dt); MV.seat(W, a.c, Math.min(dt, .03)); } }
    if (ev.zone && T - (a.zt || -9) > 3.5) { a.zt = T; toast({ green: 'Les greens sont interdits à la voiturette', eau: 'Impossible de rouler dans l’eau', falaise: 'Bord de la falaise', limite: 'Limite du parcours', départ: 'Les départs sont interdits à la voiturette', pente: 'Pente trop raide pour la voiturette' }[ev.zone], 1800); }
    const g = goal(), d = g ? Math.hypot(g.x - a.w.x, g.z - a.w.z) : 1e9, dc = a.c && !a.in ? Math.hypot(a.c.x - a.w.x, a.c.z - a.w.z) : 1e9; act = null;
    if (a.in) { if (Math.abs(a.c.v) < 3.4) act = { k: 'out', t: g && d < 9 ? (g.k === 'ball' ? 'descendre jouer ta balle' : 'descendre au départ') : 'descendre' }; } else if (g && g.k === 'ball' && d < 3.8 && !ON) act = { k: 'play', t: 'jouer ta balle' }; else if (dc < 2.5) act = { k: 'in', t: 'monter dans la voiturette' };
    if (g && g.k === 'tee' && !a.in && d < 8 && ready !== G.h + 1) { ready = G.h + 1; if (ON) upd({ [`players/${N.F.uid}/tee`]: `${G.g}.${G.h + 1}` }); if (!everyoneReady() || G.ph !== 'next') toast('Départ atteint · en attente des autres joueurs', 3000); }
    if (G.mv && g && g.k === 'ball' && !a.in && d < 3.8 && rdy !== tid()) { rdy = tid(); upd({ [`players/${N.F.uid}/tee`]: rdy }); }
    if (G.mv && !act && !a.in) { const l = late(); if (l.length && !l.includes(me)) act = { k: '', t: `En attente de ${l.map((i) => players[i].name).join(', ')}` }; }
    driveUI(g, d, dc); if ((saveT += dt) > 4) { saveT = 0; saveLocal(); } pubPos(dt);
  }
  function interact() {
    if (!act || !act.k || modal || shot && shot.i === me) return; const a = AV[me]; SFX.door();
    if (act.k === 'in') { a.in = true; a.c.v = 0; look.y = a.c.yaw; look.t = 9; } else if (act.k === 'out') { a.c.v = 0; const s = Math.sin(a.c.yaw), k = Math.cos(a.c.yaw); let best = null; for (const [u, v] of [[1.15, 0], [-1.15, 0], [1.15, -.9], [-1.15, -.9], [0, -2], [0, 2]]) { const x = a.c.x + k * u + s * v, z = a.c.z - s * u + k * v; if (MV.banned(W, x, z, a.c.y, true).d > 0 || P.blocked(W, x, z, .32)) continue; best = [x, z]; break; } if (!best) best = [a.c.x + k * 1.15, a.c.z - s * 1.15]; a.in = false; a.w = MV.newWalker(W, best[0], best[1], a.c.yaw); SFX.motor(null); } else if (act.k === 'play') enterAim(look.y); act = null; posT = 9; saveLocal();
  }
  function callCart() { const a = AV[me]; if (!a.c) return; if (a.in && AV.some((o) => o !== a && o.c && !o.in && Math.hypot(o.c.x - a.c.x, o.c.z - a.c.z) < 4.5)) { a.ghost = T + 6; a.jam = 0; toast('Passage libéré quelques secondes', 1500); return; }   // voiturette garée en travers du chemin
    const c = near(a.w.x, a.w.z, 0, a.in ? 5 : 3.2); if (!c) return; a.c = c; a.jam = 0; posT = 9; if (a.in) { look.y = c.yaw; look.t = 9; } else toast(Math.hypot(c.x - a.w.x, c.z - a.w.z) < 25 ? 'Ta voiturette est là' : 'Ta voiturette t’attend au bout de la passerelle', 1600); }
  $('bCall').onclick = callCart;

  // ── Position des joueurs en ligne : 4 à 5 envois par seconde, seulement en mouvement ──
  const stamp = () => G.g * 1e4 + G.tn;   // date la position : partie et tour
  let posT = 0, posS = ''; function pubPos(dt) { if (!ON || !cartOn() || (posT += dt) < .23) return; posT = 0; const a = AV[me], c = a.c || { x: 0, z: 0, yaw: 0, v: 0, st: 0 }, o = [a.in ? 1 : 0, r2(a.w.x), r2(a.w.z), r2(a.w.yaw), r2(a.in ? c.v : a.w.v), r2(c.st), r2(c.x), r2(c.z), r2(c.yaw), stamp()], s = o.join(); if (s === posS) return; posS = s; upd({ [`players/${N.F.uid}/pos`]: o }); }
  function remote(dt) {
    if (!ON || !cartOn()) return; AV.forEach((a, i) => { if (i === me || players[i].ai) return; const m = member(i), o = m && m.pos; if (!Array.isArray(o) || o.length < 10 || !o.every(Number.isFinite)) return; const key = o.join(); if (Math.floor(o[9] / 1e4) !== G.g) return; if (!early(i) && free() && o[9] !== stamp()) return; if (!free() && !early(i)) { if (!a.c) a.c = MV.newCart(W, o[6], o[7], o[8]); a.c.x = o[6]; a.c.z = o[7]; a.c.yaw = o[8]; a.c.v = 0; MV.seat(W, a.c, Math.min(dt, .03)); return; } if (a.key !== key) { a.key = key; a.buf.push({ t: T, o }); if (a.buf.length > 5) a.buf.shift(); }
      const q = a.buf, R = T - .28; let p = q[0], n = null; for (let k = 0; k < q.length; k++) { if (q[k].t <= R) { p = q[k]; n = q[k + 1] || null; } } const f = n ? clamp((R - p.t) / Math.max(.05, n.t - p.t), 0, 1) : 0, z = p.o, y = n ? n.o : z, ex = n ? 0 : Math.min(.45, Math.max(0, R - p.t)) * z[4] * (Math.abs(z[4]) > .3 ? 1 : 0), L = (k) => lerp(z[k], y[k], f), yaw = z[3] + wrap(y[3] - z[3]) * f, x = L(1) + Math.sin(yaw) * ex, zz = L(2) + Math.cos(yaw) * ex; if (!a.c) a.c = MV.newCart(W, z[6], z[7], z[8]);
      a.in = (f < .5 ? z : y)[0] === 1; const e = 1 - Math.exp(-14 * dt); if (a.in) { a.c.x = lerp(a.c.x, x, Math.hypot(a.c.x - x, a.c.z - zz) > 12 ? 1 : e); a.c.z = lerp(a.c.z, zz, Math.hypot(a.c.x - x, a.c.z - zz) > 12 ? 1 : e); a.c.yaw = wrap(a.c.yaw + wrap(yaw - a.c.yaw) * e); a.c.v = L(4); a.c.st = L(5); a.c.sp += a.c.v * dt / .235; MV.seat(W, a.c, Math.min(dt, .03)); a.w.x = a.c.x; a.w.z = a.c.z; a.w.yaw = a.c.yaw; a.w.y = a.c.y; } else { const w = a.w, ox = w.x, oz = w.z; if (Math.hypot(w.x - x, w.z - zz) > 8) { w.x = x; w.z = zz; } w.x = lerp(w.x, x, e); w.z = lerp(w.z, zz, e); w.y = W.ground(w.x, w.z, w.y + .6); w.yaw = wrap(w.yaw + wrap(yaw - w.yaw) * e); const v = Math.hypot(w.x - ox, w.z - oz) / Math.max(dt, .001); w.v += (Math.min(v, 8) - w.v) * Math.min(1, dt * 10); w.ph = (w.ph + w.v * dt / lerp(1.15, 2.5, sm(1.5, 5.5, w.v))) % 1; a.c.x = z[6]; a.c.z = z[7]; a.c.yaw = z[8]; a.c.v = 0; MV.seat(W, a.c, Math.min(dt, .03)); } });
  }
  /** Joueurs sans déplacement libre : ils attendent près de leur balle, ou là d'où ils viennent de jouer tant que les autres tirent. */
  function standins() { G.P.forEach((p, i) => { const a = AV[i]; if (!a || ((free() || (rounds() && early(i))) && !players[i].ai) || (shot && shot.i === i) || (G.ph === 'play' && G.cur === i)) return; const from = rounds() && p.r && G.ph === 'play' && !G.mv, q0 = from ? p.f : p.t && p.b, s = q0 ? (() => {
      const dx = q0[0] - H.cup[0], dz = q0[1] - H.cup[1], d = p.d && !from ? 0 : Math.hypot(dx, dz); if (d > 14) { const y = Math.atan2(-dx, -dz); return [q0[0] + Math.sin(y + 1.9) * 1.3, q0[1] + Math.cos(y + 1.9) * 1.3, y]; }
      let an = p.d && !from ? i * 1.3 + 1 : Math.atan2(dx, dz); const c = G.cur >= 0 ? G.P[G.cur].b : null; if (c) { const t = Math.atan2(c[0] - H.cup[0], c[1] - H.cup[1]), e = wrap(an - t); if (Math.abs(e) < .95) an = t + (e < 0 ? -1 : 1) * (.95 + i * .12); if (Math.PI - Math.abs(e) < .3) an += .5; }
      const q = Math.max(d + 1.3, 4 + i * .45); return [H.cup[0] + Math.sin(an) * q, H.cup[1] + Math.cos(an) * q, an + Math.PI];   // autour du green, hors de la ligne de jeu
    })() : slot(i); if (Math.hypot(a.w.x - s[0], a.w.z - s[1]) > .05) { a.w.x = s[0]; a.w.z = s[1]; a.w.y = W.ground(s[0], s[1]); } a.w.yaw = s[2]; a.w.v = 0; }); }

  // ── Particules ──
  const parts = [], part = (p, v, c, l, s, g = 9.8) => ({ p: p.slice(), v, c, l, s, g, t: 0 }), PV = new Float32Array(8 * 900);
  function burst(b, n, c, v) { const f = Math.hypot(b.vx, b.vz) || 1; for (let i = 0; i < n; i++) { const g = .8 + Math.random() * .3; parts.push(part([b.x, b.y, b.z], [(b.vx / f * .5 + (Math.random() - .5)) * v, (.5 + Math.random()) * v * .62, (b.vz / f * .5 + (Math.random() - .5)) * v], c.map((x) => x * g), .4 + Math.random() * .5, .025 + Math.random() * .045)); } }
  function confetti(x, y, z) { for (let i = 0; i < 150; i++) { const a = Math.random() * TAU, v = 1 + Math.random() * 2.6; parts.push(part([x, y + .2, z], [Math.cos(a) * v, 4 + Math.random() * 4.5, Math.sin(a) * v], [[.95, .75, .25], [.95, .35, .3], [.35, .7, .95], [.95, .95, .9], [.45, .85, .5]][i % 5], 1.6 + Math.random() * 1.2, .055, 5)); } }
  function event(b) { const e = b.ev; b.ev = null; if (e.k === 'land') { if (e.v > .7) SFX.land(e.f, e.v); if (e.f === 'sand' && e.v > 2) burst(b, 34, [.86, .76, .55], Math.min(3, e.v * .18)); else if (e.v > 9 && e.f !== 'path') burst(b, 9, [.26, .38, .14], 1.6); } else if (e.k === 'wood') SFX.wood(e.v); else if (e.k === 'wall') SFX.wood(e.v); else if (e.k === 'leaf') { SFX.leaf(); for (let i = 0; i < 8; i++) parts.push(part([b.x, b.y, b.z], [(Math.random() - .5) * 2, Math.random() * 1.2, (Math.random() - .5) * 2], [.3, .45, .16], 1.3, .07, 2.2)); } else if (e.k === 'pin') SFX.pin(); }

  // ── Interface du tir ──
  function ui() {
    const a = ctrl === 'aim' && !shot && !!G && G.ph === 'play', w = ctrl === 'walk' && !!G && !(shot && shot.i === me); $('shot').hidden = !a; $('gauge').hidden = !a; $('drive').hidden = !w; $('prompt').hidden = true; $('stick').hidden = !(w && touch); $('bAct').hidden = true; $('clubs').hidden = true; $('bView').classList.toggle('on', viewT); $('bSkip').hidden = !(MODE === 'ia' && shot && shot.i !== me && shot.ph === 'fly'); if (a) clubUI(); if (!w) SFX.motor(null); stage.classList.toggle('walk', w);
  }
  const KIND = { Bois: 'Bois', Hybride: 'Hybride', Fer: 'Fer', Wedge: 'Wedge', Putter: 'Putter' };
  function clubUI() { const c = club(); $('cKind').textContent = KIND[c.kind] === c.name ? '' : KIND[c.kind]; $('cName').textContent = c.name; $('cDist').textContent = c.putt ? `jusqu’à ${aim.m} m` : `${Math.round(P.reach(aim.c, aim.lie))} m`; $('cPrev').disabled = aim.c === 0; $('cNext').disabled = aim.c === PT; $('spin').classList.toggle('off', !!c.putt); chips(); }
  function chips() {
    const b = G.P[me].b, c = club(), off = wrap(aim.y0 - aim.y) / D2R, l = { tee: 0, green: 1, fringe: 1, fair: 1, path: 1, semi: 2, rough: 3, ob: 3, sand: 4 }[aim.lie], ef = Math.round(c.lie[l] * 100); $('cLie').textContent = `${LIEN[aim.lie][0].toUpperCase()}${LIEN[aim.lie].slice(1)}${ef < 100 && !c.putt ? ` · ${ef} %` : ''}`; $('cLie').className = ef < 75 && !c.putt ? 'bad' : '';
    $('cDir').textContent = Math.abs(off) < .05 ? 'Direction 0°' : `${num(Math.abs(off))}° à ${off > 0 ? 'droite' : 'gauche'}`; $('cAng').textContent = c.putt ? 'Au sol' : `Hauteur ${Math.round(c.a + aim.e)}°`; const dy = W.h(H.cup[0], H.cup[1]) - W.h(b[0], b[1]); $('cEst').textContent = Math.abs(dy) > .6 && !c.putt ? `Trou ${dy > 0 ? '+' : '−'}${Math.round(Math.abs(dy))} m` : c.putt && Math.abs(dy) > .03 ? (dy > 0 ? 'En montée' : 'En descente') : 'À plat';
  }
  function setClub(i) { i = clamp(i, 0, PT); if (i === aim.c) return; const was = aim.c === PT || i === PT; aim.c = i; aim.e = clamp(aim.e, CL[i].da[0], CL[i].da[1]); if (i === PT) aim.e = 0; if (was) aim.sx = aim.sy = 0; spinUI(); SFX.ui(); clubUI(); }
  function clubList() {
    const el = $('clubs'); if (!el.hidden) { el.hidden = true; return; } const sg = suggest(dCup(me), aim.lie), bar = (n, v) => { const d = mk('span', 'st'), i = mk('i'); i.style.width = clamp(v, .06, 1) * 100 + '%'; const t = mk('u'); t.append(i); d.append(mk('small', '', n), t); return d; };
    el.replaceChildren(...CL.map((c, i) => { const b = mk('button', i === aim.c ? 'on' : ''), h = mk('span', 'nm'); h.append(mk('b', '', c.name)); if (i === sg) h.append(mk('em', '', 'conseillé')); const T1 = c.putt ? null : P.table(i); b.append(h, mk('span', 'm', c.putt ? `${aim.m} m` : `${Math.round(P.reach(i, aim.lie))} m`), bar('Puissance', c.v / 65), bar('Hauteur', c.putt ? 0 : c.a / 45), bar('Précision', 1 - (c.acc - .08) / 1.7), bar('Effet', c.w / 9200)); b.title = c.putt ? 'Roulement au sol, sur le green' : `Vol ${Math.round(T1.carry)} m, sommet ${Math.round(T1.top)} m`; b.onclick = () => { setClub(i); el.hidden = true; }; return b; })); el.hidden = false; const on = el.querySelector('.on'); if (on) el.scrollTop = on.offsetTop - 70;
  }
  $('club').onclick = clubList; $('cPrev').onclick = () => setClub(aim.c - 1); $('cNext').onclick = () => setClub(aim.c + 1); const setView = (v) => { viewT = v; intro = null; $('bView').classList.toggle('on', v); }; $('bView').onclick = () => setView(!viewT);
  const spinUI = () => { $('spin').firstElementChild.style.transform = `translate(${aim.sx * 15}px, ${-aim.sy * -15}px)`; };
  const sPad = $('spin'); let sp = null; const sMove = (e) => { const r = sPad.getBoundingClientRect(), q = pos(e), c = posXY((r.left + r.right) / 2, (r.top + r.bottom) / 2); let x = (q[0] - c[0]) / 20, y = (q[1] - c[1]) / 20; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } if (l < .22) x = y = 0; aim.sx = r2(x); aim.sy = r2(y); spinUI(); };
  sPad.addEventListener('pointerdown', (e) => { if (aim.c === PT) return; sp = e.pointerId; try { sPad.setPointerCapture(sp); } catch (x) { } sMove(e); e.preventDefault(); }); sPad.addEventListener('pointermove', (e) => { if (e.pointerId === sp) sMove(e); }); for (const ev of ['pointerup', 'pointercancel']) sPad.addEventListener(ev, (e) => { if (e.pointerId === sp) { sp = null; const s = aim; toast(!s.sx && !s.sy ? 'Sans effet réglé' : [s.sy > .25 ? 'Backspin' : s.sy < -.25 ? 'Topspin' : '', s.sx > .25 ? 'effet à droite' : s.sx < -.25 ? 'effet à gauche' : ''].filter(Boolean).join(' + ') || 'Effet léger', 1100); } });

  // ── Jauge : maintenir et descendre, relâcher pour frapper, relâcher en haut pour annuler ──
  const CZ = .17, GA = $('gauge'); let gs = null;
  const RQ = matchMedia('(orientation: portrait) and (max-width: 700px) and (pointer: coarse)'), posXY = (x, y) => RQ.matches ? [y, -x] : [x, y], pos = (e) => posXY(e.clientX, e.clientY);
  function setP(e) { const r = GA.getBoundingClientRect(), v = RQ.matches ? (r.right - e.clientX) / (r.width || 1) : (e.clientY - r.top) / (r.height || 1); gs.z = v < CZ; aim.p = gs.z ? 0 : clamp((v - CZ) / (1 - CZ - .02), .01, 1); gaugeUI(); }
  function gaugeUI() { $('gfill').style.clipPath = `inset(${CZ * 100}% 0 ${(100 - CZ * 100) * (1 - aim.p)}% 0)`; $('gval').textContent = `${Math.round(aim.p * 100)} %`; GA.classList.toggle('cancel', !!gs && gs.z); GA.classList.toggle('max', aim.p > .96); }
  function cancelG() { if (!gs) return; gs = null; aim.p = 0; gaugeUI(); }
  GA.addEventListener('pointerdown', (e) => { if (gs || e.button > 0 || ctrl !== 'aim' || shot || modal) return; SFX.ambient(); intro = null; viewT = false; $('clubs').hidden = true; gs = { id: e.pointerId, z: true }; try { GA.setPointerCapture(e.pointerId); } catch (x) { } setP(e); e.preventDefault(); });
  GA.addEventListener('pointermove', (e) => { if (gs && e.pointerId === gs.id) setP(e); });
  const gend = (e) => { if (!gs || e.pointerId !== gs.id) return; const ok = e.type === 'pointerup' && !gs.z && aim.p > .012 && !modal, p = aim.p; gs = null; if (ok) { aim.p = p; shoot(); aim.p = 0; gaugeUI(); } else { aim.p = 0; gaugeUI(); if (e.type === 'pointerup') toast('Tir annulé', 900); } };
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) GA.addEventListener(ev, gend);

  // ── Souris, tactile, clavier ──
  let touch = matchMedia('(pointer: coarse)').matches, dr = null; const locked = () => document.pointerLockElement === cv; let mineRelease = false; function release() { if (locked()) { mineRelease = true; document.exitPointerLock(); } }
  const turn = (dx, dy, s) => { look.y = wrap(look.y - dx * s); look.p = clamp(look.p + dy * s * .8, -.25, 1.1); look.t = 0; };
  cv.addEventListener('pointerdown', (e) => {
    SFX.ambient(); if (e.pointerType === 'touch' && !touch) { touch = true; ui(); } if (e.button > 0 || modal) return; $('clubs').hidden = true; if (intro && T > .4) { intro = null; return; } const q = pos(e);
    if (ctrl === 'walk' && e.pointerType === 'mouse') { if (act && act.k) interact(); if (ctrl === 'walk' && !locked() && cv.requestPointerLock) try { const r = cv.requestPointerLock(); if (r && r.catch) r.catch(() => { }); } catch (x) { } return; }
    if (dr) return; dr = { id: e.pointerId, x: q[0], y: q[1], x0: q[0], y0: q[1], t: performance.now(), m: 0 }; try { cv.setPointerCapture(e.pointerId); } catch (x) { } e.preventDefault();
  });
  cv.addEventListener('pointermove', (e) => {
    if (ctrl === 'walk' && e.pointerType === 'mouse') { if (!modal) { const dx = RQ.matches ? e.movementY : e.movementX, dy = RQ.matches ? -e.movementX : e.movementY; if (Math.abs(dx) < 300 && Math.abs(dy) < 300) turn(dx, dy, .0034); } return; }
    if (!dr || e.pointerId !== dr.id) return; const q = pos(e), dx = q[0] - dr.x, dy = q[1] - dr.y; dr.x = q[0]; dr.y = q[1]; dr.m = Math.max(dr.m, Math.hypot(q[0] - dr.x0, q[1] - dr.y0)); const h = stage.clientHeight || 1;
    if (ctrl === 'walk') turn(dx, dy, 2.6 / h); else if (ctrl === 'aim' && !shot && !modal) { if (viewT) setView(false); aim.y = wrap(aim.y - dx * 2 * CAM.th / h * .75); if (!club().putt) aim.e = clamp(aim.e - dy * 26 / h, club().da[0], club().da[1]); chips(); }
  });
  for (const ev of ['pointerup', 'pointercancel']) cv.addEventListener(ev, (e) => { if (!dr || e.pointerId !== dr.id) return; const tap = ev === 'pointerup' && dr.m < 9 && performance.now() - dr.t < 350; dr = null; if (tap && ctrl === 'walk') interact(); });
  document.addEventListener('pointerlockchange', () => { if (locked()) return; if (mineRelease) { mineRelease = false; return; } if (ctrl === 'walk' && !modal && !document.hidden) openModal('mPause'); });
  const JS = $('stick'), jm = (e) => { const r = JS.getBoundingClientRect(), q = pos(e), c = posXY((r.left + r.right) / 2, (r.top + r.bottom) / 2); let x = (q[0] - c[0]) / 46, y = (q[1] - c[1]) / 46; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } joy.x = Math.abs(x) < .12 ? 0 : x; joy.y = Math.abs(y) < .12 ? 0 : y; JS.firstElementChild.style.transform = `translate(${x * 34}px, ${y * 34}px)`; };
  JS.addEventListener('pointerdown', (e) => { joy.id = e.pointerId; try { JS.setPointerCapture(e.pointerId); } catch (x) { } jm(e); e.preventDefault(); }); JS.addEventListener('pointermove', (e) => { if (e.pointerId === joy.id) jm(e); }); const jend = () => { joy.id = null; joy.x = joy.y = 0; JS.firstElementChild.style.transform = ''; }; for (const ev of ['pointerup', 'pointercancel']) JS.addEventListener(ev, jend);
  $('bAct').onclick = interact; $('prompt').onclick = interact; $('bSkip').onclick = () => { if (shot) shot.fast = 60; };
  stage.addEventListener('contextmenu', (e) => e.preventDefault()); document.addEventListener('touchmove', (e) => { if (!modal && e.cancelable && !(e.target.closest && e.target.closest('#clubs'))) e.preventDefault(); }, { passive: false });
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase(); if (k === 'escape') { if (gs) cancelG(); else if (['mPause', 'mRules', 'mCard'].includes(modal)) closeModal(); else if (!modal) openModal('mPause'); return; } if (modal) return; if (!e.repeat) keys.add(k); if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault(); if (e.repeat) return;
    if (intro && (k === ' ' || k === 'enter')) { intro = null; return; } if (ctrl === 'aim' && !shot) { if (k === 'e' || k === 'pagedown') setClub(aim.c + 1); else if (k === 'q' || k === 'pageup') setClub(aim.c - 1); else if (k === 'v') $('bView').onclick(); else if (k === 'c') clubList(); } else if (ctrl === 'walk' && (k === 'e' || k === 'enter' || k === 'f')) interact(); else if (ctrl === 'walk' && k === 'r' && !$('bCall').hidden) callCart(); if (k === 'tab' || k === 'm') { e.preventDefault(); openCard(); }
  });
  addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase())); addEventListener('blur', () => { keys.clear(); cancelG(); jend(); dr = null; }); cv.addEventListener('wheel', (e) => { if (ctrl === 'aim' && !shot && !modal) setClub(aim.c + (e.deltaY > 0 ? 1 : -1)); }, { passive: true });
  function aimKeys(dt) { if (ctrl !== 'aim' || shot || modal || gs) return; const s = keys.has('shift') ? .25 : 1, x = (keys.has('arrowright') || keys.has('d') ? 1 : 0) - (keys.has('arrowleft') || keys.has('a') ? 1 : 0), y = (keys.has('arrowup') || keys.has('w') ? 1 : 0) - (keys.has('arrowdown') || keys.has('s') ? 1 : 0); if (!x && !y) return; if (viewT) setView(false); aim.y = wrap(aim.y - x * .42 * s * dt); if (!club().putt) aim.e = clamp(aim.e + y * 9 * s * dt, club().da[0], club().da[1]); chips(); }

  // ── Interface du déplacement ──
  function driveUI(g, d, dc) {
    const a = AV[me], t = act && act.t ? (act.k ? `${touch ? 'Touche' : 'Clic'} : ${act.t}` : act.t) : '', p = $('prompt'); if (p.textContent !== t) p.textContent = t; p.hidden = !t || (touch && !!act.k); p.classList.toggle('info', !!act && !act.k); const b = $('bAct'); b.hidden = !(touch && act && act.k); if (!b.hidden) { const x = { in: 'Monter', out: 'Descendre', play: 'Jouer' }[act.k]; if (b.textContent !== x) b.textContent = x; }
    $('dSpeed').hidden = !a.in; $('dV').textContent = Math.round(Math.abs(a.in ? a.c.v : 0) * 3.6); $('dGoal').hidden = !g; const cl = a.in ? (a.jam > 1.6 ? 'Débloquer (R)' : '') : a.c && dc > 18 ? 'Appeler la voiturette (R)' : '', bc = $('bCall'); bc.hidden = !cl; if (cl && bc.textContent !== cl) bc.textContent = touch ? cl.replace(' (R)', '') : cl; if (!g) return; $('dLbl').textContent = g.k === 'ball' ? 'Ta balle' : g.n ? `Départ du trou ${g.n}` : 'Trou supplémentaire'; $('dDist').textContent = d < 10 ? `${num(d)} m` : `${Math.round(d)} m`; $('dArrow').style.transform = `rotate(${-wrap(Math.atan2(g.x - a.w.x, g.z - a.w.z) - look.y)}rad)`;
  }

  // ── Plan du parcours (mini-carte et carte de score) ──
  let plan2 = null; const mini = $('mini'), mg = mini.getContext('2d');
  function bakePlan() {
    const c = document.createElement('canvas'), V = W.V; c.width = c.height = V; const g = c.getContext('2d'), im = g.createImageData(V, V), o = im.data, S = W.SF, D = W.DF, NM = W.NM, sn = W.c.seaN ? 1 : 0;
    for (let k = 0; k < V * V; k++) { const q = k * 4, l = clamp(1 - NM[k * 2] * 1.3 - NM[k * 2 + 1] * 1, .55, 1.4); let r = 62, v = 98, b = 50, m = l; if (W.H[k] < -.03) { r = sn ? 46 : 62; v = sn ? 118 : 122; b = 158; m = 1; } else if (S[q + 2] > 127) { r = 232; v = 213; b = 160; } else if (S[q + 1] > 127) { r = 148; v = 208; b = 112; m = 1; } else if (S[q + 3] > 127) { r = 168; v = 164; b = 152; } else if (S[q] > 127) { r = 104; v = 160; b = 74; } else { const t = D[q] / 255; r = lerp(r, 34, t); v = lerp(v, 62, t); b = lerp(b, 32, t); } o[q] = r * m; o[q + 1] = v * m; o[q + 2] = b * m; o[q + 3] = 255; } g.putImageData(im, 0, 0); const f = V / W.size; g.fillStyle = '#b08552'; for (const b of W.bridges) { g.save(); g.translate((b.x + W.HS) * f, (b.z + W.HS) * f); g.rotate(-b.yaw); g.fillRect(-2 * f, -b.l * f, 4 * f, 2 * b.l * f); g.restore(); } plan2 = c;
  }
  let mt = 0, MC = null;
  function drawMini(dt) {
    if ((mt -= dt) > 0 || !plan2) return; mt = .07; const w = mini.width, h = mini.height, a = AV[me], walk = ctrl === 'walk', t = H.tee, g = H.green; let cx, cz, rot, span;
    const gl = walk ? goal() : null; if (walk) { cx = a.w.x; cz = a.w.z; rot = look.y; span = clamp(gl ? Math.hypot(gl.x - cx, gl.z - cz) * 2.3 : 160, 90, 420); } else { const b = G.P[G.cur >= 0 ? G.cur : me].b, near1 = Math.hypot(b[0] - H.cup[0], b[1] - H.cup[1]); if (near1 < 45) { cx = (b[0] + H.cup[0]) / 2; cz = (b[1] + H.cup[1]) / 2; span = clamp(near1 * 1.7, 34, 80); rot = Math.atan2(H.cup[0] - b[0], H.cup[1] - b[1]); } else { cx = (t.x + g.x) / 2; cz = (t.z + g.z) / 2; let m = 0; rot = Math.atan2(g.x - t.x, g.z - t.z); for (const p of H.line) { const dx = p[0] - t.x, dz = p[1] - t.z; m += (dx * -Math.cos(rot) + dz * Math.sin(rot)) / H.line.length; } cx += -Math.cos(rot) * m; cz += Math.sin(rot) * m; span = Math.max(Math.hypot(g.x - t.x, g.z - t.z) + 70, 130); } }
    const want = { cx, cz, rot, span }; if (!MC || Math.hypot(MC.cx - cx, MC.cz - cz) > 260) MC = want; else { const f = walk ? .6 : .25; MC = { cx: lerp(MC.cx, cx, f), cz: lerp(MC.cz, cz, f), rot: MC.rot + wrap(rot - MC.rot) * f, span: lerp(MC.span, span, f) }; } const s = h / MC.span, f = W.V / W.size, c = Math.cos(MC.rot), q = Math.sin(MC.rot);
    // Cap vers le haut : droite de l'écran = −cos, +sin
    const X = (x, z) => [w / 2 + ((x - MC.cx) * -c + (z - MC.cz) * q) * s, h / 2 - ((x - MC.cx) * q + (z - MC.cz) * c) * s]; mg.setTransform(1, 0, 0, 1, 0, 0); mg.fillStyle = '#1d3a28'; mg.fillRect(0, 0, w, h); const o = X(-W.HS, -W.HS); mg.setTransform(-c * s / f, -q * s / f, q * s / f, -c * s / f, o[0], o[1]); mg.imageSmoothingEnabled = true; mg.drawImage(plan2, 0, 0); mg.setTransform(1, 0, 0, 1, 0, 0);
    const dot = (p, r, col, st) => { mg.beginPath(); mg.arc(p[0], p[1], r, 0, TAU); mg.fillStyle = col; mg.fill(); if (st) { mg.lineWidth = 2.5; mg.strokeStyle = st; mg.stroke(); } }, arrow = (p, an, col, z = 1) => { mg.save(); mg.translate(p[0], p[1]); mg.rotate(-(an - MC.rot)); mg.scale(z, z); mg.beginPath(); mg.moveTo(0, -13); mg.lineTo(9, 10); mg.lineTo(0, 5); mg.lineTo(-9, 10); mg.closePath(); mg.fillStyle = col; mg.strokeStyle = '#12251a'; mg.lineWidth = 2.5; mg.stroke(); mg.fill(); mg.restore(); }, flag = (p) => { mg.strokeStyle = '#fff'; mg.lineWidth = 3; mg.beginPath(); mg.moveTo(p[0], p[1]); mg.lineTo(p[0], p[1] - 24); mg.stroke(); mg.fillStyle = '#e8463c'; mg.beginPath(); mg.moveTo(p[0] + 1, p[1] - 25); mg.lineTo(p[0] + 17, p[1] - 18); mg.lineTo(p[0] + 1, p[1] - 11); mg.fill(); };
    flag(X(H.cup[0], H.cup[1]));
    if (gl && gl.k === 'tee') dot(X(gl.x, gl.z), 8, '#ffd666', '#12251a'); G.P.forEach((p, i) => { if (p.d || (!p.t && i !== G.cur)) return; const l = ballNow(i), b = l ? [l.x, l.z] : p.b; dot(X(b[0], b[1]), i === G.cur ? 7 : 5.5, MULTI ? PC[i % 8] : '#fff', '#12251a'); }); if (cartOn()) AV.forEach((o, i) => { if (players[i].ai) return; if (o.c && !o.in && i === me) { const p = X(o.c.x, o.c.z); mg.fillStyle = '#f6f1e2'; mg.strokeStyle = '#12251a'; mg.lineWidth = 2.5; mg.strokeRect(p[0] - 6, p[1] - 6, 12, 12); mg.fillRect(p[0] - 6, p[1] - 6, 12, 12); } if (i !== me || walk) arrow(X(o.w.x, o.w.z), o.in ? o.c.yaw : o.w.yaw, MULTI ? PC[i % 8] : '#ffd666', i === me ? 1.15 : .85); });
  }
  function openCard() { if (!G || !W) return; table($('kTab')); $('kMap').textContent = `${W.c.name} · ${W.c.holes.length} trous · Par ${A.parOf(MAP)}`; const c = $('kPlan'), g = c.getContext('2d'), n = c.width, f = (x, z) => [(x / W.size + .5) * n, (z / W.size + .5) * n]; g.drawImage(plan2, 0, 0, n, n); g.font = '800 19px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (const h of W.holes) { const l = h.line.map((p) => f(p[0], p[1])); g.strokeStyle = h === H ? '#ffd666' : 'rgba(255,255,255,.45)'; g.lineWidth = h === H ? 4 : 2; g.beginPath(); l.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.stroke(); const t = l[0]; g.beginPath(); g.arc(t[0], t[1], 14, 0, TAU); g.fillStyle = h === H ? '#ffd666' : h.i < G.h ? '#7d8f7c' : '#f6f1e2'; g.fill(); g.fillStyle = '#12251a'; g.fillText(h.i + 1, t[0], t[1] + 1); } const a = AV[me], b = ctrl === 'walk' ? [a.w.x, a.w.z] : G.P[me].b, p = f(b[0], b[1]); g.beginPath(); g.arc(p[0], p[1], 8, 0, TAU); g.fillStyle = PC[me % 8]; g.fill(); g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke(); openModal('mCard'); }
  $('bCard').onclick = openCard; mini.onclick = openCard; $('bCardClose').onclick = closeModal;

  // ── Caméra ──
  let CAM = { eye: [0, 5, 0], tg: [0, 0, 1], th: .42, cut: true }; const fw = (y) => [Math.sin(y), Math.cos(y)], rt = (y) => [-Math.cos(y), Math.sin(y)];
  const lift = (e, m) => { const g = W.ground(e[0], e[2], e[1] + 1); if (e[1] < Math.max(g, 0) + m) e[1] = Math.max(g, 0) + m; return e; };
  /** Relève l'œil si le relief cache la cible. */
  function clearView(e, t) { let up = 0; for (let k = 1; k < 6; k++) { const f = k / 6, x = lerp(e[0], t[0], f), z = lerp(e[2], t[2], f), y = lerp(e[1], t[1], f), g = W.h(x, z) + .25; if (g > y) up = Math.max(up, (g - y) / (1 - f)); } e[1] += Math.min(up, 14); return e; }
  function aimCam(b, y, c, far) { const F = fw(y), R = rt(y), by = W.ground(b[0], b[1]), pt = c === PT, D = pt ? lerp(2.9, 4.4, sm(4, 20, far)) : 5.2, up = pt ? lerp(1.3, 1.8, sm(4, 20, far)) : 1.9, e = lift([b[0] - F[0] * D + R[0] * .42, by + up, b[1] - F[1] * D + R[1] * .42], pt ? .95 : 1.2), L = pt ? Math.min(far * .55 + .6, 9) : 60, gx = b[0] + F[0] * L, gz = b[1] + F[1] * L, gy = Math.max(W.h(gx, gz), 0), sl = clamp((gy - by) / L, -.16, .16); return { eye: e, tg: pt ? [gx, gy - .05, gz] : [e[0] + F[0] * 20, e[1] - 1.5 + sl * 20, e[2] + F[1] * 20], th: pt ? .38 : .43, k: 9 }; }
  function wantCam() {
    const p = G.P[G.cur >= 0 ? G.cur : me];
    if (intro && ctrl !== 'walk') { const u = intro.t, e = u * u * (3 - 2 * u), l = H.line, s = lerp(H.len - 6, 0, e), q = W.at(l, s), n = W.at(l, Math.min(H.len, s + 14)), y = Math.atan2(n[0] - q[0], n[1] - q[1]), F = fw(y), h = lerp(11, 3.2, e * e) + 12 * Math.sin(Math.PI * Math.min(1, e * 1.05)) * (H.par === 3 ? .5 : 1), eye = lift([q[0] - F[0] * lerp(34, 6, e), Math.max(W.h(q[0], q[1]), 0) + h, q[1] - F[1] * lerp(34, 6, e)], 2.4), t = W.at(l, Math.min(H.len, s + lerp(6, 70, e))); return { eye, tg: [t[0], Math.max(W.h(t[0], t[1]), 0) + 1, t[1]], th: .45, k: intro.t < .02 ? 1e3 : 6 }; }
    if (shot) {
      const s = shot, b = s.b; if (s.ph === 'swing') return aimCam(s.from, s.dir, s.q.c, s.d0); const v = Math.hypot(b.vx, b.vz), pt = s.q.c === PT; if (v > 1.2 && b.s === 'fly') s.fy = s.fy === undefined ? s.dir : s.fy + wrap(Math.atan2(b.vx, b.vz) - s.fy) * (1 - Math.exp(-1.6 * fdt)); const F = fw(s.fy === undefined ? s.dir : s.fy), t = s.ph === 'done' ? 9 : s.w, bp = b.s === 'water' ? [b.wxp, b.y, b.wzp] : [b.x, b.y, b.z], g = Math.max(W.h(bp[0], bp[2]), 0), hg = Math.max(0, bp[1] - g);
      if (pt) { const D = 3.1, e = lift([bp[0] - F[0] * D, g + 1.35, bp[2] - F[1] * D], .95); return { eye: e, tg: [lerp(bp[0], H.cup[0], .25), bp[1], lerp(bp[2], H.cup[1], .25)], th: .37, k: 2.6 * sm(.1, 1, t) }; }
      const sl = s.ph === 'done' ? 1 : sm(9, 1.5, v) * (b.hits ? 1 : 0), D = lerp(lerp(7, 13, sm(.2, 1.6, t)), 5.4, sl), e = lift([bp[0] - F[0] * D, bp[1] + lerp(2.6 + hg * .12, 1.9, sl), bp[2] - F[1] * D], 1.5); clearView(e, bp); return { eye: e, tg: bp, th: lerp(.42, .36, sm(.3, 2, t)), k: (s.fast > 1 ? 14 : 4.2) * sm(.12, 1.3, t) + (s.ph === 'done' ? 1 : 0), kt: 16 };
    }
    if (ctrl === 'walk') { const a = AV[me], inn = a.in, y = inn ? a.c.y + 1.35 : a.w.y + 1.5, D = inn ? 6.2 : 4.1, cp = Math.cos(look.p), F = fw(look.y), x = inn ? a.c.x : a.w.x, z = inn ? a.c.z : a.w.z, e = lift([x - F[0] * D * cp, y + Math.sin(look.p) * D + .25, z - F[1] * D * cp], .45); return { eye: e, tg: [x + F[0] * 1.4, y + .12, z + F[1] * 1.4], th: .45, k: inn ? 11 : 15, kt: 20 }; }
    if (ctrl === 'aim' && viewT) { const b = p.b, F = fw(Math.atan2(H.cup[0] - b[0], H.cup[1] - b[1])), D = clamp(dCup(me) * .6, 3.4, 34), e = lift([H.cup[0] - F[0] * D, H.cupY + D * .42, H.cup[1] - F[1] * D], 1.4); return { eye: e, tg: [H.cup[0], H.cupY + .4, H.cup[1]], th: .42, k: 4.5 }; }   // coup d'œil au drapeau, sans rien dire de la visée
    const i = G.cur >= 0 ? G.cur : me, b = p.b, y = ctrl === 'aim' ? aim.y : AV[i].y === undefined ? facing(i) : AV[i].y, c = ctrl === 'aim' ? aim.c : AV[i].club || 0; return aimCam(b, y, c, dCup(i));
  }
  function camera(dt) {
    const w = wantCam(), far = Math.hypot(w.eye[0] - CAM.eye[0], w.eye[2] - CAM.eye[2]), f = CAM.cut || w.k > 500 || (far > 130 && !shot) ? 1 : 1 - Math.exp(-w.k * dt), ft = f === 1 ? 1 : 1 - Math.exp(-(w.kt || Math.max(w.k, 5)) * dt); CAM.cut = false;
    for (let i = 0; i < 3; i++) { CAM.eye[i] = lerp(CAM.eye[i], w.eye[i], f); CAM.tg[i] = lerp(CAM.tg[i], w.tg[i], ft); } CAM.th = lerp(CAM.th, w.th, Math.min(1, ft)); lift(CAM.eye, .35); const asp = cv.width / cv.height; CAM.v = asp < 1.2 ? CAM.th * 1.2 / asp : CAM.th; const a = K.axes([CAM.tg[0] - CAM.eye[0], CAM.tg[1] - CAM.eye[1], CAM.tg[2] - CAM.eye[2]]); CAM.F = a.F; CAM.R = a.R; CAM.U = a.U;
  }
  const project = (p) => { const d = [p[0] - CAM.eye[0], p[1] - CAM.eye[1], p[2] - CAM.eye[2]], z = K.dot(d, CAM.F), w = stage.clientWidth, h = stage.clientHeight; return z < .2 ? null : [w / 2 + K.dot(d, CAM.R) / (z * CAM.v) * h / 2, h / 2 - K.dot(d, CAM.U) / (z * CAM.v) * h / 2, z]; };

  // ── Rendu ──
  /** Pieds du golfeur à l'adresse : balle entre les pieds, à la distance du club. */
  function stance(b, y, c) { const F = fw(y), R = rt(y), id = CL[c].id, l = SC.CLEN[id], pt = c === PT, hz = pt ? .33 : .4, hy = pt ? .8 : .79, zb = hz + Math.sqrt(Math.max(.02, l * l - hy * hy)) + (pt ? .02 : .05), xb = pt ? .02 : id === 'DR' ? .17 : .05; return [b[0] - F[0] * xb - R[0] * zb, b[1] - F[1] * xb - R[1] * zb]; }
  const LV = { v: new Float32Array(8 * 9000), n: 0 }, LA = { v: new Float32Array(8 * 600), n: 0 }, tri = (L, ps, cs) => { for (const k of [0, 1, 2, 0, 2, 3]) { if (L.n * 8 + 8 > L.v.length) return; const p = ps[k], c = cs.length === 4 && Array.isArray(cs[0]) ? cs[k] : cs; L.v.set([p[0], p[1], p[2], 1, c[0], c[1], c[2], c[3]], L.n++ * 8); } };
  /** Ruban face à la caméra. */
  function ribbon(L, a, b, w0, w1, c0, c1) { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e = [a[0] - CAM.eye[0], a[1] - CAM.eye[1], a[2] - CAM.eye[2]], s = K.norm(K.cross(d, e)), o = (p, w) => [p[0] + s[0] * w, p[1] + s[1] * w, p[2] + s[2] * w]; tri(L, [o(a, -w0), o(a, w0), o(b, w1), o(b, -w1)], [c0, c0, c1, c1]); }
  /** Vrai si un joueur ou une voiturette bouche la vue entre l'œil et la balle pendant un coup. */
  function inView(x, z, r) { const i = shot ? shot.i : ctrl === 'walk' ? -1 : G.cur; if (i < 0) return false; const b = G.P[i].b, e = CAM.eye, dx = b[0] - e[0], dz = b[1] - e[2], l = Math.hypot(dx, dz) || 1; if (l > 16) return false; const u = ((x - e[0]) * dx + (z - e[2]) * dz) / l, v = Math.abs((x - e[0]) * dz - (z - e[2]) * dx) / l; return u > -r && u < l + 5 && v < r + Math.max(0, u) * .12; }
  function person(items, i, o) { items.push({ m: MS.man[i % 4], M: o.M, skin: o.skin, tint: DYE[i % 8], c: o.c, r: 1.6 }); if (o.club !== undefined) items.push({ m: MS.club[o.club], M: chain(o.M, o.cm), c: o.c, r: 2 }); }
  function cartItems(items, c, i) {
    const P0 = chain(tr(c.x, c.y, c.z), ry(c.yaw)), B = chain(P0, rx(c.pi), rz(c.ro)), ctr = [c.x, c.y + 1, c.z], tint = MULTI ? BODY[i % 8] : [1, 1, 1]; items.push({ m: MS.cart, M: B, tint, c: ctr, r: 2.2 }, { m: MS.steer, M: chain(B, tr(...SC.WHEEL.p), rx(SC.WHEEL.t), rz(-c.st * 2.6)), c: ctr, r: 2 });
    [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(([u, v], k) => items.push({ m: MS.wheel, M: chain(P0, tr(u * SC.AX.x, c.wy[k] - c.y + SC.AX.R, v > 0 ? SC.AX.f : SC.AX.r), ry(v > 0 ? c.st : 0), ry(u > 0 ? 0 : Math.PI), rx(c.sp * u)), c: ctr, r: 2 }));
    const g = (x, y, z) => K.ap(B, [x, y, z]), q = [g(.5, 1.02, .625), g(-.5, 1.02, .625), g(-.51, 1.7, .345), g(.51, 1.7, .345)]; if (Math.hypot(c.x - CAM.eye[0], c.z - CAM.eye[2]) < 60) tri(LV, q, [[.75, .85, .92, .1], [.75, .85, .92, .1], [.9, .95, 1, .24], [.9, .95, 1, .24]]); return B;
  }
  function roll(a, b, dt) { const w = [b.wx, b.wy, b.wz].map((v) => v * .3), l = Math.hypot(...w); if (l < .05) return; const n = Math.min(l * dt, 1.1), k = w.map((v) => v / l), c = Math.cos(n), s = Math.sin(n), t = 1 - c, Q = [t * k[0] * k[0] + c, t * k[0] * k[1] + s * k[2], t * k[0] * k[2] - s * k[1], t * k[0] * k[1] - s * k[2], t * k[1] * k[1] + c, t * k[1] * k[2] + s * k[0], t * k[0] * k[2] + s * k[1], t * k[1] * k[2] - s * k[0], t * k[2] * k[2] + c], R = a.R, o = new Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = Q[j] * R[i * 3] + Q[3 + j] * R[i * 3 + 1] + Q[6 + j] * R[i * 3 + 2]; a.R = o; }
  function render(dt) {
    const items = [], balls = []; LV.n = LA.n = 0; let focus = null, sr = 24; const wa = -Math.atan2(G.w[1], G.w[0]);
    for (const h of W.holes) { const d = Math.hypot(h.cup[0] - CAM.eye[0], h.cup[1] - CAM.eye[2]); if (d > 700) continue; const c = [h.cup[0], h.cupY + 1, h.cup[1]], z = 1 + sm(60, 320, d) * 1.1; items.push({ m: MS.pole, M: chain(tr(h.cup[0], h.cupY - .13, h.cup[1]), sc(1 + sm(50, 260, d) * 2.4, z, 1 + sm(50, 260, d) * 2.4)), c, r: 4 }, { m: MS.cloth, M: chain(tr(h.cup[0], h.cupY - .13, h.cup[1]), ry(wa), sc(z)), cloth: true, tint: h === H ? [.98, .7, .12] : [.9, .9, .86], c, r: 4 }); }
    items.push({ m: MS.cup, M: tr(H.cup[0], H.cupY, H.cup[1]), c: [H.cup[0], H.cupY, H.cup[1]], r: .4 });
    // Joueurs
    AV.forEach((a, i) => {
      const p = G.P[i], sh = shot && shot.i === i ? shot : null, aiming = !sh && G.ph === 'play' && G.cur === i && !p.d && (i !== me || ctrl === 'aim'); if (a.c && cartOn() && !inView(a.c.x, a.c.z, 1.7)) { const B = cartItems(items, a.c, i); if (a.in) items.push({ m: MS.man[i % 4], M: B, skin: SC.drive(a.c.st, T, 0), tint: DYE[i % 8], c: [a.c.x, a.c.y + 1, a.c.z], r: 1.6 }); }
      if (sh || aiming) {
        let y, c, amp, t; if (sh) { y = sh.dir; c = sh.q.c; amp = sh.q.p; t = Math.min(1, sh.t); } else if (i === me) { y = aim.y; c = aim.c; amp = 1; t = 0; } else { const m = member(i), q = plan && plan.q && G.cur === i ? plan.q : m && m.aim && m.aim.tid === tid() ? m.aim : null; a.ty = q ? +q.y : facing(i); a.y = a.y === undefined || a.yt !== G.tn ? facing(i) : a.y + wrap(a.ty - a.y) * (1 - Math.exp(-5 * dt)); a.yt = G.tn; a.club = q && Number.isInteger(q.c) ? q.c : suggest(dCup(i), p.t ? W.surf(p.b[0], p.b[1]) : 'tee'); y = a.y; c = a.club; amp = 1; t = 0; }
        const b = sh ? sh.from : p.b, s = stance(b, y, c), gy = lerp(W.ground(s[0], s[1]), W.ground(b[0], b[1]), .35), hit = c === PT ? SC.PHIT : SC.HIT, L = SC.swing(CL[c].id, t, clamp(amp, .12, 1), T, sh ? sm(hit + .06, 1, sh.t) * (c === PT ? .35 : 1) : 0), B = chain(tr(s[0], gy, s[1]), ry(y - Math.PI / 2)); if (!(sh && sh.ph !== 'swing' && Math.hypot(s[0] - CAM.eye[0], s[1] - CAM.eye[2]) < 1.5)) person(items, i, { M: B, skin: L.bones, c: [s[0], gy + 1, s[1]], club: c, cm: L.club }); a.w.x = s[0]; a.w.z = s[1]; a.w.y = gy; a.w.yaw = y - Math.PI / 2; if (G.cur === i || sh) focus = focus || [b[0], gy + .8, b[1]];
      } else if (!a.in && !inView(a.w.x, a.w.z, .7)) person(items, i, { M: chain(tr(a.w.x, a.w.y, a.w.z), ry(a.w.yaw)), skin: SC.walk(a.w.ph, a.w.v, T + i * 2.3), c: [a.w.x, a.w.y + 1, a.w.z] });
      // Balle
      const fl = ballNow(i); if (!(p.d && !fl) && (p.t || sh || G.cur === i) && !(fl && (fl.s === 'water'))) { const x = fl ? fl.x : p.b[0], z = fl ? fl.z : p.b[1], y = fl ? fl.y : W.ground(x, z) + P.BR; if (fl && fl.s === 'fly') roll(a, fl, dt); const d = Math.hypot(x - CAM.eye[0], y - CAM.eye[1], z - CAM.eye[2]), k = 1.18 + Math.max(0, d - 6) * (fl ? .085 : .045), r = P.BR * k, R = a.R; balls.push({ M: [R[0] * r, R[1] * r, R[2] * r, 0, R[3] * r, R[4] * r, R[5] * r, 0, R[6] * r, R[7] * r, R[8] * r, 0, x, y + (r - P.BR) * (fl && !fl.on ? 0 : 1), z, 1], tint: DYE[i % 8].map(Math.sqrt), d: d / k }); }
    });
    if (ctrl === 'walk' && !(shot && shot.i === me)) { const a = AV[me]; focus = [a.w.x, a.w.y + .8, a.w.z]; sr = 22; } if (shot && shot.ph !== 'swing') { focus = [shot.b.x, Math.max(W.h(shot.b.x, shot.b.z), shot.b.y - 8), shot.b.z]; sr = 22; const q = shot.b; if (q.s === 'fly') { shot.trail.push([q.x, q.y, q.z]); if (shot.trail.length > 46) shot.trail.shift(); } else if (shot.trail.length) shot.trail.splice(0, 2); } if (intro) focus = null;
    // Aperçu du tir
    let target = null, grid = null, spot = null;
    if (ctrl === 'aim' && !shot && G.ph === 'play' && !intro) {
      const pt = aim.c === PT, b = G.P[me].b, F = fw(aim.y), gy = W.ground(b[0], b[1]), up = pt ? Math.atan2(W.ground(b[0] + F[0] * .8, b[1] + F[1] * .8) - gy, .8) : (club().a + aim.e) * D2R; items.push({ m: MS.arrow, M: chain(tr(b[0], gy + (pt ? .03 : .05), b[1]), ry(aim.y), rx(-up), sc(pt ? .62 : 1)), c: [b[0], gy + .4, b[1]], r: 2 });   // la flèche : direction et hauteur de départ
      if (pt || dCup(me) < 26) grid = [H.cup[0], H.cup[1], clamp(dCup(me) * 1.25 + 5, 9, 26), pt ? .6 : .3];
    }
    if (shot && shot.trail.length > 2) { const t = shot.trail, n = t.length; for (let i = 1; i < n; i++) { const f = i / n, d = Math.hypot(t[i][0] - CAM.eye[0], t[i][1] - CAM.eye[1], t[i][2] - CAM.eye[2]), w = (.012 + d * .0022) * f; ribbon(LV, t[i - 1], t[i], w * .95, w, [1, 1, .97, .55 * f * f], [1, 1, .97, .55 * f * f]); } }
    if (ctrl === 'walk') { const g = goal(); if (g) { const y = W.ground(g.x, g.z), R = CAM.R, l = Math.hypot(R[0], R[2]) || 1, w = g.k === 'ball' ? .16 : .34, c = g.k === 'ball' ? [1, .95, .7] : [1, .78, .3], pu = .75 + .25 * Math.sin(T * 3), d = Math.hypot(g.x - CAM.eye[0], g.z - CAM.eye[2]), k = w * (1 + d * .012), fa = pu * sm(3, 18, d), o = (s, h) => [g.x + R[0] / l * s, y + h, g.z + R[2] / l * s]; for (const [m, al] of [[1, .3], [2.6, .13]]) tri(LA, [o(-k * m, 0), o(k * m, 0), o(k * m, 34), o(-k * m, 34)], [[...c, al * fa], [...c, al * fa], [...c, 0], [...c, 0]]); if (g.k === 'ball') spot = [g.x, g.z, 3, d < 60 ? .9 : 0]; else target = [g.x, g.z, 5.5, .55 * pu]; } }
    // Particules
    let n = 0; for (let i = parts.length - 1; i >= 0; i--) { const q = parts[i]; q.t += dt; if (q.t > q.l) { parts.splice(i, 1); continue; } q.v[1] -= q.g * dt; for (let j = 0; j < 3; j++) q.p[j] += q.v[j] * dt; const g = W.h(q.p[0], q.p[2]) + .01; if (q.p[1] < g && g > 0) { q.p[1] = g; q.v[0] *= .6; q.v[1] *= -.2; q.v[2] *= .6; } if (n < 900) PV.set([q.p[0], q.p[1], q.p[2], q.s * 2.4, q.c[0], q.c[1], q.c[2], Math.min(1, (1 - q.t / q.l) * 2.2)], n++ * 8); }
    const lines = []; if (LV.n) lines.push({ v: LV.v, n: LV.n, tri: true }); if (LA.n) lines.push({ v: LA.v, n: LA.n, tri: true, add: true });
    RD.frame({ t: T, eye: CAM.eye, F: CAM.F, R: CAM.R, U: CAM.U, th: CAM.v, wind: G.w, focus: focus || [CAM.eye[0] + CAM.F[0] * 16, CAM.tg[1], CAM.eye[2] + CAM.F[2] * 16], sr, items, balls, cup: [H.cup[0], H.cup[1], P.CUP], target, grid, spot, clear: ctrl === 'aim' || shot ? [G.P[G.cur >= 0 ? G.cur : me].b[0], G.P[G.cur >= 0 ? G.cur : me].b[1], .5] : null, gf: ctrl === 'aim' && !shot ? [G.P[me].b[0] - CAM.eye[0], G.P[me].b[1] - CAM.eye[2]] : null, lines, pts: { v: PV, n } }); tags();
    // Relevés du HUD liés à la caméra
    const i = shot ? shot.i : G.cur >= 0 ? G.cur : me, b = shot && shot.ph !== 'swing' ? [shot.b.x, shot.b.z] : G.P[i].b, d = Math.hypot(b[0] - H.cup[0], b[1] - H.cup[1]), tx = G.P[i].d && !shot ? '–' : d < 10 ? `${num(d)} m` : `${Math.round(d)} m`; if ($('hDist').textContent !== tx) $('hDist').textContent = tx; const ws = Math.hypot(G.w[0], G.w[1]); $('hWs').textContent = Math.round(ws * 3.6) + ' km/h'; $('hWd').style.transform = `rotate(${-wrap(Math.atan2(G.w[0], G.w[1]) - Math.atan2(CAM.F[0], CAM.F[2]))}rad)`;
  }
  function tags() {
    const el = $('tags'); if (!MULTI) return; if (el.childElementCount !== players.length) el.replaceChildren(...players.map((p, i) => { const s = mk('span', '', p.name); s.style.borderColor = PC[i % 8]; return s; }));
    AV.forEach((a, i) => { const s = el.children[i], hide = i === me || intro, p = hide ? null : project([a.w.x, a.w.y + (a.in ? 2.15 : 2), a.w.z]); if (!p || p[2] > 260 || p[0] < -60 || p[0] > stage.clientWidth + 60) { s.style.opacity = 0; return; } s.style.opacity = 1; s.style.transform = `translate(${p[0].toFixed(1)}px, ${p[1].toFixed(1)}px) translate(-50%, -100%)`; });
  }
  let last = performance.now(), pT = 0, pN = 0, low = 0;
  function frame(t) {
    requestAnimationFrame(frame); const raw = (t - last) / 1000; last = t; fdt = clamp(raw, 0, .05); if (!G || !W || !H || busy) return;
    if (!RD.lost && (ON || !modal)) { aimKeys(fdt); update(fdt); } if (!G || !H || busy) return; if (!RD.lost) { camera(fdt || .001); render(modal && !ON ? 0 : fdt); drawMini(fdt); } if (shot && $('bSkip').hidden === (MODE === 'ia' && shot.i !== me && shot.ph === 'fly')) ui();
    if (raw < 1.2 && !document.hidden && low < 5 && !modal) { pT += raw; if (++pN >= 70 || (pT > 3 && pN > 3)) { if (pT / pN > .03) { if (RD.lower()) low++; else low = 9; } pT = pN = 0; } }
  }

  // ── Chargement d'un parcours ──
  let busy = false;
  function withMap(id, then) { busy = true; $('load').classList.remove('off'); $('load').textContent = `${A.def(id).name} · préparation du parcours…`; requestAnimationFrame(() => setTimeout(() => { W = M.world.build(id); MAP = id; RD.load(SC.build(W)); bakePlan(); CAM.cut = true; MC = null; parts.length = 0; $('load').classList.add('off'); busy = false; last = performance.now(); then(); }, 40)); }

  // ── Résultats ──
  const ranking = () => { const key = (p) => [sumN(p), ...p.s.slice(G.n).map((x) => x)], cmp = (a, b) => { const x = key(a.p), y = key(b.p); if (x[0] !== y[0]) return x[0] - y[0]; for (let i = 1; i < Math.max(x.length, y.length); i++) { const d = (x[i] === undefined ? 99 : x[i]) - (y[i] === undefined ? 99 : y[i]); if (d) return d; } return 0; }, r = G.P.map((p, k) => ({ k, p })).sort((a, b) => cmp(a, b) || a.k - b.k); let rk = 0; r.forEach((x, i) => { if (!i || cmp(x, r[i - 1])) rk = i + 1; x.rk = rk; }); return r; };
  const rankRow = (r) => { const el = mk('div', 'rp' + (r.k === me ? ' me' : '')), h = mk('div', 'rh'), nm = mk('div', 'nm'); nm.append(mk('span', 'nn', players[r.k].name)); if (r.k === me && players[r.k].name !== 'Toi') nm.append(mk('span', 'tag', 'toi')); h.append(mk('span', 'rk r' + Math.min(r.rk, 4), r.rk), nm, mk('span', 'rl', A.rel(relOf(r.p))), mk('b', 'rt', sumN(r.p))); el.append(h); return el; };
  function career(el) { const o = end; el.hidden = !o; if (!o) return; const l = mk('div', 'ln'), b = mk('b', '', `${o.total} pts`); if (o.gain > 0) b.append(mk('em', '', ` +${o.gain}`)); l.append(mk('span', '', 'Carrière'), b); const out = [l]; if (o.next) { const p = mk('div', 'pb'), i = mk('i'); i.style.width = clamp(o.next.have / o.next.need * 100, 0, 100) + '%'; p.append(i); out.push(p, mk('span', '', `Encore ${o.next.need - o.next.have} pts pour « ${o.next.name} »`)); } for (const n of o.opened) out.push(mk('div', 'new', `⛳ Nouveau parcours : ${n}`)); el.replaceChildren(...out); }
  function nextBtn(id) { const b = $(id), n = A.list()[+MAP]; b.hidden = !(host && n && n.open); if (b.hidden) return; b.textContent = `Jouer ${n.name}`; b.onclick = () => { pick = n.id; restart(); }; }
  const daily = () => import('../../../js/utils/dailyChallenge.js').then((m) => m.checkDailyChallenge({ gameId: 'golf', wins: 1, score: end ? end.pts : 0 })).catch(() => { });
  const best = () => [end.pts ? `${end.pts} pts${end.record ? ' · nouveau record !' : ` · record ${end.best} pts`}` : `Record ${end.best} pts`, end.low ? `${end.lowRec ? 'Nouvelle meilleure carte' : 'Meilleure carte'} : ${end.low} coups` : ''].filter(Boolean).join('\n');
  function showEnd() { commit(); daily(); hud(); SFX.res(end.record ? -2 : 0); const p = G.P[0]; $('eMap').textContent = `${W.c.name} · ${G.n} trous`; $('eTot').textContent = `${sumN(p)} coups (${A.rel(relOf(p))})`; table($('eSub')); $('eBest').textContent = best(); career($('eCar')); nextBtn('bNext'); openModal('mEnd'); }
  function showRank() {
    commit(); const rows = ranking(), my = rows.find((r) => r.k === me), wn = rows.filter((r) => r.rk === 1), ri = (a, b) => { const d = mk('div', 'ri'); d.append(mk('small', '', a), mk('b', '', b)); return d; }; hud(); if (my.rk === 1) { daily(); confetti(H.cup[0], H.cupY, H.cup[1]); } SFX.res(my.rk === 1 ? -2 : 0); $('rMap').textContent = `${W.c.name} · ${G.n} trous`; $('rList').replaceChildren(...rows.map(rankRow)); table($('rTab'));
    $('rInfo').replaceChildren(ri('Ta place', `${my.rk}${my.rk === 1 ? 'er' : 'e'} sur ${players.length}${rows.some((o) => o !== my && o.rk === my.rk) ? ' ex æquo' : ''}`), ri(wn.length > 1 ? 'Ex æquo' : 'Vainqueur', `${wn.map((r) => players[r.k].name).join(' · ')}\n${sumN(wn[0].p)} coups${wn[0].p.s.length > G.n ? ' (trou supplémentaire)' : ''}`)); career($('rCar')); pick = A.open(MAP) ? MAP : '1';
    const maps = () => $('rankMaps').replaceChildren(...A.list().map((m) => { const b = mk('button', 'rmap-btn' + (!m.open ? ' lock' : m.id === pick ? ' on' : ''), m.name); b.append(mk('span', '', m.open ? `${m.n} trous` : `🔒 ${m.need} pts`)); if (m.open) b.onclick = () => { pick = m.id; maps(); }; else b.disabled = true; return b; })); maps(); $('rMapPick').hidden = !host; $('bRank').disabled = !host; $('bRank').textContent = host ? 'Rejouer' : 'En attente de l’hôte'; nextBtn('bNext2'); openModal('mRank');
  }

  // ── Boutons ──
  function pauseUI() { const o = $('oCart'), can = host && MODE !== 'ia' && !!G; o.hidden = MODE === 'ia'; for (const b of o.querySelectorAll('button')) { b.classList.toggle('on', (b.dataset.n === '1') === !!(G && G.cart)); b.disabled = !can || (!!shot && shot.i === me); } $('oCartTxt').textContent = ON && !host ? 'Seul l’hôte peut le changer.' : G && G.cart ? 'Tu conduis entre chaque coup.' : 'Tu passes directement d’un coup à l’autre.'; }
  for (const b of $('oCart').querySelectorAll('button')) b.onclick = () => { setCart(b.dataset.n === '1'); pauseUI(); };
  const snd = () => { $('bSound').textContent = 'Son : ' + (SFX.ok() ? 'activé' : 'coupé'); }; snd(); for (const e of ['touchend', 'click']) addEventListener(e, SFX.unlock, { passive: true, capture: true }); $('bSound').onclick = () => { SFX.on(!SFX.ok()); M.store.patch({ sound: soundOn }); snd(); SFX.ambient(); };
  $('bPause').onclick = () => { pauseUI(); openModal('mPause'); }; new MutationObserver(() => { if (!$('mPause').hidden) pauseUI(); }).observe($('mPause'), { attributes: true, attributeFilter: ['hidden'] }); $('bRules').onclick = () => openModal('mRules'); $('bRulesClose').onclick = closeModal; $('bResume').onclick = closeModal; $('bRestart').onclick = $('bAgain').onclick = $('bRank').onclick = restart;
  $('bMenu').onclick = $('bMenu2').onclick = $('bMenu4').onclick = () => { if (ON) return leave(); if (G && G.ph !== 'end') saveRun(); location.href = 'index.html'; };   // la partie locale reste sauvegardée : le menu propose de la reprendre
  const updateVP = () => { document.documentElement.style.setProperty('--vh', window.innerHeight + 'px'); document.documentElement.style.setProperty('--vw', window.innerWidth + 'px'); }; updateVP(); addEventListener('resize', updateVP); addEventListener('orientationchange', updateVP); if (window.ResizeObserver) new ResizeObserver(() => RD.resize()).observe(stage); addEventListener('resize', () => RD.resize());
  document.addEventListener('visibilitychange', () => { SFX.sleep(document.hidden); if (document.hidden) { cancelG(); if (!ON && G && !gone && G.ph !== 'end') saveRun(); } }); addEventListener('pagehide', () => { if (!ON && G && !gone && G.ph !== 'end') saveRun(); });

  // ── En ligne : l'hôte fait foi, les autres envoient leur visée, leur tir et leur position ──
  function bye(msg) { N.clearSavedRoom(); if (unsub) unsub(); unsub = null; clearInterval(hbT); $('wTitle').textContent = msg; $('wTxt').textContent = ''; openModal('mWait'); }
  async function leave() { const fin = !G || G.ph === 'end'; gone = true; live = false; if (unsub) unsub(); unsub = null; clearInterval(hbT); if (N.F.uid) { try { await Promise.race([N.leaveRoom(cfg.roomCode, !!G && G.ph !== 'end'), new Promise((r) => setTimeout(r, 2500))]); } catch (e) { } if (fin) N.clearSavedRoom(); } location.href = 'index.html'; }
  /** Coupure réseau : on gèle la partie ; au retour, l'hôte toujours en place republie son état. */
  function onLink(up) { if (up) { const was = live; live = linked = true; if (!was) { toast('Connexion rétablie', 1400); N.beat(cfg.roomCode); mine = ''; posS = ''; setTimeout(() => { if (live && host && G && !shot) saveRun(); }, 1500); } } else if (linked && live) { live = false; cancelG(); toast('Connexion perdue, reconnexion…', 6e5); } }
  function onRoom(d) {
    if (!d) return bye('La room a été fermée.'); if (!d.players || !d.players[N.F.uid]) return bye('Tu as quitté la room.'); room = d;
    if (!players.length) { const l = d.seats ? Object.values(d.seats) : []; if (!l.length) return; players.push(...l.map((x) => ({ u: x.u || '', name: String(x.n || 'Joueur'), ai: !x.u }))); me = players.findIndex((x) => x.u === N.F.uid); if (me < 0) return bye('Tu n’es pas dans cette partie.'); $('wTitle').textContent = 'En attente de l’hôte…'; }
    if (d.players[N.F.uid].away && !back) { back = true; upd({ [`players/${N.F.uid}/away`]: false, [`players/${N.F.uid}/lastSeen`]: N.ts() }); }
    const k = d.st ? JSON.parse(d.st).k : 0; if (d.st && (!G || (!host && k > seen)) && !busy) { seen = k; if (!G) { const s = d.shot; apply(d.st); if (s) lastShot = ''; } else pend = d.st; }
    const ih = N.hostOf(d) === N.F.uid; if (ih !== host) {
      if (host && d.st) { seen = 0; pend = d.st; } host = ih; $('bRestart').hidden = !host; if (host && d.leaderId !== N.F.uid) upd({ leaderId: N.F.uid }); if (host && G) { if (pend) { const p = pend; pend = null; apply(p); } if (G.ph === 'end') showRank(); else if (modal === 'mHole' && !cartOn()) { $('bGo').disabled = false; $('bGo').textContent = 'Continuer'; } aiT = .9; plan = null; holeT = 0; }
    }
    if (host && !G && !d.st && !busy) { if (modal === 'mWait') closeModal(); const id = A.open(d.mapId) ? d.mapId : '1'; withMap(id, () => newGame(A.lens(id).includes(d.len) ? d.len : A.count(id), d.cart !== false)); }
  }

  ui(); requestAnimationFrame(frame);
  if (ON) {
    $('bRestart').hidden = true; $('wTitle').textContent = 'Connexion…'; openModal('mWait'); $('load').classList.add('off'); $('bMenu3').onclick = () => leave();
    N.initFb().then((ok) => { if (!ok) return bye('Connexion impossible.'); const u1 = N.watch(cfg.roomCode, onRoom), u2 = N.watchLink(onLink); unsub = () => { u1(); u2(); }; N.beat(cfg.roomCode); hbT = setInterval(() => N.beat(cfg.roomCode), N.HB); }).catch((e) => { console.error(e); bye('Connexion impossible.'); });
  } else {
    const id = run && valid(run) ? run.map : A.open(String(SS.map)) ? String(SS.map) : '1';
    withMap(id, () => {
      if (!(run && valid(run))) { const n = A.lens(id).includes(SS.len) ? SS.len : A.count(id); newGame(n, MODE === 'solo' && SS.cart !== false); if (!Object.values(store().maps || {}).some((m) => m && m.played)) setTimeout(() => { if (ctrl === 'aim' && !shot) toast('Glisse pour viser, puis maintiens la jauge de droite et descends', 5500); }, 3200); return; }
      G = { g: run.g, id: run.id, n: run.n, cart: run.cart && MODE !== 'ia', h: run.h, ph: run.ph, cur: run.cur, tn: run.tn, w: run.w, tie: run.tie || null, P: run.P.map((p) => ({ s: p.s, c: p.c, b: p.b, d: p.d, t: p.t, y: p.y })) }; H = holeAt(G.h); avatars(); const L = run.L, a = AV[me], ok3 = (v) => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);
      if (L && cartOn()) { if (ok3(L.w)) a.w = MV.newWalker(W, L.w[0], L.w[1], L.w[2]); if (ok3(L.c)) a.c = MV.newCart(W, L.c[0], L.c[1], L.c[2]); a.in = !!L.in && !!a.c; } toast('Partie reprise', 1500); hud();
      if (G.ph !== 'play') { if (cartOn()) enterWalk(); showHole(); return; } const s = run.shot; if (s && s.id === tid() && okQ(s.q)) { beginTurn(); intro = null; fire(G.cur, s.q); return; }   // une balle partie avant la fermeture est rejouée à l'identique
      if (myTurn() && (!cartOn() || (L && L.aim))) { enterAim(); if (L && Number.isInteger(L.club) && CL[L.club] && Number.isFinite(L.y)) { aim.c = L.club; aim.y = L.y; if (Number.isFinite(L.y0)) aim.y0 = L.y0; aim.e = clamp(+L.e || 0, CL[L.club].da[0], CL[L.club].da[1]); clubUI(); } } else if (cartOn()) enterWalk(); else beginTurn();
    });
  }
})();
