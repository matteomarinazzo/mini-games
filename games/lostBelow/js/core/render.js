import { GRID, D4, DIRS, DEFS, cell, conn, inb, isExit, revealable, movable } from './rules.js';

const css = (n, d) => (getComputedStyle(document.documentElement).getPropertyValue(n).trim() || d);
const rr = (c, x, y, w, h, r) => {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
};
const fr = (x, y, i) => { const v = Math.sin(x * 12.9898 + y * 78.233 + i * 37.719) * 43758.5453; return v - Math.floor(v); };

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d'), fog = document.createElement('canvas'), fc = fog.getContext('2d');
  let W = 0, H = 0, dpr = 1, ins = { t: 0, r: 0, b: 0, l: 0 };
  let s = null, me = null, focus = null, z = 0;
  let sc = 84, scT = 84, cx = 9.5, cy = 9.5, tx = 9.5, ty = 9.5, snap = true;
  let ox = 0, oy = 0, pulse = null, pal = {};

  const readPal = () => {
    pal = {
      soot: css('--soot', '#14110e'), void: css('--void', '#0b0907'), stone: css('--stone', '#2a2520'),
      stoneHi: css('--stone-hi', '#3a332c'), floor: css('--floor', '#4b4036'), floorHi: css('--floor-hi', '#5c4f42'),
      amber: css('--amber', '#d9822b'), amberHi: css('--amber-hi', '#f0b25e'), ember: css('--ember', '#c4524a'),
      ink: css('--ink', '#e6dccd')
    };
  };
  readPal();

  function resize(w, h, i) {
    W = w; H = h; ins = i; dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
    fog.width = canvas.width; fog.height = canvas.height;
    readPal();
  }
  function setState(state, meUid, focusUid, viewZ) {
    s = state; me = meUid; focus = focusUid;
    const p = s.ps[focus] || s.ps[me];
    z = typeof viewZ === 'number' ? viewZ : p ? p.z : 0;
    if (p) { tx = p.x + 0.5; ty = p.y + 0.5; }
  }
  function zoom(f) { scT = Math.max(40, Math.min(150, scT * f)); }
  function cellAt(px, py) {
    const x = Math.floor((px - ox) / sc), y = Math.floor((py - oy) / sc);
    return inb(x, y) ? { x, y } : null;
  }
  function flash(ev) { pulse = { x: ev.x, y: ev.y, z: ev.z, k: ev.k, t: performance.now() }; }

  function drawCell(c, x, y) {
    const px = x * sc, py = y * sc, def = DEFS[c.t];
    ctx.fillStyle = pal.stone; ctx.fillRect(px, py, sc, sc);
    ctx.fillStyle = pal.stoneHi;
    for (let i = 0; i < 5; i++) {
      const u = fr(x, y, i), v = fr(y, x, i + 9), q = sc * (0.03 + fr(x + i, y, 3) * 0.05);
      ctx.fillRect(px + u * (sc - q), py + v * (sc - q), q, q);
    }
    if (!def) return;
    const w = sc * 0.44, m = (sc - w) / 2, h = sc / 2;
    ctx.fillStyle = pal.floor;
    rr(ctx, px + m, py + m, w, w, sc * 0.06); ctx.fill();
    for (const d of D4) {
      if (!def.conn[d]) continue;
      const nx = x + DIRS[d].dx, ny = y + DIRS[d].dy, nb = inb(nx, ny) ? cell(s, nx, ny, z) : null;
      const blocked = !inb(nx, ny) || (nb && !conn(nb.t)[DIRS[d].opp]);
      const len = blocked ? h - sc * 0.08 : h + 0.6;
      ctx.fillStyle = pal.floor;
      if (d === 'n') ctx.fillRect(px + m, py + h - len, w, len);
      if (d === 's') ctx.fillRect(px + m, py + h, w, len);
      if (d === 'w') ctx.fillRect(px + h - len, py + m, len, w);
      if (d === 'e') ctx.fillRect(px + h, py + m, len, w);
      if (blocked) {
        ctx.fillStyle = pal.soot;
        const t = sc * 0.05;
        if (d === 'n') ctx.fillRect(px + m, py + sc * 0.08, w, t);
        if (d === 's') ctx.fillRect(px + m, py + sc - sc * 0.08 - t, w, t);
        if (d === 'w') ctx.fillRect(px + sc * 0.08, py + m, t, w);
        if (d === 'e') ctx.fillRect(px + sc - sc * 0.08 - t, py + m, t, w);
      }
    }
    ctx.fillStyle = pal.floorHi;
    ctx.fillRect(px + m + w * 0.18, py + m + w * 0.18, w * 0.64, w * 0.64);
    if (def.isLayer) {
      const vertical = c.t.endsWith('ns');
      ctx.fillStyle = pal.amber; ctx.globalAlpha = 0.5;
      for (let i = 0; i < 5; i++) {
        const o = m + w * (0.12 + i * 0.19);
        if (vertical) ctx.fillRect(px + m, py + o, w, w * 0.07);
        else ctx.fillRect(px + o, py + m, w * 0.07, w);
      }
      ctx.globalAlpha = 1;
    }
    if (c.t === 'start') {
      ctx.strokeStyle = pal.amber; ctx.globalAlpha = 0.6; ctx.lineWidth = Math.max(1.5, sc * 0.03);
      ctx.beginPath(); ctx.arc(px + h, py + h, sc * 0.13, 0, 7); ctx.stroke(); ctx.globalAlpha = 1;
    }
  }

  function tri(x, y, r, up) {
    ctx.beginPath();
    ctx.moveTo(x, y + (up ? -r : r)); ctx.lineTo(x - r, y + (up ? r * 0.7 : -r * 0.7)); ctx.lineTo(x + r, y + (up ? r * 0.7 : -r * 0.7));
    ctx.closePath(); ctx.fill();
  }

  function draw(now) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = pal.soot; ctx.fillRect(0, 0, W, H);
    if (!s) return;
    sc += (scT - sc) * 0.2;
    if (snap) { cx = tx; cy = ty; snap = false; } else { cx += (tx - cx) * 0.16; cy += (ty - cy) * 0.16; }
    let shx = 0, shy = 0;
    if (pulse && now - pulse.t > 2800) pulse = null;
    if (pulse && (pulse.k === 'seisme' || pulse.k === 'effondrement')) {
      const a = now - pulse.t;
      if (a < 600) { const f = 1 - a / 600; shx = Math.sin(a * 0.07) * 6 * f; shy = Math.cos(a * 0.09) * 4 * f; }
    }
    ox = ins.l + (W - ins.l - ins.r) / 2 - cx * sc + shx;
    oy = ins.t + (H - ins.t - ins.b) / 2 - cy * sc + shy;
    ctx.save(); ctx.translate(ox, oy);
    ctx.fillStyle = pal.void; ctx.fillRect(0, 0, GRID * sc, GRID * sc);
    const x0 = Math.max(0, Math.floor(-ox / sc) - 1), x1 = Math.min(GRID - 1, Math.ceil((W - ox) / sc));
    const y0 = Math.max(0, Math.floor(-oy / sc) - 1), y1 = Math.min(GRID - 1, Math.ceil((H - oy) / sc));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const c = cell(s, x, y, z); if (c) drawCell(c, x, y); }
    ctx.restore();

    const lights = s.order.filter(u => s.ps[u].a && s.ps[u].z === z).map(u => s.ps[u]);
    const rad = (s.dk > 0 ? 1.2 : 2.7) * sc;
    fc.setTransform(dpr, 0, 0, dpr, 0, 0);
    fc.globalCompositeOperation = 'source-over';
    fc.clearRect(0, 0, W, H);
    fc.fillStyle = 'rgba(6,5,4,0.78)'; fc.fillRect(0, 0, W, H);
    fc.globalCompositeOperation = 'destination-out';
    lights.forEach((p, i) => {
      const lx = ox + (p.x + 0.5) * sc, ly = oy + (p.y + 0.5) * sc, r = rad * (1 + 0.03 * Math.sin(now / 160 + i * 2));
      const g = fc.createRadialGradient(lx, ly, 0, lx, ly, r);
      g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.55, 'rgba(0,0,0,0.88)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      fc.fillStyle = g; fc.beginPath(); fc.arc(lx, ly, r, 0, 7); fc.fill();
    });
    ctx.drawImage(fog, 0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    lights.forEach((p, i) => {
      const lx = ox + (p.x + 0.5) * sc, ly = oy + (p.y + 0.5) * sc, r = rad * (1 + 0.03 * Math.sin(now / 160 + i * 2));
      const g = ctx.createRadialGradient(lx, ly, 0, lx, ly, r);
      g.addColorStop(0, 'rgba(217,130,43,0.16)'); g.addColorStop(1, 'rgba(217,130,43,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(lx, ly, r, 0, 7); ctx.fill();
    });
    ctx.globalCompositeOperation = 'source-over';

    ctx.save(); ctx.translate(ox, oy);
    const mine = s.ps[me], myTurn = !!mine && mine.a && !mine.e && !s.over && s.order[s.cur] === me && mine.ap > 0 && mine.z === z;
    const rv = myTurn ? revealable(s, me) : [], mv = myTurn ? movable(s, me) : [];
    const beat = 0.5 + 0.5 * Math.sin(now / 280);
    const fr2 = new Set();
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const c = cell(s, x, y, z);
      if (!c) continue;
      const co = conn(c.t);
      for (const d of D4) {
        if (!co[d]) continue;
        const nx = x + DIRS[d].dx, ny = y + DIRS[d].dy;
        if (!inb(nx, ny) || cell(s, nx, ny, z)) continue;
        const k = nx + '_' + ny;
        const px = x * sc, py = y * sc, h = sc / 2, q = sc * 0.09;
        ctx.fillStyle = pal.amberHi; ctx.globalAlpha = 0.85;
        const ex = px + h + DIRS[d].dx * h, ey = py + h + DIRS[d].dy * h;
        ctx.beginPath();
        if (d === 'n') { ctx.moveTo(ex, ey - q * 0.2); ctx.lineTo(ex - q, ey + q); ctx.lineTo(ex + q, ey + q); }
        if (d === 's') { ctx.moveTo(ex, ey + q * 0.2); ctx.lineTo(ex - q, ey - q); ctx.lineTo(ex + q, ey - q); }
        if (d === 'w') { ctx.moveTo(ex - q * 0.2, ey); ctx.lineTo(ex + q, ey - q); ctx.lineTo(ex + q, ey + q); }
        if (d === 'e') { ctx.moveTo(ex + q * 0.2, ey); ctx.lineTo(ex - q, ey - q); ctx.lineTo(ex - q, ey + q); }
        ctx.fill(); ctx.globalAlpha = 1;
        fr2.add(k);
      }
    }
    ctx.lineWidth = Math.max(1.5, sc * 0.025);
    fr2.forEach(k => {
      const [x, y] = k.split('_').map(Number), px = x * sc, py = y * sc, i = sc * 0.1;
      ctx.strokeStyle = pal.amber; ctx.globalAlpha = 0.4; ctx.setLineDash([sc * 0.08, sc * 0.07]);
      rr(ctx, px + i, py + i, sc - 2 * i, sc - 2 * i, sc * 0.08); ctx.stroke();
      ctx.setLineDash([]); ctx.globalAlpha = 1;
    });
    rv.forEach(e => {
      const px = e.x * sc, py = e.y * sc, i = sc * 0.1;
      ctx.fillStyle = pal.amber; ctx.globalAlpha = 0.14 + 0.14 * beat;
      rr(ctx, px + i, py + i, sc - 2 * i, sc - 2 * i, sc * 0.08); ctx.fill();
      ctx.globalAlpha = 1; ctx.strokeStyle = pal.amberHi; ctx.lineWidth = Math.max(2, sc * 0.035);
      rr(ctx, px + i, py + i, sc - 2 * i, sc - 2 * i, sc * 0.08); ctx.stroke();
      ctx.fillStyle = pal.amberHi; ctx.font = '700 ' + Math.round(sc * 0.34) + 'px Georgia, serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('?', px + sc / 2, py + sc / 2 + sc * 0.02);
    });
    mv.forEach(m => {
      const px = m.x * sc + sc / 2, py = m.y * sc + sc / 2;
      if (m.z === z) {
        ctx.strokeStyle = pal.amberHi; ctx.lineWidth = Math.max(2, sc * 0.04); ctx.globalAlpha = 0.55 + 0.4 * beat;
        ctx.beginPath(); ctx.arc(px, py, sc * 0.3, 0, 7); ctx.stroke(); ctx.globalAlpha = 1;
      } else {
        ctx.fillStyle = pal.stoneHi; ctx.strokeStyle = pal.amberHi; ctx.lineWidth = Math.max(2, sc * 0.03); ctx.setLineDash([sc * 0.07, sc * 0.06]);
        rr(ctx, m.x * sc + sc * 0.12, m.y * sc + sc * 0.12, sc * 0.76, sc * 0.76, sc * 0.08); ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = pal.amberHi; tri(px, py, sc * 0.16, m.z > z);
      }
    });
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const c = cell(s, x, y, z);
      if (!c) continue;
      const px = x * sc + sc / 2, py = y * sc + sc / 2;
      if (isExit(c.t)) {
        const g = ctx.createRadialGradient(px, py, 0, px, py, sc * 0.62);
        g.addColorStop(0, 'rgba(240,178,94,0.75)'); g.addColorStop(1, 'rgba(240,178,94,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, sc * 0.62, 0, 7); ctx.fill();
        const w = sc * 0.3, h = sc * 0.38;
        ctx.fillStyle = pal.amberHi;
        ctx.beginPath(); ctx.moveTo(px - w / 2, py + h / 2); ctx.lineTo(px - w / 2, py - h / 6); ctx.arc(px, py - h / 6, w / 2, Math.PI, 0); ctx.lineTo(px + w / 2, py + h / 2); ctx.closePath(); ctx.fill();
        ctx.fillStyle = pal.soot;
        ctx.beginPath(); ctx.moveTo(px - w / 4, py + h / 2); ctx.lineTo(px - w / 4, py - h / 8); ctx.arc(px, py - h / 8, w / 4, Math.PI, 0); ctx.lineTo(px + w / 4, py + h / 2); ctx.closePath(); ctx.fill();
        if (sc >= 50) {
          ctx.fillStyle = pal.ink; ctx.font = '700 ' + Math.round(sc * 0.13) + 'px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
          ctx.fillText('Sortie', px, py + sc * 0.42);
        }
      } else if (DEFS[c.t] && DEFS[c.t].isLayer) {
        ctx.fillStyle = pal.amberHi; ctx.globalAlpha = 0.95;
        tri(px, py, sc * 0.15, typeof c.l === 'number' && c.l > z);
        ctx.globalAlpha = 1;
      }
    }
    if (pulse && pulse.z === z) {
      const a = (now - pulse.t) / 2800, px = pulse.x * sc + sc / 2, py = pulse.y * sc + sc / 2;
      for (let i = 0; i < 2; i++) {
        const f = (a * 2 + i * 0.5) % 1;
        ctx.strokeStyle = pal.ember; ctx.globalAlpha = (1 - a) * (1 - f); ctx.lineWidth = Math.max(2, sc * 0.05);
        ctx.beginPath(); ctx.arc(px, py, sc * (0.25 + f * 0.75), 0, 7); ctx.stroke();
      }
      ctx.globalAlpha = (1 - a) * 0.25; ctx.fillStyle = pal.ember;
      ctx.fillRect(pulse.x * sc, pulse.y * sc, sc, sc); ctx.globalAlpha = 1;
    }
    const dark = s.dk > 0, lit = (x, y) => lights.some(l => Math.abs(l.x - x) <= 1 && Math.abs(l.y - y) <= 1);
    if (dark) {
      ctx.fillStyle = '#000';
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (!lit(x, y)) ctx.fillRect(x * sc - 0.5, y * sc - 0.5, sc + 1, sc + 1);
    }
    const groups = new Map();
    s.order.forEach(u => {
      const p = s.ps[u];
      if (p.z !== z || (dark && !p.a && !lit(p.x, p.y))) return;
      const k = p.x + '_' + p.y;
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(u);
    });
    groups.forEach(list => {
      const n = list.length;
      list.forEach((u, i) => {
        const p = s.ps[u], a = (Math.PI * 2 * i) / n - Math.PI / 2, o = n > 1 ? sc * 0.24 : 0;
        const px = p.x * sc + sc / 2 + Math.cos(a) * o, py = p.y * sc + sc / 2 + Math.sin(a) * o, r = Math.max(7, sc * (n > 1 ? 0.13 : 0.17));
        if (!p.a) {
          ctx.strokeStyle = p.c; ctx.globalAlpha = 0.55; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(px - r * 0.7, py - r * 0.7); ctx.lineTo(px + r * 0.7, py + r * 0.7); ctx.moveTo(px + r * 0.7, py - r * 0.7); ctx.lineTo(px - r * 0.7, py + r * 0.7); ctx.stroke();
          ctx.beginPath(); ctx.arc(px, py, r, 0, 7); ctx.stroke(); ctx.globalAlpha = 1;
          return;
        }
        ctx.fillStyle = pal.soot; ctx.beginPath(); ctx.arc(px, py, r + 2.5, 0, 7); ctx.fill();
        ctx.globalAlpha = p.e ? 0.85 : 1; ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(px, py, r, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
        if (u === me) { ctx.fillStyle = pal.soot; ctx.beginPath(); ctx.arc(px, py, r * 0.32, 0, 7); ctx.fill(); }
        if (!s.over && s.order[s.cur] === u) {
          ctx.strokeStyle = pal.amberHi; ctx.lineWidth = 2.5; ctx.globalAlpha = 0.6 + 0.4 * beat;
          ctx.beginPath(); ctx.arc(px, py, r + 5, 0, 7); ctx.stroke(); ctx.globalAlpha = 1;
        }
        if (p.k) {
          ctx.strokeStyle = pal.ink; ctx.lineWidth = 1.5; ctx.setLineDash([3, 3]);
          ctx.beginPath(); ctx.arc(px, py, r + 9, 0, 7); ctx.stroke(); ctx.setLineDash([]);
        }
      });
    });
    ctx.restore();
  }

  let raf = 0;
  const loop = t => { raf = requestAnimationFrame(loop); if (!document.hidden) draw(t); };
  const start = () => { if (!raf) raf = requestAnimationFrame(loop); };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };

  return { resize, setState, zoom, cellAt, flash, start, stop };
}
