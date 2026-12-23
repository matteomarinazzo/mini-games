// Chef d'orchestre : entrées, caméra, boucle à pas fixe, HUD, sauvegarde, tournois, match contre l'IA et duel en ligne.
import { Play, DT, REACH, toW, SWING } from './core/play.js';
import { Rules, WHY } from './core/rules.js';
import { AI } from './core/ai.js';
import * as P from './core/physics.js';
import * as GL from './core/gl.js';
import * as SC from './core/scene.js';
import * as C from './core/career.js';
import * as ST from './core/store.js';
import * as SND from './core/audio.js';
import * as N from './net.js';

const $ = (id) => document.getElementById(id), { V, chain, tr, basis } = GL, { clamp } = P, D = ST.read(), coarse = matchMedia('(pointer: coarse)').matches, stage = $('stage');
const cfg = ST.config.read() || (D.run ? { mode: D.run.mode, resume: true } : { mode: 'solo' }), mode = cfg.mode, online = mode === 'online';
let G = null, env = null, board = null, play = null, ai = null, foe = null, duel = null, room = null, paused = false, over = false, last = 0, acc = 0, T = 0, foeR = null, meR = null, foeH = null, meH = null, ballM = null, offs = [], hb = null, busy = false, names = ['Toi', 'Adversaire'], ring = null, shown = [0, 1, 0], ease = null, slow = 0, cheer = .15, leaving = false;
const aid = coarse ? { a: 1, r: .18, m: .62 } : { a: .82, r: .13, m: .18 }, ME = { blade: 'club', rubber: 'classic', outfit: 'red' };   // aide à la frappe : au doigt, viser est moins précis qu'à la souris

// ── Rendu : création une seule fois, salle selon la partie ──
try { G = GL.create($('gl')); } catch (e) { console.error(e); }
if (!G) { $('load').textContent = 'WebGL 2 est indisponible sur cet appareil.'; throw new Error('WebGL2'); }
const fit = () => G.resize(stage.clientWidth, stage.clientHeight); fit(); addEventListener('resize', fit); addEventListener('orientationchange', () => setTimeout(fit, 250));
function dress(hall, b) { env?.free(); foeH?.free(); meH?.free(); foeR?.free(); meR?.free(); board ||= SC.scoreboard(G); ballM ||= SC.ballMesh(G); env = SC.hall(G, hall, board.tex); meR = SC.racket(G, ME); foeR = SC.racket(G, b.gear); meH = SC.human(G, { outfit: ME.outfit, skin: '#dba57c', num: 1 }); foeH = SC.human(G, b.look); }

