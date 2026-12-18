import { ENTITY_LABELS, REGIONS, REGION_DETECTION_RANGE, REGION_SCHEMA_VERSION, advanceRegion, applyRegionRecord, createRegionStates, generateRegions, legacyYield, packRegionEntities, regionById } from './space-regions.js';
import { CREATURES } from './creatures.js';
import { sanitizeMaterials } from './materials.js';
import { DISCOVERY_IDS } from './salvage.js';
import { SHIP_BLUEPRINTS } from './ship-blueprints.js';
import { pointInPolygon } from './ship-geometry.js';

export const SPACE_SCHEMA_VERSION = 6;
export const SPACE_CHUNK_SIZE = 2048;
export const SPACE_MAX_COORDINATE = 50_000_000;
export const SPACE_ZOOM_LIMITS = { min: 0.00025, max: 3.1 };
export const SPACE_FOG_TILE_SIZE = 40;

const SPACE_FOG_MAX_ROWS = 100_000;
const SPACE_FOG_MAX_RADIUS = 100_000;

const SHIP_MODELS = {
    starter: {
        name: 'Le Pionnier', className: 'Module de récupération léger', type: 'player-ship',
        interiorBlueprint: 'starter', entry: { x: -1, y: 0 },
        width: 720, height: 390, color: '#85c6ca', hull: [[-1,0],[-.78,-.34],[-.42,-.55],[.03,-.48],[.54,-.35],[1,0],[.54,.35],[.03,.48],[-.42,.55],[-.78,.34]],
        damage: [[-.65,-.27,-.54,-.21],[.42,.31,.52,.35]], engineCount: 1,
        rooms: ['Cabine de survie','Nacelle technique','Sas de sortie'], modules: ['Micro-réacteur','Recycleur de survie','Console de pilotage','Propulseur unique']
    },
    refuge: {
        name: 'Le Refuge', className: 'Frégate de récupération', type: 'player-ship',
        interiorBlueprint: 'refuge', entry: { x: 0, y: .86 },
        width: 1420, height: 690, color: '#77dfe8', hull: [[-1,0],[-.78,-.34],[-.39,-.48],[-.25,-.91],[.1,-.82],[.56,-.54],[.91,-.29],[1,0],[.91,.29],[.56,.54],[.1,.82],[-.25,.91],[-.39,.48],[-.78,.34]],
        damage: [[-.72,-.3,-.60,-.22],[-.2,.72,-.07,.75],[.68,.36,.77,.34]], engineCount: 3,
        rooms: ['Pont de récupération','Noyau énergétique','Cockpit','Hangar robotique'], modules: ['Réacteur','Support vital','Cockpit','Propulseurs','Terminal robotique']
    },
    cinder: {
        name: 'Le Cinder', className: 'Éclaireur de classe Cinder', type: 'player-ship', width: 1260, height: 630, color: '#ffb184',
        interiorBlueprint: 'cinder', entry: { x: -.91, y: 0 },
        hull: [[-1,0],[-.77,-.38],[-.42,-.57],[-.25,-.9],[.08,-.77],[.49,-.55],[.91,-.28],[1,0],[.91,.28],[.49,.55],[.08,.77],[-.25,.9],[-.42,.57],[-.77,.38]],
        damage: [[-.68,-.32,-.57,-.29],[-.18,.71,-.08,.74],[.69,.34,.81,.32]], engineCount: 3,
        rooms: ['Pont de récupération','Noyau de propulsion','Cockpit','Hangar à robots'], modules: ['Réacteur à fusion','Système de survie','Navigation','Propulseurs à impulsion','Terminal de soute']
    },
    civilian: {
        name: 'Épave civile Orphée', className: 'Navette civile', type: 'wreck', width: 770, height: 360, color: '#b0b9bb',
        interiorBlueprint: 'orphee-interior', entry: { x: -.99, y: 0 }, visitable: true,
        hull: [[-1,0],[-.72,-.34],[-.3,-.42],[-.2,-.74],[.34,-.7],[.76,-.4],[.97,-.18],[.88,0],[.98,.2],[.55,.53],[.08,.59],[-.26,.72],[-.48,.4],[-.83,.31]],
        damage: [[-.58,-.31,-.44,-.34],[.25,.53,.35,.58],[.82,-.24,.92,-.18]], engineCount: 1,
        rooms: ['Cabine','Soute'], modules: ['Console de vol','Réservoir']
    },
    medium: {
        name: 'Épave de patrouilleur', className: 'Patrouilleur orbital', type: 'wreck', width: 1140, height: 540, color: '#83c9dc',
        interiorBlueprint: 'patrol-interior', entry: { x: .81, y: 0 }, visitable: true,
        hull: [[-1,0],[-.7,-.3],[-.5,-.72],[-.06,-.62],[.13,-.34],[.83,-.42],[1,-.2],[.86,0],[1,.18],[.63,.32],[.16,.3],[-.08,.7],[-.53,.68],[-.73,.32]],
        damage: [[-.73,-.27,-.58,-.24],[-.13,.63,.02,.66],[.72,-.36,.83,-.38]], engineCount: 2,
        rooms: ['Pont tactique','Réacteur','Quartiers'], modules: ['Radar','Canon orbital','Réacteur']
    },
    cargo: {
        name: 'Cargo abandonné Atlas', className: 'Cargo lourd', type: 'wreck', width: 1660, height: 760, color: '#d2a86f',
        interiorBlueprint: 'cargo-interior', entry: { x: -.96, y: 0 }, visitable: true,
        hull: [[-1,-.12],[-.76,-.42],[-.3,-.49],[-.24,-.8],[.53,-.68],[.67,-.46],[.95,-.34],[1,-.1],[.88,.2],[.56,.27],[.48,.68],[-.35,.77],[-.46,.48],[-.86,.39]],
        damage: [[-.7,-.37,-.6,-.4],[.44,.62,.59,.69],[.82,.21,.94,.2]], engineCount: 1,
        rooms: ['Pont','Soute Alpha','Soute Bêta','Machinerie'], modules: ['Grue','Réacteur lourd','Stockage']
    },
    science: {
        name: 'Vaisseau scientifique Kepler', className: 'Vaisseau de recherche', type: 'wreck', width: 1280, height: 650, color: '#91dbbd',
        interiorBlueprint: 'kepler-interior', entry: { x: -.99, y: 0 }, visitable: true,
        hull: [[-1,0],[-.74,-.27],[-.51,-.43],[-.27,-.4],[-.13,-.76],[.09,-.91],[.28,-.68],[.24,-.34],[.69,-.4],[.94,-.17],[.85,.04],[1,.25],[.52,.35],[.34,.7],[.08,.83],[-.09,.57],[-.37,.76],[-.58,.43],[-.85,.32]],
        damage: [[-.67,-.21,-.54,-.2],[.05,.77,.18,.83],[.74,-.34,.83,-.3]], engineCount: 2,
        rooms: ['Laboratoire','Observatoire','Quartiers'], modules: ['Scanner','Laboratoire','Analyseur']
    },
    military: {
        name: 'Épave militaire Aegis', className: 'Frégate de défense', type: 'wreck', width: 1430, height: 700, color: '#e58d73',
        interiorBlueprint: null, entry: { x: -.9, y: 0 },
        hull: [[-1,0],[-.72,-.2],[-.58,-.61],[-.3,-.43],[-.13,-.85],[.1,-.54],[.64,-.45],[.91,-.25],[1,-.08],[.83,.02],[.98,.2],[.55,.42],[.06,.45],[-.14,.86],[-.38,.51],[-.66,.58],[-.75,.24]],
        damage: [[-.69,-.55,-.57,-.52],[-.28,.45,-.18,.51],[.78,.32,.9,.26]], engineCount: 3,
        rooms: ['Pont de commandement','Arsenal','Réacteur','Hangar'], modules: ['Tourelles lourdes','Bouclier','Réacteur']
    },
    station: {
        name: 'Station relais Nadir', className: 'Station orbitale abandonnée', type: 'structure', width: 1000, height: 950, color: '#ae9ce4',
        hull: [[-.27,-1],[.27,-.98],[.3,-.38],[.83,-.77],[1,-.48],[.43,-.12],[.96,.32],[.72,.58],[.28,.3],[.24,1],[-.23,.98],[-.29,.35],[-.77,.69],[-.98,.43],[-.4,.05],[-.94,-.37],[-.75,-.67],[-.28,-.3]],
        damage: [[-.8,-.62,-.73,-.55],[.73,.49,.84,.54]], engineCount: 0,
        rooms: ['Docks','Quartiers','Centre de contrôle'], modules: ['Relais','Docks','Générateur']
    }
};

