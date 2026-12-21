// DOM helpers, SVG icons, role illustrations, modals and toasts.
import { CIV, MW, ROLE_NAME } from './engine.js';
export const $ = id => document.getElementById(id);
export function el(t, c, x) {
  const e = document.createElement(t);
  if (c) e.className = c;
  if (x !== undefined && x !== null) e.textContent = x;
  return e;
}
export function btn(label, fn, c = 'uc-btn') {
  const b = el('button', c);
  b.type = 'button';
  if (typeof label === 'string') b.textContent = label; else b.append(...[].concat(label));
  if (fn) b.onclick = fn;
  return b;
}
export function svg(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstChild;
}

const P = {
  back: '<polyline points="15 18 9 12 15 6"/>',
  book: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
  pause: '<rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>',
  play: '<polygon points="7 4 20 12 7 20 7 4"/>',
  phone: '<rect x="6" y="2" width="12" height="20" rx="3"/><line x1="11" y1="18" x2="13" y2="18"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"/>',
  layers: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
  lock: '<rect x="4" y="11" width="16" height="11" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  video: '<rect x="2" y="5" width="20" height="14" rx="3"/><polygon points="10 9 15.5 12 10 15" fill="currentColor"/>',
  check: '<polyline points="20 6 9 17 4 12"/>',
  x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
  plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
  minus: '<line x1="5" y1="12" x2="19" y2="12"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6M9 6V4h6v2"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
  crown: '<path d="M2 18h20l-2-11-5 5-3-7-3 7-5-5z"/>',
  eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff: '<path d="M17.9 17.9A10 10 0 0 1 12 20c-7 0-11-8-11-8a18 18 0 0 1 5.1-5.9M9.9 4.2A9 9 0 0 1 12 4c7 0 11 8 11 8a18 18 0 0 1-2.2 3.2"/><line x1="1" y1="1" x2="23" y2="23"/>',
  clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  vote: '<path d="M9 12l2 2 4-4"/><path d="M5 7h14l2 6v7H3v-7z"/><path d="M3 13h18"/>',
  users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
  mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v5"/>',
  chat: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  refresh: '<polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.5 9a9 9 0 0 1 14.9-3.4L23 10M1 14l4.6 4.4A9 9 0 0 0 20.5 15"/>',
  shuffle: '<polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/><line x1="4" y1="4" x2="9" y2="9"/>',
  arrow: '<line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>',
  trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
  chart: '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>',
  search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.6" y2="16.6"/>',
  door: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
  wifi: '<path d="M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M2 9a15 15 0 0 1 20 0"/><line x1="12" y1="20" x2="12" y2="20"/>',
  mask: '<path d="M2 8c3-1 6-1 10 1 4-2 7-2 10-1 0 5-2 9-5 9-2 0-3-2-5-2s-3 2-5 2c-3 0-5-4-5-9z"/><circle cx="7.5" cy="11" r="1.6"/><circle cx="16.5" cy="11" r="1.6"/>',
};
export const icon = (n, s = 20) => svg(`<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ''}</svg>`);
export const withIcon = (n, label) => [icon(n, 18), el('span', '', label)];

// Role illustrations (silhouette + attribute), drawn at runtime.
const BODY = g => `<path d="M22 112c0-24 17-40 38-40s38 16 38 40z" fill="url(#${g})"/><circle cx="60" cy="48" r="22" fill="url(#${g})"/>`;
const ART = {
  civil: `<circle cx="88" cy="86" r="15" fill="#0f2b2a" stroke="#5eead4" stroke-width="3"/><path d="M81 86l5 5 9-10" fill="none" stroke="#5eead4" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>`,
  undercover: `<ellipse cx="60" cy="31" rx="34" ry="6" fill="#2a0f17"/><path d="M40 31c1-12 5-19 20-19s19 7 20 19z" fill="#2a0f17"/><rect x="40" y="24" width="40" height="5" fill="#ff5d73"/><rect x="42" y="44" width="15" height="9" rx="4" fill="#12060a"/><rect x="63" y="44" width="15" height="9" rx="4" fill="#12060a"/><line x1="57" y1="47" x2="63" y2="47" stroke="#12060a" stroke-width="2.5"/>`,
  mrwhite: `<text x="60" y="58" text-anchor="middle" font-family="Poppins,system-ui,sans-serif" font-weight="800" font-size="30" fill="#6d6688">?</text>`,
  agent: `<path d="M40 46c6-4 14-4 20 0 6-4 14-4 20 0-1 6-5 9-10 9-4 0-6-3-10-3s-6 3-10 3c-5 0-9-3-10-9z" fill="#1b1030"/>`,
};
const GRAD = { civil: ['#5eead4', '#1f8f85'], undercover: ['#ff8a9b', '#c2304a'], mrwhite: ['#ffffff', '#cfcae6'], agent: ['#b69cff', '#6d28d9'] };
let artN = 0;
export function roleArt(role, s = 120) {
  const k = GRAD[role] ? role : 'agent', [a, b] = GRAD[k], g = 'ucg' + (++artN);
  return svg(`<svg class="role-art" width="${s}" height="${s}" viewBox="0 0 120 120" aria-hidden="true"><defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>${BODY(g)}${ART[k]}</svg>`);
}