// ── Commandes ──
const keys = new Set(), M = { x: 0, y: 0, has: false, moves: [], want: null, joy: [0, 0], tx: .22, ty: 1, touch: false };
addEventListener('keydown', (e) => { if (e.code === 'Escape' || e.code === 'KeyP') { if (!e.repeat) onEsc(); return; } keys.add(e.code); if (e.repeat) return; if (e.code === 'Space') { e.preventDefault(); act('drive'); } else if (e.code === 'KeyE' || e.code === 'ControlLeft') act('slice'); if (e.code.startsWith('Arrow')) e.preventDefault(); }); addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); M.joy = [0, 0]; });
const act = (k) => { if (!paused && !over) M.want = k; };
/** Coordonnées dans la zone de jeu, même quand la page est pivotée en paysage sur mobile. */
const rot = () => { const t = getComputedStyle(document.body).transform; return t && t !== 'none'; }, loc = (e) => { const r = stage.getBoundingClientRect(); return rot() ? [e.clientY - r.top, r.right - e.clientX] : [e.clientX - r.left, e.clientY - r.top]; };
function moved(dx, dy) { M.moves.push([performance.now(), dx, dy]); }
stage.addEventListener('contextmenu', (e) => e.preventDefault());
// souris : un clic dans le jeu la capture (curseur masqué, gestes sans bord d'écran) ; Échap ou une fenêtre la rend
let cap = false, own = false; const hide = (v) => { cap = v; document.body.classList.toggle('cap', v); }, locked = () => document.pointerLockElement === stage;
function grab() { hide(true); if (!locked()) try { stage.requestPointerLock?.()?.catch?.(() => { }); } catch { /* refusée : position absolue, nouvel essai au prochain clic */ } }
function release() { hide(false); if (locked()) { own = true; document.exitPointerLock(); } }
document.addEventListener('pointerlockchange', () => { if (locked()) { if (!cap) release(); return; } if (own) { own = false; return; } hide(false); if (!document.hidden && !paused) pause(true); });
stage.addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return; M.touch = false; if (locked()) { const r = rot(), dx = r ? e.movementY : e.movementX, dy = r ? -e.movementX : e.movementY; if (Math.abs(dx) > 400 || Math.abs(dy) > 400) return; moved(dx, dy); M.x = clamp(M.x + dx, 0, stage.clientWidth); M.y = clamp(M.y + dy, 0, stage.clientHeight); return; } const [x, y] = loc(e); if (M.has) moved(x - M.x, y - M.y); M.x = x; M.y = y; M.has = true; });
stage.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' || e.target.closest('button')) return; if (!locked()) { [M.x, M.y] = loc(e); M.has = true; M.touch = false; } if (e.pointerType === 'mouse') grab(); act(e.button === 2 || e.shiftKey ? 'slice' : 'drive'); });
// tactile : joystick à gauche, raquette à droite (glisser = déplacer, geste vif = frapper dans cette direction, toucher bref = frapper)
const fingers = new Map(), joy = $('joy');
stage.addEventListener('touchstart', (e) => { for (const t of e.changedTouches) { if (t.target.closest('button')) continue; const p = loc(t), left = p[0] < stage.clientWidth * .36; fingers.set(t.identifier, { left, x: p[0], y: p[1], x0: p[0], y0: p[1], t: performance.now(), d: 0, hit: 0 }); M.touch = true; if (left) { joy.style.left = p[0] + 'px'; joy.style.top = p[1] + 'px'; joy.classList.add('on'); } } e.preventDefault(); }, { passive: false });
stage.addEventListener('touchmove', (e) => { for (const t of e.changedTouches) { const f = fingers.get(t.identifier); if (!f) continue; const p = loc(t); if (f.left) { let x = (p[0] - f.x0) / 46, y = (p[1] - f.y0) / 46; const n = Math.hypot(x, y); if (n > 1) { x /= n; y /= n; } M.joy = [x, y]; joy.firstElementChild.style.transform = `translate(${x * 34}px, ${y * 34}px)`; } else { const dx = p[0] - f.x, dy = p[1] - f.y; f.d += Math.hypot(dx, dy); moved(dx, dy); const k = scalePx() * 1.35; M.tx += dx * k; M.ty -= dy * k; const g = gesture(), n = Math.hypot(...g), now = performance.now(); if (n > 2.1 && now - f.hit > 320) { f.hit = now; act(g[1] < -1.3 && Math.abs(g[1]) > Math.abs(g[0]) ? 'slice' : 'drive'); } } f.x = p[0]; f.y = p[1]; } e.preventDefault(); }, { passive: false });
const lift = (e) => { for (const t of e.changedTouches) { const f = fingers.get(t.identifier); if (!f) continue; fingers.delete(t.identifier); if (f.left) { M.joy = [0, 0]; joy.classList.remove('on'); joy.firstElementChild.style.transform = ''; } else if (f.d < 14 && performance.now() - f.t < 260) act('drive'); } }; stage.addEventListener('touchend', lift); stage.addEventListener('touchcancel', lift);
$('bSlice').addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); act('slice'); }, { passive: false }); $('bHit').addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); act('drive'); }, { passive: false });

