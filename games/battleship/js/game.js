

import { auth, firebaseReady } from "../../../js/config/firebase-config.js";
import { updateRoom, listenToRoomChanges, deleteRoom } from "../../../js/firebaseWrk.js";
import { toggleSound, getSoundEnabled } from "../../../js/utils/audio.js";

const GRID_SIZE = 10;
const TOTAL_BOAT_CELLS = 17;
const PLACEMENT_DURATION = 180;

const SHIPS = [
    { id: 1, len: 5, name: 'Porte-avions' },
    { id: 2, len: 4, name: 'Croiseur' },
    { id: 3, len: 3, name: 'Destroyer' },
    { id: 4, len: 3, name: 'Sous-marin' },
    { id: 5, len: 2, name: 'Torpilleur' }
];

let myGrid = makeEmptyGrid();
let targetGrid = makeEmptyGrid();

let myHitsDone = 0;
let opponentHitsDone = 0;
let mySunkCount = 0;

let gamePhase = 'waiting';
let isLocal = false, localMyFleet = null, localEnemyFleet = null, localMyShots = null, localEnemyShots = null, localAiTargets = [];
let isGameOver = false;
let isMyTurn = false;
let myReadyState = false;

let roomID = null;
let myUid = null;
let opponentUid = null;
let lastRoomData = null;
let roomReceivedOnce = false;

let unplacedShips = [];
let drag = null;
let placementInterval = null;
let hasUserInteracted = false;

let rematchStarted = false;
let isPaused = false;
let leaving = false;

const gridBateauxEl = document.getElementById('gridBateaux');
const gridBateauxGame = document.getElementById('gridBateauxGame');
const gridCibles = document.getElementById('gridCibles');

const myHitsEl = document.getElementById('myHits');
const opponentHitsEl = document.getElementById('opponentHits');
const turnPill = document.getElementById('turnIndicator');
const myHudArea = document.getElementById('myHudArea');
const opponentHudArea = document.getElementById('opponentHudArea');
const opponentNameEl = document.getElementById('opponentName');
const myNameEl = document.getElementById('myNameEl');

const myMissesStat = document.getElementById('myMissesStat');
const myHitsTakenStat = document.getElementById('myHitsTakenStat');

const placementOverlay = document.getElementById('placementOverlay');
const placementTimerEl = document.getElementById('placementTimer');
const finalHitsEl = document.getElementById('finalHits');
const readyActionBtn = document.getElementById('readyActionBtn');

const gameArea = document.getElementById('gameArea');
const gameBoard3d = document.getElementById('gameBoard3d');
const shipyardEl = document.getElementById('shipyard');
const ciblesSubtitle = document.getElementById('ciblesSubtitle');

const shotPopup = document.getElementById('shotPopup');
const shotIcon = document.getElementById('shotIcon');
const shotTitle = document.getElementById('shotTitle');
const shotCoord = document.getElementById('shotCoord');

const attackPopup = document.getElementById('attackPopup');
const attackMsg = document.getElementById('attackMsg');

const gameOverOverlay = document.getElementById('gameOverOverlay');
const endEmoji = document.getElementById('endEmoji');
const endTitle = document.getElementById('endTitle');
const finalScoreEl = document.getElementById('finalScore');

const retryBtn = document.getElementById('retryBtn');
const menuBtn = document.getElementById('menuBtn');

const waitingOverlay = document.getElementById('waitingOverlay');

const rulesBtn = document.getElementById('rulesBtn');
const rulesOverlay = document.getElementById('rulesOverlay');
const rulesClose = document.getElementById('rulesClose');

const backBtn = document.getElementById('backBtn');
const pauseBtn = document.getElementById('pauseBtn');
const pauseOverlay = document.getElementById('pauseOverlay');
const resumeBtn = document.getElementById('resumeBtn');
const pauseMenuBtn = document.getElementById('pauseMenuBtn');
const soundToggle = document.getElementById('soundToggle');

function makeEmptyGrid() {
    return Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(0));
}

function toCoord(r, c) {
    return String.fromCharCode(65 + r) + (c + 1);
}

function vibrate(pattern) {
    if (hasUserInteracted && navigator.vibrate) {
        try {
            navigator.vibrate(pattern);
        } catch (e) { }
    }
}

let _audioCtx = null;
function getAudioCtx() {
    hasUserInteracted = true;
    if (!_audioCtx) _audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (_audioCtx.state === "suspended") _audioCtx.resume();
    return _audioCtx;
}

window.addEventListener('click', () => { hasUserInteracted = true; }, { once: true });
window.addEventListener('touchstart', () => { hasUserInteracted = true; }, { once: true });

function masterOut(ctx, gainValue = 1.8) {
    const g = ctx.createGain();
    g.gain.value = gainValue;
    g.connect(ctx.destination);
    return g;
}

