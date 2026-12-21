// Local mode: one device passed from hand to hand (same flow as Flip or Spill).
import { CIV, MW, MINP, MAXP, MAXL, ROLE_NAME, CAMP_NAME, checkRoles, cleanCfg, pickPair, deal, speakOrder, winner, winners, sameWord, cleanWord } from './engine.js';
import { S, save, loadPacks, selectedPacks, buildPool, pushRecent, recordGame, cutName } from './store.js';
import { el, btn, icon, withIcon, roleArt, roleCard, confirmBox, modal, toast, fmt, vibe } from './ui.js';
import { packPicker } from './packs-ui.js';
import { settingsBoxes } from './setup-ui.js';

const SCREENS = ['pass', 'card', 'start', 'clue', 'talk', 'vote', 'tie', 'elim', 'guess', 'guessed', 'noelim', 'over', 'summary'];
const STEP = { setup: 'Réglages', pass: 'Distribution', card: 'Distribution', start: 'C’est parti', clue: 'Indices', talk: 'Discussion', vote: 'Vote', tie: 'Égalité', elim: 'Élimination', guess: 'Mr White', guessed: 'Mr White', noelim: 'Égalité', over: 'Fin de partie', summary: 'Résumé' };
let V = null, setStep = () => {}, T = [], paused = false;

const later = (f, ms) => T.push(setTimeout(f, ms));
const every = (f, ms) => T.push(setInterval(f, ms));
const stop = () => { T.forEach(t => { clearTimeout(t); clearInterval(t); }); T = []; };
const G = () => S.game;
const nameOf = id => G().players.find(p => p.id === id)?.name || '?';
const aliveP = () => G().players.filter(p => G().alive.includes(p.id));
const go = (screen, patch = {}) => { Object.assign(G(), patch, { screen }); save(); render(); };

function validGame(g) {
  if (!g || !SCREENS.includes(g.screen) || !Array.isArray(g.players) || g.players.length < MINP) return false;
  const ids = g.players.map(p => p.id);
  if (!Array.isArray(g.pair) || g.pair.length !== 2 || !g.roles || ids.some(id => !g.roles[id])) return false;
  if (!Array.isArray(g.alive) || g.alive.some(id => !ids.includes(id)) || !Array.isArray(g.order) || !Array.isArray(g.elim)) return false;
  if (['pass', 'card'].includes(g.screen) && !(g.deal >= 0 && g.deal < ids.length)) return false;
  return true;
}

/* ---------- Bits ---------- */
const hue = s => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
function avatar(name, cls = '') {
  const a = el('span', 'avatar ' + cls, name.trim().charAt(0).toUpperCase() || '?');
  a.style.setProperty('--h', hue(name));
  return a;
}
function pcard(p, o = {}) {
  const g = G(), dead = !g.alive.includes(p.id), b = el(o.onClick ? 'button' : 'div', 'pcard' + (dead ? ' dead' : '') + (o.on ? ' on' : '') + (o.cur ? ' cur' : ''));
  if (o.onClick) { b.type = 'button'; b.onclick = o.onClick; b.setAttribute('aria-pressed', !!o.on); }
  b.append(avatar(p.name), el('span', 'pcard-n', p.name));
  const e = dead && g.elim.find(x => x.id === p.id);
  if (e && (g.cfg.reveal || g.screen === 'over' || g.screen === 'summary')) b.append(el('span', 'pcard-r ' + g.roles[p.id], ROLE_NAME[g.roles[p.id]]));
  else if (dead) b.append(el('span', 'pcard-r', 'Éliminé'));
  return b;
}
function bigName(lead, name, sub) {
  const w = el('div', 'bigname');
  if (lead) w.append(el('p', 'lead', lead));
  w.append(el('strong', 'bn', name));
  if (sub) w.append(el('p', 'sub', sub));
  return w;
}
function timerEl(end, total, onEnd) {
  const w = el('div', 'timer'), ring = el('div', 'timer-ring'), t = el('span', 'timer-t');
  ring.append(t); w.append(ring);
  const tick = () => {
    if (paused) return;
    const left = Math.max(0, Math.ceil((end() - Date.now()) / 1000));
    t.textContent = fmt(left);
    ring.style.setProperty('--p', total ? left / total : 0);
    w.classList.toggle('low', left <= 10);
    if (left <= 0) { onEnd?.(); onEnd = null; }
  };
  tick();
  every(tick, 250);
  return w;
}

