import { playGameSound, startBpMusic, stopBpMusic, toggleBpMusic, toggleSound, getSoundEnabled, getMusicEnabled } from "../../../js/utils/audio.js";
import { firebaseReady } from "../../../js/config/firebase-config.js";
import { setFirebaseLeaderboard, getFirebaseLeaderboard, getFirebaseRecordData } from "../../../js/firebaseWrk.js";
import { checkRealConnection } from "../../../js/network.js";
import { checkDailyChallenge } from "../../../js/utils/dailyChallenge.js";
import * as Net from "./net.js";

const GRID_SIZE = 10;
const CELL_GAP = 3;
const MESSAGE_MAX = 50;

const BLOCK_COLORS = [
  "#FF7043",
  "#FFA726",
  "#FFEE58",
  "#66BB6A",
  "#26C6DA",
  "#42A5F5",
  "#AB47BC",
  "#EF5350",
  "#FF6090",
  "#FFCA28",
];

function rotateLayout(layout) {
  const rows = layout.length;
  const cols = layout[0].length;
  const out = Array.from({ length: cols }, () => Array(rows).fill(0));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      out[c][rows - 1 - r] = layout[r][c];
    }
  }
  return out;
}

function flipLayout(layout) {
  return layout.map((row) => [...row].reverse());
}

function getUniqueOrientations(baseLayout) {
  const variants = [];
  const seen = new Set();
  let current = baseLayout;
  for (let i = 0; i < 4; i++) {
    [current, flipLayout(current)].forEach((bits) => {
      const str = JSON.stringify(bits);
      if (!seen.has(str)) {
        seen.add(str);
        variants.push(bits);
      }
    });
    current = rotateLayout(current);
  }
  return variants;
}

const BASE_SHAPES = [
  { name: "1x1", layout: [[1]] },
  { name: "1x2", layout: [[1, 1]] },
  { name: "1x3", layout: [[1, 1, 1]] },
  { name: "1x4", layout: [[1, 1, 1, 1]] },
  { name: "1x5", layout: [[1, 1, 1, 1, 1]] },
  { name: "2x2", layout: [[1, 1], [1, 1]] },
  { name: "2x3", layout: [[1, 1, 1], [1, 1, 1]] },
  { name: "3x3", layout: [[1, 1, 1], [1, 1, 1], [1, 1, 1]] },
  { name: "L", layout: [[1, 0], [1, 0], [1, 1]] },
  { name: "Big-L", layout: [[1, 1, 1], [1, 0, 0], [1, 0, 0]] },
  { name: "T", layout: [[1, 1, 1], [0, 1, 0]] },
  { name: "S", layout: [[0, 1, 1], [1, 1, 0]] },
  { name: "Z", layout: [[1, 1, 0], [0, 1, 1]] },
  { name: "Diag", layout: [[1, 0], [0, 1]] },
  { name: "Angle", layout: [[1, 0], [1, 1]] },
  { name: "C", layout: [[1, 1], [1, 0], [1, 1]] },
  { name: "Diag3", layout: [[1, 0, 0], [0, 1, 0], [0, 0, 1]] },
];

const SHAPES = [];
BASE_SHAPES.forEach((base) => {
  const orientations = getUniqueOrientations(base.layout);
  orientations.forEach((layout, i) => {
    SHAPES.push({
      name: orientations.length > 1 ? `${base.name}-${i}` : base.name,
      layout,
    });
  });
});

const $ = (id) => document.getElementById(id);
const root = document.documentElement;
const stageEl = $("stage");
const gridEl = $("grid");
const scoreEl = $("score");
const timerEl = $("timer");
const timerLabel = $("timerLabel");
const piecesContainer = $("piecesContainer");
const gameOverOverlay = $("gameOverOverlay");
const pauseOverlay = $("pauseOverlay");
const rulesOverlay = $("rulesOverlay");
const recordsOverlay = $("recordsOverlay");
const recordPopup = $("recordMessagePopup");
const retryBtn = $("retryBtn");
const soundBtn = $("soundBtn");
const musicBtn = $("musicBtn");
const opponentStat = $("opponentStat");
const scoreStat = $("scoreStat");
const recordMsgInput = $("recordMsgInput");
const saveRecordBtn = $("saveRecordMsgBtn");

const cells = [];

