// Menu : Solo (tournois), Multijoueur IA, Multijoueur. Même structure que les autres jeux de sport 3D.
import * as ST from './core/store.js';
import * as N from './net.js';
import * as C from './core/career.js';
import { HALLS } from './core/scene.js';
const FMT = { 1: '1 manche', 2: '2 manches gagnantes', 3: '3 manches gagnantes' }, OPEN = '🏓', LOCK = '🔒';
const $ = (s) => document.querySelector(s), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
let D = ST.read(); const save = (o) => { ST.patch(o); D = ST.read(); }, go = (c) => { ST.config.write(c); location.href = 'game.html'; };
function show(v) { D = ST.read(); for (const s of document.querySelectorAll('.view')) s.hidden = s.id !== 'v-' + v; scrollTo(0, 0); ({ solo, ia, multi })[v]?.(); const n = Object.keys(D.cups).length; $('#tot').textContent = `${n} titre${n > 1 ? 's' : ''} sur ${C.CUPS.length}`; }
/** Carte de tournoi ou de map : 🏓 ouverte, 🔒 fermée. */
function card(name, info, open, on, pick) { const b = el('button', 'map' + (open ? (on ? ' on' : '') : ' lock')), s = el('span'); b.type = 'button'; b.title = `${name} · ${info}`; s.append(el('b', '', name), el('small', '', info)); b.append(el('i', '', open ? OPEN : LOCK), s); b.disabled = !open; b.onclick = pick; return b; }
const need = (i) => `Gagne : ${C.CUPS[i].name}`;
function halls(box, again) { box.replaceChildren(...Object.keys(C.GATE).map((h) => { const open = ST.hallOpen(h, D); return card(HALLS[h].name, open ? HALLS[h].info : need(C.GATE[h] - 1), open, h === D.hall, () => { save({ hall: h }); again(); }); })); }
function formats(box) { for (const b of box.children) { b.classList.toggle('on', +b.dataset.n === D.win); b.onclick = () => { save({ win: +b.dataset.n }); formats(box); }; } }
/** Partie interrompue : proposée dans l'écran de son mode. */
const resume = (b, mode) => { b.hidden = D.run?.mode !== mode; b.onclick = () => go({ mode, cup: D.run.cup, resume: true }); };

// ── Solo : cinq tournois à élimination directe ──
function solo() {
  $('#maps').replaceChildren(...C.CUPS.map((c, i) => { const open = ST.cupOpen(i, D), b = D.brackets[c.id], n = D.cups[c.id]; return card(c.name, !open ? need(i - 1) : C.live(b) ? `En cours : ${C.ROUND(b.line.length).toLowerCase()}` : n ? `Gagné ${n} fois` : `${c.size} joueurs`, open, c.id === D.cup, () => { save({ cup: c.id }); solo(); }); }));
  const b = D.brackets[D.cup], f = C.live(b) && C.rival(b); $('#next').hidden = !f; $('#next').textContent = f ? `${C.ROUND(b.line.length)} contre ${f.name}\n${f.bio}` : ''; resume($('#runSolo'), 'solo');
}
$('#play').onclick = () => { save({ run: null }); go({ mode: 'solo', cup: D.cup }); };

// ── Contre l'IA ──
function ia() { halls($('#imaps'), ia); formats($('#iwin')); resume($('#runIa'), 'ia'); }
$('#playIa').onclick = () => { save({ run: null }); go({ mode: 'ia', hall: D.hall, win: D.win }); };

