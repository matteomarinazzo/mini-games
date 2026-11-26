import * as N from './net.js';
const H = 16, NP = .1, KEY = 'dont-touch-red', NK = 'mg_player_name', $ = id => document.getElementById(id);
const qs = new URLSearchParams(location.search), MULTI = qs.get('mode') === 'multi', CODE = N.code(qs.get('room'));
const cv = $('cv'), ctx = cv.getContext('2d'), isT = matchMedia('(pointer:coarse)').matches;
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const mb = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const HEX = ['#ffd166', '#4cc9f0', '#b388ff', '#ff9f1c', '#2ee6a6', '#f72585', '#8d99ff', '#e0e0e0'], rgbOf = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16) / 255);
const rgbs = (c, k) => `rgb(${c.map(v => Math.min(255, Math.round(v * k * 255))).join(',')})`;
const A_ = v => Array.isArray(v) ? v : (v && typeof v === 'object' ? Object.values(v) : []);
const keys = {}, mv = { x: 0, y: 0 };
let fw = 0, sv = 0, ms = 0, ph = 0, W = 1, Hc = 1, F = 1, cam = {}, P, yaw, pitch, sc, tm, hz, sn, started, paused, ended, jb = false, ls = null, rs = null, md = null;
let seats = [], me = 0, SEED = 0, startAt = 0, room = null, zc = {}, rn = Math.random, hT = 0, dl = 0, alive = true, dd = [], dLocal = null, rem = [], poses = [], specT = -1, sYaw = 0, lastSend = 0, pk = 0, ddT = 0, hbT = null, unsub = null, hud = { tm: 30, sc: 0 }, lastSc = -1, pvx = 0, pvz = 0, mZone = null, advK = -1;

function fit() {
    const r = $('stage').getBoundingClientRect(), d = devicePixelRatio || 1;
    W = r.width; Hc = r.height; cv.width = W * d; cv.height = Hc * d;
    ctx.setTransform(d, 0, 0, d, 0, 0); F = W * .8;
}
new ResizeObserver(fit).observe($('stage'));

const size = n => Math.max(1, 3 - (n >> 1));
function rz(h, o, r) {
    let x, z, i = 0;
    const g = () => -H + 2 * (r() * (H - h + 1) | 0) + h; do { x = g(); z = g(); } while (o && Math.hypot(x - o.x, z - o.z) < 14 && ++i < 60);
    return { x, z, h };
}
// Zones de chaque joueur : suite déterministe (graine + siège), donc calculable par tous (spectateurs inclus). Retourne [A, B] pour le score k.
function zn(s, k) {
    const z = zc[s] || (zc[s] = { r: MULTI ? mb(SEED + s * 7919 + 1) : Math.random, a: [{ x: 0, z: 0, h: 2 }] });
    while (z.a.length <= k + 1) { const n = z.a.length - 1; z.a.push(rz(size(n), z.a[n], z.r)); }
    return [z.a[k], z.a[k + 1]];
}
function initZone0() {
    const a = { x: 0, z: 0, h: 2 }, b = rz(size(0), a, mb(SEED + 1));
    mZone = { k: 0, a, b, dl: startAt + 30000 }; advK = -1;
}
function applyZone(z) {
    if (!z || !A_(z.a).length || !A_(z.b).length) return;
    const za = A_(z.a).map(Number), zb = A_(z.b).map(Number);
    mZone = { k: +z.k || 0, a: { x: za[0], z: za[1], h: za[2] }, b: { x: zb[0], z: zb[1], h: zb[2] }, dl: +z.dl || (startAt + 30000) };
    dl = mZone.dl;
}
const lv = () => MULTI ? Math.floor(hT / 8) : sc;
function reset() {
    zc = {}; hz = []; sn = 1; hT = 0; sc = 0; tm = 30; alive = true; started = ended = paused = false; fw = sv = ms = ph = 0; dLocal = null; specT = -1; lastSc = -1;
    rn = MULTI ? mb(SEED) : Math.random;
    const a = me * Math.PI / 4;
    P = { x: MULTI ? 1.2 * Math.cos(a) : 0, y: 0, z: MULTI ? 1.2 * Math.sin(a) : 0, vy: 0 };
    if (MULTI) initZone0();
    const B = MULTI ? mZone.b : zn(me, 0)[1];
    yaw = Math.atan2(B.x - P.x, B.z - P.z); pitch = .35;
    if (MULTI) dl = mZone.dl;
    $('info').textContent = MULTI ? '' : (isT ? 'Touche pour jouer' : 'Clique pour jouer');
}

