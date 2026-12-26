// NeuroDrive – config.js : données du jeu (versions, surfaces, circuits, véhicules, profils génétiques). Aucune logique de rendu ni de sauvegarde.

/** Toute modification qui change le résultat d'une simulation doit incrémenter `physics` : les records restent liés à leur version. */
export const VERSION = { data: 2, physics: 1, net: 1, score: 2 };
export const DT = 1 / 60;
export const DECIDE = 3;          // une décision du réseau toutes les 3 étapes (20 Hz)
export const G = 9.81;

export const SURF = { ASPHALT: 0, KERB: 1, GRASS: 2, GRAVEL: 3 };
/** grip : adhérence relative ; drag : freinage en m/s² ; push : part de la force moteur transmise. */
export const SURFACES = [
    { id: 'asphalt', grip: 1, drag: 0, push: 1 },
    { id: 'kerb', grip: .93, drag: .25, push: 1 },
    { id: 'grass', grip: .5, drag: 2.6, push: .55 },
    { id: 'gravel', grip: .44, drag: 6.5, push: .4 },
];

/* ─── Circuits ─── corners : [x, y, rayon, demi-largeur, dégagement gauche, dégagement droit] en mètres, dans le sens de marche.
   start : position de la ligne sur la dernière ligne droite (0 à 1). level : difficulté sur 5. after : circuit à valider d'abord.
   ref : temps de référence (s) qui rend les scores comparables d'un circuit à l'autre. targets : objectifs chronométriques (s). prize : prime maximale liée au record.
   Les portes sont espacées d'environ 100 m partout : un cerveau transféré retrouve les mêmes repères. */
