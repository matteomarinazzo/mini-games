export const SLOTS = { strike: 'Frappe', back: 'Dos', head: 'Tête', special: 'Spécial' };
export const DEFAULTS = { strike: 'hammer', back: null, head: null, special: null, skin: 'caramel', trail: 'none', fx: 'classic' };

export const TABS = [
    { id: 'strike', name: 'Frappe', groups: [['strike', 'Outil de lancement']] },
    { id: 'gear', name: 'Équipement', groups: [['back', 'Dos'], ['head', 'Tête'], ['special', 'Spécial']] },
    { id: 'looks', name: 'Apparences', groups: [['skin', 'Skins'], ['trail', 'Traînées'], ['fx', 'Propulsion et particules']] },
];

// mod : effets réels, lus par stats() et affichés par chips().
export const CATALOG = [
    { id: 'hammer', slot: 'strike', name: 'Marteau classique', price: 0, desc: 'Le bon vieux maillet. Simple et fiable.', mod: {} },
    { id: 'pan', slot: 'strike', name: 'Poêle à frire', price: 60, desc: 'Servie avec un œuf. Un peu plus forte que le maillet.', mod: { power: 1.07 } },
    { id: 'super', slot: 'strike', name: 'Super marteau', price: 120, desc: 'Une frappe plus puissante dans toutes les directions.', mod: { power: 1.15 } },
    { id: 'glove', slot: 'strike', name: 'Gant propulseur', price: 280, desc: 'Un direct qui file droit devant.', mod: { power: 1.14, vx: 1.18 } },
    { id: 'bat', slot: 'strike', name: 'Batte de baseball', price: 390, desc: 'Un coup tendu et précis, plus rapide vers l’avant.', mod: { power: 1.2, vx: 1.08, perfect: .04 } },
    { id: 'springhammer', slot: 'strike', name: 'Marteau à ressort', price: 520, desc: 'Envoie plus haut et renforce les 3 premiers rebonds.', mod: { power: 1.2, vy: 1.2, springy: 3 } },
    { id: 'fish', slot: 'strike', name: 'Poisson géant', price: 720, desc: 'Il glisse, il claque, et les 2 premiers rebonds sont renforcés.', mod: { power: 1.3, springy: 2 } },
    { id: 'heavy', slot: 'strike', name: 'Marteau lourd', price: 950, desc: 'Énorme puissance, mais la jauge va plus vite.', mod: { power: 1.42, gauge: 1.3 } },
    { id: 'guitar', slot: 'strike', name: 'Guitare électrique', price: 1500, desc: 'Un solo dévastateur, avec une jauge plus lente.', mod: { power: 1.5, gauge: .82 } },
    { id: 'thunder', slot: 'strike', name: 'Marteau foudre', price: 2200, desc: 'La foudre élargit la zone « Parfait ».', mod: { power: 1.62, perfect: .13 } },
    { id: 'comet', slot: 'strike', name: 'Marteau comète', price: 4200, desc: 'Une planète au bout d’un manche. Rien ne frappe plus fort.', mod: { power: 1.78, perfect: .06 } },

    { id: 'kite', slot: 'back', name: 'Cerf-volant', price: 120, desc: 'Ralentit la chute et prend un peu le vent.', mod: { fall: .78, glide: .08 } },
    { id: 'wings', slot: 'back', name: 'Ailes', price: 240, desc: 'Plane en descente : la chute devient de la vitesse vers l’avant.', mod: { fall: .6, glide: .16 } },
    { id: 'jetpack', slot: 'back', name: 'Jetpack', price: 420, desc: 'S’allume tout seul quand le chien retombe.', mod: { jet: { up: 2300, fwd: 420, fuel: 1.5 } } },
    { id: 'balloons', slot: 'back', name: 'Ballons', price: 560, desc: 'Trois ballons qui allègent le chien pendant tout le vol.', mod: { grav: .87, fall: .82 } },
    { id: 'thruster', slot: 'back', name: 'Propulseur dorsal', price: 750, desc: 'Relance vers l’avant dès que la vitesse baisse.', mod: { jet: { up: 950, fwd: 1250, fuel: 1.4, cruise: true } } },
    { id: 'dragon', slot: 'back', name: 'Ailes de dragon', price: 1400, desc: 'De grandes ailes : une longue descente qui prend de la vitesse.', mod: { fall: .5, glide: .24 } },
    { id: 'twin', slot: 'back', name: 'Double réacteur', price: 1800, desc: 'Deux réacteurs : plus de poussée, plus longtemps.', mod: { jet: { up: 2700, fwd: 1100, fuel: 2.8 } } },
    { id: 'saucer', slot: 'back', name: 'Soucoupe dorsale', price: 3800, desc: 'Technologie inconnue, énergie presque sans fin.', mod: { jet: { up: 2800, fwd: 1450, fuel: 3.4 } } },

    { id: 'cap', slot: 'head', name: 'Casquette', price: 70, desc: 'Visière en avant, pour partir un peu plus vite.', mod: { vx: 1.06 } },
    { id: 'aero', slot: 'head', name: 'Casque aérodynamique', price: 130, desc: 'Fend l’air : la vitesse se garde plus longtemps.', mod: { drag: .68 } },
    { id: 'tough', slot: 'head', name: 'Casque renforcé', price: 160, desc: 'Encaisse mieux les chocs et gagne des pièces en cassant des murs.', mod: { armor: .3, smash: 8 } },
    { id: 'prop', slot: 'head', name: 'Hélice', price: 480, desc: 'Une casquette à hélice qui porte le chien en permanence.', mod: { grav: .84 } },
    { id: 'viking', slot: 'head', name: 'Casque viking', price: 700, desc: 'Presque insensible aux chocs. Chaque mur cassé rapporte gros.', mod: { armor: .16, smash: 15 } },
    { id: 'rocket', slot: 'head', name: 'Casque fusée', price: 1100, desc: 'Une grosse relance automatique quand le chien est presque arrêté.', mod: { rocket: 1 } },
    { id: 'unicorn', slot: 'head', name: 'Corne de licorne', price: 1600, desc: 'Un peu de magie : plus léger et plus rebondissant.', mod: { grav: .9, bounce: 1.2 } },
    { id: 'crown', slot: 'head', name: 'Couronne', price: 2600, desc: 'La récompense de distance est augmentée de moitié.', mod: { gain: 1.5, drag: .85 } },

    { id: 'magnet', slot: 'special', name: 'Aimant à pièces', price: 110, desc: 'Attire les pièces qui passent à proximité.', mod: { magnet: 140 } },
    { id: 'boots', slot: 'special', name: 'Bottes rebondissantes', price: 200, desc: 'Au sol, le chien rebondit plus haut et glisse mieux.', mod: { bounce: 1.35 } },
    { id: 'skate', slot: 'special', name: 'Skateboard', price: 260, desc: 'Au sol, le chien roule beaucoup plus longtemps.', mod: { roll: .34 } },
    { id: 'chute', slot: 'special', name: 'Parachute', price: 300, desc: 'S’ouvre pendant les grandes chutes : le chien plane vers l’avant.', mod: { chute: 430 } },
    { id: 'shield', slot: 'special', name: 'Bouclier bulle', price: 480, desc: 'Annule les 3 premiers pièges : picots, toiles et orages.', mod: { shield: 3 } },
    { id: 'tank', slot: 'special', name: 'Réservoir', price: 600, desc: 'Plus d’énergie pour le jetpack, le propulseur et le double réacteur.', mod: { tank: 1.5 } },
    { id: 'clover', slot: 'special', name: 'Trèfle porte-bonheur', price: 850, desc: 'Les grosses pièces et les os dorés valent le double.', mod: { luck: 2 } },
    { id: 'gum', slot: 'special', name: 'Chewing-gum', price: 1300, desc: 'Quand le chien ralentit, une énorme bulle le remet en l’air.', mod: { gum: 1 } },

    { id: 'caramel', slot: 'skin', name: 'Caramel', price: 0, desc: 'Le chien d’origine.' },
    { id: 'snow', slot: 'skin', name: 'Flocon', price: 60, desc: 'Blanc comme neige.' },
    { id: 'choco', slot: 'skin', name: 'Choco', price: 60, desc: 'Un labrador tout chocolat.' },
    { id: 'shiba', slot: 'skin', name: 'Shiba', price: 90, desc: 'Le sourire le plus célèbre du monde.' },
    { id: 'husky', slot: 'skin', name: 'Husky', price: 120, desc: 'Masque gris et yeux bleus.' },
    { id: 'dalmatian', slot: 'skin', name: 'Dalmatien', price: 160, desc: 'Des taches partout.' },
    { id: 'mint', slot: 'skin', name: 'Menthe', price: 160, desc: 'Frais et acidulé.' },
    { id: 'cow', slot: 'skin', name: 'Vache', price: 180, desc: 'Meuh ? Non, wouf.' },
    { id: 'candy', slot: 'skin', name: 'Barbe à papa', price: 200, desc: 'Rose et bleu, tout doux.' },
    { id: 'panda', slot: 'skin', name: 'Panda', price: 240, desc: 'Noir, blanc et très gourmand.' },
    { id: 'fox', slot: 'skin', name: 'Renard', price: 280, desc: 'Rusé, avec le bout de la queue blanc.' },
    { id: 'bee', slot: 'skin', name: 'Abeille', price: 320, desc: 'Rayures, antennes et petit dard.' },
    { id: 'tiger', slot: 'skin', name: 'Tigre', price: 360, desc: 'Des rayures et beaucoup d’assurance.' },
    { id: 'melon', slot: 'skin', name: 'Pastèque', price: 380, desc: 'Vert dehors, rouge dedans, pépins compris.' },
    { id: 'pirate', slot: 'skin', name: 'Pirate', price: 400, desc: 'Cache-œil et marinière.' },
    { id: 'santa', slot: 'skin', name: 'Père Noël', price: 450, desc: 'Bonnet, ceinture et manteau rouge.' },
    { id: 'ninja', slot: 'skin', name: 'Ninja', price: 500, desc: 'Silencieux, sauf à l’atterrissage.' },
    { id: 'hero', slot: 'skin', name: 'Super-héros', price: 550, desc: 'Cape au vent et masque.' },
    { id: 'bones', slot: 'skin', name: 'Squelette', price: 600, desc: 'Le seul chien qui est son propre os.' },
    { id: 'dino', slot: 'skin', name: 'Dinosaure', price: 650, desc: 'Des piquants du cou à la queue.' },
    { id: 'hotdog', slot: 'skin', name: 'Hot-dog', price: 700, desc: 'Servi dans son pain, avec moutarde.' },
    { id: 'astro', slot: 'skin', name: 'Astronaute', price: 850, desc: 'Scaphandre complet et casque en verre.' },
    { id: 'robot', slot: 'skin', name: 'Robot', price: 1000, desc: 'Tout en métal et en boulons.' },
    { id: 'magma', slot: 'skin', name: 'Magma', price: 1300, desc: 'De la roche noire fendue par la lave.' },
    { id: 'rainbow', slot: 'skin', name: 'Arc-en-ciel', price: 1500, desc: 'Six couleurs et une crinière de licorne.' },
    { id: 'gold', slot: 'skin', name: 'Doré', price: 1800, desc: 'Brille de mille feux.' },
    { id: 'galaxy', slot: 'skin', name: 'Galaxie', price: 2600, desc: 'Un pelage rempli d’étoiles.' },

    { id: 'none', slot: 'trail', name: 'Aucune', price: 0, desc: 'Pas de traînée.' },
    { id: 'smoke', slot: 'trail', name: 'Nuages', price: 80, desc: 'De petits nuages ronds.' },
    { id: 'leaves', slot: 'trail', name: 'Feuilles', price: 110, desc: 'Un automne permanent.' },
    { id: 'bubbles', slot: 'trail', name: 'Bulles', price: 140, desc: 'Des bulles qui montent.' },
    { id: 'petals', slot: 'trail', name: 'Pétales', price: 160, desc: 'Une pluie de fleurs de cerisier.' },
    { id: 'paws', slot: 'trail', name: 'Pattes', price: 220, desc: 'Des empreintes dans le ciel.' },
    { id: 'snow', slot: 'trail', name: 'Flocons', price: 240, desc: 'De la neige, même en plein été.' },
    { id: 'notes', slot: 'trail', name: 'Notes de musique', price: 280, desc: 'Un vol en fanfare.' },
    { id: 'stars', slot: 'trail', name: 'Étoiles', price: 320, desc: 'Une pluie d’étoiles.' },
    { id: 'hearts', slot: 'trail', name: 'Cœurs', price: 320, desc: 'Un sillage plein d’amour.' },
    { id: 'sparkle', slot: 'trail', name: 'Poussière de fée', price: 480, desc: 'Une fine traînée scintillante.' },
    { id: 'fire', slot: 'trail', name: 'Flammes', price: 650, desc: 'Le chien laisse une traînée de feu.' },
    { id: 'bolts', slot: 'trail', name: 'Éclairs', price: 800, desc: 'Des éclairs qui crépitent derrière le chien.' },
    { id: 'rainbow', slot: 'trail', name: 'Arc-en-ciel', price: 1200, desc: 'Un long ruban multicolore.' },

    { id: 'classic', slot: 'fx', name: 'Classique', price: 0, desc: 'Flammes orange et poussière.' },
    { id: 'plasma', slot: 'fx', name: 'Plasma', price: 180, desc: 'Flammes et éclats bleus.' },
    { id: 'toxic', slot: 'fx', name: 'Acide', price: 180, desc: 'Flammes et éclats verts.' },
    { id: 'frost', slot: 'fx', name: 'Givre', price: 240, desc: 'Flammes glacées et flocons.' },
    { id: 'sakura', slot: 'fx', name: 'Cerisier', price: 300, desc: 'Flammes roses et pétales.' },
    { id: 'pixel', slot: 'fx', name: 'Pixel', price: 360, desc: 'Des éclats carrés, comme sur une vieille console.' },
    { id: 'confetti', slot: 'fx', name: 'Confettis', price: 450, desc: 'Chaque impact devient une fête.' },
    { id: 'magma', slot: 'fx', name: 'Magma', price: 600, desc: 'Une lave épaisse et brûlante.' },
    { id: 'royal', slot: 'fx', name: 'Royal', price: 900, desc: 'Flammes violettes et étoiles dorées.' },
];

