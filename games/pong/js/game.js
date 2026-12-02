const config = JSON.parse(sessionStorage.getItem("pongConfig")) || {
  gameMode: "pvp",
  orientation: "vertical",
  paddleSize: 100,
  ballSpeed: "normal",
};

const isMobile = window.matchMedia("(max-aspect-ratio: 1/1)").matches;
if (isMobile) {
  config.orientation = "horizontal";
}

const speedSettings = {
  slow: 4,
  normal: 6,
  fast: 8,
  insane: 12,
};

const ballSpeed = speedSettings[config.ballSpeed];
const TARGET_FRAME_MS = 1000 / 60;
const MAX_FRAME_SCALE = 2;
const MAX_DPR = 3;
const START_HINT = "Espace, clic ou tap pour lancer la balle";
const HEART_PATH =
  "M12 21s-7.5-4.6-9.5-9.2C1.1 8.4 3.2 5 6.6 5c2 0 3.5 1.1 5.4 3.2C13.9 6.1 15.4 5 17.4 5c3.4 0 5.5 3.4 4.1 6.8C19.5 16.4 12 21 12 21z";

const $ = (id) => document.getElementById(id);

const canvas = $("gameCanvas");
const ctx = canvas.getContext("2d");

const isVertical = config.orientation === "vertical";
const GAME_WIDTH = isVertical ? 800 : 600;
const GAME_HEIGHT = isVertical ? 600 : 800;

canvas.width = GAME_WIDTH;
canvas.height = GAME_HEIGHT;

const paddleSpeed = 1;

if (!isVertical) {
  document.body.classList.add("horizontal");
}

const pauseOverlay = $("pauseOverlay");
const rulesOverlay = $("rulesOverlay");
const gameOverOverlay = $("gameOverOverlay");
const statusLine = $("statusLine");
const stage = $("stage");

const player1Name = "Joueur 1";
const player2Name = config.gameMode === "ai" ? "IA" : "Joueur 2";

const newState = () => ({
  score1: 0,
  score2: 0,
  lives1: 3,
  lives2: 3,
  isPaused: false,
  isGameOver: false,
  ballLaunched: false,
  winner: null,
});

const newTouch = () => ({
  touching: false,
  id: null,
  startY: 0,
  startX: 0,
  currentY: 0,
  currentX: 0,
});

let gameState = newState();
const touchState = { player1: newTouch(), player2: newTouch() };

const pixelScale = () => canvas.width / GAME_WIDTH;

function roundedRect(x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) {
    ctx.roundRect(x, y, w, h, r);
  } else {
    ctx.rect(x, y, w, h);
  }
}

class Paddle {
  constructor(isPlayer1) {
    this.isPlayer1 = isPlayer1;
    this.speed = 8;

    if (isVertical) {
      this.width = 15;
      this.height = config.paddleSize;
    } else {
      this.width = config.paddleSize;
      this.height = 15;
    }

    this.place();
  }

  place() {
    if (isVertical) {
      this.x = this.isPlayer1 ? 30 : GAME_WIDTH - 30 - this.width;
      this.y = GAME_HEIGHT / 2 - this.height / 2;
      this.dy = 0;
    } else {
      this.x = GAME_WIDTH / 2 - this.width / 2;
      this.y = this.isPlayer1 ? GAME_HEIGHT - 30 - this.height : 30;
      this.dx = 0;
    }
  }

  draw() {
    const light = this.isPlayer1 ? "#a8e4fb" : "#fff0a0";
    const base = this.isPlayer1 ? "#5bc8f5" : "#ffd84d";
    const gradient = ctx.createLinearGradient(
      this.x,
      this.y,
      this.x + this.width,
      this.y + this.height,
    );
    gradient.addColorStop(0, light);
    gradient.addColorStop(1, base);

    ctx.save();
    ctx.shadowColor = base;
    ctx.shadowBlur = 14 * pixelScale();
    ctx.fillStyle = gradient;
    roundedRect(this.x, this.y, this.width, this.height, 6);
    ctx.fill();
    ctx.restore();
  }

  move(frameScale = 1) {
    if (isVertical) {
      this.y += this.dy * frameScale;
      if (this.y < 0) this.y = 0;
      if (this.y + this.height > GAME_HEIGHT)
        this.y = GAME_HEIGHT - this.height;
    } else {
      this.x += this.dx * frameScale;
      if (this.x < 0) this.x = 0;
      if (this.x + this.width > GAME_WIDTH) this.x = GAME_WIDTH - this.width;
    }
  }

