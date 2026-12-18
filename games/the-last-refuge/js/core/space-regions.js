import { sanitizeMaterials, materialTotal } from './materials.js';
import { CONTAINERS, DISCOVERIES, ITEMS, MODULE_CACHES, forceLoot, rollContainer } from './salvage.js';

// Regions are data: position, size, density, composition, danger, fauna. Their objects are
// ordinary entities of the one persistent world, with fixed ids and global coordinates.
export const REGION_SCHEMA_VERSION = 2;

export const REGION_KINDS = {
    rocky: { family: 'asteroids', name: 'Zone rocheuse', icon: '⬡', tint: '#93a8b8', materials: ['ore'], summary: 'Astéroïdes classiques, matériaux de base et faune peu dangereuse.', variants: [['rocky', 58], ['fractured', 22], ['ore', 20]], spawn: { max: 3, interval: 11, table: [['mite', 7], ['skitter', 3]] }, nests: [['mite', 1]] },
    mineral: { family: 'asteroids', name: 'Zone riche en minerais', icon: '⬢', tint: '#e0a06c', materials: ['ore', 'osmium'], summary: 'Fortes concentrations de minerai et traces d’osmiridium.', variants: [['ore', 48], ['rocky', 24], ['fractured', 14], ['osmium', 14]], spawn: { max: 3, interval: 12, table: [['skitter', 5], ['mite', 5]] }, nests: [['gnawer', 1]] },
    crystal: { family: 'asteroids', name: 'Zone de cristaux', icon: '❖', tint: '#7ee6f2', materials: ['crystal', 'ore'], summary: 'Formations cristallines recherchées pour les équipements avancés.', variants: [['crystal', 52], ['rocky', 24], ['fractured', 14], ['anomaly', 4], ['osmium', 6]], spawn: { max: 3, interval: 13, table: [['stalker', 6], ['mite', 4]] }, nests: [['prism', 1]] },
    metallic: { family: 'asteroids', name: 'Zone métallique', icon: '▰', tint: '#9fc6d6', materials: ['alloy', 'plating', 'component'], summary: 'Gros fragments métalliques, alliages et composants industriels.', variants: [['metal', 62], ['rocky', 20], ['fractured', 18]], spawn: { max: 3, interval: 13, table: [['brute', 5], ['mite', 5]] }, nests: [['carapace', 1]] },
    unstable: { family: 'asteroids', name: 'Zone instable', icon: '⚡', tint: '#ff9a62', materials: ['ore', 'osmium', 'crystal', 'anomaly'], summary: 'Roches fracturées en mouvement : collisions, éclatements et matériaux rares.', variants: [['fractured', 48], ['ore', 18], ['osmium', 14], ['crystal', 10], ['anomaly', 10]], spawn: { max: 4, interval: 11, table: [['stalker', 5], ['mite', 3], ['skitter', 2]] }, nests: [['prism', 3], ['gnawer', 2]], drifters: .22, volatile: .5 },
    contaminated: { family: 'asteroids', name: 'Zone contaminée', icon: '☣', tint: '#a9d36c', materials: ['ore', 'bio', 'anomaly'], summary: 'Spores toxiques : l’oxygène s’épuise plus vite et les créatures contaminent.', variants: [['infested', 44], ['rocky', 24], ['fractured', 16], ['osmium', 8], ['anomaly', 8]], spawn: { max: 4, interval: 11, table: [['blight', 4], ['skitter', 6]] }, nests: [['blight', 1]] },
    sparse: { family: 'debris', name: 'Dérive de débris', icon: '▧', tint: '#b9cdd6', materials: ['ore', 'alloy'], summary: 'Petit champ de débris presque vidé, idéal pour une première sortie.', variants: [['hull', 56], ['tech', 14], ['container', 20], ['tank', 10]], spawn: { max: 2, interval: 14, table: [['skitter', 1]] }, nests: [] },
    convoy: { family: 'debris', name: 'Convoi détruit', icon: '▦', tint: '#d2a86f', materials: ['alloy', 'component'], summary: 'Caisses et conteneurs dispersés parmi les restes d’un convoi.', variants: [['hull', 34], ['container', 34], ['tech', 14], ['vestige', 10], ['tank', 8]], spawn: { max: 3, interval: 13, table: [['skitter', 6], ['stalker', 4]] }, nests: [['lurker', 4], ['carapace', 1]] },
    technical: { family: 'debris', name: 'Débris techniques', icon: '⌬', tint: '#86e0a8', materials: ['component', 'alloy', 'plating'], summary: 'Moteurs, câblages et modules d’un ancien chantier orbital.', variants: [['tech', 52], ['hull', 20], ['container', 14], ['vestige', 8], ['tank', 6]], spawn: { max: 3, interval: 13, table: [['stalker', 4], ['mite', 6]] }, nests: [['lurker', 1]] },
    depot: { family: 'debris', name: 'Dépôt de carburant', icon: '⛽', tint: '#ffc47b', materials: ['alloy', 'component'], summary: 'Réservoirs abandonnés, certains intacts, d’autres prêts à éclater.', variants: [['tank', 48], ['hull', 24], ['tech', 14], ['container', 14]], spawn: { max: 3, interval: 13, table: [['skitter', 5], ['brute', 5]] }, nests: [['carapace', 1], ['lurker', 1]], volatile: .34 },
    graveyard: { family: 'debris', name: 'Cimetière de vaisseaux', icon: '☠', tint: '#e58d73', materials: ['plating', 'component', 'osmium'], summary: 'Grandes épaves brisées, conteneurs rares et présence hostile élevée.', variants: [['vestige', 22], ['hull', 34], ['tech', 16], ['container', 18], ['tank', 10]], spawn: { max: 4, interval: 11, table: [['stalker', 4], ['brute', 3], ['skitter', 3]] }, nests: [['lurker', 5], ['carapace', 2], ['blight', 2]], volatile: .5 },
    // V12 special zones. "mix" rows name an asteroid variant (a:), a debris family (d:) or a container (c:).
    haven: { family: 'special', name: 'Havre spatial', icon: '✧', tint: '#9fe0c0', materials: ['crystal', 'ore'], summary: 'Région paisible, presque sans créatures : idéale pour récupérer avant de repartir.', mix: [['a:rocky', 38], ['a:crystal', 12], ['d:hull', 18], ['d:container', 12], ['c:capsule', 10], ['c:storage-module', 10]], spawn: { max: 1, interval: 28, table: [['mite', 1]] }, nests: [] },
    nebula: { family: 'special', name: 'Nébuleuse', icon: '☁', tint: '#8fb8ff', materials: ['crystal', 'osmium', 'anomaly'], summary: 'Nuages de gaz et de particules où la vue porte moins loin. Cristaux et modules énergétiques.', mix: [['a:crystal', 28], ['a:rocky', 24], ['a:osmium', 7], ['a:anomaly', 4], ['d:hull', 14], ['c:energy-cell', 10], ['c:capsule', 5], ['d:container', 8]], spawn: { max: 2, interval: 17, table: [['medusa', 6], ['mite', 4]] }, nests: [['medusa', 1]] },
    toxic: { family: 'special', name: 'Zone de spores', icon: '☣', tint: '#b4e55a', materials: ['bio', 'ore', 'osmium'], summary: 'Organismes et spores : tissus biologiques abondants, combinaison vite contaminée.', mix: [['a:infested', 46], ['a:rocky', 18], ['a:osmium', 6], ['d:hull', 12], ['d:container', 10], ['c:capsule', 8]], spawn: { max: 3, interval: 14, table: [['blight', 4], ['skitter', 6]] }, nests: [['blight', 1]] },
    quarantine: { family: 'special', name: 'Flotte en quarantaine', icon: '☣', tint: '#d6d24e', materials: ['bio', 'component', 'alloy'], summary: 'Vaisseaux médicaux abandonnés. Cargaisons utiles, mais contaminées.', mix: [['d:vestige', 16], ['d:hull', 28], ['d:tech', 8], ['d:container', 14], ['d:tank', 4], ['c:capsule', 12], ['c:storage-module', 11], ['c:chest-tech', 7]], spawn: { max: 3, interval: 14, table: [['blight', 5], ['stalker', 5]] }, nests: [['blight', 3], ['lurker', 2]] },
    lode: { family: 'special', name: 'Gisement exceptionnel', icon: '◆', tint: '#ffcf6b', materials: ['osmium', 'ore', 'alloy', 'crystal'], summary: 'La plus forte concentration de matériaux connue, farouchement gardée.', mix: [['a:osmium', 34], ['a:ore', 26], ['a:metal', 18], ['a:crystal', 14], ['c:container-industrial', 8]], yield: 1.6, spawn: { max: 3, interval: 12, table: [['brute', 4], ['stalker', 4], ['mite', 4]] }, nests: [['gnawer', 5], ['carapace', 3], ['prism', 2]] },
    warehouse: { family: 'special', name: 'Entrepôts abandonnés', icon: '▣', tint: '#ffcf6b', materials: ['alloy', 'component', 'plating'], summary: 'Des dizaines de conteneurs, dont certains verrouillés. Des gardiens veillent.', mix: [['c:container-industrial', 18], ['c:storage-module', 14], ['c:crate-military', 10], ['c:chest-tech', 8], ['d:container', 22], ['d:hull', 18], ['d:tank', 5], ['d:vestige', 5]], spawn: { max: 3, interval: 14, table: [['skitter', 5], ['brute', 5]] }, nests: [['carapace', 3], ['lurker', 2]] },
    irradiated: { family: 'special', name: 'Ceinture irradiée', icon: '☢', tint: '#ffd34d', materials: ['osmium', 'ore', 'crystal'], summary: 'Roches chargées de métaux rares, baignées de radiations.', mix: [['a:osmium', 22], ['a:ore', 22], ['a:rocky', 26], ['a:anomaly', 7], ['d:tech', 11], ['c:energy-cell', 12]], spawn: { max: 2, interval: 15, table: [['stalker', 5], ['mite', 5]] }, nests: [['prism', 1]] },
    tempest: { family: 'special', name: 'Orage spatial', icon: '⚡', tint: '#7fb4ff', materials: ['alloy', 'crystal', 'component'], summary: 'Éclairs annoncés par un cercle lumineux. Métaux et cellules énergétiques.', mix: [['a:metal', 36], ['a:crystal', 22], ['a:fractured', 20], ['c:energy-cell', 12], ['d:tech', 10]], spawn: { max: 2, interval: 15, table: [['medusa', 6], ['stalker', 4]] }, nests: [['medusa', 3], ['prism', 1]] },
    duststorm: { family: 'special', name: 'Tempête de particules', icon: '≋', tint: '#e8b27a', materials: ['osmium', 'plating', 'alloy'], summary: 'Un nuage abrasif cache les restes d’une flotte. Blindage conseillé.', mix: [['a:rocky', 28], ['a:fractured', 28], ['a:osmium', 14], ['d:vestige', 9], ['d:hull', 10], ['c:crate-military', 6], ['c:storage-module', 5]], spawn: { max: 3, interval: 13, table: [['stalker', 5], ['brute', 5]] }, nests: [['lurker', 3], ['carapace', 2]] },
    singularity: { family: 'special', name: 'Anomalie spatiale', icon: '◎', tint: '#c88bff', materials: ['anomaly', 'osmium', 'crystal'], summary: 'Des puits gravitationnels déforment l’espace autour de matériaux uniques.', mix: [['a:anomaly', 26], ['a:fractured', 28], ['a:osmium', 18], ['a:crystal', 14], ['d:vestige', 8], ['c:chest-tech', 6]], spawn: { max: 3, interval: 13, table: [['wraith', 4], ['stalker', 6]] }, nests: [['wraith', 3], ['prism', 2]] }
};
// V13: extra finds added to the V9-V11 fields, in a separate pass so that no saved object moves.
const EXTRAS = {
    rocky: [['capsule', 1]], mineral: [['storage-module', 1], ['capsule', 1], ['container-industrial', 1]], crystal: [['chest-tech', 1], ['capsule', 1], ['energy-cell', 1]], metallic: [['container-industrial', 2], ['crate-military', 1], ['energy-cell', 1]], unstable: [['chest-tech', 1], ['capsule', 2]], contaminated: [['capsule', 2], ['chest-tech', 1]],
    sparse: [['capsule', 1], ['fuel-canister', 1]], convoy: [['container-industrial', 3], ['storage-module', 3], ['fuel-canister', 2], ['crate-military', 1], ['tank-wreck', 2]], technical: [['chest-tech', 2], ['container-industrial', 2], ['energy-cell', 3], ['tank-wreck', 1]], depot: [['fuel-canister', 5], ['energy-cell', 3]], graveyard: [['crate-military', 4], ['chest-tech', 2], ['storage-module', 2], ['capsule', 2], ['tank-wreck', 3], ['fuel-canister', 1]],
    quarantine: [['tank-wreck', 2]], duststorm: [['tank-wreck', 2]], singularity: [['tank-wreck', 1]], warehouse: [['tank-wreck', 1], ['fuel-canister', 2]]
};

