const TURN_RATE = 8;
(V => {
    const K = 'viper', rd = () => { try { const o = JSON.parse(localStorage.getItem(K)); if (o && typeof o === 'object') return o } catch (e) { } return {} }, wr = o => { try { localStorage.setItem(K, JSON.stringify(o)) } catch (e) { } }, g = k => { try { return localStorage.getItem('viper_' + k) } catch (e) { return null } }, s = (k, v) => { try { localStorage.setItem('viper_' + k, v) } catch (e) { } };
    V.storage = {
        name: () => { try { return (localStorage.getItem('mg_player_name') || '').trim().slice(0, 12) || 'Joueur' } catch (e) { return 'Joueur' } }, setName: v => { try { localStorage.setItem('mg_player_name', v) } catch (e) { } }, lang: () => g('lang'), setLang: v => s('lang', v),
        pid() { const o = rd(); if (typeof o.pid === 'string' && o.pid) return o.pid.slice(0, 32); o.pid = (Math.random().toString(36).slice(2, 12) + Date.now().toString(36)).slice(0, 32); wr(o); return o.pid },
        rec() { const o = rd(); let r = o.rec; if (!r) { try { r = JSON.parse(g('rec')) } catch (e) { r = null } if (r && r.l > 0) { o.rec = r; wr(o) } try { localStorage.removeItem('viper_rec') } catch (e) { } } return r && r.l > 0 ? r : null },
        save(l, t) { const r = this.rec(); if (r && (l < r.l || l === r.l && t >= r.t)) return false; const o = rd(); o.rec = { l, t: Math.round(t * 10) / 10 }; wr(o); return true }
    }
})(window.V = window.V || {});

(V => {
    const I = V.input = { on: false, has: false, ang: 0, boost: false, kb: false, tb: false, mb: false, mv: false, mx: 0, my: 0, pid: -1, ox: 0, oy: 0 };
    const cv = document.getElementById('c'), bb = document.getElementById('boost'), up = () => { I.boost = I.kb || I.tb || I.mb };
    I.reset = () => { I.kb = I.tb = I.mb = I.boost = false; I.pid = -1; I.has = I.mv; if (I.mv) I.ang = Math.atan2(I.my - innerHeight / 2, I.mx - innerWidth / 2) };
    addEventListener('pointermove', e => {
        if (e.pointerType !== 'touch') { I.mv = true; I.mx = e.clientX; I.my = e.clientY; I.ang = Math.atan2(e.clientY - innerHeight / 2, e.clientX - innerWidth / 2); if (I.on) I.has = true }
        else if (e.pointerId === I.pid && I.on) { const x = e.clientX - I.ox, y = e.clientY - I.oy; if (x * x + y * y > 196) { I.has = true; I.ang = Math.atan2(y, x) } }
    });
    cv.addEventListener('pointerdown', e => { if (e.pointerType !== 'touch' || !I.on || I.pid >= 0) return; I.mv = false; I.pid = e.pointerId; I.ox = e.clientX; I.oy = e.clientY; I.has = false; try { cv.setPointerCapture(e.pointerId) } catch (x) { } });
    cv.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || e.button !== 0 || !I.on) return; I.mb = true; up(); try { cv.setPointerCapture(e.pointerId) } catch (x) { } });
    const mu = e => { if (e.pointerType === 'mouse' && e.button === 0 && I.mb) { I.mb = false; up() } };
    addEventListener('pointerup', mu); addEventListener('pointercancel', () => { I.mb = false; up() });
    const end = e => { if (e.pointerId === I.pid) { I.pid = -1; I.has = false } };
    addEventListener('pointerup', end); addEventListener('pointercancel', end);
    bb.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' || !I.on) return; I.tb = true; up(); try { bb.setPointerCapture(e.pointerId) } catch (x) { } });
    const bu = () => { I.tb = false; up() }; bb.addEventListener('pointerup', bu); bb.addEventListener('pointercancel', bu); bb.addEventListener('lostpointercapture', bu);
    addEventListener('keydown', e => { if (e.ctrlKey && ['+', '-', '=', '0'].includes(e.key)) e.preventDefault(); if (e.code !== 'Space' || !I.on) return; e.preventDefault(); if (!e.repeat) { I.kb = true; up() } });
    addEventListener('keyup', e => { if (e.code !== 'Space') return; if (I.on) e.preventDefault(); I.kb = false; up() });
    addEventListener('blur', () => { I.kb = I.tb = I.mb = false; up() });
    const nm = e => { if (!e.target.closest || !e.target.closest('.modal')) e.preventDefault() };
    addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('wheel', nm, { passive: false }); addEventListener('touchmove', nm, { passive: false });
    ['gesturestart', 'gesturechange', 'gestureend'].forEach(n => addEventListener(n, e => e.preventDefault()));
    bb.addEventListener('contextmenu', e => e.preventDefault())
})(window.V = window.V || {});

