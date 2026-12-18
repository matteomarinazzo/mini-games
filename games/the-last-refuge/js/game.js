import { erase, load, write } from './core/storage.js';
import { SHIP_BLUEPRINTS, createShipState } from './core/ship-blueprints.js';
import { createAutomationState, normalizeAutomation, tickAutomation } from './core/automation.js';
import { depositCarriedResources, loseUnsecuredResources, normalizePlayerInventory, recoverSpatialResources, refuelTank, spendCost } from './core/economy.js';
import { t, tf, applyLocale, currentLanguage } from './core/locale-space.js';
import { pointInPolygon, roomCellContains, pointInRoom, nearestPolygonPoint } from './core/ship-geometry.js';
import { adoptSpatialVessel, createSpatialIndex, discoverArea, knownWorldBounds, moveSpatialEntity, normalizeSpatialWorld, querySpatialEntities, revealNextSector, screenToWorld as spaceScreenToWorld, shipModel, snapshotSpatialWorld, worldToScreen as spaceWorldToScreen, SPATIAL_SCAN_COUNT, SPACE_FOG_TILE_SIZE, SPACE_ZOOM_LIMITS } from './core/space-world.js';
import { createExplorationState, globalToInteriorOffset, localInteriorToGlobal, oxygenSecondsLabel, overlapsShipHull, shipEntrancePosition, stepEVA, stepFlight, worldToShipHull, EVA_LIMITS, FLIGHT_LIMITS } from './core/space-exploration.js';
import { SUIT_STORAGE, suitCapacity, MATERIALS, MATERIAL_IDS, RARITIES, RECIPES, canPayCost, createMaterialBag, extractionSeconds, materialTotal, missingForCost, moveMaterial, nextExtractable, payMixedCost, recipeById, recoverMaterials, sparePartCost } from './core/materials.js';
import { CREATURE_IDS, creatureDescription, creatureSpec, creatureType, damageAfterArmor, pickWeighted, rollLoot, thinkCreature } from './core/creatures.js';
import { ENTITY_LABELS, ITEM_LABELS, REGIONS, hashText, seededRandom, advanceRegion, detectNextRegion, entityHasContent, isInteractive, lootTotal, regionAt, regionById, regionKind, regionNests, regionProgress, regionSpawns, regionTint, surveyRegions, undetectedRegionCount } from './core/space-regions.js';
import { ENVIRONMENTS, FILTER_CONTAMINATION, contaminationStage, emptyConditions, environmentEffects, sampleConditions, shipExposure, stepContamination, suitExposure } from './core/environments.js';
import { CONTAINERS, CONTAINER_STATUS, CONTAMINATED_ROOMS, DISCOVERIES, DISCOVERY_IDS, INTERIOR_CACHES, ITEMS, MODULE_IDS, containerStatus, forceLoot, rollContainer } from './core/salvage.js';
import { PLACE_FILTERS, PLACE_STATUS, PLACE_TYPES, filterPlaces, knownResources, listPlaces, placeDistance, placeLabels } from './core/places.js';
import { drawEnvironmentCloud, drawEnvironmentParticles, drawGravityWells, drawSightVeil, drawStrike, drawSuitAlert } from './core/environment-art.js';
import { SHIP_TURN_MS, blendPose, easeTurn, exteriorPose, hullCenter, hullSpans, interiorPose, posePoint, smoothBetween } from './core/ship-turn.js';
import { beginArtFrame, drawRegionSprite, hasRegionArt } from './core/space-art.js';
import { drawLoot, materialIconUrl } from './core/loot-art.js';
import { beginCreatureFrame, drawCreature } from './core/creature-art.js';
import { beginHullFrame, drawEngineFire, drawHull, drawHullLamps, engineRows } from './core/hull-art.js';
import { tripFuel } from './core/flight-fuel.js';
import { runRewardedAd } from './core/ad-session.js';
import { dressInterface, iconMarkup, setIcon } from './core/interface-icons.js';
import { drawPilot } from './core/pilot-art.js';
import { drawCosmos } from './core/cosmos-art.js';
import { drawBell, drawCollector, drawDepot, drawFixture, drawFloor, drawGate, drawHullRim, drawMachine, drawRobotArt, drawShieldField, drawShieldPost, drawTurretArt, drawWalls } from './core/interior-art.js';
import { arrivalFx, burstFx, clearEffects, deathFx, drawAirEffects, drawBeam, drawBlast, drawCloud, drawGroundEffects, impactFx, muzzleFx, smokeFx, stepEffects, woundFx } from './core/effects-art.js';
import { lossMaterials, lossRecord, recoveredLoss, restoreLossRecord } from './core/death-loss.js';
import { HeldKeys, createTouchControls } from './core/touch-controls.js?v=v15e';
import { showRewardedAd } from '../../../js/utils/ads.js';

const startingNewCampaign=new URLSearchParams(location.search).get('new')==='1';
if(startingNewCampaign){erase();const cleanUrl=new URL(location.href);cleanUrl.searchParams.delete('new');history.replaceState(null,'',cleanUrl);}

const canvas = document.getElementById('world');
let ctx = canvas.getContext('2d', { alpha: false });
const $ = id => document.getElementById(id);
document.documentElement.lang = currentLanguage.toLowerCase();
applyLocale(document);
const TILE = 40, COLS = 56, ROWS = 40, WORLD_W = TILE * COLS, WORLD_H = TILE * ROWS;
const SAVED_CARRY = 999, SPAWN_SECONDS = 3, MAX_ENEMIES = 18;
const STORE = { x: 20.7 * TILE, y: 21.4 * TILE };
const SUIT_COST = { a: 28, b: 12 }, STARTER_SUIT_COST = { a: 4, b: 2 }, OXYGEN_UPGRADE_COST = { a: 35, b: 12 }, EXTERNAL_SHIELD_COST = { a: 55, b: 25 };
const PROFESSIONAL_SUIT_COST = { a: 70, b: 30 }, MEDKIT_COST = { a: 12, b: 4 }, REPAIR_KIT_COST = { a: 8, b: 3 };
const ROBOT_COSTS = { station: { a: 24, b: 10 }, collector: { a: 80, b: 30 }, transporter: { a: 110, b: 45 }, stationUpgrade: { a: 30, b: 12 }, collectorUpgrade: { a: 40, b: 15 }, transporterUpgrade: { a: 55, b: 24 } };
const TURRET_UPGRADE_COSTS = { range: { a: 35, b: 12 }, damage: { a: 42, b: 20 }, cadence: { a: 38, b: 17 } };
const TURRET_TYPES = {
    pulse: { name: 'Tourelle laser', icon: '⌁', range: 330, damage: 11, cadence: .48, color: '#76e3f0', cost: { a: 5, b: 1 }, description: 'Tir rapide et précis pour tenir les couloirs.' },
    ion: { name: 'Tourelle à ions', icon: '✳', range: 360, damage: 17, cadence: .82, color: '#bd9bff', cost: { a: 3, b: 3 }, description: 'Dégâts réguliers, bonne portée polyvalente.' },
    rail: { name: 'Tourelle rail', icon: '╋', range: 440, damage: 34, cadence: 1.35, color: '#ffc17e', cost: { a: 2, b: 5 }, description: 'Tir lourd à longue portée, cadence lente.' }
};
const INSTALLATION_FOOTPRINTS = {
    system: { halfW: 24, halfH: 18 }, turret: { halfW: 23, halfH: 21 },
    station: { halfW: 23, halfH: 18 }, externalShield: { halfW: 15, halfH: 15 }
};
const PLAYER_RADIUS = 9;
const ARMOR_COSTS = [{ a: 8, b: 3 }, { a: 13, b: 8 }];
const SHIELD_COST = { a: 6, b: 7 }, SHIELD_MAX = 80, SHIELD_REGEN = 10, SHIELD_DELAY = 3.5;
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
function maxOxygen(equipment) {
    if (!equipment.spaceSuit) return 0;
    return (equipment.suitLevel >= 2 ? 150 : 75) + (equipment.oxygenTankLevel || 0) * 35;
}
const cellKey = (x, y) => `${x},${y}`;
const centerOf = (x, y) => ({ x: (x + .5) * TILE, y: (y + .5) * TILE });
const depotPosition = () => world?.storage || STORE;
const wallMap = new Map(), obstacleMap = new Set();
// Capacity limits what can be picked up, never what is already carried: loading or moving keeps everything.
const carryCapacity=()=>suitCapacity(world?.equipment);
let world, spatialWorld = null, spatialIndex = null, inSpaceMap = false, pausedBeforeSpaceMap = false, spaceZoomAnchor = null, selectedSpaceEntityId = null, playerInventory = { a: 0, b: 0, fuel: 0, researchCores: 0 };
let exploration = createExplorationState(), airlockUiClock = 0, oxygenWallClock = performance.now(), exteriorDiscoveryClock = 0, lastAutoEntryWarning = -Infinity;
let dpr = 1, viewW = innerWidth, viewH = innerHeight, lastFrame = 0, saveClock = 0, uiClock = 0, mapClock = 0;
let engineThrust = 0, spaceFogCanvas = null, spaceFogContext = null, sceneFade = 0, shipTurn = null, turnBackdrop = null, hiddenHullId = null;
let paused = false, dead = false, camera = { x: 0, y: 0, zoom: .85, targetZoom: .85, followPlayer: true };
let selectedWall = null, selectedCorpse = null, selectedEnemy = null, selectedTurret = null, selectedDoor = null, selectedSystem = null, selectedStation = null, selectedRobot = null, selectedExternalShield = null, placementType = null, shopTab = 'turrets', lastPointerWorld = null, shots = [], toastTimer = 0, lastSpawn = 0, raf = 0, pilotHeadingTarget = null, pilotStabilize = false, flightConsumptionRate = 0, lastFuelWarning = -Infinity, deathReason = '';
let deathRecovery = null, deathAdBusy = false;
let lastSuitWarning = -Infinity, lastOxygenWarning = -Infinity, lastHazardWarning = -Infinity;
const held = new HeldKeys(), pointers = new Map();
// V9-V11 runtime state. Everything that must survive a reload lives in world, spatialWorld or playerMaterials.
const INTERACT_RANGE = 64, WEAPON_DAMAGE = 15, SIMULATION_RANGE = 2400, RESIDENT_RANGE = 1000, FAR_WANDERERS = 160;
let playerMaterials = createMaterialBag(), spaceActivity = null, pendingInteractionId = null, fuses = [], blasts = [], toxicClouds = [], floaters = [], driftEntities = [], nestClock = 0, regionClock = 0, bestiaryClock = 0, driftHitClock = 0, flightImpactClock = 0, selectedRegionId = null, stripSignature = '', effectClock = 0;
// V12 runtime state: what the surroundings do right now. Contamination, wear and protections are saved with the player and the ship.
const ENVIRONMENT_REGIONS = REGIONS.filter(region => region.environment);
let mapReturnZoom = .5, mapMove = null, mapFilter = 'all', placeCache = { at: -1, list: [] }, markerHits = [], selectedHazardId = null; // Chart: camera travel, active filter and drawn markers
let cacheActivity = null, selectedCache = null; // V13: the locker being opened or selected aboard a wreck
let surroundings = emptyConditions(), strikes = [], strikeClock = 0, disruptClock = 0, wearClock = 0, regenClock = 0, cloudExposure = 0, lastStage = 0, enteredZone = '', zoneWarnings = {}, lastShipWarning = -Infinity;
const shieldCapacity = equipment => equipment?.shieldInstalled ? SHIELD_MAX + (equipment.anomalyShieldLevel ? 40 : 0) : 0;
const isVital = corpse => corpse.type === 'a' || corpse.type === 'b';

const newWall = (id, x, y, kind = 'hull', hp = 100) => ({ id, x, y, kind, hp, max: 100, window: false });
function makeWorld(shipId = 'starter', inherited = {}) {
    const blueprint = SHIP_BLUEPRINTS[shipId] || SHIP_BLUEPRINTS.refuge, ship = createShipState(blueprint.id), walls = [], occupiedWallCells = new Set();
    const b = blueprint.bounds, gateCells = new Set([...blueprint.rooms.flatMap(room => room.gates || []), ship.airlock].map(p => cellKey(p.x, p.y)));
    const insideHull = (x, y) => pointInPolygon(x + .5, y + .5, blueprint.hullPolygon);
    const onHullEdge = (x, y) => [[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy]) => !insideHull(x + dx, y + dy));
    const addWall = (id, x, y, kind = 'bulkhead', hp = 100) => {
        const key = cellKey(x, y);
        if (insideHull(x, y) && (kind === 'hull' || !onHullEdge(x, y)) && !gateCells.has(key) && !occupiedWallCells.has(key)) {
            occupiedWallCells.add(key); walls.push(newWall(id, x, y, kind, hp));
        }
    };
    for (let y = b.top; y <= b.bottom; y++) for (let x = b.left; x <= b.right; x++) if (insideHull(x, y)) {
        const edge = [[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy]) => !insideHull(x + dx, y + dy));
        if (!edge || gateCells.has(cellKey(x, y))) continue;
        const wall = newWall(`hull-${x}-${y}`, x, y, 'hull', 100 - ((x * 7 + y * 11) % 5 === 0 ? 24 : 0));
        wall.window = (x * 3 + y * 5) % 17 === 0;
        occupiedWallCells.add(cellKey(x, y)); walls.push(wall);
    }
    for (const partition of blueprint.partitions) for (let along = partition.from; along <= partition.to; along++) {
        if ((partition.gates || []).includes(along)) continue;
        const x = partition.axis === 'v' ? partition.at : along, y = partition.axis === 'v' ? along : partition.at;
        addWall(`partition-${partition.axis}-${partition.at}-${along}`, x, y);
    }
    const equipment = inherited.equipment || { armorLevel: 0, shieldInstalled: false, shieldKits: 0, spaceSuit: false, spaceSuitOwned: false, suitLevel: 0, oxygenTankLevel: 0, externalShieldKits: 0, medkits: 0, repairKits: 0, resourceScannerOwned: false, resourceScanner: false, turretUpgrades: { range: 0, damage: 0, cadence: 0 }, inventory: { pulse: 0, ion: 0, rail: 0 } };
    const player = { x: blueprint.start.x * TILE, y: blueprint.start.y * TILE, health: 100, maxHealth: 100, shield: 0, shieldMax: 0, lastDamage: -99, weaponCooldown: 0, oxygen: maxOxygen(equipment), carry: { a: 0, b: 0 }, path: [], waypoints: [], goal: null, face: -Math.PI / 2, step: 0 };
    player.maxHealth = 100 + (equipment.armorLevel || 0) * 50;
    player.health = Math.min(player.maxHealth, inherited.player?.health ?? player.maxHealth);
    player.shieldMax = shieldCapacity(equipment); player.shield = Math.min(player.shieldMax, inherited.player?.shield ?? player.shieldMax);
    player.carry = { a: clamp(inherited.player?.carry?.a || 0, 0, SAVED_CARRY), b: 0 };
    player.carry.b = clamp(inherited.player?.carry?.b || 0, 0, SAVED_CARRY - player.carry.a);
    return {
        ...ship,
        airlock: { ...ship.airlock, functional: true, powered: true, hp: 100, maxHp: 100, innerDoorOpen: false, outerDoorOpen: false },
        player,
        stock: inherited.stock || { a: 0, b: 0, researchCores: 0 }, walls,
        enemies: blueprint.dormantEnemies.map((e, i) => ({ id: i + 1, roomId: e.roomId, active: true, routeStyle: 'room', breached: false, type: e.type, x: e.x * TILE, y: e.y * TILE, hp: (e.type === 'brute' ? 60 : 34) * blueprint.difficulty, max: (e.type === 'brute' ? 60 : 34) * blueprint.difficulty, mode: 'room', targetId: '', path: [], nextPath: 0, hitAt: 0, hurtAt: 0, face: 0, step: 0, tookDamage: false, attackFlash: 0 })),
        corpses: [], seen: Array(COLS * ROWS).fill(0), elapsed: 0, spawnClock: 1.5, spaceSpawnClock: 0,
        equipment,
        turrets: [], externalShields: [], automation: createAutomationState(),
        progression: inherited.progression || { completedShips: [], discoveredShips: [blueprint.id], currentShip: blueprint.id, shipStates: {} },
        launchState: null, nextEnemyId: blueprint.dormantEnemies.length + 1, nextCorpseId: 1, nextTurretId: 1, nextShieldId: 1
    };
}

function restoreWorld(save) {
    const src = save?.world;
    if (!src) return makeWorld();
    const shipId = SHIP_BLUEPRINTS[src.shipId || src.progression?.currentShip] ? (src.shipId || src.progression.currentShip) : 'refuge';
    const fresh = makeWorld(shipId, { stock: src.stock, equipment: src.equipment, progression: src.progression });
    fresh.needsGeometryMigration = Number(src.geometryVersion || 1) < SHIP_BLUEPRINTS[shipId].geometryVersion;
    const validNumber = (v, fallback, lo, hi) => Number.isFinite(v) ? clamp(v, lo, hi) : fallback;
    fresh.equipment = {
        ...fresh.equipment, ...(src.equipment || {}),
        inventory: { ...fresh.equipment.inventory, ...(src.equipment?.inventory || {}) }
    };
    fresh.equipment.armorLevel = Math.round(validNumber(fresh.equipment.armorLevel, 0, 0, ARMOR_COSTS.length));
    fresh.equipment.shieldInstalled = fresh.equipment.shieldInstalled === true;
    fresh.equipment.spaceSuit = fresh.equipment.spaceSuit === true;
    fresh.equipment.spaceSuitOwned = fresh.equipment.spaceSuitOwned === true || fresh.equipment.spaceSuit;
    fresh.equipment.resourceScannerOwned = fresh.equipment.resourceScannerOwned === true || fresh.equipment.resourceScanner === true;
    fresh.equipment.resourceScanner = fresh.equipment.resourceScanner === true && fresh.equipment.resourceScannerOwned;
    fresh.equipment.shieldKits = Math.floor(validNumber(fresh.equipment.shieldKits, 0, 0, 99));
    fresh.equipment.suitLevel = Math.round(validNumber(fresh.equipment.suitLevel, fresh.equipment.spaceSuit ? 1 : 0, 0, 2));
    fresh.equipment.oxygenTankLevel = Math.round(validNumber(fresh.equipment.oxygenTankLevel, 0, 0, 3));
    fresh.equipment.externalShieldKits = Math.floor(validNumber(fresh.equipment.externalShieldKits, 0, 0, 99));
    fresh.equipment.medkits = Math.floor(validNumber(fresh.equipment.medkits, 0, 0, 99));
    fresh.equipment.repairKits = Math.floor(validNumber(fresh.equipment.repairKits, 0, 0, 99));
    fresh.equipment.turretUpgrades = { ...fresh.equipment.turretUpgrades, ...(src.equipment?.turretUpgrades || {}) };
    for (const key of Object.keys(TURRET_UPGRADE_COSTS)) fresh.equipment.turretUpgrades[key] = Math.round(validNumber(fresh.equipment.turretUpgrades[key], 0, 0, 5));
    for (const type of Object.keys(TURRET_TYPES)) fresh.equipment.inventory[type] = Math.floor(validNumber(fresh.equipment.inventory[type], 0, 0, 99));
    for (const [key, max] of [['extractorLevel', 3], ['storageLevel', SUIT_STORAGE.length - 1], ['weaponLevel', 3], ['filterLevel', 2], ['turretCrystalLevel', 2], ['anomalyShieldLevel', 1], ['purifierLevel', 1], ['phaseLevel', 1], ['singularityLevel', 1], ...MODULE_IDS.map(id => [id, 1])]) fresh.equipment[key] = Math.round(validNumber(fresh.equipment[key], 0, 0, max));
    for (const key of ['oxygenCells', 'decontaminants', 'decoders', 'surgeKits', 'hullRegenKits']) fresh.equipment[key] = Math.floor(validNumber(fresh.equipment[key], 0, 0, 99));
    fresh.hullLevel = Math.round(validNumber(src.hullLevel, 0, 0, 3)); fresh.surgeArrestor = src.surgeArrestor === true; fresh.hullRegen = src.hullRegen === true; fresh.purged = src.purged === true; fresh.caches = restoreCaches(src.caches, shipId);
    fresh.player.maxHealth = 100 + fresh.equipment.armorLevel * 50;
    fresh.player.shieldMax = shieldCapacity(fresh.equipment);
    if (src.player) {
        fresh.player.x = validNumber(src.player.x, fresh.player.x, TILE, WORLD_W - TILE);
        fresh.player.y = validNumber(src.player.y, fresh.player.y, TILE, WORLD_H - TILE);
        fresh.player.health = validNumber(src.player.health, fresh.player.maxHealth, 0, fresh.player.maxHealth);
        fresh.player.shield = validNumber(src.player.shield, fresh.player.shieldMax, 0, fresh.player.shieldMax);
        fresh.player.lastDamage = validNumber(src.player.lastDamage, -99, -1e9, 1e9);
        fresh.player.weaponCooldown = validNumber(src.player.weaponCooldown, 0, 0, 10);
        fresh.player.contamination = validNumber(src.player.contamination, 0, 0, 100);
        fresh.player.oxygen = validNumber(src.player.oxygen, fresh.equipment.spaceSuit ? maxOxygen(fresh.equipment) : 0, 0, 600);
        fresh.player.carry.a = validNumber(src.player.carry?.a, 0, 0, SAVED_CARRY);
        fresh.player.carry.b = validNumber(src.player.carry?.b, 0, 0, SAVED_CARRY - fresh.player.carry.a);
        fresh.player.face = validNumber(src.player.face, -Math.PI / 2, -Math.PI * 8, Math.PI * 8);
        fresh.player.path = Array.isArray(src.player.path) ? src.player.path.slice(0, 100).filter(p => Number.isFinite(p.x) && Number.isFinite(p.y)).map(p => ({ x: clamp(p.x, 0, WORLD_W), y: clamp(p.y, 0, WORLD_H) })) : [];
        fresh.player.goal = src.player.goal && typeof src.player.goal.kind === 'string' ? src.player.goal : null;
        fresh.player.waypoints = Array.isArray(src.player.waypoints) ? src.player.waypoints.slice(0, 100).filter(p => p && Number.isFinite(p.x) && Number.isFinite(p.y)).map(p => ({
            x: clamp(p.x, 0, WORLD_W), y: clamp(p.y, 0, WORLD_H), goal: p.goal && typeof p.goal.kind === 'string' ? p.goal : null
        })) : [];
        // Older saves only had a route and one goal. Convert its endpoint into a one-step queue.
        if (!fresh.player.waypoints.length && fresh.player.path.length) {
            const endpoint = fresh.player.path[fresh.player.path.length - 1];
            fresh.player.waypoints.push({ x: endpoint.x, y: endpoint.y, goal: fresh.player.goal });
        }
        fresh.player.goal = fresh.player.waypoints[0]?.goal || null;
    }
    fresh.stock.a = validNumber(src.stock?.a, 0, 0, 9999);
    fresh.stock.b = validNumber(src.stock?.b, 0, 0, 9999);
    fresh.stock.researchCores = validNumber(src.stock?.researchCores, 0, 0, 999);
    fresh.progression = { completedShips: Array.isArray(src.progression?.completedShips) ? src.progression.completedShips.filter(id => typeof id === 'string') : [], discoveredShips: Array.isArray(src.progression?.discoveredShips) ? src.progression.discoveredShips.filter(id => typeof id === 'string') : [shipId], currentShip: shipId, shipStates: src.progression?.shipStates && typeof src.progression.shipStates === 'object' ? src.progression.shipStates : {} };
    fresh.progression.discoveredShips = [...new Set([...fresh.progression.discoveredShips, shipId])];
    if (src.rooms && typeof src.rooms === 'object') for (const [id, room] of Object.entries(fresh.rooms)) Object.assign(room, {
        unlocked: src.rooms[id]?.unlocked === true || room.unlocked, discovered: src.rooms[id]?.discovered === true || room.discovered,
        secured: src.rooms[id]?.secured === true || room.secured
    });
    if (src.systems && typeof src.systems === 'object') for (const [id, system] of Object.entries(fresh.systems)) Object.assign(system, {
        repaired: src.systems[id]?.repaired === true, online: src.systems[id]?.online === true,
        hp: validNumber(src.systems[id]?.hp, src.systems[id]?.repaired ? 100 : 0, 0, 100)
    });
    if (src.airlock && !fresh.needsGeometryMigration) fresh.airlock = { ...fresh.airlock, ...src.airlock };
    const savedWalls = new Map(Array.isArray(src.walls) ? src.walls.filter(w => w && typeof w.id === 'string').map(w => [w.id, w]) : []);
    fresh.walls.forEach(w => { const old = savedWalls.get(w.id); if (old) w.hp = validNumber(old.hp, w.hp, 0, w.max); });
    if (fresh.needsGeometryMigration) {
        const oldWallCell = id => {
            let match;
            if ((match = id.match(/^(?:top-|hull-top-)(\d+)$/))) return { x: Number(match[1]), y: shipId === 'refuge' ? 8 : 6 };
            if ((match = id.match(/^(?:bottom-|hull-bottom-)(\d+)$/))) return { x: Number(match[1]), y: shipId === 'refuge' ? 31 : 33 };
            if ((match = id.match(/^(?:left-|hull-left-)(\d+)$/))) return { x: shipId === 'refuge' ? 10 : 13, y: Number(match[1]) };
            if ((match = id.match(/^(?:right-|hull-right-)(\d+)$/))) return { x: shipId === 'refuge' ? 47 : 44, y: Number(match[1]) };
            return null;
        };
        const hullWalls = fresh.walls.filter(w => w.kind === 'hull'), used = new Set();
        for (const old of savedWalls.values()) {
            if (!Number.isFinite(old.hp) || old.hp >= 100) continue;
            const point = oldWallCell(old.id); if (!point) continue;
            const target = hullWalls.filter(w => !used.has(w.id)).sort((a,b) => Math.hypot(a.x-point.x,a.y-point.y)-Math.hypot(b.x-point.x,b.y-point.y))[0];
            if (target && Math.hypot(target.x-point.x,target.y-point.y) <= 5) { target.hp = validNumber(old.hp, target.hp, 0, target.max); used.add(target.id); }
        }
    }
    const blueprint = SHIP_BLUEPRINTS[shipId], savedEnemies = Array.isArray(src.enemies) ? src.enemies.slice(0, 320).filter(e => e && Number.isFinite(e.x) && Number.isFinite(e.y)) : [];
    const savedEnemyIds = new Set(savedEnemies.map(e => Number(e.id)).filter(Number.isFinite));
    const legacyDormant = !src.shipId ? fresh.enemies.filter(e => !savedEnemyIds.has(e.id)).map(e => ({ ...e, id: Math.max(0, ...savedEnemyIds) + e.id })) : [];
    let enemySource = Array.isArray(src.enemies) ? [...(src.shipId ? [] : legacyDormant), ...savedEnemies] : fresh.enemies;
    if (fresh.needsGeometryMigration && Array.isArray(src.enemies)) {
        const roomEnemies = new Set(savedEnemies.filter(e => e.roomId && fresh.rooms[e.roomId] && src.rooms?.[e.roomId]?.secured !== true).map(e => e.roomId));
        enemySource = [...savedEnemies.filter(e => !e.roomId), ...savedEnemies.filter(e => e.roomId && fresh.rooms[e.roomId] && src.rooms?.[e.roomId]?.secured !== true)];
        const nextId = Math.max(0, ...savedEnemyIds) + 1;
        let id = nextId;
        for (const dormant of fresh.enemies) if (dormant.roomId && src.rooms?.[dormant.roomId]?.secured !== true && !roomEnemies.has(dormant.roomId)) enemySource.push({ ...dormant, id: id++ });
    }
    fresh.enemies = enemySource.map(e => {
        const type = creatureType(e.type), baseMax = creatureSpec(type).hp * blueprint.difficulty;
        const inSpace = e.inSpace === true;
        const routeStyle = inSpace ? 'space' : ['room', 'airlock', 'breach'].includes(e.routeStyle) ? e.routeStyle : e.roomId ? 'room' : Number(e.id) % 5 === 0 ? 'breach' : 'airlock';
        return {
            id: validNumber(e.id, fresh.nextEnemyId++, 1, 1e9), inSpace, roomId: inSpace ? '' : typeof e.roomId === 'string' ? e.roomId : '', active: !inSpace && e.roomId ? (!!fresh.rooms[e.roomId] && src.rooms?.[e.roomId]?.secured !== true) : e.active !== false,
            routeStyle,
            breached: !!e.breached || (routeStyle === 'breach' && (e.mode === 'enter' || fresh.walls.some(wall => wall.id === e.targetId && wall.kind === 'hull' && wall.hp <= 0))),
            type, x: validNumber(e.x, 0, inSpace ? -50_000_000 : 0, inSpace ? 50_000_000 : WORLD_W), y: validNumber(e.y, 0, inSpace ? -50_000_000 : 0, inSpace ? 50_000_000 : WORLD_H), hp: clamp(Number(e.hp) || baseMax, 0, Number(e.max) || baseMax), max: Number(e.max) || baseMax,
            mode: inSpace ? 'space' : ['wall', 'enter', 'hunt', 'room'].includes(e.mode) ? e.mode : 'wall', targetId: typeof e.targetId === 'string' ? e.targetId : '',
            path: [], nextPath: validNumber(e.nextPath, 0, -1e9, 1e9), hitAt: Number(e.hitAt) || 0, hurtAt: Number(e.hurtAt) || 0, face: Number(e.face) || 0, step: Number(e.step) || 0,
            tookDamage: !!e.tookDamage, attackFlash: validNumber(e.attackFlash, 0, 0, 1), roomTarget: fresh.needsGeometryMigration ? null : e.roomTarget || null,
            ...(inSpace ? { power: validNumber(e.power, 0, 0, 5), nestId: typeof e.nestId === 'string' ? e.nestId.slice(0, 120) : '', homeX: validNumber(e.homeX, e.x, -50_000_000, 50_000_000), homeY: validNumber(e.homeY, e.y, -50_000_000, 50_000_000), calm: e.calm === true, hidden: e.hidden === true, mood: typeof e.mood === 'string' ? e.mood.slice(0, 20) : '', brooded: e.brooded === true, ...(typeof e.boards === 'string' && e.boards ? { boards: e.boards.slice(0, 120), boardStyle: e.boardStyle === 'breach' ? 'breach' : 'airlock' } : {}) } : {})
        };
    });
    fresh.enemies.forEach(e => { fresh.nextEnemyId = Math.max(fresh.nextEnemyId, e.id + 1); });
    if (Array.isArray(src.turrets)) fresh.turrets = src.turrets.slice(0, 64).filter(t => t && Number.isFinite(t.x) && Number.isFinite(t.y) && TURRET_TYPES[t.type]).map(t => ({
        id: validNumber(t.id, fresh.nextTurretId++, 1, 1e9), type: t.type, x: clamp(t.x, 0, WORLD_W), y: clamp(t.y, 0, WORLD_H), angle: Number(t.angle) || 0, nextShot: Number(t.nextShot) || 0, targetId: Number(t.targetId) || 0
    }));
    fresh.turrets.forEach(t => { fresh.nextTurretId = Math.max(fresh.nextTurretId, t.id + 1); });
    fresh.externalShields = Array.isArray(src.externalShields) ? src.externalShields.slice(0, 32).filter(s => s && Number.isFinite(s.x) && Number.isFinite(s.y)).map(s => ({
        id: validNumber(s.id, fresh.nextShieldId++, 1, 1e6), x: clamp(s.x, 0, WORLD_W), y: clamp(s.y, 0, WORLD_H), side: String(s.side || 'hull'), hp: validNumber(s.hp, 100, 0, 200), maxHp: validNumber(s.maxHp, 100, 1, 200), range: validNumber(s.range, 180, 60, 500), level: validNumber(s.level, 1, 1, 5)
    })) : [];
    fresh.externalShields.forEach(s => { fresh.nextShieldId = Math.max(fresh.nextShieldId, s.id + 1); });
    fresh.automation = normalizeAutomation(src.automation);
    fresh.launchState = src.launchState && typeof src.launchState === 'object' ? src.launchState : null;
    if (Array.isArray(src.corpses)) fresh.corpses = src.corpses.slice(0, 300).filter(c => c && Number.isFinite(c.x) && Number.isFinite(c.y)).map(c => ({
        id: validNumber(c.id, fresh.nextCorpseId++, 1, 1e9), inSpace: c.inSpace === true, type: MATERIALS[c.type] ? c.type : c.type === 'b' ? 'b' : 'a', x: validNumber(c.x, 0, c.inSpace === true ? -50_000_000 : 0, c.inSpace === true ? 50_000_000 : WORLD_W), y: validNumber(c.y, 0, c.inSpace === true ? -50_000_000 : 0, c.inSpace === true ? 50_000_000 : WORLD_H), amount: validNumber(c.amount, 1, 1, 10), spin: Number(c.spin) || 0
    }));
    fresh.corpses.forEach(c => { fresh.nextCorpseId = Math.max(fresh.nextCorpseId, c.id + 1); });
    if (Array.isArray(src.seen) && src.seen.length === COLS * ROWS) fresh.seen = src.seen.map(v => v ? 1 : 0);
    fresh.elapsed = validNumber(src.elapsed, 0, 0, 1e9);
    fresh.spawnClock = validNumber(src.spawnClock, 0, 0, SPAWN_SECONDS);
    fresh.spaceSpawnClock = validNumber(src.spaceSpawnClock, 0, 0, SPAWN_SECONDS);
    fresh.nextEnemyId = Math.max(fresh.nextEnemyId, validNumber(src.nextEnemyId, 1, 1, 1e9));
    fresh.nextCorpseId = Math.max(fresh.nextCorpseId, validNumber(src.nextCorpseId, 1, 1, 1e9));
    fresh.nextTurretId = Math.max(fresh.nextTurretId, validNumber(src.nextTurretId, 1, 1, 1e9));
    return fresh;
}

function nearestValidRoomPoint(room, point, valid = () => true) {
    if (!room) return null;
    const candidates = [];
    for (let y = room.y; y < room.y + room.h; y++) for (let x = room.x; x < room.x + room.w; x++) {
        if (!roomCellContains(x, y, room) || isPlayerBlockedCell(x, y)) continue;
        const candidate = centerOf(x, y);
        if (valid(candidate)) candidates.push(candidate);
    }
    candidates.sort((a,b) => dist(a, point) - dist(b, point));
    return candidates[0] || null;
}
function migrateLegacyGeometry() {
    if (!world.needsGeometryMigration) return;
    delete world.needsGeometryMigration;
    const blueprint = SHIP_BLUEPRINTS[world.shipId], player = world.player, habitat = world.rooms.habitat;
    const playerInSafeRoom = pointInRoom(player.x, player.y, habitat) && !isPlayerBlockedCell(Math.floor(player.x / TILE), Math.floor(player.y / TILE));
    if (!playerInSafeRoom) {
        const relocated = nearestValidRoomPoint(habitat, centerOf(blueprint.start.x, blueprint.start.y));
        if (relocated) { player.x = relocated.x; player.y = relocated.y; }
    }
    player.path = [];
    const validDeployPoint = point => pointInPolygon(point.x / TILE, point.y / TILE, world.hullPolygon) && !isTerrainBlockedCell(Math.floor(point.x / TILE), Math.floor(point.y / TILE));
    for (const turret of world.turrets) {
        if (validDeployPoint(turret)) continue;
        const targetRoom = world.rooms.habitat;
        const spot = nearestValidRoomPoint(targetRoom, turret, p => world.turrets.every(other => other === turret || dist(other, p) >= 68));
        if (spot) { turret.x = spot.x; turret.y = spot.y; }
    }
    for (const station of world.automation.stations) {
        const room = world.rooms[station.roomId];
        if (!room || !pointInRoom(station.x, station.y, room) || !validDeployPoint(station)) {
            const spot = nearestValidRoomPoint(habitat, station);
            if (spot) { station.x = spot.x; station.y = spot.y; station.roomId = 'habitat'; }
        }
    }
    for (const robot of world.automation.collectors) {
        const station = world.automation.stations.find(s => s.id === robot.stationId);
        if (station) { robot.x = station.x; robot.y = station.y; }
        robot.path = []; robot.pathTarget = null; robot.targetId = 0; robot.mode = 'idle';
    }
    for (const carrier of world.automation.transporters) {
        carrier.x = world.storage.x; carrier.y = world.storage.y; carrier.path = []; carrier.pathTarget = null; carrier.targetStationId = 0; carrier.mode = 'idle';
    }
    for (const corpse of world.corpses) if (!corpse.inSpace && (!pointInPolygon(corpse.x / TILE, corpse.y / TILE, world.hullPolygon) || isPlayerBlockedCell(Math.floor(corpse.x / TILE), Math.floor(corpse.y / TILE)))) {
        const room = nearestValidRoomPoint(habitat, corpse); if (room) { corpse.x = room.x; corpse.y = room.y; }
    }
    for (const enemy of world.enemies) if (!enemy.inSpace && enemy.roomId && world.rooms[enemy.roomId] && !pointInRoom(enemy.x, enemy.y, world.rooms[enemy.roomId])) {
        const room = world.rooms[enemy.roomId], point = room.anchor || blueprint.start;
        enemy.x = (point.x + .5) * TILE; enemy.y = (point.y + .5) * TILE; enemy.path = [];
    }
    player.waypoints = player.waypoints.map(waypoint => {
        const goal = waypoint.goal || { kind: 'move' };
        if (goal.kind === 'system' && world.systems[goal.id]) return { x: world.systems[goal.id].x, y: world.systems[goal.id].y, goal };
        if (goal.kind === 'door' && world.rooms[goal.id]?.gate) { const gate = world.rooms[goal.id].gate; return { x: (gate.x + .5) * TILE, y: (gate.y + .5) * TILE, goal }; }
        if (goal.kind === 'storage') return { x: world.storage.x, y: world.storage.y, goal };
        let tile = nearestOpenCell(waypoint.x / TILE, waypoint.y / TILE, 8);
        if (!validDeployPoint(centerOf(tile.x, tile.y))) tile = nearestOpenCell(blueprint.start.x, blueprint.start.y, 8);
        return { x: centerOf(tile.x, tile.y).x, y: centerOf(tile.x, tile.y).y, goal };
    });
    player.goal = player.waypoints[0]?.goal || null;
    beginNextWaypoint();
}

function snapshotWorld(includeGlobalInventory = true) {
    const spatialSnapshot=snapshotSpatialWorld(spatialWorld),activeSpatialVessel=spatialSnapshot.entities.find(entity=>entity.id===exploration.currentVesselId);
    if(activeSpatialVessel?.state){delete activeSpatialVessel.state.enemies;delete activeSpatialVessel.state.corpses;if(activeSpatialVessel.state.interiorWorld){delete activeSpatialVessel.state.interiorWorld.enemies;delete activeSpatialVessel.state.interiorWorld.corpses;}}
    return {
        shipId: world.shipId, geometryVersion: world.geometryVersion,
        player: { x: world.player.x, y: world.player.y, health: world.player.health, maxHealth: world.player.maxHealth, shield: world.player.shield, shieldMax: world.player.shieldMax, lastDamage: world.player.lastDamage, weaponCooldown: world.player.weaponCooldown, contamination: world.player.contamination || 0, oxygen: world.player.oxygen, carry: includeGlobalInventory ? { a: playerInventory.a, b: playerInventory.b, researchCores: playerInventory.researchCores } : { a: 0, b: 0, researchCores: 0 }, path: world.player.path, waypoints: world.player.waypoints, goal: world.player.goal, face: world.player.face },
        playerInventory: includeGlobalInventory ? { ...playerInventory, materials: { ...playerMaterials }, ...(dead && deathRecovery ? { deathLoss: deathRecovery } : {}) } : { a: 0, b: 0, fuel: 0, researchCores: 0 },
        hullLevel: world.hullLevel || 0, surgeArrestor: !!world.surgeArrestor, hullRegen: !!world.hullRegen, purged: !!world.purged, caches: world.caches,
        stock: world.stock, walls: world.walls.map(w => ({ id: w.id, hp: w.hp })),
        rooms: world.rooms, systems: world.systems, airlock: world.airlock, storage: world.storage, progression: world.progression,
        spatialWorld: spatialSnapshot,
        exploration: createExplorationState(exploration),
        enemies: world.enemies.map(e => ({ id: e.id, inSpace: !!e.inSpace, roomId: e.roomId, active: e.active, routeStyle: e.routeStyle, breached: e.breached, type: e.type, x: e.x, y: e.y, hp: e.hp, max: e.max, mode: e.mode, targetId: e.targetId, nextPath: e.nextPath, hitAt: e.hitAt, hurtAt: e.hurtAt, face: e.face, step: e.step, tookDamage: e.tookDamage, attackFlash: e.attackFlash, roomTarget: e.roomTarget, ...(e.inSpace ? { power: e.power, nestId: e.nestId || undefined, homeX: e.homeX, homeY: e.homeY, calm: e.calm, hidden: e.hidden, mood: e.mood, brooded: e.brooded, boards: e.boards || undefined, boardStyle: e.boards ? e.boardStyle : undefined } : {}) })),
        corpses: world.corpses, seen: world.seen, elapsed: world.elapsed, spawnClock: world.spawnClock, spaceSpawnClock: world.spaceSpawnClock, nextEnemyId: world.nextEnemyId, nextCorpseId: world.nextCorpseId,
        equipment: world.equipment, turrets: world.turrets, nextTurretId: world.nextTurretId, externalShields: world.externalShields, nextShieldId: world.nextShieldId,
        automation: world.automation, launchState: world.launchState
    };
}
const SPATIAL_MODEL_FOR_BLUEPRINT={starter:'starter',refuge:'refuge',cinder:'cinder','orphee-interior':'civilian','patrol-interior':'medium','kepler-interior':'science','cargo-interior':'cargo'};
function snapshotInteriorWorld() {
    const state = snapshotWorld(false);
    delete state.spatialWorld; delete state.exploration;
    return state;
}
function syncPrimaryShipState(){
    const primary=spatialWorld?.entities.find(entity=>entity.primary);if(!primary)return;
    if(exploration.currentVesselId!=='ship-primary')return;
    primary.model=SPATIAL_MODEL_FOR_BLUEPRINT[world.shipId]||primary.model;primary.type='player-ship';
    const model=shipModel(primary.model);primary.name=world.shipName;primary.className=model.className;primary.width=model.width*primary.size;primary.height=model.height*primary.size;
    primary.state={ ...primary.state, shipId:world.shipId,geometryVersion:world.geometryVersion,hullPolygon:world.hullPolygon,shipBounds:world.shipBounds,
        player:{...world.player,carry:{a:0,b:0,researchCores:0}},stock:world.stock,deposit:{alpha:world.stock.a,beta:world.stock.b,researchCores:world.stock.researchCores||0},rooms:world.rooms,systems:world.systems,walls:world.walls,
        airlock:world.airlock,storage:world.storage,equipment:world.equipment,turrets:world.turrets,externalShields:world.externalShields,
        automation:world.automation,exploration:world.seen,progression:world.progression,
        visitable:true, interiorWorld:snapshotInteriorWorld() };
}
function syncCurrentVesselState() {
    const entity=spatialWorld?.entities.find(item=>item.id===exploration.currentVesselId);if(!entity)return;
    syncPrimaryShipState();
    if(entity.primary)return;
    entity.state={...entity.state,visitable:!!shipModel(entity.model).interiorBlueprint,airlock:{...entity.state.airlock,...world.airlock},interiorWorld:snapshotInteriorWorld(),deposit:{alpha:world.stock.a,beta:world.stock.b,researchCores:world.stock.researchCores||0}};
    entity.condition='Intérieur exploré · dépôt indépendant';
}
function saveWorld() {
    if (!world) return;
    syncCurrentVesselState();
    write(snapshotWorld());
}
window.addEventListener('pagehide', saveWorld);
// A page kept in cache from before V14 has no side dock yet: give it one.
if(!$('zoneDock')&&$('regionBanner')&&$('materialStrip')){const dock=document.createElement('div');dock.id='zoneDock';dock.className='zone-dock';$('regionBanner').before(dock);dock.append($('materialStrip'),$('regionBanner'));}
// On phones the dock rests on the message panel: follow its real height.
{const panel=document.querySelector('.context-panel');const dock=$('zoneDock');if(dock&&typeof ResizeObserver==='function')new ResizeObserver(()=>$('gameRoot')?.style.setProperty('--dock-space',`${dock.offsetHeight}px`)).observe(dock);if(panel&&typeof ResizeObserver==='function')new ResizeObserver(()=>{const height=panel.offsetHeight;if(height)$('gameRoot')?.style.setProperty('--context-space',`${Math.round(height+parseFloat(getComputedStyle(panel).bottom||0)||0)}px`);}).observe(panel);}

function currentVesselEntity() { return spatialWorld?.entities.find(entity => entity.id === exploration.currentVesselId) || spatialWorld?.entities.find(entity => entity.primary); }
function isInExterior() { return exploration.mode === 'space'; }
function isPiloting() { return exploration.mode === 'flight'; }
function currentPlayerGlobalPosition() {
    if (isInExterior()) return { ...exploration.position };
    const vessel=currentVesselEntity();
    if (isPiloting() && vessel) return { x: vessel.x, y: vessel.y };
    return vessel ? localInteriorToGlobal(vessel,{x:world.player.x/TILE-deckX(),y:world.player.y/TILE-deckY()},SHIP_BLUEPRINTS[world.shipId]) : {x:0,y:0};
}
// Middle of the deck drawing, in cells: it always sits on the ship's own coordinates, whatever the blueprint.
const deckX=()=>hullCenter(SHIP_BLUEPRINTS[world.shipId]).x,deckY=()=>hullCenter(SHIP_BLUEPRINTS[world.shipId]).y;
function interiorPointFromGlobal(vessel, point) {
    const local=globalToInteriorOffset(vessel,point,SHIP_BLUEPRINTS[world.shipId]);
    return {x:(deckX()+local.x)*TILE,y:(deckY()+local.y)*TILE};
}
function actorGlobalPoint(actor) {
    if(actor?.inSpace)return {x:actor.x,y:actor.y};
    const vessel=currentVesselEntity();
    return vessel?localInteriorToGlobal(vessel,{x:actor.x/TILE-deckX(),y:actor.y/TILE-deckY()},SHIP_BLUEPRINTS[world.shipId]):{x:actor?.x||0,y:actor?.y||0};
}
// V14: an actor belongs to the hull only while it stands inside it. Beyond the plating its one and only
// position is a point of the spatial world, so no ship movement can ever carry it along.
function releaseActorToSpace(actor){
    const vessel=currentVesselEntity();if(!vessel||actor.inSpace)return false;
    const point=actorGlobalPoint(actor);actor.x=point.x;actor.y=point.y;actor.inSpace=true;
    if(actor.hp===undefined)return true;
    Object.assign(actor,{boards:vessel.id,boardStyle:actor.routeStyle==='breach'?'breach':'airlock',roomId:'',routeStyle:'space',mode:'space',targetId:'',path:[],nextPath:0,roomTarget:null,face:(actor.face||0)+(vessel.rotation||0),homeX:point.x,homeY:point.y,power:0,nestId:'',calm:creatureSpec(actor.type).behavior!=='hunter',hidden:false,mood:'calm',weaponCooldown:0});
    actor.wander=actor.face;return true;
}
function releaseExteriorActors({creatures=true}={}){
    let released=0;
    for(const actor of creatures?[...world.enemies,...world.corpses]:world.corpses)if(!actor.inSpace&&!pointInsideShip(actor.x,actor.y)&&releaseActorToSpace(actor))released++;
    return released;
}
// Creatures that were attacking this hull resume their assault if it comes back beside them.
function resumeBoarding(){
    const vessel=currentVesselEntity();if(!vessel)return;
    for(const enemy of world.enemies){
        if(!enemy.inSpace||enemy.boards!==vessel.id)continue;
        const local=interiorPointFromGlobal(vessel,enemy),x=Math.floor(local.x/TILE),y=Math.floor(local.y/TILE);
        if(pointInsideShip(local.x,local.y)||isTerrainBlockedCell(x,y))continue;
        Object.assign(enemy,{x:local.x,y:local.y,inSpace:false,routeStyle:enemy.boardStyle==='breach'?'breach':'airlock',breached:false,mode:enemy.boardStyle==='breach'?'wall':'hunt',path:[],nextPath:0,targetId:'',roomTarget:null,hitAt:0,calm:false,hidden:false,face:enemy.face-(vessel.rotation||0),boards:undefined});
    }
}
function normalizeCorpsesForCurrentInterior(entity=currentVesselEntity()){
    if(!entity)return false;
    let changed=false;
    for(const corpse of [...world.corpses]){
        if(!corpse.inSpace)continue;
        const local=interiorPointFromGlobal(entity,{x:corpse.x,y:corpse.y});
        if(!pointInsideShip(local.x,local.y))continue;
        const duplicate=world.corpses.find(other=>other!==corpse&&!other.inSpace&&other.type===corpse.type&&dist(actorGlobalPoint(other),corpse)<18);
        if(duplicate){duplicate.amount=Math.max(duplicate.amount,corpse.amount);const index=world.corpses.indexOf(corpse);if(index>=0)world.corpses.splice(index,1);changed=true;continue;}
        if(collidesAt(local.x,local.y,8))continue;
        corpse.x=local.x;corpse.y=local.y;corpse.inSpace=false;changed=true;
    }
    return changed;
}
function migrateLegacySpatialActors() {
    const legacy=spatialWorld?.legacyActors;if(!legacy)return false;
    let changed=false;
    for(const saved of legacy.creatures||[]) {
        const duplicate=world.enemies.some(enemy=>!enemy.inSpace&&enemy.type===saved.type&&dist(actorGlobalPoint(enemy),saved)<20);
        if(duplicate)continue;
        world.enemies.push({...saved,id:world.nextEnemyId++,inSpace:true,roomId:'',routeStyle:'space',mode:'space',path:[],nextPath:0,targetId:'',roomTarget:null});changed=true;
    }
    for(const saved of legacy.corpses||[]) {
        const duplicate=world.corpses.some(corpse=>!corpse.inSpace&&corpse.type===saved.type&&dist(actorGlobalPoint(corpse),saved)<20);
        if(duplicate)continue;
        world.corpses.push({...saved,id:world.nextCorpseId++,inSpace:true});changed=true;
    }
    delete spatialWorld.legacyActors;
    return changed||(legacy.creatures?.length||0)>0||(legacy.corpses?.length||0)>0;
}
function vesselEntrance(entity) { return shipEntrancePosition(entity,shipModel(entity.model)); }
function vesselIsVisitable(entity) { return !!entity && entity.type==='wreck' && !!shipModel(entity.model).interiorBlueprint && entity.state?.visitable!==false; }
function vesselAirlockState(entity) { return entity?.id===exploration.currentVesselId ? world.airlock : entity?.state?.airlock; }
function airlockProblem(entity) {
    const state=vesselAirlockState(entity);
    if(!state||state.functional===false||state.hp<=0)return 'sas endommagé · réparation requise';
    if(state.powered===false)return 'sas hors tension · rétablissez l’alimentation';
    if(state.blocked===true)return 'porte du sas bloquée';
    if(entity?.type==='wreck'&&!vesselIsVisitable(entity))return 'épave condamnée · intérieur non accessible';
    return '';
}
function repairVesselAirlock(entity){
    const state=vesselAirlockState(entity);if(!state){toast('État du sas indisponible.');return;}
    if(entity.id===exploration.currentVesselId){const cost={a:8,b:3};if(!payCost(cost)){toast(missingCost(cost));return;}}
    else if(world.equipment.repairKits>0)world.equipment.repairKits--;
    else{toast('Kit de réparation requis pour cette épave.');return;}
    state.hp=state.maxHp||100;state.functional=true;state.powered=true;state.blocked=false;entity.condition='Sas réparé · entrée praticable';
    saveWorld();renderHud();toast(`${entity.name} · sas réparé.`);
}
function currentInnerEntryPoint() {
    const room=world.rooms['airlock-bay'];
    if(room)return {x:room.anchor.x*TILE,y:room.anchor.y*TILE};
    const inside=world.airlock.inside||{x:world.airlock.x+1,y:world.airlock.y};
    return centerOf(inside.x,inside.y);
}
function routeToAirlock(){
    const inside=world.airlock.inside||{x:world.airlock.x,y:world.airlock.y};
    world.player.path=[];world.player.waypoints=[];world.player.goal=null;
    routePlayer(centerOf(inside.x,inside.y),{kind:'airlock'});
}
function personalTransferState() {
    const p=world.player;
    return {equipment:world.equipment,health:p.health,shield:p.shield,oxygen:p.oxygen,carry:{a:playerInventory.a,b:playerInventory.b,researchCores:playerInventory.researchCores},lastDamage:p.lastDamage,contamination:p.contamination||0};
}
function applyPersonalTransfer(personal) {
    if(!personal)return;
    const p=world.player;world.equipment=personal.equipment;
    p.maxHealth=100+(world.equipment.armorLevel||0)*50;p.health=clamp(personal.health,p.maxHealth*.2,p.maxHealth);
    p.shieldMax=shieldCapacity(world.equipment);p.shield=clamp(personal.shield,0,p.shieldMax);
    p.oxygen=clamp(personal.oxygen,0,maxOxygen(world.equipment));
    const inventory=normalizePlayerInventory({a:personal.carry?.a,b:personal.carry?.b,fuel:playerInventory.fuel,researchCores:personal.carry?.researchCores},{},SAVED_CARRY);
    playerInventory.a=inventory.a;playerInventory.b=inventory.b;playerInventory.fuel=inventory.fuel;p.carry=playerInventory;
    p.lastDamage=Number.isFinite(personal.lastDamage)?personal.lastDamage:-99;p.contamination=personal.contamination||0;
}
// After going out, the ring does not swallow the player again by accident: the way out of a turned hull often lies opposite to
// the key still held, and the ring is only a step away. It takes the player back once they really left it, or when they
// clearly ask for it (E, the button, a click on the airlock). Nothing is shown.
const REENTRY_DELAY=1500;let wentOut=null;
function leftShip(entity){wentOut={at:performance.now(),vesselId:entity.id};}
function airlockResting(){return !!wentOut&&performance.now()-wentOut.at<REENTRY_DELAY;}
function airlockArmed(){
    if(!wentOut)return true;if(airlockResting())return false;
    const entity=spatialWorld.entities.find(item=>item.id===wentOut.vesselId),entrance=entity&&vesselEntrance(entity),aimed=entrance&&exploration.moveTarget&&dist(exploration.moveTarget,entrance)<60;
    if(entrance&&!aimed&&dist(exploration.position,entrance)<=90)return false;
    wentOut=null;return true;
}
function startAirlockSequence(direction, entity=currentVesselEntity()) {
    if(exploration.airlockSequence||dead||direction==='enter'&&airlockResting())return;
    if(direction==='exit'){
        if(!world.equipment.spaceSuit){toast('Sortie impossible : équipez une combinaison spatiale avant d’ouvrir le sas.');shopTab='suit';return;}
        const flight=entity?.primary?entity.state?.flight:null;
        if(flight&&Math.hypot(flight.velocity.x,flight.velocity.y)>5){toast('Sortie impossible en mouvement · stabilisez le vaisseau avant d’ouvrir le sas.');return;}
        const problem=airlockProblem(entity);if(problem){toast(`Sortie impossible : ${problem}.`);return;}
        const gate={x:(world.airlock.x+.5)*TILE,y:(world.airlock.y+.5)*TILE};
        if(dist(world.player,gate)>74){selectedDoor='airlock';routeToAirlock();return;}
        exploration.airlockSequence={direction,vesselId:entity.id,elapsed:0};world.airlock.innerDoorOpen=false;world.airlock.outerDoorOpen=false;
    }else{
        if(!world.equipment.spaceSuit){toast('Rentrée impossible : la combinaison doit rester opérationnelle.');return;}
        const entrance=vesselEntrance(entity),position=exploration.position;
        if(!entrance||dist(position,entrance)>78){toast('Approchez-vous du sas extérieur pour rentrer.');return;}
        const problem=airlockProblem(entity);if(problem){toast(`Entrée impossible : ${problem}.`);return;}
        exploration.airlockSequence={direction,vesselId:entity.id,elapsed:0};
        if(entity.id!==exploration.currentVesselId)entity.state.airlock.outerDoorOpen=true;
        else {world.airlock.outerDoorOpen=true;world.airlock.innerDoorOpen=false;}
    }
    exploration.moveTarget=null;exploration.velocity={x:0,y:0};world.player.path=[];world.player.waypoints=[];world.player.goal=null;selectedDoor='airlock';saveWorld();renderHud();
}
function finishAirlockSequence(sequence) {
    const entity=spatialWorld.entities.find(item=>item.id===sequence.vesselId);if(!entity){exploration.airlockSequence=null;return;}
    const personal=personalTransferState();
    if(sequence.direction==='exit'){
        world.airlock.innerDoorOpen=false;world.airlock.outerDoorOpen=false;releaseExteriorActors();beginShipTurn('exit',entity);
        const entrance=vesselEntrance(entity)||localInteriorToGlobal(entity,{x:world.airlock.outside.x-deckX(),y:world.airlock.outside.y-deckY()},SHIP_BLUEPRINTS[world.shipId]),outward=shipEntranceOutward(entity);
        exploration.returnPosition={vesselId:entity.id,x:entrance.x,y:entrance.y};
        // Some hulls go on past their airlock: step out beyond the plating, never inside it.
        let reach=48;const step=()=>({x:entrance.x+outward.x*reach,y:entrance.y+outward.y*reach});while(reach<140&&overlapsShipHull(entity,step(),PLAYER_RADIUS,shipModel(entity.model)))reach+=8;
        exploration.position=clearExteriorPoint(step());
        exploration.mode='space';leftShip(entity);exploration.currentVesselId=entity.id;exploration.lastEntryVesselId=entity.id;
        exploration.velocity={x:0,y:0};exploration.moveTarget=null;exploration.followCamera=true;
        centerExteriorCameraOnPlayer(exploration.position);
        document.body.classList.add('space-exterior-view');toast('Sas dépressurisé · vous êtes dans l’espace. Cliquez pour flotter, E près d’un sas pour entrer.');
    }else{
        beginShipTurn('enter',entity);
        if(entity.id!==exploration.currentVesselId){
            const spaceActors=detachSpaceActors();
            if(exploration.currentVesselId==='ship-primary')syncPrimaryShipState();
            else syncCurrentVesselState();
            const blueprintId=shipModel(entity.model).interiorBlueprint;
            const saved=entity.state?.interiorWorld;
            world=saved?.shipId===blueprintId?restoreWorld({world:saved}):makeWorld(blueprintId,{stock:{a:entity.state?.deposit?.alpha??entity.state?.resources?.alpha??0,b:entity.state?.deposit?.beta??entity.state?.resources?.beta??0,researchCores:entity.state?.deposit?.researchCores??entity.state?.resources?.researchCores??0}});
            const chartProgress=spatialWorld.entities.find(item=>item.primary)?.state?.progression;
            if(chartProgress)world.progression={...world.progression,...chartProgress,completedShips:[...new Set([...(world.progression.completedShips||[]),...(chartProgress.completedShips||[])])],discoveredShips:[...new Set([...(world.progression.discoveredShips||[]),...(chartProgress.discoveredShips||[])])],shipStates:{...(world.progression.shipStates||{}),...(chartProgress.shipStates||{})}};
            attachSpaceActors(spaceActors);
            rebuildGeometry();world.installationFixturesCache=null;
            exploration.currentVesselId=entity.id;
        }
        entity.state.airlock={...entity.state.airlock,outerDoorOpen:false,innerDoorOpen:true};
        world.airlock.outerDoorOpen=false;world.airlock.innerDoorOpen=true;
        const entry=currentInnerEntryPoint();
        if(collidesAt(entry.x,entry.y,PLAYER_RADIUS)){const safePoint=nearestValidRoomPoint(world.rooms['airlock-bay']||world.rooms.habitat,entry);if(safePoint){world.player.x=safePoint.x;world.player.y=safePoint.y;}}
        else {world.player.x=entry.x;world.player.y=entry.y;}
        world.player.path=[];world.player.waypoints=[];world.player.goal=null;
        applyPersonalTransfer(personal);
        releaseExteriorActors({creatures:false});resumeBoarding();
        world.airlock.outerDoorOpen=false;world.airlock.innerDoorOpen=false;
        exploration.mode='interior';exploration.velocity={x:0,y:0};exploration.moveTarget=null;exploration.followCamera=true;
        document.body.classList.remove('space-exterior-view');carryZoomInside();centerCamera();toast(`${entity.name} · sas refermé, vous êtes à bord.`);
    }
    exploration.airlockSequence=null;if(!shipTurn)sceneFade=.68;selectedDoor=null;saveWorld();renderHud();
}
function shipEntranceOutward(entity) {
    const entry=shipModel(entity.model).entry||{x:0,y:1},angle=entity.rotation||0,c=Math.cos(angle),s=Math.sin(angle),x=entry.x*c-entry.y*s,y=entry.x*s+entry.y*c,m=Math.hypot(x,y)||1;
    return {x:x/m,y:y/m};
}
function discoverExteriorPosition(){
    const {x:worldX,y:worldY}=exploration.position;
    const sectorX=Math.floor(worldX/160),sectorY=Math.floor(worldY/160);
    const radius=Math.max(SPACE_FOG_TILE_SIZE*4,(scannerActive()?SPACE_FOG_TILE_SIZE*13:SPACE_FOG_TILE_SIZE*8)*suitNow().sight);
    discoverArea(spatialWorld,worldX,worldY,radius,{id:`eva-survey-${sectorX}-${sectorY}`,name:world.equipment.resourceScanner?'Zone scannée · combinaison':'Zone explorée',identify:true,discoveredAt:Date.now()});
}
function transitionThroughHullBreach(){
    const p=world.player,cellX=Math.floor(p.x/TILE),cellY=Math.floor(p.y/TILE);
    if(!world.equipment.spaceSuit||pointInsideShip(p.x,p.y))return false;
    const breach=nearbyOpenHullBreach(cellX,cellY),vessel=currentVesselEntity();
    if(!breach||!vessel)return false;
    const projected=localInteriorToGlobal(vessel,{x:p.x/TILE-deckX(),y:p.y/TILE-deckY()},SHIP_BLUEPRINTS[world.shipId]);
    let dx=projected.x-vessel.x,dy=projected.y-vessel.y,length=Math.hypot(dx,dy);
    if(length<1){dx=breach.x+0.5-deckX();dy=breach.y+0.5-deckY();length=Math.hypot(dx,dy)||1;}
    dx/=length;dy/=length;
    let outside={...projected};
    for(let distance=24;distance<=240;distance+=24){
        const candidate={x:projected.x+dx*distance,y:projected.y+dy*distance};
        outside=candidate;
        if(!overlapsShipHull(vessel,candidate,PLAYER_RADIUS,shipModel(vessel.model)))break;
    }
    const openingGlobal=localInteriorToGlobal(vessel,{x:breach.x+0.5-deckX(),y:breach.y+0.5-deckY()},SHIP_BLUEPRINTS[world.shipId]);
    releaseExteriorActors();beginShipTurn('exit',vessel);
    p.x=(breach.x+.5)*TILE;p.y=(breach.y+.5)*TILE;p.path=[];p.waypoints=[];p.goal=null;
    exploration.returnPosition={vesselId:vessel.id,...(vesselEntrance(vessel)||openingGlobal)};
    outside=clearExteriorPoint(outside);exploration.position=outside;exploration.velocity={x:0,y:0};exploration.moveTarget=null;exploration.followCamera=true;
    exploration.currentVesselId=vessel.id;exploration.lastEntryVesselId=vessel.id;exploration.mode='space';leftShip(vessel);
    centerExteriorCameraOnPlayer(outside);
    document.body.classList.add('space-exterior-view');discoverExteriorPosition();
    toast('Brèche franchie · vous êtes dans l’espace. Rejoignez un sas pour rentrer.');saveWorld();renderHud();
    return true;
}
function recoverPlayerOutsideShipFloor(){
    if(dead||exploration.mode!=='interior')return false;
    const player=world.player;
    if(Number.isFinite(player.x)&&Number.isFinite(player.y)&&pointInsideShip(player.x,player.y))return false;
    const habitat=world.rooms.habitat,blueprint=SHIP_BLUEPRINTS[world.shipId],safePoint=nearestValidRoomPoint(habitat,Number.isFinite(player.x)&&Number.isFinite(player.y)?player:centerOf(blueprint.start.x,blueprint.start.y))||centerOf(blueprint.start.x,blueprint.start.y);
    player.path=[];player.waypoints=[];player.goal=null;
    const outsideLocalMap=!Number.isFinite(player.x)||!Number.isFinite(player.y)||player.x < -TILE||player.y < -TILE||player.x > (COLS+1)*TILE||player.y > (ROWS+1)*TILE;
    if(outsideLocalMap){
        standBesideCockpit();centerCamera();renderHud();saveWorld();toast('Position intérieure incohérente corrigée · retour au cockpit.');return true;
    }
    if(!world.equipment.spaceSuit){
        player.x=safePoint.x;player.y=safePoint.y;centerCamera();renderHud();saveWorld();toast('Vous étiez hors du sol du vaisseau · retour dans une salle sûre. Une combinaison est nécessaire pour sortir.');return true;
    }
    const vessel=currentVesselEntity();if(!vessel)return false;
    const boundary=nearestPolygonPoint(player.x/TILE,player.y/TILE,blueprint.hullPolygon)||{x:blueprint.start.x,y:blueprint.start.y};
    let outside=localInteriorToGlobal(vessel,{x:boundary.x-deckX(),y:boundary.y-deckY()},blueprint);
    if(!Number.isFinite(outside.x)||!Number.isFinite(outside.y))outside=vesselEntrance(vessel)||{x:vessel.x,y:vessel.y};
    let dx=outside.x-vessel.x,dy=outside.y-vessel.y,length=Math.hypot(dx,dy);
    if(length<1){const outward=shipEntranceOutward(vessel);dx=outward.x;dy=outward.y;length=1;}
    dx/=length;dy/=length;
    for(let distance=0;distance<=2400;distance+=24){
        const candidate={x:outside.x+dx*distance,y:outside.y+dy*distance};
        if(!overlapsShipHull(vessel,candidate,PLAYER_RADIUS,shipModel(vessel.model))){outside=candidate;break;}
        outside=candidate;
    }
    releaseExteriorActors();player.x=safePoint.x;player.y=safePoint.y;
    exploration.returnPosition={vesselId:vessel.id,...(vesselEntrance(vessel)||outside)};
    exploration.currentVesselId=vessel.id;exploration.lastEntryVesselId=vessel.id;exploration.mode='space';leftShip(vessel);exploration.position=outside;
    exploration.velocity={x:0,y:0};exploration.moveTarget=null;exploration.airlockSequence=null;exploration.followCamera=true;
    inSpaceMap=false;$('spaceMapPanel').hidden=true;document.body.classList.remove('space-map-view');spaceZoomAnchor=null;pausedBeforeSpaceMap=false;
    paused=false;$('pauseOverlay').hidden=true;document.body.classList.remove('flight-view');document.body.classList.add('space-exterior-view');
    centerExteriorCameraOnPlayer(outside);
    discoverExteriorPosition();centerCameraOnPlayer();renderHud();saveWorld();toast('Vous étiez hors du sol du vaisseau · passage automatique en EVA. Rejoignez le sas pour rentrer.');return true;
}
function recoverLegacyMisplacedEVA(){
    if(exploration.mode!=='space'||!world.equipment.spaceSuit)return false;
    const vessel=currentVesselEntity(),habitat=world.rooms.habitat,player=world.player;
    if(!vessel||!pointInRoom(player.x,player.y,habitat)||dist(player,centerOf(world.airlock.x,world.airlock.y))<220||dist(exploration.position,vessel)<1000)return false;
    standBesideCockpit();
    const flight=vessel.state?.flight;if(flight){flight.velocity={x:0,y:0};flight.engines='off';}
    exploration.mode='interior';exploration.currentVesselId=vessel.id;exploration.position={x:0,y:0};exploration.velocity={x:0,y:0};exploration.moveTarget=null;exploration.airlockSequence=null;exploration.followCamera=true;
    inSpaceMap=false;$('spaceMapPanel').hidden=true;pausedBeforeSpaceMap=false;paused=false;$('pauseOverlay').hidden=true;
    document.body.classList.remove('space-map-view','space-exterior-view','flight-view');spaceZoomAnchor=null;
    centerCamera();renderHud();saveWorld();toast('Retour spatial corrigé · vous êtes au cockpit de votre vaisseau.');return true;
}
function updateAirlockSequence(dt) {
    const sequence=exploration.airlockSequence;if(!sequence)return false;
    sequence.elapsed+=dt;
    const entity=spatialWorld.entities.find(item=>item.id===sequence.vesselId);
    const state=entity?.id===exploration.currentVesselId?world.airlock:entity?.state?.airlock;
    if(state){
        if(sequence.direction==='exit'){
            state.innerDoorOpen=false;
            state.outerDoorOpen=sequence.elapsed>=.8&&sequence.elapsed<1.45;
        }else{
            state.outerDoorOpen=sequence.elapsed<.7;
            state.innerDoorOpen=sequence.elapsed>=1&&sequence.elapsed<1.7;
        }
    }
    if(sequence.elapsed>=(sequence.direction==='exit'?1.55:1.7))finishAirlockSequence(sequence);
    airlockUiClock+=dt;if(airlockUiClock>.18){airlockUiClock=0;renderHud();}
    return true;
}

const loadedSave = startingNewCampaign ? null : load();
world = loadedSave ? restoreWorld(loadedSave) : makeWorld('starter',{stock:{a:4,b:2,researchCores:0}});
playerInventory = normalizePlayerInventory(loadedSave?.world?.playerInventory, world.player.carry, SAVED_CARRY);
world.player.carry = playerInventory;
playerMaterials = createMaterialBag(loadedSave?.world?.playerInventory?.materials);
spatialWorld = normalizeSpatialWorld(loadedSave?.world?.spatialWorld);
spatialIndex = createSpatialIndex(spatialWorld.entities);
driftEntities = spatialWorld.entities.filter(entity => entity.drift);
exploration = createExplorationState(loadedSave?.world?.exploration);
const loadedVessel = spatialWorld.entities.find(entity => entity.id === exploration.currentVesselId);
if(!spatialWorld.entities.some(entity=>entity.id===exploration.originVesselId))exploration.originVesselId='ship-primary';
if(exploration.returnPosition&&!spatialWorld.entities.some(entity=>entity.id===exploration.returnPosition.vesselId))exploration.returnPosition=null;
if (!loadedVessel || (exploration.currentVesselId !== 'ship-primary' && shipModel(loadedVessel.model).interiorBlueprint !== world.shipId)) {
    const primary=spatialWorld.entities.find(entity=>entity.primary),blueprintId=shipModel(primary?.model).interiorBlueprint||'refuge',saved=primary?.state?.interiorWorld;
    world=saved?.shipId===blueprintId?restoreWorld({world:saved}):makeWorld(blueprintId);
    world.player.carry = playerInventory;
    exploration.currentVesselId = 'ship-primary'; exploration.mode = 'interior'; exploration.position = { x: 0, y: 0 }; exploration.velocity = { x: 0, y: 0 };
}
if (exploration.mode === 'space' && !world.equipment.spaceSuit) {
    exploration.mode = 'interior'; exploration.airlockSequence = null; exploration.moveTarget = null;
}
if(exploration.mode==='space')document.body.classList.add('space-exterior-view');
if(exploration.mode==='flight')document.body.classList.add('flight-view');
oxygenWallClock = performance.now();
if(world.launchState){world.launchState=null;toast('Ancienne séquence de transit annulée · le pilotage libre est disponible au cockpit.');}
function rebuildGeometry() {
    wallMap.clear(); obstacleMap.clear();
    for (const w of world.walls) wallMap.set(cellKey(w.x, w.y), w);
}
rebuildGeometry();
migrateLegacyGeometry();
world.installationFixturesCache = null;
const migratedSpatialActors=migrateLegacySpatialActors();
const normalizedInteriorCorpses=migratedSpatialActors&&exploration.mode==='interior'&&normalizeCorpsesForCurrentInterior();
// Saves made before V14 kept remains lying outside in the ship's own frame: give them their world position.
const releasedActors=releaseExteriorActors({creatures:exploration.mode!=='interior'});
recoverPlayerFromInstallationUpdate();
recoverLegacyMisplacedEVA();
if(migratedSpatialActors||normalizedInteriorCorpses||releasedActors)saveWorld();

function installationFixtures() {
    if (!world) return [];
    if (world.installationFixturesCache) return world.installationFixturesCache;
    world.installationFixturesCache = [
        ...Object.values(world.systems).map(system => ({ ...INSTALLATION_FOOTPRINTS.system, kind: 'system', id: system.id, x: system.x, y: system.y })),
        ...world.turrets.map(turret => ({ ...INSTALLATION_FOOTPRINTS.turret, kind: 'turret', id: turret.id, x: turret.x, y: turret.y })),
        ...world.automation.stations.map(station => ({ ...INSTALLATION_FOOTPRINTS.station, kind: 'station', id: station.id, x: station.x, y: station.y })),
        ...world.externalShields.map(shield => ({ ...INSTALLATION_FOOTPRINTS.externalShield, kind: 'externalShield', id: shield.id, x: shield.x, y: shield.y }))
    ];
    return world.installationFixturesCache;
}
function fixtureBlocksCell(fixture, x, y, padding = 0) {
    const cx = (x + .5) * TILE, cy = (y + .5) * TILE;
    return Math.abs(cx - fixture.x) < fixture.halfW + padding && Math.abs(cy - fixture.y) < fixture.halfH + padding;
}
function circleHitsFixture(x, y, radius, fixture) {
    const qx = clamp(x, fixture.x - fixture.halfW, fixture.x + fixture.halfW);
    const qy = clamp(y, fixture.y - fixture.halfH, fixture.y + fixture.halfH);
    return (x - qx) ** 2 + (y - qy) ** 2 < radius ** 2;
}
function rectsOverlap(a, b, gap = 0) {
    return Math.abs(a.x - b.x) < a.halfW + b.halfW + gap && Math.abs(a.y - b.y) < a.halfH + b.halfH + gap;
}
function isTerrainBlockedCell(x, y) {
    if (x < 1 || y < 1 || x >= COLS - 1 || y >= ROWS - 1) return true;
    // The sas cell stays open; an unsuited player is still stopped outside the hull below.
    for (const room of Object.values(world.rooms)) if (!room.unlocked && (room.gates || []).some(g => g.x === x && g.y === y)) return true;
    const wall = wallMap.get(cellKey(x, y));
    return !!(wall && wall.hp > 0) || obstacleMap.has(cellKey(x, y));
}
function isBlockedCell(x, y) {
    return isTerrainBlockedCell(x, y) || installationFixtures().some(fixture => fixtureBlocksCell(fixture, x, y, PLAYER_RADIUS));
}
function isPlayerTerrainBlockedCell(x, y) {
    const beyondHull = !pointInPolygon(x + .5, y + .5, world.hullPolygon);
    const airlockCell = x === world.airlock.x && y === world.airlock.y;
    const openBreach = !!nearbyOpenHullBreach(x,y);
    return (beyondHull && !airlockCell && !openBreach) || isTerrainBlockedCell(x, y);
}
function nearbyOpenHullBreach(x,y) {
    if(!world.equipment.spaceSuit)return null;
    for(const [dx,dy] of [[0,0],[1,0],[-1,0],[0,1],[0,-1]]){
        const wall=wallMap.get(cellKey(x+dx,y+dy));
        if(wall?.kind==='hull'&&wall.hp<=0)return wall;
    }
    return null;
}
function isPlayerBlockedCell(x, y) {
    return isPlayerTerrainBlockedCell(x, y) || installationFixtures().some(fixture => fixtureBlocksCell(fixture, x, y, PLAYER_RADIUS));
}
function nearestOpenCell(x, y, radius = 6, actor = 'player') {
    x = clamp(Math.floor(x), 1, COLS - 2); y = clamp(Math.floor(y), 1, ROWS - 2);
    const blocked = actor === 'player' ? isPlayerBlockedCell : isBlockedCell;
    if (!blocked(x, y)) return { x, y };
    for (let r = 1; r <= radius; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
        if (!blocked(x + dx, y + dy)) return { x: x + dx, y: y + dy };
    }
    return centerCell(world.player.x, world.player.y);
}
function centerCell(x, y) { return { x: clamp(Math.floor(x / TILE), 1, COLS - 2), y: clamp(Math.floor(y / TILE), 1, ROWS - 2) }; }

class MinHeap {
    constructor() { this.data = []; }
    push(n) { const a = this.data; a.push(n); let i = a.length - 1; while (i) { const p = (i - 1) >> 1; if (a[p].f <= n.f) break; a[i] = a[p]; i = p; } a[i] = n; }
    pop() { const a = this.data, root = a[0], last = a.pop(); if (a.length) { let i = 0; while (true) { let c = i * 2 + 1; if (c >= a.length) break; if (c + 1 < a.length && a[c + 1].f < a[c].f) c++; if (a[c].f >= last.f) break; a[i] = a[c]; i = c; } a[i] = last; } return root; }
}
function findPath(start, goal, avoidInterior = false, actor = 'player') {
    const blocked = actor === 'player' ? isPlayerBlockedCell : isBlockedCell;
    const s = nearestOpenCell(start.x / TILE, start.y / TILE, 6, actor), g = nearestOpenCell(goal.x / TILE, goal.y / TILE, 6, actor);
    const idx = (x, y) => y * COLS + x, startI = idx(s.x, s.y), goalI = idx(g.x, g.y);
    const goalCellX = Math.floor(goal.x / TILE), goalCellY = Math.floor(goal.y / TILE);
    const endpoint = goalCellX === g.x && goalCellY === g.y && !blocked(g.x, g.y) ? { x: goal.x, y: goal.y } : centerOf(g.x, g.y);
    if (startI === goalI) return [endpoint];
    const size = COLS * ROWS, costs = new Float32Array(size); costs.fill(Infinity); costs[startI] = 0;
    const prev = new Int32Array(size); prev.fill(-1); const closed = new Uint8Array(size), heap = new MinHeap();
    const h = (x, y) => Math.abs(x - g.x) + Math.abs(y - g.y);
    heap.push({ i: startI, x: s.x, y: s.y, f: h(s.x, s.y) });
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    let loops = 0;
    while (heap.data.length && loops++ < size) {
        const cur = heap.pop(); if (closed[cur.i]) continue; closed[cur.i] = 1;
        if (cur.i === goalI) break;
        for (const [dx, dy] of dirs) {
            const x = cur.x + dx, y = cur.y + dy, ni = idx(x, y);
            if (x < 1 || y < 1 || x >= COLS - 1 || y >= ROWS - 1 || closed[ni] || (ni !== goalI && blocked(x, y)) || (avoidInterior && pointInsideShip((x+.5)*TILE,(y+.5)*TILE))) continue;
            const cost = costs[cur.i] + 1;
            if (cost >= costs[ni]) continue;
            costs[ni] = cost; prev[ni] = cur.i; heap.push({ i: ni, x, y, f: cost + h(x, y) });
        }
    }
    if (prev[goalI] < 0) return [];
    const result = []; let at = goalI;
    while (at !== startI && at >= 0) { const x = at % COLS, y = Math.floor(at / COLS); result.push(centerOf(x, y)); at = prev[at]; }
    result.reverse();
    if (result.length) result[result.length - 1] = endpoint;
    return result;
}

function routePlayer(target, goal) {
    const p = world.player;
    if (p.waypoints.length >= 100) { toast('La file de déplacement est pleine.'); return; }
    camera.followPlayer = true; document.body.classList.remove('camera-free-view');
    const landing = nearestOpenCell(target.x / TILE, target.y / TILE, 2), destination = centerOf(landing.x, landing.y);
    p.waypoints.push({ x: destination.x, y: destination.y, goal: goal || { kind: 'move' } });
    if (p.waypoints.length === 1) beginNextWaypoint();
}
function beginNextWaypoint() {
    const p = world.player, waypoint = p.waypoints[0];
    if (!waypoint) { p.path = []; p.goal = null; return; }
    p.goal = waypoint.goal || { kind: 'move' };
    p.path = findPath(p, waypoint);
    if (!p.path.length && dist(p, waypoint) > 24) {
        p.waypoints.shift(); p.goal = null; toast('Cette destination est inaccessible.'); beginNextWaypoint();
    }
}
function finishWaypoint() {
    const p = world.player, completed = p.waypoints.shift();
    p.path = []; p.goal = null;
    if (completed?.goal?.kind === 'storage' && p.carry.a + p.carry.b + (p.carry.researchCores||0)) deposit();
    if(completed?.goal?.kind==='cache'){selectedCache=completed.goal.id;const cache=interiorCache(completed.goal.id);if(cache&&!cache.state.opened&&!cache.state.locked)useCache(cache.id);}
    if(completed?.goal?.kind==='airlock'){startAirlockSequence('exit');return;}
    beginNextWaypoint();
}
function settleWaypoints() {
    const p = world.player;
    let guard = 0;
    while (p.waypoints.length && guard++ < 100) {
        const current = p.waypoints[0];
        const atDepot = current.goal?.kind === 'storage' && dist(p, depotPosition()) < 56;
        const arrived = !p.path.length && dist(p, current) < TILE * .8;
        if (atDepot || arrived) { finishWaypoint(); continue; }
        if (!p.path.length) beginNextWaypoint();
        break;
    }
}
function wallApproach(wall, from, exteriorOnly = false) {
    const dirs = [[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dy]) => ({ x: wall.x + dx, y: wall.y + dy }));
    const options = dirs.filter(p => !isBlockedCell(p.x, p.y) && (!exteriorOnly || !pointInsideShip((p.x+.5)*TILE,(p.y+.5)*TILE))).sort((a,b) => Math.hypot((a.x+.5)*TILE-from.x,(a.y+.5)*TILE-from.y)-Math.hypot((b.x+.5)*TILE-from.x,(b.y+.5)*TILE-from.y));
    return options.length ? centerOf(options[0].x, options[0].y) : centerOf(wall.x, wall.y);
}

function resize() {
    const rect = canvas.getBoundingClientRect(); viewW = rect.width; viewH = rect.height; dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(viewW * dpr); canvas.height = Math.round(viewH * dpr);
    if(!spaceFogCanvas){spaceFogCanvas=document.createElement('canvas');spaceFogContext=spaceFogCanvas.getContext('2d');}
    if (!camera.x) { camera.x = world.player.x; camera.y = world.player.y; }
    clampCamera();
}
new ResizeObserver(resize).observe(canvas); resize();

function clampCamera() {
    camera.x = clamp(camera.x, -50_000_000, 50_000_000);
    camera.y = clamp(camera.y, -50_000_000, 50_000_000);
}
function screenToWorld(sx, sy) { return { x: camera.x + (sx - viewW / 2) / camera.zoom, y: camera.y + (sy - viewH / 2) / camera.zoom }; }
function setZoom(zoom) {
    camera.targetZoom = clamp(zoom, SPACE_ZOOM_LIMITS.min, 1.85);
}
function centerCamera() { camera.followPlayer = true; document.body.classList.remove('camera-free-view'); camera.x = world.player.x; camera.y = world.player.y; clampCamera(); }
function focusCameraAt(x, y) { camera.followPlayer = false; document.body.classList.add('camera-free-view'); camera.x = x; camera.y = y; clampCamera(); }
function mapCamera() { return spatialWorld.camera; }
/** Outside, the hull keeps on screen exactly the size it had from inside: the two zooms differ only by the scale of the drawing. */
function centerExteriorCameraOnPlayer(position=exploration.position){
    const current=mapCamera(),scale=Math.max(.01,hullScale()),fit=zoom=>clamp(zoom/scale,SPACE_ZOOM_LIMITS.min,SPACE_ZOOM_LIMITS.max);
    current.x=position.x;current.y=position.y;current.zoom=fit(camera.zoom);current.targetZoom=fit(camera.targetZoom||camera.zoom);spaceZoomAnchor=null;
}
/** The way back: same size at the door, then the view eases closer when the deck would be too small to read. */
function carryZoomInside(){
    const current=mapCamera(),scale=hullScale(),readable=Math.min(.5,camera.targetZoom||.5);
    camera.zoom=clamp(current.zoom*scale,SPACE_ZOOM_LIMITS.min,1.85);camera.targetZoom=clamp(current.targetZoom*scale,readable,1.85);
}
function mapScreenToWorld(sx,sy) { return spaceScreenToWorld({x:sx,y:sy},mapCamera(),viewW,viewH); }
function clampMapCamera() {
    const current=mapCamera();current.x=clamp(current.x,-50_000_000,50_000_000);current.y=clamp(current.y,-50_000_000,50_000_000);
    if(isInExterior()&&exploration.followCamera&&!inSpaceMap){current.x=exploration.position.x;current.y=exploration.position.y;}
    if(isPiloting()&&exploration.followCamera){const ship=pilotShipEntity();if(ship){current.x=ship.x;current.y=ship.y;}}
}
function setMapZoom(zoom,sx=viewW/2,sy=viewH/2) {
    mapMove=null;
    const current=mapCamera(),anchor=mapScreenToWorld(sx,sy);
    current.targetZoom=clamp(zoom,SPACE_ZOOM_LIMITS.min,SPACE_ZOOM_LIMITS.max);
    spaceZoomAnchor={screenX:sx,screenY:sy,worldX:anchor.x,worldY:anchor.y};
}
function setActiveZoom(zoom,sx=viewW/2,sy=viewH/2) { if(inSpaceMap||isInExterior()||isPiloting())setMapZoom(zoom,sx,sy);else setZoom(zoom); }
function setSpaceMapMode(enabled) {
    if(enabled===inSpaceMap||dead)return;
    if(enabled){
        pausedBeforeSpaceMap=paused;paused=!(isInExterior()||isPiloting());inSpaceMap=true;stopSpaceActivity();$('spaceMapPanel').hidden=false;document.body.classList.add('space-map-view');
        const current=mapCamera();if(!Number.isFinite(current.targetZoom))current.targetZoom=.19;
        mapReturnZoom=current.targetZoom;
        if(!current.zoom)current.zoom=current.targetZoom;
        mapMove=null;placeCache.at=-1;syncPrimaryShipState();renderSpaceMapPanel();saveWorld();
    }else{
        mapMove=null;inSpaceMap=false;
        // Back to the traveller, at the zoom used before the chart was opened.
        if(isInExterior()||isPiloting()){const current=mapCamera();current.zoom=current.targetZoom=clamp(mapReturnZoom,SPACE_ZOOM_LIMITS.min,SPACE_ZOOM_LIMITS.max);centerCameraOnPlayer();}
        $('spaceMapPanel').hidden=true;document.body.classList.remove('space-map-view');spaceZoomAnchor=null;paused=pausedBeforeSpaceMap;
        $('pauseOverlay').hidden=!paused;saveWorld();
    }
}
/** The chart keeps the target in the part of the screen the panel leaves free. */
function mapFreeArea(){
    const panel=inSpaceMap&&$('spaceMapPanel').getBoundingClientRect();if(!panel||!panel.width)return {left:0,right:viewW,top:72,bottom:viewH};
    return panel.width<viewW*.62?{left:0,right:panel.left,top:72,bottom:viewH}:{left:0,right:viewW,top:62,bottom:Math.max(150,panel.top)};
}
/** Smooth camera travel: it never moves the suit or a ship, and any drag, wheel or key takes over at once. */
function moveMapTo(x,y,zoom=mapCamera().targetZoom,{follow=false}={}){
    const current=mapCamera(),area=mapFreeArea(),goal=clamp(zoom,SPACE_ZOOM_LIMITS.min,SPACE_ZOOM_LIMITS.max),toX=x+(viewW/2-(area.left+area.right)/2)/goal,toY=y+(viewH/2-(area.top+area.bottom)/2)/goal;
    spaceZoomAnchor=null;if(isPiloting()||isInExterior())exploration.followCamera=false;
    const span=Math.hypot(toX-current.x,toY-current.y),seen=Math.max(viewW,viewH)/Math.min(current.zoom,goal),dip=clamp(Math.log(Math.max(1,span/seen*1.15)),0,5);
    if(!inSpaceMap||matchMedia('(prefers-reduced-motion: reduce)').matches||span*current.zoom<1&&Math.abs(goal-current.zoom)<.0005){current.x=toX;current.y=toY;current.zoom=current.targetZoom=goal;mapMove=null;if(follow)exploration.followCamera=true;return;}
    mapMove={x:current.x,y:current.y,zoom:current.zoom,toX,toY,toZoom:goal,dip,clock:0,duration:clamp(.45+dip*.28+Math.abs(Math.log(goal/current.zoom))*.08,.45,1.5),follow};
}
function tickMapMove(dt){
    const move=mapMove;if(!move)return false;const current=mapCamera();move.clock=Math.min(move.duration,move.clock+dt);const u=move.clock/move.duration,k=u<.5?4*u*u*u:1-(-2*u+2)**3/2;
    current.zoom=current.targetZoom=clamp(Math.exp(Math.log(move.zoom)+(Math.log(move.toZoom)-Math.log(move.zoom))*k-move.dip*Math.sin(Math.PI*k)),SPACE_ZOOM_LIMITS.min,SPACE_ZOOM_LIMITS.max);current.x=move.x+(move.toX-move.x)*k;current.y=move.y+(move.toY-move.y)*k;
    if(u>=1){mapMove=null;if(move.follow)exploration.followCamera=true;}return true;
}
const entityZoom=entity=>clamp(Math.min(viewW,viewH)*.2/Math.max(entity.width,entity.height,90),.09,.62);
function centerSpaceMapOnPrimary(){const primary=pilotShipEntity();if(primary)moveMapTo(primary.x,primary.y,entityZoom(primary),{follow:isPiloting()});}
function centerSpaceMapOnCharacter(){const point=currentPlayerGlobalPosition();moveMapTo(point.x,point.y,Math.max(.24,Math.min(.5,mapCamera().targetZoom)),{follow:isPiloting()});}
function centerSpaceMapOnVessel(){const vessel=currentVesselEntity();if(vessel)moveMapTo(vessel.x,vessel.y,entityZoom(vessel),{follow:isPiloting()});}
function fitKnownSpaceMap(){
    const bounds=knownWorldBounds(spatialWorld,500),area=mapFreeArea(),width=Math.max(1,bounds.right-bounds.left),height=Math.max(1,bounds.bottom-bounds.top);
    moveMapTo((bounds.left+bounds.right)/2,(bounds.top+bounds.bottom)/2,Math.min((area.right-area.left-60)/width,(area.bottom-area.top-70)/height));
}
// -- Known places: the list, the card and the markers read the same live objects.
function knownPlaces(){
    if(placeCache.at>=0&&Math.abs(mapClock-placeCache.at)<.3)return placeCache.list;
    placeCache={at:mapClock,list:listPlaces(spatialWorld,{blueprintOf:entity=>shipModel(entity.model).interiorBlueprint,liveCaches:world.caches,currentVesselId:exploration.currentVesselId})};return placeCache.list;
}
const selectedPlaceId=()=>selectedRegionId||selectedHazardId||selectedSpaceEntityId;
const placeName=place=>place.known&&place.name?t(place.name):t(place.kind==='entity'?'Signal spatial inconnu':'Signal non identifié');
const placeTypeLabel=place=>t(!place.known?PLACE_TYPES.signal.label:place.kind==='region'?ENVIRONMENTS[place.region.environment]?.name||regionKind(place.region).name:place.type==='wreck'||place.type==='ship'?place.entity.className||PLACE_TYPES[place.type].label:PLACE_TYPES[place.type].label);
function selectPlace(id,center=true){
    const place=knownPlaces().find(item=>item.id===id);if(!place)return false;
    selectedRegionId=place.kind==='region'?id:null;selectedHazardId=place.kind==='hazard'?id:null;selectedSpaceEntityId=place.kind==='entity'?id:null;
    if(center)centerOnPlace(place);$('spaceMapPanel').classList.add('has-selection');renderSpaceMapPanel();return true;
}
function centerOnPlace(place){moveMapTo(place.x,place.y,place.kind==='entity'?entityZoom(place.entity):clamp(Math.min(viewW,viewH)*.34/place.radius,SPACE_ZOOM_LIMITS.min,.5));}
function cyclePlace(step){
    const list=filterPlaces(knownPlaces(),mapFilter,currentPlayerGlobalPosition());if(!list.length){toast('Aucun lieu connu dans cette catégorie.');return;}
    const index=list.findIndex(place=>place.id===selectedPlaceId());selectPlace(list[index<0?(step>0?0:list.length-1):(index+step+list.length)%list.length].id);
}
function clearPlaceSelection(){selectedRegionId=selectedHazardId=selectedSpaceEntityId=null;$('spaceMapPanel').classList.remove('has-selection');}
function formatWorldCoordinate(value) { return new Intl.NumberFormat(currentLanguage==='FR'?'fr-CH':currentLanguage==='DE'?'de-CH':'en-GB',{maximumFractionDigits:0}).format(Math.round(value)); }
function renderSpaceMapPanel() {
    if(!spatialWorld)return;
    const sectors=spatialWorld.discovery.zones.filter(zone=>zone.known),sectorCount=$('spaceMapSectorCount');sectorCount.textContent=String(sectors.length);
    const latestEvent=spatialWorld.discovery.events.at(-1);
    $('spaceMapScanStatus').textContent=latestEvent?t(latestEvent.title):t(sectors.at(-1)?.name||'Aucun secteur cartographié');
    $('spaceMapEventLog').textContent=latestEvent?`${t(latestEvent.title)} · ${t(latestEvent.result)} · ${t(latestEvent.status==='completed'?'Résolu':'À explorer')}`:t('Aucune découverte enregistrée.');
    const button=$('spaceMapScan'),sectorScan=spatialWorld.discovery.scanIndex<SPATIAL_SCAN_COUNT,available=sectorScan||undetectedRegionCount(spatialWorld)>0;button.disabled=!available;
    button.querySelector('span').textContent=t(sectorScan?'Balayage du secteur':available?'Balayage longue portée':'Balayage terminé');
    $('zoomLabel').textContent=`${Math.round(mapCamera().zoom*100)}%`;
    const places=knownPlaces(),place=places.find(item=>item.id===selectedPlaceId());if(!place&&(selectedRegionId||selectedHazardId))clearPlaceSelection();
    renderPlaceList(places);$('spaceMapPanel').classList.toggle('has-selection',!!place);
    const vessel=$('spaceMapVessel');if(vessel)vessel.disabled=!currentVesselEntity();
    renderPlaceCard(place);
}
function renderPlaceList(places){
    const list=$('spaceMapRegions');if(!list)return;const point=currentPlayerGlobalPosition(),shown=filterPlaces(places,mapFilter,point),selected=selectedPlaceId();
    const filters=$('spaceMapFilters');
    if(filters){const signature=`${mapFilter}|${Object.entries(PLACE_FILTERS).map(([,filter])=>places.filter(filter.test).length)}`;if(filters.dataset.signature!==signature){filters.dataset.signature=signature;filters.innerHTML=Object.entries(PLACE_FILTERS).map(([id,filter])=>`<button type="button" data-filter="${id}" aria-pressed="${id===mapFilter}">${t(filter.label)}<b>${places.filter(filter.test).length}</b></button>`).join('');}}
    const index=shown.findIndex(place=>place.id===selected),cycle=$('spaceMapCycle');if(cycle)cycle.textContent=`${t(PLACE_FILTERS[mapFilter].label)} · ${index<0?'–':index+1} / ${shown.length}`;
    const rows=shown.slice(0,80),signature=`${mapFilter}|${selected}|${rows.map(place=>`${place.id}${place.status}${Math.round(placeDistance(place,point)/120)}`)}`;if(list.dataset.signature===signature)return;list.dataset.signature=signature;
    $('spaceMapRegionCount').textContent=String(shown.length);const top=list.scrollTop;
    list.innerHTML=rows.length?rows.map(place=>`<button type="button" class="region-row${place.id===selected?' active':''}" data-place="${place.id}" style="--region:${place.tint}"><span>${place.locked?'🔒':place.icon}</span><div><b>${placeName(place)}</b><small><em class="place-status" data-status="${place.status}">${t(PLACE_STATUS[place.status])}</em> · ${place.known?`${placeTypeLabel(place)} · `:''}${formatWorldCoordinate(placeDistance(place,point))} u</small></div>${place.danger?dangerPips(place.danger):''}</button>`).join(''):`<p>${t(mapFilter==='all'?'Aucun lieu connu. Explorez ou lancez un balayage.':'Aucun lieu connu dans cette catégorie.')}</p>`;
    list.scrollTop=top;
}
const PROTECTIONS={
    filter:{name:'Filtre anti-contamination',level:()=>world.equipment.filterLevel||0,max:2},visor:{name:'Scanner ou visière spectrale',level:()=>world.equipment.visorModule>0?2:world.equipment.resourceScannerOwned?1:0,max:2},insulator:{name:'Isolant diélectrique',level:()=>world.equipment.insulatorModule>0?1:0,max:1},
    seal:{name:'Joints renforcés',level:()=>world.equipment.sealModule>0?1:0,max:1},armor:{name:'Combinaison renforcée',level:()=>world.equipment.armorLevel||0,max:2},hull:{name:'Blindage de coque',level:()=>shipHullLevel(),max:3},surge:{name:'Parasurtenseur',level:()=>shipFitted('surgeArrestor')?1:0,max:1}
};
const shipInterior=()=>exploration.currentVesselId==='ship-primary'?world:pilotShipEntity()?.state?.interiorWorld||{};
const shipHullLevel=()=>shipInterior().hullLevel||0,shipFitted=field=>!!shipInterior()[field];
/** What the trip costs from where the player stands: oxygen on foot, fuel at the controls. */
function travelNote(place){
    const distance=placeDistance(place,currentPlayerGlobalPosition());if(distance<60)return {text:t('Vous y êtes.'),bad:false};
    if(isInExterior()){const seconds=distance/EVA_LIMITS.speed*1.1,left=world.player.oxygen/oxygenRate();return {text:tf('≈ {time} en combinaison · autonomie {left}',{time:oxygenSecondsLabel(seconds),left:oxygenSecondsLabel(left)}),bad:seconds*2>left};}
    const flight=pilotFlightState(),fuel=Math.ceil(tripFuel(distance,flightTuning(flight)));
    return {text:tf('≈ {n} carburant · réservoir {fuel} / {max}',{n:fuel,fuel:Math.floor(flight?.fuel||0),max:Math.floor(flight?.capacity||0)}),bad:fuel*2>(flight?.fuel||0)};
}
function resourceSummary(known){
    const parts=MATERIAL_IDS.filter(id=>known.materials[id]).sort((a,b)=>known.materials[b]-known.materials[a]).slice(0,4).map(id=>`${known.materials[id]} ${t(MATERIALS[id].name)}`);
    if(known.containers)parts.push(tf(known.locked?'{n} conteneur(s), dont {locked} verrouillé(s)':'{n} conteneur(s)',{n:known.containers,locked:known.locked}));if(known.fuel)parts.push(`${known.fuel} ${t('carburant')}`);if(known.unscanned)parts.push(tf('{n} objet(s) à analyser',{n:known.unscanned}));
    return parts.join(' · ')||t('Rien de repéré pour l’instant');
}
function placeFacts(place){
    const facts=[],travel=travelNote(place),add=(label,value,wide=false,bad=false)=>facts.push([label,value,wide,bad]);
    add('Distance',`${formatWorldCoordinate(placeDistance(place,currentPlayerGlobalPosition()))} u`);add('Position X/Y',`${formatWorldCoordinate(place.x)} / ${formatWorldCoordinate(place.y)}`);add('Trajet',travel.text,true,travel.bad);
    if(place.kind==='region'&&place.known){
        const region=place.region,kind=regionKind(region),progress=regionProgress(spatialWorld,region.id),fauna=[...new Set([...regionNests(region),...regionSpawns(region)].map(([id])=>id))],seen=fauna.filter(id=>spatialWorld.bestiary[id]).map(id=>t(creatureSpec(id).name)),nests=(spatialWorld.nests[region.id]||[]).length;
        add('Objets repérés',`${progress.found} / ${progress.total}`);add('Déjà vidés',String(progress.spent));add('Matériaux probables',kind.materials.map(id=>t(MATERIALS[id].name)).join(', '),true);add('Ressources connues',resourceSummary(knownResources(spatialWorld,region.id)),true);
        add('Faune',`${seen.join(', ')||t('non identifiée')}${seen.length&&seen.length<fauna.length?' + ?':''}`,true);if(nests)add('Nids éliminés',`${spatialWorld.regions[region.id].cleared.length} / ${nests}`);
    }
    if(place.kind==='entity'&&place.known){
        const entity=place.entity,salvage=place.type==='wreck'?entity.state?.salvage:entity.state?.resources;
        if(place.type==='ship'&&entity.state?.flight)add('Réservoir',`${Math.floor(entity.state.flight.fuel)} / ${Math.floor(entity.state.flight.capacity)}`);
        if(place.type==='wreck'){const problem=!vesselIsVisitable(entity);add('Accès',t(problem?'Sas condamné':place.status==='identified'?'Intérieur jamais visité':'Intérieur déjà visité'));if(place.lockers)add('Casiers à fouiller',String(place.lockers));}
        if(salvage&&(salvage.alpha||salvage.beta||salvage.fuel||salvage.researchCores))add('Récupérable',containerLabel({...salvage,materials:{},items:{}}),true);
        for(const [label,value] of entityContentFacts(entity))add(label,value,true);
        if(entity.regionId)add('Région',t(regionById(entity.regionId).name),true);
    }
    return facts;
}
function renderPlaceCard(place){
    const badges=$('spaceMapBadges'),centerButton=$('spaceMapCenter'),adoptButton=$('adoptShipButton');renderTrackButton(place&&place.type!=='ship'?{id:place.id,kind:place.kind==='region'?'region':'entity',x:place.x,y:place.y}:null);
    if(centerButton)centerButton.hidden=!place;
    if(!place){
        adoptButton.hidden=true;if(badges)badges.innerHTML='';$('spaceMapEntityIcon').textContent='⌖';$('spaceMapEntityType').textContent=t('AUCUN LIEU SÉLECTIONNÉ');$('spaceMapEntityName').textContent=t('Choisissez un lieu');
        $('spaceMapEntityDescription').textContent=t('Touchez un symbole de la carte ou une ligne de la liste. Seuls les lieux découverts apparaissent.');$('spaceMapEntityFacts').replaceChildren();return;
    }
    const environment=place.kind==='region'&&place.known?ENVIRONMENTS[place.region.environment]:null,entity=place.entity;
    $('spaceMapSelection').style.setProperty('--region',place.tint);$('spaceMapEntityIcon').textContent=place.locked?'🔒':place.icon;$('spaceMapEntityType').textContent=placeTypeLabel(place).toUpperCase();$('spaceMapEntityName').textContent=placeName(place);
    $('spaceMapEntityDescription').textContent=!place.known?t('Un écho a été capté. Approchez-vous en vaisseau ou en combinaison pour en connaître la nature.'):place.kind==='region'?`${t(regionKind(place.region).summary)}${environment?.harmful?` ${t(environment.summary)}`:''}`:place.kind==='hazard'?t('Atmosphère toxique autour d’une épave militaire : oxygène consommé plus vite et contamination progressive.'):entity.state?.kind==='discovery'?t(entity.state.opened?DISCOVERIES[entity.state.discovery].benefit:'Une signature unique, jamais répertoriée. Analysez-la pour comprendre son intérêt.'):t(entity.condition||'Objet cartographié dans le secteur.');
    if(badges){
        const list=[`<em class="place-status" data-status="${place.status}">${t(PLACE_STATUS[place.status])}</em>`];if(place.danger)list.push(`<span class="place-danger">${dangerPips(place.danger)} ${tf('Danger {n} / 5',{n:place.danger})}</span>`);
        for(const effect of environmentEffects(place.kind==='region'&&place.known?place.region.environment:''))list.push(`<span>${t(effect)}</span>`);
        for(const id of environment?.protections||(place.kind==='hazard'?['filter']:[])){const item=PROTECTIONS[id],level=item.level();list.push(`<span class="${level>=item.max?'good':level?'part':'miss'}">${level?'✓':'✗'} ${t(item.name)}${item.max>1?` ${level}/${item.max}`:''}</span>`);}
        const html=list.join('');if(badges.dataset.signature!==html){badges.dataset.signature=html;badges.innerHTML=html;}
    }
    $('spaceMapEntityFacts').replaceChildren(...placeFacts(place).map(([label,value,wide,bad])=>{const row=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');if(wide)row.className='wide';if(bad)dd.className='bad';dt.textContent=t(label);dd.textContent=value;row.append(dt,dd);return row;}));
    const aboard=!!entity&&entity.id===exploration.currentVesselId&&exploration.mode==='interior'&&world.shipId===shipModel(entity.model).interiorBlueprint;
    adoptButton.hidden=!entity||entity.primary||entity.type!=='wreck'||!aboard;adoptButton.textContent=t('Adopter ce vaisseau');adoptButton.disabled=!shipReadiness().ready;
    adoptButton.title=adoptButton.disabled?t('Réparez et sécurisez tous les systèmes requis avant de l’adopter.'):'';
}
function adoptCurrentShip(){
    const target=currentVesselEntity(),former=spatialWorld.entities.find(entity=>entity.primary);
    if(dead||exploration.mode!=='interior'||!target||target.primary||target.type!=='wreck'||!former){toast('Entrez dans une épave et réparez-la avant de l’adopter.');return;}
    if(!shipReadiness().ready){toast('Adoption impossible : réparez les systèmes obligatoires et sécurisez les salles.');renderSpaceMapPanel();return;}
    const blueprint=shipModel(target.model);
    if(!blueprint?.interiorBlueprint||blueprint.interiorBlueprint!==world.shipId){toast('Intérieur du vaisseau indisponible.');return;}
    syncCurrentVesselState();
    const adopted=adoptSpatialVessel(spatialWorld,target.id);if(!adopted){toast('Adoption impossible : ce vaisseau n’est pas visitable.');return;}
    const formerName=adopted.formerName,adoptedTarget=adopted.target;
    adoptedTarget.state={...adoptedTarget.state,visitable:true,airlock:{...adoptedTarget.state?.airlock,...world.airlock},interiorWorld:snapshotInteriorWorld()};
    const previousShipId=adopted.former.state?.shipId||shipModel(adopted.former.model).interiorBlueprint;
    world.progression.completedShips=[...new Set([...(world.progression.completedShips||[]),previousShipId].filter(Boolean))];
    world.progression.discoveredShips=[...new Set([...(world.progression.discoveredShips||[]),world.shipId].filter(Boolean))];world.progression.currentShip=world.shipId;
    spatialWorld.primaryShipId='ship-primary';exploration.currentVesselId='ship-primary';exploration.originVesselId='ship-primary';exploration.lastEntryVesselId='ship-primary';exploration.mode='interior';
    syncPrimaryShipState();inSpaceMap=false;$('spaceMapPanel').hidden=true;document.body.classList.remove('space-map-view');spaceZoomAnchor=null;
    selectedSpaceEntityId='ship-primary';centerCamera();saveWorld();renderHud();toast(`${world.shipName} adopté · ${formerName} reste visitable à sa position.`);
}
function scanSpaceSector() {
    const sector=revealNextSector(spatialWorld);
    if(!sector&&undetectedRegionCount(spatialWorld)){const region=detectNextRegion(spatialWorld,currentPlayerGlobalPosition(),Date.now());if(region){placeCache.at=-1;selectPlace(region.id);toast(t('Signal lointain détecté · une région inconnue apparaît sur la carte.'));saveWorld();return;}}
    if(!sector){toast('Tous les secteurs prévus ont été cartographiés.');renderSpaceMapPanel();return;}
    placeCache.at=-1;moveMapTo(sector.x,sector.y,.14);
    const nearby=spatialWorld.entities.filter(entity=>entity.discovered&&Math.hypot(entity.x-sector.x,entity.y-sector.y)<=sector.radius);
    const landmark=nearby.find(entity=>entity.type==='wreck'||entity.type==='structure');if(landmark)selectPlace(landmark.id,false);
    toast(`${t(sector.title)} · ${t(sector.result)}`);renderSpaceMapPanel();saveWorld();
}

/** Good news, warning or failure, read from the original sentence unless the caller knows better. */
function toastTone(message){
    const text=String(message);
    if(/^⚠|brèche|collision|dégâts|endommag|perdu|perdus|explos|critique|surtension|vide ·|abîm/i.test(text))return 'bad';
    if(/insuffisant|impossible|faible|manque|contamin|danger|obstru|bloqu|plein|occupé|éloign|requis|annul|interromp|il faut|condamné/i.test(text))return 'warn';
    if(/sécuris|réparé|récupér|déposé|adopté|ajouté|installé|amélior|restaur|débloqu|éliminé|fabriqué|validé|renforc|découverte|utilisé|décontamin|opérationnel|identifié/i.test(text))return 'good';
    return '';
}
function toast(message, seconds = 2.4, tone = toastTone(message)) {
    const el = $('toast'); el.textContent = t(message); el.dataset.tone = tone; el.classList.add('show'); toastTimer = Math.max(seconds, Math.min(4.4, el.textContent.length * .034));
}
function ageToast(dt) { if (toastTimer <= 0) return; toastTimer = Math.max(0, toastTimer - dt); if (!toastTimer) $('toast').classList.remove('show'); }
/** The colour of an action says what it does: stop, repair or recover, decode; anything else keeps the colour of the ship. */
function actionTone(label) {
    return /annul|arrêt|cancel|stop|abbrech|pause/i.test(label) ? 'stop' : /répar|réactiv|récup|repar|repair|recover|take all|collect|nehmen|berg/i.test(label) ? 'mend' : /décod|analys|déverrou|decod|entschl|unlock|entriegel/i.test(label) ? 'probe' : 'main';
}
function setContext(title, text, icon = '⌖', action = null, disabled = false, secondary = null) {
    $('contextTitle').textContent = t(title); $('contextText').textContent = t(text); setIcon($('contextOrb'), icon);
    const button = $('interactButton'); button.hidden = !action; button.disabled = disabled; if (action) button.dataset.tone = actionTone(action.label);
    button.setAttribute('aria-keyshortcuts', 'Enter');
    if (action) { button.textContent = t(action.label); button.onclick = action.run; button.title = `${t(action.label)} · ${t('Entrée')}`; }
    else button.removeAttribute('title');
    const other = $('interactSecondary'); if (other) { other.hidden = !secondary; if (secondary) { other.textContent = secondary.label; other.onclick = secondary.run; other.title = secondary.title || ''; } }
}
function selectNearbyInteraction() {
    if (isInExterior() || placementType) return;
    const p = world.player, candidates = [];
    for (const room of Object.values(world.rooms)) {
        if (room.unlocked) continue;
        const gate = { x: (room.gate.x + .5) * TILE, y: (room.gate.y + .5) * TILE }, distance = dist(p, gate);
        if (distance < 76) candidates.push({ kind: 'door', id: room.id, distance });
    }
    const airlock = { x: (world.airlock.x + .5) * TILE, y: (world.airlock.y + .5) * TILE }, airlockDistance = dist(p, airlock);
    if (airlockDistance < 76) candidates.push({ kind: 'airlock', id: 'airlock', distance: airlockDistance });
    for (const system of Object.values(world.systems)) {
        const room = world.rooms[system.roomId];
        const needsAction = !system.repaired || !system.online || system.id === 'cockpit' || !room?.unlocked || !roomIsSecure(system.roomId);
        const distance = dist(p, system);
        if (needsAction && distance < 76) candidates.push({ kind: 'system', id: system.id, distance });
    }
    for (const wall of world.walls) {
        if (wall.hp >= wall.max) continue;
        const distance = dist(p, wallApproach(wall, p));
        if (distance < 58) candidates.push({ kind: 'wall', id: wall.id, distance });
    }
    for (const station of world.automation.stations) {
        const distance = dist(p, station);
        if (distance < 66) candidates.push({ kind: 'station', id: station.id, distance });
    }
    for (const shield of world.externalShields) {
        if (shield.hp >= shield.max) continue;
        const distance = dist(p, shield);
        if (distance < 66) candidates.push({ kind: 'shield', id: shield.id, distance });
    }
    const cache = nearbyCache(); if (cache) candidates.push({ kind: 'cache', id: cache.id, distance: dist(p, cache) });
    candidates.sort((a, b) => a.distance - b.distance || (a.kind === 'door' ? -1 : 1));
    const target = candidates[0];
    if (!target) return;
    selectedWall = selectedCorpse = selectedEnemy = selectedTurret = selectedDoor = selectedSystem = selectedStation = selectedRobot = selectedExternalShield = null;
    if (target.kind === 'door' || target.kind === 'airlock') selectedDoor = target.id;
    else if (target.kind === 'system') selectedSystem = target.id;
    else if (target.kind === 'wall') selectedWall = target.id;
    else if (target.kind === 'station') selectedStation = target.id;
    else if (target.kind === 'shield') selectedExternalShield = target.id;
    selectedCache = target.kind === 'cache' ? target.id : null;
}
function automationModeLabel(robot, kind) {
    const labels = {
        idle: 'En attente', searching: 'Recherche de ressources', 'moving-resource': 'En déplacement vers une ressource',
        collecting: 'Collecte en cours', returning: kind === 'carrier' ? 'Retour au dépôt' : 'Retour à la station',
        unloading: kind === 'carrier' ? 'Déchargement au dépôt' : 'Déchargement à la station',
        'waiting-storage': 'En attente de capacité de stockage', blocked: 'Bloqué', disabled: 'Désactivé',
        'moving-station': 'En déplacement vers une station', loading: 'Chargement de la station',
        'searching-next': 'Recherche de la prochaine station'
    };
    return t(labels[robot.mode] || 'En attente');
}
function automationDestination(robot, kind) {
    if (kind === 'collector') {
        const corpse = world.corpses.find(item => !item.inSpace&&item.id === robot.targetId);
        if (corpse) return `${t(corpse.type === 'a' ? 'Ressource Alpha' : 'Ressource Bêta')} #${corpse.id}`;
        return `${t('Station')} ${robot.stationId}`;
    }
    if (robot.targetStationId) return `${t('Station')} ${robot.targetStationId}`;
    if (robot.mode === 'returning' || robot.mode === 'unloading' || robot.carryA + robot.carryB > 0) return t('Dépôt central');
    return 'Aucune destination';
}
function toggleAutomationRobot(kind, id) {
    const list = kind === 'carrier' ? world.automation.transporters : world.automation.collectors;
    const robot = list.find(item => item.id === Number(id));
    if (!robot) return;
    robot.enabled = robot.enabled === false;
    robot.targetId = 0; robot.targetStationId = 0; robot.path = []; robot.pathTarget = null;
    if (kind === 'collector') robot.mode = robot.enabled ? (robot.carryA + robot.carryB ? 'returning' : 'idle') : 'disabled';
    else robot.mode = robot.enabled ? (robot.carryA + robot.carryB ? 'returning' : 'idle') : 'disabled';
    robot.statusReason = robot.enabled ? (robot.carryA + robot.carryB ? 'Retour avec la cargaison conservée.' : '') : 'Robot désactivé.';
    saveWorld(); renderHud();
    if (!$('shopOverlay').hidden) renderShop();
}
function missingCost(cost) {
    if(cost.m)return missingMixedCost(cost);
    const a = Math.max(0, (cost.a||0) - world.stock.a), b = Math.max(0, (cost.b||0) - world.stock.b), cores=Math.max(0,(cost.researchCores||0)-(world.stock.researchCores||0));
const parts=[a&&`${a} Alpha`,b&&`${b} ${t('Bêta')}`,cores&&`${cores} ${t('noyau de données')}`].filter(Boolean);return parts.length?tf('Manque {list}.',{list:parts.join(', ')}):'';
}
function systemPowered(system) {
    const reactor = world.systems.reactor;
    return system.id === 'reactor' ? system.repaired && system.online : !!(system.repaired && reactor?.repaired && reactor?.online);
}
function roomIsSecure(roomId) { return !world.enemies.some(e => !e.inSpace&&e.roomId === roomId && e.active); }
function shipReadiness() {
    const rooms = Object.values(world.rooms).filter(r => r.mandatory), systems = Object.values(world.systems).filter(s => s.required);
    const tasks = [...rooms.map(r => r.unlocked), ...systems.flatMap(s => [s.repaired, s.online && systemPowered(s)])];
    const completed = tasks.filter(Boolean).length;
    return { percent: Math.round(completed / Math.max(1, tasks.length) * 100), ready: tasks.every(Boolean), rooms, systems };
}
function pilotShipEntity() { return spatialWorld?.entities.find(entity => entity.primary) || null; }
function pilotFlightState() { return pilotShipEntity()?.state?.flight || null; }
function flightReadinessIssues() {
    const issues=[];
    if(exploration.currentVesselId!=='ship-primary')issues.push('Le pilotage de cette épave n’est pas encore restauré.');
    for(const room of Object.values(world.rooms).filter(item=>item.mandatory)){
        if(!room.unlocked)issues.push(`Salle à débloquer : ${room.name}.`);
        else if(!roomIsSecure(room.id))issues.push(`Salle à sécuriser : ${room.name}.`);
    }
    for(const system of Object.values(world.systems).filter(item=>item.required)){
        const room=world.rooms[system.roomId];
        if(!room?.unlocked)continue;
        if(!system.repaired)issues.push(`Installation à réparer : ${system.name}.`);
        else if(!system.online)issues.push(`Installation à activer : ${system.name}.`);
        else if(!systemPowered(system))issues.push(`Alimentation requise pour : ${system.name}.`);
    }
    if(!world.airlock.functional||world.airlock.hp<=0)issues.push('Sas extérieur endommagé.');
    if(world.airlock.innerDoorOpen||world.airlock.outerDoorOpen)issues.push('Fermer les deux portes du sas.');
    if(exploration.airlockSequence)issues.push('Attendre la fin du cycle du sas.');
    return issues;
}
function renderPilotControls() {
    const flight=pilotFlightState();if(!flight)return;
    const issues=flightReadinessIssues(),systems=Object.values(world.systems).filter(system=>system.required);
    const checks=[...Object.values(world.rooms).filter(room=>room.mandatory).map(room=>({ok:room.unlocked&&roomIsSecure(room.id),label:`${room.name} · ${!room.unlocked?'verrouillée':roomIsSecure(room.id)?'sécurisée':'ennemis à éliminer'}`})),...systems.map(system=>({ok:system.repaired&&system.online&&systemPowered(system),label:`${system.name} · ${!system.repaired?'à réparer':!system.online?'à activer':systemPowered(system)?'opérationnel':'sans alimentation'}`})),{ok:world.airlock.functional&&!world.airlock.innerDoorOpen&&!world.airlock.outerDoorOpen,label:'Sas extérieur · fermé et étanche'}];
    $('pilotChecklist').replaceChildren(...checks.map(check=>{const row=document.createElement('div'),icon=document.createElement('i');row.className=`pilot-check-row${check.ok?' ready':''}`;icon.textContent=check.ok?'✓':'!';row.append(icon,document.createTextNode(check.label));return row;}));
    const status={off:'Moteurs éteints',checking:'Vérification des systèmes…',starting:'Démarrage des propulseurs…',operational:'Moteurs opérationnels',damaged:'Moteurs indisponibles'}[flight.engines]||'Moteurs indisponibles';
    $('pilotSummary').textContent=issues.length?`${status} · ${issues[0]}`:`${status}. Le démarrage et l’attente ne consomment pas de carburant.`;
    $('pilotTank').textContent=`${Math.floor(flight.fuel)} / ${Math.floor(flight.capacity)}`;$('pilotReserve').textContent=String(Math.floor(playerInventory.fuel));
    $('pilotEngineButton').hidden=flight.engines==='checking'||flight.engines==='starting';
    $('pilotEngineButton').textContent=flight.engines==='operational'?'Éteindre les moteurs':'Démarrer les moteurs';
    $('pilotEngineButton').disabled=flight.engines!=='operational'&&issues.length>0;
    $('pilotCancelButton').hidden=flight.engines!=='checking'&&flight.engines!=='starting';
    $('pilotLaunchButton').disabled=flight.engines!=='operational'||issues.length>0;
    $('pilotRefuelButton').disabled=playerInventory.fuel<=0||flight.fuel>=flight.capacity||isPiloting();
    $('pilotTitle').textContent=flight.engines==='operational'?'Vaisseau prêt à piloter':'Préparer le pilotage';
}
function openPilotControls() {
    if(exploration.currentVesselId!=='ship-primary'){toast('Le pilotage des épaves sera disponible quand leurs systèmes seront restaurés.');return;}
    const cockpit=world.systems.cockpit;
    if(!cockpit?.repaired||!cockpit.online||!systemPowered(cockpit)){toast('Le poste de pilotage doit être réparé et alimenté.');return;}
    if(dist(world.player,cockpit)>76){$('infoOverlay').hidden=true;paused=false;selectedSystem='cockpit';routePlayer(cockpit,{kind:'system',id:'cockpit'});renderHud();return;}
    paused=true;$('infoOverlay').hidden=true;$('pilotOverlay').hidden=false;renderPilotControls();
}
function startOrStopEngines() {
    const flight=pilotFlightState();if(!flight)return;
    if(['checking','starting'].includes(flight.engines)){flight.engines='off';flight.startupRemaining=0;toast('Démarrage annulé.');}
    else if(flight.engines==='operational'){flight.engines='off';toast('Moteurs coupés · la vitesse acquise est conservée.');}
    else {
        const issues=flightReadinessIssues();if(issues.length){toast(`Démarrage impossible : ${issues[0]}`);renderPilotControls();return;}
        flight.engines='checking';flight.startupRemaining=.55;toast('Vérification des systèmes · aucun carburant consommé.');
    }
    saveWorld();renderPilotControls();renderHud();
}
function updateEngineStartup(dt) {
    const flight=pilotFlightState();if(!flight||!['checking','starting'].includes(flight.engines))return;
    flight.startupRemaining=Math.max(0,flight.startupRemaining-dt);
    if(flight.startupRemaining>0)return;
    if(flight.engines==='checking'){flight.engines='starting';flight.startupRemaining=.72;toast('Vérification terminée · démarrage des propulseurs.');}
    else {
        const issues=flightReadinessIssues();
        if(issues.length){flight.engines='damaged';toast(`Démarrage interrompu : ${issues[0]}`);}
        else{flight.engines='operational';toast('Propulseurs opérationnels · carburant inchangé.');}
        saveWorld();
    }
    if(!$('pilotOverlay').hidden)renderPilotControls();
}
function launchVessel() {
    if(isPiloting()||dead)return;
    const flight=pilotFlightState(),issues=flightReadinessIssues();
    if(!flight||flight.engines!=='operational'||issues.length){toast(`Lancement impossible : ${issues[0]||'démarrez les moteurs.'}`);renderPilotControls();return;}
    const ship=pilotShipEntity();releaseExteriorActors();beginShipTurn('launch',ship);held.clear();pilotStabilize=false;exploration.currentVesselId=ship.id;exploration.mode='flight';exploration.velocity={x:0,y:0};exploration.position={x:ship.x,y:ship.y};exploration.followCamera=true;pilotHeadingTarget=null;
    const current=mapCamera();current.x=ship.x;current.y=ship.y;current.targetZoom=Math.max(current.targetZoom,.12);
    $('pilotOverlay').hidden=true;paused=false;document.body.classList.add('flight-view');toast('Pilotage libre activé · clic pour orienter, ZQSD pour accélérer.');renderHud();saveWorld();
}
// Leaving the controls: the pilot stands up beside the console, never inside it.
function cockpitExitPoint(){
    const cockpit=world.systems.cockpit,origin=cockpit||centerOf(SHIP_BLUEPRINTS[world.shipId].start.x,SHIP_BLUEPRINTS[world.shipId].start.y),previous={x:world.player.x,y:world.player.y};
    world.installationFixturesCache=null;
    const room=cockpit&&world.rooms[cockpit.roomId],cellX=Math.floor(origin.x/TILE),cellY=Math.floor(origin.y/TILE),checked=new Map();
    // A free cell is not enough: it has to communicate with the rest of the deck.
    const reach=(x,y)=>{
        const first=cellKey(x,y);if(checked.has(first))return checked.get(first);
        const queue=[[x,y]],seen=new Set([first]);
        for(let i=0;i<queue.length&&queue.length<400;i++)for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=queue[i][0]+dx,ny=queue[i][1]+dy,key=cellKey(nx,ny);if(!seen.has(key)&&!isPlayerBlockedCell(nx,ny)){seen.add(key);queue.push([nx,ny]);}}
        for(const key of seen)checked.set(key,queue.length);return queue.length;
    };
    const occupied=point=>world.enemies.some(enemy=>!enemy.inSpace&&enemy.active&&dist(enemy,point)<creatureSpec(enemy.type).radius+PLAYER_RADIUS+6)||[...world.automation.collectors,...world.automation.transporters].some(robot=>dist(robot,point)<PLAYER_RADIUS*2);
    for(const limit of [3,7,Math.max(COLS,ROWS)]){
        const options=[];
        for(let y=Math.max(1,cellY-limit);y<=Math.min(ROWS-2,cellY+limit);y++)for(let x=Math.max(1,cellX-limit);x<=Math.min(COLS-2,cellX+limit);x++){
            const point=centerOf(x,y);if(isPlayerBlockedCell(x,y)||!pointInsideShip(point.x,point.y)||collidesAt(point.x,point.y,PLAYER_RADIUS))continue;
            options.push({x,y,point,score:dist(point,origin)+dist(point,previous)*.05+(room&&!pointInRoom(point.x,point.y,room)?TILE*2:0)});
        }
        options.sort((a,b)=>a.score-b.score);
        const best=options.length&&Math.max(...options.map(item=>reach(item.x,item.y))),open=options.filter(item=>reach(item.x,item.y)>=Math.min(best,24));
        const found=open.find(item=>!occupied(item.point))||open[0];if(found&&(best>=12||limit>7))return found.point;
    }
    return nearestValidRoomPoint(world.rooms.habitat,origin)||centerOf(SHIP_BLUEPRINTS[world.shipId].start.x,SHIP_BLUEPRINTS[world.shipId].start.y);
}
function standBesideCockpit(){
    const point=cockpitExitPoint(),player=world.player,cockpit=world.systems.cockpit;
    Object.assign(player,{x:point.x,y:point.y,path:[],waypoints:[],goal:null});
    if(cockpit)player.face=Math.atan2(cockpit.y-point.y,cockpit.x-point.x);
    held.clear();pilotStabilize=false;pilotHeadingTarget=null;
}
function returnToCockpit() {
    if(inSpaceMap){
        inSpaceMap=false;$('spaceMapPanel').hidden=true;document.body.classList.remove('space-map-view');spaceZoomAnchor=null;pausedBeforeSpaceMap=false;
    }
    if(isPiloting())beginShipTurn('land',pilotShipEntity());
    const flight=pilotFlightState();if(flight){flight.velocity={x:0,y:0};flight.engines='off';}
    exploration.currentVesselId='ship-primary';exploration.mode='interior';exploration.position={x:0,y:0};exploration.velocity={x:0,y:0};exploration.moveTarget=null;exploration.airlockSequence=null;exploration.followCamera=true;
    document.body.classList.remove('flight-view','space-exterior-view');$('pauseOverlay').hidden=true;paused=false;
    standBesideCockpit();resumeBoarding();
    selectedSystem=null;selectedDoor=null;selectedWall=null;centerCamera();renderHud();saveWorld();toast('Pilotage terminé · retour au cockpit.');
}
function closeFlightToInterior() {
    if(!pilotFlightState()||!isPiloting())return;
    returnToCockpit();
}
function recoverInteriorViewIfDesynced() {
    if(dead||exploration.mode!=='interior')return false;
    const staleMap=(inSpaceMap||document.body.classList.contains('space-map-view'))&&$('spaceMapPanel').hidden;
    const staleModeClass=document.body.classList.contains('space-exterior-view')||document.body.classList.contains('flight-view');
    if(!staleMap&&!staleModeClass)return false;
    returnToCockpit();toast('Vue rétablie · vous êtes dans le cockpit.');return true;
}
function refuelCurrentShip() {
    const flight=pilotFlightState();if(!flight)return;
    if(isPiloting()&&Math.hypot(flight.velocity.x,flight.velocity.y)>2){toast('Ravitaillement impossible en mouvement · stabilisez le vaisseau.');return;}
    if(!isPiloting()&&dist(world.player,world.systems.cockpit)>76){toast('Approchez-vous du poste de pilotage pour ravitailler.');return;}
    const amount=refuelTank(flight,playerInventory);
    saveWorld();renderPilotControls();renderHud();
    toast(amount?`${amount} unité(s) transférée(s) dans le réservoir.`:'Réserve vide ou réservoir déjà plein.');
}
function showInfo(title, rows, kicker = 'ÉTAT DU VAISSEAU') {
    $('infoKicker').textContent = t(kicker); $('infoTitle').textContent = t(title);
    $('infoContent').innerHTML = rows.join(''); applyLocale($('infoContent')); $('infoOverlay').hidden = false; paused = true;
}
function focusFromInfo(event) {
    const row = event.target.closest('.info-focus-row');
    if (!row) return;
    focusCameraAt(Number(row.dataset.focusX), Number(row.dataset.focusY));
    $('infoOverlay').hidden = true; paused = false;
}
function rowInfo(name, detail, status, cls = '', target = null) {
    const tag = target ? 'button' : 'div';
    const focusAttrs = target ? `type="button" data-focus-x="${target.x}" data-focus-y="${target.y}" title="Centrer la caméra sur cet élément"` : '';
    return `<${tag} class="info-row${target ? ' info-focus-row' : ''}" ${focusAttrs}><div><b>${name}</b><small>${detail}</small></div><span class="status ${cls}">${status}</span></${tag}>`;
}
function openShipStatus() {
    const readiness = shipReadiness(), rows = [`<div><b>Progression du ${world.shipName}</b><div class="progress-meter"><i style="width:${readiness.percent}%"></i></div><small>${readiness.percent}% des étapes obligatoires · ${readiness.ready ? 'Prêt au départ' : 'Reconstruction en cours'}</small></div>`];
    for (const room of Object.values(world.rooms)) rows.push(rowInfo(room.name, room.mandatory ? 'Requis pour le départ' : `Zone secondaire · danger ${room.danger}`, room.unlocked ? room.secured ? 'Sécurisée' : 'Infestée' : `Verrouillée · ${room.unlockCost.a} A / ${room.unlockCost.b} B`, room.unlocked ? room.secured ? '' : 'danger' : 'offline', { x: (room.x + room.w / 2) * TILE, y: (room.y + room.h / 2) * TILE }));
    for (const system of Object.values(world.systems)) { const active=system.repaired&&system.online&&systemPowered(system); rows.push(rowInfo(system.name, system.required ? 'Obligatoire au départ' : 'Installation secondaire', !system.repaired ? 'À réparer' : active ? 'Opérationnel' : systemPowered(system)?'En veille':'Hors tension', !system.repaired ? 'danger' : active ? '' : 'offline', system)); }
    rows.push(rowInfo('Dépôt central', `${Math.floor(world.stock.a)} Alpha · ${Math.floor(world.stock.b)} Bêta`, 'Ressources sécurisées', '', depotPosition()));
    for (const station of world.automation.stations) rows.push(rowInfo(`Station ${station.id}`, `Stock ${station.stockA} Alpha · ${station.stockB} Bêta · ${station.capacity} places`, station.online ? 'Installée' : 'En pause', '', station));
    if(readiness.ready)rows.push('<button class="dialog-primary" id="launchFromStatus">Ouvrir la console de pilotage</button>');
    showInfo(`${world.shipName} · ${world.progression.completedShips.length} vaisseau${world.progression.completedShips.length === 1 ? '' : 'x'} restauré${world.progression.completedShips.length === 1 ? '' : 's'}`, rows);
    const launch=$('launchFromStatus');if(launch){launch.textContent=t('Ouvrir la console de pilotage');launch.addEventListener('click',()=>{openPilotControls();});}
}
function unlockRoom(roomId) {
    const room = world.rooms[roomId]; if (!room || room.unlocked) return;
    const gate = room.gate, doorPoint = { x: (gate.x + .5) * TILE, y: (gate.y + .5) * TILE };
    if (dist(world.player, doorPoint) > 76) { toast('Approchez-vous de la porte pour la déverrouiller.'); return; }
    if (!payCost(room.unlockCost)) { toast(missingCost(room.unlockCost)); renderHud(); return; }
    room.unlocked = room.discovered = true; room.secured = false;
    for (const e of world.enemies) if (!e.inSpace&&e.roomId === roomId) { e.active = true; e.mode = 'room'; e.path = []; e.nextPath = 0; }
    toast(`${room.name} déverrouillée · signatures hostiles détectées.`); selectedDoor = null; saveWorld(); renderHud();
}
function interactSystem(systemId) {
    const system = world.systems[systemId]; if (!system) return;
    if (dist(world.player, system) > 76) { toast('Approchez-vous de l’installation pour intervenir.'); return; }
    const room = world.rooms[system.roomId];
    if (!room?.unlocked) { toast('Cette installation est dans une salle verrouillée.'); return; }
    if (!roomIsSecure(system.roomId)) { toast('Sécurisez la salle avant d’intervenir sur l’installation.'); return; }
    if(system.id==='cockpit'&&system.repaired&&system.online&&systemPowered(system)){openPilotControls();return;}
    if (!system.repaired) {
        const spareCost=sparePartCost(system.repairCost),useSpare=!canAfford(system.repairCost)&&canAfford(spareCost);
        if (!payCost(useSpare?spareCost:system.repairCost)) { toast(missingCost(system.repairCost)); renderHud(); return; }
        system.repaired = true; system.hp = system.maxHp;
        toast(`${system.name} réparé${system.name.endsWith('e') ? 'e' : ''}.`);
        if (system.id === 'reactor') { system.online = true; toast('Réacteur principal opérationnel · réseau énergétique rétabli.'); }
    } else if (system.id !== 'reactor' && !systemPowered({ ...system, repaired: true })) {
        toast('Réparez et activez le réacteur principal pour alimenter ce système.'); return;
    } else {
        system.online = !system.online; toast(`${system.name} ${system.online ? 'activé' : 'désactivé'}.`);
    }
    saveWorld(); renderHud();
}
function renderExteriorContext(){
    if(renderInteractionContext())return;
    const salvageTargets=spatialWorld.entities.filter(entity=>entity.discovered&&(entity.type==='wreck'||entity.type==='debris'||entity.type==='container'))
        .map(entity=>({entity,resources:entity.type==='wreck'?entity.state.salvage:entity.state.resources,distance:dist(exploration.position,entity)}))
        .filter(item=>item.resources&&(item.resources.alpha>0||item.resources.beta>0||item.resources.fuel>0||item.resources.researchCores>0)).sort((a,b)=>a.distance-b.distance);
    const salvage=salvageTargets[0];
    if(salvage&&salvage.distance<110){
        const r=salvage.resources,near=salvage.distance<78,contents=[r.alpha?`${r.alpha} Alpha`:null,r.beta?`${r.beta} Bêta`:null,r.fuel?`${r.fuel} carburant`:null,r.researchCores?`${r.researchCores} noyau de données`:null].filter(Boolean).join(' · ');
        const inventoryFull=playerInventory.a+playerInventory.b>=carryCapacity()&&!r.fuel&&!r.researchCores;
        setContext('RÉCUPÉRATION SPATIALE',`${salvage.entity.name} · ${contents}. ${inventoryFull?'Inventaire Alpha/Bêta plein · déposez vos ressources à bord.':near?'Passez au contact : le contenu sera ajouté automatiquement à votre inventaire.':'Approchez-vous physiquement du conteneur.'}`,salvage.entity.model==='tank'?'⛽':'▧',inventoryFull?null:{label:'Approcher',run:()=>{exploration.moveTarget={x:salvage.entity.x,y:salvage.entity.y};}},inventoryFull);
        return;
    }
    const position=exploration.position,nearby=spatialWorld.entities.filter(entity=>entity.discovered&&(entity.primary||vesselIsVisitable(entity)||entity.type==='wreck')).map(entity=>({entity,entrance:vesselEntrance(entity)})).filter(item=>item.entrance).map(item=>({...item,distance:dist(position,item.entrance)})).sort((a,b)=>a.distance-b.distance);
    const nearest=nearby[0];
    if(nearest&&nearest.distance<90){
        const entity=nearest.entity,problem=airlockProblem(entity),isCurrent=entity.id===exploration.currentVesselId;
        if(!vesselIsVisitable(entity)&&!entity.primary){setContext('SAS CONDAMNÉ',`${entity.name} · ${problem||'cette épave ne possède pas encore d’intérieur visitable'}.`,'⊘');return;}
        const canRepair=isCurrent||world.equipment.repairKits>0;
        setContext(isCurrent?'RETOUR AU VAISSEAU':'ÉPAVE À PROXIMITÉ',`${entity.name} · sas à ${Math.round(nearest.distance)} unités · oxygène ${oxygenSecondsLabel(world.player.oxygen)} (${Math.round(world.player.oxygen/Math.max(1,maxOxygen(world.equipment))*100)} %).${problem?` Entrée impossible : ${problem}.`:''}`,isCurrent?'⌂':'⟡',problem?{label:canRepair?'Réparer le sas':'Kit de réparation requis',run:()=>repairVesselAirlock(entity)}:{label:isCurrent?'Rentrer à bord':'Entrer dans l’épave',run:()=>startAirlockSequence('enter',entity)},!!problem&&!canRepair);
        return;
    }
    const speed=Math.round(Math.hypot(exploration.velocity.x,exploration.velocity.y)),hazard=surroundings.hazard>0,zone=ENVIRONMENTS[surroundings.environment];
    setContext(hazard?t('ZONE CONTAMINÉE'):zone?t(zone.name).toUpperCase():t('EXPLORATION EVA'),`${hazard?`${tf('Contamination active · oxygène consommé ×{rate}.',{rate:rateLabel(oxygenRate())})} `:zone?`${t(zone.summary)} `:''}Flottez avec ZQSD / WASD ou les flèches, cliquez pour viser une destination. Vitesse ${speed} · coordonnées ${formatWorldCoordinate(position.x)}, ${formatWorldCoordinate(position.y)}. Appuyez sur E près d’un sas pour entrer.`, hazard?'⚠':zone?.icon||'◉');
}

function renderFlightHud(){
    const flight=pilotFlightState();if(!flight)return;
    const speed=Math.hypot(flight.velocity.x,flight.velocity.y),heading=((pilotShipEntity().rotation*180/Math.PI)%360+360)%360;
    const status={off:'MOTEURS ÉTEINTS · DÉRIVE',checking:'VÉRIFICATION',starting:'DÉMARRAGE',operational:'MOTEURS OPÉRATIONNELS',damaged:'MOTEURS INDISPONIBLES'}[flight.engines]||'MOTEURS INDISPONIBLES';
    $('flightEngineStatus').textContent=t(status);$('flightSpeed').textContent=`${Math.round(speed)} u/s`;$('flightHeading').textContent=`${Math.round(heading)}°`;
    $('flightTank').textContent=`${Math.floor(flight.fuel)} / ${Math.floor(flight.capacity)}`;$('flightReserve').textContent=String(Math.floor(playerInventory.fuel));
    const low=flight.fuel>0&&flight.fuel<=flight.capacity*.2,empty=flight.fuel<=0,moving=speed>1;
    $('flightStatusLight').classList.toggle('active',flight.engines==='operational');$('flightStatusLight').classList.toggle('warning',low||empty);
    const alert=disruptClock>0?tf('SURTENSION · moteurs coupés encore {n} s.',{n:disruptClock.toFixed(1)}):empty?'RÉSERVOIR VIDE · poussée coupée · frein d’urgence disponible avec ESPACE ou X.':low?'Carburant faible · récupérez du carburant ou préparez un ravitaillement.':flightConsumptionRate>0?`Consommation actuelle · ${flightConsumptionRate.toFixed(1)} u/s`:moving?'Dérive par inertie · moteurs au repos, aucun carburant consommé.':'';
    $('flightAlert').hidden=!alert;$('flightAlert').textContent=t(alert);$('flightAlert').classList.toggle('is-calm',!low&&!empty&&disruptClock<=0&&flightConsumptionRate<=0);
    $('flightEngineButton').textContent=t(flight.engines==='operational'?'Couper les moteurs':flight.engines==='off'?'Démarrer les moteurs':'Démarrage…');$('flightEngineButton').disabled=!['operational','off','damaged'].includes(flight.engines);
    $('flightRefuelButton').disabled=playerInventory.fuel<=0||flight.fuel>=flight.capacity||moving;
    $('flightReturnButton').disabled=false;
}

function renderHud() {
    const p = world.player, carried = p.carry.a + p.carry.b;
    $('healthLabel').textContent = `${Math.ceil(p.health)} / ${p.maxHealth}`; $('healthFill').style.width = `${clamp(p.health / p.maxHealth * 100, 0, 100)}%`;
    $('healthFill').parentElement.parentElement.classList.toggle('critical', p.health / p.maxHealth < .3);
    $('shieldStat').hidden = !p.shieldMax; $('shieldLabel').textContent = `${Math.ceil(p.shield)} / ${p.shieldMax}`;
    $('stockA').textContent = Math.floor(world.stock.a); $('stockB').textContent = Math.floor(world.stock.b); $('carried').textContent = `${carried} / ${carryCapacity()}${playerInventory.researchCores?` · ${playerInventory.researchCores} ✧`:''}`;
    const capacity=carryCapacity(),carriedStat=$('carried').closest('.stat');if(carriedStat){carriedStat.classList.toggle('full',carried>=capacity);carriedStat.title=tf('Inventaire Alpha/Bêta : {a} / {b} · {n} libre(s) · compartiments niveau {level}',{a:carried,b:capacity,n:Math.max(0,capacity-carried),level:world.equipment.storageLevel||0});}
    const exteriorActorsVisible=isInExterior()||isPiloting(),reach=sightRadius(),from=reach<Infinity?currentPlayerGlobalPosition():null;$('enemyCount').textContent = world.enemies.filter(e => e.active&&!!e.inSpace===exteriorActorsVisible&&(!from||dist(e,from)<=reach)).length; $('zoomLabel').textContent = `${Math.round((exteriorActorsVisible ? mapCamera().zoom * (inSpaceMap ? 1 : hullScale()) : camera.zoom) * 100)}%`;
    $('shopStockA').textContent = Math.floor(world.stock.a); $('shopStockB').textContent = Math.floor(world.stock.b);$('shopStockResearch').textContent=Math.floor(world.stock.researchCores||0);
    renderRegionHud();renderContamination();renderSupplies();
    const vesselFlight=currentVesselEntity()?.state?.flight;$('fuelLabel').textContent=vesselFlight?`${Math.floor(vesselFlight.fuel)} / ${Math.floor(vesselFlight.capacity)}`:'—';
    const oxygenStat = $('oxygenStat'), outdoors = isInExterior(), oxygenMax = maxOxygen(world.equipment);
    oxygenStat.hidden = !world.equipment.spaceSuit || !outdoors;
    if (world.equipment.spaceSuit) {
        const percent=oxygenMax?Math.round(p.oxygen/oxygenMax*100):0;
        $('oxygenLabel').textContent = `${oxygenSecondsLabel(p.oxygen)} · ${percent}%`;
        oxygenStat.classList.toggle('low', outdoors && p.oxygen < oxygenMax * .25);
    }
    const readiness = shipReadiness();
    $('shipStatusButton').querySelector('small').textContent = `${readiness.percent}% RESTAURÉ`;
    if(isPiloting()){
        document.body.classList.add('flight-view');$('flightHud').hidden=false;renderFlightHud();
        const flight=pilotFlightState(),speed=Math.round(Math.hypot(flight?.velocity.x||0,flight?.velocity.y||0));
        setContext('PILOTAGE LIBRE',`Cliquez dans l’espace pour orienter le vaisseau. ZQSD / WASD ou flèches pour accélérer et tourner · Espace / X pour freiner, même réservoir vide. Vitesse ${speed} u/s. Les épaves et débris restent à leurs coordonnées.`, '✦');return;
    }
    document.body.classList.remove('flight-view');$('flightHud').hidden=true;
    if(isInExterior()){
        if(exploration.airlockSequence){const remaining=Math.max(0,(exploration.airlockSequence.direction==='exit'?1.55:1.7)-exploration.airlockSequence.elapsed);setContext('SAS · DÉCOMPRESSION',`Cycle en cours · ${remaining.toFixed(1)} s. Les deux portes restent étanches.`,'◉');return;}
        renderExteriorContext();return;
    }
    selectNearbyInteraction();
    if (placementType) {
        const type = TURRET_TYPES[placementType];
        const label = type?.name || (placementType === 'station' ? 'station robotisée' : placementType === 'collector' ? 'robot aspirateur' : placementType === 'external-shield' ? 'bouclier extérieur' : 'installation');
        const outside = placementType === 'external-shield';
        setContext(outside ? 'INSTALLER À L’EXTÉRIEUR' : 'PLACER UNE INSTALLATION', `Cliquez sur ${outside ? 'un emplacement libre près de la coque' : 'une case libre dans une salle accessible'} pour placer ${label}. Échap pour annuler.`, type?.icon || '⌖', { label: 'Annuler', run: cancelTurretPlacement });
        return;
    }
    if (selectedCache && renderCacheContext()) return;
    if (selectedDoor) {
        if (selectedDoor === 'airlock') {
            const gate={x:(world.airlock.x+.5)*TILE,y:(world.airlock.y+.5)*TILE},near=dist(p,gate)<76;
            const problem=airlockProblem(currentVesselEntity());
            const repairable=world.stock.a>=8&&world.stock.b>=3;
            const queueSAS=routeToAirlock;
            const action=problem?{label:near?repairable?'Réparer le sas':'Ressources insuffisantes':'Approcher du sas',run:()=>near?repairVesselAirlock(currentVesselEntity()):queueSAS()}:world.equipment.spaceSuit?{label:near?'Lancer la sortie':'Approcher du sas',run:()=>near?startAirlockSequence('exit'):queueSAS()}:{label:'Voir les combinaisons',run:()=>{shopTab='suit';openShop();}};
            setContext('SAS EXTÉRIEUR',problem?`Sortie impossible : ${problem}.${repairable?' Réparation : 8 Alpha + 3 Bêta.':''}`:world.equipment.spaceSuit?`Combinaison prête · oxygène ${oxygenSecondsLabel(p.oxygen)} (${Math.round(p.oxygen/Math.max(1,oxygenMax)*100)} %).`:'Il faut une combinaison spatiale pour sortir.','◉',action,!!problem&&!repairable&&!near);
            return;
        }
        const room = world.rooms[selectedDoor];
        if (room && !room.unlocked) {
            const near = dist(p, { x: (room.gate.x + .5) * TILE, y: (room.gate.y + .5) * TILE }) < 76;
            setContext(`PORTE · ${room.name.toUpperCase()}`, `${room.danger ? `Danger estimé ${room.danger} / 6 · signatures dormantes à l’intérieur. ` : ''}Déblocage : ${room.unlockCost.a} Alpha + ${room.unlockCost.b} Bêta.`, '▣', { label: near ? 'Déverrouiller la salle' : 'Approcher de la porte', run: () => near ? unlockRoom(room.id) : routePlayer({ x: (room.gate.x + .5) * TILE, y: (room.gate.y + .5) * TILE }, { kind: 'door', id: room.id }) });
            return;
        }
        selectedDoor = null;
    }
    if (selectedSystem) {
        const system = world.systems[selectedSystem];
        if (system) {
            const near = dist(p, system) < 76, room = world.rooms[system.roomId], secured = room?.unlocked && roomIsSecure(system.roomId), powered = systemPowered(system), operational = powered && system.online;
            const action = !room?.unlocked ? 'Salle verrouillée' : !secured ? 'Sécuriser la salle' : !system.repaired ? 'Réparer' : system.id === 'reactor' ? (system.online ? 'Désactiver' : 'Activer') : powered ? (system.online ? 'Désactiver' : 'Activer') : 'Réacteur requis';
            const spare = sparePartCost(system.repairCost).m, cost = system.repaired ? '' : ` · Coût ${system.repairCost.a} Alpha + ${system.repairCost.b} Bêta${materialTotal(playerMaterials) ? tf(' (ou {n} composant(s) + {m} alliage(s))', { n: spare.component, m: spare.alloy }) : ''}`;
            if(system.id==='cockpit'&&system.repaired&&system.online&&powered){
                const flight=pilotFlightState(),issue=flightReadinessIssues()[0];
                setContext('POSTE DE PILOTAGE',issue?`Console active · ${issue}`:`${flight?.engines==='operational'?'Moteurs opérationnels':'Tous les systèmes répondent'} · carburant ${Math.floor(flight?.fuel||0)} / ${Math.floor(flight?.capacity||0)} · la console affiche les contrôles de vol.`,'✦',{label:near?'Ouvrir la console':'Approcher',run:near?openPilotControls:()=>routePlayer(system,{kind:'system',id:system.id})},!near);return;
            }
            const systemStatus = !system.repaired ? `À réparer${cost}` : system.id !== 'reactor' && !powered ? 'Hors tension · réacteur principal requis' : `${operational ? 'Opérationnel' : 'En veille'} · intégrité ${Math.ceil(system.hp)} %`;
            setContext(system.name.toUpperCase(), `${systemStatus}${system.required ? ' · requis au départ' : ''}.`, '⌬', { label: near ? action : 'Approcher', run: () => near ? interactSystem(system.id) : routePlayer(system, { kind: 'system', id: system.id }) }, !near || !room?.unlocked || !secured || (system.repaired && !powered && system.id !== 'reactor'));
            return;
        }
        selectedSystem = null;
    }
    if (selectedStation) {
        const station = world.automation.stations.find(s => s.id === selectedStation);
        if (station) {
            const near = dist(p, station) < 76, robots = world.automation.collectors.filter(r => r.stationId === station.id);
            const terminal = world.systems['robot-terminal'], status = station.online ? terminal?.repaired && terminal.online && systemPowered(terminal) ? 'En fonctionnement' : 'En attente du terminal logistique' : 'En pause';
            setContext('STATION ROBOTISÉE', `${status} · Stock ${station.stockA} Alpha / ${station.stockB} Bêta · ${robots.length} robot(s) · capacité ${station.capacity}.`, '⌘', { label: near ? station.online ? 'Mettre en pause' : 'Réactiver' : 'Approcher', run: () => near ? (station.online = !station.online, saveWorld(), renderHud()) : routePlayer(station, { kind: 'station', id: station.id }) }, !near);
            return;
        }
        selectedStation = null;
    }
    if (selectedRobot) {
        const list = selectedRobot.kind === 'carrier' ? world.automation.transporters : world.automation.collectors;
        const robot = list.find(r => r.id === selectedRobot.id);
        if (robot) {
            const isCarrier = selectedRobot.kind === 'carrier', cargo = robot.carryA + robot.carryB, max = robot.capacity;
            const station = isCarrier ? null : world.automation.stations.find(item => item.id === robot.stationId);
            const activity = automationModeLabel(robot, selectedRobot.kind), destination = automationDestination(robot, selectedRobot.kind);
            const reason = robot.statusReason ? ` ${t(robot.statusReason)}` : '';
            const stationInfo = isCarrier ? `${robot.stops.length} ${t('arrêt(s) cette tournée')}` : `${t('Station')} ${robot.stationId} · stock ${station?.stockA || 0} Alpha / ${station?.stockB || 0} Bêta`;
            setContext(isCarrier ? 'ROBOT TRANSPORTEUR' : 'ROBOT ASPIRATEUR', `${activity} · ${t('Destination')} : ${destination} · ${stationInfo} · ${t('Cargaison')} : ${robot.carryA} Alpha / ${robot.carryB} Bêta (${cargo} / ${max}).${reason}`, isCarrier ? '⇄' : '◉', {
                label: robot.enabled === false ? 'Activer le robot' : 'Désactiver le robot',
                run: () => toggleAutomationRobot(selectedRobot.kind, robot.id)
            }); return;
        }
        selectedRobot = null;
    }
    if(selectedExternalShield){
        const shield=world.externalShields.find(s=>s.id===selectedExternalShield);
        if(shield){const powered=systemPowered(world.systems['shield-array'])&&world.systems['shield-array'].online&&systemPowered(world.systems.reactor);setContext('BOUCLIER DE COQUE',`${powered?'Protection active':'Hors tension'} · secteur ${shield.side} · ${Math.ceil(shield.hp)} / ${shield.maxHp} intégrité · portée ${Math.round(shield.range/TILE)} cases.`,'⬡',{label:'Réparer le bouclier',run:()=>repairExternalShield(shield.id)},shield.hp>=shield.maxHp||!canAfford({a:5,b:2}));return;}
        selectedExternalShield=null;
    }
    if (selectedWall) {
        const w = world.walls.find(v => v.id === selectedWall); if (!w) { selectedWall = null; return; }
        const near = dist(p, wallApproach(w, p)) < TILE * 1.8;
        if (!near && p.goal?.kind !== 'wall') setContext('COQUE SÉLECTIONNÉE', `${Math.ceil(w.hp)} / ${w.max} intégrité · Cliquez pour vous approcher.`, '⬡');
        else {
            const can = (world.equipment.repairKits > 0 || (world.stock.a >= 1 && world.stock.b >= 1)) && near;
            const cost = w.hp >= w.max ? 'Aucune réparation nécessaire.' : world.equipment.repairKits ? `Kit disponible : ${world.equipment.repairKits} · réparation +50.` : 'Coût par réparation : 1 Alpha + 1 Bêta.';
            setContext(w.kind === 'bulkhead' ? 'CLOISON' : 'COQUE DU VAISSEAU', `${Math.ceil(w.hp)} / ${w.max} intégrité · ${cost}`, '⬡', w.hp < w.max ? { label: world.equipment.repairKits ? 'Réparer +50 · kit' : 'Réparer +25', run: repairWall } : null, !can);
        }
        return;
    }
    if (selectedCorpse) {
        const c = world.corpses.find(v => !v.inSpace&&v.id === selectedCorpse); if (!c) { selectedCorpse = null; return; }
        if(!isVital(c)){const material=MATERIALS[c.type];setContext('VESTIGE BIOLOGIQUE',tf('{name} ×{n} · {rarity}. Ramassage automatique au contact, sans occuper l’inventaire.',{name:material.name,n:c.amount,rarity:RARITIES[material.rarity].name}),'✦');return;}
        const kind = c.type === 'a' ? 'Alpha · récupérable' : 'Bêta · récupérable';
        const full = carried >= carryCapacity();
        setContext('VESTIGE BIOLOGIQUE', `${kind} · ${c.amount} unité${c.amount > 1 ? 's' : ''}. ${full ? 'Capacité de transport atteinte.' : 'Ramassage automatique au contact.'}`, c.type === 'a' ? '◇' : '◈'); return;
    }
    if (selectedEnemy) {
        const e = world.enemies.find(v => !v.inSpace&&v.id === selectedEnemy); if (e) { setContext('SIGNATURE HOSTILE', creatureContextText(e), '⚠'); return; }
        selectedEnemy = null;
    }
    if (selectedTurret) {
        const t = world.turrets.find(v => v.id === selectedTurret); if (t) { const spec = turretStats(t.type); setContext(spec.name.toUpperCase(), `Portée ${Math.round(spec.range / TILE)} cases · ${spec.damage} dégâts par tir · ciblage automatique${systemPowered(world.systems.reactor)?'.':' · réacteur hors tension.'}`, spec.icon); return; }
        selectedTurret = null;
    }
    if (p.goal?.kind === 'storage' || dist(p, depotPosition()) < 100) {
        const amount = p.carry.a + p.carry.b + (p.carry.researchCores||0);
        setContext('DÉPÔT DU REFUGE', amount ? `${p.carry.a} Alpha, ${p.carry.b} Bêta${p.carry.researchCores?` et ${p.carry.researchCores} noyau(x) de données`:''} · dépôt automatique au contact.` : 'Réserve vide · passez sur le dépôt pour stocker automatiquement.', '▣'); return;
    }
    if (p.waypoints.length) setContext('TRAJET PROGRAMMÉ', `${p.waypoints.length} étape${p.waypoints.length === 1 ? '' : 's'} en file · les destinations sont suivies dans l’ordre.`, '⌖');
    else setContext('EXPLORATION', 'Cliquez pour ajouter une destination. Les vestiges se ramassent automatiquement au contact.', '⌖');
}

function repairWall() {
    const w = world.walls.find(v => v.id === selectedWall); if (!w || w.hp >= w.max) return;
    if (dist(world.player, wallApproach(w, world.player)) > TILE * 1.8) { toast('Approchez-vous de la coque pour la réparer.'); return; }
    if (world.equipment.repairKits > 0) { world.equipment.repairKits--; w.hp = Math.min(w.max, w.hp + 50); toast(`Kit utilisé · intégrité ${Math.ceil(w.hp)} %`); saveWorld(); renderHud(); return; }
    if (world.stock.a < 1 || world.stock.b < 1) { toast('Il faut 1 Alpha et 1 Bêta dans le stock, ou un kit de réparation.'); return; }
    const blockedCell = Math.floor(world.player.x / TILE) === w.x && Math.floor(world.player.y / TILE) === w.y;
    if (blockedCell) { toast('Éloignez-vous de cette section avant de la réparer.'); return; }
    world.stock.a--; world.stock.b--; w.hp = Math.min(w.max, w.hp + 25);
    toast(`Coque réparée · intégrité ${Math.ceil(w.hp)}%`); saveWorld(); renderHud();
}
function repairExternalShield(id) {
    const shield=world.externalShields.find(s=>s.id===id);if(!shield)return;
    if(dist(world.player,shield)>90){toast('Approchez-vous du bouclier extérieur.');return;}
    const cost={a:5,b:2};if(!payCost(cost)){toast(missingCost(cost));return;}
    shield.hp=Math.min(shield.maxHp,shield.hp+45);saveWorld();renderHud();toast(`Bouclier réparé · intégrité ${Math.ceil(shield.hp)} %.`);
}
function deposit() {
    const p = world.player;
    const depot = depotPosition();
    if (dist(p, depot) > 84) { toast('Approchez-vous du dépôt principal.'); routePlayer(depot, { kind: 'storage' }); return; }
    const amount = depositCarriedResources(world); if (!amount) return;
    p.goal = p.waypoints[0]?.goal || null; toast(`${amount} ressource${amount > 1 ? 's' : ''} déposée${amount > 1 ? 's' : ''} dans le refuge.`); saveWorld(); renderHud();
}
function pickCorpse(id) {
    const remains=world.corpses.find(corpse=>corpse.id===id);if(remains&&!isVital(remains)){if(collectCorpse(id)){saveWorld();renderHud();}return;}
    const free = carryCapacity() - world.player.carry.a - world.player.carry.b;
    if (free <= 0) { toast('Capacité de transport atteinte.'); return; }
    if (!collectCorpse(id)) return;
    saveWorld(); renderHud();
}
function collectCorpse(id,corpses=world.corpses,inventory=playerInventory) {
    const c = corpses.find(v => v.id === id); if (!c) return 0;
    if (!isVital(c)) {
        const moved=moveMaterial(playerMaterials,{[c.type]:c.amount},c.type);if(!moved)return 0;
        c.amount-=moved;if(!c.amount){const index=corpses.indexOf(c);if(index>=0)corpses.splice(index,1);if(selectedCorpse===c.id)selectedCorpse=null;}
        addFloater(actorGlobalPoint(c),`+${moved}`,MATERIALS[c.type].color);toast(tf('+{n} {name}',{n:moved,name:MATERIALS[c.type].name}));return moved;
    }
    const free = carryCapacity() - inventory.a - inventory.b;
    if (free <= 0) return 0;
    const amount = Math.min(free, c.amount);
    inventory[c.type] += amount; c.amount -= amount;
    if (!c.amount) {const index=corpses.indexOf(c);if(index>=0)corpses.splice(index,1);}
    if (!c.amount && selectedCorpse === c.id) selectedCorpse = null;
    toast(`${amount} ressource ${c.type === 'a' ? 'Alpha' : 'Bêta'} récupérée.`);
    return amount;
}
function collectNearbyCorpses(p=world.player,corpses=world.corpses,range=25) {
    const near = [...corpses].filter(c=>!c.inSpace).sort((a, b) => dist(p, a) - dist(p, b)).filter(c => dist(p, c) <= range);
    let collected = false;
    for (const c of near) {
        if (isVital(c) && playerInventory.a + playerInventory.b >= carryCapacity()) continue;
        if (collectCorpse(c.id,corpses,playerInventory)) collected = true;
    }
    if (collected) { saveWorld(); renderHud(); }
}

function costLabel(cost) {
    return `${cost.a?`<span class="alpha">${iconMarkup('◇')}${cost.a} Alpha</span>`:''}${cost.b?`<span class="beta">${iconMarkup('◈')}${cost.b} ${t('Bêta')}</span>`:''}${cost.researchCores?`<span class="research-core">${iconMarkup('✧')}${cost.researchCores} ${t('noyau de données')}</span>`:''}${Object.entries(cost.m||{}).map(([id,amount])=>`<span class="material-cost${(playerMaterials[id]||0)<amount?' short':''}" style="--material:${MATERIALS[id].color}"><img src="${materialIconUrl(id)}" alt="">${amount} ${t(MATERIALS[id].name)}</span>`).join('')}`;
}
function canAfford(cost) { if(cost.m)return canPayCost(world.stock,playerMaterials,cost);return world.stock.a >= (cost.a||0) && world.stock.b >= (cost.b||0) && (world.stock.researchCores||0)>=(cost.researchCores||0); }
function payCost(cost) {
    return cost.m?payMixedCost(world.stock,playerMaterials,cost):spendCost(world.stock, cost);
}
function shopCard({ kicker, icon, name, description, specs = [], cost, actions }) {
    const missing = cost && !canAfford(cost) ? `<small class="shop-missing">${missingCost(cost)}</small>` : '';
    return `<article class="shop-card"><div class="shop-card-top"><span class="shop-item-icon">${iconMarkup(icon)}</span><div><div class="shop-kicker">${kicker}</div><h2>${name}</h2></div></div><p class="shop-description">${description}</p><div class="shop-specs">${specs.map(s => `<span>${s}</span>`).join('')}</div>${cost ? `<div class="shop-cost">${costLabel(cost)}</div>${missing}` : ''}<div class="shop-actions">${actions}</div></article>`;
}
/** Everything the workshop can spend, read from the real reserves, at the top of the scrolling list. */
function workshopStock(){
    const chip=(icon,name,amount,color,title='')=>`<span class="material-chip${amount?'':' empty'}" style="--material:${color}" title="${t(title||name)}">${icon}<span><b>${amount}</b><small>${t(name)}</small></span></span>`;
    return `<section class="workshop-stock" aria-label="${t('Ressources disponibles')}"><p>${t('Transforme les matériaux récupérés dans l’espace. Alpha et Bêta viennent du dépôt, les matériaux de votre réserve globale.')}</p><div>${chip(iconMarkup('◇'),'Alpha',Math.floor(world.stock.a),'#73e6dc')}${chip(iconMarkup('◈'),'Bêta',Math.floor(world.stock.b),'#ffb85a')}${chip(iconMarkup('✧'),'Données',Math.floor(world.stock.researchCores||0),'#b9a8ff')}${MATERIAL_IDS.map(id=>chip(`<img class="ui-icon" src="${materialIconUrl(id)}" alt="">`,MATERIALS[id].name,playerMaterials[id],MATERIALS[id].color,MATERIALS[id].use)).join('')}${chip(iconMarkup('⛽'),'Carburant',Math.floor(playerInventory.fuel),'#ffc47b','Réserve globale de carburant')}</div></section>`;
}
function renderShop() {
    $('shopKicker').textContent=`ARSENAL · ${world.shipName.toUpperCase()}`;
    $('shopVesselDescription').textContent=t(`Achats payés avec le stock déposé dans ${world.shipName}. Les ressources des autres vaisseaux restent séparées.`);
    const tabs = {
        turrets: ['Tourelles', 'Défenses automatiques : elles ciblent les ennemis visibles à portée. Le réacteur doit fonctionner.'],
        suit: ['Combinaison', 'Améliore la résistance et débloque l’exploration extérieure avec une réserve d’oxygène.'],
        shield: ['Bouclier', 'Protection personnelle rechargeable et boucliers extérieurs qui couvrent réellement la coque.'],
        robots: ['Robots', 'Construis un réseau de stations, robots aspirateurs et transporteurs. Le terminal logistique doit être réparé et alimenté.'],
        installations: ['Installations', 'Équipement de soutien à usage unique et kits de réparation pour l’équipage et la coque.'],
        workshop: ['Atelier', 'Transforme les matériaux récupérés dans l’espace. Alpha et Bêta viennent du dépôt, les matériaux de votre réserve globale.'],
        exploration: ['Exploration', 'Équipements de repérage et découvertes récupérés dans les épaves spécialisées.']
    };
    document.querySelectorAll('[data-shop-tab]').forEach(button => {
        const active = button.dataset.shopTab === shopTab;
        button.classList.toggle('active', active); button.setAttribute('aria-selected', String(active));
    });
    $('shopTitle').textContent = t(tabs[shopTab][0]); $('shopTabHelp').textContent = t(tabs[shopTab][1]);
    const workshop=shopTab==='workshop',materialRow=$('shopMaterials');if(materialRow){materialRow.hidden=true;materialRow.textContent='';}
    $('shopOverlay').classList.toggle('workshop-open',workshop);
    let cards = '';
    if (shopTab === 'turrets') {
        for (const [type, spec] of Object.entries(TURRET_TYPES)) {
            const count = world.equipment.inventory[type];
            const upgrades = world.equipment.turretUpgrades;
            const range = Math.round(spec.range * (1 + upgrades.range * .12) / TILE), damage = turretStats(type).damage, cadence = (spec.cadence * (1 - upgrades.cadence * .1)).toFixed(2);
            const actions = `<button class="shop-action primary" data-buy-turret="${type}" ${canAfford(spec.cost) ? '' : 'disabled'}>Acheter</button><button class="shop-action" data-place-turret="${type}" ${count ? '' : 'disabled'}>Placer${count ? ` (${count})` : ''}</button>`;
            cards += shopCard({ kicker: 'Défense automatique', icon: spec.icon, name: spec.name, description: spec.description, specs: [`Portée : ${range} cases`, `Dégâts : ${damage} · cadence : ${cadence} s`, `<span class="shop-inventory">En réserve : ${count}</span>`, `Améliorations : portée ${upgrades.range}/5 · puissance ${upgrades.damage}/5 · cadence ${upgrades.cadence}/5`], cost: spec.cost, actions });
        }
        for (const [key, title, desc] of [['range', 'Longue portée', 'Augmente de 12 % la portée de chaque tourelle.'], ['damage', 'Condensateurs de tir', 'Augmente de 15 % les dégâts de chaque tourelle.'], ['cadence', 'Cycle accéléré', 'Réduit de 10 % le délai entre les tirs.']]) {
            const level = world.equipment.turretUpgrades[key], cost = TURRET_UPGRADE_COSTS[key];
            cards += shopCard({ kicker: `Amélioration ${level}/5`, icon: key === 'range' ? '◎' : key === 'damage' ? '✳' : 'ϟ', name: title, description: desc, specs: [`Niveau ${level} / 5`, 'S’applique à toutes les tourelles'], cost: level < 5 ? cost : null, actions: level >= 5 ? '<button class="shop-action" disabled>Niveau maximum</button>' : `<button class="shop-action primary" data-upgrade-turret="${key}" ${canAfford(cost) ? '' : 'disabled'}>Améliorer</button>` });
        }
    } else if (shopTab === 'suit') {
        const level = world.equipment.armorLevel, nextCost = ARMOR_COSTS[level];
        if (!nextCost) cards = shopCard({ kicker: 'Amélioration terminée', icon: '⬡', name: 'Combinaison renforcée', description: 'La combinaison a atteint son niveau maximum.', specs: [`Niveau : ${level} / ${ARMOR_COSTS.length}`, `Santé maximale : ${world.player.maxHealth} PV`], actions: '<button class="shop-action" disabled>Déjà au maximum</button>' });
        else cards = shopCard({ kicker: `Niveau ${level + 1}`, icon: '⬡', name: level ? 'Blindage composite' : 'Combinaison renforcée', description: 'Des plaques et un support vital améliorent ta résistance.', specs: [`Santé maximale : ${world.player.maxHealth} → ${world.player.maxHealth + 50} PV`, 'Effet permanent'], cost: nextCost, actions: `<button class="shop-action primary" data-buy-armor ${canAfford(nextCost) ? '' : 'disabled'}>Améliorer</button>` });
        const suit = world.equipment, suitCost=world.shipId==='starter'?STARTER_SUIT_COST:SUIT_COST;
        const suitOwned = suit.spaceSuitOwned || suit.spaceSuit;
        const suitCapacity = maxOxygen({ ...suit, spaceSuit: true });
        if (!suitOwned) cards += shopCard({ kicker: 'Requis pour sortir', icon: '◉', name: 'Combinaison spatiale', description: 'Permet de franchir le sas et de marcher réellement à l’extérieur. Après l’achat, équipe-la séparément depuis cette boutique.', specs: ['Autonomie initiale : 75 s', 'La réserve se recharge à bord'], cost: suitCost, actions: `<button class="shop-action primary" data-buy-suit ${canAfford(suitCost) ? '' : 'disabled'}>Acheter</button>` });
        else cards += shopCard({ kicker: suit.spaceSuit ? 'Équipement actif' : 'Combinaison en réserve', icon: '◉', name: 'Combinaison spatiale', description: suit.spaceSuit ? 'La combinaison est équipée et permet la sortie par le sas.' : 'Combinaison achetée. Équipe-la maintenant pour pouvoir sortir par le sas.', specs: [`Autonomie : ${suitCapacity} s`, 'La réserve se recharge à bord'], actions: suit.spaceSuit ? '<button class="shop-action" disabled>Déjà équipée</button>' : '<button class="shop-action primary" data-equip-suit>Équiper</button>' });
        if (suitOwned) {
            const proCost = PROFESSIONAL_SUIT_COST, tankCost = OXYGEN_UPGRADE_COST, tankLevel = suit.oxygenTankLevel || 0;
            cards += shopCard({ kicker: `Niveau ${suit.suitLevel}/2`, icon: '◉', name: 'Combinaison professionnelle', description: 'Renforce le système vital et donne accès au travail extérieur avancé, dont la pose de boucliers.', specs: [`Autonomie : ${suitCapacity} s → ${Math.ceil(maxOxygen({ ...suit, spaceSuit: true, suitLevel: 2 }))} s`, 'Niveau 2 requis pour poser un bouclier extérieur'], cost: suit.suitLevel < 2 ? proCost : null, actions: suit.suitLevel < 2 ? `<button class="shop-action primary" data-upgrade-suit ${canAfford(proCost) ? '' : 'disabled'}>Améliorer</button>` : '<button class="shop-action" disabled>Niveau professionnel acquis</button>' });
            cards += shopCard({ kicker: `Réservoir ${tankLevel}/3`, icon: '◌', name: 'Réservoir d’oxygène', description: 'Augmente la réserve maximale d’oxygène disponible à chaque sortie.', specs: [`Autonomie actuelle : ${suitCapacity} s`, `Bonus par niveau : +35 s`], cost: tankLevel < 3 ? tankCost : null, actions: tankLevel < 3 ? `<button class="shop-action primary" data-buy-oxygen ${canAfford(tankCost) ? '' : 'disabled'}>Installer</button>` : '<button class="shop-action" disabled>Capacité maximale</button>' });
        }
        cards += renderStorageCard();
    } else if (shopTab === 'shield') {
        const installed = world.equipment.shieldInstalled, shieldKits = world.equipment.shieldKits || 0;
        const shieldAction = installed ? '<button class="shop-action" disabled>Déjà équipé</button>' : shieldKits ? '<button class="shop-action primary" data-equip-shield>Équiper</button>' : `<button class="shop-action primary" data-buy-shield ${canAfford(SHIELD_COST) ? '' : 'disabled'}>Acheter</button>`;
        cards = shopCard({ kicker: installed ? 'Équipement actif' : shieldKits ? `En réserve · ${shieldKits}` : 'Protection personnelle', icon: '◈', name: 'Bouclier énergétique', description: installed ? 'Une barrière absorbe les attaques avant ta santé et se recharge quand tu n’es plus touché.' : shieldKits ? 'Bouclier acheté. Équipe-le séparément pour activer sa protection.' : 'Achète ce bouclier, puis équipe-le pour absorber les attaques avant ta santé.', specs: [`Capacité : ${shieldCapacity({ ...world.equipment, shieldInstalled: true })} PV`, `Recharge : ${SHIELD_REGEN} PV / s après ${SHIELD_DELAY} s sans dégâts`, installed ? `Charge actuelle : ${Math.ceil(world.player.shield)} / ${world.player.shieldMax} PV` : shieldKits ? 'Prêt à équiper' : 'Protection rechargeable'], cost: installed || shieldKits ? null : SHIELD_COST, actions: shieldAction });
        const shieldSystem = world.systems['shield-array'], canInstall = world.equipment.suitLevel >= 2 && shieldSystem?.repaired && shieldSystem.online && systemPowered(shieldSystem);
        const shieldCost = EXTERNAL_SHIELD_COST;
        cards += shopCard({ kicker: `Boucliers extérieurs · ${world.externalShields.length} installé(s)`, icon: '⬡', name: 'Générateur de bouclier de coque', description: 'À poser dehors, près d’une paroi. Réduit les dégâts de coque dans sa zone tant que le réacteur et le régulateur de bouclier fonctionnent.', specs: [`Portée : 4,5 cases · résistance : 100`, `Niveau de combinaison requis : 2`, `Régulateur : ${shieldSystem?.repaired && shieldSystem.online ? 'opérationnel' : 'à réparer et activer'}`], cost: shieldCost, actions: `<button class="shop-action primary" data-buy-external-shield ${canAfford(shieldCost) && canInstall ? '' : 'disabled'}>Acheter un générateur${world.equipment.externalShieldKits ? ` (${world.equipment.externalShieldKits} en réserve)` : ''}</button><button class="shop-action" data-place-external-shield ${world.equipment.externalShieldKits && canInstall && world.equipment.suitLevel >= 2 ? '' : 'disabled'}>Installer dehors</button>` });
        for (const shield of world.externalShields) { const repairCost={a:20,b:10};cards += shopCard({kicker:`Bouclier de coque · niveau ${shield.level}/5`,icon:'⬡',name:`Secteur ${shield.side}`,description:`Résistance ${Math.ceil(shield.hp)} / ${shield.maxHp} · portée ${Math.round(shield.range / TILE)} cases.`,specs:['Réparation complète et amélioration de portée'],cost:shield.level<5?repairCost:null,actions:shield.level<5?`<button class="shop-action primary" data-upgrade-external-shield="${shield.id}" ${canAfford(repairCost)?'':'disabled'}>Réparer / améliorer</button>`:'<button class="shop-action" disabled>Niveau maximum</button>'});}
    } else if (shopTab === 'robots') {
        const a = world.automation, upgrades = a.upgrades, linked = station => a.collectors.filter(r => r.stationId === station.id).length;
        cards += shopCard({ kicker: `Stations disponibles · ${a.kits.station} en réserve`, icon: '▦', name: 'Station de collecte', description: 'À placer dans une salle accessible. Recharge et stocke les ressources ramassées par ses robots.', specs: [`Stockage : ${60 + upgrades.station * 30} ressources`, `Rayon de service : ${Math.round((260 + upgrades.station * 35) / TILE)} cases`, 'Chaque station possède son propre stock'], cost: ROBOT_COSTS.station, actions: `<button class="shop-action primary" data-buy-station ${canAfford(ROBOT_COSTS.station) ? '' : 'disabled'}>Acheter</button><button class="shop-action" data-place-station ${a.kits.station ? '' : 'disabled'}>Placer (${a.kits.station})</button>` });
        const cost = ROBOT_COSTS.collector, readyStation = a.stations.some(s => s.online && linked(s) < 2);
        cards += shopCard({ kicker: `Robots · ${a.collectors.length} affecté(s) · ${a.kits.collector || 0} en réserve`, icon: '◉', name: 'Robot aspirateur MK-I', description: 'Récupère automatiquement Alpha et Bêta dans sa zone puis revient stocker sa cargaison à sa station. Achète-le, puis affecte-le séparément à une station.', specs: [`Capacité : ${20 + upgrades.collector * 10}`, `Vitesse : ${78 + upgrades.collector * 12} unités/s`, `Rayon : ${Math.round((260 + upgrades.collector * 45) / TILE)} cases`, `Station disponible : ${readyStation ? 'oui' : 'achète / place une station'}`], cost, actions: `<button class="shop-action primary" data-buy-collector ${canAfford(cost) ? '' : 'disabled'}>Acheter</button><button class="shop-action" data-assign-collector ${(a.kits.collector || 0) && readyStation ? '' : 'disabled'}>Affecter (${a.kits.collector || 0})</button>` });
        cards += shopCard({ kicker: `Transporteurs · ${a.transporters.length} affecté(s) · ${a.kits.transporter || 0} en réserve`, icon: '⇄', name: 'Robot transporteur', description: 'Dessert les stations dans son rayon, récupère leur stock et le ramène automatiquement au dépôt central. Achète-le, puis associe-le séparément au réseau.', specs: [`Capacité : ${30 + upgrades.transporter * 20}`, `Stations par tournée : ${2 + upgrades.transporter}`, `Rayon : ${Math.round((620 + upgrades.transporter * 100) / TILE)} cases`, `Stations installées : ${a.stations.length}`], cost: ROBOT_COSTS.transporter, actions: `<button class="shop-action primary" data-buy-transporter ${canAfford(ROBOT_COSTS.transporter) ? '' : 'disabled'}>Acheter</button><button class="shop-action" data-assign-transporter ${(a.kits.transporter || 0) && a.stations.length ? '' : 'disabled'}>Associer (${a.kits.transporter || 0})</button>` });
        for (const [key, title, costKey, desc] of [['station', 'Stockage et rayon des stations', 'stationUpgrade', '+30 de capacité et +35 de rayon par niveau.'], ['collector', 'Amélioration des aspirateurs', 'collectorUpgrade', '+10 de capacité, +12 de vitesse et +45 de rayon par niveau.'], ['transporter', 'Amélioration des transporteurs', 'transporterUpgrade', '+20 de capacité, +100 de rayon et une station de plus par tournée.']]) {
            const level = upgrades[key], price = ROBOT_COSTS[costKey];
            cards += shopCard({ kicker: `Amélioration ${level}/5`, icon: 'ϟ', name: title, description: desc, specs: ['Améliore tous les robots ou stations du type choisi'], cost: level < 5 ? price : null, actions: level < 5 ? `<button class="shop-action primary" data-upgrade-robot="${key}" ${canAfford(price) ? '' : 'disabled'}>Améliorer</button>` : '<button class="shop-action" disabled>Niveau maximum</button>' });
        }
        for (const station of a.stations) {
            const stored = station.stockA + station.stockB, assigned = a.collectors.filter(robot => robot.stationId === station.id).reduce((sum, robot) => sum + robot.carryA + robot.carryB, 0);
            const stationState = !station.online ? 'En pause' : stored + assigned >= station.capacity ? 'Stockage plein' : 'Stockage disponible';
            cards += `<article class="shop-card"><div class="shop-card-top"><span class="shop-item-icon">${iconMarkup('▦')}</span><div><div class="shop-kicker">Station ${station.id} · niveau ${station.level}</div><h2>Stock local</h2></div></div><p class="shop-description">${t(stationState)} · ${station.stockA} Alpha + ${station.stockB} Bêta · ${linked(station)} aspirateur(s).</p><div class="shop-specs"><span>${t('Capacité')} ${station.capacity} · ${t('Rayon')} ${Math.round(station.range / TILE)} ${t('cases')}</span></div><div class="shop-actions"><button class="shop-action" data-select-station="${station.id}">Localiser la station</button></div></article>`;
        }
        for (const robot of a.collectors) {
            cards += `<article class="shop-card"><div class="shop-card-top"><span class="shop-item-icon">${iconMarkup('◉')}</span><div><div class="shop-kicker">${t('Robot aspirateur')} ${robot.id} · ${automationModeLabel(robot, 'collector')}</div><h2>${t('Robot aspirateur')}</h2></div></div><p class="shop-description">${t('Station')} ${robot.stationId} · ${t('Destination')} : ${automationDestination(robot, 'collector')} · ${robot.carryA} Alpha + ${robot.carryB} Bêta / ${robot.capacity}.${robot.statusReason ? ` ${t(robot.statusReason)}` : ''}</p><div class="shop-actions"><button class="shop-action" data-select-collector="${robot.id}">${t('Localiser le robot')}</button><button class="shop-action" data-toggle-robot-kind="collector" data-toggle-robot-id="${robot.id}">${robot.enabled === false ? t('Activer le robot') : t('Désactiver le robot')}</button></div></article>`;
        }
        for (const carrier of a.transporters) cards += `<article class="shop-card"><div class="shop-card-top"><span class="shop-item-icon">${iconMarkup('⇄')}</span><div><div class="shop-kicker">${t('Transporteur')} ${carrier.id} · ${automationModeLabel(carrier, 'carrier')}</div><h2>${t('État de la tournée')}</h2></div></div><p class="shop-description">${carrier.carryA} Alpha + ${carrier.carryB} Bêta · ${t('Destination')} : ${automationDestination(carrier, 'carrier')} · ${t('capacité')} ${carrier.capacity}.${carrier.statusReason ? ` ${t(carrier.statusReason)}` : ''}</p><div class="shop-specs"><span>${carrier.stops.length} ${t('arrêt(s) cette tournée')}</span></div><div class="shop-actions"><button class="shop-action" data-select-carrier="${carrier.id}">${t('Localiser le robot')}</button><button class="shop-action" data-toggle-robot-kind="carrier" data-toggle-robot-id="${carrier.id}">${carrier.enabled === false ? t('Activer le robot') : t('Désactiver le robot')}</button></div></article>`;
    } else if (shopTab === 'workshop') {
        cards = renderWorkshop();
    } else if(shopTab==='exploration'){
        const scanner=world.equipment.resourceScannerOwned,active=world.equipment.resourceScanner,cost={a:40,b:18,researchCores:1};
        const actions=!scanner?`<button class="shop-action primary" data-buy-resource-scanner ${canAfford(cost)?'':'disabled'}>Acheter</button>`:active?'<button class="shop-action" data-toggle-resource-scanner>Désactiver</button>':'<button class="shop-action primary" data-toggle-resource-scanner>Équiper</button>';
        cards=shopCard({kicker:active?'Équipement actif':scanner?'En réserve':'Technologie scientifique',icon:'⌕',name:'Scanner de ressources MK-I',description:'Augmente la zone révélée autour de votre combinaison. Les objets cartographiés gardent leur position réelle et restent visibles sur la carte globale.',specs:[`Portée de détection : ${scanner&&active?'520':'320'} unités`,`${world.stock.researchCores||0} noyau(x) de données au dépôt`,scanner?'Achat débloqué · activation séparée':'Nécessite un noyau de données récupéré dans l’épave scientifique Kepler.'],cost:scanner?null:cost,actions})+renderExplorationCards();
    } else {
        cards += shopCard({ kicker: `Soins · ${world.equipment.medkits} en réserve`, icon: '✚', name: 'Trousse de soin', description: 'Restaure jusqu’à 50 points de santé. Achète la trousse, puis utilise-la séparément quand tu en as besoin.', specs: [`Santé actuelle : ${Math.ceil(world.player.health)} / ${world.player.maxHealth} PV`], cost: MEDKIT_COST, actions: `<button class="shop-action primary" data-buy-medkit ${canAfford(MEDKIT_COST) ? '' : 'disabled'}>Acheter</button><button class="shop-action" data-use-medkit ${world.equipment.medkits && world.player.health < world.player.maxHealth ? '' : 'disabled'}>Utiliser (${world.equipment.medkits})</button>` });
        cards += shopCard({ kicker: `Réparation · ${world.equipment.repairKits} en réserve`, icon: '⚒', name: 'Kit de réparation de coque', description: 'Permet de réparer une brèche sélectionnée sans consommer les ressources du dépôt. À utiliser près de la paroi endommagée.', specs: ['Répare jusqu’à 50 points de coque'], cost: REPAIR_KIT_COST, actions: `<button class="shop-action primary" data-buy-repair-kit ${canAfford(REPAIR_KIT_COST) ? '' : 'disabled'}>Acheter</button>` });
        for(const [field,kit,icon] of [['surgeArrestor','surgeKits','ϟ'],['hullRegen','hullRegenKits','⬡']]){const count=world.equipment[kit]||0,installed=world[field];if(!count&&!installed)continue;cards+=shopCard({kicker:installed?t('Installé sur ce vaisseau'):tf('En réserve : {n}',{n:count}),icon,name:t(ITEMS[kit].name),description:t(ITEMS[kit].use),specs:[t('Lié à ce vaisseau')],actions:installed?`<button class="shop-action" disabled>${t('Installé')}</button>`:`<button class="shop-action primary" data-install-module="${kit}">${t('Installer')}</button>`});}
        for(const id of ['oxygenCells','decontaminants','decoders'])if(world.equipment[id]>0)cards+=shopCard({kicker:tf('En réserve : {n}',{n:world.equipment[id]}),icon:SUPPLIES[id]?.icon||'⌗',name:t(ITEMS[id].name),description:t(ITEMS[id].use),specs:[],actions:''});
        cards += shopCard({ kicker: 'État des installations', icon: '⌬', name: 'Réseau énergétique', description: 'Le réacteur alimente les tourelles et les systèmes. Le terminal logistique active les robots; le régulateur active les boucliers extérieurs.', specs: [`Réacteur : ${systemPowered(world.systems.reactor) ? 'opérationnel' : 'à réparer / activer'}`, `Terminal robot : ${world.systems['robot-terminal']?.repaired && world.systems['robot-terminal']?.online ? 'actif' : 'inactif'}`, `Régulateur : ${world.systems['shield-array']?.repaired && world.systems['shield-array']?.online ? 'actif' : 'inactif'}`], actions: '<button class="shop-action" data-open-ship-status>Consulter les systèmes</button>' });
    }
    $('shopItems').innerHTML = (shopTab === 'workshop' ? workshopStock() : '') + cards; applyLocale($('shopItems'));
}
function openShop() {
    if (dead) return;
    if(isInExterior()){toast('La boutique est accessible depuis l’intérieur d’un vaisseau.');return;}
    placementType = null; selectedTurret = null; paused = true;
    $('pauseOverlay').hidden = true; $('shopOverlay').hidden = false;
    renderShop(); renderHud();
}
function closeShop() {
    $('shopOverlay').hidden = true;
    if (!dead) paused = false;
    renderHud();
}
function startTurretPlacement(type) {
    if (!TURRET_TYPES[type] || !world.equipment.inventory[type]) return;
    startPlacement(type);
}
function startPlacement(type) {
    if (type === 'station' && !world.automation.kits.station) return;
    if (type === 'external-shield' && !world.equipment.externalShieldKits) return;
    closeShop(); placementType = type; lastPointerWorld = null;
    toast(type === 'external-shield' ? 'Sors du vaisseau puis choisis un emplacement près de la coque.' : type === 'station' ? 'Choisis une case libre dans une salle accessible.' : 'Choisis une case libre dans une salle accessible du vaisseau.'); renderHud();
}
function cancelTurretPlacement() { placementType = null; lastPointerWorld = null; renderHud(); }
function installationPlacementProblem(type, cell) {
    const center = centerOf(cell.x, cell.y), kind = type === 'external-shield' ? 'externalShield' : type;
    const footprint = { ...INSTALLATION_FOOTPRINTS[kind], x: center.x, y: center.y };
    if (kind !== 'externalShield') {
        const room = roomAt(cell.x, cell.y);
        if (!pointInsideShip(center.x, center.y) || (room && !room.unlocked) || (kind === 'station' && !room)) return 'Choisis une case dans une salle accessible.';
        if(circleHitsFixture(world.player.x,world.player.y,PLAYER_RADIUS,footprint))return 'Éloignez-vous pour libérer cet emplacement.';
        const minX = Math.floor((center.x-footprint.halfW+.01)/TILE), maxX = Math.floor((center.x+footprint.halfW-.01)/TILE);
        const minY = Math.floor((center.y-footprint.halfH+.01)/TILE), maxY = Math.floor((center.y+footprint.halfH-.01)/TILE);
        for (let y=minY;y<=maxY;y++) for(let x=minX;x<=maxX;x++) if(isTerrainBlockedCell(x,y)) return 'Un mur ou un passage occupe cet emplacement.';
        const depot = { x:depotPosition().x, y:depotPosition().y, halfW:31, halfH:23 };
        if (rectsOverlap(footprint,depot,3)) return 'Garde l’accès au dépôt libre.';
        const doors = [...Object.values(world.rooms).flatMap(value => value.gates || []), world.airlock].filter(Boolean);
        if (doors.some(door => rectsOverlap(footprint,{x:(door.x+.5)*TILE,y:(door.y+.5)*TILE,halfW:20,halfH:20},2))) return 'Garde le passage de porte libre.';
        const module = installationFixtures().find(fixture => fixture.kind === 'system' && rectsOverlap(footprint,fixture,3));
        if (module) return 'Impossible : cet emplacement est déjà occupé par un module du vaisseau.';
        const other = installationFixtures().find(fixture => fixture.kind !== 'system' && rectsOverlap(footprint,fixture,3));
        if (other) return 'Impossible : une autre installation occupe déjà cet emplacement.';
        if (kind === 'turret' && world.turrets.some(turret => dist(turret,center)<68)) return 'Laisse un peu d’espace entre les tourelles.';
        if (kind === 'station' && world.automation.stations.some(station => dist(station,center)<70)) return 'Laisse un peu d’espace entre les stations.';
        return '';
    }
    if (pointInsideShip(world.player.x, world.player.y)) return 'Sors du vaisseau pour installer un bouclier sur la coque.';
    if (world.equipment.suitLevel < 2) return 'La combinaison professionnelle est nécessaire pour travailler sur la coque.';
    const edge = nearestHullBoundary(center);
    if (!edge || edge.distance < 25 || edge.distance > 115) return 'Choisis un emplacement extérieur libre près d’une paroi.';
    if (installationFixtures().some(fixture => rectsOverlap(footprint,fixture,3)) || world.externalShields.some(shield => dist(shield,center)<240)) return 'Une installation occupe déjà cet emplacement.';
    return '';
}
function nearbyFreeInstallationCell(type,origin){
    const room=roomAt(origin.x,origin.y);if((room&&!room.unlocked)||(type==='station'&&!room))return null;
    const candidates=[];
    for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){
        if(!dx&&!dy)continue;
        const candidate={x:origin.x+dx,y:origin.y+dy};
        if(roomAt(candidate.x,candidate.y)?.id!==(room?.id||undefined))continue;
        candidates.push(candidate);
    }
    candidates.sort((a,b)=>Math.hypot(a.x-origin.x,a.y-origin.y)-Math.hypot(b.x-origin.x,b.y-origin.y));
    return candidates.find(candidate=>!installationPlacementProblem(type,candidate))||null;
}
function placeTurret(pos) {
    const type = placementType, spec = TURRET_TYPES[type];
    let x = Math.floor(pos.x / TILE), y = Math.floor(pos.y / TILE), cell = centerOf(x, y), snapped=false;
    if (spec) {
        if (!world.equipment.inventory[type]) { cancelTurretPlacement(); return; }
        let problem = installationPlacementProblem(type,{x,y});if(problem){const alternative=nearbyFreeInstallationCell(type,{x,y});if(!alternative){toast(problem);return;}x=alternative.x;y=alternative.y;cell=centerOf(x,y);snapped=true;}
        world.equipment.inventory[type]--;
        world.turrets.push({ id: world.nextTurretId++, type, x: cell.x, y: cell.y, angle: -Math.PI / 2, nextShot: 0, targetId: 0 });
        world.installationFixturesCache=null;
        toast(`${spec.name} déployée · portée ${Math.round(turretStats(type).range / TILE)} cases.`);
    } else if (type === 'station') {
        const a = world.automation;
        if (!a.kits.station) { cancelTurretPlacement(); return; }
        let problem = installationPlacementProblem('station',{x,y});if(problem){const alternative=nearbyFreeInstallationCell('station',{x,y});if(!alternative){toast(problem);return;}x=alternative.x;y=alternative.y;cell=centerOf(x,y);snapped=true;}
        const room=roomAt(x,y);
        a.kits.station--;
        a.stations.push({ id: a.nextStationId++, x: cell.x, y: cell.y, roomId: room.id, stockA: 0, stockB: 0, capacity: 60 + a.upgrades.station * 30, range: 260 + a.upgrades.station * 35, level: 1 + a.upgrades.station, online: true });
        world.installationFixturesCache=null;
        toast('Station installée. Achète un aspirateur et répare le terminal logistique pour l’activer.');
    } else if (type === 'external-shield') {
        const equipment = world.equipment;
        if (!equipment.externalShieldKits) { cancelTurretPlacement(); return; }
        const problem = installationPlacementProblem('external-shield',{x,y}); if(problem){toast(problem);return;}
        const edge = nearestHullBoundary(cell);
        equipment.externalShieldKits--;
        world.externalShields.push({ id: world.nextShieldId++, x: cell.x, y: cell.y, side: edge.side, hp: 100, maxHp: 100, range: 180, level: 1 });
        world.installationFixturesCache=null;
        toast(`Bouclier installé côté ${edge.side}. Le régulateur et le réacteur doivent fonctionner.`);
    } else { cancelTurretPlacement(); return; }
    placementType = null; lastPointerWorld = null; saveWorld(); renderHud();
    if(snapped)toast('Installation posée sur la case libre la plus proche.');
}
function roomAt(x, y) { return Object.values(world.rooms).find(room => roomCellContains(Math.floor(x), Math.floor(y), room)); }
function turretStats(type) {
    const spec = TURRET_TYPES[type], upgrade = world.equipment.turretUpgrades;
    return { ...spec, range: spec.range * (1 + upgrade.range * .12), damage: Math.round(spec.damage * (1 + upgrade.damage * .15) * (1 + (world.equipment.turretCrystalLevel || 0) * .2)), cadence: spec.cadence * (1 - upgrade.cadence * .1) };
}
function buyTurret(type) {
    const spec = TURRET_TYPES[type]; if (!spec || !payCost(spec.cost)) { toast('Stock insuffisant : consulte les coûts Alpha et Bêta.'); return; }
    world.equipment.inventory[type]++; saveWorld(); renderShop(); renderHud(); toast(`${spec.name} ajoutée à la réserve.`);
}
function buyArmor() {
    const level = world.equipment.armorLevel, cost = ARMOR_COSTS[level];
    if (!cost || !payCost(cost)) { toast('Stock insuffisant pour cette amélioration.'); return; }
    const p = world.player, oldMax = p.maxHealth; world.equipment.armorLevel++; p.maxHealth += 50; p.health = Math.min(p.maxHealth, p.health + (p.maxHealth - oldMax));
    saveWorld(); renderShop(); renderHud(); toast(`Combinaison renforcée · santé maximale ${p.maxHealth} PV.`);
}
function buyShield() {
    if (world.equipment.shieldInstalled || world.equipment.shieldKits > 0) { toast('Le bouclier est déjà en réserve ou équipé.'); return; }
    if (!payCost(SHIELD_COST)) { toast(missingCost(SHIELD_COST)); return; }
    world.equipment.shieldKits++; saveWorld(); renderShop(); toast('Bouclier ajouté à la réserve · équipe-le séparément.');
}
function buySuit() {
    const cost=world.shipId==='starter'?STARTER_SUIT_COST:SUIT_COST;
    if (world.equipment.spaceSuitOwned || world.equipment.spaceSuit || !payCost(cost)) { toast(missingCost(cost) || 'La combinaison est déjà en réserve ou équipée.'); return; }
    world.equipment.spaceSuitOwned = true; world.equipment.suitLevel = 1;
    saveWorld(); renderShop(); toast('Combinaison ajoutée à la réserve · équipe-la séparément pour sortir.');
}
function equipSuit() {
    if (!world.equipment.spaceSuitOwned || world.equipment.spaceSuit) return;
    world.equipment.spaceSuit = true; world.player.oxygen = maxOxygen(world.equipment);
    saveWorld(); renderShop(); renderHud(); toast('Combinaison équipée · le sas est maintenant accessible.');
}
function equipShield() {
    if (world.equipment.shieldInstalled || !world.equipment.shieldKits) return;
    world.equipment.shieldKits--; world.equipment.shieldInstalled = true;
    world.player.shieldMax = shieldCapacity(world.equipment); world.player.shield = world.player.shieldMax; world.player.lastDamage = world.elapsed;
    saveWorld(); renderShop(); renderHud(); toast('Bouclier équipé · protection chargée.');
}
function buyProfessionalSuit() {
    if (world.equipment.suitLevel >= 2 || !payCost(PROFESSIONAL_SUIT_COST)) { toast(missingCost(PROFESSIONAL_SUIT_COST)); return; }
    world.equipment.suitLevel = 2; world.player.oxygen = maxOxygen(world.equipment);
    saveWorld(); renderShop(); renderHud(); toast('Combinaison professionnelle installée · travail extérieur avancé débloqué.');
}
function buyOxygenTank() {
    if (world.equipment.oxygenTankLevel >= 3 || !payCost(OXYGEN_UPGRADE_COST)) { toast(missingCost(OXYGEN_UPGRADE_COST)); return; }
    world.equipment.oxygenTankLevel++; world.player.oxygen = maxOxygen(world.equipment);
    saveWorld(); renderShop(); renderHud(); toast(`Réservoir amélioré · autonomie ${maxOxygen(world.equipment)} s.`);
}
function buyStation() { if (!payCost(ROBOT_COSTS.station)) { toast(missingCost(ROBOT_COSTS.station)); return; } world.automation.kits.station++; saveWorld(); renderShop(); toast('Station ajoutée à la réserve.'); }
function buyCollector() {
    const a = world.automation;
    if (!payCost(ROBOT_COSTS.collector)) { toast(missingCost(ROBOT_COSTS.collector)); return; }
    a.kits.collector = (a.kits.collector || 0) + 1;
    saveWorld(); renderShop(); toast('Robot aspirateur acheté · affecte-le séparément à une station.');
}
function assignCollector() {
    const a = world.automation, station = a.stations.find(s => s.online && a.collectors.filter(r => r.stationId === s.id).length < 2);
    if (!(a.kits.collector > 0) || !station) { toast('Il faut un aspirateur en réserve et une station disponible.'); return; }
    const level = a.upgrades.collector;
    a.collectors.push({ id: a.nextCollectorId++, stationId: station.id, x: station.x, y: station.y, carryA: 0, carryB: 0, capacity: 20 + level * 10, range: 260 + level * 45, speed: 78 + level * 12, enabled: true, mode: 'idle', statusReason: '', targetId: 0, path: [], blockedTargets: [] });
    a.kits.collector--; saveWorld(); renderShop(); renderHud(); toast(`Robot aspirateur affecté à la station ${station.id}.`);
}
function buyTransporter() {
    if (!payCost(ROBOT_COSTS.transporter)) { toast(missingCost(ROBOT_COSTS.transporter)); return; }
    world.automation.kits.transporter = (world.automation.kits.transporter || 0) + 1;
    saveWorld(); renderShop(); toast('Robot transporteur acheté · associe-le séparément au réseau.');
}
function assignTransporter() {
    const a = world.automation;
    if (!(a.kits.transporter > 0) || !a.stations.length) { toast('Il faut un transporteur en réserve et au moins une station installée.'); return; }
    const level = world.automation.upgrades.transporter, depot = depotPosition();
    a.transporters.push({ id: a.nextTransporterId++, x: depot.x, y: depot.y, carryA: 0, carryB: 0, capacity: 30 + level * 20, range: 620 + level * 100, speed: 88 + level * 14, enabled: true, mode: 'idle', statusReason: '', targetStationId: 0, path: [], stops: [], blockedStations: [] });
    a.kits.transporter--; saveWorld(); renderShop(); renderHud(); toast('Robot transporteur associé au réseau de stations.');
}
function upgradeRobots(kind) {
    const a = world.automation, key = kind === 'station' ? 'stationUpgrade' : kind === 'collector' ? 'collectorUpgrade' : 'transporterUpgrade', cost = ROBOT_COSTS[key];
    if (a.upgrades[kind] >= 5 || !payCost(cost)) { toast(missingCost(cost)); return; }
    a.upgrades[kind]++;
    if (kind === 'station') for (const s of a.stations) { s.capacity += 30; s.range += 35; s.level++; }
    if (kind === 'collector') for (const r of a.collectors) { r.capacity += 10; r.range += 45; r.speed += 12; }
    if (kind === 'transporter') for (const r of a.transporters) { r.capacity += 20; r.range += 100; r.speed += 14; }
    saveWorld(); renderShop(); toast(`${kind === 'station' ? 'Stations' : kind === 'collector' ? 'Aspirateurs' : 'Transporteurs'} améliorés au niveau ${a.upgrades[kind]}.`);
}
function upgradeTurrets(kind) {
    const cost = TURRET_UPGRADE_COSTS[kind], levels = world.equipment.turretUpgrades;
    if (!cost || levels[kind] >= 5 || !payCost(cost)) { toast(missingCost(cost || { a: 0, b: 0 })); return; }
    levels[kind]++; saveWorld(); renderShop(); renderHud(); toast(`Amélioration de ${kind === 'range' ? 'portée' : kind === 'damage' ? 'puissance' : 'cadence'} appliquée à toutes les tourelles.`);
}
function buyExternalShield() { if (!payCost(EXTERNAL_SHIELD_COST)) { toast(missingCost(EXTERNAL_SHIELD_COST)); return; } world.equipment.externalShieldKits++; saveWorld(); renderShop(); toast('Générateur ajouté à la réserve.'); }
function upgradeExternalShield(id) {
    const shield = world.externalShields.find(s => s.id === Number(id)); if (!shield) return;
    const cost = { a: 20, b: 10 }; if (shield.level >= 5 || !payCost(cost)) { toast(missingCost(cost)); return; }
    shield.level++; shield.maxHp += 30; shield.hp = shield.maxHp; shield.range += 25; saveWorld(); renderShop(); toast(`Bouclier extérieur renforcé au niveau ${shield.level}.`);
}
function buyMedkit() { if (!payCost(MEDKIT_COST)) { toast(missingCost(MEDKIT_COST)); return; } world.equipment.medkits++; saveWorld(); renderShop(); toast('Trousse ajoutée à la réserve · utilise-la séparément.'); }
function useMedkit() { if (!world.equipment.medkits || world.player.health >= world.player.maxHealth) return; world.equipment.medkits--; world.player.health = Math.min(world.player.maxHealth, world.player.health + 50); saveWorld(); renderShop(); renderHud(); toast('Trousse utilisée · santé restaurée.'); }
function buyRepairKit() { if (!payCost(REPAIR_KIT_COST)) { toast(missingCost(REPAIR_KIT_COST)); return; } world.equipment.repairKits++; saveWorld(); renderShop(); toast('Kit de réparation ajouté à la réserve.'); }
const RESOURCE_SCANNER_COST={a:40,b:18,researchCores:1};
function buyResourceScanner(){
    if(world.equipment.resourceScannerOwned){toast('Le scanner est déjà dans votre réserve.');return;}
    if(!payCost(RESOURCE_SCANNER_COST)){toast(missingCost(RESOURCE_SCANNER_COST));return;}
    world.equipment.resourceScannerOwned=true;world.equipment.resourceScanner=false;saveWorld();renderShop();renderHud();toast('Scanner de ressources acheté · équipez-le pour augmenter la portée de détection.');
}
function toggleResourceScanner(){
    if(!world.equipment.resourceScannerOwned){toast('Achetez d’abord le scanner de ressources.');return;}
    world.equipment.resourceScanner=!world.equipment.resourceScanner;saveWorld();renderShop();renderHud();toast(world.equipment.resourceScanner?'Scanner de ressources équipé · portée 520 unités.':'Scanner rangé · portée standard 320 unités.');
}
function lineOfSight(a, b) {
    const length = dist(a, b), steps = Math.ceil(length / 12);
    for (let i = 1; i < steps - 1; i++) {
        const t = i / steps, x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
        if (isTerrainBlockedCell(Math.floor(x / TILE), Math.floor(y / TILE))) return false;
    }
    return true;
}
function fireShot(a, b, color, weapon = '') {
    const space=isInExterior(),unit=space?hullScale():1,angle=Math.atan2(b.y-a.y,b.x-a.x);
    shots.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, color, weapon, life: .12, maxLife: .12, inSpace:space });
    muzzleFx(a.x+Math.cos(angle)*(weapon?26:16)*unit,a.y+Math.sin(angle)*(weapon?26:16)*unit,color,angle,{space,unit});impactFx(b.x,b.y,color,{space,unit,angle,power:weapon==='rail'?2:1});
}
const effectPlace=actor=>({space:!!actor.inSpace,unit:actor.inSpace?hullScale():1});
function enemyCollection(){return world.enemies;}
function corpseCollection(){return world.corpses;}
function killEnemy(e) {
    const enemies=enemyCollection(e),corpses=corpseCollection(e);if(!enemies.some(other=>other.id===e.id))return;
    // Same table and same remains aboard and outside; only the spread follows the local scale.
    const drops=rollLoot(e.type),spreadRadius=drops.length>1?17*(e.inSpace?exteriorActorScale():1):0,turn=Math.random()*Math.PI*2;
    drops.forEach((drop,index)=>{
        const angle=turn+index/drops.length*Math.PI*2;let x=e.x+Math.cos(angle)*spreadRadius,y=e.y+Math.sin(angle)*spreadRadius;
        if(!e.inSpace&&collidesAt(x,y,8)){x=e.x;y=e.y;}
        const remains={id:world.nextCorpseId++,inSpace:!!e.inSpace,type:drop.type,x,y,amount:drop.amount,spin:Math.random()*6};
        if(!remains.inSpace&&!pointInsideShip(x,y))releaseActorToSpace(remains);
        corpses.push(remains);
    });
    world.enemies=enemies.filter(other=>other.id!==e.id);
    deathFx(e,effectPlace(e));registerCreatureDeath(e);
    if (!e.inSpace&&e.roomId && !world.enemies.some(other => !other.inSpace&&other.roomId === e.roomId && other.active)) {
        const room = world.rooms[e.roomId]; if (room) { room.secured = true; toast(`${room.name} sécurisée · installations accessibles.`); }
    }
    if (selectedEnemy === e.id) selectedEnemy = null;
    toast(tf('{name} éliminé · {loot} à récupérer.',{name:creatureSpec(e.type).name,loot:lootLabel(drops)}));
}
function damageEnemy(e, amount) {
    if (!enemyCollection(e).some(other => other.id === e.id)) return;
    e.hp = Math.max(0, e.hp - damageAfterArmor(e.type, amount)); e.tookDamage = true; e.attackFlash = .16; e.hitStamp = world.elapsed; woundFx(e.x, e.y, e.type, effectPlace(e));
    if (e.hp <= 0) killEnemy(e);
}
function hurtPlayer(amount, reason) {
    const p = world.player; p.lastDamage = world.elapsed;
    const absorbed = Math.min(p.shield, amount); p.shield -= absorbed; p.health = Math.max(0, p.health - (amount - absorbed));
    if (p.health <= 0) playerDie(reason);
}

function spawnEnemy() {
    const activeThreats = world.enemies.filter(e => !e.inSpace&&e.active && (!e.roomId || world.rooms[e.roomId]?.unlocked)).length;
    if (activeThreats >= MAX_ENEMIES) return;
    const side = Math.floor(Math.random() * 4), offset = 12 + Math.floor(Math.random() * 16), c = side === 0 ? 3 : side === 1 ? 52 : offset, r = side === 2 ? 3 : side === 3 ? 36 : offset;
    const difficulty = SHIP_BLUEPRINTS[world.shipId].difficulty || 1;
    // A ship parked inside a region is boarded by that region's own fauna.
    const region = regionAt(currentVesselEntity() || { x: 0, y: 0 }, 200), kind = regionKind(region);
    const pos = centerOf(c, r), type = kind ? pickWeighted([...kind.spawn.table, ...kind.nests]) : world.shipId === 'cinder' && Math.random() < .16 ? 'stalker' : Math.random() < .28 ? 'brute' : 'skitter';
    const base = creatureSpec(type).hp;
    // Four out of five outside spawns use the open sas; the rest breach the hull.
    const routeStyle = Math.random() < .2 ? 'breach' : 'airlock';
    const e = { id: world.nextEnemyId++, roomId: '', active: true, routeStyle, breached: false, type, x: pos.x, y: pos.y, hp: base * difficulty, max: base * difficulty, mode: routeStyle === 'breach' ? 'wall' : 'hunt', targetId: '', path: [], nextPath: 0, hitAt: 0, hurtAt: 0, face: 0, step: 0, tookDamage: false, attackFlash: 0, roomTarget: null };
    e.bornStamp=world.elapsed;arrivalFx(e.x,e.y,type);world.enemies.push(e);
}
function weakestHull(from) {
    const perimeter = world.walls.filter(w => w.kind === 'hull' && w.hp > 0);
    perimeter.sort((a,b) => Math.hypot((a.x+.5)*TILE-from.x,(a.y+.5)*TILE-from.y) - Math.hypot((b.x+.5)*TILE-from.x,(b.y+.5)*TILE-from.y) || (a.hp / a.max) - (b.hp / b.max));
    return perimeter[0];
}
function enemyGoal(e) {
    if (e.mode === 'room') {
        const room = world.rooms[e.roomId];
        if (!room) return { x: e.x, y: e.y };
        const playerInRoom = pointInRoom(world.player.x, world.player.y, room);
        if (playerInRoom) return { x: world.player.x, y: world.player.y };
        const points = [];
        for (let y = room.y; y < room.y + room.h; y++) for (let x = room.x; x < room.x + room.w; x++) {
            if (roomCellContains(x, y, room) && !isBlockedCell(x, y)) points.push(centerOf(x, y));
        }
        const movingPoints = points.filter(point => dist(e, point) > TILE * .8), patrol = movingPoints.length ? movingPoints : points;
        if (!patrol.length) return { x: e.x, y: e.y };
        if (!e.roomTarget || dist(e, e.roomTarget) < 30) {
            const index = (Math.floor(world.elapsed / 2.5 + e.id) % patrol.length + patrol.length) % patrol.length;
            let target = patrol[index];
            if (patrol.length > 1 && dist(e, target) <= TILE) target = patrol[(index + 1) % patrol.length];
            e.roomTarget = target;
        }
        return e.roomTarget;
    }
    if (e.mode === 'hunt') return { x: world.player.x, y: world.player.y };
    const wall = world.walls.find(w => w.id === e.targetId);
    if (wall?.kind === 'hull' && wall.hp <= 0) {
        e.mode = 'enter';
        const p = wall.kind === 'hull' ? centerOf(wall.x + (wall.x <= 10 ? 1 : wall.x >= 47 ? -1 : 0), wall.y + (wall.y <= 8 ? 1 : wall.y >= 31 ? -1 : 0)) : centerOf(wall.x, wall.y);
        return p;
    }
    if (!wall || wall.kind !== 'hull' || wall.hp <= 0) { const next = weakestHull(e); e.targetId = next?.id || ''; }
    const chosen = world.walls.find(w => w.id === e.targetId) || weakestHull(e);
    return chosen ? wallApproach(chosen, e, !pointInsideShip(e.x,e.y)) : { x: world.player.x, y: world.player.y };
}

function updateInteriorEnemies(dt, { engagePlayer = true } = {}) {
    const p=world.player,difficulty=SHIP_BLUEPRINTS[world.shipId].difficulty||1;
    for (const e of [...world.enemies]) {
        if(e.inSpace||!world.enemies.some(other=>other.id===e.id)||!e.active)continue;
        const spec=creatureSpec(e.type);e.attackFlash=Math.max(0,e.attackFlash-dt);e.step+=dt*spec.stepRate;
        if(e.mode==='enter'&&pointInsideShip(e.x,e.y)){e.mode='hunt';e.path=[];}
        if(world.elapsed>=e.nextPath){
            const outsideHull=!pointInsideShip(e.x,e.y),mustBreach=!e.roomId&&e.routeStyle==='breach'&&outsideHull&&!e.breached;
            const routeToPlayer=mustBreach?[]:findPath(e,p,false,'enemy');
            if(routeToPlayer.length){e.mode='hunt';e.targetId='';e.path=routeToPlayer;}
            else if(mustBreach){e.mode='wall';const goal=enemyGoal(e);e.path=findPath(e,goal,true,'enemy');}
            else if(!e.roomId&&e.routeStyle==='airlock'&&outsideHull){e.mode='hunt';e.targetId='';e.path=findPath(e,centerOf(world.airlock.x,world.airlock.y),false,'enemy');}
            else if(!e.roomId&&e.routeStyle==='breach'&&e.breached&&outsideHull&&!routeToPlayer.length){e.mode='wall';e.targetId='';const goal=enemyGoal(e);e.path=findPath(e,goal,true,'enemy');}
            else if(!e.roomId&&['airlock','breach'].includes(e.routeStyle)){e.mode='hunt';e.path=[];}
            else{if(e.mode==='hunt')e.mode=e.roomId?'room':'wall';const goal=enemyGoal(e);e.path=findPath(e,goal,e.mode==='wall'&&!pointInsideShip(e.x,e.y),'enemy');}
            e.nextPath=world.elapsed+(e.mode==='hunt' ? .42 : .72);
        }
        if(e.path.length){
            const target=e.path[0],dx=target.x-e.x,dy=target.y-e.y,d=Math.hypot(dx,dy),step=spec.speed*difficulty*dt;
            if(d<=step+2){e.x=target.x;e.y=target.y;e.path.shift();}
            else{e.x+=dx/d*step;e.y+=dy/d*step;e.face=Math.atan2(dy,dx);}
        }
        if(engagePlayer&&(e.mode==='hunt'||e.mode==='room')&&dist(e,p)<(spec.ranged?200:spec.range)&&lineOfSight(e,p)){
            e.path=[];e.hitAt+=dt;
            if(e.hitAt>spec.interval){
                e.hitAt=0;e.attackFlash=.28;strikePlayer(e,spec,difficulty,p);
                if(p.health<=0)break;
            }
        }else if(e.mode==='wall'){
            const targetWall=world.walls.find(w=>w.id===e.targetId);
            if(targetWall?.kind==='hull'&&targetWall.hp>0&&dist(e,wallApproach(targetWall,e,!pointInsideShip(e.x,e.y)))<48){
                e.hitAt+=dt;
                if(e.hitAt>spec.wallInterval){
                    e.hitAt=0;e.attackFlash=.28;
                    let damage=spec.wallDamage*difficulty*(1-.18*(world.hullLevel||0));
                    const shieldSystem=world.systems['shield-array'];
                    if(shieldSystem?.repaired&&shieldSystem.online&&systemPowered(shieldSystem)){
                        const shield=world.externalShields.find(s=>s.hp>0&&dist(s,centerOf(targetWall.x,targetWall.y))<=s.range);
                        if(shield){shield.hp=Math.max(0,shield.hp-damage*.65);damage*=.22;}
                    }
                    targetWall.hp=Math.max(0,targetWall.hp-damage);{const spot=centerOf(targetWall.x,targetWall.y);burstFx(spot.x,spot.y,targetWall.hp<=0?{count:22,speed:190}:{count:6,speed:90});if(targetWall.hp<=0)smokeFx(spot.x,spot.y,{count:5});}
                    if(targetWall.hp<=0){e.breached=true;e.mode='enter';e.targetId='';e.path=[];e.nextPath=0;toast('Brèche détectée dans la coque.');}
                }
            }
        }
    }
    if(!engagePlayer)releaseExteriorActors();
}

function renderDeathRecovery() {
    const button = $('deathAdButton'); if (!button) return;
    const adsSeen = deathRecovery?.adsSeen || 0, kept = recoveredLoss(deathRecovery);
    button.className = 'btn-boost-ad'; button.type = 'button';
    // A death saved before the losses were kept has nothing left to give back.
    button.hidden = !deathRecovery || adsSeen >= 2;
    button.disabled = deathAdBusy;
    button.textContent = deathAdBusy ? t('🎬 Vidéo en cours…') : t(adsSeen === 0 ? '🎬 Regarder une publicité · récupérer la moitié' : '🎬 Regarder une seconde publicité · récupérer le reste');
    $('deathAdStatus').textContent = t(!deathRecovery ? 'Les ressources ont été perdues. Les équipements et le carburant restent intacts.' : adsSeen === 0
        ? 'Le stock déposé et les matériaux en réserve sont perdus. Une vidéo en rend la moitié, une seconde rend tout. Les ressources transportées restent perdues.'
        : adsSeen === 1 ? 'La moitié du stock et des matériaux est récupérée. Une seconde vidéo rend le reste.' : 'Tout le stock et tous les matériaux sont récupérés. Seules les ressources transportées restent perdues.');
    let list = $('deathLoss'); if (!list) { list = document.createElement('div'); list.id = 'deathLoss'; list.className = 'death-loss'; $('deathAdStatus').after(list); }
    const chip = (icon, name, color, now, total) => total ? `<span style="--material:${color}" class="${now ? now < total ? 'half' : 'full' : 'lost'}" title="${t(name)}">${icon}<b>${now}</b><small>/ ${total}</small></span>` : '';
    list.innerHTML = !deathRecovery ? '' : chip(iconMarkup('◇'), 'Alpha', '#73e6dc', kept.a, deathRecovery.a) + chip(iconMarkup('◈'), 'Bêta', '#ffb85a', kept.b, deathRecovery.b) + chip(iconMarkup('✧'), 'DONNÉES', '#b9a8ff', kept.researchCores, deathRecovery.researchCores)
        + MATERIAL_IDS.map(id => chip(`<img class="ui-icon" src="${materialIconUrl(id)}" alt="">`, MATERIALS[id].name, MATERIALS[id].color, kept.materials[id], deathRecovery.materials[id])).join('');
    list.hidden = !list.innerHTML;
}
const AD_MESSAGES = {
    interrupted: ['Vidéo interrompue avant la fin · publicité non validée, aucune récompense accordée.', 'warn'],
    unavailable: ['Aucune publicité disponible pour le moment · réessayez un peu plus tard. Rien n’a été perdu ni accordé.', 'warn'],
    offline: ['Connexion internet requise pour regarder une publicité · aucune récompense accordée.', 'warn'],
    error: ['Erreur pendant la lecture de la publicité · aucune récompense accordée, vous pouvez réessayer.', 'bad']
};
function watchDeathAd() {
    if (!dead || !deathRecovery || deathAdBusy || deathRecovery.adsSeen >= 2) return;
    const recovery = deathRecovery; let restored = '';
    deathAdBusy = true; renderDeathRecovery();
    runRewardedAd(showRewardedAd, {
        title: t('Dernière chance · The Last Refuge'),
        rewardText: t(recovery.adsSeen === 0
            ? 'Regardez la vidéo jusqu’au bout pour récupérer la moitié du stock et des matériaux perdus.'
            : 'Regardez cette seconde vidéo jusqu’au bout pour récupérer tout le stock et tous les matériaux.'),
        // Only reached when the provider itself reports the video as complete, once per attempt.
        grant: () => {
            if (!dead || deathRecovery !== recovery) return;
            recovery.adsSeen++;
            const kept = recoveredLoss(recovery);
            world.stock.a = kept.a; world.stock.b = kept.b; world.stock.researchCores = kept.researchCores; playerMaterials = createMaterialBag(kept.materials);
            restored = tf(recovery.adsSeen === 1 ? 'Publicité validée · la moitié est récupérée : {a} Alpha, {b} Bêta, {n} matériau(x).' : 'Publicité validée · tout est récupéré : {a} Alpha, {b} Bêta, {n} matériau(x).', { a: kept.a, b: kept.b, n: lossMaterials(kept) });
            deathAdBusy = false; renderDeathRecovery(); saveWorld(); renderHud();
        },
        settle: outcome => {
            if (deathRecovery === recovery) { deathAdBusy = false; renderDeathRecovery(); }
            if (outcome === 'validated') { if (restored) toast(restored, 5, 'good'); }
            else if (AD_MESSAGES[outcome]) toast(AD_MESSAGES[outcome][0], 5, AD_MESSAGES[outcome][1]);
        }
    });
}
function playerDie(reason = 'Signal vital interrompu.') {
    if (dead) return;
    if(inSpaceMap){inSpaceMap=false;$('spaceMapPanel').hidden=true;document.body.classList.remove('space-map-view');}
    $('toast').classList.remove('show'); toastTimer = 0;
    deathRecovery = lossRecord(world.stock, playerMaterials); playerMaterials = createMaterialBag();
    world.stock.a = 0; world.stock.b = 0;world.stock.researchCores=0;
    dead = true; paused = true; world.player.health = 0; loseUnsecuredResources(world); world.player.path = []; world.player.waypoints = []; world.player.goal = null;
    deathReason = reason;
    $('deathReason').textContent = t(reason);
    $('deathOverlay').hidden = false; renderDeathRecovery(); saveWorld(); renderHud();
}
function respawn() {
    resetSpaceInteractions(); world.player.contamination = 0; lastStage = 0;
    dead = false; paused = false; deathRecovery = null; deathAdBusy = false; $('deathOverlay').hidden = true;
    if(isInExterior()||exploration.currentVesselId!==exploration.originVesselId){
        const target=spatialWorld.entities.find(entity=>entity.id===exploration.originVesselId)||spatialWorld.entities.find(entity=>entity.primary),blueprintId=shipModel(target?.model).interiorBlueprint;
        if(target&&blueprintId){
            const spaceActors=detachSpaceActors(),equipment=world.equipment;
            if(exploration.currentVesselId==='ship-primary')syncPrimaryShipState();else syncCurrentVesselState();
            const saved=target.state?.interiorWorld;world=saved?.shipId===blueprintId?restoreWorld({world:saved}):makeWorld(blueprintId);
            attachSpaceActors(spaceActors);keepPersonalEquipment(equipment);
            rebuildGeometry();world.installationFixturesCache=null;exploration.currentVesselId=target.id;exploration.mode='interior';
        }
        exploration.velocity={x:0,y:0};exploration.moveTarget=null;exploration.airlockSequence=null;exploration.followCamera=true;document.body.classList.remove('space-exterior-view');
    }
    const p = world.player, start = SHIP_BLUEPRINTS[world.shipId].start; p.x = start.x * TILE; p.y = start.y * TILE; p.health = Math.ceil(p.maxHealth * .7); p.shield = p.shieldMax * .5; p.oxygen = maxOxygen(world.equipment); p.lastDamage = world.elapsed; p.carry = playerInventory; p.carry.a = 0; p.carry.b = 0; p.path = []; p.waypoints = []; p.goal = null;
    selectedWall = selectedCorpse = selectedEnemy = selectedTurret = selectedDoor = selectedSystem = selectedStation = selectedRobot = selectedExternalShield = null; centerCamera(); toast('Signal restauré · refuge toujours opérationnel.'); saveWorld(); renderHud();
}

function update(dt) {
    if(!paused||isPiloting())stepEffects(dt);
    ageToast(dt);
    if(recoverPlayerOutsideShipFloor())return;
    recoverInteriorViewIfDesynced();
    const oxygenNow=performance.now(),realSeconds=Math.max(0,(oxygenNow-oxygenWallClock)/1000);oxygenWallClock=oxygenNow;
    if(!paused&&!dead)sceneFade=Math.max(0,sceneFade-dt*1.8);
    if(!paused&&!dead&&world.equipment.spaceSuit){
        if(isInExterior()){
            const rate=oxygenRate(),oxygenCost=realSeconds*rate,hazard=surroundings.hazard>0;
            world.player.oxygen=Math.max(0,world.player.oxygen-oxygenCost);
            if(hazard&&oxygenNow-lastHazardWarning>12_000){lastHazardWarning=oxygenNow;toast(tf('Contamination active · oxygène consommé ×{rate} ({time} restant).',{rate:rateLabel(rate),time:oxygenSecondsLabel(world.player.oxygen/rate)}));}
            if(world.player.oxygen<=0){playerDie('Oxygène épuisé à l’extérieur.');}
            else if(world.player.oxygen<maxOxygen(world.equipment)*.25&&oxygenNow-lastOxygenWarning>12_000){lastOxygenWarning=oxygenNow;toast(`Oxygène faible · retournez à un sas rapidement (${oxygenSecondsLabel(world.player.oxygen)} restant).`);}
        }else world.player.oxygen=Math.min(maxOxygen(world.equipment),world.player.oxygen+realSeconds*5);
    }
    if(!dead&&(!paused||!$('pilotOverlay').hidden))updateEngineStartup(dt);
    if (inSpaceMap) {
        if(isPiloting()&&!paused&&!dead){updatePilotFlight(dt);world.elapsed+=dt;updateExteriorAmbient(dt,currentPlayerGlobalPosition());updateInteriorEnemies(dt,{engagePlayer:false});}
        if(isInExterior()&&!paused&&!dead)updateExterior(dt,{cameraOnly:true});
        updateSpaceMap(dt,{pan:!isPiloting()});return;
    }
    if (paused || dead) return;
    if (exploration.airlockSequence) { updateAirlockSequence(dt); updateCameraForExterior(dt); saveClock+=dt;if(saveClock>=1){saveClock=0;saveWorld();} return; }
    if(isPiloting()){
        updatePilotFlight(dt);
        world.elapsed+=dt;updateExteriorAmbient(dt,currentPlayerGlobalPosition());updateInteriorEnemies(dt,{engagePlayer:false});
        const current=mapCamera();current.zoom+=(current.targetZoom-current.zoom)*Math.min(1,dt*7.5);if(spaceZoomAnchor){current.x=spaceZoomAnchor.worldX-(spaceZoomAnchor.screenX-viewW/2)/current.zoom;current.y=spaceZoomAnchor.worldY-(spaceZoomAnchor.screenY-viewH/2)/current.zoom;if(Math.abs(current.targetZoom-current.zoom)<.0005)spaceZoomAnchor=null;}
        clampMapCamera();return;
    }
    if (isInExterior()) {
        updateExterior(dt);updateCameraForExterior(dt);
        saveClock+=dt;if(saveClock>=2){saveClock=0;saveWorld();}
        uiClock+=dt;if(uiClock>=.18){uiClock=0;renderHud();}
        return;
    }
    world.elapsed += dt; world.spawnClock += dt;
    const vessel=currentVesselEntity();updateExteriorAmbient(dt,vessel?{x:vessel.x,y:vessel.y}:exploration.position);
    if (world.spawnClock >= SPAWN_SECONDS) { world.spawnClock %= SPAWN_SECONDS; if(SHIP_BLUEPRINTS[world.shipId].spawnEnabled!==false)spawnEnemy(); }
    const p = world.player, ax = (held.has('ArrowRight') || held.has('d') || held.has('D')) - (held.has('ArrowLeft') || held.has('a') || held.has('A') || held.has('q') || held.has('Q')),
        ay = (held.has('ArrowDown') || held.has('s') || held.has('S')) - (held.has('ArrowUp') || held.has('w') || held.has('W') || held.has('z') || held.has('Z'));
    if (ax || ay) {
        camera.followPlayer = true; document.body.classList.remove('camera-free-view');
        p.goal = null; p.path = []; p.waypoints = []; const mag = Math.hypot(ax, ay), speed = 155 * dt / mag;
        const nx = p.x + ax * speed, ny = p.y + ay * speed;
        if (!collidesAt(nx, p.y, 9)) p.x = nx;
        else if (!world.equipment.spaceSuit && touchesShipBoundary(nx, p.y, 9)) warnSuitRequired();
        if (!collidesAt(p.x, ny, 9)) p.y = ny;
        else if (!world.equipment.spaceSuit && touchesShipBoundary(p.x, ny, 9)) warnSuitRequired();
        p.face = Math.atan2(ay, ax); p.step += dt * 10;
    } else {
        settleWaypoints();
    }
    if (!(ax || ay) && p.path.length) {
        const next = p.path[0], dx = next.x - p.x, dy = next.y - p.y, d = Math.hypot(dx, dy), step = 130 * dt;
        if (d < Math.max(step, 5)) {
            if (!collidesAt(next.x,next.y,9)) { p.x = next.x; p.y = next.y; p.path.shift(); }
            else { p.path = []; beginNextWaypoint(); }
        } else {
            const nx=p.x+dx/d*step,ny=p.y+dy/d*step;
            if (!collidesAt(nx,ny,9)) { p.x=nx; p.y=ny; p.face=Math.atan2(dy,dx); p.step+=dt*9; }
            else { p.path=[]; beginNextWaypoint(); }
        }
    }
    if(transitionThroughHullBreach())return;
    collectNearbyCorpses();
    if (dist(p, depotPosition()) < 58 && (p.carry.a + p.carry.b + (p.carry.researchCores||0))) deposit();
    if (!(ax || ay)) settleWaypoints();
    for (const c of world.corpses) c.spin += dt * (c.type === 'a' ? .4 : -.35);

    // The suit pistol and every deployed turret select their nearest visible target automatically.
    p.weaponCooldown = Math.max(0, p.weaponCooldown - dt);
    if (p.weaponCooldown <= 0) {
        const target = world.enemies.filter(e => !e.inSpace&&e.active && !e.hidden && dist(p, e) <= 360 && lineOfSight(p, e)).sort((a, b) => dist(p, a) - dist(p, b))[0];
        if (target) { p.face = Math.atan2(target.y - p.y, target.x - p.x); fireShot(p, target, '#8ef3ff'); damageEnemy(target, playerWeaponDamage()); p.weaponCooldown = weaponReload(); }
    }
    for (const turret of world.turrets) {
        const spec = turretStats(turret.type);
        if (!systemPowered(world.systems.reactor)) continue;
        if (world.elapsed < turret.nextShot) continue;
        const target = world.enemies.filter(e => !e.inSpace&&e.active && dist(turret, e) <= spec.range && lineOfSight(turret, e)).sort((a, b) => dist(turret, a) - dist(turret, b))[0];
        if (target) { turret.angle = Math.atan2(target.y - turret.y, target.x - turret.x); turret.targetId = target.id; fireShot(turret, target, spec.color, turret.type); turret.firedAt=world.elapsed; damageEnemy(target, spec.damage); turret.nextShot = world.elapsed + spec.cadence; }
        else turret.targetId = 0;
    }
    if (p.shield < p.shieldMax && world.elapsed - p.lastDamage >= shieldDelay()) p.shield = Math.min(p.shieldMax, p.shield + shieldRegen() * dt);
    shots = shots.filter(shot => (shot.life -= dt) > 0);

    updateInteriorEnemies(dt);
    const terminal = world.systems['robot-terminal'];
    runAutomation(dt, { powered: !!(terminal?.repaired && terminal.online && systemPowered(terminal)), findPath, canMove: (x, y, radius) => !collidesWithTerrainAt(x, y, radius) });
    revealAroundPlayer();tickVesselUpkeep(dt);tickCacheActivity(dt);tickToxicClouds(dt);tickContamination(dt);if(dead)return;
    bestiaryClock+=dt;if(bestiaryClock>=.6){bestiaryClock=0;identifyNearbyCreatures();}
    camera.zoom += (camera.targetZoom - camera.zoom) * Math.min(1, dt * 9);
    if (camera.followPlayer) { camera.x = p.x; camera.y = p.y; }
    clampCamera();
    saveClock += dt; if (saveClock >= 4) { saveClock = 0; saveWorld(); }
    uiClock += dt; if (uiClock >= .18) { uiClock = 0; renderHud(); }
}

function updateSpaceMap(dt,{pan=!isPiloting()}={}) {
    mapClock+=dt;const current=mapCamera();
    const zoomStep=Math.min(1,dt*7.5),previousZoom=current.zoom;
    if(!tickMapMove(dt))current.zoom+=(current.targetZoom-current.zoom)*zoomStep;
    if(spaceZoomAnchor){
        current.x=spaceZoomAnchor.worldX-(spaceZoomAnchor.screenX-viewW/2)/current.zoom;
        current.y=spaceZoomAnchor.worldY-(spaceZoomAnchor.screenY-viewH/2)/current.zoom;
        if(Math.abs(current.targetZoom-current.zoom)<.0005)spaceZoomAnchor=null;
    }
    const ax=(held.has('ArrowRight')||held.has('d')||held.has('D'))-(held.has('ArrowLeft')||held.has('a')||held.has('A')||held.has('q')||held.has('Q'));
    const ay=(held.has('ArrowDown')||held.has('s')||held.has('S'))-(held.has('ArrowUp')||held.has('w')||held.has('W')||held.has('z')||held.has('Z'));
    if(pan&&(ax||ay)){mapMove=null;const scale=1/Math.max(current.zoom,.05),magnitude=Math.hypot(ax,ay);current.x+=ax/magnitude*760*scale*dt;current.y+=ay/magnitude*760*scale*dt;}
    if(isPiloting()&&exploration.followCamera){const ship=pilotShipEntity();if(ship){current.x=ship.x;current.y=ship.y;}}
    clampMapCamera();
    saveClock+=dt;if(saveClock>=4){saveClock=0;saveWorld();}
    uiClock+=dt;if(uiClock>=.18){uiClock=0;renderSpaceMapPanel();if(isInExterior())renderHud();else renderRegionHud();}
    if(Math.abs(previousZoom-current.zoom)>.0001)$('zoomLabel').textContent=`${Math.round(current.zoom*100)}%`;
}

function exteriorAxes(){
    return {
        x:(held.has('ArrowRight')||held.has('d')||held.has('D'))-(held.has('ArrowLeft')||held.has('a')||held.has('A')||held.has('q')||held.has('Q')),
        y:(held.has('ArrowDown')||held.has('s')||held.has('S'))-(held.has('ArrowUp')||held.has('w')||held.has('W')||held.has('z')||held.has('Z'))
    };
}
/** The straight way between an airlock and open space is always free. */
function inAirlockLane(entity,entrance,point){const out=shipEntranceOutward(entity),x=point.x-entrance.x,y=point.y-entrance.y,along=x*out.x+y*out.y;return along>0&&along<150&&Math.abs(x*out.y-y*out.x)<24;}
function exteriorObstacleAt(point,radius=PLAYER_RADIUS){
    const nearby=querySpatialEntities(spatialIndex,{left:point.x-radius-180,right:point.x+radius+180,top:point.y-radius-180,bottom:point.y+radius+180},{discoveredOnly:false});
    // Rocks drifting under a parked ship never seal its airlock.
    const openBay=nearby.some(entity=>(entity.type==='wreck'||entity.type==='player-ship')&&dist(point,vesselEntrance(entity)||{x:Infinity,y:0})<96);
    for(const entity of nearby){
        if(openBay&&(entity.type==='asteroid'||entity.type==='debris'))continue;
        const model=shipModel(entity.model),entrance=vesselEntrance(entity);
        if(['wreck','player-ship'].includes(entity.type)||(entity.type==='structure'&&entity.model==='station')){
            if(entrance&&(dist(point,entrance)<52||inAirlockLane(entity,entrance,point)))continue;
            if(overlapsShipHull(entity,point,radius,model))return entity;
        }else if(entity.type==='asteroid'||(entity.type==='debris'&&Math.max(entity.width,entity.height)>150)){
            const local=worldToShipHull(entity,point),padX=radius/Math.max(1,entity.width*.5),padY=radius/Math.max(1,entity.height*.5);
            if(local.x*local.x/(1+padX)**2+local.y*local.y/(1+padY)**2<1)return entity;
        }else if(entity.type==='structure'&&entity.model==='antenna'){
            const local=worldToShipHull(entity,point);
            if(Math.abs(local.x)<1+radius/Math.max(1,entity.width*.5)&&Math.abs(local.y)<1+radius/Math.max(1,entity.height*.5))return entity;
        }
    }
    return null;
}
function spawnExteriorCreature(center=exploration.position){
    const vessel=currentVesselEntity(),scale=exteriorActorScale(),difficulty=SHIP_BLUEPRINTS[world.shipId].difficulty||1;if(!vessel)return false;
    let point=null;
    for(let attempt=0;attempt<48&&!point;attempt++){
        const angle=Math.random()*Math.PI*2,radius=220+Math.random()*360,candidate={x:center.x+Math.cos(angle)*radius,y:center.y+Math.sin(angle)*radius};
        if(!exteriorObstacleAt(candidate,15*scale))point=candidate;
    }
    if(!point)return false;
    const plan=regionSpawnPlan(center);
    if(plan){const type=pickWeighted(plan.table),spec=creatureSpec(type);spawnSpacePack(type,point,plan.region,Math.max(1,Math.round((spec.group||1)*(.5+Math.random()*.5))));return true;}
    const type=world.shipId==='cinder'&&Math.random()<.16?'stalker':Math.random()<.28?'brute':'skitter',base=creatureSpec(type).hp;
    world.enemies.push({id:world.nextEnemyId++,inSpace:true,roomId:'',routeStyle:'space',mode:'space',type,x:point.x,y:point.y,hp:base*difficulty,max:base*difficulty,active:true,face:Math.atan2(center.y-point.y,center.x-point.x),step:0,attackFlash:0,hitAt:0,hurtAt:0,tookDamage:false,weaponCooldown:0,wander:Math.random()*Math.PI*2,path:[],nextPath:0,bornStamp:world.elapsed});arrivalFx(point.x,point.y,type,{space:true,unit:scale});return true;
}
function stepExteriorCreature(enemy,dt,target=null){
    if(creatureSpec(enemy.type).behavior!=='hunter'){stepRegionalCreature(enemy,dt,target);return;}
    const scale=exteriorActorScale(),distance=target?dist(enemy,target):Infinity,hunting=!!target&&distance<2600&&distance>48;
    enemy.attackFlash=Math.max(0,enemy.attackFlash-dt);enemy.step+=dt*creatureSpec(enemy.type).stepRate;
    let heading,speed;
    if(hunting){heading=Math.atan2(target.y-enemy.y,target.x-enemy.x);speed=creatureSpec(enemy.type).speed;}
    else{enemy.wander=(enemy.wander||0)+Math.sin(world.elapsed+enemy.step)*dt*.25;heading=enemy.wander;speed=50;}
    const side=Number(enemy.id.toString().replace(/\D/g,''))%2?1:-1,offsets=hunting?[0,side*.55,-side*.55,side*1.1,-side*1.1,side*1.7,-side*1.7,Math.PI]:[0,side*.7,-side*.7,side*1.4,-side*1.4,Math.PI];
    for(const offset of offsets){const angle=heading+offset,next={x:enemy.x+Math.cos(angle)*speed*scale*dt,y:enemy.y+Math.sin(angle)*speed*scale*dt};if(exteriorObstacleAt(next,15*scale))continue;enemy.x=next.x;enemy.y=next.y;enemy.face=angle;return;}
}
function updateExteriorAmbient(dt,center=exploration.position){
    tickExteriorSpawns(dt,center);
    for(const enemy of world.enemies)if(enemy.inSpace&&enemy.active&&dist(enemy,center)<SIMULATION_RANGE)stepExteriorCreature(enemy,dt);
}
function updateExteriorCombat(dt){
    const p=exploration.position,scale=exteriorActorScale();world.elapsed+=dt;
    tickExteriorSpawns(dt,p);tickRegionResidents(dt,p);
    const difficulty=SHIP_BLUEPRINTS[world.shipId].difficulty||1;
    for(const enemy of [...world.enemies]){
        if(!enemy.inSpace)continue;
        if(!enemy.active||dist(enemy,p)>2600)continue;stepExteriorCreature(enemy,dt,p);
        const spec=creatureSpec(enemy.type),ready=!enemy.calm&&!enemy.hidden&&!['flee','reveal'].includes(enemy.mood),reach=dist(enemy,p)<spec.range*scale&&(!spec.ranged||!exteriorLineBlocker(enemy,p));
        if(ready&&reach){enemy.hitAt+=dt;if(enemy.hitAt>spec.interval){enemy.hitAt=0;enemy.attackFlash=.28;strikePlayer(enemy,spec,enemy.power||difficulty,p);if(dead)break;}}
        else if(spec.ranged)enemy.hitAt=Math.max(0,enemy.hitAt-dt*1.5);
    }
    const player=world.player;player.weaponCooldown=Math.max(0,player.weaponCooldown-dt);
    if(player.weaponCooldown<=0&&disruptClock<=0){const range=Math.min(360*scale,sightRadius()),target=world.enemies.filter(enemy=>enemy.inSpace&&enemy.active&&!enemy.hidden&&(!enemy.calm||enemy.id===selectedEnemy)&&dist(p,enemy)<=range).sort((a,b)=>dist(p,a)-dist(p,b))[0];if(target){player.face=exploration.facing=Math.atan2(target.y-p.y,target.x-p.x);fireShot(p,target,'#8ef3ff');damageEnemy(target,playerWeaponDamage());player.weaponCooldown=weaponReload();}}
    if(player.shield<player.shieldMax&&world.elapsed-player.lastDamage>=shieldDelay())player.shield=Math.min(player.shieldMax,player.shield+shieldRegen()*dt);
    for(const corpse of world.corpses)corpse.spin+=dt*(corpse.type==='a'?.4:-.35);
    shots=shots.filter(shot=>{if(!shot.inSpace)return false;shot.life-=dt;return shot.life>0;});
}
// ---- V9-V11: regions, fauna, extraction and salvage -------------------------------------------------
const playerWeaponDamage=()=>Math.round((WEAPON_DAMAGE+5*(world.equipment.weaponLevel||0))*(hasDiscovery('xeno-archive')?1.15:1));
const weaponReload=()=>.55*contaminationStage(world.player.contamination||0).reload;
const shieldRegen=()=>SHIELD_REGEN*(world.equipment.phaseLevel?2:1),shieldDelay=()=>SHIELD_DELAY/(world.equipment.phaseLevel?2:1);
const drillBoost=()=>world.equipment.singularityLevel?1.5:1;
const hasDiscovery=id=>!!spatialWorld?.discoveries?.[id];
const scannerActive=()=>world.equipment.resourceScanner&&disruptClock<=0;
const suitGear=()=>({...world.equipment,resourceScanner:scannerActive()});
const suitNow=()=>suitExposure(surroundings,suitGear());
const shipNow=()=>shipExposure(surroundings,world);
const rateLabel=value=>(Math.round(value*100)/100).toString();
/** Oxygen used per second outside: 1 in clean space, more in a zone or with a contaminated suit. */
const oxygenRate=()=>suitNow().oxygen+contaminationStage(world.player.contamination||0).oxygen;
const filteredOxygen=()=>suitExposure({...emptyConditions(),oxygen:2},world.equipment).oxygen;
/** How far the suit or the ship really sees; gas clouds shorten it. */
function sightRadius(){const sight=inSpaceMap&&!isInExterior()?1:isInExterior()?suitNow().sight:isPiloting()?1-(1-surroundings.sight)*(scannerActive()?.65:1):1;return sight>.97?Infinity:(isPiloting()?2100:880)*sight;}
/** Worn thrusters push less; a surge never stops the ship for more than a moment. */
function thrusterCondition(){const list=Object.values(world.systems).filter(system=>system.id.startsWith('thruster')&&system.repaired);return list.length?.6+.4*list.reduce((sum,system)=>sum+system.hp,0)/list.length/100:1;}
const flightTuning=flight=>{const zone=shipNow();return {acceleration:FLIGHT_LIMITS.acceleration*(1+.14*(flight?.engineLevel||0))*thrusterCondition()*zone.thrust,fuelPerUnit:FLIGHT_LIMITS.fuelPerUnit*(1-.1*(flight?.engineLevel||0))*zone.fuel,...(flight?.overdrive?{velocity:FLIGHT_LIMITS.velocity*1.25}:{})};};
const knownRegion=region=>region&&spatialWorld.regions[region.id].status!=='unknown';
const chartedRegion=region=>region&&['discovered','visited'].includes(spatialWorld.regions[region.id].status);
function missingMixedCost(cost){
    const missing=missingForCost(world.stock,playerMaterials,cost),parts=[];
    if(missing.a)parts.push(`${missing.a} Alpha`);if(missing.b)parts.push(`${missing.b} ${t('Bêta')}`);if(missing.researchCores)parts.push(`${missing.researchCores} ${t('noyau de données')}`);
    for(const [id,amount] of Object.entries(missing.m||{}))parts.push(`${amount} ${t(MATERIALS[id].name)}`);
    return parts.length?tf('Ressources insuffisantes · manque {list}.',{list:parts.join(', ')}):'';
}
function lootLabel(drops){
    return drops.map(drop=>`${drop.amount} ${drop.type==='a'?'Alpha':drop.type==='b'?t('Bêta'):t(MATERIALS[drop.type].name)}`).join(' · ')||t('aucun vestige');
}
function materialsLabel(materials){return MATERIAL_IDS.filter(id=>materials?.[id]>0).map(id=>`${materials[id]} ${t(MATERIALS[id].name)}`).join(' · ');}
function containerLabel(loot){
    return [loot.alpha?`${loot.alpha} Alpha`:'',loot.beta?`${loot.beta} ${t('Bêta')}`:'',loot.fuel?`${loot.fuel} ${t('carburant')}`:'',loot.researchCores?`${loot.researchCores} ${t('noyau de données')}`:'',materialsLabel(loot.materials),...Object.entries(loot.items||{}).map(([id,amount])=>`${amount} ${t(ITEM_LABELS[id])}`)].filter(Boolean).join(' · ');
}
function addFloater(point,text,color='#e9f1f2'){floaters.push({x:point.x,y:point.y,text,color,life:1.1,drift:floaters.length%3});if(floaters.length>24)floaters.shift();}
function keepPersonalEquipment(equipment){
    world.equipment=equipment;world.player.maxHealth=100+(equipment.armorLevel||0)*50;world.player.shieldMax=shieldCapacity(equipment);
}
function resetSpaceInteractions(){clearEffects();cacheActivity=null;selectedCache=null;spaceActivity=null;pendingInteractionId=null;fuses=[];toxicClouds=[];floaters=[];strikes=[];disruptClock=0;cloudExposure=0;surroundings=emptyConditions();enteredZone='';}
// Creatures and remains outside belong to open space: they follow the traveller's world, not one hull.
function detachSpaceActors(){
    const enemies=world.enemies.filter(enemy=>enemy.inSpace),corpses=world.corpses.filter(corpse=>corpse.inSpace);
    world.enemies=world.enemies.filter(enemy=>!enemy.inSpace);world.corpses=world.corpses.filter(corpse=>!corpse.inSpace);
    for(const enemy of enemies)if(enemy.nestId)storeResident(enemy);
    return {enemies:enemies.filter(enemy=>!enemy.nestId),corpses};
}
function attachSpaceActors(actors){
    for(const enemy of actors.enemies)world.enemies.push({...enemy,id:world.nextEnemyId++});
    for(const corpse of actors.corpses)world.corpses.push({...corpse,id:world.nextCorpseId++});
    selectedEnemy=null;selectedCorpse=null;
}
function runAutomation(dt,ops){
    // Robots only vacuum Alpha and Bêta: material remains stay on the floor for the player.
    const others=world.corpses.filter(corpse=>!isVital(corpse));
    if(others.length)world.corpses=world.corpses.filter(isVital);
    tickAutomation(world,dt,ops);
    if(others.length)world.corpses.push(...others);
}

// -- Creatures
function regionSpawnPlan(center){
    const region=regionAt(center,220),kind=regionKind(region);if(!kind)return null;
    return {region,table:regionSpawns(region),max:kind.spawn.max+Math.max(0,region.danger-3),interval:Math.max(6,kind.spawn.interval-region.danger)};
}
function tickExteriorSpawns(dt,center){
    const plan=regionSpawnPlan(center),interval=plan?.interval||SPAWN_SECONDS;world.spaceSpawnClock+=dt;if(world.spaceSpawnClock<interval)return;
    world.spaceSpawnClock%=interval;
    // Wanderers left behind wait where they are; only the farthest ones beyond a fixed count are released.
    const wanderers=world.enemies.filter(enemy=>enemy.inSpace&&!enemy.nestId),near=wanderers.filter(enemy=>dist(enemy,center)<3600);
    if(wanderers.length-near.length>FAR_WANDERERS){const gone=new Set(wanderers.filter(enemy=>!near.includes(enemy)).sort((a,b)=>dist(b,center)-dist(a,center)).slice(0,wanderers.length-near.length-FAR_WANDERERS));world.enemies=world.enemies.filter(enemy=>!gone.has(enemy));}
    if(near.filter(enemy=>enemy.active).length<(plan?.max||MAX_ENEMIES))spawnExteriorCreature(center);
}
function spawnSpacePack(type,point,region,count,nest=null){
    const spec=creatureSpec(type),scale=exteriorActorScale(),power=.85+.08*(region?.danger||1);let spawned=0;
    for(let i=0;i<count;i++){
        const angle=i/count*Math.PI*2+Math.random(),spot=clearExteriorPoint(i?{x:point.x+Math.cos(angle)*spec.radius*3.2*scale,y:point.y+Math.sin(angle)*spec.radius*3.2*scale}:point,spec.radius*scale,180);
        const max=Math.round(spec.hp*power),hp=nest&&count===1?Math.min(max,spatialWorld.regions[region.id].wounded[nest.id]||max):max;
        world.enemies.push({id:world.nextEnemyId++,inSpace:true,roomId:'',routeStyle:'space',mode:'space',type,x:spot.x,y:spot.y,homeX:spot.x,homeY:spot.y,power,nestId:nest?.id||'',hp,max,active:true,calm:spec.behavior!=='hunter',hidden:spec.behavior==='ambusher',mood:'calm',face:Math.random()*Math.PI*2,step:Math.random()*6,attackFlash:0,hitAt:0,hurtAt:0,tookDamage:hp<max,weaponCooldown:0,wander:Math.random()*Math.PI*2,path:[],nextPath:0,...(nest?{}:{bornStamp:world.elapsed})});if(!nest)arrivalFx(spot.x,spot.y,type,{space:true,unit:scale});spawned++;
    }
    return spawned;
}
function storeResident(enemy){
    const region=REGIONS.find(item=>enemy.nestId.startsWith(`${item.id}-`));
    if(region&&enemy.hp>0&&enemy.hp<enemy.max)spatialWorld.regions[region.id].wounded[enemy.nestId]=Math.round(enemy.hp);
}
/** Residents exist as data until the suit comes near; once killed they stay dead for good. */
function tickRegionResidents(dt,center){
    nestClock+=dt;if(nestClock<.4)return;nestClock=0;
    for(const enemy of world.enemies)if(enemy.nestId&&dist(enemy,center)>SIMULATION_RANGE+200){storeResident(enemy);enemy.parked=true;}
    world.enemies=world.enemies.filter(enemy=>!enemy.parked);
    for(const region of REGIONS){
        if(dist(center,region)>region.radius+RESIDENT_RANGE+200)continue;
        const state=spatialWorld.regions[region.id];
        for(const nest of spatialWorld.nests[region.id]||[]){
            const distance=dist(center,nest);
            if(distance>RESIDENT_RANGE||distance<230||state.cleared.includes(nest.id)||world.enemies.some(enemy=>enemy.nestId===nest.id))continue;
            spawnSpacePack(nest.species,nest,region,creatureSpec(nest.species).group||1,nest);
        }
    }
}
function registerCreatureDeath(enemy){
    const known=spatialWorld.bestiary[enemy.type]||(spatialWorld.bestiary[enemy.type]={seenAt:Date.now(),kills:0});known.kills++;
    if(creatureSpec(enemy.type).cloud)toxicClouds.push({x:enemy.x,y:enemy.y,inSpace:!!enemy.inSpace,radius:92*(enemy.inSpace?exteriorActorScale():1),life:7,max:7});
    if(!enemy.nestId||world.enemies.some(other=>other.nestId===enemy.nestId))return;
    const region=REGIONS.find(item=>enemy.nestId.startsWith(`${item.id}-`)),state=region&&spatialWorld.regions[region.id];
    if(state&&!state.cleared.includes(enemy.nestId)){state.cleared.push(enemy.nestId);delete state.wounded[enemy.nestId];}
}
function strikePlayer(enemy,spec,power,target){
    if(spec.ranged)fireShot(enemy,target,'#7df0ff');
    if(spec.contaminates)contaminate(spec.contaminates*2.4);
    if(spec.disrupts)disruptEquipment(spec.disrupts);
    hurtPlayer(spec.damage*power);
}
function stepRegionalCreature(enemy,dt,target){
    const spec=creatureSpec(enemy.type),scale=exteriorActorScale(),pack=spec.behavior==='swarm'?world.enemies.filter(other=>other!==enemy&&other.inSpace&&other.type===enemy.type&&dist(other,enemy)<320):[];
    enemy.attackFlash=Math.max(0,enemy.attackFlash-dt);
    const wasCalm=enemy.calm,plan=thinkCreature(enemy,{target,elapsed:world.elapsed,dt,allies:pack.length,alarmed:pack.some(other=>other.tookDamage),noise:spaceActivity?.type==='harvest'&&target?target:null});
    if(target&&wasCalm&&!enemy.calm&&enemy.mood==='hunt'&&spec.behavior!=='swarm')addFloater(enemy,'!','#ff9a62');
    if(spec.brood&&!enemy.brooded&&enemy.hp<enemy.max*.5&&target){enemy.brooded=true;spawnSpacePack(spec.brood,enemy,regionAt(enemy,400),2);toast(tf('{name} appelle ses rejetons.',{name:spec.name}));}
    const turn=((plan.heading-enemy.face+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI;
    if(!plan.speed){enemy.face+=clamp(turn,-dt*5,dt*5);enemy.step+=dt*.6;return;}
    enemy.step+=dt*spec.stepRate*Math.min(1.4,plan.speed/spec.speed+.2);
    const side=enemy.id%2?1:-1;
    for(const offset of [0,side*.55,-side*.55,side*1.1,-side*1.1,side*1.7,-side*1.7,Math.PI]){
        const angle=plan.heading+offset,next={x:enemy.x+Math.cos(angle)*plan.speed*scale*dt,y:enemy.y+Math.sin(angle)*plan.speed*scale*dt};
        if(exteriorObstacleAt(next,spec.radius*scale*.8))continue;
        enemy.x=next.x;enemy.y=next.y;const delta=((angle-enemy.face+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI;enemy.face+=clamp(delta,-dt*9,dt*9);return;
    }
    if(exteriorObstacleAt(enemy,spec.radius*scale*.5)){const free=clearExteriorPoint(enemy,spec.radius*scale,260);enemy.x=free.x;enemy.y=free.y;}
}
function exteriorLineBlocker(a,b){
    const length=dist(a,b),steps=Math.ceil(length/34);
    for(let i=1;i<steps;i++){const entity=exteriorObstacleAt({x:a.x+(b.x-a.x)*i/steps,y:a.y+(b.y-a.y)*i/steps},2);if(entity)return entity;}
    return null;
}
function clearExteriorPoint(point,radius=PLAYER_RADIUS+3,reach=640){
    if(!exteriorObstacleAt(point,radius))return point;
    for(let distance=20;distance<=reach;distance+=20)for(let i=0;i<14;i++){const angle=i/14*Math.PI*2+distance,candidate={x:point.x+Math.cos(angle)*distance,y:point.y+Math.sin(angle)*distance};if(!exteriorObstacleAt(candidate,radius))return candidate;}
    return point;
}
function identifyNearbyCreatures(){
    const outside=isInExterior(),p=outside?exploration.position:world.player,range=outside?430*exteriorActorScale():430;
    for(const enemy of world.enemies){
        if(!enemy.active||enemy.hidden||!!enemy.inSpace!==outside||spatialWorld.bestiary[enemy.type]||dist(p,enemy)>range)continue;
        if(!outside&&!world.seen[Math.floor(enemy.y/TILE)*COLS+Math.floor(enemy.x/TILE)])continue;
        spatialWorld.bestiary[enemy.type]={seenAt:Date.now(),kills:0};toast(tf('Nouvelle créature identifiée : {name}.',{name:creatureSpec(enemy.type).name}));return;
    }
}
function creatureContextText(enemy){
    const spec=creatureSpec(enemy.type);
    return `${t(spec.name)} · ${Math.ceil(enemy.hp)} / ${Math.round(enemy.max)} ${t('PV')}${spec.armor?` · ${tf('blindage {n} %',{n:Math.round(spec.armor*100)})}`:''} · ${t(creatureDescription(enemy.type))}`;
}
// -- V12: special zones. One sample of the surroundings per frame feeds the suit, the ship and the screen.
function contaminate(amount){const p=world.player;p.contamination=clamp((p.contamination||0)+amount*FILTER_CONTAMINATION[world.equipment.filterLevel||0],0,100);}
function lifeSupportOnline(){const system=world.systems['life-support'];return !!(system?.repaired&&system.online&&systemPowered(system));}
function contaminatedRoom(point=world.player){
    const ids=CONTAMINATED_ROOMS[world.shipId];if(!ids||world.purged)return null;
    const room=roomAt(point.x/TILE,point.y/TILE);return room&&ids.includes(room.id)?room:null;
}
function tickContamination(dt){
    const p=world.player,outside=isInExterior(),room=outside?null:contaminatedRoom(),filter=FILTER_CONTAMINATION[world.equipment.filterLevel||0],exposure=Math.max(cloudExposure*filter,outside?suitNow().contamination:room?1.15*filter:0);cloudExposure=0;
    if(CONTAMINATED_ROOMS[world.shipId]&&!outside&&!world.purged&&lifeSupportOnline()){world.purged=true;toast('Support vital actif · les salles contaminées sont assainies.');saveWorld();}
    if(!(p.contamination>0)&&exposure<=.02)return;
    p.contamination=stepContamination(p.contamination,exposure,{aboard:!outside,lifeSupport:!outside&&lifeSupportOnline(),boosted:world.equipment.purifierLevel>0},dt);
    const stage=contaminationStage(p.contamination);
    if(stage.index!==lastStage){
        const rising=stage.index>lastStage;lastStage=stage.index;
        if(rising)toast(tf('☣ Contamination {stage} · {n} %. {advice}',{stage:stage.name,n:Math.round(p.contamination),advice:stage.index>=2?'Votre santé baisse : sortez de la zone ou utilisez un décontaminant.':'Quittez la zone ou rejoignez un support vital actif.'}));
        else if(!stage.index)toast('Combinaison assainie.');
        renderHud();
    }
    if(stage.damage){p.health=Math.max(0,p.health-stage.damage*dt);if(p.health<=0)playerDie('Contamination fatale.');}
}
function tickToxicClouds(dt){
    const outside=isInExterior(),p=outside?exploration.position:world.player;
    for(const cloud of toxicClouds){cloud.life-=dt;if(cloud.inSpace===outside&&cloud.life>.5&&dist(p,cloud)<cloud.radius*.85)cloudExposure=8;}
    toxicClouds=toxicClouds.filter(cloud=>cloud.life>0);
}
/** Scrambled electronics: pistol, extractor and scanner stop for a moment, never the suit itself. */
function disruptEquipment(seconds){if(seconds<=0)return;const fresh=disruptClock<=0;disruptClock=Math.max(disruptClock,seconds);if(fresh)toast(tf('ϟ Équipement brouillé · retour dans {n} s.',{n:Math.ceil(seconds)}));}
function announceZone(){
    const id=surroundings.intensity>.02?surroundings.regionId:'';if(id===enteredZone)return;enteredZone=id;if(!id)return;
    const region=regionById(id),environment=ENVIRONMENTS[region.environment],now=performance.now();if(now-(zoneWarnings[id]??-Infinity)<45_000)return;zoneWarnings[id]=now;
    toast(environment.harmful?tf('⚠ {name} · {summary}',{name:environment.name,summary:environment.summary}):tf('{name} · {summary}',{name:environment.name,summary:environment.summary}));
}
function scheduleStrikes(dt,center,velocity,spec,tint,ship=false){
    strikeClock+=dt;if(!spec){strikeClock=Math.min(strikeClock,1);return;}
    if(strikeClock<spec.every)return;strikeClock=-Math.random()*spec.every*.4;
    const scale=ship?2.3:1,lead=spec.warn*(ship?1:.6);
    for(let i=0;i<(ship?1:2);i++){
        const angle=Math.random()*Math.PI*2,away=i?220+Math.random()*320:Math.random()*(ship?430:135);
        strikes.push({x:center.x+velocity.x*lead+Math.cos(angle)*away,y:center.y+velocity.y*lead+Math.sin(angle)*away,radius:spec.radius*scale,remaining:spec.warn*(ship?1.15:1),total:spec.warn*(ship?1.15:1),damage:spec.damage,disrupt:spec.disrupt,system:spec.system,ship,tint});
    }
}
function tickStrikes(dt){
    for(const strike of strikes){
        const armed=strike.remaining>0;strike.remaining-=dt;if(!armed||strike.remaining>0)continue;
        if(strike.ship?isPiloting():isInExterior()){
            if(strike.ship){if(strikesShip(strike))surgeShip(strike);}
            else if(dist(exploration.position,strike)<strike.radius){const gear=suitNow().strikes||strike;disruptEquipment(Math.min(strike.disrupt,gear.disrupt));hurtPlayer(Math.min(strike.damage,gear.damage),'Foudroyé par un orage spatial.');if(dead)return;}
            for(const enemy of [...world.enemies])if(enemy.inSpace&&enemy.active&&enemy.type!=='medusa'&&dist(enemy,strike)<strike.radius)damageEnemy(enemy,strike.damage*1.4);
        }
    }
    strikes=strikes.filter(strike=>strike.remaining>-.35);
}
function strikesShip(strike){const ship=pilotShipEntity();return !!ship&&overlapsShipHull(ship,strike,strike.radius*.7,shipModel(ship.model));}
/** Exterior shields take the hit first, then the surge arrestor, then the installations. */
function absorbWithShields(amount){
    const array=world.systems['shield-array'],shield=array?.repaired&&array.online&&systemPowered(array)?world.externalShields.filter(item=>item.hp>4).sort((a,b)=>b.hp-a.hp)[0]:null;
    if(!shield)return false;shield.hp=Math.max(0,shield.hp-amount);return true;
}
function surgeShip(strike){
    if(absorbWithShields(18)){toast('Décharge absorbée par un bouclier extérieur.');return;}
    const zone=shipExposure({...emptyConditions(),strikes:strike},world).strikes;
    if(!zone.system){toast('Décharge détournée par le parasurtenseur.');return;}
    disruptClock=Math.max(disruptClock,zone.disrupt);
    const systems=Object.values(world.systems).filter(system=>system.repaired&&system.hp>20),system=systems[Math.floor(Math.random()*systems.length)];
    if(system)system.hp=Math.max(20,system.hp-zone.system*(1-.18*(world.hullLevel||0)));
    toast(system?tf('⚡ Surtension · moteurs coupés {n} s · {name} à {hp} %.',{n:zone.disrupt.toFixed(1),name:system.name,hp:Math.round(system.hp)}):tf('⚡ Surtension · moteurs coupés {n} s.',{n:zone.disrupt.toFixed(1)}));saveWorld();
}
/** On foot: wear, bolts and gravity. The pull is a drift added after the normal step, never a new control rule. */
function tickSurroundings(dt){
    const p=exploration.position;surroundings=sampleConditions(p,ENVIRONMENT_REGIONS,spatialWorld.discovery.hazards);disruptClock=Math.max(0,disruptClock-dt);announceZone();
    const suit=suitNow(),region=regionById(surroundings.regionId);scheduleStrikes(dt,p,exploration.velocity,suit.strikes,region&&regionTint(region));tickStrikes(dt);if(dead)return;
    if((surroundings.pullX||surroundings.pullY)&&!spaceActivity){const next={x:p.x+surroundings.pullX*dt,y:p.y+surroundings.pullY*dt};if(!exteriorObstacleAt(next))exploration.position=next;}
    if(suit.abrasion>.05||suit.core){wearClock+=dt;if(wearClock>=1){wearClock-=1;const amount=suit.abrasion+suit.core;addFloater(p,`−${amount.toFixed(amount<3?1:0)}`,'#ffb08a');hurtPlayer(amount,suit.core?'Broyé au cœur d’une anomalie gravitationnelle.':'Combinaison rongée par les particules abrasives.');}}else wearClock=0;
}
/** At the controls: same zones, but the plating, the shields and the installed modules do the protecting. */
function tickShipSurroundings(dt,ship,flight){
    surroundings=sampleConditions(ship,ENVIRONMENT_REGIONS,spatialWorld.discovery.hazards);disruptClock=Math.max(0,disruptClock-dt);announceZone();
    const zone=shipNow(),region=regionById(surroundings.regionId);scheduleStrikes(dt,ship,flight.velocity,zone.strikes||(surroundings.strikes&&{...surroundings.strikes}),region&&regionTint(region),true);tickStrikes(dt);
    if(surroundings.pullX||surroundings.pullY){const next={...ship,x:ship.x+surroundings.pullX*dt*.8,y:ship.y+surroundings.pullY*dt*.8};if(!flightRockAt(ship,{position:next,rotation:ship.rotation})){const x=ship.x,y=ship.y;ship.x=next.x;ship.y=next.y;moveSpatialEntity(spatialIndex,ship,x,y);}}
    const wear=zone.hull+(surroundings.core?7:0);
    if(wear>.1){wearClock+=dt;if(wearClock>=2.4){wearClock=0;if(!absorbWithShields(wear))wearHull(wear);if(performance.now()-lastShipWarning>14_000){lastShipWarning=performance.now();toast(surroundings.core?'⚠ Cœur gravitationnel · la coque se déforme, éloignez-vous.':'⚠ Particules abrasives · la coque s’use. Un blindage de niveau 3 la protège entièrement.');}}}else wearClock=0;
}
function wearHull(amount){const walls=world.walls.filter(wall=>wall.kind==='hull'&&wall.hp>14);for(let i=0;i<3&&walls.length;i++){const wall=walls[Math.floor(Math.random()*walls.length)];wall.hp=Math.max(10,wall.hp-amount*(1-.18*(world.hullLevel||0)));}}
/** Self-repair module: slow, only on the ship that carries it, and never over an open breach. */
function tickVesselUpkeep(dt){
    if(!world.hullRegen)return;regenClock+=dt;if(regenClock<2)return;regenClock=0;
    const wall=world.walls.filter(item=>item.kind==='hull'&&item.hp>0&&item.hp<item.max).sort((a,b)=>a.hp-b.hp)[0];if(wall)wall.hp=Math.min(wall.max,wall.hp+3);
}

// Click-to-move glides around rocks and debris instead of stopping at the first one; ships still block.
const detourState={id:'',side:0,time:0};
function detourAround(blocked,dt){
    if(!['asteroid','debris','container'].includes(blocked.type)||detourState.time>9){detourState.time=0;return null;}
    const p=exploration.position,target=exploration.moveTarget,out=Math.atan2(p.y-blocked.y,p.x-blocked.x);
    if(detourState.id!==blocked.id){detourState.id=blocked.id;detourState.side=Math.sin(Math.atan2(target.y-blocked.y,target.x-blocked.x)-out)>=0?1:-1;}
    detourState.time+=dt;
    for(const side of [detourState.side,-detourState.side])for(const lean of [.25,.55,.95]){
        const heading=out+side*(Math.PI/2-lean),position={x:p.x+Math.cos(heading)*150*dt,y:p.y+Math.sin(heading)*150*dt};
        if(exteriorObstacleAt(position))continue;detourState.side=side;return {position,velocity:{x:Math.cos(heading)*150,y:Math.sin(heading)*150}};
    }
    return null;
}

// -- Regions and drifting hazards
function markVisited(point){for(const entity of spatialWorld.entities)if(entity.discovered&&!entity.primary&&['wreck','structure','station'].includes(entity.type)&&!spatialWorld.visited.includes(entity.id)&&dist(entity,point)<Math.max(entity.width,entity.height)*.5+240)spatialWorld.visited.push(entity.id);}
function trackRegions(point,sight){
    for(const {region,status,previous} of surveyRegions(spatialWorld,point,sight,Date.now()).sort((a,b)=>(b.status==='detected')-(a.status==='detected'))){
        const kind=regionKind(region);
        if(status==='detected')toast(t('Signal lointain détecté · une région inconnue apparaît sur la carte.'));
        else if(previous!=='discovered'){const environment=ENVIRONMENTS[region.environment];toast(`${tf(kind.family==='special'?'Zone spéciale découverte : {name}':kind.family==='asteroids'?'Nouveau champ d’astéroïdes découvert : {name}':'Nouveau champ de débris découvert : {name}',{name:region.name})} · ${t(environment?.name||kind.name)}${environment?.harmful||region.danger>=4?` · ⚠ ${t(environment?.harmful?'zone dangereuse':'menace élevée')}`:''}.`);}
        saveWorld();
    }
}
function tickDrifters(dt,center){
    spatialWorld.driftClock=(spatialWorld.driftClock||0)+dt;driftHitClock=Math.max(0,driftHitClock-dt);const clock=spatialWorld.driftClock;
    for(const entity of driftEntities){
        if(Math.abs(entity.baseX-center.x)>1900||Math.abs(entity.baseY-center.y)>1900)continue;
        const {radius,speed,phase}=entity.drift,oldX=entity.x,oldY=entity.y;
        entity.x=entity.baseX+Math.cos(clock*speed*2+phase)*radius;entity.y=entity.baseY+Math.sin(clock*speed*2.6+phase)*radius*.7;
        moveSpatialEntity(spatialIndex,entity,oldX,oldY);
        if(!isInExterior()||dist(center,entity)>entity.width*.5+PLAYER_RADIUS)continue;
        const local=worldToShipHull(entity,center);if(Math.hypot(local.x,local.y)>1.1)continue;
        const away=Math.atan2(center.y-entity.y,center.x-entity.x),free=clearExteriorPoint({x:center.x+Math.cos(away)*14,y:center.y+Math.sin(away)*14});
        exploration.position={...free};exploration.velocity={x:Math.cos(away)*150,y:Math.sin(away)*150};exploration.moveTarget=null;stopSpaceActivity();
        if(driftHitClock<=0){driftHitClock=1.1;toast(t('Collision avec une roche en mouvement.'));hurtPlayer(11);if(dead)return;}
    }
}
function damageHull(amount,message){
    const walls=world.walls.filter(wall=>wall.kind==='hull'&&wall.hp>14);if(walls.length){const wall=walls[Math.floor(Math.random()*walls.length)];wall.hp=Math.max(10,wall.hp-amount*(1-.18*(world.hullLevel||0)));}
    toast(message);saveWorld();
}
function flightRockAt(ship,step){
    const reach=Math.max(ship.width,ship.height)*.5+240,model=shipModel(ship.model),moved={...ship,x:step.position.x,y:step.position.y,rotation:step.rotation};
    return querySpatialEntities(spatialIndex,{left:moved.x-reach,right:moved.x+reach,top:moved.y-reach,bottom:moved.y+reach},{discoveredOnly:false}).find(entity=>{
        if(!(entity.type==='asteroid'||entity.type==='debris')||Math.min(entity.width,entity.height)<130)return false;
        const radius=Math.min(entity.width,entity.height)*.42;if(!overlapsShipHull(moved,entity,radius,model))return false;
        // Never trap a ship that already overlaps: it may always back away.
        return !(overlapsShipHull(ship,entity,radius,model)&&dist(moved,entity)>=dist(ship,entity));
    })||null;
}
function updateFlightRegions(dt,ship,speed){
    regionClock+=dt;tickDrifters(dt,ship);if(dead)return;tickShipSurroundings(dt,ship,pilotFlightState());tickVesselUpkeep(dt);
    const near=regionAt(ship,1300);
    if(regionClock>=.5){
        regionClock=0;markVisited(ship);trackRegions(ship,560);
        // Navigation radar: rocks of a nearby field show up before the bow reaches them, never their composition.
        if(near){const cellX=Math.floor(ship.x/500),cellY=Math.floor(ship.y/500);discoverArea(spatialWorld,ship.x,ship.y,1250*surroundings.sight,{id:`flight-radar-${cellX}-${cellY}`,name:near.name,identify:true,discoveredAt:Date.now()});}
    }
    const region=near&&regionAt(ship);
    if(region?.kind==='unstable'&&speed>230){flightImpactClock+=dt;if(flightImpactClock>3.2){flightImpactClock=0;damageHull(8,t('Impact sur la coque · réduisez la vitesse dans cette zone instable.'));}}
    else flightImpactClock=0;
}
function updateRegionLife(dt){
    const p=exploration.position;effectClock+=dt;
    tickDrifters(dt,p);if(dead)return;tickFuses(dt);if(dead)return;tickSurroundings(dt);if(dead)return;tickToxicClouds(dt);tickContamination(dt);if(dead)return;
    updateSpaceActivity(dt);tickMagnet(dt);
    for(const floater of floaters)floater.life-=dt;floaters=floaters.filter(floater=>floater.life>0);
    for(const blast of blasts)blast.life-=dt;blasts=blasts.filter(blast=>blast.life>0);
    regionClock+=dt;if(regionClock>=.5){regionClock=0;markVisited(p);trackRegions(p,scannerActive()?520:320);scanNearbyObjects();}
    bestiaryClock+=dt;if(bestiaryClock>=.6){bestiaryClock=0;identifyNearbyCreatures();}
}
function scanNearbyObjects(){
    const p=exploration.position,range=Math.min(scannerActive()?520:170,sightRadius());
    for(const entity of querySpatialEntities(spatialIndex,{left:p.x-range,right:p.x+range,top:p.y-range,bottom:p.y+range},{discoveredOnly:true}))if(entity.state?.kind==='harvest'&&!entity.state.scanned&&entityGap(entity,p)<range)entity.state.scanned=true;
}

// -- Extraction, containers and tanks
function entityGap(entity,p){
    const angle=entity.rotation||0,c=Math.cos(angle),s=Math.sin(angle),dx=p.x-entity.x,dy=p.y-entity.y,x=dx*c+dy*s,y=-dx*s+dy*c,d=Math.hypot(x,y);
    return d<1?0:Math.max(0,d-1/Math.hypot(x/d/(entity.width*.5),y/d/(entity.height*.5)));
}
function entityKind(entity){return entity.state?.kind||'harvest';}
function nearbyObjects(range=INTERACT_RANGE){
    const p=exploration.position;
    return querySpatialEntities(spatialIndex,{left:p.x-range-20,right:p.x+range+20,top:p.y-range-20,bottom:p.y+range+20},{discoveredOnly:true}).filter(isInteractive).map(entity=>({entity,gap:entityGap(entity,p),full:entityHasContent(entity)})).filter(item=>item.gap<=range).sort((a,b)=>b.full-a.full||a.gap-b.gap);
}
function spaceEntity(id){return spatialWorld.entities.find(entity=>entity.id===id);}
function approachObject(entity){
    const p=exploration.position,angle=Math.atan2(p.y-entity.y,p.x-entity.x),edge=dist(p,entity)-entityGap(entity,p);
    pendingInteractionId=entity.id;exploration.moveTarget={x:entity.x+Math.cos(angle)*(edge+26),y:entity.y+Math.sin(angle)*(edge+26)};exploration.followCamera=true;
}
function clickExteriorObject(pos){
    const margin=clamp(9/Math.max(.04,mapCamera().zoom),6,30),scale=hullScale();
    const enemy=world.enemies.filter(item=>item.inSpace&&item.active&&!item.hidden&&dist(item,pos)<creatureSpec(item.type).radius*scale+margin).sort((a,b)=>dist(a,pos)-dist(b,pos))[0];
    if(enemy){selectedEnemy=enemy.id;spatialWorld.bestiary[enemy.type]||=({seenAt:Date.now(),kills:0});renderHud();return true;}
    const entity=querySpatialEntities(spatialIndex,{left:pos.x-margin,right:pos.x+margin,top:pos.y-margin,bottom:pos.y+margin},{discoveredOnly:true}).filter(isInteractive).map(item=>({item,gap:entityGap(item,pos)})).filter(hit=>hit.gap<=margin).sort((a,b)=>a.gap-b.gap)[0]?.item;
    if(!entity)return false;
    selectedSpaceEntityId=entity.id;selectedEnemy=null;
    if(!entityHasContent(entity)){toast(exhaustedLabel(entity));approachObject(entity);pendingInteractionId=null;renderHud();return true;}
    if(entityGap(entity,exploration.position)<=INTERACT_RANGE)startSpaceActivity(entity);else{stopSpaceActivity();approachObject(entity);}
    renderHud();return true;
}
function interactWithNearestObject(){
    if(spaceActivity){stopSpaceActivity();renderHud();return true;}
    const target=nearbyObjects()[0];if(!target)return false;
    if(!target.full){toast(exhaustedLabel(target.entity));return true;}
    startSpaceActivity(target.entity);renderHud();return true;
}
function exhaustedLabel(entity){
    const kind=entityKind(entity);
    return t(kind==='discovery'?'Signal déjà étudié.':kind==='container'?'Conteneur vide.':kind==='tank'?(entity.state.exploded?'Réservoir détruit.':entity.state.damaged?'Réservoir percé, vide.':'Réservoir vide.'):entity.type==='asteroid'?'Astéroïde épuisé.':'Débris entièrement récupéré.');
}
function startSpaceActivity(entity,force=false){
    pendingInteractionId=null;exploration.moveTarget=null;stopSpaceActivity();const kind=entityKind(entity);
    if(kind==='container'&&entity.state.opened){takeContainer(entity);return;}
    const opening=kind==='discovery'?{seconds:2.6}:kind==='container'?openingPlan(entity.state,force):null;
    if(kind==='container'&&!opening){selectedSpaceEntityId=entity.id;toast('Verrou de sécurité · utilisez un décodeur, ou forcez l’ouverture au prix d’une partie du contenu.',3.6);renderHud();return;}
    if(opening){spaceActivity={type:kind==='discovery'?'study':'open',entityId:entity.id,clock:0,gained:{},fuel:0,opening,duration:(entity.model==='container-rare'?2.4:opening.seconds)/openingSpeed()};return;}
    spaceActivity={type:kind==='tank'?'siphon':'harvest',entityId:entity.id,clock:0,gained:{},fuel:0,duration:0};
    if(kind==='harvest'){
        const resources=entity.state.resources;
        if(entity.type==='asteroid'&&resources&&(resources.alpha||resources.beta)){const recovered=recoverSpatialResources(playerInventory,resources,carryCapacity());if(recovered.alpha)addFloater(entity,`+${recovered.alpha} Alpha`,'#73d6d2');if(recovered.beta)addFloater(entity,`+${recovered.beta} ${t('Bêta')}`,'#ddb077');}
    }
    if(kind==='tank'&&entity.state.volatile&&!fuses.some(fuse=>fuse.entityId===entity.id))armFuse(entity,6.5,150,34);
}
/** What the player should know before opening: state, likely content and the way in. */
function cacheStatus(model,state){const status=containerStatus(state,lootTotal(state.loot));return status==='closed'&&model==='crate-damaged'?'damaged':status;}
const containerHint=model=>CONTAINERS[model]?.hint||(model==='container-rare'?'Contenu de valeur probable.':model==='crate-damaged'?'Paroi éventrée : le contenu a pu se perdre.':model==='crate-tech'?'Composants probables.':'Contenu varié.');
function openingPlan(state,force){
    if(!state.locked)return {seconds:1.3,force:false,decode:false};
    if(!force&&world.equipment.decoders>0)return {seconds:1.6,force:false,decode:true};
    return force?{seconds:3.2,force:true,decode:false}:null;
}
const openingSpeed=()=>1+.25*(world.equipment.extractorLevel||0);
/** Shared by space and wrecks: one opening, one result, saved at once. */
function finishOpening(name,state,plan){
    if(plan.decode){world.equipment.decoders=Math.max(0,world.equipment.decoders-1);state.locked=false;}
    if(plan.force){forceLoot(state.loot);state.forced=true;state.locked=false;}
    state.opened=true;state.touched=true;let text=lootTotal(state.loot)?tf('Ouvert · {name} · {loot}',{name,loot:containerLabel(state.loot)}):tf('Ouvert · {name} · il ne reste rien.',{name});
    if(plan.force)text+=` · ${t('une partie du contenu a été détruite.')}`;
    if(state.contaminated){state.contaminated=false;contaminate(24);text+=` ☣ ${t('Contenu contaminé !')}`;}
    toast(text,3.4);saveWorld();renderHud();
}
/** Alpha and Bêta respect the places of the suit; materials and fuel join the global reserve; gear is fitted or stored. */
function collectLoot(loot){
    const before=lootTotal(loot),recovered=recoverSpatialResources(playerInventory,loot,carryCapacity()),materials=recoverMaterials(playerMaterials,loot.materials),items={},modules=[];
    for(const [id,amount] of Object.entries(loot.items||{})){
        if(ITEMS[id]?.unique){if(!world.equipment[id])modules.push(id);world.equipment[id]=1;items[id]=amount;delete loot.items[id];continue;}
        // Gear stacks stop at 99: whatever does not fit stays where it was found.
        const bag=world.equipment.inventory[id]!==undefined?world.equipment.inventory:world.equipment,taken=Math.min(amount,Math.max(0,99-(bag[id]||0)));if(!taken)continue;
        bag[id]=(bag[id]||0)+taken;items[id]=taken;if(taken<amount)loot.items[id]=amount-taken;else delete loot.items[id];
    }
    return {moved:before-lootTotal(loot),left:lootTotal(loot),recovered,materials,items,modules};
}
function reportLoot(result){
    if(!result.moved){toast('Capacité Alpha/Bêta atteinte · déposez vos ressources à bord.');return;}
    const uses=Object.keys(result.items).filter(id=>ITEMS[id]?.use&&!ITEMS[id].unique);
    toast(`${containerLabel({...result.recovered,materials:result.materials,items:result.items})}${result.recovered.fuel?` · ${tf('réserve globale : {n}',{n:Math.floor(playerInventory.fuel)})}`:''} · ${t(result.left?'Inventaire Alpha/Bêta plein · le reste attend dans le conteneur.':'Conteneur vidé.')}${uses.length?` ${t(ITEMS[uses[0]].use)}`:''}`,uses.length?4.2:3);
    for(const id of result.modules)showInfo(ITEMS[id].name,[`<div><b>${t('Effet permanent')}</b><small>${t(ITEMS[id].use)}</small></div>`,`<div><small>${t('Module unique fixé à votre combinaison. Il vous suit dans chaque vaisseau.')}</small></div>`],'ÉQUIPEMENT DÉCOUVERT');
    saveWorld();renderHud();
}
function unlockDiscovery(entity){
    const id=entity.state.discovery,discovery=DISCOVERIES[id];if(!discovery||hasDiscovery(id))return;
    entity.state.opened=true;entity.state.touched=true;spatialWorld.discoveries[id]=Date.now();const rows=[`<div><b>${t('Intérêt')}</b><small>${t(discovery.benefit)}</small></div>`];
    if(id==='star-chart')for(const region of REGIONS)advanceRegion(spatialWorld,region.id,'detected',Date.now());
    if(id==='xeno-archive')for(const type of CREATURE_IDS)spatialWorld.bestiary[type]||=({seenAt:Date.now(),kills:0});
    if(discovery.loot){const result=collectLoot(JSON.parse(JSON.stringify(discovery.loot)));rows.push(`<div><b>${t('Récupéré')}</b><small>${containerLabel({...result.recovered,materials:result.materials,items:result.items})}</small></div>`);}
    if(discovery.recipe)rows.push(`<div><b>${t('Nouveau plan')}</b><small>${t(recipeById(discovery.recipe).name)} · ${t(recipeById(discovery.recipe).description)} ${t('À fabriquer dans l’onglet Atelier de la boutique.')}</small></div>`);
    rows.push(`<div><small>${tf('Découvertes rares : {n} / {max}',{n:DISCOVERY_IDS.filter(hasDiscovery).length,max:DISCOVERY_IDS.length})}</small></div>`);
    saveWorld();renderHud();toast(tf('Découverte rare · {name}',{name:discovery.name}),3.4);showInfo(discovery.name,rows,'DÉCOUVERTE RARE');
}
function stopSpaceActivity(){
    const activity=spaceActivity;if(!activity)return;spaceActivity=null;
    const entity=spaceEntity(activity.entityId),parts=Object.entries(activity.gained).map(([id,amount])=>tf('+{n} {name}',{n:amount,name:MATERIALS[id].name}));
    if(activity.fuel)parts.push(tf('+{n} carburant · réserve globale : {total}',{n:activity.fuel,total:Math.floor(playerInventory.fuel)}));
    if(!parts.length)return;
    if(entity&&!entityHasContent(entity)&&!entity.state.exploded)parts.push(exhaustedLabel(entity));
    toast(parts.join(' · '));saveWorld();renderHud();
}
function updateSpaceActivity(dt){
    if(pendingInteractionId){
        const target=spaceEntity(pendingInteractionId);
        if(!target||!exploration.moveTarget&&entityGap(target,exploration.position)>INTERACT_RANGE)pendingInteractionId=null;
        else if(entityGap(target,exploration.position)<=INTERACT_RANGE-10){exploration.velocity={x:exploration.velocity.x*.3,y:exploration.velocity.y*.3};startSpaceActivity(target);}
    }
    const activity=spaceActivity;if(!activity)return;
    const entity=spaceEntity(activity.entityId);
    if(!entity||entityGap(entity,exploration.position)>INTERACT_RANGE+14){if(!Object.keys(activity.gained).length&&!activity.fuel)toast(t('Trop loin · opération interrompue.'));stopSpaceActivity();return;}
    if(disruptClock>0)return;
    activity.clock+=dt;const state=entity.state;
    if(activity.type==='open'){
        if(activity.clock<activity.duration)return;
        spaceActivity=null;finishOpening(entity.name,state,activity.opening);return;
    }
    if(activity.type==='study'){if(activity.clock>=activity.duration){spaceActivity=null;unlockDiscovery(entity);}return;}
    if(activity.type==='siphon'){
        const rate=.12/(1+.2*(world.equipment.extractorLevel||0))/drillBoost();
        while(activity.clock>=rate&&state.fuel>0&&playerInventory.fuel<999_999){activity.clock-=rate;state.fuel--;playerInventory.fuel++;activity.fuel++;state.touched=true;if(activity.fuel%10===0)addFloater(entity,`+10 ⛽`,'#ffc47b');}
        if(state.fuel<=0||playerInventory.fuel>=999_999)stopSpaceActivity();
        return;
    }
    for(let guard=0;guard<8;guard++){
        const id=nextExtractable(state.materials);if(!id){stopSpaceActivity();return;}
        activity.material=id;activity.duration=extractionSeconds(id,world.equipment.extractorLevel)/drillBoost();if(activity.clock<activity.duration)return;
        activity.clock-=activity.duration;const moved=moveMaterial(playerMaterials,state.materials,id,1);if(!moved){toast(t('Réserve pleine pour ce matériau.'));stopSpaceActivity();return;}
        state.touched=true;activity.gained[id]=(activity.gained[id]||0)+moved;addFloater({x:entity.x+(Math.random()-.5)*entity.width*.4,y:entity.y-entity.height*.3},`+1 ${t(MATERIALS[id].name)}`,MATERIALS[id].color);
        if(state.volatile&&!state.armed&&materialTotal(state.materials)<=state.initial*.5){state.armed=true;armFuse(entity,3.1,Math.max(120,entity.width*.5+85),26);}
    }
}
function takeContainer(entity){entity.state.touched=true;reportLoot(collectLoot(entity.state.loot));}
// -- Quick supplies: usable in a suit or aboard, from the bar or with H, O and C.
const SUPPLIES={
    medkits:{key:'H',icon:'✚',name:'Trousse de soin',ready:()=>world.player.health<world.player.maxHealth,use:()=>{world.player.health=Math.min(world.player.maxHealth,world.player.health+50);toast('Trousse utilisée · santé restaurée.');}},
    oxygenCells:{key:'O',icon:'◉',name:'Cellule d’oxygène',ready:()=>isInExterior()&&world.player.oxygen<maxOxygen(world.equipment)-5,use:()=>{world.player.oxygen=Math.min(maxOxygen(world.equipment),world.player.oxygen+45);toast(tf('Cellule branchée · oxygène {time}.',{time:oxygenSecondsLabel(world.player.oxygen)}));}},
    decontaminants:{key:'C',icon:'☣',name:'Décontaminant',ready:()=>world.player.contamination>=1,use:()=>{world.player.contamination=Math.max(0,world.player.contamination-60);lastStage=contaminationStage(world.player.contamination).index;toast(tf('Décontaminant appliqué · contamination {n} %.',{n:Math.round(world.player.contamination)}));}}
};
function useSupply(id){
    const supply=SUPPLIES[id];if(!supply||dead||paused||isPiloting()||inSpaceMap)return false;
    if(!(world.equipment[id]>0)){toast(tf('{name} · aucune en réserve.',{name:supply.name}));return false;}
    if(!supply.ready()){toast(tf('{name} · inutile pour le moment.',{name:supply.name}));return false;}
    world.equipment[id]--;supply.use();saveWorld();renderHud();return true;
}
function renderSupplies(){
    const bar=$('supplyBar');if(!bar)return;const owned=isPiloting()||inSpaceMap?[]:Object.keys(SUPPLIES).filter(id=>world.equipment[id]>0&&(isInExterior()||SUPPLIES[id].ready())),signature=owned.map(id=>`${id}${world.equipment[id]}${SUPPLIES[id].ready()?1:0}`).join();
    if(bar.dataset.signature===signature)return;bar.dataset.signature=signature;bar.hidden=!owned.length;
    bar.innerHTML=owned.map(id=>`<button type="button" data-supply="${id}" class="${SUPPLIES[id].ready()?'ready':''}" title="${t(SUPPLIES[id].name)} · ${SUPPLIES[id].key}" aria-label="${t(SUPPLIES[id].name)}"><i>${iconMarkup(SUPPLIES[id].icon)}</i><b>${world.equipment[id]}</b><kbd>${SUPPLIES[id].key}</kbd></button>`).join('');
}
// Magnetic grapple: remains drift to the suit instead of the other way round.
function tickMagnet(dt){
    if(!(world.equipment.magnetModule>0)||disruptClock>0)return;const p=exploration.position,full=playerInventory.a+playerInventory.b>=carryCapacity();
    for(const corpse of world.corpses){if(!corpse.inSpace||full&&isVital(corpse))continue;const distance=dist(corpse,p);if(distance>300||distance<12)continue;const step=Math.min(distance,190*dt);corpse.x+=(p.x-corpse.x)/distance*step;corpse.y+=(p.y-corpse.y)/distance*step;}
}
// -- Lockers aboard the wrecks: same states, same rules, same opening as outside.
function interiorCaches(){
    const specs=INTERIOR_CACHES[world.shipId];if(!specs)return [];world.caches||={};
    return specs.map(spec=>{
        if(!world.caches[spec.id]){const random=seededRandom(hashText(`cache:${world.shipId}:${spec.id}`)),danger=2+Math.round(SHIP_BLUEPRINTS[world.shipId].difficulty||1),known=CONTAINERS[spec.model];random();const loot=known?rollContainer(spec.model,danger,['component','alloy'],random):{alpha:3+Math.floor(random()*4),beta:1+Math.floor(random()*3),fuel:0,researchCores:0,materials:{component:1},items:{}};world.caches[spec.id]={opened:false,locked:!!known&&known.locked>.5,contaminated:!!spec.contaminated,loot};}
        return {...spec,x:(spec.x+.5)*TILE,y:(spec.y+.5)*TILE,state:world.caches[spec.id],name:ENTITY_LABELS[spec.model]};
    });
}
const interiorCache=id=>interiorCaches().find(cache=>cache.id===id)||null;
function restoreCaches(raw,shipId){
    const specs=INTERIOR_CACHES[shipId],result={};if(!specs||!raw||typeof raw!=='object')return result;const whole=(value,max=9999)=>clamp(Math.floor(Number.isFinite(value)?value:0),0,max);
    for(const spec of specs){const saved=raw[spec.id];if(!saved||typeof saved!=='object'||!saved.loot)continue;const loot=saved.loot;result[spec.id]={opened:saved.opened===true,locked:saved.locked===true&&saved.opened!==true,forced:saved.forced===true,contaminated:saved.contaminated===true,loot:{alpha:whole(loot.alpha),beta:whole(loot.beta),fuel:whole(loot.fuel),researchCores:whole(loot.researchCores,9),materials:Object.fromEntries(MATERIAL_IDS.filter(id=>whole(loot.materials?.[id])).map(id=>[id,whole(loot.materials[id])])),items:Object.fromEntries(Object.keys(loot.items||{}).filter(id=>ITEM_LABELS[id]&&whole(loot.items[id],99)).map(id=>[id,whole(loot.items[id],99)]))}};}
    return result;
}
function useCache(id,force=false){
    const cache=interiorCache(id);if(!cache)return;if(dist(world.player,cache)>76){selectedCache=id;routePlayer(cache,{kind:'cache',id});return;}
    if(world.rooms[cache.roomId]&&!roomIsSecure(cache.roomId)){toast('Sécurisez la salle avant de fouiller.');return;}
    if(cache.state.opened){if(lootTotal(cache.state.loot))reportLoot(collectLoot(cache.state.loot));else toast('Conteneur vide.');return;}
    const opening=openingPlan(cache.state,force);if(!opening){toast('Verrou de sécurité · utilisez un décodeur, ou forcez l’ouverture au prix d’une partie du contenu.',3.6);return;}
    cacheActivity={id,clock:0,duration:opening.seconds/openingSpeed(),opening};renderHud();
}
function tickCacheActivity(dt){
    if(!cacheActivity)return;const cache=interiorCache(cacheActivity.id);if(!cache||dist(world.player,cache)>88){cacheActivity=null;toast('Trop loin · opération interrompue.');return;}
    cacheActivity.clock+=dt;if(cacheActivity.clock<cacheActivity.duration)return;const {opening}=cacheActivity;cacheActivity=null;finishOpening(cache.name,cache.state,opening);
}
function nearbyCache(){return interiorCaches().filter(cache=>world.rooms[cache.roomId]?.unlocked!==false&&dist(world.player,cache)<70&&(!cache.state.opened||lootTotal(cache.state.loot))).sort((a,b)=>dist(world.player,a)-dist(world.player,b))[0]||null;}
function renderCacheContext(){
    const cache=interiorCache(selectedCache);if(!cache){selectedCache=null;return false;}
    const distance=dist(world.player,cache);if(distance>340||cache.state.opened&&!lootTotal(cache.state.loot)&&distance>70){selectedCache=null;return false;}
    if(cacheActivity?.id===cache.id){setContext('OUVERTURE EN COURS',`${t(cache.name)} · ${Math.round(clamp(cacheActivity.clock/cacheActivity.duration,0,1)*100)} %`,'▧',{label:t('Arrêter'),run:()=>{cacheActivity=null;renderHud();}});return true;}
    containerContext(cache.name,cache.model,cache.state,distance<=76,force=>{useCache(cache.id,force);renderHud();},'');return true;
}
function drawCaches(){
    for(const cache of interiorCaches()){
        if(!world.seen[Math.floor(cache.y/TILE)*COLS+Math.floor(cache.x/TILE)])continue;const spec=CONTAINERS[cache.model]||{width:54,height:46},k=52/spec.width,empty=cache.state.opened&&!lootTotal(cache.state.loot),entity={id:`${world.shipId}:${cache.id}`,type:'container',model:cache.model,width:spec.width*k,height:spec.height*k,emptied:empty,state:{kind:'container',...cache.state}};
        ctx.save();ctx.translate(cache.x,cache.y);if(!empty){const halo=ctx.createRadialGradient(0,0,6,0,0,46);halo.addColorStop(0,'#f0d18e2e');halo.addColorStop(1,'#f0d18e00');ctx.fillStyle=halo;ctx.beginPath();ctx.arc(0,0,46,0,Math.PI*2);ctx.fill();}
        drawRegionSprite(ctx,entity,52*camera.zoom*dpr*1.3);if(selectedCache===cache.id){ctx.strokeStyle='#f1d18e';ctx.lineWidth=1.6;ctx.setLineDash([5,4]);ctx.beginPath();ctx.arc(0,0,38,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);}
        if(cacheActivity?.id===cache.id){ctx.lineWidth=4;ctx.strokeStyle='#07111dcc';ctx.beginPath();ctx.arc(0,0,34,0,Math.PI*2);ctx.stroke();ctx.strokeStyle='#f0d18e';ctx.beginPath();ctx.arc(0,0,34,-Math.PI/2,-Math.PI/2+Math.PI*2*clamp(cacheActivity.clock/cacheActivity.duration,0,1));ctx.stroke();}ctx.restore();
    }
}
function armFuse(entity,seconds,radius,damage){
    fuses.push({entityId:entity.id,remaining:seconds,total:seconds,radius,damage});
    toast(t(entityKind(entity)==='tank'?'⚠ Réservoir instable · siphonnez vite puis éloignez-vous !':'⚠ Roche instable · éclatement imminent, éloignez-vous !'));
}
function tickFuses(dt){
    for(const fuse of fuses){
        fuse.remaining-=dt;if(fuse.remaining>0)continue;
        const entity=spaceEntity(fuse.entityId);if(!entity)continue;
        if(spaceActivity?.entityId===entity.id)stopSpaceActivity();
        entity.state.touched=true;entity.state.exploded=true;if(entityKind(entity)==='tank')entity.state.fuel=0;else entity.state.materials={};
        blasts.push({x:entity.x,y:entity.y,radius:fuse.radius,life:.7,max:.7});burstFx(entity.x,entity.y,{space:true,count:26,speed:fuse.radius*1.6,colors:entityKind(entity)==='tank'?['#c4793a','#8fa3a8','#ffcf8a']:['#7d7470','#4b4542','#ffac6c']});
        for(const enemy of [...world.enemies])if(enemy.inSpace&&enemy.active&&dist(enemy,entity)<fuse.radius)damageEnemy(enemy,70);
        const distance=dist(exploration.position,entity);
        if(distance<fuse.radius){const away=Math.atan2(exploration.position.y-entity.y,exploration.position.x-entity.x);exploration.velocity={x:Math.cos(away)*180,y:Math.sin(away)*180};hurtPlayer(fuse.damage*(1.15-.6*distance/fuse.radius));}
        saveWorld();if(dead)return;
    }
    fuses=fuses.filter(fuse=>fuse.remaining>0);
}
function containerContext(name,model,state,near,run,guard){
    const status=cacheStatus(model,state),label=t(name),tag=t(CONTAINER_STATUS[status]).toUpperCase(),risk=state.contaminated&&!state.opened?` ☣ ${t('Traces de contamination sur la coque.')}`:'',decoders=world.equipment.decoders||0;
    if(status==='empty'){setContext(tag,`${label} · ${t('Conteneur vide.')}`,'◌');return;}
    if(state.opened){setContext(tag,`${label} · ${containerLabel(state.loot)}.${state.forced?` ${t('Contenu en partie détruit par l’effraction.')}`:''}`,'▧',{label:t(near?'Tout récupérer':'Approcher'),run:()=>run()});return;}
    if(!state.locked){setContext(tag,`${label} · ${t(containerHint(model))}${risk}${guard}`,'▧',{label:t(near?'Ouvrir':'Approcher'),run:()=>run()});return;}
    const force={label:t('Forcer'),run:()=>run(true),title:t('Détruit environ 40 % du contenu')};
    if(!near)setContext(tag,`${label} · ${t(containerHint(model))}${risk}${guard}`,'🔒',{label:t('Approcher'),run:()=>run()});
    else if(decoders)setContext(tag,`${label} · ${t(containerHint(model))} ${tf('Décodeurs en réserve : {n}. Forcer détruit environ 40 % du contenu.',{n:decoders})}${risk}${guard}`,'🔒',{label:t('Décoder'),run:()=>run()},false,force);
    else setContext(tag,`${label} · ${t(containerHint(model))} ${t('Aucun décodeur : forcer détruit environ 40 % du contenu.')}${risk}${guard}`,'🔒',force);
}
function renderInteractionContext(){
    const p=exploration.position,entrance=spatialWorld.entities.some(entity=>(entity.primary||entity.type==='wreck')&&entity.discovered&&dist(p,vesselEntrance(entity)||{x:Infinity,y:0})<78);
    if(selectedEnemy){const enemy=world.enemies.find(item=>item.id===selectedEnemy&&item.inSpace&&item.active);if(enemy){setContext(enemy.calm?'CRÉATURE PAISIBLE':'SIGNATURE HOSTILE',creatureContextText(enemy),enemy.calm?'◌':'⚠');return true;}selectedEnemy=null;}
    if(spaceActivity){
        const entity=spaceEntity(spaceActivity.entityId);if(!entity)return false;
        const stop={label:t('Arrêter'),run:()=>{stopSpaceActivity();renderHud();}};
        if(spaceActivity.type==='open'||spaceActivity.type==='study')setContext(spaceActivity.type==='study'?'ANALYSE EN COURS':spaceActivity.opening?.force?'EFFRACTION EN COURS':spaceActivity.opening?.decode?'DÉCODAGE EN COURS':'OUVERTURE EN COURS',`${t(entity.name)} · ${Math.round(clamp(spaceActivity.clock/spaceActivity.duration,0,1)*100)} %`,'▧',stop);
        else if(spaceActivity.type==='siphon')setContext('SIPHONNAGE DU CARBURANT',tf('{name} · {n} / {max} unités restantes · versé dans la réserve globale.',{name:entity.name,n:entity.state.fuel,max:entity.state.fuelMax}),'⛽',stop);
        else setContext('EXTRACTION EN COURS',tf('{name} · reste {list}.',{name:entity.name,list:materialsLabel(entity.state.materials)||'0'}),'⛏',stop);
        return true;
    }
    if(entrance)return false;
    const target=nearbyObjects(110)[0];if(!target||!target.full&&target.gap>34)return false;
    const {entity,gap}=target,kind=entityKind(entity),near=gap<=INTERACT_RANGE,state=entity.state,name=t(entity.name);
    const guard=world.enemies.some(enemy=>enemy.nestId&&enemy.active&&!enemy.hidden&&dist(enemy,entity)<260)?` ⚠ ${t('Une créature rôde à proximité.')}`:'';
    const act=label=>({label:t(near?label:'Approcher'),run:()=>{near?startSpaceActivity(entity):approachObject(entity);renderHud();}});
    if(!target.full){setContext(kind==='container'||kind==='discovery'?'CONTENEUR':kind==='tank'?'RÉSERVOIR':entity.type==='asteroid'?'ASTÉROÏDE':'DÉBRIS',`${name} · ${exhaustedLabel(entity)}`,'◌');return true;}
    if(kind==='discovery')setContext('SIGNAL EXCEPTIONNEL',`${t('Une signature unique, jamais répertoriée. Analysez-la pour comprendre son intérêt.')}${guard}`,'✦',act('Analyser'));
    else if(kind==='container'){
        containerContext(entity.name,entity.model,state,near,force=>{near?startSpaceActivity(entity,force===true):approachObject(entity);renderHud();},guard);
    }else if(kind==='tank')setContext(state.volatile?'RÉSERVOIR INSTABLE':'RÉSERVOIR',`${name} · ${tf('{n} / {max} unités de carburant récupérables.',{n:state.fuel,max:state.fuelMax})} ${tf('Destination : réserve globale ({n}).',{n:Math.floor(playerInventory.fuel)})}${state.damaged?` ${t('Paroi percée : une partie du carburant a fui.')}`:''}${state.volatile?` ⚠ ${t('Le siphonnage déclenche une fuite : il explosera après quelques secondes.')}`:''}${guard}`,'⛽',act('Siphonner'));
    else{
        const known=state.scanned||gap<170;
        setContext(entity.type==='asteroid'?'ASTÉROÏDE':'DÉBRIS RÉCUPÉRABLE',`${name} · ${known?materialsLabel(state.materials):t('composition inconnue, approchez-vous.')}.${state.volatile&&!state.exploded?` ⚠ ${t('Roche instable : elle éclate une fois à moitié extraite.')}`:''}${guard}`,entity.type==='asteroid'?'⬢':'▰',act(entity.type==='asteroid'?'Extraire':'Découper'));
    }
    return true;
}

// -- Interface: material reserve, region banner, workshop, chart
function renderRegionHud(){
    const strip=$('materialStrip'),banner=$('regionBanner');
    if(strip){
        const owned=MATERIAL_IDS.filter(id=>playerMaterials[id]>0),visible=(isInExterior()||isPiloting())&&!inSpaceMap&&owned.length>0,signature=visible?`${owned.map(id=>`${id}${playerMaterials[id]}`)}|${Math.floor(playerInventory.fuel)}`:'';
        if(signature!==stripSignature){stripSignature=signature;strip.hidden=!visible;strip.innerHTML=visible?owned.map(id=>`<span title="${t(MATERIALS[id].name)}" style="--material:${MATERIALS[id].color}"><img src="${materialIconUrl(id)}" alt="${t(MATERIALS[id].name)}"><b>${playerMaterials[id]}</b></span>`).join('')+`<span title="${t('Réserve globale de carburant')}" style="--material:#ffc47b"><i>${iconMarkup('⛽')}</i><b>${Math.floor(playerInventory.fuel)}</b></span>`:'';}
    }
    if(!banner)return;
    const outside=isInExterior()||isPiloting(),point=outside?currentPlayerGlobalPosition():null,near=point&&regionAt(point,120),region=near&&chartedRegion(near)?near:null,hazard=point&&spatialWorld.discovery.hazards.find(item=>dist(point,item)<item.radius),show=!!(region||hazard)&&!inSpaceMap;
    banner.hidden=!show;if(!show)return;
    const kind=region&&regionKind(region),environment=region&&ENVIRONMENTS[region.environment],danger=region?.danger||4;
    banner.style.setProperty('--region',region?regionTint(region):'#ff806c');$('regionBannerIcon').textContent=environment?.icon||kind?.icon||'☣';$('regionBannerName').textContent=t(region?.name||hazard.name);
    $('regionBannerKind').textContent=`${t(environment?.name||kind?.name||'Zone contaminée')}${hazard&&region?` · ☣ ${t('contaminée')}`:''}`;
    $('regionBannerDanger').innerHTML=dangerPips(danger);$('regionBannerDanger').title=tf('Menace {n} / 5',{n:danger});banner.classList.toggle('danger',danger>=4);
    const chips=$('regionBannerEffects');if(chips){const list=activeEffects(),signature=list.map(item=>item.join('')).join('|');if(chips.dataset.signature!==signature){chips.dataset.signature=signature;chips.hidden=!list.length;chips.innerHTML=list.map(([text,cls])=>`<span class="${cls}">${text}</span>`).join('');}}
}
/** What really applies here, protections included: the numbers move as soon as a filter or a plating is installed. */
function activeEffects(){
    const list=[],add=(text,cls='warn')=>list.push([text,cls]);if(disruptClock>0)add(tf('Équipement brouillé · {n} s',{n:Math.ceil(disruptClock)}),'alert');
    if(isPiloting()){
        const zone=shipNow(),sight=sightRadius();if(sight<Infinity)add(t('Radar réduit'));if(zone.thrust<.99)add(tf('Poussée {n} %',{n:Math.round(zone.thrust*100)}));if(zone.fuel>1.01)add(tf('Consommation ×{n}',{n:rateLabel(zone.fuel)}));if(zone.hull>.1)add(t('Usure de la coque'),'alert');if(zone.strikes)add(t(zone.strikes.system?'Risque de surtension':'Parasurtenseur actif'),zone.strikes.system?'warn':'good');if(surroundings.pullX||surroundings.pullY)add(t('Attraction gravitationnelle'));
        if(surroundings.intensity>.2&&ENVIRONMENTS[surroundings.environment].harmful&&!list.length)add(t('Vaisseau protégé'),'good');return list;
    }
    const suit=suitNow(),rate=oxygenRate();if(suit.sight<.97)add(tf('Visibilité {n} %',{n:Math.round(suit.sight*100)}));if(rate>1.02)add(tf('Oxygène ×{n}',{n:rateLabel(rate)}),rate>1.7?'alert':'warn');if(suit.contamination>.05)add(tf('Contamination +{n} %/s',{n:suit.contamination.toFixed(1)}),'alert');if(suit.abrasion>.05)add(tf('Abrasion −{n} PV/s',{n:suit.abrasion.toFixed(1)}),'alert');if(suit.strikes)add(t('Décharges électriques'));if(surroundings.pullX||surroundings.pullY)add(t(spaceActivity?'Grappin arrimé':'Attraction gravitationnelle'),spaceActivity?'good':'warn');if(surroundings.environment==='haven')add(t('Zone calme'),'good');return list;
}
function renderContamination(){
    const stat=$('contaminationStat');if(!stat)return;const level=world.player.contamination||0,stage=contaminationStage(level);stat.hidden=level<.5;if(stat.hidden)return;
    $('contaminationLabel').textContent=`${Math.round(level)} % · ${t(stage.name)}`;$('contaminationFill').style.width=`${level}%`;stat.classList.toggle('critical',stage.index>=2);stat.title=t('Baisse à bord, plus vite avec un support vital actif ou un décontaminant.');
}
function dangerPips(level){return `<em class="danger-pips" data-level="${level}">${Array.from({length:5},(_,i)=>`<i class="${i<level?'on':''}"></i>`).join('')}</em>`;}
function renderTrackButton(target){
    const button=$('spaceMapTrack');if(!button)return;button.hidden=!target;if(!target)return;
    const active=spatialWorld.navTarget?.id===target.id;button.textContent=t(active?'Arrêter le suivi':'Suivre ce cap');button.onclick=()=>{spatialWorld.navTarget=active?null:target;saveWorld();renderSpaceMapPanel();toast(active?'Suivi arrêté.':'Cap enregistré · une flèche l’indique pendant vos trajets.');};
}
function entityContentFacts(entity){
    const state=entity.state||{};
    if(state.kind==='discovery')return [['Intérêt',t(state.opened?DISCOVERIES[state.discovery].benefit:'À analyser sur place')]];
    if(state.kind==='container')return [['État du conteneur',t(CONTAINER_STATUS[cacheStatus(entity.model,state)])],['Contenu',!state.opened?t(containerHint(entity.model)):containerLabel(state.loot)||t('Vide')]];
    if(state.kind==='tank')return [['Carburant',state.exploded?t('Détruit'):`${state.fuel} / ${state.fuelMax}${state.volatile&&state.fuel?` · ⚠ ${t('instable')}`:''}`]];
    if(state.materials&&(state.kind==='harvest'||materialTotal(state.materials)))return [['Matériaux',!materialTotal(state.materials)?t('Épuisé'):state.scanned||!entity.regionId?materialsLabel(state.materials):t('Composition inconnue')]];
    return [];
}
function recipeLevel(recipe){
    const flight=pilotFlightState();
    return recipe.id==='hull'?world.hullLevel||0:recipe.id==='engine'?flight?.engineLevel||0:recipe.id==='tank'?flight?.tankLevel||0:recipe.id==='overdrive'?flight?.overdrive?1:0:world.equipment[{purifier:'purifierLevel',phase:'phaseLevel',singularity:'singularityLevel',extractor:'extractorLevel',storage:'storageLevel',weapon:'weaponLevel',filter:'filterLevel',turretCrystal:'turretCrystalLevel',anomalyShield:'anomalyShieldLevel'}[recipe.id]]||0;
}
function recipeProblem(recipe){
    if(recipe.id==='storage')return world.equipment.spaceSuitOwned||world.equipment.spaceSuit?'':'Achetez d’abord la combinaison spatiale.';
    if(recipe.needs&&!hasDiscovery(recipe.needs))return 'Plan inconnu · une découverte rare est nécessaire.';
    if(!systemPowered(world.systems.reactor))return 'Le réacteur doit alimenter l’atelier.';
    if(recipe.primary&&exploration.currentVesselId!=='ship-primary')return 'Disponible uniquement à bord du vaisseau principal.';
    if(recipe.id==='anomalyShield'&&!world.equipment.shieldInstalled)return 'Équipez d’abord un bouclier énergétique.';
    if(recipe.id==='hullRepair'&&!world.walls.some(wall=>wall.kind==='hull'&&wall.hp<wall.max)&&!world.externalShields.some(shield=>shield.hp<shield.maxHp)&&!Object.values(world.systems).some(system=>system.repaired&&system.hp<100))return 'Aucune section de coque à réparer.';
    return '';
}
function renderWorkshop(){
    const hidden=RECIPES.filter(recipe=>recipe.needs&&!hasDiscovery(recipe.needs));
    const sections=[['build','Fabrication'],['repair','Réparation'],['upgrade','Amélioration']];
    return sections.map(([section,label])=>RECIPES.filter(recipe=>recipe.section===section&&(!hidden.includes(recipe)||recipe===hidden.at(-1))).map(recipe=>{
        const level=recipeLevel(recipe),max=recipe.costs.length,done=!recipe.repeatable&&level>=max,cost=done?null:recipe.costs[recipe.repeatable?0:level],problem=recipeProblem(recipe),specs=[];
        if(!recipe.repeatable)specs.push(tf('Niveau {n} / {max}',{n:level,max}));if(recipe.vessel)specs.push(t('Lié à ce vaisseau'));
        if(recipe.id==='extractor')specs.push(tf('Minerai : {time} s par unité',{time:extractionSeconds('ore',level).toFixed(2)}));if(recipe.id==='weapon')specs.push(tf('Dégâts : {n} par tir',{n:playerWeaponDamage()}));if(recipe.id==='filter')specs.push(tf('Oxygène en zone contaminée : ×{n}',{n:rateLabel(filteredOxygen())}));
        if(recipe.id==='repairKit')specs.push(tf('En réserve : {n}',{n:world.equipment.repairKits}));if(recipe.id==='medkit')specs.push(tf('En réserve : {n}',{n:world.equipment.medkits}));if(stockRecipes[recipe.id])specs.push(tf('En réserve : {n}',{n:world.equipment[stockRecipes[recipe.id]]||0}));if(recipe.id==='component')specs.push(tf('En réserve : {n}',{n:playerMaterials.component}));if(recipe.id==='fuelCell')specs.push(tf('En réserve : {n}',{n:Math.floor(playerInventory.fuel)}));
        if(recipe.needs&&!hasDiscovery(recipe.needs))return shopCard({kicker:t('Plan inconnu'),icon:'?',name:t('Plan inconnu'),description:t('Une découverte rare débloque ce plan. Cherchez les signaux exceptionnels dans les régions spatiales.'),specs:[],actions:`<button class="shop-action" disabled>${t('Verrouillé')}</button>`});
        if(problem)specs.push(`<em class="workshop-problem">${t(problem)}</em>`);
        const action=done?`<button class="shop-action" disabled>${t('Niveau maximum')}</button>`:`<button class="shop-action primary" data-craft="${recipe.id}" ${!problem&&canAfford(cost)?'':'disabled'}>${t(section==='build'?'Fabriquer':section==='repair'?'Réparer':'Améliorer')}</button>`;
        return shopCard({kicker:t(label),icon:recipe.icon,name:t(recipe.name),description:t(recipe.description),specs,cost,actions:action});
    }).join('')).join('');
}
function renderStorageCard(){
    const recipe=recipeById('storage'),level=recipeLevel(recipe),max=recipe.costs.length,done=level>=max,cost=done?null:recipe.costs[level],problem=recipeProblem(recipe),capacity=carryCapacity(),load=playerInventory.a+playerInventory.b;
    const specs=[tf('Niveau {n} / {max}',{n:level,max}),done?tf('Capacité : {n} places (maximum)',{n:capacity}):tf('Capacité : {a} → {b} places',{a:capacity,b:SUIT_STORAGE[level+1]}),tf('Transporté : {a} / {b}',{a:load,b:capacity}),tf('Espace libre : {n}',{n:Math.max(0,capacity-load)})];
    if(problem)specs.push(`<em class="workshop-problem">${t(problem)}</em>`);
    const action=done?`<button class="shop-action" disabled>${t('Niveau maximum')}</button>`:`<button class="shop-action primary" data-craft="storage" ${!problem&&canAfford(cost)?'':'disabled'}>${t(problem?'Verrouillé':'Améliorer')}</button>`;
    return shopCard({kicker:t(done?'Amélioration terminée':problem?'Verrouillé':'Amélioration de combinaison'),icon:recipe.icon,name:t(recipe.name),description:t(recipe.description),specs,cost,actions:action});
}
function installVesselModule(kit){
    const field={surgeKits:'surgeArrestor',hullRegenKits:'hullRegen'}[kit];if(!field||world[field]||!(world.equipment[kit]>0))return;
    world.equipment[kit]--;world[field]=true;saveWorld();renderShop();renderHud();toast(tf('{name} installé sur {ship}.',{name:ITEMS[kit].name,ship:world.shipName}));
}
const stockRecipes={oxygenCell:'oxygenCells',decontaminant:'decontaminants',decoder:'decoders',surgeKit:'surgeKits'};
function craftRecipe(id){
    const recipe=recipeById(id);if(!recipe)return;
    const level=recipeLevel(recipe);if(!recipe.repeatable&&level>=recipe.costs.length)return;
    const cost=recipe.costs[recipe.repeatable?0:level],problem=recipeProblem(recipe);if(problem){toast(t(problem));return;}
    if(!payCost(cost)){toast(missingCost(cost));return;}
    const equipment=world.equipment,flight=pilotFlightState();
    if(id==='repairKit')equipment.repairKits=Math.min(99,equipment.repairKits+2);
    else if(id==='component')playerMaterials.component++;
    else if(id==='medkit')equipment.medkits=Math.min(99,equipment.medkits+1);
    else if(id==='fuelCell')playerInventory.fuel+=35;
    else if(id==='hullRepair'){for(const wall of world.walls)if(wall.kind==='hull'&&wall.hp<wall.max&&!actorInCell(wall.x,wall.y))wall.hp=Math.min(wall.max,wall.hp+45);for(const shield of world.externalShields)shield.hp=Math.min(shield.maxHp,shield.hp+60);for(const system of Object.values(world.systems))if(system.repaired)system.hp=Math.min(system.maxHp||100,system.hp+40);}
    else if(stockRecipes[id])equipment[stockRecipes[id]]=Math.min(99,(equipment[stockRecipes[id]]||0)+1);
    else if(id==='overdrive')flight.overdrive=true;
    else if(id==='purifier')equipment.purifierLevel=1;
    else if(id==='phase')equipment.phaseLevel=1;
    else if(id==='singularity')equipment.singularityLevel=1;
    else if(id==='hull')world.hullLevel=level+1;
    else if(id==='engine')flight.engineLevel=level+1;
    else if(id==='tank'){flight.tankLevel=level+1;flight.capacity+=70;}
    else if(id==='extractor')equipment.extractorLevel=level+1;
    else if(id==='storage')equipment.storageLevel=level+1;
    else if(id==='weapon')equipment.weaponLevel=level+1;
    else if(id==='filter')equipment.filterLevel=level+1;
    else if(id==='turretCrystal')equipment.turretCrystalLevel=level+1;
    else if(id==='anomalyShield'){equipment.anomalyShieldLevel=1;world.player.shieldMax=shieldCapacity(equipment);}
    saveWorld();renderShop();renderHud();
    toast(recipe.repeatable?tf('{name} · terminé.',{name:recipe.name}):tf('{name} · niveau {n} installé.',{name:recipe.name,n:level+1}));
}
function actorInCell(x,y){return [world.player,...world.enemies.filter(enemy=>!enemy.inSpace&&enemy.active)].some(actor=>Math.floor(actor.x/TILE)===x&&Math.floor(actor.y/TILE)===y);}
function renderExplorationCards(){
    const regions=REGIONS.filter(knownRegion),visited=regions.filter(region=>spatialWorld.regions[region.id].status==='visited').length;
    let cards=shopCard({kicker:t('Cartographie'),icon:'✧',name:t('Régions spatiales'),description:t('Champs d’astéroïdes et de débris repérés pendant vos voyages. Ouvrez la carte spatiale pour les localiser et suivre un cap.'),specs:[tf('Régions connues : {n} / {max}',{n:regions.length,max:REGIONS.length}),tf('Régions visitées : {n}',{n:visited})],actions:`<button class="shop-action" data-open-space-map>${t('Ouvrir la carte')}</button>`});
    const found=DISCOVERY_IDS.filter(hasDiscovery);
    cards+=shopCard({kicker:tf('Découvertes rares : {n} / {max}',{n:found.length,max:DISCOVERY_IDS.length}),icon:'✦',name:t('Journal des découvertes'),description:t('Chaque signal exceptionnel n’existe qu’une fois. Il débloque un plan, une connaissance ou une cargaison.'),specs:[],actions:''});
    for(const id of found)cards+=shopCard({kicker:t('Découverte rare'),icon:'✦',name:t(DISCOVERIES[id].name),description:t(DISCOVERIES[id].benefit),specs:[t(regionById(DISCOVERIES[id].region).name)],actions:''});
    for(const id of MODULE_IDS)if(world.equipment[id]>0)cards+=shopCard({kicker:t('Module de combinaison'),icon:'⬢',name:t(ITEMS[id].name),description:t(ITEMS[id].use),specs:[t('Équipement actif')],actions:''});
    for(const id of CREATURE_IDS){
        const known=spatialWorld.bestiary[id];if(!known)continue;const spec=creatureSpec(id);
        cards+=shopCard({kicker:tf('Bestiaire · {n} éliminé(s)',{n:known.kills}),icon:spec.rare?'☠':'◉',name:t(spec.name),description:t(creatureDescription(id)),specs:[`${spec.hp} ${t('PV')} · ${tf('{n} dégâts',{n:spec.damage})}${spec.armor?` · ${tf('blindage {n} %',{n:Math.round(spec.armor*100)})}`:''}`,known.kills?tf('Butin : {list}',{list:spec.loot.map(entry=>entry.type==='a'?'Alpha':entry.type==='b'?t('Bêta'):t(MATERIALS[entry.type].name)).join(', ')}):t('Butin inconnu · éliminez-en un pour l’identifier.')],actions:''});
    }
    return cards;
}

function recordSpatialTrail(point){
    const trail=exploration.trail||(exploration.trail=[]),last=trail[trail.length-1];
    if(!last||dist(last,point)>=110){trail.push({x:point.x,y:point.y});if(trail.length>1200)trail.splice(0,trail.length-1200);}
}
function collectExteriorResources(){
    const player={...exploration.position},pickupRange=Math.max(30,PLAYER_RADIUS+20*exteriorActorScale());let collected=false,units=0;
    for(const corpse of world.corpses.filter(item=>item.inSpace&&item.amount>0).sort((a,b)=>dist(player,a)-dist(player,b))){
        if(dist(player,corpse)>pickupRange)continue;
        if(isVital(corpse)&&playerInventory.a+playerInventory.b>=carryCapacity())continue;
        if(collectCorpse(corpse.id,world.corpses,playerInventory))collected=true;
    }
    for(const entity of querySpatialEntities(spatialIndex,{left:player.x-60,right:player.x+60,top:player.y-60,bottom:player.y+60},{discoveredOnly:false})){
        const resources=entity.type==='wreck'?entity.state?.salvage:entity.state?.resources;if(!resources||!(resources.alpha||resources.beta||resources.fuel||resources.researchCores))continue;
        const contact=Math.max(24,Math.min(48,Math.max(entity.width,entity.height)*.28));if(dist(player,entity)>contact)continue;
        const recovered=recoverSpatialResources(playerInventory,resources,carryCapacity()),amount=recovered.alpha+recovered.beta+recovered.fuel+recovered.researchCores;if(amount){units+=amount;entity.condition=(resources.alpha||resources.beta||resources.fuel||resources.researchCores)?'Contenu partiellement récupéré':'Contenu récupéré · conteneur vide';if(recovered.researchCores){const archive=spatialWorld.discovery.events.find(event=>event.id==='science-sector');if(archive)archive.status='completed';}}
    }
    if(collected||units){saveWorld();renderHud();if(units)toast(playerInventory.researchCores?`${units} ressource(s) récupérée(s), dont ${playerInventory.researchCores} noyau(x) de données.`:`${units} ressource(s) spatiale(s) ajoutée(s) à l’inventaire global.`);}
}
function updateExterior(dt,{cameraOnly=false}={}){
    if(!inSpaceMap)mapClock+=dt;
    const previousPosition={...exploration.position};
    const axes=cameraOnly?{x:0,y:0}:exteriorAxes(),step=stepEVA(exploration.position,exploration.velocity,{...axes,target:cameraOnly?null:exploration.moveTarget,enabled:!exploration.airlockSequence},dt);
    const proposed=step.position,blocked=exteriorObstacleAt(proposed),velocity={...step.velocity};
    // Older saves or a drifting rock can leave the suit inside an obstacle: step out instead of locking it.
    if(blocked&&exteriorObstacleAt(exploration.position,PLAYER_RADIUS*.6))exploration.position={...clearExteriorPoint(exploration.position)};
    else if(blocked){
        const xOnly={x:proposed.x,y:exploration.position.y},yOnly={x:exploration.position.x,y:proposed.y};
        if(!exteriorObstacleAt(xOnly)){exploration.position.x=xOnly.x;velocity.y=0;}
        else if(!exteriorObstacleAt(yOnly)){exploration.position.y=yOnly.y;velocity.x=0;}
        else{velocity.x=0;velocity.y=0;}
        if(exploration.moveTarget){
            const detour=detourAround(blocked,dt);
            if(detour){exploration.position=detour.position;velocity.x=detour.velocity.x;velocity.y=detour.velocity.y;}
            else{exploration.moveTarget=null;pendingInteractionId=null;toast(tf('Trajet bloqué par {name}.',{name:blocked.name}));}
        }
    }else{exploration.position=proposed;if(!cameraOnly&&!step.moveTarget)exploration.moveTarget=null;detourState.time=Math.max(0,detourState.time-dt*.5);}
    if(!cameraOnly&&dist(previousPosition,exploration.position)>2)recordSpatialTrail(exploration.position);
    exploration.velocity=velocity;
    if(!cameraOnly&&autoEnterNearbyVessel())return;
    updateExteriorCombat(dt);if(dead)return;
    updateRegionLife(dt);if(dead)return;
    if(!cameraOnly)collectExteriorResources();
    updateInteriorEnemies(dt,{engagePlayer:false});
    if(axes.x||axes.y)exploration.moveTarget=null;
    if(Math.hypot(exploration.velocity.x,exploration.velocity.y)>5)exploration.facing=Math.atan2(exploration.velocity.y,exploration.velocity.x);
    exploration.position.x=clamp(exploration.position.x,-50_000_000,50_000_000);exploration.position.y=clamp(exploration.position.y,-50_000_000,50_000_000);
    exteriorDiscoveryClock+=dt;
    if(exteriorDiscoveryClock>=.8){exteriorDiscoveryClock=0;discoverExteriorPosition();}
}
function autoEnterNearbyVessel(){
    if(!isInExterior()||exploration.airlockSequence||!airlockArmed())return false;
    const nearest=spatialWorld.entities.filter(entity=>entity.discovered&&(entity.primary||vesselIsVisitable(entity)))
        .map(entity=>({entity,entrance:vesselEntrance(entity)})).filter(item=>item.entrance)
        .map(item=>({...item,distance:dist(exploration.position,item.entrance)})).sort((a,b)=>a.distance-b.distance)[0];
    if(!nearest||nearest.distance>34)return false;
    const problem=airlockProblem(nearest.entity);
    if(problem){const now=performance.now();if(now-lastAutoEntryWarning>2500){lastAutoEntryWarning=now;toast(`Rentrée impossible : ${problem}.`);}return false;}
    startAirlockSequence('enter',nearest.entity);
    if(exploration.airlockSequence)finishAirlockSequence(exploration.airlockSequence);
    return !isInExterior();
}
function updateCameraForExterior(dt){
    const current=mapCamera(),zoomStep=Math.min(1,dt*8);current.zoom+=(current.targetZoom-current.zoom)*zoomStep;
    if(spaceZoomAnchor){current.x=spaceZoomAnchor.worldX-(spaceZoomAnchor.screenX-viewW/2)/current.zoom;current.y=spaceZoomAnchor.worldY-(spaceZoomAnchor.screenY-viewH/2)/current.zoom;if(Math.abs(current.targetZoom-current.zoom)<.0005)spaceZoomAnchor=null;}
    if(exploration.followCamera&&!inSpaceMap){current.x=exploration.position.x;current.y=exploration.position.y;}
}
function heldFlightKey(...keys){return keys.some(key=>held.has(key)||held.has(key.toLowerCase())||held.has(key.toUpperCase()));}
function updatePilotFlight(dt){
    const ship=pilotShipEntity(),flight=ship?.state?.flight;if(!ship||!flight)return;
    mapClock+=dt;
    const locked=shipTurnActive('launch');
    const throttle=locked?0:(heldFlightKey('w','z','ArrowUp')?1:0)-(heldFlightKey('s','ArrowDown')?1:0);
    const turn=locked?0:(heldFlightKey('d','ArrowRight')?1:0)-(heldFlightKey('a','q','ArrowLeft')?1:0);
    const stabilize=pilotStabilize||heldFlightKey(' ','x');
    if(pilotHeadingTarget!=null&&Math.abs((((pilotHeadingTarget-ship.rotation+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2))-Math.PI)<.018)pilotHeadingTarget=null;
    const before={x:ship.x,y:ship.y},previousVelocity={...flight.velocity},oldFuel=flight.fuel;
    let step=stepFlight(before,flight.velocity,ship.rotation,{throttle,turn,brake:stabilize,engines:disruptClock>0?'off':flight.engines,fuel:flight.fuel,heading:pilotHeadingTarget},dt,flightTuning(flight));
    const collision=querySpatialEntities(spatialIndex,{left:step.position.x-1000,right:step.position.x+1000,top:step.position.y-1000,bottom:step.position.y+1000},{discoveredOnly:false})
        .find(entity=>entity.id!==ship.id&&(entity.type==='wreck'||entity.type==='player-ship'||entity.model==='station')&&overlapsShipHull(entity,step.position,Math.min(ship.width,ship.height)*.32,shipModel(entity.model)));
    if(collision){
        step={...step,position:before,velocity:{x:0,y:0},distance:0,speed:0,moving:false};
        const now=performance.now();if(now-lastAutoEntryWarning>1600){lastAutoEntryWarning=now;toast(`Coque en approche · trajectoire bloquée par ${collision.name}.`);}
    }else{
        const rock=flightRockAt(ship,step);
        if(rock){
            const impact=Math.hypot(previousVelocity.x,previousVelocity.y);
            step={...step,position:before,velocity:{x:0,y:0},distance:0,speed:0,moving:false};
            if(impact>150)damageHull(Math.min(26,impact*.055),tf('Collision avec {name} · coque endommagée.',{name:rock.name}));
            else if(performance.now()-lastAutoEntryWarning>1600){lastAutoEntryWarning=performance.now();toast(tf('Passage obstrué par {name} · contournez ou sortez en combinaison.',{name:rock.name}));}
        }
    }
    ship.x=step.position.x;ship.y=step.position.y;ship.rotation=step.rotation;flight.velocity=step.velocity;flight.fuel=step.fuel;
    if(step.distance>0)recordSpatialTrail(ship);
    flightConsumptionRate=dt>0?step.consumed/dt:0;engineThrust=step.thrust||0;updateFlightRegions(dt,ship,step.speed);
    moveSpatialEntity(spatialIndex,ship,before.x,before.y);if(step.distance>0)spatialWorld.revision++;
    if(step.consumed>0&&flight.fuel<=flight.capacity*.2&&flight.fuel>0&&performance.now()-lastFuelWarning>20_000){lastFuelWarning=performance.now();toast('Carburant faible · rejoignez une épave ou un conteneur de carburant.');}
    if(flight.fuel<=0&&oldFuel>0)toast('Réservoir vide · les moteurs ne peuvent plus pousser, le vaisseau continue sa dérive.');
    if(step.distance>0){
        const cellX=Math.floor(ship.x/800),cellY=Math.floor(ship.y/800);
        if(flight.surveyCell!==`${cellX},${cellY}`){flight.surveyCell=`${cellX},${cellY}`;discoverArea(spatialWorld,ship.x,ship.y,560,{id:`flight-survey-${cellX}-${cellY}`,name:'Corridor de vol',identify:true,discoveredAt:Date.now()});}
    }
    if(exploration.followCamera&&!inSpaceMap){const current=mapCamera();current.x=ship.x;current.y=ship.y;}
    saveClock+=dt;if(saveClock>=2){saveClock=0;saveWorld();}
    uiClock+=dt;if(uiClock>=.16){uiClock=0;renderHud();}
}
function centerCameraOnPlayer(){
    if(isInExterior()){exploration.followCamera=true;const current=mapCamera();current.x=exploration.position.x;current.y=exploration.position.y;return;}
    if(isPiloting()){exploration.followCamera=true;const ship=pilotShipEntity(),current=mapCamera();if(ship){current.x=ship.x;current.y=ship.y;}return;}
    centerCamera();
}

function collidesWithTerrainAt(x, y, radius) {
    const left = Math.floor((x - radius) / TILE), right = Math.floor((x + radius) / TILE), top = Math.floor((y - radius) / TILE), bottom = Math.floor((y + radius) / TILE);
    for (let cy = top; cy <= bottom; cy++) for (let cx = left; cx <= right; cx++) if (isPlayerTerrainBlockedCell(cx, cy)) {
        const rx = cx * TILE, ry = cy * TILE, qx = clamp(x, rx, rx + TILE), qy = clamp(y, ry, ry + TILE);
        if ((x-qx)**2 + (y-qy)**2 < radius**2) return true;
    }
    return false;
}
function collidesAt(x, y, radius) {
    return collidesWithTerrainAt(x,y,radius) || installationFixtures().some(fixture => circleHitsFixture(x,y,radius,fixture));
}
function recoverPlayerFromInstallationUpdate() {
    const player=world.player;
    if(!installationFixtures().some(fixture=>circleHitsFixture(player.x,player.y,PLAYER_RADIUS,fixture)))return;
    const open=nearestOpenCell(player.x/TILE,player.y/TILE,8,'player'),position=centerOf(open.x,open.y);
    if(collidesAt(position.x,position.y,PLAYER_RADIUS))return;
    player.x=position.x;player.y=position.y;player.path=[];player.waypoints=[];player.goal=null;saveWorld();
}
function touchesShipBoundary(x, y, radius) {
    const points = [[-radius,0],[radius,0],[0,-radius],[0,radius],[-radius*.7,-radius*.7],[radius*.7,-radius*.7],[-radius*.7,radius*.7],[radius*.7,radius*.7]];
    return points.some(([dx,dy]) => !pointInPolygon((x + dx) / TILE, (y + dy) / TILE, world.hullPolygon));
}
function nearestHullBoundary(pos) {
    if (!world.hullPolygon?.length) return null;
    const nearest = nearestPolygonPoint(pos.x / TILE, pos.y / TILE, world.hullPolygon);
    const point = { x: nearest.x * TILE, y: nearest.y * TILE };
    const center = world.hullPolygon.reduce((sum, vertex) => ({ x: sum.x + vertex[0] / world.hullPolygon.length, y: sum.y + vertex[1] / world.hullPolygon.length }), { x: 0, y: 0 });
    const dx = nearest.x - center.x, dy = nearest.y - center.y;
    const side = Math.abs(dx) > Math.abs(dy) * 1.2 ? (dx < 0 ? 'poupe' : 'proue') : (dy < 0 ? 'bâbord' : 'tribord');
    return { point, side, distance: dist(pos, point) };
}
function warnSuitRequired() {
    const now = performance.now();
    if (now - lastSuitWarning < 2500) return;
    lastSuitWarning = now;
    toast('Il faut une combinaison spatiale et passer par le sas pour sortir.');
}
function pointInsideShip(x, y) { return pointInPolygon(x / TILE, y / TILE, world.hullPolygon); }
function revealAroundPlayer() {
    const p = world.player, cx = Math.floor(p.x/TILE), cy = Math.floor(p.y/TILE), radius = 8;
    for (let y = Math.max(0,cy-radius); y <= Math.min(ROWS-1,cy+radius); y++) for (let x = Math.max(0,cx-radius); x <= Math.min(COLS-1,cx+radius); x++) if ((x-cx)**2+(y-cy)**2 <= radius*radius) world.seen[y*COLS+x] = 1;
}

function draw() {
    const w = viewW, h = viewH;beginArtFrame();beginCreatureFrame();beginHullFrame();
    ctx.setTransform(dpr,0,0,dpr,0,0);
    if(inSpaceMap){drawSpaceMap(w,h);if(sceneFade)drawSceneFade(w,h);return;}
    if(shipTurn&&drawShipTurn(w,h))return;
    if(isInExterior()){drawSpaceMap(w,h);drawZoneVeil(w,h);drawExteriorOverlay(w,h);drawNavigationArrow(w,h);if(sceneFade)drawSceneFade(w,h);return;}
    if(isPiloting()){drawSpaceMap(w,h);drawZoneVeil(w,h);drawNavigationArrow(w,h);if(sceneFade)drawSceneFade(w,h);return;}
    drawInteriorBackdrop(w,h);const outer=hullOverview();
    if(outer<1)paintThrough(1-smoothBetween(.4,.95,outer),()=>{
        if(outer)drawVesselHull(smoothBetween(0,.3,outer));
    },()=>{
        drawShip(); drawCaches(); drawGroundEffects(ctx,false,camera.zoom*dpr); drawTurrets(); drawCorpses(); for (const cloud of toxicClouds) if (!cloud.inSpace) drawToxicCloud(cloud); drawContaminatedRooms(); drawFog(); drawEnemies(); drawPlayer(); drawWaypointQueue(); drawShots(); drawAirEffects(ctx,false); drawSelection();
    });
    else{drawVesselHull(1);drawExternalShields();drawEnemies(world.enemies.filter(enemy=>!pointInsideShip(enemy.x,enemy.y)));}
    drawTurretPlacement();drawInteriorPlayerMarker(); ctx.setTransform(dpr,0,0,dpr,0,0);drawSuitAlert(ctx,w,h,{contamination:world.player.contamination||0},world.elapsed); if(sceneFade)drawSceneFade(w,h);
}
function drawInteriorBackdrop(w,h){
    drawSpace(w,h);
    ctx.setTransform(dpr*camera.zoom,0,0,dpr*camera.zoom,dpr*(w/2-camera.x*camera.zoom),dpr*(h/2-camera.y*camera.zoom));
    drawNearbySpatialWorld(); drawInteriorSpaceFog();
}
// ---- V14: passage between the fixed interior view and the real heading of the ship ----------------
// The game state changes at once; what follows only paints the way from one view to the other. Surroundings
// keep their place and angle and simply dissolve: the hull is the only thing that turns.
const outsideView=()=>isInExterior()||isPiloting();
function shipTurnActive(kind){return !!shipTurn&&(!kind||shipTurn.kind===kind)&&performance.now()-shipTurn.start<shipTurn.duration;}
function vesselPose(entity,outside){
    if(!outside)return interiorPose(camera,viewW,viewH,{x:deckX()*TILE,y:deckY()*TILE});
    return exteriorPose(entity,hullSpans(SHIP_BLUEPRINTS[shipModel(entity.model).interiorBlueprint]||SHIP_BLUEPRINTS[world.shipId]),TILE,mapCamera(),viewW,viewH);
}
function travellerOnScreen(outside){
    if(outside&&isPiloting()){const point=spaceWorldToScreen(pilotShipEntity(),mapCamera(),viewW,viewH);return {...point,scale:Math.max(.05,mapCamera().zoom*hullScale()),face:0};}
    if(outside){const point=spaceWorldToScreen(exploration.position,mapCamera(),viewW,viewH);return {...point,scale:mapCamera().zoom*hullScale(),face:exploration.facing||0};}
    const p=world.player;return {x:viewW/2+(p.x-camera.x)*camera.zoom,y:viewH/2+(p.y-camera.y)*camera.zoom,scale:camera.zoom,face:p.face||0};
}
function drawTurnBackdrop(entity,outside){
    hiddenHullId=entity.id;
    try{ctx.setTransform(dpr,0,0,dpr,0,0);if(outside){drawSpaceMap(viewW,viewH);drawZoneVeil(viewW,viewH);}else drawInteriorBackdrop(viewW,viewH);}
    finally{hiddenHullId=null;ctx.setTransform(dpr,0,0,dpr,0,0);}
}
/** Called while the previous view is still the current one. Any trouble simply leaves the plain view change. */
function beginShipTurn(kind,entity){
    const previous=shipTurnActive()&&shipTurn.vesselId===entity?.id?shipTurn:null;shipTurn=null;
    if(!entity||dead||!viewW||!viewH||!SHIP_BLUEPRINTS[shipModel(entity.model).interiorBlueprint]||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    try{
        const outside=outsideView(),state=previous&&turnState(previous,entity);
        const from=state?.pose||vesselPose(entity,outside),traveller=state?.traveller||travellerOnScreen(outside),mix=state?state.mix:outside?1:hullOverview();
        if(![from.x,from.y,from.sx,from.sy,from.angle].every(Number.isFinite))return;
        // A hull seen from very far keeps a readable size instead of bursting out of a single pixel.
        const width=entity.width*from.sx/(entity.width/(hullSpans(SHIP_BLUEPRINTS[shipModel(entity.model).interiorBlueprint]).x*TILE)),grown=Math.max(1,42/Math.max(.001,width));from.sx*=grown;from.sy*=grown;
        drawTurnBackdrop(entity,outside);if(state&&turnBackdrop){ctx.globalAlpha=1-state.amount;ctx.drawImage(turnBackdrop,0,0,viewW,viewH);ctx.globalAlpha=1;}
        const layer=document.createElement('canvas');layer.width=canvas.width;layer.height=canvas.height;layer.getContext('2d').drawImage(canvas,0,0);turnBackdrop=layer;
        const entry=shipModel(entity.model).entry||{x:0,y:0},spans=hullSpans(SHIP_BLUEPRINTS[shipModel(entity.model).interiorBlueprint]),atAirlock=kind==='exit'||kind==='enter';
        shipTurn={kind,vesselId:entity.id,start:performance.now(),duration:SHIP_TURN_MS[kind],from,traveller,mix,deck:null,anchor:atAirlock?{x:entry.x*spans.x*TILE/2,y:entry.y*spans.y*TILE/2}:{x:0,y:0}};
    }catch(error){shipTurn=null;turnBackdrop=null;hiddenHullId=null;console.warn('Transition visuelle ignorée',error);}
}
function turnState(turn,entity){
    const outside=outsideView(),amount=easeTurn((performance.now()-turn.start)/turn.duration),target=vesselPose(entity,outside),goal=travellerOnScreen(outside),mix=(a,b)=>a+(b-a)*amount;
    return {outside,amount,pose:blendPose(turn.from,target,amount,turn.anchor),mix:mix(turn.mix,outside?1:hullOverview()),traveller:{x:mix(turn.traveller.x,goal.x),y:mix(turn.traveller.y,goal.y),scale:mix(turn.traveller.scale,goal.scale),face:amount<.5?turn.traveller.face:goal.face}};
}
/** The deck is painted once, then moved as a single picture. */
function paintDeck(scale){
    const margin=2*TILE,xs=world.hullPolygon.map(point=>point[0]*TILE),ys=world.hullPolygon.map(point=>point[1]*TILE),left=Math.min(...xs)-margin,top=Math.min(...ys)-margin,width=Math.max(...xs)+margin-left,height=Math.max(...ys)+margin-top;
    const ratio=Math.min(clamp(scale,.4,2)*dpr,2600/width),layer=document.createElement('canvas');layer.width=Math.ceil(width*ratio);layer.height=Math.ceil(height*ratio);
    const screen=ctx,view={x:camera.x,y:camera.y,zoom:camera.zoom};ctx=layer.getContext('2d');
    try{
        camera.x=left+width/2;camera.y=top+height/2;camera.zoom=Math.min(viewW/width,viewH/height);
        ctx.setTransform(ratio,0,0,ratio,-left*ratio,-top*ratio);
        drawShip();drawCaches();drawTurrets();drawCorpses();drawContaminatedRooms();drawFog();drawEnemies();
    }finally{ctx=screen;Object.assign(camera,view);}
    return {layer,x:left-deckX()*TILE,y:top-deckY()*TILE,width,height};
}
function drawShipTurn(w,h){
    const entity=spatialWorld.entities.find(item=>item.id===shipTurn.vesselId);
    if(!entity||dead||exploration.currentVesselId!==shipTurn.vesselId||!shipTurnActive()){shipTurn=null;turnBackdrop=null;return false;}
    try{
        const {outside,amount,pose,mix,traveller}=turnState(shipTurn,entity),shared=!['launch','land'].includes(shipTurn.kind);
        drawTurnBackdrop(entity,outside);
        if(turnBackdrop){ctx.save();ctx.globalAlpha=1-amount;ctx.drawImage(turnBackdrop,0,0,w,h);ctx.restore();}
        const spans=hullSpans(SHIP_BLUEPRINTS[world.shipId]),unit=pose.sx*spans.x*TILE/entity.width,stretch=pose.sy*spans.y*TILE/entity.height/unit;
        shipTurn.deck||=paintDeck(Math.max(shipTurn.from.sx,pose.sx,camera.zoom));
        ctx.save();ctx.translate(pose.x,pose.y);ctx.rotate(pose.angle);
        ctx.save();ctx.scale(unit,unit*(stretch+(1-stretch)*mix));drawSpaceShipEntity({...entity,heading:entity.rotation,x:0,y:0,rotation:0},unit,smoothBetween(0,.3,mix),false);ctx.restore();
        const deck=shipTurn.deck;ctx.globalAlpha=1-smoothBetween(.4,.95,mix);ctx.scale(pose.sx,pose.sy);if(ctx.globalAlpha>0)ctx.drawImage(deck.layer,deck.x,deck.y,deck.width,deck.height);
        ctx.restore();
        const visible=shared?1:1-smoothBetween(0,.6,mix);
        // The pilot stays at his place on the deck; a traveller walks straight through the airlock.
        if(!shared){const seat=posePoint(pose,{x:world.player.x-deckX()*TILE,y:world.player.y-deckY()*TILE});Object.assign(traveller,seat,{scale:pose.sx,face:world.player.face+pose.angle});}
        if(visible>.02){ctx.save();ctx.globalAlpha=visible;drawPlayer({...world.player,x:traveller.x,y:traveller.y,face:traveller.face,path:[],waypoints:[]},traveller.scale,true);ctx.restore();}
        if(outside&&isPiloting())drawNavigationArrow(w,h);else if(outside)drawExteriorOverlay(w,h);
        return true;
    }catch(error){shipTurn=null;turnBackdrop=null;hiddenHullId=null;console.warn('Transition visuelle interrompue',error);ctx.setTransform(dpr,0,0,dpr,0,0);ctx.globalAlpha=1;return false;}
}
function drawSceneFade(w,h){ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.globalAlpha=clamp(sceneFade,0,.7);ctx.fillStyle='#030812';ctx.fillRect(0,0,w,h);ctx.restore();}
function fogRowsBetween(rows,first,last){
    if(last-first<2400)return Array.from({length:last-first+1},(_,index)=>first+index);
    return Object.keys(rows).map(Number).filter(row=>row>=first&&row<=last);
}
function drawSpaceMap(w,h){
    const current=mapCamera();drawCosmos(ctx,w,h,{x:current.x,y:current.y,zoom:current.zoom,time:mapClock+world.elapsed,calm:inSpaceMap?1:clamp((.2-current.zoom)/.16,0,.8)});
    const origin=spaceWorldToScreen({x:0,y:0},current,w,h);
    ctx.setTransform(dpr*current.zoom,0,0,dpr*current.zoom,dpr*origin.x,dpr*origin.y);
    const bounds={left:current.x-w/current.zoom/2,right:current.x+w/current.zoom/2,top:current.y-h/current.zoom/2,bottom:current.y+h/current.zoom/2};
    drawSpatialCoordinateMarks(current.zoom,bounds);drawRegionBackdrops(bounds,current.zoom);
    drawSpaceFogLayer(w,h,current);for(const region of ENVIRONMENT_REGIONS)if(chartedRegion(region)&&regionInBounds(region,bounds))drawEnvironmentCloud(ctx,region,regionTint(region),region.x,region.y,region.radius,mapClock,.42,1);drawKnownSpaceHazards(bounds,current.zoom);drawRegionOutlines(bounds,current.zoom);
    const vesselRank=entity=>['player-ship','wreck','structure'].includes(entity.type)?1:0,visible=querySpatialEntities(spatialIndex,bounds,{discoveredOnly:true}).sort((a,b)=>vesselRank(a)-vesselRank(b));
    for(const entity of visible){
        if(entity.id===hiddenHullId)continue;
        if(entity.type==='player-ship'||entity.type==='wreck'||(entity.type==='structure'&&entity.model!=='antenna'))drawSpaceShipEntity(entity,current.zoom);
        else if(entity.type==='structure')drawSpaceStructure(entity,current.zoom);
        else drawSpaceDebris(entity,current.zoom);
    if(current.zoom>.1&&(entity.state?.resources?.alpha||entity.state?.resources?.beta||entity.state?.resources?.researchCores||entity.state?.salvage?.alpha||entity.state?.salvage?.beta||entity.state?.salvage?.researchCores))drawSpatialResourceMarkers(entity,current.zoom);
        if(current.zoom>.05&&(entity.primary||vesselIsVisitable(entity))){
            const entrance=vesselEntrance(entity);if(entrance){ctx.save();ctx.strokeStyle=entity.id===exploration.currentVesselId?'#87eff2cc':'#f0d18e99';ctx.fillStyle=entity.id===exploration.currentVesselId?'#65dce51b':'#f0d18e12';ctx.lineWidth=2/current.zoom;ctx.beginPath();ctx.arc(entrance.x,entrance.y,23/current.zoom,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle='#e2eeee';ctx.font=`700 ${Math.max(8,9/current.zoom)}px sans-serif`;ctx.textAlign='center';ctx.fillText(t('SAS'),entrance.x,entrance.y-29/current.zoom);ctx.restore();}
        }
    }
    const actorScale=hullScale(),viewer=currentPlayerGlobalPosition(),sight=sightRadius();
    drawGroundEffects(ctx,true,current.zoom*dpr);
    for(const enemy of world.enemies){
        if(!enemy.inSpace||!enemy.active||enemy.hidden&&dist(enemy,exploration.position)>330)continue;const point=enemy;if(sight<Infinity&&dist(point,viewer)>sight)continue;if(point.x<bounds.left-80||point.x>bounds.right+80||point.y<bounds.top-80||point.y>bounds.bottom+80)continue;
        drawEnemySprite(enemy,actorScale,1);
    }
    for(const point of world.corpses){if(!point.inSpace||point.x<bounds.left-80||point.x>bounds.right+80||point.y<bounds.top-80||point.y>bounds.bottom+80)continue;drawCorpseSprite(point,actorScale);}
    drawSpatialShots();drawSpaceEffects(current.zoom);drawAirEffects(ctx,true);drawZoneEffects(bounds,current.zoom);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    const primary=spatialWorld.entities.find(entity=>entity.primary),playerLocation=currentPlayerGlobalPosition();
    if(primary&&primary.id!==hiddenHullId&&primary.width*current.zoom>46){const screen=spaceWorldToScreen(primary,current,w,h);ctx.save();ctx.translate(screen.x,screen.y);ctx.strokeStyle='#7ee8ee';ctx.fillStyle='#75dce51d';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(0,0,24,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.beginPath();ctx.moveTo(-6,0);ctx.lineTo(6,0);ctx.moveTo(0,-6);ctx.lineTo(0,6);ctx.stroke();ctx.restore();}
    const playerScreen=spaceWorldToScreen(playerLocation,current,w,h);
    if(isInExterior()&&!hiddenHullId){const moving=!!exploration.moveTarget||Math.hypot(exploration.velocity.x,exploration.velocity.y)>5,eva={...world.player,x:playerScreen.x,y:playerScreen.y,face:exploration.facing,step:world.elapsed*9,path:[],waypoints:[]};drawPlayer(eva,current.zoom*actorScale,true,moving);}
    if(markersOn(current.zoom))drawPlaceMarkers(w,h,current,playerScreen);else{markerHits=[];if(isInExterior()&&!inSpaceMap)drawHomeArrow(w,h);}
    if(!isInExterior()&&!isPiloting()&&!markersOn(current.zoom)){ctx.save();ctx.fillStyle='#fff0a9';ctx.strokeStyle='#07121ddd';ctx.lineWidth=3;ctx.beginPath();ctx.arc(playerScreen.x,playerScreen.y,4.5,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.restore();}
    ctx.fillStyle='#a8d3db99';ctx.font='700 9px sans-serif';ctx.textAlign='left';ctx.fillText(`${t(isPiloting()?'PILOTAGE':'JOUEUR')} · ${formatWorldCoordinate(playerLocation.x)}, ${formatWorldCoordinate(playerLocation.y)}`,16,h-17);
}
function drawKnownSpaceHazards(bounds,zoom){
    for(const hazard of spatialWorld.discovery.hazards){if(hazard.x+hazard.radius<bounds.left||hazard.x-hazard.radius>bounds.right||hazard.y+hazard.radius<bounds.top||hazard.y-hazard.radius>bounds.bottom)continue;ctx.save();ctx.fillStyle='#ff665b08';ctx.strokeStyle='#ff806c88';ctx.lineWidth=Math.max(.7,2/zoom);ctx.setLineDash([12/zoom,9/zoom]);ctx.beginPath();ctx.arc(hazard.x,hazard.y,hazard.radius,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.setLineDash([]);ctx.restore();}
}
function drawExteriorOverlay(w,h){
    const position=exploration.position,oxygen=Math.max(0,world.player.oxygen),speed=Math.round(Math.hypot(exploration.velocity.x,exploration.velocity.y));
    ctx.save();ctx.fillStyle='#06111dcc';roundRect(ctx,18,h-83,Math.min(405,w-36),64,12);ctx.fill();ctx.strokeStyle='#7edbe32b';ctx.lineWidth=1;roundRect(ctx,18,h-83,Math.min(405,w-36),64,12);ctx.stroke();
    ctx.fillStyle='#8ce8ed';ctx.font='800 9px sans-serif';ctx.textAlign='left';ctx.fillText(t('SORTIE EXTRAVÉHICULAIRE'),32,h-62);
    ctx.fillStyle='#d6e7e8';ctx.font='700 10px sans-serif';ctx.fillText(`${currentVesselEntity()?.name||'Espace'}  ·  ${formatWorldCoordinate(position.x)}, ${formatWorldCoordinate(position.y)}  ·  ${speed} u/s`,32,h-43);
    ctx.fillStyle=oxygen<maxOxygen(world.equipment)*.25?'#ff8d7c':'#9cb5bd';ctx.font='700 8px sans-serif';ctx.fillText(t('CLIC / ZQSD · DÉPLACEMENT   ·   SAS : RENTRÉE AUTO   ·   CAMÉRA LIBRE'),32,h-29);
    ctx.restore();
}
function drawSpaceFogLayer(w,h,current){
    const mask=spaceFogMask({left:current.x-w/current.zoom/2,right:current.x+w/current.zoom/2,top:current.y-h/current.zoom/2,bottom:current.y+h/current.zoom/2},current.zoom);if(!mask)return;
    ctx.save();ctx.imageSmoothingEnabled=true;ctx.drawImage(spaceFogCanvas,0,0,mask.columns,mask.rows,mask.left,mask.top,mask.columns*mask.unit,mask.rows*mask.unit);ctx.restore();
}
/** One pixel of the mask stands for one fog cell (or more from afar): stretching it rounds every border. */
function spaceFogMask(bounds,zoom){
    if(!spaceFogContext)return null;const tile=SPACE_FOG_TILE_SIZE,step=Math.max(2,Math.ceil(5/(tile*zoom))),unit=tile*step,firstColumn=Math.floor(bounds.left/unit)-1,lastColumn=Math.ceil(bounds.right/unit)+1,firstLine=Math.floor(bounds.top/unit)-1,lastLine=Math.ceil(bounds.bottom/unit)+1,columns=lastColumn-firstColumn,lines=lastLine-firstLine;
    if(spaceFogCanvas.width<columns||spaceFogCanvas.height<lines){spaceFogCanvas.width=Math.max(spaceFogCanvas.width,columns);spaceFogCanvas.height=Math.max(spaceFogCanvas.height,lines);}
    const fog=spaceFogContext,rows=spatialWorld.discovery.fogGrid?.rows||{},firstCell=firstColumn*step,lastCell=lastColumn*step;fog.setTransform(1,0,0,1,0,0);fog.globalAlpha=1;fog.globalCompositeOperation='copy';fog.fillStyle='rgba(2,8,16,.8)';fog.fillRect(0,0,columns,lines);fog.globalCompositeOperation='destination-out';
    for(const row of fogRowsBetween(rows,firstLine*step,lastLine*step)){const intervals=rows[String(row)];if(!intervals)continue;for(const [start,end] of intervals){if(end<firstCell||start>lastCell)continue;const from=Math.max(start,firstCell),to=Math.min(end+1,lastCell+1);fog.fillRect(from/step-firstColumn,row/step-firstLine,(to-from)/step,1/step);}}
    fog.globalCompositeOperation='source-over';return {left:firstColumn*unit,top:firstLine*unit,columns,rows:lines,unit};
}
/** World units covered by one unit of deck drawing: the true scale between a ship seen from inside and from outside. Everything drawn uses it. */
function hullScale(){const vessel=currentVesselEntity(),blueprint=SHIP_BLUEPRINTS[world.shipId];return vessel&&blueprint?vessel.width/(hullSpans(blueprint).x*TILE):1;}
/** Reach and speed of what lives outside: kept apart from the drawing so that the balance never moves with the shape of a hull. */
function exteriorActorScale(){
    const vessel=currentVesselEntity(),blueprint=SHIP_BLUEPRINTS[world.shipId];if(!vessel||!blueprint)return 1;
    const xs=blueprint.hullPolygon.map(point=>point[0]),ys=blueprint.hullPolygon.map(point=>point[1]),spanX=Math.max(1,Math.max(...xs)-Math.min(...xs)),spanY=Math.max(1,Math.max(...ys)-Math.min(...ys));
    const reference=shipModel(vessel.model).actorHeight,height=reference?reference*(vessel.size||1):vessel.height;
    return Math.sqrt((vessel.width/(spanX*TILE))*(height/(spanY*TILE)));
}
function drawSpatialResourceMarkers(entity,zoom){
    const resources=entity.type==='wreck'?(entity.state?.salvage||{}):(entity.state?.resources||{}),scale=clamp(Math.min(entity.width,entity.height)/44,.55,1.9),types=[];
    if(resources.alpha>0)types.push(['a',resources.alpha]);if(resources.beta>0)types.push(['b',resources.beta]);
    types.forEach(([type,amount],index)=>drawCorpseSprite({type,amount,x:entity.x+(index-(types.length-1)/2)*38*scale,y:entity.y-entity.height*.12,spin:index*.4},scale));
    if(resources.researchCores>0){const size=Math.max(4,Math.min(9,10/zoom)),beat=.7+.3*Math.sin((mapClock+world.elapsed)*3);ctx.save();ctx.translate(entity.x,entity.y-Math.min(18,entity.height*.22));const halo=ctx.createRadialGradient(0,0,0,0,0,size*2.4);halo.addColorStop(0,'#b58cff99');halo.addColorStop(1,'#b58cff00');ctx.globalAlpha*=beat;ctx.fillStyle=halo;ctx.beginPath();ctx.arc(0,0,size*2.4,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;ctx.rotate(Math.PI/4);ctx.fillStyle='#e6d6ff';ctx.fillRect(-size/2,-size/2,size,size);ctx.strokeStyle='#6c4bb5';ctx.lineWidth=size*.16;ctx.strokeRect(-size/2,-size/2,size,size);ctx.restore();}
}
function drawSpatialShots(){const unit=hullScale();for(const shot of shots)if(shot.inSpace)drawBeam(ctx,shot,unit);}
const hullWear=new Map();
/** The armour of the deck decides how battered the hull looks from outside: 0 sound … 3 badly hit. */
function shipWear(entity){
    const known=hullWear.get(entity.id),now=performance.now();if(known&&now-known.at<900)return known.value;
    const walls=(entity.id===exploration.currentVesselId?world.walls:entity.state?.interiorWorld?.walls||[]).filter(wall=>wall.kind==='hull'),ratio=walls.length?walls.reduce((sum,wall)=>sum+Math.max(0,wall.hp)/(wall.max||100),0)/walls.length:1,value=ratio>.9?0:ratio>.72?1:ratio>.48?2:3;
    hullWear.set(entity.id,{at:now,value});return value;
}
function drawSpaceShipEntity(entity,zoom,opacity=1,label=true){
    const model=shipModel(entity.model),width=entity.width,height=entity.height,selected=entity.id===selectedSpaceEntityId,discovered=entity.identified,wreck=entity.type==='wreck'||entity.model==='station',time=mapClock+world.elapsed;
    ctx.save();ctx.translate(entity.x,entity.y);ctx.rotate(entity.rotation);ctx.globalAlpha=opacity*(discovered?1:.72);
    const pinSize=Math.max(5/zoom,10);
    if(Math.min(width,height)*zoom<13){ctx.fillStyle=entity.primary?'#8df0ed':model.color;ctx.shadowColor=ctx.fillStyle;ctx.shadowBlur=selected?10:4;ctx.beginPath();ctx.arc(0,0,pinSize*.5,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;ctx.restore();return;}
    if(entity.primary&&model.engineCount){
        const flight=entity.state?.flight,names=model.engineCount===1?['center']:['left','center','right'];
        drawEngineFire(ctx,{model,width,height,time,color:model.color,rows:engineRows(model).map((_,index)=>{const system=world.systems[`thruster-${names[index]||'center'}`],powered=flight?.engines==='operational'&&!!system?.repaired&&!!system.online;return {powered,thrust:powered&&isPiloting()?Math.max(0,engineThrust):0};})});
    }
    drawHull(ctx,{id:entity.model,model,width,height,pixels:width*zoom*dpr*1.1,seed:hashText(entity.id),wreck,wear:wreck?0:shipWear(entity),light:-2.3-(entity.heading??entity.rotation??0)});
    if(entity.primary&&engineThrust<-.05&&isPiloting()){ctx.save();ctx.globalCompositeOperation='lighter';for(const side of [-1,1]){const x=width*.3,y=side*height*.115,length=width*.13*(.8+.2*Math.sin(time*37+side)),jet=ctx.createLinearGradient(x,0,x+length,0);jet.addColorStop(0,'#e9fbffcc');jet.addColorStop(1,`${model.color}00`);ctx.fillStyle=jet;ctx.beginPath();ctx.moveTo(x,y-height*.018);ctx.lineTo(x+length,y);ctx.lineTo(x,y+height*.018);ctx.closePath();ctx.fill();}ctx.restore();}
    if(width*zoom>70)drawHullLamps(ctx,{id:entity.model,width,height,wreck,time,seed:hashText(entity.id)%17});
    ctx.globalAlpha=opacity;
    if(selected){const hx=width/2,hy=height/2;ctx.strokeStyle='#f4d596cc';ctx.lineWidth=2/zoom;ctx.beginPath();model.hull.forEach(([x,y],index)=>index?ctx.lineTo(x*hx*1.03,y*hy*1.05):ctx.moveTo(x*hx*1.03,y*hy*1.05));ctx.closePath();ctx.stroke();ctx.strokeStyle='#f2d19166';ctx.lineWidth=1.2/zoom;ctx.setLineDash([9/zoom,7/zoom]);ctx.beginPath();ctx.ellipse(0,0,hx*1.13,hy*1.28,0,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);}
    ctx.restore();
    if(label&&!markersOn(zoom)&&(zoom>.045||entity.primary)){const font=Math.max(11,Math.min(460,12/zoom));ctx.save();ctx.fillStyle=selected?'#fff1cf':entity.primary?'#c9f9f1':'#d0dde0';ctx.strokeStyle='#07111ddd';ctx.lineWidth=Math.max(2,3/zoom);ctx.lineJoin='round';ctx.textAlign='center';ctx.font=`700 ${font}px sans-serif`;ctx.strokeText(t(discovered?entity.name:'SIGNAL INCONNU'),entity.x,entity.y+height*.66+font);ctx.fillText(t(discovered?entity.name:'SIGNAL INCONNU'),entity.x,entity.y+height*.66+font);ctx.restore();}
}
function drawSpaceStructure(entity,zoom){
    const selected=entity.id===selectedSpaceEntityId;ctx.save();ctx.translate(entity.x,entity.y);ctx.rotate(entity.rotation);drawHull(ctx,{id:'antenna',model:shipModel('starter'),width:entity.width,height:entity.height,pixels:entity.width*zoom*dpr*1.1,seed:hashText(entity.id),wreck:true,light:-2.3-(entity.heading??entity.rotation??0)});
    if(selected){ctx.strokeStyle='#f2d191cc';ctx.lineWidth=1.5/zoom;ctx.setLineDash([9/zoom,7/zoom]);ctx.beginPath();ctx.ellipse(0,0,entity.width*.56,entity.height*.6,0,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);}ctx.restore();
    if(zoom>.06&&!markersOn(zoom)){ctx.save();ctx.fillStyle='#d7ccfa';ctx.strokeStyle='#07111ddd';ctx.lineWidth=3/zoom;ctx.lineJoin='round';ctx.textAlign='center';ctx.font=`700 ${Math.max(10,11/zoom)}px sans-serif`;const name=t(entity.identified?entity.name:'SIGNAL');ctx.strokeText(name,entity.x,entity.y+entity.height*.58+12/zoom);ctx.fillText(name,entity.x,entity.y+entity.height*.58+12/zoom);ctx.restore();}
}
function drawSpaceDebris(entity,zoom){
    if((entity.regionId||entity.type==='asteroid')&&hasRegionArt(entity)){drawRegionObject(entity,zoom);return;}
    const screenScale=Math.max(entity.width,entity.height)*zoom,resources=entity.state?.resources||{},resourceColor=resources.researchCores?'#c39aff':resources.fuel?'#ffc47b':resources.beta?'#ffb85a':resources.alpha?'#73e6dc':'';
    if(screenScale<1.25){ctx.save();ctx.fillStyle=resourceColor||'#b3cfda';ctx.globalAlpha*=.7;const size=Math.max(.5,1.2/zoom)*2;ctx.fillRect(entity.x-size/2,entity.y-size/2,size,size);ctx.restore();return;}
    ctx.save();ctx.translate(entity.x,entity.y);ctx.rotate(entity.rotation);
    // What can be recovered is announced by a discreet light behind the wreckage, never by its colour alone.
    if(resourceColor&&screenScale>5){const r=Math.max(entity.width,entity.height)*.95,beat=.75+.25*Math.sin((mapClock+world.elapsed)*2.1+entity.x),halo=ctx.createRadialGradient(0,0,0,0,0,r);halo.addColorStop(0,`${resourceColor}55`);halo.addColorStop(.55,`${resourceColor}22`);halo.addColorStop(1,`${resourceColor}00`);ctx.save();ctx.globalAlpha*=beat;ctx.fillStyle=halo;ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fill();ctx.restore();}
    if(hasRegionArt(entity))drawRegionSprite(ctx,entity,screenScale*dpr*1.3);
    if(entity.id===selectedSpaceEntityId){ctx.strokeStyle='#f1d18e';ctx.lineWidth=Math.max(1,1.5/zoom);ctx.setLineDash([5/zoom,4/zoom]);ctx.beginPath();ctx.ellipse(0,0,entity.width*.66,entity.height*.78,0,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);}ctx.restore();
}
// ---- V9-V11 rendering: same sprites from the cockpit window, the chart and the suit -----------------
function drawRegionTint(x,y,radius,kind,opacity=1,tint=kind.tint){
    const haze=ctx.createRadialGradient(x-radius*.12,y-radius*.1,radius*.04,x,y,radius*1.12);haze.addColorStop(0,`${tint}${kind.family==='asteroids'?'22':'1b'}`);haze.addColorStop(.6,`${tint}10`);haze.addColorStop(1,`${tint}00`);
    ctx.save();ctx.globalAlpha*=opacity;ctx.fillStyle=haze;ctx.beginPath();ctx.arc(x,y,radius*1.12,0,Math.PI*2);ctx.fill();ctx.restore();
}
function regionInBounds(region,bounds,pad=1.15){const r=region.radius*pad;return !(region.x+r<bounds.left||region.x-r>bounds.right||region.y+r<bounds.top||region.y-r>bounds.bottom);}
function drawRegionBackdrops(bounds,zoom){
    for(const region of REGIONS){
        if(!chartedRegion(region)||!regionInBounds(region,bounds))continue;const kind=regionKind(region),tint=regionTint(region);drawRegionTint(region.x,region.y,region.radius,kind,1,tint);drawEnvironmentCloud(ctx,region,tint,region.x,region.y,region.radius,mapClock,.36);drawGravityWells(ctx,region,tint,mapClock,zoom);
        if(zoom<.16)continue;
        // Fine rubble: pure background, regenerated from its cell and never stored.
        const cell=230,x0=Math.floor(Math.max(bounds.left,region.x-region.radius)/cell),x1=Math.ceil(Math.min(bounds.right,region.x+region.radius)/cell),y0=Math.floor(Math.max(bounds.top,region.y-region.radius)/cell),y1=Math.ceil(Math.min(bounds.bottom,region.y+region.radius)/cell);
        if((x1-x0)*(y1-y0)>900)continue;
        for(let cy=y0;cy<y1;cy++)for(let cx=x0;cx<x1;cx++){
            let seed=(Math.imul(cx,374761393)^Math.imul(cy,668265263)^region.count)>>>0;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
            for(let i=0;i<5;i++){const x=(cx+random())*cell,y=(cy+random())*cell,s=1.2+random()*random()*6,turn=random()*6.28;if(Math.hypot(x-region.x,y-region.y)>region.radius)continue;ctx.fillStyle=i===4?`${tint}99`:random()<.5?'#5b6d78':'#36444f';ctx.save();ctx.translate(x,y);ctx.rotate(turn+mapClock*.03*(i%2?1:-1));ctx.beginPath();ctx.moveTo(-s,-s*.3);ctx.lineTo(s*.2,-s*.8);ctx.lineTo(s,s*.1);ctx.lineTo(s*.1,s*.7);ctx.closePath();ctx.fill();ctx.restore();}
        }
    }
}
function drawRegionOutlines(bounds,zoom){
    for(const region of REGIONS){
        if(!knownRegion(region)||!regionInBounds(region,bounds,1.6))continue;
        const kind=regionKind(region),charted=chartedRegion(region),selected=selectedRegionId===region.id,color=charted?regionTint(region):'#9fb4c0',pixels=region.radius*zoom;
        ctx.save();ctx.strokeStyle=`${color}${selected?'ee':charted?'66':'88'}`;ctx.lineWidth=(selected?2.2:1.2)/zoom;ctx.setLineDash(charted?[18/zoom,10/zoom]:[4/zoom,8/zoom]);
        if(pixels>10){ctx.beginPath();ctx.arc(region.x,region.y,region.radius,0,Math.PI*2);ctx.stroke();}
        ctx.setLineDash([]);
        if(!charted&&pixels>10){const signal=ctx.createRadialGradient(region.x,region.y,0,region.x,region.y,region.radius);signal.addColorStop(0,'#9fb4c01f');signal.addColorStop(1,'#9fb4c000');ctx.fillStyle=signal;ctx.beginPath();ctx.arc(region.x,region.y,region.radius,0,Math.PI*2);ctx.fill();}
        ctx.restore();
    }
}
function drawRegionObject(entity,zoom){
    const pixels=Math.max(entity.width,entity.height)*zoom,full=entityHasContent(entity),kind=entity.state?.kind;
    if(pixels<1.7){const size=Math.max(1.1/zoom,entity.width*.6);ctx.fillStyle=entity.type==='asteroid'?(full?'#8fa3af':'#53626c'):full&&kind==='discovery'?'#fff0c4':full&&kind==='container'?'#e4c68d':full&&kind==='tank'?'#ffc47b':'#9fb9c4';ctx.globalAlpha=.75;ctx.fillRect(entity.x-size/2,entity.y-size/2,size,size);ctx.globalAlpha=1;return;}
    ctx.save();ctx.translate(entity.x,entity.y);
    if(entity.drift&&zoom>.12){ctx.strokeStyle='#ff9a6255';ctx.lineWidth=1.4/zoom;ctx.setLineDash([5/zoom,6/zoom]);ctx.beginPath();ctx.ellipse(0,0,entity.width*.62,entity.height*.66,0,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);}
    ctx.rotate(entity.rotation||0);entity.emptied=kind==='container'&&entity.state.opened&&!full;
    if(kind==='discovery'&&full){const beat=(mapClock*.6)%1,color=DISCOVERIES[entity.state.discovery].tint;ctx.strokeStyle=color;ctx.globalAlpha=1-beat;ctx.lineWidth=2/zoom;ctx.beginPath();ctx.arc(0,0,entity.width*(.6+beat*1.5),0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1;ctx.rotate(mapClock*.25);}
    drawRegionSprite(ctx,entity,pixels*dpr*1.3);
    if(entity.id===selectedSpaceEntityId){ctx.strokeStyle='#f1d18e';ctx.lineWidth=1.5/zoom;ctx.setLineDash([5/zoom,4/zoom]);ctx.beginPath();ctx.ellipse(0,0,entity.width*.62,entity.height*.66,0,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);}
    ctx.restore();
    if(zoom<.34||!full||!isInExterior()||inSpaceMap)return;
    const distance=entityGap(entity,exploration.position);if(distance>190)return;
    const tags=kind==='discovery'?[['✦','#fff0c4']]:kind==='container'?(entity.state.opened?[[`${lootTotal(entity.state.loot)}`,'#f0d18e']]:[[entity.state.locked?'🔒':'?',entity.state.locked?'#ff9a8c':'#f0d18e'],...(entity.state.contaminated?[['☣','#c8f06a']]:[])]):kind==='tank'?[[`⛽ ${entity.state.fuel}`,entity.state.volatile?'#ff9a62':'#ffc47b']]:entity.state.scanned||!entity.regionId?MATERIAL_IDS.filter(id=>entity.state.materials[id]).map(id=>[`${entity.state.materials[id]}`,MATERIALS[id].color,id]):[['?','#b9cdd6']];
    ctx.save();ctx.globalAlpha=clamp((190-distance)/70,0,1);const size=11/zoom,total=tags.length,y=entity.y-entity.height*.5-14/zoom;ctx.font=`700 ${size}px sans-serif`;ctx.textAlign='left';ctx.lineJoin='round';let x=entity.x-total*16/zoom;
    for(const [text,color,id] of tags){if(id){const image=materialImage(id);if(image)ctx.drawImage(image,x,y-size*.95,size*1.25,size*1.25);}const tx=x+(id?size*1.35:size*.5);ctx.strokeStyle='#07111dee';ctx.lineWidth=3/zoom;ctx.strokeText(text,tx,y);ctx.fillStyle=color;ctx.fillText(text,tx,y);x+=32/zoom;}
    ctx.restore();
}
const materialImages=new Map();
function materialImage(id){
    if(!materialImages.has(id)){const image=new Image();image.src=materialIconUrl(id);materialImages.set(id,image);}
    const image=materialImages.get(id);return image.complete&&image.naturalWidth?image:null;
}
function drawToxicCloud(cloud,x=cloud.x,y=cloud.y,radius=cloud.radius){drawCloud(ctx,cloud,x,y,radius,effectClock+world.elapsed);}
function drawSpaceEffects(zoom){
    const scale=hullScale(),p=exploration.position;
    for(const cloud of toxicClouds)if(cloud.inSpace)drawToxicCloud(cloud);
    for(const enemy of world.enemies)if(enemy.inSpace&&creatureSpec(enemy.type).ranged&&enemy.hitAt>.5&&!enemy.calm&&isInExterior()){const charge=clamp(enemy.hitAt/creatureSpec(enemy.type).interval,0,1);ctx.save();ctx.globalAlpha=charge*.75;ctx.strokeStyle='#7df0ff';ctx.lineWidth=(.6+charge*1.6)*scale;ctx.setLineDash([7*scale,6*scale]);ctx.beginPath();ctx.moveTo(enemy.x,enemy.y);ctx.lineTo(p.x,p.y);ctx.stroke();ctx.restore();}
    for(const fuse of fuses){
        const entity=spaceEntity(fuse.entityId);if(!entity)continue;const ratio=fuse.remaining/fuse.total,blink=.5+.5*Math.sin(effectClock*(10+(1-ratio)*26));
        ctx.save();ctx.strokeStyle='#ff8a4c';ctx.fillStyle=`rgba(255,110,60,${.05+blink*.08})`;ctx.lineWidth=2/zoom;ctx.beginPath();ctx.arc(entity.x,entity.y,fuse.radius,0,Math.PI*2);ctx.fill();ctx.setLineDash([9/zoom,6/zoom]);ctx.stroke();ctx.setLineDash([]);ctx.lineWidth=4/zoom;ctx.beginPath();ctx.arc(entity.x,entity.y,fuse.radius*.96,-Math.PI/2,-Math.PI/2+Math.PI*2*ratio);ctx.stroke();ctx.fillStyle='#ffd0b0';ctx.font=`800 ${15/zoom}px sans-serif`;ctx.textAlign='center';ctx.fillText(`⚠ ${Math.max(0,fuse.remaining).toFixed(1)}`,entity.x,entity.y-fuse.radius-8/zoom);ctx.restore();
    }
    for(const blast of blasts)drawBlast(ctx,blast);
    if(spaceActivity&&isInExterior()){
        const entity=spaceEntity(spaceActivity.entityId);
        if(entity){
            const color=spaceActivity.type==='siphon'?'#ffc47b':['open','study'].includes(spaceActivity.type)?'#f0d18e':MATERIALS[spaceActivity.material||'ore'].color,angle=Math.atan2(p.y-entity.y,p.x-entity.x),edge=Math.max(0,dist(p,entity)-entityGap(entity,p))*.82,hx=entity.x+Math.cos(angle)*edge+Math.sin(effectClock*31)*2,hy=entity.y+Math.sin(angle)*edge+Math.cos(effectClock*27)*2;
            ctx.save();ctx.strokeStyle=color;ctx.shadowColor=color;ctx.shadowBlur=12;ctx.lineWidth=(2+Math.sin(effectClock*40)*.7)*scale;ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(hx,hy);ctx.stroke();ctx.fillStyle='#fff6e0';
            for(let i=0;i<5;i++){const spin=effectClock*9+i*1.3,r=(4+(effectClock*60+i*11)%15)*scale;ctx.globalAlpha=1-r/(20*scale);ctx.beginPath();ctx.arc(hx+Math.cos(spin)*r,hy+Math.sin(spin)*r,1.4*scale,0,Math.PI*2);ctx.fill();}ctx.globalAlpha=1;ctx.shadowBlur=0;
            const progress=spaceActivity.type==='siphon'?1-entity.state.fuel/entity.state.fuelMax:spaceActivity.duration?clamp(spaceActivity.clock/spaceActivity.duration,0,1):0;ctx.lineWidth=3*scale;ctx.strokeStyle='#07111dcc';ctx.beginPath();ctx.arc(p.x,p.y,29*scale,0,Math.PI*2);ctx.stroke();ctx.strokeStyle=color;ctx.beginPath();ctx.arc(p.x,p.y,29*scale,-Math.PI/2,-Math.PI/2+Math.PI*2*progress);ctx.stroke();ctx.restore();
        }
    }
    if(world.player.contamination>=25&&isInExterior()){ctx.save();ctx.strokeStyle='#c8f06a';ctx.globalAlpha=.35+.3*Math.sin(effectClock*6);ctx.lineWidth=3*scale;ctx.beginPath();ctx.arc(p.x,p.y,25*scale,0,Math.PI*2);ctx.stroke();ctx.restore();}
    for(const floater of floaters){const age=1.1-floater.life;ctx.save();ctx.globalAlpha=clamp(floater.life/.5,0,1);ctx.font=`800 ${11/zoom}px sans-serif`;ctx.textAlign='center';ctx.lineJoin='round';ctx.strokeStyle='#07111dee';ctx.lineWidth=3/zoom;const y=floater.y-(age*34+floater.drift*13)/zoom;ctx.strokeText(floater.text,floater.x,y);ctx.fillStyle=floater.color;ctx.fillText(floater.text,floater.x,y);ctx.restore();}
}
/** Below this zoom names and symbols are drawn at a fixed screen size and never on top of each other. */
const markersOn=zoom=>(inSpaceMap||isInExterior()||isPiloting())&&zoom<.34;
function drawPlaceMarkers(w,h,current,player){
    const zoom=current.zoom,selected=selectedPlaceId(),tracked=spatialWorld.navTarget?.id,filter=inSpaceMap?PLACE_FILTERS[mapFilter]:PLACE_FILTERS.all,resources=inSpaceMap&&mapFilter==='resources',area=mapFreeArea(),items=[];
    for(const place of knownPlaces()){
        const focus=place.id===selected||place.id===tracked;if(place.minor&&!focus&&!(zoom>.14||resources&&zoom>.03))continue;
        if(place.entity){place.x=place.entity.x;place.y=place.entity.y;}const point=spaceWorldToScreen(place,current,w,h),reach=place.radius*zoom,big=reach>(place.kind==='entity'?23:30);
        if(point.x<-40||point.x>w+40||point.y<-40||point.y>h+40)continue;const match=focus||filter.test(place),size=big?2:place.minor?7:place.kind==='entity'?11:13;
        items.push({id:place.id,place,focus,match,big,size,above:big&&place.kind!=='entity',x:point.x,y:!big?point.y:place.kind==='entity'?point.y+place.entity.height*zoom*.5+6:point.y-reach-1,cx:point.x,cy:point.y,order:focus?-2:(match?0:20)+place.rank+(place.kind==='region'?place.danger*-.1:0)});
    }
    items.sort((a,b)=>a.order-b.order);ctx.save();ctx.textAlign='center';ctx.textBaseline='alphabetic';ctx.lineJoin='round';
    for(const item of items){
        const {place}=item;item.text=place.minor&&!item.focus?'':placeName(place);if(!item.match&&!item.focus||place.type==='signal'&&!item.focus&&zoom<.02)item.text='';
        item.detail=item.text&&(item.focus||zoom>.03&&place.kind==='region'&&place.known)?`${place.kind==='region'&&place.known?placeTypeLabel(place):t(PLACE_STATUS[place.status])}${place.danger?` · ${tf('danger {n}',{n:place.danger})}`:''}`:'';item.lines=item.detail?2:1;
        ctx.font='700 11.5px sans-serif';item.width=item.text?ctx.measureText(item.text).width:0;if(item.detail){ctx.font='600 9.5px sans-serif';item.width=Math.max(item.width,ctx.measureText(item.detail).width);}
    }
    const you={id:'',x:player.x,y:player.y,size:10,width:0,lines:1};placeLabels([you,...items],inSpaceMap?area.right:w,inSpaceMap?area.bottom:h);
    for(const item of items){
        const {place}=item;ctx.globalAlpha=item.match?place.status==='depleted'&&!item.focus?.55:1:.3;
        if(!item.big){
            ctx.fillStyle='#07131fe8';ctx.strokeStyle=place.tint;ctx.lineWidth=item.focus?2.4:1.4;ctx.beginPath();if(place.type==='signal')ctx.setLineDash([3,3]);ctx.arc(item.cx,item.cy,item.size,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.setLineDash([]);
            ctx.fillStyle=place.tint;ctx.font=`700 ${place.minor?8:12}px sans-serif`;ctx.textBaseline='middle';ctx.fillText(place.locked?'🔒':place.icon,item.cx,item.cy+1);ctx.textBaseline='alphabetic';
            if(place.status==='explored'||place.status==='depleted'){if(!place.minor){ctx.fillStyle=place.status==='explored'?'#86e0a8':'#7d8f97';ctx.beginPath();ctx.arc(item.cx+item.size*.74,item.cy-item.size*.74,3.2,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#07131f';ctx.lineWidth=1.2;ctx.stroke();}}
        }
        if(item.id===selected){ctx.strokeStyle='#f1d18e';ctx.lineWidth=1.6;ctx.setLineDash([5,4]);ctx.lineDashOffset=-mapClock*9;ctx.beginPath();ctx.arc(item.cx,item.cy,item.big?Math.min(place.radius*zoom+9,Math.max(w,h)):item.size+6,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);ctx.lineDashOffset=0;}
        if(item.label){const {x,y}=item.label;ctx.strokeStyle='#06101aee';ctx.lineWidth=3.4;ctx.font='700 11.5px sans-serif';ctx.fillStyle=item.id===selected?'#ffeec4':place.tint;ctx.strokeText(item.text,x,y);ctx.fillText(item.text,x,y);if(item.detail){ctx.font='600 9.5px sans-serif';ctx.fillStyle=place.danger>=4?'#ff9f8c':'#a9c0c8';ctx.strokeText(item.detail,x,y+12);ctx.fillText(item.detail,x,y+12);}}
    }
    ctx.globalAlpha=1;markerHits=items.map(item=>({id:item.id,x:item.cx,y:item.cy,size:item.size,label:item.label,width:item.width}));
    // The traveller always stays visible, whatever the zoom.
    if(!(isInExterior()&&zoom*hullScale()>.3)&&!(isPiloting()&&pilotShipEntity().width*zoom>46)){const beat=(mapClock*.7)%1;ctx.strokeStyle='#fff0a9';ctx.globalAlpha=1-beat;ctx.lineWidth=1.6;ctx.beginPath();ctx.arc(player.x,player.y,6+beat*13,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1;ctx.fillStyle='#fff0a9';ctx.strokeStyle='#07121d';ctx.lineWidth=2.4;ctx.beginPath();ctx.arc(player.x,player.y,5,0,Math.PI*2);ctx.fill();ctx.stroke();}
    ctx.restore();
}
/** Outside the hull, a discreet arrow always points back to the ship that was left. */
function drawHomeArrow(w,h){
    const vessel=currentVesselEntity(),entrance=vessel&&vesselEntrance(vessel);if(!entrance||spatialWorld.navTarget?.id===vessel.id)return;const distance=dist(exploration.position,entrance);if(distance<260)return;
    const p=exploration.position,course=spatialWorld.navTarget,close=course&&Math.abs(Math.atan2(Math.sin(Math.atan2(course.y-p.y,course.x-p.x)-Math.atan2(entrance.y-p.y,entrance.x-p.x)),Math.cos(Math.atan2(course.y-p.y,course.x-p.x)-Math.atan2(entrance.y-p.y,entrance.x-p.x))))<.3;
    drawEdgeArrow(w,h,entrance,'#7ee8ee',`⌂ ${formatWorldCoordinate(distance)} u`,true,close?46:0);
}
function drawEdgeArrow(w,h,target,color,label,edgeOnly=false,inset=0){
    const screen=spaceWorldToScreen(target,mapCamera(),w,h),inside=screen.x>70&&screen.x<w-70&&screen.y>110&&screen.y<h-150,angle=Math.atan2(screen.y-h/2,screen.x-w/2);if(edgeOnly&&inside)return;
    const reach=Math.min((w/2-64)/Math.max(.001,Math.abs(Math.cos(angle))),(h/2-(angle<0?158:150))/Math.max(.001,Math.abs(Math.sin(angle))))-inset,x=inside?screen.x:w/2+Math.cos(angle)*reach,y=inside?screen.y:h/2+Math.sin(angle)*reach;
    ctx.save();ctx.translate(x,y);ctx.fillStyle=color;ctx.strokeStyle='#07111dcc';ctx.lineWidth=3;ctx.save();ctx.rotate(inside?Math.PI/2:angle);ctx.beginPath();ctx.moveTo(13,0);ctx.lineTo(-8,-9);ctx.lineTo(-3,0);ctx.lineTo(-8,9);ctx.closePath();ctx.stroke();ctx.fill();ctx.restore();ctx.font='700 11px sans-serif';ctx.textAlign=x>w-150?'right':x<150?'left':'center';ctx.strokeText(label,0,24);ctx.fillText(label,0,24);ctx.restore();
}
function drawZoneEffects(bounds,zoom){
    for(const region of ENVIRONMENT_REGIONS)if(chartedRegion(region)&&regionInBounds(region,bounds))drawEnvironmentParticles(ctx,region,regionTint(region),bounds,zoom,mapClock);
    for(const strike of strikes)drawStrike(ctx,strike,zoom,mapClock);
    if(disruptClock>0&&(isInExterior()||isPiloting())){const p=currentPlayerGlobalPosition(),r=isPiloting()?pilotShipEntity().width*.45:24*hullScale();ctx.save();ctx.strokeStyle='#b9d4ff';ctx.lineWidth=2/zoom;ctx.globalAlpha=.5+.5*Math.sin(mapClock*38);for(let i=0;i<4;i++){const a=mapClock*7+i*1.57;ctx.beginPath();ctx.moveTo(p.x+Math.cos(a)*r*.6,p.y+Math.sin(a)*r*.6);ctx.lineTo(p.x+Math.cos(a+.3)*r,p.y+Math.sin(a+.3)*r);ctx.lineTo(p.x+Math.cos(a+.1)*r*1.3,p.y+Math.sin(a+.1)*r*1.3);ctx.stroke();}ctx.restore();}
}
function drawZoneVeil(w,h){
    const sight=sightRadius(),region=regionById(surroundings.regionId),point=spaceWorldToScreen(currentPlayerGlobalPosition(),mapCamera(),w,h);
    if(sight<Infinity)drawSightVeil(ctx,w,h,point.x,point.y,sight*mapCamera().zoom,region?regionTint(region):'#8fb8ff',clamp((1-(isPiloting()?surroundings.sight:suitNow().sight))*2.1,0,1));
    if(isInExterior())drawSuitAlert(ctx,w,h,{contamination:world.player.contamination||0,disrupted:disruptClock,abrasion:surroundings.abrasion?surroundings.intensity:0},mapClock);
    else if(disruptClock>0)drawSuitAlert(ctx,w,h,{disrupted:disruptClock},mapClock);
}
/** Leaking samples aboard a wreck: a haze that disappears for good once the life support runs. */
function drawContaminatedRooms(){
    const ids=CONTAMINATED_ROOMS[world.shipId];if(!ids||world.purged)return;
    for(const id of ids){const room=world.rooms[id];if(!room)continue;ctx.save();for(let y=room.y;y<room.y+room.h;y+=2)for(let x=room.x;x<room.x+room.w;x+=2){if(!roomCellContains(x,y,room))continue;const cx=(x+1+Math.sin(world.elapsed*.5+x)*.5)*TILE,cy=(y+1+Math.cos(world.elapsed*.4+y)*.5)*TILE,puff=ctx.createRadialGradient(cx,cy,0,cx,cy,TILE*2.1);puff.addColorStop(0,`rgba(190,232,84,${.13+.05*Math.sin(world.elapsed+x*1.3+y)})`);puff.addColorStop(1,'rgba(190,232,84,0)');ctx.fillStyle=puff;ctx.beginPath();ctx.arc(cx,cy,TILE*2.1,0,Math.PI*2);ctx.fill();}ctx.restore();}
}
function drawNavigationArrow(w,h){
    const target=spatialWorld.navTarget;if(!target||!(isInExterior()||isPiloting()))return;
    const from=currentPlayerGlobalPosition(),distance=dist(from,target),region=target.kind==='region'?regionById(target.id):null;
    if(region&&distance<region.radius*.85||distance<120){spatialWorld.navTarget=null;toast(t('Destination atteinte.'));return;}
    drawEdgeArrow(w,h,target,'#f0d18e',`${formatWorldCoordinate(distance)} u`);
}

function drawSpatialCoordinateMarks(zoom,bounds){
    const spacing=10_000;if(zoom<.075)return;
    const left=Math.floor(bounds.left/spacing),right=Math.ceil(bounds.right/spacing),top=Math.floor(bounds.top/spacing),bottom=Math.ceil(bounds.bottom/spacing);
    ctx.strokeStyle='#99bfd30b';ctx.lineWidth=1/zoom;ctx.beginPath();for(let x=left;x<=right;x++)ctx.moveTo(x*spacing,bounds.top),ctx.lineTo(x*spacing,bounds.bottom);for(let y=top;y<=bottom;y++)ctx.moveTo(bounds.left,y*spacing),ctx.lineTo(bounds.right,y*spacing);ctx.stroke();
}
function drawSpace(w,h) {
    const frame=currentInteriorSpatialFrame();ctx.setTransform(dpr,0,0,dpr,0,0);if(!frame){ctx.fillStyle='#030912';ctx.fillRect(0,0,w,h);return;}
    const center=interiorLocalToGlobal({x:camera.x,y:camera.y},frame);
    drawCosmos(ctx,w,h,{x:center.x,y:center.y,zoom:Math.max(.001,camera.zoom*Math.sqrt(frame.localPerGlobalX*frame.localPerGlobalY)),time:world.elapsed,rotation:frame.vessel.rotation||0});
}

function currentInteriorSpatialFrame(){
    const vessel=currentVesselEntity(),blueprint=SHIP_BLUEPRINTS[world.shipId];
    if(!vessel||!blueprint)return null;
    const xs=blueprint.hullPolygon.map(point=>point[0]),ys=blueprint.hullPolygon.map(point=>point[1]);
    const spanX=Math.max(1,Math.max(...xs)-Math.min(...xs)),spanY=Math.max(1,Math.max(...ys)-Math.min(...ys));
    const localPerGlobalX=spanX*TILE/Math.max(1,vessel.width),localPerGlobalY=spanY*TILE/Math.max(1,vessel.height);
    return {vessel,blueprint,spanX,spanY,localPerGlobalX,localPerGlobalY};
}
function interiorLocalToGlobal(point,frame=currentInteriorSpatialFrame()){
    if(!frame)return {x:0,y:0};
    return localInteriorToGlobal(frame.vessel,{x:point.x/TILE-deckX(),y:point.y/TILE-deckY()},frame.blueprint);
}
function globalBoundsForInteriorCamera(frame){
    const halfW=viewW/camera.zoom/2,halfH=viewH/camera.zoom/2;
    const corners=[interiorLocalToGlobal({x:camera.x-halfW,y:camera.y-halfH},frame),interiorLocalToGlobal({x:camera.x+halfW,y:camera.y-halfH},frame),interiorLocalToGlobal({x:camera.x-halfW,y:camera.y+halfH},frame),interiorLocalToGlobal({x:camera.x+halfW,y:camera.y+halfH},frame)];
    return {left:Math.min(...corners.map(point=>point.x)),right:Math.max(...corners.map(point=>point.x)),top:Math.min(...corners.map(point=>point.y)),bottom:Math.max(...corners.map(point=>point.y))};
}
function spatialEntityInInterior(entity,frame){
    const local=globalToInteriorOffset(frame.vessel,{x:entity.x,y:entity.y},frame.blueprint);
    return {...entity,x:(deckX()+local.x)*TILE,y:(deckY()+local.y)*TILE,width:entity.width*frame.localPerGlobalX,height:entity.height*frame.localPerGlobalY,rotation:entity.rotation-(frame.vessel.rotation||0),heading:entity.rotation};
}
function drawNearbySpatialWorld(){
    const frame=currentInteriorSpatialFrame();if(!frame||!spatialIndex)return;
    for(const region of REGIONS)if(chartedRegion(region)&&dist(region,frame.vessel)<region.radius+3200){const local=globalToInteriorOffset(frame.vessel,region,frame.blueprint),x=(deckX()+local.x)*TILE,y=(deckY()+local.y)*TILE,unit=Math.sqrt(frame.localPerGlobalX*frame.localPerGlobalY),tint=regionTint(region);drawRegionTint(x,y,region.radius*unit,regionKind(region),1,tint);ctx.save();ctx.translate(x,y);ctx.rotate(-(frame.vessel.rotation||0));drawEnvironmentCloud(ctx,region,tint,0,0,region.radius*unit,mapClock+world.elapsed,.6);drawGravityWells(ctx,region,tint,world.elapsed,camera.zoom,0,0,unit);ctx.restore();}
    const bounds=globalBoundsForInteriorCamera(frame),nearby=querySpatialEntities(spatialIndex,bounds,{discoveredOnly:false});
    for(const entity of nearby){
        if(entity.id===frame.vessel.id)continue;
        if(!entity.discovered&&!['player-ship','wreck','structure','station'].includes(entity.type))continue;
        const local=globalToInteriorOffset(frame.vessel,{x:entity.x,y:entity.y},frame.blueprint);
        if(pointInPolygon(local.x+deckX(),local.y+deckY(),frame.blueprint.hullPolygon))continue;
        const display=spatialEntityInInterior(entity,frame),opacity=entity.discovered?1:.18;
        if(display.type==='player-ship'||display.type==='wreck'||(display.type==='structure'&&display.model!=='antenna'))drawSpaceShipEntity({...display,height:display.width*entity.height/entity.width},camera.zoom,opacity);
        else{ctx.save();ctx.globalAlpha=opacity;if(display.type==='structure')drawSpaceStructure(display,camera.zoom);else drawSpaceDebris(display,camera.zoom);ctx.restore();}
    }
    // The same sprites stay visible through the airlock: position, size and colours do not change.
    const unit=1,toInterior=point=>{const local=globalToInteriorOffset(frame.vessel,point,frame.blueprint);return {x:(deckX()+local.x)*TILE,y:(deckY()+local.y)*TILE};};
    for(const corpse of world.corpses)if(corpse.inSpace&&dist(corpse,frame.vessel)<3000)drawCorpseSprite({...corpse,...toInterior(corpse)},unit);
    for(const enemy of world.enemies)if(enemy.inSpace&&enemy.active&&!enemy.hidden&&dist(enemy,frame.vessel)<3000)drawEnemySprite({...enemy,...toInterior(enemy),face:enemy.face-(frame.vessel.rotation||0)},unit,1);
}
function drawInteriorSpaceFog(){
    const frame=currentInteriorSpatialFrame();if(!frame)return;
    const mask=spaceFogMask(globalBoundsForInteriorCamera(frame),camera.zoom*Math.sqrt(frame.localPerGlobalX*frame.localPerGlobalY));if(!mask)return;
    const at=(x,y)=>{const local=globalToInteriorOffset(frame.vessel,{x,y},frame.blueprint);return {x:(deckX()+local.x)*TILE,y:(deckY()+local.y)*TILE};},o=at(mask.left,mask.top),right=at(mask.left+mask.unit,mask.top),down=at(mask.left,mask.top+mask.unit);
    ctx.save();ctx.imageSmoothingEnabled=true;ctx.transform(right.x-o.x,right.y-o.y,down.x-o.x,down.y-o.y,o.x,o.y);ctx.drawImage(spaceFogCanvas,0,0,mask.columns,mask.rows,0,0,mask.columns,mask.rows);ctx.restore();
}
/** 0 = the deck, 1 = the hull seen from outside: far zoom, or a camera that left the ship. */
function hullOverview(){
    const polygon=world.hullPolygon;if(polygon?.length&&!pointInPolygon(camera.x/TILE,camera.y/TILE,polygon))return 1;
    return clamp((.36-camera.zoom)/.1,0,1);
}
/** The very hull of flight and EVA, laid on the deck it belongs to. */
function drawVesselHull(opacity){
    const frame=currentInteriorSpatialFrame();if(!frame)return;const {vessel}=frame,unit=frame.localPerGlobalX;
    ctx.save();ctx.translate(deckX()*TILE,deckY()*TILE);ctx.scale(unit,unit);drawSpaceShipEntity({...vessel,heading:vessel.rotation,x:0,y:0,rotation:0},camera.zoom*unit,opacity,false);ctx.restore();
}
let deckLayer=null;
/** Paints the deck straight on screen, or through one layer while it dissolves into the hull. */
function paintThrough(opacity,under,deck){
    under();if(opacity>=1){deck();return;}if(opacity<=0)return;
    const screen=ctx,view=ctx.getTransform();deckLayer||=document.createElement('canvas');if(deckLayer.width!==canvas.width||deckLayer.height!==canvas.height){deckLayer.width=canvas.width;deckLayer.height=canvas.height;}
    ctx=deckLayer.getContext('2d');try{ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,deckLayer.width,deckLayer.height);ctx.setTransform(view);deck();}finally{ctx=screen;}
    ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=opacity;ctx.drawImage(deckLayer,0,0);ctx.restore();
}
function drawInteriorPlayerMarker(){
    const alpha=clamp((.3-camera.zoom)/.2,0,1);if(!alpha)return;
    const player=world.player;ctx.save();ctx.globalAlpha=alpha;ctx.strokeStyle='#fff0a9';ctx.fillStyle='#fff0a9';ctx.lineWidth=1.2;ctx.beginPath();ctx.arc(player.x,player.y,6,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.beginPath();ctx.moveTo(player.x-9,player.y);ctx.lineTo(player.x+9,player.y);ctx.moveTo(player.x,player.y-9);ctx.lineTo(player.x,player.y+9);ctx.stroke();ctx.restore();
}
function traceTilePolygon(points) {
    if (!points?.length) return;
    ctx.beginPath(); ctx.moveTo(points[0][0] * TILE, points[0][1] * TILE);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0] * TILE, points[i][1] * TILE);
    ctx.closePath();
}
function drawRoomFixture(room) { drawFixture(ctx, room, { time: world.elapsed, systems: world.systems, airlock: world.airlock, powered: systemPowered(world.systems.reactor) }); }
/** Small plate: what the room is, and why it is not usable yet. */
function drawRoomLabel(room) {
    const x=room.anchor.x*TILE,high={ 'reactor-room':58, engineering:80, habitat:56 }[room.id]||48,y=room.anchor.y*TILE-high,infested=room.unlocked&&!room.secured&&room.id!=='habitat',name=t(room.name).toUpperCase(),state=!room.unlocked?t('VERROUILLÉE'):infested?t('INFESTÉE'):'';
    ctx.save();ctx.font='700 8px sans-serif';ctx.textAlign='center';const width=ctx.measureText(name).width+(state?ctx.measureText(state).width+12:0)+16,color=!room.unlocked?'#f0cf82':infested?'#ff9a80':'#a9dbe0';
    ctx.fillStyle='#07121bd0';roundRect(ctx,x-width/2,y-8,width,14,7);ctx.fill();ctx.strokeStyle=`${color}66`;ctx.lineWidth=1;ctx.stroke();ctx.textAlign='left';ctx.fillStyle='#e0eeee';ctx.fillText(name,x-width/2+8,y+2);if(state){ctx.fillStyle=color;ctx.fillText(state,x+width/2-8-ctx.measureText(state).width,y+2);}ctx.restore();
}
function drawShip() {
    const polygon = world.hullPolygon, b = world.shipBounds, blueprint = SHIP_BLUEPRINTS[world.shipId], time = world.elapsed, accent = blueprint.hullAccent, energy = systemPowered(world.systems.reactor), wreck = blueprint.spawnEnabled === false;
    drawHullRim(ctx, polygon, accent);
    ctx.save(); traceTilePolygon(polygon); ctx.clip();
    drawFloor(ctx, world, { wreck, powered: energy, time, contaminated: world.purged ? [] : CONTAMINATED_ROOMS[world.shipId] || [] });
    for (const room of Object.values(world.rooms)) drawRoomFixture(room);
    ctx.restore();
    // Engine bells sit outside the tail, one for each thruster the ship really has.
    for (let i = -1; i <= 1; i++) {
        const system = world.systems[`thruster-${i === -1 ? 'left' : i === 0 ? 'center' : 'right'}`]; if (!system) continue;
        const y = (20 + i * 2) * TILE, localY = y / TILE, intersections = [];
        for (let edge = 0; edge < polygon.length; edge++) {
            const a = polygon[edge], next = polygon[(edge + 1) % polygon.length];
            if (a[1] === next[1]) { if (localY === a[1]) intersections.push(a[0], next[0]); continue; }
            if (localY < Math.min(a[1], next[1]) || localY > Math.max(a[1], next[1])) continue;
            intersections.push(a[0] + (localY - a[1]) * (next[0] - a[0]) / (next[1] - a[1]));
        }
        ctx.save(); ctx.translate((intersections.length ? Math.min(...intersections) : b.left) * TILE - 20, y); drawBell(ctx, { live: system.online && systemPowered(system), time }); ctx.restore();
    }
    drawWalls(ctx, world, { accent, time, selected: selectedWall });
    for (const room of Object.values(world.rooms)) for (const gate of room.gates || []) {
        drawGate(ctx, world, gate.x, gate.y, room.unlocked ? 'open' : 'locked', { time });
        if (!room.unlocked) { ctx.save();ctx.font='800 8px sans-serif';ctx.textAlign='center';ctx.lineJoin='round';ctx.strokeStyle='#07121bee';ctx.lineWidth=3;ctx.fillStyle='#ffd99a';const cost=`${room.unlockCost.a}◇ ${room.unlockCost.b}◈`;ctx.strokeText(cost,(gate.x+.5)*TILE,(gate.y+.5)*TILE+17);ctx.fillText(cost,(gate.x+.5)*TILE,(gate.y+.5)*TILE+17);ctx.restore(); }
    }
    drawGate(ctx, world, world.airlock.x, world.airlock.y, world.airlock.innerDoorOpen ? 'airlock-open' : 'airlock-sealed', { time });
    ctx.save();ctx.font='800 7px sans-serif';ctx.textAlign='center';ctx.lineJoin='round';ctx.strokeStyle='#07121bee';ctx.lineWidth=2.6;ctx.fillStyle=world.airlock.innerDoorOpen?'#a6edf0':'#ffd99a';ctx.strokeText(t('SAS'),(world.airlock.x+.5)*TILE,(world.airlock.y+1)*TILE+8);ctx.fillText(t('SAS'),(world.airlock.x+.5)*TILE,(world.airlock.y+1)*TILE+8);ctx.restore();
    drawStorage(); drawSystems(); drawAutomation(); drawExternalShields();
    for (const room of Object.values(world.rooms)) drawRoomLabel(room);
}
function drawStorage() {
    const depot=depotPosition();ctx.save();ctx.translate(depot.x,depot.y);drawDepot(ctx,{time:world.elapsed,near:dist(world.player,depot)<58,label:t('DÉPÔT')});ctx.restore();
}
function drawSystems(){
    const names={reactor:'RÉACTEUR',cockpit:'PILOTAGE','life-support':'SUPPORT VITAL','shield-array':'BOUCLIER'};
    for(const system of Object.values(world.systems)){
        const repaired=system.repaired,powered=repaired&&system.online&&systemPowered(system),selected=selectedSystem===system.id;
        ctx.save();ctx.translate(system.x,system.y);drawMachine(ctx,system,{repaired,powered,accent:selected?'#f3d18b':repaired?'#73d7c4':'#e78368',time:world.elapsed,selected});
        const name=t(system.id.startsWith('thruster')?'PROPULSEUR':names[system.id]||'LOGISTIQUE');ctx.font='800 7px sans-serif';ctx.textAlign='center';ctx.lineJoin='round';ctx.strokeStyle='#07121bee';ctx.lineWidth=2.6;ctx.strokeText(name,0,28);ctx.fillStyle=powered?'#d6f7ee':repaired?'#ffe3ae':'#ffb9a6';ctx.fillText(name,0,28);
        if(selected){ctx.strokeStyle='#f3d18b';ctx.lineWidth=1.6;for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]]){ctx.beginPath();ctx.moveTo(x*28,y*21-y*8);ctx.lineTo(x*28,y*21);ctx.lineTo(x*28-x*8,y*21);ctx.stroke();}}ctx.restore();
    }
}
const robotTracks=new WeakMap();
function drawRobot(agent,type,color){
    const selected=selectedRobot?.kind===(type==='carrier'?'carrier':'collector')&&selectedRobot.id===agent.id,time=world.elapsed;let track=robotTracks.get(agent);if(!track)robotTracks.set(agent,track={x:agent.x,y:agent.y,angle:0,at:-9});
    const dx=agent.x-track.x,dy=agent.y-track.y;if(Math.hypot(dx,dy)>.15){const aim=Math.atan2(dy,dx),gap=Math.atan2(Math.sin(aim-track.angle),Math.cos(aim-track.angle));track.angle+=gap*.22;track.at=time;track.x=agent.x;track.y=agent.y;}
    const room=Math.max(1,agent.capacity||20)/(type==='carrier'?2:1);ctx.save();ctx.translate(agent.x,agent.y);drawRobotArt(ctx,{type,color,angle:track.angle,moving:time-track.at<.12,loadA:(agent.carryA||0)/room,loadB:(agent.carryB||0)/room,busy:['collecting','unloading','loading'].includes(agent.mode),time});
    if(selected){ctx.strokeStyle='#f3d18b';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(0,0,type==='carrier'?20:17,0,Math.PI*2);ctx.stroke();}ctx.restore();
}
function drawAutomation(){
    const a=world.automation;
    const terminal=world.systems['robot-terminal'],powered=!!(terminal?.repaired&&terminal.online&&systemPowered(terminal));
    const selectedCollector=selectedRobot?.kind==='collector'?a.collectors.find(robot=>robot.id===selectedRobot.id):null;
    const selectedCollectorStation=a.stations.find(station=>station.id===selectedCollector?.stationId);
    const drawRoute=(robot,target,color)=>{if(!target)return;ctx.save();ctx.globalAlpha=.45;ctx.strokeStyle=color;ctx.lineWidth=1.5;ctx.setLineDash([5,5]);ctx.beginPath();ctx.moveTo(robot.x,robot.y);ctx.lineTo(target.x,target.y);ctx.stroke();ctx.setLineDash([]);ctx.restore();};
    for(const station of a.stations){const stored=station.stockA+station.stockB,committed=a.collectors.filter(robot=>robot.stationId===station.id).reduce((sum,robot)=>sum+robot.carryA+robot.carryB,0),full=stored+committed>=station.capacity;
        ctx.save();ctx.translate(station.x,station.y);if(selectedStation===station.id||selectedCollectorStation?.id===station.id){ctx.fillStyle='#70d9e311';ctx.strokeStyle='#70d9e277';ctx.setLineDash([5,4]);ctx.beginPath();ctx.arc(0,0,station.range,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.setLineDash([]);}
        const accent=station.online&&powered?(full?'#e8bd75':'#71d8e4'):'#77838a';drawCollector(ctx,{accent,powered:!!(station.online&&powered),full,time:world.elapsed,fillA:station.stockA/Math.max(1,station.capacity)*2,fillB:station.stockB/Math.max(1,station.capacity)*2});ctx.restore();
        ctx.save();ctx.font='800 8px sans-serif';ctx.textAlign='center';ctx.lineJoin='round';ctx.strokeStyle='#07121bee';ctx.lineWidth=2.6;ctx.fillStyle='#d9e9e5';ctx.strokeText(`A ${station.stockA} · B ${station.stockB}`,station.x,station.y+30);ctx.fillText(`A ${station.stockA} · B ${station.stockB}`,station.x,station.y+30);ctx.restore();
    }
    for(const robot of a.collectors){const target=world.corpses.find(item=>!item.inSpace&&item.id===robot.targetId)||((robot.mode==='returning'||robot.mode==='waiting-storage'||robot.carryA+robot.carryB>0)?a.stations.find(item=>item.id===robot.stationId):null);const color=robot.enabled===false?'#7e8b8e':robot.mode==='blocked'?'#ed8b78':robot.mode==='waiting-storage'?'#e8bd75':robot.mode==='collecting'||robot.mode==='unloading'?'#8de0a6':powered?'#81dce8':'#7e8b8e';drawRoute(robot,target,color);drawRobot(robot,'vacuum',color);}
    for(const robot of a.transporters){const target=a.stations.find(item=>item.id===robot.targetStationId)||((robot.mode==='returning'||robot.mode==='unloading'||robot.carryA+robot.carryB>0)?world.storage:null);const color=robot.enabled===false?'#7e8b8e':robot.mode==='blocked'?'#ed8b78':robot.mode==='loading'||robot.mode==='unloading'?'#8de0a6':powered?'#a9b8ff':'#7e8b8e';drawRoute(robot,target,color);drawRobot(robot,'carrier',color);}
}
function drawExternalShields(){
    const active=!!(world.systems['shield-array']?.repaired&&world.systems['shield-array']?.online&&systemPowered(world.systems['shield-array']));
    for(const shield of world.externalShields){const ratio=clamp(shield.hp/shield.maxHp,0,1),color=selectedExternalShield===shield.id?'#f3d18b':'#84e9ef';drawShieldField(ctx,shield,{active,time:world.elapsed});ctx.save();ctx.translate(shield.x,shield.y);drawShieldPost(ctx,{color,ratio,active,time:world.elapsed});ctx.font='800 7px sans-serif';ctx.textAlign='center';ctx.lineJoin='round';ctx.strokeStyle='#07121bee';ctx.lineWidth=2.6;ctx.fillStyle='#d9f7f5';ctx.strokeText(`${Math.ceil(shield.hp)}%`,0,20);ctx.fillText(`${Math.ceil(shield.hp)}%`,0,20);ctx.restore();}
}
function drawTurrets() {
    for (const turret of world.turrets) {
        const spec = turretStats(turret.type);
        ctx.save(); ctx.translate(turret.x, turret.y);
        if (selectedTurret === turret.id) {
            ctx.strokeStyle = `${spec.color}66`; ctx.fillStyle = `${spec.color}0b`; ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.arc(0, 0, spec.range, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
        drawTurretArt(ctx,{type:turret.type,color:spec.color,angle:turret.angle,time:world.elapsed,fired:turret.firedAt===undefined?0:clamp(1-(world.elapsed-turret.firedAt)/.18,0,1),selected:selectedTurret===turret.id});
        if (selectedTurret === turret.id) { ctx.fillStyle = '#e5f2ef'; ctx.font = '700 9px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(spec.name.toUpperCase(), 0, -25); }
        ctx.restore();
    }
}
function drawShots() { for (const shot of shots) if (!shot.inSpace) drawBeam(ctx, shot); }
function drawTurretPlacement() {
    if (!placementType || !lastPointerWorld) return;
    const spec = TURRET_TYPES[placementType], x = Math.floor(lastPointerWorld.x / TILE), y = Math.floor(lastPointerWorld.y / TILE), origin={x,y};
    const originalProblem=installationPlacementProblem(placementType,origin),nearby=originalProblem&&placementType!=='external-shield'?nearbyFreeInstallationCell(placementType,origin):null;
    const target=nearby||origin,cell=centerOf(target.x,target.y),problem=nearby?'':originalProblem,valid=!problem,color=valid?(spec?.color||'#80e7f0'):'#ff8177';
    const range=spec?turretStats(placementType).range:placementType==='station'?(260+world.automation.upgrades.station*35):180;
    ctx.save();ctx.translate(cell.x,cell.y);ctx.strokeStyle=`${color}99`;ctx.fillStyle=`${color}0c`;ctx.lineWidth=1.5;
    ctx.beginPath();ctx.arc(0,0,range,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.globalAlpha=.78;
    if(spec)drawTurretArt(ctx,{type:placementType,color,angle:-Math.PI/2,time:world.elapsed});
    else if(placementType==='station')drawCollector(ctx,{accent:color,powered:true,full:false,time:world.elapsed});
    else drawShieldPost(ctx,{color,ratio:1,time:world.elapsed});
    const hint=nearby?'CASE LIBRE PROCHE':!problem?'EMPLACEMENT LIBRE':problem.includes('salle accessible')?'SALLE INACCESSIBLE':problem.includes('Éloignez-vous')?'ÉLOIGNE-TOI':problem.includes('mur ou un passage')?'MUR / PASSAGE':problem.includes('dépôt')?'DÉPÔT':problem.includes('porte')?'PORTE':problem.includes('module du vaisseau')?'MODULE OCCUPÉ':problem.includes('installation occupe')||problem.includes('autre installation')?'DÉJÀ OCCUPÉ':problem.includes('tourelles')?'TOURELLE PROCHE':problem.includes('stations')?'STATION PROCHE':problem.includes('combinaison')?'COMBINAISON REQUISE':problem.includes('Sors du vaisseau')?'SORS DU VAISSEAU':'EMPLACEMENT INVALIDE';
    ctx.globalAlpha=1;ctx.fillStyle=color;ctx.font='700 7px sans-serif';ctx.textAlign='center';ctx.shadowColor='#0a141b';ctx.shadowBlur=3;ctx.fillText(hint,0,31);ctx.shadowBlur=0;ctx.restore();
}

function roundRect(c,x,y,w,h,r){const rr=Math.min(r,w/2,h/2);c.beginPath();c.moveTo(x+rr,y);c.arcTo(x+w,y,x+w,y+h,rr);c.arcTo(x+w,y+h,x,y+h,rr);c.arcTo(x,y+h,x,y,rr);c.arcTo(x,y,x+w,y,rr);c.closePath();}

function drawCorpseSprite(c,unitScale=1,selected=false){
    ctx.save();ctx.translate(c.x,c.y);ctx.scale(unitScale,unitScale);drawLoot(ctx,c,{time:world.elapsed+mapClock,pixels:currentPixels()*unitScale,selected});ctx.restore();
}
function drawCorpses(corpses=world.corpses,unitScale=1){for(const corpse of corpses)if(!corpse.inSpace)drawCorpseSprite(corpse,unitScale,selectedCorpse===corpse.id);}
/** Device pixels covered by one unit of the current drawing space. */
function currentPixels(){const m=ctx.getTransform();return Math.hypot(m.a,m.b);}
function drawEnemySprite(e,unitScale=1,alpha=1){
    const spec=creatureSpec(e.type),time=world.elapsed,barY=spec.barY,age=e.bornStamp===undefined?1:clamp((time-e.bornStamp)/.5,0,1),grown=age<1?.35+.65*smoothBetween(0,1,age):1;
    const scale=e.type==='brute'?1.25:e.type==='stalker' ? .78 : .9;
    ctx.save();ctx.globalAlpha=alpha*Math.min(1,age*1.6);ctx.translate(e.x,e.y);
    ctx.save();ctx.rotate(e.face+Math.PI/2);ctx.scale(scale*unitScale*grown,scale*unitScale*grown);const pixels=currentPixels();if(!['skitter','brute','stalker'].includes(e.type))ctx.scale(1/.9,1/.9);drawCreature(ctx,e,{time,pixels,interval:spec.interval});ctx.restore();
    ctx.scale(scale*unitScale,scale*unitScale);const ring=Math.max(22,-barY*.8);
    if(e.tookDamage){const ratio=clamp(e.hp/e.max,0,1);ctx.fillStyle='#081118e0';roundRect(ctx,-17,barY-.5,34,5,2.5);ctx.fill();ctx.fillStyle=ratio>.5?'#ff8a6c':ratio>.25?'#ff6a52':'#ff4436';roundRect(ctx,-16,barY+.5,32*ratio,3,1.5);ctx.fill();ctx.fillStyle='#ffffff55';ctx.fillRect(-15,barY+.9,Math.max(0,32*ratio-2),.8);}
    if(selectedEnemy===e.id){ctx.strokeStyle='#ffb08a';ctx.lineWidth=1.6;const turn=time*.9;for(let i=0;i<4;i++){ctx.beginPath();ctx.arc(0,0,ring+4,turn+i*1.571,turn+i*1.571+.9);ctx.stroke();}}
    ctx.restore();
}
function drawEnemies(enemies=world.enemies,unitScale=1){
    for(const e of enemies){if(!e.active||e.inSpace)continue;const cellX=Math.floor(e.x/TILE),cellY=Math.floor(e.y/TILE),seen=world.seen[cellY*COLS+cellX];drawEnemySprite(e,unitScale,seen?1:.58);}
}
function drawPlayer(p=world.player,unitScale=1,scaleHud=false,moving=false) {
    const time=world.elapsed,source=world.player,walk=moving||p.path?.length>0||!isInExterior()&&held.size>0,outside=scaleHud&&isInExterior(),reload=weaponReload(),sinceShot=reload-(source.weaponCooldown||0);
    ctx.save();ctx.translate(p.x,p.y);ctx.scale(unitScale,unitScale);ctx.rotate(p.face+Math.PI/2);
    drawPilot(ctx,{step:p.step||time*9,moving:walk,suit:world.equipment.spaceSuit?Math.max(1,Math.min(3,world.equipment.suitLevel||1)):0,hurt:clamp(1-(time-(source.lastDamage??-9))/.22,0,1),fired:clamp(1-sinceShot/.12,0,1),jet:outside&&moving?1:0,time});ctx.restore();
    // Health ring remains readable when the sprite is small.
    ctx.save();ctx.translate(p.x,p.y);if(scaleHud)ctx.scale(unitScale,unitScale);const ratio=clamp(p.health/p.maxHealth,0,1);ctx.fillStyle='#061018e0';roundRect(ctx,-20,-34,40,5,2.5);ctx.fill();ctx.fillStyle=ratio<.3?'#ff7465':ratio<.6?'#ffc46a':'#71dfc2';roundRect(ctx,-19,-33,38*ratio,3,1.5);ctx.fill();
    if(p.shieldMax){ctx.strokeStyle='#6de3eeaa';ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,0,25,-Math.PI/2,-Math.PI/2+Math.PI*2*p.shield/p.shieldMax);ctx.stroke();const struck=clamp(1-(time-(source.lastDamage??-9))/.3,0,1);if(struck>0&&p.shield>0){ctx.globalAlpha=struck;ctx.strokeStyle='#d9fbff';ctx.lineWidth=4;ctx.beginPath();ctx.arc(0,0,25+4*(1-struck),0,Math.PI*2);ctx.stroke();}}ctx.restore();
    if(p.path?.length&&!p.waypoints?.length){const t=p.path[p.path.length-1];ctx.save();ctx.strokeStyle='#80e0ea99';ctx.lineWidth=1.4;ctx.setLineDash([4,4]);ctx.beginPath();ctx.arc(t.x,t.y,11+Math.sin(world.elapsed*3)*2,0,7);ctx.stroke();ctx.setLineDash([]);ctx.restore();}
}
function drawWaypointQueue() {
    const queue = world.player.waypoints;
    for (let i = 0; i < Math.min(queue.length, 12); i++) {
        const waypoint = queue[i], active = i === 0;
        ctx.save(); ctx.globalAlpha = active ? .9 : .65; ctx.strokeStyle = active ? '#80e0ea' : '#e6c98d'; ctx.fillStyle = '#07131c'; ctx.lineWidth = active ? 2 : 1.4;
        ctx.beginPath(); ctx.arc(waypoint.x, waypoint.y, active ? 11 + Math.sin(world.elapsed * 3) * 2 : 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = active ? '#dffbfa' : '#f5e5bf'; ctx.font = '700 9px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(i + 1), waypoint.x, waypoint.y);
        ctx.restore();
    }
}
function drawSelection(){
    if(selectedWall){const w=world.walls.find(v=>v.id===selectedWall);if(w&&w.hp<w.max){const x=w.x*TILE+TILE/2,y=w.y*TILE-8;ctx.save();ctx.fillStyle='#07131bdc';roundRect(ctx,x-28,y-5,56,5,3);ctx.fill();ctx.fillStyle='#ffc578';roundRect(ctx,x-27,y-4,54*w.hp/w.max,3,2);ctx.fill();ctx.restore();}}
}
let deckFog=null;
function drawFog(){
    const b=world.shipBounds,columns=b.right-b.left+5,rows=b.bottom-b.top+5,x0=b.left-2,y0=b.top-2;
    if(deckFog?.polygon!==world.hullPolygon){const inside=new Uint8Array(columns*rows);for(let y=0;y<rows;y++)for(let x=0;x<columns;x++)inside[y*columns+x]=pointInPolygon(x+x0+.5,y+y0+.5,world.hullPolygon)?1:0;const surface=document.createElement('canvas');surface.width=columns;surface.height=rows;deckFog={polygon:world.hullPolygon,inside,surface,context:surface.getContext('2d')};}
    const {inside,surface,context}=deckFog,image=context.createImageData(columns,rows),seen=(x,y)=>x>=0&&y>=0&&x<columns&&y<rows&&inside[y*columns+x]&&world.seen[(y+y0)*COLS+x+x0];
    for(let y=0;y<rows;y++)for(let x=0;x<columns;x++){let hidden=!seen(x,y);if(hidden&&!inside[y*columns+x])for(let k=0;k<9&&hidden;k++)if(seen(x+k%3-1,y+Math.floor(k/3)-1))hidden=false;if(hidden){const o=(y*columns+x)*4;image.data[o]=2;image.data[o+1]=8;image.data[o+2]=15;image.data[o+3]=226;}}
    context.putImageData(image,0,0);ctx.save();traceTilePolygon(world.hullPolygon);ctx.clip();ctx.imageSmoothingEnabled=true;ctx.drawImage(surface,x0*TILE,y0*TILE,columns*TILE,rows*TILE);ctx.restore();
}

function clickSpaceMap(pos) {
    const current=mapCamera(),screen=spaceWorldToScreen(pos,current,viewW,viewH),worldRange=30/current.zoom;
    // Markers first: what the finger touches is what the card shows.
    const marker=markerHits.map(hit=>({hit,distance:Math.hypot(hit.x-screen.x,hit.y-screen.y),onLabel:hit.label&&Math.abs(hit.label.x-screen.x)<hit.width/2+4&&Math.abs(hit.label.y-4-screen.y)<11})).filter(item=>item.distance<Math.max(20,item.hit.size+9)||item.onLabel).sort((a,b)=>a.distance-b.distance)[0]?.hit;
    if(marker&&selectPlace(marker.id,false))return;
    const nearby=querySpatialEntities(spatialIndex,{left:pos.x-worldRange,right:pos.x+worldRange,top:pos.y-worldRange,bottom:pos.y+worldRange},{discoveredOnly:true});
    const hits=nearby.map(entity=>{
        const center=spaceWorldToScreen(entity,current,viewW,viewH),halfW=Math.max(5,entity.width*current.zoom*.5),halfH=Math.max(5,entity.height*current.zoom*.5);
        const outsideX=Math.max(0,Math.abs(screen.x-center.x)-halfW),outsideY=Math.max(0,Math.abs(screen.y-center.y)-halfH),distance=Math.hypot(outsideX,outsideY);
        return {entity,distance,rank:entity.type==='debris'?1:0};
    }).filter(hit=>hit.distance<22).sort((a,b)=>a.distance-b.distance||a.rank-b.rank);
    const region=REGIONS.filter(item=>knownRegion(item)&&dist(item,pos)<Math.max(item.radius,16/current.zoom)).sort((a,b)=>dist(a,pos)-dist(b,pos))[0],hit=hits[0]?.entity;
    // Zoomed out, a region is easier to pick than one of its rocks.
    if(region&&(!hit||(hit.regionId===region.id&&current.zoom<.12))){selectPlace(region.id,false);return;}
    const hazard=!hit&&spatialWorld.discovery.hazards.find(item=>dist(item,pos)<item.radius);if(hazard&&selectPlace(hazard.id,false))return;
    if(!hit){clearPlaceSelection();renderSpaceMapPanel();return;}
    if(selectPlace(hit.id,false))return;
    selectedRegionId=selectedHazardId=null;selectedSpaceEntityId=hit.id;renderSpaceMapPanel();
}
function selectInteriorSpaceEntity(point){
    const frame=currentInteriorSpatialFrame();if(!frame||!spatialIndex)return false;
    const global=interiorLocalToGlobal(point,frame),nearby=querySpatialEntities(spatialIndex,{left:global.x-900,right:global.x+900,top:global.y-900,bottom:global.y+900},{discoveredOnly:false});
    const hit=nearby.map(entity=>({entity,score:Math.hypot((global.x-entity.x)/Math.max(38,entity.width*.52),(global.y-entity.y)/Math.max(38,entity.height*.52))})).filter(item=>item.score<=1).sort((a,b)=>a.score-b.score)[0]?.entity;
    if(!hit)return false;
    selectedSpaceEntityId=hit.id;toast(`${hit.identified?hit.name:'Signal non identifié'} · repéré dans l’espace autour du vaisseau.`);return true;
}
function clickWorld(pos) {
    if(inSpaceMap){clickSpaceMap(pos);return;}
    if(isPiloting()){
        const ship=pilotShipEntity();if(!ship||shipTurnActive('launch'))return;
        if(Math.hypot(pos.x-ship.x,pos.y-ship.y)>12)pilotHeadingTarget=Math.atan2(pos.y-ship.y,pos.x-ship.x);
        exploration.followCamera=true;renderHud();return;
    }
    if(isInExterior()){
        if(exploration.airlockSequence)return;
        const corpseRadius=clamp(12/Math.max(.025,mapCamera().zoom),18*hullScale(),54),corpseHit=world.corpses.filter(corpse=>corpse.inSpace).map(corpse=>({corpse,distance:dist(pos,corpse)})).filter(hit=>hit.distance<=corpseRadius).sort((a,b)=>a.distance-b.distance)[0]?.corpse;
        if(corpseHit){if(isVital(corpseHit)&&playerInventory.a+playerInventory.b>=carryCapacity())toast('Capacité Alpha/Bêta atteinte · déposez vos ressources à bord.');else if(collectCorpse(corpseHit.id,world.corpses,playerInventory)){saveWorld();renderHud();}return;}
        if(clickExteriorObject(pos))return;
        pendingInteractionId=null;stopSpaceActivity();selectedEnemy=null;
        exploration.moveTarget={x:clamp(pos.x,-50_000_000,50_000_000),y:clamp(pos.y,-50_000_000,50_000_000)};
        exploration.followCamera=true;renderHud();return;
    }
    if (placementType) { placeTurret(pos); return; }
    const {x,y}=pos;
    selectedWall=null;selectedCorpse=null;selectedEnemy=null;selectedTurret=null;selectedDoor=null;selectedSystem=null;selectedStation=null;selectedRobot=null;selectedExternalShield=null;selectedCache=null;
    const lockerHit=interiorCaches().find(cache=>world.seen[Math.floor(cache.y/TILE)*COLS+Math.floor(cache.x/TILE)]&&Math.hypot(cache.x-x,cache.y-y)<30);
    if(lockerHit){selectedCache=lockerHit.id;if(dist(world.player,lockerHit)<=76)useCache(lockerHit.id);else routePlayer(lockerHit,{kind:'cache',id:lockerHit.id});renderHud();return;}
    for (const room of Object.values(world.rooms)) for (const gate of room.gates || []) {
        if (Math.hypot(x-(gate.x+.5)*TILE,y-(gate.y+.5)*TILE)<26) {
            selectedDoor=room.id;
            if (room.unlocked) { const inside = { x:(gate.x+.5)*TILE, y:(gate.y+.5)*TILE }; routePlayer(inside,{kind:'door',id:room.id}); }
            else routePlayer({x:(gate.x+.5)*TILE,y:(gate.y+.5)*TILE},{kind:'door',id:room.id});
            renderHud();return;
        }
    }
    const airlock={x:(world.airlock.x+.5)*TILE,y:(world.airlock.y+.5)*TILE};
    if(Math.hypot(x-airlock.x,y-airlock.y)<28){
        selectedDoor='airlock';
        if(world.equipment.spaceSuit){if(dist(world.player,airlock)<74)startAirlockSequence('exit');else routeToAirlock();}
        else toast('Il faut une combinaison spatiale et passer par le sas pour sortir.');
        renderHud();return;
    }
    const system=Object.values(world.systems).find(s=>Math.hypot(s.x-x,s.y-y)<28);
    if(system){selectedSystem=system.id;routePlayer(system,{kind:'system',id:system.id});renderHud();return;}
    const station=world.automation.stations.find(s=>Math.hypot(s.x-x,s.y-y)<27);
    if(station){selectedStation=station.id;routePlayer(station,{kind:'station',id:station.id});renderHud();return;}
    const shield=world.externalShields.find(s=>Math.hypot(s.x-x,s.y-y)<25);
    if(shield){selectedExternalShield=shield.id;renderHud();return;}
    const collector=world.automation.collectors.find(r=>Math.hypot(r.x-x,r.y-y)<22);
    if(collector){selectedRobot={kind:'collector',id:collector.id};renderHud();return;}
    const carrier=world.automation.transporters.find(r=>Math.hypot(r.x-x,r.y-y)<22);
    if(carrier){selectedRobot={kind:'carrier',id:carrier.id};renderHud();return;}
    const wall=world.walls.find(w=>x>=w.x*TILE-5&&x<=(w.x+1)*TILE+5&&y>=w.y*TILE-5&&y<=(w.y+1)*TILE+5);
    if(wall?.kind==='hull'&&wall.hp<=0){
        selectedWall=wall.id;
        if(!world.equipment.spaceSuit){toast('Cette brèche mène au vide : équipez une combinaison spatiale pour la franchir.');renderHud();return;}
        const exits=[[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dy])=>({x:wall.x+dx,y:wall.y+dy})).filter(cell=>!pointInsideShip((cell.x+.5)*TILE,(cell.y+.5)*TILE)).sort((a,b)=>dist(world.player,centerOf(a.x,a.y))-dist(world.player,centerOf(b.x,b.y)));
        if(exits.length){routePlayer(centerOf(exits[0].x,exits[0].y),{kind:'breach',id:wall.id});toast('Brèche repérée · trajet vers la sortie.');}
        else toast('Brèche trop étroite ou bloquée pour être franchie.');
        renderHud();return;
    }
    if(wall){selectedWall=wall.id;routePlayer(wallApproach(wall,world.player),{kind:'wall',id:wall.id});renderHud();return;}
    const turret=world.turrets.find(t=>Math.hypot(t.x-x,t.y-y)<25);
    if(turret){selectedTurret=turret.id;renderHud();return;}
    const corpse=world.corpses.find(c=>!c.inSpace&&Math.hypot(c.x-x,c.y-y)<26);
    if(corpse){selectedCorpse=corpse.id;routePlayer(corpse,{kind:'corpse',id:corpse.id});renderHud();return;}
    const enemy=world.enemies.find(e=>!e.inSpace&&e.active&&Math.hypot(e.x-x,e.y-y)<31);
    if(enemy){selectedEnemy=enemy.id;renderHud();return;}
    const depot=depotPosition();if(Math.hypot(x-depot.x,y-depot.y)<54){routePlayer(depot,{kind:'storage'});selectedCorpse=null;renderHud();return;}
    if(!pointInsideShip(x,y)&&selectInteriorSpaceEntity({x,y})){renderHud();return;}
    if(!world.equipment.spaceSuit&&!pointInsideShip(x,y)){selectedDoor='airlock';warnSuitRequired();renderHud();return;}
    const tile=nearestOpenCell(x/TILE,y/TILE,4),target=centerOf(tile.x,tile.y);
    if(!isBlockedCell(Math.floor(x/TILE),Math.floor(y/TILE))) target.x=x,target.y=y;
    routePlayer(target,{kind:'move'});renderHud();
}

// Pointer gestures distinguish a tap from a camera drag and support pinch zoom.
let drag=null,pinch=null,ignorePointerUntil=0;
const OVERLAYS=['rulesOverlay','shopOverlay','infoOverlay','pauseOverlay','deathOverlay','launchOverlay','pilotOverlay'];
const touchControls=createTouchControls({root:$('gameRoot'),held,brake:on=>{pilotStabilize=on;},brakeLabel:t('FREIN'),mode:()=>paused||dead||inSpaceMap||exploration.airlockSequence||OVERLAYS.some(id=>!$(id).hidden)?'':isPiloting()?'flight':isInExterior()?'space':'deck'});
canvas.addEventListener('pointerdown',event=>{
    if(touchControls.down(event)){canvas.setPointerCapture(event.pointerId);return;}
    const resting=event.pointerType==='touch'&&touchControls.yield();if(resting)pointers.set(resting.id,{x:resting.x,y:resting.y,type:'touch'});
    const rect=canvas.getBoundingClientRect(),p={x:event.clientX-rect.left,y:event.clientY-rect.top,startX:event.clientX,startY:event.clientY,lastX:event.clientX,lastY:event.clientY,type:event.pointerType};
    pointers.set(event.pointerId,p);canvas.setPointerCapture(event.pointerId);
    if(pointers.size===2){const [a,b]=[...pointers.values()];pinch={distance:Math.hypot(a.x-b.x,a.y-b.y),zoom:inSpaceMap||isInExterior()||isPiloting()?mapCamera().targetZoom:camera.targetZoom};drag=null;}
    else drag={id:event.pointerId,startX:event.clientX,startY:event.clientY,lastX:event.clientX,lastY:event.clientY,moved:false};
});
canvas.addEventListener('pointermove',event=>{
    if(touchControls.move(event)){event.preventDefault();return;}
    const rect=canvas.getBoundingClientRect(),sx=event.clientX-rect.left,sy=event.clientY-rect.top;
    const spatialView=inSpaceMap||isInExterior()||isPiloting();lastPointerWorld=spatialView?mapScreenToWorld(sx,sy):screenToWorld(sx,sy);
    const p=pointers.get(event.pointerId);if(!p)return;
    p.x=sx;p.y=sy;
    if(pointers.size>=2){const [a,b]=[...pointers.values()].slice(0,2),d=Math.hypot(a.x-b.x,a.y-b.y);
        if(pinch){if(spatialView)setMapZoom(pinch.zoom*d/Math.max(1,pinch.distance),(a.x+b.x)/2,(a.y+b.y)/2);else setZoom(pinch.zoom*d/Math.max(1,pinch.distance));}event.preventDefault();return;}
    if(!drag||drag.id!==event.pointerId)return;
    const total=Math.hypot(event.clientX-drag.startX,event.clientY-drag.startY);
    if(total>7)drag.moved=true;
    if(drag.moved){const dx=event.clientX-drag.lastX,dy=event.clientY-drag.lastY;if(spatialView){mapMove=null;const current=mapCamera();current.x-=dx/current.zoom;current.y-=dy/current.zoom;if(isInExterior()||isPiloting())exploration.followCamera=false;clampMapCamera();}else{camera.followPlayer=false;document.body.classList.add('camera-free-view');camera.x-=dx/camera.zoom;camera.y-=dy/camera.zoom;clampCamera();}drag.lastX=event.clientX;drag.lastY=event.clientY;event.preventDefault();}
});
canvas.addEventListener('pointerup',event=>{
    const gesture=touchControls.up(event);
    if(gesture){if(gesture==='tap'){const rect=canvas.getBoundingClientRect(),sx=event.clientX-rect.left,sy=event.clientY-rect.top;clickWorld(inSpaceMap||isInExterior()||isPiloting()?mapScreenToWorld(sx,sy):screenToWorld(sx,sy));}return;}
    const p=pointers.get(event.pointerId);if(!p)return;
    if(pointers.size===1&&drag&&!drag.moved&&Date.now()>ignorePointerUntil){const rect=canvas.getBoundingClientRect(),sx=event.clientX-rect.left,sy=event.clientY-rect.top;clickWorld(inSpaceMap||isInExterior()||isPiloting()?mapScreenToWorld(sx,sy):screenToWorld(sx,sy));}
    pointers.delete(event.pointerId);if(pointers.size<2)pinch=null;if(!pointers.size)drag=null;
    if(p.type==='touch')ignorePointerUntil=Date.now()+80;
});
canvas.addEventListener('pointercancel',event=>{if(touchControls.up(event,true))return;pointers.delete(event.pointerId);if(!pointers.size){drag=null;pinch=null;}});
canvas.addEventListener('wheel',event=>{event.preventDefault();const rect=canvas.getBoundingClientRect(),sx=event.clientX-rect.left,sy=event.clientY-rect.top;if(inSpaceMap||isInExterior()||isPiloting()){const current=mapCamera();setMapZoom(current.targetZoom*Math.exp(-event.deltaY*.001),sx,sy);}else setZoom(camera.targetZoom*Math.exp(-event.deltaY*.001));},{passive:false});
canvas.addEventListener('contextmenu',e=>e.preventDefault());

window.addEventListener('keydown',event=>{
    if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(event.key))event.preventDefault();
    if(isPiloting()){
        if(inSpaceMap&&(event.key==='PageDown'||event.key==='PageUp')){event.preventDefault();cyclePlace(event.key==='PageDown'?1:-1);return;}
        if(event.key==='Escape'){if(inSpaceMap)setSpaceMapMode(false);else{paused=!paused;$('pauseOverlay').hidden=!paused;}return;}
        if(event.key==='f'||event.key==='F'){centerCameraOnPlayer();return;}
        if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','w','W','a','A','s','S','d','D','z','Z','q','Q','x','X',' '].includes(event.key)){held.add(event.key);return;}
        return;
    }
    if(inSpaceMap){
        if(event.key==='Escape'){setSpaceMapMode(false);return;}
        if(event.key==='f'||event.key==='F'){centerSpaceMapOnPrimary();return;}
        if(event.key==='PageDown'||event.key==='PageUp'){event.preventDefault();cyclePlace(event.key==='PageDown'?1:-1);return;}
        if(event.key==='+'||event.key==='='){setMapZoom(mapCamera().targetZoom*1.2);return;}
        if(event.key==='-'||event.key==='_'){setMapZoom(mapCamera().targetZoom/1.2);return;}
        if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','w','W','a','A','s','S','d','D','z','Z','q','Q'].includes(event.key)){held.add(event.key);return;}
        return;
    }
    if(event.key==='Enter'&&!dead&&!paused&&['rulesOverlay','shopOverlay','infoOverlay','pauseOverlay','deathOverlay','launchOverlay'].every(id=>$(id).hidden)){
        event.preventDefault();if(event.repeat)return;const action=$('interactButton');if(!action.hidden&&!action.disabled)action.click();return;
    }
        if(event.key==='Escape'){
        if(!$('pilotOverlay').hidden){$('pilotOverlay').hidden=true;paused=false;renderHud();return;}
        if(!$('shopOverlay').hidden){closeShop();return;}
        if(placementType){cancelTurretPlacement();return;}
        if(!$('infoOverlay').hidden){$('infoOverlay').hidden=true;paused=false;return;}
        if(!dead){paused=!paused;$('pauseOverlay').hidden=!paused;}return;
    }
    if(event.key==='b'||event.key==='B'){if(isInExterior()){toast('La boutique est accessible depuis l’intérieur d’un vaisseau.');return;}if($('shopOverlay').hidden)openShop();else closeShop();return;}
    if(event.key==='f'||event.key==='F'){centerCameraOnPlayer();return;}
    const supply=!event.repeat&&Object.keys(SUPPLIES).find(id=>SUPPLIES[id].key===event.key.toUpperCase());if(supply&&!event.ctrlKey&&!event.metaKey){useSupply(supply);return;}
    if(event.key==='e'||event.key==='E'){
        if(isInExterior()){
            const position=exploration.position,nearest=spatialWorld.entities.filter(entity=>entity.discovered&&(entity.primary||vesselIsVisitable(entity))).map(entity=>({entity,entrance:vesselEntrance(entity)})).filter(item=>item.entrance).map(item=>({...item,distance:dist(position,item.entrance)})).sort((a,b)=>a.distance-b.distance)[0];
            if(event.repeat)return;if(nearest&&nearest.distance<78)startAirlockSequence('enter',nearest.entity);else if(!interactWithNearestObject())toast('Approchez-vous de l’anneau SAS visible avant d’entrer.');return;
        }
        const locker=selectedCache&&interiorCache(selectedCache);if(locker&&dist(world.player,locker)<=76){useCache(locker.id);return;}
        if(selectedWall)repairWall();else if(selectedSystem)interactSystem(selectedSystem);else if(selectedDoor&&selectedDoor!=='airlock')unlockRoom(selectedDoor);else if(selectedDoor==='airlock'){if(world.equipment.spaceSuit){const gate={x:(world.airlock.x+.5)*TILE,y:(world.airlock.y+.5)*TILE};if(dist(world.player,gate)<74)startAirlockSequence('exit');else routeToAirlock();}else{shopTab='suit';openShop();}}else if(selectedStation){const s=world.automation.stations.find(v=>v.id===selectedStation);if(s&&dist(world.player,s)<76){s.online=!s.online;saveWorld();renderHud();}else if(s)toast('Approchez-vous de la station pour la contrôler.');}else if(dist(world.player,depotPosition())<110)deposit();else {const c=world.corpses.filter(corpse=>!corpse.inSpace).sort((a,b)=>dist(a,world.player)-dist(b,world.player))[0];if(c&&dist(c,world.player)<100)pickCorpse(c.id);}return;
    }
    held.add(event.key);
});
window.addEventListener('keyup',event=>held.delete(event.key));window.addEventListener('blur',()=>{held.clear();pilotStabilize=false;if(inSpaceMap){saveWorld();return;}if(!dead){paused=true;$('pauseOverlay').hidden=false;}});
window.addEventListener('pagehide',saveWorld);document.addEventListener('visibilitychange',()=>{if(document.hidden)saveWorld();});

$('supplyBar')?.addEventListener('click',event=>{const button=event.target.closest('[data-supply]');if(button)useSupply(button.dataset.supply);});
$('centerButton').addEventListener('click',centerCameraOnPlayer);$('spaceMapButton').addEventListener('click',()=>setSpaceMapMode(true));$('returnShipButton').addEventListener('click',()=>setSpaceMapMode(false));
$('spaceMapHome').addEventListener('click',()=>{selectPlace('ship-primary',false);centerSpaceMapOnPrimary();});
$('spaceMapMe')?.addEventListener('click',centerSpaceMapOnCharacter);$('spaceMapVessel')?.addEventListener('click',()=>{selectPlace(exploration.currentVesselId,false);centerSpaceMapOnVessel();});
$('spaceMapPrev')?.addEventListener('click',()=>cyclePlace(-1));$('spaceMapNext')?.addEventListener('click',()=>cyclePlace(1));$('spaceMapCenter')?.addEventListener('click',()=>{const place=knownPlaces().find(item=>item.id===selectedPlaceId());if(place)centerOnPlace(place);});
$('spaceMapClear')?.addEventListener('click',()=>{clearPlaceSelection();renderSpaceMapPanel();});
$('spaceMapCollapse')?.addEventListener('click',()=>{const folded=$('spaceMapPanel').classList.toggle('folded');$('spaceMapCollapse').setAttribute('aria-expanded',String(!folded));$('spaceMapCollapse').textContent=folded?'▴':'▾';});
$('spaceMapFilters')?.addEventListener('click',event=>{const chip=event.target.closest('[data-filter]');if(!chip)return;mapFilter=chip.dataset.filter;renderSpaceMapPanel();$('spaceMapRegions').scrollTop=0;});
$('spaceMapRegions')?.addEventListener('click',event=>{const row=event.target.closest('[data-place]');if(row)selectPlace(row.dataset.place);});
$('spaceMapFit').addEventListener('click',fitKnownSpaceMap);$('spaceMapScan').addEventListener('click',scanSpaceSector);
$('adoptShipButton').addEventListener('click',adoptCurrentShip);
$('zoomIn').addEventListener('click',()=>setActiveZoom((inSpaceMap||isInExterior()||isPiloting()?mapCamera().targetZoom:camera.targetZoom)*1.2));$('zoomOut').addEventListener('click',()=>setActiveZoom((inSpaceMap||isInExterior()||isPiloting()?mapCamera().targetZoom:camera.targetZoom)/1.2));
$('shopButton').addEventListener('click',openShop);$('closeShopButton').addEventListener('click',closeShop);$('closeShopFooter').addEventListener('click',closeShop);
// Only a press that starts and ends beside the window closes it: a scroll that slips out never does.
let pressedBesideShop=false;$('shopOverlay').addEventListener('pointerdown',e=>{pressedBesideShop=e.target.id==='shopOverlay';});
$('shopOverlay').addEventListener('click',e=>{if(e.target.id==='shopOverlay'&&pressedBesideShop)closeShop();});
document.querySelectorAll('[data-shop-tab]').forEach(button=>button.addEventListener('click',()=>{shopTab=button.dataset.shopTab;renderShop();$('shopItems').scrollTop=0;}));
$('shopItems').addEventListener('click',event=>{
    const button=event.target.closest('button');if(!button||button.disabled)return;
    if(button.dataset.buyTurret)buyTurret(button.dataset.buyTurret);
    else if(button.dataset.placeTurret)startTurretPlacement(button.dataset.placeTurret);
    else if(button.hasAttribute('data-buy-armor'))buyArmor();
    else if(button.hasAttribute('data-buy-shield'))buyShield();
    else if(button.hasAttribute('data-equip-shield'))equipShield();
    else if(button.hasAttribute('data-buy-suit'))buySuit();
    else if(button.hasAttribute('data-equip-suit'))equipSuit();
    else if(button.hasAttribute('data-upgrade-suit'))buyProfessionalSuit();
    else if(button.hasAttribute('data-buy-oxygen'))buyOxygenTank();
    else if(button.hasAttribute('data-buy-station'))buyStation();
    else if(button.hasAttribute('data-place-station'))startPlacement('station');
    else if(button.hasAttribute('data-buy-collector'))buyCollector();
    else if(button.hasAttribute('data-assign-collector'))assignCollector();
    else if(button.hasAttribute('data-buy-transporter'))buyTransporter();
    else if(button.hasAttribute('data-assign-transporter'))assignTransporter();
    else if(button.dataset.upgradeRobot)upgradeRobots(button.dataset.upgradeRobot);
    else if(button.dataset.upgradeTurret)upgradeTurrets(button.dataset.upgradeTurret);
    else if(button.hasAttribute('data-buy-external-shield'))buyExternalShield();
    else if(button.hasAttribute('data-place-external-shield'))startPlacement('external-shield');
    else if(button.dataset.upgradeExternalShield)upgradeExternalShield(button.dataset.upgradeExternalShield);
    else if(button.hasAttribute('data-buy-medkit'))buyMedkit();
    else if(button.hasAttribute('data-use-medkit'))useMedkit();
    else if(button.hasAttribute('data-buy-repair-kit'))buyRepairKit();
    else if(button.hasAttribute('data-buy-resource-scanner'))buyResourceScanner();
    else if(button.hasAttribute('data-toggle-resource-scanner'))toggleResourceScanner();
    else if(button.dataset.craft)craftRecipe(button.dataset.craft);
    else if(button.dataset.installModule)installVesselModule(button.dataset.installModule);
    else if(button.hasAttribute('data-open-space-map')){closeShop();setSpaceMapMode(true);}
    else if(button.dataset.selectStation){closeShop();selectedStation=Number(button.dataset.selectStation);const station=world.automation.stations.find(item=>item.id===selectedStation);if(station)focusCameraAt(station.x,station.y);renderHud();}
    else if(button.dataset.selectCollector){closeShop();const id=Number(button.dataset.selectCollector),robot=world.automation.collectors.find(item=>item.id===id);selectedRobot={kind:'collector',id};if(robot)focusCameraAt(robot.x,robot.y);renderHud();}
    else if(button.dataset.selectCarrier){closeShop();const id=Number(button.dataset.selectCarrier),robot=world.automation.transporters.find(item=>item.id===id);selectedRobot={kind:'carrier',id};if(robot)focusCameraAt(robot.x,robot.y);renderHud();}
    else if(button.dataset.toggleRobotKind)toggleAutomationRobot(button.dataset.toggleRobotKind,button.dataset.toggleRobotId);
    else if(button.hasAttribute('data-open-ship-status')){closeShop();openShipStatus();}
});
$('shipStatusButton').addEventListener('click',openShipStatus);
$('pilotCloseButton').addEventListener('click',()=>{$('pilotOverlay').hidden=true;if(!dead)paused=false;renderHud();});
$('pilotOverlay').addEventListener('click',event=>{if(event.target.id==='pilotOverlay'){$('pilotOverlay').hidden=true;if(!dead)paused=false;renderHud();}});
$('pilotEngineButton').addEventListener('click',startOrStopEngines);
$('pilotCancelButton').addEventListener('click',startOrStopEngines);
$('pilotLaunchButton').addEventListener('click',launchVessel);
$('pilotRefuelButton').addEventListener('click',refuelCurrentShip);
$('flightEngineButton').addEventListener('click',startOrStopEngines);
$('flightRefuelButton').addEventListener('click',refuelCurrentShip);
$('flightReturnButton').addEventListener('click',closeFlightToInterior);
document.querySelectorAll('[data-flight-hold],[data-flight-stabilize]').forEach(button=>{
    const press=event=>{if(!isPiloting())return;event.preventDefault();button.classList.add('pressed');if(button.dataset.flightHold)held.add(button.dataset.flightHold);else pilotStabilize=true;};
    const release=()=>{button.classList.remove('pressed');if(button.dataset.flightHold)held.delete(button.dataset.flightHold);else pilotStabilize=false;};
    button.addEventListener('pointerdown',press);button.addEventListener('pointerup',release);button.addEventListener('pointercancel',release);button.addEventListener('lostpointercapture',release);button.addEventListener('contextmenu',event=>event.preventDefault());
});
$('closeInfoButton').addEventListener('click',()=>{ $('infoOverlay').hidden=true;if(!dead)paused=false; });
$('closeInfoFooter').addEventListener('click',()=>{ $('infoOverlay').hidden=true;if(!dead)paused=false; });
$('infoContent').addEventListener('click',focusFromInfo);
$('pauseButton').addEventListener('click',()=>{if(!dead){paused=true;$('pauseOverlay').hidden=false;}});
$('rulesButton').addEventListener('click',()=>{$('rulesOverlay').hidden=false;});$('resumeButton').addEventListener('click',()=>{paused=false;$('pauseOverlay').hidden=true;});$('respawnButton').addEventListener('click',respawn);$('deathAdButton').addEventListener('click',watchDeathAd);
document.querySelectorAll('[data-close]').forEach(button=>button.addEventListener('click',()=>{$(button.dataset.close).hidden=true;}));
$('infoOverlay').addEventListener('click',e=>{if(e.target.id==='infoOverlay'){$('infoOverlay').hidden=true;if(!dead)paused=false;}});
for(const id of ['rulesOverlay','pauseOverlay'])$(id).addEventListener('click',e=>{if(e.target.id===id){$(id).hidden=true;if(id==='pauseOverlay')paused=false;}});

function frame(now) {
    const dt=Math.min(.05,(now-lastFrame)/1000||0);lastFrame=now;touchControls.sync();update(dt);draw();raf=requestAnimationFrame(frame);
}
if(world.player.health<=0){dead=true;paused=true;deathRecovery=restoreLossRecord(loadedSave?.world?.playerInventory?.deathLoss);$('deathOverlay').hidden=false;renderDeathRecovery();}
if(!document.querySelector('link[href*="interface.css"]')){const sheet=document.createElement('link');sheet.rel='stylesheet';sheet.href='css/interface.css';document.head.append(sheet);}
dressInterface();revealAroundPlayer();renderHud();raf=requestAnimationFrame(frame);
