// Cosmétiques : catalogue, effets visuels (particules, bordures) et interface de la boutique. Aucun effet sur le gameplay.
const TAU = Math.PI * 2;
const C = (h) => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255];
const rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[(Math.random() * a.length) | 0];
const hue = (h) => { const k = (n) => (n + h * 6) % 6, f = (n) => 1 - Math.max(0, Math.min(k(n), 4 - k(n), 1)); return [f(5), f(3), f(1)]; };

export const RARITY = {
    common: { n: 'Commun', p: 250, c: '#a7b4c8' }, rare: { n: 'Rare', p: 600, c: '#3d9bff' }, epic: { n: 'Épique', p: 1400, c: '#b45cff' },
    legendary: { n: 'Légendaire', p: 3000, c: '#ffb020' }, mythic: { n: 'Mythique', p: 6000, c: '#ff3d7f' },
};
export const CATS = [
    { id: 'skin', n: 'Trous', s: 'Apparence' }, { id: 'border', n: 'Bordures', s: 'Bordure' }, { id: 'trail', n: 'Traînées', s: 'Traînée' },
    { id: 'absorb', n: 'Absorption', s: 'Absorption' }, { id: 'level', n: 'Niveau', s: 'Montée de niveau' }, { id: 'victory', n: 'Victoire', s: 'Victoire' },
];
export const DEFAULTS = { skin: 'void', border: 'classic', trail: 'none', absorb: 'puff', level: 'wave', victory: 'confetti' };
const S = (id, n, d, r, pat, c1, c2, c3, spd = 1, x = {}) => ({ id, cat: 'skin', n, d, r, def: { pat, c1: C(c1), c2: C(c2), c3: C(c3), spd, glow: x.glow ?? 1, rim: C(x.rim ?? c2) }, ...x });
const B = (id, n, d, r, st, c1, c2, x = {}) => ({ id, cat: 'border', n, d, r, def: { st, c1: c1 == null ? null : C(c1), c2: c2 == null ? null : C(c2), w: x.w ?? .55, em: x.em || null }, ...x });
const T = (id, n, d, r, def, x = {}) => ({ id, cat: 'trail', n, d, r, def, ...x });
const A = (id, n, d, r, def, x = {}) => ({ id, cat: 'absorb', n, d, r, def, ...x });
const L = (id, n, d, r, def, x = {}) => ({ id, cat: 'level', n, d, r, def, ...x });
const V = (id, n, d, r, def, x = {}) => ({ id, cat: 'victory', n, d, r, def, ...x });

