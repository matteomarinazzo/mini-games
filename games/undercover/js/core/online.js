// Online mode, game page. Each device shows its own screen; the dealer (the host who launched)
// applies the rules from his device, the only one holding the roles. Roles are sealed per player,
// ballots are commitments revealed once everyone has voted.
import { CIV, MW, ROLE_NAME, CAMP_NAME, cleanWord, normWord, cleanCfg, checkRoles, pickPair, deal, speakOrder, tally, winner, sameWord } from './engine.js';
import { S, save, recordGame, loadPacks, selectedPacks, buildPool, pushRecent } from './store.js';
import { el, btn, icon, withIcon, roleArt, roleCard, confirmBox, modal, toast, fmt, vibe } from './ui.js';

const STEP = { deal: 'Distribution', clue: 'Indices', talk: 'Discussion', vote: 'Vote', runoff: 'Second vote', count: 'Dépouillement', guess: 'Mr White', result: 'Résultat', over: 'Fin de partie' };
const GUESS_S = 90, COUNT_MS = 10000, NONE = '-'; // NONE: ballot "nobody"
let N = null, V = null, setStep = () => {}, code = '', me = '', room = null, g = null, sec = null, secId = '', T = [], sig = '', gone = false, busy = false;
let seen = '', sel = null, selKey = '', ticked = '', recorded = '', guessText = '', clueText = '', clueKey = '', done = { k: '', at: 0 }, driving = false;

const stop = () => { T.forEach(t => { clearTimeout(t); clearInterval(t); }); T = []; };
const later = (f, ms) => T.push(setTimeout(f, ms));
const every = (f, ms) => T.push(setInterval(f, ms));
const nameOf = id => g?.names?.[id] || room?.players?.[id]?.name || 'Joueur';
const alive = () => N.arr(g.seats).filter(id => g.alive?.[id]);
const isDealer = () => !!g && g.dealer === me && S.deal?.gid === g.id;
const dealerGone = () => !!g && g.phase !== 'over' && (!room?.players?.[g.dealer] || N.now() - (Number(room.players[g.dealer].seen) || 0) > N.GONE);
const hue = s => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
const ballot = (gid, round, phase, voter, target, s) => `${gid}|${round}|${phase}|${voter}|${target}|${s}`;
const put = u => N.put(code, u);

function out(msg, clear) {
  if (gone) return;
  gone = true; stop();
  if (clear) { S.online = { name: S.online.name || '' }; save(); }
  location.href = 'index.html' + (msg ? '?info=' + encodeURIComponent(msg) : '');
}

/* ---------- Launch (called from the lobby by the host) ---------- */
export async function startGame(net, c, r) {
  const ps = r.players || {}, ids = net.byJoin(ps), n = ids.length, host = net.F.uid;
  const away = ids.filter(id => id !== host && !net.fresh(ps[id]));
  if (away.length) return `En attente de ${away.map(id => ps[id].name).join(', ')} (déconnecté).`;
  const nokey = ids.filter(id => typeof ps[id].pk !== 'string');
  if (nokey.length) return `${nokey.map(id => ps[id].name).join(', ')} doit recharger la page.`;
  const cfg = cleanCfg(r.settings, n), bad = checkRoles(n, cfg.uc, cfg.mw);
  if (bad) return bad;
  await loadPacks();
  const packs = selectedPacks(), pool = buildPool(packs);
  if (!pool.length) return 'Aucune paire de mots sélectionnée.';
  const pair = pickPair(pool, S.recent), roles = deal(ids, cfg.uc, cfg.mw), gid = net.now().toString(36) + net.salt().slice(0, 6), k = await net.keys(c), box = {};
  try {
    for (const id of ids) box[id] = await net.seal(k.priv, ps[id].pk, { gid, role: cfg.know || roles[id] === MW ? roles[id] : 'agent', word: roles[id] === MW ? '' : roles[id] === CIV ? pair[0] : pair[1] });
  } catch { return 'Clé de joueur invalide : demandez-lui de recharger la page.'; }
  pushRecent(pair);
  S.deal = { code: c, gid, roles, pair };
  save();
  const ok = await net.put(c, {
    status: 'play', hb: net.now(), game: {
      id: gid, dealer: host, dpk: k.pub, phase: 'deal', round: 1, seats: ids, names: Object.fromEntries(ids.map(id => [id, ps[id].name])),
      alive: Object.fromEntries(ids.map(id => [id, true])), order: speakOrder(ids, roles, cfg.order, 1), turn: 0, cfg, packs: packs.map(p => p.name).slice(0, 30), sec: box, deadline: 0,
    },
  });
  return ok ? '' : 'Lancement impossible, réessaie.';
}

