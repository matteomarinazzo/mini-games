import { digit, txt, clamp, lerp, mod, range, polar, starPath, seeded, wood, VIG, noise, RAD, SEGS, segValue } from '../core/kit.js';

export default {
    /* ─── Une seule allumette ─── */
    allumette(k) {
        const s = k.s, [A, , B, C] = k.level.eq, L = 54;
        k.bg(`${wood('woodD', 'V', .7)}<g stroke="#0007" stroke-width="2"><path d="M98 0V440M203 0V440M306 0V440"/></g><g id="light"><radialGradient id="cl" cx=".5" cy=".78" r=".72"><stop offset="0" stop-color="#ffb14a" stop-opacity=".5"/><stop offset="1" stop-color="#ff8a1e" stop-opacity="0"/></radialGradient><rect width="400" height="440" fill="url(#cl)"/></g>${VIG}`);
        // emplacements : 3 chiffres de 7 segments + barre verticale de l'opérateur
        const X = [44, 170, 300], Y = 84, off = { a: [27, 0, 0], g: [27, L, 0], d: [27, 2 * L, 0], f: [0, L / 2, 90], b: [L, L / 2, 90], e: [0, L * 1.5, 90], c: [L, L * 1.5, 90] };
        const slots = X.flatMap((x, i) => [...'abcdefg'].map(c => ({ i, c, x: x + off[c][0], y: Y + off[c][1], r: off[c][2] })));
        slots.push({ i: 3, c: 'v', x: 134, y: Y + L, r: 90 });
        const at = (i, c) => slots.find(q => q.i === i && q.c === c);
        const init = [SEGS[A], SEGS[B], SEGS[C], 'v'].flatMap((g, i) => [...g].map(c => at(i, c)));
        const stick = `<g transform="translate(2 5)" opacity=".45"><path d="M-23-3.500h46v7h-46z"/></g><path d="M-23-3.500h42v7h-42z" fill="#e7c48f"/><path d="M-23-3.500h42v2.500h-42z" fill="#f8e3bd"/><path d="M-23 1.800h42v1.700h-42z" fill="#b98a4f"/><ellipse cx="20" rx="8" ry="5.500" fill="#c4372b"/><ellipse cx="18" cy="-2" rx="3.500" ry="1.600" fill="#ff9d86"/>`;
        k.add(`<g id="fix"><g transform="translate(134 ${Y + L}) rotate(180)">${stick}</g><g transform="translate(262 ${Y + L - 11})">${stick}</g><g transform="translate(262 ${Y + L + 11})">${stick}</g></g>
            <g id="ms"></g>`);
        k.add(`<g transform="translate(292 334) rotate(-12)" filter="url(#sh)"><rect x="-62" y="-36" width="124" height="72" rx="3" fill="#1f5a78"/><rect x="-54" y="-28" width="108" height="56" fill="#f1dfb4"/><path d="${starPath(0, -4, 20, .5, 12)}" fill="#d8482f"/>${txt(0, 23, 'ALLUMETTES', 11, '#1f3f52', 'font-weight="700" letter-spacing="1.500"')}<rect x="-62" y="36" width="124" height="10" fill="#5b3a26"/></g>
            <g transform="translate(118 402)"><ellipse cy="14" rx="66" ry="14" fill="url(#brass)"/><ellipse cy="9" rx="48" ry="8" fill="#96651a"/><path d="M-19 10V-60q4 8 8 2 5-8 11 0 7 8 19-4V10q-19 8-38 0z" fill="#f4ecd8"/><path d="M-19 10V-60q4 8 8 2V13z" fill="#fff"/><ellipse cy="-60" rx="19" ry="6" fill="#fff7e0"/><path d="M0-60v-9" stroke="#2b2018" stroke-width="2.500"/><g id="flame"><path d="M0-66c-15-14-9-31 1-46 9 16 15 32-1 46z" fill="#ff9d2e"/><path d="M0-67c-8-9-5-19 1-28 5 9 8 20-1 28z" fill="#fff0ad"/></g></g>`);
        const box = k.$('#ms');
        const homeOf = m => s.mv && s.mv.from[0] === m.i && s.mv.from[1] === m.c ? at(...s.mv.to) : m;
        const nodes = init.map(m => ({ m, el: k.add(`<g><rect x="-30" y="-17" width="62" height="34" fill="#0000"/>${stick}<g class="fire" opacity="0"><path d="M20 4c-11-9-7-20 0-31 7 11 11 22 0 31z" fill="#ff9d2e" transform="translate(0 0)"/><path d="M20 3c-6-5-3-12 0-18 4 6 6 13 0 18z" fill="#fff0ad"/></g></g>`, box), p: null }));
        const set = (n, x, y, r) => { n.p = [x, y, r]; n.el.setAttribute('transform', `translate(${x} ${y}) rotate(${r})`); };
        const turn = (r, a) => a + (((r - a) % 180) + 270) % 180 - 90;
        const go = (n, q) => { const [x, y, r] = n.p, tr = r + turn(q.r - r, 0); return k.tween(220, v => set(n, lerp(x, q.x, v), lerp(y, q.y, v), lerp(r, tr, v))).then(() => set(n, q.x, q.y, tr)); };
        nodes.forEach(n => { const q = homeOf(n.m); set(n, q.x, q.y, q.r); });
        const lit = () => { const g = ['', '', '', '']; nodes.forEach(n => { const q = homeOf(n.m); g[q.i] += q.c; }); return g; };
        const value = () => { const g = lit(), v = g.slice(0, 3).map(segValue); if (v.includes(-1) || !s.mv) return ''; return (g[3] ? v[0] + v[1] : v[0] - v[1]) === v[2] ? v.join('') : ''; };
        const free = (n, p) => { const used = nodes.filter(m => m !== n).map(m => homeOf(m.m)); let best = null, bd = 34; for (const q of slots) { const d = Math.hypot(q.x - p[0], q.y - p[1]); if (d < bd && !used.includes(q)) { bd = d; best = q; } } return best; };
        nodes.forEach(n => {
            let o;
            k.drag(n.el, {
                start: () => {
                    const other = s.mv && nodes.find(m => m.m.i === s.mv.from[0] && m.m.c === s.mv.from[1]);
                    if (other && other !== n) { s.mv = null; go(other, other.m); k.say('Une seule allumette à la fois : l\'autre est revenue.'); }
                    o = [...n.p]; box.append(n.el); k.sfx('pick');
                },
                move: (p, d) => { const x = clamp(o[0] + d.x, 10, 390), y = clamp(o[1] + d.y, 10, 430), q = free(n, [x, y]); set(n, x, y, q ? n.p[2] + turn(q.r - n.p[2], 0) * .35 : n.p[2]); },
                end: () => {
                    const q = free(n, n.p) || homeOf(n.m);
                    s.mv = q === n.m ? null : { from: [n.m.i, n.m.c], to: [q.i, q.c] };
                    k.sfx('drop'); go(n, q);
                }
            });
        });
        let fl = 1;
        k.loop(t => { const f = k.$('#flame'), a = (1 + .07 * Math.sin(t * 9) + .05 * Math.sin(t * 23)) * fl; f.setAttribute('transform', `translate(${Math.sin(t * 5) * .8} ${-66 * (1 - a)}) scale(1 ${a.toFixed(3)})`); }, 30);
        return {
            read: value,
            wrong: async () => { await k.tween(260, v => { fl = 1 - .85 * v; k.back.querySelector('#light').setAttribute('opacity', 1 - .8 * v); }); await k.tween(320, v => { fl = .15 + .85 * v; k.back.querySelector('#light').setAttribute('opacity', .2 + .8 * v); }); },
            right: async () => { nodes.forEach(n => { const f = n.el.querySelector('.fire'); f.style.transition = 'opacity .4s'; f.setAttribute('opacity', 1); f.setAttribute('transform', `rotate(${-n.p[2]} 20 0)`); }); noise(.4, .08, 900, .6); k.burst(200, 138, '#ffb14a', 26, 170); await k.tween(850, v => { fl = 1 + v * .7; }); }
        };
    },

    /* ─── La grille du messager ─── */
    cardan(k) {
        const s = k.s, G = k.level.grid, Z = 56, C = [200, 206], o0 = -2 * Z, HOLES = [[0, 1], [1, 2], [2, 3], [3, 0]];
        k.bg(`<rect width="400" height="440" fill="#33222e"/>${wood('woodD', 'H', .55)}<rect width="400" height="440" fill="#2d1238" opacity=".4"/><g filter="url(#sh)"><path d="M28 34q90-10 172-2t170-4q8 180-2 384-90 8-170 0T30 414Q38 210 28 34z" fill="#ead6a8"/></g><g opacity=".5"><path d="M28 34q90-10 172-2t170-4q8 180-2 384-90 8-170 0T30 414Q38 210 28 34z" filter="url(#speck)" opacity=".5"/><path d="M28 34q90-10 172-2t170-4l1 40Q200 40 29 80z" fill="#b98d4c" opacity=".35"/></g>${VIG}`);
        const rom = ['I', 'II', 'III', 'IV'];
        k.add(`<g><rect x="${C[0] - 2 * Z - 5}" y="${C[1] - 2 * Z - 5}" width="${4 * Z + 10}" height="${4 * Z + 10}" fill="none" stroke="#6b3f24" stroke-width="2.500"/><rect x="${C[0] - 2 * Z}" y="${C[1] - 2 * Z}" width="${4 * Z}" height="${4 * Z}" fill="#f6e8c3" stroke="#6b3f24"/>
            <g stroke="#6b3f2455">${range(3, i => `<path d="M${C[0] + (i - 1) * Z} ${C[1] - 2 * Z}v${4 * Z}M${C[0] - 2 * Z} ${C[1] + (i - 1) * Z}h${4 * Z}"/>`).join('')}</g>
            ${G.map((r, y) => [...r].map((c, x) => `<text x="${C[0] + (x - 1.5) * Z}" y="${C[1] + (y - 1.5) * Z + 12}" font-size="35" text-anchor="middle" fill="#3a1d12" style="font-family:Georgia,'Times New Roman',serif;font-weight:700">${c}</text>`).join('')).join('')}
            ${rom.map((n, i) => { const [x, y] = polar(...C, 2 * Z + 25, i * 90 - 90); return `<g transform="translate(${x} ${y})"><circle r="15" fill="#8d2a22"/><circle r="15" fill="none" stroke="#5c1712" stroke-width="2"/><text y="6" font-size="16" text-anchor="middle" fill="#ffe9c8" style="font-family:Georgia,serif;font-weight:700">${n}</text></g>`; }).join('')}
            <g transform="translate(66 384)" stroke="#6b3f24" fill="none" stroke-width="1.800"><path d="M-12 6Q10-26 40-18 14-8-12 6zM-18 12L20-10"/></g></g>`);
        const hole = ([r, c]) => `M${o0 + c * Z + 6} ${o0 + r * Z + 6}h${Z - 12}v${Z - 12}h-${Z - 12}z`;
        const e = 2 * Z + 4, body = `M-${e - 12}-${e}H${e - 12}q12 0 12 12V${e - 12}q0 12-12 12H-${e - 12}q-12 0-12-12V-${e - 12}q0-12 12-12z${HOLES.map(hole).join('')}`;
        k.add(`<g id="cache"><g id="turn"><path d="${body}" fill="#0007" fill-rule="evenodd" transform="translate(3 7)"/><path d="${body}" fill="#5a2c3e" fill-rule="evenodd"/><path d="${body}" fill="url(#gloss)" opacity=".28" fill-rule="evenodd"/><rect x="-${e - 7}" y="-${e - 7}" width="${2 * e - 14}" height="${2 * e - 14}" rx="7" fill="none" stroke="#e3b86a" stroke-width="1.600" stroke-dasharray="6 4"/>
            ${HOLES.map(([r, c]) => `<rect x="${o0 + c * Z + 5}" y="${o0 + r * Z + 5}" width="${Z - 10}" height="${Z - 10}" rx="2" fill="none" stroke="url(#brass)" stroke-width="4"/>`).join('')}
            <path d="M0-${e + 9}l15 21H-15z" fill="#e2483b" stroke="#ffd9c8" stroke-width="2" stroke-linejoin="round"/><path d="${starPath(o0 + 2 * Z, o0 + 2 * Z + 0, 15, .42, 8)}" fill="#e3b86a"/></g></g>`);
        const cache = k.$('#cache'), turn = k.$('#turn');
        const on = () => Math.hypot(s.x - C[0], s.y - C[1]) < 12;
        const draw = () => cache.setAttribute('transform', `translate(${s.x} ${s.y})`);
        let ang = s.r * 90, o, far;
        turn.setAttribute('transform', `rotate(${ang})`); draw();
        k.drag(cache, {
            start: () => { o = [s.x, s.y]; far = false; k.sfx('pick'); },
            move: (p, d) => {
                if (!(far ||= Math.hypot(d.x, d.y) >= 7)) return;
                s.x = Math.round(clamp(o[0] + d.x, 60, 340)); s.y = Math.round(clamp(o[1] + d.y, 60, 380)); draw();
            },
            end: (p, tap) => {
                if (!tap) return k.sfx('drop');
                const a = ang; ang += 90; s.r = (s.r + 1) % 4; k.sfx('slide');
                k.tween(330, v => turn.setAttribute('transform', `rotate(${lerp(a, a + 90, v)})`));
            }
        });
        const word = () => {
            let h = HOLES; for (let i = 0; i < s.r; i++) h = h.map(([r, c]) => [c, 3 - r]);
            return on() ? h.sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(([r, c]) => G[r][c]).join('') : '';
        };
        return {
            read: word, words: ['ZERO', 'UN', 'DEUX', 'TROIS', 'QUATRE', 'CINQ', 'SIX', 'SEPT', 'HUIT', 'NEUF'],
            wrong: () => k.shake(cache, 9),
            right: async () => {
                const g = k.add(`<g transform="translate(200 206) scale(3)" opacity="0"><path d="${starPath(0, 0, 44, .86, 14)}" fill="#a32b22"/><circle r="29" fill="#7c1c16"/><path d="${starPath(0, 0, 21, .45, 5)}" fill="#e05a48"/></g>`);
                await k.tween(420, v => { g.setAttribute('opacity', v); g.setAttribute('transform', `translate(200 206) scale(${3 - 2 * v}) rotate(${-14 * v})`); });
                k.sfx('drop'); await k.wait(480);
            }
        };
    },

    /* ─── Rayon vert ─── */
    laser(k) {
        const s = k.s, { mir, wall, num, in: r0, out } = k.level.board, Z = 56, X0 = 32, Y0 = 52;
        const ctr = i => [X0 + (i % 6 + .5) * Z, Y0 + ((i / 6 | 0) + .5) * Z], yIn = Y0 + (r0 + .5) * Z, yOut = Y0 + (out + .5) * Z;
        k.bg(`<rect width="400" height="440" fill="#0b2028"/><g fill="#0004">${range(120, i => `<circle cx="${(i % 10) * 40 + 20}" cy="${(i / 10 | 0) * 40 + 12}" r="3"/>`).join('')}</g><rect width="400" height="440" fill="url(#lamp)" opacity=".4"/>${VIG}
            <g filter="url(#sh)"><rect x="24" y="44" width="352" height="352" rx="14" fill="#13323d"/></g><rect x="24" y="44" width="352" height="352" rx="14" fill="none" stroke="#3f7383" stroke-width="2"/><g stroke="#1e4a58">${range(5, i => `<path d="M${X0 + (i + 1) * Z} ${Y0}v336M${X0} ${Y0 + (i + 1) * Z}h336"/>`).join('')}</g>
            <g fill="#4b8093">${[[34, 54], [366, 54], [34, 386], [366, 386]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4"/><path d="M${x - 3} ${y}h6" stroke="#0b2028"/>`).join('')}</g>`);
        k.add(`<g>${wall.map(i => { const [x, y] = ctr(i); return `<g transform="translate(${x} ${y})"><rect x="-22" y="-22" width="44" height="44" rx="7" fill="#0c1a20" stroke="#4b6470" stroke-width="2"/><path d="M-14 14L14-14M-14 0L0-14M0 14L14 0" stroke="#4b6470" stroke-width="3"/></g>`; }).join('')}</g>
            <g fill="#0a1a20" stroke="#5f8a99" stroke-width="2">${mir.map(i => { const [x, y] = ctr(i); return `<circle cx="${x}" cy="${y}" r="23"/>`; }).join('')}</g>
            <g id="beam" fill="none" stroke-linejoin="round" stroke-linecap="round"><path stroke="#25ff9022" stroke-width="16"/><path stroke="#4dffa8aa" stroke-width="6"/><path stroke="#eafff4" stroke-width="2.200"/></g><circle id="tip" r="7" fill="#d9ffe9" filter="url(#glow)"/><g>${Object.entries(num).map(([i, n]) => { const [x, y] = ctr(i); return `<g class="gl" data-i="${i}" transform="translate(${x} ${y})"><rect x="-21" y="-21" width="42" height="42" rx="10" fill="#9fe8ff" fill-opacity=".13" stroke="#9fe8ff" stroke-opacity=".55" stroke-width="1.500"/><path d="M-15-9q2-7 9-7h8" stroke="#fff9" stroke-width="2" fill="none" stroke-linecap="round"/>${digit(n, 0, 0, 25, 'stroke="#d8f7ff" stroke-width="13" class="dg"')}</g>`; }).join('')}</g><g id="mi"></g><g id="hits" pointer-events="none"></g>
            <g transform="translate(2 ${yIn})"><rect x="-6" y="-17" width="33" height="34" rx="6" fill="url(#steel)"/><rect x="25" y="-8" width="9" height="16" rx="2" fill="#2a3a42"/><circle cx="9" r="5" fill="#25ff90"/></g>
            <g transform="translate(398 ${yOut})"><path d="M6-20h-22a10 10 0 0 0-10 10v20a10 10 0 0 0 10 10H6z" fill="url(#steelD)" stroke="#8fa3ad"/><circle id="cell" cx="-10" r="11" fill="#123"/><circle cx="-10" r="11" fill="none" stroke="#c4ced8" stroke-width="2.500"/></g>`);
        const D = { R: [0, 1], L: [0, -1], U: [-1, 0], D: [1, 0] }, REF = [{ R: 'U', U: 'R', L: 'D', D: 'L' }, { R: 'D', D: 'R', L: 'U', U: 'L' }];
        const trace = () => {
            let r = r0, c = -1, d = 'R'; const pts = [[34, yIn]], cross = [], hits = [];
            for (let n = 0; n < 90; n++) {
                r += D[d][0]; c += D[d][1];
                if (r < 0 || c < 0 || r > 5 || c > 5) { const won = d === 'R' && r === out; const [x, y] = [X0 + (c + .5) * Z, Y0 + (r + .5) * Z]; pts.push([clamp(x, won ? 0 : 26, won ? 377 : 374), clamp(y, 46, 394)]); return { pts, cross, hits, won }; }
                const i = r * 6 + c;
                if (wall.includes(i)) { const [x, y] = ctr(i); pts.push([x - D[d][1] * 23, y - D[d][0] * 23]); break; }
                const m = mir.indexOf(i);
                if (m >= 0) { pts.push(ctr(i)); hits.push(ctr(i)); d = REF[s.m[m]][d]; }
                if (num[i] !== undefined) cross.push(i);
            }
            return { pts, cross, hits, won: false };
        };
        const box = k.$('#mi'), paths = [...k.$('#beam').children];
        const draw = () => {
            const t = trace(), d = 'M' + t.pts.map(p => p.join(' ')).join('L');
            paths.forEach(p => p.setAttribute('d', d));
            k.$('#hits').innerHTML = t.hits.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9" fill="#4dffa8" opacity=".35"/><circle cx="${x}" cy="${y}" r="3.500" fill="#f2fff8"/>`).join('');
            const e = t.pts.at(-1); k.$('#tip').setAttribute('cx', e[0]); k.$('#tip').setAttribute('cy', e[1]);
            k.$$('.gl').forEach(g => { const on = t.cross.includes(+g.dataset.i); g.firstChild.setAttribute('fill', on ? '#25ff90' : '#9fe8ff'); g.firstChild.setAttribute('fill-opacity', on ? .38 : .13); g.querySelector('.dg').setAttribute('stroke', on ? '#fff' : '#9fd3e0'); });
        };
        mir.forEach((i, j) => {
            const [x, y] = ctr(i), n = k.add(`<g transform="translate(${x} ${y})"><rect x="-28" y="-28" width="56" height="56" fill="#0000"/><g class="r"><rect x="-23" y="-4.500" width="46" height="9" rx="3" fill="url(#steel)"/><rect x="-23" y="-4.500" width="46" height="3" rx="1.500" fill="#fff"/><circle cx="0" cy="0" r="3" fill="#33454e"/></g></g>`, box), r = n.querySelector('.r');
            let a = s.m[j] ? 45 : -45; r.setAttribute('transform', `rotate(${a})`);
            k.tap(n, () => { s.m[j] ^= 1; const f = a; a += 90; k.sfx('tick'); k.tween(170, v => r.setAttribute('transform', `rotate(${lerp(f, f + 90, v)})`)); draw(); });
        });
        draw();
        k.loop(t => { paths[0].setAttribute('stroke-width', 15 + 3 * Math.sin(t * 5)); k.$('#tip').setAttribute('r', 6 + 1.500 * Math.sin(t * 11)); }, 30);
        return {
            read: () => { const t = trace(); return t.won ? t.cross.map(i => num[i]).join('') : ''; },
            wrong: async () => { paths.forEach(p => { p._s = p.getAttribute('stroke'); p.setAttribute('stroke', '#ff4040'); }); await k.wait(600); paths.forEach(p => p.setAttribute('stroke', p._s)); },
            right: async () => { k.$('#cell').setAttribute('fill', '#5bffac'); k.burst(385, yOut, '#5bffac', 26, 170); await k.wait(850); }
        };
    },

    /* ─── Trois étoiles ─── */
    engrenages(k) {
        const s = k.s, T = [12, 10, 8], M = 13, R = T.map(t => M * t / 2), P = [[96, 142], [201, 239], [301, 178]], away = 47;
        const mat = [['url(#brass)', '#7a4f12', '#ffe9b0'], ['url(#copper)', '#6e341a', '#ffd9bd'], ['url(#steel)', '#4a5560', '#fff']], flag = [-90, 90, -90];
        k.bg(`<rect width="400" height="440" fill="#2c2a28"/><rect width="400" height="440" filter="url(#grainV)" opacity=".4"/><rect width="400" height="440" fill="url(#lamp)" opacity=".5"/>
            <g filter="url(#sh)"><path d="M20 30H380V410H20z" fill="#40464b"/></g><path d="M20 30H380V410H20z" fill="url(#gloss)" opacity=".12"/><path d="M27 37H373V403H27z" fill="none" stroke="#5a6268" stroke-width="2"/>
            <rect x="186" y="236" width="30" height="${away + 26}" rx="15" fill="#15181a" stroke="#6b747b" stroke-width="2"/>${[[34, 44], [366, 44], [34, 396], [366, 396]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7" fill="url(#steel)"/><path d="M${x - 4} ${y - 4}l8 8" stroke="#333" stroke-width="2"/>`).join('')}${VIG}`);
        // phases des dentures : une dent face à un creux aux deux points de contact
        const dir = (a, b) => Math.atan2(P[b][1] - P[a][1], P[b][0] - P[a][0]) / RAD, st = T.map(t => 360 / t), base = [0, 0, 0];
        const ab = dir(0, 1), bc = dir(1, 2);
        base[0] = ab; base[1] = ab + 180 + st[1] / 2;
        const u = mod((bc - base[1]) / st[1], 1); base[2] = bc + 180 + u * st[2] + st[2] / 2;
        const gear = i => {
            const n = T[i], r = R[i], a = 360 / n, ro = r + 8.5, ri = r - 9; let d = '';
            for (let j = 0; j < n; j++) { const c = j * a; d += [[ri, c - a * .30], [ro, c - a * .15], [ro, c + a * .15], [ri, c + a * .30]].map(([q, w], m) => (j || m ? 'L' : 'M') + polar(0, 0, q, w).map(v => v.toFixed(1)).join(' ')).join(''); }
            const [sx, sy] = polar(0, 0, r - 20, flag[i] - base[i]), rays = range(n / 2, j => { const w = (j + .5) * 720 / n + (flag[i] - base[i]); return `<circle cx="${polar(0, 0, r - 21, w)[0].toFixed(1)}" cy="${polar(0, 0, r - 21, w)[1].toFixed(1)}" r="${i === 2 ? 4 : 6}" fill="#0006" stroke="${mat[i][2]}" stroke-opacity=".4"/>`; }).join('');
            return `<path d="${d}z" fill="#0006" transform="translate(2 6)"/><path d="${d}z" fill="${mat[i][0]}" stroke="${mat[i][1]}" stroke-width="1.500" stroke-linejoin="round"/><circle r="${ri - 3}" fill="none" stroke="${mat[i][1]}" stroke-width="2" opacity=".6"/>${rays}<path d="${starPath(sx, sy, 12, .45)}" fill="#fff" stroke="${mat[i][1]}" stroke-width="2.500" stroke-linejoin="round"/>`;
        };
        k.add(`<g>${range(3, i => `<g class="car"><g class="gear"><circle r="${R[i] + 14}" fill="#0000"/>${gear(i)}</g><g class="hub" pointer-events="none"><circle r="26" fill="#22282c" stroke="url(#steel)" stroke-width="4"/>${digit(k.code[i], 0, 0, 31, 'stroke="#ffd98a" stroke-width="15"')}<g class="sh"><path d="M-24 0A24 24 0 0 1 24 0z" fill="#8f9aa4"/><path d="M-24 0A24 24 0 0 0 24 0z" fill="#69747e"/><path d="M-24 0h48" stroke="#222a30" stroke-width="2"/></g></g></g>`).join('')}</g>
            <g id="flags">${range(3, i => { const [x, y] = polar(0, 0, R[i] + 13, flag[i]); return `<path class="fl" transform="translate(${x} ${y}) rotate(${flag[i] + 90})" d="M0 5l-9-17H9z" fill="#ff4b3a" stroke="#fff" stroke-width="1.500" stroke-linejoin="round"/>`; }).join('')}</g>
            <g id="lev"><rect x="272" y="300" width="112" height="104" fill="#0000"/><rect x="296" y="372" width="78" height="22" rx="8" fill="url(#steelD)" stroke="#8a959e"/>${txt(335, 388, 'LEVIER', 11, '#e6ebef', 'font-weight="700" letter-spacing="1"')}<g id="arm"><path d="M-5 0L-4-52h8L5 0z" fill="url(#steel)"/><circle cy="-57" r="12" fill="#e2483b"/><circle cx="-4" cy="-61" r="4" fill="#ffb3a6"/><circle r="9" fill="url(#steel)"/></g></g>`);
        const cars = k.$$('.car'), gs = k.$$('.gear'), fl = k.$$('.fl'), sh = k.$$('.sh'), n = [...s.n];
        let y = s.on ? 0 : away, arm = s.on ? -32 : 32, open = 0, busy = false;
        // positions en dents, sans cran : une étoile est en face si l'écart est inférieur à un quart de dent
        const ok = () => s.on && s.n.every((v, i) => Math.abs(mod(v + T[i] / 2, T[i]) - T[i] / 2) < .25);
        const keep = () => { s.n = n.map((v, j) => Math.round(mod(v, T[j]) * 1000) / 1000); };
        const draw = () => {
            cars.forEach((c, i) => c.setAttribute('transform', `translate(${P[i][0]} ${P[i][1] + (i === 1 ? y : 0)})`));
            gs.forEach((g, i) => g.setAttribute('transform', `rotate(${(base[i] + n[i] * st[i]).toFixed(2)})`));
            fl.forEach((f, i) => { const [a, b] = polar(P[i][0], P[i][1] + (i === 1 ? y : 0), R[i] + 13, flag[i]); f.setAttribute('transform', `translate(${a} ${b}) rotate(${flag[i] + 90})`); });
            k.$('#arm').setAttribute('transform', `translate(335 366) rotate(${arm})`);
        };
        const shutters = () => { const a = open, b = ok() ? 1 : 0; if (a === b) return; open = b; k.tween(420, v => sh.forEach(g => { const q = lerp(a, b, v); g.children[0].setAttribute('transform', `translate(0 ${-23 * q}) scale(1 ${1 - q})`); g.children[1].setAttribute('transform', `translate(0 ${23 * q}) scale(1 ${1 - q})`); g.children[2].setAttribute('opacity', 1 - q); })); };
        const sign = [1, -1, 1];
        gs.forEach((g, i) => {
            let last, tot, from, tk;
            const ang = p => Math.atan2(p.y - P[i][1] - (i === 1 ? y : 0), p.x - P[i][0]) / RAD;
            k.drag(g, {
                when: () => !busy, start: p => { last = ang(p); tot = 0; from = [...n]; tk = 0; },
                move: p => {
                    const a = ang(p); tot += mod(a - last + 180, 360) - 180; last = a;
                    const d = tot / st[i], m = Math.round(d);
                    range(3, j => { if (j === i) n[j] = from[j] + d; else if (s.on) n[j] = from[j] + d * sign[i] * sign[j]; });
                    if (m !== tk) { tk = m; k.sfx('tick'); }
                    keep(); draw();
                },
                end: () => { keep(); shutters(); }
            });
        });
        k.tap(k.$('#lev'), async () => {
            if (busy) return;
            busy = true; k.sfx('slide');
            const a = [y, arm], f = [...n], gap = v => v - Math.round(v), e = [gap(n[0] + n[1]), gap(n[1] + n[2])];
            const move = (b, ms, u0, u1) => k.tween(ms, v => { const q = lerp(u0, u1, v); y = lerp(a[0], b[0], q); arm = lerp(a[1], b[1], q); draw(); });
            if (!s.on && e.some(v => Math.abs(v) > .25)) {      // dent contre dent : la roue centrale est repoussée
                await move([0, -32], 200, 0, .72); k.sfx('drop'); k.say('Les dents se cognent.'); await move([0, -32], 220, .72, 0);
            } else {
                s.on = !s.on; shutters();
                if (s.on) k.tween(300, v => { n[0] = f[0] - e[0] * v; n[2] = f[2] - e[1] * v; });      // les dents se calent dans les creux
                await move(s.on ? [0, -32] : [away, 32], 300, 0, 1);
                if (s.on) { n[0] = f[0] - e[0]; n[2] = f[2] - e[1]; draw(); }
                keep(); shutters(); k.sfx('drop');
            }
            busy = false; k.save(true);
        });
        draw(); shutters();
        return {
            read: () => ok() ? k.code : '',
            wrong: () => { const f = [...n]; return k.tween(500, (_, q) => { range(3, i => { n[i] = f[i] + sign[i] * .35 * Math.sin(q * 25) * (1 - q); }); draw(); }, t => t).then(() => { range(3, i => { n[i] = f[i]; }); draw(); }); },
            right: async () => { const f = [...n]; k.burst(200, 200, '#ffd98a', 26, 170); await k.tween(1000, v => { range(3, i => { n[i] = f[i] + sign[i] * 12 * v; }); draw(); }); }
        };
    },

    /* ─── Cinéma à fentes ─── */
    cinema(k) {
        const s = k.s, F = [84, 56, 232, 264], P = 16, SL = 4, R = seeded(8);
        k.bg(`<rect width="400" height="440" fill="#5a1420"/>${range(14, i => `<rect x="${i * 30 - 6}" width="30" height="440" fill="url(#cur)"/>`).join('')}<defs><linearGradient id="cur"><stop offset="0" stop-color="#2b070d"/><stop offset=".45" stop-color="#8e2434"/><stop offset="1" stop-color="#2b070d"/></linearGradient></defs>
            <rect y="352" width="400" height="88" fill="#1d0d10"/><rect y="352" width="400" height="4" fill="#7d4a3a"/>${VIG}<g filter="url(#sh)"><rect x="66" y="38" width="268" height="300" rx="6" fill="url(#brass)"/></g><rect x="78" y="50" width="244" height="276" fill="#2a1a10"/>`);
        const cy = F[1] + F[3] / 2, cx = F[0] + F[2] / 2;
        k.add(`<defs>${range(4, i => `<pattern id="q${i}" x="${F[0] + i * SL}" y="0" width="${P}" height="20" patternUnits="userSpaceOnUse"><rect width="${SL}" height="20" fill="#fff"/></pattern><mask id="m${i}" maskUnits="userSpaceOnUse" x="0" y="0" width="400" height="440"><rect x="${F[0]}" y="${F[1]}" width="${F[2]}" height="${F[3]}" fill="url(#q${i})"/></mask>`).join('')}
            <pattern id="bars" x="0" y="0" width="${P}" height="20" patternUnits="userSpaceOnUse"><rect x="${SL}" width="${P - SL}" height="20" fill="#120b0a"/></pattern><clipPath id="fr"><rect x="${F[0]}" y="${F[1]}" width="${F[2]}" height="${F[3]}"/></clipPath></defs>
            <rect x="${F[0]}" y="${F[1]}" width="${F[2]}" height="${F[3]}" fill="#fff4d6"/><g clip-path="url(#fr)">${range(4, i => `<g mask="url(#m${i})">${digit(k.code[i], cx, cy + 12, 186, 'stroke="#120b0a" stroke-width="22"')}${range(3, j => `<circle cx="${F[0] + 20 + R() * 190}" cy="${F[1] + 52 + R() * 200}" r="${5 + R() * 6}" fill="#120b0a"/>`).join('')}${range(i + 1, j => `<path d="M${F[0] + (3 + j * 2) * P + i * SL + SL / 2} ${F[1] + 8}v18" stroke="#120b0a" stroke-width="${P}"/>`).join('')}</g>`).join('')}</g>`);
        const fw = F[2] + P * 2, fh = F[3] + 34;
        k.add(`<g id="film"><rect x="-26" y="-22" width="${fw + 52}" height="${fh + 10}" rx="5" fill="#0007" transform="translate(3 7)"/><path d="M-24-20h${fw + 48}v${fh + 8}h-${fw + 48}zM0 0v${F[3]}h${fw}V0z" fill="#241716" fill-rule="evenodd"/><rect width="${fw}" height="${F[3]}" fill="url(#bars)"/>
            <g fill="#f0dfb8">${range(12, i => `<rect x="${-17}" y="${-12 + i * 25}" width="10" height="14" rx="2"/><rect x="${fw + 7}" y="${-12 + i * 25}" width="10" height="14" rx="2"/>`).join('')}</g><path d="M-24-20h${fw + 48}v${fh + 8}h-${fw + 48}z" fill="url(#gloss)" opacity=".1"/></g>
            <g><rect x="74" y="386" width="252" height="14" rx="7" fill="#070303" stroke="#5a3a2a"/><g stroke="#ffd9a0" stroke-width="2">${range(17, i => `<path d="M${98 + i * 12.75} 380v-${i % 4 ? 5 : 9}"/>`).join('')}</g>
            <g id="wheel"><rect x="-32" y="-28" width="64" height="58" fill="#0000"/><g filter="url(#shS)"><rect x="-22" y="-21" width="44" height="42" rx="10" fill="url(#brass)"/></g><g stroke="#7a4f12" stroke-width="2.500" id="rid"></g></g></g>`);
        const film = k.$('#film'), HX = F[0] - P, HY = F[1];
        // le film glisse librement : la molette ajoute jusqu'à un pas complet de la trame (quatre fentes)
        const fx = () => s.x + s.w * SL, WX = v => 98 + v * 51;
        const draw = () => { film.setAttribute('transform', `translate(${fx().toFixed(2)} ${s.y})`); k.$('#wheel').setAttribute('transform', `translate(${WX(s.w)} 393)`); k.$('#rid').innerHTML = range(7, i => { const x = mod(i * 6 + s.w * 22, 42) - 21; return Math.abs(x) < 18 ? `<path d="M${x.toFixed(1)}-15v30"/>` : ''; }).join(''); };
        let o;
        k.drag(film, {
            start: () => { o = [s.x, s.y]; k.sfx('pick'); },
            move: (p, d) => { s.x = Math.round(clamp(o[0] + d.x, -120, 320)); s.y = Math.round(clamp(o[1] + d.y, -40, 330)); draw(); },
            end: () => k.sfx('drop')
        });
        let w0, tk;
        k.drag(k.$('#wheel'), {
            start: () => { w0 = s.w; tk = Math.round(s.w * 8); },
            move: (p, d) => { s.w = Math.round(clamp(w0 + d.x / 51, 0, 4) * 100) / 100; const q = Math.round(s.w * 8); if (q !== tk) { tk = q; k.sfx('tick'); } draw(); }
        });
        draw();
        return {
            read: () => { const q = mod((fx() - HX) / SL, 4), i = Math.round(q); return Math.abs(fx() - HX) < 20 && Math.abs(s.y - HY) < 30 && Math.abs(q - i) < .2 ? k.code[i % 4] : ''; },
            wrong: async () => { const y = s.y; await k.tween(480, (_, u) => film.setAttribute('transform', `translate(${fx()} ${y - 14 * Math.abs(Math.sin(u * 12)) * (1 - u)})`), t => t); draw(); },
            right: async () => { const f = [s.x, s.y, s.w]; [s.x, s.y] = [HX, HY]; for (const i of [0, 1, 2, 3]) { s.w = i; draw(); k.sfx('tick'); await k.wait(230); } [s.x, s.y, s.w] = f; k.burst(cx, cy, '#ffd9a0'); }
        };
    }
};
