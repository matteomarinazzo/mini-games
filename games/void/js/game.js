import { buildCity, CITIES, previewCity, TI, MAXL } from './core/city.js';
import { World, CLASSIC_T, progressOf, canEat, ZONE } from './core/world.js';
import { Renderer, FX } from './core/gl.js';
import { ITEMS, ITEM, CATS, RARITY, priceOf, look, randomLook, fxBorder, fxTrail, fxAbsorb, fxLevel, fxVictory, swatch } from './core/shop.js';
import * as META from './core/meta.js';
import { sfx, unlock, setVolumes, playMusic, stopMusic, suspend, siteMuted, siteOn } from './core/audio.js';

const $ = (id) => document.getElementById(id);
const app = $('app');
const nb = (n) => Math.round(n).toLocaleString('fr-CH').replace(/[’']/g, '\u00a0');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const MOUSE = matchMedia('(hover: hover) and (pointer: fine)').matches;
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const pname = () => { try { return (localStorage.getItem('mg_player_name') || '').trim().slice(0, 12); } catch { return ''; } };
const S = META.load(); META.refreshMissions(S); META.save(S);
setVolumes(S.set.sfx, S.set.music);

/* ---------- Moteur ---------- */
let Rd = null;
try { Rd = new Renderer($('view')); } catch (e) { console.warn('[Void] WebGL2', e); }
const fx = new FX(2400), rims = [], pops = [];
let W = null, run = null, saveT = 0, demo = null, view = 'home', mode = 'classic', paused = false, modalPause = false, ended = false, res = null, victory = false, elimT = 0, popAcc = 0, popT = 0, zoneSaid = false, cdShown = -1, warnT = 0;
const cam = { x: 0, z: 0, dist: 30, pitch: 1.1, yaw: 0, fov: .82, shake: 0, sx: 0, sz: 0 };
const ui = $('ui'), g2 = ui.getContext('2d');

function newDemo() {
    if (!Rd) return;
    const c = CITIES[(Math.random() * CITIES.length) | 0], city = buildCity(c.id, (Math.random() * 1e9) | 0);
    demo = new World(city, 'demo', { noPlayer: true, countdown: 0, n: 9 });
    demo.holes.forEach((h, k) => { h.look = look(k === 0 ? S.eq : randomLook(k)); h.seed = k * .37; });
    Rd.setCity(city, demo.objs);
    Rd.shadows = S.set.shadows && S.set.quality !== 'low';
    const f = demo.holes[0]; cam.x = f.x; cam.z = f.z; cam.dist = 26;
    fx.clear(); rims.length = 0;
}

function cur(place = 0) { const P = W.player; return { mode, place, score: P.score, lvl: P.st.maxL, kills: P.kills, eaten: P.st.eat, cars: P.st.car, trees: P.st.tree, bld: P.st.bld, time: W.t }; }
function keep() {
    if (!W || !run || run.final) return;
    const out = META.settle(S, run, cur(), false);
    META.save(S); coins();
    if (out && view === 'play') for (const q of out.done) { feed('Mission accomplie : +' + q.r, 'me'); sfx('coin'); }
}
function start(m) {
    if (!Rd) { toast('Ton navigateur ne prend pas en charge WebGL2.'); return; }
    keep();
    mode = m;
    const pool = CITIES.filter((c) => c.id !== S.lastCity), c = pool[(Math.random() * pool.length) | 0];
    S.lastCity = c.id; META.save(S);
    const city = buildCity(c.id, (Math.random() * 1e9) | 0);
    W = new World(city, m, { name: pname() || 'Toi' }); run = META.newRun(S); saveT = 0;
    W.holes.forEach((h, k) => { h.look = look(h.me ? S.eq : randomLook(k)); h.seed = k * .37; });
    Rd.setCity(city, W.objs); Rd.shadows = S.set.shadows && S.set.quality !== 'low';
    demo = null; fx.clear(); rims.length = 0; pops.length = 0;
    paused = ended = victory = false; res = null; elimT = 0; popAcc = 0; zoneSaid = false; cdShown = -1;
    const P = W.player; cam.x = P.x; cam.z = P.z; cam.dist = 14;
    closeAll(); setView('play'); cam.yaw = 0;
    $('respawn').hidden = true; $('feed').textContent = ''; $('count').textContent = '';
    $('s1i').firstElementChild.setAttribute('href', m === 'classic' ? '#i-clock' : '#i-users');
    $('s2i').firstElementChild.setAttribute('href', m === 'classic' ? '#i-star' : '#i-skull');
    banner(c.name, m === 'classic' ? 'Mode Classique · 2 minutes' : 'Battle Royale · dernier survivant');
    playMusic('game');
    hud(true);
}

function goMenu() {
    keep(); W = null; run = null; paused = false; ended = false; victory = false;
    closeAll(); setView('home'); newDemo(); menuInfo(); playMusic('menu');
}

function setView(v) {
    view = v; app.dataset.view = v;
    $('hudTitle').hidden = v === 'play'; $('hudStats').hidden = v !== 'play'; $('pauseBtn').hidden = v !== 'play';
}

/* ---------- Commandes ---------- */
const keys = new Set(), mouse = { on: false, x: 0, y: 0 }, touch = { id: -1, ox: 0, oy: 0, dx: 0, dy: 0 };
const KMAP = { ArrowUp: 'u', ArrowDown: 'd', ArrowLeft: 'l', ArrowRight: 'r', KeyW: 'u', KeyZ: 'u', KeyS: 'd', KeyA: 'l', KeyQ: 'l', KeyD: 'r' };
addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
    firstGesture();
    if (e.code === 'Escape' || e.code === 'KeyP') {
        const o = openOverlays().filter((id) => id !== 'endOverlay');
        if (o.length) { if (o[0] === 'pauseOverlay') resume(); else close(o[0]); }
        else if (view === 'play' && !ended) pause();
        e.preventDefault(); return;
    }
    const k = KMAP[e.code]; if (k) { keys.add(k); mouse.on = false; e.preventDefault(); }
});
addEventListener('keyup', (e) => { const k = KMAP[e.code]; if (k) keys.delete(k); });
addEventListener('blur', () => keys.clear());
const view3d = $('view');
view3d.addEventListener('pointerdown', (e) => {
    firstGesture();
    if (e.pointerType === 'mouse') return;
    if (touch.id >= 0) return;
    const r = view3d.getBoundingClientRect();
    touch.id = e.pointerId; touch.ox = e.clientX - r.left; touch.oy = e.clientY - r.top; touch.dx = touch.dy = 0;
    try { view3d.setPointerCapture(e.pointerId); } catch { /* */ }
});
view3d.addEventListener('pointermove', (e) => {
    const r = view3d.getBoundingClientRect();
    if (e.pointerType === 'mouse') { mouse.on = true; mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; return; }
    if (e.pointerId !== touch.id) return;
    let dx = e.clientX - r.left - touch.ox, dy = e.clientY - r.top - touch.oy; const l = Math.hypot(dx, dy), M = 60;
    if (l > M) { dx = dx / l * M; dy = dy / l * M; }
    touch.dx = dx; touch.dy = dy;
});
const endTouch = (e) => { if (e.pointerId === touch.id) { touch.id = -1; touch.dx = touch.dy = 0; } };
view3d.addEventListener('pointerup', endTouch); view3d.addEventListener('pointercancel', endTouch);
view3d.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') mouse.on = false; });
function readInput(P) {
    let x = 0, z = 0;
    if (touch.id >= 0) { const l = Math.hypot(touch.dx, touch.dy); if (l > 6) { const m = clamp((l - 6) / 44, 0, 1); x = touch.dx / l * m; z = touch.dy / l * m; } }
    else if (keys.size) { x = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0); z = (keys.has('d') ? 1 : 0) - (keys.has('u') ? 1 : 0); }
    else if (S.set.mouse && MOUSE && mouse.on) { const p = Rd.project(P.x, 0, P.z); if (p) { const dx = mouse.x - p[0], dy = mouse.y - p[1], d = Math.hypot(dx, dy), r0 = 10 + projR(P) * .3; if (d > r0) { const m = clamp((d - r0) / 120, 0, 1); x = dx / d * m; z = dy / d * m; } } }
    P.ix = x; P.iz = z;
}
const projR = (h) => { const a = Rd.project(h.x, 0, h.z), b = Rd.project(h.x + h.R, 0, h.z); return a && b ? Math.abs(b[0] - a[0]) : 20; };

