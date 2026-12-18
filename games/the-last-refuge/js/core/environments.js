// V12 environments: pure data plus the few rules that turn them into numbers.
// A region names an environment; a new kind of zone only needs a row here, never new logic.
export const ENVIRONMENTS = {
    haven: { name: 'Espace calme', icon: '✧', tint: '#9fe0c0', harmful: false, summary: 'Aucune perturbation : un bon endroit pour souffler.', visual: 'motes' },
    mist: { name: 'Brume lumineuse', icon: '☁', tint: '#8fb8ff', harmful: false, summary: 'La visibilité baisse légèrement, sans danger pour la combinaison.', protections: ['visor'], visual: 'nebula', sight: .68 },
    ion: { name: 'Brume ionisée', icon: '☁', tint: '#b79bff', harmful: true, summary: 'Visibilité réduite et décharges faibles qui coupent quelques secondes le pistolet, l’extracteur et le scanner.', protections: ['visor', 'insulator', 'surge'], visual: 'nebula', sight: .52, strikes: { every: 8, warn: 1.9, radius: 105, damage: 6, disrupt: 5, system: 5 } },
    shroud: { name: 'Voile pourpre', icon: '☁', tint: '#e07bb0', harmful: true, summary: 'Nuages très denses : les créatures n’apparaissent qu’au dernier moment.', protections: ['visor'], visual: 'nebula', sight: .42, oxygen: 1.15 },
    spores: { name: 'Spores toxiques', icon: '☣', tint: '#b4e55a', harmful: true, summary: 'Contaminent progressivement la combinaison. Un filtre ralentit leur effet.', protections: ['filter'], visual: 'spores', contamination: 1.5, oxygen: 1.25 },
    quarantine: { name: 'Quarantaine', icon: '☣', tint: '#d6d24e', harmful: true, summary: 'Cargaisons contaminées : leur ouverture aggrave la contamination.', protections: ['filter'], visual: 'spores', contamination: 1.1, oxygen: 1.2 },
    radiation: { name: 'Radiations', icon: '☢', tint: '#ffd34d', harmful: true, summary: 'La combinaison consomme bien plus d’oxygène et les moteurs perdent en rendement. Filtre et blindage de coque protègent.', protections: ['filter', 'hull'], visual: 'rays', oxygen: 2.2, fuel: 1.4, thrust: .75 },
    storm: { name: 'Orage électrique', icon: '⚡', tint: '#7fb4ff', harmful: true, summary: 'Les éclairs sont annoncés par un cercle. Ils blessent, coupent l’équipement et usent les systèmes du vaisseau.', protections: ['insulator', 'surge'], visual: 'storm', strikes: { every: 4.2, warn: 1.6, radius: 125, damage: 17, disrupt: 4, system: 12 } },
    abrasive: { name: 'Particules abrasives', icon: '≋', tint: '#e8b27a', harmful: true, summary: 'Usent la combinaison et la coque tant que l’on reste dans le nuage. Un blindage complet protège le vaisseau.', protections: ['armor', 'seal', 'hull'], visual: 'dust', sight: .7, abrasion: 2.2, hull: 5 },
    gravity: { name: 'Anomalie gravitationnelle', icon: '◎', tint: '#c88bff', harmful: true, summary: 'Des puits attirent lentement tout ce qui passe. Leur cœur broie la combinaison.', protections: ['armor'], visual: 'gravity', oxygen: 1.2, pull: 62, core: 16 }
};
export const CONTAMINATED_ZONE = { name: 'Zone contaminée', icon: '☣', tint: '#ff806c', harmful: true, contamination: 1.2, oxygen: 2 };

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
/** 0 at the edge, 1 once well inside: nobody is hit by full strength on the first step. */
export function zoneIntensity(distance, radius) {
    const t = clamp((radius - distance) / (radius * .3), 0, 1);
    return t * t * (3 - 2 * t);
}
export function emptyConditions() {
    return { regionId: '', environment: null, intensity: 0, hazard: 0, sight: 1, oxygen: 1, contamination: 0, abrasion: 0, hull: 0, fuel: 1, thrust: 1, strikes: null, pullX: 0, pullY: 0, core: 0 };
}
/** Everything the surroundings do at this point of the one persistent world, before any protection. */
export function sampleConditions(point, regions, hazards = []) {
    const result = emptyConditions();
    for (const region of regions) {
        const environment = ENVIRONMENTS[region.environment]; if (!environment) continue;
        const distance = gap(point, region); if (distance >= region.radius) continue;
        const k = zoneIntensity(distance, region.radius); if (k <= result.intensity) continue;
        Object.assign(result, { regionId: region.id, environment: region.environment, intensity: k, sight: 1 - (1 - (environment.sight ?? 1)) * k, oxygen: 1 + ((environment.oxygen ?? 1) - 1) * k, contamination: (environment.contamination || 0) * k, abrasion: (environment.abrasion || 0) * k, hull: (environment.hull || 0) * k, fuel: 1 + ((environment.fuel ?? 1) - 1) * k, thrust: 1 - (1 - (environment.thrust ?? 1)) * k, strikes: environment.strikes && k > .25 ? environment.strikes : null, pullX: 0, pullY: 0, core: 0 });
        for (const [dx, dy, reach] of region.wells || []) {
            const well = { x: region.x + dx, y: region.y + dy }, away = gap(point, well); if (away < 78) result.core = environment.core; if (away >= reach || away < 1) continue;
            const force = environment.pull * (1 - away / reach) ** .7; result.pullX += (well.x - point.x) / away * force; result.pullY += (well.y - point.y) / away * force;
        }
    }
    for (const hazard of hazards) {
        const distance = gap(point, hazard); if (distance >= hazard.radius) continue;
        const k = zoneIntensity(distance, hazard.radius); result.hazard = Math.max(result.hazard, k, .05);
        result.oxygen = Math.max(result.oxygen, CONTAMINATED_ZONE.oxygen); result.contamination = Math.max(result.contamination, CONTAMINATED_ZONE.contamination * k);
    }
    return result;
}

