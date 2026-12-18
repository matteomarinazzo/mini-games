// V9 materials: like recovered fuel, they live in one global reserve owned by the player.
export const MATERIAL_LIMIT = 9999;

export const RARITIES = {
    common: { name: 'Commun', color: '#b9c9cf' },
    uncommon: { name: 'Peu commun', color: '#7fe1c2' },
    rare: { name: 'Rare', color: '#8fb8ff' },
    exotic: { name: 'Exotique', color: '#e59bff' }
};

// hardness = seconds of drilling per unit with the basic extractor.
export const MATERIALS = {
    ore: { id: 'ore', name: 'Minerai ferreux', rarity: 'common', color: '#e0a06c', hardness: .55, use: 'Réparations de coque, extracteur, composants.' },
    alloy: { id: 'alloy', name: 'Alliage spatial', rarity: 'uncommon', color: '#9fc6d6', hardness: .8, use: 'Moteurs, réservoirs et blindage de coque.' },
    crystal: { id: 'crystal', name: 'Cristal énergétique', rarity: 'uncommon', color: '#7ee6f2', hardness: 1, use: 'Cellules de carburant, armes et tourelles.' },
    osmium: { id: 'osmium', name: 'Osmiridium', rarity: 'rare', color: '#a9b8ff', hardness: 1.7, use: 'Dernier niveau des améliorations majeures.' },
    plating: { id: 'plating', name: 'Plaque de blindage', rarity: 'uncommon', color: '#d6bd86', hardness: .9, use: 'Renforcement de la coque.' },
    component: { id: 'component', name: 'Composant technique', rarity: 'uncommon', color: '#86e0a8', hardness: .9, use: 'Réparation des installations et équipements avancés.' },
    bio: { id: 'bio', name: 'Tissu biologique', rarity: 'common', color: '#e58fa6', hardness: .6, use: 'Trousses de soin et filtres anti-contamination.' },
    anomaly: { id: 'anomaly', name: 'Éclat d’anomalie', rarity: 'exotic', color: '#dd8bff', hardness: 2.4, use: 'Bouclier à anomalie.' }
};
export const MATERIAL_IDS = Object.keys(MATERIALS);

const whole = value => Math.max(0, Math.min(MATERIAL_LIMIT, Math.floor(Number.isFinite(value) ? value : 0)));

export function createMaterialBag(raw = null) {
    const source = raw && typeof raw === 'object' ? raw : {};
    return Object.fromEntries(MATERIAL_IDS.map(id => [id, whole(source[id])]));
}

export function sanitizeMaterials(raw) {
    const source = raw && typeof raw === 'object' ? raw : {}, result = {};
    for (const id of MATERIAL_IDS) { const amount = whole(source[id]); if (amount) result[id] = amount; }
    return result;
}

export function materialTotal(materials) {
    return MATERIAL_IDS.reduce((sum, id) => sum + (materials?.[id] || 0), 0);
}

/** Moves up to `requested` units of one material and returns what really moved. */
export function moveMaterial(bag, source, id, requested = Infinity) {
    if (!bag || !source || !MATERIALS[id]) return 0;
    const moved = Math.min(whole(source[id]), Math.max(0, MATERIAL_LIMIT - (bag[id] || 0)), requested);
    if (moved <= 0) return 0;
    bag[id] = (bag[id] || 0) + moved;
    source[id] -= moved;
    if (source[id] <= 0) delete source[id];
    return moved;
}

export function recoverMaterials(bag, source) {
    const moved = {};
    for (const id of MATERIAL_IDS) { const amount = moveMaterial(bag, source, id); if (amount) moved[id] = amount; }
    return moved;
}

export function missingForCost(stock, bag, cost) {
    const missing = {};
    for (const [key, field] of [['a', 'a'], ['b', 'b'], ['researchCores', 'researchCores']]) {
        const lack = (cost?.[key] || 0) - (stock?.[field] || 0);
        if (lack > 0) missing[key] = lack;
    }
    for (const [id, amount] of Object.entries(cost?.m || {})) if ((bag?.[id] || 0) < amount) (missing.m ||= {})[id] = amount - (bag?.[id] || 0);
    return missing;
}

export function canPayCost(stock, bag, cost) {
    return !!cost && Object.keys(missingForCost(stock, bag, cost)).length === 0;
}

/** Atomic: either every Alpha, Bêta, core and material is paid, or nothing changes. */
export function payMixedCost(stock, bag, cost) {
    if (!stock || !bag || !canPayCost(stock, bag, cost)) return false;
    stock.a -= cost.a || 0;
    stock.b -= cost.b || 0;
    if (cost.researchCores) stock.researchCores = (stock.researchCores || 0) - cost.researchCores;
    for (const [id, amount] of Object.entries(cost.m || {})) bag[id] -= amount;
    return true;
}

