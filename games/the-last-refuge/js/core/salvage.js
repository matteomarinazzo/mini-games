import { MATERIALS } from './materials.js';

// V13 salvage catalogue: containers, recoverable gear and one-off discoveries.
// Loot rows are [what, min, max, chance, minimum danger]; "m:" is a material, "i:" an equipment field.
export const CONTAINERS = {
    'crate-military': { name: 'Caisse militaire', width: 50, height: 40, locked: .75, hint: 'Défense, blindage et munitions probables.', loot: [['beta', 2, 5, 1], ['m:plating', 2, 4, 1], ['m:component', 1, 2, .5], ['i:pulse', 1, 1, .22], ['i:ion', 1, 1, .16, 3], ['i:rail', 1, 1, .12, 4], ['i:externalShieldKits', 1, 1, .12, 3], ['i:surgeKits', 1, 1, .12, 3], ['i:decoders', 1, 1, .25]] },
    'container-industrial': { name: 'Conteneur industriel', width: 88, height: 52, locked: 0, hint: 'Matériaux de réparation probables.', loot: [['alpha', 3, 7, 1], ['m:ore', 4, 9, 1], ['m:alloy', 2, 5, .9], ['i:repairKits', 1, 2, .55], ['i:hullRegenKits', 1, 1, .08, 3]] },
    'chest-tech': { name: 'Coffre technologique', width: 48, height: 42, locked: .9, hint: 'Composants rares probables.', loot: [['beta', 2, 4, .8], ['m:component', 2, 4, 1], ['m:crystal', 2, 4, .8], ['m:osmium', 1, 2, .6, 2], ['m:anomaly', 1, 1, .22, 4], ['researchCores', 1, 1, .1, 4], ['i:decoders', 1, 1, .4]] },
    'storage-module': { name: 'Module de stockage détaché', width: 74, height: 58, locked: 0, hint: 'Réserves variées d’un ancien équipage.', loot: [['alpha', 4, 9, 1], ['beta', 2, 5, .9], ['m:alloy', 1, 3, .6], ['m:bio', 1, 3, .35], ['i:medkits', 1, 1, .3]] },
    capsule: { name: 'Capsule de récupération', width: 58, height: 38, locked: 0, hint: 'Matériel de survie probable.', loot: [['i:oxygenCells', 1, 2, 1], ['i:medkits', 1, 1, .6], ['i:decontaminants', 1, 1, .6], ['m:bio', 1, 3, .5], ['alpha', 1, 3, .6]] },
    'fuel-canister': { name: 'Conteneur de carburant', width: 46, height: 36, locked: 0, hint: 'Carburant conditionné.', loot: [['fuel', 14, 32, 1], ['m:alloy', 1, 1, .4]] },
    'energy-cell': { name: 'Module énergétique', width: 44, height: 34, locked: 0, hint: 'Énergie stockée : cristaux et carburant.', loot: [['m:crystal', 2, 4, 1], ['fuel', 6, 16, .8], ['m:component', 1, 1, .35]] }
};
export const ITEMS = {
    medkits: { name: 'Trousse de soin' }, repairKits: { name: 'Kit de réparation' }, externalShieldKits: { name: 'Générateur de bouclier' }, pulse: { name: 'Tourelle laser' }, ion: { name: 'Tourelle à ions' }, rail: { name: 'Tourelle rail' },
    oxygenCells: { name: 'Cellule d’oxygène', use: 'Rend 45 s d’oxygène dehors (touche O).' }, decontaminants: { name: 'Décontaminant', use: 'Retire 60 % de contamination (touche C).' }, decoders: { name: 'Décodeur', use: 'Ouvre un verrou sans abîmer le contenu.' },
    surgeKits: { name: 'Parasurtenseur', use: 'S’installe sur un vaisseau : les éclairs ne coupent plus ses systèmes.' }, hullRegenKits: { name: 'Module d’autoréparation', use: 'S’installe sur un vaisseau : sa coque se répare lentement.' },
    visorModule: { name: 'Visière spectrale', unique: true, use: 'Restaure l’essentiel de la visibilité dans les nébuleuses.' }, insulatorModule: { name: 'Isolant diélectrique', unique: true, use: 'Divise par deux les dégâts des éclairs et raccourcit les coupures.' },
    sealModule: { name: 'Joints renforcés', unique: true, use: 'Réduit de 60 % l’abrasion de la combinaison.' }, magnetModule: { name: 'Grappin magnétique', unique: true, use: 'Attire les vestiges proches pendant les sorties.' }
};
export const MODULE_IDS = Object.keys(ITEMS).filter(id => ITEMS[id].unique);

