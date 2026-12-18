const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const stockTotal = item => (item.stockA || 0) + (item.stockB || 0);
const cargoTotal = item => (item.carryA || 0) + (item.carryB || 0);
const validPoint = value => value && Number.isFinite(value.x) && Number.isFinite(value.y);

export function createAutomationState() {
    return {
        stations: [], collectors: [], transporters: [],
        kits: { station: 0, collector: 0, transporter: 0 },
        upgrades: { station: 0, collector: 0, transporter: 0 },
        nextStationId: 1, nextCollectorId: 1, nextTransporterId: 1
    };
}

function boundedInteger(value, fallback, max = 99) {
    return Number.isFinite(value) ? Math.max(0, Math.min(max, Math.floor(value))) : fallback;
}
function resource(value) { return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0; }

export function normalizeAutomation(raw) {
    const base = createAutomationState();
    if (!raw || typeof raw !== 'object') return base;
    base.kits.station = boundedInteger(raw.kits?.station, 0);
    base.kits.collector = boundedInteger(raw.kits?.collector, 0);
    base.kits.transporter = boundedInteger(raw.kits?.transporter, 0);
    for (const key of Object.keys(base.upgrades)) base.upgrades[key] = boundedInteger(raw.upgrades?.[key], 0, 5);

    base.stations = Array.isArray(raw.stations) ? raw.stations.slice(0, 12).filter(validPoint).map((station, index) => {
        const stockA = resource(station.stockA), stockB = resource(station.stockB);
        return {
            id: boundedInteger(station.id, index + 1, 1e6), x: station.x, y: station.y,
            roomId: String(station.roomId || 'habitat'), stockA, stockB,
            // A save with a smaller capacity must never silently discard its inventory.
            capacity: Math.max(stockA + stockB, boundedInteger(station.capacity, 60, 10000)),
            range: boundedInteger(station.range, 260, 5000), level: boundedInteger(station.level, 1, 5),
            online: station.online !== false
        };
    }) : [];

    base.collectors = Array.isArray(raw.collectors) ? raw.collectors.slice(0, 12).filter(validPoint).map((robot, index) => {
        const carryA = resource(robot.carryA), carryB = resource(robot.carryB), carrying = carryA + carryB;
        const enabled = robot.enabled !== false && robot.mode !== 'disabled';
        return {
            id: boundedInteger(robot.id, index + 1, 1e6), stationId: boundedInteger(robot.stationId, 0, 1e6),
            x: robot.x, y: robot.y, carryA, carryB,
            capacity: Math.max(carrying, boundedInteger(robot.capacity, 20, 10000)),
            range: boundedInteger(robot.range, 260, 5000),
            speed: Number.isFinite(robot.speed) ? Math.max(20, Math.min(300, robot.speed)) : 78,
            enabled, mode: enabled ? (carrying ? 'returning' : 'idle') : 'disabled',
            statusReason: enabled ? (carrying ? 'Retour à la station après le chargement.' : '') : 'Robot désactivé.',
            targetId: 0, path: [], pathTarget: null, blockedTargets: []
        };
    }) : [];

    base.transporters = Array.isArray(raw.transporters) ? raw.transporters.slice(0, 6).filter(validPoint).map((robot, index) => {
        const carryA = resource(robot.carryA), carryB = resource(robot.carryB), carrying = carryA + carryB;
        const enabled = robot.enabled !== false && robot.mode !== 'disabled';
        return {
            id: boundedInteger(robot.id, index + 1, 1e6), x: robot.x, y: robot.y, carryA, carryB,
            capacity: Math.max(carrying, boundedInteger(robot.capacity, 30, 10000)),
            range: boundedInteger(robot.range, 620, 6000),
            speed: Number.isFinite(robot.speed) ? Math.max(25, Math.min(300, robot.speed)) : 88,
            enabled, mode: enabled ? (carrying ? 'returning' : 'idle') : 'disabled',
            statusReason: enabled ? (carrying ? 'Retour au dépôt avec la cargaison sauvegardée.' : '') : 'Robot désactivé.',
            targetStationId: 0, path: [], pathTarget: null, stops: [], blockedStations: []
        };
    }) : [];

    const uniquifyIds = items => {
        let next = Math.max(0, ...items.map(item => item.id)) + 1;
        const seen = new Set();
        for (const item of items) {
            if (item.id < 1 || seen.has(item.id)) { while (seen.has(next)) next++; item.id = next++; }
            seen.add(item.id);
        }
        return Math.max(next, ...items.map(item => item.id + 1), 1);
    };
    const stationNextId = uniquifyIds(base.stations), collectorNextId = uniquifyIds(base.collectors), transporterNextId = uniquifyIds(base.transporters);
    base.nextStationId = Math.max(stationNextId, boundedInteger(raw.nextStationId, stationNextId, 1e6));
    base.nextCollectorId = Math.max(collectorNextId, boundedInteger(raw.nextCollectorId, collectorNextId, 1e6));
    base.nextTransporterId = Math.max(transporterNextId, boundedInteger(raw.nextTransporterId, transporterNextId, 1e6));
    return base;
}

