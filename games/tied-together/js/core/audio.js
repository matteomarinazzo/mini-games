// Bruitages synthétisés (Web Audio), sans fichier. Respecte le réglage du jeu et celui du site (mg_sound).
let ctx = null, on = true;
export const setSound = (v) => { on = v; };
const site = () => { try { return localStorage.getItem('mg_sound') !== 'false'; } catch { return true; } };
function tone(f0, f1, d, type = 'square', v = .06, at = 0) { const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + d + .02); }
function noise(d, v, f) { const n = ctx.createBuffer(1, ctx.sampleRate * d, ctx.sampleRate), b = n.getChannelData(0); for (let i = 0; i < b.length; i++) b[i] = (Math.random() * 2 - 1) * (1 - i / b.length); const s = ctx.createBufferSource(), q = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = n; q.type = 'lowpass'; q.frequency.value = f; g.gain.value = v; s.connect(q).connect(g).connect(ctx.destination); s.start(); }
const S = {
  jump: () => tone(260, 540, .13, 'square', .035), land: () => noise(.07, .1, 700), spring: () => { tone(180, 760, .22, 'triangle', .12); }, hook: () => { tone(900, 620, .07, 'square', .04); noise(.04, .08, 3000); }, brace: () => noise(.06, .09, 420),
  lever: () => { tone(220, 160, .06); tone(330, 330, .07, 'square', .05, .06); }, plate: () => tone(190, 280, .09, 'square', .05), door: () => noise(.3, .09, 380), key: () => { tone(880, 880, .09, 'triangle', .1); tone(1320, 1320, .16, 'triangle', .1, .08); }, crack: () => noise(.14, .13, 1300), push: () => noise(.08, .05, 260), thud: () => noise(.14, .2, 220), taut: () => tone(120, 82, .07, 'triangle', .06),
  cp: () => [523, 659, 784].forEach((f, i) => tone(f, f, .13, 'triangle', .1, i * .08)), die: () => { tone(420, 90, .4, 'sawtooth', .06); noise(.2, .12, 900); }, giveup: () => tone(300, 150, .3, 'triangle', .08), in: () => tone(660, 990, .1, 'triangle', .06), done: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, .22, 'triangle', .12, i * .11)), click: () => tone(500, 700, .05, 'triangle', .06),
};
const last = {};
export function play(t) { if (!on || !S[t] || !site()) return; const now = performance.now(); if (now - (last[t] || -1e3) < (t === 'taut' ? 260 : 45)) return; last[t] = now; try { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') { ctx.resume(); return; } S[t](); } catch { /* audio indisponible */ } }
