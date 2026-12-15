const ART = /^(?:(?:le|la|les|l|un|une|du|de la|des|d) )+/;

export function norm(s) {
  s = String(s ?? '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').normalize('NFKD');
  return s.replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
}

const base = s => { const n = norm(s); return n.replace(ART, '') || n; };

export function lev(a, b, max = 3) {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      const v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      cur[j] = v;
      if (v < best) best = v;
    }
    if (best > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}

// Seuil : 0 si très court, 1 pour les mots courts, 2 pour les longs.
// Aucune tolérance si la réponse contient un chiffre ou un nombre romain (1789 ≠ 1790, Louis XVI ≠ Louis XV).
function tol(t) {
  if (/\d/.test(t) || t.split(' ').some(w => /^[ivxlcdm]+$/.test(w))) return 0;
  return t.length <= 3 ? 0 : t.length <= 7 ? 1 : 2;
}

export function isCorrect(input, acceptable) {
  const a = base(input);
  if (!a || !Array.isArray(acceptable)) return false;
  const full = norm(input);
  for (const r of acceptable) {
    const t = base(r), f = norm(r);
    if (!t) continue;
    if (a === t || full === f) return true;
    const k = tol(t);
    if (k && lev(a, t, k) <= k) return true;
  }
  return false;
}
