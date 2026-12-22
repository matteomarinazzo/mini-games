import { THEMES } from '../themes.js';

// MONDE 2 : tous ses niveaux, les uns après les autres.
// Un niveau = un bloc { ... } : ses constantes (B, fx, sp...) restent privées au bloc, donc aucun conflit entre niveaux.
// Ajouter un niveau : copier un bloc à la suite, changer LEVELS[n], puis augmenter « made » dans manifest.js.
export const LEVELS = {};

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 1 (n° 21 dans la liste complète)
// ══════════════════════════════════════════════════════════════════════
{
// N21 : deux scies, chacune sort quand le joueur est juste avant (~70 px). Solution : sauter x2.
const R = 20, FY = 400;
const fx = s => s.p.x + 13;
const SAWS = [['a', 300], ['b', 500]];

LEVELS[21] = {
    name: 'Niveau 21',
    start: { x: 120, y: 368 },
    bounds: [94, 676],
    bg: 'bg',
    build: () => ({
        ents: [
            { id: 'room', k: 'deco', x: 100, y: 300, w: 600, h: 100, c: 'room' },
            { id: 'floor', k: 'floor', x: 100, y: 400, w: 600, h: 1 },
            ...SAWS.map(([id, x]) => ({ id, k: 'saw', x, y: FY, r: R, fy: FY, hidden: true })) // [NEW]
        ],
        portal: { x: 650, y: 370, w: 30, h: 30 },
        rules: SAWS.map(([id, x]) => ({
            if: s => fx(s) >= x - 70,
            do: s => {
                s.E[id].hidden = false; // [NEW]
            }
        }))
    })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 2 (n° 22 dans la liste complète)
// ══════════════════════════════════════════════════════════════════════
{
// N22 : une scie apparaît au milieu et poursuit plus vite que le joueur (3.6 > 3 px/frame).
// Solution : courir sans s'arrêter jusqu'au mur gauche -> la scie se fige -> sauter par-dessus -> portail.
// ANTI-FEINTE (solution la plus simple) : la poursuite ne suit QUE x et ignore le saut. Sauter par-dessus la scie
// la fait juste faire demi-tour, et comme elle est plus rapide elle rattrape le joueur avant le portail :
// les allers-retours (droite/gauche/droite) ne font donc jamais gagner de temps. Seul le mur gauche la fige.
const R = 20, FY = 400, SPEED = 3.6;
const fx = s => s.p.x + 13;

LEVELS[22] = {
    name: 'Niveau 22',
    start: { x: 120, y: 368 },
    bounds: [94, 676],
    bg: 'bg',
    build: () => ({
        ents: [
            { id: 'room', k: 'deco', x: 100, y: 300, w: 600, h: 100, c: 'room' },
            { id: 'floor', k: 'floor', x: 100, y: 400, w: 600, h: 1 },
            { id: 'saw', k: 'saw', x: 440, y: FY, r: R, fy: FY, hidden: true, vx: 0 } // [NEW]
        ],
        portal: { x: 650, y: 370, w: 30, h: 30 },
        rules: [
            // Apparition quand le joueur approche
            {
                if: s => fx(s) >= 320,
                do: s => {
                    s.E.saw.hidden = false;
                }
            },
            // Poursuite en x (ignore le saut), dès que la scie est entièrement sortie, tant qu'elle n'est pas figée
            {
                once: false,
                if: s => !s.E.saw.hidden && s.E.saw.out >= 1 && !s.E.saw.still,
                do: s => {
                    const w = s.E.saw, d = fx(s) - w.x;
                    w.vx = Math.abs(d) <= SPEED ? d : Math.sign(d) * SPEED;
                }
            },
            // Joueur collé au mur gauche : la scie se fige (plus de déplacement ni de rotation)
            {
                if: s => !s.E.saw.hidden && s.p.x <= s.b[0] + 3,
                do: s => {
                    s.E.saw.still = true;
                    s.E.saw.vx = 0;
                }
            }
        ]
    })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 3 (n° 23 dans la liste complète)
// ══════════════════════════════════════════════════════════════════════
{
// N23 : 4 plateformes SOLIDES au-dessus de creux dans le sol. Marcher = descendre dans le creux et passer dessous. Sauter = passer dessus.
// PF1 : le fond du creux s'ouvre                                         -> par-dessus.
// PF2 : scie qui jaillit dès qu'on est au-dessus                          -> par-dessous.
// PF3 : le creux se remplit de piques quand on approche                   -> par-dessus.
// PF4 : AUSSI visible que les autres, mais fantôme : on tombe à travers et le fond s'ouvre -> par-dessous.
// Final : duo de piques qui sort quand le joueur est tout près            -> sauter.
const FY = 400, LOW = 412;                       // sol, fond des creux (12 px plus bas : un petit saut suffit pour ressortir)
const TOP = 370, PH = 8, PW = 60, SIDE = 24;     // plateformes : dessus, épaisseur, largeur ; SIDE = creux visible de chaque côté
const XS = [150, 290, 430, 570];
const fx = s => s.p.x + 13;
const foot = s => s.p.y + 32;
const over = (s, i) => fx(s) >= XS[i] - 6 && fx(s) <= XS[i] + PW + 6;
const inside = (s, i) => foot(s) > FY + 1 && s.p.x + 4 >= XS[i] - SIDE && s.p.x + 22 <= XS[i] + PW + SIDE; // descendu dans le creux i
const open = (s, i) => { s.E['low' + i].on = false; s.E['hole' + i].on = true; };

LEVELS[23] = {
    name: 'Niveau 23',
    start: { x: 60, y: 368 },
    bounds: [34, 736],
    bg: 'bg',
    build: () => ({
        ents: [
            { id: 'room', k: 'deco', x: 40, y: 300, w: 720, h: 100, c: 'room' },
            // Creux : fond du décor, fond solide, trou (visible seulement une fois ouvert)
            ...XS.flatMap((x, i) => [
                { id: 'dip' + i, k: 'deco', x: x - SIDE, y: FY, w: PW + 2 * SIDE, h: LOW - FY, c: 'room' },
                { id: 'hole' + i, k: 'deco', x: x - SIDE, y: LOW, w: PW + 2 * SIDE, h: 200, c: 'room', on: false },
                { id: 'low' + i, k: 'solid', x: x - SIDE, y: LOW, w: PW + 2 * SIDE, h: 200, c: 'dark' }
            ]),
            // Sol entre les creux
            ...[40, ...XS.map(x => x + PW + SIDE)].map((x, i) => ({ id: 'f' + i, k: 'solid', x, y: FY, w: (i < 4 ? XS[i] - SIDE : 760) - x, h: 200, c: 'dark', mv: 1 })),
            // Plateformes : PF4 reste fantôme (solid:false) mais visuellement identique aux autres
            ...XS.map((x, i) => (i < 3 ? { id: 'pf' + i, k: 'solid', x, y: TOP, w: PW, h: PH, c: 'dark', mv: 1 } : { id: 'pf' + i, k: 'deco', x, y: TOP, w: PW, h: PH, c: 'dark' })),
            // scie portée par PF2
            { id: 'saw', k: 'saw', host: 'pf1', dx: PW / 2, x: XS[1] + PW / 2, y: TOP, r: 42, hr: 36, fy: TOP, hidden: true },
            // piques dans le creux de PF3
            ...[0, 1, 2, 3].map(i => ({ id: 'sp' + i, k: 'spike', x: XS[2] - 20 + 25 * i, y: LOW, w: 25, h: 10, d: true, on: false })),
            // duo avant le portail
            { id: 'end', k: 'spike', x: 682, y: FY, w: 25, h: 10, d: true, on: false }
        ],
        portal: { x: 722, y: 370, w: 30, h: 30 },
        rules: [
            // PF1 : descendu dans le creux, le fond s'ouvre
            {
                if: s => inside(s, 0),
                do: s => { open(s, 0); }
            },
            // PF2 : la scie sort dès que le joueur est au-dessus (en l'air ou posé)
            {
                if: s => over(s, 1) && foot(s) <= TOP + 4,
                do: s => { s.E.saw.hidden = false; }
            },
            // PF3 : piques dans le creux
            {
                if: s => fx(s) >= XS[2] - 50,
                do: s => { for (const i of [0, 1, 2, 3]) Object.assign(s.E['sp' + i], { on: true, tx: s.E['sp' + i].x, ty: LOW - 10, tk: .3 }); }
            },
            // PF4 : passé à travers en descendant, le fond s'ouvre. Marcher dessous ne déclenche rien.
            {
                if: s => over(s, 3) && s.p.vy > 0 && foot(s) >= TOP && foot(s) <= TOP + 14,
                do: s => { open(s, 3); }
            },
            // Duo final
            {
                if: s => fx(s) >= 656,
                do: s => { Object.assign(s.E.end, { on: true, tx: 682, ty: 390, tk: .3 }); }
            }
        ]
    })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 4 (n° 24 dans la liste complète)
// ══════════════════════════════════════════════════════════════════════
{
// N24 (4e du monde 2) : porte initialement à droite.
// Comportement : chaque fois qu'on touche la porte, elle se téléporte aléatoirement dans la piece (toujours au sol).
// Solution : peut importe quand : sauter par dessus la porte (sans la toucher), se reposer au sol pour figer sa position, puis la toucher.

const FY = 400, PW = 30;
const MIN = 144, MAX = 626 - PW;   // 50px de marge avec les bords (94 / 676)
const fx = s => s.p.x + 13;        // centre des pieds
const foot = s => s.p.y + 32;      // bas des pieds

// Nouvelle position : au moins 150px du joueur (gauche ou droite), dans les limites
const newX = s => {
    const c = fx(s);
    const opts = [];
    if (c - 150 - PW >= MIN) opts.push([MIN, c - 150 - PW]);   // zone gauche
    if (c + 150 <= MAX) opts.push([c + 150, MAX]);             // zone droite
    if (!opts.length) return MIN;
    const [a, b] = opts[Math.floor(Math.random() * opts.length)];
    return a + Math.random() * (b - a);
};

LEVELS[24] = {
    name: 'Niveau 24',
    start: { x: 120, y: 368 },
    bounds: [94, 676],
    bg: 'bg',
    build: () => ({
        ents: [
            { id: 'room', k: 'deco', x: 100, y: 300, w: 600, h: 100, c: 'room' },
            { id: 'floor', k: 'floor', x: 100, y: 400, w: 600, h: 1 },

            // Faux portail mobile (le leurre qui se téléporte)
            { id: 'pf', k: 'fake', x: 650, y: 370, w: PW, h: 30 }
        ],
        // Vrai portail : caché hors de la pièce tant que la position n'est pas figée
        portal: { x: -100, y: 370, w: PW, h: 30 },
        rules: [
            // A. En l'air AU-DESSUS du faux portail (pieds au-dessus de son sommet) : on mémorise le survol
            {
                once: false,
                if: s => !s.f.lock && !s.p.g && fx(s) >= s.E.pf.x && fx(s) <= s.E.pf.x + PW && foot(s) <= FY - 30,
                do: s => {
                    s.f.over = 1;
                }
            },

            // B. Toucher le faux portail AU SOL (avant d'être figé) : il se téléporte et le survol est annulé
            //    (en l'air, le contact est ignoré pour permettre de sauter par-dessus)
            {
                once: false,
                if: s => !s.f.lock && s.p.g && s.hit(s.E.pf),
                do: s => {
                    s.f.over = 0;
                    s.E.pf.x = newX(s);
                }
            },

            // C. Survol validé + pieds reposés au sol sans avoir touché le portail : position figée
            {
                if: s => !s.f.lock && s.f.over && s.p.g && !s.hit(s.E.pf),
                do: s => {
                    s.f.lock = 1;
                    s.portal.x = s.E.pf.x;
                    s.E.pf.on = false;
                }
            }
        ]
    })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 5 (n° 25 dans la liste complète)
// ══════════════════════════════════════════════════════════════════════
{
// N25 (5e du monde 2) : « Carte penchée ». Pente descendante vers la droite, 3 rangées de piques VISIBLES (3 piques = 60 px chacune,
// écart 16 px < 18 px de hitbox => on ne peut pas se poser entre deux rangées ; portée cumulée 212 px >> saut max sur pente ~84 px).
// Solution : remonter à gauche (x<=~127) -> sauter dans le vide sur PF1 invisible (haute) -> PF2 -> PF3 -> sauter loin vers le portail.
// Calibré par simulation exacte du moteur (BFS sur toutes les entrées) : sans PF = impossible ; chaque PF est indispensable ;
// écart PF1-PF2 +6 px = impossible (serré), +3 px = encore faisable.

const X1 = 100, Y1 = 240, X2 = 700, Y2 = 480, H = 170;           // pente : sol (X1,Y1) -> (X2,Y2), décor de 170 px de haut au-dessus
const gy = x => Y1 + (Y2 - Y1) * (x - X1) / (X2 - X1);           // hauteur du sol (même formule que le moteur)
const ANG = Math.atan2(Y2 - Y1, X2 - X1);
const ROWS = [300, 390, 480];                                     // début de chaque rangée (3 piques de 20 px de pas)
// PF invisibles : [x, dessus, largeur]
const PF = [[165, 216, 50], [265, 250, 50], [415, 284, 50]];
const foot = s => s.p.y + 32;
const onPF3 = s => s.p.g && !s.p.sl && Math.abs(foot(s) - 284) < 2 && s.p.x + 22 > 400 && s.p.x + 4 < 485;

LEVELS[25] = {
    name: 'Niveau 25',
    start: { x: 190, y: 249 },
    bounds: [94, 676],
    bg: 'bg',
    build: () => ({
        ents: [
            { id: 'slope', k: 'slope', x1: X1, y1: Y1, x2: X2, y2: Y2, h: H, c: 'room' }, // [V3]
            ...ROWS.flatMap((x0, r) => [0, 1, 2].map(i => {
                const xc = x0 + 10 + 20 * i;
                return { id: 'sp' + r + i, k: 'spike', x: xc - 11, y: gy(xc) - 9.4, w: 22, h: 10, d: true, a: ANG }; // a = incliné sur la pente
            })),
            ...PF.map(([x, y, w], i) => ({ id: 'pf' + i, k: 'solid', oneWay: true, inv: true, c: 'dark', x, y, w, h: 10, ...(i === 0 && { pad: 10 }) })), // [V3] ; [V4] pad:10 = tolérance d'atterrissage de PF1 (voir game.js) solides non dessinés
            { id: 'wall', k: 'solid', x: 540, y: 0, w: 50, h: 1000, c: 'dark', on: false }
        ],
        portal: { x: 640, y: gy(655) - 30, w: 30, h: 30, a: ANG },
        rules: [
            // Mur gauche touché -> PF1 visible (pour pouvoir sauter dessus)
            {
                if: s => s.p.x <= 96,
                do: s => { s.E.pf0.inv = false; }
            },
            // Posé sur PF2 -> PF2 s'affiche
            {
                if: s => s.p.g && !s.p.sl && Math.abs(s.p.y + 32 - 250) < 2
                    && s.p.x + 22 > 265 && s.p.x + 4 < 350,
                do: s => { s.E.pf1.inv = false; }
            },
            // Posé sur PF3 -> PF3 s'affiche
            {
                if: onPF3,
                do: s => { s.E.pf2.inv = false; }
            },
            // Posé sur PF3 : on mémorise (et on annule un éventuel « départ » précédent si on y revient)
            {
                once: false,
                if: onPF3,
                do: s => { s.f.on3 = 1; s.f.left = 0; }
            },
            // On quitte PF3 (saut OU marche dans le vide) : on note juste le départ, la décision vient après
            {
                once: false,
                if: s => s.f.on3 && !s.p.g,
                do: s => { s.f.on3 = 0; s.f.left = 1; }
            },
            // SAUT LONG : en l'air, encore à hauteur de PF3, et proche du mur (30 px avant) -> le mur apparaît (une seule fois, jamais si chute décidée)
            {
                once: false,
                if: s => s.f.left && !s.f.fall && !s.f.wall && !s.p.g && s.p.x + 22 >= 510 && foot(s) <= 290,
                do: s => { s.f.wall = 1; s.E.wall.on = true; }
            },
            // CHUTE / saut trop court : dès que le joueur est clairement sous PF3 (en descente) sans que le mur soit apparu -> plus de mur, jamais
            {
                once: false,
                if: s => s.f.left && !s.f.wall && !s.f.fall && s.p.vy > 0 && foot(s) > 284 + 10,
                do: s => { s.f.fall = 1; s.E.wall.on = false; }
            },
            // Chute : on retire les piques seulement quand le joueur est assez bas (proche des piques)
            {
                once: false,
                if: s => s.f.fall && !s.f.dec && foot(s) > gy(s.p.x + 13) - 70,
                do: s => {
                    s.f.dec = 1;
                    for (let r = 0; r < 3; r++) for (let i = 0; i < 3; i++) s.E['sp' + r + i].on = false;
                }
            },
        ]
    })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 6 (n° 26 dans la liste complète)
// ══════════════════════════════════════════════════════════════════════
{
// N26 (6e du monde 2) : Un portail à gauche, un portail à droite, au milieu : un plateforme posée en y = 200.
// Comportement :
// 1) si le joueur saute à droite, une longue rangé de pique sort du sol (avec animation) et le tue dans tous les cas.
// 2) si le joueur se laisse tomber à droite, une seule rangé de pique se lève un peu plus loin à droite. si le joueur saute par dessus et touche le portail (fake) il meurt.
// 3) si le joueur se laisse tomber à gauche, une scie se lève du sol et le tue.
// 4) si le joueur saute à gauche, la même scie se lève et le poursuit vers la gauche et le tue dans tous les cas. elle le suit à gauche ou à droite s'il tente de sauter par dessus. Si le joueur atteint malgré tout le portail (fake) à gauche, il meurt.
// Solution : le joueur doit se laisser tomber à droite, puis passe à gauche (sous la plateforme) 50 px avant d'atteindre la scie cachée, elle se lève mais ne bouge pas. Le joueur saute par dessus. Juste à droite du portail gauche, une dernière pique sort du sol quand on s'en approche : le joueur saute par dessus et atteint le portail (vrai) à gauche.

const R = 20, FY = 400, SPEED = 3.6;
const PX = 350, PY = 300, PWD = 100;            // plateforme centrale posée en y = 200
const PL = PX, PR = PX + PWD;                   // bords gauche (350) / droit (450)
const SAW_X = PX - R;                           // 330 : x de droite de la scie (330+20=350) est sur le x gauche de la plateforme
const SP_X = PR + 50;                           // 500 : 1e rangée à 50px du x droite de la plateforme
const fx = s => s.p.x + 13;                     // centre des pieds
const foot = s => s.p.y + 32;                   // bas des pieds
const onPlat = s => s.p.g && Math.abs(foot(s) - PY) <= 2 && s.p.x + 22 >= PL && s.p.x + 4 <= PR;

const dark = THEMES[1].c.dark;

LEVELS[26] = {
    name: 'Niveau 26',
    start: { x: 387, y: PY - 32 },                  // départ au milieu de la plateforme (posé en y = 200)
    bounds: [94, 676],
    bg: 'bg',
    build: () => ({
        ents: [
            { id: 'room', k: 'deco', x: 100, y: 200, w: 600, h: 200, c: 'room' },
            { id: 'floor', k: 'floor', x: 100, y: 400, w: 600, h: 1 },
            { id: 'plat', k: 'solid', x: PX, y: PY, w: PWD, h: 10, c: dark, oneWay: true },

            // Piques à droite : 1e rangée à 50px de la plateforme (500), les autres à la suite (+50px)
            // Rangée normale = 1 spike de 50px (w: 50, h: 10)
            { id: 'sp0', k: 'spike', x: SP_X, y: FY, w: 25, h: 10, d: true, on: false },
            { id: 'sp1', k: 'spike', x: SP_X + 25, y: FY, w: 25, h: 10, d: true, on: false },
            { id: 'sp2', k: 'spike', x: SP_X + 50, y: FY, w: 25, h: 10, d: true, on: false },
            { id: 'sp3', k: 'spike', x: SP_X + 75, y: FY, w: 25, h: 10, d: true, on: false },

            // Scie cachée à gauche : son x de droite est sur le x gauche de la plateforme (330 + 20 = 350)
            { id: 'saw', k: 'saw', x: SAW_X, y: FY, r: R, fy: FY, hidden: true, vx: 0 },

            // Pique surprise juste à droite du portail (w: 25, h: 10) qui sort du sol quand on s'en approche
            { id: 'sp_p', k: 'spike', x: 140, y: FY, w: 25, h: 10, d: true, on: false },

            // Faux portail à droite
            { id: 'fk', k: 'fake', x: 660, y: 370, w: 30, h: 30 }
        ],
        portal: { x: 110, y: 370, w: 30, h: 30 },          // vrai portail à gauche
        rules: [
            // Détection de présence sur la plateforme
            {
                once: false,
                if: s => onPlat(s),
                do: s => {
                    s.f.onPlat = 1;
                    s.f.jump = 0;   // réinitialise si on saute sur place et qu'on retombe sur la plateforme
                }
            },
            // Détection du saut au-dessus de la plateforme
            {
                once: false,
                if: s => s.f.onPlat && !s.p.g && s.p.vy < 0 && s.p.y < PY,
                do: s => {
                    s.f.jump = 1;
                }
            },

            // Quitte la plateforme par la droite :
            // Si saut (et p.x > plat.x + plat.w) : la 1e et les autres piques se lèvent (longue rangée)
            // Si chute : seule la 1e se lève
            {
                once: false,
                if: s => s.f.onPlat && !s.f.depart && (s.p.x > PR || (fx(s) > PR && s.p.vy > 0)),
                do: s => {
                    s.f.depart = 1;
                    s.f.onPlat = 0;
                    const isJump = s.f.jump || s.p.vy < 0;
                    if (isJump) {
                        // 1) SAUT A DROITE : longue rangée (toutes les piques)
                        s.f.jumpRight = 1;
                        s.f.activeSpikes = ['sp0', 'sp1', 'sp2', 'sp3'];
                    } else {
                        // 2) CHUTE A DROITE : seule la 1e rangée
                        s.f.fallRight = 1;
                        s.f.activeSpikes = ['sp0'];
                    }
                    for (const id of s.f.activeSpikes) s.E[id].on = true;
                }
            },
            // Animation de montée des piques actives (montent vers FY - 10)
            {
                once: false,
                if: s => s.f.activeSpikes && s.E.sp0.y > FY - 10,
                do: s => {
                    for (const id of s.f.activeSpikes) {
                        s.E[id].y = Math.max(FY - 10, s.E[id].y - 2);
                    }
                }
            },

            // Quitte la plateforme par la gauche :
            // Si chute : la scie se lève et tue (statique)
            // Si saut : la scie se lève et poursuit vers la gauche
            {
                once: false,
                if: s => s.f.onPlat && !s.f.depart && (s.p.x + 22 < PL || (fx(s) < PL && s.p.vy > 0)),
                do: s => {
                    s.f.depart = 1;
                    s.f.onPlat = 0;
                    const isJump = s.f.jump || s.p.vy < 0;
                    if (isJump) {
                        // 4) SAUT A GAUCHE : la scie se lève et poursuit
                        s.f.jumpLeft = 1;
                        s.E.saw.hidden = false;
                        s.E.saw.still = false;
                    } else {
                        // 3) CHUTE A GAUCHE : la scie se lève et tue (statique)
                        s.f.fallLeft = 1;
                        s.E.saw.hidden = false;
                        s.E.saw.still = true;
                    }
                }
            },
            // 4) Poursuite en x par la scie (Cas 4)
            {
                once: false,
                if: s => s.f.jumpLeft && !s.E.saw.hidden && s.E.saw.out >= 1 && !s.E.saw.still,
                do: s => {
                    const w = s.E.saw, d = fx(s) - w.x;
                    w.vx = Math.abs(d) <= SPEED ? d : Math.sign(d) * SPEED;
                }
            },
            // Chute à gauche si le joueur dérive vers la gauche : la scie le poursuit
            {
                once: false,
                if: s => s.f.fallLeft && !s.E.saw.hidden && s.p.x < SAW_X,
                do: s => {
                    s.E.saw.still = false;
                    const w = s.E.saw, d = fx(s) - w.x;
                    w.vx = Math.abs(d) <= SPEED ? d : Math.sign(d) * SPEED;
                }
            },
            // Saut à droite puis passage sous la plateforme vers la gauche : la scie poursuit
            {
                if: s => s.f.jumpRight && s.p.g && fx(s) <= SAW_X + 50 && !s.f.sol,
                do: s => {
                    s.f.jumpLeft = 1;
                    s.E.saw.hidden = false;
                    s.E.saw.still = true;
                }
            },

            // Toucher le faux portail à droite : mort
            {
                once: false,
                if: s => s.hit(s.E.fk),
                do: s => {
                    s.die();
                }
            },
            // Toucher le portail à gauche lors d'un saut à gauche ou saut à droite : mort
            {
                once: false,
                if: s => (s.f.jumpLeft || s.f.fallLeft || s.f.jumpRight) && s.hit(s.portal),
                do: s => {
                    s.die();
                }
            },

            // SOLUTION : chute à droite, puis passage sous la plateforme vers la gauche.
            // 50 px avant d'atteindre la scie cachée, elle se lève mais ne bouge pas (figée).
            {
                if: s => s.f.fallRight && s.p.g && fx(s) <= SAW_X + 50 && fx(s) > SAW_X && !s.f.sol,
                do: s => {
                    s.f.sol = 1;
                    s.E.saw.hidden = false;
                    s.E.saw.still = true;
                    s.E.saw.vx = 0;
                }
            },

            // Pique devant le portail gauche : sort du sol quand on s'en approche
            {
                if: s => fx(s) <= 190,
                do: s => {
                    s.f.raisePortalSpike = 1;
                    s.E.sp_p.on = true;
                }
            },
            // Animation de montée de la pique devant le portail
            {
                once: false,
                if: s => s.f.raisePortalSpike && s.E.sp_p.y > FY - 10,
                do: s => {
                    s.E.sp_p.y = Math.max(FY - 10, s.E.sp_p.y - 2);
                }
            }
        ]
    }),
    onPortal: s => {
        if (s.f.jumpLeft || s.f.fallLeft || s.f.jumpRight) {
            s.die();
            return true;
        }
    }
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 7 (n° 27 dans la liste complète)
// ══════════════════════════════════════════════════════════════════════
{
// N27 (7e du monde 2) : Joueur à gauche, un portail à droite, une rangé de pique de w:25 et h:10 tous les 75px. Toute la partie se déroule avec les touches inversées -> s.f.inv = 1.
// Comportement : le joueur saute normalement par dessus les piques. arrivé à la 4e pique, celle si se deplace de 25px vers la droite quand le x du joueur atteint la moitié de la longueur de la pique. le joueur attérit donc sur la nouvelle position de la 4e pique et meurt.
// Solution : le joueur saute par dessus la 4e pique, atteint sa moitié, puis reviens en arrière  et retombe là où il n'y a plus de pique. Le joueur termine par sauter par dessus les autres piques et atteint le portail.

const FY = 400, SW = 25, GAP = 75;               // sol, largeur d'une pique, pas entre piques
const X0 = 220;                                  // x de la 1e pique
const N = 6;                                     // nombre de piques
const K = 3;                                     // index de la 4e pique (qui se décale)
const SPX = i => X0 + i * GAP;                   // x de la pique i
const fx = s => s.p.x + 13;                      // centre des pieds

LEVELS[27] = {
    name: 'Niveau 27',
    start: { x: 120, y: 368 },
    bounds: [94, 676],
    bg: 'bg',
    build: () => ({
        ents: [
            { id: 'room', k: 'deco', x: 100, y: 300, w: 600, h: 100, c: 'room' },
            { id: 'floor', k: 'floor', x: 100, y: 400, w: 600, h: 1 },

            // Rangée de piques (toutes visibles), une tous les 75 px
            ...Array.from({ length: N }, (_, i) => (
                { id: 'sp' + i, k: 'spike', x: SPX(i), y: FY - 10, w: SW, h: 10, d: true }
            ))
        ],
        portal: { x: 650, y: 370, w: 30, h: 30 },
        rules: [
            // Touches inversées dès le début, pour toute la partie (jamais remis à 0)
            {
                if: s => true,
                do: s => {
                    s.f.inv = 1;
                }
            },
            // 4e pique : quand le joueur atteint la moitié de sa longueur, elle se décale de 25 px vers la droite
            {
                if: s => fx(s) >= SPX(K) + SW / 2,
                do: s => {
                    Object.assign(s.E['sp' + K], { tx: SPX(K) + SW, ty: FY - 10, tk: .5 });
                }
            }
        ]
    })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 8 (n° 28 dans la liste complète)
// ══════════════════════════════════════════════════════════════════════
{
// N28 (8e du monde 2) : 2 sols, une pente. un portail (fake) à droite, le joueur à gauche. Un btn visible (btn1). btn 2 pas visible. 
// Partie 1 : comportement : 
// 1) Le joueur descent la rampe, touche le btn1 : le sol descent d'un cran (avec animation), le btn1 est marqué comme cliqué, le btn2 apparait.
// 2) Le joueur remonte la pente, touche le btn2 : le sol descent d'un cran (avec animation), le btn2 est marqué comme cliqué, le btn1 redevient normal.
// 3) Ainsi de suite, jusqu'à ce qu'il manque un seul cran avant que le joueur puisse aller sur le sol2. à ce moment-là : le btn à cliquer doit être le btn1. Si on le touche : on meurt
// Solution : il faut sauter par dessus le btn1, se poser au sol, puis toucher le btn1. Le sol descent du dernier cran.
// Partie 2 : comportement :
// 1) Le joueur atteint le portail (fake) : le portail fake disparait et le vrai portail apparait en x = 560.
// 2) Le joueur se dirige vers le portail (vrai) : un trou apparait.
// Solution : le joueur saute par dessus le trou et atteint le portail.

const CRAN = 50;
const TRAP_AT = 2; // nombre de crans déjà descendus : piège au clic suivant (3e clic)
const SOL_B1 = 400, SOL_B2 = 250;
const fx = s => s.p.x + 13;
const move = (s, id, y, k = .2) => Object.assign(s.E[id], { tx: s.E[id].x, ty: y, tk: k });
const press = (s, id, sol, k = .2) => Object.assign(s.E[id], {
    h: 8, tx: s.E[id].x, ty: sol - 8, tk: k
});
const unpress = (s, id, y, k = .2) => Object.assign(s.E[id], {
    h: 16, tx: s.E[id].x, ty: y, tk: k
});
const ready = e => e.h === 16;

LEVELS[28] = {
    name: 'Niveau 28',
    start: { x: 110, y: 200 },
    bounds: [94, 676],
    bg: 'bg',
    build: () => ({
        ents: [
            { id: 'room', k: 'deco', x: 100, y: 200, w: 600, h: 200, c: 'room' },
            { id: 'bg', k: 'deco', x: 100, y: 250, w: 399, h: 200, c: 'dark' },
            { id: 'slope', k: 'slope', x1: 150, y1: 250, x2: 500, y2: 400, h: 200, c: 'room' },
            { id: 'roof', k: 'solid', x: 100, y: 0, w: 600, h: 200, c: 'dark' },
            { id: 'floor', k: 'solid', x: 100, y: 400, w: 600, h: 1, c: 'dark' },
            { id: 'floor1', k: 'solid', x: 100, y: 250, w: 50, h: 200, c: 'dark', oneWay: true },
            { id: 'floor2', k: 'solid', x: 550, y: 250, w: 150, h: 200, c: 'dark', mv: true, oneWay: false },
            { id: 'btn1', k: 'btn', x: 500, y: 384, w: 16, h: 16, c: '#d22', cp: '#7a1111' },
            { id: 'btn2', k: 'btn', x: 117, y: 234, w: 16, h: 16, c: '#d22', cp: '#7a1111', on: false },
            { id: 'fp', k: 'fake', x: 660, y: 220, w: 30, h: 30 },

            // Pont indispensable : le squelette laisse 50 px entre la pente (x=500)
            // et floor2 (x=550). À y=400, ce petit sol assure la continuité praticable.
            { id: 'bridge', k: 'solid', x: 500, y: 400, w: 50, h: 1, c: 'dark' },
            // Trou final devant le portail nouvellement placé, sans déplacer le gap d'origine.
            { id: 'gap', k: 'gap', x: 590, y: 390, w: 25, h: 1000, c: 'light', on: false, pf: true }
        ],
        // Portail initial conservé hors champ comme dans le squelette ; sa cible sera x=560,y=370.
        portal: { x: 560, y: -100, w: 30, h: 30 },
        rules: [
            // Le moteur ne colle naturellement à une pente que pendant une descente. Cette
            // règle permet aussi de la remonter : si le joueur est au sol et à moins de
            // 4 px de la surface, ses pieds suivent la pente (sans téléporter un saut).
            {
                once: false,
                if: s => {
                    const e = s.SL, x = fx(s);
                    if (!e || x < e.x1 || x > e.x2 || !s.p.g || s.p.vy !== 0) return false;
                    const y = e.y1 + (e.y2 - e.y1) * (x - e.x1) / (e.x2 - e.x1);
                    return Math.abs(s.p.y + 32 - y) <= 4;
                },
                do: s => {
                    const e = s.SL, x = fx(s);
                    const y = e.y1 + (e.y2 - e.y1) * (x - e.x1) / (e.x2 - e.x1);
                    s.p.y = y - 32; s.p.g = true; s.p.sl = true;
                }
            },
            // Avant l'approche, le faux portail descend au niveau du sol bas pour être
            // atteignable après le déplacement de floor2 ; sa position initiale reste intacte.
            {
                if: s => s.f.fin && !s.f.fpAnime && fx(s) >= 610,
                do: s => {
                    s.f.fpAnime = 1;
                    Object.assign(s.E.fp, { ty: 370, tk: .25 });
                }
            },
            // Détecteur du passage en l'air au-dessus du bouton 1, uniquement au cran-piège.
            {
                once: false,
                if: s => s.f.crans === TRAP_AT && !s.f.b1Survole && !s.p.g &&
                    s.p.x + 4 < s.E.btn1.x + s.E.btn1.w && s.p.x + 22 > s.E.btn1.x &&
                    s.p.y + 32 <= s.E.btn1.y + 2,
                do: s => {
                    s.f.b1Survole = 1;
                }
            },
            // Bouton 1 : crans 1 et 3. Au dernier, il faut l'avoir survolé puis revenir posé.
            {
                once: false,
                if: s => s.f.crans !== TRAP_AT && (s.f.crans || 0) < 2 &&
                    s.p.g && ready(s.E.btn1) && s.hit(s.E.btn1),
                do: s => {
                    s.f.crans = (s.f.crans || 0) + 1;
                    press(s, 'btn1', SOL_B1);
                    move(s, 'floor2', 250 + CRAN * s.f.crans);
                    move(s, 'fp', 220 + CRAN * s.f.crans);
                    s.E.btn2.on = true;
                }
            },
            {
                once: false,
                if: s => s.f.crans === TRAP_AT && !s.f.fin && s.p.g &&
                    ready(s.E.btn1) && s.hit(s.E.btn1),
                do: s => {
                    if (!s.f.b1Survole) {
                        s.die();
                        return;
                    }
                    s.f.fin = 1;
                    s.f.crans = TRAP_AT + 1;
                    press(s, 'btn1', SOL_B1);
                    move(s, 'floor2', 250 + CRAN * s.f.crans);
                    move(s, 'fp', 220 + CRAN * s.f.crans);
                }
            },
            // Bouton 2 : deuxième cran, puis le bouton 1 ressort/réarme.
            {
                once: false,
                if: s => s.f.crans === 1 && s.p.g && ready(s.E.btn2) &&
                    s.E.btn2.on !== false && s.hit(s.E.btn2),
                do: s => {
                    s.f.crans = 2;
                    press(s, 'btn2', SOL_B2);
                    move(s, 'floor2', 250 + CRAN * s.f.crans);
                    move(s, 'fp', 220 + CRAN * s.f.crans);
                    unpress(s, 'btn1', 384);
                }
            },
            // Le faux portail conserve la coordonnée demandée y=220. Après que floor2
            // descend à y=400, il est 150 px au-dessus du joueur et un saut (36 px)
            // ne peut pas l'atteindre. On active donc au passage sous son abscisse,
            // sans déplacer l'entité : c'est le compromis qui respecte le squelette.
            // Arrivée sous le faux portail : remplacement et apparition du trou.
            {
                if: s => s.f.fin && !s.f.fpUtilise && fx(s) >= 650,
                do: s => {
                    s.f.fpUtilise = 1;
                    s.E.fp.on = false;
                    s.E.fp.used = 1;
                    Object.assign(s.portal, { x: 560, y: 370, w: 30, h: 30 });
                    s.clip = 400; // le moteur fixe clip à partir du portail initial (masqué hors écran)
                }
            },
            {
                if: s => s.f.fpUtilise && s.p.x <= 625,
                do: s => {
                    s.E.gap.on = true;
                }
            }
        ],
        // Ignore le portail caché initialement ; le portail déplacé est gagnant.
        onPortal(s) { return !s.f.fpUtilise; }
    })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 9 (n° 29 dans la liste complète)
// ══════════════════════════════════════════════════════════════════════
{
// N29 (9e du monde 2) : Saut calibré (chargeJump), scie, boutons-pièges et piques. Aller simple.
// Mécanique : bouton 1 active le saut chargé (s.f.chargeJump = 1).
// Court maintien (ou clic rapide) = saut très puissant (mortel contre les piques au plafond).
// Maintien prolongé (jusqu'à 2000 ms) = saut amorti / faible, pour franchir les trous sans toucher le plafond.
// Parcours :
// 1) Toucher btn1 : le saut chargé s'active et la scie sort (les piques du plafond et des murs sont là dès le début).
// 2) Calibrer ses sauts par-dessus les deux premiers trous et la scie (en évitant le bouton-piège btn2).
// 3) Sauter par-dessus le grand trou vers la plateforme droite (en évitant le bouton-piège btn3).
// 4) Entrer dans le portail à droite : c'est le vrai, le niveau est fini.
// Le retour vers la gauche prévu au départ a été retiré (trop frustrant) : gap3 reste donc toujours fermé.

const press = (s, id, sol, k = .2) => Object.assign(s.E[id], {
    h: 8, tx: s.E[id].x, ty: sol - 8, tk: k
});
const ready = e => e.h === 16;

LEVELS[29] = {
    name: 'Niveau 29',
    start: { x: 115, y: 368 },
    bounds: [94, 676],
    bg: 'bg',
    build: () => ({
        ents: [
            // Décor & structure de la salle
            { id: 'room', k: 'deco', x: 100, y: 200, w: 600, h: 200, c: 'room' },
            { id: 'roof', k: 'solid', x: 100, y: 0, w: 600, h: 200, c: 'dark' },
            { id: 'wall_l', k: 'solid', x: 0, y: 0, w: 100, h: 600, c: 'dark' },
            { id: 'wall_r', k: 'solid', x: 700, y: 0, w: 100, h: 600, c: 'dark' },
            { id: 'floor_base', k: 'solid', x: 100, y: 401, w: 600, h: 200, c: 'dark' },

            // Plateforme 1 (gauche) : départ (x:100..145), milieu (x:145..185), zone btn1 (x:185..230)
            { id: 'f1_a', k: 'solid', x: 100, y: 400, w: 45, h: 1, c: 'dark' },
            { id: 'f1_b', k: 'solid', x: 145, y: 400, w: 40, h: 1, c: 'dark' },
            { id: 'f1_c', k: 'solid', x: 185, y: 400, w: 45, h: 1, c: 'dark' },

            // Trou du retour abandonné (gap3) : jamais ouvert
            { id: 'gap3', k: 'gap', x: 145, y: 400, w: 40, h: 1000, c: 'light', pf: true, on: false },

            // Trou 1 (60 px)
            { id: 'gap1', k: 'gap', x: 230, y: 400, w: 60, h: 1000, c: 'light', pf: true, on: true },

            // Plateforme 2 (îlot) : x:290..345 (55 px)
            { id: 'f2', k: 'solid', x: 290, y: 400, w: 55, h: 1, c: 'dark' },

            // Trou 2 (50 px)
            { id: 'gap2', k: 'gap', x: 345, y: 400, w: 50, h: 1000, c: 'light', pf: true, on: true },

            // Plateforme 3 (milieu) : x:395..540 (145 px) - Scie + bouton piège
            { id: 'f3', k: 'solid', x: 395, y: 400, w: 145, h: 1, c: 'dark' },

            // Trou 4 (grand trou : 80 px)
            { id: 'gap4', k: 'gap', x: 540, y: 400, w: 80, h: 1000, c: 'light', pf: true, on: true },

            // Plateforme 4 (droite) : x:620..700 (80 px) - Portail + bouton piège
            { id: 'f4', k: 'solid', x: 620, y: 400, w: 80, h: 1, c: 'dark' },

            // Boutons :
            // btn1 : active le saut chargé et fait sortir la scie
            { id: 'btn1', k: 'btn', x: 200, y: 384, w: 16, h: 16, c: '#d22', cp: '#7a1111' },
            // btn2 : piège mortel sur la plateforme centrale
            { id: 'btn2', k: 'btn', x: 465, y: 384, w: 16, h: 16, c: '#d22', cp: '#7a1111' },
            // btn3 : piège mortel devant le portail
            { id: 'btn3', k: 'btn', x: 635, y: 384, w: 16, h: 16, c: '#d22', cp: '#7a1111' },

            // Scie mobile au sol (plateforme 3)
            { id: 'saw1', k: 'saw', x: 440, y: 400, r: 20, fy: 400, vx: 1.5, hidden: true },

            // Piques au plafond (24 piques de 25 px de large, couvrent tout le plafond de x=100 à x=700)
            ...Array.from({ length: 24 }, (_, i) => ({
                id: 'spc' + i,
                k: 'spike',
                x: 100 + i * 25,
                y: 200,
                w: 25,
                h: 10,
                r: 2,
                d: true,
                on: true
            })),

            // Piques mur gauche (pointent vers la droite, r:1)
            ...Array.from({ length: 5 }, (_, i) => ({
                id: 'spl' + i,
                k: 'spike',
                x: 100,
                y: 200 + i * 25,
                w: 10,
                h: 25,
                r: 1,
                d: true,
                on: true
            })),

            // Piques mur droit (pointent vers la gauche, r:3)
            ...Array.from({ length: 5 }, (_, i) => ({
                id: 'spr' + i,
                k: 'spike',
                x: 690,
                y: 200 + i * 25,
                w: 10,
                h: 25,
                r: 3,
                d: true,
                on: true
            }))
        ],

        // Portail (vrai), à droite
        portal: { x: 665, y: 370, w: 30, h: 30 },

        rules: [
            // Clic sur le premier bouton (btn1) : activation de s.f.chargeJump et sortie de la scie (les piques sont déjà actives)
            {
                if: s => s.p.g && ready(s.E.btn1) && s.hit(s.E.btn1),
                do: s => {
                    press(s, 'btn1', 400);
                    s.f.chargeJump = 1;
                    s.f.jumpMax = -20;
                    s.f.jumpMin = -2.5;
                    // Activation des piques au plafond
                    for (let i = 0; i < 24; i++) s.E['spc' + i].on = true;
                    // Activation des piques sur les murs latéraux
                    for (let i = 0; i < 5; i++) {
                        s.E['spl' + i].on = true;
                        s.E['spr' + i].on = true;
                    }
                    // Sortie de la scie
                    s.E.saw1.hidden = false;
                }
            },

            // Bouton 2 : piège mortel
            {
                if: s => s.p.g && ready(s.E.btn2) && s.hit(s.E.btn2),
                do: s => {
                    press(s, 'btn2', 400);
                    s.die();
                }
            },

            // Bouton 3 : piège mortel
            {
                if: s => s.p.g && ready(s.E.btn3) && s.hit(s.E.btn3),
                do: s => {
                    press(s, 'btn3', 400);
                    s.die();
                }
            },

            // Patrouille aller-retour de la scie sur la plateforme 3 (x entre 420 et 515)
            {
                once: false,
                if: s => !s.E.saw1.hidden && (s.E.saw1.x > 515 || s.E.saw1.x < 420),
                do: s => {
                    const e = s.E.saw1;
                    e.x = Math.max(420, Math.min(515, e.x));
                    e.vx = -e.vx;
                }
            },
        ],
    })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 10 (n° 30 dans la liste complète)
// ══════════════════════════════════════════════════════════════════════
{
// N30 (10e du monde 2) : Salle à l'envers (rotation 180°), scie poursuivante et gap.
// Mécanique : s.f.rot = 180 (ou 90, 270) applique une rotation complète de la salle.
// À 180° : la tête est à l'envers, le sol est en haut, flèche droite fait aller à gauche.
// Déroulement :
// 1) On commence la tête à l'envers sur le sol en haut.
// 2) Dès qu'on avance vers la droite, la scie 1 roule vers nous dans une seule direction.
// 3) On saute par-dessus : la scie s'arrête net ("elle s'arrête et c'est bon").
// 4) On saute par-dessus le trou (gap1).
// 5) On franchit la seconde scie (saw2) et on entre dans le portail pour remporter le niveau.

LEVELS[30] = {
    name: 'Niveau 30',
    start: { x: 130, y: 368 },
    bounds: [94, 676],
    bg: 'bg',
    build: () => ({
        // Initialisation de la rotation à 180° (tête à l'envers)
        f: { rot: 180 },

        ents: [
            // Décor & structure de la salle (600x200 centrée en 400, 300)
            { id: 'room', k: 'deco', x: 100, y: 200, w: 600, h: 200, c: 'room' },
            { id: 'roof', k: 'solid', x: 100, y: 0, w: 600, h: 200, c: 'dark' },
            { id: 'wall_l', k: 'solid', x: 0, y: 0, w: 100, h: 600, c: 'dark' },
            { id: 'wall_r', k: 'solid', x: 700, y: 0, w: 100, h: 600, c: 'dark' },
            { id: 'floor_base', k: 'solid', x: 100, y: 401, w: 600, h: 200, c: 'dark' },

            // Plateforme 1 : départ et zone de la scie poursuivante (x:100..420)
            { id: 'f1', k: 'solid', x: 100, y: 400, w: 320, h: 1, c: 'dark' },

            // Le trou (gap1 : 65 px)
            { id: 'gap1', k: 'gap', x: 420, y: 400, w: 65, h: 1000, c: 'light', pf: true, on: false },

            // Plateforme 2 : seconde scie et portail (x:485..700)
            { id: 'f2', k: 'solid', x: 485, y: 400, w: 215, h: 1, c: 'dark' },

            // Scie 1 : roule vers le joueur puis s'arrête définitivement une fois sautée
            { id: 'saw1', k: 'saw', x: 340, y: 400, r: 20, fy: 400, vx: 0, hidden: false },

            // Scie 2 : scie d'obstacle fixe avant le portail
            { id: 'saw2', k: 'saw', x: 565, y: 400, r: 20, fy: 400, hidden: false }
        ],

        portal: { x: 650, y: 370, w: 30, h: 30 },

        rules: [
            // Déclenchement de la scie 1 dès que le joueur avance
            {
                if: s => !s.f.sawActive && (s.p.mv || s.p.x > 140),
                do: s => {
                    s.f.sawActive = 1;
                    s.E.saw1.vx = -2.2;
                }
            },

            // Dès qu'on saute par-dessus la scie 1, elle s'arrête net
            {
                if: s => s.f.sawActive && !s.f.sawStopped && s.p.x > s.E.saw1.x + 18,
                do: s => {
                    s.f.sawStopped = 1;
                    s.E.saw1.vx = 0;
                }
            },

            // Le trou s'ouvre quand le joueur s'approche
            {
                if: s => s.p.x >= 390,
                do: s => {
                    s.E.gap1.on = true;
                }
            }
        ]
    })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 11 (n° 31 dans la liste complète)
// ══════════════════════════════════════════════════════════════════════
{
// N31 (11e du monde 2) : « Le S ». Trois étages : A (vers la droite), B (vers la gauche), C (vers la droite).
// A1 : une scie descend du plafond au-dessus de la pique, puis remonte (cycle)      -> attendre, sauter quand elle est rentrée.
// A2 : des scies tombent juste derrière puis roulent vers nous                      -> ne plus s'arrêter, sauter celle du sol, puis le rebord.
// A3 : scie dans le mur de droite                                                  -> se laisser tomber collé au rebord.
// B1 : le sol s'ouvre (piques en dessous), puis une scie sort à l'atterrissage      -> deux sauts enchaînés.
// B2 : cette fois la scie sort du rebord, puis une autre du mur de gauche           -> sauter loin, puis revenir au milieu de la chute.
// C1 : une pique sort au dernier moment, et pendant le saut une scie plonge juste derrière -> sauter, s'arrêter net, attendre qu'elle remonte.
//      Ensuite, scie au sol.
// C2 : le portail s'enfuit derrière nous et le sol s'effondre                       -> demi-tour immédiat, sauter la dernière scie.
const FA = 190, FB = 310, FC = 430;              // hauteur des trois sols
const CYCLE = 130;                               // A1 : durée d'un aller-retour de la scie (frames)
const fx = s => s.p.x + 13;                      // centre des pieds
const foot = s => s.p.y + 32;                    // bas des pieds
const at = (s, y) => s.p.g && Math.abs(foot(s) - y) <= 2; // posé sur le sol y
const show = (s, ...ids) => { for (const id of ids) s.E[id].hidden = false; };
const rise = (s, id, y) => Object.assign(s.E[id], { on: true, tx: s.E[id].x, ty: y, tk: .3 });
const RAIN = [330, 400, 470];                    // A2 : scies qui tombent
const UNDER = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];    // B1 : piques sous la trappe (assez larges pour ne pas les éviter en tombant)

// mv: 1 sur les sols = on se rattrape au bord au lieu d'entrer dans le bloc (tolérance d'atterrissage du moteur)
LEVELS[31] = {
    name: 'Niveau 31',
    start: { x: 112, y: FA - 32 },
    bounds: [94, 676],
    bg: 'bg',
    build: () => ({
        ents: [
            { id: 'room', k: 'deco', x: 100, y: 90, w: 600, h: 340, c: 'room' },
            // Étage A : sol + rebord à droite
            { id: 'a', k: 'solid', x: 100, y: FA, w: 520, h: 20, c: 'dark', mv: 1 },
            { id: 'lipA', k: 'solid', x: 600, y: FA - 25, w: 20, h: 25, c: 'dark', mv: 1 },
            // Étage B : 3 morceaux (b2 = trappe) + rebord à gauche
            { id: 'b1', k: 'solid', x: 180, y: FB, w: 220, h: 20, c: 'dark', mv: 1 },
            { id: 'b2', k: 'solid', x: 400, y: FB, w: 60, h: 20, c: 'dark', mv: 1 },
            { id: 'b3', k: 'solid', x: 460, y: FB, w: 240, h: 20, c: 'dark', mv: 1 },
            { id: 'lipB', k: 'solid', x: 180, y: FB - 25, w: 20, h: 56, c: 'dark', mv: 1 }, // aussi haut que la scie wB
            // Étage C : c2 = partie qui s'effondre
            { id: 'c1', k: 'solid', x: 100, y: FC, w: 490, h: 170, c: 'dark', mv: 1 },
            { id: 'hole', k: 'deco', x: 590, y: FC, w: 110, h: 170, c: 'room' },
            { id: 'c2', k: 'solid', x: 590, y: FC, w: 110, h: 170, c: 'dark', mv: 1 },

            // A1
            { id: 'spA', k: 'spike', x: 230, y: FA - 10, w: 25, h: 10, d: true },
            { id: 'cA', k: 'saw', side: 'ceil', fy: 90, x: 242, y: 130, r: 20, arm: true, hidden: true },
            // A2
            ...RAIN.map((x, i) => ({ id: 'r' + i, k: 'saw', side: 'ceil', fy: 90, x, y: 90, r: 20, gy: .6, mask: ['a'], hidden: true })),
            { id: 'fA', k: 'saw', x: 535, y: FA, r: 20, fy: FA, hidden: true },
            // A3
            { id: 'wA', k: 'saw', side: 'right', fy: 700, x: 700, y: 250, r: 34, hidden: true },
            // B1
            ...UNDER.map(i => ({ id: 'spB' + i, k: 'spike', x: 320 + 25 * i, y: FC, w: 25, h: 10, d: true, on: false })),
            { id: 'fB', k: 'saw', x: 325, y: FB, r: 20, fy: FB, hidden: true },
            // B2
            { id: 'wB', k: 'saw', side: 'right', fy: 180, x: 180, y: FB + 3, r: 28, hidden: true },
            { id: 'wC', k: 'saw', side: 'left', fy: 100, x: 100, y: 385, r: 28, hidden: true },
            // C1
            { id: 'spC', k: 'spike', x: 250, y: FC, w: 25, h: 10, d: true, on: false },
            { id: 'cC', k: 'saw', side: 'ceil', fy: 330, x: 334, y: 368, r: 20, arm: true, hidden: true },
            { id: 'fC', k: 'saw', x: 420, y: FC, r: 20, fy: FC, hidden: true },
            // C2
            { id: 'fD', k: 'saw', x: 540, y: FC, r: 20, fy: FC, hidden: true }
        ],
        portal: { x: 655, y: FC - 30, w: 30, h: 30 },
        rules: [
            // A1 : la scie sort au-dessus de la pique, puis rentre, en boucle
            {
                if: s => fx(s) >= 165,
                do: s => { s.f.t1 = s.t; }
            },
            {
                once: false,
                if: s => s.f.t1 !== undefined,
                do: s => {
                    const t = (s.t - s.f.t1) % CYCLE;
                    if (t === 0) show(s, 'cA');
                    if (t === 70) s.E.cA.back = true;
                }
            },
            // A2 : chaque scie tombe quand on vient de passer dessous
            ...RAIN.map((x, i) => ({
                if: s => fx(s) >= x + 18 && foot(s) <= FA,
                do: s => { show(s, 'r' + i); }
            })),
            // ... touche le sol, puis roule vers la droite et disparaît devant le rebord
            {
                once: false,
                if: () => true,
                do: s => {
                    RAIN.forEach((_, i) => {
                        const e = s.E['r' + i];
                        if (e.hidden) return;
                        if (e.y >= FA && !e.vx) Object.assign(e, { y: FA, vy: 0, gy: 0, vx: 2.3 });
                        if (e.x >= 575) e.back = true;
                    });
                }
            },
            {
                if: s => fx(s) >= 472,
                do: s => { show(s, 'fA'); }
            },
            // A3
            {
                if: s => fx(s) >= 600,
                do: s => { show(s, 'wA'); }
            },
            // B1 : la trappe s'ouvre, les piques attendent en dessous
            {
                if: s => at(s, FB) && fx(s) <= 482,
                do: s => {
                    s.E.b2.on = false;
                    for (const i of UNDER) rise(s, 'spB' + i, FC - 10);
                }
            },
            // ... atterrissage de l'autre côté : une scie sort tout de suite et la trappe se referme
            {
                if: s => at(s, FB) && fx(s) <= 412,
                do: s => {
                    show(s, 'fB');
                    s.E.b2.on = true;
                    for (const i of UNDER) rise(s, 'spB' + i, FC);
                }
            },
            // B2
            {
                if: s => foot(s) <= FB && foot(s) > FA && fx(s) <= 215,
                do: s => { show(s, 'wB', 'wC'); }
            },
            // C1
            {
                if: s => at(s, FC) && fx(s) >= 212,
                do: s => { rise(s, 'spC', FC - 10); }
            },
            {
                if: s => foot(s) > FB + 20 && !s.p.g && fx(s) >= 244,
                do: s => { show(s, 'cC'); s.f.tc = s.t; }
            },
            // ... la scie descend jusqu'au sol, y reste un moment, puis remonte à sa place (on passe dessous)
            {
                once: false,
                if: s => s.f.tc,
                do: s => { const e = s.E.cC; e.y = s.t - s.f.tc < 48 ? Math.min(FC - 20, e.y + 8) : Math.max(368, e.y - 3); }
            },
            {
                if: s => at(s, FC) && fx(s) >= 352,
                do: s => { show(s, 'fC'); }
            },
            // C2 : le portail plonge dans le sol...
            {
                if: s => foot(s) > FB + 20 && fx(s) >= 605,
                do: s => {
                    s.f.flee = s.t;
                    Object.assign(s.portal, { tx: s.portal.x, ty: FC + 4, tk: .3 });
                }
            },
            // ... et ressort loin derrière
            {
                if: s => s.f.flee && s.t - s.f.flee >= 14,
                do: s => {
                    Object.assign(s.portal, { x: 455, tx: 455, ty: FC - 30 });
                }
            },
            // ... pendant que le sol s'effondre
            {
                if: s => s.f.flee && s.t - s.f.flee >= 26,
                do: s => {
                    s.E.c2.on = false;
                    show(s, 'fD');
                }
            }
        ]
    })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 12 (n° 32 dans la liste complète)
// ══════════════════════════════════════════════════════════════════════
{
// N32 (12e du monde 2) : « Le manège ». Deux scies tournent sans arrêt autour d'un bloc : il faut tourner avec elles.
// 1) Dessus : plafond trop bas pour sauter            -> entrer juste derrière une scie et la suivre.
// 2) À la sortie du plafond bas, le manège s'inverse   -> sauter la scie qui revient, puis tomber à droite.
// 3) Le bouton rouge inverse le manège (réutilisable)  -> l'activer pour que les scies traversent le tunnel dans notre sens.
// 4) Tunnel : suivre une scie ; une trappe s'ouvre au milieu -> petit saut (la tête touche le plafond).
// 5) Le portail monte sur un ascenseur                 -> ne pas hésiter. Raté : il redescend au bout d'un moment.
const TOP = 240, BOT = 380, FY = 424;            // dessus du bloc, dessous du bloc, sol du bas
const X1 = 290, X2 = 550;                        // côtés du bloc
const V = 2.5;                                   // vitesse des scies (le joueur fait 3)
const LOOP = [[X1, TOP], [X2, TOP], [X2, BOT], [X1, BOT]]; // trajet, dans le sens des aiguilles
const HALF = (X2 - X1) + (BOT - TOP);            // demi-tour = écart entre les deux scies
const UP = 335;                                  // hauteur max de l'ascenseur du portail
const fx = s => s.p.x + 13;
const foot = s => s.p.y + 32;
const flip = s => { for (const id of ['s0', 's1']) s.E[id].v *= -1; };

LEVELS[32] = {
    name: 'Niveau 32',
    start: { x: 120, y: TOP - 32 },
    bounds: [94, 676],
    bg: 'bg',
    build: () => ({
        ents: [
            { id: 'room', k: 'deco', x: 100, y: 130, w: 600, h: FY - 130, c: 'room' },
            { id: 'start', k: 'solid', x: 100, y: TOP, w: X1 - 100, h: 20, c: 'dark', mv: 1 },
            { id: 'block', k: 'solid', x: X1, y: TOP, w: X2 - X1, h: BOT - TOP, c: 'dark', mv: 1 },
            { id: 'cap', k: 'solid', x: 270, y: 130, w: 170, h: 66, c: 'dark' },            // plafond bas
            // Sol du bas en 3 morceaux (f2 = trappe du tunnel)
            { id: 'hole', k: 'deco', x: 373, y: FY, w: 44, h: 176, c: 'room' },
            { id: 'f1', k: 'solid', x: 100, y: FY, w: 273, h: 176, c: 'dark', mv: 1 },
            { id: 'f2', k: 'solid', x: 373, y: FY, w: 44, h: 176, c: 'dark', mv: 1 },
            { id: 'f3', k: 'solid', x: 417, y: FY, w: 283, h: 176, c: 'dark', mv: 1 },
            { id: 'lift', k: 'solid', x: 100, y: FY, w: 56, h: 176, c: 'dark', mv: 1 },     // ascenseur du portail
            { id: 'btn', k: 'btn', x: 655, y: FY - 16, w: 16, h: 16, c: '#d22', cp: '#7a1111' },
            ...[0, 1].map(i => ({ id: 's' + i, k: 'saw', free: true, mask: ['block', 'start'], x: 0, y: 0, r: 24, path: LOOP, d: 20 - HALF * i, v: V }))
        ],
        portal: { x: 113, y: FY - 30, w: 30, h: 30 },
        rules: [
            // 2) Le manège s'inverse une première fois
            {
                if: s => foot(s) <= TOP && fx(s) >= 455,
                do: s => { flip(s); }
            },
            // 3) Bouton : inverse le manège, puis se réarme après 1,5 s (une fois le joueur descendu)
            {
                once: false,
                if: s => s.p.g && s.E.btn.h === 16 && s.hit(s.E.btn),
                do: s => {
                    flip(s);
                    s.f.tb = s.t;
                    Object.assign(s.E.btn, { h: 8, y: FY - 8 });
                }
            },
            {
                once: false,
                if: s => s.E.btn.h === 8 && s.t - s.f.tb >= 90 && !s.hit({ x: 645, y: FY - 16, w: 36, h: 16 }),
                do: s => { Object.assign(s.E.btn, { h: 16, y: FY - 16 }); }
            },
            // 4) Trappe du tunnel
            {
                if: s => foot(s) > BOT && fx(s) <= 455,
                do: s => { s.E.f2.on = false; }
            },
            // 5) L'ascenseur du portail : monte, attend 2 s, redescend, attend 1 s, recommence
            {
                if: s => foot(s) > BOT && fx(s) <= 262,
                do: s => { s.f.up = 1; }
            },
            {
                once: false,
                if: s => s.f.up,
                do: s => {
                    const L = s.E.lift;
                    if (s.f.wait) s.f.wait--;
                    else if (s.f.up === 1) { L.y = Math.max(UP, L.y - 1); if (L.y <= UP) { s.f.up = 2; s.f.wait = 120; } }
                    else { L.y = Math.min(FY, L.y + 1); if (L.y >= FY) { s.f.up = 1; s.f.wait = 60; } }
                    s.portal.y = L.y - 30;
                }
            }
        ]
    })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 13 (n° 33 dans la liste complète)
// ══════════════════════════════════════════════════════════════════════
{
// N33 (13e du monde 2) : « L'ascenseur ». Le portail est visible en haut à gauche, il faut monter le chercher.
// 1) Couloir : une scie sort du sol, puis saut sur l'ascenseur (vide de chaque côté).
// 2) Montée : scie basse (sauter), scie HAUTE (surtout ne pas sauter), puis deux scies basses en même temps.
// 3) Faux arrêt devant un portail à droite : le sol s'y effondre    -> rester sur l'ascenseur.
// 4) L'ascenseur repart d'un coup vers les piques                    -> sauter à gauche au bon moment.
// 5) Le sol s'ouvre et le portail tombe tout en bas                  -> plonger, entre la scie de gauche puis celle de droite.
// 6) Retour au point de départ : une dernière scie avant le portail.
const LOW = 450, STOP = 270, HIGH = 160, ROOF = 80; // couloir du bas, faux arrêt, étage du haut, plafond
const SL = 320, SR = 480;                        // côtés de la cage
const fx = s => s.p.x + 13;
const foot = s => s.p.y + 32;
const show = (s, ...ids) => { for (const id of ids) s.E[id].hidden = false; };
const onLift = s => s.p.g && Math.abs(foot(s) - s.E.lift.y) <= 6 && s.p.x + 22 > 360 && s.p.x + 4 < 440;
// Scies de la cage : hauteur de l'ascenseur qui les lance, côté de départ (1 = gauche), vitesse, dy = écart avec l'ascenseur
const WAVES = [
    { y: 402, dir: -1, v: 3, dy: 0 },            // basse
    { y: 362, dir: 1, v: 2.4, dy: 64 },          // haute
    { y: 320, dir: 1, v: 3.4, dy: 0 },           // les deux ensemble
    { y: 320, dir: -1, v: 3.4, dy: 0 }
];

LEVELS[33] = {
    name: 'Niveau 33',
    start: { x: 112, y: LOW - 32 },
    bounds: [94, 676],
    bg: 'bg',
    build: () => ({
        ents: [
            // Décor : couloir du bas, cage, alcôve du faux portail, étage du haut, puits caché
            { id: 'low', k: 'deco', x: 100, y: 360, w: 220, h: LOW - 360, c: 'room' },
            { id: 'cage', k: 'deco', x: SL, y: ROOF, w: SR - SL, h: 520, c: 'room' },
            { id: 'alc', k: 'deco', x: SR, y: 180, w: 220, h: STOP - 180, c: 'room' },
            { id: 'high', k: 'deco', x: 100, y: ROOF, w: 220, h: HIGH - ROOF, c: 'room' },
            { id: 'well', k: 'deco', x: 100, y: HIGH, w: 100, h: 200, c: 'room' },
            // Murs et sols
            { id: 'roof', k: 'solid', x: 100, y: 0, w: 600, h: ROOF, c: 'dark' },
            { id: 'f0', k: 'solid', x: 100, y: LOW, w: 220, h: 150, c: 'dark', mv: 1 },
            { id: 'mid', k: 'solid', x: 200, y: HIGH, w: 120, h: 200, c: 'dark', mv: 1 },         // sol du haut (droite) + mur du puits
            { id: 'plug', k: 'solid', x: 100, y: HIGH, w: 100, h: 200, c: 'dark', mv: 1 },        // sol du haut (gauche), s'ouvre
            { id: 'wr', k: 'solid', x: SR, y: ROOF, w: 220, h: 100, c: 'dark' },
            { id: 'pit', k: 'deco', x: SR, y: STOP, w: 220, h: 330, c: 'room' },
            { id: 'fr', k: 'solid', x: SR, y: STOP, w: 220, h: 330, c: 'dark', mv: 1 },           // sol du faux portail, s'effondre
            { id: 'lift', k: 'solid', x: 360, y: LOW, w: 80, h: 14, c: 'dark', mv: 1, oneWay: true },
            { id: 'gate', k: 'solid', x: 310, y: 360, w: 10, h: 90, c: 'dark', on: false }, // ferme le couloir : pas de raccourci par la cage
            // Piques au plafond de la cage
            ...Array.from({ length: 6 }, (_, i) => ({ id: 'c' + i, k: 'spike', x: SL + 5 + 25 * i, y: ROOF, w: 25, h: 10, r: 2, d: true })),
            { id: 'fp', k: 'fake', x: 640, y: STOP - 30, w: 30, h: 30 },
            // Scies
            { id: 'f1', k: 'saw', x: 232, y: LOW, r: 20, fy: LOW, hidden: true },
            ...WAVES.map((w, i) => ({ id: 'w' + i, k: 'saw', free: true, mask: ['mid', 'fr', 'f0', 'wr'], x: w.dir > 0 ? SL - 24 : SR + 24, y: 0, r: 20, hr: 10, vx: w.dir * w.v, hidden: true })),
            { id: 'pl', k: 'saw', side: 'left', fy: 100, x: 100, y: 255, r: 36, hidden: true },
            { id: 'pr', k: 'saw', side: 'right', fy: 200, x: 200, y: 330, r: 30, hidden: true },
            { id: 'f2', k: 'saw', x: 212, y: LOW, r: 20, fy: LOW, hidden: true }
        ],
        portal: { x: 115, y: HIGH - 30, w: 30, h: 30 },
        rules: [
            // 1) Couloir
            {
                if: s => fx(s) >= 168,
                do: s => { show(s, 'f1'); }
            },
            // 2) L'ascenseur démarre quand on est dessus
            {
                if: onLift,
                do: s => {
                    s.f.ph = 1;
                    s.E.f1.back = true;
                }
            },
            {
                once: false,
                if: s => s.f.ph,
                do: s => {
                    const L = s.E.lift;
                    if (s.f.ph === 1) { L.y = Math.max(STOP, L.y - .8); if (L.y <= STOP) { s.f.ph = 2; s.f.t2 = s.t; } }
                    else if (s.f.ph === 2 && s.t - s.f.t2 >= 130) s.f.ph = 3;               // 3) faux arrêt (2 s)
                    else if (s.f.ph === 3) L.y = Math.max(ROOF + 14, L.y - 2.4);            // 4) départ brutal
                }
            },
            // Les scies de la cage suivent la hauteur de l'ascenseur
            {
                once: false,
                if: s => s.f.ph,
                do: s => {
                    WAVES.forEach((w, i) => {
                        const e = s.E['w' + i];
                        if (!e.gone && e.hidden && s.E.lift.y <= w.y) e.hidden = false;
                        e.y = s.E.lift.y - w.dy;
                        if (w.dir > 0 ? e.x > SR + 24 : e.x < SL - 24) e.gone = e.hidden = true;
                    });
                }
            },
            // 3) Le sol du faux portail s'effondre
            {
                if: s => s.p.g && fx(s) >= 520,
                do: s => { s.E.fr.on = false; }
            },
            // 5) Le sol du haut s'ouvre, le portail tombe en bas
            {
                if: s => foot(s) <= HIGH && fx(s) <= 232,
                do: s => {
                    s.E.plug.on = false;
                    s.E.gate.on = true;
                    s.clip = LOW;
                    s.f.drop = 1;
                    show(s, 'pl', 'pr');
                }
            },
            {
                once: false,
                if: s => s.f.drop && s.portal.y < LOW - 30,
                do: s => {
                    s.f.vy = (s.f.vy || 0) + .7;
                    s.portal.y = Math.min(LOW - 30, s.portal.y + s.f.vy);
                    if (s.portal.y >= LOW - 30) Object.assign(s.portal, { tx: 265, ty: LOW - 30, tk: .12 }); // puis glisse vers la cage
                }
            },
            // 6) Dernière scie
            {
                if: s => s.f.drop && s.p.g && foot(s) >= LOW,
                do: s => { show(s, 'f2'); }
            }
        ]
    })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 14 (n° 34 dans la liste complète)
// ══════════════════════════════════════════════════════════════════════
{
// N34 (14e du monde 2) : « La géante ». Une scie aussi haute que le couloir nous poursuit sur 4 étages et détruit le sol derrière elle.
// Étage 1 (droite) : pique, puis marche qui sort du sol.
// Étage 2 (gauche) : pique, puis plafond bas (ne pas sauter), puis pique surprise.
// Étage 3 (droite) : dalle qui tombe (piques en dessous), marche, plafond bas.
// Étage 4 (gauche) : pique, scie, puis le sol s'ouvre avec le portail  -> ne pas freiner : plonger avec lui.
const F = [150, 250, 350, 450];                  // hauteur des 4 sols
const LOOP = [[60, 108], [655, 108], [655, 208], [130, 208], [130, 308], [655, 308], [655, 408], [60, 408]]; // trajet de la géante
const D2 = 695, D3 = 1320, D4 = 1945, END = 2540; // distance parcourue au début des étages 2, 3, 4, puis à la fin
const SPEED = [2.5, 2.65, 2.75, 2.8];            // vitesse par étage (le joueur fait 3)
const SEG = Array.from({ length: 9 }, (_, i) => i); // chaque sol = 9 dalles de 60 px
const X0 = [100, 160, 100];                      // début des dalles de chaque étage
const GONE = [['s1', 340], ['m1', 500], ['s2', D2 + 100], ['s2b', D2 + 360], ['m3', D3 + 350], ...[0, 1, 2].flatMap(i => [['p2' + i, D2 + 200], ['p3' + i, D3 + 400]]), ['c2', D2 + 200], ['c3', D3 + 400]]; // [élément, distance où elle l'arrache]
const fx = s => s.p.x + 13;
const foot = s => s.p.y + 32;
const at = (s, i) => s.p.g && Math.abs(foot(s) - F[i]) <= 2; // posé sur l'étage i
const rise = (s, id, y) => Object.assign(s.E[id], { on: true, tx: s.E[id].x, ty: y, tk: .3 });

LEVELS[34] = {
    name: 'Niveau 34',
    start: { x: 180, y: F[0] - 32 },
    bounds: [94, 676],
    bg: 'bg',
    build: () => ({
        ents: [
            { id: 'room', k: 'deco', x: 100, y: 70, w: 600, h: 380, c: 'room' },
            { id: 'pit', k: 'deco', x: 100, y: 450, w: 105, h: 120, c: 'room' },
            ...[0, 1, 2].flatMap(f => SEG.map(i => ({ id: 'g' + f + i, k: 'solid', x: X0[f] + 60 * i, y: F[f], w: 60, h: 16, c: 'dark', mv: 1 }))),
            { id: 'f4', k: 'solid', x: 205, y: F[3], w: 495, h: 150, c: 'dark', mv: 1 },
            { id: 'trap', k: 'solid', x: 100, y: F[3], w: 105, h: 120, c: 'dark', mv: 1 },
            { id: 'low', k: 'solid', x: 100, y: 570, w: 105, h: 30, c: 'dark' },
            // Marches (sortent du sol) et plafonds bas
            { id: 'm1', k: 'solid', x: 480, y: F[0], w: 20, h: 25, c: 'dark', mv: 1, on: false },
            { id: 'm3', k: 'solid', x: 440, y: F[2], w: 20, h: 25, c: 'dark', mv: 1, on: false },
            { id: 'c2', k: 'solid', x: 385, y: F[1] - 84, w: 75, h: 20, c: 'dark' },
            { id: 'c3', k: 'solid', x: 520, y: F[2] - 84, w: 75, h: 20, c: 'dark' },
            ...[0, 1, 2].flatMap(i => [
                { id: 'p2' + i, k: 'spike', x: 385 + 25 * i, y: F[1] - 64, w: 25, h: 10, r: 2, d: true },
                { id: 'p3' + i, k: 'spike', x: 520 + 25 * i, y: F[2] - 64, w: 25, h: 10, r: 2, d: true }
            ]),
            // Piques
            { id: 's1', k: 'spike', x: 330, y: F[0] - 10, w: 25, h: 10, d: true },
            { id: 's2', k: 'spike', x: 540, y: F[1] - 10, w: 25, h: 10, d: true },
            { id: 's2b', k: 'spike', x: 280, y: F[1], w: 25, h: 10, d: true, on: false },
            { id: 's4', k: 'spike', x: 530, y: F[3] - 10, w: 25, h: 10, d: true },
            ...SEG.map(i => ({ id: 'u' + i, k: 'spike', x: 220 + 25 * i, y: F[3], w: 25, h: 10, d: true, on: false })), // sous la dalle qui tombe
            { id: 'saw4', k: 'saw', x: 370, y: F[3], r: 20, fy: F[3], hidden: true },
            { id: 'big', k: 'saw', side: 'left', fy: 100, path: LOOP, d: 0, v: 0, r: 40, hr: 32, hidden: true }
        ],
        portal: { x: 130, y: F[3] - 30, w: 30, h: 30 },
        clip: 570,
        rules: [
            // La géante sort du mur, accélère à chaque étage et s'arrête à la fin du trajet
            {
                if: s => fx(s) >= 225,
                do: s => { s.E.big.hidden = false; s.f.run = 1; }
            },
            {
                once: false,
                if: s => s.f.run,
                do: s => {
                    const b = s.E.big;
                    b.v = b.d >= END ? 0 : b.d >= D4 ? SPEED[3] : b.d >= D3 ? SPEED[2] : b.d >= D2 ? SPEED[1] : SPEED[0];
                    // Les dalles tombent derrière elle, avec ce qui est posé dessus
                    for (const i of SEG) {
                        if (b.d >= X0[0] + 60 * i) s.E['g0' + i].on = false;
                        if (b.d >= D2 + 655 - X0[1] - 60 * i) s.E['g1' + i].on = false;
                        if (b.d >= D3 + X0[2] + 60 * i - 70) s.E['g2' + i].on = false;
                    }
                    for (const [id, d] of GONE) if (b.d >= d) s.E[id].on = false;
                }
            },
            // Étage 1
            {
                if: s => at(s, 0) && fx(s) >= 408,
                do: s => { rise(s, 'm1', F[0] - 25); }
            },
            // Étage 2
            {
                if: s => foot(s) > F[0] + 20 && foot(s) <= F[1] && fx(s) <= 392,
                do: s => { rise(s, 's2b', F[1] - 10); }
            },
            // Étage 3 : la dalle tombe, piques à l'étage 4 pour qui la suit
            {
                if: s => at(s, 2) && fx(s) >= 240,
                do: s => {
                    s.E.g23.on = false;
                    for (const i of SEG) rise(s, 'u' + i, F[3] - 10);
                }
            },
            {
                if: s => at(s, 2) && fx(s) >= 352,
                do: s => {
                    rise(s, 'm3', F[2] - 25);
                    for (const i of SEG) rise(s, 'u' + i, F[3]);
                }
            },
            // Étage 4
            {
                if: s => at(s, 3) && fx(s) <= 442,
                do: s => { s.E.saw4.hidden = false; }
            },
            {
                if: s => foot(s) > F[2] + 20 && fx(s) <= 262,
                do: s => {
                    s.E.trap.on = false;
                    Object.assign(s.portal, { tx: 130, ty: 540, tk: .12 });
                }
            }
        ]
    })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 15 (n° 35 dans la liste complète)
// ══════════════════════════════════════════════════════════════════════
{
// N35 (15e du monde 2) : « Le miroir ». Une scie copie nos mouvements et nos sauts. Impossible de la croiser : il faut la faire tomber dans le trou.
// Elle tombe si elle est AU SOL au-dessus du trou. Or, au départ, elle passe dessus pile quand la pique nous oblige à sauter (donc elle saute aussi).
// Partie 1 : scie en miroir (sens opposé)  -> pousser contre le mur de gauche : nous sommes bloqués, pas elle. Le décalage change tout.
// Partie 2 : le portail file à gauche, une autre scie va dans NOTRE sens et finirait dessus -> même astuce, contre le mur de droite.
const FY = 400;
const PIT1 = [479, 526], PIT2 = [232, 279];      // trous
const fx = s => s.p.x + 13;
const foot = s => s.p.y + 32;
const dir = s => s.p.mv ? s.p.f : 0;             // sens demandé au clavier, même bloqué par un mur
// Scie copieuse : sens k (-1 = miroir), limites [a, b], trou [g0, g1]
const copy = (s, e, k, a, b, [g0, g1]) => {
    if (e.in) {                                  // en train de tomber : recentrée dans le trou, jusqu'à sortir de l'écran
        e.x += ((g0 + g1) / 2 - e.x) * .3;
        if (e.y > 640) e.hidden = true;
        return;
    }
    e.x = Math.max(a, Math.min(b, e.x + 3 * k * dir(s)));
    e.vx = k * dir(s) || 1e-6;                   // sens de rotation
    e.x -= e.vx;                                 // annule le déplacement du moteur (déjà fait ici)
    const h = Math.max(0, FY - foot(s));         // même hauteur de saut que nous
    e.y = FY - h;
    if (h === 0 && e.x > g0 + 6 && e.x < g1 - 6) Object.assign(e, { in: 1, vx: 0, gy: .5 }); // plus de sol : elle tombe comme nous
};

LEVELS[35] = {
    name: 'Niveau 35',
    start: { x: 120, y: FY - 32 },
    bounds: [94, 676],
    bg: 'bg',
    build: () => ({
        ents: [
            { id: 'room', k: 'deco', x: 100, y: 270, w: 600, h: 130, c: 'room' },
            { id: 'hole1', k: 'deco', x: PIT1[0], y: FY, w: PIT1[1] - PIT1[0], h: 200, c: 'room' },
            { id: 'hole2', k: 'deco', x: PIT2[0], y: FY, w: PIT2[1] - PIT2[0], h: 200, c: 'room' },
            { id: 'f1', k: 'solid', x: 100, y: FY, w: PIT2[0] - 100, h: 200, c: 'dark', mv: 1 },
            { id: 'plug', k: 'solid', x: PIT2[0], y: FY, w: PIT2[1] - PIT2[0], h: 200, c: 'dark', mv: 1 }, // bouche le 2e trou pendant la partie 1
            { id: 'f2', k: 'solid', x: PIT2[1], y: FY, w: PIT1[0] - PIT2[1], h: 200, c: 'dark', mv: 1 },
            { id: 'f3', k: 'solid', x: PIT1[1], y: FY, w: 700 - PIT1[1], h: 200, c: 'dark', mv: 1 },
            { id: 'sp', k: 'spike', x: 240, y: FY - 10, w: 25, h: 10, d: true },
            { id: 'm1', k: 'saw', x: 625, y: FY, r: 20, fy: FY, full: true },
            { id: 'm2', k: 'saw', x: 330, y: FY, r: 20, fy: FY, full: true, hidden: true }
        ],
        portal: { x: 655, y: FY - 30, w: 30, h: 30 },
        rules: [
            {
                once: false,
                if: () => true,
                do: s => { copy(s, s.E.m1, -1, 120, 684, PIT1); }
            },
            // Partie 2 : le portail plonge et ressort à gauche, la pique rentre, le 2e trou s'ouvre, la 2e scie sort
            {
                if: s => fx(s) >= 600,
                do: s => {
                    s.f.t = s.t;
                    Object.assign(s.portal, { tx: 655, ty: FY + 4, tk: .3 });
                    Object.assign(s.E.sp, { tx: 240, ty: FY, tk: .3 });
                }
            },
            {
                if: s => s.f.t && s.t - s.f.t >= 14,
                do: s => {
                    Object.assign(s.portal, { x: 112, tx: 112, ty: FY - 30 });
                    s.E.sp.on = false;
                    s.E.plug.on = false;
                    s.E.m2.hidden = false;
                    s.E.m2.x = fx(s) - 255;      // toujours le même écart avec nous
                    s.f.two = 1;
                }
            },
            {
                once: false,
                if: s => s.f.two,
                do: s => { copy(s, s.E.m2, 1, 127, 640, PIT2); }
            }
        ]
    })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 16 (n° 36 dans la liste complète)
// ══════════════════════════════════════════════════════════════════════
{
// N36 (16e du monde 2) : « Aller-retour ». Le même couloir trois fois, et rien n'est jamais où on l'a laissé.
// 1) Aller  : pique, trou, scie au plafond (ne pas sauter), scie au sol.
// 2) Retour : une scie nous chasse ; celle du plafond tombe au sol ; un 2e trou s'ouvre à côté du premier ; la pique a changé de place.
// 3) Aller  : le sol semble troué partout mais il est SOLIDE, et le plafond est couvert de piques -> marcher sur le vide sans sauter, sauf à la fin.
const FY = 400, CY = 280;                        // sol, plafond
const A = [320, 370], B = [255, 305];            // trou de l'aller, trou du retour
const FAKE = [[190, 55], [300, 70], [430, 60]];  // 3) faux trous (décor)
const TOPS = Array.from({ length: 16 }, (_, i) => i);
const fx = s => s.p.x + 13;
const rise = (s, id, y) => Object.assign(s.E[id], { on: true, tx: s.E[id].x, ty: y, tk: .3 });
const portalTo = (s, x) => Object.assign(s.portal, { x, y: FY + 4, tx: x, ty: FY - 30, tk: .25 });

LEVELS[36] = {
    name: 'Niveau 36',
    start: { x: 120, y: FY - 32 },
    bounds: [94, 676],
    bg: 'bg',
    build: () => ({
        ents: [
            { id: 'room', k: 'deco', x: 100, y: CY, w: 600, h: FY - CY, c: 'room' },
            { id: 'hA', k: 'deco', x: A[0], y: FY, w: A[1] - A[0], h: 200, c: 'room' },
            { id: 'hB', k: 'deco', x: B[0], y: FY, w: B[1] - B[0], h: 200, c: 'room' },
            { id: 'f1', k: 'solid', x: 100, y: FY, w: B[0] - 100, h: 200, c: 'dark', mv: 1 },
            { id: 'gB', k: 'solid', x: B[0], y: FY, w: B[1] - B[0], h: 200, c: 'dark', mv: 1 },
            { id: 'f2', k: 'solid', x: B[1], y: FY, w: A[0] - B[1], h: 200, c: 'dark', mv: 1 },
            { id: 'gA', k: 'solid', x: A[0], y: FY, w: A[1] - A[0], h: 200, c: 'dark', mv: 1 },
            { id: 'f3', k: 'solid', x: A[1], y: FY, w: 700 - A[1], h: 200, c: 'dark', mv: 1 },
            { id: 'wr', k: 'solid', x: 700, y: CY, w: 100, h: 600 - CY, c: 'dark' }, // cache la scie qui attend hors de la salle
            ...FAKE.map(([x, w], i) => ({ id: 'fk' + i, k: 'deco', x, y: FY, w, h: 200, c: 'room', on: false })),
            { id: 'sp', k: 'spike', x: 205, y: FY, w: 25, h: 10, d: true, on: false },
            ...TOPS.map(i => ({ id: 't' + i, k: 'spike', x: 150 + 25 * i, y: CY - 10, w: 25, h: 10, r: 2, d: true, on: false })),
            { id: 'roof', k: 'solid', x: 150, y: CY - 78, w: 400, h: 68, c: 'dark', on: false },
            { id: 'ceil', k: 'saw', side: 'ceil', fy: CY, x: 470, y: 338, r: 20, arm: true, hidden: true },
            { id: 'flo', k: 'saw', x: 570, y: FY, r: 20, fy: FY, hidden: true },
            { id: 'hunt', k: 'saw', x: 730, y: FY, r: 26, fy: FY, vx: 0, full: true, hidden: true },
            { id: 'last', k: 'saw', x: 612, y: FY, r: 20, fy: FY, hidden: true }
        ],
        portal: { x: 655, y: FY - 30, w: 30, h: 30 },
        f: { ph: 1 },
        rules: [
            // 1) Aller
            {
                if: s => fx(s) >= 150,
                do: s => { rise(s, 'sp', FY - 10); }
            },
            {
                if: s => fx(s) >= 285,
                do: s => { s.E.gA.on = false; }
            },
            {
                if: s => fx(s) >= 385,
                do: s => { s.E.ceil.hidden = false; }
            },
            {
                if: s => fx(s) >= 503,
                do: s => { s.E.flo.hidden = false; }
            },
            // 2) Retour : la scie au sol rentre, celle du plafond tombe
            {
                if: s => s.f.ph === 2,
                do: s => {
                    s.E.flo.back = true;
                    Object.assign(s.E.hunt, { hidden: false, vx: -2.2 });
                }
            },
            {
                if: s => s.f.ph === 2 && fx(s) <= 560,
                do: s => { Object.assign(s.E.ceil, { arm: false, gy: .8, mask: ['f3'] }); }
            },
            {
                once: false,
                if: s => s.E.ceil.y >= FY,
                do: s => { Object.assign(s.E.ceil, { y: FY, vy: 0, gy: 0 }); }
            },
            // ... 2e trou, et la pique attend plus loin
            {
                if: s => s.f.ph === 2 && fx(s) <= 412,
                do: s => {
                    s.E.gB.on = false;
                    Object.assign(s.E.sp, { x: 170, y: FY, tx: 170, ty: FY });
                }
            },
            {
                if: s => s.f.ph === 2 && fx(s) <= 262,
                do: s => { rise(s, 'sp', FY - 10); }
            },
            // 3) Dernier aller : tout s'efface, le plafond descend, le sol se troue... pour de faux
            {
                if: s => s.f.ph === 3,
                do: s => {
                    for (const id of ['ceil', 'hunt', 'flo']) s.E[id].hidden = true;
                    s.E.sp.on = false;
                    s.E.gA.on = s.E.gB.on = s.E.roof.on = true;
                    Object.assign(s.E.roof, { tx: 150, ty: CY, tk: .06 });
                    for (const i of TOPS) Object.assign(s.E['t' + i], { on: true, tx: 150 + 25 * i, ty: CY + 68, tk: .06 });
                }
            },
            {
                once: false,
                if: s => s.f.ph === 3,
                do: s => { FAKE.forEach(([x], i) => { if (fx(s) >= x - 45) s.E['fk' + i].on = true; }); }
            },
            {
                if: s => s.f.ph === 3 && fx(s) >= 545,
                do: s => { s.E.last.hidden = false; }
            }
        ],
        onPortal: s => {
            if (s.f.ph === 3) return false;
            s.f.ph++;
            portalTo(s, s.f.ph === 2 ? 112 : 655);
            return true;
        }
    })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 17 (n° 37 dans la liste complète)
// ══════════════════════════════════════════════════════════════════════
{
// N37 (17e du monde 2) : « La bascule ». Le couloir est une balançoire : les scies roulent toujours vers le bas, et le bas change.
// 1) Descente vers la droite : une scie dévale derrière nous, piques sur la route.
// 2) Le portail glisse à gauche et la pente s'inverse : les scies reviennent, plus vite que nous.
// 3) Le portail se met au milieu et la balançoire oscille : l'atteindre entre deux passages.
const X1 = 100, X2 = 700, MID = 320, AMP = 90;   // couloir : hauteur moyenne et inclinaison max
const fx = s => s.p.x + 13;
const gy = (e, x) => e.y1 + (e.y2 - e.y1) * (x - X1) / (X2 - X1); // hauteur du sol sous x
const SP = [330, 500, 420, 230];                 // piques : 0 et 1 à l'aller, 2 et 3 au retour
// Pose tout ce qui dépend de la pente (piques, scies, portail), et le joueur s'il est posé dessus
const lay = (E, portal, up) => {
    const e = E.slope, a = Math.atan2(e.y2 - e.y1, X2 - X1);
    SP.forEach((x, i) => Object.assign(E['s' + i], { x: x - 12, y: gy(e, x) - 9.4 + 12 * (1 - up[i]), a, on: up[i] > 0 }));
    for (const id of ['r0', 'r1']) E[id].y = gy(e, E[id].x);
    Object.assign(portal, { a, y: gy(e, portal.x + 15) - 30 });
};
const roll = (s, id, x, vx) => Object.assign(s.E[id], { hidden: false, x, vx });

LEVELS[37] = {
    name: 'Niveau 37',
    start: { x: 180, y: MID - AMP + (2 * AMP) * (193 - X1) / (X2 - X1) - 32 },
    bounds: [94, 676],
    bg: 'bg',
    build: () => {
        const ents = [
            { id: 'slope', k: 'slope', x1: X1, y1: MID - AMP, x2: X2, y2: MID + AMP, h: 130, c: 'room' },
            ...SP.map((x, i) => ({ id: 's' + i, k: 'spike', x, y: 0, w: 24, h: 10, d: true, on: i === 0 })),
            ...[0, 1].map(i => ({ id: 'r' + i, k: 'saw', free: true, mask: ['slope'], x: 70, y: 0, r: 20, vx: 0, hidden: true }))
        ];
        const portal = { x: 650, y: 0, w: 30, h: 30 }, up = [1, 0, 0, 0];
        lay(Object.fromEntries(ents.map(e => [e.id, e])), portal, up);
        return {
            ents, portal,
            f: { ph: 1, k: 1, up },
            rules: [
                // Balançoire : k = 1 penché à droite, -1 penché à gauche
                {
                    once: false,
                    if: () => true,
                    do: s => {
                        const f = s.f, e = s.E.slope, p = s.p, on = p.g && p.sl;
                        if (f.ph === 2) f.k = Math.max(-1, f.k - .022);
                        if (f.ph === 3) f.k = -Math.cos((s.t - f.t3) / 38);
                        e.y1 = MID - AMP * f.k; e.y2 = MID + AMP * f.k;
                        if (on) p.y = gy(e, fx(s)) - 32;  // le sol nous porte
                        f.up = f.up.map((u, i) => Math.max(0, Math.min(1, u + (f['u' + i] ?? (i ? -1 : 1)) * .2)));
                        // Les scies accélèrent vers le bas et disparaissent dans les murs
                        for (const id of ['r0', 'r1']) {
                            const r = s.E[id];
                            if (r.hidden) continue;
                            r.vx = Math.max(-3.7, Math.min(3.7, r.vx + f.k * .07));
                            if (r.x < 70 || r.x > 730) r.hidden = true;
                        }
                        const o = s.portal;
                        if (f.go !== undefined) { const d = f.go - o.x; o.x += Math.sign(d) * Math.min(14, Math.abs(d)); if (!d) f.go = undefined; }
                        lay(s.E, o, f.up);
                    }
                },
                // 1) Descente
                {
                    if: s => fx(s) >= 225,
                    do: s => { roll(s, 'r0', 78, 2.4); }
                },
                {
                    if: s => fx(s) >= 425,
                    do: s => { s.f.u1 = 1; }
                },
                // 2) Le portail glisse à gauche (il nous traverse : sans effet), tout bascule
                {
                    if: s => fx(s) >= 590,
                    do: s => {
                        Object.assign(s.f, { ph: 2, go: 115, u0: -1, u1: -1, t2: s.t });
                    }
                },
                {
                    if: s => s.f.ph === 2 && s.f.k <= .1,
                    do: s => {
                        roll(s, 'r1', 722, -1.5);
                        s.f.u2 = 1;
                    }
                },
                {
                    if: s => s.f.ph === 2 && fx(s) <= 330,
                    do: s => { s.f.u3 = 1; }
                },
                // 3) Le portail revient au milieu, la balançoire oscille et les scies avec elle
                {
                    if: s => s.f.ph === 2 && s.f.k <= -1 && fx(s) <= 185,
                    do: s => {
                        Object.assign(s.f, { ph: 3, t3: s.t, go: 385, u2: -1, u3: -1 });
                    }
                },
                {
                    if: s => s.f.ph === 3 && s.f.k >= -.2,
                    do: s => { roll(s, 'r0', 722, -2.5); }
                },
                {
                    if: s => s.f.ph === 3 && fx(s) >= 235,
                    do: s => { s.f.u0 = 1; }
                }
            ],
            onPortal: s => s.f.ph === 2 && fx(s) > 200 || s.f.go !== undefined
        };
    }
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 18 (n° 38 dans la liste complète)
// ══════════════════════════════════════════════════════════════════════
{
// N38 (18e du monde 2) : « Le code ». Les carrés au mur donnent l'ordre des boutons (1, 2, 3...). Un bouton dans le mauvais ordre tue.
// 1) Le bouton 1 est à droite : il faut sauter par-dessus le 3. Dès qu'il est pressé, les carrés disparaissent -> mémoire.
// 2) Aller au 2 (à gauche) : une scie patrouille, une pique sort.
// 3) Revenir au 3 : un trou s'est ouvert, une scie monte et descend juste au-dessus du bouton.
// 4) Le mur s'ouvre, un bouton à 4 carrés sort devant le portail : c'est la suite du code, il faut le presser. Sans lui, le portail tue.
const FY = 400, CY = 270;
const BTN = { b2: [160, 2], b3: [330, 3], b1: [480, 1], b4: [605, 4] }; // x, nombre de carrés
const ORDER = ['b1', 'b2', 'b3', 'b4'];
const fx = s => s.p.x + 13;
const rise = (s, id, y) => Object.assign(s.E[id], { on: true, tx: s.E[id].x, ty: y, tk: .3 });
const push = e => Object.assign(e, { h: 8, y: FY - 8 });
const marks = (s, id, on) => { for (let i = 0; i < BTN[id][1]; i++) s.E[id + 'm' + i].on = on; };

LEVELS[38] = {
    name: 'Niveau 38',
    start: { x: 235, y: FY - 32 },
    bounds: [94, 676],
    bg: 'bg',
    build: () => ({
        ents: [
            { id: 'room', k: 'deco', x: 100, y: CY, w: 600, h: FY - CY, c: 'room' },
            { id: 'hole', k: 'deco', x: 245, y: FY, w: 50, h: 200, c: 'room' },
            { id: 'f1', k: 'solid', x: 100, y: FY, w: 145, h: 200, c: 'dark', mv: 1 },
            { id: 'trap', k: 'solid', x: 245, y: FY, w: 50, h: 200, c: 'dark', mv: 1 },
            { id: 'f2', k: 'solid', x: 295, y: FY, w: 405, h: 200, c: 'dark', mv: 1 },
            { id: 'gate', k: 'solid', x: 545, y: CY, w: 18, h: FY - CY, c: 'dark' },
            { id: 'sp', k: 'spike', x: 215, y: FY, w: 25, h: 10, d: true, on: false },
            { id: 'walk', k: 'saw', x: 420, y: FY, r: 20, fy: FY, vx: 0, hidden: true },
            { id: 'yo', k: 'saw', side: 'ceil', fy: CY, x: 338, y: 366, r: 20, arm: true, hidden: true },
            ...Object.entries(BTN).flatMap(([id, [x, n]]) => [
                { id, k: 'btn', x, y: FY - 16, w: 16, h: 16, c: '#d22', cp: '#7a1111', on: id !== 'b4' },
                ...Array.from({ length: n }, (_, i) => ({ id: id + 'm' + i, k: 'deco', x: x + 8 - n * 7 + 2 + 14 * i, y: CY + 16, w: 10, h: 10, c: 'dark', on: id !== 'b4' }))
            ])
        ],
        portal: { x: 655, y: FY - 30, w: 30, h: 30 },
        f: { n: 0 },
        rules: [
            // Presser un bouton : le bon passe à l'étape suivante, un mauvais tue
            {
                once: false,
                if: s => s.p.g,
                do: s => {
                    for (const id of ORDER) {
                        const e = s.E[id];
                        if (e.on === false || e.h < 16 || !s.hit(e)) continue;
                        push(e);
                        if (id === ORDER[s.f.n]) s.f.n++; else s.die();
                    }
                }
            },
            // Bouton 1 pressé
            {
                if: s => s.f.n === 1,
                do: s => {
                    for (const id of ['b1', 'b2', 'b3']) marks(s, id, false);
                    Object.assign(s.E.walk, { hidden: false, vx: -1.6 });
                }
            },
            {
                once: false,
                if: s => s.f.n >= 1,
                do: s => { const e = s.E.walk; if (e.x <= 385) e.vx = 1.6; if (e.x >= 445) e.vx = -1.6; }
            },
            {
                if: s => s.f.n === 1 && fx(s) <= 298,
                do: s => { rise(s, 'sp', FY - 10); }
            },
            // Bouton 2 pressé
            {
                if: s => s.f.n === 2,
                do: s => {
                    s.E.trap.on = false;
                    rise(s, 'sp', FY);
                    s.f.t = s.t;
                }
            },
            {
                once: false,
                if: s => s.f.n === 2,
                do: s => {
                    const t = (s.t - s.f.t) % 120;
                    if (t === 0) s.E.yo.hidden = false;
                    if (t === 60) s.E.yo.back = true;
                }
            },
            // Bouton 3 pressé : le mur s'ouvre, le 4e bouton sort
            {
                if: s => s.f.n === 3,
                do: s => {
                    s.E.yo.back = true;
                    Object.assign(s.E.gate, { tx: 545, ty: FY + 2, tk: .1 });
                    s.E.b4.on = true;
                    marks(s, 'b4', true);
                }
            }
        ],
        onPortal: s => { if (s.f.n < 4) { s.die(); return true; } }
    })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 19 (n° 39 dans la liste complète)
// ══════════════════════════════════════════════════════════════════════
{
// N39 (19e du monde 2) : « Le pivot ». Toucher un mur fait pivoter la salle : ce mur devient le sol.
// La salle est un anneau de 4 couloirs. sd: k = élément écrit comme si le côté k était en bas (0 = départ, 1 = après un pivot...).
// Côté 0 : pique, scie.  Côté 1 : une scie roule vers nous, pique.  Côté 2 : dalle qui tombe, puis une scie plonge juste derrière (sauter, s'arrêter, attendre).
// Côté 3 : tout près du portail, la salle pivote toute seule en arrière et le portail file au côté 1 -> refaire le chemin à l'envers.
const FY = 500, CY = 420;                        // sol et plafond du couloir du bas
const fx = s => s.p.x + 13;
const rise = (s, id, y) => Object.assign(s.E[id], { on: true, tx: s.E[id].x, ty: y, tk: .3 });
const go = (s, q) => { s.f.side += q; s.turn(q); };

LEVELS[39] = {
    name: 'Niveau 39',
    start: { x: 250, y: FY - 32 },
    bounds: [196, 578],
    bg: 'bg',
    build: () => ({
        ents: [
            { id: 'room', k: 'deco', x: 200, y: 100, w: 400, h: 400, c: 'room' },
            { id: 'hole', sd: 2, k: 'deco', x: 330, y: FY, w: 50, h: 100, c: 'room', on: false },
            { id: 'core', k: 'solid', x: 280, y: 180, w: 240, h: 240, c: 'dark' },
            // Murs extérieurs (celui du côté 2 est en 3 morceaux)
            { id: 'o0', k: 'solid', x: 100, y: FY, w: 600, h: 100, c: 'dark', mv: 1 },
            { id: 'o1', sd: 1, k: 'solid', x: 200, y: FY, w: 400, h: 100, c: 'dark', mv: 1 },
            { id: 'o3', sd: 3, k: 'solid', x: 200, y: FY, w: 400, h: 100, c: 'dark', mv: 1 },
            { id: 'o2a', sd: 2, k: 'solid', x: 100, y: FY, w: 230, h: 100, c: 'dark', mv: 1 },
            { id: 'o2b', sd: 2, k: 'solid', x: 330, y: FY, w: 50, h: 100, c: 'dark', mv: 1 },
            { id: 'o2c', sd: 2, k: 'solid', x: 380, y: FY, w: 320, h: 100, c: 'dark', mv: 1 },
            { id: 'stop', k: 'solid', x: 200, y: CY, w: 36, h: 80, c: 'dark', mv: 1 },              // empêche de partir à l'envers
            { id: 'p0', k: 'spike', x: 335, y: FY - 10, w: 25, h: 10, d: true },
            { id: 'p1', sd: 1, k: 'spike', x: 450, y: FY - 10, w: 25, h: 10, d: true },
            { id: 'p3', sd: 3, k: 'spike', x: 310, y: FY - 10, w: 25, h: 10, d: true },
            { id: 'w0', k: 'saw', x: 470, y: FY, r: 20, fy: FY, hidden: true },
            { id: 'w1', sd: 1, k: 'saw', x: 625, y: FY, r: 20, fy: FY, vx: 0, hidden: true },
            { id: 'w2', sd: 2, k: 'saw', side: 'ceil', fy: CY, x: 439, y: 444, r: 20, arm: true, hidden: true },
            { id: 'w3', sd: 1, k: 'saw', x: 175, y: FY, r: 20, fy: FY, vx: 0, hidden: true }
        ],
        portal: { sd: 3, door: true, x: 470, y: FY - 30, w: 30, h: 30 },
        clip: 600,
        f: { side: 0 },
        rules: [
            // Toucher un mur, les pieds au sol : il devient le sol
            {
                once: false,
                if: s => s.p.g && s.p.x >= 575 && s.f.side < 3,
                do: s => { go(s, 1); }
            },
            {
                once: false,
                if: s => s.p.g && s.p.x <= 199 && s.f.side > 1,
                do: s => { go(s, -1); }
            },
            // Côté 0
            {
                if: s => s.f.side === 0 && fx(s) >= 403,
                do: s => { s.E.w0.hidden = false; }
            },
            // Côté 1 : la scie roule vers nous
            {
                if: s => s.f.side === 1 && fx(s) >= 240,
                do: s => { Object.assign(s.E.w1, { hidden: false, vx: -2.4 }); }
            },
            {
                once: false,
                if: s => s.f.side === 1 && !s.E.w1.hidden && s.E.w1.x < 180,
                do: s => { s.E.w1.hidden = true; s.E.w1.vx = 0; }
            },
            {
                once: false,
                if: s => s.f.side !== 1,
                do: s => { for (const id of ['w1', 'w3']) { s.E[id].vx = 0; s.E[id].hidden = true; } }
            },
            // Côté 2
            {
                if: s => s.f.side === 2 && fx(s) >= 292,
                do: s => { s.E.o2b.on = false; s.E.hole.on = true; }
            },
            {
                if: s => s.f.side === 2 && !s.p.g && fx(s) >= 345,
                do: s => { s.E.w2.hidden = false; s.f.tw = s.t; }
            },
            // ... la scie descend jusqu'au sol, puis remonte à sa place (on passe dessous)
            {
                once: false,
                if: s => s.f.tw && s.f.side === 2 && !s.spin && s.t - s.f.tw < 80,
                do: s => { const e = s.E.w2; e.y = s.t - s.f.tw < 48 ? Math.min(FY - 20, e.y + 8) : Math.max(444, e.y - 3); }
            },
            // Côté 3 : retour en arrière
            {
                if: s => s.f.side === 3 && fx(s) >= 408,
                do: s => {
                    s.f.back = 1;
                    go(s, -1);
                    // Le portail passe au côté 1 (écrit comme si ce côté était en bas, puis pivoté)
                    Object.assign(s.portal, { x: 200, y: 200, q: 1 });
                }
            },
            // Côté 1, au retour : scie en face, puis le portail
            {
                if: s => s.f.back && s.f.side === 1 && !s.spin,
                do: s => { Object.assign(s.E.w3, { hidden: false, vx: 2.4 }); }
            }
        ]
    })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 20 (n° 40 dans la liste complète)
// ══════════════════════════════════════════════════════════════════════
{
// N40 (20e du monde 2) : « La grande évasion » - Finale. 6 salles d'affilée, sans point de reprise.
// Chaque salle est un petit niveau (start, ents, portal, rules, f). Son portail mène à la suivante : s.enter(salle, numéro).
// 1 Le S  ·  2 La poursuite  ·  3 Touches inversées  ·  4 Saut chargé  ·  5 La salle retournée  ·  6 Le portail qui fuit
const FY = 400;                                  // sol des salles à un seul étage
const fx = s => s.p.x + 13;
const foot = s => s.p.y + 32;
const at = (s, y) => s.p.g && Math.abs(foot(s) - y) <= 2;
const show = (s, ...ids) => { for (const id of ids) s.E[id].hidden = false; };
const rise = (s, id, y) => Object.assign(s.E[id], { on: true, tx: s.E[id].x, ty: y, tk: .3 });
const range = n => Array.from({ length: n }, (_, i) => i);
// Fabriques
const floor = (id, x1, x2, y = FY, h = 200) => ({ id, k: 'solid', x: x1, y, w: x2 - x1, h, c: 'dark', mv: 1 });
const hole = (id, x1, x2, y = FY, h = 200) => ({ id, k: 'deco', x: x1, y, w: x2 - x1, h, c: 'room' });
const wall = (id, x, y = 100) => ({ id, k: 'solid', x, y, w: 98, h: 600 - y, c: 'dark' }); // cache une scie qui attend hors de la salle
const spike = (id, x, y = FY, up = true) => ({ id, k: 'spike', x, y: up ? y - 10 : y, w: 25, h: 10, d: true, on: up });
const saw = (id, x, y = FY, o = {}) => ({ id, k: 'saw', x, y, r: 20, fy: y, hidden: true, ...o });
const hang = (id, x, y, fy) => ({ id, k: 'saw', side: 'ceil', fy, x, y, r: 20, arm: true, hidden: true }); // pendue au plafond

const ROOMS = [
    // ───────── 1. Le S, à l'envers : on part de la droite ─────────
    () => {
        const A = 220, B = 360;
        return {
            start: { x: 650, y: A - 32 },
            ents: [
                { id: 'room', k: 'deco', x: 100, y: 110, w: 600, h: B - 110, c: 'room' },
                floor('a1', 180, 340, A, 20), floor('a2', 340, 400, A, 20), floor('a3', 400, 700, A, 20),
                floor('lip', 180, 200, A - 25, 56), // aussi haut que la scie wl
                floor('b', 100, 700, B, 240),
                spike('s0', 560, A),
                hang('h0', 480, 158, 110),
                saw('f0', 270, A),
                { id: 'wl', k: 'saw', side: 'right', fy: 180, x: 180, y: A + 3, r: 28, hidden: true },
                { id: 'wm', k: 'saw', side: 'left', fy: 100, x: 100, y: A + 75, r: 28, hidden: true },
                ...range(10).map(i => spike('u' + i, 250 + 25 * i, B, false)),
                saw('f1', 260, B), { ...hang('h1', 260, 302, 240), vx: 0 }, spike('s1', 480, B, false), saw('f2', 590, B)
            ],
            portal: { x: 655, y: B - 30, w: 30, h: 30 },
            rules: [
                // La scie pendue attend qui saute la pique trop tard : il faut sauter tôt, puis marcher dessous
                { if: s => fx(s) <= 630, do: s => { show(s, 'h0'); } },
                { if: s => at(s, A) && fx(s) <= 425, do: s => { s.E.a2.on = false; for (const i of range(10)) rise(s, 'u' + i, B - 10); } },
                { if: s => at(s, A) && fx(s) <= 352, do: s => { s.E.a2.on = true; show(s, 'f0'); for (const i of range(10)) rise(s, 'u' + i, B); } },
                { if: s => foot(s) <= A && fx(s) <= 215, do: s => { show(s, 'wl'); } },
                { if: s => !s.p.g && fx(s) <= 192, do: s => { show(s, 'wm'); } },
                // Scie au sol. Dès qu'on saute par-dessus, une scie pendue surgit juste au-dessus et fait l'aller-retour :
                // revenir en arrière en plein saut, attendre qu'elle s'éloigne, puis ressauter
                { if: s => at(s, B) && fx(s) >= 190, do: s => { show(s, 'f1'); } },
                { if: s => !s.E.f1.hidden && !s.p.g && fx(s) >= 228, do: s => { show(s, 'h1'); } },
                { once: false, if: s => !s.E.h1.hidden, do: s => { const e = s.E.h1; if (e.x <= 260) e.vx = 2; if (e.x >= 390) e.vx = -2; } },
                { if: s => at(s, B) && fx(s) >= 412, do: s => { rise(s, 's1', B - 10); } },
                { if: s => at(s, B) && fx(s) >= 522, do: s => { show(s, 'f2'); } }
            ]
        };
    },
    // ───────── 2. La poursuite : la géante mange le sol ─────────
    () => ({
        start: { x: 215, y: FY - 32 },
        ents: [
            { id: 'room', k: 'deco', x: 100, y: 304, w: 600, h: 96, c: 'room' },
            hole('void', 100, 700),
            ...range(12).map(i => floor('g' + i, 100 + 50 * i, 150 + 50 * i)),
            spike('s0', 300), { ...floor('m', 460, 480, FY - 25, 25), on: false }, spike('s1', 545, FY, false),
            { id: 'big', k: 'saw', side: 'left', fy: 100, x: 40, y: 352, r: 46, hr: 38, vx: 0, hidden: true }
        ],
        portal: { x: 655, y: FY - 30, w: 30, h: 30 },
        rules: [
            { if: s => s.p.g, do: s => { show(s, 'big'); s.E.big.vx = 2.6; } },
            { once: false, if: () => true, do: s => { for (const i of range(12)) if (s.E.big.x >= 110 + 50 * i) s.E['g' + i].on = false; if (s.E.big.x > 290) s.E.s0.on = false; if (s.E.big.x > 450) s.E.m.on = false; if (s.E.big.x > 500) s.E.s1.on = false; } },
            { if: s => fx(s) >= 352, do: s => { s.E.g5.on = false; } },
            { if: s => fx(s) >= 405, do: s => { rise(s, 'm', FY - 25); } },
            { if: s => fx(s) >= 492, do: s => { rise(s, 's1', FY - 10); } },
            { if: s => fx(s) >= 590, do: s => { s.E.g11.on = false; Object.assign(s.portal, { tx: 612, ty: FY - 30, tk: .2 }); } } // le portail avance d'un pas : ne pas trop sauter
        ]
    }),
    // ───────── 3. Touches inversées ─────────
    () => ({
        start: { x: 120, y: FY - 32 },
        ents: [
            { id: 'room', k: 'deco', x: 100, y: 280, w: 600, h: 120, c: 'room' },
            hole('h1', 215, 260), hole('h2', 480, 530),
            floor('f1', 100, 215), floor('f2', 260, 480), floor('t', 480, 530), floor('f3', 530, 700),
            saw('walk', 420, FY, { hidden: false, vx: -1.8 }), hang('h', 570, 338, 280), saw('end', 625)
        ],
        portal: { x: 660, y: FY - 30, w: 30, h: 30 },
        f: { inv: 1 },
        rules: [
            { once: false, if: () => true, do: s => { const e = s.E.walk; if (e.x <= 330) e.vx = 1.8; if (e.x >= 430) e.vx = -1.8; } },
            { if: s => fx(s) >= 445, do: s => { s.E.t.on = false; show(s, 'h'); } },
            { if: s => fx(s) >= 560, do: s => { show(s, 'end'); } }
        ]
    }),
    // ───────── 4. Saut chargé : appui court = saut énorme, appui long = petit saut ─────────
    () => ({
        start: { x: 120, y: FY - 32 },
        ents: [
            { id: 'room', k: 'deco', x: 100, y: 230, w: 600, h: 170, c: 'room' },
            hole('h1', 235, 285), hole('h2', 570, 620),
            floor('f1', 100, 235), floor('f2', 285, 570), floor('f3', 620, 700),
            floor('block', 450, 480, FY - 55, 55),
            ...range(24).map(i => ({ id: 'c' + i, k: 'spike', x: 100 + 25 * i, y: 230, w: 25, h: 10, r: 2, d: true })),
            saw('f', 350, FY, { hidden: false })
        ],
        portal: { x: 655, y: FY - 30, w: 30, h: 30 },
        f: { chargeJump: 1, jumpMax: -20, jumpMin: -2.5, chargeTime: 60 },
        rules: []
    }),
    // ───────── 5. La salle retournée : tête en bas ─────────
    () => ({
        start: { x: 120, y: FY - 32 },
        ents: [
            { id: 'room', k: 'deco', x: 100, y: 200, w: 600, h: 200, c: 'room' },
            { ...hole('h1', 300, 350), on: false }, { ...hole('h2', 365, 415), on: false },
            floor('f1', 100, 300), floor('t1', 300, 350), floor('f2', 350, 365), floor('t2', 365, 415), floor('f3', 415, 700), wall('wl', 0), wall('wr', 700),
            saw('roll', 720, FY, { full: true }), saw('pop', 510), saw('back', 80, FY, { full: true }), spike('s', 590, FY, false)
        ],
        portal: { x: 655, y: FY - 30, w: 30, h: 30 },
        f: { rot: 180, rotSpeed: .12 },
        rules: [
            { if: s => fx(s) >= 150, do: s => { show(s, 'roll'); s.E.roll.vx = -3; } },
            { if: s => fx(s) >= 262, do: s => { s.E.t1.on = false; s.E.h1.on = true; } },
            { if: s => fx(s) >= 325, do: s => { s.E.t2.on = false; s.E.h2.on = true; } },
            { if: s => at(s, FY) && fx(s) >= 430, do: s => { show(s, 'pop', 'back'); s.E.back.vx = 3.6; } },
            { if: s => fx(s) >= 525, do: s => { rise(s, 's', FY - 10); } }
        ]
    }),
    // ───────── 6. Le portail qui fuit (une seule fois) ─────────
    () => ({
        start: { x: 120, y: FY - 32 },
        ents: [
            { id: 'room', k: 'deco', x: 100, y: 130, w: 600, h: 270, c: 'room' },
            hole('h1', 250, 300), floor('f1', 100, 250), floor('t1', 250, 300), floor('f2', 300, 700), wall('wr', 700),
            spike('s0', 215), saw('a', 390), hang('b', 520, 338, 130), saw('hunt', 730, FY, { r: 26, vx: 0, full: true }), saw('d', 185)
        ],
        portal: { x: 655, y: FY - 30, w: 30, h: 30 },
        rules: [
            { if: s => fx(s) >= 322, do: s => { show(s, 'a'); } },
            { if: s => fx(s) >= 440, do: s => { show(s, 'b'); } },
            // Tout près du but, le portail plonge dans le sol ; une scie nous chasse vers la gauche
            {
                if: s => fx(s) >= 600,
                do: s => {
                    s.f.t = s.t;
                    Object.assign(s.portal, { tx: 655, ty: FY + 4, tk: .35 });
                    s.E.a.back = s.E.b.back = true; s.E.s0.on = false;
                    show(s, 'hunt'); s.E.hunt.vx = -2.4;
                }
            },
            // ... et ressort au départ, pour de bon
            { if: s => s.f.t && s.t - s.f.t >= 12, do: s => { Object.assign(s.portal, { x: 112, y: FY + 4, tx: 112, ty: FY - 30, tk: .3 }); s.f.back = 1; } },
            // Retour : le sol s'ouvre, puis une dernière scie sort devant le portail
            { if: s => s.f.back && fx(s) <= 345, do: s => { s.E.t1.on = false; } },
            { if: s => s.f.back && fx(s) <= 248, do: s => { show(s, 'd'); } }
        ],
        onPortal: s => !s.f.back                 // après sa fuite, il se laisse attraper et finit le niveau
    })
];
// Le portail d'une salle ouvre la suivante ; celui de la dernière finit le niveau
const room = i => { const r = ROOMS[i](); return { ...r, onPortal: r.onPortal || (s => { s.enter(room(i + 1), i + 1); return true; }) }; };

LEVELS[40] = {
    name: 'Niveau 40',
    start: { x: 650, y: 188 },
    bounds: [94, 676],
    bg: 'bg',
    build: () => room(0)
};
}