// ── Caméra : derrière le joueur, suit ses déplacements sans à-coup ──
const cam = { x: 0, d: 2.05, eye: [0, 1.6, 3.05], at: [0, .84, -.55], th: .46 };
function camera(dt, snap) { const p = play.pl[0], k = snap ? 1 : 1 - Math.exp(-dt * 7), asp = stage.clientWidth / Math.max(1, stage.clientHeight); cam.x += (p.x - cam.x) * k; cam.d += (p.d - cam.d) * k; cam.eye = [cam.x * .74, 1.6 + (cam.d - 2) * .1, cam.d + 1.02]; cam.at = [cam.x * .4, .84, -.6]; cam.th = clamp(.8 / asp, .44, .62); }
const plane = () => play.pl[0].d - REACH.arm, scalePx = () => 2 * cam.th * (cam.eye[2] - plane()) / Math.max(1, stage.clientHeight);
/** Point du plan de frappe situé sous le curseur. */
function cursor() { const w = stage.clientWidth, h = stage.clientHeight, z = V.norm(V.sub(cam.at, cam.eye)), x = V.norm(V.cross(z, [0, 1, 0])), y = V.cross(x, z), u = (M.x / w * 2 - 1) * cam.th * w / h, v = (1 - M.y / h * 2) * cam.th, d = V.add(z, V.add(V.mul(x, u), V.mul(y, v))), t = (plane() - cam.eye[2]) / d[2]; return [cam.eye[0] + d[0] * t, cam.eye[1] + d[1] * t]; }
/** Vitesse du geste sur les 70 dernières millisecondes, en m/s dans le plan de frappe. */
function gesture() { const n = performance.now(); while (M.moves.length && n - M.moves[0][0] > 70) M.moves.shift(); let x = 0, y = 0; for (const m of M.moves) { x += m[1]; y += m[2]; } const k = scalePx() / .07; return [clamp(x * k, -9, 9), clamp(-y * k, -9, 9)]; }
function human() {
  const p = play.pl[0], o = { mx: 0, md: 0, hit: null, toss: false, g: gesture() }, k = (...c) => c.some((q) => keys.has(q)); if (!paused) { o.mx = (k('KeyD', 'ArrowRight') ? 1 : 0) - (k('KeyA', 'ArrowLeft') ? 1 : 0) + M.joy[0]; o.md = (k('KeyS', 'ArrowDown') ? 1 : 0) - (k('KeyW', 'ArrowUp') ? 1 : 0) + M.joy[1]; }
  if (M.touch || !M.has) { M.tx = clamp(M.tx, -REACH.x, REACH.x); M.ty = clamp(M.ty, REACH.y0, REACH.y1); o.tx = p.x + M.tx; o.ty = M.ty; } else [o.tx, o.ty] = cursor();
  const b = play.b, mine = play.phase === 'toss' ? play.rules.server === 0 : play.phase === 'live' && play.rules.last !== 0; if (mine && aid.m && ring) { const dx = ring.X - o.tx, dy = ring.Y - o.ty, q = Math.hypot(dx, dy), far = M.touch ? .5 : .34, w = q < far ? aid.m * (1 - q / far * .5) : 0; o.tx += dx * w; o.ty += dy * w; } if (play.phase === 'toss' && mine) { o.ty += (clamp(b.p[1], .86, 1.2) - o.ty) * Math.min(.9, .65 + aid.m); o.tx += (b.p[0] - o.tx) * .85; }
  if (M.want && !paused) { if (play.phase === 'hold' && play.rules.server === 0) o.toss = true; else o.hit = M.want; M.want = null; } return o;
}

// ── HUD et messages ──
const say = (t, s = '', c = '') => { const e = $('msg'); e.innerHTML = '<b></b><span></span>'; e.firstChild.textContent = t; e.lastChild.textContent = s; e.className = 'on ' + c; clearTimeout(say.t); say.t = setTimeout(() => { e.className = ''; }, 1500); }, hint = (t) => { if (hint.v !== t) { hint.v = t; $('hint').textContent = t || ''; $('hint').hidden = !t; } };
function hud() { const r = play.rules, k = [r.pts, r.sets, r.server, r.win, play.phase === 'live' ? r.shots : 0, r.setPoint, r.matchPoint].join('|'); if (hud.k === k) return; hud.k = k; $('p0').textContent = r.pts[0]; $('p1').textContent = r.pts[1]; $('n0').textContent = names[0]; $('n1').textContent = names[1]; $('c0').classList.toggle('sv', r.server === 0); $('c1').classList.toggle('sv', r.server === 1); for (const i of [0, 1]) $('s' + i).replaceChildren(...Array.from({ length: r.win }, (_, j) => { const e = document.createElement('i'); if (j < r.sets[i]) e.className = 'on'; return e; })); $('hSet').textContent = `${r.over ? r.log.length : r.setNo + 1}`; $('hRal').textContent = play.phase === 'live' ? r.shots : '–'; board.set(names, r.pts, r.sets, r.server); }