export const REGIONS = [
    { id: 'derive-pionnier', kind: 'sparse', name: 'Dérive du Pionnier', x: 1500, y: -1750, radius: 640, count: 17, danger: 1, nests: 0 },
    { id: 'ceinture-cendre', kind: 'rocky', name: 'Ceinture de Cendre', x: -2700, y: -2700, radius: 1500, count: 72, danger: 1, nests: 4 },
    { id: 'veine-vulcain', kind: 'mineral', name: 'Veine de Vulcain', x: 1900, y: -5200, radius: 1650, count: 80, danger: 2, nests: 7 },
    { id: 'convoi-perdu', kind: 'convoy', name: 'Convoi perdu', x: -900, y: 7600, radius: 2200, count: 88, danger: 2, nests: 7 },
    { id: 'sillage-atlas', kind: 'convoy', name: 'Sillage de l’Atlas', x: -8300, y: 5500, radius: 1200, count: 38, danger: 2, nests: 3 },
    { id: 'ceinture-levant', kind: 'rocky', name: 'Ceinture du Levant', x: 14000, y: 4700, radius: 2000, count: 84, danger: 2, nests: 6 },
    { id: 'chantier-orbital', kind: 'technical', name: 'Chantier orbital', x: 4500, y: -7900, radius: 1350, count: 54, danger: 3, nests: 6 },
    { id: 'jardin-selene', kind: 'crystal', name: 'Jardin de Séléné', x: 5200, y: 6800, radius: 1700, count: 74, danger: 3, nests: 8 },
    { id: 'trainee-hades', kind: 'metallic', name: 'Traînée d’Hadès', x: -10800, y: 700, radius: 1800, count: 66, danger: 3, nests: 7 },
    { id: 'depot-nadir', kind: 'depot', name: 'Ancien dépôt Nadir', x: 14900, y: -2300, radius: 1150, count: 40, danger: 3, nests: 5 },
    { id: 'filon-boreal', kind: 'mineral', name: 'Filon boréal', x: -13200, y: 8700, radius: 1900, count: 82, danger: 4, nests: 9, rare: true },
    { id: 'broyeur', kind: 'unstable', name: 'Le Broyeur', x: 9300, y: -9000, radius: 1900, count: 84, danger: 4, nests: 9, rare: true },
    { id: 'epaves-silence', kind: 'graveyard', name: 'Épaves du Silence', x: 15800, y: -10200, radius: 2500, count: 104, danger: 4, nests: 12, rare: true },
    { id: 'nuee-miasme', kind: 'contaminated', name: 'Nuée de Miasme', x: -3600, y: -10900, radius: 1700, count: 68, danger: 5, nests: 9, hazards: [[0, 0, 1380]] },
    { id: 'cimetiere-aegis', kind: 'graveyard', name: 'Cimetière d’Aegis', x: -13000, y: -8200, radius: 1900, count: 76, danger: 5, nests: 13, extraSpawn: [['blight', 6]], hazards: [[-640, -420, 620], [760, 520, 540]] },
    { id: 'havre-lys', kind: 'haven', environment: 'haven', name: 'Havre de Lys', x: -3400, y: 1200, radius: 900, count: 22, danger: 1, nests: 0 },
    { id: 'nebuleuse-opale', kind: 'nebula', environment: 'mist', name: 'Nébuleuse Opale', x: 4600, y: 3600, radius: 1250, count: 38, danger: 1, nests: 3 },
    { id: 'marais-spores', kind: 'toxic', environment: 'spores', name: 'Marais de spores', x: 1200, y: 4200, radius: 1200, count: 42, danger: 3, nests: 5 },
    { id: 'voile-ion', kind: 'nebula', environment: 'ion', name: 'Voile d’Ion', tint: '#b79bff', x: -6200, y: -2400, radius: 1300, count: 42, danger: 2, nests: 5 },
    { id: 'ceinture-gamma', kind: 'irradiated', environment: 'radiation', name: 'Ceinture Gamma', x: 8600, y: -5600, radius: 1300, count: 50, danger: 3, nests: 5 },
    { id: 'orage-tesla', kind: 'tempest', environment: 'storm', name: 'Orage de Tesla', x: -7000, y: -8800, radius: 1400, count: 50, danger: 3, nests: 6 },
    { id: 'entrepots-zenith', kind: 'warehouse', name: 'Entrepôts du Zénith', x: 10200, y: 6600, radius: 1400, count: 60, danger: 3, nests: 8 },
    { id: 'flotte-lazaret', kind: 'quarantine', environment: 'quarantine', name: 'Flotte du Lazaret', x: -5200, y: 9000, radius: 1600, count: 62, danger: 4, nests: 8 },
    { id: 'nebuleuse-pourpre', kind: 'nebula', environment: 'shroud', name: 'Nébuleuse Pourpre', tint: '#e07bb0', x: 200, y: -10000, radius: 1900, count: 64, danger: 4, nests: 9, spawnTable: [['wraith', 5], ['medusa', 3], ['stalker', 3]], nestTable: [['wraith', 3], ['medusa', 1]] },
    { id: 'tempete-silice', kind: 'duststorm', environment: 'abrasive', name: 'Tempête de Silice', x: 18400, y: -5000, radius: 1700, count: 62, danger: 4, nests: 8 },
    { id: 'coeur-midas', kind: 'lode', name: 'Cœur de Midas', x: 18600, y: 1600, radius: 1700, count: 76, danger: 4, nests: 11, rare: true },
    { id: 'puits-charon', kind: 'singularity', environment: 'gravity', name: 'Puits de Charon', x: -17000, y: -3600, radius: 1900, count: 66, danger: 5, nests: 9, rare: true, wells: [[-700, -300, 900], [760, 520, 980], [120, -1080, 760]] }
];
export const regionTint = region => region?.tint || REGION_KINDS[region?.kind]?.tint || '#9fb4c0';
export const regionNests = region => region.nestTable || REGION_KINDS[region.kind].nests;
export const regionSpawns = region => region.spawnTable || [...REGION_KINDS[region.kind].spawn.table, ...(region.extraSpawn || [])];
/** Asteroid fields, debris fields or special zones: the category shown on the chart. */
export const regionCategory = region => region.environment || REGION_KINDS[region.kind].family === 'special' || ['unstable', 'contaminated'].includes(region.kind) ? 'special' : REGION_KINDS[region.kind].family;