// Rareté affichée dans la boutique, d’après le prix.
export const tier = (it) => (it.price > 1500 ? 4 : it.price > 600 ? 3 : it.price > 200 ? 2 : 1);
export const TIERS = ['', 'Commun', 'Rare', 'Épique', 'Légendaire'];

const BY_ID = new Map(CATALOG.map((it) => [it.slot + ':' + it.id, it]));
export const getItem = (slot, id) => BY_ID.get(slot + ':' + id) || null;
export const keyOf = (it) => it.slot + ':' + it.id;
export const isOwned = (s, it) => it.price === 0 || s.owned.includes(keyOf(it));
export const isEquipped = (s, it) => s.equip[it.slot] === it.id;

export function buy(s, it) {
    if (isOwned(s, it)) return { ok: false, reason: 'owned' };
    if (!(s.coins >= it.price)) return { ok: false, reason: 'poor', missing: it.price - s.coins };
    s.coins -= it.price;
    s.owned.push(keyOf(it));
    s.equip[it.slot] = it.id;
    return { ok: true };
}

export function equip(s, it) {
    if (!isOwned(s, it)) return false;
    s.equip[it.slot] = it.id;
    return true;
}

export function unequip(s, slot) {
    s.equip[slot] = DEFAULTS[slot];
}