export const TRACKS = {
    'training-oval': {
        id: 'training-oval', version: 1, name: 'Training Oval', level: 1, after: null, w: 518, h: 236, checkpoints: 10, start: .32, ref: 29.5, prize: 350,
        targets: { bronze: 40, silver: 33, gold: 29.5, platinum: 25, neuro: 20.5 },
        corners: [[481, 196, 78, 12, 13, 14], [481, 40, 78, 12, 13, 14], [37, 40, 78, 12, 13, 14], [37, 196, 78, 12, 13, 14]],
    },
    'rookie-ring': {
        id: 'rookie-ring', version: 1, name: 'Rookie Ring', level: 2, after: 'training-oval', w: 560, h: 352, checkpoints: 13, start: .3, ref: 35.5, prize: 600,
        targets: { bronze: 48, silver: 40, gold: 35.5, platinum: 30, neuro: 24.5 },
        corners: [[512, 308, 62, 10.5, 12, 18], [512, 150, 56, 10.5, 12, 18], [398, 52, 58, 10.5, 12, 18], [286, 158, 56, 10.5, 18, 12], [168, 44, 60, 10.5, 12, 18], [46, 134, 56, 10.5, 12, 18], [46, 308, 62, 10.5, 12, 18]],
    },
    'technical-lab': {
        id: 'technical-lab', version: 1, name: 'Technical Lab', level: 3, after: 'rookie-ring', w: 610, h: 404, checkpoints: 21, start: .3, ref: 77, prize: 900,
        targets: { bronze: 104, silver: 88, gold: 77, platinum: 66, neuro: 54 },
        corners: [[566, 362, 44, 9.2, 10, 17], [566, 268, 38, 9.2, 10, 14], [446, 268, 34, 9.2, 14, 10], [446, 178, 34, 9.2, 14, 10], [566, 178, 38, 9.2, 14, 10], [566, 42, 42, 9.2, 10, 18], [368, 42, 38, 9.2, 10, 17], [340, 254, 38, 9.2, 15, 10],
            [226, 266, 36, 9.2, 15, 10], [246, 42, 38, 9.2, 10, 16], [44, 42, 44, 9.2, 10, 18], [44, 150, 42, 9.2, 10, 14], [104, 204, 36, 9.2, 14, 10], [44, 262, 42, 9.2, 10, 14], [44, 362, 44, 9.2, 10, 17]],
    },
    'apex-circuit': {
        id: 'apex-circuit', version: 1, name: 'Apex Circuit', level: 4, after: 'technical-lab', w: 720, h: 452, checkpoints: 24, start: .28, ref: 84, prize: 1100,
        targets: { bronze: 113, silver: 96, gold: 84, platinum: 74, neuro: 62 },
        corners: [[676, 408, 60, 9, 10, 20], [676, 268, 40, 8.4, 10, 17], [502, 262, 34, 7.8, 15, 10], [502, 154, 28, 7.4, 15, 10], [672, 142, 30, 7.2, 10, 15], [672, 44, 38, 7.8, 10, 20], [560, 44, 80, 8.4, 10, 16], [450, 96, 62, 7.8, 14, 11], [345, 44, 58, 7.6, 11, 14], [240, 96, 58, 7.8, 14, 11], [140, 44, 74, 8.2, 11, 15], [44, 56, 28, 7.6, 10, 18], [58, 184, 28, 7.2, 10, 15],
            [214, 168, 34, 7.4, 14, 10], [264, 254, 44, 8.4, 14, 10], [150, 304, 42, 8.6, 13, 10], [44, 304, 26, 7.6, 10, 16], [44, 408, 42, 8.6, 10, 18]],
    },
    'neural-gp': {
        id: 'neural-gp', version: 1, name: 'Neural GP', level: 5, after: 'apex-circuit', w: 820, h: 500, checkpoints: 30, start: .3, ref: 104, prize: 1400,
        targets: { bronze: 140, silver: 119, gold: 104, platinum: 92, neuro: 77 },
        corners: [[776, 456, 52, 8.4, 10, 20], [776, 330, 26, 7.8, 10, 18], [610, 330, 22, 7.6, 16, 10], [610, 262, 22, 7.6, 16, 10], [776, 262, 30, 7.6, 10, 14], [776, 44, 46, 8, 10, 20], [690, 44, 56, 8, 10, 16], [612, 124, 46, 7.7, 14, 10], [452, 124, 46, 7.7, 14, 10], [374, 44, 52, 7.8, 10, 16],
            [44, 44, 30, 7.8, 10, 20], [44, 140, 24, 7.6, 10, 16], [326, 140, 30, 7.6, 14, 10], [360, 232, 26, 7.6, 14, 10], [44, 232, 30, 7.8, 10, 14], [44, 330, 26, 7.6, 10, 14], [250, 330, 60, 8, 14, 10], [330, 390, 60, 8, 10, 14], [400, 456, 40, 8.2, 10, 16]],
    },
    /* Circuit de la première version : conservé tel quel, avec les pilotes et les records qui s'y rattachent. */
    'synapse-ring': {
        id: 'synapse-ring', version: 1, name: 'Synapse Ring', level: 4, after: 'neural-gp', bonus: true, w: 646, h: 408, checkpoints: 24, start: .27, ref: 93.75, prize: 1200,
        targets: { bronze: 120, silver: 104, gold: 94, platinum: 84, neuro: 72 },
        corners: [
            [548, 376, 73, 8.2, 9, 20], [612, 290, 66, 8.2, 9, 18], [584, 186, 52, 7.7, 10, 12], [609, 100, 43, 7.7, 12, 10], [585, 38, 28, 7.7, 9, 20], [406, 40, 26, 7.7, 9, 18],
            [399, 132, 23, 7.7, 9, 18], [528, 147, 19, 7.7, 18, 8], [528, 187, 19, 7.7, 18, 8], [434, 206, 39, 7.7, 9, 15], [429, 295, 46, 8.2, 16, 9], [333, 300, 52, 8.2, 16, 9],
            [311, 41, 28, 8.2, 9, 20], [221, 40, 24, 7.7, 9, 15], [194, 83, 24, 7.7, 14, 9], [91, 87, 26, 7.7, 9, 18], [91, 166, 21, 7.7, 9, 18], [249, 171, 19, 7.7, 18, 8],
            [249, 211, 19, 7.7, 18, 8], [56, 229, 50, 8.2, 9, 16], [43, 376, 50, 8.2, 9, 18],
        ],
    },
};
export const TRACK_IDS = Object.keys(TRACKS), FIRST_TRACK = 'training-oval', V1_TRACK = 'synapse-ring', MAIN_TRACKS = TRACK_IDS.filter((id) => !TRACKS[id].bonus);
/** Tours valides demandés sur un circuit pour ouvrir le suivant. */
export const UNLOCK_LAPS = 1;
export const unlockedBy = (laps, id) => { const a = TRACKS[id].after; return !a || (laps[a] || 0) >= UNLOCK_LAPS; };

/* ─── Véhicules ─── unités SI, un seul moteur physique. front/rear/hull : cercles de collision ; eye : position des capteurs ; rough : adhérence gardée hors piste ; resp : réponse de l'accélérateur.
   price et after : coût en NeuroCrédits et circuit à valider avant l'achat. */