const DEBRIS_MODELS = {
    hull: [['hull-plate', 5, 64, 44], ['armor-slab', 3, 72, 50], ['hull-rib', 3, 108, 56]],
    tech: [['engine-part', 3, 70, 46], ['circuit-rack', 3, 46, 36], ['cable-coil', 2, 44, 40], ['module-broken', 3, 52, 40]],
    container: [['crate-standard', 5, 42, 38], ['crate-damaged', 3, 44, 38], ['crate-tech', 3, 48, 38], ['container-storage', 2, 92, 48]],
    tank: [['tank-small', 5, 50, 28], ['tank-medium', 3, 78, 40], ['tank-large', 1.4, 122, 60]],
    vestige: [['shuttle-half', 3, 210, 118], ['wreck-section', 3, 300, 190], ['engine-bell', 2, 168, 120], ['old-installation', 2, 112, 96]]
};
export const ENTITY_LABELS = {
    'asteroid-rocky': 'Astéroïde rocheux', 'asteroid-fractured': 'Astéroïde fracturé', 'asteroid-ore': 'Astéroïde riche en minerai', 'asteroid-osmium': 'Astéroïde à osmiridium', 'asteroid-crystal': 'Astéroïde cristallin', 'asteroid-metal': 'Fragment métallique', 'asteroid-anomaly': 'Astéroïde anormal', 'asteroid-infested': 'Astéroïde infesté',
    'hull-plate': 'Plaque de coque', 'armor-slab': 'Plaque de blindage arrachée', 'hull-rib': 'Structure de coque', 'engine-part': 'Pièce de moteur', 'circuit-rack': 'Baie électronique', 'cable-coil': 'Faisceau de câblage', 'module-broken': 'Module endommagé',
    'crate-standard': 'Caisse standard', 'crate-damaged': 'Caisse endommagée', 'crate-tech': 'Caisse technique', 'container-storage': 'Conteneur de stockage', 'container-rare': 'Conteneur sécurisé',
    'tank-small': 'Petit réservoir', 'tank-medium': 'Réservoir abandonné', 'tank-large': 'Grand réservoir',
    'shuttle-half': 'Moitié de navette', 'wreck-section': 'Section d’épave', 'engine-bell': 'Tuyère arrachée', 'old-installation': 'Ancienne installation',
    ...Object.fromEntries(Object.entries(CONTAINERS).map(([id, entry]) => [id, entry.name])), 'tank-wreck': 'Réservoir d’épave', relic: 'Signal exceptionnel',
    asteroid: 'Astéroïde rocheux', 'large-asteroid': 'Gros astéroïde', 'hull-fragment': 'Fragment de coque', 'metal-panel': 'Panneau métallique', 'engine-fragment': 'Fragment de moteur', tank: 'Réservoir', 'cargo-pod': 'Nacelle de fret', 'supply-crate': 'Conteneur de ravitaillement', equipment: 'Équipement abandonné'
};
export const ITEM_LABELS = Object.fromEntries(Object.entries(ITEMS).map(([id, entry]) => [id, entry.name]));