// A ship has one shape: the outline of its deck. Seen from space the hull keeps its length and takes that very
// outline and its proportions; `actorHeight` keeps the size of people and creatures around it as it was.
for (const model of Object.values(SHIP_MODELS)) {
    const outline = SHIP_BLUEPRINTS[model.interiorBlueprint]?.hullPolygon; if (!outline) continue;
    const xs = outline.map(point => point[0]), ys = outline.map(point => point[1]), left = Math.min(...xs), top = Math.min(...ys), spanX = Math.max(...xs) - left, spanY = Math.max(...ys) - top;
    model.hull = outline.map(([x, y]) => [(x - left) / spanX * 2 - 1, (y - top) / spanY * 2 - 1]);
    model.actorHeight = model.height; model.height = model.width * spanY / spanX;
    // The old scars slide towards the spine until they sit on the plates.
    model.damage = model.damage.map(([x1, y1, x2, y2]) => { let k = 1; while (k > .1 && !(pointInPolygon(x1, y1 * k * 1.2, model.hull) && pointInPolygon(x2, y2 * k * 1.2, model.hull))) k -= .05; return [x1, y1 * k, x2, y2 * k]; });
}

const SHIP_LAYOUTS = [
    { id: 'primary', model: 'starter', x: 0, y: 0, rotation: 0, size: 1, discovered: true, identified: true, primary: true },
    { id: 'wreck-civilian-01', model: 'civilian', x: 1620, y: 710, rotation: -.22, size: .77, discovered: false, identified: false },
    { id: 'wreck-medium-01', model: 'medium', x: 4850, y: -1050, rotation: .44, size: 1, discovered: false, identified: false },
    { id: 'wreck-cargo-01', model: 'cargo', x: -5450, y: 3720, rotation: -.17, size: .91, discovered: false, identified: false },
    { id: 'wreck-science-01', model: 'science', x: 8120, y: 2760, rotation: .62, size: .94, discovered: false, identified: false },
    { id: 'wreck-military-01', model: 'military', x: -9200, y: -5840, rotation: -.39, size: 1.03, discovered: false, identified: false },
    { id: 'station-nadir-01', model: 'station', x: 11500, y: -3100, rotation: .21, size: 1, discovered: false, identified: false }
];

const SCAN_SECTORS = [
    { id: 'relay-sector', name: 'Secteur du relais', title: 'Signal de détresse capté', result: 'Le balayage révèle le patrouilleur et l’antenne relais.', x: 4850, y: -1050, radius: 2300 },
    { id: 'cargo-sector', name: 'Couloir des cargos', title: 'Champ de récupération détecté', result: 'Le couloir révèle le cargo Atlas et son champ de débris.', x: -5450, y: 3720, radius: 2900 },
    { id: 'science-sector', name: 'Frontière Kepler', title: 'Archive scientifique repérée', result: 'Le laboratoire Kepler contient un noyau de données récupérable.', x: 8120, y: 2760, radius: 2600 },
    { id: 'military-sector', name: 'Périmètre militaire', title: 'Zone militaire instable', result: 'Une épave militaire et des débris dangereux sont cartographiés. La contamination réduit l’autonomie de la combinaison.', x: -9200, y: -5840, radius: 3500, hazardRadius: 1350 },
    { id: 'nadir-sector', name: 'Relais Nadir', title: 'Structure ancienne identifiée', result: 'Le relais Nadir devient un lieu d’intérêt visible sur la carte.', x: 11500, y: -3100, radius: 3400 }
];

