const K = 'cut-the-path';
export const load = () => { try { return JSON.parse(localStorage.getItem(K)) || null; } catch { return null; } };
export const save = o => { try { localStorage.setItem(K, JSON.stringify(o)); } catch { /* ignore */ } };
export const patch = p => save({ ...(load() || {}), ...p });
export const clear = () => { try { localStorage.removeItem(K); } catch { /* ignore */ } };
