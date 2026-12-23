import { digit, txt, clamp, lerp, mod, polar, range, seeded, starPath, wood, speck, VIG, tone, noise, hold, wake, RAD } from '../core/kit.js';

const B = 'font-weight="800"', S = 'font-weight="600"', at = a => a.map(v => +v.toFixed(1)).join(' ');
const ang = (p, c) => Math.atan2(p.y - c[1], p.x - c[0]) / RAD;

export default {
    /* ─── Le livre ─── */
    livre(k) {
        const s = k.s, PG = k.level.pages, RF = k.level.refs, N = PG.length, WORD = { zéro: 0, un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9 };
        k.bg(`${wood('woodD', 'H', .5)}${VIG}`);
        k.add(`<g><g filter="url(#sh)"><path d="M18 18h364v296H18z" fill="#6b2f26"/></g><path d="M26 24q8-4 20 0v284q-12-4-20 0z" fill="#d8c8a4"/><path d="M46 24h320q8 0 8 8v268q0 8-8 8H46z" fill="#fbf4e2"/><path d="M46 24q26 8 30 142T46 308z" fill="#000" opacity=".08"/><g id="pg"></g>
            <g transform="rotate(1.500 200 380)"><g filter="url(#shS)"><path d="M60 330h280v98H60z" fill="#ffe97a"/></g>${['page', 'ligne', 'mot'].map((t, i) => txt(130 + i * 70, 352, t, 14, '#a8541c', B)).join('')}${RF.map((r, j) => r.map((v, i) => txt(130 + i * 70, 374 + j * 23, v, 20, '#4a3a10', B)).join('')).join('')}</g></g>`);
        const pg = k.$('#pg'), draw = () => { pg.innerHTML = PG[s.p].map((l, i) => `<text x="72" y="${76 + i * 38}" font-size="22" fill="#2f2418" style="font-family:Georgia,'Times New Roman',serif">${l}</text>`).join('') + `<text x="212" y="296" font-size="17" text-anchor="middle" fill="#8a6a44" style="font-family:Georgia,serif">– ${s.p + 1} –</text>`; };
        const turn = async d => { const n = s.p + d; if (n < 0 || n >= N) return k.sfx('tick'); s.p = n; noise(.16, .05, 2600, .6); k.save(true); draw(); await k.tween(170, v => pg.setAttribute('opacity', .15 + .85 * v)); };
        const hit = k.add('<rect x="18" y="18" width="364" height="296" fill="#0000"/>'); let q; k.drag(hit, { start: () => { q = 0; }, move: (p, d) => { if (!q && Math.abs(d.x) > 46) { q = 1; turn(d.x < 0 ? 1 : -1); } }, end: (p, tap) => { if (tap) turn(p.x > 200 ? 1 : -1); } });
        [[-1, 38], [1, 362]].forEach(([d, x]) => k.add(`<g pointer-events="none" transform="translate(${x} 166)"><circle r="17" fill="#6b2f26"/><path d="${d > 0 ? 'M-4-8l8 8-8 8' : 'M4-8l-8 8 8 8'}" stroke="#ffe9c0" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>`));
        draw();
        return {
            read: () => RF.map(([p, l, m]) => WORD[PG[p - 1][l - 1].split(' ').filter(w => /[\wÀ-ÿ]/.test(w))[m - 1].toLowerCase().replace(/[.,;:!?]/g, '')] ?? '?').join(''),
            wrong: () => k.shake(pg, 6),
            right: async () => { k.burst(200, 170, '#ffe97a', 30, 180); await k.wait(850); }
        };
    },

    /* ─── Le miroir ─── */
    miroir(k) {
        const s = k.s, CUT = k.level.cuts, X = i => 62 + i * 92, H = 84;
        const TOP = { 0: 'M-25 0V-24Q-25-56 0-56T25-24V0', 3: 'M-24-42Q-18-56 0-56 25-56 25-32 25-6-6 0', 8: 'M0-2A27 27 0 1 1 .100-2z' }, BOT = { 0: 'M25 0V50', 3: 'M-6 0L-26 50H26', 8: 'M27-29V14Q27 50-2 50' };
        k.bg(`<rect width="400" height="440" fill="#b8a0c8"/>${range(9, i => `<path d="M${i * 60 - 60} 0l60 440" stroke="#b096c2" stroke-width="22"/>`).join('')}${speck(.2)}${VIG}`);
        k.add(`<defs><g id="art"><rect x="14" y="30" width="372" height="330" rx="6" fill="#fffdf6"/>${range(9, i => `<path d="M14 ${62 + i * 33}h372" stroke="#e6e0f0" stroke-width="1.500"/>`).join('')}<g fill="none" stroke="#3a2a5a" stroke-width="13" stroke-linecap="round" stroke-linejoin="round">${CUT.map((y, i) => `<path d="${TOP[k.code[i]]}" transform="translate(${X(i)} ${y})"/><path d="${BOT[k.code[i]]}" transform="translate(${X(i)} ${y})"/>`).join('')}</g></g><clipPath id="mc"><rect id="mr" x="6" width="388" height="${H}"/></clipPath></defs><g><g filter="url(#sh)"><use href="#art"/></g></g>`);
        const mi = k.add(`<g><g clip-path="url(#mc)"><rect id="mb" x="0" width="400" height="${H}" fill="#9fc0d0"/><g id="rf"><use href="#art"/></g><rect id="mt" x="0" width="400" height="${H}" fill="#bfe0f0" opacity=".28"/></g><g id="fr"><rect x="4" y="0" width="392" height="${H}" fill="none" stroke="#5a4a78" stroke-width="3"/><path d="M2-5h396v9H2z" fill="url(#steel)"/><path d="M40 12l34 60M52 12l34 60" stroke="#fff" stroke-width="5" opacity=".35"/><rect x="150" y="${H - 2}" width="100" height="30" rx="8" fill="#5a4a78"/><path d="M172 ${H + 8}h56M172 ${H + 17}h56" stroke="#cfc0e8" stroke-width="3" stroke-linecap="round"/></g></g>`);
        const draw = () => { k.$('#rf').setAttribute('transform', `translate(0 ${2 * s.y}) scale(1 -1)`); for (const i of ['#mr', '#mb', '#mt']) k.$(i).setAttribute('y', s.y); k.$('#fr').setAttribute('transform', `translate(0 ${s.y})`); };
        let o; k.drag(mi, { start: () => { o = s.y; k.sfx('pick'); }, move: (p, d) => { s.y = Math.round(clamp(o + d.y, 70, 322)); draw(); }, end: () => k.sfx('drop') }); draw();
        return {
            read: () => range(4, i => Math.abs(s.y - CUT[i]) < 5 ? k.code[i] : '-').join(''),
            wrong: () => k.shake(mi, 6),
            right: async () => { k.burst(200, 190, '#d8c8ff', 30, 190); await k.wait(850); }
        };
    },

    /* ─── L'orage ─── */
    orage(k) {
        const SEC = [...k.code].map(Number), X = [79, 185, 291];
        k.bg(`<rect width="400" height="440" fill="#3a3040"/>${range(8, i => `<path d="M${i * 56} 0v440" stroke="#42374a" stroke-width="20"/>`).join('')}${speck(.3)}${VIG}`);
        const hill = (x, h, c) => `<path d="M${x - 78} 268q30-${h} 78-${h}t78 ${h}z" fill="${c}"/>`;
        const wn = k.add(`<g><g filter="url(#sh)"><rect x="14" y="14" width="342" height="276" rx="6" fill="#d8cdb8"/></g><g><rect id="sky" x="26" y="26" width="318" height="252" fill="#1c2440"/><clipPath id="wc"><rect x="26" y="26" width="318" height="252"/></clipPath><g clip-path="url(#wc)">${hill(291, 78, '#1a2a30')}${hill(79, 96, '#16242a')}${hill(185, 58, '#121c22')}</g><path d="M26 256h318v22H26z" fill="#0e161c"/>${X.map((x, i) => `<g transform="translate(${x} 262)">${range(i + 1, j => `<rect x="${(j - i / 2) * 12 - 3.500}" y="-3" width="7" height="12" rx="2" fill="#ffd87a"/>`).join('')}</g><path class="bt" d="M${x} 92l-14 38h13l-9 36 28-48H${x + 4}l10-26z" fill="#fffbd0" opacity="0"/>`).join('')}</g></g>`);
        const cl = X.map((x, i) => k.add(`<g><rect x="${x - 50}" y="26" width="100" height="150" fill="#0000"/><g><path d="M${x - 40} 92q-16-2-10-18 6-14 20-10 6-20 26-16 18 2 20 18 18-2 20 12 2 14-12 14z" fill="#5a6480"/><path d="M${x - 40} 92q-16-2-10-18 6-14 20-10-8 20 66 28z" fill="#76819c"/></g></g>`));
        k.add('<g pointer-events="none"><path d="M132 26v252M238 26v252M26 168h318" stroke="#d8cdb8" stroke-width="7"/><rect x="6" y="286" width="358" height="16" rx="4" fill="#e6dcc8"/></g>');
        const clk = k.add(`<g transform="translate(200 370)"><g filter="url(#sh)"><circle r="60" fill="#8a5a30"/></g><circle r="51" fill="#fffaf0"/>${range(60, i => { const a = polar(0, 0, 49, i * 6 - 90), b = polar(0, 0, i % 5 ? 45 : 40, i * 6 - 90); return `<path d="M${at(a)}L${at(b)}" stroke="#3a2a20" stroke-width="${i % 5 ? 1 : 2.6}"/>`; }).join('')}<g id="sh"><path d="M0 10V-42" stroke="#d8342a" stroke-width="3" stroke-linecap="round"/></g><circle r="4.500" fill="#3a2a20"/></g>`);
        const bolts = k.$$('.bt'), hand = k.$('#sh'); let busy = false, t0 = 0, tk = 0, log = [];
        k.loop(t => { t0 = t; const n = Math.floor(t); if (n !== tk) { tk = n; hand.setAttribute('transform', `rotate(${n * 6})`); if (busy) tone(1900, .02, 'square', .02); } }, 30);
        const flash = async i => { for (const o of [1, .2, 1, .6, 0]) { bolts[i].setAttribute('opacity', o); k.$('#sky').setAttribute('fill', o > .5 ? '#5a6a9a' : '#1c2440'); await k.wait(70); } k.$('#sky').setAttribute('fill', '#1c2440'); };
        // l'éclair part pile sur une seconde de l'horloge, pour qu'on puisse compter ses pas
        const strike = async i => { if (busy) return; busy = true; await wake(); const n0 = Math.floor(t0) + 1; while (Math.floor(t0) < n0) await k.wait(16); flash(i); while (Math.floor(t0) < n0 + SEC[i]) await k.wait(16); noise(1.1, .3, 110, .5); noise(.6, .18, 260, .6); log.push([i, Math.floor(t0) - n0]); await Promise.all([k.shake(wn, 7, 800), k.shake(clk, 3, 700)]); busy = false; };
        cl.forEach((n, i) => k.tap(n, () => { k.sfx('tick'); strike(i); }));
        return {
            read: () => k.code, busy: () => busy, log: () => log,
            wrong: async () => { noise(.7, .2, 120, .5); await k.shake(wn, 6); },
            right: async () => { k.$('#sky').setAttribute('fill', '#7ac0e8'); k.burst(185, 140, '#ffe9a0', 30, 190); await k.wait(850); }
        };
    },

    /* ─── Les cernes du bois ─── */
    cernes(k) {
        const s = k.s, Z = 8.4, Y0 = k.level.first, X = y => 17 + (y - Y0) * Z, R = seeded(27), W = range(60, () => .15 + R() * .85), ST = k.level.strips, YY = [44, 140, 236], COL = ['#d8a868', '#c8935a', '#b88450'];
        k.bg(`<rect width="400" height="440" fill="#4a5a4a"/>${range(9, i => `<path d="M0 ${i * 52}h400" stroke="#435243" stroke-width="22"/>`).join('')}${speck(.35)}${VIG}`);
        k.add(`<g><g filter="url(#sh)"><rect x="6" y="336" width="388" height="58" rx="8" fill="#fbf4e2"/></g>${range(43, i => { const y = Y0 + i; return `<path d="M${X(y) + Z / 2} 338v${y % 10 ? y % 5 ? 9 : 16 : 22}" stroke="#4a3a2a" stroke-width="${y % 5 ? 1.2 : 2.4}"/>${y % 10 ? '' : txt((X(y) + Z / 2).toFixed(1), 381, y, 17, '#4a3a2a', B)}`; }).join('')}</g>`);
        const ns = ST.map(([a, b], i) => { const w = (b - a + 1) * Z; return k.add(`<g><g filter="url(#shS)"><rect y="-34" width="${w}" height="76" rx="4" fill="${COL[i]}"/></g>${range(b - a + 1, j => { const h = 8 + W[a + j - Y0] * 54; return `<rect x="${(j * Z + 1.2).toFixed(1)}" y="${(38 - h).toFixed(1)}" width="${Z - 2.4}" height="${h.toFixed(1)}" rx="1.500" fill="#5a3214"/>`; }).join('')}${i ? '' : `<path d="M${w} -34h9v76h-9z" fill="#3a2414"/>`}<rect x="-12" y="-42" width="${w + 24}" height="92" fill="#0000"/></g>`); });
        k.add(`<g pointer-events="none">${['l\'arbre du jardin, coupé en ' + ST[0][1], 'une planche de la grange', 'la poutre : quand a-t-on coupé son arbre ?'].map((t, i) => txt(200, YY[i] + 56, t, 12.5, '#f0ead8', S)).join('')}<path id="pt" stroke="#ffd23a" stroke-width="2.500" stroke-dasharray="5 5" fill="none"/></g>`);
        const put = i => { ns[i].setAttribute('transform', `translate(${X(ST[i][0] + (i ? s.d[i - 1] : 0))} ${YY[i]})`); if (i === 2) { const x = X(ST[2][1] + s.d[1]) + Z / 2; k.$('#pt').setAttribute('d', `M${x} ${YY[2] + 44}V336`); } };
        range(3, i => { put(i); if (!i) return; let o; k.drag(ns[i], { start: () => { o = s.d[i - 1]; k.sfx('pick'); }, move: (p, d) => { const v = clamp(o + Math.round(d.x / Z), Y0 - ST[i][0], Y0 + 41 - ST[i][1]); if (v !== s.d[i - 1]) { s.d[i - 1] = v; k.sfx('tick'); put(i); } }, end: () => k.sfx('drop') }); });
        return {
            read: () => s.d.every(v => !v) ? '' + ST[2][1] : '', Z, YY, X,
            wrong: () => Promise.all(ns.slice(1).map(n => k.shake(n, 5))),
            right: async () => { k.burst(200, 250, '#ffd87a', 30, 180); await k.wait(850); }
        };
    },

    /* ─── Le pied à coulisse ─── */
    coulisse(k) {
        const s = k.s, M = k.code / 10, Z = 5, X0 = 46, L = 21;
        k.bg(`<rect width="400" height="440" fill="#35566a"/>${range(18, i => `<path d="M${i * 24} 0v440M0 ${i * 26}h400" stroke="#3b5e73" stroke-width="1.500"/>`).join('')}${VIG}`);
        k.add(`<g><g filter="url(#sh)"><path d="M${X0} 160h${M * Z}v78q-${M * Z / 2} 22-${M * Z} 0z" fill="url(#copper)"/><rect x="${X0 + 34}" y="178" width="${M * Z - 68}" height="34" rx="17" fill="#6b3416"/></g>
            <g filter="url(#sh)"><path d="M10 60h380v44H10z" fill="url(#steel)"/><path d="M10 60h${X0 - 10}v170l-14-22V104H10z" fill="url(#steel)"/></g>${range(66, i => `<path d="M${X0 + i * Z} 104v${i % 10 ? i % 5 ? -7 : -11 : -16}" stroke="#22303a" stroke-width="1.200"/>${i % 10 ? '' : txt(X0 + i * Z, 84, i, 12, '#22303a', B)}`).join('')}</g>`);
        const jw = k.add('<g><rect x="-10" y="40" width="96" height="206" fill="#0000"/><g filter="url(#sh)"><path d="M0 50h78v76H22v82L0 230z" fill="#c9d3da"/><path d="M0 50h78v12H0z" fill="#e8eef2"/><path d="M0 104h78v22H0z" fill="#dfe7ec"/></g><circle cx="40" cy="50" r="9" fill="url(#brass)"/></g>');
        k.add(`<g><g filter="url(#sh)"><rect x="22" y="272" width="356" height="154" rx="77" fill="#1c2a34"/></g><clipPath id="ln"><rect x="32" y="282" width="336" height="134" rx="67"/></clipPath><g clip-path="url(#ln)"><rect x="32" y="282" width="336" height="67" fill="#dfe7ec"/><rect x="32" y="349" width="336" height="67" fill="#fff3cf"/><g id="zm"></g><path d="M32 349h336" stroke="#22303a" stroke-width="2"/></g><rect x="32" y="282" width="336" height="134" rx="67" fill="none" stroke="#8a5a30" stroke-width="7"/></g>`);
        const draw = () => {
            jw.setAttribute('transform', `translate(${X0 + s.m * Z} 0)`); const x = mm => 96 + (mm - s.m) * L, a = Math.floor(s.m) - 4; let o = '';
            for (let i = Math.max(0, a); i < a + 20; i++) o += `<path d="M${x(i).toFixed(2)} 349v${i % 10 ? i % 5 ? -20 : -28 : -36}" stroke="#22303a" stroke-width="2.500"/>${i % 5 ? '' : txt(x(i).toFixed(1), 306, i, 18, '#22303a', B)}`;
            for (let i = 0; i <= 10; i++) o += `<path d="M${x(s.m + i * .9).toFixed(2)} 349v${i % 5 ? 20 : 28}" stroke="#a8341c" stroke-width="2.500"/>${txt(x(s.m + i * .9).toFixed(1), 393, i, 14.5, '#a8341c', B)}`;
            k.$('#zm').innerHTML = o;
        };
        let o; k.drag(jw, { start: () => { o = s.m; k.sfx('pick'); }, move: (p, d) => { const v = clamp(o + d.x / Z, M, 64); if (v === M && s.m > M) k.sfx('drop'); s.m = v === M ? M : Math.round(v * 20) / 20; draw(); } }); draw();
        return {
            read: () => s.m === M ? k.code : '', X0, Z,
            wrong: () => k.shake(jw, 5),
            right: async () => { k.burst(200, 180, '#ffb070', 30, 180); await k.wait(850); }
        };
    },

    /* ─── La grille animée ─── */
    kinegramme(k) {
        const s = k.s, P = 12, A = 3;
        k.bg(`<rect width="400" height="440" fill="#2a2a4a"/>${range(8, i => `<path d="M${i * 60} 0l-40 440" stroke="#30305a" stroke-width="20"/>`).join('')}${speck(.3)}${VIG}<g filter="url(#sh)"><rect x="24" y="24" width="352" height="292" rx="8" fill="#12122a"/></g>`);
        const { c, g } = k.canvas(true), M = range(4, () => { const m = document.createElement('canvas'); m.width = 340; m.height = 280; return m; });
        M.forEach((m, i) => { const q = m.getContext('2d'); q.strokeStyle = '#ffe07a'; q.lineWidth = 15; q.lineCap = q.lineJoin = 'round'; const n = document.createElementNS('http://www.w3.org/2000/svg', 'g'); n.innerHTML = digit(k.code[i], 0, 0, 100, ''); q.translate(170 - 72, 20); q.scale(2.4, 2.4); q.stroke(new Path2D(n.querySelector('path').getAttribute('d'))); });
        const base = document.createElement('canvas'); base.width = 340; base.height = 280; { const q = base.getContext('2d'); q.fillStyle = '#3a3a6a'; q.fillRect(0, 0, 340, 280); for (let x = 0; x < 340; x += A) q.drawImage(M[(x / A) % 4], x, 0, A, 280, x, 0, A, 280); }
        const draw = () => { g.setTransform(c._z, 0, 0, c._z, 0, 0); g.clearRect(0, 0, 400, 440); g.drawImage(base, 30, 30); g.save(); g.beginPath(); g.rect(30, 30, 340, 280); g.clip(); g.fillStyle = '#0a0a1c'; const o = s.x * P / 280; for (let x = -P * 2 + o; x < 352; x += P) g.fillRect(30 + x + A, 30, P - A, 280); g.restore(); };
        k.redraw = draw;
        k.add('<g><rect x="24" y="24" width="352" height="292" rx="8" fill="none" stroke="#6a6ab0" stroke-width="7"/><rect x="60" y="362" width="280" height="14" rx="7" fill="#0c0c20"/></g>');
        const kn = k.add('<g><rect x="-32" y="-36" width="64" height="72" fill="#0000"/><g filter="url(#shS)"><rect x="-19" y="-23" width="38" height="46" rx="10" fill="#ffe07a"/></g><path d="M-6-11v22M0-11v22M6-11v22" stroke="#8a6a1c" stroke-width="3" stroke-linecap="round"/></g>');
        const put = () => { kn.setAttribute('transform', `translate(${60 + s.x} 369)`); draw(); };
        let o; k.drag(kn, { start: () => { o = s.x; k.sfx('pick'); }, move: (p, d) => { s.x = Math.round(clamp(o + d.x, 0, 280)); put(); }, end: () => k.sfx('drop') }); put();
        return {
            read: () => k.code, spot: i => i * A / P * 280,
            wrong: async () => { const x = s.x; await k.tween(420, (_, u) => { s.x = clamp(x + Math.sin(u * 20) * 24 * (1 - u), 0, 280); put(); }); s.x = x; put(); },
            right: async () => { k.burst(200, 170, '#ffe07a', 30, 190); await k.wait(850); }
        };
    },

    /* ─── Répète après moi ─── */
    simon(k) {
        const s = k.s, Q = k.level.seq, C = [200, 184], COL = ['#e2503f', '#f0b42a', '#3fa85a', '#3f7fd0'], F = [330, 392, 494, 587];
        k.bg(`<rect width="400" height="440" fill="#2c2c36"/>${range(10, i => `<circle cx="200" cy="184" r="${200 + i * 26}" fill="none" stroke="#33333f" stroke-width="9"/>`).join('')}${speck(.35)}${VIG}<g filter="url(#sh)"><circle cx="200" cy="184" r="172" fill="#15151b"/></g>`);
        const arc = i => { const a = i * 90 - 176, b = i * 90 - 94, p = (r, d) => at(polar(...C, r, d)); return `M${p(160, a)}A160 160 0 0 1 ${p(160, b)}L${p(72, b - 4)}A72 72 0 0 0 ${p(72, a + 4)}z`; };
        const pd = COL.map((c, i) => k.add(`<g><path d="${arc(i)}" fill="${c}" stroke="${c}" stroke-width="10" stroke-linejoin="round"/><path class="l" d="${arc(i)}" fill="#fff" stroke="#fff" stroke-width="10" stroke-linejoin="round" opacity="0"/><path d="${arc(i)}" fill="none" stroke="#0003" stroke-width="4"/></g>`));
        const go = k.add('<g><circle cx="200" cy="184" r="56" fill="#0000"/><g filter="url(#shS)"><circle cx="200" cy="184" r="48" fill="#e8e8f0"/></g><path d="M186 162l34 22-34 22z" fill="#2c2c36" stroke="#2c2c36" stroke-width="5" stroke-linejoin="round"/></g>');
        k.add('<g><g filter="url(#shS)"><rect x="96" y="368" width="208" height="58" rx="12" fill="#0f0f14"/></g><g id="ds"></g></g>');
        const shown = () => { k.$('#ds').innerHTML = range(4, i => i < s.n - 2 ? digit(k.code[i], 126 + i * 49, 397, 38, 'stroke="#7dffb0" stroke-width="14"') : `<path d="M${116 + i * 49} 414h20" stroke="#3a5a4a" stroke-width="5" stroke-linecap="round"/>`).join(''); };
        const lit = async (i, d) => { const l = pd[i].querySelector('.l'); tone(F[i], d / 1000, 'triangle', .13); l.setAttribute('opacity', .75); await k.wait(d); l.setAttribute('opacity', 0); };
        // une manche ajoute une touche ; une erreur fait seulement reprendre la manche en cours
        let busy = false, need = null; const len = () => Math.min(Q.length, s.n + 1);
        const play = async () => { if (busy) return; busy = true; need = null; await wake(); await k.wait(250); for (const i of Q.slice(0, len())) { await lit(i, 420); await k.wait(150); } need = 0; busy = false; };
        k.tap(go, play);
        pd.forEach((n, i) => k.tap(n, async () => { if (busy) return; if (need === null) return lit(i, 200); busy = true; await lit(i, 230); if (Q[need] !== i) { need = null; tone(140, .35, 'sawtooth', .06); await k.shake(k.$('#ds'), 6); busy = false; return; } need++; if (need === len()) { need = null; if (s.n < Q.length) s.n++; k.save(true); shown(); await k.wait(350); busy = false; if (s.n < Q.length) play(); return; } busy = false; }));
        shown();
        return {
            read: () => s.n >= Q.length ? k.code : '', C, busy: () => busy, need: () => need, len,
            wrong: async () => { for (const i of [0, 1, 2, 3]) { const l = pd[i].querySelector('.l'); l.setAttribute('opacity', .5); } tone(140, .3, 'sawtooth', .05); await k.wait(250); pd.forEach(n => n.querySelector('.l').setAttribute('opacity', 0)); },
            right: async () => { for (const i of [0, 1, 2, 3]) lit(i, 500); k.burst(...C, '#fff', 30, 190); await k.wait(850); }
        };
    },

    /* ─── Les trois projecteurs ─── */
    projecteurs(k) {
        const s = k.s, T = [...k.code].map(Number), C = ['#ff4a3a', '#3fd85a', '#4a7aff'], X = [92, 200, 308], rgb = v => `rgb(${v.map(q => Math.round(255 * (q / 6) ** .75)).join()})`;
        k.bg(`<rect width="400" height="440" fill="#17171d"/>${range(14, i => `<path d="M${i * 30} 0v224" stroke="#1d1d25" stroke-width="13"/>`).join('')}<path d="M0 224h400v216H0z" fill="#23232c"/><path d="M0 224h400" stroke="#34343f" stroke-width="5"/>${speck(.3)}`);
        k.add(`<g><g filter="url(#sh)"><circle cx="200" cy="116" r="104" fill="#0c0c10"/></g><circle cx="200" cy="116" r="97" fill="${rgb(T)}"/><circle id="mx" cx="200" cy="116" r="60"/></g>`);
        const kn = X.map((x, i) => k.add(`<g><rect x="${x - 7}" y="252" width="14" height="156" rx="7" fill="#0c0c10"/>${range(7, j => `<path d="M${x - 24} ${400 - j * 23}h11" stroke="#6a6a7a" stroke-width="2"/>${txt(x - 34, 405 - j * 23, j, 14, '#9a9aac', B)}`).join('')}<g class="k"><rect x="-38" y="-24" width="76" height="48" fill="#0000"/><g filter="url(#shS)"><rect x="-22" y="-13" width="44" height="26" rx="8" fill="${C[i]}"/></g><path d="M-12 0h24" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".7"/></g></g>`));
        const draw = () => { k.$('#mx').setAttribute('fill', rgb(s.v)); kn.forEach((n, i) => n.querySelector('.k').setAttribute('transform', `translate(${X[i]} ${400 - s.v[i] * 23})`)); };
        kn.forEach((n, i) => { let o; k.drag(n.querySelector('.k'), { start: () => { o = s.v[i]; k.sfx('pick'); }, move: (p, d) => { const v = clamp(o - Math.round(d.y / 23), 0, 6); if (v !== s.v[i]) { s.v[i] = v; k.sfx('tick'); draw(); } } }); }); draw();
        return {
            read: () => s.v.join('') === k.code ? k.code : '', X,
            wrong: async () => { const v = [...s.v]; for (const q of [[6, 6, 6], v, [6, 6, 6]]) { s.v = q; draw(); await k.wait(80); } s.v = v; draw(); },
            right: async () => { k.burst(200, 116, '#fff', 32, 190); await k.wait(850); }
        };
    },

    /* ─── Le rébus ─── */
    rebus(k) {
        const s = k.s, L = [...k.level.letters], ANS = k.level.answer, Y = [62, 164, 266], slots = Y.map(y => [96, y]), home = i => [38 + i * 54, 386];
        const egg = (x, y, z) => `<g transform="translate(${x} ${y}) scale(${z})"><path d="M0-34q22 4 26 34 0 28-26 28t-26-28q4-30 26-34z" fill="#fff4e0" stroke="#d8b890" stroke-width="3"/><path d="M-12-8q2-12 10-16" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none"/></g>`;
        const PIC = { roi: '<path d="M-34 6L-40-34l20 16L0-42l20 24 20-16-6 40z" fill="#f0b42a" stroke="#a8741a" stroke-width="3" stroke-linejoin="round"/><circle cx="-40" cy="-36" r="5" fill="#d8342a"/><circle cy="-44" r="5" fill="#3f8fd0"/><circle cx="40" cy="-36" r="5" fill="#d8342a"/><path d="M-32 6q0 34 32 36 32-2 32-36z" fill="#f2c9a0"/><path d="M-32 14q4 32 32 34 28-2 32-34-10 14-32 12-22 2-32-12z" fill="#e8e0d4"/><circle cx="-11" cy="14" r="3" fill="#222"/><circle cx="11" cy="14" r="3" fill="#222"/>', oeuf: egg(0, 4, 1.15), oeufs: egg(-42, 8, .86) + egg(42, 8, .86) + egg(0, -2, .96) };
        k.bg(`<rect width="400" height="440" fill="#e8b84a"/>${range(9, i => range(9, j => `<path d="M${i * 50 + (j % 2) * 25} ${j * 54}l6 12 13 2-9 9 2 13-12-6-12 6 2-13-9-9 13-2z" fill="#e2ae3c"/>`).join('')).join('')}${speck(.2)}${VIG}`);
        k.add(`<g>${Y.map((y, i) => `<g filter="url(#shS)"><rect x="24" y="${y - 46}" width="352" height="92" rx="14" fill="#fffdf4"/></g><rect x="68" y="${y - 30}" width="56" height="60" rx="10" fill="#f4e6c0" stroke="#c89a3a" stroke-width="3" stroke-dasharray="7 5"/><path d="M144 ${y}h20M154 ${y - 10}v20" stroke="#8a5a1a" stroke-width="5" stroke-linecap="round"/><g transform="translate(246 ${y}) scale(.880)">${PIC[k.level.pics[i]]}</g><path d="M322 ${y - 6}h18M322 ${y + 6}h18" stroke="#8a5a1a" stroke-width="4.500" stroke-linecap="round"/>${txt(357, y + 9, '?', 26, '#8a5a1a', B)}`).join('')}<path d="M0 334h400v106H0z" fill="#a8701c"/><path d="M0 334h400v8H0z" fill="#c88a2a"/></g>`);
        const ns = k.tokens({ html: i => `<rect x="-26" y="-34" width="52" height="68" fill="#0000"/><g filter="url(#shS)"><rect x="-22" y="-25" width="44" height="50" rx="8" fill="#d8402a"/></g>${txt(0, 12, L[i], 32, '#fff', B)}`, home, slots, a: s.a, r: 50 });
        return {
            read: () => range(3, j => { const i = s.a.indexOf(j); return i >= 0 && L[i] === ANS[j] ? k.code[j] : ''; }).join(''), home, slots,
            wrong: () => Promise.all(ns.map(n => k.shake(n, 5))),
            right: async () => { k.burst(200, 164, '#fff', 30, 190); await k.wait(850); }
        };
    },

    /* ─── La boîte à secret ─── */
    secret(k) {
        const s = k.s, C = [200, 212], A = 162, U = 27, MV = [[0, -1], [1, 0], [0, 1], [-1, 0]], Q = [[-1, -1], [0, -1], [0, 0], [-1, 0]], DP = [[-82, -40], [40, -84], [82, 40], [-40, 84]];
        k.bg(`<rect width="400" height="440" fill="#2f4a5a"/>${range(10, i => `<path d="M0 ${i * 48}h400" stroke="#35525f" stroke-width="18"/>`).join('')}${speck(.35)}${VIG}<g filter="url(#sh)"><rect x="${C[0] - A - 26}" y="${C[1] - A - 26}" width="${2 * A + 52}" height="${2 * A + 52}" rx="12" fill="url(#woodD)"/></g>`);
        k.add(`<defs><clipPath id="bx"><rect x="${C[0] - A}" y="${C[1] - A}" width="${2 * A}" height="${2 * A}"/></clipPath></defs><g><rect x="${C[0] - A}" y="${C[1] - A}" width="${2 * A}" height="${2 * A}" fill="#170d06"/>${DP.map(([x, y], i) => `<rect x="${C[0] + x - (i % 2 ? 36 : 62)}" y="${C[1] + y - (i % 2 ? 62 : 36)}" width="${i % 2 ? 72 : 124}" height="${i % 2 ? 124 : 72}" rx="6" fill="#c8302a"/>${digit(k.code[i], C[0] + x, C[1] + y - (i % 2 ? 12 : 0) , 54, 'stroke="#ffe9b0" stroke-width="15"')}${range(i + 1, j => `<circle cx="${C[0] + x + (i % 2 ? (j - i / 2) * 11 : 46)}" cy="${C[1] + y + (i % 2 ? 40 : (j - i / 2) * 11)}" r="3.500" fill="#ffe9b0"/>`).join('')}`).join('')}</g>`);
        const wd = ['woodM', 'woodL', 'woodM', 'woodL'], hold = k.add('<g clip-path="url(#bx)"></g>');
        const ns = Q.map(([a, b], i) => k.add(`<g><rect x="${C[0] + a * A}" y="${C[1] + b * A}" width="${A}" height="${A}" fill="url(#${wd[i]})" stroke="#2a1608" stroke-width="3"/>${range(3, j => { const x = C[0] + (a + .5) * A, y = C[1] + (b + .5) * A, r = 62 - j * 19; return `<path d="M${x} ${y - r}L${x + r} ${y} ${x} ${y + r} ${x - r} ${y}z" fill="${j % 2 ? '#e0b070' : '#5a3214'}" opacity=".8"/>`; }).join('')}</g>`, hold));
        // chaque panneau est retenu par son voisin : un jeu d'un seul cran fait tourner l'ouverture
        const lim = i => { const v = s.v, n = [v[1], v[2], v[3], v[0] + 1][i], m = [v[3] - 1, v[0], v[1], v[2]][i]; return [Math.max(0, m), Math.min(3, n)]; };
        const put = (i, d = s.v[i]) => ns[i].setAttribute('transform', `translate(${MV[i][0] * d * U} ${MV[i][1] * d * U})`);
        ns.forEach((n, i) => { put(i); let o, l, q; k.drag(n, { start: () => { o = q = s.v[i]; l = lim(i); k.sfx('pick'); }, move: (p, d) => { const w = o + (d.x * MV[i][0] + d.y * MV[i][1]) / U; q = clamp(w, l[0] - .1, l[1] + .1); put(i, q); }, end: () => { const v = clamp(Math.round(q), ...l), f = q; if (v !== s.v[i]) k.sfx('slide'); else k.sfx('tick'); s.v[i] = v; k.tween(110, u => put(i, lerp(f, v, u))).then(() => n._id == null && put(i)); } }); });
        return {
            read: () => s.v.every(v => v === 3) ? k.code : '', C, A, MV, Q, U,
            wrong: () => Promise.all(ns.map(n => k.shake(n, 4))),
            right: async () => { k.burst(...C, '#ffe9b0', 32, 190); await k.wait(850); }
        };
    },

    /* ─── La cocotte en papier ─── */
    cocotte(k) {
        const s = k.s, { sides: SD, under: UN, notes: NT } = k.level, C = [200, 136], COL = ['#e2503f', '#3f8fd0', '#4fae5a', '#f0b42a'];
        k.bg(`<rect width="400" height="440" fill="#f4c8b8"/>${range(8, i => range(9, j => `<circle cx="${i * 58 + (j % 2) * 29}" cy="${j * 54}" r="9" fill="#f0bca8"/>`).join('')).join('')}${speck(.2)}${VIG}`);
        k.add(`<g transform="rotate(-1 200 366)"><g filter="url(#sh)"><path d="M26 304h348v126H26z" fill="#fffdf4"/></g>${range(4, i => `<path d="M40 ${334 + i * 29}h320" stroke="#cfdcea" stroke-width="1.500"/>`).join('')}${txt(200, 326, 'Un mouvement par lettre du mot :', 14.5, '#5a4a6a', S)}${NT.map(([c, t], i) => `<text x="52" y="${354 + i * 29}" font-size="17.500" font-weight="700" fill="#3a2a4a"><tspan fill="${COL[['ROUGE', 'BLEU', 'VERT', 'JAUNE'].indexOf(c)]}" font-weight="800">${c}</tspan>, puis ${t}</text>`).join('')}</g>`);
        const bd = k.add('<g></g>'), flaps = [];
        const show = () => {
            bd.innerHTML = ''; flaps.length = 0; const [x, y] = C, m = s.n % 2; let h = '';
            if (!s.n) { h = `<g filter="url(#sh)">${range(4, i => { const [a, b] = [[-1, -1], [1, -1], [1, 1], [-1, 1]][i]; return `<path d="M${x} ${y}L${x + a * 104} ${y}L${x + a * 104} ${y + b * 104}L${x} ${y + b * 104}z" fill="${COL[i]}"/>`; }).join('')}</g><path d="M${x - 104} ${y}h208M${x} ${y - 104}v208M${x - 104} ${y - 104}l208 208M${x + 104} ${y - 104}l-208 208" stroke="#0003" stroke-width="2.500"/>${['ROUGE', 'BLEU', 'VERT', 'JAUNE'].map((t, i) => txt(x + [-54, 54, 54, -54][i], y + [-62, -62, 74, 74][i], t, 15, '#fff', B)).join('')}`; k.add(`<g>${h}</g>`, bd); return; }
            // ouverte dans un sens ou dans l'autre : quatre nombres sur huit
            k.add(`<g filter="url(#sh)" transform="rotate(${m ? 0 : 90} ${x} ${y})"><path d="M${x - 118} ${y - 104}L${x - 22} ${y - 128} ${x - 8} ${y} ${x - 22} ${y + 128} ${x - 118} ${y + 104}L${x - 132} ${y}z" fill="#fffdf4"/><path d="M${x + 118} ${y - 104}L${x + 22} ${y - 128} ${x + 8} ${y} ${x + 22} ${y + 128} ${x + 118} ${y + 104}L${x + 132} ${y}z" fill="#fffdf4"/><path d="M${x - 118} ${y - 104}l-14 104 14 104-22-20v-168zM${x + 118} ${y - 104}l14 104-14 104 22-20v-168z" fill="${m ? COL[0] : COL[2]}"/></g>`, bd);
            const P = m ? [[-74, -58], [74, -58], [74, 58], [-74, 58]] : [[-58, -74], [58, -74], [58, 74], [-58, 74]];
            SD[m ? 0 : 1].forEach((v, i) => { const [a, b] = P[i], op = s.f === v, f = k.add(`<g transform="translate(${x + a} ${y + b})"><rect x="-46" y="-46" width="92" height="92" fill="#0000"/>${op ? `<path d="M-38 34L0-40 38 34z" fill="#ffd87a" stroke="#c89a3a" stroke-width="2.500" stroke-linejoin="round"/>${digit(UN[v], 0, 12, 36, 'stroke="#5a2a10" stroke-width="16"')}` : `<path d="M-38 34L0-40 38 34z" fill="#f0e8d8" stroke="#b8a888" stroke-width="2.500" stroke-linejoin="round"/>${txt(0, 25, v, 32, ['#e2503f', '#3f8fd0', '#4fae5a', '#c8901a'][i], B)}`}</g>`, bd); flaps.push([v, x + a, y + b]); k.tap(f, () => { s.f = s.f === v ? -1 : v; k.sfx('slide'); k.save(true); show(); }); });
        };
        const btn = (x, w, t, c, fn) => { const n = k.add(`<g transform="translate(${x} 276)"><rect x="${-w / 2 - 4}" y="-26" width="${w + 8}" height="50" fill="#0000"/><g filter="url(#shS)"><rect x="${-w / 2}" y="-19" width="${w}" height="38" rx="19" fill="${c}"/></g>${txt(0, 7, t, 17, '#fff', B)}</g>`); k.tap(n, fn); };
        btn(130, 170, 'Un mouvement', '#7a4a9a', () => { s.n++; s.f = -1; k.sfx('drop'); show(); }); btn(300, 116, 'Refermer', '#a88a7a', () => { s.n = 0; s.f = -1; k.sfx('slide'); show(); }); show();
        return {
            read: () => NT.map(([c, t]) => { const v = SD[c.length % 2 ? 0 : 1]; return UN[t.includes('grand') ? Math.max(...v) : Math.min(...v)]; }).join(''), flap: v => flaps.find(f => f[0] === v)?.slice(1),
            wrong: () => k.shake(bd, 6),
            right: async () => { k.burst(...C, '#ffd87a', 30, 180); await k.wait(850); }
        };
    },

    /* ─── Les fausses pièces ─── */
    fausse(k) {
        const s = k.s, BAD = [...k.code].map(Number), home = i => [42 + i * 39.5, 396], PX = [98, 302];
        k.bg(`<rect width="400" height="440" fill="#4a3a5a"/>${range(9, i => `<path d="M${i * 50} 0v440" stroke="#524163" stroke-width="20"/>`).join('')}${speck(.35)}${VIG}<path d="M0 356h400v84H0z" fill="url(#woodM)"/><path d="M0 356h400" stroke="#c89a5a" stroke-width="5"/>`);
        k.add('<g><g filter="url(#sh)"><path d="M192 74h16v250h-16z" fill="url(#brass)"/><path d="M134 324h132l14 30H120z" fill="url(#brass)"/></g><g id="bm"><path d="M90 70h220" stroke="#a8741a" stroke-width="13" stroke-linecap="round"/><path d="M90 68h220" stroke="#ffe08a" stroke-width="4" stroke-linecap="round"/></g><circle cx="200" cy="70" r="13" fill="url(#brass)"/></g>');
        const pan = PX.map(() => k.add('<g><path d="M0 0L-62 150M0 0L62 150" stroke="#d8b060" stroke-width="2.500"/><g filter="url(#shS)"><path d="M-78 150H78q-14 34-78 34t-78-34z" fill="url(#brass)"/></g></g>'));
        const W = i => BAD.includes(i + 1) ? 9 : 10, diff = () => range(9, i => i).reduce((a, i) => a + (s.a[i] < 0 ? 0 : (s.a[i] ? 1 : -1) * W(i)), 0); let an = clamp(diff() * 3, -13, 13);
        const pv = j => { const a = an * RAD, d = j ? 110 : -110; return [200 + d * Math.cos(a), 70 + d * Math.sin(a)]; };
        const spot = i => { if (s.a[i] < 0) return home(i); const l = range(9, q => q).filter(q => s.a[q] === s.a[i]), n = l.indexOf(i), [x, y] = pv(s.a[i]); return [x - 44 + (n % 3) * 44, y + 130 - (n / 3 | 0) * 38]; };
        const cn = range(9, i => k.add(`<g><circle r="22" fill="#0000"/><g filter="url(#shS)"><circle r="18" fill="#f0c23a" stroke="#a87a14" stroke-width="3"/></g><circle r="12.500" fill="none" stroke="#a87a14" stroke-width="1.500" stroke-dasharray="3 3"/>${txt(0, 7, i + 1, 19, '#5a3a08', B)}</g>`)), pos = range(9, spot);
        const put = i => cn[i].setAttribute('transform', `translate(${at(pos[i])})`);
        k.loop((t, dt) => { const w = clamp(diff() * 3, -13, 13); if (Math.abs(w - an) > .02) an += (w - an) * Math.min(1, dt * 6); k.$('#bm').setAttribute('transform', `rotate(${an.toFixed(2)} 200 70)`); pan.forEach((n, j) => n.setAttribute('transform', `translate(${at(pv(j))})`)); cn.forEach((n, i) => { if (n._id != null) return; const g = spot(i), x = g[0] - pos[i][0], y = g[1] - pos[i][1]; if (Math.abs(x) + Math.abs(y) > .1) { const e = Math.min(1, dt * 14); pos[i] = [pos[i][0] + x * e, pos[i][1] + y * e]; put(i); } }); });
        cn.forEach((n, i) => { put(i); let o; k.drag(n, { start: () => { o = [...pos[i]]; n.parentNode.append(n); k.sfx('pick'); }, move: (p, d) => { pos[i] = [clamp(o[0] + d.x, 16, 384), clamp(o[1] + d.y, 16, 424)]; put(i); }, end: (p, tap) => { const was = s.a[i]; s.a[i] = tap ? was < 0 ? -1 : -1 : pos[i][1] > 340 ? -1 : pos[i][0] < 200 ? 0 : 1; k.sfx('drop'); } }); });
        return {
            read: () => k.code, home, diff, angle: () => an, spot,
            wrong: () => Promise.all(pan.map(n => k.shake(n, 5))),
            right: async () => { k.burst(200, 120, '#ffe08a', 32, 190); await k.wait(850); }
        };
    },

    /* ─── D'un seul trait ─── */
    trait(k) {
        const s = k.s, FG = k.level.figs;
        k.bg(`<rect width="400" height="440" fill="#f4f0e4"/>${range(18, i => `<path d="M${i * 24} 0v440M0 ${i * 26}h400" stroke="#dfe6ea" stroke-width="1.500"/>`).join('')}<path d="M44 0v440" stroke="#f0b8b0" stroke-width="2"/>${VIG.replace('/>', ' opacity=".35"/>')}`);
        const E = FG.map(f => f.edges.map(([a, b]) => [a, b])), key = (a, b) => a < b ? a + '-' + b : b + '-' + a, NUM = FG.map(f => f.nodes);
        k.add(`<g>${FG.map((f, q) => `<g>${E[q].map(([a, b]) => `<path d="M${f.nodes[a].slice(1).join(' ')}L${f.nodes[b].slice(1).join(' ')}" stroke="#aab8c4" stroke-width="9" stroke-linecap="round"/>`).join('')}<path id="p${q}" fill="none" stroke="#e2503f" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></g>`).join('')}
            ${FG.map((f, q) => f.nodes.map(([n, x, y]) => `<circle cx="${x}" cy="${y}" r="16" fill="#fff" stroke="#2f4a5e" stroke-width="3.500"/>${txt(x, y + 7, n, 19, '#2f4a5e', B)}`).join('')).join('')}
            ${[[88, '1'], [276, '2']].map(([x], q) => `<g transform="translate(${x + 24} 414)">${range(q + 1, j => `<circle cx="${-64 + (j - q / 2) * 11}" cy="-1" r="4" fill="#e2503f"/>`).join('')}<rect x="-42" y="-19" width="34" height="36" rx="6" fill="#fff" stroke="#2f4a5e" stroke-width="2.500" stroke-dasharray="5 4"/>${txt(6, 7, '<'.replace('<', '&lt;'), 22, '#2f4a5e', B)}<rect x="20" y="-19" width="34" height="36" rx="6" fill="#fff" stroke="#2f4a5e" stroke-width="2.500" stroke-dasharray="5 4"/></g>`).join('')}</g>`);
        const draw = q => k.$('#p' + q).setAttribute('d', s.p[q].length ? 'M' + s.p[q].map(i => NUM[q][i].slice(1).join(' ')).join('L') + (s.p[q].length === 1 ? 'h.1' : '') : '');
        const hit = k.add('<rect width="400" height="390" fill="#0000"/>'), near = (p, r) => { for (let q = 0; q < 2; q++) { const i = NUM[q].findIndex(n => Math.hypot(n[1] - p.x, n[2] - p.y) < r); if (i >= 0) return [q, i]; } }; let q = -1;
        k.drag(hit, { start: p => { const n = near(p, 30); q = n ? n[0] : -1; if (n && s.p[q].at(-1) !== n[1]) s.p[q] = [n[1]]; if (n) { k.sfx('pick'); draw(q); } }, move: p => { if (q < 0) return; const n = near(p, 21); if (!n || n[0] !== q) return; const l = s.p[q].at(-1), i = n[1]; if (i === l || !E[q].some(([a, b]) => key(a, b) === key(l, i))) return; const used = s.p[q].slice(1).map((v, j) => key(s.p[q][j], v)); if (used.at(-1) === key(l, i)) { s.p[q].pop(); draw(q); return; } if (used.includes(key(l, i))) return; s.p[q].push(i); k.sfx('tick'); draw(q); } });
        draw(0); draw(1);
        const odd = q => NUM[q].map((n, i) => i).filter(i => E[q].filter(e => e.includes(i)).length % 2).map(i => +NUM[q][i][0]).sort((a, b) => a - b);
        return {
            read: () => [0, 1].map(q => odd(q).join('')).join(''), done: q => s.p[q].length === E[q].length + 1, near,
            wrong: () => Promise.all([0, 1].map(q => k.shake(k.$('#p' + q), 5))),
            right: async () => { k.burst(200, 200, '#e2503f', 30, 190); await k.wait(850); }
        };
    },

    /* ─── Le manoir ─── */
    manoir(k) {
        const s = k.s, { doors: DR, path: PA, riddles: RD } = k.level, WL = ['#6a3a4a', '#3a5a6a', '#5a6a3a', '#6a5a2a', '#4a3a6a', '#2f5a4a', '#7a4a2a', '#4a4a5a'];
        const IC = {
            lion: '<circle r="19" fill="#c87a2a"/><circle r="12.500" fill="#f0b85a"/><circle cx="-4.500" cy="-2" r="1.900" fill="#222"/><circle cx="4.500" cy="-2" r="1.900" fill="#222"/><path d="M-3 3h6l-3 3zM0 6v3" fill="#222" stroke="#222" stroke-width="1.500"/>', poisson: '<path d="M-10 0q10-13 24 0-14 13-24 0z" fill="#4fa8d8"/><path d="M-8 0l-11-9v18z" fill="#3a86b4"/><circle cx="7" cy="-2" r="2" fill="#222"/>', cheval: '<path d="M-14 18q-2-26 12-32l2-6 5 5q10 6 11 18l-8 3-6-4q0 8 6 16z" fill="#8a5a34"/><circle cx="4" cy="-6" r="2" fill="#222"/>',
            soleil: `<path d="${starPath(0, 0, 20, .68, 10)}" fill="#ffc83a"/><circle r="11" fill="#ffe07a"/>`, lune: '<path d="M4-18a18 18 0 1 0 13 25A15 15 0 0 1 4-18z" fill="#f4ecc8"/>', lampe: '<path d="M-14 0L-7-16H7L14 0z" fill="#ffe07a"/><path d="M0 0v13M-8 15H8" stroke="#8a6a3a" stroke-width="4" stroke-linecap="round"/>',
            escargot: '<path d="M-18 13h30q7 0 7-8v-8" stroke="#d8b080" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="-4" cy="-1" r="12" fill="#a8603a"/><path d="M-4-1a4 4 0 1 1 4 4 8 8 0 1 1 3-8" stroke="#f0c8a0" stroke-width="2.500" fill="none"/><path d="M18-4l-3-8M20-4l4-7" stroke="#d8b080" stroke-width="2.500"/>', oiseau: '<path d="M-15 3q0-15 14-15 11 0 11 11 0 13-13 13-8 0-12-9z" fill="#e2604a"/><path d="M10-4l8 3-8 4z" fill="#f0a02a"/><circle cx="4" cy="-4" r="2" fill="#222"/>', cle: '<circle cx="-9" r="8" fill="none" stroke="#f0c23a" stroke-width="5"/><path d="M-1 0h19M12 0v8M18 0v7" stroke="#f0c23a" stroke-width="5" stroke-linecap="round"/>',
            ciseaux: '<path d="M-12-16L8 10M12-16L-8 10" stroke="#cfd8de" stroke-width="5" stroke-linecap="round"/><circle cx="-10" cy="13" r="5.500" fill="none" stroke="#d8342a" stroke-width="4"/><circle cx="10" cy="13" r="5.500" fill="none" stroke="#d8342a" stroke-width="4"/>', horloge: '<circle r="18" fill="#fffaf0" stroke="#8a5a30" stroke-width="4.500"/><path d="M0 0V-11M0 0l8 4" stroke="#222" stroke-width="3" stroke-linecap="round"/>', sapin: '<path d="M0-20l11 14H6l10 12H-16L-6-6h-5z" fill="#3f8a4a"/><path d="M0 6v12" stroke="#6b4422" stroke-width="6"/>'
        };
        k.bg('<rect width="400" height="440" fill="#1a1418"/>');
        const rm = k.add('<g></g>'); const dep = () => s.p.length, good = () => s.p.every((v, i) => v === PA[i]), num = () => dep() ? good() ? k.code[dep() - 1] : s.p.reduce((a, v, i) => a * 3 + v + i * 5 + 2, 4) % 10 : '';
        const X = [66, 200, 334]; let busy = false;
        const draw = () => {
            const d = dep(), c = d ? WL[(s.p.reduce((a, v) => a * 3 + v + 1, 0)) % 8] : '#7a5a3a';
            rm.innerHTML = `<rect y="0" width="400" height="300" fill="${c}"/>${range(14, i => `<path d="M${i * 30 + 8} 0v300" stroke="#fff" stroke-width="7" opacity=".06"/>`).join('')}<path d="M0 300h400v34H0z" fill="#3a2418"/><path d="M0 252h400v8H0z" fill="#000" opacity=".18"/>`;
            k.add(`<g><g filter="url(#shS)"><rect x="152" y="10" width="96" height="76" rx="5" fill="#c89a4a"/></g><rect x="161" y="19" width="78" height="58" fill="#fbf4e2"/>${d ? digit(num(), 200, 48, 42, 'stroke="#3a2418" stroke-width="15"') : '<path d="M176 66V44l24-17 24 17v22z" fill="#a8703a"/>'}</g>`, rm);
            if (d < DR.length) DR[d].forEach((t, i) => { const n = k.add(`<g><rect x="${X[i] - 54}" y="96" width="108" height="206" fill="#0000"/><circle cx="${X[i]}" cy="122" r="25" fill="#1f1812" stroke="#c89a4a" stroke-width="3"/><g transform="translate(${X[i]} 122) scale(.920)">${IC[t]}</g><g filter="url(#shS)"><path d="M${X[i] - 38} 300V182q0-26 38-26t38 26v118z" fill="#5a3418"/></g><path d="M${X[i] - 28} 300V186q0-18 28-18t28 18v114z" fill="#7a4a24"/><path d="M${X[i] - 18} 226h36M${X[i] - 18} 288h36M${X[i] - 18} 226v62M${X[i] + 18} 226v62" stroke="#5a3418" stroke-width="3"/><circle cx="${X[i] + 20}" cy="246" r="4.500" fill="#ffd87a"/></g>`, rm); k.tap(n, () => go(i)); });
            else k.add(`<g><path d="M120 300v-86q0-46 80-46t80 46v86z" fill="#241610"/><path d="M200 292q-30-18-14-46 4 12 12 12-6-28 16-42 0 20 14 32 12 26-28 44z" fill="#ff8a3a"/><path d="M200 292q-16-12-4-28 10 8 12 4 10 14-8 24z" fill="#ffe07a"/></g>`, rm);
            if (d) { const n = k.add('<g transform="translate(40 40)"><rect x="-38" y="-38" width="76" height="76" fill="#0000"/><g filter="url(#shS)"><circle r="23" fill="#fbf4e2"/></g><path d="M11 9q2-14-14-14h-8M-5-12l-7 7 7 7" stroke="#3a2418" stroke-width="4.500" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>', rm); k.tap(n, () => go(-1)); }
        };
        k.add(`<g pointer-events="none"><g filter="url(#sh)"><path d="M14 330h372v104H14z" fill="#f4e8cc"/></g>${RD.map((t, i) => `<circle cx="32" cy="${349 + i * 23}" r="3.500" fill="#a8341c"/><text x="44" y="${354 + i * 23}" font-size="15" font-weight="600" fill="#3a2418">${t}</text>`).join('')}</g>`);
        const go = async i => { if (busy) return; busy = true; k.sfx('drop'); const x = i < 0 ? 200 : X[i]; await k.tween(260, v => { rm.setAttribute('transform', `translate(${x} 220) scale(${i < 0 ? 1 - v * .15 : 1 + v * .9}) translate(${-x} -220)`); rm.setAttribute('opacity', 1 - v); }); i < 0 ? s.p.pop() : s.p.push(i); k.save(true); draw(); rm.removeAttribute('transform'); await k.tween(200, v => rm.setAttribute('opacity', v)); busy = false; };
        draw();
        return {
            read: () => dep() === 4 && good() ? k.code : '', X, busy: () => busy,
            wrong: () => k.shake(rm, 5),
            right: async () => { k.burst(200, 160, '#ffd87a', 30, 190); await k.wait(850); }
        };
    },

    /* ─── La machine à écrire ─── */
    dactylo(k) {
        const s = k.s, MP = [...k.level.map], X = i => 56 + (i % 5) * 72, Y = i => 344 + (i / 5 | 0) * 62, K = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0];
        k.bg(`<rect width="400" height="440" fill="#c8a47a"/>${range(9, i => `<path d="M0 ${i * 52}h400" stroke="#c09a6e" stroke-width="22"/>`).join('')}${speck(.35)}${VIG}`);
        const pp = k.add(`<g><g filter="url(#sh)"><path d="M84 -6h232v232H84z" fill="#fffdf6"/></g><g id="tx"></g></g>`);
        k.add(`<g><g filter="url(#sh)"><rect x="34" y="206" width="332" height="34" rx="17" fill="#22282c"/><rect x="18" y="212" width="22" height="22" rx="6" fill="#8a9298"/><rect x="360" y="212" width="22" height="22" rx="6" fill="#8a9298"/><path d="M40 240h320l30 192H10z" fill="#2f7a72"/></g><path d="M56 252h288l6 44H50z" fill="#1c4f4a"/><path d="M150 296q50-40 100 0" fill="none" stroke="#cfd8dc" stroke-width="3"/><g id="ar"></g></g>`);
        const F = 'style="font-family:\'Courier New\',monospace"';
        const draw = () => { k.$('#tx').innerHTML = `<text x="104" y="44" font-size="18" font-weight="700" fill="#2a2a32" ${F}>Code du coffre :</text><text x="200" y="88" font-size="38" font-weight="700" fill="#2a2a32" text-anchor="middle" letter-spacing="8" ${F}>${k.level.typed}</text><path d="M104 104h192" stroke="#d8d0c0" stroke-width="2" stroke-dasharray="6 5"/><text x="104" y="140" font-size="18" font-weight="700" fill="#5a6a8a" ${F}>Essai :</text><text x="104" y="184" font-size="32" font-weight="700" fill="#2a4a9a" letter-spacing="5" ${F}>${s.t}</text>`; };
        K.forEach((d, i) => { const n = k.add(`<g transform="translate(${X(i)} ${Y(i)})"><rect x="-35" y="-31" width="70" height="62" fill="#0000"/><g class="c"><g filter="url(#shS)"><circle r="23" fill="#d8dfe3"/></g><circle r="18.500" fill="#1c2024"/>${txt(0, 8, d, 23, '#fff', B)}</g></g>`); k.tap(n, async () => { if (s.t.length >= 8) s.t = ''; s.t += MP[d]; noise(.03, .2, 2600, 2); tone(320, .03, 'square', .04); draw(); k.save(true); const c = n.querySelector('.c'); await k.tween(130, v => { c.setAttribute('transform', `translate(0 ${(5 * Math.sin(v * Math.PI)).toFixed(1)})`); k.$('#ar').innerHTML = `<path d="M200 296L${(200 + (i % 5 - 2) * 14 * (1 - Math.sin(v * Math.PI))).toFixed(1)} ${(276 - 54 * Math.sin(v * Math.PI)).toFixed(1)}" stroke="#dfe7ea" stroke-width="4" stroke-linecap="round"/>`; }); k.$('#ar').innerHTML = ''; }); });
        const er = k.add('<g transform="translate(340 170)"><rect x="-34" y="-30" width="68" height="60" fill="#0000"/><g filter="url(#shS)"><rect x="-22" y="-16" width="44" height="32" rx="7" fill="#f4a0b0"/><path d="M-22 4h44v5q0 7-7 7h-30q-7 0-7-7z" fill="#4a7ab0"/></g></g>'); k.tap(er, () => { s.t = ''; k.sfx('slide'); draw(); });
        draw();
        return {
            read: () => [...k.level.typed].map(c => MP.indexOf(+c)).join(''), key: d => [X(K.indexOf(d)), Y(K.indexOf(d))],
            wrong: () => k.shake(pp, 5),
            right: async () => { k.burst(200, 90, '#ffd87a', 30, 180); await k.wait(850); }
        };
    }
};