// ── Événements de la partie ──
function onEvents() {
  for (const [k, i] of play.ev) {
    ai?.event(k, i); const x = i.x ?? 0;
    if (k === 'hit') { SND.play('racket', { v: i.v, x: i.p[0], spin: Math.min(1, V.len(i.spin) / 300) }); cheer = Math.max(cheer, .15 + i.n * .03); if (i.s === 0 && !i.remote) { const s = i.spin[0]; $('last').textContent = `${Math.round(i.v * 3.6)} km/h · ${s < -90 ? 'lifté' : s > 90 ? 'coupé' : Math.abs(i.spin[1]) > 110 ? 'latéral' : 'à plat'}`; $('last').className = ''; void $('last').offsetWidth; $('last').className = 'on'; } if (i.remote) foeSwing(i.kind); ring = null; }
    else if (k === 'table') SND.play('table', { v: i.v * 1.4, x }); else if (k === 'net') SND.play('net', { x }); else if (k === 'floor' || k === 'edge') SND.play('floor', { v: i.v, x }); else if (k === 'swing') SND.play('swing', { x: i.s ? -.1 : .1 }); else if (k === 'toss') { if (duel && i.s === 0) duel.sendToss(); }
    else if (k === 'point') { const w = i.winner; if (w < 0) say('À rejouer', i.why === 'resume' ? 'Reprise de la partie' : WHY.let); else { say(w === 0 ? 'Point pour toi !' : 'Point adverse', WHY[i.why] + (i.shots > 5 ? ` · ${i.shots} coups` : ''), w === 0 ? 'ok' : 'ko'); SND.play(w === 0 ? 'good' : 'bad'); if (env && SC.HALLS[hallId].crowd) SND.play(i.shots > 4 || w === 0 ? 'clap' : 'ooh', { n: Math.min(2.5, .5 + i.shots * .15) }); cheer = 1; } }
    else if (k === 'score' || k === 'let' || k === 'set' || k === 'match') { if (k === 'set') { const l = play.rules.log.at(-1); setTimeout(() => say(i.set === 0 ? 'Manche gagnée !' : 'Manche perdue', `${l[0]} – ${l[1]}`, i.set === 0 ? 'ok' : 'ko'), 60); SND.play('clap', { n: 1.5 }); } else if (k === 'score') { const m = play.rules.matchPoint, s = play.rules.setPoint; if (m >= 0) setTimeout(() => say('Balle de match', names[m]), 40); else if (s >= 0) setTimeout(() => say('Balle de manche', names[s]), 40); }
      if (duel) { duel.rally(duel.r + 1); if (duel.isHost) pushScore(); } else if (k !== 'match') saveRun(); if (k === 'match') finished(i.match === 0); }
  }
  play.ev.length = 0;
}
let hallId = 'club'; const foeSwing = (kind) => { play.pl[1].sw = { t: .04, kind }; };
/** Sauvegarde après chaque point : un rechargement reprend au même score. */
function saveRun() { if (online || over) return; ST.patch({ run: { mode, foe: foe.id, cup: cfg.cup || '', hall: hallId, rules: play.rules.save(), stats: play.stats, long: play.long } }); }
const totalPts = () => { const a = [0, 0]; for (const l of play.rules.log) { a[0] += l[0]; a[1] += l[1]; } if (!play.rules.over) { a[0] += play.rules.pts[0]; a[1] += play.rules.pts[1]; } return a; };
function finished(win) {
  over = true; const r = play.rules, st = play.stats[0], pts = totalPts(); let sub = '', gift = [], next = '', again = !online || !!duel?.isHost;
  if (mode === 'solo') {
    const d = ST.read(), b = d.brackets[cfg.cup], i = C.CUPS.findIndex((c) => c.id === cfg.cup), cup = C.CUPS[i];
    if (C.live(b)) {
      const left = b.line.length; C.advance(b, win); again = !win || b.won; sub = !win ? `Éliminé en ${C.ROUND(left).toLowerCase()}` : b.won ? `Vainqueur · ${cup.name}` : `Qualifié : ${C.ROUND(left / 2).toLowerCase()}`; if (win) next = b.won ? (C.CUPS[i + 1] ? 'Tournoi suivant' : '') : 'Match suivant';
      const shut = Object.keys(C.GATE).filter((h) => !ST.hallOpen(h, d)); if (b.won) { d.cups[cup.id] = (d.cups[cup.id] || 0) + 1; gift = [C.CUPS[i + 1] && !ST.cupOpen(i + 1) ? C.CUPS[i + 1].name : '', ...shut.filter((h) => ST.hallOpen(h, d)).map((h) => SC.HALLS[h].name)].filter(Boolean); } ST.patch({ brackets: d.brackets, cups: d.cups }); $('bNext').onclick = () => { if (b.won) cfg.cup = C.CUPS[i + 1].id; begin(false); };
    }
  }
  if (!online) ST.patch({ run: null }); if (win) import('../../../js/utils/dailyChallenge.js').then((m) => m.checkDailyChallenge({ gameId: 'ping-pong', wins: 1 })).catch(() => { });
  $('eTtl').textContent = win ? 'Victoire !' : 'Défaite'; $('eSub').textContent = sub || (win && names[0] === 'Toi' ? 'Tu gagnes le match' : `${win ? names[0] : names[1]} gagne le match`); $('eScore').textContent = `${r.sets[0]} – ${r.sets[1]}`; $('eLog').textContent = r.log.map((l) => l.join(' – ')).join('   ·   ');
  $('eStats').replaceChildren(...[['Points', `${pts[0]} – ${pts[1]}`], ['Coup le plus rapide', `${Math.round(st.max * 3.6)} km/h`], ['Échange le plus long', `${play.long} coups`], ['Coups gagnants', st.winners], ['Services gagnants', st.aces], ['Fautes', st.faults]].map(([a, b]) => { const e = document.createElement('div'), t = document.createElement('small'), v = document.createElement('b'); t.textContent = a; v.textContent = b; e.append(t, v); return e; }));
  $('eGift').hidden = !gift.length; $('eGift').textContent = `Débloqué : ${gift.join(' · ')}`; $('bNext').hidden = !next; $('bNext').textContent = next; $('bAgain').hidden = !again; $('bAgain').classList.toggle('secondary', !!next); $('bLobby').hidden = !(online && duel?.isHost); $('eWait').hidden = !(online && !duel?.isHost); setTimeout(() => { $('mEnd').hidden = false; release(); SND.play(win ? 'win' : 'lose'); }, 1500);
}