/* ---------- Setup ---------- */
function setup(v) {
  const w = el('div', 'setup'), n = S.names.length;
  S.cfg = cleanCfg(S.cfg, n);

  const nb = el('section', 'box');
  nb.append(el('h3', '', 'Joueurs'));
  const row = el('div', 'add-row'), input = el('input'), msg = el('p', 'uc-err');
  input.type = 'text'; input.maxLength = MAXL; input.placeholder = 'Prénom ou pseudo'; input.autocomplete = 'off'; input.enterKeyHint = 'done';
  const add = () => {
    const nm = cutName(input.value);
    if (!nm) { msg.textContent = 'Écris un prénom.'; return; }
    if (S.names.some(x => x.toLocaleLowerCase() === nm.toLocaleLowerCase())) { msg.textContent = 'Ce prénom est déjà dans la liste.'; return; }
    if (S.names.length >= MAXP) { msg.textContent = `${MAXP} joueurs au maximum.`; return; }
    S.names.push(nm); save(); render(true);
  };
  input.onkeydown = e => { if (e.key === 'Enter') add(); };
  row.append(input, btn('Ajouter', add, 'uc-btn'));
  const chips = el('div', 'chips');
  S.names.forEach((nm, i) => {
    const c = el('div', 'chip'), x = btn('✕', () => { S.names.splice(i, 1); save(); render(); }, 'chip-x');
    x.setAttribute('aria-label', `Retirer ${nm}`);
    c.append(avatar(nm, 'sm'), el('span', '', nm), x);
    chips.append(c);
  });
  nb.append(row, msg, chips, el('p', 'note', `${n} / ${MAXP} joueurs · ${MINP} minimum`));

  const c = S.cfg, set = p => { Object.assign(S.cfg, p); S.cfg = cleanCfg(S.cfg, n); save(); render(); };
  const [rb, ob] = settingsBoxes(c, n, set);
  const pb = el('section', 'box'), pk = el('div');
  pb.append(el('h3', '', 'Packs de mots'), pk);

  const err = n >= MINP ? checkRoles(n, c.uc, c.mw) : `Ajoute au moins ${MINP} joueurs.`;
  const fin = el('div', 'full start-zone'), hint = el('p', 'uc-err center', err);
  const start = btn(withIcon('play', 'Lancer la partie'), () => newGame(), 'uc-btn gold big');
  start.disabled = !!err;
  fin.append(start, hint);
  w.append(nb, rb, pb, ob, fin);
  v.append(w);
  packPicker(pk, () => {});
}

function newGame() {
  const n = S.names.length, c = cleanCfg(S.cfg, n);
  if (n < MINP || checkRoles(n, c.uc, c.mw)) { render(); return; }
  const pool = buildPool(selectedPacks());
  if (!pool.length) { toast('Aucune paire disponible.'); return; }
  const pair = pickPair(pool, S.recent);
  pushRecent(pair);
  const players = S.names.map((name, i) => ({ id: 'p' + i, name })), ids = players.map(p => p.id);
  const roles = deal(ids, c.uc, c.mw);
  S.game = { players, cfg: c, pair, roles, alive: ids.slice(), round: 1, order: speakOrder(ids, roles, c.order, 1), turn: 0, elim: [], deal: 0, screen: 'pass', log: [] };
  save();
  render();
}

