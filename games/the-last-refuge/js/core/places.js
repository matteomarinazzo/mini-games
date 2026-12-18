import { ENVIRONMENTS } from './environments.js';
import { REGIONS, entityHasContent, lootTotal, regionCategory, regionKind, regionProgress, regionTint } from './space-regions.js';
import { MATERIAL_IDS } from './materials.js';
import { INTERIOR_CACHES } from './salvage.js';

// Places: one read-only view of the persistent world for the chart. Nothing is stored here: positions,
// discovery and contents come from the same objects the suit and the ship meet in space.
export const PLACE_STATUS = { detected: 'Détecté', identified: 'Identifié', explored: 'Exploré', depleted: 'Épuisé' };
export const PLACE_TYPES = {
    ship: { icon: '⌂', label: 'Vaisseau principal', tint: '#7ee8ee', rank: 0 }, former: { icon: '⌂', label: 'Ancien vaisseau', tint: '#9fd9dd', rank: 1 }, wreck: { icon: '⟡', label: 'Épave', tint: '#f0d18e', rank: 2 },
    structure: { icon: '⌘', label: 'Structure', tint: '#b9a8f0', rank: 2 }, special: { icon: '✧', label: 'Zone spéciale', tint: '#b79bff', rank: 3 }, asteroids: { icon: '⬢', label: 'Champ d’astéroïdes', tint: '#c9b59a', rank: 3 }, debris: { icon: '▰', label: 'Champ de débris', tint: '#9fb9c4', rank: 3 },
    signal: { icon: '?', label: 'Signal non identifié', tint: '#9fb4c0', rank: 4 }, hazard: { icon: '☣', label: 'Zone contaminée', tint: '#ff806c', rank: 4 }, relic: { icon: '✦', label: 'Découverte rare', tint: '#fff0c4', rank: 1 },
    container: { icon: '▧', label: 'Conteneur', tint: '#e4c68d', rank: 6 }, tank: { icon: '⛽', label: 'Réservoir', tint: '#ffc47b', rank: 6 }, deposit: { icon: '◇', label: 'Ressources flottantes', tint: '#82eee0', rank: 6 }
};
export const PLACE_FILTERS = {
    all: { label: 'Tout', test: place => !place.minor }, ships: { label: 'Vaisseaux et épaves', test: place => ['ship', 'former', 'wreck'].includes(place.type) }, resources: { label: 'Ressources', test: place => place.status !== 'depleted' && (place.minor || ['asteroids', 'debris'].includes(place.type) || place.type === 'special' && place.known || place.type === 'wreck' && place.salvage > 0) },
    danger: { label: 'Zones dangereuses', test: place => place.danger >= 4 || place.harmful || place.type === 'hazard' }, special: { label: 'Zones spéciales', test: place => place.type === 'special' }, discoveries: { label: 'Découvertes', test: place => ['relic', 'structure', 'signal'].includes(place.type) }
};
const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const salvageTotal = bag => (bag?.alpha || 0) + (bag?.beta || 0) + (bag?.fuel || 0) + (bag?.researchCores || 0);
/** Lockers left in a wreck: from its saved interior, or from the live one when the player stands in it. */
function lockersLeft(entity, blueprint, live) {
    const specs = INTERIOR_CACHES[blueprint] || [], saved = live || entity.state?.interiorWorld?.caches || {};
    return specs.filter(spec => !saved[spec.id]?.opened || lootTotal(saved[spec.id].loot) > 0).length;
}
export function regionStatus(spatial, region) {
    const status = spatial.regions[region.id].status; if (status === 'detected') return 'detected'; if (status === 'discovered') return 'identified';
    const { found, total, spent } = regionProgress(spatial, region.id); if (found >= total * .85 && spent === found) return 'depleted';
    return found >= total * .5 ? 'explored' : 'identified';
}
export function listPlaces(spatial, { blueprintOf = () => null, liveCaches = null, currentVesselId = '' } = {}) {
    const places = [], hazardAt = point => spatial.discovery.hazards.find(hazard => gap(point, hazard) < hazard.radius), visited = new Set(spatial.visited || []);
    for (const entity of spatial.entities) {
        if (!entity.discovered) continue; const state = entity.state || {};
        if (entity.type === 'player-ship' || entity.type === 'wreck') {
            const type = entity.primary ? 'ship' : entity.id.startsWith('former-ship') ? 'former' : 'wreck', blueprint = blueprintOf(entity), salvage = type === 'wreck' ? salvageTotal(state.salvage) : 0;
            const boarded = entity.primary || type === 'former' || !!state.interiorWorld || visited.has(entity.id), lockers = blueprint ? lockersLeft(entity, blueprint, entity.id === currentVesselId ? liveCaches : null) : 0;
            places.push({ id: entity.id, kind: 'entity', type, entity, name: entity.identified ? entity.name : '', status: !entity.identified ? 'detected' : type === 'wreck' && boarded && !salvage && !lockers ? 'depleted' : boarded ? 'explored' : 'identified', known: entity.identified, danger: hazardAt(entity) ? 4 : 0, salvage: salvage + lockers, lockers });
        } else if (entity.type === 'structure' || entity.type === 'station') places.push({ id: entity.id, kind: 'entity', type: 'structure', entity, name: entity.identified ? entity.name : '', status: !entity.identified ? 'detected' : visited.has(entity.id) ? 'explored' : 'identified', known: entity.identified, danger: hazardAt(entity) ? 4 : 0 });
        else if (state.kind === 'discovery') places.push({ id: entity.id, kind: 'entity', type: 'relic', entity, name: entity.name, status: state.opened ? 'explored' : 'identified', known: true, danger: 0 });
        else if (state.kind === 'container' || state.kind === 'tank') { if (entityHasContent(entity)) places.push({ id: entity.id, kind: 'entity', type: state.kind, entity, name: entity.name, status: state.opened || state.touched ? 'explored' : 'identified', known: true, danger: 0, minor: true, locked: !!state.locked }); }
        else if (salvageTotal(state.resources) && entity.type !== 'asteroid') places.push({ id: entity.id, kind: 'entity', type: state.resources.fuel ? 'tank' : 'deposit', entity, name: entity.identified ? entity.name : '', status: entity.identified ? 'identified' : 'detected', known: entity.identified, danger: 0, minor: true });
    }
    for (const region of REGIONS) {
        const raw = spatial.regions[region.id].status; if (raw === 'unknown') continue;
        const charted = raw !== 'detected', kind = regionKind(region), environment = ENVIRONMENTS[region.environment];
        places.push({ id: region.id, kind: 'region', type: charted ? regionCategory(region) : 'signal', region, x: region.x, y: region.y, radius: region.radius, name: charted ? region.name : '', icon: charted ? environment?.icon || kind.icon : '?', tint: charted ? regionTint(region) : '', status: regionStatus(spatial, region), known: charted, danger: charted ? region.danger : 0, harmful: charted && !!environment?.harmful });
    }
    for (const hazard of spatial.discovery.hazards) if (!REGIONS.some(region => hazard.id.startsWith(`${region.id}-`))) places.push({ id: hazard.id, kind: 'hazard', type: 'hazard', hazard, x: hazard.x, y: hazard.y, radius: hazard.radius, name: hazard.name, status: 'identified', known: true, danger: 4, harmful: true });
    for (const place of places) { const type = PLACE_TYPES[place.type]; place.icon ||= type.icon; place.tint ||= type.tint; place.rank = type.rank; if (place.entity) { place.x = place.entity.x; place.y = place.entity.y; place.radius = Math.max(place.entity.width, place.entity.height) / 2; } }
    return places;
}
export const placeDistance = (place, point) => Math.max(0, gap(place, point) - (place.kind === 'entity' ? 0 : place.radius));
export function filterPlaces(places, filter, point) {
    const test = (PLACE_FILTERS[filter] || PLACE_FILTERS.all).test;
    return places.filter(test).sort((a, b) => placeDistance(a, point) - placeDistance(b, point) || (a.id < b.id ? -1 : 1));
}
/** Only what the player has really seen: scanned rocks, opened crates, spotted tanks. */
export function knownResources(spatial, regionId) {
    const result = { materials: {}, containers: 0, locked: 0, fuel: 0, unscanned: 0 };
    for (const entity of spatial.entities) {
        if (entity.regionId !== regionId || !entity.discovered || !entityHasContent(entity)) continue; const state = entity.state;
        if (state.kind === 'container') { result.containers++; if (state.locked) result.locked++; } else if (state.kind === 'tank') result.fuel += state.fuel;
        else if (state.kind === 'harvest') { if (!state.scanned) result.unscanned++; else for (const id of MATERIAL_IDS) if (state.materials[id]) result.materials[id] = (result.materials[id] || 0) + state.materials[id]; }
    }
    return result;
}
/** Greedy placement: the most important label keeps its spot, the others move below or step aside. */
export function placeLabels(items, width, height) {
    const taken = items.map(item => [item.x - item.size, item.y - item.size, item.x + item.size, item.y + item.size]), hits = box => taken.some(other => box[0] < other[2] && box[2] > other[0] && box[1] < other[3] && box[3] > other[1]);
    for (const [index, item] of items.entries()) {
        if (!item.width) continue; const own = taken[index]; taken[index] = [0, 0, 0, 0]; item.label = null;
        const below = [0, item.size + 9], above = [0, -item.size + 3 - item.lines * 12];
        for (const [dx, dy] of [...(item.above ? [above, below] : [below, above]), [item.width / 2 + item.size + 5, 3], [-item.width / 2 - item.size - 5, 3]]) {
            const x = item.x + dx, y = item.y + dy, box = [x - item.width / 2 - 3, y - 10, x + item.width / 2 + 3, y + item.lines * 12 - 7];
            if (box[0] < 4 || box[2] > width - 4 || box[1] < 60 || box[3] > height - 4 || hits(box)) continue; item.label = { x, y }; taken.push(box); break;
        }
        taken[index] = own;
    }
    return items;
}