const inZ = z => Math.abs(P.x - z.x) <= z.h && Math.abs(P.z - z.z) <= z.h;
function inQ(q, x, z) {
    let s = 0;
    for (let i = 0; i < 4; i++) {
        const a = q[i], b = q[(i + 1) % 4], c = (b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]);
        if (c) { if (s && (c > 0) != (s > 0)) return false; s = c; }
    }
    return s !== 0;
}
function mk() {
    const t = rn() * 4 | 0, d = rn() < .5 ? -1 : 1, sw = t == 1 || t > 1 && rn() < .5;
    const c = (rn() * 2 - 1) * H * .7, s = -(H + (t == 2 ? 2.5 : 1)) * d;
    return { t, d, age: 0, sp: Math.min(12, 3.5 + .5 * lv()), sw, s, cx: sw ? d * H : c, cz: sw ? c : d * H };
}
const mo = h => h.age * h.sp;
const ex = h => h.t < 3 ? Math.abs(h.s + h.d * mo(h)) > H + (h.t == 2 ? 2.5 : 1) : mo(h) * .8 - 2 > 2 * H * Math.SQRT2;
function quads(h) {
    const m = mo(h), p = h.s + h.d * m, o = [];
    const Q = (...a) => {
        const q = a.map(([u, v]) => (h.sw ? [v, u] : [u, v]).map(c => cl(c, -H, H)));
        const area2 = Math.abs((q[2][0] - q[0][0]) * (q[3][1] - q[1][1]) - (q[2][1] - q[0][1]) * (q[3][0] - q[1][0]));
        if (area2 > 1e-4) o.push(q);
    };
    if (h.t < 2) {
        Q([-H, p - 1], [H, p - 1], [H, p + 1], [-H, p + 1]);
    } else if (h.t == 2) {
        for (let u = -H; u < H; u++) {
            const a = p + 1.5 * Math.sin(u * .9), b = p + 1.5 * Math.sin(u * .9 + .9);
            Q([u, a - 1], [u + 1, b - 1], [u + 1, b + 1], [u, a + 1]);
        }
    } else {
        const r = m * .8, r0 = Math.max(0, r - 2), pt = (q, a) => [h.cx + q * Math.cos(a), h.cz + q * Math.sin(a)];
        for (let i = 0; i < 32; i++) {
            const a = i * Math.PI / 16, b = a + Math.PI / 16;
            Q(pt(r0, a), pt(r0, b), pt(r, b), pt(r, a));
        }
    }
    return o;
}
function hstep(dt) {
    for (const h of hz) h.age += dt;
    hz = hz.filter(h => !ex(h));
    if ((sn -= dt) <= 0) { sn = Math.max(.7, 2.2 - .1 * lv()); hz.push(mk()); }
}

function update(dt) {
    if (MULTI) tickMulti(dt);
    if (!started) return;
    if (!MULTI) { tm -= dt; hstep(dt); }
    if (!alive) return;
    if (MULTI) tm = (dl - N.serverNow()) / 1000;
    let f = mv.y + (keys.up ? 1 : 0) - (keys.dn ? 1 : 0), s = mv.x + (keys.rt ? 1 : 0) - (keys.lf ? 1 : 0);
    const l = Math.hypot(f, s); if (l > 1) { f /= l; s /= l; }
    const sy = Math.sin(yaw), cy = Math.cos(yaw);
    pvx = (sy * f + cy * s) * 7; pvz = (cy * f - sy * s) * 7;
    P.x = cl(P.x + (sy * f + cy * s) * 7 * dt, -H + .4, H - .4);
    P.z = cl(P.z + (cy * f - sy * s) * 7 * dt, -H + .4, H - .4);
    const mg = Math.hypot(f, s);
    const kk = Math.min(1, 10 * dt); fw += (f - fw) * kk; sv += (s - sv) * kk; ms += (mg - ms) * kk; ph += dt * ms * 11 * (fw < -.1 ? -1 : 1);
    if ((keys.sp || jb) && P.y == 0) P.vy = 9.2;
    P.vy -= 24 * dt; P.y += P.vy * dt;
    if (P.y <= 0) { P.y = 0; P.vy = 0; }
    let [A, B] = MULTI ? [mZone.a, mZone.b] : zn(me, sc);
    if (MULTI) {
        if (sc <= mZone.k && inZ(B)) {
            sc = mZone.k + 1;
            lastSend = 0;   // notifie l'hôte immédiatement
        } else if (tm <= 0 && sc <= mZone.k) return die('Temps écoulé');
    } else {
        if (inZ(B)) { sc++; [A, B] = zn(me, sc); tm = Math.max(12, 30 - 2 * sc); }
        else if (tm <= 0) return die('Temps écoulé');
    }
    if (!inZ(A) && !inZ(B) && P.y < .5 && hz.some(h => quads(h).some(q => inQ(q, P.x, P.z)))) die('Touché par le rouge');
}