function playSound(type, shipLen = 3) {
    if (!getSoundEnabled()) return;
    const ctx = getAudioCtx();
    const now = ctx.currentTime;

    if (type === "miss") {
        const out = masterOut(ctx, 2.2);

        const thud = ctx.createOscillator();
        const thudGain = ctx.createGain();
        thud.type = "sine";
        thud.frequency.setValueAtTime(90, now);
        thud.frequency.exponentialRampToValueAtTime(30, now + 0.12);
        thudGain.gain.setValueAtTime(0.9, now);
        thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        thud.connect(thudGain); thudGain.connect(out);
        thud.start(now); thud.stop(now + 0.15);

        const bufSize = ctx.sampleRate * 0.55;
        const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < bufSize; i++) d[i] = Math.random() * 2 - 1;

        const splashSrc = ctx.createBufferSource();
        splashSrc.buffer = buf;

        const hp = ctx.createBiquadFilter();
        hp.type = "highpass"; hp.frequency.value = 600;

        const bp = ctx.createBiquadFilter();
        bp.type = "bandpass"; bp.frequency.value = 2200; bp.Q.value = 0.7;

        const splashGain = ctx.createGain();
        splashGain.gain.setValueAtTime(0, now);
        splashGain.gain.linearRampToValueAtTime(0.65, now + 0.04);
        splashGain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);

        splashSrc.connect(hp); hp.connect(bp); bp.connect(splashGain); splashGain.connect(out);
        splashSrc.start(now); splashSrc.stop(now + 0.55);

        const glug = ctx.createOscillator();
        const glugMod = ctx.createOscillator();
        const glugModGain = ctx.createGain();
        const glugGain = ctx.createGain();

        glug.type = "sine";
        glug.frequency.setValueAtTime(520, now + 0.06);
        glug.frequency.exponentialRampToValueAtTime(160, now + 0.25);

        glugMod.type = "sine"; glugMod.frequency.value = 18;
        glugModGain.gain.value = 60;
        glugMod.connect(glugModGain); glugModGain.connect(glug.frequency);

        glugGain.gain.setValueAtTime(0, now + 0.06);
        glugGain.gain.linearRampToValueAtTime(0.55, now + 0.09);
        glugGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

        glug.connect(glugGain); glugGain.connect(out);
        glugMod.start(now); glugMod.stop(now + 0.35);
        glug.start(now + 0.06); glug.stop(now + 0.3);
    }

    else if (type === "hit") {
        const out = masterOut(ctx, 2.5);

        const cannon = ctx.createOscillator();
        const cannonGain = ctx.createGain();
        cannon.type = "sine";
        cannon.frequency.setValueAtTime(55, now);
        cannon.frequency.exponentialRampToValueAtTime(25, now + 0.4);
        cannonGain.gain.setValueAtTime(1.0, now);
        cannonGain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
        cannon.connect(cannonGain); cannonGain.connect(out);
        cannon.start(now); cannon.stop(now + 0.45);

        const expBuf = ctx.createBuffer(1, ctx.sampleRate * 0.8, ctx.sampleRate);
        const expData = expBuf.getChannelData(0);
        for (let i = 0; i < expData.length; i++) expData[i] = Math.random() * 2 - 1;
        const expSrc = ctx.createBufferSource();
        expSrc.buffer = expBuf;

        const lp = ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.setValueAtTime(300, now);
        lp.frequency.exponentialRampToValueAtTime(2500, now + 0.03);
        lp.frequency.exponentialRampToValueAtTime(200, now + 0.6);

        const expGain = ctx.createGain();
        expGain.gain.setValueAtTime(0.85, now);
        expGain.gain.exponentialRampToValueAtTime(0.001, now + 0.75);

        expSrc.connect(lp); lp.connect(expGain); expGain.connect(out);
        expSrc.start(now); expSrc.stop(now + 0.8);

        const clang = ctx.createOscillator();
        const clangGain = ctx.createGain();
        clang.type = "sawtooth";
        clang.frequency.setValueAtTime(180, now);
        clang.frequency.exponentialRampToValueAtTime(45, now + 0.08);
        clangGain.gain.setValueAtTime(0.45, now);
        clangGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

        const ws = ctx.createWaveShaper();
        const curve = new Float32Array(256);
        for (let i = 0; i < 256; i++) {
            const x = (i * 2) / 256 - 1;
            curve[i] = (Math.PI + 200) * x / (Math.PI + 200 * Math.abs(x));
        }
        ws.curve = curve;

        clang.connect(ws); ws.connect(clangGain); clangGain.connect(out);
        clang.start(now); clang.stop(now + 0.12);

        const crackBuf = ctx.createBuffer(1, ctx.sampleRate * 0.4, ctx.sampleRate);
        const crackData = crackBuf.getChannelData(0);
        for (let i = 0; i < crackData.length; i++) {

            crackData[i] = Math.random() < 0.05 ? (Math.random() * 2 - 1) * 0.9 : 0;
        }
        const crackSrc = ctx.createBufferSource();
        crackSrc.buffer = crackBuf;

        const crackHp = ctx.createBiquadFilter();
        crackHp.type = "highpass"; crackHp.frequency.value = 3000;

        const crackGain = ctx.createGain();
        crackGain.gain.setValueAtTime(0.5, now + 0.05);
        crackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

        crackSrc.connect(crackHp); crackHp.connect(crackGain); crackGain.connect(out);
        crackSrc.start(now + 0.02); crackSrc.stop(now + 0.45);
    }

    else if (type === "sunk" || type === "sinking") {
        const hits = (shipLen && shipLen > 0) ? shipLen : 3;
        const gap = 0.22;

        for (let i = 0; i < hits; i++) {
            const t = now + i * gap;
            const out = masterOut(ctx, i === 0 ? 2.5 : 2.0);

            const cannon = ctx.createOscillator(), cannonGain = ctx.createGain();
            cannon.type = "sine";
            cannon.frequency.setValueAtTime(50 - i * 4, t);
            cannon.frequency.exponentialRampToValueAtTime(22, t + 0.35);
            cannonGain.gain.setValueAtTime(0.85, t);
            cannonGain.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
            cannon.connect(cannonGain); cannonGain.connect(out);
            cannon.start(t); cannon.stop(t + 0.4);

            const expBuf = ctx.createBuffer(1, ctx.sampleRate * 0.6, ctx.sampleRate);
            const expData = expBuf.getChannelData(0);
            for (let j = 0; j < expData.length; j++) expData[j] = Math.random() * 2 - 1;
            const expSrc = ctx.createBufferSource(); expSrc.buffer = expBuf;
            const lp = ctx.createBiquadFilter(); lp.type = "lowpass";
            lp.frequency.setValueAtTime(280, t);
            lp.frequency.exponentialRampToValueAtTime(2200, t + 0.025);
            lp.frequency.exponentialRampToValueAtTime(180, t + 0.5);
            const expGain = ctx.createGain();
            expGain.gain.setValueAtTime(0.7, t);
            expGain.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
            expSrc.connect(lp); lp.connect(expGain); expGain.connect(out);
            expSrc.start(t); expSrc.stop(t + 0.62);

            const clang = ctx.createOscillator(), clangGain = ctx.createGain();
            clang.type = "sawtooth";
            clang.frequency.setValueAtTime(160 - i * 15, t);
            clang.frequency.exponentialRampToValueAtTime(40, t + 0.07);
            clangGain.gain.setValueAtTime(0.35, t);
            clangGain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
            const ws = ctx.createWaveShaper();
            const curve = new Float32Array(256);
            for (let j = 0; j < 256; j++) {
                const x = (j * 2) / 256 - 1;
                curve[j] = (Math.PI + 200) * x / (Math.PI + 200 * Math.abs(x));
            }
            ws.curve = curve;
            clang.connect(ws); ws.connect(clangGain); clangGain.connect(out);
            clang.start(t); clang.stop(t + 0.1);
        }
    }
}

let shotPopupTimeout = null;

