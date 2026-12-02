const K = 'find-the-code';
export const load = () => { try { return JSON.parse(localStorage.getItem(K)) || null; } catch { return null; } };
export const save = o => { try { localStorage.setItem(K, JSON.stringify(o)); } catch {} };
export const clear = () => { try { localStorage.removeItem(K); } catch {} };
