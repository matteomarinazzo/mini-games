import { digit, seg7, SEGS, segValue, txt, clamp, lerp, mod, range, polar, starPath, seeded, speck, VIG, tone, hold, noise, RAD } from '../core/kit.js';

export default {
    /* ─── L'heure du reflet ─── */
    reflet(k) {
        const s = k.s, goal = k.level.photo;
        k.bg(`<rect width="400" height="440" fill="#24335c"/>${range(10, i => `<rect x="${i * 40}" width="20" height="300" fill="#2b3c6b"/>`).join('')}<g fill="#3a4e85">${range(30, i => `<path d="${starPath((i % 10) * 40 + 30, (i / 10 | 0) * 100 + 40 + (i % 2) * 40, 6, .3, 4)}"/>`).join('')}</g>
            <rect y="292" width="400" height="8" fill="#7b5a3c"/><rect y="300" width="400" height="140" fill="#4a3324"/><rect y="300" width="400" height="140" filter="url(#grainH)" opacity=".45"/>${VIG}`);
        // cadran sans chiffres ; un trou de remontoir décentré trahit le sens du reflet
        const face = r => `<circle r="${r}" fill="#fbf4e2"/><circle r="${r}" fill="none" stroke="#0002" stroke-width="${r * .08}"/>${range(60, i => { const q = i % 15 === 0 ? .16 : i % 5 === 0 ? .11 : .04, [a, b] = polar(0, 0, r * .9, i * 6), [c, d] = polar(0, 0, r * (.9 - q), i * 6); return `<path d="M${a.toFixed(1)} ${b.toFixed(1)}L${c.toFixed(1)} ${d.toFixed(1)}" stroke="#2a2438" stroke-width="${i % 15 === 0 ? r * .06 : i % 5 === 0 ? r * .035 : r * .015}"/>`; }).join('')}<circle cx="${r * .36}" cy="${r * .36}" r="${r * .07}" fill="#2a2438"/><circle cx="${r * .36}" cy="${r * .36}" r="${r * .1}" fill="none" stroke="#c99a3c" stroke-width="${r * .03}"/>`;
        const hands = r => `<g class="hh"><path d="M${-r * .05} ${r * .12}L${-r * .035} ${-r * .46}L0 ${-r * .56}L${r * .035} ${-r * .46}L${r * .05} ${r * .12}z" fill="#1d1930"/></g><g class="mh"><path d="M${-r * .035} ${r * .16}L${-r * .02} ${-r * .74}L0 ${-r * .83}L${r * .02} ${-r * .74}L${r * .035} ${r * .16}z" fill="#1d1930"/></g><circle r="${r * .075}" fill="#c99a3c" stroke="#1d1930" stroke-width="${r * .02}"/>`;
        const pose = (g, t) => { g.querySelector('.hh').setAttribute('transform', `rotate(${t * .5})`); g.querySelector('.mh').setAttribute('transform', `rotate(${t * 6})`); };
        const frame = (w, h) => `<rect x="${-w / 2 - 11}" y="${-h / 2 - 11}" width="${w + 22}" height="${h + 22}" rx="18" fill="url(#brass)"/><path d="M0 ${-h / 2 - 25}q-22 2-30 16h60q-8-14-30-16z" fill="url(#brass)"/><circle cy="${-h / 2 - 14}" r="5" fill="#c8372d"/><rect x="${-w / 2 - 4}" y="${-h / 2 - 4}" width="${w + 8}" height="${h + 8}" rx="12" fill="#7a5014"/>`;
        const glass = (w, h, r, id) => `<svg x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" viewBox="${-w / 2} ${-h / 2} ${w} ${h}"><rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" fill="#7f97c4"/><path d="M${-w / 2} ${h * .28}H${w / 2}V${h / 2}H${-w / 2}z" fill="#5b4a58"/><g id="${id}" transform="scale(-1 1)"><circle r="${r + 8}" fill="#8a4b2a"/><circle r="${r + 8}" fill="none" stroke="#b56a3f" stroke-width="3"/>${face(r)}${hands(r)}</g><path d="M${-w * .5} ${-h * .1}L${-w * .1} ${-h * .5}h${w * .16}L${-w * .5} ${h * .12}z" fill="#fff" opacity=".22"/></svg>`;
        k.add(`<g transform="translate(110 134)"><g filter="url(#sh)"><path d="M-54 78L0 112 54 78z" fill="#6e3a20"/><circle r="96" fill="#8a4b2a"/><circle r="96" fill="none" stroke="#b56a3f" stroke-width="4"/><circle r="85" fill="#5c2f19"/></g><g id="clk"><circle r="96" fill="#0000"/>${face(80)}${hands(80)}</g><path d="M-60-38a70 70 0 0 1 60-34" stroke="#fff" stroke-width="7" stroke-linecap="round" fill="none" opacity=".5" pointer-events="none"/></g>
            <g transform="translate(300 142)" filter="url(#sh)">${frame(142, 172)}</g><g transform="translate(300 142)">${glass(142, 172, 54, 'ref')}</g>
            <g id="photo" transform="translate(200 358) rotate(-4)"><g filter="url(#sh)"><rect x="-102" y="-66" width="204" height="138" rx="3" fill="#f7f3e8"/></g><svg x="-94" y="-58" width="188" height="104" viewBox="-94 -58 188 104"><rect x="-94" y="-58" width="188" height="104" fill="#3a4672"/>${range(6, i => `<rect x="${-94 + i * 34}" y="-58" width="17" height="104" fill="#425081"/>`).join('')}
                <g transform="translate(-54 -6)"><rect x="-30" y="-38" width="60" height="72" fill="#e8d6b8"/><rect x="-25" y="-33" width="50" height="62" fill="#ffb76b"/><rect x="-25" y="-33" width="50" height="26" fill="#ff8f6b"/><circle cy="13" r="13" fill="#fff0a8"/><path d="M-25 13h50v16h-50z" fill="#6a4a63"/><path d="M0-33v62M-25-4h50" stroke="#e8d6b8" stroke-width="4"/></g>
                <g transform="translate(38 0) scale(.49)">${frame(142, 172)}${glass(142, 172, 54, 'pic')}</g><rect x="-94" y="-58" width="188" height="104" fill="#ffcf8a" opacity=".12"/></svg>
                <text y="64" font-size="12" text-anchor="middle" fill="#3b3550" font-style="italic" font-weight="600">au lever du jour</text><path d="M-14-74l30 2-1 14-30-2z" fill="#f0e2a8" opacity=".75"/></g>`);
        const clk = k.$('#clk'), ref = k.$('#ref');
        pose(k.$('#pic'), goal);
        let t = s.t;
        const draw = () => { pose(clk, t); pose(ref, t); };
        let last, hour, tk;
        const ang = p => Math.atan2(p.x - 110, 134 - p.y) / RAD;
        k.drag(clk, {
            start: p => { last = ang(p); tk = Math.round(t / 5); const near = a => Math.abs(mod(ang(p) - a + 180, 360) - 180); hour = Math.hypot(p.x - 110, p.y - 134) < 52 && near(t * .5) < near(t * 6); },
            move: p => { const a = ang(p), d = mod(a - last + 180, 360) - 180; last = a; t += hour ? d * 2 : d / 6; const q = Math.round(t / 5); if (q !== tk) { tk = q; k.sfx('tick'); } s.t = mod(Math.round(t), 720); draw(); }
        });
        draw();
        return {
            read: () => Math.abs(mod(t - goal + 360, 720) - 360) < 2 ? String(goal / 60 | 0).padStart(2, '0') + String(goal % 60).padStart(2, '0') : '',
            wrong: async () => { tone(160, .5, 'triangle', .14, 150); const f = t; await k.tween(520, (_, u) => { t = f + Math.sin(u * 30) * 4 * (1 - u); pose(clk, t); pose(ref, t); }, v => v); t = f; draw(); },
            right: async () => { [0, .22].forEach(a => tone(784, .6, 'triangle', .1, 780, a)); k.burst(110, 134, '#ffe08a'); await k.wait(850); }
        };
    },

    /* ─── Le temple du soleil ─── */
    soleil(k) {
        const s = k.s, B = [[84, 214], [208, 198], [316, 218]], HT = [1, .62, 1.3], c = k.code;
        const vec = (x, y) => [(200 - x) * .42, 24 + (y - 30) * .95], tip = i => { const [a, b] = vec(s.x, s.y); return [B[i][0] + HT[i] * a, B[i][1] + HT[i] * b]; };
        const ST = [[113, 293, c[0]], [226, 247, c[1]], [354, 321, c[2]], [48, 265, 4], [295, 293, 8], [65, 330, 1], [313, 358, 3], [167, 254, 9], [240, 327, 6], [165, 330, 0], [139, 370, 2], [226, 398, 8], [344, 250, 4]];
        k.bg(`<defs><linearGradient id="sd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d99a56"/><stop offset="1" stop-color="#b06a35"/></linearGradient></defs>
            <rect y="150" width="400" height="290" fill="url(#sd)"/><rect y="150" width="400" height="290" filter="url(#speck)" opacity=".32"/><g stroke="#8a4f26" stroke-opacity=".45" stroke-width="1.500" fill="none">${range(9, i => `<path d="M${200 + (i - 4) * 34} 150L${200 + (i - 4) * 112} 440"/>`).join('')}${[166, 188, 216, 252, 298, 356, 424].map(y => `<path d="M0 ${y}H400"/>`).join('')}</g>`);
        k.add(`<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f7fc4"/><stop offset="1" stop-color="#ffe2a8"/></linearGradient><radialGradient id="halo"><stop offset="0" stop-color="#fff6c8"/><stop offset=".25" stop-color="#ffd860" stop-opacity=".75"/><stop offset="1" stop-color="#ffb030" stop-opacity="0"/></radialGradient><linearGradient id="ob" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#f3cf92"/><stop offset=".5" stop-color="#d79f58"/><stop offset=".5" stop-color="#a86a34"/><stop offset="1" stop-color="#8a5226"/></linearGradient></defs>
            <g id="skyg"><rect width="400" height="152" fill="url(#sky)"/><rect id="dusk" width="400" height="152" fill="#e0512c" opacity="0"/></g><g fill="#c98a4c"><path d="M0 152L46 112l40 40zM330 152l38-54 32 34v20z" opacity=".8"/><path d="M118 152l12-10h140l12 10z" fill="#b77a3f"/><path d="M136 142v-34h10v34M166 142v-34h10v34M224 142v-34h10v34M254 142v-34h10v34M128 108h144v-8H128z"/></g>
            <g id="shad" fill="#2b1236" opacity=".5"></g><g id="stones">${ST.map(([x, y, n]) => `<g class="st" transform="translate(${x} ${y})"><ellipse cy="4" rx="20" ry="13" fill="#5a2f14"/><ellipse rx="20" ry="13" fill="#dba468"/><ellipse rx="16.500" ry="10" fill="none" stroke="#7c4a22" stroke-width="1.500"/><g transform="scale(1 .82)">${digit(n, 0, 0, 20, 'stroke="#4a2410" stroke-width="15"')}</g></g>`).join('')}</g>
            <g id="obs">${B.map(([x, y], i) => { const h = HT[i] * 92, w = 13; return `<g transform="translate(${x} ${y})"><path d="M-22 4L0 14 22 4 0-6z" fill="#8a5226"/><path d="M-22 4v7L0 21l22-10V4L0 14z" fill="#6b3d1b"/><path d="M${-w} 2L${-w * .62} ${-h + 12}L0 ${-h - 4}L${w * .62} ${-h + 12}L${w} 2L0 9z" fill="url(#ob)"/><path d="M${-w * .62} ${-h + 12}L0 ${-h - 4}L${w * .62} ${-h + 12}L0 ${-h + 17}z" fill="#ffe08a"/><g fill="#5a2f14">${range(i + 1, j => `<circle cx="-4.500" cy="${-8 - j * 11}" r="3.400"/>`).join('')}</g></g>`; }).join('')}</g>
            <g id="tips">${range(3, () => '<circle r="5" fill="#ffe9a8" stroke="#5a2f14" stroke-width="1.500"/>').join('')}</g>
            <g id="sun"><circle r="92" fill="url(#halo)" pointer-events="none"/><circle r="36" fill="#0000"/><path id="rays" d="${starPath(0, 0, 33, .74, 14)}" fill="#ffc83a"/><circle r="21" fill="#fff3b8" stroke="#ffb52f" stroke-width="3"/></g>`);
        const sun = k.$('#sun'), tips = [...k.$('#tips').children], shad = k.$('#shad');
        const hit = i => { const [x, y] = tip(i); return ST.findIndex(q => Math.hypot(q[0] - x, (q[1] - y) * 1.35) < 13); };
        const draw = () => {
            sun.setAttribute('transform', `translate(${s.x} ${s.y})`);
            const low = clamp((s.y - 60) / 80, 0, 1); k.$('#dusk').setAttribute('opacity', (low * .5).toFixed(2));
            shad.innerHTML = range(3, i => { const [x, y] = tip(i), [a, b] = B[i], dx = x - a, dy = y - b, l = Math.hypot(dx, dy) || 1, nx = -dy / l * 9, ny = dx / l * 5; return `<path d="M${a - nx} ${b - ny + 6}L${x - nx * .5} ${y - ny * .5}L${x + dx / l * 6} ${y + dy / l * 6}L${x + nx * .5} ${y + ny * .5}L${a + nx} ${b + ny + 6}z"/>`; }).join('');
            tips.forEach((t, i) => { const [x, y] = tip(i); t.setAttribute('cx', x); t.setAttribute('cy', y); });
        };
        let o;
        k.drag(sun, { start: () => { o = [s.x, s.y]; }, move: (p, d) => { s.x = Math.round(clamp(o[0] + d.x, 30, 370)); s.y = Math.round(clamp(o[1] + d.y, 30, 130)); draw(); } });
        k.loop(t => k.$('#rays').setAttribute('transform', `rotate(${(t * 7) % 360})`), 30);
        draw();
        return {
            read: () => { const h = range(3, hit); return h.every(v => v >= 0) ? h.map(i => ST[i][2]).join('') : ''; },
            wrong: async () => { const g = k.add('<rect width="400" height="440" fill="#c98a4c" opacity="0"/>'); noise(.6, .1, 700, .5); await k.tween(620, (_, u) => g.setAttribute('opacity', .75 * Math.sin(u * Math.PI)), t => t); g.remove(); },
            right: async () => { ST.slice(0, 3).forEach(q => k.burst(q[0], q[1], '#fff0a0', 14, 70)); await k.wait(850); }
        };
    },

    /* ─── Câbles croisés ─── */
    cables(k) {
        const s = k.s, S = 'abcdefg', col = ['#ff5a4d', '#ffb02e', '#ffe95c', '#58d86c', '#3cc6ff', '#7a7cff', '#ff78d2'], LX = 74, RX = 312, y = i => 192 + i * 35;
        k.bg(`<rect width="400" height="440" fill="#0c4a35"/><g stroke="#1a6b4e" stroke-width="3" fill="none">${range(9, i => `<path d="M${20 + i * 46} 0v${28 + (i * 37) % 60}l16 16v${40 + (i * 53) % 90}l-16 16V440"/>`).join('')}</g><g fill="#c9a24a">${range(26, i => `<circle cx="${(i * 71) % 390 + 6}" cy="${(i * 113) % 430 + 6}" r="3.500"/>`).join('')}</g><g fill="#0b2e22">${range(26, i => `<circle cx="${(i * 71) % 390 + 6}" cy="${(i * 113) % 430 + 6}" r="1.500"/>`).join('')}</g>${VIG}
            <g filter="url(#sh)"><rect x="18" y="16" width="364" height="138" rx="12" fill="#14181c"/><rect x="26" y="172" width="80" height="252" rx="10" fill="#1b2126"/><rect x="286" y="172" width="96" height="252" rx="10" fill="#1b2126"/></g>${range(4, i => `<rect x="${31 + i * 87}" y="28" width="77" height="114" rx="6" fill="#1c0806" stroke="#33120e"/>`).join('')}`);
        k.add(`<g id="disp"></g><g>${range(7, i => `<g transform="translate(${LX - 26} ${y(i)})"><circle r="11" fill="#0c0f12" stroke="url(#steel)" stroke-width="3"/><circle r="5" fill="${col[i]}"/></g><g transform="translate(${RX + 40} ${y(i)})">${seg7(S[i], -10, -14, 18, 28, '#ff6a55', '#39424a')}</g><circle cx="${RX}" cy="${y(i)}" r="13" fill="#0c0f12" stroke="url(#steel)" stroke-width="3"/>`).join('')}</g><g id="wires"></g>`);
        const disp = k.$('#disp'), box = k.$('#wires');
        const lit = d => [...S].filter((c, j) => SEGS[d].includes(S[s.p.indexOf(j)])).join('');
        const vals = () => [...k.code].map(d => segValue(lit(+d)));
        const show = (on = '#ff4b36') => { disp.innerHTML = [...k.code].map((d, i) => seg7(lit(+d), 45 + i * 87, 42, 49, 86, on, '#3a120d')).join(''); };
        const ws = range(7, i => { const g = k.add(`<g><path fill="none" stroke="#0007" stroke-width="11" stroke-linecap="round" transform="translate(0 5)"/><path fill="none" stroke="${col[i]}" stroke-width="8" stroke-linecap="round"/><path fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="2" stroke-linecap="round" transform="translate(0 -2)"/><g class="pl"><rect x="-26" y="-19" width="50" height="38" fill="#0000"/><rect x="-20" y="-9.500" width="26" height="19" rx="5" fill="${col[i]}" stroke="#0006" stroke-width="1.500"/><rect x="-16" y="-9.500" width="4" height="19" fill="#0003"/><circle cx="4" r="7" fill="#e8edf2" stroke="#0006"/></g></g>`, box); return { g, p: [...g.children].slice(0, 3), pl: g.querySelector('.pl'), e: null }; });
        const set = (i, x, yy) => { const w = ws[i], a = LX - 14; w.e = [x, yy]; const d = `M${a - 12} ${y(i)}C${a + 90} ${y(i) + 14} ${x - 110} ${yy + 14} ${x - 12} ${yy}`; w.p.forEach(p => p.setAttribute('d', d)); w.pl.setAttribute('transform', `translate(${x} ${yy})`); };
        const fly = i => { const [a, b] = ws[i].e, t = [RX, y(s.p[i])]; return k.tween(230, v => set(i, lerp(a, t[0], v), lerp(b, t[1], v))); };
        const ok = () => vals().every(v => v >= 0);
        range(7, i => {
            set(i, RX, y(s.p[i]));
            let o;
            k.drag(ws[i].pl, {
                start: () => { o = [...ws[i].e]; box.append(ws[i].g); k.sfx('pick'); },
                move: (p, d) => set(i, clamp(o[0] + d.x, 130, 380), clamp(o[1] + d.y, 176, 424)),
                end: () => {
                    const j = clamp(Math.round((ws[i].e[1] - y(0)) / 35), 0, 6), from = s.p[i], far = Math.abs(ws[i].e[0] - RX) > 70;
                    if (!far && j !== from) { const other = s.p.indexOf(j); s.p[i] = j; s.p[other] = from; fly(other); }
                    k.sfx('drop'); fly(i); show();
                }
            });
        });
        show();
        return {
            read: () => ok() ? vals().join('') : '',
            wrong: async () => { for (const c of ['#3a120d', '#fff2a0', '#3a120d']) { show(c); noise(.06, .14, 4200, 2); await k.wait(110); } const g = k.add(`<path d="M196 260l-10 26h14l-12 30" stroke="#fff7b0" stroke-width="4" fill="none" stroke-linejoin="round" filter="url(#glow)"/>`); await k.wait(160); g.remove(); show(); },
            right: async () => { for (const c of ['#59ff8c', '#1a4a2a', '#59ff8c']) { show(c); await k.wait(150); } k.burst(200, 88, '#59ff8c', 26, 170); await k.wait(500); }
        };
    },

    /* ─── Radio fantôme ─── */
    radio(k) {
        const s = k.s, CT = k.level.cities, X = f => 44 + f * 3.12, morse = n => range(5, i => n <= 5 ? i < n : i >= n - 5).map(d => d ? 0 : 1);
        k.bg(`<rect width="400" height="440" fill="#6a4a2c"/>${range(12, i => `<path d="M${i * 36} 0v300" stroke="#5a3d22" stroke-width="16"/>`).join('')}<rect y="296" width="400" height="144" fill="#3b2415"/><rect y="296" width="400" height="144" filter="url(#grainH)" opacity=".5"/>${VIG}
            <g filter="url(#sh)"><rect x="14" y="12" width="372" height="290" rx="30" fill="url(#woodM)"/></g><rect x="14" y="12" width="372" height="290" rx="30" fill="url(#gloss)" opacity=".3"/><rect x="26" y="24" width="348" height="266" rx="20" fill="#2a180c"/><rect x="26" y="24" width="348" height="266" rx="20" fill="none" stroke="#d9a441" stroke-width="2"/>
            <rect x="40" y="36" width="320" height="112" rx="14" fill="#04130a" stroke="#0b2a17" stroke-width="4"/><g stroke="#1c5a34" stroke-width="1" opacity=".7">${range(9, i => `<path d="M${72 + i * 32} 40V144"/>`).join('')}<path d="M44 66H356M44 92H356M44 118H356"/></g>
            <rect x="34" y="158" width="332" height="68" rx="8" fill="#f6e6bd"/><rect x="34" y="158" width="332" height="68" rx="8" fill="url(#gloss)" opacity=".4"/><path d="M44 192H356" stroke="#6b3f1a" stroke-width="1.500"/>${range(53, i => `<path d="M${44 + i * 6} 192v${i % 4 ? -4 : -8}" stroke="#6b3f1a"/>`).join('')}
            <g fill="#1a0f07">${range(27, i => `<rect x="${46 + (i % 9) * 11}" y="${238 + (i / 9 | 0) * 16}" width="7" height="10" rx="3.500"/>`).join('')}${range(27, i => `<rect x="${262 + (i % 9) * 11}" y="${238 + (i / 9 | 0) * 16}" width="7" height="10" rx="3.500"/>`).join('')}</g>`);
        const sym = (n, x, yy, c) => { let o = 0; return morse(n).map(d => { const w = d ? 13 : 5, r = `<rect x="${x + o}" y="${yy - 2.500}" width="${w}" height="5" rx="2.500" fill="${c}"/>`; o += w + 4; return r; }).join(''); };
        k.add(`<g>${CT.map(([n, f], i) => `${txt(X(f), i % 2 ? 216 : 178, n, 12, '#5a2f12', 'font-weight="700"')}<circle cx="${X(f)}" cy="192" r="3.500" fill="#b9391f"/>`).join('')}</g>
            <path id="tr" fill="none" stroke="#6dffa0" stroke-width="2" stroke-linejoin="round" filter="url(#glow)"/><circle id="spot" cy="92" r="4.500" fill="#eafff2" opacity="0"/><rect x="40" y="36" width="320" height="112" rx="14" fill="url(#gloss)" opacity=".16"/>
            <g id="tune"><rect x="34" y="154" width="332" height="76" fill="#0000"/><g id="ndl"><rect x="-1.800" y="160" width="3.600" height="64" rx="1.800" fill="#e2281b"/><rect x="-8" y="156" width="16" height="8" rx="3" fill="#e2281b"/></g></g>
            <g transform="translate(200 260)"><circle r="30" fill="#0006" cy="4"/><g id="kn"><circle r="32" fill="#0000"/><circle r="28" fill="url(#brass)"/>${range(24, i => `<path d="M0-28v5" transform="rotate(${i * 15})" stroke="#7a4f12" stroke-width="2"/>`).join('')}<circle r="19" fill="#c88f36"/><path d="M0-17v9" stroke="#fff" stroke-width="4" stroke-linecap="round"/></g></g>
            <g transform="translate(100 372) rotate(-4)"><g filter="url(#sh)"><path d="M-84-46h168v18a9 9 0 0 0 0 18v56h-168v-56a9 9 0 0 0 0-18z" fill="#f2cf8b"/></g><path d="M-84-46h168v16H-84z" fill="#b9391f"/>${txt(0, -33.5, 'BILLET CIRCULAIRE', 10, '#fff3da', 'font-weight="700" letter-spacing="1.500"')}${k.level.route.map((n, i) => `<text x="${i % 2 ? 12 : -72}" y="${i > 1 ? 34 : 4}" font-size="17" font-weight="700" fill="#4a2410">${n}</text>`).join('')}<path d="M-20-2H4M72-2q9 0 9 9 0 8-90 8t-72 8M-10 28H4M0-6l4 4-4 4M0 24l4 4-4 4" stroke="#b9391f" stroke-width="2" fill="none"/></g>
            <g transform="translate(298 372) rotate(3)"><g filter="url(#sh)"><path d="M-76-54H76V52l-12 7-11-10-14 12-13-9-12 10-15-11-13 9-12-8-14 11-12-9-13 6-11-9z" fill="#f5f0e0"/></g>${txt(0, -37, 'CODE MORSE', 11, '#26303a', 'font-weight="700" letter-spacing="1.500"')}${range(5, i => `<text x="${-56}" y="${-15 + i * 13.5}" font-size="13" font-weight="700" fill="#26303a">${i + 1}</text>${sym(i + 1, -28, -19.500 + i * 13.5, '#26303a')}`).join('')}</g>`);
        const tr = k.$('#tr');
        const sig = () => { const c = CT.reduce((a, b) => Math.abs(b[1] - s.f) < Math.abs(a[1] - s.f) ? b : a), d = Math.abs(c[1] - s.f); return { c, q: clamp(1.25 - d / 2.2, 0, 1) }; };
        const place = () => { k.$('#ndl').setAttribute('transform', `translate(${X(s.f)} 0)`); k.$('#kn').setAttribute('transform', `rotate(${s.f * 6})`); };
        // une unité dure UNIT secondes et occupe U points à l'écran, pour toutes les villes : un point = 1, un trait = 3, un silence = 1
        const R = seeded(77), UNIT = .15, U = 14, X0 = 60, plan = c => { let u = 0; return morse(c[2]).map(b => { const w = b ? 3 : 1, q = [u, w]; u += w + 1; return q; }); };
        let city = null, from = 0, full = false, next = 0, cut = () => { };
        k.loop(t => {
            const { c, q } = sig(), on = q > .9 ? c : null;
            if (on !== city) { cut(); city = on; from = t + .3; full = false; next = 0; }
            const p = city ? plan(city) : [], end = p.length && p.at(-1)[0] + p.at(-1)[1];
            if (city && t > from + end * UNIT + 1.2) { from = t; full = true; next = 0; }
            if (next < p.length && t >= from + p[next][0] * UNIT - .04) { const [u, w] = p[next++]; cut = hold(640, w * UNIT, .11, Math.max(0, from + u * UNIT - t)); }
            // le spot avance avec le son : il laisse une salve brève pour un point, longue pour un trait
            const head = city ? X0 + (t - from) / UNIT * U : 0;
            let d = '';
            for (let px = 44; px <= 356; px++) { const a = (px - X0) / U, lit = p.some(([u, w]) => a >= u && a <= u + w) && (px <= head || full && px > head + 12), v = (lit ? Math.sin(px * 1.9) * 32 : 0) + (R() - .5) * (62 * (1 - q) + 3); d += (d ? 'L' : 'M') + px + ' ' + (92 + clamp(v, -46, 46)).toFixed(1); }
            tr.setAttribute('d', d);
            const sp = k.$('#spot'); sp.setAttribute('cx', clamp(head, 44, 356)); sp.setAttribute('opacity', city && head > 44 && head < X0 + (end + 1) * U ? 1 : 0);
        }, 30);
        let f0, tk = 0;
        const go = f => { s.f = Math.round(clamp(f, 0, 100) * 2) / 2; const g = Math.round(s.f / 2); if (g !== tk) { tk = g; noise(.03, .05, 2600, 1); } place(); };
        k.drag(k.$('#tune'), { start: p => { if (Math.abs(p.x - X(s.f)) > 16) go((p.x - 44) / 3.12); f0 = s.f; }, move: (p, d) => go(f0 + d.x / 3.12) });
        let last;
        k.drag(k.$('#kn'), { start: p => { last = Math.atan2(p.y - 260, p.x - 200) / RAD; f0 = s.f; }, move: p => { const a = Math.atan2(p.y - 260, p.x - 200) / RAD; f0 = clamp(f0 + (mod(a - last + 180, 360) - 180) / 6, 0, 100); last = a; go(f0); } });
        place();
        return {
            read: () => k.level.route.map(n => CT.find(c => c[0] === n)[2]).join(''),
            tuned: () => { const { c, q } = sig(); return q === 1 ? c[0] : ''; },
            wrong: async () => { noise(.55, .14, 1500, .4); tr.setAttribute('stroke', '#ff6a55'); await k.wait(600); tr.setAttribute('stroke', '#6dffa0'); },
            right: async () => { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, .16, 'triangle', .09, f, i * .11)); k.burst(200, 92, '#6dffa0', 26, 170); await k.wait(900); }
        };
    },

    /* ─── Bruit blanc ─── */
    bruit(k) {
        const s = k.s, N = 48, U = 5.25, HALF = N * U / 2, C = [200, 178], R = seeded(1515);
        const F = ['01110,11011,11011,11011,11011,11011,01110', '00110,01110,00110,00110,00110,00110,01111', '11110,00011,00011,01110,11000,11000,11111', '11110,00011,00011,01110,00011,00011,11110', '11011,11011,11011,11111,00011,00011,00011', '11111,11000,11110,00011,00011,00011,11110', '01110,11000,11000,11110,11011,11011,01110', '11111,00011,00011,00110,00110,01100,01100', '01110,11011,11011,01110,11011,11011,01110', '01110,11011,11011,01111,00011,00011,01110'].map(f => f.split(','));
        const ink = (d, x, y) => { const c = (x - 3) / 4 | 0, c2 = (x - 25) / 4 | 0, r = (y - 10) / 4 | 0; if (y < 10 || r > 6) return false; if (x >= 3 && c < 5) return F[d[0]][r][c] === '1'; if (x >= 25 && c2 < 5) return F[d[1]][r][c2] === '1'; return false; };
        const A = range(N * N, () => R() < .5), film = d => A.map((v, i) => ink(d, i % N, i / N | 0) ? !v : v);
        const path = a => { let p = ''; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (a[y * N + x]) { let w = 1; while (x + w < N && a[y * N + x + w]) w++; p += `M${x * U - HALF} ${y * U - HALF}h${w * U}v${U}h-${w * U}z`; x += w; } return p; };
        const E = HALF + 7, out = `M${-E + 26}-${E}H${E - 6}q6 0 6 6V${E - 6}q0 6-6 6H-${E - 6}q-6 0-6-6V${-E + 26}z`;
        k.bg(`<rect width="400" height="440" fill="#1c242e"/>${speck(.5)}<g stroke="#2a3542" stroke-width="2">${range(9, i => `<path d="M0 ${i * 52}H400"/>`).join('')}</g>${VIG}<g filter="url(#sh)"><rect x="42" y="20" width="316" height="316" rx="18" fill="#39424d"/></g><rect x="42" y="20" width="316" height="316" rx="18" fill="none" stroke="#5c6875" stroke-width="2"/><rect x="54" y="32" width="292" height="292" rx="8" fill="#f2fbff"/>`);
        const mk = (id, a, tint, tag) => `<g id="${id}"><g class="t"><path d="${out}" fill="${tint}" fill-opacity=".16" stroke="${tint}" stroke-width="2"/><path d="${path(a)}" fill="#0a0d12" shape-rendering="crispEdges"/>${tag ? `<g transform="translate(${E - 2} ${-E + 2})"><circle r="16" fill="${tint}"/><circle r="16" fill="none" stroke="#fff" stroke-width="2"/>${txt(0, 6, tag, 16, '#fff', 'font-weight="800"')}</g>` : ''}</g></g>`;
        const da = [...k.code].map(Number);
        k.add(mk('fA', A, '#5a6b7c', '') + mk('fB', film(da.slice(0, 2)), '#e0457f', 'I') + mk('fC', film(da.slice(2)), '#2a78e0', 'II'));
        k.$('#fA').setAttribute('transform', `translate(${C})`); k.$('#fA').style.pointerEvents = 'none';
        const seated = v => Math.hypot(v[0] - C[0], v[1] - C[1]) < 3 && v[2] === 0, other = { b: 'c', c: 'b' };
        const bind = (id, key) => {
            const g = k.$(id), t = g.querySelector('.t'), v = s[key]; let a = v[2] * 90, o, far;
            const draw = () => g.setAttribute('transform', `translate(${v[0]} ${v[1]})`);
            draw(); t.setAttribute('transform', `rotate(${a})`);
            k.drag(g, {
                start: () => { o = [v[0], v[1]]; far = false; g.parentNode.append(g); k.sfx('pick'); },
                move: (p, d) => { if (!(far ||= Math.hypot(d.x, d.y) >= 7)) return; v[0] = Math.round(clamp(o[0] + d.x, 40, 360)); v[1] = Math.round(clamp(o[1] + d.y, 60, 400)); draw(); },
                end: (p, tap) => { if (!tap) return k.sfx('drop'); const f = a; a += 90; v[2] = (v[2] + 1) % 4; k.sfx('slide'); k.tween(300, q => t.setAttribute('transform', `rotate(${lerp(f, f + 90, q)})`)); }
            });
            return () => g;
        };
        bind('#fB', 'b'); bind('#fC', 'c');
        return {
            read: () => { const r = q => seated(s[q]) && Math.hypot(s[other[q]][0] - C[0], s[other[q]][1] - C[1]) > 150; return r('b') ? k.code.slice(0, 2) : r('c') ? k.code.slice(2) : ''; },
            wrong: async () => { const g = k.add(`<g pointer-events="none">${range(60, i => `<rect x="${(i * 97) % 400}" y="${(i * 61) % 440}" width="${30 + (i * 13) % 60}" height="5" fill="${i % 2 ? '#fff' : '#000'}"/>`).join('')}</g>`); noise(.4, .13, 3000, .3); await k.tween(420, (_, u) => { g.setAttribute('transform', `translate(${Math.sin(u * 90) * 40} ${u * 60})`); g.setAttribute('opacity', 1 - u); }, t => t); g.remove(); },
            right: async () => { k.burst(200, 178, '#cfe8ff', 26, 180); await k.wait(850); }
        };
    }
};