  aiMove(ball) {
    const target = isVertical ? ball.y : ball.x;
    const paddleCenter = isVertical
      ? this.y + this.height / 2
      : this.x + this.width / 2;
    const diff = target - paddleCenter;

    if (Math.abs(diff) > 10) {
      if (isVertical) {
        this.dy = diff > 0 ? this.speed * 0.7 : -this.speed * 0.7;
      } else {
        this.dx = diff > 0 ? this.speed * 0.7 : -this.speed * 0.7;
      }
    } else {
      if (isVertical) {
        this.dy = 0;
      } else {
        this.dx = 0;
      }
    }
  }
}

class Ball {
  constructor() {
    this.radius = 10;
    this.reset();
  }

  reset() {
    this.x = GAME_WIDTH / 2;
    this.y = GAME_HEIGHT / 2;
    this.dx = 0;
    this.dy = 0;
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
    const angle = (Math.random() * Math.PI) / 3 - Math.PI / 6;

    if (isVertical) {
      const direction = Math.random() < 0.5 ? -1 : 1;
      this.dx = Math.cos(angle) * ballSpeed * direction;
      this.dy = Math.sin(angle) * ballSpeed;
    } else {
      const direction = Math.random() < 0.5 ? -1 : 1;
      this.dx = Math.sin(angle) * ballSpeed;
      this.dy = Math.cos(angle) * ballSpeed * direction;
    }
  }

  move(frameScale = 1) {
    this.x += this.dx * frameScale;
    this.y += this.dy * frameScale;

    if (isVertical) {
      if (this.y - this.radius < 0 || this.y + this.radius > GAME_HEIGHT) {
        this.dy = -this.dy;
        this.y =
          this.y < GAME_HEIGHT / 2 ? this.radius : GAME_HEIGHT - this.radius;
      }

      this.checkPaddleCollision(paddle1);
      this.checkPaddleCollision(paddle2);

      if (this.x - this.radius < 0) {
        loseLife(1);
      } else if (this.x + this.radius > GAME_WIDTH) {
        loseLife(2);
      }
    } else {
      if (this.x - this.radius < 0 || this.x + this.radius > GAME_WIDTH) {
        this.dx = -this.dx;
        this.x =
          this.x < GAME_WIDTH / 2 ? this.radius : GAME_WIDTH - this.radius;
      }

      this.checkPaddleCollision(paddle1);
      this.checkPaddleCollision(paddle2);

      if (this.y - this.radius < 0) {
        loseLife(2);
      } else if (this.y + this.radius > GAME_HEIGHT) {
        loseLife(1);
      }
    }
  }

  checkPaddleCollision(paddle) {
    if (
      this.x + this.radius > paddle.x &&
      this.x - this.radius < paddle.x + paddle.width &&
      this.y + this.radius > paddle.y &&
      this.y - this.radius < paddle.y + paddle.height
    ) {
      if (isVertical) {
        const hitPos = (this.y - paddle.y) / paddle.height;
        const angle = (hitPos - 0.5) * (Math.PI * 0.6);

        const speed = Math.sqrt(this.dx * this.dx + this.dy * this.dy);
        this.dx = Math.cos(angle) * speed * (paddle.isPlayer1 ? 1 : -1);
        this.dy = Math.sin(angle) * speed;

        this.x = paddle.isPlayer1
          ? paddle.x + paddle.width + this.radius
          : paddle.x - this.radius;
      } else {
        const hitPos = (this.x - paddle.x) / paddle.width;
        const angle = (hitPos - 0.5) * (Math.PI * 0.6);

        const speed = Math.sqrt(this.dx * this.dx + this.dy * this.dy);
        this.dx = Math.sin(angle) * speed;
        this.dy = Math.cos(angle) * speed * (paddle.isPlayer1 ? -1 : 1);

        this.y = paddle.isPlayer1
          ? paddle.y - this.radius
          : paddle.y + paddle.height + this.radius;
      }
    }
  }
}

const paddle1 = new Paddle(true);
const paddle2 = new Paddle(false);
const ball = new Ball();

function heartsMarkup(count) {
  const on = Math.max(0, Math.min(3, count));
  const heart = (cls) =>
    `<svg class="heart${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${HEART_PATH}"/></svg>`;
  return heart("").repeat(on) + heart(" off").repeat(3 - on);
}

function setStatus(text) {
  statusLine.textContent = text;
}

