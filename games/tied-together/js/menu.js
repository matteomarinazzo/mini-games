// Menu : partie locale, salles en ligne, touches et options. Même structure que Cut the Path.
import * as ST from './core/store.js';
import * as N from './net.js';
import { portrait } from './core/art.js';
import { WORLDS, COUNT, worldOf, label, loadLevel } from './levels/manifest.js';
const $ = (id) => document.getElementById(id), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; }, btn = (c, x, on, f) => { const b = el('button', c + (on ? ' active' : ''), x); b.type = 'button'; b.onclick = f; return b; }, pic = (i) => { const m = new Image(); m.src = faces[i % 8]; m.alt = ''; return m; };
const coarse = matchMedia('(pointer: coarse)').matches, faces = Array.from({ length: 8 }, (_, i) => portrait(i)); $('logoImg').src = faces[0];
let D = ST.read(), level = ST.nextLevel(D), world = worldOf(level), n = D.n, tab = 'local';
const save = (o) => { ST.patch(o); D = ST.read(); }, go = (c) => { ST.config.write(c); location.href = 'game.html'; };

// ── Onglets ──
const tabs = { local: [$('tabLocal'), $('localOptions')], multi: [$('tabMulti'), $('multiOptions')] }, subs = { create: [$('subCreate'), $('createSection')], join: [$('subJoin'), $('joinSection')] };
const flip = (set, k) => { for (const q in set) { set[q][0].classList.toggle('active', q === k); set[q][1].style.display = q === k ? 'flex' : 'none'; } }, switchTab = (t) => { tab = t; flip(tabs, t); if (t === 'multi') watchPub(); else local(); };
for (const k in tabs) tabs[k][0].onclick = () => switchTab(k); for (const k in subs) subs[k][0].onclick = () => flip(subs, k);

// ── Local ──
const names = {}, info = (g, box) => { const put = (x) => { if (box._g === g) box.replaceChildren(el('b', '', `${label(g)} : ${x.name}`), document.createElement('br'), x.hint); }; box._g = g; if (names[g]) put(names[g]); else loadLevel(g).then((x) => { names[g] = x; put(x); }).catch(() => { }); };
const DEVN = (d) => (d[0] === 'k' ? `Clavier ${+d[1] + 1} : ${[2, 0, 3, 1].map((k) => ST.keyName(D.keys[+d[1]][k])).join(' ')}` : d[0] === 'g' ? `Manette ${+d[1] + 1}` : `Tactile ${d[1] === '0' ? 'gauche' : 'droite'}`);
function devSelect(i) { const s = el('select', 'tt-select'); s.setAttribute('aria-label', `Commandes du joueur ${i + 1}`); for (const d of [...(coarse ? ['t0', 't1'] : []), ...ST.KEYS.map((k, j) => 'k' + j), ...ST.KEYS.map((k, j) => 'g' + j)]) { const o = el('option', '', DEVN(d)); o.value = d; o.selected = D.dev[i] === d; s.append(o); } s.onchange = () => { const dev = D.dev.slice(), j = dev.indexOf(s.value); if (j >= 0) dev[j] = dev[i]; dev[i] = s.value; save({ dev }); local(); }; return s; }
function local() {
  if (coarse && !D.dev.some((d) => d[0] === 't') && !D.touched) { const dev = D.dev.slice(); dev[0] = 't0'; dev[1] = 't1'; save({ dev, touched: true }); }
  $('cntRow').replaceChildren(...[2, 3, 4, 5, 6, 7, 8].map((k) => btn('gs-subtab', String(k), k === n, () => { n = k; save({ n }); local(); })));
  $('team').replaceChildren(...Array.from({ length: n }, (_, i) => { const m = el('div', 'tt-mate'); m.append(pic(i), el('span', '', `Joueur ${i + 1}`), devSelect(i)); return m; }));
  $('worldRow').replaceChildren(...WORLDS.map((w, i) => { const open = ST.unlocked(w.first, D), b = btn('gs-subtab', open ? w.name : `🔒 ${w.name}`, i === world, () => { world = i; level = w.first; while (level < w.last && D.done[level] && ST.unlocked(level + 1, D)) level++; local(); }); b.disabled = !open; if (!open) b.title = `Termine ${WORLDS[i - 1].name} pour l’ouvrir`; return b; }));
  const W = WORLDS[world], L = Array.from({ length: W.levels }, (_, k) => W.first + k); $('lvCount').textContent = `${L.filter((g) => D.done[g]).length} / ${W.levels} réussis`;
  $('levels').replaceChildren(...L.map((g, k) => { const b = btn('tt-level' + (D.done[g] ? ' done' : ''), String(k + 1), g === level, () => { level = g; local(); }); if (D.done[g]?.t) b.append(el('small', '', ST.time(D.done[g].t))); b.disabled = !ST.unlocked(g, D); return b; })); info(level, $('lvHint'));
  const r = D.run, b = $('runLocal'); b.hidden = !r; if (r) { b.textContent = `Reprendre : ${label(r.lv)}, ${r.n} joueurs`; b.onclick = () => go({ mode: 'local', n: r.n, lv: r.lv, resume: true }); }
}
$('playLocal').onclick = () => { save({ run: null }); go({ mode: 'local', n, lv: level }); };

