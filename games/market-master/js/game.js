function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function unit(n) {
  return (n % 10000) / 10000;
}
function price(id, base, tick) {
  let m = 1;
  for (let s = 0; s < 6; s++) {
    const i = Math.floor(tick / SPANS[s]);
    const t = (tick % SPANS[s]) / SPANS[s];
    const u = t * t * (3 - 2 * t);
    let left = unit(hash(id + ":" + s + ":" + i)) * 2 - 1;
    let right = unit(hash(id + ":" + s + ":" + (i + 1))) * 2 - 1;
    if (s < 2) {
      const a = node(id, s, i);
      const b = node(id, s, i + 1);
      left = left * (1 + a[1]) + (s ? 0 : a[0] / AMPS[0]);
      right = right * (1 + b[1]) + (s ? 0 : b[0] / AMPS[0]);
    }
    m += (left + (right - left) * u) * AMPS[s];
  }
  const p = base * m;
  if (p < 0.05) return 0.05;
  return Math.round(p * 10000) / 10000;
}

const KEY = 'market-master';
const DIVIDENDS = [1.96, 1.37, 5.6, 1.68, 2.94, 1.32, 4.62, 2.7, 4.16, 2.28, 2.55, 2.63];
const PAYDAYS = [3, 17, 9, 22, 6, 13, 26, 19, 11, 4, 24, 15];
const HOUSES = [
  ['voltis', 'Voltis', 140, 'Énergie', '<path fill="#7893ad" d="M12 0l11 6v12l-11 6-11-6V6z"/><path fill="#10140f" d="M5 7h4.5l2.5 8 2.5-8H19l-5 13h-4z"/><path fill="#c4a35a" d="M12 2l3.5 5h-7z"/>'],
  ['lignor', 'Lignor', 76, 'Bois', '<path fill="#9a7653" d="M2 2h3.5v20H2zM8 2h2.5v20H8z"/><path fill="#c4a35a" d="M13 2h4v20h-4z"/><path fill="#e7e1d1" d="M19.5 2H22v20h-2.5z"/>'],
  ['marevia', 'Marevia', 560, 'Naval', '<path fill="none" stroke="#e7e1d1" stroke-width="1.5" d="M12 1.5a10.5 10.5 0 1 0 0 21 10.5 10.5 0 1 0 0-21z"/><path fill="#c4a35a" d="M4 8c1 11 15 11 16 0-3 6-13 6-16 0z"/><path fill="#5f8a99" d="M7 6c1 6 9 6 10 0-3 3-7 3-10 0z"/>'],
  ['rivant', 'Rivant', 105, 'Eau', '<path fill="#6f9fa6" d="M2 3h20v3.5H2zM2 10h12v4H2z"/><path fill="#c4a35a" d="M16 10h6v4h-6z"/><path fill="#e7e1d1" d="M2 17.5h20V22H2z"/>'],
  ['anvex', 'Anvex', 245, 'Métal', '<path fill="#85898c" d="M1 6l5-5h17v17l-5 5H1z"/><path fill="#10140f" d="M3 8h13v13H3z"/><path fill="#e7e1d1" d="M5 20v-9l2-2h5l2 2v9h-3v-3H8v3zM8 12v2h3v-2z"/><path fill="#c4a35a" d="M18 8l3-3v12l-3 3z"/>'],
  ['grania', 'Grania', 66, 'Agro', '<path fill="#84975f" d="M12 1c5.5 0 9 5 9 11s-3.500 11-9 11-9-5-9-11 3.500-11 9-11z"/><path fill="#10140f" d="M12 4c6 4.500 6 11.500 0 16-6-4.500-6-11.500 0-16z"/><path fill="#c4a35a" d="M11.2 8h1.6v14h-1.6z"/>'],
  ['docklan', 'Docklan', 420, 'Fret', '<path fill="#a9684f" d="M1 5h22v14H1z"/><path fill="#10140f" d="M4 8h2.5v8H4zM8.500 8H11v8H8.500zM13 8h1.500v8H13z"/><path fill="#c4a35a" d="M16.500 8H20v8h-3.500z"/>'],
  ['glasor', 'Glasor', 180, 'Verre', '<path fill="#e7e1d1" d="M11.3 1L3 11.300h8.3z"/><path fill="#8fb3af" d="M12.700 1L21 11.300h-8.3z"/><path fill="#c4a35a" d="M12.700 23L21 12.700h-8.3z"/><path fill="#567370" d="M11.3 23L3 12.700h8.3z"/>'],
  ['mineris', 'Mineris', 320, 'Mine', '<path fill="#10140f" stroke="#c4a35a" stroke-width="1.8" d="M3 2h18v11c0 5-4 8-9 10-5-2-9-5-9-10z"/><path fill="#8f7d8c" d="M5 4h14v3H5z"/><path fill="#e7e1d1" d="M6.500 17V9l5.500 5 5.500-5v8H15v-3l-3 2.800L9 14v3z"/>'],
  ['telora', 'Telora', 120, 'Réseau', '<path fill="#8490b8" d="M2 2h20v20H2z"/><path fill="none" stroke="#10140f" stroke-width="2.4" d="M22 7a5 5 0 0 0 0 10M14 2.5a12.5 12.5 0 0 0 0 19"/><path fill="#c4a35a" d="M22 9.5a2.5 2.5 0 0 0 0 5z"/>'],
  ['refrax', 'Refrax', 150, 'Matériaux', '<path fill="#a95f48" d="M2 10c0-5 4.500-9 10-9s10 4 10 9v13H2z"/><path fill="#10140f" d="M5 9h3.500v4.500H5zM10.200 9h3.600v4.500h-3.600zM15.500 9H19v4.500h-3.500zM5 16h3.500v4.500H5zM15.500 16H19v4.500h-3.500z"/><path fill="#c4a35a" d="M10.200 16h3.600v4.500h-3.600z"/>'],
  ['merlon', 'Merlon', 210, 'Sûreté', '<path fill="#e7e1d1" d="M3 1h4v4h3V1h4v4h3V1h4v9H3z"/><path fill="#7d8064" d="M3 11.500h18V18l-9 5-9-5z"/><path fill="#c4a35a" d="M5 13l7 3.500 7-3.500v3l-7 3.500L5 16z"/>'],
].map(([id, label, base, sector, mark], i) => ({ id, label, base, sector, dividend: DIVIDENDS[i], day: PAYDAYS[i], logo: `<svg class="logo" viewBox="0 0 24 24" aria-hidden="true">${mark}</svg>` }));
const RENAMED = {
  brumaire: 'voltis', lisiere: 'lignor', 'cale-seche': 'marevia', noria: 'rivant', 'atelier-nord': 'anvex', seve: 'grania',
  'quai-neuf': 'docklan', verriere: 'glasor', 'mine-basse': 'mineris', 'relais-muet': 'telora', 'four-banal': 'refrax', vigie: 'merlon',
};
const SPANS = [180, 1080, 4320, 17280, 51840, 172800];
const AMPS = [0.008, 0.018, 0.035, 0.07, 0.11, 0.16];
const ROLES = ['Le directeur général', 'La directrice financière', 'Le directeur technique', 'La responsable des achats', 'Le directeur commercial', 'La présidente du conseil', 'Le directeur des opérations', 'La responsable de la production', 'Le directeur de la recherche', 'La responsable juridique'];
const ZONES = [
  ['au Proche-Orient', ['voltis', 'marevia', 'docklan']],
  ['en Europe de l’Est', ['grania', 'anvex', 'voltis']],
  ['en Asie du Sud-Est', ['docklan', 'marevia', 'telora']],
  ['dans le Sahel', ['mineris', 'anvex', 'rivant']],
  ['en Amérique du Sud', ['grania', 'lignor', 'mineris']],
  ['dans le Caucase', ['voltis', 'refrax', 'telora', 'glasor']],
];
const PROFILES = ['shock', 'shockback', 'shockdrift', 'drift', 'rebound', 'vol'];
const POS = ['annonce un plan favorable', 'confirme une demande en hausse', 'signe un contrat important', 'relève ses objectifs'];
const NEG = ['signale un incident', 'revoit ses attentes à la baisse', 'évoque des difficultés', 'annonce un retard'];
const NEU = ['laisse planer l’incertitude', 'reste prudent sur la suite', 'refuse de commenter la situation'];
const QUAL = { b: 'bons', m: 'corrects', x: 'mauvais' };
let EVENTS = [];
const seasons = {};
const lists = {};
const nodes = new Map();
const ss = x => x * x * (3 - 2 * x);
const de = s => (/^[AEIOUH]/.test(s) ? 'd’' : 'de ') + s;

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gen(sid) {
  if (seasons[sid]) return seasons[sid];
  const [y, mo] = sid.split('-').map(Number);
  const a = Date.UTC(y, mo - 1, 1);
  const len = Date.UTC(y, mo, 1) - a;
  const r = rng(hash('mm:' + sid));
  const out = [];
  const shape = n => {
    const p = PROFILES[Math.floor(r() * n)];
    const d = Math.round((2 + r() * 70) * 720);
    const v = (0.5 + r() * 3) * (p === 'vol' ? 2 : 1);
    return { p, d, v };
  };
  const count = 24 + Math.floor(r() * 17);
  for (let i = 0; i < count; i++) {
    const u = r();
    const g = u < 0.5 ? 'house' : u < 0.8 ? 'sector' : 'zone';
    let hs;
    let l;
    let z = '';
    if (g === 'zone') {
      const zone = ZONES[Math.floor(r() * ZONES.length)];
      hs = zone[1];
      z = zone[0];
      l = hs.map(id => HOUSES.find(h => h.id === id).sector).join(', ');
    } else {
      const H = HOUSES[Math.floor(r() * HOUSES.length)];
      hs = [H.id];
      l = g === 'house' ? H.label : H.sector;
    }
    const ro = ROLES[Math.floor(r() * ROLES.length)];
    const t = a + Math.floor(r() * len);
    const sign = r() < 0.5 ? -1 : 1;
    const mag = 0.02 + 0.06 * -Math.log(1 - r() * 0.999);
    out.push({ id: `${sid}-e${i}`, k: 'e', t, g, h: hs, l, z, ro, ...shape(6), a: sign * mag });
  }
  for (let j = 0; j < HOUSES.length; j++) {
    const H = HOUSES[j];
    const c = Math.floor(r() * 3);
    const skip = Math.floor(r() * 3);
    const qs = c === 2 ? [1, 2, 3].filter(q => q - 1 !== skip) : c === 1 ? [1 + skip] : [];
    for (const q of qs) {
      const w = r();
      const quality = w < 0.3 ? 'x' : w < 0.7 ? 'm' : 'b';
      const mag = 0.03 + 0.04 * -Math.log(1 - r() * 0.999);
      const mid = (r() - 0.5) * 0.04;
      const t = a + Math.round(len * q / 4) + Math.floor(r() * 36) * 3600000;
      out.push({ id: `${sid}-r${j}-${q}`, k: 'r', t, g: 'house', h: [H.id], l: H.label, z: '', ro: '', q: quality, ...shape(5), a: quality === 'b' ? mag : quality === 'x' ? -mag : mid });
    }
  }
  const ur = rng(hash('mmu:' + sid));
  const wts = EVENTS.map(e => e.w);
  const extra = EVENTS.length ? 4 + Math.floor(ur() * 5) : 0;
  for (let i = 0; i < extra; i++) {
    for (let k = 0; k < wts.length; k++) wts[k] += (EVENTS[k].w - wts[k]) * 0.25;
    let roll = ur() * wts.reduce((sum, w) => sum + w, 0);
    let n = 0;
    while (n < wts.length - 1 && roll >= wts[n]) {
      roll -= wts[n];
      n++;
    }
    const T = EVENTS[n];
    wts[n] /= 3;
    let hs;
    let l;
    let z = '';
    if (T.g === 'zone') {
      const zone = ZONES[Math.floor(ur() * ZONES.length)];
      hs = zone[1];
      z = zone[0];
      l = hs.map(id => HOUSES.find(h => h.id === id).sector).join(', ');
    } else {
      const H = HOUSES[Math.floor(ur() * HOUSES.length)];
      hs = [H.id];
      l = T.g === 'house' ? H.label : H.sector;
    }
    const t = a + Math.floor(ur() * len);
    const sign = T.s || (ur() < 0.5 ? -1 : 1);
    const mag = T.m[0] + ur() * (T.m[1] - T.m[0]);
    const p = T.p[Math.floor(ur() * T.p.length)];
    const d = Math.round((T.d[0] + ur() * (T.d[1] - T.d[0])) * 720);
    const v = (0.5 + ur() * 3) * (p === 'vol' ? 2 : 1);
    out.push({ id: `${sid}-u${i}-${n}`, k: 'e', t, g: T.g, h: hs, l, z, ro: T.r, p, d, v, a: sign * mag });
  }
  seasons[sid] = out.sort((p, q) => p.t - q.t);
  return seasons[sid];
}

