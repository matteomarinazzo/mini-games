// Sauvegarde (clé « tied-together »). Une clé illisible n'est jamais écrasée sans copie de secours ; chaque écriture relit puis fusionne.
import { WORLDS, COUNT, worldOf } from '../levels/manifest.js';
const KEY = 'tied-together', CFG = KEY + '/config', NAME = 'mg_player_name', obj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
export const COLORS = [['#ff6b7d', '#8f2438', '#ffb3bd', 'Rouge'], ['#4f9dff', '#1c4488', '#a9d0ff', 'Bleu'], ['#57c96a', '#1e6430', '#aeeeb8', 'Vert'], ['#ffd34d', '#8f6512', '#fff0b0', 'Jaune'], ['#a878f5', '#4f2b96', '#d8c2ff', 'Violet'], ['#ff9440', '#95430c', '#ffcb9e', 'Orange'], ['#3fd6d6', '#136a70', '#aef4f2', 'Cyan'], ['#c9ced8', '#59606f', '#f2f5fa', 'Gris']];
export const KEYS = [['KeyA', 'KeyD', 'KeyW', 'KeyS'], ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'], ['KeyJ', 'KeyL', 'KeyI', 'KeyK'], ['KeyF', 'KeyH', 'KeyT', 'KeyG'], ['Numpad4', 'Numpad6', 'Numpad8', 'Numpad5'], ['KeyV', 'KeyN', 'Space', 'KeyB'], ['Digit1', 'Digit3', 'Digit2', 'KeyQ'], ['Digit8', 'Digit0', 'Digit9', 'KeyO']];
const DEF = () => ({ v: 1, done: {}, opt: { sound: true, shake: true, hints: true }, keys: KEYS.map((k) => k.slice()), dev: KEYS.map((k, i) => 'k' + i), n: 2, last: 1, run: null, room: '' });
function clean(d) {
  const o = Object.assign(DEF(), d), z = DEF(); if (!obj(o.done)) o.done = {}; for (const k of Object.keys(o.done)) if (!(+k >= 1 && +k <= COUNT) || !obj(o.done[k])) delete o.done[k];
  if (Array.isArray(d.done)) for (const k of d.done) o.done[k] = { t: 0, f: 0 };           // liste simple (format At Your Own Risk)
  o.opt = Object.assign(z.opt, obj(d.opt) ? d.opt : {}); o.keys = z.keys.map((k, i) => (Array.isArray(d.keys) && Array.isArray(d.keys[i]) && d.keys[i].length === 4 && d.keys[i].every((c) => typeof c === 'string') ? d.keys[i] : k)); o.dev = z.dev.map((v, i) => (Array.isArray(d.dev) && /^[kgt][0-7]$/.test(d.dev[i]) ? d.dev[i] : v));
  o.n = Math.max(2, Math.min(8, o.n | 0 || 2)); o.last = Math.max(1, Math.min(COUNT, o.last | 0 || 1)); if (!obj(o.run) || !Array.isArray(o.run.b)) o.run = null; if (typeof o.room !== 'string') o.room = ''; o.v = 1; return o;
}
export function read() {
  let raw = null; try { raw = localStorage.getItem(KEY); } catch { return DEF(); } if (raw === null) return DEF();
  try { const d = JSON.parse(raw); if (obj(d)) return clean(d); } catch { /* illisible */ }
  try { if (!localStorage.getItem(KEY + '/backup')) localStorage.setItem(KEY + '/backup', raw); } catch { /* stockage plein */ } return DEF();
}
export function patch(o) {
  const d = read(), old = d.done, p = typeof o === 'function' ? o(d) || {} : o; Object.assign(d, p); d.done = { ...old, ...d.done };   // la progression ne peut que grandir
  try { localStorage.setItem(KEY, JSON.stringify(d)); return true; } catch { return false; }
}
/** Son : réglage du jeu et réglage commun du site (mg_sound). L'activer ici réactive aussi celui du site. */
export const soundOn = (d = read()) => { try { return d.opt.sound !== false && localStorage.getItem('mg_sound') !== 'false'; } catch { return d.opt.sound !== false; } };
export const setSound = (v) => { if (v) try { localStorage.setItem('mg_sound', 'true'); } catch { /* indisponible */ } patch((d) => { d.opt.sound = v; }); };
export const isDone = (g, d = read()) => !!d.done[g];
export const worldDone = (w, d = read()) => { for (let g = WORLDS[w].first; g <= WORLDS[w].last; g++) if (!d.done[g]) return false; return true; };
/** 1er niveau d'un monde : monde précédent fini. Sinon : niveau précédent réussi. */
export const unlocked = (g, d = read()) => { const w = worldOf(g); if (w < 0) return false; return !!d.done[g] || (g === WORLDS[w].first ? w === 0 || worldDone(w - 1, d) : !!d.done[g - 1]); };
export const nextLevel = (d = read()) => { let n = 1; for (let g = 1; g <= COUNT; g++) if (unlocked(g, d)) { n = g; if (!d.done[g]) break; } return n; };
export const total = (d = read()) => Object.keys(d.done).length;
/** Fin de niveau : garde le meilleur temps et le moins de chutes. */
export function finish(g, t, f, n) { const out = { rec: false }; patch((d) => { const b = d.done[g]; out.rec = !b || !b.t || t < b.t; d.done[g] = { t: b && b.t ? Math.min(b.t, t) : t, f: b ? Math.min(b.f ?? f, f) : f, n }; d.last = Math.min(COUNT, g + 1); d.run = null; }); return out; }
export const time = (f) => { const s = f / 60; return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`; };
const cut = (v) => (typeof v === 'string' ? v.trim().slice(0, 15).trim() : '');
export const name = { get() { try { return cut(localStorage.getItem(NAME)); } catch { return ''; } }, set(v) { v = cut(v); if (v) try { localStorage.setItem(NAME, v); } catch { /* indisponible */ } } };
/** Partie demandée par le menu : propre à l'onglet, relue après F5. */
export const config = { read() { try { const c = JSON.parse(sessionStorage.getItem(CFG)); return obj(c) ? c : null; } catch { return null; } }, write(c) { try { sessionStorage.setItem(CFG, JSON.stringify(c)); } catch { /* indisponible */ } } };
export function keyName(c) { const m = { ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Space: 'Espace' }; return m[c] || c.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Pav. '); }
