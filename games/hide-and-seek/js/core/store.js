// Sauvegarde locale : réglages, apparence, statistiques et session. Jamais l'état d'une partie partagée (Firebase fait foi).
import { cleanName, readLook, packLook, randomLook, MODE_IDS } from './data.js';
const K = 'hide-and-seek', rd = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } }, wr = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
/** Identifiant stable de cet appareil, utilisé seulement hors ligne : en ligne, l'identité est celle de la connexion Firebase du site. Ce n'est pas une authentification. */
export function deviceId() { let id = rd(K + '-player-id', null); if (typeof id !== 'string' || id.length < 8) { id = 'local-' + (crypto.randomUUID?.() || Math.random().toString(36).slice(2) + Date.now().toString(36)); wr(K + '-player-id', id); } return id; }

// ── Pseudo : commun à tous les jeux multijoueurs du site ──
export const name = { get: () => cleanName(localStorage.getItem('mg_player_name')) || cleanName(rd(K, {}).name), set: (v) => { const n = cleanName(v); try { if (n) localStorage.setItem('mg_player_name', n); wr(K, { ...rd(K, {}), name: n }); } catch { /* stockage indisponible */ } return n; } };

// ── Réglages ──
export const SET0 = { quality: '', pr: 0, far: 1, shadows: true, shadowQ: '', veg: 1, light: 1, eff: true, sens: 1, tsens: 1, camd: 1, invert: false, touch: 'auto', vol: .8, fx: 1, amb: .7, fps: false };
const NUM = { pr: [0, 3], far: [.4, 1.5], veg: [0, 1.5], light: [.7, 1.6], sens: [.2, 3], tsens: [.2, 3], camd: [.6, 1.5], vol: [0, 1], fx: [0, 1], amb: [0, 1] };
export function settings() { const s = { ...SET0, ...rd(K + '-settings', {}) }; for (const k in NUM) { const v = Number(s[k]); s[k] = Number.isFinite(v) ? Math.max(NUM[k][0], Math.min(NUM[k][1], v)) : SET0[k]; } if (!['', 'low', 'medium', 'high'].includes(s.quality)) s.quality = ''; if (!['', 'low', 'medium', 'high'].includes(s.shadowQ)) s.shadowQ = ''; if (!['auto', 'on', 'off'].includes(s.touch)) s.touch = 'auto'; return s; }
export const setSettings = (o) => wr(K + '-settings', { ...settings(), ...o });

// ── Apparence ──
export function look() { const s = rd(K + '-customization', null); if (typeof s === 'string') return readLook(s); const l = randomLook(); setLook(l); return l; }
export const setLook = (l) => wr(K + '-customization', packLook(l));
/** Derniers réglages de room choisis, repris à la prochaine création. */
export const lastRoom = { get: () => rd(K, {}).room || null, set: (s) => wr(K, { ...rd(K, {}), room: s }) };

// ── Session : de quoi retrouver la room après un rechargement ──
export const session = { get: () => { const s = rd(K + '-session', null); return s && /^[A-Z0-9]{6}$/.test(s.code) ? s : null; }, set: (code, local = false) => wr(K + '-session', { code, local, t: Date.now() }), clear: () => { try { localStorage.removeItem(K + '-session'); } catch { /* déjà vide */ } } };

// ── Statistiques ──
const M0 = { games: 0, wins: 0, losses: 0, rounds: 0, time: 0, best: 0, found: 0, surv: 0 }, S0 = { games: 0, wins: 0, losses: 0, rounds: 0, rwins: 0, found: 0, caught: 0, escapes: 0, hidden: 0, hwins: 0, swins: 0, time: 0, survT: 0, survN: 0, capT: 0, capN: 0, surv: 0 };
export function stats() { const s = rd(K + '-stats', {}) || {}, o = { ...S0, modes: {}, seen: Array.isArray(s.seen) ? s.seen.slice(-160) : [] }; for (const k in S0) o[k] = Number.isFinite(+s[k]) ? +s[k] : 0; for (const m of MODE_IDS) { o.modes[m] = { ...M0 }; for (const k in M0) if (Number.isFinite(+s.modes?.[m]?.[k])) o.modes[m][k] = +s.modes[m][k]; } return o; }
/** Enregistre un événement une seule fois : id = partie + manche + fait. Un rechargement ne compte donc jamais double. */
export function record(id, fn) { const s = stats(); if (id && s.seen.includes(id)) return false; fn(s); if (id) s.seen.push(id); return wr(K + '-stats', s); }
export const addTime = (mode, sec) => record(null, (s) => { s.time += sec; if (s.modes[mode]) s.modes[mode].time += sec; });
export const resetStats = () => { const s = stats().seen; return wr(K + '-stats', { seen: s }); };
export const fmt = (s) => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, q = s % 60; return h ? `${h} h ${String(m).padStart(2, '0')}` : m ? `${m} min ${String(q).padStart(2, '0')}` : `${q} s`; };