// ── Affichage d'une image ──
/** Raquette : la face suit le geste, le manche pointe vers le coude, la main tourne entre coup droit et revers. */
function hold(p, s, dt) { const face = s ? 1 : -1, w = toW(s, p.rx, p.ry, p.rd), u = p.sw ? Math.min(1, p.sw.t / SWING) : 0, k = Math.sin(u * Math.PI), kd = p.sw?.kind, tp = kd === 'slice' ? .5 * k + .15 : kd === 'drive' ? -.32 * k : .02; p.tilt = (p.tilt || 0) + (tp - (p.tilt || 0)) * Math.min(1, dt * 22); const el = toW(s, p.x + .27, .95, p.d + .04), n0 = V.norm([clamp((p.x - p.rx) * -face * .25, -.3, .3), Math.sin(p.tilt), face * Math.cos(p.tilt)]); let h = V.sub(el, w); h = V.norm([h[0] * 1.15, h[1] * .9 - .16, h[2] * .35]); const y = V.norm(V.sub(V.mul(h, -1), V.mul(n0, -V.dot(h, n0)))); p.back = (p.back || 0) + ((p.rx < p.x - .02 ? 1 : 0) - (p.back || 0)) * Math.min(1, dt * 12); const a = p.back * Math.PI, x0 = V.cross(y, n0), z = V.add(V.mul(n0, Math.cos(a)), V.mul(x0, Math.sin(a))), x = V.cross(y, z); return { M: basis(x, y, z, w), hand: V.add(w, V.mul(y, -.118)), w }; }
function quadLine(o, a, b, w, c, al, be = al) { const v = V.norm(V.cross(V.sub(b, a), V.sub(cam.eye, a))), s = V.mul(v, w), q = [V.add(a, s), V.sub(a, s), V.sub(b, s), V.add(b, s)], C2 = [al, al, be, be]; for (const i of [0, 1, 2, 0, 2, 3]) o.push(...q[i], ...c, C2[i]); }
function predict() { if (!(play.phase === 'live' && play.rules.last !== 0 && !play.frozen)) { ring = null; return; } if (ring && T - ring.t0 < .05) return; const D0 = plane() - .12, tr0 = P.trace(play.b, 1.3, 1 / 90); let ok = play.rules.bounced, r = null; for (const q of tr0) { if (q.side === 0 && q.bounces >= 1) { if (ok && q.bounces > (play.rules.bounced ? 0 : 1)) break; ok = true; } if (ok && q.p[2] >= D0) { r = { X: q.p[0], Y: q.p[1], left: q.t, t0: T, z: q.p[2] }; break; } } ring = r; }
function draw(dt) {
  const [a, b] = play.pl, A = hold(a, 0, dt), B = hold(b, 1, dt), items = [...meR.items(A.M), ...foeR.items(B.M)], bp = play.b.p;
  // en ligne : la balle attend au contact de l'adversaire le temps que son coup arrive, puis rejoint sa vraie trajectoire
  let target = bp.slice(); if (ease) { ease.t += dt; const k = Math.min(1, ease.t / .14); target = V.mix(ease.p, bp, k * k * (3 - 2 * k)); if (k >= 1) ease = null; } else if (duel && play.phase === 'live' && play.rules.last === 0 && play.rules.bounced && -bp[2] > b.d - .5 && slow < .32 && Math.abs(-bp[0] - b.rx) < .4) { slow += dt; target = shown.slice(); } shown = target;
  const far = 1 + clamp((1.5 - shown[2]) / 3.5, 0, 1) * .4; items.push({ ...ballM, M: chain(tr(...shown), spinM(dt), [far, 0, 0, 0, 0, far, 0, 0, 0, 0, far, 0, 0, 0, 0, 1]) });   // un peu grossie au loin pour rester lisible
  items.push(...foeH.pose([-b.x, 0, -b.d], 1, B.hand, shown, dt, { t: T, hold: play.phase === 'hold' && play.rules.server === 1 ? shown : null })); items.push({ m: foeH.grip.m, mat: foeH.grip.mat, M: tr(...B.hand) }); items.push(...meH.pose([a.x, 0, a.d + .12], -1, A.hand, shown, dt, { t: T, only: 'arm' })); items.push({ m: meH.grip.m, mat: meH.grip.mat, M: tr(...A.hand) });
  const L = [];
  if (ring) { const n = 28, r = .05 + clamp(ring.left - (T - ring.t0), 0, .8) * .22, c = [ring.X, ring.Y, plane()], near = Math.hypot(ring.X - a.rx, ring.Y - a.ry) < play.radius[0], col = near ? [.45, 1, .6] : [1, .85, .35]; for (let i = 0; i < n; i++) { const u = i / n * Math.PI * 2, w = (i + 1) / n * Math.PI * 2; quadLine(L, [c[0] + Math.cos(u) * r, c[1] + Math.sin(u) * r, c[2]], [c[0] + Math.cos(w) * r, c[1] + Math.sin(w) * r, c[2]], .0032, col, .85); } }
  cheer += (.15 - cheer) * Math.min(1, dt * .8); G.frame({ eye: cam.eye, at: cam.at, th: cam.th, env, items, lines: L.length ? new Float32Array(L) : null, t: T * (.6 + cheer * 2.2), cheer });
}
let sp = [0, 0]; const spinM = (dt) => { const w = play.b.w; sp[0] += w[0] * dt * .25; sp[1] += w[1] * dt * .25; return chain(GL.rx(sp[0]), GL.ry(sp[1])); };

