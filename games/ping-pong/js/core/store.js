// Sauvegarde (clé « ping-pong »). Illisible = copie de secours avant toute écriture ; un titre gagné ne peut pas se perdre.
import { CUPS, GATE } from './career.js';
const KEY = 'ping-pong', CFG = KEY + '/config', NAME = 'mg_player_name', obj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
const DEF = () => ({ v: 1, cup: 'club', hall: 'club', win: 2, sound: true, cups: {}, brackets: {}, run: null, room: '' });
/** Tournoi ouvert : le premier, ou celui qui suit un tournoi gagné. Salle ouverte : assez de tournois ouverts ou gagnés. */
export const cupOpen = (i, d = read()) => i === 0 || !!d.cups[CUPS[i - 1].id];
export const hallOpen = (h, d = read()) => h in GATE && (GATE[h] < CUPS.length ? cupOpen(GATE[h], d) : !!d.cups[CUPS.at(-1).id]);
function clean(d) {
  const o = DEF(); if (obj(d.cups)) for (const c of CUPS) if (d.cups[c.id] > 0) o.cups[c.id] = Math.floor(d.cups[c.id]);
  if (obj(d.brackets)) for (const c of CUPS) { const b = d.brackets[c.id]; if (obj(b) && b.cup === c.id && Array.isArray(b.line)) o.brackets[c.id] = b; }
  if (CUPS.some((c, i) => c.id === d.cup && cupOpen(i, o))) o.cup = d.cup; if (hallOpen(d.hall, o)) o.hall = d.hall; if ([1, 2, 3].includes(d.win)) o.win = d.win; if (d.sound === false) o.sound = false;
  if (obj(d.run) && obj(d.run.rules) && (d.run.mode === 'ia' || (d.run.mode === 'solo' && o.brackets[d.run.cup]))) o.run = d.run; if (typeof d.room === 'string') o.room = d.room; return o;
}
export function read() { let raw = null; try { raw = localStorage.getItem(KEY); } catch { return DEF(); } if (raw === null) return DEF(); try { const d = JSON.parse(raw); if (obj(d)) return clean(d); } catch { /* illisible */ } try { if (!localStorage.getItem(KEY + '/backup')) localStorage.setItem(KEY + '/backup', raw); } catch { /* plein */ } return DEF(); }
export function patch(o) { const d = read(), cups = d.cups; Object.assign(d, typeof o === 'function' ? o(d) || {} : o); d.cups = { ...cups, ...d.cups }; try { localStorage.setItem(KEY, JSON.stringify(d)); return true; } catch { return false; } }
const cut = (v) => (typeof v === 'string' ? v.trim().slice(0, 15).trim() : '');
export const name = { get() { try { return cut(localStorage.getItem(NAME)); } catch { return ''; } }, set(v) { v = cut(v); if (v) try { localStorage.setItem(NAME, v); } catch { /* indisponible */ } } };
export const config = { read() { try { const c = JSON.parse(sessionStorage.getItem(CFG)); return obj(c) ? c : null; } catch { return null; } }, write(c) { try { sessionStorage.setItem(CFG, JSON.stringify(c)); } catch { /* indisponible */ } } };
