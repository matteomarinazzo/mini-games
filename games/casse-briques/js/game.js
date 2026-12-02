import {
  fix_padding,
  fix_offsetX,
  fix_offsetY,
  fix_brickWidth,
  fix_brickHeight,
  canvasWidth,
  config,
} from "./common.js";

const difficultySettings = {
  easy: { ballSpeed: 4, paddleWidth: 120, paddleSpeed: 8 },
  medium: { ballSpeed: 6, paddleWidth: 100, paddleSpeed: 10 },
  hard: { ballSpeed: 8, paddleWidth: 80, paddleSpeed: 12 },
  insane: { ballSpeed: 10, paddleWidth: 60, paddleSpeed: 14 },
};

const settings = difficultySettings[config.difficulty];
const TARGET_FRAME_MS = 1000 / 60;
const MAX_FRAME_SCALE = 2;
const MAX_DPR = 3;
const TAP_MAX_DURATION = 200;
const TAP_MAX_MOVE = 10;
const START_HINT = "Espace, clic ou tap pour lancer la balle";
const HEART_PATH =
  "M12 21s-7.5-4.6-9.5-9.2C1.1 8.4 3.2 5 6.6 5c2 0 3.5 1.1 5.4 3.2C13.9 6.1 15.4 5 17.4 5c3.4 0 5.5 3.4 4.1 6.8C19.5 16.4 12 21 12 21z";
const FONT = "'Fredoka', 'Nunito', 'Trebuchet MS', 'Segoe UI', system-ui, sans-serif";

const $ = (id) => document.getElementById(id);

const canvas = $("gameCanvas");
const ctx = canvas.getContext("2d");
const court = $("court");
const board = $("board");
const stage = $("stage");
const statusLine = $("statusLine");
const pauseOverlay = $("pauseOverlay");
const rulesOverlay = $("rulesOverlay");
const gameOverOverlay = $("gameOverOverlay");

const W = canvasWidth;
let H = 600;
let viewScale = 1;

board.style.setProperty("--cw", W + "px");

const brickColors = [
  { bg: "#ff9696", dark: "#e07878" },
  { bg: "#ffe273", dark: "#e0c458" },
  { bg: "#96e2c4", dark: "#78c4a6" },
  { bg: "#86d0f4", dark: "#68b2d6" },
  { bg: "#b9a6f5", dark: "#9b88d7" },
];

const newState = () => ({
  score: 0,
  lives: 3,
  bricks: [],
  ball: null,
  paddle: null,
  isPaused: false,
  isGameOver: false,
  isWin: false,
  ballLaunched: false,
});

let gameState = newState();

const pixelScale = () => canvas.width / W;

function roundedRect(x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) {
    ctx.roundRect(x, y, w, h, r);
  } else {
    ctx.rect(x, y, w, h);
  }
}

class Paddle {
  constructor() {
    this.width = settings.paddleWidth;
    this.height = 15;
    this.x = W / 2 - this.width / 2;
    this.y = H - 30;
    this.speed = settings.paddleSpeed;
    this.dx = 0;
  }

  draw() {
    const gradient = ctx.createLinearGradient(
      this.x,
      this.y,
      this.x + this.width,
      this.y + this.height,
    );
    gradient.addColorStop(0, "#a8e4fb");
    gradient.addColorStop(1, "#5bc8f5");

    ctx.save();
    ctx.shadowColor = "#5bc8f5";
    ctx.shadowBlur = 14 * pixelScale();
    ctx.fillStyle = gradient;
    roundedRect(this.x, this.y, this.width, this.height, 6);
    ctx.fill();
    ctx.restore();
  }

  move(frameScale = 1) {
    this.x += this.dx * frameScale;

    if (this.x < 0) this.x = 0;
    if (this.x + this.width > W) this.x = W - this.width;
  }
}

class Ball {
  constructor() {
    this.radius = 8;
    this.x = W / 2;
    this.y = H - 55;
    this.dx = 0;
    this.dy = 0;
    this.speed = settings.ballSpeed;
  }

