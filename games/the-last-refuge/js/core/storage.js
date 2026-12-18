const KEY = 'the-last-refuge-save-v1';
// The storage key stays stable so an existing v1 prototype save is migrated in-place.
export const VERSION = 7;

export function load() {
    try {
        const raw = localStorage.getItem(KEY);
        if (!raw) return null;
        const save = JSON.parse(raw);
        if (!save || !Number.isInteger(save.version) || save.version < 1 || save.version > VERSION || !save.world || !Array.isArray(save.world.walls)) return null;
        return save;
    } catch { return null; }
}

export function write(state) {
    try {
        localStorage.setItem(KEY, JSON.stringify({ version: VERSION, savedAt: Date.now(), world: state }));
        return true;
    } catch { return false; }
}

export function erase() {
    try { localStorage.removeItem(KEY); } catch { }
}
