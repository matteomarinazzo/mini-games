import { DIGIT, digit, txt, clamp, lerp, range, starPath, seeded, wood, speck, VIG, noise, tone, RAD } from '../core/kit.js';

const mul = (a, b) => range(9, i => range(3, k => a[(i / 3 | 0) * 3 + k] * b[k * 3 + i % 3]).reduce((x, y) => x + y));
const ap = (m, x, y, z) => [m[0] * x + m[1] * y + m[2] * z, m[3] * x + m[4] * y + m[5] * z, m[6] * x + m[7] * y + m[8] * z];

export default {
    /* ─── Point de vue ─── */
    parallaxe(k) {
        const s = k.s, VW = k.level.views, C = [200, 176], R = seeded(5), K = 78, MAT = [['#e08a4f', '#7c3a17', '#ffd2ad'], ['#efe6d0', '#9a8c6a', '#ffffff'], ['#3fc4b8', '#13635c', '#b8fff6']];
        k.bg(`<defs><radialGradient id="rm" cx=".5" cy=".4" r=".75"><stop offset="0" stop-color="#6d6590"/><stop offset="1" stop-color="#1d1930"/></radialGradient></defs><rect width="400" height="440" fill="url(#rm)"/><path d="M0 440L92 322H308L400 440z" fill="#171426"/><path d="M92 322H308V34H92z" fill="#ffffff08" stroke="#ffffff14"/><path d="M0 0L92 34M400 0L308 34M92 322L0 440M308 322l92 118" stroke="#ffffff14" stroke-width="2"/>${VIG}`);
        // chaque chiffre est découpé en éclats répartis sur des plans de profondeurs différentes
        const probe = k.add('<path fill="none"/>'), sh = [];
        [...k.code].forEach((d, g) => {
            probe.setAttribute('d', DIGIT[d]); const L = probe.getTotalLength(), n = 11, z = 1.620;
            for (let i = 0; i < n; i++) {
                const seg = range(6, j => probe.getPointAtLength(L * (i + j / 5 * 1.060) / n)).map(q => [(q.x - 30) * z, (q.y - 50) * z]), m = seg[3];
                const dep = [-2, 1.500, -1, 2, -1.500, 1][(i * 5 + g * 2) % 6] * (.85 + R() * .3);
                sh.push({ g, dep, m, d: 'M' + seg.map(p => (p[0] - m[0]).toFixed(1) + ' ' + (p[1] - m[1]).toFixed(1)).join('L'), t: m, f: R() * 6 });
            }
        });
        probe.remove(); sh.sort((a, b) => a.dep - b.dep);
        k.add(`<g id="w">${sh.map(q => `<g class="e"><path d="${q.d}" transform="translate(3 5)" stroke="#0006" stroke-width="25" fill="none" stroke-linecap="butt"/><path d="${q.d}" stroke="${MAT[q.g][1]}" stroke-width="26" fill="none"/><path d="${q.d}" stroke="${MAT[q.g][0]}" stroke-width="22" fill="none"/><path d="${q.d}" transform="translate(-4 -5)" stroke="${MAT[q.g][2]}" stroke-width="3.500" opacity=".6" fill="none"/></g>`).join('')}</g>
            <g filter="url(#sh)"><path d="M112 398h176l12 32H100z" fill="#efe9dc"/></g>${range(3, i => `<g transform="translate(${152 + i * 48} 414)"><rect x="-15" y="-11" width="30" height="22" rx="4" fill="${MAT[i][0]}" stroke="${MAT[i][1]}" stroke-width="2.500"/>${txt(0, 6, i + 1, 15, '#1d1930', 'font-weight="800"')}</g>`).join('')}
            <g transform="translate(352 392)"><rect x="-34" y="-34" width="68" height="68" rx="10" fill="#0e0b1acc" stroke="#ffffff55" stroke-width="1.500"/><path d="M-34 0H34M0-34V34" stroke="#ffffff30"/><circle id="me" r="6" fill="#ffb36b" stroke="#fff" stroke-width="2"/></g><rect id="hit" width="400" height="440" fill="#0000"/>`);
        const es = k.$$('.e'), me = k.$('#me'), at = () => VW.findIndex(v => Math.hypot(v[0] - s.x, v[1] - s.y) < .05);
        const draw = (t = 0) => { es.forEach((e, i) => { const q = sh[i], v = VW[q.g], x = C[0] + q.t[0] + (s.x - v[0]) * q.dep * K, y = C[1] + q.t[1] + (s.y - v[1]) * q.dep * K; e.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(1 + q.dep * .035).toFixed(3)})`); }); me.setAttribute('cx', s.x * 30); me.setAttribute('cy', s.y * 30); };
        let o;
        k.drag(k.$('#hit'), {
            start: () => { o = [s.x, s.y]; },
            move: (p, d) => {
                s.x = Math.round(clamp(o[0] + d.x / 170, -1, 1) * 1000) / 1000; s.y = Math.round(clamp(o[1] + d.y / 170, -1, 1) * 1000) / 1000; draw();
            }
        });
        draw();
        return {
            read: () => at() < 0 ? '' : k.code[at()], at,
            wrong: async () => { const f = [s.x, s.y]; [1800, 2300, 2050].forEach((q, i) => tone(q, .3, 'sine', .04, q, i * .07)); await k.tween(560, (_, u) => { s.x = f[0] + Math.sin(u * 26) * .05 * (1 - u); draw(); }, t => t); [s.x, s.y] = f; draw(); },
            right: async () => { const f = [s.x, s.y]; for (const v of VW) { const a = [s.x, s.y]; await k.tween(330, u => { s.x = lerp(a[0], v[0], u); s.y = lerp(a[1], v[1], u); draw(); }); tone(660 + VW.indexOf(v) * 180, .15, 'triangle', .09); await k.wait(120); } [s.x, s.y] = f; k.burst(200, 180, '#ffb36b', 24, 170); await k.wait(250); }
        };
    },

    /* ─── Le dé voyageur ─── */
    de(k) {
        const s = k.s, { hole, pads } = k.level, N = 5, U = 42, O = [200, 112], iso = (x, y, z) => [O[0] + (x - z) * .866 * U, O[1] + (x + z) * .5 * U - y * U];
        const SYM = [starPath(30, 50, 34, .45), 'M44 18a34 34 0 1 0 10 54A30 30 0 0 1 44 18z', 'M30 16L64 80H-4z'], SC = ['#ffcf5c', '#8fd3ff', '#ff8d73'];
        // faces locales : +y étoile, +x lune, +z triangle ; le chiffre est sur la face opposée
        const F = [[[0, 1, 0], [1, 0, 0], [0, 0, 1], 's', 0], [[1, 0, 0], [0, 0, -1], [0, -1, 0], 's', 1], [[0, 0, 1], [1, 0, 0], [0, -1, 0], 's', 2], [[0, -1, 0], [1, 0, 0], [0, 0, -1], 'd', 0], [[-1, 0, 0], [0, 0, 1], [0, -1, 0], 'd', 1], [[0, 0, -1], [-1, 0, 0], [0, -1, 0], 'd', 2]];
        const MV = [[1, 0], [0, 1], [-1, 0], [0, -1]];
        k.bg(`<rect width="400" height="440" fill="#1c3b57"/><g stroke="#24496a" stroke-width="1.500" fill="none">${range(14, i => `<path d="M${-240 + i * 62} 440L${i * 62 + 14} 0M${i * 62 - 160} 0L${i * 62 + 94} 440"/>`).join('')}</g><rect width="400" height="440" fill="url(#lamp)" opacity=".4"/>${VIG}`);
        const hit = k.add('<rect width="400" height="440" fill="#0000"/>');
        k.add(`<g pointer-events="none">${[0, 1, 2].map(i => `<g transform="translate(${92 + i * 108} 392)"><rect x="-46" y="-28" width="92" height="56" rx="12" fill="#0e2233" stroke="#3b6a90" stroke-width="2"/><g transform="translate(-22 0) scale(.3) translate(-30 -50)"><path d="${SYM[i]}" fill="${SC[i]}"/></g><rect x="4" y="-20" width="34" height="40" rx="6" fill="#1c3b57"/><g class="pr">${digit(k.code[i], 21, 0, 28, 'stroke="#fff" stroke-width="14"')}</g></g>`).join('')}</g>`);
        const { c: cv, g: x } = k.canvas(), poly = (p, c) => { x.fillStyle = c; x.beginPath(); p.forEach((q, i) => i ? x.lineTo(...q) : x.moveTo(...q)); x.closePath(); x.fill(); };
        const shade = (c, l) => { const n = parseInt(c.slice(1), 16); return `rgb(${[n >> 16, n >> 8 & 255, n & 255].map(v => Math.min(255, v * l) | 0)})`; };
        // dessine un motif 60 x 100 à plat sur une face définie par son centre et ses deux axes écran
        const decal = (o, u, v, path, col, w) => { x.save(); x.transform(u[0] / 100, u[1] / 100, v[0] / 100, v[1] / 100, o[0], o[1]); x.translate(-30, -50); const q = new Path2D(path); if (w) { x.lineWidth = w; x.lineCap = x.lineJoin = 'round'; x.strokeStyle = col; x.stroke(q); } else { x.fillStyle = col; x.fill(q); } x.restore(); };
        let ax = null, an = 0, busy = false, red = 0;
        const flat = (X, Z, path, col, w, z = .62) => { const o = iso(X, 0, Z), u = iso(X + z, 0, Z), v = iso(X, 0, Z + z); decal(o, [u[0] - o[0], u[1] - o[1]], [v[0] - o[0], v[1] - o[1]], path, col, w); };
        k.redraw = () => {
            k.$$('.pr').forEach((n, i) => n.setAttribute('opacity', s.p[i] ? 1 : 0));
            x.setTransform(cv._z, 0, 0, cv._z, 0, 0); x.clearRect(0, 0, 400, 440);
            for (let c = 0; c < 25; c++) if (!hole.includes(c)) {
                const X = c % N, Z = c / N | 0, p = pads.indexOf(c), t = [iso(X - .48, 0, Z - .48), iso(X + .48, 0, Z - .48), iso(X + .48, 0, Z + .48), iso(X - .48, 0, Z + .48)], dn = q => [q[0], q[1] + 15];
                poly([t[3], t[2], dn(t[2]), dn(t[3])], '#5d7f9c'); poly([t[1], t[2], dn(t[2]), dn(t[1])], '#45647f');
                poly(t, p >= 0 ? (red ? '#d85a4a' : '#22384b') : (X + Z) % 2 ? '#c9dceb' : '#dbe9f4');
                if (p >= 0) { if (s.p[p]) flat(X, Z, DIGIT[k.code[p]], '#fff', 13); else flat(X, Z, SYM[p], SC[p], 0, .5); for (let j = 0; j <= p; j++) { const q = iso(X - .36 + j * .17, 0, Z + .38); x.fillStyle = '#fff'; x.beginPath(); x.ellipse(q[0], q[1], 2.800, 1.800, 0, 0, 7); x.fill(); } }
            }
            const X = s.c % N, Z = s.c / N | 0; let M = s.m, piv = null;
            if (ax) { const a = an * RAD, c = Math.cos(a), q = Math.sin(a); M = mul(ax[0] ? [c, q * ax[0], 0, -q * ax[0], c, 0, 0, 0, 1] : [1, 0, 0, 0, c, -q * ax[1], 0, q * ax[1], c], s.m); piv = [ax[0] ? [c, q * ax[0], 0, -q * ax[0], c, 0, 0, 0, 1] : [1, 0, 0, 0, c, -q * ax[1], 0, q * ax[1], c], [ax[0] * .42, -.42, ax[1] * .42]]; }
            let ctr = [X, .42, Z]; if (piv) { const v = ap(piv[0], -piv[1][0], -piv[1][1], -piv[1][2]); ctr = [X + piv[1][0] + v[0], .42 + piv[1][1] + v[1], Z + piv[1][2] + v[2]]; }
            const sd = iso(ctr[0], 0, ctr[2]); x.fillStyle = '#0005'; x.beginPath(); x.ellipse(sd[0] + 4, sd[1] + 4, 34, 19, 0, 0, 7); x.fill();
            F.map(f => [ap(M, ...f[0]), f]).filter(([n]) => n[0] + n[1] + n[2] > .02).forEach(([n, f]) => {
                const h = .42, u = ap(M, ...f[1]), v = ap(M, ...f[2]), P = (a, b) => iso(...ctr.map((c, i) => c + n[i] * h + u[i] * a * h + v[i] * b * h)), l = .66 + .4 * Math.max(0, n[1]) + .16 * Math.max(0, n[2]);
                poly([P(-1, -1), P(1, -1), P(1, 1), P(-1, 1)], shade('#f7efe0', l)); x.strokeStyle = '#6d5b44'; x.lineWidth = 1.500; x.stroke();
                const o = P(0, 0), pu = P(1, 0), pv = P(0, 1), q = 1.500; decal(o, [(pu[0] - o[0]) * q, (pu[1] - o[1]) * q], [(pv[0] - o[0]) * q, (pv[1] - o[1]) * q], f[3] === 's' ? SYM[f[4]] : DIGIT[k.code[f[4]]], f[3] === 's' ? shade(SC[f[4]], l * .82) : '#2a3038', f[3] === 's' ? 0 : 14);
            });
        };
        const top = () => F.findIndex(f => ap(s.m, ...f[0])[1] === 1);
        const roll = async d => {
            if (busy) return; const X = s.c % N + d[0], Z = (s.c / N | 0) + d[1], n = Z * N + X;
            if (X < 0 || Z < 0 || X >= N || Z >= N || hole.includes(n)) { k.sfx('tick'); busy = true; ax = d; await k.tween(200, (_, u) => { an = 12 * Math.sin(u * Math.PI); k.redraw(); }, t => t); ax = null; busy = false; return k.redraw(); }
            busy = true; ax = d; await k.tween(210, v => { an = 90 * v; k.redraw(); }, t => t * t * (3 - 2 * t));
            const a = ax[0] ? [0, ax[0], 0, -ax[0], 0, 0, 0, 0, 1] : [1, 0, 0, 0, 0, -ax[1], 0, ax[1], 0]; s.m = mul(a, s.m).map(v => Math.round(v) + 0); s.c = n; ax = null; an = 0; k.sfx('drop');
            const p = pads.indexOf(n); if (p >= 0 && top() === p && !s.p[p]) s.p[p] = 1;
            k.redraw(); k.save(true); busy = false;
        };
        k.drag(hit, { start: p => { hit._o = p; hit._g = 0; }, move: (p, d) => { if (hit._g || Math.hypot(d.x, d.y) < 22) return; hit._g = 1; const i = d.x > 0 ? (d.y > 0 ? 0 : 3) : d.y > 0 ? 1 : 2; roll(MV[i]); } });
        hit.addEventListener('pointerup', e => { if (hit._g) return; const p = k.pt(e), b = MV.map(m => { const q = iso(s.c % N + m[0], 0, (s.c / N | 0) + m[1]); return Math.hypot(q[0] - p.x, (q[1] - p.y) * 1.5); }), i = b.indexOf(Math.min(...b)); if (b[i] < 34) roll(MV[i]); });
        k.redraw();
        return {
            read: () => s.p.every(Boolean) ? k.code : '', top, roll, busy: () => busy, opposite: () => F.slice(3).every((f, i) => f[0].every((v, j) => v === -F[i][0][j])),
            wrong: async () => { red = 1; busy = true; ax = [1, 0]; await k.tween(520, (_, u) => { an = 14 * Math.sin(u * 22) * (1 - u); k.redraw(); }, t => t); red = 0; ax = null; an = 0; busy = false; k.redraw(); },
            right: async () => { pads.forEach((c, i) => k.burst(...iso(c % N, 0, c / N | 0), SC[i], 14, 90)); await k.wait(850); }
        };
    },

    /* ─── Le plateau incliné ─── */
    incline(k) {
        const s = k.s, wall = new Set(k.level.wall), pads = k.level.pads, N = 6, Z = 54, X0 = 38, Y0 = 34, V = [[0, 1], [1, 0], [0, -1], [-1, 0]], COL = ['#ff5a5f', '#ffd166', '#4cc9f0'], at = c => [X0 + (c % N + .5) * Z, Y0 + ((c / N | 0) + .5) * Z];
        k.bg(`<rect width="400" height="440" fill="#8a5a34"/><rect width="400" height="440" filter="url(#grainH)" opacity=".45"/>${VIG}`);
        k.add(`<g id="bd"><g filter="url(#sh)"><rect x="${X0 - 18}" y="${Y0 - 18}" width="${N * Z + 36}" height="${N * Z + 36}" rx="16" fill="url(#woodL)"/></g><rect x="${X0 - 18}" y="${Y0 - 18}" width="${N * Z + 36}" height="${N * Z + 36}" rx="16" fill="none" stroke="#7a4a22" stroke-width="3"/><rect x="${X0}" y="${Y0}" width="${N * Z}" height="${N * Z}" rx="4" fill="#6b3f20"/><rect x="${X0}" y="${Y0}" width="${N * Z}" height="9" fill="#0004"/><g stroke="#0002">${range(5, i => `<path d="M${X0 + (i + 1) * Z} ${Y0}v${N * Z}M${X0} ${Y0 + (i + 1) * Z}h${N * Z}"/>`).join('')}</g>
            ${Object.entries(pads).map(([c, n]) => { const [x, y] = at(+c); return `<g transform="translate(${x} ${y})"><circle r="23" fill="#3d2110" stroke="#e8b878" stroke-width="2.500"/>${digit(n, 0, 0, 27, 'stroke="#ffe3b8" stroke-width="14"')}</g>`; }).join('')}
            ${[...wall].map(c => { const [x, y] = at(c); return `<g transform="translate(${x} ${y})"><rect x="-26" y="-22" width="52" height="50" rx="7" fill="#5e3518"/><rect x="-26" y="-27" width="52" height="48" rx="7" fill="url(#woodL)"/><path d="M-19-21H19" stroke="#fff" stroke-opacity=".5" stroke-width="3" stroke-linecap="round"/><path d="M-14-6q14 8 28 0M-14 5q14 8 28 0" stroke="#a87440" stroke-width="2" fill="none"/></g>`; }).join('')}<g id="bl"></g></g>
            <g id="ar">${[0, 90, 180, -90].map((r, i) => `<g class="a" data-d="${i}" transform="translate(${[250, 200, 150, 200][i]} ${[404, 420, 404, 392][i]})"><circle r="22" fill="#0000"/><path d="M-6-9L7 0-6 9z" transform="rotate(${r})" fill="#ffe3b8" stroke="#3d2110" stroke-width="2" stroke-linejoin="round"/></g>`).join('')}</g>`);
        const bl = s.b.map((_, i) => k.add(`<g pointer-events="none"><ellipse cx="4" cy="9" rx="17" ry="13" fill="#0006"/><circle r="18" fill="${COL[i]}"/><circle r="18" fill="none" stroke="#0004" stroke-width="2"/><circle cx="-6" cy="-7" r="5.500" fill="#fff" opacity=".75"/>${txt(1, 7, i + 1, 18, '#2a1408', 'font-weight="800"')}</g>`, k.$('#bl')));
        const pos = s.b.map(at), put = i => bl[i].setAttribute('transform', `translate(${pos[i]})`), ok = () => s.b.every(c => pads[c] !== undefined);
        const slide = (b, d) => { const v = V[d], out = [], occ = new Set(b); b.map((c, i) => [c / N | 0, c % N, i]).sort((p, q) => (q[0] - p[0]) * v[0] + (q[1] - p[1]) * v[1]).forEach(([r, c, i]) => { occ.delete(r * N + c); for (; ;) { const y = r + v[0], x = c + v[1]; if (y < 0 || x < 0 || y >= N || x >= N || wall.has(y * N + x) || occ.has(y * N + x)) break; r = y; c = x; } occ.add(r * N + c); out[i] = r * N + c; }); return out; };
        let busy = false; const bd = k.$('#bd'), lean = (x, y) => bd.setAttribute('transform', `translate(${200 + x * 5} ${196 + y * 5}) scale(${1 - Math.abs(x) * .02} ${1 - Math.abs(y) * .02}) translate(-200 -196)`);
        const tilt = async d => {
            if (busy) return; busy = true; const n = slide(s.b, d), from = pos.map(p => [...p]), to = n.map(at), far = Math.max(...n.map((c, i) => Math.hypot(to[i][0] - from[i][0], to[i][1] - from[i][1]))), [dy, dx] = V[d];
            if (far) { s.b = n; k.save(true); noise(.1 + far / 900, .1, 380, .8); } else k.sfx('tick');
            await k.tween(120 + far * .95, (_, u) => { const e = u * u * (2 - u); bl.forEach((_, i) => { const L = Math.hypot(to[i][0] - from[i][0], to[i][1] - from[i][1]), w = L ? Math.min(1, e * far / L) : 1; pos[i] = [lerp(from[i][0], to[i][0], w), lerp(from[i][1], to[i][1], w)]; put(i); }); const q = Math.sin(u * Math.PI); lean(dx * q, dy * q); }, t => t);
            lean(0, 0); if (far) k.sfx('drop'); busy = false;
        };
        const hit = k.add('<rect width="400" height="372" fill="#0000"/>'); let g;
        k.drag(hit, { start: () => { g = 0; }, move: (p, d) => { if (g || Math.hypot(d.x, d.y) < 24) return; g = 1; tilt(Math.abs(d.x) > Math.abs(d.y) ? (d.x > 0 ? 0 : 2) : d.y > 0 ? 1 : 3); } });
        k.$$('.a').forEach(n => k.tap(n, () => tilt(+n.dataset.d)));
        bl.forEach((_, i) => put(i));
        return {
            read: () => ok() ? s.b.map(c => pads[c]).join('') : '', slide, busy: () => busy,
            wrong: async () => { await k.tween(520, (_, u) => lean(Math.sin(u * 24) * (1 - u), Math.cos(u * 19) * (1 - u) * .6), t => t); lean(0, 0); },
            right: async () => { s.b.forEach((c, i) => k.burst(...at(c), COL[i], 14, 90)); await k.wait(850); }
        };
    },

    /* ─── Dominos et zones ─── */
    dominos(k) {
        const s = k.s, { set, zone, rule, mark } = k.level, W = 4, Z = 56, X0 = 88, Y0 = 46, COL = ['#e8604c', '#4aa8ff', '#ffd166', '#b48cff', '#6fd08c', '#ff9ed2'], ROM = ['I', 'II', 'III', 'IV'];
        k.bg(`<rect width="400" height="440" fill="#1f5a42"/>${speck(.6)}<rect width="400" height="440" fill="none" stroke="#5a3620" stroke-width="16"/><rect x="8" y="8" width="384" height="424" fill="none" stroke="#e0b47c55" stroke-width="2"/>${VIG}<rect x="${X0 - 12}" y="${Y0 - 12}" width="${W * Z + 24}" height="${3 * Z + 24}" rx="12" fill="#123a2a" stroke="#0a241a" stroke-width="2"/>`);
        const cell = i => [X0 + (i % W) * Z, Y0 + (i / W | 0) * Z], first = r => zone.indexOf(r);
        const edge = i => { const [x, y] = cell(i), z = zone[i], r = i / W | 0, c = i % W, o = []; const same = (R, C) => R >= 0 && C >= 0 && R < 3 && C < W && zone[R * W + C] === z; if (!same(r - 1, c)) o.push(`M${x + 2} ${y + 2}h${Z - 4}`); if (!same(r + 1, c)) o.push(`M${x + 2} ${y + Z - 2}h${Z - 4}`); if (!same(r, c - 1)) o.push(`M${x + 2} ${y + 2}v${Z - 4}`); if (!same(r, c + 1)) o.push(`M${x + Z - 2} ${y + 2}v${Z - 4}`); return o.join(''); };
        const pip = v => ({ 0: [], 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] })[v].map(p => `<circle cx="${(p % 3 - 1) * 14}" cy="${((p / 3 | 0) - 1) * 14}" r="4.800" fill="#22252b"/>`).join('');
        k.add(`<g>${range(12, i => { const [x, y] = cell(i), c = COL[+zone[i]]; return `<rect x="${x}" y="${y}" width="${Z}" height="${Z}" fill="${c}" opacity=".34"/>`; }).join('')}</g><g id="ds"></g>
            <g pointer-events="none" fill="none" stroke-width="4" stroke-linecap="round">${range(12, i => `<path d="${edge(i)}" stroke="${COL[+zone[i]]}"/>`).join('')}</g><g pointer-events="none">${mark.map((m, i) => { const [x, y] = cell(m); return `<g transform="translate(${x + Z / 2} ${y})"><rect x="-10" y="-8" width="20" height="16" rx="6" fill="#fff" stroke="#22252b" stroke-width="1.500"/>${txt(0, 4, ROM[i], 11, '#22252b', 'font-weight="800"')}</g>`; }).join('')}
            ${rule.map((r, z) => { const [x, y] = cell(first(String(z))); return `<g><rect x="${x - 13}" y="${y - 13}" width="24" height="21" rx="7" fill="${COL[z]}" stroke="#0a241a" stroke-width="2"/>${txt(x - 1, y + 3, r, 14, '#14181c', 'font-weight="800"')}</g>`; }).join('')}</g>`);
        const box = k.$('#ds'), pos = s.d, ang = pos.map(p => p[2] * 90);
        const nodes = set.map((d, i) => k.add(`<g><rect x="${-Z + 1}" y="${-Z / 2 + 1}" width="${Z * 2 - 2}" height="${Z - 2}" rx="9" fill="#0006" transform="translate(2 4)"/><rect x="${-Z + 3}" y="${-Z / 2 + 3}" width="${Z * 2 - 6}" height="${Z - 6}" rx="8" fill="#fbf7ec" stroke="#b7ab8d" stroke-width="1.500"/><path d="M0 ${-Z / 2 + 9}v${Z - 18}" stroke="#b7ab8d" stroke-width="2.500"/><g transform="translate(${-Z / 2} 0)">${pip(+d[0])}</g><g transform="translate(${Z / 2} 0)">${pip(+d[1])}</g></g>`, box));
        const put = i => nodes[i].setAttribute('transform', `translate(${pos[i][0]} ${pos[i][1]}) rotate(${ang[i]})`);
        // cases couvertes par un domino posé pile sur la grille : [case de la moitié 0, case de la moitié 1]
        const cover = ([x, y, r]) => { const [dx, dy] = [[1, 0], [0, 1], [-1, 0], [0, -1]][r], g = m => { const cx = (x + m * dx * Z / 2 - X0) / Z - .5, cy = (y + m * dy * Z / 2 - Y0) / Z - .5; return Number.isInteger(cx) && Number.isInteger(cy) && cx >= 0 && cy >= 0 && cx < W && cy < 3 ? cy * W + cx : -1; }, a = g(-1), b = g(1); return a >= 0 && b >= 0 ? [a, b] : null; };
        const grid = () => { const g = Array(12).fill(-1); pos.forEach((p, i) => { const c = cover(p); if (c) c.forEach((q, h) => { g[q] = +set[i][h]; }); }); return g; };
        const ok = () => { const g = grid(); return rule.every((r, z) => { const v = g.filter((_, i) => +zone[i] === z); return !v.includes(-1) && (r === '=' ? new Set(v).size === 1 : v.reduce((a, b) => a + b, 0) === r); }); };
        const snap = (i, fromDrag) => {
            const [x, y, r] = pos[i], h = r % 2 === 0; let bx = Math.round((x - X0) / Z - (h ? 0 : .5)) + (h ? 0 : .5), by = Math.round((y - Y0) / Z - (h ? .5 : 0)) + (h ? .5 : 0);
            const t = [X0 + bx * Z, Y0 + by * Z, r], c = Math.hypot(t[0] - x, t[1] - y) < 40 && cover(t), busyC = c && pos.some((p, j) => j !== i && cover(p)?.some(q => c.includes(q)));
            return c && !busyC ? t : fromDrag && (y < 250) ? [clamp(x, 60, 340), Math.max(y, 272), r] : [x, y, r];
        };
        const fly = (i, t) => { const a = [...pos[i]]; pos[i] = t; k.save(true); const cur = [a[0], a[1]]; return k.tween(150, v => { nodes[i].setAttribute('transform', `translate(${lerp(cur[0], t[0], v)} ${lerp(cur[1], t[1], v)}) rotate(${ang[i]})`); }).then(() => put(i)); };
        nodes.forEach((n, i) => {
            put(i); let o;
            k.drag(n, {
                start: () => { o = [...pos[i]]; box.append(n); k.sfx('pick'); },
                move: (p, d) => { if (Math.hypot(d.x, d.y) < 7) return; pos[i] = [clamp(o[0] + d.x, 34, 366), clamp(o[1] + d.y, 34, 406), o[2]]; put(i); },
                end: (p, tap) => {
                    if (!tap) { k.sfx('drop'); return fly(i, snap(i, true)); }
                    // un toucher tourne d'un quart de tour, puis cherche une place libre autour
                    const a = ang[i]; ang[i] += 90; pos[i] = [o[0], o[1], (o[2] + 1) % 4]; k.sfx('slide'); const t = snap(i, o[1] < 250); pos[i] = t; k.save(true);
                    k.tween(200, v => nodes[i].setAttribute('transform', `translate(${lerp(o[0], t[0], v)} ${lerp(o[1], t[1], v)}) rotate(${lerp(a, a + 90, v)})`)).then(() => put(i));
                }
            });
        });
        return {
            read: () => { const g = grid(); return ok() ? mark.map(m => g[m]).join('') : ''; }, grid, cell, Z,
            wrong: () => Promise.all(nodes.map((n, i) => k.shake(n, i % 2 ? 5 : -5, 460))),
            right: async () => { for (const m of mark) { const [x, y] = cell(m), g = k.add(`<rect x="${x + 3}" y="${y + 3}" width="${Z - 6}" height="${Z - 6}" rx="8" fill="#ffd98a" opacity=".65"/>`); tone(620 + mark.indexOf(m) * 120, .13, 'triangle', .09); await k.wait(180); g.remove(); } k.burst(200, 130, '#ffd98a', 24, 170); await k.wait(300); }
        };
    },

    /* ─── Le tour du cavalier ─── */
    cavalier(k) {
        const s = k.s, gone = k.level.gone, gold = k.level.gold, N = 4, Z = 78, X0 = 44, Y0 = 26, at = c => [X0 + (c % N + .5) * Z, Y0 + ((c / N | 0) + .5) * Z];
        k.bg(`${wood('woodD', 'V', .6)}<rect width="400" height="440" fill="url(#lamp)" opacity=".5"/>${VIG}<g filter="url(#sh)"><rect x="28" y="10" width="344" height="344" rx="10" fill="#5a3820"/></g><rect x="34" y="16" width="332" height="332" rx="6" fill="none" stroke="#c99a5c" stroke-width="1.500"/><rect x="${X0}" y="${Y0}" width="${N * Z}" height="${N * Z}" fill="#120a06"/>`);
        k.add(`<g id="sq">${range(16, c => { if (gone.includes(c)) return `<path d="M${X0 + (c % N) * Z + 8} ${Y0 + (c / N | 0) * Z + 14}l${Z - 26} ${Z - 32}M${X0 + (c % N) * Z + Z - 14} ${Y0 + (c / N | 0) * Z + 10}l-20 24 8 14" stroke="#2c1a10" stroke-width="3" fill="none"/>`; const [x, y] = at(c), g = gold[c], lt = (c % N + (c / N | 0)) % 2; return `<g class="q" data-c="${c}" transform="translate(${x} ${y})"><rect x="-37" y="-34" width="74" height="74" rx="4" fill="#0008"/><rect class="f" x="-37" y="-37" width="74" height="74" rx="4" fill="${g ? 'url(#brass)' : lt ? '#9b6a3f' : '#ecd2a4'}"/><path d="M-32-32H32" stroke="#fff" stroke-opacity=".4" stroke-width="2.500" stroke-linecap="round"/>${g ? digit(g, 0, 0, 40, 'class="dg" stroke="#4a2c0c" stroke-width="13"') : ''}<g class="nb"></g></g>`; }).join('')}</g>
            <g id="kn" pointer-events="none"><ellipse cy="25" rx="24" ry="8" fill="#0007"/><path d="M-20 26q-1-8 6-11 5-3 5-12l-11 6q-8 1-9-6l15-20-1-9 8 4q22-1 23 25 1 14-3 23z" fill="#fbf6ea" stroke="#33221a" stroke-width="2.500" stroke-linejoin="round"/><circle cx="-3" cy="-11" r="2.500" fill="#33221a"/><path d="M8-18q10 8 8 28M-24 26H20a4 4 0 0 1 4 6H-26a4 4 0 0 1 2-6z" fill="#fbf6ea" stroke="#33221a" stroke-width="2.500"/></g>
            <g id="un"><rect x="60" y="370" width="130" height="50" rx="14" fill="#5a3820" stroke="#c99a5c" stroke-width="2"/>${txt(125, 401, 'Annuler', 16, '#ffe3b8', 'font-weight="700"')}</g><g><rect x="210" y="370" width="130" height="50" rx="14" fill="#120a06"/><text id="cn" x="275" y="401" font-size="16" text-anchor="middle" font-weight="700" fill="#ffd27a"></text></g>`);
        const qs = Object.fromEntries(k.$$('.q').map(n => [n.dataset.c, n])), kn = k.$('#kn'), jump = (a, b) => { const y = Math.abs((a / N | 0) - (b / N | 0)), x = Math.abs(a % N - b % N); return x * y === 2; }, cells = Object.keys(qs).map(Number);
        const done = () => s.w.length === cells.length;
        let busy = false;
        const draw = () => {
            for (const c of cells) { const i = s.w.indexOf(c), n = qs[c]; n.querySelector('.f').setAttribute('opacity', i >= 0 && i < s.w.length - 1 ? .25 : 1); n.querySelector('.dg')?.setAttribute('stroke', i >= 0 && i < s.w.length - 1 ? '#ffd27a' : '#4a2c0c'); n.querySelector('.nb').innerHTML = i >= 0 && i < s.w.length - 1 ? `<circle cx="-24" cy="-24" r="10" fill="#120a06"/>${txt(-24, -19.500, i + 1, 12, '#ffd27a', 'font-weight="700"')}` : ''; }
            k.$('#cn').textContent = `${s.w.length} / ${cells.length}`; k.$('#un').setAttribute('opacity', s.w.length > 1 ? 1 : .4);
        };
        const put = (x, y) => kn.setAttribute('transform', `translate(${x} ${y - 4})`);
        const go = async (a, b) => { busy = true; const p = at(a), q = at(b); await k.tween(260, (_, u) => put(lerp(p[0], q[0], u), lerp(p[1], q[1], u) - Math.sin(u * Math.PI) * 34), t => t); busy = false; k.sfx('drop'); draw(); };
        for (const c of cells) k.tap(qs[c], () => {
            if (busy) return; const a = s.w.at(-1); if (c === a) return;
            if (!jump(a, c) || s.w.includes(c)) { k.sfx('tick'); return k.shake(qs[c], 4, 220); }
            s.w.push(c); k.save(true); go(a, c);
        });
        k.tap(k.$('#un'), () => { if (busy || s.w.length < 2) return; const a = s.w.pop(); k.save(true); go(a, s.w.at(-1)); });
        put(...at(s.w.at(-1))); draw();
        return {
            read: () => done() ? s.w.filter(c => gold[c]).map(c => gold[c]).join('') : '', at,
            wrong: () => { const b = kn.getAttribute('transform'); return k.tween(560, (_, u) => kn.setAttribute('transform', `${b} rotate(${-24 * Math.sin(u * Math.PI)} 14 24)`), t => t).then(() => kn.setAttribute('transform', b)); },
            right: async () => { const p = at(s.w.at(-1)); k.burst(...p, '#ffd27a', 26, 170); await k.tween(850, (_, u) => put(p[0], p[1] - Math.abs(Math.sin(u * 9)) * 30 * (1 - u)), t => t); }
        };
    }
};
