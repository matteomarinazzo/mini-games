export const LEN = 4, COLS = 6, MAX = 10;

export const ok = c => typeof c === 'string' && /^[0-5]{4}$/.test(c);
export const randomCode = () => { let n = Math.floor(Math.random() * COLS ** LEN), s = ''; for (let i = 0; i < LEN; i++, n = Math.floor(n / COLS)) s += n % COLS; return s; };

export function score(c, g) {
  let b = 0;
  const r = {}, t = {};
  for (let i = 0; i < LEN; i++) if (c[i] === g[i]) b++; else { r[c[i]] = (r[c[i]] || 0) + 1; t[g[i]] = (t[g[i]] || 0) + 1; }
  return [b, Object.keys(t).reduce((m, k) => m + Math.min(t[k], r[k] || 0), 0)];
}

export const found = S => S.tries.includes(S.secret);
export const over = S => !!S.secret && (found(S) || S.tries.length >= MAX);
export const turn = (S, ids) => (S.secret ? ids.find(i => i !== S.setter) : S.setter);

export const setCode = (S, id, ids, c) => ok(c) && turn(S, ids) === id && (!S.secret || over(S))
  ? { n: S.n + (S.secret ? 1 : 0), setter: id, secret: c, tries: [], scores: S.scores } : null;

export function play(S, id, ids, g) {
  if (!ok(g) || !S.secret || over(S) || turn(S, ids) !== id) return null;
  const T = { ...S, tries: [...S.tries, g], scores: { ...S.scores } };
  if (over(T)) T.scores[g === S.secret ? id : S.setter]++;
  return T;
}

export const same = (A, B, ids) => A.n === B.n && A.setter === B.setter && A.secret === B.secret && A.tries.join() === B.tries.join() && ids.every(i => A.scores[i] === B.scores[i]);

export const sane = (N, ids) => ids.length === 2 && ids.includes(N.setter) && (!N.secret || ok(N.secret)) && N.tries.length <= MAX && N.tries.every(ok)
  && (!N.tries.length || !!N.secret) && N.tries.slice(0, -1).every(g => g !== N.secret) && ids.every(i => Number.isInteger(N.scores?.[i]));

export function check(S, N, ids) {
  const X = N.tries.length === S.tries.length + 1 ? play(S, N.by, ids, N.tries[N.tries.length - 1]) : !N.tries.length ? setCode(S, N.by, ids, N.secret) : null;
  return !!X && same(X, N, ids);
}