function clearPath(agent) { agent.path = []; agent.pathTarget = null; }
function setMode(agent, mode, reason = '') {
    agent.mode = mode; agent.statusReason = reason; agent.stateTimer = 0; agent.nextMode = null; agent.nextReason = '';
}
function setTimedMode(agent, mode, reason, nextMode, nextReason = '') {
    agent.mode = mode; agent.statusReason = reason; agent.stateTimer = .36; agent.nextMode = nextMode; agent.nextReason = nextReason;
}
function advanceTimedMode(agent, dt) {
    if (!(agent.stateTimer > 0)) return false;
    agent.stateTimer -= dt;
    if (agent.stateTimer <= 0) setMode(agent, agent.nextMode || 'idle', agent.nextReason);
    return true;
}
function recordFailure(list, id) {
    const existing = list.find(entry => entry.id === id);
    if (existing) existing.remaining = 2.5;
    else list.push({ id, remaining: 2.5 });
    if (list.length > 30) list.splice(0, list.length - 30);
}
function tickCooldowns(list, dt) {
    if (!Array.isArray(list)) return;
    for (const entry of list) entry.remaining -= dt;
    for (let i = list.length - 1; i >= 0; i--) if (list[i].remaining <= 0) list.splice(i, 1);
}
function isCoolingDown(list, id) { return list.some(entry => entry.id === id && entry.remaining > 0); }
function findRoom(world, station) { return world.rooms?.[station.roomId]; }
function hasPath(agent, target, ops) {
    if (distance(agent, target) < 24) return true;
    const path = ops.findPath(agent, target);
    return Array.isArray(path) && path.length > 0;
}
function pathTo(agent, target, ops) {
    agent.path = ops.findPath(agent, target) || [];
    agent.pathTarget = { x: target.x, y: target.y };
    return agent.path.length > 0 || distance(agent, target) < 24;
}
function moveAgent(agent, target, dt, ops) {
    const targetDistance = distance(agent, target);
    if (targetDistance < 24) { clearPath(agent); return true; }
    // Stations are solid fixtures in the path grid. A robot needs to approach
    // the blocked station cell directly from its neighboring free tile.
    if (targetDistance < 56) {
        const step = Math.min(agent.speed * dt, targetDistance - 20);
        const nx = agent.x + (target.x - agent.x) / targetDistance * step;
        const ny = agent.y + (target.y - agent.y) / targetDistance * step;
        if (step > 0 && ops.canMove(nx, ny, 7)) {
            agent.x = nx; agent.y = ny; clearPath(agent);
            return distance(agent, target) < 24;
        }
    }
    if (!agent.pathTarget || distance(agent.pathTarget, target) > 2 || !agent.path.length) {
        if (!pathTo(agent, target, ops)) return null;
    }
    const next = agent.path[0];
    if (!next) return distance(agent, target) < 24;
    const dx = next.x - agent.x, dy = next.y - agent.y, d = Math.hypot(dx, dy), step = agent.speed * dt;
    if (d < Math.max(step, 4)) {
        if (!ops.canMove(next.x, next.y, 7)) { clearPath(agent); return null; }
        agent.x = next.x; agent.y = next.y; agent.path.shift();
    } else {
        const nx = agent.x + dx / d * step, ny = agent.y + dy / d * step;
        if (!ops.canMove(nx, ny, 7)) { clearPath(agent); return null; }
        agent.x = nx; agent.y = ny;
    }
    return distance(agent, target) < 24;
}

