// Chef d'orchestre : charge le niveau, fait avancer la simulation à pas fixe, relie affichage, commandes, HUD, sauvegarde et réseau.
import { Sim, X, Y, ON, DEAD, DONE, CP, FL, TIME, INX, PV, R_, L_ } from './core/sim.js';
import { View } from './core/render.js';
import { portrait } from './core/art.js';
import { Input } from './core/input.js';
import * as ST from './core/store.js';
import * as SND from './core/audio.js';
import * as N from './net.js';
import { WORLDS, COUNT, worldOf, label, loadLevel } from './levels/manifest.js';

const $ = (id) => document.getElementById(id), D = ST.read(), DT = 1000 / 60;
const cfg = ST.config.read() || (D.run ? { mode: 'local', n: D.run.n, lv: D.run.lv, resume: true } : { mode: 'local', n: D.n, lv: ST.nextLevel(D) });
const online = cfg.mode === 'online', coarse = matchMedia('(pointer: coarse)').matches;
let sim = null, view = null, input = null, net = null, room = null, lv = cfg.lv, n = cfg.n || 2, off = [], paused = false, over = false, acc = 0, last = 0, names = null, faces = [], stopFns = [], hb = null, busy = false, lead = 0, leadT = 0, nextAt = 0;
SND.setSound(D.opt.sound !== false);

// ── HUD ──
const toast = (t, ms = 2600) => { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), ms); };
const banner = (t, x) => { const b = $('banner'), h = document.createElement('b'), s = document.createElement('span'); h.textContent = t; s.textContent = x; b.replaceChildren(h, s); b.classList.remove('on'); void b.offsetWidth; b.classList.add('on'); };
function hud() {
  if (!sim) return; const p = Math.round(sim.progress() * 100); if (hud.p !== p) { hud.p = p; $('hBar').style.width = p + '%'; } const t = ST.time(sim.S[TIME]); if (hud.t !== t) $('hTime').textContent = hud.t = t; if (hud.f !== sim.S[FL]) $('hFall').textContent = hud.f = sim.S[FL];
  const c = sim.cps.length ? `${sim.S[CP] + 1}/${sim.cps.length}` : '–'; if (hud.c !== c) $('hCp').textContent = hud.c = c;
  faces.forEach((f, i) => { const k = (sim.p(i, ON) ? '' : 'off') + (sim.p(i, INX) ? ' in' : ''); if (f.k !== k) { f.k = k; f.el.className = k; } });
}
function buildFaces() { $('hWho').replaceChildren(...Array.from({ length: n }, (_, i) => { const el = document.createElement('i'), m = new Image(); m.src = portrait(i); m.alt = names?.[i] || ST.COLORS[i][3]; el.title = m.alt; el.append(m); faces[i] = { el, k: null }; return el; })); hud.p = hud.t = hud.f = hud.c = null; }

