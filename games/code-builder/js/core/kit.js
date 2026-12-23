// Boîte à outils des énigmes : SVG, gestes, animations, sons.
const NS = 'http://www.w3.org/2000/svg';
export const W = 400, H = 440, RAD = Math.PI / 180;
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const mod = (a, n) => ((a % n) + n) % n;
export const polar = (cx, cy, r, deg) => [cx + r * Math.cos(deg * RAD), cy + r * Math.sin(deg * RAD)];
export const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));
export const ease = t => 1 - (1 - t) ** 3;
export const back = t => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;
// suite pseudo-aléatoire à graine fixe : le décor et les trames sont identiques pour tous les joueurs
export const seeded = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// Chiffres vectoriels (boîte 60 x 100)
export const DIGIT = [
    'M30 8C13 8 8 28 8 50s5 42 22 42 22-22 22-42S47 8 30 8z',
    'M13 27L33 8V92',
    'M10 30C10 16 19 8 30 8s20 8 20 21C50 50 11 71 10 92h42',
    'M10 21C14 12 21 8 30 8c12 0 19 8 19 19 0 12-8 20-22 20 15 0 24 8 24 22S42 92 29 92C19 92 11 87 8 77',
    'M40 92V8L6 67h48',
    'M48 8H17l-4 37c5-5 11-7 17-7 13 0 22 10 22 26S43 92 29 92C19 92 11 87 8 78',
    'M47 15C42 10 37 8 32 8 14 8 8 30 8 55c0 23 8 37 23 37 13 0 21-11 21-26S44 41 31 41C19 41 10 49 8 61',
    'M8 8H52L24 92',
    'M30 46C18 46 12 38 12 27S19 8 30 8s18 8 18 19-6 19-18 19C16 46 8 56 8 69s8 23 22 23 22-10 22-23-8-23-22-23z',
    'M13 85c5 5 10 7 15 7 18 0 24-22 24-47C52 22 44 8 29 8 16 8 8 19 8 34s8 25 21 25c12 0 21-8 23-20'
];
export const digit = (n, cx, cy, h, attr = '') => `<path d="${DIGIT[n]}" transform="translate(${cx - h * .3} ${cy - h / 2}) scale(${h / 100})" fill="none" stroke-linecap="round" stroke-linejoin="round" ${attr}/>`;

// Sept segments a..g
export const SEGS = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'];
export const segValue = lit => SEGS.findIndex(s => s.length === lit.length && [...s].every(c => lit.includes(c)));
export function seg7(lit, x, y, w, h, on, off, extra = '') {
    const t = w * .2, m = y + h / 2, g = t * .14;
    const hz = yy => `M${x + t * .5 + g} ${yy}l${t / 2}-${t / 2}h${w - t * 2 - g * 2}l${t / 2} ${t / 2}-${t / 2} ${t / 2}H${x + t + g}z`;
    const vt = (xx, a, b) => `M${xx} ${a + g}l${t / 2} ${t / 2}V${b - t / 2 - g}l-${t / 2} ${t / 2}-${t / 2}-${t / 2}V${a + t / 2 + g}z`;
    const l = x + t / 2, r = x + w - t / 2, top = y + t / 2, bot = y + h - t / 2;
    const p = { a: hz(top), g: hz(m), d: hz(bot), f: vt(l, top, m), b: vt(r, top, m), e: vt(l, m, bot), c: vt(r, m, bot) };
    return Object.entries(p).map(([c, d]) => `<path d="${d}" fill="${lit.includes(c) ? on : off}" ${lit.includes(c) ? extra : ''}/>`).join('');
}
export const txt = (x, y, s, size, fill, attr = '') => `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" text-anchor="middle" ${attr}>${s}</text>`;
export const starPath = (cx, cy, r, k = .45, n = 5, rot = -90) => 'M' + range(n * 2, i => polar(cx, cy, i % 2 ? r * k : r, rot + i * 180 / n).map(v => v.toFixed(1)).join(' ')).join('L') + 'z';