const DEBRIS_CLUSTERS = [
    { id: 'debris-home', x: -700, y: 1350, count: 48, radius: 1450 },
    { id: 'debris-relay', x: 4150, y: -400, count: 42, radius: 1550 },
    { id: 'debris-cargo', x: -4940, y: 4210, count: 50, radius: 2100 },
    { id: 'debris-kepler', x: 7400, y: 2380, count: 44, radius: 1800 },
    { id: 'debris-military', x: -8650, y: -5200, count: 46, radius: 2300 },
    { id: 'debris-nadir', x: 10800, y: -2700, count: 38, radius: 2000 }
];
const DEBRIS_TYPES = ['hull-fragment','metal-panel','engine-fragment','tank','cargo-pod','supply-crate','equipment','asteroid','large-asteroid'];

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const safeNumber = (value, fallback, limit = SPACE_MAX_COORDINATE) => Number.isFinite(value) ? clamp(value, -limit, limit) : fallback;
const wrapAngle = angle => ((angle + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
const clone = value => JSON.parse(JSON.stringify(value));

export function localToGlobal(ship, local, tileSize = 40) {
    const c = Math.cos(ship.rotation || 0), s = Math.sin(ship.rotation || 0);
    const x = local.x * tileSize, y = local.y * tileSize;
    return { x: ship.x + x * c - y * s, y: ship.y + x * s + y * c };
}

export function globalToLocal(ship, global, tileSize = 40) {
    const c = Math.cos(ship.rotation || 0), s = Math.sin(ship.rotation || 0);
    const x = global.x - ship.x, y = global.y - ship.y;
    return { x: (x * c + y * s) / tileSize, y: (-x * s + y * c) / tileSize };
}

export function worldToScreen(point, camera, width, height) {
    return { x: width / 2 + (point.x - camera.x) * camera.zoom, y: height / 2 + (point.y - camera.y) * camera.zoom };
}

export function screenToWorld(point, camera, width, height) {
    return { x: camera.x + (point.x - width / 2) / camera.zoom, y: camera.y + (point.y - height / 2) / camera.zoom };
}

function seededRandom(seed) {
    let state = seed >>> 0;
    return () => { state = (state * 1664525 + 1013904223) >>> 0; return state / 4294967296; };
}

function hashSeed(text) {
    let seed = 2166136261;
    for (const char of text) { seed ^= char.charCodeAt(0); seed = Math.imul(seed, 16777619); }
    return seed >>> 0;
}

function interiorSnapshot(model, id) {
    return {
        shipId: id, blueprintModel: model, rooms: SHIP_MODELS[model].rooms.map((name, index) => ({ id: `${id}-room-${index + 1}`, name, unlocked: index === 0, discovered: index === 0, secured: index === 0 })),
        doors: SHIP_MODELS[model].rooms.slice(1).map((_, index) => ({ id: `${id}-door-${index + 1}`, roomIndex: index + 1, locked: true, hp: 100 })),
        installations: SHIP_MODELS[model].modules.map((name, index) => ({ id: `${id}-module-${index + 1}`, name, kind: name, repaired: false, online: false, hp: 0 })),
        walls: [], resources: { alpha: 0, beta: 0 }, enemies: [], repairs: [], exploration: { seen: [] }, reconstruction: { progress: 0 }
    };
}

function defaultFlightState(definition, model) {
    const capacity = Math.round(clamp((model?.width || 700) * definition.size * .2, 110, 520));
    const primary = !!definition.primary;
    return { engines: primary ? 'off' : 'damaged', startupRemaining: 0, capacity, fuel: primary && definition.model !== 'starter' ? Math.min(160, capacity) : 0, velocity: { x: 0, y: 0 } };
}

function wreckSalvage(definition) {
    const model = SHIP_MODELS[definition.model];
    if (model?.type !== 'wreck') return { alpha: 0, beta: 0, fuel: 0 };
    const seed = hashSeed(`${definition.id}:${definition.model}`);
    return { alpha: 0, beta: 0, fuel: 24 + (seed >>> 9) % 57, researchCores: definition.model === 'science' ? 1 : 0 };
}

function shipEntity(definition) {
    const model = SHIP_MODELS[definition.model];
    const primary = !!definition.primary;
    const visitable = !!model.interiorBlueprint && model.visitable !== false;
    return {
        id: `ship-${definition.id}`, type: model.type, model: definition.model, name: model.name, className: model.className,
        x: definition.x, y: definition.y, rotation: definition.rotation, size: definition.size,
        width: model.width * definition.size, height: model.height * definition.size,
        discovered: definition.discovered, identified: definition.identified, primary,
        state: primary ? { shipId: 'current-save', interior: 'current-save', visitable: true, airlock: { functional: true, powered: true, hp: 100 }, flight: defaultFlightState(definition, model), deposit: { alpha: 0, beta: 0 }, salvage: { alpha: 0, beta: 0, fuel: 0 }, interiorWorld: null } : { ...interiorSnapshot(definition.model, definition.id), visitable, airlock: { functional: visitable, powered: true, hp: visitable ? 100 : 0 }, flight: defaultFlightState(definition, model), deposit: { alpha: 0, beta: 0 }, salvage: wreckSalvage(definition), interiorWorld: null },
        condition: primary ? 'Vaisseau principal · reconstruction en cours' : visitable ? 'Sas accessible · intérieur indépendant' : 'Sas condamné · exploration indisponible'
    };
}

function makeSpatialObjects() {
    const entities = SHIP_LAYOUTS.map(shipEntity);
    entities.push({ id: 'structure-relay-antenna', type: 'structure', model: 'antenna', name: 'Antenne relais brisée', x: 3810, y: -2280, rotation: -.31, size: 1, width: 340, height: 250, discovered: false, identified: false, state: { condition: 'inactive', inventory: { alpha: 0, beta: 0 }, interior: { rooms: [], doors: [], installations: [], walls: [], enemies: [], repairs: [], exploration: { seen: [] } } } });
    const choose = seededRandom(771_903);
    for (const cluster of DEBRIS_CLUSTERS) for (let index = 0; index < cluster.count; index++) {
        const angle = choose() * Math.PI * 2, radius = Math.sqrt(choose()) * cluster.radius;
        const type = DEBRIS_TYPES[Math.floor(choose() * DEBRIS_TYPES.length)];
        const large = type === 'large-asteroid', asteroid = large || type === 'asteroid';
        const size = large ? 2 + choose() * 2.8 : asteroid ? .7 + choose() * 1.3 : .42 + choose() * 1.2;
        const id = `${cluster.id}-${String(index + 1).padStart(3,'0')}`;
        entities.push({
            id, type: asteroid ? 'asteroid' : 'debris', model: type, name: ENTITY_LABELS[type] || type,
            x: cluster.x + Math.cos(angle) * radius, y: cluster.y + Math.sin(angle) * radius,
            rotation: choose() * Math.PI * 2, size, width: size * (large ? 100 : asteroid ? 58 : 44), height: size * (large ? 74 : asteroid ? 46 : 27),
            discovered: false, identified: false,
            state: { condition: asteroid ? 'inert' : 'adrift', resources: { alpha: choose() < .11 ? 1 + Math.floor(choose() * 8) : 0, beta: choose() < .06 ? 1 + Math.floor(choose() * 5) : 0, fuel: type === 'tank' || type === 'cargo-pod' ? 12 + Math.floor(choose() * 44) : 0 } }
        });
    }
    // V9: the older clusters become workable too, without touching the random sequence above.
    for (const entity of entities) if (entity.type === 'asteroid' || (entity.type === 'debris' && !Object.values(entity.state.resources).some(Boolean))) entity.state.materials = legacyYield(entity);
    return entities;
}

// Regions never spawn on top of a known ship, station or airlock.
const regionClearance = () => SHIP_LAYOUTS.map(layout => ({ x: layout.x, y: layout.y, radius: Math.round(SHIP_MODELS[layout.model].width * layout.size * .5 + 240) }));

export function createSpatialWorld() {
    const fogGrid = createSpaceFogGrid();
    const entities = makeSpatialObjects(), generated = generateRegions(regionClearance());
    entities.push({ id: 'debris-home-cache', type: 'debris', model: 'supply-crate', name: 'Conteneur de ravitaillement', x: -455, y: 0, rotation: -.18, size: 1, width: 68, height: 46, discovered: true, identified: true, state: { condition: 'scellé', resources: { alpha: 6, beta: 3, fuel: 24, researchCores: 0 } } });
    entities.push(...generated.entities);
    const spatial = {
        schemaVersion: SPACE_SCHEMA_VERSION, primaryShipId: 'ship-primary', entities,
        regions: createRegionStates(), nests: generated.nests, bestiary: {}, discoveries: {}, visited: [], navTarget: null, driftClock: 0,
        discovery: { zones: [], fogGrid, identifiedEntityIds: entities.filter(entity => entity.identified).map(entity => entity.id), scanIndex: 0, exploredArea: 0, events: [], hazards: [] },
        camera: { x: 0, y: 0, zoom: .19, targetZoom: .19 },
        revision: 1
    };
    discoverArea(spatial, 0, 0, SPACE_FOG_TILE_SIZE * 13, { id: 'home-orbit', name: 'Périmètre du Pionnier', identify: true });
    return spatial;
}

function safeEntity(raw, defaults) {
    const source = raw && typeof raw === 'object' ? raw : defaults;
    const type = ['player-ship','wreck','structure','debris','asteroid','container','station'].includes(source.type) ? source.type : defaults.type;
    const size = safeNumber(source.size, defaults.size || 1, 100_000);
    const cloneableState = source.state && typeof source.state === 'object' && !Array.isArray(source.state) ? source.state : defaults.state;
    const state = {
        ...defaults, ...source,
        id: typeof source.id === 'string' && source.id.length <= 160 ? source.id : defaults.id,
        type, model: typeof source.model === 'string' ? source.model.slice(0,80) : defaults.model,
        name: typeof source.name === 'string' ? source.name.slice(0,120) : defaults.name,
        x: safeNumber(source.x, defaults.x), y: safeNumber(source.y, defaults.y),
        rotation: wrapAngle(safeNumber(source.rotation, defaults.rotation || 0, 1e9)),
        size: clamp(Math.abs(size), .01, 100_000),
        width: clamp(Math.abs(safeNumber(source.width, defaults.width || 100, 100_000)), 1, 100_000),
        height: clamp(Math.abs(safeNumber(source.height, defaults.height || 100, 100_000)), 1, 100_000),
        discovered: source.discovered === true || defaults.discovered === true,
        identified: source.identified === true || defaults.identified === true,
        primary: defaults.primary === true,
        state: {
            ...clone(defaults.state && typeof defaults.state === 'object' ? defaults.state : {}),
            ...clone(cloneableState),
            airlock: {
                ...(defaults.state?.airlock && typeof defaults.state.airlock === 'object' ? defaults.state.airlock : {}),
                ...(cloneableState.airlock && typeof cloneableState.airlock === 'object' ? cloneableState.airlock : {})
            }
        },
        condition: typeof source.condition === 'string' ? source.condition.slice(0,240) : defaults.condition
    };
    if (['player-ship','wreck'].includes(type)) {
        // Saves made before the hull followed the deck still carry the former proportions.
        const model = SHIP_MODELS[state.model]; if (model?.actorHeight) { state.width = model.width * state.size; state.height = model.height * state.size; }
        const flight = state.state.flight && typeof state.state.flight === 'object' ? state.state.flight : defaults.state?.flight || {};
        const capacity = clamp(Math.floor(safeNumber(flight.capacity, defaults.state?.flight?.capacity || 180, 999_999)), 0, 999_999);
        state.state.flight = {
            engines: ['off','checking','starting','operational','damaged'].includes(flight.engines) ? flight.engines : (defaults.primary ? 'off' : 'damaged'),
            startupRemaining: clamp(safeNumber(flight.startupRemaining, 0, 10), 0, 4),
            capacity,
            fuel: clamp(safeNumber(flight.fuel, defaults.state?.flight?.fuel || 0, 999_999), 0, capacity),
            velocity: { x: safeNumber(flight.velocity?.x, 0, 620), y: safeNumber(flight.velocity?.y, 0, 620) },
            engineLevel: clamp(Math.floor(safeNumber(flight.engineLevel, 0, 99)), 0, 3), tankLevel: clamp(Math.floor(safeNumber(flight.tankLevel, 0, 99)), 0, 2), overdrive: flight.overdrive === true,
            surveyCell: typeof flight.surveyCell === 'string' && flight.surveyCell.length <= 40 ? flight.surveyCell : ''
        };
        const deposit = cloneableState.deposit || (cloneableState.resources && !cloneableState.salvage ? cloneableState.resources : null) || defaults.state?.deposit || { alpha: 0, beta: 0 };
        state.state.deposit = { alpha: clamp(Math.floor(safeNumber(deposit.alpha, 0, 999_999)), 0, 999_999), beta: clamp(Math.floor(safeNumber(deposit.beta, 0, 999_999)), 0, 999_999) };
        const salvage = cloneableState.salvage || (type === 'debris' ? cloneableState.resources : null) || defaults.state?.salvage || { alpha: 0, beta: 0, fuel: 0 };
        state.state.salvage = { alpha: clamp(Math.floor(safeNumber(salvage.alpha, 0, 999_999)), 0, 999_999), beta: clamp(Math.floor(safeNumber(salvage.beta, 0, 999_999)), 0, 999_999), fuel: clamp(Math.floor(safeNumber(salvage.fuel, 0, 999_999)), 0, 999_999), researchCores: clamp(Math.floor(safeNumber(salvage.researchCores, defaults.state?.salvage?.researchCores||0, 999)), 0, 999) };
    } else if (type === 'asteroid') {
        state.state.materials = sanitizeMaterials(state.state.materials);
    } else if (type === 'debris' || type === 'container') {
        state.state.materials = sanitizeMaterials(state.state.materials);
        const resources = cloneableState.resources && typeof cloneableState.resources === 'object' ? cloneableState.resources : {};
        state.state.resources = { alpha: clamp(Math.floor(safeNumber(resources.alpha, 0, 999_999)), 0, 999_999), beta: clamp(Math.floor(safeNumber(resources.beta, 0, 999_999)), 0, 999_999), fuel: clamp(Math.floor(safeNumber(resources.fuel, 0, 999_999)), 0, 999_999), researchCores: clamp(Math.floor(safeNumber(resources.researchCores, 0, 999)), 0, 999) };
    }
    return state;
}

export function normalizeSpatialWorld(raw) {
    const defaults = createSpatialWorld();
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.entities)) return defaults;
    const savedById = new Map();
    for (const entity of raw.entities.slice(0, 20_000)) if (entity && typeof entity.id === 'string' && !savedById.has(entity.id)) savedById.set(entity.id, entity);
    const regionRecords = raw.regionEntities && typeof raw.regionEntities === 'object' ? raw.regionEntities : {};
    const entities = defaults.entities.map(entity => entity.regionId ? applyRegionRecord(entity, regionRecords[entity.id] ?? savedById.get(entity.id)) : safeEntity(savedById.get(entity.id), entity));
    const defaultIds = new Set(defaults.entities.map(entity => entity.id));
    for (const entity of savedById.values()) if (!defaultIds.has(entity.id)) {
        const fallback = safeEntity(entity, { id: entity.id, type: 'debris', model: 'hull-fragment', name: 'Débris inconnu', x: 0, y: 0, rotation: 0, size: 1, width: 50, height: 35, discovered: false, identified: false, primary: false, state: {}, condition: '' });
        entities.push(fallback);
    }
    for (const entity of entities) {
        // Older saves stored a technical name for drifting objects.
        if (!entity.regionId && ENTITY_LABELS[entity.model] && entity.name === entity.model.replaceAll('-', ' ')) entity.name = ENTITY_LABELS[entity.model];
        const model=SHIP_MODELS[entity.model];
        if(entity.type==='wreck'&&model?.visitable&&entity.state.visitable!==false){
            entity.state.visitable=true;
            entity.state.airlock={functional:true,powered:true,hp:100,maxHp:100,innerDoorOpen:false,outerDoorOpen:false,...entity.state.airlock};
            if(entity.condition==='Épave non visitable dans cette version')entity.condition='Sas accessible · intérieur indépendant';
        }
    }
    const zoneSource = Array.isArray(raw.discovery?.zones) ? raw.discovery.zones : defaults.discovery.zones;
    const parsedZones = zoneSource.slice(0, 5000).map((zone, index) => ({
        id: typeof zone?.id === 'string' ? zone.id.slice(0,120) : `survey-${index}`,
        name: typeof zone?.name === 'string' ? zone.name.slice(0,120) : `Secteur ${index + 1}`,
        x: safeNumber(zone?.x, 0), y: safeNumber(zone?.y, 0), radius: clamp(Math.abs(safeNumber(zone?.radius, 2000)), 1, 10_000_000),
        known: zone?.known !== false, discoveredAt: Math.max(0, Math.floor(safeNumber(zone?.discoveredAt, 0, 1e12)))
    }));
    const legacyHomeZone = parsedZones.find(zone => zone.id === 'home-survey');
    const legacyWideEVA = parsedZones.some(zone => zone.id.startsWith('eva-survey-') && zone.radius > SPACE_FOG_TILE_SIZE * 9);
    const zones = parsedZones.filter(zone => zone.id !== 'home-survey').map(zone => zone.id.startsWith('eva-survey-')
        ? { ...zone, radius: Math.min(zone.radius, SPACE_FOG_TILE_SIZE * 8) }
        : zone);
    const homeOnlyEntityIds = new Set();
    if (legacyHomeZone) for (const entity of entities) {
        const visitedSomewhere = zones.some(zone => zone.known && Math.hypot(entity.x-zone.x,entity.y-zone.y)<=zone.radius);
        if (!entity.primary && Math.hypot(entity.x-legacyHomeZone.x,entity.y-legacyHomeZone.y)<=legacyHomeZone.radius && !visitedSomewhere) {
            if (entity.discovered || entity.identified) homeOnlyEntityIds.add(entity.id);
            entity.discovered=false;entity.identified=false;
        }
    }
    if(legacyWideEVA)for(const entity of entities){
        if(entity.primary)continue;
        const oldEVA=parsedZones.some(zone=>zone.id.startsWith('eva-survey-')&&Math.hypot(entity.x-zone.x,entity.y-zone.y)<=zone.radius);
        const stillCovered=zones.some(zone=>zone.known&&Math.hypot(entity.x-zone.x,entity.y-zone.y)<=zone.radius);
        if(oldEVA&&!stillCovered){
            if(entity.discovered||entity.identified)homeOnlyEntityIds.add(entity.id);
            entity.discovered=false;entity.identified=false;
        }
    }
    const canKeepSavedGrid=!!raw.discovery?.fogGrid&&!legacyHomeZone&&!legacyWideEVA;
    const fogGrid = canKeepSavedGrid ? normalizeSpaceFogGrid(raw.discovery.fogGrid) : createSpaceFogGrid();
    if(!canKeepSavedGrid)for (const zone of zones) if (zone.known) markSpaceFogCircle(fogGrid, zone.x, zone.y, zone.radius);
    const identified = new Set(Array.isArray(raw.discovery?.identifiedEntityIds) ? raw.discovery.identifiedEntityIds.filter(id => typeof id === 'string' && id.length < 160 && !homeOnlyEntityIds.has(id)).slice(0,20_000) : []);
    for (const entity of entities) if (entity.identified) identified.add(entity.id);
    const primary = entities.find(entity => entity.id === 'ship-primary');
    if (primary) { primary.primary = true; primary.discovered = true; primary.identified = true; }
    const legacyCreatures = Array.isArray(raw.creatures) ? raw.creatures.slice(0, 256).filter(item => item && ['skitter','brute','stalker'].includes(item.type) && Number.isFinite(item.x) && Number.isFinite(item.y)).map((item,index)=>({
        id: typeof item.id==='string'||Number.isInteger(item.id)?item.id:index+1,
        inSpace:true,type:item.type,x:safeNumber(item.x,0),y:safeNumber(item.y,0),hp:clamp(safeNumber(item.hp,34,1000),0,1000),max:clamp(safeNumber(item.max,34,1000),1,1000),
        active:item.active!==false,face:wrapAngle(safeNumber(item.face,0,1e9)),step:clamp(safeNumber(item.step,0,1e9),0,1e9),attackFlash:clamp(safeNumber(item.attackFlash,0,1),0,1),hitAt:clamp(safeNumber(item.hitAt,0,10),0,10),
        tookDamage:!!item.tookDamage,weaponCooldown:clamp(safeNumber(item.weaponCooldown,0,10),0,10),wander:clamp(safeNumber(item.wander,0,1e9),0,1e9)
    })) : [];
    const legacyCorpses = Array.isArray(raw.corpses) ? raw.corpses.slice(0, 512).filter(item => item && ['a','b'].includes(item.type) && Number.isFinite(item.x) && Number.isFinite(item.y)).map((item,index)=>({
        id:typeof item.id==='string'||Number.isInteger(item.id)?item.id:index+1,type:item.type,x:safeNumber(item.x,0),y:safeNumber(item.y,0),amount:clamp(Math.floor(safeNumber(item.amount,1,999)),0,999),spin:safeNumber(item.spin,0,1e9)
    })).filter(item=>item.amount>0) : [];
    const savedCamera = raw.camera && typeof raw.camera === 'object' ? raw.camera : defaults.camera;
    return {
        schemaVersion: SPACE_SCHEMA_VERSION, primaryShipId: 'ship-primary', entities,
        regions: createRegionStates(raw.regions), nests: defaults.nests, bestiary: normalizeBestiary(raw.bestiary), discoveries: normalizeDiscoveries(raw.discoveries), visited: Array.isArray(raw.visited) ? [...new Set(raw.visited.filter(id => typeof id === 'string' && id.length < 160))].slice(0, 200) : [], navTarget: normalizeNavTarget(raw.navTarget), driftClock: Math.max(0, safeNumber(raw.driftClock, 0, 1e9)),
        legacyActors:{creatures:legacyCreatures,corpses:legacyCorpses},
        discovery: { zones, fogGrid, identifiedEntityIds: [...identified], scanIndex: clamp(Math.floor(safeNumber(raw.discovery?.scanIndex, 0, 1e6)), 0, SCAN_SECTORS.length), exploredArea: Math.max(0, safeNumber(raw.discovery?.exploredArea, 0, 1e18)), events: Array.isArray(raw.discovery?.events) ? raw.discovery.events.slice(0,500).filter(event=>event&&typeof event.id==='string').map(event=>({id:event.id.slice(0,120),sectorId:typeof event.sectorId==='string'?event.sectorId.slice(0,120):'',title:typeof event.title==='string'?event.title.slice(0,160):'Découverte',result:typeof event.result==='string'?event.result.slice(0,320):'',status:event.status==='completed'?'completed':'discovered',discoveredAt:Math.max(0,Math.floor(safeNumber(event.discoveredAt,0,1e12)))})) : [], hazards: Array.isArray(raw.discovery?.hazards) ? raw.discovery.hazards.slice(0,100).filter(hazard=>hazard&&typeof hazard.id==='string').map(hazard=>({id:hazard.id.slice(0,120),name:typeof hazard.name==='string'?hazard.name.slice(0,120):'Zone dangereuse',x:safeNumber(hazard.x,0),y:safeNumber(hazard.y,0),radius:clamp(Math.abs(safeNumber(hazard.radius,1000)),1,1_000_000),discoveredAt:Math.max(0,Math.floor(safeNumber(hazard.discoveredAt,0,1e12)))})) : [] },
        camera: { x: safeNumber(savedCamera.x, 0), y: safeNumber(savedCamera.y, 0), zoom: clamp(safeNumber(savedCamera.zoom, defaults.camera.zoom, 100), SPACE_ZOOM_LIMITS.min, SPACE_ZOOM_LIMITS.max), targetZoom: clamp(safeNumber(savedCamera.targetZoom, defaults.camera.targetZoom, 100), SPACE_ZOOM_LIMITS.min, SPACE_ZOOM_LIMITS.max) },
        revision: Math.max(1, Math.floor(safeNumber(raw.revision, 1, 1e9)))
    };
}