// ── Niveau ──
async function start(g, resume) {
  const L = await loadLevel(g); over = false; lv = g; sim = new Sim(L, n); off = Array.from({ length: n }, () => [0, 0]); lead = 0; faces = [];
  if (resume && resume.b.length === sim.back.length && resume.cp < sim.cps.length) { sim.S[CP] = resume.cp; sim.back = Float64Array.from(resume.b); sim.respawn(); sim.S[TIME] = resume.t || 0; sim.S[FL] = resume.f || 0; }
  view.level(sim, WORLDS[worldOf(g)].theme); buildFaces(); $('hLv').textContent = label(g); $('hName').textContent = L.name; document.title = `${L.name} – Tied Together | Replay Games`; acc = 0; last = 0;
  $('load').hidden = true; $('toast').classList.remove('on'); $('stage').classList.remove('out'); banner(L.name, D.opt.hints === false ? '' : L.hint);
  if (!online) { ST.patch({ last: g, n }); saveRun(); ST.config.write({ ...cfg, lv: g, n, resume: true }); }
}
/** Point de reprise local : dernier checkpoint, mécanismes, temps et chutes. */
function saveRun() { if (online || !sim || over) return; ST.patch({ run: { lv, n, cp: sim.S[CP], t: sim.S[TIME], f: sim.S[FL], b: Array.from(sim.back, (v) => Math.round(v * 1000) / 1000) } }); }
/** Niveau réussi : le bandeau annonce le résultat, puis le suivant démarre tout seul. */
function record() {
  const t = sim.S[TIME], f = sim.S[FL], r = ST.finish(lv, t, f, n), w = worldOf(lv), end = lv === COUNT, world = lv === WORLDS[w].last;
  import('../../../js/utils/dailyChallenge.js').then((m) => m.checkDailyChallenge({ gameId: 'tied-together', wins: 1 })).catch(() => { });
  banner(end ? 'Campagne terminée !' : world ? `${WORLDS[w].name} : monde terminé !` : 'Niveau réussi !', [ST.time(t), r.rec ? 'nouveau record' : `record ${ST.time(ST.read().done[lv].t)}`, `${f} chute${f > 1 ? 's' : ''}`].join(' · ') + (world && !end ? ` · monde suivant : ${WORLDS[w + 1].name}` : '')); return end ? 4500 : world ? 2800 : 1800;
}
function finished() {
  over = true; nextAt = performance.now() + record(); if (lv < COUNT) loadLevel(lv + 1).catch(() => { }); if (online) return; if (lv < COUNT) ST.config.write({ ...cfg, lv: lv + 1, n, resume: true }); setTimeout(next, nextAt - performance.now());
}
async function next() {
  if (!over || busy) return; if (online) { if (lv < COUNT) await launch(lv + 1); else await lobby(); return; } if (lv === COUNT) { menu(); return; }
  $('stage').classList.add('out'); await new Promise((r) => { setTimeout(r, 240); }); try { await start(lv + 1); if (document.hidden) pause(true); } catch (e) { lost(e); }
}
const lost = (e) => { console.error(e); wait('Niveau indisponible', 'Vérifie ta connexion, puis relance depuis le menu.'); };

// ── Boucle ──
const smooth = () => Array.from({ length: n }, (_, i) => [sim.p(i, X) + 13 + off[i][0], sim.p(i, Y) + 13 + off[i][1]]);
function tick() {
  if (net) net.tick(paused || over ? 0 : input.any()); else { const b = Array.from({ length: n }, (_, i) => input.bits(i)); sim.step(b); }
  for (const o of off) { o[0] *= .84; o[1] *= .84; }
  if (sim.events.length) { const p = smooth(); for (const [t, a] of sim.events) { SND.play(t); view.event(t, a, p); if (t === 'cp') { toast('Checkpoint atteint'); saveRun(); } else if (t === 'die') saveRun(); else if (t === 'done' && !over) finished(); } sim.events.length = 0; }
  if (net && sim.S[DONE] && !over) finished();
}
function advance(now) {
  if (!last) last = now; let d = now - last; last = now; if (d > 250) d = net && net.host ? Math.min(d, 1500) : 250; if (!sim || (!online && (paused || over))) { acc = 0; return; } acc += d; let k = 0; while (acc >= DT && k++ < 100) { acc -= DT; tick(); }
}
function frame(now) {
  requestAnimationFrame(frame); if (!sim) return; input.poll(); advance(now);
  const p = smooth(); if (--leadT <= 0) { leadT = 12; const l = sim.leader(); if (l !== lead && sim.distAt(sim.p(l, X) + 13, sim.p(l, Y) + 13) + 1.5 < sim.distAt(sim.p(lead, X) + 13, sim.p(lead, Y) + 13) || !sim.p(lead, ON)) lead = l; }
  view.camera(p, online ? net.me : lead, online, sim.S[DEAD] > 0 && sim.S[DEAD] < 3); view.draw(p, info); hud();
}
const info = { get n() { return sim.onList().length; }, get shake() { return D.opt.shake !== false; }, get names() { return online ? names.map((v, i) => (i === net.me ? '' : v)) : null; }, push: (i) => { const b = sim.p(i, PV); return (b & (L_ | R_)) !== 0; }, keys: (i) => { if (online) return i === net.me ? (coarse ? 'Action' : ST.keyName(D.keys[0][3]) + ' / ' + ST.keyName(D.keys[1][3])) : ''; const d = D.dev[i]; return d[0] === 'k' ? ST.keyName(D.keys[+d[1]][3]) : d[0] === 'g' ? 'X' : 'Action'; }, tag: (i) => (!online && sim.S[TIME] < 260 ? 'J' + (i + 1) : '') };