function updateHUD() {
  $("score1").textContent = gameState.score1;
  $("score2").textContent = gameState.score2;
  $("player1Lives").innerHTML = heartsMarkup(gameState.lives1);
  $("player2Lives").innerHTML = heartsMarkup(gameState.lives2);
}

function setupLabels() {
  $("namesLabel").textContent = `${player1Name} · ${player2Name}`;
  $("lives1Label").textContent = `Vies · ${player1Name}`;
  $("lives2Label").textContent = `Vies · ${player2Name}`;
  $("aiRule").hidden = config.gameMode !== "ai";

  const keys1 = isVertical ? "W / S" : "A / D";
  const keys2 = isVertical ? "↑ / ↓" : "← / →";
  const move = isVertical ? "monter / descendre" : "gauche / droite";

  $("controlsList").innerHTML =
    `<li><strong>Joueur 1 · ${keys1}</strong> – ${move}</li>` +
    (config.gameMode === "pvp"
      ? `<li><strong>Joueur 2 · ${keys2}</strong> – ${move}</li>`
      : "") +
    `<li><strong>Écran tactile</strong> – glisser le doigt dans sa moitié</li>` +
    `<li><strong>Espace · clic · tap</strong> – lancer la balle</li>` +
    `<li><strong>Échap</strong> – pause</li>`;
}

function loseLife(player) {
  if (player === 1) {
    gameState.lives1--;
    gameState.score2++;
  } else {
    gameState.lives2--;
    gameState.score1++;
  }

  gameState.ballLaunched = false;
  ball.reset();

  if (gameState.lives1 <= 0 || gameState.lives2 <= 0) {
    gameOver();
  } else {
    setStatus(START_HINT);
  }

  updateHUD();
}

function gameOver() {
  gameState.isGameOver = true;
  gameState.winner = gameState.lives1 > 0 ? 1 : 2;
  setStatus("");

  const winnerName = gameState.winner === 1 ? player1Name : player2Name;
  const defeat = gameState.winner !== 1 && config.gameMode === "ai";

  $("goEmoji").textContent = defeat ? "💀" : "🏆";
  $("winnerTitle").textContent = defeat ? "Défaite" : "Victoire !";
  $("winnerText").textContent = winnerName + " gagne !";
  $("finalScore1").textContent = gameState.score1;
  $("finalScore2").textContent = gameState.score2;
  gameOverOverlay.classList.add("open");

  const wonVsAi = config.gameMode === "ai" && gameState.winner === 1;
  import("../../../js/utils/dailyChallenge.js")
    .then((m) =>
      m.checkDailyChallenge({
        gameId: "pong",
        wonVsAi,
        ballSpeed: config.ballSpeed,
        paddleSize: config.paddleSize,
      }),
    )
    .catch(() => {});
}

function launchBall() {
  if (
    gameState.ballLaunched ||
    gameState.isPaused ||
    gameState.isGameOver
  ) {
    return;
  }
  ball.launch();
  gameState.ballLaunched = true;
  setStatus("");
}

function pauseGame(showMenu = true) {
  if (gameState.isPaused || gameState.isGameOver) return;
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
  touchState.player1 = newTouch();
  touchState.player2 = newTouch();
  paddle1.place();
  paddle2.place();
  ball.reset();
  pauseOverlay.classList.remove("open");
  rulesOverlay.classList.remove("open");
  gameOverOverlay.classList.remove("open");
  setStatus(START_HINT);
  updateHUD();
}

let keys = {};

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

stage.addEventListener("pointerdown", (e) => {
  if (e.button === 0) launchBall();
});

const touchControls = $("touchControls");
const touchListenerOptions = { passive: false };

touchControls.className = `touch-controls ${config.orientation}`;

function bindTouch(element, state) {
  element.addEventListener(
    "touchstart",
    (e) => {
      e.preventDefault();
      for (const touch of e.changedTouches) {
        state.touching = true;
        state.id = touch.identifier;
        state.startY = touch.clientY;
        state.startX = touch.clientX;
        state.currentY = touch.clientY;
        state.currentX = touch.clientX;
        launchBall();
      }
    },
    touchListenerOptions,
  );

  element.addEventListener(
    "touchmove",
    (e) => {
      e.preventDefault();
      for (const touch of e.changedTouches) {
        if (state.touching && touch.identifier === state.id) {
          state.currentY = touch.clientY;
          state.currentX = touch.clientX;
        }
      }
    },
    touchListenerOptions,
  );

  const release = (e) => {
    e.preventDefault();
    for (const touch of e.changedTouches) {
      if (touch.identifier === state.id) {
        state.touching = false;
      }
    }
  };

  element.addEventListener("touchend", release, touchListenerOptions);
  element.addEventListener("touchcancel", release, touchListenerOptions);
}

