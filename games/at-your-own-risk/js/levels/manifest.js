// MONDES : un monde = une page du menu (flèches ‹ › pour changer de monde).
//   levels   : nombre de niveaux du monde (numérotés à la suite : monde 1 = 1..20, monde 2 = 21..40, etc.), tous dans le fichier <id>.js
//   made     : niveaux déjà créés (si absent = tous) ; les suivants restent bloqués dans le menu
//   released : false = tout est bloqué + « Coming soon » ; true = le 1er niveau se débloque quand le monde précédent est fini
// Pour ajouter un monde : une ligne ici + son fichier worldN.js + sa palette dans themes.js. Rien d'autre à modifier.
// MODE TEST : true = tous les niveaux créés s'ouvrent avec game.html?level=N, et chaque scène d'un niveau à plusieurs scènes (niveaux 40 et 60) devient un point de reprise.
//   « Recommencer » repart de la scène où on est mort ; le bouton ↻ en haut repart du début du niveau.
//   Sans effet en ligne : ne marche qu'en local (localhost, 192.168..., 10...). false = comme un vrai joueur, niveaux verrouillés compris.
export const TEST = false;

const CONFIG = [
    { id: 'world1', name: 'Monde 1', levels: 20, released: true },
    { id: 'world2', name: 'Monde 2', levels: 20, released: true },
    { id: 'world3', name: 'Monde 3', levels: 20, released: true },
    { id: 'world4', name: 'Monde 4', levels: 20, made: 3, released: false },
];

let n = 1;
export const WORLDS = CONFIG.map(w => { const r = { ...w, first: n, last: n + w.levels - 1, lastMade: n + (w.made ?? w.levels) - 1 }; n += w.levels; return r; });
export const COUNT = n - 1;                                           // nombre total de niveaux (tous mondes)
export const worldOf = lvl => WORLDS.findIndex(w => lvl >= w.first && lvl <= w.last); // index du monde d'un niveau (-1 si inconnu)
