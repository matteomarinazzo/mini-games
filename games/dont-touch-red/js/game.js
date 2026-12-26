import * as N from './net.js';
import * as G from './core/gl.js';
const H = 16, KEY = 'dont-touch-red', NK = 'mg_player_name', $ = id => document.getElementById(id);
const qs = new URLSearchParams(location.search), MULTI = qs.get('mode') === 'multi', CODE = N.code(qs.get('room'));
const cv = $('cv'), isT = matchMedia('(pointer:coarse)').matches;
const ov = document.createElement('canvas');
ov.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;display:block;';
$('stage').insertBefore(ov, $('stick'));
const octx = ov.getContext('2d');
let R = null; try { R = G.createGL(cv); } catch (e) { console.error(e); }
const cam3 = G.createCamera(62, 0.1, 90);
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const mb = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const HEX = ['#ffd166', '#4cc9f0', '#b388ff', '#ff9f1c', '#2ee6a6', '#f72585', '#8d99ff', '#e0e0e0'], rgbOf = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16) / 255);
const A_ = v => Array.isArray(v) ? v : (v && typeof v === 'object' ? Object.values(v) : []);
const keys = {}, mv = { x: 0, y: 0 };
let atkSeq = 0, atkTgt = -1, adx = 0, adz = 0, atkCd = 0, atkA = 0, pendW = null, fb = null, net = null, wrec = null, spM = 1, fw = 0, sv = 0, ms = 0, ph = 0, W = 1, Hc = 1, P, yaw, pitch, sc, tm, hz, sn, started, paused, ended, jb = false, ls = null, rs = null, md = null;
let seats = [], me = 0, SEED = 0, startAt = 0, room = null, zc = {}, rn = Math.random, hT = 0, dl = 0, alive = true, dd = [], dLocal = null, rem = [], poses = [], specT = -1, sYaw = 0, lastSend = 0, pk = 0, ddT = 0, hbT = null, unsub = null, hud = { tm: 15, sc: 0 }, lastSc = -1, pvx = 0, pvz = 0, pushVx = 0, pushVz = 0, mZone = null, advK = -1, walls = [], wallK = -1, roundSeed = 1, zoneKey = '';
const SPR = 1.55, BASE_TM = 15, WH = 2.5, PR2 = 0.84, OUT = 8, HO = H + OUT, CAM_LIM = HO - 1.2, WALL_Y = 8;

