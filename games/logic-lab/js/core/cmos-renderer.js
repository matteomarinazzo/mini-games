import { OrbitCamera } from './cmos-camera.js';

const vertexShader = `#version 100
attribute vec3 aPosition;
attribute vec3 aNormal;
attribute vec3 aColor;
uniform mat4 uViewProjection;
varying vec3 vColor;
varying vec3 vNormal;
void main() {
    gl_Position = uViewProjection * vec4(aPosition, 1.0);
    vNormal = aNormal;
    vColor = aColor;
}`;
const fragmentShader = `#version 100
precision mediump float;
varying vec3 vColor;
varying vec3 vNormal;
void main() {
    vec3 light = normalize(vec3(-0.35, 0.85, 0.7));
    float diffuse = max(dot(normalize(vNormal), light), 0.0);
    float shade = 0.5 + diffuse * 0.5;
    gl_FragColor = vec4(vColor * shade, 1.0);
}`;

const hexRgb = hex => [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16) / 255);
const vertices = [];

function addTriangle(a, b, c, color) {
    const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const ac = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const normal = [ab[1] * ac[2] - ab[2] * ac[1], ab[2] * ac[0] - ab[0] * ac[2], ab[0] * ac[1] - ab[1] * ac[0]];
    const size = Math.hypot(...normal) || 1;
    for (const point of [a, b, c]) vertices.push(...point, normal[0] / size, normal[1] / size, normal[2] / size, ...color);
}

function addQuad(points, color) {
    addTriangle(points[0], points[1], points[2], color);
    addTriangle(points[0], points[2], points[3], color);
}

function addBox(center, size, color) {
    const [x, y, z] = center;
    const [w, h, d] = size.map(value => value / 2);
    const p = [
        [x - w, y - h, z - d], [x + w, y - h, z - d], [x + w, y + h, z - d], [x - w, y + h, z - d],
        [x - w, y - h, z + d], [x + w, y - h, z + d], [x + w, y + h, z + d], [x - w, y + h, z + d]
    ];
    const faces = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [3, 7, 6, 2], [0, 4, 7, 3], [1, 2, 6, 5]];
    const rgb = typeof color === 'string' ? hexRgb(color) : color;
    faces.forEach(face => addQuad(face.map(index => p[index]), rgb));
}

function addSphere(center, radius, color) {
    const rows = 8;
    const segments = 12;
    const rgb = typeof color === 'string' ? hexRgb(color) : color;
    for (let row = 0; row < rows; row += 1) {
        const thetaA = row / rows * Math.PI;
        const thetaB = (row + 1) / rows * Math.PI;
        for (let col = 0; col < segments; col += 1) {
            const phiA = col / segments * Math.PI * 2;
            const phiB = (col + 1) / segments * Math.PI * 2;
            const point = (theta, phi) => [center[0] + Math.sin(theta) * Math.cos(phi) * radius, center[1] + Math.cos(theta) * radius, center[2] + Math.sin(theta) * Math.sin(phi) * radius];
            const a = point(thetaA, phiA); const b = point(thetaB, phiA); const c = point(thetaB, phiB); const d = point(thetaA, phiB);
            addTriangle(a, b, c, rgb); addTriangle(a, c, d, rgb);
        }
    }
}

function addCylinder(start, end, radius, color) {
    const direction = end.map((value, index) => value - start[index]);
    const length = Math.hypot(...direction) || 1;
    const axis = direction.map(value => value / length);
    const seed = Math.abs(axis[1]) < 0.93 ? [0, 1, 0] : [1, 0, 0];
    const side = [axis[1] * seed[2] - axis[2] * seed[1], axis[2] * seed[0] - axis[0] * seed[2], axis[0] * seed[1] - axis[1] * seed[0]];
    const sideLength = Math.hypot(...side) || 1;
    const u = side.map(value => value / sideLength);
    const v = [axis[1] * u[2] - axis[2] * u[1], axis[2] * u[0] - axis[0] * u[2], axis[0] * u[1] - axis[1] * u[0]];
    const rgb = typeof color === 'string' ? hexRgb(color) : color;
    const segments = 7;
    for (let index = 0; index < segments; index += 1) {
        const angleA = index / segments * Math.PI * 2;
        const angleB = (index + 1) / segments * Math.PI * 2;
        const offset = angle => u.map((value, axisIndex) => value * Math.cos(angle) * radius + v[axisIndex] * Math.sin(angle) * radius);
        const offsetA = offset(angleA); const offsetB = offset(angleB);
        const a = start.map((value, axisIndex) => value + offsetA[axisIndex]);
        const b = start.map((value, axisIndex) => value + offsetB[axisIndex]);
        const c = end.map((value, axisIndex) => value + offsetB[axisIndex]);
        const d = end.map((value, axisIndex) => value + offsetA[axisIndex]);
        addQuad([a, b, c, d], rgb);
    }
}

