(function () {
  const B = window.Bowling = window.Bowling || {}, P = B.physics;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / .5, rnd = (a, b) => a + Math.random() * (b - a);
  const KINDS = [
    { k: 'poche', xs: .3, xt: .07, sp: .1, v: 7.4, dx: .012, dt: .016, dv: .2, ds: .012 },
    { k: 'centre', xs: 0, xt: 0, sp: 0, v: 7.6, dx: .03, dt: .04, dv: .35, ds: .012 },
    { k: 'large', xs: .38, xt: .13, sp: .2, v: 6.4, dx: .03, dt: .05, dv: .4, ds: .04 },
    { k: 'irregulier' },
  ];
  const bare = (lane) => Object.assign({}, lane, { obstacles: [] });
  function reach(lane, x, v, ang, spin) {
    const w = P.createWorld(lane), end = lane.length - .17;
    w.pins = []; P.addBall(w, x); P.throw(w, v, ang, spin);
    for (let i = 0; i < 900 && w.ball.d < end && !w.ball.rest; i++) P.step(w, 1 / 60);
    return w.ball.x;
  }
  function solve(lane, x, v, spin, xt) {
    let lo = -.045, hi = .045;
    if (reach(lane, x, v, lo, spin) >= xt) return lo;
    if (reach(lane, x, v, hi, spin) <= xt) return hi;
    for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (reach(lane, x, v, m, spin) < xt) lo = m; else hi = m; }
    return (lo + hi) / 2;
  }
  function make(lane, pr, f) {
    const k = pr.kind, h = pr.hand, s = pr.s, LW = lane.width / 2 - P.R;
    let xs, xt, sp, v;
    if (f) { xs = f.xs; xt = f.xt; sp = f.sp; v = f.v + gauss() * .3 * s; }
    else if (k.k === 'irregulier') { xs = rnd(-.38, .38); xt = rnd(-.32, .32); sp = rnd(-.25, .25); v = rnd(4.4, 8.8); }
    else { xs = h * k.xs + gauss() * k.dx * s; xt = h * k.xt + gauss() * k.dt * s; sp = -h * k.sp + gauss() * k.ds * s; v = k.v + gauss() * k.dv * s; }
    xs = clamp(xs, -LW, LW); v = clamp(v, 3, P.VMAX); sp = clamp(sp, -P.SMAX, P.SMAX);
    const ang = clamp(solve(bare(lane), xs, v, sp, xt) + gauss() * .0012 * s, -.045, .045);
    return { x: xs, ang, v, spin: sp };
  }
  function alt(lane, pr) {
    const LW = lane.width / 2 - P.R;
    return make(lane, pr, { xs: rnd(.22, LW), xt: rnd(-.4, .1), sp: rnd(-.2, .02), v: rnd(6.4, 7.6) });
  }
  function sim(lane, pl, t0) {
    const w = P.createWorld(lane, () => t0 + w.t), end = lane.length - .17;
    w.pins = []; P.addBall(w, pl.x); P.throw(w, pl.v, pl.ang, pl.spin);
    for (let i = 0; i < 900 && w.ball.d < end && !w.ball.rest && !w.ball.gut && !w.ball.wall; i++) P.step(w, 1 / 60);
    return w.ball.d >= end && !w.ball.wall && !w.ball.gut;
  }
  function slot(lane, pl, mob, fr) {
    if (!mob) return sim(lane, pl, 0) ? { n: 9, at: fr } : null;
    let n = 0, st = 0, best = null;
    for (let k = 0; k <= 57; k++) {
      if (sim(lane, pl, fr + k * .06)) {
        if (!n) st = k;
        n++;
        if (!best || n > best.n) best = { n, at: fr + (st + (n - 1) / 2) * .06 };
      } else n = 0;
    }
    return best;
  }
  B.ai = {
    profile() {
      const kind = KINDS[Math.floor(Math.random() * KINDS.length)];
      return { kind, hand: Math.random() < .5 ? -1 : 1, s: rnd(.85, 1.2) };
    },
    plan(lane, pr, now, bx) {
      if (lane.id === 'cent') { const v = 7.2; return { x: 0, ang: solve(bare(lane), 0, v, 0, 0), v, spin: 0, at: 0 }; }
      const b = make(lane, pr);
      if (!lane.obstacles || !lane.obstacles.length) return Object.assign(b, { at: 0 });
      const mob = lane.obstacles.some((o) => o.t === 'm'), safes = [{ x: -.4, ang: 0, v: 7, spin: 0 }, { x: .4, ang: 0, v: 7, spin: 0 }];
      const ready = (pl) => now + Math.max(.7, Math.abs(pl.x - bx) / .6 + .35) + .05;
      let best = null;
      for (let i = 0; i < 14 && !(best && best.n >= 5); i++) {
        const pl = i === 0 ? b : i > 11 ? safes[i - 12] : alt(lane, pr), r = slot(lane, pl, mob, ready(pl));
        if (r && (!best || r.n > best.n)) best = Object.assign(r, { pl });
      }
      return best ? Object.assign({}, best.pl, { at: best.at }) : Object.assign(b, { at: ready(b) });
    },
  };
})();