function fit() {
    const s_ = $('stage'), d = Math.min(devicePixelRatio || 1, 1.5), w = s_.clientWidth, h = s_.clientHeight;
    if (!w || !h) return;
    W = w; Hc = h;
    if (R) cam3.aspect = R.resize(W, Hc, devicePixelRatio || 1);
    ov.width = Math.max(2, Math.round(W * d)); ov.height = Math.max(2, Math.round(Hc * d));
    octx.setTransform(d, 0, 0, d, 0, 0);
    if (P) { const k = fdt; fdt = 0; draw(); fdt = k; }   // évite une image noire au redimensionnement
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
    zc = {}; hz = []; sn = 1; hT = 0; sc = 0; tm = BASE_TM; alive = true; started = ended = paused = false; spM = 1; atkSeq = 0; atkCd = atkA = 0; fw = sv = ms = ph = 0; pushVx = pushVz = 0; dLocal = null; specT = -1; lastSc = -1; walls = []; wallK = -1; zoneKey = ''; AN = []; wave = gFl = hitF = 0;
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
    const kk = Math.min(1, 10 * dt); fw += (f - fw) * kk; sv += (s - sv) * kk; ms += (mg - ms) * kk; ph += dt * gait(ms);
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
        r.ph += dt * gait(d.ms); r.at = Math.max(0, (r.at || 0) - dt / .25);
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
    alive = false; hitF = 1;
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

// ── Rendu : salle fermée, sol LED, robots articulés ──
const NL = G.NLED, LP = 1 / 7, LC = new Uint8Array(NL * NL), lr = (a, b) => [Math.max(0, Math.ceil((a + H) / LP - .5)), Math.min(NL - 1, Math.floor((b + H) / LP - .5))];
const LED = new Uint8Array(NL * NL), ACT = new Int32Array(NL * NL), GN = 48, GA = new Float32Array(GN * GN * 3), GB = new Float32Array(GN * GN * 3), GLOW = new Uint8Array(GN * GN * 4);
const SEG7_MASK = [0x7E, 0x30, 0x6D, 0x79, 0x33, 0x5B, 0x5F, 0x70, 0x7F, 0x7B];
const SEG7_H = [[.10, .90, .92], null, null, [.10, .90, .08], null, null, [.10, .90, .50]];
const SEG7_V = [null, [.90, .51, .91], [.90, .09, .49], null, [.10, .09, .49], [.10, .51, .91], null];
const WR = [[-HO, -HO], [HO, -HO], [HO, HO], [-HO, HO]];
const WB = WR.map((p, i) => { const q = WR[(i + 1) % 4], ux = (p[0] - q[0]) / (2 * HO), uz = (p[1] - q[1]) / (2 * HO); return { mx: (p[0] + q[0]) / 2, mz: (p[1] + q[1]) / 2, ux, uz, nx: uz, nz: -ux }; });
const m16 = () => new Float32Array(16), pal18 = () => { const p = new Float32Array(G.BONES * 16); for (let k = 0; k < G.BONES; k++) for (let a = 0; a < 4; a++) p[k * 16 + a * 5] = 1; return p; };
const PCOL = HEX.map(rgbOf), BODY = PCOL.map(c => new Float32Array(c.map(v => .12 + v * .84))), ACC = PCOL.map(c => new Float32Array(c.map(v => .10 + v * .9)));
const SBODY = new Float32Array([.80, .84, .92]), SACC = new Float32Array([.03, .50, 1]), GREEN = [.06, 1, .42], NEON = [.10, .40, 1];
let nAct = 0, ME = {}, wave = 0, waveR = 0, waveP = [0, 0], gFl = 0, hitF = 0, fdt = 0, rT = 0, timerKey = '', AN = [], ftX = 0, ftZ = 0;

function buildRoom() {
    const b = G.buf(), wbox = (w, u0, y0, d0, u1, y1, d1, bev) => {
        const xa = w.mx + u0 * w.ux + d0 * w.nx, xb = w.mx + u1 * w.ux + d1 * w.nx, za = w.mz + u0 * w.uz + d0 * w.nz, zb = w.mz + u1 * w.uz + d1 * w.nz;
        G.box(b, Math.min(xa, xb), y0, Math.min(za, zb), Math.max(xa, xb), y1, Math.max(za, zb), bev);
    };
    const DK = [.20, .23, .30], NE = [1, 1, 1];
    for (const w of WB) {
        G.pen(b, [.13, .15, .21], 6); wbox(w, -HO, 0, -.4, HO, WALL_Y, 0);
        for (let c = 0; c < 12; c++) {
            const u = -24 + c * 4, door = c === 2, vent = c === 9;
            [[.62, 2.42], [2.6, 4.86], [5.04, 6.86]].forEach(([y0, y1], r) => {
                if ((c === 5 || c === 6) && r === 1 || door && r < 2) return;
                const s = [.27, .245, .285][(c * 5 + r * 3) % 3];
                if (vent && r === 1) {
                    G.pen(b, [.08, .09, .12], 0); wbox(w, u + .3, y0 + .1, 0, u + 3.7, y1 - .1, .04);
                    G.pen(b, [.30, .34, .42], 0); for (let k = 0; k < 8; k++) wbox(w, u + .4, y0 + .2 + k * .25, .04, u + 3.6, y0 + .32 + k * .25, .13, .02);
                    return;
                }
                G.pen(b, [s, s * 1.12, s * 1.42], 6); wbox(w, u + .26, y0, 0, u + 3.74, y1, .13, .07);
                if (r === 0) { G.pen(b, [.16, .18, .24], 6); wbox(w, u + .8, y0 + .4, .13, u + 3.2, y1 - .4, .16, .02); }
            });
            if (c % 2) {   // néons verticaux
                G.pen(b, DK, 0); wbox(w, u - .17, .5, 0, u + .17, 7.05, .15, .03);
                G.pen(b, NE, 7, .75); wbox(w, u - .04, .75, .15, u + .04, 6.85, .175);
            }
        }
        // porte blindée
        G.pen(b, [.33, .37, .46], 0); wbox(w, -15.85, 0, 0, -15.45, 4.8, .3, .05); wbox(w, -12.55, 0, 0, -12.15, 4.8, .3, .05); wbox(w, -15.85, 4.4, 0, -12.15, 4.86, .32, .05);
        for (const s of [0, 1]) {
            G.pen(b, [.22, .25, .33], 6); wbox(w, -15.45 + s * 1.46, .04, 0, -14.01 + s * 1.46, 4.4, .12, .05);
            G.pen(b, [.15, .17, .23], 6); for (let k = 0; k < 3; k++) wbox(w, -15.22 + s * 1.46, .5 + k * 1.3, .12, -14.24 + s * 1.46, 1.5 + k * 1.3, .16, .03);
        }
        G.pen(b, [.85, .92, 1], 8, .6); wbox(w, -14.6, 4.58, .32, -13.4, 4.66, .34);
        // bandeaux
        G.pen(b, DK, 0); wbox(w, -HO, 0, 0, HO, .5, .17, .03); wbox(w, -HO, 7.05, 0, HO, 7.55, .28, .04);
        G.pen(b, NE, 7, .8); wbox(w, -HO, .27, .17, HO, .33, .19); wbox(w, -HO, 7.27, .28, HO, 7.34, .30);
        // horloge
        G.pen(b, [.24, .27, .35], 0); wbox(w, -3.3, 2.48, 0, 3.3, 5.0, .17, .06);
        G.pen(b, [.02, .02, .03], 5); wbox(w, -3.0, 2.70, .17, 3.0, 4.80, .185);
        G.pen(b, [.36, .40, .50], 0); for (const u of [-3.14, 3.14]) for (const y of [2.62, 4.86]) wbox(w, u - .05, y - .05, .17, u + .05, y + .05, .2, .015);
    }
    // plafond
    G.pen(b, [.11, .125, .17], 6); G.quad(b, [0, -1, 0], [-HO, WALL_Y, -HO], [HO, WALL_Y, -HO], [HO, WALL_Y, HO], [-HO, WALL_Y, HO]);
    for (const k of [-20, -12, -4, 4, 12, 20]) {
        G.pen(b, [.20, .23, .30], 0); G.box(b, k - .16, 7.62, -HO, k + .16, 8, HO, .03); G.box(b, -HO, 7.70, k - .12, HO, 8, k + .12, .03);
    }
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
        G.pen(b, [.22, .25, .32], 0); G.box(b, i * 8 - 1.9, 7.74, j * 8 - .52, i * 8 + 1.9, 7.95, j * 8 + .52, .04);
        G.pen(b, [.60, .69, .82], 8, .30); G.box(b, i * 8 - 1.68, 7.70, j * 8 - .32, i * 8 + 1.68, 7.75, j * 8 + .32);
    }
    for (const s of [-1, 1]) for (const o of [22.9, 23.25]) {
        G.pen(b, [.42, .46, .55], 4);
        G.loft(b, [[-HO, .07], [HO, .07]], { n: 8, m: G.at(s * o, 7.75, 0, Math.PI / 2) }); G.loft(b, [[-HO, .07], [HO, .07]], { n: 8, m: G.at(0, 7.75, s * o, 0, 0, Math.PI / 2) });
    }
    // barrière
    const BH = 1.15, g = G.buf();
    for (const s of [-1, 1]) for (const ax of [0, 1]) {
        const e = s * (H + .07), bx = (a0, y0, d0, a1, y1, d1, bev) => ax ? G.box(b, e + d0, y0, a0, e + d1, y1, a1, bev) : G.box(b, a0, y0, e + d0, a1, y1, e + d1, bev);
        G.pen(b, [.26, .30, .39], 0); bx(-H - .14, 0, -.09, H + .14, .2, .09, .03); bx(-H - .14, BH - .1, -.055, H + .14, BH, .055, .02);
        G.pen(b, NE, 7, .55); bx(-H - .1, BH, -.014, H + .1, BH + .012, .014);
        for (let k = -H; k <= H; k += 2) {
            const q = cl(k, -H + .001, H - .001);
            G.pen(b, [.34, .38, .48], 0); bx(q - .065, 0, -.075, q + .065, BH + .03, .075, .02);
            if (k < H) {
                G.pen(g, [1, 1, 1], 3); const n = ax ? [1, 0, 0] : [0, 0, 1], pt = (a, y) => ax ? [e, y, a] : [a, y, e];
                G.quad(g, n, pt(k + .07, .22), pt(k + 1.93, .22), pt(k + 1.93, BH - .1), pt(k + .07, BH - .1));
            }
        }
    }
    return [b, g];
}