(V => {
    const SC = 1.3, Q = SC * SC, R = Math.round(1500 * SC), SP = 7, CAP = 4096, M = CAP - 1, NS = Math.round(40 * Q) + 1, AM = Math.round(420 * Q), CN = Math.round(3 * Q), PS = AM - CN * 30, MO = AM + Math.round(480 * Q), MINB = 14, L0 = 12, BM = 600, TAU = Math.PI * 2, rnd = Math.random, sq = Math.sqrt, cos = Math.cos, sin = Math.sin;
    const NM = ['Zed', 'Kai', 'Mia', 'Rex', 'Lou', 'Ava', 'Nox', 'Ivo', 'Jay', 'Eli', 'Uma', 'Oto', 'Ren', 'Sol', 'Tia', 'Bob', 'Lea', 'Max', 'Zoe', 'Ian', 'Fox', 'Ada', 'Leo', 'Nia', 'Gus', 'Lux', 'Pim', 'Tom', 'Rio', 'Yan'];
    const F = n => new Float32Array(n), X = F(NS), Y = F(NS), A = F(NS), Ln = F(NS), Hr = F(NS), Da = F(NS), Lx = F(NS), Ly = F(NS), Tp = new Int32Array(NS), Cn = new Int32Array(NS), Al = new Uint8Array(NS), Bo = new Uint8Array(NS), Cl = new Uint8Array(NS), Kl = new Int16Array(NS), Dd = new Uint8Array(NS), Kb = new Int8Array(NS), hx = F(NS * CAP), hy = F(NS * CAP), nm = new Array(NS).fill(''), ox = F(MO), oy = F(MO), ov = F(MO), oc = new Uint8Array(MO), oa = new Uint8Array(MO), In = F(NS), Df = F(NS), Ag = F(NS), Gr = F(NS), Sg = F(NS), St = new Uint8Array(NS), bt = { i: 0, x: 0, y: 0, a: 0, l: 0, h: 0, iq: 0, df: 0, ag: 0, gr: 0, st: 0 }, pk = { x: 0, y: 0 };
    const s = V.sim = { R, SP, CAP, M, NS, MO, AM, PS, dt: 0, In, Df, Ag, Gr, Sg, St, X, Y, A, Ln, Hr, Bo, Cl, Al, Tp, Cn, hx, hy, nm, ox, oy, ov, oc, oa, ord: new Uint8Array(NS), tg: new Int16Array(NS), tm: F(NS), av: F(NS), at: F(NS), over: false, kill: '', killer: '', kills: 0, t: 0, len: L0, max: L0, x: 0, y: 0, a: 0, zoom: 1, boost: false, hr: 11 };
    const rad = l => 8 + sq(l) * .9, rc = () => (rnd() * 6) | 0, nn = () => NM[(rnd() * NM.length) | 0] + (rnd() < .4 ? (rnd() * 100) | 0 : '');
    const push = (i, x, y) => { const t = (Tp[i] + 1) & M; Tp[i] = t; hx[i * CAP + t] = x; hy[i * CAP + t] = y; if (Cn[i] < CAP) Cn[i]++; Lx[i] = x; Ly[i] = y };
    const fit = k => { const lm = R - (3 + ov[k] * 1.2) * 4 - 6, d2 = ox[k] * ox[k] + oy[k] * oy[k]; if (d2 > lm * lm) { const q = lm / sq(d2); ox[k] *= q; oy[k] *= q } };
    s.fit = fit;
    const put = (k, x, y, v, c) => { ox[k] = x; oy[k] = y; ov[k] = v; oc[k] = c; oa[k] = 1; fit(k) };
    const amb = k => { const v = rnd() < .15 ? 3 : 1, r = sq(rnd()) * (R - (3 + v * 1.2) * 4 - 6), a = rnd() * TAU; put(k, cos(a) * r, sin(a) * r, v, rc()) };
    let fp = AM; const slot = () => { for (let n = AM; n < MO; n++) { const k = fp; fp = k + 1 < MO ? k + 1 : AM; if (!oa[k]) return k } return -1 };
    const drop = i => { const k = slot(); if (k < 0) return; const n = Math.min(Ln[i] | 0, Cn[i] + 1), e = i * CAP + ((Tp[i] - Math.max(n - 2, 0)) & M); put(k, hx[e], hy[e], 1, rc()) };
    const scat = i => {
        const n = Math.min(Ln[i] | 0, Cn[i] + 1), c = Math.min(24, n >> 1), v = Math.min(5, Math.max(1, Ln[i] * .6 / c));
        for (let q = 0; q < c; q++) { const k = slot(); if (k < 0) return; const j = (q * n / c) | 0, e = i * CAP + ((Tp[i] - j + 1) & M); put(k, (j ? hx[e] : X[i]) + (rnd() - .5) * 18, (j ? hy[e] : Y[i]) + (rnd() - .5) * 18, v, rc()) }
    };
    const clr = (x, y, me, hc, bc) => {
        for (let k = 0; k < NS; k++) {
            if (k === me || !Al[k]) continue; let dx = x - X[k], dy = y - Y[k]; if (dx * dx + dy * dy < hc * hc) return false;
            const n = Math.min(Ln[k] | 0, Cn[k] + 1), b = k * CAP; for (let j = 1; j < n; j += 2) { const q = b + ((Tp[k] - j + 1) & M); dx = x - hx[q]; dy = y - hy[q]; if (dx * dx + dy * dy < bc * bc) return false }
        } return true
    };
    const spawn = (i, l, x, y, a, c) => {
        X[i] = x; Y[i] = y; A[i] = a; Ln[i] = l; Hr[i] = rad(l); Da[i] = 0; Bo[i] = 0; Al[i] = 1; Tp[i] = 0;
        let px = x, py = y, g = a + Math.PI; const n = l | 0; for (let j = 1; j <= n; j++) { g += c + (rnd() - .5) * .1; px += cos(g) * SP; py += sin(g) * SP; const e = i * CAP + ((1 - j) & M); hx[e] = px; hy[e] = py }
        Cn[i] = n; Lx[i] = hx[i * CAP]; Ly[i] = hy[i * CAP]
    };
    const nb = i => {
        Cl[i] = rc(); nm[i] = nn(); Kl[i] = 0; s.tg[i] = -1; s.tm[i] = rnd() * .5; s.av[i] = 0; s.at[i] = rnd() * .12; Sg[i] = 1.2;
        const c = [0, 0, 0, 0]; for (let k = 1; k < NS; k++)if (k !== i && Al[k]) c[St[k]]++; let mn = 9, q = 0; for (let j = 0; j < 4; j++) { const v = c[j] + rnd() * .5; if (v < mn) { mn = v; q = j } }
        St[i] = q; const cl = v => v < .05 ? .05 : v > 1 ? 1 : v; In[i] = cl(.25 + rnd() * .75); Df[i] = cl(.2 + rnd() * .8); Ag[i] = cl([.15, .85, .1, .5][q] + (rnd() - .5) * .3); Gr[i] = cl([.85, .4, .5, .65][q] + (rnd() - .5) * .3)
    };
    const okp = (x, y, i) => { if (!clr(x, y, i, 300, 70)) return false; let c = 0; for (let k = 0; k < MO; k++) { if (!oa[k]) continue; const u = ox[k] - x, v = oy[k] - y; if (u * u + v * v < 8100 && ++c > 3) return false } return true };
    const pick = (i, l) => {
        const px = X[0], py = Y[0], dm = Math.max(16 * Hr[0], R * .25), rm = Math.max(120, R - 250 - Math.min(l * SP * .4, 500)); let bx = 0, by = 0, bd = -1, fx = 0, fy = 0, fd = -1;
        const ev = (x, y) => { const u = x - px, v = y - py, d = u * u + v * v; if (d > fd) { fd = d; fx = x; fy = y } if (!okp(x, y, i)) return false; if (d > bd) { bd = d; bx = x; by = y } return d >= dm * dm };
        for (let n = 0; n < 12; n++) { const r = sq(rnd()) * rm, g = rnd() * TAU, x = cos(g) * r, y = sin(g) * r; if (ev(x, y)) { pk.x = x; pk.y = y; return } }
        for (let q = 0; q < 24; q++) { const g = q * TAU / 24; ev(cos(g) * rm * .9, sin(g) * rm * .9) }
        if (bd >= 0) { pk.x = bx; pk.y = by } else { pk.x = fx; pk.y = fy }
    };
    const resp = i => { const l = 10 + ((rnd() * 5) | 0); pick(i, l); spawn(i, l, pk.x, pk.y, Math.atan2(-pk.y, -pk.x) + rnd() - .5, rnd() < .5 ? -.012 : .012); nb(i) };
    const sync = () => { s.x = X[0]; s.y = Y[0]; s.a = A[0]; s.len = Ln[0]; s.hr = Hr[0]; s.boost = Bo[0] === 1; s.kills = Kl[0] };
    s.reset = pn => {
        s.over = false; s.kill = s.killer = ''; s.kills = 0; s.t = 0; s.max = L0; s.zoom = 1; Al.fill(0); Dd.fill(0); oa.fill(0); fp = AM;
        nm[0] = pn || ''; Kl[0] = 0; let x, y, n = 0; do { const r = sq(rnd()) * R * .5, g = rnd() * TAU; x = cos(g) * r; y = sin(g) * r } while (!clr(x, y, 0, 320, 150) && ++n < 60);
        spawn(0, L0, x, y, rnd() * TAU, 0);
        for (let k = 0; k < PS; k++)amb(k);
        for (let q = 0; q < CN; q++) { const r = sq(rnd()) * (R - 250), g = rnd() * TAU, cx = cos(g) * r, cy = sin(g) * r; for (let u = 0; u < 30; u++) { const a = rnd() * TAU, d = sq(rnd()) * 45; put(PS + q * 30 + u, cx + cos(a) * d, cy + sin(a) * d, rnd() < .1 ? 3 : 1, rc()) } }
        for (let i = 1; i < NS; i++) { const l = 10 + (((rnd() ** 4) * 300) | 0); pick(i, l); spawn(i, l, pk.x, pk.y, Math.atan2(-pk.y, -pk.x) + rnd() - .5, rnd() < .5 ? -.012 : .012); nb(i) }
        sync()
    };
    const mv = (i, dt, w, h, g) => {
        const b = w && Ln[i] > MINB; Bo[i] = b ? 1 : 0;
        if (h) { let e = g - A[i]; e = Math.atan2(sin(e), cos(e)); const m = (i ? b ? 2.6 : 3.6 : TURN_RATE) * dt; A[i] += e > m ? m : e < -m ? -m : e }
        const v = b ? 330 : 170, a = A[i]; X[i] += cos(a) * v * dt; Y[i] += sin(a) * v * dt;
        let dx = X[i] - Lx[i], dy = Y[i] - Ly[i], d = Math.hypot(dx, dy);
        while (d >= SP) { const k = SP / d; push(i, Lx[i] + dx * k, Ly[i] + dy * k); dx = X[i] - Lx[i]; dy = Y[i] - Ly[i]; d = Math.hypot(dx, dy) }
        if (b) { Ln[i] -= 5 * dt; Da[i] += 5 * dt; while (Da[i] >= 1) { Da[i] -= 1; drop(i) } }
        const hr = Hr[i], mg = hr + 70, mg2 = mg * mg, ea = (hr + 6) * (hr + 6), x = X[i], y = Y[i];
        for (let k = 0; k < MO; k++) {
            if (!oa[k]) continue; const ex = x - ox[k], ey = y - oy[k], e2 = ex * ex + ey * ey;
            if (e2 < ea) { Ln[i] = i ? Math.min(Ln[i] + ov[k], BM) : Ln[i] + ov[k]; if (k < AM) amb(k); else oa[k] = 0; continue }
            if (e2 < mg2) { const q = 260 * dt / sq(e2); ox[k] += ex * q; oy[k] += ey * q; fit(k) }
        }
        Hr[i] = rad(Ln[i]); const lim = R - Hr[i]; if (x * x + y * y >= lim * lim) { Dd[i] = 1; Kb[i] = -1 }
    };
    s.revive = () => { const l = Math.max(L0, Ln[0] * .4); pick(0, l); spawn(0, l, pk.x, pk.y, Math.atan2(-pk.y, -pk.x) + rnd() - .5, rnd() < .5 ? -.012 : .012); Dd[0] = 0; Kb[0] = -1; s.over = false; s.kill = s.killer = ''; sync() };
    s.step = (dt, I) => {
        s.t += dt; s.dt = dt; Dd.fill(0); Kb.fill(-1);
        for (let i = 0; i < NS; i++) { if (!Al[i]) continue; if (i) { if (Sg[i] > 0) Sg[i] -= dt; bt.i = i; bt.x = X[i]; bt.y = Y[i]; bt.a = A[i]; bt.l = Ln[i]; bt.h = Hr[i]; bt.iq = In[i]; bt.df = Df[i]; bt.ag = Ag[i]; bt.gr = Gr[i]; bt.st = St[i]; const r = V.decide(bt, s); mv(i, dt, r.b, true, r.a) } else mv(0, dt, I.boost, I.has, I.ang) }
        for (let i = 0; i < NS; i++) {
            if (!Al[i] || Dd[i]) continue; const x = X[i], y = Y[i], hh = Hr[i] * .4;
            for (let k = 0; k < NS; k++) {
                if (k === i || !Al[k] || !i && Sg[k] > 0 || !k && Sg[i] > 0) continue; const dx = X[k] - x, dy = Y[k] - y, d2 = dx * dx + dy * dy, n = Math.min(Ln[k] | 0, Cn[k] + 1), rk = Hr[k], q = n * SP + rk + hh + 20;
                if (d2 > q * q) continue; const hd = (Hr[i] + rk) * .8;
                if (d2 < hd * hd) { Dd[i] = Dd[k] = 1; Kb[i] = k; Kb[k] = i; break }
                const b = k * CAP, t = Tp[k], th = rk + hh + 16; let hit = false;
                for (let j = 1; j < n && !hit; j += 4) {
                    let ex = x - hx[b + ((t - j + 1) & M)], ey = y - hy[b + ((t - j + 1) & M)];
                    if (ex * ex + ey * ey < th * th) for (let u = Math.max(1, j - 3), w = Math.min(n - 1, j + 3); u <= w; u++) { const e = b + ((t - u + 1) & M), r = rk * (1 - .35 * u / n) + hh; ex = x - hx[e]; ey = y - hy[e]; if (ex * ex + ey * ey < r * r) { hit = true; break } }
                }
                if (hit) { Dd[i] = 1; Kb[i] = k; break }
            }
        }
        for (let i = 0; i < NS; i++)if (Dd[i] && Kb[i] >= 0) Kl[Kb[i]]++;
        for (let i = 0; i < NS; i++) {
            if (!Dd[i]) continue; const k = Kb[i];
            if (i) { scat(i); resp(i) } else { s.over = true; s.killer = k >= 0 ? nm[k] : ''; s.kill = k >= 0 ? 'snake' : 'edge' }
        }
        const z = 1 / (1 + sq(Ln[0]) * .02 - .07); s.zoom += (z - s.zoom) * Math.min(1, dt * 2); sync(); if (Ln[0] > s.max) s.max = Ln[0]
    };
    s.rank = () => { const od = s.ord; let n = 0; for (let i = 0; i < NS; i++) { if (!Al[i]) continue; let j = n++; while (j > 0 && Ln[od[j - 1]] < Ln[i]) { od[j] = od[j - 1]; j-- } od[j] = i } return n }
})(window.V = window.V || {});

