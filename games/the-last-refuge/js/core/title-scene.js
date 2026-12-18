import { drawCosmos } from './cosmos-art.js';
import { beginCreatureFrame, drawCreature } from './creature-art.js';
import { deathFx, drawAirEffects, drawBeam, drawGroundEffects, impactFx, muzzleFx, stepEffects, woundFx } from './effects-art.js';
import { beginHullFrame, drawEngineFire, drawHull, drawHullLamps, engineRows } from './hull-art.js';
import { drawPilot } from './pilot-art.js';
import { SHIP_BLUEPRINTS } from './ship-blueprints.js';
import { beginArtFrame, drawRegionSprite } from './space-art.js';
import { shipModel } from './space-world.js';
import { fbm } from './surface-art.js';

// The living background of the menu: the player's own ship, drawn with the very pictures of the game. Nothing here
// reads or writes the save; the menu works without it.
const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, ease = k => k < .5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2;
const VISITORS = { starter: ['skitter', 'stalker', 'mite'], refuge: ['stalker', 'gnawer', 'skitter', 'medusa'], cinder: ['brute', 'wraith', 'gnawer', 'prism'] };
const rock = (id, model, width, height) => ({ id, type: 'asteroid', model: `asteroid-${model}`, width, height, rotation: 0, state: { materials: { ore: 10 }, initial: 10 } }), piece = (id, model, width, height) => ({ id, type: 'debris', model, width, height, rotation: 0, state: {} });
// depth: 1 = level with the ship. x, y in shares of the view, size in shares of its smaller side.
const DRIFT = [
    { e: rock('title-a', 'rocky', 100, 84), x: .93, y: .2, size: .13, depth: .55, spin: .03, vx: -.0016 }, { e: rock('title-b', 'crystal', 100, 90), x: .47, y: .13, size: .07, depth: .4, spin: -.05, vx: -.0011 },
    { e: rock('title-c', 'metal', 100, 80), x: .8, y: .83, size: .1, depth: .8, spin: .04, vx: -.0022 }, { e: piece('title-d', 'hull-plate', 100, 62), x: .56, y: .78, size: .075, depth: .9, spin: .09, vx: -.0026 },
    { e: piece('title-e', 'crate-standard', 80, 64), x: .43, y: .3, size: .045, depth: .9, spin: -.12, vx: -.0024 }, { e: rock('title-f', 'rocky', 100, 78), x: .7, y: .1, size: .035, depth: .3, spin: .08, vx: -.0008 }
];

/** A cold world lit from the upper left, painted once and small: it is seen soft and from very close. */
function paintPlanet(size = 420) {
    const surface = document.createElement('canvas'); surface.width = surface.height = size; const c = surface.getContext('2d'), image = c.createImageData(size, size), r = size / 2;
    for (let py = 0; py < size; py++) for (let px = 0; px < size; px++) {
        const x = (px - r + .5) / r, y = (py - r + .5) / r, d = x * x + y * y; if (d >= 1) continue;
        const z = Math.sqrt(1 - d), u = x / (1 + z) * 3, v = y / (1 + z) * 3, warp = fbm(u * 1.6 + 4, v * 1.6, 11, 3), bands = fbm(u * 1.1 + warp * 1.4, v * 4.2 + warp * 1.1, 37, 4), land = clamp((bands - .42) * 3.4, 0, 1), ice = clamp((fbm(u * 5, v * 5, 71, 3) - .55) * 3, 0, 1) * land;
        const day = clamp((-x * .62 - y * .66 + z * .34) * 1.25 + .04, 0, 1), rim = clamp((1 - z) ** 3 * 1.3, 0, 1) * clamp(-x * .6 - y * .75 + .55, 0, 1), light = day ** .8, o = (py * size + px) * 4, tone = (a, b, i, glow) => (mix(a, b, land) + ice * i) * (.035 + light * .78) + rim * glow;
        image.data[o] = tone(24, 96, 70, 96); image.data[o + 1] = tone(62, 112, 80, 190); image.data[o + 2] = tone(88, 118, 84, 214); image.data[o + 3] = 255 * clamp((1 - Math.sqrt(d)) * r / 1.6, 0, 1);
    }
    c.putImageData(image, 0, 0); return surface;
}