/* ---------- Événements du monde ---------- */
const onScreen = (h, m = 60) => { const p = Rd.project(h.x, 0, h.z); return p && p[0] > -m && p[1] > -m && p[0] < Rd.w + m && p[1] < Rd.h + m; };
function events(w, game) {
    const P = game ? w.player : null;
    for (const e of w.ev) {
        switch (e.e) {
            case 'tip': Rd.hide(e.o); break;
            case 'untip': Rd.show(e.o); break;
            case 'absorb': {
                if (e.was === 0) Rd.hide(e.o);
                const h = e.h;
                if (h === P) { sfx(e.o.fr > 4.5 ? 'big' : e.o.fr > 1.1 ? 'gulp' : 'pop', e.o.lvl); fxAbsorb(fx, h.look, ITEM[S.eq.absorb], h, e.o, rims); if (e.o.fr > 4.5) shake(.5 + e.o.fr * .05); }
                else if ((!game && h === w.holes[0]) || (onScreen(h) && Math.random() < .45)) fxAbsorb(fx, h.look, !game && h === w.holes[0] ? ITEM[S.eq.absorb] : ITEM.puff, h, e.o, null);
                break;
            }
            case 'credit': if (e.h === P) popAcc += e.o.val * 10; break;
            case 'level':
                if (e.h === P) { sfx('level'); fxLevel(fx, e.h.look, ITEM[S.eq.level], e.h, rims); banner('Niveau ' + e.h.lvl, levelHint(e.h.lvl), 'gold'); shake(.6); $('lvbar').classList.remove('up'); void $('lvbar').offsetWidth; $('lvbar').classList.add('up'); }
                else if (onScreen(e.h)) fxLevel(fx, e.h.look, !game && e.h === w.holes[0] ? ITEM[S.eq.level] : ITEM.wave, e.h, rims);
                break;
            case 'eaten': case 'elim': {
                const { a, b } = e;
                for (let i = 0; i < 30; i++) { const an = Math.random() * 6.283, sp = 3 + Math.random() * 6; fx.emit({ x: b.x, z: b.z, y: .4, vx: Math.cos(an) * sp, vz: Math.sin(an) * sp, vy: 2 + Math.random() * 4, g: 6, drag: 1.5, life: .9, s0: .5 + b.R * .15, s1: 0, c: i & 1 ? b.look.rc : b.look.skin.c2, sh: 1 }); }
                rims.push({ x: b.x, z: b.z, R: b.R, w: .4, t: 0, life: .7, grow: b.R * 3 + 4, st: 16, c1: b.look.rc, c2: [1, 1, 1], a: 1 });
                if (!game) break;
                if (b === P) {
                    sfx('eaten'); shake(1.2);
                    if (e.e === 'eaten') { $('respawn').hidden = false; $('respawnBy').textContent = 'Avalé par ' + a.name + ' · tu perds 30 % de ta croissance'; feed('Avalé par ' + a.name, 'bad'); }
                    else { feed('Éliminé par ' + a.name, 'bad'); elimT = 1.6; }
                } else if (a === P) { sfx('capture'); shake(.5); feed('Tu as avalé ' + b.name + ' !', 'me'); banner(e.e === 'elim' ? 'Élimination !' : 'Miam !', b.name + ' avalé'); }
                else feed(a.name + (e.e === 'elim' ? ' élimine ' : ' avale ') + b.name);
                break;
            }
            case 'respawn': if (e.h === P) { $('respawn').hidden = true; banner('De retour !', 'Protégé 2 secondes'); } break;
            case 'go': if (game) { sfx('go'); $('count').textContent = 'GO !'; pulse($('count')); setTimeout(() => { if ($('count').textContent === 'GO !') $('count').textContent = ''; }, 800); } break;
            case 'sudden': if (game) { banner('Mort subite !', 'À niveau égal, le trou le plus lourd avale l’autre', 'red'); sfx('warn'); } break;
            case 'end': if (game) finish(); break;
        }
    }
    w.ev.length = 0;
}
const levelHint = (L) => L >= 12 ? 'Les gratte-ciel sont à toi' : L >= 10 ? 'Les grands bâtiments deviennent accessibles' : L >= 9 ? 'Maisons et bus au menu' : L >= 8 ? 'Les camions tombent' : L >= 7 ? 'Camionnettes et conteneurs' : L >= 6 ? 'Les voitures sont à toi' : L >= 5 ? 'Lampadaires et petites voitures' : L >= 4 ? 'Arbres et kiosques' : L >= 3 ? 'Bancs et vélos' : 'Poubelles et chaises';

/* ---------- Boucle ---------- */
let last = performance.now(), hudT = 0, slowT = 0, autoK = 1, frames = 0, ftAcc = 0;
function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (document.hidden || !Rd) return;
    if (Rd.lost) { try { const cv = $('view'); Rd = new Renderer(cv); if (W) Rd.setCity(W.city, W.objs); else newDemo(); } catch { return; } }
    resize();
    let world = null, focus = null;
    if (view === 'play' && W) {
        world = W; const P = W.player;
        if (!paused) {
            if (P.alive && P.dead <= 0 && !ended) readInput(P); else { P.ix = P.iz = 0; }
            const n = dt > 1 / 45 ? 2 : 1; for (let i = 0; i < n; i++) W.step(dt / n);
            events(W, true);
            if (W.cd > 0) { const c = Math.ceil(W.cd); if (c !== cdShown) { cdShown = c; $('count').textContent = c; pulse($('count')); sfx('tick'); } }
            if (mode === 'royale' && !zoneSaid && W.t > ZONE.start) { zoneSaid = true; banner('La zone se resserre !', 'Reste à l’intérieur du cercle', 'red'); sfx('warn'); }
            if (elimT > 0 && (elimT -= dt) <= 0) finish();
            if (P.dead > 0) $('respawnT').textContent = Math.ceil(P.dead);
            if (!ended && W.cd <= 0 && (saveT += dt) > 4) { saveT = 0; keep(); }
            danger(P, dt);
        }
        focus = !P.alive && P.killer && P.killer.alive ? P.killer : P;
    } else if (view === 'home' && demo) {
        world = demo; focus = demo.holes[0];
        demo.step(dt); events(demo, false);
        if (demo.t > 170 || demo.left < demo.objs.length * .35) newDemo();
    }
    if (!paused && world) {
        for (const h of world.holes) {
            if (!h.alive || h.dead > 0) continue;
            const me = h === focus && (view === 'home' || h.me);
            if (me || (h.look.rim.em && onScreen(h) && fx.p.length < 1800)) fxBorder(fx, h.look, h, dt);
            if (me) fxTrail(fx, h.look, ITEM[view === 'home' ? S.eq.trail : S.eq.trail], h, dt);
        }
        if (victory && W) fxVictory(fx, ITEM[S.eq.victory], W.player, W.t + (now / 1000), dt, rims);
        fx.step(dt);
        for (const r of rims) r.t += dt;
        for (let i = rims.length - 1; i >= 0; i--) if (rims[i].t >= rims[i].life) rims.splice(i, 1);
        if (popAcc > 0 && (popT += dt) > .35 && W) { popT = 0; pops.push({ x: W.player.x, z: W.player.z, t: 0, s: '+' + nb(popAcc) }); popAcc = 0; }
        for (const p of pops) p.t += dt;
        for (let i = pops.length - 1; i >= 0; i--) if (pops[i].t > 1.1) pops.splice(i, 1);
    }
    if (world && focus && !shopOpen()) {
        camera(dt, focus);
        Rd.render(scene(world, view === 'play' ? W.player : null));
        overlay(world, view === 'play' ? W.player : null);
    }
    if (shopOpen()) preview(dt);
    if ((hudT += dt) > .1 && view === 'play' && W) { hudT = 0; hud(); }
    if (view === 'play' && !paused && S.set.quality === 'auto') { frames++; ftAcc += dt; if (frames >= 90) { const avg = ftAcc / frames; frames = 0; ftAcc = 0; if (avg > .024) { if (autoK > .55) autoK -= .15; else if (Rd.shadows) Rd.shadows = false; } else if (avg < .0175 && autoK < 1) autoK = Math.min(1, autoK + .05); } }
}

