import * as R from './core/rules.js';
import * as St from './core/store.js';

const $ = id => document.getElementById(id), Q = new URLSearchParams(location.search), NAME_KEY = 'mg_player_name';
const COL = ['#e63946', '#fb8c00', '#ffd60a', '#2fbf71', '#4d8dff', '#ff7ac6'], SIGN = ['▲', '■', '★', '✚', '◆', '♥'], DUO = ['me', 'ai'];
let S = null, C = {}, room = null, Net = null, ids = DUO, draft = ['', '', '', ''], sel = 0, gone = false, endOpen = false, endT = 0, absT = 0, beatN = 0, rj = false;

const multi = () => C.mode === 'multi';
const nm = i => C.names[i] || 'Joueur';
const open = (id, v = true) => $(id).classList.toggle('open', v);
const info = t => { $('info').textContent = t; };
const plural = n => `${n} essai${n > 1 ? 's' : ''}`;
const fresh = () => ({ n: 1, setter: 'ai', secret: R.randomCode(), tries: [], scores: { me: 0, ai: 0 } });
const persist = () => S && St.save({ mode: C.mode, roomId: C.code || null, playerId: C.id, scores: S.scores, round: S.n, code: !multi() || S.setter === C.id ? S.secret : null, tries: S.tries });
const norm = d => ({ n: d.n, setter: d.setter, secret: d.secret || '', tries: Object.values(d.tries || {}), scores: d.scores, by: d.by });

function el(t, c, x) {
  const e = document.createElement(t);
  e.className = c;
  if (x !== undefined) e.textContent = x;
  return e;
}
function peg(d, cls = '', tag = 'i') {
  const k = d !== '' && d !== '?', e = el(tag, 'peg ' + cls + (k ? '' : ' e'), k ? SIGN[d] : d);
  if (tag === 'button') e.type = 'button';
  if (k) e.style.setProperty('--c', COL[d]);
  return e;
}

function render() {
  if (!S) return;
  const t = R.turn(S, ids), over = R.over(S), me = C.id, mt = t === me, g = ids.find(i => i !== S.setter);
  const pick = multi() && mt && (!S.secret || over), play = mt && !!S.secret && !over;
  const show = S.secret && (over || S.setter === me), cur = S.secret && !over ? S.tries.length : -1;
  const code = $('code');
  code.replaceChildren(el('b', '', 'Code'), el('span', 'pegs'));
  code.lastChild.append(...(show ? [...S.secret] : Array(4).fill(S.secret ? '?' : '')).map(d => peg(d)));
  $('rows').replaceChildren(...Array.from({ length: R.MAX }, (_, i) => {
    const q = S.tries[i], r = el('div', 'row' + (i === cur ? ' cur' : '')), f = el('span', 'fb'), p = el('span', 'pegs');
    p.append(...(q ? [...q] : ['', '', '', '']).map(d => peg(d)));
    r.append(el('b', '', i + 1), p, f);
    if (q) {
      const [b, m] = R.score(S.secret, q);
      f.title = `${b} bien placé${b > 1 ? 's' : ''}, ${m} mal placé${m > 1 ? 's' : ''}`;
      f.append(...Array.from({ length: b }, () => el('i', 'pip ok')), ...Array.from({ length: m }, () => el('i', 'pip')));
    }
    return r;
  }));
  $('rows').children[Math.max(0, Math.min(R.MAX - 1, over ? S.tries.length - 1 : S.tries.length))]?.scrollIntoView({ block: 'nearest' });
  $('panel').hidden = !(pick || play);
  if (pick || play) {
    $('slots').replaceChildren(...draft.map((d, i) => {
      const e = peg(d, 'sl' + (i === sel ? ' sel' : ''), 'button');
      e.dataset.i = i; e.setAttribute('aria-label', `Case ${i + 1}`);
      return e;
    }));
    $('okBtn').textContent = pick ? 'Confirmer' : 'Valider';
    $('okBtn').disabled = !R.ok(draft.join(''));
  }
  $('pl').replaceChildren(...(multi() ? ids.map(i => {
    const e = el('span', 'pc' + (i === t ? ' cur' : '') + (room?.players?.[i] ? '' : ' off'));
    e.style.setProperty('--c', i === me ? '#5bc8f5' : '#b8f35a');
    e.append(el('i', ''), el('b', '', nm(i)), el('u', '', `${i === S.setter ? '🔒' : '🎯'} ${S.scores[i]}`));
    return e;
  }) : []));
  $('lab').textContent = multi() ? `Manche ${S.n} · essai` : 'Essai';
  $('tn').textContent = `${Math.min(R.MAX, S.tries.length + (S.secret && !over ? 1 : 0))} / ${R.MAX}`;
  info(over
    ? `${R.found(S) ? `${g === me ? 'Tu as trouvé' : nm(g) + ' a trouvé'} en ${plural(S.tries.length)}` : `${g === me ? 'Tu n’as' : nm(g) + ' n’a'} pas trouvé le code`}${multi() ? (mt ? ' · à toi de poser' : ' · nouveau code en attente') : ''}`
    : !S.secret ? (mt ? 'Choisis ton code' : `${nm(S.setter)} choisit le code…`)
      : play ? 'Trouve le code' : `${nm(g)} cherche…`);
}

