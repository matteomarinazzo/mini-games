// Maps, carrière par map (clé « darts ») et mouvement de la cible, partagés par le menu et le jeu.
(function () {
  const M = window.Minigolf = window.Minigolf || {}, KEY = 'darts';
  const NAMES = { fr: ['Fixe', 'Glisse', 'Monte', 'Tourne', 'Recule', 'Pendule', 'Roue', 'Esquive', 'Trio', 'Porte'] };
  const NEED = { 2: 250, 3: 500, 4: 750, 5: 1000, 6: 1250, 7: 1500, 8: 1750, 9: 2000, 10: 2250 };   // somme des records des maps précédentes
  const obj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
  function read() {
    try { const raw = localStorage.getItem(KEY); if (raw === null) return { ok: true, d: null }; const d = JSON.parse(raw); return obj(d) ? { ok: true, d } : { ok: false }; } catch (e) { return { ok: false }; }
  }
  const rec = (d, id) => {
    const b = d && d.maps && d.maps[id] && d.maps[id].best;
    if (Number.isFinite(b) && b > 0) return b;
    return id === '1' && d && Number.isFinite(d.best) && d.best > 0 ? d.best : 0;   // ancien record
  };
  const sum = (d, id) => { let t = 0; for (let k = 1; k < +id; k++) t += rec(d, String(k)); return t; };
  const isOpen = (d, id) => id === '1' || (!!NEED[id] && (!!(d && d.maps && d.maps[id] && d.maps[id].open) || sum(d, id) >= NEED[id]));
  const entry = (d, id) => { if (!obj(d.maps)) d.maps = {}; if (!obj(d.maps[id])) d.maps[id] = { best: 0, played: 0 }; return d.maps[id]; };
  /** Reporte l’ancien record et les déblocages ; écrit seulement si quelque chose change (ou après une partie). */
  function save(id, total) {
    const s = read(); if (!s.ok || (!s.d && !id)) return { best: total || 0, record: false };
    const d = s.d || { v: 1, lang: 'fr', name: '', sound: true, ai: 1, maps: {} };
    let changed = false, record = false;
    const old = rec(d, '1'); if (old && entry(d, '1').best !== old) { entry(d, '1').best = old; changed = true; }
    if (id) {
      const m = entry(d, id); m.played = (+m.played || 0) + 1; changed = true;
      if (total > rec(d, id)) { m.best = total; record = true; }
    }
    for (const k in NEED) if (isOpen(d, k) && !entry(d, k).open) { entry(d, k).open = true; changed = true; }
    if (changed) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { } }
    return { best: id ? rec(d, id) : 0, record };
  }
  const tri = (t, a, v) => { const x = (t * v) % (4 * a); return x < 2 * a ? x - a : 3 * a - x; };
  const PA = .2, PM = Math.asin(.1 / PA), PW = 1.37, OM = .6, TW = 1.5, BX = .105, BY = .04, DA = Math.PI / 3, DP = 7, DK = .3;   // pendule : bras, angle max (écart .1 m), pulsation ; roue : rad/s, sens horaire
  M.darts = {
    save, arm: PA,
    best: (id) => rec(read().d, id),
    open: (id) => isOpen(read().d, id),
    list() {
      const d = read().d, names = NAMES[d && d.lang] || NAMES.fr;
      return names.map((name, i) => { const id = String(i + 1); return { id, name, icon: '🎯', info: '5 manches · 3 fléchettes', coded: true, need: NEED[id] || 0, open: isOpen(d, id) }; });
    },
    /** Décalage [horizontal, vertical, profondeur] de la cible à l’instant t (secondes), à vitesse constante. */
    motion(id, t) {
      if (id === '2') return [tri(t, .11, .09), 0, 0];
      if (id === '3') return [0, tri(t, .06, .055), 0];
      if (id === '4') { const r = .065, a = t * .09 / r; return [r * Math.cos(a), r * Math.sin(a), 0]; }
      if (id === '6') { const a = PM * Math.sin(t * PW); return [PA * Math.sin(a), PA * (1 - Math.cos(a)), 0]; }
      if (id === '9') return [[-BX, BY, 0], [BX, BY, 0], [0, -BY, 0]][Math.floor(t / TW) % 3];   // haut gauche, haut droite, bas au milieu, en boucle : elle saute
      return id === '5' ? [0, 0, tri(t, .4, .2)] : [0, 0, 0];   // la map 8 ne bouge pas avec le temps : l’esquive vient des touches
    },
    /** Angle de la face (rad, sens horaire vu du joueur) à l’instant t : seule la map 7 tourne. */
    spin: (id, t) => id === '7' ? t * OM : 0,
    spins: (id) => id === '7',
    /** Décalage maximal [horizontal, vertical] : toute la cible reste à l’écran (téléphone compris). */
    box: [BX, BY],
    /** Map 10 : angle de la porte (rad) autour de l’axe vertical, à l’instant t. Lente de face, plus vite dans le passage, jamais de profil. */
    swing(id, t) { if (id !== '10') return 0; const x = Math.sin(2 * Math.PI * t / DP); return DA * (DK * x + (1 - DK) * x * x * x); },
    swings: (id) => id === '10',
  };
  save();
})();