// ── Touches et options ──
let waiting = null; const keysOpen = (v) => { waiting = null; $('keysOverlay').style.display = v ? 'flex' : 'none'; if (v) keys(); else local(); };
function keys() {
  const cnt = {}; D.keys.slice(0, 8).forEach((k) => k.forEach((c) => { cnt[c] = (cnt[c] || 0) + 1; })); const dup = Object.keys(cnt).filter((c) => cnt[c] > 1);
  $('klist').replaceChildren(...D.keys.flatMap((k, i) => { const g = el('div', 'tt-keys'); ['Gauche', 'Droite', 'Saut', 'Action'].forEach((t, j) => { const w = waiting && waiting[0] === i && waiting[1] === j, b = btn((w ? 'wait' : '') + (dup.includes(k[j]) ? ' bad' : ''), w ? '…' : ST.keyName(k[j]), false, () => { waiting = w ? null : [i, j]; keys(); }); b.append(el('small', '', t)); g.append(b); }); return [el('h4', '', `Clavier ${i + 1}`), g]; }));
  $('kwarn').hidden = !dup.length; $('kwarn').textContent = `Touche utilisée deux fois : ${dup.map(ST.keyName).join(', ')}. Deux joueurs bougeraient en même temps.`;
  for (const i of document.querySelectorAll('[data-opt]')) { const k = i.dataset.opt; i.checked = k === 'sound' ? ST.soundOn(D) : D.opt[k] !== false; i.onchange = () => { if (k === 'sound') { ST.setSound(i.checked); D = ST.read(); } else save({ opt: { ...D.opt, [k]: i.checked } }); keys(); }; } $('sndTxt').textContent = 'Son : ' + (ST.soundOn(D) ? 'activé' : 'coupé');
}
addEventListener('keydown', (e) => { if (!waiting) { if (e.key === 'Escape' && $('keysOverlay').style.display !== 'none') keysOpen(false); return; } e.preventDefault(); if (e.code !== 'Escape') { const k = D.keys.map((q) => q.slice()); k[waiting[0]][waiting[1]] = e.code; save({ keys: k }); } waiting = null; keys(); });
$('kreset').onclick = () => { save({ keys: ST.KEYS.map((k) => k.slice()) }); keys(); }; $('keysBtn').onclick = () => keysOpen(true); $('keysClose').onclick = () => keysOpen(false); $('keysOverlay').onclick = (e) => { if (e.target === $('keysOverlay')) keysOpen(false); };

