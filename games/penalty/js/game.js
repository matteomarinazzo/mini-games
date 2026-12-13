(function () {
  'use strict';
  const M = window.Minigolf, $ = (s) => document.getElementById(s);
  const KEY = 'penalty', obj = (o) => !!o && typeof o === 'object' && !Array.isArray(o), mkDef = () => ({ v: 1, lang: 'fr', name: '', sound: true, maps: { '1': { best: 0, played: 0 } } });
  const TX = { fr: { names: ['Gardien fixe', 'Gardien mobile', 'Plongeon', 'Lucarnes', 'Défenseur', 'Enroulée', 'Défenseurs', 'Petite cage', 'Coup franc', 'Corner'], play: 'Jouer ', goal: 'But !', miss: 'Raté', total: 'total', end: 'Total : ', rec: 'Record : ', newRec: 'Nouveau record : ', gl: 'But', ms: 'Raté', gone: 'WebGL indisponible sur cet appareil.', me: 'Toi', ai: 'IA ', turnMe: 'À ton tour', turnAi: 'Au tour de {n}', keepMe: 'Tu es au but', keepAi: '{n} est au but', hurry: 'Joue avant la fin !', save: 'Arrêt !', goals: 'Buts', saves: 'Arrêts', player: 'Joueur', taken: 'Tirs', players: 'joueurs', you: 'toi', place: 'Ta place', winner: 'Vainqueur', tieH: 'Ex æquo', tie: 'ex æquo', first: 'er', nth: 'e', of: 'sur', g1: 'but', gN: 'buts', conn: 'Connexion…', wait: 'En attente de l’hôte…', closed: 'La room a été fermée.', left: 'Tu as quitté la room.', notIn: 'Tu n’es pas dans cette partie.', fail: 'Connexion impossible.' } };
  let data = mkDef(), safe = true;
  const NEED = { '2': 5, '3': 10, '4': 15, '5': 17, '6': 21, '7': 26, '8': 31, '9': 36, '10': 41 };
  const recOf = (d, id) => { const b = d && d.maps && d.maps[id] && d.maps[id].best; return Number.isFinite(b) && b > 0 ? b : 0; };
  const sumOf = (d, id) => { let t = 0; for (let k = 1; k < +id; k++) t += recOf(d, String(k)); return t; };
  const isOpen = (d, id) => id === '1' || (!!NEED[id] && (!!(d && d.maps && d.maps[id] && d.maps[id].open) || sumOf(d, id) >= NEED[id]));
  const entry = (d, id) => { if (!obj(d.maps[id])) d.maps[id] = { best: 0, played: 0 }; return d.maps[id]; };
  function unlock(d) { if (!obj(d.maps)) return false; let changed = false; for (const k in NEED) if (isOpen(d, k) && !entry(d, k).open) { entry(d, k).open = true; changed = true; } return changed; }
  function save() { if (!safe) return; try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { } }
  (function load() {
    let raw; try { raw = localStorage.getItem(KEY); } catch (e) { safe = false; return; }
    if (raw === null) { save(); return; }
    let d; try { d = JSON.parse(raw); } catch (e) { safe = false; return; }
    if (!obj(d)) { safe = false; return; }
    let changed = false;
    if (d.v === undefined) { d.v = 1; changed = true; }
    if (d.lang === undefined) { d.lang = 'fr'; changed = true; }
    if (d.name === undefined) { d.name = ''; changed = true; }
    if (d.sound === undefined) { d.sound = true; changed = true; }
    if (d.maps === undefined) { d.maps = {}; changed = true; }
    if (obj(d.maps)) {
      if (d.maps['1'] === undefined) { d.maps['1'] = { best: 0, played: 0 }; changed = true; }
      else if (obj(d.maps['1'])) {
        if (d.maps['1'].best === undefined) { d.maps['1'].best = 0; changed = true; }
        if (d.maps['1'].played === undefined) { d.maps['1'].played = 0; changed = true; }
      }
    }
    if (unlock(d)) changed = true;
    data = d; if (changed) save();
  })();
  const tx = TX[data.lang] || TX.fr;
  const best = () => recOf(data, MAP);

  let SS = {}; try { SS = JSON.parse(sessionStorage.getItem(KEY)) || {}; } catch (e) { SS = {}; }
  const ON = SS.mode === 'multi', IA = ON || SS.mode === 'ia', N = M.net, cfg = ON && N ? N.read() : null;
  let NP = ON ? 0 : Math.max(2, Math.min(4, Math.round(+SS.n) || 2));
  const MAP = IA || SS.map === undefined ? '1' : String(SS.map);
  if ((SS.mode && SS.mode !== 'solo' && !IA) || !isOpen(data, MAP)) { location.replace('index.html'); return; }
  if (ON && !(N && cfg && N.validCode(cfg.roomCode))) { location.replace('index.html'); return; }
  const fmt = (s, n) => s.replace('{n}', n);
  let PL = IA && !ON ? Array.from({ length: NP }, (x, i) => ({ name: i ? tx.ai + i : (typeof data.name === 'string' && data.name ? data.name : tx.me), ai: i > 0 })) : [];
  const SCH = { 2: [[0, 1]], 3: [[0, 1], [0, 2], [1, 2]], 4: [[0, 1], [2, 3], [0, 2], [1, 3], [0, 3], [1, 2]] };
  const circle = (n) => { const a = Array.from({ length: n + (n & 1) }, (x, i) => i < n ? i : -1), m = a.length, o = []; for (let r = 0; r < m - 1; r++) { for (let i = 0; i < m / 2; i++) { const p = a[i], q = a[m - 1 - i]; if (p >= 0 && q >= 0) o.push([Math.min(p, q), Math.max(p, q)]); } a.splice(1, 0, a.pop()); } return o; };
  const mkShots = (n) => (SCH[n] || circle(n)).flatMap((q) => [[q[0], q[1]], [q[1], q[0]]]);
  let SHOTS = IA && !ON ? mkShots(NP) : [], NSH = SHOTS.length;
  const PC = ['#ffffff', '#dc7357', '#759fd6', '#ebbd57', '#5ef5a0', '#b387ff', '#ff6b8d', '#4dd1e0'];

  const K = M.render.kit, B = K.B, face = K.face, fin = K.fin;
  const cv = $('gl'), stage = $('stage');
  let RD = null; try { RD = M.render.create(cv); } catch (e) { RD = null; }
  if (!RD) { document.body.innerHTML = '<p style="color:#d8f4ee;padding:2em;font:16px sans-serif">' + tx.gone + '</p>'; return; }

  const DEFZ = 8.6, KZ = 10.45, R = .11, ZG = 11, GW = MAP === '8' ? 1.4 : 3.66, GH = MAP === '8' ? 2.326 : 2.44, PT = .12, ZN = ZG + 1.8, G = 9.81, NS = 5;
  const EYE = MAP === '10' ? [-25.43, 2.4, 12.73] : MAP === '9' ? [5.91, 1.8, ZG - 25.48] : [0, 2.4, -8], P0 = MAP === '10' ? [-17.72, R, ZG - .4] : MAP === '9' ? [3, R, ZG - 18] : [0, R, 0], CX = MAP === '9' ? -4 : 0, YTG = -.16, TV = .22, TH = .3;
  const AL = Math.hypot(CX - P0[0], ZG - P0[2]), HX = MAP === '10' ? Math.cos(.27) : (CX - P0[0]) / AL, HZ = MAP === '10' ? -Math.sin(.27) : (ZG - P0[2]) / AL, DD = MAP === '10' ? 19 : MAP === '9' ? 26 : ZG - EYE[2], FD = MAP === '9' ? Math.hypot(2.17, DD) : DD;
  const DDZ = .08, DS0 = 1.5, DSR = 5, DHH = .5;
  const V0 = 15, SN0 = 3, KV = 3.5, KU = 7, KWV = 4.5, L0 = .3, MINP = .05, CM = 3, UM = 4.4, DZ = .02, DC = .12, VR = MAP === '10' ? 19 : MAP === '9' ? 20 : V0;
  const D10 = Math.hypot(P0[0], ZG - P0[2]), CM10 = 8, UX = MAP === '10' ? 22 : 9;
  const FELT = [.18, .72, .16], FELTD = [.11, .5, .09], TEXT = [.85, .96, .93], PALE = [.63, .82, .78], ACC = [.38, .89, .73], SKY = [.047, .11, .075];
  const PR = PT / 2, PX = GW + PR, PY = GH + PR, NT = .01;
  const BOXES = [[-PX, PX, 0, PY, ZN - NT, ZN + NT, 'net'], [-PX - NT, -PX + NT, 0, PY, ZG, ZN, 'net'], [PX - NT, PX + NT, 0, PY, ZG, ZN, 'net'], [-PX, PX, PY - NT, PY + NT, ZG + PR, ZN, 'net']];
  const POSTS = [[-PX, 0, ZG, -PX, PY, ZG, PR], [PX, 0, ZG, PX, PY, ZG, PR], [-PX, PY, ZG, PX, PY, ZG, PR]];
  const WX = 10, WZ = ZG + 5, ZS = MAP === '9' ? -17 : MAP === '10' ? -23 : -10, WALLS = [], WXN = MAP === '10' ? 27 : WX, WXP = MAP === '10' ? 20.5 : WX, TW = MAP === '10' ? .5 : .9;
  for (let k = 0; k <= 6; k++) {
    const d = k ? 1.6 + (k - 1) * TW : 0, e = k ? d + TW : .3, y = k ? .9 + k * .6 : 1.1, c = k ? (k & 1 ? [.46, .5, .52] : [.34, .38, .41]) : [.06, .3, .22];
    WALLS.push([-WXN - e, WXP + e, 0, y, WZ + d, WZ + e, 'wall', c]);
    for (const sd of [-1, 1]) { const wx = sd > 0 ? WXP : WXN; WALLS.push([Math.min(sd * (wx + d), sd * (wx + e)), Math.max(sd * (wx + d), sd * (wx + e)), 0, y, MAP === '10' ? ZS - d : ZS, WZ + d, 'wall', c]); }
    if (MAP === '10') WALLS.push([-WXN - e, WXP + e, 0, y, ZS - e, ZS - d, 'wall', c]);
  }
  const tag = (b, m) => { for (let i = 9; i < b.v.length; i += 10) b.v[i] = m; return RD.mesh(fin(b)); };
  const mk = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  function box(b, x0, x1, y0, y1, z0, z1, c) {
    face(b, [0, 0, -1], [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], c);
    face(b, [0, 0, 1], [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], c);
    face(b, [-1, 0, 0], [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], c);
    face(b, [1, 0, 0], [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], c);
    face(b, [0, 1, 0], [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], c);
  }
  const SC = (() => {
    let b = B();
    for (let k = MAP === '9' ? -11 : MAP === '10' ? -18 : -4; k < 27; k++) face(b, [0, 1, 0], [[-30, 0, k * 1.5], [30, 0, k * 1.5], [30, 0, (k + 1) * 1.5], [-30, 0, (k + 1) * 1.5]], k & 1 ? FELT : FELTD);
    const gx = MAP === '10' ? P0[0] - .4 : 9, g0 = MAP === '10' ? gx : -9, g1 = MAP === '10' ? -gx : gx;
    face(b, [0, 1, 0], [[g0, .003, ZG - .06], [g1, .003, ZG - .06], [g1, .003, ZG + .06], [g0, .003, ZG + .06]], TEXT);
    if (MAP === '10') {
      const W = .12, ln = (x0, z0, x1, z1) => {
        const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz), ux = dx / l * W / 2, uz = dz / l * W / 2;
        face(b, [0, 1, 0], [[x0 - ux + uz, .003, z0 - uz - ux], [x1 + ux + uz, .003, z1 + uz - ux], [x1 + ux - uz, .003, z1 + uz + ux], [x0 - ux - uz, .003, z0 - uz + ux]], TEXT);
      }, arc = (cx, cz, r, a0, a1, n) => { for (let i = 0; i < n; i++) { const t0 = a0 + (a1 - a0) * i / n, t1 = a0 + (a1 - a0) * (i + 1) / n; ln(cx + r * Math.cos(t0), cz + r * Math.sin(t0), cx + r * Math.cos(t1), cz + r * Math.sin(t1)); } };
      const XT = -gx, ZH = -18, ZP = ZG - 11;
      ln(gx, ZG, gx, ZH); ln(XT, ZG, XT, ZH); ln(gx, ZH, XT, ZH);
      ln(-9.16, ZG, -9.16, ZG - 5.5); ln(-9.16, ZG - 5.5, 9.16, ZG - 5.5); ln(9.16, ZG - 5.5, 9.16, ZG);
      ln(-15, ZG, -15, ZG - 16.5); ln(-15, ZG - 16.5, 15, ZG - 16.5); ln(15, ZG - 16.5, 15, ZG);
      arc(0, ZP, .1, 0, 6.2832, 8); arc(0, ZP, 9.15, 3.787, 5.638, 16);
      arc(0, ZH, .1, 0, 6.2832, 8); arc(0, ZH, 7, 0, 3.1416, 32);
      arc(gx, ZG, 1, -1.5708, 0, 8); arc(XT, ZG, 1, 3.1416, 4.7124, 8);
    }
    const ground = tag(b, 7); b = B();
    const white = [.93, .95, .96];
    for (const c of POSTS) {
      const along = c[0] !== c[3], ring = (k) => { const t = k / 16 * 6.2832, x = Math.cos(t), z = Math.sin(t); return along ? [0, x, z] : [x, 0, z]; };
      for (let k = 0; k < 16; k++) {
        const n0 = ring(k), n1 = ring(k + 1), at = (e, n) => [c[e] + n[0] * PR, c[e + 1] + n[1] * PR, c[e + 2] + n[2] * PR], q = [at(0, n0), at(0, n1), at(3, n1), at(3, n0)], ns = [n0, n1, n1, n0], s0 = b.n;
        q.forEach((p, i) => b.v.push(p[0], p[1], p[2], ns[i][0], ns[i][1], ns[i][2], white[0], white[1], white[2], 0)); b.i.push(s0, s0 + 1, s0 + 2, s0, s0 + 2, s0 + 3); b.n += 4;
      }
    }
    for (const x of [-PX, PX]) box(b, x - PR, x + PR, PY - PR, PY + PR, ZG - PR, ZG + PR, white);
    const goal = tag(b, 5);
    b = B();
    for (const q of WALLS) box(b, q[0], q[1], q[2], q[3], q[4], q[5], q[7]);
    box(b, -WXN, WXP, .92, 1.1, WZ - .02, WZ, ACC);
    if (MAP === '10') box(b, -WXN, WXP, .92, 1.1, ZS, ZS + .02, ACC);
    for (const sd of [-1, 1]) { const wx = sd > 0 ? WXP : WXN; box(b, Math.min(sd * wx, sd * (wx - .02)), Math.max(sd * wx, sd * (wx - .02)), .92, 1.1, ZS, WZ, ACC); }
    if (MAP === '10') { box(b, gx - .025, gx + .025, 0, 1.5, ZG - .025, ZG + .025, TEXT); box(b, gx - .015, gx + .015, 1.14, 1.48, ZG - .42, ZG - .025, [.95, .1, .32]); }
    const around = tag(b, 6);
    return { ground, goal, around };
  })();
  const makeBody = (keeper, sd = 0, dz = 0, wx = 0) => {
    const S = 1.15, kz = keeper ? KZ : MAP === '9' ? P0[2] + 9 + (sd === 2 ? .75 : 0) : DEFZ + (MAP === '7' ? dz : 0), AMP = 2.2, SPD = 1.4, caps = [];
    const JER = keeper ? [1, .88, .04] : [1, .42, .04], SHO = [.2, .1, .52], SKIN = [.86, .62, .46], SOCK = JER, SHOE = [.06, .07, .11], SOLE = [.86, .88, .9], GLV = [.95, .1, .32], HAIR = [.17, .1, .06], EYES = [.05, .06, .09], HAIR2 = [.3, .18, .09], EAR = [.74, .5, .38], MOUTH = [.6, .25, .27], WHITE = [.96, .96, .94];
    function lathe(b, rings, col, cx = 0, cy = 0, cz = 0) {
      const N = 14, s0 = b.n;
      rings.forEach((g, i) => {
        const a = rings[Math.max(0, i - 1)], c = rings[Math.min(rings.length - 1, i + 1)], sl = Math.atan2((a[1] + a[2] - c[1] - c[2]) / 2, c[0] - a[0] || 1e-6);
        for (let j = 0; j <= N; j++) {
          const t = j / N * 6.2832, x = Math.cos(t), z = Math.sin(t), l = Math.hypot(x * g[2], z * g[1]) || 1, hx = g[1] + g[2] ? x * g[2] / l : 0, hz = g[1] + g[2] ? z * g[1] / l : 0;
          b.v.push((cx + x * g[1]) * S, (cy + g[0]) * S, (cz + z * g[2]) * S, hx * Math.cos(sl), Math.sin(sl), hz * Math.cos(sl), col[0], col[1], col[2], 6); b.n++;
        }
      });
      for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < N; j++) { const p = s0 + i * (N + 1) + j, q = p + N + 1; b.i.push(p, q, p + 1, p + 1, q, q + 1); }
    }
    const ball3 = (b, col, x, y, z, rx, ry = rx, rz = rx) => lathe(b, [-4, -3, -2, -1, 0, 1, 2, 3, 4].map((k) => { const a = k / 4 * 1.5708; return [ry * Math.sin(a), rx * Math.cos(a), rz * Math.cos(a)]; }), col, x, y, z);
    const limb = (b, col, len, r0, r1, x = 0, y = 0, z = 0) => lathe(b, [-3, -2, -1, 0].map((k) => { const a = k / 3 * 1.5708; return [-len + r1 * Math.sin(a), r1 * Math.cos(a), r1 * Math.cos(a)]; }).concat([0, 1, 2, 3].map((k) => { const a = k / 3 * 1.5708; return [r0 * Math.sin(a), r0 * Math.cos(a), r0 * Math.cos(a)]; })), col, x, y, z);
    const hand = (b, col, sd, e) => {
      ball3(b, col, 0, -.05, 0, .058 + e, .056 + e, .022 + e);
      for (const [x, r, d] of [[.0435, .0145, .2], [.0145, .0152, .215], [-.0145, .0145, .205], [-.0435, .0125, .18]]) limb(b, col, d - .085 - r * .86, r + e, r * .86 + e, sd * x, -.085, 0);
      for (const [x, y, r] of [[.052, -.04, .027], [.063, -.055, .025], [.076, -.073, .022], [.09, -.092, .0195], [.103, -.111, .0165]]) ball3(b, col, sd * x, y, -.006, r + e, r + e, r * .85 + e);
    };
    const turn = (b, s, ax, a, px, py, pz) => {
      const c = Math.cos(a), n = Math.sin(a);
      for (let i = s; i < b.n; i++) for (const o of [i * 10, i * 10 + 3]) {
        const p = o % 10 === 0;
        let x = b.v[o] - (p ? px * S : 0), y = b.v[o + 1] - (p ? py * S : 0), z = b.v[o + 2] - (p ? pz * S : 0);
        if (ax) { const t = y * c - z * n; z = y * n + z * c; y = t; } else { const t = x * c - y * n; y = x * n + y * c; x = t; }
        b.v[o] = x + (p ? px * S : 0); b.v[o + 1] = y + (p ? py * S : 0); b.v[o + 2] = z + (p ? pz * S : 0);
      }
    };
    const hand2 = (b, col, sd, e, m) => {
      ball3(b, col, 0, -.05, 0, .058 + e, .056 + e, .022 + e);
      for (const [x, r, d, a] of [[.0435, .0145, .2, .32], [.0145, .0152, .215, .11], [-.0145, .0145, .205, -.11], [-.0435, .0125, .18, -.32]]) {
        const L = d - .085 - r * .86, s = b.n;
        if (m === 1) limb(b, col, L, r + e, r * .86 + e, sd * x, -.085, 0);
        else {
          const l1 = L * .55, r1 = r * .93, ey = -.085 - l1 * Math.cos(.62), ez = -l1 * Math.sin(.62);
          limb(b, col, l1, r + e, r1 + e, sd * x, -.085, 0); turn(b, s, 1, .62, sd * x, -.085, 0);
          const s2 = b.n; limb(b, col, L - l1, r1 + e, r * .86 + e, sd * x, ey, ez); turn(b, s2, 1, 1.4, sd * x, ey, ez);
        }
        turn(b, s, 0, sd * a * (m === 1 ? 1 : .3), sd * x, -.085, 0);
      }
      const s = b.n;
      for (const [x, y, r] of [[.052, -.04, .027], [.063, -.055, .025], [.076, -.073, .022], [.09, -.092, .0195], [.103, -.111, .0165]]) ball3(b, col, sd * x, y, -.006, r + e, r + e, r * .85 + e);
      if (m === 1) turn(b, s, 0, sd * .5, sd * .05, -.035, -.006); else { turn(b, s, 1, .75, sd * .05, -.035, -.006); turn(b, s, 0, -sd * .35, sd * .05, -.035, -.006); }
    };
    const foot = (b) => {
      ball3(b, SHOE, 0, -.012, .02, .062, .045, .07);
      ball3(b, SHOE, 0, -.02, -.03, .068, .036, .09);
      ball3(b, SHOE, 0, -.026, -.1, .066, .03, .09);
      ball3(b, SOLE, 0, .012, -.05, .026, .01, .06);
      ball3(b, SOLE, 0, -.06, -.052, .07, .011, .139);
      for (const [x, z] of [[-.03, -.15], [.03, -.15], [-.032, -.07], [.032, -.07], [-.028, .05], [.028, .05]]) limb(b, SHOE, .008, .011, .008, x, -.064, z);
    };
    const bones = [];
    function bone(name, parent, at, draw, hits, alt) {
      const b = B(); draw(b);
      bones.push({ name, parent: bones.findIndex((o) => o.name === parent), at, mesh: RD.mesh(fin(b)), hits, alt: alt ? alt.map((d) => { const c = B(); d(c); return RD.mesh(fin(c)); }) : null });
    }
    bone('hips', '', [0, 0, 0], (b) => ball3(b, SHO, 0, -.01, 0, .19, .13, .13), [[[-.07, 0, 0], [.07, 0, 0], .13]]);
    bone('torso', 'hips', [0, .05, 0], (b) => {
        lathe(b, [[-.04, .01, .01], [0, .16, .11], [.14, .155, .11], [.3, .2, .13], [.43, .25, .135], [.51, .21, .11], [.55, .08, .07], [.56, .01, .01]], JER);
        lathe(b, [[.525, .1, .085], [.555, .087, .076], [.582, .073, .066]], SHO);
        lathe(b, [[.262, .186, .123], [.266, .195, .131], [.308, .208, .135], [.312, .2, .1265]], SHO);
        ball3(b, SOLE, -.085, .36, -.12, .03, .03, .01);
      },
      [[[-.05, .08, 0], [-.11, .4, 0], .13], [[.05, .08, 0], [.11, .4, 0], .13], [[-.18, .45, 0], [.18, .45, 0], .11]]);
    bone('head', 'torso', [0, .55, 0], (b) => {
      limb(b, SKIN, -.08, .055, .055); ball3(b, SKIN, 0, .17, 0, .115, .14, .12); ball3(b, HAIR, 0, .225, .035, .123, .11, .125);
      ball3(b, SKIN, 0, .058, -.055, .045, .03, .035);
      ball3(b, HAIR, 0, .115, .07, .085, .06, .055); ball3(b, HAIR, 0, .262, -.075, .085, .028, .045); ball3(b, HAIR2, 0, .3, -.04, .07, .035, .07);
      for (const x of [-.045, .045]) {
        ball3(b, WHITE, x, .175, -.108, .02, .017, .013); ball3(b, EYES, x, .175, -.119, .011, .012, .006); ball3(b, HAIR, x * 1.04, .205, -.105, .03, .007, .012);
        ball3(b, SKIN, x * 2.5, .155, .015, .016, .032, .022); ball3(b, EAR, x * 2.73, .155, .018, .006, .02, .012); ball3(b, HAIR, x * 2.45, .185, -.035, .012, .035, .03);
      }
      ball3(b, SKIN, 0, .14, -.12, .022, .025, .022); ball3(b, SKIN, 0, .17, -.116, .012, .03, .012);
      ball3(b, MOUTH, 0, .095, -.1, .032, .006, .012); for (const x of [-.028, .028]) ball3(b, MOUTH, x, .1, -.098, .008, .006, .008);
    }, [[[0, .16, 0], [0, .2, 0], .13]]);
    for (const [n, sd] of [['R', 1], ['L', -1]]) {
      bone('arm' + n, 'torso', [sd * .26, .44, 0], (b) => { ball3(b, JER, 0, 0, 0, .085); limb(b, JER, .29, .078, .058); }, [[[0, 0, 0], [0, -.29, 0], .072]]);
      bone('fore' + n, 'arm' + n, [0, -.29, 0], (b) => { limb(b, SKIN, .25, .056, .044); limb(b, JER, .08, .062, .06); lathe(b, [[-.08, .064, .064], [-.0966, .0618, .0618], [-.112, .0554, .0554], [-.1253, .0453, .0453], [-.1324, .0367, .0367]], SHO); if (keeper) ball3(b, SHOE, 0, -.265, 0, .06, .03, .045); },
        [[[0, 0, 0], [0, -.25, 0], .06], [[0, -.3, 0], [0, -.39, 0], .085]]);
      bone('hand' + n, 'fore' + n, [0, -.27, 0], (b) => hand(b, keeper ? GLV : SKIN, sd, keeper ? .008 : 0), [], keeper ? [(b) => hand2(b, GLV, sd, .008, 1), (b) => hand2(b, GLV, sd, .008, 2)] : null);
      bone('thigh' + n, 'hips', [sd * .11, -.03, 0], (b) => { limb(b, SKIN, .42, .085, .062); limb(b, SHO, .22, .102, .09); limb(b, SOLE, .16, .01, .01, sd * .093, -.03, 0); }, [[[0, 0, 0], [0, -.42, 0], .088]]);
      bone('shin' + n, 'thigh' + n, [0, -.42, 0], (b) => { ball3(b, SKIN, 0, 0, 0, .064); limb(b, SKIN, .4, .06, .045); lathe(b, [[-.4, .05, .05], [-.25, .07, .07], [-.12, .066, .066]], SOCK); lathe(b, [[-.12, .07, .07], [-.123, .0715, .0715], [-.148, .0715, .0715], [-.152, .069, .069]], SHO); },
        [[[0, 0, 0], [0, -.4, 0], .066], [[0, -.43, -.12], [0, -.43, .04], .06]]);
      bone('foot' + n, 'shin' + n, [0, -.41, 0], foot, []);
    }
    const sym = (arm, armX, fore, thigh, spread, shin) => ({ armR: [armX, 0, arm], armL: [armX, 0, -arm], foreR: [0, 0, fore], foreL: [0, 0, -fore], thighR: [thigh, 0, spread], thighL: [thigh, 0, -spread], shinR: [shin, 0, 0], shinL: [shin, 0, 0] });
    const POSE = {
      ready: sym(2.02, 0, .25, .12, .06, -.22),
      stance: { footR: [.12, 0, 0], footL: [.12, 0, 0], handR: [-.11, 2.31, .61], handL: [-.11, -2.31, -.61], torso: [-.22, 0, 0], head: [.18, 0, 0], armR: [.35, 0, .7], armL: [.35, 0, -.7], foreR: [.55, 0, .3], foreL: [.55, 0, -.3], thighR: [.65, 0, .24], thighL: [.65, 0, -.24], shinR: [-1.1, 0, -.06], shinL: [-1.1, 0, .06] },
      wall: { ...sym(.05, 0, .1, 0, .03, 0), handR: [0, 3.1416, 0], handL: [0, 3.1416, 0] },
      crouch: { ...sym(1.35, .35, .7, .85, .2, -1.55), footR: [.2, 0, 0], footL: [.2, 0, 0] },
      stretch: { ...sym(2.85, 0, .1, 0, .05, 0), footR: [-1, 0, 0], footL: [-1, 0, 0] },
      wide: sym(1.9, .15, .35, .4, .36, -.75),
      close: sym(1.9, .15, .35, .3, .04, -.55),
      diveR: { footR: [-.9, 0, 0], footL: [-.9, 0, 0], hips: [0, 0, -1.25], head: [0, 0, -.15], armR: [0, 0, 3.05], armL: [0, 0, -2.55], foreL: [0, 0, -.25], thighR: [0, 0, .18], thighL: [.3, 0, -.5], shinL: [-.7, 0, 0] },
      lieR: { hips: [0, 0, -1.5708], armR: [0, 0, 3.1416], armL: [0, 0, -3.1416], thighR: [0, 0, 0], thighL: [0, 0, 0], shinR: [0, 0, 0], shinL: [0, 0, 0] },
      lieL: { hips: [0, 0, 1.5708], armR: [0, 0, 3.1416], armL: [0, 0, -3.1416], thighR: [0, 0, 0], thighL: [0, 0, 0], shinR: [0, 0, 0], shinL: [0, 0, 0] },
      diveL: { footR: [-.9, 0, 0], footL: [-.9, 0, 0], hips: [0, 0, 1.25], head: [0, 0, .15], armL: [0, 0, -3.05], armR: [0, 0, 2.55], foreR: [0, 0, .25], thighL: [0, 0, -.18], thighR: [.3, 0, .5], shinR: [-.7, 0, 0] },
    };
    POSE.lie = { hips: [0, 0, 1.5708], torso: [0, 0, -.34], head: [.05, 0, -.4], armL: [1.46, 0, -1.23], foreL: [.15, 0, 0], armR: [.15, 0, .12], foreR: [.4, 0, -.15], handR: [0, 0, 0], thighL: [.25, 0, -.02], shinL: [-.25, 0, 0], thighR: [.65, 0, -.12], shinR: [-.9, 0, 0], footL: [-.5, 0, 0], footR: [-.4, 0, 0] };
    POSE.up = { ...sym(2.75, 0, .12, .1, .06, -.2), head: [-.1, 0, 0] };
    POSE.head = { ...sym(2.4, 0, 1.9, .1, .06, -.2), handR: [0, -1.5708, 0], handL: [0, 1.5708, 0] };
    POSE.rubA = { ...POSE.stance, armR: [.3, 0, -.5], armL: [.45, 0, .5], foreR: [1.2, 0, -1], foreL: [1.2, 0, 1], handR: [0, 3.1416, 0], handL: [0, -3.1416, 0] };
    POSE.rubB = { ...POSE.rubA, armR: [.45, 0, -.5], armL: [.3, 0, .5] };
    const last = [];
    const mkRx = (k, from, x, s) => {
      const g = !!from.hips && Math.abs(from.hips[2]) > 1, S0 = POSE.stance;
      const arms = (ax, az, fx, fz) => ({ armR: [ax, 0, az], armL: [ax, 0, -az], foreR: [fx, 0, fz], foreL: [fx, 0, -fz] });
      const R = { footR: [.08, 0, 0], footL: [.08, 0, 0], thighR: [.1, 0, .08], thighL: [.1, 0, -.08], shinR: [-.18, 0, 0], shinL: [-.18, 0, 0], ...arms(.05, .12, .15, 0) };
      const LOW = { ...POSE.crouch, ...arms(.2, .2, .3, 0), torso: [-.35, 0, 0] };
      const n = k === 1 ? 4 : 3;
      let v = Math.floor(Math.random() * n);
      if (v === last[k]) v = (v + 1 + Math.floor(Math.random() * (n - 1))) % n;
      last[k] = v;
      let list;
      if (k === 2) {
        const away = { armL: [.66, 0, -.65], foreL: [1.17, 0, -2.98] }, tap = { armL: [1.7, 0, -2.07], foreL: [.26, 0, -1.44] };
        const one = { ...R, armR: [1.33, 0, 1.64], foreR: [.7, 0, 1.7] };
        list = v === 0 ? [[.22, POSE.up], [.75, POSE.up], [1.05, S0]]
          : v === 1 ? [[.16, POSE.rubA], [.34, POSE.rubB], [.52, POSE.rubA], [.7, POSE.rubB], [.95, S0]]
            : [[.2, { ...one, ...away }], [.34, { ...one, ...tap }], [.48, { ...one, ...away }], [.62, { ...one, ...tap }], [.78, { ...one, ...away }], [1.05, S0]];
      } else if (k === 3) {
        const out = { ...R, torso: [0, -s * .8, 0], head: [0, -s * .5, 0] };
        const shrug = { ...R, ...arms(-.12, .22, .97, 1.75), lift: [0, .07, 0], head: [-.08, 0, .14] };
        const hips = { ...R, ...arms(-.15, .72, .13, -1.63) };
        list = v === 0 ? [[.4, out], [.7, out], [1.15, S0]] : v === 1 ? [[.26, shrug], [.8, shrug], [1.1, S0]] : [[.3, hips], [1.05, hips], [1.35, S0]];
      } else {
        const head = { ...R, ...arms(.15, 2.53, -.04, 1.73), handR: [0, -1.5708, 0], handL: [0, 1.5708, 0] };
        const drop = { ...R, ...arms(.08, .06, .05, 0), torso: [-.25, 0, 0], head: [-.6, 0, 0] };
        const turned = { ...R, hips: [0, -s * 1.9, 0], head: [-.3, 0, 0], armR: [3.09, 0, -.33], foreR: [.41, 0, -2.24] };
        const face = { ...R, head: [-.2, 0, 0], armR: [1.61, 0, 1.78], foreR: [.47, 0, 1.9], handR: [0, 3.1416, 0] };
        if (v === 3 && g) return { t: 0, x, done: false, keys: [[0, from], [.55, from], [.95, LOW], [1.35, S0]] };
        list = v === 0 ? [[.28, head], [.95, head], [1.25, S0]] : v === 1 ? [[.32, drop], [1, drop], [1.3, S0]]
          : v === 2 ? [[.4, turned], [.95, turned], [1.35, S0]] : [[.3, face], [.95, face], [1.25, S0]];
      }
      const up = g ? [[.32, LOW], [.55, R]] : [];
      return { t: 0, x, done: false, keys: [[0, from], ...up, ...list.map(([t, q]) => [t + (g ? .55 : 0), q])] };
    };
    const ACTIONS = {
      jump: [[0, 'stance'], [.18, 'crouch'], [.45, 'stretch', 0, .55], [.75, 'crouch'], [1, 'stance']],
      diveR: [[0, 'stance'], [.15, 'crouch'], [.55, 'diveR', 1.6, .75], [.9, 'diveR', 2, .1], [1.6, 'stance', 0]],
      diveL: [[0, 'stance'], [.15, 'crouch'], [.55, 'diveL', -1.6, .75], [.9, 'diveL', -2, .1], [1.6, 'stance', 0]],
    };
    const mix = (a, b, t) => { const o = {}; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) o[k] = [0, 1, 2].map((i) => (a[k] ? a[k][i] : 0) * (1 - t) + (b[k] ? b[k][i] : 0) * t); return o; };
    const rot = (r) => {
      const [x, y, z] = r, cx = Math.cos(x), sx = Math.sin(x), cy = Math.cos(y), sy = Math.sin(y), cz = Math.cos(z), sz = Math.sin(z);
      return [[cy * cz, sz, -sy * cz], [-cy * sz * cx + sy * sx, cz * cx, sy * sz * cx + cy * sx], [cy * sz * sx + sy * cx, -cz * sx, -sy * sz * sx + cy * cx]];
    };
    const app = (m, p) => [0, 1, 2].map((i) => m[0][i] * p[0] + m[1][i] * p[1] + m[2][i] * p[2]);
    let clock = 0, action = null, track = null, drawn = [], rx = null, pendK = 0, pendS = 1, bt = 0, jt = 1;
    const ph = (makeBody.n = (makeBody.n || 0) + 1) * 2.3;
    const ease = (t) => { const c = clamp(t, 0, 1); return c * c * (3 - 2 * c); };
    const build = (pose, x) => {
      const w = [];
      for (const o of bones) {
        const P = w[o.parent], local = rot(pose[o.name] || [0, 0, 0]);
        const m = P ? local.map((c) => app(P.m, c)) : local;
        const at = P ? app(P.m, o.at.map((v, i) => (v + (pose.lift && o.name.startsWith('arm') ? pose.lift[i] : 0)) * S)).map((v, i) => v + P.p[i]) : [x, 0, kz];
        w.push({ o, m, p: at });
      }
      let low = Infinity, high = -Infinity;
      for (const n of w) for (const h of n.o.hits) for (const end of [h[0], h[1]]) { const y = app(n.m, end.map((v) => v * S))[1] + n.p[1]; low = Math.min(low, y - h[2] * S); high = Math.max(high, y + h[2] * S); }
      return { w, low, high };
    };
    const self = {
      x: 0, vx: 0, gr: 0, b: 0,
      dive(side, spd, hgt) {
        self.gr = 1;
        const T = .35 + spd * .55, H = .15 + hgt * 1.2, n = side > 0 ? 'diveR' : 'diveL';
        action = { hold: true, t: 0, keys: side ? [[0, 'stance'], [.2 * T, 'crouch'], [T, n, side * 1.6, H], [T + .3, side > 0 ? 'lieR' : 'lieL', side * 2, 0]] : ACTIONS.jump.map((f) => [f[0] * T, f[1], f[2], f[3] === undefined ? undefined : f[3] * hgt]) };
      },
      play(name) { if (ACTIONS[name]) action = { keys: ACTIONS[name], t: 0 }; },
      reset() { clock = 0; action = null; track = null; rx = null; pendK = 0; self.gr = 0; self.x = 0; jt = 1; self.tick(0); },
      hop() { if (sd !== 2) jt = 0; },
      grab() { if (self.gr === 1) self.gr = 2; },
      react(k, s) { if (keeper && k) { pendK = k; pendS = s; } },
      calm() { pendK = 0; rx = null; self.gr = 0; },
      aim(cx, cy, T, save) {
        self.gr = 1;
        const side = !save || Math.abs(cx) > .7 ? Math.sign(cx) || 1 : 0;
        let reach, end, part = 'torso', at = [0, .3, 0];
        if (side) {
          const a = clamp(1.57 - (cy - .2) * .6, .6, 1.57), base = POSE[side > 0 ? 'diveR' : 'diveL'];
          reach = { ...base, hips: [0, 0, -side * a] }; end = POSE[side > 0 ? 'lieR' : 'lieL'];
          if (!save || Math.abs(cx) > 1.5) { part = side > 0 ? 'foreR' : 'foreL'; at = [0, -.34, 0]; }
        } else {
          reach = POSE[cy > 1.2 ? 'stretch' : 'crouch']; end = POSE.stance;
          if (cy > 1.8) { part = 'foreR'; at = [0, -.34, 0]; } else if (cy < .7) { part = 'hips'; at = [0, 0, 0]; }
        }
        let b = build(reach, 0);
        if (!save) { reach = { ...end, hips: [0, 0, -side * 1.42] }; b = build(reach, 0); }
        const n = b.w.find((o) => o.o.name === part), p = app(n.m, at.map((v) => v * S)).map((v, i) => v + n.p[i]);
        let up = Math.max(0, cy - (p[1] - b.low));
        if (!save) up = Math.max(0, up - Math.max(0, up + b.high - b.low - 1.5));
        track = { t: 0, T, from: Math.max(0, T - .6), x: cx - p[0], up, side, reach, end, save };
      },
      tick(dt) {
        bt += dt; if (!rx) clock += dt;
        let x = wx, up = 0, pose = !keeper && MAP === '9' ? sd === 2 ? POSE.lie : POSE.wall : POSE.stance;
        if (keeper ? MAP === '2' || MAP === '10' : MAP === '5' || MAP === '7') {
          const q = (clock * SPD + AMP + (MAP === '7' ? sd * AMP : 0)) % (4 * AMP);
          x = q < 2 * AMP ? q - AMP : 3 * AMP - q;
          const step = mix(POSE.close, POSE.wide, .5 - .5 * Math.cos(clock * SPD / .7 * 6.2832));
          pose = { ...POSE.stance };
          for (const k of ['thighR', 'thighL', 'shinR', 'shinL']) pose[k] = step[k] || pose[k];
        }
        if (jt < .8) {
          jt += dt;
          const h = Math.sin(clamp(jt / .8, 0, 1) * Math.PI);
          up = .5 * h; pose = { ...pose, thighR: [.4 * h, 0, .03], thighL: [.4 * h, 0, -.03], shinR: [-.9 * h, 0, 0], shinL: [-.9 * h, 0, 0] };
        }
        if (track) {
          const k = track; k.t += dt;
          if (k.t <= k.T) { const e = ease((k.t - k.from) / Math.max(.02, k.T - k.from)); pose = mix(POSE.stance, k.reach, e); x = k.x * e; up = k.up * e; }
          else { const f = ease((k.t - k.T) / .45); pose = mix(k.reach, k.end, f); x = k.x + k.side * .25 * f; up = k.up * (1 - f * f); }
        }
        if (action) {
          action.t += dt;
          const k = action.keys, i = k.findIndex((f) => f[0] > action.t);
          if (i < 0) { if (action.hold) { const z = k[k.length - 1]; pose = POSE[z[1]]; x += z[2] || 0; up = z[3] || 0; } else action = null; }
          else {
            const a = k[i - 1], c = k[i], t = (action.t - a[0]) / (c[0] - a[0]), e = t * t * (3 - 2 * t);
            pose = mix(POSE[a[1]], POSE[c[1]], e); x += (a[2] || 0) * (1 - e) + (c[2] || 0) * e; up = (a[3] || 0) * (1 - e) + (c[3] || 0) * e;
          }
        }
        if (pendK && !rx && (!action || action.hold && action.t >= action.keys[action.keys.length - 1][0]) && (!track || track.t >= track.T + .45)) { rx = mkRx(pendK, pose, x, pendS); pendK = 0; action = null; track = null; self.gr = 0; }
        if (rx) {
          rx.t += dt; const k = rx.keys, i = k.findIndex((f) => f[0] > rx.t);
          if (i < 0) { pose = k[k.length - 1][1]; rx.done = true; } else { const a = k[i - 1], c = k[i]; pose = mix(a[1], c[1], ease((rx.t - a[0]) / (c[0] - a[0]))); }
          x = rx.x; up = 0;
        }
        self.vx = dt ? (x - self.x) / dt : 0; self.x = x;
        const live = ((keeper ? MAP !== '2' && MAP !== '10' : MAP !== '5' && MAP !== '7') || (rx && rx.done)) && !action && !track && !(rx && !rx.done);
        self.b += ((live ? 1 : 0) - self.b) * Math.min(1, dt * (live ? 2 : 12));
        const bw = self.b, bs = Math.sin(bt * 1.9 + ph), bq = Math.sin(bt * .95 + ph * 1.7);
        let dp = pose;
        if (bw > .001) { dp = { ...pose }; const ad = (k, a) => { const v = pose[k] || [0, 0, 0]; dp[k] = [v[0] + a[0] * bw, v[1] + a[1] * bw, v[2] + a[2] * bw]; }; ad('torso', [.026 * bs, 0, .014 * bq]); ad('head', [-.012 * bs, 0, -.008 * bq]); ad('armR', [0, 0, .02 * bs]); ad('armL', [0, 0, -.02 * bs]); }
        const { w, low } = build(pose, x);
        const dy = up - low;
        caps.length = 0; drawn = [];
        for (const n of w) n.p[1] += dy;
        let over = 0;
        if (track && !track.save) {
          for (const n of w) for (const h of n.o.hits) for (const tip of [h[0], h[1]]) { const q = app(n.m, tip.map((v) => v * S)); if (Math.abs(q[0] + n.p[0]) > GW / 2 - .25) over = Math.max(over, q[1] + n.p[1] + h[2] * S - 1.55); }
          for (const n of w) n.p[1] -= over;
        }
        const w2 = dp === pose ? w : build(dp, x).w;
        if (w2 !== w) for (const n of w2) n.p[1] += dy - over;
        for (const n of w) {
          const pt = (l) => app(n.m, l.map((v) => v * S)).map((v, i) => v + n.p[i]);
          for (const h of n.o.hits) caps.push([...pt(h[0]), ...pt(h[1]), h[2] * S]);
        }
        for (const n of w2) {
          const [ex, ey, ez] = n.m, flat = Math.abs(ex[1]) > .9999;
          drawn.push({ m: n.o.alt && self.gr ? n.o.alt[self.gr - 1] : n.o.mesh, off: n.p, sc: n.o.name === 'torso' && bw > .001 ? [1 + .012 * bs * bw, 1 + .006 * bs * bw, 1 + .026 * bs * bw] : undefined, yaw: flat ? Math.atan2(ez[0], ez[2]) : Math.atan2(-ex[2], ex[0]), rotZ: Math.asin(clamp(ex[1], -1, 1)), roll: flat ? 0 : Math.atan2(-ez[1], ey[1]) });
        }
      },
      items: () => drawn,
      caps,
    };
    self.tick(0);
    return self;
  };
  const KEEP = makeBody(true), DEF = makeBody(false, -1), DEF2 = makeBody(false, 1, -.5), WALL9 = MAP === '9' ? [-.9, -.3, .3, .9].map((o) => makeBody(false, 0, 0, 2.4 + o)).concat(makeBody(false, 2, 0, 2.5)) : [], DEFS = MAP === '9' ? WALL9 : MAP === '7' ? [DEF, DEF2] : MAP === '5' ? [DEF] : [], ARMS = new Set([5, 6, 7, 11, 12, 13]), resetDefs = () => { if (MAP === '7') for (const D of DEFS) D.reset(); };
  const BALL = (() => {
    const b = B(), F = (1 + Math.sqrt(5)) / 2, unit = (v) => { const l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; };
    const mix = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t], d2 = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
    const V = []; for (const a of [-1, 1]) for (const c of [-F, F]) V.push([0, a, c], [a, c, 0], [c, 0, a]);
    const near = (i, j) => i !== j && d2(V[i], V[j]) < 2.1;
    function tri(p, q, r, col) {
      const S = 4, s0 = b.n, row = (i) => i * (i + 1) / 2;
      for (let i = 0; i <= S; i++) for (let j = 0; j <= i; j++) { const n = unit(mix(p, mix(q, r, i ? j / i : 0), i / S)); b.v.push(n[0], n[1], n[2], n[0], n[1], n[2], col[0], col[1], col[2], 4); b.n++; }
      for (let i = 0; i < S; i++) for (let j = 0; j <= i; j++) { const a = s0 + row(i) + j, c = s0 + row(i + 1) + j; b.i.push(a, c, c + 1); if (j < i) b.i.push(a, c + 1, a + 1); }
    }
    function panel(pts, col) {
      const m = [0, 1, 2].map((k) => pts.reduce((t, p) => t + p[k], 0) / pts.length), inner = pts.map((p) => mix(m, p, .93)), seam = [.2, .22, .25];
      pts.forEach((p, i) => { const j = (i + 1) % pts.length; tri(m, inner[i], inner[j], col); tri(inner[i], p, pts[j], seam); tri(inner[i], pts[j], inner[j], seam); });
    }
    for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++) if (near(i, j) && near(j, k) && near(i, k)) {
      const A = V[i], C = V[j], D = V[k]; panel([mix(A, C, 1 / 3), mix(A, C, 2 / 3), mix(C, D, 1 / 3), mix(C, D, 2 / 3), mix(D, A, 1 / 3), mix(D, A, 2 / 3)], [.95, .95, .93]);
    }
    V.forEach((a, i) => {
      const n = unit(a), pts = V.map((v, j) => near(i, j) ? mix(a, v, 1 / 3) : null).filter(Boolean), e = unit([0, 1, 2].map((k) => pts[0][k] - a[k]));
      const f = [n[1] * e[2] - n[2] * e[1], n[2] * e[0] - n[0] * e[2], n[0] * e[1] - n[1] * e[0]], ang = (p) => Math.atan2((p[0] - a[0]) * f[0] + (p[1] - a[1]) * f[1] + (p[2] - a[2]) * f[2], (p[0] - a[0]) * e[0] + (p[1] - a[1]) * e[1] + (p[2] - a[2]) * e[2]);
      panel(pts.sort((p, q) => ang(p) - ang(q)), [.04, .045, .06]);
    });
    return RD.mesh(fin(b));
  })();
  const NET = (() => {
    const CELL = .14, W = .006, DT = 1 / 120, b = B();
    const panels = [[[-PX, 0, ZN], [2 * PX, 0, 0], [0, PY, 0], 2], [[-PX, 0, ZG], [0, 0, ZN - ZG], [0, PY, 0], 0], [[PX, 0, ZG], [0, 0, ZN - ZG], [0, PY, 0], 0], [[-PX, PY, ZG], [2 * PX, 0, 0], [0, 0, ZN - ZG], 1]].map(([o, U, V, axis]) => {
      const lu = Math.hypot(...U), lv = Math.hypot(...V), nu = Math.round(lu / CELL), nv = Math.round(lv / CELL), size = (nu + 1) * (nv + 1) * 3;
      const P = { o, axis, nu, nv, lu, lv, eu: U.map((x) => x / lu), ev: V.map((x) => x / lv), d: new Float32Array(size), s: new Float32Array(size), edges: [] };
      const rest = (i, j) => [0, 1, 2].map((k) => o[k] + U[k] * i / nu + V[k] * j / nv), n = [0, 0, 0]; n[axis] = axis === 1 ? 1 : -1;
      const edge = (i0, j0, i1, j1, side) => {
        const p = rest(i0, j0), q = rest(i1, j1), at = (r, t) => r.map((x, k) => x + side[k] * t);
        P.edges.push([b.n * 10, (j0 * (nu + 1) + i0) * 3, (j1 * (nu + 1) + i1) * 3, at(p, -W), at(q, -W), at(q, W), at(p, W)]);
        face(b, n, [at(p, -W), at(q, -W), at(q, W), at(p, W)], [.6, .68, .7]);
      };
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { if (i < nu) edge(i, j, i + 1, j, P.ev); if (j < nv) edge(i, j, i, j + 1, P.eu); }
      return P;
    });
    const mesh = RD.mesh(fin(b)), gl = cv.getContext('webgl');
    let live = 0, acc = 0;
    function draw() {
      const v = mesh.v;
      for (const P of panels) for (const [at, a, c, ...q] of P.edges) {
        const d = P.d, glow = Math.min(.4, 1.5 * Math.hypot(d[a], d[a + 1], d[a + 2]));
        q.forEach((p, n) => { const k = n === 0 || n === 3 ? a : c, o = at + n * 10; for (let x = 0; x < 3; x++) v[o + x] = p[x] + d[k + x]; v[o + 6] = .6 + glow; v[o + 7] = .68 + glow; v[o + 8] = .7 + glow; });
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, v);
    }
    function step() {
      for (const P of panels) {
        const { d, s, nu, nv } = P, row = (nu + 1) * 3;
        for (let j = 1; j < nv; j++) for (let i = 1; i < nu; i++) for (let x = 0, k = j * row + i * 3; x < 3; x++, k++) s[k] += DT * (600 * (d[k - 3] + d[k + 3] + d[k - row] + d[k + row] - 4 * d[k]) - 16 * d[k] - 2.2 * s[k]);
        for (let k = 0; k < d.length; k++) d[k] = clamp(d[k] + s[k] * DT, -.8, .8);
      }
    }
    const local = (P, p) => { const r = [p[0] - P.o[0], p[1] - P.o[1], p[2] - P.o[2]], dot = (e) => r[0] * e[0] + r[1] * e[1] + r[2] * e[2]; return [dot(P.eu), dot(P.ev), r[P.axis]]; };
    return {
      mesh,
      hit(index, p, vel, om) {
        const P = panels[index], vn = vel[P.axis]; if (Math.abs(vn) < .4) return;
        const [u, w] = local(P, p), n = [0, 0, 0]; n[P.axis] = Math.sign(vn);
        const spinV = [om[1] * n[2] - om[2] * n[1], om[2] * n[0] - om[0] * n[2], om[0] * n[1] - om[1] * n[0]];
        for (let j = 1; j < P.nv; j++) for (let i = 1; i < P.nu; i++) {
          const du = u - i * P.lu / P.nu, dv = w - j * P.lv / P.nv, f = Math.exp(-(du * du + dv * dv) / .18), k = (j * (P.nu + 1) + i) * 3;
          for (let x = 0; x < 3; x++) P.s[k + x] += f * (x === P.axis ? vn : .25 * vel[x] + .6 * R * spinV[x] + 1.3 * Math.abs(vn) * (P.eu[x] * du + P.ev[x] * dv));
        }
        live = 4.5;
      },
      push(p) {
        const out = p.slice();
        for (const P of panels) {
          const [u, w, h] = local(P, p); if (Math.abs(h) > R + .05 || u < 0 || u > P.lu || w < 0 || w > P.lv) continue;
          const k = (Math.round(w / P.lv * P.nv) * (P.nu + 1) + Math.round(u / P.lu * P.nu)) * 3;
          out[P.axis] += P.d[k + P.axis];
        }
        return out;
      },
      tick(dt) {
        if (live <= 0) return;
        live -= dt; acc = Math.min(acc + dt, .1);
        while (acc >= DT) { step(); acc -= DT; }
        if (live <= 0) panels.forEach((P) => { P.d.fill(0); P.s.fill(0); });
        draw();
      },
      reset() { live = 0; panels.forEach((P) => { P.d.fill(0); P.s.fill(0); }); draw(); },
    };
  })();
  const RING = (() => {
    const b = B();
    for (let k = 0; k < 24; k++) { const a0 = k / 24 * 6.2832, a1 = (k + 1) / 24 * 6.2832, c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1); face(b, [0, 0, -1], [[.1 * c0, .1 * s0, 0], [.14 * c0, .14 * s0, 0], [.14 * c1, .14 * s1, 0], [.1 * c1, .1 * s1, 0]], ACC); }
    return RD.mesh(fin(b));
  })();

  let ball, hist = [], total = 0, st = 'aim', timer = 0, modal = null, tt = 0, act = null, gs = null, done = false, rec = false;
  let idx = 0, goals = [], saves = [], taken = [], dived = false, aiT = .9, ghostG = false, ghosting = false;
  const WIN = 5000, GRACE = 2000, LEAD = 500;
  let me = 0, host = !ON, room = null, unsub = null, hbT = null, back = false, started = false, game = 0, seq = 0, seen = 0, cued = '', sigId = '', launchId = '', goAt = 0, lk = '', lkv = null, pend = null, aiL = null, shotO = null, resolved = false, waitT = 0, acc = 0;
  const mkBall = (v, ax, s) => ({ p: P0.slice(), v, ax, s, res: null, kt: false, om: [0, 0, 0], rot: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], age: 0, slow: 0 });
  let cut = 0;
  const newBall = () => { ball = mkBall([0, 0, 0], 0, 'ready'); cut = 0; KEEP.calm(); NET.reset(); };
  const offScreen = () => {
    const th = Math.max(TV, TH / (cv.width / cv.height)), hf = ($('hud').offsetHeight || 0) / (cv.clientHeight || 1);
    const ty = YTG + hf * th * DD - EYE[1], l = Math.hypot(ty, FD), fy = ty / l, fz = FD / l, p = ball.p, y = p[1] - EYE[1], x = p[0] - EYE[0], z = x * HX + (p[2] - EYE[2]) * HZ;
    const depth = y * fy + z * fz, up = y * fz - z * fy;
    return depth <= 0 || Math.abs(x * HZ - (p[2] - EYE[2]) * HX) - R > depth * th * cv.width / cv.height || up - R > depth * th * (1 - 2 * hf) || up + R < -depth * th;
  };
  const gone = () => ball.s === 'ready' || ball.s === 'rest' || offScreen();
  const hH = () => stage.clientHeight || 1;
  const camY = () => { const asp = cv.width / cv.height, th = Math.max(TV, TH / asp); return YTG + ($('hud').offsetHeight || 0) / (cv.clientHeight || 1) * th * DD; };
  const aimOf = (dx, dy) => {
    const h = hH(), w = clamp(1.2 + (dy / h - L0) * KWV, .25, 3), ty = camY() - EYE[1], tz = FD, l = Math.hypot(ty, tz), fy = ty / l, fz = tz / l;
    const ry = P0[1] - EYE[1], rz = (P0[0] - EYE[0]) * HX + (P0[2] - EYE[2]) * HZ, yr = (ry * fz - rz * fy) / (ry * fy + rz * fz), k = dx / Math.max(dy, .02 * h);
    let u = 0; for (let i = 0; i < 8; i++) { const d = launch(u, w), a = d[0] * HX + d[2] * HZ; u = clamp((d[1] * fz - a * fy - yr * (d[1] * fy + a * fz)) * k * (MAP === '10' ? D10 : ZG - P0[2]) / (MAP === '10' ? a : d[2] * HZ), -UX, UX); }
    return [u, w];
  };
  const win = () => st === 'go' && !lk && N.serverNow() < goAt + WIN;
  const canThrow = () => ON ? win() && !modal && SHOTS[idx][0] === me : st === 'aim' && !modal && (!IA || SHOTS[idx][0] === me);
  const canDive = () => ON ? win() && !modal && SHOTS[idx][1] === me : IA && (st === 'aim' || st === 'fly') && !modal && !dived && SHOTS[idx][1] === me;

  function launch(u, w) {
    const dx = MAP === '10' ? D10 * HX - u * HZ : CX - P0[0] - u, dz = MAP === '10' ? D10 * HZ + u * HX : ZG - P0[2], dh = Math.hypot(dx, dz), dy = w - P0[1], a = G * dh * dh / (2 * VR * VR);
    const T = (dh - Math.sqrt(Math.max(0, dh * dh - 4 * a * (a + dy)))) / (2 * a), th = Math.atan(T);
    return [dx / dh * Math.cos(th), Math.sin(th), dz / dh * Math.cos(th)];
  }
  function shoot(u, w, v, c, kd) {
    const d = launch(u, w), tf = MAP === '10' ? D10 / ((d[0] * HX + d[2] * HZ) * v) : (ZG - P0[2]) / (d[2] * v), A = -2 * (MAP === '10' ? CM10 : CM) * c / (tf * tf);
    ball = mkBall([d[0] * v, d[1] * v, d[2] * v], MAP === '10' ? A * HZ : A, 'fly'); ball.om = [-d[2] * 9, -c * 16, d[0] * 9];
    if (MAP === '10') ball.az = -A * HX;
    st = 'fly'; hud();
    ghostG = ghost();
    if (MAP === '9') for (const D of WALL9) D.hop();
    if (MAP === '6') bend(); else if (MAP === '4') read(); else if (ON) { if (kd) KEEP.dive(kd[0], kd[1], kd[2]); } else if (MAP === '9') { const r = Math.random(); KEEP.dive(r < .7 ? -1 : r < .9 ? 1 : 0, Math.random(), Math.random()); } else if (MAP === '3' || MAP === '5' || MAP === '7' || (IA && SHOTS[idx][1] !== me)) { const r = Math.random(); KEEP.dive(r < .2 ? 0 : r < .6 ? -1 : 1, Math.random(), Math.random()); }
  }
  let stop = false;
  function predict() {
    const keep = ball; let t = 0, hit = null; ghosting = true;
    ball = Object.assign({}, keep, { p: keep.p.slice(), v: keep.v.slice(), om: keep.om.slice(), rot: keep.rot.map((a) => a.slice()) });
    for (let k = 0; k < 2400 && !ball.res && ball.s !== 'rest'; k++) { stepBall(1 / 240); t += 1 / 240; if (!hit && ball.p[2] >= KZ - R) hit = { t, x: ball.p[0], y: ball.p[1] }; }
    const line = ball.at; ball = keep; ghosting = false;
    return { t, hit, line, inside: !!line && Math.abs(line[0]) < GW && line[1] > 0 && line[1] < GH };
  }
  function bend() {
    stop = false;
    const real = predict(), keep = ball;
    ball = Object.assign({}, keep, { ax: 0, om: [keep.om[0], 0, keep.om[2]] });
    const flat = predict(); ball = keep;
    if (!flat.hit) return;
    const x = clamp(flat.hit.x, -GW + .2, GW - .2), y = clamp(flat.hit.y, .15, GH - .1);
    stop = !!real.hit && real.inside && Math.hypot(real.hit.x - x, real.hit.y - y) < .45;
    KEEP.aim(x, y, flat.hit.t, true);
  }
  function read() {
    stop = false;
    const { hit, line, inside } = predict();
    const corner = (x, y) => Math.abs(x) >= GW / 2 && y >= GH * 2 / 3;
    if (!hit) return;
    if (inside && !corner(line[0], line[1])) { stop = true; KEEP.aim(hit.x, hit.y, hit.t, true); return; }
    const to = inside ? line : line || [hit.x, hit.y], x = clamp(to[0], -GW + .2, GW - .2), y = clamp(to[1], .15, GH - .25);
    if (inside || corner(x, y + .2)) KEEP.aim(Math.sign(x) * Math.min(Math.abs(x), 2.6), 1.2, hit.t, false);
    else KEEP.aim(x, y, hit.t, false);
  }
  function ghost() {
    const keep = ball; ghosting = true;
    ball = Object.assign({}, keep, { p: keep.p.slice(), v: keep.v.slice(), om: keep.om.slice(), rot: keep.rot.map((a) => a.slice()) });
    for (let k = 0; k < 1500 && !ball.res && ball.s !== 'rest'; k++) stepBall(1 / 60);
    const g = ball.res === 'goal'; ball = keep; ghosting = false; return g;
  }
  const aiPick = () => [(Math.random() * 2 - 1) * (GW + .6), .3 + Math.random() * (GH - .1), clamp(V0 + (Math.random() * 2 - 1) * 2.5, 6, 26), (Math.random() * 2 - 1) * .4];
  function aiShot() { shoot(...aiPick()); }
  const MAT = { def: [.2, .3], ground: [.62, .12], post: [.7, .06], keeper: [.42, .18], net: [.1, .35], wall: [.55, .15] };
  function bounce(n, depth, kind) {
    const p = ball.p, v = ball.v, m = MAT[kind];
    for (let i = 0; i < 3; i++) p[i] += n[i] * depth;
    const vn = v[0] * n[0] + v[1] * n[1] + v[2] * n[2]; if (vn >= 0) return;
    const e = -vn > .5 ? m[0] : 0, keep = -vn > .5 ? 1 - m[1] : 1;
    for (let i = 0; i < 3; i++) { const t = v[i] - vn * n[i]; v[i] = t * keep - e * vn * n[i]; }
    ball.om = [(n[1] * v[2] - n[2] * v[1]) / R, (n[2] * v[0] - n[0] * v[2]) / R, (n[0] * v[1] - n[1] * v[0]) / R];
    ball.ax = 0; ball.az = 0; ball.hit = true;
    if (kind === 'keeper' && (MAP === '3' || MAP === '5' || MAP === '6' || MAP === '7' || MAP === '8' || MAP === '9' || IA) && v[2] > 0) v[2] = -v[2] * .3;
  }
  function touch(x, y, z, rr, kind) {
    const p = ball.p, d = [p[0] - x, p[1] - y, p[2] - z], l = Math.hypot(d[0], d[1], d[2]);
    if (l >= rr || l < 1e-6) return false;
    bounce([d[0] / l, d[1] / l, d[2] / l], rr - l, kind); return true;
  }
  function capsule(c, kind) {
    const p = ball.p, dx = c[3] - c[0], dy = c[4] - c[1], dz = c[5] - c[2], t = clamp(((p[0] - c[0]) * dx + (p[1] - c[1]) * dy + (p[2] - c[2]) * dz) / (dx * dx + dy * dy + dz * dz), 0, 1);
    return touch(c[0] + dx * t, c[1] + dy * t, c[2] + dz * t, c[6] + R, kind);
  }
  function solid(q) {
    const p = ball.p, kind = q[6] || 'keeper', c = [clamp(p[0], q[0], q[1]), clamp(p[1], q[2], q[3]), clamp(p[2], q[4], q[5])];
    if (c[0] !== p[0] || c[1] !== p[1] || c[2] !== p[2]) return touch(c[0], c[1], c[2], R, kind);
    let best = null;
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { const d = s < 0 ? p[i] - q[i * 2] : q[i * 2 + 1] - p[i]; if (!best || d < best[0]) best = [d, i, s]; }
    const n = [0, 0, 0]; n[best[1]] = best[2]; bounce(n, best[0] + R, kind); return true;
  }
  function spin(dt) {
    const o = ball.om, w = Math.hypot(o[0], o[1], o[2]); if (w < 1e-4) return;
    const k = [o[0] / w, o[1] / w, o[2] / w], c = Math.cos(w * dt), s = Math.sin(w * dt);
    ball.rot = ball.rot.map((a) => { const d = (k[0] * a[0] + k[1] * a[1] + k[2] * a[2]) * (1 - c); return [a[0] * c + (k[1] * a[2] - k[2] * a[1]) * s + k[0] * d, a[1] * c + (k[2] * a[0] - k[0] * a[2]) * s + k[1] * d, a[2] * c + (k[0] * a[1] - k[1] * a[0]) * s + k[2] * d]; });
  }
  function stepBall(dt) {
    if (ball.s === 'ready' || ball.s === 'rest') return;
    const n = Math.max(1, Math.ceil(dt * 960)), h = dt / n, p = ball.p, v = ball.v;
    let line = null, kf = false;
    for (let k = 0; k < n; k++) {
      const x0 = p[0], y0 = p[1], z0 = p[2];
      v[0] += ball.ax * h; v[1] -= G * h; if (ball.az) v[2] += ball.az * h;
      for (let i = 0; i < 3; i++) p[i] += v[i] * h;
      let soft = false;
      for (const c of POSTS) capsule(c, 'post');
      v[0] -= KEEP.vx;
      if (!ghosting && MAP !== '4' && !(MAP === '6' && stop)) KEEP.caps.forEach((c, i) => { if (!(MAP === '8' && ARMS.has(i)) && capsule(c, 'keeper')) { ball.kt = true; kf = true; if (i === 7 || i === 13) KEEP.grab(); } });
      if (!ghosting && stop && !ball.kt && p[2] >= KZ - R) { ball.kt = true; KEEP.grab(); ball.ax = 0; v[0] = v[0] * .35 + Math.sign(p[0]) * 1.5; v[1] = v[1] * .3 + 1; v[2] = -Math.abs(v[2]) * .22; }
      v[0] += KEEP.vx;
      if (!ghosting) for (const D of DEFS) { v[0] -= D.vx; for (const c of D.caps) capsule(c, 'def'); v[0] += D.vx; }
      BOXES.forEach((q, i) => { const vel = v.slice(), om = ball.om; if (solid(q)) { soft = true; if (!ghosting) NET.hit(i, p, vel, om); } });
      for (const q of WALLS) if (solid(q)) soft = true;
      if (soft) { v[0] *= 1 - 2 * h; v[2] *= 1 - 2 * h; }
      if (p[1] <= R) {
        bounce([0, 1, 0], R - p[1], 'ground');
        const sp = Math.hypot(v[0], v[2]), f = sp ? Math.max(0, sp - (1.2 + .5 * sp) * h) / sp : 0; v[0] *= f; v[2] *= f;
        ball.om = [v[2] / R, ball.om[1] * (1 - 3 * h), -v[0] / R];
      }
      if (!ball.res) {
        if (!line && z0 < ZG && p[2] >= ZG) { const f = (ZG - z0) / (p[2] - z0); line = [x0 + (p[0] - x0) * f, y0 + (p[1] - y0) * f]; }
      }
      spin(h);
    }
    if (!ball.res) {
      if (line) ball.at = line;
      if (line) ball.res = !(MAP === '8' && ball.kt) && !((MAP === '9' || MAP === '10') && kf) && Math.abs(line[0]) < GW && line[1] > 0 && line[1] < GH ? 'goal' : 'miss';
      else if ((MAP !== '10' || ball.hit) && p[2] < ZG && v[2] <= 0) ball.res = 'miss';
      if (ball.res) { ball.s = 'post'; ball.ax = 0; ball.az = 0; }
    }
    ball.age += dt; ball.slow = Math.hypot(v[0], v[1], v[2]) < .25 ? ball.slow + dt : 0;
    if (ball.slow > .25 || ball.age > 15) { ball.s = 'rest'; ball.res = ball.res || 'miss'; }
  }

  function hudIa() {
    const pg = $('hProg'), sh = SHOTS[Math.min(idx, NSH - 1)][0];
    $('hRnd').textContent = `${Math.min(idx + 1, NSH)}/${NSH}`;
    $('hTot').textContent = goals[sh]; $('hTot').previousElementSibling.textContent = sh === me ? tx.goals : PL[sh].name;
    if (pg.childElementCount !== NSH) pg.innerHTML = '<i></i>'.repeat(NSH);
    Array.prototype.forEach.call(pg.children, (e, k) => { e.className = st === 'end' || k < idx ? 'done' : k === idx ? 'cur' : ''; });
    board();
  }
  function board() {
    const el = $('board'), hd = mk('div', 'hd'); hd.append(mk('i'), mk('span', '', tx.player), mk('em', '', tx.taken), mk('b', '', tx.goals));
    el.replaceChildren(hd, ...PL.map((p, k) => {
      const r = mk('div', st === 'end' ? 'dn' : SHOTS[idx][0] === k ? 'on' : ''), i = mk('i');
      i.style.background = PC[k]; r.append(i, mk('span', '', p.name), mk('em', '', taken[k] + '/' + (NP - 1)), mk('b', '', goals[k]));
      return r;
    }));
  }
  function hud() {
    if (IA) return hudIa();
    const sl = $('hSlots').children, pg = $('hProg');
    $('hRnd').textContent = `${Math.min(hist.length + 1, NS)}/${NS}`;
    for (let k = 0; k < NS; k++) { sl[k].textContent = hist[k] !== undefined ? '+' + hist[k] : ''; sl[k].className = hist[k] !== undefined ? 'done' : k === hist.length && st !== 'end' ? 'cur' : ''; }
    $('hTot').textContent = total; $('hBest').textContent = best();
    if (pg.childElementCount !== NS) pg.innerHTML = '<i></i>'.repeat(NS);
    Array.prototype.forEach.call(pg.children, (e, k) => { e.className = st === 'end' || k < hist.length ? 'done' : k === hist.length ? 'cur' : ''; });
  }
  const turnText = () => ON ? (SHOTS[idx][0] === me ? tx.turnMe : SHOTS[idx][1] === me ? tx.keepMe : fmt(tx.turnAi, PL[SHOTS[idx][0]].name)) : `${SHOTS[idx][0] === me ? tx.turnMe : fmt(tx.turnAi, PL[SHOTS[idx][0]].name)} · ${SHOTS[idx][1] === me ? tx.keepMe : fmt(tx.keepAi, PL[SHOTS[idx][1]].name)}`;
  function showRank() {
    const rows = PL.map((p, k) => ({ k, name: p.name, g: goals[k], s: saves[k] })).sort((a, b) => b.g - a.g || b.s - a.s || a.k - b.k);
    let rk = 0; rows.forEach((r, i) => { if (i === 0 || r.g !== rows[i - 1].g || r.s !== rows[i - 1].s) rk = i + 1; r.rk = rk; });
    $('rMap').textContent = `${NP} ${tx.players}`;
    const cell = (l, v) => { const c = mk('div', 'rc'); c.append(mk('span', 'rl', l), mk('b', '', v)); return c; };
    $('rList').replaceChildren(...rows.map((r) => {
      const el = mk('div', 'rp' + (r.k === me ? ' me' : '')), h = mk('div', 'rh'), nm = mk('div', 'nm'), row = mk('div', 'rr');
      nm.append(mk('span', 'nn', r.name)); if (r.k === me) nm.append(mk('span', 'tag', tx.you));
      h.append(mk('span', 'rk r' + Math.min(r.rk, 4), r.rk), nm, mk('b', 'rt', r.g));
      row.append(cell(tx.goals, r.g), cell(tx.saves, r.s)); el.append(h, row);
      return el;
    }));
    const my = rows.find((r) => r.k === me), wn = rows.filter((r) => r.rk === 1), ri = (a, b) => { const d = mk('div', 'ri'); d.append(mk('small', '', a), mk('b', '', b)); return d; };
    $('rInfo').replaceChildren(ri(tx.place, `${my.rk}${my.rk === 1 ? tx.first : tx.nth} ${tx.of} ${NP}${rows.some((o) => o !== my && o.rk === my.rk) ? ' ' + tx.tie : ''}`), ri(wn.length > 1 ? tx.tieH : tx.winner, `${wn.map((r) => r.name).join(' · ')}\n${wn[0].g} ${wn[0].g > 1 ? tx.gN : tx.g1}`));
    openModal('mRank'); $('bRank').hidden = ON && !host;
  }
  function verdictIa() {
    const s = SHOTS[idx][0], k = SHOTS[idx][1], ok = ball.res === 'goal', stop = !ok && ghostG && ball.kt;
    taken[s]++; if (ok) goals[s]++; if (stop) saves[k]++;
    st = 'res'; timer = 2; hud();
    toast(`${s === me ? '' : PL[s].name + ' · '}${ok ? tx.goal : stop ? tx.save : tx.miss} · ${tx.total} ${goals[s]}`, 1300);
  }
  function nextShot() {
    idx++;
    if (idx >= NSH) { st = 'end'; newBall(); hud(); showRank(); return; }
    KEEP.reset(); newBall(); st = 'aim'; aiT = .9; dived = false; hud(); toast(turnText(), 1600);
  }
  function toast(t, ms = 1500) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), ms); }
  function openModal(id) { for (const m of document.querySelectorAll('.modal')) m.hidden = m.id !== id; modal = id; act = null; gs = null; }
  function closeModal() { for (const m of document.querySelectorAll('.modal')) m.hidden = true; modal = null; }

  const snap = () => JSON.stringify({ v: 1, g: game, k: seq, i: idx, r: resolved, G: goals, S: saves, T: taken, end: st === 'end', sh: shotO, c: resolved ? cut : 0 });
  const upd = (u) => { try { return Promise.resolve(N.F.fb.updateRoom(N.gameIdOf(cfg.roomCode), u)).catch(() => { }); } catch (e) { } };
  const pub = () => { if (!host) return; seq++; upd({ st: snap(), state: st === 'end' ? 'ended' : 'playing' }); };
  const member = (i) => room && room.players && room.players[PL[i].u];
  const auto = (i) => PL[i].ai;
  const aiKeep = () => { const r = Math.random(); return [r < .2 ? 0 : r < .6 ? -1 : 1, Math.random(), Math.random()]; };
  const out = (s, ok, stop) => toast(`${s === me ? '' : PL[s].name + ' · '}${ok ? tx.goal : stop ? tx.save : tx.miss} · ${tx.total} ${goals[s]}`, 1300);
  function begin(o) { sigId = o.id; goAt = o.go; KEEP.reset(); newBall(); lk = ''; lkv = null; st = 'sig'; }
  function startSig() {
    const s = SHOTS[idx];
    aiL = { s: auto(s[0]) ? aiPick() : null, k: auto(s[1]) ? aiKeep() : null };
    shotO = { id: `${game}.${idx}.${N.serverNow()}`, go: N.serverNow() + LEAD }; begin(shotO); pub();
  }
  function lock(u, w, v, c) {
    lk = sigId; lkv = { tid: c ? sigId + '|' + c : sigId, u, w, v, t: N.serverNow() };
    if (!host) upd({ [`players/${N.F.uid}/act`]: lkv });
  }
  const gest = (i) => {
    if (i === me) return lk === sigId ? lkv : null;
    const m = member(i), a = m && m.act;
    return a && typeof a.tid === 'string' && a.tid.split('|')[0] === sigId ? a : null;
  };
  function decide(t) {
    const s = SHOTS[idx][0], k = SHOTS[idx][1], as = auto(s), ak = auto(k), a = as ? null : gest(s), b = ak ? null : gest(k);
    if (!(as && ak ? t >= goAt + 1200 : (as || a) && (ak || b)) && t < goAt + WIN + GRACE) return;
    const good = (x) => !!x && [x.u, x.w, x.v].every(Number.isFinite);
    const S = as ? aiL.s : good(a) ? [clamp(a.u, -9, 9), clamp(a.w, .25, 3), clamp(a.v, 6, 26), clamp(+String(a.tid).split('|')[1] || 0, -1, 1)] : null;
    const K = ak ? aiL.k : good(b) ? [Math.round(clamp(b.u, -1, 1)), clamp(b.v, 0, 1), clamp(b.w, 0, 1)] : null;
    shotO = { id: sigId, go: goAt, d: 1, t0: N.serverNow() + 350, s: S, k: K };
    launchId = sigId; pend = shotO; st = 'lock'; pub();
  }
  function play(o) { if (o.s) shoot(o.s[0], o.s[1], o.s[2], o.s[3], o.k); else { KEEP.react(3, 1); if (host) verdictOn(true); else st = 'res'; } }
  function netTick(dt) {
    if (!PL.length) return;
    const t = N.serverNow();
    if (pend && t >= pend.t0) { const o = pend; pend = null; play(o); }
    if (st === 'sig' && t >= goAt) st = 'go';
    if (st === 'go' && t >= goAt + WIN) st = 'lock';
    if (resolved && cut && t >= cut && st !== 'end') {
      if (host) nextOn(); else if (st !== 'wait') { pend = null; KEEP.reset(); newBall(); st = 'wait'; }
    }
    if (!host) return;
    if (st === 'wait' && (waitT -= dt) <= 0) startSig();
    if ((st === 'go' || st === 'lock') && launchId !== sigId) decide(t);
  }
  function cue() {
    const on = PL.length && !resolved && st === 'go';
    let t = on ? turnText() : '';
    if (on) t += `\n${Math.max(1, Math.ceil((goAt + WIN - N.serverNow()) / 1000))}${SHOTS[idx].includes(me) ? ' · ' + tx.hurry : ''}`;
    if (t === cued) return;
    const e = $('toast'); cued = t;
    if (t) { clearTimeout(tt); e.style.whiteSpace = 'pre-line'; e.style.width = 'max-content'; e.style.maxWidth = '92%'; e.style.textAlign = 'center'; e.textContent = t; e.classList.add('on'); } else if (st !== 'res') e.classList.remove('on');
  }
  function verdictOn(none) {
    const s = SHOTS[idx][0], k = SHOTS[idx][1], ok = !none && ball.res === 'goal', stop = !none && !ok && ghostG && ball.kt;
    taken[s]++; if (ok) goals[s]++; if (stop) saves[k]++;
    resolved = true; st = 'res'; timer = 2; hud(); pub(); out(s, ok, stop);
  }
  function nextOn() {
    idx++; resolved = false; shotO = null; pend = null;
    if (idx >= NSH) { st = 'end'; newBall(); hud(); pub(); showRank(); return; }
    KEEP.reset(); newBall(); st = 'wait'; waitT = 0; sigId = launchId = ''; lk = ''; lkv = null; hud(); pub();
  }
  function newOn() {
    game++; idx = 0; resolved = false; shotO = null; pend = null;
    goals = PL.map(() => 0); saves = PL.map(() => 0); taken = PL.map(() => 0);
    KEEP.reset(); newBall(); st = 'wait'; waitT = 3; sigId = launchId = ''; lk = ''; lkv = null;
    closeModal(); hud(); pub();
  }
  const restartOn = () => { if (host) newOn(); };
  function take() {
    pend = null;
    if (st === 'end') showRank(); else if (resolved) nextOn();
    else { shotO = null; KEEP.reset(); newBall(); st = 'wait'; waitT = 1; sigId = launchId = ''; lk = ''; lkv = null; hud(); pub(); }
  }
  function apply(o) {
    const fresh = !started, ng = o.g !== game, ni = o.i !== idx, was = resolved, og = goals.slice(), os = saves.slice();
    started = true; game = o.g; seq = o.k; goals = o.G.slice(); saves = o.S.slice(); taken = o.T.slice(); idx = o.i;
    if (o.end) { st = 'end'; resolved = true; newBall(); hud(); if (modal !== 'mRank') showRank(); return; }
    if (fresh || ng || ni) {
      KEEP.reset(); newBall(); st = 'wait'; sigId = launchId = ''; lk = ''; lkv = null; pend = null; shotO = null;
      if (modal === 'mRank' || modal === 'mWait') closeModal();
    }
    resolved = !!o.r;
    if (resolved && o.c) cut = o.c;
    const x = o.sh;
    if (x && x.id) {
      if (x.id !== sigId) begin(x);
      if (x.d && launchId !== x.id) { launchId = x.id; st = 'lock'; pend = x; }
    }
    if (o.r && !was && !fresh && !ng && !ni) { const s = SHOTS[idx][0], k = SHOTS[idx][1]; out(s, goals[s] > og[s], saves[k] > os[k]); }
    hud();
  }
  function bye(msg) {
    N.clearSavedRoom(); if (unsub) unsub(); unsub = null; clearInterval(hbT);
    $('wTitle').textContent = msg; $('wTxt').textContent = ''; openModal('mWait');
  }
  async function leave() {
    if (unsub) unsub(); unsub = null; clearInterval(hbT);
    if (N.F.uid) {
      try { await Promise.race([host && st === 'end' ? N.F.fb.deleteRoom(N.gameIdOf(cfg.roomCode)) : N.leaveRoom(cfg.roomCode, st !== 'end'), new Promise((r) => setTimeout(r, 2500))]); } catch (e) { }
      if (st === 'end') N.clearSavedRoom();
    }
    location.href = 'index.html';
  }
  function onRoom(d) {
    if (!d) { if (st !== 'end') return bye(tx.closed); N.clearSavedRoom(); location.href = 'index.html'; return; }
    if (!d.players || !d.players[N.F.uid]) return bye(tx.left);
    room = d;
    if (!PL.length) {
      const list = d.seats ? Object.values(d.seats) : []; if (!list.length) return;
      PL = list.map((x) => ({ u: x.u || '', name: String(x.n || tx.player), ai: !x.u })); NP = PL.length; SHOTS = mkShots(NP); NSH = SHOTS.length;
      goals = PL.map(() => 0); saves = PL.map(() => 0); taken = PL.map(() => 0);
      me = PL.findIndex((x) => x.u === N.F.uid); if (me < 0) return bye(tx.notIn);
      $('wTitle').textContent = tx.wait;
    }
    if (d.players[N.F.uid].away && !back) { back = true; upd({ [`players/${N.F.uid}/away`]: false, [`players/${N.F.uid}/lastSeen`]: N.ts() }); }
    let o = null; try { o = d.st ? JSON.parse(d.st) : null; } catch (e) { o = null; }
    const was = host; host = N.hostOf(d) === N.F.uid; $('bRestart').hidden = !host; $('bRank').hidden = !host;
    if (o && o.v === 1 && Array.isArray(o.G) && Array.isArray(o.S) && Array.isArray(o.T) && o.G.length === PL.length && o.S.length === PL.length && o.T.length === PL.length && Number.isInteger(o.i) && o.i >= 0 && o.i <= NSH && (!started || (!host && o.k > seen))) { seen = o.k; apply(o); }
    if (host && started && !was) take();
    if (host && !started) { started = true; newOn(); }
  }
  function commit() {
    if (done) return; done = true;
    let raw; try { raw = localStorage.getItem(KEY); } catch (e) { return; }
    if (!safe) return;
    let d; if (raw === null) d = mkDef(); else { try { d = JSON.parse(raw); } catch (e) { return; } }
    if (!obj(d)) return;
    if (d.maps === undefined || d.maps === null) d.maps = {};
    if (!obj(d.maps)) return;
    if (d.maps[MAP] === undefined || d.maps[MAP] === null) d.maps[MAP] = { best: 0, played: 0 };
    const m = d.maps[MAP]; if (!obj(m)) return;
    const b = Number.isFinite(m.best) && m.best > 0 ? m.best : 0, p = Number.isFinite(m.played) && m.played > 0 ? m.played : 0;
    const nb = Math.max(b, total), np = p + 1; m.best = nb; m.played = np; unlock(d);
    try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { return; }
    data = d; rec = total > b;
  }
  function nextBtn() {
    const b = $('bNext'), id = String(+MAP + 1);
    b.hidden = !isOpen(data, id); $('bAgain').className = b.hidden ? '' : 'secondary';
    if (b.hidden) return;
    b.textContent = tx.play + tx.names[+id - 1];
    b.onclick = () => { try { sessionStorage.setItem(KEY, JSON.stringify({ mode: 'solo', map: id })); } catch (e) { return; } location.reload(); };
  }
  function showEnd() {
    hud();
    $('eTot').textContent = tx.end + total;
    $('eSub').replaceChildren(...hist.map((r) => { const c = mk('div', 'rc'); c.append(mk('span', 'rl', r ? tx.gl : tx.ms), mk('b', '', '+' + r)); return c; }));
    $('eBest').textContent = (rec ? tx.newRec : tx.rec) + best();
    nextBtn(); openModal('mEnd');
  }
  const keep = (h) => { if (IA) return; try { sessionStorage.setItem(KEY, JSON.stringify({ mode: 'solo', map: MAP, run: h })); } catch (e) { } };
  function resume() {
    const r = SS.run;
    newGame();
    if (IA || SS.map !== undefined && String(SS.map) !== MAP || !Array.isArray(r) || !r.length || r.length > NS || !r.every((x) => x === 0 || x === 1)) return;
    hist = r.slice(); total = hist.reduce((a, x) => a + x, 0); keep(hist);
    if (hist.length >= NS) { st = 'end'; commit(); keep([]); showEnd(); } else hud();
  }
  function newGame() { keep([]); KEEP.reset(); resetDefs(); hist = []; total = 0; done = false; rec = false; st = 'aim'; timer = 0; idx = 0; goals = PL.map(() => 0); saves = PL.map(() => 0); taken = PL.map(() => 0); dived = false; aiT = .9; newBall(); closeModal(); hud(); if (IA) toast(turnText(), 1600); }

  function update(dt) {
    KEEP.tick(dt);
    for (const D of DEFS) D.tick(dt);
    NET.tick(dt);
    if (IA && st === 'aim' && PL[SHOTS[idx][0]].ai && !modal && (aiT -= dt) <= 0) aiShot();
    if (st === 'fly') {
      stepBall(dt);
      if (ball.res) KEEP.react(ball.res === 'goal' ? 1 : ghostG && ball.kt ? 2 : 3, Math.sign(ball.p[0]) || 1);
      if (ON) { if (ball.res) { if (host) verdictOn(); else st = 'res'; } }
      else if (IA) { if (ball.res) verdictIa(); }
      else if (ball.res) {
        const ok = ball.res === 'goal'; hist.push(ok ? 1 : 0); total += ok ? 1 : 0; keep(hist);
        st = 'res'; timer = 2; hud();
        toast(`${ok ? tx.goal + ' +1' : tx.miss + ' +0'} · ${tx.total} ${total}`, 1300);
      }
    } else if (st === 'res') {
      stepBall(dt);
      if (ON) { if (host && !cut && gone()) { cut = N.serverNow() + 500; pub(); } }
      else if (!cut) { if (gone()) cut = .5; }
      else if ((cut -= dt) <= 0) {
        if (IA) nextShot();
        else if (hist.length >= NS) { st = 'end'; newBall(); commit(); keep([]); showEnd(); }
        else { if (MAP === '3' || MAP === '4' || MAP === '5' || MAP === '6' || MAP === '7' || MAP === '9') KEEP.reset(); resetDefs(); newBall(); st = 'aim'; hud(); }
      }
    }
  }
  function render() {
    const asp = cv.width / cv.height, th = Math.max(TV, TH / asp), hv = 2 * th * DD, hf = ($('hud').offsetHeight || 0) / (cv.clientHeight || 1);
    const bp = NET.push(ball.p);
    const items = [{ m: SC.ground }, { m: SC.around }, { m: SC.goal }, { m: NET.mesh }, ...KEEP.items(), ...DEFS.flatMap((D) => D.items())];
    const [ex, ey, ez] = ball.rot;
    items.push({ m: BALL, off: bp, sc: [R, R, R], yaw: Math.atan2(-ex[2], ex[0]), rotZ: Math.asin(clamp(ex[1], -1, 1)), roll: Math.atan2(-ez[1], ey[1]) });
    if (gs && canThrow()) {
      const a = aimOf(gs.x - gs.x0, gs.y0 - gs.y), zr = ZG - .9, s = (zr - EYE[2]) / (ZG - EYE[2]);
      if (MAP === '10') items.push({ m: RING, off: [EYE[0] + (P0[0] + D10 * HX - a[0] * HZ - EYE[0]) * .9, EYE[1] + (a[1] - EYE[1]) * .9, EYE[2] + (P0[2] + D10 * HZ + a[0] * HX - EYE[2]) * .9], sc: [.9, .9, .9], yaw: Math.atan2(HX, HZ) });
      else items.push({ m: RING, off: [EYE[0] + (CX - a[0] - EYE[0]) * s, EYE[1] + (a[1] - EYE[1]) * s, zr], sc: [s, s, s] });
    }
    RD.scene({ eye: EYE, tg: [EYE[0] + HX * FD, YTG + hf * hv / 2, EYE[2] + HZ * FD], fov: 2 * Math.atan(th), sky: SKY, ball: ball.p, kx: KEEP.x, items });
  }
  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000); last = now;
    if ((ON || !modal) && !RD.lost) { if (ON) { netTick(dt); acc = Math.min(acc + dt, .25); while (acc >= 1 / 60) { acc -= 1 / 60; update(1 / 60); } cue(); } else update(dt); }
    render();
  }

  const RQ = matchMedia('(orientation: portrait) and (max-width: 700px) and (pointer: coarse)');
  const pos = (e) => RQ.matches ? [e.clientY, -e.clientX] : [e.clientX, e.clientY];
  function release(g) {
    const h = hH(), dx = g.x - g.x0, dy = g.y0 - g.y, L = Math.hypot(dx, dy);
    if (L < MINP * h) return;
    const s = g.s, j = s.length - 1; if (j < 1) return; let i = j - 1; while (i > 0 && s[j][0] - s[i - 1][0] <= 100) i--;
    const dt = Math.max(8, s[j][0] - s[i][0]), sp = Math.hypot(s[j][1] - s[i][1], s[j][2] - s[i][2]) / dt * 1000 / h;
    if (canDive()) { const kd = [Math.abs(dx) < DDZ * h ? 0 : dx > 0 ? -1 : 1, 1 - clamp((sp - DS0) / DSR, 0, 1), clamp(dy / h / DHH, 0, 1)]; if (ON) lock(kd[0], kd[2], kd[1], 0); else { dived = true; KEEP.dive(kd[0], kd[1], kd[2]); } return; }
    let m = 0; for (const q of g.p) { const e = (dx * (g.y0 - q[1]) - dy * (q[0] - g.x0)) / L; if (Math.abs(e) > Math.abs(m)) m = e; }
    const kc = Math.max(0, Math.abs(m) / h - DZ) / (DC - DZ), c = kc ? Math.sign(m) * Math.min(1, kc) : 0, a = aimOf(dx, dy);
    const pv = clamp(VR + (MAP === '10' ? 5 : KV) * (sp - SN0), 6, MAP === '10' ? 32 : 26);
    if (ON) lock(a[0], a[1], pv, c); else shoot(a[0], a[1], pv, c);
  }
  cv.addEventListener('pointerdown', (e) => {
    if (act !== null || e.button > 0 || !(canThrow() || canDive())) return;
    act = e.pointerId; const q = pos(e); gs = { x0: q[0], y0: q[1], x: q[0], y: q[1], s: [[e.timeStamp, q[0], q[1]]], p: [[q[0], q[1]]] };
    try { cv.setPointerCapture(e.pointerId); } catch (x) { } e.preventDefault();
  });
  cv.addEventListener('pointermove', (e) => {
    if (e.pointerId !== act || !gs) return; const q = pos(e); gs.x = q[0]; gs.y = q[1]; gs.s.push([e.timeStamp, q[0], q[1]]); if (gs.s.length > 16) gs.s.shift();
    if (gs.p.length < 600) gs.p.push([q[0], q[1]]);
  });
  const gend = (e) => {
    if (e.pointerId !== act || !gs) return; const g = gs; gs = null; act = null;
    if (e.type !== 'pointerup' || !(canThrow() || canDive())) return;
    const q = pos(e); g.x = q[0]; g.y = q[1]; if (e.timeStamp - g.s[g.s.length - 1][0] > 80) g.s.push([e.timeStamp, q[0], q[1]]); release(g);
  };
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(ev, gend);
  stage.addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key.toLowerCase() === 'escape') { if (modal === 'mPause' || modal === 'mRules') closeModal(); else if (!modal) openModal('mPause'); }
  });
  $('bPause').onclick = () => openModal('mPause'); $('bRules').onclick = () => openModal('mRules'); $('bRulesClose').onclick = closeModal; $('bResume').onclick = closeModal;
  $('bAgain').onclick = $('bRestart').onclick = $('bRank').onclick = ON ? restartOn : newGame; $('bMenu').onclick = $('bMenu2').onclick = $('bMenu4').onclick = () => { if (ON) return leave(); location.href = 'index.html'; };
  const updateVP = () => { document.documentElement.style.setProperty('--vh', window.innerHeight + 'px'); document.documentElement.style.setProperty('--vw', window.innerWidth + 'px'); };
  updateVP(); addEventListener('resize', updateVP); addEventListener('orientationchange', updateVP);
  if (window.ResizeObserver) new ResizeObserver(() => RD.resize()).observe(stage); addEventListener('resize', () => RD.resize());

  for (const s of document.querySelectorAll('#mRules section')) s.hidden = s.classList.contains('net') ? !ON : s.classList.contains('ia') ? !IA : s.classList.contains('solo') && IA;
  if (IA) $('hSlots').parentElement.style.display = 'none';
  if (ON) {
    newBall(); st = 'wait'; $('bRestart').hidden = true; $('wTitle').textContent = tx.conn; openModal('mWait');
    N.initFb().then((ok) => {
      if (!ok) return bye(tx.fail);
      unsub = N.watch(cfg.roomCode, onRoom); N.beat(cfg.roomCode); hbT = setInterval(() => N.beat(cfg.roomCode), N.HB);
    }).catch(() => bye(tx.fail));
    $('bMenu3').onclick = leave;
  } else resume();
  requestAnimationFrame(frame);
})();
