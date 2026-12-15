export const LEVELS = { facile: 0.4, moyen: 0.6, difficile: 0.8 };
const rnd = (a, b) => a + Math.random() * (b - a);
const IDX = [0, 1, 2, 3, 4, 5];
const missing = p => IDX.filter(i => !p.wedges[i]);
const weighted = (items, w) => {
  let t = w.reduce((a, b) => a + b, 0) * Math.random();
  for (let i = 0; i < items.length; i++) { t -= w[i]; if (t <= 0) return items[i]; }
  return items[items.length - 1];
};

export const makeSkill = level => IDX.map(() => Math.min(0.95, Math.max(0.15, LEVELS[level] + rnd(-0.1, 0.1))));
export const answers = (p, cat) => Math.random() < p.skill[cat];

export function pickDest(p, dests, nodes) {
  const m = missing(p);
  return weighted(dests, dests.map(id => {
    const n = nodes[id];
    if (n.type === 'h') return m.length ? 2 : 40;
    if (n.type === 'j') return 1.5;
    return m.includes(n.cat) ? 1 + 2 * p.skill[n.cat] : 0.4;
  }));
}

export function pickCat(p, mode) {
  const m = missing(p), pool = mode === 'final' || !m.length ? IDX : m;
  return pool.map(c => [c, p.skill[c] + Math.random() * 0.05]).sort((a, b) => b[1] - a[1])[0][0];
}
