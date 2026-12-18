// V14: visual passage between the two drawings of one ship. The interior is always drawn nose to the right;
// outside, the same hull follows its single physical angle (entity.rotation). A pose only says where and how
// the hull is painted on screen: nothing here reads the controls or writes to the world.
const TAU = Math.PI * 2;

export const SHIP_TURN_MS = { exit: 420, enter: 420, launch: 480, land: 460 };

/** Signed angle, at most half a turn, that leads from one heading to the other. */
export function shortestTurn(from, to) {
    const delta = ((to - from) % TAU + TAU) % TAU;
    return delta > Math.PI ? delta - TAU : delta;
}
export function easeTurn(value) {
    const t = Math.max(0, Math.min(1, value));
    return t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}
export function smoothBetween(low, high, value) {
    const t = Math.max(0, Math.min(1, (value - low) / (high - low)));
    return t * t * (3 - 2 * t);
}
export function hullSpans(blueprint) {
    const xs = blueprint.hullPolygon.map(point => point[0]), ys = blueprint.hullPolygon.map(point => point[1]);
    return { x: Math.max(1, Math.max(...xs) - Math.min(...xs)), y: Math.max(1, Math.max(...ys) - Math.min(...ys)) };
}
const centers = new WeakMap();
/** Middle of a deck drawing, in cells. */
export function hullCenter(blueprint) {
    let center = centers.get(blueprint);
    if (!center) {
        const xs = blueprint.hullPolygon.map(point => point[0]), ys = blueprint.hullPolygon.map(point => point[1]);
        centers.set(blueprint, center = { x: (Math.max(...xs) + Math.min(...xs)) / 2, y: (Math.max(...ys) + Math.min(...ys)) / 2 });
    }
    return center;
}
/** Interior view: the deck is never rotated. `center` is the middle of the ship in deck pixels. */
export function interiorPose(camera, width, height, center) {
    return { angle: 0, sx: camera.zoom, sy: camera.zoom, x: width / 2 + (center.x - camera.x) * camera.zoom, y: height / 2 + (center.y - camera.y) * camera.zoom };
}
/** Exterior view: real place, real size and real angle of the ship. */
export function exteriorPose(entity, spans, tile, camera, width, height) {
    return {
        angle: entity.rotation || 0, sx: entity.width / (spans.x * tile) * camera.zoom, sy: entity.height / (spans.y * tile) * camera.zoom,
        x: width / 2 + (entity.x - camera.x) * camera.zoom, y: height / 2 + (entity.y - camera.y) * camera.zoom
    };
}
/** Screen position of a deck point given from the middle of the ship. */
export function posePoint(pose, point) {
    const c = Math.cos(pose.angle), s = Math.sin(pose.angle), x = point.x * pose.sx, y = point.y * pose.sy;
    return { x: pose.x + x * c - y * s, y: pose.y + x * s + y * c };
}
/** The anchor (airlock, cockpit…) glides in a straight line while the hull turns around it by the shortest way. */
export function blendPose(from, to, amount, anchor = { x: 0, y: 0 }) {
    const mix = (a, b) => a + (b - a) * amount, grow = (a, b) => a * (b / a) ** amount;
    const pose = { angle: from.angle + shortestTurn(from.angle, to.angle) * amount, sx: grow(from.sx, to.sx), sy: grow(from.sy, to.sy), x: 0, y: 0 };
    const start = posePoint(from, anchor), end = posePoint(to, anchor), offset = posePoint(pose, anchor);
    pose.x = mix(start.x, end.x) - offset.x; pose.y = mix(start.y, end.y) - offset.y;
    return pose;
}