function before(sid) {
  const [y, mo] = sid.split('-').map(Number);
  return monthId(new Date(Date.UTC(y, mo - 2, 1)));
}

function fxList(id, tau) {
  const sid = monthId(new Date(tau * 5000));
  const key = `${sid}:${id}`;
  if (!lists[key]) lists[key] = [...gen(before(sid)), ...gen(sid)].filter(e => e.h.includes(id)).map(e => ({ ...e, t0: e.t / 5000 }));
  return lists[key];
}

function fx(id, tau) {
  let b = 0;
  let v = 0;
  for (const e of fxList(id, tau)) {
    const x = (tau - e.t0) / e.d;
    if (x < 0 || x >= 2) continue;
    const k = x < 1 ? x : 1;
    const f = x <= 1 ? 1 : 1 - ss(x - 1);
    v += e.v * f;
    if (e.p === 'shock') b += e.a * f;
    else if (e.p === 'shockback') b += x < 1 ? e.a * (1 - ss(x)) : 0;
    else if (e.p === 'shockdrift') b += e.a * (0.6 + 0.8 * ss(k)) * f;
    else if (e.p === 'drift') b += e.a * ss(k) * f;
    else if (e.p === 'rebound') b += e.a * (2 * ss(k) - 1) * f;
  }
  return [b, v];
}

