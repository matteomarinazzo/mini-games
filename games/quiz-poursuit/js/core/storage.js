const POS = /^(h|r\d{1,2}|s[0-5]_[1-5])$/, K = 'quiz-poursuit', PH = ['roll', 'move', 'joker', 'hub', 'question', 'over'];
const isObj = o => !!o && typeof o === 'object' && !Array.isArray(o);
const six = a => Array.isArray(a) && a.length === 6;
const validSettings = s => isObj(s) && Number.isInteger(s.ai) && s.ai >= 2 && s.ai <= 5 && ['facile', 'moyen', 'difficile'].includes(s.level);

function validGame(g) {
  if (!isObj(g) || g.v !== 1 || !Array.isArray(g.players) || g.players.length < 3 || g.players.length > 6) return false;
  const okP = p => isObj(p) && typeof p.id === 'string' && typeof p.name === 'string' && typeof p.ai === 'boolean'
    && typeof p.pos === 'string' && POS.test(p.pos) && six(p.wedges) && p.wedges.every(w => typeof w === 'boolean')
    && six(p.skill) && p.skill.every(s => typeof s === 'number');
  if (!g.players.every(okP)) return false;
  if (!Number.isInteger(g.cur) || g.cur < 0 || g.cur >= g.players.length || !PH.includes(g.phase)) return false;
  if (!(g.dice === null || (Number.isInteger(g.dice) && g.dice >= 1 && g.dice <= 6))) return false;
  if (!Array.isArray(g.dests) || !g.dests.every(d => typeof d === 'string' && POS.test(d))) return false;
  if (!six(g.used) || !g.used.every(a => Array.isArray(a) && a.every(Number.isInteger))) return false;
  const q = g.pend;
  if (q !== null && !(isObj(q) && Number.isInteger(q.cat) && q.cat >= 0 && q.cat < 6 && Number.isInteger(q.q) && Array.isArray(q.order) && q.order.length === 4 && (q.pick === null || (Number.isInteger(q.pick) && q.pick >= 0 && q.pick < 4)) && ['q', 'hub', 'final'].includes(q.kind))) return false;
  if (g.phase === 'question' && !q) return false;
  return g.winner === null || Number.isInteger(g.winner);
}

function read() {
  let raw;
  try { raw = localStorage.getItem(K); } catch { return { ok: false, data: null }; }
  if (raw === null) return { ok: true, data: { v: 1, settings: { ai: 3, level: 'moyen' }, game: null } };
  try {
    const d = JSON.parse(raw);
    if (isObj(d) && d.v === 1 && validSettings(d.settings) && (d.game === null || validGame(d.game))) return { ok: true, data: d };
  } catch {}
  return { ok: false, data: null };
}

export const load = () => read().data;
export function save(patch) {
  const r = read();
  if (!r.ok) return false;
  try { localStorage.setItem(K, JSON.stringify({ ...r.data, ...patch })); return true; } catch { return false; }
}
