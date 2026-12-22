// MONDE 1 : tous ses niveaux, les uns après les autres.
// Un niveau = un bloc { ... } : ses constantes (B, fx, sp...) restent privées au bloc, donc aucun conflit entre niveaux.
// Ajouter un niveau : copier un bloc à la suite, changer LEVELS[n], puis augmenter « made » dans manifest.js.
export const LEVELS = {};

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 1
// ══════════════════════════════════════════════════════════════════════
{
// NIVEAU = données + règles. Le moteur (game.js) ne change pas.
// ents : k='deco' (décor), 'floor' (sol), 'gap' (trou, actif si on), 'spike' (pique, actif si on!==false)
// Un entité peut avoir tx,ty,tk : glisse vers (tx,ty) de tk*distance par frame (comme deplacerX).
// rules : { if(s), do(s), once } — s.p joueur, s.E entités par id, s.f drapeaux, s.portal.
// NOUVEAU PIÈGE : ajouter une entité + une règle ici (ou un k dans step() de game.js).
const B = '#feb854';
LEVELS[1] = {
  name: 'Niveau 1', start: { x: 200, y: 368 }, bounds: [94, 676], bg: '#996b07',
  build: () => ({
    ents: [
      { id: 'room', k: 'deco', x: 100, y: 300, w: 600, h: 100, c: B },
      { id: 'floor', k: 'floor', x: 100, y: 400, w: 600, h: 1 },
      { id: 'g', k: 'gap', x: 500, y: 400, w: 50, h: 200, c: B, on: false }],
    portal: { x: 600, y: 370, w: 30, h: 30 },
    // Le trou invisible s'ouvre à x>=460 : il faut le sauter.
    rules: [
      {
        if: s => s.p.x >= 460,
        do: s =>
          s.E.g.on = true
      }
    ]
  })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 2
// ══════════════════════════════════════════════════════════════════════
{
const B = '#feb854';
LEVELS[2] = {
  name: 'Niveau 2', start: { x: 600, y: 318 }, bounds: [94, 676], bg: '#996b07',
  build: () => ({
    ents: [
      { id: 'room', k: 'deco', x: 100, y: 250, w: 600, h: 100, c: B },
      { id: 'floor', k: 'floor', x: 100, y: 350, w: 600, h: 1 },
      { id: 'g', k: 'gap', x: 525, y: 350, w: 50, h: 250, c: B, on: false },
      { id: 'sp', k: 'spike', x: 250, y: 340, w: 25, h: 10, d: true, on: false }],
    portal: { x: 200, y: 320, w: 30, h: 30 },
    rules: [
      {
        if: s => s.p.x <= 590,
        do: s =>
          s.E.g.on = true
      },   // trou
      {
        if: s => s.p.x <= 290,
        do: s =>
          s.E.sp.on = true
      }
    ]  // pique surgit devant le portail
  })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 3
// ══════════════════════════════════════════════════════════════════════
{
const B = '#feb854';
LEVELS[3] = {
  name: 'Niveau 3', start: { x: 600, y: 318 }, bounds: [94, 676], bg: '#996b07',
  build: () => ({
    ents: [
      { id: 'room', k: 'deco', x: 100, y: 250, w: 600, h: 100, c: B },
      { id: 'floor', k: 'floor', x: 100, y: 350, w: 600, h: 1 },
      { id: 'g1', k: 'gap', x: 525, y: 350, w: 50, h: 250, c: B, on: false },
      { id: 'g2', k: 'gap', x: 425, y: 350, w: 50, h: 250, c: B, on: false },
      { id: 'sp', k: 'spike', x: 250, y: 340, w: 25, h: 10, d: true }],
    portal: { x: 200, y: 320, w: 30, h: 30 },
    rules: [
      {
        if: s => s.p.x <= 590,
        do: s =>
          s.E.g1.on = true
      },
      {
        if: s => s.p.x <= 490 && s.E.g1.on,
        do: s =>
          s.E.g2.on = true
      },
      // le pique glisse de 25 px vers le joueur
      {
        if: s => s.p.x <= 300,
        do: s =>
          Object.assign(s.E.sp, { tx: 275, ty: 340, tk: .5 })
      }
    ]
  })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 4
// ══════════════════════════════════════════════════════════════════════
{
// Deux phases : 1er contact avec le portail = il se téléporte à droite, le décor change.
const B = '#feb854';
LEVELS[4] = {
  name: 'Niveau 4', start: { x: 600, y: 318 }, bounds: [94, 676], bg: '#996b07',
  build: () => ({
    ents: [
      { id: 'room', k: 'deco', x: 100, y: 250, w: 600, h: 100, c: B },
      { id: 'floor', k: 'floor', x: 100, y: 350, w: 600, h: 1 },
      { id: 'g1', k: 'gap', x: 425, y: 350, w: 50, h: 250, c: B, on: false },
      { id: 'g2', k: 'gap', x: 225, y: 350, w: 50, h: 250, c: B, on: false },
      { id: 'sp', k: 'spike', x: 275, y: 340, w: 25, h: 10, d: true }],
    portal: { x: 150, y: 320, w: 30, h: 30 },
    rules: [
      {
        if: s => !s.f.ph && s.p.x <= 490, once: false,
        do: s =>
          s.E.g1.on = true
      },
      {
        if: s => !s.f.ph && s.p.x <= 290, once: false,
        do: s =>
          s.E.g2.on = true
      },
      {
        if: s => !s.f.ph && s.p.x <= 350, once: false,
        do: s =>
          Object.assign(s.E.sp, { tx: 320, ty: 340, tk: .5 })
      },
      {
        if: s => s.f.ph && s.p.x >= 490, once: false,
        do: s =>
          s.E.g1.on = true
      },
      {
        if: s => s.f.ph && s.p.x >= 290, once: false,
        do: s =>
          s.E.g2.on = true
      },
      {
        if: s => s.f.ph && s.p.x >= 575, once: false,
        do: s =>
          Object.assign(s.E.sp, { tx: 625, ty: 340, tk: .5 })
      }],

    // Retourne true = contact absorbé (le niveau n'est pas fini).
    onPortal(s) {
      if (s.f.ph) return false;
      s.f.ph = 1; s.portal.x = 650;
      Object.assign(s.E.g1, { x: 525, on: false }); Object.assign(s.E.g2, { x: 325, on: false });
      Object.assign(s.E.sp, { x: 625, y: 350, tx: undefined });
      return true;
    }
  })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 5
// ══════════════════════════════════════════════════════════════════════
{
// N5 : plateforme haute -> sauter dans le vide à droite -> mur de piques -> retour à gauche (le vide se comble) -> bouton -> dernier pique.
const D = '#996b07', sp = (id, x, y) => ({ id, k: 'spike', x, y, w: 25, h: 10, d: true, on: false });
LEVELS[5] = {
  name: 'Niveau 5', start: { x: 0, y: 68 }, bounds: [-6, 774], bg: '#feb854',
  build: () => ({
    ents: [
      { id: 'p0', k: 'solid', x: -100, y: 100, w: 300, h: 50, c: D },
      { id: 'p1', k: 'solid', x: 300, y: 400, w: 500, h: 200, c: D },
      { id: 'p2', k: 'solid', x: -100, y: 700, w: 500, h: 190, c: D, mv: 1 },
      { id: 'b', k: 'btn', x: 100, y: 684, w: 16, h: 16, c: '#d22', cp: '#7a1111' },
      ...[0, 1, 2, 3, 4, 5, 6].map(i => sp('w' + i, 500 + 25 * i, 400 - 10)), sp('s2', 650, 400), sp('s3', 150, 100)],
    portal: { x: 700, y: 370, w: 30, h: 30 },
    rules: [
      {
        if: s => s.p.x >= 100,
        do: s =>
          Object.assign(s.E.s3, { on: true, tx: 150, ty: 90, tk: .5 })
      },
      {
        once: false,
        if: s => s.p.x >= 450 && !s.f.m,
        do: s => {
          for (let i = 0; i < 7; i++) s.E['w' + i].on = true;
          s.f.peut = 1;
        }
      },
      {
        if: s => s.f.peut && s.p.x < 274,
        do: s => {
          Object.assign(s.E.p2, { tx: 0, ty: 425, tk: .1 });
          Object.assign(s.E.b, { tx: 100, ty: 409, tk: .1 });
        }
      },
      {
        if: s => s.hit(s.E.b),
        do: s => {
          s.f.m = 1;
          for (let i = 0; i < 7; i++) s.E['w' + i].on = false;
          Object.assign(s.E.b, { h: 8, tx: 100, ty: 417, tk: .1 });
        }
      },
      {
        if: s => s.f.m && s.p.x >= 600,
        do: s =>
          Object.assign(s.E.s2, { on: true, tx: 650, ty: 390, tk: .5 })
      }]
  })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 6
// ══════════════════════════════════════════════════════════════════════
{
// N6 : la plateforme 1 monte (piques de plafond), la 2 la rejoint, glisse à droite puis tombe ; la 3 est un leurre.
// Ajustement jouabilité : plateforme 2 démarre en y=700, monte à 2 px/frame, x=260 (Python : 900, 1 px, x=300 = injouable).
const D = '#996b07';
LEVELS[6] = {
  name: 'Niveau 6', start: { x: 0, y: 368 }, bounds: [-6, 774], bg: '#feb854',
  build: () => ({
    ents: [
      { id: 's0', k: 'solid', x: -100, y: 400, w: 200, h: 25, c: D },
      { id: 's1', k: 'solid', x: 100, y: 400, w: 100, h: 25, c: D, mv: 1 },
      { id: 's2', k: 'solid', x: 260, y: 950, w: 100, h: 25, c: D, mv: 1 },
      { id: 's3', k: 'deco', x: 500, y: 1400, w: 100, h: 25, c: D },
      { id: 's4', k: 'solid', x: 750, y: 400, w: 50, h: 25, c: D },
      ...[0, 1, 2, 3].map(i => ({ id: 'c' + i, k: 'spike', x: 100 + 25 * i, y: -50, w: 25, h: 10, r: 2, d: 1 }))],
    portal: { x: 760, y: 370, w: 30, h: 30 },
    rules: [
      {
        if: s => s.p.x >= 100,
        do: s =>
          s.f.b = 1
      },
      {
        once: false,
        if: s => s.f.b,
        do: s => {
          const { s1, s2, s3 } = s.E;
          if (s1.y >= -100) {
            s1.y--;
          }
          if (s3.y >= -100) {
            s3.y--;
          }
          if (s2.y >= 70 && !s.f.d) {
            s2.y--;
          } else if (s2.x < 560) {
            s2.x++; s.f.d = 1;
          } else if (s2.y <= 700) {
            s2.y += 10;
          }
        }
      },
      {
        if: s => s.E.s1.y <= 70,
        do: s => {
          for (let i = 0; i < 4; i++)
            Object.assign(s.E['c' + i], { tx: s.E['c' + i].x, ty: 0, tk: 1 });
        }
      }
    ]
  })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 7
// ══════════════════════════════════════════════════════════════════════
{
// N7 : à x>=600 5 boutons sortent. B1 mort, B2 (bonne) mur enfoncé, B3 trou, B4 portail tombe, B5 aspiré vers les piques.
const D = '#996b07';
const T = '#feb854';
const B = [0, 1, 2, 3, 4];
const FX = [
  s => s.die(),
  s => {
    s.f.mur = 1;
    s.b[1] = 774;
  },
  s => {
    s.E.gap.on = true;
    s.f.drop = 1;
  },
  s => {
    s.f.pf = 1;
  },
  s => {
    s.f.up = 1;
    for (const c of ['c0', 'c1']) Object.assign(s.E[c], { tx: s.E[c].x, ty: 100, tk: 1 });
  }
]

LEVELS[7] = {
  name: 'Niveau 7', start: { x: 0, y: 468 }, bounds: [-6, 626], bg: T,
  build: () => ({
    ents: [
      { id: 'roof', k: 'solid', x: -10, y: 0, w: 820, h: 100, c: D },
      { id: 'floor', k: 'floor', x: -10, y: 500, w: 820, h: 100, c: D },
      { id: 'wall', k: 'deco', x: 650, y: 200, w: 50, h: 400, c: D },
      { id: 'gap', k: 'gap', x: 275, y: 500, w: 66, h: 100, c: T, on: false },
      { id: 'c0', k: 'spike', x: 482, y: 90, w: 25, h: 10, r: 2, d: true },
      { id: 'c1', k: 'spike', x: 507, y: 90, w: 25, h: 10, r: 2, d: true },
      { id: 'q', k: 'spike', x: 650, y: 510, w: 25, h: 10, d: true, on: false },
      ...B.map(i => ({ id: 'b' + i, k: 'btn', x: 100 + 100 * i, y: 484, w: 16, h: 16, c: '#d22', on: false })),
    ],

    portal: { x: 750, y: 470, w: 30, h: 30 },
    rules: [
      {
        if: s => s.p.x >= 600,
        do: s =>
          B.forEach(
            i => Object.assign(s.E['b' + i], { tx: s.E['b' + i].x, ty: 484, tk: .5, on: true }))
      },
      ...B.map(i => ({
        if: s => s.hit(s.E['b' + i]) && s.E['b' + i].on,
        do:
          s => {
            Object.assign(s.E['b' + i], { tx: undefined, y: 492, h: 8 }); FX[i](s);
          }
      })),
      {
        once: false,
        if: s => s.f.pf && s.portal.y <= 600,
        do: s =>
          s.portal.y++
      },
      {
        once: false,
        if: s => s.f.up,
        do: s => {
          s.p.y -= 18;
          s.p.vy = 0;
        }
      },

      {
        once: false,
        if: s => s.f.up && s.p.y <= s.E.roof.y + s.E.roof.h,
        do: s => {
          s.f.up = 0;
        }
      },
      {
        once: false,
        if: s => s.f.mur && s.E.wall.y <= 700,
        do: s => {
          s.E.wall.y += 2
        }
      },
      {
        if: s => s.f.mur && s.p.x >= 600,
        do: s =>
          Object.assign(s.E.q, { on: true, y: 490 })
      },
      {
        if: s => s.f.mur && s.p.x >= 650,
        do: s =>
          s.E.q.x = 675
      },
      // Descendre le bouton b2 quand on pèse dessus
      {
        once: false,
        if: s => s.f.drop && s.E.b2.y < 600,
        do: s =>
          s.E.b2.y += 8
      },
    ]
  })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 8
// ══════════════════════════════════════════════════════════════════════
{
// N8 : escalier. x>=100 mur+piques latéraux 2 s ; x>=280 piques sur la 3e marche 2 s ; x>=650 trou avant le portail.
const D = '#996b07';
LEVELS[8] = {
  name: 'Niveau 8', start: { x: 0, y: 368 }, bounds: [-6, 774], bg: '#feb854',
  build: () => ({
    ents: [
      ...[[0, 400, 160, 200], [160, 375, 160, 300], [320, 350, 160, 250], [480, 325, 160, 275], [640, 300, 160, 300]]
        .map((a, i) => ({ id: 's' + i, k: 'solid', x: a[0], y: a[1], w: a[2], h: a[3], c: D, mv: i == 1 ? 1 : 0 })),
      { id: 'g', k: 'gap', x: 700, y: 300, w: 50, h: 300, c: '#feb854', on: false },
      ...[0, 1, 2, 3].map(i => ({ id: 'l' + i, k: 'spike', x: 160, y: 375 + 25 * i, w: 10, h: 25, r: 3, d: true, on: true })),
      ...[0, 1, 2, 3].map(i => ({ id: 'u' + i, k: 'spike', x: 320 + 25 * i, y: 350, w: 25, h: 10, d: true, on: true }))

    ],

    portal: { x: 760, y: 270, w: 30, h: 30 },
    rules: [
      // ALLER : une seule fois (flag), animation tant que la phase = 1
      {
        if: s => s.p.x >= 120 && !s.f.done && s.f.ph === undefined,
        do: s => { s.f.ph = 1; s.f.t0 = s.t; }
      },
      {
        once: false,
        if: s => s.f.ph === 1,
        do: s => {
          if (s.E.s1.y > 355) s.E.s1.y = Math.max(s.E.s1.y - 5, 355);
          for (let i = 0; i < 4; i++) {
            const l = s.E['l' + i];
            const ty = 355 + 25 * i;
            if (l.y > ty) l.y = Math.max(l.y - 5, ty);
            if (l.x > 150) l.x = Math.max(l.x - 5, 150);
          }
        }
      },

      // RETOUR : déclenché après 120 frames, passe en phase 2
      {
        if: s => s.f.ph === 1 && s.t - s.f.t0 >= 120,
        do: s => { s.f.ph = 2; }
      },
      {
        once: false,
        if: s => s.f.ph === 2,
        do: s => {
          const m = s.E.s1;
          if (m.y < 375) m.y = Math.min(m.y + 5, 375);
          let fini = m.y === 375;
          for (let i = 0; i < 4; i++) {
            const l = s.E['l' + i];
            const ty = 375 + 25 * i;
            if (l.y < ty) l.y = Math.min(l.y + 5, ty);
            if (l.x < 160) l.x = Math.min(l.x + 5, 160);
            if (l.y !== ty || l.x !== 160) fini = false;
          }
          if (fini) { s.f.ph = 3; s.f.done = 1; }   // verrouille pour toujours
        }
      },
      {
        once: false,
        if: s => s.p.x >= 280,
        do: s => {
          s.f.t1 = s.t;
          for (let i = 0; i < 4; i++) {
            const u = s.E['u' + i];
            if (u.y > 340)
              u.y -= 5
          }
        }
      },
      {
        once: false,
        if: s => s.f.t1 !== undefined && s.t - s.f.t1 >= 120,
        do: s => {
          for (let i = 0; i < 4; i++) {
            const u = s.E['u' + i];
            u.on = false;
            if (u.y < 350)
              u.y += 5
          }
        }
      },
      {
        if: s => s.p.x >= 650,
        do: s => {
          s.E.g.on = true
        }
      }]
  })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 9
// ══════════════════════════════════════════════════════════════════════
{
// ============================================================
// NIVEAU 9 : « Le Retour »
// ------------------------------------------------------------
// Phase 1 (aller)  : trou invisible + 2 piques camouflées. Le portail
//                    à droite se téléporte au 1er contact.
// Phase 2 (retour) : le sol s'effondre depuis la droite (VITESSE_EFFONDREMENT),
//                    et les piques réapparaissent là où on atterrissait à l'aller.
// Phase 3 (fin)    : une dernière pique devant le vrai portail, à gauche.
// Les piques n'ont pas de `d` : elles sont beiges, donc invisibles sur la pièce.
// ============================================================

const BEIGE = '#feb854';   // pièce + piques camouflées
const BRUN = '#996b07';    // fond du niveau

// --- Réglages de difficulté ---------------------------------
const VITESSE_EFFONDREMENT = 2.2;  // px/frame (le joueur va à 3 px/frame)
const SOL_Y = 400;                 // hauteur du sol
const PORTAIL_DROITE_X = 720;      // portail de la phase 1
const PORTAIL_GAUCHE_X = 100;      // vrai portail (phase 2)

// Petite fabrique de pique camouflée posée sur le sol (cachée par défaut)
const pique = (id, x) => ({
  id: id, k: 'spike',
  x: x, y: SOL_Y - 10, w: 25, h: 10,
  on: false,
  d: true
});

LEVELS[9] = {
  name: 'Niveau 9',
  start: { x: 200, y: SOL_Y - 32 },
  bounds: [94, 750],
  bg: BRUN,

  build: () => ({

    ents: [
      // Décor et sol
      { id: 'room', k: 'deco', x: 100, y: 300, w: 680, h: 100, c: BEIGE },
      { id: 'floor', k: 'floor', x: 100, y: SOL_Y, w: 680, h: 1 },

      // Phase 1 : trou (visible seulement sous la pièce, comme au niveau 1)
      { id: 'g1', k: 'gap', x: 300, y: SOL_Y, w: 50, h: 200, c: BEIGE, on: false },

      // Phase 2 : effondrement. Le "trou" couvre toute la pièce à droite du
      // front x, et sa couleur (brun) fait disparaître la pièce.
      { id: 'g2', k: 'gap', x: 800, y: 300, w: 1000, h: 300, c: BRUN, on: false },

      // Piques de l'aller
      pique('a', 470),
      pique('b', 540),

      // Piques du retour (aux endroits d'atterrissage de l'aller)
      pique('a2', 512),
      pique('b2', 330),

      // Pique finale, devant le vrai portail
      pique('fin', 160)
    ],

    portal: { x: PORTAIL_DROITE_X, y: SOL_Y - 30, w: 30, h: 30 },

    rules: [
      // ----- Phase 1 : l'aller -----
      {
        if: s => s.p.x >= 240,
        do: s =>
          s.E.g1.on = true
      },   // le trou s'ouvre
      {
        if: s => s.p.x >= 420,
        do: s =>
          s.E.a.on = true
      },    // 1re pique
      {
        if: s => s.p.x >= 500,
        do: s =>
          s.E.b.on = true
      },    // 2e pique

      // ----- Phase 2 : le retour -----
      // Le front d'effondrement avance vers la gauche à chaque frame.
      {
        once: false,
        if: s => s.f.ph,
        do: s => {
          s.E.g2.on = true;
          s.E.g2.x -= VITESSE_EFFONDREMENT;
        }
      },

      // ----- Phase 3 : la fin -----
      {
        if: s => s.f.ph && s.p.x <= 260,
        do: s =>
          s.E.fin.on = true
      }
    ],

    // Premier contact avec le portail : on lance la phase 2.
    // Retourner true = contact absorbé (le niveau n'est pas fini).
    onPortal(s) {
      if (s.f.ph) return false;    // 2e contact : vrai portail, niveau réussi

      s.f.ph = 1;
      s.portal.x = PORTAIL_GAUCHE_X;   // le portail se téléporte à gauche
      s.E.g1.on = false;               // le trou de l'aller est rebouché
      s.E.a.on = false;                // les piques de l'aller disparaissent...
      s.E.b.on = false;
      s.E.a2.on = true;                // ...celles du retour apparaissent
      s.E.b2.on = true;
      return true;
    }
  })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 10
// ══════════════════════════════════════════════════════════════════════
{
// N10 : 4 piques de plafond. Les 2 premières tombent à l'approche.
// 3e pique (X[2]) :
//  - Tout droit : un mur BAS (sautable) arrive DEVANT et pousse lentement vers la gauche
//    jusqu'à nous mettre sous la pique 3, puis s'arrête et la pique tombe. Il faut le sauter.
//  - Recul avant la pique 3 : un mur HAUT (insautable) arrive DERRIÈRE et pousse vers la droite
//    jusqu'à nous mettre sous la pique 3, puis s'arrête et la pique tombe.
const B = '#feb854';
const BG = '#996b07';
const X = [250, 350, 450, 550];
const V = 1.5;                       // vitesse des murs (px/frame), le joueur fait 3
const SOUS = X[2];               // p.x du joueur centré sous la pique 3 (centre 462)
const sp = i => (
    {
        id: 'c' + i, k: 'spike', x: X[i], y: 300, w: 25, h: 10, r: 2, d: true
    });
const w_sp = i => (
    {
        id: 'w_sp' + i, k: 'solid', x: X[i], y: 0, w: 25, h: 300, c: BG, on: true
    });
const g_sp = i => (
    {
        id: 'g_sp' + i, k: 'deco', x: X[i], y: 0, w: 25, h: 300, c: B, on: true
    });

// Déclenche la chute : le flag ne se retire jamais
const drop = (s, i) => { s.f['d' + i] = 1; };

LEVELS[10] = {
    name: 'Niveau 10', start: { x: 120, y: 368 }, bounds: [94, 676], bg: BG,
    build: () => ({
        ents: [
            { id: 'room', k: 'deco', x: 100, y: 300, w: 600, h: 100, c: B },
            { id: 'floor', k: 'floor', x: 100, y: 400, w: 600, h: 1 },
            ...[0, 1, 2, 3].map(sp),
            ...[0, 1, 2, 3].map(g_sp),
            ...[0, 1, 2, 3].map(w_sp),
            { id: 'wh', k: 'solid', x: 900, y: 340, w: 30, h: 60, c: BG, push: 1, on: false }, // haut (60 px) : insautable
            { id: 'wl', k: 'solid', x: 900, y: 375, w: 30, h: 25, c: BG, push: 1, on: false }  // bas (25 px) : sautable
        ],
        portal: { x: 650, y: 370, w: 30, h: 30 },
        rules: [
            // Anime toutes les piques déclenchées, même si le joueur recule
            {
                once: false,
                if: s => true,
                do: s => {
                    for (let i = 0; i < 4; i++) {
                        if (!s.f['d' + i]) continue;
                        const c = s.E['c' + i];
                        const w = s.E['w_sp' + i];
                        if (c.y < 700) {
                            const dy = Math.min(10, 700 - c.y);   // ne dépasse pas 410
                            c.y += dy;
                            w.y += dy;
                        }
                    }
                }
            },
            {
                if: s => s.p.x >= X[0] - 40,
                do: s => {
                    drop(s, 0)
                }
            },
            {
                if: s => s.p.x >= X[1] - 40,
                do: s =>
                    drop(s, 1)
            },

            // x max atteint (pour détecter un recul)
            {
                once: false,
                if: s => true,
                do: s =>
                    s.f.mx = Math.max(s.f.mx || 0, s.p.x)
            },

            // RECUL avant la pique 3 -> mur haut DERRIÈRE le joueur (x perso - largeur mur - 10)
            {
                if: s => !s.f.trap && s.f.mx >= X[2] - 40 && s.p.x < X[2] - 40 && s.p.x < s.f.mx - 6,
                do: s => {
                    s.f.trap = 'A';
                    Object.assign(s.E.wh, { on: true, x: s.p.x - 30 - 10 });
                }
            },
            // Il avance vers la droite jusqu'à mettre le joueur sous la pique, puis s'arrête et la pique tombe
            {
                once: false,
                if: s => s.f.trap === 'A' && !s.f.stop,
                do: s => {
                    const w = s.E.wh, fin = SOUS - w.w + 4;   // x du mur quand le joueur est pile sous la pique
                    w.x = Math.min(fin, w.x + V);
                    if (w.x >= fin) {
                        s.f.stop = 1;
                        drop(s, 2);
                    }
                }
            },
            // Si le joueur fonce lui-même sous la pique pendant le piège A, elle tombe aussi
            {
                once: false,
                if: s => s.f.trap === 'A' && s.p.x >= SOUS - 6,
                do: s => {
                    s.f.stop = 1;
                    drop(s, 2);
                }
            },

            // TOUT DROIT -> mur bas DEVANT, il avance vers la gauche
            {
                if: s => !s.f.trap && s.p.x >= X[2] + 60,
                do: s => {
                    s.f.trap = 'B';
                    Object.assign(s.E.wl, { on: true, x: X[2] + 110 });
                }
            },
            // Il s'arrête quand un joueur collé à lui serait sous la pique, et la pique tombe
            {
                once: false,
                if: s => s.f.trap === 'B' && !s.f.stop,
                do: s => {
                    const w = s.E.wl, fin = SOUS + 22;        // joueur poussé à gauche : p.x = mur.x - 22
                    w.x = Math.max(fin, w.x - V);
                    if (w.x <= fin) { s.f.stop = 1; drop(s, 2); }
                }
            },

            {
                if: s => s.p.x >= X[3] - 40,
                do: s =>
                    drop(s, 3)
            }
        ]
    })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 11
// ══════════════════════════════════════════════════════════════════════
{
// N11 : le portail fuit deux fois, trou + piques camouflées au retour.
const B = '#feb854';
LEVELS[11] = {
    name: 'Niveau 11', start: { x: 120, y: 368 }, bounds: [94, 676], bg: '#996b07',
    build: () => ({
        ents: [
            { id: 'room', k: 'deco', x: 100, y: 300, w: 600, h: 100, c: B },
            { id: 'floor', k: 'floor', x: 100, y: 400, w: 600, h: 1 },
            { id: 'g', k: 'gap', x: 380, y: 400, w: 50, h: 200, c: B, on: false },
            { id: 'a', k: 'spike', x: 250, y: 400, w: 25, h: 10, on: false, d: true },
            { id: 'b', k: 'spike', x: 480, y: 400, w: 25, h: 10, on: true, d: true }],
        portal: { x: 650, y: 370, w: 30, h: 30 },
        rules: [
            {
                once: false,
                if: s => !s.f.ph && s.p.x >= 620,
                do: s => {
                    s.f.ph = 1;
                    s.portal.x = 450;
                }
            },
            {
                once: false,
                if: s => s.f.ph == 1 && s.p.x <= 490,
                do: s => {
                    s.E.b.y = 390;
                }
            },
            {
                once: false,
                if: s => s.f.ph == 2 && s.p.x <= 520,
                do: s => s.E.g.on = true
            },
            {
                once: false,
                if: s => s.f.ph == 2 && s.p.x <= 290,
                do: s => {
                    s.E.a.y = 390;
                }
            },
            {
                once: false,
                if: s => s.f.ph == 2 && s.p.x <= 180,
                do: s => Object.assign(s.E.a, { tx: 180, ty: 390, tk: .5 })
            }
        ],
        onPortal(s) {
            if (s.f.ph == 1) {
                s.f.ph = 2;
                s.portal.x = 150;
                s.E.g.on = false;
                s.E.a.on = true;
                s.E.b.on = true;
                return true;
            }
            return false;
        }
    })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 12
// ══════════════════════════════════════════════════════════════════════
{
// N12 : escalier de 6 marches (25 px). Les marches 2 et 4 disparaissent juste avant qu'on les prenne.
// Les marches 3 et 5 descendent pour rendre le saut possible, puis remontent une fois qu'on est dessus.
// La marche 6 (hauteur fixe) s'allonge jusqu'au portail quand on arrive au bord du gouffre.
const D = '#996b07';
const fx = s => s.p.x + 13;                    // centre des pieds
const on = (s, y) => s.p.g && s.p.y + 32 === y; // posé sur une surface de hauteur y
const move = (s, id, y) => Object.assign(s.E[id], { tx: s.E[id].x, ty: y, tk: .2 });

LEVELS[12] = {
    name: 'Niveau 12', start: { x: 0, y: 368 }, bounds: [-6, 774], bg: '#feb854',
    build: () => ({
        ents: [
            { id: 's0', k: 'solid', x: -100, y: 400, w: 200, h: 200, c: D },
            // mv:1 = surface mobile : le joueur reste posé dessus quand elle monte
            ...[1, 2, 3, 4, 5, 6].map(i => ({ id: 's' + i, k: 'solid', x: 100 + 50 * (i - 1), y: 400 - 25 * i, w: 50, h: 600, c: D, mv: 1 })),
            { id: 'sp', k: 'spike', x: 700, y: 250, w: 25, h: 10, d: true, on: false }
        ],
        portal: { x: 740, y: 220, w: 30, h: 30 },
        rules: [
            // Bord de s1 : s2 disparaît, s3 descend à 350
            {
                if: s => on(s, 375) && fx(s) >= 130,
                do: s => {
                    move(s, 's2', 800);
                    move(s, 's3', 350);
                }
            },
            // Posé sur s3 : elle remonte à 325
            {
                if: s => !s.E.s2.on && s.p.g && fx(s) >= 200 && fx(s) <= 250,
                do: s =>
                    move(s, 's3', 325)
            },

            // Bord de s3 (remontée) : s4 disparaît, s5 descend à 300
            {
                if: s => on(s, 325) && fx(s) >= 230 && fx(s) <= 250,
                do: s => {
                    move(s, 's4', 800);
                    move(s, 's5', 300);
                }
            },
            // Posé sur s5 : elle remonte à 275
            {
                if: s => !s.E.s4.on && s.p.g && fx(s) >= 300 && fx(s) <= 350,
                do: s => move(s, 's5', 275)
            },

            // Bord de s6 : elle s'allonge jusqu'au portail (350 + 420 = 770), même hauteur
            {
                if: s => on(s, 250) && fx(s) >= 385,
                do: s =>
                    Object.assign(s.E.s6, { tw: 420, tk: .15 })
            },
            // Spikes : quand on atteint le bord de x=650, le spike apparaît
            {
                once: false,
                if: s => s.p.x >= 650,
                do: s => {
                    s.E.sp.on = true;
                    if (s.E.sp.y > 240) {
                        s.E.sp.y -= 5
                    }
                }
            }

        ]
    })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 13
// ══════════════════════════════════════════════════════════════════════
{
// N13 : mur qui se lève, boutons cachés, piques, faux portail qui revient à gauche.
const B = '#feb854', BG = '#996b07';
const B1X = 50, B2X = 590, SPX = 70;
const move = (s, id, y, k = .2) => Object.assign(s.E[id], { tx: s.E[id].x, ty: y, tk: k });

// Bouton pressé : h réduit à 8 et le bas reste posé sur le sol (y = 400 -> ty = 392)
const press = (s, id, k = .2) => Object.assign(s.E[id], { h: 8, tx: s.E[id].x, ty: 392, tk: k }); const up = e => e.y <= 392; // bouton sorti du sol
const unpress = (s, id, y, k = .2) => Object.assign(s.E[id], { h: 16, tx: s.E[id].x, ty: y, tk: k });

LEVELS[13] = {
    name: 'Niveau 13', start: { x: 200, y: 368 }, bounds: [0, 676], bg: BG,
    build: () => ({
        ents: [
            { id: 'room', k: 'deco', x: 0, y: 300, w: 700, h: 100, c: B },
            { id: 'floor', k: 'floor', x: 0, y: 400, w: 700, h: 1 },
            // Objets cachés SOUS le sol (y = 400), ils montent avec une animation
            { id: 'wall', k: 'solid', x: 450, y: 400, w: 125, h: 80, c: BG },
            { id: 'b1', k: 'btn', x: B1X, y: 400, w: 16, h: 16, c: '#d22', cp: '#7a1111' },
            { id: 'b2', k: 'btn', x: B2X, y: 400, w: 16, h: 16, c: '#d22', cp: '#7a1111' },
            // Cache : dessiné APRÈS, il masque tout ce qui est sous le sol
            { id: 'cover', k: 'deco', x: 0, y: 400, w: 800, h: 200, c: BG },
            { id: 'sp', k: 'spike', x: SPX, y: 400, w: 25, h: 10, on: false, d: true }],
        portal: { x: 650, y: 370, w: 30, h: 30 },
        rules: [
            // 0 -> 1a : le mur se lève, on est bloqué
            {
                if: s => !s.f.ph && s.p.x >= 420,
                do: s => {
                    s.f.ph = 1;
                    s.b[1] = 426;
                }
            },
            // 1a -> 1b : anime le mur tant qu'il n'est pas en haut
            {
                once: false,
                if: s => s.f.ph === 1 && s.E.wall.y > 320,
                do: s => {
                    s.E.wall.y = Math.max(320, s.E.wall.y - 5);
                }
            },
            // 1b -> 2 : collé à gauche, le bouton 1 sort
            {
                if: s => s.f.ph === 1 && s.p.x <= s.b[0] + 2,
                do: s => {
                    s.f.ph = 2;
                    move(s, 'b1', 384);
                }
            },
            // 2 -> 3 : appui sur le bouton 1, le bouton 2 sort après le mur
            {
                if: s => s.f.ph === 2 && up(s.E.b1) && s.hit(s.E.b1),
                do: s => {
                    s.f.ph = 3;
                    press(s, 'b1');
                    move(s, 'b2', 384);
                }
            },
            // 3 -> 4 : collé au mur, le bouton 1 se RÉARME (il ressort, on peut re-peser dessus)
            {
                if: s => s.f.ph === 3 && s.p.x >= 424,
                do: s => {
                    s.f.ph = 4;
                    unpress(s, 'b1', 384);
                }
            },
            // 4 : en revenant (détection x = 95), les piques surgissent devant le bouton
            {
                once: false,
                if: s => s.f.ph === 4 && s.p.x <= 95,
                do: s => {
                    s.E.sp.on = true;
                    if (s.E.sp.y > 390)
                        s.E.sp.y -= 5;
                }
            },
            // 4 -> 5a : 2e appui sur le bouton 1, le mur se baisse
            {
                if: s => s.f.ph === 4 && up(s.E.b1) && s.hit(s.E.b1),
                do: s => {
                    s.f.ph = 5;
                    s.b[1] = 676;
                    press(s, 'b1');
                }
            },
            // 5a -> 5b : le mur redescend
            {
                once: false,
                if: s => s.f.ph === 5 && s.E.wall.y < 400,
                do: s => {
                    s.E.wall.y = Math.min(400, s.E.wall.y + 5);
                }
            },
            // 5b : le bouton 2 tue
            {
                once: false,
                if: s => s.f.ph === 5 && up(s.E.b2) && s.hit(s.E.b2),
                do: s =>
                    s.die()
            },
            // 6 : le portail s'enfonce dans le sol (masqué par le clip à y = 400)
            {
                once: false,
                if: s => s.f.ph === 6 && s.portal.y < 400,
                do: s =>
                    s.portal.y += 2
            },
            // 6 -> 7 : le bouton 2 renvoie le portail tout à gauche, derrière les piques
            {
                if: s => s.f.ph === 6 && s.hit(s.E.b2),
                do: s => {
                    s.f.ph = 7;
                    press(s, 'b2');
                    Object.assign(s.portal, { x: 15, y: 400 });
                }
            },
            {
                once: false,
                if: s => s.f.ph === 7 && s.portal.y > 370,
                do: s =>
                    s.portal.y -= 2
            }],
        // Le portail ne compte qu'en phase 7. En phase 5, le toucher le fait descendre.
        onPortal(s) {
            if (s.f.ph === 7) return false;
            if (s.f.ph === 5) s.f.ph = 6;
            return true;
        }
    })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 14
// ══════════════════════════════════════════════════════════════════════
{
// N14 : « Le Pont de la confiance ».
// Un seul vide, une seule plateforme mobile pilotée à la main (vitesse constante en px/frame). Phases :
//  1 : on monte sur la plateforme -> elle descend lentement.
//  2 : elle est trop basse, le saut vers la droite est impossible (faux piège).
//  3 : attente 2 s -> elle remonte vite au-dessus du sol d'arrivée, il faut sauter au bon moment.
//  4 : elle redescend ; si on est toujours dessus, on recommence.
//  5 : à l'atterrissage sur le sol d'arrivée, le sol se creuse juste avant le portail.
const D = '#996b07';
const BG = '#feb854';
const fx = s => s.p.x + 13;                      // centre des pieds
const TOP = 310, BOT = 590;                      // hauteurs min / max de la plateforme
// Le joueur est sur la plateforme (tolérance 6 px, car elle bouge à chaque frame)
const onLift = s => s.p.g && Math.abs(s.p.y + 32 - s.E.lift.y) <= 6 && fx(s) >= 150 && fx(s) <= 250;

LEVELS[14] = {
    name: 'Niveau 14', start: { x: 0, y: 368 }, bounds: [-6, 774], bg: BG,
    build: () => ({
        ents: [
            // Sol de départ (haut à y = 400)
            { id: 's0', k: 'solid', x: -100, y: 400, w: 200, h: 200, c: D },
            // Plateforme mobile, légèrement plus haute que le sol de départ (mv:1 = le joueur est porté)
            { id: 'lift', k: 'solid', x: 150, y: 385, w: 100, h: 20, c: D, mv: 1 },
            // Sol d'arrivée en 2 blocs : s1 jusqu'au piège, s2 après (le vide entre les deux est créé par le piège)
            { id: 's1', k: 'solid', x: 340, y: 400, w: 360, h: 200, c: D },
            { id: 's2', k: 'solid', x: 730, y: 400, w: 70, h: 200, c: D },
            // Pont camouflé : même couleur que le sol, comble le futur trou (il disparaît au déclenchement)
            { id: 'br', k: 'solid', x: 700, y: 400, w: 30, h: 200, c: D, on: true },
        ],
        portal: { x: 760, y: 370, w: 30, h: 30 },
        rules: [
            // 0 -> 1 : le joueur se pose sur la plateforme, la descente commence
            {
                if: s => !s.f.ph && onLift(s),
                do: s =>
                    s.f.ph = 1
            },
            // Mouvement : appliqué à chaque frame selon la phase (vitesse constante)
            {
                once: false,
                if: s => s.f.ph >= 1 && s.f.ph <= 4,
                do: s => {
                    const L = s.E.lift, ph = s.f.ph;
                    if (ph === 1)
                        L.y = Math.min(BOT, L.y + .5);          // descente lente
                    if (ph === 3)
                        L.y = Math.max(TOP, L.y - 2);           // remontée rapide
                    if (ph === 4)
                        L.y = Math.min(BOT, L.y + 1);           // redescente moyenne
                    // Transitions de phase
                    if (ph === 1 && L.y >= BOT) {
                        s.f.ph = 2;
                        s.f.t2 = s.t;
                    }              // 1 -> 2 : tout en bas
                    if (ph === 2 && s.t - s.f.t2 >= 120)
                        s.f.ph = 3;                        // 2 -> 3 : 2 s d'attente
                    if (ph === 3 && L.y <= TOP)
                        s.f.ph = 4;                                 // 3 -> 4 : tout en haut
                    if (ph === 4 && L.y >= BOT) {
                        s.f.ph = 2;
                        s.f.t2 = s.t;
                    }               // 4 -> 2 : nouveau cycle
                }
            },
            // 5 : atterrissage sur le sol d'arrivée (quelle que soit la phase) -> le pont camouflé disparaît
            {
                if: s => s.p.x >= 650,
                do: s => {
                    s.f.ph = 5;
                    s.E.br.on = false;
                    s.E.br.c = BG;
                }
            }
        ]
    })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 15
// ══════════════════════════════════════════════════════════════════════
{
// N15 : "Trois portails". Les 2 leurres sont inoffensifs : ce sont les pièges autour qui tuent.
// f1 : y tenir = fuite + piques de plafond derriÚre. f2 : trou invisible devant + sol piégé en revenant.
const B = '#feb854';
const BG = '#996b07';
const SOL = 400;

const fx = s => s.p.x + 13; // centre des pieds
const each = (s, f) => [0, 1, 2, 3].forEach(i => f(s.E['ce' + i]));

LEVELS[15] = {
    name: 'Niveau 15', start: { x: 120, y: 368 }, bounds: [94, 676], bg: BG,
    build: () => ({
        ents: [
            { id: 'room', k: 'deco', x: 100, y: 300, w: 600, h: 100, c: B },
            { id: 'floor', k: 'floor', x: 100, y: SOL, w: 600, h: 1 },

            // Zone 1 : piques camouflées dans le sol, juste AVANT le leurre 1
            { id: 'sp1', k: 'spike', x: 215, y: SOL, w: 25, h: 10, on: false, d: true },
            // Zone 2 : piques de plafond derrière soi quand on atteint le leurre 1
            ...[150, 175, 200, 225].map((x, i) => ({ id: 'ce' + i, k: 'spike', x, y: 300, w: 25, h: 10, on: false, d: true, r: 2 })),
            { id: 'g_ce', k: 'solid', x: 150, y: 0, w: 100, h: 300, c: B, on: true },
            { id: 'w_ce', k: 'solid', x: 150, y: 0, w: 100, h: 300, c: BG, on: true },
            // Zone 3 : trou invisible AVANT le leurre 2, piques cachées juste aprÚs
            { id: 'g', k: 'gap', x: 400, y: SOL, w: 50, h: 200, c: B, on: false },
            { id: 'sp2', k: 'spike', x: 470, y: SOL, w: 25, h: 10, on: false, d: true },
            // Piques de retour : surgissent sous les pieds si on retourne vers f1
            { id: 'sp3', k: 'spike', x: 330, y: SOL, w: 25, h: 10, on: false, d: true },

            // Leurres : AUCUN effet au contact, juste décor
            { id: 'f1', k: 'fake', x: 250, y: 370, w: 30, h: 30 },
            { id: 'f2', k: 'fake', x: 520, y: 370, w: 30, h: 30 }],
        portal: { x: 650, y: 370, w: 30, h: 30 },
        rules: [
            // A. En approchant du leurre 1 (x>=185), des piques sortent DEVANT lui
            //    -> il faut sauter. (pas de contact avec f1 nécessaire)
            {
                if: s => fx(s) >= 195,
                do: s => {
                    s.E.sp1.on = true;
                    s.f.a = 1;
                }
            },
            {
                once: false,
                if: s => s.f.a && s.E.sp1.y > 390,
                do: s => {
                    s.E.sp1.y = Math.max(390, s.E.sp1.y - 5);
                }
            },

            // B. En ARRIVANT sur le leurre 1 : le leurre "fuit" de 80px à droite
            //    et des piques de plafond tombent derrière (impossible de reculer)
            {
                if: s => s.hit(s.E.f1),
                do: s => {
                    s.f.b = 1;
                    each(s, e => e.on = true);
                    s.b[0] = 235;
                }
            },
            {
                once: false,
                if: s => s.f.b && s.E.f1.x < 330,
                do: s => {
                    s.E.f1.x += 3;
                }
            },
            {
                once: false,
                if: s => s.f.b && s.E.ce0.y < 700,
                do: s => {
                    each(s, e => e.y = Math.min(700, e.y + 6));
                    s.E.w_ce.y += 6
                }
            },

            // C. Dépassé x=380 : le trou invisible apparaît juste devant (à sauter à l'aveugle)
            {
                if: s => fx(s) >= 370,
                do: s => {
                    s.E.g.on = true; s.f.c = 1;
                }
            },

            // D. PASSÉ le trou (x>=455) : des piques apparaissent juste aprÚs l'atterrissage
            //    (le joueur saute trop long et retombe dessus)
            {
                if: s => s.f.c && fx(s) >= 455,
                do: s => {
                    s.E.sp2.on = true; s.f.d = 1;
                }
            },
            {
                once: false,
                if: s => s.f.d && s.E.sp2.y > 390,
                do: s => {
                    s.E.sp2.y = Math.max(390, s.E.sp2.y - 8);
                }
            },

            // E. Arrivé sur le leurre 2 : il disparaît et la vraie sortie se dévoile
            //    + le sol derriÚre s'effondre (plus de retour possible)
            {
                if: s => s.hit(s.E.f2),
                do: s => {
                    s.f.e = 1;
                    s.E.f2.on = false;
                    s.b[0] = 505;
                }
            }
        ]
    })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 16
// ══════════════════════════════════════════════════════════════════════
{
// N16 : « Saut de la foi ». Vide mortel, îlots qui surgissent à l'approche, avec des pièges.
//  i0 : apparaît normalement (apprentissage).
//  i1 : apparaît plus haut que prévu -> sauter trop tôt fait passer dessous.
//  i2 : s'effondre dès qu'on pose le pied, un îlot de secours (i2b) surgit plus bas.
//  i3 : faux îlot visible mais traversable (décor), le vrai (i3r) est invisible jusqu'à 25 px, plus haut.
const D = '#996b07';
const fx = s => s.p.x + 13;                       // centre des pieds
const foot = s => s.p.y + 32;                     // hauteur des pieds
// Fait surgir un îlot : il monte depuis le bas vers (y) avec une animation
const rise = (s, id, y, k = .15) => { const e = s.E[id]; e.on = true; Object.assign(e, { tx: e.x, ty: y, tk: k }); };
// Le joueur est posé sur un îlot (tolérance 4 px)
const stand = (s, id) => { const e = s.E[id]; return s.p.g && Math.abs(foot(s) - e.y) <= 4 && fx(s) >= e.x && fx(s) <= e.x + e.w; };
const move = (s, id, y, k = .2) => Object.assign(s.E[id], { tx: s.E[id].x, ty: y, tk: k });

LEVELS[16] = {
    name: 'Niveau 16', start: { x: 0, y: 368 }, bounds: [-6, 774], bg: '#feb854',
    build: () => ({
        ents: [
            { id: 's0', k: 'solid', x: -100, y: 400, w: 200, h: 200, c: D },
            // Îlots : ils démarrent 80 px plus bas (cachés), puis montent à l'approche (mv:1 = le joueur est porté)
            { id: 'i0', k: 'solid', x: 170, y: 480, w: 60, h: 20, c: D, on: false, mv: 1 },
            { id: 'i1', k: 'solid', x: 280, y: 480, w: 60, h: 20, c: D, on: false, mv: 1 },
            { id: 'i2', k: 'solid', x: 390, y: 480, w: 60, h: 20, c: D, on: false, mv: 1 },
            { id: 'i2b', k: 'solid', x: 460, y: 520, w: 60, h: 20, c: D, on: false, mv: 1 },
            // Faux îlot (décor seulement : on peut le traverser) et vrai îlot caché
            { id: 'i3', k: 'deco', x: 560, y: 400, w: 60, h: 20, c: D },
            { id: 'i3r', k: 'solid', x: 560, y: 520, w: 60, h: 20, c: D, on: false, mv: 1 },
            { id: 's9', k: 'solid', x: 680, y: 400, w: 120, h: 200, c: D }],
        portal: { x: 760, y: 370, w: 30, h: 30 },
        rules: [
            // i0 : apparaît à 40 px, hauteur normale
            {
                if: s => fx(s) >= 140,
                do: s =>
                    rise(s, 'i0', 410)
            },
            // i1 : apparaît plus haut que prévu (370 au lieu de ~400)
            {
                if: s => fx(s) >= 260,
                do: s =>
                    rise(s, 'i1', 370)
            },
            // i2 : apparaît à 40 px, hauteur basse
            {
                if: s => fx(s) >= 380,
                do: s =>
                    rise(s, 'i2', 425)
            },
            // i2 : s'effondre dès qu'on pose le pied dessus, i2b surgit plus loin et plus bas
            {
                if: s => s.E.i2.on && stand(s, 'i2'),
                do: s => {
                    move(s, 'i2', 700, .3);
                    rise(s, 'i2b', 400, .25);
                }
            },
            // i3r : le vrai îlot surgit seulement à 25 px, plus haut que le faux
            {
                if: s => fx(s) >= 565,
                do: s =>
                    rise(s, 'i3r', 375, .3)
            }
        ]
    })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 17
// ══════════════════════════════════════════════════════════════════════
{
// N17 : « La Lave montante ». Niveau vertical, un seul îlot suivant visible à la fois.
const D = '#996b07';
const fx = s => s.p.x + 13;
const foot = s => s.p.y + 32;
const PW = 80, PH = 16;
const PL = [[120, 470], [240, 440], [360, 410], [240, 380], [120, 350], [240, 320], [360, 290]];
const move = (s, id, y, k = .2) => Object.assign(s.E[id], { tx: s.E[id].x, ty: y, tk: k });
const onI = (s, i) => s.p.g && Math.abs(foot(s) - PL[i][1]) <= 4 && fx(s) >= PL[i][0] && fx(s) <= PL[i][0] + PW;

LEVELS[17] = {
    name: 'Niveau 17',
    start: { x: 20, y: 468 },
    bounds: [-6, 774],
    bg: '#feb854',
    build: () => ({
        ents: [
            { id: 'f', k: 'solid', x: -100, y: 500, w: 180, h: 100, c: D },
            ...PL.map((a, i) => ({ id: 'p' + i, k: 'solid', x: a[0], y: a[1], w: PW, h: PH, c: D, on: i === 0 })),
            ...Array.from({ length: 32 }, (_, i) => ({ id: 'l' + i, k: 'spike', x: i * 25, y: 590, w: 25, h: 10, d: true })),
            { id: 'ring', k: 'solid', x: 0, y: 599, w: 800, h: 600, c: D }
        ],
        portal: { x: PL[6][0] + 25, y: PL[6][1] - 30, w: 30, h: 30 },
        rules: [
            {
                once: false,
                if: s => s.f.lava,
                do: s => {
                    for (let i = 0; i < 32; i++) s.E['l' + i].y -= .6;
                    s.E.ring.y -= .6;
                }
            },
            {
                if: s => fx(s) >= 70,
                do: s => {
                    s.f.lava = 1;
                }
            },
            {
                if: s => fx(s) >= 70,
                do: s => {
                    s.E.p1.on = true;
                }
            },
            {
                if: s => onI(s, 1),
                do: s => {
                    s.E.p2.on = true;
                    s.E.p0.on = false;
                }
            },
            {
                if: s => onI(s, 2),
                do: s => {
                    s.E.p3.on = true;
                    s.E.p1.on = false;
                }
            },
            {
                if: s => onI(s, 3),
                do: s => {
                    s.E.p4.on = true;
                    s.E.p2.on = false;
                    s.f.t3 = s.t;
                }
            },
            {
                if: s => s.f.t3 !== undefined && s.t - s.f.t3 >= 18,
                do: s => {
                    s.E.p3.on = false;
                }
            },
            {
                if: s => onI(s, 4),
                do: s => {
                    s.E.p5.on = true;
                }
            },
            {
                if: s => onI(s, 5),
                do: s => {
                    s.E.p6.on = true;
                    s.E.p4.on = false;
                }
            }
        ]
    })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 18
// ══════════════════════════════════════════════════════════════════════
{
// N18 : à x>=300, gauche/droite inversés 4 s (fond modifié via bg dynamique), juste avant un trou.
const B = '#feb854';
LEVELS[18] = {
    name: 'Niveau 18', start: { x: 120, y: 368 }, bounds: [94, 676], bg: '#996b07',
    build: () => ({
        ents: [
            { id: 'room', k: 'deco', x: 100, y: 300, w: 600, h: 100, c: B },
            { id: 'floor', k: 'floor', x: 100, y: 400, w: 600, h: 1 },
            { id: 'g', k: 'gap', x: 400, y: 400, w: 50, h: 200, c: B, on: false },
            { id: 'a', k: 'spike', x: 500, y: 390, w: 25, h: 10, on: false, d: true },
            { id: 'b', k: 'spike', x: 560, y: 390, w: 25, h: 10, on: false, d: true }],
        portal: { x: 650, y: 370, w: 30, h: 30 },
        rules: [
            {
                if: s => s.p.x >= 300,
                do: s => {
                    s.f.inv = 1;
                    s.f.t0 = s.t;
                    s.E.g.on = true;
                }
            },
            {
                //if: s => s.f.t0 !== undefined && s.t - s.f.t0 >= 240,
                if: s => s.p.x >= 425,
                do: s => {
                    s.f.inv = 0;
                    s.E.a.on = true;
                }
            },
            {
                if: s => s.p.x >= 540,
                do: s => {
                    s.E.b.on = true;
                }
            }
        ]
    })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 19
// ══════════════════════════════════════════════════════════════════════
{
// N19 : 3 presses (blocs + piques dessous) en cycle ; la 3e est fausse, le sol derrière s'effondre.
const D = '#996b07';
const B = '#feb854';
const X = [220, 380, 540];
const fx = s => s.p.x + 13;

LEVELS[19] = {
    name: 'Niveau 19',
    start: { x: 120, y: 368 },
    bounds: [94, 676],
    bg: D,
    build: () => ({
        ents: [
            { id: 'room', k: 'deco', x: 100, y: 250, w: 600, h: 150, c: B },
            { id: 'floor', k: 'floor', x: 100, y: 400, w: 600, h: 1 },
            { id: 'g', k: 'gap', x: 600, y: 400, w: 60, h: 200, c: B, on: false },
            ...X.flatMap((x, i) => [
                { id: 'b' + i, k: 'deco', x, y: 0, w: 40, h: 250, c: D, state: "down" },
                { id: 's' + i + '_a', k: 'spike', x: x, y: 250, w: 20, h: 10, d: true, on: true, r: 2 },
                { id: 's' + i + '_b', k: 'spike', x: x + 20, y: 250, w: 20, h: 10, d: true, on: true, r: 2 }
            ])
        ],
        portal: { x: 670, y: 370, w: 30, h: 30 },
        rules: [
            // Pour toutes les presses : cycle perpétuel (haut/bas)
            {
                once: false,
                if: s => !s.f.p2stop,
                do: s => {
                    [0, 1, 2].forEach(i => {
                        const B = s.E['b' + i];
                        const SA = s.E['s' + i + '_a'];
                        const SB = s.E['s' + i + '_b'];

                        if (B.state == "down" && B.y < 140) {
                            if (B.id == "b0") {
                                B.y += 1;
                                SA.y += 1;
                                SB.y += 1;
                            }
                            else if (B.id == "b1") {
                                B.y += 2;
                                SA.y += 2;
                                SB.y += 2;
                            }
                            else {
                                B.y += 10;
                                SA.y += 10;
                                SB.y += 10;
                            }
                        }
                        else if (B.state == "down" && B.y >= 140) {
                            B.state = "up";
                        }
                        else if (B.state == "up" && B.y > 0) {
                            if (B.id == "b0") {
                                B.y -= 1;
                                SA.y -= 1;
                                SB.y -= 1;
                            }
                            else if (B.id == "b1") {
                                B.y -= 2;
                                SA.y -= 2;
                                SB.y -= 2;
                            }
                            else {
                                B.y -= 10;
                                SA.y -= 10;
                                SB.y -= 10;
                            }
                        }
                        else if (B.state == "up" && B.y == 0) {
                            B.state = "down";
                        }
                    });
                }
            },
            // Presse 2 : s'arrête quand le joueur est dessous
            {
                once: false,
                if: s => !s.f.p2stop,
                do: s => {
                    const B2 = s.E['b2'];

                    if (B2.state == "stop") {
                        return;
                    }

                    if (s.p.x >= B2.x) {
                        B2.state = "stop";
                    }

                }
            },
            // Quand le joueur approche du trou, il s'ouvre
            {
                if: s => fx(s) >= 580,
                do: s => {
                    s.E.g.on = true;
                }
            }
        ]
    })
};
}

// ══════════════════════════════════════════════════════════════════════
// NIVEAU 20
// ══════════════════════════════════════════════════════════════════════
{
// N20 : « La Fuite » - Finale
// PHASE 1 : Faux portail f1 (x=650), pique sp_f1 dessous qui apparaît puis s'enlève. Toucher f1 -> PHASE 2
// PHASE 2 : Faux portail f2 (x=750). En approchant, sa pique glisse vers nous. La sauter, toucher f2 -> PHASE 3
// PHASE 3 : Leurre en x=200. La presse s'écrase, le sol s'effondre. Bouton 1 (x=520) -> PHASE 4
// PHASE 4 : La presse remonte. A l'approche du leurre, il saute en x=480 -> PHASE 5
// PHASE 5 : Presse en cycle. Bouton 2 (x=130) = PIÈGE : fige la presse mais condamne le final
// PHASE 6 : Le leurre, posé sur sa plateforme, vole au-dessus du trou. La plateforme se rétracte, il tombe.
// FINAL   : Sauter dans le vide -> sol en y=590 + vrai portail -> le sol remonte (sauf si bouton 2 utilisé)

const D = '#996b07';   // Brun foncé
const B = '#feb854';   // Beige clair
const R = '#d22';      // Rouge (boutons)
const GP = '#7a1111';  // Rouge foncé (bouton enfoncé)

const PX = 320;                  // X de la presse
const PMAX = 200;                // Descente max de la presse
const C = [0, 1, 2, 3, 4, 5];    // 6 piques sous la presse
const LOW = 590;                 // Sol secret dans le trou
const FPW = 40;                  // Largeur de la plateforme du leurre

const fx = s => s.p.x + 13;      // Centre des pieds du joueur

// Collision joueur (26x32) / entité active
const hit = (s, e) => e.on !== false
    && s.p.x < e.x + e.w && s.p.x + 26 > e.x
    && s.p.y < e.y + e.h && s.p.y + 32 > e.y;

// Rapproche v de target sans la dépasser
const step = (v, target, sp) => v < target ? Math.min(v + sp, target) : Math.max(v - sp, target);

// Place la presse : le mur et les piques suivent le même offset
const press = (s, py) => {
    s.f.py = py;
    s.E.pb.y = py;
    C.forEach(i => s.E['c' + i].y = 200 + py);
};

// Boutons
const onBtn = (s, e) => e.on !== false && s.p.g && fx(s) >= e.x && fx(s) <= e.x + e.w;
const pushBtn = e => Object.assign(e, { y: 392, h: 8, c: GP });

// Déplace sol secret + vrai portail ensemble
const moveLow = (s, dy) => {
    s.E.low.y += dy;
    s.portal.y += dy;
    s.clip = s.E.low.y + 10;          // le clip suit le sol
};

LEVELS[20] = {
    name: 'Niveau 20',
    start: { x: 120, y: 368 },
    bounds: [94, 900],
    bg: D,
    build: () => ({
        ents: [
            // === DÉCOR PRINCIPAL ===
            { id: 'room', k: 'deco', x: 100, y: 200, w: 800, h: 200, c: B },
            { id: 'floor', k: 'floor', x: 100, y: 400, w: 800, h: 1 },

            // === PHASE 1 ===
            { id: 'sp1_a', k: 'spike', x: 200, y: 390, w: 25, h: 10, d: true, on: true },
            { id: 'sp1_b', k: 'spike', x: 212, y: 390, w: 25, h: 10, d: true, on: true },
            { id: 'f1', k: 'fake', x: 650, y: 370, w: 30, h: 30 },
            { id: 'sp_f1', k: 'spike', x: 653, y: 390, w: 25, h: 10, d: true, on: false },

            // === PHASE 2 ===
            { id: 'f2', k: 'fake', x: 750, y: 370, w: 30, h: 30, on: false },
            { id: 'sp_f2', k: 'spike', x: 753, y: 390, w: 25, h: 10, d: true, on: false },

            // === PHASES 3-6 : leurre + sa plateforme ===
            { id: 'fpp', k: 'deco', x: 195, y: 400, w: FPW, h: 6, c: D, on: false },
            { id: 'fp', k: 'fake', x: 200, y: 370, w: 30, h: 30, on: false },

            // === PRESSE ===
            { id: 'pb', k: 'solid', x: PX, y: 0, w: 150, h: 200, c: D, state: 'down' },
            ...C.map(i => ({ id: 'c' + i, k: 'spike', x: PX + 25 * i, y: 200, w: 25, h: 10, d: true, on: true, r: 2 })),

            // === Sol qui s'effondre ===
            { id: 'gc', k: 'gap', x: 860, y: 400, w: 40, h: 200, c: B, on: false },

            // === Boutons ===
            { id: 'btn1', k: 'btn', x: 520, y: 384, w: 16, h: 16, c: R, on: false },
            { id: 'btn2', k: 'btn', x: 130, y: 384, w: 16, h: 16, c: R, on: false },

            // === Remplace visuellement le gap quand il est désactivé (garde le trou beige) ===
            { id: 'hole', k: 'deco', x: 600, y: 400, w: 300, h: 200, c: B, on: false },
            // === Sol secret : brun (comme le sol), visible sur le trou beige ===
            { id: 'low', k: 'solid', x: 600, y: LOW, w: 300, h: 20, c: D, on: false }

        ],
        portal: { x: -100, y: -100, w: 30, h: 30 },  // Vrai portail caché
        rules: [
            // ============================================================
            // PHASE 1 (identique)
            // ============================================================
            {
                if: s => fx(s) >= 200,
                do: s => {
                    if (!s.f.ph1_triggered) {
                        s.f.ph1_triggered = 1;
                        s.f.ph = 1;
                    }
                }
            },
            {
                if: s => s.p.x >= 600,
                do: s => s.E.sp_f1.on = true
            },
            {
                if: s => s.p.x >= 640,
                do: s => {
                    s.E.sp_f1.on = false;
                    s.E.f2.on = true;

                    // Inverser les commandes
                    s.f.inv = 1;
                }
            },
            {
                if: s => s.f.ph == 1 && hit(s, s.E.f1),
                do: s => {
                    s.E.f1.on = false;
                    s.E.sp_f2.on = true;
                    s.f.ph = 2;
                }
            },

            // ============================================================
            // PHASE 2
            // ============================================================
            {
                if: s => s.f.ph == 2 && fx(s) >= 690,
                do: s => s.f.slide = 1
            },
            {
                once: false,
                if: s => s.f.slide && s.E.sp_f2.x > 600,
                do: s => s.E.sp_f2.x = step(s.E.sp_f2.x, 600, 4)
            },
            {
                if: s => s.f.ph == 2 && hit(s, s.E.f2),
                do: s => {
                    s.f.ph = 3;
                    s.E.f2.on = false;
                    s.E.sp_f2.on = false;
                    s.E.sp1_a.on = false;
                    s.E.sp1_b.on = false;
                    s.E.fp.on = true;
                    s.E.gc.on = true;
                    s.E.btn1.on = true;
                }
            },

            // ============================================================
            // PHASE 3
            // ============================================================
            {
                once: false,
                if: s => s.f.ph == 3,
                do: s => press(s, step(s.f.py || 0, PMAX, 6))
            },
            {
                once: false,
                if: s => s.E.gc.on && s.E.gc.x > 600,
                do: s => {
                    s.E.gc.x -= 2;
                    s.E.gc.w += 2;
                }
            },
            {
                if: s => s.f.ph == 3 && onBtn(s, s.E.btn1),
                do: s => {
                    s.f.ph = 4;
                    pushBtn(s.E.btn1);
                }
            },

            // ============================================================
            // PHASE 4
            // ============================================================
            {
                once: false,
                if: s => s.f.ph == 4,
                do: s => press(s, step(s.f.py, 0, 4))
            },
            {
                if: s => s.f.ph == 4 && fx(s) <= 260,
                do: s => {
                    s.f.ph = 5;
                    s.E.fp.x = 480;
                    s.E.fpp.on = true;      // Le leurre a maintenant sa plateforme
                    s.E.pb.state = 'down';
                    s.E.btn2.on = true;
                }
            },

            // ============================================================
            // PHASE 5 : presse en cycle, bouton 2 = piège
            // ============================================================
            {
                once: false,
                if: s => s.f.ph >= 5 && !s.f.stop,
                do: s => {
                    const P = s.E.pb;
                    if (P.state == 'down' && s.f.py >= PMAX) P.state = 'up';
                    else if (P.state == 'up' && s.f.py <= 0) P.state = 'down';
                    press(s, step(s.f.py, P.state == 'down' ? PMAX : 0, 3));
                }
            },
            // Bouton 2 : fige la presse... et condamne le final
            {
                if: s => s.f.ph >= 5 && onBtn(s, s.E.btn2),
                do: s => {
                    s.f.stop = 1;
                    pushBtn(s.E.btn2);
                }
            },
            {
                if: s => s.f.ph == 5 && fx(s) >= 300,
                do: s => s.f.ph = 6
            },

            // ============================================================
            // PLATEFORME DU LEURRE : toujours sous lui (tant qu'elle existe)
            // ============================================================
            {
                once: false,
                if: s => s.E.fpp.on && !s.f.retract,
                do: s => {
                    s.E.fpp.x = s.E.fp.x + 15 - FPW / 2;
                    s.E.fpp.y = s.E.fp.y + 30;
                }
            },

            // ============================================================
            // PHASE 6 : vol au-dessus du trou
            // ============================================================
            {
                once: false,
                if: s => s.f.ph == 6 && !s.f.retract,
                do: s => {
                    s.E.fp.x = step(s.E.fp.x, 700, 2);
                    s.E.fp.y = step(s.E.fp.y, 330, 1);
                }
            },
            // Le joueur arrive au bord -> la plateforme se rétracte
            {
                if: s => s.f.ph == 6 && fx(s) >= 560,
                do: s => s.f.retract = 1
            },
            {
                once: false,
                if: s => s.f.retract && s.E.fpp.on,
                do: s => {
                    s.E.fpp.w -= 2;
                    s.E.fpp.x += 1;              // Rétractation centrée
                    if (s.E.fpp.w <= 0) {
                        s.E.fpp.on = false;
                        s.f.fall = 1;
                    }
                }
            },
            // Plus de plateforme -> le leurre tombe jusqu'à y=600
            {
                once: false,
                if: s => s.f.fall && s.E.fp.on,
                do: s => {
                    s.E.fp.y += 5;
                    if (s.E.fp.y >= 600) s.E.fp.on = false;
                }
            },

            // ============================================================
            // FINAL : sauter dans le vide
            // ============================================================
            // Dès que le joueur passe sous le niveau du sol dans le trou -> sol secret + vrai portail
            {
                if: s => s.f.fall && s.E.fp.on === false && s.p.y > 500 && fx(s) >= 600,
                do: s => {
                    s.f.inv = 0;
                    s.E.hole.x = s.E.gc.x;
                    s.E.hole.w = s.E.gc.w;
                    s.E.hole.on = true;
                    s.E.gc.on = false;
                    s.p.fall = false;
                    s.E.low.on = true;
                    s.clip = LOW + 10;
                    s.portal.x = 750;
                    s.portal.y = LOW - 30;
                }
            },
            // Le joueur se pose sur le sol secret
            {
                if: s => s.E.low.on && s.p.g && s.p.y + 32 >= s.E.low.y - 2,
                do: s => {
                    s.f.landed = 1
                }
            },
            // Chemin normal : le sol et le portail remontent jusqu'à y=400
            {
                once: false,
                if: s => s.f.landed && !s.f.stop && s.E.low.y > 400,
                do: s => {
                    moveLow(s, -1)
                }
            },
            // Bouton 2 utilisé : le sol s'enfonce avec le portail -> mort
            {
                once: false,
                if: s => s.f.landed && s.f.stop && s.E.low.on,
                do: s => {
                    moveLow(s, 3);
                    if (s.E.low.y >= 720) {
                        s.E.low.on = false;
                        s.portal.x = -100;
                        s.portal.y = -100;
                    }
                    if (s.p.x >= 700) {
                        s.portal.on = false;
                    }
                }
            }
        ]
    })
};
}