  draw() {
    const gradient = ctx.createRadialGradient(
      this.x - this.radius / 3,
      this.y - this.radius / 3,
      0,
      this.x,
      this.y,
      this.radius,
    );
    gradient.addColorStop(0, "#ffffff");
    gradient.addColorStop(1, "#bfe9fb");

    ctx.save();
    ctx.shadowColor = "rgba(224, 244, 255, 0.9)";
    ctx.shadowBlur = 16 * pixelScale();
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fillStyle = gradient;
    ctx.fill();
    ctx.restore();
  }

  launch() {
    const angle = -Math.PI / 3 + (Math.random() * Math.PI) / 3;
    this.dx = Math.sin(angle) * this.speed;
    this.dy = -Math.cos(angle) * this.speed;
  }

  move(frameScale = 1) {
    this.x += this.dx * frameScale;
    this.y += this.dy * frameScale;

    if (this.x - this.radius < 0 || this.x + this.radius > W) {
      this.dx = -this.dx;
      this.x = this.x < W / 2 ? this.radius : W - this.radius;
    }

    if (this.y - this.radius < 0) {
      this.dy = -this.dy;
      this.y = this.radius;
    }

    if (
      this.y + this.radius > gameState.paddle.y &&
      this.y - this.radius < gameState.paddle.y + gameState.paddle.height &&
      this.x > gameState.paddle.x &&
      this.x < gameState.paddle.x + gameState.paddle.width
    ) {
      const hitPos = (this.x - gameState.paddle.x) / gameState.paddle.width;
      const angle = (hitPos - 0.5) * (Math.PI * 0.6);

      this.dx = Math.sin(angle) * this.speed;
      this.dy = -Math.abs(Math.cos(angle) * this.speed);
      this.y = gameState.paddle.y - this.radius;
    }

    if (this.y - this.radius > H) {
      loseLife();
    }
  }
}

class Brick {
  constructor(x, y, lives) {
    this.x = x;
    this.y = y;
    this.width = fix_brickWidth;
    this.height = fix_brickHeight;
    this.maxLives = lives;
    this.lives = lives;
    this.visible = true;
  }