let grid = makeEmptyGrid();
let score = 0;
let bestScore = parseInt(localStorage.getItem("blockPuzzleBest_v2") || "0");
let sessionStartBest = bestScore;
let bestScoreEver = 0;
let gameMode = "libre";
let duo = false;
let duration = 60;
let timeLeft = 0;
let timerInterval = null;
let currentPieces = [null, null, null];
let isGameOver = false;
let isPaused = false;
let resumeAfterInfo = false;
let pendingRecord = null;
let cellSize = 38;
let drag = null;
let lit = [];

let code = null;
let myUid = null;
let opponentUid = null;
let isMyTurn = true;
let lastRoom = null;
let startStamp = null;
let dcTimer = null;
let rematchSent = false;
let rematchStarting = false;

function makeEmptyGrid() {
  return Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(0));
}

function open(el) {
  el.classList.add("open");
}

function close(el) {
  el.classList.remove("open");
}

function randomPieces() {
  return Array.from({ length: 3 }, () => ({
    s: Math.floor(Math.random() * SHAPES.length),
    c: Math.floor(Math.random() * BLOCK_COLORS.length),
  }));
}

function makePiece(sIdx, cIdx) {
  return {
    ...SHAPES[sIdx],
    color: BLOCK_COLORS[cIdx],
    shapeIndex: sIdx,
    colorIndex: cIdx,
  };
}

function computeLayout() {
  const w = stageEl.clientWidth - 24;
  const h = stageEl.clientHeight - 20;
  const land = false;
  document.body.classList.toggle("land", land);
  const pad = 16;
  const gaps = (GRID_SIZE - 1) * CELL_GAP;
  let cs;
  let pc;
  if (land) {
    const side = 150;
    cs = Math.min(
      Math.floor((h - pad - gaps) / GRID_SIZE),
      Math.floor((w - pad - gaps - side - 12) / GRID_SIZE),
      44,
    );
    cs = Math.max(cs, 14);
    const slotH = (h - 20) / 3;
    pc = Math.max(10, Math.min(Math.round(cs * 0.72), 22, Math.floor((slotH - 24) / 4)));
  } else {
    const slotW = Math.min(130, (w - 20) / 3);
    const pcMax = Math.max(10, Math.floor((slotW - 24) / 5));
    cs = Math.min(Math.floor((w - pad - gaps) / GRID_SIZE), 44);
    for (; cs > 14; cs--) {
      pc = Math.min(Math.round(cs * 0.72), pcMax);
      if (GRID_SIZE * cs + gaps + pad + 12 + (5 * pc + 32) <= h) break;
    }
    pc = Math.min(Math.round(cs * 0.72), pcMax);
    root.style.setProperty("--pieces-h", 5 * pc + 32 + "px");
  }
  cellSize = cs;
  root.style.setProperty("--cs", cs + "px");
  root.style.setProperty("--piece-cell", pc + "px");
}

function buildGrid() {
  gridEl.innerHTML = "";
  cells.length = 0;
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const cell = document.createElement("div");
      cell.className = "cell";
      gridEl.appendChild(cell);
      cells.push(cell);
    }
  }
}

const cellAt = (r, c) => cells[r * GRID_SIZE + c];

function renderGrid() {
  if (!Array.isArray(grid)) return;
  for (let r = 0; r < GRID_SIZE; r++) {
    const row = grid[r];
    for (let c = 0; c < GRID_SIZE; c++) {
      const cell = cellAt(r, c);
      if (cell.classList.contains("clearing")) continue;
      const val = row ? row[c] : 0;
      if (val) {
        cell.classList.add("filled");
        cell.style.setProperty("--c", val);
      } else {
        cell.classList.remove("filled");
        cell.style.removeProperty("--c");
      }
    }
  }
}

function renderPieces() {
  piecesContainer.innerHTML = "";
  currentPieces.forEach((shape, i) => {
    piecesContainer.appendChild(createPieceSlot(i, shape));
  });
}

function spawnPieces() {
  currentPieces = randomPieces().map((p) => makePiece(p.s, p.c));
  renderPieces();
  if (!duo) checkGameOver();
}

function createPieceSlot(index, shape) {
  const slot = document.createElement("div");
  slot.className = "piece-slot";
  if (!shape) slot.classList.add("empty");
  else slot.appendChild(createPieceEl(shape, index));
  return slot;
}

