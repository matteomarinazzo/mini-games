import * as N from './net.js';
import * as G from './core/gl.js';
const H = 16, KEY = 'dont-touch-red', NK = 'mg_player_name', $ = id => document.getElementById(id);
const qs = new URLSearchParams(location.search), MULTI = qs.get('mode') === 'multi', CODE = N.code(qs.get('room'));
const cv = $('cv'), isT = matchMedia('(pointer:coarse)').matches;
const ov = document.createElement('canvas');
ov.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;display:block;';
$('stage').insertBefore(ov, $('stick'));
const octx = ov.getContext('2d');
const R = G.createGL(cv), cam3 = G.createCamera(62, 0.1, 160);
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const mb = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const HEX = ['#ffd166', '#4cc9f0', '#b388ff', '#ff9f1c', '#2ee6a6', '#f72585', '#8d99ff', '#e0e0e0'], rgbOf = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16) / 255);
const A_ = v => Array.isArray(v) ? v : (v && typeof v === 'object' ? Object.values(v) : []);
const keys = {}, mv = { x: 0, y: 0 };
let atkSeq = 0, atkTgt = -1, adx = 0, adz = 0, atkCd = 0, atkA = 0, pendW = null, fb = null, net = null, wrec = null, spM = 1, fw = 0, sv = 0, ms = 0, ph = 0, W = 1, Hc = 1, P, yaw, pitch, sc, tm, hz, sn, started, paused, ended, jb = false, ls = null, rs = null, md = null;
let seats = [], me = 0, SEED = 0, startAt = 0, room = null, zc = {}, rn = Math.random, hT = 0, dl = 0, alive = true, dd = [], dLocal = null, rem = [], poses = [], specT = -1, sYaw = 0, lastSend = 0, pk = 0, ddT = 0, hbT = null, unsub = null, hud = { tm: 15, sc: 0 }, lastSc = -1, pvx = 0, pvz = 0, pushVx = 0, pushVz = 0, mZone = null, advK = -1, walls = [], wallK = -1, roundSeed = 1, zoneKey = '';
const SPR = 1.55, BASE_TM = 15, WH = 2.5, PR2 = 0.84, OUT = 8, HO = H + OUT, CAM_LIM = HO - 1.2, WALL_Y = 8;

function fit() {
    const s_ = $('stage'), d = Math.min(devicePixelRatio || 1, 1.5);
    W = s_.clientWidth; Hc = s_.clientHeight;
    if (R) cam3.aspect = R.resize(W, Hc, d);
    ov.width = Math.max(2, Math.round(W * d)); ov.height = Math.max(2, Math.round(Hc * d));
    octx.setTransform(d, 0, 0, d, 0, 0);
}
new ResizeObserver(fit).observe($('stage'));

const size = n => Math.max(1, 3 - (n >> 1));
function rz(h, o, r) {
    let x, z, i = 0, hx = h, h2 = h;
    if (MULTI && h < 2) { if (r() < .5) { hx = 2; h2 = 1; } else { hx = 1; h2 = 2; } }
    const g = q => -H + 2 * (r() * (H - q + 1) | 0) + q; do { x = g(hx); z = g(h2); } while (o && Math.hypot(x - o.x, z - o.z) < 14 && ++i < 60);
    return { x, z, h: hx, h2 };
}
const zh2 = z => z.h2 || z.h, zarr = z => [z.x, z.z, z.h, zh2(z)];
// Zones de chaque joueur : suite déterministe (graine + siège), donc calculable par tous (spectateurs inclus). Retourne [A, B] pour le score k.
function zn(s, k) {
    const z = zc[s] || (zc[s] = { r: MULTI ? mb(SEED + s * 7919 + 1) : Math.random, a: [{ x: 0, z: 0, h: 2 }] });
    while (z.a.length <= k + 1) { const n = z.a.length - 1; z.a.push(rz(size(n), z.a[n], z.r)); }
    return [z.a[k], z.a[k + 1]];
}
function initZone0() {
    const a = { x: 0, z: 0, h: 2 }, b = rz(size(0), a, mb(SEED + 1));
    mZone = { k: 0, a, b, dl: startAt + BASE_TM * 1000 }; advK = -1;
}
function applyZone(z) {
    if (!z || !A_(z.a).length || !A_(z.b).length) return;
    const za = A_(z.a).map(Number), zb = A_(z.b).map(Number);
    mZone = { k: +z.k || 0, a: { x: za[0], z: za[1], h: za[2], h2: za[3] || za[2] }, b: { x: zb[0], z: zb[1], h: zb[2], h2: zb[3] || zb[2] }, dl: +z.dl || (startAt + BASE_TM * 1000) };
    dl = mZone.dl;
}
const lv = () => MULTI ? Math.floor(hT / 7) : sc;

function buildWalls(k, A, B) {
    wallK = k; walls = [];
    if (k < 2) { syncWallsMesh(); return; }
    const wr = mb(((MULTI ? SEED : roundSeed) ^ (k * 2654435761)) >>> 0);
    const padZone = (x0, x1, z0, z1, Z, p = 1.35) => x1 > Z.x - Z.h - p && x0 < Z.x + Z.h + p && z1 > Z.z - zh2(Z) - p && z0 < Z.z + zh2(Z) + p;
    const padWall = (x0, x1, z0, z1, p = 1.8) => walls.some(w => x1 > w.x0 - p && x0 < w.x1 + p && z1 > w.z0 - p && z0 < w.z1 + p);
    const tryAdd = (cx, cz, hx, hz2) => {
        const x0 = cl(cx - hx, -H + 2.2, H - 2.2), x1 = cl(cx + hx, -H + 2.2, H - 2.2);
        const z0 = cl(cz - hz2, -H + 2.2, H - 2.2), z1 = cl(cz + hz2, -H + 2.2, H - 2.2);
        if (x1 - x0 < 0.8 || z1 - z0 < 0.8) return false;
        if (padZone(x0, x1, z0, z1, A) || padZone(x0, x1, z0, z1, B) || padWall(x0, x1, z0, z1)) return false;
        walls.push({ x0, x1, z0, z1 });
        return true;
    };
    const dx = B.x - A.x, dz = B.z - A.z, xMain = Math.abs(dx) >= Math.abs(dz);
    const placePerp = (t, halfL, latShift = 0) => {
        const mx = A.x + dx * t, mz = A.z + dz * t;
        return xMain ? tryAdd(mx, mz + latShift, 0.5, halfL) : tryAdd(mx + latShift, mz, halfL, 0.5);
    };
    // Mur principal sur la trajectoire directe A -> B
    const mainHalf = 3.8 + wr() * 1.8, mainShift = (wr() - 0.5) * 2.4;
    for (const tTry of [0.5, 0.4, 0.6, 0.33, 0.67]) {
        if (placePerp(tTry, mainHalf, mainShift) || placePerp(tTry, mainHalf, 0)) break;
    }
    // Murs supplémentaires aux rounds avancés pour créer un slalom
    const targetCount = k < 4 ? 1 : (k < 7 ? 2 : 3);
    for (let i = 1; i < targetCount; i++) {
        const t = i === 1 ? 0.30 : 0.72;
        const side = (i % 2 ? 1 : -1) * (2.5 + wr() * 3.5);
        const halfL = 2.8 + wr() * 1.6;
        if (!placePerp(t, halfL, side)) placePerp(t, halfL, -side);
    }
    syncWallsMesh();
}
function ensureWalls(k, A, B) { if (wallK !== k) buildWalls(k, A, B); }
function resolveWalls(pos, r = 0.4) {
    for (const w of walls) {
        const ex0 = w.x0 - r, ex1 = w.x1 + r, ez0 = w.z0 - r, ez1 = w.z1 + r;
        if (pos.x > ex0 && pos.x < ex1 && pos.z > ez0 && pos.z < ez1) {
            const dlx = pos.x - ex0, drx = ex1 - pos.x, dlz = pos.z - ez0, drz = ez1 - pos.z;
            const m = Math.min(dlx, drx, dlz, drz);
            if (m === dlx) pos.x = ex0;
            else if (m === drx) pos.x = ex1;
            else if (m === dlz) pos.z = ez0;
            else pos.z = ez1;
        }
    }
}

