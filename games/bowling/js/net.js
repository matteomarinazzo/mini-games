(function () {
  const B = window.Bowling = window.Bowling || {}, K = 'bowling/config', D = { mode: 'solo', mapId: 'classic', aiCount: 1, roomCode: '', maxPlayers: 8, fillWithAI: false, resume: false };
  const AL = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const code = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  const norm = (o) => Object.assign({}, o, {
    mode: o.mode === 'ia' || o.mode === 'multi' ? o.mode : 'solo', mapId: typeof o.mapId === 'string' ? o.mapId : D.mapId,
    aiCount: Math.max(1, Math.min(3, parseInt(o.aiCount, 10) || 1)), roomCode: code(o.roomCode),
    maxPlayers: Math.max(2, Math.min(8, parseInt(o.maxPlayers, 10) || 8)), fillWithAI: o.fillWithAI === true, resume: o.resume === true,
  });

  const PREFIX = 'bowling_', SAVED = 'bowling_room', NAME_KEY = 'mg_player_name', HB = 10000, OFF = 35000, DEAD = 5 * 60 * 1000, PUB_PATH = 'rooms/bowling_public';
  const F = { fb: null, cfg: null, net: null, uid: null, offset: 0 };
  const gameIdOf = (c) => PREFIX + c, serverNow = () => Date.now() + F.offset;
  const ts = () => { const f = F.cfg.getServerTimestamp(); return f ? f() : Date.now(); };
  const isOffline = (p) => !!p && typeof p.lastSeen === 'number' && serverNow() - p.lastSeen > OFF;
  const isPresent = (p) => !!p && !p.away && !isOffline(p);
  const isDead = (d) => { const ps = Object.values(d.players || {}); return !ps.length || ps.every((p) => typeof p.lastSeen === 'number' && serverNow() - p.lastSeen > DEAD); };
  /** Pseudo commun à tout le site (mg_player_name) ; l'ancien pseudo du jeu ne sert que de secours. */
  const cut = (v) => (typeof v === 'string' ? v.trim().slice(0, 15).trim() : '');
  const stored = (k) => { try { return cut(localStorage.getItem(k)); } catch (e) { return ''; } };
  const name = {
    get: () => { const n = stored(NAME_KEY); return n && n !== 'Joueur' ? n : stored('bowling_player_name') || n; },
    set: (v) => { v = cut(v); if (!v) return; try { localStorage.setItem('bowling_player_name', v); if (v !== stored(NAME_KEY)) localStorage.setItem(NAME_KEY, v); } catch (e) { /* stockage indisponible */ } },
  };
  const order = (d) => Object.entries(d.players || {}).sort((a, b) => (a[1].joined || 0) - (b[1].joined || 0));
  const hostOf = (d) => {
    const l = (d.players || {})[d.leaderId];
    if (l && (d.leaderId === F.uid || isPresent(l))) return d.leaderId;
    const f = order(d).find(([u, p]) => u === F.uid || isPresent(p));
    return f ? f[0] : null;
  };
  const readSavedRoom = () => { try { return localStorage.getItem(SAVED) || null; } catch (e) { return null; } };
  const saveRoom = (c) => { try { localStorage.setItem(SAVED, c); } catch (e) { return; } };
  const clearSavedRoom = () => { try { localStorage.removeItem(SAVED); } catch (e) { return; } };

  async function initFb() {
    if (F.uid) return true;
    try {
      F.net = F.net || await import('../../../js/network.js');
      if (!(await F.net.checkRealConnection())) return false;
      const [cfg, fb] = await Promise.all([import('../../../js/config/firebase-config.js'), import('../../../js/firebaseWrk.js')]);
      if (!(await cfg.firebaseReady) || !cfg.auth.currentUser) return false;
      F.cfg = cfg; F.fb = fb; F.uid = cfg.auth.currentUser.uid;
      await new Promise((resolve) => {
        const t = setTimeout(resolve, 2500);
        try { cfg.getOnValue()(cfg.getRef()(cfg.database, '.info/serverTimeOffset'), (s) => { F.offset = Number(s.val()) || 0; clearTimeout(t); resolve(); }); } catch (e) { resolve(); }
      });
      return true;
    } catch (e) { return false; }
  }
  const watch = (c, cb) => F.cfg.getOnValue()(F.cfg.getRef()(F.cfg.database, `rooms/${gameIdOf(c)}`), (s) => cb(s.val()), () => { });
  function beat(c) {
    if (!c || !F.uid) return;
    try { Promise.resolve(F.fb.updateRoom(gameIdOf(c), { [`players/${F.uid}/lastSeen`]: ts() })).catch(() => { }); } catch (e) { return; }
  }
  async function setPublic(c, info) {
    if (!c) return false;
    if (!F.uid && !(await initFb())) return false;
    if (!F.cfg || !F.cfg.getRef || !F.cfg.getUpdate || !F.cfg.database) return false;
    try {
      await F.cfg.getUpdate()(F.cfg.getRef()(F.cfg.database, PUB_PATH), { [c]: info ? Object.assign({}, info, { code: c, t: serverNow() }) : null });
      return true;
    } catch (e) { return false; }
  }
  function watchPublic(cb) {
    if (!F.cfg || !F.cfg.getOnValue || !F.cfg.getRef || !F.cfg.database) return () => { };
    try {
      return F.cfg.getOnValue()(F.cfg.getRef()(F.cfg.database, PUB_PATH), (s) => {
        const v = s.val() || {}, t = serverNow();
        cb(Object.values(v).filter((r) => r && r.code && t - (r.t || 0) < 90000).sort((a, b) => (b.t || 0) - (a.t || 0)));
      }, () => { cb([]); });
    } catch (e) { return () => { }; }
  }
  async function leaveRoom(c, inGame) {
    const id = gameIdOf(c), d = await F.fb.getRoom(id);
    if (!d) return;
    const others = Object.entries(d.players || {}).filter(([u, p]) => u !== F.uid && !p.away);
    if (!others.length) {
      await Promise.all([F.fb.deleteRoom(id), setPublic(c, null)]);
      return;
    }
    const u = {};
    if (inGame) u[`players/${F.uid}/away`] = true; else u[`players/${F.uid}`] = null;
    if (d.leaderId === F.uid) {
      u.leaderId = others[0][0];
      setPublic(c, null);
    }
    await F.fb.updateRoom(id, u);
  }

  B.net = {
    key: K, defaults: D, code, F, name, HB,
    read() { try { const v = JSON.parse(sessionStorage.getItem(K)); return v && typeof v === 'object' ? norm(Object.assign({}, D, v)) : null; } catch (e) { return null; } },
    write(p) { const c = norm(Object.assign({}, D, this.read(), p)); try { sessionStorage.setItem(K, JSON.stringify(c)); } catch (e) { return c; } return c; },
    clock() { return (F.uid ? serverNow() : Date.now()) / 1000; },
    genCode() { let s = ''; for (let i = 0; i < 6; i++) s += AL[Math.floor(Math.random() * AL.length)]; return s; },
    validCode: (s) => /^[A-Z0-9]{6}$/.test(s),
    gameIdOf, serverNow, ts, isPresent, isDead, order, hostOf, readSavedRoom, saveRoom, clearSavedRoom, initFb, watch, beat, leaveRoom, setPublic, watchPublic,
  };

  const RQ = matchMedia('(orientation: portrait) and (max-width: 700px) and (pointer: coarse)');
  let box = null, x = 0;
  addEventListener('touchstart', (e) => {
    box = e.touches.length === 1 && RQ.matches && getComputedStyle(document.body).transform !== 'none' ? e.target.closest('.card, .modal') : null;
    if (box) x = e.touches[0].clientX;
  }, { passive: true });
  addEventListener('touchmove', (e) => {
    if (!box) return;
    const nx = e.touches[0].clientX;
    box.scrollTop += nx - x; x = nx;
    if (e.cancelable) e.preventDefault();
  }, { passive: false });
  addEventListener('touchend', () => { box = null; }, { passive: true });
})();
