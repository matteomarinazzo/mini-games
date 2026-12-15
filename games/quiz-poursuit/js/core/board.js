export const CATS = [
  { name: 'Géographie', color: '#2f80ed', icon: '🌍' },
  { name: 'Arts & Littérature', color: '#9b51e0', icon: '🎨' },
  { name: 'Divertissement', color: '#f25aa5', icon: '🎬' },
  { name: 'Science & Nature', color: '#27ae60', icon: '🔬' },
  { name: 'Sports & Loisirs', color: '#f2994a', icon: '⚽' },
  { name: 'Histoire', color: '#f2c94c', icon: '🏛️' },
];
const RIM = 42, SEG = 7, RR = 172, C = 200;
export const NODES = {}, ADJ = {};
const link = (a, b) => { (ADJ[a] = ADJ[a] || []).push(b); (ADJ[b] = ADJ[b] || []).push(a); };
const add = (id, kind, ang, r, type, cat) => {
  const a = ang * Math.PI / 180;
  NODES[id] = { id, kind, type, cat, rot: ang, x: +(C + r * Math.cos(a)).toFixed(1), y: +(C + r * Math.sin(a)).toFixed(1) };
};
for (let k = 0; k < RIM; k++) {
  add('r' + k, 'rim', -90 + k * 360 / RIM, RR, k % SEG === 3 ? 'j' : 'c', k % 6);
  link('r' + k, 'r' + ((k + 1) % RIM));
}
add('h', 'hub', 0, 0, 'h', -1);
for (let i = 0; i < 6; i++) {
  for (let j = 1; j <= 5; j++) {
    add(`s${i}_${j}`, 'spoke', -90 + i * 60, RR - j * 23.5, 'c', (i + j) % 6);
    link(j === 1 ? 'r' + SEG * i : `s${i}_${j - 1}`, `s${i}_${j}`);
  }
  link(`s${i}_5`, 'h');
}
export function reach(from, n) {
  const out = new Map();
  const go = (node, prev, left, path) => {
    if (!left) { if (!out.has(node)) out.set(node, path); return; }
    for (const nx of ADJ[node]) if (nx !== prev) go(nx, node, left - 1, [...path, nx]);
  };
  go(from, null, n, []);
  return out;
}