// Robot : 0 bassin, 1 abdomen, 2 torse, 3 tête, 4-5 bras, 6-7 avant-bras, 8-9 mains, 10-11 cuisses, 12-13 tibias, 14-15 pieds, 16-17 orteils (droite, gauche)
const L1 = .40, L2 = .40, ANK = .085, SHX = .232, UA = .27, FA = .25;
function buildRobot() {
    const b = G.buf(), W1 = [1, 1, 1], WH_ = [.62, .66, .74], GR = [.25, .28, .34], BK = [.13, .145, .18], ST = [.80, .84, .92], HP = Math.PI / 2;
    const sh = () => G.pen(b, W1, 1), wh = () => G.pen(b, WH_, 2), gr = () => G.pen(b, GR, 0), bk = () => G.pen(b, BK, 0), stl = () => G.pen(b, ST, 4), em = (g = .9) => G.pen(b, W1, 3, g);
    const cylX = (x, y, z, r, w, n = 14) => G.loft(b, [[-w / 2, r - .006], [-w / 2 + .006, r], [w / 2 - .006, r], [w / 2, r - .006]], { n, m: G.at(x, y, z, 0, 0, HP) });
    const TOR = [[-.005, .10, .078], [.012, .122, .092], [.075, .150, .108, 0, .004], [.15, .178, .124, 0, .008], [.235, .190, .122, 0, .006], [.285, .172, .106, 0, .002], [.318, .125, .086], [.33, .10, .074]];
    const HEL = [[.052, .050, .062, 0, .008], [.064, .082, .098, 0, .008], [.10, .104, .122, 0, .006], [.17, .117, .136, 0, .002], [.235, .114, .132], [.285, .092, .108], [.318, .054, .066], [.33, .0, .0]];
    const FOR = [[-.212, .036, .041], [-.195, .043, .049], [-.12, .057, .064], [-.055, .054, .060], [-.040, .042, .046]];
    const THI = [[-.325, .048, .055], [-.305, .058, .066, 0, .002], [-.22, .074, .083, 0, .005], [-.12, .081, .091, 0, .006], [-.056, .074, .082, 0, .004], [-.040, .058, .064, 0, .002]];
    const SHI = [[-.342, .034, .039], [-.325, .042, .048], [-.24, .052, .062, 0, -.010], [-.145, .063, .077, 0, -.016], [-.080, .058, .068, 0, -.010], [-.062, .044, .050, 0, -.004]];
    const groove = (r, y, e, off = .0012) => { bk(); G.skin(b, r, y - .0028, y + .0028, off, 0, Math.PI - .001, e, 26, 1); };
    // bassin
    b.b = 0; gr(); b.b = 0; G.ball(b, 0, -.045, 0, .062); for (const s of [1, -1]) G.ball(b, s * .10, -.03, 0, .066);
    sh(); G.loft(b, [[-.055, .055, .06], [-.045, .10, .082], [.0, .138, .098], [.045, .134, .094], [.06, .12, .085]], { e: 3, n: 20 });
    bk(); G.loft(b, [[.055, .122, .088], [.062, .130, .094], [.088, .130, .094], [.096, .115, .08]], { e: 2.8, n: 18 });
    em(.7); for (const s of [1, -1]) cylX(s * .137, .005, 0, .017, .012, 10);
    wh(); G.loft(b, [[-.05, .035, .02, 0, -.09], [-.03, .06, .022, 0, -.094], [.035, .066, .02, 0, -.092], [.045, .05, .015, 0, -.09]], { e: 3, n: 12 });
    // abdomen
    b.b = 1;
    for (let k = 0; k < 4; k++) { const y = k * .029 - .005, r = .098 + k * .004; G.pen(b, k % 2 ? BK : GR, 0); G.loft(b, [[y, r - .012, r * .74 - .012], [y + .006, r, r * .76], [y + .021, r, r * .76], [y + .027, r - .012, r * .74 - .012]], { e: 2.5, n: 16 }); }
    // torse
    b.b = 2; sh();
    G.loft(b, TOR, { e: 2.9, n: 26 }); groove(TOR, .098, 2.9);
    bk(); G.loft(b, [[.322, .098, .08], [.332, .102, .084], [.346, .096, .08], [.352, .07, .06]], { e: 2.2, n: 18 });
    for (const s of [0, Math.PI]) G.skin(b, TOR, .125, .205, .002, s, .40, 2.9);
    gr(); G.loft(b, [[-.004, .046], [.004, .05], [.010, .05], [.014, .044]], { n: 18, m: G.at(0, .205, .122, HP - .06) });
    em(1); G.loft(b, [[.010, .034], [.017, .030], [.019, .0]], { n: 16, m: G.at(0, .205, .122, HP - .06) });
    wh(); for (const s of [1, -1]) G.loft(b, [[.10, .02, .012, s * .075, .118], [.112, .036, .016, s * .08, .121], [.15, .038, .015, s * .083, .125], [.16, .025, .01, s * .083, .124]], { e: 3, n: 12 });
    bk(); G.box(b, -.112, .035, -.185, .112, .285, -.085, .018);
    sh(); for (const s of [1, -1]) G.loft(b, [[.02, .030, .024, s * .068, -.172], [.034, .046, .038, s * .068, -.176], [.27, .046, .038, s * .068, -.176], [.30, .028, .022, s * .068, -.166]], { e: 3, n: 14 });
    gr(); G.box(b, -.020, .05, -.215, .020, .275, -.18, .006);
    em(1); G.box(b, -.0095, .07, -.2185, .0095, .255, -.212); for (const s of [1, -1]) for (let k = 0; k < 3; k++) G.box(b, s * .068 - .014, .215 + k * .02, -.2165, s * .068 + .014, .224 + k * .02, -.211);
    stl(); for (const s of [1, -1]) G.loft(b, [[-.02, .030], [-.012, .032], [.015, .024], [.03, .022]], { n: 14, m: G.at(s * .068, .0, -.172) });
    em(.8); for (const s of [1, -1]) G.loft(b, [[-.0215, .022], [-.0205, .022]], { n: 12, m: G.at(s * .068, 0, -.172) });
    gr(); for (const s of [1, -1]) G.ball(b, s * .200, .255, 0, .058);
    // tête
    b.b = 3;
    for (let k = 0; k < 3; k++) { G.pen(b, k % 2 ? GR : BK, 0); const y = .002 + k * .02; G.loft(b, [[y, .044], [y + .004, .05], [y + .016, .05], [y + .02, .044]], { n: 14 }); }
    sh(); G.loft(b, HEL, { e: 2.45, n: 28 }); groove(HEL, .262, 2.45);
    bk(); G.skin(b, HEL, .070, .112, .003, HP, .60, 2.45, 10);
    G.pen(b, [.02, .025, .04], 5); G.loft(b, [[.118, .108, .130, 0, .006], [.126, .1145, .1375, 0, .005], [.18, .1215, .1415, 0, .002], [.232, .1185, .1375], [.242, .112, .131]], { e: 2.45, n: 18, a0: HP - 1.22, a1: HP + 1.22 });
    em(1); for (const s of [1, -1]) G.loft(b, [[.168, .1225, .1425, 0, .003], [.178, .1240, .1440, 0, .002], [.196, .1240, .1440, 0, .001], [.206, .1225, .1425]], { e: 2.45, n: 6, a0: HP + s * .42 - .19, a1: HP + s * .42 + .19 });
    for (const s of [1, -1]) { gr(); cylX(s * .122, .165, -.005, .040, .034, 16); em(.9); cylX(s * .1385, .165, -.005, .022, .006, 14); }
    bk(); G.skin(b, HEL, .085, .245, .0025, -HP, .40, 2.45, 8);
    em(1); G.skin(b, HEL, .115, .225, .0045, -HP, .075, 2.45, 2); for (const s of [1, -1]) G.skin(b, HEL, .15, .19, .0045, -HP + s * .24, .05, 2.45, 2);
    stl(); G.loft(b, [[0, .005], [.13, .0032]], { n: 6, m: G.at(.128, .19, -.012, -.22, 0, -.05) }); em(1); G.ball(b, .1343, .3165, -.0405, .0105, { n: 8 });
    [1, -1].forEach((s, k) => {
        const out = s > 0 ? 0 : Math.PI;
        // bras
        b.b = 4 + k; gr(); G.loft(b, [[-.255, .036], [-.03, .040]], { n: 12 }); G.ball(b, 0, 0, 0, .052);
        sh(); G.loft(b, [[-.066, .068, .076, s * .012], [-.056, .080, .088, s * .013], [.0, .086, .096, s * .014], [.045, .072, .082, s * .010], [.075, .040, .048, s * .004], [.085, 0, 0, s * .002]], { e: 2.5, n: 20 });
        em(.8); G.skin(b, [[-.056, .080, .088, s * .013], [.0, .086, .096, s * .014]], -.046, -.034, .0015, out, 1.0, 2.5, 8, 1);
        wh(); G.loft(b, [[-.082, .046, .050], [-.094, .055, .060], [-.18, .052, .057], [-.212, .042, .046]], { e: 2.8, n: 16 });
        stl(); cylX(0, -UA, 0, .036, .098);
        // avant-bras
        b.b = 6 + k; gr(); G.loft(b, [[-.25, .028], [-.0, .036]], { n: 12 });
        sh(); G.loft(b, [[-.040, .042, .046], [-.055, .054, .060], [-.12, .057, .064], [-.195, .043, .049], [-.212, .036, .041]], { e: 2.7, n: 18 });
        bk(); G.skin(b, FOR, -.185, -.065, .0015, out, .30, 2.7, 4); em(.8); G.skin(b, FOR, -.172, -.078, .0035, out, .09, 2.7, 2);
        bk(); G.loft(b, [[-.236, .034], [-.230, .038], [-.216, .038], [-.210, .034]], { n: 14 });
        // main
        b.b = 8 + k; gr(); G.loft(b, [[-.088, .017, .036], [-.076, .022, .043], [-.022, .022, .038], [.004, .018, .024]], { e: 3, n: 14 });
        wh(); G.loft(b, [[-.074, .008, .032, s * .021], [-.066, .010, .037, s * .021], [-.028, .010, .033, s * .021], [-.02, .007, .027, s * .021]], { e: 3, n: 12 });
        for (const [z, r, l] of [[-.031, .0085, .8], [-.0105, .0095, .96], [.0105, .0098, 1], [.031, .0095, .92]]) {
            gr(); G.ball(b, 0, -.086, z, r * 1.12, { n: 8 }); G.loft(b, [[-.036 * l, r * .92], [0, r]], { n: 8, m: G.at(0, -.087, z, 0, 0, -s * .30) });
            const x = -s * Math.sin(.30) * .037 * l, y = -.087 - Math.cos(.30) * .037 * l; G.ball(b, x, y, z, r, { n: 8 }); wh(); G.loft(b, [[-.034 * l, r * .55], [-.030 * l, r * .85], [0, r * .95]], { n: 8, m: G.at(x, y, z, 0, 0, -s * 1.05) });
        }
        gr(); G.ball(b, -s * .006, -.030, .040, .012, { n: 8 }); G.loft(b, [[-.034, .0095], [0, .0105]], { n: 8, m: G.at(-s * .006, -.030, .040, -.75, 0, -s * .25) }); wh(); G.loft(b, [[-.030, .006], [-.026, .009], [0, .0098]], { n: 8, m: G.at(-s * .014, -.055, .063, -.25, 0, -s * .45) });
        // cuisse
        b.b = 10 + k; gr(); G.loft(b, [[-.385, .040], [-.04, .046]], { n: 12 });
        sh(); G.loft(b, [[-.040, .058, .064, 0, .002], [-.056, .074, .082, 0, .004], [-.12, .081, .091, 0, .006], [-.22, .074, .083, 0, .005], [-.305, .058, .066, 0, .002], [-.325, .048, .055]], { e: 2.7, n: 20 });
        groove(THI, -.262, 2.7); bk(); G.skin(b, THI, -.235, -.105, .0015, out, .34, 2.7, 4); em(.7); G.skin(b, THI, -.222, -.118, .0035, out, .055, 2.7, 2);
        stl(); cylX(0, -L1, 0, .044, .108, 16);
        // tibia
        b.b = 12 + k; gr(); G.loft(b, [[-.39, .032], [-.02, .036]], { n: 12 });
        sh(); G.loft(b, [[-.070, .030, .012, 0, .046], [-.058, .042, .020, 0, .046], [.0, .049, .026, 0, .046], [.040, .040, .020, 0, .040], [.054, .024, .010, 0, .034]], { e: 2.5, n: 16 });
        wh(); G.loft(b, [[-.062, .044, .050, 0, -.004], [-.080, .058, .068, 0, -.010], [-.145, .063, .077, 0, -.016], [-.24, .052, .062, 0, -.010], [-.325, .042, .048], [-.342, .034, .039]], { e: 2.6, n: 20 });
        sh(); G.skin(b, SHI, -.315, -.085, .004, HP, .62, 2.6, 8);
        bk(); G.skin(b, SHI, -.25, -.095, .002, -HP, .42, 2.6, 5); em(1); G.skin(b, SHI, -.236, -.108, .004, -HP, .11, 2.6, 2);
        stl(); cylX(0, -L2, 0, .032, .088, 14);
        // pied
        b.b = 14 + k; bk(); G.loft(b, [[-.079, .046, .084, 0, .004], [-.074, .052, .092, 0, .004], [-.058, .052, .092, 0, .004], [-.054, .046, .086, 0, .004]], { e: 3, n: 20 });
        sh(); G.loft(b, [[-.056, .048, .088, 0, .004], [-.036, .049, .086, 0, .002], [-.008, .044, .064, 0, -.010], [.018, .040, .048, 0, -.014], [.026, .034, .040, 0, -.014]], { e: 2.7, n: 20 });
        em(.8); G.skin(b, [[-.056, .048, .088, 0, .004], [-.036, .049, .086, 0, .002]], -.052, -.040, .0015, -HP, .32, 2.7, 3, 1);
        b.b = 16 + k; bk(); G.loft(b, [[-.034, .044, .040, 0, .030], [-.029, .050, .047, 0, .030], [-.013, .050, .047, 0, .030], [-.009, .045, .042, 0, .030]], { e: 2.7, n: 18 });
        sh(); G.loft(b, [[-.011, .047, .044, 0, .029], [.004, .044, .040, 0, .024], [.018, .030, .026, 0, .012], [.022, .012, .012, 0, .006]], { e: 2.5, n: 18 });
    });
    return b;
}