// ── Multijoueur ──
const upd = u => {
    try {
        if (!N.F.cfg || !N.F.cfg.database) return;
        Promise.resolve(N.F.cfg.getUpdate()(N.F.cfg.getRef()(N.F.cfg.database, `rooms/${N.gameIdOf(CODE)}`), u)).catch(() => { });
    } catch (e) { /* ignore */ }
};
const updMe = u => {
    try {
        if (!N.F.cfg || !N.F.cfg.database || !N.F.uid) return;
        Promise.resolve(N.F.cfg.getUpdate()(N.F.cfg.getRef()(N.F.cfg.database, `rooms/${N.gameIdOf(CODE)}/players/${N.F.uid}`), u)).catch(() => { });
    } catch (e) { /* ignore */ }
};
function syncReplayBtn() {
    if (!MULTI) { $('endNewBtn').hidden = false; $('endNewBtn').disabled = false; $('endNewBtn').textContent = 'Rejouer'; return; }
    const canHost = room && room.leaderId === N.F.uid;
    const enough = Object.keys((room && room.players) || {}).length >= 2;
    $('endNewBtn').hidden = false;
    $('endNewBtn').disabled = !canHost || !enough;
    $('endNewBtn').textContent = !enough ? 'Adversaire parti' : (canHost ? 'Rejouer' : 'En attente de l’hôte…');
}
function bye() { N.clearSavedRoom(); clearInterval(hbT); if (unsub) unsub(); location.href = 'index.html'; }
function calcDead() {
    dd = seats.map((s, i) => {
        if (i === me && dLocal !== null) return dLocal;
        const p = room && room.players && room.players[s.u];
        if (!p) return startAt;
        if (typeof p.dead === 'number') return p.dead;
        if (p.away || N.isOffline(p)) return p.lastSeen || startAt;
        return null;
    });
}
function onRoom(d) {
    if (!d || !d.players || !d.players[N.F.uid]) return bye();
    room = d;
    if (!seats.length) {
        const sl = A_(d.seats); if (!sl.length || !d.startAt) return;
        seats = sl.map(s => ({ u: s.u, n: String(s.n || 'Joueur') }));
        me = seats.findIndex(s => s.u === N.F.uid); if (me < 0) return bye();
        SEED = +d.seed || 1; startAt = +d.startAt; reset(); calcDead();
        if (d.zone) applyZone(d.zone);
        else if (d.leaderId === N.F.uid) upd({ zone: { k: 0, a: [mZone.a.x, mZone.a.z, mZone.a.h], b: [mZone.b.x, mZone.b.z, mZone.b.h], dl: mZone.dl } });
        if (d.players[N.F.uid].away) updMe({ away: false, lastSeen: N.ts() });
        N.saveRoom(CODE);
    } else if (d.state === 'playing' && d.startAt && +d.startAt !== startAt) {
        $('endOverlay').classList.remove('open');
        rem = []; poses = []; dd = []; lastSend = 0;
        SEED = +d.seed || 1; startAt = +d.startAt; reset(); calcDead();
        if (d.zone) applyZone(d.zone);
    } else if (d.zone && (!mZone || (+d.zone.k || 0) > mZone.k)) {
        applyZone(d.zone);
    }
    if (seats.length) calcDead();
    if (ended) syncReplayBtn();
    const mine = d.players[N.F.uid];
    if (typeof mine.dead === 'number' && alive) { alive = false; dLocal = mine.dead; sYaw = yaw; }
    seats.forEach((s, i) => {
        if (i === me) return;
        const p = d.players[s.u], ps = p && A_(p.ps).map(Number);
        if (!ps || ps.length < 14 || !ps.every(isFinite)) return;
        const r = rem[i] || (rem[i] = { s: null, k: -1, ph: 0, base: undefined, d: null });
        if (ps[9] > r.k) {
            r.k = ps[9]; r.s = ps;
            const dl2 = N.serverNow() - ps[10];
            r.base = r.base === undefined ? dl2 : r.base + (dl2 - r.base) * (dl2 < r.base ? .5 : .05);
        }
    });
}
function tickMulti(dt) {
    if (!seats.length) return;
    const now = N.serverNow(), T = (now - startAt) / 1000;
    if (!started && !ended) {
        if (T >= 0) { started = true; $('info').textContent = ''; } else $('info').textContent = 'Départ dans ' + Math.ceil(-T);
    }
    if (started) { let n = 0; while (hT + 1 / 60 <= T && n++ < 6000) { hstep(1 / 60); hT += 1 / 60; } }
    if ((ddT -= dt) <= 0) { ddT = .5; calcDead(); }
    seats.forEach((_, i) => {   // joueurs distants : dernier échantillon + extrapolation légère + lissage sans rebond
        const r = rem[i];
        if (i === me || dd[i] !== null || !r || !r.s) { poses[i] = null; return; }
        const v = r.s, age = cl((now - v[10] - r.base) / 1000, 0, .18);
        const tx = cl(v[0] + v[11] * age, -H + .4, H - .4), tz = cl(v[2] + v[12] * age, -H + .4, H - .4);
        const ty = v[1] > 0 || v[13] > 0 ? Math.max(0, v[1] + v[13] * age - 12 * age * age) : 0;
        let d = r.d;
        if (!d || Math.hypot(tx - d.x, tz - d.z) > 6) d = r.d = { x: tx, y: ty, z: tz, yaw: v[3], ms: v[4], fw: v[5], sv: v[6] };
        else {
            const k = 1 - Math.exp(-22 * dt), k2 = 1 - Math.exp(-35 * dt);
            d.x += (tx - d.x) * k; d.z += (tz - d.z) * k; d.y += (ty - d.y) * k2;
            d.yaw += wrap(v[3] - d.yaw) * k; d.ms += (v[4] - d.ms) * k; d.fw += (v[5] - d.fw) * k; d.sv += (v[6] - d.sv) * k;
        }
        r.ph += dt * d.ms * 11 * (d.fw < -.1 ? -1 : 1);
        poses[i] = { x: d.x, y: d.y, z: d.z, yaw: d.yaw, ms: d.ms, fw: d.fw, sv: d.sv, sc: v[7] | 0, tl: v[8] - (now - v[10] - r.base) / 1000, ph: r.ph };
    });
    if (!alive) {   // spectateur : suit un joueur encore en vie, change quand il est éliminé
        if (specT < 0 || specT === me || dd[specT] !== null) {
            const al = seats.map((_, i) => i).filter(i => i !== me && dd[i] === null), nx = al.find(i => i > specT) ?? al[0];
            specT = nx === undefined ? -1 : nx;
            if (!ended) $('info').textContent = specT >= 0 ? 'Éliminé · Tu regardes ' + seats[specT].n : 'Éliminé';
        }
        const sp = poses[specT]; if (sp) sYaw += wrap(sp.yaw - sYaw) * (1 - Math.exp(-10 * dt));
    }
    if (alive && performance.now() - lastSend > 50) {
        lastSend = performance.now();
        const q = x => Math.round(x * 100) / 100;
        updMe({ ps: [q(P.x), q(P.y), q(P.z), q(yaw), q(ms), q(fw), q(sv), sc, q(tm), ++pk, Math.round(N.serverNow()), q(pvx), q(pvz), q(P.vy)] });
    }
    if (started && !ended && mZone && room && room.leaderId === N.F.uid && advK !== mZone.k) {
        const aliveIds = seats.map((_, i) => i).filter(i => dd[i] === null);
        const scoreOf = i => i === me ? sc : (rem[i] && rem[i].s ? (rem[i].s[7] | 0) : 0);
        if (aliveIds.length > 1 && (aliveIds.every(i => scoreOf(i) > mZone.k) || (now >= mZone.dl + 500 && aliveIds.some(i => scoreOf(i) > mZone.k)))) {
            advK = mZone.k;
            const nextK = mZone.k + 1, nextA = mZone.b, nextB = rz(size(nextK), nextA, Math.random);
            const nextTm = Math.max(12, 30 - 2 * nextK);
            const nextZ = { k: nextK, a: [nextA.x, nextA.z, nextA.h], b: [nextB.x, nextB.z, nextB.h], dl: Math.round(now + nextTm * 1000) };
            applyZone(nextZ);
            upd({ zone: nextZ });
        }
    }
    if (started && !ended && seats.length > 1 && dd.filter(x => x === null).length <= 1) {
        ended = true; document.exitPointerLock?.();
        if (room && room.leaderId === N.F.uid) upd({ state: 'ended' });
        setTimeout(showEndMulti, 1200);
    }
}
const fmt = s => { s = Math.max(0, s); return `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`; };
function showEndMulti() {
    calcDead();
    const mx = Math.max(startAt, ...dd.filter(x => x !== null));
    const rows = seats.map((s, i) => ({ i, n: s.n, d: dd[i] })).sort((a, b) => (b.d === null) - (a.d === null) || (b.d ?? 0) - (a.d ?? 0) || a.i - b.i);
    const n = rows.length, mine = rows.findIndex(r => r.i === me) + 1;
    $('endTitle').textContent = mine === 1 ? 'Victoire !' : 'Éliminé'; $('endTitle').classList.toggle('bad', mine !== 1);
    $('endScore').textContent = `${mine}/${n}`;
    $('endBest').textContent = 'Ton temps : ' + fmt(((rows[mine - 1].d ?? mx) - startAt) / 1000); $('endWorld').textContent = '';
    $('endRank').replaceChildren(...rows.map((r, k) => {
        const e = document.createElement('div'); e.className = 'rk-row' + (r.i === me ? ' me' : '');
        const dot = document.createElement('i'); dot.className = 'rk-dot'; dot.style.background = HEX[r.i % 8];
        const a = document.createElement('b'); a.className = 'rk-pos'; a.textContent = `${k + 1}/${n}`;
        const b = document.createElement('span'); b.className = 'rk-name'; b.textContent = r.n;
        const c = document.createElement('span'); c.className = 'rk-time'; c.textContent = fmt(((r.d ?? mx) - startAt) / 1000);
        e.append(a, dot, b, c); return e;
    }));
    syncReplayBtn();
    $('endOverlay').classList.add('open');
}
async function leave() {
    if (MULTI && N.F.uid) {
        clearInterval(hbT); if (unsub) unsub(); unsub = null;
        if (alive && started && !ended) updMe({ dead: N.serverNow(), sc });
        try { await Promise.race([N.leaveRoom(CODE, !ended), new Promise(r => setTimeout(r, 2500))]); } catch (e) { /* ok */ }
        N.clearSavedRoom();
    }
    location.href = 'index.html';
}

