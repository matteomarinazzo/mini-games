import {
  playGameSound,
  startBsMusic,
  stopBsMusic,
  toggleBsMusic,
  toggleSound,
  getSoundEnabled,
  getMusicEnabled
} from "../../../js/utils/audio.js";
import { checkDailyChallenge } from "../../../js/utils/dailyChallenge.js";

const config = JSON.parse(sessionStorage.getItem("ballSortConfig")) || {
  colors: 5,
  ballsPerTube: 4,
  emptyTubes: 2,
  difficulty: "medium",
};

const COLORS = [
  "#FF6B6B",
  "#4ECDC4",
  "#FFD93D",
  "#6BCF7F",
  "#A78BFA",
  "#F472B6",
  "#FB923C",
  "#60A5FA",
  "#C0C0C0",
  "#BEF264",
];

const $ = (id) => document.getElementById(id);
const root = document.documentElement;
const area = $("tubesArea");
const tubesEl = $("tubesContainer");
const pauseOverlay = $("pauseOverlay");
const winOverlay = $("gameOverOverlay");
const rulesOverlay = $("rulesOverlay");

function freshState() {
  return {
    tubes: [],
    selectedTube: null,
    moves: 0,
    time: 0,
    isPaused: false,
    isWin: false,
    history: [],
    timer: null,
    isAnimating: false,
  };
}

let gameState = freshState();
let rulesOpen = false;
let winTimeout = null;

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function newGame() {
  stopTimer();
  clearTimeout(winTimeout);
  gameState = freshState();
  pauseOverlay.classList.remove("open");
  winOverlay.classList.remove("open");
  createTubes();
  shuffleTubes();
  fit();
  renderTubes();
  updateHUD();
  startTimer();
}

function createTubes() {
  for (let i = 0; i < config.colors; i++) {
    const tube = [];
    for (let j = 0; j < config.ballsPerTube; j++) {
      tube.push(COLORS[i]);
    }
    gameState.tubes.push(tube);
  }
  for (let i = 0; i < config.emptyTubes; i++) {
    gameState.tubes.push([]);
  }
}

function shuffleTubes() {
  const moves = { easy: 20, medium: 50, hard: 100, expert: 200 }[
    config.difficulty
  ];
  for (let i = 0; i < moves; i++) {
    let fromIndex, toIndex;
    do {
      fromIndex = Math.floor(Math.random() * gameState.tubes.length);
      toIndex = Math.floor(Math.random() * gameState.tubes.length);
    } while (
      fromIndex === toIndex ||
      gameState.tubes[fromIndex].length === 0 ||
      gameState.tubes[toIndex].length >= config.ballsPerTube
    );
    gameState.tubes[toIndex].push(gameState.tubes[fromIndex].pop());
  }
}

function fit() {
  const w = area.clientWidth;
  const h = area.clientHeight;
  const n = gameState.tubes.length;
  const k = config.ballsPerTube;
  const gap = w < 500 ? 8 : 14;
  const rowGap = w < 500 ? 14 : 20;
  let best = { size: 0, per: n };
  for (let r = 1; r <= n; r++) {
    const per = Math.ceil(n / r);
    const byW = Math.floor((w - (per - 1) * gap) / per - 14);
    const byH = Math.floor(
      (h - 12 - r * (2 * k + 11) - (r - 1) * rowGap) / (1 + r * k),
    );
    const size = Math.min(byW, byH, 56);
    if (size > best.size) best = { size, per };
  }
  const size = Math.max(best.size, 16);
  root.style.setProperty("--ball", size + "px");
  root.style.setProperty("--k", k);
  root.style.setProperty("--gap", gap + "px");
  root.style.setProperty("--row-gap", rowGap + "px");
  tubesEl.style.width =
    best.per * (size + 14) + (best.per - 1) * gap + "px";
}

function renderTubes() {
  tubesEl.innerHTML = "";
  gameState.tubes.forEach((tube, index) => {
    tubesEl.appendChild(createTubeElement(tube, index));
  });
}

function createTubeElement(tube, index) {
  const tubeEl = document.createElement("div");
  tubeEl.className = "tube";
  tubeEl.dataset.index = index;

  const tubeBody = document.createElement("div");
  tubeBody.className = "tube-body";

  tube.forEach((color) => {
    const ball = document.createElement("div");
    ball.className = "ball";
    ball.style.setProperty("--c", color);
    tubeBody.appendChild(ball);
  });

  tubeEl.appendChild(tubeBody);
  tubeEl.addEventListener("click", () => handleTubeClick(index));
  return tubeEl;
}