function camera(dt, f) {
    const w = Rd.w || 1, h = Rd.h || 1, asp = w / h;
    let d = 12 + f.R * 5.1; if (asp < 1) d *= 1 + (1 - asp) * .75; else if (asp > 1.9) d *= .92;
    const home = view === 'home'; if (home) { d = 19 + f.R * 4.6; cam.yaw += dt * .05; } else cam.yaw = 0;
    cam.dist += (d - cam.dist) * Math.min(1, dt * 2.2);
    const off = home ? cam.dist * .14 : 0, lx = f.x + f.vx * .2 + Math.sin(cam.yaw) * off, lz = f.z + f.vz * .2 + Math.cos(cam.yaw) * off;
    cam.x += (lx - cam.x) * Math.min(1, dt * 5.5); cam.z += (lz - cam.z) * Math.min(1, dt * 5.5);
    cam.shake = Math.max(0, cam.shake - dt * 2.4);
    const s = S.set.shake && !CALM ? cam.shake * cam.shake * (.3 + cam.dist * .012) : 0;
    cam.sx = (Math.random() - .5) * s; cam.sz = (Math.random() - .5) * s;
}
const shake = (v) => { cam.shake = Math.min(1.4, Math.max(cam.shake, v)); };

function scene(w, P) {
    const holes = [], rr = [], t = w.t + (view === 'home' ? 0 : 0);
    for (const h of w.holes) {
        if (!h.alive || h.dead > 0) continue;
        const lk = h.look, bl = h.prot > 0 ? .45 + .55 * Math.abs(Math.sin(w.t * 9)) : 1, wd = (.18 + h.R * .1) * (lk.rim.w / .55);
        holes.push({ x: h.x, z: h.z, R: h.R, skin: lk.skin, rc: lk.rc, glow: .32 * bl, seed: h.seed });
        rr.push({ x: h.x, z: h.z, R: h.R, w: wd, st: lk.rim.st, a: bl, c1: lk.rim.c1, c2: lk.rim.c2, seed: h.seed });
        if (P && h !== P && P.alive && P.dead <= 0 && Math.hypot(h.x - P.x, h.z - P.z) < 30 + (h.R + P.R) * 2.2) {
            if (canEat(h, P, w.sd) && P.prot <= 0 && h.prot <= 0) rr.push({ x: h.x, z: h.z, R: h.R + wd + .05, w: .35 + h.R * .07, st: 90, a: 1, c1: [1, .16, .3], c2: [1, .2, .3] });
            else if (canEat(P, h, w.sd) && h.prot <= 0) rr.push({ x: h.x, z: h.z, R: h.R + wd + .05, w: .35 + h.R * .07, st: 91, a: 1, c1: [.25, 1, .55], c2: [.3, 1, .6] });
        }
    }
    for (const r of rims) { const u = r.t / r.life, e = 1 - Math.pow(1 - u, 3), f = r.follow; rr.push({ x: f ? f.x : r.x, z: f ? f.z : r.z, R: r.R + r.grow * e, w: r.w * (1 + e * 2), st: r.st, a: r.a * (1 - u), c1: r.c1, c2: r.c2, seed: 0 }); }
    const dyn = [];
    for (const o of w.tipping) if (o.st === 1) dyn.push({ t: o.t, dx: o.x, dy: o.y, dz: o.z, r: o.r, s: o.s, sy: o.sy, tilt: o.tip, phi: o.phi, c: o.c });
    for (const o of w.falling) dyn.push({ t: o.t, dx: o.wx, dy: o.fy, dz: o.wz, r: o.r, s: o.s, sy: o.sy, tilt: o.tilt, phi: o.phi, c: o.c });
    let xray = null;
    const f = P && P.alive && P.dead <= 0 ? P : null;
    if (f) xray = [f.x, 0, f.z, f.R];
    return { t: performance.now() / 1000, cam: { x: cam.x + cam.sx, z: cam.z + cam.sz, dist: cam.dist, pitch: cam.pitch, yaw: cam.yaw, fov: cam.fov, far: cam.dist * 3 + 260 }, holes, rims: rr, dyn, fx, xray, zone: w.mode === 'royale' ? w.zoneR : 0 };
}