function releaseCollectorTarget(robot, reservations) {
    if (robot.targetId && reservations.get(robot.targetId) === robot.id) reservations.delete(robot.targetId);
    robot.targetId = 0;
    clearPath(robot);
}
function collectorCommitments(station, collectors, exceptId) {
    return collectors.reduce((sum, robot) => sum + (robot.id !== exceptId && robot.stationId === station.id ? cargoTotal(robot) : 0), 0);
}
function transferCollectorCargo(robot, station, collectors) {
    const otherCargo = collectorCommitments(station, collectors, robot.id);
    const free = Math.max(0, station.capacity - stockTotal(station) - otherCargo);
    const amount = Math.min(free, cargoTotal(robot));
    if (!amount) return 0;
    const fromA = Math.min(robot.carryA, amount), fromB = Math.min(robot.carryB, amount - fromA);
    // Both sides update in this synchronous operation, so a transfer cannot duplicate stock.
    robot.carryA -= fromA; robot.carryB -= fromB;
    station.stockA += fromA; station.stockB += fromB;
    return fromA + fromB;
}

function tickCollectors(world, dt, ops) {
    const automation = world.automation, reservations = new Map();
    for (const robot of automation.collectors) {
        robot.enabled = robot.enabled !== false;
        if (!Array.isArray(robot.blockedTargets)) robot.blockedTargets = [];
        tickCooldowns(robot.blockedTargets, dt);
        const corpse = world.corpses.find(item => !item.inSpace&&item.id === robot.targetId && item.amount > 0);
        if (robot.enabled && corpse && !reservations.has(corpse.id)) reservations.set(corpse.id, robot.id);
        else if (robot.targetId) { robot.targetId = 0; clearPath(robot); }
    }

    for (const robot of automation.collectors) {
        const station = automation.stations.find(item => item.id === robot.stationId);
        if (robot.enabled === false) { releaseCollectorTarget(robot, reservations); setMode(robot, 'disabled', 'Robot désactivé.'); continue; }
        if (!ops.powered) { releaseCollectorTarget(robot, reservations); setMode(robot, 'blocked', 'Terminal logistique hors tension.'); continue; }
        if (!station) { releaseCollectorTarget(robot, reservations); setMode(robot, 'blocked', 'Station associée introuvable. La cargaison reste à bord.'); continue; }
        if (!station.online) { releaseCollectorTarget(robot, reservations); setMode(robot, 'blocked', 'Station en pause.'); continue; }
        if (!findRoom(world, station)?.unlocked) { releaseCollectorTarget(robot, reservations); setMode(robot, 'blocked', 'La salle de la station est verrouillée.'); continue; }
        if (advanceTimedMode(robot, dt)) continue;

        const cargo = cargoTotal(robot), otherCargo = collectorCommitments(station, automation.collectors, robot.id);
        if (cargo > 0 && robot.mode === 'blocked' && ['Terminal logistique hors tension.', 'Station en pause.', 'La salle de la station est verrouillée.'].includes(robot.statusReason)) {
            setMode(robot, 'returning', 'Reprise du retour à la station avec la cargaison.');
            clearPath(robot);
        }
        let pickupSpace = Math.max(0, station.capacity - stockTotal(station) - otherCargo - cargo);
        if (cargo >= robot.capacity || robot.mode === 'returning' || robot.mode === 'waiting-storage' || pickupSpace <= 0) {
            releaseCollectorTarget(robot, reservations);
            if (distance(robot, station) >= 24) {
                setMode(robot, 'returning', 'Retour à la station pour déposer la cargaison.');
                if (moveAgent(robot, station, dt, ops) === null) setMode(robot, 'blocked', 'Chemin vers la station bloqué; nouvelle tentative en cours.');
            } else {
                const deposited = transferCollectorCargo(robot, station, automation.collectors);
                if (cargoTotal(robot) > 0 && deposited) setTimedMode(robot, 'unloading', 'Ressources déposées dans la station.', 'waiting-storage', 'Station pleine; cargaison conservée en attente de place.');
                else if (cargoTotal(robot) > 0) setMode(robot, 'waiting-storage', 'Station pleine; cargaison conservée en attente de place.');
                else if (deposited) setTimedMode(robot, 'unloading', 'Ressources déposées dans la station.', 'searching', '');
                else if (station.capacity <= stockTotal(station) + collectorCommitments(station, automation.collectors, robot.id)) setMode(robot, 'waiting-storage', 'Station pleine; en attente de place.');
                else setMode(robot, 'searching', '');
                clearPath(robot);
            }
            continue;
        }

        let target = world.corpses.find(item => !item.inSpace&&item.id === robot.targetId && item.amount > 0 && reservations.get(item.id) === robot.id);
        if (!target) {
            if (robot.targetId) releaseCollectorTarget(robot, reservations);
            const range = Math.min(station.range, robot.range);
            const inZone = world.corpses.filter(item => !item.inSpace&&item.amount > 0 && distance(station, item) <= range);
            const candidates = inZone.filter(item => !reservations.has(item.id) && !isCoolingDown(robot.blockedTargets, item.id));
            candidates.sort((left, right) => distance(robot, left) - distance(robot, right));
            for (const corpse of candidates) {
                if (hasPath(robot, corpse, ops)) { target = corpse; break; }
                recordFailure(robot.blockedTargets, corpse.id);
            }
            if (target) {
                robot.targetId = target.id; reservations.set(target.id, robot.id); clearPath(robot);
            } else {
                if (cargoTotal(robot) > 0) {
                    setMode(robot, 'returning', 'Aucune autre ressource accessible; retour à la station.');
                    if (moveAgent(robot, station, dt, ops) === null) setMode(robot, 'blocked', 'Chemin vers la station bloqué; nouvelle tentative en cours.');
                } else if (distance(robot, station) >= 24) {
                    setMode(robot, 'returning', 'Retour à la station en attente.');
                    if (moveAgent(robot, station, dt, ops) === null) setMode(robot, 'blocked', 'Chemin vers la station bloqué; nouvelle tentative en cours.');
                } else if (inZone.length) setMode(robot, 'blocked', 'Aucun déchet accessible dans la zone; nouvelle tentative en cours.');
                else setMode(robot, 'idle', 'Aucune ressource dans la zone de collecte.');
                continue;
            }
        }

        // Recalculate the shared station capacity before every pickup.
        pickupSpace = Math.max(0, station.capacity - stockTotal(station) - collectorCommitments(station, automation.collectors, robot.id) - cargoTotal(robot));
        if (!pickupSpace) {
            releaseCollectorTarget(robot, reservations);
            if (distance(robot, station) < 24) setMode(robot, 'waiting-storage', 'Station pleine; en attente de place.');
            else { setMode(robot, 'returning', 'Retour à la station.'); if (moveAgent(robot, station, dt, ops) === null) setMode(robot, 'blocked', 'Chemin vers la station bloqué; nouvelle tentative en cours.'); }
            continue;
        }
        if (distance(robot, target) <= 24) {
            setMode(robot, 'collecting', 'Ressource récupérée; vérification de la zone.');
            const amount = Math.min(target.amount, robot.capacity - cargoTotal(robot), pickupSpace);
            if (amount > 0) {
                if (target.type === 'a') robot.carryA += amount; else robot.carryB += amount;
                target.amount -= amount;
                if (target.amount <= 0) world.corpses = world.corpses.filter(item => item.id !== target.id);
            }
            releaseCollectorTarget(robot, reservations);
            const newCargo = cargoTotal(robot);
            const stationSpace = station.capacity - stockTotal(station) - collectorCommitments(station, automation.collectors, robot.id);
            if (newCargo >= robot.capacity || newCargo >= stationSpace) setTimedMode(robot, 'collecting', 'Ressource récupérée; retour à la station.', 'returning', 'Capacité atteinte; retour à la station.');
            else setTimedMode(robot, 'collecting', 'Ressource récupérée; recherche d’une autre ressource.', 'searching', '');
        } else {
            setMode(robot, 'moving-resource', target.type === 'a' ? 'En route vers une ressource Alpha.' : 'En route vers une ressource Bêta.');
            if (moveAgent(robot, target, dt, ops) === null) {
                recordFailure(robot.blockedTargets, target.id);
                releaseCollectorTarget(robot, reservations);
                setMode(robot, 'blocked', 'Ressource inaccessible; une nouvelle destination sera cherchée.');
            }
        }
    }
}