export function hashText(text) {
    let seed = 2166136261;
    for (let i = 0; i < text.length; i++) { seed ^= text.charCodeAt(i); seed = Math.imul(seed, 16777619); }
    return seed >>> 0;
}
export function seededRandom(seed) {
    let state = (seed >>> 0) || 1;
    return () => { state ^= state << 13; state >>>= 0; state ^= state >>> 17; state ^= state << 5; state >>>= 0; return state / 4294967296; };
}
const pick = (table, random) => {
    let value = random() * table.reduce((sum, row) => sum + row[1], 0);
    for (const row of table) { value -= row[1]; if (value < 0) return row; }
    return table[table.length - 1];
};
const between = (random, min, max) => min + Math.floor(random() * (max - min + 1));

function asteroidMaterials(variant, scale, danger, random) {
    const size = Math.max(1, scale), amount = (min, max) => Math.max(1, Math.round((min + random() * (max - min)) * size));
    if (variant === 'ore') return { ore: amount(5, 8), ...(random() < .12 + danger * .03 ? { osmium: 1 } : {}) };
    if (variant === 'osmium') return { ore: amount(2, 4), osmium: Math.min(5, amount(1, 2)) };
    if (variant === 'crystal') return { crystal: amount(2.5, 5), ...(random() < .4 ? { ore: amount(1, 3) } : {}) };
    if (variant === 'metal') return { alloy: amount(2.5, 5), ...(random() < .3 ? { plating: amount(.6, 1.6) } : {}), ...(random() < .22 ? { component: between(random, 1, 2) } : {}) };
    if (variant === 'anomaly') return { ore: amount(1, 3), anomaly: random() < .3 ? 2 : 1 };
    if (variant === 'infested') return { ore: amount(1.5, 3), bio: amount(1.5, 3.5) };
    if (variant === 'fractured') return { ore: amount(2.5, 5) };
    return { ore: amount(1.5, 3.5) };
}
function debrisMaterials(model, danger, random) {
    const n = (min, max) => between(random, min, max);
    switch (model) {
        case 'hull-plate': return { ore: n(1, 3), ...(random() < .5 ? { alloy: n(1, 2) } : {}) };
        case 'armor-slab': return { plating: n(1, 3) };
        case 'hull-rib': return { alloy: n(1, 3), ore: n(1, 2) };
        case 'engine-part': return { component: 1, alloy: n(1, 2) };
        case 'circuit-rack': return { component: n(1, 2) };
        case 'cable-coil': return { ore: n(1, 2), ...(random() < .4 ? { component: 1 } : {}) };
        case 'module-broken': return { component: 1, ...(random() < .4 ? { crystal: 1 } : {}) };
        case 'shuttle-half': return { alloy: n(4, 7), component: n(1, 3), ore: n(3, 6) };
        case 'wreck-section': return { plating: n(4, 8), alloy: n(4, 8), ...(danger >= 4 ? { osmium: n(1, 2) } : {}) };
        case 'engine-bell': return { alloy: n(5, 8), component: n(2, 4) };
        case 'old-installation': return { component: n(2, 4), crystal: n(1, 3) };
        default: return { ore: n(1, 2) };
    }
}
/** Contents depend on the container, its region and the danger around it. Decided once, then saved. */
export function containerLoot(model, danger, random) {
    const n = (min, max) => between(random, min, max), loot = { alpha: 0, beta: 0, fuel: 0, researchCores: 0, materials: {}, items: {} };
    if (model === 'crate-damaged') { if (random() < .3) return loot; loot.alpha = n(0, 4); loot.materials = { ore: n(1, 3) }; }
    else if (model === 'crate-standard') { loot.alpha = n(2, 5) + Math.floor(danger / 2); loot.beta = n(1, 3); loot.materials = { ore: n(1, 4), ...(random() < .35 ? { alloy: n(1, 3) } : {}) }; if (random() < .14) loot.items.repairKits = 1; if (random() < .1) loot.items.medkits = 1; }
    else if (model === 'crate-tech') { loot.beta = n(1, 4); loot.materials = { component: n(1, 2 + (danger > 2 ? 1 : 0)), ...(random() < .4 ? { crystal: n(1, 3) } : {}) }; if (random() < .1) loot.items.pulse = 1; }
    else if (model === 'container-storage') { loot.alpha = n(4, 9); loot.beta = n(2, 6); loot.materials = { alloy: n(3, 6), ore: n(4, 8), ...(random() < .3 ? { plating: n(1, 4) } : {}) }; if (random() < .3) loot.fuel = n(8, 24); }
    else { loot.alpha = n(3, 8); loot.beta = n(4, 9); loot.materials = { osmium: n(1, 2 + (danger > 4 ? 1 : 0)), component: n(2, 4), ...(random() < .35 ? { anomaly: 1 } : {}) }; const gift = pick([['repairKits', 3], ['medkits', 3], ['ion', 2], ['rail', 1.5], ['externalShieldKits', 1]], random)[0]; loot.items[gift] = gift === 'repairKits' || gift === 'medkits' ? 2 : 1; if (danger >= 5 && random() < .3) loot.researchCores = 1; }
    loot.materials = sanitizeMaterials(loot.materials);
    return loot;
}
function tankState(model, region, kind, random) {
    const max = model === 'tank-large' ? 130 : model === 'tank-medium' ? 64 : 28, roll = random();
    const volatile = random() < (kind.volatile || .1) * (model === 'tank-small' ? .6 : 1);
    const empty = region.kind === 'depot' ? .14 : .26, ratio = volatile ? .55 + random() * .4 : roll < empty ? 0 : roll < .6 ? .15 + random() * .35 : .6 + random() * .4;
    return { kind: 'tank', fuelMax: max, fuel: Math.round(max * ratio), volatile: volatile && ratio > 0, exploded: false };
}