function showShotPopup(type, r, c, sunkShipId = null) {
    const coord = toCoord(r, c);
    shotPopup.className = 'shot-popup';

    if (type === 'sunk') {
        const shipName = getSunkShipName(r, c);
        shotIcon.textContent = '🔥';
        shotTitle.textContent = `Coulé ! ${shipName ? '– ' + shipName : ''}`;
        shotCoord.textContent = coord;
        shotPopup.classList.add('type-sunk');
        const shipId = sunkShipId ?? lastRoomData?.grids?.[opponentUid]?.[r]?.[c];
        const shipLen = SHIPS.find(s => s.id === shipId)?.len ?? 3;
        playSound('sunk', shipLen);
        vibrate([50, 50, 200]);
    } else if (type === 'hit') {
        shotIcon.textContent = '💥';
        shotTitle.textContent = 'Touché !';
        shotCoord.textContent = coord;
        shotPopup.classList.add('type-hit');
        playSound('hit');
        vibrate([50, 30, 100]);
    } else {
        shotIcon.textContent = '💧';
        shotTitle.textContent = 'Raté !';
        shotCoord.textContent = coord;
        shotPopup.classList.add('type-miss');
        playSound('miss');
        vibrate(40);
    }

    shotPopup.classList.add('show');
    if (shotPopupTimeout) clearTimeout(shotPopupTimeout);
    shotPopupTimeout = setTimeout(() => { shotPopup.classList.remove('show'); }, 2400);
}

let attackPopupTimeout = null;

function showAttackPopup(r, c, result) {
    const coord = toCoord(r, c);
    const emoji = result === 'sunk' ? '🔥' : result === 'hit' ? '💥' : '💧';
    attackMsg.textContent = `${emoji} ${opponentNameEl.textContent} en ${coord} !`;
    attackPopup.classList.add('show');
    if (result === 'sunk') {
        const shipId = lastRoomData?.grids?.[myUid]?.[r]?.[c];
        const shipLen = SHIPS.find(s => s.id === shipId)?.len ?? 3;
        playSound('sunk', shipLen);
    } else {
        playSound(result);
    }
    if (attackPopupTimeout) clearTimeout(attackPopupTimeout);
    attackPopupTimeout = setTimeout(() => { attackPopup.classList.remove('show'); }, 2800);
}

function getSunkShipName(r, c) {
    const id = lastRoomData?.grids?.[myUid]?.[r]?.[c];
    if (!id) return '';
    return SHIPS.find(s => s.id === id)?.name || '';
}

function setRules(value) {
    if (value && (isPaused || isGameOver)) return;
    rulesOverlay.classList.toggle('open', value);
}

function setPaused(value) {
    isPaused = value;
    pauseOverlay.classList.toggle('open', value);
}

function togglePause() {
    if (isGameOver || rulesOverlay.classList.contains('open')) return;
    setPaused(!isPaused);
}

async function leaveRoom() {
    if (leaving) return;
    leaving = true;
    try {
        if (roomID) await deleteRoom(roomID);
    } catch (e) { }
    window.location.href = './index.html';
}

function setupRules() {
    rulesBtn.addEventListener('click', () => setRules(true));
    rulesClose.addEventListener('click', () => setRules(false));
    rulesOverlay.addEventListener('click', (e) => {
        if (e.target === rulesOverlay) setRules(false);
    });
}

function setupMultiplayer() {
    listenToRoomChanges(roomID, (room) => {
        if (leaving) return;
        if (!room) {
            if (!roomReceivedOnce) return;
            if (!isGameOver) {
                alert("La salle a été fermée.");
                window.location.href = 'index.html';
            }
            return;
        }
        roomReceivedOnce = true;
        lastRoomData = room;

        const pIds = Object.keys(room.players || {});
        opponentUid = pIds.find(id => id !== myUid);

        if (opponentUid && room.players[opponentUid]) {
            opponentNameEl.textContent = room.players[opponentUid].name || 'Adversaire';
        }

        if (room.state === 'playing' || room.state === 'placement') {
            waitingOverlay.style.display = 'none';
        }

        const blockIfGameOver = isGameOver && room.state !== 'finished' && room.state !== 'placement';
        if (blockIfGameOver) return;

        if (room.leaderId === myUid && opponentUid && pIds.length >= 2 &&
            (!room.state || room.state === 'waiting')) {
            updateRoom(roomID, {
                state: 'placement',
                placementStartTime: Date.now(),
                readyStatus: {}
            });
            return;
        }

        if (room.state === 'placement') {
            if (isGameOver) {
                resetForRematch(room);
                return;
            }
            if (gamePhase !== 'placement') {
                gamePhase = 'placement';
                startPlacementPhase(room.placementStartTime);
            }

            if (room.leaderId === myUid &&
                room.readyStatus?.[myUid] && opponentUid && room.readyStatus?.[opponentUid]) {
                updateRoom(roomID, { state: 'playing', currentTurn: myUid });
            }
            return;
        }

        if (room.state === 'playing') {
            if (gamePhase !== 'playing') {
                gamePhase = 'playing';
                endPlacementPhase();
            }

            if (room.currentTurn) {
                const wasMyTurn = isMyTurn;
                isMyTurn = (room.currentTurn === myUid);

                if (isMyTurn) {
                    gameBoard3d.classList.add('view-shooting');
                } else {
                    gameBoard3d.classList.remove('view-shooting');
                }

                if (isMyTurn && !wasMyTurn) {
                    turnPill.textContent = "À TOI DE JOUER !";
                    turnPill.className = "turn-pill my-turn";
                    vibrate(100);
                } else if (!isMyTurn) {
                    turnPill.textContent = "ATTENTE ADVERSAIRE...";
                    turnPill.className = "turn-pill opponent-turn";
                }

                if (isMyTurn && !wasMyTurn && room.grids && room.shots) {
                    detectLastEnemyShot(room);
                }

                updateTurnUI();
                syncGridsFromFirebase(room);
            }
            checkWinCondition();
        }

        if (room.state === 'finished') {
            const won = room.winner === myUid;
            triggerGameOver(won);

            const iWant = room.rematch?.[myUid];
            const opponentWants = opponentUid && room.rematch?.[opponentUid];

            if (opponentWants && !iWant) {

                retryBtn.textContent = 'Accepter la revanche !';
                retryBtn.disabled = false;
            } else if (iWant && !opponentWants) {
                retryBtn.textContent = 'En attente…';
                retryBtn.disabled = true;
            }

            if (iWant && opponentWants && room.leaderId === myUid) {
                startRematch();
            }
            return;
        }
    });
}

