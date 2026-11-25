// IA : essaie des lancers dans une copie du monde (même physique, mêmes boules posées), garde le meilleur, puis ajoute l’erreur de son profil.
// Chaque IA tire un profil en début de partie : précision (erreur d’angle et de force), finesse de recherche, hésitation entre les bons lancers. Un lancer qui pousse le cochonnet ou chasse une boule adverse est naturellement favorisé.
(function () {
  const M = window.Petanque = window.Petanque || {}, DEG = Math.PI / 180;
  const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / .5;   // ≈ N(0, 1)
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  /** Copie jetable d’un monde : mêmes objets (cochonnet d’abord), mêmes positions. */
  function clone(w) {
    const c = { map: w.map, jack: null, balls: [], objs: [], acc: 0, still: 0, t: 0, jackBack: false }, cp = (o) => Object.assign({}, o);
    if (w.jack) { c.jack = cp(w.jack); c.objs.push(c.jack); }
    for (const b of w.balls) { const q = cp(b); c.balls.push(q); c.objs.push(q); }
    return c;
  }
  M.ai = {
    /** Profil tiré au hasard : acc 0,75 (correct) → 0,98 (très précis). Aucune IA n’est mauvaise. */
    profile() {
      const acc = .75 + Math.random() * .23;
      return { acc, angle: (1 - acc) * .08, power: (1 - acc) * .2, topk: 1 + Math.round((1 - acc) * 3), rounds: 2 + Math.round(acc * 2), budget: 220 + acc * 260 };
    },
    /** world = monde de la manche, own[k] = siège de la boule k du monde, seat = siège qui joue, n = nombre de sièges, vmax = vitesse de lâcher maximale. → { yaw, pitch, power (8–100) } */
    plan(world, own, seat, n, pr, vmax) {
      const P = M.physics, map = world.map, cap = (v) => Math.min(v, map.d), t0 = performance.now(), hard = pr.budget * 1.6, all = [], j = world.jack;
      const base = Math.atan2(j.x - M.START[0], j.z - P.Z0);
      const dj = (o, w) => o.out ? Infinity : Math.max(0, Math.hypot(o.x - w.jack.x, o.z - w.jack.z) - P.RB - P.RJ);
      const ev = (yaw, pt, pw) => {
        pt = clamp(pt, 8 * DEG, 50 * DEG); pw = clamp(pw, 8, 100);
        const w = clone(world), b = P.addBall(w, 0, P.Z0, P.Y0, false), ow = own.concat(seat), best = new Array(n).fill(Infinity);
        P.hit(w, b, yaw, pt, vmax * Math.sqrt(pw / 100));
        for (let i = 0; i < 270 && !P.settled(w) && w.t < 8.5; i++) P.step(w, 1 / 30);
        w.balls.forEach((o, k) => { const d = dj(o, w); if (d < best[ow[k]]) best[ow[k]] = d; });
        let opp = Infinity; best.forEach((d, i) => { if (i !== seat && d < opp) opp = d; });
        const c = { yaw, pt, pw, d: dj(b, w), s: cap(best[seat]) - cap(opp) + .25 * cap(dj(b, w)) };   // être devant les autres, et poser la boule près du cochonnet
        all.push(c); return c;
      };
      let top = null;
      const sweep = (yaws, pds, pws, lim) => { for (const yw of yaws) for (const pd of pds) for (const pw of pws) { if (top && performance.now() - lim > hard) return; const c = ev(yw, pd * DEG, pw); if (!top || c.s < top.s) top = c; } };
      const pw1 = [], pw2 = []; for (let pw = 16; pw <= 100; pw += 7) pw1.push(pw); for (let pw = 22; pw <= 100; pw += 13) pw2.push(pw);
      sweep([base], [20, 28, 36, 44], pw1, t0);
      if (top.d > .5) {   // cochonnet derrière un mur ou un bloc : on balaie la direction (tirs en rebond)
        const ys = []; for (let k = -12; k <= 12; k++) if (k) ys.push(base + k * .07);
        sweep(ys, [24, 38], pw2, t0 + hard * .3);
      }
      const t1 = performance.now(); let dy = top.d > .5 ? .03 : .04, dp = 7, dt = 4 * DEG;
      for (let r = 0; r < pr.rounds && performance.now() - t1 < pr.budget; r++) {
        const c0 = top;
        for (let i = -1; i <= 1; i++) for (let k = -1; k <= 1; k++) for (let l = -1; l <= 1; l++) { if (!i && !k && !l) continue; const c = ev(c0.yaw + i * dy, c0.pt + l * dt, c0.pw + k * dp); if (c.s < top.s) top = c; }
        dy /= 2.2; dp /= 2.2; dt /= 2;
      }
      all.sort((a, b) => a.s - b.s);
      const pool = all.filter((c) => c.s <= all[0].s + .12).slice(0, pr.topk), pick = pool[Math.floor(Math.random() * pool.length)];
      return { yaw: pick.yaw + gauss() * pr.angle, pitch: pick.pt, power: clamp(pick.pw * (1 + gauss() * pr.power), 8, 100) };
    },
  };
})();