function initGLScene() {
    if (!R) return;
    const [rb, gb] = buildRoom(), fl = G.buf(), bs = G.buf(), bl = G.buf(), jt = G.buf();
    G.quad(fl, [0, 1, 0], [-HO, 0, -HO], [HO, 0, -HO], [HO, 0, HO], [-HO, 0, HO]);
    G.pen(bs, [1, 1, 1], 2); G.loft(bs, [[0, .40], [WALL_Y, .40]], { n: 24, cap: false });
    G.pen(bl, [0, 0, 0], 0); for (let k = 0; k < 3; k++) { bl.b = k; G.quad(bl, [0, 1, 0], [-1, 0, -1], [1, 0, -1], [1, 0, 1], [-1, 0, 1]); }
    G.pen(jt, [1, 1, 1], 1); jt.b = 2;
    for (const s of [1, -1]) for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3, c = Math.cos(a) * .03, n = Math.sin(a) * .03; G.quad(jt, [0, 0, 1], [s * .068 - c, -.02, -.172 - n], [s * .068 + c, -.02, -.172 + n], [s * .068 + c * .2, -.42, -.172 + n * .2], [s * .068 - c * .2, -.42, -.172 - n * .2]); }
    ME = { room: R.mesh(G.fin(rb)), glass: R.mesh(G.fin(gb)), floor: R.mesh(G.fin(fl)), beam: R.mesh(G.fin(bs)), blob: R.mesh(G.fin(bl)), jet: R.mesh(G.fin(jt)), bot: R.mesh(G.fin(buildRobot())), walls: R.mesh(null, true), timer: R.mesh(null, true), curA: R.mesh(null, true), curB: R.mesh(null, true) };
    zoneKey = timerKey = ''; syncWallsMesh();
}
if (R) {
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); R.lost = true; });
    cv.addEventListener('webglcontextrestored', () => { try { R.init(); R.lost = false; initGLScene(); fit(); } catch { location.reload(); } });
} else $('info').textContent = 'WebGL2 n’est pas disponible sur cet appareil';