function reset() {
    zc = {}; hz = []; sn = 1; hT = 0; sc = 0; tm = BASE_TM; alive = true; started = ended = paused = false; spM = 1; atkSeq = 0; atkCd = atkA = 0; fw = sv = ms = ph = 0; pushVx = pushVz = 0; dLocal = null; specT = -1; lastSc = -1; walls = []; wallK = -1; zoneKey = '';
    roundSeed = 1 + Math.floor(Math.random() * 2e9);
    rn = MULTI ? mb(SEED) : Math.random;
    const a = me * Math.PI / 4;
    P = { x: MULTI ? 1.2 * Math.cos(a) : 0, y: 0, z: MULTI ? 1.2 * Math.sin(a) : 0, vy: 0 };
    if (MULTI) initZone0();
    const [A0, B] = MULTI ? [mZone.a, mZone.b] : zn(me, 0);
    ensureWalls(0, A0, B);
    yaw = Math.atan2(B.x - P.x, B.z - P.z); pitch = .35;
    if (MULTI) dl = mZone.dl;
    $('info').textContent = MULTI ? '' : (isT ? 'Touche pour jouer' : 'Clique pour jouer');
}

const inZ = z => Math.abs(P.x - z.x) <= z.h && Math.abs(P.z - z.z) <= zh2(z), onZ = z => P.y === 0 && inZ(z);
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
    return { t, d, age: 0, sp: Math.min(14, 5.2 + .65 * lv()), sw, s, cx: sw ? d * H : c, cz: sw ? c : d * H };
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
function quadsC(h) { if (h._qa !== h.age) { h._q = quads(h); h._qa = h.age; } return h._q; }
function hstep(dt) {
    for (const h of hz) h.age += dt;
    hz = hz.filter(h => !ex(h));
    if ((sn -= dt) <= 0) { sn = Math.max(.45, 1.8 - .14 * lv()); hz.push(mk()); }
}