function createPieceEl(shape, index) {
  const piece = document.createElement("div");
  piece.className = "piece";
  piece.style.setProperty("--cols", shape.layout[0].length);
  piece.style.setProperty("--rows", shape.layout.length);
  piece.style.setProperty("--c", shape.color);
  shape.layout.forEach((row) => {
    row.forEach((val) => {
      const b = document.createElement("div");
      b.className = val ? "piece-block" : "piece-block empty-block";
      piece.appendChild(b);
    });
  });
  piece.addEventListener("pointerdown", (e) => startDrag(e, piece, shape, index));
  return piece;
}

function gridRect() {
  return gridEl.getBoundingClientRect();
}

function overGrid(x, y) {
  const rect = gridRect();
  return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
}

function createGhost(shape) {
  const ghost = document.createElement("div");
  ghost.className = "drag-ghost";
  ghost.style.setProperty("--cols", shape.layout[0].length);
  ghost.style.setProperty("--rows", shape.layout.length);
  ghost.style.setProperty("--c", shape.color);
  shape.layout.forEach((row) => {
    row.forEach((val) => {
      const b = document.createElement("div");
      if (val) b.className = "ghost-block";
      ghost.appendChild(b);
    });
  });
  document.body.appendChild(ghost);
  return ghost;
}

function snapToGrid(gx, gy, shape) {
  const rect = gridRect();
  const step = cellSize + CELL_GAP;
  let lx = gx - rect.left;
  let ly = gy - rect.top;
  lx = Math.max(0, Math.min(lx, (GRID_SIZE - shape.layout[0].length) * step));
  ly = Math.max(0, Math.min(ly, (GRID_SIZE - shape.layout.length) * step));
  const c = Math.round(lx / step);
  const r = Math.round(ly / step);
  return { x: rect.left + c * step, y: rect.top + r * step, r, c };
}

function startDrag(e, pieceEl, shape, index) {
  if (drag || isGameOver || isPaused || !isMyTurn) return;
  if (e.button !== undefined && e.button > 0) return;
  e.preventDefault();
  const rect = pieceEl.getBoundingClientRect();
  const step = cellSize + CELL_GAP;
  const fx = (e.clientX - rect.left) / rect.width;
  const fy = (e.clientY - rect.top) / rect.height;
  pieceEl.classList.add("dragging");
  drag = {
    shape,
    index,
    pieceEl,
    pointerId: e.pointerId,
    ghost: createGhost(shape),
    grabX: fx * (shape.layout[0].length * step - CELL_GAP),
    grabY: fy * (shape.layout.length * step - CELL_GAP),
  };
  positionGhost(e.clientX, e.clientY);
}

function positionGhost(cx, cy) {
  if (!drag) return;
  if (overGrid(cx, cy)) {
    const { x, y, r, c } = snapToGrid(cx - drag.grabX, cy - drag.grabY, drag.shape);
    drag.ghost.style.left = x + "px";
    drag.ghost.style.top = y + "px";
    const valid = canPlace(r, c, drag.shape);
    highlightCells(r, c, drag.shape, valid);
    drag.ghost.classList.toggle("invalid-ghost", !valid);
  } else {
    drag.ghost.style.left = cx - drag.grabX + "px";
    drag.ghost.style.top = cy - drag.grabY + "px";
    clearHighlight();
    drag.ghost.classList.remove("invalid-ghost");
  }
}

function clearHighlight() {
  lit.forEach((cell) => cell.classList.remove("hl-valid", "hl-invalid", "conflict"));
  lit = [];
}

function highlightCells(r, c, shape, valid) {
  clearHighlight();
  shape.layout.forEach((row, ri) => {
    row.forEach((val, ci) => {
      if (!val) return;
      const nr = r + ri;
      const nc = c + ci;
      if (nr < 0 || nr >= GRID_SIZE || nc < 0 || nc >= GRID_SIZE) return;
      const cell = cellAt(nr, nc);
      if (cell.classList.contains("filled")) cell.classList.add("conflict");
      else cell.classList.add(valid ? "hl-valid" : "hl-invalid");
      lit.push(cell);
    });
  });
}

