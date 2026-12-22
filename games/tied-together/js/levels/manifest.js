// MONDES : un monde = une page du menu et un seul fichier worldN.js, liste de ses niveaux. Numérotés à la suite : monde 1 = 1..20, monde 2 = 21..40…
// Ajouter un monde : une ligne ici + son fichier. Ajouter un niveau : le mettre en fin de liste et augmenter « levels ».
const CONFIG = [
  { id: 'world1', name: 'Prairie', theme: 'meadow', levels: 20 },
  { id: 'world2', name: 'Forêt', theme: 'forest', levels: 20 },
  { id: 'world3', name: 'Montagne', theme: 'mountain', levels: 20 },
  { id: 'world4', name: 'Usine', theme: 'factory', levels: 20 },
  { id: 'world5', name: 'Ciel', theme: 'sky', levels: 20 },
];
let n = 1;
export const WORLDS = CONFIG.map((w) => { const r = { ...w, first: n, last: n + w.levels - 1 }; n += w.levels; return r; });
export const COUNT = n - 1;
export const worldOf = (g) => WORLDS.findIndex((w) => g >= w.first && g <= w.last);
export const label = (g) => { const w = worldOf(g); return `${WORLDS[w].name} · Niveau ${g - WORLDS[w].first + 1}`; };
export const loadLevel = async (g) => { const w = WORLDS[worldOf(g)]; return (await import(`./${w.id}.js`)).default[g - w.first]; };