/* ---------- Surcouche 2D : noms, joystick, gains ---------- */
function overlay(w, P) {
    const dpr = Rd.dpr, W2 = Rd.w, H2 = Rd.h;
    g2.setTransform(dpr, 0, 0, dpr, 0, 0); g2.clearRect(0, 0, W2, H2);
    g2.textAlign = 'center'; g2.textBaseline = 'middle';
    if (view === 'play') {
        for (const h of w.holes) {
            if (!h.alive || h.dead > 0 || h === P) continue;
            const p = Rd.project(h.x, 0, h.z - h.R); if (!p || p[0] < -40 || p[0] > W2 + 40 || p[1] < -20 || p[1] > H2 + 40) continue;
            const danger = P && P.alive && canEat(h, P, w.sd), prey = P && P.alive && canEat(P, h, w.sd);
            if (!S.set.names && !danger && !prey) continue;
            const y = p[1] - 14, txt = (S.set.names ? h.name + ' · ' : '') + 'Niv ' + h.lvl;
            g2.font = '600 12px Fredoka, sans-serif'; const tw = g2.measureText(txt).width + 14;
            g2.fillStyle = danger ? 'rgba(120,10,30,.78)' : prey ? 'rgba(10,90,50,.78)' : 'rgba(13,8,32,.62)';
            rr2(p[0] - tw / 2, y - 10, tw, 20, 10); g2.fill();
            g2.fillStyle = danger ? '#ffb3c1' : prey ? '#9dffc8' : '#fff'; g2.fillText(txt, p[0], y + 1);
        }
        if (P && P.alive && P.dead <= 0) {
            for (const h of w.holes) {
                if (!h.alive || h.dead > 0 || h === P || !canEat(h, P, w.sd)) continue;
                const d = Math.hypot(h.x - P.x, h.z - P.z); if (d > 70 + h.R * 2) continue;
                const p = Rd.project(h.x, 0, h.z); if (p && p[0] > 0 && p[0] < W2 && p[1] > 0 && p[1] < H2) continue;
                const a = Math.atan2(h.z - P.z, h.x - P.x), cx = W2 / 2, cy = H2 / 2, k = Math.min((W2 / 2 - 26) / Math.abs(Math.cos(a) || 1e-3), (H2 / 2 - 26) / Math.abs(Math.sin(a) || 1e-3));
                const x = cx + Math.cos(a) * k, y = cy + Math.sin(a) * k;
                g2.save(); g2.translate(x, y); g2.rotate(a); g2.globalAlpha = .6 + .4 * Math.sin(performance.now() / 120);
                g2.fillStyle = '#ff3d5e'; g2.beginPath(); g2.moveTo(14, 0); g2.lineTo(-8, -10); g2.lineTo(-8, 10); g2.closePath(); g2.fill(); g2.restore();
            }
            for (const q of pops) { const p = Rd.project(q.x, 0, q.z - P.R); if (!p) continue; const u = q.t / 1.1; g2.globalAlpha = 1 - u * u; g2.font = '700 ' + (15 + Math.min(8, q.s.length)) + 'px Orbitron, Fredoka, sans-serif'; g2.lineWidth = 4; g2.strokeStyle = 'rgba(13,8,32,.8)'; g2.strokeText(q.s, p[0], p[1] - 24 - u * 34); g2.fillStyle = '#ffd45e'; g2.fillText(q.s, p[0], p[1] - 24 - u * 34); g2.globalAlpha = 1; }
            if (P.prot > 0) { const p = Rd.project(P.x, 0, P.z + P.R); if (p) { g2.font = '600 12px Fredoka, sans-serif'; g2.fillStyle = '#9fe8ff'; g2.fillText('Protégé', p[0], p[1] + 14); } }
        }
        if (touch.id >= 0) {
            g2.globalAlpha = .5; g2.fillStyle = 'rgba(13,8,32,.5)'; g2.strokeStyle = '#8b5cff'; g2.lineWidth = 3;
            g2.beginPath(); g2.arc(touch.ox, touch.oy, 60, 0, 6.283); g2.fill(); g2.stroke();
            g2.globalAlpha = .9; const gr = g2.createRadialGradient(touch.ox + touch.dx, touch.oy + touch.dy, 4, touch.ox + touch.dx, touch.oy + touch.dy, 26); gr.addColorStop(0, '#3df2ff'); gr.addColorStop(1, '#6a3df0');
            g2.fillStyle = gr; g2.beginPath(); g2.arc(touch.ox + touch.dx, touch.oy + touch.dy, 26, 0, 6.283); g2.fill(); g2.globalAlpha = 1;
        }
    }
}
function rr2(x, y, w, h, r) { g2.beginPath(); g2.moveTo(x + r, y); g2.arcTo(x + w, y, x + w, y + h, r); g2.arcTo(x + w, y + h, x, y + h, r); g2.arcTo(x, y + h, x, y, r); g2.arcTo(x, y, x + w, y, r); g2.closePath(); }

function danger(P, dt) {
    if (!P.alive || P.dead > 0 || P.prot > 0) return;
    warnT -= dt; if (warnT > 0) return;
    for (const h of W.holes) if (h !== P && h.alive && h.dead <= 0 && canEat(h, P, W.sd) && Math.hypot(h.x - P.x, h.z - P.z) - h.R < 5 + P.R) { sfx('warn'); warnT = 1.2; return; }
}

/* ---------- HUD ---------- */
const fmtT = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
let liveMini = false;
function hud() {
    const P = W.player, lv = P.lvl;
    if (mode === 'classic') { const tl = W.cd > 0 ? CLASSIC_T : W.timeLeft; $('s1').textContent = fmtT(Math.ceil(tl)); $('s1').parentElement.classList.toggle('warn', tl <= 15 && W.cd <= 0); $('s2').textContent = nb(P.score); }
    else { $('s1').textContent = W.alive; $('s1').parentElement.classList.toggle('warn', W.t > ZONE.start); $('s2').textContent = P.kills; }
    $('s3').textContent = lv;
    $('lvA').textContent = lv; $('lvB').textContent = lv >= MAXL ? 'MAX' : lv + 1;
    $('lvFill').style.width = (lv >= MAXL ? 100 : clamp(progressOf(P.xp, lv) * 100, 0, 100)).toFixed(1) + '%';
    const rk = W.ranking(), me = rk.indexOf(P), n = Math.min(innerWidth < 640 ? 3 : 5, rk.length);
    let html = '<span class="hd">' + (mode === 'classic' ? 'Classement' : W.alive + ' survivants') + '</span>';
    const row = (h, i) => `<div class="${h === P ? 'me' : ''}${!h.alive ? ' dead' : ''}"><i>${i + 1}</i><span>${esc(h.name)}</span><b>${mode === 'classic' ? nb(h.score) : 'Niv ' + h.lvl}</b></div>`;
    for (let i = 0; i < n; i++) html += row(rk[i], i);
    if (me >= n) html += '<div class="sep"></div>' + row(P, me);
    const L = $('live'); if (L.innerHTML !== html) L.innerHTML = html;
}
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
$('live').addEventListener('click', () => { liveMini = !liveMini; $('live').classList.toggle('mini', liveMini); });
function banner(t, sub = '', cls = '') { const b = $('banner'); b.className = 'banner'; b.innerHTML = esc(t) + (sub ? '<small>' + esc(sub) + '</small>' : ''); void b.offsetWidth; b.className = 'banner show ' + cls; }
function feed(t, cls = '') { const f = $('feed'), p = document.createElement('p'); p.textContent = t; if (cls) p.className = cls; f.prepend(p); while (f.children.length > 4) f.lastChild.remove(); setTimeout(() => { p.classList.add('out'); setTimeout(() => p.remove(), 600); }, 3200); }
function pulse(el) { el.classList.remove('pulse'); void el.offsetWidth; el.classList.add('pulse'); }
function toast(t, ok) { const d = document.createElement('div'); d.className = 'toast' + (ok ? ' ok' : ''); d.textContent = t; $('toasts').append(d); setTimeout(() => d.remove(), 2600); }

/* ---------- Pause et fenêtres ---------- */
const OV = ['shopOverlay', 'missionOverlay', 'boardOverlay', 'settingsOverlay', 'pauseOverlay', 'endOverlay', 'rulesOverlay'];
const isOpen = (id) => $(id).classList.contains('open');
const openOverlays = () => OV.filter(isOpen).reverse();
const shopOpen = () => isOpen('shopOverlay');
function open(id) {
    sfx('ui');
    if (view === 'play' && !ended && !paused && id !== 'pauseOverlay') { paused = true; modalPause = true; }
    $(id).classList.add('open');
}
function close(id) {
    $(id).classList.remove('open'); sfx('ui');
    if (modalPause && view === 'play' && !openOverlays().some((o) => o !== 'endOverlay')) { modalPause = false; paused = false; last = performance.now(); }
    if (id === 'shopOverlay' && demo) demo.holes[0].look = look(S.eq);
}
function closeAll() { for (const id of OV) $(id).classList.remove('open'); modalPause = false; }
function pause() { if (view !== 'play' || ended) return; paused = true; keys.clear(); open('pauseOverlay'); }
function resume() { $('pauseOverlay').classList.remove('open'); paused = false; modalPause = false; last = performance.now(); sfx('ui'); }
$('pauseBtn').onclick = pause; $('resumeBtn').onclick = resume;
$('restartBtn').onclick = () => start(mode);
$('menuPauseBtn').onclick = goMenu;
$('hubBtn').addEventListener('click', (e) => { if (view === 'play') { e.preventDefault(); goMenu(); } });
$('rulesBtn').onclick = () => open('rulesOverlay'); $('rulesClose').onclick = () => close('rulesOverlay');
for (const id of OV) $(id).addEventListener('pointerdown', (e) => { if (e.target === $(id) && id !== 'pauseOverlay' && id !== 'endOverlay') close(id); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (view === 'play' && !ended) { if (!paused) pause(); keep(); } suspend(true); } else { suspend(false); last = performance.now(); } });
addEventListener('pagehide', () => { if (view === 'play' && !ended) keep(); else META.save(S); });