function node(id, s, i) {
  const key = `${id}:${s}:${i}`;
  let r = nodes.get(key);
  if (!r) {
    if (nodes.size > 20000) nodes.clear();
    r = fx(id, (i - 1) * SPANS[s]);
    nodes.set(key, r);
  }
  return r;
}

function cleanFeed(raw, start) {
  const seen = new Set();
  const out = [];
  for (const e of Array.isArray(raw) ? raw : []) {
    if (!isObject(e) || typeof e.id !== 'string' || seen.has(e.id) || !['e', 'r'].includes(e.k) || !Number.isFinite(e.t) || e.t < start) continue;
    if (!Number.isFinite(e.a) || !Number.isFinite(e.d) || typeof e.l !== 'string' || !Array.isArray(e.h) || !e.h.length || !e.h.every(id => HOUSES.some(h => h.id === id))) continue;
    seen.add(e.id);
    out.push(e);
  }
  return out.sort((p, q) => p.t - q.t);
}

let liveReady = false;
let toastTimer = null;

function showEventToast(ev) {
  if (!ev) return;
  let toast = $('eventToast');
  if (!toast) {
    toast = document.createElement('button');
    toast.id = 'eventToast';
    toast.type = 'button';
    toast.className = 'event-toast';
    toast.setAttribute('aria-live', 'polite');
    document.body.append(toast);
  }
  const p = parts(ev);
  toast.className = `event-toast${ev.p === 'vol' ? '' : ev.a > 0 ? ' rise' : ' fall'}`;
  toast.replaceChildren();
  const title = document.createElement('span');
  title.className = 'event-toast-title';
  title.textContent = '⚡ Nouvel événement';
  const body = document.createElement('span');
  body.className = 'event-toast-body';
  body.textContent = `${ev.l} · ${p.who}`;
  toast.append(title, body);

  toast.onclick = () => {
    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }
    toast.classList.remove('is-visible');
    if (!sel || sel.id !== ev.id) pick(ev);
    const target = document.querySelector('#feed [aria-current="true"]') || $('feedPanel');
    target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  requestAnimationFrame(() => toast.classList.add('is-visible'));
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove('is-visible');
    toastTimer = null;
  }, 7000);
}

function catchUp() {
  const now = Date.now();
  const have = new Set(data.feed.map(e => e.id));
  const add = gen(data.season).filter(e => e.t <= now && !have.has(e.id));
  if (!add.length) return;
  data.feed = [...data.feed, ...add].sort((p, q) => p.t - q.t);
  dirty = true;
  if (liveReady) showEventToast(add[add.length - 1]);
}

async function pushFeed() {
  if (pushing) return;
  pushing = true;
  dirty = false;
  let ok = false;
  try {
    const [n, c] = await Promise.all([import('../../../js/network.js'), import('../../../js/config/firebase-config.js')]);
    if (!(await n.checkRealConnection()) || !(await c.firebaseReady)) return;
    const set = c.getSet?.();
    if (!set) {
      ok = true;
      return;
    }
    const ref = c.getRef();
    const once = c.getOnValue();
    const season = data.season;
    const base = `game_data/market_master/feed/${season}`;
    const remote = await new Promise((resolve, reject) => once(ref(c.database, base), s => resolve(s.val() || {}), reject, { onlyOnce: true }));
    for (const e of data.feed) {
      if (e.id.startsWith(season) && !Object.hasOwn(remote, e.id)) await set(ref(c.database, `${base}/${e.id}`), e);
    }
    ok = true;
  } catch {} finally {
    pushing = false;
    if (!ok) dirty = true;
  }
}

const STARTS = { 100: 100, 10000: 10000, 100000: 100000, training: 10000 };
const TITLES = { 100: 'Livre 100', 10000: 'Livre 10 000', 100000: 'Livre 100 000', training: 'Entraînement' };
const VIEWS = { '1h': 1, '1j': 24, '7j': 168, '14j': 336 };
const POINTS = 720;