export function createTitleScene(canvas, { ship = 'starter', powered = true } = {}) {
    const ctx = canvas.getContext('2d'), still = matchMedia('(prefers-reduced-motion: reduce)'), model = shipModel(SHIP_BLUEPRINTS[ship] ? ship : 'starter'), blueprint = SHIP_BLUEPRINTS[model.interiorBlueprint], xs = blueprint.hullPolygon.map(p => p[0]), deckLength = (Math.max(...xs) - Math.min(...xs)) * 40;
    let w = 0, h = 0, dpr = 1, frame = 0, last = 0, time = 0, planet = null, leaving = 0, done = null, visitor = null, rest = 3.5, shots = [], turn = 0; const look = { x: 0, y: 0, tx: 0, ty: 0 };
    const resize = () => { w = canvas.clientWidth; h = canvas.clientHeight; dpr = Math.min(1.75, devicePixelRatio || 1); canvas.width = Math.max(1, Math.round(w * dpr)); canvas.height = Math.max(1, Math.round(h * dpr)); if (still.matches || !frame) paint(0); };
    /** Where the ship sits: beside the menu on wide screens, between the title and the buttons on a phone. */
    const place = () => {
        const tall = w < 900 && h > w, low = !tall && h <= 560, length = tall ? Math.min(w * .86, h * .46) : Math.min(w * (low ? .4 : .455), h * 1.02), bob = Math.sin(time * .42);
        return { x: tall ? w * .53 : w * (low ? .75 : .712), y: (tall ? h * .4 : h * .46) + bob * h * .008, length, angle: -.2 + Math.sin(time * .27) * .018, k: length / model.width, unit: Math.max(.62, length / deckLength) };
    };
    const local = (at, x, y) => { const c = Math.cos(at.angle), s = Math.sin(at.angle), px = x * at.length / 2, py = y * model.height * at.k / 2; return { x: at.x + px * c - py * s, y: at.y + px * s + py * c }; };
    function welcome(dt, at) {
        stepEffects(dt); shots = shots.filter(shot => (shot.life -= dt) > 0);
        if (!visitor) { rest -= dt; if (rest > 0) return; const list = VISITORS[model.interiorBlueprint] || VISITORS.starter, side = turn++ % 3, from = [[.52, -.06], [.98, 1.04], [.62, 1.05]][side]; visitor = { id: turn, type: list[turn % list.length], x: from[0] * w + 40, y: from[1] * h, hp: 3, max: 3, face: 0, wait: .5 }; return; }
        const goal = local(at, .3, 0), angle = Math.atan2(goal.y - visitor.y, goal.x - visitor.x), gap = Math.hypot(goal.x - visitor.x, goal.y - visitor.y), step = 84 * at.unit * dt, sway = Math.sin(time * 2.2) * .35;
        visitor.face = angle + sway * .5; if (gap > at.length * .34) { visitor.x += Math.cos(angle + sway) * step; visitor.y += Math.sin(angle + sway) * step; }
        if (gap > at.length * .5 || visitor.x > w - 30 || visitor.y < 40 || visitor.y > h - 40) return; visitor.wait -= dt; if (visitor.wait > 0) return; visitor.wait = .6;
        const gun = local(at, .12, visitor.y < at.y ? -.4 : .4), heading = Math.atan2(visitor.y - gun.y, visitor.x - gun.x); shots.push({ x1: gun.x, y1: gun.y, x2: visitor.x, y2: visitor.y, color: '#7feaf2', weapon: 'laser', life: .13, maxLife: .13 });
        muzzleFx(gun.x, gun.y, '#7feaf2', heading, { space: true, unit: at.unit }); impactFx(visitor.x, visitor.y, '#7feaf2', { space: true, unit: at.unit, angle: heading }); visitor.hitStamp = time;
        if (--visitor.hp > 0) woundFx(visitor.x, visitor.y, visitor.type, { space: true, unit: at.unit }); else { deathFx(visitor, { space: true, unit: at.unit }); visitor = null; rest = 5 + Math.random() * 5; }
    }
    function paintDrift(item, front) {
        const side = Math.min(w, h), size = item.size * side * 1.15, span = w + size * 2, x = ((item.x * w + item.vx * w * time + size) % span + span) % span - size, y = item.y * h + Math.sin(time * .3 + item.x * 9) * 4, scale = size / 100;
        ctx.save(); ctx.translate(x - look.x * 26 * item.depth, y - look.y * 18 * item.depth); ctx.rotate(item.spin * time + item.x * 7); ctx.scale(scale, scale); ctx.globalAlpha = front ? 1 : .45 + item.depth * .55; drawRegionSprite(ctx, item.e, size * dpr); ctx.restore();
    }
    function paint(dt) {
        if (!w || !h) return; time += dt; look.x = mix(look.x, look.tx, Math.min(1, dt * 2.4)); look.y = mix(look.y, look.ty, Math.min(1, dt * 2.4)); beginHullFrame(); beginArtFrame(); beginCreatureFrame();
        const at = place(), zoom = leaving ? ease(clamp(leaving, 0, 1)) : 0; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        drawCosmos(ctx, w, h, { x: 5200 + time * 7 + look.x * 60, y: -2600 + look.y * 40, zoom: .42, time });
        // Setting off: the camera dives to the airlock.
        if (zoom) { const s = 1 + zoom * 2.6; ctx.translate(mix(0, w / 2, zoom), mix(0, h / 2, zoom)); ctx.scale(s, s); ctx.translate(-mix(0, at.x, zoom), -mix(0, at.y, zoom)); }
        planet ||= paintPlanet(); const tall = w < 900 && h > w, radius = tall ? h * .46 : Math.max(w * .4, h * .78), px = (tall ? w * 1.02 : w * .93) - look.x * 9, py = (tall ? h * .78 : h * 1.16) - look.y * 6, air = ctx.createRadialGradient(px, py, radius * .96, px, py, radius * 1.13);
        air.addColorStop(0, '#6fd6ea5c'); air.addColorStop(.3, '#4fb0d426'); air.addColorStop(1, '#4fb0d400'); ctx.fillStyle = air; ctx.beginPath(); ctx.arc(px, py, radius * 1.13, 0, TAU); ctx.fill(); ctx.drawImage(planet, px - radius, py - radius, radius * 2, radius * 2);
        for (const item of DRIFT) if (item.depth < .7) paintDrift(item);
        if (dt) welcome(dt, at); const sx = at.x - look.x * 16, sy = at.y - look.y * 11; ctx.save(); ctx.translate(sx - at.x, sy - at.y); drawGroundEffects(ctx, true, dpr);
        if (visitor) { ctx.save(); ctx.translate(visitor.x, visitor.y); ctx.rotate(visitor.face + Math.PI / 2); ctx.scale(at.unit, at.unit); drawCreature(ctx, visitor, { time, pixels: at.unit * dpr }); ctx.restore(); }
        ctx.save(); ctx.translate(at.x, at.y); ctx.rotate(at.angle); ctx.scale(at.k, at.k);
        drawEngineFire(ctx, { model, width: model.width, height: model.height, time, color: model.color, rows: engineRows(model).map(() => ({ powered, thrust: powered ? .2 + zoom * .5 : 0 })) });
        drawHull(ctx, { id: model.interiorBlueprint, model, width: model.width, height: model.height, pixels: at.length * dpr * 1.1, seed: 4711, wear: powered ? 0 : 1, light: -2.1 }); drawHullLamps(ctx, { id: model.interiorBlueprint, width: model.width, height: model.height, wreck: false, time }); ctx.restore();
        // Someone is at work outside, held by a line.
        const hook = local(at, -.2, .62), out = local(at, -.3 + Math.sin(time * .3) * .02, 1.16 + Math.sin(time * .5) * .05); ctx.strokeStyle = '#d7e6ea99'; ctx.lineWidth = Math.max(.8, 1.1 * at.unit); ctx.beginPath(); ctx.moveTo(hook.x, hook.y); ctx.quadraticCurveTo((hook.x + out.x) / 2 - 12 * at.unit, out.y + 10 * at.unit, out.x, out.y); ctx.stroke();
        ctx.save(); ctx.translate(out.x, out.y); ctx.rotate(at.angle + .35 + Math.sin(time * .4) * .16); ctx.scale(at.unit, at.unit); drawPilot(ctx, { suit: 2, moving: Math.sin(time * .7) > .75, jet: Math.sin(time * .7) > .75 ? .5 : 0, time }); ctx.restore();
        for (const shot of shots) drawBeam(ctx, shot, at.unit); drawAirEffects(ctx, true); ctx.restore();
        for (const item of DRIFT) if (item.depth >= .7) paintDrift(item, true);
    }
    const loop = now => {
        const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; if (leaving) leaving += dt / .55; paint(dt);
        if (leaving >= 1 && done) { const after = done; done = null; after(); } frame = document.hidden ? 0 : requestAnimationFrame(loop);
    };
    const wake = () => { if (document.hidden || still.matches || frame) return; last = performance.now(); frame = requestAnimationFrame(loop); };
    const point = event => { if (event.pointerType === 'touch') return; look.tx = event.clientX / innerWidth * 2 - 1; look.ty = event.clientY / innerHeight * 2 - 1; };
    addEventListener('resize', resize); document.addEventListener('visibilitychange', wake); addEventListener('pointermove', point, { passive: true }); resize(); wake();
    return {
        /** Dives to the ship, then calls `after`; at once when motion is reduced. */
        leave(after) { if (still.matches || !frame) return after(); done = after; leaving = .001; },
        reset() { leaving = 0; done = null; wake(); }, advance(seconds) { for (let t = 0; t < seconds; t += 1 / 60) paint(1 / 60); }
    };
}
