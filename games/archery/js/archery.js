// Sauvegarde (clé « archery »), carrière, maps, physique de la flèche, score et IA : partagés par le menu et le jeu, sans DOM.
(function () {
  const M = window.Archery = window.Archery || {}, KEY = 'archery';
  const obj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);

  // ── Sauvegarde : JSON illisible = on ne réécrit jamais par-dessus ──
  const DEF = () => ({ v: 1, lang: 'fr', name: '', sound: true, ai: 1, mode: 'solo', map: '1', maps: {}, run: null, room: '' });
  function read() {
    try { const raw = localStorage.getItem(KEY); if (raw === null) return { ok: true, d: DEF() }; const d = JSON.parse(raw); return obj(d) ? { ok: true, d: Object.assign(DEF(), d) } : { ok: false, d: DEF() }; } catch (e) { return { ok: false, d: DEF() }; }
  }
  /** Relit la clé, applique les champs et réécrit ; renvoie false si la sauvegarde est illisible ou le stockage indisponible. */
  function patch(o) {
    const s = read(); if (!s.ok) return false;
    Object.assign(s.d, typeof o === 'function' ? o(s.d) || {} : o);
    try { localStorage.setItem(KEY, JSON.stringify(s.d)); return true; } catch (e) { return false; }
  }
  M.store = { read: () => read().d, patch };
  /** Pseudo commun à tout le site (mg_player_name) ; l'ancien pseudo du jeu ne sert que de secours. */
  const NAME = 'mg_player_name', cut = (v) => (typeof v === 'string' ? v.trim().slice(0, 15).trim() : '');
  const site = () => { try { return cut(localStorage.getItem(NAME)); } catch (e) { return ''; } };
  M.name = {
    get: () => { const n = site(); return n && n !== 'Joueur' ? n : cut(read().d.name) || n; },
    set: (v) => { v = cut(v); if (!v) return; patch({ name: v }); if (v !== site()) try { localStorage.setItem(NAME, v); } catch (e) { /* stockage indisponible */ } },
  };

  // ── Maps : toujours une seule cible. base = centre de la face, x/y/z = [amplitude, période, phase], pend = [longueur, amplitude, période], rock = [angle, période] ──
  // discs = boucliers mobiles devant la cible : { p: position, r: rayon, x/y: oscillation, top: hauteur où la chaîne est accrochée }
  const MAPS = [
    { name: 'Cible classique', info: 'Cible fixe à 18 m', env: 'range', base: [0, 1.4, -18], wind: 1.2 },
    { name: 'Déplacement latéral', info: 'La cible glisse de gauche à droite', env: 'castle', base: [0, 1.4, -18], x: [2.3, 8], wind: 1.6 },
    { name: 'Déplacement en profondeur', info: 'La cible avance et recule', env: 'snow', base: [0, 1.4, -19], z: [6.5, 11], wind: 2.2, pins: [26] },
    { name: 'Déplacement combiné', info: 'Latéral et profondeur', env: 'canyon', base: [0, 1.4, -19], x: [2.6, 9], z: [5, 9, .25], wind: 2, pins: [24] },
    { name: 'Différentes hauteurs', info: 'Cible en hauteur', env: 'garden', base: [0, 3.4, -18], y: [.9, 6.5], wind: 1.8 },
    { name: 'Parcours forestier', info: 'La cible passe derrière les arbres', env: 'forest', base: [0, 1.5, -21], x: [2.1, 13], wind: 1, pins: [22] },
    { name: 'Cible suspendue', info: 'Elle se balance au bout d’une corde', env: 'farm', base: [0, 1.6, -18], pend: [2.6, 1.05, 3.6], wind: 2 },
    { name: 'Cible flottante', info: 'Portée par l’eau d’un lac', env: 'lake', base: [0, 1.2, -18], x: [1.4, 11], y: [.12, 3.2], z: [1.1, 17], rock: [.075, 3.7], wind: 2.4 },
    { name: 'Obstacles', info: 'Trouve l’ouverture', env: 'ruins', base: [0, 1.4, -20], discs: [{ p: [0, 1.45, -16.6], r: .42, x: [1.2, 5.2], top: 3.4 }, { p: [0, 1.75, -18], r: .42, y: [1.05, 3.7], top: 4.6 }], wind: 1.5, pins: [20] },
    { name: 'Défi ultime', info: 'Tous les mouvements à la fois', env: 'volcano', base: [0, 2.2, -19], x: [2.4, 7], y: [.7, 5], z: [5, 11], wind: 2.6, pins: [24] },
  ];
  const OPEN = '🏹', LOCK = '🔒';
  const NEED = { 2: 135, 3: 255, 4: 375, 5: 495, 6: 615, 7: 735, 8: 855, 9: 975, 10: 1095 };   // somme des records des maps précédentes : 9 pts par flèche sur la map 1, puis 8 (15 flèches)
  const def = (id) => MAPS[+id - 1] || MAPS[0];
  const osc = (a, t) => a ? a[0] * Math.sin(2 * Math.PI * (t / a[1] + (a[2] || 0))) : 0;
  /** Écart horizontal du pendule : l'élan varie doucement, le rythme reste lisible. */
  const swing = (m, t) => osc([m.pend[1], m.pend[2]], t) * (.72 + .28 * Math.sin(2 * Math.PI * t / 17));
  /** Centre de la face de la cible à l’instant t (secondes). */
  function pos(id, t) {
    const m = def(id), b = m.base; let x = b[0] + osc(m.x, t), y = b[1] + osc(m.y, t);
    if (m.pend) { const s = swing(m, t); x += s; y += m.pend[0] - Math.sqrt(m.pend[0] * m.pend[0] - s * s); }
    return [x, y, b[2] + osc(m.z, t)];
  }
  /** Inclinaison de la face (rad, autour de l’axe de tir) : corde du pendule, roulis du radeau. */
  const roll = (id, t) => { const m = def(id); return m.pend ? Math.asin(swing(m, t) / m.pend[0]) : osc(m.rock, t); };
  const disc = (d, t) => [d.p[0] + osc(d.x, t), d.p[1] + osc(d.y, t), d.p[2]];

  // ── Carrière : total = somme des records, comme Fléchettes 3D ──
  const rec = (d, id) => { const b = obj(d.maps) && d.maps[id] && d.maps[id].best; return Number.isFinite(b) && b > 0 ? b : 0; };
  const sum = (d, id) => { let t = 0; for (let k = 1; k < +id; k++) t += rec(d, String(k)); return t; };
  const total = (d) => sum(d, MAPS.length + 1);
  const isOpen = (d, id) => !!MAPS[+id - 1] && (id === '1' || !!(obj(d.maps) && d.maps[id] && d.maps[id].open) || sum(d, id) >= NEED[id]);
  const entry = (d, id) => { if (!obj(d.maps)) d.maps = {}; if (!obj(d.maps[id])) d.maps[id] = { best: 0, played: 0 }; return d.maps[id]; };
  const next = (d) => { for (let k = 2; k <= MAPS.length; k++) { const id = String(k); if (!isOpen(d, id)) return { id, name: def(id).name, need: NEED[id], have: sum(d, id) }; } return null; };
  /** Fin de partie : record, parties jouées, déblocages. Renvoie de quoi afficher la progression. */
  function save(id, score) {
    const out = { best: score, record: false, gain: 0, total: 0, opened: [], next: null };
    const ok = patch((d) => {
      const before = total(d), m = entry(d, id), open0 = MAPS.map((x, i) => isOpen(d, String(i + 1)));
      m.played = (+m.played || 0) + 1;
      if (score > rec(d, id)) { m.best = score; out.record = true; }
      MAPS.forEach((x, i) => { const k = String(i + 1); if (i && isOpen(d, k)) { entry(d, k).open = true; if (!open0[i]) out.opened.push(x.name); } });
      out.best = rec(d, id); out.total = total(d); out.gain = out.total - before; out.next = next(d);
    });
    if (!ok) { const d = read().d; out.total = total(d); out.next = next(d); }
    return out;
  }
  M.maps = {
    def, pos, roll, disc, save, count: MAPS.length,
    best: (id) => rec(read().d, id), total: () => total(read().d), open: (id) => isOpen(read().d, id),
    list() { const d = read().d; return MAPS.map((m, i) => { const id = String(i + 1); const open = isOpen(d, id); return { id, name: m.name, icon: open ? OPEN : LOCK, info: m.info, need: NEED[id] || 0, open }; }); },
  };

  // ── Physique : pas fixe, gravité, traînée quadratique dans l’air en mouvement (vent). Même résultat sur tous les appareils. ──
  const H = 1 / 240, G = 9.81, KD = .01, V0 = 13, V1 = 42, EYE = [0, 1.62, 0], START = [.1, -.13, .62], D0 = 18;
  const R = .75, RING = R / 10, SHAFT = .004, BOSS = .82, THICK = .22;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  /** Axes de la visée : F avant, R droite, U haut. */
  function basis(yaw, pit) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pit), sp = Math.sin(pit);
    return { F: [sy * cp, sp, -cy * cp], R: [cy, 0, sy], U: [-sy * sp, cp, cy * sp] };
  }
  let elev = 0, conv = 0;   // hausse du viseur et convergence : à pleine puissance, sans vent, la flèche coupe la ligne de visée à D0
  function launch(yaw, pit, pw) {
    const b = basis(yaw, pit), v = V0 + (V1 - V0) * clamp(pw, 0, 1), c = Math.cos(elev) * Math.cos(conv), e = Math.sin(elev), k = -Math.sin(conv), p = [0, 0, 0], q = [0, 0, 0];
    for (let i = 0; i < 3; i++) { p[i] = EYE[i] + b.R[i] * START[0] + b.U[i] * START[1] + b.F[i] * START[2]; q[i] = v * (b.F[i] * c + b.U[i] * e + b.R[i] * k); }
    return { p, v: q };
  }
  function advance(a, h, w) {
    const v = a.v, p = a.p, x = v[0] - w[0], z = v[2] - w[1], k = KD * Math.sqrt(x * x + v[1] * v[1] + z * z) * h;
    v[0] -= k * x; v[1] -= k * v[1] + G * h; v[2] -= k * z;
    p[0] += v[0] * h; p[1] += v[1] * h; p[2] += v[2] * h;
  }
  const NOWIND = [0, 0];
  /** Point (x, y) et durée à la distance d pour un tir droit, ou null si la flèche tombe avant. */
  function reach(pw, d) {
    const a = launch(0, 0, pw); let t = 0;
    while (a.p[2] > -d) { advance(a, H, NOWIND); t += H; if (t > 4) return null; }
    return { x: a.p[0], y: a.p[1] - EYE[1], t };
  }
  for (let i = 0; i < 12; i++) { const r = reach(1, D0); elev -= r.y / D0; conv += r.x / D0; }
  const DROP = Array.from({ length: 41 }, (x, i) => { const r = reach(i / 40, D0); return r ? Math.atan(r.y / D0) : -.6; });
  /** Angle (rad) entre la ligne de visée et l’impact estimé à D0 pour cette puissance : c’est ce que montre la virgule du viseur. */
  const sight = (pw) => { const f = clamp(pw, 0, 1) * 40, i = Math.min(39, Math.floor(f)); return DROP[i] + (DROP[i + 1] - DROP[i]) * (f - i); };
  /** Repère secondaire : impact à pleine puissance pour une autre distance. */
  const mark = (d) => { const r = reach(1, d); return Math.atan(r.y / d); };
  /** Une flèche dont la tige touche la ligne prend la valeur supérieure (règle World Archery). */
  function score(u, w) { const r = Math.hypot(u, w) - SHAFT; return r >= R ? 0 : 10 - Math.floor(Math.max(0, r) / RING); }

  /** Segment p→q contre une boîte [cx, cy, cz, demi-x, demi-y, demi-z, rotation y] : fraction d’entrée ou -1. */
  function hitBox(p, q, b) {
    const c = Math.cos(b[6] || 0), s = Math.sin(b[6] || 0), L = (v) => { const x = v[0] - b[0], z = v[2] - b[2]; return [c * x - s * z, v[1] - b[1], s * x + c * z]; };
    const a = L(p), e = L(q); let t0 = 0, t1 = 1;
    for (let i = 0; i < 3; i++) {
      const d = e[i] - a[i], h = b[3 + i];
      if (Math.abs(d) < 1e-12) { if (Math.abs(a[i]) > h) return -1; continue; }
      let u = (-h - a[i]) / d, v = (h - a[i]) / d; if (u > v) { const x = u; u = v; v = x; }
      if (u > t0) t0 = u; if (v < t1) t1 = v; if (t0 > t1) return -1;
    }
    return t0;
  }
  /** Segment contre un cylindre vertical [x, z, rayon, y bas, y haut]. */
  function hitCyl(p, q, c) {
    const dx = q[0] - p[0], dz = q[2] - p[2], fx = p[0] - c[0], fz = p[2] - c[1], a = dx * dx + dz * dz, b = fx * dx + fz * dz, k = fx * fx + fz * fz - c[2] * c[2];
    if (a < 1e-12) return -1; const D = b * b - a * k; if (D < 0) return -1;
    const t = k < 0 ? 0 : (-b - Math.sqrt(D)) / a; if (t < 0 || t > 1) return -1;
    const y = p[1] + (q[1] - p[1]) * t; return y >= c[3] && y <= c[4] ? t : -1;
  }
  /** Point du monde → repère de la cible (centre c, inclinaison th). */
  function local(v, c, th) { const x = v[0] - c[0], y = v[1] - c[1], z = v[2] - c[2]; if (!th) return [x, y, z]; const k = Math.cos(th), s = Math.sin(th); return [k * x + s * y, k * y - s * x, z]; }
  /**
   * Avance la flèche d’un pas. a = { p, v, t0 (départ), el (temps de vol), s: 'fly' }, w = vent, world = { boxes, cyls, parts, ground, liquid }.
   * À l’impact : s = 'stuck' ; on = 'target' | 'part' (p dans le repère de la cible) | 'disc' (p relatif au bouclier a.m) | 'solid' | 'ground' | 'water' | 'lost'.
   */
  function step(a, id, w, world) {
    const p = a.p.slice(), T = a.t0 + a.el, t0 = roll(id, T), t1 = roll(id, T + H), c0 = pos(id, T), c1 = pos(id, T + H);
    advance(a, H, w); a.el += H; const q = a.p, lp = local(p, c0, t0), lq = local(q, c1, t1); let f = 2, on = '';
    if (lp[2] > 0 && lq[2] <= 0) { const k = lp[2] / (lp[2] - lq[2]), x = lp[0] + (lq[0] - lp[0]) * k, y = lp[1] + (lq[1] - lp[1]) * k; if (x * x + y * y <= BOSS * BOSS) { f = k; on = 'target'; } }
    for (const b of world.parts) { const k = hitBox(lp, lq, b); if (k >= 0 && k < f) { f = k; on = 'part'; } }
    (def(id).discs || []).forEach((d, i) => { if (p[2] <= d.p[2] || q[2] > d.p[2]) return; const k = (p[2] - d.p[2]) / (p[2] - q[2]), c = disc(d, T + H * k); const x = p[0] + (q[0] - p[0]) * k - c[0], y = p[1] + (q[1] - p[1]) * k - c[1]; if (k < f && Math.hypot(x, y) <= d.r) { f = k; on = 'disc'; a.m = i; } });
    for (const b of world.boxes) { const k = hitBox(p, q, b); if (k >= 0 && k < f) { f = k; on = 'solid'; } }
    for (const b of world.cyls) { const k = hitCyl(p, q, b); if (k >= 0 && k < f) { f = k; on = 'solid'; } }
    const lv = (x, z) => { const g = world.ground(x, z), l = world.liquid ? world.liquid(x, z) : null; return l !== null && l > g ? [l, true] : [g, false]; }, g1 = lv(q[0], q[2]);
    if (q[1] <= g1[0]) { const e = p[1] - lv(p[0], p[2])[0], k = e > 0 ? e / (e - q[1] + g1[0]) : 0; if (k < f) { f = k; on = g1[1] ? 'water' : 'ground'; } }
    if (!on) { if (a.el > 5 || q[2] < -95) { a.s = 'stuck'; a.on = 'lost'; a.pts = 0; } return; }
    const l = Math.hypot(a.v[0], a.v[1], a.v[2]), th = t0 + (t1 - t0) * f, rel = on === 'target' || on === 'part', dw = a.v.map((v) => v / l), d = rel ? local(dw, [0, 0, 0], th) : dw, sink = on === 'ground' ? .09 : on === 'solid' || on === 'disc' ? .05 : .07;
    const A = rel ? lp : p, B = rel ? lq : q, hit = [0, 1, 2].map((i) => A[i] + (B[i] - A[i]) * f); if (on === 'disc') { const c = disc(def(id).discs[a.m], T + H * f); for (let i = 0; i < 3; i++) hit[i] -= c[i]; }
    a.s = 'stuck'; a.on = on; a.d = d; a.pts = on === 'target' ? score(hit[0], hit[1]) : 0; a.hit = hit;
    a.p = hit.map((v, i) => v + d[i] * sink); a.el += H * (f - 1);
  }
  /** Flèche plantée : position et direction dans le monde à l’instant t (elle suit la cible ou le bouclier). */
  function place(a, id, t) {
    if (a.on === 'disc') { const c = disc(def(id).discs[a.m] || def(id).discs[0], t); return { p: a.p.map((v, i) => v + c[i]), d: a.d }; }
    if (a.on !== 'target' && a.on !== 'part') return { p: a.p, d: a.d };
    const th = -roll(id, t); return { p: local(a.p, [0, 0, 0], th).map((v, i) => v + pos(id, t)[i]), d: local(a.d, [0, 0, 0], th) };
  }
  M.phys = { H, EYE, START, R, RING, BOSS, THICK, D0, clamp, basis, launch, step, place, sight, mark, score, reach };

  // ── IA : une erreur gaussienne autour du centre, puis un vrai tir (avance, vent et chute résolus par simulation) ──
  const SPREAD = .105;   // écart type (m) : niveau difficile, le même pour toutes les IA
  const gauss = () => { let a = 0; for (let i = 0; i < 6; i++) a += Math.random(); return (a - 3) / .7071; };
  function solve(id, w, t0, pw, du, dw) {
    let yaw = 0, pit = 0;
    for (let k = 0; k < 12; k++) {
      const a = launch(yaw, pit, pw); let t = 0, c = pos(id, t0);
      while (a.p[2] > c[2] && t < 4) { advance(a, H, w); t += H; c = pos(id, t0 + t); }
      yaw += (c[0] + du - a.p[0]) / -c[2]; pit += (c[1] + dw - a.p[1]) / -c[2];
    }
    return { y: yaw, p: pit };
  }
  M.ai = {
    /** Tir de l’IA n° k prévu à t0 : visée, puissance et instant. Si un obstacle barre la route, elle attend une ouverture. */
    shot(id, k, w, t0, world) {
      const m = def(id), s = SPREAD * [1, 1.14, .9, 1.06, .95, 1.1, .92][k % 7] * (m.x || m.y || m.z || m.pend ? 1.2 : 1) * (Math.random() < .06 ? 2 : 1); let q;
      for (let i = 0; i < 12; i++) {
        const t = t0 + i * .22, pw = .965 + Math.random() * .035; q = solve(id, w, t, pw, gauss() * s, gauss() * s); q.w = pw; q.t = t; if (!world || Math.random() < .08) break;
        const a = Object.assign(launch(q.y, q.p, pw), { t0: t, el: 0, s: 'fly' }); while (a.s === 'fly') step(a, id, w, world);
        if (a.on !== 'disc' && !(a.on === 'solid' && a.hit[2] > m.base[2] + 1)) break;
      }
      return q;
    },
    solve,
  };
})();
