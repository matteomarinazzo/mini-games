import { pointInPolygon } from './ship-geometry.js';
import { shipModel } from './space-world.js';
import { fuelFlow } from './flight-fuel.js';

export const EXPLORATION_SCHEMA_VERSION = 3;
export const EVA_LIMITS = { coordinate: 50_000_000, velocity: 500, speed: 190, acceleration: 460, drag: 2.8, stopRadius: 24 };
export const FLIGHT_LIMITS = { velocity: 620, acceleration: 185, angularSpeed: 1.15, emergencyBrakeAcceleration: 120, drag: 0, fuelPerUnit: .012, stopSpeed: 2 };

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const safe = (value, fallback, limit = EVA_LIMITS.coordinate) => Number.isFinite(value) ? clamp(value, -limit, limit) : fallback;

export function createExplorationState(raw = null) {
    const source = raw && typeof raw === 'object' ? raw : {};
    const point = source.position && typeof source.position === 'object' ? source.position : {};
    const returnPoint = source.returnPosition && typeof source.returnPosition === 'object' ? source.returnPosition : null;
    const velocity = source.velocity && typeof source.velocity === 'object' ? source.velocity : {};
    const target = source.moveTarget && typeof source.moveTarget === 'object' ? source.moveTarget : null;
    const sequence = source.airlockSequence && typeof source.airlockSequence === 'object' ? source.airlockSequence : null;
    return {
        schemaVersion: EXPLORATION_SCHEMA_VERSION,
        mode: source.mode === 'space' ? 'space' : source.mode === 'flight' ? 'flight' : 'interior',
        currentVesselId: typeof source.currentVesselId === 'string' && source.currentVesselId.length <= 160 ? source.currentVesselId : 'ship-primary',
        originVesselId: typeof source.originVesselId === 'string' && source.originVesselId.length <= 160 ? source.originVesselId : 'ship-primary',
        position: { x: safe(point.x, 0), y: safe(point.y, 0) },
        velocity: { x: safe(velocity.x, 0, EVA_LIMITS.velocity), y: safe(velocity.y, 0, EVA_LIMITS.velocity) },
        facing: safe(source.facing, -Math.PI / 2, Math.PI * 1_000_000),
        moveTarget: target ? { x: safe(target.x, 0), y: safe(target.y, 0) } : null,
        trail: Array.isArray(source.trail) ? source.trail.slice(-1200).filter(point=>point&&Number.isFinite(point.x)&&Number.isFinite(point.y)).map(point=>({x:safe(point.x,0),y:safe(point.y,0)})) : [],
        followCamera: source.followCamera !== false,
        airlockSequence: sequence && ['exit', 'enter'].includes(sequence.direction) && typeof sequence.vesselId === 'string'
            ? { direction: sequence.direction, vesselId: sequence.vesselId, elapsed: clamp(safe(sequence.elapsed, 0, 60), 0, 12) }
            : null,
        lastEntryVesselId: typeof source.lastEntryVesselId === 'string' ? source.lastEntryVesselId.slice(0, 160) : 'ship-primary',
        returnPosition: returnPoint && typeof returnPoint.vesselId === 'string' ? { vesselId: returnPoint.vesselId.slice(0,160), x: safe(returnPoint.x,0), y: safe(returnPoint.y,0) } : null
    };
}

export function shipEntrancePosition(entity, model = shipModel(entity?.model)) {
    if (!entity || !model?.entry) return null;
    const angle = safe(entity.rotation, 0, Math.PI * 1_000_000), c = Math.cos(angle), s = Math.sin(angle);
    const localX = model.entry.x * entity.width * .5, localY = model.entry.y * entity.height * .5;
    return { x: entity.x + localX * c - localY * s, y: entity.y + localX * s + localY * c };
}

export function worldToShipHull(entity, point) {
    const angle = safe(entity?.rotation, 0, Math.PI * 1_000_000), c = Math.cos(angle), s = Math.sin(angle);
    const dx = point.x - entity.x, dy = point.y - entity.y;
    return { x: (dx * c + dy * s) / Math.max(1, entity.width * .5), y: (-dx * s + dy * c) / Math.max(1, entity.height * .5) };
}