function placePoint(region, placed, clear, size, random) {
    for (let attempt = 0; attempt < 70; attempt++) {
        const cluster = region.clusters[Math.floor(random() * region.clusters.length)], grouped = random() < .62;
        const angle = random() * Math.PI * 2, spread = grouped ? Math.sqrt(random()) * region.radius * .3 : Math.sqrt(random()) * region.radius;
        const x = (grouped ? cluster.x : region.x) + Math.cos(angle) * spread, y = (grouped ? cluster.y : region.y) + Math.sin(angle) * spread;
        if (Math.hypot(x - region.x, y - region.y) > region.radius - size * .4) continue;
        const margin = 26 + attempt * -.15;
        if (placed.some(other => Math.hypot(other.x - x, other.y - y) < (other.reach + size) * .5 + margin)) continue;
        if (clear.some(other => Math.hypot(other.x - x, other.y - y) < other.radius + size * .5)) continue;
        return { x: Math.round(x), y: Math.round(y) };
    }
    return null;
}

function regionEntity(region, index, model, type, point, width, height, rotation, state) {
    return {
        id: `${region.id}-${String(index + 1).padStart(3, '0')}`, regionId: region.id, type, model, name: ENTITY_LABELS[model] || model,
        x: point.x, y: point.y, baseX: point.x, baseY: point.y, rotation, size: 1, width: Math.round(width), height: Math.round(height),
        discovered: false, identified: false, state, condition: ''
    };
}