async function endDrag(e) {
  if (!drag || e.pointerId !== drag.pointerId) return;
  const d = drag;
  drag = null;
  let placed = false;
  if (e.type !== "pointercancel" && overGrid(e.clientX, e.clientY)) {
    const { r, c } = snapToGrid(e.clientX - d.grabX, e.clientY - d.grabY, d.shape);
    placed = await tryPlace(r, c, d.shape, d.index);
  }
  d.ghost.remove();
  clearHighlight();
  if (placed) {
    const slot = d.pieceEl.closest(".piece-slot");
    if (slot) slot.classList.add("empty");
    d.pieceEl.remove();
    if (duo) endTurn();
  } else {
    d.pieceEl.classList.remove("dragging");
  }
}

window.addEventListener("pointermove", (e) => {
  if (drag && e.pointerId === drag.pointerId) positionGhost(e.clientX, e.clientY);
});
window.addEventListener("pointerup", endDrag);
window.addEventListener("pointercancel", endDrag);

function canPlace(r, c, shape) {
  for (let ri = 0; ri < shape.layout.length; ri++) {
    for (let ci = 0; ci < shape.layout[ri].length; ci++) {
      if (!shape.layout[ri][ci]) continue;
      const nr = r + ri;
      const nc = c + ci;
      if (nr < 0 || nr >= GRID_SIZE || nc < 0 || nc >= GRID_SIZE || grid[nr][nc] !== 0) return false;
    }
  }
  return true;
}

async function tryPlace(r, c, shape, index) {
  if (!canPlace(r, c, shape)) return false;
  if (!duo) playGameSound("bp_place");

  shape.layout.forEach((row, ri) => {
    row.forEach((val, ci) => {
      if (val) grid[r + ri][c + ci] = shape.color;
    });
  });

  score += shape.layout.flat().filter(Boolean).length * 10;
  renderGrid();

  const cleared = clearLines();
  if (cleared > 0) score += cleared * 100 * cleared + (cleared >= 2 ? 150 : 0);

  updateScore();
  currentPieces[index] = null;

  if (currentPieces.every((p) => p === null)) {
    if (!duo) setTimeout(spawnPieces, 100);
  } else if (!duo) {
    checkGameOver();
  }
  return true;
}

function clearLines() {
  const rows = [];
  const cols = [];
  for (let r = 0; r < GRID_SIZE; r++) if (grid[r].every((v) => v !== 0)) rows.push(r);
  for (let c = 0; c < GRID_SIZE; c++) if (grid.every((row) => row[c] !== 0)) cols.push(c);
  if (!rows.length && !cols.length) return 0;

  const seen = new Set();
  const clearing = [];
  const add = (r, c) => {
    const key = `${r},${c}`;
    if (seen.has(key)) return;
    seen.add(key);
    const cell = cellAt(r, c);
    cell.classList.add("clearing");
    clearing.push(cell);
  };
  rows.forEach((r) => { for (let c = 0; c < GRID_SIZE; c++) add(r, c); });
  cols.forEach((c) => { for (let r = 0; r < GRID_SIZE; r++) add(r, c); });

  rows.forEach((r) => { grid[r] = Array(GRID_SIZE).fill(0); });
  cols.forEach((c) => { for (let r = 0; r < GRID_SIZE; r++) grid[r][c] = 0; });

  setTimeout(() => {
    clearing.forEach((cell) => {
      cell.classList.remove("clearing", "filled");
      cell.style.removeProperty("--c");
    });
  }, 400);

  const n = rows.length + cols.length;
  if (!duo) {
    if (n === 1) playGameSound("bp_clear1");
    else if (n > 1) playGameSound("bp_clear_multi");
  }
  return n;
}

function checkGameOver() {
  if (isGameOver || currentPieces.every((s) => s === null)) return;
  const canMove = currentPieces.some((shape) => {
    if (!shape) return false;
    for (let r = 0; r <= GRID_SIZE - shape.layout.length; r++) {
      for (let c = 0; c <= GRID_SIZE - shape.layout[0].length; c++) {
        if (canPlace(r, c, shape)) return true;
      }
    }
    return false;
  });
  if (canMove) return;
  if (duo) Net.write(code, { state: "finished", winner: opponentUid });
  else triggerGameOver("Plus de mouvements !", "🧱", false);
}

