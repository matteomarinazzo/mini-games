(V => {
    const m = Math, cs = m.cos, sn = m.sin, TAU = m.PI * 2, H = m.PI / 2, LM = 28, rnd = m.random, N = 128, F = n => new Float32Array(n), cl = (v, a, b) => v < a ? a : v > b ? b : v;
    const out = { a: 0, b: false }, nc = new Uint8Array(N), nl = new Int16Array(N * 10), gm = new Uint8Array(N), pn = new Uint8Array(N), sty = new Int8Array(N).fill(-1), gp = new Int16Array(N), th = new Int16Array(N).fill(-1);
    const gx = F(N), gy = F(N), ga = F(N), td = F(N).fill(1e9), bu = F(N), bk = F(N), sg = F(N), sd = F(N).fill(1), ct = F(N), cc = F(N), rc = F(N), IQ = F(N), DF = F(N), AG = F(N), GR = F(N), BW = F(N), RT = F(N), MS = F(N), so = F(N), OF = [0, .3, -.3, .65, -.65, 1.05, -1.05, 1.6, -1.6];
    const T = [.26, .2, .12, .12, .2, .1], IB = [.88, .82, .7, .65, .72, .6], AB = [.95, .9, .65, .2, .5, .05], GB = [.35, .3, .4, .85, .6, .5], BB = [.6, .55, .45, .3, .45, .7], FR = [200, 200, 300, 420, 380, 650], RG = [1300, 1200, 800, 0, 600, 0], CR = [600, 800, 0, 0, 500, 0], PF = [.3, .3, .45, .6, 1.2, .6], TP = [.3, .3, .45, .6, .6, .6];
    const hp = { f: -9, n: 0, c: 0, x: F(6), y: F(6), v: F(6), sc: null, us: null }, qa = [-1, -1, -1];
    const nr = a => m.atan2(sn(a), cs(a));
    const orb = (x, y, cx, cy, r, s, z) => { const u = x - cx, v = y - cy, d = m.hypot(u, v) || 1; return m.atan2(v, u) + s * (1 + cl((d - r) / (z || r), -.6, 1)) * H };
    const sc = (u, v, r) => { const e = m.hypot(u, v); return e > r ? r / e : 1 };
    const assign = (i, w) => {
        const c = [0, 0, 0, 0, 0, 0]; let t = 0, q = 0, bs = -1e9; for (let k = 1; k < w.NS; k++) if (k !== i && w.Al[k] && sty[k] >= 0) { c[sty[k]]++; t++ }
        for (let j = 0; j < 6; j++) { const s = T[j] * (t + 1) - c[j] + rnd() * .9; if (s > bs) { bs = s; q = j } }
        const r = () => rnd() - .5; sty[i] = q; IQ[i] = cl(IB[q] + r() * .5, .15, 1); DF[i] = cl((q === 5 ? .85 : .6) + r() * .6, .1, 1); AG[i] = cl(AB[q] + r() * .2, 0, 1); GR[i] = cl(GB[q] + r() * .3, .05, 1); BW[i] = cl(BB[q] + r() * .3, .05, 1); RT[i] = .02 + (1 - IQ[i]) * .22 + rnd() * .02; MS[i] = (1 - IQ[i]) * (1 - IQ[i]) * .3; so[i] = 0;
        sd[i] = rnd() < .5 ? -1 : 1; gm[i] = pn[i] = 0; th[i] = -1; ct[i] = cc[i] = bu[i] = bk[i] = 0; td[i] = 1e9
    };
    const risk = (w, i, x, y, r, l) => { for (let k = 0; k < w.NS; k++) { if (k === i || !w.Al[k] || w.Ln[k] < l * .8) continue; const u = w.X[k] - x, v = w.Y[k] - y; if (u * u + v * v < r * r) return true } return false };
    const near = (w, i, px, py, r) => {
        for (let k = 0; k < w.NS; k++) {
            if (k === i || !w.Al[k]) continue; const n = m.min(w.Ln[k] | 0, w.Cn[k] + 1), rr = r + w.Hr[k], u = w.X[k] - px, v = w.Y[k] - py, q = n * w.SP + rr; if (u * u + v * v > q * q) continue; if (u * u + v * v < rr * rr) return true;
            for (let j = 1; j < n; j += 4) { const e = k * w.CAP + ((w.Tp[k] - j + 1) & w.M), a = w.hx[e] - px, b = w.hy[e] - py; if (a * a + b * b < rr * rr) return true }
        }
        return false
    };
    const live = (w, x, y) => { let c = 0; for (let j = w.PS; j < w.MO; j++) { if (!w.oa[j]) continue; const u = w.ox[j] - x, v = w.oy[j] - y; if (u * u + v * v < 14400) c += w.ov[j] } return c };
    const heaps = w => {
        if (hp.f === w.t) return; hp.f = w.t; const a = w.PS, e = w.MO, oa = w.oa, ox = w.ox, oy = w.oy, ov = w.ov;
        if (!hp.sc || hp.sc.length < e) { hp.sc = F(e); hp.us = new Uint8Array(e); hp.c = a }
        const s = hp.sc, us = hp.us; let k = hp.c < a ? a : hp.c; const z = m.min(e, k + 48);
        for (; k < z; k++) { let c = 0; if (oa[k]) for (let j = a; j < e; j++) { if (!oa[j]) continue; const u = ox[j] - ox[k], v = oy[j] - oy[k]; if (u * u + v * v < 10000) c += ov[j] } s[k] = c }
        hp.c = k; if (k < e) return; hp.c = a; us.fill(0); hp.n = 0;
        for (let q = 0; q < 6; q++) {
            let b = -1, bv = 7; for (let j = a; j < e; j++) if (!us[j] && s[j] > bv) { bv = s[j]; b = j } if (b < 0) break; let sx = 0, sy = 0, sv = 0;
            for (let j = a; j < e; j++) { const u = ox[j] - ox[b], v = oy[j] - oy[b], d2 = u * u + v * v; if (d2 < 40000) us[j] = 1; if (oa[j] && d2 < 10000) { sx += ox[j] * ov[j]; sy += oy[j] * ov[j]; sv += ov[j] } }
            if (!sv) { sx = ox[b]; sy = oy[b]; sv = 1 } hp.x[q] = sx / sv; hp.y[q] = sy / sv; hp.v[q] = bv; hp.n = q + 1
        }
    };
    const empty = (w, i, x, y, a) => {
        let ba = a, bs = -1e9; const lim = (w.R - 220) * (w.R - 220);
        for (let q = 0; q < 12; q++) {
            const g = q * TAU / 12; let s0 = 1e4;
            for (let r = 1; r < 3; r++) {
                const px = x + cs(g) * r * 260, py = y + sn(g) * r * 260; if (px * px + py * py > lim) { s0 = -300 * (3 - r); break }
                for (let k = 0; k < w.NS; k++) {
                    if (k === i || !w.Al[k]) continue; let d = m.hypot(w.X[k] - px, w.Y[k] - py) - w.Hr[k] * 2; if (d < s0) s0 = d;
                    const n = m.min(w.Ln[k] | 0, w.Cn[k] + 1); for (let j = 4; j < n; j += 6) { const e = k * w.CAP + ((w.Tp[k] - j + 1) & w.M); d = m.hypot(w.hx[e] - px, w.hy[e] - py) - w.Hr[k]; if (d < s0) s0 = d }
                }
            }
            s0 -= m.abs(nr(g - a)) * 70; if (s0 > bs) { bs = s0; ba = g }
        }
        return ba
    };
    const clr = (w, i, px, py, h) => {
        let s = 1e4; const o = i * 10, c = nc[i], pk = gm[i] === 2 || gm[i] === 5 ? gp[i] : -1;
        for (let z = 0; z < c; z++) {
            const k = nl[o + z], n = m.min(w.Ln[k] | 0, w.Cn[k] + 1), hk = w.Hr[k], hd = m.hypot(w.X[k] - px, w.Y[k] - py); let d = hd - hk - h - 25; if (d < s) s = d;
            if (k !== pk) { const v = w.Bo[k] ? 150 : 90; d = m.hypot(w.X[k] + cs(w.A[k]) * v - px, w.Y[k] + sn(w.A[k]) * v - py) - hk - h - 15; if (d < s) s = d }
            if (hd - n * w.SP - hk > s + h) continue;
            for (let j = 2; j < n; j += 2) { const e = k * w.CAP + ((w.Tp[k] - j + 1) & w.M); d = m.hypot(w.hx[e] - px, w.hy[e] - py) - hk * (1 - .35 * j / n) - h; if (d < s) s = d }
        }
        return s
    };
    const probe = (w, i, x, y, g, L, h) => {
        const x0 = x + cs(g) * L * .5, y0 = y + sn(g) * L * .5, x1 = x + cs(g) * L, y1 = y + sn(g) * L, x2 = x + cs(g) * L * 2, y2 = y + sn(g) * L * 2, R = w.R;
        return m.min(clr(w, i, x0, y0, h), clr(w, i, x1, y1, h), clr(w, i, x2, y2, h) * .85, R - m.hypot(x1, y1) - h - 35, R - m.hypot(x2, y2) - h - 45)
    };
    const steer = (b, w, t, bo) => {
        const i = b.i, x = b.x, y = b.y, h = b.h, L = 80 + h * 2 + (bo ? 90 : 0); let ba = 0, bs = -1e9;
        const s0 = probe(w, i, x, y, t, L, h); if (s0 >= 25) return 0;
        for (let q = 0; q < 9; q++) { const s = (q ? probe(w, i, x, y, t + OF[q], L, h) : s0) - 45 * m.abs(OF[q]); if (s > bs) { bs = s; ba = OF[q] } }
        return ba
    };
    const gather = (b, w) => {
        const i = b.i, x = b.x, y = b.y, l = b.l, st = sty[i], tf = st < 2 ? 1.15 : .9; let c = 0, tk = -1, kd = 1e9;
        for (let k = 0; k < w.NS; k++) {
            if (k === i || !w.Al[k]) continue; const u = w.X[k] - x, v = w.Y[k] - y, e = u * u + v * v, n = m.min(w.Ln[k] | 0, w.Cn[k] + 1), q = n * w.SP + 620;
            if ((k ? w.Ln[k] >= l * tf : l < w.Ln[0] * TP[st]) && e < kd) { kd = e; tk = k } if (e < q * q && c < 10) nl[i * 10 + c++] = k;
        }
        nc[i] = c; th[i] = tk; td[i] = kd
    };
    const goal = (b, w) => {
        const i = b.i, x = b.x, y = b.y, l = b.l, st = sty[i], iq = IQ[i], R = w.R, k0 = th[i], fr = FR[st] * (.6 + .6 * DF[i]) * (.7 + .5 * iq), pl = w.Al[0] ? w.Ln[0] : 0;
        gm[i] = 0; pn[i] = 0; w.tg[i] = -1;
        if (k0 >= 0 && td[i] < fr * fr) { if (st === 5) { gm[i] = 4; ga[i] = empty(w, i, x, y, b.a) } else gm[i] = 3; return }
        if (st < 3 || st === 4) {
            const r2 = RG[st] * (.65 + .7 * AG[i]) * RG[st] * (.65 + .7 * AG[i]), sm = l * (st === 4 ? .6 : .75 + .2 * iq), eg = (R - 520) * (R - 520), ig = (R - 250) * (R - 250); let pr = -1, pd = 1e9;
            if (AG[i] > .25 && pl > 0 && l >= pl * PF[st]) { const u = w.X[0] - x, v = w.Y[0] - y, e = u * u + v * v; if (e < r2 && (st !== 2 || w.X[0] * w.X[0] + w.Y[0] * w.Y[0] > eg)) { pr = 0; pd = e } }
            if (pr < 0 && AG[i] > .25) for (let k = 1; k < w.NS; k++) { if (k === i || !w.Al[k] || w.Sg[k] > 0 || w.Ln[k] >= sm) continue; const u = w.X[k] - x, v = w.Y[k] - y, e = u * u + v * v, pe = w.X[k] * w.X[k] + w.Y[k] * w.Y[k]; if (e < r2 && e < pd && (st === 2 ? pe > eg : pe < ig)) { pd = e; pr = k } }
            if (pr >= 0) {
                gp[i] = pr; const px = w.X[pr], py = w.Y[pr];
                if (cc[i] <= 0) {
                    const sde = cs(w.A[pr]) * (y - py) - sn(w.A[pr]) * (x - px) >= 0 ? 1 : -1;
                    if (pr === 0 && st < 3 && px * px + py * py > (R - 600) * (R - 600) && pd < 1100000) { gm[i] = 5; pn[i] = 1; ct[i] = 0; rc[i] = 130; sd[i] = sde; return }
                    if (CR[st] && l >= 35 && pd < CR[st] * CR[st] && (st === 1 || rnd() < .8)) { gm[i] = 5; ct[i] = 0; rc[i] = cl(l * w.SP * .14, 110, 240); sd[i] = sde; return }
                }
                gm[i] = 2; return
            }
            if (st === 2) { if (rnd() < .04) sd[i] = -sd[i]; gm[i] = 6; return }
        }
        if (st < 2 && AG[i] > .5 && pl > 0 && l >= pl * PF[st] && rnd() < .75) { const f = sc(w.X[0], w.Y[0], R - 250); gm[i] = 1; gx[i] = w.X[0] * f; gy[i] = w.Y[0] * f; return }
        if (st === 3 || st === 4 || st < 2 && GR[i] > .3) {
            let bq = -1, bv = 0; const rch = 600 + GR[i] * 900;
            for (let q = 0; q < hp.n; q++) {
                const hx = hp.x[q], hy = hp.y[q], d = m.hypot(hx - x, hy - y); if (d > rch) continue; const s = hp.v[q] * (.5 + GR[i]) / (d + 250);
                if (s > bv && !risk(w, i, hx, hy, 330, l) && !near(w, i, (x + hx) / 2, (y + hy) / 2, 60) && !near(w, i, hx, hy, 70) && live(w, hx, hy) >= 6) { bv = s; bq = q }
            }
            if (bq >= 0) { gm[i] = 1; gx[i] = hp.x[bq]; gy[i] = hp.y[bq]; return }
        }
        const lq = iq > .7 ? R - 45 : R - 300, L2 = lq * lq, rr = 150 + DF[i] * 180; let s0 = 0, s1 = 0, s2 = 0; qa[0] = qa[1] = qa[2] = -1;
        for (let k = 0; k < w.MO; k++) {
            if (!w.oa[k]) continue; const ox = w.ox[k], oy = w.oy[k]; if (ox * ox + oy * oy > L2) continue; const u = ox - x, v = oy - y, s = (.6 + GR[i] * w.ov[k] * .8) / (u * u + v * v + 6400);
            if (s > s0) { qa[2] = qa[1]; s2 = s1; qa[1] = qa[0]; s1 = s0; qa[0] = k; s0 = s } else if (s > s1) { qa[2] = qa[1]; s2 = s1; qa[1] = k; s1 = s } else if (s > s2) { qa[2] = k; s2 = s }
        }
        for (let q = 0; q < 3; q++) { const k = qa[q]; if (k >= 0 && !risk(w, i, w.ox[k], w.oy[k], rr, l)) { w.tg[i] = k; if (w.ox[k] * w.ox[k] + w.oy[k] * w.oy[k] > (R - 220) * (R - 220)) gm[i] = 7; break } }
        if (st === 5 && w.tg[i] < 0) { gm[i] = 4; ga[i] = empty(w, i, x, y, b.a) }
    };
    const icpt = (b, w, p) => {
        const x = b.x, y = b.y, a = b.a, c = cs(w.A[p]), s = sn(w.A[p]), vv = p ? (w.Bo[p] ? 330 : 170) : (w.boost ? 330 : 170), vb = bu[b.i] > 0 ? 330 : 170;
        for (let sp = 110 + w.Hr[p] + b.h; sp <= 900; sp += 55) { const qx = w.X[p] + c * sp, qy = w.Y[p] + s * sp; if (m.hypot(qx - x, qy - y) / vb + m.abs(nr(m.atan2(qy - y, qx - x) - a)) / 3.4 + .3 <= sp / vv) return sp }
        return 900
    };
    const pv = (k, l, st, w) => k ? w.Ln[k] < l * (st === 4 ? .7 : 1) : l >= w.Ln[0] * PF[st] * .9;
    const decide = (b, w) => {
        const i = b.i, x = b.x, y = b.y, a = b.a, h = b.h, l = b.l, dt = w.dt, R = w.R;
        if (w.Sg[i] > sg[i]) assign(i, w); sg[i] = w.Sg[i]; heaps(w);
        const iq = IQ[i], st = sty[i], d = m.hypot(x, y), me = h + 60 + (1 - iq) * 60, oc = (x * cs(a) + y * sn(a)) / (d || 1); let t = a, bo = false, sf = false, g = 0, ed = 0, cd = 0, r = 0;
        bu[i] = m.max(0, bu[i] - dt); bk[i] = m.max(0, bk[i] - dt); cc[i] = m.max(0, cc[i] - dt); if (w.Sg[i] > 0) bu[i] = 0;
                if (d > R - me - 40 * m.max(0, oc - .2)) { t = m.atan2(-y, -x); sf = true; if (gm[i] === 5) { gm[i] = 0; cc[i] = 2 + rnd() * 3; w.tm[i] = 0 } }
        else {
            if (gm[i] !== 5 && (w.tm[i] -= dt) <= 0) { w.tm[i] = .12 + RT[i] * 1.2 + rnd() * .15; goal(b, w) }
            g = gm[i]; const q = w.tg[i], k = gp[i];
            if (g === 5) { ct[i] += dt; const u = w.X[k] - x, v = w.Y[k] - y; if (!w.Al[k] || ct[i] > (pn[i] ? 7 : 6 + iq * 4) || u * u + v * v > 1100000 || !pv(k, l, st, w)) { gm[i] = 0; cc[i] = 1.5 + rnd() * 2.5; goal(b, w); g = gm[i] } }
            else if (g === 2 && (!w.Al[k] || !pv(k, l, st, w)) || g === 3 && th[i] < 0 || (g === 0 || g === 7) && q >= 0 && !w.oa[q]) { w.tm[i] = .12 + RT[i] * 1.2 + rnd() * .15; goal(b, w); g = gm[i] }
            if (g === 2 || g === 5) {
                const p = gp[i], px = w.X[p], py = w.Y[p], ap = w.A[p], hk = w.Hr[p], dx = px - x, dy = py - y, dd = m.hypot(dx, dy), sde = cs(ap) * (y - py) - sn(ap) * (x - px) >= 0 ? 1 : -1; ed = dd * dd;
                if (g === 2) {
                    const ld = icpt(b, w, p), of = dd < 420 ? hk + h + 30 : 0; let ax = px + cs(ap) * ld - sn(ap) * sde * of, ay = py + sn(ap) * ld + cs(ap) * sde * of; const f = sc(ax, ay, R - 130); ax *= f; ay *= f;
                    t = dd < hk + h + 130 ? m.atan2(cs(ap) * sde, -sn(ap) * sde) : m.atan2(ay - y, ax - x)
                } else {
                    r = pn[i] ? 130 : m.max(80 + h * 1.5, rc[i] * (1 - ct[i] / (6 + iq * 4) * .65)); let cx, cy;
                    if (pn[i]) { const e = m.hypot(px, py) || 1, f = m.max(0, e - 230) / e; cx = px * f + cs(ap) * 160; cy = py * f + sn(ap) * 160 } else { const ld = icpt(b, w, p) + r; cx = px + cs(ap) * ld; cy = py + sn(ap) * ld }
                    const f = sc(cx, cy, R - 200); cx *= f; cy *= f; cd = m.hypot(x - cx, y - cy); t = orb(x, y, cx, cy, r, sd[i])
                }
            }
            else if (g === 3) { const p = th[i]; t = m.atan2(y - w.Y[p], x - w.X[p]) }
            else if (g === 4) t = ga[i];
            else if (g === 1) { t = m.atan2(gy[i] - y, gx[i] - x); const u = gx[i] - x, v = gy[i] - y; ed = u * u + v * v }
            else if (g === 6) t = orb(x, y, 0, 0, R - me - 30, sd[i]);
            else if (g === 7) { const u = w.ox[q], v = w.oy[q]; t = orb(x, y, 0, 0, R - h - 85, x * v - y * u >= 0 ? 1 : -1, 150) }
            else t = q >= 0 ? m.atan2(w.oy[q] - y, w.ox[q] - x) : m.atan2(-y, -x) + sn(w.t + i)
        }
        if ((w.at[i] -= dt) <= 0) {
            w.at[i] = RT[i]; gather(b, w); so[i] = rnd() < MS[i] ? 0 : steer(b, w, t, bu[i] > 0);
            if (so[i] && gm[i] === 5 && m.abs(so[i]) > .5) { if (rnd() < .5 + iq * .6) { gm[i] = 0; cc[i] = 1.5 + rnd() * 2.5; w.tm[i] = 0 } else so[i] = 0 }
        }
        if (so[i]) { t += so[i]; if (m.abs(so[i]) > .3) sf = true }
        if (sf) bu[i] = 0;
        else if (l > LM + 6 && w.Sg[i] <= 0) {
            if (bu[i] > 0) bo = true;
            else if (bk[i] <= 0) {
                let go = false;
                if (g === 3 || g === 4) go = th[i] >= 0 && td[i] < (st === 5 ? 102400 : 44100);
                else if (g === 2 && l > 70) go = ed > 22500 && ed < 160000 && m.abs(nr(t - a)) < .5;
                else if (g === 5 && l > 60) go = cd > r * 1.4 && cd < r * 4 && m.abs(nr(t - a)) < .7;
                else if (g === 1 && l > 50 && (GR[i] > .5 || st < 2)) go = ed > 122500 && ed < (st < 2 ? 4e6 : 640000);
                if (go && rnd() < dt * (st === 5 ? 3 : st < 2 ? 3 : 1.2) * BW[i] * 2) { bu[i] = .5 + rnd() * .7; bk[i] = (st < 2 ? 2.5 : 4) + rnd() * 5; bo = true }
            }
        }
        const lim = (3.2 + .9 * iq) * dt, e = nr(t - a); out.a = a + (e > lim ? lim : e < -lim ? -lim : e); out.b = bo; return out
    };
    V.decide = decide
})(window.V = window.V || {});
