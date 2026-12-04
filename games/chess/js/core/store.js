const K = 'chess';
export const load = () => { try { return JSON.parse(localStorage.getItem(K)) || null; } catch { return null; } };
export const save = o => { try { localStorage.setItem(K, JSON.stringify(o)); } catch { } };
export const patch = p => save({ ...(load() || {}), ...p });
export const clear = () => {
  const l = load()?.last;
  try { if (l) localStorage.setItem(K, JSON.stringify({ last: l })); else localStorage.removeItem(K); } catch { }
};
export const drop = k => {
  const o = load();
  if (!o || typeof o !== 'object' || !(k in o)) return;
  delete o[k];
  save(o);
};
