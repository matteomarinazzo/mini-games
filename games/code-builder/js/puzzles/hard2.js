import { DIGIT, digit, txt, clamp, lerp, range, polar, wood, VIG, noise, tone, RAD } from '../core/kit.js';

export default {
    /* ─── Le miroir cylindrique ─── */
    anamorphose(k) {
        const s = k.s, G = [210, 204], R0 = 44, D0 = 14, DEP = 132, SPAN = 70, HT = 150;
        k.bg(`${wood('woodD', 'V', .6)}<g filter="url(#sh)"><path d="M16 84Q200 74 386 86l-3 346Q200 426 14 434z" fill="#efdfbb"/></g><path d="M16 84Q200 74 386 86l-3 346Q200 426 14 434z" filter="url(#speck)" opacity=".35"/><path d="M28 98Q200 88 374 99l-3 320Q200 414 27 421z" fill="none" stroke="#a5783e" stroke-width="1.500"/>${VIG}
            <g fill="none" stroke="#a5783e" stroke-width="1.500" opacity=".55"><path d="M44 112q26 0 26 26M44 112q0 26 26 26M356 112q-26 0-26 26M356 112q0 26-26 26M44 404q26 0 26-26M356 404q-26 0-26-26"/></g>`);
        // chaque chiffre est échantillonné puis enroulé autour du point G : haut du chiffre loin du miroir
        const lines = []; const probe = k.add('<path fill="none"/>');
        [...k.code].forEach((d, i) => { probe.setAttribute('d', DIGIT[d]); const L = probe.getTotalLength(), n = 90; lines.push(range(n + 1, j => { const q = probe.getPointAtLength(L * j / n); return [(i - 1) * .6 + (q.x - 30) / 60 * .52, (100 - q.y) / 100]; })); });
        probe.remove();
        const toPaper = ([u, v]) => polar(...G, R0 + D0 + v * DEP, 90 - u * SPAN), paper = lines.map(l => l.map(toPaper));
        const path = l => { let d = '', up = true; for (const p of l) { if (!p) { up = true; continue; } d += (up ? 'M' : 'L') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); up = false; } return d; };
        k.add(`<g fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="#7a2e20" stroke-width="10">${paper.map(l => `<path d="${path(l)}"/>`).join('')}</g><g stroke="#c0593c" stroke-width="3">${paper.map(l => `<path d="${path(l)}"/>`).join('')}</g></g>
            <defs><linearGradient id="chr"><stop offset="0" stop-color="#4b545d"/><stop offset=".16" stop-color="#d7dee5"/><stop offset=".5" stop-color="#f7fafc"/><stop offset=".84" stop-color="#d2dae1"/><stop offset="1" stop-color="#454e57"/></linearGradient><clipPath id="cc"><path d="M-${R0} -${HT}V0A${R0} 15 0 0 0 ${R0} 0V-${HT}A${R0} 15 0 0 1-${R0} -${HT}z"/></clipPath></defs>
            <g id="cyl"><ellipse cx="6" cy="6" rx="${R0 + 9}" ry="21" fill="#0006"/><rect x="-${R0 + 8}" y="-${HT + 22}" width="${R0 * 2 + 16}" height="${HT + 44}" fill="#0000"/><path d="M-${R0} -${HT}V0A${R0} 15 0 0 0 ${R0} 0V-${HT}z" fill="url(#chr)"/><g clip-path="url(#cc)"><g id="refl" fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="#7a2e20" stroke-width="7"></g></g><path d="M-${R0 - 10} -${HT}V12" stroke="#fff" stroke-width="7" opacity=".55"/><path d="M${R0 - 6} -${HT}V12" stroke="#1b2229" stroke-width="10" opacity=".22"/></g><ellipse cy="-${HT}" rx="${R0}" ry="15" fill="#e8edf2" stroke="#8b96a1" stroke-width="2"/><ellipse cy="-${HT}" rx="${R0 - 12}" ry="10" fill="none" stroke="#aeb8c2" stroke-width="2"/></g>`);
        const cyl = k.$('#cyl'), refl = k.$('#refl g'), dense = lines.map(l => l.map(toPaper));
        const draw = () => {
            cyl.setAttribute('transform', `translate(${s.x} ${s.y})`);
            refl.innerHTML = dense.map(l => `<path d="${path(l.map(([x, y]) => { const dx = x - s.x, dy = y - s.y, r = Math.hypot(dx, dy); if (r < R0 || dy < -r * .35) return null; const u = (90 - Math.atan2(dy, dx) / RAD) / SPAN; return Math.abs(u) > 1.500 ? null : [u * R0 * .94, 4 - (r - R0 - 4) * (HT - 26) / (DEP + D0)]; }))}"/>`).join('');
        };
        let o;
        k.drag(cyl, {
            start: () => { o = [s.x, s.y]; k.sfx('pick'); },
            move: (p, d) => { s.x = Math.round(clamp(o[0] + d.x, 56, 346)); s.y = Math.round(clamp(o[1] + d.y, 156, 412)); draw(); },
            end: () => k.sfx('drop')
        });
        draw();
        return {
            read: () => Math.hypot(s.x - G[0], s.y - G[1]) < 7 ? k.code : '', G,
            wrong: () => { tone(1500, .5, 'sine', .05, 1420); return k.shake(cyl, 7, 520); },
            right: async () => { [1047, 1319, 1568].forEach((f, i) => tone(f, .6, 'sine', .06, f, i * .1)); k.burst(s.x, s.y - 80, '#ffd9b0', 24, 150); await k.wait(850); }
        };
    },

    /* ─── La boussole menteuse ─── */
    boussole(k) {
        const s = k.s, Z = 44, X0 = 16, Y0 = 16, N = 7, at = (x, y) => [X0 + (x + .5) * Z, Y0 + (y + .5) * Z];
        // étapes : [pas, direction] ; dir 0 = nord, 1 = est, 2 = sud, 3 = ouest
        const LEG = [[2, 0], [3, 1], [3, 2], [2, 3]], NM = 'NESO', V = [[1, 0], [0, 1], [-1, 0], [0, -1]];   // le vrai nord est à droite de la carte
        const walk = turn => { let x = 3, y = 3; return LEG.map(([n, d]) => { const v = V[(d + turn) % 4]; x += v[0] * n; y += v[1] * n; return [x, y]; }); };
        const buoys = []; [0, 1, 2, 3].forEach(t => walk(t).forEach(([x, y], i) => buoys.push([x, y, t ? ['724', '146', '803'][t - 1][i] ?? '6' : k.code[i]])));
        const isl = (x, y, z, r) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${z})"><path d="M-30 4Q-34-16-12-18 2-30 20-18 38-12 30 6 26 22 4 18-20 24-30 4z" fill="#f2d79c"/><path d="M-22 2Q-24-10-8-12 4-20 16-11 28-8 22 4 16 13 2 11-14 15-22 2z" fill="#8db56a"/></g>`;
        k.bg(`<rect width="400" height="440" fill="#5a3b24"/><rect width="400" height="440" filter="url(#grainH)" opacity=".5"/><g filter="url(#sh)"><rect x="8" y="8" width="324" height="324" rx="4" fill="#f0e2bd"/></g><rect x="${X0}" y="${Y0}" width="${N * Z}" height="${N * Z}" fill="#9fd0d8"/><g stroke="#5f9aa6" stroke-opacity=".6">${range(8, i => `<path d="M${X0 + i * Z} ${Y0}v${N * Z}M${X0} ${Y0 + i * Z}h${N * Z}"/>`).join('')}</g>
            ${isl(84, 62, 1, 10)}${isl(252, 250, 1.050, 160)}${isl(66, 236, .8, 60)}${isl(270, 84, .7, -30)}<path d="M332 332l-34 0 8-9-5-9 12-6 2-10 9-2 8-9z" fill="#5a3b24"/>
            <g filter="url(#shS)"><path d="M14 346H262l-6 10 7 12-8 12 7 12-6 12 6 12-5 10H14z" fill="#fbf3dc"/></g>${VIG}`);
        const [px, py] = at(3, 3);
        k.add(`<g>${buoys.map(([x, y, n]) => { const [a, b] = at(x, y); return `<g transform="translate(${a} ${b})"><circle r="15.500" fill="#fff" stroke="#d8482f" stroke-width="4"/>${digit(n, 0, 0, 17, 'stroke="#1d3a44" stroke-width="16"')}</g>`; }).join('')}<g transform="translate(${px} ${py})"><rect x="-17" y="-17" width="34" height="34" rx="5" fill="#1d3a44"/><path d="M0-10V9M-8 1q8 14 16 0M-5-5H5" stroke="#ffd27a" stroke-width="3" fill="none" stroke-linecap="round"/></g></g>
            <g><text x="26" y="366" font-size="13" font-weight="700" fill="#8a2f22">Route depuis le port</text><text x="248" y="366" font-size="10.500" font-weight="600" text-anchor="end" fill="#6b5a3c">1 pas = 1 case</text>${LEG.map(([n, d], i) => `<g transform="translate(${52 + (i % 2) * 104} ${388 + (i >> 1) * 26})"><circle cx="-20" cy="-5" r="9" fill="#1d3a44"/>${txt(-20, -1, i + 1, 11, '#fff', 'font-weight="700"')}<text y="0" font-size="15" font-weight="700" fill="#3a2a18">${n} pas ${NM[d]}</text></g>`).join('')}</g>
            <path id="tr" fill="none" stroke="#d8482f" stroke-width="3" stroke-dasharray="3 7" stroke-linecap="round"/>
            <g id="bo"><circle r="24" fill="#0000"/><path d="M-15 3H15L9 13H-9z" fill="#7a3b1c"/><path d="M0 1V-19l13 15zM-2 1V-14L-11-3z" fill="#fff" stroke="#3a2a18" stroke-width="1"/></g>
            <g id="mg"><circle r="32" fill="#0000"/><g filter="url(#shS)"><path d="M-20 18V-2a20 20 0 0 1 40 0V18H8V-2A8 8 0 0 0-8-2V18z" fill="#d8322a"/><path d="M-20 18V8H-8V18zM8 18V8H20V18z" fill="#dfe5ea"/></g></g>
            <g id="cp"><circle r="40" fill="#0000"/><g filter="url(#sh)"><circle r="36" fill="url(#brass)"/></g><circle r="29" fill="#fbf6e6"/>${range(16, i => `<path d="M0-28v${i % 4 ? 4 : 7}" transform="rotate(${i * 22.500})" stroke="#5b4320" stroke-width="${i % 4 ? 1 : 2.500}"/>`).join('')}<g id="nd"><path d="M0-24L6 0H-6z" fill="#d8322a"/><path d="M0 24L6 0H-6z" fill="#3b4650"/>${txt(0, -8, 'N', 9, '#fff', 'font-weight="800"')}<circle r="4" fill="url(#brass)"/></g><path d="M-20-14a25 25 0 0 1 17-11" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none" opacity=".7"/></g>`);
        const cp = k.$('#cp'), mg = k.$('#mg'), bo = k.$('#bo'), nd = k.$('#nd'), tr = k.$('#tr');
        // aiguille : champ terrestre (vers la droite) + attraction de l'aimant, forte de près et négligeable à deux ou trois cases
        const field = () => { const dx = s.a[0] - s.c[0], dy = s.a[1] - s.c[1], r = Math.max(30, Math.hypot(dx, dy)), q = (90 / r) ** 4; return Math.atan2(q * dy / r, 1 + q * dx / r) / RAD + 90; };
        let ang = field(), vel = 0;
        const draw = () => { cp.setAttribute('transform', `translate(${s.c})`); mg.setAttribute('transform', `translate(${s.a}) rotate(20)`); const [x, y] = at(...s.b); bo.setAttribute('transform', `translate(${x} ${y - 4})`); const a = at(3, 3); tr.setAttribute('d', x !== a[0] || y !== a[1] ? `M${a}L${x} ${a[1]}L${x} ${y}` : ''); };
        k.loop((t, dt) => { const w = field(), d = ((w - ang + 540) % 360) - 180; vel = (vel + d * 60 * dt) * Math.exp(-3.200 * dt); ang += vel * dt; nd.setAttribute('transform', `rotate(${ang.toFixed(1)})`); }, 60);
        const mv = (n, key, x0, x1, y0, y1) => { let o; k.drag(n, { start: () => { o = [...s[key]]; k.sfx('pick'); }, move: (p, d) => { s[key] = [Math.round(clamp(o[0] + d.x, x0, x1)), Math.round(clamp(o[1] + d.y, y0, y1))]; draw(); }, end: () => k.sfx('drop') }); };
        mv(mg, 'a', 30, 372, 30, 412); mv(cp, 'c', 36, 364, 36, 404);
        let c0;
        k.drag(bo, { start: () => { c0 = [...s.b]; k.sfx('pick'); }, move: (p, d) => { const n = [clamp(Math.round(c0[0] + d.x / Z), 0, 6), clamp(Math.round(c0[1] + d.y / Z), 0, 6)]; if (n.join() !== s.b.join()) { s.b = n; k.sfx('tick'); draw(); } } });
        draw();
        return {
            read: () => walk(0).map(([x, y]) => buoys.find(b => b[0] === x && b[1] === y)[2]).join(''), north: () => ((ang % 360) + 360) % 360, distinct: () => new Set(buoys.map(b => b[0] + ',' + b[1])).size,
            wrong: async () => { noise(.5, .1, 500, .5); await k.tween(560, (_, u) => bo.setAttribute('transform', `translate(${at(...s.b)[0]} ${at(...s.b)[1] - 4}) rotate(${Math.sin(u * 22) * 24 * (1 - u)})`), t => t); draw(); },
            right: async () => { const w = [[3, 3], ...walk(0)]; for (let i = 1; i < w.length; i++) { const a = at(...w[i - 1]), b = at(...w[i]); await k.tween(230, v => bo.setAttribute('transform', `translate(${lerp(a[0], b[0], v)} ${lerp(a[1], b[1], v) - 4})`)); tone(500 + i * 120, .1, 'triangle', .08); } k.burst(...at(...w.at(-1)), '#ffd27a', 20, 110); await k.wait(350); }
        };
    },

    /* ─── Triangulation ─── */
    triangulation(k) {
        const s = k.s, Z = 34, X0 = 30, Y0 = 20, at = (x, y) => [X0 + x * Z, Y0 + y * Z], { ant, sites } = k.level, COL = ['#ff7a3d', '#4cc4ff', '#ffe066'], NM = 'ABC';
        k.bg(`<rect width="400" height="440" fill="#24361f"/><g filter="url(#sh)"><rect x="12" y="8" width="376" height="334" rx="6" fill="#dfe6c4"/></g><path d="M12 210Q90 170 150 214T300 190T388 224V336a6 6 0 0 1-6 6H18a6 6 0 0 1-6-6z" fill="#cbd9a4"/><path d="M40 8Q80 90 58 150T110 342M250 8q-20 70 30 120t108 60" fill="none" stroke="#9ccbe0" stroke-width="9"/><g fill="none" stroke="#a9b880" stroke-width="1.500">${range(5, i => `<ellipse cx="292" cy="272" rx="${20 + i * 17}" ry="${12 + i * 11}"/>`).join('')}</g><g stroke="#5e7048" stroke-opacity=".45">${range(11, i => `<path d="M${X0 + i * Z} 12v326"/>`).join('')}${range(10, i => `<path d="M14 ${Y0 + i * Z}h372"/>`).join('')}</g><rect x="12" y="352" width="376" height="78" rx="10" fill="#182414"/>${VIG}`);
        k.add(`<defs><clipPath id="map"><rect x="12" y="8" width="376" height="334" rx="6"/></clipPath></defs><g>${sites.map(([x, y, n]) => { const [a, b] = at(x, y); return `<g transform="translate(${a} ${b})"><path d="M0 0l-6-10a8 8 0 1 1 12 0z" fill="#26331d"/><circle cy="-14" r="3" fill="#dfe6c4"/><circle r="2.500" fill="#26331d"/><rect x="-17" y="4" width="34" height="16" rx="4" fill="#26331d"/>${[...n].map((c, i) => digit(c, (i - 1) * 9.500, 12, 10.500, 'stroke="#fff" stroke-width="16"')).join('')}</g>`; }).join('')}</g>
            <g clip-path="url(#map)">${ant.map((_, i) => `<circle class="ci" fill="${COL[i]}" fill-opacity=".1" stroke="${COL[i]}" stroke-width="4"/><circle class="cd" fill="none" stroke="#26331d" stroke-width="1" stroke-dasharray="3 5"/>`).join('')}</g>
            ${ant.map(([x, y], i) => { const [a, b] = at(x, y); return `<g transform="translate(${a} ${b})"><circle r="13" fill="#26331d" stroke="${COL[i]}" stroke-width="3"/>${txt(0, 5, NM[i], 14, COL[i], 'font-weight="800"')}</g>`; }).join('')}
            <g id="hs">${ant.map((_, i) => `<g class="h"><circle r="27" fill="#0000"/><circle r="11" fill="${COL[i]}" stroke="#26331d" stroke-width="3"/><path d="M-5-3L-8 0l3 3M5-3L8 0 5 3" stroke="#26331d" stroke-width="2.500" fill="none"/></g>`).join('')}</g>
            <g>${ant.map(([, , km], i) => `<g transform="translate(${62 + i * 78} 398)"><circle cx="-26" cy="-5" r="10" fill="${COL[i]}"/>${txt(-26, -1, NM[i], 12, '#182414', 'font-weight="800"')}<text x="-11" y="0" font-size="15" font-weight="700" fill="#fff">${km} km</text></g>`).join('')}
            <g transform="translate(286 400)"><path d="M0 0H${2 * Z}M0-7V7M${Z}-5V5M${2 * Z}-7V7" stroke="#fff" stroke-width="3"/>${txt(0, -12, '0', 12, '#fff', 'font-weight="700"')}${txt(2 * Z, -12, '4 km', 12, '#fff', 'font-weight="700"')}</g></g>`);
        const ci = k.$$('.ci'), cd = k.$$('.cd'), hs = k.$$('.h'), dir = [-20, -62, 200];
        const draw = () => { ant.forEach(([x, y], i) => { const [a, b] = at(x, y), r = s.r[i] * Z; for (const c of [ci[i], cd[i]]) { c.setAttribute('cx', a); c.setAttribute('cy', b); c.setAttribute('r', r); } const w = pos[i] ?? dir[i], h = polar(a, b, r, w); hs[i].setAttribute('transform', `translate(${h}) rotate(${w})`); }); };
        const pos = [], hitAll = () => sites.filter(([x, y]) => ant.every(([a, b], i) => Math.abs(Math.hypot(x - a, y - b) - s.r[i]) < .2));
        hs.forEach((n, i) => {
            const [a, b] = at(ant[i][0], ant[i][1]);
            k.drag(n, {
                start: () => k.sfx('pick'),
                move: p => { s.r[i] = Math.round(clamp(Math.hypot(p.x - a, p.y - b) / Z, 1, 8) * 100) / 100; pos[i] = Math.atan2(p.y - b, p.x - a) / RAD; draw(); },
                end: () => { // la poignée reste sur la carte
                    for (let j = 0; j < 24; j++) { const w = (pos[i] ?? dir[i]) + (j % 2 ? 1 : -1) * Math.ceil(j / 2) * 15, h = polar(a, b, s.r[i] * Z, w); if (h[0] > 24 && h[0] < 376 && h[1] > 20 && h[1] < 330) { pos[i] = w; break; } } draw();
                }
            });
        });
        draw();
        return {
            read: () => { const h = hitAll(); return h.length === 1 ? h[0][2] : ''; }, ok: () => ant.every(([, , km], i) => Math.abs(s.r[i] * 2 - km) < .4), handle: i => polar(...at(ant[i][0], ant[i][1]), s.r[i] * Z, pos[i] ?? dir[i]),
            wrong: async () => { noise(.4, .12, 1600, .4); await k.tween(560, (_, u) => ci.forEach((c, i) => c.setAttribute('r', s.r[i] * Z * (1 + .06 * Math.sin(u * 30) * (1 - u)))), t => t); draw(); },
            right: async () => { const t = at(6, 5); range(3, i => { const g = k.add(`<circle cx="${t[0]}" cy="${t[1]}" fill="none" stroke="#ff7a3d" stroke-width="4"/>`); k.wait(i * 170).then(() => k.tween(700, v => { g.setAttribute('r', 90 * v); g.setAttribute('opacity', 1 - v); })).then(() => g.remove()); tone(900, .1, 'sine', .08, 900, i * .17); }); await k.wait(950); }
        };
    },

    /* ─── Portes logiques ─── */
    logique(k) {
        const s = k.s, { gates, labels } = k.level, X = i => 40 + i * 46, Y = j => 42 + j * 45, ON = '#7dffcf', OFF = '#3f3a86';
        k.bg(`<rect width="400" height="440" fill="#1b1850"/><g stroke="#262263" stroke-width="2" fill="none">${range(12, i => `<path d="M0 ${i * 40 + 8}H400"/>`).join('')}${range(11, i => `<path d="M${i * 40 + 12} 0V440"/>`).join('')}</g>${VIG}<rect x="12" y="354" width="284" height="76" rx="14" fill="#0e0c33" stroke="#3f3a86" stroke-width="2"/>`);
        const F = { OR: (a, b) => a | b, XOR: (a, b) => a ^ b };
        k.add(`<g fill="none" stroke-linecap="round">${range(6, i => `<path class="bus" data-i="${i}" d="M${X(i)} 366V24" stroke-width="4"/>`).join('')}</g>
            ${gates.map(([t, a, b], j) => `<g><path class="w" data-i="${a}" d="M${X(a)} ${Y(j) - 8}H318" fill="none" stroke-width="3"/><path class="w" data-i="${b}" d="M${X(b)} ${Y(j) + 8}H318" fill="none" stroke-width="3"/><circle class="d" data-i="${a}" cx="${X(a)}" cy="${Y(j) - 8}" r="6"/><circle class="d" data-i="${b}" cx="${X(b)}" cy="${Y(j) + 8}" r="6"/>
                <path d="${t === 'XOR' ? 'M314' : 'M308'} ${Y(j) - 17}q12 17 0 34h14q24-2 32-17-8-15-32-17z" fill="#312b7d" stroke="#a9a2ff" stroke-width="2"/>${t === 'XOR' ? `<path d="M307 ${Y(j) - 17}q12 17 0 34" fill="none" stroke="#a9a2ff" stroke-width="2.500"/>` : ''}${txt(t === 'XOR' ? 335 : 331, Y(j) + 4, t, t === 'XOR' ? 11 : 12, '#fff', 'font-weight="800"')}<circle class="gl" cx="377" cy="${Y(j)}" r="17"/><circle class="lp" cx="377" cy="${Y(j)}" r="10" stroke="#0a0820" stroke-width="2"/></g>`).join('')}
            <g id="sw">${range(6, i => `<g class="s"><rect x="${X(i) - 23}" y="356" width="46" height="74" fill="#0000"/><rect x="${X(i) - 14}" y="364" width="28" height="38" rx="14" fill="#08071f" stroke="#5a54b0" stroke-width="2"/><circle class="kb" cx="${X(i)}" r="11"/>${digit(labels[i], X(i), 416, 16, 'stroke="#fff" stroke-width="16"')}</g>`).join('')}</g>`);
        const val = () => gates.map(([t, a, b]) => F[t](s.s[a], s.s[b])), y = [...s.s];
        const draw = () => {
            const v = val();
            k.$$('.bus, .w').forEach(n => { const o = s.s[n.dataset.i]; n.setAttribute('stroke', o ? ON : OFF); }); k.$$('.d').forEach(n => n.setAttribute('fill', s.s[n.dataset.i] ? ON : OFF));
            k.$$('.lp').forEach((n, j) => n.setAttribute('fill', v[j] ? '#ffe066' : '#2a2560')); k.$$('.gl').forEach((n, j) => n.setAttribute('fill', v[j] ? '#ffe06640' : '#0000'));
            k.$$('.kb').forEach((n, i) => { n.setAttribute('cy', 390 - y[i] * 14); n.setAttribute('fill', s.s[i] ? ON : '#8a84d8'); });
        };
        k.$$('.s').forEach((n, i) => k.tap(n, () => { s.s[i] ^= 1; k.sfx('tick'); const a = y[i], b = s.s[i]; draw(); k.tween(130, v => { y[i] = lerp(a, b, v); k.$$('.kb')[i].setAttribute('cy', 390 - y[i] * 14); }); }));
        draw();
        return {
            read: () => val().every(Boolean) ? s.s.map((v, i) => v ? labels[i] : '').join('') : '',
            wrong: async () => { const l = k.$$('.lp'); for (let q = 0; q < 3; q++) { l.forEach(n => n.setAttribute('fill', '#ff4a4a')); noise(.05, .12, 3800, 2); await k.wait(90); l.forEach(n => n.setAttribute('fill', '#2a2560')); await k.wait(80); } draw(); },
            right: async () => { for (let j = 6; j >= 0; j--) { tone(440 + (6 - j) * 70, .08, 'triangle', .08); k.$$('.gl')[j].setAttribute('fill', '#ffe066b0'); await k.wait(80); } k.burst(377, 180, '#ffe066', 24, 170); await k.wait(400); }
        };
    },

    /* ─── Les carafes ─── */
    carafes(k) {
        const s = k.s, CAP = k.level.cap, AIM = k.level.aim, W = [98, 84, 60], X = [84, 212, 324], BY = 300, U = 19, H = CAP.map(c => c * U);
        k.bg(`<rect width="400" height="440" fill="#4a2230"/><g fill="#5a2c3c" stroke="#381722" stroke-width="3">${range(28, i => `<rect x="${(i % 4) * 108 - ((i / 4 | 0) % 2) * 54}" y="${(i / 4 | 0) * 44}" width="108" height="44" rx="4"/>`).join('')}</g><path d="M0 0H400V440H0z" fill="url(#lamp)" opacity=".5"/><rect y="${BY}" width="400" height="140" fill="url(#woodM)"/><rect y="${BY}" width="400" height="140" filter="url(#grainH)" opacity=".45"/><rect y="${BY}" width="400" height="8" fill="#d9a468"/>${VIG}
            <g filter="url(#sh)"><rect x="96" y="334" width="208" height="84" rx="12" fill="url(#brass)"/></g><rect x="104" y="342" width="192" height="68" rx="8" fill="#22130a"/>`);
        const glass = i => `M${-W[i] / 2} ${-H[i] - 16}V-10a10 10 0 0 0 10 10H${W[i] / 2 - 10}a10 10 0 0 0 10-10V${-H[i] - 16}`;
        k.add(`<g id="drw">${[...k.code].map((c, i) => `<g transform="translate(${140 + i * 60} 376)"><rect x="-24" y="-26" width="48" height="52" rx="6" fill="#fff3d6"/>${digit(c, 0, 0, 34, 'stroke="#4a1f2e" stroke-width="14"')}<g class="sh"><rect x="-26" y="-28" width="52" height="56" fill="url(#steelD)"/><path d="M-26-14h52M-26 0h52M-26 14h52" stroke="#8a959f" stroke-width="1.500"/></g></g>`).join('')}</g><g id="jg"></g>`);
        const box = k.$('#jg'), js = CAP.map((c, i) => k.add(`<g><defs><clipPath id="g${i}"><path d="${glass(i)}z"/></clipPath></defs><ellipse cy="2" rx="${W[i] / 2 + 6}" ry="7" fill="#0005"/><rect x="${-W[i] / 2 - 10}" y="${-H[i] - 34}" width="${W[i] + 20}" height="${H[i] + 44}" fill="#0000"/><g clip-path="url(#g${i})"><rect class="wt" x="-70" width="140" height="260" fill="#4db4e8" opacity=".82"/><path class="sf" fill="#a6e2ff"/></g><path d="${glass(i)}" fill="#ffffff14" stroke="#dff3ff" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/><path d="M${-W[i] / 2 - 6} ${-H[i] - 18}h12" stroke="#dff3ff" stroke-width="4" stroke-linecap="round"/><path d="M${-W[i] / 2 + 11} ${-H[i] - 4}V-18" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".45"/>
            <g stroke="#fff" stroke-opacity=".75" stroke-width="1.500">${range(c - 1, j => `<path d="M${W[i] / 2 - 3} ${-(j + 1) * U}h-${(j + 1) % 5 ? 8 : 14}"/>`).join('')}</g>${AIM[i] ? `<path d="M${-W[i] / 2 - 9} ${-AIM[i] * U}H${W[i] / 2 + 9}" stroke="#ff3b30" stroke-width="3.500" stroke-dasharray="9 5"/>` : ''}<g transform="translate(0 20)"><rect x="-26" y="-9" width="52" height="21" rx="10" fill="#22130a"/>${txt(0, 6, c + ' L', 13, '#ffe3b8', 'font-weight="700"')}</g></g>`, box));
        const lv = [...s.v], pos = X.map(x => [x, BY]); let slosh = 0, busy = false;
        const put = (i, r = 0) => js[i].setAttribute('transform', `translate(${pos[i]}) rotate(${r})`);
        const level = (i, t = 0) => { const y = -lv[i] * U, g = js[i], a = 3 * slosh; g.querySelector('.wt').setAttribute('y', y); g.querySelector('.wt').setAttribute('visibility', lv[i] > .02 ? 'visible' : 'hidden'); g.querySelector('.sf').setAttribute('d', lv[i] > .02 ? `M-70 ${y + 3}Q-35 ${y - 3 - a * Math.sin(t * 9)} 0 ${y}T70 ${y}V${y + 5}H-70z` : ''); };
        const ok = () => s.v.every((v, i) => v === AIM[i]); let open = 0;
        const shut = () => { const a = open, b = ok() ? 1 : 0; if (a === b) return; open = b; k.tween(450, v => k.$$('.sh').forEach(n => n.setAttribute('transform', `translate(0 ${-28 * lerp(a, b, v)}) scale(1 ${1 - lerp(a, b, v)})`))); };
        js.forEach((_, i) => { put(i); level(i); });
        const pour = async (i, j) => {
            const m = Math.min(s.v[i], CAP[j] - s.v[j]); if (!m) return k.sfx('tick');
            busy = true; const a = [...s.v]; s.v[i] -= m; s.v[j] += m; k.save(true);
            const side = X[i] < X[j] ? 1 : -1, from = [...pos[i]], to = [X[j] - side * (W[j] / 2 + H[i] * .62), Math.min(BY - 40, BY - H[j] - 28 + W[i] * .1)];
            await k.tween(240, v => { pos[i] = [lerp(from[0], to[0], v), lerp(from[1], to[1], v)]; put(i, side * 48 * v); });
            const st = k.add(`<path fill="none" stroke="#7fd0f5" stroke-width="7" stroke-linecap="round" opacity=".9"/>`); slosh = 1;
            await k.tween(260 + m * 90, (_, u) => { lv[i] = a[i] - m * u; lv[j] = a[j] + m * u; level(i, u * 3); level(j, u * 3); st.setAttribute('d', `M${X[j] - side * (W[j] / 2 - 12)} ${BY - H[j] - 30}Q${X[j]} ${BY - H[j] - 20} ${X[j]} ${BY - lv[j] * U}`); if (Math.random() < .3) noise(.07, .05, 700 + 900 * u, 1.500); }, t => t);
            st.remove(); const p = [...pos[i]]; await k.tween(260, v => { pos[i] = [lerp(p[0], X[i], v), lerp(p[1], BY, v)]; put(i, side * 48 * (1 - v)); });
            slosh = 0; lv[i] = s.v[i]; lv[j] = s.v[j]; level(i); level(j); k.sfx('drop'); busy = false; shut();
        };
        js.forEach((n, i) => {
            let o;
            k.drag(n, {
                when: () => !busy, start: () => { o = [...pos[i]]; box.append(n); k.sfx('pick'); },
                move: (p, d) => { pos[i] = [clamp(o[0] + d.x, 20, 380), clamp(o[1] + d.y, 150, BY)]; put(i, clamp(d.x * .1, -14, 14)); },
                end: async () => { const j = X.findIndex((x, q) => q !== i && Math.abs(pos[i][0] - x) < 58); if (j >= 0) { await pour(i, j); if (pos[i][0] === X[i]) return; } const a = [...pos[i]]; busy = true; await k.tween(200, v => { pos[i] = [lerp(a[0], X[i], v), lerp(a[1], BY, v)]; put(i); }); busy = false; }
            });
        });
        shut();
        return {
            read: () => ok() ? k.code : '',
            wrong: async () => { slosh = 3; noise(.4, .1, 500, .6); await k.tween(620, (_, u) => js.forEach((n, i) => { put(i, Math.sin(u * 24 + i) * 3 * (1 - u)); level(i, u * 4); }), t => t); slosh = 0; js.forEach((_, i) => { put(i); level(i); }); },
            right: async () => { js.forEach((_, i) => k.burst(X[i], BY - 80, '#8fd8ff', 14, 100)); await k.wait(850); }
        };
    }
};
