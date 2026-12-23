import { digit, txt, clamp, lerp, mod, range, polar, starPath, seeded, wood, speck, VIG, noise, tone, vibrate, RAD } from '../core/kit.js';

export default {
    /* ─── Le vieux téléphone ─── */
    telephone(k) {
        const s = k.s, C = [200, 286], HR = 88, val = i => i === 9 ? 10 : i + 1, base = i => -42 - i * 28, STOP = 22, need = i => STOP - base(i);
        k.bg(`<rect width="400" height="440" fill="#2f5a4e"/>${range(9, i => `<path d="M${i * 50} 0V440" stroke="#356657" stroke-width="22"/>`).join('')}${VIG}<rect y="396" width="400" height="44" fill="#5b3a22"/><g filter="url(#sh)"><path d="M62 424q-4-150 40-226h196q44 76 40 226z" fill="#1b1d22"/></g><path d="M70 420q-2-142 38-214" stroke="#ffffff30" stroke-width="4" fill="none"/>`);
        const pulses = (str, y, col, w = 344) => { const n = [...str].map(c => +c || 10), tot = n.reduce((a, b) => a + b, 0), g = 24, st = Math.min(11, (w - g * (n.length - 1)) / Math.max(1, tot)); let x = 28 + (w - st * tot - g * (n.length - 1)) / 2, o = ''; for (const c of n) { for (let j = 0; j < c; j++) o += `<path d="M${(x + j * st + st / 2).toFixed(1)} ${y + 13}v-26" stroke="${col}" stroke-width="${Math.min(4.500, st * .45).toFixed(1)}" stroke-linecap="round"/>`; x += c * st + g; } return o; };
        k.add(`<g><g filter="url(#shS)"><rect x="14" y="14" width="372" height="66" rx="6" fill="#f3e4bd"/></g><path d="M14 30H386" stroke="#c9b27c"/><text x="24" y="26" font-size="11" font-weight="700" fill="#8a2f22">ÉCOUTE N° 12</text>${pulses(k.code, 56, '#33291c')}
            <g filter="url(#shS)"><rect x="14" y="90" width="372" height="58" rx="6" fill="#fbf7ea"/></g><text x="24" y="106" font-size="11" font-weight="700" fill="#2f5a4e">TA BANDE</text><g id="mine"></g></g>
            <path d="M52 194q0-26 30-26h236q30 0 30 26 0 16-18 18l-40-4q-10-2-12-14H122q-2 12-12 14l-40 4q-18-2-18-18z" fill="#24272e"/><path d="M60 188q4-14 24-14h232" stroke="#ffffff40" stroke-width="4" fill="none" stroke-linecap="round"/>
            <circle cx="${C[0]}" cy="${C[1]}" r="118" fill="#d8dde2"/><circle cx="${C[0]}" cy="${C[1]}" r="112" fill="#f4efe0"/>${range(10, i => { const [x, y] = polar(...C, HR, base(i)); return digit((i + 1) % 10, x, y, 20, 'stroke="#26282e" stroke-width="15"'); }).join('')}
            <g id="wheel"><path fill-rule="evenodd" fill="#20232a" d="M0-114a114 114 0 1 1 0 228 114 114 0 0 1 0-228z${range(10, i => { const [x, y] = polar(0, 0, HR, base(i)); return `M${(x - 18.500).toFixed(1)} ${y.toFixed(1)}a18.500 18.500 0 1 0 37 0 18.500 18.500 0 1 0-37 0z`; }).join('')}"/><g fill="none" stroke="#5a606b" stroke-width="2">${range(10, i => { const [x, y] = polar(0, 0, HR, base(i)); return `<circle cx="${x}" cy="${y}" r="18.500"/>`; }).join('')}<circle r="113"/></g><path d="M-92-52a106 106 0 0 1 90-54" stroke="#fff4" stroke-width="5" fill="none" stroke-linecap="round"/></g>
            <circle cx="${C[0]}" cy="${C[1]}" r="46" fill="url(#steel)"/><circle cx="${C[0]}" cy="${C[1]}" r="38" fill="#f4efe0"/><path d="M${C[0] - 10} ${C[1] - 16}h20v32h-20z" fill="none" stroke="#8a2f22" stroke-width="3"/><path id="stop" d="M${polar(...C, 72, STOP + 14)}L${polar(...C, 122, STOP + 6)}" stroke="url(#steel)" stroke-width="9" stroke-linecap="round"/><path d="M${polar(...C, 72, STOP + 14)}L${polar(...C, 122, STOP + 6)}" stroke="#eef2f5" stroke-width="3" stroke-linecap="round"/>
            <g id="hit">${range(10, i => { const [x, y] = polar(...C, HR, base(i)); return `<circle cx="${x}" cy="${y}" r="22" fill="#0000"/>`; }).join('')}</g>`);
        const wheel = k.$('#wheel'), mine = k.$('#mine'); let a = 0, busy = false;
        const turn = () => wheel.setAttribute('transform', `translate(${C}) rotate(${a})`);
        const tape = (d = s.d) => { mine.innerHTML = d ? pulses(d, 128, '#2f5a4e') : ''; };
        const ang = p => Math.atan2(p.y - C[1], p.x - C[0]) / RAD;
        [...k.$('#hit').children].forEach((n, i) => {
            let last, max, tk;
            k.drag(n, {
                when: () => !busy, start: p => { last = ang(p); a = 0; max = false; tk = 0; k.sfx('pick'); },
                move: p => { const q = ang(p); a = clamp(a + mod(q - last + 180, 360) - 180, 0, need(i)); last = q; if (Math.abs(a - tk) > 14) { tk = a; noise(.02, .05, 1500, 3); } if (a >= need(i) - 5 && !max) { max = true; k.sfx('drop'); } if (a < need(i) - 24) max = false; turn(); },
                end: async (p, tap) => {
                    busy = true; const from = a, v = val(i);
                    if (tap) { k.say('Tourne le cadran jusqu\'à la butée.'); }
                    if (max) { s.d = (s.d + (v % 10)).slice(-4); k.save(true); }
                    let done = 0; const prev = s.d.slice(0, -1);
                    await k.tween(max ? 160 + v * 85 : 220, u => { a = from * (1 - u); turn(); if (max) { const c = Math.min(v, Math.floor(u * v + .001)); if (c > done) { done = c; tone(210, .03, 'square', .06); noise(.03, .1, 2400, 4); mine.innerHTML = pulses(prev, 128, '#2f5a4e') + ''; } } }, t => t);
                    a = 0; turn(); tape(); k.sfx('tick'); busy = false;
                }
            });
        });
        turn(); tape();
        return {
            read: () => s.d === k.code ? s.d : '',
            wrong: async () => { [0, .22, .44].forEach(t => tone(440, .16, 'square', .04, 440, t)); await k.shake(wheel.parentNode.querySelector('#stop'), 4, 520); },
            right: async () => { range(3, i => { tone(880, .09, 'triangle', .09, 880, i * .1); tone(1100, .09, 'triangle', .09, 1100, i * .1 + .05); }); k.burst(200, 180, '#ffcf7a'); await k.tween(850, (_, u) => { a = Math.sin(u * 50) * 3 * (1 - u); turn(); }, t => t); }
        };
    },

    /* ─── Vue rasante ─── */
    rasante(k) {
        const s = k.s, C = [200, 204];
        k.bg(`${wood('woodM', 'H', .5)}<rect width="400" height="440" fill="#2a2418" opacity=".45"/>${VIG}`);
        // chiffres étirés cinq fois : la hauteur (vue I) ou la largeur (vue II) ne redevient normale qu'à plat
        const st = (n, x, y, sx, sy) => `<path d="${digit(n, 0, 0, 100).match(/d="([^"]+)"/)[1]}" transform="translate(${x - 30 * sx} ${y - 50 * sy}) scale(${sx} ${sy})" fill="none" stroke="#1d1a14" stroke-width="15" stroke-linecap="butt" stroke-linejoin="miter"/>`;
        const c = k.code;
        k.add(`<g id="eyes">${[[200, 414, 0, 1], [382, 204, -90, 2]].map(([x, y, r, n]) => `<g transform="translate(${x} ${y})"><circle r="17" fill="#1d1a14" stroke="#ffe08a" stroke-width="2"/>${txt(0, 6, n === 1 ? 'I' : 'II', 16, '#ffe08a', 'font-weight="800"')}</g><path d="M${x + (n === 1 ? -9 : -26)} ${y + (n === 1 ? -26 : 9)}l9-9 9 9" transform="rotate(${r} ${x + (n === 1 ? 0 : -26)} ${y + (n === 1 ? -26 : 0)})" fill="none" stroke="#ffe08a" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" opacity=".8"/>`).join('')}</g><g id="sh"><g id="fl"><rect x="-150" y="-150" width="300" height="300" fill="#0006" transform="translate(5 9)"/><rect x="-150" y="-150" width="300" height="300" fill="#f6efd9"/><rect x="-150" y="-150" width="300" height="300" fill="none" stroke="#cbbd95" stroke-width="2"/>${st(c[0], -58, 0, .62, 2.800)}${st(c[1], 58, 0, .62, 2.800)}${st(c[2], 0, -58, 2.800, .62).replace('translate(-84', 'translate(-150')}${''}</g></g>`);
        k.$('#fl').innerHTML = `<rect x="-150" y="-150" width="300" height="300" fill="#0006" transform="translate(5 9)"/><rect x="-150" y="-150" width="300" height="300" fill="#f6efd9"/><rect x="-150" y="-150" width="300" height="300" fill="none" stroke="#cbbd95" stroke-width="2"/>${st(c[0], -44, 0, .56, 2.800)}${st(c[1], 44, 0, .56, 2.800)}${st(c[2], -74, 0, 2.350, .56)}${st(c[3], 74, 0, 2.350, .56)}`;
        const fl = k.$('#fl');
        // s.x, s.y : inclinaison de -1 à 1 (0 = feuille à plat face au joueur) ; elle reste là où le joueur la lâche
        const draw = () => { const a = Math.abs(s.x), b = Math.abs(s.y), m = Math.max(a, b), z = 1 + .55 * m * m; k.$('#sh').setAttribute('transform', `translate(${C})`); fl.setAttribute('transform', `scale(${z * (1 - .8 * a)} ${z * (1 - .8 * b)})`); };
        const hit = k.add('<rect width="400" height="440" fill="#0000"/>'); let ax, o;
        k.drag(hit, {
            start: () => { ax = null; o = { x: s.x, y: s.y }; },
            move: (p, d) => {
                if (!ax) { if (Math.hypot(d.x, d.y) < 8) return; ax = Math.abs(d.x) > Math.abs(d.y) ? 'x' : 'y'; k.sfx('slide'); }
                const other = ax === 'x' ? 'y' : 'x';
                s[ax] = clamp(o[ax] + d[ax] / 150, -1, 1); s[other] = o[other] * clamp(1 - Math.abs(d[ax]) / 60, 0, 1); draw();
            }
        });
        draw();
        return {
            read: () => { const a = Math.abs(s.x), b = Math.abs(s.y); return b > .85 && a < .1 ? c.slice(0, 2) : a > .85 && b < .1 ? c.slice(2) : ''; },
            wrong: async () => { const f = [s.x, s.y]; await k.tween(480, (_, u) => { s.x = clamp(f[0] + .12 * Math.abs(Math.sin(u * 14)) * (1 - u), -1, 1); draw(); }, t => t); [s.x, s.y] = f; draw(); },
            right: async () => { const f = [s.x, s.y]; k.burst(200, 204, '#ffe08a', 26, 180); await k.tween(850, (_, u) => { s.x = Math.max(0, Math.sin(u * Math.PI * 2)); s.y = Math.max(0, -Math.sin(u * Math.PI * 2)); draw(); }, t => t); [s.x, s.y] = f; draw(); }
        };
    },

    /* ─── Poudre à empreintes ─── */
    empreintes(k) {
        const s = k.s, R = seeded(21), KEYS = '123456789C0V', kx = i => 116 + (i % 3) * 84, ky = i => 88 + (i / 3 | 0) * 68;
        k.bg(`<rect width="400" height="440" fill="#2d3c57"/>${speck(.4)}<g stroke="#3a4c6c" stroke-width="1.500">${range(9, i => `<path d="M${i * 50} 0V440M0 ${i * 50}H400"/>`).join('')}</g>${VIG}<g filter="url(#sh)"><rect x="58" y="22" width="284" height="318" rx="22" fill="#c9d0d8"/></g><rect x="58" y="22" width="284" height="318" rx="22" fill="url(#gloss)" opacity=".5"/><rect x="74" y="34" width="252" height="10" rx="5" fill="#8d97a3"/>
            <g filter="url(#shS)"><rect x="14" y="356" width="372" height="72" rx="8" fill="#f2f4f6"/></g>`);
        // netteté : nombre de crêtes et densité décroissent à chaque touche pressée
        const print = (x, y, n, z = .85) => { const m = [8, 6, 4, 2][n], op = [1, .78, .56, .4][n]; return `<g transform="translate(${x} ${y}) scale(${z}) rotate(${[-8, 10, -4, 14][n]})" fill="none" stroke="#1d2735" stroke-width="1.700" stroke-linecap="round" opacity="${op}">${range(m, j => { const r = 3 + j * 15 / (m - 1), q = 1.320; return `<path d="M${-r} ${r * .9}V0a${r} ${r * q} 0 0 1 ${2 * r} 0v${(r * .9).toFixed(1)}" stroke-dasharray="${n > 1 ? '7 3.500' : n ? '16 2' : '40 1.500'}"/>`; }).join('')}</g>`; };
        const order = [...k.code], twice = order.findIndex((c, i) => order.indexOf(c) !== i);
        const marks = order.map((c, n) => { const i = KEYS.indexOf(c), dbl = order.filter(q => q === c).length > 1; return print(kx(i) + (dbl ? (n === twice ? 21 : -1) : 6), ky(i) + (dbl ? (n === twice ? 6 : -4) : 0), n); }).join('');
        k.add(`<defs><mask id="pw" maskUnits="userSpaceOnUse" x="0" y="0" width="400" height="440"><path id="tr" fill="none" stroke="#fff" stroke-width="36" stroke-linecap="round" stroke-linejoin="round"/></mask></defs><g id="pad"><rect x="58" y="22" width="284" height="318" fill="#0000"/>${[...KEYS].map((c, i) => `<g transform="translate(${kx(i)} ${ky(i)})"><rect x="-37" y="-27" width="74" height="58" rx="11" fill="#7d8894"/><rect x="-37" y="-30" width="74" height="56" rx="11" fill="${c === 'C' ? '#e7b1a8' : c === 'V' ? '#aedcb8' : '#eef1f4'}"/>${/\d/.test(c) ? digit(c, -22, -14, 16, 'stroke="#7d8894" stroke-width="15"') : txt(0, 5, c === 'C' ? 'EFF' : 'OK', 13, '#5a646f', 'font-weight="700"')}</g>`).join('')}
            <g mask="url(#pw)" pointer-events="none"><g fill="#3c4654" opacity=".22">${range(340, () => `<circle cx="${(64 + R() * 272).toFixed(0)}" cy="${(28 + R() * 306).toFixed(0)}" r="${(.7 + R() * 1.500).toFixed(1)}"/>`).join('')}</g>${marks}</g></g>
            ${range(4, n => print(76 + n * 84, 396, n, 1.1)).join('')}
            <g id="br" pointer-events="none"><g transform="rotate(28)"><path d="M-15 0q15 14 30 0l-5-30h-20z" fill="#e9d9b8"/><path d="M-9-2l3-26M0 2v-30M9-2l-3-26" stroke="#b79d6c" stroke-width="1.500"/><rect x="-11" y="-44" width="22" height="15" rx="2" fill="url(#steel)"/><path d="M-8-44L-5-112a5 5 0 0 1 10 0L8-44z" fill="#22324e"/><path d="M-5-46l2-62" stroke="#fff5" stroke-width="2"/></g></g>`);
        const br = k.$('#br'), tr = k.$('#tr'), pts = s.pts, put = p => br.setAttribute('transform', `translate(${p.x} ${p.y})`), park = { x: 356, y: 330 };
        const draw = () => { let d = '', up = 1; for (let i = 0; i < pts.length; i += 2) { if (pts[i] < 0) { up = 1; continue; } d += (up ? 'M' : 'L') + pts[i] + ' ' + pts[i + 1] + (up ? 'h.1' : ''); up = 0; } tr.setAttribute('d', d || 'M-99-99'); };
        let last, snd = 0;
        const mark = p => { const x = Math.round(clamp(p.x, 60, 340)), y = Math.round(clamp(p.y, 26, 338)); if (last && Math.hypot(x - last[0], y - last[1]) < 8 || pts.length > 1800) return; pts.push(x, y); last = [x, y]; draw(); const t = performance.now(); if (t - snd > 90) { snd = t; noise(.08, .035, 5200, .8); } };
        k.drag(k.$('#pad'), { start: p => { last = null; if (pts.length && pts.at(-2) >= 0) pts.push(-1, -1); put(p); mark(p); }, move: p => { put(p); mark(p); }, end: () => put(park) });
        put(park); draw();
        const seen = c => { const i = KEYS.indexOf(c); let n = 0, t = 0; for (let a = -22; a <= 22; a += 11) for (let b = -14; b <= 14; b += 14) { t++; for (let j = 0; j < pts.length; j += 2) if (pts[j] >= 0 && Math.hypot(pts[j] - kx(i) - a, pts[j + 1] - ky(i) - b) < 18) { n++; break; } } return n / t > .7; };
        return {
            read: () => order.every(seen) ? k.code : '',
            wrong: async () => { const g = k.add(`<g fill="#dfe5ee">${range(40, () => `<circle cx="${60 + R() * 280}" cy="${30 + R() * 200}" r="${1 + R() * 3}"/>`).join('')}</g>`); noise(.3, .08, 4200, .5); await k.tween(620, (_, u) => { g.setAttribute('transform', `translate(0 ${u * u * 130})`); g.setAttribute('opacity', 1 - u); }, t => t); g.remove(); },
            right: async () => { for (const c of order) { const i = KEYS.indexOf(c), g = k.add(`<rect x="${kx(i) - 37}" y="${ky(i) - 30}" width="74" height="56" rx="11" fill="#7dffa8" opacity=".6"/>`); tone(700 + i * 30, .1, 'triangle', .09); await k.wait(170); g.remove(); } k.burst(200, 180, '#7dffa8'); await k.wait(300); }
        };
    },

    /* ─── Le cylindre ─── */
    cylindre(k) {
        const s = k.s, { rings, nums } = k.level, X = i => 95 + i * 70, CY = 214, ST = 45;
        k.bg(`${wood('woodD', 'H', .6)}<rect width="400" height="440" fill="#7a4a12" opacity=".18"/><rect width="400" height="440" fill="url(#lamp)" opacity=".6"/>${VIG}<g filter="url(#sh)"><rect x="44" y="16" width="312" height="82" rx="8" fill="url(#brass)"/></g><rect x="50" y="22" width="300" height="70" rx="5" fill="none" stroke="#6b4a14" stroke-width="1.500"/>
            <g filter="url(#sh)"><rect x="8" y="128" width="42" height="172" rx="10" fill="url(#brass)"/><rect x="350" y="128" width="42" height="172" rx="10" fill="url(#brass)"/></g><rect x="50" y="120" width="300" height="188" fill="#1a0f05"/>`);
        const pic = [
            '<g transform="translate(0 -4)">' + range(6, i => { const [x, y] = polar(0, 0, 11, i * 60); return `<circle cx="${x}" cy="${y}" r="7.500"/>`; }).join('') + '</g><circle cy="-4" r="6" fill="#ffe9a8"/><path d="M0 12V30M0 24q10-2 12-9M0 26q-10-2-12-9" fill="none" stroke="#3a2508" stroke-width="3"/>',
            '<path d="M-4 30V10h8v20z"/><circle cx="-9" cy="0" r="12"/><circle cx="9" cy="0" r="12"/><circle cy="-11" r="13"/>',
            '<path fill-rule="evenodd" d="M-22-2a12 12 0 1 1 23 4H25v9h-6v-5h-5v7h-6v-7H1a12 12 0 0 1-23-8zm7 1a5 5 0 1 0 10 0 5 5 0 0 0-10 0z"/>',
            `<path d="${starPath(0, 0, 25, .44)}"/>`];
        k.add(`<defs><linearGradient id="drum" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".85"/><stop offset=".3" stop-color="#000" stop-opacity=".12"/><stop offset=".48" stop-color="#fff" stop-opacity=".22"/><stop offset=".7" stop-color="#000" stop-opacity=".12"/><stop offset="1" stop-color="#000" stop-opacity=".85"/></linearGradient>${range(4, i => `<clipPath id="dc${i}"><rect x="${X(i) - 33}" y="122" width="66" height="184"/></clipPath><clipPath id="dn${i}"><rect x="${X(i) - 21}" y="338" width="42" height="50"/></clipPath>`).join('')}</defs>
            <g fill="#3a2508">${pic.map((p, i) => `<g transform="translate(${X(i)} 54) scale(.95)">${p}</g>`).join('')}</g>
            ${range(4, i => `<g class="ring"><g clip-path="url(#dc${i})"><rect x="${X(i) - 33}" y="122" width="66" height="184" fill="${i % 2 ? '#d9a95c' : '#e8bd74'}"/><g class="lt"></g><rect x="${X(i) - 33}" y="122" width="66" height="184" fill="url(#drum)"/><path d="M${X(i) - 33} 122v184M${X(i) + 33} 122v184" stroke="#5a3a10" stroke-width="3"/></g></g>`).join('')}
            <g pointer-events="none"><rect x="52" y="${CY - 24}" width="296" height="48" rx="5" fill="none" stroke="#e2281b" stroke-width="3.500"/><path d="M40 ${CY - 11}l14 11-14 11zM360 ${CY - 11}l-14 11 14 11z" fill="#e2281b"/></g>
            <g filter="url(#sh)"><rect x="50" y="326" width="300" height="76" rx="10" fill="url(#steelD)"/></g>${range(4, i => `<rect x="${X(i) - 23}" y="336" width="46" height="54" rx="6" fill="#0c0f12" stroke="#9aa5b0" stroke-width="2"/><g clip-path="url(#dn${i})" class="nm"></g>`).join('')}`);
        const lt = k.$$('.lt'), nm = k.$$('.nm'), pos = [...s.p], word = () => s.p.map((p, i) => rings[i][p]).join('');
        const draw = i => {
            let a = '', b = ''; const c = Math.round(pos[i]);
            for (let j = -3; j <= 3; j++) { const q = c + j, y = (q - pos[i]) * ST, t = y / 105; if (Math.abs(t) > 1.450) continue; const yy = CY + Math.sin(t) * 104, z = Math.cos(t); a += `<g transform="translate(${X(i)} ${yy.toFixed(1)}) scale(1 ${Math.max(.05, z).toFixed(2)})"><text y="13" font-size="36" text-anchor="middle" fill="#3a2006" style="font-family:Georgia,'Times New Roman',serif;font-weight:700">${rings[i][mod(q, 8)]}</text><path d="M-33 22.500h66" stroke="#5a3a1066" stroke-width="2"/></g>`; b += digit(nums[i][mod(q, 8)], X(i), 363 + y * 1.150, 34, 'stroke="#ffd58a" stroke-width="13"'); }
            lt[i].innerHTML = a; nm[i].innerHTML = b;
        };
        k.$$('.ring').forEach((n, i) => {
            draw(i); let o, tk;
            k.drag(n, {
                start: () => { o = pos[i]; tk = Math.round(o); k.sfx('pick'); },
                move: (p, d) => { pos[i] = o - d.y / ST; const r = Math.round(pos[i]); if (r !== tk) { tk = r; k.sfx('tick'); } s.p[i] = mod(r, 8); draw(i); },
                end: () => { const a = pos[i], b = Math.round(a); k.tween(150, v => { pos[i] = lerp(a, b, v); draw(i); }).then(() => { pos[i] = s.p[i] = mod(b, 8); draw(i); k.save(true); }); }
            });
        });
        return {
            read: () => word() === 'FACE' ? s.p.map((p, i) => nums[i][p]).join('') : '', word,
            wrong: async () => { const f = [...pos]; await k.tween(480, (_, u) => range(4, i => { pos[i] = f[i] + Math.sin(u * 24 + i) * .16 * (1 - u); draw(i); }), t => t); range(4, i => { pos[i] = f[i]; draw(i); }); },
            right: async () => { const f = [...pos]; k.sfx('slide'); await k.tween(900, v => range(4, i => { pos[i] = f[i] + 8 * v; draw(i); })); range(4, i => { pos[i] = f[i]; draw(i); }); k.burst(200, 363, '#ffd58a', 24, 160); await k.wait(300); }
        };
    },

    /* ─── Crochetage ─── */
    crochetage(k) {
        const s = k.s, ord = k.level.order, goal = [...k.code].map(Number), X = [92, 164, 236, 308], Y0 = 322, U = 20, COL = ['#ffd166', '#7fd8ff', '#ff9a8a', '#b8a5ff'];
        k.bg(`<rect width="400" height="440" fill="#3d444d"/>${speck(.4)}${VIG}<g filter="url(#sh)"><rect x="40" y="18" width="320" height="380" rx="26" fill="url(#brass)"/></g><rect x="52" y="30" width="296" height="356" rx="18" fill="#2a2118"/>
            <g stroke="#ffffff1f" stroke-width="1.500">${range(9, i => `<path d="M56 ${Y0 - 34 - (i + 1) * U}H344"/>`).join('')}</g>${X.map(x => `<rect x="${x - 23}" y="34" width="46" height="${Y0 - 34}" rx="6" fill="#15100b"/>`).join('')}`);
        k.add(`<g>${range(9, i => `${digit(i + 1, 26, Y0 - 34 - (i + 1) * U, 13, 'stroke="#fff" stroke-width="15"')}${digit(i + 1, 374, Y0 - 34 - (i + 1) * U, 13, 'stroke="#fff" stroke-width="15"')}`).join('')}</g><g id="pins"></g>
            <g id="cyl"><path d="M56 ${Y0}H344V366a16 16 0 0 1-16 16H72a16 16 0 0 1-16-16z" fill="url(#steel)"/><path d="M56 ${Y0}H344" stroke="#fff" stroke-width="2"/><path d="M176 ${Y0 + 16}h48l-8 34h-32z" fill="#1a1410"/></g>`);
        const box = k.$('#pins'), pins = X.map((x, i) => k.add(`<g><rect x="${x - 30}" y="60" width="60" height="${Y0 - 40}" fill="#0000"/><path class="sp" fill="none" stroke="#aeb9c5" stroke-width="3" stroke-linejoin="round"/><g class="pn"><rect x="${x - 17}" y="-34" width="34" height="${10}" rx="4" fill="url(#steel)"/><path d="M${x - 17}-25h34V12l-17 16-17-16z" fill="${COL[i]}"/><path d="M${x - 12}-22V8" stroke="#fff" stroke-opacity=".6" stroke-width="4" stroke-linecap="round"/><path d="M${x - 23}-34h46" stroke="#fff" stroke-width="3" opacity=".9"/></g></g>`, box));
        const h = [0, 0, 0, 0], isSet = i => ord.indexOf(i) < s.n;
        const draw = i => {
            const y = Y0 - h[i] * U, top = y - 34, a = [];
            for (let j = 0; j <= 12; j++) a.push(`${X[i] + (j % 2 ? 12 : -12)} ${(40 + (top - 40) * j / 12).toFixed(1)}`);
            pins[i].querySelector('.sp').setAttribute('d', 'M' + a.join('L')); pins[i].querySelector('.pn').setAttribute('transform', `translate(0 ${y})`);
        };
        X.forEach((_, i) => { if (isSet(i)) h[i] = goal[i]; draw(i); });
        pins.forEach((n, i) => {
            let o, caught, tk;
            k.drag(n, {
                start: () => { o = h[i]; caught = false; tk = 0; k.sfx('pick'); },
                move: (p, d) => {
                    if (isSet(i)) return;
                    const bind = ord[s.n] === i; let v = clamp(o - d.y / U * (bind ? .62 : 1), 0, 9.400);
                    // la goupille qui accroche avance par à-coups et marque un temps d'arrêt à sa hauteur : aucun son ni voyant ne le signale
                    if (bind) { v = Math.floor(v * 3) / 3; caught = Math.abs(v - goal[i]) < .5; if (caught) v = goal[i]; if (Math.floor(v * 3) !== tk) { tk = Math.floor(v * 3); noise(.04, .13, 480, 3); vibrate(6); } }
                    else if (Math.floor(v) !== tk) { tk = Math.floor(v); noise(.02, .03, 3000, 2); }
                    h[i] = v; draw(i);
                },
                end: () => {
                    if (isSet(i)) return;
                    if (caught) { s.n++; return k.save(true); }
                    const a = h[i]; if (a > .3) { noise(.06, .1, 1400, 2); k.tween(260, v => { h[i] = a * (1 - v) * (v < .8 ? 1 : Math.abs(Math.cos(v * 20))); draw(i); }).then(() => { h[i] = 0; draw(i); }); }
                }
            });
        });
        return {
            read: () => s.n === 4 ? h.join('') : '',
            wrong: () => Promise.all(pins.map((n, i) => k.shake(n, i % 2 ? 4 : -4, 460))),
            right: async () => { const c = k.$('#cyl'); await k.tween(420, v => c.setAttribute('transform', `translate(${v * 34} 0)`)); k.burst(200, 350, '#8dffb0', 24, 170); await k.wait(480); }
        };
    }
};