export const ITEMS = [
    S('void', 'Trou noir', 'Le classique : un gouffre sombre et silencieux.', 'common', 0, 0x4a4a66, 0xc8d0ff, 0x000000, 1, { free: 1, rim: 0xb9c3ff }),
    S('violet', 'Vortex violet', 'Des spirales violettes qui aspirent tout.', 'common', 1, 0x4b1fb8, 0xb07cff, 0x000000, 1),
    S('toxic', 'Vert toxique', 'Une soupe radioactive qui bouillonne.', 'common', 4, 0x1f6f1a, 0xa6ff3d, 0x000000, 1),
    S('hypno', 'Hypnose', 'Une spirale noire et blanche qui donne le tournis.', 'common', 15, 0x111111, 0xf4f4f4, 0x000000, 1.2, { rim: 0xffffff }),
    S('honey', 'Ruche', 'Des alvéoles dorées gorgées de miel.', 'common', 18, 0xffb020, 0x3a2000, 0x000000, 1, { rim: 0xffc84d }),
    S('ocean', 'Abysse marin', 'Des vagues bleues qui plongent sans fin.', 'common', 20, 0x0a4a8a, 0x3dd6ff, 0x000000, 1),
    S('candy', 'Sucre d’orge', 'Rayures roses, blanches et bleues.', 'common', 21, 0xff7ab8, 0xffffff, 0x7ad6ff, 1, { rim: 0xff9fcf }),
    S('sunset', 'Crépuscule', 'Un dégradé chaud de soleil couchant.', 'common', 25, 0xffd06a, 0xff5f6d, 0x3a1060, 1, { rim: 0xffa05f }),
    S('electric', 'Bleu électrique', 'Des éclairs crépitent sur les parois.', 'rare', 2, 0x0a1a3a, 0x39c6ff, 0xffffff, 1, { rim: 0x39c6ff }),
    S('fire', 'Rouge incandescent', 'Une fournaise qui rougeoie jusqu’au fond.', 'rare', 3, 0xffe9a8, 0xff7a1a, 0x8a0a0a, 1, { rim: 0xff7a1a }),
    S('neon', 'Néon', 'Une grille fluo façon salle d’arcade.', 'rare', 7, 0xff3df2, 0x3df2ff, 0x000000, 1),
    S('ice', 'Glacé', 'Des cristaux de glace scintillants.', 'rare', 9, 0xbfe9ff, 0x5fa8e0, 0x000000, 1, { rim: 0xbfe9ff }),
    S('pixel', 'Pixelisé', 'Un trou en gros pixels de console rétro.', 'rare', 13, 0xff4d6d, 0xffd23f, 0x2f9ee8, 1),
    S('matrix', 'Code source', 'Des colonnes de code vert qui défilent.', 'rare', 17, 0x3dff6a, 0xd0ffd8, 0x000000, 1),
    S('opart', 'Op art', 'Un zigzag noir et blanc vertigineux.', 'rare', 24, 0x050505, 0xf4f4f4, 0x000000, 1, { rim: 0xffffff }),
    S('gold', 'Trou doré', 'Or massif poli, avec quelques reflets.', 'epic', 5, 0x8a5a12, 0xffd45e, 0x000000, 1, { rim: 0xffd45e }),
    S('galaxy', 'Galaxie', 'Nébuleuses et étoiles à perte de vue.', 'epic', 6, 0x2a1050, 0x6a4cff, 0xff5fd2, 1),
    S('lava', 'Lave', 'Une rivière de magma qui coule vers le fond.', 'epic', 8, 0xffb030, 0xfff1a0, 0x2a0500, 1, { rim: 0xff8a2a }),
    S('ghost', 'Fantôme', 'Des volutes pâles qui flottent dans le vide.', 'epic', 14, 0xcfe0ff, 0xe8f0ff, 0x000000, .7),
    S('plasma', 'Plasma', 'Des ondes de couleur qui se mélangent.', 'epic', 16, 0xff3d7f, 0x3d7fff, 0xffd23f, 1),
    S('sakura', 'Sakura', 'Des pétales roses qui tombent sans fin.', 'epic', 22, 0x3a1028, 0xffb7d5, 0x000000, 1),
    S('circuit', 'Circuit', 'Des pistes électroniques qui s’allument.', 'epic', 26, 0x3dffd2, 0x0a2a2a, 0xffffff, 1, { rim: 0x3dffd2 }),
    S('rainbow', 'Arc-en-ciel', 'Toutes les couleurs tournent autour du centre.', 'legendary', 10, 0xffffff, 0xffffff, 0xffffff, 1, { rim: 0xffffff }),
    S('dimension', 'Dimensionnel', 'Un tunnel en damier vers une autre dimension.', 'legendary', 11, 0x00ffd5, 0x1a0033, 0x000000, 1, { rim: 0x00ffd5 }),
    S('cosmic', 'Cosmique', 'Une nébuleuse colorée parsemée d’étoiles.', 'legendary', 12, 0x10206a, 0x9a3bff, 0xff9a3b, 1, { rim: 0xb36bff }),
    S('aurora', 'Aurore boréale', 'Des rideaux de lumière qui ondulent.', 'legendary', 19, 0x3dffb0, 0x8a3dff, 0xff5fd2, 1, { rim: 0x3dffb0 }),
    S('quasar', 'Quasar', 'Un disque d’accrétion brûlant au fond du trou.', 'mythic', 23, 0xff8a3d, 0xffe0a0, 0xffffff, 1, { rim: 0xffb070 }),
    S('hyper', 'Hyperespace', 'Des étoiles étirées par la vitesse lumière.', 'mythic', 27, 0x9fd8ff, 0xffffff, 0x102040, 1, { rim: 0xbfe6ff }),
    S('abyss', 'Abîme écarlate', 'Exclusivité des coffres de missions.', 'mythic', 0, 0x5a0000, 0xff2d2d, 0x000000, 1.6, { mission: 1, rim: 0xff2d2d }),
    S('solar', 'Éruption solaire', 'Exclusivité des coffres de missions.', 'legendary', 3, 0xffffff, 0xffc23d, 0xff3d00, 1.5, { mission: 1, rim: 0xffc23d }),

    B('classic', 'Anneau simple', 'Un liseré lumineux aux couleurs du trou.', 'common', 0, null, null, { free: 1 }),
    B('double', 'Double anneau', 'Deux cercles de lumière concentriques.', 'common', 7, null, null),
    B('dashes', 'Vortex animé', 'Des traits qui tournent autour du trou.', 'common', 10, 0xffffff, 0x8b5cff),
    B('ripple', 'Ondes', 'Des vagues qui s’éloignent du bord.', 'common', 16, 0x3df2ff, 0x8b5cff),
    B('mirage', 'Distorsion', 'Un bord qui ondule comme un mirage.', 'rare', 6, 0x9fd8ff, 0xff5fd2),
    B('violetE', 'Énergie violette', 'Une aura violette qui pulse.', 'rare', 4, 0x8b3dff, 0xff5fd2, { em: { sh: 0, c: [0xb07cff, 0xff5fd2], rate: 10, up: 1.2 } }),
    B('electricB', 'Énergie électrique', 'Des arcs électriques autour du trou.', 'rare', 1, 0x39c6ff, 0xffffff, { em: { sh: 6, c: [0x9fe8ff, 0xffffff], rate: 9, up: .5, life: .25 } }),
    B('neonB', 'Tube néon', 'Un néon qui grésille dans la nuit.', 'rare', 13, 0xff3df2, 0xffffff),
    B('digital', 'Numérique', 'Des segments qui s’allument au hasard.', 'rare', 17, 0x3dff6a, 0xd0ffd8),
    B('flames', 'Flammes', 'Le bord du trou prend feu.', 'epic', 2, 0xffd23f, 0xff3d00, { em: { sh: 0, c: [0xffb020, 0xff5a1a], rate: 16, up: 2.4, life: .7, s: .5 } }),
    B('cosmicB', 'Particules cosmiques', 'Des lucioles d’étoiles en orbite.', 'epic', 3, 0xb7a0ff, 0x3df2ff, { em: { sh: 1, c: [0xffffff, 0xb7a0ff, 0x3df2ff], rate: 10, orb: 1.4, life: 1.4 } }),
    B('iceB', 'Énergie glacée', 'Des pics de glace autour du bord.', 'epic', 8, 0xe0f6ff, 0x5fa8e0, { em: { sh: 7, c: [0xe0f6ff], rate: 6, up: .8, life: 1 } }),
    B('petals', 'Corolle', 'Le trou s’ouvre comme une fleur.', 'epic', 12, 0xff9fcf, 0xffe0f0, { em: { sh: 4, c: [0xff9fcf], rate: 3, up: 1, life: 1.2 } }),
    B('smoke', 'Fumée sombre', 'Une fumée noire qui s’échappe du gouffre.', 'epic', 15, 0x30283a, 0x000000, { em: { sh: 8, c: [0x2a2433], rate: 8, up: 1.4, life: 1.4, s: 1, add: 0 } }),
    B('golden', 'Aura dorée', 'Un halo d’or et des paillettes.', 'legendary', 5, 0xffd45e, 0xfff3c4, { em: { sh: 1, c: [0xffe07a, 0xffffff], rate: 12, up: 1.6, life: 1 } }),
    B('rainbowB', 'Anneau arc-en-ciel', 'Toutes les couleurs défilent sur le bord.', 'legendary', 9, null, null, { em: { sh: 0, c: 'rainbow', rate: 10, up: 1, life: .9 } }),
    B('plasmaB', 'Plasma', 'Une énergie liquide qui coule sur le bord.', 'legendary', 11, 0xff3d7f, 0x3d7fff),
    B('sparkle', 'Scintillement', 'Des étoiles qui clignotent tout autour.', 'mythic', 14, 0xffffff, 0xffd45e, { em: { sh: 1, c: [0xffffff, 0xfff3c4, 0x9fd8ff], rate: 18, up: .6, life: .8 } }),
    B('royal', 'Couronne royale', 'Exclusivité des coffres de missions.', 'mythic', 5, 0xffb020, 0xff3d7f, { mission: 1, em: { sh: 5, c: [0xffd45e, 0xff3d7f], rate: 14, orb: 2, life: 1.2 } }),

    T('none', 'Aucune', 'Pas de traînée.', 'common', null, { free: 1 }),
    T('sparks', 'Étincelles', 'Des étincelles jaillissent derrière toi.', 'common', { sh: 6, c: [0xffd23f, 0xff8a1a], rate: 26, life: .5, s0: .35, spread: 2.5, up: 2.5, g: 6 }),
    T('dust', 'Poussière', 'Un petit nuage de poussière.', 'common', { sh: 8, c: [0xcbbfa8], rate: 14, life: .9, s0: .7, s1: 1.6, add: 0, up: .4 }),
    T('light', 'Lumière', 'Une traînée de lumière douce.', 'common', { sh: 0, c: 'skin', rate: 40, life: .7, s0: .8, s1: .1 }),
    T('bubbles', 'Bulles', 'Des bulles qui remontent derrière toi.', 'common', { sh: 3, c: [0x9fe8ff, 0xffffff], rate: 12, life: 1.4, s0: .3, s1: .5, up: 1.5 }),
    T('smokeT', 'Fumée', 'Une fumée grise qui s’étire.', 'rare', { sh: 8, c: [0x6a6a76], rate: 16, life: 1.3, s0: .8, s1: 2, add: 0, up: .8 }),
    T('lightning', 'Éclairs', 'Des éclairs zébrés crépitent.', 'rare', { sh: 6, c: [0x9fe8ff, 0xffffff], rate: 30, life: .22, s0: .7, spread: 1.6 }),
    T('stars', 'Étoiles', 'Une pluie d’étoiles filantes.', 'rare', { sh: 1, c: [0xffffff, 0xffe07a], rate: 18, life: 1, s0: .6, s1: .1, up: .6 }),
    T('pixels', 'Pixels', 'Des carrés colorés qui se dispersent.', 'rare', { sh: 2, c: [0xff4d6d, 0xffd23f, 0x2f9ee8, 0x3fae5a], rate: 20, life: .8, s0: .3, spread: 2 }),
    T('hearts', 'Cœurs', 'Des petits cœurs qui flottent.', 'rare', { sh: 4, c: [0xff4d6d, 0xff9fcf], rate: 10, life: 1.2, s0: .5, up: 1 }),
    T('snow', 'Flocons', 'Des flocons tombent derrière toi.', 'epic', { sh: 7, c: [0xffffff, 0xcfeaff], rate: 16, life: 1.4, s0: .5, up: .3 }),
    T('fireT', 'Feu', 'Des flammes lèchent le sol.', 'epic', { sh: 0, c: [0xffd23f, 0xff5a1a], c2: [0xff2a00], rate: 40, life: .6, s0: .9, s1: .2, up: 2 }),
    T('petalsT', 'Pétales', 'Des pétales de cerisier virevoltent.', 'epic', { sh: 4, c: [0xffb7d5, 0xffe0f0], rate: 12, life: 1.6, s0: .4, up: .5, spin: 3 }),
    T('cosmicT', 'Traînée cosmique', 'De la poussière d’étoiles colorée.', 'legendary', { sh: 0, c: [0x9a3bff, 0x3df2ff, 0xff5fd2], rate: 46, life: 1, s0: .6, s1: .05, spread: 1 }),
    T('rainbowT', 'Arc-en-ciel', 'Une traînée aux couleurs de l’arc-en-ciel.', 'legendary', { sh: 0, c: 'rainbow', rate: 50, life: .9, s0: .7, s1: .2 }),
    T('confettiT', 'Confettis', 'La fête te suit partout.', 'legendary', { sh: 2, c: [0xff4d6d, 0xffd23f, 0x3df2ff, 0x8b5cff, 0x3fae5a], rate: 26, life: 1.2, s0: .3, up: 2.2, g: 3, spin: 6 }),
    T('comet', 'Comète', 'Exclusivité des coffres de missions.', 'mythic', { sh: 0, c: [0xffffff, 0x9fd8ff], c2: [0x3d5cff], rate: 70, life: .8, s0: 1.1, s1: .05 }, { mission: 1 }),

    A('puff', 'Bouffée', 'Un petit nuage quand un objet tombe.', 'common', { sh: 0, c: 'skin', n: 8, sp: 3, life: .5, s: .5 }, { free: 1 }),
    A('swirl', 'Tourbillon', 'Des particules aspirées en spirale.', 'common', { sh: 0, c: 'skin', n: 14, orb: 4, life: .7, s: .4 }),
    A('pop', 'Explosion de particules', 'Une gerbe de particules colorées.', 'common', { sh: 0, c: [0xffd23f, 0xff4d6d, 0x3df2ff], n: 16, sp: 6, life: .6, s: .35, up: 4 }),
    A('starsA', 'Pluie d’étoiles', 'Des étoiles jaillissent du trou.', 'rare', { sh: 1, c: [0xffffff, 0xffe07a], n: 10, sp: 4, life: .8, s: .55, up: 6, g: 9 }),
    A('bolt', 'Éclair', 'Un éclair frappe le trou.', 'rare', { sh: 6, c: [0x9fe8ff, 0xffffff], n: 12, sp: 7, life: .3, s: .8, flash: 1 }),
    A('ring', 'Onde de choc', 'Un anneau se propage autour du trou.', 'rare', { ring: [0x9fd8ff, 0xffffff], n: 4, sh: 0, c: 'skin', sp: 2, life: .5, s: .4 }),
    A('pixelA', 'Pixels', 'L’objet se désintègre en pixels.', 'rare', { sh: 2, c: [0xff4d6d, 0xffd23f, 0x2f9ee8, 0x3fae5a], n: 16, sp: 5, life: .7, s: .35, up: 3, g: 6 }),
    A('heartsA', 'Cœurs', 'Des cœurs s’envolent à chaque bouchée.', 'rare', { sh: 4, c: [0xff4d6d, 0xff9fcf], n: 6, sp: 2, life: 1, s: .6, up: 3 }),
    A('flamesA', 'Flammes', 'Une bouffée de feu.', 'epic', { sh: 0, c: [0xffd23f, 0xff5a1a], c2: [0xaa1a00], n: 14, sp: 3, life: .7, s: .8, up: 5 }),
    A('iceA', 'Éclats de glace', 'L’objet se brise en cristaux.', 'epic', { sh: 5, c: [0xe0f6ff, 0x9fd8ff], n: 14, sp: 6, life: .7, s: .4, up: 4, g: 8 }),
    A('coins', 'Pièces d’or', 'Chaque objet rapporte… en apparence.', 'epic', { sh: 3, c: [0xffd45e, 0xffb020], n: 9, sp: 3, life: .9, s: .45, up: 7, g: 14 }),
    A('confettiA', 'Confettis', 'Une petite fête à chaque objet.', 'epic', { sh: 2, c: [0xff4d6d, 0xffd23f, 0x3df2ff, 0x8b5cff], n: 18, sp: 5, life: 1, s: .3, up: 6, g: 8, spin: 8 }),
    A('vortexA', 'Vortex', 'Une spirale lumineuse et une onde.', 'legendary', { ring: [0xb07cff, 0x3df2ff], sh: 0, c: [0xb07cff, 0x3df2ff], n: 20, orb: 6, life: .8, s: .45 }),
    A('rainbowA', 'Arc-en-ciel', 'Une explosion de toutes les couleurs.', 'legendary', { sh: 0, c: 'rainbow', n: 22, sp: 6, life: .8, s: .45, up: 4 }),
    A('darkA', 'Matière noire', 'Des éclats sombres aspirés vers le fond.', 'legendary', { sh: 8, c: [0x1a1426], n: 12, orb: 3, life: 1, s: .8, add: 0, ring: [0x8b5cff, 0x000000] }),
    A('supernova', 'Supernova', 'Exclusivité des coffres de missions.', 'mythic', { ring: [0xffffff, 0xffb070], sh: 1, c: [0xffffff, 0xffe0a0, 0xff8a3d], n: 24, sp: 9, life: .9, s: .6, up: 5, flash: 1 }, { mission: 1 }),

    L('wave', 'Onde d’énergie', 'Une onde s’élargit à chaque niveau.', 'common', { ring: 'skin', n: 20, sh: 0, c: 'skin' }, { free: 1 }),
    L('circle', 'Cercle lumineux', 'Un cercle de lumière éclatant.', 'common', { ring: [0xffffff, 0xfff3c4], n: 30, sh: 1, c: [0xffffff, 0xfff3c4] }),
    L('burst', 'Explosion', 'Une explosion de particules colorées.', 'rare', { ring: [0xff4d6d, 0xffd23f], n: 50, sh: 0, c: [0xff4d6d, 0xffd23f, 0x3df2ff, 0x8b5cff], sp: 10 }),
    L('fountain', 'Fontaine', 'Un geyser de particules s’élève.', 'rare', { ring: 'skin', n: 40, sh: 0, c: 'skin', up: 14, sp: 3, g: 12 }),
    L('crown', 'Couronne d’éclairs', 'Des éclairs couronnent le trou.', 'epic', { ring: [0x9fe8ff, 0xffffff], n: 36, sh: 6, c: [0x9fe8ff, 0xffffff], sp: 6, up: 8 }),
    L('cosmicL', 'Animation cosmique', 'Étoiles et nébuleuse en spirale.', 'epic', { ring: [0xb07cff, 0x3df2ff], n: 46, sh: 1, c: [0xffffff, 0xb07cff, 0x3df2ff], orb: 3 }),
    L('rainbowL', 'Pulsation arc-en-ciel', 'Une onde aux mille couleurs.', 'legendary', { ring: 'rainbow', n: 50, sh: 0, c: 'rainbow', sp: 8 }),
    L('nova', 'Nova dorée', 'Une explosion d’or digne d’un roi.', 'mythic', { ring: [0xffd45e, 0xffffff], n: 70, sh: 1, c: [0xffd45e, 0xffffff, 0xffb020], sp: 12, up: 10, g: 8 }),

    V('confetti', 'Confettis', 'Une pluie de confettis pour fêter ça.', 'common', { kind: 'confetti' }, { free: 1 }),
    V('fireworks', 'Feu d’artifice', 'Des fusées éclatent au-dessus du trou.', 'rare', { kind: 'fireworks' }),
    V('goldrain', 'Pluie d’or', 'Il pleut de l’or sur la ville.', 'rare', { kind: 'gold' }),
    V('heartsV', 'Pluie de cœurs', 'Des cœurs partout, tout le monde t’aime.', 'rare', { kind: 'hearts' }),
    V('spiral', 'Spirale cosmique', 'Une galaxie tourne autour de toi.', 'epic', { kind: 'spiral' }),
    V('storm', 'Orage', 'Les éclairs saluent le champion.', 'epic', { kind: 'storm' }),
    V('auroraV', 'Aurore', 'Des colonnes de lumière colorée.', 'legendary', { kind: 'aurora' }),
    V('blackhole', 'Singularité', 'Exclusivité des coffres de missions.', 'mythic', { kind: 'singularity' }, { mission: 1 }),
];
export const ITEM = Object.fromEntries(ITEMS.map((i) => [i.id, i]));
export const priceOf = (it) => (it.free || it.mission ? 0 : it.price ?? RARITY[it.r].p);
export const MISSION_POOL = ITEMS.filter((i) => i.mission).map((i) => i.id);
export const FREE = ITEMS.filter((i) => i.free).map((i) => i.id);
export function cleanOwned(a) { const s = new Set(Array.isArray(a) ? a.filter((id) => ITEM[id]) : []); FREE.forEach((id) => s.add(id)); return [...s]; }
export function cleanEquip(e, owned) { const o = {}; for (const c of CATS) { const v = e && e[c.id]; o[c.id] = ITEM[v] && ITEM[v].cat === c.id && owned.includes(v) ? v : DEFAULTS[c.id]; } return o; }
export const randomLook = (k) => { const sk = ITEMS.filter((i) => i.cat === 'skin' && !i.mission), bd = ITEMS.filter((i) => i.cat === 'border' && !i.mission && (i.r === 'common' || i.r === 'rare')); return { skin: sk[(k * 7 + ((Math.random() * sk.length) | 0)) % sk.length].id, border: pick(bd).id, trail: 'none', absorb: 'puff', level: 'wave', victory: 'confetti' }; };

