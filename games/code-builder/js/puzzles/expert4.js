import { digit, txt, clamp, lerp, mod, polar, range, seeded, wood, speck, VIG, tone, noise, RAD } from '../core/kit.js';

const B = 'font-weight="800"', S = 'font-weight="600"', at = a => a.map(v => +v.toFixed(1)).join(' ');
const dots = (n, x, y, r, gap, c) => range(n, j => `<circle cx="${x + (j - (n - 1) / 2) * gap}" cy="${y}" r="${r}" fill="${c}"/>`).join('');
// panneau qui s'ouvre sur le code quand l'épreuve est réussie
const vault = (k, x, y, w, h, ok) => {
    const n = k.add(`<g><g filter="url(#shS)"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="11" fill="#c89a4a"/></g><rect x="${x + 7}" y="${y + 7}" width="${w - 14}" height="${h - 14}" rx="6" fill="#17110c"/><g class="c"></g><g class="d"><rect x="${x + 7}" y="${y + 7}" width="${w - 14}" height="${h - 14}" rx="6" fill="#8a5a30"/><path d="M${x + w / 2} ${y + 7}v${h - 14}" stroke="#5a3418" stroke-width="3"/><circle cx="${x + w / 2 - 9}" cy="${y + h / 2}" r="3.500" fill="#ffd87a"/><circle cx="${x + w / 2 + 9}" cy="${y + h / 2}" r="3.500" fill="#ffd87a"/></g></g>`), c = n.querySelector('.c'), d = n.querySelector('.d'), z = Math.min(h - 26, 46), L = k.code.length;
    const set = v => { c.innerHTML = v ? [...k.code].map((q, i) => digit(q, x + w / 2 + (i - (L - 1) / 2) * z * .92, y + h / 2, z, 'stroke="#ffd87a" stroke-width="14"')).join('') : ''; d.setAttribute('transform', `translate(${x + w / 2} 0) scale(${1 - v} 1) translate(${-x - w / 2} 0)`); }; let on = ok; set(ok ? 1 : 0);
    return async v => { if (v === on) return; on = v; noise(.45, .09, 480, .7); await k.tween(520, u => set(v ? u : 1 - u)); set(v ? 1 : 0); };
};

