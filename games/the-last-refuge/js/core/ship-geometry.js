export function pointInPolygon(x, y, polygon) {
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
        const [xi, yi] = polygon[i], [xj, yj] = polygon[j];
        const crosses = (yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi;
        if (crosses) inside = !inside;
        const cross = (x - xi) * (yj - yi) - (y - yi) * (xj - xi);
        if (Math.abs(cross) < 1e-8 && x >= Math.min(xi, xj) - 1e-8 && x <= Math.max(xi, xj) + 1e-8 && y >= Math.min(yi, yj) - 1e-8 && y <= Math.max(yi, yj) + 1e-8) return true;
    }
    return inside;
}

export function pointInRoom(x, y, room) {
    const px = x / 40, py = y / 40;
    const polygons = room?.polygons || (room?.polygon ? [room.polygon] : []);
    if (polygons.length) return polygons.some(polygon => pointInPolygon(px, py, polygon));
    return !!room && px >= room.x && px < room.x + room.w && py >= room.y && py < room.y + room.h;
}

export function roomCellContains(cellX, cellY, room) {
    return pointInRoom((cellX + .5) * 40, (cellY + .5) * 40, room);
}

export function polygonBounds(polygon) {
    const xs = polygon.map(point => point[0]), ys = polygon.map(point => point[1]);
    return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
}

export function nearestPolygonPoint(x, y, polygon) {
    if (pointInPolygon(x, y, polygon)) return { x, y };
    let best = null, bestDistance = Infinity;
    for (let i = 0; i < polygon.length; i++) {
        const [ax, ay] = polygon[i], [bx, by] = polygon[(i + 1) % polygon.length];
        const dx = bx - ax, dy = by - ay, length2 = dx * dx + dy * dy;
        const t = length2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / length2)) : 0;
        const px = ax + dx * t, py = ay + dy * t, distance = Math.hypot(x - px, y - py);
        if (distance < bestDistance) { bestDistance = distance; best = { x: px, y: py }; }
    }
    return best;
}

export function blueprintGeometryIssues(blueprint) {
    const issues = [], hull = blueprint.hullPolygon;
    if (!Array.isArray(hull) || hull.length < 3) return ['hull polygon must contain at least 3 points'];
    const inHull = (x, y) => pointInPolygon(x + .5, y + .5, hull);
    const rooms = blueprint.rooms || [];
    for (const room of blueprint.rooms) {
        for (const polygon of room.polygons || []) {
            for (let y = Math.floor(Math.min(...polygon.map(p => p[1]))); y < Math.ceil(Math.max(...polygon.map(p => p[1]))); y++) {
                for (let x = Math.floor(Math.min(...polygon.map(p => p[0]))); x < Math.ceil(Math.max(...polygon.map(p => p[0]))); x++) {
                    if (roomCellContains(x, y, { polygons: [polygon] }) && !inHull(x, y)) issues.push(`room ${room.id} extends beyond the hull at ${x},${y}`);
                }
            }
        }
        for (const gate of room.gates || []) if (!inHull(gate.x, gate.y)) issues.push(`gate for ${room.id} lies outside the hull at ${gate.x},${gate.y}`);
        if (!roomCellContains(room.anchor.x, room.anchor.y, room)) issues.push(`anchor for ${room.id} lies outside its room`);
    }
    const left = Math.floor(Math.min(...hull.map(point => point[0]))), right = Math.ceil(Math.max(...hull.map(point => point[0])));
    const top = Math.floor(Math.min(...hull.map(point => point[1]))), bottom = Math.ceil(Math.max(...hull.map(point => point[1])));
    for (let y = top; y < bottom; y++) for (let x = left; x < right; x++) {
        const overlaps = rooms.filter(room => roomCellContains(x, y, room));
        if (overlaps.length > 1) issues.push(`rooms ${overlaps.map(room => room.id).join(', ')} overlap at ${x},${y}`);
    }
    for (const system of blueprint.systems || []) {
        if (!inHull(system.x, system.y)) issues.push(`system ${system.id} lies outside the hull`);
        const room = rooms.find(candidate => candidate.id === system.roomId);
        if (!room || !roomCellContains(system.x, system.y, room)) issues.push(`system ${system.id} lies outside room ${system.roomId}`);
    }
    for (const enemy of blueprint.dormantEnemies || []) {
        if (!inHull(enemy.x, enemy.y)) issues.push(`enemy in ${enemy.roomId} lies outside the hull`);
        const room = rooms.find(candidate => candidate.id === enemy.roomId);
        if (!room || !roomCellContains(enemy.x, enemy.y, room)) issues.push(`enemy lies outside room ${enemy.roomId}`);
    }
    const partitionCells = new Set();
    for (const partition of blueprint.partitions || []) for (let step = partition.from; step <= partition.to; step++) {
        if ((partition.gates || []).includes(step)) continue;
        const x = partition.axis === 'v' ? partition.at : step, y = partition.axis === 'v' ? step : partition.at;
        const key = `${x},${y}`;
        if (partitionCells.has(key)) issues.push(`partition walls overlap at ${key}`);
        partitionCells.add(key);
        if (!inHull(x, y)) issues.push(`partition wall lies outside the hull at ${x},${y}`);
        else if ([[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy]) => !inHull(x + dx, y + dy))) issues.push(`partition wall touches the exterior hull at ${x},${y}`);
    }
    return issues;
}