const $ = id => document.getElementById(id);
const isObject = v => !!v && typeof v === 'object' && !Array.isArray(v);
const validStart = v => Number.isInteger(v) && v >= 1 && v <= 1000000000;
const currentTick = () => Math.floor(Date.now() / 5000);
const monthId = d => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
const fixed = (digits, locale = 'fr-CH') => new Intl.NumberFormat(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits });
const money = fixed(2);
const quote = fixed(4);
const percent = fixed(1);
const comma1 = fixed(1, 'fr-FR');
const comma2 = fixed(2, 'fr-FR');
const zurich = new Intl.DateTimeFormat('fr-CH', { timeZone: 'Europe/Zurich', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const cents = v => Math.round(v * 100);
const worth = (shares, p) => Math.floor(shares * p * 100 * (1 + 1e-12));
const validCost = c => Number.isInteger(c) && c >= 0;
const basis = (h, n) => cents(n * price(h.id, h.base, currentTick()));
const rest = (cost, left, held) => Math.ceil(cost * left / held - 1e-6);

function replay(history, id) {
  let shares = 0;
  let cost = 0;
  for (const e of Array.isArray(history) ? history : []) {
    if (!isObject(e) || e.id !== id || !Number.isFinite(e.shares) || !Number.isFinite(e.amount) || !Number.isFinite(e.price)) continue;
    if (e.side === 'sell') {
      const left = shares - e.shares;
      if (left <= 0 || worth(left, e.price) < 1) {
        shares = 0;
        cost = 0;
      } else {
        cost = rest(cost, left, shares);
        shares = left;
      }
    } else {
      shares += e.shares;
      cost += cents(e.amount);
    }
  }
  return { shares, cost };
}

function gainOf(value, cost) {
  const diff = value - cost;
  const delta = cost > 0 ? Math.round(diff / cost * 1000) / 10 || 0 : null;
  return {
    cls: diff > 0 ? 'up' : diff < 0 ? 'down' : '',
    amount: `${diff > 0 ? '+' : ''}${comma2.format(diff / 100)}`,
    pct: delta === null ? '' : `${delta > 0 ? '+' : ''}${comma1.format(delta)} %`,
  };
}

let memory = null;
let mode = null;
let house = HOUSES[0];
let view = '7j';
let points = [];
let geometry = null;
let pointer = null;
let tick = currentTick();
let data;
let sel = null;
let pane = 'cours';
let dirty = true;
let pushing = false;
let fbAt = 0;
let feedKey = '';

function save() {
  memory = data;
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch {}
}

function cleanBook(raw, id) {
  const book = isObject(raw) ? raw : {};
  const positions = {};
  const costs = {};
  for (const h of HOUSES) {
    const n = book.positions?.[h.id];
    if (Number.isFinite(n) && n > 0) {
      positions[h.id] = n;
      costs[h.id] = validCost(book.costs?.[h.id]) ? book.costs[h.id] : basis(h, n);
    }
  }
  let start = STARTS[id];
  if (id === 'training') {
    const untouched = isObject(book.positions) && !Object.keys(book.positions).length;
    start = validStart(book.start) ? book.start : untouched && validStart(book.cash) ? book.cash : STARTS.training;
  }
  const ok = Number.isFinite(book.cash) && book.cash >= 0;
  const past = ok && Array.isArray(book.history) ? book.history : [];
  const now = new Date();
  const paid = {};
  for (const h of HOUSES) {
    const v = book.paid?.[h.id];
    paid[h.id] = typeof v === 'string' && /^\d{4}-\d{2}$/.test(v) ? v : now.getUTCDate() >= h.day ? monthId(now) : '';
  }
  const divs = ok && Array.isArray(book.dividends) ? book.dividends : [];
  const clean = {
    cash: ok ? cents(book.cash) / 100 : start,
    positions: ok ? positions : {},
    costs: ok ? costs : {},
    history: past.filter(e => isObject(e) && Number.isFinite(e.t) && Number.isFinite(e.amount) && Number.isFinite(e.shares) && Number.isFinite(e.price)).slice(-40),
    dividends: divs.filter(e => isObject(e) && Number.isFinite(e.t) && Number.isFinite(e.amount) && e.amount > 0 && Number.isFinite(e.shares) && HOUSES.some(h => h.id === e.id)).map(e => ({ t: e.t, id: e.id, side: 'dividend', amount: e.amount, shares: e.shares })).slice(-120),
    paid,
  };
  return id === 'training' ? { start, ...clean } : clean;
}

function migrate(raw) {
  if (!isObject(raw?.books)) return;
  for (const book of Object.values(raw.books)) {
    if (!isObject(book)) continue;
    if (isObject(book.positions)) {
      for (const [before, after] of Object.entries(RENAMED)) {
        if (!Object.hasOwn(book.positions, before)) continue;
        if (!Object.hasOwn(book.positions, after)) book.positions[after] = book.positions[before];
        delete book.positions[before];
      }
    }
    if (Array.isArray(book.history)) {
      for (const entry of book.history) {
        if (isObject(entry) && Object.hasOwn(RENAMED, entry.id)) entry.id = RENAMED[entry.id];
      }
    }
    if (isObject(book.positions)) {
      const costs = isObject(book.costs) ? book.costs : {};
      for (const h of HOUSES) {
        const n = book.positions[h.id];
        if (!Number.isFinite(n) || n <= 0 || validCost(costs[h.id])) continue;
        const r = replay(book.history, h.id);
        costs[h.id] = Math.abs(r.shares - n) <= 1e-9 * Math.max(1, n) ? r.cost : basis(h, n);
      }
      book.costs = costs;
    }
  }
}

function payDividends() {
  const now = new Date();
  const month = monthId(now);
  for (const id of Object.keys(STARTS)) {
    const book = data.books[id];
    for (const h of HOUSES) {
      if (now.getUTCDate() < h.day || book.paid[h.id] >= month) continue;
      book.paid[h.id] = month;
      const shares = book.positions[h.id] || 0;
      if (!shares) continue;
      const at = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), h.day);
      const amount = cents(shares * h.dividend);
      if (amount < 1) continue;
      book.cash = (cents(book.cash) + amount) / 100;
      book.dividends = [...book.dividends, { t: at, id: h.id, side: 'dividend', amount: amount / 100, shares }].slice(-120);
    }
  }
}

function sync() {
  let raw = memory;
  let stored = JSON.stringify(memory);
  try {
    stored = localStorage.getItem(KEY);
    raw = JSON.parse(stored);
  } catch {}
  migrate(raw);
  const old = isObject(raw) ? raw : {};
  const season = monthId(new Date());
  const selected = Object.hasOwn(STARTS, old.selected) ? old.selected : '10000';
  mode = mode || selected;
  const first = Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1);
  data = { season, selected, books: {}, feed: cleanFeed(old.feed, first) };
  for (const id of Object.keys(STARTS)) {
    const expired = id !== 'training' && old.season !== season;
    data.books[id] = cleanBook(expired ? null : old.books?.[id], id);
  }
  if (typeof old.season === 'string' && old.season !== season && mode !== 'training') $('notice').hidden = false;
  payDividends();
  catchUp();
  if (JSON.stringify(data) !== stored) save();
}

const items = HOUSES.map(h => {
  const li = document.createElement('li');
  const button = document.createElement('button');
  button.type = 'button';
  const cells = ['name', 'quote', 'change', 'value'].map(c => {
    const span = document.createElement('span');
    span.className = c;
    button.append(span);
    return span;
  });
  const gainEl = document.createElement('span');
  cells[0].innerHTML = h.logo;
  cells[0].append(h.label);
  button.onclick = () => {
    house = h;
    sel = null;
    $('message').textContent = '';
    $('amount').value = '';
    render();
    renderHistory();
    renderFeed();
    if (pane === 'news') renderNews();
    if (matchMedia('(max-width: 799px)').matches) $('detail').scrollIntoView();
  };
  li.append(button);
  $('list').append(li);
  return { h, button, cells, gainEl };
});

const ident = document.createElement('div');
const titles = document.createElement('div');
const mark = document.createElement('span');
const sector = document.createElement('p');
ident.className = 'ident';
mark.className = 'mark-slot';
sector.className = 'sector';
$('house').before(ident);
titles.append($('house'), sector);
ident.append(mark, titles);

function showChange(el, now, from, format) {
  const delta = Math.round((now / from - 1) * 1000) / 10 || 0;
  el.textContent = `${delta > 0 ? '+' : ''}${format.format(delta)} %`;
  el.classList.toggle('up', delta > 0);
  el.classList.toggle('down', delta < 0);
}

function zurichParts(t) {
  return Object.fromEntries(zurich.formatToParts(new Date(t * 5000)).map(part => [part.type, part.value]));
}