function updateScore() {
  scoreEl.textContent = score;
  if (score > bestScore) {
    bestScore = score;
    localStorage.setItem("blockPuzzleBest_v2", bestScore);
  }
}

async function triggerGameOver(title, emoji, won) {
  if (isGameOver) return;
  isGameOver = true;
  clearInterval(timerInterval);
  timerInterval = null;
  clearTimeout(dcTimer);
  close(pauseOverlay);

  const beatPersonalBestFree = score > sessionStartBest && gameMode === "libre";

  if (!duo) {
    stopBpMusic();
    playGameSound("bp_gameover");
  }

  const online = await checkRealConnection();
  let worldBroken = false;
  if (!duo && online && score > (bestScoreEver || 0)) {
    worldBroken = true;
    bestScoreEver = score;
  }

  checkDailyChallenge({
    gameId: "block-puzzle",
    score,
    mode: gameMode === "libre"
      ? "free"
      : gameMode === "defi"
        ? `challenge_${duration}s`
        : gameMode,
    beatWorldRecordScore: worldBroken,
    beatPersonalBest: beatPersonalBestFree,
    wonDuo: duo && won,
  });

  $("goEmoji").textContent = emoji;
  $("endTitle").textContent = title;
  $("finalScore").textContent = score;
  $("finalBest").textContent = bestScore;

  if (duo) refreshRematchUI();

  if (worldBroken && score > 0) {
    pendingRecord = { score };
    recordMsgInput.value = "";
    $("recordCharCounter").textContent = `0/${MESSAGE_MAX}`;
    saveRecordBtn.disabled = false;
    saveRecordBtn.textContent = "Sauvegarder";
    open(recordPopup);
    setTimeout(() => recordMsgInput.focus(), 100);
  } else {
    open(gameOverOverlay);
  }
}

function parseWorld(raw) {
  if (raw && typeof raw === "object") {
    return { value: Number(raw.value) || 0, message: typeof raw.message === "string" ? raw.message.slice(0, MESSAGE_MAX) : "" };
  }
  return { value: Number(raw) || 0, message: "" };
}

async function saveWorldRecord() {
  if (!pendingRecord || saveRecordBtn.disabled) return;
  const rec = pendingRecord;
  saveRecordBtn.disabled = true;
  saveRecordBtn.textContent = "Enregistrement...";
  try {
    const cur = parseWorld(await getFirebaseRecordData("block_puzzle", "score"));
    if (rec.score > cur.value) {
      await setFirebaseLeaderboard("block_puzzle", "score", {
        value: rec.score,
        message: recordMsgInput.value.trim().slice(0, MESSAGE_MAX),
        timestamp: Date.now(),
      });
    }
  } catch { }
  pendingRecord = null;
  close(recordPopup);
  open(gameOverOverlay);
}

async function fillRecords() {
  $("recPersonalScore").textContent = bestScore;
  const status = $("recStatus");
  const valueEl = $("recGlobalScore");
  const card = valueEl.closest(".record-card");
  status.textContent = "Synchronisation...";
  try {
    if (await checkRealConnection()) {
      const rec = parseWorld(await getFirebaseRecordData("block_puzzle", "score"));
      valueEl.textContent = rec.value;
      card.querySelectorAll(".rc-message").forEach((m) => m.remove());
      if (rec.message) {
        const m = document.createElement("span");
        m.className = "rc-message";
        m.textContent = `« ${rec.message} »`;
        card.appendChild(m);
      }
      status.textContent = "À jour (Cloud)";
    } else {
      valueEl.textContent = bestScoreEver || 0;
      status.textContent = "Hors ligne (dernier record connu)";
    }
  } catch {
    status.textContent = "Erreur de connexion";
  }
}

function updateTimerDisplay() {
  const abs = Math.abs(timeLeft);
  const m = Math.floor(abs / 60).toString().padStart(2, "0");
  const s = (abs % 60).toString().padStart(2, "0");
  timerEl.textContent = `${m}:${s}`;
  timerEl.classList.toggle("urgent", gameMode === "defi" && timeLeft <= 10 && timeLeft > 0);
}

function startChrono() {
  clearInterval(timerInterval);
  timerInterval = setInterval(() => {
    timeLeft++;
    updateTimerDisplay();
  }, 1000);
}

