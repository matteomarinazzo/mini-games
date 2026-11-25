// Physique : sphères 3D (boule d’acier r=37,5 mm, 700 g ; cochonnet en bois r=15 mm, 12 g), sous-pas fixe 1/240 (déterministe : un lancer rejoué donne le même résultat), sol de gravier.
// Murs bas mais solides (polygone + blocs, hauteur WH = 10 cm) : une boule qui roule ou arrive à plat rebondit dessus ; une cloche haute les survole, et on juge à l’atterrissage (hors terrain ou sur un bloc = sortie).
// Rebond presque nul, perte d’élan à l’impact selon l’angle d’arrivée (la cloche « plombe »), roulement freiné, arrêt net sous STOP_V. Collisions boule-boule et boule-cochonnet. Terrain = polygone (map.poly) + blocs (map.blocks) entourés de murs.
(function () {
  const M = window.Petanque = window.Petanque || {};
  const WH = .1, EW = .5, EWJ = .42, WT = .94, RB = .0375, RJ = .015, MB = .7, MJ = .012, G = 9.81, DT = 1 / 240, Y0 = .5, Z0 = .5, E_PAIR = .3, STOP_V = .03, STILL_T = .3, MAX_T = 30, JMAX = 12;
  const KB = { r: RB, m: MB, e: .06, roll: 2.2, k0: .65, k1: .62, kmin: .12 }, KJ = { r: RJ, m: MJ, e: .28, roll: 2.8, k0: .8, k1: .5, kmin: .3 };
  const mk = (kind, x, z, y, rest) => { const k = kind === 'j' ? KJ : KB; return { kind, k, r: k.r, m: k.m, x, y: y === undefined ? k.r : y, z, vx: 0, vy: 0, vz: 0, px: x, pz: z, lx: x, lz: z, rest: rest !== false, out: false }; };

  /** Monde d’une map : cochonnet posé, aucune boule. opt.empty : sans cochonnet. */
  function createWorld(map, opt) {
    const w = { map, jack: null, balls: [], objs: [], acc: 0, still: 0, t: 0, jackBack: false };
    if (!(opt && opt.empty)) { const j = M.jackPos(map); w.jack = mk('j', j[0], j[1]); w.objs.push(w.jack); }
    return w;
  }
  function addBall(w, x, z, y, rest) { const b = mk('b', x, z, y, rest); w.balls.push(b); w.objs.push(b); return b; }
  /** Lance la boule depuis le pas de tir : yaw (rad, 0 = droit devant, + = gauche), pitch (rad au-dessus de l’horizon), v (m/s). */
  function hit(w, b, yaw, pitch, v) {
    const c = Math.cos(pitch);
    b.x = M.START[0]; b.z = Z0; b.y = Y0; b.vx = Math.sin(yaw) * c * v; b.vz = Math.cos(yaw) * c * v; b.vy = Math.sin(pitch) * v; b.lx = b.x; b.lz = b.z; b.rest = false; b.out = false; w.t = 0; w.still = 0; w.jackBack = false;
  }
  function land(o) {
    const k = o.k, hv = Math.hypot(o.vx, o.vz), phi = Math.atan2(-o.vy, hv || 1e-6), keep = Math.max(k.kmin, k.k0 - k.k1 * phi / (Math.PI / 2));
    o.vx *= keep; o.vz *= keep; o.vy = -o.vy * k.e; if (o.vy < .4) o.vy = 0;
  }
  const inside = (poly, x, z) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  /** Au sol hors du polygone ou sur un bloc : la boule est retirée, le cochonnet est ramené au dernier point où il était dans le terrain. En l’air, on ne juge qu’à l’atterrissage. */
  function bounds(w, o) {
    if (o.out) return;
    if (inside(w.map.poly, o.x, o.z) && !(w.map.blocks || []).some((bl) => inside(bl, o.x, o.z))) { o.lx = o.x; o.lz = o.z; return; }
    if (o.y > o.r + 1e-9) return;
    if (o.kind === 'b') { o.out = true; o.rest = true; o.vx = o.vy = o.vz = 0; o.y = -9; return; }
    o.x = o.lx; o.z = o.lz; o.y = o.r; o.vx = o.vy = o.vz = 0; o.rest = true; w.jackBack = true;
  }

  /** Murs solides : arêtes du polygone (normale vers le terrain libre) + arêtes des blocs (normale vers l’extérieur du bloc). Calculé une fois par map. */
  function wallsOf(map) {
    if (map._w) return map._w;
    const ws = [], add = (pl, inward) => {
      for (let i = 0; i < pl.length; i++) {
        const a = pl[i], b = pl[(i + 1) % pl.length], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); if (l < 1e-9) continue;
        const ux = dx / l, uz = dz / l;
        ws.push({ ax: a[0], az: a[1], l, ux, uz, nx: inward ? -uz : uz, nz: inward ? ux : -ux });
      }
    };
    add(map.poly, true); for (const bl of map.blocks || []) add(bl, false);
    return (map._w = ws);
  }
  /** Un mur arrête tout ce qui passe en dessous de sa hauteur : la boule rebondit (perte d’élan, un peu de frottement). */
  function walls(w, o) {
    if (o.y > WH + o.r) return;   // au-dessus du mur : on passe
    const ws = wallsOf(w.map), e0 = o.kind === 'j' ? EWJ : EW;
    for (let pass = 0; pass < 2; pass++) for (const e of ws) {
      const px = o.x - e.ax, pz = o.z - e.az, side = px * e.nx + pz * e.nz; let t = px * e.ux + pz * e.uz; const inSeg = t > 0 && t < e.l; t = t < 0 ? 0 : t > e.l ? e.l : t;
      const dx = px - e.ux * t, dz = pz - e.uz * t, d2 = dx * dx + dz * dz; let nx, nz, pen;
      if (side < 0 && side > -.3 && inSeg) { nx = e.nx; nz = e.nz; pen = o.r - side; }   // a traversé la ligne du mur entre deux pas
      else if (d2 < o.r * o.r) { const d = Math.sqrt(d2); if (d > 1e-9 && (side >= 0 || !inSeg)) { nx = dx / d; nz = dz / d; pen = o.r - d; } else { nx = e.nx; nz = e.nz; pen = o.r - side; } }
      else continue;
      o.x += nx * pen; o.z += nz * pen;
      const vn = o.vx * nx + o.vz * nz;
      if (vn < 0) { const tx = o.vx - vn * nx, tz = o.vz - vn * nz; o.vx = tx * WT - vn * e0 * nx; o.vz = tz * WT - vn * e0 * nz; o.rest = false; }
    }
  }
  function sub(w) {
    const os = w.objs;
    for (const o of os) { o.px = o.x; o.pz = o.z; }
    for (const o of os) {
      if (o.out || o.rest) continue;
      o.vy -= G * DT; o.x += o.vx * DT; o.y += o.vy * DT; o.z += o.vz * DT;
      if (o.y <= o.r) {
        o.y = o.r; if (o.vy < -.6) land(o); else o.vy = 0;
        if (o.vy === 0) { const sp = Math.hypot(o.vx, o.vz); if (sp <= o.k.roll * DT + STOP_V) { o.vx = o.vz = 0; o.rest = true; } else { const f = 1 - o.k.roll * DT / sp; o.vx *= f; o.vz *= f; } }
      }
    }
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < os.length; i++) for (let j = i + 1; j < os.length; j++) {
      const a = os[i], b = os[j]; if (a.out || b.out || (a.rest && b.rest)) continue;
      let dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z; const rr = a.r + b.r, d2 = dx * dx + dy * dy + dz * dz; if (d2 >= rr * rr) continue;
      const d = Math.sqrt(d2) || 1e-6, nx = dx / d, ny = dy / d, nz = dz / d, ov = rr - d, wa = 1 / a.m, wb = 1 / b.m, ws = wa + wb;
      a.x -= nx * ov * wa / ws; a.y -= ny * ov * wa / ws; a.z -= nz * ov * wa / ws; b.x += nx * ov * wb / ws; b.y += ny * ov * wb / ws; b.z += nz * ov * wb / ws;
      const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny + (b.vz - a.vz) * nz;
      if (rv < 0) { const jj = -(1 + E_PAIR) * rv / ws; a.vx -= jj * wa * nx; a.vy -= jj * wa * ny; a.vz -= jj * wa * nz; b.vx += jj * wb * nx; b.vy += jj * wb * ny; b.vz += jj * wb * nz; }
      for (const o of [a, b]) { if (o.y < o.r) o.y = o.r; if (Math.hypot(o.vx, o.vy, o.vz) > 1e-4) o.rest = false; }
    }
    for (const o of os) { if (!o.out && !o.rest) walls(w, o); }
    for (const o of os) { if (o.kind === 'j') { const s = Math.hypot(o.vx, o.vz); if (s > JMAX) { o.vx *= JMAX / s; o.vz *= JMAX / s; } } bounds(w, o); }
  }
  function step(w, dt) {
    w.acc += dt;
    while (w.acc >= DT) { sub(w); w.acc -= DT; w.t += DT; w.still = w.objs.every((o) => o.rest || o.out) ? w.still + DT : 0; }
  }
  /** Plus rien ne bouge depuis STILL_T s : les positions sont figées. */
  const settled = (w) => w.still >= STILL_T;
  function freeze(w) { for (const o of w.objs) { o.vx = o.vy = o.vz = 0; o.rest = true; if (!o.out) o.y = o.r; } w.still = STILL_T; }
  /** Vitesse de lâcher maximale d’une map : à 30°, la boule s’arrête à `len` du pas de tir (moins .5 m). */
  function vmaxFor(map) {
    const free = { poly: [[-99, -99], [99, -99], [99, 99], [-99, 99]], jack: [0, 0], len: map.len };   // portée mesurée sans bords : le vide d’une map concave ne doit pas la fausser
    const reach = (v) => { const w = createWorld(free, { empty: true }), b = addBall(w, 0, Z0, Y0, false); hit(w, b, 0, Math.PI / 6, v); for (let i = 0; i < 9000 && !settled(w); i++) step(w, DT); return b.z; };
    let lo = 2, hi = 40; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (reach(m) <= map.len - .5) lo = m; else hi = m; } return lo;
  }
  M.physics = { inside, WH, wallsOf, RB, RJ, Y0, Z0, MAX_T, createWorld, addBall, step, hit, settled, freeze, vmaxFor };
})();
