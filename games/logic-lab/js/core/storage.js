import { CHAPTERS, LEVELS } from './logic-levels.js';
import { VHDL_CHAPTERS, VHDL_LEVELS } from './vhdl-levels.js';
import { CMOS_CHAPTERS, CMOS_LEVELS } from './cmos-levels.js';

const STORAGE_KEY = 'logic-lab';
const STAGING_KEY = `${STORAGE_KEY}.pending`;
const WORKSPACE_TRACKS = ['logic', 'vhdl', 'cmos'];

const TRACKS = {
    logic: { field: 'logicProgress', chapters: CHAPTERS, levels: LEVELS },
    vhdl: { field: 'vhdlProgress', chapters: VHDL_CHAPTERS, levels: VHDL_LEVELS },
    cmos: { field: 'cmosProgress', chapters: CMOS_CHAPTERS, levels: CMOS_LEVELS }
};

function freshProgress(track = 'logic') {
    return {
        completedLevels: [],
        completedChapters: [],
        tutorialsCompleted: [],
        unlockedLevel: 1,
        currentLevel: 1,
        tutorialCompleted: false,
        ...(track === 'cmos' ? { unlockedCards: ['switches', 'gates', 'leds'] } : {})
    };
}

function normalizeProgress(prior = {}, track = 'logic') {
    const { chapters, levels } = TRACKS[track];
    const completedLevels = [...new Set((Array.isArray(prior.completedLevels) ? prior.completedLevels : [])
        .map(Number).filter(number => Number.isInteger(number) && number >= 1 && number <= levels.length))].sort((a, b) => a - b);
    let unlockedLevel = 1;
    while (completedLevels.includes(unlockedLevel) && unlockedLevel < levels.length) unlockedLevel += 1;
    const completedChapters = chapters.filter(chapter => chapter.levels.every(number => completedLevels.includes(number))).map(chapter => chapter.id);
    const tutorialsCompleted = [...new Set(Array.isArray(prior.tutorialsCompleted) ? prior.tutorialsCompleted.filter(id => typeof id === 'string') : [])];
    return {
        ...freshProgress(track),
        ...prior,
        completedLevels,
        completedChapters,
        tutorialsCompleted,
        unlockedLevel,
        currentLevel: Number.isInteger(prior.currentLevel) ? Math.max(1, Math.min(levels.length, prior.currentLevel)) : unlockedLevel,
        tutorialCompleted: prior.tutorialCompleted === true || completedLevels.includes(1)
    };
}