export function snapshotSpatialWorld(spatial) {
    // Region objects are rebuilt from their fixed seed: only their position, discovery and changed contents are stored.
    const regional = new Set(); for (const entity of spatial.entities) if (entity.regionId) regional.add(entity.id);
    return clone({
        schemaVersion: SPACE_SCHEMA_VERSION, primaryShipId: 'ship-primary', entities: spatial.entities.filter(entity => !entity.regionId),
        discovery: { ...spatial.discovery, identifiedEntityIds: spatial.discovery.identifiedEntityIds.filter(id => !regional.has(id)) }, camera: spatial.camera, revision: spatial.revision,
        regionSchema: REGION_SCHEMA_VERSION, regions: spatial.regions, regionEntities: packRegionEntities(spatial.entities), bestiary: spatial.bestiary, discoveries: spatial.discoveries, visited: spatial.visited, navTarget: spatial.navTarget, driftClock: Math.round((spatial.driftClock || 0) * 100) / 100
    });
}

function normalizeBestiary(raw) {
    const source = raw && typeof raw === 'object' ? raw : {}, known = {};
    for (const id of Object.keys(CREATURES)) if (source[id] && typeof source[id] === 'object') known[id] = { seenAt: Math.max(0, safeNumber(source[id].seenAt, 0, 1e15)), kills: clamp(Math.floor(safeNumber(source[id].kills, 0, 1e6)), 0, 1e6) };
    return known;
}
function normalizeDiscoveries(raw) {
    const source = raw && typeof raw === 'object' ? raw : {};
    return Object.fromEntries(DISCOVERY_IDS.filter(id => source[id]).map(id => [id, Math.max(1, Math.floor(safeNumber(source[id], 1, 1e15)))]));
}
function normalizeNavTarget(raw) {
    if (!raw || typeof raw !== 'object' || !Number.isFinite(raw.x) || !Number.isFinite(raw.y)) return null;
    return { id: typeof raw.id === 'string' ? raw.id.slice(0, 160) : '', kind: raw.kind === 'region' ? 'region' : 'entity', x: safeNumber(raw.x, 0), y: safeNumber(raw.y, 0) };
}