/* ---------- Distribution ---------- */
function pass(v, g) {
  const p = g.peek ? g.players.find(x => x.id === g.peek.id) : g.players[g.deal];
  v.append(el('div', 'pass-icon', ''), bigName('Passe le téléphone à', p.name, 'Les autres, ne regardez pas l’écran.'));
  v.firstChild.append(icon('phone', 44));
  if (!g.peek) v.append(el('p', 'note', `${g.deal + 1} / ${g.players.length}`));
  v.append(btn(`Je suis ${p.name}`, () => go('card'), 'uc-btn gold big'));
}
function card(v, g) {
  const id = g.peek ? g.peek.id : g.players[g.deal].id, role = g.roles[id];
  const word = role === MW ? '' : role === CIV ? g.pair[0] : g.pair[1];
  const done = btn(withIcon('eyeoff', 'Cacher et passer'), () => {
    if (g.peek) { const back = g.peek.back; delete g.peek; go(back); return; }
    if (g.deal + 1 < g.players.length) go('pass', { deal: g.deal + 1 });
    else go('start', { deal: 0 });
  }, 'uc-btn big');
  done.hidden = true;
  const reveal = btn(withIcon('eye', 'Découvrir mon rôle'), null, 'uc-btn gold big');
  const rc = roleCard(role, word, g.cfg.know, () => { reveal.hidden = true; later(() => { done.hidden = false; }, 500); });
  reveal.onclick = rc.flip;
  v.append(el('p', 'lead', nameOf(id)), rc.wrap, reveal, done);
}