function buildRegion(definition, clear) {
    const kind = REGION_KINDS[definition.kind], random = seededRandom(hashText(`region:${definition.id}`)), placed = [], entities = [];
    const region = { ...definition, clusters: Array.from({ length: Math.max(2, Math.round(definition.count / 13)) }, () => { const a = random() * Math.PI * 2, r = Math.sqrt(random()) * definition.radius * .76; return { x: definition.x + Math.cos(a) * r, y: definition.y + Math.sin(a) * r }; }) };
    const add = (model, type, width, height, rotation, makeState) => {
        const reach = Math.max(width, height), point = placePoint(region, placed, clear, reach, random);
        if (!point) return null;
        const entity = regionEntity(region, entities.length, model, type, point, width, height, rotation, makeState());
        placed.push({ ...point, reach }); entities.push(entity); return entity;
    };
    const enrich = materials => { for (const id of Object.keys(materials)) materials[id] = Math.max(1, Math.round(materials[id] * (kind.yield || 1))); return materials; };
    const rock = (variant, span, height) => () => { const materials = sanitizeMaterials(enrich(asteroidMaterials(variant, span / 92, definition.danger, random))); return { kind: 'harvest', materials, initial: materialTotal(materials), scanned: false, volatile: false }; };
    if (kind.family === 'special') buildSpecial(definition, kind, random, add, rock, placed);
    else if (kind.family === 'asteroids') {
        for (let i = 0; i < definition.count; i++) {
            // Large rocks are placed first so that medium and small ones settle between them.
            const rank = i / definition.count, variant = pick(kind.variants, random)[0];
            const span = rank < .13 ? 230 + random() * 190 : rank < .5 ? 104 + random() * 78 : 44 + random() * 46;
            const width = span * (variant === 'metal' ? 1.16 : 1), height = span * (.68 + random() * .26);
            const entity = add(`asteroid-${variant}`, 'asteroid', width, height, 0, () => {
                const materials = sanitizeMaterials(asteroidMaterials(variant, span / 92, definition.danger, random));
                return { kind: 'harvest', materials, initial: materialTotal(materials), scanned: false, volatile: variant === 'fractured' && span < 200 && random() < (kind.volatile || 0) };
            });
            if (entity && kind.drifters && span < 130 && random() < kind.drifters * 1.7) entity.drift = { radius: Math.round(60 + random() * 90), speed: +(0.16 + random() * .2).toFixed(3), phase: +(random() * 6.28).toFixed(2) };
        }
    } else {
        const rareCount = definition.danger >= 4 ? 3 : definition.danger >= 3 ? 2 : definition.count > 60 ? 1 : 0;
        const plan = [...Array(rareCount).fill('rare'), ...Array.from({ length: definition.count - rareCount }, () => pick(kind.variants, random)[0])];
        if (definition.id === 'derive-pionnier') plan.splice(0, 4, 'tank', 'container', 'container', 'tech');
        plan.sort((a, b) => (b === 'vestige') - (a === 'vestige'));
        for (const family of plan) {
            const row = family === 'rare' ? ['container-rare', 1, 58, 52] : family === 'tank' && definition.kind === 'depot' ? DEBRIS_MODELS.tank[Math.floor(random() * 3)] : pick(DEBRIS_MODELS[family], random), scale = family === 'container' || family === 'rare' ? 1 : .82 + random() * .5;
            const model = row[0], type = family === 'container' || family === 'rare' ? 'container' : 'debris';
            add(model, type, row[2] * scale, row[3] * scale, (random() - .5) * (family === 'vestige' ? 6.28 : 2.4), () => {
                if (type === 'container') return { kind: 'container', opened: false, loot: containerLoot(model, definition.danger, random) };
                if (family === 'tank') return tankState(model, definition, kind, random);
                const materials = sanitizeMaterials(debrisMaterials(model, definition.danger, random));
                return { kind: 'harvest', materials, initial: materialTotal(materials), scanned: false };
            });
        }
        const firstTank = entities.find(entity => entity.state.kind === 'tank');
        if (definition.id === 'derive-pionnier' && firstTank) Object.assign(firstTank.state, { fuel: Math.round(firstTank.state.fuelMax * .55), volatile: false });
    }
    const nests = buildNests(definition, kind, entities, random);
    addFinds(region, kind, entities, nests, placed, clear);
    return { entities, nests };
}

function containerState(model, definition, random) {
    const loot = rollContainer(model, definition.danger, REGION_KINDS[definition.kind].materials, random), locked = random() < CONTAINERS[model].locked, tainted = random() < .45;
    loot.materials = sanitizeMaterials(loot.materials);
    return { kind: 'container', opened: false, loot, ...(locked ? { locked: true } : {}), ...(tainted && ['spores', 'quarantine'].includes(definition.environment) ? { contaminated: true } : {}) };
}
function buildSpecial(definition, kind, random, add, rock, placed) {
    for (const [dx, dy] of definition.wells || []) placed.push({ x: definition.x + dx, y: definition.y + dy, reach: 230 });
    const plan = Array.from({ length: definition.count }, () => pick(kind.mix, random)[0]).sort((a, b) => (b === 'd:vestige') - (a === 'd:vestige'));
    let rocks = plan.filter(entry => entry.startsWith('a:')).length, large = Math.round(rocks * .14), medium = Math.round(rocks * .5);
    plan.sort((a, b) => (b === 'd:vestige') - (a === 'd:vestige') || b.startsWith('a:') - a.startsWith('a:'));
    for (const entry of plan) {
        const [family, name] = entry.split(':');
        if (family === 'a') {
            const span = large-- > 0 ? 220 + random() * 180 : medium-- > 0 ? 104 + random() * 78 : 46 + random() * 46;
            add(`asteroid-${name}`, 'asteroid', span * (name === 'metal' ? 1.16 : 1), span * (.68 + random() * .26), 0, rock(name, span)); continue;
        }
        if (family === 'c') { const spec = CONTAINERS[name]; add(name, 'container', spec.width, spec.height, (random() - .5) * 2.4, () => containerState(name, definition, random)); continue; }
        const row = pick(DEBRIS_MODELS[name], random), scale = name === 'container' ? 1 : .82 + random() * .5;
        add(row[0], name === 'container' ? 'container' : 'debris', row[2] * scale, row[3] * scale, (random() - .5) * (name === 'vestige' ? 6.28 : 2.4), () => {
            if (name === 'container') return { kind: 'container', opened: false, loot: containerLoot(row[0], definition.danger, random) };
            if (name === 'tank') return tankState(row[0], definition, kind, random);
            const materials = sanitizeMaterials(debrisMaterials(row[0], definition.danger, random)); return { kind: 'harvest', materials, initial: materialTotal(materials), scanned: false };
        });
    }
}
/** V13 finds: extra containers, tanks still bolted to a wreck, unique modules and discoveries. */
function addFinds(region, kind, entities, nests, placed, clear) {
    const random = seededRandom(hashText(`finds:${region.id}`)); let index = 0;
    const push = (model, type, width, height, rotation, state, point, id) => { const entity = { ...regionEntity(region, 0, model, type, point, width, height, rotation, state), id: id || `${region.id}-x${String(++index).padStart(2, '0')}` }; entities.push(entity); placed.push({ ...point, reach: Math.max(width, height) }); return entity; };
    const spot = size => placePoint(region, placed, clear, size, random) || { x: region.x + Math.round((random() - .5) * region.radius), y: region.y + Math.round((random() - .5) * region.radius) };
    const hulls = entities.filter(entity => ['wreck-section', 'shuttle-half', 'engine-bell'].includes(entity.model));
    for (const [model, count] of EXTRAS[region.kind] || []) for (let i = 0; i < count; i++) {
        if (model === 'tank-wreck') {
            const host = hulls[Math.floor(random() * hulls.length)], damaged = random() < .4, max = 90, ratio = damaged ? random() < .3 ? 0 : .3 + random() * .4 : .45 + random() * .5; if (!host) continue;
            hulls.splice(hulls.indexOf(host), 1); const c = Math.cos(host.rotation), s = Math.sin(host.rotation), reach = host.height * .5 + 4;
            push(model, 'debris', 82, 38, host.rotation, { kind: 'tank', fuelMax: max, fuel: Math.round(max * ratio), volatile: false, damaged, exploded: false, host: host.id }, { x: Math.round(host.x - s * reach), y: Math.round(host.y + c * reach) }); continue;
        }
        const spec = CONTAINERS[model]; push(model, 'container', spec.width, spec.height, (random() - .5) * 2.4, containerState(model, region, random), spot(Math.max(spec.width, spec.height)));
    }
    const guard = (entity, id) => { const table = region.nestTable || kind.nests; if (region.danger < 2 || !table.length) return; const angle = random() * Math.PI * 2; nests.push({ id: `${region.id}-${id}`, species: table[0][0], guard: entity.id, x: Math.round(entity.x + Math.cos(angle) * 96), y: Math.round(entity.y + Math.sin(angle) * 96) }); };
    for (const cache of MODULE_CACHES.filter(item => item.region === region.id)) {
        const state = containerState('chest-tech', region, random); state.locked = true; state.loot.items = { [cache.item]: 1 };
        guard(push('chest-tech', 'container', 52, 46, 0, state, spot(60), `${region.id}-module`), 'nest-module');
    }
    for (const [id, discovery] of Object.entries(DISCOVERIES)) if (discovery.region === region.id) guard(push('relic', 'container', 74, 74, 0, { kind: 'discovery', discovery: id, opened: false }, spot(90), `discovery-${id}`), 'nest-relic');
}
export { forceLoot };

