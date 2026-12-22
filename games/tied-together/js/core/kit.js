// Briques des niveaux. Unité = 1 case (32 px), y vers le bas. Un niveau = une liste de briques, voir js/levels/.
// Signaux : une brique avec « id » émet (plaque, levier, clé) ; une brique avec « on » écoute : 'a', '!a', 'a&b', 'a|b'.
export const kit = {
  solid: (x, y, w = 1, h = 1) => ({ k: 'solid', x, y, w, h }),                              // décor plein ; la corde s'enroule sur ses coins
  plat: (x, y, w = 3) => ({ k: 'plat', x, y, w, h: .4, way: 1 }),                          // passerelle traversable par le dessous
  spike: (x, y, w = 1, h = 1, d = 'u') => ({ k: 'spike', x, y, w, h, d }),                 // d : u (pointe en haut), d, l, r
  plate: (x, y, id, o = {}) => ({ k: 'plate', x, y, w: 1, h: 1, id, ...o }),                // plaque ; need: 1, 2, 'half', 'all' ; hold: durée ; latch: reste enfoncée
  button: (x, y, id, o = {}) => ({ k: 'plate', x, y, w: 1, h: 1, id, latch: 1, ...o }),
  lever: (x, y, id) => ({ k: 'lever', x, y, w: 1, h: 1, id }),
  key: (x, y, id) => ({ k: 'key', x, y, w: 1, h: 1, id }),
  door: (x, y, h, on, o = {}) => ({ k: 'door', x, y, w: 1, h, on, ...o }),
  mover: (x, y, w, to, per, o = {}) => ({ k: 'mover', x, y, w, h: .5, to, per, way: 1, ...o }),   // va-et-vient ; o.on = ne bouge que si le signal est actif
  lift: (x, y, w, to, per, on, o = {}) => ({ k: 'mover', x, y, w, h: .5, to, per, on, sig: 1, way: 1, ...o }), // va au bout si le signal est actif, revient sinon
  wheel: (x, y, w, circ, per, o = {}) => ({ k: 'mover', x, y, w, h: .5, circ, per, way: 1, ...o }),        // plateforme en cercle
  block: (x, y, w, h, to, per, o = {}) => ({ k: 'mover', x, y, w, h, to, per, ...o }),       // bloc plein mobile : pousse et écrase
  fall: (x, y, w = 2, wait = 32) => ({ k: 'fall', x, y, w, h: .5, way: 1, wait }),
  blink: (x, y, w, per, ph = 0, o = {}) => ({ k: 'blink', x, y, w, h: .5, per, ph, way: 1, ...o }),
  crate: (x, y, o = {}) => { const s = o.s || 1; return { k: 'crate', x, y, w: s, h: s, need: 1, m: 1, ...o }; },
  spring: (x, y, v = 13, vx = 0) => ({ k: 'spring', x, y, w: 1, h: 1, v, vx }),
  hook: (x, y, o = {}) => ({ k: 'hook', x, y, w: 1, h: 1, ...o }),                         // crochet : un joueur s'y suspend
  peg: (x, y) => ({ k: 'peg', x, y, w: 1, h: 1 }),                                         // poulie : seule la corde la touche
  saw: (x, y, r = .8, to = null, per = 0, o = {}) => ({ k: 'saw', x, y, w: 1, h: 1, r, to: to || [0, 0], per, ...o }),
  laser: (x, y, w, h, o = {}) => ({ k: 'laser', x, y, w, h, ...o }),
  wind: (x, y, w, h, ax, ay = 0, o = {}) => ({ k: 'zone', t: 'wind', x, y, w, h, ax, ay, ...o }),
  lowg: (x, y, w, h, g = .4) => ({ k: 'zone', t: 'lowg', x, y, w, h, g }),
  ice: (x, y, w) => ({ k: 'ice', x, y, w, h: 1 }),
  belt: (x, y, w, v, o = {}) => ({ k: 'belt', x, y, w, h: 1, v, ...o }),                   // tapis ; alt = vitesse relative quand « on » est faux
  scale: (x, y, w, x2, y2, range, pair = 's') => [{ k: 'scale', x, y, w, h: .5, range, pair, b: 1, way: 1 }, { k: 'scale', x: x2, y: y2, w, h: .5, range, pair, way: 1 }],
  cp: (x, y) => ({ k: 'cp', x, y, w: 1, h: 1 }),
  exit: (x, y, on) => ({ k: 'exit', x, y, w: 3, h: 2, on }),                                // (x, y) = case en haut à gauche, 3 × 2
};