export function adoptSpatialVessel(spatial,targetId){
    const former=spatial?.entities.find(entity=>entity.primary),target=spatial?.entities.find(entity=>entity.id===targetId);
    if(!former||!target||target===former||target.type!=='wreck'||!shipModel(target.model).interiorBlueprint)return null;
    let suffix=1;while(spatial.entities.some(entity=>entity.id===`former-ship-${suffix}`))suffix++;
    const formerName=former.name;
    former.id=`former-ship-${suffix}`;former.primary=false;former.type='wreck';former.discovered=true;former.identified=true;former.condition='Ancien vaisseau du joueur · état conservé';
    target.id='ship-primary';target.primary=true;target.type='player-ship';target.discovered=true;target.identified=true;
    spatial.primaryShipId='ship-primary';spatial.revision++;
    return {former,target,formerName};
}

export function createSpatialIndex(entities, chunkSize = SPACE_CHUNK_SIZE) {
    const chunks = new Map();let maxExtent=0;
    for (const entity of entities) {
        maxExtent=Math.max(maxExtent,entity.width/2,entity.height/2);
        const key = `${Math.floor(entity.x / chunkSize)},${Math.floor(entity.y / chunkSize)}`;
        if (!chunks.has(key)) chunks.set(key, []);
        chunks.get(key).push(entity);
    }
    return { chunkSize, chunks, maxExtent };
}