function isLocked() {
  return (
    gameState.isPaused ||
    gameState.isWin ||
    gameState.isAnimating ||
    rulesOpen
  );
}

async function handleTubeClick(index) {
  if (isLocked()) return;

  if (gameState.selectedTube === null) {
    if (gameState.tubes[index].length > 0) {
      gameState.selectedTube = index;
      liftTopBall(index);
      updateTubeSelection();
    }
  } else if (gameState.selectedTube === index) {
    lowerTopBall(index);
    gameState.selectedTube = null;
    updateTubeSelection();
  } else if (canPour(gameState.selectedTube, index)) {
    await simplePour(gameState.selectedTube, index);
    gameState.selectedTube = null;
    updateTubeSelection();
    checkWin();
  } else {
    gameState.selectedTube = index;
    liftTopBall(index);
    updateTubeSelection();
  }
}

function liftTopBall(tubeIndex, silent) {
  const balls = tubesEl.children[tubeIndex].querySelectorAll(".ball");
  if (balls.length === 0) return;
  const top = balls[balls.length - 1];
  const lift =
    (config.ballsPerTube - balls.length + 1) * (top.offsetWidth + 2) + 9;
  top.style.setProperty("--lift", lift + "px");
  top.classList.add("lifted");
  if (!silent) playGameSound("bs_lift");
}

function lowerTopBall(tubeIndex) {
  const balls = tubesEl.children[tubeIndex].querySelectorAll(".ball");
  if (balls.length > 0) {
    balls[balls.length - 1].classList.remove("lifted");
    playGameSound("bs_lower");
  }
}

async function simplePour(fromIndex, toIndex) {
  gameState.isAnimating = true;
  saveState();

  const fromTubeEl = tubesEl.children[fromIndex];
  const toTubeEl = tubesEl.children[toIndex];
  const balls = fromTubeEl.querySelectorAll(".ball");
  const ballToMove = balls[balls.length - 1];

  if (!ballToMove) {
    gameState.isAnimating = false;
    return;
  }

  const size = ballToMove.offsetWidth;
  const startRect = ballToMove.getBoundingClientRect();
  const toTubeRect = toTubeEl.getBoundingClientRect();
  const toBodyRect = toTubeEl
    .querySelector(".tube-body")
    .getBoundingClientRect();
  const count = gameState.tubes[toIndex].length;

  const targetX = toTubeRect.left + (toTubeRect.width - size) / 2;
  const hoverY = toBodyRect.top - size - 6;
  const finalY = toBodyRect.bottom - 8 - count * (size + 2) - size;

  const ghost = ballToMove.cloneNode(true);
  ghost.classList.remove("lifted");
  ghost.classList.add("ghost-ball");
  ghost.style.top = startRect.top + "px";
  ghost.style.left = startRect.left + "px";
  document.body.appendChild(ghost);

  ballToMove.hidden = true;
  await new Promise((resolve) => requestAnimationFrame(resolve));

  ghost.style.left = targetX + "px";
  ghost.style.top = hoverY + "px";
  await wait(400);

  ghost.style.top = finalY + "px";
  playGameSound("bs_lower");
  await wait(400);

  ghost.remove();
  gameState.tubes[toIndex].push(gameState.tubes[fromIndex].pop());
  gameState.moves++;
  playGameSound("bs_move");

  const targetTube = gameState.tubes[toIndex];
  if (
    targetTube.length === config.ballsPerTube &&
    targetTube.every((b) => b === targetTube[0])
  ) {
    playGameSound("bs_tube_complete");
  }

  renderTubes();
  updateHUD();
  gameState.isAnimating = false;
}

function canPour(fromIndex, toIndex) {
  const fromTube = gameState.tubes[fromIndex];
  const toTube = gameState.tubes[toIndex];
  if (fromTube.length === 0 || toTube.length >= config.ballsPerTube)
    return false;
  if (toTube.length === 0) return true;
  return fromTube[fromTube.length - 1] === toTube[toTube.length - 1];
}

function saveState() {
  gameState.history.push({
    tubes: JSON.parse(JSON.stringify(gameState.tubes)),
    moves: gameState.moves,
  });
  if (gameState.history.length > 50) gameState.history.shift();
}

