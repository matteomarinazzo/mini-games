// Entrées : claviers partagés (8 jeux de touches configurables), manettes, zones tactiles. Une entrée = 5 bits (voir sim.js).
import { L_, R_, J_, A_, X_ } from './sim.js';
export class Input {
  constructor(keys, dev, touch) {
    this.keys = keys; this.dev = dev; this.down = new Set(); this.pad = {}; this.t = [0, 0]; this.onPause = null; this.ptr = new Map();
    const used = () => new Set(this.dev.flatMap((d) => (d[0] === 'k' ? this.keys[+d[1]] : [])));
    this.kd = (e) => { if (e.code === 'Escape' || e.code === 'KeyP') { if (!e.repeat && !used().has(e.code)) this.onPause?.(); return; } if (/INPUT|TEXTAREA/.test(e.target.tagName)) return; this.down.add(e.code); if (used().has(e.code) || e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault(); };
    this.ku = (e) => this.down.delete(e.code); this.bl = () => { this.down.clear(); this.t = [0, 0]; this.ptr.clear(); this.show(); };
    addEventListener('keydown', this.kd); addEventListener('keyup', this.ku); addEventListener('blur', this.bl);
    if (touch) this.touch(touch);
  }
  /** Boutons tactiles : data-p = manche (0 ou 1), data-b = bit. Le doigt peut glisser d'un bouton à l'autre. */
  touch(root) {
    this.root = root; const at = (e) => { const el = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('[data-b]'); return el && root.contains(el) ? el : null; };
    const upd = () => { this.t = [0, 0]; for (const el of this.ptr.values()) if (el) this.t[+el.dataset.p] |= +el.dataset.b; this.show(); };
    root.addEventListener('pointerdown', (e) => { e.preventDefault(); try { root.setPointerCapture(e.pointerId); } catch { /* pointeur déjà relâché */ } this.ptr.set(e.pointerId, at(e)); upd(); });
    root.addEventListener('pointermove', (e) => { if (!this.ptr.has(e.pointerId)) return; const a = at(e); if (a !== this.ptr.get(e.pointerId)) { this.ptr.set(e.pointerId, a); upd(); } });
    for (const n of ['pointerup', 'pointercancel']) root.addEventListener(n, (e) => { this.ptr.delete(e.pointerId); upd(); });
    root.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  show() { if (this.root) for (const b of this.root.querySelectorAll('[data-b]')) b.classList.toggle('on', !!(this.t[+b.dataset.p] & +b.dataset.b)); }
  poll() { const g = navigator.getGamepads ? navigator.getGamepads() : []; let i = 0; for (const p of g) if (p && p.connected) { const b = (k) => !!p.buttons[k]?.pressed, x = p.axes[0] || 0; let v = 0; if (x < -.35 || b(14)) v |= L_; if (x > .35 || b(15)) v |= R_; if (b(0) || b(3) || b(12)) v |= J_; if (b(1) || b(2) || b(5) || b(7)) v |= A_; if (b(8)) v |= X_; if (b(9)) { if (!this.st) this.onPause?.(); this.st = 1; } else if (i === 0) this.st = 0; this.pad[i++] = v; } for (; i < 8; i++) this.pad[i] = 0; }
  bits(i) {
    const d = this.dev[i] || 'k0', k = +d[1]; let v = 0;
    if (d[0] === 'k') { const m = this.keys[k]; v = (this.down.has(m[0]) ? L_ : 0) | (this.down.has(m[1]) ? R_ : 0) | (this.down.has(m[2]) ? J_ : 0) | (this.down.has(m[3]) ? A_ : 0); } else if (d[0] === 'g') v = this.pad[k] || 0; else v = this.t[k] || 0;
    return this.down.has('KeyR') && !this.isKey('KeyR') ? v | X_ : v;
  }
  isKey(c) { return this.dev.some((d) => d[0] === 'k' && this.keys[+d[1]].includes(c)); }
  /** En ligne : toutes les commandes de l'appareil pilotent le même personnage. */
  any() { let v = this.t[0] | this.t[1]; for (let i = 0; i < 2; i++) { const m = this.keys[i]; v |= (this.down.has(m[0]) ? L_ : 0) | (this.down.has(m[1]) ? R_ : 0) | (this.down.has(m[2]) ? J_ : 0) | (this.down.has(m[3]) ? A_ : 0); } if (this.down.has('Space')) v |= J_; if (this.down.has('KeyE') || this.down.has('ShiftLeft')) v |= A_; for (let i = 0; i < 8; i++) v |= this.pad[i] || 0; if (this.down.has('KeyR')) v |= X_; return v; }
}