function buildNests(definition, kind, entities, random) {
    const nests = [], worth = entity => entity.state.kind === 'container' ? (entity.model === 'container-rare' ? 9 : 4) : entity.state.kind === 'tank' ? entity.state.fuel / 24 : materialTotal(entity.state.materials) / 4 + (entity.state.materials?.osmium || 0) * 2;
    const spots = [...entities].sort((a, b) => worth(b) - worth(a)), used = [];
    for (let i = 0; i < definition.nests && regionNests(definition).length; i++) {
        const species = pick(regionNests(definition), random)[0];
        // Guardians hold the best finds; the others settle anywhere far enough from a previous nest.
        const pool = species === 'carapace' ? spots : species === 'gnawer' ? spots.filter(entity => entity.state.materials?.ore) : [...entities].sort(() => random() - .5);
        const entity = pool.find(item => !used.some(other => Math.hypot(other.x - item.x, other.y - item.y) < 260)); if (!entity) continue;
        const angle = random() * Math.PI * 2, reach = Math.max(entity.width, entity.height) * .5 + 44;
        used.push(entity); nests.push({ id: `${definition.id}-nest-${i + 1}`, species, guard: entity.id, x: Math.round(entity.x + Math.cos(angle) * reach), y: Math.round(entity.y + Math.sin(angle) * reach) });
    }
    if (definition.rare) nests.push({ id: `${definition.id}-matriarch`, species: 'matriarch', guard: null, x: definition.x + Math.round((random() - .5) * definition.radius * .5), y: definition.y + Math.round((random() - .5) * definition.radius * .5) });
    return nests;
}

let cache = null;
/** Deterministic: the same ids, positions and first contents on every load, before saved changes apply. */
export function generateRegions(clear = []) {
    const key = JSON.stringify(clear);
    if (!cache || cache.key !== key) {
        const built = REGIONS.map(definition => [definition.id, buildRegion(definition, clear)]);
        cache = { key, json: JSON.stringify(built) };
    }
    const entities = [], nests = {};
    for (const [id, region] of JSON.parse(cache.json)) { entities.push(...region.entities); nests[id] = region.nests; }
    return { entities, nests };
}

/** Older clusters gain a small, finite yield, seeded by id so that no saved coordinate moves. */
export function legacyYield(entity) {
    const random = seededRandom(hashText(`yield:${entity.id}`));
    for (let i = 0; i < 3; i++) random();
    if (entity.type === 'asteroid') return { ore: Math.max(1, Math.round((1 + random() * 2.6) * (entity.model === 'large-asteroid' ? 3 : 1))) };
    if (entity.model === 'hull-fragment' || entity.model === 'metal-panel') return random() < .5 ? { ore: between(random, 1, 2) } : { alloy: 1 };
    if (entity.model === 'engine-fragment') return random() < .5 ? { component: 1 } : { alloy: 1 };
    if (entity.model === 'equipment') return { component: 1 };
    return {};
}

// ---- Discovery -------------------------------------------------------------------------------
export const REGION_STATUS = ['unknown', 'detected', 'discovered', 'visited'];
export const REGION_DETECTION_RANGE = 2400;