/* ---------- Fin de partie ---------- */
function finish() {
    if (ended || !W) return;
    ended = true; elimT = 0;
    const P = W.player, rk = W.ranking(), place = mode === 'royale' ? (P.alive ? 1 : P.place || rk.indexOf(P) + 1) : rk.indexOf(P) + 1;
    res = cur(place);
    const out = META.settle(S, run, res, true), r = out.r, prev = run.prev, rec = { score: mode === 'classic' && res.score > prev.score, lvl: res.lvl > prev.lvl, win: mode === 'royale' && place === 1 };
    res.base = r.total; res.total = run.coins + run.mis.reduce((a, q) => a + q.r, 0) + (run.chest && run.chest.coins ? run.chest.coins : 0);
    META.save(S); coins();
    victory = place === 1;
    $('respawn').hidden = true;
    sfx(victory ? 'win' : 'lose'); stopMusic();
    if (victory) shake(.4);
    const city = W.city.name, royale = mode === 'royale';
    $('endLabel').textContent = (royale ? 'Battle Royale' : 'Classique') + ' · ' + city;
    const t = $('endTitle'); t.className = 'gameover-title win-title' + (victory ? ' victory' : royale ? ' defeat' : '');
    t.textContent = royale ? (victory ? 'Victoire royale !' : 'Éliminé') : victory ? 'Victoire !' : 'Partie terminée';
    $('endPlace').innerHTML = place + '<sup>' + (place === 1 ? 'er' : 'e') + '</sup><small> / ' + W.holes.length + '</small>';
    const recTxt = rec.win ? 'Victoire n° ' + S.wins + ' !' : rec.score && prev.score > 0 ? 'Nouveau record de score !' : rec.lvl && prev.lvl > 0 ? 'Nouveau record de niveau !' : '';
    $('endRecord').hidden = !recTxt; $('endRecord').textContent = recTxt;
    const ico = (i) => `<svg width="15" height="15"><use href="#i-${i}"/></svg>`;
    const rows = royale
        ? [['clock', 'Survie', fmtT(P.alive ? W.t : (P.deathT || W.t))], ['hole', 'Niveau max', res.lvl], ['skull', 'Éliminations', res.kills], ['eat', 'Objets avalés', nb(res.eaten)], ['crown', 'Victoires', nb(S.wins)], ['star', 'Score', nb(res.score)]]
        : [['star', 'Score', nb(res.score)], ['hole', 'Niveau max', res.lvl], ['kill', 'Avalés', res.kills], ['eat', 'Objets avalés', nb(res.eaten)], ['podium', 'Record perso', nb(S.best.score)], ['bld', 'Bâtiments', res.bld]];
    $('endStats').innerHTML = rows.map(([i, a, b]) => `<div class="stat-row"><span>${ico(i)}${a}</span><span class="stat-val">${b}</span></div>`).join('');
    const fin = mode === 'royale' ? [...W.holes].sort((a, b) => (a.alive ? 1 : a.place) - (b.alive ? 1 : b.place)) : rk;
    $('endRank').innerHTML = fin.map((h, i) => `<li class="${h === P ? 'me' : ''}"><i>${i + 1}</i><span>${esc(h.name)}</span><b>${royale ? 'Niv ' + h.lvl : nb(h.score)}</b><em>${h.kills ? h.kills + ' élim.' : ''}</em></li>`).join('');
    $('endCoins').innerHTML = r.rows.map(([a, b]) => `<div class="stat-row"><span>${esc(a)}</span><span class="stat-val">+${b}</span></div>`).join('') + `<div class="stat-row total"><span>Total gagné</span><span class="stat-val"><svg width="16" height="16"><use href="#i-coin"/></svg><b id="endTotal">${nb(res.total)}</b></span></div>`;
    const ch = run.chest;
    $('endNews').innerHTML = run.mis.map((q) => `<div class="news"><b>Mission : ${esc(META.missionText(q))}</b><i>+${q.r}</i></div>`).join('') + (ch ? `<div class="news chest"><b>Coffre du jour : ${ch.item ? esc(ch.item.n) + ' débloqué !' : 'tous les exclusifs sont déjà à toi'}</b><i>${ch.coins ? '+' + ch.coins : 'Exclusif'}</i></div>` : '');
    res.doubled = false; res.adBusy = false; setAd(res.base > 0 ? 'ready' : 'none');
    setTimeout(() => { if (ended && view === 'play') open('endOverlay'); }, royale && !victory ? 300 : 900);
    submitBoards();
    if (place <= 3) import('../../../js/utils/dailyChallenge.js').then((m) => m.checkDailyChallenge({ gameId: 'void', wins: 1 })).catch(() => { });
    menuInfo();
}
$('againBtn').onclick = () => start(mode);
$('endHome').onclick = goMenu;
$('endShop').onclick = () => { goMenu(); openShop(); };

/* ---------- Publicité récompensée (comme Pup'n'Fly) ---------- */
const AD_TEXT = { ready: () => 'Doubler les pièces (+' + res.base + ') avec une vidéo', loading: () => 'Chargement de la vidéo…', playing: () => 'Vidéo en cours…', done: () => 'Pièces doublées !', off: () => 'Vidéo indisponible pour le moment', none: () => '' };
function setAd(st) { const b = $('adBtn'); b.dataset.state = st; b.hidden = st === 'none'; b.textContent = AD_TEXT[st](); b.disabled = st !== 'ready'; for (const id of ['againBtn', 'endShop', 'endHome']) $(id).disabled = st === 'loading' || st === 'playing'; }
$('adBtn').onclick = async () => {
    const r = res; if (!r || r.doubled || r.adBusy || !(r.base > 0)) return;
    r.adBusy = true; setAd('loading');
    let over = false, mo = null;
    const end = (st) => { if (over) return; over = true; if (mo) mo.disconnect(); r.adBusy = false; if (r === res) setAd(r.doubled ? 'done' : st); };
    try {
        const { showRewardedAd } = await import('../../../js/utils/ads.js');
        const ok = await showRewardedAd({ title: 'Doubler les pièces', rewardText: 'Regarde la vidéo jusqu’à la fin pour recevoir ' + r.base + ' pièces de plus.', onReward: () => { if (r.doubled) return; r.doubled = true; S.coins += r.base; META.save(S); coins(); sfx('coin'); end('done'); if (r === res) $('endTotal').textContent = nb(r.total + r.base); }, onClose: () => end('ready') });
        if (!ok) { end('off'); return; }
        const l = $('mgAdLoading'); if (l && !over) { mo = new MutationObserver(() => { if (!over && l.style.display === 'none') setAd('playing'); }); mo.observe(l, { attributes: true, attributeFilter: ['style'] }); }
    } catch (e) { console.warn('[Ad]', e); end('off'); }
};

