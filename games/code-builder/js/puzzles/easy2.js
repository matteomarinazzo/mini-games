import { digit, txt, clamp, lerp, range, starPath, seeded, wood, speck, VIG, tone } from '../core/kit.js';

export default {
    /* ─── Chronologie ─── */
    chrono(k) {
        const s = k.s, P = [[104, 110], [296, 110], [104, 318], [296, 318]];
        k.bg(`<rect width="400" height="440" fill="#b98d5e"/>${speck(.75)}<rect width="400" height="440" fill="none" stroke="#6e4526" stroke-width="20"/><rect x="10" y="10" width="380" height="420" fill="none" stroke="#0004" stroke-width="3"/>${VIG}
            <path d="M104 26H296M296 26Q392 180 104 236T104 236M104 236H296" stroke="#c23a3a" stroke-width="2.500" fill="none" opacity=".75"/>`);
        const sky = [['#ffb26b', '#e0607a'], ['#6a5aa8', '#2c2f6b'], ['#141a45', '#0b1030'], ['#3f5fa8', '#e8a0a0']], H = [56, 40, 24, 9], moon = [[-56, -8], [-44, -30], [-30, -34], [-14, -24]];
        const apple = [
            '<path d="M0-12c10-7 19 0 17 12S8 20 0 17c-8 3-15-5-17-17S-10-19 0-12z"/>',
            '<path d="M0-12c6-4 11-3 14 0-7 3-8 11 0 16-3 9-8 15-14 13-8 3-15-5-17-17S-10-19 0-12z"/>',
            '<path d="M0-12c6-4 11-3 14 0-7 3-8 11 0 16-3 9-8 15-14 13-6 2-12-2-15-10 7-4 7-12 0-17 3-4 9-6 15-2z"/>',
            '<path d="M-9-13q9 5 18 0-6 15 0 29-9-4-18 0 6-14 0-29z" fill="#f6e8c4"/>'];
        const view = t => `<svg x="-72" y="-68" width="144" height="116" viewBox="-72 -60 144 116"><defs><linearGradient id="sk${t}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[t][0]}"/><stop offset="1" stop-color="${sky[t][1]}"/></linearGradient></defs>
            <rect x="-72" y="-60" width="144" height="116" fill="#5b4668"/><path d="M-72-60h144v20h-144z" fill="#0002"/><rect x="-66" y="-52" width="66" height="66" fill="#e6d2ae"/><rect x="-61" y="-47" width="56" height="56" fill="url(#sk${t})"/><circle cx="${moon[t][0]}" cy="${moon[t][1]}" r="7" fill="#fff6cf"/><path d="M-33-47V9M-61-19H-5" stroke="#e6d2ae" stroke-width="3.500"/>
            <path d="M-72 28H72V56H-72z" fill="#8a5a34"/><path d="M-72 28H72v4H-72z" fill="#b98050"/>
            <g transform="translate(26 34)"><ellipse cy="1" rx="${20 + t * 2}" ry="5" fill="#d9a441"/><ellipse cy="-1" rx="${11 + t * 2}" ry="3" fill="#fff4d8"/><path d="M-8 0V-${H[t]}h16V0z" fill="#fff4d8"/><path d="M3 0V-${H[t]}h5V0z" fill="#dcc79a"/><path d="M0-${H[t]}v-5" stroke="#333" stroke-width="2"/><circle cy="-${H[t] + 12}" r="17" fill="#ffd97a" opacity=".3"/><path d="M0-${H[t] + 3}c-7-7-4-13 0-20 5 7 7 13 0 20z" fill="#ffb02e"/></g>
            <g transform="translate(-26 26)"><ellipse cy="18" rx="17" ry="4" fill="#0003"/><g fill="#d8412f">${apple[t]}</g><path d="M0-12q0-8 5-10" stroke="#5b3a1c" stroke-width="2.500" fill="none"/></g></svg>`;
        k.add(`<g>${P.map(([x, y], i) => `<rect x="${x - 82}" y="${y - 78}" width="164" height="170" rx="4" fill="#0002" stroke="#6e4526" stroke-width="2" stroke-dasharray="6 6"/>`).join('')}</g><g id="ph"></g><g pointer-events="none">${P.map(([x, y], i) => `<g transform="translate(${x - 68} ${y - 70})"><circle r="16" fill="#c23a3a" stroke="#fff" stroke-width="2"/>${txt(0, 6, i + 1, 16, '#fff', 'font-weight="800"')}</g>`).join('')}</g>`);
        const box = k.$('#ph'), tilt = [-2, 2.500, 1.500, -2.500];
        const ph = range(4, t => k.add(`<g><g filter="url(#shS)"><rect x="-80" y="-76" width="160" height="166" rx="3" fill="#fbf7ec"/></g>${view(t)}${digit(k.code[t], 0, 69, 27, 'stroke="#2a2430" stroke-width="13"')}</g>`, box));
        const pos = ph.map((_, t) => [...P[s.o.indexOf(t)]]);
        const put = (t, z = 1) => ph[t].setAttribute('transform', `translate(${pos[t]}) rotate(${tilt[t]}) scale(${z})`);
        const fly = t => { const a = [...pos[t]], b = P[s.o.indexOf(t)]; return k.tween(240, v => { pos[t] = [lerp(a[0], b[0], v), lerp(a[1], b[1], v)]; put(t); }); };
        const ok = () => s.o.every((t, i) => t === i);
        ph.forEach((n, t) => {
            put(t); let o;
            k.drag(n, {
                start: () => { o = [...pos[t]]; box.append(n); k.sfx('pick'); },
                move: (p, d) => { pos[t] = [clamp(o[0] + d.x, 50, 350), clamp(o[1] + d.y, 60, 390)]; put(t, 1.05); },
                end: () => {
                    const i = s.o.indexOf(t), j = P.reduce((a, q, x) => Math.hypot(q[0] - pos[t][0], q[1] - pos[t][1]) < Math.hypot(P[a][0] - pos[t][0], P[a][1] - pos[t][1]) ? x : a, 0);
                    if (i !== j) { const other = s.o[j]; s.o[i] = other; s.o[j] = t; fly(other); }
                    k.sfx('drop'); fly(t);
                }
            });
        });
        return {
            read: () => ok() ? s.o.map(t => k.code[t]).join('') : '',
            wrong: () => Promise.all(ph.map((n, i) => k.shake(n, i % 2 ? 5 : -5))),
            right: async () => { for (const t of s.o) { tone(520 + t * 130, .14, 'triangle', .09); await k.tween(170, v => put(t, 1 + .1 * Math.sin(v * Math.PI))); } k.burst(200, 214, '#ffbf8a'); await k.wait(350); }
        };
    },

    /* ─── Trois encres ─── */
    encres(k) {
        const s = k.s, C = [200, 172], R = seeded(31), INK = ['#12d2ff', '#ff2fe0', '#ffe21f'], GEL = ['#ff2a1c', '#19d043', '#1f16ff'], NAME = ['#ff5a4d', '#35d95c', '#4d6bff'];
        k.bg(`<rect width="400" height="440" fill="#59697c"/>${speck(.5)}${VIG}`);
        const blot = c => range(9, () => `<circle cx="${C[0] - 118 + R() * 236}" cy="${C[1] - 128 + R() * 256}" r="${2.500 + R() * 8}" fill="${c}"/>`).join('');
        const pos = [[176, 174], [218, 186], [198, 158]];
        k.add(`<g id="lay" style="isolation:isolate"><rect width="400" height="440" fill="#65768a"/><g filter="url(#sh)"><rect x="66" y="28" width="268" height="290" rx="3" fill="#fffdf4"/></g>
            ${INK.map((c, i) => `<g style="mix-blend-mode:multiply">${digit(k.code[i], ...pos[i], 200, `stroke="${c}" stroke-width="15"`)}${blot(c)}</g>`).join('')}
            <g stroke="#26303a" stroke-width="1.500" fill="none">${[[78, 40], [322, 40], [78, 306], [322, 306]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5"/><path d="M${x - 9} ${y}h18M${x} ${y - 9}v18"/>`).join('')}</g>
            ${GEL.map((c, i) => `<rect class="gel" x="-98" y="-136" width="196" height="272" rx="10" fill="${c}" style="mix-blend-mode:multiply"/>`).join('')}</g>
            ${GEL.map((c, i) => `<g class="fr"><rect x="-98" y="-136" width="196" height="272" rx="10" fill="${c}" fill-opacity=".04" stroke="#1c222a" stroke-width="9"/><rect x="-98" y="-136" width="196" height="272" rx="10" fill="none" stroke="#ffffff4d" stroke-width="1.500"/><g transform="translate(0 -136)"><rect x="-44" y="-16" width="88" height="32" rx="9" fill="#1c222a"/>${range(i + 1, j => `<circle cx="${(j - i / 2) * 20}" r="6.500" fill="${NAME[i]}" stroke="#fff" stroke-width="1.500"/>`).join('')}</g></g>`).join('')}`);
        const gel = k.$$('.gel'), fr = k.$$('.fr'), put = i => [gel[i], fr[i]].forEach(n => n.setAttribute('transform', `translate(${s.g[i]})`));
        const on = i => Math.hypot(s.g[i][0] - C[0], s.g[i][1] - C[1] - 6) < 24, clear = i => Math.abs(s.g[i][0] - C[0]) > 190 || s.g[i][1] - C[1] > 150;
        fr.forEach((n, i) => {
            put(i); let o;
            k.drag(n, {
                start: () => { o = [...s.g[i]]; n.parentNode.append(n); k.sfx('pick'); },
                move: (p, d) => { s.g[i] = [Math.round(clamp(o[0] + d.x, 20, 380)), Math.round(clamp(o[1] + d.y, 60, 420))]; put(i); },
                end: () => k.sfx('drop')
            });
        });
        return {
            read: () => { const i = [0, 1, 2].find(on); return i === undefined || [0, 1, 2].some(j => j !== i && !clear(j)) ? '' : k.code[i]; },
            wrong: async () => { const g = k.add(`<g fill="#14181d" opacity="0">${range(7, i => `<path d="M${40 + i * 52} -10q14 ${120 + R() * 200} 0 ${150 + R() * 200}-14-${R() * 60} 0-${150 + R() * 150}z"/>`).join('')}</g>`); await k.tween(560, (_, u) => g.setAttribute('opacity', .8 * Math.sin(u * Math.PI)), t => t); g.remove(); },
            right: async () => { INK.forEach((c, i) => k.burst(130 + i * 70, 170, c, 14, 110)); await k.wait(850); }
        };
    },

    /* ─── Mikado ─── */
    mikado(k) {
        const s = k.s;
        // de bas en haut : [x1, y1, x2, y2, couleur, chiffre] ; chaque baguette passe sous la suivante
        const ST = [[36, 76, 364, 104, 0, 2], [84, 34, 116, 330, 1, 5], [36, 292, 356, 256, 2, 9], [322, 40, 276, 332, 0, 8], [40, 186, 368, 172, 1, 1], [206, 28, 180, 334, 2, 6], [50, 116, 344, 322, 0, 4], [58, 322, 338, 58, 2, 7]];
        const COL = [['#e2432f', '#ff8d73', '#8e1f12'], ['#2f7fd1', '#86c0f5', '#174a82'], ['#e8b23a', '#ffe39a', '#93681a']];
        k.bg(`${wood('woodL', 'V', .55)}<rect width="400" height="440" fill="#7a3a20" opacity=".25"/><g filter="url(#sh)"><rect x="14" y="346" width="372" height="82" rx="10" fill="#4a2414"/></g><rect x="22" y="354" width="356" height="66" rx="6" fill="#2c140a"/>${VIG}`);
        k.add(`<g>${range(8, i => `<rect x="${31 + i * 43}" y="362" width="38" height="50" rx="5" fill="#0003" stroke="#7a4a30"/>`).join('')}</g><g id="st"></g>`);
        const box = k.$('#st'), art = ([, , , , c], L) => `<rect x="${-L / 2}" y="-16" width="${L}" height="32" fill="#0000"/><rect x="${-L / 2 + 2}" y="-2" width="${L}" height="10" rx="4" fill="#0006"/><path d="M${-L / 2 - 12} 0L${-L / 2}-5.500H${L / 2}L${L / 2 + 12} 0 ${L / 2} 5.500H${-L / 2}z" fill="#f0d3a0"/><path d="M${-L / 2} -5.500H${L / 2}V-2H${-L / 2}z" fill="#fff" opacity=".45"/>${range(c === 0 ? 5 : c === 1 ? 3 : 2, j => { const n = c === 0 ? 5 : c === 1 ? 3 : 2, x = (j - (n - 1) / 2) * L / (n + .4), w = c === 0 ? 22 : c === 1 ? 34 : 52; return `<rect x="${x - w / 2}" y="-5.500" width="${w}" height="11" fill="${COL[c][0]}"/><rect x="${x - w / 2}" y="-5.500" width="${w}" height="3.500" fill="${COL[c][1]}"/>`; }).join('')}`;
        const nodes = ST.map((q, i) => { const L = Math.hypot(q[2] - q[0], q[3] - q[1]); return k.add(`<g>${art(q, L)}</g>`, box); });
        const home = i => { const [a, b, c, d] = ST[i]; return [(a + c) / 2, (b + d) / 2, Math.atan2(d - b, c - a) * 180 / Math.PI]; };
        const put = (i, x, y, r, z = 1) => nodes[i].setAttribute('transform', `translate(${x} ${y}) rotate(${r}) scale(${z})`);
        const chip = (i, j) => k.add(`<g transform="translate(${50 + j * 43} 387)"><rect x="-17" y="-23" width="34" height="46" rx="6" fill="${COL[ST[i][4]][0]}"/><rect x="-17" y="-23" width="34" height="10" rx="5" fill="${COL[ST[i][4]][1]}"/><circle r="13" cy="4" fill="#fff6e0"/>${digit(ST[i][5], 0, 4, 18, 'stroke="#2c140a" stroke-width="15"')}</g>`);
        const cross = (p, q) => { const [a, b, c, d] = p, [e, f, g, h] = q, D = (c - a) * (h - f) - (d - b) * (g - e); if (!D) return false; const t = ((e - a) * (h - f) - (f - b) * (g - e)) / D, u = ((e - a) * (d - b) - (f - b) * (c - a)) / D; return t > 0 && t < 1 && u > 0 && u < 1; };
        const over = i => ST.some((q, j) => j > i && !s.out.includes(j) && cross(ST[i], q));
        ST.forEach((_, i) => { if (s.out.includes(i)) nodes[i].style.display = 'none'; else put(i, ...home(i)); });
        s.out.forEach(chip);
        nodes.forEach((n, i) => k.tap(n, async () => {
            if (s.out.includes(i)) return;
            if (over(i)) { k.sfx('tick'); return k.shake(n, 3, 260); }
            const [x, y, r] = home(i), j = s.out.length; s.out.push(i); k.save(true); box.append(n); k.sfx('slide');
            await k.tween(420, v => { put(i, lerp(x, 50 + j * 43, v), lerp(y, 387, v) - Math.sin(v * Math.PI) * 50, r + 90 * v, 1 - .86 * v); });
            n.style.display = 'none'; chip(i, j); k.sfx('drop');
        }));
        return {
            read: () => ST.every((q, z) => q[4] || s.out.includes(z)) ? s.out.filter(i => !ST[i][4]).map(i => ST[i][5]).join('') : '', top: () => ST.map((_, i) => i).filter(i => !s.out.includes(i) && !over(i)), home,
            wrong: () => Promise.all(nodes.map((n, i) => k.shake(n, i % 2 ? 4 : -4, 460))),
            right: async () => { k.burst(200, 386, '#ff8d73', 26, 170); await k.wait(850); }
        };
    },

    /* ─── Constellations ─── */
    constellations(k) {
        const s = k.s, R = seeded(9), SH = { 7: [[0, 0], [1, 0], [.34, 1]], 4: [[.76, 1.04], [.76, 0], [0, .66], [1.05, .66]], 2: [[.02, .24], [.5, 0], [.98, .27], [0, 1], [1, 1]] }, RAD = [13, 10, 7.600, 5.500, 3.800], TINT = ['#ffd98a', '#9fd8ff', '#ffb0c8'];
        const org = [[28, 90], [156, 212], [284, 88]], pts = [...k.code].map((d, g) => SH[d].map(([x, y]) => [org[g][0] + x * 88, org[g][1] + y * 134]));
        k.bg(`<defs><radialGradient id="neb"><stop offset="0" stop-color="#7a5bd6" stop-opacity=".55"/><stop offset="1" stop-color="#7a5bd6" stop-opacity="0"/></radialGradient></defs><rect width="400" height="440" fill="#0a1033"/><ellipse cx="120" cy="300" rx="230" ry="110" fill="url(#neb)" transform="rotate(-24 120 300)"/><ellipse cx="320" cy="120" rx="170" ry="90" fill="url(#neb)" opacity=".7"/>${range(110, () => `<circle cx="${(R() * 400).toFixed(0)}" cy="${(R() * 400).toFixed(0)}" r="${(.4 + R() * 1).toFixed(1)}" fill="#fff" opacity="${(.25 + R() * .5).toFixed(2)}"/>`).join('')}
            <path d="M0 440V404q60-30 120-8t120-14 160 6V440z" fill="#04061a"/><path d="M300 392v-30h44v30M322 362v-14M308 348a14 14 0 0 1 28 0z" fill="#04061a" stroke="#1c2456"/>`);
        k.add(`<g id="ln" fill="none" stroke-linecap="round" stroke-linejoin="round">${pts.map((_, g) => `<path stroke="${TINT[g]}" stroke-width="9" opacity=".22"/><path stroke="${TINT[g]}" stroke-width="3"/>`).join('')}</g><path id="live" stroke="#fff" stroke-width="2.500" stroke-dasharray="5 6" fill="none" stroke-linecap="round"/><g id="ss">${pts.map((q, g) => q.map(([x, y], i) => `<g class="s" data-g="${g}" data-i="${i}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><circle r="25" fill="#0000"/><circle r="${RAD[i] * 2.100}" fill="${TINT[g]}" opacity=".2"/><path d="${starPath(0, 0, RAD[i] * 1.700, .28, 4)}" fill="${TINT[g]}"/><circle r="${RAD[i] * .72}" fill="#fff"/></g>`).join('')).join('')}</g>`);
        const ln = [...k.$('#ln').children], live = k.$('#live');
        // s.l[g] = traits posés, chacun noté [petit indice, grand indice] ; tout trait est accepté, juste ou non
        const link = (g, a, b) => { const [x, y] = a < b ? [a, b] : [b, a], n = s.l[g].findIndex(q => q[0] === x && q[1] === y); n < 0 ? s.l[g].push([x, y]) : s.l[g].splice(n, 1); k.save(); k.sfx('tick'); draw(); };
        const draw = () => pts.forEach((q, g) => { const d = s.l[g].map(([a, b]) => `M${q[a].map(v => v.toFixed(1))}L${q[b].map(v => v.toFixed(1))}`).join(''); ln[g * 2].setAttribute('d', d); ln[g * 2 + 1].setAttribute('d', d); });
        k.$$('.s').forEach(n => {
            const g = +n.dataset.g, i = +n.dataset.i; let from;
            const at = (p, r) => pts[g].findIndex((q, j) => j !== from && Math.hypot(p.x - q[0], p.y - q[1]) < r);
            k.drag(n, {
                start: () => { from = i; k.sfx('pick'); },
                move: p => { const j = at(p, 14); if (j >= 0) { link(g, from, j); from = j; } live.setAttribute('d', `M${pts[g][from]}L${p.x} ${p.y}`); },
                end: (p, tap) => {
                    live.setAttribute('d', '');
                    if (tap) { s.l[g] = s.l[g].filter(q => !q.includes(i)); return draw(); }
                    const j = at(p, 26), [x, y] = pts[g][from]; if (j >= 0 && Math.hypot(p.x - x, p.y - y) > 26) link(g, from, j);
                }
            });
        });
        const st = k.$$('.s');
        k.loop(t => st.forEach((n, i) => n.children[1].setAttribute('opacity', (.16 + .1 * Math.sin(t * 2 + i * 1.700)).toFixed(2))), 20);
        draw();
        return {
            read: () => pts.every((q, g) => s.l[g].length === q.length - 1 && s.l[g].every(([a, b]) => b - a === 1)) ? k.code : '', pts,
            wrong: async () => { const g = k.add('<g opacity="0" fill="#aab3d6"><ellipse cx="120" cy="170" rx="120" ry="46"/><ellipse cx="210" cy="140" rx="110" ry="52"/><ellipse cx="290" cy="180" rx="120" ry="44"/></g>'); await k.tween(620, (_, u) => { g.setAttribute('opacity', .75 * Math.sin(u * Math.PI)); g.setAttribute('transform', `translate(${-60 + 120 * u} 0)`); }, t => t); g.remove(); },
            right: async () => { pts.forEach((q, g) => k.burst(q[0][0] + 30, q[0][1] + 60, TINT[g], 16, 110)); const m = k.add('<path d="M0 0l-70-26 62 34z" fill="#fff"/>'); await k.tween(800, v => { m.setAttribute('transform', `translate(${-20 + 480 * v} ${20 + 170 * v})`); m.setAttribute('opacity', 1 - v * .6); }); m.remove(); }
        };
    },

    /* ─── Onde jumelle ─── */
    onde(k) {
        const s = k.s, goal = [...k.code].map(Number), Y = [312, 356, 400], X = v => 122 + v * 21, NAME = ['Hauteur', 'Rythme', 'Départ'];
        const wave = ([a, f, p], t = 0) => { let d = ''; for (let i = 0; i <= 150; i++) { const x = i / 150; d += (i ? 'L' : 'M') + (38 + x * 324).toFixed(1) + ' ' + (142 - (13 + a * 8.500) * Math.sin(2 * Math.PI * ((.8 + f * .33) * x + p / 10) + t)).toFixed(1); } return d; };
        k.bg(`<rect width="400" height="440" fill="#2f555c"/><rect width="400" height="440" fill="url(#gloss)" opacity=".2"/>${VIG}<g filter="url(#sh)"><rect x="18" y="18" width="364" height="252" rx="22" fill="#dfe5e6"/></g><rect x="30" y="30" width="340" height="226" rx="14" fill="#04181b"/><g stroke="#125059" stroke-width="1">${range(11, i => `<path d="M${38 + i * 32.400} 34V252"/>`).join('')}${range(7, i => `<path d="M34 ${40 + i * 34}H366"/>`).join('')}</g><path d="M34 142H366" stroke="#1d7683" stroke-width="2"/>
            <rect x="18" y="286" width="364" height="140" rx="18" fill="#dfe5e6"/><rect x="18" y="286" width="364" height="140" rx="18" fill="url(#gloss)" opacity=".5"/>`);
        k.add(`<path d="${wave(goal)}" fill="none" stroke="#ffae5c" stroke-width="7" opacity=".9" stroke-linejoin="round"/><path id="me" fill="none" stroke="#6dffb0" stroke-width="3" stroke-linejoin="round" filter="url(#glow)"/>
            ${NAME.map((n, i) => `<text x="34" y="${Y[i] + 5}" font-size="14" font-weight="700" fill="#24393d">${n}</text><rect x="${X(0) - 6}" y="${Y[i] - 4}" width="${X(9) - X(0) + 12}" height="8" rx="4" fill="#8fa3a6"/>${range(10, v => `<path d="M${X(v)} ${Y[i] + 8}v5" stroke="#5a7074" stroke-width="2"/>`).join('')}<rect x="338" y="${Y[i] - 17}" width="34" height="34" rx="8" fill="#04181b"/><g class="num"></g><g class="kn"><rect x="-26" y="-22" width="52" height="44" fill="#0000"/><g filter="url(#shS)"><rect x="-11" y="-17" width="22" height="34" rx="7" fill="#ff7a3d"/></g><path d="M0-10V10" stroke="#fff" stroke-width="3" stroke-linecap="round"/></g>`).join('')}`);
        const me = k.$('#me'), kn = k.$$('.kn'), num = k.$$('.num'), v = [...s.v], ok = () => s.v.every((q, i) => q === goal[i]);
        const draw = () => { me.setAttribute('d', wave(v)); kn.forEach((n, i) => { n.setAttribute('transform', `translate(${X(v[i])} ${Y[i]})`); num[i].innerHTML = digit(Math.round(v[i]), 355, Y[i], 21, 'stroke="#6dffb0" stroke-width="14"'); }); };
        kn.forEach((n, i) => {
            let o;
            k.drag(n, {
                start: () => { o = v[i]; k.sfx('pick'); },
                move: (p, d) => { v[i] = clamp(o + d.x / 21, 0, 9); const r = Math.round(v[i]); if (r !== s.v[i]) { s.v[i] = r; k.sfx('tick'); } draw(); },
                end: () => { const a = v[i], b = s.v[i]; k.tween(120, u => { v[i] = lerp(a, b, u); draw(); }); }
            });
        });
        draw();
        return {
            read: () => ok() ? s.v.join('') : '',
            wrong: async () => { await k.tween(520, (_, u) => me.setAttribute('d', wave([v[0] + 3 * Math.sin(u * 40) * (1 - u), v[1], v[2]], u * 20)), t => t); draw(); },
            right: async () => { [392, 494, 587, 784].forEach((f, i) => tone(f, .5, 'sine', .06, f, i * .06)); await k.tween(900, (_, u) => me.setAttribute('d', wave(goal, 0).replace(/^/, '')) || me.setAttribute('stroke-width', 3 + 6 * Math.sin(u * Math.PI)), t => t); k.burst(200, 142, '#6dffb0', 22, 160); await k.wait(300); }
        };
    }
};