// ── En ligne ──
let tab = 'create', starting = false, cur = null, room = null, unsub = null, hb = null, busy = false, leaving = false, pubs = [], pubPage = 0, pubStop = null, pubTimer = null, pubOn = false;
const PAGE = 3, st = (m) => { $('#st').textContent = m || ''; }, host = () => !!room && N.hostOf(room) === N.F.uid;
$('#name').value = ST.name.get(); $('#name').oninput = (e) => ST.name.set(e.target.value); $('#jcode').oninput = (e) => { e.target.value = N.code(e.target.value); };
const pseudo = () => { const v = $('#name').value.trim(); if (!v) { $('#name').focus(); st('Entre un pseudo.'); return null; } ST.name.set(v); return v.slice(0, 15); };
function multi() { formats($('#rwin')); halls($('#rmaps'), multi); $('#rcreate').hidden = tab !== 'create'; $('#rjoin').hidden = tab !== 'join'; for (const b of $('#rtabs').children) b.classList.toggle('on', b.dataset.t === tab); watchPub(); pubList(); }
for (const b of $('#rtabs').children) b.onclick = () => { tab = b.dataset.t; multi(); };
async function watchPub() { if (pubStop || watchPub.on) return; watchPub.on = true; if (await N.init()) pubStop = N.watchPublic((l) => { pubs = l; pubList(); }); watchPub.on = false; }
setInterval(() => { if (!$('#v-multi').hidden) watchPub(); if (room && !$('#v-wait').hidden) waitView(); }, 4000);
function pubList() {
  const t = pubs.length, pg = Math.max(1, Math.ceil(t / PAGE)), s = t > 1 ? 's' : ''; pubPage = Math.max(0, Math.min(pubPage, pg - 1)); $('#pubBadge').textContent = t; $('#pubBadge').hidden = !t; $('#pubAlert').hidden = !t || tab === 'join'; $('#pubAlertTxt').textContent = `${t} room${s} publique${s} disponible${s}`; $('#pubCount').textContent = `${t} en ligne`; $('#pubPrev').disabled = !pubPage; $('#pubNext').disabled = pubPage >= pg - 1; $('#pubPage').textContent = `Page ${pubPage + 1} / ${pg}`;
  if (!t) { const e = el('div', 'pub-empty'); e.append(el('i', '', '🏓'), el('p', '', 'Aucune room publique en attente.'), el('small', '', 'Crée une room publique pour que d’autres joueurs te rejoignent !')); $('#pubList').replaceChildren(e); return; }
  $('#pubList').replaceChildren(...pubs.slice(pubPage * PAGE, pubPage * PAGE + PAGE).map((r) => { const c = el('button', 'pub-card'), l = el('div', 'pub-card-left'), a = el('div', 'pub-card-host'), m = el('div', 'pub-card-meta'); c.type = 'button'; a.append(el('span', 'pub-host-name', String(r.host || 'Joueur').slice(0, 15)), el('span', 'pub-map-pill', `🏓 ${HALLS[r.hall]?.name || 'Club'}`)); m.append(el('span', 'pub-code', N.code(r.code)), el('span', 'pub-players', `👥 ${r.n | 0 || 1}/2`)); l.append(a, m); c.append(l, el('span', 'pub-card-join', 'Rejoindre ›')); c.onclick = () => { $('#jcode').value = N.code(r.code); join(); }; return c; }));
}
$('#pubPrev').onclick = () => { pubPage--; pubList(); }; $('#pubNext').onclick = () => { pubPage++; pubList(); }; $('#pubAlertBtn').onclick = () => { tab = 'join'; multi(); };
async function guard(msg, fail, f) { if (busy) return; const nm = pseudo(); if (!nm) return; busy = true; st(msg); try { if (!(await N.init())) st('Multijoueur indisponible hors ligne.'); else await f(nm); } catch (e) { console.error(e); st(fail); } finally { busy = false; } }
$('#createBtn').onclick = () => guard('Connexion…', 'Création impossible.', async (nm) => { const c = await N.create(nm, { win: D.win, hall: D.hall }); if (!c) { st('Création impossible.'); return; } st(''); enter(c); });
function join() { return guard('Recherche…', 'Impossible de rejoindre.', async (nm) => { const c = N.code($('#jcode').value); if (c.length !== 6) { st('Code invalide.'); return; } const m = await N.join(c, nm); if (m) { st(m); return; } st(''); enter(c); }); }
$('#joinBtn').onclick = join; $('#jcode').onkeydown = (e) => { if (e.key === 'Enter') join(); };
function enter(c) { cur = c; room = null; leaving = false; N.saveRoom(c); unsub?.(); unsub = N.watch(c, onRoom); clearInterval(hb); N.beat(c); hb = setInterval(() => N.beat(c), N.HB); }
function quit(m) { if (pubOn && cur) N.setPublic(cur, null); pubOn = false; clearInterval(pubTimer); clearInterval(hb); unsub?.(); unsub = null; cur = null; room = null; N.saveRoom(''); D = ST.read(); show('multi'); st(m || ''); }
function onRoom(d) {
  if (!cur || leaving) return; if (!d || !d.players || !d.players[N.F.uid]) { quit(d ? 'Tu as quitté la room.' : 'La room a été fermée.'); return; } room = d;
  if (starting) return;                                         // l'écriture de l'hôte doit être confirmée avant de changer de page
  if (d.state === 'playing' && d.game) { leaving = true; if (pubOn) N.setPublic(cur, null); clearInterval(pubTimer); clearInterval(hb); unsub?.(); ST.config.write({ mode: 'online', code: cur }); location.href = 'game.html'; return; }
  if (host() && d.leaderId !== N.F.uid) N.put(cur, { leaderId: N.F.uid }); waitView();
}
function waitView() {
  const d = room; if (!d) return; if ($('#v-wait').hidden) show('wait'); const me = N.F.uid, h = host(), ps = N.order(d), here = (u, p) => u === me || N.present(p), n = ps.filter(([u, p]) => here(u, p)).length, s = n > 1 ? 's' : ''; $('#wcode').textContent = cur; $('#wmode').textContent = `${HALLS[d.hall]?.name || 'Club'} · ${FMT[d.win] || FMT[2]}`; $('#waitPublicWrap').hidden = !h; if (h) $('#waitPublic').checked = !!d.public;
  $('#chips').replaceChildren(...ps.map(([u, p]) => el('div', 'chip' + (u === me ? ' me' : '') + (here(u, p) ? '' : ' off'), String(p.name || 'Joueur').slice(0, 15) + (u === d.leaderId ? ' ★' : '') + (u === me ? ' (toi)' : ''))));
  $('#startBtn').hidden = !h; $('#startBtn').disabled = n < 2; $('#whint').textContent = `${n} joueur${s} présent${s} (max 2). ` + (h ? (n < 2 ? 'Attends un autre joueur.' : 'Tu peux lancer la partie.') : 'L’hôte lance la partie.'); syncPub();
}
function syncPub() { if (starting) return; const on = host() && !!room.public && room.state === 'waiting'; if (!on) { if (pubOn && cur) N.setPublic(cur, null); pubOn = false; clearInterval(pubTimer); pubTimer = null; return; } const push = () => { if (room && cur && pubOn) N.setPublic(cur, { host: room.players[N.F.uid]?.name || 'Joueur', win: room.win || 2, hall: room.hall || 'club', n: N.order(room).filter(([u, p]) => u === N.F.uid || N.present(p)).length }); }; const key = `${room.win}|${N.order(room).length}`; if (pubOn && syncPub.k === key) return; pubOn = true; syncPub.k = key; push(); clearInterval(pubTimer); pubTimer = setInterval(push, 15000); }
$('#waitPublic').onchange = () => { if (!host()) return; room.public = $('#waitPublic').checked; syncPub(); N.put(cur, { public: room.public }); };
$('#startBtn').onclick = async () => { if (busy || !host()) return; busy = true; try { const pr = N.order(room).filter(([u, p]) => u === N.F.uid || N.present(p)); if (pr.length < 2) return; const u = { state: 'playing', public: false, live: null, sc: null, game: { ep: (room.lastEp || 0) + 1, uids: pr.map((x) => x[0]).join(','), win: room.win || 2, hall: room.hall || 'club', first: Math.random() < .5 ? 0 : 1 } }; u.lastEp = u.game.ep + 1000; for (const [x] of N.order(room)) if (!pr.some((p) => p[0] === x)) u[`players/${x}`] = null; starting = true; clearInterval(pubTimer); if (pubOn) { pubOn = false; await N.setPublic(cur, null); } await N.put(cur, u); starting = false; onRoom({ ...room, ...u }); } finally { busy = starting = false; } };
$('#leaveBtn').onclick = async () => { if (!cur) return; const c = cur; leaving = true; try { await N.leave(c, false); } catch (e) { console.error(e); } quit(''); };
$('#copyBtn').onclick = async () => { let ok = true; try { await navigator.clipboard.writeText(cur || ''); } catch { ok = false; } $('#copyBtn').textContent = ok ? 'Copié !' : 'Copie impossible'; setTimeout(() => { $('#copyBtn').textContent = 'Copier le code'; }, 1800); };
addEventListener('pagehide', () => { if (pubOn && cur && !leaving) N.setPublic(cur, null); });
/** Retour dans une room encore vivante après un rechargement. */
(async () => { const c = N.savedRoom(); if (!c || !(await N.init())) return; const d = await N.F.fb.getRoom(N.idOf(c)); if (!d || !d.players?.[N.F.uid] || !['waiting', 'playing'].includes(d.state)) { N.saveRoom(''); return; } if (d.state === 'waiting') { await N.back(c); enter(c); return; } show('multi'); $('#resumeBtn').hidden = false; $('#resumeBtn').onclick = () => { ST.config.write({ mode: 'online', code: c }); location.href = 'game.html'; }; })();

for (const b of document.querySelectorAll('[data-go]')) b.onclick = () => show(b.dataset.go); for (const b of document.querySelectorAll('[data-back]')) b.onclick = () => { show('home'); };
const ro = $('#rulesOverlay'), rc = () => ro.classList.remove('open'); $('#rulesBtn').onclick = () => ro.classList.add('open'); $('#rulesClose').onclick = rc; ro.onclick = (e) => { if (e.target === ro) rc(); }; addEventListener('keydown', (e) => { if (e.key === 'Escape') rc(); });
show('home');
