// LocalStorage ("undercover"), player name, word packs and personal stats.
import { cleanCfg, pairKey, cleanWord, normWord, MAXL } from './engine.js';

const K = 'undercover', NAME_KEY = 'mg_player_name', RECENT = 80, HIST = 15, MAXCUSTOM = 50, MAXPAIRS = 300, WORDL = 30;
const ROLES = ['civil', 'undercover', 'mrwhite'];
const int = v => (Number.isInteger(v) && v >= 0 ? v : 0);
const obj = (v, d = {}) => (v && typeof v === 'object' && !Array.isArray(v) ? v : d);
const strs = (a, max = 300) => (Array.isArray(a) ? a.filter(x => typeof x === 'string').slice(0, max) : []);
export const cutName = v => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, MAXL).trim() : '');

function read() {
  let raw = null;
  try { raw = localStorage.getItem(K); } catch {}
  if (!raw) return {};
  try { const o = JSON.parse(raw); if (o && typeof o === 'object' && !Array.isArray(o)) return o; } catch {}
  // Corrupted save: keep a copy instead of losing it.
  try { if (!localStorage.getItem(K + '_bak')) localStorage.setItem(K + '_bak', raw); } catch {}
  return {};
}
function cleanPairs(a) {
  const out = [], seen = new Set();
  for (const p of Array.isArray(a) ? a : []) {
    if (!Array.isArray(p)) continue;
    const c = cleanWord(p[0]).slice(0, WORDL), u = cleanWord(p[1]).slice(0, WORDL), k = pairKey([c, u]);
    if (!c || !u || normWord(c) === normWord(u) || seen.has(k)) continue;
    seen.add(k); out.push([c, u]);
  }
  return out.slice(0, MAXPAIRS);
}
function cleanCustom(p) {
  if (!p || typeof p !== 'object' || typeof p.id !== 'string') return null;
  const name = cleanWord(p.name).slice(0, 30), pairs = cleanPairs(p.pairs);
  return name && pairs.length >= 2 ? { id: p.id.slice(0, 24), name, desc: cleanWord(p.desc).slice(0, 120), pairs, t: int(p.t) } : null;
}
function shape(o) {
  const st = o.stats && typeof o.stats === 'object' ? o.stats : {}, sr = st.roles || {}, sc = st.camps || {};
  return {
    v: 1,
    unlocked: [...new Set(strs(o.unlocked, 100))],
    custom: (Array.isArray(o.custom) ? o.custom : []).map(cleanCustom).filter(Boolean).slice(0, MAXCUSTOM),
    tab: ['solo', 'multi', 'packs'].includes(o.tab) ? o.tab : 'solo',
    mode: ['base', 'all', 'custom'].includes(o.mode) ? o.mode : 'base',
    sel: strs(o.sel, 100),
    cfg: cleanCfg(o.cfg),
    names: strs(o.names, 20).map(cutName).filter(Boolean),
    stats: {
      local: int(st.local), online: int(st.online), wins: int(st.wins),
      roles: Object.fromEntries(ROLES.map(r => [r, [int(sr[r]?.[0]), int(sr[r]?.[1])]])),
      camps: Object.fromEntries(ROLES.map(r => [r, int(sc[r])])),
    },
    hist: (Array.isArray(o.hist) ? o.hist : []).filter(h => h && typeof h === 'object' && typeof h.t === 'number').slice(0, HIST),
    recent: strs(o.recent, RECENT),
    game: o.game && typeof o.game === 'object' && !Array.isArray(o.game) ? o.game : null,
    online: o.online && typeof o.online === 'object' && !Array.isArray(o.online) ? o.online : {},
    // Online: per-room key pairs, the dealer's secret (host device only) and the pending ballot.
    keys: Object.fromEntries(Object.entries(obj(o.keys)).filter(([, k]) => k && typeof k.pub === 'string' && typeof k.priv === 'string').sort((a, b) => (b[1].t || 0) - (a[1].t || 0)).slice(0, 8)),
    deal: obj(o.deal, null),
    vote: obj(o.vote, null),
  };
}

export const S = shape(read());
export function save() {
  // An unlock is never lost, even if another tab saved meanwhile.
  S.unlocked = [...new Set([...shape(read()).unlocked, ...S.unlocked])];
  try { localStorage.setItem(K, JSON.stringify(S)); } catch {}
}