/* ---------- Rounds ---------- */
function orderList(g, done) {
  const l = el('ol', 'order');
  g.order.forEach((id, i) => {
    const li = el('li', i < done ? 'done' : i === done ? 'cur' : '');
    li.append(avatar(nameOf(id), 'sm'), el('span', '', nameOf(id)));
    if (i < done) li.append(icon('check', 16));
    l.append(li);
  });
  return l;
}
function peekBtn(g) {
  return btn(withIcon('eye', 'Revoir mon mot'), () => {
    const list = el('div', 'pgrid');
    const close = modal({ title: 'Qui veut revoir son mot ?', body: list });
    for (const p of aliveP()) list.append(pcard(p, { onClick: () => { close(); go('pass', { peek: { id: p.id, back: g.screen } }); } }));
  }, 'uc-btn ghost small');
}
function start(v, g) {
  v.append(el('div', 'hero-ic', ''), el('h2', 'title', 'Tout le monde a son rôle'), el('p', 'lead', 'Chacun donne un indice à son tour, puis on discute et on vote.'));
  v.firstChild.append(icon('mask', 52));
  v.append(el('p', 'note', 'Ordre de parole'), orderList(g, -1), btn(withIcon('mic', 'Commencer le tour 1'), () => go('clue', { turn: 0 }), 'uc-btn gold big'));
}
function clue(v, g) {
  const id = g.order[g.turn], last = g.turn >= g.order.length - 1;
  v.append(el('span', 'tag', `Tour ${g.round}`), bigName('Au tour de', nameOf(id), 'Donne un indice sur ton mot, sans le dire.'));
  v.append(btn(withIcon(last ? 'chat' : 'arrow', last ? 'Place à la discussion' : 'Indice donné'), () => {
    if (last) go('talk', { talkEnd: g.cfg.talk ? Date.now() + g.cfg.talk * 1000 : 0 });
    else go('clue', { turn: g.turn + 1 });
  }, 'uc-btn gold big'));
  v.append(orderList(g, g.turn), peekBtn(g));
}
function talk(v, g) {
  v.append(el('span', 'tag', `Tour ${g.round}`), el('h2', 'title', 'Discussion'), el('p', 'lead', 'Qui vous semble suspect ? Débattez librement.'));
  const toVote = () => go('vote', { sel: null, cand: null, voteEnd: g.cfg.vote ? Date.now() + g.cfg.vote * 1000 : 0 });
  if (g.talkEnd) v.append(timerEl(() => G().talkEnd, g.cfg.talk, () => { vibe([60, 40, 60]); toVote(); }));
  const grid = el('div', 'pgrid');
  grid.append(...g.players.map(p => pcard(p)));
  v.append(grid, btn(withIcon('vote', 'Passer au vote'), toVote, 'uc-btn gold big'), peekBtn(g));
}
function vote(v, g) {
  const cand = g.cand || g.alive;
  v.append(el('span', 'tag', g.cand ? 'Second vote' : `Tour ${g.round}`), el('h2', 'title', g.cand ? 'Départagez-les' : 'Votez à main levée'),
    el('p', 'lead', g.cand ? 'Nouveau vote entre les joueurs à égalité.' : 'Puis désignez le joueur qui a reçu le plus de voix.'));
  if (g.voteEnd) {
    const out = el('p', 'uc-err center');
    v.append(timerEl(() => G().voteEnd, g.cfg.vote, () => { vibe([60, 40, 60]); out.textContent = 'Temps écoulé : désignez un joueur.'; }), out);
  }
  const grid = el('div', 'pgrid');
  for (const p of aliveP()) {
    const ok = cand.includes(p.id);
    const c = pcard(p, ok ? { on: g.sel === p.id, onClick: () => { g.sel = g.sel === p.id ? null : p.id; save(); render(); } } : {});
    if (!ok) c.classList.add('off');
    grid.append(c);
  }
  const elim = btn(g.sel ? `Éliminer ${nameOf(g.sel)}` : 'Choisis un joueur', () => {
    if (!g.sel) return;
    confirmBox(`Éliminer ${nameOf(g.sel)} ?`, 'Le joueur désigné par le vote quitte la partie.', 'Éliminer', () => eliminate(g.sel));
  }, 'uc-btn danger big');
  elim.disabled = !g.sel;
  const tie = g.cand
    ? btn('Encore égalité : personne n’est éliminé', () => { g.log.push({ round: g.round, id: null }); go('noelim', { sel: null, cand: null }); }, 'uc-btn ghost')
    : btn('Égalité', () => go('tie', { sel: null, tieSel: [] }), 'uc-btn ghost');
  v.append(grid, elim, tie);
}
function tie(v, g) {
  g.tieSel = Array.isArray(g.tieSel) ? g.tieSel : [];
  v.append(el('h2', 'title', 'Égalité'), el('p', 'lead', 'Sélectionne les joueurs à égalité de voix.'));
  const grid = el('div', 'pgrid');
  for (const p of aliveP()) grid.append(pcard(p, { on: g.tieSel.includes(p.id), onClick: () => { g.tieSel = g.tieSel.includes(p.id) ? g.tieSel.filter(x => x !== p.id) : [...g.tieSel, p.id]; save(); render(); } }));
  const b = btn('Lancer le second vote', () => go('vote', { cand: g.tieSel.slice(), sel: null, voteEnd: g.cfg.vote ? Date.now() + g.cfg.vote * 1000 : 0 }), 'uc-btn gold big');
  b.disabled = g.tieSel.length < 2;
  v.append(grid, b, btn('Retour au vote', () => go('vote', { cand: null }), 'uc-btn ghost'));
}
function eliminate(id) {
  const g = G();
  g.alive = g.alive.filter(x => x !== id);
  g.elim.push({ id, round: g.round });
  g.log.push({ round: g.round, id });
  go('elim', { last: id, sel: null, cand: null, tieSel: null });
}
function elim(v, g) {
  const id = g.last, role = g.roles[id], showRole = g.cfg.reveal || role === MW;
  v.append(bigName('', nameOf(id), 'est éliminé·e'));
  if (showRole) {
    const r = el('div', 'reveal ' + role);
    r.append(roleArt(role, 120), el('span', 'reveal-l', 'était'), el('strong', 'reveal-r', ROLE_NAME[role]));
    v.append(r);
  } else v.append(el('p', 'lead', 'Son rôle reste secret.'));
  const b = role === MW
    ? btn(withIcon('search', 'Tentative de Mr White'), () => go('guess'), 'uc-btn gold big')
    : btn('Continuer', () => afterElim(), 'uc-btn gold big');
  b.hidden = true;
  later(() => { b.hidden = false; }, 900);
  v.append(b);
}
function nextRound() {
  const g = G(), r = g.round + 1;
  go('clue', { round: r, turn: 0, order: speakOrder(g.players.map(p => p.id).filter(id => g.alive.includes(id)), g.roles, g.cfg.order, r), talkEnd: 0, voteEnd: 0 });
}
function afterElim() {
  const g = G(), w = winner(g.roles, g.alive);
  if (w) finish(w); else nextRound();
}
function noelim(v) {
  v.append(el('div', 'hero-ic', ''), el('h2', 'title', 'Personne n’est éliminé'), el('p', 'lead', 'Encore une égalité. On repart pour un tour !'));
  v.firstChild.append(icon('refresh', 48));
  v.append(btn('Tour suivant', nextRound, 'uc-btn gold big'));
}
function guess(v, g) {
  const id = g.last, input = el('input'), err = el('p', 'uc-err center');
  input.type = 'text'; input.maxLength = 30; input.placeholder = 'Le mot des Civils'; input.autocomplete = 'off'; input.autocapitalize = 'off'; input.enterKeyHint = 'done';
  const send = () => {
    const w = cleanWord(input.value);
    if (!w) { err.textContent = 'Écris un mot.'; return; }
    confirmBox('Valider ta réponse ?', `« ${w} » : tu n’as qu’une seule tentative.`, 'Valider', () => go('guessed', { guess: { id, word: w, ok: sameWord(w, g.pair[0]) } }), false);
  };
  input.onkeydown = e => { if (e.key === 'Enter') send(); };
  v.append(roleArt(MW, 96), bigName('Dernière chance,', nameOf(id), 'Devine le mot des Civils pour gagner immédiatement.'), input, err,
    btn(withIcon('check', 'Valider'), send, 'uc-btn gold big'),
    btn('Abandonner la tentative', () => confirmBox('Abandonner ?', 'Mr White est éliminé sans tenter sa chance.', 'Abandonner', () => go('guessed', { guess: { id, word: '', ok: false } })), 'uc-btn ghost'));
  later(() => input.focus(), 50);
}
function guessed(v, g) {
  const ok = g.guess?.ok;
  v.append(el('div', 'verdict ' + (ok ? 'ok' : 'ko'), ok ? 'Bonne réponse !' : 'Raté !'));
  if (g.guess?.word) v.append(el('p', 'lead', `Mr White a proposé « ${g.guess.word} ».`));
  v.append(el('p', 'lead', ok ? 'Mr White remporte la partie.' : 'Mr White est définitivement éliminé.'));
  v.append(btn('Continuer', () => (ok ? finish(MW) : afterElim()), 'uc-btn gold big'));
}