/* ---------- Dealer: rules ---------- */
const finish = w => ({ 'game/phase': 'over', 'game/winner': w, 'game/deadline': 0, 'game/roles': S.deal.roles, 'game/words': S.deal.pair });
function afterElim(u, aliveMap) {
  const w = winner(S.deal.roles, N.arr(g.seats).filter(x => aliveMap[x]));
  return put(w ? { ...u, ...finish(w) } : { ...u, 'game/phase': 'result' });
}
function eliminate(id, u) {
  const role = S.deal.roles[id], a = { ...g.alive, [id]: false };
  Object.assign(u, {
    'game/alive': a, 'game/last': id, 'game/result': { type: 'elim', id },
    'game/elim': [...N.arr(g.elim), { id, round: g.round, why: 'vote', role: g.cfg.reveal || role === MW ? role : '' }],
    'game/log': [...N.arr(g.log), { round: g.round, id, why: 'vote' }],
  });
  if (role === MW) return put({ ...u, 'game/phase': 'guess', 'game/guess': null, 'game/deadline': N.now() + GUESS_S * 1000 });
  return afterElim(u, a);
}
function resolve(ballots) {
  const { counts } = tally(ballots), u = { 'game/tally': counts, 'game/ballots': ballots, 'game/commits': null, 'game/reveals': null, 'game/deadline': 0 };
  // "Personne" (NONE) wins when it has at least as many votes as the most voted player.
  const skip = counts[NONE] || 0, max = Math.max(0, ...Object.entries(counts).filter(([k]) => k !== NONE).map(([, n]) => n));
  const top = max ? Object.keys(counts).filter(k => k !== NONE && counts[k] === max) : [];
  const none = why => put({ ...u, 'game/phase': 'result', 'game/result': { type: 'none', why }, 'game/last': '', 'game/log': [...N.arr(g.log), { round: g.round, id: '', why }] });
  if (skip && skip >= max) return none('skip');
  if (!top.length) return none('novote');
  if (top.length === 1) return eliminate(top[0], u);
  if (g.from === 'vote') return put({ ...u, 'game/phase': 'runoff', 'game/cand': top, 'game/result': { type: 'tie', ids: top }, 'game/deadline': g.cfg.vote ? N.now() + g.cfg.vote * 1000 : 0 });
  return none('tie');
}
function advance(u = {}) {
  const t = g.turn + 1;
  if (t < N.arr(g.order).length) return put({ ...u, 'game/turn': t });
  return put({ ...u, 'game/turn': t, 'game/phase': 'talk', 'game/deadline': g.cfg.talk ? N.now() + g.cfg.talk * 1000 : 0 });
}
const openVote = () => put({ 'game/phase': 'vote', 'game/commits': null, 'game/reveals': null, 'game/cand': null, 'game/tally': null, 'game/ballots': null, 'game/result': null, 'game/deadline': g.cfg.vote ? N.now() + g.cfg.vote * 1000 : 0 });
function lock() {
  S.deal.lock = { key: `${g.id}:${g.round}:${g.phase}`, commits: { ...(g.commits || {}) }, at: Date.now() };
  save();
  return put({ 'game/phase': 'count', 'game/from': g.phase, 'game/deadline': 0 });
}
async function count() {
  const lk = S.deal.lock?.key === `${g.id}:${g.round}:${g.from}` ? S.deal.lock : { commits: { ...(g.commits || {}) }, at: 0 };
  // Only the reveals of this very ballot count (a late write from a previous count must not mix in).
  const key = `${g.id}:${g.round}:${g.from}`, rv = Object.fromEntries(Object.entries(g.reveals || {}).filter(([, r]) => r?.k === key));
  const who = Object.keys(lk.commits).filter(id => g.alive?.[id]);
  if (!who.every(id => rv[id]) && Date.now() - lk.at < COUNT_MS) return false;
  const cand = g.cand ? N.arr(g.cand) : null, ballots = {};
  for (const id of who) {
    const r = rv[id];
    if (!r || (r.t !== NONE && (r.t === id || !g.alive?.[r.t] || (cand && !cand.includes(r.t))))) continue;
    if ((await N.sha(ballot(g.id, g.round, g.from, id, r.t, r.s))) === lk.commits[id]) ballots[id] = r.t;
  }
  return resolve(ballots);
}
function judge(word) {
  const w = cleanWord(word).slice(0, 30), ok = !!w && sameWord(w, S.deal.pair[0]);
  const u = { 'game/guess': { id: g.last, word: w, ok }, 'game/deadline': 0 };
  return ok ? put({ ...u, ...finish(MW) }) : afterElim(u, g.alive);
}
function abandon(id) {
  const u = {}, order = N.arr(g.order), k = order.indexOf(id), a = { ...g.alive, [id]: false };
  let turn = g.turn;
  if (k >= 0) { order.splice(k, 1); if (k < turn) turn--; Object.assign(u, { 'game/order': order, 'game/turn': turn }); }
  if (g.cand) { const c = N.arr(g.cand).filter(x => x !== id); u['game/cand'] = c.length >= 2 ? c : null; }
  Object.assign(u, {
    'game/alive': a, [`game/commits/${id}`]: null,
    'game/elim': [...N.arr(g.elim), { id, round: g.round, why: 'left', role: g.cfg.reveal ? S.deal.roles[id] : '' }],
    'game/log': [...N.arr(g.log), { round: g.round, id, why: 'left' }],
  });
  if (g.phase === 'guess' && g.last === id) return afterElim({ ...u, 'game/guess': { id, word: '', ok: false }, 'game/deadline': 0 }, a);
  const w = winner(S.deal.roles, N.arr(g.seats).filter(x => a[x]));
  if (w) return put({ ...u, ...finish(w) });
  if (g.phase === 'clue' && turn >= order.length) Object.assign(u, { 'game/phase': 'talk', 'game/deadline': g.cfg.talk ? N.now() + g.cfg.talk * 1000 : 0 });
  return put(u);
}
function nextRound() {
  const r = g.round + 1;
  return put({ 'game/round': r, 'game/phase': 'clue', 'game/turn': 0, 'game/order': speakOrder(alive(), S.deal.roles, g.cfg.order, r), 'game/said': null, 'game/commits': null, 'game/reveals': null, 'game/cand': null, 'game/tally': null, 'game/ballots': null, 'game/result': null, 'game/last': '', 'game/deadline': 0 });
}
const toLobby = () => put({ status: 'lobby', game: null, hb: N.now() });