function isRecord(value) {
    return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function normalizeWorkspaces(value = {}) {
    const source = isRecord(value) ? value : {};
    return Object.fromEntries(WORKSPACE_TRACKS.map(track => {
        const levels = isRecord(source[track]?.levels) ? source[track].levels : {};
        const safeLevels = Object.fromEntries(Object.entries(levels)
            .filter(([number, snapshot]) => /^\d+$/.test(number) && isRecord(snapshot)));
        return [track, { levels: safeLevels }];
    }));
}

function mergeWorkspaces(current, incoming) {
    const merged = normalizeWorkspaces(current);
    const updates = normalizeWorkspaces(incoming);
    WORKSPACE_TRACKS.forEach(track => {
        merged[track].levels = { ...merged[track].levels, ...updates[track].levels };
    });
    return merged;
}

function parseRoot(raw) {
    try {
        const parsed = JSON.parse(raw || '{}');
        return isRecord(parsed) ? parsed : {};
    } catch { return {}; }
}

function readStoredRoot() {
    const root = parseRoot(localStorage.getItem(STORAGE_KEY));
    let stagedRaw;
    try { stagedRaw = localStorage.getItem(STAGING_KEY); } catch { return root; }
    const staged = parseRoot(stagedRaw);
    if (staged.version !== 1 || typeof staged.serialized !== 'string') return root;
    const candidate = parseRoot(staged.serialized);
    if (candidate.schemaVersion !== 2 || !isRecord(candidate.logicProgress) || !isRecord(candidate.vhdlProgress) || !isRecord(candidate.workspaceByTrack)) return root;
    try {
        localStorage.setItem(STORAGE_KEY, staged.serialized);
        if (localStorage.getItem(STORAGE_KEY) === staged.serialized) {
            localStorage.removeItem(STAGING_KEY);
            return candidate;
        }
    } catch { /* keep the current valid record and retry on the next load */ }
    return root;
}

function writeStoredRoot(next, previousRaw) {
    let serialized;
    try {
        serialized = JSON.stringify(next);
        if (!isRecord(JSON.parse(serialized))) return false;
        if (serialized === previousRaw) return true;
    } catch { return false; }

    const staged = JSON.stringify({ version: 1, serialized });
    try {
        localStorage.setItem(STAGING_KEY, staged);
        if (localStorage.getItem(STAGING_KEY) !== staged || parseRoot(staged).serialized !== serialized) {
            try { localStorage.removeItem(STAGING_KEY); } catch { /* the primary record is untouched */ }
            return false;
        }

        localStorage.setItem(STORAGE_KEY, serialized);
        if (localStorage.getItem(STORAGE_KEY) !== serialized) {
            if (previousRaw !== null) localStorage.setItem(STORAGE_KEY, previousRaw);
            else localStorage.removeItem(STORAGE_KEY);
            return false;
        }
        try { localStorage.removeItem(STAGING_KEY); } catch { /* staged snapshot is recoverable */ }
        return true;
    } catch {
        try {
            if (localStorage.getItem(STORAGE_KEY) !== previousRaw) {
                if (previousRaw !== null) localStorage.setItem(STORAGE_KEY, previousRaw);
                else localStorage.removeItem(STORAGE_KEY);
            }
        } catch { /* localStorage is unavailable; the previous write remains untouched */ }
        try { localStorage.removeItem(STAGING_KEY); } catch { /* leave any verified pending snapshot for recovery */ }
        return false;
    }
}

export function loadGameState() {
    try {
        const stored = readStoredRoot();
        return {
            ...stored,
            minutesPlayed: Number.isFinite(stored.minutesPlayed) ? stored.minutesPlayed : 0,
            selectedTrack: stored.selectedTrack || 'logic',
            logicProgress: normalizeProgress(stored.logicProgress || {}, 'logic'),
            vhdlProgress: normalizeProgress(stored.vhdlProgress || {}, 'vhdl'),
            cmosProgress: normalizeProgress(stored.cmosProgress || {}, 'cmos'),
            workspaceByTrack: normalizeWorkspaces(stored.workspaceByTrack)
        };
    } catch {
        return {
            minutesPlayed: 0, selectedTrack: 'logic',
            logicProgress: freshProgress(), vhdlProgress: freshProgress(), cmosProgress: freshProgress('cmos'),
            workspaceByTrack: normalizeWorkspaces()
        };
    }
}

export function saveGameState(state, { writeTimeCounter = false } = {}) {
    try {
        const current = readStoredRoot();
        const previousRaw = localStorage.getItem(STORAGE_KEY);
        const next = {
            ...current,
            ...state,
            schemaVersion: 2,
            workspaceByTrack: mergeWorkspaces(current.workspaceByTrack, state.workspaceByTrack),
            minutesPlayed: Math.max(Number(current.minutesPlayed) || 0, Number(state.minutesPlayed) || 0)
        };
        for (const [track, config] of Object.entries(TRACKS)) {
            const field = config.field;
            if (track === 'cmos' && config.levels.length === 0 && !current[field]) {
                delete next[field];
                continue;
            }
            if (!current[field] && !state[field]) continue;
            const currentProgress = normalizeProgress(current[field] || {}, track);
            const stateProgress = normalizeProgress(state[field] || {}, track);
            const completedLevels = [...new Set([...currentProgress.completedLevels, ...stateProgress.completedLevels])].sort((a, b) => a - b);
            const completedChapters = config.chapters.filter(chapter => chapter.levels.every(number => completedLevels.includes(number))).map(chapter => chapter.id);
            const tutorialsCompleted = [...new Set([...currentProgress.tutorialsCompleted, ...stateProgress.tutorialsCompleted])];
            let unlockedLevel = 1;
            while (completedLevels.includes(unlockedLevel) && unlockedLevel < config.levels.length) unlockedLevel += 1;
            next[field] = {
                ...currentProgress,
                ...stateProgress,
                completedLevels,
                completedChapters,
                tutorialsCompleted,
                unlockedLevel,
                tutorialCompleted: currentProgress.tutorialCompleted || stateProgress.tutorialCompleted || completedLevels.includes(1)
            };
        }
        if (!writeTimeCounter) {
            for (const key of ['lastCountAt', 'counterLease']) {
                if (Object.hasOwn(current, key)) next[key] = current[key];
                else delete next[key];
            }
        } else if (Object.hasOwn(current, 'selectedTrack')) {
            next.selectedTrack = current.selectedTrack;
        }
        return writeStoredRoot(next, previousRaw);
    } catch { return false; /* storage may be unavailable */ }
}

export function loadLevelWorkspace(track, levelNumber) {
    if (!WORKSPACE_TRACKS.includes(track)) return null;
    const levelKey = String(Number(levelNumber));
    const snapshot = loadGameState().workspaceByTrack[track].levels[levelKey];
    if (!snapshot) return null;
    try { return JSON.parse(JSON.stringify(snapshot)); } catch { return null; }
}

export function saveLevelWorkspace(track, levelNumber, snapshot) {
    if (!WORKSPACE_TRACKS.includes(track) || !Number.isInteger(Number(levelNumber)) || Number(levelNumber) < 1 || !isRecord(snapshot)) return false;
    let safeSnapshot;
    try { safeSnapshot = JSON.parse(JSON.stringify(snapshot)); } catch { return false; }
    const state = loadGameState();
    const levelKey = String(Number(levelNumber));
    const previous = state.workspaceByTrack[track].levels[levelKey];
    if (JSON.stringify(previous) === JSON.stringify(safeSnapshot)) return true;
    state.workspaceByTrack[track].levels[levelKey] = safeSnapshot;
    return saveGameState(state);
}

export function setCurrentLevel(number, track = 'logic') {
    const state = loadGameState();
    const config = TRACKS[track] || TRACKS.logic;
    if (!config.levels.length) return false;
    state[config.field].currentLevel = Math.max(1, Math.min(config.levels.length, Number(number) || 1));
    return saveGameState(state);
}

export function completeLevel(number, tutorialId = null, track = 'logic') {
    const state = loadGameState();
    const config = TRACKS[track] || TRACKS.logic;
    if (!config.levels.length) return state;
    const progress = state[config.field];
    if (!progress.completedLevels.includes(number)) progress.completedLevels.push(number);
    progress.completedLevels.sort((a, b) => a - b);
    progress.currentLevel = Math.min(config.levels.length, number + 1);
    if (tutorialId && !progress.tutorialsCompleted.includes(tutorialId)) progress.tutorialsCompleted.push(tutorialId);
    if (number === 1) progress.tutorialCompleted = true;
    saveGameState(state);
    return loadGameState();
}

export function startCountPlayedTime() {
    const owner = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const tick = () => {
        const now = Date.now();
        const state = loadGameState();
        const lease = state.counterLease;
        if (document.hidden) {
            if (lease?.owner === owner) {
                state.lastCountAt = now;
                state.counterLease = null;
                saveGameState(state, { writeTimeCounter: true });
            }
            return;
        }
        if (lease && lease.owner !== owner && lease.expiresAt > now) return;
        state.counterLease = { owner, expiresAt: now + 12000 };
        state.lastCountAt = Number(state.lastCountAt) || now;
        const elapsedMinutes = Math.floor((now - state.lastCountAt) / 60000);
        if (elapsedMinutes > 0) {
            state.minutesPlayed += elapsedMinutes;
            state.lastCountAt += elapsedMinutes * 60000;
        }
        saveGameState(state, { writeTimeCounter: true });
    };
    setInterval(tick, 5000);
    document.addEventListener('visibilitychange', tick);
}
