(function () {
  const B = window.Bowling = window.Bowling || {};
  const R = .109, PR = .058, PL = .09, BM = 7, PM = 1.6, H = 1 / 240, DEC = .5, PDEC = 2, FALL = 1, DECK = .86, SP = .3048, RW = SP * Math.cos(Math.PI / 6), HALF = Math.PI / 2;
  const ROWS = [[0], [-.5, .5], [-1, 0, 1], [-1.5, -.5, .5, 1.5]];
  const rad = (o) => o.r || (o.down ? PL : PR), live = (p) => !p.out && !p.gone;
  const pin = (i, x, d) => ({ i, x, d, vx: 0, vd: 0, down: false, gone: false, out: false, th: 0, wb: 0, wp: 0, fx: 0, fd: 1, gt: 0 });

  function shove(p, h) {
    if (h.rv > FALL) {
      if (p.down) return;
      const s = Math.hypot(p.vx, p.vd), ux = s > .1 ? p.vx : h.nx, ud = s > .1 ? p.vd : h.nd, l = Math.hypot(ux, ud) || 1;
      p.down = true; p.fx = ux / l; p.fd = ud / l;
    } else if (!p.down) { p.wb = Math.min(.3, .12 * h.rv); p.fx = h.nx; p.fd = h.nd; p.wp = 0; }
  }
  function hit(a, b, ma, mb, e) {
    let nx = b.x - a.x, nd = b.d - a.d;
    const dist = Math.hypot(nx, nd) || 1e-6, ov = rad(a) + rad(b) - dist;
    if (ov <= 0) return null;
    nx /= dist; nd /= dist;
    const k = ma / (ma + mb);
    a.x -= nx * ov * (1 - k); a.d -= nd * ov * (1 - k); b.x += nx * ov * k; b.d += nd * ov * k;
    const rv = (a.vx - b.vx) * nx + (a.vd - b.vd) * nd;
    if (rv <= 0) return null;
    const j = (1 + e) * rv / (1 / ma + 1 / mb);
    a.vx -= j * nx / ma; a.vd -= j * nd / ma; b.vx += j * nx / mb; b.vd += j * nd / mb;
    return { rv, nx, nd };
  }
  function walls(l, t) {
    const out = [];
    for (const q of l.obstacles || []) {
      let x0 = q.x0, x1 = q.x1, vx = 0;
      if (q.t === 'm') {
        const f = ((t / q.T + q.ph) % 1 + 1) % 1, c = q.c0 + (q.c1 - q.c0) * (f < .5 ? f * 2 : 2 - f * 2);
        x0 = c - q.w / 2; x1 = c + q.w / 2; vx = (q.c1 - q.c0) * 2 / q.T * (f < .5 ? 1 : -1);
      }
      out.push({ k: q.t, x0, x1, d0: q.d - q.h, d1: q.d + q.h, vx });
    }
    return out;
  }
  function bump(b, o) {
    const cx = Math.max(o.x0, Math.min(o.x1, b.x)), cd = Math.max(o.d0, Math.min(o.d1, b.d));
    let nx = b.x - cx, nd = b.d - cd, pen;
    const dist = Math.hypot(nx, nd);
    if (dist >= R) return;
    if (dist > 1e-6) { nx /= dist; nd /= dist; pen = R - dist; }
    else {
      const e = [[b.x - o.x0 + R, -1, 0], [o.x1 - b.x + R, 1, 0], [b.d - o.d0 + R, 0, -1], [o.d1 - b.d + R, 0, 1]].sort((p, q) => p[0] - q[0])[0];
      pen = e[0]; nx = e[1]; nd = e[2];
    }
    b.x += nx * pen; b.d += nd * pen; b.wall = true;
    const vn = (b.vx - o.vx) * nx + b.vd * nd;
    if (vn < 0) { b.vx -= 1.4 * vn * nx; b.vd -= 1.4 * vn * nd; b.rest = false; }
  }
  function sub(w) {
    const b = w.ball, l = w.lane, E = l.length + DECK + (l.id === 'cent' ? 13 * RW : 0), ps = w.pins;
    if (b.secret && !b.secretHit && (b.gut || b.hit || Math.abs(b.x) < 2.06)) b.secret = false;
    if (b.secret && !b.secretHit && b.d >= E) {
      if (!b.gut && !b.hit && Math.abs(b.x) >= 2.06) {
        b.secretHit = true; b.secretT = 0; b.hit = true; w.shake = .45;
      } else b.secret = false;
    }
    if (b.secretHit && !b.secretDone) {
      b.secretT += H;
      w.shake = Math.max(0, .45 - b.secretT);
      for (const p of ps) if (!p.out && !p.gone && !p.down) p.wb = .18;
      if (b.secretT >= .38) {
        b.secretDone = true; w.shake = 0;
        const sx = Math.sign(b.x) || 1;
        for (const p of ps) if (!p.out && !p.gone && !p.down) { p.down = true; p.fx = sx * .85 + Math.sin(p.i * 1.7) * .3; p.fd = .35 + Math.cos(p.i * 2.3) * .25; p.vx = -sx * (.3 + (p.i % 5) * .08); p.vd = .35 + (p.i % 4) * .1; }
      }
    }
    if (b.go && !b.rest) {
      const s = Math.hypot(b.vx, b.vd);
      if (s <= .03) { b.vx = b.vd = 0; b.rest = true; }
      else {
        const k = (s - DEC * H) / s;
        b.vx *= k; b.vd *= k;
        if (!b.gut) b.vx += b.spin * (.3 + .7 * Math.max(0, Math.min(1, (b.d - 4) / 10))) * Math.min(1, s / 2) * H;
        b.x += b.vx * H; b.d += b.vd * H;
        if (!b.gut && Math.abs(b.x) > l.width / 2) { b.gut = true; b.spin = 0; }
        if (b.gut) { b.vx = 0; b.x += (Math.sign(b.x) * (l.width + l.gutter) / 2 - b.x) * Math.min(1, 10 * H); }
        if (b.d > E) b.off = true;
        if (b.d > E + .6) { b.vx = b.vd = 0; b.rest = true; }
      }
    }
    if (w.walled && b.go && !b.gut && !b.off) {
      for (const o of walls(l, w.cw)) bump(b, o);
      if (b.d < 0) { b.d = 0; if (b.vd < 0) b.vd *= -.4; }
    }
    b.y += (R - (b.gut ? .05 : 0) - (b.off ? Math.min(.3, (b.d - E) * .6) : 0) - b.y) * Math.min(1, 12 * H);
    for (const p of ps) {
      if (p.out) continue;
      p.x += p.vx * H; p.d += p.vd * H;
      if (p.gone) { p.gt += H; continue; }
      if (p.down) {
        const s = Math.hypot(p.vx, p.vd);
        if (s > 0) { const k = Math.max(0, s - PDEC * H) / s; p.vx *= k; p.vd *= k; }
        p.th = Math.min(HALF, p.th + 7 * H);
      } else { const k = Math.exp(-12 * H); p.vx *= k; p.vd *= k; p.wb *= Math.exp(-2.5 * H); p.wp += 18 * H; }
      if (p.d > E || p.d < 0 || Math.abs(p.x) > l.width / 2) { p.gone = true; p.gt = 0; }
    }
    const ballMass = w.lane.id === 'cent' ? BM * 5 : BM;
    if (b.go && !b.rest && !b.gut) for (const p of ps) if (live(p)) { const h = hit(b, p, ballMass, PM, .6); if (h) { b.hit = true; shove(p, h); } }
    const pinE = w.lane.id === 'cent' ? .75 : .65;
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i];
      if (!live(p)) continue;
      for (let j = i + 1; j < ps.length; j++) {
        const q = ps[j];
        if (w.lane.id === 'cent' && (Math.abs(p.x - q.x) > .22 || Math.abs(p.d - q.d) > .22)) continue;
        if (!live(q) || Math.abs(p.vx) + Math.abs(p.vd) + Math.abs(q.vx) + Math.abs(q.vd) < .05) continue;
        const h = hit(p, q, PM, PM, pinE);
        if (h) { shove(q, h); shove(p, { rv: h.rv, nx: -h.nx, nd: -h.nd }); }
      }
    }
  }
  B.physics = {
    R, DECK, VMAX: 9, SMAX: .42,
    walls,
    createWorld: (lane, clock) => ({ lane, pins: [], ball: null, t: 0, acc: 0, cw: 0, shake: 0, obstacles: lane.obstacles, walled: !!(lane.obstacles && lane.obstacles.length), clock: clock || (() => Date.now() / 1000) }),
    rack(w, mask) {
      let i = 0; w.pins = [];
      if (w.lane.id === 'cent') {
        for (let row = 0; row < 13; row++) for (let col = 0; col <= row; col++) { const x = (col - row / 2) * SP, p = pin(i, x, w.lane.length + row * RW); p.out = mask ? !mask[i] : false; w.pins.push(p); i++; }
        for (let col = 0; col < 9; col++) { const p = pin(i, (col - 4) * SP, w.lane.length + 13 * RW); p.out = mask ? !mask[i] : false; w.pins.push(p); i++; }
      } else ROWS.forEach((r, k) => r.forEach((c) => { const p = pin(i, c * SP, w.lane.length + k * RW); p.out = mask ? !mask[i] : false; w.pins.push(p); i++; }));
    },
    addBall(w, x) { w.shake = 0; w.ball = { x, d: 0, y: R, r: R, vx: 0, vd: 0, spin: 0, gut: false, off: false, rest: false, go: false, hit: false, wall: false, secret: false, secretHit: false, secretDone: false, secretT: 0 }; },
    throw(w, v, ang, spin) { const b = w.ball; w.shake = 0; b.secret = w.lane.id === 'cent' && Math.abs(b.x) >= 2.06; b.secretHit = false; b.secretDone = false; b.secretT = 0; b.go = true; b.vx = v * Math.sin(ang); b.vd = v * Math.cos(ang); b.spin = spin; w.t = 0; },
    step(w, dt) {
      w.t += dt; w.acc += dt;
      let c = w.walled ? w.clock() - w.acc : 0;
      while (w.acc >= H) { c += H; w.cw = c; sub(w); w.acc -= H; }
    },
    settled(w) {
      if (w.ball.secretHit && !w.ball.secretDone) return false;
      return w.t > 14 || (w.lane.id === 'cent' && w.ball.gut) || ((w.ball.rest || (w.walled && w.ball.gut)) && w.pins.every((p) => !live(p) || (Math.abs(p.vx) + Math.abs(p.vd) < .04 && (p.down ? p.th >= HALF : p.wb < .02))));
    },
    knocked: (w) => w.pins.filter((p) => !p.out && (p.down || p.gone)).length,
    sweep(w) { for (const p of w.pins) { if (p.down || p.gone) p.out = true; else { p.vx = p.vd = 0; p.wb = 0; } } },
  };
})();
