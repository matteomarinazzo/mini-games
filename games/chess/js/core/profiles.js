export const CATS = ['Débutant', 'Facile', 'Moyen', 'Fort', 'Expert', 'Maître'];
export const PROFILES = [
  ['Débutant', 'Mathis', 'Corbel', 'prudent'], ['Débutant', 'Lila', 'Fontanel', 'agressif'], ['Débutant', 'Noé', 'Brandel', 'solide'],
  ['Facile', 'Jade', 'Marcellin', 'solide'], ['Facile', 'Hugo', 'Peyrard', 'agressif'], ['Facile', 'Zoé', 'Aubrac', 'prudent'], ['Facile', 'Tom', 'Veyrier', 'solide'],
  ['Moyen', 'Camille', 'Dorsel', 'solide'], ['Moyen', 'Lucas', 'Ferrand', 'agressif'], ['Moyen', 'Alix', 'Montbel', 'prudent'], ['Moyen', 'Elsa', 'Garance', 'solide'],
  ['Fort', 'Raphaël', 'Sauvin', 'agressif'], ['Fort', 'Manon', 'Delcourt', 'prudent'], ['Fort', 'Victor', 'Laroque', 'solide'],
  ['Expert', 'Iris', 'Valmont', 'solide'], ['Expert', 'Maxime', 'Cassel', 'agressif'], ['Expert', 'Nina', 'Orsolle', 'prudent'],
  ['Maître', 'Arthur', 'Belmont', 'solide'], ['Maître', 'Clara', 'Wessel', 'agressif'], ['Maître', 'Oscar', 'Lindal', 'prudent']
].map(([cat, f, l, style], i) => ({ id: 'p' + String(i + 1).padStart(2, '0'), cat, name: f + ' ' + l, style }))
  .sort((a, b) => CATS.indexOf(a.cat) - CATS.indexOf(b.cat));