function update(dt) {
    if (MULTI) tickMulti(dt);
    atkCd -= dt; atkA = Math.max(0, atkA - dt / .25);
    if (!started || ended) return;
    if (!MULTI) { tm -= dt; hstep(dt); }
    if (!alive) return;
    if (MULTI) tm = (dl - N.serverNow()) / 1000;
    let [A, B] = MULTI ? [mZone.a, mZone.b] : zn(me, sc);
    ensureWalls(MULTI ? mZone.k : sc, A, B);
    let f = mv.y + (keys.up ? 1 : 0) - (keys.dn ? 1 : 0), s = mv.x + (keys.rt ? 1 : 0) - (keys.lf ? 1 : 0);
    const l = Math.hypot(f, s); if (l > 1) { f /= l; s /= l; }
    const mm = Math.hypot(mv.x, mv.y), spr = (keys.sh && f > .1) || mm >= .92;
    spM += ((spr ? SPR : mm > 0 && mm < .92 ? .8 : 1) - spM) * Math.min(1, 8 * dt);
    const sy = Math.sin(yaw), cy = Math.cos(yaw);
    const decay = Math.exp(-12 * dt);
    pushVx *= decay; pushVz *= decay;
    if (Math.abs(pushVx) < .01) pushVx = 0;
    if (Math.abs(pushVz) < .01) pushVz = 0;
    pvx = (sy * f + cy * s) * 7 * spM + pushVx; pvz = (cy * f - sy * s) * 7 * spM + pushVz;
    P.x = cl(P.x + pvx * dt, -H + .4, H - .4);
    P.z = cl(P.z + pvz * dt, -H + .4, H - .4);
    if (MULTI) {
        for (let i = 0; i < poses.length; i++) {
            const o = poses[i];
            if (!o || dd[i] !== null || Math.abs(P.y - o.y) >= 1.35) continue;
            let dx = P.x - o.x, dz = P.z - o.z, dist = Math.hypot(dx, dz);
            if (dist < PR2) {
                let nx, nz;
                if (dist < 1e-4) {
                    const ang = (me - i) * 1.1;
                    nx = Math.cos(ang); nz = Math.sin(ang);
                } else {
                    nx = dx / dist; nz = dz / dist;
                }
                const pen = PR2 - dist;
                P.x += nx * pen; P.z += nz * pen;
                const rel = ((o.vx || 0) - pvx) * nx + ((o.vz || 0) - pvz) * nz;
                if (rel > 0.3) {
                    const imp = Math.min(8, rel * 0.75);
                    pushVx = cl(pushVx + nx * imp, -10, 10);
                    pushVz = cl(pushVz + nz * imp, -10, 10);
                }
            }
        }
    }
    resolveWalls(P, .4);
    P.x = cl(P.x, -H + .4, H - .4);
    P.z = cl(P.z, -H + .4, H - .4);
    const mg = Math.hypot(f, s) * (spM > 1.05 ? 1.3 : 1);
    const kk = Math.min(1, 10 * dt); fw += (f - fw) * kk; sv += (s - sv) * kk; ms += (mg - ms) * kk; ph += dt * ms * 11 * (fw < -.1 ? -1 : 1);
    if ((keys.sp || jb) && P.y == 0) P.vy = 9.2;
    P.vy -= 24 * dt; P.y += P.vy * dt;
    if (P.y <= 0) { P.y = 0; P.vy = 0; }
    if (MULTI) {
        sc = mZone.k;
        if (tm <= 0 && !onZ(B)) return die('Temps écoulé');
    } else {
        if (onZ(B)) { sc++;[A, B] = zn(me, sc); ensureWalls(sc, A, B); tm = BASE_TM; if (sc >= 5) import('../../../js/utils/dailyChallenge.js').then(m => m.checkDailyChallenge({ gameId: 'dont-touch-red', score: sc })).catch(() => {}); }
        else if (tm <= 0) return die('Temps écoulé');
    }
    if (!inZ(A) && !inZ(B) && P.y < .5 && hz.some(h => quadsC(h).some(q => inQ(q, P.x, P.z)))) die('Touché par le rouge');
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
        else if (d.leaderId === N.F.uid) upd({ zone: { k: 0, a: zarr(mZone.a), b: zarr(mZone.b), dl: mZone.dl } });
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
            if (ps.length >= 18 && ps[14] > (r.ak | 0)) { r.ak = ps[14]; r.at = 1; if (ps[15] === me && alive && started && N.serverNow() - ps[10] < 3000) hitMe(ps[16], ps[17]); }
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
        r.ph += dt * d.ms * 11 * (d.fw < -.1 ? -1 : 1); r.at = Math.max(0, (r.at || 0) - dt / .25);
        poses[i] = { x: d.x, y: d.y, z: d.z, yaw: d.yaw, ms: d.ms, fw: d.fw, sv: d.sv, sc: v[7] | 0, tl: v[8] - (now - v[10] - r.base) / 1000, ph: r.ph, vx: v[11], vz: v[12], at: r.at || 0 };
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
        updMe({ ps: [q(P.x), q(P.y), q(P.z), q(yaw), q(ms), q(fw), q(sv), sc, q(tm), ++pk, Math.round(N.serverNow()), q(pvx), q(pvz), q(P.vy), atkSeq, atkTgt, q(adx), q(adz), mZone && onZ(mZone.b) ? 1 : 0, mZone ? mZone.k : 0] });
    }
    if (started && !ended && mZone && room && room.leaderId === N.F.uid && advK !== mZone.k) {
        const aliveIds = seats.map((_, i) => i).filter(i => dd[i] === null);
        const onB = i => { if (i === me) return onZ(mZone.b); const v = rem[i] && rem[i].s; return !!v && v.length >= 20 && v[18] === 1 && v[19] === mZone.k && N.serverNow() - v[10] < 1500; };
        if (aliveIds.length > 1 && aliveIds.every(onB)) {
            advK = mZone.k;
            const nextK = mZone.k + 1, nextA = mZone.b, nextB = rz(size(nextK), nextA, Math.random);
            const nextTm = BASE_TM;
            const nextZ = { k: nextK, a: zarr(nextA), b: zarr(nextB), dl: Math.round(now + nextTm * 1000) };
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

const FB_GAME = 'dont_touch_red', FB_KEY = 'score', MSG_MAX = 50, WK = KEY + ':world';
try { wrec = JSON.parse(localStorage.getItem(WK)); } catch { }
const okS = v => Number.isInteger(v) && v > 0 && v < 1e6, wait = (ms, v) => new Promise(r => setTimeout(() => r(v), ms));
if (!wrec || !okS(wrec.value)) wrec = null;
const bestL = () => { try { return +localStorage.getItem(KEY) || 0; } catch { return 0; } };
Promise.all([import('../../../js/firebaseWrk.js'), import('../../../js/network.js')]).then(m => { [fb, net] = m; }).catch(() => { fb = net = null; });
const online = async () => { try { return net ? !!(await Promise.resolve(net.checkRealConnection())) : false; } catch { return false; } };
const parseW = r => { let v = r, m = ''; if (r && typeof r === 'object') { v = r.value; if (typeof r.message === 'string') m = r.message.slice(0, MSG_MAX); } return { value: okS(v) ? v : null, message: m }; };
async function fetchW() { if (!fb) return { ok: false }; try { return { ok: true, ...parseW(await fb.getFirebaseRecordData(FB_GAME, FB_KEY)) }; } catch { return { ok: false }; } }
async function submitW(v, msg) {
    const cur = await fetchW(); if (!cur.ok || !okS(v)) return { written: false };
    if (cur.value !== null && v <= cur.value) return { written: false, beaten: true, value: cur.value, message: cur.message };
    const m = String(msg || '').trim().slice(0, MSG_MAX);
    try { const ok = (await fb.setFirebaseLeaderboard(FB_GAME, FB_KEY, { value: v, message: m, timestamp: Date.now() })) === true; return ok ? { written: true, value: v, message: m } : { written: false }; } catch { return { written: false }; }
}
function setWC(r) { wrec = r; try { r ? localStorage.setItem(WK, JSON.stringify(r)) : localStorage.removeItem(WK); } catch { } }
function fillRec() {
    $('recBest').textContent = bestL() || '–'; $('recWorld').textContent = wrec ? wrec.value : '–';
    const c = $('recWorld').closest('.record-card'); c.querySelectorAll('.rc-message').forEach(m => m.remove());
    if (wrec && wrec.message) { const m = document.createElement('span'); m.className = 'rc-message'; m.textContent = `« ${wrec.message} »`; c.appendChild(m); }
}
async function syncRec() {
    const st = $('recStatus'); st.textContent = 'Synchronisation...';
    if (!fb || !(await online())) { st.textContent = 'Hors ligne (dernier record connu)'; return; }
    const r = await Promise.race([fetchW(), wait(4000, null)]);
    if (!r || !r.ok) { st.textContent = 'Erreur de connexion'; return; }
    setWC(r.value === null ? null : { value: r.value, message: r.message }); fillRec(); st.textContent = 'À jour (Cloud)';
}
$('recordsBtn').onclick = () => { pause(false); fillRec(); $('recordsOverlay').classList.add('open'); syncRec(); };
const closeRec = () => { $('recordsOverlay').classList.remove('open'); if (paused) $('pauseOverlay').classList.add('open'); };
$('recordsClose').onclick = closeRec;
$('recordsOverlay').onclick = e => { if (e.target === e.currentTarget) closeRec(); };
function openWP() {
    const i = $('recordMsgInput'); i.value = ''; $('recordCharCounter').textContent = '0/' + MSG_MAX;
    $('saveRecordMsgBtn').disabled = false; $('saveRecordMsgBtn').textContent = 'Sauvegarder';
    $('recordMessagePopup').classList.add('open'); setTimeout(() => i.focus(), 100);
}
async function saveW() {
    const b = $('saveRecordMsgBtn'); if (!pendW || b.disabled) return;
    const v = pendW; b.disabled = true; b.textContent = 'Enregistrement...';
    const r = await Promise.race([submitW(v, $('recordMsgInput').value), wait(6000, null)]);
    pendW = null; $('recordMessagePopup').classList.remove('open');
    if (r && (r.written || r.beaten)) { setWC({ value: r.value, message: r.message }); $('endWorld').textContent = (r.written ? '🌍 Nouveau record mondial : ' : 'Record mondial : ') + r.value; }
    else $('endWorld').textContent = 'Record mondial non enregistré (connexion ?)';
}
$('saveRecordMsgBtn').onclick = saveW;
$('recordMsgInput').addEventListener('input', e => { $('recordCharCounter').textContent = e.target.value.length + '/' + MSG_MAX; });
$('recordMsgInput').addEventListener('keydown', e => { if (e.key === 'Enter') saveW(); });
async function chkWorld(v) {
    if (!fb || !(await online())) return;
    const w = await Promise.race([fetchW(), wait(2500, null)]);
    if (!w || !w.ok || !ended || MULTI) return;
    setWC(w.value === null ? null : { value: w.value, message: w.message });
    $('endWorld').textContent = w.value === null ? '' : 'Record mondial : ' + w.value;
    if (w.value === null || v > w.value) { pendW = v; openWP(); }
}
function die(r) {
    if (ended || !alive) return;
    alive = false;
    md = ls = rs = null; mv.x = mv.y = 0; jb = false;
    pushVx = pushVz = pvx = pvz = 0;
    for (const k in keys) keys[k] = false;
    $('stick').hidden = true;
    if (MULTI) {
        dLocal = N.serverNow(); sYaw = yaw;
        updMe({ dead: dLocal, sc }); calcDead();
        return;
    }
    ended = true; document.exitPointerLock?.();
    let b = bestL(), nr = false;
    if (sc > b) { b = sc; nr = true; try { localStorage.setItem(KEY, b); } catch { } }
    $('endTitle').textContent = r; $('endScore').textContent = sc; $('endBest').textContent = 'Record : ' + b + (nr ? ' 🏆 Nouveau record !' : ''); $('endWorld').textContent = wrec ? 'Record mondial : ' + wrec.value : ''; $('endRank').replaceChildren();
    $('endOverlay').classList.add('open');
    if (sc > 0) chkWorld(sc);
}

// ── Rendu WebGL2 maison ──
const NL = 224, LP = 1 / 7, LC = new Uint8Array(NL * NL), lr = (a, b) => [Math.max(0, Math.ceil((a + H) / LP - .5)), Math.min(NL - 1, Math.floor((b + H) / LP - .5))];
const SEG7_MASK = [0x7E, 0x30, 0x6D, 0x79, 0x33, 0x5B, 0x5F, 0x70, 0x7F, 0x7B];
const SEG7_H = [[.10, .90, .92], null, null, [.10, .90, .08], null, null, [.10, .90, .50]];
const SEG7_V = [null, [.90, .51, .91], [.90, .09, .49], null, [.10, .09, .49], [.10, .51, .91], null];
const WALL_RECTS = [[-HO, -HO], [HO, -HO], [HO, HO], [-HO, HO]];
const M_TMP = new Float32Array(16), M_ROOT = new Float32Array(16), M_TORSO = new Float32Array(16), M_SUB = new Float32Array(16), M_SUB2 = new Float32Array(16);

// Tampons typés réutilisables (aucune allocation par frame) + LEDs rondes en dôme (9 sommets, 8 triangles)
const LV = 81, LI = 24, DSEG = 8, LED_H = 0.05, DCS = Array.from({ length: DSEG }, (_, i) => [Math.cos(i / DSEG * Math.PI * 2), Math.sin(i / DSEG * Math.PI * 2)]);
function tbuf(cap) { return { v: new Float32Array(cap * LV), i: new Uint32Array(cap * LI), n: 0, cap }; }
function tgrow(b) {
    if (b.n < b.cap) return;
    const cap = b.cap * 2, v = new Float32Array(cap * LV), i = new Uint32Array(cap * LI);
    v.set(b.v); i.set(b.i); b.v = v; b.i = i; b.cap = cap;
}
const tview = b => ({ v: b.v.subarray(0, b.n * LV), i: b.i.subarray(0, b.n * LI) });
function ledDome(b, cx, y, cz, r, c, hl = .3, rk = .5) {
    tgrow(b);
    const v = b.v, ix = b.i, k = b.n * 9; let o = b.n * LV, q = b.n * LI;
    const a0 = c[0] * rk, a1 = c[1] * rk, a2 = c[2] * rk;
    for (let i = 0; i < DSEG; i++) { const co = DCS[i][0], si = DCS[i][1]; v[o++] = cx + co * r; v[o++] = y; v[o++] = cz + si * r; v[o++] = co * .9; v[o++] = .43; v[o++] = si * .9; v[o++] = a0; v[o++] = a1; v[o++] = a2; }
    v[o++] = cx; v[o++] = y + LED_H; v[o++] = cz; v[o++] = 0; v[o++] = 1; v[o++] = 0; v[o++] = c[0] + (1 - c[0]) * hl; v[o++] = c[1] + (1 - c[1]) * hl; v[o++] = c[2] + (1 - c[2]) * hl;
    for (let i = 0; i < DSEG; i++) { ix[q++] = k + i; ix[q++] = k + (i + 1) % DSEG; ix[q++] = k + DSEG; }
    b.n++;
}
// Halo : centre = couleur, bord noir -> dégradé radial (rendu additif)
function ledDisc(b, cx, y, cz, r, c) {
    tgrow(b);
    const v = b.v, ix = b.i, k = b.n * 9; let o = b.n * LV, q = b.n * LI;
    v[o++] = cx; v[o++] = y; v[o++] = cz; v[o++] = 0; v[o++] = 1; v[o++] = 0; v[o++] = c[0]; v[o++] = c[1]; v[o++] = c[2];
    for (let i = 0; i < DSEG; i++) { v[o++] = cx + DCS[i][0] * r; v[o++] = y; v[o++] = cz + DCS[i][1] * r; v[o++] = 0; v[o++] = 1; v[o++] = 0; v[o++] = 0; v[o++] = 0; v[o++] = 0; }
    for (let i = 0; i < DSEG; i++) { ix[q++] = k; ix[q++] = k + 1 + i; ix[q++] = k + 1 + (i + 1) % DSEG; }
    b.n++;
}
const PCOL = HEX.map(rgbOf), SOLOC = [.28, .32, .44], colCache = new WeakMap();

let ledChunks = [], timerMesh = null, arenaMesh = null, wallsMesh = null, zonesMesh = null, zonesHaloMesh = null, laserMesh = null, laserHaloMesh = null;
let mTorso = null, mHead = null, mLimb = null, mShoe = null, mHand = null, mShadow = null, mBeacon = null;

function initGLScene() {
    if (!R) return;
    // 1. Arène statique : dalle, tuiles, sol extérieur, barrière infranchissable, murs éloignés, boîtiers horloges. Les LEDs sont en blocs (culling).
    const ab = G.buf();
    G.box(ab, -HO, -0.25, -HO, HO, -0.02, HO, [0.027, 0.035, 0.051]);
    for (let a = 0; a < 16; a++) for (let b = 0; b < 16; b++) {
        const x0 = -H + 2 * a + .07, x1 = x0 + 1.86, z0 = -H + 2 * b + .07, z1 = z0 + 1.86;
        G.box(ab, x0, -0.02, z0, x1, 0, z1, [0.11, 0.125, 0.157], true);
    }
    // sol autour de la grille : dalles plus sombres
    const NO = HO / 2;
    for (let a = -NO; a < NO; a++) for (let b = -NO; b < NO; b++) {
        if (a >= -H / 2 && a < H / 2 && b >= -H / 2 && b < H / 2) continue;
        const x0 = 2 * a + .08, z0 = 2 * b + .08;
        G.box(ab, x0, -0.02, z0, x0 + 1.84, -0.005, z0 + 1.84, [0.062, 0.075, 0.105], true);
    }
    // barrière : plinthe, lisse basse, lisse haute, poteaux
    const BH = 1.15, bc = [0.30, 0.42, 0.68], bt = [0.45, 0.62, 0.95];
    for (const s of [-1, 1]) {
        const e = s * (H + .06);
        G.box(ab, -H - .12, 0, e - .09, H + .12, .22, e + .09, bc, true);
        G.box(ab, -H - .12, .52, e - .035, H + .12, .58, e + .035, bc, true);
        G.box(ab, -H - .12, BH - .1, e - .06, H + .12, BH, e + .06, bt);
        G.box(ab, e - .09, 0, -H - .12, e + .09, .22, H + .12, bc, true);
        G.box(ab, e - .035, .52, -H - .12, e + .035, .58, H + .12, bc, true);
        G.box(ab, e - .06, BH - .1, -H - .12, e + .06, BH, H + .12, bt);
        for (let k = -H; k <= H; k += 2) {
            G.box(ab, k - .07, 0, e - .07, k + .07, BH, e + .07, bc, true);
            G.box(ab, e - .07, 0, k - .07, e + .07, BH, k + .07, bc, true);
        }
    }
    // murs extérieurs (loin de la grille)
    G.box(ab, -HO - .8, 0, -HO - .8, HO + .8, WALL_Y, -HO, [0.071, 0.102, 0.180], true);
    G.box(ab, HO, 0, -HO, HO + .8, WALL_Y, HO, [0.094, 0.129, 0.227], true);
    G.box(ab, -HO - .8, 0, HO, HO + .8, WALL_Y, HO + .8, [0.071, 0.102, 0.180], true);
    G.box(ab, -HO - .8, 0, -HO, -HO, WALL_Y, HO, [0.094, 0.129, 0.227], true);
    for (let i = 0; i < 4; i++) {
        const p = WALL_RECTS[i], q = WALL_RECTS[(i + 1) % 4];
        const ux = (p[0] - q[0]) / (2 * HO), uz = (p[1] - q[1]) / (2 * HO), nx = uz, nz = -ux;
        const mx = (p[0] + q[0]) * .5, mz = (p[1] + q[1]) * .5;
        const x0 = Math.min(mx - ux * 2.9, mx + ux * 2.9) + Math.min(0, nx * .06);
        const x1 = Math.max(mx - ux * 2.9, mx + ux * 2.9) + Math.max(0, nx * .06);
        const z0 = Math.min(mz - uz * 2.9, mz + uz * 2.9) + Math.min(0, nz * .06);
        const z1 = Math.max(mz - uz * 2.9, mz + uz * 2.9) + Math.max(0, nz * .06);
        G.box(ab, x0, 2.7, z0, x1, 4.8, z1, [0.055, 0.025, 0.038]);
    }
    // LEDs grises : 4×4 blocs de 8×8 unités (un mesh par bloc, non dessiné s'il est hors champ)
    const r0 = 0.046, baseC = [0.46, 0.50, 0.56], CH = 4, CHN = 56, chunks = Array.from({ length: CH * CH }, () => tbuf(CHN * CHN));
    for (let j = 0; j < NL; j++) {
        const n2 = j % 14; if (n2 == 0 || n2 == 13) continue;
        const lz = -H + (j + .5) * LP;
        for (let i = 0; i < NL; i++) {
            const m = i % 14; if (m == 0 || m == 13) continue;
            const lx = -H + (i + .5) * LP;
            ledDome(chunks[((j / CHN) | 0) * CH + ((i / CHN) | 0)], lx, .003, lz, r0, baseC);
        }
    }
    ledChunks = chunks.map((b, k) => { const x0 = -H + (k % CH) * 8, z0 = -H + ((k / CH) | 0) * 8; return { m: R.mesh(tview(b)), x0, z0, x1: x0 + 8, z1: z0 + 8 }; });
    arenaMesh = R.mesh(G.fin(ab));
    wallsMesh = R.mesh(null, true);
    zonesMesh = R.mesh(null, true);
    zonesHaloMesh = R.mesh(null, true);
    laserMesh = R.mesh(null, true);
    laserHaloMesh = R.mesh(null, true);
    timerMesh = R.mesh(null, true);

    // 2. Primitives du personnage 3D articulé (couleur via uBody quand r < 0)
    const tb = G.buf();
    G.box(tb, -.23, .08, -.12, .23, .52, .12, [-1.0, 0, 0]);
    G.box(tb, -.24, 0, -.125, .24, .09, .125, [-0.62, 0, 0]);
    G.box(tb, -.14, .18, .11, .14, .42, .135, [-1.18, 0, 0]);
    G.box(tb, -.16, .14, -.145, .16, .46, -.12, [-0.82, 0, 0]);
    mTorso = R.mesh(G.fin(tb));

    const hb = G.buf();
    G.box(hb, -.21, 0, -.20, .21, .42, .20, [-1.14, 0, 0]);
    G.box(hb, -.22, .32, -.21, .22, .43, .21, [-0.75, 0, 0]);
    G.box(hb, -.13, .17, .195, -.05, .26, .225, [0.05, 0.06, 0.09]);
    G.box(hb, .05, .17, .195, .13, .26, .225, [0.05, 0.06, 0.09]);
    G.box(hb, -.11, .21, .22, -.07, .24, .23, [0.92, 0.96, 1.0]);
    G.box(hb, .07, .21, .22, .11, .24, .23, [0.92, 0.96, 1.0]);
    mHead = R.mesh(G.fin(hb));

    const lb = G.buf(); G.cylY(lb, -1, 0, 0.088, 0.072, 8, [-1.0, 0, 0]); mLimb = R.mesh(G.fin(lb));
    const sb = G.buf(); G.box(sb, -.08, -.10, -.07, .08, .02, .21, [0.06, 0.07, 0.11]); mShoe = R.mesh(G.fin(sb));
    const hnd = G.buf(); G.box(hnd, -.065, -.08, -.065, .065, .02, .065, [-0.95, 0, 0]); mHand = R.mesh(G.fin(hnd));
    mShadow = R.mesh(G.discY(18, [0, 0, 0]));
    const bb = G.buf(); G.cylY(bb, 0, 6, 0.12, 0.24, 12, [0.16, 0.92, 0.52]); mBeacon = R.mesh(G.fin(bb));
}

function syncWallsMesh() {
    if (!R || !wallsMesh) return;
    const wb = G.buf();
    for (const w of walls) {
        G.box(wb, w.x0, 0, w.z0, w.x1, WH - 0.14, w.z1, [0.11, 0.16, 0.28], true);
        G.box(wb, w.x0 - 0.04, WH - 0.14, w.z0 - 0.04, w.x1 + 0.04, WH, w.z1 + 0.04, [0.22, 0.34, 0.58]);
    }
    R.update(wallsMesh, G.fin(wb));
}

const zbuf = tbuf(2048), zhbuf = tbuf(2048), lbuf = tbuf(4096), hbuf = tbuf(4096), litIdx = [];
let timerKey = '';
function syncZonesMesh(A, B) {
    if (!R || !zonesMesh) return;
    const k = `${A.x},${A.z},${A.h},${zh2(A)}|${B.x},${B.z},${B.h},${zh2(B)}`;
    if (zoneKey === k) return;
    zoneKey = k;
    zbuf.n = zhbuf.n = 0;
    const r = 0.052, rh = 0.16;
    [[A, [0.17, 0.68, 0.42], [0.16, 0.66, 0.42]], [B, [0.13, 0.90, 0.52], [0.12, 0.88, 0.50]]].forEach(([z, col, hcol]) => {
        const i0 = Math.round((z.x - z.h + H) / LP), j0 = Math.round((z.z - zh2(z) + H) / LP), n = z.h * 14, nz = zh2(z) * 14;
        for (let j = j0; j < j0 + nz; j++) {
            const n2 = j % 14; if (n2 == 0 || n2 == 13) continue;
            const lz = -H + (j + .5) * LP;
            for (let i = i0; i < i0 + n; i++) {
                const m = i % 14; if (m == 0 || m == 13) continue;
                const lx = -H + (i + .5) * LP;
                ledDome(zbuf, lx, .012, lz, r, col, .5, .6);
                ledDisc(zhbuf, lx, .016, lz, rh, hcol);
            }
        }
    });
    R.update(zonesMesh, tview(zbuf));
    R.update(zonesHaloMesh, tview(zhbuf));
}

function addWallTimer3D(b, mx, mz, ux, uz, nx, nz, ts, lit) {
    const K = 1.45, dw = .72 * K, dh = 1.18 * K, gap = .22 * K, dotW = .20 * K, y0 = 2.9, off = 0.075;
    const chars = [...ts];
    const totalW = chars.reduce((s, ch, idx) => s + (ch === '.' ? dotW : dw) + (idx ? gap : 0), 0);
    let cur = -totalW / 2;
    const pt = (u, v, d = off) => [mx + nx * d + u * ux, y0 + v, mz + nz * d + u * uz];
    const dim = [0.22, 0.04, 0.05], nrm = [nx, 0, nz];
    for (const ch of chars) {
        if (ch === '.') {
            const cx = cur + dotW / 2, a = .07 * K, c0 = .02 * K, c1 = .16 * K;
            G.quad(b, nrm, pt(cx - a, c0), pt(cx + a, c0), pt(cx + a, c1), pt(cx - a, c1), lit);
            cur += dotW + gap;
            continue;
        }
        const mask = SEG7_MASK[+ch] || 0;
        for (let i = 0; i < 7; i++) {
            const on = (mask >> (6 - i)) & 1, col = on ? lit : dim, d = on ? off : off - 0.006;
            if (SEG7_H[i]) {
                const [a, e, vc] = SEG7_H[i], u0 = cur + a * dw, u1 = cur + e * dw, y = vc * dh, bv = .07 * dw, ht = .07 * dh;
                G.polyFan(b, nrm, [pt(u0, y, d), pt(u0 + bv, y + ht, d), pt(u1 - bv, y + ht, d), pt(u1, y, d), pt(u1 - bv, y - ht, d), pt(u0 + bv, y - ht, d)], col);
            } else {
                const [uc, va, vb] = SEG7_V[i], u = cur + uc * dw, v0 = va * dh, v1 = vb * dh, ht = .085 * dw, bv = .065 * dh;
                G.polyFan(b, nrm, [pt(u, v0, d), pt(u - ht, v0 + bv, d), pt(u - ht, v1 - bv, d), pt(u, v1, d), pt(u + ht, v1 - bv, d), pt(u + ht, v0 + bv, d)], col);
            }
        }
        cur += dw + gap;
    }
}

function updateDynamicGL(tv, A, B) {
    if (!R || !laserMesh) return;
    litIdx.length = 0;
    for (const h of hz) for (const q of quadsC(h)) {
        let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
        for (let t = 0; t < 4; t++) { const p = q[t]; if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < z0) z0 = p[1]; if (p[1] > z1) z1 = p[1]; }
        const [i0, i1] = lr(x0, x1), [j0, j1] = lr(z0, z1);
        for (let j = j0; j <= j1; j++) {
            const n2 = j % 14; if (n2 == 0 || n2 == 13) continue;
            const cz = -H + (j + .5) * LP, row = j * NL;
            for (let i = i0; i <= i1; i++) {
                const m = i % 14; if (m == 0 || m == 13) continue;
                const idx = row + i, cx = -H + (i + .5) * LP;
                if (Math.abs(cx - A.x) <= A.h && Math.abs(cz - A.z) <= zh2(A)) continue;   // pas de rouge sur le vert
                if (Math.abs(cx - B.x) <= B.h && Math.abs(cz - B.z) <= zh2(B)) continue;
                if (!LC[idx] && inQ(q, cx, cz)) { LC[idx] = 1; litIdx.push(idx); }
            }
        }
    }
    lbuf.n = hbuf.n = 0;
    const r = 0.054, rh = 0.17, red = [1, 0.16, 0.10];
    for (let k = 0; k < litIdx.length; k++) {
        const idx = litIdx[k]; LC[idx] = 0;
        const lx = -H + ((idx % NL) + .5) * LP, lz = -H + ((idx / NL | 0) + .5) * LP;
        ledDome(lbuf, lx, .020, lz, r, red, .6, .55);
        ledDisc(hbuf, lx, .018, lz, rh, red);
    }
    R.update(laserMesh, tview(lbuf));
    R.update(laserHaloMesh, tview(hbuf));
    // horloges murales : reconstruites uniquement quand le texte ou le clignotement change
    const ts = tv.toFixed(1), bl = tv < 5 && Math.floor(performance.now() / 180) % 2 ? 1 : 0, key = ts + bl;
    if (key !== timerKey) {
        timerKey = key;
        const tb = G.buf(), lit = bl ? [1, 0.48, 0.48] : [1, 0.18, 0.18];
        for (let i = 0; i < 4; i++) {
            const p = WALL_RECTS[i], q = WALL_RECTS[(i + 1) % 4];
            const ux = (p[0] - q[0]) / (2 * HO), uz = (p[1] - q[1]) / (2 * HO);
            addWallTimer3D(tb, (p[0] + q[0]) * .5, (p[1] + q[1]) * .5, ux, uz, uz, -ux, ts, lit);
        }
        R.update(timerMesh, G.fin(tb));
    }
}

// Culling des blocs de LEDs hors champ (conservateur : un coin derrière la caméra => bloc dessiné)
function drawLedChunks() {
    for (const c of ledChunks) {
        let l = 0, r = 0, t = 0, b = 0, vis = true;
        for (let k = 0; k < 4; k++) {
            const p = cam3.project(k & 1 ? c.x1 : c.x0, .02, k & 2 ? c.z1 : c.z0, W, Hc);
            if (!p) { vis = true; l = r = t = b = 0; break; }
            if (p[0] < -60) l++; if (p[0] > W + 60) r++; if (p[1] < -60) t++; if (p[1] > Hc + 60) b++;
        }
        if (l === 4 || r === 4 || t === 4 || b === 4) vis = false;
        if (vis) R.draw(c.m);
    }
}

function drawChar(f, c) {
    const air = f.y > .05, { ms, fw: fFwd, sv: fSide, ph: fPh } = f;
    const hu = .80 - .08 * ms + Math.abs(Math.sin(fPh)) * .055 * ms + Math.sin(Date.now() / 450) * .012 * (1 - ms);
    const lean = .14 * Math.max(0, fFwd) + (air ? .10 : 0), roll = -fSide * .10;
    let cc = colCache.get(c);
    if (!cc) colCache.set(c, cc = [new Float32Array(c), new Float32Array(c.map(v => v * 0.82)), new Float32Array(c.map(v => v * 0.56))]);
    const [colMain, colArm, colLeg] = cc;
    G.m4TRS(M_ROOT, f.x, f.y, f.z, 0, f.yaw, 0);
    G.m4TRS(M_TMP, 0, hu, 0, lean, 0, roll);
    G.m4Mul(M_TORSO, M_ROOT, M_TMP);
    R.draw(mTorso, M_TORSO, colMain);
    G.m4TRS(M_TMP, 0, .54, .02, -lean * .35, 0, -roll * .3);
    G.m4Mul(M_SUB, M_TORSO, M_TMP);
    R.draw(mHead, M_SUB, colMain);
    for (const sd of [1, -1]) {
        const o = sd > 0 ? 0 : Math.PI;
        let a = Math.sin(fPh + o) * .78 * ms, b = a - (.5 + .5 * Math.cos(fPh + o)) * .92 * ms;
        if (air) { a = sd > 0 ? .7 : .2; b = a - 1.0; }
        G.m4TRS(M_TMP, sd * .14, hu, 0, -a, 0, 0, 1.05, .40, 1.05);
        G.m4Mul(M_SUB, M_ROOT, M_TMP);
        R.draw(mLimb, M_SUB, colLeg);
        G.m4TRS(M_TMP, sd * .14, hu - .40 * Math.cos(a), .40 * Math.sin(a), -b, 0, 0, .92, .40, .92);
        G.m4Mul(M_SUB, M_ROOT, M_TMP);
        R.draw(mLimb, M_SUB, colLeg);
        G.m4TRS(M_TMP, sd * .14, hu - .40 * Math.cos(a) - .39 * Math.cos(b), .40 * Math.sin(a) + .39 * Math.sin(b), -b * .35, 0, 0);
        G.m4Mul(M_SUB, M_ROOT, M_TMP);
        R.draw(mShoe, M_SUB, colMain);
        let ax = Math.sin(fPh + o + Math.PI) * .90 * ms, ay = ax + .35 + .50 * ms;
        if (air) { ax = .65; ay = 1.15; }
        if (f.at > 0 && sd > 0) { ax = 1.55 * Math.sin(Math.PI * f.at); ay = ax; }
        G.m4TRS(M_TMP, sd * .30, .46, 0, -ax, 0, sd * .10, .82, .30, .82);
        G.m4Mul(M_SUB, M_TORSO, M_TMP);
        R.draw(mLimb, M_SUB, colArm);
        G.m4TRS(M_TMP, 0, -1, 0, -(ay - ax), 0, 0, .88, .93, .88);
        G.m4Mul(M_SUB2, M_SUB, M_TMP);
        R.draw(mLimb, M_SUB2, colArm);
        G.m4TRS(M_TMP, 0, -1, 0, 0, 0, 0);
        G.m4Mul(M_SUB, M_SUB2, M_TMP);
        R.draw(mHand, M_SUB, colMain);
    }
}

function label2D(f, name, col) {
    const p = cam3.project(f.x, f.y + 1.58, f.z, W, Hc);
    if (!p || p[2] < .8) return;
    const x = p[0], y = p[1], s = Math.max(10, Math.min(16, 110 / p[2]));
    octx.font = `700 ${s}px sans-serif`;
    const w = octx.measureText(name).width + 12;
    octx.fillStyle = 'rgba(2,10,24,.72)'; octx.fillRect(x - w / 2, y - s / 2 - 3, w, s + 6);
    octx.fillStyle = col; octx.fillText(name, x, y + 1);
}

initGLScene();
fit();
function draw() {
    const sp = !alive && specT >= 0 ? poses[specT] : null, vp = sp || P, vyaw = sp ? sYaw : yaw, vpitch = sp ? .35 : pitch;
    const [A, B] = MULTI ? [mZone.a, mZone.b] : zn(me, sc), tv = Math.max(0, MULTI ? (started ? (mZone.dl - N.serverNow()) / 1000 : (mZone.dl - startAt) / 1000) : tm);
    ensureWalls(MULTI ? mZone.k : sc, A, B);
    hud = { tm: tv, sc: sp ? sp.sc : sc };
    if (R) {
        const cp = Math.cos(vpitch), spn = Math.sin(vpitch), sy = Math.sin(vyaw), cy = Math.cos(vyaw);
        const ex = cl(vp.x - sy * cp * 6, -CAM_LIM, CAM_LIM), ey = 1 + vp.y * .6 + spn * 6, ez = cl(vp.z - cy * cp * 6, -CAM_LIM, CAM_LIM);
        cam3.look(ex, ey, ez, vp.x, vp.y + .9, vp.z);
        syncZonesMesh(A, B);
        updateDynamicGL(tv, A, B);
        R.begin(cam3);
        R.draw(arenaMesh);
        drawLedChunks();
        R.draw(wallsMesh);
        R.draw(zonesMesh, G.IDENT, undefined, 0.85);
        R.draw(laserMesh, G.IDENT, undefined, 0.95);
        R.draw(timerMesh, G.IDENT, undefined, 0.95);
        const figs = [];
        if (!MULTI || alive) figs.push({ f: { x: P.x, y: P.y, z: P.z, yaw, ms, fw, sv, ph, at: atkA }, c: MULTI ? PCOL[me % 8] : SOLOC });
        if (MULTI) poses.forEach((p, i) => { if (p) figs.push({ f: p, c: PCOL[i % 8], n: seats[i].n, h: HEX[i % 8] }); });
        for (const o of figs) drawChar(o.f, o.c);
        R.blend(true, true);
        R.draw(zonesHaloMesh, G.IDENT, undefined, 1.0, 0.5);
        R.draw(laserHaloMesh, G.IDENT, undefined, 1.0, 0.6);
        R.blend(true);
        for (const o of figs) {
            const sr = .5 / (1 + o.f.y * .7);
            G.m4TRS(M_TMP, o.f.x, .025, o.f.z, 0, 0, 0, sr, 1, sr);
            R.draw(mShadow, M_TMP, undefined, 1.0, Math.max(.26, .56 - .14 * o.f.y));
        }
        G.m4TRS(M_TMP, B.x, 0, B.z, 0, 0, 0);
        R.draw(mBeacon, M_TMP, undefined, 1.0, 0.42);
        R.blend(false);
    }
    octx.clearRect(0, 0, W, Hc);
    octx.textAlign = 'center'; octx.textBaseline = 'middle';
    if (MULTI) poses.forEach((p, i) => { if (p) label2D(p, seats[i].n, HEX[i % 8]); });
    octx.save(); octx.translate(W / 2, 50); octx.rotate(Math.atan2(B.x - vp.x, B.z - vp.z) - vyaw);
    octx.fillStyle = '#1fd27a'; octx.beginPath(); octx.moveTo(0, -14); octx.lineTo(10, 10); octx.lineTo(0, 5); octx.lineTo(-10, 10); octx.fill(); octx.restore();
}

let last = 0, lastTt = '';
function loop(t) {
    requestAnimationFrame(loop);
    const dt = Math.min(.05, (t - last) / 1e3); last = t;
    if (!P) return;
    if (!paused) update(dt);
    draw();
    const tt = hud.tm.toFixed(1); if (tt !== lastTt) { lastTt = tt; $('tm').textContent = tt; $('tm').classList.toggle('bad', hud.tm < 5); }
    if (hud.sc !== lastSc) { lastSc = hud.sc; $('sc').textContent = hud.sc; }
}

const begin = () => { if (MULTI || started || ended || paused || document.querySelector('.cq-overlay.open')) return; started = true; $('info').textContent = ''; };
const KM = { KeyW: 'up', ArrowUp: 'up', KeyS: 'dn', ArrowDown: 'dn', KeyA: 'lf', ArrowLeft: 'lf', KeyD: 'rt', ArrowRight: 'rt', Space: 'sp' };
addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; keys.sh = e.shiftKey; const k = KM[e.code]; if (!k) return; e.preventDefault(); keys[k] = true; begin(); });
addEventListener('keyup', e => { keys.sh = e.shiftKey; const k = KM[e.code]; if (k) keys[k] = false; });

