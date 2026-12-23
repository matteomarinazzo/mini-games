// Sons synthétisés (Web Audio), sans fichier. Respecte le réglage « son » du site (mg_sound).
let ctx = null, out = null, wind = null, muted = false, hiss = null;
const last = {};
const siteOff = () => { try { return localStorage.getItem('mg_sound') === 'false'; } catch { return false; } };
export const isMuted = () => muted || siteOff();
export const siteOn = () => { try { localStorage.setItem('mg_sound', 'true'); } catch { /* indisponible */ } };

export function setMuted(v) {
    muted = v;
    if (v) windLevel(0);
}

// À appeler depuis un geste du joueur (au doigt : touchend ou click, pas pointerdown) : les navigateurs bloquent le son avant.
export function unlock() {
    if (isMuted()) return;
    if (!ctx) {
        const C = window.AudioContext || window.webkitAudioContext;
        if (!C) return;
        ctx = new C();
        out = ctx.createGain();
        out.gain.value = .5;
        const comp = ctx.createDynamicsCompressor();
        out.connect(comp);
        comp.connect(ctx.destination);
        hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const b = hiss.getChannelData(0);
        for (let i = 0; i < b.length; i++) b[i] = Math.random() * 2 - 1;
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
}

function env(node, t, dur, vol, hit = .004) {
    const a = ctx.createGain();
    a.gain.setValueAtTime(.0001, t);
    a.gain.exponentialRampToValueAtTime(Math.max(.0002, vol), t + hit);
    a.gain.exponentialRampToValueAtTime(.0001, t + dur);
    node.connect(a);
    a.connect(out);
}
function note(type, f0, f1, dur, vol, at = 0) {
    const t = ctx.currentTime + at, o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    env(o, t, dur, vol);
    o.start(t);
    o.stop(t + dur + .02);
}
function air(f0, f1, dur, vol, at = 0, q = 1, type = 'bandpass') {
    const t = ctx.currentTime + at, s = ctx.createBufferSource(), f = ctx.createBiquadFilter();
    s.buffer = hiss;
    s.loop = true;
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    s.connect(f);
    env(f, t, dur, vol);
    s.start(t, Math.random() * .5);
    s.stop(t + dur + .02);
}
const tune = (type, list, gap, dur, vol) => list.forEach((f, i) => note(type, f, f, dur, vol, i * gap));

let chain = 0, chainT = 0; // les pièces ramassées à la suite montent dans la gamme
const SCALE = [784, 880, 988, 1047, 1175, 1319, 1480, 1568, 1760, 1976, 2093];
const BANK = {
    tap: () => note('square', 620, 780, .07, .12),
    ui: () => note('triangle', 700, 900, .06, .16),
    buy: () => { tune('triangle', [659, 880, 1319], .07, .22, .24); air(5000, 8000, .2, .05, .1); },
    nope: () => note('square', 200, 140, .16, .12),
    swing: () => air(500, 2600, .2, .3, 0, 1.4),
    hit: (v) => { note('sine', 190, 42, .28, .9 * v); air(1400, 160, .2, .6 * v, 0, .7, 'lowpass'); note('square', 340, 90, .09, .2 * v); },
    perfect: () => tune('triangle', [784, 988, 1175, 1568], .06, .3, .26),
    thud: (v) => { note('sine', 150, 46, .16, .55 * v); air(700, 120, .12, .3 * v, 0, .7, 'lowpass'); },
    boing: (v) => { note('sine', 170, 620, .16, .42); note('sine', 620, 260, .26, .26 * v, .14); },
    spring: () => { for (let i = 0; i < 5; i++) note('triangle', 280 + i * 130, 520 + i * 150, .08, .24, i * .045); },
    pop: () => { note('sine', 420, 1100, .09, .4); air(3000, 900, .07, .2); },
    ding: (v) => { note('sine', 1180 * v, 1180 * v, .4, .26); note('sine', 2360 * v, 2360 * v, .22, .1); },
    whoosh: () => air(300, 3200, .42, .5, 0, 1.1),
    zap: () => { note('sawtooth', 1500, 90, .3, .24); air(6000, 400, .34, .5, 0, .6); note('sine', 80, 34, .6, .6, .05); },
    boom: () => { note('sine', 130, 30, .55, 1); air(900, 70, .6, .9, 0, .5, 'lowpass'); },
    crack: () => { air(2600, 300, .2, .7, 0, .8); for (let i = 0; i < 4; i++) air(1800 - i * 300, 300, .07, .3, .05 + i * .045, 2); },
    splash: () => { air(900, 2800, .3, .5, 0, .8); for (let i = 0; i < 3; i++) note('sine', 500 + i * 180, 900 + i * 200, .07, .12, .08 + i * .06); },
    sizzle: () => { air(5200, 2400, .4, .34, 0, .8, 'highpass'); note('sawtooth', 240, 520, .18, .16); },
    meow: () => { note('sawtooth', 520, 980, .16, .16); note('sawtooth', 980, 430, .34, .18, .15); },
    honk: () => { note('square', 330, 300, .11, .2); note('square', 300, 270, .13, .2, .12); },
    portal: () => { note('sine', 220, 1500, .34, .3); note('triangle', 1500, 440, .4, .2, .2); air(800, 6000, .5, .2); },
    ufo: () => { for (let i = 0; i < 6; i++) note('sine', i % 2 ? 900 : 620, i % 2 ? 620 : 900, .12, .18, i * .11); },
    rocket: () => { air(400, 3000, .8, .6, 0, .7); note('sine', 320, 1900, .7, .14); },
    bang: () => { note('sine', 220, 40, .4, .8); air(5000, 900, .6, .5, 0, .6); for (let i = 0; i < 7; i++) air(6500, 3000, .05, .22, .14 + Math.random() * .4, 3); },
    gift: () => tune('triangle', [523, 659, 784, 1047, 1319], .055, .24, .24),
    letter: () => tune('square', [880, 1175, 1760], .07, .18, .11),
    combo: (v) => note('square', 500 + 90 * v, 700 + 120 * v, .12, .12),
    world: () => tune('triangle', [392, 523, 659, 784], .1, .42, .2),
    quest: () => tune('triangle', [659, 784, 988, 1319, 1568], .08, .36, .24),
    record: () => { tune('square', [523, 523, 523, 698, 880, 784, 1047], .11, .26, .12); tune('triangle', [262, 262, 262, 349, 440, 392, 523], .11, .34, .24); },
    over: () => tune('triangle', [523, 440, 349], .13, .32, .2),
    bark: () => { note('sawtooth', 330, 150, .1, .34); air(1200, 500, .09, .3, 0, 1.5); note('sawtooth', 380, 170, .11, .34, .17); air(1300, 500, .1, .3, .17, 1.5); },
    shield: () => { note('sine', 1400, 700, .3, .26); note('sine', 2100, 1050, .3, .14); },
    coin: () => {
        const t = ctx.currentTime;
        chain = t - chainT < .7 ? Math.min(SCALE.length - 1, chain + 1) : 0;
        chainT = t;
        note('square', SCALE[chain], SCALE[chain], .05, .09);
        note('square', SCALE[chain] * 1.335, SCALE[chain] * 1.335, .16, .09, .05);
    },
};

export function sfx(name, v = 1) {
    if (!ctx || ctx.state !== 'running' || isMuted()) return;
    const t = ctx.currentTime;
    if (t - (last[name] ?? -1) < .045) return; // pas de doublons dans la même image
    last[name] = t;
    BANK[name](v);
}

// Souffle continu, plus fort et plus aigu avec la vitesse (0 à 1).
export function windLevel(v) {
    if (!ctx || (!wind && v <= 0)) return;
    if (!wind) {
        const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), a = ctx.createGain();
        s.buffer = hiss;
        s.loop = true;
        f.type = 'bandpass';
        f.Q.value = .7;
        a.gain.value = 0;
        s.connect(f);
        f.connect(a);
        a.connect(out);
        s.start();
        wind = { f, a, v: 0 };
    }
    if (isMuted()) v = 0;
    if (Math.abs(v - wind.v) < .02 && v > 0) return;
    if (v === wind.v) return;
    wind.v = v;
    wind.a.gain.setTargetAtTime(v * v * .34, ctx.currentTime, .12);
    wind.f.frequency.setTargetAtTime(260 + v * 1500, ctx.currentTime, .12);
}