async function world(v) {
    try {
        const net = await import('../../../js/network.js');
        if (!(await net.checkRealConnection())) return null;
        const cfg = await import('../../../js/config/firebase-config.js');
        if (!(await cfg.firebaseReady) || !cfg.auth.currentUser) return null;
        const uid = cfg.auth.currentUser.uid, path = 'leaderboard/dont_touch_red', R = cfg.getRef();
        const all = await new Promise(res => { const off = cfg.getOnValue()(R(cfg.database, path), s => { off(); res(s.val() || {}); }, () => res({})); });
        let nm = ''; try { nm = localStorage.getItem(NK) || ''; } catch { }
        if (v > ((all[uid] || {}).score || 0)) { await cfg.getUpdate()(R(cfg.database, `${path}/${uid}`), { name: nm || 'Joueur', score: v, ts: Date.now() }); all[uid] = { score: v }; }
        return Math.max(v, ...Object.values(all).map(x => x.score || 0));
    } catch (e) { return null; }
}
function die(r) {
    if (ended || !alive) return;
    md = ls = rs = null; mv.x = mv.y = 0; $('stick').hidden = true;
    if (MULTI) {
        alive = false; dLocal = N.serverNow(); sYaw = yaw;
        updMe({ dead: dLocal, sc }); calcDead();
        return;
    }
    ended = true; document.exitPointerLock?.();
    let b = 0; try { b = +localStorage.getItem(KEY) || 0; } catch { }
    if (sc > b) { b = sc; try { localStorage.setItem(KEY, b); } catch { } }
    $('endTitle').textContent = r; $('endScore').textContent = sc; $('endBest').textContent = 'Record : ' + b; $('endWorld').textContent = ''; $('endRank').replaceChildren();
    $('endOverlay').classList.add('open');
    world(sc).then(v => { if (v != null) $('endWorld').textContent = 'Record mondial : ' + v; });
}