export function localInteriorToGlobal(entity, local, blueprint) {
    const xs=blueprint?.hullPolygon?.map(point=>point[0])||[],ys=blueprint?.hullPolygon?.map(point=>point[1])||[];
    const spanX=Math.max(1,Math.max(...xs)-Math.min(...xs)),spanY=Math.max(1,Math.max(...ys)-Math.min(...ys));
    const scaleX=entity.width/spanX,scaleY=entity.height/spanY,angle=entity.rotation||0,c=Math.cos(angle),s=Math.sin(angle);
    const x=local.x*scaleX,y=local.y*scaleY;
    return {x:entity.x+x*c-y*s,y:entity.y+x*s+y*c};
}

export function globalToInteriorOffset(entity, point, blueprint) {
    const xs=blueprint?.hullPolygon?.map(value=>value[0])||[],ys=blueprint?.hullPolygon?.map(value=>value[1])||[];
    const spanX=Math.max(1,Math.max(...xs)-Math.min(...xs)),spanY=Math.max(1,Math.max(...ys)-Math.min(...ys));
    const scaleX=entity.width/spanX,scaleY=entity.height/spanY,angle=entity.rotation||0,c=Math.cos(angle),s=Math.sin(angle),dx=point.x-entity.x,dy=point.y-entity.y;
    return {x:(dx*c+dy*s)/scaleX,y:(-dx*s+dy*c)/scaleY};
}

export function overlapsShipHull(entity, point, radius = 0, model = shipModel(entity?.model)) {
    const local = worldToShipHull(entity, point), polygon = model?.hull;
    if (!Array.isArray(polygon) || polygon.length < 3) return false;
    if (pointInPolygon(local.x, local.y, polygon)) return true;
    if (radius <= 0) return false;
    const padX = radius / Math.max(1, entity.width * .5), padY = radius / Math.max(1, entity.height * .5);
    for (const [x, y] of [[-padX,0],[padX,0],[0,-padY],[0,padY],[-padX*.7,-padY*.7],[padX*.7,padY*.7],[-padX*.7,padY*.7],[padX*.7,-padY*.7]]) {
        if (pointInPolygon(local.x + x, local.y + y, polygon)) return true;
    }
    return false;
}

export function stepEVA(position, velocity, { x = 0, y = 0, target = null, enabled = true } = {}, dt) {
    const step = clamp(Number.isFinite(dt) ? dt : 0, 0, .25), p = { x: safe(position?.x, 0), y: safe(position?.y, 0) };
    let vx = safe(velocity?.x, 0, EVA_LIMITS.velocity), vy = safe(velocity?.y, 0, EVA_LIMITS.velocity);
    if (!enabled || step <= 0) return { position: p, velocity: { x: vx, y: vy }, moveTarget: target };

    let dx = clamp(Number(x) || 0, -1, 1), dy = clamp(Number(y) || 0, -1, 1), nextTarget = target;
    if (Math.hypot(dx, dy) > 0) {
        const magnitude = Math.hypot(dx, dy); dx /= magnitude; dy /= magnitude; nextTarget = null;
        vx += dx * EVA_LIMITS.acceleration * step; vy += dy * EVA_LIMITS.acceleration * step;
    } else if (nextTarget) {
        const tx = nextTarget.x - p.x, ty = nextTarget.y - p.y, distance = Math.hypot(tx, ty);
        if (distance <= EVA_LIMITS.stopRadius && Math.hypot(vx, vy) <= 30) { vx = 0; vy = 0; nextTarget = null; }
        else if (distance > 0) {
            const desired = Math.min(EVA_LIMITS.speed, Math.sqrt(2 * EVA_LIMITS.acceleration * Math.max(0, distance - EVA_LIMITS.stopRadius)));
            const desiredX = tx / distance * desired, desiredY = ty / distance * desired;
            const deltaX = desiredX - vx, deltaY = desiredY - vy, delta = Math.hypot(deltaX, deltaY), maxDelta = EVA_LIMITS.acceleration * step;
            if (delta > maxDelta) { vx += deltaX / delta * maxDelta; vy += deltaY / delta * maxDelta; }
            else { vx = desiredX; vy = desiredY; }
        }
    } else {
        const damping = Math.exp(-EVA_LIMITS.drag * step);
        vx *= damping; vy *= damping;
        if (Math.hypot(vx, vy) < 2.5) { vx = 0; vy = 0; }
    }

    const speed = Math.hypot(vx, vy);
    if (speed > EVA_LIMITS.speed) { vx = vx / speed * EVA_LIMITS.speed; vy = vy / speed * EVA_LIMITS.speed; }
    return { position: { x: p.x + vx * step, y: p.y + vy * step }, velocity: { x: vx, y: vy }, moveTarget: nextTarget };
}

