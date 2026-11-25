// Données des maps : des polygones (mètres), un seul tableau. Pour en ajouter : une entrée dans LIST (poly + jack, + blocks si besoin), rien d’autre.
// Échelle réelle : boule 7,5 cm, cochonnet 3 cm, bordures 10 cm, terrain officiel 4 × 15 m, cochonnet à 6–10 m du pas de tir.
// Terrain : x (+x = gauche à l’écran, vu du pas de tir), z croît vers le fond. Pas de tir unique : START = (0 ; 0,5), toujours dans le polygone, près du bord z = 0.
// poly : sommets [x, z] ; blocks : obstacles pleins (rectangles ou polygones) posés sur le terrain ; jack : [x, z] du cochonnet ; thr = moyenne max (m) pour débloquer la map suivante ; len = distance max d’un lancer (défaut : sommet le plus éloigné du pas de tir).
// Les bords du polygone et les blocs sont des MURS pleins : la boule rebondit dessus, elle ne les franchit jamais (voir core/physics.js).
(function () {
  const M = window.Petanque = window.Petanque || {};
  const START = [0, .5], R2 = (v) => Math.round(v * 100) / 100;
  const rect = (w, d) => [[-w / 2, 0], [w / 2, 0], [w / 2, d], [-w / 2, d]];
  const blk = (x, z, w, d) => [[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2]];
  const circle = (r, n = 32) => Array.from({ length: n }, (_, i) => { const a = i / n * 2 * Math.PI; return [R2(r * Math.cos(a)), R2(r + r * Math.sin(a))]; });
  /** Étoile à 5 branches, une pointe vers le joueur, coupée à `cut` m de la pointe pour laisser la place du pas de tir. → { poly, c : centre } */
  function star(R, r0, cut) {
    const v = Array.from({ length: 10 }, (_, k) => { const a = (-90 + k * 36) * Math.PI / 180, q = k % 2 ? r0 : R; return [q * Math.cos(a), q * Math.sin(a)]; }), y0 = -R + cut, out = [];
    v.forEach((a, i) => { const b = v[(i + 1) % 10], ai = a[1] >= y0, bi = b[1] >= y0; if (ai) out.push(a); if (ai !== bi) { const t = (y0 - a[1]) / (b[1] - a[1]); out.push([a[0] + t * (b[0] - a[0]), y0]); } });
    return { poly: out.map((p) => [R2(p[0]), R2(p[1] - y0)]), c: [0, R - cut] };
  }
  const ST = star(6, 3.1, 2);
  const LIST = [
    { id: 'gravier', name: 'Le Gravier', kind: 'Terrain officiel 4 × 15 m', poly: rect(4, 15), jack: [0, 8], thr: 1.5, icon: '⚪', len: 15 },
    { id: 'place', name: 'La Place', kind: 'Rond ⌀ 9 m, un plot', poly: circle(4.5), blocks: [blk(.4, 4, .5, .5)], jack: [-3.6, 5.5], thr: 1.3, icon: '🔵' },
    { id: 'pointe', name: 'La Pointe', kind: 'Triangle, un plot', poly: [[-3, 0], [3, 0], [0, 15]], blocks: [blk(0, 6.5, .8, .4)], jack: [.4, 9.9], thr: 1.2, icon: '🔺' },
    { id: 'alveole', name: 'L’Alvéole', kind: 'Hexagone, deux plots', poly: [[-2, 0], [2, 0], [4.5, 6], [2, 12], [-2, 12], [-4.5, 6]], blocks: [blk(-1, 4.6, .5, .5), blk(1.8, 8, .5, .5)], jack: [-2.8, 8.7], thr: 1.0, icon: '⬢' },
    { id: 'coude', name: 'Le Coude', kind: 'En L', poly: [[-2, 0], [2, 0], [2, 5], [7, 5], [7, 10], [-2, 10]], jack: [6.4, 6.3], thr: 1.0, icon: '📐' },
    { id: 'fer', name: 'Le Fer à cheval', kind: 'En U', poly: [[-5, 0], [5, 0], [5, 10], [1.8, 10], [1.8, 4], [-1.8, 4], [-1.8, 10], [-5, 10]], jack: [3.6, 8.3], thr: 1.0, icon: '🧲' },
    { id: 'sablier', name: 'Le Sablier', kind: 'Sablier', poly: [[-3, 0], [3, 0], [1, 6], [3.5, 12], [-3.5, 12], [-1, 6]], jack: [1.6, 9.1], thr: .9, icon: '⏳' },
    { id: 'lacet', name: 'Le Lacet', kind: 'En Z', poly: [[-2, 0], [2, 0], [2, 5], [6, 5], [6, 14], [2, 14], [2, 9], [-2, 9]], jack: [5.2, 8.7], thr: .9, icon: '🐍' },
    { id: 'etoile', name: 'L’Étoile', kind: 'Étoile', poly: ST.poly, jack: [2.8, 7.5], thr: .8, icon: '⭐' },
    { id: 'croix', name: 'La Croix', kind: 'Croix', poly: [[-1.5, 0], [1.5, 0], [1.5, 5], [6, 5], [6, 8], [1.5, 8], [1.5, 13], [-1.5, 13], [-1.5, 8], [-6, 8], [-6, 5], [-1.5, 5]], jack: [-5.2, 6.3], thr: .8, icon: '➕' },
  ];
  M.START = START;
  /** Position du cochonnet [x, z] d’une map. */
  M.jackPos = (m) => [m.jack[0], m.jack[1]];
  const area = (p) => { let a = 0; p.forEach((q, i) => { const r = p[(i + 1) % p.length]; a += q[0] * r[1] - r[0] * q[1]; }); return a; };
  const ccw = (p) => area(p) < 0 ? p.slice().reverse() : p.slice();   // sens trigonométrique (x, z)
  M.maps = {}; M.mapList = [];
  for (const m of LIST) {
    const poly = ccw(m.poly), blocks = (m.blocks || []).map(ccw);
    const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]), far = Math.max(...poly.map((p) => Math.hypot(p[0] - START[0], p[1] - START[1]))), len = m.len || Math.round(far * 10) / 10;
    M.maps[m.id] = Object.assign({ start: START }, m, { poly, blocks, xmin: Math.min(...xs), xmax: Math.max(...xs), zmax: Math.max(...zs), len, d: len });
    M.mapList.push({ id: m.id, name: m.name, icon: m.icon, thr: m.thr, info: m.kind });
  }
})();