// ── Rendu 3D maison ──
const T = p => {
    const x = p[0] - cam.x, y = p[1] - cam.y, z = p[2] - cam.z;
    return [x * cam.cy - z * cam.sy, x * cam.sy * cam.sp + y * cam.cp + z * cam.cy * cam.sp, x * cam.sy * cam.cp - y * cam.sp + z * cam.cy * cam.cp];
};
function clip(ps) {
    const q = ps.map(T), o = [];
    for (let i = 0; i < q.length; i++) {
        const a = q[i], b = q[(i + 1) % q.length], ia = a[2] >= NP;
        if (ia) o.push(a);
        if (ia != (b[2] >= NP)) { const t = (NP - a[2]) / (b[2] - a[2]); o.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]), NP]); }
    }
    return o.map(v => [W / 2 + v[0] / v[2] * F, Hc / 2 - v[1] / v[2] * F]);
}
function poly(ps, c, st) {
    const o = clip(ps); if (o.length < 3) return;
    ctx.fillStyle = c; ctx.beginPath();
    o.forEach((v, i) => i ? ctx.lineTo(v[0], v[1]) : ctx.moveTo(v[0], v[1]));
    ctx.fill(); if (st) { ctx.strokeStyle = st; ctx.lineWidth = 1; ctx.lineJoin = 'round'; ctx.stroke(); }
}
function seg(a, b, c, w) {
    const o = clip([a, b]); if (o.length < 2) return;
    ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath();
    ctx.moveTo(o[0][0], o[0][1]); ctx.lineTo(o[1][0], o[1][1]); ctx.stroke();
}
const NL = 224, LP = 1 / 7, LC = new Uint8Array(NL * NL);
const LS = [['#8a92a0'], ['#ff2a1a', 'rgba(255,42,26,.22)', '#ffb8a6'], ['#2aa86a', 'rgba(42,168,106,.14)', '#a6edc8'], ['#1fe07f', 'rgba(31,224,127,.26)', '#d0ffe4']];
const lr = (a, b) => [Math.max(0, Math.ceil((a + H) / LP - .5)), Math.min(NL - 1, Math.floor((b + H) / LP - .5))];
function leds(A, B) {
    LC.fill(0);
    for (const h of hz) for (const q of quads(h)) {
        const xs = q.map(v => v[0]), zs = q.map(v => v[1]), [i0, i1] = lr(Math.min(...xs), Math.max(...xs)), [j0, j1] = lr(Math.min(...zs), Math.max(...zs));
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (inQ(q, -H + (i + .5) * LP, -H + (j + .5) * LP)) LC[j * NL + i] = 1;
    }
    [[A, 2], [B, 3]].forEach(([z, k]) => {
        const i0 = Math.round((z.x - z.h + H) / LP), j0 = Math.round((z.z - z.h + H) / LP), n = z.h * 14;
        for (let j = j0; j < j0 + n; j++) for (let i = i0; i < i0 + n; i++) LC[j * NL + i] = k;
    });
    const ps = LS.map(() => [new Path2D(), new Path2D(), new Path2D()]);
    const add = (p, x, y, r) => { if (r < 1.3) p.rect(x - r, y - r, 2 * r, 2 * r); else { p.moveTo(x + r, y); p.arc(x, y, r, 0, 6.2832); } };
    const sycp = cam.sy * cam.cp, cycp = cam.cy * cam.cp, sysp = cam.sy * cam.sp, cysp = cam.cy * cam.sp;
    const minDx = -H - cam.x, maxDx = H - cam.x, maxSyCp = Math.max(minDx * sycp, maxDx * sycp);
    const dy = -cam.y, dySp = -dy * cam.sp, dyCp = dy * cam.cp;
    for (let j = 0; j < NL; j++) {
        const n2 = j % 14; if (n2 == 0 || n2 == 13) continue;
        const dz = -H + (j + .5) * LP - cam.z, baseD = dySp + dz * cycp;
        if (baseD + maxSyCp < .5) continue;
        const rowX = -dz * cam.sy, rowY = dyCp + dz * cysp, rowOff = j * NL;
        for (let i = 0; i < NL; i++) {
            const m = i % 14; if (m == 0 || m == 13) continue;
            const dx = -H + (i + .5) * LP - cam.x, d = dx * sycp + baseD; if (d < .5) continue;
            const px = W / 2 + (dx * cam.cy + rowX) / d * F, py = Hc / 2 - (dx * sysp + rowY) / d * F;
            if (px < -20 || px > W + 20 || py < -20 || py > Hc + 20) continue;
            const k = LC[rowOff + i], r = .046 * F / d, p = ps[k];
            add(p[0], px, py, r); if (k) { add(p[1], px, py, r * 2.2); add(p[2], px, py, r * .45); }
        }
    }
    for (let k = 1; k < 4; k++) { ctx.fillStyle = LS[k][1]; ctx.fill(ps[k][1]); }
    for (let k = 0; k < 4; k++) { ctx.fillStyle = LS[k][0]; ctx.fill(ps[k][0]); }
    for (let k = 1; k < 4; k++) { ctx.fillStyle = LS[k][2]; ctx.fill(ps[k][2]); }
}
// Personnage : torse et tête = vrais volumes (6 faces triées en profondeur, ombrées), membres = capsules. Visible sous tous les angles.
function fig(f, c) {
    const air = f.y > .05, ps = [], { ms, fw, sv, ph } = f, sy = Math.sin(f.yaw), cy = Math.cos(f.yaw);
    const hu = .8 - .1 * ms + Math.abs(Math.sin(ph)) * .06 * ms + Math.sin(Date.now() / 450) * .012 * (1 - ms), lean = .12 * Math.max(0, fw) + (air ? .08 : 0), lx = sv * .1;
    const J = (r, u, q) => [f.x + cy * r + sy * q, f.y + u, f.z - sy * r + cy * q];
    const add = (pt, fn, b = 0) => { const t = T(pt); if (t[2] > NP) ps.push([t[2] + b, fn]); };
    const ln = (a, b, w, col) => { const p = T(a), q = T(b); if (p[2] < NP || q[2] < NP) return; const k = F / ((p[2] + q[2]) / 2); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(W / 2 + p[0] / p[2] * F, Hc / 2 - p[1] / p[2] * F); ctx.lineTo(W / 2 + q[0] / q[2] * F, Hc / 2 - q[1] / q[2] * F); ctx.strokeStyle = '#030406'; ctx.lineWidth = w * k + 2.5; ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = w * k; ctx.stroke(); };
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    const box = (pts, col) => {
        [[0, 1, 2, 3, .45], [4, 5, 6, 7, 1.15], [0, 1, 5, 4, .65], [2, 3, 7, 6, 1], [1, 2, 6, 5, .85], [3, 0, 4, 7, .75]]
            .map(q => { const p = q.slice(0, 4).map(i => pts[i]); return { p, k: q[4], d: p.reduce((s, v) => s + T(v)[2], 0) }; })
            .sort((a, b) => b.d - a.d).forEach(q => poly(q.p, rgbs(col, q.k), 'rgba(0,0,0,.55)'));
    };
    const leg = rgbs(c, .5), arm = rgbs(c, .78);
    for (const sd of [1, -1]) {
        const o = sd > 0 ? 0 : Math.PI;
        let a = Math.sin(ph + o) * .75 * ms, b = a - (.5 + .5 * Math.cos(ph + o)) * .9 * ms;
        if (air) { a = sd > 0 ? .7 : .2; b = a - 1; }
        const kU = hu - .4 * Math.cos(a), kF = .4 * Math.sin(a), fU = kU - .4 * Math.cos(b), fF = kF + .4 * Math.sin(b);
        const h = J(sd * .16, hu, 0), kn = J(sd * .16, kU, kF), ft = J(sd * .16, fU, fF), to = J(sd * .16, fU, fF + .2);
        add(mid(h, ft), () => { ln(h, kn, .2, leg); ln(kn, ft, .18, leg); ln(lerp(kn, ft, .5), ft, .1, 'rgba(255,255,255,.18)'); ln(ft, to, .2, '#06070a'); });
        let x = Math.sin(ph + o + Math.PI) * .9 * ms, y = x + .35 + .5 * ms;
        if (air) { x = .6; y = 1.1; }
        const sU = hu + .45, sF = lean * .5, eU = sU - .3 * Math.cos(x), eF = sF + .3 * Math.sin(x), hU = eU - .28 * Math.cos(y), hF = eF + .28 * Math.sin(y);
        const sh = J(sd * .3 + lx, sU, sF), el = J(sd * .34 + lx, eU, eF), hd = J(sd * .34 + lx, hU, hF);
        add(mid(sh, hd), () => { ln(sh, el, .15, arm); ln(el, hd, .13, arm); });
    }
    const q4 = [[-1, -1], [1, -1], [1, 1], [-1, 1]], hl = lx * 1.2, hf = lean * 1.4;
    const torso = [...q4.map(([r, q]) => J(r * .2, hu, q * .11)), ...q4.map(([r, q]) => J(r * .3 + lx, hu + .5, q * .11 + lean))];
    const head = [...q4.map(([r, q]) => J(r * .22 + hl, hu + .56, q * .2 + hf)), ...q4.map(([r, q]) => J(r * .22 + hl, hu + 1.04, q * .2 + hf))];
    add(J(lx * .5, hu + .25, lean * .5), () => box(torso, c), .15);
    add(J(hl, hu + .8, hf), () => {
        box(head, [Math.min(1, c[0] * 1.1 + .12), Math.min(1, c[1] * 1.1 + .12), Math.min(1, c[2] * 1.1 + .12)]);
        const fc = J(hl, hu + .82, hf + .2);
        if ((cam.x - fc[0]) * sy + (cam.z - fc[2]) * cy > 0) for (const e of [-.09, .09]) {
            const t = T(J(hl + e, hu + .86, hf + .2)); if (t[2] < NP) continue;
            ctx.beginPath(); ctx.arc(W / 2 + t[0] / t[2] * F, Hc / 2 - t[1] / t[2] * F, .045 * F / t[2], 0, 6.2832); ctx.fillStyle = '#0b0d12'; ctx.fill();
        }
    }, -.05);
    ps.sort((a, b) => b[0] - a[0]).forEach(q => q[1]());
}
function label(f, name, col) {
    const t = T([f.x, f.y + 1.55, f.z]); if (t[2] < .8) return;
    const x = W / 2 + t[0] / t[2] * F, y = Hc / 2 - t[1] / t[2] * F, s = Math.max(10, Math.min(16, 110 / t[2]));
    ctx.font = `700 ${s}px sans-serif`; const w = ctx.measureText(name).width + 12;
    ctx.fillStyle = 'rgba(2,10,24,.72)'; ctx.fillRect(x - w / 2, y - s / 2 - 3, w, s + 6);
    ctx.fillStyle = col; ctx.fillText(name, x, y + 1);
}
function draw() {
    const sp = !alive && specT >= 0 ? poses[specT] : null, vp = sp || P, vyaw = sp ? sYaw : yaw, vpitch = sp ? .35 : pitch;
    const [A, B] = MULTI ? [mZone.a, mZone.b] : zn(me, sc), tv = Math.max(0, MULTI ? (started ? (mZone.dl - N.serverNow()) / 1000 : (mZone.dl - startAt) / 1000) : tm);
    hud = { tm: tv, sc: sp ? sp.sc : sc };
    ctx.fillStyle = '#070a12'; ctx.fillRect(0, 0, W, Hc); ctx.lineCap = 'butt';
    const cp = Math.cos(vpitch), spn = Math.sin(vpitch);
    cam = { sy: Math.sin(vyaw), cy: Math.cos(vyaw), cp, sp: spn };
    cam.x = cl(vp.x - cam.sy * cp * 6, -H + .3, H - .3); cam.y = 1 + vp.y * .6 + spn * 6; cam.z = cl(vp.z - cam.cy * cp * 6, -H + .3, H - .3);
    const c = [[-H, -H], [H, -H], [H, H], [-H, H]], ts = tv.toFixed(1);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    c.forEach((p, i) => {
        const q = c[(i + 1) % 4];
        poly([[p[0], 0, p[1]], [q[0], 0, q[1]], [q[0], 6, q[1]], [p[0], 6, p[1]]], i % 2 ? '#121a2e' : '#18213a');
        const mx = (p[0] + q[0]) / 2 * .99, mz = (p[1] + q[1]) / 2 * .99, dx = (q[0] - p[0]) / H / 2 * 2.5, dz = (q[1] - p[1]) / H / 2 * 2.5;
        poly([[mx - dx, 2.8, mz - dz], [mx + dx, 2.8, mz + dz], [mx + dx, 4.4, mz + dz], [mx - dx, 4.4, mz - dz]], '#12060a');
        const t = T([mx, 3.6, mz]);
        if (t[2] > 2) { ctx.font = `700 ${1.1 * F / t[2]}px sans-serif`; ctx.fillStyle = '#ff3b3b'; ctx.fillText(ts, W / 2 + t[0] / t[2] * F, Hc / 2 - t[1] / t[2] * F); }
    });
    poly([[-H, 0, -H], [H, 0, -H], [H, 0, H], [-H, 0, H]], '#07090d');
    for (let a = 0; a < 16; a++) for (let b = 0; b < 16; b++) { const x0 = -H + 2 * a + .07, x1 = x0 + 1.86, z0 = -H + 2 * b + .07, z1 = z0 + 1.86; poly([[x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1]], '#1c2028'); }
    leds(A, B);
    seg([B.x, 0, B.z], [B.x, 6, B.z], 'rgba(40,230,130,.7)', 5);
    const figs = [];
    if (!MULTI || alive) figs.push({ f: { x: P.x, y: P.y, z: P.z, yaw, ms, fw, sv, ph }, c: MULTI ? rgbOf(HEX[me % 8]) : [.2, .22, .3] });
    if (MULTI) poses.forEach((p, i) => { if (p) figs.push({ f: p, c: rgbOf(HEX[i % 8]), n: seats[i].n, h: HEX[i % 8] }); });
    figs.forEach(o => { o.d = T([o.f.x, o.f.y + .8, o.f.z])[2]; });
    figs.sort((a, b) => b.d - a.d);
    for (const o of figs) {
        const sr = .5 / (1 + o.f.y * .7);
        poly(Array.from({ length: 12 }, (_, i) => [o.f.x + sr * Math.cos(i * .5236), .04, o.f.z + sr * Math.sin(i * .5236)]), `rgba(0,0,0,${Math.max(.3, .6 - .15 * o.f.y)})`);
        fig(o.f, o.c);
    }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const o of figs) if (o.n) label(o.f, o.n, o.h);
    ctx.save(); ctx.translate(W / 2, 50); ctx.rotate(Math.atan2(B.x - vp.x, B.z - vp.z) - vyaw);
    ctx.fillStyle = '#1fd27a'; ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(10, 10); ctx.lineTo(0, 5); ctx.lineTo(-10, 10); ctx.fill(); ctx.restore();
}

