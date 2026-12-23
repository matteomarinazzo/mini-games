import { digit, txt, clamp, lerp, range, seeded, starPath, wood, speck, VIG, tone, noise } from '../core/kit.js';

const B = 'font-weight="800"';
const FONT = ['111101101101111', '010110010010111', '111001111100111', '111001011001111', '101101111001001', '111100111001111', '111100111101111', '111001010010010', '111101111101111', '111101111001111'];

export default {
    /* ─── Les suspects ─── */
    suspects(k) {
        const s = k.s, F = k.level.faces, N = k.level.numbers, X = i => 50 + (i % 4) * 100, Y = i => 54 + (i / 4 | 0) * 100, SK = ['#f2c9a0', '#d89a6a', '#f6d8b8', '#a8704a'], HC = ['', '#4a2f1c', '#e8c050', '#c8562a'];
        const hatA = h => h === 1 ? '<path d="M-23-13q0-20 23-20t23 20z" fill="#3f7fd0"/><path d="M4-15h28q2 6-6 6H4z" fill="#2a5a9a"/>' : h === 2 ? '<path d="M-17-15v-7q0-15 17-15t17 15v7z" fill="#2a2a32"/><path d="M-28-15h56" stroke="#2a2a32" stroke-width="6" stroke-linecap="round"/><path d="M-17-19h34" stroke="#c8402a" stroke-width="4"/>' : '';
        const glA = '<g fill="#cfe6f4" fill-opacity=".55" stroke="#1c1c22" stroke-width="2.800"><circle cx="-9" cy="-1" r="7.500"/><circle cx="9" cy="-1" r="7.500"/><path d="M-2-1h4M-17-2h-5M17-2h5"/></g>', moA = c => `<path d="M0 9q-7-6-15 3 9 5 15 0 6 5 15 0-8-9-15-3z" fill="${c}"/>`, beA = c => `<path d="M-22 2q0 30 22 31 22-1 22-31-3 13-11 13-11-5-22 0-8 0-11-13z" fill="${c}"/>`;
        const face = ([h, g, m, b, c], i) => { const hc = HC[c] || '#6b5a4a'; return `<path d="M-30 42q2-20 30-20t30 20z" fill="${['#5a8a6a', '#8a5a7a', '#c8903a', '#4a6a9a'][i % 4]}"/>${c ? `<path d="M-25 6q-4-38 25-38t25 38z" fill="${hc}"/>` : ''}<ellipse rx="22" ry="26" cy="2" fill="${SK[(i * 3 + 1) % 4]}"/>${c ? `<path d="M-22-6q2-20 22-20t22 20q-10-10-22-9t-22 9z" fill="${hc}"/>` : ''}${b ? beA(hc) : ''}<circle cx="-9" cy="-1" r="2.600" fill="#1c1c22"/><circle cx="9" cy="-1" r="2.600" fill="#1c1c22"/><path d="M-6 17q6 4 12 0" stroke="#7a3a2a" stroke-width="2.500" fill="none" stroke-linecap="round"/>${m ? moA(hc) : ''}${g ? glA : ''}${hatA(h)}`; };
        k.bg(`<rect width="400" height="440" fill="#7a5a3a"/>${range(20, i => `<path d="M0 ${i * 23}h400" stroke="#6e5032" stroke-width="2"/>`).join('')}${speck(.4)}${VIG}<g filter="url(#sh)"><rect x="6" y="318" width="388" height="114" rx="10" fill="#e9dcc0"/></g>`);
        const ic = { h1: hatA(1), h2: hatA(2), h0: hatA(2), g: glA, m: moA('#4a2f1c'), b: beA('#4a2f1c') };
        k.add(`<g>${k.level.clues.map((c, i) => `<g transform="translate(${70 + i * 130} 375)"><rect x="-58" y="-48" width="116" height="96" rx="8" fill="#fffaf0" stroke="#c8b48a" stroke-width="2"/>${range(i + 1, j => `<circle cx="${(j - i / 2) * 11}" cy="-36" r="3.500" fill="#a8541c"/>`).join('')}${c.map(([t, y], j) => `<g transform="translate(${(j - 1) * 37} ${t[0] === 'h' ? 21 : t === 'b' ? -5 : 6}) scale(${t === 'm' ? 1 : .62})">${ic[t]}</g>${y ? '' : `<path d="M${(j - 1) * 37 - 14} 24l28-34" stroke="#d8342a" stroke-width="4.500" stroke-linecap="round"/>`}`).join('')}</g>`).join('')}</g>`);
        const cs = F.map((f, i) => k.add(`<g transform="translate(${X(i)} ${Y(i)})"><g class="f"></g></g>`));
        const draw = i => { cs[i].firstChild.innerHTML = s.d[i] === '1' ? '<g filter="url(#shS)"><rect x="-44" y="-46" width="88" height="94" rx="8" fill="#5a4028"/></g><path d="M-30-32h60v66h-60z" fill="none" stroke="#7a5a3a" stroke-width="3"/>' : `<g filter="url(#shS)"><rect x="-44" y="-46" width="88" height="94" rx="8" fill="#cfe0ea"/></g><g transform="translate(0 -5) scale(.920)">${face(F[i], i)}</g><rect x="-17" y="22" width="34" height="24" rx="5" fill="#fff" stroke="#22303a" stroke-width="2.500"/>${txt(0, 41, N[i], 19, '#22303a', B)}`; };
        cs.forEach((n, i) => { draw(i); k.tap(n, () => { s.d = s.d.slice(0, i) + (1 - s.d[i]) + s.d.slice(i + 1); k.sfx('drop'); k.tween(90, v => n.firstChild.setAttribute('transform', `scale(${1 - v * .9} 1)`)).then(() => { draw(i); return k.tween(110, v => n.firstChild.setAttribute('transform', `scale(${.1 + v * .9} 1)`)); }); }); });
        const fit = (f, [t, y]) => (t === 'h1' ? f[0] === 1 : t === 'h2' ? f[0] === 2 : t === 'h0' ? f[0] > 0 : t === 'g' ? !!f[1] : t === 'm' ? !!f[2] : !!f[3]) === !!y;
        return {
            read: () => k.level.clues.map(c => { const o = F.map((f, i) => i).filter(i => c.every(q => fit(F[i], q))); return o.length === 1 ? N[o[0]] : '?'; }).join(''), at: i => [X(i), Y(i)],
            wrong: () => Promise.all(cs.map((n, i) => i % 3 ? 0 : k.shake(n, 5))),
            right: async () => { k.burst(200, 180, '#ffd87a', 30, 190); await k.wait(850); }
        };
    },

    /* ─── Les poupées russes ─── */
    poupees(k) {
        const s = k.s, SZ = [1, .78, .59, .43], X = [84, 206, 298, 361], BY = 392, COL = [['#d8342a', '#f0c23a'], ['#2f7a9a', '#ffb070'], ['#4a8f3a', '#ffe07a'], ['#8a4ab0', '#ffc0d8']], NUM = [...k.code].reverse();
        k.bg(`<rect width="400" height="440" fill="#e9c9a4"/>${range(9, i => range(9, j => `<circle cx="${i * 50 + (j % 2) * 25}" cy="${j * 44}" r="7" fill="#e2bd92"/>`).join('')).join('')}${speck(.2)}${VIG}<g filter="url(#sh)"><rect y="392" width="400" height="26" fill="url(#woodM)"/></g>`);
        k.add(`<g transform="translate(200 40)"><rect x="-86" y="-26" width="172" height="52" rx="14" fill="#fffaf0" opacity=".9"/>${range(4, i => `<ellipse cx="${-58 + i * 26}" cy="${10 - i * 4}" rx="${5 + i * 2}" ry="${8 + i * 4}" fill="#8a4a2a"/>`).join('')}<path d="M46 0h28m-9-8 9 8-9 8" stroke="#8a4a2a" stroke-width="4.500" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>`);
        // corps : 200 de haut, base en y = 0 ; coupe en y = -92
        const body = 'M-58-92Q-62-30-40 0H40Q62-30 58-92z', head = 'M-58-92Q-54-128-36-140-46-200 0-200T36-140Q54-128 58-92z';
        const skin = (i, back) => { const [a, b] = COL[i]; return back ? [`<path d="${body}" fill="${a}"/><circle cy="-48" r="30" fill="#fffaf0"/>${digit(NUM[i], 0, -48, 42, `stroke="${a}" stroke-width="15"`)}`, `<path d="${head}" fill="${a}"/><path d="M-20-180q20 14 40 0M-28-150q28 18 56 0" stroke="${b}" stroke-width="5" fill="none"/>`]
            : [`<path d="${body}" fill="${a}"/><path d="M-34-90Q-34-24 0-14 34-24 34-90z" fill="${b}"/>${range(5, j => `<circle cx="${Math.cos(j * 1.257) * 13}" cy="${-56 + Math.sin(j * 1.257) * 13}" r="9" fill="#fff"/>`).join('')}<circle cy="-56" r="8" fill="${a}"/>`, `<path d="${head}" fill="${a}"/><circle cy="-158" r="28" fill="#ffe2c4"/><path d="M-28-160q4-28 28-28t28 28q-14-18-28-18t-28 18z" fill="#5a3218"/><circle cx="-10" cy="-156" r="3.500" fill="#222"/><circle cx="10" cy="-156" r="3.500" fill="#222"/><circle cx="-17" cy="-147" r="5" fill="#ff9a8a"/><circle cx="17" cy="-147" r="5" fill="#ff9a8a"/><path d="M-7-142q7 6 14 0" stroke="#c8302a" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M-22-112q22 12 44 0" stroke="${b}" stroke-width="6" fill="none" stroke-linecap="round"/>`]; };
        const ns = range(4, i => k.add(`<g><g class="b" filter="url(#shS)"></g><g class="h" filter="url(#shS)"></g><rect x="-64" y="-206" width="128" height="212" fill="#0000"/></g>`));
        const face = i => { const [b, h] = skin(i, s.t[i]); ns[i].children[0].innerHTML = b; ns[i].children[1].innerHTML = `${h}<path d="M-58-92h116" stroke="#0004" stroke-width="4"/>`; };
        const put = (i, x = X[i], y = BY, w = 1) => ns[i].setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(SZ[i] * w).toFixed(3)} ${SZ[i]})`), lift = (i, y) => ns[i].children[1].setAttribute('transform', `translate(0 ${y})`);
        const vis = () => ns.forEach((n, i) => { n.style.display = i <= s.n ? '' : 'none'; }); let busy = false;
        ns.forEach((n, i) => {
            face(i); put(i); let y = 0; const can = () => i === s.n && i < 3;
            k.drag(n, { when: () => !busy, start: () => { y = 0; k.sfx('pick'); }, move: (p, d) => { if (can()) lift(i, y = clamp(d.y / SZ[i], -70, 0)); }, end: async (p, tap) => {
                busy = true;
                if (tap) { lift(i, 0); await k.tween(120, v => put(i, X[i], BY, 1 - v * .95)); s.t[i] = 1 - s.t[i]; face(i); await k.tween(140, v => put(i, X[i], BY, .05 + v * .95)); put(i); }
                else if (can() && y < -34) { noise(.12, .1, 500, 1); s.n++; vis(); const a = s.n; await k.tween(420, v => put(a, lerp(X[i], X[a], v), BY - 92 * SZ[i] * (1 - v) - Math.sin(v * Math.PI) * 90)); put(a); const f = y; await k.tween(150, v => lift(i, f * (1 - v))); k.sfx('drop'); }
                else { const f = y; await k.tween(120, v => lift(i, f * (1 - v))); }
                busy = false;
            } });
        });
        vis();
        return {
            read: () => s.n === 3 ? NUM.map(d => d).reverse().join('') : '', X, BY, SZ,
            wrong: () => Promise.all(ns.map(n => k.shake(n, 5))),
            right: async () => { k.burst(200, 220, '#f0c23a', 30, 190); await k.wait(850); }
        };
    },

    /* ─── L'ascenseur ─── */
    ascenseur(k) {
        const s = k.s, RM = k.level.rooms, X = [308, 358], WL = ['#c9b79a', '#8ab0c8', '#c88a7a', '#9ac08a', '#c8a85a', '#b09ac8', '#7ab8b0', '#d8a0b0', '#a8b06a', '#8a9ad0'];
        k.bg(`<rect width="400" height="440" fill="#5b5148"/>${range(12, i => `<path d="M${i * 36} 0v440" stroke="#544a42" stroke-width="16"/>`).join('')}${speck(.4)}${VIG}<g filter="url(#sh)"><rect x="14" y="84" width="248" height="344" rx="6" fill="#b08a4a"/></g><rect x="26" y="96" width="224" height="332" fill="#14110e"/>`);
        k.add(`<g><g filter="url(#shS)"><rect x="82" y="18" width="112" height="56" rx="10" fill="#1c1a18"/></g><g id="in"></g><g id="rm"></g><g id="dl"><path d="M26 96h112v332H26z" fill="url(#steelD)"/><path d="M26 96h112v332H26z" fill="#b8c2ca" opacity=".5"/><path d="M132 110v304" stroke="#5a646c" stroke-width="3"/></g><g id="dr"><path d="M138 96h112v332H138z" fill="url(#steelD)"/><path d="M138 96h112v332H138z" fill="#b8c2ca" opacity=".5"/><path d="M144 110v304" stroke="#5a646c" stroke-width="3"/></g><path d="M14 84h248v12H26v332H14zM250 96h12v332h-12z" fill="#b08a4a"/><g filter="url(#sh)"><rect x="276" y="84" width="114" height="344" rx="14" fill="#d8c9a8"/></g></g>`);
        const ar = d => `<path d="M0 22V-18M-15-4L0-20 15-4" transform="rotate(${d < 0 ? 180 : 0})" stroke="#c8402a" stroke-width="8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
        const room = () => { const [d, m] = RM[s.f], c = WL[s.f]; k.$('#rm').innerHTML = `<rect x="26" y="96" width="224" height="332" fill="${c}"/>${range(6, i => `<path d="M${46 + i * 38} 96v252" stroke="#fff" stroke-width="10" opacity=".12"/>`).join('')}<path d="M26 348h224v80H26z" fill="#8a5f38"/><path d="M26 348h224" stroke="#fff8ea" stroke-width="7"/>${d === '' ? '<g transform="translate(138 180)"><path d="M-46 30V-4L0-42 46-4v34z" fill="#fffaf0"/><path d="M-12 30V4h24v26z" fill="#8a5f38"/></g>' : `<g filter="url(#shS)"><rect x="92" y="122" width="92" height="104" rx="5" fill="#fffaf0"/></g><rect x="92" y="122" width="92" height="104" rx="5" fill="none" stroke="#7a5a30" stroke-width="7"/>${digit(d, 138, 174, 66, 'stroke="#22303a" stroke-width="15"')}`}<g transform="translate(138 296)"><g filter="url(#shS)"><path d="M-62-36H62v72H-62z" fill="#fff"/></g>${m === 0 ? '<path d="M-20-16v34M-19-16h34l-9 9 9 9h-34" fill="#3f9a5a" stroke="#3f9a5a" stroke-width="5" stroke-linejoin="round"/>' : `<g transform="translate(-22 0)">${ar(m)}</g>${txt(24, 14, Math.abs(m), 40, '#22303a', B)}`}</g>`; };
        const ind = v => { k.$('#in').innerHTML = txt(138, 60, v, 40, '#ff8a4a', B); }, door = v => { k.$('#dl').setAttribute('transform', `translate(${-108 * v} 0)`); k.$('#dr').setAttribute('transform', `translate(${108 * v} 0)`); };
        room(); ind(s.f); door(1); let busy = false;
        const bt = range(10, i => { const x = X[i % 2], y = 124 + (4 - (i / 2 | 0)) * 66, n = k.add(`<g transform="translate(${x} ${y})"><rect x="-25" y="-31" width="50" height="62" fill="#0000"/><g filter="url(#shS)"><circle class="c" r="22" fill="#fffaf0" stroke="#9a8458" stroke-width="3"/></g>${txt(0, 9, i, 25, '#3a3228', B)}</g>`); k.tap(n, () => go(i)); return n; });
        const lamp = i => bt.forEach((n, j) => n.querySelector('.c').setAttribute('fill', j === i ? '#ffd87a' : '#fffaf0'));
        const go = async i => { if (busy || i === s.f) return k.sfx('tick'); busy = true; k.sfx('key'); lamp(i); await k.tween(330, v => door(1 - v)); const d = Math.sign(i - s.f); while (s.f !== i) { s.f += d; ind(s.f); k.sfx('tick'); await k.wait(170); } k.save(true); room(); tone(990, .25, 'sine', .07); await k.tween(380, v => door(v)); lamp(-1); busy = false; };
        return {
            read: () => { let f = 0, o = ''; for (let i = 0; i < 9; i++) { const [d, m] = RM[f]; o += d; if (!m) return o; f += m; } return ''; }, btn: i => [X[i % 2], 124 + (4 - (i / 2 | 0)) * 66], busy: () => busy,
            wrong: () => k.shake(k.$('#rm'), 6),
            right: async () => { k.burst(138, 200, '#ffd87a', 30, 180); await k.wait(850); }
        };
    },

    /* ─── Le panneau d'outils ─── */
    outils(k) {
        const s = k.s, ORD = k.level.order, GOAL = k.level.goal, NUM = k.level.numbers, slots = [[88, 118], [200, 118], [312, 118]], home = i => [34 + i * 55.5, 338];
        // chaque outil : [métal, manche], centré, 150 de haut
        const T = [
            ['<path d="M-21-52a21 21 0 1 0 42 0 21 21 0 1 0-42 0zm10 0a11 11 0 1 1 22 0 11 11 0 1 1-22 0z" fill-rule="evenodd"/><path d="M-8-34H8V62Q8 74 0 74T-8 62z"/>', ''],
            ['<path d="M-20-74v20q0 20 12 24h16q12-4 12-24v-20l-11 6v18H-9v-18z"/><path d="M-8-34H8V62Q8 74 0 74T-8 62z"/>', ''],
            ['<path d="M-22-60h30q14 0 16-14-26-2-32 0h-14z"/><path d="M-22-62h20v22h-20z"/>', '<path d="M-7-42H7l3 108q0 8-10 8t-10-8z"/>'],
            ['<path d="M-24-74h48v32h-48z"/>', '<path d="M-6-42H6l4 108q0 8-10 8t-10-8z"/>'],
            ['<path d="M-5-74H5V6H-5z"/><path d="M-9-74H9l-3 12H-6z"/>', '<path d="M-10 4h20q6 30 2 62-2 8-12 8t-12-8q-4-32 2-62z"/>'],
            ['<path d="M-7-32H7V6H-7z"/><path d="M-12-40h24l-4 12H-8z"/>', '<path d="M-17 4h34q8 30 3 62-3 8-20 8t-20-8q-5-32 3-62z"/>'],
            ['<path d="M-14-20q-4-40 12-54v50zM14-20q4-40-12-54v50z"/><circle cy="-16" r="13"/>', '<path d="M-10-10q-18 30-12 78 5 9 10 2-2-44 14-72zM10-10q18 30 12 78-5 9-10 2 2-44-14-72z"/>']
        ], CLR = ['#c8a02a', '#c8402a', '#a8713a', '#b8803a', '#2f7fd0', '#3f9a5a', '#d86a2a'];
        k.bg(`<rect width="400" height="440" fill="#d9b98a"/>${range(16, i => range(10, j => `<circle cx="${12 + i * 25}" cy="${12 + j * 25}" r="3" fill="#a8855a"/>`).join('')).join('')}${speck(.35)}<path d="M0 244h400v196H0z" fill="#7a2f26"/><path d="M0 244h400v12H0z" fill="#9a4234"/>${VIG}`);
        k.add(`<g>${GOAL.map((t, i) => `<g transform="translate(${slots[i]})"><g fill="#4a3420" stroke="#4a3420" stroke-width="7" stroke-linejoin="round" opacity=".85">${T[t].join('')}</g><path d="M0-94v14" stroke="#6b7680" stroke-width="6" stroke-linecap="round"/></g>${range(i + 1, j => `<circle cx="${slots[i][0] + (j - i / 2) * 13}" cy="218" r="4.500" fill="#a8341c"/>`).join('')}`).join('')}</g>`);
        const ns = k.tokens({ html: i => { const t = ORD[i]; return `<rect x="-27" y="-80" width="54" height="162" fill="#0000"/><g filter="url(#shS)"><g fill="${t < 2 ? '#aab6c0' : '#8f9ca6'}">${T[t][0]}</g><g fill="${CLR[t]}">${T[t][1]}</g></g><circle cy="38" r="12.500" fill="#fffaf0" stroke="#22303a" stroke-width="2"/>${txt(0, 45, NUM[t], 19, '#22303a', B)}`; }, home, slots, a: s.a, r: 62 });
        return {
            read: () => range(3, j => { const i = s.a.indexOf(j); return i >= 0 && ORD[i] === GOAL[j] ? NUM[GOAL[j]] : ''; }).join(''), home, slots,
            wrong: () => Promise.all(ns.map(n => k.shake(n, 5))),
            right: async () => { k.burst(200, 118, '#ffd87a', 30, 180); await k.wait(850); }
        };
    },

    /* ─── Les plaques ─── */
    plaques(k) {
        const s = k.s, PL = k.level.plates, NL = k.level.nails, slots = range(4, i => [55 + i * 96.7, 132]), home = i => [76 + (i % 3) * 124, 300 + (i / 3 | 0) * 84];
        k.bg(`<rect width="400" height="440" fill="#3a5a4a"/><rect x="8" y="24" width="384" height="206" fill="#2c463a"/><rect x="8" y="24" width="384" height="206" fill="none" stroke="#24392f" stroke-width="6"/><path d="M0 246h400v194H0z" fill="#8a7a66"/>${range(6, i => `<path d="M0 ${252 + i * 34}h400" stroke="#7d6e5b" stroke-width="3"/>`).join('')}${speck(.4)}${VIG}`);
        const ns = k.tokens({ html: i => `<rect x="-50" y="-37" width="100" height="74" fill="#0000"/><g class="t"><g filter="url(#shS)"><rect x="-45" y="-32" width="90" height="64" rx="7" fill="url(#brass)"/></g><rect x="-40" y="-27" width="80" height="54" rx="4" fill="none" stroke="#7a5216" stroke-width="2"/><circle cx="${-PL[i][1] / 2}" cy="-20" r="4.200" fill="#2a1c08"/><circle cx="${PL[i][1] / 2}" cy="-20" r="4.200" fill="#2a1c08"/><text y="21" font-size="36" text-anchor="middle" font-weight="700" fill="#3a2408" style="font-family:Georgia,'Times New Roman',serif">${PL[i][0]}</text></g>`, home, slots, a: s.a, r: 46 });
        k.add(`<g pointer-events="none">${NL.map((w, i) => [-1, 1].map(d => `<circle cx="${slots[i][0] + d * w / 2 + 1}" cy="114" r="4.500" fill="#0007"/><circle cx="${slots[i][0] + d * w / 2}" cy="112" r="4.200" fill="#e8edf2" stroke="#5a646c" stroke-width="1.200"/>`).join('')).join('')}</g>`);
        const turn = (i, a = s.r[i] * 180) => ns[i].querySelector('.t').setAttribute('transform', `rotate(${a})`);
        ns.forEach((n, i) => { turn(i); let p0; n.addEventListener('pointerdown', e => { p0 = [e.clientX, e.clientY, performance.now()]; }); n.addEventListener('pointerup', e => { if (p0 && Math.hypot(e.clientX - p0[0], e.clientY - p0[1]) < 7 && performance.now() - p0[2] < 500) { const a = s.r[i] * 180; s.r[i] = 1 - s.r[i]; k.tween(200, v => turn(i, a + 180 * v)).then(() => turn(i)); k.save(true); } p0 = null; }); });
        const VAL = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9 };
        return {
            read: () => range(4, j => { const i = s.a.indexOf(j); return i >= 0 && !s.r[i] && PL[i][1] === NL[j] ? VAL[PL[i][0]] : ''; }).join(''), home, slots,
            wrong: () => Promise.all(ns.map(n => k.shake(n, 5))),
            right: async () => { k.burst(200, 130, '#ffe08a', 30, 190); await k.wait(850); }
        };
    },

    /* ─── Le jeu de paires ─── */
    memory(k) {
        const s = k.s, CD = k.level.cards, C = i => [44 + (i % 5) * 78, 74 + (i / 5 | 0) * 122], COL = { c: '#d8342a', p: '#2a3450', t: '#2f8a4a', e: '#e09a1a' };
        const sh = { c: 'M0 7C-14-2-8-12 0-5 8-12 14-2 0 7z', p: 'M0-10C10 0 14 6 5 7L3 5l2 6h-10l2-6-2 2C-14 6-10 0 0-10z', t: 'M0-11a5.500 5.500 0 0 1 4 9.500 5.500 5.500 0 1 1-2.500 8L4 11H-4l2.500-4.500A5.500 5.500 0 1 1-4-1.500 5.500 5.500 0 0 1 0-11z', e: starPath(0, 0, 10) };
        const pips = n => { const L = { 1: [[0, 0]], 2: [[0, -1], [0, 1]], 3: [[0, -1], [0, 0], [0, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]], 7: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1], [0, -.5]], 8: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1], [0, -.5], [0, .5]], 9: [[-1, -1], [1, -1], [-1, -.33], [1, -.33], [-1, .33], [1, .33], [-1, 1], [1, 1], [0, 0]] }; return L[n]; };
        k.bg(`<rect width="400" height="440" fill="#1f6a4a"/><rect width="400" height="440" filter="url(#speck)" opacity=".5"/><rect x="6" y="10" width="388" height="372" rx="18" fill="none" stroke="#2f8a62" stroke-width="3"/>${VIG}`);
        const face = i => { const [t, n] = [CD[i][0], +CD[i][1]]; return `<g filter="url(#shS)"><rect x="-34" y="-54" width="68" height="108" rx="8" fill="#fffdf6"/></g>${pips(n).map(([x, y]) => `<path d="${sh[t]}" transform="translate(${x * 15} ${y * 30 + 2}) scale(.920)" fill="${COL[t]}"/>`).join('')}${txt(-25, -38, n, 14, COL[t], B)}${txt(25, 48, n, 14, COL[t], B)}`; }, back = '<g filter="url(#shS)"><rect x="-34" y="-54" width="68" height="108" rx="8" fill="#fffdf6"/></g><rect x="-29" y="-49" width="58" height="98" rx="5" fill="#b8342a"/><path d="M-20-40L20 40M20-40L-20 40M0-44v88M-24 0h48" stroke="#e0786a" stroke-width="3"/><circle r="11" fill="#fffdf6"/>';
        const ns = CD.map((_, i) => k.add(`<g><g></g><rect x="-36" y="-56" width="72" height="112" fill="#0000"/></g>`)), up = [];
        const put = (i, w = 1, y = 0) => ns[i].setAttribute('transform', `translate(${C(i)[0]} ${C(i)[1] + y}) scale(${w.toFixed(3)} 1)`), draw = (i, f) => { ns[i].firstChild.innerHTML = f ? face(i) : back; ns[i].style.display = s.g[i] === '1' ? 'none' : ''; };
        const flip = async (i, f) => { k.sfx('slide'); await k.tween(110, v => put(i, 1 - v * .95)); draw(i, f); await k.tween(130, v => put(i, .05 + v * .95)); put(i); }; let busy = false;
        ns.forEach((n, i) => { put(i); draw(i, 0); k.tap(n, async () => {
            if (busy || up.includes(i)) return; busy = true; up.push(i); await flip(i, 1);
            if (up.length === 2) { const [a, b] = up; if (CD[a] === CD[b]) { await k.wait(450); s.g = [...s.g].map((v, j) => j === a || j === b ? 1 : v).join(''); k.sfx('drop'); await k.tween(260, v => up.forEach(j => { put(j, 1, -30 * v); ns[j].setAttribute('opacity', 1 - v); })); up.forEach(j => { ns[j].removeAttribute('opacity'); draw(j, 0); }); k.save(true); } else { await k.wait(850); await Promise.all(up.map(j => flip(j, 0))); } up.length = 0; }
            busy = false;
        }); });
        k.add(`<g transform="translate(200 412)" pointer-events="none">${[0, 1].map(i => `<rect x="${-62 + i * 26}" y="-17" width="22" height="34" rx="4" fill="#fffdf6"/><path d="${sh.c}" transform="translate(${-51 + i * 26} 0) scale(.700)" fill="#d8342a"/>`).join('')}<path d="M4 0h22m-8-7 8 7-8 7" stroke="#cfe8da" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/><rect x="40" y="-17" width="22" height="34" rx="4" fill="none" stroke="#cfe8da" stroke-width="2" stroke-dasharray="4 4"/></g>`);
        const solo = CD.map((c, i) => i).filter(i => CD.filter(c => c === CD[i]).length === 1);
        return {
            read: () => solo.map(i => CD[i][1]).join(''), at: C, left: () => [...s.g].filter(v => v === '0').length, busy: () => busy,
            wrong: () => Promise.all(ns.map(n => k.shake(n, 4))),
            right: async () => { k.burst(200, 200, '#ffd87a', 30, 190); await k.wait(850); }
        };
    },

    /* ─── Le tableau dans le tableau ─── */
    zoom(k) {
        const s = k.s, Q = 4, P = [[258, 84], [46, 62], [226, 150]], D = k.code, R = seeded(9);
        const SC = [
            `<rect width="400" height="440" fill="#c9a27a"/>${range(9, i => `<path d="M${i * 50} 0v300" stroke="#c09668" stroke-width="20"/>`).join('')}<path d="M0 300h400v140H0z" fill="#7a4f30"/><path d="M0 300h400" stroke="#f4e4cc" stroke-width="8"/><path d="M20 262q0-40 34-40h150q34 0 34 40v84H20z" fill="#3f7a6a"/><rect x="6" y="256" width="38" height="98" rx="14" fill="#35685a"/><rect x="214" y="256" width="38" height="98" rx="14" fill="#35685a"/><path d="M44 292h170v32H44z" fill="#4d8f7d"/><g transform="translate(96 270) rotate(-8)"><rect x="-24" y="-22" width="48" height="44" rx="9" fill="#f0b42a"/>${digit(D[0], 0, 0, 24, 'stroke="#7a3a10" stroke-width="16"')}</g><path d="M330 300v-84" stroke="#4a3020" stroke-width="7"/><path d="M296 222h68l-14-50h-40z" fill="#ffe9b0"/><ellipse cx="330" cy="304" rx="26" ry="7" fill="#4a3020"/><rect x="${P[0][0] - 9}" y="${P[0][1] - 9}" width="118" height="128" fill="#8a5a24"/><rect x="${P[0][0] - 4}" y="${P[0][1] - 4}" width="108" height="118" fill="#e8c67a"/>`,
            `<rect width="400" height="440" fill="#8fd0ea"/><circle cx="320" cy="70" r="34" fill="#ffe07a"/><path d="M0 250h400v190H0z" fill="#2f7fb0"/>${range(7, i => `<path d="M${-20 + i * 64} ${290 + (i % 3) * 44}q16-10 32 0t32 0" stroke="#7cc0e4" stroke-width="5" fill="none"/>`).join('')}<path d="M0 300q70-60 190-24l30 40H0z" fill="#6a5a4a"/><path d="M40 260L56 40h90l16 220z" fill="#fffaf0"/><path d="M50 122h102l4 44H46zM44 206h114l4 40H40z" fill="#d8342a"/><path d="M40 44h122l-14-24h-94z" fill="#d8342a"/><path d="M200 378h150l-26 40H226z" fill="#8a4a24"/><path d="M272 376V250" stroke="#5a3218" stroke-width="6"/><path d="M280 256l66 108h-66z" fill="#fffaf0"/><path d="M264 262l-48 102h48z" fill="#ffe9c8"/>${digit(D[1], 300, 336, 30, 'stroke="#c8302a" stroke-width="15"')}<rect x="${P[1][0] - 5}" y="${P[1][1] - 5}" width="110" height="120" rx="6" fill="#3a2a20"/>`,
            `<rect width="400" height="440" fill="#5a4636"/>${range(8, i => `<path d="M0 ${i * 42}h400" stroke="#523f30" stroke-width="18"/>`).join('')}<path d="M0 320h400v120H0z" fill="#3a2a1e"/><path d="M20 320h360v26H20z" fill="#a8703a"/><path d="M40 346v94M360 346v94" stroke="#8a5a2c" stroke-width="18"/><g transform="translate(96 190)"><rect x="-38" y="-50" width="76" height="92" fill="#fffaf0"/><rect x="-38" y="-50" width="76" height="22" fill="#c8402a"/>${digit(D[2], 0, 10, 40, 'stroke="#2a2a32" stroke-width="15"')}</g><path d="M60 320v-24h54v24z" fill="#c8402a"/><path d="M114 302q20 0 18 12t-18 4" stroke="#c8402a" stroke-width="5" fill="none"/><rect x="${P[2][0] - 12}" y="${P[2][1] - 12}" width="124" height="134" rx="9" fill="#cfd6db"/><path d="M262 272h28v36h28v12h-84v-12h28z" fill="#aab4bc"/>`,
            `<rect width="400" height="440" fill="#120c2a"/>${range(70, () => `<circle cx="${(R() * 400).toFixed(0)}" cy="${(R() * 440).toFixed(0)}" r="${(1 + R() * 2).toFixed(1)}" fill="#fff" opacity="${(.3 + R() * .7).toFixed(2)}"/>`).join('')}<circle cx="110" cy="330" r="84" fill="#d8703a"/><ellipse cx="110" cy="330" rx="134" ry="24" fill="none" stroke="#ffd87a" stroke-width="10" transform="rotate(-18 110 330)"/><path d="M26 330a84 84 0 0 1 168 0" fill="#d8703a" transform="rotate(-18 110 330)"/><g transform="translate(262 170) rotate(28)"><path d="M0-96q34 34 34 84v56h-68v-56q0-50 34-84z" fill="#f4f6fa"/><path d="M-34 10l-24 44h24zM34 10l24 44H34z" fill="#d8342a"/><circle cy="-30" r="16" fill="#6ac0e8" stroke="#8a96a2" stroke-width="5"/><path d="M-20 44h40l-20 50z" fill="#ffb03a"/>${digit(D[3], 0, 16, 30, 'stroke="#22304a" stroke-width="15"')}</g>`
        ];
        k.bg('<rect width="400" height="440" fill="#000"/>');
        const nest = i => `<g>${SC[i]}${i < 3 ? `<g transform="translate(${P[i]}) scale(${1 / Q})"><g clip-path="url(#zc)">${nest(i + 1)}</g></g>` : ''}</g>`;
        k.add(`<defs><clipPath id="zc"><rect width="400" height="440"/></clipPath></defs>`);
        const root = k.add(`<g>${nest(0)}</g>`);
        k.add('<g pointer-events="none"><rect x="28" y="394" width="344" height="36" rx="18" fill="#000a"/><path d="M80 412h240" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".5"/><g stroke="#fff" stroke-width="3.500" fill="none" stroke-linecap="round"><circle cx="52" cy="410" r="7"/><path d="M57 415l6 6M345 410a7 7 0 1 0-14 0 7 7 0 1 0 14 0M343 415l7 7M335 410h6M338 407v6"/></g></g>');
        const kn = k.add('<g><circle r="28" fill="#0000"/><g filter="url(#shS)"><circle r="14" fill="#ffd23a" stroke="#fff" stroke-width="3"/></g></g>');
        const draw = () => {
            kn.setAttribute('transform', `translate(${80 + s.z * 80} 412)`); const i = Math.min(2, s.z | 0), u = s.z - i, m = Q ** u, F = P[i].map(v => v * Q / (Q - 1));
            // transformation de la scène i, ramenée à la racine
            let a = m, x = F[0] * (1 - m), y = F[1] * (1 - m); for (let j = i - 1; j >= 0; j--) { a *= Q; x -= P[j][0] * a; y -= P[j][1] * a; }
            root.setAttribute('transform', `matrix(${a} 0 0 ${a} ${x} ${y})`);
        };
        let o; const mv = (p, d) => { s.z = Math.round(clamp(o + d.x / 80, 0, 3) * 1000) / 1000; draw(); };
        k.drag(kn, { start: () => { o = s.z; k.sfx('pick'); }, move: mv, end: () => k.sfx('drop') });
        draw();
        return {
            read: () => k.code,
            wrong: async () => { const z = s.z; await k.tween(420, (_, u) => { s.z = clamp(z + Math.sin(u * 14) * .05 * (1 - u), 0, 3); draw(); }); s.z = z; draw(); },
            right: async () => { const z = s.z; await k.tween(900, v => { s.z = lerp(z, 0, v); draw(); }); s.z = z; k.burst(200, 200, '#ffd87a', 30, 190); await k.wait(300); }
        };
    },

    /* ─── Les ponts de corde ─── */
    amida(k) {
        const s = k.s, RG = k.level.rungs, DG = k.level.digits, ST = k.level.starts, X = i => 56 + i * 72, T = 62, D = 366, C = ['#ff5a4a', '#ffd23a', '#4fc0f0'];
        const mk = ['<circle r="15" fill="#ff5a4a"/>', '<rect x="-14" y="-14" width="28" height="28" rx="4" fill="#ffd23a"/>', '<path d="M0-16L17 13H-17z" fill="#4fc0f0" stroke="#4fc0f0" stroke-width="3" stroke-linejoin="round"/>'];
        k.bg(`<rect width="400" height="440" fill="#2f6a4a"/>${range(16, i => `<path d="M${(i * 67) % 420} ${(i * 101) % 440}q26-34 60-26-8 36-60 26z" fill="${i % 2 ? '#38795a' : '#275a3e'}"/>`).join('')}${speck(.3)}${VIG}`);
        k.add(`<g><g stroke-linecap="round" fill="none"><path d="${range(5, i => `M${X(i)} ${T - 8}V${D}`).join('')}" stroke="#4a3018" stroke-width="13"/><path d="${range(5, i => `M${X(i)} ${T - 8}V${D}`).join('')}" stroke="#c89a5a" stroke-width="8"/>${RG.map(([c, y]) => `<path d="M${X(c)} ${y}q36 9 72 0" stroke="#4a3018" stroke-width="13"/><path d="M${X(c)} ${y}q36 9 72 0" stroke="#e0b878" stroke-width="7" stroke-dasharray="7 5" stroke-linecap="butt"/>`).join('')}</g>
            ${range(5, i => `<g filter="url(#shS)"><rect x="${X(i) - 24}" y="${D}" width="48" height="54" rx="8" fill="#fff6e0"/></g>${digit(DG[i], X(i), D + 27, 34, 'stroke="#4a3018" stroke-width="15"')}`).join('')}${ST.map((c, i) => `<g transform="translate(${X(c)} 34)"><circle r="23" fill="#1c3a2a"/>${mk[i]}</g>`).join('')}<path id="t0" fill="none"/><path id="t1" fill="none"/><path id="t2" fill="none"/></g>`);
        const hit = k.add('<rect width="400" height="366" fill="#0000"/>'), draw = i => { const p = s.t[i], n = k.$('#t' + i); n.setAttribute('d', p.length > 1 ? 'M' + p.map(q => q.join(' ')).join('L') : ''); n.setAttribute('stroke', C[i]); n.setAttribute('stroke-width', 6); n.setAttribute('stroke-linejoin', 'round'); n.setAttribute('stroke-linecap', 'round'); n.setAttribute('opacity', .9); };
        // le joueur trace lui-même au doigt : partir d'un signe recommence sa ligne, repartir d'un bout la prolonge
        let c = -1; k.drag(hit, { start: p => { c = ST.findIndex(v => Math.hypot(X(v) - p.x, 34 - p.y) < 34); if (c >= 0) s.t[c] = [[X(ST[c]), 34]]; else c = s.t.findIndex(t => t.length && Math.hypot(t.at(-1)[0] - p.x, t.at(-1)[1] - p.y) < 30); if (c >= 0) k.sfx('pick'); }, move: p => { if (c < 0 || s.t[c].length > 260) return; const l = s.t[c].at(-1); if (Math.hypot(l[0] - p.x, l[1] - p.y) > 7) { s.t[c].push([Math.round(p.x), Math.round(p.y)]); draw(c); } } });
        range(3, draw);
        const end = c => { for (const [a, y] of [...RG].sort((p, q) => p[1] - q[1])) c = a === c ? c + 1 : a + 1 === c ? c - 1 : c; return c; };
        return {
            read: () => ST.map(c => DG[end(c)]).join(''), end, X,
            wrong: () => Promise.all([0, 1, 2].map(i => k.shake(k.$('#t' + i), 5))),
            right: async () => { k.burst(200, 390, '#ffd23a', 30, 190); await k.wait(850); }
        };
    },

    /* ─── Le coloriage ─── */
    coloriage(k) {
        const s = k.s, NX = 13, NY = 7, Z = 28.6, X0 = 14, Y0 = 92, R = seeded(k.level.seed), on = i => { const x = i % NX, y = i / NX | 0, c = (x - 1) / 4 | 0, a = (x - 1) % 4; return x > 0 && x < 12 && y > 0 && y < 6 && a < 3 && FONT[k.code[c]][(y - 1) * 3 + a] === '1'; };
        const NB = range(NX * NY, i => { const v = 10 + (R() * 44 | 0) * 2; return on(i) ? v : v + 1; });
        k.bg(`<rect width="400" height="440" fill="#f0d2c0"/>${range(10, i => `<circle cx="${(i * 83) % 420}" cy="${(i * 139) % 440}" r="${30 + i % 3 * 16}" fill="#ecc8b2"/>`).join('')}${speck(.2)}${VIG}`);
        k.add(`<g><g filter="url(#sh)"><rect x="6" y="20" width="388" height="294" rx="8" fill="#fffdf6"/></g>${txt(200, 52, 'Colorie toutes les cases', 17, '#5a3a2a', B)}${txt(200, 76, 'qui portent un nombre pair', 17, '#5a3a2a', B)}<g id="gr"></g></g>`);
        const PC = ['#e2503f', '#3f8fd0', '#3fa85a', '#fffdf6'], pn = PC.map((c, i) => k.add(`<g transform="translate(${80 + i * 80} 380)"><rect x="-38" y="-56" width="76" height="112" fill="#0000"/><g class="p">${i < 3 ? `<g filter="url(#shS)"><path d="M-12-14h24v64h-24z" fill="${c}"/><path d="M-12-14L0-44 12-14z" fill="#f0d0a0"/><path d="M-5-32L0-44 5-32z" fill="${c}"/></g><path d="M-4-14v64" stroke="#fff" stroke-width="3" opacity=".4"/>` : '<g filter="url(#shS)"><rect x="-18" y="-20" width="36" height="58" rx="7" fill="#f4a0b0"/><path d="M-18 8h36v30h-36z" fill="#4a7ab0"/></g>'}</g></g>`)), pick = () => pn.forEach((n, i) => n.querySelector('.p').setAttribute('transform', `translate(0 ${s.c === i ? -12 : 6})`));
        pn.forEach((n, i) => k.tap(n, () => { s.c = i; k.sfx('pick'); pick(); }));
        const draw = () => { k.$('#gr').innerHTML = range(NX * NY, i => { const x = X0 + (i % NX) * Z, y = Y0 + (i / NX | 0) * Z, v = +s.g[i]; return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${Z}" height="${Z}" fill="${PC[v]}" stroke="#d8c4b0" stroke-width="1"/>${txt((x + Z / 2).toFixed(1), (y + 19).toFixed(1), NB[i], 13, v < 3 ? '#fffc' : '#5a4a42', 'font-weight="600"')}`; }).join(''); };
        const hit = k.add(`<rect x="${X0}" y="${Y0}" width="${NX * Z}" height="${NY * Z}" fill="#0000"/>`); let pen, last;
        const put = p => { const x = (p.x - X0) / Z | 0, y = (p.y - Y0) / Z | 0; if (p.x < X0 || p.y < Y0 || x >= NX || y >= NY) return; const i = y * NX + x; if (i === last) return; last = i; pen ??= +s.g[i] === s.c ? 3 : s.c; if (+s.g[i] === pen) return; s.g = s.g.slice(0, i) + pen + s.g.slice(i + 1); k.sfx('tick'); draw(); };
        k.drag(hit, { start: p => { pen = undefined; last = -1; put(p); }, move: put }); draw(); pick();
        return {
            read: () => range(NX * NY, i => (+s.g[i] < 3) === on(i)).every(Boolean) ? k.code : '', on: range(NX * NY, on), at: i => [X0 + (i % NX + .5) * Z, Y0 + ((i / NX | 0) + .5) * Z], even: NB.every((n, i) => (n % 2 === 0) === on(i)),
            wrong: () => k.shake(k.$('#gr'), 6),
            right: async () => { k.burst(200, 190, '#e2503f', 32, 190); await k.wait(850); }
        };
    },

    /* ─── L'aimant ─── */
    aimant(k) {
        const s = k.s, IT = k.level.items, POLE = [[-30, -52], [30, -52], [0, -66]], TX = [84, 188, 312];
        k.bg(`${wood('woodL', 'H', .5)}<g filter="url(#sh)"><rect x="22" y="340" width="356" height="88" rx="16" fill="#2f5a7a"/></g><rect x="32" y="350" width="336" height="68" rx="10" fill="#274d69"/>${range(3, i => `<path d="M${132 + i * 58} ${392 + 6 - i * 6}v${-6 - i * 9}" stroke="#4a7a9a" stroke-width="${8 + i * 5}" stroke-linecap="round"/>`).join('')}${VIG}`);
        const ns = IT.map(([d, x, y, h, c, r], i) => k.add(`<g pointer-events="none"><g filter="url(#shS)">${digit(d, 0, 0, h, `stroke="${c}" stroke-width="20"`)}</g>${digit(d, -1.5, -2, h, 'stroke="#fff" stroke-width="4" opacity=".45"')}</g>`));
        const mg = k.add('<g><rect x="-56" y="-60" width="112" height="126" fill="#0000"/><g transform="rotate(180)"><g filter="url(#sh)"><path d="M-44 34V-14a44 44 0 0 1 88 0V34H16V-14a16 16 0 0 0-32 0V34z" fill="#d8342a"/><path d="M-44 14h28v26h-28zM16 14h28v26H16z" fill="#dfe5ea"/></g><path d="M-36-14a36 36 0 0 1 30-34" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none" opacity=".5"/></g></g>');
        // s.k = objets collés (ordre de prise), s.d = objets déposés dans le bac
        const rest = i => { const j = s.k.indexOf(i), q = s.d.indexOf(i); return j >= 0 ? [s.m[0] + POLE[j % 3][0], s.m[1] + POLE[j % 3][1] - IT[i][3] * .3] : q >= 0 ? [TX[q % 3], 384] : [IT[i][1], IT[i][2]]; }, at = IT.map((_, i) => rest(i));
        const put = i => ns[i].setAttribute('transform', `translate(${at[i][0].toFixed(1)} ${at[i][1].toFixed(1)}) rotate(${s.k.includes(i) || s.d.includes(i) ? 0 : IT[i][5]})`), all = () => { mg.setAttribute('transform', `translate(${s.m})`); IT.forEach((_, i) => put(i)); };
        k.loop(() => { let ch = 0; IT.forEach((_, i) => { const r = rest(i), x = r[0] - at[i][0], y = r[1] - at[i][1]; if (Math.abs(x) + Math.abs(y) > .4) { at[i][0] += x * .35; at[i][1] += y * .35; put(i); ch = 1; } }); });
        let o; k.drag(mg, {
            start: () => { o = [...s.m]; k.sfx('pick'); },
            move: (p, d) => { s.m = [Math.round(clamp(o[0] + d.x, 50, 350)), Math.round(clamp(o[1] + d.y, 60, 372))]; mg.setAttribute('transform', `translate(${s.m})`); IT.forEach((q, i) => { if (q[6] && !s.k.includes(i) && !s.d.includes(i) && POLE.some(([a, b]) => Math.hypot(at[i][0] - s.m[0] - a, at[i][1] - s.m[1] - b) < 34)) { s.k.push(i); tone(1500, .05, 'square', .03); noise(.05, .1, 3000, 3); } }); },
            end: () => { if (s.m[1] > 330 && s.k.length) { s.d.push(...s.k); s.k = []; s.d.sort((a, b) => IT[a][3] - IT[b][3]); k.sfx('drop'); const y = s.m[1]; s.m = [s.m[0], 290]; k.tween(320, v => mg.setAttribute('transform', `translate(${s.m[0]} ${lerp(y, 290, v)})`)); } }
        });
        all();
        return {
            read: () => IT.map((q, i) => i).filter(i => IT[i][6]).sort((a, b) => IT[a][3] - IT[b][3]).map(i => IT[i][0]).join(''),
            wrong: () => k.shake(mg, 6),
            right: async () => { k.burst(200, 220, '#ffd87a', 30, 190); await k.wait(850); }
        };
    }
};
