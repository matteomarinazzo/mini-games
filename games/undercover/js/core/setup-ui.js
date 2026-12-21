// Game settings panels shared by the local setup and the online lobby.
import { MINW, TALK, VOTE, MINP, MAXP, cleanCfg, maxUc } from './engine.js';
import { el, stepper, toggle, select, fmt } from './ui.js';

const secs = s => (s ? fmt(s) : 'Libre');

export function rolePills(c, n) {
  const p = el('div', 'role-pills');
  p.append(el('span', 'pill undercover', `${c.uc} Undercover`), el('span', 'pill mrwhite', `${c.mw} Mr White`), el('span', 'pill civil', `${Math.max(0, n - c.uc - c.mw)} Civils`));
  return p;
}

/** [roles box, options box]. set(patch) applies a change; o.cap = online capacity { value, min }. */
export function settingsBoxes(cfg, n, set, o = {}) {
  const c = cleanCfg(cfg, n), m = Math.max(n, MINP);
  const rb = el('section', 'box');
  rb.append(el('h3', '', 'Rôles'), toggle('Répartition automatique', c.auto, on => set({ auto: on })), rolePills(c, m));
  if (!c.auto) {
    const r1 = el('div', 'cfg-line');
    r1.append(el('span', '', 'Undercover'), stepper({ value: c.uc, min: c.mw ? 0 : 1, max: Math.max(1, maxUc(m, c.mw)), onChange: u => set({ uc: u }) }));
    rb.append(r1, toggle('Mr White', !!c.mw, on => set({ mw: on ? 1 : 0, uc: on ? c.uc : Math.max(1, c.uc) }), m < MINW));
    if (m < MINW) rb.append(el('p', 'note', `Mr White dès ${MINW} joueurs.`));
  }
  rb.append(toggle('Chacun connaît son rôle', c.know, on => set({ know: on })),
    el('p', 'note', c.know ? 'Les Undercover savent qu’ils sont Undercover.' : 'Mode classique : Civils et Undercover ne voient que leur mot.'));
  const ob = el('section', 'box');
  ob.append(el('h3', '', 'Options'),
    select('Temps de discussion', c.talk, TALK.map(s => [s, secs(s)]), s => set({ talk: s })),
    select('Temps de vote', c.vote, VOTE.map(s => [s, secs(s)]), s => set({ vote: s })),
    toggle('Ordre de parole aléatoire', c.order, on => set({ order: on })),
    toggle('Révéler le rôle des éliminés', c.reveal, on => set({ reveal: on })));
  if (o.cap) {
    const r = el('div', 'cfg-line');
    r.append(el('span', '', 'Places dans la room'), stepper({ value: o.cap.value, min: Math.max(4, o.cap.min), max: MAXP, onChange: v => set({ max: v }) }));
    ob.append(r);
  }
  return [rb, ob];
}

/** Read-only summary for the guests of a room. */
export function settingsSummary(cfg, n, packs) {
  const c = cleanCfg(cfg, n), w = el('div', 'cfg-sum');
  w.append(rolePills(c, Math.max(n, MINP)));
  const l = el('ul', 'cfg-list');
  for (const t of [
    `Discussion : ${secs(c.talk)} · Vote : ${secs(c.vote)}`,
    c.know ? 'Chacun connaît son rôle' : 'Mode classique (rôle caché)',
    `Ordre de parole ${c.order ? 'aléatoire' : 'fixe'} · Rôles ${c.reveal ? 'révélés' : 'cachés'} à l’élimination`,
  ]) l.append(el('li', '', t));
  if (packs?.length) l.append(el('li', '', `Packs : ${packs.join(', ')}`));
  w.append(l);
  return w;
}
