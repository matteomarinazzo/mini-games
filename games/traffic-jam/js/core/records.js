export const SLUG = 'traffic-jam', FB_KEY = 'score', MSG_MAX = 50;
let fb = null, net = null;

export const validScore = (s) => Number.isInteger(s) && s > 0 && s <= 99999;
export const validTime = (t) => Number.isFinite(t) && t > 0 && t <= 864e6;

export function better(a, b) {
    if (!a || !validScore(a.value)) return false;
    if (!b || !validScore(b.value)) return true;
    if (a.value !== b.value) return a.value > b.value;
    return validTime(a.time) && a.time < (validTime(b.time) ? b.time : Infinity);
}

export async function initOnline() {
    try {
        [fb, net] = await Promise.all([import('../../../../js/firebaseWrk.js'), import('../../../../js/network.js')]);
    } catch (e) { fb = net = null; console.warn('Mode hors ligne :', e); }
}

export async function isOnline() {
    try { return net ? !!(await Promise.resolve(net.checkRealConnection())) : false; } catch { return false; }
}

export const hasFb = () => !!fb;

function parse(raw) {
    let value = raw, time = null, message = '';
    if (raw && typeof raw === 'object') {
        value = raw.value;
        if (validTime(raw.duration)) time = raw.duration;
        if (typeof raw.message === 'string') message = raw.message.slice(0, MSG_MAX);
    }
    return { value: validScore(value) ? value : null, time, message };
}

export async function fetchWorld() {
    if (!fb) return { ok: false, value: null, time: null, message: '' };
    try { return { ok: true, ...parse(await fb.getFirebaseRecordData(SLUG, FB_KEY)) }; } catch { return { ok: false, value: null, time: null, message: '' }; }
}

export async function submitWorld(score, time, message = '') {
    const fail = { written: false, beaten: false, value: null, time: null, message: '' };
    if (!fb || !validScore(score) || !validTime(time)) return fail;
    const cur = await fetchWorld();
    if (!cur.ok) return fail;
    if (cur.value !== null && !better({ value: score, time }, cur)) return { written: false, beaten: true, value: cur.value, time: cur.time, message: cur.message };
    const msg = String(message || '').trim().slice(0, MSG_MAX), ms = Math.round(time);
    try {
        const ok = (await fb.setFirebaseLeaderboard(SLUG, FB_KEY, { value: score, duration: ms, message: msg, timestamp: Date.now() })) === true;
        return ok ? { written: true, beaten: false, value: score, time: ms, message: msg } : { ...fail, value: cur.value, time: cur.time, message: cur.message };
    } catch { return { ...fail, value: cur.value, time: cur.time, message: cur.message }; }
}