export default {
    /* ─── Les allumettes ─── */
    nim(k) {
        const s = k.s, ST = k.level.start.r, X = (r, i) => 200 + (i - (ST[r] - 1) / 2) * 44, Y = r => 74 + r * 88;
        k.bg(`<rect width="400" height="440" fill="#5a2f2a"/>${range(9, i => `<path d="M${i * 52} 0v440" stroke="#643630" stroke-width="22"/>`).join('')}${speck(.35)}${VIG}<g filter="url(#sh)"><rect x="20" y="22" width="360" height="284" rx="14" fill="#2f5a48"/></g><rect x="30" y="32" width="340" height="264" rx="9" fill="none" stroke="#3f7560" stroke-width="3"/>`);
        const open = vault(k, 20, 322, 156, 60, s.w), ns = ST.map((n, r) => range(n, i => k.add(`<g><rect x="-22" y="-42" width="44" height="84" fill="#0000"/><g filter="url(#shS)"><rect x="-4.500" y="-26" width="9" height="62" rx="2" fill="#f0d8a8"/></g><ellipse cy="-28" rx="7.500" ry="10" fill="#d8342a"/></g>`)));
        let sel = [-1, 0], busy = false; const left = () => s.r.reduce((a, b) => a + b, 0);
        const draw = () => ns.forEach((l, r) => l.forEach((n, i) => { n.style.display = i < s.r[r] ? '' : 'none'; n.setAttribute('transform', `translate(${X(r, i)} ${Y(r) - (sel[0] === r && i >= s.r[r] - sel[1] ? 14 : 0)})`); n.setAttribute('opacity', 1); })), msg = t => { k.$('#ms').innerHTML = txt(290, 412, t, 15, '#ffe0c0', S); };
        k.add('<g id="ms"></g>');
        const bt = k.add(`<g transform="translate(286 352)"><rect x="-98" y="-32" width="196" height="64" fill="#0000"/><g filter="url(#shS)"><rect class="b" x="-92" y="-26" width="184" height="52" rx="26"/></g><g class="t"></g></g>`), btn = () => { bt.querySelector('.b').setAttribute('fill', sel[1] ? '#e2602a' : '#7a5a50'); bt.querySelector('.t').innerHTML = txt(0, 7, sel[1] ? `Retirer ${sel[1]}` : 'Choisis', 19, '#fff', B); };
        const take = async (r, n) => { const l = range(n, j => s.r[r] - 1 - j); s.r[r] -= n; k.save(true); await k.tween(360, v => l.forEach(i => { ns[r][i].setAttribute('transform', `translate(${X(r, i)} ${Y(r) - 14 - 60 * v})`); ns[r][i].setAttribute('opacity', 1 - v); })); k.sfx('drop'); draw(); };
        // le gardien joue sans faute : il ramène toujours les rangées à l'équilibre quand c'est possible
        const reply = () => { const x = s.r.reduce((a, b) => a ^ b); if (x) for (let r = 0; r < s.r.length; r++) if ((s.r[r] ^ x) < s.r[r]) return [r, s.r[r] - (s.r[r] ^ x)]; const r = s.r.indexOf(Math.max(...s.r)); return [r, 1]; };
        const reset = async t => { msg(t); await k.wait(1500); s.r = [...ST]; draw(); msg('À toi de commencer.'); };
        ns.forEach((l, r) => l.forEach((n, i) => k.tap(n, () => { if (busy || s.w) return; const c = s.r[r] - i; sel = sel[0] === r && sel[1] === c ? [-1, 0] : [r, c]; k.sfx('tick'); draw(); btn(); })));
        k.tap(bt, async () => {
            if (busy || !sel[1]) return k.sfx('tick'); busy = true; const [r, n] = sel; sel = [-1, 0]; btn(); await take(r, n);
            if (!left()) { s.w = 1; k.save(true); msg('Bien joué.'); await open(1); busy = false; return; }
            msg('Le gardien réfléchit…'); await k.wait(650); const [a, b] = reply(); sel = [a, b]; draw(); await k.wait(420); sel = [-1, 0]; await take(a, b);
            if (!left()) await reset('Il a pris la dernière. On recommence.'); else msg(`Il en a retiré ${b}. À toi.`); busy = false;
        });
        draw(); btn(); msg(s.w ? 'Bien joué.' : 'À toi de commencer.');
        return {
            read: () => s.w ? k.code : '', at: (r, i) => [X(r, i), Y(r)], busy: () => busy, reply,
            wrong: () => Promise.all(ns.flat().map((n, i) => i % 3 ? 0 : k.shake(n, 4))),
            right: async () => { k.burst(98, 352, '#ffd87a', 30, 170); await k.wait(850); }
        };
    },

    /* ─── Le solitaire ─── */
    solitaire(k) {
        const s = k.s, Z = 49, X = i => 200 + (i % 7 - 3) * Z, Y = i => 182 + ((i / 7 | 0) - 3) * Z, OK = range(49, i => i).filter(i => { const x = i % 7, y = i / 7 | 0; return x > 1 && x < 5 || y > 1 && y < 5; });
        k.bg(`<rect width="400" height="440" fill="#3a4a5a"/>${speck(.4)}${VIG}<g filter="url(#sh)"><circle cx="200" cy="182" r="178" fill="url(#woodM)"/></g><circle cx="200" cy="182" r="166" fill="none" stroke="#5a3418" stroke-width="3"/>`);
        k.add(`<g>${OK.map(i => `<circle cx="${X(i)}" cy="${Y(i)}" r="16" fill="#3a1f0c"/><circle cx="${X(i)}" cy="${Y(i) + 1.5}" r="13" fill="#2a1406"/>`).join('')}<circle cx="${X(24)}" cy="${Y(24)}" r="20" fill="none" stroke="#ffd87a" stroke-width="3"/></g>`);
        const win = () => s.b.length === 1 && s.b[0] === 24, open = vault(k, 20, 372, 170, 60, win() ? 1 : 0), lay = k.add('<g></g>'); let ns = [];
        const draw = () => { lay.innerHTML = ''; ns = s.b.map((c, i) => { const n = k.add(`<g transform="translate(${X(c)} ${Y(c)})"><circle r="24" fill="#0000"/><g filter="url(#shS)"><circle r="17" fill="${['#e2503f', '#3f8fd0', '#e8a82a', '#4fae5a'][c % 4]}"/></g><circle cx="-5" cy="-6" r="5" fill="#fff" opacity=".55"/></g>`, lay); let o, q; k.drag(n, { start: () => { o = q = [X(c), Y(c)]; lay.append(n); k.sfx('pick'); }, move: (p, d) => { q = [o[0] + d.x, o[1] + d.y]; n.setAttribute('transform', `translate(${at(q)})`); }, end: async () => {
            const t = OK.find(j => Math.hypot(X(j) - q[0], Y(j) - q[1]) < 26), dx = t === undefined ? 0 : t % 7 - c % 7, dy = t === undefined ? 0 : (t / 7 | 0) - (c / 7 | 0), m = c + (dx + dy * 7) / 2;
            if (t !== undefined && (Math.abs(dx) === 2 && !dy || Math.abs(dy) === 2 && !dx) && !s.b.includes(t) && s.b.includes(m)) { s.h.push([c, t, m]); s.b = s.b.filter(j => j !== c && j !== m); s.b.push(t); k.sfx('drop'); draw(); open(win() ? 1 : 0); }
            else { const f = q; await k.tween(130, v => n.setAttribute('transform', `translate(${at([lerp(f[0], o[0], v), lerp(f[1], o[1], v)])})`)); k.sfx('tick'); }
        } }); return n; }); };
        const bt = k.add(`<g transform="translate(296 402)"><rect x="-92" y="-32" width="184" height="64" fill="#0000"/><g filter="url(#shS)"><rect x="-84" y="-24" width="168" height="48" rx="24" fill="#f3ead2"/></g>${txt(19, 6, 'Annuler un coup', 14, '#3a2a18', B)}<path d="M-56-5h-12a7 7 0 0 0 0 14h6M-58-11l7 6-7 6" transform="translate(-124 0) scale(-1 1)" stroke="#3a2a18" stroke-width="3.500" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>`);
        k.tap(bt, () => { const h = s.h.pop(); if (!h) return k.sfx('tick'); s.b = s.b.filter(j => j !== h[1]); s.b.push(h[0], h[2]); k.sfx('slide'); draw(); open(win() ? 1 : 0); }); draw();
        return {
            read: () => win() ? k.code : '', at: i => [X(i), Y(i)],
            wrong: () => Promise.all(ns.map(n => k.shake(n, 4))),
            right: async () => { k.burst(200, 182, '#ffd87a', 34, 190); await k.wait(850); }
        };
    },

    /* ─── La clôture ─── */
    cloture(k) {
        const s = k.s, CL = k.level.clues, MK = k.level.rows, N = 5, Z = 66, X0 = 44, Y0 = 30, E = [];
        for (let y = 0; y <= N; y++) for (let x = 0; x < N; x++) E.push([x, y, 1]); for (let y = 0; y < N; y++) for (let x = 0; x <= N; x++) E.push([x, y, 0]);
        const mid = i => { const [x, y, h] = E[i]; return [X0 + (x + (h ? .5 : 0)) * Z, Y0 + (y + (h ? 0 : .5)) * Z]; }, id = (x, y, h) => h ? y * N + x : (N + 1) * N + y * (N + 1) + x, round = c => { const x = c % N, y = c / N | 0; return [id(x, y, 1), id(x, y + 1, 1), id(x, y, 0), id(x + 1, y, 0)]; };
        k.bg(`<rect width="400" height="440" fill="#7ab05a"/>${range(60, i => `<path d="M${(i * 83) % 400} ${(i * 59) % 440}l3-10 3 10" stroke="#669a48" stroke-width="2.500" fill="none"/>`).join('')}${speck(.25)}${VIG}`);
        k.add(`<g>${range(25, c => { const x = X0 + (c % N + .5) * Z, y = Y0 + ((c / N | 0) + .5) * Z; return `<rect x="${x - Z / 2 + 3}" y="${y - Z / 2 + 3}" width="${Z - 6}" height="${Z - 6}" rx="8" fill="#94c872"/>${CL[c] === '.' ? '' : txt(x, y + 12, CL[c], 33, '#2f4a1c', B)}`; }).join('')}${MK.map((r, i) => { const y = Y0 + (r + .5) * Z; return `<path d="M10 ${y - 10}l15 10-15 10z" fill="#c8402a"/>${dots(i + 1, 16, y + 20, 2.8, 8, '#c8402a')}`; }).join('')}<g id="fc" pointer-events="none"></g></g>
            <g transform="translate(200 408)" pointer-events="none"><path d="M-104 0h40" stroke="#6b3a1c" stroke-width="9" stroke-linecap="round"/><path d="M-50 0h22m-7-6 7 6-7 6M36 0h22m-7-6 7 6-7 6" stroke="#3f5a2a" stroke-width="3.500" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M-3-7l14 14m0-14L-3 7" stroke="#c8402a" stroke-width="4" stroke-linecap="round"/><path d="M72 0h34" stroke="#3f5a2a" stroke-width="3" stroke-dasharray="3 7" stroke-linecap="round"/></g>`);
        const draw = () => { k.$('#fc').innerHTML = E.map(([x, y, h], i) => { const a = X0 + x * Z, b = Y0 + y * Z, d = h ? `M${a + 8} ${b}h${Z - 16}` : `M${a} ${b + 8}v${Z - 16}`, [u, v] = mid(i); return s.e[i] === '1' ? `<path d="${d}" stroke="#4a2410" stroke-width="12" stroke-linecap="round"/><path d="${d}" stroke="#c8854a" stroke-width="7" stroke-linecap="round"/>` : s.e[i] === '2' ? `<path d="M${u - 6} ${v - 6}l12 12m0-12l-12 12" stroke="#c8402a" stroke-width="3.500" stroke-linecap="round"/>` : `<path d="${d}" stroke="#5f8a42" stroke-width="2.500" stroke-dasharray="3 7" stroke-linecap="round"/>`; }).join('') + range(36, i => `<circle cx="${X0 + (i % 6) * Z}" cy="${Y0 + (i / 6 | 0) * Z}" r="5.500" fill="#4a2410"/>`).join(''); };
        k.tap(k.add('<rect width="400" height="386" fill="#0000"/>'), p => { let b = -1, m = 27; E.forEach((_, i) => { const [x, y] = mid(i), h = E[i][2], d = Math.abs(p.x - x) * (h ? .7 : 1.1) + Math.abs(p.y - y) * (h ? 1.1 : .7); if (d < m) { m = d; b = i; } }); if (b < 0) return; s.e = s.e.slice(0, b) + (+s.e[b] + 1) % 3 + s.e.slice(b + 1); k.sfx('drop'); draw(); }); draw();
        // intérieur : cellules qu'on ne peut pas atteindre depuis le bord sans franchir la clôture
        const inside = on => { const out = new Set(), q = []; const pass = (x, y, dx, dy) => !on(dx ? id(x + (dx > 0 ? 1 : 0), y, 0) : id(x, y + (dy > 0 ? 1 : 0), 1)); for (let i = 0; i < N; i++) for (const [x, y, e] of [[i, 0, id(i, 0, 1)], [i, N - 1, id(i, N, 1)], [0, i, id(0, i, 0)], [N - 1, i, id(N, i, 0)]]) if (!on(e) && !out.has(y * N + x)) { out.add(y * N + x); q.push([x, y]); } for (const [x, y] of q) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = x + a, v = y + b; if (u >= 0 && v >= 0 && u < N && v < N && pass(x, y, a, b) && !out.has(v * N + u)) { out.add(v * N + u); q.push([u, v]); } } return range(25, i => i).filter(i => !out.has(i)); };
        const loop = l => { if (!l.length) return false; const V = {}; l.forEach(i => { const [x, y, h] = E[i]; for (const v of [[x, y], h ? [x + 1, y] : [x, y + 1]]) (V[v] ??= []).push(i); }); if (Object.values(V).some(v => v.length !== 2)) return false; const S = new Set([l[0]]), q = [l[0]]; for (const i of q) Object.values(V).forEach(v => { if (v.includes(i)) v.forEach(j => { if (!S.has(j)) { S.add(j); q.push(j); } }); }); return S.size === l.length; };
        return {
            read: () => { const l = E.map((_, i) => i).filter(i => s.e[i] === '1'); if (!loop(l) || range(25, c => c).some(c => CL[c] !== '.' && round(c).filter(i => l.includes(i)).length !== +CL[c])) return ''; const n = inside(i => l.includes(i)); return MK.map(r => n.filter(c => (c / N | 0) === r).length).join(''); }, mid,
            fence: g => E.map((_, i) => i).filter(i => { const [x, y, h] = E[i], v = (a, b) => a < 0 || b < 0 || a >= N || b >= N ? '0' : g[b * N + a]; return h ? v(x, y - 1) !== v(x, y) : v(x - 1, y) !== v(x, y); }),
            wrong: () => k.shake(k.$('#fc'), 6),
            right: async () => { k.burst(210, 190, '#ffd87a', 34, 190); await k.wait(850); }
        };
    },

    /* ─── La machine à rotors ─── */
    enigma(k) {
        const s = k.s, RT = [[4, 1, 8, 0, 6, 9, 2, 5, 3, 7], [7, 3, 0, 9, 5, 1, 8, 4, 2, 6], [2, 9, 5, 7, 1, 0, 3, 8, 6, 4]], INV = RT.map(r => r.map((_, i) => r.indexOf(i))), RF = [5, 3, 8, 1, 9, 0, 7, 6, 2, 4], COL = ['#3f8fd0', '#4fae5a', '#e2503f'], SX = [84, 184, 284];
        k.bg(`<rect width="400" height="440" fill="#2f2a26"/>${range(9, i => `<path d="M0 ${i * 52}h400" stroke="#352f2a" stroke-width="22"/>`).join('')}${speck(.4)}${VIG}<g filter="url(#sh)"><path d="M12 12h376v262H12z" fill="url(#woodM)"/></g><rect x="24" y="24" width="320" height="104" rx="10" fill="#17130f"/>`);
        k.add(`<g>${SX.map(x => `<rect x="${x - 36}" y="32" width="72" height="88" rx="8" fill="#2a241e" stroke="#4a4036" stroke-width="2.500" stroke-dasharray="6 5"/>`).join('')}<g id="lp"></g><g filter="url(#shS)"><rect x="12" y="284" width="376" height="66" rx="8" fill="#f4e8cc"/></g>${k.level.notes.map((t, i) => txt(200, 304 + i * 19, t, 13.5, '#3a2a18', 'font-weight="700"')).join('')}<g id="tp"></g></g>`);
        // trois rotors à poser, chacun avec sa position réglable ; celui de droite avance à chaque touche
        const ns = k.tokens({ html: i => `<rect x="-34" y="-42" width="68" height="84" fill="#0000"/><g filter="url(#shS)"><rect x="-31" y="-39" width="62" height="78" rx="9" fill="${COL[i]}"/></g>${range(6, j => `<path d="M${-31} ${-32 + j * 13}h7M24 ${-32 + j * 13}h7" stroke="#0004" stroke-width="3"/>`).join('')}<rect x="-19" y="-22" width="38" height="44" rx="6" fill="#fffaf0"/><g class="n"></g>`, home: i => [76 + i * 78, 392], slots: SX.map(x => [x, 76]), a: s.a, r: 50, change: () => face() });
        const face = () => ns.forEach((n, i) => { n.querySelector('.n').innerHTML = txt(0, 12, s.p[i], 33, '#1c1814', B); });
        const ord = () => [0, 1, 2].map(j => s.a.indexOf(j)), run = (o, p, m) => [...m].map(c => { const [a, b, d] = o; p[d] = mod(p[d] + 1, 10); if (!p[d]) { p[b] = mod(p[b] + 1, 10); if (!p[b]) p[a] = mod(p[a] + 1, 10); } let x = +c; for (const i of [d, b, a]) x = mod(RT[i][mod(x + p[i], 10)] - p[i], 10); x = RF[x]; for (const i of [a, b, d]) x = mod(INV[i][mod(x + p[i], 10)] - p[i], 10); return x; }).join('');
        // réglage : petites flèches au-dessus de chaque logement
        SX.forEach((x, j) => [-1, 1].forEach(d => { const n = k.add(`<g transform="translate(${x + d * 22} 144)"><rect x="-21" y="-16" width="42" height="36" fill="#0000"/><g filter="url(#shS)"><rect x="-18" y="-10" width="36" height="24" rx="7" fill="#f4e8cc"/></g><path d="${d < 0 ? 'M-7 2h14' : 'M-7 2h14M0-5v14'}" stroke="#3a2a18" stroke-width="4" stroke-linecap="round"/></g>`); k.tap(n, () => { const i = s.a.indexOf(j); if (i < 0) return k.sfx('tick'); s.p[i] = mod(s.p[i] + d, 10); k.sfx('tick'); face(); }); }));
        const lamp = v => { k.$('#lp').innerHTML = `<circle cx="363" cy="76" r="20" fill="${v === '' ? '#3a332a' : '#ffe27a'}" stroke="#8a5a30" stroke-width="3"/>${v === '' ? '' : txt(363, 86, v, 28, '#3a2408', B)}`; }, tape = () => { k.$('#tp').innerHTML = `<rect x="278" y="360" width="110" height="64" rx="7" fill="#fffdf4"/>${txt(333, 381, 'reçu : ' + k.level.message, 13.5, '#8a3a2a', B)}${txt(333, 411, s.t || '– – – –', 24, '#1c1814', `${B} letter-spacing="3"`)}`; };
        range(10, i => { const d = (i + 1) % 10, x = 52 + (i % 5) * 74, y = 188 + (i / 5 | 0) * 50, n = k.add(`<g transform="translate(${x} ${y})"><rect x="-36" y="-24" width="72" height="48" fill="#0000"/><g class="c"><g filter="url(#shS)"><rect x="-29" y="-19" width="58" height="38" rx="19" fill="#1c1814"/></g><rect x="-25" y="-16" width="50" height="30" rx="15" fill="#3a332a"/>${txt(0, 7, d, 22, '#fffaf0', B)}</g></g>`); k.drag(n, { start: () => { const o = ord(); n.querySelector('.c').setAttribute('transform', 'translate(0 3)'); if (o.includes(-1)) return k.sfx('tick'); const v = run(o, s.p, '' + d); if (s.t.length > 5) s.t = ''; s.t += v; noise(.05, .16, 1500, 1.5); lamp(v); face(); tape(); }, end: () => { n.querySelector('.c').removeAttribute('transform'); lamp(''); } }); });
        k.tap(k.add('<rect x="278" y="356" width="110" height="72" fill="#0000"/>'), () => { s.t = ''; k.sfx('slide'); tape(); });
        face(); lamp(''); tape(); const G = k.level.good;
        return {
            read: () => run(G.order, [...G.pos], k.level.message), ord,
            wrong: () => Promise.all(ns.map(n => k.shake(n, 5))),
            right: async () => { k.burst(366, 76, '#ffe27a', 32, 190); await k.wait(850); }
        };
    },

    /* ─── L'inondation ─── */
    inondation(k) {
        const s = k.s, MX = k.level.max, N = 8, Z = 42, X0 = 32, Y0 = 14, COL = ['#e2503f', '#3f8fe0', '#4fb85a', '#f0b42a', '#a860d8'];
        k.bg(`<rect width="400" height="440" fill="#232a38"/>${range(9, i => `<path d="M${i * 60 - 60} 0l60 440" stroke="#28303f" stroke-width="22"/>`).join('')}${speck(.35)}${VIG}<g filter="url(#sh)"><rect x="${X0 - 8}" y="${Y0 - 8}" width="${N * Z + 16}" height="${N * Z + 16}" rx="10" fill="#12161e"/></g>`);
        k.add('<g id="gr" pointer-events="none"></g>'); const pool = g => { const v = new Set([0]), q = [0]; for (const i of q) for (const j of [i % N < N - 1 ? i + 1 : -1, i % N ? i - 1 : -1, i + N < 64 ? i + N : -1, i - N]) if (j >= 0 && g[j] === g[0] && !v.has(j)) { v.add(j); q.push(j); } return v; }, won = () => new Set(s.g).size === 1;
        const cells = k.$('#gr'); cells.innerHTML = range(64, i => `<rect x="${X0 + (i % N) * Z}" y="${Y0 + (i / N | 0) * Z}" width="${Z + .4}" height="${Z + .4}"/>`).join('') + '<g class="c"></g>';
        const draw = () => { const w = pool(s.g), W = won(); range(64, i => { const r = cells.children[i]; r.setAttribute('fill', COL[+s.g[i]]); r.setAttribute('opacity', w.has(i) ? 1 : .8); r.setAttribute('stroke', w.has(i) ? 'none' : '#12161e'); r.setAttribute('stroke-width', 2.5); }); cells.lastElementChild.innerHTML = W ? [...k.code].map((d, i) => digit(d, 74 + i * 84, 182, 118, 'stroke="#fff" stroke-width="14"')).join('') : `<path d="M${X0 + 13} ${Y0 + 21}h16M${X0 + 21} ${Y0 + 13}v16" stroke="#fff" stroke-width="5" stroke-linecap="round"/>`; k.$('#ct').innerHTML = txt(352, 398, `${s.n}`, 27, s.n >= MX - 1 && !W ? '#ff9a8a' : '#fff', B) + txt(352, 420, 'sur ' + MX, 14, '#a8b4c8', S); };
        k.add('<g id="ct"></g>'); let busy = false;
        COL.forEach((c, i) => { const n = k.add(`<g transform="translate(${46 + i * 60} 398)"><circle r="31" fill="#0000"/><g filter="url(#shS)"><circle r="23" fill="${c}"/></g><circle r="23" fill="none" stroke="#fff" stroke-width="3" opacity=".35"/></g>`); k.tap(n, async () => {
            if (busy || won()) return; if (+s.g[0] === i) return k.sfx('tick'); busy = true; const w = [...pool(s.g)].sort((a, b) => a % N + (a / N | 0) - b % N - (b / N | 0)), g = [...s.g]; w.forEach(j => { g[j] = i; }); s.g = g.join(''); s.n++; k.save(true); noise(.22, .06, 900, .7);
            await k.tween(190, v => w.forEach((j, q) => { if (q / w.length <= v) cells.children[j].setAttribute('fill', COL[i]); })); draw();
            if (!won() && s.n >= MX) { k.say('Plus de coups. On recommence.'); await k.wait(900); s.g = k.level.start.g; s.n = 0; k.save(true); k.sfx('slide'); draw(); }
            busy = false;
        }); }); draw();
        return {
            read: () => won() ? k.code : '', busy: () => busy, btn: i => [46 + i * 60, 398],
            wrong: () => k.shake(cells, 6),
            right: async () => { k.burst(200, 182, '#fff', 36, 200); await k.wait(850); }
        };
    },

    /* ─── Les sabliers ─── */
    sabliers(k) {
        const s = k.s, CAP = [4, 7], GOAL = 9, X = [82, 206], COL = ['#e8a83a', '#4fa8d8'];
        k.bg(`<rect width="400" height="440" fill="#e8d0b0"/>${range(9, i => range(10, j => `<rect x="${i * 48}" y="${j * 48}" width="45" height="45" rx="3" fill="${(i + j) % 2 ? '#e2c8a4' : '#eedaba'}"/>`).join('')).join('')}${speck(.2)}${VIG}<path d="M0 284h400v156H0z" fill="#7a4a2c"/><path d="M0 284h400" stroke="#a8703f" stroke-width="7"/>`);
        // s.u = minutes de sable restant en haut de chaque sablier
        const hg = X.map((x, i) => k.add(`<g transform="translate(${x} 160)"><rect x="-54" y="-118" width="108" height="240" fill="#0000"/><g class="r"></g>${txt(0, -124, CAP[i] + ' min', 19, '#5a3218', B)}</g>`));
        const H = i => i ? 92 : 72, W = i => i ? 42 : 34, glass = (i, u) => { const h = H(i), w = W(i), f = u / CAP[i], a = h * Math.sqrt(f), b = h * (1 - Math.sqrt(1 - (1 - f))), id = 'sg' + i; return `<clipPath id="${id}"><path d="M${-w} ${-h}H${w}Q${w} -18 4 0 ${w} 18 ${w} ${h}H${-w}Q${-w} 18 -4 0 ${-w} -18 ${-w} ${-h}z"/></clipPath><path d="M${-w} ${-h}H${w}Q${w} -18 4 0 ${w} 18 ${w} ${h}H${-w}Q${-w} 18 -4 0 ${-w} -18 ${-w} ${-h}z" fill="#fff" opacity=".6"/><g clip-path="url(#${id})"><rect x="${-w}" y="${(-a * .94).toFixed(1)}" width="${2 * w}" height="${(a * .94).toFixed(1)}" fill="${COL[i]}"/><rect x="${-w}" y="${(h - b * .94).toFixed(1)}" width="${2 * w}" height="${h}" fill="${COL[i]}"/></g><path d="M${-w} ${-h}H${w}Q${w} -18 4 0 ${w} 18 ${w} ${h}H${-w}Q${-w} 18 -4 0 ${-w} -18 ${-w} ${-h}z" fill="none" stroke="#8ab0c0" stroke-width="3"/><rect x="${-w - 9}" y="${-h - 11}" width="${2 * w + 18}" height="12" rx="5" fill="#8a4f28"/><rect x="${-w - 9}" y="${h - 1}" width="${2 * w + 18}" height="12" rx="5" fill="#8a4f28"/>`; };
        const draw = (u = s.u, m = s.m) => { hg.forEach((n, i) => { n.querySelector('.r').innerHTML = glass(i, u[i]) + (u[i] > 0 && u !== s.u ? `<path d="M0 0V${H(i) - 8}" stroke="${COL[i]}" stroke-width="2.500"/>` : ''); }); k.$('#tm').innerHTML = txt(325, 66, `${Math.round(m)}`, 40, s.w ? '#7dffb0' : '#ffd87a', B) + txt(325, 86, 'minutes', 13, '#c8b89a', S); };
        k.add(`<g><g filter="url(#sh)"><rect x="276" y="22" width="98" height="76" rx="12" fill="#2a2018"/></g><g id="tm"></g><g transform="translate(325 216)"><path d="M-46-34h92v52q0 22-22 22h-48q-22 0-22-22z" fill="#4a5a6a"/><path d="M-54-38H54v11H-54z" fill="#5f7284"/><path d="M-46-10h-14M46-10h14" stroke="#2a343e" stroke-width="9" stroke-linecap="round"/><path d="M-30 52q-9-12 0-20 6 6 6 0 9 10 1 20zM-4 52q-9-12 0-20 6 6 6 0 9 10 1 20zM22 52q-9-12 0-20 6 6 6 0 9 10 1 20z" fill="#ff8a2a"/><g id="eg"></g></g></g>`);
        const egg = () => { k.$('#eg').innerHTML = s.w ? `<ellipse cy="-62" rx="42" ry="48" fill="#fff4e0" stroke="#d8b890" stroke-width="3"/>${[...k.code].map((d, i) => digit(d, -27 + i * 18, -60, 25, 'stroke="#a8341c" stroke-width="16"')).join('')}` : '<path d="M-20-46q8-10 0-20M0-46q8-10 0-20M20-46q8-10 0-20" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none" opacity=".7"/>'; };
        let busy = false; const btn = (x, w, t, c, fn) => { const n = k.add(`<g transform="translate(${x} 338)"><rect x="${-w / 2 - 4}" y="-34" width="${w + 8}" height="68" fill="#0000"/><g filter="url(#shS)"><rect x="${-w / 2}" y="-27" width="${w}" height="54" rx="14" fill="${c}"/></g>${t.map((l, i) => txt(0, t.length > 1 ? -3 + i * 18 : 6, l, 15, '#fff', B)).join('')}</g>`); k.tap(n, () => !busy && !s.w && fn()); };
        k.add(`<g><g filter="url(#shS)"><rect x="22" y="382" width="356" height="44" rx="8" fill="#fffaf0"/></g>${txt(200, 410, 'Un œuf parfait cuit exactement 9 minutes.', 15.5, '#5a3218', B)}</g>`);
        hg.forEach((n, i) => k.tap(n, async () => { if (busy || s.w) return; busy = true; k.sfx('slide'); const r = n.querySelector('.r'); await k.tween(300, v => r.setAttribute('transform', `rotate(${180 * v})`)); r.removeAttribute('transform'); s.u[i] = CAP[i] - s.u[i]; k.save(true); draw(); k.sfx('drop'); busy = false; }));
        // on laisse couler jusqu'à ce qu'un sablier se vide : c'est le seul moment où l'on peut agir à coup sûr
        btn(130, 210, ['Laisser couler', 'jusqu\'au prochain vide'], '#3f7a6a', async () => { const l = s.u.filter(v => v > 0); if (!l.length) return k.sfx('tick'); busy = true; const d = Math.min(...l), a = [...s.u], m = s.m; noise(d * .22, .05, 3000, .6); await k.tween(d * 220, (_, u) => draw(a.map(v => Math.max(0, v - d * u)), m + d * u), t => t); s.u = a.map(v => Math.max(0, v - d)); s.m = m + d; k.save(true); draw(); k.sfx('tick'); if (s.m > GOAL) { k.say('L\'œuf est trop cuit. On recommence.'); await k.wait(900); reset(); } busy = false; });
        const reset = () => { s.u = [0, 0]; s.m = 0; draw(); k.save(true); };
        btn(318, 128, ['Sortir l\'œuf'], '#c8502a', async () => { busy = true; if (s.m === GOAL) { s.w = 1; k.save(true); tone(880, .3, 'triangle', .1); egg(); draw(); } else { k.say(s.m ? 'Pas assez cuit. On recommence.' : 'Il est encore cru.'); await k.wait(700); reset(); } busy = false; });
        draw(); egg();
        return {
            read: () => s.w ? k.code : '', busy: () => busy,
            wrong: () => Promise.all(hg.map(n => k.shake(n, 5))),
            right: async () => { k.burst(325, 160, '#ffd87a', 32, 190); await k.wait(850); }
        };
    },

    /* ─── Le calcul croisé ─── */
    calcudoku(k) {
        const s = k.s, CG = k.level.cages, MK = k.level.marks, Z = 76, X0 = 48, Y0 = 16, C = i => [X0 + (i % 4 + .5) * Z, Y0 + ((i / 4 | 0) + .5) * Z], own = i => CG.findIndex(c => c[0].includes(i)), TINT = ['#ffe0d0', '#dcecff', '#dff2d8', '#fff0c4', '#ecdcf8', '#d4f0ee', '#fadce8'];
        k.bg(`<rect width="400" height="440" fill="#4a6a6a"/>${range(9, i => range(9, j => `<circle cx="${i * 50 + (j % 2) * 25}" cy="${j * 54}" r="9" fill="#507272"/>`).join('')).join('')}${speck(.3)}${VIG}<g filter="url(#sh)"><rect x="${X0 - 8}" y="${Y0 - 8}" width="${4 * Z + 16}" height="${4 * Z + 16}" rx="8" fill="#1f3333"/></g>`);
        k.add('<g id="gr" pointer-events="none"></g>');
        const draw = () => { k.$('#gr').innerHTML = range(16, i => { const [x, y] = C(i), m = MK.indexOf(i), c = own(i); return `<rect x="${x - Z / 2}" y="${y - Z / 2}" width="${Z + .3}" height="${Z + .3}" fill="${s.c === i ? '#ffd23a' : TINT[c]}" stroke="#1f333344" stroke-width="1.500"/>${s.g[i] !== '0' ? txt(x + 2, y + 21, s.g[i], 42, '#1f3333', B) : ''}${m < 0 ? '' : dots(m + 1, x + 24 - m * 3.5, y + 30, 3, 8, '#c8402a')}`; }).join('') + CG.map(([l, t]) => { const i = Math.min(...l), [x, y] = C(i); return l.map(j => { const [a, b] = C(j), h = Z / 2, n = q => l.includes(q); return `<path d="${j < 4 || !n(j - 4) ? `M${a - h} ${b - h}h${Z}` : ''}${j > 11 || !n(j + 4) ? `M${a - h} ${b + h}h${Z}` : ''}${!(j % 4) || !n(j - 1) ? `M${a - h} ${b - h}v${Z}` : ''}${j % 4 === 3 || !n(j + 1) ? `M${a + h} ${b - h}v${Z}` : ''}" stroke="#1f3333" stroke-width="4.500" stroke-linecap="round"/>`; }).join('') + `<text x="${x - 32}" y="${y - 17}" font-size="18.500" font-weight="800" fill="#1f3333">${t.replace('-', '−')}</text>`; }).join(''); };
        k.tap(k.add(`<rect x="${X0}" y="${Y0}" width="${4 * Z}" height="${4 * Z}" fill="#0000"/>`), p => { const i = clamp((p.y - Y0) / Z | 0, 0, 3) * 4 + clamp((p.x - X0) / Z | 0, 0, 3); s.c = s.c === i ? -1 : i; k.sfx('tick'); draw(); });
        range(5, i => { const n = k.add(`<g transform="translate(${72 + i * 64} 384)"><rect x="-32" y="-38" width="64" height="76" fill="#0000"/><g filter="url(#shS)"><rect x="-25" y="-28" width="50" height="56" rx="11" fill="${i < 4 ? '#ffd87a' : '#e8a0b0'}"/></g>${i < 4 ? txt(0, 11, i + 1, 31, '#1f3333', B) : '<path d="M-10-10l20 20M10-10l-20 20" stroke="#7a2a3a" stroke-width="5" stroke-linecap="round"/>'}</g>`); k.tap(n, () => { if (s.c < 0) return k.sfx('tick'); s.g = s.g.slice(0, s.c) + (i < 4 ? i + 1 : 0) + s.g.slice(s.c + 1); k.sfx('drop'); draw(); }); }); draw();
        const good = g => CG.every(([l, t]) => { const v = l.map(i => g[i]), n = +t.slice(0, -1), a = Math.max(...v), b = Math.min(...v); return n === { '+': v.reduce((x, y) => x + y), '×': v.reduce((x, y) => x * y), '-': a - b, '÷': a / b }[t.at(-1)]; }), latin = g => range(4, r => new Set(range(4, c => g[r * 4 + c])).size + new Set(range(4, c => g[c * 4 + r])).size === 8).every(Boolean);
        return {
            read: () => { const g = [...s.g].map(Number); return !g.includes(0) && latin(g) && good(g) ? MK.map(i => g[i]).join('') : ''; }, at: C, pad: i => [72 + i * 64, 384],
            all: () => { const o = [], g = []; const rec = i => { if (i === 16) { if (good(g)) o.push(MK.map(j => g[j]).join('')); return; } for (let v = 1; v < 5; v++) { if (range(i % 4, c => g[i - 1 - c]).includes(v) || range(i / 4 | 0, r => g[i - 4 - r * 4]).includes(v)) continue; g[i] = v; rec(i + 1); } g.length = i; }; rec(0); return o.join('/'); },
            wrong: () => k.shake(k.$('#gr'), 6),
            right: async () => { k.burst(200, 168, '#ffd87a', 34, 190); await k.wait(850); }
        };
    },

    /* ─── Le chat noir ─── */
    chat(k) {
        const s = k.s, N = 9, X = i => 25 + (i % N) * 41 + ((i / N | 0) & 1) * 20.5, Y = i => 28 + (i / N | 0) * 37, NB = range(81, i => { const x = i % N, y = i / N | 0, o = y & 1; return [[x - 1, y], [x + 1, y], [x - 1 + o, y - 1], [x + o, y - 1], [x - 1 + o, y + 1], [x + o, y + 1]].filter(([a, b]) => a >= 0 && b >= 0 && a < N && b < N).map(([a, b]) => b * N + a); }), edge = i => i % N === 0 || i % N === N - 1 || i < N || i >= 81 - N;
        const dist = () => { const d = Array(81).fill(99), q = []; range(81, i => { if (edge(i) && !s.b.includes(i)) { d[i] = 0; q.push(i); } }); for (const i of q) for (const j of NB[i]) if (!s.b.includes(j) && d[j] === 99) { d[j] = d[i] + 1; q.push(j); } return d; };
        k.bg(`<rect width="400" height="440" fill="#2a3a5a"/>${range(30, i => `<circle cx="${(i * 97) % 400}" cy="${(i * 61) % 440}" r="1.600" fill="#fff" opacity=".4"/>`).join('')}${speck(.3)}${VIG}`);
        const open = vault(k, 20, 368, 170, 60, s.w); k.add('<g id="ms"></g>');
        const cs = range(81, i => { const n = k.add(`<g><circle cx="${X(i)}" cy="${Y(i)}" r="20" fill="#0000"/><circle class="c" cx="${X(i)}" cy="${Y(i)}" r="17"/></g>`); k.tap(n, () => play(i)); return n; });
        const ct = k.add('<g pointer-events="none"><g filter="url(#shS)"><path d="M-13-4V-20l8 6H5l8-6V-4q3 17-13 18-16-1-13-18z" fill="#14141c"/></g><circle cx="-5" cy="-3" r="3.300" fill="#ffe14a"/><circle cx="5" cy="-3" r="3.300" fill="#ffe14a"/><path d="M-5-5.500v5M5-5.500v5" stroke="#14141c" stroke-width="1.600"/><path d="M-2.500 4h5L0 7z" fill="#ff9aa8"/></g>');
        const put = p => ct.setAttribute('transform', `translate(${at(p)})`), draw = () => cs.forEach((n, i) => n.querySelector('.c').setAttribute('fill', s.b.includes(i) ? '#c8502a' : edge(i) ? '#8fb86a' : '#a8cc84')), msg = t => { k.$('#ms').innerHTML = txt(296, 403, t, 14.5, '#e0e8ff', S); };
        let busy = false; const play = async i => {
            if (busy || s.w) return; if (i === s.c || s.b.includes(i)) return k.sfx('tick'); busy = true; s.b.push(i); k.sfx('drop'); draw(); const d = dist();
            if (d[s.c] === 99) { s.w = 1; k.save(true); msg('Il est pris !'); await open(1); busy = false; return; }
            let t = -1; for (const j of NB[s.c]) if (!s.b.includes(j) && (t < 0 || d[j] < d[t])) t = j; await k.wait(130); const f = [X(s.c), Y(s.c)]; s.c = t; k.save(true); await k.tween(210, v => put([lerp(f[0], X(t), v), lerp(f[1], Y(t), v) - Math.sin(v * Math.PI) * 13])); k.sfx('tick');
            if (edge(t)) { msg('Il s\'est échappé !'); await k.tween(420, v => ct.setAttribute('opacity', 1 - v)); await k.wait(700); ct.setAttribute('opacity', 1); s.c = k.level.start.c; s.b = [...k.level.start.b]; k.save(true); put([X(s.c), Y(s.c)]); draw(); msg('Encercle le chat.'); }
            busy = false;
        };
        draw(); put([X(s.c), Y(s.c)]); msg(s.w ? 'Il est pris !' : 'Encercle le chat.');
        return {
            read: () => s.w ? k.code : '', at: i => [X(i), Y(i)], busy: () => busy,
            wrong: () => k.shake(ct, 7),
            right: async () => { k.burst(X(s.c), Y(s.c), '#ffe14a', 34, 190); await k.wait(850); }
        };
    },

    /* ─── Les anneaux chinois ─── */
    anneaux(k) {
        const s = k.s, X = i => 318 - i * 58, Y = 150;
        k.bg(`<rect width="400" height="440" fill="#4a5a4a"/>${range(9, i => `<path d="M0 ${i * 52}h400" stroke="#516251" stroke-width="22"/>`).join('')}${speck(.35)}${VIG}<g filter="url(#sh)"><rect x="14" y="250" width="372" height="66" rx="12" fill="url(#woodD)"/></g>`);
        const open = vault(k, 100, 352, 200, 72, s.r.every(v => !v) ? 1 : 0);
        // s.r[i] : l'anneau i est-il encore enfilé ? 0 est à droite, au bout libre de la navette
        k.add(`<g id="bk"></g><g id="br"><path d="M34 ${Y - 9}H360a9 9 0 0 1 0 18H34z" fill="url(#steel)" stroke="#4a5a68" stroke-width="2"/><path d="M34 ${Y - 26}h-8a14 14 0 0 0-14 14v24a14 14 0 0 0 14 14h8z" fill="#c8502a"/></g><g id="fr" pointer-events="none"></g>`);
        const y = s.r.map(v => v ? 0 : 1), part = (i, f) => { const x = X(i), t = Y + y[i] * 60; return f ? `<path d="M${x - 19} ${t}a21 29 0 0 0 42 0" stroke="#8a5a14" stroke-width="10" fill="none"/><path d="M${x - 19} ${t}a21 29 0 0 0 42 0" stroke="#f0c24a" stroke-width="6" fill="none"/>` : `<path d="M${x} ${t + 26}V276" stroke="#aeb9c5" stroke-width="5"/><circle cx="${x}" cy="282" r="8" fill="url(#brass)"/><path d="M${x - 19} ${t}a21 29 0 0 1 42 0" stroke="#8a5a14" stroke-width="10" fill="none"/><path d="M${x - 19} ${t}a21 29 0 0 1 42 0" stroke="#f0c24a" stroke-width="6" fill="none"/>`; };
        const draw = () => { k.$('#bk').innerHTML = s.r.map((_, i) => part(i, 0)).join(''); k.$('#fr').innerHTML = s.r.map((_, i) => part(i, 1)).join(''); }, can = i => !i || s.r[i - 1] && s.r.slice(0, i - 1).every(v => !v), done = () => s.r.every(v => !v);
        let busy = false; const bar = v => k.$('#br').setAttribute('transform', `translate(${-v * 420} 0)`); bar(done() ? 1 : 0);
        s.r.forEach((_, i) => k.tap(k.add(`<rect x="${X(i) - 28}" y="90" width="56" height="220" fill="#0000"/>`), async () => {
            if (busy || done()) return; busy = true; if (!can(i)) { k.sfx('tick'); await k.tween(200, v => { y[i] = (s.r[i] ? 0 : 1) + (s.r[i] ? 1 : -1) * .12 * Math.sin(v * Math.PI); draw(); }); y[i] = s.r[i] ? 0 : 1; draw(); busy = false; return; }
            s.r[i] = s.r[i] ? 0 : 1; s.n++; k.save(true); const a = y[i], b = s.r[i] ? 0 : 1; await k.tween(180, v => { y[i] = lerp(a, b, v); draw(); }); k.sfx('drop'); if (done()) { noise(.4, .08, 800, .7); await k.tween(600, bar); await open(1); } busy = false;
        })); draw();
        return {
            read: () => done() ? k.code : '', X, busy: () => busy, can,
            wrong: async () => { await Promise.all([k.shake(k.$('#bk'), 5), k.shake(k.$('#fr'), 5)]); },
            right: async () => { k.burst(200, 388, '#f0c24a', 32, 190); await k.wait(850); }
        };
    },

    /* ─── Les carreaux ─── */
    tetravex(k) {
        const s = k.s, TL = k.level.tiles, MIX = k.level.mix, Z = 68, h = Z / 2, slots = range(9, i => [200 + (i % 3 - 1) * Z, 118 + ((i / 3 | 0) - 1) * Z]), home = i => [i < 5 ? 48 + i * 76 : 86 + (i - 5) * 76, i < 5 ? 294 : 376];
        const C = ['#5a4a42', '#c8782a', '#d8a818', '#7a9a2a', '#3a8a4a', '#2a8a8a', '#3a78c0', '#6a5ac0', '#a84aa0', '#c83a4a'];
        k.bg(`<rect width="400" height="440" fill="#d8ccb8"/>${range(9, i => range(10, j => `<path d="M${i * 50} ${j * 48}l12 12-12 12-12-12z" fill="#cfc2ac"/>`).join('')).join('')}${speck(.2)}${VIG}<g filter="url(#sh)"><rect x="${200 - 1.5 * Z - 10}" y="${118 - 1.5 * Z - 10}" width="${3 * Z + 20}" height="${3 * Z + 20}" rx="10" fill="#4a3a30"/></g>`);
        k.add(`<g>${slots.map(([x, y], i) => `<rect x="${x - h + 2}" y="${y - h + 2}" width="${Z - 4}" height="${Z - 4}" rx="5" fill="${i === 4 ? '#8a7040' : '#6a584a'}"/>`).join('')}<g transform="translate(350 118)"><rect x="-32" y="-32" width="64" height="64" rx="8" fill="#8a7040"/><path d="M0-17A17 17 0 1 1-17 0" stroke="#ffe9b0" stroke-width="4.500" fill="none" stroke-linecap="round"/><path d="M-24 1l7-11 7 11z" fill="#ffe9b0"/><circle cy="-17" r="5.500" fill="#ff8a5a"/></g></g>`);
        // un carreau = quatre chiffres : haut, droite, bas, gauche
        const art = q => { const [a, b, c, d] = [...q].map(Number), P = [[`M${-h + 1} ${-h + 1}H${h - 1}L0 0z`, 0, -h * .5], [`M${h - 1} ${-h + 1}V${h - 1}L0 0z`, h * .57, 0], [`M${h - 1} ${h - 1}H${-h + 1}L0 0z`, 0, h * .6], [`M${-h + 1} ${h - 1}V${-h + 1}L0 0z`, -h * .57, 0]]; return [a, b, c, d].map((v, i) => `<path d="${P[i][0]}" fill="${C[v]}" stroke="#fffaf0" stroke-width="1.500" stroke-linejoin="round"/>${txt(P[i][1], P[i][2] + 7, v, 20, '#fff', B)}`).join(''); };
        const ns = k.tokens({ html: i => `<rect x="${-h}" y="${-h}" width="${Z}" height="${Z}" fill="#0000"/><g filter="url(#shS)"><rect x="${-h + 1}" y="${-h + 1}" width="${Z - 2}" height="${Z - 2}" rx="4" fill="#fffaf0"/></g>${art(TL[MIX[i]])}`, home, slots, a: s.a, r: 40 });
        const ok = g => g.every((t, i) => (i % 3 === 2 || TL[t][1] === TL[g[i + 1]][3]) && (i > 5 || TL[t][2] === TL[g[i + 3]][0]));
        return {
            read: () => { const g = range(9, j => MIX[s.a.indexOf(j)]); return !g.includes(undefined) && ok(g) ? TL[g[4]] : ''; }, home, slots,
            all: () => { const o = [], g = []; const rec = i => { if (i === 9) { o.push(TL[g[4]]); return; } for (let t = 0; t < 9; t++) { if (g.includes(t) || i % 3 && TL[g[i - 1]][1] !== TL[t][3] || i > 2 && TL[g[i - 3]][2] !== TL[t][0]) continue; g.push(t); rec(i + 1); g.pop(); } }; rec(0); return o.join('/'); },
            wrong: () => Promise.all(ns.map(n => k.shake(n, 4))),
            right: async () => { k.burst(200, 118, '#ffd87a', 34, 190); await k.wait(850); }
        };
    }
};
