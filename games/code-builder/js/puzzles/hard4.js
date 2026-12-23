import { digit, txt, clamp, lerp, mod, polar, range, seeded, starPath, wood, speck, VIG, tone, noise, RAD } from '../core/kit.js';

const B = 'font-weight="800"', S = 'font-weight="600"', at = a => a.map(v => +v.toFixed(1)).join(' ');
const dots = (n, x, y, r, gap, c) => range(n, j => `<circle cx="${x + (j - (n - 1) / 2) * gap}" cy="${y}" r="${r}" fill="${c}"/>`).join('');
const ang = (p, c) => Math.atan2(p.y - c[1], p.x - c[0]) / RAD;

export default {
    /* ─── Les bascules ─── */
    bascules(k) {
        const s = k.s, ASK = k.level.ask, LB = k.level.labels, G = [[168, 112], [86, 214], [250, 214], [312, 312]], EX = [[40, 398], [122, 398], [204, 398], [276, 398], [352, 398]];
        k.bg(`<rect width="400" height="440" fill="#3a5a7a"/>${range(9, i => `<path d="M0 ${i * 52}h400" stroke="#406285" stroke-width="22"/>`).join('')}${speck(.35)}${VIG}`);
        // enfants : positif = bascule, négatif = sortie (-1 à -5)
        const CH = [[1, 2], [-1, -2], [-3, 3], [-4, -5]], end = v => v > 0 ? G[v] : EX[-v - 1];
        const tube = (a, b, w, c) => `<path d="M${a[0]} ${a[1]}C${a[0]} ${a[1] + 46} ${b[0]} ${b[1] - 62} ${b[0]} ${b[1]}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round"/>`;
        const pipes = [[[168, 40], G[0]], ...CH.flatMap((q, i) => q.map(v => [G[i], end(v)]))];
        k.add(`<g>${pipes.map(p => tube(...p, 32, '#22384e')).join('')}${pipes.map(p => tube(...p, 24, '#8fb4d0')).join('')}
            ${EX.map(([x, y], i) => `<g filter="url(#shS)"><path d="M${x - 31} ${y - 14}h62l-7 48h-48z" fill="#e8a83a"/></g>${txt(x, y + 24, LB[i], 27, '#4a2a08', B)}`).join('')}
            <g filter="url(#sh)"><rect x="258" y="14" width="130" height="108" rx="10" fill="#fffdf4"/></g>${ASK.map((n, i) => `${dots(i + 1, 292 + (i % 2) * 62, 34 + (i / 2 | 0) * 50, 3, 9, '#c8402a')}${txt(292 + (i % 2) * 62, 62 + (i / 2 | 0) * 50, 'n° ' + n, 18, '#22384e', B)}`).join('')}</g>`);
        const fl = G.map(([x, y]) => k.add(`<g transform="translate(${x} ${y})"><circle r="27" fill="#22384e"/><circle r="22" fill="#c8dcea"/><g class="f"><path d="M0 14V-19" stroke="#d8342a" stroke-width="7" stroke-linecap="round"/><circle cy="14" r="5" fill="#7a1a14"/></g></g>`));
        const ball = k.add('<g opacity="0"><circle r="10" fill="url(#steel)"/><circle cx="-3" cy="-3" r="3" fill="#fff"/></g>'), pose = (i, a = s.g[i] ? -32 : 32) => fl[i].querySelector('.f').setAttribute('transform', `rotate(${a} 0 14)`);
        const go = k.add('<g><rect x="16" y="8" width="118" height="72" fill="#0000"/><g filter="url(#shS)"><rect x="22" y="16" width="104" height="54" rx="14" fill="#d8342a"/></g><g id="ct"></g></g>'), count = () => { k.$('#ct').innerHTML = txt(74, 37, 'Lâcher la bille', 12, '#fff', B) + txt(74, 60, 'n° ' + (s.n + 1), 20, '#ffe08a', B); };
        const roll = async (a, b) => k.tween(190, v => { const u = 1 - v, x = u ** 3 * a[0] + 3 * u * u * v * a[0] + 3 * u * v * v * b[0] + v ** 3 * b[0], y = u ** 3 * a[1] + 3 * u * u * v * (a[1] + 46) + 3 * u * v * v * (b[1] - 62) + v ** 3 * b[1]; ball.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`); }, t => t);
        let busy = false;
        k.tap(go, async () => {
            if (busy) return; busy = true; s.n++; count(); ball.setAttribute('opacity', 1); await roll([168, 40], G[0]); let g = 0;
            while (g >= 0) { const d = s.g[g], n = CH[g][d]; s.g[g] = 1 - d; pose(g); k.sfx('tick'); await roll(G[g], end(n)); if (n < 0) { const e = -n - 1; k.sfx('drop'); s.l = e; k.burst(EX[e][0], EX[e][1] - 14, '#fff', 8, 34); break; } g = n; }
            ball.setAttribute('opacity', 0); k.save(true); busy = false;
        });
        G.forEach((_, i) => pose(i)); count();
        const out = n => { const g = [0, 0, 0, 0]; let r; for (let i = 0; i < n; i++) { let c = 0; while (c >= 0) { const d = g[c]; g[c] = 1 - d; r = CH[c][d]; c = r; } } return LB[-r - 1]; };
        return {
            read: () => ASK.map(out).join(''), out, busy: () => busy,
            wrong: () => Promise.all(fl.map(n => k.shake(n, 5))),
            right: async () => { k.burst(200, 220, '#ffe08a', 32, 190); await k.wait(850); }
        };
    },

    /* ─── Le décalage horaire ─── */
    fuseaux(k) {
        const s = k.s, C = [106, 344], hm = m => `${String(mod(m, 1440) / 60 | 0).padStart(2, '0')}:${String(mod(m, 60)).padStart(2, '0')}`, P = k.level.photos;
        k.bg(`<rect width="400" height="440" fill="#2f5a7a"/>${range(7, i => `<ellipse cx="200" cy="220" rx="${40 + i * 50}" ry="300" fill="none" stroke="#376588" stroke-width="3"/>`).join('')}${range(8, i => `<path d="M0 ${i * 62}h400" stroke="#376588" stroke-width="3"/>`).join('')}${speck(.3)}${VIG}`);
        const day = m => m >= 420 && m < 1200, sky = (x, y, m) => `<rect x="${x - 40}" y="${y - 30}" width="80" height="60" rx="6" fill="${day(m) ? '#8fd0f0' : '#1c2448'}"/>${day(m) ? `<circle cx="${x + 24}" cy="${y - 16}" r="7" fill="#ffd84a"/>` : `<path d="M${x + 24} ${y - 24}a8 8 0 1 0 6 12 7 7 0 0 1-6-12z" fill="#f4ecc8"/>`}<rect x="${x - 29}" y="${y - 5}" width="58" height="26" rx="5" fill="#0f1512"/>${txt(x, y + 14, hm(m), 18, '#7dffb0', B)}`;
        k.add(`<g>${P.map(([a, m, b, n], i) => `<g transform="translate(${i * 193} 0) rotate(${i ? 1.5 : -1.5} 104 80)"><g filter="url(#sh)"><rect x="10" y="16" width="188" height="122" fill="#fffdf6"/></g>${sky(58, 60, m)}${sky(150, 60, n)}${txt(58, 112, a, 14.5, '#2a3a4a', B)}${txt(150, 112, b, 14.5, '#2a3a4a', B)}${txt(104, 130, 'au même instant', 11.5, '#8a8a82', S)}</g>`).join('')}
            <g filter="url(#sh)"><path d="M14 158h372v98H14z" fill="#ffe9b0"/><path d="M14 158h372v24H14z" fill="#c8402a"/></g><path d="M278 182v74" stroke="#c8a860" stroke-width="2.500" stroke-dasharray="5 5"/>${txt(200, 176, 'BILLET D\'AVION', 15, '#fff', `${B} letter-spacing="3"`)}
            <text x="30" y="206" font-size="16" font-weight="700" fill="#4a3a1c">Départ de Paris : 22:50</text><text x="30" y="227" font-size="16" font-weight="700" fill="#4a3a1c">Durée du vol : 11 h 40</text><text x="30" y="248" font-size="16" font-weight="700" fill="#4a3a1c">Arrivée à Tokyo, heure locale :</text>${txt(332, 226, '_ _ : _ _', 22, '#c8402a', B)}</g>`);
        const ck = k.add(`<g transform="translate(${C})"><circle r="88" fill="#0000"/><g filter="url(#sh)"><circle r="76" fill="#8a5a30"/></g><circle r="67" fill="#fffaf0"/>${range(24, i => { const a = i * 15 - 90, [x, y] = polar(0, 0, 54, a), q = polar(0, 0, 66, a), r = polar(0, 0, i % 6 ? 62 : 59, a); return `<path d="M${at(q)}L${at(r)}" stroke="#3a2a20" stroke-width="2"/>${i % 2 ? '' : txt(x.toFixed(1), (y + 4.5).toFixed(1), i, 13, '#3a2a20', B)}`; }).join('')}<g id="hd"><path d="M-3.500 8L0-44 3.500 8z" fill="#d8342a"/><circle r="6" fill="#3a2a20"/></g></g>`);
        k.add(`<g><g filter="url(#shS)"><rect x="206" y="292" width="176" height="104" rx="16" fill="#1c3648"/></g><g id="dg"></g>${txt(294, 384, 'pour t\'aider à calculer', 12.5, '#8fb4cc', S)}</g>`);
        const draw = () => { k.$('#hd').setAttribute('transform', `rotate(${s.t / 4})`); k.$('#dg').innerHTML = txt(294, 350, hm(s.t), 46, '#7dffb0', B); };
        let l, o; k.drag(ck, { start: p => { l = ang(p, C); o = s.t; k.sfx('pick'); }, move: p => { const a = ang(p, C); o += (mod(a - l + 180, 360) - 180) * 4; l = a; const v = mod(Math.round(o / 10) * 10, 1440); if (v !== s.t) { if (v % 60 === 0) k.sfx('tick'); s.t = v; draw(); } }, end: () => k.sfx('drop') }); draw();
        return {
            read: () => { const d = P.reduce((a, [, m, , n]) => a + n - m, 0); return hm(22 * 60 + 50 + 11 * 60 + 40 + d).replace(':', ''); }, C,
            wrong: () => k.shake(ck, 6),
            right: async () => { k.burst(294, 340, '#7dffb0', 30, 180); await k.wait(850); }
        };
    },

    /* ─── Le sudoku ─── */
    sudoku(k) {
        const s = k.s, GV = k.level.given, MK = k.level.marks, Z = 50, X0 = 50, Y0 = 18, val = i => +GV[i] || +s.g[i], C = i => [X0 + (i % 6 + .5) * Z, Y0 + ((i / 6 | 0) + .5) * Z];
        k.bg(`<rect width="400" height="440" fill="#d8dfe8"/>${range(9, i => range(10, j => `<path d="M${i * 50} ${j * 48}h20v20h-20z" fill="#cfd7e2" transform="rotate(20 ${i * 50} ${j * 48})"/>`).join('')).join('')}${speck(.2)}${VIG}<g filter="url(#sh)"><rect x="${X0 - 8}" y="${Y0 - 8}" width="${6 * Z + 16}" height="${6 * Z + 16}" rx="8" fill="#2a3a5a"/></g>`);
        k.add('<g id="gr"></g>');
        const draw = () => { k.$('#gr').innerHTML = range(36, i => { const [x, y] = C(i), m = MK.indexOf(i), v = val(i); return `<rect x="${x - Z / 2 + .7}" y="${y - Z / 2 + .7}" width="${Z - 1.4}" height="${Z - 1.4}" fill="${s.c === i ? '#ffe9a0' : m >= 0 ? '#ffd3b0' : +GV[i] ? '#e8ecf4' : '#fff'}"/>${m >= 0 ? dots(m + 1, x, y - 18, 2.6, 7.5, '#c8402a') : ''}${v ? txt(x, y + 11, v, 29, +GV[i] ? '#2a3a5a' : '#3f7fd0', B) : ''}`; }).join('') + `<path d="M${X0 + 3 * Z} ${Y0}v${6 * Z}M${X0} ${Y0 + 2 * Z}h${6 * Z}M${X0} ${Y0 + 4 * Z}h${6 * Z}" stroke="#2a3a5a" stroke-width="4.500"/>`; };
        const hit = k.add(`<rect x="${X0}" y="${Y0}" width="${6 * Z}" height="${6 * Z}" fill="#0000"/>`);
        k.tap(hit, p => { const i = clamp((p.y - Y0) / Z | 0, 0, 5) * 6 + clamp((p.x - X0) / Z | 0, 0, 5); s.c = s.c === i || +GV[i] ? -1 : i; k.sfx('tick'); draw(); });
        const PX = i => 38 + i * 54; range(7, i => { const n = k.add(`<g transform="translate(${PX(i)} 382)"><rect x="-27" y="-36" width="54" height="72" fill="#0000"/><g filter="url(#shS)"><rect x="-22" y="-27" width="44" height="54" rx="10" fill="${i < 6 ? '#3f7fd0' : '#e8a0b0'}"/></g>${i < 6 ? txt(0, 11, i + 1, 29, '#fff', B) : '<path d="M-10-10l20 20M10-10l-20 20" stroke="#7a2a3a" stroke-width="5" stroke-linecap="round"/>'}</g>`); k.tap(n, () => { if (s.c < 0) return k.sfx('tick'); s.g = s.g.slice(0, s.c) + (i < 6 ? i + 1 : 0) + s.g.slice(s.c + 1); k.sfx('drop'); draw(); }); });
        draw(); const box = i => (i / 12 | 0) * 2 + (i % 6 / 3 | 0);
        return {
            read: () => { const g = range(36, val), u = f => range(6, n => new Set(g.filter((_, i) => f(i) === n)).size === 6).every(Boolean); return !g.includes(0) && u(i => i / 6 | 0) && u(i => i % 6) && u(box) ? MK.map(i => g[i]).join('') : ''; }, at: C, pad: i => [PX(i), 382],
            all: () => { const g = [...GV].map(Number), o = []; const rec = () => { if (o.length > 3) return; let b = -1, m = 9, c; for (let i = 0; i < 36; i++) if (!g[i]) { const q = range(6, v => v + 1).filter(v => g.every((w, j) => w !== v || (j / 6 | 0) !== (i / 6 | 0) && j % 6 !== i % 6 && box(j) !== box(i))); if (q.length < m) { m = q.length; b = i; c = q; } } if (b < 0) { o.push(MK.map(i => g[i]).join('')); return; } for (const v of c) { g[b] = v; rec(); } g[b] = 0; }; rec(); return o.join('/'); },
            wrong: () => k.shake(k.$('#gr'), 6),
            right: async () => { k.burst(200, 168, '#ffd87a', 32, 190); await k.wait(850); }
        };
    },

    /* ─── Les îles ─── */
    iles(k) {
        const s = k.s, IS = k.level.isles, Q = k.level.unknown, Z = 55, X = i => 35 + IS[i][0] * Z, Y = i => 38 + IS[i][1] * Z;
        const E = []; IS.forEach(([x, y], i) => [[1, 0], [0, 1]].forEach(([a, b]) => { let j = -1, d = 99; IS.forEach(([u, v], q) => { const t = (u - x) * a + (v - y) * b; if (t > 0 && (a ? v === y : u === x) && t < d) { d = t; j = q; } }); if (j >= 0) E.push([i, j, a]); }));
        const cross = (e, f) => { if (e[2] === f[2]) return false; const [h, v] = e[2] ? [e, f] : [f, e]; const y = IS[h[0]][1], x = IS[v[0]][0]; return x > IS[h[0]][0] && x < IS[h[1]][0] && y > IS[v[0]][1] && y < IS[v[1]][1]; };
        k.bg(`<rect width="400" height="440" fill="#2f8fb0"/>${range(40, i => `<path d="M${(i * 97) % 400} ${(i * 61) % 440}q8-6 16 0t16 0" stroke="#4fa8c6" stroke-width="3" fill="none"/>`).join('')}${speck(.2)}${VIG}`);
        k.add(`<g id="br"></g><g pointer-events="none">${IS.map(([, , d], i) => { const q = Q.indexOf(i); return `<g filter="url(#shS)"><circle cx="${X(i)}" cy="${Y(i)}" r="21" fill="${q < 0 ? '#f0dca8' : '#ff9a6a'}"/></g><circle cx="${X(i)}" cy="${Y(i)}" r="16.500" fill="${q < 0 ? '#8fc46a' : '#ffb98f'}"/>${txt(X(i), Y(i) + (q < 0 ? 8 : 5), q < 0 ? d : '?', q < 0 ? 22 : 20, '#2a3a1c', B)}${q < 0 ? '' : dots(q + 1, X(i), Y(i) + 12, 2.2, 6.5, '#7a2a10')}`; }).join('')}</g>`);
        const draw = () => { k.$('#br').innerHTML = E.map(([a, b, h], i) => s.b[i] ? (s.b[i] === 2 ? [-6, 6] : [0]).map(o => { const d = `M${X(a) + (h ? 0 : o)} ${Y(a) + (h ? o : 0)}L${X(b) + (h ? 0 : o)} ${Y(b) + (h ? o : 0)}`; return `<path d="${d}" stroke="#5a3a1c" stroke-width="8"/><path d="${d}" stroke="#d8a868" stroke-width="5" stroke-dasharray="6 2"/>`; }).join('') : '').join(''); };
        const press = i => { if (i < 0) return; const n = (s.b[i] + 1) % 3; if (n === 1 && E.some((f, j) => s.b[j] && cross(E[i], f))) return k.sfx('tick'); s.b[i] = n; k.sfx('drop'); draw(); };
        const hit = k.add('<rect width="400" height="440" fill="#0000"/>'); let a;
        k.drag(hit, { start: p => { a = IS.findIndex((_, i) => Math.hypot(X(i) - p.x, Y(i) - p.y) < 27); }, end: (p, tap) => {
            if (tap || a < 0) { let b = -1, m = 20; E.forEach(([u, v, h], i) => { const t = h ? Math.abs(p.y - Y(u)) : Math.abs(p.x - X(u)), z = h ? p.x > X(u) + 12 && p.x < X(v) - 12 : p.y > Y(u) + 12 && p.y < Y(v) - 12; if (z && t < m) { m = t; b = i; } }); return press(b); }
            const dx = p.x - X(a), dy = p.y - Y(a), h = Math.abs(dx) > Math.abs(dy) ? 1 : 0; if (Math.max(Math.abs(dx), Math.abs(dy)) < 30) return; press(E.findIndex(([u, v, w]) => w === h && (h ? dx > 0 ? u === a : v === a : dy > 0 ? u === a : v === a)));
        } }); draw();
        const deg = v => IS.map((_, i) => E.reduce((t, e, j) => t + (e[0] === i || e[1] === i ? v[j] : 0), 0)), join = v => { const S = new Set([0]), q = [0]; for (const x of q) E.forEach(([a, b], j) => { if (v[j]) for (const [m, n] of [[a, b], [b, a]]) if (m === x && !S.has(n)) { S.add(n); q.push(n); } }); return S.size === IS.length; };
        const ok = v => { const d = deg(v); return IS.every((q, i) => Q.includes(i) || d[i] === q[2]) && join(v); };
        return {
            read: () => ok(s.b) ? Q.map(i => deg(s.b)[i]).join('') : '', E, X, Y, IS,
            all: () => { const o = [], v = E.map(() => 0), last = IS.map((_, i) => Math.max(...E.map((e, j) => e[0] === i || e[1] === i ? j : -1))); const rec = j => { if (j === E.length) { if (ok(v)) o.push([Q.map(i => deg(v)[i]).join(''), [...v]]); return; } for (let n = 0; n < 3; n++) { if (n && E.some((f, i) => i < j && v[i] && cross(E[j], f))) break; v[j] = n; const d = deg(v.map((q, i) => i <= j ? q : 0)); if (E[j].slice(0, 2).every(i => Q.includes(i) || d[i] <= IS[i][2] && (last[i] !== j || d[i] === IS[i][2]))) rec(j + 1); } v[j] = 0; }; rec(0); return o; },
            wrong: () => k.shake(k.$('#br'), 6),
            right: async () => { k.burst(200, 210, '#ffe08a', 34, 190); await k.wait(850); }
        };
    },

    /* ─── Les fils de couleur ─── */
    liaisons(k) {
        const s = k.s, EN = k.level.ends, N = 6, Z = 55, X0 = 35, Y0 = 14, COL = ['#e2503f', '#3f8fe0', '#4fb85a', '#f0b42a', '#b060d8'], C = i => [X0 + (i % N + .5) * Z, Y0 + ((i / N | 0) + .5) * Z];
        k.bg(`<rect width="400" height="440" fill="#22262e"/>${range(9, i => `<path d="M${i * 60 - 60} 0l60 440" stroke="#272b34" stroke-width="22"/>`).join('')}${speck(.35)}${VIG}<g filter="url(#sh)"><rect x="${X0 - 8}" y="${Y0 - 8}" width="${N * Z + 16}" height="${N * Z + 16}" rx="12" fill="#12151b"/></g>`);
        k.add(`<g>${range(36, i => { const [x, y] = C(i); return `<rect x="${x - Z / 2 + 2}" y="${y - Z / 2 + 2}" width="${Z - 4}" height="${Z - 4}" rx="7" fill="#2c323d"/>`; }).join('')}<g id="pt"></g>${EN.map((e, c) => e.map(i => { const [x, y] = C(i); return `<circle cx="${x}" cy="${y}" r="18" fill="${COL[c]}"/><circle cx="${x}" cy="${y}" r="7" fill="#fff" opacity=".85"/>`; }).join('')).join('')}
            <g transform="translate(200 398)">${k.level.ask.map((c, i) => `<g transform="translate(${-132 + i * 88} 0)"><circle cx="-14" r="15" fill="${COL[c]}"/><circle cx="-14" r="6" fill="#fff" opacity=".85"/><rect x="8" y="-17" width="28" height="34" rx="6" fill="none" stroke="#7a8494" stroke-width="2.500" stroke-dasharray="5 4"/></g>`).join('')}</g></g>`);
        const draw = () => { k.$('#pt').innerHTML = s.p.map((p, c) => p.length > 1 ? `<path d="M${p.map(i => at(C(i))).join('L')}" stroke="${COL[c]}" stroke-width="20" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity=".92"/>` : '').join(''); };
        const hit = k.add(`<rect x="${X0}" y="${Y0}" width="${N * Z}" height="${N * Z}" fill="#0000"/>`), cell = p => { const x = Math.floor((p.x - X0) / Z), y = Math.floor((p.y - Y0) / Z); return x < 0 || y < 0 || x >= N || y >= N ? -1 : y * N + x; }, own = i => EN.findIndex(e => e.includes(i)); let c = -1;
        const add = i => { const p = s.p[c], l = p.at(-1); if (i < 0 || i === l) return; const j = p.indexOf(i); if (j >= 0) { p.length = j + 1; k.sfx('tick'); return draw(); } if (p.length > 1 && EN[c].includes(l)) return; if (Math.abs(i % N - l % N) + Math.abs((i / N | 0) - (l / N | 0)) !== 1) return; const w = own(i); if (w >= 0 && w !== c) return; s.p.forEach((q, d) => { const m = q.indexOf(i); if (d !== c && m >= 0) q.length = m; }); p.push(i); k.sfx('tick'); draw(); };
        k.drag(hit, { start: p => { const i = cell(p), o = own(i); if (o >= 0) { c = o; s.p[c] = [i]; } else { c = s.p.findIndex(q => q.includes(i)); if (c >= 0) s.p[c].length = s.p[c].indexOf(i) + 1; } if (c >= 0) k.sfx('pick'); draw(); }, move: p => { if (c >= 0) { const i = cell(p), l = s.p[c].at(-1); if (i >= 0 && i !== l) { const dx = i % N - l % N, dy = (i / N | 0) - (l / N | 0); if (dx && dy) add(l + Math.sign(dx)); add(i); } } } }); draw();
        return {
            read: () => s.p.every((p, d) => p.length > 1 && EN[d].includes(p[0]) && EN[d].includes(p.at(-1))) && s.p.flat().length === 36 ? k.level.ask.map(d => s.p[d].length).join('') : '', at: C,
            wrong: () => k.shake(k.$('#pt'), 6),
            right: async () => { k.burst(200, 180, '#fff', 34, 190); await k.wait(850); }
        };
    },

    /* ─── Les ampoules ─── */
    ampoules(k) {
        const s = k.s, W = k.level.walls, CL = k.level.clues, FL = k.level.floor, RW = k.level.rows, N = 6, Z = 57, X0 = 40, Y0 = 24, C = i => [X0 + (i % N + .5) * Z, Y0 + ((i / N | 0) + .5) * Z];
        const see = range(36, i => { const o = []; if (W.includes(i)) return o; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { let x = i % N + a, y = (i / N | 0) + b; while (x >= 0 && y >= 0 && x < N && y < N && !W.includes(y * N + x)) { o.push(y * N + x); x += a; y += b; } } return o; }), nb = i => [i % N ? i - 1 : -1, i % N < N - 1 ? i + 1 : -1, i - N, i + N < 36 ? i + N : -1].filter(j => j >= 0);
        k.bg(`<rect width="400" height="440" fill="#2a2438"/>${range(9, i => `<path d="M0 ${i * 52}h400" stroke="#302a40" stroke-width="22"/>`).join('')}${speck(.35)}${VIG}<g filter="url(#sh)"><rect x="${X0 - 7}" y="${Y0 - 7}" width="${N * Z + 14}" height="${N * Z + 14}" rx="8" fill="#15121e"/></g>`);
        k.add(`<g><g id="gr"></g>${RW.map((y, i) => `<path d="M8 ${Y0 + (y + .5) * Z - 9}l14 9-14 9z" fill="#ffd87a"/>${dots(i + 1, 16, Y0 + (y + .5) * Z + 17, 2.3, 6.5, '#ffd87a')}`).join('')}
            <g transform="translate(200 408)" pointer-events="none"><circle cx="-70" r="9" fill="#ffe27a"/><path d="M-50 0h22m-7-6 7 6-7 6M28 0h22m-7-6 7 6-7 6" stroke="#8a80a4" stroke-width="3.500" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M-7-7l14 14M7-7l-14 14" stroke="#ff8a7a" stroke-width="4" stroke-linecap="round"/><rect x="62" y="-12" width="24" height="24" rx="4" fill="#5a5270"/></g></g>`);
        const lamps = () => range(36, i => i).filter(i => s.g[i] === '1');
        const draw = () => { const L = lamps(), lit = new Set(L.flatMap(i => [i, ...see[i]])); k.$('#gr').innerHTML = range(36, i => { const [x, y] = C(i), q = `x="${x - Z / 2 + 1}" y="${y - Z / 2 + 1}" width="${Z - 2}" height="${Z - 2}" rx="4"`; if (W.includes(i)) return `<rect ${q} fill="#0c0a12"/>${CL[i] === undefined ? '' : txt(x, y + 10, CL[i], 28, '#fff', B)}`; const v = s.g[i]; return `<rect ${q} fill="${lit.has(i) ? '#ffe9a0' : '#5a5270'}"/>${txt(x - 17, y - 11, FL[i], 16, lit.has(i) ? '#7a5a1c' : '#a89ec4', B)}${v === '1' ? `<circle cx="${x + 2}" cy="${y + 4}" r="16" fill="#fff6c8"/><circle cx="${x + 2}" cy="${y + 4}" r="12" fill="#ffd23a"/><path d="M${x - 4} ${y + 16}h12M${x - 3} ${y + 21}h10" stroke="#6a5a4a" stroke-width="3.500"/>` : v === '2' ? `<path d="M${x - 5} ${y - 3}l14 14m0-14l-14 14" stroke="#d8503f" stroke-width="4" stroke-linecap="round"/>` : ''}`; }).join(''); };
        k.tap(k.add(`<rect x="${X0}" y="${Y0}" width="${N * Z}" height="${N * Z}" fill="#0000"/>`), p => { const i = clamp((p.y - Y0) / Z | 0, 0, 5) * N + clamp((p.x - X0) / Z | 0, 0, 5); if (W.includes(i)) return; s.g = s.g.slice(0, i) + (+s.g[i] + 1) % 3 + s.g.slice(i + 1); k.sfx('drop'); draw(); }); draw();
        const ok = L => { const S = new Set(L.flatMap(i => [i, ...see[i]])); return S.size === 36 - W.length && L.every(i => !see[i].some(j => L.includes(j))) && Object.entries(CL).every(([w, n]) => nb(+w).filter(j => L.includes(j)).length === n); }, res = L => RW.map(y => FL[L.find(i => (i / N | 0) === y)]).join('');
        return {
            read: () => ok(lamps()) ? res(lamps()) : '', at: C,
            all: () => { const o = new Map(); const rec = L => { const S = new Set(L.flatMap(i => [i, ...see[i]])), u = range(36, i => i).find(i => !W.includes(i) && !S.has(i)); if (u === undefined) { if (ok(L)) o.set([...L].sort((a, b) => a - b) + '', res(L)); return; } for (const j of [u, ...see[u]]) if (!S.has(j)) rec([...L, j]); }; rec([]); return [...o]; },
            wrong: () => k.shake(k.$('#gr'), 6),
            right: async () => { k.burst(210, 190, '#ffe27a', 34, 190); await k.wait(850); }
        };
    },

    /* ─── Le péage ─── */
    calcul(k) {
        const s = k.s, { ops: OP, plates: PL, from: V0, goal: GO } = k.level, N = 4, Z = 82, X0 = 36, Y0 = 48, C = i => [X0 + (i % N + .5) * Z, Y0 + ((i / N | 0) + .5) * Z], IN = 12, OUT = 3;
        const ap = (v, i) => { const n = +OP[i].slice(1); return OP[i][0] === '+' ? v + n : OP[i][0] === '-' ? v - n : v * n; }, run = p => p.reduce(ap, V0);
        k.bg(`<rect width="400" height="440" fill="#5a4a7a"/>${range(9, i => range(9, j => `<path d="M${i * 50} ${j * 54}l12 12-12 12-12-12z" fill="#63528a"/>`).join('')).join('')}${speck(.3)}${VIG}<g filter="url(#sh)"><rect x="${X0 - 8}" y="${Y0 - 8}" width="${N * Z + 16}" height="${N * Z + 16}" rx="12" fill="#2f2648"/></g>`);
        k.add(`<g>${range(16, i => { const [x, y] = C(i), c = { '+': '#d8f0c8', '-': '#ffd8d0', '×': '#d0e4ff' }[OP[i][0]]; return `<rect x="${x - Z / 2 + 3}" y="${y - Z / 2 + 3}" width="${Z - 6}" height="${Z - 6}" rx="9" fill="${c}"/>${txt(x, y + 11, OP[i].replace('-', '−'), 29, '#2f2648', B)}${PL[i] ? `<circle cx="${x + 25}" cy="${y - 25}" r="12" fill="url(#brass)"/>${txt(x + 25, y - 19, PL[i], 17, '#3a2408', B)}` : ''}`; }).join('')}<path id="tr" fill="none" stroke="#ff7a3a" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" opacity=".75"/>
            <g transform="translate(${C(OUT)[0]} 22)"><g filter="url(#shS)"><rect x="-38" y="-18" width="76" height="34" rx="9" fill="#d8342a"/></g>${txt(0, 7, 'sortie ' + GO, 14.5, '#fff', B)}</g><g transform="translate(${C(IN)[0]} 402)"><path d="M0 10V-8m-9 8 9-9 9 9" stroke="#ffd87a" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>${txt(58, 8, 'entrée ' + V0, 14.5, '#ffd87a', B)}</g></g>`);
        const tk = k.add('<g><circle r="38" fill="#0000"/><g filter="url(#shS)"><circle r="24" fill="#ff7a3a" stroke="#fff" stroke-width="4"/></g><g class="v"></g></g>');
        const pos = () => s.p.length ? C(s.p.at(-1)) : [C(IN)[0], 402], draw = () => { const [x, y] = pos(); tk.setAttribute('transform', `translate(${x} ${y})`); const v = run(s.p); tk.querySelector('.v').innerHTML = txt(0, 8, v, String(v).length > 2 ? 17 : 22, '#fff', B); k.$('#tr').setAttribute('d', s.p.length ? `M${C(IN)[0]} 402L${s.p.map(i => at(C(i))).join('L')}` : ''); };
        k.drag(tk, { start: () => k.sfx('pick'), move: p => {
            const x = Math.floor((p.x - X0) / Z), y = Math.floor((p.y - Y0) / Z); if (p.y > Y0 + N * Z + 8 && s.p.length === 1) { s.p = []; k.sfx('tick'); return draw(); } if (x < 0 || y < 0 || x >= N || y >= N) return; const i = y * N + x, [cx, cy] = C(i); if (Math.hypot(cx - p.x, cy - p.y) > 32) return;
            const j = s.p.indexOf(i); if (j >= 0) { if (j < s.p.length - 1) { s.p.length = j + 1; k.sfx('tick'); draw(); } return; } const l = s.p.at(-1); if (l === undefined ? i !== IN : Math.abs(i % N - l % N) + Math.abs((i / N | 0) - (l / N | 0)) !== 1) return; s.p.push(i); k.sfx('tick'); draw();
        }, end: () => k.sfx('drop') }); draw();
        const code = p => p.map(i => PL[i] || '').join('');
        return {
            read: () => s.p.at(-1) === OUT && run(s.p) === GO ? code(s.p) : '', at: C,
            all: () => { const o = []; const rec = (p, v) => { const i = p.at(-1); if (v < 0) return; if (i === OUT) { if (v === GO) o.push(p.join()); return; } for (const j of [i % N < N - 1 ? i + 1 : -1, i % N ? i - 1 : -1, i + N < 16 ? i + N : -1, i - N]) if (j >= 0 && !p.includes(j)) rec([...p, j], ap(v, j)); }; rec([IN], ap(V0, IN)); return o; },
            wrong: () => k.shake(tk, 6),
            right: async () => { k.burst(...C(OUT), '#ffd87a', 32, 190); await k.wait(850); }
        };
    },

    /* ─── La patinoire ─── */
    patinoire(k) {
        const s = k.s, { rocks: RK, from: ST, goal: GO, floor: FL } = k.level, N = 8, Z = 45, X0 = 20, Y0 = 14, C = i => [X0 + (i % N + .5) * Z, Y0 + ((i / N | 0) + .5) * Z];
        k.bg(`<rect width="400" height="440" fill="#3a6a8a"/>${speck(.3)}${VIG}<g filter="url(#sh)"><rect x="${X0 - 7}" y="${Y0 - 7}" width="${N * Z + 14}" height="${N * Z + 14}" rx="12" fill="#f4faff"/></g><rect x="${X0}" y="${Y0}" width="${N * Z}" height="${N * Z}" rx="5" fill="#bfe4f4"/>${range(16, i => `<path d="M${30 + (i * 79) % 330} ${30 + (i * 131) % 320}l${16 + i % 3 * 9}-${10 + i % 4 * 5}" stroke="#e4f6ff" stroke-width="3" stroke-linecap="round"/>`).join('')}`);
        k.add(`<g pointer-events="none">${range(64, i => { const [x, y] = C(i); return RK.includes(i) ? `<g filter="url(#shS)"><path d="M${x - 20} ${y + 17}l5-27 14-9 16 7 6 29z" fill="#7a8a98"/></g><path d="M${x - 15} ${y - 10}l14-9 16 7-9 5z" fill="#fff"/>` : i === GO ? `<ellipse cx="${x}" cy="${y + 2}" rx="19" ry="15" fill="#12405a"/><path d="M${x - 9} ${y + 2}q8-10 18 0-10 10-18 0zM${x - 9} ${y + 2}l-6-6v12z" fill="#ffb03a"/>` : FL[i] !== undefined ? txt(x, y + 9, FL[i], 25, '#3f7fa8', B) : ''; }).join('')}<circle cx="${C(ST)[0]}" cy="${C(ST)[1]}" r="18" fill="none" stroke="#3f7fa8" stroke-width="3" stroke-dasharray="6 5"/></g>`);
        const pg = k.add('<g pointer-events="none"><g filter="url(#shS)"><ellipse rx="15" ry="18" fill="#2a3448"/></g><ellipse cy="4" rx="10" ry="13" fill="#fff"/><circle cx="-5" cy="-6" r="2.200" fill="#111"/><circle cx="5" cy="-6" r="2.200" fill="#111"/><path d="M-4-1h8l-4 6z" fill="#ff9a2a"/><path d="M-10 17h8M2 17h8" stroke="#ff9a2a" stroke-width="4" stroke-linecap="round"/></g>');
        k.add('<g id="ct"></g>'); const put = p => pg.setAttribute('transform', `translate(${at(p)})`), info = () => { k.$('#ct').innerHTML = txt(110, 414, s.n > 1 ? `${s.n} glissades` : `${s.n} glissade`, 18, '#e4f6ff', B); };
        const slide = (i, a, b) => { let x = i % N, y = i / N | 0; while (true) { const u = x + a, v = y + b; if (u < 0 || v < 0 || u >= N || v >= N || RK.includes(v * N + u)) return y * N + x; x = u; y = v; } };
        let busy = false; const go = async (a, b) => { if (busy) return; const j = slide(s.c, a, b), f = C(s.c), z = C(j); if (j === s.c) { busy = true; k.sfx('tick'); await k.tween(130, v => put([f[0] + a * 7 * Math.sin(v * Math.PI), f[1] + b * 7 * Math.sin(v * Math.PI)])); busy = false; return; } busy = true; noise(.25, .06, 3200, .7); s.c = j; s.n++; k.save(true); info(); await k.tween(90 + Math.hypot(z[0] - f[0], z[1] - f[1]) * 1.1, v => put([lerp(f[0], z[0], v), lerp(f[1], z[1], v)])); put(z); k.sfx('drop'); busy = false; };
        let q; k.drag(k.add(`<rect width="400" height="380" fill="#0000"/>`), { start: () => { q = 0; }, move: (p, d) => { if (!q && Math.max(Math.abs(d.x), Math.abs(d.y)) > 22) { q = 1; Math.abs(d.x) > Math.abs(d.y) ? go(Math.sign(d.x), 0) : go(0, Math.sign(d.y)); } } });
        const rs = k.add(`<g transform="translate(300 408)"><rect x="-76" y="-28" width="152" height="56" fill="#0000"/><g filter="url(#shS)"><rect x="-70" y="-20" width="140" height="40" rx="20" fill="#f4faff"/></g>${txt(0, 6, 'Revenir au départ', 14, '#2a4a64', B)}</g>`); k.tap(rs, () => { if (busy) return; s.c = ST; s.n = 0; put(C(ST)); info(); k.sfx('slide'); });
        put(C(s.c)); info();
        return {
            read: () => k.code, busy: () => busy, C,
            all: () => { let L = [[ST]]; for (let n = 0; n < 9; n++) { const o = L.filter(p => p.at(-1) === GO); if (o.length) return o.map(p => [p.length - 1, p.slice(1, -1).map(i => FL[i]).join('')]); L = L.flatMap(p => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(d => slide(p.at(-1), ...d)).filter(j => !p.includes(j)).map(j => [...p, j])); } return []; },
            wrong: () => k.shake(pg, 6),
            right: async () => { k.burst(...C(GO), '#ffb03a', 30, 180); await k.wait(850); }
        };
    },

    /* ─── Mat en un coup ─── */
    mat(k) {
        const s = k.s, Z = 43, X0 = 40, Y0 = 12, C = i => [X0 + (i % 8 + .5) * Z, Y0 + ((i / 8 | 0) + .5) * Z];
        const SH = { p: '<circle cy="-8" r="6.500"/><path d="M-5-3h10l3 14H-8z"/>', r: '<path d="M-10-16v8l3 3v12h14V-5l3-3v-8H5v4H2.500v-4h-5v4H-5v-4z"/>', n: '<path d="M-9 8q-1-10 5-14l-6 2-2-5q3-7 11-9l1-4 4 4q8 5 7 26z"/>', b: '<circle cy="-17" r="3"/><path d="M0-15q9 7 7 14-2 5-4 8h-6q-2-3-4-8-2-7 7-14z"/>', q: '<path d="M-10 7l-4-19 6 7 2-11 6 10 6-10 2 11 6-7-4 19z"/><circle cx="-14" cy="-13" r="2.500"/><circle cx="-6" cy="-17" r="2.500"/><circle cx="6" cy="-17" r="2.500"/><circle cx="14" cy="-13" r="2.500"/>', k: '<path d="M-2-22h4v4h4v4H2v5h-4v-5h-4v-4h4z"/><path d="M-9 7q-7-12 1-15 5-1 8 4 3-5 8-4 8 3 1 15z"/>' };
        k.bg(`${wood('woodD', 'H', .5)}${VIG}<g filter="url(#sh)"><rect x="${X0 - 30}" y="${Y0 - 7}" width="${8 * Z + 38}" height="${8 * Z + 36}" rx="6" fill="#5a3418"/></g>`);
        k.add(`<g>${range(64, i => { const [x, y] = C(i); return `<rect x="${x - Z / 2}" y="${y - Z / 2}" width="${Z + .3}" height="${Z + .3}" fill="${(i % 8 + (i / 8 | 0)) % 2 ? '#a8713c' : '#f0dcb8'}"/>`; }).join('')}${range(8, i => txt(X0 - 14, Y0 + (7.5 - i) * Z + 7, i + 1, 18, '#ffd87a', B) + txt(X0 + (i + .5) * Z, Y0 + 8 * Z + 21, i + 1, 18, '#ffd87a', B)).join('')}
            <g transform="translate(200 414)"><rect x="-140" y="-19" width="280" height="38" rx="10" fill="#1c0f06" opacity=".6"/>${['→', '↑', '→', '↑'].map((t, i) => `<g transform="translate(${[-104, -60, 34, 78][i]} 0)"><rect x="-17" y="-14" width="34" height="28" rx="6" fill="#5a3418"/>${txt(0, 7, t, 19, i % 2 ? '#8fd4ff' : '#ffb08a', B)}</g>`).join('')}<path d="M-26 0h22m-8-7 8 7-8 7" stroke="#ffd87a" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g></g>`);
        const ns = k.level.pieces.map((c, i) => k.add(`<g><rect x="-21" y="-21" width="42" height="42" fill="#0000"/><g filter="url(#shS)" fill="${c === c.toUpperCase() ? '#fffaf0' : '#2a2a32'}" stroke="${c === c.toUpperCase() ? '#4a3a2a' : '#0c0c10'}" stroke-width="1.600" stroke-linejoin="round"><path d="M-12 11h24v6h-24z"/>${SH[c.toLowerCase()]}</g></g>`));
        const white = i => k.level.pieces[i] < 'a', put = (i, p = C(s.p[i])) => ns[i].setAttribute('transform', `translate(${at(p)})`), vis = i => { ns[i].style.display = s.p[i] < 0 ? 'none' : ''; };
        // les pièces se déplacent librement, comme sur un vrai échiquier : on peut essayer, prendre, tout remettre en place
        ns.forEach((n, i) => { if (s.p[i] >= 0) put(i); vis(i); let o, q; k.drag(n, { start: () => { o = q = C(s.p[i]); n.parentNode.append(n); k.sfx('pick'); }, move: (p, d) => { q = [o[0] + d.x, o[1] + d.y]; put(i, q); }, end: () => { const x = Math.floor((q[0] - X0) / Z), y = Math.floor((q[1] - Y0) / Z), t = y * 8 + x, j = s.p.indexOf(t); if (x >= 0 && y >= 0 && x < 8 && y < 8 && t !== s.p[i] && (j < 0 || white(j) !== white(i))) { if (j >= 0) { s.p[j] = -1; vis(j); } s.p[i] = t; } const f = q, z = C(s.p[i]); k.tween(120, v => put(i, [lerp(f[0], z[0], v), lerp(f[1], z[1], v)])).then(() => n._id == null && put(i)); k.sfx('drop'); } }); });
        return {
            read: () => k.code, at: C,
            wrong: () => Promise.all(ns.map((n, i) => i % 2 || s.p[i] < 0 ? 0 : k.shake(n, 4))),
            right: async () => { k.burst(200, 190, '#ffd87a', 32, 190); await k.wait(850); }
        };
    },

    /* ─── Les anniversaires ─── */
    ages(k) {
        const s = k.s, NM = ['Léa', 'Tom', 'Max'], X = [70, 200, 330], COL = ['#ff9ab8', '#8fc8f0', '#ffd27a'], YR = [-3, -2, -1, 0];
        k.bg(`<rect width="400" height="440" fill="#c85a7a"/>${range(9, i => range(10, j => `<circle cx="${i * 50 + (j % 2) * 25}" cy="${j * 48}" r="6" fill="${['#d86a8a', '#e0809c', '#b84a6a'][(i + j) % 3]}"/>`).join('')).join('')}${speck(.2)}${VIG}`);
        k.add(`<g><g filter="url(#sh)"><path d="M14 14h372v88H14z" fill="#fffdf4"/></g>${k.level.notes.map((t, i) => txt(200, 38 + i * 24, t, 15, '#5a2a3a', S)).join('')}<g filter="url(#sh)"><path d="M0 286h400v18H0z" fill="#fffdf4"/><path d="M0 304h400v136H0z" fill="#8a3a54"/></g>${NM.map((n, i) => txt(X[i], 324, n, 16, '#ffe0ea', B)).join('')}</g>`);
        const cake = (i, n) => `<g transform="translate(${X[i]} 286)"><path d="M-52 0v-46q0-10 10-10h84q10 0 10 10V0z" fill="${COL[i]}"/><path d="M-52-40q9 16 17 0 9 18 18 0 8 16 17 0 9 18 18 0 8 16 17 0 9 14 17 0v-8q0-8-10-8h-84q-10 0-10 8z" fill="#fffaf4"/>${range(Math.max(0, n), j => { const a = Math.min(n, 5), r = j / 5 | 0, c = j % 5, m = Math.min(5, n - r * 5), x = (c - (m - 1) / 2) * 17, y = -58 - r * 10; return `<g opacity="${r ? .85 : 1}"><path d="M${x} ${y}v-26" stroke="${['#e2503f', '#3f8fd0', '#4fae5a'][(j + i) % 3]}" stroke-width="6" stroke-linecap="round"/><path d="M${x} ${y - 44}q7 8 0 14-7-6 0-14z" fill="#ffb03a"/></g>`; }).reverse().join('')}</g>`;
        const ck = NM.map((_, i) => k.add(`<g><g></g><rect x="${X[i] - 60}" y="120" width="120" height="180" fill="#0000"/></g>`));
        const wh = NM.map((_, i) => k.add(`<g transform="translate(${X[i]} 352)"><rect x="-58" y="-26" width="116" height="52" fill="#0000"/><g filter="url(#shS)"><rect x="-24" y="-20" width="48" height="40" rx="8" fill="#fffdf4"/></g><g class="n"></g><path d="M-36-8l-10 8 10 8zM36-8l10 8-10 8z" fill="#ffd87a" stroke="#ffd87a" stroke-width="3" stroke-linejoin="round"/></g>`));
        k.add(`<g><rect x="60" y="404" width="280" height="10" rx="5" fill="#5a2036"/>${YR.map((y, i) => `<circle cx="${70 + i * 86.6}" cy="409" r="6" fill="#e8a0b8"/>`).join('')}</g>`);
        const kn = k.add('<g><rect x="-50" y="-26" width="100" height="52" fill="#0000"/><g filter="url(#shS)"><rect x="-48" y="-15" width="96" height="30" rx="15" fill="#ffd87a"/></g><g class="t"></g></g>');
        const draw = () => { NM.forEach((_, i) => { ck[i].firstChild.innerHTML = cake(i, s.a[i] + YR[s.y]); wh[i].querySelector('.n').innerHTML = txt(0, 10, s.a[i], 27, '#5a2a3a', B); }); kn.setAttribute('transform', `translate(${clamp(70 + s.y * 86.6, 62, 338)} 409)`); kn.querySelector('.t').innerHTML = txt(0, 5, s.y === 3 ? 'aujourd\'hui' : `il y a ${-YR[s.y]} an${s.y < 2 ? 's' : ''}`, 13.5, '#5a2a10', B); };
        wh.forEach((n, i) => { let o, m; const set = v => { s.a[i] = clamp(v, 1, 9); k.sfx('tick'); draw(); }; k.drag(n, { start: () => { o = s.a[i]; m = 0; }, move: (p, d) => { const v = Math.round(d.x / 16); if (v !== m) { m = v; set(o + v); } }, end: (p, tap) => { if (tap && !m) set(o + (p.x > X[i] ? 1 : -1)); } }); });
        let o; k.drag(kn, { start: () => { o = s.y; }, move: (p, d) => { const v = clamp(o + Math.round(d.x / 86), 0, 3); if (v !== s.y) { s.y = v; k.sfx('tick'); draw(); } } }); draw();
        const ok = ([a, b, c]) => c > 1 && a - 1 === 4 * (c - 1) && b > 3 && a - 3 === 3 * (b - 3);
        return {
            read: () => ok(s.a) ? s.a.join('') : '', X, all: () => range(729, n => [n / 81 | 0, (n / 9 | 0) % 9, n % 9].map(v => v + 1)).filter(ok).map(v => v.join('')).join('/'),
            wrong: () => Promise.all(ck.map(n => k.shake(n, 5))),
            right: async () => { k.burst(200, 200, '#ffd87a', 34, 190); await k.wait(850); }
        };
    },

    /* ─── Les chiffres des moines ─── */
    moines(k) {
        const s = k.s, SEG = { 1: [1], 2: [2], 3: [3], 4: [4], 5: [1, 4], 6: [6], 7: [1, 6], 8: [2, 6], 9: [1, 2, 6] }, LN = { 1: [0, 0, 1, 0], 2: [0, 1, 1, 1], 3: [0, 0, 1, 1], 4: [0, 1, 1, 0], 6: [1, 0, 1, 1] }, FL = [[1, 1], [-1, 1], [1, -1], [-1, -1]];
        // unités en haut à droite, dizaines en haut à gauche, centaines en bas à droite, milliers en bas à gauche
        const glyph = (n, z, w, c) => { const d = [n % 10, (n / 10 | 0) % 10, (n / 100 | 0) % 10, n / 1000 | 0]; return `<g stroke="${c}" stroke-width="${w}" stroke-linecap="round" fill="none"><path d="M0-${1.5 * z}V${1.5 * z}"/>${d.map((v, i) => v ? SEG[v].map(q => { const [a, b, e, f] = LN[q], [u, t] = FL[i], m = (x, y) => `${(x * z * u).toFixed(1)} ${((y - 1.5) * z * t).toFixed(1)}`; return `<path d="M${m(a, b)}L${m(e, f)}"/>`; }).join('') : '').join('')}</g>`; };
        k.bg(`<rect width="400" height="440" fill="#5a4a3a"/>${range(10, i => range(5, j => `<rect x="${j * 100 - (i % 2) * 50}" y="${i * 46}" width="96" height="42" rx="4" fill="${(i + j) % 3 ? '#625141' : '#544434'}"/>`).join('')).join('')}${speck(.4)}${VIG}<g filter="url(#sh)"><path d="M16 14h368v196H16z" fill="#f0deb4"/></g><path d="M16 14h368v196H16z" filter="url(#speck)" opacity=".3"/>`);
        k.add(`<g>${k.level.known.map((n, i) => { const x = 62 + (i % 4) * 92, y = 60 + (i / 4 | 0) * 98; return `<g transform="translate(${x - (n > 99 ? 22 : 14)} ${y})">${glyph(n, 21, 5, '#4a2a14')}</g>${txt(x + 24, y + 10, n, n > 99 ? 16 : 21, '#a8341c', B)}`; }).join('')}<g filter="url(#sh)"><path d="M118 226h164v202H118z" fill="#8f8a7e"/></g><path d="M118 226h164v202H118z" filter="url(#speck)" opacity=".5"/><g transform="translate(200 327)">${glyph(+k.code, 54, 17, '#5a554a')}${glyph(+k.code, 54, 10, '#2f2b24')}</g></g>`);
        // calques : cinq signes de base à poser sur la pierre ; toucher un calque le retourne
        const BASE = [1, 2, 3, 4, 6], home = i => i < 3 ? [58, 262 + i * 70] : [342, 262 + (i - 3) * 70];
        const ns = BASE.map((v, i) => k.add(`<g><rect x="-34" y="-34" width="68" height="68" fill="#0000"/><g class="t"></g></g>`));
        const put = i => { const q = s.c[i], on = q[0] >= 0, [x, y] = on ? q : home(i); ns[i].setAttribute('transform', `translate(${x} ${y})`); const [u, t] = FL[q[2]], [a, b, e, f] = LN[BASE[i]], z = on ? 54 : 34; ns[i].querySelector('.t').innerHTML = `<rect x="-30" y="-30" width="60" height="60" rx="8" fill="#ffd87a" opacity="${on ? .22 : .9}"/><g transform="scale(${u} ${t})"><path d="M${-z / 2} ${-z / 2}v${z}" stroke="${on ? '#ffd87a' : '#8a6a34'}" stroke-width="3" stroke-dasharray="4 4"/><path d="M${(a - .5) * z} ${(b - .5) * z}L${(e - .5) * z} ${(f - .5) * z}" stroke="#d8402a" stroke-width="${on ? 9 : 7}" stroke-linecap="round" opacity="${on ? .85 : 1}"/></g>`; };
        ns.forEach((n, i) => { put(i); let o; k.drag(n, { start: () => { o = s.c[i][0] >= 0 ? s.c[i] : home(i); n.parentNode.append(n); k.sfx('pick'); }, move: (p, d) => { if (Math.hypot(d.x, d.y) < 7) return; s.c[i] = [Math.round(clamp(o[0] + d.x, 20, 380)), Math.round(clamp(o[1] + d.y, 20, 420)), s.c[i][2]]; put(i); }, end: (p, tap) => { if (tap) s.c[i][2] = (s.c[i][2] + 1) % 4; else if (Math.abs(s.c[i][0] - 200) > 95 || s.c[i][1] < 215) s.c[i] = [-1, 0, s.c[i][2]]; put(i); k.sfx('drop'); } }); });
        return {
            read: () => k.code, home,
            wrong: () => Promise.all(ns.map(n => k.shake(n, 5))),
            right: async () => { k.burst(200, 327, '#ffd87a', 32, 180); await k.wait(850); }
        };
    },

    /* ─── La pièce manquante ─── */
    matrices(k) {
        const s = k.s, Z = 88, X0 = 68, Y0 = 52, C = i => [X0 + (i % 3 + .5) * Z, Y0 + ((i / 3 | 0) + .5) * Z], OX = i => 36 + i * 65.6, COL = ['#e2503f', '#3f8fd0', '#e8a82a'];
        // dessins : [genre, paramètres…]
        const art = ([t, a, b, c]) => {
            if (t === 'n') { const P = { 1: [[0, 0]], 2: [[-13, 0], [13, 0]], 3: [[-13, 11], [13, 11], [0, -12]] }[a]; return P.map(([x, y]) => `<g transform="translate(${x} ${y})" fill="${COL[c]}">${['<circle r="10.500"/>', '<rect x="-9.500" y="-9.500" width="19" height="19"/>', '<path d="M0-12L12 9H-12z"/>'][b]}</g>`).join(''); }
            if (t === 'x') return `<g stroke="#2a3a5a" stroke-width="5.500" stroke-linecap="round" fill="none">${['M-24-24L24 24', 'M24-24L-24 24', 'M0-27V27', 'M-27 0H27'].map((d, i) => a >> i & 1 ? `<path d="${d}"/>` : '').join('')}${a >> 4 & 1 ? '<circle r="17"/>' : ''}</g>`;
            const [x, y] = polar(0, 0, 25, b * 45 - 90); return `<circle r="25" fill="none" stroke="#8a94a8" stroke-width="2.500"/><g transform="rotate(${a * 90})"><path d="M-9 8L0-17 9 8z" fill="${c ? '#2a3a5a' : 'none'}" stroke="#2a3a5a" stroke-width="3.500" stroke-linejoin="round"/></g><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="6.500" fill="#e2503f"/>`;
        };
        const CELL = [(r, c) => ['n', r + 1, c, (r + c) % 3], (r, c) => ['x', [[5, 18, 23], [24, 9, 17], [14, 19, 29]][r][c]], (r, c) => ['r', (r + c) % 4, (r * 2 + c * 3) % 8, (r + c) % 2]];
        const OPT = [[['n', 3, 2, 0], ['n', 2, 2, 1], ['n', 3, 1, 1], ['n', 3, 2, 1], ['n', 3, 0, 2], ['n', 3, 2, 2]], [['x', 31], ['x', 29], ['x', 2], ['x', 13], ['x', 28], ['x', 21]], [['r', 0, 1, 0], ['r', 0, 2, 1], ['r', 1, 2, 0], ['r', 2, 2, 0], ['r', 0, 4, 0], ['r', 0, 2, 0]]];
        k.bg(`<rect width="400" height="440" fill="#c8d4c0"/>${range(10, i => `<path d="M${i * 44} 0v440" stroke="#bfccb6" stroke-width="18"/>`).join('')}${speck(.2)}${VIG}`);
        const bd = k.add('<g></g>'), tab = range(3, i => k.add(`<g transform="translate(${136 + i * 64} 26)"><rect x="-31" y="-26" width="62" height="50" fill="#0000"/><rect class="b" x="-26" y="-17" width="52" height="34" rx="10"/>${dots(i + 1, 0, 0, 4.5, 13, '#2a3a5a')}</g>`));
        const ops = k.add('<g></g>'); let ns = [];
        const page = () => {
            const m = s.m; tab.forEach((n, i) => { const b = n.querySelector('.b'); b.setAttribute('fill', i === m ? '#ffd87a' : '#fff8'); }); bd.innerHTML = `<g filter="url(#sh)"><rect x="${X0 - 8}" y="${Y0 - 6}" width="${3 * Z + 16}" height="${3 * Z + 14}" rx="10" fill="#fffdf6"/></g>` + range(9, i => { const [x, y] = C(i); return `<rect x="${x - Z / 2 + 4}" y="${y - Z / 2 + 4}" width="${Z - 8}" height="${Z - 8}" rx="8" fill="${i < 8 ? '#eef2ea' : '#fff3cf'}" ${i < 8 ? '' : 'stroke="#c8a24a" stroke-width="3" stroke-dasharray="8 6"'}/>${i < 8 ? `<g transform="translate(${x} ${y})">${art(CELL[m](i / 3 | 0, i % 3))}</g>` : ''}`; }).join('');
            ops.innerHTML = ''; ns = OPT[m].map((o, i) => k.add(`<g><rect x="-33" y="-38" width="66" height="84" fill="#0000"/><g filter="url(#shS)"><rect class="c" x="-30" y="-34" width="60" height="60" rx="8" fill="#fffdf6"/></g><g transform="translate(0 -4) scale(.880)">${art(o)}</g></g>`, ops)); range(6, i => k.add(`<g pointer-events="none">${txt(OX(i), 427, i + 1, 19, '#2a3a5a', B)}</g>`, ops));
            ns.forEach((n, i) => { const pos = () => s.o[m] === i ? [C(8)[0], C(8)[1] + 4] : [OX(i), 380], put = (p = pos()) => n.setAttribute('transform', `translate(${at(p)})`); n._put = put; put(); let o, q; k.drag(n, { start: () => { o = q = pos(); n.parentNode.append(n); k.sfx('pick'); }, move: (p, d) => { q = [o[0] + d.x, o[1] + d.y]; put(q); }, end: () => { const on = Math.hypot(q[0] - C(8)[0], q[1] - C(8)[1]) < 58, was = s.o[m]; if (on) s.o[m] = i; else if (was === i) s.o[m] = -1; if (on && was >= 0 && was !== i) ns[was]._put(); const f = q, z = pos(); k.tween(130, v => n._id == null && put([lerp(f[0], z[0], v), lerp(f[1], z[1], v)])); k.sfx('drop'); } }); });
        };
        tab.forEach((n, i) => k.tap(n, () => { s.m = i; k.sfx('slide'); page(); })); page();
        return {
            read: () => range(3, m => OPT[m].findIndex(o => o + '' === CELL[m](2, 2) + '') + 1).join(''), tab: i => [136 + i * 64, 26], opt: i => [OX(i), 380], hole: C(8),
            rule: range(3, r => { const [a, b, c] = range(3, q => CELL[1](r, q)[1]); return (a ^ b) === c; }).every(Boolean),
            wrong: () => k.shake(bd, 6),
            right: async () => { k.burst(200, 184, '#ffd87a', 32, 190); await k.wait(850); }
        };
    },

    /* ─── La carte de randonnée ─── */
    courbes(k) {
        const s = k.s, HL = k.level.hills, TG = k.level.trips, W = 300, H = 216, X0 = 50, Y0 = 20, GY = i => Y0 + 18 + i * 36, hgt = (x, y) => HL.reduce((a, [cx, cy, r, h]) => a + h * Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (2 * r * r)), 0);
        k.bg(`<rect width="400" height="440" fill="#3a5a3f"/>${range(9, i => `<path d="M${i * 50} 0v440" stroke="#406246" stroke-width="20"/>`).join('')}${speck(.35)}${VIG}<g filter="url(#sh)"><rect x="8" y="${Y0 - 10}" width="384" height="${H + 20}" rx="8" fill="#f4eed8"/></g>`);
        const { c, g } = k.canvas(true), m = document.createElement('canvas'); m.width = W * 2; m.height = H * 2;
        { const q = m.getContext('2d'), im = q.createImageData(W * 2, H * 2), L = new Float32Array(W * H * 4); for (let y = 0; y < H * 2; y++) for (let x = 0; x < W * 2; x++) L[y * W * 2 + x] = hgt(x / 2, y / 2); const col = [[190, 214, 160], [206, 218, 158], [224, 220, 152], [232, 206, 138], [226, 184, 122], [212, 158, 108], [196, 134, 98], [232, 226, 220]]; for (let y = 0; y < H * 2; y++) for (let x = 0; x < W * 2; x++) { const o = y * W * 2 + x, v = Math.max(0, L[o] * 9 | 0), e = x && y && (Math.floor(L[o - 1] * 9) !== Math.floor(L[o] * 9) || Math.floor(L[o - W * 2] * 9) !== Math.floor(L[o] * 9)), [r, a, b] = e ? [138, 98, 58] : col[Math.min(7, v)]; im.data.set([r, a, b, 255], o * 4); } q.putImageData(im, 0, 0); }
        k.redraw = () => { g.setTransform(c._z, 0, 0, c._z, 0, 0); g.clearRect(0, 0, 400, 440); g.drawImage(m, X0, Y0, W, H); };
        k.redraw();
        const PY = 414, prof = ([a, b]) => range(61, i => { const u = i / 60; return [X0 + u * W, PY - 118 * Math.min(1.05, hgt(u * W, lerp(GY(a), GY(b), u) - Y0))]; });
        k.add(`<g>${range(6, i => [28, 372].map(x => `<circle cx="${x}" cy="${GY(i)}" r="13" fill="#2f4a34"/>${txt(x, GY(i) + 6.5, i + 1, 18, '#fff', B)}`).join('')).join('')}<path id="ln" stroke="#d8342a" stroke-width="4" stroke-linecap="round" stroke-dasharray="9 6"/><g filter="url(#sh)"><rect x="8" y="270" width="384" height="158" rx="8" fill="#fffdf4"/></g>${range(4, i => `<path d="M${X0} ${PY - 30 * i}h${W}" stroke="#dfe4d4" stroke-width="1.500"/>`).join('')}<path id="tg" fill="#b8c8a0" stroke="#7a8f60" stroke-width="2"/><path id="pf" fill="none" stroke="#d8342a" stroke-width="3.500" stroke-linejoin="round"/></g>`);
        const tb = range(2, i => k.add(`<g transform="translate(${i ? 371 : 29} 296)"><rect x="-22" y="-26" width="44" height="52" fill="#0000"/><rect class="b" x="-16" y="-16" width="32" height="32" rx="8" stroke="#7a8f60" stroke-width="2"/>${dots(i + 1, 0, 0, 3.6, 10, '#2f4a34')}</g>`));
        const kn = [0, 1].map(e => k.add('<g><circle r="26" fill="#0000"/><g filter="url(#shS)"><circle r="13" fill="#d8342a" stroke="#fff" stroke-width="3.500"/></g></g>'));
        const draw = () => { const L = s.l, P = q => 'M' + prof(q).map(at).join('L'); kn.forEach((n, e) => n.setAttribute('transform', `translate(${e ? X0 + W : X0} ${GY(L[e])})`)); k.$('#ln').setAttribute('d', `M${X0} ${GY(L[0])}L${X0 + W} ${GY(L[1])}`); k.$('#pf').setAttribute('d', P(L)); k.$('#tg').setAttribute('d', P(TG[s.t]) + `V${PY}H${X0}z`); tb.forEach((n, i) => n.querySelector('.b').setAttribute('fill', i === s.t ? '#ffd87a' : '#fff')); };
        kn.forEach((n, e) => { let o; k.drag(n, { start: () => { o = s.l[e]; k.sfx('pick'); }, move: (p, d) => { const v = clamp(o + Math.round(d.y / 36), 0, 5); if (v !== s.l[e]) { s.l[e] = v; k.sfx('tick'); draw(); } } }); });
        tb.forEach((n, i) => k.tap(n, () => { s.t = i; k.sfx('slide'); draw(); })); draw();
        const dif = (a, b) => { const p = prof(a), q = prof(b); return p.reduce((t, v, i) => t + Math.abs(v[1] - q[i][1]), 0) / p.length; };
        return {
            read: () => TG.map(q => q.map(v => v + 1).join('')).join(''), GY, X: [X0, X0 + W], gap: () => Math.min(...TG.map(t => Math.min(...range(36, n => [n / 6 | 0, n % 6]).filter(q => q + '' !== t + '').map(q => dif(q, t))))),
            wrong: () => k.shake(k.$('#pf'), 6),
            right: async () => { k.burst(200, 130, '#ffd87a', 32, 190); await k.wait(850); }
        };
    },

    /* ─── Le spirographe ─── */
    spirographe(k) {
        const s = k.s, RT = [[1, 3], [1, 4], [2, 5], [1, 6], [3, 7], [3, 8], [2, 9], [5, 12]], HO = [.35, .62, .9, 1.2, 1.55], TG = k.level.targets;
        const curve = ([w, h], R) => { const [p, q] = RT[w], r = R * p / q, d = r * HO[h], N = 90 * p + 60 * 4, m = R - r + d, z = R / m; return 'M' + range(N + 1, i => { const t = i / N * 360 * p, u = (R - r) / r * t; return `${(((R - r) * Math.cos(t * RAD) + d * Math.cos(u * RAD)) * z).toFixed(1)} ${(((R - r) * Math.sin(t * RAD) - d * Math.sin(u * RAD)) * z).toFixed(1)}`; }).join('L'); };
        k.bg(`<rect width="400" height="440" fill="#d8a8b8"/>${range(8, i => `<circle cx="${(i * 131) % 420}" cy="${(i * 87) % 440}" r="${40 + i % 3 * 20}" fill="#d29cae"/>`).join('')}${speck(.2)}${VIG}`);
        k.add(`<g>${TG.map((t, i) => `<g transform="translate(66 ${80 + i * 128})"><g filter="url(#shS)"><rect x="-54" y="-58" width="108" height="116" rx="6" fill="#fffdf6"/></g><path d="${curve(t, 44)}" fill="none" stroke="#7a3a8a" stroke-width="1.700" stroke-linejoin="round"/>${dots(i + 1, 0, 51, 3.2, 10, '#c8402a')}</g>`).join('')}<g filter="url(#sh)"><rect x="134" y="16" width="252" height="256" rx="8" fill="#fffdf6"/></g><circle cx="260" cy="144" r="118" fill="none" stroke="#e8dcd0" stroke-width="3"/><path id="cv" transform="translate(260 144)" fill="none" stroke="#2f6ac0" stroke-width="2.200" stroke-linejoin="round" stroke-linecap="round"/></g>`);
        const kn = [['roue', RT.length, 108, '#7a3a8a'], ['trou', HO.length, 292, '#2f6ac0']].map(([t, n, x, c], e) => k.add(`<g transform="translate(${x} 350)"><circle r="70" fill="#0000"/><g filter="url(#sh)"><circle r="56" fill="${c}"/></g><circle r="31" fill="#fffdf6"/><g class="n"></g>${txt(0, 77, t, 17, '#4a1c34', B)}${range(n, i => { const [a, b] = polar(0, 0, 44, i * 360 / n - 90); return `<circle cx="${a.toFixed(1)}" cy="${b.toFixed(1)}" r="4" fill="#fff" opacity=".6"/>`; }).join('')}<g class="p"><circle cy="-44" r="7" fill="#ffd87a"/></g></g>`));
        let an = 0; const cv = k.$('#cv');
        // la plume retrace la figure à chaque réglage
        const draw = async anim => { const me = ++an, v = [s.w, s.h]; kn.forEach((n, e) => { n.querySelector('.n').innerHTML = txt(0, 11, v[e] + 1, 32, '#3a2a40', B); n.querySelector('.p').setAttribute('transform', `rotate(${v[e] * 360 / (e ? HO.length : RT.length)})`); }); cv.setAttribute('d', curve(v, 106)); if (!anim) { cv.removeAttribute('stroke-dasharray'); return; } const L = cv.getTotalLength(); cv.setAttribute('stroke-dasharray', L); await k.tween(700, (_, u) => me === an && cv.setAttribute('stroke-dashoffset', L * (1 - u)), t => t); if (me === an) { cv.removeAttribute('stroke-dasharray'); cv.removeAttribute('stroke-dashoffset'); } };
        kn.forEach((n, e) => { const c = [e ? 292 : 108, 350], N = e ? HO.length : RT.length, K = e ? 'h' : 'w'; let l, a, o; k.drag(n, { start: p => { l = ang(p, c); a = 0; o = s[K]; }, move: p => { const q = ang(p, c); a += mod(q - l + 180, 360) - 180; l = q; const v = mod(o + Math.round(a * N / 360), N); if (v !== s[K]) { s[K] = v; k.sfx('tick'); draw(true); } }, end: (p, tap) => { if (tap) { s[K] = (s[K] + 1) % N; k.sfx('tick'); draw(true); } } }); }); draw(false);
        return {
            read: () => TG.map(t => t.map(v => v + 1).join('')).join(''), knob: e => [e ? 292 : 108, 350],
            wrong: () => k.shake(cv, 6),
            right: async () => { k.burst(260, 144, '#ffd87a', 34, 190); await k.wait(850); }
        };
    },

    /* ─── Les éprouvettes ─── */
    tubes(k) {
        const s = k.s, COL = ['#e2503f', '#3f8fe0', '#4fb85a', '#f0b42a', '#a860d8'], DG = k.level.digits, ASK = k.level.ask, X = i => 40 + i * 53.4, BY = 300, H = 40, W = 17;
        k.bg(`<rect width="400" height="440" fill="#2f4a5a"/>${range(9, i => `<path d="M0 ${i * 52}h400" stroke="#35525f" stroke-width="22"/>`).join('')}${speck(.35)}${VIG}<g filter="url(#sh)"><rect x="8" y="${BY - 34}" width="384" height="62" rx="10" fill="url(#woodM)"/></g>`);
        k.add(`<g transform="translate(200 398)">${ASK.map((c, i) => `<g transform="translate(${-120 + i * 80} 0)"><g filter="url(#shS)"><rect x="-28" y="-26" width="56" height="52" rx="12" fill="#1c3442"/></g><circle r="16" fill="${COL[c]}"/></g>`).join('')}</g>`);
        const done = t => t.length === 4 && new Set(t).size === 1; let sel = -1, busy = false;
        const ns = s.t.map((_, i) => k.add(`<g><g></g><rect x="${-26}" y="${-250}" width="52" height="290" fill="#0000"/></g>`));
        const tube = (t, i) => `${t.map((c, j) => `<path d="M${-W} ${-j * H}v${-H}h${2 * W}v${H}${j ? `H${-W}` : `a${W} ${W} 0 0 1-${2 * W} 0`}z" fill="${COL[c]}"/>`).join('')}<path d="M${-W - 2} -188V0a${W + 2} ${W + 2} 0 0 0 ${2 * W + 4} 0V-188" fill="#ffffff14" stroke="#dff0f8" stroke-width="3.500"/><path d="M${-W + 6} -176V-6" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".35"/><rect x="${-W - 6}" y="-194" width="${2 * W + 12}" height="8" rx="4" fill="#dff0f8"/>${done(t) ? `<g filter="url(#shS)"><path d="M-17-190h34v-30q0-6-6-6h-22q-6 0-6 6z" fill="#c8935a"/></g>${txt(0, -199, DG[t[0]], 24, '#3a1c08', B)}` : ''}`;
        const draw = i => { ns[i].firstChild.innerHTML = tube(s.t[i], i); ns[i].setAttribute('transform', `translate(${X(i)} ${BY - (sel === i ? 22 : 0)})`); }; ns.forEach((_, i) => draw(i));
        // on ne verse que sur la même couleur ou dans un tube vide, comme une vraie superposition de liquides
        ns.forEach((n, i) => k.tap(n, async () => {
            if (busy) return; if (sel < 0) { if (!s.t[i].length || done(s.t[i])) return k.sfx('tick'); sel = i; k.sfx('pick'); return draw(i); }
            const a = sel; sel = -1; if (a === i) { k.sfx('drop'); return draw(i); } const A = s.t[a], T = s.t[i], c = A.at(-1); if (T.length > 3 || T.length && T.at(-1) !== c) { k.sfx('tick'); draw(a); return k.shake(ns[a], 4, 240); }
            busy = true; n.parentNode.append(ns[a]); const d = i > a ? 1 : -1, x = X(i) - d * 34; await k.tween(180, v => ns[a].setAttribute('transform', `translate(${lerp(X(a), x, v)} ${lerp(BY - 22, BY - 60, v)}) rotate(${d * 52 * v} 0 -188)`)); noise(.3, .07, 900, .8); while (A.length && A.at(-1) === c && T.length < 4) { T.push(A.pop()); ns[a].firstChild.innerHTML = tube(A, a); draw(i); await k.wait(90); } await k.tween(180, v => ns[a].setAttribute('transform', `translate(${lerp(x, X(a), v)} ${lerp(BY - 60, BY, v)}) rotate(${d * 52 * (1 - v)} 0 -188)`)); draw(a); k.sfx('drop'); k.save(true); busy = false;
        }));
        return {
            read: () => s.t.every(t => !t.length || done(t)) ? ASK.map(c => DG[c]).join('') : '', X, busy: () => busy,
            wrong: () => Promise.all(ns.map(n => k.shake(n, 4))),
            right: async () => { k.burst(200, 200, '#fff', 34, 190); await k.wait(850); }
        };
    }
};
