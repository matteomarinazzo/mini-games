import { digit, DIGIT, txt, clamp, lerp, range, seeded, starPath, wood, speck, VIG, noise, RAD } from '../core/kit.js';

const at = a => a.map(v => +v.toFixed(1)).join(' ');
// déplacement libre d'un objet : `get` lit sa position, `set` l'écrit, `box` = [x0, x1, y0, y1]
const free = (k, node, get, set, box, top = true) => {
    let o;
    k.drag(node, {
        start: () => { o = [...get()]; if (top) node.parentNode.append(node); k.sfx('pick'); },
        move: (p, d) => set([Math.round(clamp(o[0] + d.x, box[0], box[1])), Math.round(clamp(o[1] + d.y, box[2], box[3]))]),
        end: () => k.sfx('drop')
    });
};

export default {
    /* ─── Photo déchirée ─── */
    dechiree(k) {
        const s = k.s, R = seeded(31), X = [0, 52, 150, 248, 300], Y = [0, 92, 180], O = [50, 118];
        k.bg(`${wood('woodM', 'H', .45)}<rect x="40" y="108" width="320" height="200" rx="4" fill="#0002" stroke="#0003" stroke-width="2" stroke-dasharray="5 7"/>${VIG}`);
        const node = range(3, r => range(5, c => [X[c] + (c % 4 ? (R() - .5) * 14 : 0), Y[r] + (r === 1 ? (R() - .5) * 14 : 0)]));
        const tear = (a, b, on) => range(8, i => { const t = i / 7, e = on && i % 7 ? 9 : 0; return [lerp(a[0], b[0], t) + (R() - .5) * e, lerp(a[1], b[1], t) + (R() - .5) * e]; });
        const hz = range(3, r => range(4, c => tear(node[r][c], node[r][c + 1], r === 1))), vt = range(2, r => range(5, c => tear(node[r][c], node[r + 1][c], c % 4)));
        const poly = (r, c) => 'M' + [...hz[r][c], ...vt[r][c + 1].slice(1), ...[...hz[r + 1][c]].reverse().slice(1), ...[...vt[r][c]].reverse().slice(1, -1)].map(at).join('L') + 'z';
        const nums = (w, col) => range(3, i => digit(k.code[i], 52 + i * 98, 92, 118, `stroke="${col}" stroke-width="${w}"`)).join('');
        k.add(`<defs><g id="art"><rect x="-4" y="-4" width="308" height="188" fill="#ffb46b"/><rect x="-4" y="-4" width="308" height="60" fill="#ff8f6b"/><circle cx="214" cy="70" r="34" fill="#ffe9a8"/><path d="M-4 118 60 62l46 44 52-58 62 66 44-30 44 40v60H-4z" fill="#8f4a68"/><path d="M-4 140q60-26 130-6t178-8v60H-4z" fill="#3f6f7d"/><path d="M-4 160q90-18 170 0t138-4v30H-4z" fill="#2a4d5f"/>${nums(32, '#2b1530')}${nums(18, '#fff6e2')}</g>
            ${range(8, i => `<clipPath id="tc${i}"><path d="${poly(i / 4 | 0, i % 4)}"/></clipPath>`).join('')}</defs>`);
        const box = k.add('<g></g>');
        const ps = range(8, i => k.add(`<g><g filter="url(#shS)"><g clip-path="url(#tc${i})"><use href="#art"/></g><path class="ed" d="${poly(i / 4 | 0, i % 4)}" fill="none" stroke="#fffaf0" stroke-width="2.500"/></g></g>`, box));
        const put = i => ps[i].setAttribute('transform', `translate(${s.p[i]})`);
        ps.forEach((n, i) => { const cx = (X[i % 4] + X[i % 4 + 1]) / 2, cy = i < 4 ? 46 : 136; put(i); free(k, n, () => s.p[i], v => { s.p[i] = v; put(i); }, [16 - cx, 384 - cx, 16 - cy, 424 - cy]); });
        return {
            read: () => s.p.every(q => Math.hypot(q[0] - s.p[0][0], q[1] - s.p[0][1]) < 9) ? k.code : '', O,
            wrong: () => Promise.all(ps.map((n, i) => k.shake(n, 3 + i % 3, 420))),
            right: async () => { const f = s.p.map(q => [...q]); await k.tween(420, v => ps.forEach((n, i) => { n.setAttribute('transform', `translate(${lerp(f[i][0], O[0], v)} ${lerp(f[i][1], O[1], v)})`); n.querySelector('.ed').setAttribute('opacity', 1 - v); })); k.burst(200, 208, '#ffe9a8'); await k.wait(700); }
        };
    },

    /* ─── La cave ─── */
    cave(k) {
        const s = k.s, R = seeded(8);
        k.bg(`<rect width="400" height="440" fill="#5d4a41"/><g stroke="#33251f" stroke-width="3" fill="none">${range(12, r => `<path d="M0 ${r * 28}h400${range(8, c => `M${c * 56 + (r % 2 ? 28 : 0)} ${r * 28}v28`).join('')}"/>`).join('')}</g>${range(26, () => `<rect x="${(R() * 7 | 0) * 56 + 2}" y="${(R() * 11 | 0) * 28 + 2}" width="52" height="24" fill="${['#74594b', '#4c3b34', '#6b4a3a'][R() * 3 | 0]}"/>`).join('')}<rect y="336" width="400" height="104" fill="#3a2c25"/><path d="M0 336h400" stroke="#1d1410" stroke-width="5"/>${speck(.5)}`);
        const chalk = (n, i, x, y) => `<g opacity=".92">${digit(n, x, y, 74, 'stroke="#f4f0e4" stroke-width="7.500"')}<path d="${range(i + 1, j => `M${x + 34 + j * 8} ${y + 14}l2 22`).join('')}" stroke="#f4f0e4" stroke-width="4" stroke-linecap="round"/></g>`;
        const SP = [[318, 86], [74, 122], [196, 268]];
        k.add(`<rect id="wall" width="400" height="440" fill="#0000"/>`);
        k.add(`<g>${SP.map(([x, y], i) => chalk(k.code[i], i, x, y)).join('')}
            <g transform="translate(330 300)"><ellipse cx="0" cy="62" rx="46" ry="10" fill="#0006"/><path d="M-40-46q-12 52 0 104h80q12-52 0-104z" fill="url(#woodM)"/><path d="M-20-46q-6 52 0 104M0-46v104M20-46q6 52 0 104" stroke="#4a2c14" stroke-width="2" fill="none"/><path d="M-45-24h90M-45 36h90" stroke="#7d868e" stroke-width="7"/><ellipse cy="-46" rx="40" ry="9" fill="#8a5a30"/></g>
            <g transform="translate(66 330)"><rect x="-44" y="-8" width="104" height="8" fill="#7a5230"/>${[[-26, '#5a7a4a'], [2, '#7a4a4a'], [30, '#4a5f7a']].map(([x, c]) => `<path d="M${x - 9}-8v-30q0-8 5-12v-14h8v14q5 4 5 12v30z" fill="${c}"/><path d="M${x - 5}-12v-24" stroke="#fff6" stroke-width="2.500"/>`).join('')}</g>
            <g stroke="#cfd6db" stroke-width="1" fill="none" opacity=".7"><path d="M0 0 92 58M0 0 58 92M0 0 40 24M0 0 24 40M0 30q22-4 30-30M0 58q42-10 58-58M0 86q62-16 86-86"/></g><g transform="translate(62 60)"><path d="M0 0l-9-7M0 0l-10 1M0 0l-8 8M0 0l9-7M0 0l10 1M0 0l8 8" stroke="#181210" stroke-width="2"/><circle r="5.500" fill="#181210"/></g></g>`);
        const cr = k.add(`<g><g filter="url(#sh)"><rect x="-54" y="-54" width="108" height="108" rx="4" fill="url(#woodL)"/><g fill="none" stroke="#7a5026" stroke-width="3"><path d="M-54-26h108M-54 0h108M-54 26h108"/><rect x="-46" y="-46" width="92" height="92" stroke-width="10"/><path d="M-42 42 42-42" stroke-width="10"/></g></g></g>`);
        k.add(`<defs><radialGradient id="beam"><stop offset=".3" stop-color="#000"/><stop offset=".78" stop-color="#666"/><stop offset="1" stop-color="#fff"/></radialGradient><mask id="dark"><rect width="400" height="440" fill="#fff"/><circle id="hole" r="76" fill="url(#beam)"/></mask></defs>`);
        k.add(`<g pointer-events="none"><circle id="halo" r="76" fill="#ffe2a0" opacity=".16"/><rect id="night" width="400" height="440" fill="#050304" mask="url(#dark)" opacity=".99"/></g>`);
        const lit = () => { for (const id of ['#hole', '#halo']) { const n = k.$(id); n.setAttribute('cx', s.l[0]); n.setAttribute('cy', s.l[1]); } };
        const crate = () => cr.setAttribute('transform', `translate(${s.c})`);
        const aim = (p, e) => { s.l = [Math.round(clamp(p.x, 0, 400)), Math.round(clamp(p.y - (e.pointerType === 'touch' ? 44 : 0), 0, 440))]; lit(); };
        k.drag(k.$('#wall'), { start: aim, move: (p, d, e) => aim(p, e) });
        let o;
        k.drag(cr, { start: (p, e) => { o = [...s.c]; aim(p, e); k.sfx('pick'); }, move: (p, d, e) => { s.c = [Math.round(clamp(o[0] + d.x, 54, 346)), Math.round(clamp(o[1] + d.y, 200, 376))]; crate(); aim(p, e); }, end: () => k.sfx('drop') });
        lit(); crate();
        return {
            read: () => k.code, seen: () => SP.findIndex(([x, y]) => Math.hypot(x - s.l[0], y - s.l[1]) < 34 && (Math.abs(s.c[0] - x) > 84 || Math.abs(s.c[1] - y) > 92)),
            wrong: async () => { for (let i = 0; i < 4; i++) { k.$('#night').setAttribute('opacity', i % 2 ? .99 : .9); await k.wait(90); } k.$('#night').setAttribute('opacity', .99); },
            right: async () => { const c = [...s.c]; await k.tween(700, v => { k.$('#night').setAttribute('opacity', .99 * (1 - v)); cr.setAttribute('transform', `translate(${lerp(c[0], 60, v)} ${lerp(c[1], 380, v)})`); }); k.burst(196, 180, '#ffe2a0'); await k.wait(600); }
        };
    },

    /* ─── La canette ─── */
    canette(k) {
        const s = k.s, C = 200, RR = 104;
        k.bg(`<rect width="400" height="440" fill="#f2b84a"/>${range(9, i => `<path d="M200 230 ${at([200 + 420 * Math.cos(i * 40 * RAD), 230 + 420 * Math.sin(i * 40 * RAD)])} ${at([200 + 420 * Math.cos((i * 40 + 20) * RAD), 230 + 420 * Math.sin((i * 40 + 20) * RAD)])}z" fill="#f7cb6c"/>`).join('')}<ellipse cx="200" cy="404" rx="150" ry="20" fill="#0004"/>${VIG}`);
        k.add(`<defs><linearGradient id="cyl"><stop offset="0" stop-color="#000" stop-opacity=".6"/><stop offset=".22" stop-color="#fff" stop-opacity=".28"/><stop offset=".34" stop-color="#fff" stop-opacity="0"/><stop offset=".68" stop-color="#000" stop-opacity=".06"/><stop offset="1" stop-color="#000" stop-opacity=".62"/></linearGradient><clipPath id="can"><path d="M96 86h208v290q-104 40-208 0z"/></clipPath></defs>
            <g></g>`);
        const body = k.add(`<g><path d="M112 52h176l16 34v290q-104 40-208 0V86z" fill="#d7dde2"/><g clip-path="url(#can)"><path d="M96 86h208v290q-104 40-208 0z" fill="#d8344a"/><path d="M96 122q104 30 208 0v-14q-104 30-208 0zM96 352q104 38 208 0v-14q-104 38-208 0z" fill="#fff"/><g id="lab"></g></g><path d="M112 52h176l16 34v290q-104 40-208 0V86z" fill="url(#cyl)"/><ellipse cx="200" cy="52" rx="88" ry="15" fill="#eef2f5" stroke="#98a4ae" stroke-width="3"/><ellipse cx="200" cy="54" rx="74" ry="10" fill="#b9c4cd"/><ellipse cx="196" cy="53" rx="20" ry="5" fill="#8c98a3"/><rect x="60" y="40" width="280" height="370" fill="#0000"/></g>`);
        // étiquette : six motifs espacés de 60°, le départ est l'étoile et la flèche file vers la gauche
        const face = i => i === 0 ? `<path d="${starPath(0, -34, 32)}" fill="#ffd84a"/><path d="M26 28h-44m16-16-16 16 16 16" stroke="#fff" stroke-width="9" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` : i === 5 ? `<g fill="#fff"><circle cx="-10" cy="10" r="20" fill="#ff8d5c"/><circle cx="16" cy="20" r="18" fill="#ffb05c"/><path d="M-10-10q8-30 34-34M16 2q0-26 8-46" stroke="#7ed37f" stroke-width="5" fill="none"/></g>` : digit(k.code[i - 1], 0, 0, 118, 'stroke="#fff" stroke-width="15"');
        const draw = () => {
            k.$('#lab').innerHTML = range(6, i => { const a = (s.a - i * 60) * RAD, c = Math.cos(a); return c < .06 ? '' : `<g transform="translate(${(C + RR * Math.sin(a)).toFixed(1)} ${(222 + 15 * c).toFixed(1)}) scale(${c.toFixed(3)} 1)">${face(i)}</g>`; }).join('');
        };
        let a0;
        k.drag(body, { start: () => { a0 = s.a; k.sfx('pick'); }, move: (p, d) => { s.a = Math.round((a0 + d.x / RR / RAD * .8) * 10) / 10; draw(); }, end: () => { s.a = ((s.a % 360) + 360) % 360; k.sfx('slide'); } });
        draw();
        return {
            read: () => k.code, front: () => Math.round(s.a / 60) % 6,
            wrong: () => k.shake(body, 7),
            right: async () => { const a = s.a; await k.tween(900, v => { s.a = a + 360 * v; draw(); }); s.a = a; draw(); k.burst(200, 60, '#fff', 26, 150); await k.wait(500); }
        };
    },

    /* ─── Règle cassée ─── */
    regle(k) {
        const s = k.s, U = 24, PEN = [[78, 84, '#e2503f', '#a8322a'], [176, 168, '#3f8fd0', '#28638f'], [96, 252, '#48b36a', '#2c7a45']];
        k.bg(`${wood('woodL', 'H', .35)}<g filter="url(#sh)"><rect x="34" y="30" width="332" height="276" rx="5" fill="#f7f3e8"/></g><g stroke="#c3d6e4" stroke-width="1">${range(13, i => `<path d="M34 ${50 + i * 20}h332"/>`).join('')}</g>${VIG}`);
        k.add(`<g>${PEN.map(([x, y, a, b], i) => { const L = +k.code[i] * U; return `<g transform="translate(${x} ${y})" filter="url(#shS)"><path d="M14-13H${L - 30}v26H14z" fill="${a}"/><path d="M14-5H${L - 30}M14 5H${L - 30}" stroke="${b}" stroke-width="2"/><rect y="-13" width="9" height="26" rx="4" fill="#f0a0b0"/><rect x="8" y="-13" width="9" height="26" fill="#c9ced3"/><path d="M${L - 30}-13L${L - 7}-3V3L${L - 30} 13z" fill="#efc896"/><path d="M${L - 7}-3 ${L} 0l-7 3z" fill="#2a2a30"/></g>`; }).join('')}</g>`);
        const rg = k.add(`<g><g filter="url(#shS)"><path d="M-9 0l7 9-9 8 10 10-6 9 6 12H${U * 11.4}V0z" fill="#ffd66a" fill-opacity=".72" stroke="#a87a1c" stroke-width="1.500"/></g><g stroke="#4a3408" stroke-width="1.600">${range(12, i => `<path d="M${i * U} 0v15"/>${i < 11 ? range(3, j => `<path d="M${(i + (j + 1) / 4) * U} 0v${j === 1 ? 10 : 6}"/>`).join('') : ''}`).join('')}</g>${range(12, i => txt(i * U, 33, i + 3, 15, '#4a3408', 'font-weight="700"')).join('')}<rect x="-14" y="-6" width="${U * 11.4 + 20}" height="62" fill="#0000"/></g>`);
        const put = () => rg.setAttribute('transform', `translate(${s.r})`);
        free(k, rg, () => s.r, v => { s.r = v; put(); }, [10, 250, 40, 384], false);
        put();
        return {
            read: () => k.code, PEN, U,
            wrong: () => k.shake(rg, 7),
            right: async () => { const f = [...s.r]; for (const [x, y] of PEN) { const a = [...s.r]; await k.tween(260, v => { s.r = [lerp(a[0], x, v), lerp(a[1], y + 16, v)]; put(); }); await k.wait(120); } s.r = f; put(); k.burst(200, 170, '#ffd66a'); await k.wait(400); }
        };
    },

    /* ─── Les runes ─── */
    runes(k) {
        const s = k.s, X = [71, 157, 243, 329], Y = 166, H = 76;
        k.bg(`<rect width="400" height="440" fill="#2c3a34"/>${speck(.5)}<g filter="url(#sh)"><path d="M22 78 40 56l120-8 90 6 108-6 22 24 4 176-20 26-140 6-170-4-34-20z" fill="#8f9a94"/><path d="M22 78 40 56l120-8 90 6 108-6 22 24-10 6-344 6z" fill="#aab5ae"/></g><g stroke="#76827b" stroke-width="2" fill="none"><path d="M60 262l22-14 10 10M330 70l-14 14 8 12M34 180l14 6"/></g>${VIG}`);
        const half = n => `<path d="${DIGIT[n]}" transform="translate(${3 - 8 * H / 100} ${-H / 2}) scale(${H / 100})"/>`;
        const cut = (c, w, dx, dy) => `<g fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" transform="translate(${dx} ${dy})">${X.map((x, i) => `<g transform="translate(${x} ${Y})">${half(k.code[i])}<g transform="scale(-1 1)">${half(k.code[i])}</g></g>`).join('')}</g>`;
        k.add(`<g>${cut('#c9d4cc', 10, 1.5, 2)}${cut('#3a4640', 9, 0, 0)}</g>`);
        // peigne de cuir : quatre fentes de la largeur d'une demi-rune
        const card = `M-52-72H${3 * 86 + 72}V72H-52z` + X.map((_, i) => `M${i * 86} -58v116h43v-116z`).join('');
        const cb = k.add(`<g><g filter="url(#sh)"><path d="${card}" fill="#7a3f24" fill-rule="evenodd"/><path d="${card}" fill="none" stroke="#4a2212" stroke-width="3"/><path d="M-46-66H${3 * 86 + 66}V66H-46z" fill="none" stroke="#e0a878" stroke-width="2" stroke-dasharray="6 5"/></g></g>`);
        const put = () => cb.setAttribute('transform', `translate(${s.c})`);
        free(k, cb, () => s.c, v => { s.c = v; put(); }, [40, 116, 80, 362], false);
        put();
        return {
            read: () => Math.abs(s.c[0] - 71) < 8 && Math.abs(s.c[1] - Y) < 14 ? k.code : '',
            wrong: () => k.shake(cb, 6),
            right: async () => { const a = [...s.c]; await k.tween(360, v => cb.setAttribute('transform', `translate(${lerp(a[0], 71, v)} ${lerp(a[1], Y, v)})`)); k.burst(200, Y, '#d8f0c8'); await k.wait(700); }
        };
    },

    /* ─── Faïences ─── */
    faience(k) {
        const s = k.s, Z = 68, O = [30, 96];
        k.bg(`<rect width="400" height="440" fill="#dcd6c8"/>${speck(.3)}<rect x="20" y="86" width="360" height="224" rx="6" fill="#b9ae98"/><rect x="20" y="86" width="360" height="224" rx="6" fill="none" stroke="#8d8068" stroke-width="3"/>${VIG}`);
        const fl = (x, y) => `<g transform="translate(${x} ${y})">${range(4, i => `<path d="M0 0q16-14 0-34q-16 20 0 34z" transform="rotate(${i * 90})"/>`).join('')}<circle r="6" fill="#f5c64a"/></g>`;
        k.add(`<defs><g id="az"><rect x="-10" y="-10" width="360" height="224" fill="#f7f6f0"/><g fill="none" stroke="#a9c6e4" stroke-width="5">${range(5, i => range(3, j => `<circle cx="${i * 85}" cy="${j * 102}" r="46"/>`).join('')).join('')}</g><g fill="#8fb4da">${range(4, i => range(2, j => fl(42 + i * 85, 51 + j * 102)).join('')).join('')}</g>${range(3, i => digit(k.code[i], 57 + i * 113, 102, 160, 'stroke="#f7f6f0" stroke-width="28"') + digit(k.code[i], 57 + i * 113, 102, 160, 'stroke="#1f4fa0" stroke-width="16"')).join('')}</g></defs>`);
        const ts = range(15, i => { const c = i % 5, r = i / 5 | 0, x = O[0] + c * Z, y = O[1] + r * Z; return k.add(`<g><svg x="${x + 1}" y="${y + 1}" width="${Z - 2}" height="${Z - 2}" viewBox="${c * Z + 1} ${r * Z + 1} ${Z - 2} ${Z - 2}"><use href="#az"/></svg><rect x="${x + 1.5}" y="${y + 1.5}" width="${Z - 3}" height="${Z - 3}" rx="2" fill="url(#gloss)" opacity=".3" stroke="#fff" stroke-width="1"/></g>`); });
        const turn = (i, a) => ts[i].setAttribute('transform', `rotate(${a} ${O[0] + (i % 5 + .5) * Z} ${O[1] + ((i / 5 | 0) + .5) * Z})`);
        ts.forEach((n, i) => {
            turn(i, s.r[i] * 90); let a = s.r[i] * 90;
            k.tap(n, () => { const f = a, to = (s.r[i] + 1) * 90; s.r[i] = (s.r[i] + 1) % 4; k.save(true); k.sfx('drop'); n.parentNode.append(n); k.tween(180, v => { a = lerp(f, to, v); turn(i, a); }).then(() => { a = s.r[i] * 90; turn(i, a); }); });
        });
        return {
            read: () => s.r.every(v => !v) ? k.code : '', O, Z,
            wrong: () => Promise.all(ts.filter((_, i) => i % 4 === 1).map(n => k.shake(n, 4))),
            right: async () => { k.burst(200, 198, '#f5c64a', 30, 170); await k.wait(850); }
        };
    },

    /* ─── Les cordes ─── */
    cordes(k) {
        const X = [52, 126, 200, 274, 348], TO = k.level.rope, DG = k.level.board, PULL = 70;
        k.bg(`<rect width="400" height="440" fill="#1c1416"/>${range(9, i => `<path d="M${i * 50} 0q25 60 0 170h50q-25-110 0-170z" fill="#5a1626"/>`).join('')}<rect y="170" width="400" height="270" fill="#241a18"/>${range(6, i => `<path d="M0 ${200 + i * 44}h400" stroke="#140d0c" stroke-width="3"/>`).join('')}${VIG}`);
        k.add('<defs><clipPath id="hd"><path d="M0 0h400v140H0z"/></clipPath></defs>');
        const flies = k.add('<g clip-path="url(#hd)"></g>');
        const bd = X.map((x, i) => k.add(`<g><path d="M${x} 90v120" stroke="#caa468" stroke-width="4"/><g filter="url(#shS)"><rect x="${x - 31}" y="24" width="62" height="78" rx="7" fill="#f3ead2" stroke="#b48a4a" stroke-width="4"/></g>${digit(DG[i], x, 63, 54, 'stroke="#3a2418" stroke-width="8"')}</g>`, flies));
        k.add(`<g filter="url(#sh)"><rect x="-10" y="132" width="420" height="92" fill="url(#woodD)"/><path d="M-10 134h420" stroke="#8a5a30" stroke-width="4"/><path d="M0 162h400M0 192h400" stroke="#1a0f08" stroke-width="2"/></g>`);
        const rp = X.map((x, i) => k.add('<g><path fill="none" stroke="#6b4c26" stroke-width="9"/><path fill="none" stroke="#d9b878" stroke-width="6"/><path fill="none" stroke="#a88648" stroke-width="6" stroke-dasharray="2 6"/></g>'));
        const tag = i => i < 4 ? range(i + 1, j => `<circle cx="${(j % 2 ? 6 : -6) * (i > 0 && !(i === 2 && j === 2))}" cy="${i < 2 ? 0 : j < 2 ? -6 : 6}" r="3.600" fill="#7a2030"/>`).join('') : '<path d="M-7-7 7 7M7-7-7 7" stroke="#7a2030" stroke-width="3.500"/>';
        const hd = X.map((x, i) => k.add(`<g><circle r="34" fill="#0000"/><path d="M-5-24h10l7 34q-12 9-24 0z" fill="#e8483f"/><path d="M-9 8q9 6 18 0" stroke="#fff" stroke-width="4" fill="none"/><g transform="translate(0 36)"><path d="M0-22v8" stroke="#ddd" stroke-width="2"/><rect x="-16" y="-15" width="32" height="30" rx="6" fill="#f6eeda"/>${tag(i)}</g></g>`));
        const pull = X.map(() => 0);
        const draw = i => {
            const p = pull[i], x = X[i], t = X[TO[i]], y = 300 + p;
            hd[i].setAttribute('transform', `translate(${x} ${y})`);
            [...rp[i].children].forEach(n => n.setAttribute('d', `M${x} ${y - 20}C${x} 270 ${lerp(x, t, .2) + (i % 2 ? 34 : -34)} 262 ${lerp(x, t, .5)} 246S${t} 236 ${t} 206V150`));
            bd[TO[i]].setAttribute('transform', `translate(0 ${lerp(112, 0, p / PULL)})`);
        };
        X.forEach((_, i) => {
            draw(i); let tk = 0;
            k.drag(hd[i], {
                start: () => { tk = 0; k.sfx('pick'); },
                move: (p, d) => { pull[i] = clamp(d.y, 0, PULL); if ((pull[i] / 13 | 0) !== tk) { tk = pull[i] / 13 | 0; noise(.05, .06, 520, 3); } draw(i); },
                end: () => { const a = pull[i]; k.tween(420, v => { pull[i] = a * (1 - v); draw(i); }).then(() => a > 20 && k.sfx('drop')); }
            });
        });
        return {
            read: () => range(4, i => DG[TO[i]]).join(''), up: () => X.map((_, i) => pull[i] > PULL * .9 ? DG[TO[i]] : '').join(''),
            wrong: () => Promise.all(hd.map(n => k.shake(n, 5))),
            right: async () => { await k.tween(600, v => X.forEach((_, i) => { if (i < 4) { pull[i] = PULL * v; draw(i); } })); k.burst(200, 60, '#ffd166', 26, 170); await k.wait(700); }
        };
    },

    /* ─── Le labyrinthe ─── */
    labyrinthe(k) {
        const s = k.s, N = 9, Z = 39, O = [24.5, 44], R = seeded(k.level.seed), open = new Set(), key = (a, b) => Math.min(a, b) + '-' + Math.max(a, b);
        const seen = new Set([72]), st = [72];          // arbre couvrant : un seul chemin relie deux cases
        while (st.length) {
            const c = st.at(-1), n = [[-1, 0], [0, 1], [1, 0], [0, -1]].map(([a, b]) => [(c / N | 0) + a, c % N + b]).filter(([r, q]) => r >= 0 && q >= 0 && r < N && q < N && !seen.has(r * N + q));
            if (!n.length) { st.pop(); continue; }
            const [r, q] = n[R() * n.length | 0], m = r * N + q; open.add(key(c, m)); seen.add(m); st.push(m);
        }
        const C = c => [O[0] + (c % N + .5) * Z, O[1] + ((c / N | 0) + .5) * Z], can = (a, b) => open.has(key(a, b));
        const from = { 72: -1 }, q = [72]; while (q.length) { const c = q.shift(); for (const m of [c - N, c + 1, c + N, c - 1]) if (can(c, m) && !(m in from)) { from[m] = c; q.push(m); } }
        const path = []; for (let c = 8; c !== -1; c = from[c]) path.unshift(c);
        const dead = range(81, i => i).filter(c => [c - N, c + 1, c + N, c - 1].filter(m => can(c, m)).length === 1 && !path.includes(c));
        const num = {}; [...k.code].forEach((d, i) => { num[path[Math.round(path.length * (i + .7) / (k.code.length + .4))]] = d; }); k.level.decoy.forEach((d, i) => { num[dead[(i * 3 + 1) % dead.length]] = d; });
        k.bg(`<rect width="400" height="440" fill="#1d5a43"/>${range(60, i => `<circle cx="${R() * 400}" cy="${R() * 440}" r="${8 + R() * 14}" fill="${i % 2 ? '#236b4f' : '#184d39'}"/>`).join('')}${VIG}`);
        const wall = []; for (let c = 0; c < 81; c++) { const [x, y] = C(c), h = Z / 2; if (c % N < N - 1 && !can(c, c + 1)) wall.push(`M${x + h} ${y - h}v${Z}`); if (c < 72 && !can(c, c + N)) wall.push(`M${x - h} ${y + h}h${Z}`); }
        const [ax, ay] = C(72), [bx, by] = C(8), E = O[0] + N * Z, B = O[1] + N * Z;
        const rim = `M${O[0]} ${B - Z}V${O[1]}H${E}M${E} ${O[1] + Z}V${B}H${O[0]}`;
        k.add(`<g><rect x="${O[0]}" y="${O[1]}" width="${N * Z}" height="${N * Z}" fill="#e9dcb8"/><path d="${wall.join('')}${rim}" stroke="#0004" stroke-width="13" stroke-linecap="round" fill="none" transform="translate(2 4)"/><path id="tr" fill="none" stroke="#ff8a3c" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" opacity=".75"/>${Object.entries(num).map(([c, d]) => { const [x, y] = C(+c); return digit(d, x, y, 21, 'stroke="#1d3d30" stroke-width="17"'); }).join('')}<path d="${wall.join('')}${rim}" stroke="#2f8a5c" stroke-width="12" stroke-linecap="round" fill="none"/><path d="${wall.join('')}${rim}" stroke="#58b97e" stroke-width="5" stroke-linecap="round" fill="none"/><path d="M${bx + 15} ${by}h17m-8-7 8 7-8 7" stroke="#fff2c4" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>`);
        const hit = k.add('<rect width="400" height="440" fill="#0000"/>'), ball = k.add('<g pointer-events="none"><circle r="11.500" fill="#e2503f"/><circle cx="-3.500" cy="-4" r="3.500" fill="#fff9"/></g>');
        const draw = () => { ball.setAttribute('transform', `translate(${C(s.t.at(-1))})`); k.$('#tr').setAttribute('d', 'M' + [[ax - 26, ay], ...s.t.map(C)].map(at).join('L')); };
        const go = p => {
            for (let i = 0; i < 20; i++) {
                const c = s.t.at(-1), [x, y] = C(c), dx = p.x - x, dy = p.y - y, h = [Math.abs(dx) > Z * .55 && [Math.abs(dx), c + Math.sign(dx)], Math.abs(dy) > Z * .55 && [Math.abs(dy), c + Math.sign(dy) * N]].filter(Boolean).sort((a, b) => b[0] - a[0]).map(v => v[1]).find(m => can(c, m));
                if (h === undefined) return;
                if (h === s.t.at(-2)) s.t.pop(); else s.t.push(h);
                k.sfx('tick'); draw();
            }
        };
        k.drag(hit, { start: go, move: go }); draw();
        return {
            read: () => s.t.at(-1) === 8 ? s.t.map(c => num[c] || '').join('') : '', path, C, len: path.length,
            wrong: () => k.shake(ball, 6),
            right: async () => { const t = s.t; for (let i = 0; i < path.length; i++) { s.t = path.slice(0, i + 1); draw(); await k.wait(18); } s.t = t; k.burst(bx, by, '#ff8a3c'); await k.wait(700); }
        };
    },

    /* ─── Les gobelets ─── */
    gobelets(k) {
        const X = [80, 200, 320], SW = k.level.swaps, ini = k.level.balls, Y = 214;
        k.bg(`<rect width="400" height="440" fill="#174a3c"/><rect y="296" width="400" height="144" fill="#123a30"/><ellipse cx="200" cy="260" rx="230" ry="90" fill="#1f6350"/>${speck(.3)}${VIG}`);
        const bl = ini.map(d => k.add(`<g><circle cy="42" r="30" fill="#fff4dc" stroke="#d8b878" stroke-width="3"/>${digit(d, 0, 42, 34, 'stroke="#7a2030" stroke-width="13"')}</g>`));
        const cp = range(3, () => k.add(`<g><path d="M-34-62h68l14 140q-48 18-96 0z" fill="url(#copper)"/><path d="M-48 78q48 18 96 0l-1-9q-47 17-94 0z" fill="#ffd9bd"/><ellipse cy="-62" rx="34" ry="8" fill="#ffe3cf"/><path d="M-37-30h74M-41 8h82" stroke="#8a4522" stroke-width="3" opacity=".6"/></g>`));
        const bell = k.add(`<g transform="translate(200 378)"><rect x="-86" y="-32" width="172" height="62" rx="18" fill="#0005"/><rect x="-84" y="-34" width="168" height="58" rx="17" fill="#e8b04a"/><rect x="-84" y="-34" width="168" height="24" rx="14" fill="#fff5"/>${txt(0, 4, 'Mélanger', 23, '#3a2408', 'font-weight="800"')}</g>`);
        let at0 = [0, 1, 2], up = 1, busy = false, done = false;                 // at0[i] = place du gobelet i
        const put = (i, x, y, lift) => { cp[i].setAttribute('transform', `translate(${x} ${y - lift * 118})`); bl[i].setAttribute('transform', `translate(${x} ${y})`); bl[i].setAttribute('opacity', lift > .02 ? 1 : 0); };
        const all = () => range(3, i => put(i, X[at0[i]], Y, up));
        const run = async () => {
            if (busy) return; busy = true; k.sfx('pick');
            if (done) { await k.tween(200, v => k.front.setAttribute('opacity', 1 - v)); at0 = [0, 1, 2]; up = 1; all(); await k.tween(200, v => k.front.setAttribute('opacity', v)); await k.wait(700); }
            await k.tween(380, v => { up = 1 - v; all(); }); k.sfx('drop'); await k.wait(260);
            for (const [n, [a, b]] of SW.entries()) {
                const i = at0.indexOf(a), j = at0.indexOf(b), ms = 430 - n * 12; k.sfx('slide');
                bl[i].parentNode.insertBefore(cp[j], cp[range(3, q => q).find(q => q !== i && q !== j)]); bl[i].parentNode.insertBefore(cp[i], bell);
                await k.tween(ms, (_, u) => { const v = u * u * (3 - 2 * u), h = Math.sin(v * Math.PI) * 30; put(i, lerp(X[a], X[b], v), Y + h, 0); put(j, lerp(X[b], X[a], v), Y - h, 0); });
                at0[i] = b; at0[j] = a;
            }
            all(); done = true; busy = false;
        };
        k.tap(bell, run); all();
        const fin = () => { const o = [0, 1, 2]; for (const [a, b] of SW) { const i = o.indexOf(a), j = o.indexOf(b);[o[i], o[j]] = [b, a]; } return X.map((_, p) => ini[o.indexOf(p)]).join(''); };
        return {
            read: fin, idle: () => done && !busy,
            wrong: () => Promise.all(cp.map(n => k.shake(n, 5))),
            right: async () => { while (busy) await k.wait(60); if (!done) { at0 = [0, 1, 2]; for (const [a, b] of SW) { const i = at0.indexOf(a), j = at0.indexOf(b);[at0[i], at0[j]] = [b, a]; } } up = 0; all(); await k.tween(500, v => { up = v; all(); }); k.burst(200, 250, '#ffd166'); await k.wait(700); }
        };
    },

    /* ─── Mots cachés ─── */
    motscaches(k) {
        const s = k.s, G = k.level.grid, Z = 43, O = [28, 26], C = ([r, c]) => [O[0] + (c + .5) * Z, O[1] + (r + .5) * Z];
        k.bg(`<rect width="400" height="440" fill="#3a5f7a"/>${speck(.3)}<g filter="url(#sh)"><path d="M14 14l372-4 4 372-374 6z" fill="#efe9da"/></g><g stroke="#0000000d" stroke-width="1">${range(9, i => `<path d="M${O[0] + i * Z} ${O[1]}v${8 * Z}M${O[0]} ${O[1] + i * Z}h${8 * Z}"/>`).join('')}</g>${VIG}`);
        const mk = k.add('<g fill="none" stroke="#ffd23c" stroke-width="31" stroke-linecap="round" opacity=".8"></g>');
        k.add(`<g>${G.map((w, r) => [...w].map((l, c) => txt(C([r, c])[0], C([r, c])[1] + 8.5, l, 24, '#2a3138', 'font-weight="700"')).join('')).join('')}</g>`);
        k.add(`<g transform="translate(200 412)"><path d="M-150 6h270l16-6-16-6h-270z" fill="#ffd23c"/><rect x="-150" y="-6" width="60" height="12" fill="#2a3138"/></g>`);
        const hit = k.add('<rect width="400" height="392" fill="#0000"/>');
        const cell = p => [clamp((p.y - O[1]) / Z | 0, 0, 7), clamp((p.x - O[0]) / Z | 0, 0, 7)];
        const line = ([a, b]) => `<path d="M${at(C(a))}L${at(C(b)[0] === C(a)[0] && C(b)[1] === C(a)[1] ? [C(b)[0] + .1, C(b)[1]] : C(b))}"/>`;
        const between = ([a, b]) => { const n = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])); return range(n + 1, i => [a[0] + Math.sign(b[0] - a[0]) * i, a[1] + Math.sign(b[1] - a[1]) * i]); };
        let from, cur;
        const draw = () => { mk.innerHTML = s.m.map(line).join('') + (cur ? line(cur) : ''); };
        k.drag(hit, {
            start: p => { from = cell(p); cur = null; },
            move: p => {
                const t = cell(p); let dr = t[0] - from[0], dc = t[1] - from[1]; const n = Math.max(Math.abs(dr), Math.abs(dc)); if (!n) { cur = null; return draw(); }
                const a = Math.round(Math.atan2(dr, dc) / Math.PI * 4) * Math.PI / 4; dr = Math.round(Math.sin(a)); dc = Math.round(Math.cos(a));   // une des huit directions
                let m = n; while (m && (from[0] + dr * m < 0 || from[0] + dr * m > 7 || from[1] + dc * m < 0 || from[1] + dc * m > 7)) m--;
                cur = m ? [from, [from[0] + dr * m, from[1] + dc * m]] : null; draw();
            },
            end: (p, tap) => { if (cur && !tap) { s.m.push(cur); k.sfx('slide'); } else { const n = s.m.length; s.m = s.m.filter(l => !between(l).some(q => q[0] === from[0] && q[1] === from[1])); if (s.m.length < n) k.sfx('tick'); } cur = null; draw(); }
        });
        draw();
        return {
            read: () => s.m.map(l => between(l).map(([r, c]) => G[r][c]).join('')).join(' '), C,
            wrong: () => k.shake(mk, 5),
            right: async () => { k.burst(200, 198, '#ffd23c', 28, 170); await k.wait(850); }
        };
    },

    /* ─── Champ de tulipes ─── */
    ballon(k) {
        const s = k.s, R = seeded(19), F = ['01110100011000110001100011000101110', '00100011000010000100001000010001110', '01110100010000100010001000100011111', '11110000010000101110000010000111110', '00010001100101010010111110001000010', '11111100001111000001000011000101110', '00110010001000011110100011000101110', '11111000010001000100010000100001000', '01110100011000101110100011000101110', '01110100011000101111000010001001100'];
        const CX = 41, CY = 31, ink = (x, y) => { const g = (x - 2) / 11 | 0, u = (x - 2) % 11 / 2 | 0, v = (y - 8) / 2 | 0; return x >= 2 && y >= 8 && g < 3 && u < 5 && v < 7 && F[k.code[g]][v * 5 + u] === '1'; };
        k.bg('<rect width="400" height="440" fill="#4f8f4a"/>');
        k.add(`<defs><clipPath id="vw"><rect width="400" height="440" rx="16"/></clipPath><symbol id="tu" viewBox="-6 -6 12 12" overflow="visible"><ellipse cx="1" cy="2.500" rx="5" ry="3.500" fill="#0003"/><path d="M0 5V0M0 5q-4-1-4-4M0 5q4-1 4-4" stroke="#2f6b30" stroke-width="1.200" fill="none"/><path d="M-3.600 0q-1-5 .8-5.800L-1-3.600 0-6l1 2.400 2.800-2.200Q4.600-5 3.600 0 2 2 0 2t-3.600-2z"/></symbol></defs>
            <g clip-path="url(#vw)"><g id="fld"><rect x="-30" y="-30" width="460" height="500" fill="#58a052"/>${range(CY, y => `<path d="M-30 ${15 + y * 13.4}h460" stroke="#4a8c45" stroke-width="5"/>`).join('')}${range(CY, y => range(CX, x => { const X = 9 + x * 9.6 + (R() - .5) * 3, Y = 13 + y * 13.4 + (R() - .5) * 3, on = ink(x, y); return `<use href="#tu" x="${(X - 5.6).toFixed(1)}" y="${(Y - 5.6).toFixed(1)}" width="11.200" height="11.200" fill="${on ? ['#c21f3a', '#b0182f', '#d02c46'][R() * 3 | 0] : ['#ffe08a', '#ffd3df', '#fff0c0'][R() * 3 | 0]}"/>`; }).join('')).join('')}</g><g id="cl" fill="#fff"></g></g>`);
        k.add(`<g><g filter="url(#sh)"><rect x="342" y="26" width="46" height="388" rx="23" fill="#3a2a22e6"/><rect x="361" y="54" width="8" height="332" rx="4" fill="#120b08"/></g>${range(6, i => `<path d="M351 ${60 + i * 64}h28" stroke="#caa06a" stroke-width="2"/>`).join('')}</g>`);
        const lv = k.add(`<g><rect x="326" y="-40" width="74" height="80" fill="#0000"/><g filter="url(#shS)"><path d="M365-34q24 0 24 24 0 15-15 28h-18q-15-13-15-28 0-24 24-24z" fill="#e2503f"/><path d="M365-34q9 0 9 24 0 15-5 28h-8q-5-13-5-28 0-24 9-24z" fill="#ffd166"/><path d="M357 20l2 6h12l2-6" stroke="#3a2418" stroke-width="2" fill="none"/><rect x="357" y="26" width="16" height="10" rx="2" fill="#8a5a30"/></g></g>`);
        const clouds = range(7, () => [R() * 400, R() * 440, .7 + R() * .8, R() * 9]);
        const zoom = () => lerp(9, 1, 1 - (1 - s.h) ** 2.4);
        const draw = () => {
            const z = zoom(), m = 200 / z; s.x = clamp(s.x, m, 400 - m); s.y = clamp(s.y, 220 / z, 440 - 220 / z);
            k.$('#fld').setAttribute('transform', `translate(200 220) scale(${z.toFixed(3)}) translate(${-s.x.toFixed(2)} ${-s.y.toFixed(2)})`);
            lv.setAttribute('transform', `translate(0 ${386 - s.h * 332})`);
        };
        k.loop(t => { const o = clamp(1 - Math.abs(s.h - .45) / .28, 0, .8); k.$('#cl').innerHTML = o ? clouds.map(([x, y, z, q]) => `<g transform="translate(${((x + t * 9 + q * 40) % 560 - 80).toFixed(1)} ${y.toFixed(1)}) scale(${z})" opacity="${o}"><ellipse rx="60" ry="20"/><ellipse cx="-20" cy="-13" rx="28" ry="20"/><ellipse cx="20" cy="-10" rx="34" ry="22"/></g>`).join('') : ''; }, 24);
        let o, h0;
        k.drag(k.$('#fld'), { start: () => { o = [s.x, s.y]; }, move: (p, d) => { const z = zoom(); s.x = o[0] - d.x / z; s.y = o[1] - d.y / z; draw(); }, end: () => { s.x = Math.round(s.x * 10) / 10; s.y = Math.round(s.y * 10) / 10; draw(); } });
        k.drag(lv, { start: () => { h0 = s.h; noise(.5, .1, 700, .5); }, move: (p, d) => { s.h = Math.round(clamp(h0 - d.y / 332, 0, 1) * 1000) / 1000; draw(); } });
        draw();
        return {
            read: () => zoom() < 1.25 ? k.code : '',
            wrong: () => k.shake(k.$('#fld'), 8),
            right: async () => { const a = s.h; await k.tween(700, v => { s.h = lerp(a, 1, v); draw(); }); k.burst(180, 200, '#ffd166', 30, 180); await k.wait(700); }
        };
    },

    /* ─── Avant, après ─── */
    differences(k) {
        const s = k.s, T = k.level.tags, XS = [78, 200, 322], YS = [128, 252, 376];
        k.bg(`<rect width="400" height="440" fill="#3b4a5a"/>${VIG}`);
        const OBJ = [
            v => `<path d="M-4 0V-34M-20 0h40" stroke="#5a4632" stroke-width="6" stroke-linecap="round"/><path d="M-24-34h48l-12-36h-24z" fill="#f0b04a"/>`,
            v => `<g stroke="#0003" stroke-width="1.500"><rect x="-32" y="-14" width="64" height="14" rx="2" fill="#3f8fd0"/><rect x="-28" y="-27" width="54" height="13" rx="2" fill="#e2503f"/><rect x="-32" y="-41" width="60" height="14" rx="2" fill="#48b36a"/>${v ? '' : '<rect x="-24" y="-53" width="50" height="12" rx="2" fill="#f0c04a"/>'}</g>`,
            v => `<path d="M-14 0h28l5-30h-38z" fill="#c8693f"/><path d="M0-30q-26-8-28-34 22 2 28 26-2-30 10-40 14 18-4 42 8-18 24-18-4 22-30 24z" fill="#3f9a56"/>`,
            v => `<circle cy="-34" r="34" fill="#8a5a30"/><circle cy="-34" r="27" fill="#fffaf0"/>${range(12, i => `<path d="M0-56v4" transform="rotate(${i * 30} 0 -34)" stroke="#333" stroke-width="2"/>`).join('')}<path d="M0-34v-20" transform="rotate(${v ? 0 : 90} 0 -34)" stroke="#222" stroke-width="3" stroke-linecap="round"/><path d="M0-34v-13" transform="rotate(120 0 -34)" stroke="#222" stroke-width="4" stroke-linecap="round"/>`,
            v => `<rect x="-24" y="-68" width="48" height="66" rx="3" fill="#6b4a8a"/><rect x="-18" y="-62" width="36" height="54" fill="#bfe3f0"/><path d="M-18-22l14-20 10 12 6-6 6 14v14h-36z" fill="#4a8a5a"/><circle cx="8" cy="-52" r="5" fill="#ffd84a"/>`,
            v => `<path d="M-16 0q-14-30 6-42l-4-18h28l-4 18q20 12 6 42z" fill="#5fb0b8"/><path d="M-20-22q20 10 40 0" stroke="#fff" stroke-width="4" fill="none"/>`,
            v => `<path d="M-22 0v-36h40V0z" fill="#f3ead2"/><path d="M${v ? '-22-28h-8q-8 0-8 9t8 9h8' : '18-28h8q8 0 8 9t-8 9h-8'}" stroke="#f3ead2" stroke-width="6" fill="none"/><path d="M-12-46q6-6 0-12M2-46q6-6 0-12" stroke="#fff8" stroke-width="3" fill="none"/><path d="M-10-22q8-10 8 0 0-10 8 0-1 8-8 12-7-4-8-12z" fill="#e2503f"/>`,
            v => `<path d="M-20 0h40M0 0v-12" stroke="#8a5a30" stroke-width="7" stroke-linecap="round"/><circle cy="-38" r="26" fill="#4a8fd0"/><path d="M-18-52q14-8 18 4t-10 12 -12-6zM4-34q14-4 16 6t-14 10z" fill="#58b368"/><path d="M-24-60a34 34 0 0 1 48 0" stroke="#8a5a30" stroke-width="4" fill="none"/>`,
            v => `<path d="M-14 0q-6-34 10-40l-4-14 9 7h8l9-7-3 16q14 14 4 38z" fill="#4a4a55"/><path d="M14-4q26 2 20-26" stroke="#4a4a55" stroke-width="7" fill="none" stroke-linecap="round"/><circle cx="1" cy="-38" r="2" fill="#ffe04a"/><circle cx="10" cy="-38" r="2" fill="#ffe04a"/>`
        ];
        const scene = v => `<rect width="400" height="440" fill="${v ? '#d9b896' : '#cfae8c'}"/><g>${range(8, i => `<path d="M${i * 54} 0h24v440h-24z" fill="#fff" opacity=".1"/>`).join('')}</g>${YS.map(y => `<rect x="14" y="${y}" width="372" height="12" fill="#7a4f2a"/><rect x="14" y="${y + 12}" width="372" height="6" fill="#0003"/>`).join('')}${OBJ.map((f, i) => { const x = XS[i % 3], y = YS[i / 3 | 0]; return `<g transform="translate(${x} ${y})">${f(v && k.level.diff.includes(i))}</g><g transform="translate(${x} ${y + 8})"><rect x="-14" y="-6" width="28" height="22" rx="4" fill="#fffaf0" stroke="#7a4f2a" stroke-width="1.500"/>${digit(T[i], 0, 5, 14, 'stroke="#33261a" stroke-width="15"')}</g>`; }).join('')}`;
        k.add(`<defs><clipPath id="cw"><rect width="400" height="440" rx="14"/></clipPath><clipPath id="cb"><rect id="cbr" y="0" width="400" height="440"/></clipPath></defs><g></g>`);
        k.add(`<g clip-path="url(#cw)">${scene(0)}<g clip-path="url(#cb)">${scene(1)}</g></g>`);
        const lab = (x, t) => `<g><rect x="${x - 38}" y="10" width="76" height="26" rx="13" fill="#000a"/>${txt(x, 28.5, t, 14, '#fff', 'font-weight="700"')}</g>`;
        const hd = k.add(`<g><rect x="-34" width="68" height="440" fill="#0000"/><path d="M0 0v440" stroke="#fff" stroke-width="4"/><g filter="url(#shS)"><circle cy="226" r="22" fill="#fff"/><path d="M-6 218l-8 8 8 8M6 218l8 8-8 8" stroke="#33404c" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>${lab(-46, 'Avant')}${lab(46, 'Après')}</g>`);
        const draw = () => { hd.setAttribute('transform', `translate(${s.x} 0)`); k.$('#cbr').setAttribute('x', s.x); };
        let x0;
        k.drag(hd, { start: () => { x0 = s.x; }, move: (p, d) => { s.x = Math.round(clamp(x0 + d.x, 0, 400)); draw(); } });
        draw();
        return {
            read: () => [...k.level.diff].map(i => T[i]).join(''),
            wrong: () => k.shake(hd, 8),
            right: async () => { k.level.diff.forEach(i => k.burst(XS[i % 3], YS[i / 3 | 0] - 30, '#ffd166', 14, 70)); await k.wait(900); }
        };
    },

    /* ─── L'aquarium ─── */
    poissons(k) {
        const R = seeded(5), NB = [...k.code].map(Number), TOP = 74, BOT = 330;
        k.bg(`<rect width="400" height="440" fill="#12303f"/><rect x="8" y="58" width="384" height="290" rx="12" fill="#1f7fa0"/><rect x="8" y="58" width="384" height="120" rx="12" fill="#3aa5c4" opacity=".5"/>${range(5, i => `<path d="M${40 + i * 76} 60l-30 280h34l20-280z" fill="#fff" opacity=".06"/>`).join('')}<path d="M8 326q60-16 130-4t140-4 114 2v16q0 12-12 12H20q-12 0-12-12z" fill="#d9bf84"/>${speck(.2)}`);
        const art = [
            c => `<path d="M-18 0q14-16 34 0-20 16-34 0z" fill="#ff8a2a"/><path d="M-15 0l-13-9v18z" fill="#ff6a1a"/><path d="M-4-7v14M5-7.500v15" stroke="#fff" stroke-width="3.500"/><circle cx="11" cy="-2" r="1.800" fill="#111"/>`,
            c => `<path d="M-14 0Q0-20 18 0 0 20-14 0z" fill="#ffe04a"/><path d="M-12 0l-11-12 2 12-2 12z" fill="#f0b81a"/><path d="M0-11q-4-10-10-12M0 11q-4 10-10 12" stroke="#f0b81a" stroke-width="3" fill="none"/><circle cx="10" cy="-3" r="1.800" fill="#111"/>`,
            c => `<path d="M-20 0q20-8 42 0-22 8-42 0z" fill="#8ad0ff"/><path d="M-17 0l-11-6v12z" fill="#5a9ae0"/><path d="M-12 0h26" stroke="#e8365a" stroke-width="2.500"/><circle cx="16" cy="-1" r="1.500" fill="#111"/>`
        ];
        k.add(`<g><g filter="url(#shS)"><path d="M92 6h216v44H92z" fill="url(#woodM)"/></g>${range(3, i => `<g transform="translate(${134 + i * 66} 28)"><g transform="scale(1.050)">${art[i]()}</g></g>${i < 2 ? `<path d="M${163 + i * 66} 28h8" stroke="#fff6dc" stroke-width="3"/>` : ''}`).join('')}</g>`);
        const wt = k.add('<g></g>'), plant = (x, h) => range(4, i => `<path d="M${x + i * 7} 336q-12-${h / 3} 0-${h * .6}t${i % 2 ? 6 : -6}-${h * .4}" stroke="${i % 2 ? '#2f8f56' : '#237546'}" stroke-width="6" fill="none" stroke-linecap="round"/>`).join('');
        const fs = NB.flatMap((n, sp) => range(n, i => ({ sp, i, x: 40 + R() * 320, y: TOP + 20 + R() * (BOT - TOP - 40), vx: (R() < .5 ? -1 : 1) * (26 + R() * 30), vy: 0, tx: 0, ty: 0, next: 0, f: 1, n: null })));
        fs.sort(() => R() - .5).forEach(f => { f.n = k.add(`<g>${art[f.sp]()}</g>`, wt); });
        k.add(`<g pointer-events="none">${plant(40, 120)}${plant(330, 150)}${plant(196, 80)}<rect x="8" y="58" width="384" height="290" rx="12" fill="none" stroke="#bfe6f2" stroke-width="6" opacity=".7"/><path d="M24 76v90" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".35"/></g>`);
        let lure = null;
        range(3, i => {
            const H = [92 + i * 108, 396], n = k.add(`<g><circle r="40" fill="#0000"/><g filter="url(#shS)"><path d="M-24-22h48v44q-24 9-48 0z" fill="${['#c8502a', '#c79a1a', '#3a78b8'][i]}"/><ellipse cy="-22" rx="24" ry="7" fill="#e8edf0"/>${range(5, j => `<circle cx="${-12 + j * 6}" cy="-22" r="1.500" fill="#445"/>`).join('')}<rect x="-20" y="-10" width="40" height="24" rx="4" fill="#fff"/></g><g transform="translate(0 2) scale(.72)">${art[i]()}</g></g>`);
            const put = (x, y) => n.setAttribute('transform', `translate(${x} ${y})`); let q = H;
            k.drag(n, { start: () => { n.parentNode.append(n); k.sfx('pick'); }, move: (p, d) => { q = [clamp(H[0] + d.x, 30, 370), clamp(H[1] + d.y, 66, 410)]; put(...q); const w = q[1] < 330; if (w && !lure) noise(.2, .05, 3000, 2); lure = w ? { sp: i, x: clamp(q[0], 80, 320), y: clamp(q[1] + 52, 126, 250) } : null; }, end: () => { lure = null; const a = q; q = H; k.tween(260, v => put(lerp(a[0], H[0], v), lerp(a[1], H[1], v))); k.sfx('drop'); } });
            put(...H);
        });
        k.loop((t, dt) => {
            for (const f of fs) {
                let tx, ty, sp = 46;
                if (lure && lure.sp === f.sp) { const c = f.i % 4, r = f.i / 4 | 0, n = Math.min(4, NB[f.sp] - r * 4); tx = lure.x + (c - (n - 1) / 2) * 48; ty = lure.y + r * 34; sp = 190; }
                else { if (t > f.next) { f.next = t + 2 + R() * 4; f.tx = 30 + R() * 340; f.ty = TOP + 10 + R() * (BOT - TOP - 24); } tx = f.tx; ty = f.ty; }
                const dx = tx - f.x, dy = ty - f.y, d = Math.hypot(dx, dy), v = Math.min(sp, d * 3), g = Math.min(1, dt * 3.5);
                f.vx += ((d ? dx / d : 0) * v - f.vx) * g; f.vy += ((d ? dy / d : 0) * v * .7 - f.vy) * g; f.x += f.vx * dt; f.y += f.vy * dt; if (Math.abs(f.vx) > 5) f.f = Math.sign(f.vx);
                f.n.setAttribute('transform', `translate(${f.x.toFixed(1)} ${(f.y + Math.sin(t * 3 + f.i) * 1.5).toFixed(1)}) scale(${f.f} 1) rotate(${clamp(f.vy * .4, -18, 18).toFixed(0)})`);
            }
        }, 40);
        return {
            read: () => NB.map((_, sp) => fs.filter(f => f.sp === sp).length).join(''),
            wrong: async () => { fs.forEach((f, i) => { f.vx = (i % 2 ? 1 : -1) * 260; f.next = 0; }); await k.wait(600); },
            right: async () => { k.burst(200, 200, '#ffe04a', 28, 170); await k.wait(850); }
        };
    },

    /* ─── Faces cachées ─── */
    dessous(k) {
        const s = k.s, PIP = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]] };
        // dé standard : normale, puis deux axes de la face ; les faces opposées totalisent 7
        const FACE = [[1, [0, -1, 0], [1, 0, 0], [0, 0, 1]], [6, [0, 1, 0], [1, 0, 0], [0, 0, -1]], [2, [0, 0, 1], [1, 0, 0], [0, 1, 0]], [5, [0, 0, -1], [-1, 0, 0], [0, 1, 0]], [3, [1, 0, 0], [0, 0, -1], [0, 1, 0]], [4, [-1, 0, 0], [0, 0, 1], [0, 1, 0]]];
        const mul = (a, b) => range(9, i => a[(i / 3 | 0) * 3] * b[i % 3] + a[(i / 3 | 0) * 3 + 1] * b[3 + i % 3] + a[(i / 3 | 0) * 3 + 2] * b[6 + i % 3]);
        const ap = (m, v) => [0, 3, 6].map(i => m[i] * v[0] + m[i + 1] * v[1] + m[i + 2] * v[2]);
        const rx = a => [1, 0, 0, 0, Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a)], ry = a => [Math.cos(a), 0, Math.sin(a), 0, 1, 0, -Math.sin(a), 0, Math.cos(a)], rz = a => [Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a), 0, 0, 0, 1];
        const cube = (m, h, c) => FACE.map(([n, N, U, V]) => { const w = ap(m, N); if (w[2] <= .02) return ''; const u = ap(m, U), v = ap(m, V); return `<g transform="matrix(${[u[0] * h, u[1] * h, v[0] * h, v[1] * h, w[0] * h, w[1] * h].map(z => z.toFixed(2)).join(' ')})"><rect x="-1" y="-1" width="2" height="2" rx=".2" fill="${c}" stroke="#0004" stroke-width=".05"/><rect x="-1" y="-1" width="2" height="2" rx=".2" fill="${w[1] < -.3 ? '#fff' : '#000'}" opacity="${w[1] < -.3 ? .14 : (.3 - w[2] * .25).toFixed(2)}"/>${PIP[n].map(([a, b]) => `<circle cx="${a * .52}" cy="${b * .52}" r=".18" fill="#fff"/>`).join('')}</g>`; }).join('');
        const view = mul(rx(-.62), ry(-.62)), UP = { 1: rx(0), 6: rx(Math.PI), 2: rx(Math.PI / 2), 5: rx(-Math.PI / 2), 3: rz(-Math.PI / 2), 4: rz(Math.PI / 2) };
        k.bg(`${wood('woodD', 'H', .5)}<rect x="0" y="262" width="400" height="178" fill="#1d4d3c"/><path d="M0 262h400" stroke="#c89a4a" stroke-width="6"/>${speck(.3)}${VIG}`);
        const col = ['#c8383f', '#2f6fb8', '#2f8f5a', '#7a4aa8'];
        k.add(`<g>${range(4, i => { const x = 62 + i * 92, t = 7 - k.code[i]; return `<ellipse cx="${x}" cy="172" rx="44" ry="16" fill="#e9dcae" opacity=".9"/><path d="M${x - 40} 178q10 12 18 2t18 4 20-3 22-5" fill="#e9dcae" opacity=".9"/><g transform="translate(${x} 134)">${cube(mul(view, UP[t]), 25, col[i])}</g><path d="M${x} 236v-30m-9 10 9-10 9 10" stroke="#ffd166" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`; }).join('')}</g>`);
        const die = k.add('<g><g></g><circle r="74" fill="#0000"/></g>'), dg = die.firstChild; die.setAttribute('transform', 'translate(200 350)');
        const draw = () => { dg.innerHTML = `<ellipse cy="52" rx="56" ry="12" fill="#0005"/>` + cube(s.m, 40, '#f0a030'); };
        let m0;
        k.drag(die, { start: () => { m0 = s.m; k.sfx('pick'); }, move: (p, d) => { s.m = mul(mul(ry(d.x / 62), rx(-d.y / 62)), m0).map(v => Math.round(v * 1e4) / 1e4); draw(); }, end: () => k.sfx('drop') });
        draw();
        return {
            read: () => k.code, topOf: i => 7 - k.code[i], facing: () => FACE.map(f => [ap(s.m, f[1])[2], f[0]]).sort((a, b) => b[0] - a[0])[0][1],
            wrong: () => k.shake(die, 8),
            right: async () => { const m = s.m; await k.tween(800, v => { s.m = mul(ry(v * 6.283), m); draw(); }); s.m = m; draw(); k.burst(200, 150, '#ffd166', 26, 170); await k.wait(500); }
        };
    },

    /* ─── Le bassin ─── */
    bassin(k) {
        const s = k.s, REST = k.level.rest, HOME = [[62, 62], [154, 62], [246, 62], [338, 62]], TOP = 146;
        k.bg(`<rect width="400" height="440" fill="#26343a"/>${range(6, i => `<path d="M${i * 80 - 40} 0h40v440h-40z" fill="#ffffff08"/>`).join('')}<rect y="100" width="400" height="12" fill="url(#woodM)"/>${VIG}`);
        k.add(`<g><path d="M44 126h312v292H44z" fill="#ffffff14"/><rect x="50" y="${TOP + 14}" width="300" height="78" fill="#f0c84a" opacity=".62"/><rect x="50" y="${TOP + 92}" width="300" height="88" fill="#4aa8d8" opacity=".66"/><rect x="50" y="${TOP + 180}" width="300" height="88" fill="#a8384a" opacity=".78"/><path d="M50 ${TOP + 14}h300" stroke="#fff6" stroke-width="3"/><path d="M50 ${TOP + 92}h300M50 ${TOP + 180}h300" stroke="#fff3" stroke-width="2"/></g>`);
        const skin = [['#e8dcc0', '#b89a68', '<path d="M-20-8q20 8 40 0M-22 8q22 8 44 0" stroke="#b89a6888" stroke-width="3" fill="none"/>'], ['#c9ced3', '#6b7683', '<path d="M-16-16q12-8 24-4" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round"/>'], ['#8fd0a0', '#3f8a58', '<path d="M-22 0a22 22 0 0 1 44 0" fill="#fff3"/>'], ['#e88a9a', '#a83a50', '<path d="M-18-12q10-10 20-8" stroke="#fff8" stroke-width="5" fill="none" stroke-linecap="round"/>']];
        const bs = range(4, i => k.add(`<g><circle r="40" fill="#0000"/><circle r="28" fill="${skin[i][0]}" stroke="${skin[i][1]}" stroke-width="4"/>${skin[i][2]}${digit(k.level.nums[i], 0, 0, 32, 'stroke="#22282e" stroke-width="14"')}</g>`));
        k.add(`<g pointer-events="none"><path d="M44 126v280q0 12 12 12h288q12 0 12-12V126" fill="none" stroke="#dcefF5" stroke-width="7" opacity=".75"/><path d="M62 170v190" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".25"/></g>`);
        const put = (i, y = s.b[i][1]) => bs[i].setAttribute('transform', `translate(${s.b[i][0]} ${y})`), run = {};
        // la bille rejoint la couche qui la porte : frottement et léger rebond
        const sink = i => {
            const inTank = s.b[i][1] > 96, to = inTank ? REST[i] : HOME[i][1], a = [...s.b[i]], x = inTank ? clamp(a[0], 84, 316) : HOME[i][0], id = run[i] = {};
            s.b[i] = [x, to]; k.save(true); if (inTank && a[1] < TOP + 14) noise(.18, .12, 900, .8);
            k.tween(300 + Math.abs(to - a[1]) * 4.5, (_, u) => { if (run[i] !== id) return; const e = 1 - Math.exp(-5 * u) * Math.cos(9 * u); bs[i].setAttribute('transform', `translate(${lerp(a[0], x, Math.min(1, u * 5))} ${lerp(a[1], to, u < 1 ? e : 1)})`); }, t => t);
        };
        range(4, i => { let o; put(i); k.drag(bs[i], { start: () => { run[i] = 0; o = [...s.b[i]]; k.sfx('pick'); }, move: (p, d) => { s.b[i] = [Math.round(clamp(o[0] + d.x, 30, 370)), Math.round(clamp(o[1] + d.y, 40, 384))]; put(i); }, end: () => sink(i) }); });
        return {
            read: () => s.b.every(b => b[1] > 120) ? range(4, i => i).sort((a, b) => s.b[a][1] - s.b[b][1]).map(i => k.level.nums[i]).join('') : '',
            wrong: () => Promise.all(bs.map(n => k.shake(n, 5))),
            right: async () => { k.burst(200, 280, '#fff', 30, 170); await k.wait(850); }
        };
    }
};