function startCountdown(onEnd) {
  clearInterval(timerInterval);
  timerInterval = setInterval(() => {
    timeLeft--;
    updateTimerDisplay();
    if (timeLeft <= 0) {
      clearInterval(timerInterval);
      timerInterval = null;
      onEnd();
    }
  }, 1000);
}

function runSoloClock() {
  if (gameMode === "defi") startCountdown(() => triggerGameOver("Temps écoulé !", "⏱️", false));
  else startChrono();
}

function setupSinglePlayer() {
  if (gameMode === "defi") {
    timeLeft = duration;
    timerLabel.textContent = "Restant";
  } else {
    timeLeft = 0;
    timerLabel.textContent = "Temps";
  }
  updateTimerDisplay();
  runSoloClock();
  spawnPieces();
}

function pauseGame() {
  if (isPaused || isGameOver) return;
  isPaused = true;
  clearInterval(timerInterval);
  timerInterval = null;
  stopBpMusic();
}

function resumeGame() {
  if (!isPaused) return;
  isPaused = false;
  startBpMusic();
  runSoloClock();
}

function setPauseMenu(openIt) {
  if (openIt === pauseOverlay.classList.contains("open")) return;
  pauseOverlay.classList.toggle("open", openIt);
  if (duo) return;
  if (openIt) pauseGame();
  else resumeGame();
}

const infoOpen = () => rulesOverlay.classList.contains("open") || recordsOverlay.classList.contains("open");

function openInfo(el) {
  if (!duo && !isPaused && !isGameOver) {
    pauseGame();
    resumeAfterInfo = true;
  }
  open(el);
}

function closeInfo() {
  close(rulesOverlay);
  close(recordsOverlay);
  if (resumeAfterInfo) {
    resumeAfterInfo = false;
    resumeGame();
  }
}

async function leaveToMenu() {
  if (duo && code) {
    try { await Net.close(code); } catch { }
  }
  window.location.href = "./index.html";
}

function setupEventListeners() {
  retryBtn.addEventListener("click", () => {
    if (duo) requestRematch();
    else window.location.reload();
  });
  $("restartBtn").addEventListener("click", () => window.location.reload());
  $("resumeBtn").addEventListener("click", () => setPauseMenu(false));
  $("pauseBtn").addEventListener("click", () => setPauseMenu(!pauseOverlay.classList.contains("open")));
  $("menuBtn").addEventListener("click", leaveToMenu);
  $("menuBtn2").addEventListener("click", leaveToMenu);
  $("backBtn").addEventListener("click", (e) => {
    if (!duo) return;
    e.preventDefault();
    leaveToMenu();
  });

  $("rulesBtn").addEventListener("click", () => openInfo(rulesOverlay));
  $("rulesClose").addEventListener("click", closeInfo);
  $("recordsBtn").addEventListener("click", () => {
    openInfo(recordsOverlay);
    fillRecords();
  });
  $("recordsClose").addEventListener("click", closeInfo);
  [rulesOverlay, recordsOverlay].forEach((o) => o.addEventListener("click", (e) => {
    if (e.target === o) closeInfo();
  }));

  saveRecordBtn.addEventListener("click", saveWorldRecord);
  recordMsgInput.addEventListener("input", () => {
    $("recordCharCounter").textContent = `${recordMsgInput.value.length}/${MESSAGE_MAX}`;
  });
  recordMsgInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") saveWorldRecord();
  });

  soundBtn.addEventListener("click", () => soundBtn.classList.toggle("active", toggleSound()));
  musicBtn.addEventListener("click", () => musicBtn.classList.toggle("active", toggleBpMusic()));

  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (e.target.closest && e.target.closest("input, textarea")) return;
    e.preventDefault();
    if (e.repeat || isGameOver || infoOpen() || recordPopup.classList.contains("open")) return;
    setPauseMenu(!pauseOverlay.classList.contains("open"));
  });

  window.addEventListener("resize", () => {
    computeLayout();
    renderGrid();
  });
}

function updateTurnUI() {
  piecesContainer.classList.toggle("locked", !isMyTurn);
  scoreStat.classList.toggle("active-turn", isMyTurn);
  opponentStat.classList.toggle("active-turn", !isMyTurn);
}