export function moveSpatialEntity(index, entity, previousX, previousY) {
    if (!index || !entity || !Number.isFinite(previousX) || !Number.isFinite(previousY)) return;
    const previousKey = `${Math.floor(previousX / index.chunkSize)},${Math.floor(previousY / index.chunkSize)}`;
    const nextKey = `${Math.floor(entity.x / index.chunkSize)},${Math.floor(entity.y / index.chunkSize)}`;
    if (previousKey === nextKey) return;
    const previous = index.chunks.get(previousKey);
    if (previous) {
        const at = previous.indexOf(entity);
        if (at >= 0) previous.splice(at, 1);
        if (!previous.length) index.chunks.delete(previousKey);
    }
    if (!index.chunks.has(nextKey)) index.chunks.set(nextKey, []);
    index.chunks.get(nextKey).push(entity);
}

export function querySpatialEntities(index, bounds, { discoveredOnly = true } = {}) {
    const { chunkSize, chunks } = index,extent=index.maxExtent||0;
    const left = Math.floor((bounds.left-extent) / chunkSize), right = Math.floor((bounds.right+extent) / chunkSize);
    const top = Math.floor((bounds.top-extent) / chunkSize), bottom = Math.floor((bounds.bottom+extent) / chunkSize), found = new Map();
    for (let cy = top; cy <= bottom; cy++) for (let cx = left; cx <= right; cx++) for (const entity of chunks.get(`${cx},${cy}`) || []) {
        if (found.has(entity.id) || (discoveredOnly && !entity.discovered)) continue;
        if (entity.x + entity.width / 2 < bounds.left || entity.x - entity.width / 2 > bounds.right || entity.y + entity.height / 2 < bounds.top || entity.y - entity.height / 2 > bounds.bottom) continue;
        found.set(entity.id, entity);
    }
    return [...found.values()];
}

