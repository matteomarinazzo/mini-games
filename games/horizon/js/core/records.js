const FB_GAME = 'horizon', MESSAGE_MAX = 50, MAX = 1e7, TOP = 10;
const SLOTS = Array.from({ length: TOP }, (_, i) => `rank_${i + 1}`);
let fb = null, net = null;

const valid = (v) => Number.isInteger(v) && v > 0 && v <= MAX;
const empty = () => SLOTS.map(() => ({ value: null, message: null, id: null }));

function parseRow(raw, key) {
    const r = { value: null, message: null, id: null };
    if (raw === null || raw === undefined) { console.warn(`[horizon] ${key} : emplacement vide`); return r; }
    if (typeof raw !== 'object') { console.error(`[horizon] ${key} : donnée corrompue`, raw); return r; }
    if (valid(raw.value)) r.value = raw.value; else console.error(`[horizon] ${key} : distance absente ou invalide`, raw.value);
    if (typeof raw.message === 'string') r.message = raw.message.slice(0, MESSAGE_MAX); else if (r.value !== null) console.warn(`[horizon] ${key} : message absent`);
    if (typeof raw.id === 'string') r.id = raw.id.slice(0, 32);
    return r;
}

export async function init() {
    try { [fb, net] = await Promise.all([import('../../../../js/firebaseWrk.js'), import('../../../../js/network.js')]); }
    catch (e) { fb = net = null; console.warn('[horizon] mode hors ligne :', e); }
}

export async function isOnline() {
    try { return net ? !!(await Promise.resolve(net.checkRealConnection())) : false; } catch { return false; }
}

export async function loadTop() {
    if (!fb) { console.warn('[horizon] classement : Firebase indisponible'); return { ok: false, rows: empty() }; }
    let fails = 0;
    const rows = await Promise.all(SLOTS.map(async (k) => {
        try { return parseRow(await fb.getFirebaseRecordData(FB_GAME, k), k); }
        catch (e) { fails++; console.error(`[horizon] ${k} : lecture impossible`, e); return { value: null, message: null, id: null }; }
    }));
    return { ok: fails < TOP, rows };
}

export const isMine = (row, pid, best) => row.value !== null && (row.id === pid || (row.id === null && best > 0 && row.value === best));

export function rankFor(rows, dist, pid, prevBest) {
    let n = 0;
    for (const r of rows) if (r.value !== null && !isMine(r, pid, prevBest) && r.value >= dist) n++;
    return n + 1;
}

export async function submitTop(dist, message, pid, prevBest) {
    const fail = { written: false, rank: 0 };
    if (!fb || !valid(dist)) return fail;
    const cur = await loadTop();
    if (!cur.ok) return fail;
    const list = cur.rows.filter((r) => r.value !== null && !isMine(r, pid, prevBest));
    const entry = { value: dist, message: String(message || '').trim().slice(0, MESSAGE_MAX), id: pid, timestamp: Date.now() };
    list.push(entry);
    list.sort((a, b) => b.value - a.value);
    list.length = Math.min(list.length, TOP);
    const rank = list.indexOf(entry) + 1;
    if (!rank) return { written: false, rank: TOP + 1 };
    try {
        for (let i = 0; i < TOP; i++) {
            const n = list[i], o = cur.rows[i];
            if (!n || (n.value === o.value && n.message === (o.message ?? '') && n.id === o.id)) continue;
            const ok = (await fb.setFirebaseLeaderboard(FB_GAME, SLOTS[i], { value: n.value, message: n.message ?? '', id: n.id ?? '', timestamp: n.timestamp || Date.now() })) === true;
            if (!ok) { console.error(`[horizon] ${SLOTS[i]} : écriture refusée`); return fail; }
        }
    } catch (e) { console.error('[horizon] écriture du classement impossible', e); return fail; }
    return { written: true, rank };
}
