(V => {
    const cv = document.getElementById('c'), ctx = cv.getContext('2d'), TAU = Math.PI * 2, s = V.sim, A = s.R, G = 120, GL = 240;
    const OC = ['#c4f7ff', '#a8f0ff', '#d8fbff', '#94e9f7', '#b9f3fc', '#cdf9ff'];
    const BODY = ['#14c85a', '#25d466', '#38df72', '#4be87f', '#62f08d', '#7af79c', '#93fbad', '#abfdbf'];
    const HU = [88, 102, 118, 162, 176, 190];
    const spr = c => { const k = document.createElement('canvas'); k.width = k.height = 64; const g = k.getContext('2d'); g.shadowColor = c; g.shadowBlur = 22; g.fillStyle = c; g.beginPath(); g.arc(32, 32, 8, 0, TAU); g.fill(); return k };
    const hc = h => 'hsl(' + h + ',36%,54%)', OS = OC.map(spr), HS = spr('#4dff88'), BG = HU.map(h => spr(hc(h))), HC = HU.map(hc), BS = HU.map(h => [0, 1, 2].map(b => 'hsl(' + h + ',26%,' + (34 + b * 6) + '%)'));
    let W = 0, H = 0, dpr = 1, sc = 1;
    const bd = (i, nb, cols, st, x, y, hw, hh) => {
        const n = Math.min(s.Ln[i] | 0, s.Cn[i] + 1), hr = s.Hr[i], B = i * s.CAP, T = s.Tp[i], hx = s.hx, hy = s.hy, M = s.M;
        for (let b = nb - 1; b >= 0; b--) {
            const lo = Math.max(1, (b * n / nb) | 0), hi = ((b + 1) * n / nb) | 0; ctx.fillStyle = cols[b]; ctx.beginPath();
            for (let j = lo; j < hi; j += st) { const k = B + ((T - (j - 1)) & M), px = hx[k], py = hy[k], r = hr * (1 - .35 * j / n); if (i && (px < x - hw - r || px > x + hw + r || py < y - hh - r || py > y + hh + r)) continue; ctx.moveTo(px + r, py); ctx.arc(px, py, r, 0, TAU) } ctx.fill()
        }
    };
    const eyes = (x, y, a, hr) => {
        const ca = Math.cos(a), sa = Math.sin(a);
        for (let q = -1; q <= 1; q += 2) {
            const ex = x + ca * hr * .35 - sa * hr * .5 * q, ey = y + sa * hr * .35 + ca * hr * .5 * q; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex, ey, hr * .27, 0, TAU); ctx.fill();
            ctx.fillStyle = '#04120a'; ctx.beginPath(); ctx.arc(ex + ca * hr * .1, ey + sa * hr * .1, hr * .13, 0, TAU); ctx.fill()
        }
    };
    const R = V.render = {
        resize() { W = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio || 1, 2); cv.width = W * dpr | 0; cv.height = H * dpr | 0; sc = Math.max(.5, Math.min(1.6, Math.min(W, H) / 520)) },
        draw() {
            const z = sc * s.zoom, hw = W / 2 / z, hh = H / 2 / z, x = s.x, y = s.y, hd = Math.hypot(hw, hh);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = '#02040a'; ctx.fillRect(0, 0, W, H);
            ctx.setTransform(dpr * z, 0, 0, dpr * z, dpr * (W / 2 - x * z), dpr * (H / 2 - y * z));
            ctx.fillStyle = '#060a10'; ctx.beginPath(); ctx.arc(0, 0, A, 0, TAU); ctx.fill(); ctx.save(); ctx.clip();
            ctx.beginPath(); for (let g = Math.floor((x - hw) / G) * G; g <= x + hw; g += G) { ctx.moveTo(g, y - hh); ctx.lineTo(g, y + hh) }
            for (let g = Math.floor((y - hh) / G) * G; g <= y + hh; g += G) { ctx.moveTo(x - hw, g); ctx.lineTo(x + hw, g) }
            ctx.lineWidth = 1 / z; ctx.strokeStyle = 'rgba(93,255,122,.05)'; ctx.stroke(); ctx.restore();
            ctx.beginPath(); ctx.arc(0, 0, A, 0, TAU); ctx.lineWidth = 36; ctx.strokeStyle = 'rgba(255,77,109,.16)'; ctx.stroke(); ctx.lineWidth = 5; ctx.strokeStyle = '#ff4d6d'; ctx.stroke();
            for (let i = 0; i < s.MO; i++) {
                if (!s.oa[i]) continue; s.fit(i); const ox = s.ox[i], oy = s.oy[i]; if (ox < x - hw - 30 || ox > x + hw + 30 || oy < y - hh - 30 || oy > y + hh + 30) continue;
                const dx = ox - x, dy = oy - y, d2 = dx * dx + dy * dy, c = s.oc[i], r = 3 + s.ov[i] * 1.2;
                if (d2 < GL * GL) { ctx.globalAlpha = 1 - Math.sqrt(d2) / GL; ctx.drawImage(OS[c], ox - r * 4, oy - r * 4, r * 8, r * 8); ctx.globalAlpha = 1 }
                ctx.fillStyle = OC[c]; ctx.beginPath(); ctx.arc(ox, oy, r, 0, TAU); ctx.fill()
            }
            for (let i = 1; i < s.NS; i++) {
                if (!s.Al[i]) continue; const bx = s.X[i], by = s.Y[i], hr = s.Hr[i], c = s.Cl[i], dx = bx - x, dy = by - y, d = Math.sqrt(dx * dx + dy * dy);
                if (d - s.Ln[i] * s.SP - hr > hd) continue; bd(i, 3, BS[c], d > hd * 1.3 ? 2 : 1, x, y, hw, hh);
                if (d - hr < hd) {
                    const nr = d < hd * .7; if (nr) { ctx.globalAlpha = s.Bo[i] ? .9 : .55; ctx.drawImage(BG[c], bx - hr * 3, by - hr * 3, hr * 6, hr * 6); ctx.globalAlpha = 1 }
                    ctx.fillStyle = HC[c]; ctx.beginPath(); ctx.arc(bx, by, hr, 0, TAU); ctx.fill(); if (nr) eyes(bx, by, s.A[i], hr)
                }
            }
            const hr = s.hr; bd(0, 8, BODY, 1, x, y, hw, hh);
            ctx.globalAlpha = s.boost ? .9 : .55; ctx.drawImage(HS, x - hr * 3, y - hr * 3, hr * 6, hr * 6); ctx.globalAlpha = 1;
            ctx.fillStyle = '#4dff88'; ctx.beginPath(); ctx.arc(x, y, hr, 0, TAU); ctx.fill(); eyes(x, y, s.a, hr)
        }
    };
    R.resize()
})(window.V = window.V || {});