export function discoverArea(spatial, x, y, radius, { id, name = 'Secteur cartographié', identify = true, discoveredAt = 0, regional = true } = {}) {
    const cx = safeNumber(x, 0), cy = safeNumber(y, 0), r = clamp(Math.abs(safeNumber(radius, 1)), 1, 10_000_000);
    const zoneId = id || `survey-${Math.round(cx)}-${Math.round(cy)}-${Math.round(r)}`;
    const existing = spatial.discovery.zones.find(zone => zone.id === zoneId);
    let newlyExploredArea = 0, coverageX=cx, coverageY=cy;
    if (existing) {
        coverageX=existing.x;coverageY=existing.y;
        const previousRadius = existing.radius;
        existing.radius = Math.max(existing.radius, r);
        newlyExploredArea = Math.PI * Math.max(0, existing.radius ** 2 - previousRadius ** 2);
        if (existing.radius > previousRadius) markSpaceFogCircle(spatial.discovery.fogGrid, existing.x, existing.y, existing.radius);
    } else {
        spatial.discovery.zones.push({ id: zoneId, name, x: cx, y: cy, radius: r, known: true, discoveredAt });
        markSpaceFogCircle(spatial.discovery.fogGrid, cx, cy, r);
        newlyExploredArea = Math.PI * r * r;
    }
    for (const entity of spatial.entities) if (Math.hypot(entity.x - coverageX, entity.y - coverageY) <= (existing?.radius||r)) {
        if (!regional && entity.regionId) continue;
        entity.discovered = true;
        if (identify) { entity.identified = true; if (!spatial.discovery.identifiedEntityIds.includes(entity.id)) spatial.discovery.identifiedEntityIds.push(entity.id); }
    }
    spatial.discovery.exploredArea = Math.min(1e18, spatial.discovery.exploredArea + newlyExploredArea);
    spatial.revision++;
    return spatial.entities.filter(entity => entity.discovered && Math.hypot(entity.x - cx, entity.y - cy) <= r).length;
}

