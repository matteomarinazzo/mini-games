// Sauvegarde (clé « golf »), clubs, parcours et carrière : partagés par le menu et le jeu, sans DOM.
(function () {
  const M = globalThis.Golf = globalThis.Golf || {}, KEY = 'golf';
  const obj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);

  // ── Sauvegarde : un contenu illisible n'est jamais jeté, il est gardé tel quel dans « bad » ──
  const DEF = () => ({ v: 1, lang: 'fr', sound: true, ai: 1, mode: 'solo', map: '1', cart: true, len: {}, maps: {}, hist: [], run: null, room: '' });
  function read() {
let raw = null; try { raw = localStorage.getItem(KEY); } catch (e) { return { ok: false, d: DEF() }; }
    if (raw === null) return { ok: true, d: DEF() };
    try { const d = JSON.parse(raw); if (obj(d)) { for (const k of ['maps', 'len']) if (!obj(d[k])) delete d[k]; if (!Array.isArray(d.hist)) delete d.hist; return { ok: true, d: Object.assign(DEF(), d) }; } } catch (e) { /* illisible */ }
    return { ok: true, d: Object.assign(DEF(), { bad: raw.slice(0, 20000) }) };
  }
  /** Relit la clé, applique les champs et réécrit ; renvoie false si le stockage est indisponible. */
  function patch(o) {
    const s = read(); if (!s.ok) return false;
    Object.assign(s.d, typeof o === 'function' ? o(s.d) || {} : o);
    try { localStorage.setItem(KEY, JSON.stringify(s.d)); return true; } catch (e) { return false; }
  }
  M.store = { read: () => read().d, patch };
  /** Pseudo commun à tout le site (profil et autres jeux). */
  const NAME = 'mg_player_name', tidy = (v) => String(v || '').trim().slice(0, 15);
  M.name = { get: () => { try { return tidy(localStorage.getItem(NAME)); } catch (e) { return ''; } }, set: (v) => { v = tidy(v); if (v && v !== M.name.get()) try { localStorage.setItem(NAME, v); } catch (e) { /* stockage indisponible */ } } };

  // ── Clubs : v vitesse de balle max (m/s), a angle de départ (°), da réglage possible (°), w backspin (tr/min), acc dispersion (°), lie = rendement [départ, fairway, semi-rough, rough, sable] ──
  const CLUBS = [
    { id: 'DR', name: 'Driver', kind: 'Bois', v: 64.3, a: 11.5, da: [-4, 5], w: 2500, acc: 1.5, lie: [1, .86, .7, .5, .35], carry: 0 },
    { id: '3B', name: 'Bois 3', kind: 'Bois', v: 58.5, a: 12.5, da: [-4, 6], w: 3400, acc: 1.25, lie: [1, 1, .84, .62, .42], carry: 0 },
    { id: 'HY', name: 'Hybride', kind: 'Hybride', v: 54.1, a: 13.8, da: [-5, 7], w: 4200, acc: 1, lie: [1, 1, .93, .78, .5], carry: 0 },
    { id: 'F3', name: 'Fer 3', kind: 'Fer', v: 51.4, a: 13, da: [-5, 7], w: 4300, acc: 1.05, lie: [1, 1, .9, .7, .52], carry: 0 },
    { id: 'F5', name: 'Fer 5', kind: 'Fer', v: 47.2, a: 15.5, da: [-6, 8], w: 5200, acc: .9, lie: [1, 1, .92, .76, .58], carry: 0 },
    { id: 'F7', name: 'Fer 7', kind: 'Fer', v: 43.7, a: 19, da: [-7, 9], w: 6500, acc: .75, lie: [1, 1, .94, .81, .62], carry: 0 },
    { id: 'F9', name: 'Fer 9', kind: 'Fer', v: 39.7, a: 24, da: [-8, 10], w: 7800, acc: .65, lie: [1, 1, .96, .86, .68], carry: 0 },
    { id: 'PW', name: 'Pitching wedge', kind: 'Wedge', v: 36, a: 28.5, da: [-10, 10], w: 8600, acc: .55, lie: [1, 1, .97, .9, .74], carry: 0 },
    { id: 'SW', name: 'Sand wedge', kind: 'Wedge', v: 31.1, a: 35, da: [-12, 12], w: 9200, acc: .5, lie: [1, 1, .98, .93, .95], carry: 0 },
    { id: 'LW', name: 'Lob wedge', kind: 'Wedge', v: 27, a: 43, da: [-14, 12], w: 9200, acc: .5, lie: [1, 1, .98, .93, .86], carry: 0 },
    { id: 'PT', name: 'Putter', kind: 'Putter', v: 6.6, a: 1.2, da: [0, 2], w: 0, acc: .08, lie: [1, 1, .75, .5, .35], carry: 0, putt: true },
  ];
  M.clubs = CLUBS;

  // ── Parcours : size côté du monde (m), holes = [par, demi-largeur de fairway, départ, (coudes), green] ; ter relief, water lacs/rivières/mer, biome décor ──
  const COURSES = [
    {
      name: 'Vallée Verte', info: 'Vallée douce, fairways larges', desc: 'Des collines rondes, de vieux chênes et un étang : le parcours idéal pour apprendre ses clubs.', lvl: 1, need: 0, biome: 'valley', size: 880, seed: 11, club: [0, 330, 180], green: [13.5, 16.5], tilt: [0.004, 0.012], und: 0.05, bk: [1, 2, 0, 2], wind: [0.5, 2.5], light: 'matin', rocks: 26,
      ter: { y: 10, A: 5.5, L: 230, B: 1.5, LB: 72, C: 0.3, rim: 10, mtn: 190, dep: 2.4, bank: 0.03, wr: 55 },
      water: [{ l: [70, -40, 74, 44, 24] }, { r: [[128, -10], [215, 60], [250, 170], [330, 260], [470, 300]], w: 5.5 }],
      deco: [['mill'], ['gazebo'], ['hut', 4]],
      holes: [[4, 21.5, [-56, 259], [-39, 80], [-25, -31]], [3, 20.3, [40, 25], [165, 85]], [4, 22.7, [230, 70], [180, -96], [115, -149]], [5, 22.5, [87, -111], [-90, -105], [-158, -55], [-294, 18]], [4, 22.2, [-334, -41], [-211, -114], [-125, -177]], [3, 19.2, [-70, -174], [44, -182]], [4, 20.4, [41, -260], [193, -229], [279, -178]], [5, 22.3, [248, -108], [299, 61], [300, 169], [378, 235]], [4, 19.2, [341, 283], [215, 219], [94, 268]]],
    },
    {
      name: 'Golf du Lac', info: 'L’eau borde presque chaque trou', desc: 'Un grand lac au milieu du domaine, des bouleaux et des pontons. Garde la balle au sec.', lvl: 2, need: 22, biome: 'lake', size: 930, seed: 23, club: [-330, 40, 90], green: [12.5, 15.5], tilt: [0.006, 0.016], und: 0.06, bk: [1, 3, 1, 2], wind: [1, 4], light: 'jour', rocks: 34,
      ter: { y: 8, A: 4.5, L: 260, B: 1.4, LB: 66, C: 0.3, rim: 14, mtn: 380, dep: 3, bank: 0.028, wr: 70 },
      water: [{ l: [40, 10, 165, 96, -18] }, { r: [[180, 70], [300, 160], [350, 290], [480, 380]], w: 7 }, { l: [-150, -270, 46, 30, 30] }],
      deco: [['gazebo'], ['gazebo'], ['hut', 5]],
      holes: [[4, 18.8, [-232, 2], [-135, 112], [-151, 243]], [3, 17.8, [-81, 271], [-70, 139]], [4, 18.3, [-24, 144], [152, 101], [220, 150]], [5, 17.2, [265, 231], [305, 97], [224, -85], [148, -120]], [4, 19.9, [180, -165], [56, -294], [-28, -298]], [3, 18.5, [-13, -238], [90, -161]], [4, 19.1, [75, -119], [-60, -83], [-147, -6]], [5, 18.8, [-177, -61], [-76, -210], [-97, -295], [-213, -352]], [4, 17.7, [-234, -311], [-208, -175], [-274, -63]]],
    },
    {
      name: 'La Pinède', info: '12 trous taillés dans les pins', desc: 'De longs couloirs sous les grands pins. La précision compte plus que la puissance.', lvl: 3, need: 46, biome: 'forest', size: 1060, seed: 37, club: [20, 400, 180], green: [12, 14.5], tilt: [0.008, 0.018], und: 0.07, bk: [1, 2, 1, 2], wind: [0.5, 3], light: 'brume', rocks: 60,
      ter: { y: 11, A: 7.5, L: 210, B: 2.1, LB: 62, C: 0.45, rim: 16, mtn: 230, dep: 2.2, bank: 0.04, wr: 48 },
      water: [{ l: [-120, 30, 52, 34, 40] }, { l: [210, -140, 60, 36, -20] }, { r: [[-90, 55], [-60, 160], [-140, 260], [-260, 330], [-400, 420], [-540, 440]], w: 4.5 }],
      deco: [['hut', 6], ['gazebo']],
      holes: [[4, 17.5, [-20, 323], [112, 209], [241, 201]], [5, 15.5, [298, 217], [384, 91], [430, -14], [402, -176]], [3, 16.9, [441, -243], [433, -403]], [4, 15.2, [374, -414], [200, -416], [108, -467]], [4, 16.8, [101, -390], [-64, -246], [-172, -212]], [3, 17.6, [-167, -285], [-222, -420]], [4, 17, [-272, -404], [-339, -241], [-442, -163]], [5, 17.9, [-429, -88], [-280, -29], [-180, -56], [-35, -155]], [4, 17.9, [24, -153], [195, -38], [253, 52]], [3, 17.9, [220, 111], [71, 62]], [4, 16, [23, 20], [-109, 168], [-169, 240]], [5, 17.7, [-245, 222], [-221, 394], [-139, 451], [2, 460]]],
    },
    {
      name: 'Les Crêtes', info: '12 trous en altitude, gros dénivelés', desc: 'Sapins, rochers et sommets enneigés. Les pentes changent la distance de chaque coup.', lvl: 4, need: 80, biome: 'mountain', size: 1100, seed: 53, club: [-380, 330, 130], green: [11.5, 14], tilt: [0.01, 0.02], und: 0.08, bk: [1, 3, 0, 2], wind: [1.5, 5.5], light: 'altitude', rocks: 150,
      ter: { y: 27, A: 14, L: 270, B: 2.6, LB: 70, C: 0.5, rim: 30, mtn: 760, tilt: [9, -12], dep: 3.5, bank: 0.05, wr: 120 },
      water: [{ l: [40, 60, 88, 52, 35] }, { r: [[-30, 90], [-130, 200], [-190, 330], [-250, 430], [-330, 560]], w: 6 }],
      deco: [['hut', 6], ['hut', 3], ['gazebo']],
      holes: [[4, 15.7, [-356, 248], [-427, 120], [-448, -22]], [5, 17.8, [-418, -66], [-231, -135], [-78, -109], [8, -127]], [3, 15.6, [58, -173], [-56, -301]], [4, 17.5, [-108, -344], [-252, -288], [-377, -326]], [4, 16.8, [-418, -388], [-221, -445], [-97, -475]], [3, 16.6, [-24, -437], [100, -398]], [4, 16.1, [177, -380], [345, -382], [432, -290]], [5, 16.2, [361, -247], [325, -65], [310, 84], [258, 152]], [4, 17.2, [238, 202], [240, 399], [198, 482]], [3, 17.6, [138, 481], [-16, 471]], [4, 15.3, [-78, 442], [-106, 288], [-66, 177]], [5, 17.7, [-144, 155], [-240, 345], [-345, 421], [-459, 398]]],
    },
    {
      name: 'Royal Golf Club', info: '18 trous de prestige', desc: 'Un domaine de luxe : manoir, fontaines, allées de cyprès et greens rapides.', lvl: 3, need: 112, biome: 'royal', size: 1320, seed: 71, club: [0, -20, 0], green: [13, 16], tilt: [0.008, 0.018], und: 0.08, bk: [2, 3, 1, 2], wind: [0.5, 3.5], light: 'dore', rocks: 24,
      ter: { y: 12, A: 6, L: 280, B: 1.6, LB: 76, C: 0.25, rim: 12, mtn: 200, dep: 2.6, bank: 0.03, wr: 60 },
      water: [{ l: [150, 170, 66, 40, 15] }, { l: [-260, -210, 72, 46, -30] }, { l: [330, -330, 58, 40, 60] }, { r: [[-210, -180], [-110, -240], [20, -290], [150, -300], [280, -320]], w: 5 }],
      deco: [['fountain'], ['gazebo'], ['gazebo'], ['stand', 17], ['hut', 9]],
      holes: [[4, 17.1, [-83, -83], [-281, -40], [-350, 29]], [4, 16.8, [-414, 56], [-552, -120], [-566, -202]], [3, 17.3, [-543, -266], [-407, -229]], [5, 18.9, [-387, -286], [-210, -337], [-77, -333], [49, -376]], [4, 17.6, [111, -342], [281, -423], [413, -483]], [4, 18.1, [478, -486], [498, -299], [539, -164]], [3, 18.7, [529, -109], [375, -138]], [4, 18.8, [346, -194], [153, -144], [5, -162]], [5, 16.2, [3, -103], [182, 33], [254, 83], [326, 213]], [4, 17.7, [397, 252], [496, 99], [508, -8]], [3, 16.2, [586, -23], [570, 104]], [4, 18.5, [576, 154], [540, 294], [583, 414]], [5, 16.9, [566, 485], [377, 436], [277, 372], [151, 393]], [4, 18.6, [183, 318], [5, 331], [-105, 370]], [4, 16.6, [-200, 369], [-319, 257], [-407, 178]], [3, 16.8, [-455, 247], [-554, 355]], [5, 18, [-559, 436], [-433, 511], [-271, 504], [-153, 417]], [4, 17.2, [-151, 321], [-101, 142], [-42, 29]]],
    },
    {
      name: 'La Corniche', info: '18 trous face à la mer', desc: 'Falaises, pins parasols et vent du large : la mer longe les plus beaux trous.', lvl: 4, need: 162, biome: 'coast', size: 1340, seed: 89, club: [-120, -330, 20], green: [12, 15], tilt: [0.008, 0.018], und: 0.08, bk: [1, 3, 1, 2], wind: [3, 8], light: 'mer', rocks: 130,
      ter: { y: 17, A: 7.5, L: 250, B: 2.2, LB: 66, C: 0.4, rim: 26, mtn: 520, dep: 9, bank: 0.16, wr: 19 },
      water: [{ sea: [0, 416, 70] }, { l: [180, -120, 52, 34, 10] }],
      deco: [['light'], ['gazebo'], ['hut', 9], ['stand', 17]],
      holes: [[4, 18.9, [-138, -230], [-98, -32], [-125, 72]], [4, 15.8, [-96, 147], [-159, 289], [-278, 345]], [3, 16.3, [-323, 356], [-455, 357]], [5, 16.6, [-449, 291], [-375, 163], [-398, 35], [-333, -124]], [4, 16.3, [-398, -146], [-476, -333], [-485, -464]], [4, 18.3, [-562, -457], [-560, -284], [-532, -181]], [3, 18.5, [-506, -137], [-543, 30]], [4, 18.8, [-542, 76], [-601, 219], [-564, 341]], [5, 18.2, [-590, 399], [-454, 427], [-284, 424], [-165, 368]], [4, 18.2, [-118, 344], [25, 329], [128, 408]], [3, 15.3, [207, 403], [221, 279]], [4, 16.6, [181, 205], [106, 69], [41, -92]], [5, 18, [92, -177], [284, -157], [395, -228], [527, -233]], [4, 18.8, [509, -172], [368, -108], [242, -78]], [4, 16.7, [297, -17], [411, 177], [423, 260]], [3, 17, [461, 333], [314, 382]], [5, 18.7, [304, 301], [259, 151], [205, -21], [107, -107]], [4, 18.8, [28, -157], [-21, -347], [-79, -407]]],
    },
    {
      name: 'Championship', info: '18 trous, niveau expert', desc: 'Green en île, bunkers profonds et tribunes : le parcours des grands tournois.', lvl: 5, need: 214, biome: 'champ', size: 1340, seed: 101, club: [40, 60, 200], green: [11.5, 14], tilt: [0.01, 0.021], und: 0.1, bk: [2, 4, 2, 3], wind: [2, 6.5], light: 'soir', rocks: 40, isle: [15],
      ter: { y: 9.5, A: 6, L: 250, B: 2, LB: 60, C: 0.35, rim: 12, mtn: 150, dep: 2.8, bank: 0.03, wr: 52 },
      water: [{ l: [-250, 150, 92, 60, 20] }, { l: [290, 250, 80, 50, -35] }, { l: [250, -260, 84, 46, 25] }, { l: [-300, -330, 56, 38, 0] }, { r: [[-180, 120], [-80, 190], [40, 240], [160, 250], [230, 260]], w: 6 }],
      deco: [['stand', 17], ['stand', 17], ['stand', 15], ['stand', 15], ['stand', 8], ['hut', 9], ['fountain']],
      holes: [[4, 16.4, [45, -63], [8, -200], [70, -367]], [4, 13.7, [44, -408], [-167, -332], [-263, -386]], [3, 16.3, [-277, -429], [-449, -378]], [5, 15.5, [-461, -333], [-294, -266], [-237, -139], [-167, 1]], [4, 16.3, [-103, 69], [-108, 211], [-225, 307]], [4, 14.2, [-143, 328], [16, 259], [180, 290]], [3, 15.9, [247, 343], [111, 378]], [4, 16, [30, 374], [-124, 491], [-229, 510]], [5, 15.9, [-304, 510], [-296, 306], [-294, 223], [-439, 89]], [4, 13.8, [-501, 82], [-553, -64], [-486, -231]], [3, 14.4, [-433, -178], [-396, -51]], [4, 13.8, [-448, 10], [-303, 65], [-171, 68]], [5, 15.9, [-100, 3], [126, 0], [201, -78], [190, -209]], [4, 14.2, [117, -164], [135, -338], [257, -431]], [4, 14.4, [254, -343], [437, -256], [497, -198]], [3, 14, [420, -175], [284, -251]], [5, 14.5, [262, -188], [393, -106], [436, 68], [398, 220]], [4, 13.7, [342, 158], [161, 213], [-8, 165]]],
    },
  ];
  const OPEN = '⛳', LOCK = '🔒';
  const def = (id) => COURSES[+id - 1] || COURSES[0];
  const lenOf = (h) => { let t = 0; for (let i = 3; i < h.length; i++) t += Math.hypot(h[i][0] - h[i - 1][0], h[i][1] - h[i - 1][1]); return t; };
  const count = (id) => def(id).holes.length;
  /** Longueurs de partie proposées : tout le parcours, ou la première moitié (3 trous pour un 9 trous). */
  const lens = (id) => { const n = count(id); return n === 9 ? [3, 9] : [n / 2, n]; };
  const parOf = (id, n) => def(id).holes.slice(0, n || 99).reduce((s, h) => s + h[0], 0);
  const meters = (id, n) => Math.round(def(id).holes.slice(0, n || 99).reduce((s, h) => s + lenOf(h), 0));

  // ── Carrière : points par trou, total = somme des records par parcours (comme Fléchettes 3D) ──
  const pts = (par, n) => { const d = n - par; return n === 1 || d <= -3 ? 10 : d === -2 ? 8 : d === -1 ? 6 : Math.max(0, 4 - d); };
  const label = (par, n) => { const d = n - par; return n === 1 ? 'Trou en un' : d <= -3 ? 'Albatros' : d === -2 ? 'Eagle' : d === -1 ? 'Birdie' : d === 0 ? 'Par' : d === 1 ? 'Bogey' : d === 2 ? 'Double bogey' : d === 3 ? 'Triple bogey' : '+' + d; };
  const rel = (d) => d === 0 ? 'E' : d > 0 ? '+' + d : '−' + -d;
  const rec = (d, id) => { const b = obj(d.maps) && d.maps[id] && d.maps[id].best; return Number.isFinite(b) && b > 0 ? b : 0; };
  const sum = (d, id) => { let t = 0; for (let k = 1; k < +id; k++) t += rec(d, String(k)); return t; };
  const total = (d) => sum(d, COURSES.length + 1);
  const isOpen = (d, id) => !!COURSES[+id - 1] && (id === '1' || !!(obj(d.maps) && d.maps[id] && d.maps[id].open) || sum(d, id) >= def(id).need);
  const entry = (d, id) => { if (!obj(d.maps)) d.maps = {}; if (!obj(d.maps[id])) d.maps[id] = { best: 0, played: 0 }; return d.maps[id]; };
  const next = (d) => { for (let k = 2; k <= COURSES.length; k++) { const id = String(k); if (!isOpen(d, id)) return { id, name: def(id).name, need: def(id).need, have: sum(d, id) }; } return null; };
  /** Fin de partie : record de points, record de coups (parcours complet), historique, déblocages. */
  function save(id, strokes) {
    const ps = def(id).holes.map((h) => h[0]), score = strokes.reduce((s, n, i) => s + pts(ps[i], n), 0), tot = strokes.reduce((a, b) => a + b, 0), full = strokes.length === ps.length;
    const out = { pts: score, best: score, record: false, strokes: tot, low: 0, lowRec: false, gain: 0, total: 0, opened: [], next: null };
    const ok = patch((d) => {
      const before = total(d), m = entry(d, id), open0 = COURSES.map((x, i) => isOpen(d, String(i + 1)));
      m.played = (+m.played || 0) + 1;
      if (score > rec(d, id)) { m.best = score; out.record = true; }
      if (full && (!(m.low > 0) || tot < m.low)) { m.low = tot; out.lowRec = true; }
      out.low = m.low || 0;
      d.hist = (Array.isArray(d.hist) ? d.hist : []).concat({ map: id, n: strokes.length, s: tot, p: score, t: Date.now() }).slice(-12);
      COURSES.forEach((x, i) => { const k = String(i + 1); if (i && isOpen(d, k)) { entry(d, k).open = true; if (!open0[i]) out.opened.push(x.name); } });
      out.best = rec(d, id); out.total = total(d); out.gain = out.total - before; out.next = next(d);
    });
    if (!ok) { const d = read().d; out.total = total(d); out.next = next(d); }
    return out;
  }
  M.courses = {
    all: COURSES, def, count, lens, parOf, meters, lenOf, pts, label, rel, save,
    best: (id) => rec(read().d, id), low: (id) => { const m = (read().d.maps || {})[id]; return m && m.low > 0 ? m.low : 0; }, total: () => total(read().d), open: (id) => isOpen(read().d, id),
    list() { const d = read().d; return COURSES.map((c, i) => { const id = String(i + 1), open = isOpen(d, id); return { id, i, name: c.name, info: c.info, desc: c.desc, lvl: c.lvl, icon: open ? OPEN : LOCK, need: c.need, n: c.holes.length, par: parOf(id), m: meters(id), open }; }); },
  };
})();
