(function () {
  const B = window.Bowling = window.Bowling || {}, K = 'bowling';
  const D = () => ({ id: 'classic', unlocked: true, best: null, last: null, run: null, bests: {} });
  const rd = () => { try { const v = JSON.parse(localStorage.getItem(K)); return v && typeof v === 'object' ? Object.assign(D(), v) : D(); } catch (e) { return D(); } };
  const wr = (v) => { try { localStorage.setItem(K, JSON.stringify(v)); } catch (e) { return; } };
  const pins = (id) => id === 'cent' ? 100 : 10;
  const mk = (k, s, sp) => k === undefined ? '' : k === s ? (sp ? '/' : 'X') : k === 0 ? '-' : String(k);
  const bo = (d, id) => { const v = id === 'classic' ? d.best : d.bests && typeof d.bests === 'object' ? d.bests[id] : null; return Number.isFinite(v) && v >= 0 ? v : null; };
  const prog = () => {
    const d = rd(), m = {}; let t = 0;
    for (const e of B.mapList || []) { const need = e.need || 0, open = t >= need; m[e.id] = { open, miss: Math.max(0, need - t) }; if (open) t += bo(d, e.id) || 0; }
    return { m, t };
  };
  const C = B.career = {
    best(id) { return bo(rd(), id || 'classic'); },
    last() { const l = rd().last; return Number.isFinite(l) ? l : null; },
    total: () => prog().t,
    open(id) { const p = prog().m[id]; return !!p && p.open; },
    missing(id) { const p = prog().m[id]; return p ? p.miss : 0; },
    finish(score, id) {
      id = id || 'classic';
      const d = rd(), old = bo(d, id), rec = old === null || score > old;
      d.last = score;
      if (rec) { if (id === 'classic') d.best = score; else { if (!d.bests || typeof d.bests !== 'object') d.bests = {}; d.bests[id] = score; } }
      d.run = null; wr(d);
      return { best: rec ? score : old, record: rec };
    },
    state(r, id) {
      const n = pins(id);
      let i = 0;
      for (let f = 0; f < 9; f++) {
        if (i >= r.length) return { f, b: 0, fresh: true };
        if (r[i] === n) { i++; continue; }
        if (i + 1 >= r.length) return { f, b: 1, fresh: false };
        i += 2;
      }
      const a = r[i], b = r[i + 1], c = r[i + 2];
      if (a === undefined) return { f: 9, b: 0, fresh: true };
      if (b === undefined) return { f: 9, b: 1, fresh: a === n };
      if (c === undefined && (a === n || a + b === n)) return { f: 9, b: 2, fresh: a === n ? b === n : true };
      return { over: true, f: 9, b: 2, fresh: false };
    },
    frames(r, id) {
      const n = pins(id), out = []; let i = 0, t = 0, ok = true;
      for (let f = 0; f < 10; f++) {
        const a = r[i], b = r[i + 1], c = r[i + 2]; let m, v = null;
        if (a === undefined) { out.push({ m: f === 9 ? ['', '', ''] : ['', ''], t: null }); ok = false; continue; }
        if (f < 9) {
          if (a === n) { m = ['', 'X']; if (b !== undefined && c !== undefined) v = n + b + c; i += 1; }
          else { m = [mk(a, n, false), mk(b, n - a, true)]; if (b !== undefined) v = a + b === n ? (c === undefined ? null : n + c) : a + b; i += 2; }
        } else {
          const cSp = a === n && b !== n;
          m = [mk(a, n, false), mk(b, a === n ? n : n - a, a !== n), mk(c, cSp ? n - b : n, cSp)];
          if (c !== undefined || (b !== undefined && a !== n && a + b < n)) v = a + b + (c || 0);
        }
        if (v === null) ok = false;
        if (ok) t += v;
        out.push({ m, t: ok ? t : null });
      }
      return out;
    },
    score(r, id) { let s = 0; for (const q of C.frames(r, id)) if (q.t !== null) s = q.t; return s; },
    loadRun() {
      const r = rd().run;
      if (!r || !Array.isArray(r.r) || r.r.length > 21 || !r.r.every((v) => Number.isInteger(v) && v >= 0 && v <= pins(r.id)) || !Array.isArray(r.m) || r.m.length !== pins(r.id) || C.state(r.r, r.id).over) return null;
      return { r: r.r, m: r.m.map(Boolean), id: typeof r.id === 'string' && B.maps && B.maps[r.id] ? r.id : 'classic' };
    },
    saveRun(run) { const d = rd(); d.run = { r: run.r, m: run.m, id: run.id || 'classic' }; wr(d); },
    clearRun() { const d = rd(); d.run = null; wr(d); },
  };
})();