/* ---------- Modals ---------- */
let stack = [];
/** opts: { title, body (Node|Node[]), actions: [{ label, fn, kind, keep }], wide, closable } -> close() */
export function modal(o) {
  const ov = el('div', 'uc-modal-ov'), box = el('div', 'uc-modal' + (o.wide ? ' wide' : ''));
  box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
  let done = false;
  const close = () => {
    if (done) return;
    done = true; ov.remove(); stack = stack.filter(c => c !== close);
    document.removeEventListener('keydown', key);
    if (o.onClose) o.onClose();
  };
  const key = e => { if (e.key === 'Escape' && o.closable !== false && stack[stack.length - 1] === close) close(); };
  if (o.closable !== false) {
    const x = btn(icon('x'), close, 'uc-modal-x');
    x.setAttribute('aria-label', 'Fermer');
    box.append(x);
  }
  if (o.title) box.append(el('h2', 'uc-modal-title', o.title));
  const body = el('div', 'uc-modal-body');
  if (o.body) body.append(...[].concat(o.body));
  box.append(body);
  if (o.actions?.length) {
    const a = el('div', 'uc-modal-actions');
    for (const ac of o.actions) a.append(btn(ac.label, () => { if (!ac.keep) close(); ac.fn?.(); }, 'uc-btn' + (ac.kind ? ' ' + ac.kind : '')));
    box.append(a);
  }
  ov.append(box);
  ov.addEventListener('pointerdown', e => { if (e.target === ov && o.closable !== false) close(); });
  document.addEventListener('keydown', key);
  document.body.append(ov);
  stack.push(close);
  return close;
}
export const closeModals = () => [...stack].reverse().forEach(c => c());
export function confirmBox(title, text, ok, fn, danger = true) {
  return modal({ title, body: el('p', 'uc-modal-text', text), actions: [{ label: ok, fn, kind: danger ? 'danger' : 'gold' }, { label: 'Annuler', kind: 'ghost' }] });
}
export function toast(msg, ok) {
  const t = el('div', ok ? 'toast toast-success' : 'toast', msg);
  t.setAttribute('role', 'status');
  document.body.append(t);
  setTimeout(() => t.remove(), 3200);
}
export const fmt = s => (s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${s}s`);
export const vibe = ms => { try { navigator.vibrate?.(ms); } catch {} };

/** Number stepper: { value, min, max, onChange } */
export function stepper(o) {
  const w = el('div', 'uc-stepper'), v = el('output', 'uc-stepper-v', String(o.value));
  const m = btn(icon('minus', 18), () => o.onChange(o.value - 1), 'uc-stepper-b'), p = btn(icon('plus', 18), () => o.onChange(o.value + 1), 'uc-stepper-b');
  m.disabled = o.disabled || o.value <= o.min; p.disabled = o.disabled || o.value >= o.max;
  m.setAttribute('aria-label', 'Moins'); p.setAttribute('aria-label', 'Plus');
  w.append(m, v, p);
  return w;
}
export function toggle(label, on, fn, disabled) {
  const l = el('label', 'uc-toggle'), i = el('input');
  i.type = 'checkbox'; i.checked = !!on; i.disabled = !!disabled;
  i.onchange = () => fn(i.checked);
  l.append(el('span', 'uc-toggle-l', label), i, el('span', 'uc-toggle-s'));
  return l;
}
export function select(label, value, opts, fn, disabled) {
  const l = el('label', 'uc-select'), s = el('select');
  s.disabled = !!disabled;
  for (const [v, t] of opts) { const o = el('option', '', t); o.value = String(v); o.selected = v === value; s.append(o); }
  s.onchange = () => fn(Number(s.value));
  l.append(el('span', '', label), s);
  return l;
}

/** role: civil | undercover | mrwhite | agent (role hidden). open: already revealed, no animation. */
export function roleCard(role, word, know, onFlip, open) {
  const shown = know || role === MW ? role : 'agent';
  const wrap = el('div', 'rcard-wrap'), card = el('button', 'rcard' + (open ? ' flip instant' : '')), back = el('div', 'rcard-face rcard-back'), front = el('div', 'rcard-face rcard-front ' + shown);
  card.type = 'button';
  card.setAttribute('aria-label', 'Carte de rôle cachée, touche pour la retourner');
  back.append(icon('mask', 64), el('span', 'rcard-hint', 'Touche pour découvrir'));
  // The secret is only put in the page once revealed.
  const fill = () => {
    front.append(roleArt(shown, 110));
    if (shown !== 'agent') front.append(el('span', 'rcard-role', ROLE_NAME[shown]));
    if (role === MW) front.append(el('span', 'rcard-word none', 'Aucun mot'), el('span', 'rcard-tip', 'Écoute bien les autres et improvise.'));
    else front.append(el('span', 'rcard-lab', 'Ton mot'), el('span', 'rcard-word', word), el('span', 'rcard-tip', shown === 'undercover' ? 'Ton mot diffère de celui des Civils. Fonds-toi dans la masse.' : shown === CIV ? 'Trouve les intrus sans dire ton mot.' : 'Fais deviner ton mot sans le dire.'));
  };
  if (open) fill();
  card.append(back, front);
  wrap.append(card);
  card.onclick = () => { if (!card.classList.contains('flip')) { fill(); card.classList.add('flip'); vibe(20); onFlip?.(); } };
  return { wrap, flip: () => card.onclick() };
}