function detectLastEnemyShot(room) {
    if (!room.shots || !opponentUid || !room.grids) return;
    const enemyShots = room.shots[opponentUid];
    const myFleet = room.grids[myUid];
    if (!enemyShots || !myFleet) return;

    const prevShots = lastRoomData?.shots?.[opponentUid];

    for (let r = 0; r < GRID_SIZE; r++) {
        for (let c = 0; c < GRID_SIZE; c++) {
            const nowShot = enemyShots[r][c];
            const prevShot = prevShots ? prevShots[r][c] : 0;
            if (nowShot && !prevShot) {

                const isHit = myFleet[r][c] >= 1 && myFleet[r][c] <= 5;
                const shipId = myFleet[r][c];
                const isSunk = isHit && isShipSunk(shipId, myFleet, enemyShots);
                showAttackPopup(r, c, isSunk ? 'sunk' : isHit ? 'hit' : 'miss');
                return;
            }
        }
    }
}

function isShipSunk(shipId, fleet, shots) {
    for (let r = 0; r < GRID_SIZE; r++) {
        for (let c = 0; c < GRID_SIZE; c++) {
            if (fleet[r][c] === shipId && !shots[r][c]) return false;
        }
    }
    return true;
}

function isShipSunkInTarget(shipId, enemyFleet, myShots) {
    for (let r = 0; r < GRID_SIZE; r++) {
        for (let c = 0; c < GRID_SIZE; c++) {
            if (enemyFleet[r][c] === shipId && !myShots[r][c]) return false;
        }
    }
    return true;
}

function startPlacementPhase(startTimeServer) {

    if (myReadyState) return;


    gamePhase = 'placement'
    placementOverlay.style.display = 'flex';
    gameArea.style.display = 'none';
    waitingOverlay.style.display = 'none';

    unplacedShips = SHIPS.map(s => ({ ...s, orientation: 'h' }));
    myGrid = makeEmptyGrid();
    buildPlacementGrid();
    renderShipyard();
    computeCellSize();

    const startTime = (typeof startTimeServer === 'number' && startTimeServer > 0)
        ? startTimeServer
        : Date.now();

    if (placementInterval) clearInterval(placementInterval);

    placementInterval = setInterval(() => {
        if (myReadyState) { clearInterval(placementInterval); return; }

        const elapsed = Math.floor((Date.now() - startTime) / 1000);
        const timeLeft = PLACEMENT_DURATION - elapsed;

        if (timeLeft <= 0) {
            placementTimerEl.textContent = "00:00";
            clearInterval(placementInterval);
            autoPlaceRemainingBoats();
            confirmReady();
        } else {
            const m = String(Math.floor(timeLeft / 60)).padStart(2, '0');
            const s = String(timeLeft % 60).padStart(2, '0');
            placementTimerEl.textContent = `${m}:${s}`;
            placementTimerEl.classList.toggle('urgent', timeLeft <= 30);
        }
    }, 1000);
}

function endPlacementPhase() {
    if (placementInterval) clearInterval(placementInterval);
    placementOverlay.style.display = 'none';
    gameArea.style.display = 'flex';
    buildGameGrids();
    computeCellSize();
}

function generateRandomFleet() {
    const grid = makeEmptyGrid();
    for (const s of SHIPS) {
        let placed = false, attempts = 0;
        while (!placed && attempts < 500) {
            attempts++;
            const r = Math.floor(Math.random() * GRID_SIZE);
            const c = Math.floor(Math.random() * GRID_SIZE);
            const orient = Math.random() > .5 ? 'h' : 'v';
            let ok = true;
            for (let i = 0; i < s.len; i++) {
                const rr = orient === 'v' ? r + i : r, cc = orient === 'h' ? c + i : c;
                if (rr >= GRID_SIZE || cc >= GRID_SIZE || grid[rr][cc] !== 0) { ok = false; break; }
            }
            if (ok) {
                for (let i = 0; i < s.len; i++) {
                    const rr = orient === 'v' ? r + i : r, cc = orient === 'h' ? c + i : c;
                    grid[rr][cc] = s.id;
                }
                placed = true;
            }
        }
    }
    return grid;
}

function confirmReady() {
    if (myReadyState) return;
    myReadyState = true;
    if (placementInterval) clearInterval(placementInterval);

    if (isLocal) {
        localMyFleet = myGrid.map(row => row.slice());
        localEnemyFleet = generateRandomFleet();
        localMyShots = makeEmptyGrid();
        localEnemyShots = makeEmptyGrid();
        localAiTargets = [];
        endPlacementPhase();
        gamePhase = 'playing';
        isMyTurn = true;
        syncGrids(localMyFleet, localEnemyShots, localEnemyFleet, localMyShots);
        updateTurnUI();
        return;
    }

    readyActionBtn.disabled = true;
    readyActionBtn.textContent = "En attente de l'adversaire…";
    readyActionBtn.classList.add('is-ready');

    updateRoom(roomID, {
        [`readyStatus/${myUid}`]: true,
        [`grids/${myUid}`]: myGrid,
        [`shots/${myUid}`]: makeEmptyGrid()
    });
}

function autoPlaceRemainingBoats() {
    const toPlace = [...unplacedShips];
    unplacedShips = [];
    toPlace.forEach(ship => {
        let placed = false;
        let attempts = 0;
        while (!placed && attempts < 500) {
            attempts++;
            const r = Math.floor(Math.random() * GRID_SIZE);
            const c = Math.floor(Math.random() * GRID_SIZE);
            ship.orientation = Math.random() > .5 ? 'h' : 'v';
            if (canPlace(r, c, ship)) {
                for (let i = 0; i < ship.len; i++) {
                    const rr = ship.orientation === 'v' ? r + i : r;
                    const cc = ship.orientation === 'h' ? c + i : c;
                    myGrid[rr][cc] = ship.id;
                }
                placed = true;
            }
        }
    });
    renderShipyard();
    renderPlacementGrid();
}

