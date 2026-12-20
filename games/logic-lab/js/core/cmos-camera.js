const DEFAULT_VIEW = Object.freeze({ target: [0, 0.58, 0], azimuth: -0.52, elevation: 1.03, distance: 6.4 });
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function normalize(vector) {
    const length = Math.hypot(...vector) || 1;
    return vector.map(value => value / length);
}

function cross(a, b) {
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

export function lookAt(eye, target, up = [0, 1, 0]) {
    const forward = normalize(target.map((value, index) => value - eye[index]));
    const side = normalize(cross(forward, up));
    const correctedUp = cross(side, forward);
    return new Float32Array([
        side[0], correctedUp[0], -forward[0], 0,
        side[1], correctedUp[1], -forward[1], 0,
        side[2], correctedUp[2], -forward[2], 0,
        -side.reduce((sum, value, index) => sum + value * eye[index], 0),
        -correctedUp.reduce((sum, value, index) => sum + value * eye[index], 0),
        forward.reduce((sum, value, index) => sum + value * eye[index], 0), 1
    ]);
}

export function perspective(fov, aspect, near, far) {
    const f = 1 / Math.tan(fov / 2);
    const range = 1 / (near - far);
    return new Float32Array([
        f / Math.max(aspect, 0.001), 0, 0, 0,
        0, f, 0, 0,
        0, 0, (far + near) * range, -1,
        0, 0, 2 * far * near * range, 0
    ]);
}

export function multiplyMat4(a, b) {
    const output = new Float32Array(16);
    for (let column = 0; column < 4; column += 1) {
        for (let row = 0; row < 4; row += 1) {
            output[column * 4 + row] = a[row] * b[column * 4]
                + a[4 + row] * b[column * 4 + 1]
                + a[8 + row] * b[column * 4 + 2]
                + a[12 + row] * b[column * 4 + 3];
        }
    }
    return output;
}

export class OrbitCamera {
    constructor(element, { onChange = () => {} } = {}) {
        this.element = element;
        this.onChange = onChange;
        this.pointers = new Map();
        this.dragMode = null;
        this.previousPoint = null;
        this.previousPinch = null;
        this.reset(false);
        this.attach();
    }

    reset(notify = true) {
        this.target = [...DEFAULT_VIEW.target];
        this.azimuth = DEFAULT_VIEW.azimuth;
        this.elevation = DEFAULT_VIEW.elevation;
        this.distance = DEFAULT_VIEW.distance;
        if (notify) this.onChange();
    }

    restore(snapshot, notify = true) {
        if (Array.isArray(snapshot?.target) && snapshot.target.length === 3 && snapshot.target.every(Number.isFinite)) {
            this.target = [clamp(snapshot.target[0], -1.8, 1.8), clamp(snapshot.target[1], -0.35, 2.4), clamp(snapshot.target[2], -1.5, 1.5)];
        }
        if (Number.isFinite(snapshot?.azimuth)) this.azimuth = snapshot.azimuth;
        if (Number.isFinite(snapshot?.elevation)) this.elevation = clamp(snapshot.elevation, -0.1, 1.23);
        if (Number.isFinite(snapshot?.distance)) this.distance = clamp(snapshot.distance, 4.5, 18);
        if (notify) this.onChange();
    }

    eye() {
        const horizontal = Math.cos(this.elevation) * this.distance;
        return [
            this.target[0] + Math.sin(this.azimuth) * horizontal,
            this.target[1] + Math.sin(this.elevation) * this.distance,
            this.target[2] + Math.cos(this.azimuth) * horizontal
        ];
    }

    viewProjection(aspect) {
        return multiplyMat4(perspective(Math.PI / 4.3, aspect, 0.08, 80), lookAt(this.eye(), this.target));
    }

    orbit(dx, dy) {
        this.azimuth -= dx * 0.008;
        this.elevation = clamp(this.elevation + dy * 0.006, -0.1, 1.23);
        this.onChange();
    }

    zoom(delta) {
        this.distance = clamp(this.distance * Math.exp(delta * 0.0011), 4.5, 18);
        this.onChange();
    }

    pan(dx, dy) {
        const eye = this.eye();
        const forward = normalize(this.target.map((value, index) => value - eye[index]));
        const right = normalize(cross(forward, [0, 1, 0]));
        const up = cross(right, forward);
        const scale = this.distance * 0.00135;
        const limits = [[-1.8, 1.8], [-0.35, 2.4], [-1.5, 1.5]];
        for (let axis = 0; axis < 3; axis += 1) this.target[axis] = clamp(this.target[axis] + (-right[axis] * dx + up[axis] * dy) * scale, ...limits[axis]);
        this.onChange();
    }

    attach() {
        this.element.addEventListener('contextmenu', event => event.preventDefault());
        this.element.addEventListener('pointerdown', event => {
            event.preventDefault();
            this.element.setPointerCapture?.(event.pointerId);
            this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
            if (this.pointers.size === 1) this.dragMode = event.pointerType === 'mouse' && (event.button === 2 || event.button === 1) ? 'pan' : 'orbit';
            this.rebasePointers();
        });
        this.element.addEventListener('pointermove', event => {
            if (!this.pointers.has(event.pointerId)) return;
            this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
            if (this.pointers.size >= 2) {
                const points = [...this.pointers.values()].slice(0, 2);
                const midpoint = { x: (points[0].x + points[1].x) / 2, y: (points[0].y + points[1].y) / 2 };
                const distance = Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
                if (this.previousPinch) {
                    this.pan(midpoint.x - this.previousPinch.midpoint.x, midpoint.y - this.previousPinch.midpoint.y);
                    if (distance > 1 && this.previousPinch.distance > 1) this.distance = clamp(this.distance * this.previousPinch.distance / distance, 4.5, 18);
                    this.onChange();
                }
                this.previousPinch = { midpoint, distance };
                return;
            }
            if (!this.previousPoint) { this.rebasePointers(); return; }
            const dx = event.clientX - this.previousPoint.x;
            const dy = event.clientY - this.previousPoint.y;
            this.dragMode === 'pan' ? this.pan(dx, dy) : this.orbit(dx, dy);
            this.previousPoint = { x: event.clientX, y: event.clientY };
        });
        const finish = event => {
            this.pointers.delete(event.pointerId);
            if (!this.pointers.size) this.dragMode = null;
            this.rebasePointers();
        };
        this.element.addEventListener('pointerup', finish);
        this.element.addEventListener('pointercancel', finish);
        this.element.addEventListener('wheel', event => { event.preventDefault(); this.zoom(event.deltaY); }, { passive: false });
    }

    rebasePointers() {
        this.previousPinch = null;
        const point = this.pointers.values().next().value;
        this.previousPoint = point ? { x: point.x, y: point.y } : null;
    }

    snapshot() {
        return { target: [...this.target], azimuth: this.azimuth, elevation: this.elevation, distance: this.distance };
    }
}