export function cleanOwned(list) {
    return Array.isArray(list) ? [...new Set(list)].filter((k) => BY_ID.has(k) && BY_ID.get(k).price > 0) : [];
}

export function cleanEquip(raw, owned) {
    const out = { ...DEFAULTS };
    for (const slot of Object.keys(DEFAULTS)) {
        const it = raw && typeof raw === 'object' ? getItem(slot, raw[slot]) : null;
        if (it && isOwned({ owned }, it)) out[slot] = it.id;
    }
    return out;
}

const MULT = ['power', 'vx', 'vy', 'gauge', 'drag', 'grav', 'fall', 'bounce', 'armor', 'tank', 'roll', 'gain', 'luck'];

export function stats(equipped) {
    const S = { power: 1, vx: 1, vy: 1, gauge: 1, drag: 1, grav: 1, fall: 1, bounce: 1, armor: 1, tank: 1, roll: 1, gain: 1, luck: 1, shield: 0, gum: 0, perfect: 0, springy: 0, magnet: 0, smash: 0, glide: 0, rocket: 0, chute: 0, jet: null, fuel: 0 };
    for (const slot of Object.keys(SLOTS)) {
        const it = getItem(slot, equipped[slot]);
        if (!it || !it.mod) continue;
        for (const [k, v] of Object.entries(it.mod)) S[k] = MULT.includes(k) ? S[k] * v : v;
    }
    S.fuel = S.jet ? S.jet.fuel * S.tank : 0;
    return S;
}