export function createSpaceFogGrid() {
    return { tileSize: SPACE_FOG_TILE_SIZE, rows: {} };
}

function mergeFogInterval(rows, row, start, end) {
    const key = String(row), intervals = rows[key] || [];
    let left = start, right = end, index = 0;
    while (index < intervals.length && intervals[index][1] < left - 1) index++;
    while (index < intervals.length && intervals[index][0] <= right + 1) {
        left = Math.min(left, intervals[index][0]); right = Math.max(right, intervals[index][1]); intervals.splice(index, 1);
    }
    intervals.splice(index, 0, [left, right]); rows[key] = intervals;
}

export function markSpaceFogCircle(grid, x, y, radius) {
    if (!grid || !Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(radius)) return;
    if (!grid.rows || typeof grid.rows !== 'object') grid.rows = {};
    const size = SPACE_FOG_TILE_SIZE, r = clamp(Math.abs(radius), 0, SPACE_FOG_MAX_RADIUS), cx = safeNumber(x, 0), cy = safeNumber(y, 0);
    const minRow = clamp(Math.floor((cy - r) / size), -1_250_000, 1_250_000), maxRow = clamp(Math.floor((cy + r) / size), -1_250_000, 1_250_000);
    let rowCount = Object.keys(grid.rows).length;
    for (let row = minRow; row <= maxRow; row++) {
        const rowCenter = (row + .5) * size, dy = rowCenter - cy, remainder = r * r - dy * dy;
        if (remainder < 0) continue;
        const halfWidth = Math.sqrt(remainder), start = Math.ceil((cx - halfWidth) / size - .5), end = Math.floor((cx + halfWidth) / size - .5);
        if (end < start) continue;
        if(!grid.rows[String(row)]){if(rowCount>=SPACE_FOG_MAX_ROWS)continue;rowCount++;}
        mergeFogInterval(grid.rows, row, clamp(start, -1_250_000, 1_250_000), clamp(end, -1_250_000, 1_250_000));
    }
}

function normalizeSpaceFogGrid(raw) {
    const grid=createSpaceFogGrid(),source=raw?.rows;
    if(!source||typeof source!=='object'||Array.isArray(source))return grid;
    for(const [rowText,rawIntervals] of Object.entries(source).slice(0,SPACE_FOG_MAX_ROWS)){
        const row=Number(rowText);if(!Number.isSafeInteger(row)||!Array.isArray(rawIntervals))continue;
        const safeRow=clamp(row,-1_250_000,1_250_000);
        for(const pair of rawIntervals.slice(0,256)){
            if(!Array.isArray(pair)||pair.length<2)continue;
            const start=clamp(Math.floor(safeNumber(pair[0],0,1_250_000)),-1_250_000,1_250_000);
            const end=clamp(Math.floor(safeNumber(pair[1],start,1_250_000)),start,1_250_000);
            mergeFogInterval(grid.rows,safeRow,start,end);
        }
    }
    return grid;
}

export function revealNextSector(spatial) {
    const sector = SCAN_SECTORS[spatial.discovery.scanIndex];
    if (!sector) return null;
    spatial.discovery.scanIndex++;
    discoverArea(spatial, sector.x, sector.y, sector.radius, { id: sector.id, name: sector.name, identify: true, discoveredAt: Date.now(), regional: false });
    if(!spatial.discovery.events.some(event=>event.id===sector.id))spatial.discovery.events.push({id:sector.id,sectorId:sector.id,title:sector.title,result:sector.result,status:'discovered',discoveredAt:Date.now()});
    // The sweep also picks up a faint signal from regions bordering the sector, without identifying them.
    for (const region of REGIONS) if (Math.hypot(region.x - sector.x, region.y - sector.y) < sector.radius + region.radius + REGION_DETECTION_RANGE * .6) advanceRegion(spatial, region.id, 'detected', Date.now());
    if(sector.hazardRadius&&!spatial.discovery.hazards.some(hazard=>hazard.id===sector.id))spatial.discovery.hazards.push({id:sector.id,name:sector.name,x:sector.x,y:sector.y,radius:sector.hazardRadius,discoveredAt:Date.now()});
    return sector;
}

export function knownWorldBounds(spatial, padding = 0) {
    const items = [
        ...spatial.discovery.zones.filter(zone => zone.known).map(zone => ({ x: zone.x, y: zone.y, width: zone.radius * 2, height: zone.radius * 2 })),
        ...Object.entries(spatial.regions || {}).filter(([, state]) => state.status !== 'unknown').map(([id]) => regionById(id)).filter(Boolean).map(region => ({ x: region.x, y: region.y, width: region.radius * 2, height: region.radius * 2 })),
        ...spatial.entities.filter(entity => entity.discovered).map(entity => ({ x: entity.x, y: entity.y, width: entity.width, height: entity.height }))
    ];
    if (!items.length) return { left: -1000-padding, right: 1000+padding, top: -1000-padding, bottom: 1000+padding };
    return {
        left: Math.min(...items.map(item => item.x - item.width / 2)) - padding,
        right: Math.max(...items.map(item => item.x + item.width / 2)) + padding,
        top: Math.min(...items.map(item => item.y - item.height / 2)) - padding,
        bottom: Math.max(...items.map(item => item.y + item.height / 2)) + padding
    };
}

export function shipModel(modelId) {
    return SHIP_MODELS[modelId] || SHIP_MODELS.civilian;
}

export const SPATIAL_SCAN_COUNT = SCAN_SECTORS.length;
