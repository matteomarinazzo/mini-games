const room = (id, name, polygons, anchor, options = {}) => ({ id, name, polygons, anchor, ...options });

// Coordinates are tile-space polygons. Both ships share the same systems model,
// while their hull outlines and room shapes stay data-driven and extensible.
export const SHIP_BLUEPRINTS = {
    starter: {
        id: 'starter', geometryVersion: 1, name: 'Le Pionnier', className: 'Module de récupération léger', difficulty: .8,
        bounds: { left: 16, right: 39, top: 14, bottom: 26 },
        hullPolygon: [[16,20],[19,18],[24,16],[30,16],[35,18],[39,20],[35,22],[30,24],[24,24],[19,22]],
        start: { x: 22, y: 20 }, depot: { x: 23, y: 21 }, airlock: { x: 17, y: 20, inside: { x: 18, y: 20 }, outside: { x: 16, y: 20 } },
        rooms: [
            room('habitat', 'Cabine de survie', [[[21,18],[25,18],[25,22],[21,22]]], { x: 22, y: 20 }, { unlocked: true, mandatory: true, danger: 0, gates: [{ x: 20, y: 20 }] }),
            room('airlock-bay', 'Sas de sortie', [[[17,19],[19,19],[19,21],[17,21]]], { x: 18, y: 20 }, { unlocked: true, mandatory: false, danger: 0, gates: [{ x: 20, y: 20 }] }),
            room('engineering', 'Nacelle technique', [[[27,18],[33,18],[35,19],[35,21],[33,22],[27,22]]], { x: 31, y: 20 }, { unlocked: true, mandatory: true, danger: 0, gates: [{ x: 26, y: 20 }] })
        ],
        partitions: [
            { axis: 'v', at: 20, from: 19, to: 21, gates: [20] },
            { axis: 'v', at: 26, from: 18, to: 22, gates: [20] }
        ],
        systems: [
            { id: 'reactor', name: 'Micro-réacteur', roomId: 'engineering', x: 29, y: 19, required: true, repairCost: { a: 2, b: 1 } },
            { id: 'life-support', name: 'Recycleur de survie', roomId: 'habitat', x: 21, y: 21, required: false, repairCost: { a: 1, b: 1 } },
            { id: 'cockpit', name: 'Console de pilotage', roomId: 'habitat', x: 23, y: 19, required: true, repairCost: { a: 1, b: 1 } },
            { id: 'thruster-center', name: 'Propulseur unique', roomId: 'engineering', x: 33, y: 20, required: true, repairCost: { a: 2, b: 0 } }
        ],
        dormantEnemies: [], color: '#85c6ca', hullAccent: '#536c70'
    },
    refuge: {
        id: 'refuge', geometryVersion: 5, name: 'Le Refuge', className: 'Refuge de classe A', difficulty: 1,
        bounds: { left: 9, right: 48, top: 8, bottom: 31 },
        hullPolygon: [[9,20],[13,16],[19,13],[22,9],[28,10],[36,12],[44,15],[50,20],[44,25],[36,28],[28,30],[22,31],[19,27],[13,24]],
        start: { x: 26, y: 20 }, depot: { x: 27.8, y: 21.5 }, airlock: { x: 29, y: 29, inside: { x: 29, y: 28 }, outside: { x: 29, y: 30 } },
        rooms: [
            room('habitat', 'Salle principale', [[[24,19],[27,18],[34,18],[38,19],[38,21],[34,23],[27,23],[24,21]]], { x: 30, y: 20 }, { unlocked: true, mandatory: true, danger: 0, gates: [] }),
            room('engineering', 'Salle des moteurs', [[[11,18],[14,16],[17,17],[17,23],[14,24],[11,22]]], { x: 14, y: 20 }, { mandatory: true, danger: 3, unlockCost: { a: 12, b: 5 }, gates: [{ x: 17, y: 20 }] }),
            room('reactor-room', 'Chambre du réacteur', [[[18,17],[21,16],[24,18],[24,22],[21,23],[18,22]]], { x: 21, y: 20 }, { mandatory: true, danger: 2, unlockCost: { a: 8, b: 4 }, gates: [{ x: 24, y: 20 }] }),
            room('cockpit', 'Cockpit', [[[39,17],[42,15],[45,17],[48,20],[45,23],[42,25],[39,23]]], { x: 44, y: 20 }, { mandatory: true, danger: 3, unlockCost: { a: 12, b: 6 }, gates: [{ x: 38, y: 20 }] }),
            room('storage', 'Soute de stockage', [[[29,13],[35,13],[39,16],[37,18],[29,18]]], { x: 34, y: 15 }, { mandatory: false, danger: 1, unlockCost: { a: 8, b: 3 }, gates: [{ x: 33, y: 17 }] }),
            room('robotics', 'Hangar à robots', [[[22,24],[27,24],[28,26],[27,28],[24,28],[22,26]]], { x: 25, y: 26 }, { mandatory: false, danger: 2, unlockCost: { a: 10, b: 4 }, gates: [{ x: 28, y: 27 }] }),
            room('airlock-bay', 'Atelier & Sas extérieur', [[[29,27],[34,27],[29.5,29.5]], [[31,24],[36,24],[38,25],[35,26],[32,26]]], { x: 32, y: 25 }, { unlocked: true, mandatory: false, danger: 0, gates: [{ x: 29, y: 24 }, { x: 33, y: 24 }] }),
            room('shield', 'Bastion des boucliers', [[[20,14],[22,11],[26,11],[28,13],[27,15],[22,15]]], { x: 24, y: 13 }, { mandatory: false, danger: 4, unlockCost: { a: 16, b: 7 }, gates: [{ x: 28, y: 15 }] })
        ],
        partitions: [
            { axis: 'v', at: 17, from: 15, to: 24, gates: [20] },
            { axis: 'v', at: 24, from: 15, to: 23, gates: [20] },
            { axis: 'v', at: 38, from: 14, to: 25, gates: [20] },
            { axis: 'h', at: 17, from: 25, to: 37, gates: [33] },
            { axis: 'h', at: 24, from: 29, to: 37, gates: [29, 33] },
            { axis: 'v', at: 28, from: 11, to: 16, gates: [15] },
            { axis: 'h', at: 11, from: 22, to: 27, gates: [] },
            { axis: 'h', at: 16, from: 18, to: 23, gates: [] },
            { axis: 'h', at: 25, from: 18, to: 20, gates: [] },
            { axis: 'h', at: 24, from: 21, to: 27, gates: [] },
            { axis: 'v', at: 28, from: 24, to: 28, gates: [27] },
            { axis: 'v', at: 21, from: 25, to: 27, gates: [] },
            { axis: 'h', at: 28, from: 22, to: 27, gates: [] },
        ],
        systems: [
            { id: 'reactor', name: 'Réacteur principal', roomId: 'reactor-room', x: 21, y: 20, required: true, repairCost: { a: 5, b: 2 } },
            { id: 'life-support', name: 'Support vital', roomId: 'habitat', x: 31, y: 21, required: false, repairCost: { a: 3, b: 1 } },
            { id: 'cockpit', name: 'Poste de pilotage', roomId: 'cockpit', x: 44, y: 19, required: true, repairCost: { a: 6, b: 3 } },
            { id: 'thruster-left', name: 'Propulseur gauche', roomId: 'engineering', x: 12, y: 18, required: true, repairCost: { a: 5, b: 2 } },
            { id: 'thruster-center', name: 'Propulseur central', roomId: 'engineering', x: 12, y: 20, required: true, repairCost: { a: 6, b: 3 } },
            { id: 'thruster-right', name: 'Propulseur droit', roomId: 'engineering', x: 12, y: 22, required: true, repairCost: { a: 5, b: 2 } },
            { id: 'shield-array', name: 'Régulateur de bouclier', roomId: 'shield', x: 25, y: 14, required: false, repairCost: { a: 5, b: 3 } },
            { id: 'robot-terminal', name: 'Terminal logistique', roomId: 'robotics', x: 25, y: 26, required: false, repairCost: { a: 3, b: 2 } }
        ],
        dormantEnemies: [
            { roomId: 'engineering', type: 'brute', x: 14, y: 19 }, { roomId: 'engineering', type: 'skitter', x: 15, y: 22 },
            { roomId: 'reactor-room', type: 'skitter', x: 20, y: 18 }, { roomId: 'reactor-room', type: 'skitter', x: 22, y: 22 },
            { roomId: 'cockpit', type: 'skitter', x: 43, y: 18 }, { roomId: 'cockpit', type: 'skitter', x: 45, y: 21 },
            { roomId: 'storage', type: 'skitter', x: 31, y: 15 }, { roomId: 'storage', type: 'skitter', x: 36, y: 16 },
            { roomId: 'robotics', type: 'skitter', x: 25, y: 27 },
            { roomId: 'shield', type: 'brute', x: 25, y: 13 }
        ],
        color: '#6dd9e8', hullAccent: '#527482'
    },
    cinder: {
        id: 'cinder', geometryVersion: 5, name: 'Le Cinder', className: 'Éclaireur de classe Cinder', difficulty: 1.65,
        bounds: { left: 12, right: 45, top: 8, bottom: 32 },
        hullPolygon: [[12,20],[15,16],[20,13],[22,9],[28,10],[35,12],[42,15],[47,20],[42,25],[35,28],[28,30],[22,31],[20,27],[15,24]],
        start: { x: 25, y: 20 }, depot: { x: 26.6, y: 21.5 }, airlock: { x: 13, y: 20, inside: { x: 14, y: 20 }, outside: { x: 12, y: 20 } },
        rooms: [
            room('habitat', 'Pont de récupération', [[[25,19],[27,18],[32,18],[36,19],[36,21],[32,23],[27,23],[25,21]]], { x: 30, y: 20 }, { unlocked: true, mandatory: true, danger: 0, gates: [] }),
            room('engineering', 'Noyau de propulsion', [[[14,18],[16,16],[19,17],[19,23],[16,24],[14,22]]], { x: 16, y: 20 }, { mandatory: true, danger: 5, unlockCost: { a: 28, b: 15 }, gates: [{ x: 19, y: 20 }] }),
            room('reactor-room', 'Réacteur à fusion', [[[20,17],[22,16],[24,18],[24,23],[22,25],[20,24]]], { x: 22, y: 20 }, { mandatory: true, danger: 4, unlockCost: { a: 24, b: 12 }, gates: [{ x: 24, y: 20 }] }),
            room('cockpit', 'Pont de navigation', [[[37,17],[40,15],[43,17],[45,20],[43,23],[40,25],[37,23]]], { x: 41, y: 20 }, { mandatory: true, danger: 5, unlockCost: { a: 32, b: 18 }, gates: [{ x: 36, y: 20 }] }),
            room('storage', 'Soute automatisée', [[[29,13],[34,13],[37,16],[36,18],[29,18]]], { x: 33, y: 15 }, { mandatory: false, danger: 4, unlockCost: { a: 24, b: 12 }, gates: [{ x: 32, y: 17 }] }),
            room('workshop', 'Atelier d’avarie', [[[29,24],[36,24],[37,26],[33,28],[29,28]]], { x: 33, y: 26 }, { mandatory: false, danger: 4, unlockCost: { a: 24, b: 12 }, gates: [{ x: 32, y: 24 }] }),
            room('robotics', 'Hangar à robots', [[[23,24],[28,24],[29,26],[27,28],[24,28],[22,26]]], { x: 26, y: 26 }, { mandatory: false, danger: 4, unlockCost: { a: 24, b: 12 }, gates: [{ x: 28, y: 27 }] }),
            room('shield', 'Bastion défensif', [[[20,14],[22,11],[26,11],[28,13],[27,15],[22,15]]], { x: 24, y: 13 }, { mandatory: false, danger: 6, unlockCost: { a: 34, b: 18 }, gates: [{ x: 28, y: 15 }] })
        ],
        partitions: [
            { axis: 'v', at: 19, from: 15, to: 25, gates: [20] },
            { axis: 'v', at: 24, from: 15, to: 23, gates: [20] },
            { axis: 'v', at: 36, from: 15, to: 25, gates: [20] },
            { axis: 'h', at: 17, from: 25, to: 35, gates: [32] },
            { axis: 'h', at: 24, from: 29, to: 35, gates: [32] },
            { axis: 'v', at: 28, from: 11, to: 16, gates: [15] },
            { axis: 'h', at: 11, from: 22, to: 27, gates: [] },
            { axis: 'h', at: 16, from: 20, to: 23, gates: [] },
            { axis: 'h', at: 25, from: 20, to: 21, gates: [] },
            { axis: 'h', at: 24, from: 22, to: 27, gates: [] },
            { axis: 'v', at: 28, from: 24, to: 28, gates: [27] }
        ],
        systems: [
            { id: 'reactor', name: 'Réacteur à fusion', roomId: 'reactor-room', x: 22, y: 20, required: true, repairCost: { a: 14, b: 7 } },
            { id: 'life-support', name: 'Système de survie', roomId: 'habitat', x: 30, y: 21, required: false, repairCost: { a: 8, b: 4 } },
            { id: 'cockpit', name: 'Console de navigation', roomId: 'cockpit', x: 41, y: 19, required: true, repairCost: { a: 16, b: 8 } },
            { id: 'thruster-left', name: 'Propulseur à impulsion gauche', roomId: 'engineering', x: 15, y: 18, required: true, repairCost: { a: 12, b: 6 } },
            { id: 'thruster-center', name: 'Propulseur à impulsion central', roomId: 'engineering', x: 15, y: 20, required: true, repairCost: { a: 14, b: 7 } },
            { id: 'thruster-right', name: 'Propulseur à impulsion droit', roomId: 'engineering', x: 15, y: 22, required: true, repairCost: { a: 12, b: 6 } },
            { id: 'shield-array', name: 'Générateur de bastion', roomId: 'shield', x: 25, y: 14, required: false, repairCost: { a: 10, b: 5 } },
            { id: 'robot-terminal', name: 'Terminal de soute', roomId: 'robotics', x: 26, y: 26, required: false, repairCost: { a: 8, b: 4 } }
        ],
        dormantEnemies: [
            { roomId: 'engineering', type: 'brute', x: 16, y: 19 }, { roomId: 'engineering', type: 'stalker', x: 17, y: 22 },
            { roomId: 'reactor-room', type: 'brute', x: 22, y: 18 }, { roomId: 'reactor-room', type: 'stalker', x: 22, y: 22 },
            { roomId: 'cockpit', type: 'brute', x: 40, y: 19 }, { roomId: 'cockpit', type: 'stalker', x: 42, y: 21 },
            { roomId: 'storage', type: 'brute', x: 32, y: 15 }, { roomId: 'workshop', type: 'brute', x: 33, y: 26 },
            { roomId: 'robotics', type: 'stalker', x: 26, y: 27 }, { roomId: 'shield', type: 'brute', x: 25, y: 13 }
        ],
        color: '#ffab77', hullAccent: '#89604f'
    },
    'orphee-interior': {
        id: 'orphee-interior', geometryVersion: 1, name: 'Orphée · Navette civile', className: 'Navette civile', difficulty: .8,
        bounds: { left: 12, right: 44, top: 14, bottom: 26 },
        hullPolygon: [[12,20],[16,17],[23,15],[31,15],[39,17],[44,20],[39,23],[31,25],[23,25],[16,23]],
        start: { x: 25, y: 20 }, depot: { x: 34.5, y: 20 }, airlock: { x: 16, y: 20, inside: { x: 17, y: 20 }, outside: { x: 15, y: 20 } }, spawnEnabled: false,
        rooms: [
            room('habitat', 'Cabine centrale', [[[22,17],[29,17],[29,23],[22,23]]], { x: 25, y: 20 }, { unlocked: true, mandatory: true, danger: 0, gates: [{ x: 21, y: 20 }] }),
            room('airlock-bay', 'Sas de service', [[[17,18],[20,18],[20,22],[17,22]]], { x: 18, y: 20 }, { unlocked: true, mandatory: false, danger: 0, gates: [{ x: 21, y: 20 }] }),
            room('storage', 'Dépôt central', [[[31,17],[38,17],[38,23],[31,23]]], { x: 34, y: 20 }, { unlocked: true, mandatory: false, danger: 0, gates: [{ x: 30, y: 20 }] })
        ],
        partitions: [
            { axis: 'v', at: 21, from: 18, to: 22, gates: [20] },
            { axis: 'v', at: 30, from: 17, to: 23, gates: [20] }
        ],
        systems: [
            { id: 'reactor', name: 'Convertisseur de bord', roomId: 'habitat', x: 25, y: 18, required: false, repairCost: { a: 2, b: 1 } },
            { id: 'life-support', name: 'Recycleur d’air', roomId: 'habitat', x: 27, y: 21, required: false, repairCost: { a: 2, b: 1 } }
        ],
        dormantEnemies: [{ roomId: 'storage', type: 'skitter', x: 35, y: 20 }], color: '#b8c2c5', hullAccent: '#78858b'
    },
    'patrol-interior': {
        id: 'patrol-interior', geometryVersion: 1, name: 'Patrouilleur · Pont tactique', className: 'Patrouilleur orbital', difficulty: 1.05,
        bounds: { left: 12, right: 44, top: 11, bottom: 29 },
        hullPolygon: [[12,20],[17,16],[22,12],[29,14],[36,16],[43,19],[43,21],[36,24],[29,27],[22,28],[17,24]],
        start: { x: 29, y: 20 }, depot: { x: 21, y: 20 }, airlock: { x: 42, y: 20, inside: { x: 41, y: 20 }, outside: { x: 43, y: 20 } }, spawnEnabled: false,
        rooms: [
            room('storage', 'Dépôt central', [[[19,18],[23,18],[23,22],[19,22]]], { x: 21, y: 20 }, { unlocked: true, mandatory: false, danger: 0, gates: [{ x: 24, y: 20 }] }),
            room('habitat', 'Pont tactique', [[[26,17],[33,17],[33,23],[26,23]]], { x: 29, y: 20 }, { unlocked: true, mandatory: true, danger: 0, gates: [{ x: 24, y: 20 }, { x: 34, y: 20 }] }),
            room('airlock-bay', 'Sas latéral', [[[36,18],[40,18],[40,22],[36,22]]], { x: 38, y: 20 }, { unlocked: true, mandatory: false, danger: 0, gates: [{ x: 34, y: 20 }] })
        ],
        partitions: [
            { axis: 'v', at: 24, from: 18, to: 22, gates: [20] },
            { axis: 'v', at: 34, from: 17, to: 23, gates: [20] }
        ],
        systems: [
            { id: 'reactor', name: 'Réacteur auxiliaire', roomId: 'habitat', x: 29, y: 18, required: false, repairCost: { a: 3, b: 2 } },
            { id: 'life-support', name: 'Réseau tactique', roomId: 'habitat', x: 31, y: 21, required: false, repairCost: { a: 2, b: 2 } }
        ],
        dormantEnemies: [{ roomId: 'storage', type: 'stalker', x: 21, y: 20 }, { roomId: 'airlock-bay', type: 'skitter', x: 38, y: 20 }], color: '#83c9dc', hullAccent: '#4f7985'
    },
    'kepler-interior': {
        id: 'kepler-interior', geometryVersion: 1, name: 'Kepler · Laboratoire de recherche', className: 'Vaisseau scientifique', difficulty: .95,
        bounds: { left: 12, right: 44, top: 11, bottom: 29 },
        hullPolygon: [[13,20],[18,17],[22,12],[25,14],[29,11],[33,15],[38,16],[43,20],[38,24],[33,25],[29,29],[25,26],[22,28],[18,23]],
        start: { x: 28, y: 20 }, depot: { x: 38, y: 20 }, airlock: { x: 14, y: 20, inside: { x: 15, y: 20 }, outside: { x: 13, y: 20 } }, spawnEnabled: false,
        rooms: [
            room('airlock-bay', 'Sas de quarantaine', [[[16,18],[20,18],[20,22],[16,22]]], { x: 18, y: 20 }, { unlocked: true, mandatory: false, danger: 0, gates: [{ x: 22, y: 20 }] }),
            room('habitat', 'Salle d’analyse', [[[24,18],[32,18],[32,23],[24,23]]], { x: 28, y: 20 }, { unlocked: true, mandatory: true, danger: 0, gates: [{ x: 22, y: 20 }, { x: 33, y: 20 }] }),
            room('laboratory', 'Laboratoire', [[[25,14],[31,14],[31,17],[25,17]]], { x: 28, y: 15 }, { unlocked: true, mandatory: false, danger: 0, gates: [] }),
            room('storage', 'Dépôt d’échantillons', [[[35,18],[40,18],[40,22],[35,22]]], { x: 38, y: 20 }, { unlocked: true, mandatory: false, danger: 0, gates: [{ x: 33, y: 20 }] })
        ],
        partitions: [
            { axis: 'v', at: 22, from: 17, to: 23, gates: [20] },
            { axis: 'v', at: 33, from: 17, to: 23, gates: [20] }
        ],
        systems: [
            { id: 'reactor', name: 'Réacteur de laboratoire', roomId: 'habitat', x: 28, y: 22, required: false, repairCost: { a: 4, b: 3 } },
            { id: 'life-support', name: 'Recycleur d’échantillons', roomId: 'laboratory', x: 28, y: 15, required: false, repairCost: { a: 2, b: 3 } }
        ],
        dormantEnemies: [{ roomId: 'laboratory', type: 'stalker', x: 28, y: 15 }, { roomId: 'storage', type: 'skitter', x: 38, y: 20 }], color: '#91dbbd', hullAccent: '#568777'
    },
    'cargo-interior': {
        id: 'cargo-interior', geometryVersion: 1, name: 'Atlas · soute de transport', className: 'Cargo lourd', difficulty: 1.2,
        bounds: { left: 11, right: 47, top: 14, bottom: 26 },
        hullPolygon: [[11,20],[14,16],[19,14],[40,14],[45,16],[47,19],[47,21],[45,24],[40,26],[19,26],[14,24]],
        start: { x: 21, y: 20 }, depot: { x: 30, y: 20 }, airlock: { x: 11, y: 20, inside: { x: 12, y: 20 }, outside: { x: 10, y: 20 } }, spawnEnabled: false,
        rooms: [
            room('airlock-bay', 'Sas de chargement', [[[12,18],[16,18],[16,22],[12,22]]], { x: 14, y: 20 }, { unlocked: true, mandatory: false, danger: 0, gates: [{ x: 17, y: 20 }] }),
            room('habitat', 'Pont de cargaison', [[[19,17],[23,17],[23,23],[19,23]]], { x: 21, y: 20 }, { unlocked: true, mandatory: true, danger: 0, gates: [{ x: 24, y: 20 }] }),
            room('storage', 'Grande soute', [[[26,16],[35,16],[35,24],[26,24]]], { x: 30, y: 20 }, { unlocked: true, mandatory: false, danger: 3, gates: [{ x: 36, y: 20 }] }),
            room('engineering', 'Machinerie cargo', [[[38,17],[44,17],[44,23],[38,23]]], { x: 41, y: 20 }, { unlocked: true, mandatory: true, danger: 1, gates: [{ x: 36, y: 20 }] })
        ],
        partitions: [
            { axis: 'v', at: 17, from: 18, to: 22, gates: [20] },
            { axis: 'v', at: 24, from: 17, to: 23, gates: [20] },
            { axis: 'v', at: 36, from: 16, to: 24, gates: [20] }
        ],
        systems: [
            { id: 'reactor', name: 'Réacteur de fret', roomId: 'engineering', x: 40, y: 18, required: true, repairCost: { a: 5, b: 3 } },
            { id: 'life-support', name: 'Support vital du pont', roomId: 'habitat', x: 21, y: 22, required: false, repairCost: { a: 2, b: 2 } },
            { id: 'cockpit', name: 'Console de navigation cargo', roomId: 'habitat', x: 22, y: 19, required: true, repairCost: { a: 3, b: 2 } },
            { id: 'thruster-center', name: 'Propulseur de fret', roomId: 'engineering', x: 42, y: 21, required: true, repairCost: { a: 4, b: 2 } }
        ],
        dormantEnemies: [{ roomId: 'storage', type: 'brute', x: 31, y: 20 }], color: '#d2a86f', hullAccent: '#806b4d'
    }
};

