export const COLORS = {
  white: { name: 'Blanc', hex: '#f3efe6' },
  black: { name: 'Noir', hex: '#1c1916' },
  red: { name: 'Rouge', hex: '#e03131' },
  yellow: { name: 'Jaune', hex: '#e6b325' },
  green: { name: 'Vert', hex: '#2f9e44' },
  blue: { name: 'Bleu', hex: '#3b82f6' }
};

const closed = (id, name, desc) => ({ id, name, desc, playable: false, seats: 0, colors: [], order: [], teams: null });

export const MODES = [
  {
    id: 'classic', name: 'Classique', desc: 'Deux joueurs. Échiquier.', playable: true, seats: 2,
    colors: ['white', 'black'], order: ['white', 'black'], teams: null
  },
  {
    id: 'three', name: 'À trois', desc: 'Trois joueurs. Hexagone. Chacun pour soi.', playable: true, seats: 3,
    colors: ['white', 'black', 'red'], order: ['white', 'black', 'red'], teams: null
  },
  {
    id: 'four-hands', name: 'Quatre mains', desc: 'Quatre joueurs. Croix. Équipes face à face. Jaune avec rouge, contre vert avec bleu.', playable: true, seats: 4,
    colors: ['yellow', 'green', 'red', 'blue'], order: ['yellow', 'green', 'red', 'blue'], teams: [[0, 2], [1, 3]]
  },
  {
    id: 'four-hands-2', name: 'Quatre mains II', desc: 'Coéquipiers côte à côte.', playable: true, seats: 4,
    colors: ['yellow', 'green', 'red', 'blue'], order: ['yellow', 'green', 'red', 'blue'], teams: [[0, 2], [1, 3]]
  },
  {
    id: 'double', name: 'Double échecs', desc: 'Deux échiquiers reliés.', playable: true, seats: 4,
    colors: ['yellow', 'green', 'red', 'blue'], order: ['yellow', 'green', 'red', 'blue'], teams: [[0, 2], [1, 3]]
  },
  {
    id: 'circular-small', name: 'Échecs circulaires', desc: 'Petit anneau circulaire.', playable: true, seats: 4,
    colors: ['yellow', 'green', 'red', 'blue'], order: ['yellow', 'green', 'red', 'blue'], teams: [[0, 2], [1, 3]]
  },
  closed('circular-large', 'Grands échecs circulaires', 'Grand anneau.'),
  closed('four-players', 'Échecs à quatre joueurs', 'Quatre demi-échiquiers.'),

  closed('four-curves', 'Quatre courbures', 'Grille circulaire.'),
  //closed('half-boards', 'Quatre demi-échecs', 'Demi-planches reliées.') TODO (pas affiché une nouvelle ligne dans le menu)
];