// ── Boucle ──
function tick() { const h = human(), o = [h, ai && !paused ? ai.update(play, DT) : {}]; if (duel && play.phase === 'hold' && play.rules.server === 0 && play.hold > 30) { play.rules.floor(); play.finish(); } play.step(o); if (play.ev.length) onEvents(); }
let low = 0, frames = 0;
function advance(now) { if (!last) last = now; const el = Math.min(.25, (now - last) / 1000); last = now; if (!play) return 0; if (!online && (paused || over && play.phase === 'over')) { if (over) T += el; return el; } T += el; acc += el; let k = 0; while (acc >= DT && k++ < 40) { acc -= DT; tick(); } return el; }
function frame(now) {
  requestAnimationFrame(frame); const el = advance(now); if (!play || !env) return; if (duel) { duel.sendPos(play.pl[0], paused ? 1 : 0); net(el); } camera(el); predict(); draw(el || 1 / 60); hud(); guide();
  if (el > .034 && !paused && el < .2) low++; if (++frames >= 90) { if (low > 45 && G.lower()) fit(); low = frames = 0; }
}
function guide() { const r = play.rules; if (paused || over) return hint(''); if (play.phase === 'hold') hint(r.server === 0 ? (coarse ? 'Touche l’écran pour lancer la balle' : 'Clique pour lancer la balle') : online ? `Service : ${names[1]}` : coarse || cap ? '' : 'Clique pour capturer la souris, Échap pour la libérer'); else if (play.phase === 'toss' && r.server === 0) hint(coarse ? 'Frappe quand elle redescend' : 'Clique quand elle redescend (clic droit : coupé)'); else hint(''); }

// ── Fenêtres ──
const pause = (v) => { if (over || !play) return; paused = v; $('mPause').hidden = !v; $('mRules').hidden = true; $('pInfo').hidden = !online; $('bRestart').hidden = online; if (v) release(); SND.play('click'); if (!v) last = 0; }, rules = (v) => { $('mRules').hidden = !v; paused = v && !over; if (v) $('mPause').hidden = true; if (v) release(); if (!v) last = 0; }, onEsc = () => { if (!$('mRules').hidden) rules(false); else if (!over) pause(!paused); };
async function menu() { if (busy) return; busy = true; if (play && !over) saveRun(); if (online) { stopAll(); try { await N.leave(cfg.code, true); } catch (e) { console.warn(e); } } location.href = 'index.html'; }
SND.setSound(D.sound); const snd = () => { $('bSound').textContent = 'Son : ' + (SND.isOn() ? 'activé' : 'coupé'); }; snd(); $('bSound').onclick = () => { const v = !SND.isOn(); if (v) SND.siteOn(); SND.setSound(v); ST.patch({ sound: v }); snd(); };
$('bPause').onclick = () => pause(true); $('bResume').onclick = () => pause(false); $('bRestart').onclick = () => { pause(false); begin(false); }; for (const b of ['bMenu', 'bBack', 'bMenu2', 'bMenu3']) $(b).onclick = menu; $('bRules').onclick = () => rules(true); $('bRulesClose').onclick = () => rules(false); $('mRules').onclick = (e) => { if (e.target === e.currentTarget) rules(false); }; $('bAgain').onclick = () => (online ? launch() : begin(false));
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (!online && play && !over && !paused) pause(true); } else last = 0; }); addEventListener('pagehide', () => { if (play && !over) saveRun(); });