function syncWallsMesh() {
    if (!R || !ME.walls || R.lost) return;
    const b = G.buf();
    for (const w of walls) {
        const X = w.x1 - w.x0 > w.z1 - w.z0;
        G.pen(b, [.30, .345, .45], 9); G.box(b, w.x0 + .03, .16, w.z0 + .03, w.x1 - .03, WH - .16, w.z1 - .03, .05);
        G.pen(b, [.19, .22, .29], 9); G.box(b, w.x0, 0, w.z0, w.x1, .2, w.z1, .03); G.box(b, w.x0 - .02, WH - .2, w.z0 - .02, w.x1 + .02, WH, w.z1 + .02, .04);
        const L = X ? w.x1 - w.x0 : w.z1 - w.z0, n = Math.max(1, Math.round(L / 1.5)), s = L / n;
        for (let k = 0; k < n; k++) for (const sd of [0, 1]) {
            const a0 = (X ? w.x0 : w.z0) + k * s + .16, a1 = a0 + s - .32, d = sd ? (X ? w.z1 : w.x1) - .03 : (X ? w.z0 : w.x0) + .03, d0 = d - .02, d1 = d + .02;
            G.pen(b, [.22, .255, .34], 9); if (X) G.box(b, a0, .5, d0, a1, WH - .5, d1, .012); else G.box(b, d0, .5, a0, d1, WH - .5, a1, .012);
        }
        G.pen(b, [.22, .58, 1], 10, .7);
        for (const y of [.215, WH - .245]) {
            for (const z of [w.z0 + .02, w.z1 - .04]) G.box(b, w.x0 + .02, y, z, w.x1 - .02, y + .03, z + .02);
            for (const x of [w.x0 + .02, w.x1 - .04]) G.box(b, x, y, w.z0 + .02, x + .02, y + .03, w.z1 - .02);
        }
    }
    R.update(ME.walls, G.fin(b));
}

function syncZonesMesh(A, B) {
    const k = `${A.x},${A.z},${A.h},${zh2(A)}|${B.x},${B.z},${B.h},${zh2(B)}`;
    if (zoneKey === k) return;
    if (zoneKey && started) { wave = 1; waveR = 0; waveP = [A.x, A.z]; gFl = 1; }
    zoneKey = k;
    [[ME.curA, A, .45], [ME.curB, B, 1.7]].forEach(([m, z, h]) => {
        const b = G.pen(G.buf(), [1, 1, 1], 1), x0 = z.x - z.h + .06, x1 = z.x + z.h - .06, z0 = z.z - zh2(z) + .06, z1 = z.z + zh2(z) - .06, uv = [[0, 0], [1, 0], [1, 1], [0, 1]];
        G.quad(b, [0, 0, 1], [x0, .01, z0], [x1, .01, z0], [x1, h, z0], [x0, h, z0], uv); G.quad(b, [0, 0, 1], [x0, .01, z1], [x1, .01, z1], [x1, h, z1], [x0, h, z1], uv);
        G.quad(b, [1, 0, 0], [x0, .01, z0], [x0, .01, z1], [x0, h, z1], [x0, h, z0], uv); G.quad(b, [1, 0, 0], [x1, .01, z0], [x1, .01, z1], [x1, h, z1], [x1, h, z0], uv);
        R.update(m, G.fin(b));
    });
    R.S.za = [A.x, A.z, A.h, zh2(A)]; R.S.zb = [B.x, B.z, B.h, zh2(B)];
}

function wallTimer(b, w, ts, lit) {
    const K = 1.45, dw = .72 * K, dh = 1.18 * K, gap = .22 * K, dotW = .20 * K, y0 = 2.9, nrm = [w.nx, 0, w.nz], chars = [...ts];
    let cur = -chars.reduce((s, ch, i) => s + (ch === '.' ? dotW : dw) + (i ? gap : 0), 0) / 2;
    const pt = (u, v, d = .2) => [w.mx + w.nx * d + u * w.ux, y0 + v, w.mz + w.nz * d + u * w.uz];
    for (const ch of chars) {
        if (ch === '.') {
            const cx = cur + dotW / 2, a = .07 * K, c0 = .02 * K, c1 = .16 * K;
            G.pen(b, lit, 8, 1); G.quad(b, nrm, pt(cx - a, c0), pt(cx + a, c0), pt(cx + a, c1), pt(cx - a, c1)); cur += dotW + gap; continue;
        }
        const mask = SEG7_MASK[+ch] || 0;
        for (let i = 0; i < 7; i++) {
            const on = (mask >> (6 - i)) & 1, d = on ? .2 : .194; G.pen(b, on ? lit : [.035, .002, .003], 8, on ? 1 : 0);
            if (SEG7_H[i]) {
                const [a, e, vc] = SEG7_H[i], u0 = cur + a * dw, u1 = cur + e * dw, y = vc * dh, bv = .07 * dw, ht = .062 * dh;
                G.polyFan(b, nrm, [pt(u0 + .02, y, d), pt(u0 + bv + .02, y + ht, d), pt(u1 - bv - .02, y + ht, d), pt(u1 - .02, y, d), pt(u1 - bv - .02, y - ht, d), pt(u0 + bv + .02, y - ht, d)]);
            } else {
                const [uc, va, vb] = SEG7_V[i], u = cur + uc * dw, v0 = va * dh + .02, v1 = vb * dh - .02, ht = .085 * dw, bv = .065 * dh;
                G.polyFan(b, nrm, [pt(u, v0, d), pt(u - ht, v0 + bv, d), pt(u - ht, v1 - bv, d), pt(u, v1, d), pt(u + ht, v1 - bv, d), pt(u + ht, v0 + bv, d)]);
            }
        }
        cur += dw + gap;
    }
}

