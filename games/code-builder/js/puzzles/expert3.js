import { digit, txt, clamp, lerp, mod, polar, range, seeded, starPath, wood, speck, VIG, noise, tone, RAD } from '../core/kit.js';

const dots = (n, x, y, r, gap, c) => range(n, j => `<circle cx="${x + (j - (n - 1) / 2) * gap}" cy="${y}" r="${r}" fill="${c}"/>`).join('');
const B = 'font-weight="800"';
// flèche tournante : d = 1 dans le sens des aiguilles d'une montre, -1 dans l'autre
const swirl = (r, d, c, w) => { const [x, y] = polar(0, 0, r, -30), [u, v] = polar(0, 0, r, 222); return `<g transform="scale(${d} 1)"><path d="M${x.toFixed(1)} ${y.toFixed(1)}A${r} ${r} 0 1 1 ${u.toFixed(1)} ${v.toFixed(1)}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round"/><path d="M-1-6.500L9.500 0-1 6.500z" transform="translate(${u.toFixed(1)} ${v.toFixed(1)}) rotate(-24) scale(${(r / 9).toFixed(2)})" fill="${c}"/></g>`; };

export default {
    /* ─── Les gratte-ciel ─── */
    gratteciel(k) {
        const s = k.s, CL = k.level.clues, MK = k.level.marks, Z = 66, X0 = 68, Y0 = 72, at = i => [X0 + (i % 4 + .5) * Z, Y0 + ((i / 4 | 0) + .5) * Z], COL = ['#5a8ad8', '#4fae9a', '#e8a83a', '#e2604a'];
        const line = q => { const a = q >> 2, j = q % 4; return range(4, n => a === 0 ? n * 4 + j : a === 1 ? j * 4 + 3 - n : a === 2 ? (3 - n) * 4 + j : j * 4 + n); };
        k.bg(`<rect width="400" height="440" fill="#2c3550"/>${range(9, i => `<path d="M${i * 50} 0v440M0 ${i * 55}h400" stroke="#343e5e" stroke-width="2"/>`).join('')}${speck(.35)}${VIG}<g filter="url(#sh)"><rect x="${X0 - 10}" y="${Y0 - 10}" width="${4 * Z + 20}" height="${4 * Z + 20}" rx="10" fill="#1b2136"/></g>`);
        const eye = (x, y, a) => `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M-9 0q9-9 18 0-9 9-18 0z" fill="#cfd8f0"/><circle r="3.200" fill="#1b2136"/></g>`;
        k.add(`<g>${CL.map((v, q) => { if (!v) return ''; const [x, y] = at(line(q)[0]), a = q >> 2, d = Z / 2 + 28, dx = [0, d, 0, -d][a], dy = [-d, 0, d, 0][a]; return `${txt(x + dx + (a % 2 ? 0 : -9), y + dy + 9, v, 25, '#ffd87a', B)}${eye(x + dx + (a % 2 ? 0 : 13), y + dy + (a % 2 ? 17 : 1), 0)}`; }).join('')}
            <g transform="translate(200 408)">${[1, 2, 3, 4].map(n => `<g transform="translate(${-108 + n * 40} 0)"><rect x="-13" y="${14 - n * 9}" width="26" height="${n * 9}" fill="${COL[n - 1]}"/>${range(n, j => `<path d="M-7 ${10 - j * 9}h4M3 ${10 - j * 9}h4" stroke="#fff" stroke-width="3" opacity=".7"/>`).join('')}</g>`).join('')}</g></g>`);
        const cs = range(16, i => { const [x, y] = at(i), m = MK.indexOf(i), n = k.add(`<g><rect x="${x - Z / 2 + 2}" y="${y - Z / 2 + 2}" width="${Z - 4}" height="${Z - 4}" rx="6" fill="${m < 0 ? '#4a5678' : '#7a6a3a'}"/><g class="b"></g>${m < 0 ? '' : dots(m + 1, x, y + Z / 2 - 8, 3, 9, '#ffd87a')}</g>`); k.tap(n, () => { s.g[i] = (s.g[i] + 1) % 5; k.sfx('drop'); draw(i); }); return n; });
        // immeuble vu de haut : plus il est haut, plus il s'élève
        const draw = i => { const v = s.g[i], [x, y] = at(i), h = v * 4.5, w = 19; cs[i].querySelector('.b').innerHTML = v ? `<path d="M${x - w} ${y + w - 3}v${-2 * w}l0-${h}h${2 * w}v${2 * w + h}z" fill="#0005"/><path d="M${x - w} ${y + w - 6 - h}h${2 * w}v${h}h-${2 * w}z" fill="${COL[v - 1]}"/><path d="M${x - w} ${y + w - 6 - h}h${2 * w}v${h}h-${2 * w}z" fill="#0004"/><rect x="${x - w}" y="${y - w - 6 - h}" width="${2 * w}" height="${2 * w}" fill="${COL[v - 1]}" stroke="#fff" stroke-opacity=".5" stroke-width="2"/>${txt(x, y + 3 - h, v, 25, '#fff', B)}` : ''; };
        range(16, draw);
        const seen = q => { let m = 0, n = 0; for (const i of line(q)) if (s.g[i] > m) { m = s.g[i]; n++; } return n; };
        return {
            read: () => { const u = a => new Set(a).size === 4 && a.every(Boolean); return range(4, r => u(range(4, c => s.g[r * 4 + c])) && u(range(4, c => s.g[c * 4 + r]))).every(Boolean) && CL.every((v, q) => !v || seen(q) === v) ? MK.map(i => s.g[i]).join('') : ''; }, at,
            all: () => { const g = Array(16).fill(0), o = []; const rec = i => { if (i === 16) { s.g = g; if (CL.every((v, q) => !v || seen(q) === v)) o.push(MK.map(j => g[j]).join('')); return; } for (let v = 1; v < 5; v++) { if (range(i % 4, c => g[i - 1 - c]).includes(v) || range(i / 4 | 0, r => g[i - 4 - r * 4]).includes(v)) continue; g[i] = v; rec(i + 1); } g[i] = 0; }; const keep = s.g; rec(0); s.g = keep; return o.join('/'); },
            wrong: () => Promise.all(cs.map((n, i) => i % 2 ? 0 : k.shake(n, 4))),
            right: async () => { k.burst(200, 200, '#ffd87a', 34, 190); await k.wait(850); }
        };
    },

    /* ─── Les voisins ─── */
    voisins(k) {
        const s = k.s, X = [64, 155, 246, 337], RC = ['#d8402a', '#3f7fd0', '#4a9a4a', '#f0b42a'], DOOR = k.level.doors;
        const pet = [
            '<path d="M-13-4V-18l8 6H5l8-6V-4q2 16-13 17-15-1-13-17z" fill="#8a8f9a"/><circle cx="-5" cy="-2" r="2.200" fill="#1c1c22"/><circle cx="5" cy="-2" r="2.200" fill="#1c1c22"/><path d="M-2.500 4h5L0 7z" fill="#ff9aa8"/><path d="M-6 6l-11-2M-6 8l-10 3M6 6l11-2M6 8l10 3" stroke="#4a4f5a" stroke-width="1.500"/>',
            '<path d="M-12-13q12-5 24 0 3 26-12 27-15-1-12-27z" fill="#b87a42"/><path d="M-12-13q-9 1-7 17 6 3 9-5zM12-13q9 1 7 17-6 3-9-5z" fill="#7a4a22"/><circle cx="-5" cy="-3" r="2.200" fill="#1c1c22"/><circle cx="5" cy="-3" r="2.200" fill="#1c1c22"/><ellipse cy="4" rx="4" ry="3" fill="#1c1c22"/>',
            '<path d="M-14 2q0-17 15-17 13 0 13 13 0 15-15 15-9 0-13-11z" fill="#3fa8d8"/><path d="M13-6l9 4-9 4z" fill="#f0a02a"/><circle cx="6" cy="-6" r="2.300" fill="#1c1c22"/><path d="M-8 0q8-5 11 2-5 8-11-2z" fill="#2a7aa8"/><path d="M-13 3l-8 6 9 1z" fill="#2a7aa8"/>',
            '<path d="M-10 0q10-14 25 0-15 14-25 0z" fill="#ff8a3a"/><path d="M-8 0l-12-9v18z" fill="#e8641a"/><circle cx="7" cy="-2" r="2.300" fill="#1c1c22"/><path d="M0-7q3 7 0 14" stroke="#fff" stroke-width="2.500" fill="none" opacity=".7"/>'
        ];
        const roof = c => `<path d="M-36 14L0-18 36 14z" fill="${RC[c]}" stroke="#0004" stroke-width="2" stroke-linejoin="round"/>`;
        k.bg(`<rect width="400" height="440" fill="#a8d4e8"/><path d="M40 40q10-18 26-6 16-10 22 8 14 2 8 12H36q-8-10 4-14zM280 28q8-14 22-5 14-8 18 7 12 2 7 10h-50q-7-8 3-12z" fill="#fff" opacity=".8"/><rect y="150" width="400" height="290" fill="#7ab85a"/><rect y="172" width="400" height="14" fill="#c9b48a"/>`);
        k.add(`<g>${X.map((x, i) => `<g transform="translate(${x} 0)"><g filter="url(#shS)"><rect x="-32" y="72" width="64" height="94" fill="#f8ecd6"/></g><path d="M-38 74L0 40 38 74z" fill="none" stroke="#8a7a5e" stroke-width="2.500" stroke-dasharray="5 4"/><rect x="-23" y="84" width="46" height="42" rx="6" fill="#dcd0b6" stroke="#b8a682" stroke-width="2" stroke-dasharray="5 4"/><rect x="-12" y="134" width="24" height="32" rx="3" fill="#6b4a2c"/><rect x="-10" y="138" width="20" height="18" rx="3" fill="#fff"/>${txt(0, 153, DOOR[i], 17, '#2a2420', B)}</g>`).join('')}
            <g filter="url(#sh)"><rect x="12" y="248" width="376" height="182" rx="12" fill="#fffaf0"/></g>${k.level.rules.map((t, i) => `<circle cx="32" cy="${270 + i * 23.5}" r="3.500" fill="#d8402a"/>${txt(44, 275 + i * 23.5, t, 15, '#2a2420', 'font-weight="600" style="text-anchor:start"')}`).join('')}
            <g transform="translate(0 416)">${[0, 1, 2, 3].map(i => `<g transform="translate(${118 + i * 55} -1) scale(.62)">${pet[i]}</g>${i < 3 ? `<path d="M${139 + i * 55}-1h12m-4-4 4 4-4 4" stroke="#8a7a5e" stroke-width="2.500" fill="none" stroke-linecap="round"/>` : ''}`).join('')}</g></g>`);
        const hr = i => [46 + i * 52, 219], hp = i => [257 + i * 41, 217];
        const rf = k.tokens({ html: i => `<rect x="-36" y="-22" width="72" height="42" fill="#0000"/><g filter="url(#shS)">${roof(i)}</g>`, home: hr, slots: X.map(x => [x, 60]), a: s.r, r: 48 });
        const pt = k.tokens({ html: i => `<circle r="25" fill="#0000"/><g filter="url(#shS)">${pet[i]}</g>`, home: hp, slots: X.map(x => [x, 105]), a: s.p, r: 44 });
        const ok = (p, r) => k.level.logic.every(([op, a, b]) => { const u = a < 4 ? p[a] : r[a - 4], v = b < 4 ? p[b] : r[b - 4]; return op === '<' ? u < v : op === '=' ? u === v : op === '!' ? Math.abs(u - v) > 1 : u === v - 1; });
        return {
            read: () => ![...s.p, ...s.r].includes(-1) && ok(s.p, s.r) ? s.p.map(i => DOOR[i]).join('') : '', hr, hp, X,
            all: () => { const P = []; const rec = (a, l) => l.length ? l.forEach((v, i) => rec([...a, v], l.filter((_, j) => j !== i))) : P.push(a); rec([], [0, 1, 2, 3]); return P.flatMap(p => P.filter(r => ok(p, r)).map(() => p.map(i => DOOR[i]).join(''))).join('/'); },
            wrong: () => Promise.all([...rf, ...pt].map(n => k.shake(n, 5))),
            right: async () => { k.burst(200, 100, '#ffd87a', 34, 190); await k.wait(850); }
        };
    },

    /* ─── L'entrepôt ─── */
    entrepot(k) {
        const s = k.s, W = 7, MAP = k.level.map.join(''), H = MAP.length / W, GL = k.level.goals, Z = 47, X0 = 35.5, Y0 = 14, at = i => [X0 + (i % W + .5) * Z, Y0 + ((i / W | 0) + .5) * Z], D = { r: 1, l: -1, d: W, u: -W };
        k.bg(`<rect width="400" height="440" fill="#4a4038"/>${range(12, i => `<path d="M${i * 40 - 80} 0l80 440" stroke="#524840" stroke-width="16"/>`).join('')}${speck(.45)}${VIG}`);
        k.add(`<g>${[...MAP].map((c, i) => { const [x, y] = at(i), q = `x="${x - Z / 2}" y="${y - Z / 2}" width="${Z + .5}" height="${Z + .5}"`; if (c === '#') return `<rect ${q} fill="#8a4f3a"/><path d="M${x - Z / 2} ${y}h${Z}M${x} ${y - Z / 2}v${Z / 2}M${x - 12} ${y}v${Z / 2}M${x + 12} ${y}v${Z / 2}" stroke="#6b3a2a" stroke-width="2.500"/>`; const g = GL.indexOf(i); return `<rect ${q} fill="#c9beac"/><rect x="${x - Z / 2 + 1}" y="${y - Z / 2 + 1}" width="${Z - 2}" height="${Z - 2}" fill="none" stroke="#b8ac98" stroke-width="1.500"/>${g < 0 ? '' : `<rect x="${x - 18}" y="${y - 18}" width="36" height="36" rx="5" fill="#ffd23a" fill-opacity=".35" stroke="#d89a1a" stroke-width="3" stroke-dasharray="7 5"/>${dots(g + 1, x, y, 4, 11, '#a86a0a')}`}`; }).join('')}</g>`);
        const bx = s.b.map((_, i) => k.add(`<g pointer-events="none"><g filter="url(#shS)"><rect x="-19" y="-19" width="38" height="38" rx="4" fill="#c8853e"/></g><path d="M-19-9h38M-19 9h38" stroke="#9a5f24" stroke-width="2.500"/><circle r="13" fill="#fff6e0"/>${txt(0, 8, k.level.crates[i], 22, '#4a2a0c', B)}</g>`));
        const me = k.add('<g pointer-events="none"><g filter="url(#shS)"><circle r="17" fill="#3f7fd0"/></g><path d="M-17-3a17 17 0 0 1 34 0z" fill="#ffd23a"/><path d="M-20-3h40" stroke="#d89a1a" stroke-width="4" stroke-linecap="round"/><circle cx="-6" cy="5" r="2.500" fill="#fff"/><circle cx="6" cy="5" r="2.500" fill="#fff"/></g>');
        const put = (n, p) => n.setAttribute('transform', `translate(${p[0].toFixed(1)} ${p[1].toFixed(1)})`), draw = () => { put(me, at(s.m)); bx.forEach((n, i) => put(n, at(s.b[i]))); };
        const go = d => {
            const t = s.m + D[d], j = s.b.indexOf(t); if (MAP[t] === '#') return k.sfx('tick'); if (j >= 0) { const u = t + D[d]; if (MAP[u] === '#' || s.b.includes(u)) return k.sfx('tick'); }
            s.h.push(d + (j < 0 ? '' : j)); if (s.h.length > 400) s.h.shift(); const a = at(s.m), b = at(t); s.m = t; let c; if (j >= 0) { c = [at(t), at(t + D[d])]; s.b[j] = t + D[d]; k.sfx('slide'); } else k.sfx('tick'); k.save();
            k.tween(110, v => { if (s.m === t) put(me, [lerp(a[0], b[0], v), lerp(a[1], b[1], v)]); if (c && s.b[j] === t + D[d]) put(bx[j], [lerp(c[0][0], c[1][0], v), lerp(c[0][1], c[1][1], v)]); }).then(draw);
        };
        const pad = (x, y, w, art, fn) => { const n = k.add(`<g transform="translate(${x} ${y})"><rect x="${-w / 2 - 4}" y="-30" width="${w + 8}" height="60" fill="#0000"/><g filter="url(#shS)"><rect x="${-w / 2}" y="-25" width="${w}" height="50" rx="12" fill="#f3ead2"/></g>${art}</g>`); k.drag(n, { start: () => { fn(); k.save(true); } }); };
        const ar = a => `<path d="M-9 0H9M2-8l8 8-8 8" transform="rotate(${a})" stroke="#4a4038" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
        pad(60, 372, 58, ar(180), () => go('l')); pad(126, 340, 58, ar(-90), () => go('u')); pad(126, 402, 58, ar(90), () => go('d')); pad(192, 372, 58, ar(0), () => go('r'));
        pad(278, 372, 62, '<path d="M-12-2h16a9 9 0 0 1 0 17H-4M-12-2l8-8M-12-2l8 8" stroke="#4a4038" stroke-width="4.500" fill="none" stroke-linecap="round" stroke-linejoin="round"/>', () => { const h = s.h.pop(); if (!h) return k.sfx('tick'); const v = D[h[0]]; if (h[1]) s.b[h[1]] -= v; s.m -= v; k.sfx('slide'); draw(); });
        pad(350, 372, 62, '<path d="M12-4A13 13 0 1 0 12 6M13-13v10H3" stroke="#c8402a" stroke-width="4.500" fill="none" stroke-linecap="round" stroke-linejoin="round"/>', () => { s.m = k.level.start.m; s.b = [...k.level.start.b]; s.h = []; k.sfx('drop'); draw(); });
        let o; k.drag(k.add(`<rect x="${X0}" y="${Y0}" width="${W * Z}" height="${H * Z}" fill="#0000"/>`), { start: p => { o = p; }, move: p => { const x = p.x - o.x, y = p.y - o.y; if (Math.max(Math.abs(x), Math.abs(y)) > 34) { o = p; go(Math.abs(x) > Math.abs(y) ? x > 0 ? 'r' : 'l' : y > 0 ? 'd' : 'u'); } } });
        draw();
        return {
            read: () => { const j = GL.map(g => s.b.indexOf(g)); return j.includes(-1) ? '' : j.map(i => k.level.crates[i]).join(''); },
            all: () => {        // toutes les façons de ranger, et le chemin le plus court
                const vis = (m, b) => { const v = new Map([[m, '']]), q = [m]; for (const i of q) for (const d in D) { const t = i + D[d]; if (MAP[t] !== '#' && !b.includes(t) && !v.has(t)) { v.set(t, v.get(i) + d); q.push(t); } } return v; };
                const st = k.level.start, Q = [[st.m, st.b, '']], S = new Set([Q[0].slice(0, 2) + '']), out = {};
                for (const [m, b, w] of Q) { const v = vis(m, b); if (b.every(i => GL.includes(i))) out[GL.map(g => k.level.crates[b.indexOf(g)]).join('')] ??= w; b.forEach((c, j) => { for (const d in D) { const f = c - D[d], t = c + D[d]; if (v.has(f) && MAP[t] !== '#' && !b.includes(t)) { const n = [...b]; n[j] = t; const key = [c, n] + ''; if (!S.has(key)) { S.add(key); Q.push([c, n, w + v.get(f) + d]); } } } }); }
                return out;
            },
            wrong: () => Promise.all([me].map(n => k.shake(n, 6))),
            right: async () => { k.burst(200, 150, '#ffd23a', 34, 190); await k.wait(850); }
        };
    },

    /* ─── Le mobile ─── */
    mobile(k) {
        const s = k.s, [p, q, r, t, u, v] = k.level.arms, U = 24, COL = ['#e2604a', '#f0b42a', '#4fae7a', '#4f8fd8'], SH = [c => `<path d="${starPath(0, 0, 25)}" fill="${c}"/>`, c => `<circle r="21" fill="${c}"/>`, c => `<rect x="-19" y="-19" width="38" height="38" rx="5" fill="${c}"/>`, c => `<path d="M0-23L23 17H-23z" fill="${c}" stroke="${c}" stroke-width="4" stroke-linejoin="round"/>`];
        k.bg(`<rect width="400" height="440" fill="#f0dfc4"/>${range(7, i => `<circle cx="${40 + i * 60}" cy="${60 + (i * 97) % 240}" r="${26 + i % 3 * 14}" fill="#e8d3b0"/>`).join('')}${speck(.2)}${VIG}<path d="M0 0h400v12H0z" fill="#8a6a44"/>`);
        k.add('<g id="mb"></g>');
        // p·c = q·d ; r·b = t·(c+d) ; u·a = v·(b+c+d)
        const a = [0, 0, 0], want = () => { const [A, Bx, C, D] = s.w, f = (l, m) => clamp((m - l) * 3.2, -15, 15); return [f(u * A, v * (Bx + C + D)), f(r * Bx, t * (C + D)), f(p * C, q * D)]; };
        const beam = (l, m, an, L, M) => `<g transform="rotate(${an.toFixed(2)})"><path d="M${-l * U} 0H${m * U}" stroke="#5a4632" stroke-width="7" stroke-linecap="round"/>${range(l + m + 1, i => `<circle cx="${(i - l) * U}" r="2.400" fill="#f0dfc4"/>`).join('')}<circle r="6" fill="url(#brass)"/><g transform="translate(${-l * U} 0) rotate(${(-an).toFixed(2)})">${L}</g><g transform="translate(${m * U} 0) rotate(${(-an).toFixed(2)})">${M}</g></g>`;
        const leaf = (i, h) => `<path d="M0 0V${h}" stroke="#5a4632" stroke-width="2"/><g transform="translate(0 ${h + 18})">${SH[i](COL[i])}${txt(0, i === 3 ? 13 : 8, s.w[i], 21, '#fff', B)}</g>`, hang = (h, x) => `<path d="M0 0V${h}" stroke="#5a4632" stroke-width="2"/><g transform="translate(0 ${h})">${x}</g>`;
        const draw = () => { k.$('#mb').innerHTML = `<g transform="translate(${k.level.top} 12)"><path d="M0 0v48" stroke="#5a4632" stroke-width="2.500"/><g transform="translate(0 48)">${beam(u, v, a[0], leaf(0, 40), hang(66, beam(r, t, a[1], leaf(1, 40), hang(66, beam(p, q, a[2], leaf(2, 34), leaf(3, 34))))))}</g></g>`; };
        k.loop((_, dt) => { const w = want(); let m = 0; a.forEach((x, i) => { const n = x + (w[i] - x) * Math.min(1, dt * 5); m = Math.max(m, Math.abs(n - x)); a[i] = n; }); if (m > .004) draw(); });
        want().forEach((x, i) => { a[i] = x; }); draw();
        k.add('<g filter="url(#sh)"><rect x="20" y="352" width="360" height="78" rx="14" fill="#8a6a44"/></g>');
        const kn = range(4, i => k.add(`<g transform="translate(${66 + i * 90} 391)"><rect x="-42" y="-36" width="84" height="72" fill="#0000"/><g transform="translate(-20 0) scale(.62)">${SH[i](COL[i])}</g><rect x="0" y="-22" width="36" height="44" rx="7" fill="#fff8ea"/><g class="n"></g><path d="M11-27l7-6 7 6M11 27l7 6 7-6" stroke="#fff8ea" stroke-width="3" fill="none" stroke-linecap="round"/></g>`)), num = () => kn.forEach((n, i) => { n.querySelector('.n').innerHTML = txt(18, 10, s.w[i], 27, '#3a2a18', B); });
        kn.forEach((n, i) => { let o, m; const set = x => { s.w[i] = mod(x - 1, 9) + 1; k.sfx('tick'); num(); draw(); }; k.drag(n, { start: () => { o = s.w[i]; m = 0; }, move: (_, d) => { const x = Math.round(-d.y / 15); if (x !== m) { m = x; set(o + x); } }, end: (e, tap) => { if (tap && !m) set(o + (e.y < 391 ? 1 : -1)); } }); });
        num();
        const ok = ([A, Bx, C, D]) => p * C === q * D && r * Bx === t * (C + D) && u * A === v * (Bx + C + D);
        return {
            read: () => ok(s.w) ? s.w.join('') : '', all: () => range(6561, n => [n / 729 | 0, (n / 81 | 0) % 9, (n / 9 | 0) % 9, n % 9].map(x => x + 1)).filter(ok).map(x => x.join('')).join('/'),
            wrong: () => Promise.all(kn.map(n => k.shake(n, 5))),
            right: async () => { k.burst(200, 160, '#f0b42a', 34, 190); await k.wait(850); }
        };
    },

    /* ─── Les cinq pièces ─── */
    pentominos(k) {
        const s = k.s, G = k.level.grid, HO = k.level.holes, FL = k.level.floor, Z = 47, X0 = 82.5, Y0 = 18, N = 5, COL = ['#6b7480', '#e2604a', '#4f8fd8', '#4fae7a', '#e8a83a'];
        const cells = n => { const c = range(25, i => i).filter(i => +G[i] === n), x0 = Math.min(...c.map(i => i % N)), y0 = Math.min(...c.map(i => i / N | 0)); return c.map(i => [i % N - x0, (i / N | 0) - y0, i === HO[n - 1]]); };
        const rot = (c, r) => { for (let j = 0; j < mod(r, 4); j++) { const m = Math.max(...c.map(q => q[1])); c = c.map(([x, y, h]) => [m - y, x, h]); } return c; };
        k.bg(`${wood('woodL', 'V', .5)}<g filter="url(#sh)"><rect x="${X0 - 10}" y="${Y0 - 10}" width="${N * Z + 20}" height="${N * Z + 20}" rx="10" fill="#5a3a1e"/></g>${VIG}`);
        const shape = (c, col, hole) => { const has = (x, y) => c.some(q => q[0] === x && q[1] === y); return c.map(([x, y, h]) => { const X = x * Z, Y = y * Z, q = `M${X} ${Y}h${Z + .6}v${Z + .6}h-${Z + .6}z`; return `<path d="${q}${h && hole ? `M${X + Z / 2 - 17} ${Y + Z / 2}a17 17 0 1 0 34 0 17 17 0 1 0-34 0z` : ''}" fill="${col}" fill-rule="evenodd"/>${h && hole ? `<circle cx="${X + Z / 2}" cy="${Y + Z / 2}" r="17" fill="none" stroke="#0006" stroke-width="3.500"/>` : ''}<path d="${has(x, y - 1) ? '' : `M${X} ${Y}h${Z}`}${has(x, y + 1) ? '' : `M${X} ${Y + Z}h${Z}`}${has(x - 1, y) ? '' : `M${X} ${Y}v${Z}`}${has(x + 1, y) ? '' : `M${X + Z} ${Y}v${Z}`}" stroke="#0007" stroke-width="3" stroke-linecap="round" fill="none"/>`; }).join(''); };
        k.add(`<g>${range(25, i => { const x = X0 + (i % N) * Z, y = Y0 + (i / N | 0) * Z; return `<rect x="${x + 1}" y="${y + 1}" width="${Z - 2}" height="${Z - 2}" fill="#f0e2c4"/>${txt(x + Z / 2, y + Z / 2 + 9, FL[i], 26, '#4a2f18', B)}`; }).join('')}<g transform="translate(${X0} ${Y0})">${shape(cells(0).map(([x, y]) => [x, y]), COL[0])}${cells(0).filter((_, i) => i % 2 < 1).map(([x, y]) => `<circle cx="${(x + .5) * Z}" cy="${(y + .5) * Z}" r="7" fill="#3a4048"/><path d="M${(x + .5) * Z - 4} ${(y + .5) * Z - 4}l8 8" stroke="#aab4c0" stroke-width="2"/>`).join('')}</g></g>`);
        const HOME = [[52, 344], [150, 344], [250, 344], [348, 344]], SC = .6;
        const ns = [1, 2, 3, 4].map(n => k.add(`<g><g class="t"></g></g>`)), cur = i => rot(cells(i + 1), s.p[i][2]), size = c => [Math.max(...c.map(q => q[0])) + 1, Math.max(...c.map(q => q[1])) + 1];
        // s.p[i] = [colonne, ligne, quarts de tour], colonne -1 = posée à côté
        const pose = i => { const c = cur(i), [w, h] = size(c), [x, y] = s.p[i]; return x < 0 ? [HOME[i][0], HOME[i][1], SC] : [X0 + (x + w / 2) * Z, Y0 + (y + h / 2) * Z, 1]; };
        const put = (i, q = pose(i), a = 0) => { const c = cur(i), [w, h] = size(c); ns[i].setAttribute('transform', `translate(${q[0].toFixed(1)} ${q[1].toFixed(1)}) scale(${q[2].toFixed(3)}) rotate(${a.toFixed(1)})`); ns[i].firstChild.innerHTML = `<g transform="translate(${-w * Z / 2} ${-h * Z / 2})">${s.p[i][0] < 0 ? `<rect x="-14" y="-14" width="${w * Z + 28}" height="${h * Z + 28}" fill="#0000"/>` : ''}${shape(c, COL[i + 1], true)}</g>`; };
        const occ = i => { const o = new Set(range(25, j => j).filter(j => G[j] === '0')); s.p.forEach((q, j) => { if (j !== i && q[0] >= 0) cur(j).forEach(([x, y]) => o.add((y + q[1]) * N + x + q[0])); }); return o; };
        const fits = (i, x, y) => { const o = occ(i); return cur(i).every(([a, b]) => a + x >= 0 && b + y >= 0 && a + x < N && b + y < N && !o.has((b + y) * N + a + x)); };
        ns.forEach((n, i) => {
            put(i); let o, q;
            k.drag(n, {
                start: () => { o = pose(i); q = [...o]; n.parentNode.append(n); k.sfx('pick'); },
                move: (_, d) => { if (Math.hypot(d.x, d.y) < 7 && q[2] !== 1) return; q = [clamp(o[0] + d.x, 20, 380), clamp(o[1] + d.y, 20, 420), 1]; put(i, q); },
                end: (_, tap) => {
                    if (tap) { s.p[i][2] = (s.p[i][2] + 1) % 4; if (s.p[i][0] >= 0 && !fits(i, s.p[i][0], s.p[i][1])) s.p[i][0] = -1; k.sfx('slide'); k.tween(150, v => put(i, pose(i), -90 * (1 - v))).then(() => put(i)); return; }
                    const [w, h] = size(cur(i)), x = Math.round((q[0] - X0) / Z - w / 2), y = Math.round((q[1] - Y0) / Z - h / 2); s.p[i][0] = -1; if (fits(i, x, y)) { s.p[i][0] = x; s.p[i][1] = y; } const f = q, z = pose(i); k.tween(140, v => put(i, f.map((a, j) => lerp(a, z[j], v)))).then(() => n._id == null && put(i)); k.sfx('drop');
                }
            });
        });
        return {
            read: () => s.p.every(q => q[0] >= 0) ? s.p.map((q, i) => { const [x, y] = cur(i).find(c => c[2]); return (y + q[1]) * N + x + q[0]; }).sort((a, b) => a - b).map(i => FL[i]).join('') : '',
            home: i => HOME[i], goal: i => { const c = range(25, j => j).filter(j => +G[j] === i + 1), x = c.map(j => j % N), y = c.map(j => j / N | 0); return [X0 + (Math.min(...x) + Math.max(...x) + 1) / 2 * Z, Y0 + (Math.min(...y) + Math.max(...y) + 1) / 2 * Z]; },
            all: () => { const keep = JSON.stringify(s.p), o = []; const rec = i => { if (i === 4) { o.push(s.p.map((q, j) => { const [x, y] = cur(j).find(c => c[2]); return (y + q[1]) * N + x + q[0]; }).sort((a, b) => a - b).map(j => FL[j]).join('')); return; } const seen = new Set(); for (let r = 0; r < 4; r++) for (let j = 0; j < 25; j++) { s.p[i] = [-1, 0, r]; if (fits(i, j % N, j / N | 0)) { s.p[i] = [j % N, j / N | 0, r]; rec(i + 1); } } s.p[i] = [-1, 0, 0]; }; s.p.forEach((_, i) => { s.p[i] = [-1, 0, 0]; }); rec(0); s.p.splice(0, 4, ...JSON.parse(keep)); return o.join('/'); },
            wrong: () => Promise.all(ns.map(n => k.shake(n, 5))),
            right: async () => { k.burst(200, 135, '#e8a83a', 34, 190); await k.wait(850); }
        };
    },

    /* ─── La tour de Hanoï ─── */
    hanoi(k) {
        const s = k.s, X = [74, 200, 326], N = 4, COL = ['#f0c23a', '#e8803a', '#d8483a', '#a83a6a'], W = i => 24 + i * 11;
        k.bg(`<rect width="400" height="440" fill="#7a2f2a"/>${range(9, i => `<path d="M${i * 50} 0v440" stroke="#8a3a33" stroke-width="22"/>`).join('')}${speck(.3)}${VIG}`);
        k.add(`<g><g filter="url(#sh)"><rect x="96" y="24" width="208" height="104" rx="12" fill="#c89a4a"/></g><rect x="108" y="36" width="184" height="80" rx="6" fill="#1c1210"/><g id="cd"></g><g id="vl"><path d="M108 36h93v80h-93z" fill="#8a3a2a"/><path d="M199 36h93v80h-93z" fill="#8a3a2a"/>${range(4, i => `<path d="M${124 + i * 22} 40v72M${215 + i * 22} 40v72" stroke="#6b2a1e" stroke-width="4"/>`).join('')}<circle cx="190" cy="76" r="4" fill="#ffd87a"/><circle cx="210" cy="76" r="4" fill="#ffd87a"/></g>
            <path d="M326 384v-250q0-58-22-58" stroke="#c89a4a" stroke-width="5" fill="none" stroke-dasharray="3 7" stroke-linecap="round"/><g filter="url(#sh)"><rect x="14" y="384" width="372" height="34" rx="8" fill="url(#woodM)"/></g>${X.map((x, i) => `<rect x="${x - 7}" y="196" width="14" height="190" rx="7" fill="url(#brass)"/>${i === 2 ? `<rect x="${x - 60}" y="376" width="120" height="10" rx="4" fill="#ffd87a"/>` : ''}`).join('')}</g>`);
        const ds = range(N, i => k.add(`<g><rect x="${-W(i) - 6}" y="-22" width="${W(i) * 2 + 12}" height="44" fill="#0000"/><g filter="url(#shS)"><rect x="${-W(i)}" y="-17" width="${W(i) * 2}" height="34" rx="14" fill="${COL[i]}"/></g><rect x="${-W(i) + 8}" y="-12" width="${W(i) * 2 - 16}" height="6" rx="3" fill="#fff" opacity=".35"/></g>`));
        // s.r[i] = tige du disque i ; 0 est le plus petit
        const pos = i => [X[s.r[i]], 358 - 37 * range(N, j => j).filter(j => j > i && s.r[j] === s.r[i]).length], put = (i, p = pos(i)) => ds[i].setAttribute('transform', `translate(${p[0].toFixed(1)} ${p[1].toFixed(1)})`), topOf = r => s.r.indexOf(r), full = () => s.r.every(r => r === 2);
        let op = full() ? 1 : 0; const gate = v => { const [l, r, ...o] = k.$('#vl').children; k.$('#vl').setAttribute('opacity', v >= 1 ? 0 : 1); k.$('#vl').setAttribute('transform', `translate(200 0) scale(${1 - v * .98} 1) translate(-200 0)`); k.$('#cd').innerHTML = v ? [...k.code].map((d, i) => digit(d, 134 + i * 44, 76, 50, 'stroke="#ffd87a" stroke-width="13"')).join('') : ''; }; gate(op);
        ds.forEach((n, i) => {
            put(i); let o, q; const free = () => topOf(s.r[i]) === i;
            k.drag(n, { start: () => { o = q = pos(i); if (free()) n.parentNode.append(n); k.sfx(free() ? 'pick' : 'tick'); }, move: (_, d) => { if (!free()) return; q = [clamp(o[0] + d.x, 30, 370), clamp(o[1] + d.y, 160, 366)]; put(i, q); },
                end: () => { if (!free()) return; const r = X.reduce((b, x, j) => Math.abs(x - q[0]) < Math.abs(X[b] - q[0]) ? j : b, 0), t = topOf(r); if (t < 0 || t >= i) s.r[i] = r; const f = q, z = pos(i); k.tween(160, v => put(i, [lerp(f[0], z[0], v), lerp(f[1], z[1], v)])).then(() => n._id == null && put(i)); k.sfx('drop'); const w = full() ? 1 : 0; if (w !== op) { op = w; noise(.5, .1, 500, .7); k.tween(600, v => gate(w ? v : 1 - v)).then(() => gate(op)); } } });
        });
        return {
            read: () => full() ? k.code : '', X, pos,
            wrong: () => Promise.all(ds.map(n => k.shake(n, 5))),
            right: async () => { k.burst(200, 76, '#ffd87a', 34, 190); await k.wait(850); }
        };
    },

    /* ─── L'addition codée ─── */
    addition(k) {
        const s = k.s, { words: WD, ask: ASK } = k.level, C = ['#e2604a', '#4f8fd8', '#4fae7a', '#e8a83a', '#9a6ad0'], SH = [c => `<circle r="17" fill="${c}"/>`, c => `<rect x="-16" y="-16" width="32" height="32" rx="4" fill="${c}"/>`, c => `<path d="M0-19L19 14H-19z" fill="${c}" stroke="${c}" stroke-width="3" stroke-linejoin="round"/>`, c => `<path d="M0-21L19 0 0 21-19 0z" fill="${c}"/>`, c => `<path d="${starPath(0, 0, 21)}" fill="${c}"/>`], sy = (i, x, y, z = 1) => `<g transform="translate(${x} ${y}) scale(${z})">${SH[i](C[i])}</g>`;
        k.bg(`<rect width="400" height="440" fill="#2a4a40"/><rect width="400" height="440" filter="url(#speck)" opacity=".5"/>${VIG}<rect x="8" y="8" width="384" height="424" rx="6" fill="none" stroke="#8a5a30" stroke-width="12"/>`);
        const row = (w, y) => w.map((v, i) => sy(v, 306 - (w.length - 1 - i) * 56, y)).join('');
        k.add(`<g>${row(WD[0], 48)}${row(WD[1], 98)}<path d="M108 98h22M119 87v22" stroke="#f3efe2" stroke-width="5" stroke-linecap="round"/><path d="M104 130h232" stroke="#f3efe2" stroke-width="5" stroke-linecap="round"/>${row(WD[2], 164)}<g id="nm"></g>
            ${range(5, i => `${sy(i, 60 + i * 70, 232, .8)}<rect x="${38 + i * 70}" y="256" width="44" height="48" rx="8" fill="#1c352d" stroke="#6f9a86" stroke-width="2.500" stroke-dasharray="6 4"/>`).join('')}<g transform="translate(200 404)">${ASK.map((v, i) => sy(v, -84 + i * 56, 0, .74)).join('')}</g></g>`);
        const slots = range(5, i => [60 + i * 70, 280]), home = i => [38 + i * 36, 348], val = i => s.a.indexOf(i);
        const nums = () => { const at = (w, y) => w.map((v, i) => val(v) < 0 ? '' : txt(306 - (w.length - 1 - i) * 56, y + (v === 2 ? 12 : 8), val(v), 21, '#fff', B)).join(''); k.$('#nm').innerHTML = at(WD[0], 48) + at(WD[1], 98) + at(WD[2], 164); };
        const ns = k.tokens({ html: i => `<rect x="-18" y="-26" width="36" height="52" fill="#0000"/>${txt(0, 11, i, 31, '#fffbe8', B)}`, home, slots, a: s.a, r: 40, change: nums }); nums();
        const ok = v => { const n = w => w.reduce((a, i) => a * 10 + v[i], 0); return WD.every(w => v[w[0]]) && n(WD[0]) + n(WD[1]) === n(WD[2]); };
        return {
            read: () => { const v = range(5, val); return !v.includes(-1) && ok(v) ? ASK.map(i => v[i]).join('') : ''; }, slots, home,
            all: () => { const o = []; const rec = v => { if (v.length === 5) { if (ok(v)) o.push(ASK.map(i => v[i]).join('')); return; } for (let d = 0; d < 10; d++) if (!v.includes(d)) rec([...v, d]); }; rec([]); return o.join('/'); },
            wrong: () => Promise.all(ns.map(n => k.shake(n, 5))),
            right: async () => { k.burst(230, 110, '#ffe9a8', 34, 190); await k.wait(850); }
        };
    },

    /* ─── La machine ─── */
    machine(k) {
        const s = k.s, f = (a, b) => (2 * a + b) % 10, Q = k.level.ask, X = [104, 230], C = ['#e2604a', '#3f8fd0'];
        k.bg(`<rect width="400" height="440" fill="#4a5a52"/>${range(8, i => `<path d="M0 ${i * 58}h400" stroke="#42514a" stroke-width="28"/>`).join('')}${speck(.4)}${VIG}`);
        k.add(`<g><g filter="url(#sh)"><rect x="22" y="20" width="356" height="256" rx="22" fill="#c98a3e"/><path d="M60 20V8h40v12M300 20V6h30v14" fill="#a86a28"/></g><rect x="34" y="32" width="332" height="232" rx="14" fill="none" stroke="#a86a28" stroke-width="3"/>${[[46, 44], [354, 44], [46, 252], [354, 252]].map(q => `<circle cx="${q[0]}" cy="${q[1]}" r="5" fill="#8a5418"/>`).join('')}
            <path d="M104 150v36h75M230 150v36h-51M179 186v26" stroke="#8a5418" stroke-width="9" fill="none" stroke-linejoin="round"/><circle cx="179" cy="222" r="30" fill="#1c1a14" stroke="#8a5418" stroke-width="5"/><g id="ot"></g>
            <g filter="url(#shS)"><path d="M30 302h340v122H30z" fill="#f8f0dc"/></g><path d="M30 302h340v16H30z" fill="#e0d2ae"/>${Q.map(([a, b], i) => `<g transform="translate(${84 + i * 116} 374)"><rect x="-44" y="-24" width="34" height="42" rx="7" fill="${C[0]}"/><rect x="-6" y="-24" width="34" height="42" rx="7" fill="${C[1]}"/>${txt(-27, 7, a, 27, '#fff', B)}${txt(11, 7, b, 27, '#fff', B)}${txt(43, 6, '?', 25, '#4a3a20', B)}</g>${i < 2 ? `<path d="M${142 + i * 116} 332v78" stroke="#d8c8a0" stroke-width="2"/>` : ''}`).join('')}</g>`);
        const kn = X.map((x, i) => k.add(`<g transform="translate(${x} 100)"><rect x="-46" y="-54" width="92" height="108" fill="#0000"/><rect x="-34" y="-46" width="68" height="92" rx="12" fill="${C[i]}"/><rect x="-25" y="-28" width="50" height="56" rx="7" fill="#fffaf0"/><g class="n"></g><path d="M-8-35l8-6 8 6M-8 35l8 6 8-6" stroke="#fff" stroke-width="3.500" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>`));
        const lv = k.add('<g><rect x="286" y="70" width="80" height="160" fill="#0000"/><rect x="318" y="90" width="14" height="110" rx="7" fill="#5a3a14"/><g class="h"><path d="M325 0h0" stroke="#aeb9c5" stroke-width="7"/><circle cx="325" r="19" fill="#d8342a"/><circle cx="319" cy="-6" r="5" fill="#fff" opacity=".5"/></g></g>'), h = lv.querySelector('.h');
        const num = () => kn.forEach((n, i) => { n.querySelector('.n').innerHTML = txt(0, 13, s.v[i], 36, '#2a2420', B); }), out = v => { k.$('#ot').innerHTML = v === null ? '' : txt(179, 235, v, 36, '#ffe06a', B); };
        kn.forEach((n, i) => { let o, m; const set = x => { const v = clamp(x, 0, 6); if (v === x) k.sfx('tick'); else noise(.12, .12, 260, 2); s.v[i] = v; num(); out(null); }; k.drag(n, { start: () => { o = s.v[i]; m = 0; }, move: (_, d) => { const x = Math.round(-d.y / 20); if (x !== m) { m = x; set(o + x); } }, end: (p, tap) => { if (tap && !m) { const x = o + (p.y < 100 ? 1 : -1); if (x > 6 || x < 0) k.shake(n, 4, 260); set(x); } } }); });
        const pull = y => h.setAttribute('transform', `translate(0 ${y})`); pull(98); let busy = false, runs = 0;
        k.tap(lv, async () => { if (busy) return; busy = true; k.sfx('slide'); out(null); await k.tween(160, v => pull(98 + 94 * v)); noise(.35, .08, 420, .8); await k.wait(260); out(f(...s.v)); runs++; tone(740, .1, 'triangle', .08); await k.tween(260, v => pull(192 - 94 * v)); busy = false; });
        num(); out(null);
        return {
            read: () => Q.map(q => f(...q)).join(''), runs: () => runs, f,
            wrong: async () => { noise(.4, .12, 240, 1); await k.shake(lv, 6); },
            right: async () => { k.burst(179, 222, '#ffe06a', 30, 180); await k.wait(850); }
        };
    },

    /* ─── La traversée ─── */
    traversee(k) {
        const s = k.s, HX = [88, 162, 236, 312], art = [
            '<circle r="17" cy="4" fill="#e8b890"/><path d="M-24-4q24-9 48 0l-10-6q-2-14-14-14t-14 14z" fill="#d8a83a"/><circle cx="-6" cy="4" r="2.200" fill="#222"/><circle cx="6" cy="4" r="2.200" fill="#222"/><path d="M-5 11q5 4 10 0" stroke="#222" stroke-width="2" fill="none"/>',
            '<path d="M-18-6L-14-24l9 9H5l9-9 4 18q-2 22-18 28-16-6-18-28z" fill="#6b7480"/><path d="M-9 4L0 20 9 4z" fill="#dfe5ea"/><circle cx="-7" cy="-3" r="2.600" fill="#ffd23a"/><circle cx="7" cy="-3" r="2.600" fill="#ffd23a"/><circle cy="12" r="3.500" fill="#1c1c22"/>',
            '<path d="M-13-8q-12-8-8-18 8 2 13 10zM13-8q12-8 8-18-8 2-13 10z" fill="#c8b89a"/><path d="M-14-10q14-7 28 0-1 22-14 30-13-8-14-30z" fill="#fffaf0"/><circle cx="-6" cy="-2" r="2.300" fill="#222"/><circle cx="6" cy="-2" r="2.300" fill="#222"/><path d="M-3 10h6" stroke="#c88a8a" stroke-width="3" stroke-linecap="round"/><path d="M-4 18l4 10 4-10z" fill="#e8dcc0"/>',
            '<circle r="19" fill="#8fc25a"/><path d="M-17-6q8-14 17-6 9-8 17 6-6 14-17 10-11 4-17-10z" fill="#b4dc7a"/><path d="M0-12V12M0 2l-10-8M0 2l10-8" stroke="#5f9a34" stroke-width="2.500" fill="none"/>'];
        k.bg('<rect width="400" height="440" fill="#7ab85a"/><path d="M0 150q100-14 200 0t200 0v160q-100 14-200 0t-200 0z" fill="#3f9ad0"/><path d="M0 150q100-14 200 0t200 0v9q-100 14-200 0t-200 0zM400 310q-100 14-200 0t-200 0v-9q100-14 200 0t200 0z" fill="#e8d4a0"/><path d="M40 200q14-9 28 0t28 0M250 185q14-9 28 0t28 0M120 268q14-9 28 0t28 0M300 262q14-9 28 0t28 0" stroke="#7cc4ea" stroke-width="4" fill="none" stroke-linecap="round"/><rect width="400" height="440" filter="url(#speck)" opacity=".25"/>');
        k.add(`<g><g filter="url(#sh)"><rect x="120" y="6" width="160" height="58" rx="10" fill="#8a5a30"/></g><rect x="129" y="14" width="142" height="42" rx="5" fill="#1c1410"/><g id="cd"></g><path id="vl" d="M129 14h142v42H129z" fill="#a8703a"/></g>`);
        const bt = k.add('<g><rect x="-86" y="-42" width="172" height="84" fill="#0000"/><g filter="url(#shS)"><path d="M-80-14H80q-8 40-40 40H-40q-32 0-40-40z" fill="#8a4f28"/></g><path d="M-80-14H80" stroke="#c88a4a" stroke-width="7" stroke-linecap="round"/><path id="ar" fill="none" stroke="#ffe6b0" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g>');
        const ns = art.map((a, i) => k.add(`<g><circle r="30" fill="#0000"/><g filter="url(#shS)">${a}</g></g>`));
        // s.w[i] : 0 rive de départ, 1 rive d'arrivée ; s.c = passager à bord, -1 sinon ; s.w[0] = passeur (et barque)
        const by = () => s.w[0] ? 196 : 266, pos = i => i === 0 ? [168, by() - 22] : s.c === i ? [230, by() - 24] : [HX[i] - (i ? 24 : 0), s.w[i] ? 102 : 362], put = (n, p) => n.setAttribute('transform', `translate(${p[0].toFixed(1)} ${p[1].toFixed(1)})`);
        const done = () => s.w.every(Boolean) && s.c < 0; let op = done() ? 1 : 0, busy = false;
        const gate = v => { k.$('#vl').setAttribute('transform', `translate(0 ${-v * 46})`); k.$('#vl').setAttribute('opacity', v >= 1 ? 0 : 1); k.$('#cd').innerHTML = v ? [...k.code].map((d, i) => digit(d, 152 + i * 32, 35, 30, 'stroke="#ffd87a" stroke-width="15"')).join('') : ''; };
        const draw = () => { put(bt, [200, by()]); ns.forEach((n, i) => put(n, pos(i))); k.$('#ar').setAttribute('d', s.w[0] ? 'M0-2V18m-8-8 8 8 8-8' : 'M0 18V-2m-8 8 8-8 8 8'); }, move = async (ms, fn) => { const f = ns.map((_, i) => pos(i)), b = by(); fn(); const z = ns.map((_, i) => pos(i)), c = by(); await k.tween(ms, v => { put(bt, [200, lerp(b, c, v)]); ns.forEach((n, i) => put(n, [lerp(f[i][0], z[i][0], v), lerp(f[i][1], z[i][1], v)])); }); draw(); };
        const check = async () => { const w = done() ? 1 : 0; if (w !== op) { op = w; noise(.4, .09, 500, .7); await k.tween(500, v => gate(w ? v : 1 - v)); gate(op); } };
        ns.forEach((n, i) => i && k.tap(n, async () => { if (busy) return; busy = true; if (s.c === i) { k.sfx('drop'); await move(200, () => { s.c = -1; s.w[i] = s.w[0]; }); } else if (s.c < 0 && s.w[i] === s.w[0]) { k.sfx('pick'); await move(200, () => { s.c = i; }); } else { k.sfx('tick'); await k.shake(n, 4, 240); } k.save(true); await check(); busy = false; }));
        const cross = async () => {
            if (busy) return; busy = true; noise(.6, .07, 700, .5); await move(700, () => { s.w[0] = 1 - s.w[0]; if (s.c > 0) s.w[s.c] = s.w[0]; }); k.save(true);
            const alone = i => s.w[i] !== s.w[0] && s.c !== i, bad = alone(1) && alone(2) ? [1, 2, 'Le loup a mangé la chèvre. On recommence.'] : alone(2) && alone(3) ? [2, 3, 'La chèvre a mangé le chou. On recommence.'] : 0;
            if (bad) { const [a, b, m] = bad, f = pos(a), z = pos(b); await k.tween(300, v => put(ns[a], [lerp(f[0], z[0], v), f[1]])); noise(.2, .14, 900, 1); k.say(m); ns[b].setAttribute('opacity', 0); await k.wait(900); ns[b].removeAttribute('opacity'); s.w = [0, 0, 0, 0]; s.c = -1; k.save(true); draw(); }
            await check(); busy = false;
        };
        k.tap(bt, cross); k.tap(ns[0], cross); draw(); gate(op);
        return {
            read: () => done() ? k.code : '', pos, by, busy: () => busy,
            wrong: () => Promise.all(ns.map(n => k.shake(n, 5))),
            right: async () => { k.burst(200, 60, '#ffd87a', 32, 180); await k.wait(850); }
        };
    },

    /* ─── Trois bandes ─── */
    billard(k) {
        const s = k.s, { ball: BL, hole: PK, pins: PN, rails: RL } = k.level, [L, R, T, D] = [52, 348, 64, 332], r = 9;
        k.bg(`${wood('woodD', 'H', .5)}<g filter="url(#sh)"><rect x="14" y="26" width="372" height="344" rx="22" fill="url(#woodM)"/></g><rect x="${L}" y="${T}" width="${R - L}" height="${D - T}" fill="#1f7a55"/><rect x="${L}" y="${T}" width="${R - L}" height="${D - T}" filter="url(#speck)" opacity=".5"/><rect x="${L - 5}" y="${T - 5}" width="${R - L + 10}" height="${D - T + 10}" fill="none" stroke="#165a3e" stroke-width="10"/>${VIG}`);
        const seg = (q, x, y) => q === 't' || q === 'b' ? q + Math.min(3, (x - L) / (R - L) * 4 | 0) : q + Math.min(2, (y - T) / (D - T) * 3 | 0), w = (R - L) / 4, h = (D - T) / 3;
        k.add(`<g>${Object.entries(RL).map(([n, v]) => { const i = +n[1], [x, y] = n[0] === 't' ? [L + (i + .5) * w, 43] : n[0] === 'b' ? [L + (i + .5) * w, 353] : n[0] === 'l' ? [32, T + (i + .5) * h] : [368, T + (i + .5) * h]; return `<circle cx="${x}" cy="${y}" r="13" fill="#f8ecd0"/>${txt(x, y + 7, v, 19, '#4a2a10', B)}`; }).join('')}${range(5, i => `<path d="M${L + i * w} ${T - 10}v10M${L + i * w} ${D}v10" stroke="#ffd87a" stroke-width="3.500"/>`).join('')}${range(4, i => `<path d="M${L - 10} ${T + i * h}h10M${R} ${T + i * h}h10" stroke="#ffd87a" stroke-width="3.500"/>`).join('')}
            <circle cx="${PK[0]}" cy="${PK[1]}" r="17" fill="#0a1410"/><circle cx="${PK[0]}" cy="${PK[1]}" r="17" fill="none" stroke="#e2503f" stroke-width="3.500"/>${PN.map(([x, y]) => `<g filter="url(#shS)"><circle cx="${x}" cy="${y}" r="11" fill="#e8a83a"/></g><circle cx="${x}" cy="${y}" r="5" fill="#a86a14"/>`).join('')}<path id="tl" fill="none" stroke="#fff" stroke-width="2.500" stroke-linejoin="round" opacity=".45"/><g id="cu"></g></g>`);
        const bl = k.add(`<g pointer-events="none"><g filter="url(#shS)"><circle r="${r}" fill="#fffdf4"/></g><circle cx="-3" cy="-3" r="2.500" fill="#fff"/></g>`), put = (x, y) => bl.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`); put(...BL);
        // trajectoire : rebonds parfaits, arrêt au plot, au trou, ou après la troisième bande
        const path = a => {
            let [x, y] = BL, dx = Math.cos(a * RAD), dy = Math.sin(a * RAD); const pts = [[x, y]], hit = [];
            for (let n = 0; n < 5; n++) {
                const tx = dx > 0 ? (R - r - x) / dx : dx < 0 ? (L + r - x) / dx : 1e9, ty = dy > 0 ? (D - r - y) / dy : dy < 0 ? (T + r - y) / dy : 1e9, t = Math.min(tx, ty);
                const meet = ([cx, cy], q) => { const u = (cx - x) * dx + (cy - y) * dy, c = clamp(u, 0, t), d = (cx - x - dx * c) ** 2 + (cy - y - dy * c) ** 2; return d > q * q ? 1e9 : u - Math.sqrt(Math.max(0, q * q - ((cx - x) ** 2 + (cy - y) ** 2 - u * u))); };
                const tp = meet(PK, 15), tn = Math.min(...PN.map(p => meet(p, r + 11)));
                if (tn < 1e8 && tn <= tp) { pts.push([x + dx * tn, y + dy * tn]); return { pts, hit, end: 'pin' }; }
                if (tp < 1e8) { pts.push(PK); return { pts, hit, end: 'hole' }; }
                if (n === 3) { pts.push([x + dx * t * .5, y + dy * t * .5]); return { pts, hit, end: 'stop' }; }
                x += dx * t; y += dy * t; pts.push([x, y]); if (tx < ty) { hit.push(seg(dx > 0 ? 'r' : 'l', x, y)); dx = -dx; } else { hit.push(seg(dy > 0 ? 'b' : 't', x, y)); dy = -dy; }
            }
        };
        const cue = (g = 0) => { const a = s.a * RAD, c = Math.cos(a), n = Math.sin(a), p = d => `${(BL[0] + c * d).toFixed(1)} ${(BL[1] + n * d).toFixed(1)}`; k.$('#cu').innerHTML = `<path d="M${p(16)}L${p(70)}" stroke="#fff" stroke-width="2.500" stroke-dasharray="3 6" stroke-linecap="round"/><path d="M${p(-14 - g)}L${p(-130 - g)}" stroke="#d8a05a" stroke-width="7" stroke-linecap="round"/><path d="M${p(-14 - g)}L${p(-20 - g)}" stroke="#3f8fd0" stroke-width="7" stroke-linecap="round"/>`; };
        cue(); let busy = false, a0, l;
        const hit = k.add(`<rect x="14" y="26" width="372" height="344" fill="#0000"/>`), an = p => Math.atan2(p.y - BL[1], p.x - BL[0]) / RAD;
        k.drag(hit, { when: () => !busy, start: p => { l = an(p); a0 = s.a; }, move: p => { const q = an(p), d = mod(q - l + 180, 360) - 180; l = q; a0 += d; s.a = Math.round(mod(a0, 360) * 10) / 10; cue(); } });
        const fine = (x, d) => { const n = k.add(`<g transform="translate(${x} 405)"><rect x="-36" y="-30" width="72" height="60" fill="#0000"/><g filter="url(#shS)"><rect x="-30" y="-23" width="60" height="46" rx="12" fill="#f3ead2"/></g>${swirl(11, d, '#4a2a10', 4)}</g>`); k.drag(n, { when: () => !busy, start: () => { s.a = Math.round(mod(s.a + d, 360) * 10) / 10; k.sfx('tick'); cue(); } }); }; fine(86, -1); fine(314, 1);
        const go = k.add(`<g transform="translate(200 405)"><rect x="-68" y="-28" width="136" height="56" fill="#0000"/><g filter="url(#shS)"><rect x="-60" y="-23" width="120" height="46" rx="23" fill="#e2503f"/></g>${txt(0, 8, 'Jouer', 20, '#fff', B)}</g>`);
        k.tap(go, async () => {
            if (busy) return; busy = true; const { pts, end } = path(s.a), tl = k.$('#tl'); await k.tween(200, v => cue(26 * v)); await k.tween(70, v => cue(26 - 30 * v)); k.sfx('snap'); k.$('#cu').innerHTML = ''; let d = `M${pts[0]}`;
            for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], e = Math.hypot(b[0] - a[0], b[1] - a[1]); await k.tween(e * 2.3, v => { const x = lerp(a[0], b[0], v), y = lerp(a[1], b[1], v); put(x, y); tl.setAttribute('d', `${d}L${x.toFixed(1)} ${y.toFixed(1)}`); }, t => t); d += `L${b.map(q => q.toFixed(1))}`; k.sfx(i < pts.length - 1 ? 'tick' : 'drop'); }
            if (end === 'hole') { bl.setAttribute('opacity', 0); tone(180, .25, 'sine', .16, 90); } await k.wait(1100); bl.setAttribute('opacity', 1); put(...BL); cue(); busy = false;
        });
        const code = a => { const q = path(a); return q.end === 'hole' && q.hit.length === 3 ? q.hit.map(n => RL[n]).join('') : ''; };
        return {
            read: () => code(s.a), busy: () => busy, ball: BL,
            all: () => { const m = {}; range(3600, i => { const c = code(i / 10); if (c) (m[c] ??= []).push(i / 10); }); return Object.entries(m).map(([c, v]) => [c, v.length, v[0], v.at(-1)]); },
            wrong: () => k.shake(bl, 5),
            right: async () => { k.burst(...PK, '#e2503f', 32, 190); await k.wait(850); }
        };
    },

    /* ─── La flotte cachée ─── */
    flotte(k) {
        const s = k.s, { ships: SHP, floor: FL } = k.level, N = 6, Z = 48, X0 = 24, Y0 = 20, sol = SHP.flat(), RW = range(N, y => sol.filter(i => (i / N | 0) === y).length), CO = range(N, x => sol.filter(i => i % N === x).length);
        k.bg(`<rect width="400" height="440" fill="#1c4a66"/>${range(9, i => `<path d="M0 ${20 + i * 50}q25-10 50 0t50 0 50 0 50 0 50 0 50 0 50 0 50 0" stroke="#22557a" stroke-width="6" fill="none"/>`).join('')}${speck(.3)}${VIG}`);
        k.add(`<g><g filter="url(#sh)"><rect x="${X0 - 8}" y="${Y0 - 8}" width="${N * Z + 52}" height="${N * Z + 52}" rx="10" fill="#f3efe0"/></g>${range(N, i => txt(X0 + N * Z + 22, Y0 + (i + .5) * Z + 8, RW[i], 23, '#1c4a66', B) + txt(X0 + (i + .5) * Z, Y0 + N * Z + 31, CO[i], 23, '#1c4a66', B)).join('')}<g id="gr" pointer-events="none"></g>
            <g transform="translate(200 402)"><rect x="-176" y="-24" width="352" height="48" rx="12" fill="#143750"/>${[[-128, 3], [-48, 2], [6, 2], [52, 1], [80, 1]].map(([x, l]) => `<g transform="translate(${x} 0)">${range(l, j => `<rect x="${(j - (l - 1) / 2) * 21 - 9.500}" y="-9.500" width="19" height="19" rx="${l > 1 ? 5 : 9.5}" fill="#c8d4dc"/>`).join('')}</g>`).join('')}<g transform="translate(138 0)" stroke="#8fc4e4" stroke-width="3" fill="none"><rect x="-31" y="-9" width="18" height="18" rx="4" fill="#c8d4dc" stroke="none"/><path d="M-8 0H6m-4-4 4 4-4 4" stroke-width="2.500"/><rect x="11" y="-9" width="18" height="18" rx="3" fill="#8fc4e4" stroke="none"/><path d="M14 2q3-4 6 0t6 0" stroke="#1c4a66" stroke-width="2"/></g></g></g>`);
        const has = (x, y) => x >= 0 && y >= 0 && x < N && y < N && s.g[y * N + x] === '1';
        const draw = () => { k.$('#gr').innerHTML = range(N * N, i => { const x = i % N, y = i / N | 0, X = X0 + x * Z, Y = Y0 + y * Z, v = s.g[i]; let o = `<rect x="${X + 1.5}" y="${Y + 1.5}" width="${Z - 3}" height="${Z - 3}" rx="4" fill="${v === '2' ? '#8fc4e4' : '#d4e6ee'}"/>`; if (v === '2') o += `<path d="M${X + 12} ${Y + 38}q6-6 12 0t12 0" stroke="#4f94bc" stroke-width="3" fill="none"/>`; if (v === '1') { const l = has(x - 1, y), r = has(x + 1, y), u = has(x, y - 1), d = has(x, y + 1); o += `<rect x="${X + (l ? 0 : 5)}" y="${Y + (u ? 0 : 5)}" width="${Z - (l ? 0 : 5) - (r ? 0 : 5)}" height="${Z - (u ? 0 : 5) - (d ? 0 : 5)}" rx="${l || r || u || d ? 6 : 19}" fill="#5a6b78"/>`; } return o + txt(X + Z / 2, Y + Z / 2 + 8, FL[i], 22, v === '1' ? '#ffe9a8' : '#33566a', B); }).join(''); };
        const hit = k.add(`<rect x="${X0}" y="${Y0}" width="${N * Z}" height="${N * Z}" fill="#0000"/>`);
        k.tap(hit, p => { const i = clamp((p.y - Y0) / Z | 0, 0, 5) * N + clamp((p.x - X0) / Z | 0, 0, 5); s.g = s.g.slice(0, i) + (s.g[i] === '0' ? 1 : s.g[i] === '1' ? 2 : 0) + s.g.slice(i + 1); k.sfx('drop'); draw(); });
        draw();
        return {
            read: () => range(36, i => s.g[i] === '1' === sol.includes(i)).every(Boolean) ? SHP[0].map(i => FL[i]).join('') : '', at: i => [X0 + (i % N + .5) * Z, Y0 + ((i / N | 0) + .5) * Z],
            all: () => {        // toutes les flottes compatibles avec les compteurs
                const nb = i => range(9, j => [i % N + j % 3 - 1, (i / N | 0) + (j / 3 | 0) - 1]).filter(([x, y]) => x >= 0 && y >= 0 && x < N && y < N).map(([x, y]) => y * N + x), F = SHP.map(q => q.length), out = new Set();
                const rec = (n, occ, blk, last) => { if (n === F.length) { if (range(N, y => occ.filter(i => (i / N | 0) === y).length === RW[y] && occ.filter(i => i % N === y).length === CO[y]).every(Boolean)) out.add([...occ].sort((a, b) => a - b).join()); return; } const l = F[n], from = n && F[n - 1] === l ? last + 1 : 0; for (let j = from; j < 72; j++) { const i = j >> 1, v = j & 1; if (v && l < 2 || (v ? i / N | 0 : i % N) + l > N) continue; const c = range(l, q => i + q * (v ? N : 1)); if (c.some(q => blk.has(q))) continue; const o = [...occ, ...c]; if (range(N, y => o.filter(q => (q / N | 0) === y).length > RW[y] || o.filter(q => q % N === y).length > CO[y]).some(Boolean)) continue; rec(n + 1, o, new Set([...blk, ...c.flatMap(nb)]), j); } };
                rec(0, [], new Set(), -1); return out.size;
            },
            wrong: () => k.shake(k.$('#gr'), 6),
            right: async () => { k.burst(170, 160, '#8fd4ff', 34, 190); await k.wait(850); }
        };
    },

    /* ─── Les sept dames ─── */
    dames(k) {
        const s = k.s, { fixed: FX, floor: FL, marks: MK } = k.level, N = 7, Z = 48, X0 = 32, Y0 = 22, at = i => [X0 + (i % N + .5) * Z, Y0 + ((i / N | 0) + .5) * Z];
        const Q = c => `<path d="M-14 13h28l3-23-9 9-8-15-8 15-9-9z" fill="${c}" stroke="#2a1420" stroke-width="2" stroke-linejoin="round"/><path d="M-14 17h28" stroke="#2a1420" stroke-width="5" stroke-linecap="round"/><circle cx="-17" cy="-11" r="3" fill="${c}" stroke="#2a1420" stroke-width="1.500"/><circle cx="17" cy="-11" r="3" fill="${c}" stroke="#2a1420" stroke-width="1.500"/><circle cy="-16" r="3.500" fill="${c}" stroke="#2a1420" stroke-width="1.500"/>`;
        k.bg(`<rect width="400" height="440" fill="#4a2038"/>${range(7, i => range(8, j => `<path d="M${i * 66} ${j * 60}l14 22-14 22-14-22z" fill="#54283f"/>`).join('')).join('')}${speck(.3)}${VIG}<g filter="url(#sh)"><rect x="${X0 - 9}" y="${Y0 - 9}" width="${N * Z + 18}" height="${N * Z + 18}" rx="8" fill="#2a1420"/></g>`);
        k.add(`<g>${range(N * N, i => { const [x, y] = at(i), d = (i % N + (i / N | 0)) % 2; return `<rect x="${x - Z / 2}" y="${y - Z / 2}" width="${Z + .3}" height="${Z + .3}" fill="${d ? '#b87a8a' : '#f3e2d8'}"/>${txt(x - 15, y - 9, FL[i], 15, d ? '#fff' : '#8a4a5e', B)}`; }).join('')}${MK.map((c, j) => `<path d="M${X0 + (c + .5) * Z - 9} ${Y0 + N * Z + 26}l9-13 9 13z" fill="#ffd87a"/>${dots(j + 1, X0 + (c + .5) * Z, Y0 + N * Z + 35, 3, 9, '#ffd87a')}`).join('')}${FX.map(i => `<g transform="translate(${at(i)}) translate(6 6) scale(.840)">${Q('#8a8f9a')}</g>`).join('')}<g id="qs" pointer-events="none"></g></g>`);
        const draw = () => { k.$('#qs').innerHTML = s.q.map(i => `<g transform="translate(${at(i)}) translate(6 6) scale(.840)">${Q('#ffd23a')}</g>`).join(''); };
        const hit = k.add(`<rect x="${X0}" y="${Y0}" width="${N * Z}" height="${N * Z}" fill="#0000"/>`), cell = p => clamp((p.y - Y0) / Z | 0, 0, 6) * N + clamp((p.x - X0) / Z | 0, 0, 6);
        k.tap(hit, p => { const i = cell(p), j = s.q.indexOf(i); if (FX.includes(i) || (j < 0 && s.q.length >= N - FX.length)) return k.sfx('tick'); j < 0 ? s.q.push(i) : s.q.splice(j, 1); k.sfx(j < 0 ? 'drop' : 'pick'); draw(); });
        draw(); const free = q => q.every((a, i) => q.slice(i + 1).every(b => a % N !== b % N && (a / N | 0) !== (b / N | 0) && Math.abs(a % N - b % N) !== Math.abs((a / N | 0) - (b / N | 0)))), res = q => MK.map(c => FL[q.find(i => i % N === c)]).join('');
        return {
            read: () => { const q = [...FX, ...s.q]; return q.length === N && free(q) ? res(q) : ''; }, at,
            all: () => { const o = []; const rec = (c, q) => { if (c === N) { o.push(res(q)); return; } if (FX.some(i => i % N === c)) return rec(c + 1, q); for (let r = 0; r < N; r++) { const t = [...q, r * N + c]; if (free(t)) rec(c + 1, t); } }; rec(0, [...FX]); return o.join('/'); },
            wrong: () => k.shake(k.$('#qs'), 6),
            right: async () => { k.burst(200, 190, '#ffd23a', 34, 190); await k.wait(850); }
        };
    },

    /* ─── Les cartes perforées ─── */
    perforees(k) {
        const s = k.s, { base: BS, cards: CD, floor: FL } = k.level, Z = 44, S0 = 5 * Z, C = [200, 128], COL = ['#e2604a', '#4f8fd8', '#4fae7a'], HX = [72, 200, 328], HY = 322, SC = .42;
        const hx = (i, z = Z) => [(i % 5 - 2) * z, ((i / 5 | 0) - 2) * z], sheet = (holes, c, extra = '') => `<path d="M${-S0 / 2} ${-S0 / 2}h${S0}v${S0}h-${S0}z${holes.map(i => { const [x, y] = hx(i); return `M${x - 15} ${y}a15 15 0 1 0 30 0 15 15 0 1 0-30 0z`; }).join('')}" fill="${c}" fill-rule="evenodd" ${extra}/>`;
        // o = quarts de tour + 4 si la carte est retournée
        const map = (i, o) => { let x = i % 5, y = i / 5 | 0; if (o > 3) x = 4 - x; for (let n = 0; n < (o & 3); n++) [x, y] = [4 - y, x]; return y * 5 + x; }, tf = o => `rotate(${(o & 3) * 90}) scale(${o > 3 ? -1 : 1} 1)`;
        k.bg(`<rect width="400" height="440" fill="#d8c8a8"/>${range(8, i => `<path d="M0 ${i * 58}h400" stroke="#cdbb96" stroke-width="26"/>`).join('')}${speck(.3)}${VIG}<g filter="url(#sh)"><rect x="${C[0] - S0 / 2 - 10}" y="${C[1] - S0 / 2 - 10}" width="${S0 + 20}" height="${S0 + 20}" rx="8" fill="#4a4036"/></g>`);
        k.add(`<g transform="translate(${C})">${range(25, i => { const [x, y] = hx(i); return `<rect x="${x - Z / 2}" y="${y - Z / 2}" width="${Z + .3}" height="${Z + .3}" fill="#fffaf0"/>${txt(x, y + 9, FL[i], 25, '#2a2420', B)}`; }).join('')}${sheet(BS, '#6b6052')}<rect x="${-S0 / 2}" y="${-S0 / 2}" width="${S0}" height="${S0}" fill="none" stroke="#4a4036" stroke-width="3"/>${[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => `<circle cx="${a * (S0 / 2 - 1)}" cy="${b * (S0 / 2 - 1)}" r="6" fill="url(#brass)"/>`).join('')}</g>`);
        const ns = CD.map((c, i) => k.add(`<g><rect x="${-S0 / 2}" y="${-S0 / 2}" width="${S0}" height="${S0}" fill="#0000"/><g class="t"><g filter="url(#shS)">${sheet(c, COL[i], 'stroke="#0005" stroke-width="2.500"')}</g><path d="M${-S0 / 2 + 6} ${-S0 / 2 + 6}h16l-16 16z" fill="#fff" opacity=".75"/></g></g>`));
        const pos = i => s.on[i] ? [...C, 1] : [HX[i], HY, SC], put = (i, p = pos(i)) => ns[i].setAttribute('transform', `translate(${p[0].toFixed(1)} ${p[1].toFixed(1)}) scale(${p[2].toFixed(3)})`), turn = (i, t = tf(s.o[i])) => ns[i].querySelector('.t').setAttribute('transform', t);
        const go = (i, f) => { const z = pos(i); return k.tween(170, v => put(i, f.map((a, j) => lerp(a, z[j], v)))).then(() => ns[i]._id == null && put(i)); };
        const spin = i => { const o = s.o[i], f = o > 3 ? -1 : 1, a = (o & 3) * 90; s.o[i] = (o & 4) | ((o + 1) & 3); k.sfx('slide'); k.tween(180, v => turn(i, `rotate(${a + 90 * v}) scale(${f} 1)`)).then(() => turn(i)); };
        ns.forEach((n, i) => {
            put(i); turn(i); let o, q;
            k.drag(n, { start: () => { o = q = pos(i); n.parentNode.append(n); k.sfx('pick'); }, move: (_, d) => { if (Math.hypot(d.x, d.y) < 7) return; q = [clamp(o[0] + d.x, 30, 370), clamp(o[1] + d.y, 30, 400), lerp(1, SC, clamp((o[1] + d.y - C[1]) / (HY - C[1]), 0, 1))]; put(i, q); }, end: (_, tap) => { if (tap) return spin(i); s.on[i] = q[1] < 226 ? 1 : 0; k.sfx('drop'); go(i, q); } });
            const b = k.add(`<g transform="translate(${HX[i]} 408)"><rect x="-58" y="-28" width="116" height="56" fill="#0000"/><g filter="url(#shS)"><rect x="-48" y="-19" width="96" height="38" rx="19" fill="${COL[i]}"/></g><path d="M0-12v24M-7-8l-14 8 14 8zM7-8l14 8-14 8z" fill="#fff" stroke="#fff" stroke-width="2.500" stroke-linejoin="round"/></g>`);
            k.tap(b, () => { const o2 = s.o[i], a = tf(o2); s.o[i] = (o2 ^ 4) & 4 | mod(-(o2 & 3), 4); k.sfx('slide'); k.tween(200, v => turn(i, v < .5 ? `scale(${1 - 2 * v} 1) ${a}` : `scale(${2 * v - 1} 1) ${tf(s.o[i])}`)).then(() => turn(i)); });
        });
        const thru = o => BS.filter(i => CD.every((c, j) => c.some(h => map(h, o[j]) === i))).sort((a, b) => a - b);
        return {
            read: () => { const h = thru(s.o); return s.on.every(Boolean) && h.length === 4 ? h.map(i => FL[i]).join('') : ''; }, HX, C,
            all: () => range(512, n => [n >> 6, n >> 3 & 7, n & 7]).map(thru).filter(h => h.length >= 4).map(h => h.map(i => FL[i]).join('')).join('/'),
            wrong: () => Promise.all(ns.map(n => k.shake(n, 5))),
            right: async () => { k.burst(...C, '#ffd87a', 34, 190); await k.wait(850); }
        };
    },

    /* ─── Éteindre la lumière ─── */
    lumieres(k) {
        const s = k.s, X = [86, 200, 314], Y = [86, 208, 330];
        k.bg(`<rect width="400" height="440" fill="#c8a878"/>${range(12, i => range(12, j => `<rect x="${i * 50 - (j % 2) * 25}" y="${j * 38}" width="47" height="35" rx="3" fill="${(i * 7 + j * 3) % 4 ? '#c09e6c' : '#cbad80'}"/>`).join('')).join('')}${speck(.3)}${VIG}`);
        k.add(`<rect id="dk" width="400" height="440" fill="#05070f" pointer-events="none"/>`);
        const ls = range(9, i => k.add(`<g transform="translate(${X[i % 3]} ${Y[i / 3 | 0]})"><circle r="50" fill="#0000"/><circle class="h" r="58" fill="url(#lp)" pointer-events="none"/><g filter="url(#shS)"><circle r="31" fill="#4a3a2a"/></g><circle class="b" r="25"/><path d="M-13-9a17 17 0 0 1 12-8" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none" opacity=".55"/></g>`));
        k.add(`<g id="ph" pointer-events="none">${[...k.code].map((d, i) => digit(d, 70 + i * 87, 208, 128, 'stroke="#9affb0" stroke-width="13" filter="url(#glow)"')).join('')}</g>`);
        k.add('<defs><radialGradient id="lp"><stop offset=".35" stop-color="#ffe9a8" stop-opacity=".75"/><stop offset="1" stop-color="#ffe9a8" stop-opacity="0"/></radialGradient></defs>');
        const on = () => s.l.reduce((a, b) => a + b, 0); let v = on() / 9, g = on() ? 0 : 1;
        const draw = () => { ls.forEach((n, i) => { n.querySelector('.b').setAttribute('fill', s.l[i] ? '#ffe680' : '#2c261e'); n.querySelector('.h').setAttribute('opacity', s.l[i]); }); };
        // l'encre phosphorescente ne se voit que dans le noir complet
        const dark = () => { k.$('#dk').setAttribute('opacity', (.9 * (1 - v) ** 1.6).toFixed(3)); k.$('#ph').setAttribute('opacity', g.toFixed(3)); };
        k.loop((_, dt) => { const w = on() / 9, h = on() ? 0 : 1; if (Math.abs(w - v) > .002 || Math.abs(h - g) > .002) { v += (w - v) * Math.min(1, dt * 7); g += (h - g) * Math.min(1, dt * (h ? 2.2 : 14)); dark(); } }, 40);
        ls.forEach((n, i) => k.tap(n, () => { const x = i % 3, y = i / 3 | 0; [[x, y], [x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]].forEach(([a, b]) => { if (a >= 0 && b >= 0 && a < 3 && b < 3) s.l[b * 3 + a] ^= 1; }); k.sfx('tick'); tone(on() * 40 + 260, .06, 'sine', .05); draw(); }));
        draw(); dark();
        return {
            read: () => on() ? '' : k.code, at: i => [X[i % 3], Y[i / 3 | 0]],
            solve: () => range(512, m => m).filter(m => range(9, i => range(9, j => j).reduce((a, j) => a ^ ((m >> j & 1) && Math.abs(i % 3 - j % 3) + Math.abs((i / 3 | 0) - (j / 3 | 0)) < 2 ? 1 : 0), k.level.start.l[i])).every(q => !q)),
            wrong: async () => { const l = [...s.l]; for (const q of [1, 0, 1]) { s.l.fill(q); draw(); await k.wait(90); } s.l.splice(0, 9, ...l); draw(); },
            right: async () => { k.burst(200, 208, '#9affb0', 34, 190); await k.wait(850); }
        };
    },

    /* ─── Les tourniquets ─── */
    tourniquets(k) {
        const s = k.s, Z = 114, X0 = 29, Y0 = 34, R = seeded(8);
        k.bg(`<rect width="400" height="440" fill="#20403f"/>${range(9, i => `<path d="M${i * 50} 0v440" stroke="#264a49" stroke-width="24"/>`).join('')}${speck(.4)}${VIG}<g filter="url(#sh)"><rect x="${X0 - 12}" y="${Y0 - 12}" width="${3 * Z + 24}" height="${3 * Z + 24}" rx="16" fill="#c89a4a"/></g><rect x="${X0 - 3}" y="${Y0 - 3}" width="${3 * Z + 6}" height="${3 * Z + 6}" fill="#142a2a"/>`);
        const M = 3 * Z, c = M / 2;
        k.add(`<defs><g id="tn"><rect width="${M}" height="${M}" fill="#f0c25a"/>${[230, 196, 162, 128, 94, 60, 26].map((r, i) => `<circle cx="${c}" cy="${c}" r="${r}" fill="${['#c8503a', '#e8803a', '#2f7a72', '#4fae9a', '#e8803a', '#c8503a', '#2f7a72'][i]}"/>`).join('')}${range(24, i => { const a = i * 15 + 7, [x, y] = polar(c, c, 262, a); return `<path d="M${c} ${c}L${x.toFixed(1)} ${y.toFixed(1)}" stroke="#20403f" stroke-width="1.500" opacity=".35"/>`; }).join('')}${[...k.code].map((d, i) => ['stroke="#142a2a" stroke-width="23"', 'stroke="#fffaf0" stroke-width="13"'].map(a => digit(d, 52 + (i % 2) * (M - 104), Z + (i / 2 | 0) * Z, 98, a)).join('')).join('')}</g><clipPath id="tk"><rect x="${-Z / 2 + .7}" y="${-Z / 2 + .7}" width="${Z - 1.400}" height="${Z - 1.400}" rx="5"/></clipPath></defs>`);
        const at = p => [X0 + (p % 3 + .5) * Z, Y0 + ((p / 3 | 0) + .5) * Z], ts = range(9, i => k.add(`<g><g clip-path="url(#tk)"><use href="#tn" x="${-(i % 3 + .5) * Z}" y="${-((i / 3 | 0) + .5) * Z}"/></g></g>`));
        // s.t[p] = [tuile, quarts de tour] à la place p
        const put = (p, q = at(p), a = s.t[p][1] * 90) => ts[s.t[p][0]].setAttribute('transform', `translate(${q[0].toFixed(1)} ${q[1].toFixed(1)}) rotate(${a.toFixed(1)})`); range(9, p => put(p));
        const RT = [0, 1, 3, 4], hubs = RT.map(r => at(r).map(v => v + Z / 2)); let busy = false;
        const spin = async (h, dir) => {
            if (busy) return; busy = true; const r = RT[h], P = dir > 0 ? [r, r + 1, r + 4, r + 3] : [r, r + 3, r + 4, r + 1], old = P.map(p => s.t[p]), [cx, cy] = hubs[h]; k.sfx('slide'); P.forEach(p => { const n = ts[s.t[p][0]]; n.parentNode.insertBefore(n, bt[0]); });
            await k.tween(260, v => P.forEach((p, i) => { const [x, y] = at(p), a = 90 * v * dir * RAD, dx = x - cx, dy = y - cy; ts[old[i][0]].setAttribute('transform', `translate(${(cx + dx * Math.cos(a) - dy * Math.sin(a)).toFixed(1)} ${(cy + dx * Math.sin(a) + dy * Math.cos(a)).toFixed(1)}) rotate(${(old[i][1] * 90 + 90 * v * dir).toFixed(1)})`); }));
            P.forEach((p, i) => { const q = P[(i + 1) % 4]; s.t[q] = [old[i][0], mod(old[i][1] + dir, 4)]; }); P.forEach(p => put(p)); k.save(true); k.sfx('drop'); busy = false;
        };
        const bt = hubs.map(([x, y], h) => { const n = k.add(`<g transform="translate(${x} ${y})"><circle r="34" fill="#0000"/><g filter="url(#shS)"><circle r="17" fill="url(#brass)"/></g>${swirl(8, 1, '#5a3a10', 3)}</g>`); return n; });
        let dir = 1; bt.forEach((n, h) => k.tap(n, () => spin(h, dir)));
        const sw = k.add('<g><rect x="126" y="386" width="148" height="50" fill="#0000"/><g filter="url(#shS)"><rect x="136" y="392" width="128" height="38" rx="19" fill="#142a2a"/></g><g id="sw"></g></g>'), face = () => { k.$('#sw').innerHTML = [-1, 1].map((d, i) => `<g transform="translate(${168 + i * 64} 411)"><rect x="-30" y="-17" width="60" height="34" rx="17" fill="${dir === d ? '#ffd87a' : '#0000'}"/>${swirl(9, d, dir === d ? '#20403f' : '#6f9a96', 3.5)}</g>`).join(''); bt.forEach(n => n.setAttribute('transform', n.getAttribute('transform').replace(/ scale.*/, '') + (dir < 0 ? ' scale(-1 1)' : ''))); };
        k.tap(sw, () => { dir = -dir; k.sfx('tick'); face(); }); face();
        return {
            read: () => s.t.every(([t, r], p) => t === p && !r) ? k.code : '', hubs,
            wrong: () => Promise.all(ts.map((n, i) => i % 2 ? 0 : k.shake(n, 5))),
            right: async () => { k.burst(200, 205, '#f0c25a', 34, 190); await k.wait(850); }
        };
    }
};