/** One automatic transition per game state; retried after 5 s if the write was lost. */
async function drive() {
  if (!isDealer() || driving || gone) return;
  const k = [g.id, g.round, g.phase, g.turn, alive().length, g.said || '', Object.keys(g.left || {}).length].join('|');
  if (done.k === k && Date.now() - done.at < 5000) return;
  driving = true;
  try {
    const t = N.now(), mark = () => { done = { k, at: Date.now() }; };
    const left = Object.keys(g.left || {}).find(id => g.alive?.[id]);
    if (left) { mark(); await abandon(left); return; }
    switch (g.phase) {
      case 'deal': if (alive().every(id => g.ready?.[id])) { mark(); await put({ 'game/phase': 'clue', 'game/turn': 0 }); } break;
      case 'clue': if (g.said === `${g.round}:${g.turn}`) { mark(); await advance(); } break;
      case 'talk': if (g.deadline && t >= g.deadline) { mark(); await openVote(); } break;
      case 'vote': case 'runoff': if (alive().every(id => g.commits?.[id]) || (g.deadline && t >= g.deadline)) { mark(); await lock(); } break;
      case 'count': { const r = await count(); if (r !== false) mark(); break; }
      case 'guess':
        if (g.guess?.id === g.last && g.guess.ok === undefined) { mark(); await judge(g.guess.word); }
        else if (g.deadline && t >= g.deadline) { mark(); await judge(''); }
        break;
    }
  } finally { driving = false; }
}

/* ---------- Player actions ---------- */
async function act(f) {
  if (busy) return;
  busy = true;
  try { if ((await f()) === false) toast('Action non enregistrée, vérifie ta connexion.'); } finally { busy = false; }
}
async function cast(target) {
  const s = N.salt(), h = await N.sha(ballot(g.id, g.round, g.phase, me, target, s));
  S.vote = { gid: g.id, round: g.round, phase: g.phase, t: target, s };
  save();
  return put({ [`game/commits/${me}`]: h });
}
let revealed = { k: '', at: 0 };
function autoReveal() {
  const v = S.vote, k = g && `${g.id}:${g.round}:${g.from}`;
  if (g?.phase !== 'count' || !v || v.gid !== g.id || v.round !== g.round || v.phase !== g.from || !g.commits?.[me] || g.reveals?.[me]?.k === k) return;
  if (revealed.k === k && Date.now() - revealed.at < 3000) return;
  revealed = { k, at: Date.now() };
  put({ [`game/reveals/${me}`]: { t: v.t, s: v.s, k } });
}