export const PARTS = ['engine', 'tyres', 'brakes', 'steering', 'gearbox', 'chassis', 'aero'];
export const MAX_LEVEL = 5, STARTER = 'nd-01';
const TRAINER = {
    mass: 1040, inertia: 1.3, lf: 1.27, lr: 1.23, cg: .4, power: 165e3, revs: 58, force: 8200, eff: .84, trac: .4, shift: .26, gears: 5,
    drag: .6, roll: .16, down: 1.5, grip: 1.42, stiff: 9, slide: 1.46, rear: 1.1, damp: .004, brake: 14200, bias: .69, abs: .4, brakeLag: .16,
    steer: .46, steerRate: 2.4, steerLag: .11, front: 1.45, back: -1.4, hull: .92, eye: 1.2, rough: 0, resp: .22,
};
/** gain : part des améliorations de la Trainer dont profite la voiture (les plus poussées progressent moins). */
const car = (id, name, length, width, price, after, main, base, gain = 1) => ({ id, name, length, width, price, after, main, gain, base: { ...TRAINER, ...base } });
export const VEHICLES = Object.fromEntries([
    car('nd-01', 'Trainer', 4.5, 1.9, 0, null, '#19c8f0', {}),
    car('sprint', 'Sprint', 3.9, 1.72, 700, null, '#ffb13d', { mass: 830, inertia: 1.2, lf: 1.08, lr: 1.1, cg: .38, power: 176e3, revs: 54, force: 9000, trac: .5, shift: .15, drag: .57, down: 1.2, grip: 1.42, stiff: 9.6, slide: 1.46, rear: 1.1, damp: .01, brake: 11800, bias: .67, steer: .48, steerRate: 3, steerLag: .09, front: 1.2, back: -1.15, hull: .83, eye: 1, resp: .3 }),
    car('grip', 'Grip', 4.1, 1.86, 1200, 'rookie-ring', '#54e07f', { mass: 990, lf: 1.15, lr: 1.19, cg: .34, power: 150e3, revs: 50, force: 7700, trac: .55, drag: .78, down: 1.9, grip: 1.6, stiff: 10.6, slide: 1.4, rear: 1.13, damp: .02, brake: 14800, abs: .55, steer: .53, steerRate: 3.6, steerLag: .08, front: 1.27, back: -1.22, hull: .9, eye: 1.1 }, .85),
    car('endurance', 'Endurance', 4.9, 1.96, 1700, 'technical-lab', '#e9eef2', { mass: 1130, inertia: 1.34, lf: 1.38, lr: 1.36, cg: .36, power: 180e3, revs: 58, force: 8900, eff: .89, trac: .85, down: 2, grip: 1.6, stiff: 8.8, slide: 1.3, rear: 1.18, damp: .055, brake: 16400, abs: .85, brakeLag: .13, steerRate: 2.5, front: 1.62, back: -1.56, hull: .95, eye: 1.32, rough: .45 }),
    car('turbo', 'Turbo', 4.7, 1.92, 2600, 'apex-circuit', '#ff5a4d', { mass: 1070, lf: 1.35, lr: 1.26, power: 292e3, revs: 75, force: 9800, trac: .16, shift: .19, gears: 6, drag: .5, down: 1.7, grip: 1.37, stiff: 9.4, slide: 1.56, rear: 1.05, damp: 0, brake: 13400, bias: .7, abs: .22, steerRate: 2.7, front: 1.53, back: -1.48, hull: .93, eye: 1.25, resp: .07 }, .85),
    car('prototype', 'Prototype', 4.8, 2, 4800, 'neural-gp', '#b58cff', { mass: 870, inertia: 1.16, lf: 1.33, lr: 1.3, cg: .3, power: 262e3, revs: 69, force: 10200, eff: .9, trac: .36, shift: .07, gears: 7, drag: .62, down: 2.1, grip: 1.56, stiff: 11.4, slide: 1.52, rear: 1.07, damp: .006, brake: 17800, abs: .35, brakeLag: .09, steer: .55, steerRate: 4.8, steerLag: .058, front: 1.54, back: -1.52, hull: .97, eye: 1.3, resp: .32 }, .7),
].map((v) => [v.id, v]));
export const VEHICLE_IDS = Object.keys(VEHICLES);
/** Paliers mesurés sur la Trainer. Les autres voitures en reprennent les proportions, à partir de leurs propres valeurs. */
const UPGRADES = {
    engine: [null, { power: 182e3, revs: 61, force: 8700 }, { power: 200e3, revs: 64, force: 9300 }, { power: 220e3, revs: 67, force: 9900 }, { power: 244e3, revs: 71, force: 10600 }],
    tyres: [null, { grip: 1.5, slide: 1.43, stiff: 9.4 }, { grip: 1.59, slide: 1.4, stiff: 9.8 }, { grip: 1.69, slide: 1.37, stiff: 10.2 }, { grip: 1.8, slide: 1.34, stiff: 10.6 }],
    brakes: [null, { brake: 15600, abs: .5, brakeLag: .14 }, { brake: 17200, abs: .62, brakeLag: .12 }, { brake: 19000, abs: .75, brakeLag: .1 }, { brake: 21000, abs: .9, brakeLag: .08 }],
    steering: [null, { steer: .49, steerRate: 2.9, steerLag: .098 }, { steer: .52, steerRate: 3.4, steerLag: .086 }, { steer: .55, steerRate: 4, steerLag: .074 }, { steer: .58, steerRate: 4.8, steerLag: .062 }],
    gearbox: [null, { eff: .865, trac: .5, shift: .2, gears: 5 }, { eff: .89, trac: .6, shift: .15, gears: 6 }, { eff: .915, trac: .72, shift: .1, gears: 6 }, { eff: .94, trac: .85, shift: .05, gears: 7 }],
    chassis: [null, { rear: 1.12, damp: .018, mass: 1005, cg: .38, inertia: 1.25, down: 1.8 }, { rear: 1.14, damp: .032, mass: 970, cg: .36, inertia: 1.2, down: 2.1 }, { rear: 1.16, damp: .046, mass: 935, cg: .34, inertia: 1.15, down: 2.5 }, { rear: 1.18, damp: .06, mass: 895, cg: .32, inertia: 1.1, down: 2.9 }],
};
/** Paramètres ajoutés (et non multipliés) sur les autres voitures, avec leur plafond. */
const ADDED = { eff: .96, abs: .95, trac: .95, rear: 1.26, damp: .1, gears: 8, down: 5 };
/** Aérodynamique : coefficients appliqués après toutes les autres pièces. */
const AERO = [null, { drag: .92, down: 1.05, revs: 1.02 }, { drag: .84, down: 1.1, revs: 1.04 }, { drag: .77, down: 1.15, revs: 1.055 }, { drag: .7, down: 1.2, revs: 1.07 }];
export const STOCK = () => Object.fromEntries(PARTS.map((p) => [p, 1]));
/** Prix du palier n (index = niveau visé). */
export const PRICES = [0, 0, 120, 270, 500, 880];