const lin = (id, stops, d = 'x1="0" y1="0" x2="0" y2="1"') => `<linearGradient id="${id}" ${d}>${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`;
const DEFS = `<defs>
${lin('steel', [[0, '#f3f6f9'], [.4, '#aeb9c5'], [.56, '#74808d'], [1, '#c4ced8']])}
${lin('steelD', [[0, '#6b7683'], [.5, '#3d4650'], [1, '#535d68']])}
${lin('brass', [[0, '#fff0b8'], [.38, '#dca747'], [.6, '#96651a'], [1, '#e6bd68']])}
${lin('copper', [[0, '#ffd9bd'], [.4, '#d0784a'], [.62, '#8a4522'], [1, '#dc9068']])}
${lin('woodD', [[0, '#4b2f1d'], [1, '#2a180d']])}
${lin('woodM', [[0, '#a8713f'], [1, '#6f4422']])}
${lin('woodL', [[0, '#e6bf87'], [1, '#c08d50']])}
${lin('gloss', [[0, '#ffffff99'], [.45, '#ffffff14'], [1, '#ffffff00']])}
<radialGradient id="vig" cx=".5" cy=".42" r=".78"><stop offset=".45" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".62"/></radialGradient>
<radialGradient id="lamp" cx=".5" cy=".3" r=".6"><stop offset="0" stop-color="#fff" stop-opacity=".34"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<filter id="grainV" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".09 .006" numOctaves="3" seed="4"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.2 1.35"/></filter>
<filter id="grainH" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".006 .09" numOctaves="3" seed="9"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.2 1.35"/></filter>
<filter id="speck" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="2" seed="2"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.6 1.02"/></filter>
<filter id="sh" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="5" stdDeviation="5" flood-color="#000" flood-opacity=".5"/></filter>
<filter id="shS" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="#000" flood-opacity=".5"/></filter>
<filter id="glow" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<filter id="blur6"><feGaussianBlur stdDeviation="6"/></filter></defs>`;
export const wood = (id = 'woodD', dir = 'H', op = .5) => `<rect width="400" height="440" fill="url(#${id})"/><rect width="400" height="440" filter="url(#grain${dir})" opacity="${op}"/>`;
export const speck = (op = .3) => `<rect width="400" height="440" filter="url(#speck)" opacity="${op}"/>`;
export const VIG = '<rect width="400" height="440" fill="url(#vig)"/>';

/* ─── Sons (synthèse, aucun fichier) ─── */
let ac, muted = false, buzz = true;
export const setMuted = m => { muted = m; };
export const setHaptic = h => { buzz = h; };
export const vibrate = p => { if (buzz && navigator.userActivation?.hasBeenActive !== false) try { navigator.vibrate?.(p); } catch { } };
function audio() {
    if (muted) return null;
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    ac ??= new C();
    if (ac.state === 'suspended') ac.resume();
    return ac;
}
export function tone(f, d = .08, type = 'sine', vol = .1, to = f, at = 0) {
    const a = audio(); if (!a) return;
    const t = a.currentTime + at, o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + d + .02);
}
// Son tenu à volume constant pendant toute sa durée ; renvoie de quoi le couper avant la fin
export function hold(f, d, vol = .1, at = 0) {
    const a = audio(); if (a?.state !== 'running') return () => { };
    const t = a.currentTime + at, o = a.createOscillator(), g = a.createGain();
    o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.setValueAtTime(vol, t + d - .012); g.gain.linearRampToValueAtTime(0, t + d);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + d + .02);
    return () => { const n = a.currentTime; g.gain.cancelScheduledValues(n); g.gain.setTargetAtTime(0, n, .008); o.stop(n + .05); };
}
// à attendre avant une suite de sons tenus : le navigateur ne démarre l'audio qu'après un premier geste
export const wake = async () => { const a = audio(); if (a?.state === 'suspended') await Promise.race([a.resume(), new Promise(r => setTimeout(r, 400))]); };
let nb;
export function noise(d = .08, vol = .1, freq = 1800, q = 1, at = 0) {
    const a = audio(); if (!a) return;
    if (!nb) { nb = a.createBuffer(1, a.sampleRate, a.sampleRate); const c = nb.getChannelData(0), r = seeded(5); for (let i = 0; i < c.length; i++) c[i] = r() * 2 - 1; }
    const t = a.currentTime + at, s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    s.buffer = nb; s.loop = true; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    s.connect(f).connect(g).connect(a.destination); s.start(t); s.stop(t + d + .02);
}
const SFX = {
    key: () => tone(620, .05, 'triangle', .07),
    pick: () => noise(.04, .09, 2400, 2),
    drop: () => { noise(.06, .14, 700, 1); tone(170, .07, 'sine', .1, 90); },
    snap: () => { vibrate(12); tone(880, .06, 'triangle', .1, 1320); noise(.05, .12, 3200, 3); },
    tick: () => noise(.022, .1, 3600, 6),
    slide: () => noise(.09, .06, 1100, .8),
    wrong: () => { tone(190, .16, 'square', .045, 150); tone(140, .24, 'square', .045, 105, .13); },
    open: () => { noise(.25, .16, 320, .7); tone(95, .35, 'sine', .2, 55); [523, 659, 784, 1047].forEach((f, i) => tone(f, .32, 'triangle', .08, f, .18 + i * .09)); },
    star: i => { tone(880 * 2 ** ((i || 0) * 4 / 12), .4, 'triangle', .11); tone(1760 * 2 ** ((i || 0) * 4 / 12), .3, 'sine', .05); }
};
export const sfx = (n, a) => SFX[n]?.(a);