function undo() {
  if (isLocked() || gameState.history.length === 0) return;
  const lastState = gameState.history.pop();
  gameState.tubes = lastState.tubes;
  gameState.moves = lastState.moves;
  gameState.selectedTube = null;
  renderTubes();
  updateHUD();
  updateTubeSelection();
}

function updateTubeSelection() {
  [...tubesEl.children].forEach((tube, index) => {
    tube.classList.remove("selected", "can-receive");
    if (gameState.selectedTube === index) {
      tube.classList.add("selected");
      return;
    }
    const balls = tube.querySelectorAll(".ball");
    if (balls.length) balls[balls.length - 1].classList.remove("lifted");
    if (
      gameState.selectedTube !== null &&
      canPour(gameState.selectedTube, index)
    ) {
      tube.classList.add("can-receive");
    }
  });
}

function checkWin() {
  const isWin = gameState.tubes.every((tube) => {
    if (tube.length === 0) return true;
    if (tube.length !== config.ballsPerTube) return false;
    return tube.every((ball) => ball === tube[0]);
  });
  if (isWin) {
    gameState.isWin = true;
    stopTimer();
    playGameSound("bs_win");
    winTimeout = setTimeout(showWinOverlay, 500);
  }
}

function showWinOverlay() {
  $("finalMoves").textContent = gameState.moves;
  $("finalTime").textContent = formatTime(gameState.time);

  checkDailyChallenge({
    gameId: "ball-sort",
    finishedInSec: gameState.time,
    mode: config.difficulty,
  });

  winOverlay.classList.add("open");
}

function updateHUD() {
  $("moves").textContent = gameState.moves;
  $("time").textContent = formatTime(gameState.time);
}

function startTimer() {
  gameState.timer = setInterval(() => {
    if (!gameState.isPaused && !gameState.isWin && !rulesOpen) {
      gameState.time++;
      updateHUD();
    }
  }, 1000);
}

function stopTimer() {
  if (gameState.timer) clearInterval(gameState.timer);
}

function formatTime(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

function setPaused(value) {
  gameState.isPaused = value;
  pauseOverlay.classList.toggle("open", value);
}

function togglePause() {
  if (gameState.isWin || rulesOpen) return;
  setPaused(!gameState.isPaused);
}

function setRules(value) {
  if (value && (gameState.isPaused || gameState.isWin)) return;
  rulesOpen = value;
  rulesOverlay.classList.toggle("open", value);
}

function goMenu() {
  stopBsMusic();
  window.location.href = "./index.html";
}

function onResize() {
  if (gameState.isAnimating) return;
  fit();
  renderTubes();
  if (gameState.selectedTube !== null) liftTopBall(gameState.selectedTube, true);
  updateTubeSelection();
}

function setupControls() {
  $("undoBtn").addEventListener("click", undo);
  $("pauseBtn").addEventListener("click", togglePause);
  $("resumeBtn").addEventListener("click", () => setPaused(false));
  $("restartBtn").addEventListener("click", newGame);
  $("retryBtn").addEventListener("click", newGame);
  $("menuBtn").addEventListener("click", goMenu);
  $("menuBtn2").addEventListener("click", goMenu);
  $("rulesBtn").addEventListener("click", () => setRules(true));
  $("rulesClose").addEventListener("click", () => setRules(false));
  rulesOverlay.addEventListener("click", (e) => {
    if (e.target === rulesOverlay) setRules(false);
  });

  const soundToggle = $("soundToggle");
  const musicToggle = $("musicToggle");
  soundToggle.classList.toggle("active", getSoundEnabled());
  musicToggle.classList.toggle("active", getMusicEnabled());
  soundToggle.addEventListener("click", () => {
    soundToggle.classList.toggle("active", toggleSound());
  });
  musicToggle.addEventListener("click", () => {
    musicToggle.classList.toggle("active", toggleBsMusic());
  });

  window.addEventListener("resize", onResize);

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      if (!e.repeat) togglePause();
      return;
    }
    if (rulesOpen) return;
    const key = e.key.toLowerCase();
    if (key === "z") {
      e.preventDefault();
      undo();
    } else if (key === "r") {
      e.preventDefault();
      newGame();
    } else if (e.key === " ") {
      e.preventDefault();
      togglePause();
    } else if (key === "m") {
      musicToggle.click();
    } else if (key === "s") {
      soundToggle.click();
    }
  });
}

setupControls();
newGame();
startBsMusic();