function hitMe(dx, dz) { pushVx = cl(pushVx + dx * 34, -40, 40); pushVz = cl(pushVz + dz * 34, -40, 40); }
function atk() {
    if (!started || ended || paused || !alive || atkCd > 0) return;
    atkCd = .5; atkA = 1; atkSeq++; atkTgt = -1; adx = adz = 0;
    if (!MULTI) return;
    const fx = Math.sin(yaw), fz = Math.cos(yaw); let bd = 3;
    poses.forEach((o, i) => {
        if (!o || i === me || dd[i] !== null || Math.abs(P.y - o.y) > 2) return;
        const dx = o.x - P.x, dz = o.z - P.z, d = Math.hypot(dx, dz);
        if (d < bd && d > 1e-3 && (dx * fx + dz * fz) / d > -.2) { bd = d; atkTgt = i; adx = dx / d; adz = dz / d; }
    });
    lastSend = 0;
}
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
try { if (isT) screen.orientation.lock('landscape').catch(() => { }); } catch { }
const rotP = () => isT && innerHeight > innerWidth;
const lp = e => rotP() ? [e.clientY, document.documentElement.clientWidth - e.clientX] : [e.clientX, e.clientY];
const so = () => { if (rotP()) { const s = $('stage'); return [s.offsetLeft, s.offsetTop]; } const r = cv.getBoundingClientRect(); return [r.left, r.top]; };
const st = $('stick'), kn = st.firstElementChild;
cv.addEventListener('pointerdown', e => {
    begin();
    try { cv.setPointerCapture?.(e.pointerId); } catch { /* pointeur déjà inactif */ }
    if (e.pointerType === 'mouse') { if (document.pointerLockElement === cv) { if (e.button === 0) atk(); } else lock(); return; }
    const [x, y] = lp(e);
    if (x < document.body.clientWidth / 2 && !ls) {
        const [ox, oy] = so();
        ls = { id: e.pointerId, x, y };
        st.style.left = x - ox + 'px'; st.style.top = y - oy + 'px'; kn.style.transform = ''; st.hidden = false;
    } else if (!rs) rs = { id: e.pointerId, x, y, t: performance.now(), m: 0 };
});
cv.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse') return;
    const [x, y] = lp(e);
    if (ls && e.pointerId === ls.id) {
        const dx = x - ls.x, dy = y - ls.y, l = Math.hypot(dx, dy) || 1, k = Math.min(l, 50) / l;
        mv.x = dx * k / 50; mv.y = -dy * k / 50; kn.style.transform = `translate(${dx * k}px,${dy * k}px)`;
    } else if (rs && e.pointerId === rs.id) {
        rs.m += Math.abs(x - rs.x) + Math.abs(y - rs.y); yaw += (x - rs.x) * .006; pitch = cl(pitch + (y - rs.y) * .004, .12, .9); rs.x = x; rs.y = y;
    }
});
const up = e => {
    if (md && e.pointerId === md.id) md = null;
    if (ls && e.pointerId === ls.id) { ls = null; mv.x = mv.y = 0; st.hidden = true; }
    if (rs && e.pointerId === rs.id) { if (e.type === 'pointerup' && performance.now() - rs.t < 400 && rs.m < 30) atk(); rs = null; }
};
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
const jbtn = $('jb'); jbtn.hidden = !isT;
jbtn.onpointerdown = e => { e.preventDefault(); begin(); jb = true; };
jbtn.onpointerup = jbtn.onpointercancel = jbtn.onpointerleave = () => { jb = false; };

function lock() { if (!isT && !paused && !ended && alive && document.pointerLockElement !== cv) try { const r = cv.requestPointerLock(); r && r.catch && r.catch(() => { }); } catch { } }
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
        const upData = { state: 'playing', seed: newSeed, startAt: newStart, zone: { k: 0, a: [0, 0, 2, 2], b: zarr(z0b), dl: Math.round(newStart + BASE_TM * 1000) } };
        for (const s of seats) {
            upData[`players/${s.u}/dead`] = null;
            upData[`players/${s.u}/ps`] = null;
            upData[`players/${s.u}/sc`] = null;
        }
        upd(upData);
        return;
    }
    $('endOverlay').classList.remove('open'); $('recordMessagePopup').classList.remove('open'); pendW = null; reset(); lock();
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