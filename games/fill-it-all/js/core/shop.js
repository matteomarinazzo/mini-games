export const SKINS = [
    { id: 'cyan', name: 'Classique', color: '#22d3ee', price: 0 },
    { id: 'rouge', name: 'Rouge', color: '#ef4444', price: 50 },
    { id: 'orange', name: 'Orange', color: '#f97316', price: 50 },
    { id: 'bleu', name: 'Bleu', color: '#3b82f6', price: 75 },
    { id: 'vert', name: 'Vert', color: '#22c55e', price: 100 },
    { id: 'or', name: 'Or', color: '#facc15', price: 100 },
    { id: 'ciel', name: 'Ciel', color: '#38bdf8', price: 125 },
    { id: 'citron', name: 'Citron', color: '#a3e635', price: 125 },
    { id: 'turquoise', name: 'Turquoise', color: '#14b8a6', price: 125 },
    { id: 'corail', name: 'Corail', color: '#fb7185', price: 150 },
    { id: 'violet', name: 'Violet', color: '#a855f7', price: 150 },
    { id: 'rose', name: 'Rose', color: '#ec4899', price: 150 },
    { id: 'indigo', name: 'Indigo', color: '#6366f1', price: 175 },
    { id: 'saumon', name: 'Saumon', color: '#fdba74', price: 175 },
    { id: 'menthe', name: 'Menthe', color: '#6ee7b7', price: 200 },
    { id: 'bordeaux', name: 'Bordeaux', color: '#be123c', price: 200 },
    { id: 'prune', name: 'Prune', color: '#7e22ce', price: 200 },
    { id: 'magenta', name: 'Magenta', color: '#d946ef', price: 225 },
    { id: 'lavande', name: 'Lavande', color: '#c4b5fd', price: 225 },
    { id: 'bronze', name: 'Bronze', color: '#b45309', price: 250 },
    { id: 'ardoise', name: 'Ardoise', color: '#64748b', price: 250 },
    { id: 'argent', name: 'Argent', color: '#cbd5e1', price: 300 },
    { id: 'neige', name: 'Neige', color: '#f1f5f9', price: 400 },
];

export const GEAR = [
    { id: 'none', name: 'Aucun', price: 0 },
    { id: 'shades', name: 'Lunettes', price: 80 },
    { id: 'mustache', name: 'Moustache', price: 100 },
    { id: 'monocle', name: 'Monocle', price: 120 },
    { id: 'headband', name: 'Bandeau', price: 100 },
    { id: 'antenna', name: 'Antenne', price: 100 },
    { id: 'bowtie', name: 'Nœud papillon', price: 130 },
    { id: 'flower', name: 'Fleur', price: 140 },
    { id: 'cap', name: 'Casquette', price: 150 },
    { id: 'beanie', name: 'Bonnet', price: 150 },
    { id: 'beard', name: 'Barbe', price: 180 },
    { id: 'party', name: 'Chapeau de fête', price: 180 },
    { id: 'catears', name: 'Oreilles de chat', price: 200 },
    { id: 'bunny', name: 'Oreilles de lapin', price: 200 },
    { id: 'horns', name: 'Cornes', price: 220 },
    { id: 'cowboy', name: 'Cowboy', price: 250 },
    { id: 'halo', name: 'Auréole', price: 250 },
    { id: 'tophat', name: 'Haut-de-forme', price: 300 },
    { id: 'wizard', name: 'Sorcier', price: 350 },
    { id: 'crown', name: 'Couronne', price: 500 },
];

export const EFFECTS = [
    { id: 'none', name: 'Peinture unie', price: 0 },
    { id: 'stripes', name: 'Rayures', price: 80, fx: 'stripes' },
    { id: 'dots', name: 'Pois', price: 80, fx: 'dots' },
    { id: 'checker', name: 'Damier', price: 150, fx: 'checker' },
    { id: 'bricks', name: 'Briques', price: 150, fx: 'bricks' },
    { id: 'sparks', name: 'Étincelles', price: 200, pt: 'spark' },
    { id: 'neon', name: 'Néon', price: 250, fx: 'neon' },
    { id: 'bubbles', name: 'Bulles', price: 250, pt: 'bubble' },
    { id: 'snow', name: 'Flocons', price: 250, pt: 'snow' },
    { id: 'smoke', name: 'Fumée', price: 250, pt: 'smoke' },
    { id: 'confetti', name: 'Confettis', price: 300, pt: 'confetti' },
    { id: 'hearts', name: 'Cœurs', price: 350, pt: 'heart' },
    { id: 'stars', name: 'Étoiles', price: 400, fx: 'stars', pt: 'star' },
    { id: 'glitter', name: 'Paillettes', price: 450, fx: 'glitter', pt: 'glitter' },
    { id: 'candy', name: 'Bonbon', price: 450, fx: 'candy', pt: 'confetti' },
    { id: 'ocean', name: 'Océan', price: 600, fx: 'ocean', pt: 'bubble' },
    { id: 'fire', name: 'Flammes', price: 700, fx: 'fire', pt: 'flame' },
    { id: 'rainbow', name: 'Arc-en-ciel', price: 1000, fx: 'rainbow', pt: 'rainbow' },
];

export const CATS = { skins: SKINS, gear: GEAR, effects: EFFECTS };
export const EQ = { skins: 'skin', gear: 'gear', effects: 'effect' };
export const FREE = { skin: SKINS[0].id, gear: GEAR[0].id, effect: EFFECTS[0].id };

export const isOwned = (s, cat, it) => it.price === 0 || s.owned[cat].includes(it.id);

const mix = (a, b, t) => 'rgb(' + a.map((v, i) => Math.round(v + (b[i] - v) * t)).join() + ')';

export function theme(hex) {
    const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const w = [255, 255, 255], k = [0, 0, 0];
    return { '--paint': hex, '--p-hi': mix(c, w, .6), '--p-lo': mix(c, k, .2), '--f0': mix(c, k, .12), '--f1': mix(c, k, .5), '--s0': mix(c, k, .3), '--s1': mix(c, k, .62) };
}
