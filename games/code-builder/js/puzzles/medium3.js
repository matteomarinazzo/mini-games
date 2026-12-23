import { digit, DIGIT, txt, clamp, lerp, mod, polar, range, seeded, starPath, wood, speck, VIG, tone, noise, hold, wake, RAD } from '../core/kit.js';

const at = a => a.map(v => +v.toFixed(1)).join(' ');
const ang = (p, c) => Math.atan2(p.y - c[1], p.x - c[0]) / RAD;
// rotation libre autour de `c` : appelle `turn(degrés depuis le début)`
const spin = (k, node, c, start, turn, end) => {
    let last, sum;
    k.drag(node, { start: p => { last = ang(p, c); sum = 0; start?.(); }, move: p => { const a = ang(p, c); sum += mod(a - last + 180, 360) - 180; last = a; turn(sum); }, end: () => end?.() });
};

export default {
    /* ─── Les coucous ─── */
    coucous(k) {
        const H = k.level.hours, NB = k.level.calls, X = [70, 200, 330], C = ['#c8503a', '#3f7fa8', '#5a8f4a'];
        k.bg(`<rect width="400" height="440" fill="#e8d6b4"/>${range(9, i => range(10, j => `<path d="M${i * 50 + (j % 2) * 25} ${j * 48}l8 10-8 10-8-10z" fill="#d8bf92"/>`).join('')).join('')}<rect y="392" width="400" height="48" fill="#8a5a30"/><path d="M0 392h400" stroke="#5a3416" stroke-width="5"/>${speck(.25)}${VIG}`);
        const cl = X.map((x, i) => k.add(`<g transform="translate(${x} 160)"><g class="pen"><path d="M0 70v96" stroke="#6b4422" stroke-width="4"/><circle cy="172" r="13" fill="url(#brass)"/></g><path d="M-26 74v120M26 74v96" stroke="#7a6a50" stroke-width="2.500" stroke-dasharray="4 3"/><path d="M-32 190h12v30h-12zM20 166h12v30H20z" fill="#5a3a1c"/>
            <g filter="url(#sh)"><path d="M-46-40h92V76h-92z" fill="url(#woodM)"/><path d="M0-104l66 66-12 12L0-80l-54 54-12-12z" fill="${C[i]}"/></g><circle cy="-34" r="25" fill="#2a160a"/><g class="bird"><path d="M-16 6q0-22 16-22t16 22-16 16-16-16z" fill="#ffd84a"/><circle cx="-6" cy="-3" r="2.500" fill="#222"/><circle cx="6" cy="-3" r="2.500" fill="#222"/><path d="M-5 3h10l-5 9z" fill="#ff7a2a"/></g><g class="door"><path d="M-22-56h44v44h-44z" fill="${C[i]}" stroke="#2a160a" stroke-width="2"/><path d="M0-56v44" stroke="#2a160a" stroke-width="2"/></g>
            <circle cy="34" r="33" fill="#fffaf0" stroke="#5a3416" stroke-width="4"/>${range(12, j => { const [a, b] = polar(0, 34, 27, j * 30 - 90); return `<circle cx="${a.toFixed(1)}" cy="${b.toFixed(1)}" r="${j % 3 ? 1.6 : 2.8}" fill="#5a3416"/>`; }).join('')}<path d="M0 34V${34 - 24}" stroke="#222" stroke-width="3" stroke-linecap="round"/><path d="M0 34v-15" transform="rotate(${H[i] * 30} 0 34)" stroke="#222" stroke-width="5" stroke-linecap="round"/><rect x="-60" y="-104" width="120" height="330" fill="#0000"/></g>`));
        const on = [0, 0, 0], sing = [0, 0, 0];
        const pose = (i, v) => { cl[i].querySelector('.bird').setAttribute('transform', `translate(0 ${-34 + v * 4}) scale(${.5 + v * .75})`); cl[i].querySelector('.door').setAttribute('opacity', v > .05 ? 0 : 1); };
        const call = async i => {
            if (on[i]) return; on[i] = 1; sing[i] = 0;
            await k.wait(300);
            for (let n = 0; n < NB[i]; n++) { sing[i]++; tone(660, .13, 'sine', .1, 640); tone(524, .2, 'sine', .1, 510, .17); await k.tween(130, v => pose(i, v)); await k.wait(150); await k.tween(130, v => pose(i, 1 - v)); await k.wait([150, 60, 230][n % 3]); }
            on[i] = 0;
        };
        X.forEach((_, i) => { pose(i, 0); k.tap(cl[i], () => { k.sfx('tick'); call(i); }); });
        k.loop(t => cl.forEach((n, i) => n.querySelector('.pen').setAttribute('transform', `rotate(${(Math.sin(t * 3.2 + i) * 9).toFixed(1)} 0 60)`)), 30);
        return {
            read: () => [0, 1, 2].sort((a, b) => H[a] - H[b]).map(i => NB[i]).join(''), sing, idle: () => !on.some(Boolean),
            wrong: () => Promise.all(cl.map(n => k.shake(n, 5))),
            right: async () => { cl.forEach((_, i) => pose(i, 1)); tone(660, .13, 'sine', .1); tone(524, .2, 'sine', .1, 520, .17); k.burst(200, 120, '#ffd84a', 26, 170); await k.wait(850); }
        };
    },

    /* ─── Boule à neige ─── */
    neige(k) {
        const C = [200, 186], RR = 152, N = 1150, R = seeded(12);
        k.bg(`<rect width="400" height="440" fill="#3a2a55"/>${range(40, () => `<circle cx="${R() * 400}" cy="${R() * 440}" r="${1 + R() * 2.5}" fill="#ffe6a0" opacity="${(.15 + R() * .4).toFixed(2)}"/>`).join('')}<rect y="396" width="400" height="44" fill="#5a3a26"/>${VIG}`);
        const globe = k.add(`<g><ellipse cx="200" cy="410" rx="130" ry="14" fill="#0006"/><circle cx="200" cy="186" r="158" fill="#0f2f55"/><circle cx="200" cy="186" r="158" fill="url(#lamp)" opacity=".5"/><g><path d="M74 278q126 40 252 0a158 158 0 0 1-252 0z" fill="#dfe9f5"/><path d="M96 286v-30l22-18 22 18v30z" fill="#a8503a"/><path d="M90 258l28-24 28 24" stroke="#f4f8ff" stroke-width="8" fill="none"/><rect x="110" y="264" width="14" height="22" fill="#ffd87a"/><path d="M290 292l-22-36h10l-14-24h10l-10-22 12-20 12 20-10 22h10l-14 24h10z" transform="translate(14 0)" fill="#2f7a55"/><path d="M262 294l-14-26h8l-9-18 11-16 11 16-9 18h8z" fill="#3a8f63"/></g><path d="M92 122a132 132 0 0 1 66-62" stroke="#fff" stroke-width="13" stroke-linecap="round" fill="none" opacity=".4"/><circle cx="200" cy="186" r="158" fill="none" stroke="#bcd6ee" stroke-width="5" opacity=".7"/>
            <path d="M92 322h216l22 78q-130 26-260 0z" fill="url(#woodM)"/><path d="M92 322q108 24 216 0" stroke="#e6bd68" stroke-width="7" fill="none"/><path d="M76 380q124 24 248 0" stroke="#e6bd68" stroke-width="4" fill="none"/></g>`);
        const { c, g } = k.canvas();
        // masque des chiffres : la neige s'y accroche en retombant
        const m = document.createElement('canvas'); m.width = 400; m.height = 440; const q = m.getContext('2d', { willReadFrequently: true });
        q.lineWidth = 17; q.lineCap = q.lineJoin = 'round';
        [...k.code].forEach((d, i) => { q.save(); q.translate(200 + (i - 1) * 78 - 31, 112); q.scale(1.04, 1.04); q.stroke(new Path2D(DIGIT[d])); q.restore(); });
        const ink = q.getImageData(0, 0, 400, 440).data, hit = (x, y) => ink[((y | 0) * 400 + (x | 0)) * 4 + 3] > 120;
        const rest = f => { const a = (28 + R() * 124) * RAD; f.x = C[0] + Math.cos(a) * (RR - 4 - f.h); f.y = C[1] + Math.sin(a) * (RR - 4 - f.h * .9); f.st = 2; f.vx = f.vy = 0; };
        const fl = range(N, () => { const f = { h: R() * R() * 34, r: 1.2 + R() * 1.5, p: R() * 6.3, t: 0, cd: 0 }; rest(f); return f; });
        let off = [0, 0], last, e = 0;
        k.drag(globe, {
            start: p => { last = p; k.sfx('pick'); },
            move: (p, d) => {
                const v = Math.hypot(p.x - last.x, p.y - last.y); last = p; off = [clamp(d.x * .5, -34, 34), clamp(d.y * .3, -16, 16)]; e = Math.min(1, e + v / 420);
                globe.setAttribute('transform', `translate(${off.map(Math.round)})`);
                for (const f of fl) if (R() < v / 130) { const a = R() * 6.3, s = 50 + R() * 230; f.st = 0; f.vx = Math.cos(a) * s; f.vy = Math.sin(a) * s - 60; f.cd = .5; }
                if (v > 9 && R() < .3) noise(.1, .03, 5000, .6);
            },
            end: () => { const a = off; k.tween(260, v => { off = [a[0] * (1 - v), a[1] * (1 - v)]; globe.setAttribute('transform', `translate(${off})`); }); k.sfx('drop'); }
        });
        k.loop((t, dt) => {
            g.setTransform(c._z, 0, 0, c._z, off[0] * c._z, off[1] * c._z); g.clearRect(-50, -50, 500, 540); g.fillStyle = '#fff';
            for (const f of fl) {
                if (f.st === 0) {
                    f.vx += (Math.sin(t * 1.3 + f.p) * 14 - f.vx) * dt * 1.7; f.vy += (32 - f.vy) * dt * 1.7; f.x += f.vx * dt; f.y += f.vy * dt; f.cd -= dt;
                    if (f.cd < 0 && Math.hypot(f.vx, f.vy) < 80 && hit(f.x, f.y) && R() < dt * 16) { f.st = 1; f.t = 6.5 + R() * 3; }
                    const dx = f.x - C[0], dy = f.y - C[1], d = Math.hypot(dx, dy), lim = dy > 0 ? RR - 4 - f.h : RR - 4;
                    if (d > lim) { if (dy > 40) { f.st = 2; f.x = C[0] + dx / d * lim; f.y = C[1] + dy / d * lim; } else { f.x = C[0] + dx / d * lim; f.y = C[1] + dy / d * lim; f.vx *= -.4; f.vy = Math.abs(f.vy) * .4; } }
                } else if (f.st === 1 && (f.t -= dt) < 0) { f.st = 0; f.vx = f.vy = 0; f.cd = 9; }
                g.beginPath(); g.arc(f.x, f.y, f.r, 0, 6.3); g.fill();
            }
        });
        const stuck = () => fl.filter(f => f.st === 1).length;
        return {
            read: () => stuck() > 260 ? k.code : '', stuck,
            wrong: async () => { for (const f of fl) { const a = R() * 6.3; f.st = 0; f.vx = Math.cos(a) * 160; f.vy = Math.sin(a) * 160; f.cd = 3; } await k.shake(globe, 8); },
            right: async () => { k.burst(200, 170, '#ffe6a0', 30, 170); await k.wait(850); }
        };
    },

    /* ─── Le SMS ─── */
    sms(k) {
        const s = k.s, L = ['', '.,!', 'ABC', 'DEF', 'GHI', 'JKL', 'MNO', 'PQRS', 'TUV', 'WXYZ'], KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '✓'];
        k.bg(`<rect width="400" height="440" fill="#e0a96a"/>${range(14, i => `<path d="M0 ${i * 34}h400" stroke="#c98f50" stroke-width="2"/>`).join('')}${speck(.4)}${VIG}`);
        k.add(`<g transform="translate(318 118) rotate(4)"><g filter="url(#sh)"><path d="M-70-80h140v146l-20 18H-70z" fill="#ffe97a"/><path d="M70 66l-20 18-2-20z" fill="#d8bb3a"/></g><g font-weight="600">${txt(0, -48, 'Mon code ?', 17, '#4a3a10', 'font-weight="800"')}${txt(0, -20, 'Elle change de', 14, '#4a3a10')}${txt(0, 0, 'forme chaque nuit', 14, '#4a3a10')}${txt(0, 20, 'et fait les marées.', 14, '#4a3a10')}${txt(0, 52, '4 lettres', 15, '#a8541c', 'font-weight="800"')}</g></g>`);
        const ph = k.add(`<g><g filter="url(#sh)"><rect x="24" y="14" width="212" height="414" rx="38" fill="#33475a"/><rect x="24" y="14" width="212" height="414" rx="38" fill="url(#gloss)" opacity=".3"/><rect x="24" y="14" width="212" height="414" rx="38" fill="none" stroke="#5f7a92" stroke-width="3"/></g><rect x="104" y="30" width="52" height="7" rx="3.500" fill="#16212b"/><rect x="44" y="48" width="172" height="104" rx="12" fill="#121a21"/><rect x="52" y="56" width="156" height="88" rx="6" fill="#a8c77a"/><g id="lcd"></g></g>`);
        const lcd = k.$('#lcd');
        let last = '', t0 = 0;
        const show = () => { lcd.innerHTML = `${txt(130, 74, 'Message', 12, '#33431f', 'font-weight="700"')}<path d="M60 81h140" stroke="#33431f" stroke-width="1.500"/>${txt(130, 124, s.v + '_', 31, '#1c260f', 'font-weight="800" letter-spacing="3"')}`; };
        KEYS.forEach((c, i) => {
            const x = 70 + (i % 3) * 60, y = 188 + (i / 3 | 0) * 60, n = k.add(`<g><rect x="${x - 27}" y="${y - 24}" width="54" height="50" rx="14" fill="#16212b"/><rect class="cap" x="${x - 26}" y="${y - 25}" width="52" height="46" rx="13" fill="${c === 'C' ? '#c8503a' : c === '✓' ? '#4f9a5a' : '#dfe6ea'}"/>${L[+c] && +c ? txt(x, y - 2, c, 21, '#1c2730', 'font-weight="800"') + txt(x, y + 14, L[+c], 11.5, '#4a5a68', 'font-weight="700"') : txt(x, y + 7, c, 21, c === '0' ? '#1c2730' : '#fff', 'font-weight="800"')}</g>`, ph);
            k.tap(n, () => {
                k.tween(110, v => n.querySelector('.cap').setAttribute('y', y - 25 + 3 * Math.sin(v * Math.PI)));
                if (c === 'C') s.v = s.v.slice(0, -1);
                else if (c === '✓' || c === '0' || c === '1') return k.sfx('tick');
                else { const now = performance.now(), g = L[+c], z = s.v.at(-1); if (c === last && now - t0 < 1100 && g.includes(z)) s.v = s.v.slice(0, -1) + g[(g.indexOf(z) + 1) % g.length]; else if (s.v.length < 5) s.v += g[0]; t0 = now; }
                last = c; k.sfx('key'); k.save(true); show();
            });
        });
        show();
        return {
            read: () => s.v === 'LUNE' ? k.code : '',
            wrong: () => k.shake(ph, 6),
            right: async () => { s.v = 'LUNE'; show(); k.burst(130, 100, '#ffe97a'); await k.wait(850); }
        };
    },

    /* ─── La luciole ─── */
    luciole(k) {
        const s = k.s, R = seeded(3), DR = 1.25, GAP = .95, REST = 1.6, T = REST + 3 * (DR + GAP), Z = 1.62;
        k.bg('<rect width="400" height="440" fill="#0c1a1a"/>');
        const paths = [...k.code].map(d => { const p = k.add(`<path d="${DIGIT[d]}" fill="none"/>`), L = p.getTotalLength(), o = range(61, i => { const q = p.getPointAtLength(L * i / 60); return [200 + (q.x - 30) * Z, 132 + (q.y - 50) * Z]; }); p.remove(); return o; });
        const HOME = [58, 236], mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
        // position et lumière à l'instant t du cycle : éteinte entre deux chiffres
        const fly = t => {
            t = mod(t, T); if (t < REST - .5) return [...HOME, 0];
            t -= REST; if (t < 0) return [...mix(HOME, paths[0][0], (t + .5) / .5), 0];
            const i = t / (DR + GAP) | 0, u = t - i * (DR + GAP);
            if (u <= DR) { const f = u / DR * 60, j = Math.min(59, f | 0); return [...mix(paths[i][j], paths[i][j + 1], f - j), 1]; }
            const v = (u - DR) / GAP, e = v * v * (3 - 2 * v); return [...mix(paths[i][60], i < 2 ? paths[i + 1][0] : HOME, e), 0];
        };
        k.add(`<g pointer-events="none"><path d="M0 270V150q14-30 26 0 16-60 34-6 12-34 24 4 14-20 24 10v112zM400 270V130q-20-34-32 6-14-50-34 4-14-20-20 20-14-14-20 20v90z" fill="#0a1212"/><path d="M0 268q200-26 400 0v20H0z" fill="#142a20"/><g transform="translate(58 262)"><path d="M0 0v-18" stroke="#2f6b45" stroke-width="4"/>${range(6, i => `<ellipse cy="-9" rx="4.500" ry="9" transform="translate(0 -22) rotate(${i * 60})" fill="#8a7ac8"/>`).join('')}<circle cy="-22" r="4.500" fill="#e8c84a"/></g></g>
            <g><rect y="284" width="400" height="156" fill="#241c1a"/><path d="M0 284h400" stroke="#4a3a34" stroke-width="4"/><g filter="url(#sh)"><path d="M34 296h176v134H34z" fill="#f6f2ea"/></g><rect x="46" y="306" width="152" height="100" fill="#0a1414"/></g>`);
        const btn = k.add('<g transform="translate(306 360)"><circle r="62" fill="#0000"/><circle r="50" fill="#0008"/><circle r="47" fill="url(#steelD)"/><circle r="38" fill="#16181b"/><circle class="b" r="32" fill="#e2503f"/><path d="M-18-16a24 24 0 0 1 22-9" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none" opacity=".6"/></g>');
        const { c, g } = k.canvas(); let now = 0, t0 = null;
        const film = () => {        // la pose garde tout ce qui a brillé ; au-delà de trois secondes, elle se voile
            if (!s.ph) return; const [a, d] = s.ph; g.save(); g.beginPath(); g.rect(46, 306, 152, 100); g.clip(); g.translate(122, 356); g.scale(.46, .46); g.translate(-200, -132);
            g.lineCap = g.lineJoin = 'round'; let on = false; g.beginPath();
            for (let t = a; t <= a + d; t += .012) { const [x, y, l] = fly(t); if (l) { on ? g.lineTo(x, y) : g.moveTo(x, y); } on = l; }
            g.strokeStyle = '#d8ff7a55'; g.lineWidth = 26; g.stroke(); g.strokeStyle = '#f4ffd0'; g.lineWidth = 11; g.stroke(); g.restore();
            const v = clamp((d - 3) / 2.2, 0, .95); if (v) { g.fillStyle = `rgba(246,248,236,${v})`; g.fillRect(46, 306, 152, 100); }
        };
        k.loop((t, dt) => {
            now += dt; g.setTransform(c._z, 0, 0, c._z, 0, 0); g.clearRect(0, 0, 400, 440);
            for (let i = 0; i < 34; i++) { g.fillStyle = `rgba(255,255,255,${.25 + .25 * Math.sin(t + i * 2)})`; g.fillRect((i * 97) % 400, (i * 53) % 130, 1.6, 1.6); }
            const [x, y, l] = fly(now); if (l) { const h = g.createRadialGradient(x, y, 0, x, y, 24); h.addColorStop(0, '#f4ffd0'); h.addColorStop(.25, '#c8ff5a99'); h.addColorStop(1, '#c8ff5a00'); g.fillStyle = h; g.fillRect(x - 24, y - 24, 48, 48); } else { g.fillStyle = '#3a4a30'; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); }
            if (t0 !== null) s.ph = [t0, now - t0]; film();
        });
        k.drag(btn, { start: () => { t0 = now; s.ph = null; btn.querySelector('.b').setAttribute('r', 29); k.sfx('tick'); }, end: () => { s.ph = [Math.round(mod(t0, T) * 1000) / 1000, Math.round((now - t0) * 1000) / 1000]; t0 = null; btn.querySelector('.b').setAttribute('r', 32); k.sfx('snap'); } });
        return {
            read: () => k.code, now: () => mod(now, T), T, at: i => [REST + i * (DR + GAP), DR],
            got: () => s.ph ? range(3, i => i).filter(i => { const a = REST + i * (DR + GAP); return range(2, n => n).some(n => a + n * T >= s.ph[0] - .02 && a + DR + n * T <= s.ph[0] + s.ph[1] + .02); }).map(i => k.code[i]).join('') : '',
            wrong: () => k.shake(btn, 6),
            right: async () => { k.burst(200, 132, '#d8ff7a', 32, 170); await k.wait(850); }
        };
    },

    /* ─── La marée ─── */
    maree(k) {
        const s = k.s, R = seeded(6), W = 340, H = 440, B = [.6, .27, .43], C = [[72, 118], [172, 316], [268, 150]];
        k.bg('<rect width="400" height="440" fill="#1c3a4c"/>');
        const { c, g } = k.canvas(true), m = document.createElement('canvas'); m.width = W; m.height = H; const q = m.getContext('2d', { willReadFrequently: true }); q.lineWidth = 19; q.lineCap = q.lineJoin = 'round';
        [...k.code].forEach((d, i) => { q.save(); q.translate(C[i][0] - 32, C[i][1] - 53); q.scale(1.06, 1.06); q.stroke(new Path2D(DIGIT[d])); q.restore(); }); const ink = q.getImageData(0, 0, W, H).data;
        const lat = range(13 * 16, () => R()), ns = (x, y) => { const i = x | 0, j = y | 0, u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), L = (p, r) => lat[(r * 13 + p) % 208]; return lerp(lerp(L(i, j), L(i + 1, j), a), lerp(L(i, j + 1), L(i + 1, j + 1), a), b); };
        const hm = new Float32Array(W * H), sand = new Uint8Array(W * H);
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
            const o = y * W + x; let h = .08 + .84 * (ns(x / 34, y / 34) * .7 + ns(x / 90, y / 90) * .3); sand[o] = R() * 14 | 0;
            for (let i = 0; i < 3; i++) { const u = clamp((Math.hypot(x - C[i][0], (y - C[i][1]) * .86) - 58) / 16, 0, 1), w = 1 - u * u * (3 - 2 * u); if (w) h = lerp(h, B[i] + (ink[o * 4 + 3] > 120 ? .075 : 0) + (ns(x / 16, y / 16) - .5) * .022, w); }
            hm[o] = h;
        }
        const img = q.createImageData(W, H);
        const paint = () => {
            const d = img.data;
            for (let o = 0; o < W * H; o++) { const e = hm[o] - s.t, p = o * 4, z = sand[o]; let a, b, f; if (e > .012) { a = 226 - z; b = 196 - z; f = 138 - z; } else if (e > -.004) { a = 247; b = 243; f = 226; } else { a = 38; b = 128 + (z >> 2); f = 168 + (z >> 2); } d[p] = a; d[p + 1] = b; d[p + 2] = f; d[p + 3] = 255; }
            q.putImageData(img, 0, 0); g.setTransform(c._z, 0, 0, c._z, 0, 0); g.clearRect(0, 0, 400, 440); g.drawImage(m, 0, 0);
        };
        k.redraw = paint;
        k.add(`<g><rect x="340" width="60" height="440" fill="#2a1f18"/><path d="M340 0v440" stroke="#0006" stroke-width="6"/><rect x="362" y="30" width="16" height="380" rx="8" fill="#0d0907"/>${range(20, i => `<path d="M350 ${40 + i * 19}h${i % 5 ? 7 : 12}" stroke="#d8b878" stroke-width="2"/>`).join('')}</g>`);
        const fl = k.add('<g><rect x="-32" y="-36" width="64" height="72" fill="#0000"/><g filter="url(#shS)"><circle r="22" fill="#f3efe2"/><circle cx="-6" cy="-5" r="5" fill="#d8d0ba"/><circle cx="7" cy="6" r="3.500" fill="#d8d0ba"/><circle cx="4" cy="-10" r="2.500" fill="#d8d0ba"/></g></g>');
        const put = () => fl.setAttribute('transform', `translate(370 ${400 - s.t * 360})`);
        let t0, tk = 0;
        k.drag(fl, { start: () => { t0 = s.t; }, move: (p, d) => { s.t = Math.round(clamp(t0 - d.y / 360, 0, 1) * 1000) / 1000; put(); paint(); const v = s.t * 24 | 0; if (v !== tk) { tk = v; noise(.22, .035, 700, .4); } } });
        put(); paint();
        return {
            // un chiffre se lit quand la mer le contourne sans le couvrir
            read: () => range(3, i => { let n = 0, ok = 0; for (let y = -50; y < 51; y += 3) for (let x = -34; x < 35; x += 3) { const o = (C[i][1] + y) * W + C[i][0] + x; n++; ok += ink[o * 4 + 3] > 120 === hm[o] > s.t; } return ok / n > .97 ? k.code[i] : ''; }).join(''), B,
            wrong: async () => { const a = s.t; await k.tween(600, (_, u) => { s.t = clamp(a + Math.sin(u * 12) * .05 * (1 - u), 0, 1); paint(); }); s.t = a; paint(); },
            right: async () => { k.burst(170, 220, '#fff2c4', 30, 170); await k.wait(850); }
        };
    },

    /* ─── Disques concentriques ─── */
    disques(k) {
        const s = k.s, C = [200, 206], B = [0, 48, 90, 130, 170], R = seeded(41);
        k.bg(`<rect width="400" height="440" fill="#26303f"/>${speck(.5)}<g filter="url(#sh)"><circle cx="200" cy="206" r="188" fill="url(#steelD)"/></g>${range(12, i => { const [x, y] = polar(200, 206, 179, i * 30 + 15); return `<circle cx="${x}" cy="${y}" r="4.500" fill="#aeb9c5"/>`; }).join('')}${VIG}`);
        const art = `<g id="da"><circle cx="200" cy="206" r="172" fill="#14324a"/><g fill="none" stroke-linecap="round">${range(46, () => { const r = 20 + R() * 146, a = R() * 360, w = 14 + R() * 50, [x, y] = polar(200, 206, r, a), [u, v] = polar(200, 206, r, a + w); return `<path d="M${at([x, y])}A${r.toFixed(0)} ${r.toFixed(0)} 0 0 1 ${at([u, v])}" stroke="#23587a" stroke-width="5"/>`; }).join('')}</g>${range(3, i => digit(k.code[i], 104 + i * 96, 206, 148, 'stroke="#f0bf5a" stroke-width="17"')).join('')}</g>`;
        const ring = i => `M${C[0] - B[i + 1]} ${C[1]}a${B[i + 1]} ${B[i + 1]} 0 1 0 ${B[i + 1] * 2} 0a${B[i + 1]} ${B[i + 1]} 0 1 0-${B[i + 1] * 2} 0z${i ? `M${C[0] - B[i]} ${C[1]}a${B[i]} ${B[i]} 0 1 0 ${B[i] * 2} 0a${B[i]} ${B[i]} 0 1 0-${B[i] * 2} 0z` : ''}`;
        k.add(`<defs>${art}${range(4, i => `<clipPath id="rc${i}"><path d="${ring(i)}" clip-rule="evenodd"/></clipPath>`).join('')}</defs>`);
        const rs = [3, 2, 1, 0].map(i => k.add(`<g><g clip-path="url(#rc${i})"><use href="#da"/></g><path d="${ring(i)}" fill="#0000" fill-rule="evenodd" stroke="#0b1622" stroke-width="3.500"/>${i < 3 ? range(i ? 6 : 3, j => { const [x, y] = polar(C[0], C[1], (B[i] + B[i + 1]) / 2, j * (i ? 60 : 120) + 30); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.500" fill="#0b1622"/>`; }).join('') : ''}</g>`)).reverse();
        const draw = () => s.a.forEach((a, i) => rs[i].setAttribute('transform', `rotate(${a} ${C})`));
        // chaque disque entraîne son voisin extérieur, en sens inverse et deux fois moins vite ; la couronne est fixe
        range(3, i => {
            let f, tk;
            spin(k, rs[i], C, () => { f = [...s.a]; tk = 0; k.sfx('pick'); }, d => { s.a[i] = Math.round((f[i] + d) * 10) / 10; if (i < 2) s.a[i + 1] = Math.round((f[i + 1] - d / 2) * 10) / 10; const t = d / 9 | 0; if (t !== tk) { tk = t; k.sfx('tick'); } draw(); }, () => { s.a = s.a.map(a => Math.round((mod(a + 180, 360) - 180) * 10) / 10); k.sfx('drop'); });
        });
        draw();
        return {
            read: () => s.a.every(a => Math.abs(a) < 5) ? k.code : '', C, B,
            wrong: async () => { const f = [...s.a]; await k.tween(500, (_, u) => { s.a = f.map((a, i) => a + Math.sin(u * 20 + i) * 5 * (1 - u)); draw(); }); s.a = f; draw(); },
            right: async () => { const f = [...s.a]; await k.tween(300, v => { s.a = f.map(a => a * (1 - v)); draw(); }); s.a = f; k.burst(200, 206, '#f0bf5a', 30, 180); await k.wait(800); }
        };
    },

    /* ─── Le marché ─── */
    fruits(k) {
        const s = k.s, PR = [...k.code].map(Number), HOME = i => [58 + (i % 6) * 57, 238], SL = [[90, 366], [158, 366], [226, 366]];
        const art = [
            `<path d="M0-12q-16-8-22 6-4 20 12 28 10 0 10-2 0 2 10 2 16-8 12-28-6-14-22-6z" fill="#e2453f"/><path d="M0-12q0-8 5-12" stroke="#6b4422" stroke-width="3.500" fill="none"/><path d="M3-17q10-8 14 0-8 6-14 0z" fill="#58a84a"/><path d="M-15-2q0-6 6-8" stroke="#fff8" stroke-width="4" fill="none" stroke-linecap="round"/>`,
            `<path d="M0-22q9 0 9 12 1 8 7 14 8 18-16 20-24-2-16-20 6-6 7-14 0-12 9-12z" fill="#b8cf4a"/><path d="M0-22v-7" stroke="#6b4422" stroke-width="3.500"/><path d="M-9 8q0-6 5-10" stroke="#fff8" stroke-width="4" fill="none" stroke-linecap="round"/>`,
            `<circle cy="6" r="17" fill="#ff9a2e"/><path d="M0-11v-6" stroke="#6b4422" stroke-width="3.500"/><path d="M1-13q10-8 15 0-8 6-15 0z" fill="#58a84a"/><path d="M-10 2q2-7 8-8" stroke="#fff8" stroke-width="4" fill="none" stroke-linecap="round"/>`
        ];
        k.bg(`<rect width="400" height="440" fill="#4a8f8a"/>${range(8, i => `<path d="M${i * 50} 0h50v46q-25 22-50 0z" fill="${i % 2 ? '#fff6e6' : '#e2624a'}"/>`).join('')}<rect y="272" width="400" height="168" fill="url(#woodM)"/><rect y="272" width="400" height="168" filter="url(#grainH)" opacity=".4"/>${VIG}`);
        k.add(`<g><g filter="url(#sh)"><rect x="22" y="84" width="214" height="112" rx="10" fill="#2c3a34"/><rect x="22" y="84" width="214" height="112" rx="10" fill="none" stroke="#c89a5a" stroke-width="6"/></g>${txt(129, 110, 'Prix d\'un fruit', 15, '#e8f0ea', 'font-weight="700"')}${range(3, i => `<g transform="translate(${62 + i * 67} 142) scale(.84)">${art[i]}</g>${txt(62 + i * 67, 187, '?', 19, '#ffd87a', 'font-weight="800"')}`).join('')}
            <g filter="url(#sh)"><path d="M22 250h356v26H22z" fill="#8a5a30"/><path d="M22 250h356v7H22z" fill="#b8824a"/></g>
            <g filter="url(#sh)"><path d="M262 296h118v124H262z" fill="#3a4652"/><path d="M270 304h102v50H270z" fill="#0d1512"/></g><g id="tot"></g>${txt(321, 376, 'Totaux à partir', 11.5, '#dfe8ee', 'font-weight="600"')}${txt(321, 391, 'de 3 fruits', 11.5, '#dfe8ee', 'font-weight="600"')}<path d="M282 404h78" stroke="#1c252d" stroke-width="8" stroke-linecap="round"/>
            <path d="M44 340h228l-22 84H66z" fill="#c8925a" opacity="0"/><g filter="url(#shS)"><path d="M46 344h224l-20 78H66z" fill="#b87c40"/>${range(6, i => `<path d="M${64 + i * 34} 350l6 66" stroke="#8a5826" stroke-width="4"/>`).join('')}<path d="M44 340h228v14H44z" fill="#d8a466"/></g></g>`);
        const fs = range(6, i => k.add(`<g><circle r="30" fill="#0000"/><g filter="url(#shS)">${art[i % 3]}</g></g>`));
        const inB = () => range(3, j => s.b.indexOf(j));                         // s.b[i] = place du fruit i dans le panier, -1 sur l'étal
        const pos = i => s.b[i] < 0 ? HOME(i) : SL[s.b[i]], put = (i, p = pos(i)) => fs[i].setAttribute('transform', `translate(${p})`);
        const total = () => { const v = s.b.every((b, i) => true) && inB().every(i => i >= 0) ? inB().reduce((a, i) => a + PR[i % 3], 0) : null; k.$('#tot').innerHTML = txt(321, 341, v === null ? '– –' : v, 34, '#7dffb0', 'font-weight="800"'); return v; };
        range(6, i => {
            put(i); let o, q;
            k.drag(fs[i], {
                start: () => { o = pos(i); q = o; fs[i].parentNode.append(fs[i]); k.sfx('pick'); }, move: (p, d) => { q = [clamp(o[0] + d.x, 24, 376), clamp(o[1] + d.y, 60, 416)]; put(i, q); },
                end: (p, tap) => { const was = s.b[i], want = tap ? was < 0 : q[1] > 300 && q[0] < 290; s.b[i] = -1; const hole = inB().indexOf(-1); if (want && hole >= 0) s.b[i] = was >= 0 ? was : hole; const a = q, z = pos(i); k.tween(200, v => put(i, [lerp(a[0], z[0], v), lerp(a[1], z[1], v)])).then(() => put(i)); k.sfx('drop'); k.save(true); total(); }
            });
        });
        total();
        return {
            read: () => k.code, total,
            wrong: () => Promise.all(fs.map(n => k.shake(n, 4))),
            right: async () => { k.burst(129, 140, '#ffd87a', 26, 150); await k.wait(850); }
        };
    },

    /* ─── Le tourne-disque ─── */
    tournedisque(k) {
        const s = k.s, T0 = 168, C = [200, 178], tau = () => 60 + s.f * 2;
        k.bg(`${wood('woodD', 'H', .45)}<g filter="url(#sh)"><rect x="14" y="10" width="372" height="336" rx="16" fill="#3a3f46"/></g><circle cx="200" cy="178" r="162" fill="#1a1d21"/>${VIG}`);
        const disc = `<g id="dk"><circle r="154" fill="#0c0d10" opacity=".0"/>${range(4, i => { const a = i * 90, [x, y] = polar(0, 0, 101, a - 90); return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${a})">${digit(k.code[i], 0, 0, 78, 'stroke="#fff" stroke-width="12"')}</g>`; }).join('')}<path d="${starPath(...polar(0, 0, 112, -135), 15)}" fill="#ff5a4a"/><path d="M${at(polar(0, 0, 146, -128))}A146 146 0 0 1 ${at(polar(0, 0, 146, -104))}" stroke="#ff5a4a" stroke-width="6" fill="none"/><path d="M${at(polar(0, 0, 137, -106))}L${at(polar(0, 0, 146, -100))}L${at(polar(0, 0, 155, -106))}z" fill="#ff5a4a"/></g>`;
        k.add(`<defs>${disc}</defs>`);
        k.add(`<g transform="translate(${C})"><circle r="154" fill="#0c0d10"/>${range(7, i => `<circle r="${150 - i * 14}" fill="none" stroke="#24272c" stroke-width="1.500"/>`).join('')}<g id="im">${range(6, () => '<use href="#dk" opacity=".34"/>').join('')}</g><circle r="44" fill="#e8a83a"/><circle r="40" fill="none" stroke="#a8641c" stroke-width="2"/>${txt(0, -14, '78 tours', 11, '#5a3410', 'font-weight="700"')}<circle r="6" fill="#1a1d21"/></g>
            <g><rect x="40" y="376" width="320" height="16" rx="8" fill="#0b0c0e"/>${range(21, i => `<path d="M${50 + i * 15} 400v${i % 5 ? 6 : 12}" stroke="#d8b878" stroke-width="2"/>`).join('')}</g><g fill="none" stroke="#ffd87a" stroke-width="3" stroke-linecap="round"><path d="M22 376v16M14 384h16M17 379l10 10M27 379l-10 10"/></g>`);
        const kn = k.add('<g><rect x="-30" y="-34" width="60" height="68" fill="#0000"/><g filter="url(#shS)"><rect x="-17" y="-22" width="34" height="44" rx="9" fill="url(#brass)"/><path d="M-6-12v24M0-12v24M6-12v24" stroke="#7a5216" stroke-width="2.500"/></g></g>');
        const im = [...k.$('#im').children], buf = Array(6).fill(0); let a = 40, nx = 0, f0, tk;
        const put = () => kn.setAttribute('transform', `translate(${50 + s.f * 3} 384)`);
        // l'image n'est rafraîchie qu'à chaque éclair ; la rétine garde les six derniers
        k.loop(t => { let n = 0; const e = tau() / 1000; if (nx < t - 1) nx = t; while (nx <= t && n++ < 9) { nx += e; a = mod(a + 360 * tau() / T0, 360); buf.push(a); buf.shift(); } im.forEach((u, i) => u.setAttribute('transform', `rotate(${buf[i].toFixed(1)})`)); });
        k.drag(kn, { start: () => { f0 = s.f; tk = 0; }, move: (p, d) => { s.f = Math.round(clamp(f0 + d.x / 3, 0, 100) * 4) / 4; put(); const v = s.f / 5 | 0; if (v !== tk) { tk = v; k.sfx('tick'); } } });
        put();
        return {
            read: () => Math.abs(tau() - T0) < 2.6 ? k.code : '', want: (T0 - 60) / 2,
            wrong: async () => { const f = s.f; s.f = 80; await k.wait(450); s.f = f; },
            right: async () => { const f = s.f; s.f = 54; k.burst(200, 178, '#ffd87a', 30, 180); await k.wait(850); s.f = f; }
        };
    },

    /* ─── Le carton en braille ─── */
    braille(k) {
        const s = k.s, D = ['245', '1', '12', '14', '145', '15', '124', '1245', '125', '24'], P = { 1: [-1, -1], 2: [-1, 0], 3: [-1, 1], 4: [1, -1], 5: [1, 0], 6: [1, 1] };
        k.bg(`<rect width="400" height="440" fill="#6b2f45"/>${range(12, i => `<path d="M${i * 36} 0v440" stroke="#7d3a52" stroke-width="10"/>`).join('')}${speck(.4)}${VIG}`);
        const cell = (n, x, y, z, r, on, off) => `<g transform="translate(${x} ${y})">${[1, 2, 3, 4, 5, 6].map(i => D[n].includes(i) ? on(P[i][0] * z, P[i][1] * z, r) : off(P[i][0] * z, P[i][1] * z, r)).join('')}</g>`;
        const flat = c => (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
        k.add(`<g filter="url(#sh)"><rect x="26" y="250" width="348" height="172" rx="10" fill="#fbf3e2"/></g>${txt(200, 274, 'Alphabet des doigts : les points en relief', 14, '#4a2a36', 'font-weight="700"')}${range(10, i => { const n = (i + 1) % 10, x = 62 + (i % 5) * 69, y = 312 + (i / 5 | 0) * 66; return `<rect x="${x - 29}" y="${y - 26}" width="58" height="58" rx="7" fill="#efe3c8"/>${txt(x - 14, y + 10, n, 22, '#4a2a36', 'font-weight="800"')}${cell(n, x + 13, y + 2, 8, 4.6, flat('#4a2a36'), flat('#d8c8a4'))}`; }).join('')}`);
        const bump = (x, y, r) => `<circle cx="${x + 2}" cy="${y + 3}" r="${r + 1}" fill="#a88a5a" opacity=".7"/><circle cx="${x}" cy="${y}" r="${r}" fill="#fff8e4"/><circle cx="${x - 2}" cy="${y - 2.500}" r="${r * .45}" fill="#fff"/>`;
        const dent = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#a88a5a"/><circle cx="${x + 1.500}" cy="${y + 2}" r="${r * .82}" fill="#cdb482"/>`;
        const mark = (x, y) => `<circle cx="${x}" cy="${y}" r="1.600" fill="#c2a878"/>`;
        const face = f => `<g transform="scale(${f ? 1 : -1} 1)"><rect x="-168" y="-88" width="336" height="176" rx="10" fill="${f ? '#ecdcb8' : '#dcc89c'}"/><rect x="-168" y="-88" width="336" height="176" rx="10" fill="none" stroke="#a88a5a" stroke-width="2"/>${txt(0, -58, 'COFFRE N°', 17, f ? '#4a2a36' : '#b89a6a', 'font-weight="800" letter-spacing="3"')}${range(4, i => cell(k.code[i], -117 + i * 78, 16, 17, 8.500, f ? bump : dent, mark)).join('')}</g>`;
        const cd = k.add('<g><g></g></g>'), inn = cd.firstChild; let busy = false;
        const put = z => { cd.setAttribute('transform', `translate(200 124) scale(${z} 1)`); };
        const draw = () => { inn.innerHTML = `<ellipse cy="94" rx="150" ry="9" fill="#0004"/>${face(s.f)}`; };
        k.tap(cd, async () => { if (busy) return; busy = true; k.sfx('slide'); s.f = 1 - s.f; k.save(true); await k.tween(170, v => put(1 - v + .02)); draw(); await k.tween(190, v => put(v + .02 * (1 - v))); put(1); k.sfx('drop'); busy = false; });
        draw(); put(1);
        return {
            read: () => s.f ? k.code : '',
            wrong: () => k.shake(cd, 7),
            right: async () => { if (!s.f) { s.f = 1; draw(); s.f = 0; } k.burst(200, 130, '#ffe9b0', 28, 170); await k.wait(850); }
        };
    },

    /* ─── Le ruban du messager ─── */
    scytale(k) {
        const s = k.s, N = 10, HH = 20, W0 = 206, wd = y => lerp(128, 262, clamp((y - 20) / 400, 0, 1)), Y0 = 20 + (W0 - 128) / 134 * 400;
        k.bg(`<rect width="400" height="440" fill="#c9a673"/>${range(5, i => `<path d="M0 ${60 + i * 84}q100-22 200 0t200 0" stroke="#b8935c" stroke-width="16" fill="none"/>`).join('')}${speck(.4)}${VIG}`);
        k.add(`<g><g filter="url(#sh)"><path d="M136 14h128l67 412H69z" fill="url(#woodD)"/></g><path d="M136 14h30L128 426H69z" fill="#fff" opacity=".08"/><path d="M240 14h24l67 412h-58z" fill="#000" opacity=".25"/><ellipse cx="200" cy="14" rx="64" ry="9" fill="#7a4f2a"/></g>
            <defs><g id="msg"><rect x="-300" y="-120" width="600" height="240" fill="#f2e6c6"/>${range(3, i => digit(k.code[i], -64 + i * 64, 0, 122, 'stroke="#7a2418" stroke-width="17"')).join('')}</g><clipPath id="st"><rect id="sr" x="-100" width="200" height="${HH + .6}"/></clipPath></defs>`);
        const rb = k.add('<g><g></g><rect x="-150" y="-112" width="300" height="224" fill="#0000"/></g>'), inn = rb.firstChild;
        const draw = () => {
            const w = wd(s.y), h = w / 2, d = (w - W0) * 1.15;                  // plus le bâton est épais, plus chaque tour décale le suivant
            k.$('#sr').setAttribute('x', -h); k.$('#sr').setAttribute('width', w);
            rb.setAttribute('transform', `translate(200 ${s.y})`);
            inn.innerHTML = `<rect x="${-h - 2}" y="${-N * HH / 2 + 4}" width="${w + 4}" height="${N * HH + 6}" rx="6" fill="#0004"/>` + range(N, i => { const y = (i - N / 2) * HH; return `<g transform="translate(0 ${y})"><g clip-path="url(#st)"><use href="#msg" x="${((i - (N - 1) / 2) * d).toFixed(1)}" y="${-y}"/></g><path d="M${-h} 0h${w}" stroke="#a88a56" stroke-width="1.300"/><rect x="${-h}" width="${w * .13}" height="${HH}" fill="#000" opacity=".16"/><rect x="${h - w * .2}" width="${w * .2}" height="${HH}" fill="#000" opacity=".22"/></g>`; }).join('');
        };
        let y0;
        k.drag(rb, { start: () => { y0 = s.y; k.sfx('pick'); }, move: (p, d) => { s.y = Math.round(clamp(y0 + d.y, 122, 326) * 2) / 2; draw(); }, end: () => k.sfx('drop') });
        draw();
        return {
            read: () => Math.abs(s.y - Y0) < 5 ? k.code : '', Y0,
            wrong: () => k.shake(rb, 7),
            right: async () => { const a = s.y; await k.tween(300, v => { s.y = lerp(a, Y0, v); draw(); }); s.y = a; k.burst(200, Y0, '#ffe9b0', 28, 170); await k.wait(800); }
        };
    },

    /* ─── Le disque chiffré ─── */
    cesar(k) {
        const s = k.s, C = [200, 176], AL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', K = k.level.shift, enc = w => [...w].map(c => AL[(AL.indexOf(c) + K) % 26]).join('');
        k.bg(`<rect width="400" height="440" fill="#2f3a2e"/>${range(12, i => `<path d="M${i * 40 - 40} 0l80 440" stroke="#374536" stroke-width="12"/>`).join('')}${speck(.4)}${VIG}`);
        const ring = (r, z, c, bold) => range(26, i => { const [x, y] = polar(0, 0, r, i * 360 / 26 - 90); return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(i * 360 / 26).toFixed(2)})">${txt(0, z * .36, AL[i], z, c, `font-weight="${bold}"`)}</g>`; }).join('');
        const sep = (a, b, c) => range(26, i => `<path d="M${at(polar(0, 0, a, (i + .5) * 360 / 26 - 90))}L${at(polar(0, 0, b, (i + .5) * 360 / 26 - 90))}" stroke="${c}" stroke-width="1.500"/>`).join('');
        k.add(`<g transform="translate(${C})"><g filter="url(#sh)"><circle r="168" fill="#a8322a"/></g><circle r="168" fill="none" stroke="#e6bd68" stroke-width="4"/>${sep(130, 166, '#d86a5a')}${ring(148, 21, '#fff2dc', 800)}</g>`);
        const dk = k.add(`<g><g class="t"><circle r="128" fill="#e9dcb8"/><circle r="128" fill="none" stroke="#8a6a34" stroke-width="3"/>${sep(92, 126, '#c2ab78')}${ring(109, 21, '#28493a', 800)}<circle r="90" fill="#28493a"/><circle r="90" fill="none" stroke="#e6bd68" stroke-width="3"/>${range(12, i => { const [x, y] = polar(0, 0, 74, i * 30); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5" fill="#1c352a"/>`; }).join('')}<circle r="34" fill="url(#brass)"/><path d="M0-24V24M-24 0H24" stroke="#7a5216" stroke-width="5" stroke-linecap="round"/></g></g>`), t = dk.firstChild;
        k.add(`<g pointer-events="none"><g filter="url(#sh)"><path d="M18 362l364-6 2 74-366 4z" fill="#f6efdc"/></g><rect x="30" y="374" width="7" height="48" rx="3" fill="#a8322a"/>${k.level.words.map((w, i) => txt(100 + i * 112, 407, enc(w), 27, '#a8322a', 'font-weight="800" letter-spacing="4"')).join('')}</g>`);
        const draw = () => { dk.setAttribute('transform', `translate(${C})`); t.setAttribute('transform', `rotate(${s.r})`); };
        let f, tk;
        spin(k, dk, C, () => { f = s.r; tk = 0; k.sfx('pick'); }, d => { s.r = Math.round((f + d) * 10) / 10; const v = Math.round(d / 13.85); if (v !== tk) { tk = v; k.sfx('tick'); } draw(); }, () => { s.r = Math.round(mod(s.r, 360) * 10) / 10; k.sfx('drop'); });
        draw();
        return {
            read: () => Math.abs(mod(s.r - K * 360 / 26 + 180, 360) - 180) < 5 ? k.code : '', want: K * 360 / 26, C,
            wrong: () => k.shake(dk, 6),
            right: async () => { k.burst(200, 176, '#e6bd68', 30, 180); await k.wait(850); }
        };
    },

    /* ─── Le compteur ─── */
    compteur(k) {
        const s = k.s, V = +k.code, dial = (n, dir, r, hot) => `<circle r="${r}" fill="#fbf7ea" stroke="#3a3f46" stroke-width="4"/>${range(10, i => { const a = dir * i * 36 - 90, [x, y] = polar(0, 0, r - 13, a), [u, v] = polar(0, 0, r - 2, a), [p, q] = polar(0, 0, r - 6, a); return `<path d="M${at([u, v])}L${at([p, q])}" stroke="#3a3f46" stroke-width="2"/>${txt(x.toFixed(1), (y + 4.6).toFixed(1), i, r > 38 ? 13.5 : 12.5, '#22272d', 'font-weight="700"')}`; }).join('')}<g class="nd"><path d="M-4 6L0-${r - 18}L4 6z" fill="${hot ? '#d8342a' : '#22272d'}"/><circle r="5.500" fill="${hot ? '#d8342a' : '#22272d'}"/></g>`;
        k.bg(`<rect width="400" height="440" fill="#7f8a84"/>${range(8, i => `<path d="M0 ${i * 58}h400${range(5, j => `M${j * 96 + (i % 2) * 48} ${i * 58}v58`).join('')}" stroke="#6b7670" stroke-width="3" fill="none"/>`).join('')}${speck(.4)}${VIG}`);
        const X = [74, 166, 258];
        k.add(`<g><g filter="url(#sh)"><rect x="16" y="16" width="368" height="176" rx="20" fill="#3f6f5a"/><rect x="26" y="26" width="348" height="156" rx="14" fill="#dfe6df"/></g>${txt(180, 52, 'COMPTEUR D\'ESSAI', 14, '#3f6f5a', 'font-weight="800" letter-spacing="2"')}<rect x="314" y="92" width="54" height="44" rx="6" fill="#16191d"/><g id="odo"></g></g>`);
        const ds = X.map((x, i) => k.add(`<g transform="translate(${x} 116)">${dial(i, i === 1 ? -1 : 1, 42, i === 2)}${i === 2 ? '<circle r="50" fill="#0000"/>' : ''}</g>`));
        const XP = [66, 156, 246, 336], P10 = [1000, 100, 10, 1];
        k.add(`<g transform="rotate(-1.500 200 324)"><g filter="url(#sh)"><rect x="8" y="216" width="384" height="206" fill="#f6f3ea"/></g><rect x="18" y="226" width="364" height="150" fill="#4a6a78"/><rect x="18" y="226" width="364" height="150" fill="url(#gloss)" opacity=".3"/>${XP.map((x, i) => `<g transform="translate(${x} 301)">${dial(i, i % 2 ? 1 : -1, 41, 0).replace('class="nd"', `transform="rotate(${((i % 2 ? 1 : -1) * 36 * (V / P10[i] % 10)).toFixed(1)})"`)}</g>`).join('')}${txt(200, 405, 'Relevé du locataire', 18, '#3a4650', 'font-weight="700" font-style="italic"')}</g>`);
        const draw = () => { [100, 10, 1].forEach((p, i) => ds[i].querySelector('.nd').setAttribute('transform', `rotate(${((i === 1 ? -1 : 1) * 36 * (s.v / p % 10)).toFixed(1)})`)); k.$('#odo').innerHTML = txt(341, 122, String(Math.floor(s.v) % 1000).padStart(3, '0'), 23, '#ffd87a', 'font-weight="800" letter-spacing="1"'); };
        let f, tk;
        spin(k, ds[2], [258, 116], () => { f = s.v; tk = Math.floor(f); }, d => { s.v = Math.round(mod(f + d / 36, 1000) * 100) / 100; const v = Math.floor(s.v); if (v !== tk) { tk = v; k.sfx('tick'); } draw(); });
        draw();
        return {
            read: () => k.code,
            wrong: () => Promise.all(ds.map(n => k.shake(n, 4))),
            right: async () => { k.burst(200, 300, '#ffd87a', 28, 170); await k.wait(850); }
        };
    },

    /* ─── Combien de cubes ? ─── */
    cubes(k) {
        const s = k.s, Z = 38, TILT = .6, PL = k.level.piles, X = [70, 200, 330], COL = [['#ff9a5a', '#e0703a', '#b8501f'], ['#6ac0e8', '#3f97c4', '#28709a'], ['#a8d86a', '#7fb544', '#5a8c2a']];
        k.bg(`<rect width="400" height="440" fill="#39465c"/><path d="M0 300h400v140H0z" fill="#2c374a"/>${range(7, i => `<path d="M${i * 66} 300l${(i - 3) * 26} 140" stroke="#25303f" stroke-width="3"/>`).join('')}${speck(.3)}${VIG}`);
        const gs = PL.map((_, i) => k.add(`<g transform="translate(${X[i]} 268)"></g>`));
        k.add(`<g pointer-events="none">${X.map((x, i) => `<g filter="url(#shS)"><path d="M${x - 24} 350h48v36h-48z" fill="#f3ead2"/></g>${range(i + 1, j => `<path d="M${x + (j - i / 2) * 9} 359v18" stroke="#39465c" stroke-width="4.500" stroke-linecap="round"/>`).join('')}`).join('')}<g transform="translate(200 416)" fill="none" stroke="#c8d4e6" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" opacity=".7"><path d="M-46-4q46 18 92 0M-38-13l-9 9 11 7M38-13l9 9-11 7"/></g></g>`);
        const hit = k.add('<rect width="400" height="440" fill="#0000"/>');
        const draw = () => {
            const c = Math.cos(s.r * RAD), n = Math.sin(s.r * RAD), st = Math.sin(TILT), ct = Math.cos(TILT);
            const pr = (x, y, z) => [(x * c - z * n) * Z, ((x * n + z * c) * st - y * ct) * Z];
            PL.forEach((h, pi) => {
                const m = h.length, l = h[0].length, cu = []; h.forEach((row, z) => row.forEach((v, x) => range(v, y => cu.push([x - l / 2, y, z - m / 2]))));
                cu.sort((a, b) => ((a[0] + .5) * n + (a[2] + .5) * c) - ((b[0] + .5) * n + (b[2] + .5) * c) || a[1] - b[1]);
                const poly = (p, f) => `<path d="M${p.map(q => at(pr(...q))).join('L')}z" fill="${f}" stroke="#1c2432" stroke-width="1.800" stroke-linejoin="round"/>`, [T, A, B] = COL[pi], g = [];
                const b = Math.max(m, l) / 2 + .35; g.push(`<path d="M${[[-b, 0, -b], [b, 0, -b], [b, 0, b], [-b, 0, b]].map(q => at(pr(...q))).join('L')}z" fill="#5c6c86" stroke="#1c2432" stroke-width="2" stroke-linejoin="round"/>`);
                for (const [x, y, z] of cu) {
                    if (c > 0) g.push(poly([[x, y, z + 1], [x + 1, y, z + 1], [x + 1, y + 1, z + 1], [x, y + 1, z + 1]], A)); if (c < 0) g.push(poly([[x, y, z], [x + 1, y, z], [x + 1, y + 1, z], [x, y + 1, z]], A));
                    if (n > 0) g.push(poly([[x + 1, y, z], [x + 1, y, z + 1], [x + 1, y + 1, z + 1], [x + 1, y + 1, z]], B)); if (n < 0) g.push(poly([[x, y, z], [x, y, z + 1], [x, y + 1, z + 1], [x, y + 1, z]], B));
                    g.push(poly([[x, y + 1, z], [x + 1, y + 1, z], [x + 1, y + 1, z + 1], [x, y + 1, z + 1]], T));
                }
                gs[pi].innerHTML = g.join('');
            });
        };
        let f; k.drag(hit, { start: () => { f = s.r; k.sfx('pick'); }, move: (p, d) => { s.r = Math.round((f - d.x * .8) * 10) / 10; draw(); }, end: () => { s.r = Math.round(mod(s.r, 360) * 10) / 10; k.sfx('drop'); } });
        draw();
        return {
            read: () => PL.map(h => h.flat().reduce((a, b) => a + b, 0)).join(''),
            wrong: () => Promise.all(gs.map(n => k.shake(n, 5))),
            right: async () => { const a = s.r; await k.tween(900, v => { s.r = a + 360 * v; draw(); }); s.r = a; draw(); k.burst(200, 210, '#ffd166', 28, 170); await k.wait(400); }
        };
    },

    /* ─── La boîte à musique ─── */
    musique(k) {
        const F = [262, 294, 330, 349, 392, 440, 494, 523], COL = ['#e2503f', '#f08a3a', '#f0c23a', '#8fc24a', '#3fae8a', '#3f8fd0', '#6a62c8', '#b052b0'];
        k.bg(`<rect width="400" height="440" fill="#4a3558"/>${range(7, i => `<path d="M0 ${i * 66}h400" stroke="#543e64" stroke-width="22"/>`).join('')}${speck(.35)}${VIG}`);
        const bx = k.add(`<g><g filter="url(#sh)"><path d="M70 34h200v104H70z" fill="url(#woodM)"/><path d="M58 22h224v18H58z" fill="#c8925a"/></g><rect x="86" y="52" width="168" height="50" rx="6" fill="#1c1220"/><g id="cy"></g><rect x="86" y="52" width="168" height="50" rx="6" fill="none" stroke="#e6bd68" stroke-width="4"/>${range(4, i => `<circle class="lp" cx="${128 + i * 28}" cy="121" r="6.500" fill="#3a2418"/>`).join('')}<g id="ck" transform="translate(300 84)"><circle r="46" fill="#0000"/><path d="M-22 0H4v-30" stroke="url(#steel)" stroke-width="9" fill="none" stroke-linejoin="round"/><circle cx="4" cy="-34" r="13" fill="#e2503f"/><path d="M24-22a30 30 0 0 1 2 38m-9-5 8 6 7-8" stroke="#ffd87a" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g></g>`);
        k.add(`<g><rect x="20" y="158" width="360" height="76" rx="12" fill="#1a1220"/><rect x="20" y="158" width="360" height="76" rx="12" fill="none" stroke="#8a76a0" stroke-width="3"/><path d="M34 196h332" stroke="#ffffff14" stroke-width="2"/><path id="wv" fill="none" stroke="#ffd87a" stroke-width="3.500" stroke-linecap="round"/></g>`);
        const bars = F.map((_, i) => k.add(`<g><g filter="url(#shS)"><rect x="${22 + i * 45}" y="${254 + i * 6}" width="40" height="${166 - i * 12}" rx="8" fill="${COL[i]}"/></g><rect x="${22 + i * 45}" y="${254 + i * 6}" width="40" height="${166 - i * 12}" rx="8" fill="url(#gloss)" opacity=".35"/><circle cx="${42 + i * 45}" cy="${268 + i * 6}" r="4" fill="#0006"/><circle cx="${42 + i * 45}" cy="${406 - i * 6}" r="4" fill="#0006"/>${digit(i + 1, 42 + i * 45, 337, 40, 'stroke="#fff" stroke-width="13"')}</g>`));
        let cur = -1, amp = 0, cut = () => { }, busy = false, turn = 0, runs = 0;
        // la corde montre la note : plus elle est aiguë, plus elle fait de ventres
        const play = (i, d) => { cut(); cut = hold(F[i], d, .13); cur = i; amp = 1; };
        k.loop((t, dt) => {
            amp = Math.max(0, amp - dt * 1.5); const n = cur + 2; let d = 'M34 196';
            if (amp) for (let x = 0; x <= 332; x += 4) d += `L${34 + x} ${(196 + Math.sin(x / 332 * Math.PI * n) * 27 * amp * Math.cos(t * 42)).toFixed(1)}`; else d += 'H366';
            k.$('#wv').setAttribute('d', d);
            k.$('#cy').innerHTML = `<rect x="98" y="60" width="144" height="34" rx="4" fill="url(#brass)"/>` + range(22, i => { const a = mod(i * 47 + turn * 1.0, 360), y = Math.cos(a * RAD), v = Math.sin(a * RAD); return v > 0 ? `<circle cx="${106 + (i * 37) % 130}" cy="${(77 - y * 15).toFixed(1)}" r="1.900" fill="#5a3a10"/>` : ''; }).join('');
        }, 40);
        const lamps = k.$$('.lp');
        const tune = async () => {
            if (busy) return; busy = true; k.sfx('slide'); await wake(); await k.wait(260);
            for (const [n, c] of [...k.code].entries()) { lamps.forEach((l, i) => l.setAttribute('fill', i === n ? '#ffd87a' : '#3a2418')); play(c - 1, .5); await Promise.all([k.wait(680), k.tween(660, (_, u) => { turn += 2.2; k.$('#ck').children[1].setAttribute('transform', `rotate(${((n + u) * 180).toFixed(0)} -9 0)`); }, t => t)]); }
            lamps.forEach(l => l.setAttribute('fill', '#3a2418')); busy = false; runs++;
        };
        k.tap(k.$('#ck'), tune);
        bars.forEach((b, i) => k.tap(b, async () => { await wake(); play(i, .5); k.tween(160, v => b.setAttribute('transform', `translate(0 ${(3 * Math.sin(v * Math.PI)).toFixed(1)})`)); }));
        return {
            read: () => k.code, runs: () => runs,
            wrong: async () => { hold(150, .4, .1); await k.shake(bx, 6); },
            right: async () => { for (const c of k.code) { hold(F[c - 1], .16, .1); cur = c - 1; amp = 1; await k.wait(170); } k.burst(170, 80, '#ffd87a', 26, 150); await k.wait(600); }
        };
    },

    /* ─── Les quatre leviers ─── */
    leviers(k) {
        const s = k.s, WT = k.level.weights, CARDS = k.level.cards, X = [46, 109, 172, 235];
        k.bg(`<rect width="400" height="440" fill="#4d3a2a"/>${speck(.5)}<g filter="url(#sh)"><rect x="14" y="14" width="372" height="258" rx="14" fill="#7d8a92"/></g>${[[28, 28], [372, 28], [28, 258], [372, 258]].map(q => `<circle cx="${q[0]}" cy="${q[1]}" r="5" fill="#4d5860"/>`).join('')}${VIG}`);
        k.add(`<g transform="translate(332 104)"><circle r="46" fill="#2a3036"/><circle r="41" fill="#fbf7ea"/>${range(10, i => { const [x, y] = polar(0, 0, 30, -210 + i * 26.6), [u, v] = polar(0, 0, 40, -210 + i * 26.6), [p, q] = polar(0, 0, 36, -210 + i * 26.6); return `<path d="M${at([u, v])}L${at([p, q])}" stroke="#22272d" stroke-width="2"/>${txt(x.toFixed(1), (y + 4).toFixed(1), i, 11.5, '#22272d', 'font-weight="700"')}`; }).join('')}<g id="ng"><path d="M-3 7L0-25L3 7z" fill="#d8342a"/><circle r="5" fill="#d8342a"/></g></g>
            <g>${X.map(x => `<rect x="${x - 13}" y="60" width="26" height="150" rx="13" fill="#1c2126"/><path d="M${x - 24} 84h-6M${x - 24} 186h-6" stroke="#dfe6ea" stroke-width="3"/>`).join('')}</g>${txt(332, 184, 'Un seul levier', 12.5, '#1c2126', 'font-weight="700"')}${txt(332, 200, 'à la fois', 12.5, '#1c2126', 'font-weight="700"')}
            <g>${CARDS.map((c, i) => `<g transform="translate(${56 + i * 96} 356) rotate(${[-3, 2, -1, 3][i]})"><g filter="url(#shS)"><rect x="-43" y="-62" width="86" height="124" rx="5" fill="#f6eed8"/></g>${range(i + 1, j => `<circle cx="${(j - i / 2) * 11}" cy="-47" r="3.500" fill="#a8541c"/>`).join('')}${range(4, j => `<rect x="${-34 + j * 18.500}" y="-34" width="12" height="56" rx="6" fill="#d8c8a0"/><circle cx="${-28 + j * 18.500}" cy="${c.includes(j) ? 14 : -26}" r="8" fill="${c.includes(j) ? '#d8342a' : '#6b7680'}"/>`).join('')}<path d="M-14 46h28" stroke="#4d3a2a" stroke-width="3"/></g>`).join('')}</g>`);
        const lv = X.map(x => k.add(`<g><rect x="-34" y="-34" width="68" height="68" fill="#0000"/><g filter="url(#shS)"><rect x="-26" y="-13" width="52" height="26" rx="13" fill="#d8342a"/><path d="M-16-6h32" stroke="#fff" stroke-width="4" opacity=".5" stroke-linecap="round"/></g></g>`));
        const y = X.map((_, i) => s.k === i ? 1 : 0); let nd = s.k < 0 ? 0 : WT[s.k];
        const put = i => lv[i].setAttribute('transform', `translate(${X[i]} ${84 + y[i] * 102})`), needle = () => k.$('#ng').setAttribute('transform', `rotate(${(-120 + nd * 26.6).toFixed(1)})`);
        const gauge = () => { const a = nd, b = s.k < 0 ? 0 : WT[s.k]; k.tween(420, (_, u) => { nd = b + (a - b) * Math.exp(-6 * u) * Math.cos(11 * u); if (u === 1) nd = b; needle(); }); };
        const go = (i, to) => { const a = y[i]; return k.tween(200, v => { y[i] = lerp(a, to, v); put(i); }); };
        X.forEach((_, i) => {
            put(i); let a;
            const set = down => { if (down && s.k >= 0 && s.k !== i) go(s.k, 0); if (down) s.k = i; else if (s.k === i) s.k = -1; go(i, down ? 1 : 0); k.sfx('drop'); k.save(true); gauge(); };
            k.drag(lv[i], { start: () => { a = y[i]; k.sfx('pick'); }, move: (p, d) => { y[i] = clamp(a + d.y / 102, 0, 1); put(i); }, end: (p, tap) => set(tap ? a < .5 : y[i] > .5) });
        });
        needle();
        return {
            read: () => CARDS.map(c => c.reduce((a, j) => a + WT[j], 0)).join(''), gauge: () => Math.round(nd),
            wrong: () => Promise.all(lv.map(n => k.shake(n, 5))),
            right: async () => { k.burst(332, 104, '#ffd87a', 26, 150); await k.wait(850); }
        };
    }
};