/** Réglages gratuits du garage, de -2 à 2. */
export const SETUP_KEYS = ['wing', 'steer', 'gear'];
export const cleanSetup = (o) => Object.fromEntries(SETUP_KEYS.map((k) => [k, o && Number.isInteger(o[k]) ? Math.min(2, Math.max(-2, o[k])) : 0]));
export const setupCode = (o) => { const c = cleanSetup(o); return SETUP_KEYS.some((k) => c[k]) ? SETUP_KEYS.map((k) => 'cdefg'[c[k] + 2]).join('') : ''; };

export function cleanLevels(l) {
    const o = STOCK();
    if (l && typeof l === 'object') for (const p of PARTS) if (Number.isInteger(l[p])) o[p] = Math.min(MAX_LEVEL, Math.max(1, l[p]));
    return o;
}
/** Paramètres physiques d'un véhicule avec ses niveaux d'amélioration et ses réglages. */
export function buildSpec(vehicleId, levels, setup) {
    const v = VEHICLES[vehicleId] || VEHICLES[STARTER], l = cleanLevels(levels), s = { ...v.base }, own = v.id === STARTER;
    for (const p in UPGRADES) { const u = UPGRADES[p][l[p] - 1]; for (const k in u) s[k] = own ? u[k] : k in ADDED ? Math.min(ADDED[k], v.base[k] + (u[k] - TRAINER[k]) * (k === 'gears' ? 1 : v.gain)) : v.base[k] * (1 + (u[k] / TRAINER[k] - 1) * v.gain); }
    const a = AERO[l.aero - 1]; for (const k in a) s[k] *= a[k];
    if (setupCode(setup)) {
        const c = cleanSetup(setup);
        s.down *= 1 + .24 * c.wing; s.drag *= 1 + .12 * c.wing; s.revs *= (1 - .014 * c.wing) * (1 + .035 * c.gear); s.force *= 1 - .06 * c.gear;
        s.steer *= 1 + .04 * c.steer; s.steerRate *= 1 + .17 * c.steer; s.steerLag *= 1 - .13 * c.steer;
    }
    return s;
}
/** Code court d'une configuration : les six pièces de la première version, puis l'aérodynamique et les réglages s'ils diffèrent de l'origine. */
const code = (levels, setup) => { const l = cleanLevels(levels), s = setupCode(setup); return PARTS.slice(0, 6).map((p) => l[p]).join('') + (l.aero > 1 ? 'a' + l.aero : '') + (s && '~' + s); };
/** Identifiant lisible d'une configuration : circuit, véhicule, niveaux et version de physique. Sert de clé aux records. */
export const configId = (c) => `${c.track}@${(TRACKS[c.track] || { version: 0 }).version}/${c.vehicle}/${code(c.levels, c.setup)}/p${c.physics || VERSION.physics}`;
export const sameCar = (a, b) => a.vehicle === b.vehicle && code(a.levels, a.setup) === code(b.levels, b.setup);
export const isStock = (c) => code(c.levels, c.setup) === '111111';