function endTurn() {
  if (!code || !lastRoom || lastRoom.currentTurn !== myUid) return;
  const nextStep = (lastRoom.roundStep || 0) + 1;
  const updates = {
    currentTurn: opponentUid,
    roundStep: nextStep,
    grid,
    [`players/${myUid}/score`]: score,
    [`players/${myUid}/pieces`]: currentPieces.map((p) => (p ? { s: p.shapeIndex, c: p.colorIndex } : -1)),
  };
  if (nextStep >= 2 && lastRoom.leaderId === myUid) {
    updates.roundStep = 0;
    updates[`players/${myUid}/pieces`] = randomPieces();
    updates[`players/${opponentUid}/pieces`] = randomPieces();
  }
  Net.write(code, updates);
}

function startDuoClock() {
  clearInterval(timerInterval);
  const tick = () => {
    const dur = lastRoom?.duration || Net.DURATION;
    timeLeft = Math.max(0, Math.ceil(dur - (Net.now() - startStamp) / 1000));
    updateTimerDisplay();
    if (timeLeft <= 0) {
      clearInterval(timerInterval);
      timerInterval = null;
      finishByTime();
    }
  };
  tick();
  timerInterval = setInterval(tick, 1000);
}

function finishByTime() {
  const r = lastRoom;
  if (!r || r.state !== "playing" || isGameOver) return;
  const ids = Object.keys(r.players || {});
  const scoreOf = (id) => r.players[id]?.score || 0;
  let winner = r.leaderId;
  const other = ids.find((id) => id !== r.leaderId);
  if (other && scoreOf(other) > scoreOf(r.leaderId)) winner = other;
  Net.write(code, { state: "finished", winner });
}

function endDuoAbandon() {
  triggerGameOver("Adversaire parti", "🏆", true);
}

function refreshRematchUI() {
  const r = lastRoom;
  if (!r) {
    retryBtn.textContent = "Adversaire parti";
    retryBtn.disabled = true;
    return;
  }
  const mine = !!r.rematch?.[myUid];
  const theirs = !!(opponentUid && r.rematch?.[opponentUid]);
  if (mine) {
    retryBtn.textContent = "En attente…";
    retryBtn.disabled = true;
  } else if (theirs) {
    retryBtn.textContent = "Accepter la revanche";
    retryBtn.disabled = false;
  } else {
    retryBtn.textContent = "Demander la revanche";
    retryBtn.disabled = false;
  }
}

async function requestRematch() {
  if (!code || !opponentUid) return;
  retryBtn.textContent = "En attente…";
  retryBtn.disabled = true;
  await Net.write(code, { [`rematch/${myUid}`]: true });
}

function resetLocal() {
  grid = makeEmptyGrid();
  score = 0;
  currentPieces = [null, null, null];
  isGameOver = false;
  startStamp = null;
  rematchStarting = false;
  close(gameOverOverlay);
  scoreEl.textContent = "0";
  opponentStat.querySelector(".score-value").textContent = "0";
  renderGrid();
  renderPieces();
}