function shootAt(r, c) {
    if (gamePhase !== 'playing' || !isMyTurn || isGameOver) return;
    if (targetGrid[r][c] !== 0) return;

    gridCibles.classList.add('locked');

    const myShots = isLocal
        ? localMyShots
        : JSON.parse(JSON.stringify(lastRoomData.shots?.[myUid] || makeEmptyGrid()));
    myShots[r][c] = 1;

    const enemyFleet = isLocal ? localEnemyFleet : lastRoomData.grids[opponentUid];
    const cellVal = enemyFleet?.[r]?.[c] ?? 0;
    const isHit = cellVal >= 1 && cellVal <= 5;
    const shipId = cellVal;

    targetGrid[r][c] = isHit ? 2 : 1;
    renderGameGrids();

    const isSunk = isHit && isShipSunkInTarget(shipId, enemyFleet, myShots);
    if (isSunk) {
        markSunk(shipId, enemyFleet, 'cibles');
        mySunkCount++;
    }

    showShotPopup(isSunk ? 'sunk' : isHit ? 'hit' : 'miss', r, c, isSunk ? shipId : null);

    setTimeout(() => {
        gameBoard3d.classList.remove('view-shooting');
        if (isLocal) {
            syncGrids(localMyFleet, localEnemyShots, localEnemyFleet, localMyShots);
            if (myHitsDone >= TOTAL_BOAT_CELLS) { triggerGameOver(true); return; }
            isMyTurn = false;
            updateTurnUI();
            setTimeout(localAiTurn, 850);
            return;
        }
        setTimeout(() => {
            updateRoom(roomID, {
                [`shots/${myUid}`]: myShots,
                currentTurn: opponentUid
            });
        }, 400);
    }, 1800);
}

function pickSmartAiShot() {
    const inBounds = (r, c) => r >= 0 && r < GRID_SIZE && c >= 0 && c < GRID_SIZE;
    const isSunkCell = (r, c) => {
        const id = localMyFleet[r][c];
        return id >= 1 && id <= 5 && localEnemyShots[r][c] && isShipSunkInTarget(id, localMyFleet, localEnemyShots);
    };
    const activeHits = [];
    for (let r = 0; r < GRID_SIZE; r++) {
        for (let c = 0; c < GRID_SIZE; c++) {
            const id = localMyFleet[r][c];
            if (localEnemyShots[r][c] && id >= 1 && id <= 5 && !isSunkCell(r, c)) {
                activeHits.push([r, c]);
            }
        }
    }

    if (activeHits.length) {
        // Prioriser l'axe si 2+ touches actives sont alignées
        const hitSet = new Set(activeHits.map(([r, c]) => `${r},${c}`));
        const lineCands = [];
        for (const [r, c] of activeHits) {
            for (const [dr, dc] of [[0, 1], [1, 0]]) {
                if (hitSet.has(`${r + dr},${c + dc}`)) {
                    let nr = r - dr, nc = c - dc;
                    if (inBounds(nr, nc) && !localEnemyShots[nr][nc]) lineCands.push([nr, nc]);
                    let pr = r + dr, pc = c + dc;
                    while (hitSet.has(`${pr},${pc}`)) { pr += dr; pc += dc; }
                    if (inBounds(pr, pc) && !localEnemyShots[pr][pc]) lineCands.push([pr, pc]);
                }
            }
        }
        if (lineCands.length) return lineCands[Math.floor(Math.random() * lineCands.length)];

        // Sinon, voisins orthogonaux des touches actives
        const adj = [];
        for (const [r, c] of activeHits) {
            for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
                const nr = r + dr, nc = c + dc;
                if (inBounds(nr, nc) && !localEnemyShots[nr][nc]) adj.push([nr, nc]);
            }
        }
        if (adj.length) return adj[Math.floor(Math.random() * adj.length)];
    }

    // Chasse en damier (parité 2) en évitant les cases isolées sans espace libre
    const parity = [], fallback = [];
    for (let r = 0; r < GRID_SIZE; r++) {
        for (let c = 0; c < GRID_SIZE; c++) {
            if (localEnemyShots[r][c]) continue;
            const hasRoom = [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([dr, dc]) =>
                inBounds(r + dr, c + dc) && !localEnemyShots[r + dr][c + dc]
            );
            if ((r + c) % 2 === 0 && hasRoom) parity.push([r, c]);
            else fallback.push([r, c]);
        }
    }
    const pool = parity.length ? parity : fallback;
    return pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
}

function localAiTurn() {
    if (isGameOver || gamePhase !== 'playing') return;
    const shot = pickSmartAiShot();
    if (!shot) return;
    const [r, c] = shot;
    localEnemyShots[r][c] = 1;
    const cellVal = localMyFleet[r][c];
    const isHit = cellVal >= 1 && cellVal <= 5;
    const isSunk = isHit && isShipSunkInTarget(cellVal, localMyFleet, localEnemyShots);
    showAttackPopup(r, c, isSunk ? 'sunk' : isHit ? 'hit' : 'miss');
    syncGrids(localMyFleet, localEnemyShots, localEnemyFleet, localMyShots);
    if (opponentHitsDone >= TOTAL_BOAT_CELLS) {
        setTimeout(() => triggerGameOver(false), 700);
        return;
    }
    setTimeout(() => {
        if (isGameOver) return;
        isMyTurn = true;
        updateTurnUI();
    }, 700);
}

function checkWinCondition() {
    if (myHitsDone >= TOTAL_BOAT_CELLS) {
        updateRoom(roomID, { state: 'finished', winner: myUid });
    } else if (opponentHitsDone >= TOTAL_BOAT_CELLS) {
        updateRoom(roomID, { state: 'finished', winner: opponentUid });
    }
}

function syncGridsFromFirebase(room) {
    if (!room.grids || !room.shots) return;
    syncGrids(
        room.grids[myUid] || makeEmptyGrid(),
        room.shots[opponentUid] || makeEmptyGrid(),
        room.grids[opponentUid] || makeEmptyGrid(),
        room.shots[myUid] || makeEmptyGrid()
    );
}

function syncGrids(initialMyFleet, enemyShotsOnMe, initialEnemy, myShotsOnEnemy) {

    let missesOnMe = 0, hitsOnMe = 0, hitsOnEnemy = 0;

    for (let r = 0; r < GRID_SIZE; r++) {
        for (let c = 0; c < GRID_SIZE; c++) {

            let cell = initialMyFleet[r][c];
            const enemyShot = enemyShotsOnMe[r][c];
            if (enemyShot) {
                if (cell >= 1 && cell <= 5) { cell = 7; hitsOnMe++; }
                else { cell = 6; missesOnMe++; }
            }
            myGrid[r][c] = cell;

            let display = 0;
            const myShot = myShotsOnEnemy[r][c];
            if (myShot) {
                const ec = initialEnemy[r][c];
                if (ec >= 1 && ec <= 5) { display = 2; hitsOnEnemy++; }
                else { display = 1; }
            }
            targetGrid[r][c] = display;
        }
    }

    for (let shipId = 1; shipId <= 5; shipId++) {
        const myCells = [];
        const enemyCells = [];
        for (let r = 0; r < GRID_SIZE; r++) {
            for (let c = 0; c < GRID_SIZE; c++) {
                if (initialMyFleet[r][c] === shipId) myCells.push({ r, c });
                if (initialEnemy[r][c] === shipId) enemyCells.push({ r, c });
            }
        }

        if (myCells.length > 0 && myCells.every(({ r, c }) => myGrid[r][c] === 7)) {
            myCells.forEach(({ r, c }) => { myGrid[r][c] = 8; });
        }

        if (enemyCells.length > 0 && enemyCells.every(({ r, c }) => targetGrid[r][c] === 2)) {
            enemyCells.forEach(({ r, c }) => { targetGrid[r][c] = 3; });
        }
    }

    myMissesStat.textContent = missesOnMe;
    myHitsTakenStat.textContent = hitsOnMe;
    opponentHitsDone = hitsOnMe;
    myHitsDone = hitsOnEnemy;

    myHitsEl.innerHTML = `${hitsOnEnemy}<span>/17</span>`;
    opponentHitsEl.innerHTML = `${hitsOnMe}<span>/17</span>`;

    renderGameGrids();
}