// ── En ligne ──
let starting = false, cur = null, room = null, unsub = null, hb = null, busy = false, leaving = false, pubs = [], pubPage = 0, pubStop = null, pubTimer = null, pubOn = false;
const PAGE = 8, st = (m, create) => { $('createStatus').textContent = create ? m || '' : ''; $('joinStatus').textContent = create ? '' : m || ''; }, host = () => !!room && N.hostOf(room) === N.F.uid;
$('name').value = ST.name.get(); $('name').oninput = (e) => { e.target.style.borderColor = ''; ST.name.set(e.target.value); }; $('jcode').oninput = (e) => { e.target.value = N.code(e.target.value); };
const pseudo = () => { const v = $('name').value.trim(); if (!v) { $('name').focus(); $('name').style.borderColor = 'var(--rose)'; return null; } ST.name.set(v); return v.slice(0, 15); };
async function watchPub() { if (pubStop || watchPub.on) return; watchPub.on = true; if (await N.init()) pubStop = N.watchPublic((l) => { pubs = l; pubList(); }); watchPub.on = false; }
setInterval(() => { if (tab === 'multi') watchPub(); if (room && $('waitOverlay').style.display !== 'none') waitView(); }, 4000);
function pubList() {
  const t = pubs.length, pg = Math.max(1, Math.ceil(t / PAGE)); pubPage = Math.max(0, Math.min(pubPage, pg - 1)); for (const b of ['pubBadge', 'multiPubBadge']) { $(b).textContent = t; $(b).hidden = !t; } $('pubCount').textContent = `${t} en ligne`; $('pubPrev').disabled = !pubPage; $('pubNext').disabled = pubPage >= pg - 1; $('pubPage').textContent = `Page ${pubPage + 1} / ${pg}`;
  if (!t) { const e = el('div', 'pub-empty'); e.append(el('i', '', '🧶'), el('p', '', 'Aucune room publique.'), el('small', '', 'Crée une room publique pour être rejoint.')); $('pubList').replaceChildren(e); return; }
  $('pubList').replaceChildren(...pubs.slice(pubPage * PAGE, pubPage * PAGE + PAGE).map((r) => { const l = el('div', 'pub-card-left'), m = el('div', 'pub-card-meta'), c = btn('pub-card', undefined, false, () => join(r.code)); m.append(el('span', 'pub-code', N.code(r.code)), el('span', '', `👥 ${r.n | 0 || 1}/${N.MAX}`), el('span', '', label(r.lv >= 1 && r.lv <= COUNT ? r.lv | 0 : 1))); l.append(el('span', 'pub-host-name', String(r.host || 'Joueur').slice(0, 15)), m); c.append(l, el('span', 'pub-card-join', 'Rejoindre ›')); return c; }));
}
$('pubPrev').onclick = () => { pubPage--; pubList(); }; $('pubNext').onclick = () => { pubPage++; pubList(); };
async function guard(create, msg, fail, f) { if (busy) return; const nm = pseudo(); if (!nm) return; busy = true; st(msg, create); try { if (!(await N.init())) st('Multijoueur indisponible hors ligne.', create); else await f(nm); } catch (e) { console.error(e); st(fail, create); } finally { busy = false; } }
$('createBtn').onclick = () => guard(true, 'Connexion…', 'Création impossible.', async (nm) => { const c = await N.create(nm, level); if (!c) { st('Création impossible.', true); return; } st(''); enter(c); });
function join(v) { return guard(false, 'Recherche…', 'Impossible de rejoindre.', async (nm) => { const c = N.code(v); if (c.length !== 6) { st('Code invalide.'); return; } const m = await N.join(c, nm); if (m) { st(m); return; } st(''); enter(c); }); }
$('joinBtn').onclick = () => join($('jcode').value); $('jcode').onkeydown = (e) => { if (e.key === 'Enter') join($('jcode').value); };
function enter(c) { cur = c; room = null; leaving = false; N.saveRoom(c); unsub?.(); unsub = N.watch(c, onRoom); clearInterval(hb); N.beat(c); hb = setInterval(() => N.beat(c), N.HB); }
function quit(m) { if (pubOn && cur) N.setPublic(cur, null); pubOn = false; clearInterval(pubTimer); clearInterval(hb); unsub?.(); unsub = null; cur = null; room = null; N.saveRoom(''); D = ST.read(); $('waitOverlay').style.display = 'none'; switchTab('multi'); st(m || ''); }
function onRoom(d) {
  if (!cur || leaving) return; if (!d || !d.players || !d.players[N.F.uid]) { quit(d ? 'Tu as quitté la room.' : 'La room a été fermée.'); return; } room = d;
  if (starting) return;                                         // l'écriture de l'hôte doit être confirmée avant de changer de page
  if (d.state === 'playing' && d.game) { leaving = true; if (pubOn) N.setPublic(cur, null); clearInterval(pubTimer); clearInterval(hb); unsub?.(); ST.config.write({ mode: 'online', code: cur }); location.href = 'game.html'; return; }
  if (host() && d.leaderId !== N.F.uid) N.put(cur, { leaderId: N.F.uid }); waitView();
}
const setLevel = (g) => { room.lv = g; N.put(cur, { lv: g }); waitView(); }, options = (s, L, v) => { const k = L.map((o) => o.join()).join('|'); if (s._k !== k) { s._k = k; s.replaceChildren(...L.map(([a, t, off]) => { const o = el('option', '', t); o.value = a; o.disabled = !!off; return o; })); } s.value = v; };
$('wWorld').onchange = () => setLevel(WORLDS[+$('wWorld').value].first); $('wLevel').onchange = () => setLevel(+$('wLevel').value);
function waitView() {
  const d = room; if (!d) return; $('waitOverlay').style.display = 'flex'; const me = N.F.uid, h = host(), lv = d.lv >= 1 && d.lv <= COUNT ? d.lv : 1, w = worldOf(lv), W = WORLDS[w], ps = N.order(d), here = ([u, p]) => u === me || N.present(p), k = ps.filter(here).length; $('wcode').textContent = cur; $('waitPublicWrap').hidden = !h; if (h) $('waitPublic').checked = !!d.public;
  $('wpick').hidden = !h; if (h) { options($('wWorld'), WORLDS.map((q, i) => [i, q.name, !ST.unlocked(q.first, D)]), w); options($('wLevel'), Array.from({ length: W.levels }, (_, i) => [W.first + i, `Niveau ${i + 1}`, !ST.unlocked(W.first + i, D)]), lv); } info(lv, $('wlv'));
  $('chips').replaceChildren(...ps.map((q, i) => { const [u, p] = q, c = el('div', 'gs-player-chip' + (u === me ? ' me' : '') + (u === d.leaderId ? ' leader' : '') + (here(q) ? '' : ' offline')); c.append(pic(i), String(p.name || 'Joueur').slice(0, 15) + (u === me ? ' (toi)' : '')); return c; }));
  $('startBtn').hidden = !h; $('startBtn').disabled = k < 2; $('whint').textContent = `${k} / ${N.MAX} joueurs. ` + (!h ? 'L’hôte lance la partie.' : k < 2 ? 'Attends un autre joueur.' : 'Tu peux lancer la partie.'); syncPub();
}
function syncPub() { if (starting) return; const on = host() && !!room.public && room.state === 'waiting'; if (!on) { if (pubOn && cur) N.setPublic(cur, null); pubOn = false; clearInterval(pubTimer); pubTimer = null; return; } const push = () => { if (room && cur && pubOn) N.setPublic(cur, { host: room.players[N.F.uid]?.name || 'Joueur', lv: room.lv || 1, n: N.order(room).filter(([u, p]) => u === N.F.uid || N.present(p)).length }); }; const key = `${room.lv}|${N.order(room).length}`; if (pubOn && syncPub.k === key) return; pubOn = true; syncPub.k = key; push(); clearInterval(pubTimer); pubTimer = setInterval(push, 15000); }
$('waitPublic').onchange = () => { if (!host()) return; room.public = $('waitPublic').checked; syncPub(); N.put(cur, { public: room.public }); };
$('startBtn').onclick = async () => { if (busy || !host()) return; busy = true; try { const pr = N.order(room).filter(([u, p]) => u === N.F.uid || N.present(p)); if (pr.length < 2) return; const u = { state: 'playing', lv: room.lv, public: false, live: null, game: { lv: room.lv || 1, ep: (room.lastEp || 0) + 1, seats: pr.map((x) => x[0]).join(',') } }; u.lastEp = u.game.ep + 1000; for (const [x] of N.order(room)) if (!pr.some((p) => p[0] === x)) u[`players/${x}`] = null; starting = true; clearInterval(pubTimer); if (pubOn) { pubOn = false; await N.setPublic(cur, null); } await N.put(cur, u); starting = false; onRoom({ ...room, ...u }); } finally { busy = starting = false; } };
$('leaveBtn').onclick = async () => { if (!cur) return; const c = cur; leaving = true; try { await N.leave(c, false); } catch (e) { console.error(e); } quit(''); };
$('copyBtn').onclick = async () => { let ok = true; try { await navigator.clipboard.writeText(cur || ''); } catch { ok = false; } $('copyBtn').textContent = ok ? 'Copié !' : 'Copie impossible'; setTimeout(() => { $('copyBtn').textContent = 'Copier'; }, 1800); };
addEventListener('pagehide', () => { if (pubOn && cur && !leaving) N.setPublic(cur, null); });
/** Retour dans une room encore vivante après un rechargement. */
(async () => { const c = N.savedRoom(); if (!c || !(await N.init())) return; const d = await N.F.fb.getRoom(N.idOf(c)); if (!d || !d.players?.[N.F.uid] || !['waiting', 'playing'].includes(d.state)) { N.saveRoom(''); return; } if (d.state === 'waiting') { await N.back(c); enter(c); return; } switchTab('multi'); $('resumeBtn').hidden = false; $('resumeBtn').onclick = () => go({ mode: 'online', code: c }); })();

local(); pubList();