function onRoom(room) {
  if (!room) {
    if (!isGameOver) endDuoAbandon();
    else {
      lastRoom = null;
      refreshRematchUI();
    }
    return;
  }
  lastRoom = room;

  const pIds = Object.keys(room.players || {});
  opponentUid = pIds.find((id) => id !== myUid) || null;
  const opp = opponentUid ? room.players[opponentUid] : null;
  if (opp) {
    $("opponentName").textContent = opp.name;
    $("opponentScore").textContent = opp.score || 0;
  }

  if (opp && opp.connected === false && !isGameOver) {
    if (!dcTimer) {
      dcTimer = setTimeout(() => {
        dcTimer = null;
        const o = lastRoom?.players?.[opponentUid];
        if (o && o.connected === false && !isGameOver) Net.write(code, { state: "finished", winner: myUid });
      }, 10000);
    }
  } else {
    clearTimeout(dcTimer);
    dcTimer = null;
  }

  if (room.state === "finished") {
    if (!isGameOver) {
      const won = room.winner === myUid;
      triggerGameOver(won ? "VICTOIRE !" : "DÉFAITE…", won ? "🏆" : "💀", won);
    } else {
      refreshRematchUI();
      const both = room.rematch?.[myUid] && opponentUid && room.rematch?.[opponentUid];
      if (both && room.leaderId === myUid && !rematchStarting) {
        rematchStarting = true;
        Net.write(code, {
          grid: makeEmptyGrid(),
          currentTurn: myUid,
          roundStep: 0,
          rematch: null,
          state: "playing",
          winner: null,
          startTime: Net.now(),
          [`players/${myUid}/score`]: 0,
          [`players/${myUid}/pieces`]: randomPieces(),
          [`players/${opponentUid}/score`]: 0,
          [`players/${opponentUid}/pieces`]: randomPieces(),
        });
      }
    }
    return;
  }

  if (isGameOver) {
    if (room.state === "playing") resetLocal();
    else return;
  }

  if (room.grid) {
    const next = makeEmptyGrid();
    for (let r = 0; r < GRID_SIZE; r++) {
      const rowData = room.grid[r];
      if (!rowData) continue;
      for (let c = 0; c < GRID_SIZE; c++) {
        if (rowData[c] !== undefined && rowData[c] !== null) next[r][c] = rowData[c];
      }
    }
    grid = next;
    renderGrid();
  }

  isMyTurn = room.currentTurn === myUid;
  updateTurnUI();

  if (room.currentTurn) {
    const mine = room.players?.[myUid]?.pieces;
    if (isMyTurn && mine) {
      const shapes = Object.values(mine).map((p) => {
        if (p === -1 || p === null || p === undefined) return null;
        return makePiece(typeof p === "object" ? p.s : p, typeof p === "object" ? p.c : 0);
      });
      const key = (list) => JSON.stringify(list.map((p) => (p ? `${p.shapeIndex}-${p.colorIndex}` : null)));
      if (key(currentPieces) !== key(shapes)) {
        currentPieces = shapes;
        renderPieces();
      }
    } else if (!isMyTurn) {
      piecesContainer.innerHTML = "<div class=\"waiting-turn\">Tour de l'adversaire…</div>";
      currentPieces = [null, null, null];
    }
  }

  if (room.leaderId === myUid && room.state === "playing" && !room.currentTurn && opponentUid && pIds.length >= 2) {
    Net.write(code, {
      currentTurn: myUid,
      grid: makeEmptyGrid(),
      roundStep: 0,
      [`players/${myUid}/pieces`]: randomPieces(),
      [`players/${opponentUid}/pieces`]: randomPieces(),
    });
  }

  if (room.leaderId === myUid && (room.roundStep || 0) >= 2) {
    Net.write(code, {
      [`players/${myUid}/pieces`]: randomPieces(),
      [`players/${opponentUid}/pieces`]: randomPieces(),
      roundStep: 0,
    });
  }

  if (room.currentTurn && room.startTime && room.startTime !== startStamp) {
    startStamp = room.startTime;
    startDuoClock();
  }

  if (isMyTurn && room.state === "playing") checkGameOver();
}

async function setupDuo() {
  if (!code || !(await Net.init())) {
    window.location.replace("./index.html");
    return;
  }
  myUid = Net.F.uid;
  const room = await Net.get(code);
  if (!room || !room.players?.[myUid]) {
    window.location.replace("./index.html");
    return;
  }
  await Net.write(code, {
    [`players/${myUid}/connected`]: true,
    [`players/${myUid}/seen`]: Net.now(),
  });
  Net.attach(code, "play");
  opponentStat.hidden = false;
  timerLabel.textContent = "Restant";
  renderPieces();
  Net.watch(code, onRoom);
}

async function init() {
  const p = new URLSearchParams(window.location.search);
  const m = p.get("mode");
  gameMode = ["libre", "defi", "confrontation"].includes(m) ? m : "libre";
  duo = gameMode === "confrontation";
  duration = parseInt(p.get("duration") || "60");
  code = p.get("id");
  document.body.classList.toggle("duo", duo);

  soundBtn.classList.toggle("active", getSoundEnabled());
  musicBtn.classList.toggle("active", getMusicEnabled());

  buildGrid();
  computeLayout();
  renderPieces();
  setupEventListeners();

  firebaseReady
    .then(() => getFirebaseLeaderboard("block_puzzle", "score"))
    .then((val) => {
      const v = parseWorld(val).value;
      if (v > bestScoreEver) bestScoreEver = v;
    })
    .catch(() => { });

  if (duo) {
    setupDuo();
  } else {
    setupSinglePlayer();
    startBpMusic();
  }
  sessionStartBest = bestScore;
}

init();