// État des LEDs (rouge exact + courte rémanence) et carte de lumière 48×48 qui éclaire robots, murs et sol
function updateLeds(tv, A, B) {
    const Ah = A.h, Ah2 = zh2(A), Bh = B.h, Bh2 = zh2(B);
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
                if (LC[idx]) continue;
                if (Math.abs(cx - A.x) <= Ah && Math.abs(cz - A.z) <= Ah2) continue;   // pas de rouge sur le vert
                if (Math.abs(cx - B.x) <= Bh && Math.abs(cz - B.z) <= Bh2) continue;
                if (inQ(q, cx, cz)) { LC[idx] = 1; if (!LED[idx]) ACT[nAct++] = idx; LED[idx] = 255; }
            }
        }
    }
    GA.fill(0);
    let n = 0, sr = 0; const dec = Math.max(1, Math.round(fdt * 1000));
    for (let k = 0; k < nAct; k++) {
        const idx = ACT[k]; let v = 255;
        if (LC[idx]) LC[idx] = 0; else { v = LED[idx]; v = v > 96 ? 96 : fdt ? Math.max(0, v - dec) : v; LED[idx] = v; if (!v) continue; }
        ACT[n++] = idx; sr += v;
        GA[(((idx / NL | 0) / 7 | 0) + 8) * GN * 3 + ((idx % NL) / 7 | 0) * 3 + 24] += v / 9180;
    }
    nAct = n;
    for (let j = 0; j < 32; j++) for (let i = 0; i < 32; i++) {
        const x = i - 15.5, z = j - 15.5, o = ((j + 8) * GN + i + 8) * 3;
        const g = Math.abs(x - B.x) < Bh && Math.abs(z - B.z) < Bh2 ? 1 : Math.abs(x - A.x) < Ah && Math.abs(z - A.z) < Ah2 ? .5 : 0;
        GA[o + 1] = g; GA[o + 2] = Math.max(0, 1 - g - GA[o]);
    }
    for (let ps = 0; ps < 2; ps++) {
        const s = ps ? GB : GA, d = ps ? GA : GB, st = ps ? GN * 3 : 3;
        for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
            const c = ps ? j : i, o = (j * GN + i) * 3;
            for (let k = 0; k < 3; k++) {
                let v = s[o + k] * .34; if (c > 0) v += s[o + k - st] * .22; if (c < GN - 1) v += s[o + k + st] * .22; if (c > 1) v += s[o + k - 2 * st] * .11; if (c < GN - 2) v += s[o + k + 2 * st] * .11;
                d[o + k] = v;
            }
        }
    }
    for (let k = 0, o = 0; k < GN * GN; k++, o += 4) { GLOW[o] = Math.min(255, GA[k * 3] * 255); GLOW[o + 1] = Math.min(255, GA[k * 3 + 1] * 255); GLOW[o + 2] = Math.min(255, GA[k * 3 + 2] * 255); GLOW[o + 3] = 255; }
    R.leds(LED, GLOW);
    const rd = Math.min(1, sr / 9.4e6 * 2.2), S = R.S, al = started && !ended && tv < 5 ? (.5 + .5 * Math.sin(rT * 9)) * .8 : 0;
    S.amb = [.03 + rd * .9, .05 + gFl * .25, .10];
    for (let k = 0; k < 3; k++) S.strip[k] = (NEON[k] * (1 - gFl) + GREEN[k] * gFl) * (1 - al) + [1, .05, .03][k] * al;
    // horloges murales : reconstruites uniquement quand le texte ou le clignotement change
    const ts = tv.toFixed(1), bk = tv < 5 && Math.floor(performance.now() / 180) % 2 ? 1 : 0, key = ts + bk;
    if (key !== timerKey) { timerKey = key; const b = G.buf(); for (const w of WB) wallTimer(b, w, ts, bk ? [1, .05, .04] : [1, .012, .008]); R.update(ME.timer, G.fin(b)); }
}