/* ---------- Apparence pour le rendu ---------- */
export function look(eq) {
    const sk = ITEM[eq.skin] || ITEM.void, bd = ITEM[eq.border] || ITEM.classic, s = sk.def;
    return { skin: s, rim: { st: bd.def.st, c1: bd.def.c1 || s.rim, c2: bd.def.c2 || s.c2, w: bd.def.w, em: bd.def.em }, rc: s.rim, eq };
}
const colOf = (c, sk, i) => (c === 'skin' ? (i & 1 ? sk.c2 : sk.rim) : c === 'rainbow' ? hue(Math.random()) : C(c[i % c.length]));

export function fxBorder(fx, lk, h, dt) {
    const em = lk.rim.em; if (!em) return;
    h.accB = (h.accB || 0) + dt * em.rate * Math.min(2.2, .7 + h.R * .25);
    while (h.accB >= 1) {
        h.accB--;
        const a = Math.random() * TAU, r = h.R * (1 + Math.random() * .12), x = h.x + Math.cos(a) * r, z = h.z + Math.sin(a) * r, c = colOf(em.c, lk.skin, (Math.random() * 9) | 0);
        if (em.orb) fx.emit({ x, z, y: .15 + Math.random() * .3, ox: h.x, oz: h.z, orb: em.orb * (Math.random() < .5 ? 1 : -1), vy: .2, life: em.life || 1, s0: (em.s || .35) * (1 + h.R * .08), s1: 0, c, sh: em.sh });
        else fx.emit({ x, z, y: .1, vx: h.vx * .3, vz: h.vz * .3, vy: (em.up || 1) * (.6 + Math.random() * .6) * (1 + h.R * .08), life: em.life || .8, s0: (em.s || .3) * (1 + h.R * .08), s1: 0, c, sh: em.sh, add: em.add ?? 1, rot: Math.random() * TAU, spin: rnd(-2, 2) });
    }
}
export function fxTrail(fx, lk, it, h, dt) {
    const d = it && it.def; if (!d) return;
    const sp = Math.hypot(h.vx, h.vz); if (sp < 1.5) return;
    h.accT = (h.accT || 0) + dt * d.rate * Math.min(1, sp / 8) * Math.min(1.8, .8 + h.R * .12);
    const nx = -h.vx / sp, nz = -h.vz / sp, k = 1 + h.R * .18;
    while (h.accT >= 1) {
        h.accT--;
        const side = rnd(-1, 1) * h.R * .8, x = h.x + nx * h.R * .9 - nz * side, z = h.z + nz * h.R * .9 + nx * side, sp2 = d.spread || .4;
        fx.emit({ x, z, y: .15, vx: nx * 1.5 + rnd(-sp2, sp2), vz: nz * 1.5 + rnd(-sp2, sp2), vy: (d.up || 0) * rnd(.5, 1.1), g: d.g || 0, drag: 1.5, life: d.life * rnd(.8, 1.2), s0: d.s0 * k, s1: (d.s1 ?? d.s0 * .3) * k, c: colOf(d.c, lk.skin, (Math.random() * 9) | 0), c2: d.c2 ? C(d.c2[0]) : null, sh: d.sh, add: d.add ?? 1, spin: d.spin ? rnd(-d.spin, d.spin) : 0 });
    }
}
export function fxAbsorb(fx, lk, it, h, o, rims) {
    const d = (it || ITEM.puff).def, big = Math.min(3, .7 + Math.sqrt(o.fr || 1) * .6), n = Math.round(d.n * Math.min(2, .6 + (o.fr || .5) * .4));
    for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU, c = colOf(d.c, lk.skin, i);
        if (d.orb) { const r = h.R * rnd(.5, 1.1); fx.emit({ x: h.x + Math.cos(a) * r, z: h.z + Math.sin(a) * r, y: .3, ox: h.x, oz: h.z, orb: d.orb, drag: 1.5, vy: -.3, life: d.life, s0: d.s * big, s1: 0, c, sh: d.sh, add: d.add ?? 1 }); }
        else { const sp = (d.sp || 3) * rnd(.5, 1.1); fx.emit({ x: o.wx ?? h.x, z: o.wz ?? h.z, y: .3, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, vy: (d.up || 1) * rnd(.4, 1), g: d.g || 0, drag: 2, life: d.life * rnd(.8, 1.2), s0: d.s * big, s1: 0, c, c2: d.c2 ? C(d.c2[0]) : null, sh: d.sh, add: d.add ?? 1, spin: d.spin ? rnd(-d.spin, d.spin) : rnd(-2, 2) }); }
    }
    if (d.ring && rims) rims.push({ x: h.x, z: h.z, R: h.R, w: .2, t: 0, life: .45, grow: h.R * .9, st: 16, c1: C(d.ring[0]), c2: C(d.ring[1]), a: .9 });
    if (d.flash) fx.emit({ x: h.x, z: h.z, y: .6, life: .18, s0: h.R * 2, s1: h.R * 2.6, c: [1, 1, 1], a: .5, sh: 0 });
}
export function fxLevel(fx, lk, it, h, rims) {
    const d = (it || ITEM.wave).def, rc = d.ring === 'skin' ? [lk.rc, lk.skin.c2] : d.ring === 'rainbow' ? [hue(Math.random()), hue(Math.random())] : [C(d.ring[0]), C(d.ring[1])];
    rims.push({ x: h.x, z: h.z, R: h.R, w: .5, t: 0, life: .9, grow: h.R * 3.5 + 6, st: 0, c1: rc[0], c2: rc[1], a: 1.2, follow: h });
    rims.push({ x: h.x, z: h.z, R: h.R * .9, w: .3, t: 0, life: .7, grow: h.R * 2 + 3, st: 16, c1: rc[1], c2: rc[0], a: .9, follow: h });
    const k = 1 + h.R * .12;
    for (let i = 0; i < d.n; i++) {
        const a = i / d.n * TAU, c = colOf(d.c, lk.skin, i), sp = (d.sp || 5) * rnd(.6, 1.1);
        if (d.orb) fx.emit({ x: h.x + Math.cos(a) * h.R, z: h.z + Math.sin(a) * h.R, y: .3, ox: h.x, oz: h.z, orb: d.orb, drag: -.6, vy: 1.5, life: 1.3, s0: .5 * k, s1: 0, c, sh: d.sh });
        else fx.emit({ x: h.x + Math.cos(a) * h.R, z: h.z + Math.sin(a) * h.R, y: .3, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, vy: (d.up || 3) * rnd(.5, 1.1), g: d.g || 4, drag: 1.2, life: 1.1 * rnd(.8, 1.2), s0: .5 * k, s1: 0, c, sh: d.sh, spin: rnd(-3, 3) });
    }
}
export function fxVictory(fx, it, h, t, dt, rims) {
    const k = (it || ITEM.confetti).def.kind, R = Math.max(4, h.R), X = h.x, Z = h.z;
    h.accV = (h.accV || 0) + dt;
    if (k === 'confetti') while (h.accV > .012) { h.accV -= .012; fx.emit({ x: X + rnd(-R * 2.5, R * 2.5), z: Z + rnd(-R * 2.5, R * 2.5), y: R * .7 + 3, vy: -1.6, vx: rnd(-1, 1), vz: rnd(-1, 1), drag: .6, life: 3, s0: .14 + R * .03, c: C(pick([0xff4d6d, 0xffd23f, 0x3df2ff, 0x8b5cff, 0x3fae5a])), sh: 2, add: 0, spin: rnd(-6, 6) }); }
    else if (k === 'fireworks') while (h.accV > .45) { h.accV -= .45; const x = X + rnd(-R * 2, R * 2), z = Z + rnd(-R * 2, R * 2), y = R * .6 + rnd(2, 4), c = hue(Math.random()); for (let i = 0; i < 40; i++) { const a = Math.random() * TAU, b = Math.acos(rnd(-1, 1)), s = rnd(3, 6) * (.6 + R * .1); fx.emit({ x, y, z, vx: Math.sin(b) * Math.cos(a) * s, vy: Math.cos(b) * s, vz: Math.sin(b) * Math.sin(a) * s, g: 4, drag: 1.2, life: 1.4, s0: .2 + R * .03, s1: 0, c, sh: 1 }); } }
    else if (k === 'gold') while (h.accV > .015) { h.accV -= .015; fx.emit({ x: X + rnd(-R * 2.5, R * 2.5), z: Z + rnd(-R * 2.5, R * 2.5), y: R * .7 + 4, vy: -5, life: 1.8, s0: .2 + R * .03, c: C(pick([0xffd45e, 0xffb020, 0xfff3c4])), sh: pick([3, 1]), spin: 5 }); }
    else if (k === 'hearts') while (h.accV > .04) { h.accV -= .04; fx.emit({ x: X + rnd(-R * 2, R * 2), z: Z + rnd(-R * 2, R * 2), y: .5, vy: rnd(1.5, 3), life: 2.4, s0: .3 + R * .05, c: C(pick([0xff4d6d, 0xff9fcf, 0xff3d7f])), sh: 4 }); }
    else if (k === 'spiral') while (h.accV > .012) { h.accV -= .012; const a = t * 3 + Math.random() * .4; fx.emit({ x: X + Math.cos(a) * R * 1.5, z: Z + Math.sin(a) * R * 1.5, y: .5, ox: X, oz: Z, orb: 2.2, drag: -.25, vy: 1.6, life: 2, s0: .22 + R * .04, s1: 0, c: hue((t * .2 + Math.random() * .2) % 1), sh: 1 }); }
    else if (k === 'storm') { while (h.accV > .2) { h.accV -= .2; const x = X + rnd(-R * 2, R * 2), z = Z + rnd(-R * 2, R * 2); for (let i = 0; i < 14; i++) fx.emit({ x: x + rnd(-.6, .6), z: z + rnd(-.6, .6), y: (R * .8 + 8) * (1 - i / 14), life: .25, s0: 1.2, c: [.8, .95, 1], sh: 6 }); fx.emit({ x, z, y: .5, life: .3, s0: 6, s1: 9, c: [.7, .9, 1], a: .6, sh: 0 }); } }
    else if (k === 'aurora') while (h.accV > .02) { h.accV -= .02; const a = Math.random() * TAU, r = R * rnd(1.4, 2.4); fx.emit({ x: X + Math.cos(a) * r, z: Z + Math.sin(a) * r, y: .3, vy: rnd(3, 6), life: 1.6, s0: .4 + R * .06, s1: .1, c: hue(.35 + Math.sin(a + t) * .2), sh: 0 }); }
    else while (h.accV > .01) { h.accV -= .01; const a = Math.random() * TAU, r = R * rnd(2, 4); fx.emit({ x: X + Math.cos(a) * r, z: Z + Math.sin(a) * r, y: rnd(.5, 6), ox: X, oz: Z, orb: 4, drag: 1.4, vy: -1, life: 1.4, s0: .5, s1: 0, c: Math.random() < .3 ? [1, .6, .3] : [.6, .4, 1], sh: 0 }); }
    if (rims && (h.accR = (h.accR || 0) + dt) > 1.1) { h.accR = 0; rims.push({ x: X, z: Z, R, w: .5, t: 0, life: 1, grow: R * 3 + 8, st: 0, c1: [1, .85, .3], c2: [1, 1, 1], a: 1 }); }
}