  draw() {
    if (!this.visible) return;

    const colorIndex = Math.min(this.lives - 1, brickColors.length - 1);
    const colors = brickColors[colorIndex];

    ctx.fillStyle = colors.bg;
    roundedRect(this.x, this.y, this.width, this.height, 4);
    ctx.fill();

    ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
    roundedRect(this.x, this.y, this.width, this.height / 3, 4);
    ctx.fill();

    ctx.fillStyle = colors.dark;
    ctx.fillRect(this.x + 2, this.y + this.height - 2, this.width - 4, 2);

    if (this.maxLives > 1) {
      ctx.fillStyle = "#1d2b44";
      ctx.font = `700 ${Math.min(12, this.height - 2)}px ${FONT}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(
        this.lives,
        this.x + this.width / 2,
        this.y + this.height / 2,
      );
    }
  }

  hit() {
    this.lives--;
    if (this.lives <= 0) {
      this.visible = false;
      gameState.score += 10 * this.maxLives;
      updateHUD();
      checkWin();
    } else {
      gameState.score += 5;
      updateHUD();
    }
  }
}

function init() {
  createBricks();
  gameState.paddle = new Paddle();
  gameState.ball = new Ball();
  setStatus(START_HINT);
  updateHUD();
}

function createBricks() {
  gameState.bricks = [];

  for (let row = 0; row < config.height; row++) {
    for (let col = 0; col < config.width; col++) {
      const x = col * (fix_brickWidth + fix_padding) + fix_offsetX;
      const y = row * (fix_brickHeight + fix_padding) + fix_offsetY;
      gameState.bricks.push(new Brick(x, y, config.brickLives));
    }
  }
}

function checkBrickCollisions() {
  gameState.bricks.forEach((brick) => {
    if (!brick.visible) return;

    const ball = gameState.ball;

    if (
      ball.x + ball.radius > brick.x &&
      ball.x - ball.radius < brick.x + brick.width &&
      ball.y + ball.radius > brick.y &&
      ball.y - ball.radius < brick.y + brick.height
    ) {
      const overlapLeft = ball.x + ball.radius - brick.x;
      const overlapRight = brick.x + brick.width - (ball.x - ball.radius);
      const overlapTop = ball.y + ball.radius - brick.y;
      const overlapBottom = brick.y + brick.height - (ball.y - ball.radius);

      const minOverlap = Math.min(
        overlapLeft,
        overlapRight,
        overlapTop,
        overlapBottom,
      );

      if (minOverlap === overlapLeft || minOverlap === overlapRight) {
        ball.dx = -ball.dx;
      } else {
        ball.dy = -ball.dy;
      }

      brick.hit();
    }
  });
}

function setStatus(text) {
  statusLine.textContent = text;
}

function heartsMarkup(count) {
  const on = Math.max(0, Math.min(3, count));
  const heart = (cls) =>
    `<svg class="heart${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${HEART_PATH}"/></svg>`;
  return heart("").repeat(on) + heart(" off").repeat(3 - on);
}

function updateHUD() {
  $("score").textContent = gameState.score;
  $("hearts").innerHTML = heartsMarkup(gameState.lives);
  $("bricksRemaining").textContent = gameState.bricks.filter(
    (b) => b.visible,
  ).length;
}

function loseLife() {
  gameState.lives--;
  gameState.ballLaunched = false;

  if (gameState.lives <= 0) {
    gameOver();
  } else {
    resetBall();
    setStatus(START_HINT);
  }

  updateHUD();
}

function resetBall() {
  gameState.ball = new Ball();
}

function checkWin() {
  const remaining = gameState.bricks.filter((b) => b.visible).length;
  if (remaining === 0) {
    win();
  }
}

function showEnd(emoji, title, button) {
  $("goEmoji").textContent = emoji;
  $("goTitle").textContent = title;
  $("retryBtn").textContent = button;
  $("finalScore").textContent = gameState.score;
  setStatus("");
  gameOverOverlay.classList.add("open");
}

function win() {
  gameState.isWin = true;
  showEnd("🎉", "Victoire !", "Rejouer");

  const noLifeLost = gameState.lives === 3;

  import("../../../js/utils/dailyChallenge.js")
    .then((m) =>
      m.checkDailyChallenge({
        gameId: "casse-brique",
        score: gameState.score,
        noLifeLost,
        brickResistance: config.brickLives,
        difficulty: config.difficulty,
      }),
    )
    .catch(() => {});
}

function gameOver() {
  gameState.isGameOver = true;
  showEnd("💀", "Game Over", "Réessayer");
}

function launchBall() {
  if (
    gameState.ballLaunched ||
    gameState.isPaused ||
    gameState.isGameOver ||
    gameState.isWin
  ) {
    return;
  }
  gameState.ball.launch();
  gameState.ballLaunched = true;
  setStatus("");
}

function pauseGame(showMenu = true) {
  if (gameState.isPaused || gameState.isGameOver || gameState.isWin) return;
  gameState.isPaused = true;
  if (showMenu) pauseOverlay.classList.add("open");
}

function resumeGame() {
  if (!gameState.isPaused) return;
  gameState.isPaused = false;
  pauseOverlay.classList.remove("open");
  rulesOverlay.classList.remove("open");
}

function restartGame() {
  gameState = newState();
  pauseOverlay.classList.remove("open");
  rulesOverlay.classList.remove("open");
  gameOverOverlay.classList.remove("open");
  init();
}

let keys = {};
let touchStartX = 0;
let touchStartTime = 0;
let isDragging = false;
const touchListenerOptions = { passive: false };

document.addEventListener("keydown", (e) => {
  keys[e.key] = true;

  if (e.key === " ") {
    e.preventDefault();
    launchBall();
  } else if (e.key === "Escape") {
    if (gameState.isPaused) {
      resumeGame();
    } else {
      pauseGame();
    }
  }
});

document.addEventListener("keyup", (e) => {
  keys[e.key] = false;
  if (e.key === " ") e.preventDefault();
});

window.addEventListener("blur", () => {
  keys = {};
});

function getCanvasX(clientX) {
  const rect = canvas.getBoundingClientRect();
  return ((clientX - rect.left) / rect.width) * W;
}

function clampPaddle() {
  if (gameState.paddle.x < 0) gameState.paddle.x = 0;
  if (gameState.paddle.x + gameState.paddle.width > W) {
    gameState.paddle.x = W - gameState.paddle.width;
  }
}

function movePaddleTo(x) {
  gameState.paddle.x = x - gameState.paddle.width / 2;
  clampPaddle();
}

canvas.addEventListener("mousemove", (e) => {
  movePaddleTo(getCanvasX(e.clientX));
});

stage.addEventListener("pointerdown", (e) => {
  if (e.pointerType === "mouse" && e.button === 0) launchBall();
});

canvas.addEventListener(
  "touchstart",
  (e) => {
    e.preventDefault();
    const touch = e.touches[0];

    touchStartX = getCanvasX(touch.clientX);
    touchStartTime = Date.now();
    isDragging = false;
  },
  touchListenerOptions,
);

canvas.addEventListener(
  "touchmove",
  (e) => {
    e.preventDefault();
    const touch = e.touches[0];
    const x = getCanvasX(touch.clientX);

    if (Math.abs(x - touchStartX) > TAP_MAX_MOVE) {
      isDragging = true;
    }

    movePaddleTo(x);
  },
  touchListenerOptions,
);

canvas.addEventListener(
  "touchend",
  (e) => {
    e.preventDefault();
    const duration = Date.now() - touchStartTime;

    if (!isDragging && duration < TAP_MAX_DURATION) {
      launchBall();
    }
  },
  touchListenerOptions,
);

canvas.addEventListener(
  "touchcancel",
  (e) => {
    e.preventDefault();
    isDragging = false;
  },
  touchListenerOptions,
);

$("pauseBtn").addEventListener("click", () => pauseGame());
$("rulesBtn").addEventListener("click", () => {
  pauseGame(false);
  rulesOverlay.classList.add("open");
});
$("rulesClose").addEventListener("click", resumeGame);
rulesOverlay.addEventListener("click", (e) => {
  if (e.target === rulesOverlay) resumeGame();
});
$("resumeBtn").addEventListener("click", resumeGame);
$("restartBtn").addEventListener("click", restartGame);
$("retryBtn").addEventListener("click", restartGame);

[$("menuBtn"), $("menuBtn2")].forEach((btn) => {
  btn.addEventListener("click", () => (window.location.href = "index.html"));
});

document.addEventListener("click", (e) => {
  const button = e.target.closest("button");
  if (button) button.blur();
});

function fitCanvas() {
  const rect = court.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
  viewScale = rect.width / W;
  H = rect.height / viewScale;
  const w = Math.max(1, Math.round(rect.width * dpr));
  const h = Math.max(1, Math.round(rect.height * dpr));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  if (gameState.paddle) gameState.paddle.y = H - 30;
}

new ResizeObserver(fitCanvas).observe(court);

let lastUpdateTime = null;

function update(timestamp) {
  const now = typeof timestamp === "number" ? timestamp : performance.now();
  const elapsed =
    lastUpdateTime === null ? TARGET_FRAME_MS : now - lastUpdateTime;
  lastUpdateTime = now;
  const frameScale = Math.min(
    Math.max(elapsed / TARGET_FRAME_MS, 0),
    MAX_FRAME_SCALE,
  );

  if (gameState.isPaused || gameState.isGameOver || gameState.isWin) {
    requestAnimationFrame(update);
    return;
  }

  if (keys["ArrowLeft"]) {
    gameState.paddle.dx = -gameState.paddle.speed;
  } else if (keys["ArrowRight"]) {
    gameState.paddle.dx = gameState.paddle.speed;
  } else {
    gameState.paddle.dx = 0;
  }

  gameState.paddle.move(frameScale);

  if (gameState.ballLaunched) {
    gameState.ball.move(frameScale);
    if (gameState.ballLaunched) checkBrickCollisions();
  } else {
    gameState.ball.x = gameState.paddle.x + gameState.paddle.width / 2;
    gameState.ball.y = gameState.paddle.y - gameState.ball.radius - 5;
  }

  requestAnimationFrame(update);
}

function draw() {
  const s = pixelScale();
  ctx.setTransform(s, 0, 0, s, 0, 0);
  ctx.clearRect(0, 0, W, H + 1);

  gameState.bricks.forEach((brick) => brick.draw());
  gameState.paddle.draw();
  gameState.ball.draw();

  requestAnimationFrame(draw);
}

fitCanvas();
init();
update();
draw();