function releaseTransporterTarget(robot, reservations) {
    if (robot.targetStationId && reservations.get(robot.targetStationId) === robot.id) reservations.delete(robot.targetStationId);
    robot.targetStationId = 0;
    clearPath(robot);
}
function transferStationCargo(station, carrier) {
    const free = Math.max(0, carrier.capacity - cargoTotal(carrier));
    const fromA = Math.min(station.stockA, free), fromB = Math.min(station.stockB, Math.max(0, free - fromA));
    station.stockA -= fromA; station.stockB -= fromB;
    carrier.carryA += fromA; carrier.carryB += fromB;
    return fromA + fromB;
}
function unloadCarrier(world, carrier) {
    const amount = cargoTotal(carrier);
    world.stock.a += carrier.carryA; world.stock.b += carrier.carryB;
    carrier.carryA = 0; carrier.carryB = 0;
    return amount;
}

function tickTransporters(world, dt, ops) {
    const automation = world.automation, reservations = new Map();
    for (const carrier of automation.transporters) {
        carrier.enabled = carrier.enabled !== false;
        if (!Array.isArray(carrier.blockedStations)) carrier.blockedStations = [];
        tickCooldowns(carrier.blockedStations, dt);
        const station = automation.stations.find(item => item.id === carrier.targetStationId);
        if (carrier.enabled && station && stockTotal(station) > 0 && !reservations.has(station.id)) reservations.set(station.id, carrier.id);
        else if (carrier.targetStationId) { carrier.targetStationId = 0; clearPath(carrier); }
    }

    for (const carrier of automation.transporters) {
        if (carrier.enabled === false) { releaseTransporterTarget(carrier, reservations); setMode(carrier, 'disabled', 'Robot désactivé.'); continue; }
        if (!ops.powered) { releaseTransporterTarget(carrier, reservations); setMode(carrier, 'blocked', 'Terminal logistique hors tension.'); continue; }

        const stations = automation.stations.filter(station => station.online && findRoom(world, station)?.unlocked);
        if (!stations.length) {
            releaseTransporterTarget(carrier, reservations);
            if (cargoTotal(carrier)) setMode(carrier, 'returning', 'Aucune station en service; retour au dépôt.');
            else setMode(carrier, 'idle', 'Aucune station de collecte en service.');
            if (distance(carrier, world.storage) >= 24 && moveAgent(carrier, world.storage, dt, ops) === null) setMode(carrier, 'blocked', 'Chemin vers le dépôt bloqué; nouvelle tentative en cours.');
            else if (cargoTotal(carrier)) { const unloaded = unloadCarrier(world, carrier); setMode(carrier, 'unloading', unloaded ? 'Cargaison déposée au dépôt central.' : 'Dépôt central atteint.'); }
            continue;
        }
        if (advanceTimedMode(carrier, dt)) continue;

        if (carrier.mode === 'returning' || cargoTotal(carrier) >= carrier.capacity || (carrier.mode === 'blocked' && carrier.statusReason === 'Terminal logistique hors tension.' && cargoTotal(carrier) > 0) || (carrier.mode === 'blocked' && carrier.statusReason.startsWith('Chemin vers le dépôt bloqué') && cargoTotal(carrier) > 0)) {
            releaseTransporterTarget(carrier, reservations);
            setMode(carrier, 'returning', 'Retour au dépôt central.');
            if (distance(carrier, world.storage) >= 24) {
                if (moveAgent(carrier, world.storage, dt, ops) === null) setMode(carrier, 'blocked', 'Chemin vers le dépôt bloqué; nouvelle tentative en cours.');
            } else {
                const unloaded = unloadCarrier(world, carrier);
                carrier.stops = [];
                carrier.blockedStations = [];
                clearPath(carrier);
                setTimedMode(carrier, 'unloading', unloaded ? 'Ressources déposées au dépôt central.' : 'Dépôt central atteint.', 'idle', 'En attente de ressources dans les stations.');
            }
            continue;
        }

        const maxStops = 2 + automation.upgrades.transporter;
        let station = automation.stations.find(item => item.id === carrier.targetStationId);
        const isEligible = candidate => candidate && candidate.online && findRoom(world, candidate)?.unlocked &&
            stockTotal(candidate) > 0 && distance(world.storage, candidate) <= carrier.range &&
            !carrier.stops.includes(candidate.id) && !isCoolingDown(carrier.blockedStations, candidate.id);
        if (!isEligible(station) || reservations.get(station?.id) !== carrier.id) {
            if (carrier.targetStationId) releaseTransporterTarget(carrier, reservations);
            station = null;
            const candidates = stations.filter(candidate => isEligible(candidate) && !reservations.has(candidate.id));
            candidates.sort((left, right) => distance(carrier, left) - distance(carrier, right));
            for (const candidate of candidates) {
                if (hasPath(carrier, candidate, ops)) { station = candidate; break; }
                recordFailure(carrier.blockedStations, candidate.id);
            }
            if (station) {
                carrier.targetStationId = station.id; reservations.set(station.id, carrier.id); clearPath(carrier);
            }
        }

        if (!station) {
            releaseTransporterTarget(carrier, reservations);
            if (cargoTotal(carrier) > 0) {
                setMode(carrier, 'returning', 'Tournée terminée; retour au dépôt avec les ressources.');
                if (moveAgent(carrier, world.storage, dt, ops) === null) setMode(carrier, 'blocked', 'Chemin vers le dépôt bloqué; cargaison conservée.');
            } else if (distance(carrier, world.storage) >= 24) {
                setMode(carrier, 'returning', 'Retour au dépôt en attente de ressources.');
                if (moveAgent(carrier, world.storage, dt, ops) === null) setMode(carrier, 'blocked', 'Chemin vers le dépôt bloqué; nouvelle tentative en cours.');
            } else {
                const available = stations.some(candidate => stockTotal(candidate) > 0 && distance(world.storage, candidate) <= carrier.range && !carrier.stops.includes(candidate.id));
                setMode(carrier, available ? 'blocked' : 'idle', available ? 'Aucune station accessible; nouvelle tentative en cours.' : 'En attente de ressources dans les stations.');
            }
            continue;
        }

        if (distance(carrier, station) <= 24) {
            const amount = transferStationCargo(station, carrier);
            carrier.stops.push(station.id);
            releaseTransporterTarget(carrier, reservations);
            if (cargoTotal(carrier) >= carrier.capacity || carrier.stops.length >= maxStops) setTimedMode(carrier, 'loading', 'Ressources chargées; tournée terminée.', 'returning', 'Tournée terminée; retour au dépôt.');
            else setTimedMode(carrier, 'loading', amount ? 'Ressources chargées; recherche d’une autre station.' : 'Aucun stock restant dans cette station.', 'searching-next', amount ? 'Recherche d’une autre station à desservir.' : 'Aucun stock restant dans cette station.');
        } else {
            setMode(carrier, 'moving-station', 'En route vers une station.');
            if (moveAgent(carrier, station, dt, ops) === null) {
                recordFailure(carrier.blockedStations, station.id);
                releaseTransporterTarget(carrier, reservations);
                setMode(carrier, 'blocked', 'Station inaccessible; recherche d’une autre destination.');
            }
        }
    }
}

export function tickAutomation(world, dt, ops) {
    if (!world?.automation || !ops?.findPath || !ops?.canMove) return;
    tickCollectors(world, dt, ops);
    tickTransporters(world, dt, ops);
}