/* ---------- Bits ---------- */
function avatar(name, cls = '') {
  const a = el('span', 'avatar ' + cls, name.trim().charAt(0).toUpperCase() || '?');
  a.style.setProperty('--h', hue(name));
  return a;
}
function pcard(id, o = {}) {
  const dead = !g.alive?.[id], b = el(o.onClick ? 'button' : 'div', 'pcard' + (dead ? ' dead' : '') + (o.on ? ' on' : '') + (o.off ? ' off' : ''));
  if (o.onClick) { b.type = 'button'; b.onclick = o.onClick; b.setAttribute('aria-pressed', !!o.on); }
  b.append(avatar(nameOf(id)), el('span', 'pcard-n', nameOf(id) + (id === me ? ' (toi)' : '')));
  const e = N.arr(g.elim).find(x => x.id === id), role = g.roles?.[id] || e?.role;
  if (dead) b.append(el('span', 'pcard-r ' + (role || ''), e?.why === 'left' ? 'A quitté' : role ? ROLE_NAME[role] : 'Éliminé'));
  else if (o.tag) b.append(el('span', 'pcard-r ok', o.tag));
  if (!N.fresh(room?.players?.[id]) && g.phase !== 'over') { b.classList.add('away'); b.title = 'Déconnecté'; b.append(el('span', 'dot-away', '')); }
  return b;
}
function grid(ids, f = () => ({})) {
  const w = el('div', 'pgrid');
  w.append(...ids.map(id => pcard(id, f(id))));
  return w;
}
function bigName(lead, name, sub) {
  const w = el('div', 'bigname');
  if (lead) w.append(el('p', 'lead', lead));
  w.append(el('strong', 'bn', name));
  if (sub) w.append(el('p', 'sub', sub));
  return w;
}
const waiting = t => el('p', 'wait', t);
function timer(total) {
  const w = el('div', 'timer'), ring = el('div', 'timer-ring'), t = el('span', 'timer-t');
  ring.append(t); w.append(ring);
  const k = `${g.id}:${g.round}:${g.phase}:${g.deadline}`;
  const tick = () => {
    const left = Math.max(0, Math.ceil((g.deadline - N.now()) / 1000));
    t.textContent = fmt(left);
    ring.style.setProperty('--p', total ? Math.min(1, left / total) : 0);
    w.classList.toggle('low', left <= 10);
    if (!left && ticked !== k) { ticked = k; vibe([60, 40, 60]); }
  };
  tick();
  every(tick, 250);
  return w;
}
function myCardBtn() {
  if (!sec) return el('span');
  return btn(withIcon('eye', 'Revoir mon mot'), () => modal({ title: 'Ton rôle', body: roleCard(sec.role, sec.word, sec.role !== 'agent', null, true).wrap }), 'uc-btn ghost small');
}
/* Written clues (players may be far apart): game/clues/r<round>/<uid>. */
const clueOf = (id, r = g.round) => g.clues?.['r' + r]?.[id] || '';
function cluesEl() {
  const w = el('div', 'clues'), rounds = Array.from({ length: g.round }, (_, i) => i + 1);
  if (!N.arr(g.seats).some(id => rounds.some(r => clueOf(id, r)))) return el('span');
  w.append(el('p', 'note', 'Indices écrits'));
  for (const id of N.arr(g.seats)) {
    const r = el('div', 'clue-row' + (g.alive?.[id] ? '' : ' dead')), cs = rounds.map(n => clueOf(id, n)).filter(Boolean);
    r.append(avatar(nameOf(id), 'sm'), el('span', 'clue-n', nameOf(id) + (id === me ? ' (toi)' : '')), el('span', 'clue-l', cs.length ? cs.map(c => `« ${c} »`).join('  ') : '—'));
    w.append(r);
  }
  return w;
}
function orderList(n) {
  const l = el('ol', 'order');
  N.arr(g.order).forEach((id, i) => {
    const li = el('li', i < n ? 'done' : i === n ? 'cur' : '');
    li.append(avatar(nameOf(id), 'sm'), el('span', '', nameOf(id) + (id === me ? ' (toi)' : '')));
    if (clueOf(id)) li.append(el('em', 'clue', `« ${clueOf(id)} »`));
    if (i < n) li.append(icon('check', 16));
    l.append(li);
  });
  return l;
}

