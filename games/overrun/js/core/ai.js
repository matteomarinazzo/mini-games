const tt = D => Math.min(6.4, 4 * (.42 + .0105 * D));
const FOLLOW = .6, HALF = 2.5, cl = (v, a, b) => Math.max(a, Math.min(b, v));

// Profil d'une IA : force relative aux améliorations du joueur, intelligence liée au niveau de la carte.
export function mkProfile(rnd, up, dl) {
  const s = cl(dl / (dl + HALF) + (rnd() - .5) * .3, 0, .97), r = () => rnd() - .5;
  return {
    sk: s,
    d: Math.max(.25, 1.45 - 1.4 * s + r() * .3),
    b: cl(.15 + .9 * s + r() * .3, .05, 1.2),
    m: (s < .5 ? .8 + .7 * s : 1.05 + .3 * s) + r() * .2,
    g: Math.max(1, 6 - 4 * s + r() * 2),
    pr: .95 + FOLLOW * (up.rate - 1) + .35 * Math.max(0, s - .5) + r() * .3,
    gar: Math.max(10, Math.round(18 + FOLLOW * up.gar + 3 * Math.max(0, s - .5) + r() * 4)),
    cd: .6 + rnd()
  };
}

export function step(S, M, dt, send, rnd) {
  const R = S.regs, N = S.ai.length;
  const pr = o => o < 0 ? 0 : o ? S.ai[o - 1].pr || 1 : S.up.rate;
  S.ai.forEach((a, i) => {
    const o = i + 1;
    if ((a.cd -= dt) > 0) return;
    a.cd = a.d;
    const k = a.sk == null ? 1 : a.sk;
    if (rnd() < .5 * (1 - k) ** 3) return;
    act(S, M, a, o, send, rnd, pr, N);
    if (k > .75) act(S, M, a, o, send, rnd, pr, N);
  });
}

function act(S, M, a, o, send, rnd, pr, N) {
  const R = S.regs;
  {
    const mine = [], cnt = new Array(N + 1).fill(0);
    R.forEach((g, k) => { if (g.o >= 0) cnt[g.o]++; if (g.o === o) mine.push(k); });
    if (!mine.length) return;
    const sk = a.sk == null ? 1 : a.sk, maxAt = sk < .2 ? 1 : sk < .4 ? 2 : 99;
    const grace = S.t < (a.g == null ? 6 : a.g), mg = a.m || 1.1, ab = a.b == null ? .4 : a.b;
    const foe = k => { const h = R[k].o; return h >= 0 && h !== o && (h || !grace); };
    const tg = new Set();
    mine.forEach(k => M.regs[k].nb.forEach(j => { if (R[j].o < 0 || foe(j)) tg.add(j); }));
    let best = null, bs = 0;
    tg.forEach(t => {
      const cand = [], c2 = M.regs[t].c;
      M.regs[t].nb.forEach(k => {
        const g = R[k];
        if (g.o !== o || g.n < 2) return;
        if (sk >= .15 && M.regs[k].nb.some(e => e !== t && foe(e) && R[e].n > g.n)) return;
        cand.push(k);
      });
      if (!cand.length) return;
      cand.sort((x, y) => R[y].n - R[x].n);
      const at = cand.slice(0, maxAt);
      let tot = 0, T = 0;
      at.forEach(k => { const c = M.regs[k].c; tot += R[k].n - 1; T = Math.max(T, tt(Math.hypot(c[0] - c2[0], c[1] - c2[1]))); });
      const e = R[t], def = (e.n + pr(e.o) * T + 1) * mg;
      if (tot <= def) return;
      let b = e.o < 0 ? 1 : .55 + 1.6 * ab;
      if (e.o === 0) b += .35;
      if (e.o > 0 && cnt[e.o] <= 2) b += .4;
      const sc = b / (def + 4) * (.85 + .3 * rnd());
      if (sc > bs) { bs = sc; best = { t, at, def }; }
    });
    const used = new Set();
    if (best) {
      best.at.sort((x, y) => R[y].n - R[x].n);
      let sum = 0;
      for (const k of best.at) {
        if (sum > best.def) break;
        sum += R[k].n - 1; used.add(k); send(o, k, best.t);
      }
    }
    // renfort : les régions de l'arrière envoient vers le front
    if (sk < .25) return;
    const d = new Map(), q = [];
    mine.forEach(k => { if (M.regs[k].nb.some(j => R[j].o !== o)) { d.set(k, 0); q.push(k); } });
    for (let h = 0; h < q.length; h++) {
      const k = q[h];
      M.regs[k].nb.forEach(j => { if (R[j].o === o && !d.has(j)) { d.set(j, d.get(k) + 1); q.push(j); } });
    }
    let r = -1;
    mine.forEach(k => { if (!used.has(k) && d.get(k) > 0 && R[k].n >= 4 && (r < 0 || R[k].n > R[r].n)) r = k; });
    if (r >= 0) {
      const nx = M.regs[r].nb.filter(j => R[j].o === o && d.get(j) < d.get(r));
      if (nx.length) send(o, r, nx[rnd() * nx.length | 0]);
    }
  }
}