// ── Animation du robot ──
const gait = m => m < .03 ? 0 : 4.6 + 6.4 * Math.min(m, 1) + Math.max(0, m - 1) * 6;
const mx = (a, b, t) => a + (b - a) * t, sst = t => { t = cl(t, 0, 1); return t * t * (3 - 2 * t); };
const T_ = m16(), ROOT = m16(), LM = Array.from({ length: G.BONES }, m16), PALS = Array.from({ length: 9 }, pal18), BLOBS = Array.from({ length: 9 }, pal18), BEAM = pal18();
const newAn = () => ({ py: 0, air: 0, y: 0, vy: 0, land: 0, jet: 0, dn: 0, w: 0 });
function animate(an, f, dt, dead) {
    if (dt > 0) {
        const vy = (f.y - an.y) / dt, up = f.y > .03;
        if (up && an.y <= .03 && f.y > an.y) an.jet = 1;
        if (!up && an.y > .03) { an.land = 1; an.hit = 1; } else an.hit = 0;
        an.y = f.y; an.vy = vy;
        an.air += ((up ? 1 : 0) - an.air) * (1 - Math.exp(-18 * dt));
        an.land = Math.max(0, an.land - dt / .26); an.jet = Math.max(0, an.jet - dt / .38);
        an.dn = dead ? Math.min(1, an.dn + dt / .7) : 0;
        let a = f.ms > .08 ? Math.atan2(f.sv, f.fw) : 0; if (Math.abs(a) > 1.95) a = wrap(a + Math.PI);
        an.py += (cl(a, -1.05, 1.05) - an.py) * (1 - Math.exp(-10 * dt));
    }
}
function limb(m, ax, ay, az, bx, by, bz, px, py, pz) {   // os orienté de A vers B (-Y), genou/avant vers P
    let yx = ax - bx, yy = ay - by, yz = az - bz; const l = Math.hypot(yx, yy, yz) || 1; yx /= l; yy /= l; yz /= l;
    let xx = yy * pz - yz * py, xy = yz * px - yx * pz, xz = yx * py - yy * px; const k = Math.hypot(xx, xy, xz) || 1; xx /= k; xy /= k; xz /= k;
    m[0] = xx; m[1] = xy; m[2] = xz; m[4] = yx; m[5] = yy; m[6] = yz; m[8] = xy * yz - xz * yy; m[9] = xz * yx - xx * yz; m[10] = xx * yy - xy * yx; m[12] = ax; m[13] = ay; m[14] = az; m[15] = 1; m[3] = m[7] = m[11] = 0;
}
const jn = (o, p, ...a) => G.m4Mul(LM[o], LM[p], G.m4TRS(T_, ...a));
function pose(pal, f, an, t) {
    const m = Math.min(1.3, f.ms), k = Math.min(1, m * 1.5), ph = f.ph, air = an.air, dn = sst(an.dn), gr = 1 - air, run = k * gr, id = 1 - k;
    const pu = f.at > 0 ? Math.sin(Math.PI * Math.sqrt(f.at)) : 0, ld = Math.sin(Math.PI * Math.min(1, an.land * 1.15) * .87) * (an.land > 0 ? 1 : 0);
    const sp = Math.hypot(f.fw, f.sv) || 1, dx = f.sv / sp, dz = f.fw / sp, rate = gait(m) || 1, v = m <= 1 ? 7 * m : 7 + (m - 1) * 12.8, D = Math.max(.5, v * 6.2832 / rate), tot = Math.min(.96, D * .55), s = cl(tot / D, .22, .56), amp = tot / .96;
    const c1 = Math.cos(ph), back = f.fw < -.1 ? -1 : 1, lean = run * (.14 * Math.max(0, f.fw) - .06 * Math.max(0, -f.fw) + .35 * Math.max(0, m - 1)), ct = .20 * c1 * run;
    const hy = mx(.884 + Math.sin(t * 1.9) * .005 * id - run * (.045 + .034 * Math.cos(2 * (ph - s * Math.PI))) - ld * .17 * gr, .47, dn), pyw = an.py - .15 * c1 * run;
    G.m4TRS(LM[0], Math.sin(t * .75) * .012 * id * (1 - dn), hy, -.03 * ld - .10 * dn, lean * .45 * back + .10 * ld + .15 * dn, pyw, .045 * run * Math.cos(ph - s * Math.PI) - f.sv * .05 * run);
    const cy = ct - pyw, cl_ = lean * .6 + .10 * air + .24 * ld + .16 * pu + Math.sin(t * 1.9 + .6) * .012 * id;
    jn(1, 0, 0, .10, 0, cl_ * .4 + .38 * dn, cy * .5, 0);
    jn(2, 1, 0, .108, 0, cl_ * .6 + .50 * dn, cy * .5, -f.sv * .05 * run);
    jn(3, 2, 0, .338, .004, -(lean + cl_ * .5) * .7 + .06 * id + .55 * dn, -ct + Math.sin(t * .55) * .16 * id * (1 - dn) * (1 - pu), Math.sin(t * .4) * .03 * id);
    for (let i = 0; i < 2; i++) {
        const sd = i ? -1 : 1, fa = -c1 * sd;
        let rx = -(fa * .82 * k + .04) + .10 * k, rz = sd * (.13 + .05 * k + Math.sin(t * 1.9) * .012 * id), el = .30 + k * (1.05 + .38 * fa), hx = 0;
        rx = mx(rx, i ? -.35 : -.75, air); rz = mx(rz, sd * .95, air * .8); el = mx(el, .75, air);
        rx = mx(rx, -1.52, pu); rz = mx(rz, sd * .03, pu); el = mx(el, .10, pu); hx = -1.15 * pu;
        rx = mx(rx, -.92 + .06 * sd, dn); rz = mx(rz, sd * .10, dn); el = mx(el, .22, dn);
        jn(4 + i, 2, sd * SHX, .255, 0, rx, -sd * .22 * run, rz); jn(6 + i, 4 + i, 0, -UA, 0, -el, 0, 0); jn(8 + i, 6 + i, 0, -FA + .012, 0, hx - .08, 0, 0);
        // jambe : trajectoire du pied (appui sans glissement / envol) puis IK à deux os
        const P0 = LM[0], hx0 = sd * .10, X = P0[0] * hx0 + P0[4] * -.03 + P0[12], Y = P0[1] * hx0 + P0[5] * -.03 + P0[13], Z = P0[2] * hx0 + P0[6] * -.03 + P0[14];
        let u = ph / 6.2832 + (i ? .5 : 0); u -= Math.floor(u); let q, h, pt, tb = 0;
        if (u < s) { u /= s; q = mx(.34, -.62, u); const e = sst((u - .4) / .6); h = ANK + .11 * e * e; pt = mx(-.20, 0, sst(u / .25)) + .80 * e; tb = -pt * .85 * e; }
        else { u = (u - s) / (1 - s); q = mx(-.62, .34, sst(u * 1.04)); h = ANK + .11 * (1 - u) * (1 - u) + Math.sin(Math.PI * Math.pow(u, .75)) * .33 * Math.min(1, m); pt = mx(.80, -.20, sst(u)) + Math.sin(Math.PI * u) * .35; }
        const sy = Math.sin(an.py), cyy = Math.cos(an.py), bx = sd * (.108 + .03 * dn), of = (i ? .035 : -.035) * id;
        let tx = bx * cyy + sy * of + dx * q * amp * k, tz = -bx * sy + cyy * of + dz * q * amp * k, ty = mx(ANK, h, k), pi = pt * k * back;
        const tk = cl(.55 + an.vy / 16, .15, 1);
        tx = mx(tx, bx * cyy + sy * (i ? -.20 : .15), air); tz = mx(tz, -bx * sy + cyy * (i ? -.20 : .15), air); ty = mx(ty, ANK + (i ? .14 : .32) * tk, air); pi = mx(pi, i ? .75 : .30, air);
        if (gr > .5) ty = Math.max(ty, pi > 0 ? .072 * Math.cos(pi) + .092 * Math.sin(pi) + .008 : .079 * Math.cos(pi) - .085 * Math.sin(pi));
        let ex = tx - X, ey = ty - Y, ez = tz - Z; const L = Math.hypot(ex, ey, ez) || 1, d = cl(L, .16, L1 + L2 - .004); ex /= L; ey /= L; ez /= L;
        const ca = (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), sa = Math.sqrt(Math.max(0, 1 - ca * ca));
        let px = sy + sd * (.10 + .25 * dn) * cyy, py = 0, pz = cyy - sd * (.10 + .25 * dn) * sy; const w = px * ex + pz * ez; px -= ex * w; py -= ey * w; pz -= ez * w; const pl = Math.hypot(px, py, pz) || 1; px /= pl; py /= pl; pz /= pl;
        const kx = X + (ex * ca + px * sa) * L1, ky = Y + (ey * ca + py * sa) * L1, kz = Z + (ez * ca + pz * sa) * L1, ax = X + ex * d, ay = Y + ey * d, az = Z + ez * d;
        limb(LM[10 + i], X, Y, Z, kx, ky, kz, px, py, pz); limb(LM[12 + i], kx, ky, kz, ax, ay, az, px, py, pz);
        G.m4TRS(LM[14 + i], ax, ay, az, pi, an.py + sd * .12, 0); jn(16 + i, 14 + i, 0, -.045, .088, tb * k * gr * (back > 0 ? 1 : 0), 0, 0);
    }
    G.m4TRS(ROOT, f.x, f.y, f.z, 0, f.yaw, 0);
    for (let j = 0; j < G.BONES; j++) { G.m4Mul(T_, ROOT, LM[j]); pal.set(T_, j * 16); }
}
function blobs(p, pal, f) {
    const s = .62 / (1 + f.y * .5), S = (k, x, z, a, b) => { p[k * 16] = a; p[k * 16 + 10] = b; p[k * 16 + 12] = x; p[k * 16 + 13] = .006 + k * .002; p[k * 16 + 14] = z; };
    S(0, f.x, f.z, s, s);
    for (let i = 0; i < 2; i++) { const o = (14 + i) * 16, r = .19 / (1 + Math.max(0, pal[o + 13] - ANK) * 3.5); S(i + 1, pal[o + 12] + pal[o + 8] * .03, pal[o + 14] + pal[o + 10] * .03, r, r); }
}

