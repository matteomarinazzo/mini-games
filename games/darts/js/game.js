(function () {
  'use strict';
  const M = window.Minigolf, $ = (s) => document.getElementById(s), KEY = 'darts', D = M.darts;
  let MAP = '1';
  const K = M.render.kit, B = K.B, face = K.face, fin = K.fin;
  const cv = $('gl'), stage = $('stage');
  let RD = null; try { RD = M.render.create(cv); } catch (e) { RD = null; }
  if (!RD) { document.body.innerHTML = '<p style="color:#f4ecd8;padding:2em;font:16px sans-serif">WebGL indisponible sur cet appareil.</p>'; return; }

  const BR = .17, ZB = 2.37, YC = 1.73, EYE = [0, 1.7, -.4], P0 = [0, 1.64, .5], G = 9.81, FY = .012, DEG = Math.PI / 180;
  const V0 = 7, SN0 = 3, KV = 1, L0 = .3, KU = 1, KW = 1, TV = .15, TH = .15, MINP = .05;
  const NR = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
  const RED = [.78, .12, .16], GRN = [.1, .52, .28], CREAM = [.96, .9, .74], DARK = [.17, .11, .08], WOOD = [.5, .32, .16], WOODD = [.34, .21, .1], BRASS = [.88, .68, .3], WALL1 = [.14, .4, .26], WALL2 = [.16, .44, .29], STEEL = [.78, .8, .82], ROPE = [.72, .58, .36];
  const SKY = [.12, .33, .22], TINT = [[.9, .15, .18], [.2, .75, .4], [.96, .9, .74]];
  const NB = [0, .93, -.37], NW = [0, .8, -.6], NF = [0, 1, 0], MISS = { label: 'Raté', pts: 0 }, NRD = 5;
  const mk = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };

  const DEF = { v: 1, lang: 'fr', name: '', sound: true, ai: 1, maps: { [MAP]: { best: 0, played: 0 } } };
  function readStore() {
    let raw; try { raw = localStorage.getItem(KEY); } catch (e) { return { ok: false }; }
    if (raw === null) return { ok: true, d: null };
    try { const d = JSON.parse(raw); return d && typeof d === 'object' && !Array.isArray(d) ? { ok: true, d } : { ok: false }; } catch (e) { return { ok: false }; }
  }
  function fill(d) {
    if (d.v === undefined) d.v = 1;
    if (d.lang === undefined) d.lang = 'fr';
    if (d.name === undefined) d.name = '';
    if (d.sound === undefined) d.sound = true;
    if (d.ai === undefined) d.ai = 1;
    if (!d.maps || typeof d.maps !== 'object') d.maps = {};
    if (!d.maps[MAP] || typeof d.maps[MAP] !== 'object') d.maps[MAP] = { best: 0, played: 0 };
    const m = d.maps[MAP]; if (!Number.isFinite(m.best)) m.best = 0; if (!Number.isFinite(m.played)) m.played = 0;
    return d;
  }
  const st0 = readStore();
  let best = 0;

  const N = M.net;
  let SS = {}; try { SS = JSON.parse(sessionStorage.getItem('darts')) || {}; } catch (e) { SS = {}; }
  const ON = SS.mode === 'multi', IA = ON || SS.mode === 'ia', NAI = Math.max(1, Math.min(3, Math.round(+SS.ai) || 1));
  const stN = st0.ok && st0.d && typeof st0.d.name === 'string' && st0.d.name ? st0.d.name : 'Toi';
  const players = [{ name: stN, ai: false }].concat(IA ? Array.from({ length: NAI }, (x, i) => ({ name: 'IA ' + (i + 1), ai: true })) : []);
  const PT = [[1, 1, 1], [.86, .45, .34], [.46, .62, .84], [.92, .74, .34], [.37, .96, .63], [.70, .53, 1], [1, .42, .55], [.30, .82, .88]], PC = ['#ffffff', '#dc7357', '#759fd6', '#ebbd57', '#5ef5a0', '#b387ff', '#ff6b8d', '#4dd1e0'];
  const cfg = ON ? N.read() : null;
  const setMap = (id) => { MAP = id; best = D.best(id); };
  setMap(!ON && D.open(SS.map) ? SS.map : '1');
  let clk = 0, pick = null;
  const now = () => ON ? N.serverNow() / 1000 : clk;
  const mapName = () => D.list()[MAP - 1].name;
  if (ON && !(cfg && N.validCode(cfg.roomCode))) { location.replace('index.html'); return; }
  let me = 0, host = !ON, room = null, unsub = null, hbT = null, back = false, game = 0, seq = 0, seen = 0, pend = null, shot = null, shotId = '', mine = '', aimT = 0;
  if (ON) players.length = 0;

  let OY = YC, OZ = ZB;
  const w3 = (u, v, d) => [-u, OY + v, OZ - d];
  const rad = (r, a, d) => w3(r * BR * Math.sin(a), r * BR * Math.cos(a), d);
  function annulus(b, r0, r1, d, col, n) {
    for (let k = 0; k < n; k++) { const a0 = k / n * 6.2832, a1 = (k + 1) / n * 6.2832; face(b, NB, [rad(r0, a0, d), rad(r1, a0, d), rad(r1, a1, d), rad(r0, a1, d)], col); }
  }
  const GL = [
    [[[.2, 0], [.8, 0], [1, .25], [1, 1.75], [.8, 2], [.2, 2], [0, 1.75], [0, .25], [.2, 0]]],
    [[[.15, 1.65], [.55, 2], [.55, 0]], [[.15, 0], [.95, 0]]],
    [[[0, 1.7], [.25, 2], [.75, 2], [1, 1.75], [1, 1.25], [0, 0], [1, 0]]],
    [[[0, 1.8], [.2, 2], [.8, 2], [1, 1.8], [1, 1.25], [.75, 1], [.35, 1]], [[.75, 1], [1, .75], [1, .2], [.8, 0], [.2, 0], [0, .2]]],
    [[[.75, 0], [.75, 2], [0, .6], [1, .6]]],
    [[[1, 2], [.1, 2], [0, 1.05], [.7, 1.2], [1, .9], [1, .25], [.8, 0], [.2, 0], [0, .2]]],
    [[[.9, 2], [.3, 2], [0, 1.6], [0, .25], [.2, 0], [.8, 0], [1, .25], [1, .8], [.8, 1.05], [.2, 1.05], [0, .8]]],
    [[[0, 2], [1, 2], [.35, 0]]],
    [[[.2, 1], [0, 1.25], [0, 1.75], [.2, 2], [.8, 2], [1, 1.75], [1, 1.25], [.8, 1], [.2, 1]], [[.2, 1], [0, .75], [0, .25], [.2, 0], [.8, 0], [1, .25], [1, .75], [.8, 1]]],
    [[[.1, 0], [.7, 0], [1, .4], [1, 1.75], [.8, 2], [.2, 2], [0, 1.75], [0, 1.2], [.2, .95], [.8, .95], [1, 1.2]]],
  ];
  function number(b, n, cu, cv0, h, t, d) {
    const s = String(n), w = h * .52, gap = w * .26, tw = s.length * w + (s.length - 1) * gap;
    for (let k = 0; k < s.length; k++) {
      const ox = cu - tw / 2 + k * (w + gap), oy = cv0 - h / 2;
      for (const line of GL[+s[k]]) {
        const pts = line.map((p) => [ox + p[0] * w, oy + p[1] * h / 2]);
        for (let i = 0; i < pts.length; i++) {
          const p = pts[i], q = pts[i + 1];
          face(b, NB, [w3(p[0] - t / 2, p[1] - t / 2, d), w3(p[0] + t / 2, p[1] - t / 2, d), w3(p[0] + t / 2, p[1] + t / 2, d), w3(p[0] - t / 2, p[1] + t / 2, d)], CREAM);
          if (!q) break;
          const dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * t / 2, ny = dx / l * t / 2;
          face(b, NB, [w3(p[0] + nx, p[1] + ny, d), w3(q[0] + nx, q[1] + ny, d), w3(q[0] - nx, q[1] - ny, d), w3(p[0] - nx, p[1] - ny, d)], CREAM);
        }
      }
    }
  }
  function sceneMesh() {
    let b = B(); const WZ = ZB + .02;
    for (let k = -24; k < 24; k++) face(b, NW, [[k * .25, 0, WZ], [(k + 1) * .25, 0, WZ], [(k + 1) * .25, 6, WZ], [k * .25, 6, WZ]], k & 1 ? WALL1 : WALL2);
    const back = RD.mesh(fin(b), 'back'); b = B();
    for (let k = -15; k < 15; k++) face(b, NF, [[k * .2, 0, -1], [(k + 1) * .2, 0, -1], [(k + 1) * .2, 0, WZ + .5], [k * .2, 0, WZ + .5]], k & 1 ? WOOD : WOODD);
    face(b, NF, [[-1.5, .002, -.03], [1.5, .002, -.03], [1.5, .002, 0], [-1.5, .002, 0]], BRASS);
    const wall = RD.mesh(fin(b), 'floor');
    return [wall, boardMesh(false), back];
  }
  /** Face de la cible ; local = centrée sur l’origine (elle tourne autour de son centre). */
  function boardMesh(local) {
    OY = local ? 0 : YC; OZ = local ? 0 : ZB; const b = B();
    annulus(b, 1.38, 1.7, -.004, WOOD, 80); annulus(b, 1.7, 1.76, -.004, WOODD, 80);
    annulus(b, 1, 1.34, 0, DARK, 80); annulus(b, 1.34, 1.38, .0004, BRASS, 80);
    annulus(b, 0, .037, 0, RED, 24); annulus(b, .037, .094, 0, GRN, 32);
    const rings = [[.094, .582, 0], [.582, .629, 1], [.629, .953, 0], [.953, 1, 1]];
    for (let i = 0; i < 20; i++) {
      const dark = i % 2 === 0;
      for (const [r0, r1, mult] of rings) {
        const col = mult ? (dark ? RED : GRN) : (dark ? DARK : CREAM);
        for (let s = 0; s < 3; s++) {
          const a0 = (i * 18 - 9 + s * 6) * DEG, a1 = a0 + 6 * DEG;
          face(b, NB, [rad(r0, a0, 0), rad(r1, a0, 0), rad(r1, a1, 0), rad(r0, a1, 0)], col);
        }
      }
    }
    const wr = .0012 / BR;
    for (const r of [.037, .094, .582, .629, .953, 1]) annulus(b, r - wr, r + wr, .0004, BRASS, 80);
    for (let i = 0; i < 20; i++) {
      const a = (i * 18 - 9) * DEG, s = Math.sin(a), c = Math.cos(a), hw = .0012;
      const P = (r, sg) => w3(r * BR * s + sg * hw * c, r * BR * c - sg * hw * s, .0004);
      face(b, NB, [P(.094, 1), P(1, 1), P(1, -1), P(.094, -1)], BRASS);
    }
    for (let i = 0; i < 20; i++) {
      const a = i * 18 * DEG;
      number(b, NR[i], 1.17 * BR * Math.sin(a), 1.17 * BR * Math.cos(a), .19 * BR, .0045, .0003);
    }
    if (local) for (let i = 3; i < b.v.length; i += 10) { b.v[i] = 0; b.v[i + 1] = 0; b.v[i + 2] = -1; }   // normales fixes : la face ne change pas de teinte en tournant
    OY = YC; OZ = ZB; return RD.mesh(fin(b), 'board');
  }
  function cylX(b, x0, x1, r0, r1, col, n, m) {
    for (let k = 0; k < n; k++) {
      const a0 = k / n * 6.2832, a1 = (k + 1) / n * 6.2832, am = (a0 + a1) / 2, P = (x, r, a) => [x, r * Math.cos(a), r * Math.sin(a)];
      face(b, [0, Math.cos(am), Math.sin(am)], [P(x0, r0, a0), P(x1, r1, a0), P(x1, r1, a1), P(x0, r0, a1)], col, m);
    }
  }
  function dartMeshes() {
    const bb = B(), bf = B();
    cylX(bb, 0, -.032, .0003, .0026, STEEL, 8, 3);
    cylX(bb, -.032, -.042, .0026, .0048, BRASS, 10, 3); cylX(bb, -.042, -.072, .0048, .0048, BRASS, 10, 3); cylX(bb, -.072, -.08, .0048, .0028, BRASS, 10, 3);
    cylX(bb, -.08, -.114, .0028, .0028, CREAM, 8, 0);
    for (let q = 0; q < 4; q++) {
      const f = q * Math.PI / 2, c = Math.cos(f), s = Math.sin(f), P = (x, r) => [x, r * c, r * s];
      face(bf, [0, -s, c], [P(-.11, .002), P(-.15, .002), P(-.15, .021), P(-.126, .019)], [1, 1, 1]);
    }
    const br = B();
    for (let k = 0; k < 24; k++) {
      const a0 = k / 24 * 6.2832, a1 = (k + 1) / 24 * 6.2832;
      face(br, NB, [[.01 * Math.cos(a0), .01 * Math.sin(a0), 0], [.0125 * Math.cos(a0), .0125 * Math.sin(a0), 0], [.0125 * Math.cos(a1), .0125 * Math.sin(a1), 0], [.01 * Math.cos(a1), .01 * Math.sin(a1), 0]], [1, .92, .55]);
    }
    return { body: RD.mesh(fin(bb), 'body'), flight: RD.mesh(fin(bf), 'flight'), ret: RD.mesh(fin(br), 'ret') };
  }
  const SCN = sceneMesh(), DM = dartMeshes();
  let BL = null; const boardLocal = () => BL || (BL = boardMesh(true));
  const BMUL = (.5 + .62 * Math.max(0, (NB[1] * .8 + NB[2] * .3) / Math.hypot(.4, .8, .3))) / .5, HX = .2, HY = .1, RP = (() => { const b = B(); face(b, NB, [[-.004, 0, 0], [.004, 0, 0], [.004, 1, 0], [-.004, 1, 0]], ROPE); return RD.mesh(fin(b), 'rope'); })();
  const HK = (() => { const b = B(); for (let k = 0; k < 16; k++) { const a0 = k / 16 * 6.2832, a1 = (k + 1) / 16 * 6.2832; face(b, NB, [[0, 0, 0], [.014 * Math.cos(a0), .014 * Math.sin(a0), 0], [.014 * Math.cos(a1), .014 * Math.sin(a1), 0], [.014 * Math.cos(a1), .014 * Math.sin(a1), 0]], BRASS); } return RD.mesh(fin(b), 'hook'); })();
  const spinXY = (x, y, a) => [Math.cos(a) * x - Math.sin(a) * y, Math.sin(a) * x + Math.cos(a) * y];

  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const STEP = .045, MX = D.box[0], MY = D.box[1], XW = .3, DWALL = .3, SECT = {};   // pas ; décalage max (toute la cible reste à l’écran, téléphone compris) ; largeur du plan de la porte ; recul du mur
  NR.forEach((n, i) => { SECT[n] = i; });
  /** Map 8 : position de la cible, repliée sur toutes les touches de la partie (étiquettes déjà partagées dans P), dans l’ordre du jeu. Chaque touche hors bull pousse d’un pas, à l’opposé de son secteur ; raté et bull ne bougent rien. Seule une nouvelle partie la recentre. */
  function dodge() {
    let x = 0, y = 0;
    for (let r = 0; r < NRD; r++) for (const p of P) {
      const e = p.rd[r]; if (!e) continue;
      for (const q of e.res) {
        const m = /^[SDT](\d+)$/.exec(q.label), k = m ? SECT[+m[1]] : undefined; if (k === undefined) continue;
        x = clamp(x - Math.sin(k * 18 * DEG) * STEP, -MX, MX); y = clamp(y - Math.cos(k * 18 * DEG) * STEP, -MY, MY);
      }
    }
    return [x, y, 0];
  }
  const mot = (t) => MAP === '8' ? dodge() : D.motion(MAP, t);
  let dsp = [0, 0], dspT = performance.now(), dspG = -1;
  /** Décalage affiché : la map 8 glisse vite vers la position voulue ; nouvelle partie ou reprise : elle y est d’emblée. */
  function shown(t) {
    if (MAP !== '8') { dspG = -1; return D.motion(MAP, t); }
    const g = dodge(), n = performance.now();
    if (dspG !== game) { dspG = game; dsp = [g[0], g[1]]; dspT = n; return [dsp[0], dsp[1], 0]; }
    const dt = clamp((n - dspT) / 1000, 0, .05), dx = g[0] - dsp[0], dy = g[1] - dsp[1], dd = Math.hypot(dx, dy), mv = Math.min(dd, .2 * dt);
    dspT = n; if (dd > 1e-9) { dsp[0] += dx / dd * mv; dsp[1] += dy / dd * mv; }
    return [dsp[0], dsp[1], 0];
  }
  const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const angOf = (d) => { const h = Math.hypot(d[0], d[2]); return [Math.atan2(-d[2], d[0]), Math.atan2(d[1], h)]; };
  function launch(u, w) {
    const dx = -u - P0[0], dz = ZB - P0[2], dh = Math.hypot(dx, dz), dy = YC + w - P0[1], a = G * dh * dh / (2 * V0 * V0);
    const T = (dh - Math.sqrt(Math.max(0, dh * dh - 4 * a * (a + dy)))) / (2 * a), th = Math.atan(T);
    return [dx / dh * Math.cos(th), Math.sin(th), dz / dh * Math.cos(th)];
  }
  /** Point atteint sur le plan z = Z par la visée (u, w) lancée à la vitesse v. */
  function hitAt(u, w, Z, v) {
    const d = launch(u, w), t = (Z - P0[2]) / (v * d[2]);
    return { u: -d[0] * v * t, w: P0[1] + d[1] * v * t - G * t * t / 2 - YC, t };
  }
  /** Map 10 : point atteint sur la face de la porte (u, w dans le plan de la face) par la visée (u, w) à la vitesse v lancée en t0. fix = true : porte figée à t0 ; nombre : porte figée à cet instant ; sinon elle tourne pendant le vol. */
  function doorHit(u, w, v, t0, fix) {
    const d = launch(u, w), f = fix === true ? D.swing(MAP, t0) : typeof fix === 'number' ? D.swing(MAP, fix) : null;
    let tau = (ZB - P0[2]) / (v * d[2]), th = f || 0;
    for (let k = 0; k < 8; k++) {
      th = f !== null ? f : D.swing(MAP, t0 + tau); const c = Math.cos(th), s = Math.sin(th);
      tau = ((ZB - P0[2]) * c - P0[0] * s) / (v * (d[2] * c + d[0] * s));
      if (f !== null) break;
    }
    const x = P0[0] + d[0] * v * tau, z = P0[2] + d[2] * v * tau;
    return { u: -x / Math.cos(th), w: P0[1] + d[1] * v * tau - G * tau * tau / 2 - YC, t: tau, th, x, z };
  }
  function score(u, w, ph = 0) {
    const r = Math.hypot(u, w) / BR;
    if (r > 1) return MISS;
    if (r <= .037) return { label: '50', pts: 50 };
    if (r <= .094) return { label: '25', pts: 25 };
    const n = NR[Math.floor(((((Math.atan2(u, w) - ph) / DEG + 9) % 360 + 360) % 360) / 18) % 20];
    if (r >= .953) return { label: 'D' + n, pts: 2 * n };
    if (r >= .582 && r <= .629) return { label: 'T' + n, pts: 3 * n };
    return { label: 'S' + n, pts: n };
  }

  let darts = [], res = [], st = 'aim', timer = 0, cur = 0, rnd = 0, rec = false, aiT = .9, P = [], modal = null, tt = 0, act = null, gs = null;
  const hH = () => stage.clientHeight || 1;
  const aimOf = (dx, dy) => { const h = hH(); return [clamp(dx / h * KU, -.6, .6), clamp((dy / h - L0) * KW, -.6, .6)]; };
  const canThrow = () => st === 'aim' && !modal && darts.length < 3 && !!players[cur] && !players[cur].ai && (!ON || (cur === me && mine !== tid()));
  const tid = () => `${game}.${rnd}.${cur}.${darts.length}`;
  const turnText = () => cur === me ? 'À ton tour' : `Au tour de ${players[cur].name}`;
  const upd = (u) => { try { return Promise.resolve(N.F.fb.updateRoom(N.gameIdOf(cfg.roomCode), u)).catch(() => { mine = ''; }); } catch (e) { mine = ''; } };
  const member = (i) => room && room.players && room.players[players[i].u];
  const auto = (i) => players[i].ai || (ON && i !== me && !(member(i) && N.isPresent(member(i))));

  function hud() {
    const pg = $('hProg'), pl = P[cur], rt = res.reduce((x, r) => x + r.pts, 0), sl = $('hSlots').children;
    $('hRnd').textContent = `${Math.min(rnd + 1, NRD)}/${NRD}`;
    for (let k = 0; k < 3; k++) { sl[k].textContent = res[k] ? res[k].pts : ''; sl[k].className = res[k] ? 'done' : k === res.length && st !== 'end' ? 'cur' : ''; }
    $('hRt').textContent = rt; $('hTot').textContent = pl.total;
    if (IA) $('hTot').previousElementSibling.textContent = cur === me ? 'Total' : players[cur].name; else $('hBest').textContent = Math.max(best, 0);
    if (pg.childElementCount !== NRD) pg.innerHTML = '<i></i>'.repeat(NRD);
    Array.prototype.forEach.call(pg.children, (e, k) => { e.className = st === 'end' || k < rnd ? 'done' : k === rnd ? 'cur' : ''; });
    board();
  }
  function board() {
    const el = $('board'); if (!IA) return;
    const hd = mk('div', 'hd'); hd.append(mk('i'), mk('span', '', 'Joueur'), mk('em', '', 'Fl.'), mk('b', '', 'Total'));
    el.replaceChildren(hd, ...players.map((p, k) => {
      const r = mk('div', st === 'end' ? 'dn' : k === cur ? 'on' : k < cur ? 'dn' : ''), i = mk('i');
      i.style.background = PC[k % 8]; r.append(i, mk('span', '', p.name), mk('em', '', k === cur && st !== 'end' ? darts.length + '/3' : k < cur || st === 'end' ? '3/3' : '–'), mk('b', '', P[k].total));
      return r;
    }));
  }
  function toast(t, ms = 1500) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), ms); }
  function openModal(id) { for (const m of document.querySelectorAll('.modal')) m.hidden = m.id !== id; modal = id; act = null; gs = null; }
  function closeModal() { for (const m of document.querySelectorAll('.modal')) m.hidden = true; modal = null; }
  const RUN = 'darts/run';
  const snap = () => JSON.stringify({ map: MAP, v: 1, ia: IA, n: players.length, rnd, cur, rec, P, res, darts: darts.filter((d) => d.res).map((d) => ({ p: d.s === 'stuck' ? d.p : [d.p[0], FY, d.p[2]], s: d.s === 'stuck' ? 'stuck' : 'rest', c: d.c, yaw: d.yaw, pitch: d.pitch, ph: d.ph || 0 })), g: game, k: seq, end: st === 'end' });
  const saveRun = () => {
    if (ON) { if (host) { seq++; upd({ st: snap(), state: st === 'end' ? 'ended' : 'playing' }); } return; }
    try { localStorage.setItem(RUN, snap()); } catch (e) { }
  };
  const clearRun = () => { if (ON) return; try { localStorage.removeItem(RUN); } catch (e) { } };
  const okQ = (q) => q && typeof q.label === 'string' && Number.isFinite(q.pts);
  function loadRun(src) {
    try {
      const r = JSON.parse(src || localStorage.getItem(RUN));
      if (!r || r.v !== 1 || r.ia !== IA || r.n !== players.length || !Number.isInteger(r.rnd) || r.rnd < 0 || r.rnd >= NRD || !Number.isInteger(r.cur) || r.cur < 0 || r.cur >= players.length) return false;
      if ((r.map || '1') !== MAP) return false;
      if (!Array.isArray(r.P) || r.P.length !== players.length || !Array.isArray(r.res) || r.res.length > 3 || !r.res.every(okQ) || !Array.isArray(r.darts) || r.darts.length !== r.res.length) return false;
      if (!r.P.every((p) => p && Number.isFinite(p.total) && Array.isArray(p.rd) && p.rd.length <= NRD && p.rd.every((x) => x && Number.isFinite(x.t) && Array.isArray(x.res) && x.res.every(okQ)))) return false;
      if (!r.darts.every((d) => d && Array.isArray(d.p) && d.p.length === 3 && d.p.every(Number.isFinite) && Number.isFinite(d.yaw) && Number.isFinite(d.pitch) && Number.isInteger(d.c))) return false;
      P = r.P; rnd = r.rnd; cur = r.cur; rec = r.rec === true; res = r.res;
      darts = r.darts.map((d, i) => ({ p: d.p, v: [0, 0, 0], s: d.s === 'stuck' ? 'stuck' : 'rest', c: d.c, res: res[i], yaw: d.yaw, pitch: d.pitch, ph: Number.isFinite(d.ph) ? d.ph : 0 }));
      st = res.length ? 'res' : 'aim'; timer = .5; aiT = .9; hud(); return true;
    } catch (e) { return false; }
  }
  function newRound() { darts = []; res = []; st = 'aim'; timer = 0; aiT = .9; hud(); saveRun(); }
  function apply(src) {
    const before = [game, rnd, cur].join(), n = res.length, fresh = !P.length, o = JSON.parse(src);
    game = o.g; seq = o.k; setMap(o.map || '1'); if (!loadRun(src)) return;
    const turned = fresh || before !== [game, rnd, cur].join();
    if (o.end) { commit(); st = 'end'; hud(); if (modal !== 'mRank') showRank(); return; }
    if (modal === 'mRank' || modal === 'mWait') closeModal();
    if (turned) toast(turnText(), 1300);
    else if (res.length > n) toast(`${cur === me ? '' : players[cur].name + ' · '}${res[res.length - 1].pts} · total ${P[cur].total}`, 1300);
  }
  function newGame() { game++; cur = 0; rnd = 0; rec = false; P = players.map(() => ({ rd: [], total: 0 })); newRound(); if (IA) toast(turnText(), 1300); }
  function restart() { if (!host) return; closeModal(); const id = pick || MAP; pick = null; setMap(D.open(id) ? id : '1'); if (ON) upd({ mapId: MAP }); else try { SS.map = MAP; sessionStorage.setItem('darts', JSON.stringify(SS)); } catch (e) { } newGame(); }

  function shoot(dx, dy, sn) {
    const a = aimOf(dx, dy), v = clamp(V0 + KV * (sn - SN0), 1.5, 14), t = now();
    if (!host) { mine = shotId = tid(); upd({ [`players/${N.F.uid}/act`]: { tid: mine, u: a[0], w: a[1], v, t } }); }
    fire(a[0], a[1], v, t);
  }
  function fire(u, w, v, t0 = now()) {
    const d = launch(u, w);
    darts.push({ t0, el: 0, p: P0.slice(), v: [d[0] * v, d[1] * v, d[2] * v], s: 'fly', c: darts.length, res: null, yaw: 0, pitch: 0 });
    st = 'fly'; hud();
    if (ON && host) upd({ shot: { id: `${game}.${rnd}.${cur}.${darts.length - 1}`, u, w, v, t: t0 } });
  }
  function contact(d, hx, hy, t) {
    if (MAP === '10') {   // la porte : plan incliné ; la fléchette plantée est gardée dans le repère de la face
      const dir = norm(d.v), a = angOf(dir), th = D.swing(MAP, t), c = Math.cos(th), s = Math.sin(th), u = -hx / c, w = hy - YC;
      d.res = score(u, w, 0); d.ph = 0;
      if (Math.hypot(u, w) <= BR) {
        const l = [c * dir[0] - s * dir[2], dir[1], c * dir[2] + s * dir[0]], f = angOf(l);
        d.s = 'stuck'; d.p = [-u + l[0] * .012, w + l[1] * .012, l[2] * .012]; d.yaw = f[0]; d.pitch = f[1];
      } else {
        d.yaw = a[0]; d.pitch = a[1]; d.s = 'drop'; d.zc = -Math.tan(th) * clamp(hx, -XW, XW); d.p = [hx, hy, ZB + d.zc - .003]; d.v = [d.v[0] * .15, d.v[1] * .2, -Math.abs(d.v[2]) * .12];
      }
      return;
    }
    const o = mot(t), ph = D.spin(MAP, t), u = -hx - o[0], w = hy - YC - o[1], dir = norm(d.v), a = angOf(dir);
    d.yaw = a[0]; d.pitch = a[1]; d.res = score(u, w, ph); d.ph = ph;
    if (Math.hypot(u, w) <= BR) {
      d.s = 'stuck'; let p = [hx + o[0] + dir[0] * .012, hy - o[1] + dir[1] * .012, ZB + dir[2] * .012];
      if (D.spins(MAP)) { const q = spinXY(p[0], p[1] - YC, -ph), e = spinXY(dir[0], dir[1], -ph), f = angOf([e[0], e[1], dir[2]]); p = [q[0], YC + q[1], p[2]]; d.yaw = f[0]; d.pitch = f[1]; }   // repère de la face : la fléchette tourne avec elle
      d.p = p;
    }
    else { d.s = 'drop'; d.zc = o[2]; d.p = [hx, hy, ZB + o[2] - .003]; d.v = [d.v[0] * .15, d.v[1] * .2, -Math.abs(d.v[2]) * .12]; }
  }
  /** Distance signée au plan de la cible (négatif : côté joueur). Map 10 : plan de la porte, incliné. */
  const gap = (x, z, T) => { if (MAP === '10') { const th = D.swing(MAP, T); return (z - ZB) * Math.cos(th) + clamp(x, -XW, XW) * Math.sin(th); } return z - ZB - D.motion(MAP, T)[2]; };
  function stepDart(d, dt) {
    if (d.s === 'stuck' || d.s === 'rest') return;
    const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n;
    for (let k = 0; k < n && d.s !== 'stuck' && d.s !== 'rest'; k++) {
      const p = d.p, v = d.v; v[1] -= G * h;
      const nx = p[0] + v[0] * h, ny = p[1] + v[1] * h, nz = p[2] + v[2] * h;
      if (d.s === 'fly') {
        const T = d.t0 + d.el, r0 = gap(p[0], p[2], T), r1 = gap(nx, nz, T + h);
        if (r1 >= 0) { const f = r0 < 0 ? r0 / (r0 - r1) : 0; contact(d, p[0] + (nx - p[0]) * f, p[1] + (ny - p[1]) * f, T + h * f); continue; }
        d.el += h;
        if (ny <= FY) { const a = angOf(norm(v)); d.yaw = a[0]; d.pitch = 0; d.p = [nx, FY, nz]; d.s = 'rest'; d.res = MISS; continue; }
      } else {
        if (ny <= FY) { p[1] = FY; d.s = 'rest'; continue; }
        d.pitch = Math.max(-1.3, d.pitch - 4 * h);
      }
      p[0] = nx; p[1] = ny; p[2] = d.s === 'fly' ? nz : Math.min(nz, ZB + (d.zc || 0) - .003);
    }
  }
  const cells = (p) => Array.from({ length: NRD }, (x, i) => { const r = p.rd[i], c = mk('div', 'rc'); c.append(mk('span', 'rl', r ? r.res.map((q) => q.pts).join(' · ') : '–'), mk('b', '', r ? r.t : 0)); return c; });
  function commit() { const r = D.save(MAP, P[me].total); rec = r.record; best = r.best; }
  function nextBtn(id) {
    const b = $(id), n = D.list()[+MAP]; b.hidden = !(host && n && n.coded && n.open); if (b.hidden) return;
    b.textContent = `Jouer ${n.name}`; b.onclick = () => { pick = n.id; restart(); };
  }
  function showEnd() {
    import('../../../js/utils/dailyChallenge.js').then((m) => m.checkDailyChallenge({ gameId: 'darts', wins: 1 })).catch(() => {});
    hud();
    $('eTot').textContent = `Total : ${P[0].total} pts`;
    $('eSub').replaceChildren(...cells(P[0]));
    $('eBest').textContent = (rec ? 'Nouveau record : ' : 'Record : ') + best + ' pts';
    nextBtn('bNext'); openModal('mEnd');
  }
  function endTurn() {
    if (cur < players.length - 1) { cur++; newRound(); toast(turnText(), 1300); }
    else if (rnd < NRD - 1) { rnd++; cur = 0; newRound(); if (IA) toast(turnText(), 1300); }
    else { st = 'end'; hud(); saveRun(); if (IA) showRank(); else showEnd(); }
  }
  function showRank() {
    const rows = P.map((p, k) => ({ k, p, name: players[k].name })).sort((a, b) => b.p.total - a.p.total || a.k - b.k);
    let rk = 0; rows.forEach((r, i) => { if (i === 0 || r.p.total !== rows[i - 1].p.total) rk = i + 1; r.rk = rk; });
    $('rMap').textContent = mapName();
    $('rList').replaceChildren(...rows.map((r) => {
      const el = mk('div', 'rp' + (r.k === me ? ' me' : '')), h = mk('div', 'rh'), nm = mk('div', 'nm'), row = mk('div', 'rr');
      nm.append(mk('span', 'nn', r.name)); if (r.k === me) nm.append(mk('span', 'tag', 'toi'));
      h.append(mk('span', 'rk r' + Math.min(r.rk, 4), r.rk), nm, mk('b', 'rt', r.p.total));
      row.append(...cells(r.p)); el.append(h, row);
      return el;
    }));
    const my = rows.find((r) => r.k === me), wn = rows.filter((r) => r.rk === 1), ri = (a, b) => { const d = mk('div', 'ri'); d.append(mk('small', '', a), mk('b', '', b)); return d; };
    $('rInfo').replaceChildren(ri('Ta place', `${my.rk}${my.rk === 1 ? 'er' : 'e'} sur ${players.length}${rows.some((o) => o !== my && o.rk === my.rk) ? ' ex æquo' : ''}`), ri(wn.length > 1 ? 'Ex æquo' : 'Vainqueur', `${wn.map((r) => r.name).join(' · ')}\n${wn[0].p.total} pts`));
    pick = D.open(MAP) ? MAP : '1';
    const maps = () => $('rankMaps').replaceChildren(...D.list().map((m) => {
      const b = mk('button', 'rmap-btn' + (!m.open ? ' lock' : m.id === pick ? ' on' : ''), m.name);
      b.append(mk('span', '', m.open ? '5 manches' : m.coded ? `🔒 ${m.need} pts` : 'Bientôt'));
      if (m.open) b.onclick = () => { pick = m.id; maps(); }; else b.disabled = true;
      return b;
    }));
    maps();
    $('rMapPick').hidden = !host;
    $('bRank').disabled = !host; $('bRank').textContent = host ? 'Rejouer' : 'En attente de l’hôte';
    nextBtn('bNext2'); openModal('mRank');
  }
  function update(dt) {
    if (ON && !host) {
      const d = darts[darts.length - 1];
      if (pend && !(st === 'fly' && d && !d.res)) { const p = pend; pend = null; apply(p); }
      if (st === 'res' && darts.length < 3 && (timer -= dt) <= 0) { st = 'aim'; hud(); }
      if (shot && P.length && st === 'aim' && shot.id === tid() && shotId !== shot.id) { shotId = shot.id; fire(+shot.u, +shot.w, +shot.v, +shot.t); }
    }
    if (!P.length) return;
    if (ON && cur === me && gs && (aimT += dt) > .1) { aimT = 0; const a = aimOf(gs.x - gs.x0, gs.y0 - gs.y); upd({ [`players/${N.F.uid}/aim`]: { tid: tid(), u: a[0], w: a[1] } }); }
    if (host && IA && st === 'aim') {
      if (auto(cur)) { aiT -= dt; if (aiT <= 0) { const t = M.ai.pick(cur - 1, BR, V0, MAP === '7'), t0 = now(); let u = t.u, w = t.w;
        let tc;
        if (MAP === '10') {   // elle vise la face de la porte, là où elle sera à l’arrivée
          for (let k = 0, T = .3; k < 8; k++) { const h = doorHit(u, w, V0, t0, t0 + T); u += Math.cos(h.th) * (t.u - h.u); w += t.w - h.w; T = doorHit(u, w, t.v, t0).t; }
          tc = t0 + doorHit(u, w, t.v, t0).t;
        } else {
          for (let k = 0, T = .3; k < 8; k++) {
            const o = mot(t0 + T), Z = ZB + o[2], h = hitAt(u, w, Z, V0);
            u += t.u + o[0] - h.u; w += t.w + o[1] - h.w; T = hitAt(u, w, Z, t.v).t;
          }
          tc = t0 + hitAt(u, w, ZB, t.v).t;
        }
        const m0 = D.motion(MAP, tc);
        if (MAP === '9' && [-.15, .15].some((k) => { const m = D.motion(MAP, tc + k); return m[0] !== m0[0] || m[1] !== m0[1]; })) aiT = .1;   // elle sauterait pendant le vol : on attend
        else fire(u, w, t.v, t0); } }
      else if (ON && cur !== me) { const q = member(cur), a = q && q.act; if (a && a.tid === tid()) fire(clamp(+a.u || 0, -.6, .6), clamp(+a.w || 0, -.6, .6), clamp(+a.v || 0, 1.5, 14), Math.abs(now() - a.t) < 3 ? +a.t : now()); }
    }
    for (const d of darts) stepDart(d, dt);
    if (!host) return;
    if (st === 'fly') {
      const d = darts[darts.length - 1];
      if (d && d.res) {
        const pl = P[cur]; res.push(d.res); pl.total += d.res.pts; pl.rd[rnd] = { res: res.slice(), t: res.reduce((x, r) => x + r.pts, 0) };
        if (darts.length >= 3 && rnd === NRD - 1 && cur === players.length - 1) commit();
        hud(); saveRun();
        toast(IA ? `${cur === me ? '' : players[cur].name + ' · '}${d.res.pts} · total ${pl.total}` : `${d.res.pts} · total ${pl.total}`, 1300);
        st = 'res'; timer = darts.length >= 3 ? 1.6 : 1;
      }
    } else if (st === 'res') {
      timer -= dt;
      if (timer <= 0) { if (darts.length >= 3) endTurn(); else { st = 'aim'; aiT = .9; hud(); } }
    }
  }
  const poseOf = (d) => {
    if (d.s === 'fly') { const a = angOf(norm(d.v)); return [a[0], a[1]]; }
    return [d.yaw, d.pitch];
  };
  function render() {
    const asp = cv.width / cv.height, dd = ZB - EYE[2], th = Math.max(TV, TH / asp), hv = 2 * th * dd, hf = ($('hud').offsetHeight || 0) / (cv.clientHeight || 1);
    const tn = now(), o0 = shown(tn), sp = D.spin(MAP, tn), turns = D.spins(MAP), swg = D.swings(MAP), sw = D.swing(MAP, tn), km = BMUL * .5 / (.5 + .62 * Math.max(0, -(.4 * Math.sin(sw) + .3 * Math.cos(sw)) / Math.hypot(.4, .8, .3))), items = [{ m: SCN[0] }, { m: SCN[2], off: [0, 0, o0[2] + (swg ? DWALL : 0)] }, turns || swg ? { m: boardLocal(), off: [0, YC, ZB], rotZ: sp, yaw: sw, mul: [km, km, km] } : { m: SCN[1], off: [-o0[0], o0[1], o0[2]] }];
    if (MAP === '6') {
      const L = D.arm, th = Math.asin(clamp(o0[0] / L, -1, 1)), z = ZB + .01;
      for (const s of [-1, 1]) items.push({ m: HK, off: [s * HX, YC + L + HY, z] }, { m: RP, off: [-o0[0] + s * HX, YC + o0[1] + HY, z], sc: [1, L, 1], rotZ: -th });
    }
    const add = (d, tint) => {
      let q = poseOf(d), roll = 0, at = d.s === 'stuck' ? [d.p[0] - o0[0], d.p[1] + o0[1], d.p[2] + o0[2]] : d.p;
      if (swg && d.s === 'stuck') { const c = Math.cos(sw), s = Math.sin(sw); at = [c * d.p[0] + s * d.p[2], YC + d.p[1], ZB + c * d.p[2] - s * d.p[0]]; q = [d.yaw + sw, d.pitch]; }
      else if (turns && d.s === 'stuck') {
        const c = spinXY(d.p[0], d.p[1] - YC, sp), k = Math.cos(d.pitch), e = spinXY(k * Math.cos(d.yaw), Math.sin(d.pitch), sp);
        at = [c[0], YC + c[1], d.p[2]]; q = angOf([e[0], e[1], -k * Math.sin(d.yaw)]); roll = (sp - (d.ph || 0)) * -k * Math.sin(d.yaw);
      }
      const o = { off: at, sc: [1.35, 1.35, 1.35], yaw: q[0], rotZ: q[1], roll };
      items.push(Object.assign({ m: DM.body }, o), Object.assign({ m: DM.flight, mul: tint }, o));
    };
    for (const d of darts) add(d, IA ? PT[cur % 8] : TINT[d.c % 3]);
    let far = null;
    if (ON && st === 'aim' && cur !== me && players[cur]) { const q = member(cur), x = q && q.aim; if (x && x.tid === tid()) far = [+x.u || 0, +x.w || 0]; }
    if (canThrow() || far) {
      const a = far || (gs ? aimOf(gs.x - gs.x0, gs.y0 - gs.y) : [0, 0]), dir = launch(a[0], a[1]), q = angOf(dir);
      add({ p: P0, s: 'ready', yaw: q[0], pitch: q[1], c: darts.length }, IA ? PT[cur % 8] : TINT[darts.length % 3]);
      if (gs || far) { if (swg) { const h = doorHit(a[0], a[1], V0, tn, true); items.push({ m: DM.ret, off: [h.x, YC + h.w, h.z - .0007], yaw: sw }); } else items.push({ m: DM.ret, off: ((h) => [-h.u, YC + h.w, ZB + o0[2] - .0007])(hitAt(a[0], a[1], ZB + o0[2], V0)) }); }
    }
    RD.scene({ eye: EYE, tg: [0, YC + hf * hv / 2, ZB], fov: 2 * Math.atan(th), sky: SKY, items, map: MAP });
  }
  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame); const dt = Math.max(0, Math.min(.05, (now - last) / 1000)); last = now;
    if (!modal) clk += dt;
    if ((ON || !modal) && !RD.lost) update(dt);
    render();
  }

  const RQ = matchMedia('(orientation: portrait) and (max-width: 700px) and (pointer: coarse)');
  const pos = (e) => RQ.matches ? [e.clientY, -e.clientX] : [e.clientX, e.clientY];
  function release(g) {
    const h = hH(), dx = g.x - g.x0, dy = g.y0 - g.y;
    if (Math.hypot(dx, dy) < MINP * h) return;
    const s = g.s, j = s.length - 1; if (j < 1) return; let i = j - 1; while (i > 0 && s[j][0] - s[i - 1][0] <= 100) i--;
    const dt = Math.max(8, s[j][0] - s[i][0]), sp = Math.hypot(s[j][1] - s[i][1], s[j][2] - s[i][2]) / dt * 1000 / h;
    shoot(dx, dy, sp);
  }
  cv.addEventListener('pointerdown', (e) => {
    if (act !== null || e.button > 0 || !canThrow()) return;
    act = e.pointerId; const q = pos(e); gs = { x0: q[0], y0: q[1], x: q[0], y: q[1], s: [[e.timeStamp, q[0], q[1]]] };
    try { cv.setPointerCapture(e.pointerId); } catch (x) { } e.preventDefault();
  });
  cv.addEventListener('pointermove', (e) => {
    if (e.pointerId !== act || !gs) return; const q = pos(e); gs.x = q[0]; gs.y = q[1]; gs.s.push([e.timeStamp, q[0], q[1]]); if (gs.s.length > 16) gs.s.shift();
  });
  const gend = (e) => {
    if (e.pointerId !== act || !gs) return; const g = gs; gs = null; act = null;
    if (e.type !== 'pointerup' || !canThrow()) return;
    const q = pos(e); g.x = q[0]; g.y = q[1]; if (e.timeStamp - g.s[g.s.length - 1][0] > 80) g.s.push([e.timeStamp, q[0], q[1]]); release(g);
  };
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(ev, gend);
  stage.addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key.toLowerCase() === 'escape') { if (modal === 'mPause' || modal === 'mRules') closeModal(); else if (!modal) openModal('mPause'); }
  });
  $('bPause').onclick = () => openModal('mPause'); $('bRules').onclick = () => openModal('mRules'); $('bRulesClose').onclick = closeModal; $('bResume').onclick = closeModal;
  $('bRestart').onclick = restart; $('bAgain').onclick = restart; $('bRank').onclick = restart; $('bMenu').onclick = $('bMenu2').onclick = $('bMenu4').onclick = () => { if (ON) return leave(); clearRun(); location.href = 'index.html'; };
  const updateVP = () => { document.documentElement.style.setProperty('--vh', window.innerHeight + 'px'); document.documentElement.style.setProperty('--vw', window.innerWidth + 'px'); };
  updateVP(); addEventListener('resize', updateVP); addEventListener('orientationchange', updateVP);
  if (window.ResizeObserver) new ResizeObserver(() => RD.resize()).observe(stage); addEventListener('resize', () => RD.resize());

  function bye(msg) {
    N.clearSavedRoom(); if (unsub) unsub(); unsub = null; clearInterval(hbT);
    $('wTitle').textContent = msg; $('wTxt').textContent = ''; openModal('mWait');
  }
  async function leave() {
    if (unsub) unsub(); unsub = null; clearInterval(hbT);
    if (N.F.uid) {
      try { await Promise.race([N.leaveRoom(cfg.roomCode, st !== 'end'), new Promise((r) => setTimeout(r, 2500))]); } catch (e) { }
      if (st === 'end') N.clearSavedRoom();
    }
    location.href = 'index.html';
  }
  function onRoom(d) {
    if (!d) return bye('La room a été fermée.');
    if (!d.players || !d.players[N.F.uid]) return bye('Tu as quitté la room.');
    room = d; shot = d.shot || null;
    if (!players.length) {
      const list = d.seats ? Object.values(d.seats) : []; if (!list.length) return;
      players.push(...list.map((x) => ({ u: x.u || '', name: String(x.n || 'Joueur'), ai: !x.u })));
      me = players.findIndex((x) => x.u === N.F.uid); if (me < 0) return bye('Tu n’es pas dans cette partie.');
      $('wTitle').textContent = 'En attente de l’hôte…';
    }
    if (d.players[N.F.uid].away && !back) { back = true; upd({ [`players/${N.F.uid}/away`]: false, [`players/${N.F.uid}/lastSeen`]: N.ts() }); }
    const o = d.st ? JSON.parse(d.st) : null;
    if (o && (!P.length || (!host && o.k > seen))) { seen = o.k; if (!P.length) { apply(d.st); shot = null; } else pend = d.st; }
    const ih = N.hostOf(d) === N.F.uid;
    if (ih !== host) {
      host = ih; $('bRestart').hidden = !host;
      if (host && P.length) {
        if (pend) { apply(pend); pend = null; }
        if (st === 'end') showRank(); else { darts.length = res.length; st = res.length ? 'res' : 'aim'; timer = 1; aiT = .9; }
      }
    }
    if (host && !P.length) { if (modal === 'mWait') closeModal(); setMap(D.open(d.mapId) ? d.mapId : '1'); newGame(); }
  }

  if (ON) {
    $('bRestart').hidden = true; $('wTitle').textContent = 'Connexion…'; openModal('mWait');
    N.initFb().then((ok) => {
      if (!ok) return bye('Connexion impossible.');
      unsub = N.watch(cfg.roomCode, onRoom); N.beat(cfg.roomCode); hbT = setInterval(() => N.beat(cfg.roomCode), N.HB);
    }).catch(() => bye('Connexion impossible.'));
    $('bMenu3').onclick = leave;
  } else if (!loadRun()) newGame();
  requestAnimationFrame(frame);
})();