let last = 0;
function loop(t) {
    requestAnimationFrame(loop);
    const dt = Math.min(.05, (t - last) / 1e3); last = t;
    if (!P) return;
    if (!paused) update(dt);
    draw();
    $('tm').textContent = hud.tm.toFixed(1); $('tm').classList.toggle('bad', hud.tm < 5);
    if (hud.sc !== lastSc) { lastSc = hud.sc; $('sc').textContent = hud.sc; }
}

const begin = () => { if (MULTI || started || ended || paused || document.querySelector('.cq-overlay.open')) return; started = true; $('info').textContent = ''; };
const KM = { KeyW: 'up', ArrowUp: 'up', KeyS: 'dn', ArrowDown: 'dn', KeyA: 'lf', ArrowLeft: 'lf', KeyD: 'rt', ArrowRight: 'rt', Space: 'sp' };
addEventListener('keydown', e => { const k = KM[e.code]; if (!k) return; e.preventDefault(); keys[k] = true; begin(); });
addEventListener('keyup', e => { const k = KM[e.code]; if (k) keys[k] = false; });

const st = $('stick'), kn = st.firstElementChild;
cv.addEventListener('pointerdown', e => {
    begin();
    cv.setPointerCapture?.(e.pointerId);
    if (e.pointerType === 'mouse') { lock(); return; }
    if (e.clientX < innerWidth / 2 && !ls) {
        const r = cv.getBoundingClientRect();
        ls = { id: e.pointerId, x: e.clientX, y: e.clientY };
        st.style.left = e.clientX - r.left + 'px'; st.style.top = e.clientY - r.top + 'px'; kn.style.transform = ''; st.hidden = false;
    } else if (!rs) rs = { id: e.pointerId, x: e.clientX, y: e.clientY };
});
cv.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse') return;
    if (ls && e.pointerId === ls.id) {
        const dx = e.clientX - ls.x, dy = e.clientY - ls.y, l = Math.hypot(dx, dy) || 1, k = Math.min(l, 50) / l;
        mv.x = dx * k / 50; mv.y = -dy * k / 50; kn.style.transform = `translate(${dx * k}px,${dy * k}px)`;
    } else if (rs && e.pointerId === rs.id) {
        yaw += (e.clientX - rs.x) * .006; pitch = cl(pitch + (e.clientY - rs.y) * .004, .12, .9); rs.x = e.clientX; rs.y = e.clientY;
    }
});
const up = e => {
    if (md && e.pointerId === md.id) md = null;
    if (ls && e.pointerId === ls.id) { ls = null; mv.x = mv.y = 0; st.hidden = true; }
    if (rs && e.pointerId === rs.id) rs = null;
};
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
const jbtn = $('jb'); jbtn.hidden = !isT;
jbtn.onpointerdown = e => { e.preventDefault(); begin(); jb = true; };
jbtn.onpointerup = jbtn.onpointercancel = jbtn.onpointerleave = () => { jb = false; };

