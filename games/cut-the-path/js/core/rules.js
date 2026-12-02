export const N = 9, DR = [-1, 1, 0, 0], DC = [0, 0, -1, 1];
export const ORDER = { 2: [0, 1], 3: [0, 2, 1], 4: [0, 2, 1, 3] };
export const START = [[8, 4], [0, 4], [4, 0], [4, 8]];
export const teamOf = s => (s < 2 ? 0 : 1);
export const atGoal = (s, r, c) => (s === 0 ? r === 0 : s === 1 ? r === 8 : s === 2 ? c === 8 : c === 0);
export const ALL = [];
for (let o = 0; o < 2; o++) for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) ALL.push([y, x, o]);

export function newGame(n, mode = 'ffa') {
  const order = ORDER[n].slice(), pos = [null, null, null, null], wl = [0, 0, 0, 0];
  order.forEach(s => { pos[s] = START[s].slice(); wl[s] = n === 2 ? 10 : 5; });
  return { n, mode: n === 4 && mode === 'teams' ? 'teams' : 'ffa', order, pos, wl, done: [0, 0, 0, 0], walls: [], t: 0, k: 0, win: null };
}

export function edges(walls) {
  const d = new Uint8Array(81), r = new Uint8Array(81);
  for (const [y, x, o] of walls) {
    if (o === 0) d[y * 9 + x] = d[y * 9 + x + 1] = 1;
    else r[y * 9 + x] = r[(y + 1) * 9 + x] = 1;
  }
  return { d, r };
}

export const can = (E, r, c, k) =>
  k === 0 ? r > 0 && !E.d[(r - 1) * 9 + c] : k === 1 ? r < 8 && !E.d[r * 9 + c] : k === 2 ? c > 0 && !E.r[r * 9 + c - 1] : c < 8 && !E.r[r * 9 + c];

export function moves(S, s, E = edges(S.walls)) {
  const p = S.pos[s], out = [];
  if (!p || S.done[s]) return out;
  const occ = (r, c) => S.pos.some(q => q && q[0] === r && q[1] === c);
  for (let k = 0; k < 4; k++) {
    if (!can(E, p[0], p[1], k)) continue;
    const r = p[0] + DR[k], c = p[1] + DC[k];
    if (!occ(r, c)) { out.push([r, c]); continue; }
    if (can(E, r, c, k) && !occ(r + DR[k], c + DC[k])) { out.push([r + DR[k], c + DC[k]]); continue; }
    for (const j of k < 2 ? [2, 3] : [0, 1])
      if (can(E, r, c, j) && !occ(r + DR[j], c + DC[j])) out.push([r + DR[j], c + DC[j]]);
  }
  return out;
}

export function field(E, s) {
  const D = new Uint8Array(81).fill(99), q = [];
  for (let i = 0; i < 9; i++) { const j = s === 0 ? i : s === 1 ? 72 + i : s === 2 ? i * 9 + 8 : i * 9; D[j] = 0; q.push(j); }
  for (let h = 0; h < q.length; h++) {
    const x = q[h], r = (x / 9) | 0, c = x % 9;
    for (let k = 0; k < 4; k++) {
      if (!can(E, r, c, k)) continue;
      const y = (r + DR[k]) * 9 + c + DC[k];
      if (D[y] === 99) { D[y] = D[x] + 1; q.push(y); }
    }
  }
  return D;
}

export function dists(S, E = edges(S.walls)) {
  const d = [99, 99, 99, 99];
  for (const s of S.order) d[s] = S.done[s] ? 0 : field(E, s)[S.pos[s][0] * 9 + S.pos[s][1]];
  return d;
}

export function wallFree(S, y, x, o) {
  if (y < 0 || y > 7 || x < 0 || x > 7) return false;
  for (const [a, b, p] of S.walls) {
    if (a === y && b === x) return false;
    if (p === o && (o === 0 ? a === y && Math.abs(b - x) === 1 : b === x && Math.abs(a - y) === 1)) return false;
  }
  return true;
}

export function wallDists(S, y, x, o) {
  const E = edges([...S.walls, [y, x, o]]), d = [99, 99, 99, 99];
  for (const s of S.order) {
    if (S.done[s]) { d[s] = 0; continue; }
    d[s] = field(E, s)[S.pos[s][0] * 9 + S.pos[s][1]];
    if (d[s] >= 99) return null;
  }
  return d;
}

export const canWall = (S, s, y, x, o) => S.wl[s] > 0 && wallFree(S, y, x, o) && !!wallDists(S, y, x, o);

const canAct = (T, s) => !T.done[s] && (moves(T, s).length > 0 || (T.wl[s] > 0 && ALL.some(([y, x, o]) => canWall(T, s, y, x, o))));

function nextTurn(T) {
  const n = T.order.length;
  for (let i = 1; i <= n; i++) {
    const idx = (T.t + i) % n;
    if (canAct(T, T.order[idx])) { T.t = idx; return; }
  }
  T.win = { seat: -1, team: -1 };
}

export function withWall(S, s, y, x, o) {
  const T = { ...S, wl: S.wl.slice(), walls: [...S.walls, [y, x, o]], k: S.k + 1 };
  T.wl[s]--;
  nextTurn(T);
  return T;
}

export function apply(S, a, seat, force) {
  if (!S || S.win || seat !== S.order[S.t] || !Array.isArray(a)) return null;
  if (a[0] === 'w') return canWall(S, seat, a[1], a[2], a[3]) ? withWall(S, seat, a[1], a[2], a[3]) : null;
  const T = { ...S, pos: S.pos.slice(), done: S.done.slice(), k: S.k + 1 };
  if (a[0] === 'm') {
    if (!moves(S, seat).some(m => m[0] === a[1] && m[1] === a[2])) return null;
    T.pos[seat] = [a[1], a[2]];
    if (atGoal(seat, a[1], a[2])) {
      T.done[seat] = 1;
      if (S.mode === 'ffa') T.win = { seat, team: -1 };
      else if (T.order.filter(s => teamOf(s) === teamOf(seat)).every(s => T.done[s])) T.win = { seat, team: teamOf(seat) };
    }
  } else if (!(a[0] === 'x' && force)) return null;
  if (!T.win) nextTurn(T);
  return T;
}