// Alpha and Bêta stay part of every recipe: materials complete them, they never replace them.
export const RECIPES = [
    { id: 'repairKit', section: 'build', icon: '⚒', name: 'Kits de réparation ×2', description: 'Deux kits de coque usinés dans le minerai, moins gourmands en Alpha que l’achat direct.', costs: [{ a: 4, b: 1, m: { ore: 8 } }], repeatable: true },
    { id: 'component', section: 'build', icon: '⌬', name: 'Composant technique', description: 'Pièce de rechange pour les installations, les moteurs et les améliorations avancées.', costs: [{ a: 2, b: 2, m: { ore: 6, alloy: 2 } }], repeatable: true },
    { id: 'medkit', section: 'build', icon: '✚', name: 'Trousse de soin', description: 'Synthétisée à partir des tissus récupérés sur les créatures.', costs: [{ a: 3, b: 1, m: { bio: 5 } }], repeatable: true },
    { id: 'fuelCell', section: 'build', icon: '⛽', name: 'Cellule de carburant', description: 'Convertit des cristaux en 35 unités versées dans la réserve globale.', costs: [{ b: 3, m: { crystal: 3 } }], repeatable: true },
    { id: 'oxygenCell', section: 'build', icon: '◉', name: 'Cellule d’oxygène', description: 'Réserve d’urgence : rend 45 secondes d’oxygène pendant une sortie.', costs: [{ a: 3, b: 1, m: { alloy: 1, crystal: 1 } }], repeatable: true },
    { id: 'decontaminant', section: 'build', icon: '☣', name: 'Décontaminant', description: 'Retire 60 % de contamination de la combinaison, dehors comme à bord.', costs: [{ a: 2, b: 2, m: { bio: 4 } }], repeatable: true },
    { id: 'decoder', section: 'build', icon: '⌗', name: 'Décodeur', description: 'Ouvre un conteneur verrouillé sans abîmer ce qu’il contient.', costs: [{ a: 3, b: 3, m: { component: 2, crystal: 1 } }], repeatable: true },
    { id: 'surgeKit', section: 'build', icon: 'ϟ', needs: 'ion-heart', name: 'Parasurtenseur', description: 'S’installe sur un vaisseau : les éclairs ne coupent plus ses moteurs et n’usent plus ses systèmes.', costs: [{ a: 12, b: 10, m: { component: 4, crystal: 6 } }], repeatable: true },
    { id: 'hullRepair', section: 'repair', icon: '⬡', name: 'Réparation structurelle', description: 'Restaure 45 points sur toutes les sections de coque abîmées et 60 points sur chaque bouclier extérieur. Remet aussi 40 points d’intégrité aux systèmes usés.', costs: [{ a: 3, b: 1, m: { ore: 10, alloy: 2 } }], repeatable: true },
    { id: 'extractor', section: 'upgrade', icon: '⛏', name: 'Extracteur de minerai', description: 'Accélère l’extraction des astéroïdes et la découpe des débris.', costs: [{ a: 6, b: 2, m: { ore: 12 } }, { a: 12, b: 6, m: { alloy: 8, component: 3 } }, { a: 20, b: 12, m: { crystal: 8, component: 5, osmium: 2 } }] },
    { id: 'weapon', section: 'upgrade', icon: '⌁', name: 'Pistolet à lentille', description: 'Ajoute 5 points de dégâts par tir au pistolet de la combinaison.', costs: [{ a: 10, b: 6, m: { ore: 10, component: 2 } }, { a: 18, b: 10, m: { crystal: 6, component: 4 } }, { a: 28, b: 18, m: { crystal: 10, osmium: 4 } }] },
    { id: 'filter', section: 'upgrade', icon: '◌', name: 'Filtre anti-contamination', description: 'Ralentit la contamination et réduit la surconsommation d’oxygène dans les zones contaminées ou irradiées.', costs: [{ a: 10, b: 6, m: { bio: 8, component: 2 } }, { a: 18, b: 12, m: { bio: 14, crystal: 5, component: 3 } }] },
    { id: 'hull', section: 'upgrade', icon: '▰', vessel: true, name: 'Blindage de coque', description: 'Réduit de 18 % par niveau les dégâts infligés à la coque de ce vaisseau. Au niveau 3, les radiations et les particules abrasives ne l’atteignent plus.', costs: [{ a: 12, b: 5, m: { plating: 6, ore: 12 } }, { a: 20, b: 9, m: { plating: 10, alloy: 8 } }, { a: 30, b: 15, m: { plating: 14, alloy: 12, osmium: 3 } }] },
    { id: 'engine', section: 'upgrade', icon: '➤', vessel: true, primary: true, name: 'Propulseurs optimisés', description: 'Poussée +14 % et consommation −10 % par niveau pour le vaisseau principal.', costs: [{ a: 12, b: 6, m: { alloy: 8, component: 3 } }, { a: 20, b: 12, m: { alloy: 12, crystal: 6, component: 5 } }, { a: 32, b: 20, m: { crystal: 12, osmium: 5, component: 8 } }] },
    { id: 'tank', section: 'upgrade', icon: '⛽', vessel: true, primary: true, name: 'Réservoir auxiliaire', description: 'Augmente de 70 unités la capacité du réservoir du vaisseau principal.', costs: [{ a: 10, b: 4, m: { alloy: 10, ore: 14 } }, { a: 18, b: 9, m: { alloy: 16, plating: 6 } }] },
    { id: 'turretCrystal', section: 'upgrade', icon: '✳', name: 'Focales de tourelle', description: 'Augmente de 20 % par niveau les dégâts de toutes les tourelles.', costs: [{ a: 20, b: 12, m: { crystal: 8, component: 4 } }, { a: 32, b: 20, m: { crystal: 14, osmium: 4 } }] },
    // V14: pockets of the spatial suit. Sold in the Suit tab; the first level only asks for Alpha and Bêta.
    { id: 'storage', section: 'suit', icon: '▤', name: 'Compartiments de combinaison', description: 'Ajoute des compartiments étanches à la combinaison : plus d’Alpha et de Bêta rapportés à chaque sortie, sur tous les vaisseaux.', costs: [{ a: 10, b: 5 }, { a: 20, b: 10, m: { alloy: 6, component: 2 } }, { a: 34, b: 18, m: { alloy: 12, plating: 6, component: 5 } }, { a: 52, b: 28, m: { osmium: 6, crystal: 8, component: 8 } }] },
    { id: 'anomalyShield', section: 'upgrade', icon: '◈', name: 'Bouclier à anomalie', description: 'Ajoute 40 points de capacité au bouclier énergétique personnel.', costs: [{ a: 25, b: 20, m: { anomaly: 3, crystal: 8 } }] },
    // Plans unlocked by the one-off discoveries of V13.
    { id: 'overdrive', section: 'upgrade', icon: '⏩', needs: 'proto-drive', vessel: true, primary: true, name: 'Surrégime', description: 'Vitesse maximale du vaisseau principal +25 %.', costs: [{ a: 26, b: 18, m: { osmium: 6, component: 6, crystal: 8 } }] },
    { id: 'purifier', section: 'upgrade', icon: '❋', needs: 'lazaret-data', name: 'Purificateur', description: 'À bord, le support vital élimine la contamination deux fois plus vite.', costs: [{ a: 14, b: 12, m: { bio: 12, component: 4 } }] },
    { id: 'phase', section: 'upgrade', icon: '◈', needs: 'ancient-module', name: 'Bouclier de phase', description: 'Le bouclier personnel se recharge deux fois plus vite et deux fois plus tôt.', costs: [{ a: 24, b: 24, m: { anomaly: 4, osmium: 4 } }] },
    { id: 'singularity', section: 'upgrade', icon: '✺', needs: 'void-lens', name: 'Foreuse à singularité', description: 'Accélère encore l’extraction de 50 %, tous matériaux confondus.', costs: [{ a: 22, b: 16, m: { anomaly: 2, osmium: 4, crystal: 6 } }] }
];
export const recipeById = id => RECIPES.find(recipe => recipe.id === id) || null;