/* ---------- End ---------- */
function finish(camp) {
  const g = G();
  g.winner = camp;
  if (!g.rec) { g.rec = true; recordGame({ mode: 'local', camp, words: g.pair, n: g.players.length }); }
  go('over');
}
function rolesTable(g) {
  const t = el('div', 'roles-table'), win = new Set(winners(g.roles, g.winner));
  for (const p of g.players) {
    const r = el('div', 'rt-row' + (win.has(p.id) ? ' won' : '') + (g.alive.includes(p.id) ? '' : ' dead'));
    r.append(avatar(p.name, 'sm'), el('span', 'rt-n', p.name), el('span', 'pcard-r ' + g.roles[p.id], ROLE_NAME[g.roles[p.id]]));
    if (win.has(p.id)) r.append(icon('trophy', 16));
    t.append(r);
  }
  return t;
}
function words(g) {
  const w = el('div', 'words');
  const a = el('div', 'word civil'), b = el('div', 'word undercover');
  a.append(el('small', '', 'Mot des Civils'), el('strong', '', g.pair[0]));
  b.append(el('small', '', 'Mot des Undercover'), el('strong', '', g.pair[1]));
  w.append(a, b);
  return w;
}
function over(v, g) {
  const camp = g.winner, h = el('div', 'win ' + camp);
  h.append(roleArt(camp, 130), el('span', 'win-l', 'Victoire'), el('strong', 'win-c', CAMP_NAME[camp]));
  v.append(h, words(g), rolesTable(g));
  const acts = el('div', 'acts');
  acts.append(btn('Rejouer', replay, 'uc-btn gold big'), btn('Résumé de la partie', () => go('summary'), 'uc-btn'), btn('Modifier les réglages', toSetup, 'uc-btn ghost'));
  v.append(acts);
}
function summary(v, g) {
  v.append(el('h2', 'title', 'Résumé'), el('p', 'lead', `${CAMP_NAME[g.winner]} · ${g.round} tour${g.round > 1 ? 's' : ''} · ${g.players.length} joueurs`), words(g));
  const tl = el('ol', 'timeline');
  for (const e of g.log) {
    const li = el('li');
    li.append(el('span', 'tl-r', `Tour ${e.round}`));
    if (e.id) { li.append(el('span', 'tl-n', nameOf(e.id))); li.append(el('span', 'pcard-r ' + g.roles[e.id], ROLE_NAME[g.roles[e.id]])); }
    else li.append(el('span', 'tl-n muted', 'Personne'));
    tl.append(li);
  }
  if (g.guess) { const li = el('li'); li.append(el('span', 'tl-r', 'Mr White'), el('span', 'tl-n', g.guess.word ? `« ${g.guess.word} »` : 'Pas de réponse'), el('span', 'verdict-s ' + (g.guess.ok ? 'ok' : 'ko'), g.guess.ok ? 'Trouvé' : 'Raté')); tl.append(li); }
  v.append(el('p', 'note', 'Éliminations'), tl, rolesTable(g));
  const acts = el('div', 'acts');
  acts.append(btn('Rejouer', replay, 'uc-btn gold big'), btn('Retour', () => go('over'), 'uc-btn ghost'));
  v.append(acts);
}
function replay() { S.names = G().players.map(p => p.name); newGame(); }
function toSetup() { S.game = null; save(); render(); }