function updateTurnUI() {
    if (isMyTurn) {
        turnPill.textContent = 'À TON TOUR !';
        turnPill.className = 'turn-pill my-turn';
        myHudArea.classList.add('active-turn');
        opponentHudArea.classList.remove('active-turn');
        ciblesSubtitle.textContent = 'Clique pour tirer !';
        gridCibles.classList.remove('locked');
        gameBoard3d.classList.add('view-shooting');
    } else {
        turnPill.textContent = 'TOUR ADVERSE';
        turnPill.className = 'turn-pill opponent-turn';
        myHudArea.classList.remove('active-turn');
        opponentHudArea.classList.add('active-turn');
        ciblesSubtitle.textContent = 'En attente du tir adverse…';
        gridCibles.classList.add('locked');
        gameBoard3d.classList.remove('view-shooting');
    }
}

function computeCellSize() {
    const hudH = 52;
    const availH = window.innerHeight - hudH - 20 - 80;
    const availW = window.innerWidth - 64;

    const cs = Math.min(
        Math.floor((availH / 1.75) / GRID_SIZE),
        Math.floor(availW / GRID_SIZE),
        32
    );
    const val = Math.max(cs, 24) + 'px';
    document.documentElement.style.setProperty('--cs', val);
}

function buildCells(gridEl, clickHandler) {
    gridEl.innerHTML = '';
    for (let r = 0; r < GRID_SIZE; r++) {
        for (let c = 0; c < GRID_SIZE; c++) {
            const cell = document.createElement('div');
            cell.className = 'cell';
            cell.dataset.r = r;
            cell.dataset.c = c;
            if (clickHandler) {
                cell.addEventListener('click', () => clickHandler(r, c));
                cell.addEventListener('touchend', (e) => { e.preventDefault(); clickHandler(r, c); }, { passive: false });
            }
            gridEl.appendChild(cell);
        }
    }
}

function buildPlacementGrid() {
    buildCells(gridBateauxEl, null);
    gridBateauxEl.removeEventListener('mousedown', pickupShip);
    gridBateauxEl.removeEventListener('touchstart', pickupShip);
    gridBateauxEl.addEventListener('mousedown', pickupShip);
    gridBateauxEl.addEventListener('touchstart', pickupShip, { passive: false });
}

function buildGameGrids() {
    buildCells(gridBateauxGame, null);
    buildCells(gridCibles, shootAt);
}

function renderPlacementGrid() {
    for (let r = 0; r < GRID_SIZE; r++) {
        for (let c = 0; c < GRID_SIZE; c++) {
            const cell = gridBateauxEl.querySelector(`.cell[data-r="${r}"][data-c="${c}"]`);
            if (!cell) continue;
            cell.className = 'cell';
            cell.style.backgroundColor = '';
            const v = myGrid[r][c];
            if (v >= 1 && v <= 5) cell.classList.add('boat');
        }
    }
}

function renderGameGrids() {
    for (let r = 0; r < GRID_SIZE; r++) {
        for (let c = 0; c < GRID_SIZE; c++) {

            const cb = gridBateauxGame?.querySelector(`.cell[data-r="${r}"][data-c="${c}"]`);
            if (cb) {
                cb.className = 'cell';
                const v = myGrid[r][c];
                if (v >= 1 && v <= 5) cb.classList.add('boat');
                else if (v === 6) cb.classList.add('miss');
                else if (v === 7) cb.classList.add('hit');
                else if (v === 8) cb.classList.add('hit', 'sunk');
            }

            const ct = gridCibles?.querySelector(`.cell[data-r="${r}"][data-c="${c}"]`);
            if (ct) {
                ct.className = 'cell';
                const v = targetGrid[r][c];
                if (v === 1) ct.classList.add('miss');
                else if (v === 2) ct.classList.add('hit');
                else if (v === 3) ct.classList.add('hit', 'sunk');
            }
        }
    }
}

function markSunk(shipId, fleet, gridType) {
    const gridEl = gridType === 'cibles' ? gridCibles : gridBateauxGame;
    for (let r = 0; r < GRID_SIZE; r++) {
        for (let c = 0; c < GRID_SIZE; c++) {
            if (fleet[r][c] === shipId) {
                if (gridType === 'cibles') targetGrid[r][c] = 4;
                const cell = gridEl?.querySelector(`.cell[data-r="${r}"][data-c="${c}"]`);
                if (cell) { cell.className = 'cell hit sunk'; }
            }
        }
    }
}

function triggerGameOver(won) {
    if (isGameOver) return;
    isGameOver = true;
    setPaused(false);
    if (won) import('../../../js/utils/dailyChallenge.js').then(m => m.checkDailyChallenge({ gameId: 'battleship', wins: 1 })).catch(() => { });

    endEmoji.textContent = won ? '🏆' : '💀';
    endTitle.textContent = won ? 'VICTOIRE !' : 'DÉFAITE…';
    finalScoreEl.textContent = `${mySunkCount}/5`;
    finalHitsEl.textContent = `${myHitsDone}/17`;
    gameOverOverlay.style.display = 'flex';

    vibrate(won ? [100, 50, 100, 50, 150] : [300]);
}

async function startRematch() {
    if (rematchStarted) return;
    rematchStarted = true;
    if (!roomID || lastRoomData?.leaderId !== myUid) return;
    await updateRoom(roomID, {
        state: 'placement',
        placementStartTime: Date.now(),
        readyStatus: {},
        grids: null,
        shots: null,
        currentTurn: null,
        rematch: null,
        winner: null
    });
}

