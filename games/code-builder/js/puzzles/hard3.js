import { digit, DIGIT, seg7, SEGS, txt, clamp, lerp, mod, polar, range, seeded, starPath, wood, speck, VIG, noise, tone, RAD } from '../core/kit.js';

const at = a => a.map(v => +v.toFixed(1)).join(' ');
const FONT = ['111101101101111', '010110010010111', '111001111100111', '111001011001111', '101101111001001', '111100111001111', '111100111101111', '111001010010010', '111101111101111', '111101111001111'];

export default {
    /* ─── La stèle maya ─── */
    maya(k) {
        const s = k.s, HOME = [[262, 78], [352, 176], [268, 286]];
        const glyph = (n, x, y, z, c, d) => { const o = [], b = n / 5 | 0, p = n % 5, one = (f, dx, dy, st) => o.push(f === 'dot' ? `<circle cx="${x + dx}" cy="${y + dy}" r="${7 * z}" ${st}/>` : f === 'bar' ? `<rect x="${x - 34 * z}" y="${y + dy - 7 * z}" width="${68 * z}" height="${14 * z}" rx="${5 * z}" ${st}/>` : `<path d="M${x - 34 * z} ${y}q${34 * z}-${30 * z} ${68 * z} 0-${34 * z} ${30 * z}-${68 * z} 0zM${x - 14 * z} ${y - 11 * z}v${22 * z}M${x} ${y - 14 * z}v${28 * z}M${x + 14 * z} ${y - 11 * z}v${22 * z}" ${st}/>`);
            const fill = `fill="${c}" stroke="${d}" stroke-width="${2 * z}"`; if (!n) one('shell', 0, 0, `fill="none" stroke="${c}" stroke-width="${5 * z}" stroke-linejoin="round"`);
            if (p) range(p, i => one('dot', (i - (p - 1) / 2) * 19 * z, b ? -14 * z : 0, fill)); if (b) one('bar', 0, p ? 10 * z : 0, fill); return o.join(''); };
        k.bg(`<rect width="400" height="440" fill="#1f4a35"/>${range(16, i => `<path d="M${(i * 53) % 420} ${(i * 97) % 440}q30-40 70-30-10 40-70 30z" fill="${i % 2 ? '#2a6145' : '#17392a'}"/>`).join('')}${speck(.35)}${VIG}`);
        const corn = (x, y) => `<g transform="translate(${x} ${y}) rotate(20)"><ellipse ry="9.500" rx="5" fill="#ffcf3a"/><path d="M-6 2q0 9 6 10 6-1 6-10l-6 6z" fill="#5a9a3a"/></g>`;
        k.add(`<g>${[2, 5, 8, 0].map((n, i) => `<g transform="translate(16 ${18 + i * 103})"><g filter="url(#shS)"><rect width="192" height="94" rx="8" fill="#b9a27a"/></g><rect x="6" y="6" width="180" height="82" rx="5" fill="#cbb58c"/><path d="M96 20v54" stroke="#8a744c" stroke-width="2.500"/><path d="M18 62q33 24 66 0z" fill="#8a4f2a"/><path d="M14 60h74" stroke="#6b3a1c" stroke-width="5" stroke-linecap="round"/>${range(n, j => { const w = n > 5 ? 4 : 5; return corn(51 + (j % w - (Math.min(w, n - (j / w | 0) * w) - 1) / 2) * 15, 48 - (j / w | 0) * 17); }).join('')}${glyph(n, 141, 48, .92, '#5a4526', '#5a4526')}</g>`).join('')}</g>
            <g><g filter="url(#sh)"><path d="M232 24q78-22 150 0l4 402H226z" fill="#8f8a7c"/></g><path d="M240 34q70-18 134 0l3 382H236z" fill="#a39d8d"/><path d="M240 34q70-18 134 0l3 382H236z" filter="url(#speck)" opacity=".5"/>${range(4, i => `<rect x="250" y="${40 + i * 94}" width="112" height="82" rx="9" fill="#8f8a7c"/>${glyph(+k.code[i], 306, 81 + i * 94, 1.18, '#3a362c', '#cfc8b4')}`).join('')}</g>`);
        const leaf = (r, z) => `<path d="M0 0q${22 * z}-${26 * z} ${62 * z} 0-${40 * z} ${26 * z}-${62 * z} 0z" transform="rotate(${r})" fill="${z > .9 ? '#3f8a4a' : '#57a65a'}" stroke="#215a30" stroke-width="2"/>`;
        HOME.forEach(([x, y], i) => {
            const n = k.add(`<g><circle r="58" fill="#0000"/><g filter="url(#shS)">${range(7, j => leaf(j * 51 + i * 20, 1)).join('')}${range(5, j => leaf(j * 72 + 30, .72)).join('')}<circle r="8" fill="${['#e2503f', '#ffcf3a', '#c86ad0'][i]}"/></g></g>`);
            s.v[i] ??= [x, y]; let o; const put = () => n.setAttribute('transform', `translate(${s.v[i]})`); put();
            k.drag(n, { start: () => { o = s.v[i]; n.parentNode.append(n); noise(.12, .05, 3200, .8); }, move: (p, d) => { s.v[i] = [Math.round(clamp(o[0] + d.x, 0, 400)), Math.round(clamp(o[1] + d.y, 0, 440))]; put(); }, end: () => k.sfx('slide') });
        });
        return {
            read: () => k.code,
            wrong: async () => { noise(.4, .1, 260, .7); await k.shake(k.front, 5); },
            right: async () => { k.burst(306, 220, '#ffcf3a', 30, 180); await k.wait(850); }
        };
    },

    /* ─── Le tableau en panne ─── */
    panneau(k) {
        const s = k.s, DEAD = k.level.dead, X = [80, 160, 240, 320], look = (d, i) => [...SEGS[d]].filter(c => !DEAD[i].includes(c)).join('');
        k.bg(`<rect width="400" height="440" fill="#2f6b45"/>${range(7, i => `<path d="M0 ${i * 66}h400v33H0z" fill="#347550"/>`).join('')}${speck(.3)}${VIG}`);
        k.add(`<g><g filter="url(#sh)" transform="rotate(-1.500 200 100)"><path d="M26 16h348v178H26z" fill="#f6f3ea"/><path d="M38 28h324v130H38z" fill="#0f1a16"/></g><g transform="rotate(-1.500 200 100)">${X.map((x, i) => seg7(look(k.code[i], i), x - 21, 52, 42, 82, '#ffcf3a', '#1c2a24')).join('')}${txt(200, 181, 'La photo du score', 15, '#3a4640', 'font-weight="700" font-style="italic"')}</g>
            <g filter="url(#sh)"><rect x="22" y="212" width="356" height="136" rx="12" fill="#22282c"/></g><rect x="34" y="224" width="332" height="112" rx="6" fill="#0f1512"/><g id="lv"></g><rect x="30" y="358" width="340" height="68" rx="12" fill="#22282c"/></g>`);
        const kn = X.map(x => k.add(`<g transform="translate(${x} 392)"><circle r="33" fill="#0000"/><g filter="url(#shS)"><circle r="26" fill="url(#steelD)"/></g><circle r="19" fill="#f3efe2"/><g class="n"></g></g>`));
        const draw = () => { k.$('#lv').innerHTML = X.map((x, i) => seg7(look(s.d[i], i), x - 21, 240, 42, 82, '#ffcf3a', '#1c2a24')).join(''); kn.forEach((n, i) => { n.querySelector('.n').innerHTML = txt(0, 8, s.d[i], 22, '#22282c', 'font-weight="800"'); }); };
        kn.forEach((n, i) => { let a, m; k.drag(n, { start: () => { a = s.d[i]; m = 0; }, move: (p, d) => { const v = Math.round((d.x - d.y) / 16); if (v !== m) { m = v; s.d[i] = mod(a + v, 10); k.sfx('tick'); draw(); } }, end: (p, tap) => { if (tap && !m) { s.d[i] = (s.d[i] + 1) % 10; k.sfx('tick'); draw(); } } }); });
        draw();
        return {
            read: () => range(4, i => range(10, d => d).filter(d => look(d, i) === look(k.code[i], i))).map(a => a.length === 1 ? a[0] : '?').join(''), same: () => range(4, i => look(s.d[i], i) === look(k.code[i], i)).every(Boolean),
            wrong: async () => { const g = k.$('#lv'); for (const o of [.2, 1, .1, .8, .3, 1]) { g.setAttribute('opacity', o); await k.wait(60); } },
            right: async () => { k.$('#lv').innerHTML = X.map((x, i) => seg7(SEGS[k.code[i]], x - 21, 240, 42, 82, '#7dffb0', '#1c2a24')).join(''); k.burst(200, 280, '#ffcf3a', 30, 170); await k.wait(850); }
        };
    },

    /* ─── La mosaïque chiffrée ─── */
    nonogramme(k) {
        const s = k.s, NX = 11, NY = 5, Z = 28.5, X0 = 78, Y0 = 156, rows = range(NY, y => [...k.code].map(d => FONT[d].slice(y * 3, y * 3 + 3)).join('0')), runs = a => a.split(/0+/).filter(Boolean).map(r => r.length);
        k.bg(`<rect width="400" height="440" fill="#c7d6e0"/>${range(9, i => range(10, j => `<path d="M${i * 50 - 10} ${j * 50 - 10}l25 25-25 25-25-25z" fill="#b8cad6"/>`).join('')).join('')}${speck(.25)}${VIG}`);
        k.add(`<g><g filter="url(#sh)"><rect x="8" y="40" width="386" height="276" rx="10" fill="#fbfaf4"/></g>
            ${range(NX, x => { const r = runs(rows.map(q => q[x]).join('')); return `<rect x="${X0 + x * Z + 1.500}" y="52" width="${Z - 3}" height="${Y0 - 56}" rx="5" fill="#e4ecf1"/>${(r.length ? r : [0]).map((v, i, a) => txt(X0 + (x + .5) * Z, Y0 - 14 - (a.length - 1 - i) * 23, v, 18, v ? '#22384a' : '#9ab0be', 'font-weight="700"')).join('')}`; }).join('')}
            ${rows.map((q, y) => { const r = runs(q); return `<rect x="16" y="${Y0 + y * Z + 1.500}" width="${X0 - 20}" height="${Z - 3}" rx="5" fill="#e4ecf1"/>${r.map((v, i) => txt(X0 - 14 - (r.length - 1 - i) * (r.length > 4 ? 10.5 : 13.5), Y0 + y * Z + 20.5, v, 16, '#22384a', 'font-weight="700"')).join('')}`; }).join('')}<g id="gr"></g></g>
            <g transform="translate(200 372)" pointer-events="none">${[[-96, '#22384a', ''], [0, '#fbfaf4', '<path d="M-6-6L6 6M6-6L-6 6" stroke="#c8503a" stroke-width="3.500" stroke-linecap="round"/>'], [96, '#fbfaf4', '']].map(([x, c, e]) => `<g transform="translate(${x} 0)"><rect x="-16" y="-16" width="32" height="32" rx="5" fill="${c}" stroke="#7a93a4" stroke-width="2"/>${e}</g>`).join('')}<path d="M-68 0h36m-9-6 9 6-9 6M28 0h36m-9-6 9 6-9 6" stroke="#5a7486" stroke-width="3.500" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>`);
        const draw = () => { k.$('#gr').innerHTML = range(NY * NX, i => { const x = X0 + (i % NX) * Z, y = Y0 + (i / NX | 0) * Z, v = s.g[i]; return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${Z}" height="${Z}" fill="${v === '1' ? '#22384a' : '#fff'}" stroke="#7a93a4" stroke-width="1.500"/>${v === '2' ? `<path d="M${at([x + 9, y + 9])}l10.500 10.500m0-10.500l-10.500 10.500" stroke="#c8503a" stroke-width="2.800" stroke-linecap="round"/>` : ''}`; }).join(''); };
        const hit = k.add(`<rect x="${X0 - 4}" y="${Y0 - 4}" width="${NX * Z + 8}" height="${NY * Z + 8}" fill="#0000"/>`), cell = p => { const x = (p.x - X0) / Z | 0, y = (p.y - Y0) / Z | 0; return p.x < X0 || p.y < Y0 || x >= NX || y >= NY ? -1 : y * NX + x; };
        let pen, last;
        const put = p => { const i = cell(p); if (i < 0 || i === last) return; last = i; if (pen === undefined) pen = (+s.g[i] + 1) % 3; s.g = s.g.slice(0, i) + pen + s.g.slice(i + 1); k.sfx('tick'); draw(); };
        k.drag(hit, { start: p => { pen = undefined; last = -1; put(p); }, move: put });
        draw();
        return {
            read: () => range(3, c => { const m = range(5, y => range(3, x => s.g[y * NX + c * 4 + x] === '1' ? 1 : 0).join('')).join(''); const d = FONT.indexOf(m); return d < 0 ? '?' : d; }).join(''), cell: (x, y) => [X0 + (x + .5) * Z, Y0 + (y + .5) * Z], rows,
            wrong: () => k.shake(k.$('#gr'), 6),
            right: async () => { k.burst(230, 226, '#3f8fd0', 30, 180); await k.wait(850); }
        };
    },

    /* ─── La valise ─── */
    cadenas(k) {
        const s = k.s, TR = k.level.tries;
        k.bg(`<rect width="400" height="440" fill="#d9c3a0"/>${range(6, i => `<path d="M0 ${i * 80}h400" stroke="#c9b08a" stroke-width="30"/>`).join('')}${speck(.3)}<g filter="url(#sh)"><rect x="10" y="26" width="380" height="404" rx="26" fill="#7a3a26"/></g><rect x="10" y="26" width="380" height="404" rx="26" filter="url(#speck)" opacity=".5"/><rect x="20" y="36" width="360" height="384" rx="20" fill="none" stroke="#a85c3e" stroke-width="2.500" stroke-dasharray="9 6"/><path d="M146 28V8h108v20" stroke="#3a1c12" stroke-width="13" fill="none" stroke-linejoin="round"/>${VIG}`);
        k.add(`<g><g filter="url(#sh)"><path d="M34 52h332v222H34z" fill="#f8f0dc"/></g>${TR.map(([g, p, m], i) => `<g transform="translate(0 ${82 + i * 40})">${[...g].map((c, j) => `<rect x="${54 + j * 36}" y="-15" width="31" height="29" rx="5" fill="#e6d8b8"/>${txt(69.5 + j * 36, 8, c, 21, '#4a2a1a', 'font-weight="800"')}`).join('')}${range(3, j => `<circle cx="${188 + j * 26}" r="9" fill="${j < p ? '#3f9a5a' : '#fff0'}" stroke="${j < p + m ? j < p ? '#2a6b3e' : '#e0902a' : '#d8c8a4'}" stroke-width="${j < p + m ? 4 : 2}"/>`).join('')}</g>`).join('')}
            <path d="M264 68v190" stroke="#d8c8a4" stroke-width="2"/><g transform="translate(280 98)"><circle cx="6" r="9" fill="#3f9a5a" stroke="#2a6b3e" stroke-width="4"/>${txt(50, -2, 'bon', 13, '#4a2a1a', 'font-weight="700"')}${txt(50, 13, 'endroit', 13, '#4a2a1a', 'font-weight="700"')}</g><g transform="translate(280 162)"><circle cx="6" r="9" fill="none" stroke="#e0902a" stroke-width="4"/>${txt(50, -2, 'mauvais', 13, '#4a2a1a', 'font-weight="700"')}${txt(50, 13, 'endroit', 13, '#4a2a1a', 'font-weight="700"')}</g><g transform="translate(280 226)"><circle cx="6" r="9" fill="none" stroke="#d8c8a4" stroke-width="2"/>${txt(50, -2, 'pas dans', 13, '#4a2a1a', 'font-weight="700"')}${txt(50, 13, 'le code', 13, '#4a2a1a', 'font-weight="700"')}</g>
            <g filter="url(#sh)"><rect x="108" y="288" width="184" height="66" rx="12" fill="url(#brass)"/></g></g>`);
        const wh = range(3, i => k.add(`<g><rect x="${120 + i * 56}" y="294" width="48" height="54" rx="6" fill="#1c1f24"/><g class="n"></g><rect x="${116 + i * 56}" y="286" width="56" height="70" fill="#0000"/></g>`)), draw = () => wh.forEach((n, i) => { n.querySelector('.n').innerHTML = txt(144 + i * 56, 332, s.w[i], 31, '#fff', 'font-weight="800"'); });
        wh.forEach((n, i) => { let a, m; k.drag(n, { start: () => { a = s.w[i]; m = 0; }, move: (p, d) => { const v = Math.round(-d.y / 16); if (v !== m) { m = v; s.w[i] = mod(a + v, 10); k.sfx('tick'); draw(); } }, end: (p, tap) => { if (tap && !m) { s.w[i] = (s.w[i] + 1) % 10; k.sfx('tick'); draw(); } } }); });
        // ardoise : on raye les chiffres éliminés
        const nt = range(10, i => k.add(`<g transform="translate(${43 + i * 35} 390)"><rect x="-17" y="-22" width="34" height="44" fill="#0000"/><rect x="-14" y="-17" width="28" height="34" rx="6" fill="#f8f0dc"/>${txt(0, 8, i, 20, '#4a2a1a', 'font-weight="800"')}<path class="x" d="M-11 12L11-12" stroke="#d8342a" stroke-width="4.500" stroke-linecap="round"/></g>`)), mark = () => nt.forEach((n, i) => n.querySelector('.x').setAttribute('opacity', s.x[i]));
        nt.forEach((n, i) => k.tap(n, () => { s.x[i] = 1 - s.x[i]; k.sfx('tick'); mark(); }));
        draw(); mark();
        const fb = (a, b) => { let p = 0; const u = [], v = []; [...a].forEach((c, i) => c === b[i] ? p++ : (u.push(c), v.push(b[i]))); let m = 0; u.forEach(c => { const j = v.indexOf(c); if (j >= 0) { m++; v.splice(j, 1); } }); return p + ',' + m; };
        return {
            read: () => range(1000, i => String(i).padStart(3, '0')).filter(c => TR.every(([g, p, m]) => fb(g, c) === p + ',' + m)).join('/'),
            wrong: () => Promise.all(wh.map(n => k.shake(n, 5))),
            right: async () => { s.w = [...k.code].map(Number); draw(); k.burst(200, 320, '#ffd87a', 28, 160); await k.wait(850); }
        };
    },

    /* ─── La tuyauterie ─── */
    tuyaux(k) {
        const s = k.s, L = k.level, Z = 66, X0 = 35, Y0 = 52, DX = [1, 0, -1, 0], DY = [0, 1, 0, -1], ctr = i => [X0 + (i % 5 + .5) * Z, Y0 + ((i / 5 | 0) + .5) * Z];
        const arms = i => L.pipes[i] === 'I' ? [s.r[i] % 4, (s.r[i] + 2) % 4] : [s.r[i] % 4, (s.r[i] + 1) % 4];
        k.bg(`<rect width="400" height="440" fill="#34506a"/>${range(7, i => range(7, j => `<rect x="${i * 60}" y="${j * 66}" width="58" height="64" fill="#3a5874"/>`).join('')).join('')}${speck(.4)}${VIG}<g filter="url(#sh)"><rect x="${X0 - 6}" y="${Y0 - 6}" width="${5 * Z + 12}" height="${5 * Z + 12}" rx="8" fill="#1f3244"/></g>`);
        const yin = ctr(L.from * 5)[1], yout = ctr(L.to * 5)[1];
        k.add(`<g><path d="M-10 ${yin}H${X0}M${X0 + 5 * Z} ${yout}h50" stroke="#0f1c28" stroke-width="28"/><path d="M-10 ${yin}H${X0}M${X0 + 5 * Z} ${yout}h50" stroke="#b87333" stroke-width="22"/><path d="M${X0 + 5 * Z} ${yout}h50" stroke="#1c2c3a" stroke-width="10"/><path d="M-10 ${yin}H${X0}" stroke="#4fc0f0" stroke-width="10"/><path d="M372 ${yout + 20}q-9 13 0 19 9-6 0-19z" fill="#4fc0f0"/><g id="wt" pointer-events="none"></g></g>`);
        const wt = k.$('#wt');
        const ps = [...L.pipes].map((t, i) => { const [x, y] = ctr(i), d = t === 'I' ? 'M-33 0H33' : 'M33 0H20Q0 0 0 20V33'; return k.add(`<g transform="translate(${x} ${y})"><rect x="-32" y="-32" width="64" height="64" rx="5" fill="#2a4258"/><g class="p"><path d="${d}" stroke="#0f1c28" stroke-width="28" fill="none"/><path d="${d}" stroke="#b87333" stroke-width="22" fill="none"/><path d="${d}" stroke="#e0a468" stroke-width="5" fill="none" transform="translate(-3 -4)" opacity=".7"/><path d="${d}" stroke="#1c2c3a" stroke-width="10" fill="none"/></g>${L.marks[i] ? `<g filter="url(#shS)"><circle r="16" fill="#fbf7ea" stroke="#8a4f1c" stroke-width="3.500"/></g>${txt(0, 7, L.marks[i], 20, '#1f3244', 'font-weight="800"')}` : ''}</g>`); });
        ps.forEach(n => wt.parentNode.append(n)); wt.parentNode.append(wt);
        const rot = (i, a = s.r[i] * 90) => ps[i].querySelector('.p').setAttribute('transform', `rotate(${a})`);
        let run = 0; const dry = () => { run++; wt.innerHTML = ''; };
        ps.forEach((n, i) => { rot(i); k.tap(n, () => { dry(); const a = s.r[i] * 90; s.r[i]++; k.sfx('slide'); k.tween(150, v => rot(i, a + 90 * v)).then(() => rot(i)); }); });
        const route = () => { let i = L.from * 5, d = 0; const o = []; while (true) { const e = arms(i), b = (d + 2) % 4; if (!e.includes(b)) return [o, false]; d = e.find(q => q !== b); o.push([i, b, d]); const x = i % 5 + DX[d], y = (i / 5 | 0) + DY[d]; if (x === 5 && y === L.to) return [o, true]; if (x < 0 || y < 0 || x > 4 || y > 4) return [o, false]; i = y * 5 + x; } };
        // la vanne : l'eau avance jusqu'à la première fuite
        const vn = k.add(`<g transform="translate(200 20)"><rect x="-60" y="-20" width="120" height="44" fill="#0000"/><g filter="url(#shS)"><rect x="-50" y="-13" width="100" height="30" rx="15" fill="#d8342a"/></g>${txt(0, 8, 'Ouvrir l\'eau', 13.5, '#fff', 'font-weight="700"')}</g>`);
        const flow = async () => {
            dry(); const me = run, [o, ok] = route(); noise(.5, .06, 900, .5); let d = '';
            wt.innerHTML = '<path fill="none" stroke="#4fc0f0" stroke-width="10" stroke-linejoin="round"/>'; const w = wt.firstChild;
            for (const [i, a, b] of o) { const [x, y] = ctr(i); d += `M${x + DX[a] * 33} ${y + DY[a] * 33}${L.pipes[i] === 'I' ? '' : `L${x + DX[a] * 20} ${y + DY[a] * 20}Q${x} ${y} ${x + DX[b] * 20} ${y + DY[b] * 20}`}L${x + DX[b] * 33} ${y + DY[b] * 33}`; w.setAttribute('d', d); if (L.marks[i]) wt.insertAdjacentHTML('beforeend', `<circle cx="${x}" cy="${y}" r="16" fill="#fbf7ea" stroke="#4fc0f0" stroke-width="3.500"/>${txt(x, y + 7, L.marks[i], 20, '#1f3244', 'font-weight="800"')}`); await k.wait(110); if (me !== run) return; }
            const q = o.at(-1), [x, y] = q ? ctr(q[0]) : [X0, yin]; if (!ok) { noise(.3, .08, 1500, 1); k.burst(q ? x + DX[q[2]] * 33 : X0, q ? y + DY[q[2]] * 33 : yin, '#4fc0f0', 14, 44); }
        };
        k.tap(vn, flow);
        return {
            read: () => { const [o, ok] = route(); return ok ? o.map(q => L.marks[q[0]] || '').join('') : ''; }, ctr, arms, route,
            wrong: async () => { noise(.4, .08, 1200, .6); await Promise.all(ps.map((n, i) => i % 3 ? 0 : k.shake(n, 4))); },
            right: async () => { k.burst(372, yout, '#4fc0f0', 26, 150); await k.wait(850); }
        };
    },

    /* ─── L'appoint ─── */
    appoint(k) {
        const s = k.s, { coins: V, pay: T, count: N } = k.level, C = [['#c8783a', '#8a4a1c'], ['#c9d1d8', '#7a858f'], ['#f0c23a', '#a87a14']], X = [76, 200, 324], slot = j => [56 + (j % 7) * 48, 196 + (j / 7 | 0) * 48];
        const coin = (t, r, bare) => `<circle r="${r}" fill="${C[t][0]}" stroke="${C[t][1]}" stroke-width="3"/><circle r="${r - 5}" fill="none" stroke="${C[t][1]}" stroke-width="1.500" stroke-dasharray="3 3"/>${bare ? '' : txt(0, r * .33, V[t], r * .95, '#2a1c0c', 'font-weight="800"')}`;
        k.bg(`${wood('woodM', 'H', .5)}${VIG}`);
        k.add(`<g><g filter="url(#sh)"><rect x="16" y="14" width="368" height="126" rx="12" fill="#28323a"/></g><rect x="28" y="26" width="164" height="102" rx="6" fill="#f8f0dc"/>${txt(110, 54, 'À payer', 16, '#4a3a2a', 'font-weight="700"')}${txt(110, 93, T, 38, '#c8402a', 'font-weight="800"')}${txt(110, 117, `avec ${N} pièces`, 15, '#4a3a2a', 'font-weight="700"')}
            <rect x="208" y="26" width="164" height="102" rx="6" fill="#0d1512"/>${txt(249, 48, 'Total', 13, '#6f9a86', 'font-weight="600"')}${txt(331, 48, 'Pièces', 13, '#6f9a86', 'font-weight="600"')}<g id="tt"></g><path d="M290 36v82" stroke="#22302a" stroke-width="2"/>
            <g filter="url(#sh)"><rect x="22" y="160" width="356" height="122" rx="16" fill="#3a5a4a"/></g><rect x="30" y="168" width="340" height="106" rx="11" fill="#2c4639"/><g id="tr"></g>
            <g filter="url(#shS)">${X.map(x => `<path d="M${x - 52} 304h104v76h-104z" fill="#6b4324"/>`).join('')}</g>${X.map((x, i) => `${txt(x, 415, '?', 24, '#ffe6b0', 'font-weight="800"')}`).join('')}</g>`);
        X.forEach((x, t) => { const n = k.add(`<g transform="translate(${x} 342)"><rect x="-54" y="-40" width="108" height="80" fill="#0000"/>${[[-15, 9], [13, 7], [0, -6]].map(([a, b], j) => `<g transform="translate(${a} ${b})">${coin(t, 25, j < 2)}</g>`).join('')}</g>`); k.tap(n, () => { if (s.n.length < 14) { s.n.push(t); k.sfx('pick'); draw(); } else k.sfx('tick'); }); });
        const draw = () => {
            k.$('#tr').innerHTML = ''; s.n.forEach((t, j) => { const n = k.add(`<g transform="translate(${slot(j)})">${coin(t, 21)}</g>`, k.$('#tr')); k.tap(n, () => { s.n.splice(j, 1); k.sfx('drop'); draw(); }); });
            k.$('#tt').innerHTML = txt(249, 98, s.n.reduce((a, t) => a + V[t], 0), 36, '#7dffb0', 'font-weight="800"') + txt(331, 98, s.n.length, 36, '#7dffb0', 'font-weight="800"');
        };
        draw();
        return {
            read: () => s.n.length === N && s.n.reduce((a, t) => a + V[t], 0) === T ? range(3, t => s.n.filter(q => q === t).length).join('') : '', X,
            all: () => { const o = []; for (let a = 0; a <= N; a++) for (let b = 0; a + b <= N; b++) if (a * V[0] + b * V[1] + (N - a - b) * V[2] === T) o.push([a, b, N - a - b].join('')); return o.join('/'); },
            wrong: () => k.shake(k.$('#tr'), 6),
            right: async () => { k.burst(200, 220, '#f0c23a', 32, 180); tone(1320, .1, 'triangle', .08); await k.wait(850); }
        };
    },

    /* ─── Le métro ─── */
    metro(k) {
        const s = k.s, { lines: LN, closed, a: A, b: B } = k.level, COL = ['#e2503f', '#3f8fd0', '#4fae5a', '#f0a02a', '#9a5ad0', '#2ab0a8', '#e06aa8'], P = n => [44 + n[0] * 62.4, 50 + n[1] * 69], key = (a, b) => [a, b].sort().join('');
        const E = {}; LN.forEach((l, i) => l.slice(1).forEach((q, j) => { E[key(l[j], q)] = i; })); const ST = [...new Set(LN.flat())], pt = n => P([+n[0], +n[1]]);
        k.bg(`<rect width="400" height="440" fill="#eef0ea"/><path d="M-10 236q90-70 180 0t240-20v60q-120 50-230 14T-10 300z" fill="#cfe3ee"/><rect width="400" height="440" fill="url(#vig)" opacity=".25"/><rect x="5" y="5" width="390" height="430" rx="12" fill="none" stroke="#c8ccc2" stroke-width="3"/>`);
        k.add(`<g><g fill="none" stroke-linecap="round" stroke-linejoin="round">${LN.map((l, i) => `<path d="M${l.map(n => at(pt(n))).join('L')}" stroke="${COL[i]}" stroke-width="10"/>`).join('')}</g><path id="tr" fill="none" stroke="#1c2430" stroke-width="4.500" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="1 8"/>${ST.map(n => { const [x, y] = pt(n), c = closed.includes(n); return `<circle cx="${x}" cy="${y}" r="${c ? 13 : 10}" fill="${c ? '#1c2430' : '#fff'}" stroke="#1c2430" stroke-width="3.500"/>${c ? `<path d="M${x - 5.5} ${y - 5.5}l11 11m0-11l-11 11" stroke="#ff6a5a" stroke-width="4" stroke-linecap="round"/>` : ''}`; }).join('')}
            ${LN.map((l, i) => l.slice(1).map((q, j) => j % 2 ? '' : (([x, y], [u, v]) => `<g transform="translate(${((x + u) / 2).toFixed(1)} ${((y + v) / 2).toFixed(1)})"><rect x="-11" y="-11" width="22" height="22" rx="7" fill="${COL[i]}" stroke="#fff" stroke-width="2"/>${txt(0, 5.6, i + 1, 15.5, '#fff', 'font-weight="800"')}</g>`)(pt(l[j]), pt(q))).join('')).join('')}
            <g transform="translate(${pt(B)})"><path d="M0-4V-34" stroke="#1c2430" stroke-width="4"/><path d="M1-34h24l-6 8 6 8H1z" fill="#d8342a"/><circle r="5" fill="#d8342a"/></g></g>`);
        const tr = k.add('<g><circle r="30" fill="#0000"/><g filter="url(#shS)"><rect x="-16" y="-15" width="32" height="30" rx="9" fill="#ffd23a" stroke="#1c2430" stroke-width="3"/><rect x="-10" y="-9" width="20" height="11" rx="3" fill="#2f4a5e"/><circle cx="-7" cy="8" r="2.800" fill="#1c2430"/><circle cx="7" cy="8" r="2.800" fill="#1c2430"/></g></g>');
        const draw = () => { tr.setAttribute('transform', `translate(${pt(s.p.at(-1))})`); k.$('#tr').setAttribute('d', 'M' + s.p.map(n => at(pt(n))).join('L')); };
        const step = p => {
            const c = s.p.at(-1); let b, m = 25;
            for (const n of ST) { const q = pt(n), e = Math.hypot(q[0] - p.x, q[1] - p.y); if (n !== c && key(c, n) in E && e < m) { b = n; m = e; } }
            if (!b || closed.includes(b)) return; const j = s.p.indexOf(b); j >= 0 ? s.p.length = j + 1 : s.p.push(b); k.sfx('tick'); draw();
        };
        k.drag(tr, { start: () => k.sfx('pick'), move: step, end: () => k.sfx('drop') });
        draw();
        const seq = p => p.slice(1).map((n, i) => E[key(p[i], n)] + 1).filter((v, i, a) => v !== a[i - 1]).join('');
        return {
            read: () => s.p.at(-1) === B ? seq(s.p) : '', pt,
            all: () => { const o = new Set(); let n = 0; const rec = p => { const c = p.at(-1); if (c === B) { o.add(seq(p)); n++; return; } for (const q of ST) if (key(c, q) in E && !closed.includes(q) && !p.includes(q)) rec([...p, q]); }; rec([A]); return n + ':' + [...o].join('/'); },
            wrong: () => k.shake(tr, 7),
            right: async () => { k.burst(...pt(B), '#ffd23a', 30, 170); await k.wait(850); }
        };
    },

    /* ─── Le calendrier ─── */
    calendrier(k) {
        const s = k.s, M = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'], LEN = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31], first = m => mod(3 + LEN.slice(0, m).reduce((a, b) => a + b, 0), 7), TINT = ['#5a9ad0', '#8a7ad8', '#5fae7a', '#7ac05a', '#e07aa0', '#f0a83a', '#f08a3a', '#e8684a', '#c88a3a', '#b0683a', '#8a8f9a', '#4f7fb8'];
        k.bg(`<rect width="400" height="440" fill="#e6dcc8"/>${range(10, i => `<path d="M${i * 42} 0v440" stroke="#dccfb4" stroke-width="18"/>`).join('')}${speck(.2)}${VIG}`);
        k.add(`<g><g filter="url(#sh)"><rect x="26" y="22" width="348" height="300" rx="6" fill="#fffdf6"/><rect x="26" y="318" width="348" height="6" fill="#e6e0d0"/></g><g id="pg"></g>${range(9, i => `<path d="M${56 + i * 36} 14v18" stroke="#6b7680" stroke-width="5" stroke-linecap="round"/>`).join('')}</g>
            <g transform="rotate(-1.500 200 384)"><g filter="url(#shS)"><path d="M28 340h344v88H28z" fill="#ffe97a"/></g>${txt(200, 364, 'Le mois a 30 jours et un vendredi 13.', 15, '#4a3a10', 'font-weight="600"')}${txt(200, 386, 'Rendez-vous le dernier samedi de ce mois.', 15, '#4a3a10', 'font-weight="600"')}${txt(200, 413, 'jour / mois : _ _ / _ _', 15.5, '#a8541c', 'font-weight="800"')}</g>`);
        const pg = k.$('#pg');
        const draw = () => {
            const m = s.m, f = first(m), c = TINT[m];
            pg.innerHTML = `<rect x="26" y="22" width="348" height="62" rx="6" fill="${c}"/>${txt(200, 63, M[m], 25, '#fff', 'font-weight="800"')}${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d, i) => txt(56 + i * 48, 108, d, 15, i > 4 ? '#c8503a' : '#7a7466', 'font-weight="800"')).join('')}${range(LEN[m], d => { const q = f + d, x = 56 + (q % 7) * 48, y = 136 + (q / 7 | 0) * 33; return `${s.c.includes(m * 40 + d) ? `<circle cx="${x}" cy="${y - 5.5}" r="16" fill="none" stroke="#d8342a" stroke-width="3.500"/>` : ''}${txt(x, y, d + 1, 17, q % 7 > 4 ? '#c8503a' : '#3a3a40', 'font-weight="600"')}`; }).join('')}`;
        };
        const hit = k.add('<rect x="30" y="112" width="340" height="206" fill="#0000"/>');
        k.tap(hit, p => { const x = Math.round((p.x - 56) / 48), y = Math.round((p.y - 130) / 33), d = y * 7 + x - first(s.m); if (d < 0 || d >= LEN[s.m]) return; const v = s.m * 40 + d, j = s.c.indexOf(v); j < 0 ? s.c.push(v) : s.c.splice(j, 1); k.sfx('pick'); draw(); });
        [[-1, 58], [1, 342]].forEach(([d, x]) => { const n = k.add(`<g transform="translate(${x} 54)"><circle r="30" fill="#0000"/><circle r="18" fill="#fff" opacity=".9"/><path d="${d > 0 ? 'M-3-8l7 8-7 8' : 'M3-8l-7 8 7 8'}" fill="none" stroke="#3a3a40" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></g>`); k.tap(n, () => { s.m = mod(s.m + d, 12); k.sfx('slide'); draw(); k.tween(140, v => pg.setAttribute('opacity', .4 + .6 * v)); }); });
        draw();
        return {
            read: () => range(12, m => m).filter(m => LEN[m] === 30 && (first(m) + 12) % 7 === 4).map(m => { let d = LEN[m]; while ((first(m) + d - 1) % 7 !== 5) d--; return `${d}${String(m + 1).padStart(2, '0')}`; }).join('/'),
            wrong: () => k.shake(pg, 6),
            right: async () => { k.burst(200, 200, '#f0a83a', 32, 180); await k.wait(850); }
        };
    },

    /* ─── Le champ de mines ─── */
    demineur(k) {
        const s = k.s, { mines: MN, gold: GD, open: OP } = k.level, N = 6, Z = 56, X0 = 32, Y0 = 82, NC = ['', '#3f7fd0', '#3a9a4a', '#d8402a', '#7a4ac8', '#a8541c', '#2a9a9a'];
        const near = i => range(9, j => [i % N + j % 3 - 1, (i / N | 0) + (j / 3 | 0) - 1]).filter(([x, y]) => x >= 0 && y >= 0 && x < N && y < N && MN.includes(y * N + x)).length;
        k.bg(`<rect width="400" height="440" fill="#c9a66a"/>${range(60, i => `<circle cx="${(i * 71) % 400}" cy="${(i * 113) % 440}" r="${2 + i % 4}" fill="#b8935a"/>`).join('')}${speck(.4)}${VIG}<g filter="url(#sh)"><rect x="24" y="74" width="352" height="352" rx="10" fill="#7a5a34"/></g>`);
        k.add(`<g><g filter="url(#shS)"><rect x="24" y="14" width="92" height="50" rx="10" fill="#2a2620"/></g><circle cx="50" cy="39" r="11" fill="#0f0d0a" stroke="#6b6458" stroke-width="2"/><path d="M50 22v34M33 39h34M38 27l24 24M62 27L38 51" stroke="#0f0d0a" stroke-width="4"/><circle cx="50" cy="39" r="10" fill="#4a453c"/><circle cx="46" cy="35" r="3" fill="#fff8"/>${txt(90, 48, MN.length, 25, '#ff8a6a', 'font-weight="800"')}<g id="gr"></g></g>`);
        const flag = '<path d="M-6 16V-16" stroke="#3a2a1a" stroke-width="4" stroke-linecap="round"/><path d="M-5-16l19 8-19 9z" fill="#d8342a"/>', shov = '<path d="M-12-14L4 4" stroke="#8a5a30" stroke-width="5" stroke-linecap="round"/><path d="M0 8L9-1q9 8 6 16-9 2-15-7z" fill="#8a96a2" stroke="#4a5560" stroke-width="1.500"/>';
        const tl = range(2, i => k.add(`<g transform="translate(${236 + i * 88} 39)"><rect x="-42" y="-30" width="84" height="60" fill="#0000"/><rect class="b" x="-37" y="-25" width="74" height="50" rx="12" stroke-width="4"/>${i ? flag : shov}</g>`)), tools = () => tl.forEach((n, i) => { const b = n.querySelector('.b'); b.setAttribute('fill', s.m === i ? '#fff2cc' : '#d8bf8a'); b.setAttribute('stroke', s.m === i ? '#2a2620' : '#a88a54'); });
        tl.forEach((n, i) => k.tap(n, () => { s.m = i; k.sfx('tick'); tools(); }));
        const draw = (boom) => {
            k.$('#gr').innerHTML = range(N * N, i => {
                const x = X0 + (i % N) * Z, y = Y0 + (i / N | 0) * Z, op = s.o.includes(i) || OP.includes(i), c = `${x + Z / 2} ${y + Z / 2}`;
                if (boom === i) return `<rect x="${x + 1}" y="${y + 1}" width="${Z - 2}" height="${Z - 2}" rx="6" fill="#d8402a"/><circle cx="${x + Z / 2}" cy="${y + Z / 2}" r="13" fill="#1c1814"/>`;
                if (!op) return `<rect x="${x + 1}" y="${y + 1}" width="${Z - 2}" height="${Z - 2}" rx="8" fill="#8fbf5a"/><rect x="${x + 1}" y="${y + Z - 9}" width="${Z - 2}" height="8" rx="4" fill="#6a9a3e"/><path d="M${x + 14} ${y + 24}l3-9 3 9M${x + 34} ${y + 36}l3-9 3 9" stroke="#6a9a3e" stroke-width="2.500" fill="none"/>${s.f.includes(i) ? `<g transform="translate(${c})">${flag}</g>` : ''}`;
                const g = GD.indexOf(i), n = near(i); return `<rect x="${x + 1}" y="${y + 1}" width="${Z - 2}" height="${Z - 2}" rx="5" fill="${g < 0 ? '#d8bf94' : '#3a2c1c'}"/>${g < 0 ? n ? txt(x + Z / 2, y + 38, n, 27, NC[n], 'font-weight="800"') : '' : `<circle cx="${x + Z / 2}" cy="${y + Z / 2}" r="22" fill="url(#brass)"/>${txt(x + Z / 2, y + 38, k.code[g], 28, '#3a2408', 'font-weight="800"')}`}`;
            }).join('');
        };
        const hit = k.add(`<rect x="${X0}" y="${Y0}" width="${N * Z}" height="${N * Z}" fill="#0000"/>`); let busy = false;
        k.tap(hit, async p => {
            const i = clamp((p.y - Y0) / Z | 0, 0, 5) * N + clamp((p.x - X0) / Z | 0, 0, 5); if (busy || s.o.includes(i) || OP.includes(i)) return;
            const j = s.f.indexOf(i); if (s.m) { j < 0 ? s.f.push(i) : s.f.splice(j, 1); k.sfx('drop'); return draw(); } if (j >= 0) return k.sfx('tick');
            if (MN.includes(i)) { busy = true; draw(i); noise(.5, .25, 200, .6); tone(90, .4, 'sine', .2, 40); k.burst(X0 + (i % N + .5) * Z, Y0 + ((i / N | 0) + .5) * Z, '#ff8a3a', 26, 120); await k.shake(k.$('#gr'), 8, 600); s.o = []; k.save(true); draw(); busy = false; return; }
            s.o.push(i); noise(.09, .12, 900, 1); draw();
        });
        draw(); tools();
        return {
            read: () => GD.every(i => s.o.includes(i)) ? k.code : '', at: i => [X0 + (i % N + .5) * Z, Y0 + ((i / N | 0) + .5) * Z],
            wrong: () => k.shake(k.$('#gr'), 6),
            right: async () => { k.burst(200, 250, '#ffd87a', 34, 190); await k.wait(850); }
        };
    },

    /* ─── Le robot ─── */
    robot(k) {
        const s = k.s, { cards: CD, walls: WL, from: ST, exit: EX, floor: FL } = k.level, Z = 47, X0 = 24, Y0 = 16, V = { U: [0, -1, -90], D: [0, 1, 90], L: [-1, 0, 180], R: [1, 0, 0] }, C = i => [X0 + (i % 6 + .5) * Z, Y0 + ((i / 6 | 0) + .5) * Z], CX = i => 44 + i * 78;
        k.bg(`<rect width="400" height="440" fill="#2b3350"/>${range(7, i => `<path d="M${i * 70} 0l-120 440" stroke="#323b5c" stroke-width="22"/>`).join('')}${speck(.4)}${VIG}<g filter="url(#sh)"><rect x="${X0 - 7}" y="${Y0 - 7}" width="${6 * Z + 14}" height="${6 * Z + 14}" rx="10" fill="#151a2c"/></g>`);
        k.add(`<g>${range(36, i => { const [x, y] = C(i), w = WL.includes(i); return `<rect x="${x - Z / 2 + 1.500}" y="${y - Z / 2 + 1.500}" width="${Z - 3}" height="${Z - 3}" rx="5" fill="${w ? '#e2a03a' : '#dfe5f2'}"/>${w ? `<path d="M${x - 20} ${y + 4}l24-24M${x - 14} ${y + 20}l34-34M${x + 6} ${y + 20}l14-14" stroke="#3a2a10" stroke-width="7"/>` : FL[i] !== undefined ? txt(x, y + 9, FL[i], 26, '#4a5a86', 'font-weight="800"') : i === EX ? `<path d="M${x - 8} ${y + 15}V${y - 15}" stroke="#2a3350" stroke-width="4" stroke-linecap="round"/><path d="M${x - 7} ${y - 15}h21l-6 7 6 7h-21z" fill="#3fae5a"/>` : i === ST ? `<circle cx="${x}" cy="${y}" r="17" fill="none" stroke="#8a96b8" stroke-width="3" stroke-dasharray="6 5"/>` : ''}`; }).join('')}<g id="mk"></g></g>`);
        const rb = k.add('<g pointer-events="none"><g filter="url(#shS)"><rect x="-15" y="-14" width="30" height="28" rx="8" fill="#e2503f"/><rect x="-10" y="-8" width="20" height="12" rx="5" fill="#1c2238"/><circle cx="-4.500" cy="-2" r="2.500" fill="#7dffe0"/><circle cx="4.500" cy="-2" r="2.500" fill="#7dffe0"/><path d="M0-14v-6" stroke="#e2503f" stroke-width="3"/><circle cy="-21" r="3" fill="#ffd87a"/></g></g>');
        const put = (x, y) => rb.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`); put(...C(ST));
        const cs = CD.map((c, i) => k.add(`<g><g filter="url(#shS)"><rect x="-34" y="-48" width="68" height="96" rx="9" fill="#fbf7ea"/></g><g transform="translate(0 -12) rotate(${V[c[0]][2]})"><path d="M-18 0H14M4-12l13 12-13 12" stroke="#2b3350" stroke-width="8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>${range(+c[1], j => `<circle cx="${(j - (c[1] - 1) / 2) * 13}" cy="30" r="4.800" fill="#e2503f"/>`).join('')}</g>`));
        const pos = i => [CX(s.o.indexOf(i)), 376]; cs.forEach((n, i) => { const p = (q = pos(i)) => n.setAttribute('transform', `translate(${q[0].toFixed(1)} ${q[1].toFixed(1)})`); n._p = p; p(); });
        let busy = false;
        cs.forEach((n, i) => { let o, q; k.drag(n, { when: () => !busy, start: () => { o = q = pos(i); n.parentNode.append(n); k.sfx('pick'); }, move: (p, d) => { q = [clamp(o[0] + d.x, 34, 366), clamp(o[1] + d.y, 330, 390)]; n._p(q); const a = s.o.indexOf(i), b = clamp(Math.round((q[0] - 44) / 78), 0, 4); if (a !== b) { const old = s.o.map(j => [j, pos(j)]); s.o.splice(a, 1); s.o.splice(b, 0, i); k.sfx('tick'); old.forEach(([j, f]) => { if (j !== i) { const z = pos(j); k.tween(140, v => n._id !== undefined && cs[j]._p([lerp(f[0], z[0], v), 376])).then(() => cs[j]._p()); } }); } }, end: () => { const f = q, z = pos(i); k.tween(140, v => n._p([lerp(f[0], z[0], v), lerp(f[1], z[1], v)])).then(() => n._p()); k.sfx('drop'); } }); });
        const path = o => { let x = ST % 6, y = ST / 6 | 0; const r = []; for (const i of o) { const [a, b] = V[CD[i][0]], leg = []; for (let n = 0; n < +CD[i][1]; n++) { x += a; y += b; const c = y * 6 + x; if (x < 0 || y < 0 || x > 5 || y > 5 || WL.includes(c)) return [r, leg, [x, y]]; leg.push(c); } r.push(leg); } return [r]; };
        const go = k.add('<g transform="translate(353 56)"><circle r="42" fill="#0000"/><g filter="url(#shS)"><circle r="32" fill="#3fae5a"/></g><path d="M-9-15l24 15-24 15z" fill="#fff" stroke="#fff" stroke-width="4" stroke-linejoin="round"/></g>');
        k.tap(go, async () => {
            if (busy) return; busy = true; const mk = k.$('#mk'); mk.innerHTML = ''; let c = C(ST); put(...c); const [ok, bad, hit] = path(s.o);
            const step = async (z, ms) => { const f = c; await k.tween(ms, v => put(lerp(f[0], z[0], v), lerp(f[1], z[1], v)), t => t); c = z; };
            for (const leg of [...ok, ...(bad ? [bad] : [])]) { for (const i of leg) { k.sfx('tick'); await step(C(i), 170); } if (leg !== bad) { mk.insertAdjacentHTML('beforeend', `<rect x="${c[0] - Z / 2 + 3}" y="${c[1] - Z / 2 + 3}" width="${Z - 6}" height="${Z - 6}" rx="4" fill="none" stroke="#e2503f" stroke-width="4"/>`); k.sfx('drop'); await k.wait(260); } }
            if (bad) { const z = [X0 + (hit[0] + .5) * Z, Y0 + (hit[1] + .5) * Z], f = c; await step([lerp(f[0], z[0], .3), lerp(f[1], z[1], .3)], 90); noise(.15, .16, 400, 1); await k.shake(rb, 6); }
            else await k.wait(700);
            const f = c; await k.tween(320, v => put(lerp(f[0], C(ST)[0], v), lerp(f[1], C(ST)[1], v))); put(...C(ST)); busy = false;
        });
        const res = o => { const [r, bad] = path(o); return !bad && r.at(-1).at(-1) === EX ? r.slice(0, -1).map(l => FL[l.at(-1)]).join('') : ''; };
        return {
            read: () => res(s.o), busy: () => busy, X: CX,
            all: () => { const o = []; const rec = (a, r) => { if (!r.length) { const v = res(a); if (v) o.push(v); return; } r.forEach((v, i) => rec([...a, v], [...r.slice(0, i), ...r.slice(i + 1)])); }; rec([], [0, 1, 2, 3, 4]); return o.join('/'); },
            wrong: () => k.shake(rb, 6),
            right: async () => { k.burst(...C(EX), '#3fae5a', 28, 160); await k.wait(850); }
        };
    },

    /* ─── Le code-barres ─── */
    codebarres(k) {
        const s = k.s, L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'], M = 7.6, bits = c => '1110' + [...c].map(d => L[d]).join('') + '01', W = bits('0000').length * M;
        const strip = (c, h, col, lab) => { const b = bits(c); let o = ''; for (let i = 0; i < b.length;) { let j = i; while (b[j] === '1') j++; if (j > i) o += `<rect x="${(i * M).toFixed(1)}" width="${((j - i) * M).toFixed(1)}" height="${h}" fill="${col}"/>`; i = j + 1; } return o + (lab ? [...c].map((d, i) => txt((4 + i * 7 + 3.5) * M, h + 23, d, 22, '#1c1c22', 'font-weight="800"')).join('') : ''); };
        k.bg(`<rect width="400" height="440" fill="#3f7f86"/>${range(10, i => `<path d="M${i * 60 - 80} 0l80 440" stroke="#47898f" stroke-width="24"/>`).join('')}${speck(.3)}${VIG}`);
        const x0 = (400 - W) / 2;
        k.add(`<g>${k.level.tags.map((t, i) => `<g transform="translate(${x0} ${22 + i * 104})"><g filter="url(#shS)"><path d="M-22-8h${W + 44}v92h-${W + 44}z" fill="#fdfcf6"/></g>${strip(t, 50, '#1c1c22', true)}</g>`).join('')}</g>`);
        const tg = k.add(`<g><g class="t"><g filter="url(#sh)"><path d="M${-W / 2 - 22}-30h${W + 44}l-6 12 6 12-6 12 6 12-6 12h-${W + 34}l6-12-6-12 6-12-6-12z" fill="#ffe3a0"/></g><g transform="translate(${-W / 2} -24)">${strip(k.code, 48, '#1c1c22')}</g></g></g>`), t = tg.firstChild;
        const put = () => tg.setAttribute('transform', `translate(${s.p})`), turn = (a = s.r * 180) => t.setAttribute('transform', `rotate(${a})`); let o, busy;
        k.drag(tg, { start: () => { o = s.p; k.sfx('pick'); }, move: (p, d) => { s.p = [Math.round(clamp(o[0] + d.x, 60, 340)), Math.round(clamp(o[1] + d.y, 30, 412))]; put(); }, end: (p, tap) => { k.sfx('drop'); if (tap && !busy) { busy = true; const a = s.r * 180; s.r = 1 - s.r; k.tween(260, v => turn(a + 180 * v)).then(() => { turn(); busy = false; }); } } });
        put(); turn();
        return {
            read: () => s.r ? '' : k.code, x0, W,
            wrong: () => k.shake(tg, 7),
            right: async () => { tone(1800, .12, 'square', .04); k.burst(...s.p, '#ffe3a0', 28, 170); await k.wait(850); }
        };
    },

    /* ─── Le patron du cube ─── */
    patron(k) {
        const s = k.s, F = 58;
        // A–B–C–D–E–F en escalier : C est la base ; [face, parent, côté du parent]
        const TREE = [[1, 2, 'U'], [0, 1, 'L'], [3, 2, 'R'], [4, 3, 'D'], [5, 4, 'R']], FACE = k.level.faces;
        const add = (a, b, q = 1) => a.map((v, i) => v + b[i] * q), cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
        const fold = th => {
            const c = Math.cos(th), n = Math.sin(th), f = []; f[2] = { o: [-.5, -.5, 0], u: [1, 0, 0], v: [0, 1, 0] };
            for (const [i, p, d] of TREE) { const P = f[p], m = cr(P.u, P.v), turn = (e, q) => add(e.map(x => x * c), m, n * q); if (d === 'R') { const u = turn(P.u, 1); f[i] = { o: add(P.o, P.u), u, v: P.v }; } if (d === 'L') { const u = turn(P.u, -1); f[i] = { o: add(P.o, u, -1), u, v: P.v }; } if (d === 'D') { const v = turn(P.v, 1); f[i] = { o: add(P.o, P.v), u: P.u, v }; } if (d === 'U') { const v = turn(P.v, -1); f[i] = { o: add(P.o, v, -1), u: P.u, v }; } }
            return f;
        };
        const SY = { star: `<path d="${starPath(0, 0, 20)}" fill="#e8a020"/>`, moon: '<path d="M6-19a20 20 0 1 0 13 26A17 17 0 0 1 6-19z" fill="#5a6ad0"/>', tri: '<path d="M0-19L20 16H-20z" fill="#d8402a" stroke="#d8402a" stroke-width="3" stroke-linejoin="round"/>' };
        k.bg(`<rect width="400" height="440" fill="#5a86a8"/>${range(21, i => `<path d="M${i * 20} 0v440M0 ${i * 22}h400" stroke="${i % 5 ? '#6492b2' : '#74a2c2'}" stroke-width="1.500"/>`).join('')}${VIG}`);
        k.add(`<g id="cu"></g><g pointer-events="none"><g filter="url(#shS)"><rect x="42" y="374" width="316" height="54" rx="12" fill="#fdf8ea"/></g>${['star', 'moon', 'tri'].map((n, i) => `<g transform="translate(${84 + i * 104} 401)"><g transform="scale(.72)">${SY[n]}</g><path d="M20 0h16m-5-5 5 5-5 5M25-5l-5 5 5 5" stroke="#3a4a5a" stroke-width="2.800" fill="none" stroke-linecap="round" stroke-linejoin="round"/>${txt(50, 8, '?', 24, '#3a4a5a', 'font-weight="800"')}</g>`).join('')}</g>`);
        const cu = k.$('#cu'), hit = k.add('<rect width="400" height="310" fill="#0000"/>');
        k.add('<g><rect x="70" y="338" width="260" height="12" rx="6" fill="#2a465c"/><path d="M36 336h24v16H36z" fill="#fdf8ea" stroke="#2a465c" stroke-width="2"/><path d="M344 352v-14l12-6 12 6v14l-12 5zM344 338l12 5 12-5M356 343v14" fill="#fdf8ea" stroke="#2a465c" stroke-width="2" stroke-linejoin="round"/></g>');
        const kn = k.add('<g><circle r="30" fill="#0000"/><g filter="url(#shS)"><circle r="16" fill="#ffd23a" stroke="#a87a14" stroke-width="3"/></g></g>');
        const draw = () => {
            const f = fold(s.f * 62 * RAD), cy = Math.cos(s.y * RAD), sy = Math.sin(s.y * RAD), cp = Math.cos(s.x * RAD), sp = Math.sin(s.x * RAD), R = ([x, y, z]) => { const X = x * cy + z * sy, Z = -x * sy + z * cy; return [X, y * cp - Z * sp, y * sp + Z * cp]; };
            const m = f.reduce((a, q) => add(a, add(add(q.o, q.u, .5), q.v, .5), 1 / 6), [0, 0, 0]);
            kn.setAttribute('transform', `translate(${70 + s.f * 260} 344)`);
            cu.innerHTML = f.map((q, i) => { const o = R(add(q.o, m, -1)), u = R(q.u), v = R(q.v), n = cr(u, v); return { i, u, v, o, z: o[2] + (u[2] + v[2]) / 2, front: n[2] > 0, li: Math.abs(n[2]) }; }).sort((a, b) => b.z - a.z).map(({ i, u, v, o, front, li }) => `<g transform="matrix(${u[0].toFixed(3)} ${u[1].toFixed(3)} ${v[0].toFixed(3)} ${v[1].toFixed(3)} ${(200 + o[0] * F * 1.22).toFixed(1)} ${(160 + o[1] * F * 1.22).toFixed(1)}) scale(1.220)"><rect width="${F}" height="${F}" fill="${front ? '#fdf8ea' : '#c8a878'}" stroke="#6b5230" stroke-width="2" stroke-linejoin="round"/>${front ? `<g transform="translate(${F / 2} ${F / 2})">${SY[FACE[i]] || digit(FACE[i], 0, 0, 36, 'stroke="#2a465c" stroke-width="15"')}</g>` : ''}<rect width="${F}" height="${F}" fill="#000" opacity="${((1 - li) * .32).toFixed(2)}"/></g>`).join('');
        };
        let a; k.drag(hit, { start: () => { a = [s.x, s.y]; k.sfx('pick'); }, move: (p, d) => { s.y = Math.round(a[1] - d.x * .7); s.x = Math.round(clamp(a[0] - d.y * .7, -85, 85)); draw(); }, end: () => k.sfx('drop') });
        let b; k.drag(kn, { start: () => { b = s.f; k.sfx('pick'); }, move: (p, d) => { s.f = Math.round(clamp(b + d.x / 260, 0, 1) * 100) / 100; draw(); } });
        draw();
        return {
            read: () => { const n = fold(Math.PI / 2).map(q => cr(q.u, q.v)); return ['star', 'moon', 'tri'].map(t => { const i = FACE.indexOf(t); return FACE[n.findIndex(q => q.every((v, j) => Math.abs(v + n[i][j]) < 1e-6))]; }).join(''); },
            wrong: () => k.shake(cu, 6),
            right: async () => { k.burst(200, 164, '#ffd23a', 30, 180); await k.wait(850); }
        };
    },

    /* ─── Le taquin ─── */
    taquin(k) {
        const s = k.s, Z = 112, X0 = 32, Y0 = 46;
        k.bg(`${wood('woodD', 'V', .5)}<g filter="url(#sh)"><rect x="18" y="32" width="364" height="364" rx="14" fill="#a8763e"/></g><rect x="${X0 - 4}" y="${Y0 - 4}" width="${3 * Z + 8}" height="${3 * Z + 8}" rx="4" fill="#24160a"/>${VIG}`);
        k.add(`<defs><g id="tq"><path d="M0 0h336v336H0z" fill="#ff9a5a"/><path d="M0 0h336v120H0z" fill="#5a4a9a"/><path d="M0 90h336v70H0z" fill="#c85a8a"/><circle cx="250" cy="150" r="52" fill="#ffe07a"/><path d="M0 214l70-86 58 66 48-40 80 72 80-52v80H0z" fill="#3a3a78"/><path d="M0 236q84-30 168 0t168 0v100H0z" fill="#2a7a9a"/><path d="M0 276q84-24 168 0t168 0M0 308q84-24 168 0t168 0" stroke="#4fa8c0" stroke-width="6" fill="none"/><path d="M40 268h90l-18 26H58z" fill="#e2503f"/><path d="M84 266v-52l34 44z" fill="#fff"/>${range(3, i => `<circle cx="${40 + i * 110}" cy="${30 + i % 2 * 26}" r="3" fill="#fff"/>`).join('')}${[...k.code].map((d, i) => ['stroke="#1c1238" stroke-width="24"', 'stroke="#fff" stroke-width="14"'].map(a => digit(d, 112 + (i % 2) * 114, 112 + (i / 2 | 0) * 114, 96, a)).join('')).join('')}</g><clipPath id="tc"><rect width="${Z - 3}" height="${Z - 3}" rx="7"/></clipPath></defs>`);
        const XY = p => [X0 + (p % 3) * Z + 1.5, Y0 + (p / 3 | 0) * Z + 1.5], ts = range(8, i => k.add(`<g><g clip-path="url(#tc)"><use href="#tq" x="${-(i % 3) * Z}" y="${-(i / 3 | 0) * Z}"/></g><rect width="${Z - 3}" height="${Z - 3}" rx="7" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="2.500"/></g>`));
        const put = (i, q = XY(s.p.indexOf(i))) => ts[i].setAttribute('transform', `translate(${q[0].toFixed(1)} ${q[1].toFixed(1)})`);
        ts.forEach((n, i) => {
            put(i); let a, v, m; const can = () => { const p = s.p.indexOf(i), e = s.p.indexOf(8), dx = e % 3 - p % 3, dy = (e / 3 | 0) - (p / 3 | 0); return Math.abs(dx) + Math.abs(dy) === 1 ? [dx, dy] : null; };
            k.drag(n, { start: () => { a = XY(s.p.indexOf(i)); v = can(); m = 0; }, move: (p, d) => { if (v) { m = clamp((d.x * v[0] + d.y * v[1]) / Z, 0, 1); put(i, [a[0] + v[0] * m * Z, a[1] + v[1] * m * Z]); } }, end: (p, tap) => { if (!v) return k.sfx('tick'); const f = m; if (tap || m > .4) { const p1 = s.p.indexOf(i), e = s.p.indexOf(8); s.p[e] = i; s.p[p1] = 8; k.sfx('slide'); m = 1; } else m = 0; const z = m; k.tween(110, u => put(i, [a[0] + v[0] * lerp(f, z, u) * Z, a[1] + v[1] * lerp(f, z, u) * Z])).then(() => n._id == null && put(i)); } });
        });
        return {
            read: () => s.p.every((v, i) => v === i) ? k.code : '', XY,
            wrong: () => Promise.all(ts.map(n => k.shake(n, 5))),
            right: async () => { k.burst(200, 200, '#ffe07a', 34, 190); await k.wait(850); }
        };
    },

    /* ─── La lumière de l'étoile ─── */
    spectre(k) {
        const s = k.s, EL = k.level.elements, STAR = k.level.star, x = v => 66 + v * 12, W = 332, HUE = v => `hsl(${270 - v * 10.4} 95% 62%)`, home = i => [0, 201 + i * 26.4], DOCK = [[0, 86], [0, 116], [0, 146]];
        k.bg(`<rect width="400" height="440" fill="#0d1024"/>${range(60, i => `<circle cx="${(i * 83) % 400}" cy="${(i * 137) % 440}" r="${.7 + i % 3 * .5}" fill="#fff" opacity="${.2 + i % 5 * .12}"/>`).join('')}${VIG}`);
        k.add(`<defs><linearGradient id="rb">${range(12, i => `<stop offset="${i / 11}" stop-color="hsl(${270 - i * 24.5} 90% 58%)"/>`).join('')}</linearGradient></defs><g><circle cx="27" cy="40" r="25" fill="#ffd87a" opacity=".25"/><path d="${starPath(27, 40, 19)}" fill="#ffe9a8"/><rect x="54" y="16" width="${W}" height="50" rx="5" fill="url(#rb)"/>${STAR.map(v => `<rect x="${x(v) - 2}" y="16" width="4" height="50" fill="#05060f"/>`).join('')}<path d="M54 76h${W}v88H54z" fill="#ffffff0d" stroke="#ffffff2a" stroke-width="1.500" stroke-dasharray="6 5"/>${DOCK.slice(1).map(d => `<path d="M54 ${d[1] - 15}h${W}" stroke="#ffffff1c" stroke-width="1.500"/>`).join('')}<path d="M14 182h372" stroke="#ffffff2a" stroke-width="1.500"/></g>`);
        const ns = EL.map((e, i) => k.add(`<g><rect x="10" y="-13" width="378" height="26" fill="#0000"/><rect x="14" y="-11.500" width="32" height="23" rx="6" fill="#e6ebff"/>${txt(30, 6, i + 1, 17, '#1c2348', 'font-weight="800"')}<rect x="54" y="-11.500" width="${W}" height="23" rx="4" fill="#05060f" stroke="#39427a" stroke-width="1.500"/>${e.map(v => `<rect x="${x(v) - 1.800}" y="-10" width="3.600" height="20" fill="${HUE(v)}"/>`).join('')}</g>`));
        const pos = i => s.a[i] < 0 ? home(i) : DOCK[s.a[i]], put = (i, y = pos(i)[1]) => ns[i].setAttribute('transform', `translate(0 ${y.toFixed(1)})`), go = (i, f) => k.tween(150, v => put(i, lerp(f, pos(i)[1], v))).then(() => ns[i]._id == null && put(i));
        ns.forEach((n, i) => { put(i); let o, q; k.drag(n, { start: () => { o = q = pos(i)[1]; n.parentNode.append(n); k.sfx('pick'); }, move: (p, d) => { q = clamp(o + d.y, 30, 424); put(i, q); }, end: () => { const was = s.a[i], b = q < 174 ? clamp(Math.round((q - 86) / 30), 0, 2) : -1, oc = b < 0 ? -1 : s.a.indexOf(b); if (oc >= 0 && oc !== i) { const f = pos(oc)[1]; s.a[oc] = was; go(oc, f); } s.a[i] = b; go(i, q); k.sfx('drop'); } }); });
        const ok = l => l.length && l.every(i => EL[i].every(v => STAR.includes(v))) && new Set(l.flatMap(i => EL[i])).size === STAR.length;
        return {
            read: () => { const l = range(9, i => i).filter(i => s.a[i] >= 0); return ok(l) ? l.map(i => i + 1).join('') : ''; }, home, DOCK,
            all: () => range(511, m => range(9, i => i).filter(i => m + 1 >> i & 1)).filter(ok).map(l => l.map(i => i + 1).join('')).join('/'),
            wrong: () => Promise.all(ns.map(n => k.shake(n, 4))),
            right: async () => { k.burst(220, 41, '#ffe9a8', 32, 190); await k.wait(850); }
        };
    },

    /* ─── Le carré ─── */
    carre(k) {
        const s = k.s, { sums: SU, prods: PR } = k.level, Z = 78, X0 = 40, Y0 = 34, slots = range(9, i => [X0 + (i % 3 + .5) * Z, Y0 + ((i / 3 | 0) + .5) * Z]), home = i => [40 + i * 40, 396];
        k.bg(`<rect width="400" height="440" fill="#6a3f6b"/>${range(9, i => range(10, j => `<circle cx="${i * 50 + (j % 2) * 25}" cy="${j * 48}" r="10" fill="#744876"/>`).join('')).join('')}${speck(.3)}${VIG}`);
        k.add(`<g><g filter="url(#sh)"><rect x="22" y="16" width="356" height="336" rx="16" fill="#f8efe0"/></g>${slots.map(([x, y], i) => { const d = i % 4 ? 0 : i / 4 + 1; return `<rect x="${x - 36}" y="${y - 36}" width="72" height="72" rx="9" fill="${d ? '#ffd87a' : '#e8d8c0'}" stroke="#b89a78" stroke-width="2"/>${range(d, j => `<circle cx="${x - 26 + j * 10}" cy="${y - 26}" r="3.500" fill="#a8541c"/>`).join('')}`; }).join('')}
            ${SU.map((v, i) => { const y = Y0 + (i + .5) * Z; return `<path d="M${X0 + 3 * Z + 6} ${y}h12" stroke="#8a6a8c" stroke-width="3.500"/>${txt(X0 + 3 * Z + 58, y + 10, v, 28, '#6a3f6b', 'font-weight="800"')}`; }).join('')}${PR.map((v, i) => { const x = X0 + (i + .5) * Z; return `<path d="M${x} ${Y0 + 3 * Z + 5}v10" stroke="#8a6a8c" stroke-width="3.500"/>${txt(x, Y0 + 3 * Z + 46, v, 26, '#2f7a72', 'font-weight="800"')}`; }).join('')}
            <g transform="translate(${X0 + 3 * Z + 58} ${Y0 + 3 * Z + 36})">${txt(0, -18, '+ →', 19, '#6a3f6b', 'font-weight="800"')}${txt(0, 10, '× ↓', 19, '#2f7a72', 'font-weight="800"')}</g></g>`);
        const ns = k.tokens({ html: i => `<rect x="-20" y="-30" width="40" height="60" fill="#0000"/><g filter="url(#shS)"><circle r="19" fill="#4a2a4c"/></g>${txt(0, 9, i + 1, 25, '#fff', 'font-weight="800"')}`, home, slots, a: s.a, r: 44 });
        return {
            read: () => { const g = range(9, c => s.a.indexOf(c) + 1); if (g.includes(0)) return ''; const ok = SU.every((v, i) => g[i * 3] + g[i * 3 + 1] + g[i * 3 + 2] === v) && PR.every((v, i) => g[i] * g[i + 3] * g[i + 6] === v); return ok ? '' + g[0] + g[4] + g[8] : ''; }, slots, home,
            wrong: () => Promise.all(ns.map(n => k.shake(n, 5))),
            right: async () => { k.burst(157, 150, '#ffd87a', 32, 180); await k.wait(850); }
        };
    }
};