// Each module exists once in the world, in a fixed chest of a fitting region.
export const MODULE_CACHES = [
    { region: 'nebuleuse-opale', item: 'visorModule' }, { region: 'voile-ion', item: 'insulatorModule' }, { region: 'entrepots-zenith', item: 'magnetModule' }, { region: 'marais-spores', item: 'sealModule' }
];
export const DISCOVERIES = {
    'star-chart': { region: 'havre-lys', name: 'Carte stellaire des Anciens', tint: '#9fe0c0', benefit: 'Révèle la position de toutes les régions, sans les identifier.' },
    'proto-drive': { region: 'chantier-orbital', name: 'Prototype de propulsion', tint: '#7ee6f2', recipe: 'overdrive', benefit: 'Débloque le plan « Surrégime » : vitesse maximale du vaisseau +25 %.' },
    'lazaret-data': { region: 'flotte-lazaret', name: 'Dossier médical du Lazaret', tint: '#d6d24e', recipe: 'purifier', benefit: 'Débloque le plan « Purificateur » : décontamination à bord deux fois plus rapide.' },
    'ion-heart': { region: 'orage-tesla', name: 'Cœur ionique', tint: '#7fb4ff', recipe: 'surgeKit', benefit: 'Débloque la fabrication de parasurtenseurs.' },
    'void-lens': { region: 'ceinture-gamma', name: 'Lentille du vide', tint: '#ffd34d', recipe: 'singularity', benefit: 'Débloque le plan « Foreuse à singularité » : extraction encore plus rapide.' },
    'xeno-archive': { region: 'nebuleuse-pourpre', name: 'Archive xénobiologique', tint: '#e07bb0', benefit: 'Identifie toutes les créatures et augmente de 15 % les dégâts du pistolet.' },
    'ancient-module': { region: 'puits-charon', name: 'Module des Anciens', tint: '#c88bff', recipe: 'phase', benefit: 'Débloque le plan « Bouclier de phase » : recharge du bouclier bien plus rapide.' },
    hesperia: { region: 'tempete-silice', name: 'Cargaison de l’Hespérie', tint: '#e8b27a', benefit: 'Cargaison exceptionnelle : osmiridium, éclats d’anomalie, composants, alliages, carburant et un module d’autoréparation.', loot: { alpha: 0, beta: 0, fuel: 120, researchCores: 1, materials: { osmium: 6, anomaly: 2, component: 8, alloy: 12 }, items: { hullRegenKits: 1 } } }
};
export const DISCOVERY_IDS = Object.keys(DISCOVERIES);

// Lockers aboard the wrecks: same objects, same states, positions in tiles of the ship plan.
export const INTERIOR_CACHES = {
    'orphee-interior': [{ id: 'cabin', model: 'capsule', roomId: 'habitat', x: 23, y: 22 }, { id: 'hold', model: 'crate-standard', roomId: 'storage', x: 37, y: 18 }],
    'patrol-interior': [{ id: 'armory', model: 'crate-military', roomId: 'storage', x: 22, y: 21 }, { id: 'bridge', model: 'chest-tech', roomId: 'habitat', x: 26, y: 22 }],
    'kepler-interior': [{ id: 'samples', model: 'chest-tech', roomId: 'storage', x: 36, y: 18 }, { id: 'lab', model: 'capsule', roomId: 'laboratory', x: 25, y: 15, contaminated: true }],
    'cargo-interior': [{ id: 'bay-a', model: 'container-industrial', roomId: 'storage', x: 27, y: 16 }, { id: 'bay-b', model: 'storage-module', roomId: 'storage', x: 33, y: 23 }, { id: 'engine', model: 'fuel-canister', roomId: 'engineering', x: 38, y: 22 }]
};
// Rooms where samples leaked. Restoring the ship's life support cleans them for good.
export const CONTAMINATED_ROOMS = { 'kepler-interior': ['laboratory'], 'cargo-interior': ['storage'] };

export function rollContainer(model, danger, favourites, random) {
    const loot = { alpha: 0, beta: 0, fuel: 0, researchCores: 0, materials: {}, items: {} }, bonus = Math.floor(Math.max(0, danger - 1) / 2);
    for (const [key, min, max, chance, from = 0] of CONTAINERS[model].loot) {
        const hit = random() < chance, amount = min + Math.floor(random() * (max - min + 1 + (key.startsWith('i:') || key === 'researchCores' ? 0 : bonus)));
        if (!hit || danger < from) continue;
        if (key.startsWith('m:')) loot.materials[key.slice(2)] = amount; else if (key.startsWith('i:')) loot.items[key.slice(2)] = amount; else loot[key] = amount;
    }
    // The region leaves its mark: a few units of what it is known for.
    const local = favourites.filter(id => MATERIALS[id]), roll = random(), index = Math.floor(random() * local.length);
    if (local.length && roll < .55) loot.materials[local[index]] = (loot.materials[local[index]] || 0) + 1 + bonus;
    return loot;
}
/** Forcing a lock breaks part of the goods: fixed rule, so reopening or reloading changes nothing. */
export function forceLoot(loot) {
    const keep = value => Math.floor((value || 0) * .6);
    for (const key of ['alpha', 'beta', 'fuel']) loot[key] = keep(loot[key]);
    for (const id of Object.keys(loot.materials || {})) { loot.materials[id] = keep(loot.materials[id]); if (!loot.materials[id]) delete loot.materials[id]; }
    // Solid equipment and unique modules survive; only fragile spares are lost.
    for (const id of ['oxygenCells', 'decontaminants', 'decoders']) if (loot.items?.[id]) { loot.items[id] = keep(loot.items[id]); if (!loot.items[id]) delete loot.items[id]; }
    return loot;
}
export function containerStatus(state, total) {
    if (!state) return 'closed';
    if (state.opened) return total > 0 ? (state.forced ? 'damaged' : 'open') : 'empty';
    return state.locked ? 'locked' : 'closed';
}
export const CONTAINER_STATUS = { closed: 'Fermé', open: 'Ouvert', empty: 'Vide', damaged: 'Endommagé', locked: 'Verrouillé' };