function svgNode(tag, attributes, text) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attributes)) el.setAttribute(key, value);
  if (text) el.textContent = text;
  $('plot').append(el);
  return el;
}

function drawHouse() {
  const step = VIEWS[view];
  points = Array.from({ length: POINTS }, (_, k) => {
    const t = tick - (POINTS - 1 - k) * step;
    return { t, p: price(house.id, house.base, t) };
  });
  showChange($('change'), points[POINTS - 1].p, points[0].p, comma1);
  paint();
}

function paint() {
  const svg = $('plot');
  const width = svg.getBoundingClientRect().width;
  if (!width || !points.length) return;
  const height = 260;
  const top = 10;
  const bottom = height - 24;
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.replaceChildren();

  const prices = points.map(q => q.p);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const margin = max > min ? (max - min) * 0.08 : max * 0.01;
  const low = min - margin;
  const high = max + margin;
  const levels = [0, 1, 2, 3].map(n => high - (high - low) * n / 3);
  let digits = 2;
  while (digits < 8 && new Set(levels.map(v => fixed(digits, 'fr-FR').format(v))).size < 4) digits++;

  const y = p => top + (high - p) / (high - low) * (bottom - top);
  const labels = levels.map(v => svgNode('text', { y: y(v) + 4, 'text-anchor': 'end' }, fixed(digits, 'fr-FR').format(v)));
  const left = Math.ceil(Math.max(...labels.map(el => el.getComputedTextLength()))) + 14;
  for (const el of labels) el.setAttribute('x', left - 8);
  const span = width - left - 18;
  const x = k => left + k / (POINTS - 1) * span;

  if (sel && sel.h.includes(house.id)) {
    const t0 = sel.t / 5000;
    const k0 = Math.max(0, (t0 - points[0].t) / VIEWS[view]);
    const k1 = Math.min(POINTS - 1, (t0 + sel.d - points[0].t) / VIEWS[view]);
    if (k1 > k0) svgNode('rect', { class: `band${sel.p === 'vol' ? '' : sel.a > 0 ? ' rise' : ' fall'}`, x: x(k0), y: top, width: Math.max(2, x(k1) - x(k0)), height: bottom - top });
  }
  const path = points.map((q, k) => `${x(k)},${y(q.p)}`).join(' L');
  svgNode('path', { class: 'area', d: `M${x(0)},${bottom} L${path} L${x(POINTS - 1)},${bottom} Z` });
  svgNode('path', { class: 'curve', d: `M${path}` });

  const info = points.map(q => zurichParts(q.t));
  const key = d => view === '1h' ? `${d.hour}:${Math.floor(d.minute / 10)}` : view === '1j' ? `${d.day}-${Math.floor(d.hour / 4)}` : `${d.day}.${d.month}`;
  let marks = info.map((_, k) => k).filter(k => k > 0 && key(info[k]) !== key(info[k - 1]));
  if (view === '14j') marks = marks.filter((_, n) => (marks.length - 1 - n) % 2 === 0);
  for (const k of marks) {
    const d = info[k];
    svgNode('text', { x: x(k), y: height - 6, 'text-anchor': 'middle' }, view === '1h' ? `${d.hour}:${d.minute}` : view === '1j' ? `${d.hour} h` : `${d.day}.${d.month}`);
  }

  for (const order of data.books[mode].history) {
    if (order.id !== house.id) continue;
    const at = (order.t / 5000 - points[0].t) / VIEWS[view];
    if (at < 0) continue;
    const k = Math.min(at, POINTS - 1);
    const a = points[Math.floor(k)].p;
    const b = points[Math.ceil(k)].p;
    svgNode('circle', { class: `mark ${order.side === 'sell' ? 'sell' : 'buy'}`, r: 5, cx: x(k), cy: y(a + (b - a) * (k % 1)) });
  }

  const guide = svgNode('line', { class: 'guide', y1: top, y2: bottom, visibility: 'hidden' });
  const dot = svgNode('circle', { class: 'dot', r: 4, visibility: 'hidden' });
  geometry = { width, height, left, span, x, y, guide, dot };
  hover();
}

function hover() {
  if (!geometry) return;
  const tip = $('tip');
  const { width, height, left, span, x, y, guide, dot } = geometry;
  const visibility = pointer === null ? 'hidden' : 'visible';
  guide.setAttribute('visibility', visibility);
  dot.setAttribute('visibility', visibility);
  tip.hidden = pointer === null;
  if (pointer === null) return;
  const k = Math.max(0, Math.min(POINTS - 1, Math.round((pointer - left) / span * (POINTS - 1))));
  const point = points[k];
  const cx = x(k);
  const cy = y(point.p);
  guide.setAttribute('x1', cx);
  guide.setAttribute('x2', cx);
  dot.setAttribute('cx', cx);
  dot.setAttribute('cy', cy);
  const d = zurichParts(point.t);
  const change = document.createElement('span');
  showChange(change, point.p, points[0].p, comma1);
  tip.textContent = `${comma2.format(point.p)} · ${change.textContent} · ${d.day}.${d.month}.${d.year} ${d.hour}:${d.minute}`;
  const above = cy - tip.offsetHeight - 10;
  const below = Math.min(cy + 10, height - tip.offsetHeight);
  tip.style.left = `${Math.max(0, Math.min(width - tip.offsetWidth, cx - tip.offsetWidth / 2))}px`;
  tip.style.top = `${above >= 0 ? above : below}px`;
}

function render() {
  const book = data.books[mode];
  let total = cents(book.cash);
  for (const { h, button, cells, gainEl } of items) {
    const p = price(h.id, h.base, tick);
    const shares = book.positions[h.id] || 0;
    const value = worth(shares, p);
    total += value;
    cells[1].textContent = money.format(p);
    showChange(cells[2], p, price(h.id, h.base, tick - 17280), percent);
    const g = shares ? gainOf(value, book.costs[h.id] || 0) : null;
    cells[3].textContent = shares ? `En portefeuille : ${money.format(value / 100)}` : '';
    if (g?.pct) {
      gainEl.className = `gain ${g.cls}`;
      gainEl.textContent = g.pct;
      cells[3].append(gainEl);
    }
    if (h === house) showGain(g);
    if (h === house) $('held').textContent = shares ? `Tu détiens ${quote.format(shares)} parts · ${money.format(value / 100)}` : 'Tu n’en détiens pas.';
    button.setAttribute('aria-current', String(h === house));
  }
  if ($('dividends').open) showDividend(book);
  $('hudLabel').textContent = TITLES[mode];
  $('cash').textContent = money.format(book.cash);
  $('hudValue').textContent = money.format(total / 100);
  $('invested').textContent = money.format((total - cents(book.cash)) / 100);
  if ($('house').textContent !== house.label) {
    $('house').textContent = house.label;
    mark.innerHTML = house.logo;
    sector.textContent = `Secteur : ${house.sector}`;
  }
  $('price').textContent = money.format(price(house.id, house.base, tick));
  drawHouse();
}

