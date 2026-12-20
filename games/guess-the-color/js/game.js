import { askGroqClue, askGroqGuessesBatch } from './core/ai.js';

const K = 'guess-the-color';
const read = () => { try { const o = JSON.parse(localStorage.getItem(K)); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch { return {}; } };
const cache = read();
const NAME_KEY = 'mg_player_name';
const cut = v => (typeof v === 'string' ? v.trim().slice(0, 15).trim() : '');
const myName = def => { let n = ''; try { n = cut(localStorage.getItem(NAME_KEY)); } catch { } return n && n !== 'Joueur' ? n : cut(cache.name) || def; };
const ROWS = 'ABCDEFGHIJKLMNOP', W = 30, H = 16;
const $ = id => document.getElementById(id);
const cid = i => ROWS[Math.floor(i / W)] + (i % W + 1);
const HUES = [360, 240, 120, 60, 0];
const color = i => {
  const x = (i % W - (W - 1) / 2) / ((W - 1) / 2), y = (Math.floor(i / W) - (H - 1) / 2) / ((H - 1) / 2);
  const a = ((Math.atan2(x, -y) / (Math.PI / 2)) + 4) % 4, q = Math.floor(a), h = HUES[q] + (HUES[q + 1] - HUES[q]) * (a - q);
  const d = (Math.max(Math.abs(x), Math.abs(y)) + Math.min(1, Math.hypot(x, y))) / 2;
  return `hsl(${h} ${50 + d * 45}% ${90 - d * 66}%)`;
};
const points = (a, b) => { const d = Math.max(Math.abs(Math.floor(a / W) - Math.floor(b / W)), Math.abs(a % W - b % W)); return d < 3 ? 3 - d : 0; };
const el = (t, c, x) => { const e = document.createElement(t); e.className = c || ''; if (x !== undefined) e.textContent = x; return e; };

let Net, code, uid, name, room = null, sel = null, last = '', shown = 0, gone = false, ended = false, absT = 0, skipT = 0, beatN = 0, boardFitted = false;

const nm = i => room.names[i] || 'Joueur';
const num = i => room.order.indexOf(i) + 1;
const present = () => room.order.filter(i => room.players[i]);
const giver = () => room.order[room.turn % room.order.length];
const guesses = () => Object.fromEntries(Object.entries(room.guesses || {}).filter(([, g]) => g.t === room.turn));
const stage = () => (room.phase === 'guess2' ? 2 : 1);
const guessing = () => room.phase === 'guess1' || room.phase === 'guess2';
const key = () => `${K}-target-${code}-${room.turn}`;
const stored = () => { try { const v = sessionStorage.getItem(key()); return v === null ? null : +v; } catch { return null; } };
const open = (id, v = true) => $(id).classList.toggle('open', v);
const info = t => { $('info').textContent = t; };

function button(text, fn, cls = '', off = false) {
  const b = el('button', 'btn-sky ' + cls, text);
  b.type = 'button'; b.disabled = off; b.onclick = fn;
  return b;
}
function chip(i) {
  const c = el('span', 'chip');
  if (i !== null && i !== undefined) { const s = el('i'); s.style.setProperty('--c', color(i)); c.append(s, el('b', '', cid(i))); }
  return c;
}
function setTarget() {
  if (sel === null) return;
  try { sessionStorage.setItem(key(), sel); } catch { return info('Stockage indisponible.'); }
  sel = null;
  Net.patch(code, { phase: 'word1' });
}
function sendWord() {
  const w = $('word').value.trim(), n = room.phase === 'word2' ? 2 : 1;
  if (!/^[^\s\d]{1,24}$/.test(w)) return info('Un seul mot, sans chiffre.');
  Net.patch(code, { [`word${n}`]: w, phase: `guess${n}` });
}
function place() {
  if (sel === null) return;
  const v = { c: sel, s: stage(), t: room.turn };
  sel = null;
  Net.patch(code, { [`guesses/${uid}`]: v });
}
function reveal() {
  const t = stored(), scores = { ...room.scores }, gain = {};
  if (t === null) return;
  for (const [i, g] of Object.entries(guesses())) { gain[i] = points(t, g.c); scores[i] = (scores[i] || 0) + gain[i]; }
  Net.patch(code, { phase: 'reveal', target: t, gain, scores });
}
const canNext = () => Net.solo || giver() === uid || (!room.players[giver()] && Net.hostOf(room) === uid);
function next() {
  if (gone || room.status !== 'play') return;
  let t = room.turn + 1;
  const max = room.turn + room.order.length;
  while (t < max && !room.players[room.order[t % room.order.length]]) t++;
  Net.patch(code, { turn: t, phase: 'target', word1: null, word2: null, target: null, guesses: null, gain: null, show: null });
}

function render() {
  const g = giver(), mine = g === uid, G = guesses(), me = G[uid], rev = room.phase === 'reveal', p = $('panel');
  const t = rev || room.status === 'end' ? room.target ?? null : mine ? stored() : null;
  const can = !mine && guessing() && !(me?.s >= stage());
  const picking = can || (mine && room.phase === 'target');
  const focus = document.activeElement?.id === 'word', typed = $('word')?.value || '';
  $('board').classList.toggle('pick', picking);
  for (const c of $('grid').querySelectorAll('.cell')) {
    const i = +c.dataset.i, z = rev && t !== null ? points(t, i) : 0;
    c.classList.toggle('sel', picking && i === sel);
    c.classList.toggle('target', t === i);
    c.classList.toggle('z2', z === 2);
    c.classList.toggle('z1', z === 1);
    const who = Object.keys(G).filter(u => G[u].c === i && (rev || u === uid));
    c.replaceChildren(...(who.length ? [el('em', '', who.map(num).sort((a, b) => a - b).join(', '))] : []));
    c.title = [cid(i), ...who.map(nm)].join(' · ');
  }
  $('lab').textContent = `Manche ${room.turn + 1}`;
  $('tn').textContent = mine ? 'Tu es l’hôte' : `Hôte : ${nm(g)}`;
  $('pl').replaceChildren(...room.order.map(i => {
    const e = el('span', 'pc' + (i === g ? ' cur' : '') + (room.players[i] ? '' : ' off'));
    e.style.setProperty('--c', i === uid ? '#5bc8f5' : '#b8f35a');
    e.append(el('i'), el('b', '', `${num(i)}. ${nm(i)}`), el('u', '', `${room.scores[i] || 0}${guessing() && G[i]?.s >= stage() ? ' ✓' : ''}`));
    return e;
  }));
  p.replaceChildren(chip(picking ? sel ?? me?.c ?? t : mine || rev ? t : me?.c));
  for (const w of [room.word1, room.word2]) if (w) p.append(el('span', 'word', `« ${w} »`));
  if (room.phase === 'target') {
    info(mine ? 'Choisis la couleur cible, puis valide.' : `${nm(g)} choisit la cible…`);
    if (mine) p.append(button('Valider la cible', setTarget, '', sel === null));
  } else if (room.phase === 'word1' || room.phase === 'word2') {
    const n = room.phase === 'word2' ? 'second' : 'premier';
    info(mine ? `Cible ${cid(t ?? 0)} : écris ton ${n} mot.` : `${nm(g)} écrit son ${n} mot…`);
    if (mine) {
      const i = el('input', 'winput');
      i.id = 'word'; i.maxLength = 24; i.value = typed; i.autocomplete = 'off';
      i.onkeydown = e => { if (e.key === 'Enter') sendWord(); };
      p.append(i, button('Envoyer', sendWord));
      if (focus) i.focus();
    }
  } else if (guessing()) {
    info(mine ? `Cible ${cid(t ?? 0)} : les joueurs devinent…` : can ? `Devinette ${stage()} : choisis une case et valide.` : 'Placement validé. En attente des autres…');
    if (can) p.append(button('Valider', place, '', sel === null));
  } else {
    info(t === null ? '' : `Cible ${cid(t)} · blanc : 2 pts · noir : 1 pt`);
    p.append(button('Résultats', () => Net.patch(code, { show: Date.now() })));
  }
  if (!boardFitted && $('pl').children.length) {
    boardFitted = true;
    requestAnimationFrame(fitBoard);
  }
}

function ranking(round) {
  const G = guesses(), g = giver();
  const table = el('table', 'rank-table');
  const thead = el('thead'), headRow = el('tr');
  for (const label of round ? ['#', 'Joueur', 'Choix', 'Pts', 'Total'] : ['#', 'Joueur', 'Total']) {
    headRow.append(el('th', '', label));
  }
  thead.append(headRow);
  const tbody = el('tbody');
  [...room.order].sort((a, b) => (room.scores[b] || 0) - (room.scores[a] || 0)).forEach((i, n) => {
    const tr = el('tr', i === uid ? 'me' : '');
    const tdPos = el('td', 'pos');
    tdPos.append(el('span', 'pos-badge', n + 1));
    const tdWho = el('td', 'who', nm(i));
    tr.append(tdPos, tdWho);
    if (round) {
      const tdChoice = el('td', 'choice');
      if (i === g) {
        tdChoice.textContent = 'Hôte';
      } else if (G[i]) {
        const sw = el('span', 'swatch');
        sw.style.setProperty('--c', color(G[i].c));
        tdChoice.append(sw, cid(G[i].c));
      } else {
        tdChoice.textContent = '—';
      }
      const tdGain = el('td', 'gain-cell');
      if (i === g) {
        tdGain.textContent = '—';
      } else {
        tdGain.append(el('span', 'gain' + (room.gain?.[i] ? '' : ' zero'), `+${room.gain?.[i] || 0}`));
      }
      tr.append(tdChoice, tdGain);
    }
    const tdTotal = el('td', 'total');
    tdTotal.append(el('strong', '', room.scores[i] || 0));
    tr.append(tdTotal);
    tbody.append(tr);
  });
  table.append(thead, tbody);
  return table;
}

function results() {
  if (ended || room.phase !== 'reveal') return;
  $('endTitle').textContent = `Manche ${room.turn + 1} · cible ${cid(room.target)}`;
  $('endInfo').replaceChildren(ranking(true));
  $('nextBtn').hidden = false;
  $('nextBtn').disabled = !canNext();
  open('endOverlay');
}
function finish() {
  if (ended || !room) return;
  ended = true;
  clearTimeout(absT); clearTimeout(skipT);
  $('endTitle').textContent = 'Partie terminée';
  $('endInfo').replaceChildren(ranking(false));
  $('nextBtn').hidden = $('endClose').hidden = true;
  open('endOverlay');
}
function leaveTo(msg) {
  if (gone) return;
  gone = true; info(msg);
  try { sessionStorage.removeItem(K); } catch { }
  setTimeout(() => { location.href = 'index.html'; }, 1500);
}
function onRoom(d) {
  if (gone || ended) return;
  if (!d) return room ? finish() : leaveTo('La room a été fermée.');
  if (d.status === 'lobby' || !d.order) return leaveTo('');
  const names = { ...room?.names };
  for (const [i, p] of Object.entries(d.players || {})) names[i] = p.name;
  room = { ...d, names, players: d.players || {}, order: Object.values(d.order), scores: d.scores || {} };
  if (!room.players[uid]) { if (d.status !== 'end') Net.join(code, name); return; }
  const state = `${room.turn}-${room.phase}`;
  if (state !== last) {
    last = state; sel = null;
    open('endOverlay', false);
  }
  render();
  if ($('endOverlay').classList.contains('open')) results();
  else if (room.show && room.show !== shown) results();
  shown = room.show || 0;
  if (room.status === 'end') return finish();
  const here = present();
  if (here.length < 2) absT = absT || setTimeout(() => Net.patch(code, { status: 'end' }), 6000);
  else { clearTimeout(absT); absT = 0; }
  if (!room.players[giver()] && room.phase !== 'reveal') skipT = skipT || setTimeout(() => { skipT = 0; if (!room.players[giver()] && Net.hostOf(room) === uid) next(); }, 8000);
  else { clearTimeout(skipT); skipT = 0; }
  if (giver() !== uid) return;
  if (room.phase !== 'target' && room.phase !== 'reveal' && stored() === null) return Net.patch(code, { phase: 'target' });
  const G = guesses(), others = here.filter(i => i !== uid);
  if (guessing() && others.length && others.every(i => G[i]?.s >= stage())) {
    if (room.phase === 'guess1') Net.patch(code, { phase: 'word2' });
    else reveal();
  }
}

function fitBoard() {
  const board = $('board'), grid = $('grid');
  if (!board || !grid) return;
  const availW = Math.max(0, board.clientWidth - 12);
  const availH = Math.max(0, board.clientHeight - 12);
  if (!availW || !availH) return;
  const headerRowH = grid.firstElementChild ? Math.max(10, grid.firstElementChild.offsetHeight) : 10;
  const maxCellW = (availW - 14 - W) / W;
  const maxCellH = (availH - headerRowH - H) / H;
  const cell = Math.max(3, Math.floor(Math.min(maxCellW, maxCellH)));
  grid.style.width = `${14 + W * cell + W}px`;
}

function build() {
  const g = $('grid');
  g.append(el('b'), ...Array.from({ length: W }, (_, i) => el('b', '', i + 1)));
  for (let i = 0; i < W * H; i++) {
    if (i % W === 0) g.append(el('b', '', ROWS[i / W]));
    const c = el('button', 'cell');
    c.type = 'button'; c.dataset.i = i; c.dataset.id = cid(i); c.setAttribute('aria-label', cid(i));
    c.style.setProperty('--c', color(i));
    g.append(c);
  }
  g.onclick = e => { const c = e.target.closest('.cell'); if (c && room && $('board').classList.contains('pick')) { sel = +c.dataset.i; render(); } };
  window.addEventListener('resize', fitBoard);
  requestAnimationFrame(fitBoard);
}

async function quit() {
  gone = true;
  try { await Promise.race([Net.leave(code), new Promise(r => setTimeout(r, 3000))]); } catch { }
  try { sessionStorage.removeItem(K); } catch { }
  location.href = 'index.html';
}
$('backBtn').onclick = () => quit();
$('rulesTabs').onclick = e => {
  const t = [...$('rulesTabs').children], k = t.indexOf(e.target);
  if (k < 0) return;
  t.forEach((x, i) => x.classList.toggle('on', i === k));
  document.querySelectorAll('.tab').forEach((x, i) => { x.hidden = i !== k; });
};
$('rulesBtn').onclick = () => open('rulesOverlay');
$('rulesClose').onclick = () => open('rulesOverlay', false);
$('pauseBtn').onclick = () => open('pauseOverlay');
$('resumeBtn').onclick = () => open('pauseOverlay', false);
$('menuBtn').onclick = $('endQuitBtn').onclick = quit;
$('endClose').onclick = () => open('endOverlay', false);
$('nextBtn').onclick = () => { if (canNext()) next(); };

const rnd = a => a[Math.floor(Math.random() * a.length)];
const pos = i => [i % W, Math.floor(i / W)];
const zoneOf = i => {
  const h = +color(i).slice(4).split(' ')[0];
  const x = (i % W - 14.5) / 14.5, y = (Math.floor(i / W) - 7.5) / 7.5, d = (Math.max(Math.abs(x), Math.abs(y)) + Math.min(1, Math.hypot(x, y))) / 2;
  return Math.round(h / 30) % 12 + 12 * (d < .42 ? 0 : d < .72 ? 1 : 2);
};
const mean = list => list.reduce((s, i) => [s[0] + pos(i)[0] / list.length, s[1] + pos(i)[1] / list.length], [0, 0]);
const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
const nearest = (list, p) => list.reduce((b, i) => (Math.hypot(pos(i)[0] - p[0], pos(i)[1] - p[1]) < Math.hypot(pos(b)[0] - p[0], pos(b)[1] - p[1]) ? i : b));
const blur = (i, err) => {
  const j = v => Math.round(v + (Math.random() - Math.random()) * err);
  const [x, y] = pos(i);
  return Math.max(0, Math.min(H - 1, j(y))) * W + Math.max(0, Math.min(W - 1, j(x)));
};
const plain = w => w.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const NAMES = ['Alix', 'Bruno', 'Chloé', 'Dario', 'Elsa', 'Farid', 'Gaëlle', 'Hugo', 'Inès', 'Jonas', 'Lina', 'Marius', 'Nora', 'Oscar', 'Paula', 'Sacha', 'Théo', 'Zoé'];
const COLORS = { rouge: 12, orange: 13, jaune: 14, vert: 16, cyan: 18, turquoise: 18, bleu: 20, violet: 21, mauve: 22, rose: 23, bordeaux: 24, marine: 32, indigo: 33 };

function lev(a, b) {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}

async function solo(count) {
  const res = await fetch('./js/data/words.json');
  const wordData = await res.json();
  const WORDS = Array.from({ length: 36 }, (_, z) => wordData.zones?.[String(z)]?.words || []);
  const colorMap = { ...COLORS, ...(wordData.colors || {}) };
  const cells = Array.from({ length: 36 }, () => []);
  for (let i = 0; i < W * H; i++) cells[zoneOf(i)].push(i);
  const dict = new Map();
  WORDS.forEach((list, z) => list.forEach(w => {
    const k = plain(w);
    if (!dict.has(k)) dict.set(k, []);
    dict.get(k).push(z);
  }));
  const zonesFor = word => {
    const w = plain(word);
    if (w in colorMap) return [colorMap[w]];
    if (dict.has(w)) return dict.get(w);
    let best = [0], score = Infinity;
    for (const [k, zs] of dict) { const s = lev(w, k); if (s < score) { score = s; best = zs; } }
    return best;
  };
  const zoneFor = (word, nearPos = null) => {
    const zs = zonesFor(word);
    if (zs.length === 1 || !nearPos) return zs[0];
    return zs.reduce((best, z) => {
      const m = mean(cells[z]), mb = mean(cells[best]);
      return Math.hypot(m[0] - nearPos[0], m[1] - nearPos[1]) < Math.hypot(mb[0] - nearPos[0], mb[1] - nearPos[1]) ? z : best;
    });
  };
  const SOLO_KEY = `${K}/solo`;
  let savedSolo = null;
  try {
    const raw = JSON.parse(localStorage.getItem(SOLO_KEY));
    if (raw && raw.data && Array.isArray(raw.data.order) && raw.data.order.length === count) savedSolo = raw;
  } catch { }

  uid = 'me'; code = savedSolo?.code || ('solo' + Date.now());
  const names = [...NAMES].sort(() => Math.random() - .5);
  const bots = savedSolo?.bots || {}, players = savedSolo?.data?.players || { me: { name: myName('Toi') } };
  if (!savedSolo) {
    for (let i = 1; i < count; i++) {
      const id = 'bot' + i;
      bots[id] = { voc: Math.random(), err: .2 + Math.random() * 1.6, risk: Math.random(), steady: Math.random(), speed: Math.random(), memory: {}, zones: [], aim: null };
      players[id] = { name: names[i - 1] };
    }
  }
  const order = savedSolo?.data?.order || Object.keys(players);
  const used = new Set(savedSolo?.used || []), done = new Set();
  const data = savedSolo?.data || { status: 'play', order, turn: 0, phase: 'target', players, scores: Object.fromEntries(order.map(i => [i, 0])) };
  let cb, secret = Number.isInteger(savedSolo?.secret) ? savedSolo.secret : 0;

  const persistSolo = () => {
    try {
      localStorage.setItem(SOLO_KEY, JSON.stringify({ code, data, secret, bots, used: [...used] }));
    } catch { }
  };
  if (data.phase !== 'target' && data.order[data.turn % data.order.length] === uid) {
    try { sessionStorage.setItem(`${K}-target-${code}-${data.turn}`, String(secret)); } catch { }
  }

  const apply = v => {
    for (const [k, x] of Object.entries(v)) {
      const path = k.split('/');
      let o = data;
      while (path.length > 1) { const q = path.shift(); o = o[q] = o[q] || {}; }
      if (x === null) delete o[path[0]]; else o[path[0]] = x;
    }
    if (v.phase === 'word1' && data.order[data.turn % data.order.length] === uid) {
      const t = stored();
      if (t !== null) secret = t;
    }
    persistSolo();
  };
  const emit = () => { persistSolo(); cb(structuredClone(data)); think(); };
  const later = (key, bot, fn) => {
    if (done.has(key)) return;
    done.add(key);
    const state = `${data.turn}-${data.phase}`;
    setTimeout(() => { if (!gone && state === `${data.turn}-${data.phase}`) fn(); }, 250 + bot.speed * 650 + Math.random() * 250);
  };
  const clue = async (bot, wordNumber) => {
    const z = zoneOf(secret);
    const zoneLabel = wordData.zones?.[String(z)]?.label || `Zone ${z}`;
    try {
      const w = await askGroqClue({
        hsl: color(secret),
        zoneLabel,
        wordNumber,
        word1: data.word1 || '',
        usedWords: used
      });
      used.add(plain(w));
      return w;
    } catch (err) {
      console.warn('[GuessTheColor AI] Fallback indice :', err.message);
      const list = WORDS[z];
      const start = Math.floor(bot.voc * Math.max(0, list.length - 6));
      const free = l => l.filter(w => !used.has(plain(w)));
      const w = rnd(free(list.slice(start, start + 8))) || rnd(free(list)) || rnd(list);
      used.add(plain(w));
      return w;
    }
  };
  const fallbackGuess = (id, bot) => {
    const second = data.phase === 'guess2';
    const z = zoneFor(data.word1);
    let aim;
    if (!second) {
      const centre = mean(cells[z]);
      aim = bot.memory[z] && Math.random() < bot.steady ? bot.memory[z] : mix(centre, pos(rnd(cells[z])), bot.risk);
      bot.memory[z] = bot.aim = aim;
    } else {
      const z2 = zoneFor(data.word2, bot.aim);
      aim = mix(bot.aim, mean(cells[z2]), z2 === z ? .25 : .45 + .35 * bot.risk);
    }
    const pool = second ? [...cells[z], ...cells[zoneFor(data.word2, bot.aim)]] : cells[z];
    const finalIdx = blur(nearest(pool, aim), bot.err * (second ? .6 : 1));
    bot.lastIdx = finalIdx;
    net.patch(code, { [`guesses/${id}`]: { c: finalIdx, s: second ? 2 : 1, t: data.turn } });
  };

  const guessAllBots = async (botIds) => {
    const second = data.phase === 'guess2';
    const state = `${data.turn}-${data.phase}`;
    const keyBatch = `${state}-batch`;
    if (done.has(keyBatch)) return;
    done.add(keyBatch);

    let aiMap = null;
    try {
      aiMap = await askGroqGuessesBatch({
        word1: data.word1,
        word2: data.word2 || '',
        stage: second ? 2 : 1,
        colorAt: color,
        botList: botIds.map(id => ({
          id,
          bot: bots[id],
          lastCell: Number.isInteger(bots[id].lastIdx) ? cid(bots[id].lastIdx) : null
        }))
      });
    } catch (err) {
      if (!gone && state === `${data.turn}-${data.phase}`) {
        console.warn('[GuessTheColor AI] Fallback devinette :', err.message);
      }
    }

    if (gone || state !== `${data.turn}-${data.phase}`) return;

    for (const id of botIds) {
      const bot = bots[id];
      later(`${state}-${id}`, bot, () => {
        if (aiMap && Number.isInteger(aiMap[id])) {
          const finalIdx = blur(aiMap[id], bot.err * (second ? .35 : .6));
          bot.lastIdx = finalIdx;
          net.patch(code, { [`guesses/${id}`]: { c: finalIdx, s: second ? 2 : 1, t: data.turn } });
        } else {
          fallbackGuess(id, bot);
        }
      });
    }
  };

  function think() {
    const host = order[data.turn % order.length], boss = bots[host], t = data.turn, p = data.phase;
    if (boss && p === 'target') later(`${t}-${p}`, boss, () => {
      const old = boss.zones.length && Math.random() < boss.steady * .5 ? rnd(boss.zones) : null;
      secret = old === null ? Math.floor(Math.random() * W * H) : rnd(cells[old]);
      boss.zones.push(zoneOf(secret));
      net.patch(code, { phase: 'word1' });
    });
    if (boss && (p === 'word1' || p === 'word2')) later(`${t}-${p}`, boss, async () => {
      const n = p === 'word2' ? 2 : 1;
      const state = `${t}-${p}`;
      const w = await clue(boss, n);
      if (gone || state !== `${data.turn}-${data.phase}`) return;
      net.patch(code, { [`word${n}`]: w, phase: `guess${n}` });
    });
    if (p !== 'guess1' && p !== 'guess2') {
      if (!boss && p === 'word2' && data.word1) used.add(plain(data.word1));
      return;
    }
    const stageNow = p === 'guess2' ? 2 : 1;
    used.add(plain(data[`word${stageNow}`]));
    const botIds = Object.keys(bots).filter(id => id !== host);
    if (botIds.length) guessAllBots(botIds);
    const G = data.guesses || {};
    if (!boss || !order.every(i => i === host || (G[i]?.t === t && G[i].s >= stageNow))) return;
    later(`${t}-${p}-end`, boss, () => {
      if (stageNow === 1) return net.patch(code, { phase: 'word2' });
      const scores = { ...data.scores }, gain = {};
      for (const [i, g] of Object.entries(data.guesses)) { gain[i] = points(secret, g.c); scores[i] += gain[i]; }
      net.patch(code, { phase: 'reveal', target: secret, gain, scores });
    });
  }

  const net = {
    solo: true,
    patch: (c, v) => { apply(v); setTimeout(emit); },
    join: async () => null, leave: async () => { }, beat: () => { }, hostOf: () => uid,
  };
  Net = net;
  cb = onRoom;
  emit();
}

async function init() {
  build();
  const query = new URLSearchParams(location.search);
  if (query.get('mode') === 'solo') return solo(Math.max(2, Math.min(8, +query.get('n') || 4)));
  let sv = null;
  try { sv = JSON.parse(sessionStorage.getItem(K)); } catch { }
  code = new URLSearchParams(location.search).get('room') || sv?.roomId;
  if (!code) return leaveTo('');
  Net = await import('./net.js');
  if (!(await Net.init())) return leaveTo('Multijoueur indisponible hors ligne.');
  uid = Net.F.uid;
  name = myName('Joueur');
  if (await Net.join(code, name)) return leaveTo('Impossible de rejoindre.');
  Net.watch(code, onRoom);
  setInterval(() => { if (!gone && room?.players?.[uid] && beatN++ % 3 === 0) Net.beat(code, room); }, 5000);
}
init();