function makeProgram(gl) {
    const compile = (kind, source) => {
        const shader = gl.createShader(kind);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) || 'Shader invalide');
        return shader;
    };
    const program = gl.createProgram();
    gl.attachShader(program, compile(gl.VERTEX_SHADER, vertexShader));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragmentShader));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || 'Programme WebGL invalide');
    return program;
}

export function createCmosRenderer(canvas, { onCameraChange = () => {} } = {}) {
    const gl = canvas.getContext('webgl', { antialias: true, alpha: false, powerPreference: 'low-power' });
    if (!gl) throw new Error('WebGL est indisponible dans ce navigateur.');
    const program = makeProgram(gl);
    const buffer = gl.createBuffer();
    const locations = {
        position: gl.getAttribLocation(program, 'aPosition'), normal: gl.getAttribLocation(program, 'aNormal'), color: gl.getAttribLocation(program, 'aColor'),
        viewProjection: gl.getUniformLocation(program, 'uViewProjection')
    };
    const camera = new OrbitCamera(canvas, { onChange: onCameraChange });
    let currentTargets = [];
    let lastSize = '';

    const resize = () => {
        const rect = canvas.getBoundingClientRect();
        const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
        const width = Math.max(1, Math.round(rect.width * pixelRatio));
        const height = Math.max(1, Math.round(rect.height * pixelRatio));
        const size = `${width}x${height}`;
        if (size !== lastSize) { canvas.width = width; canvas.height = height; gl.viewport(0, 0, width, height); lastSize = size; }
        return { width, height, pixelRatio };
    };

    function render({ boxes = [], spheres = [], cables = [], targets = [] } = {}) {
        const { width, height } = resize();
        vertices.length = 0;
        boxes.forEach(box => addBox(box.position, box.size, box.color));
        spheres.forEach(sphere => addSphere(sphere.position, sphere.radius, sphere.color));
        cables.forEach(cable => {
            const distance = Math.hypot(...cable.end.map((value, index) => value - cable.start[index]));
            const steps = Math.max(5, Math.ceil(distance * 6));
            const rise = Math.min(0.32, 0.12 + distance * 0.035);
            let previous = cable.start;
            for (let step = 1; step <= steps; step += 1) {
                const t = step / steps;
                const point = cable.start.map((value, axis) => value + (cable.end[axis] - value) * t + (axis === 1 ? Math.sin(t * Math.PI) * rise : axis === 2 ? Math.sin(t * Math.PI) * 0.12 : 0));
                addCylinder(previous, point, cable.radius || 0.035, cable.color || '#e5a83d');
                previous = point;
            }
        });
        currentTargets = targets;
        const data = new Float32Array(vertices);
        gl.clearColor(0.024, 0.055, 0.085, 1);
        gl.enable(gl.DEPTH_TEST);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.useProgram(program);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
        const stride = 9 * Float32Array.BYTES_PER_ELEMENT;
        gl.enableVertexAttribArray(locations.position); gl.vertexAttribPointer(locations.position, 3, gl.FLOAT, false, stride, 0);
        gl.enableVertexAttribArray(locations.normal); gl.vertexAttribPointer(locations.normal, 3, gl.FLOAT, false, stride, 3 * Float32Array.BYTES_PER_ELEMENT);
        gl.enableVertexAttribArray(locations.color); gl.vertexAttribPointer(locations.color, 3, gl.FLOAT, false, stride, 6 * Float32Array.BYTES_PER_ELEMENT);
        gl.uniformMatrix4fv(locations.viewProjection, false, camera.viewProjection(width / height));
        gl.drawArrays(gl.TRIANGLES, 0, data.length / 9);
    }

    function project(position) {
        const m = camera.viewProjection(canvas.width / Math.max(1, canvas.height));
        const [x, y, z] = position;
        const clipX = m[0] * x + m[4] * y + m[8] * z + m[12];
        const clipY = m[1] * x + m[5] * y + m[9] * z + m[13];
        const clipW = m[3] * x + m[7] * y + m[11] * z + m[15];
        if (clipW <= 0) return null;
        const rect = canvas.getBoundingClientRect();
        return { x: rect.left + (clipX / clipW + 1) * rect.width / 2, y: rect.top + (1 - clipY / clipW) * rect.height / 2 };
    }

    function pick(clientX, clientY, radius = 20) {
        let best = null;
        let bestDistance = radius;
        for (const target of currentTargets) {
            const point = project(target.position);
            if (!point) continue;
            const distance = Math.hypot(clientX - point.x, clientY - point.y);
            if (distance < bestDistance) { best = target; bestDistance = distance; }
        }
        return best;
    }

    return { camera, render, project, pick, resize };
}