function showDividend(book) {
  const now = new Date();
  const later = book.paid[house.id] >= monthId(now) ? 1 : 0;
  const at = Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + later, house.day);
  const shares = book.positions[house.id] || 0;
  const date = t => new Date(t).toLocaleDateString('fr-CH', { timeZone: 'UTC' });
  const last = book.dividends.filter(e => e.id === house.id).pop();
  $('divTitle').textContent = `Dividendes · ${house.label}`;
  $('divValue').textContent = `${money.format(house.dividend)} par part`;
  $('divDay').textContent = `Versé le ${house.day} de chaque mois, à 00:00 UTC`;
  $('divNext').textContent = date(at);
  $('divGain').textContent = shares ? `${money.format(cents(shares * house.dividend) / 100)} pour tes ${quote.format(shares)} parts` : 'Tu ne détiens aucune part.';
  $('divLast').textContent = last ? `${date(last.t)} · ${money.format(last.amount)} pour ${quote.format(last.shares)} parts` : 'Aucun dividende reçu.';
}

function showGain(g) {
  const el = $('gain');
  el.hidden = !g;
  if (!g) return;
  const span = document.createElement('span');
  span.className = g.cls;
  span.textContent = g.pct ? `${g.amount} · ${g.pct}` : g.amount;
  el.replaceChildren('Sur tes achats ', span);
}

function renderHistory() {
  const book = data.books[mode];
  const results = data.feed.filter(e => e.k === 'r' && e.h[0] === house.id).map(e => ({ t: e.t, side: 'result', q: e.q }));
  const entries = [...[...book.history, ...book.dividends].filter(e => e.id === house.id), ...results].sort((a, b) => b.t - a.t);
  $('history').replaceChildren(...entries.map(e => {
    const li = document.createElement('li');
    li.textContent = e.side === 'result'
      ? `${new Date(e.t).toLocaleString('fr-CH')} · Résultats trimestriels ${house.label} : ${QUAL[e.q]}`
      : e.side === 'dividend'
      ? `${new Date(e.t).toLocaleString('fr-CH')} · Dividende ${house.label} ${money.format(e.amount)}`
      : `${new Date(e.t).toLocaleString('fr-CH')} · ${e.side === 'sell' ? 'Vente' : 'Achat'} ${money.format(e.amount)} · ${quote.format(e.shares)} parts à ${money.format(e.price)}`;
    return li;
  }));
  if (!entries.length) {
    const li = document.createElement('li');
    li.textContent = 'Aucun ordre pour cette maison.';
    $('history').append(li);
  }
}

function parts(e) {
  const u = /-u\d+-(\d+)$/.exec(e.id);
  if (u && EVENTS[u[1]]) return { who: e.ro, text: EVENTS[u[1]].x.replace(/de \[maison\]/g, de(e.l)).replace('[maison]', e.l).replace('[secteur]', e.l).replace('[zone]', e.z) };
  if (e.k === 'r') return { who: 'Résultats trimestriels', text: `${de(e.l)} : ${QUAL[e.q]}.` };
  const list = e.p === 'vol' ? NEU : e.a > 0 ? POS : NEG;
  const phrase = list[hash(e.id) % list.length];
  const who = e.g === 'house' ? de(e.l) : e.g === 'sector' ? `d’un acteur du secteur ${e.l}` : `d’un acteur exposé aux tensions armées ${e.z}`;
  return { who: e.ro, text: `${who} ${phrase}.` };
}

function news(e, soon) {
  const li = document.createElement('li');
  const box = document.createElement(soon ? 'div' : 'button');
  const when = document.createElement('span');
  const body = document.createElement('span');
  const who = document.createElement('strong');
  const p = parts(e);
  const date = new Date(e.t).toLocaleString('fr-CH');
  box.className = `news-item${soon ? ' soon' : e.p === 'vol' ? '' : e.a > 0 ? ' rise' : ' fall'}`;
  when.className = 'nd';
  when.textContent = soon ? `${date} · trimestre ${e.id.split('-').pop()} simulé · ${e.l}` : `${date} · ${e.l}`;
  who.textContent = p.who;
  body.append(who, soon ? ` ${de(e.l)} : annonce prévue. Statut : à venir.` : ` ${p.text}`);
  if (!soon) {
    box.type = 'button';
    box.onclick = () => pick(e);
    box.setAttribute('aria-current', String(!!sel && sel.id === e.id));
  }
  box.append(when, body);
  li.append(box);
  return li;
}

function note(text) {
  const li = document.createElement('li');
  li.className = 'note';
  li.textContent = text;
  return li;
}

function renderNews() {
  const now = Date.now();
  const soon = gen(data.season).filter(e => e.k === 'r' && e.t > now && e.h.includes(house.id)).sort((a, b) => a.t - b.t);
  const past = data.feed.filter(e => e.h.includes(house.id)).sort((a, b) => b.t - a.t);
  const rows = soon.length ? soon.map(e => news(e, true)) : [note('Aucune annonce de résultats prévue cette saison.')];
  rows.push(...past.map(e => news(e, false)));
  if (!past.length) rows.push(note('Aucun événement publié pour cette maison.'));
  $('news').replaceChildren(...rows);
}

function renderFeed() {
  const key = `${data.season}:${data.feed.length}:${data.feed.at(-1)?.id}:${sel ? sel.id : ''}`;
  if (key === feedKey) return;
  feedKey = key;
  const rows = [...data.feed].sort((a, b) => b.t - a.t).map(e => news(e, false));
  $('feed').replaceChildren(...(rows.length ? rows : [note('Aucune actualité.')]));
}

function showPane() {
  for (const b of document.querySelectorAll('[data-pane]')) b.setAttribute('aria-pressed', String(b.dataset.pane === pane));
  $('paneCours').hidden = pane !== 'cours';
  $('paneNews').hidden = pane !== 'news';
  if (pane === 'news') renderNews();
  else drawHouse();
}

function pick(e) {
  sel = sel && sel.id === e.id ? null : e;
  if (sel) {
    if (!sel.h.includes(house.id)) house = HOUSES.find(h => h.id === sel.h[0]);
    const age = tick - sel.t / 5000;
    view = Object.keys(VIEWS).find(v => (POINTS - 1) * VIEWS[v] >= age) || '14j';
    for (const b of document.querySelectorAll('[data-view]')) b.setAttribute('aria-pressed', String(b.dataset.view === view));
    pane = 'cours';
  }
  showPane();
  render();
  renderHistory();
  renderFeed();
  if (pane === 'news') renderNews();
}