// ── Pause, menus ──
const roles = () => { $('pInfo').hidden = !online; $('bRestart').hidden = online && !net?.host; $('bLobby').hidden = !(online && net?.host); };
function pause(v) { if ((over && v) || !sim) return; paused = v; $('mPause').hidden = !v; $('mRules').hidden = true; roles(); SND.play('click'); if (!v) last = 0; }
function rules(v) { $('mRules').hidden = !v; if (!online && !over) { paused = v; if (!v) last = 0; } else paused = v; if (v) $('mPause').hidden = true; }
const restart = async () => { if (online) { if (net.host) launch(lv); return; } paused = false; $('mPause').hidden = true; await start(lv); };
async function menu() { if (busy) return; busy = true; saveRun(); if (online) { stopAll(); try { await N.leave(cfg.code, true); } catch (e) { console.warn(e); } } location.href = 'index.html'; }
$('bPause').onclick = () => pause(true); $('bResume').onclick = () => pause(false); $('bRestart').onclick = () => { $('mPause').hidden = true; paused = false; restart(); }; $('bCheck').onclick = () => { pause(false); if (!online) { sim.kill(-1); } else net.forceReset = 60; };
$('bMenu').onclick = $('bBack').onclick = menu; $('bRules').onclick = () => rules(true); $('bRulesClose').onclick = () => rules(false); $('mRules').onclick = (e) => { if (e.target === e.currentTarget) rules(false); };
const snd = () => { $('bSound').textContent = 'Son : ' + (D.opt.sound === false ? 'coupé' : 'activé'); }; $('bSound').onclick = () => { D.opt.sound = D.opt.sound === false; ST.patch((d) => { d.opt.sound = D.opt.sound; }); SND.setSound(D.opt.sound); snd(); }; snd();
addEventListener('resize', () => view?.fit()); addEventListener('orientationchange', () => setTimeout(() => view?.fit(), 200));
document.addEventListener('visibilitychange', () => { if (document.hidden) { saveRun(); if (!online && sim && !over && !paused) pause(true); } else last = 0; }); addEventListener('pagehide', saveRun);