const pct = (v) => (v >= 1 ? '+' : '−') + Math.round(Math.abs(v - 1) * 100) + '\u00a0%';
const PERFECT_ZONE = .13; // largeur de base de la zone, voir PERFECT dans game.js
const CHIP = {
    power: (v) => ['Puissance ' + pct(v), v >= 1],
    vx: (v) => ['Vitesse avant ' + pct(v), v >= 1],
    vy: (v) => ['Hauteur ' + pct(v), v >= 1],
    springy: (v) => [v + ' rebonds renforcés', true],
    gauge: (v) => ['Vitesse jauge ' + pct(v), v <= 1],
    perfect: (v) => ['Zone « Parfait » ' + pct(1 + v / PERFECT_ZONE), true],
    drag: (v) => ['Résistance de l’air ' + pct(v), v <= 1],
    grav: (v) => ['Gravité ' + pct(v), v <= 1],
    fall: (v) => ['Vitesse de chute ' + pct(v), v <= 1],
    bounce: (v) => ['Rebond au sol ' + pct(v), v >= 1],
    armor: (v) => ['Pertes aux chocs ' + pct(v), v <= 1],
    magnet: (v) => ['Portée ' + (v / 40).toFixed(1).replace('.', ',') + ' m', true],
    glide: () => ['Vol plané', true],
    smash: (v) => ['+' + v + ' pièces par mur', true],
    chute: () => ['Chute plafonnée + plané', true],
    rocket: () => ['1 relance par partie', true],
    roll: (v) => ['Freinage au sol ' + pct(v), v <= 1],
    gain: (v) => ['Récompense de distance ' + pct(v), v >= 1],
    luck: (v) => ['Pièces rares ×' + v, true],
    shield: (v) => [v + ' pièges annulés', true],
    gum: () => ['1 bulle par partie', true],
    tank: (v) => ['Énergie ' + pct(v), v >= 1],
    jet: (j) => ['Énergie ' + j.fuel.toFixed(1).replace('.', ',') + ' s', true],
};

export function chips(it) {
    const out = [];
    for (const [k, v] of Object.entries(it.mod || {})) {
        const [text, good] = CHIP[k](v);
        out.push({ text, good });
        if (k === 'jet') out.push({ text: v.fwd > v.up ? 'Poussée avant' : 'Poussée vers le haut', good: true });
    }
    return out;
}