function resetForRematch(room) {
    if (gamePhase === 'placement' && !isGameOver) return;

    rematchStarted = false;
    isGameOver = false;
    myReadyState = false;
    gamePhase = 'placement';
    myGrid = makeEmptyGrid();
    targetGrid = makeEmptyGrid();
    myHitsDone = 0;
    opponentHitsDone = 0;
    mySunkCount = 0;

    retryBtn.textContent = 'Demander Revanche';
    retryBtn.disabled = false;
    gameOverOverlay.style.display = 'none';
    gameBoard3d.classList.remove('view-shooting');
    startPlacementPhase(room.placementStartTime);
}

function renderShipyard() {
    shipyardEl.innerHTML = '';
    unplacedShips.forEach((ship, index) => {
        const slot = document.createElement('div');
        slot.className = 'ship-slot';
        const shipEl = createShipEl(ship, index);
        slot.appendChild(shipEl);
        shipyardEl.appendChild(slot);
    });

    readyActionBtn.disabled = unplacedShips.length > 0;
    if (unplacedShips.length === 0) {
        readyActionBtn.textContent = 'Je suis prêt !';
    } else {
        readyActionBtn.textContent = `${unplacedShips.length} bateau${unplacedShips.length > 1 ? 'x' : ''} restant${unplacedShips.length > 1 ? 's' : ''}`;
    }
}

function createShipEl(ship, index) {
    const shipEl = document.createElement('div');
    shipEl.className = 'ship';
    const cols = ship.orientation === 'h' ? ship.len : 1;
    const rows = ship.orientation === 'v' ? ship.len : 1;
    shipEl.style.display = 'grid';
    shipEl.style.gridTemplateColumns = `repeat(${cols}, var(--cs))`;
    shipEl.style.gridTemplateRows = `repeat(${rows}, var(--cs))`;
    shipEl.style.gap = '2px';
    for (let i = 0; i < ship.len; i++) {
        const b = document.createElement('div');
        b.className = 'ship-block';
        shipEl.appendChild(b);
    }
    attachDrag(shipEl, ship, index);
    return shipEl;
}

function getCellSize() {
    const cs = getComputedStyle(document.documentElement).getPropertyValue('--cs').trim();
    return parseInt(cs) || 30;
}

function getGridRect() {
    return gridBateauxEl.getBoundingClientRect();
}

function createGhost(ship) {
    const cs = getCellSize();
    const cols = ship.orientation === 'h' ? ship.len : 1;
    const rows = ship.orientation === 'v' ? ship.len : 1;
    const g = document.createElement('div');
    g.className = 'drag-ghost';
    g.style.display = 'grid';
    g.style.gridTemplateColumns = `repeat(${cols}, ${cs}px)`;
    g.style.gridTemplateRows = `repeat(${rows}, ${cs}px)`;
    g.style.gap = '2px';
    for (let i = 0; i < ship.len; i++) {
        const b = document.createElement('div');
        b.className = 'ship-block';
        g.appendChild(b);
    }
    document.body.appendChild(g);
    return g;
}

function snapToGrid(gx, gy, ship) {
    const rect = getGridRect();
    const w = rect.width / GRID_SIZE;
    const h = rect.height / GRID_SIZE;
    const cols = ship.orientation === 'h' ? ship.len : 1;
    const rows = ship.orientation === 'v' ? ship.len : 1;

    let lx = Math.max(0, Math.min(gx - rect.left, rect.width - cols * w));
    let ly = Math.max(0, Math.min(gy - rect.top, rect.height - rows * h));

    const c = Math.round(lx / w);
    const r = Math.round(ly / h);
    return { x: rect.left + c * w, y: rect.top + r * h, r, c };
}

function attachDrag(pieceEl, ship, index) {
    let grabX = 0, grabY = 0, active = false, hasMoved = false;
    const ptr = (e) => e.type.startsWith('touch') ? (e.touches[0] || e.changedTouches[0]) : e;

    const onStart = (e) => {
        if (gamePhase !== 'placement' || myReadyState) return;
        if (e.type === 'touchstart') e.preventDefault();
        const p = ptr(e);
        hasMoved = false;
        pieceEl.style.opacity = '0.5';
        const rect = pieceEl.getBoundingClientRect();
        const cols = ship.orientation === 'h' ? ship.len : 1;
        const rows = ship.orientation === 'v' ? ship.len : 1;
        const cs = getCellSize();
        grabX = ((p.clientX - rect.left) / rect.width) * (cols * cs);
        grabY = ((p.clientY - rect.top) / rect.height) * (rows * cs);
        active = true;
        drag = { ship, index, ghost: createGhost(ship), grabX, grabY };
        positionGhost(p.clientX, p.clientY);

        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onEnd);
        window.addEventListener('touchmove', onMove, { passive: false });
        window.addEventListener('touchend', onEnd, { passive: false });
    };

    const onMove = (e) => {
        if (!active || !drag) return;
        hasMoved = true;
        if (e.type === 'touchmove') e.preventDefault();
        const p = ptr(e);
        positionGhost(p.clientX, p.clientY);
        pieceEl.style.visibility = 'hidden';
    };

    const onEnd = (e) => {
        if (!active || !drag) return;
        if (e.type === 'touchend') e.preventDefault();
        const p = ptr(e);

        if (!hasMoved) {

            ship.orientation = ship.orientation === 'h' ? 'v' : 'h';
            renderShipyard();
            cleanupDrag();
            return;
        }

        const rect = getGridRect();
        const inGrid = p.clientX >= rect.left && p.clientX <= rect.right &&
            p.clientY >= rect.top && p.clientY <= rect.bottom;

        if (inGrid) {
            const { r, c } = snapToGrid(p.clientX - drag.grabX, p.clientY - drag.grabY, ship);
            const placed = tryPlace(r, c, ship, index);
            if (!placed) {
                pieceEl.style.opacity = '1';
                pieceEl.style.visibility = 'visible';
            }
        } else {
            pieceEl.style.opacity = '1';
            pieceEl.style.visibility = 'visible';
        }

        cleanupDrag();
    };

    function cleanupDrag() {
        if (drag?.ghost) drag.ghost.remove();
        drag = null;
        active = false;
        clearHighlight();

        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onEnd);
        window.removeEventListener('touchmove', onMove);
        window.removeEventListener('touchend', onEnd);
    }

    pieceEl.addEventListener('mousedown', onStart);
    pieceEl.addEventListener('touchstart', onStart, { passive: false });
}