const svg = cls => { const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', `0 0 ${W} ${H}`); s.setAttribute('class', cls); s.setAttribute('aria-hidden', 'true'); return s; };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

export class Kit {
    constructor(stage, state, code, hooks) {
        Object.assign(this, { stage, s: state, code, hooks, alive: true, paused: false, ids: new Set() });
        this.back = svg('back'); this.front = svg('front');
        stage.replaceChildren(this.back, this.front);
        this.bg('');
    }
    bg(html) { this.back.innerHTML = DEFS + html; }
    add(html, parent = this.front) {
        const g = document.createElementNS(NS, 'g');
        g.innerHTML = html;
        const n = [...g.children];
        parent.append(...n);
        return n[0];
    }
    $(sel) { return this.front.querySelector(sel); }
    $$(sel) { return [...this.front.querySelectorAll(sel)]; }
    pt(e) {
        const r = this.front.getBoundingClientRect(), z = r.width / W;
        return { x: (e.clientX - r.left) / z, y: (e.clientY - r.top) / z };
    }
    save(now) { this.hooks.save(now); }
    say(m) { this.hooks.say(m); }
    sfx(n, a) { sfx(n, a); }

    // Geste unique souris + tactile. h = { start(p,e), move(p,d,e), end(p,tap) } ; d = déplacement depuis le début
    drag(node, h) {
        node.classList.add('grab');
        node.addEventListener('pointerdown', e => {
            if (e.button || this.lock || node._id != null || h.when?.() === false) return;
            e.preventDefault(); e.stopPropagation();
            const o = this.pt(e), t0 = performance.now(); let far = 0, last = o, saved = t0;
            node._id = e.pointerId;
            node.classList.add('held');
            h.start?.(o, e);
            try { node.setPointerCapture(e.pointerId); } catch { }        // après start : remettre l'objet au premier plan annule la capture
            const mv = ev => {
                if (ev.pointerId !== node._id || !this.alive) return;
                const p = last = this.pt(ev);
                far = Math.max(far, Math.hypot(p.x - o.x, p.y - o.y));
                h.move?.(p, { x: p.x - o.x, y: p.y - o.y }, ev);
                if (performance.now() - saved > 250) { saved = performance.now(); this.save(); }
            };
            const up = ev => {
                if (ev.pointerId !== node._id) return;
                node._id = null;
                node.classList.remove('held');
                removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
                if (!this.alive) return;
                h.end?.(last, far < 7 && performance.now() - t0 < 500 && ev.type === 'pointerup');
                this.save(true);
            };
            addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
        });
    }
    tap(node, fn) { this.drag(node, { end: (p, tap) => tap && fn(p) }); node.classList.replace('grab', 'tap'); }

    tween(ms, fn, f = ease) {
        if (calm) ms = Math.min(ms, 120);
        return new Promise(done => {
            const t0 = performance.now();
            const step = t => {
                if (!this.alive) return;
                const u = clamp((t - t0) / ms, 0, 1);
                fn(f(u), u);
                u < 1 ? this.frame(step) : done();
            };
            this.frame(step);
        });
    }
    frame(fn) { const id = requestAnimationFrame(t => { this.ids.delete(id); fn(t); }); this.ids.add(id); }
    // une attente garde sa durée même quand les animations sont réduites : les rythmes sonores en dépendent
    wait(ms) { return new Promise(done => { const t0 = performance.now(), step = t => { if (this.alive) t - t0 >= ms ? done() : this.frame(step); }; this.frame(step); }); }
    loop(fn, fps = 60) {
        let last = 0, time = 0;
        const step = t => {
            if (!this.alive) return;
            if (!this.paused && t - last >= 1000 / fps - 2) { const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; time += dt; fn(time, dt); }
            this.frame(step);
        };
        this.frame(step);
    }
    canvas(below) {
        const c = document.createElement('canvas'), g = c.getContext('2d');
        const fit = () => {
            const r = this.stage.clientWidth || W, z = r / W * Math.min(2.5, devicePixelRatio || 1);
            c.width = Math.round(W * z); c.height = Math.round(H * z); c._z = z; this.redraw?.();
        };
        below ? this.front.before(c) : this.stage.append(c);
        this.ro = new ResizeObserver(fit); this.ro.observe(this.stage);
        c._z = 1; c.width = W; c.height = H;
        return { c, g };
    }
    // Jetons à poser sur des cases. a[i] = case du jeton i, ou -1 à sa place d'origine ; une case occupée échange ses jetons
    tokens({ html, home, slots, a, r = 40, change }) {
        const pos = i => a[i] < 0 ? home(i) : slots[a[i]], put = (i, p = pos(i)) => ns[i].setAttribute('transform', `translate(${p[0].toFixed(1)} ${p[1].toFixed(1)})`);
        const ns = a.map((_, i) => this.add(`<g>${html(i)}</g>`));
        const go = (i, f) => { const z = pos(i); this.tween(170, v => put(i, [lerp(f[0], z[0], v), lerp(f[1], z[1], v)])).then(() => ns[i]._id == null && put(i)); };
        ns.forEach((n, i) => {
            put(i); let o, q;
            this.drag(n, {
                start: () => { o = q = pos(i); n.parentNode.append(n); this.sfx('pick'); },
                move: (p, d) => { q = [clamp(o[0] + d.x, 12, W - 12), clamp(o[1] + d.y, 12, H - 12)]; put(i, q); },
                end: (p, tap) => {
                    const was = a[i]; let b = -1, m = r;
                    if (!tap) slots.forEach((s, j) => { const e = Math.hypot(s[0] - q[0], s[1] - q[1]); if (e < m) { m = e; b = j; } });
                    const occ = b < 0 ? -1 : a.indexOf(b);
                    if (occ >= 0 && occ !== i) { const f = pos(occ); a[occ] = was; go(occ, f); }
                    a[i] = b; go(i, q); this.sfx('drop'); change?.();
                }
            });
        });
        return ns;
    }
    shake(node, a = 7, ms = 420) {
        const base = node.getAttribute('transform') || '';
        return this.tween(ms, (_, u) => node.setAttribute('transform', `translate(${(Math.sin(u * 28) * a * (1 - u)).toFixed(2)} 0) ${base}`), t => t).then(() => node.setAttribute('transform', base));
    }
    burst(x, y, color = '#ffd166', n = 22, r = 120) {
        const g = this.add('<g class="fx"></g>'), rnd = seeded(x * 7 + y);
        const p = range(n, i => ({ a: i / n * 360 + rnd() * 20, d: r * (.45 + rnd() * .55), s: 2 + rnd() * 4 }));
        g.innerHTML = p.map(() => `<path fill="${color}"/>`).join('');
        return this.tween(850, (v, u) => p.forEach((q, i) => {
            const [px, py] = polar(x, y, q.d * v, q.a);
            g.children[i].setAttribute('d', starPath(px, py + u * u * 26, q.s * (1 - u) + .1, .4, 4, q.a + u * 200));
        })).then(() => g.remove());
    }
    destroy() { this.alive = false; this.ids.forEach(cancelAnimationFrame); this.ro?.disconnect(); }
}
