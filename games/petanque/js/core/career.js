// Carrière : maps débloquées, records (meilleure moyenne + les trois distances de la série), partie en cours (tout l’état). localStorage, préfixe petanque/.
// Une map se débloque quand la moyenne des trois distances de la map précédente est ≤ son seuil.
(function () {
  const M = window.Petanque = window.Petanque || {}, X = 'petanque/';
  const rd = (k) => { try { const v = localStorage.getItem(X + k); return v ? JSON.parse(v) : null; } catch (e) { return null; } };
  const wr = (k, v) => { try { localStorage.setItem(X + k, JSON.stringify(v)); } catch (e) { /* stockage indisponible */ } };
  const num = (v) => typeof v === 'number' && Number.isFinite(v), pt = (p) => !!p && num(p.x) && num(p.z);
  const C = M.career = {
    round2: (v) => Math.round(v * 100) / 100,
    fmt: (v) => v < 1 ? Math.round(v * 100) + ' cm' : v.toFixed(2).replace('.', ',') + ' m',   // sous 1 m : en cm (plus lisible)
    avg: (d) => C.round2(d.reduce((a, b) => a + b, 0) / d.length),
    idx: (id) => M.mapList.findIndex((m) => m.id === id),
    unlocked() { const u = rd('unlocked2'), ok = Array.isArray(u) ? u.filter((id) => C.idx(id) >= 0) : []; if (!ok.includes(M.mapList[0].id)) ok.unshift(M.mapList[0].id); return ok; },
    isUnlocked: (id) => C.unlocked().includes(id),
    records() {
      const r = rd('records2') || {}, o = {};
      for (const m of M.mapList) { const e = r[m.id]; if (e && num(e.avg) && Array.isArray(e.d) && e.d.length === 3 && e.d.every(num)) o[m.id] = e; }
      return o;
    },
    best(id) { const e = C.records()[id]; return e ? e.avg : null; },
    bestD(id) { const e = C.records()[id]; return e ? e.d : null; },
    /** État d’une map : open, thr (son seuil), need (seuil à battre sur la map précédente), prev. */
    status(id) {
      const i = C.idx(id), m = M.mapList[i]; if (!m) return { open: false, thr: 0, need: 0, prev: null };
      const prev = i > 0 ? M.mapList[i - 1] : null;
      return { open: C.isUnlocked(id), thr: m.thr, need: prev ? prev.thr : 0, prev };
    },
    /** Enregistre une série finie (ds = 3 distances en m). Record, déblocage de la suivante : écrits tout de suite. */
    finish(id, ds) {
      const avg = C.avg(ds), m = M.mapList[C.idx(id)], nx = M.mapList[C.idx(id) + 1], b = C.best(id), beaten = avg <= m.thr + 1e-9, record = b === null || avg < b;
      if (record) { const r = rd('records2') || {}; r[id] = { avg, d: ds.slice() }; wr('records2', r); }
      let fresh = false;
      if (beaten && nx && !C.isUnlocked(nx.id)) { wr('unlocked2', C.unlocked().concat(nx.id)); fresh = true; }
      return { avg, beaten, record, best: record ? avg : b, next: nx ? nx.id : null, fresh };
    },
    loadRun() {
      const r = rd('run2');
      if (!r || C.idx(r.id) < 0 || !Number.isInteger(r.bi) || r.bi < 0 || r.bi > 3 || !Array.isArray(r.balls) || r.balls.length !== r.bi || !r.balls.every((b) => pt(b)) || !pt(r.jack) || !num(r.yaw) || !num(r.pitch)) return null;
      if (r.shot && !(num(r.shot.yaw) && num(r.shot.pitch) && num(r.shot.p) && r.shot.p > 0)) return null;
      if (r.d && !(Array.isArray(r.d) && r.d.length === 3 && r.d.every(num))) return null;
      r.shot = r.shot || null; r.d = r.d || null; r.res = r.res || null; r.power = num(r.power) ? r.power : 0; r.playing = r.playing !== false; r.done = r.done === true; return r;
    },
    saveRun(r) { wr('run2', r); },
    clearRun() { try { localStorage.removeItem(X + 'run2'); } catch (e) { /* stockage indisponible */ } },
  };
})();