/* ---------- Classement mondial (Firebase : leaderboards/void, Top 10 comme Viper) ---------- */
const FB = 'void', TOP = 10, SEP = '\u001f', wt = (ms, v) => new Promise((r) => setTimeout(() => r(v), ms));
let fbm = null, ntm = null, cfm = null, fbReady = null;
const fbInit = () => fbReady || (fbReady = Promise.all([import('../../../js/firebaseWrk.js'), import('../../../js/network.js'), import('../../../js/config/firebase-config.js')]).then((m) => { fbm = m[0]; ntm = m[1]; cfm = m[2]; }, () => { }));
const okv = (v) => Number.isInteger(v) && v > 0, slot = (b, i) => b + '_rank_' + (i + 1), blank = () => ({ v: null, p: null, n: null, t: 0 });
const parseRow = (r) => { if (!r || typeof r !== 'object' || !okv(r.value)) return blank(); const raw = typeof r.message === 'string' ? r.message : '', k = raw.indexOf(SEP); return { v: r.value, p: typeof r.id === 'string' && r.id ? r.id.slice(0, 32) : null, n: (k >= 0 ? raw.slice(0, k) : raw).slice(0, 12), t: typeof r.timestamp === 'number' ? r.timestamp : 0 }; };
const online = async () => { try { if (!ntm || !cfm || !(await Promise.race([Promise.resolve(ntm.checkRealConnection()), wt(2500, false)]))) return false; await Promise.race([cfm.firebaseReady, wt(3000)]); return !!(cfm.database && cfm.getGet() && cfm.getSet()); } catch { return false; } };
async function loadBoard(b) { await fbInit(); if (!fbm || !(await online())) return { ok: false, rows: [] }; let f = 0; const rows = await Promise.all(Array.from({ length: TOP }, async (_, i) => { try { return parseRow(await fbm.getFirebaseRecordData(FB, slot(b, i))); } catch { f++; return blank(); } })); return { ok: f < TOP, rows }; }
async function submitBoard(b, v) {
    try {
        await fbInit(); if (!fbm || !okv(v) || !(await online())) return false;
        const c = await loadBoard(b); if (!c.ok) return false;
        const p = S.pid, n = pname() || 'Joueur', ex = c.rows.find((r) => r.v !== null && r.p === p);
        if (ex && ex.v >= v && ex.n === n) return true;
        const l = c.rows.filter((r) => r.v !== null && r.p !== p), e = { v: Math.max(v, ex ? ex.v : 0), p, n, t: Date.now() };
        l.push(e); l.sort((a, q) => q.v - a.v); l.length = Math.min(l.length, TOP);
        if (!l.includes(e)) return true;
        for (let i = 0; i < TOP; i++) { const x = l[i], o = c.rows[i]; if (!x || (x.v === o.v && x.p === o.p && x.n === o.n)) continue; if ((await fbm.setFirebaseLeaderboard(FB, slot(b, i), { value: x.v, message: x.n + SEP, id: x.p || '', timestamp: x.t || Date.now() })) !== true) return false; }
        return true;
    } catch { return false; }
}
async function submitBoards() {
    const jobs = [];
    if (S.best.score > 0 && (mode === 'classic' || S.todo.classic)) jobs.push(['classic', S.best.score]);
    if (S.wins > 0 && ((res && res.mode === 'royale' && res.place === 1) || S.todo.royale)) jobs.push(['royale', S.wins]);
    for (const [b, v] of jobs) { const ok = await Promise.race([submitBoard(b, v), wt(9000, false)]); S.todo[b] = ok ? 0 : v; }
    META.save(S);
}
let boardTab = 'classic';
const mkRow = () => { const w = document.createElement('div'); w.className = 'rank-row'; w.innerHTML = '<span class="rk"></span><span class="rn"></span><span class="rv"></span>'; return w; };
const rows10 = Array.from({ length: TOP }, () => $('rankList').appendChild(mkRow())), meRow = $('rankMe').appendChild(mkRow());
const setRow = (w, k, v, n, me) => { const c = w.children; c[0].textContent = k; c[1].textContent = n || '-'; c[2].textContent = v == null ? '-' : boardTab === 'classic' ? nb(v) : v + ' vict.'; w.classList.toggle('me', !!me); w.classList.toggle('top1', k === 1); };
function fillBoard(rows, st) {
    let f = false;
    for (let i = 0; i < TOP; i++) { const r = rows ? rows[i] : null, me = !!r && r.v !== null && r.p === S.pid; if (me) f = true; setRow(rows10[i], i + 1, r ? r.v : null, r ? r.n : null, me); }
    const mine = boardTab === 'classic' ? S.best.score : S.wins;
    $('rankSep').hidden = $('rankMe').hidden = f; if (!f) setRow(meRow, '–', mine || null, pname() || 'Toi', true);
    $('rankStatus').textContent = st === null ? 'Synchronisation...' : st ? 'À jour (Cloud)' : 'Hors ligne ou indisponible · ton record local reste enregistré';
}
async function showBoard() {
    $('boardSub').textContent = boardTab === 'classic' ? 'Top 10 · meilleur score Classique' : 'Top 10 · victoires en Battle Royale';
    fillBoard(null, null);
    const tab = boardTab;
    if (S.todo.classic || S.todo.royale) submitBoards();
    await fbInit();
    if (!(await online())) { if (tab === boardTab) fillBoard(null, false); return; }
    const t = await Promise.race([loadBoard(tab), wt(6000, null)]);
    if (tab !== boardTab || !isOpen('boardOverlay')) return;
    fillBoard(t && t.ok ? t.rows : null, !!(t && t.ok));
}
const openBoard = () => { open('boardOverlay'); showBoard(); };
$('boardBtn').onclick = openBoard; $('boardBtn2').onclick = openBoard; $('boardClose').onclick = () => close('boardOverlay');
$('boardTabs').addEventListener('click', (e) => { const b = e.target.closest('.tab'); if (!b) return; boardTab = b.dataset.b; for (const t of $('boardTabs').children) t.setAttribute('aria-selected', t === b); sfx('ui'); showBoard(); });