/* ---------- Phases ---------- */
function vDeal(v) {
  const ready = g.ready || {}, ids = alive(), n = ids.filter(id => ready[id]).length;
  if (!sec) { v.append(waiting('Déchiffrement de ton rôle…')); return; }
  if (ready[me]) {
    v.append(el('h2', 'title', 'Rôle découvert'), el('p', 'lead', 'On attend que tout le monde ait vu le sien.'), el('p', 'progress', `${n} / ${ids.length} prêts`), grid(ids, id => ({ tag: ready[id] ? 'Prêt' : '' })), myCardBtn());
    const missing = ids.filter(id => !ready[id]);
    if (isDealer() && missing.length && missing.every(id => !N.fresh(room.players?.[id]))) v.append(btn('Commencer sans les absents', () => act(() => put({ 'game/phase': 'clue', 'game/turn': 0 })), 'uc-btn'));
    return;
  }
  const ok = btn(withIcon('check', 'J’ai vu mon rôle'), () => act(() => put({ [`game/ready/${me}`]: true })), 'uc-btn gold big');
  ok.hidden = seen !== g.id;
  const reveal = btn(withIcon('eye', 'Découvrir mon rôle'), null, 'uc-btn gold big');
  reveal.hidden = seen === g.id;
  const rc = roleCard(sec.role, sec.word, sec.role !== 'agent', () => { seen = g.id; reveal.hidden = true; later(() => { ok.hidden = false; }, 500); }, seen === g.id);
  reveal.onclick = rc.flip;
  v.append(el('p', 'lead', 'Personne d’autre ne voit cet écran.'), rc.wrap, reveal, ok, el('p', 'progress', `${n} / ${ids.length} prêts`));
}
function vClue(v) {
  const id = N.arr(g.order)[g.turn], mine = id === me, said = g.said === `${g.round}:${g.turn}`;
  v.append(el('span', 'tag', `Tour ${g.round}`));
  if (mine && !said) {
    const k = `${g.id}:${g.round}`;
    if (clueKey !== k) { clueKey = k; clueText = ''; }
    const input = el('input', 'clue-in'), err = el('p', 'uc-err center');
    input.type = 'text'; input.maxLength = 40; input.placeholder = 'Ton indice'; input.autocomplete = 'off'; input.enterKeyHint = 'send';
    input.value = clueText;
    input.oninput = () => { clueText = input.value; err.textContent = ''; };
    const done = (u = {}) => act(() => (isDealer() ? advance(u) : put({ ...u, 'game/said': `${g.round}:${g.turn}` })));
    const send = () => {
      const c = cleanWord(input.value).slice(0, 40), w = normWord(sec?.word);
      if (!c) { err.textContent = 'Écris ton indice.'; return; }
      if (w && ` ${normWord(c)} `.includes(` ${w} `)) { err.textContent = 'Ton indice ne doit pas contenir ton mot.'; return; }
      clueText = '';
      done({ [`game/clues/r${g.round}/${me}`]: c });
    };
    input.onkeydown = e => { if (e.key === 'Enter') send(); };
    const row = el('div', 'clue-send');
    row.append(input, btn('Envoyer', send, 'uc-btn gold'));
    v.append(bigName('', 'À toi de jouer !', 'Écris ton indice, sans donner ton mot.'), row, err, btn('Je l’ai dit à voix haute', () => done(), 'uc-btn ghost small'));
    later(() => input.focus(), 50);
  } else {
    v.append(bigName('Au tour de', nameOf(id), 'Écoute bien son indice.'));
    if (isDealer()) v.append(btn(withIcon('arrow', 'Joueur suivant'), () => act(advance), 'uc-btn'));
  }
  v.append(orderList(g.turn), myCardBtn());
}
function vTalk(v) {
  v.append(el('span', 'tag', `Tour ${g.round}`), el('h2', 'title', 'Discussion'), el('p', 'lead', 'Relisez les indices et débattez : qui cache un autre mot ?'));
  if (g.deadline) v.append(timer(g.cfg.talk));
  v.append(cluesEl(), grid(N.arr(g.seats)));
  if (isDealer()) v.append(btn(withIcon('vote', 'Passer au vote'), () => act(openVote), 'uc-btn gold big'), btn('Nouveau tour d’indices sans voter', () => act(nextRound), 'uc-btn ghost'));
  else v.append(waiting('L’hôte lancera le vote ou un nouveau tour d’indices.'));
  v.append(myCardBtn());
}
function vVote(v) {
  const run = g.phase === 'runoff', ids = alive(), cand = run ? N.arr(g.cand) : ids, cm = g.commits || {}, n = ids.filter(id => cm[id]).length;
  v.append(el('span', 'tag', run ? 'Second vote' : `Tour ${g.round}`), el('h2', 'title', run ? 'Égalité : on revote' : 'Vote'));
  if (run) v.append(el('p', 'lead', `Entre ${cand.map(nameOf).join(' et ')}.`));
  if (g.deadline) v.append(timer(g.cfg.vote));
  v.append(el('p', 'progress', `${n} / ${ids.length} votes reçus`));
  const key = `${g.id}:${g.round}:${g.phase}`;
  if (selKey !== key) { selKey = key; sel = null; }
  if (!g.alive?.[me]) v.append(waiting('Tu es éliminé·e : tu ne votes plus.'), grid(ids, id => ({ tag: cm[id] ? 'A voté' : '' })));
  else if (cm[me]) v.append(el('p', 'lead', 'Vote enregistré. Il restera secret jusqu’au résultat.'), grid(ids, id => ({ tag: cm[id] ? 'A voté' : '' })));
  else {
    v.append(el('p', 'lead', 'Qui veux-tu éliminer ?'), grid(ids, id => (id !== me && cand.includes(id) ? { on: sel === id, onClick: () => { sel = sel === id ? null : id; draw(true); } } : { off: true })));
    const b = btn(sel ? `Voter contre ${nameOf(sel)}` : 'Choisis un joueur', () => {
      if (!sel) return;
      const t = sel;
      confirmBox(`Voter contre ${nameOf(t)} ?`, 'Ton vote est définitif.', 'Confirmer', () => act(() => cast(t)), false);
    }, 'uc-btn danger big');
    b.disabled = !sel;
    const skip = btn('N’éliminer personne', () => confirmBox('N’éliminer personne ?', 'Si « personne » a autant de voix que le joueur le plus désigné, aucun joueur n’est éliminé. Ton vote est définitif.', 'Confirmer', () => act(() => cast(NONE)), false), 'uc-btn ghost');
    v.append(b, skip);
  }
  v.append(cluesEl());
  const missing = ids.filter(id => !cm[id]);
  if (isDealer() && missing.length && missing.every(id => !N.fresh(room.players?.[id]))) v.append(btn('Clore le vote (joueurs absents)', () => act(lock), 'uc-btn ghost'));
}
function vCount(v) {
  v.append(el('span', 'tag', `Tour ${g.round}`), el('h2', 'title', 'Dépouillement'), waiting('Ouverture des bulletins…'));
}
function vGuess(v) {
  const id = g.last;
  if (id !== me || g.guess?.id === me) {
    v.append(roleArt(MW, 96), bigName('', nameOf(id), 'était Mr White et tente de deviner le mot des Civils…'));
    if (g.deadline) v.append(timer(GUESS_S));
    return;
  }
  const input = el('input'), err = el('p', 'uc-err center');
  input.type = 'text'; input.maxLength = 30; input.placeholder = 'Le mot des Civils'; input.autocomplete = 'off'; input.autocapitalize = 'off'; input.enterKeyHint = 'done';
  input.value = guessText;
  input.oninput = () => { guessText = input.value; };
  const send = () => {
    const w = cleanWord(input.value);
    if (!w) { err.textContent = 'Écris un mot.'; return; }
    confirmBox('Valider ta réponse ?', `« ${w} » : tu n’as qu’une seule tentative.`, 'Valider', () => act(() => put({ 'game/guess': { id: me, word: w } })), false);
  };
  input.onkeydown = e => { if (e.key === 'Enter') send(); };
  v.append(roleArt(MW, 96), bigName('Démasqué !', 'Ta dernière chance', 'Devine le mot des Civils pour gagner immédiatement.'));
  if (g.deadline) v.append(timer(GUESS_S));
  v.append(input, err, btn('Valider', send, 'uc-btn gold big'), btn('Abandonner la tentative', () => confirmBox('Abandonner ?', 'Tu es éliminé sans tenter ta chance.', 'Abandonner', () => act(() => put({ 'game/guess': { id: me, word: '' } }))), 'uc-btn ghost'));
  later(() => { input.focus(); input.setSelectionRange(input.value.length, input.value.length); }, 50);
}
function tallyEl() {
  const c = g.tally || {}, ids = Object.keys(c).sort((a, b) => c[b] - c[a]), max = Math.max(1, ...Object.values(c)), w = el('div', 'tally');
  if (!ids.length) { w.append(el('p', 'note', 'Aucun vote.')); return w; }
  for (const id of ids) {
    const r = el('div', 'tally-row'), bar = el('span', 'tally-bar');
    bar.style.setProperty('--w', c[id] / max);
    r.append(el('span', 'tally-n', id === NONE ? 'Personne' : nameOf(id)), bar, el('strong', '', `${c[id]} voix`));
    w.append(r);
  }
  const bal = g.ballots || {};
  if (Object.keys(bal).length) {
    const d = el('details', 'ballots'), l = el('ul');
    d.append(el('summary', '', 'Qui a voté contre qui ?'));
    for (const [a, t] of Object.entries(bal)) l.append(el('li', '', `${nameOf(a)} → ${t === NONE ? 'personne' : nameOf(t)}`));
    d.append(l); w.append(d);
  }
  return w;
}
function vResult(v) {
  const r = g.result || {};
  v.append(el('span', 'tag', `Tour ${g.round}`));
  if (r.type === 'elim') {
    const role = N.arr(g.elim).find(x => x.id === r.id)?.role;
    v.append(bigName('', nameOf(r.id) + (r.id === me ? ' (toi)' : ''), 'est éliminé·e'));
    if (role) { const d = el('div', 'reveal ' + role); d.append(roleArt(role, 110), el('span', 'reveal-l', 'était'), el('strong', 'reveal-r', ROLE_NAME[role])); v.append(d); }
    else v.append(el('p', 'lead', 'Son rôle reste secret.'));
    if (g.guess?.id === r.id) v.append(el('div', 'verdict ko', g.guess.word ? `Raté : « ${g.guess.word} »` : 'Pas de réponse'));
  } else v.append(el('h2', 'title', 'Personne n’est éliminé'), el('p', 'lead', { skip: 'Le vote a choisi de n’éliminer personne. On repart pour un tour.', novote: 'Aucun vote exprimé. On repart pour un tour.' }[r.why] || 'Égalité persistante. On repart pour un tour.'));
  v.append(tallyEl(), isDealer() ? btn('Tour suivant', () => act(nextRound), 'uc-btn gold big') : waiting('L’hôte lance le tour suivant.'));
}
function vOver(v) {
  const camp = g.winner, roles = g.roles || {}, words = N.arr(g.words), mine = roles[me], win = mine === camp;
  if (recorded !== g.id && S.online.rec !== g.id && mine) { recorded = g.id; S.online = { ...S.online, rec: g.id }; recordGame({ mode: 'online', camp, role: mine, win, words, n: N.arr(g.seats).length }); }
  const h = el('div', 'win ' + camp);
  h.append(roleArt(camp, 120), el('span', 'win-l', 'Victoire'), el('strong', 'win-c', CAMP_NAME[camp]));
  v.append(h);
  if (mine) v.append(el('div', 'verdict ' + (win ? 'ok' : 'ko'), win ? 'Tu as gagné !' : 'Tu as perdu…'));
  if (camp === MW && g.guess?.ok) v.append(el('p', 'lead', `Mr White a trouvé le mot « ${g.guess.word} ».`));
  const w = el('div', 'words'), a = el('div', 'word civil'), b = el('div', 'word undercover');
  a.append(el('small', '', 'Mot des Civils'), el('strong', '', words[0] || '?'));
  b.append(el('small', '', 'Mot des Undercover'), el('strong', '', words[1] || '?'));
  w.append(a, b);
  const t = el('div', 'roles-table');
  for (const id of N.arr(g.seats)) {
    const r = el('div', 'rt-row' + (roles[id] === camp ? ' won' : '') + (g.alive?.[id] ? '' : ' dead'));
    r.append(avatar(nameOf(id), 'sm'), el('span', 'rt-n', nameOf(id) + (id === me ? ' (toi)' : '')), el('span', 'pcard-r ' + roles[id], ROLE_NAME[roles[id]] || '?'));
    if (roles[id] === camp) r.append(icon('trophy', 16));
    t.append(r);
  }
  const tl = el('ol', 'timeline');
  for (const e of N.arr(g.log)) {
    const li = el('li');
    li.append(el('span', 'tl-r', `Tour ${e.round}`), el('span', 'tl-n' + (e.id ? '' : ' muted'), e.id ? nameOf(e.id) + (e.why === 'left' ? ' (a quitté)' : '') : 'Personne'));
    if (e.id) li.append(el('span', 'pcard-r ' + roles[e.id], ROLE_NAME[roles[e.id]]));
    tl.append(li);
  }
  v.append(w, t, el('p', 'note', 'Éliminations'), tl, cluesEl());
  const acts = el('div', 'acts'), lead = isDealer() || (dealerGoneOver() && N.leaderOf(room) === me);
  acts.append(lead ? btn('Retour au salon', () => act(() => { S.deal = null; save(); return toLobby(); }), 'uc-btn gold big') : waiting('L’hôte peut relancer une partie depuis le salon.'));
  acts.append(btn('Quitter la room', leaveRoom, 'uc-btn ghost'));
  v.append(acts);
}
const dealerGoneOver = () => !room?.players?.[g.dealer] || !N.fresh(room.players[g.dealer]);
function vPaused(v) {
  v.append(el('div', 'hero-ic', ''), el('h2', 'title', 'L’hôte est déconnecté'), el('p', 'lead', 'Lui seul connaît les rôles : la partie reprend dès son retour.'));
  v.firstChild.append(icon('wifi', 44));
  v.append(btn('Annuler la partie', () => confirmBox('Annuler la partie ?', 'Tout le monde revient au salon.', 'Annuler la partie', () => act(toLobby)), 'uc-btn ghost'));
}