// ── Solo (tournois) et match contre l'IA ──
function setup(rules) { play = new Play({ rules, assist: [aid.a, 1], radius: [aid.r, .1] }); over = false; paused = false; ring = null; ease = null; hud.k = null; $('mEnd').hidden = true; $('load').hidden = true; M.tx = .22; M.ty = 1; camera(0, true); shown = play.b.p.slice(); acc = 0; last = 0; }
function begin(resume) {
  const d = ST.read(), run = resume && d.run?.mode === mode ? d.run : null; let win, title;
  if (mode === 'solo') {
    const i = Math.max(0, C.CUPS.findIndex((c, k) => c.id === (run?.cup || cfg.cup || d.cup) && ST.cupOpen(k, d))), cup = C.CUPS[i], b = C.live(d.brackets[cup.id]) ? d.brackets[cup.id] : C.draw(cup); d.brackets[cup.id] = b; ST.patch({ cup: cup.id, brackets: d.brackets }); cfg.cup = cup.id; foe = C.rival(b); hallId = cup.hall; win = cup.win[b.round] || 2; title = `${cup.name} · ${C.ROUND(b.line.length).toLowerCase()}`;
  } else { const near = C.PLAYERS.filter((p) => p.lv >= 50 && p.lv <= 76); foe = run ? C.byId(run.foe) : near[Math.random() * near.length | 0]; hallId = run?.hall || (ST.hallOpen(cfg.hall, d) ? cfg.hall : d.hall); win = cfg.win || d.win; title = `${C.styleName(foe)} · ${foe.from}`; }   // niveau automatique, entre moyen et difficile
  ai = new AI(1, foe.lv, foe.style); names = [(ST.name.get() || 'Toi').slice(0, 12), foe.name]; if (names[0] === 'Joueur') names[0] = 'Toi'; if (begin.done !== hallId + foe.id) { dress(hallId, foe); begin.done = hallId + foe.id; }
  setup(run ? Rules.load(run.rules) : new Rules(win, Math.random() < .5 ? 0 : 1)); if (run?.stats?.length === 2) { play.stats = run.stats; play.long = run.long || 0; } ai.attach(play.pl[1]); ST.config.write({ ...cfg, resume: true }); saveRun(); say(run ? 'On reprend' : names[1], run ? `${play.rules.pts[0]} – ${play.rules.pts[1]}` : title);
}