(V => {
    const $ = i => document.getElementById(i), S = V.sim, I = V.input, K = V.storage, B = document.body;
    let R, rv = false, st = 'menu', raf = 0, last = 0, aT = 0, aB = null, shown = -1, bt = 0, name = '';
    const ov = n => $(n + 'Overlay'), open = n => ov(n).classList.add('open'), shut = n => ov(n).classList.remove('open'), lenV = $('lenVal'), toast = $('toast'), nameIn = $('nameInput'), rvBtn = $('reviveBtn');
    const fmt = t => { const m = t / 60 | 0, x = t - m * 60; return m + ':' + (x < 10 ? '0' : '') + x.toFixed(1) };
    const set = x => { st = x; B.dataset.s = x; I.on = x === 'playing'; I.reset() };
    const disarm = () => { clearTimeout(aT); toast.classList.remove('on'); if (aB) { aB.classList.remove('confirm'); if (aB.dataset.o) aB.textContent = aB.dataset.o; aB = null } };
    const arm = (el, fn, cond) => el.addEventListener('click', e => { if (cond && !cond()) return; e.preventDefault(); if (aB === el) { disarm(); fn(); return } disarm(); aB = el; el.classList.add('confirm'); if (el.classList.contains('btn')) { el.dataset.o = el.textContent; el.textContent = 'Confirmer ?' } else toast.classList.add('on'); aT = setTimeout(disarm, 3000) });
    const VAST_URL = 'https://enchantingboss.com/dmmGFIz-d.GFN/vlZqGYUG/He/me9Vu/ZiUflrkzP/TOcp2/NHjQMU2KNeDTEftcNBziYr2qM/z/YP0AN/Qe';
    const say = (m, ok) => { const d = document.createElement('div'); d.className = 'toast on ad' + (ok ? ' ok' : ''); d.textContent = m; document.body.appendChild(d); setTimeout(() => d.remove(), 3500) };
    const fire = u => { if (u) new Image().src = u.trim() };
    const vast = x => {
        const d = new DOMParser().parseFromString(x, 'text/xml'), t = e => e && e.textContent ? e.textContent.trim() : '', a = d.querySelector('Ad'); if (!a) return null;
        const f = [...a.querySelectorAll('MediaFile')].filter(m => (m.getAttribute('type') || '').includes('mp4')).map(m => ({ u: t(m), w: Number(m.getAttribute('width')) || 0 })).sort((p, q) => Math.abs(p.w - 640) - Math.abs(q.w - 640)); if (!f.length) return null;
        return { v: f[0].u, im: [...a.querySelectorAll('Impression')].map(t), st: [...a.querySelectorAll('Tracking[event="start"]')].map(t), co: [...a.querySelectorAll('Tracking[event="complete"]')].map(t), ck: t(a.querySelector('ClickThrough')) }
    };
    const hook = () => { try { const p = String(S.nm[0] || 'Joueur').replace(/[`@*_~|>\\]/g, ''); import('../../../js/utils/webhooks.js').then(m => m.notifyAdWatched('viper-revive | ' + p + ' | long. ' + (S.len | 0) + ' | score ' + (S.max | 0))).catch(() => { }) } catch (e) { } };
    let adBusy = false;
    const adWatch = async fn => {
        if (adBusy) return; if (!navigator.onLine) { say('Connexion internet requise pour regarder une publicité.'); return } adBusy = true;
        const o = document.createElement('div'); o.className = 'mg-ad-overlay'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true');
        o.innerHTML = '<div class="mg-ad-dialog"><div class="mg-ad-header"><div><h3 class="mg-ad-title">🎬 Revivre avec une pub</h3><p class="mg-ad-desc">Regarde la vidéo jusqu’à la fin pour reprendre la partie avec 40 % de ta longueur.</p></div><div class="mg-ad-side"><span class="mg-ad-timer"></span><button type="button" class="mg-ad-x" aria-label="Fermer">✕</button></div></div><div class="mg-ad-player"><video playsinline></video><div class="mg-ad-loading">Chargement de la vidéo…</div></div><div class="mg-ad-quit"><p class="mg-ad-title">⚠️ Quitter la publicité ?</p><p class="mg-ad-desc">Si tu quittes maintenant, tu ne reviendras pas dans la partie.</p><div class="menu"><button type="button" class="btn alt danger" data-q="y">Quitter sans récompense</button><button type="button" class="btn alt" data-q="n">Continuer la vidéo ▶</button></div></div></div>';
        document.body.appendChild(o);
        const v = o.querySelector('video'), ld = o.querySelector('.mg-ad-loading'), tm = o.querySelector('.mg-ad-timer'), q = o.querySelector('.mg-ad-quit');
        let closed = false, done = false, started = false, lt = 0, ti = 0, ad = null;
        const end = () => { if (closed) return; closed = true; adBusy = false; clearInterval(ti); try { v.pause(); v.removeAttribute('src'); v.load() } catch (e) { } o.remove() };
        o.querySelector('.mg-ad-x').onclick = () => { if (done) { end(); return } v.pause(); q.classList.add('on') };
        o.querySelector('[data-q=y]').onclick = () => { end(); say('Publicité fermée avant la fin : aucune récompense.') };
        o.querySelector('[data-q=n]').onclick = () => { q.classList.remove('on'); v.play().catch(() => { }) };
        try {
            const res = await fetch(VAST_URL); ad = vast(await res.text()); if (!ad) throw 0; if (closed) return;
            v.src = ad.v;
            v.addEventListener('playing', () => { ld.style.display = 'none'; if (started) return; started = true; ad.im.forEach(fire); ad.st.forEach(fire); ti = setInterval(() => { if (closed || !v.duration) return; const r = Math.max(0, Math.ceil(v.duration - v.currentTime)); tm.textContent = r > 0 ? '⏱ ' + r + 's' : '✓' }, 500) });
            v.addEventListener('timeupdate', () => { if (v.currentTime - lt > 1.5) v.currentTime = lt; else lt = Math.max(lt, v.currentTime) });
            v.addEventListener('click', () => { if (v.paused) { v.play().catch(() => { }); return } if (ad.ck) window.open(ad.ck, '_blank', 'noopener') });
            v.addEventListener('error', () => { if (closed) return; end(); say('Impossible de lire la publicité.') });
            v.addEventListener('ended', () => { done = true; ad.co.forEach(fire); end(); say('Publicité validée ! Retour dans la partie.', 1); hook(); fn() });
            try { await v.play() } catch (e) { ld.textContent = 'Touche la vidéo pour lancer' }
        }
        catch (e) { end(); say('Publicité indisponible pour le moment.') }
    };
    const revive = () => { if (rv || st !== 'dead') return; rv = true; shut('msg'); wr = null; S.revive(); shut('end'); shown = -1; bt = -1; set('playing'); run() };
    const nav = () => { location.href = '../../index.html' };
    const FB = 'viper', TOP = 10, SL = Array.from({ length: TOP }, (_, i) => 'rank_' + (i + 1)), okv = v => Number.isInteger(v) && v > 0, SEP = '\u001f', ML = 37, blank = () => ({ v: null, p: null, n: null, m: '', t: 0 }), wt = (ms, v) => new Promise(r => setTimeout(() => r(v), ms));
    let fb = null, nt = null, posted = 0;
    const ready = Promise.all([import('../../../js/firebaseWrk.js'), import('../../../js/network.js')]).then(m => { fb = m[0]; nt = m[1] }, () => { });
    const parse = r => { if (!r || typeof r !== 'object' || !okv(r.value)) return blank(); const raw = typeof r.message === 'string' ? r.message : '', k = raw.indexOf(SEP); return { v: r.value, p: typeof r.id === 'string' && r.id ? r.id.slice(0, 32) : null, n: (k >= 0 ? raw.slice(0, k) : raw).slice(0, 12), m: k >= 0 ? raw.slice(k + 1, k + 1 + ML) : '', t: typeof r.timestamp === 'number' ? r.timestamp : 0 } };
    const enc = (n, m) => String(n || '').slice(0, 12) + SEP + m;
    const online = async () => { try { return nt ? !!(await Promise.resolve(nt.checkRealConnection())) : false } catch (e) { return false } };
    const load = async () => { if (!fb) return { ok: false, rows: [] }; let f = 0; const rows = await Promise.all(SL.map(async k => { try { return parse(await fb.getFirebaseRecordData(FB, k)) } catch (e) { f++; return blank() } })); return { ok: f < TOP, rows } };
    const submit = async (n, p, sc) => {
        try {
            await ready; if (!fb || !okv(sc) || !(await Promise.race([online(), wt(2500, false)]))) return { f: 1 };
            const c = await load(); if (!c.ok) return { f: 1 };
            const ex = c.rows.find(r => r.v !== null && r.p === p); if (ex && ex.v >= sc) return { w: false };
            const l = c.rows.filter(r => r.v !== null && r.p !== p), e = { v: sc, p, n, m: ex ? ex.m : '', t: Date.now() }; l.push(e); l.sort((a, b) => b.v - a.v); l.length = Math.min(l.length, TOP);
            const rk = l.indexOf(e) + 1; if (!rk) return { w: false };
            for (let i = 0; i < TOP; i++) { const x = l[i], o = c.rows[i]; if (!x || x.v === o.v && x.p === o.p && x.n === o.n && x.m === o.m) continue; if ((await fb.setFirebaseLeaderboard(FB, SL[i], { value: x.v, message: enc(x.n, x.m), id: x.p || '', timestamp: x.t || Date.now() })) !== true) return { f: 1 } }
            return { w: true, r: rk, m: e.m }
        } catch (e) { return { f: 1 } }
    };
    const setMsg = async (n, p, sc, m) => {
        try {
            await ready; if (!fb || !(await Promise.race([online(), wt(2500, false)]))) return { f: 1 };
            const c = await load(); if (!c.ok) return { f: 1 }; const i = c.rows.findIndex(r => r.v === sc && r.p === p); if (i < 0) return { f: 1 };
            if (c.rows[i].m === m) return { w: true };
            return (await fb.setFirebaseLeaderboard(FB, SL[i], { value: sc, message: enc(n, m), id: p, timestamp: c.rows[i].t || Date.now() })) === true ? { w: true } : { f: 1 }
        } catch (e) { return { f: 1 } }
    };
    const mi = $('recordMsgInput'), sb = $('saveRecordMsgBtn'), wc = $('recordCharCounter'), wx = $('wrText'); let wr = null;
    const sendMsg = async () => {
        const w = wr, m = mi.value.trim().slice(0, ML); if (!w || sb.disabled) return; if (m === w.m) { shut('msg'); return }
        sb.disabled = true; sb.textContent = 'Enregistrement...'; const x = await Promise.race([setMsg(w.n, w.p, w.l, m), wt(8000, null)]); if (wr !== w) return;
        if (x && x.w) { w.m = m; shut('msg'); say('Message enregistré !', 1) } else { sb.disabled = false; sb.textContent = 'Sauvegarder'; say('Message non enregistré (connexion ?).') }
    };
    $('msgClose').onclick = () => shut('msg'); sb.onclick = sendMsg; mi.addEventListener('input', () => { wc.textContent = mi.value.length + '/' + ML }); mi.addEventListener('keydown', e => { if (e.key === 'Enter') sendMsg() });
    const post = async () => {
        const l = S.max | 0, n = S.nm[0], q = K.pid(), p = posted; if (l <= p) return; posted = l;
        const x = await Promise.race([submit(n, q, l), wt(8000, null)]);
        if (!x || x.f) { if (posted === l) posted = p; return }
        if (x.w && st === 'dead' && l === (S.max | 0)) { const e = $('eWr'); e.textContent = x.r === 1 ? '🌍 Record mondial !' : '🏆 Classement mondial : n°' + x.r; e.hidden = false; wr = { l, n, p: q, m: x.m }; wx.textContent = x.r === 1 ? 'Tu as battu le record mondial. Laisse un message pour l’histoire :' : 'Tu entres au classement (n°' + x.r + '). Laisse un message :'; mi.value = x.m; wc.textContent = x.m.length + '/' + ML; sb.disabled = false; sb.textContent = 'Sauvegarder'; open('msg') }
    };
    const rl = $('rankList'), rm = $('rankMe'), rs = $('rankSep'), rt = $('rankStatus');
    const mk = p => { const w = document.createElement('div'); w.className = 'rank-row'; w.innerHTML = '<span class="rk"></span><span class="rv"></span><span class="rm"></span>'; p.appendChild(w); return w };
    const rr = Array.from({ length: TOP }, () => mk(rl)), me = mk(rm);
    const setR = (w, k, v, n, g, m) => { const c = w.children; c[0].textContent = k === 1 ? '🥇' : k === 2 ? '🥈' : k === 3 ? '🥉' : k; c[1].textContent = v === null ? '-' : v; const t = n ? g ? n + ' · « ' + g + ' »' : n : '-'; c[2].textContent = t; c[2].title = t; w.classList.toggle('me', !!m) };
    const fill = (l, o) => {
        let f = false; const n = S.nm[0];
        for (let i = 0; i < TOP; i++) { const r = l ? l[i] : null, m = !!r && r.v !== null && r.p === K.pid(); if (m) f = true; setR(rr[i], i + 1, r ? r.v : null, r ? r.n : null, r ? r.m : '', m) }
        rs.hidden = rm.hidden = f; if (!f) { const b = K.rec(); setR(me, '-', b ? b.l : null, n, '', true) }
        rt.textContent = o === null ? 'Synchronisation...' : o ? 'À jour (Cloud)' : 'Hors ligne ou indisponible'
    };
    const openRank = async () => {
        pause(); fill(null, null); open('rank'); await ready;
        if (!(await Promise.race([online(), wt(2500, false)]))) { if (ov('rank').classList.contains('open')) fill(null, false); return }
        const t = await Promise.race([load(), wt(5000, null)]); if (!ov('rank').classList.contains('open')) return;
        if (!t || !t.ok) { fill(null, false); return } fill(t.rows, true)
    };
    const lb = $('lb'); lb.innerHTML = '<div><i></i><span></span><b></b></div>'.repeat(11); const rows = lb.children;
    const board = () => {
        const n = S.rank(), o = S.ord; let r = 0; while (r < n && o[r]) r++;
        for (let k = 0; k < 11; k++) { const w = rows[k], j = k < 10 ? k : r; if (j >= n || k > 9 && r < 10) { w.style.display = 'none'; continue } w.style.display = ''; const q = o[j], c = w.children; w.className = q ? '' : 'me'; c[0].textContent = j + 1; c[1].textContent = S.nm[q]; c[2].textContent = S.Ln[q] | 0 }
    };
    const loop = ts => {
        if (st !== 'playing') return; const dt = last ? Math.min((ts - last) / 1000, .05) : 0; last = ts; S.step(dt, I); R.draw(); if (S.t - bt > .25 || S.t < bt) { bt = S.t; board() }
        const n = S.len | 0; if (n !== shown) { shown = n; lenV.textContent = n }
        if (S.over) { die(); return } raf = requestAnimationFrame(loop)
    };
    const run = () => { last = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(loop) };
    const start = () => { K.pid(); shut('msg'); wr = null; rv = false; posted = 0; name = nameIn.value.trim().slice(0, 12); if (name) K.setName(name); disarm(); S.reset(name || 'Joueur'); shown = -1; bt = -1;['start', 'pause', 'end', 'rules'].forEach(shut); set('playing'); if (document.activeElement) document.activeElement.blur(); R.draw(); run() };
    const die = () => { rv = false; set('dead'); const l = S.max | 0, nr = K.save(l, S.t), r = K.rec(); $('eLen').textContent = l; $('eTime').textContent = fmt(S.t); $('eRec').textContent = r ? r.l + ' · ' + fmt(r.t) : '–'; $('eKills').textContent = S.kills; $('eKill').textContent = S.killer || 'Bord'; $('newRec').hidden = !nr; $('eWr').hidden = true; shut('msg'); wr = null; rvBtn.style.display = ''; open('end'); post() };
    const pause = () => { if (st !== 'playing') return; cancelAnimationFrame(raf); set('paused'); disarm(); open('pause') };
    const resume = () => { if (st !== 'paused') return; shut('pause'); set('playing'); run() };
    rvBtn.onclick = () => { if (!rv && st === 'dead') adWatch(revive) }; $('playBtn').onclick = start; $('againBtn').onclick = start; $('resumeBtn').onclick = resume; $('pauseBtn').onclick = pause;
    arm($('restartBtn'), start); $('menuBtn').onclick = nav; $('backBtn').onclick = e => { e.preventDefault(); nav(); };
    $('rulesBtn').onclick = () => { pause(); open('rules') }; $('rulesClose').onclick = () => shut('rules'); $('rankBtn').onclick = openRank; $('rankClose').onclick = () => shut('rank');
    addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (ov('msg').classList.contains('open')) shut('msg'); else if (ov('rank').classList.contains('open')) shut('rank'); else if (ov('rules').classList.contains('open')) shut('rules'); else if (st === 'playing') pause(); else if (st === 'paused') resume() });
    document.addEventListener('visibilitychange', () => { if (document.hidden) pause() });
    addEventListener('resize', () => { R.resize(); if (st !== 'playing') R.draw() });
    nameIn.addEventListener('input', () => { const v = nameIn.value.trim().slice(0, 12); if (v) K.setName(v) });
    addEventListener('DOMContentLoaded', () => { R = V.render; nameIn.value = K.name(); S.reset(K.name()); R.draw() })
})(window.V);
