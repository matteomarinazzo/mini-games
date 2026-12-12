(function () {
  const M = window.Minigolf = window.Minigolf || {};
  const PR = [{ s: .04, v: .3 }, { s: .03, v: .22 }, { s: .022, v: .16 }];
  const g = () => { let a = 0; for (let i = 0; i < 6; i++) a += Math.random(); return (a - 3) / .7071; };
  M.ai = {
    pick(i, br, v0, mid) {
      const p = PR[Math.max(0, i) % PR.length];
      return { u: g() * p.s, w: (mid ? 0 : .6055 * br) + g() * p.s, v: v0 + g() * p.v };
    },
  };
})();