// Shared site nickname (mg_player_name); the game copy is only a fallback.
const siteName = () => { try { return cutName(localStorage.getItem(NAME_KEY)); } catch { return ''; } };
export const myName = () => { const n = siteName(); return n && n !== 'Joueur' ? n : cutName(S.online.name) || n; };
export function saveName(n) {
  S.online = { ...S.online, name: n };
  save();
  if (n && n !== siteName()) try { localStorage.setItem(NAME_KEY, n); } catch {}
}

/* ---------- Word packs ---------- */
let P = null;
export async function loadPacks() {
  if (P) return P;
  try {
    const j = await (await fetch(new URL('../data/packs.json', import.meta.url))).json();
    P = j.packs.map(p => ({ id: p.id, name: p.name, icon: p.icon, desc: p.desc, free: !!p.free, pairs: cleanPairs(p.pairs.map(s => s.split('|'))) }));
  } catch { return []; }
  return P;
}
export const packStatus = p => (p.custom ? 'custom' : p.free ? 'free' : S.unlocked.includes(p.id) ? 'unlocked' : 'locked');
export const allPacks = () => [...(P || []), ...S.custom.map(c => ({ ...c, icon: '✏️', custom: true }))];
export const usablePacks = () => allPacks().filter(p => packStatus(p) !== 'locked');
export const packById = id => allPacks().find(p => p.id === id);
export function selectedPacks() {
  const u = usablePacks();
  if (S.mode === 'all') return u;
  if (S.mode === 'custom') { const l = u.filter(p => S.sel.includes(p.id)); if (l.length) return l; }
  return u.filter(p => p.id === 'base');
}
export function buildPool(packs) {
  const seen = new Set(), out = [];
  for (const p of packs) for (const pr of p.pairs) { const k = pairKey(pr); if (!seen.has(k)) { seen.add(k); out.push(pr); } }
  return out;
}
export function unlockPack(id) { if (!S.unlocked.includes(id)) S.unlocked.push(id); save(); }

/** Validates an edited custom pack. Returns { err, row } or { pack }. */
export function checkCustom(d) {
  const name = cleanWord(d.name);
  if (!name) return { err: 'Donne un nom au pack.' };
  if (name.length > 30) return { err: 'Nom trop long (30 caractères maximum).' };
  const pairs = [], seen = new Map();
  for (let i = 0; i < d.pairs.length; i++) {
    const c = cleanWord(d.pairs[i][0]), u = cleanWord(d.pairs[i][1]);
    if (!c && !u) continue;
    if (!c || !u) return { err: 'Chaque paire doit avoir deux mots.', row: i };
    if (c.length > WORDL || u.length > WORDL) return { err: `${WORDL} caractères maximum par mot.`, row: i };
    if (normWord(c) === normWord(u)) return { err: 'Les deux mots d’une paire doivent être différents.', row: i };
    const k = pairKey([c, u]);
    if (seen.has(k)) return { err: 'Cette paire existe déjà dans le pack.', row: i };
    seen.set(k, i); pairs.push([c, u]);
  }
  if (pairs.length < 2) return { err: 'Ajoute au moins 2 paires.' };
  if (pairs.length > MAXPAIRS) return { err: `${MAXPAIRS} paires maximum.` };
  return { pack: { id: d.id || 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name, desc: cleanWord(d.desc).slice(0, 120), pairs, t: Date.now() } };
}
export function putCustom(pack) {
  const i = S.custom.findIndex(c => c.id === pack.id);
  if (i < 0 && S.custom.length >= MAXCUSTOM) return false;
  if (i < 0) S.custom.push(pack); else S.custom[i] = pack;
  save();
  return true;
}
export function delCustom(id) { S.custom = S.custom.filter(c => c.id !== id); S.sel = S.sel.filter(s => s !== id); save(); }

/* ---------- History and stats ---------- */
export function pushRecent(pair) { S.recent = [pairKey(pair), ...S.recent.filter(k => k !== pairKey(pair))].slice(0, RECENT); }
/** e = { mode, camp, words, n, role?, win? } */
export function recordGame(e) {
  const st = S.stats;
  if (e.mode === 'online') {
    st.online++;
    if (st.roles[e.role]) { st.roles[e.role][0]++; if (e.win) st.roles[e.role][1]++; }
    if (e.win) st.wins++;
  } else st.local++;
  if (st.camps[e.camp] !== undefined) st.camps[e.camp]++;
  S.hist = [{ t: Date.now(), ...e }, ...S.hist].slice(0, HIST);
  save();
}
