const KEY = 'market-master';
const RANKED = ['100', '10000', '100000'];
const DEFAULTS = { 100: 100, 10000: 10000, 100000: 100000, training: 10000 };
const MAX = 1000000000;

const $ = id => document.getElementById(id);
const cards = [...document.querySelectorAll('.card')];
const input = $('start');

const isObject = v => !!v && typeof v === 'object' && !Array.isArray(v);
const monthId = d => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
const fresh = mode => ({ cash: DEFAULTS[mode], positions: {}, history: [] });
const validStart = v => Number.isInteger(v) && v >= 1 && v <= MAX;
const validBook = b => isObject(b) && Number.isFinite(b.cash) && b.cash >= 0 && isObject(b.positions);

let memory = null;

function save(data) {
  memory = data;
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch {}
}

function load() {
  let raw = memory;
  try { raw = JSON.parse(localStorage.getItem(KEY)); } catch {}
  const old = isObject(raw) ? raw : {};
  const books = isObject(old.books) ? old.books : {};
  const season = monthId(new Date());
  const data = { season, books: {} };
  for (const mode of Object.keys(DEFAULTS)) {
    const expired = mode !== 'training' && old.season !== season;
    data.books[mode] = !expired && validBook(books[mode]) ? books[mode] : fresh(mode);
  }
  const t = isObject(books.training) ? books.training : {};
  const untouched = isObject(t.positions) && !Object.keys(t.positions).length;
  const start = validStart(t.start) ? t.start : untouched && validStart(t.cash) ? t.cash : DEFAULTS.training;
  if (!validBook(books.training)) data.books.training.cash = start;
  data.books.training.start = start;
  for (const book of Object.values(data.books)) if (!Array.isArray(book.history)) book.history = [];
  if (Object.hasOwn(DEFAULTS, old.selected)) data.selected = old.selected;
  if (JSON.stringify(data) !== JSON.stringify(raw)) save(data);
  return data;
}

function showSelected(selected) {
  for (const card of cards) {
    const on = card.dataset.mode === selected;
    card.classList.toggle('on', on);
    const pick = card.querySelector('.pick');
    pick.setAttribute('aria-pressed', String(on));
    pick.textContent = on ? 'Choisi' : 'Choisir';
    pick.classList.toggle('btn-primary', on);
    pick.classList.toggle('btn-outline', !on);
  }
}

function select(mode) {
  const data = load();
  data.selected = mode;
  save(data);
  showSelected(mode);
}

for (const card of cards) {
  card.addEventListener('click', e => {
    if (e.target.closest('.gs-name-row')) return;
    select(card.dataset.mode);
    location.href = 'game.html';
  });
}

input.addEventListener('input', () => {
  const value = Number(input.value);
  const valid = /^\d+$/.test(input.value) && value >= 1 && value <= MAX;
  input.setAttribute('aria-invalid', String(!valid));
  if (!valid) return;
  const data = load();
  if (data.books.training.start === value) return;
  data.books.training.start = value;
  save(data);
});

input.addEventListener('blur', () => {
  input.value = load().books.training.start;
  input.removeAttribute('aria-invalid');
});

function renderBoard(mode, entries) {
  const board = document.querySelector(`.card[data-mode="${mode}"] .board`);
  const top = Object.values(isObject(entries) ? entries : {})
    .filter(e => e && typeof e.name === 'string' && Number.isFinite(e.value))
    .sort((a, b) => b.value - a.value)
    .slice(0, 10);
  if (!top.length) {
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = 'Aucune entrée';
    board.replaceChildren(li);
    return;
  }
  board.replaceChildren(...top.map(e => {
    const li = document.createElement('li');
    const name = document.createElement('span');
    const value = document.createElement('span');
    name.className = 'name';
    name.textContent = e.name;
    value.className = 'value';
    value.textContent = e.value.toLocaleString('fr-CH');
    li.append(name, value);
    return li;
  }));
}

let season = monthId(new Date());
let timer;

function tick() {
  clearTimeout(timer);
  const now = new Date();
  if (monthId(now) !== season) {
    season = monthId(now);
    load();
    for (const mode of RANKED) renderBoard(mode, null);
  }
  const end = Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1);
  const minutes = Math.ceil((end - now) / 60000);
  const d = Math.floor(minutes / 1440);
  const h = Math.floor(minutes % 1440 / 60);
  $('month').textContent = now.toLocaleDateString('fr-CH', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  $('left').textContent = `Reste ${d} j ${h} h ${minutes % 60} min`;
  timer = setTimeout(tick, 60000 - Date.now() % 60000);
}

document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });

async function readBoards(id) {
  try {
    const net = await import('../../../js/network.js');
    if (!(await net.checkRealConnection())) return;
    const cfg = await import('../../../js/config/firebase-config.js');
    if (!(await cfg.firebaseReady)) return;
    const node = cfg.getRef()(cfg.database, `leaderboards/market_master/${id}`);
    const all = await new Promise((resolve, reject) => {
      cfg.getOnValue()(node, s => resolve(s.val()), reject, { onlyOnce: true });
    });
    if (id !== season) return;
    for (const mode of RANKED) renderBoard(mode, all?.[mode]);
  } catch {}
}

const start = load();
input.value = start.books.training.start;
showSelected(start.selected);
tick();
readBoards(season);
