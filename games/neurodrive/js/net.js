// NeuroDrive – net.js : Top 10 mondial facultatif (Firebase : leaderboards/neurodrive/lap_rank_1 à 10), même format que Void et Viper.
// Rien n'est envoyé sans une action du joueur. Les temps viennent du navigateur : ce classement n'est pas protégé contre la triche.
const GAME = 'neurodrive', TOP = 10, wait = (ms, v) => new Promise((r) => setTimeout(() => r(v), ms));
let mods = null;
const load = () => mods || (mods = Promise.all([import('../../../js/firebaseWrk.js'), import('../../../js/network.js'), import('../../../js/config/firebase-config.js')]).then(([fb, nt, cf]) => ({ fb, nt, cf })).catch(() => { mods = null; return null; }));
async function online() { const m = await load(); if (!m) return null; try { if (!(await Promise.race([m.nt.checkRealConnection(), wait(3000, false)]))) return null; await Promise.race([m.cf.firebaseReady, wait(5000)]); return m.cf.database ? m : null; } catch { return null; } }
const ok = (v) => Number.isInteger(v) && v > 20000 && v < 600000, slot = (i) => 'lap_rank_' + (i + 1);
const row = (r) => (r && typeof r === 'object' && ok(r.value) ? { ms: r.value, name: String(r.message || '').slice(0, 40), id: String(r.id || '').slice(0, 40), at: Number(r.timestamp) || 0 } : null);
/** @returns {Promise<Array|null>} les dix lignes, ou null hors ligne. */
export async function top() { const m = await online(); if (!m) return null; const rows = await Promise.race([Promise.all(Array.from({ length: TOP }, (_, i) => m.fb.getFirebaseRecordData(GAME, slot(i)).then(row, () => null))), wait(8000, null)]); return rows ? rows.filter(Boolean).sort((a, b) => a.ms - b.ms) : null; }
/** Publie un temps. Renvoie 'sent', 'slower' (meilleur temps déjà publié), 'out' (hors du Top 10) ou 'offline'. */
export async function publish({ id, name, ms }) {
    ms = Math.round(ms); const m = await online(); if (!m || !ok(ms)) return 'offline'; const cur = await top(); if (!cur) return 'offline';
    const mine = cur.find((r) => r.id === id); if (mine && mine.ms <= ms) return 'slower';
    const list = cur.filter((r) => r.id !== id).concat({ ms, name, id, at: Date.now() }).sort((a, b) => a.ms - b.ms).slice(0, TOP); if (!list.some((r) => r.id === id)) return 'out';
    for (let i = 0; i < list.length; i++) { const r = list[i], o = cur[i]; if (o && o.id === r.id && o.ms === r.ms) continue; if ((await m.fb.setFirebaseLeaderboard(GAME, slot(i), { value: r.ms, message: r.name, id: r.id, timestamp: r.at })) !== true) return 'offline'; }
    return 'sent';
}
