export const MAX_MS = 12 * 3600 * 1000;
const MIN_MS = 60000;

export function stamp(s) { s.ts = Date.now(); }

export function settle(s, rate) {
    const now = Date.now();
    if (!s.ts || s.ts > now) { s.ts = now; return null; }
    const away = now - s.ts, n = Math.floor(Math.min(away, MAX_MS) / MIN_MS * rate);
    if (n > 0 || rate === 0) s.ts = now;
    if (n <= 0) return null;
    s.coins += n;
    return { away, coins: n, rate };
}

export function duration(ms) {
    const m = Math.max(1, Math.floor(ms / MIN_MS));
    if (m < 60) return `${m} min`;
    const h = Math.floor(m / 60);
    if (h < 24) return m % 60 ? `${h} h ${String(m % 60).padStart(2, '0')} min` : `${h} h`;
    return h % 24 ? `${Math.floor(h / 24)} j ${h % 24} h` : `${Math.floor(h / 24)} j`;
}

export function watch(onHide, onShow) {
    document.addEventListener('visibilitychange', () => { if (document.hidden) onHide(); else onShow(); });
    window.addEventListener('pagehide', onHide);
}
