// MONDE 3 : les rayons. Tous ses niveaux, les uns après les autres.
// Un niveau = un bloc { ... } : ses constantes restent privées au bloc, donc aucun conflit entre niveaux.
// Ajouter un niveau : copier un bloc à la suite et changer LEVELS[n]. Options des rayons, miroirs et caisses : voir « Monde 3 » dans game.js.
export const LEVELS = {};

// ─── Outils communs aux niveaux de ce monde ───
const fx = s => s.p.x + 13;                      // centre des pieds
const foot = s => s.p.y + 32;                    // bas des pieds
const at = (s, y) => s.p.g && Math.abs(foot(s) - y) <= 2; // posé sur le sol y
const range = n => Array.from({ length: n }, (_, i) => i);
const box = (id, x1, y1, x2, y2, o) => ({ id, k: 'solid', x: x1, y: y1, w: x2 - x1, h: y2 - y1, c: 'dark', mv: 1, ...o });
const deco = (id, x1, y1, x2, y2, on = true) => ({ id, k: 'deco', x: x1, y: y1, w: x2 - x1, h: y2 - y1, c: 'room', on });
// Salle complète : décor, murs, plafond, sol. holes = trous du sol [x1, x2] ; [x1, x2, true] = caché, à ouvrir avec open(s, i)
const hall = (x1, y1, x2, y2, holes = []) => [
    deco('room', x1, y1, x2, y2),
    ...holes.map(([a, b, shut], i) => deco('hole' + i, a, y2, b, y2 + 200, !shut)),
    box('wl', x1 - 100, y1 - 100, x1, y2 + 200), box('wr', x2, y1 - 100, x2 + 100, y2 + 200), box('roof', x1, y1 - 100, x2, y1),
    ...[x1, ...holes.map(h => h[1])].map((x, i) => box('f' + i, x, y2, holes[i]?.[0] ?? x2, y2 + 200)),
    ...holes.flatMap(([a, b, shut], i) => shut ? [box('trap' + i, a, y2, b, y2 + 200)] : [])
];
const open = (s, i) => { s.E['trap' + i].on = false; s.E['hole' + i].on = true; };
const ray = (id, x, y, a, o) => ({ id, k: 'laser', x, y, a, ...o });
const wire = (id, x, y, a, o) => ray(id, x, y, a, { wire: true, ...o });
const mirror = (id, cx, cy, m, o) => ({ id, k: 'mirror', x: cx - 12, y: cy - 12, w: 24, h: 24, m, ...o });
const crate = (id, x, y) => box(id, x, y - 30, x + 30, y, { crate: true }); // posée sur le sol y
const spike = (id, x, y, up = true) => ({ id, k: 'spike', x, y: up ? y - 10 : y, w: 25, h: 10, d: true, on: up });
const saw = (id, x, y, o) => ({ id, k: 'saw', x, y, r: 20, fy: y, hidden: true, ...o });
const btn = (id, x, y, on = true) => ({ id, k: 'btn', x, y: y - 16, w: 16, h: 16, c: '#ff2450', cp: '#7a1130', on });
const lamp = (id, x, y, r, c) => ({ id, k: 'lamp', x, y, r, c });
// Canon posé sur un voyant rond : il vise (x, y) en glissant autour du cercle, toujours la même face contre lui
const orbit = (l, x, y) => { const a = Math.atan2(y - l.y, x - l.x), d = l.r + 12; return { x: l.x + d * Math.cos(a), y: l.y + d * Math.sin(a), a: a * 180 / Math.PI }; };
const rise = (s, id, y) => Object.assign(s.E[id], { on: true, tx: s.E[id].x, ty: y, tk: .3 });
const slide = (s, id, y, tk = .1) => Object.assign(s.E[id], { tx: s.E[id].x, ty: y, tk });
const pressed = (s, id) => { const e = s.E[id]; if (!s.p.g || e.on === false || e.h < 16 || !s.hit(e)) return false; e.h = 8; e.y += 8; return true; }; // vrai une seule fois
const rearm = (s, id) => { const e = s.E[id]; if (e.h < 16) { e.h = 16; e.y -= 8; } };
const flip = (s, ...ids) => { for (const id of ids) s.E[id].m *= -1; for (const e of s.ents) if (e.k === 'laser' && !e.wire) e.heat = 0; }; // les miroirs tournent, les rayons repréchauffent
// Portail fuyant : flee(s, x, y) = il s'enfonce, puis ressort en x sur le sol y. Ajouter FLEE aux règles du niveau.
const flee = (s, x, y) => { s.f.to = [x, y]; s.f.tf = s.t; Object.assign(s.portal, { tx: s.portal.x, ty: s.clip + 4, tk: .35 }); };
const FLEE = {
    once: false, if: s => s.f.to && s.t - s.f.tf >= 12,
    do: s => {
        const [x, y] = s.f.to;
        s.f.to = 0; s.clip = y;
        Object.assign(s.portal, { x, y: y + 4, tx: x, ty: y - 30, tk: .3 });
    }
};

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 1 (n° 41 dans la liste complète)
// ══════════════════════════════════════════════════════════════════════
{
// N41 : « Premier rayon ». Trait fin = il va tirer. Trait épais = mortel.
// 1 et 2 clignotent en alternance. 3 semble éteint et tire à l'approche. 4 ne s'arrête jamais... sauf si on ose s'approcher.
LEVELS[41] = {
    name: 'Niveau 41', start: { x: 120, y: 368 }, bounds: [94, 676], bg: 'bg',
    build: () => ({
        ents: [
            ...hall(100, 290, 700, 400),
            ray('a', 240, 290, 90, { cyc: [60, 60] }),
            ray('b', 340, 290, 90, { cyc: [60, 60, 60] }),
            ray('c', 450, 290, 90, { on: false }),
            ray('d', 560, 290, 90),
            ray('e', 420, 290, 90, { on: false }),
            spike('sp', 605, 400, false)
        ],
        portal: { x: 655, y: 370, w: 30, h: 30 },
        rules: [
            { if: s => fx(s) >= 408, do: s => { s.E.c.on = true; s.f.t = s.t; } },
            { if: s => s.f.t && s.t - s.f.t >= 45, do: s => { s.E.c.on = false; } },
            // Le 4e bluffe : il s'éteint au dernier moment
            { if: s => fx(s) >= 533, do: s => { s.E.d.on = false; } },
            // ... puis un autre nous chasse par derrière, avec une pique devant
            { if: s => fx(s) >= 574, do: s => { rise(s, 'sp', 390); Object.assign(s.E.e, { on: true, vx: 3.2 }); } }
        ]
    })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 2 (n° 42 dans la liste complète)
// ══════════════════════════════════════════════════════════════════════
{
// N42 : « Haut, bas ». Le mur de droite tire en rythme : B = rayon bas (sauter), H = rayon haut (rester au sol), D = les deux (se cacher derrière la marche).
const BEAT = 64, PRE = 28, FIRE = 8;             // durée d'un temps, préchauffe, tir
const SONG = ['B', 'H', 'B', 'B', 'H', 'D'];

LEVELS[42] = {
    name: 'Niveau 42', start: { x: 120, y: 368 }, bounds: [94, 676], bg: 'bg',
    build: () => ({
        ents: [
            ...hall(100, 280, 700, 400, [[430, 475]]),
            box('step', 270, 375, 290, 400),
            ray('low', 700, 388, 180, { on: false, warm: PRE }),
            ray('high', 700, 350, 180, { on: false, warm: PRE }),
            spike('sp', 590, 400, false)
        ],
        portal: { x: 655, y: 370, w: 30, h: 30 },
        rules: [
            { if: s => fx(s) >= 235, do: s => { s.f.t = s.t; } },
            {
                once: false, if: s => s.f.t,
                do: s => {
                    const t = s.t - s.f.t, n = SONG[Math.floor(t / BEAT) % SONG.length], on = t % BEAT < PRE + FIRE;
                    s.E.low.on = on && n !== 'H';
                    s.E.high.on = on && n !== 'B';
                }
            },
            { if: s => fx(s) >= 552, do: s => { rise(s, 'sp', 390); } }
        ]
    })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 3 (n° 43 dans la liste complète)
// ══════════════════════════════════════════════════════════════════════
{
// N43 : « Les fils ». Un fil violet ne tue pas : il déclenche quelque chose.
// Fil 1 : inévitable, il fait sortir une pique devant et un rayon derrière.  Fil 2 : à hauteur de tête, sauter le coupe et le sol tombe.
// Fil 3 : lui, il FAUT le couper, il ouvre la porte... et lâche un rayon à nos trousses.
LEVELS[43] = {
    name: 'Niveau 43', start: { x: 120, y: 368 }, bounds: [94, 676], bg: 'bg',
    build: () => ({
        ents: [
            ...hall(100, 280, 700, 400, [[380, 480, true]]),
            wire('w1', 225, 280, 90),
            ray('back', 170, 280, 90, { on: false }),
            spike('sp', 285, 400, false),
            box('p1', 335, 280, 347, 357), box('p2', 515, 280, 527, 357),
            wire('w2', 347, 350, 0),
            ray('v', 430, 280, 90, { cyc: [55, 60] }),
            wire('w3', 565, 280, 90),
            box('gate', 610, 280, 624, 400),
            ray('hunt', 300, 280, 90, { on: false })
        ],
        portal: { x: 660, y: 370, w: 30, h: 30 },
        rules: [
            { if: s => s.E.w1.cut, do: s => { s.E.w1.on = false; s.E.back.on = true; rise(s, 'sp', 390); } },
            { if: s => s.E.w2.cut, do: s => { open(s, 0); } },
            { if: s => s.E.w3.cut, do: s => { s.E.w3.on = false; slide(s, 'gate', 150, .02); Object.assign(s.E.hunt, { on: true, vx: 4 }); } }
        ]
    })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 4 (n° 44 dans la liste complète)
// ══════════════════════════════════════════════════════════════════════
{
// N44 : « La caisse ». Elle arrête le rayon : la pousser devant soi comme un bouclier. Sauter par-dessus = rayon haut.
// Arrivée contre le bloc, elle bouche l'émetteur et tout s'éteint : monter dessus, passer... et sauter tout de suite, le bloc tire aussi de l'autre côté.
LEVELS[44] = {
    name: 'Niveau 44', start: { x: 120, y: 368 }, bounds: [94, 676], bg: 'bg',
    build: () => ({
        ents: [
            ...hall(100, 270, 700, 400),
            box('block', 480, 372, 505, 400),
            ray('low', 480, 387, 180),
            ray('high', 700, 350, 180),
            ray('v', 345, 270, 90, { cyc: [55, 60] }),
            ray('rear', 505, 387, 0, { on: false, warm: 24 }),
            crate('c', 215, 400)
        ],
        portal: { x: 655, y: 370, w: 30, h: 30 },
        rules: [
            { if: s => s.E.c.x >= 446, do: s => { s.E.high.on = s.E.low.on = false; } },
            { if: s => fx(s) >= 520, do: s => { s.f.t = s.t; } },
            // Tirs répétés vers la droite
            { once: false, if: s => s.f.t, do: s => { s.E.rear.on = (s.t - s.f.t) % 56 < 32; } }
        ]
    })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 5 (n° 45 dans la liste complète)
// ══════════════════════════════════════════════════════════════════════
{
// N45 : « Le miroir ». Un miroir renvoie le rayon vers le sol. Le bouton le fait tourner.
// 1) Le miroir revient tout seul après un moment, et un trou s'ouvre sur la route -> ne pas traîner.
// 2) Le 2e bouton libère le passage... et renvoie le rayon pile sur le bouton -> partir tout de suite.
LEVELS[45] = {
    name: 'Niveau 45', start: { x: 120, y: 368 }, bounds: [94, 676], bg: 'bg',
    build: () => ({
        ents: [
            ...hall(100, 200, 700, 400, [[290, 332, true]]),
            ray('left', 100, 240, 0), ray('right', 700, 300, 180),
            mirror('m1', 400, 240, -1), mirror('m2', 550, 300, 1), mirror('m3', 550, 226, -1), mirror('m4', 478, 226, 1),
            btn('b1', 205, 400), btn('b2', 470, 400),
            spike('sp', 605, 400, false)
        ],
        portal: { x: 655, y: 370, w: 30, h: 30 },
        rules: [
            { once: false, if: s => pressed(s, 'b1'), do: s => { flip(s, 'm1'); s.f.t = s.t; } },
            { once: false, if: s => s.f.t && s.t - s.f.t >= 96, do: s => { flip(s, 'm1'); s.f.t = 0; rearm(s, 'b1'); } },
            { if: s => fx(s) >= 258, do: s => { open(s, 0); } },
            { if: s => pressed(s, 'b2'), do: s => { flip(s, 'm2'); } },
            { if: s => fx(s) >= 568, do: s => { rise(s, 'sp', 390); } }
        ]
    })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 6 (n° 46 dans la liste complète)
// ══════════════════════════════════════════════════════════════════════
{
// N46 : « Le récepteur ». Tant que le rayon du bas touche le récepteur (vert), le grand rayon vertical barre la route.
// 1) En haut, la caisse nous protège : la pousser dans le vide, puis descendre avant que le rayon du haut tire.
// 2) Tomber sur la caisse et passer derrière elle : elle coupe le rayon du bas, donc aussi le barrage. La pousser jusqu'au portail.
LEVELS[46] = {
    name: 'Niveau 46', start: { x: 112, y: 258 }, bounds: [94, 676], bg: 'bg',
    build: () => ({
        ents: [
            ...hall(100, 200, 700, 400),
            box('shelf', 100, 290, 300, 306),
            box('eye', 100, 374, 112, 396, { sensor: true }),
            ray('low', 700, 385, 180), ray('top', 700, 275, 180, { warm: 26 }),
            ray('wall', 560, 200, 90, { on: false }),
            ray('v', 430, 200, 90, { cyc: [55, 65] }),
            crate('c', 215, 290)
        ],
        portal: { x: 655, y: 370, w: 30, h: 30 },
        rules: [
            { if: s => s.E.c.y > 263, do: s => { s.E.top.on = false; s.f.t = s.t; } },
            { if: s => s.f.t && s.t - s.f.t >= 14, do: s => { s.E.top.on = true; } },
            { once: false, if: () => true, do: s => { s.E.wall.on = !!s.E.eye.lit; } }
        ]
    })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 7 (n° 47 dans la liste complète)
// ══════════════════════════════════════════════════════════════════════
{
// N47 : « Le radar ». Trois rayons tournent sans arrêt. Les blocs du plafond font de l'ombre.
// Au milieu, un trou s'ouvre et le radar repart dans l'autre sens, plus vite.
LEVELS[47] = {
    name: 'Niveau 47', start: { x: 120, y: 368 }, bounds: [94, 676], bg: 'bg',
    build: () => ({
        ents: [
            ...hall(100, 190, 700, 400, [[405, 450, true]]),
            box('s1', 250, 190, 268, 360), box('s2', 545, 190, 563, 360),
            spike('sp', 320, 400),
            ...range(3).map(i => ray('r' + i, 400, 202, 30 + 120 * i, { va: 1 }))
        ],
        portal: { x: 655, y: 370, w: 30, h: 30 },
        rules: [
            { if: s => fx(s) >= 372, do: s => { open(s, 0); for (const i of range(3)) s.E['r' + i].va = -1.25; } }
        ]
    })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 8 (n° 48 dans la liste complète)
// ══════════════════════════════════════════════════════════════════════
{
// N48 : « Le puits ». Descendre de rebord en rebord entre les rayons, pendant qu'un autre descend du plafond.
// Le 3e rebord s'effondre peu après l'atterrissage. En bas, des tirs au ras du sol, et le portail change de coin.
const Y = [130, 205, 280, 355];                  // hauteur des rebords (gauche, droite, gauche, droite)

LEVELS[48] = {
    name: 'Niveau 48', start: { x: 312, y: 98 }, bounds: [294, 476], bg: 'bg',
    build: () => ({
        ents: [
            ...hall(300, 60, 500, 450),
            ...Y.map((y, i) => box('l' + i, i % 2 ? 365 : 300, y, i % 2 ? 500 : 435, y + 12)),
            ...Y.map((y, i) => ray('b' + i, 300, y + 40, 0, { cyc: [68, 44, 40 * i] })),
            ray('press', 300, 62, 0, { on: false }),
            ray('low', 500, 438, 180, { on: false, warm: 22 })
        ],
        portal: { x: 306, y: 420, w: 30, h: 30 },
        rules: [
            { if: s => fx(s) >= 345, do: s => { Object.assign(s.E.press, { on: true, vy: .55 }); } },
            { if: s => at(s, Y[2]), do: s => { s.f.t = s.t; } },
            { if: s => s.f.t && s.t - s.f.t >= 24, do: s => { slide(s, 'l2', 700, .05); } },
            { if: s => foot(s) > 380, do: s => { s.f.t2 = s.t; } },
            { once: false, if: s => s.f.t2, do: s => { s.E.low.on = (s.t - s.f.t2) % 50 < 30; } },
            { if: s => at(s, 450) && fx(s) <= 380, do: s => { flee(s, 464, 450); } },
            FLEE
        ]
    })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 9 (n° 49 dans la liste complète)
// ══════════════════════════════════════════════════════════════════════
{
// N49 : « Le parapluie ». Il pleut des rayons. La plateforme nous abrite : rester dessous, même quand elle hésite, recule ou accélère.
const TRIP = [[290, 1.6], [290, 0, 35], [225, 2], [430, 2.3], [430, 0, 20], [395, 1.4], [600, 2.5]]; // [position, vitesse, attente]
const RAIN = range(22);

LEVELS[49] = {
    name: 'Niveau 49', start: { x: 120, y: 368 }, bounds: [94, 676], bg: 'bg',
    build: () => ({
        ents: [
            ...hall(100, 210, 700, 400),
            box('shelter', 100, 300, 175, 310), box('end', 625, 300, 700, 310),
            box('top', 145, 320, 230, 330),
            ...RAIN.map(i => ray('r' + i, 190 + 20 * i, 210, 90)),
            spike('s0', 330, 400), spike('s1', 520, 400)
        ],
        portal: { x: 655, y: 370, w: 30, h: 30 },
        f: { leg: 0, w: 0 },
        rules: [
            { if: s => fx(s) >= 165, do: s => { s.f.go = 1; } },
            {
                once: false, if: s => s.f.go && s.f.leg < TRIP.length,
                do: s => {
                    const e = s.E.top, [x, v, w] = TRIP[s.f.leg];
                    if (w) { if (++s.f.w >= w) { s.f.w = 0; s.f.leg++; } return; }
                    e.x += Math.sign(x - e.x) * Math.min(v, Math.abs(x - e.x));
                    if (e.x === x) s.f.leg++;
                }
            }
        ]
    })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 10 (n° 50 dans la liste complète)
// ══════════════════════════════════════════════════════════════════════
{
// N50 : « Aller-retour avec la caisse ». Deux étages, une seule caisse, deux rayons à arrêter.
// En haut : la pousser à droite. Le fil lâche un rayon derrière nous : pousser sans s'arrêter, sinon il nous rattrape.
// En bas : elle tombe devant le rayon qui vient de gauche. Se mettre à sa droite et la repousser jusqu'au portail, entre les rayons qui clignotent.
const A = 240, B = 400;

LEVELS[50] = {
    name: 'Niveau 50', start: { x: 112, y: A - 32 }, bounds: [94, 676], bg: 'bg',
    build: () => ({
        ents: [
            ...hall(100, 120, 700, B),
            box('floorA', 100, A, 560, A + 16),
            ray('ra', 700, A - 15, 180, { warm: 24 }), ray('rb', 100, B - 15, 0),
            wire('w', 330, 120, 90),
            ray('hunt', 106, 120, 90, { on: false }),
            ray('v0', 450, A + 16, 90, { cyc: [50, 70] }), ray('v1', 300, A + 16, 90, { cyc: [50, 60, 30] }),
            crate('c', 195, A)
        ],
        portal: { x: 125, y: B - 30, w: 30, h: 30 },
        rules: [
            { if: s => s.E.w.cut, do: s => { s.E.w.on = false; Object.assign(s.E.hunt, { on: true, vx: 1.45 }); } },
            // La caisse tombe : le rayon du haut se coupe un instant, juste le temps de la suivre
            { if: s => s.E.c.y > A - 22, do: s => { s.E.ra.on = false; s.f.t = s.t; } },
            { if: s => s.f.t && s.t - s.f.t >= 20, do: s => { s.E.ra.on = true; } },
            { once: false, if: s => s.E.hunt.x >= 550, do: s => { s.E.hunt.on = false; s.E.hunt.vx = 0; } }
        ]
    })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 11 (n° 51 dans la liste complète)
// ══════════════════════════════════════════════════════════════════════
{
// N51 : « Le chasseur ». Un rayon nous suit au plafond, avec de l'élan : il dépasse toujours sa cible.
// Les blocs orange se détruisent sous le rayon -> s'abriter sous un toit juste à côté et le laisser balayer le bloc à notre place.
// Le 2e toit est orange lui aussi : il ne tiendra pas longtemps.
LEVELS[51] = {
    name: 'Niveau 51', start: { x: 120, y: 368 }, bounds: [94, 676], bg: 'bg',
    build: () => ({
        ents: [
            ...hall(100, 210, 700, 400),
            box('roof1', 240, 325, 300, 333), box('wall1', 316, 335, 334, 400, { burn: 16 }),
            box('roof2', 440, 325, 500, 333, { burn: 170 }), box('wall2', 516, 335, 534, 400, { burn: 16 }),
            ray('gun', 104, 210, 90, { on: false, warm: 30 }),
            spike('sp', 600, 400, false)
        ],
        portal: { x: 655, y: 370, w: 30, h: 30 },
        rules: [
            { if: s => fx(s) >= 175, do: s => { s.E.gun.on = true; s.f.go = 1; } },
            {
                once: false, if: s => s.f.go,
                do: s => {
                    const g = s.E.gun, d = fx(s) - g.x;
                    g.vx = Math.max(-4.2, Math.min(4.2, ((g.vx || 0) + Math.max(-.25, Math.min(.25, d * .012))) * .993));
                    if (g.x + g.vx < 104 || g.x + g.vx > 696) g.vx *= -.5;
                }
            },
            { if: s => fx(s) >= 562, do: s => { rise(s, 'sp', 390); } }
        ]
    })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 12 (n° 52 dans la liste complète)
// ══════════════════════════════════════════════════════════════════════
{
// N52 : « La grille ». Douze rayons tirent en cadence, tous sauf un : la case sans trait fin est la case sûre du prochain tir. Elle ne va pas toujours vers la droite.
const X = i => 125 + 50 * i;                     // rayon de la case i
const BEAT = 46, PRE = 30, FIRE = 9;             // durée d'un temps, préchauffe, tir
const SAFE = [1, 2, 3, 2, 4, 5, 7, 6, 5, 7, 9, 8, 10, 11]; // case sûre à chaque temps (la dernière reste)

LEVELS[52] = {
    name: 'Niveau 52', start: { x: 112, y: 368 }, bounds: [94, 676], bg: 'bg',
    build: () => ({
        ents: [
            ...hall(100, 270, 700, 400),
            ...range(12).map(i => ray('r' + i, X(i), 270, 90, { on: false, warm: PRE })),
            ray('e0', 106, 270, 90, { on: false, warm: PRE }), ray('e1', 694, 270, 90, { on: false, warm: PRE }) // coins : pas de cachette
        ],
        portal: { x: 662, y: 370, w: 30, h: 30 },
        rules: [
            { if: s => fx(s) >= 150, do: s => { s.f.t = s.t; } },
            {
                once: false, if: s => s.f.t,
                do: s => {
                    const t = s.t - s.f.t, safe = SAFE[Math.min(SAFE.length - 1, Math.floor(t / BEAT))];
                    for (const i of range(12)) s.E['r' + i].on = i !== safe && t % BEAT < PRE + FIRE;
                    s.E.e0.on = t % BEAT < PRE + FIRE;
                    s.E.e1.on = safe !== 11 && t % BEAT < PRE + FIRE;
                }
            }
        ],
        // Le portail ne s'ouvre qu'au dernier temps
        onPortal: s => !s.f.t || s.t - s.f.t < BEAT * (SAFE.length - 1)
    })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 13 (n° 53 dans la liste complète)
// ══════════════════════════════════════════════════════════════════════
{
// N53 : « 1, 2, 3, soleil ». Vert : bouger. Orange : s'arrêter. Rouge : le moindre mouvement (ou un saut) et l'œil tire.
// Derrière un bloc du plafond, il ne nous voit pas. Le sol s'ouvre au milieu, et à la fin un rayon lent nous pousse à craquer.
const SONG = [[80, 24, 46], [46, 20, 40], [60, 16, 70], [34, 18, 34], [70, 14, 50]]; // [vert, orange, rouge] en frames
const EYE = [676, 262];

LEVELS[53] = {
    name: 'Niveau 53', start: { x: 120, y: 368 }, bounds: [94, 676], bg: 'bg',
    build: () => ({
        ents: [
            ...hall(100, 230, 700, 400, [[400, 446, true]]),
            box('b1', 330, 230, 346, 360),
            lamp('eye', ...EYE, 12, '#2fe07f'),
            { ...ray('shot', 0, 0, 0, { on: false, warm: 0 }), ...orbit(lamp('', ...EYE, 12), 133, 384) },
            ray('push', 330, 230, 90, { on: false, warm: 40 })
        ],
        portal: { x: 655, y: 370, w: 30, h: 30 },
        f: { i: 0, c: 0 },
        rules: [
            {
                once: false, if: () => true,
                do: s => {
                    const [v, o, r] = SONG[s.f.i % SONG.length], c = s.f.c++, red = c >= v + o, p = s.p, g = s.E.shot;
                    s.E.eye.c = red ? '#ff2450' : c >= v ? '#ffa51f' : '#2fe07f';
                    g.on = red && c > v + o + 3 && (p.mv || !p.g);
                    Object.assign(g, orbit(s.E.eye, fx(s), p.y + 16)); // suit le joueur
                    if (c >= v + o + r) { s.f.c = 0; s.f.i++; }
                }
            },
            { if: s => fx(s) >= 368, do: s => { open(s, 0); } },
            { if: s => fx(s) >= 480, do: s => { Object.assign(s.E.push, { on: true, vx: 1.05 }); } }
        ]
    })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 14 (n° 54 dans la liste complète)
// ══════════════════════════════════════════════════════════════════════
{
// N54 : « Les trois boutons ». Amener le rayon jusqu'au récepteur : la porte s'ouvre.
// Bouton 1 : rentre ou sort le miroir de gauche.  Bouton 2 : agit sur les DEUX.  Bouton 3 : rentre ou sort celui du bas.
// Le bon ordre : 1, sauter par-dessus le 2, puis 3. Marcher sur tout ne marche pas. Après, le rayon passe à hauteur de tête : ne pas sauter.
const toggle = (s, ...ids) => { for (const id of ids) s.E[id].on = !s.E[id].on; flip(s); };

LEVELS[54] = {
    name: 'Niveau 54', start: { x: 112, y: 368 }, bounds: [94, 676], bg: 'bg',
    build: () => ({
        ents: [
            ...hall(100, 180, 700, 400),
            ray('src', 100, 215, 0),
            mirror('left', 250, 215, -1, { on: true }), mirror('right', 545, 215, -1, { on: true }), mirror('down', 545, 347, -1, { on: false }),
            box('gate', 610, 180, 626, 400), box('eye', 598, 336, 610, 358, { sensor: true }),
            btn('b1', 180, 400), btn('b2', 330, 400), btn('b3', 440, 400),
            ray('v', 662, 180, 90, { cyc: [50, 55] })
        ],
        portal: { x: 668, y: 370, w: 30, h: 30 },
        f: { lit: 0 },
        rules: [
            { once: false, if: s => pressed(s, 'b1'), do: s => { toggle(s, 'left'); } },
            { once: false, if: s => pressed(s, 'b2'), do: s => { toggle(s, 'left', 'down'); } },
            { once: false, if: s => pressed(s, 'b3'), do: s => { toggle(s, 'down'); } },
            // Un bouton ressort dès qu'on s'en éloigne
            { once: false, if: () => true, do: s => { for (const id of ['b1', 'b2', 'b3']) if (Math.abs(fx(s) - s.E[id].x - 8) > 34) rearm(s, id); } },
            { once: false, if: s => s.E.eye.lit, do: s => { s.f.lit++; } },
            { if: s => s.f.lit >= 20, do: s => { s.E.eye.done = 1; slide(s, 'gate', 30, .05); slide(s, 'eye', 186, .05); } }
        ]
    })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 15 (n° 55 dans la liste complète)
// ══════════════════════════════════════════════════════════════════════
{
// N55 : « Deux caisses ». La première bouche la fosse, la deuxième sert de bouclier, puis de marche pour monter.
// Le rayon haut s'éteint quand la caisse touche le mur du fond. En haut, deux rayons en décalé gardent le portail.
LEVELS[55] = {
    name: 'Niveau 55', start: { x: 112, y: 368 }, bounds: [94, 676], bg: 'bg',
    build: () => ({
        ents: [
            ...hall(100, 220, 700, 400, [[330, 370]]),
            box('bottom', 330, 430, 370, 600),                                     // fond de la fosse : une caisse la remplit pile
            box('ledge', 540, 346, 700, 400),
            ray('low', 540, 387, 180), ray('high', 540, 353, 180),
            ray('v', 440, 220, 90, { cyc: [50, 62] }),
            ray('t0', 585, 220, 90, { cyc: [52, 58] }), ray('t1', 632, 220, 90, { cyc: [52, 58, 55] }),
            crate('c1', 180, 400), crate('c2', 235, 400)
        ],
        portal: { x: 662, y: 316, w: 30, h: 30 },
        rules: [
            { if: s => s.E.c1.x >= 505, do: s => { s.E.low.on = s.E.high.on = false; } }
        ]
    })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 16 (n° 56 dans la liste complète)
// ══════════════════════════════════════════════════════════════════════
{
// N56 : « Le pivot des rayons ». Toucher un mur fait pivoter la salle, comme au monde 2, mais chaque côté a ses rayons.
// Côté 0 : deux rayons en alternance.  Côté 1 : tirs bas et hauts depuis le fond.  Côté 2 : un rayon nous poursuit entre les piques.
// Côté 3 : le dernier rayon ne s'éteint pas... sauf si on ose s'en approcher.
const FY = 500, CY = 420;
const SONG = ['B', 'B', 'H', 'B', 'H'];

LEVELS[56] = {
    name: 'Niveau 56', start: { x: 250, y: FY - 32 }, bounds: [196, 578], bg: 'bg',
    build: () => ({
        ents: [
            deco('room', 200, 100, 600, 500),
            box('core', 280, 180, 520, 420),
            box('o0', 100, FY, 700, 600), box('o1', 200, FY, 600, 600, { sd: 1 }), box('o2', 200, FY, 600, 600, { sd: 2 }), box('o3', 200, FY, 600, 600, { sd: 3 }),
            box('stop', 200, CY, 236, FY),
            ray('a0', 340, CY, 90, { cyc: [48, 52] }), ray('a1', 440, CY, 90, { cyc: [48, 52, 50] }),
            ray('low', 600, FY - 12, 180, { sd: 1, on: false, warm: 26 }), ray('high', 600, FY - 50, 180, { sd: 1, on: false, warm: 26 }),
            { ...spike('p0', 330, FY), sd: 2 }, { ...spike('p1', 460, FY), sd: 2 },
            ray('hunt', 204, CY, 90, { sd: 2, on: false, warm: 34 }),
            ray('b0', 330, CY, 90, { sd: 3, cyc: [48, 50] }), ray('b1', 470, CY, 90, { sd: 3 })
        ],
        portal: { sd: 3, door: true, x: 480, y: FY - 30, w: 30, h: 30 },
        clip: 600,
        f: { side: 0 },
        rules: [
            { once: false, if: s => s.p.g && s.p.x >= 575 && s.f.side < 3, do: s => { s.f.side++; s.turn(1); s.f.t = s.t; } },
            // Côté 1 : tirs en rythme, seulement quand il est en bas
            {
                once: false, if: () => true,
                do: s => {
                    const t = s.t - (s.f.t || 0) - 40, n = SONG[Math.floor(Math.max(0, t) / 60) % SONG.length], on = s.f.side === 1 && t >= 0 && t % 60 < 34;
                    s.E.low.on = on && n === 'B'; s.E.high.on = on && n === 'H';
                }
            },
            // Côté 2 : la poursuite
            { if: s => s.f.side === 2 && !s.spin, do: s => { Object.assign(s.E.hunt, { on: true, vx: 1.9 }); } },
            { if: s => s.f.side === 3, do: s => { s.E.hunt.on = false; s.E.hunt.vx = 0; } },
            // Côté 3 : le bluff
            { if: s => s.f.side === 3 && fx(s) >= 443, do: s => { s.E.b1.on = false; } }
        ]
    })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 17 (n° 57 dans la liste complète)
// ══════════════════════════════════════════════════════════════════════
{
// N57 : « Les vagues ». Des rayons balaient tout le couloir. Seuls les petits toits protègent : courir de l'un à l'autre entre deux vagues.
// Le toit du milieu s'écrase juste derrière nous quand on en sort, et les vagues changent de sens : ne plus revenir en arrière.
const GAP = 195;                                 // écart entre deux vagues (3 x 195 = largeur du parcours, donc toujours régulier)

LEVELS[57] = {
    name: 'Niveau 57', start: { x: 120, y: 368 }, bounds: [94, 676], bg: 'bg',
    build: () => ({
        ents: [
            ...hall(100, 210, 700, 400),
            box('t0', 100, 322, 165, 332), box('t1', 250, 322, 300, 332), box('t2', 385, 322, 435, 332), box('t3', 520, 322, 570, 332), box('t4', 635, 322, 700, 332),
            ...range(3).map(i => ray('w' + i, 170 + GAP * i, 210, 90)),
            spike('s0', 335, 400), spike('s1', 470, 400)
        ],
        portal: { x: 660, y: 370, w: 30, h: 30 },
        f: { v: -2.3 },
        rules: [
            {
                once: false, if: () => true,
                do: s => {
                    for (const i of range(3)) {
                        const e = s.E['w' + i];
                        e.x += s.f.v;
                        if (e.x < 110) e.x += 3 * GAP;
                        if (e.x > 695) e.x -= 3 * GAP;
                    }
                }
            },
            { if: s => fx(s) >= 446, do: s => { slide(s, 't2', 392, .12); s.f.v = 2.5; } },
            { once: false, if: s => s.f.v > 0 && s.E.t2.y < 385 && s.E.t2.y > 335 && s.p.y < s.E.t2.y + 10 && s.p.x + 20 > 385 && s.p.x + 6 < 435, do: s => { s.die(); } }
        ]
    })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 18 (n° 58 dans la liste complète)
// ══════════════════════════════════════════════════════════════════════
{
// N58 : « Panne de courant ». La salle ne s'éclaire que par flashs : retenir la place des trous et des piques, avancer dans le noir.
// Les rayons, eux, se voient toujours. Un trou de plus s'ouvre dans le noir vers la fin : attendre le flash avant de foncer.
// Tout près du but, le portail repart au point de départ : refaire le chemin à l'envers, de mémoire, avec une pique en plus.
const DARK = '#13244f';                          // couleur de la salle éteinte
const HOLES = [[240, 285], [430, 475], [545, 590, true]];

LEVELS[58] = {
    name: 'Niveau 58', start: { x: 120, y: 368 }, bounds: [94, 676], bg: 'bg',
    build: () => ({
        ents: [
            ...hall(100, 260, 700, 400, HOLES),
            spike('s0', 345, 400), spike('s1', 175, 400, false),
            ray('a', 395, 260, 90, { cyc: [50, 60] }), ray('b', 512, 260, 90, { cyc: [50, 60, 55] })
        ],
        portal: { x: 655, y: 370, w: 30, h: 30 },
        rules: [
            {
                once: false, if: () => true,
                do: s => {
                    const t = s.t, lit = t < 70 || (t - 70) % 118 >= 92;
                    for (const id of ['room', 'hole0', 'hole1', 'hole2']) s.E[id].c = lit ? 'room' : DARK;
                }
            },
            { if: s => fx(s) >= 482, do: s => { open(s, 2); } },
            { if: s => fx(s) >= 618, do: s => { flee(s, 112, 400); s.f.back = 1; } },
            { if: s => s.f.back && fx(s) <= 232, do: s => { rise(s, 's1', 390); } },
            FLEE
        ]
    })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 19 (n° 59 dans la liste complète)
// ══════════════════════════════════════════════════════════════════════
{
// N59 : « Le canon miroir ». Le rayon fait exactement l'inverse de nous : à gauche quand on est à droite. Au milieu, seul le toit évite de se croiser.
// Il faut l'amener sur les deux récepteurs : se placer au point symétrique et tenir. Le sol s'ouvre sous nos pieds au premier, un rayon clignote au second.
// Une fois la porte ouverte, le canon change de camp et nous poursuit.
LEVELS[59] = {
    name: 'Niveau 59', start: { x: 160, y: 368 }, bounds: [94, 676], bg: 'bg',
    build: () => ({
        ents: [
            ...hall(100, 210, 700, 400, [[215, 262, true]]),
            box('mid', 355, 322, 445, 332),
            box('eyeA', 550, 374, 574, 400, { sensor: true }), box('eyeB', 290, 374, 314, 400, { sensor: true }),
            box('gate', 618, 210, 632, 400),
            ray('gun', 627, 210, 90),
            ray('v', 498, 210, 90, { cyc: [46, 74] })
        ],
        portal: { x: 662, y: 370, w: 30, h: 30 },
        f: { a: 0, b: 0 },
        rules: [
            { once: false, if: s => !s.f.chase, do: s => { s.E.gun.x = Math.max(106, Math.min(610, 800 - fx(s))); } },
            { once: false, if: s => s.E.eyeA.lit, do: s => { if (++s.f.a >= 32) s.E.eyeA.done = 1; } },
            { once: false, if: s => s.E.eyeB.lit, do: s => { if (++s.f.b >= 32) s.E.eyeB.done = 1; } },
            { if: s => s.f.a >= 14, do: s => { s.f.t = s.t; } },
            { if: s => s.f.t && s.t - s.f.t >= 30, do: s => { open(s, 0); } },
            { if: s => s.E.eyeA.done && s.E.eyeB.done, do: s => { slide(s, 'gate', 60, .08); s.f.chase = 1; Object.assign(s.E.gun, { x: 380, heat: 0, warm: 30, vx: 2.6 }); } }
        ]
    })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 20 (n° 60 dans la liste complète)
// ══════════════════════════════════════════════════════════════════════
{
// N60 : « Court-circuit » - Finale. 4 salles d'affilée, sans point de reprise. Même principe qu'au monde 2 :
// chaque salle est un petit niveau (start, ents, portal, rules, f) et son portail mène à la suivante avec s.enter(salle, numéro).
// 1 Le rythme · 2 Le parapluie · 3 La caisse · 4 Un, deux, trois, soleil
const FY = 400;
const START = { x: 120, y: FY - 32 }, EXIT = { x: 655, y: FY - 30, w: 30, h: 30 };

const ROOMS = [
    // ───────── 1. Le rythme : cinq rayons en quinconce ─────────
    () => ({
        start: START, portal: { ...EXIT },
        ents: [
            ...hall(100, 290, 700, FY),
            ...range(5).map(i => ray('r' + i, 215 + 90 * i, 290, 90, { cyc: [40, 44, i % 2 ? 0 : 42] })),
            spike('sp', 435, FY, false)
        ],
        rules: [{ if: s => fx(s) >= 402, do: s => { rise(s, 'sp', FY - 10); } }]
    }),
    // ───────── 2. Le parapluie pressé ─────────
    () => ({
        start: START, portal: { ...EXIT },
        f: { leg: 0 },
        ents: [
            ...hall(100, 210, 700, FY, [[370, 412]]),
            box('shelter', 100, 300, 170, 310), box('end', 625, 300, 700, 310), box('top', 150, 322, 225, 332),
            ...range(22).map(i => ray('r' + i, 190 + 20 * i, 210, 90))
        ],
        rules: [
            { if: s => fx(s) >= 160, do: s => { s.f.go = 1; } },
            {
                once: false, if: s => s.f.go,
                do: s => {
                    const e = s.E.top, leg = [[300, 2.4], [240, 2.2], [470, 2.8], [425, 1.8], [610, 2.9]][s.f.leg];
                    if (!leg) return;
                    e.x += Math.sign(leg[0] - e.x) * Math.min(leg[1], Math.abs(leg[0] - e.x));
                    if (e.x === leg[0]) s.f.leg++;
                }
            }
        ]
    }),
    // ───────── 3. La caisse, avec un rayon dans le dos ─────────
    () => ({
        start: START, portal: { ...EXIT },
        ents: [
            ...hall(100, 270, 700, FY),
            box('block', 520, 372, 545, FY),
            ray('low', 520, FY - 13, 180), ray('high', 700, 350, 180),
            ray('v0', 330, 270, 90, { cyc: [48, 60] }), ray('v1', 440, 270, 90, { cyc: [48, 60, 40] }),
            ray('hunt', 104, 270, 90, { on: false, warm: 40 }),
            crate('c', 190, FY), saw('sw', 610, FY)
        ],
        rules: [
            { if: s => fx(s) >= 160, do: s => { Object.assign(s.E.hunt, { on: true, vx: 1.05 }); } },
            { if: s => s.E.c.x >= 486, do: s => { s.E.high.on = s.E.low.on = false; } },
            { if: s => fx(s) >= 552, do: s => { s.E.sw.hidden = false; } }
        ]
    }),
    // ───────── 4. Un, deux, trois, soleil ─────────
    () => ({
        start: START, portal: { ...EXIT },
        f: { i: 0, c: 0 },
        ents: [
            ...hall(100, 230, 700, FY, [[290, 335], [480, 525, true]]),
            lamp('eye', 676, 262, 12, '#2fe07f'),
            { ...ray('shot', 0, 0, 0, { on: false, warm: 0 }), ...orbit(lamp('', 676, 262, 12), 133, 384) }
        ],
        rules: [
            {
                once: false, if: () => true,
                do: s => {
                    const [v, o, r] = [[56, 18, 34], [38, 16, 30], [72, 14, 44]][s.f.i % 3], c = s.f.c++, red = c >= v + o, p = s.p, g = s.E.shot;
                    s.E.eye.c = red ? '#ff2450' : c >= v ? '#ffa51f' : '#2fe07f';
                    g.on = red && c > v + o + 3 && (p.mv || !p.g);
                    Object.assign(g, orbit(s.E.eye, fx(s), p.y + 16)); // suit le joueur
                    if (c >= v + o + r) { s.f.c = 0; s.f.i++; }
                }
            },
            { if: s => fx(s) >= 448, do: s => { open(s, 1); } }
        ],
        onPortal: () => false                    // dernière salle : ce portail finit le niveau
    })
];
// Le portail d'une salle ouvre la suivante ; celui de la dernière finit le niveau
const room = i => { const r = ROOMS[i](); return { ...r, onPortal: r.onPortal || (s => { s.enter(room(i + 1), i + 1); return true; }) }; };

LEVELS[60] = {
    name: 'Niveau 60', start: START, bounds: [94, 676], bg: 'bg',
    build: () => room(0)
};
}