/* ---------- Boutique ---------- */
let shopCat = 'skin', trying = null;
const ORDER = ['common', 'rare', 'epic', 'legendary', 'mythic'];
function openShop() { if (!S.owned.includes(trying)) trying = S.eq[shopCat]; open('shopOverlay'); renderShop(); }
function renderShop() {
    $('shopCoins').textContent = nb(S.coins);
    $('shopTabs').innerHTML = CATS.map((c) => { const all = ITEMS.filter((i) => i.cat === c.id), own = all.filter((i) => S.owned.includes(i.id)).length; return `<button class="tab" role="tab" data-c="${c.id}" aria-selected="${c.id === shopCat}">${c.n} <small>${own}/${all.length}</small></button>`; }).join('');
    const list = ITEMS.filter((i) => i.cat === shopCat).sort((a, b) => (b.free ? 1 : 0) - (a.free ? 1 : 0) || ORDER.indexOf(a.r) - ORDER.indexOf(b.r) || priceOf(a) - priceOf(b));
    if (!trying || ITEM[trying].cat !== shopCat) trying = S.eq[shopCat];
    $('shopGrid').innerHTML = '<div class="shop-grid">' + list.map((it) => {
        const own = S.owned.includes(it.id), eq = S.eq[it.cat] === it.id;
        const st = eq ? '<small class="own">Équipé</small>' : own ? '<small class="own">Possédé</small>' : it.mission ? '<small class="lock"><svg width="12" height="12"><use href="#i-chest"/></svg>Coffre</small>' : `<small><svg width="13" height="13"><use href="#i-coin"/></svg>${nb(priceOf(it))}</small>`;
        return `<button class="shop-item r-${it.r}${eq ? ' eq' : ''}${trying === it.id ? ' try' : ''}" data-id="${it.id}" type="button"><span class="tier" style="background:${RARITY[it.r].c}"></span><span class="sw">${swatch(it)}</span><b>${esc(it.n)}</b>${st}</button>`;
    }).join('') + '</div>';
    selInfo();
}
function selInfo() {
    const it = ITEM[trying]; if (!it) return;
    const own = S.owned.includes(it.id), eq = S.eq[it.cat] === it.id, p = priceOf(it), rar = RARITY[it.r];
    $('selRar').textContent = rar.n; $('selRar').style.background = rar.c;
    $('selName').textContent = it.n; $('selDesc').textContent = it.d;
    const b = $('selBtn'); b.className = 'btn-sky'; b.disabled = false;
    if (eq) { b.textContent = 'Équipé'; b.className = 'btn-sky on'; b.disabled = true; }
    else if (own) b.textContent = 'Équiper';
    else if (it.mission) { b.innerHTML = '<svg width="16" height="16"><use href="#i-lock"/></svg>Coffre des missions'; b.disabled = true; }
    else { b.className = 'btn-sky gold'; b.innerHTML = `<svg width="18" height="18"><use href="#i-coin"/></svg>Acheter ${nb(p)}`; if (S.coins < p) { b.disabled = true; b.innerHTML = `Il manque ${nb(p - S.coins)} pièces`; } }
}
$('shopTabs').addEventListener('click', (e) => { const t = e.target.closest('.tab'); if (!t) return; shopCat = t.dataset.c; trying = S.eq[shopCat]; sfx('ui'); renderShop(); $('shopGrid').scrollTop = 0; });
$('shopGrid').addEventListener('click', (e) => { const b = e.target.closest('.shop-item'); if (!b) return; trying = b.dataset.id; sfx('ui'); $('shopMsg').textContent = ''; for (const x of $('shopGrid').querySelectorAll('.shop-item')) x.classList.toggle('try', x.dataset.id === trying); selInfo(); if (PV) PV.burst = 0; });
$('selBtn').onclick = () => {
    const it = ITEM[trying]; if (!it) return;
    const own = S.owned.includes(it.id);
    if (!own) {
        const p = priceOf(it); if (it.mission || S.coins < p) { sfx('deny'); return; }
        S.coins -= p; S.owned.push(it.id); S.eq[it.cat] = it.id; META.save(S); sfx('buy'); $('shopMsg').textContent = it.n + ' acheté et équipé !'; toast(it.n + ' débloqué !', true);
    } else { S.eq[it.cat] = it.id; META.save(S); sfx('equip'); $('shopMsg').textContent = it.n + ' équipé.'; }
    coins(); renderShop(); menuInfo();
};
$('shopBtn').onclick = openShop; $('shopClose').onclick = () => close('shopOverlay');

// Aperçu 3D : un trou dans une petite place, des objets qui tombent et l'effet choisi.
let PV = null;
const PV_TYPES = ['can', 'cone', 'ball', 'bin', 'hydrant', 'crate', 'pot', 'bag', 'chair', 'barrel', 'cup', 'pigeon', 'bucket', 'cooler'];
function preview(dt) {
    if (!PV) { try { const r = new Renderer($('shopView')); r.setCity(previewCity(), []); PV = { r, fx: new FX(900), t: 0, objs: [], h: { x: 0, z: 0, vx: 0, vz: 0, R: 2.3, lvl: 5 }, rims: [], acc: 0, lv: 0, burst: 0 }; } catch (e) { PV = { fail: true }; } }
    if (PV.fail) return;
    const cv = $('shopView'), w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
    PV.r.resize(w, h, Math.min(devicePixelRatio || 1, 2));
    const it = ITEM[trying], eq = { ...S.eq }; if (it) eq[it.cat] = it.id;
    const lk = look(eq), H = PV.h, cat = it ? it.cat : 'skin';
    PV.t += dt;
    const rad = cat === 'trail' ? 3.4 : 1.1, a = PV.t * (cat === 'trail' ? 1.3 : .6), nx = Math.cos(a) * rad, nz = Math.sin(a) * rad * .55;
    H.vx = (nx - H.x) / Math.max(dt, 1e-3); H.vz = (nz - H.z) / Math.max(dt, 1e-3); H.x = nx; H.z = nz;
    if ((PV.acc += dt) > (cat === 'absorb' ? .4 : .75)) { PV.acc = 0; const an = Math.random() * 6.283, d = H.R + 1.5 + Math.random() * 2, T = TI[PV_TYPES[(Math.random() * PV_TYPES.length) | 0]]; PV.objs.push({ T, ox: Math.cos(an) * d, oz: Math.sin(an) * d, k: 0, y: 0, vy: 0, done: false, c: T.tint ? T.tint[(Math.random() * T.tint.length) | 0] : 0xffffff, r: Math.random() * 6.283 }); }
    const dyn = [];
    for (const o of PV.objs) {
        o.k += dt * 1.6; const f = Math.min(1, o.k), x = H.x + o.ox * (1 - f), z = H.z + o.oz * (1 - f);
        if (f >= 1) { o.vy += 25 * dt; o.y -= o.vy * dt; if (!o.done) { o.done = true; fxAbsorb(PV.fx, lk, ITEM[eq.absorb], H, { fr: Math.max(o.T.hx, o.T.hz), wx: x, wz: z }, PV.rims); } }
        dyn.push({ t: o.T.i, dx: x, dy: o.y, dz: z, r: o.r, s: 1, sy: 1, tilt: f * .5 + (f >= 1 ? Math.min(1.2, -o.y) : 0), phi: Math.atan2(o.oz, o.ox), c: o.c });
    }
    PV.objs = PV.objs.filter((o) => o.y > -6);
    if ((PV.lv += dt) > (cat === 'level' ? 2.2 : 6)) { PV.lv = 0; fxLevel(PV.fx, lk, ITEM[eq.level], H, PV.rims); }
    if (cat === 'victory') fxVictory(PV.fx, ITEM[eq.victory], PV.v || (PV.v = { x: 0, z: 0, R: 2.3 }), PV.t, dt, PV.rims);
    fxBorder(PV.fx, lk, H, dt); fxTrail(PV.fx, lk, ITEM[eq.trail], H, dt);
    PV.fx.step(dt);
    for (const r of PV.rims) r.t += dt; PV.rims = PV.rims.filter((r) => r.t < r.life);
    const rr = [{ x: H.x, z: H.z, R: H.R, w: (.18 + H.R * .1) * (lk.rim.w / .55), st: lk.rim.st, a: 1, c1: lk.rim.c1, c2: lk.rim.c2 }];
    for (const r of PV.rims) { const u = r.t / r.life, e = 1 - Math.pow(1 - u, 3), f = r.follow ? H : r; rr.push({ x: f.x, z: f.z, R: r.R + r.grow * e, w: r.w * (1 + e * 2), st: r.st, a: r.a * (1 - u), c1: r.c1, c2: r.c2 }); }
    PV.r.render({ t: PV.t, cam: { x: 0, z: .3, dist: cat === 'victory' ? 26 : 12.5, pitch: .95, yaw: 0, fov: .8, far: 200 }, holes: [{ x: H.x, z: H.z, R: H.R, skin: lk.skin, rc: lk.rc, glow: .5 }], rims: rr, dyn, fx: PV.fx });
}

