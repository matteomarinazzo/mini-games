import { digit, seg7, SEGS, txt, clamp, lerp, mod, range, polar, starPath, seeded, speck, VIG, tone, noise, RAD } from '../core/kit.js';

const F7 = { 8: '11111,11011,11011,11111,11011,11011,11111', 4: '11011,11011,11011,11111,00011,00011,00011' }, F5 = { 3: '11111,00001,01111,00001,11111' };
const mul = (a, b) => range(9, i => range(3, k => a[(i / 3 | 0) * 3 + k] * b[k * 3 + i % 3]).reduce((x, y) => x + y));
const ap = (m, x, y, z) => [m[0] * x + m[1] * y + m[2] * z, m[3] * x + m[4] * y + m[5] * z, m[6] * x + m[7] * y + m[8] * z];
const rotY = a => { const c = Math.cos(a * RAD), s = Math.sin(a * RAD); return [c, 0, s, 0, 1, 0, -s, 0, c]; };
const rotX = a => { const c = Math.cos(a * RAD), s = Math.sin(a * RAD); return [1, 0, 0, 0, c, -s, 0, s, c]; };

export default {
    /* ─── Une sculpture, trois ombres ─── */
    sculpture(k) {
        const s = k.s, [a, b, c] = k.code, f = F7[a].split(','), g = F7[b].split(','), t = F5[c].split(',');
        // un cube existe si les trois silhouettes l'autorisent : face avant, profil droit, dessus
        const vox = []; const has = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < 5 && y < 7 && z < 5 && f[y][x] === '1' && g[y][4 - z] === '1' && t[z][x] === '1';
        for (let y = 0; y < 7; y++) for (let x = 0; x < 5; x++) for (let z = 0; z < 5; z++) if (has(x, y, z)) vox.push({ c: [x - 2, 3 - y, z - 2], f: [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].filter(n => !has(x + n[0], y - n[1], z + n[2])) });
        const U = 16.500, O = [98, 316], D = 11, M = 1.42, WO = [O[0] + D * U * .866, O[1] - D * U * .5];
        const iso = p => [O[0] + (p[0] - p[2]) * .866 * U, O[1] + (p[0] + p[2]) * .5 * U - p[1] * U], wall = (x, y) => [WO[0] + x * .866 * U, WO[1] + x * .5 * U - y * U];
        const quad = (...p) => 'M' + p.map(q => q.map(v => v.toFixed(1)).join(' ')).join('L') + 'z', w = 5.700, h = 6.700;
        k.bg(`<rect width="400" height="440" fill="#3a3743"/><path d="M0 268L400 499V440H0z" fill="#26242e"/><path d="M0 330L230 197 400 295V440H0z" fill="#2a2833"/><g stroke="#ffffff0b" stroke-width="1.500">${range(8, i => `<path d="M${-60 + i * 70} 440L${170 + i * 70} 307"/>`).join('')}</g>
            <path d="${quad(wall(-w - .5, h + .5), wall(w + .5, h + .5), wall(w + .5, -h - .5), wall(-w - .5, -h - .5))}" fill="#15131b" transform="translate(5 8)" opacity=".6"/><path d="${quad(wall(-w - .4, h + .4), wall(w + .4, h + .4), wall(w + .4, -h - .4), wall(-w - .4, -h - .4))}" fill="#6b6472"/><path d="${quad(wall(-w, h), wall(w, h), wall(w, -h), wall(-w, -h))}" fill="#d8c3a0"/>
            <g transform="translate(20 24)"><rect width="104" height="42" rx="3" fill="#f2ede2"/><text x="10" y="18" font-size="11" font-weight="700" fill="#2a2833">« Trois ombres »</text><text x="10" y="32" font-size="9.500" fill="#6b6472">acier peint</text></g>${VIG}`);
        k.add(`<g transform="translate(18 392)"><path d="M-6 20L6-4 22-4 30 20z" fill="#1a1920"/><g transform="rotate(-30)"><rect x="-26" y="-20" width="50" height="34" rx="6" fill="url(#steelD)" stroke="#8a919b"/><path d="M24-15l12-5v28l-12-5z" fill="#15131b"/><circle cx="35" cy="-6" r="0"/></g></g>`);
        const hit = k.add('<rect width="400" height="440" fill="#0000"/>');
        const { c: cv, g: x } = k.canvas();
        const poly = (p, col) => { x.fillStyle = col; x.beginPath(); p.forEach((q, i) => i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1])); x.closePath(); x.fill(); };
        const corners = (n, m) => { const u = n[0] ? [0, 1, 0] : [1, 0, 0], v = n[2] ? [0, 1, 0] : [0, 0, 1]; return [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([i, j]) => range(3, q => m[q] + n[q] * .5 + (u[q] * i + v[q] * j) * .5)); };
        const NF = vox.map(v => v.f.map(n => ({ n, p: corners(n, v.c) })));
        const CX = [3.100, 4.200, 3.100];
        const PIP = [[0, 0, 1], [1, 0, 0], [0, 1, 0]].map((n, i) => ({ n, p: range(i + 1, j => { const o = (j - i / 2) * .95; return i === 0 ? [o, 3.850, CX[2]] : i === 1 ? [CX[0], 3.850, -o] : [o, CX[1], -2.850]; }) }));
        let cur = s.m, pow = 1, red = 0;
        k.redraw = () => {
            const z = cv._z, m = cur; x.setTransform(z, 0, 0, z, 0, 0); x.clearRect(0, 0, 400, 440);
            const A = (p, o) => ap(m, ...p);
            x.save(); poly([wall(-w, h), wall(w, h), wall(w, -h), wall(-w, -h)], `rgba(255,${red ? 120 : 238},${red ? 90 : 196},${.62 * pow})`); x.clip();
            const dark = `rgba(42,30,44,${.35 + .6 * pow})`;
            for (const v of NF) for (const q of v) poly(q.p.map(p => { const r = A(p); return wall(r[0] * M, r[1] * M); }), dark);
            for (const P of PIP) if (A(P.n)[2] > .8) for (const p of P.p) { const r = A(p), [X, Y] = wall(r[0] * M, r[1] * M); x.fillStyle = dark; x.beginPath(); x.ellipse(X, Y, .42 * U, .52 * U, .3, 0, 7); x.fill(); }
            x.restore();
            const lg = x.createLinearGradient(40, 380, 250, 230); lg.addColorStop(0, `rgba(255,226,170,${.42 * pow})`); lg.addColorStop(1, 'rgba(255,226,170,0)');
            poly([[44, 368], wall(-w, h), wall(w, h), wall(w, -h), [52, 384]], lg);
            x.fillStyle = '#0006'; x.beginPath(); x.ellipse(O[0], O[1] + 92, 78, 24, 0, 0, 7); x.fill();
            const F = []; vox.forEach((v, i) => { const q = A(v.c); F.push([q[0] + q[1] + q[2], i]); }); F.sort((p, q) => p[0] - q[0]);
            for (const [, i] of F) for (const q of NF[i]) {
                const n = A(q.n); if (n[0] + n[1] + n[2] <= .01) continue;
                const l = .42 + .5 * Math.max(0, n[2]) * pow + .3 * Math.max(0, n[1]) + .02 * n[0];
                const col = `rgb(${Math.min(255, 255 * l) | 0},${Math.min(255, 138 * l + 14) | 0},${Math.min(255, 104 * l + 18) | 0})`, p = q.p.map(r => iso(A(r)));
                poly(p, col); x.strokeStyle = 'rgba(70,20,20,.35)'; x.lineWidth = .8; x.stroke();
            }
            // vitrine et points gravés
            const face = (n, col) => { const N = A(n), vis = N[0] + N[1] + N[2] > .01, e = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([i, j]) => n[0] ? [n[0] * CX[0], i * CX[1], j * CX[2]] : n[1] ? [i * CX[0], n[1] * CX[1], j * CX[2]] : [i * CX[0], j * CX[1], n[2] * CX[2]]).map(p => iso(A(p))); if (!vis) return; poly(e, 'rgba(200,230,255,.07)'); x.strokeStyle = 'rgba(220,240,255,.6)'; x.lineWidth = 1.200; x.stroke(); };
            [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].forEach(n => face(n));
            for (const P of PIP) { const n = A(P.n); if (n[0] + n[1] + n[2] > .01) for (const p of P.p) { const [X, Y] = iso(A(p)); x.fillStyle = '#1b1720'; x.beginPath(); x.arc(X, Y, 6.200, 0, 7); x.fill(); x.fillStyle = '#ffe27a'; x.beginPath(); x.arc(X, Y, 4.600, 0, 7); x.fill(); } }
        };
        const shape = () => {
            const m = s.m, P = [[0, 0, 1], [1, 0, 0], [0, 1, 0]].findIndex(n => ap(m, ...n)[2] === 1);
            if (P < 0 || ap(m, ...(P === 2 ? [0, 0, -1] : [0, 1, 0]))[1] !== 1) return null;
            const set = new Set(vox.map(v => { const q = ap(m, ...v.c); return q[0] + ',' + q[1]; })), xs = [...set].map(q => +q.split(',')[0]), ys = [...set].map(q => +q.split(',')[1]), H = Math.max(...ys);
            const bmp = range(H - Math.min(...ys) + 1, r => range(5, q => set.has((q - 2) + ',' + (H - r)) ? '1' : '0').join('')).join(',');
            const d = Object.entries({ ...F7, ...F5 }).find(([, v]) => v === bmp); return d ? [P, d[0]] : null;
        };
        let m0, ax, an, busy = false;
        k.drag(hit, {
            when: () => !busy, start: () => { m0 = s.m; ax = 0; an = 0; },
            move: (p, d) => {
                if (!ax) { if (Math.hypot(d.x, d.y) < 8) return; ax = Math.abs(d.x) > Math.abs(d.y) ? 'y' : 'x'; k.sfx('pick'); }
                const v = (ax === 'y' ? d.x : d.y) * .8; if (Math.round(v / 90) !== Math.round(an / 90)) k.sfx('tick'); an = v;
                cur = mul(ax === 'y' ? rotY(an) : rotX(an), m0); k.redraw();
            },
            end: () => {
                if (!ax) return;
                const to = Math.round(an / 90) * 90, from = an, R = ax === 'y' ? rotY : rotX; s.m = mul(R(to), m0).map(v => Math.round(v) + 0); busy = true;
                k.tween(240, v => { cur = mul(R(lerp(from, to, v)), m0); k.redraw(); }).then(() => { cur = s.m; k.redraw(); busy = false; k.sfx('drop'); });
            }
        });
        k.redraw();
        return {
            read: () => shape()?.[1] || '', face: () => (shape()?.[0] ?? -1) + 1,
            wrong: async () => { red = 1; await k.tween(560, (_, u) => { pow = .5 + .5 * Math.abs(Math.cos(u * 14)); k.redraw(); }, t => t); red = 0; pow = 1; k.redraw(); },
            right: async () => { const m = s.m; k.burst(WO[0], WO[1], '#ffe27a', 26, 150); await k.tween(1000, v => { cur = mul(rotY(360 * v), m); k.redraw(); }); }
        };
    },

    /* ─── Après la chute ─── */
    billes(k) {
        const s = k.s, { plan, bins } = k.level, X = 126, DX = 57, nd = range(6, i => { const r = i < 1 ? 0 : i < 3 ? 1 : 2, p = i - r * (r + 1) / 2; return [X + (p - r / 2) * DX, 124 + r * 64]; }), bx = i => X + (i - 1.5) * DX, col = ['#ff5a5f', '#4cc9f0', '#80ed99', '#ffd166'];
        k.bg(`<rect width="400" height="440" fill="#6d2558"/>${range(12, i => `<path d="M200 -30L${-160 + i * 66} 470h33z" fill="#83306b"/>`).join('')}${VIG}<g fill="#ffd84d">${range(11, i => `<circle cx="${20 + i * 36}" cy="13" r="5"/>`).join('')}</g><path d="M2 13H398" stroke="#3d1230" stroke-width="2"/>
            <g filter="url(#sh)"><rect x="8" y="28" width="236" height="404" rx="18" fill="url(#woodM)"/></g><rect x="16" y="36" width="220" height="388" rx="12" fill="#1f3b57"/><rect x="16" y="36" width="220" height="388" rx="12" fill="url(#lamp)"/><g fill="#ffffff12">${range(20, i => `<path d="${starPath(30 + (i * 53) % 196, 60 + (i * 89) % 250, 5, .4)}"/>`).join('')}</g>`);
        const flap = (z = 1) => `<rect x="${-23 * z}" y="${-4 * z}" width="${46 * z}" height="${8 * z}" rx="${4 * z}" fill="url(#brass)" stroke="#5e3b0c" stroke-width="${1.2 * z}"/>`;
        k.add(`<path d="M100 40h52l-14 26h-24z" fill="url(#steel)"/><g fill="none" stroke="#8fb4d6" stroke-opacity=".35" stroke-width="2">${nd.map(([a, b], i) => { const r = i < 1 ? 0 : i < 3 ? 1 : 2; return [-1, 1].map(d => `<path d="M${a} ${b}Q${a + d * DX * .5} ${b + 12} ${a + d * DX / 2} ${b + (r < 2 ? 64 : 80)}"/>`).join(''); }).join('')}</g>
            <g>${range(5, i => `<rect x="${X + (i - 2) * DX - 3}" y="${i % 4 ? 326 : 310}" width="6" height="${i % 4 ? 98 : 114}" rx="3" fill="url(#steel)"/>`).join('')}${bins.map((n, i) => `<rect x="${bx(i) - 24}" y="390" width="48" height="30" rx="5" fill="#fff3d6"/>${digit(n, bx(i), 405, 22, 'stroke="#6d2558" stroke-width="16"')}`).join('')}</g><g id="fl"></g><g id="ba"></g>
            <g transform="translate(322 134) rotate(3)"><g filter="url(#sh)"><rect x="-64" y="-84" width="128" height="164" rx="4" fill="#eaf4ff"/></g><g stroke="#b7d3ee" stroke-width="1">${range(7, i => `<path d="M-64 ${-60 + i * 22}h128M${-48 + i * 16}-84v164"/>`).join('')}</g><rect x="-64" y="-84" width="128" height="26" rx="4" fill="#2b62a8"/>${txt(0, -66, 'APRÈS les 4 billes', 11.5, '#fff', 'font-weight="700"')}
                ${nd.map(([a, b], i) => `<g transform="translate(${(a - X) * .56} ${(b - 124) * .56 - 28}) rotate(${plan[i] ? 40 : -40})"><rect x="-14" y="-3" width="28" height="6" rx="3" fill="#2b62a8"/></g><circle cx="${(a - X) * .56}" cy="${(b - 124) * .56 - 28}" r="2.500" fill="#eaf4ff"/>`).join('')}<g id="stamp" transform="translate(4 68) rotate(-7)" opacity="0"><rect x="-54" y="-12" width="108" height="24" rx="4" fill="#eaf4ff" stroke="#1f9d55" stroke-width="3"/>${txt(0, 5, 'CONFORME', 14, '#1f9d55', 'font-weight="800" letter-spacing="1"')}</g></g>
            <g id="go" transform="translate(322 316)"><rect x="-62" y="-46" width="124" height="100" fill="#0000"/><rect x="-56" y="-26" width="112" height="60" rx="16" fill="#8d1f18"/><g class="cap"><rect x="-56" y="-34" width="112" height="60" rx="16" fill="#f0453a"/><rect x="-50" y="-30" width="100" height="18" rx="9" fill="#fff3"/><text id="gl" y="5" font-size="18" text-anchor="middle" fill="#fff" font-weight="800">LANCER</text></g></g>`);
        const fl = k.$('#fl'), ba = k.$('#ba');
        const cur = [...s.f], ang = cur.map(v => v ? 40 : -40);
        const fs = nd.map(([a, b], i) => k.add(`<g transform="translate(${a} ${b})"><circle r="29" fill="#0000"/><circle r="25" fill="#0b1c2c" stroke="#5d86ab" stroke-width="1.500"/><g class="f">${flap()}</g><circle r="5" fill="url(#steel)" stroke="#333"/></g>`, fl));
        const turn = i => { const f = ang[i], to = cur[i] ? 40 : -40; ang[i] = to; return k.tween(170, v => fs[i].querySelector('.f').setAttribute('transform', `rotate(${lerp(f, to, v)})`)); };
        fs.forEach((n, i) => n.querySelector('.f').setAttribute('transform', `rotate(${ang[i]})`));
        const balls = range(4, i => k.add(`<g><circle r="11.500" fill="${col[i]}" stroke="#0005" stroke-width="1.500"/><circle cx="-4" cy="-4" r="3.500" fill="#fff9"/>${txt(0, 5, i + 1, 14, '#22141f', 'font-weight="800"')}</g>`, ba));
        const put = (i, x, y) => balls[i].setAttribute('transform', `translate(${x} ${y})`);
        const rack = () => balls.forEach((_, i) => put(i, 90 + i * 24, 52));
        const drop = f => { let p = 0; const way = []; for (let r = 0; r < 3; r++) { const i = r * (r + 1) / 2 + p, d = f[i]; way.push(i); f[i] ^= 1; p += d; } return { way, bin: p }; };
        const sim = f0 => { const f = [...f0], out = range(4, () => drop(f)); return { f, out }; };
        const rest = (out, i) => [bx(out[i].bin), 376 - out.slice(0, i).filter(o => o.bin === out[i].bin).length * 24];
        const label = () => { k.$('#gl').textContent = s.ran ? 'RÉARMER' : 'LANCER'; k.$('#gl').setAttribute('font-size', s.ran ? 16 : 18); };
        const arm = () => { s.ran = false; s.f.forEach((v, i) => { if (cur[i] !== v) { cur[i] = v; turn(i); } }); rack(); label(); };
        let run = false;
        rack();
        if (s.ran) { const r = sim(s.f); r.f.forEach((v, i) => { cur[i] = v; ang[i] = v ? 40 : -40; fs[i].querySelector('.f').setAttribute('transform', `rotate(${ang[i]})`); }); balls.forEach((_, i) => put(i, ...rest(r.out, i))); }
        label();
        fs.forEach((n, i) => k.tap(n, () => { if (run) return; if (s.ran) arm(); s.f[i] ^= 1; cur[i] = s.f[i]; turn(i); k.sfx('tick'); }));
        k.tap(k.$('#go'), async () => {
            if (run) return;
            k.sfx('snap'); const cap = k.$('#go .cap'); k.tween(180, v => cap.setAttribute('transform', `translate(0 ${6 * Math.sin(v * Math.PI)})`));
            if (s.ran) return arm();
            run = true; const r = sim(s.f);
            for (let i = 0; i < 4; i++) {
                const o = r.out[i], stop = rest(r.out, i); let p = [90 + i * 24, 52];
                const pts = [[X, 74], ...o.way.map(j => [nd[j][0], nd[j][1] - 13]), stop];
                for (let q = 0; q < pts.length; q++) {
                    const a = p, b = pts[q], ms = q === 0 ? 130 : q === 4 ? 260 : 210;
                    await k.tween(ms, u => put(i, lerp(a[0], b[0], u), lerp(a[1], b[1], u * u) - (q > 0 && q < 5 ? Math.sin(u * Math.PI) * 5 : 0)), t => t);
                    if (q > 0 && q < 4) { const j = o.way[q - 1]; cur[j] ^= 1; turn(j); tone(500 + q * 160, .06, 'triangle', .07); }
                    p = b;
                }
                k.sfx('drop');
            }
            run = false; s.ran = true; k.save(true); label();
        });
        return {
            read: () => { const r = sim(s.f); return s.ran && r.f.join() === plan.join() ? r.out.map(o => bins[o.bin]).join('') : ''; },
            wrong: () => k.shake(k.$('#go'), 8),
            right: async () => { k.$('#stamp').style.transition = 'opacity .3s'; k.$('#stamp').setAttribute('opacity', 1); range(4, i => k.burst(bx(i), 380, col[i], 10, 80)); await k.tween(900, (_, u) => balls.forEach((b, i) => { const [x, y] = s.ran ? rest(sim(s.f).out, i) : [90 + i * 24, 52]; put(i, x, y - Math.abs(Math.sin(u * 9 + i)) * 18 * (1 - u)); }), t => t); }
        };
    },

    /* ─── Sous les dalles ─── */
    dalles(k) {
        const s = k.s, SZ = k.level.size, FL = k.level.floor, Z = 80, X0 = 40, Y0 = 58, R = seeded(18);
        k.bg(`<rect width="400" height="440" fill="#d6cdb4"/>${speck(.6)}<g fill="none" stroke="#b3a888" stroke-width="3" opacity=".8">${range(12, i => `<path d="M-10 ${20 + i * 40}q60-16 120 0t120 0 120 0 80 0"/>`).join('')}</g><g filter="url(#sh)"><path d="M0 0h70q10 34-24 44T0 40z" fill="#4c6b45"/><path d="M400 440h-84q-4-36 30-42t54 6z" fill="#4c6b45"/></g><g fill="#6f9460">${range(16, i => `<circle cx="${i < 8 ? R() * 60 : 330 + R() * 70}" cy="${i < 8 ? R() * 38 : 408 + R() * 32}" r="${3 + R() * 6}"/>`).join('')}</g>${VIG}
            <g filter="url(#sh)"><rect x="24" y="42" width="352" height="352" rx="10" fill="#6f6a61"/></g><rect x="24" y="42" width="352" height="352" rx="10" fill="none" stroke="#98928680" stroke-width="3"/><rect x="${X0 - 4}" y="${Y0 - 4}" width="328" height="328" rx="4" fill="#120d0a"/>`);
        const AR = { R: 0, D: 90, L: 180, U: -90 };
        k.add(`<g>${FL.map((c, i) => {
            const x = X0 + (i % 4 + .5) * Z, y = Y0 + ((i / 4 | 0) + .5) * Z, st = c[0] === '*', end = c[1] === 'E', n = +c[2], a = AR[c[1]];
            const arrow = end ? `<circle r="35" fill="none" stroke="#ffb36b" stroke-width="2.500"/><circle r="30" fill="none" stroke="#ffb36b" stroke-width="1.500"/>` : `<g transform="rotate(${a})"><path d="M26-9L37 0 26 9" fill="none" stroke="#ffb36b" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></g><g fill="#ffb36b">${range(n, j => { const [px, py] = polar(0, 0, 31, a); const o = (j - (n - 1) / 2) * 9; const v = c[1] === 'L' || c[1] === 'R'; return `<circle cx="${v ? px * .1 + o : -30}" cy="${v ? 32 : o}" r="3.200"/>`; }).join('')}</g>`;
            return `<g transform="translate(${x} ${y})"><rect x="-38" y="-38" width="76" height="76" rx="4" fill="#2a1d15" stroke="#4a3423"/><rect x="-38" y="-38" width="76" height="9" fill="#0005"/>${st ? `<path d="${starPath(0, -2, 19, .45)}" fill="#ffb36b" filter="url(#glow)"/>` : digit(+c[0], 0, -2, 36, 'stroke="#ffd9ae" stroke-width="13"')}${arrow}</g>`;
        }).join('')}</g><g id="sl" ></g>`);
        const deco = [
            '<path d="M-52 10q26-30 52 0t52 0M-52-8q26-30 52 0t52 0"/>', '<path d="M0 56V-56M0-30q18-2 22-20M0-8q-20-2-24-20M0 16q20-2 24-20M0 40q-20-2-24-20"/>', '<circle r="16"/><circle r="26"/><path d="M0-58v24M0 34v24M-22 40h44M-22-40h44"/>', '<path d="M-18-50q36 20 0 50t0 50M6-50q36 20 0 50t0 50"/>',
            '<circle r="17"/><path d="M0-17q17 17 0 34M0-17q-17 17 0 34M-17 0h34"/>', '<path d="M-18 18V-18H18V18H-9V-9H9V9"/>', '<path d="M-54 0L-34-16-14 0 6-16 26 0 46-16M-46 14L-26-2-6 14 14-2 34 14 54-2"/>', '<path d="M-56 12q10-26 28-6t26-6 26 6 30-8"/><circle cx="-40" cy="-14" r="5"/><circle cx="38" cy="-14" r="5"/>'];
        const tone1 = ['#8d978f', '#9aa19a', '#858f8b', '#929b90', '#a1a79c', '#8a948c', '#969f97', '#8b9690'];
        const sl = k.$('#sl'), pos = s.p.map(p => [p[1] * Z, p[0] * Z]);
        const nodes = SZ.map(([h, w], i) => k.add(`<g><rect x="2" y="2" width="${w * Z - 4}" height="${h * Z - 4}" rx="9" fill="#3c423e"/><rect x="2" y="1" width="${w * Z - 4}" height="${h * Z - 10}" rx="9" fill="${tone1[i]}"/><path d="M11 5h${w * Z - 22}M6 ${h * Z - 20}V11" stroke="#fff" stroke-opacity=".38" stroke-width="2.500" stroke-linecap="round" fill="none"/><g fill="#0002">${range(w * h * 9, () => `<circle cx="${(8 + R() * (w * Z - 16)).toFixed(0)}" cy="${(8 + R() * (h * Z - 24)).toFixed(0)}" r="${(.8 + R() * 1.6).toFixed(1)}"/>`).join('')}</g><g transform="translate(${w * Z / 2} ${h * Z / 2 - 4})" fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="#fff" stroke-opacity=".35" stroke-width="4" transform="translate(1 1.500)">${deco[i]}</g><g stroke="#4c5650" stroke-width="4">${deco[i]}</g></g></g>`, sl));
        const put = i => nodes[i].setAttribute('transform', `translate(${(X0 + pos[i][0]).toFixed(1)} ${(Y0 + pos[i][1]).toFixed(1)})`);
        nodes.forEach((_, i) => put(i));
        const occ = () => { const g = Array(16).fill(-1); s.p.forEach(([r, c], i) => { for (let a = 0; a < SZ[i][0]; a++) for (let b = 0; b < SZ[i][1]; b++) g[(r + a) * 4 + c + b] = i; }); return g; };
        const room = (i, dr, dc) => { const g = occ(), [r, c] = s.p[i], [h, w] = SZ[i]; let n = 0; for (; ;) { for (let a = 0; a < h; a++) for (let b = 0; b < w; b++) { const y = r + a + dr * (n + 1), x = c + b + dc * (n + 1); if (y < 0 || x < 0 || y > 3 || x > 3 || (g[y * 4 + x] !== -1 && g[y * 4 + x] !== i)) return n; } n++; } };
        nodes.forEach((n, i) => {
            let ax, o, lim, org, moved;
            k.drag(n, {
                start: () => { ax = null; o = [...pos[i]]; org = { x: 0, y: 0 }; moved = false; },
                move: (p, d) => {
                    const dx = d.x - org.x, dy = d.y - org.y;
                    if (ax === null) { if (Math.hypot(dx, dy) < 6) return; ax = Math.abs(dx) > Math.abs(dy) ? 0 : 1; lim = ax ? [room(i, -1, 0), room(i, 1, 0)] : [room(i, 0, -1), room(i, 0, 1)]; if (!lim[0] && !lim[1]) { ax = null; org = { ...d }; if (!moved) { moved = true; k.sfx('tick'); } return; } k.sfx('slide'); }
                    pos[i][ax] = o[ax] + clamp(ax ? dy : dx, -lim[0] * Z, lim[1] * Z); put(i);
                    // arrivé pile sur une case : on peut repartir dans l'autre direction sans relâcher
                    const v = pos[i][ax] / Z, q = Math.round(v);
                    if (q * Z !== o[ax] && Math.abs(v - q) < .12 && Math.abs(ax ? dx : dy) > 22) { pos[i][ax] = q * Z; s.p[i][ax ? 0 : 1] = q; put(i); o = [...pos[i]]; org = { ...d }; ax = null; k.sfx('drop'); }
                },
                end: () => {
                    if (ax === null) return;
                    const a = ax, f = pos[i][a], q = Math.round(f / Z); s.p[i][a ? 0 : 1] = q;
                    k.tween(130, v => { pos[i][a] = lerp(f, q * Z, v); put(i); }).then(() => k.sfx('drop'));
                }
            });
        });
        const open = () => occ().map((v, i) => v < 0 ? i : -1).filter(i => i >= 0);
        return {
            read: () => { let i = FL.findIndex(c => c[0] === '*'), out = ''; const st = { R: 1, L: -1, U: -4, D: 4 }; for (let n = 0; n < 9; n++) { if (FL[i][0] !== '*') out += FL[i][0]; if (FL[i][1] === 'E') return out; i += st[FL[i][1]] * +FL[i][2]; } return ''; },
            open, wrong: () => Promise.all(nodes.map((n, i) => k.shake(n, i % 2 ? 4 : -4, 480))),
            right: async () => { k.sfx('slide'); await k.tween(750, v => nodes.forEach((n, i) => { n.setAttribute('transform', `translate(${X0 + pos[i][0]} ${Y0 + pos[i][1]})`); n.setAttribute('opacity', 1 - v * .82); })); k.burst(200, 218, '#ffb36b', 24, 160); await k.wait(400); }
        };
    },

    /* ─── Le soleil plié ─── */
    pliage(k) {
        const s = k.s, NUM = k.level.num, Z = 62, C = [200, 184];
        k.bg(`<rect width="400" height="440" fill="#b58a5a"/>${range(9, i => `<rect x="${i * 50}" width="50" height="440" fill="${i % 2 ? '#bd9262' : '#b08453'}"/><path d="M${i * 50} 0V440" stroke="#8a6238" stroke-width="2"/>`).join('')}<rect width="400" height="440" filter="url(#grainV)" opacity=".3"/>${VIG}<rect y="372" width="400" height="68" fill="#0004"/>`);
        // dos de la feuille, vu après un pli gauche-droite ; un pli haut-bas le montre tourné de 180°
        const cor = { br: [1, 1], bl: [-1, 1], tl: [-1, -1], tr: [1, -1] }, ART = { 5: 'br', 4: 'bl', 14: 'bl', 15: 'br', 9: 'mtr', 8: 'mtl', 2: 'mbr', 3: 'mbl', 12: 'mbl', 7: 'mtr' };
        const back = id => {
            const a = ART[id]; let o = `<rect x="-31" y="-31" width="62" height="62" fill="#27408b"/><g fill="none" stroke="#4f6cc4" stroke-width="1.600">${range(9, i => { const x = (i % 3 - 1) * 20.6, y = ((i / 3 | 0) - 1) * 20.6 + 9; return `<path d="M${x - 10} ${y}a10 10 0 0 1 20 0M${x - 5.5} ${y}a5.500 5.500 0 0 1 11 0"/>`; }).join('')}</g>`;
            if (a) {
                const moon = a[0] === 'm', [cx, cy] = cor[moon ? a.slice(1) : a].map(v => v * 31), b = cx > 0 ? 180 : 0, dir = cx > 0 ? (cy > 0 ? 180 : 90) : (cy > 0 ? 270 : 0);
                o += `<svg x="-31" y="-31" width="62" height="62" viewBox="-31 -31 62 62">` + (moon ? `<circle cx="${cx}" cy="${cy}" r="40" fill="#dfe6f5"/><circle cx="${cx}" cy="${cy}" r="27" fill="#b9c5e2"/>` : `<g fill="#ffb27a">${range(4, i => { const w = dir + 11.25 + i * 22.5, p = polar(cx, cy, 58, w), q = polar(cx, cy, 36, w - 9), r = polar(cx, cy, 36, w + 9); return `<path d="M${p}L${q}L${r}z"/>`; }).join('')}</g><circle cx="${cx}" cy="${cy}" r="39" fill="#ff5b3d"/><circle cx="${cx}" cy="${cy}" r="28" fill="none" stroke="#ffd9a8" stroke-width="3"/>`) + '</svg>';
                if (id === 15) o += '<circle r="11" fill="#fff" stroke="#27408b" stroke-width="3" cx="-6" cy="-6"/>';
            }
            return o;
        };
        const front = id => `<rect x="-31" y="-31" width="62" height="62" fill="${(id + (id >> 2)) % 2 ? '#fbf3e0' : '#f6ead0'}"/><path d="M-31-31h62v62h-62z" fill="none" stroke="#d9c7a0"/>${digit(NUM[id], 0, 0, 30, 'stroke="#33406e" stroke-width="13"')}${NUM[id] === 6 || NUM[id] === 9 ? '<path d="M-7 21h14" stroke="#33406e" stroke-width="2.500"/>' : ''}`;
        const ink = '<circle r="24" fill="none" stroke="#d42b2b" stroke-width="5" opacity=".88"/>';
        const init = () => range(16, id => ({ id, x: id % 4, y: id / 4 | 0, z: 0, fx: 0, fy: 0 }));
        const box = a => ({ x0: Math.min(...a.map(q => q.x)), x1: Math.max(...a.map(q => q.x)), y0: Math.min(...a.map(q => q.y)), y1: Math.max(...a.map(q => q.y)) });
        const part = (a, sd, n) => { const b = box(a); return q => sd === 'L' ? q.x < b.x0 + n : sd === 'R' ? q.x > b.x1 - n : sd === 'T' ? q.y < b.y0 + n : q.y > b.y1 - n; };
        const axis = (a, sd, n) => { const b = box(a); return sd === 'L' ? b.x0 + n - .5 : sd === 'R' ? b.x1 - n + .5 : sd === 'T' ? b.y0 + n - .5 : b.y1 - n + .5; };
        const fold = (a, sd, n) => {
            const mv = part(a, sd, n), ln = axis(a, sd, n), top = Math.max(...a.map(q => q.z)), zm = Math.max(...a.filter(mv).map(q => q.z)), v = sd === 'L' || sd === 'R';
            return a.map(q => mv(q) ? { ...q, ...(v ? { x: 2 * ln - q.x, fx: q.fx ^ 1 } : { y: 2 * ln - q.y, fy: q.fy ^ 1 }), z: top + 1 + zm - q.z } : q);
        };
        const state = f => f.reduce((a, [sd, n]) => fold(a, sd, n), init());
        k.add(`<g id="wrap"><g id="sheet" filter="url(#sh)"></g><g id="over"></g></g><g id="hd"></g>
            <g id="un"><rect x="14" y="380" width="104" height="50" rx="14" fill="#27408b"/>${txt(66, 411, 'Déplier', 16, '#fff', 'font-weight="700"')}</g><g id="bk"><rect x="282" y="380" width="104" height="50" rx="14" fill="#27408b"/><text id="bt" x="334" y="411" font-size="16" text-anchor="middle" fill="#fff" font-weight="700">Voir le dos</text></g>
            <g id="st"><circle r="32" cy="-10" fill="#0000"/><ellipse cy="14" rx="26" ry="10" fill="#0005"/><path d="M-24 2h48v8a24 9 0 0 1-48 0z" fill="#8d1f18"/><ellipse cy="2" rx="24" ry="9" fill="#c23a2c"/><path d="M-9 0q3-14-3-24h24q-6 10-3 24z" fill="#5b3417"/><ellipse cy="-26" rx="15" ry="12" fill="#7a4a24"/><ellipse cx="-4" cy="-31" rx="5" ry="3" fill="#fff5"/></g>`);
        const sheet = k.$('#sheet'), hd = k.$('#hd'), st = k.$('#st'), dock = [200, 408];
        let cells = state(s.folds), flip = false, busy = false, org = null;
        const place = q => `translate(${((q.x - 1.5) * Z).toFixed(2)} ${((q.y - 1.5) * Z).toFixed(2)})`;
        const draw1 = q => { const b = q.fx ^ q.fy; return `<g transform="${place(q)}"><g transform="rotate(${q.fy ? 180 : 0})">${b ? back(q.id) : front(q.id)}</g>${s.ink?.includes(q.id) ? ink : ''}</g>`; };
        const view = a => { if (!flip) return a; const b = box(a); return a.map(q => ({ ...q, x: b.x0 + b.x1 - q.x, fx: q.fx ^ 1, z: -q.z })); };
        const ctr = a => { const b = box(a); return [C[0] - ((b.x0 + b.x1) / 2 - 1.5) * Z, C[1] - ((b.y0 + b.y1) / 2 - 1.5) * Z]; };
        const move = o => { org = o; k.$('#wrap').setAttribute('transform', `translate(${o})`); };
        const top = a => { const m = new Map(); for (const q of a) { const key = q.x + ',' + q.y, p = m.get(key); if (!p || q.z > p.z) m.set(key, q); } return [...m.values()]; };
        const sun = () => { const b = box(cells), t = top(cells); return b.x1 - b.x0 === 1 && b.y1 - b.y0 === 1 && [[5, 0, 0], [4, 1, 0], [14, 0, 1], [15, 1, 1]].every(([id, x, y]) => t.some(q => q.id === id && q.x === b.x0 + x && q.y === b.y0 + y && q.fy === y)); };
        const render = () => { sheet.innerHTML = top(view(cells)).map(draw1).join(''); k.$('#over').innerHTML = ''; };
        const handles = () => {
            const b = box(cells), w = b.x1 - b.x0 + 1, h = b.y1 - b.y0 + 1, hw = w * Z / 2, hh = h * Z / 2; hd.innerHTML = '';
            k.$('#un').setAttribute('opacity', s.folds.length ? 1 : .4); k.$('#bt').textContent = flip ? 'Voir la face' : 'Voir le dos';
            if (flip || busy) return;
            for (const [sd, x, y, r, n] of [['L', -hw - 15, 0, 0, w], ['R', hw + 15, 0, 180, w], ['T', 0, -hh - 15, 90, h], ['B', 0, hh + 15, -90, h]]) if (n > 2) handle(sd, C[0] + x, C[1] + y, r, n);
        };
        const handle = (sd, x, y, r, W) => {
            const g = k.add(`<g transform="translate(${x} ${y})"><circle r="27" fill="#0000"/><circle r="15" fill="#fff" stroke="#27408b" stroke-width="3"/><path d="M-4-6L4 0-4 6" transform="rotate(${r})" fill="none" stroke="#27408b" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round"/></g>`, hd), v = sd === 'L' || sd === 'R', sg = sd === 'L' || sd === 'T' ? 1 : -1, max = Math.min(W / 2 | 0, W - 2);
            let n = 0;
            k.drag(g, {
                start: () => { n = 0; k.sfx('pick'); },
                move: (p, d) => {
                    const e = clamp((v ? d.x : d.y) * sg, 0, 2 * max * Z), m = e < 26 ? 0 : clamp(Math.round((e + Z * .5) / (2 * Z)), 1, max);
                    g.setAttribute('transform', `translate(${x + (v ? e * sg : 0)} ${y + (v ? 0 : e * sg)})`);
                    if (m === n) return; n = m; k.sfx('tick');
                    const b = box(cells), ln = n && axis(cells, sd, n), P = q => (q - 1.5) * Z;
                    k.$('#over').innerHTML = n ? (v ? `<rect x="${Math.min(P(ln), P(sd === 'L' ? b.x0 - .5 : b.x1 + .5))}" y="${P(b.y0 - .5)}" width="${n * Z}" height="${P(b.y1 + .5) - P(b.y0 - .5)}" fill="#ff5b3d" opacity=".25"/><path d="M${P(ln)} ${P(b.y0 - .5) - 8}V${P(b.y1 + .5) + 8}" stroke="#ff5b3d" stroke-width="3" stroke-dasharray="7 6"/>` : `<rect y="${Math.min(P(ln), P(sd === 'T' ? b.y0 - .5 : b.y1 + .5))}" x="${P(b.x0 - .5)}" height="${n * Z}" width="${P(b.x1 + .5) - P(b.x0 - .5)}" fill="#ff5b3d" opacity=".25"/><path d="M${P(b.x0 - .5) - 8} ${P(ln)}H${P(b.x1 + .5) + 8}" stroke="#ff5b3d" stroke-width="3" stroke-dasharray="7 6"/>`) : '';
                },
                end: () => { k.$('#over').innerHTML = ''; if (n) doFold(sd, n); else handles(); }
            });
        };
        const anim = async (from, to, sd, n, rev) => {
            // le volet mobile se rétrécit jusqu'à la tranche puis s'ouvre de l'autre côté, face retournée
            busy = true; handles(); k.$('#over').innerHTML = '';
            const a = rev ? to : from, mv = part(a, sd, n), ids = new Set(a.filter(mv).map(q => q.id)), ln = (axis(a, sd, n) - 1.5) * Z, v = sd === 'L' || sd === 'R', o0 = ctr(from), o1 = ctr(to);
            const fr = c => `<g>${top(c.filter(q => !ids.has(q.id))).map(draw1).join('')}</g><g class="mv">${top(c.filter(q => ids.has(q.id))).map(draw1).join('')}</g>`;
            let half = -1; noise(.16, .08, 2200, .8);
            await k.tween(360, (_, u) => { const hf = u < .5 ? 0 : 1; if (hf !== half) { half = hf; sheet.innerHTML = fr(hf ? to : from); } const q = Math.max(.02, Math.abs(1 - 2 * u)); sheet.querySelector('.mv').setAttribute('transform', v ? `translate(${ln * (1 - q)} 0) scale(${q} 1)` : `translate(0 ${ln * (1 - q)}) scale(1 ${q})`); move([lerp(o0[0], o1[0], u), lerp(o0[1], o1[1], u)]); }, t => t);
            busy = false; cells = to; render(); move(ctr(cells)); handles();
        };
        const doFold = (sd, n) => { const from = cells, to = fold(cells, sd, n); s.folds.push([sd, n]); k.save(true); return anim(from, to, sd, n); };
        k.tap(k.$('#un'), () => { if (busy || !s.folds.length) return; if (flip) { flip = false; render(); } const [sd, n] = s.folds.pop(); k.save(true); anim(cells, state(s.folds), sd, n, true); });
        k.tap(k.$('#bk'), async () => { if (busy) return; busy = true; hd.innerHTML = ''; k.sfx('slide'); const o = org; let sw = false; await k.tween(320, (_, u) => { if (u >= .5 && !sw) { sw = true; flip = !flip; render(); } const q = Math.max(.02, Math.abs(1 - 2 * u)); k.$('#wrap').setAttribute('transform', `translate(${C[0]} 0) scale(${q} 1) translate(${-C[0]} 0) translate(${o})`); }, t => t); busy = false; move(o); handles(); });
        const sp = p => st.setAttribute('transform', `translate(${p})`); let o, sc = dock;
        k.drag(st, {
            when: () => !busy, start: () => { o = [...sc]; k.sfx('pick'); }, move: (p, d) => { sc = [clamp(o[0] + d.x, 20, 380), clamp(o[1] + d.y, 20, 420)]; sp(sc); },
            end: () => {
                const gx = Math.round((sc[0] - org[0]) / Z + 1.5), gy = Math.round((sc[1] - org[1]) / Z + 1.5), hits = cells.filter(q => q.x === gx && q.y === gy), at = sc; sc = dock;
                const home = () => k.tween(240, v => sp([lerp(at[0], dock[0], v), lerp(at[1], dock[1], v)]));
                if (!hits.length) return home();
                if (flip) { k.say('Tamponne côté face.'); return home(); }
                s.ink = hits.map(q => q.id).sort((x, y) => x - y); noise(.08, .2, 500, .8); tone(120, .12, 'sine', .16, 70);
                render();
                k.wait(180).then(home);
            }
        });
        render(); move(ctr(cells)); sp(dock); handles();
        return {
            read: () => s.ink?.length === 4 ? s.ink.map(i => NUM[i]).join('') : '', sun,
            wrong: async () => { const w = k.$('#wrap'), b = `translate(${org})`; await k.tween(460, (_, u) => w.setAttribute('transform', `${b} rotate(${Math.sin(u * 26) * 3 * (1 - u)}) skewX(${Math.sin(u * 20) * 5 * (1 - u)})`), t => t); move(org); },
            right: async () => { const g = k.add(`<g transform="translate(200 184)"><path d="${starPath(0, 0, 170, .7, 16)}" fill="#ffb27a" opacity="0"/><circle r="0" fill="#ff5b3d"/></g>`); await k.tween(900, v => { g.children[0].setAttribute('opacity', v * .8); g.children[0].setAttribute('transform', `rotate(${v * 60}) scale(${v})`); g.children[1].setAttribute('r', 100 * v); }); }
        };
    },

    /* ─── Le grand coffre ─── */
    coffre(k) {
        const s = k.s, C = [200, 192], POS = [45, 135, 225, 315];
        const SY = {
            lune: '<path d="M4-11a11 11 0 1 0 6 17A9.500 9.500 0 0 1 4-11z"/>', etoile: `<path d="${starPath(0, 0, 12, .45)}"/>`,
            soleil: `<circle r="6"/><path d="${starPath(0, 0, 13, .72, 8)}" fill-opacity=".55"/>`, losange: '<path d="M0-13L9 0 0 13-9 0z"/>'
        };
        // d = chiffre visible à chacun des quatre tours ; pt = tour où le hublot dit vrai
        const PH = [{ n: 'lune', pt: 3, d: '6231', at: [107, 99] }, { n: 'etoile', pt: 1, d: '5809', at: [293, 99] }, { n: 'soleil', pt: 4, d: '1468', at: [107, 285] }, { n: 'losange', pt: 2, d: '9047', at: [293, 285] }], ORDER = ['losange', 'lune', 'etoile', 'soleil'];
        k.bg(`<rect width="400" height="440" fill="#39434d"/><g stroke="#2a323a" stroke-width="3">${range(5, i => `<path d="M0 ${i * 100 - 10}H400"/>`).join('')}</g><g fill="#56626d">${range(20, i => `<circle cx="${(i % 5) * 95 + 10}" cy="${(i / 5 | 0) * 100 + 8}" r="4"/>`).join('')}</g>${VIG}<g filter="url(#sh)"><circle cx="200" cy="192" r="188" fill="#1c2227"/></g><circle cx="200" cy="192" r="184" fill="none" stroke="url(#steelD)" stroke-width="10"/><circle cx="200" cy="192" r="176" fill="#fff3c0"/><g fill="#ffd45e">${range(18, i => `<path d="M200 192L${polar(200, 192, 176, i * 20)}A176 176 0 0 1 ${polar(200, 192, 176, i * 20 + 10)}z"/>`).join('')}</g><path d="${starPath(200, 196, 92, .5)}" fill="#fff" stroke="#e8902a" stroke-width="7" stroke-linejoin="round"/>`);
        k.add(`<defs>${PH.map((p, i) => `<clipPath id="hp${i}"><circle r="31"/></clipPath>`).join('')}<clipPath id="hu"><rect x="-40" y="-40" width="80" height="40"/></clipPath><clipPath id="hl"><rect x="-40" y="0" width="80" height="40"/></clipPath></defs>
            <g id="door"><circle cx="200" cy="192" r="177" fill="url(#steel)"/><circle cx="200" cy="192" r="168" fill="#78848f"/><circle cx="200" cy="192" r="168" fill="url(#gloss)" opacity=".5"/><g fill="none" stroke="#fff" stroke-opacity=".12">${range(9, i => `<circle cx="200" cy="192" r="${100 + i * 8}"/>`).join('')}</g><g fill="url(#steel)" stroke="#4a5560">${range(12, i => { const [x, y] = polar(...C, 172.500, i * 30 + 15); return `<circle cx="${x}" cy="${y}" r="5"/>`; }).join('')}</g>
            <g id="laps">${range(4, i => `<circle cx="${167 + i * 22}" cy="40" r="8" fill="#1c2227" stroke="#dfe6ec" stroke-width="2"/>`).join('')}${txt(200, 65, 'TOURS', 10, '#1c2227', 'font-weight="700" letter-spacing="1.500"')}</g>
            ${PH.map((p, i) => `<g transform="translate(${p.at})"><circle r="42" fill="url(#brass)"/><circle r="42" fill="none" stroke="#6b4a14" stroke-width="1.500"/><circle r="33" fill="#0c1013"/><g clip-path="url(#hp${i})"><circle r="33" fill="#fff0b8" opacity=".85"/><g class="sc"></g></g><path d="M-24-14a28 28 0 0 1 16-14" stroke="#fff" stroke-opacity=".6" stroke-width="4" stroke-linecap="round" fill="none"/><g fill="#1c2227">${range(p.pt, j => { const a = (p.at[1] < 192 ? 90 : -90) + (j - (p.pt - 1) / 2) * 15, [x, y] = polar(0, 0, 37.500, a + (p.at[0] < 200 ? (p.at[1] < 192 ? 135 : -135) : (p.at[1] < 192 ? -135 : 135))); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.400"/>`; }).join('')}</g><g transform="translate(${p.at[0] < 200 ? -36 : 36} ${p.at[1] < 192 ? 40 : -40})"><circle r="16" fill="#1c2227" stroke="url(#brass)" stroke-width="2.500"/><g fill="#ffd98a" transform="scale(.85)">${SY[p.n]}</g></g></g>`).join('')}
            <g id="whl"><circle cx="200" cy="192" r="94" fill="#0000"/><circle cx="200" cy="192" r="84" fill="#1c2227"/><circle cx="200" cy="192" r="84" fill="none" stroke="url(#brass)" stroke-width="4"/><g id="rot"><g stroke="#8f9aa4" stroke-width="1.500">${range(36, i => { const [a, b] = polar(0, 0, 81, i * 10), [c, d] = polar(0, 0, i % 9 ? 77 : 73, i * 10); return `<path d="M${a} ${b}L${c} ${d}"/>`; }).join('')}</g>${PH.map((p, i) => { const [x, y] = polar(0, 0, 64, -90 - POS[i]); return `<g transform="translate(${x} ${y}) rotate(${-POS[i]})" fill="#ffd98a">${SY[p.n]}</g>`; }).join('')}
                ${range(4, i => `<g transform="rotate(${i * 90})"><path d="M-6 0L-4-46h8L6 0z" fill="url(#steel)"/><circle cy="-44" r="8" fill="url(#brass)"/></g>`).join('')}<circle r="21" fill="url(#steel)"/><circle r="12" fill="url(#steelD)"/><path d="M-5-5l10 10M5-5L-5 5" stroke="#dfe6ec" stroke-width="2"/></g></g><path d="M200 116l-10-19h20z" fill="#ff4b3a" stroke="#fff" stroke-width="2" stroke-linejoin="round"/></g>
            <g transform="translate(200 407)"><g filter="url(#shS)"><rect x="-112" y="-24" width="224" height="48" rx="8" fill="url(#brass)"/></g><rect x="-106" y="-18" width="212" height="36" rx="5" fill="none" stroke="#6b4a14"/><g fill="#3a2508">${ORDER.map((n, i) => `<g transform="translate(${-78 + i * 52} 0)">${SY[n]}</g>${i < 3 ? `<path d="M${-57 + i * 52}-5l6 5-6 5" fill="none" stroke="#3a2508" stroke-width="2.500"/>` : ''}`).join('')}</g></g>`);
        const sc = k.$$('.sc'), laps = k.$$('#laps circle'), rot = k.$('#rot');
        const dg = (n, x, y, h, a = '') => digit(+n, x, y, h, `stroke="#2a1606" stroke-width="15" ${a}`);
        const scene = [
            // rouleau de chiffres
            (v, d) => { const i = Math.floor(v), f = v - i, seq = q => mod(q, 1) === 0 ? d[clamp(q, 0, 3)] : '4708'[mod(Math.floor(q * 4), 4)]; let o = ''; for (let j = -1; j <= 2; j++) { const q = Math.floor(f * 4) + j, g = (f * 4 - Math.floor(f * 4)); o += dg(seq(i + q / 4), 0, (j - g) * 46, 36) + `<path d="M-40 ${(j - g) * 46 + 23}h80" stroke="#8a6a30" stroke-width="1.500"/>`; } return o; },
            // moitiés haute et basse qui coulissent en sens contraire
            (v, d) => { const i = Math.round(v), f = v - i, n = d[clamp(i, 0, 3)], x = f * 150, e = '3726'; return `<g clip-path="url(#hu)">${dg(n, x, 0, 42)}${dg(e[mod(i, 4)], x + 48, 0, 42)}${dg(e[mod(i + 1, 4)], x - 48, 0, 42)}</g><g clip-path="url(#hl)">${dg(n, -x, 0, 42)}${dg(e[mod(i + 2, 4)], -x + 48, 0, 42)}${dg(e[mod(i + 3, 4)], -x - 48, 0, 42)}</g><path d="M-40 0h80" stroke="#8a6a30"/>`; },
            // sept segments brouillés entre deux repères
            (v, d) => { const i = Math.round(v), f = Math.abs(v - i), q = Math.floor(v * 24); const g = f < .024 ? SEGS[+d[clamp(i, 0, 3)]] : [...'abcdefg'].filter((_, j) => (q * 37 + j * j * 11 + j * 5) % 7 < 3 + (q & 1)).join(''); return seg7(g, -14, -24, 28, 48, '#c22a10', '#c22a1022'); },
            // pièce qui tourne sur elle-même
            (v, d) => { const i = Math.round(v), f = v - i, t = Math.cos(f * Math.PI * 6), turn = Math.round(f * 6), n = turn === 0 ? d[clamp(i, 0, 3)] : '1625830'[mod(turn + i * 2, 7)]; return `<g transform="scale(${(Math.abs(t) < .05 ? .05 : Math.abs(t)).toFixed(3)} 1)"><circle r="27" fill="url(#copper)" stroke="#6e341a" stroke-width="2"/>${dg(n, 0, 0, 34)}</g>`; }
        ];
        let a = s.a, tk = 0;
        const near = q => { const i = PH.findIndex((_, j) => Math.abs(mod(q - POS[j] + 180, 360) - 180) < 9); return i; };
        const draw = () => {
            rot.setAttribute('transform', `translate(${C}) rotate(${a.toFixed(2)})`);
            const lap = clamp(Math.floor(a / 360), 0, 3);
            laps.forEach((c, i) => c.setAttribute('fill', i <= lap ? '#ff6b4a' : '#1c2227'));
            PH.forEach((p, i) => { sc[i].innerHTML = scene[i]((a - POS[i]) / 360, p.d); });
        };
        let last;
        const ang = p => Math.atan2(p.y - C[1], p.x - C[0]) / RAD;
        k.drag(k.$('#whl'), {
            start: p => { last = ang(p); },
            move: p => { const q = ang(p), d = mod(q - last + 180, 360) - 180; last = q; a = clamp(a + d, 0, 1439); s.a = Math.round(a); const g = Math.round(a / 10); if (g !== tk) { tk = g; k.sfx('tick'); } draw(); }
        });
        draw();
        return {
            read: () => ORDER.map(n => { const p = PH.find(q => q.n === n); return p.d[p.pt - 1]; }).join(''),
            lit: () => { const i = near(a); return i < 0 ? null : { n: PH[i].n, lap: Math.floor(a / 360) + 1, d: PH[i].d[Math.floor(a / 360)], true: PH[i].pt === Math.floor(a / 360) + 1 }; },
            wrong: async () => { const f = a; laps.forEach(c => c.setAttribute('fill', '#ff2020')); await k.tween(560, (_, u) => rot.setAttribute('transform', `translate(${C}) rotate(${f - 16 * Math.sin(u * Math.PI) * Math.cos(u * 10)})`), t => t); draw(); },
            right: async () => {
                const f = a, door = k.$('#door'); laps.forEach(c => c.setAttribute('fill', '#59ff8c'));
                await k.tween(700, v => rot.setAttribute('transform', `translate(${C}) rotate(${f + 540 * v})`)); k.sfx('open');
                await k.tween(900, v => door.setAttribute('transform', `translate(${24 * (1 - (1 - .86 * v)) } 0) scale(${1 - .86 * v} 1)`), t => t * t * (3 - 2 * t));
                k.burst(210, 192, '#fff', 30, 180); await k.wait(700);
            }
        };
    }
};