/* ---------- Interface ---------- */
const hx = (c) => '#' + c.map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
const GLYPH = [
    '<circle cx="0" cy="0" r="5"/>', '<path d="M0-7L2-2 7 0 2 2 0 7-2 2-7 0-2-2z"/>', '<rect x="-4.5" y="-4.5" width="9" height="9"/>', '<circle cx="0" cy="0" r="5" fill="none" stroke="currentColor" stroke-width="2.4"/>',
    '<path d="M0 6C-8 0-5-7 0-3 5-7 8 0 0 6z"/>', '<path d="M0-7L5 0 0 7-5 0z"/>', '<path d="M-1.4-7h2.8v14h-2.8zM-7-1.4h14v2.8h-14z"/>', '<path d="M0-7v14M-6-3.5l12 7M-6 3.5l12-7" stroke="currentColor" stroke-width="2" fill="none"/>', '<circle cx="-2" cy="1" r="4.5"/><circle cx="3" cy="-1" r="4"/><circle cx="1" cy="3" r="3.5"/>',
];
const ICON = {
    border: '<circle cx="24" cy="24" r="14" fill="none" stroke="currentColor" stroke-width="5"/>',
    level: '<circle cx="24" cy="24" r="8" fill="currentColor"/><circle cx="24" cy="24" r="15" fill="none" stroke="currentColor" stroke-width="2.5" opacity=".7"/><circle cx="24" cy="24" r="21" fill="none" stroke="currentColor" stroke-width="1.6" opacity=".4"/>',
    confetti: '<g fill="currentColor"><rect x="8" y="10" width="6" height="6" transform="rotate(20 11 13)"/><rect x="30" y="8" width="6" height="6" transform="rotate(-25 33 11)"/><rect x="20" y="22" width="6" height="6"/><rect x="10" y="32" width="6" height="6" transform="rotate(35 13 35)"/><rect x="33" y="30" width="6" height="6" transform="rotate(10 36 33)"/></g>',
    fireworks: '<g stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M24 6v8M24 34v8M6 24h8M34 24h8M11 11l6 6M31 31l6 6M37 11l-6 6M11 37l6-6"/></g><circle cx="24" cy="24" r="3" fill="currentColor"/>',
    gold: '<g fill="currentColor"><circle cx="16" cy="14" r="6"/><circle cx="32" cy="22" r="6"/><circle cx="18" cy="34" r="6"/></g>',
    hearts: '<path d="M24 38C8 26 12 12 24 20 36 12 40 26 24 38z" fill="currentColor"/>',
    spiral: '<path d="M24 24m-2 0a2 2 0 1 1 4 0a6 6 0 1 1-12 0a10 10 0 1 1 20 0a14 14 0 1 1-28 0" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>',
    storm: '<path d="M27 4L12 27h10l-4 17 16-24H24z" fill="currentColor"/>',
    aurora: '<path d="M6 34c6-14 10-14 14-4s8 10 12-6 8-10 10 0" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M6 24c6-10 10-10 14-2s8 6 12-6" fill="none" stroke="currentColor" stroke-width="2" opacity=".6"/>',
    singularity: '<ellipse cx="24" cy="24" rx="20" ry="7" fill="none" stroke="currentColor" stroke-width="2.6"/><circle cx="24" cy="24" r="7" fill="#000" stroke="currentColor" stroke-width="2"/>',
};
export function swatch(it) {
    if (it.cat === 'skin') { const d = it.def, cs = d.pat === 10 ? 'conic-gradient(#ff4d6d,#ffd23f,#3fae5a,#3df2ff,#8b5cff,#ff4d6d)' : `radial-gradient(circle at 50% 50%, #000 0 22%, ${hx(d.c3)} 36%, ${hx(d.c1)} 62%, ${hx(d.c2)} 84%)`; return `<span class="sw-hole" style="background:${cs};box-shadow:0 0 0 3px ${hx(d.rim)},0 0 18px ${hx(d.rim)}"></span>`; }
    const d = it.def || {}, src = d.em ? d.em.c : d.c, pal = d.c1 ? [d.c1, d.c2 || d.c1] : Array.isArray(src) ? src.slice(0, 3).map(C) : src === 'rainbow' ? [[1, .3, .4], [.3, .8, 1], [1, .85, .2]] : [[.75, .7, 1], [.4, .9, 1]];
    const a = hx(pal[0]), b = hx(pal[1] || pal[0]), c3 = hx(pal[2] || pal[0]);
    let body;
    if (it.cat === 'victory') body = ICON[d.kind === 'gold' ? 'gold' : d.kind] || ICON.confetti;
    else if (it.cat === 'trail') body = d.sh == null ? '<path d="M14 34L34 14" stroke="currentColor" stroke-width="3" stroke-linecap="round" opacity=".4"/>' : [[36, 24, 1.15], [24, 26, .85, b], [13, 22, .6, c3]].map(([x, y, s, k]) => `<g transform="translate(${x} ${y}) scale(${s})" style="color:${k || a}" fill="currentColor">${GLYPH[d.sh] || GLYPH[0]}</g>`).join('');
    else if (it.cat === 'absorb') body = '<circle cx="24" cy="24" r="6" fill="#000" stroke="currentColor" stroke-width="2"/>' + [0, 1, 2, 3, 4, 5].map((i) => { const an = i / 6 * TAU; return `<g transform="translate(${24 + Math.cos(an) * 15} ${24 + Math.sin(an) * 15}) scale(.7)" style="color:${i & 1 ? b : a}" fill="currentColor">${GLYPH[d.sh ?? 0] || GLYPH[0]}</g>`; }).join('');
    else if (it.cat === 'border' && d.em) body = ICON.border + [0, 1, 2, 3].map((i) => { const an = i / 4 * TAU + .4; return `<g transform="translate(${24 + Math.cos(an) * 19} ${24 + Math.sin(an) * 19}) scale(.55)" style="color:${b}" fill="currentColor">${GLYPH[d.em.sh] || GLYPH[0]}</g>`; }).join('');
    else body = ICON[it.cat] || ICON.level;
    return `<svg class="sw-ico" viewBox="0 0 48 48" style="color:${a};filter:drop-shadow(0 0 6px ${b})">${body}</svg>`;
}
