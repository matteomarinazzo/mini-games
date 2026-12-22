// MONDE 4 : les bombes. Tous ses niveaux, les uns après les autres.
// Un niveau = un bloc { ... } : ses constantes restent privées au bloc, donc aucun conflit entre niveaux.
// Ajouter un niveau : copier un bloc à la suite, changer LEVELS[n], puis augmenter « made » dans manifest.js. Options des bombes : voir « Monde 4 » dans game.js.
export const LEVELS = {};

// ─── Outils communs aux niveaux de ce monde ───
const fx = s => s.p.x + 13;                      // centre des pieds
const range = n => Array.from({ length: n }, (_, i) => i);
const box = (id, x1, y1, x2, y2, o) => ({ id, k: 'solid', x: x1, y: y1, w: x2 - x1, h: y2 - y1, c: 'dark', mv: 1, ...o });
const deco = (id, x1, y1, x2, y2) => ({ id, k: 'deco', x: x1, y: y1, w: x2 - x1, h: y2 - y1, c: 'room' });
// Salle : décor, murs, plafond. Le sol se pose à part avec ground()
const hall = (x1, y1, x2, y2) => [deco('room', x1, y1, x2, y2), box('wl', x1 - 100, y1 - 100, x1, y2 + 200), box('wr', x2, y1 - 100, x2 + 100, y2 + 200), box('roof', x1, y1 - 100, x2, y1)];
// Sol en dalles de 20 px : les bombes y creusent des cratères (le vide apparaît derrière)
const ground = (id, x1, x2, y, h = 200) => [deco(id + 'v', x1, y, x2, y + h), ...range((x2 - x1) / 20).map(i => box(id + i, x1 + 20 * i, y, x1 + 20 * i + 20, y + h, { tile: true }))];
// Mur de briques fragiles : seule une bombe l'ouvre
const bricks = (id, x1, x2, y1, y2, rows = 5) => range(rows * 2).map(i => box(id + i, x1 + (i % 2) * (x2 - x1) / 2, y1 + (i >> 1) * (y2 - y1) / rows, x1 + (i % 2 + 1) * (x2 - x1) / 2, y1 + ((i >> 1) + 1) * (y2 - y1) / rows, { soft: true, mv: 0 }));
const bomb = (id, x, floor, o) => ({ id, k: 'bomb', x, y: floor - 12, ...o });            // posée sur le sol « floor »
const hung = (id, x, roof, len, o) => ({ id, k: 'bomb', x, y: roof + len, hang: roof, ...o }); // pendue au plafond « roof »
const light = (s, id, t) => { const e = s.E[id]; if (e.on !== false && !e.lit) Object.assign(e, { lit: true, t: t ?? e.fuse ?? 70 }); }; // allume la mèche
const drop = (s, id, o) => Object.assign(s.E[id], { hang: null, ...o });                    // lâche une bombe pendue

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 1 (n° 61 dans la liste complète)
// ══════════════════════════════════════════════════════════════════════
{
// N61 : « Première mèche ». Une bombe roule si on marche dedans : la pousser, c'est l'emmener avec soi. Le cercle montre la portée du souffle.
// 1) Elle s'allume à l'approche : sauter par-dessus et filer, ou reculer... et sauter le cratère.
// 2) Pétard mouillé : la mèche s'éteint, tout va bien. Sauf si on revient près d'elle.
// 3) La dernière tombe du plafond et roule vers nous.
const FY = 400, CY = 270;

LEVELS[61] = {
    name: 'Niveau 61', start: { x: 112, y: FY - 32 }, bounds: [94, 676], bg: 'bg',
    build: () => ({
        ents: [
            ...hall(100, CY, 700, FY), ...ground('g', 100, 700, FY),
            bomb('b1', 250, FY, { fuse: 74 }),
            bomb('b2', 410, FY, { fuse: 46, dud: true }),
            hung('b3', 560, CY, 38, { fuse: 66 })
        ],
        portal: { x: 655, y: FY - 30, w: 30, h: 30 },
        rules: [
            { if: s => fx(s) >= 172, do: s => { light(s, 'b1'); } },
            { if: s => fx(s) >= 305, do: s => { light(s, 'b2'); } },
            { if: s => s.E.b2.fizz && Math.abs(fx(s) - s.E.b2.x) < 56, do: s => { light(s, 'b2', 22); } },
            { if: s => fx(s) >= 484, do: s => { drop(s, 'b3', { vx: -1.7, fr: 1 }); light(s, 'b3'); } }
        ]
    })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 2 (n° 62 dans la liste complète)
// ══════════════════════════════════════════════════════════════════════
{
// N62 : « Ouvre-toi ». Deux murs de briques, aucune porte : il faut les faire sauter soi-même.
// 1) Pousser la bombe vers le mur et reculer. Trop simple : une autre tombe là où on attendait -> reculer encore.
// 2) La deuxième bombe tombe entre le cratère et le mur : la toucher une fois, puis tenir sur le petit bout de sol hors du souffle.
const FY = 400, CY = 290;

LEVELS[62] = {
    name: 'Niveau 62', start: { x: 112, y: FY - 32 }, bounds: [94, 676], bg: 'bg',
    build: () => ({
        ents: [
            ...hall(100, CY, 700, FY), ...ground('g', 100, 700, FY),
            ...bricks('m', 420, 450, CY, FY), ...bricks('n', 600, 630, CY, FY),
            bomb('a', 280, FY, { fuse: 84 }),
            hung('c', 320, CY, 24, { fuse: 40 }),
            hung('d', 520, CY, 24, { fuse: 62 })
        ],
        portal: { x: 658, y: FY - 30, w: 30, h: 30 },
        rules: [
            { if: s => s.E.a.lit && s.E.a.t <= 46, do: s => { drop(s, 'c'); light(s, 'c'); } },
            { if: s => fx(s) >= 462, do: s => { drop(s, 'd'); } }
        ]
    })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 3 (n° 63 dans la liste complète)
// ══════════════════════════════════════════════════════════════════════
{
// N63 : « Réaction en chaîne ». Sous le pont, une rangée de bombes. Au premier pas, elles sautent une à une derrière nous et le pont avec.
// Au milieu, la chaîne s'arrête : ce n'est qu'une mèche plus lente, qui court vers les bombes du portail -> ne jamais souffler.
// Une bombe tombe aussi sur le pont, droit devant.
const TOP = 320, LOW = 430, CY = 210;            // pont, sol, plafond
const A = range(5), B = range(4);                // bombes d'avant et d'après la mèche
const SLOW = 58;                                 // durée de la mèche au sol (frames)

LEVELS[63] = {
    name: 'Niveau 63', start: { x: 112, y: TOP - 32 }, bounds: [94, 676], bg: 'bg',
    build: () => ({
        ents: [
            ...hall(100, CY, 700, LOW), ...ground('g', 100, 700, LOW, 170), ...ground('p', 100, 700, TOP, 14),
            { id: 'cord', k: 'cord', x1: 382, x2: 490, y: LOW - 4, p: 0 },
            ...A.map(i => bomb('a' + i, 130 + 60 * i, LOW, { fuse: 34, R: 106, delay: 18 })),
            ...B.map(i => bomb('b' + i, 500 + 60 * i, LOW, { fuse: 8, R: 106, delay: 14 })),
            { id: 'sp', k: 'spike', x: 290, y: TOP - 10, w: 25, h: 10, d: true, tile: true },
            hung('fall', 500, CY, 40, { fuse: 64 })
        ],
        portal: { x: 655, y: TOP - 30, w: 30, h: 30 },
        rules: [
            { if: s => fx(s) >= 168, do: s => { light(s, 'a0'); } },
            // La mèche prend le relais
            { once: false, if: s => s.E.a4.on === false && s.E.cord.p < 1, do: s => { s.E.cord.p = Math.min(1, s.E.cord.p + 1 / SLOW); } },
            { if: s => s.E.cord.p >= 1, do: s => { light(s, 'b0'); } },
            { if: s => fx(s) >= 408, do: s => { drop(s, 'fall', { vx: -1.2, fr: 1 }); light(s, 'fall'); } }
        ]
    })
};
}