/** Damaged installations can be rebuilt with spare parts when Alpha or Bêta run short. */
export function sparePartCost(repairCost) {
    const weight = (repairCost?.a || 0) + (repairCost?.b || 0) * 1.5;
    return { m: { component: Math.max(1, Math.round(weight / 5)), alloy: Math.max(1, Math.round(weight / 8)) } };
}

/** Alpha + Bêta places carried by the suit, from the original ten to the last level. */
export const SUIT_STORAGE = [10, 16, 24, 34, 46];
export const suitCapacity = equipment => SUIT_STORAGE[Math.max(0, Math.min(SUIT_STORAGE.length - 1, Math.round(equipment?.storageLevel) || 0))];

export const EXTRACTOR_POWER = [1, 1.6, 2.4, 3.5];
export function extractionSeconds(materialId, extractorLevel = 0) {
    const power = EXTRACTOR_POWER[Math.max(0, Math.min(EXTRACTOR_POWER.length - 1, extractorLevel | 0))];
    return (MATERIALS[materialId]?.hardness || 1) / power;
}
/** Soft materials come out first, rare hard ones last. */
export function nextExtractable(materials) {
    return MATERIAL_IDS.filter(id => materials?.[id] > 0).sort((a, b) => MATERIALS[a].hardness - MATERIALS[b].hardness)[0] || null;
}