// ── En ligne ──
const wait = (t, x) => { $('wTtl').textContent = t; $('wTxt').textContent = x || ''; $('mWait').hidden = false; release(); }, unwait = () => { $('mWait').hidden = true; }, stopAll = () => { duel?.stop(); for (const f of offs) try { f && f(); } catch { /* déjà fermé */ } offs = []; clearInterval(hb); };
/** Score enregistré avec la numérotation de la room (place 0 = premier inscrit), relu par les deux joueurs. */
const flip = (o, i) => (i ? { ...o, first: 1 - o.first, sets: o.sets.slice().reverse(), pts: o.pts.slice().reverse(), log: (o.log || []).map((x) => x.slice().reverse()) } : o);
function pushScore() { N.put(cfg.code, { sc: JSON.stringify({ ep: room.game.ep, r: duel.r, n: Date.now() % 1e6, ...flip(play.rules.save(), duel.me) }) }); }
async function launch() { if (busy) return; busy = true; const g = room.game; await N.put(cfg.code, { live: null, sc: null, game: { ...g, ep: g.ep + 1, first: 1 - (g.first || 0) } }); busy = false; }
function openGame(g) {
  if (room.game?.ep === g.ep) return; room.game = g; const u = g.uids.split(','); if (!u.includes(N.F.uid)) { location.href = 'index.html'; return; } duel?.stop(); const i = u.indexOf(N.F.uid), op = room.players[u[1 - i]] || {}; hallId = Object.hasOwn(SC.HALLS, g.hall) ? g.hall : 'club';
  foe = { gear: { blade: 'ash', rubber: 'blue' }, look: { outfit: 'blue', skin: '#e0ac86', hair: '#4a2c18', style: 0, num: 10 } }; names = [ST.name.get() || 'Toi', String(op.name || 'Joueur').slice(0, 15)]; dress(hallId, foe);
  const sc = room.sc && room.sc.ep === g.ep ? room.sc : null; setup(sc ? Rules.load(flip(sc, i)) : new Rules(g.win || 2, (g.first || 0) === i ? 0 : 1)); play.pl[1].net = true; const nets = { x: 0, d: 2.05, rx: .2, ry: 1 }; ai = null;
  duel = new N.Duel(cfg.code, u, play, { toss: (dt) => play.remoteToss(1, dt), hit: (st, dt, info) => { const from = shown.slice(), q = play.pl[1]; q.rx = -st.p[0]; q.ry = st.p[1]; nets.rx = q.rx; nets.ry = q.ry; play.remoteHit(1, st, dt, info); ease = { p: from, t: 0 }; slow = 0; }, end: (r) => { if (r.winner >= 0 || play.phase !== 'dead') play.settle(r); }, pos: (a) => { Object.assign(nets, { x: a[0], d: a[1], rx: a[2], ry: a[3], away: !!a[4] }); }, score: (v) => { if (typeof v !== 'string') return; let o; try { o = JSON.parse(v); } catch { return; } if (o.ep !== room.game.ep) return; room.sc = o; const f = flip(o, duel?.me), q = play.rules; if (duel && !duel.isHost && (o.r !== duel.r || [f.sets, f.pts].join() !== [q.sets, q.pts].join())) { play.rules = Rules.load(f); play.ready(); duel.rally(o.r); hud.k = null; if (play.rules.over && !over) { play.phase = 'over'; finished(play.rules.winner === 0); } } } });
  duel.isHost = room.leaderId === N.F.uid; duel.nets = nets; play.remote = duel; play.onHit = (x, b) => duel.sendHit(x, b); duel.rally(sc ? sc.r : 0); if (sc) { if (play.rules.over) { play.phase = 'over'; finished(play.rules.winner === 0); } else { if (duel.isHost) pushScore(); if (!duel.late0(room.end)) duel.sendEnd({ winner: -1, why: 'resume' }); } } else if (duel.isHost) pushScore(); room.end = null; unwait(); say(names[1], 'Bon match !');
}
function net(dt) { const q = play.pl[1], t = duel.nets, k = Math.min(1, dt * 12); q.x += (t.x - q.x) * k; q.d += (t.d - q.d) * k; q.rx += (t.rx - q.rx) * k; q.ry += (t.ry - q.ry) * k; let o = 0; if (q.sw) { q.sw.t += dt; const u = q.sw.t / SWING; if (u >= 1.6) q.sw = null; else o = u < 1 ? Math.sin(u * Math.PI * .5) * .44 : .44 * (1 - (u - 1) / .6); } q.rd = q.d - REACH.arm - o; if (play.rules.last !== 0 || !play.rules.bounced) slow = 0; }
async function goOnline() {
  wait('Connexion…'); if (!(await N.init())) { wait('Hors ligne', 'Le multijoueur en ligne a besoin d’une connexion.'); return; } const d = await N.F.fb.getRoom(N.idOf(cfg.code)); if (!d || !d.players?.[N.F.uid]) { N.saveRoom(''); wait('Room introuvable', 'La room a été fermée.'); return; } if (d.state !== 'playing' || !d.game) { location.href = 'index.html'; return; }
  room = { players: d.players, leaderId: d.leaderId, sc: null }; try { room.sc = d.sc ? JSON.parse(d.sc) : null; } catch { room.sc = null; } room.end = d.live?.e; N.saveRoom(cfg.code); await N.back(cfg.code); hb = setInterval(() => N.beat(cfg.code), N.HB); openGame(d.game);
  offs.push(N.watch(cfg.code, (v) => { if (v) room.players = v; else { stopAll(); N.saveRoom(''); wait('Partie terminée', 'La room a été fermée.'); } }, '/players'), N.watch(cfg.code, (v) => { if (!v) return; room.leaderId = v; if (duel) duel.isHost = v === N.F.uid; }, '/leaderId'), N.watch(cfg.code, (v) => { if (v) openGame(v); }, '/game'), N.watch(cfg.code, (v) => { if (v === 'waiting' && !leaving) { stopAll(); location.href = 'index.html'; } }, '/state'));
  setInterval(() => { if (!duel || over) return; const s = duel.silent(); if (s > 7000) { wait(`${names[1]} est déconnecté`, 'La partie reprend dès son retour, au même score.'); if (!duel.isHost && s > 9000) N.put(cfg.code, { leaderId: N.F.uid }); } else if (!$('mWait').hidden) unwait(); }, 1000);
}
$('bLobby').onclick = async () => { if (!duel?.isHost || leaving) return; leaving = true; const u = { state: 'waiting', game: null, live: null, sc: null }; await N.put(cfg.code, u); stopAll(); location.href = 'index.html'; };

if (coarse) document.body.classList.add('coarse'); requestAnimationFrame(frame);
if (online) goOnline().catch((e) => { console.error(e); wait('Connexion impossible', 'Réessaie depuis le menu.'); }); else begin(!!cfg.resume);