export function stepFlight(position, velocity, rotation, { throttle = 0, turn = 0, brake = false, stabilize = false, engines = 'off', fuel = 0, heading = null } = {}, dt, tuning = {}) {
    const limits = { ...FLIGHT_LIMITS, ...tuning };
    const step = clamp(Number.isFinite(dt) ? dt : 0, 0, .25);
    const p = { x: safe(position?.x, 0), y: safe(position?.y, 0) };
    let vx = safe(velocity?.x, 0, limits.velocity), vy = safe(velocity?.y, 0, limits.velocity);
    let angle = safe(rotation, 0, Math.PI * 1_000_000);
    const availableFuel = Math.max(0, Number.isFinite(fuel) ? fuel : 0);
    const powered = engines === 'operational' && availableFuel > 0 && step > 0;
    let steer = clamp(Number(turn) || 0, -1, 1);
    if (heading != null && Number.isFinite(heading) && !steer) {
        const delta = ((heading - angle + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
        steer = clamp(delta / Math.max(.001, limits.angularSpeed * step), -1, 1);
    }
    if (powered) angle += steer * limits.angularSpeed * step;
    angle = ((angle + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;

    // Fuel pays for thrust, and only for thrust: full throttle burns what cruising at top speed used to cost.
    // When the tank runs dry during a step, the engines push for the share of it they could really feed.
    const command = powered ? clamp(Number(throttle) || 0, -1, 1) : 0, demand = fuelFlow(limits) * Math.abs(command) * step;
    const consumed = Math.min(availableFuel, demand), thrust = demand > 0 ? command * consumed / demand : command;
    if (powered) {
        const force = thrust * limits.acceleration;
        vx += Math.cos(angle) * force * step;
        vy += Math.sin(angle) * force * step;
    }
    if ((brake || stabilize) && Math.hypot(vx, vy) > 0) {
        const speed = Math.hypot(vx, vy), brakeForce = powered ? limits.acceleration * 1.5 : Math.max(0, limits.emergencyBrakeAcceleration), braking = Math.min(speed, brakeForce * step);
        vx -= vx / speed * braking; vy -= vy / speed * braking;
    }
    const speedBeforeDrag = Math.hypot(vx, vy);
    if (speedBeforeDrag > 0) {
        const damping = Math.exp(-Math.max(0, limits.drag) * step);
        vx *= damping; vy *= damping;
    }
    let speed = Math.hypot(vx, vy);
    if (speed > limits.velocity) { vx = vx / speed * limits.velocity; vy = vy / speed * limits.velocity; speed = limits.velocity; }
    if ((brake || stabilize) && speed < limits.stopSpeed) { vx = 0; vy = 0; speed = 0; }
    const next = { x: p.x + vx * step, y: p.y + vy * step };
    const distance = Math.hypot(next.x - p.x, next.y - p.y);
    return {
        position: { x: safe(next.x, p.x), y: safe(next.y, p.y) },
        velocity: { x: vx, y: vy }, rotation: angle,
        fuel: Math.max(0, availableFuel - consumed), consumed, thrust, distance,
        moving: distance > .01, speed
    };
}

export function oxygenSecondsLabel(seconds) {
    const value = Math.max(0, Math.ceil(Number.isFinite(seconds) ? seconds : 0));
    return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, '0')}`;
}