/* ─── Rotation ─── un pilote polyvalent roule sur plusieurs circuits. ids : circuits ; per : manches par génération (0 = tous) ; order : 'cycle' ou 'seed'. */
export function cleanRotation(r) {
    if (!r || !Array.isArray(r.ids)) return null; const ids = TRACK_IDS.filter((id) => r.ids.includes(id)); if (ids.length < 2) return null;
    return { ids, per: Number.isInteger(r.per) && r.per > 0 && r.per < ids.length ? r.per : 0, order: r.order === 'seed' ? 'seed' : 'cycle' };
}
export const rotationId = (r) => r.ids.join('+') + '|' + r.per + r.order;

/* ─── Réseaux et capteurs ─── */
export const RAY_SETS = {
    7: [-75, -40, -16, 0, 16, 40, 75],
    9: [-85, -52, -28, -11, 0, 11, 28, 52, 85],
    11: [-90, -62, -40, -23, -9, 0, 9, 23, 40, 62, 90],
};
export const RAY_RANGE = 95;
/** Entrées communes ajoutées après les rayons, dans cet ordre. */
export const EXTRA_INPUTS = ['speed', 'lateral', 'yaw', 'heading', 'gateDir', 'gateDist', 'offset', 'surface', 'slip', 'curveNear', 'curveFar'];
export const HIDDEN_SETS = { compact: [12], standard: [16, 8], large: [24, 12] };
export const OUTPUTS = ['throttle', 'brake', 'steer'];
export const layersFor = (rays, hidden) => [rays + EXTRA_INPUTS.length, ...HIDDEN_SETS[hidden], OUTPUTS.length];

/* ─── Évolution ─── */
export const POPULATIONS = [10, 20, 50, 100, 200];
/** rate : part des neurones/poids touchés ; power : amplitude ; strong : mutation forte ; fresh : cerveaux neufs ; pick : taille du tournoi ; elite : part conservée. */
export const PROFILES = {
    stable: { rate: .2, power: .06, strong: .001, fresh: .02, pick: 5, elite: .1, cross: .45 },
    balanced: { rate: .25, power: .12, strong: .004, fresh: .04, pick: 4, elite: .08, cross: .5 },
    aggressive: { rate: .3, power: .2, strong: .01, fresh: .06, pick: 4, elite: .06, cross: .55 },
    explore: { rate: .28, power: .15, strong: .008, fresh: .1, pick: 3, elite: .1, cross: .65 },
};
export const PROFILE_IDS = Object.keys(PROFILES);

/* ─── Limites d'une génération (secondes simulées) ─── */
export const LIMITS = { stall: 4.5, offTrack: 5, collisions: 6, minTime: 14, maxTime: 240, lapTimeMax: 170 };
export const SPEEDS = [1, 2, 5, 10, 50, 0];   // 0 = MAX
/** Banc d'essai : départs décalés (le premier est le départ normal), tours demandés et temps accordé par tour (× temps de référence). */
export const BENCH = { starts: 5, laps: 3, slack: 2.4, seed: 20250601 };