export function createRegionStates(raw = null) {
    const source = raw && typeof raw === 'object' ? raw : {}, states = {};
    for (const region of REGIONS) {
        const saved = source[region.id] && typeof source[region.id] === 'object' ? source[region.id] : {};
        states[region.id] = {
            status: REGION_STATUS.includes(saved.status) ? saved.status : 'unknown',
            at: Number.isFinite(saved.at) ? Math.max(0, saved.at) : 0,
            cleared: Array.isArray(saved.cleared) ? [...new Set(saved.cleared.filter(id => typeof id === 'string' && id.length < 120))].slice(0, 64) : [],
            wounded: Object.fromEntries(Object.entries(saved.wounded && typeof saved.wounded === 'object' ? saved.wounded : {}).filter(([id, hp]) => id.length < 120 && Number.isFinite(hp) && hp > 0).slice(0, 64))
        };
    }
    return states;
}
export const regionById = id => REGIONS.find(region => region.id === id) || null;
export const regionKind = region => REGION_KINDS[region?.kind] || null;
export function regionAt(point, margin = 0) {
    let best = null, bestGap = Infinity;
    for (const region of REGIONS) {
        const gap = Math.hypot(point.x - region.x, point.y - region.y) - region.radius - margin;
        if (gap <= 0 && gap < bestGap) { best = region; bestGap = gap; }
    }
    return best;
}
/** Raises a region's status, never lowers it. Returns the new status or ''. */
export function advanceRegion(spatial, regionId, status, at = 0) {
    const state = spatial?.regions?.[regionId], region = regionById(regionId);
    if (!state || !region || REGION_STATUS.indexOf(status) <= REGION_STATUS.indexOf(state.status)) return '';
    state.status = status; state.at = at || state.at;
    if (status !== 'detected') for (const [index, [dx, dy, radius]] of (region.hazards || []).entries()) {
        const id = `${region.id}-hazard-${index + 1}`;
        if (!spatial.discovery.hazards.some(hazard => hazard.id === id)) spatial.discovery.hazards.push({ id, name: region.name, x: region.x + dx, y: region.y + dy, radius, discoveredAt: at });
    }
    spatial.revision++;
    return status;
}
/** Follows the traveller's real position: nothing is revealed from afar except a faint signal. */
export function surveyRegions(spatial, point, sight, at = 0) {
    const changes = [];
    for (const region of REGIONS) {
        const gap = Math.hypot(point.x - region.x, point.y - region.y) - region.radius;
        const status = gap < -Math.min(160, region.radius * .2) ? 'visited' : gap < sight ? 'discovered' : gap < REGION_DETECTION_RANGE + sight ? 'detected' : 'unknown';
        const previous = spatial.regions[region.id].status, changed = status === 'unknown' ? '' : advanceRegion(spatial, region.id, status, at);
        if (changed) changes.push({ region, status: changed, previous });
    }
    return changes;
}
/** Long-range sweep, used once every charted sector is known: one faint signal at a time. */
export function detectNextRegion(spatial, point, at = 0) {
    const next = REGIONS.filter(region => spatial.regions[region.id].status === 'unknown').sort((a, b) => Math.hypot(a.x - point.x, a.y - point.y) - Math.hypot(b.x - point.x, b.y - point.y))[0];
    if (!next) return null;
    advanceRegion(spatial, next.id, 'detected', at);
    return next;
}
export function undetectedRegionCount(spatial) {
    return REGIONS.filter(region => spatial.regions[region.id].status === 'unknown').length;
}
export function regionProgress(spatial, regionId) {
    let total = 0, found = 0, spent = 0;
    for (const entity of spatial.entities) if (entity.regionId === regionId) { total++; if (entity.discovered) { found++; if (!entityHasContent(entity)) spent++; } }
    return { total, found, spent, percent: total ? Math.round(found / total * 100) : 0 };
}

// ---- Contents and persistence ----------------------------------------------------------------
export function lootTotal(loot) {
    if (!loot) return 0;
    return (loot.alpha || 0) + (loot.beta || 0) + (loot.fuel || 0) + (loot.researchCores || 0) + materialTotal(loot.materials) + Object.values(loot.items || {}).reduce((sum, value) => sum + value, 0);
}
export function entityHasContent(entity) {
    const state = entity?.state; if (!state) return false;
    if (state.kind === 'discovery') return !state.opened;
    if (state.kind === 'container') return !state.opened || lootTotal(state.loot) > 0;
    if (state.kind === 'tank') return !state.exploded && state.fuel > 0;
    return materialTotal(state.materials) > 0;
}
export function isInteractive(entity) {
    return !!entity?.state && (['container', 'tank', 'harvest', 'discovery'].includes(entity.state.kind) || materialTotal(entity.state.materials) > 0);
}
const amount = value => Math.max(0, Math.min(999_999, Math.floor(Number.isFinite(value) ? value : 0)));

/** Compact record for entities whose state can no longer be derived from the seed alone. */
export function packRegionEntities(entities) {
    const records = {};
    for (const entity of entities) {
        if (!entity.regionId || (!entity.discovered && !entity.state.touched)) continue;
        const state = entity.state, flags = (entity.discovered ? 1 : 0) | (entity.identified ? 2 : 0) | (state.scanned ? 4 : 0) | (state.opened ? 8 : 0) | (state.exploded ? 16 : 0) | (state.touched ? 32 : 0) | (state.kind === 'container' && state.locked === false ? 64 : 0) | (state.forced ? 128 : 0);
        const record = [entity.baseX, entity.baseY, flags];
        if (state.touched && state.kind !== 'discovery') record.push(state.kind === 'container' ? state.loot : state.kind === 'tank' ? { f: state.fuel } : { m: state.materials });
        records[entity.id] = record;
    }
    return records;
}
export function applyRegionRecord(entity, record) {
    const state = entity.state;
    if (Array.isArray(record)) {
        const [x, y, flags = 0, payload] = record;
        // Saved coordinates win over the generated ones, unless they are corrupted.
        if (Number.isFinite(x) && Number.isFinite(y) && Math.hypot(x - entity.baseX, y - entity.baseY) < 30_000) { entity.baseX = entity.x = x; entity.baseY = entity.y = y; }
        entity.discovered = !!(flags & 1); entity.identified = !!(flags & 2);
        if (flags & 4) state.scanned = true;
        if (flags & 8) state.opened = true;
        if (flags & 16) state.exploded = true;
        if (flags & 64 || (state.locked && state.opened)) state.locked = false;
        if (flags & 128) state.forced = true;
        if (state.opened && state.contaminated) state.contaminated = false;
        if (flags & 32) state.touched = true;
        if (flags & 32 && payload && typeof payload === 'object') restoreContent(entity, payload);
    } else if (record && typeof record === 'object') {
        // A complete in-memory entity (tests, exports) merges the same way.
        applyRegionRecord(entity, [record.baseX ?? record.x, record.baseY ?? record.y, (record.discovered ? 1 : 0) | (record.identified ? 2 : 0) | (record.state?.scanned ? 4 : 0) | (record.state?.opened ? 8 : 0) | (record.state?.exploded ? 16 : 0) | (record.state?.touched ? 32 : 0) | (record.state?.locked === false ? 64 : 0) | (record.state?.forced ? 128 : 0), record.state?.kind === 'container' ? record.state.loot : record.state?.kind === 'tank' ? { f: record.state.fuel } : { m: record.state?.materials }]);
    }
    return entity;
}
function restoreContent(entity, payload) {
    const state = entity.state; state.touched = true;
    if (state.kind === 'container') state.loot = { alpha: amount(payload.alpha), beta: amount(payload.beta), fuel: amount(payload.fuel), researchCores: Math.min(999, amount(payload.researchCores)), materials: sanitizeMaterials(payload.materials), items: Object.fromEntries(Object.entries(payload.items || {}).filter(([id, value]) => ITEM_LABELS[id] && amount(value) > 0).map(([id, value]) => [id, Math.min(99, amount(value))])) };
    else if (state.kind === 'tank') state.fuel = Math.min(state.fuelMax, amount(payload.f));
    else state.materials = sanitizeMaterials(payload.m);
}