/* ---------- Missions ---------- */
function openMissions() {
    META.refreshMissions(S); META.save(S);
    const done = S.mis.list.filter((q) => q.done).length;
    $('missionHint').textContent = 'Nouvelles missions chaque jour à minuit. Les récompenses sont versées automatiquement.';
    $('missionList').innerHTML = S.mis.list.map((q) => `<div class="quest${q.done ? ' done' : ''}"><span class="quest-icon"><svg width="24" height="24"><use href="#i-${META.missionIcon(q)}"/></svg></span><div class="quest-main"><b>${esc(META.missionText(q))}</b><div class="bar"><i style="width:${Math.min(100, q.p / q.n * 100).toFixed(0)}%"></i></div><small>${nb(Math.min(q.p, q.n))} / ${nb(q.n)}</small></div><span class="quest-prize">${q.done ? '<svg width="20" height="20"><use href="#i-check"/></svg>' : `<svg width="16" height="16"><use href="#i-coin"/></svg>${q.r}`}</span></div>`).join('');
    const next = ITEMS.find((i) => i.mission && !S.owned.includes(i.id));
    $('chest').className = 'chest' + (S.mis.chest ? ' open' : '');
    $('chest').innerHTML = `<svg width="34" height="34"><use href="#i-chest"/></svg><div>${S.mis.chest ? '<b>Coffre du jour ouvert !</b><br>Reviens demain pour de nouvelles missions.' : `<b>Coffre du jour · ${done}/3</b><br>${next ? 'Contient un cosmétique exclusif : ' + esc(next.n) : 'Contient ' + META.CHEST_COINS + ' pièces'}`}</div>`;
    const st = S.stats, ico = (i) => `<svg width="15" height="15"><use href="#i-${i}"/></svg>`;
    $('myStats').innerHTML = [['star', 'Meilleur score', nb(S.best.score)], ['hole', 'Meilleur niveau', S.best.lvl || '–'], ['crown', 'Victoires royales', nb(S.wins)], ['clock', 'Parties jouées', nb(st.games)], ['eat', 'Objets avalés', nb(st.eaten)], ['kill', 'Trous avalés', nb(st.kills)], ['car', 'Voitures', nb(st.cars)], ['bld', 'Bâtiments', nb(st.bld)]].map(([i, a, b]) => `<div class="stat-row"><span>${ico(i)}${a}</span><span class="stat-val">${b}</span></div>`).join('');
    open('missionOverlay');
}
$('missionBtn').onclick = openMissions; $('missionClose').onclick = () => close('missionOverlay');

/* ---------- Paramètres ---------- */
function openSettings() {
    $('setName').value = pname(); volUI();
    $('setQuality').value = S.set.quality; $('setShadows').checked = S.set.shadows; $('setMouse').checked = S.set.mouse; $('setNames').checked = S.set.names; $('setShake').checked = S.set.shake;
    $('setNote').textContent = ''; open('settingsOverlay');
}
function volUI() { const off = siteMuted(); $('setMusic').value = off ? 0 : Math.round(S.set.music * 100); $('setSfx').value = off ? 0 : Math.round(S.set.sfx * 100); }
function setVol(k, v) { S.set[k] = v; if (v > 0 && siteMuted()) { siteOn(); volUI(); } setVolumes(S.set.sfx, S.set.music); saved(); }
const saved = () => { META.save(S); $('setNote').textContent = 'Enregistré'; };
$('setName').addEventListener('input', () => { const v = $('setName').value.trim().slice(0, 12); try { localStorage.setItem('mg_player_name', v); } catch { /* */ } if (W && W.player) W.player.name = v || 'Toi'; $('setNote').textContent = 'Enregistré'; });
$('setMusic').addEventListener('input', () => setVol('music', $('setMusic').value / 100));
$('setSfx').addEventListener('input', () => setVol('sfx', $('setSfx').value / 100));
$('setSfx').addEventListener('change', () => sfx('pop'));
$('setQuality').addEventListener('change', () => { S.set.quality = $('setQuality').value; autoK = 1; if (Rd) Rd.shadows = S.set.shadows && S.set.quality !== 'low'; saved(); });
$('setShadows').addEventListener('change', () => { S.set.shadows = $('setShadows').checked; if (Rd) Rd.shadows = S.set.shadows && S.set.quality !== 'low'; saved(); });
$('setMouse').addEventListener('change', () => { S.set.mouse = $('setMouse').checked; saved(); });
$('setNames').addEventListener('change', () => { S.set.names = $('setNames').checked; saved(); });
$('setShake').addEventListener('change', () => { S.set.shake = $('setShake').checked; saved(); });
$('settingsBtn').onclick = openSettings; $('settingsClose').onclick = () => close('settingsOverlay');

/* ---------- Menu ---------- */
function coins() { $('coins').textContent = nb(S.coins); $('shopCoins').textContent = nb(S.coins); }
function menuInfo() {
    if (META.refreshMissions(S)) META.save(S);
    coins();
    $('recClassic').textContent = 'Record : ' + (S.best.score ? nb(S.best.score) : '–');
    $('recRoyale').textContent = 'Victoires : ' + nb(S.wins);
    const left = S.mis.list.filter((q) => !q.done).length; $('missionDot').hidden = !left; $('missionDot').textContent = left;
    $('equipped').innerHTML = 'Équipé : <b>' + esc(ITEM[S.eq.skin].n) + '</b> · ' + esc(ITEM[S.eq.border].n) + (S.eq.trail !== 'none' ? ' · ' + esc(ITEM[S.eq.trail].n) : '');
}
$('classicBtn').onclick = () => { firstGesture(); start('classic'); };
$('royaleBtn').onclick = () => { firstGesture(); start('royale'); };

let gestured = false;
function firstGesture() { unlock(); if (!gestured) { gestured = true; playMusic(view === 'play' ? 'game' : 'menu'); } }
for (const e of ['pointerdown', 'touchend', 'click']) addEventListener(e, firstGesture, { passive: true, capture: true });

let lastSize = '';
function resize() {
    const cv = $('view'), w = cv.clientWidth, h = cv.clientHeight, base = Math.min(devicePixelRatio || 1, 2);
    const dpr = S.set.quality === 'low' ? Math.min(1, base) : S.set.quality === 'high' ? base : Math.max(1, base * autoK);
    const key = w + 'x' + h + '@' + dpr; if (key === lastSize) return; lastSize = key;
    Rd.resize(w, h, dpr);
    ui.width = Math.round(w * dpr); ui.height = Math.round(h * dpr);
}
addEventListener('resize', () => { lastSize = ''; });
addEventListener('orientationchange', () => { lastSize = ''; });
addEventListener('storage', (e) => { if (e.key === 'void') { const d = META.load(); Object.assign(S, d); coins(); menuInfo(); } });

/* ---------- Démarrage ---------- */
if (!Rd) { $('equipped').textContent = 'Void nécessite WebGL2 : mets à jour ton navigateur ou active l’accélération matérielle.'; $('classicBtn').disabled = $('royaleBtn').disabled = true; }
else newDemo();
menuInfo(); setView('home');
app.classList.remove('boot');
requestAnimationFrame(frame);