// ── En ligne ──
function stopAll() { net?.stop(); for (const f of stopFns) try { f && f(); } catch { /* déjà fermé */ } stopFns = []; clearInterval(hb); }
const wait = (t, x) => { $('wTtl').textContent = t; $('wTxt').textContent = x || ''; $('mWait').hidden = false; }, unwait = () => { $('mWait').hidden = true; };
/** L'hôte lance un niveau : nouvelle époque, tout le monde repart du même état. */
async function launch(g) { if (busy) return; busy = true; const live = room.seats.filter((u) => room.players[u]), seats = live.length ? live : room.seats; try { await N.put(cfg.code, { lv: g, game: { lv: g, ep: (room.game?.ep || 0) + 1, seats: seats.join(',') }, live: null }); } catch (e) { console.warn(e); } finally { busy = false; } }
async function openGame(g, live) {
  if (room.game && room.game.ep === g.ep) return; if (sim && !over && g.lv === lv + 1) record(); room.game = g; room.seats = g.seats.split(','); n = room.seats.length; names = room.seats.map((u) => (room.players[u]?.name || 'Joueur').slice(0, 15)); net?.stop(); net = null; const g0 = sim; sim = null; void g0; if (!room.seats.includes(N.F.uid)) { location.href = 'index.html'; return; }
  $('stage').classList.add('out'); await start(g.lv); const s = sim; paused = !$('mPause').hidden || !$('mRules').hidden;
  net = new N.Session(cfg.code, room.seats, g.ep, s, room.leaderId === N.F.uid, { before: smooth, after(b) { b.forEach((q, i) => { const dx = q[0] - s.p(i, X) - 13, dy = q[1] - s.p(i, Y) - 13; off[i] = Math.hypot(dx, dy) > 130 ? [0, 0] : [dx, dy]; }); }, presence(i, ok) { toast(ok ? `${names[i]} est de retour` : `${names[i]} est déconnecté`); } });
  const kept = live && net.restore(live);
  const any = input.any.bind(input); input.any = () => { let b = any(); if (net?.forceReset > 0) { net.forceReset--; b |= 16; } return b; }; unwait(); toast(kept ? 'Partie reprise là où elle en était' : net.host ? 'Tu es l’hôte' : `Hôte : ${room.players[room.leaderId]?.name || 'Joueur'}`);
}
async function goOnline() {
  wait('Connexion…'); if (!(await N.init())) { wait('Hors ligne', 'Le multijoueur en ligne a besoin d’une connexion.'); return; }
  const d = await N.F.fb.getRoom(N.idOf(cfg.code)); if (!d || !d.players?.[N.F.uid]) { N.saveRoom(''); wait('Room introuvable', 'La room a été fermée.'); return; } if (d.state !== 'playing' || !d.game) { location.href = 'index.html'; return; }
  room = { players: d.players, leaderId: d.leaderId, seats: [] }; N.saveRoom(cfg.code); await N.back(cfg.code); hb = setInterval(() => N.beat(cfg.code), N.HB);
  await openGame(d.game, d.live);
  stopFns.push(N.watch(cfg.code, (v) => { if (v) room.players = v; else { stopAll(); N.saveRoom(''); wait('Partie terminée', 'La room a été fermée.'); } }, '/players'), N.watch(cfg.code, (v) => { if (!v || v === room.leaderId) return; room.leaderId = v; const me = v === N.F.uid; if (net) { if (me && !net.host) net.promote(); else if (!me && net.host) net.demote(); } toast(me ? 'Tu deviens l’hôte' : `Nouvel hôte : ${room.players[v]?.name || 'Joueur'}`); roles(); }, '/leaderId'), N.watch(cfg.code, (v) => { if (v) openGame(v).catch(lost); }, '/game'), N.watch(cfg.code, (v) => { if (v === 'waiting' && !toLobby) { stopAll(); location.href = 'index.html'; } }, '/state'));
  setInterval(() => { if (!net || !sim) return; if (over && net.host && performance.now() >= nextAt) next(); if (net.hostSilent()) { if (net.heir(room.leaderId) === net.me) N.put(cfg.code, { leaderId: N.F.uid }); else wait('Connexion à l’hôte…', 'La partie reprend dès que l’hôte répond.'); } else if (!$('mWait').hidden && room.players[N.F.uid]) unwait(); const alone = net.host && sim.onList().length < 2; if (alone && !over) { if ($('mWait').hidden) wait('En attente des autres', 'La corde a besoin d’au moins deux joueurs.'); } }, 1000);
  // onglet masqué : l'hôte continue de simuler grâce à un minuteur hors page
  try { const w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),33)']))); w.onmessage = () => { if (document.hidden && net?.host) advance(performance.now()); }; } catch { /* sans Worker : la partie ralentit si l'hôte change d'onglet */ }
}
let toLobby = false;
async function lobby() { if (!net?.host || toLobby) return; toLobby = true; try { await N.put(cfg.code, { state: 'waiting', game: null, live: null }); } catch (e) { console.warn(e); toLobby = false; return; } stopAll(); location.href = 'index.html'; }
$('bLobby').onclick = lobby;
$('bMenu3').onclick = menu;

// ── Démarrage ──
view = new View($('cv')); if (coarse && online) $('touch').hidden = false; if (coarse && !online && D.dev.slice(0, n).some((d) => d[0] === 't')) { $('touch').hidden = false; $('touch').classList.add('duo'); $('touch').classList.toggle('one', !D.dev.slice(0, n).includes('t1')); }
input = new Input(D.keys, D.dev, $('touch')); input.onPause = () => { if (!$('mRules').hidden) rules(false); else if (!over) pause(!paused); };
if (coarse) document.body.classList.add('coarse');
for (let i = 0; i < 2; i++) for (const b of document.querySelectorAll(`#touch [data-p="${i}"]`)) b.style.setProperty('--c', online ? '#fff' : ST.COLORS[Math.max(0, D.dev.indexOf('t' + i))][0]);
requestAnimationFrame(frame);
if (online) goOnline().catch((e) => { console.error(e); wait('Connexion impossible', 'Réessaie depuis le menu.'); }); else { const r = D.run; await start(ST.unlocked(lv, D) || cfg.resume ? lv : ST.nextLevel(D), cfg.resume && r && r.lv === lv && r.n === n ? r : null); }