function order(side, input) {
  sync();
  tick = currentTick();
  const book = data.books[mode];
  const text = input.value.trim().replace(',', '.');
  const amount = Number(text);
  const p = price(house.id, house.base, tick);
  const held = book.positions[house.id] || 0;
  let error = '';
  if (!/^\d+(\.\d{1,2})?$/.test(text) || !Number.isFinite(amount) || amount <= 0) error = 'Montant invalide.';
  else if (side === 'buy' && cents(amount) > cents(book.cash)) error = 'Pas assez de cash.';
  else if (side === 'sell' && cents(amount) > worth(held, p)) error = 'Pas assez de titres.';
  $('message').textContent = error;
  if (!error) {
    const shares = amount / p;
    const sign = side === 'buy' ? 1 : -1;
    const left = held + sign * shares;
    const cost = book.costs[house.id] || 0;
    book.cash = (cents(book.cash) - sign * cents(amount)) / 100;
    if (side === 'sell' && worth(left, p) < 1) {
      delete book.positions[house.id];
      delete book.costs[house.id];
    } else {
      book.positions[house.id] = left;
      book.costs[house.id] = side === 'buy' ? cost + cents(amount) : rest(cost, left, held);
    }
    book.history = [...book.history, { t: Date.now(), id: house.id, side, amount, shares, price: p }].slice(-40);
    save();
    input.value = '';
    renderHistory();
  }
  render();
}

function seasonLine() {
  const now = new Date();
  const end = Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1);
  const minutes = Math.ceil((end - now) / 60000);
  $('month').textContent = `Saison ${now.toLocaleDateString('fr-CH', { month: 'long', timeZone: 'UTC' })}`;
  $('season').textContent = `${Math.floor(minutes / 1440)} j ${Math.floor(minutes % 1440 / 60)} h ${minutes % 60} min`;
}

for (const button of document.querySelectorAll('[data-side]')) button.onclick = () => order(button.dataset.side, $('amount'));

const FB_GAME = 'market_master';
const TOP = 10;
const NAME_MAX = 50;
const wait = (ms, v) => new Promise(resolve => setTimeout(() => resolve(v), ms));
const validValue = v => Number.isFinite(v) && v > 0 && v <= 1e13;

let fb = null;
let net = null;
let ready = null;
let shown = '10000';
let stamp = 0;
let pid = '';
let rank = { rows: [], me: null, text: '' };

function playerId() {
  if (pid) return pid;
  try { pid = localStorage.getItem('market-master-pid') || ''; } catch {}
  if (!/^[a-z0-9]{6,32}$/.test(pid)) {
    pid = Array.from(crypto.getRandomValues(new Uint32Array(3)), n => n.toString(36)).join('').slice(0, 24);
    try { localStorage.setItem('market-master-pid', pid); } catch {}
  }
  return pid;
}

function playerName() {
  try { return (localStorage.getItem('mg_player_name') || '').trim().slice(0, NAME_MAX); } catch { return ''; }
}

function parseRow(raw) {
  const row = { value: null, name: null, id: null };
  if (!isObject(raw)) return row;
  if (validValue(raw.value)) row.value = raw.value;
  if (typeof raw.name === 'string') row.name = raw.name.slice(0, NAME_MAX);
  if (typeof raw.id === 'string') row.id = raw.id.slice(0, 32);
  return row;
}

async function initRecords() {
  try { [fb, net] = await Promise.all([import('../../../js/firebaseWrk.js'), import('../../../js/network.js')]); }
  catch { fb = net = null; }
}

async function isOnline() {
  try { return net ? !!(await Promise.resolve(net.checkRealConnection())) : false; } catch { return false; }
}

async function loadTop(comp) {
  if (!fb) return { ok: false, rows: [] };
  let fails = 0;
  const rows = await Promise.all(Array.from({ length: TOP }, async (_, i) => {
    try { return parseRow(await fb.getFirebaseRecordData(FB_GAME, `${comp}_rank_${i + 1}`)); }
    catch { fails++; return parseRow(null); }
  }));
  return { ok: fails < TOP, rows };
}

const rankFor = (rows, value, id) => rows.filter(r => r.value !== null && r.id !== id && r.value >= value).length + 1;

async function submitTop(comp, value, name, id, cur) {
  if (!fb || !validValue(value)) return { written: false, rank: 0 };
  const list = cur.filter(r => r.value !== null && r.id !== id);
  const entry = { value, name, id, timestamp: Date.now() };
  list.push(entry);
  list.sort((a, b) => b.value - a.value);
  list.length = Math.min(list.length, TOP);
  const place = list.indexOf(entry) + 1;
  if (!place) return { written: false, rank: TOP + 1 };
  try {
    for (let i = 0; i < TOP; i++) {
      const n = list[i];
      const o = cur[i];
      if (!n || (n.value === o.value && (n.name ?? '') === (o.name ?? '') && n.id === o.id)) continue;
      const ok = (await fb.setFirebaseLeaderboard(FB_GAME, `${comp}_rank_${i + 1}`, { value: n.value, name: n.name ?? '', id: n.id ?? '', timestamp: n.timestamp || Date.now() })) === true;
      if (!ok) return { written: false, rank: place };
    }
  } catch { return { written: false, rank: place }; }
  return { written: true, rank: place, list };
}

function bookTotal(id) {
  const book = data.books[id];
  let total = cents(book.cash);
  for (const h of HOUSES) total += worth(book.positions[h.id] || 0, price(h.id, h.base, tick));
  return total / 100;
}

function rankItem(position, name, value, mine) {
  const li = document.createElement('li');
  li.className = mine ? 'me' : '';
  const place = typeof position === 'number' ? ['🥇', '🥈', '🥉'][position - 1] || String(position) : position;
  for (const text of [place, name || '-', money.format(value)]) {
    const span = document.createElement('span');
    span.textContent = text;
    li.append(span);
  }
  return li;
}

function sepItem() {
  const li = document.createElement('li');
  li.className = 'sep';
  li.setAttribute('aria-hidden', 'true');
  return li;
}

function paintRank() {
  for (const b of document.querySelectorAll('[data-board]')) b.setAttribute('aria-pressed', String(b.dataset.board === shown));
  const id = playerId();
  const top = rank.rows.filter(e => e.value !== null).sort((a, b) => b.value - a.value).slice(0, TOP);
  const items = top.map((e, i) => rankItem(i + 1, e.name, e.value, e.id === id));
  if (rank.me) items.push(sepItem(), rankItem(rank.me.place, rank.me.name, rank.me.value, true));
  $('rankList').replaceChildren(...items);
  $('rankStatus').textContent = rank.text || (top.length ? '' : 'Aucune entrée');
}