export function createShipState(shipId = 'refuge') {
    const blueprint = SHIP_BLUEPRINTS[shipId] || SHIP_BLUEPRINTS.refuge;
    const rooms = Object.fromEntries(blueprint.rooms.map(definition => {
        const points = definition.polygons.flat(), xs = points.map(p => p[0]), ys = points.map(p => p[1]);
        const x = Math.floor(Math.min(...xs)), y = Math.floor(Math.min(...ys));
        const right = Math.ceil(Math.max(...xs)), bottom = Math.ceil(Math.max(...ys));
        return [definition.id, {
            ...structuredClone(definition), x, y, w: right - x, h: bottom - y,
            discovered: !!definition.unlocked, unlocked: !!definition.unlocked, secured: !!definition.unlocked,
            gate: definition.gate || definition.gates?.[0] || null,
            unlockCost: definition.unlockCost ? { ...definition.unlockCost } : { a: 0, b: 0 },
            stockCost: definition.unlockCost ? { ...definition.unlockCost } : { a: 0, b: 0 }
        }];
    }));
    return {
        shipId: blueprint.id, geometryVersion: blueprint.geometryVersion, shipName: blueprint.name,
        shipBounds: { ...blueprint.bounds }, interiorBounds: { ...blueprint.bounds }, hullPolygon: structuredClone(blueprint.hullPolygon),
        storage: { x: blueprint.depot.x * 40, y: blueprint.depot.y * 40 },
        airlock: structuredClone(blueprint.airlock), rooms,
        systems: Object.fromEntries(blueprint.systems.map(system => [system.id, {
            ...structuredClone(system), x: (system.x + .5) * 40, y: (system.y + .5) * 40, repaired: false, online: false, hp: 0, maxHp: 100
        }]))
    };
}