const VIEWS = { deal: vDeal, clue: vClue, talk: vTalk, vote: vVote, runoff: vVote, count: vCount, guess: vGuess, result: vResult, over: vOver };
function draw(force) {
  if (!g || !room) return;
  const ps = room.players || {}, paused = dealerGone();
  const s = [g.id, g.phase, g.round, g.turn, g.said, JSON.stringify(g.clues || {}), g.deadline, JSON.stringify(g.ready || {}), Object.keys(g.commits || {}).join(), JSON.stringify(g.alive || {}), sec?.role, paused,
    N.arr(g.seats).map(id => (N.fresh(ps[id]) ? 1 : 0)).join(''), JSON.stringify(g.result || {}), JSON.stringify(g.guess || {}), g.winner, sel].join('|');
  if (!force && s === sig) return;
  sig = s;
  stop();
  V.replaceChildren();
  V.className = 'view v-' + (paused ? 'paused' : g.phase);
  setStep(['clue', 'talk', 'vote'].includes(g.phase) ? `Tour ${g.round} · ${STEP[g.phase]}` : STEP[g.phase] || '');
  (paused ? vPaused : VIEWS[g.phase] || (x => x.append(waiting('Chargement…'))))(V);
}

/* ---------- Lifecycle ---------- */
async function readSecret() {
  const box = g?.sec?.[me];
  if (!g || secId === g.id || !box || !g.dpk) return;
  secId = g.id;
  const k = S.keys[code], s = k ? await N.unseal(k.priv, g.dpk, box) : null;
  if (s && s.gid === g.id) { sec = s; sig = ''; draw(); }
  else { sec = null; toast('Impossible de lire ton rôle sur cet appareil.'); }
}
function onRoom(r) {
  if (gone) return;
  if (!r || !r.code) { out('La room a été fermée.', true); return; }
  room = r;
  if (!r.players?.[me]) { out('Tu as quitté la room.', true); return; }
  if (r.status === 'lobby' || !r.game) { out(''); return; }
  g = r.game;
  if (!N.arr(g.seats).includes(me)) { out('Partie en cours sans toi.', true); return; }
  if (g.dealer === me && S.deal?.gid !== g.id) { toast('Partie interrompue : les rôles ne sont plus sur cet appareil.'); toLobby(); return; }
  if (secId !== g.id) { sec = null; readSecret(); }
  autoReveal();
  drive();
  draw();
}
async function leaveRoom() {
  const playing = g && g.phase !== 'over' && g.alive?.[me];
  confirmBox('Quitter la room ?', isDealer() && g.phase !== 'over' ? 'Tu es l’hôte : la partie sera annulée pour tout le monde.' : playing ? 'Tu abandonnes la partie : tu seras éliminé·e.' : 'Tu quittes la room.', 'Quitter', async () => {
    gone = true; stop();
    await Promise.race([N.leave(code), new Promise(r => setTimeout(r, 3000))]);
    S.online = { name: S.online.name || '' };
    if (S.deal?.code === code) S.deal = null;
    save();
    location.href = 'index.html';
  });
}

export async function initOnline(view, stepCb, roomCode) {
  V = view; setStep = stepCb; code = roomCode;
  N = await import('../net.js');
  V.replaceChildren(waiting('Connexion…'));
  const name = S.online.name || '';
  if (!code || !name || !(await N.init())) { out(code && name ? 'Connexion impossible.' : ''); return; }
  me = N.F.uid;
  const err = await N.join(code, name);
  if (err) { out(err, true); return; }
  S.online = { ...S.online, roomId: code };
  save();
  N.watch(code, onRoom);
  const hb = () => { if (!gone && room) N.beat(code, room); };
  hb();
  setInterval(hb, N.BEAT);
  setInterval(() => { if (g) { drive(); draw(); } }, 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) hb(); });
}
export const leaveOnline = leaveRoom;
