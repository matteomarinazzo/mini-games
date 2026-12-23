// Sons synthétisés (Web Audio) et musique générative, sans fichier. Respecte le réglage son du site (mg_sound).
let ctx = null, out = null, sfxG = null, musG = null, noise = null, vol = { sfx: .8, music: .45 }, music = null;
const last = {};
const siteOff = () => { try { return localStorage.getItem('mg_sound') === 'false'; } catch { return false; } };

export const siteMuted = siteOff, siteOn = () => { try { localStorage.setItem('mg_sound', 'true'); } catch { /* indisponible */ } };
export function setVolumes(s, m) { vol = { sfx: s, music: m }; if (sfxG) sfxG.gain.value = siteOff() ? 0 : s; if (musG) musG.gain.value = siteOff() ? 0 : m * .55; }
export function unlock() {
    if (!ctx) {
        const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
        ctx = new C(); out = ctx.createDynamicsCompressor(); out.connect(ctx.destination);
        sfxG = ctx.createGain(); sfxG.connect(out); musG = ctx.createGain(); musG.connect(out); setVolumes(vol.sfx, vol.music);
        noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const b = noise.getChannelData(0); for (let i = 0; i < b.length; i++) b[i] = Math.random() * 2 - 1;
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
}
function env(node, t, dur, v, dest, a = .005) { const g = ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(.0002, v), t + a); g.gain.exponentialRampToValueAtTime(.0001, t + dur); node.connect(g); g.connect(dest || sfxG); return g; }
function tone(type, f0, f1, dur, v, at = 0, dest) { const t = ctx.currentTime + at, o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); env(o, t, dur, v, dest); o.start(t); o.stop(t + dur + .03); }
function hiss(f0, f1, dur, v, at = 0, q = 1, type = 'bandpass') { const t = ctx.currentTime + at, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(); s.buffer = noise; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur); s.connect(f); env(f, t, dur, v); s.start(t, Math.random() * .5); s.stop(t + dur + .03); }
const gap = (k, ms) => { const n = performance.now(); if (last[k] && n - last[k] < ms) return false; last[k] = n; return true; };

export function sfx(k, x = 0) {
    if (!ctx || siteOff() || vol.sfx <= 0) return;
    switch (k) {
        case 'pop': if (!gap('pop', 38)) return; tone('sine', 520 + Math.random() * 260 - x * 40, 140, .12, .12); break;
        case 'gulp': if (!gap('gulp', 70)) return; tone('triangle', 240 - x * 10, 60, .28, .22); hiss(900, 120, .3, .08, 0, 2); break;
        case 'big': tone('sine', 110, 32, .9, .35); hiss(500, 60, .8, .18, 0, 1, 'lowpass'); tone('triangle', 70, 40, .6, .2, .05); break;
        case 'level': [0, 4, 7, 12].forEach((s, i) => tone('triangle', 330 * Math.pow(2, s / 12), 330 * Math.pow(2, s / 12) * 1.01, .26, .16, i * .07)); tone('sine', 1320, 1700, .3, .05, .26); break;
        case 'capture': tone('sawtooth', 300, 50, .55, .16); hiss(2000, 200, .5, .14, 0, 1.5); [0, 7, 12].forEach((s, i) => tone('square', 440 * Math.pow(2, s / 12), 440 * Math.pow(2, s / 12), .14, .06, .2 + i * .06)); break;
        case 'eaten': tone('sawtooth', 420, 40, .9, .2); hiss(1400, 90, .9, .14, 0, 1); break;
        case 'warn': if (!gap('warn', 900)) return; tone('square', 880, 860, .08, .05); tone('square', 880, 860, .08, .05, .14); break;
        case 'tick': tone('square', 1200, 1200, .05, .06); break;
        case 'go': tone('triangle', 660, 660, .1, .15); tone('triangle', 990, 990, .3, .15, .1); break;
        case 'win': [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => tone('triangle', 262 * Math.pow(2, s / 12), 262 * Math.pow(2, s / 12), .4, .14, i * .09)); break;
        case 'lose': [0, -3, -7, -12].forEach((s, i) => tone('triangle', 330 * Math.pow(2, s / 12), 320 * Math.pow(2, s / 12), .35, .13, i * .14)); break;
        case 'buy': tone('square', 988, 988, .07, .08); tone('square', 1319, 1319, .2, .08, .08); hiss(6000, 3000, .15, .04, .05, 3); break;
        case 'equip': tone('triangle', 660, 990, .14, .1); break;
        case 'ui': if (!gap('ui', 60)) return; tone('sine', 780, 640, .06, .07); break;
        case 'deny': tone('square', 220, 180, .16, .06); break;
        case 'coin': tone('square', 1319, 1319, .06, .05); tone('square', 1760, 1760, .12, .05, .06); break;
    }
}

/* ---------- Musique ---------- */
const CH = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]], CH2 = [[50, 53, 57], [46, 50, 53], [53, 57, 60], [52, 55, 59]];
const mf = (n) => 440 * Math.pow(2, (n - 69) / 12);
export function playMusic(kind) {
    if (!ctx) return;
    if (music && music.kind === kind) return;
    stopMusic();
    const m = music = { kind, step: 0, next: ctx.currentTime + .1, id: 0 };
    const bpm = kind === 'game' ? 112 : 84, sp = 60 / bpm / 2, prog = kind === 'game' ? CH : CH2;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = kind === 'game' ? 2400 : 1500; lp.connect(musG); m.lp = lp;
    const play = () => {
        if (music !== m) return;
        while (m.next < ctx.currentTime + .25) {
            const s = m.step, bar = Math.floor(s / 8) % 4, c = prog[bar], t = m.next;
            if (!siteOff() && vol.music > 0) {
                if (s % 8 === 0) for (const n of c) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mf(n); o.detune.value = (Math.random() - .5) * 14; const g = ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.035, t + .4); g.gain.linearRampToValueAtTime(.0001, t + sp * 8); o.connect(g); g.connect(lp); o.start(t); o.stop(t + sp * 8 + .05); }
                if (kind === 'game' ? s % 2 === 0 : s % 4 === 0) { const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = mf(c[0] - 24); const g = ctx.createGain(); g.gain.setValueAtTime(.12, t); g.gain.exponentialRampToValueAtTime(.0001, t + sp * 1.6); o.connect(g); g.connect(lp); o.start(t); o.stop(t + sp * 2); }
                const arp = [0, 1, 2, 1, 2, 0, 2, 1][s % 8]; if (kind === 'game' || s % 2 === 0) { const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = mf(c[arp] + 12); const g = ctx.createGain(); g.gain.setValueAtTime(.022, t); g.gain.exponentialRampToValueAtTime(.0001, t + sp * .9); o.connect(g); g.connect(lp); o.start(t); o.stop(t + sp); }
                if (kind === 'game' && s % 4 === 2) { const b = ctx.createBufferSource(), f = ctx.createBiquadFilter(); b.buffer = noise; f.type = 'highpass'; f.frequency.value = 7000; b.connect(f); env(f, t, .05, .05, lp); b.start(t); b.stop(t + .06); }
            }
            m.step++; m.next += sp;
        }
        m.id = setTimeout(play, 90);
    };
    play();
}
export function stopMusic() { if (music) { clearTimeout(music.id); try { music.lp.disconnect(); } catch { /* */ } music = null; } }
export function suspend(on) { if (!ctx) return; if (on) ctx.suspend().catch(() => {}); else ctx.resume().catch(() => {}); }