function lock() { if (!isT && !paused && !ended && document.pointerLockElement !== cv) try { const r = cv.requestPointerLock(); r && r.catch && r.catch(() => { }); } catch { } }
document.addEventListener('mousemove', e => { if (document.pointerLockElement !== cv || paused || ended || !alive) return; yaw += e.movementX * .0025; pitch = cl(pitch + e.movementY * .002, .12, .9); });
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && started && !ended && alive) pause(); });
function pause(show = true) {
    if (ended || paused) return;
    document.exitPointerLock?.(); md = ls = rs = null; mv.x = mv.y = 0; st.hidden = true;
    if (!MULTI) paused = true;   // en multi le jeu continue (horloge partagée)
    if (show) $('pauseOverlay').classList.add('open');
}
$('pauseBtn').onclick = pause;
$('resumeBtn').onclick = () => { paused = false; lock(); $('pauseOverlay').classList.remove('open'); };
$('rulesBtn').onclick = () => { pause(false); $('rulesOverlay').classList.add('open'); };
$('rulesClose').onclick = () => { $('rulesOverlay').classList.remove('open'); if (paused) $('pauseOverlay').classList.add('open'); };
$('quitBtn').onclick = $('endQuitBtn').onclick = $('menuBtn').onclick = leave;
$('endNewBtn').onclick = () => {
    if (MULTI) {
        if (!room || room.leaderId !== N.F.uid || Object.keys(room.players || {}).length < 2) return;
        $('endNewBtn').disabled = true; $('endNewBtn').textContent = 'Lancement…';
        const newStart = N.serverNow() + 3500, newSeed = 1 + Math.floor(Math.random() * 2e9);
        const z0a = { x: 0, z: 0, h: 2 }, z0b = rz(size(0), z0a, mb(newSeed + 1));
        const up = { state: 'playing', seed: newSeed, startAt: newStart, zone: { k: 0, a: [0, 0, 2], b: [z0b.x, z0b.z, z0b.h], dl: Math.round(newStart + 30000) } };
        for (const s of seats) {
            up[`players/${s.u}/dead`] = null;
            up[`players/${s.u}/ps`] = null;
            up[`players/${s.u}/sc`] = null;
        }
        upd(up);
        return;
    }
    $('endOverlay').classList.remove('open'); reset(); lock();
};
document.onvisibilitychange = () => { if (document.hidden && started && !MULTI) pause(); };

if (MULTI) {
    if (!N.validCode(CODE)) location.replace('index.html');
    else {
        $('info').textContent = 'Connexion…';
        N.initFb().then(ok => {
            if (!ok) return bye();
            unsub = N.watch(CODE, onRoom); N.beat(CODE); hbT = setInterval(() => N.beat(CODE), N.HB);
        }).catch(bye);
    }
} else reset();
requestAnimationFrame(loop);