async function loadRank(id) {
  const token = ++stamp;
  const comp = `${data.season}_${id}`;
  const stale = () => token !== stamp || !$('rank').open;
  rank = { rows: [], me: null, text: 'Chargement…' };
  paintRank();
  ready = ready || initRecords();
  await ready;
  if (!(await Promise.race([isOnline(), wait(2500, false)]))) {
    if (!stale()) {
      rank.text = 'Classement indisponible.';
      paintRank();
    }
    return;
  }
  const top = await Promise.race([loadTop(comp), wait(5000, null)]);
  if (stale()) return;
  if (!top || !top.ok) {
    rank.text = 'Classement indisponible.';
    paintRank();
    return;
  }
  rank = { rows: top.rows, me: null, text: '' };
  const book = data.books[id];
  if (book && (book.history.length || Object.keys(book.positions).length)) {
    const own = playerId();
    const name = playerName();
    const value = bookTotal(id);
    const place = rankFor(top.rows, value, own);
    const sent = place <= TOP ? await Promise.race([submitTop(comp, value, name, own, top.rows), wait(8000, null)]) : null;
    if (stale()) return;
    if (sent && sent.written) rank.rows = sent.list;
    else rank.me = { place: place <= TOP ? place : `${TOP + 1}+`, name, value };
  }
  paintRank();
}

$('rankBtn').onclick = () => {
  shown = mode === 'training' ? '10000' : mode;
  $('rank').showModal();
  loadRank(shown);
};
for (const button of document.querySelectorAll('[data-board]')) {
  button.onclick = () => {
    shown = button.dataset.board;
    loadRank(shown);
  };
}
const XP_KEY = 'market-master-xp';
const BOOKS = ['100', '10000', '100000'];
const REWARDS = [200, 100, 50];
const REST_XP = 15;
let noted = '';
let awarding = false;

const played = book => book.history.length > 0 || Object.keys(book.positions).length > 0;

function xpRead() {
  try {
    const raw = JSON.parse(localStorage.getItem(XP_KEY));
    return isObject(raw) ? raw : {};
  } catch { return {}; }
}

function xpWrite(map) {
  try {
    localStorage.setItem(XP_KEY, JSON.stringify(map));
    return true;
  } catch { return false; }
}

function noteSeason() {
  if (noted === data.season || !BOOKS.some(id => played(data.books[id]))) return;
  const map = xpRead();
  if (!Object.hasOwn(map, data.season)) {
    map[data.season] = null;
    if (!xpWrite(map)) return;
  }
  noted = data.season;
}

async function grant(amount) {
  try {
    const xp = await import('../../../js/utils/xpSystem.js');
    const before = xp.getTotalXP();
    xp.addXP(amount);
    return xp.getTotalXP() >= before + amount;
  } catch { return false; }
}

function showXp(amount) {
  $('xpLine').textContent = `+${amount} XP`;
  $('xpLine').hidden = false;
}

async function awardSeasons() {
  if (awarding) return;
  awarding = true;
  try {
    const due = Object.entries(xpRead()).filter(([s, v]) => /^\d{4}-\d{2}$/.test(s) && v === null && s < monthId(new Date())).map(([s]) => s).sort();
    if (!due.length) return;
    ready = ready || initRecords();
    await ready;
    if (!(await Promise.race([isOnline(), wait(2500, false)]))) return;
    const own = playerId();
    for (const season of due) {
      let best = 0;
      for (const id of BOOKS) {
        const top = await Promise.race([loadTop(`${season}_${id}`), wait(5000, null)]);
        if (!top || !top.ok) return;
        const at = top.rows.filter(r => r.value !== null).sort((a, b) => b.value - a.value).findIndex(r => r.id === own);
        if (at >= 0) best = Math.max(best, REWARDS[at] || REST_XP);
      }
      if (season >= monthId(new Date()) || xpRead()[season] !== null) continue;
      if (best > 0 && !(await grant(best))) return;
      const map = xpRead();
      map[season] = best;
      if (!xpWrite(map)) return;
      if (best > 0) showXp(best);
    }
  } catch {} finally { awarding = false; }
}

$('rulesBtn').onclick = () => $('rules').showModal();
$('divBtn').onclick = () => {
  showDividend(data.books[mode]);
  $('dividends').showModal();
};
for (const button of document.querySelectorAll('[data-close]')) button.onclick = () => button.closest('dialog').close();

for (const button of document.querySelectorAll('[data-view]')) {
  button.onclick = () => {
    view = button.dataset.view;
    for (const b of document.querySelectorAll('[data-view]')) b.setAttribute('aria-pressed', String(b === button));
    drawHouse();
  };
}
const move = e => {
  pointer = e.clientX - $('plot').getBoundingClientRect().left;
  hover();
};
const leave = () => {
  pointer = null;
  hover();
};
$('plot').addEventListener('pointerdown', move);
$('plot').addEventListener('pointermove', move);
$('plot').addEventListener('pointerleave', leave);
$('plot').addEventListener('pointercancel', leave);
new ResizeObserver(paint).observe($('chart'));
new ResizeObserver(() => $('feedPanel').style.setProperty('--cols', `${document.querySelector('.columns').offsetHeight}px`)).observe(document.querySelector('.columns'));
for (const b of document.querySelectorAll('[data-pane]')) {
  b.onclick = () => {
    pane = b.dataset.pane;
    showPane();
  };
}
$('reset').onclick = () => $('confirm').showModal();
$('cancel').onclick = () => $('confirm').close();
$('ok').onclick = () => {
  sync();
  const { start, paid } = data.books.training;
  data.books.training = { start, cash: start, positions: {}, costs: {}, history: [], dividends: [], paid };
  save();
  $('confirm').close();
  $('message').textContent = '';
  render();
  renderHistory();
};

function start() {
  sync();
  liveReady = true;
  $('reset').hidden = mode !== 'training';
  seasonLine();
  render();
  renderHistory();
  showPane();
  renderFeed();
  noteSeason();
  awardSeasons();

  let minute = Math.floor(Date.now() / 60000);
  setInterval(() => {
    const nextMinute = Math.floor(Date.now() / 60000);
    if (nextMinute !== minute) {
      minute = nextMinute;
      seasonLine();
    }
    noteSeason();
    if (dirty && Date.now() - fbAt > 60000) {
      fbAt = Date.now();
      pushFeed();
    }
    const rolled = monthId(new Date()) !== data.season;
    if (currentTick() === tick && !rolled) return;
    if (rolled) sel = null;
    tick = currentTick();
    sync();
    render();
    renderHistory();
    renderFeed();
    if (pane === 'news') renderNews();
    if (rolled) awardSeasons();
  }, 500);
}

import('./data/events.js').then(m => { if (Array.isArray(m.EVENTS)) EVENTS = m.EVENTS; }).catch(() => {}).then(start);