const VIEWS = { pass, card, start, clue, talk, vote, tie, elim, guess, guessed, noelim, over, summary };
function render(focus) {
  stop();
  const g = G(), s = g ? g.screen : 'setup';
  V.replaceChildren();
  V.className = 'view v-' + s;
  setStep(s === 'clue' || s === 'talk' || s === 'vote' ? `Tour ${g.round} · ${STEP[s]}` : STEP[s]);
  if (s === 'setup') setup(V); else VIEWS[s](V, g);
  if (focus) V.querySelector('input[type=text]')?.focus();
  document.querySelector('.stage')?.scrollTo(0, 0);
}

/* ---------- API for game.js ---------- */
export async function initLocal(view, stepCb) {
  V = view; setStep = stepCb;
  await loadPacks();
  if (!validGame(S.game)) S.game = null;
  save();
  render();
}
export const hasGame = () => !!S.game && !['over', 'summary'].includes(S.game.screen);
export function restartLocal() { if (S.game) replay(); else render(); }
export function quitLocal() { stop(); S.game = null; save(); }
export function pauseLocal(on) {
  const g = G();
  if (on === paused) return;
  paused = on;
  if (!g) return;
  for (const k of ['talkEnd', 'voteEnd']) {
    if (!g[k]) continue;
    if (on) g[k + 'Left'] = Math.max(0, g[k] - Date.now());
    else if (g[k + 'Left'] !== undefined) { g[k] = Date.now() + g[k + 'Left']; delete g[k + 'Left']; }
  }
  save();
}