function label2D(f, name, col) {
    const p = cam3.project(f.x, f.y + 2.02, f.z, W, Hc);
    if (!p || p[2] < .8) return;
    const x = p[0], y = p[1], s = Math.max(10, Math.min(16, 110 / p[2]));
    octx.font = `700 ${s}px sans-serif`;
    const w = octx.measureText(name).width + 12;
    octx.fillStyle = 'rgba(2,10,24,.72)'; octx.beginPath(); if (octx.roundRect) octx.roundRect(x - w / 2, y - s / 2 - 3, w, s + 6, 5); else octx.rect(x - w / 2, y - s / 2 - 3, w, s + 6); octx.fill();
    octx.fillStyle = col; octx.fillText(name, x, y + 1);
}

initGLScene();
fit();
function draw() {
    const sp = !alive && specT >= 0 ? poses[specT] : null, vp = sp || P, vyaw = sp ? sYaw : yaw, vpitch = sp ? .35 : pitch;
    const [A, B] = MULTI ? [mZone.a, mZone.b] : zn(me, sc), tv = Math.max(0, MULTI ? (started ? (mZone.dl - N.serverNow()) / 1000 : (mZone.dl - startAt) / 1000) : tm);
    ensureWalls(MULTI ? mZone.k : sc, A, B);
    hud = { tm: tv, sc: sp ? sp.sc : sc };
    if (R && !R.lost) {
        const cp = Math.cos(vpitch), spn = Math.sin(vpitch), sy = Math.sin(vyaw), cy = Math.cos(vyaw), S = R.S;
        const ex = cl(vp.x - sy * cp * 6, -CAM_LIM, CAM_LIM), ey = 1 + vp.y * .6 + spn * 6, ez = cl(vp.z - cy * cp * 6, -CAM_LIM, CAM_LIM);
        cam3.look(ex, ey, ez, vp.x, vp.y + .9, vp.z);
        rT += fdt; S.t = rT; S.pl = [vp.x, vp.y + .95, vp.z];
        wave = Math.max(0, wave - fdt / 1.1); waveR += fdt * 26; gFl = Math.max(0, gFl - fdt / .7); hitF = Math.max(0, hitF - fdt / .9); S.hit = hitF * hitF;
        S.wv = [waveP[0], waveP[1], waveR, wave];
        syncZonesMesh(A, B); updateLeds(tv, A, B);
        const figs = [];
        const add = (i, f, body, acc, dead) => {
            const an = AN[i] || (AN[i] = newAn()); animate(an, f, fdt, dead);
            pose(PALS[i], f, an, rT + i * 1.7); blobs(BLOBS[i], PALS[i], f);
            figs.push({ i, f, an, body, acc, lit: dead ? (an.dn < .6 ? (Math.sin(an.dn * 60) > 0 ? .9 : .15) : .04) : 1 });
        };
        if (!MULTI || alive) add(MULTI ? me : 0, { x: P.x, y: !alive ? P.y * (1 - (AN[0] ? sst(AN[0].dn * 2) : 0)) : P.y, z: P.z, yaw, ms: alive ? ms : 0, fw, sv, ph, at: atkA }, MULTI ? BODY[me % 8] : SBODY, MULTI ? ACC[me % 8] : SACC, !alive);
        if (MULTI) poses.forEach((p, i) => { if (p && i < 9) add(i, p, BODY[i % 8], ACC[i % 8], false); else if (AN[i] && i !== me) AN[i] = null; });
        const my = AN[MULTI ? me : 0]; if (my && my.hit) { ftX = P.x; ftZ = P.z; }
        S.ft = alive && P ? [my && my.land > 0 ? ftX : P.x, my && my.land > 0 ? ftZ : P.z, my ? my.land : 0, P.y < .4 ? 1 : 0] : [0, 0, 0, 0];
        const solids = () => { R.solid(ME.room); R.solid(ME.walls); R.solid(ME.timer); for (const o of figs) R.solid(ME.bot, PALS[o.i], o.body, o.acc, o.lit); };
        BEAM[12] = B.x; BEAM[14] = B.z;
        R.frame(cam3, solids, () => { for (const o of figs) R.solid(ME.bot, PALS[o.i], o.body, o.acc, o.lit); R.solid(ME.walls); R.solid(ME.room); R.solid(ME.timer); R.floor(ME.floor); }, () => {
            for (const o of figs) R.fx(ME.blob, GREEN, .72 / (1 + o.f.y * 1.1), false, BLOBS[o.i]);
            R.fx(ME.glass, GREEN, 1, false);
            R.fx(ME.curA, GREEN, .22, true); R.fx(ME.curB, GREEN, .55, true); R.fx(ME.beam, GREEN, .34, true, BEAM);
            for (const o of figs) if (o.an.jet > 0) R.fx(ME.jet, o.acc, o.an.jet * 1.1, true, PALS[o.i]);
        });
    }
    octx.clearRect(0, 0, W, Hc);
    octx.textAlign = 'center'; octx.textBaseline = 'middle';
    if (MULTI) poses.forEach((p, i) => { if (p) label2D(p, seats[i].n, HEX[i % 8]); });
    octx.save(); octx.translate(W / 2, 50); octx.rotate(Math.atan2(B.x - vp.x, B.z - vp.z) - vyaw);
    octx.shadowColor = 'rgba(31,255,140,.9)'; octx.shadowBlur = 12; octx.fillStyle = '#2bf59a'; octx.beginPath(); octx.moveTo(0, -15); octx.lineTo(11, 11); octx.lineTo(0, 5); octx.lineTo(-11, 11); octx.closePath(); octx.fill(); octx.restore();
}

// Qualité adaptative : on baisse si l'appareil ne suit pas, et on revient au départ si ce n'est pas le GPU qui limite (écran 30 Hz)
const Q = { k: KEY + ':q', n: 0, s: 0, skip: 40, big: 0, from: -1, avg: 0, lock: false };
if (R) { let q0 = isT ? 2 : 3; try { const v = sessionStorage.getItem(Q.k); if (v !== null && v >= 0 && v <= 3) q0 = +v; } catch { } R.setQ(q0); }
function quality(ms_) {
    if (!R || R.lost || Q.lock || document.hidden) return;
    if (ms_ > 250) { if (++Q.big < 3) return; ms_ = 250; } else Q.big = 0;   // un à-coup isolé (chargement, onglet) ne compte pas
    if (Q.skip > 0) { Q.skip -= Math.max(1, ms_ / 25); return; }
    Q.s += ms_; if (++Q.n < 50 && (Q.s < 1300 || Q.n < 5)) return;
    const a = Q.s / Q.n; Q.n = Q.s = 0;
    if (a < 21) { Q.from = -1; return; }
    if (Q.from < 0) { Q.from = R.q; Q.avg = a; }
    if (R.q > 0) R.setQ(R.q - (a > 60 ? 2 : 1)); else { Q.lock = true; if (a > Q.avg * .9 && a < 36) R.setQ(Q.from); }
    Q.skip = 12; try { sessionStorage.setItem(Q.k, R.q); } catch { }
}

let last = 0, lastTt = '';
function loop(t) {
    requestAnimationFrame(loop);
    const raw = t - last, dt = Math.min(.05, raw / 1e3); last = t; fdt = paused ? 0 : dt;
    if (!P) return;
    if (!paused) update(dt);
    draw(); quality(raw);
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