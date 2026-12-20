/** Firebase partagé menu/jeu, chargé à la demande : le solo reste hors ligne. */
export const GAME_PREFIX = 'skyjo_', SAVED_ROOM_KEY = 'skyjo_room', NAME_KEY = 'mg_player_name', MAX = 8;
export const HEARTBEAT_MS = 10000, OFFLINE_AFTER_MS = 35000, PUBLIC_AFTER_MS = 60000, DEAD_ROOM_AFTER_MS = 5 * 60 * 1000;
export const N = { fb: null, cfg: null, net: null, uid: null, offset: 0 };
const PUB = GAME_PREFIX + 'public', AL = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export const gameIdOf = c => GAME_PREFIX + c;
export const genCode = () => Array.from({ length: 4 }, () => AL[Math.floor(Math.random() * AL.length)]).join('');
export const serverNow = () => Date.now() + N.offset;
export const ts = () => { const f = N.cfg.getServerTimestamp(); return f ? f() : Date.now(); };
export const isOffline = p => !!p && typeof p.lastSeen === 'number' && serverNow() - p.lastSeen > OFFLINE_AFTER_MS;
export const isPresent = p => !!p && !p.away && !isOffline(p);
export const isDead = d => { const ps = Object.values(d.players || {}); return !ps.length || ps.every(p => typeof p.lastSeen === 'number' && serverNow() - p.lastSeen > DEAD_ROOM_AFTER_MS); };
export const order = d => Object.entries(d?.players || {}).sort((a, b) => (a[1].joined || 0) - (b[1].joined || 0));
export const here = d => order(d).filter(([u, p]) => u === N.uid || isPresent(p));
export const hostOf = d => { const l = here(d); return (l.find(([u]) => u === d.leaderId) || l[0] || [null])[0]; };
export const modeOf = d => (d.mode === 'crazy' || d.rules?.crazy ? 'crazy' : 'classic');
export const readSavedRoom = () => { try { return localStorage.getItem(SAVED_ROOM_KEY) || null; } catch { return null; } };
export const saveRoom = c => { try { localStorage.setItem(SAVED_ROOM_KEY, c); } catch { /* ignore */ } };
export const clearSavedRoom = () => { try { localStorage.removeItem(SAVED_ROOM_KEY); } catch { /* ignore */ } };
const ref = p => N.cfg.getRef()(N.cfg.database, p);

export async function initFb() {
    if (N.uid) return true;
    try {
        N.net ||= await import('../../../js/network.js');
        if (!(await N.net.checkRealConnection())) return false;
        const [cfg, fb] = await Promise.all([import('../../../js/config/firebase-config.js'), import('../../../js/firebaseWrk.js')]);
        if (!(await cfg.firebaseReady) || !cfg.auth.currentUser) return false;
        N.cfg = cfg; N.fb = fb; N.uid = cfg.auth.currentUser.uid;
        await new Promise(resolve => {
            const t = setTimeout(resolve, 2500);
            try { cfg.getOnValue()(ref('.info/serverTimeOffset'), s => { N.offset = Number(s.val()) || 0; clearTimeout(t); resolve(); }); } catch { resolve(); }
        });
        return true;
    } catch (e) { console.warn(e); return false; }
}

export const watch = (code, cb) => N.cfg.getOnValue()(ref(`rooms/${gameIdOf(code)}`), s => cb(s.val()), e => console.warn('room:', e));
export function beat(code) {
    if (!code || !N.uid) return;
    try { Promise.resolve(N.fb.updateRoom(gameIdOf(code), { [`players/${N.uid}/lastSeen`]: ts() })).catch(() => { }); } catch { /* ignore */ }
}

export const newPlayer = name => ({ name, score: 0, uid: N.uid, joined: ts(), lastSeen: ts(), away: false });
export async function create(name) {
    for (let i = 0; i < 4; i++) {
        const code = genCode();
        const ok = await N.fb.createRoom(gameIdOf(code), {
            code, state: 'waiting', mode: 'classic', rules: { crazy: false }, public: false, leaderId: N.uid,
            maxPlayers: MAX, numPlayers: MAX, createdAt: ts(), players: { [N.uid]: newPlayer(name) }
        });
        if (ok) return code;
    }
    throw new Error('createRoom');
}

/** Départ volontaire. Dernier humain : room supprimée. En partie, le siège reste (away) pour la reconnexion. */
export async function leaveRoom(code, inGame) {
    const id = gameIdOf(code), d = await N.fb.getRoom(id);
    if (!d) return;
    const others = order(d).filter(([u, p]) => u !== N.uid && !p.away), lead = d.leaderId === N.uid;
    if (!inGame && (lead || !others.length)) await setPublic(code, null);
    if (!others.length) { await N.fb.deleteRoom(id); return; }
    const u = inGame ? { [`players/${N.uid}/away`]: true } : { [`players/${N.uid}`]: null };
    if (lead) u.leaderId = (others.find(([, p]) => isPresent(p)) || others[0])[0];
    await N.fb.updateRoom(id, u);
}

/* Rooms publiques : index rooms/skyjo_public/{code} */
export async function setPublic(code, info) {
    try { await N.fb.updateRoom(PUB, { [code]: info ? { ...info, code, max: MAX, t: serverNow() } : null }); } catch (e) { console.warn(e); }
}
async function purge(code) {
    const d = await N.fb.getRoom(gameIdOf(code));
    if (d && d.state !== 'playing' && isDead(d)) await N.fb.deleteRoom(gameIdOf(code));
    await setPublic(code, null);
}
export function watchPublic(cb) {
    return N.cfg.getOnValue()(ref('rooms/' + PUB), s => {
        const out = [], t = serverNow();
        for (const [c, r] of Object.entries(s.val() || {})) {
            const age = t - (r?.t || 0);
            if (age > DEAD_ROOM_AFTER_MS) purge(c).catch(() => { });
            else if (age < PUBLIC_AFTER_MS && r.n > 0 && r.n < MAX) out.push({ ...r, code: c });
        }
        cb(out.sort((a, b) => (b.t || 0) - (a.t || 0)));
    }, () => cb([]));
}
