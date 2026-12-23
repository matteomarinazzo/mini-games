import { DIGIT, digit, seg7, SEGS, txt, clamp, lerp, range, starPath, seeded, wood, speck, VIG, noise, RAD } from '../core/kit.js';

export default {
    /* ─── Les deux clés ─── */
    cles(k) {
        const s = k.s;
        k.bg(`${wood('woodD', 'H', .6)}
        <g opacity=".5" stroke="#0008" stroke-width="2" fill="none"><path d="M0 146H400M0 300H400"/></g>
        <g fill="#0005"><path d="M30 24h12v52a18 18 0 1 1-12 0zM70 20h7v66l6 10v24H64V96l6-10z"/><path d="M330 22a20 20 0 0 1 36 0l-10 8v70a8 8 0 0 1-16 0V30z"/></g>
        <circle cx="12" cy="146" r="3" fill="#0009"/><circle cx="388" cy="300" r="3" fill="#0009"/><rect width="400" height="440" fill="url(#lamp)"/>${VIG}`);
        const cx = [48, 118, 188], edge = 'H162V-10H144V0H92V10H74V0H10';
        const cut = (i, w, c, x = '') => digit(k.code[i], cx[i], 0, 86, `stroke="${c}" stroke-width="${w}" ${x}`);
        const holes = `<g transform="translate(1.6 2)">${range(3, i => cut(i, 19, '#ffffff70')).join('')}</g>${range(3, i => cut(i, 18, '#0c0603')).join('')}
            <g class="lit" opacity="0">${range(3, i => cut(i, 15, '#ffb733', 'filter="url(#glow)"') + cut(i, 9, '#fff3c4')).join('')}</g>`;
        const key = (id, mat, up, art) => `<g id="${id}"><g filter="url(#sh)">${art}</g><g clip-path="url(#c${id})">${holes}</g></g>`;
        k.add(`<defs><clipPath id="ckA"><rect x="0" y="-90" width="240" height="90"/></clipPath><clipPath id="ckB"><rect x="0" y="0" width="240" height="90"/></clipPath></defs>`);
        k.add(key('kB', 'steel', 0, `<path d="M10 72H226V0${edge}Z" fill="url(#steel)"/><path d="M14 68V4H72M94 4h48M164 4h58" stroke="#fff9" fill="none"/>
            <rect x="0" y="72" width="262" height="22" rx="8" fill="url(#steel)"/><rect x="232" y="67" width="10" height="32" rx="3" fill="url(#steelD)"/>
            <path fill-rule="evenodd" fill="url(#steel)" d="M276 46a37 37 0 1 1 0 74 37 37 0 0 1 0-74zm3 19a18 18 0 1 0 0 36 18 18 0 0 0 0-36z"/>
            <path d="M246 83a33 33 0 0 1 60-18" stroke="#fffb" stroke-width="2" fill="none"/>`));
        k.add(key('kA', 'brass', 1, `<path d="M10 -72H226V0${edge}Z" fill="url(#brass)"/><path d="M14 -4V-68H222" stroke="#fff9" fill="none"/>
            <rect x="-26" y="-94" width="262" height="22" rx="8" fill="url(#brass)"/><rect x="-6" y="-99" width="10" height="32" rx="3" fill="#8a5a16"/>
            <path fill-rule="evenodd" fill="url(#brass)" d="M-34 -122c20 0 34 16 34 38s-14 38-34 38-34-16-34-38 14-38 34-38zm0 18c-10 0-17 9-17 20s7 20 17 20 17-9 17-20-7-20-17-20z"/>
            <path d="M-62 -90a29 31 0 0 1 48 -20" stroke="#fffb" stroke-width="2" fill="none"/>`));
        const A = k.$('#kA'), B = k.$('#kB'), lit = k.$$('.lit');
        const draw = () => { A.setAttribute('transform', `translate(${s.a})`); B.setAttribute('transform', `translate(${s.b})`); };
        const bind = (n, me, x0, x1, y0, y1) => {
            let o;
            k.drag(n, {
                start: () => { o = [...s[me]]; k.sfx('pick'); },
                move: (p, d) => { s[me] = [Math.round(clamp(o[0] + d.x, x0, x1)), Math.round(clamp(o[1] + d.y, y0, y1))]; draw(); },
                end: () => k.sfx('drop')
            });
        };
        bind(A, 'a', 70, 172, 126, 330); bind(B, 'b', 0, 96, 126, 336);
        draw();
        return {
            read: () => Math.hypot(s.a[0] - s.b[0], s.a[1] - s.b[1]) < 6 ? k.code : '',
            wrong: () => Promise.all([k.shake(A, 6), k.shake(B, -6)]),
            right: async () => {
                const a = [...s.a], b = [...s.b];
                lit.forEach(l => { l.style.transition = 'opacity .45s'; l.setAttribute('opacity', 1); }); k.burst(a[0] + 118, a[1], '#ffc552');
                await k.tween(700, v => { A.setAttribute('transform', `translate(${a[0]} ${a[1]}) rotate(${-8 * v} 118 0)`); B.setAttribute('transform', `translate(${b[0]} ${b[1]}) rotate(${-8 * v} 118 0)`); });
            }
        };
    },

    /* ─── Page arrachée ─── */
    page(k) {
        const s = k.s, R = seeded(3);
        k.bg(`<rect width="400" height="440" fill="#23463a"/>${speck(.5)}<g transform="rotate(-14 60 80)"><rect x="-60" y="-30" width="170" height="120" rx="4" fill="#c9b48a"/><rect x="-60" y="-30" width="170" height="120" rx="4" fill="#0002"/></g>
        <circle cx="366" cy="52" r="42" fill="#0004"/><circle cx="362" cy="46" r="40" fill="#efe8dc"/><circle cx="362" cy="46" r="31" fill="#3b2113"/><ellipse cx="354" cy="38" rx="14" ry="7" fill="#fff2"/>${VIG}`);
        const ink = [['6', 86, 0], ['2', 143, 1], ['8', 200, 0], ['1', 256, 1], ['5', 312, 0]];
        const tilt = [-5, 4, -2, 6, -4], y0 = 226;
        const marks = (c, w) => ink.map(([n, x, x0], i) => `<g transform="rotate(${tilt[i]} ${x} ${y0})">${digit(n, x, y0, 84, `stroke="${c}" stroke-width="${w}"`)}${x0 ? `<path d="M${x - 27} ${y0 + 30}L${x + 25} ${y0 - 32}M${x - 25} ${y0 - 22}L${x + 28} ${y0 + 22}M${x - 28} ${y0 + 6}L${x + 26} ${y0 - 6}" stroke="${c}" stroke-width="${w * .62}" fill="none" stroke-linecap="round"/>` : ''}</g>`).join('')
            + `<g stroke="${c}" stroke-width="${w * .42}" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M74 122q-14-8-16 8t18 6M88 120q-12 12 2 18 14-4 6-18-4-4-8 0M118 104q-12-2-10 34M100 122h16M138 104q-12-2-10 34M120 122h16M142 130h14q-2-12-10-10-12 10 2 18 6 0 8-4M168 138v-18q6-4 12 0M190 108v1M190 128v1"/><path d="M62 306q60 12 130 0t150 2M250 344q14-22 28 0t28-4 22 6"/></g>`;
        const pad = 'M44 66H356V386a10 10 0 0 1-10 10H54a10 10 0 0 1-10-10z';
        k.add(`<g><defs><mask id="rub" maskUnits="userSpaceOnUse" x="0" y="0" width="400" height="440"><path id="trace" fill="none" stroke="#fff" stroke-width="30" stroke-linecap="round" stroke-linejoin="round"/></mask>
            <pattern id="hatch" width="7" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><rect width="7" height="9" fill="#4c4d55"/><rect width="2.2" height="9" fill="#65666f"/><rect x="4" width="1" height="6" fill="#3c3d45"/></pattern><clipPath id="padc"><path d="${pad}"/></clipPath></defs>
            <path d="${pad}" transform="translate(5 8)" fill="#0006"/><path d="${pad}" transform="translate(0 5)" fill="#cfc6b0"/><path id="pad" d="${pad}" fill="#f3ecdb"/>
            <g clip-path="url(#padc)"><g stroke="#b9cbd8" opacity=".55">${range(10, i => `<path d="M44 ${112 + i * 30}H356"/>`).join('')}</g><path d="M66 66V396" stroke="#e08a80" opacity=".5"/>
            <g transform="translate(.6 .8)" opacity=".1">${marks('#fff', 7)}</g>
            <g mask="url(#rub)"><rect x="40" y="60" width="320" height="340" fill="url(#hatch)" opacity=".93"/>${marks('#efe7d4', 8.5)}</g></g>
            <path d="M44 66V46a6 6 0 0 1 6-6H350a6 6 0 0 1 6 6V66z" fill="#1c1d22"/><path d="M50 78${range(22, i => `l7 ${(R() * 7 - 1.5).toFixed(1)} 7 ${(-R() * 5).toFixed(1)}`).join('')}V64H50z" fill="#f3ecdb"/><path d="M50 66H350" stroke="#0004" stroke-width="3"/>
            <g fill="#c8ced6" stroke="#6e7782">${range(13, i => `<rect x="${58 + i * 23}" y="28" width="7" height="30" rx="3.500"/>`).join('')}</g></g>`);
        k.add(`<g id="pen"><g transform="rotate(38)"><path d="M0 0L-9 -26H9z" fill="#ecc795"/><path d="M0 0L-3.200 -9H3.200z" fill="#33343a"/><path d="M-9 -26h18v-104h-18z" fill="#d9483b"/><path d="M-9 -26h6v-104h-6z" fill="#f07a63"/><path d="M4 -26h5v-104H4z" fill="#a52d24"/><path d="M-9 -130h18v-12h-18z" fill="url(#steel)"/><path d="M-9 -142h18v-8a9 9 0 0 0-18 0z" fill="#e9a0a8"/></g></g>`);
        k.$('#pen').style.pointerEvents = 'none';
        const pen = k.$('#pen'), trace = k.$('#trace'), pts = s.pts;
        const park = [318, 372];
        const draw = () => { let d = '', up = 1; for (let i = 0; i < pts.length; i += 2) { if (pts[i] < 0) { up = 1; continue; } d += (up ? 'M' : 'L') + pts[i] + ' ' + pts[i + 1] + (up ? 'h.1' : ''); up = 0; } trace.setAttribute('d', d || 'M-99-99'); };
        const put = p => pen.setAttribute('transform', `translate(${p.x} ${p.y})`);
        const cells = new Set(); const cell = (x, y) => (x >> 3) + '_' + (y >> 3);
        for (let i = 0; i < pts.length; i += 2) if (pts[i] >= 0) cells.add(cell(pts[i], pts[i + 1]));
        let last, snd = 0;
        const mark = p => {
            const x = Math.round(clamp(p.x, 40, 360)), y = Math.round(clamp(p.y, 60, 400));
            if (last && Math.hypot(x - last[0], y - last[1]) < 6) return;
            const c = cell(x, y), fresh = !cells.has(c);
            if (!fresh && last && pts.length > 1600) return;
            cells.add(c); pts.push(x, y); last = [x, y]; draw();
            const t = performance.now(); if (t - snd > 70) { snd = t; noise(.07, .05, 2600 + R() * 1500, 1.2); }
        };
        k.drag(k.$('#pad').parentNode, { start: p => { last = null; if (pts.length && pts.at(-2) >= 0) pts.push(-1, -1); put(p); mark(p); }, move: p => { put(p); mark(p); }, end: () => { put({ x: park[0], y: park[1] }); } });
        put({ x: park[0], y: park[1] }); draw();
        const seen = x => { let n = 0, t = 0; for (let a = -20; a <= 20; a += 10) for (let b = -36; b <= 36; b += 12) { t++; for (let i = 0; i < pts.length; i += 2) if (pts[i] >= 0 && Math.hypot(pts[i] - x - a, pts[i + 1] - y0 - b) < 15) { n++; break; } } return n / t > .7; };
        return {
            read: () => ink.every(([, x]) => seen(x)) ? ink.filter(i => !i[2]).map(i => i[0]).join('') : '',
            wrong: () => { noise(.05, .2, 3000, 4); const g = k.add(`<path d="M320 372l8-14-3-10 9-12" stroke="#222" stroke-width="3" fill="none"/>`); return k.shake(pen, 9).then(() => g.remove()); },
            right: async () => {
                const g = k.add(`<g fill="none" stroke="#e2483b" stroke-width="6" stroke-linecap="round">${ink.filter(i => !i[2]).map(([, x]) => `<ellipse cx="${x}" cy="${y0}" rx="33" ry="54" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1"/>`).join('')}</g>`);
                await k.tween(800, v => [...g.children].forEach((e, i) => e.setAttribute('stroke-dashoffset', 1 - clamp(v * 3 - i, 0, 1))));
            }
        };
    },

    /* ─── La pesée ─── */
    pesee(k) {
        const s = k.s, KG = { fromage: 6, poire: 3, melon: 9, w1: 1, w2: 2, w4: 4 }, ids = Object.keys(KG);
        k.bg(`<rect width="400" height="440" fill="#2d6a68"/><g fill="#36787554" stroke="#1d4a4a" stroke-width="2">${range(48, i => `<rect x="${(i % 8) * 50}" y="${(i >> 3) * 50}" width="50" height="50" rx="3" fill="${(i * 7) % 5 ? '#34736f' : '#3f827c'}"/>`).join('')}</g>
        <rect y="318" width="400" height="122" fill="url(#woodM)"/><rect y="318" width="400" height="122" filter="url(#grainH)" opacity=".4"/><rect y="318" width="400" height="7" fill="#e0b47c"/><rect y="325" width="400" height="10" fill="#0003"/>${VIG}
        <g filter="url(#sh)"><path d="M170 318h60l-10-22h-40z" fill="url(#brass)"/><path d="M194 300V96h12v204z" fill="url(#brass)"/><circle cx="200" cy="92" r="13" fill="url(#brass)"/><path d="M176 132a34 34 0 0 1 48 0l-7 8a24 24 0 0 0-34 0z" fill="#fbf3dd"/><path d="M200 121v9M186 124l3 8M214 124l-3 8" stroke="#5b4320" stroke-width="2"/></g>`);
        const art = {
            fromage: `<path d="M-24 14V-2L10-20q14 4 14 18v16z" fill="#f6c445"/><path d="M-24-2L10-20q14 4 14 18z" fill="#ffe08a"/><g fill="#d79a22"><circle cx="-10" cy="7" r="4"/><circle cx="6" cy="4" r="5"/><circle cx="17" cy="9" r="2.500"/><ellipse cx="6" cy="-10" rx="4" ry="2"/></g>`,
            poire: `<path d="M0-17c7 0 9 7 11 13 3 7 6 9 6 15 0 8-8 12-17 12S-17 19-17 11c0-6 3-8 6-15 2-6 4-13 11-13z" fill="#a9c94a"/><path d="M-4-12c-6 6-4 11-8 18" stroke="#e4f2a0" stroke-width="4" stroke-linecap="round" fill="none"/><path d="M0-17q0-7 4-10" stroke="#6b4a26" stroke-width="3" fill="none"/><path d="M3-23q8-6 13 0-7 5-13 0z" fill="#5c8a34"/>`,
            melon: `<ellipse cx="0" cy="0" rx="27" ry="22" fill="#4f9a4c"/><g fill="none" stroke="#2c6b34" stroke-width="4"><path d="M-14-19q-12 19 0 38M0-22V22M14-19q12 19 0 38"/></g><ellipse cx="-10" cy="-10" rx="9" ry="5" fill="#fff5" transform="rotate(-30 -10 -10)"/><path d="M0-22q2-6 8-6" stroke="#6b4a26" stroke-width="3" fill="none"/>`
        };
        for (const [id, n, z] of [['w1', 1, .78], ['w2', 2, .92], ['w4', 4, 1.08]]) art[id] = `<g transform="scale(${z})"><path d="M-15 18h30l-3-28h-24z" fill="url(#brass)"/><rect x="-6" y="-16" width="12" height="7" fill="#96651a"/><circle cy="-19" r="6.500" fill="url(#brass)"/><path d="M-11-7l-2 22" stroke="#fff8" stroke-width="2"/></g>${txt(1, 11, n, 17, '#4b2d08', 'font-weight="800"')}`;
        const home = { fromage: [46, 366], poire: [110, 366], melon: [176, 366], w1: [250, 370], w2: [302, 369], w4: [356, 366] };
        k.add(`<g>${['fromage', 'poire', 'melon'].map(i => `<g transform="translate(${home[i][0]} 414)"><path d="M-22-12h44v24h-44z" fill="#22292c" stroke="#c99a5c" stroke-width="3"/>${txt(0, 6, '?', 17, '#f5f2e6', 'font-weight="700"')}</g>`).join('')}<path d="M213 350v70" stroke="#0003" stroke-width="2"/>${txt(302, 418, 'poids en kg', 12, '#ffe3b8', 'font-weight="600"')}</g>
            <g id="needle"><path d="M198 92h4l-1 42h-2z" fill="#c23a2c"/></g><g id="beam" filter="url(#shS)"><path d="M84 88q58 6 116-8 58 14 116 8l2 7q-60 10-118 0-58 10-118 0z" fill="url(#brass)"/><circle cx="86" cy="92" r="5" fill="#96651a"/><circle cx="314" cy="92" r="5" fill="#96651a"/></g>
            <g id="PL"></g><g id="PR"></g><g id="items"></g>`);
        const pan = `<path d="M0 0L-60 128M0 0L60 128" stroke="#e6c98f" stroke-width="2" fill="none"/><path d="M-68 128h136q-8 24-44 24h-48q-36 0-44-24z" fill="url(#brass)"/><path d="M-68 128h136" stroke="#fff3c8" stroke-width="3"/>`;
        k.$('#PL').innerHTML = k.$('#PR').innerHTML = pan;
        const box = k.$('#items'), node = {}, pos = {};
        ids.forEach(i => { node[i] = k.add(`<g><ellipse cy="22" rx="24" ry="5" fill="#0003"/><circle r="30" fill="#0000"/>${art[i]}</g>`, box); });
        let tilt = 0, held = null, hp = null, dirty = true;
        const sum = v => ids.reduce((a, i) => a + (s.at[i] === v ? KG[i] : 0), 0);
        const even = () => sum(1) > 0 && sum(1) === sum(2);
        const spot = i => {
            const v = s.at[i];
            if (!v) return home[i];
            const on = ids.filter(j => s.at[j] === v && j !== held), n = on.indexOf(i), row = n / 3 | 0, inRow = Math.min(3, on.length - row * 3), c = ends[v];
            return [c[0] + (n % 3 - (inRow - 1) / 2) * 42, c[1] + 108 - row * 36];
        };
        const ends = { 1: [86, 92], 2: [314, 92] };
        k.loop(() => {
            const want = clamp((sum(2) - sum(1)) * 2.6, -13, 13);
            if (Math.abs(want - tilt) > .02) { tilt = lerp(tilt, want, .12); dirty = true; }
            if (!dirty) return;
            let moving = Math.abs(want - tilt) > .02;
            const a = tilt * RAD, dx = 114 * Math.cos(a), dy = 114 * Math.sin(a);
            ends[1] = [200 - dx, 92 - dy]; ends[2] = [200 + dx, 92 + dy];
            k.$('#beam').setAttribute('transform', `rotate(${tilt} 200 92)`); k.$('#needle').setAttribute('transform', `rotate(${tilt} 200 92)`);
            k.$('#PL').setAttribute('transform', `translate(${ends[1]})`); k.$('#PR').setAttribute('transform', `translate(${ends[2]})`);
            for (const i of ids) {
                const t = held === i ? hp : spot(i), p = pos[i] ??= [...t], f = held === i ? 1 : .3;
                p[0] = lerp(p[0], t[0], f); p[1] = lerp(p[1], t[1], f);
                if (Math.hypot(p[0] - t[0], p[1] - t[1]) > .1) moving = true;
                node[i].setAttribute('transform', `translate(${p[0].toFixed(1)} ${p[1].toFixed(1)})${held === i ? ' scale(1.12)' : ''}`);
            }
            dirty = moving || held;
        });
        for (const i of ids) {
            let o;
            k.drag(node[i], {
                start: p => { o = [...pos[i]]; held = i; hp = [...o]; box.append(node[i]); dirty = true; k.sfx('pick'); },
                move: (p, d) => { hp = [clamp(o[0] + d.x, 20, 380), clamp(o[1] + d.y, 20, 420)]; dirty = true; },
                end: (p, tap) => {
                    if (tap && s.at[i]) s.at[i] = 0;
                    else s.at[i] = hp[1] > 312 ? 0 : hp[0] < 200 ? 1 : 2;
                    held = null; dirty = true; k.sfx('drop');
                }
            });
        }
        return {
            read: () => ['fromage', 'poire', 'melon'].map(i => KG[i]).join(''), balanced: even,
            wrong: () => { tilt += 12; dirty = true; return k.wait(500); },
            right: async () => { k.burst(200, 92, '#ffe08a'); await k.wait(750); }
        };
    },

    /* ─── Tête en bas ─── */
    calculatrice(k) {
        const s = k.s;
        k.bg(`<rect width="400" height="440" fill="#c9776a"/><g opacity=".5">${range(9, i => range(9, j => `<path d="M${i * 50} ${j * 50}h25v25h-25zM${i * 50 + 25} ${j * 50 + 25}h25v25h-25z" fill="#b8604f"/>`).join('')).join('')}</g>${speck(.35)}${VIG}`);
        const photo = (x, y, r, art, cap) => `<g transform="translate(${x} ${y}) rotate(${r})" filter="url(#sh)"><rect x="-52" y="-60" width="104" height="126" rx="3" fill="#fbf8f0"/><svg x="-44" y="-52" width="88" height="84" viewBox="0 0 88 84">${art}</svg>${cap}</g><path d="M${x - 16} ${y - 68}l34 4-1 14-34-4z" fill="#f5e3a088"/>`;
        k.add(`<g>${photo(330, 112, 5, `<rect width="88" height="84" fill="#f4c983"/><rect y="56" width="88" height="28" fill="#c58b4d"/><ellipse cx="44" cy="68" rx="30" ry="5" fill="#0003"/><path d="M12 36h64q0 30-22 32H34Q12 66 12 36z" fill="#3f7fb5"/><path d="M12 36h64q0 5-1 9H13q-1-4-1-9z" fill="#5fa0d4"/><ellipse cx="44" cy="36" rx="32" ry="7" fill="#e8f3fb"/><ellipse cx="44" cy="37" rx="27" ry="5" fill="#d9a34c"/><path d="M34 26q-5-6 0-11t0-10M46 26q-5-6 0-11t0-10" stroke="#fff9" stroke-width="2.500" fill="none"/>`, txt(0, 56, '708', 21, '#27303d', 'font-weight="700" letter-spacing="2"'))}
        ${photo(326, 296, -6, `<rect width="88" height="84" fill="#8ed3ee"/><circle cx="70" cy="16" r="8" fill="#fff2a8"/><rect y="50" width="88" height="34" fill="#2c86b8"/><path d="M0 58q11-5 22 0t22 0 22 0 22 0M0 72q11-5 22 0t22 0 22 0 22 0" stroke="#7cc3e4" fill="none" stroke-width="2"/><path d="M14 60q10-16 30-16t32 16q-30 10-62 0z" fill="#f2d28c"/><path d="M42 48q4-16-2-30" stroke="#8a5a30" stroke-width="5" fill="none"/><g fill="#3f9a4d"><path d="M40 18q-14-10-24 4 14-4 24-4zM40 18q-8-14-22-12 12 4 22 12zM40 18q12-14 26-6-14 0-26 6zM40 18q16-4 22 12-10-10-22-12z"/></g>`, txt(0, 56, '? ? ?', 21, '#c23a3a', 'font-weight="700"'))}</g>`);
        k.add(`<g id="calc"><g filter="url(#sh)"><rect x="-108" y="-172" width="216" height="344" rx="24" fill="#2f3542"/><rect x="-108" y="-172" width="216" height="344" rx="24" fill="url(#gloss)" opacity=".35"/></g><rect x="-108" y="-172" width="216" height="344" rx="24" fill="none" stroke="#596273" stroke-width="2"/>
            <rect x="-92" y="-152" width="184" height="92" rx="12" fill="#151920"/><rect x="-84" y="-144" width="168" height="76" rx="6" fill="#b9c9a0"/><rect x="-84" y="-144" width="168" height="10" fill="#0002"/><g id="lcd"></g><g id="keys"></g></g>`);
        const calc = k.$('#calc'), lcd = k.$('#lcd'), C = [124, 214];
        const show = (v, col = '#1c241a') => { lcd.innerHTML = range(4, i => seg7(SEGS[+v[i - (4 - v.length)]] && i >= 4 - v.length ? SEGS[+v[i - (4 - v.length)]] : '', -74 + i * 39, -130, 30, 54, col, '#a9ba92')).join(''); };
        const place = a => calc.setAttribute('transform', `translate(${C}) rotate(${a})`);
        const pad = ['7', '8', '9', '4', '5', '6', '1', '2', '3', 'C', '0', '↻'];
        k.$('#keys').innerHTML = pad.map((c, i) => `<g class="ck" data-c="${c}" transform="translate(${-62 + (i % 3) * 62} ${-30 + (i / 3 | 0) * 52})"><rect x="-27" y="-20" width="54" height="44" rx="11" fill="#12151b"/><rect class="cap" x="-27" y="-22" width="54" height="41" rx="11" fill="${c === 'C' ? '#d9534a' : c === '↻' ? '#e9a13b' : '#e8ebf0'}"/>${c === '↻' ? '<path d="M8-9A11 11 0 1 0 11 1M9-15v8H1" fill="none" stroke="#3a2205" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round" transform="translate(0 -1)"/>' : txt(0, 7, c, 22, c === 'C' ? '#fff' : '#272d38', 'font-weight="700"')}</g>`).join('');
        let busy = false;
        const flip = async () => { if (busy) return; busy = true; const a = s.rot; s.rot = a ? 0 : 180; k.sfx('slide'); k.save(true); const to = a + 180; await k.tween(520, v => place(lerp(a, to, v))); place(s.rot); k.sfx('drop'); busy = false; };
        k.$$('.ck').forEach(n => k.tap(n, () => {
            const c = n.dataset.c, cap = n.querySelector('.cap');
            k.tween(130, v => cap.setAttribute('y', -22 + 3 * Math.sin(v * Math.PI)));
            if (c === '↻') return flip();
            if (c === 'C') s.v = ''; else if (s.v.length < 4) s.v += c; else return k.shake(lcd, 3, 200);
            k.sfx('key'); show(s.v);
        }));
        // la calculatrice se retourne aussi en la faisant pivoter à la main
        let a0, r0, r1;
        k.drag(calc, {
            start: p => { a0 = Math.atan2(p.y - C[1], p.x - C[0]); r0 = r1 = s.rot; },
            move: p => { if (busy) return; let d = (Math.atan2(p.y - C[1], p.x - C[0]) - a0) / RAD; d = ((d + 540) % 360) - 180; r1 = r0 + d; place(r1); },
            end: (p, tap) => { if (tap || busy) return place(s.rot); const to = Math.round(r1 / 180) * 180; s.rot = ((to % 360) + 360) % 360; busy = true; k.tween(260, v => place(lerp(r1, to, v))).then(() => { place(s.rot); busy = false; k.sfx('drop'); }); }
        });
        show(s.v); place(s.rot);
        const LET = { 0: 'O', 1: 'I', 3: 'E', 5: 'S', 7: 'L', 8: 'B' };
        return {
            read: () => s.rot === 180 && [...s.v].reverse().map(c => LET[c]).join('') === 'ILE' ? s.v : '',
            word: () => s.rot === 180 ? [...s.v].reverse().map(c => LET[c] || '?').join('') : '',
            wrong: async () => { lcd.innerHTML = seg7('afged', -35, -130, 30, 54, '#7c1d14', '#a9ba92') + `<path d="M8-96h22M42-96h22" stroke="#7c1d14" stroke-width="7"/>`; await k.shake(calc, 6); show(s.v); },
            right: async () => { for (const c of ['#2f7d3a', '#1c241a', '#2f7d3a']) { show(k.code, c); await k.wait(180); } k.burst(326, 290, '#8ed3ee'); await k.wait(400); }
        };
    },

    /* ─── Goutte d'eau ─── */
    microscope(k) {
        const s = k.s, R = seeded(11), C = [200, 184], RR = 158;
        k.bg(`<rect width="400" height="440" fill="#0d2a2d"/><path d="M0 0h400v440H0z" fill="url(#lamp)" opacity=".35"/>${VIG}
            <g filter="url(#sh)"><circle cx="200" cy="184" r="178" fill="#1a2226"/><circle cx="200" cy="184" r="178" fill="none" stroke="url(#steel)" stroke-width="5"/><circle cx="200" cy="184" r="166" fill="none" stroke="#0b0f11" stroke-width="9"/></g>`);
        const shapes = [i => `<circle r="7.500" fill="#ffd3e2" stroke="#e0457f" stroke-width="4"/>`, i => `<rect x="-5" y="-9.500" width="10" height="19" rx="5" fill="#4fd08a" stroke="#1d7f4c" stroke-width="2"/><circle cy="-3" r="1.800" fill="#1d7f4c"/>`, i => `<path d="${starPath(0, 0, 11, .42)}" fill="#6db2ff" stroke="#2a62c9" stroke-width="2" stroke-linejoin="round"/>`];
        const col = [[k.code[0], -118, -84, 16], [k.code[1], 34, 116, 84], [k.code[2], 122, -92, 50]];
        k.add(`<defs><clipPath id="eye"><circle cx="200" cy="184" r="158"/></clipPath><radialGradient id="med" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#f4fff0"/><stop offset=".7" stop-color="#cfeeda"/><stop offset="1" stop-color="#8dc7b4"/></radialGradient>
            ${range(3, i => `<filter id="bl${i}" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="0"/></filter>`).join('')}</defs>`);
        k.add(`<g id="view" clip-path="url(#eye)"><rect x="40" y="24" width="320" height="320" fill="url(#med)"/><g id="slide"><g id="float"></g>${col.map((c, i) => `<g class="col" filter="url(#bl${i})"></g>`).join('')}</g><circle cx="200" cy="184" r="158" fill="none" stroke="#0006" stroke-width="16"/><path d="M84 116a138 138 0 0 1 92-66" stroke="#fff8" stroke-width="9" stroke-linecap="round" fill="none"/><path d="M200 24v14M200 330v14M40 184h14M346 184h14" stroke="#1238" stroke-width="2"/></g>`);
        const gs = k.$$('.col'), blur = range(3, i => k.$(`#bl${i} feGaussianBlur`));
        col.forEach(([n, cx, cy], i) => {
            const p = k.add(`<path d="${DIGIT[n]}" fill="none"/>`, gs[i]), L = p.getTotalLength(), m = Math.round(L / 17), h = 1.34; let out = '';
            for (let j = 0; j <= m; j++) { const q = p.getPointAtLength(L * j / m); out += `<g transform="translate(${(200 + cx + (q.x - 30) * h).toFixed(1)} ${(184 + cy + (q.y - 50) * h).toFixed(1)}) rotate(${(R() * 60 - 30).toFixed(0)})">${shapes[i](j)}</g>`; }
            gs[i].innerHTML = out;
        });
        const blobs = range(16, i => ({ x: R() * 640 - 320, y: R() * 640 - 320, r: 9 + R() * 26, d: R() * 100, c: ['#7fc7a0', '#9ad0b8', '#c9dc8a', '#b7d6e6'][i % 4], p: R() * 6 }));
        k.$('#float').innerHTML = blobs.map(b => `<g><ellipse rx="${b.r}" ry="${b.r * .72}" fill="${b.c}" stroke="#4e8f78" stroke-width="1.500"/><circle cx="${b.r * .25}" r="${b.r * .28}" fill="#4e8f7866"/></g>`).join('');
        const fl = [...k.$('#float').children];
        k.add(`<g><g filter="url(#shS)" transform="translate(200 366)"><rect x="-82" y="-17" width="164" height="32" rx="4" fill="#f4efdf"/><g transform="translate(-50 -1) scale(.95)">${shapes[0]()}</g><path d="M-30-1h14l-4-4m4 4l-4 4M20-1h14l-4-4m4 4l-4 4" stroke="#33413f" stroke-width="2" fill="none"/><g transform="translate(2 -1) scale(.95)">${shapes[1]()}</g><g transform="translate(54 -1) scale(.95)">${shapes[2]()}</g></g>
            <rect x="46" y="400" width="308" height="14" rx="7" fill="#060a0b"/><g stroke="#4c6a6a" stroke-width="2">${range(21, i => `<path d="M${60 + i * 14} 396v-${i % 5 ? 4 : 8}"/>`).join('')}</g>
            <g id="knob"><rect x="-34" y="-30" width="68" height="60" fill="#0000"/><rect x="-24" y="-20" width="48" height="40" rx="9" fill="url(#steel)" filter="url(#shS)"/><g stroke="#6c7884" stroke-width="2.500">${range(7, i => `<path d="M${-15 + i * 5}-14V14"/>`).join('')}</g></g></g>`);
        const place = () => k.$('#slide').setAttribute('transform', `translate(${s.x} ${s.y})`);
        const focus = () => {
            k.$('#knob').setAttribute('transform', `translate(${60 + s.f * 2.8} 407)`);
            col.forEach((c, i) => { const d = Math.abs(s.f - c[3]), o = clamp(1.25 - d / 22, 0, 1); gs[i].style.display = o > .02 ? '' : 'none'; gs[i].setAttribute('opacity', o.toFixed(2)); blur[i].setAttribute('stdDeviation', (Math.round(d < 4 ? 0 : (d - 4) * .75 * 2) / 2)); });
        };
        k.loop(t => blobs.forEach((b, i) => { const d = Math.abs(s.f - b.d); fl[i].setAttribute('opacity', clamp(.5 - d / 70, .04, .5).toFixed(2)); fl[i].setAttribute('transform', `translate(${(200 + b.x + Math.sin(t * .5 + b.p) * 9).toFixed(1)} ${(184 + b.y + Math.cos(t * .4 + b.p) * 9).toFixed(1)}) rotate(${(t * 6 + b.p * 60).toFixed(0)}) scale(${(1 + d / 90).toFixed(2)})`); }), 30);
        let o;
        k.drag(k.$('#view'), { start: () => { o = [s.x, s.y]; }, move: (p, d) => { s.x = Math.round(clamp(o[0] + d.x, -150, 150)); s.y = Math.round(clamp(o[1] + d.y, -150, 150)); place(); } });
        let f0, tk = 0;
        k.drag(k.$('#knob'), { start: () => { f0 = s.f; }, move: (p, d) => { s.f = Math.round(clamp(f0 + d.x / 2.8, 0, 100)); const q = s.f / 4 | 0; if (q !== tk) { tk = q; k.sfx('tick'); } focus(); } });
        place(); focus();
        return {
            read: () => col.map(c => c[0]).join(''),
            sharp: () => col.findIndex(c => Math.abs(s.f - c[3]) <= 4 && Math.hypot(c[1] + s.x, c[2] + s.y) < 105),
            wrong: async () => { const g = k.add(`<circle cx="200" cy="184" r="158" fill="#7a2d1c" opacity="0"/>`); await k.tween(500, (_, u) => g.setAttribute('opacity', .55 * Math.sin(u * Math.PI)), t => t); g.remove(); },
            right: async () => { k.burst(C[0], C[1], '#6fe3c4', 26, 150); const g = k.add(`<circle cx="200" cy="184" r="158" fill="#d9fff0" opacity="0"/>`); await k.tween(700, (_, u) => g.setAttribute('opacity', .8 * Math.sin(u * Math.PI)), t => t); }
        };
    }
};