bindTouch($("player1Touch"), touchState.player1);
bindTouch($("player2Touch"), touchState.player2);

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
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
  const w = Math.max(1, Math.round(rect.width * dpr));
  const h = Math.max(1, Math.round(rect.height * dpr));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
}

new ResizeObserver(fitCanvas).observe(canvas);
fitCanvas();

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

  if (gameState.isPaused || gameState.isGameOver) {
    requestAnimationFrame(update);
    return;
  }

  if (isVertical) {
    if (keys["w"] || keys["W"]) {
      paddle1.dy = -paddle1.speed;
    } else if (keys["s"] || keys["S"]) {
      paddle1.dy = paddle1.speed;
    } else {
      paddle1.dy = 0;
    }
  } else {
    if (keys["a"] || keys["A"]) {
      paddle1.dx = -paddle1.speed;
    } else if (keys["d"] || keys["D"]) {
      paddle1.dx = paddle1.speed;
    } else {
      paddle1.dx = 0;
    }
  }

  if (touchState.player1.touching) {
    if (isVertical) {
      const deltaY = touchState.player1.currentY - touchState.player1.startY;
      paddle1.y += deltaY * paddleSpeed;
      paddle1.y = Math.max(
        0,
        Math.min(GAME_HEIGHT - paddle1.height, paddle1.y),
      );
      touchState.player1.startY = touchState.player1.currentY;
    } else {
      const deltaX = touchState.player1.currentX - touchState.player1.startX;
      paddle1.x += deltaX * paddleSpeed;
      paddle1.x = Math.max(0, Math.min(GAME_WIDTH - paddle1.width, paddle1.x));
      touchState.player1.startX = touchState.player1.currentX;
    }
  }

  paddle1.move(frameScale);

  if (config.gameMode === "pvp") {
    if (isVertical) {
      if (keys["ArrowUp"]) {
        paddle2.dy = -paddle2.speed;
      } else if (keys["ArrowDown"]) {
        paddle2.dy = paddle2.speed;
      } else {
        paddle2.dy = 0;
      }
    } else {
      if (keys["ArrowLeft"]) {
        paddle2.dx = -paddle2.speed;
      } else if (keys["ArrowRight"]) {
        paddle2.dx = paddle2.speed;
      } else {
        paddle2.dx = 0;
      }
    }

    if (touchState.player2.touching) {
      if (isVertical) {
        const deltaY = touchState.player2.currentY - touchState.player2.startY;
        paddle2.y += deltaY * paddleSpeed;
        paddle2.y = Math.max(
          0,
          Math.min(GAME_HEIGHT - paddle2.height, paddle2.y),
        );
        touchState.player2.startY = touchState.player2.currentY;
      } else {
        const deltaX = touchState.player2.currentX - touchState.player2.startX;
        paddle2.x += deltaX * paddleSpeed;
        paddle2.x = Math.max(
          0,
          Math.min(GAME_WIDTH - paddle2.width, paddle2.x),
        );
        touchState.player2.startX = touchState.player2.currentX;
      }
    }

    paddle2.move(frameScale);
  } else {
    if (gameState.ballLaunched) {
      paddle2.aiMove(ball);
      paddle2.move(frameScale);
    }
  }

  if (gameState.ballLaunched) {
    ball.move(frameScale);
  }

  requestAnimationFrame(update);
}

function draw() {
  ctx.setTransform(
    canvas.width / GAME_WIDTH,
    0,
    0,
    canvas.height / GAME_HEIGHT,
    0,
    0,
  );
  ctx.clearRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

  ctx.setLineDash([10, 10]);
  ctx.strokeStyle = "rgba(141, 200, 232, 0.35)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (isVertical) {
    ctx.moveTo(GAME_WIDTH / 2, 0);
    ctx.lineTo(GAME_WIDTH / 2, GAME_HEIGHT);
  } else {
    ctx.moveTo(0, GAME_HEIGHT / 2);
    ctx.lineTo(GAME_WIDTH, GAME_HEIGHT / 2);
  }
  ctx.stroke();
  ctx.setLineDash([]);

  paddle1.draw();
  paddle2.draw();
  ball.draw();

  requestAnimationFrame(draw);
}

setupLabels();
setStatus(START_HINT);
updateHUD();
update();
draw();