function commit(N) {
  S = N; draft = ['', '', '', '']; sel = 0; persist();
  if (multi()) Net.send(C.code, S, C.id);
  render();
  if (!multi() && R.over(S)) showEnd(700);
}
$('okBtn').onclick = () => {
  const v = draft.join(''), N = S.secret && !R.over(S) ? R.play(S, C.id, ids, v) : R.setCode(S, C.id, ids, v);
  if (N) commit(N);
};
const put = d => {
  draft[sel] = d;
  const n = [1, 2, 3].map(k => (sel + k) % 4).find(i => !draft[i]);
  if (n !== undefined) sel = n;
  render();
};
for (let i = 0; i < R.COLS; i++) {
  const b = peg(String(i), '', 'button');
  b.setAttribute('aria-label', `Couleur ${i + 1}`);
  b.onclick = () => put(String(i));
  $('pal').append(b);
}
$('slots').onclick = e => {
  const b = e.target.closest('[data-i]');
  if (b) { sel = +b.dataset.i; render(); }
};
$('delBtn').onclick = () => {
  let i = 3;
  while (i > 0 && !draft[i]) i--;
  draft[i] = ''; sel = i; render();
};

function endFill(title, bad, text, code) {
  endOpen = true;
  $('endTitle').textContent = title; $('endTitle').classList.toggle('bad', bad); $('endInfo').textContent = text;
  $('endCode').replaceChildren(...(code ? [...code].map(d => peg(d)) : []));
  $('endNewBtn').hidden = multi();
  open('endOverlay');
}
function showEnd(d) {
  clearTimeout(endT);
  endT = setTimeout(() => {
    const f = R.found(S);
    endFill(f ? 'Code trouvé !' : 'Code non trouvé', !f, f ? `Trouvé en ${plural(S.tries.length)}` : `${plural(S.tries.length)} utilisés`, S.secret);
  }, d);
}
function finish() {
  if (endOpen || !S) return;
  clearTimeout(absT);
  const a = C.id, b = ids.find(i => i !== a);
  endFill('Partie terminée', S.scores[a] < S.scores[b], `${nm(a)} ${S.scores[a]} – ${S.scores[b]} ${nm(b)}`);
}
function restart() {
  S = fresh(); draft = ['', '', '', '']; sel = 0; endOpen = false; persist();
  open('endOverlay', false); render();
}
async function quit() {
  gone = true; clearTimeout(absT);
  if (multi()) { try { await Promise.race([Net.leave(C.code), new Promise(r => setTimeout(r, 3000))]); } catch {} }
  St.clear(); location.href = 'index.html';
}
function out(msg) {
  if (gone) return; gone = true; St.clear(); info(msg);
  setTimeout(() => { location.href = 'index.html'; }, 1500);
}
$('backBtn').onclick = () => { if (!multi() || endOpen || confirm('Quitter la partie ?')) quit(); };
$('rulesBtn').onclick = () => open('rulesOverlay');
$('rulesClose').onclick = () => open('rulesOverlay', false);
$('pauseBtn').onclick = () => { $('restartBtn').hidden = multi(); open('pauseOverlay'); };
$('resumeBtn').onclick = () => open('pauseOverlay', false);
$('restartBtn').onclick = () => { open('pauseOverlay', false); restart(); };
$('menuBtn').onclick = $('endQuitBtn').onclick = quit;
$('endNewBtn').onclick = restart;

function initSolo() {
  const sv = St.load();
  let me = ''; try { me = localStorage.getItem(NAME_KEY) || ''; } catch {}
  C = { mode: 'solo', id: 'me', names: { me: me || 'Toi', ai: 'IA' } };
  const N = sv?.mode === 'solo' && R.ok(sv.code) ? { n: sv.round || 1, setter: 'ai', secret: sv.code, tries: sv.tries || [], scores: sv.scores || { me: 0, ai: 0 } } : null;
  S = N && R.sane(N, ids) ? N : fresh();
  persist(); render();
  if (R.over(S)) showEnd(0);
}

function onRoom(d) {
  if (gone) return;
  if (!d) return S ? finish() : out('La room a été fermée.');
  room = d;
  if (!d.players?.[C.id]) {
    if (d.status !== 'end' && !rj) { rj = true; Net.join(C.code, C.name).then(e => e && out(e)).finally(() => { rj = false; }); }
    return;
  }
  if (d.status === 'lobby' || !d.scores) return out('');
  ids = Object.keys(d.scores);
  for (const p of Object.values(d.players)) C.names[p.id] = p.name;
  const N = norm(d);
  if (!S) { if (!R.sane(N, ids)) return out('Partie invalide.'); S = N; }
  else if (!R.same(S, N, ids)) { if (R.check(S, N, ids)) S = N; else info('Coup refusé'); }
  persist(); render();
  if (d.status === 'end') return finish();
  if (ids.some(i => !d.players[i])) absT = absT || setTimeout(finish, 6000);
  else { clearTimeout(absT); absT = 0; }
}
async function initMulti() {
  const sv = St.load(), code = Q.get('room') || sv?.roomId;
  if (!code) return out('');
  Net = await import('./net.js');
  if (!(await Net.init())) return out('Multijoueur indisponible hors ligne.');
  let me = ''; try { me = localStorage.getItem(NAME_KEY) || ''; } catch {}
  C = { mode: 'multi', code, id: Net.F.uid, name: me || 'Joueur', names: {} };
  info('Connexion…');
  const err = await Net.join(code, C.name);
  if (err) return out(err);
  St.save({ mode: 'multi', roomId: code, playerId: C.id });
  Net.watch(code, onRoom);
  setInterval(() => { if (!gone && room?.players?.[C.id] && beatN++ % 3 === 0) Net.beat(C.code, room); }, 5000);
}

if (Q.get('mode') === 'multi') initMulti(); else initSolo();