// Existing gear is the protection: filter, armour, scanner, hull plating and exterior shields.
export const FILTER_FACTOR = [1, .55, .2], FILTER_CONTAMINATION = [1, .55, .28];
export function suitExposure(conditions, equipment = {}) {
    const filter = clamp(equipment.filterLevel || 0, 0, 2), insulated = equipment.insulatorModule > 0, dim = 1 - conditions.sight;
    return {
        sight: 1 - dim * (equipment.visorModule > 0 ? .3 : equipment.resourceScanner ? .65 : 1),
        oxygen: 1 + (conditions.oxygen - 1) * FILTER_FACTOR[filter], contamination: conditions.contamination * FILTER_CONTAMINATION[filter],
        abrasion: conditions.abrasion * (1 - .22 * clamp(equipment.armorLevel || 0, 0, 2)) * (equipment.sealModule > 0 ? .4 : 1), core: conditions.core,
        strikes: conditions.strikes && { ...conditions.strikes, damage: conditions.strikes.damage * (insulated ? .5 : 1), disrupt: conditions.strikes.disrupt * (insulated ? .3 : 1) }
    };
}
export function shipExposure(conditions, { hullLevel = 0, surgeArrestor = false } = {}) {
    const open = 1 - clamp(hullLevel, 0, 3) / 3;
    return { hull: conditions.hull * open, fuel: 1 + (conditions.fuel - 1) * open, thrust: 1 - (1 - conditions.thrust) * open, strikes: conditions.strikes && { ...conditions.strikes, system: surgeArrestor ? 0 : conditions.strikes.system, disrupt: surgeArrestor ? 0 : Math.min(2.6, conditions.strikes.disrupt) } };
}

// Contamination is a 0-100 gauge with readable steps.
export const CONTAMINATION_STAGES = [
    { from: 0, name: 'Traces', oxygen: 0, damage: 0, reload: 1 },
    { from: 25, name: 'Légère', oxygen: .25, damage: 0, reload: 1 },
    { from: 50, name: 'Modérée', oxygen: .5, damage: .9, reload: 1.15 },
    { from: 75, name: 'Grave', oxygen: .75, damage: 2.2, reload: 1.5 },
    { from: 100, name: 'Critique', oxygen: 1, damage: 4.5, reload: 1.8 }
];
export function contaminationStage(level) {
    let index = 0; for (let i = 1; i < CONTAMINATION_STAGES.length; i++) if (level >= CONTAMINATION_STAGES[i].from) index = i;
    return { index, ...CONTAMINATION_STAGES[index] };
}
/** Rises with exposure; otherwise recedes slowly outside, faster aboard, quickly with life support. */
export function stepContamination(level, exposure, { aboard = false, lifeSupport = false, boosted = false } = {}, dt = 0) {
    const current = clamp(Number.isFinite(level) ? level : 0, 0, 100);
    if (exposure > .02) return clamp(current + exposure * dt, 0, 100);
    return clamp(current - (lifeSupport ? (boosted ? 12 : 6) : aboard ? 1.2 : .45) * dt, 0, 100);
}
/** Short readable facts for the banner and the place card. */
export function environmentEffects(id) {
    const environment = ENVIRONMENTS[id]; if (!environment) return [];
    return [environment.sight < 1 && 'Visibilité réduite', environment.contamination && 'Contamination progressive', environment.oxygen > 1.4 && 'Oxygène consommé plus vite', environment.strikes && 'Décharges électriques', environment.abrasion && 'Abrasion de la combinaison', environment.hull && 'Usure de la coque', environment.thrust < 1 && 'Moteurs affaiblis', environment.pull && 'Attraction gravitationnelle'].filter(Boolean);
}