function positionGhost(cx, cy) {
    if (!drag) return;
    const rect = getGridRect();
    const onGrid = cx >= rect.left && cx <= rect.right && cy >= rect.top && cy <= rect.bottom;

    if (onGrid) {
        const { x, y, r, c } = snapToGrid(cx - drag.grabX, cy - drag.grabY, drag.ship);
        drag.ghost.style.left = x + 'px';
        drag.ghost.style.top = y + 'px';
        highlightCells(r, c, drag.ship, canPlace(r, c, drag.ship));
    } else {
        drag.ghost.style.left = (cx - drag.grabX) + 'px';
        drag.ghost.style.top = (cy - drag.grabY) + 'px';
        clearHighlight();
    }
}

function clearHighlight() {
    gridBateauxEl.querySelectorAll('.cell[data-highlighted]').forEach(cell => {
        cell.classList.remove('conflict');
        if (!cell.classList.contains('boat')) cell.style.backgroundColor = '';
        delete cell.dataset.highlighted;
    });
}

function highlightCells(r, c, ship, valid) {
    clearHighlight();
    let hasOverlap = false;
    for (let i = 0; i < ship.len; i++) {
        const cr = ship.orientation === 'v' ? r + i : r;
        const cc = ship.orientation === 'h' ? c + i : c;
        if (cr >= 0 && cr < GRID_SIZE && cc >= 0 && cc < GRID_SIZE) {
            const cell = gridBateauxEl.querySelector(`.cell[data-r="${cr}"][data-c="${cc}"]`);
            if (cell) {
                if (myGrid[cr][cc] !== 0) {
                    cell.classList.add('conflict');
                    cell.dataset.highlighted = 'conflict';
                    hasOverlap = true;
                } else {
                    cell.style.backgroundColor = valid ? 'rgba(0,180,216,.3)' : 'rgba(239,71,111,.3)';
                    cell.dataset.highlighted = valid ? 'valid' : 'invalid';
                }
            }
        }
    }
    if (drag?.ghost) {
        drag.ghost.classList.toggle('invalid-ghost', !valid || hasOverlap);
    }
}

function canPlace(r, c, ship) {
    for (let i = 0; i < ship.len; i++) {
        const cr = ship.orientation === 'v' ? r + i : r;
        const cc = ship.orientation === 'h' ? c + i : c;
        if (cr < 0 || cr >= GRID_SIZE || cc < 0 || cc >= GRID_SIZE) return false;
        if (myGrid[cr][cc] !== 0) return false;
    }
    return true;
}

function tryPlace(r, c, ship, index) {
    if (!canPlace(r, c, ship)) return false;
    for (let i = 0; i < ship.len; i++) {
        const cr = ship.orientation === 'v' ? r + i : r;
        const cc = ship.orientation === 'h' ? c + i : c;
        myGrid[cr][cc] = ship.id;
    }
    unplacedShips.splice(index, 1);
    renderShipyard();
    renderPlacementGrid();
    return true;
}

function pickupShip(e) {
    if (gamePhase !== 'placement' || myReadyState) return;
    const cell = e.target.closest('.cell');
    if (!cell) return;
    const r = parseInt(cell.dataset.r);
    const c = parseInt(cell.dataset.c);
    const shipId = myGrid[r][c];
    if (shipId < 1 || shipId > 5) return;

    let orientation = 'h';
    if (r + 1 < GRID_SIZE && myGrid[r + 1][c] === shipId) orientation = 'v';
    else if (r - 1 >= 0 && myGrid[r - 1][c] === shipId) orientation = 'v';

    for (let rr = 0; rr < GRID_SIZE; rr++)
        for (let cc = 0; cc < GRID_SIZE; cc++)
            if (myGrid[rr][cc] === shipId) myGrid[rr][cc] = 0;

    const shipDef = SHIPS.find(s => s.id === shipId);
    unplacedShips.push({ ...shipDef, orientation });
    renderShipyard();
    renderPlacementGrid();
}

function setupEventListeners() {
    readyActionBtn?.addEventListener('click', confirmReady);

    retryBtn?.addEventListener('click', async () => {
        if (isLocal) {
            isGameOver = false;
            myReadyState = false;
            mySunkCount = 0;
            gameOverOverlay.style.display = 'none';
            readyActionBtn.disabled = false;
            readyActionBtn.classList.remove('is-ready');
            readyActionBtn.textContent = 'Prêt !';
            startPlacementPhase(Date.now());
            return;
        }
        retryBtn.disabled = true;
        retryBtn.textContent = 'En attente de l\'adversaire…';
        await updateRoom(roomID, { [`rematch/${myUid}`]: true });
    });

    menuBtn?.addEventListener('click', leaveRoom);
    pauseMenuBtn?.addEventListener('click', leaveRoom);
    backBtn?.addEventListener('click', (e) => { e.preventDefault(); leaveRoom(); });
    pauseBtn?.addEventListener('click', togglePause);
    resumeBtn?.addEventListener('click', () => setPaused(false));

    soundToggle?.classList.toggle('active', getSoundEnabled());
    soundToggle?.addEventListener('click', () => {
        soundToggle.classList.toggle('active', toggleSound());
    });

    document.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape') return;
        e.preventDefault();
        if (!e.repeat) togglePause();
    });

    window.addEventListener('resize', computeCellSize);
    setupRules();
}

async function init() {
    const p = new URLSearchParams(window.location.search);
    if (p.get('mode') === 'local') {
        isLocal = true;
        roomID = null;
        const savedName = localStorage.getItem('mg_player_name') || localStorage.getItem('battleship_playerName') || 'Moi';
        myNameEl.textContent = savedName.toUpperCase();
        opponentNameEl.textContent = 'IA';
        setupEventListeners();
        startPlacementPhase(Date.now());
        return;
    }

    await firebaseReady;

    const rawID = p.get('id');
    roomID = rawID ? `battleship_${rawID}` : null;
    myUid = auth?.currentUser?.uid;

    if (!roomID || !myUid) {
        window.location.href = 'index.html';
        return;
    }

    const savedName = localStorage.getItem('battleship_playerName') || 'Moi';
    myNameEl.textContent = savedName.toUpperCase();

    if (waitingOverlay) waitingOverlay.style.display = 'flex';
    if (gameArea) gameArea.style.display = 'none';
    if (placementOverlay) placementOverlay.style.display = 'none';

    setupEventListeners();
    setupMultiplayer();
}

init();
