import { playFunfairSound } from '../../../js/utils/audio.js';
import { checkDailyChallenge } from '../../../js/utils/dailyChallenge.js';
import { initAudioControls } from './core/audioControls.js';

initAudioControls();

const STORAGE_KEYS = {
  MONEY: 'global_money',
  TICKETS: 'funfair_tickets',
  STATS: 'funfair_stats',
  GAME_STATS: 'funfair_stats_by_game'
};
let currentGameType = null;

const GAMES_CONFIG = {
  cups: { name: 'Pyramide de Gobelets', price: 1, tries: 3, reward: 2 },
  shooting: { name: 'Tir à la Cible', price: 5, tries: 5, maxReward: 15 },
  beerpong: { name: 'Beer Pong', price: 5, tries: 10, maxReward: 10 },
  darts: { name: 'Fléchettes', price: 2, tries: 3, maxReward: 5 },
  coverspot: { name: 'Couvre-Tout', price: 3, maxReward: 5 },
  highstriker: { name: 'Marteau de Force', price: 3, maxReward: 5 },
  balloonpop: { name: 'Ballons à Éclater', price: 5, maxReward: 8 },
  ringtoss: { name: 'Anneaux sur Piquets', price: 10, maxReward: 15 },
  fishing: { name: 'Pêche aux poissons', price: 3, tries: 3, maxReward: 7 }
};

function showPopup(title, message) {
  const overlay = document.getElementById('popupOverlay');
  const titleEl = document.getElementById('popupTitle');
  const messageEl = document.getElementById('popupMessage');
  const button = document.getElementById('popupButton');

  titleEl.textContent = title;
  messageEl.textContent = message;

  overlay.classList.add('show');

  return new Promise((resolve) => {
    button.onclick = () => {
      overlay.classList.remove('show');
      resolve();
    };

    overlay.onclick = (e) => {
      if (e.target === overlay) {
        overlay.classList.remove('show');
        resolve();
      }
    };
  });
}

function getTickets() {
  const tickets = localStorage.getItem(STORAGE_KEYS.TICKETS);
  return tickets !== null ? parseInt(tickets) : 0;
}

function setTickets(amount) {
  localStorage.setItem(STORAGE_KEYS.TICKETS, amount);
  updateTicketsDisplay();
}

function addTickets(amount) {
  const current = getTickets();
  setTickets(current + amount);

  checkDailyChallenge({
    gameId: 'funfair',
    totalTickets: getTickets(),
  });
}

function ticketsLabel(n) {
  return `${n} ticket${n > 1 ? 's' : ''}`;
}

function removeTickets(amount) {
  const current = getTickets();
  setTickets(Math.max(0, current - amount));
}

function updateTicketsDisplay() {
  const tickets = getTickets();
  document.getElementById('gameTickets').textContent = tickets;
}

function updateStats(won, ticketsWon) {
  const stats = localStorage.getItem(STORAGE_KEYS.STATS);
  const statsObj = stats ? JSON.parse(stats) : {
    totalGames: 0,
    totalWins: 0,
    totalTicketsWon: 0,
    biggestWin: 0,
    winStreak: 0
  };

  statsObj.totalGames++;
  if (won) {
    statsObj.totalWins++;
    statsObj.winStreak = (statsObj.winStreak || 0) + 1;
  } else {
    statsObj.winStreak = 0;
  }

  if (ticketsWon > 0) {
    statsObj.totalTicketsWon += ticketsWon;
    statsObj.biggestWin = Math.max(statsObj.biggestWin, ticketsWon);
  }

  localStorage.setItem(STORAGE_KEYS.STATS, JSON.stringify(statsObj));

  if (currentGameType) {
    let byGame = {};
    try { byGame = JSON.parse(localStorage.getItem(STORAGE_KEYS.GAME_STATS)) || {}; } catch (e) {}
    const gs = byGame[currentGameType] || { totalGames: 0, totalWins: 0, totalTicketsWon: 0, biggestWin: 0 };
    gs.totalGames++;
    if (won) gs.totalWins++;
    if (ticketsWon > 0) {
      gs.totalTicketsWon += ticketsWon;
      gs.biggestWin = Math.max(gs.biggestWin || 0, ticketsWon);
    }
    byGame[currentGameType] = gs;
    localStorage.setItem(STORAGE_KEYS.GAME_STATS, JSON.stringify(byGame));
  }

  if (won) {
    checkDailyChallenge({
      gameId: 'funfair',
      winStreak: statsObj.winStreak,
    });
  }
}

function init() {
  let gameType = sessionStorage.getItem('funfair_current_game');
  if (gameType) gameType = gameType.trim();

  if (!gameType || !GAMES_CONFIG[gameType]) {
    showPopup('Erreur', 'Type de jeu invalide !').then(() => {
      window.location.href = 'index.html';
    });
    return;
  }
  currentGameType = gameType;

  const config = GAMES_CONFIG[gameType];

  document.getElementById('gameTitle').textContent = config.name;
  document.getElementById('priceAmount').textContent = ticketsLabel(config.price);
  updateTicketsDisplay();

  document.getElementById(`${gameType}Game`).style.display = 'block';
  document.querySelector(`.rules-block[data-game="${gameType}"]`).hidden = false;
  document.getElementById('rulesTitle').textContent = `Règles : ${config.name}`;

  switch (gameType) {
    case 'cups':
      initCupsGame();
      break;
    case 'shooting':
      initShootingGame();
      break;
    case 'beerpong':
      initBeerpongGame();
      break;
    case 'darts':
      initDartsGame();
      break;
    case 'coverspot':
      initCoverSpotGame();
      break;
    case 'highstriker':
      initHighStrikerGame();
      break;
    case 'balloonpop':
      initBalloonPopGame();
      break;
    case 'ringtoss':
      initRingTossGame();
      break;
    case 'fishing':
      initFishingGame();
      break;
  }
}

let cupsGameState = {
  cups: [],
  cupStructure: [],
  clickTarget: null,
  tries: 3,
  finished: false,
  shooting: false,
  animationId: null
};

function initCupsGame() {
  const canvas = document.getElementById('cupsCanvas');
  const ctx = canvas.getContext('2d');

  cupsGameState.cups = [];
  cupsGameState.cupStructure = [];

  const rows = 6;
  const cupWidth = 50;
  const cupHeight = 60;
  const spacing = 52;
  const spacingY = 65;

  for (let row = 0; row < rows; row++) {
    const cupsInRow = rows - row;
    for (let col = 0; col < cupsInRow; col++) {
      const cup = {
        row: row,
        col: col,
        x: 300 + (col - (cupsInRow - 1) / 2) * spacing,
        y: 350 - row * spacingY,
        fallen: false,
        falling: false,
        fallProgress: 0,
        width: cupWidth,
        height: cupHeight
      };
      cupsGameState.cups.push(cup);
      cupsGameState.cupStructure.push(cup);
    }
  }

  cupsGameState.tries = 3;
  cupsGameState.finished = false;
  cupsGameState.shooting = false;
  cupsGameState.clickTarget = null;

  drawCupsGame(ctx, canvas);

  function getCanvasCoordinates(e, canvas) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    let clientX, clientY;

    if (e.touches && e.touches.length > 0) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else if (e.changedTouches && e.changedTouches.length > 0) {
      clientX = e.changedTouches[0].clientX;
      clientY = e.changedTouches[0].clientY;
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
    }

    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY
    };
  }

  canvas.onclick = (e) => {
    if (!cupsGameState.shooting && !cupsGameState.finished) {
      const coords = getCanvasCoordinates(e, canvas);
      cupsGameState.clickTarget = coords;
      shootCups(ctx, canvas);
    }
  };

  canvas.onmousemove = (e) => {
    if (!cupsGameState.shooting && !cupsGameState.finished) {
      const coords = getCanvasCoordinates(e, canvas);
      cupsGameState.clickTarget = coords;
      drawCupsGame(ctx, canvas);
    }
  };

  canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    if (!cupsGameState.shooting && !cupsGameState.finished) {
      const coords = getCanvasCoordinates(e, canvas);
      cupsGameState.clickTarget = coords;
      shootCups(ctx, canvas);
    }
  }, { passive: false });

  canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    if (!cupsGameState.shooting && !cupsGameState.finished) {
      const coords = getCanvasCoordinates(e, canvas);
      cupsGameState.clickTarget = coords;
      drawCupsGame(ctx, canvas);
    }
  }, { passive: false });

  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
  });

  const shootBtn = document.getElementById('cupsShootBtn');
  shootBtn.style.display = 'none';

  document.getElementById('cupsNewGameBtn').onclick = () => {
    const tickets = getTickets();
    if (tickets < 1) {
      showPopup('Tickets insuffisants', 'Vous n\'avez pas assez de tickets !');
      return;
    }
    removeTickets(1);
    if (cupsGameState.animationId) cancelAnimationFrame(cupsGameState.animationId);
    initCupsGame();
    document.getElementById('cupsResult').className = 'result-message';
    document.getElementById('cupsNewGameBtn').style.display = 'none';
  };
}

function drawCupsGame(ctx, canvas) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
  gradient.addColorStop(0, '#87ceeb');
  gradient.addColorStop(0.4, '#fef3c7');
  gradient.addColorStop(1, '#d4a574');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#8b4513';
  ctx.beginPath();
  ctx.moveTo(0, 350);
  ctx.lineTo(600, 350);
  ctx.lineTo(600, 500);
  ctx.lineTo(0, 500);
  ctx.closePath();
  ctx.fill();

  const sortedCups = [...cupsGameState.cups].sort((a, b) => (b.depth || 0) - (a.depth || 0));

  sortedCups.forEach((cup) => {
    if (!cup.fallen) {
      const w = cup.width;
      const h = cup.height;

      if (cup.falling) {
        cup.fallProgress += 0.15;
        const fallOffset = cup.fallProgress * 50;
        const rotation = cup.fallProgress * 90;

        ctx.save();
        ctx.translate(cup.x, cup.y + fallOffset);
        ctx.rotate((rotation * Math.PI) / 180);
        ctx.globalAlpha = Math.max(0.3, 1 - cup.fallProgress);

        ctx.fillStyle = '#dc2626';
        ctx.fillRect(-w / 2, -h / 2, w, h);

        ctx.restore();

        if (cup.fallProgress >= 1) {
          cup.fallen = true;
          cup.falling = false;
        }
      } else {
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.moveTo(cup.x - w / 2 + 3, cup.y + h);
        ctx.lineTo(cup.x - w / 2, cup.y);
        ctx.lineTo(cup.x + w / 2, cup.y);
        ctx.lineTo(cup.x + w / 2 - 3, cup.y + h);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#b91c1c';
        ctx.fillRect(cup.x - w / 2 - 2, cup.y - 4, w + 4, 4);

        ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
        ctx.fillRect(cup.x - w / 2 + 4, cup.y + 5, 6, 20);
      }
    }
  });

  if (!cupsGameState.shooting && cupsGameState.clickTarget) {
    const target = cupsGameState.clickTarget;

    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(target.x - 20, target.y);
    ctx.lineTo(target.x + 20, target.y);
    ctx.moveTo(target.x, target.y - 20);
    ctx.lineTo(target.x, target.y + 20);
    ctx.stroke();

    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.arc(target.x, target.y, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(16, 185, 129, 0.3)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(300, canvas.height);
    ctx.lineTo(target.x, target.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  if (!cupsGameState.shooting && !cupsGameState.finished) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.font = 'bold 16px Poppins';
    ctx.textAlign = 'center';
    ctx.fillText('Touchez pour lancer la balle', 300, 30);
  }
}

function shootCups(ctx, canvas) {
  if (cupsGameState.finished || cupsGameState.shooting || !cupsGameState.clickTarget) return;

  cupsGameState.shooting = true;
  playFunfairSound('throw');

  const startX = 300;
  const startY = canvas.height;
  const targetX = cupsGameState.clickTarget.x;
  const targetY = cupsGameState.clickTarget.y;

  const ballRadius = 30;
  let hitCups = [];
  cupsGameState.cups.forEach(cup => {
    if (!cup.fallen && !cup.falling) {
      const w = cup.width;
      const h = cup.height;

      if (Math.abs(targetX - cup.x) < w / 2 + ballRadius &&
        targetY >= cup.y - ballRadius && targetY <= cup.y + h + ballRadius) {
        hitCups.push(cup);
      }
    }
  });

  const dx = targetX - startX;
  const dy = targetY - startY;
  const steps = 60;
  const stepX = dx / steps;
  const stepY = dy / steps;

  const ball = {
    x: startX,
    y: startY,
    step: 0
  };

  const animate = () => {
    ball.step++;
    ball.x += stepX;
    ball.y += stepY;

    const progress = ball.step / steps;
    const ballSize = 30 * (1 - progress * 0.7);

    drawCupsGame(ctx, canvas);

    const gradient = ctx.createRadialGradient(ball.x - 3, ball.y - 3, 1, ball.x, ball.y, ballSize);
    gradient.addColorStop(0, '#fff9c4');
    gradient.addColorStop(0.3, '#fbbf24');
    gradient.addColorStop(1, '#f59e0b');

    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ballSize, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.beginPath();
    ctx.arc(ball.x - ballSize / 3, ball.y - ballSize / 3, ballSize / 3, 0, Math.PI * 2);
    ctx.fill();

    if (ball.step < steps) {
      requestAnimationFrame(animate);
    } else {
      if (hitCups.length > 0) {
        playFunfairSound('cupsCrash');
        hitCups.forEach(cup => {
          cup.falling = true;
          applyCupPhysics(cup);
        });
        animateFallingCups(ctx, canvas);
      } else {
        finishShot(ctx, canvas);
      }
    }
  };

  requestAnimationFrame(animate);
}

function applyCupPhysics(hitCup) {
  const hitRow = hitCup.row;
  const hitCol = hitCup.col;

  cupsGameState.cups.forEach(cup => {
    if (cup.row > hitRow && !cup.fallen && !cup.falling) {
      const isSupportedByHitCup =
        (cup.row === hitRow + 1) &&
        (cup.col === hitCol || cup.col === hitCol - 1);

      if (isSupportedByHitCup) {
        const leftSupport = cupsGameState.cups.find(c =>
          c.row === cup.row - 1 &&
          c.col === cup.col &&
          !c.fallen &&
          !c.falling
        );

        const rightSupport = cupsGameState.cups.find(c =>
          c.row === cup.row - 1 &&
          c.col === cup.col + 1 &&
          !c.fallen &&
          !c.falling
        );

        if (!leftSupport && !rightSupport) {
          cup.falling = true;
          applyCupPhysics(cup);
        }
      }
    }
  });
}

function animateFallingCups(ctx, canvas) {
  const animate = () => {
    let stillFalling = false;

    cupsGameState.cups.forEach(cup => {
      if (cup.falling) {
        stillFalling = true;
      }
    });

    drawCupsGame(ctx, canvas);

    if (stillFalling) {
      requestAnimationFrame(animate);
    } else {
      finishShot(ctx, canvas);
    }
  };

  requestAnimationFrame(animate);
}

function finishShot(ctx, canvas) {
  cupsGameState.shooting = false;
  cupsGameState.tries--;

  document.getElementById('cupsTriesDisplay').textContent = `Essais restants : ${cupsGameState.tries}`;

  const allFallen = cupsGameState.cups.every(cup => cup.fallen);

  if (allFallen) {
    cupsGameState.finished = true;
    addTickets(2);
    updateStats(true, 2);
    playFunfairSound('win');
    showResult('cupsResult', 'win', `Victoire ! Tous les gobelets sont tombés ! +${ticketsLabel(2)}`);
    document.getElementById('cupsNewGameBtn').style.display = 'block';
    createConfetti();
  } else if (cupsGameState.tries === 0) {
    cupsGameState.finished = true;
    updateStats(false, 0);
    playFunfairSound('lose');
    const fallen = cupsGameState.cups.filter(c => c.fallen).length;
    showResult('cupsResult', 'lose', `Perdu ! ${fallen}/21 gobelets tombés.`);
    document.getElementById('cupsNewGameBtn').style.display = 'block';
  }

  drawCupsGame(ctx, canvas);
}
let shootingGameState = {
  tries: 5,
  score: 0,
  finished: false,
  targetX: 300,
  targetVelocity: 5,
  shooting: false,
  animationId: null,
  startTime: 0
};

function initShootingGame() {
  const canvas = document.getElementById('shootingCanvas');
  const ctx = canvas.getContext('2d');

  shootingGameState = {
    tries: 5,
    score: 0,
    finished: false,
    targetX: 300,
    targetVelocity: 5,
    shooting: false,
    startTime: Date.now(),
    impacts: []
  };

  function animateGame() {
    if (!shootingGameState.finished) {
      if (!shootingGameState.shooting) {
        shootingGameState.targetX += shootingGameState.targetVelocity;

        if (shootingGameState.targetX <= 150 || shootingGameState.targetX >= 450) {
          shootingGameState.targetVelocity *= -1;
        }
      }

      drawShootingGame(ctx, canvas);
      shootingGameState.animationId = requestAnimationFrame(animateGame);
    }
  }

  animateGame();

  canvas.onclick = () => shootTarget(ctx, canvas);
  canvas.ontouchstart = (e) => {
    e.preventDefault();
    shootTarget(ctx, canvas);
  };

  document.getElementById('shootingNewGameBtn').onclick = () => {
    const tickets = getTickets();
    if (tickets < 5) {
      showPopup('Tickets insuffisants', 'Vous n\'avez pas assez de tickets !');
      return;
    }
    removeTickets(5);
    if (shootingGameState.animationId) cancelAnimationFrame(shootingGameState.animationId);
    initShootingGame();
    document.getElementById('shootingResult').className = 'result-message';
    document.getElementById('shootingNewGameBtn').style.display = 'none';
  };
}

function getCrosshairPosition() {
  const time = (Date.now() - shootingGameState.startTime) / 1000;
  const offsetX = Math.sin(time * 1.5) * 15;
  const offsetY = Math.sin(time * 3) * 10;

  return {
    x: 300 + offsetX,
    y: 300 + offsetY
  };
}

function drawShootingGame(ctx, canvas) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const centerX = shootingGameState.targetX;
  const centerY = 300;

  const circles = [
    { radius: 30, color: '#ffffff' },
    { radius: 22, color: '#dc2626' },
    { radius: 15, color: '#ffffff' },
    { radius: 8, color: '#dc2626' },
    { radius: 4, color: '#fbbf24' }
  ];

  circles.forEach(circle => {
    ctx.fillStyle = circle.color;
    ctx.beginPath();
    ctx.arc(centerX, centerY, circle.radius, 0, Math.PI * 2);
    ctx.fill();
  });

  shootingGameState.impacts.forEach(impact => {
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(centerX + impact.dx, centerY + impact.dy, 3, 0, Math.PI * 2);
    ctx.fill();
  });

  const crosshair = getCrosshairPosition();

  ctx.fillStyle = 'rgba(0, 0, 0, 0.95)';
  ctx.beginPath();
  ctx.rect(0, 0, canvas.width, canvas.height);
  ctx.arc(crosshair.x, crosshair.y, 150, 0, Math.PI * 2, true);
  ctx.fill();

  ctx.strokeStyle = '#10b981';
  ctx.lineWidth = 1;
  ctx.beginPath();

  ctx.moveTo(crosshair.x - 150, crosshair.y);
  ctx.lineTo(crosshair.x + 150, crosshair.y);

  ctx.moveTo(crosshair.x, crosshair.y - 150);
  ctx.lineTo(crosshair.x, crosshair.y + 150);

  ctx.stroke();

  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(crosshair.x, crosshair.y, 2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#10b981';
  ctx.font = 'bold 14px Poppins';
  ctx.textAlign = 'right';
  ctx.fillText('Distance: 100m', 580, 30);
}

function shootTarget(ctx, canvas) {
  if (shootingGameState.finished || shootingGameState.shooting) return;

  shootingGameState.shooting = true;
  playFunfairSound('shoot');

  const crosshair = getCrosshairPosition();
  const targetX = shootingGameState.targetX;
  const targetY = 300;

  const dx = targetX - crosshair.x;
  const dy = targetY - crosshair.y;
  const distance = Math.sqrt(dx * dx + dy * dy);

  shootingGameState.tries--;

  let hit = false;
  let points = 0;

  if (distance <= 4) {
    points = 3;
    hit = true;
  } else if (distance <= 15) {
    points = 2;
    hit = true;
  } else if (distance <= 30) {
    points = 1;
    hit = true;
  }

  if (hit) {
    if (distance <= 4) {
      playFunfairSound('shootBullseye');
    } else {
      playFunfairSound('shootHit');
    }
    shootingGameState.score += points;
    const impactDx = crosshair.x - targetX;
    const impactDy = crosshair.y - targetY;
    shootingGameState.impacts.push({ dx: impactDx, dy: impactDy });
  } else {
    playFunfairSound('shootMiss');
  }

  document.getElementById('shootingTriesDisplay').textContent = `Tirs restants : ${shootingGameState.tries}`;
  document.getElementById('shootingScoreDisplay').textContent = `Score : ${ticketsLabel(shootingGameState.score)}`;

  if (shootingGameState.tries === 0) {
    shootingGameState.finished = true;

    if (shootingGameState.score > 0) {
      addTickets(shootingGameState.score);
      updateStats(true, shootingGameState.score);
      showResult('shootingResult', 'win', `Bien joué ! Vous gagnez ${ticketsLabel(shootingGameState.score)}`);
      if (shootingGameState.score >= 5) createConfetti();
    } else {
      updateStats(false, 0);
      showResult('shootingResult', 'lose', 'Cible manquée ! Trop dur ?');
    }

    document.getElementById('shootingNewGameBtn').style.display = 'block';
  } else {
    shootingGameState.shooting = false;
  }
}

let beerpongGameState = {
  cups: [],
  tries: 10,
  score: 0,
  phase: 'AIMING',
  angle: 90,
  angleSpeed: 1.5,
  angleDir: 1,
  power: 50,
  powerSpeed: 2,
  powerDir: 1,
  ball: null,
  finished: false,
  animationId: null
};

function initBeerpongGame() {
  const canvas = document.getElementById('beerpongCanvas');
  const ctx = canvas.getContext('2d');

  beerpongGameState = {
    cups: [],
    tries: 10,
    score: 0,
    phase: 'AIMING',
    angle: 90,
    angleSpeed: 1.5,
    angleDir: 1,
    power: 50,
    powerSpeed: 2,
    powerDir: 1,
    ball: null,
    finished: false,
    animationId: null
  };

  const rows = 4;
  const cupSpacingX = 40;
  const cupSpacingZ = 30;
  const startZ = 250;

  for (let row = 0; row < rows; row++) {
    const cupsInRow = 4 - row;
    const rowWidth = (cupsInRow - 1) * cupSpacingX;

    for (let col = 0; col < cupsInRow; col++) {
      beerpongGameState.cups.push({
        x: -rowWidth / 2 + col * cupSpacingX,
        z: startZ + row * cupSpacingZ,
        y: 0,
        hit: false,
        ballInside: null
      });
    }
  }

  function animateGame() {
    if (!beerpongGameState.finished) {
      updateBeerpongLogic(canvas);
      drawBeerpongGame(ctx, canvas);
      beerpongGameState.animationId = requestAnimationFrame(animateGame);
    }
  }

  animateGame();

  canvas.onclick = () => handleBeerpongClick(ctx, canvas);
  canvas.ontouchstart = (e) => {
    e.preventDefault();
    handleBeerpongClick(ctx, canvas);
  };

  document.getElementById('beerpongAngleDisplay').style.display = 'none';
  document.getElementById('beerpongPowerDisplay').style.display = 'none';

  const updateUI = () => {
    document.getElementById('beerpongTriesDisplay').textContent = `Lancers restants : ${beerpongGameState.tries}`;
    document.getElementById('beerpongScoreDisplay').textContent = `Gobelets touchés : ${beerpongGameState.score}/10`;
  };
  updateUI();

  document.getElementById('beerpongNewGameBtn').onclick = () => {
    const tickets = getTickets();
    if (tickets < 5) {
      showPopup('Tickets insuffisants', 'Vous n\'avez pas assez de tickets !');
      return;
    }
    removeTickets(5);
    if (beerpongGameState.animationId) cancelAnimationFrame(beerpongGameState.animationId);
    initBeerpongGame();
    document.getElementById('beerpongResult').className = 'result-message';
    document.getElementById('beerpongNewGameBtn').style.display = 'none';
  };
}

function updateBeerpongLogic(canvas) {
  if (beerpongGameState.phase === 'AIMING') {
    beerpongGameState.angle += beerpongGameState.angleSpeed * beerpongGameState.angleDir;
    if (beerpongGameState.angle <= 10 || beerpongGameState.angle >= 170) {
      beerpongGameState.angleDir *= -1;
    }
  }
  else if (beerpongGameState.phase === 'POWER') {
    beerpongGameState.power += beerpongGameState.powerSpeed * beerpongGameState.powerDir;
    if (beerpongGameState.power <= 1 || beerpongGameState.power >= 100) {
      beerpongGameState.powerDir *= -1;
    }
  }
  else if (beerpongGameState.phase === 'SHOOTING' && beerpongGameState.ball) {
    const ball = beerpongGameState.ball;

    const prevHeight = ball.height;

    ball.x += ball.vx;
    ball.height += ball.vy;
    ball.z += ball.vz;
    ball.vy -= 0.5;

    const CUP_H = 60;
    const CUP_R = 25;
    const CUP_INNER_R = 15;

    if (ball.height < CUP_H + 10 && ball.height > 0) {
      let hitCup = null;

      for (const cup of beerpongGameState.cups) {
        if (cup.hit) continue;

        const dx = ball.x - cup.x;
        const dz = ball.z - cup.z;
        const dist = Math.sqrt(dx * dx + dz * dz);

        if (dist < CUP_R) {

          if (prevHeight >= CUP_H && ball.height < CUP_H) {
            if (dist < CUP_INNER_R) {
              hitCup = cup;
              playFunfairSound('pongSplash');
            } else {
              ball.height = CUP_H + 1;
              ball.vy *= -0.6;
              ball.vx += (Math.random() - 0.5) * 5;
              ball.vz += (Math.random() - 0.5) * 5;
              playFunfairSound('pongBounce');
            }
          }
          else if (ball.height < CUP_H) {
            ball.vx *= -0.2;
            ball.vz *= -0.2;
            ball.x += dx * 0.1;
            ball.z += dz * 0.1;
          }

          if (hitCup) break;
        }
      }

      if (hitCup) {
        hitCup.hit = true;
        hitCup.ballInside = { x: ball.x, z: ball.z };
        beerpongGameState.score++;
        beerpongGameState.ball = null;
        finishThrow();
        return;
      }
    }

    if (ball.height <= 0) {

      if (Math.abs(ball.vy) > 2) {
        ball.height = 0;
        ball.vy *= -0.5;
        ball.vx *= 0.8;
        ball.vz *= 0.8;
        playFunfairSound('pongBounce');
      } else {
        beerpongGameState.ball = null;
        finishThrow();
      }
    }

    if (ball.z > 800 || ball.height < -100) {
      beerpongGameState.ball = null;
      finishThrow();
    }
  }
}

function finishThrow() {
  beerpongGameState.tries--;
  document.getElementById('beerpongTriesDisplay').textContent = `Lancers restants : ${beerpongGameState.tries}`;
  document.getElementById('beerpongScoreDisplay').textContent = `Gobelets touchés : ${beerpongGameState.score}/10`;

  if (beerpongGameState.tries <= 0) {
    beerpongGameState.finished = true;
    showResult('beerpongResult', beerpongGameState.score > 0 ? 'win' : 'lose',
      `Partie terminée ! Score: ${beerpongGameState.score}/10`);
    if (beerpongGameState.score > 0) {
      addTickets(beerpongGameState.score);
      updateStats(true, beerpongGameState.score);
      if (beerpongGameState.score >= 5) createConfetti();
    } else {
      updateStats(false, 0);
    }
    document.getElementById('beerpongNewGameBtn').style.display = 'block';
  } else {
    beerpongGameState.phase = 'AIMING';
    const lockBtn = document.getElementById('beerpongLockBtn');
    if (lockBtn) {
      lockBtn.innerHTML = "Viser (Clic 1: Angle, Clic 2: Force)";
      lockBtn.disabled = false;
    }
  }
}

function handleBeerpongClick(ctx, canvas) {
  if (beerpongGameState.finished) return;

  const btn = document.getElementById('beerpongLockBtn');

  if (beerpongGameState.phase === 'AIMING') {
    beerpongGameState.phase = 'POWER';
    if (btn) btn.innerHTML = "Force ! (Clic pour tirer)";
  } else if (beerpongGameState.phase === 'POWER') {
    beerpongGameState.phase = 'SHOOTING';
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = "Tir en cours...";
    }

    playFunfairSound('throw');

    const angleRad = (beerpongGameState.angle - 90) * Math.PI / 180;
    const powerFactor = beerpongGameState.power / 12;

    const horizontalSpeed = 5 + (powerFactor * 0.8);

    beerpongGameState.ball = {
      x: 0,
      height: 40,
      z: 0,
      vx: Math.sin(angleRad) * horizontalSpeed,
      vy: 6 + (powerFactor * 0.5),
      vz: Math.cos(angleRad) * horizontalSpeed
    };
  }
}

function drawBeerpongGame(ctx, canvas) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const centerX = canvas.width / 2;
  const horizonY = 150;
  const groundY = 600;

  const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
  gradient.addColorStop(0, '#1e293b');
  gradient.addColorStop(0.5, '#334155');
  gradient.addColorStop(1, '#0f172a');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#16a34a';
  ctx.beginPath();
  ctx.moveTo(centerX - 150, horizonY + 50);
  ctx.lineTo(centerX + 150, horizonY + 50);
  ctx.lineTo(centerX + 300, groundY);
  ctx.lineTo(centerX - 300, groundY);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 4;
  ctx.stroke();

  const project = (x, y, z) => {
    const scale = 300 / (300 + z);
    const px = centerX + x * scale * 2.5;
    const py = groundY - 50 - y * scale;
    const tableDepthY = (groundY - (horizonY + 50));
    const zProgress = z / 400;
    const tableY = groundY - (zProgress * tableDepthY);

    return {
      x: centerX + (x * scale * 1.5),
      y: tableY - (y * scale),
      scale: scale
    };
  };

  const sortedCups = [...beerpongGameState.cups].sort((a, b) => b.z - a.z);

  sortedCups.forEach(cup => {
    const p = project(cup.x, 0, cup.z);
    const radius = 25 * p.scale;
    const height = 60 * p.scale;

    ctx.fillStyle = '#dc2626';
    ctx.beginPath();

    ctx.moveTo(p.x - radius, p.y - height);
    ctx.lineTo(p.x + radius, p.y - height);
    ctx.lineTo(p.x + radius * 0.7, p.y);

    ctx.quadraticCurveTo(p.x, p.y + 4, p.x - radius * 0.7, p.y);

    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#b91c1c';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - height, radius, radius * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1;
    ctx.stroke();

    if (cup.hit) {
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(p.x, p.y - height + 5 * p.scale, 8 * p.scale, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  if (beerpongGameState.ball) {
    const b = beerpongGameState.ball;
    const p = project(b.x, b.height, b.z);

    const pShadow = project(b.x, 0, b.z);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(pShadow.x, pShadow.y, 10 * pShadow.scale, 5 * pShadow.scale, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 10 * p.scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath();
    ctx.arc(p.x - 3 * p.scale, p.y - 3 * p.scale, 3 * p.scale, 0, Math.PI * 2);
    ctx.fill();
  }

  if (beerpongGameState.phase !== 'SHOOTING' && !beerpongGameState.finished) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.beginPath();
    ctx.arc(centerX, groundY - 20, 20, 0, Math.PI * 2);
    ctx.fill();

    const angleRad = (beerpongGameState.angle - 90) * Math.PI / 180;
    const length = 100;
    const endX = centerX + Math.sin(angleRad) * length;
    const endY = (groundY - 20) - Math.cos(angleRad) * length;

    ctx.strokeStyle = beerpongGameState.phase === 'AIMING' ? '#fbbf24' : 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(centerX, groundY - 20);
    ctx.lineTo(endX, endY);
    ctx.stroke();

    const barX = canvas.width - 50;
    const barY = canvas.height - 50;
    const barW = 20;
    const barH = 200;

    ctx.fillStyle = '#334155';
    ctx.fillRect(barX, barY - barH, barW, barH);

    const fillH = (beerpongGameState.power / 100) * barH;

    const hue = (1 - beerpongGameState.power / 100) * 120;
    ctx.fillStyle = `hsl(${hue}, 70%, 50%)`;
    ctx.fillRect(barX, barY - fillH, barW, fillH);

    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.strokeRect(barX, barY - barH, barW, barH);

    ctx.fillStyle = '#fff';
    ctx.font = '12px Poppins';
    ctx.textAlign = 'center';
    ctx.fillText(beerpongGameState.phase === 'POWER' ? 'FORCE' : 'Force', barX + 10, barY + 20);
  }
}

let dartsGameState = {
  tries: 3,
  totalScore: 0,
  finished: false,
  darts: [],
  crosshairX: 300,
  crosshairY: 300,
  velocityX: 4,
  velocityY: 3,
  shooting: false,
  animationId: null
};

function initDartsGame() {
  const canvas = document.getElementById('dartsCanvas');
  const ctx = canvas.getContext('2d');

  dartsGameState = {
    tries: 3,
    totalScore: 0,
    finished: false,
    darts: [],
    crosshairX: 300,
    crosshairY: 300,
    velocityX: 4,
    velocityY: 3,
    shooting: false
  };

  function animateCrosshair() {
    if (!dartsGameState.shooting && !dartsGameState.finished) {
      dartsGameState.crosshairX += dartsGameState.velocityX;
      dartsGameState.crosshairY += dartsGameState.velocityY;

      if (dartsGameState.crosshairX <= 150 || dartsGameState.crosshairX >= 450) {
        dartsGameState.velocityX *= -1;
      }
      if (dartsGameState.crosshairY <= 150 || dartsGameState.crosshairY >= 450) {
        dartsGameState.velocityY *= -1;
      }

      drawDartsGame(ctx, canvas);
      dartsGameState.animationId = requestAnimationFrame(animateCrosshair);
    }
  }

  animateCrosshair();

  canvas.onclick = () => throwDart(ctx, canvas);
  canvas.ontouchstart = (e) => {
    e.preventDefault();
    throwDart(ctx, canvas);
  };

  document.getElementById('dartsNewGameBtn').onclick = () => {
    const tickets = getTickets();
    if (tickets < 2) {
      showPopup('Tickets insuffisants', 'Vous n\'avez pas assez de tickets !');
      return;
    }
    removeTickets(2);
    if (dartsGameState.animationId) cancelAnimationFrame(dartsGameState.animationId);
    initDartsGame();
    document.getElementById('dartsResult').className = 'result-message';
    document.getElementById('dartsNewGameBtn').style.display = 'none';
  };
}

function drawDartsGame(ctx, canvas) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const centerX = 300;
  const centerY = 300;

  ctx.fillStyle = '#1f2937';
  ctx.beginPath();
  ctx.arc(centerX, centerY, 200, 0, Math.PI * 2);
  ctx.fill();

  const R5 = 180;
  const R4 = 135;
  const R3 = 105;
  const R2 = 35;
  const R1 = 15;

  const sections = 20;

  for (let i = 0; i < sections; i++) {
    const angle1 = (i / sections) * Math.PI * 2 - Math.PI / 2;
    const angle2 = ((i + 1) / sections) * Math.PI * 2 - Math.PI / 2;

    ctx.beginPath();
    ctx.moveTo(centerX, centerY);
    ctx.arc(centerX, centerY, R5, angle1, angle2);
    ctx.fillStyle = i % 2 === 0 ? '#000000' : '#f8fafc';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(centerX, centerY);
    ctx.arc(centerX, centerY, R4, angle1, angle2);
    ctx.fillStyle = i % 2 === 0 ? '#dc2626' : '#10b981';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(centerX, centerY);
    ctx.arc(centerX, centerY, R3, angle1, angle2);
    ctx.fillStyle = i % 2 === 0 ? '#000000' : '#f8fafc';
    ctx.fill();
  }

  ctx.beginPath();
  ctx.arc(centerX, centerY, R2, 0, Math.PI * 2);
  ctx.fillStyle = '#10b981';
  ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(centerX, centerY, R1, 0, Math.PI * 2);
  ctx.fillStyle = '#dc2626';
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  for (let i = 0; i < sections; i++) {
    const angle = (i / sections) * Math.PI * 2 - Math.PI / 2;
    ctx.moveTo(centerX + R1 * Math.cos(angle), centerY + R1 * Math.sin(angle));
    ctx.lineTo(centerX + R5 * Math.cos(angle), centerY + R5 * Math.sin(angle));
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.3)';
  ctx.lineWidth = 1;
  ctx.stroke();

  dartsGameState.darts.forEach((dart, index) => {
    const vpX = centerX;
    const vpY = centerY + 100;

    const angleToVP = Math.atan2(vpY - dart.y, vpX - dart.x);

    const distToVP = Math.sqrt((vpX - dart.x) ** 2 + (vpY - dart.y) ** 2);
    const maxDist = 450;
    const minLen = 5;
    const maxLen = 70;

    const length = minLen + (Math.min(distToVP, maxDist) / maxDist) * (maxLen - minLen);

    const tailX = dart.x + Math.cos(angleToVP) * length;
    const tailY = dart.y + Math.sin(angleToVP) * length;

    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 5;
    ctx.shadowOffsetX = 5;
    ctx.shadowOffsetY = 5;

    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(dart.x, dart.y);
    ctx.lineTo(tailX, tailY);
    ctx.stroke();

    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;

    const flightSize = 10 + (length / maxLen) * 5;

    ctx.fillStyle = index % 2 === 0 ? '#ef4444' : '#3b82f6';

    ctx.beginPath();
    const normAngle = angleToVP + Math.PI / 2;

    ctx.moveTo(tailX, tailY);
    ctx.lineTo(tailX + Math.cos(normAngle) * flightSize, tailY + Math.sin(normAngle) * flightSize);
    ctx.lineTo(tailX - Math.cos(angleToVP) * 10, tailY - Math.sin(angleToVP) * 10);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(tailX, tailY);
    ctx.lineTo(tailX - Math.cos(normAngle) * flightSize, tailY - Math.sin(normAngle) * flightSize);
    ctx.lineTo(tailX - Math.cos(angleToVP) * 10, tailY - Math.sin(angleToVP) * 10);
    ctx.fill();

    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(dart.x, dart.y, 3, 0, Math.PI * 2);
    ctx.fill();

    if (dart.scoreText) {
      ctx.font = 'bold 16px Poppins';
      ctx.textAlign = 'center';

      ctx.strokeStyle = '#000';
      ctx.lineWidth = 3;
      ctx.strokeText(dart.scoreText, dart.x, dart.y - 20);

      ctx.fillStyle = '#22d3ee';
      ctx.fillText(dart.scoreText, dart.x, dart.y - 20);
    }
  });

  if (!dartsGameState.shooting) {
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(dartsGameState.crosshairX - 20, dartsGameState.crosshairY);
    ctx.lineTo(dartsGameState.crosshairX + 20, dartsGameState.crosshairY);
    ctx.moveTo(dartsGameState.crosshairX, dartsGameState.crosshairY - 20);
    ctx.lineTo(dartsGameState.crosshairX, dartsGameState.crosshairY + 20);
    ctx.stroke();

    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.arc(dartsGameState.crosshairX, dartsGameState.crosshairY, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function throwDart(ctx, canvas) {
  if (dartsGameState.finished || dartsGameState.shooting) return;

  dartsGameState.shooting = true;
  playFunfairSound('dartThrow');

  const x = dartsGameState.crosshairX;
  const y = dartsGameState.crosshairY;

  const centerX = 300;
  const centerY = 300;
  const distance = Math.sqrt((x - centerX) ** 2 + (y - centerY) ** 2);

  let score = 0;

  let angle = Math.atan2(y - centerY, x - centerX);
  angle += Math.PI / 2;
  if (angle < 0) angle += Math.PI * 2;

  const sectionIndex = Math.floor((angle / (Math.PI * 2)) * 20);
  const isEven = sectionIndex % 2 === 0;

  if (distance <= 15) {
    score = 50;
  } else if (distance <= 35) {
    score = 35;
  } else if (distance <= 105) {
    score = isEven ? 15 : 20;
  } else if (distance <= 135) {
    score = isEven ? 5 : 10;
  } else if (distance <= 180) {
    score = isEven ? 0 : 1;
  } else {
    score = 0;
  }

  playFunfairSound('dartThud');
  dartsGameState.darts.push({ x, y, score, scoreText: `+${score}` });
  dartsGameState.totalScore += score;
  dartsGameState.tries--;

  drawDartsGame(ctx, canvas);

  document.getElementById('dartsTriesDisplay').textContent = `Fléchettes restantes : ${dartsGameState.tries}`;
  document.getElementById('dartsScoreDisplay').textContent = `Score total : ${dartsGameState.totalScore} points`;

  setTimeout(() => {
    if (dartsGameState.tries === 0) {
      dartsGameState.finished = true;

      let ticketsWon = 0;
      if (dartsGameState.totalScore >= 100) ticketsWon = 5;
      else if (dartsGameState.totalScore >= 70) ticketsWon = 3;
      else if (dartsGameState.totalScore >= 40) ticketsWon = 2;
      else if (dartsGameState.totalScore >= 10) ticketsWon = 1;

      if (ticketsWon > 0) {
        addTickets(ticketsWon);
        updateStats(true, ticketsWon);
        playFunfairSound('win');
        showResult('dartsResult', 'win', `Bravo ! ${dartsGameState.totalScore}pts = ${ticketsLabel(ticketsWon)}`);
        if (ticketsWon >= 3) createConfetti();
      } else {
        updateStats(false, 0);
        playFunfairSound('lose');
        showResult('dartsResult', 'lose', `Score : ${dartsGameState.totalScore} pts. Visez mieux !`);
      }

      document.getElementById('dartsNewGameBtn').style.display = 'block';
    } else {
      dartsGameState.shooting = false;

      function animateCrosshair() {
        if (!dartsGameState.shooting && !dartsGameState.finished) {
          dartsGameState.crosshairX += dartsGameState.velocityX;
          dartsGameState.crosshairY += dartsGameState.velocityY;

          if (dartsGameState.crosshairX <= 150 || dartsGameState.crosshairX >= 450) {
            dartsGameState.velocityX *= -1;
          }
          if (dartsGameState.crosshairY <= 150 || dartsGameState.crosshairY >= 450) {
            dartsGameState.velocityY *= -1;
          }

          drawDartsGame(ctx, canvas);
          dartsGameState.animationId = requestAnimationFrame(animateCrosshair);
        }
      }
      animateCrosshair();
    }
  }, 500);
}

let coverspotGameState = {
  discs: [],
  target: { x: 300, y: 220, r: 100 },
  draggingIndex: -1,
  dragOffset: { x: 0, y: 0 },
  finished: false,
  coverage: 0
};

function initCoverSpotGame() {
  const canvas = document.getElementById('coverspotCanvas');
  const ctx = canvas.getContext('2d');

  const isSmallScreen = window.innerWidth < 600 || ('ontouchstart' in window);
  const targetRadius = isSmallScreen ? 120 : 100;
  const discRadius = isSmallScreen ? 65 : 55;

  coverspotGameState = {
    discs: [],
    target: { x: 300, y: 220, r: targetRadius },
    draggingIndex: -1,
    dragOffset: { x: 0, y: 0 },
    finished: false,
    coverage: 0
  };

  for (let i = 0; i < 6; i++) {
    coverspotGameState.discs.push({
      x: canvas.width / 2,
      y: 520,
      r: discRadius,
      color: '#dc2626'
    });
  }

  const updateUI = () => {
    document.getElementById('coverspotTriesDisplay').textContent = `Disques : 6`;
    document.getElementById('coverspotScoreDisplay').textContent = `Couverture : ${Math.round(coverspotGameState.coverage)}%`;
  };
  updateUI();

  function getMousePos(e) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY
    };
  }

  const handleStart = (e) => {
    if (coverspotGameState.finished) return;
    const pos = getMousePos(e);

    for (let i = coverspotGameState.discs.length - 1; i >= 0; i--) {
      const disc = coverspotGameState.discs[i];
      const dist = Math.sqrt((pos.x - disc.x) ** 2 + (pos.y - disc.y) ** 2);
      if (dist < disc.r) {
        coverspotGameState.draggingIndex = i;
        coverspotGameState.dragOffset.x = pos.x - disc.x;
        coverspotGameState.dragOffset.y = pos.y - disc.y;
        const dragged = coverspotGameState.discs.splice(i, 1)[0];
        coverspotGameState.discs.push(dragged);
        coverspotGameState.draggingIndex = coverspotGameState.discs.length - 1;
        break;
      }
    }
  };

  const handleMove = (e) => {
    if (coverspotGameState.draggingIndex !== -1) {
      if (e.cancelable) e.preventDefault();
      const pos = getMousePos(e);
      const disc = coverspotGameState.discs[coverspotGameState.draggingIndex];
      disc.x = pos.x - coverspotGameState.dragOffset.x;
      disc.y = pos.y - coverspotGameState.dragOffset.y;
      drawCoverSpotGame(ctx, canvas);
    }
  };

  const handleEnd = () => {
    if (coverspotGameState.draggingIndex !== -1) playFunfairSound('coverDrop');
    coverspotGameState.draggingIndex = -1;
  };

  canvas.onmousedown = handleStart;
  window.onmousemove = handleMove;
  window.onmouseup = handleEnd;

  canvas.addEventListener('touchstart', handleStart, { passive: false });
  window.addEventListener('touchmove', handleMove, { passive: false });
  window.addEventListener('touchend', handleEnd);

  const checkBtn = document.getElementById('coverspotCheckBtn');
  checkBtn.style.display = 'block';
  checkBtn.disabled = false;
  checkBtn.onclick = () => validateCoverSpot(ctx, canvas);
  document.getElementById('coverspotNewGameBtn').style.display = 'none';

  document.getElementById('coverspotNewGameBtn').onclick = () => {
    const tickets = getTickets();
    if (tickets < 3) {
      showPopup('Tickets insuffisants', 'Il vous faut 3 tickets !');
      return;
    }
    removeTickets(3);
    initCoverSpotGame();
    document.getElementById('coverspotResult').className = 'result-message';
    checkBtn.style.display = 'block';
    checkBtn.disabled = false;
  };

  drawCoverSpotGame(ctx, canvas);

  if (!coverspotGameState.finished) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.font = '14px Poppins';
    ctx.textAlign = 'center';
  }
}

function drawCoverSpotGame(ctx, canvas) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#1f1916';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.shadowBlur = 10;
  ctx.shadowColor = 'rgba(0,0,0,0.35)';

  ctx.fillStyle = '#3b302a';
  ctx.beginPath();
  ctx.arc(coverspotGameState.target.x, coverspotGameState.target.y, coverspotGameState.target.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#d1d5db';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.shadowBlur = 0;

  coverspotGameState.discs.forEach((disc, index) => {
    ctx.shadowBlur = 5;
    ctx.shadowOffsetY = 2;
    ctx.shadowColor = 'rgba(0,0,0,0.2)';

    ctx.fillStyle = disc.color;
    ctx.beginPath();
    ctx.arc(disc.x, disc.y, disc.r, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.beginPath();
    ctx.arc(disc.x - disc.r / 3, disc.y - disc.r / 3, disc.r / 4, 0, Math.PI * 2);
    ctx.fill();
  });

  if (!coverspotGameState.finished) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.font = '14px Poppins';
    ctx.textAlign = 'center';
  }
}

function countWhitePixels(imageData) {
  const data = imageData.data;
  let count = 0;

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];

    if (r > 240 && g > 240 && b > 240) {
      count++;
    }
  }

  return count;
}

function validateCoverSpot(ctx, canvas) {
  if (coverspotGameState.finished) return;

  const tempCanvas = document.createElement('canvas');
  tempCanvas.width = canvas.width;
  tempCanvas.height = canvas.height;
  const tctx = tempCanvas.getContext('2d');

  tctx.fillStyle = '#000000';
  tctx.fillRect(0, 0, tempCanvas.width, tempCanvas.height);
  tctx.fillStyle = '#ffffff';
  tctx.beginPath();
  tctx.arc(
    coverspotGameState.target.x,
    coverspotGameState.target.y,
    coverspotGameState.target.r,
    0,
    Math.PI * 2
  );
  tctx.fill();

  tctx.globalCompositeOperation = 'destination-out';
  coverspotGameState.discs.forEach(disc => {
    tctx.beginPath();
    tctx.arc(disc.x, disc.y, disc.r, 0, Math.PI * 2);
    tctx.fill();
  });

  const imageData = tctx.getImageData(0, 0, tempCanvas.width, tempCanvas.height);
  const remainingPixels = countWhitePixels(imageData);

  tctx.globalCompositeOperation = 'source-over';
  tctx.fillStyle = '#000000';
  tctx.fillRect(0, 0, tempCanvas.width, tempCanvas.height);
  tctx.fillStyle = '#ffffff';
  tctx.beginPath();
  tctx.arc(
    coverspotGameState.target.x,
    coverspotGameState.target.y,
    coverspotGameState.target.r,
    0,
    Math.PI * 2
  );
  tctx.fill();

  const totalImageData = tctx.getImageData(0, 0, tempCanvas.width, tempCanvas.height);
  const totalTargetPixels = countWhitePixels(totalImageData);

  const coverageRaw = Math.max(0, 100 - (remainingPixels / totalTargetPixels) * 100);
  const coverage = coverageRaw;
  const coverageDisplay = coverageRaw.toFixed(1)

  coverspotGameState.coverage = coverage;
  coverspotGameState.finished = true;

  let tickets = 0;
  let resType = 'lose';

  if (coverage === 100) {
    tickets = 5;
    resType = 'win';

    checkDailyChallenge({
      gameId: 'funfair',
      perfectMinigame: 'couvre_tout',
    });

  } else if (coverage >= 95) {
    tickets = 3;
    resType = 'partial';
  } else if (coverage >= 90) {
    tickets = 2;
    resType = 'partial';
  } else if (coverage >= 80) {
    tickets = 1;
    resType = 'partial';
  }

  if (tickets > 0) {
    addTickets(tickets);
    updateStats(true, tickets);
    playFunfairSound('win');
    showResult(
      'coverspotResult',
      resType,
      `Couverture : ${coverageDisplay}% ! Vous gagnez ${ticketsLabel(tickets)}`
    );
    if (tickets >= 4) createConfetti();
  } else {
    updateStats(false, 0);
    playFunfairSound('lose');
    showResult(
      'coverspotResult',
      'lose',
      `Couverture : ${coverageDisplay}%. Trop de blanc visible !`
    );
  }

  document.getElementById('coverspotScoreDisplay').textContent =
    `Couverture : ${coverageDisplay}%`;
  document.getElementById('coverspotNewGameBtn').style.display = 'block';
  const checkBtn = document.getElementById('coverspotCheckBtn');
  checkBtn.disabled = true;
  checkBtn.style.display = 'none';
}

let highstrikerGameState = {
  power: 0,
  powerDir: 1,
  powerSpeed: 5,
  puckY: 500,
  targetPuckY: 500,
  isHitting: false,
  finished: false,
  animationId: null
};

function initHighStrikerGame() {
  const canvas = document.getElementById('highstrikerCanvas');
  const ctx = canvas.getContext('2d');

  highstrikerGameState = {
    power: 0,
    powerDir: 1,
    powerSpeed: 0.05,
    puckY: 500,
    targetPuckY: 500,
    isHitting: false,
    finished: false,
    animationId: null
  };

  canvas.onclick = () => strikeHammer(ctx, canvas);
  canvas.ontouchstart = (e) => { e.preventDefault(); strikeHammer(ctx, canvas); };

  document.getElementById('highstrikerNewGameBtn').onclick = () => {
    const tickets = getTickets();
    if (tickets < 3) {
      showPopup('Tickets insuffisants', 'Il vous faut 3 tickets !');
      return;
    }
    removeTickets(3);
    initHighStrikerGame();
    document.getElementById('highstrikerResult').className = 'result-message';
    document.getElementById('highstrikerNewGameBtn').style.display = 'none';
  };

  function animateHighStriker() {
    if (!highstrikerGameState.finished) {
      if (!highstrikerGameState.isHitting) {
        highstrikerGameState.power += highstrikerGameState.powerSpeed * highstrikerGameState.powerDir;
        if (highstrikerGameState.power >= 1 || highstrikerGameState.power <= 0) {
          highstrikerGameState.powerDir *= -1;
        }
      } else {
        const diff = highstrikerGameState.targetPuckY - highstrikerGameState.puckY;
        if (Math.abs(diff) > 2) {
          highstrikerGameState.puckY += diff * 0.1;
        } else {
          highstrikerGameState.puckY = highstrikerGameState.targetPuckY;
          finishStrike(ctx, canvas);
        }
      }

      drawHighStrikerGame(ctx, canvas);
      highstrikerGameState.animationId = requestAnimationFrame(animateHighStriker);
    }
  }

  if (highstrikerGameState.animationId) cancelAnimationFrame(highstrikerGameState.animationId);
  animateHighStriker();
}

function drawHighStrikerGame(ctx, canvas) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const centerX = canvas.width / 2;
  const bottomY = 520;
  const topY = 100;
  const trackHeight = bottomY - topY;

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(centerX - 40, topY - 40, 80, trackHeight + 60);

  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(centerX, topY);
  ctx.lineTo(centerX, bottomY);
  ctx.stroke();

  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 10; i++) {
    const ty = bottomY - (i / 10) * trackHeight;
    ctx.beginPath();
    ctx.moveTo(centerX - 15, ty);
    ctx.lineTo(centerX + 15, ty);
    ctx.stroke();
  }

  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(centerX, topY - 10, 25, 0, Math.PI, true);
  ctx.fill();

  ctx.fillStyle = '#ef4444';
  ctx.shadowBlur = 10;
  ctx.shadowColor = 'rgba(239, 68, 68, 0.5)';
  ctx.fillRect(centerX - 20, highstrikerGameState.puckY - 10, 40, 20);
  ctx.shadowBlur = 0;

  ctx.fillStyle = '#475569';
  ctx.fillRect(centerX - 60, bottomY - 10, 120, 30);

  const barX = 320;
  const barY = bottomY;
  const barH = 200;
  const barW = 20;

  ctx.fillStyle = '#334155';
  ctx.fillRect(barX, barY - barH, barW, barH);

  const displayPower = 1 - highstrikerGameState.power;
  const fillH = displayPower * barH;
  const hue = (1 - displayPower) * 120;
  ctx.fillStyle = `hsl(${hue}, 70%, 50%)`;
  ctx.fillRect(barX, barY - fillH, barW, fillH);

  ctx.strokeStyle = '#fff';
  ctx.strokeRect(barX, barY - barH, barW, barH);

  ctx.fillStyle = '#000';
  ctx.font = '12px Poppins';
  ctx.textAlign = 'center';
  ctx.fillText('PUISSANCE', barX + 10, barY + 20);

  if (!highstrikerGameState.isHitting && !highstrikerGameState.finished) {
    ctx.fillStyle = '#000';
    ctx.font = 'bold 16px Poppins';
    ctx.fillText('Touchez pour frapper !', centerX, 50);
  }
}

function strikeHammer(ctx, canvas) {
  if (highstrikerGameState.isHitting || highstrikerGameState.finished) return;

  highstrikerGameState.isHitting = true;
  playFunfairSound('hammerHit');

  const strength = 1 - highstrikerGameState.power;

  const bottomY = 520;
  const topY = 100;
  const trackHeight = bottomY - topY;

  highstrikerGameState.targetPuckY = bottomY - (strength * trackHeight);
}

function finishStrike(ctx, canvas) {
  highstrikerGameState.finished = true;

  const bottomY = 520;
  const topY = 100;
  const trackHeight = bottomY - topY;
  const finalStrength = (bottomY - highstrikerGameState.puckY) / trackHeight;

  let tickets = 0;
  let resType = 'lose';
  let message = '';

  if (finalStrength == 1) {
    tickets = 5;
    resType = 'win';
    message = `DING DING DING ! Sommet atteint ! +${ticketsLabel(5)}`;
    playFunfairSound('bellRing');
    setTimeout(() => playFunfairSound('win'), 800);
    createConfetti();
  } else if (finalStrength >= 0.6) {
    tickets = 3;
    resType = 'partial';
    message = `Belle force ! +${ticketsLabel(3)}`;
  } else if (finalStrength >= 0.3) {
    tickets = 1;
    resType = 'partial';
    message = `Pas mal, mais peut mieux faire. +${ticketsLabel(1)}`;
  } else {
    tickets = 0;
    resType = 'lose';
    message = 'Un peu faiblard... Réessayez !';
  }

  if (tickets > 0) {
    addTickets(tickets);
    updateStats(true, tickets);
    if (finalStrength != 1) playFunfairSound('win');
  } else {
    updateStats(false, 0);
    playFunfairSound('lose');
  }

  showResult('highstrikerResult', resType, message);
  document.getElementById('highstrikerNewGameBtn').style.display = 'block';
}

let balloonpopGameState = {
  balloons: [],
  score: 0,
  timeLeft: 20,
  isActive: false,
  finished: false,
  lastSpawnTime: 0,
  animationId: null,
  timerInterval: null
};

function initBalloonPopGame() {
  const canvas = document.getElementById('balloonpopCanvas');
  const ctx = canvas.getContext('2d');

  balloonpopGameState = {
    balloons: [],
    score: 0,
    timeLeft: 20,
    isActive: false,
    finished: false,
    lastSpawnTime: 0,
    animationId: null,
    timerInterval: null
  };

  const startBtn = document.getElementById('balloonpopStartBtn');
  startBtn.disabled = false;
  startBtn.style.display = 'block';
  startBtn.onclick = () => startBalloonPop();

  document.getElementById('balloonpopNewGameBtn').onclick = () => {
    const tickets = getTickets();
    if (tickets < 5) {
      showPopup('Tickets insuffisants', 'Il vous faut 5 tickets !');
      return;
    }
    removeTickets(5);
    initBalloonPopGame();
    document.getElementById('balloonpopResult').className = 'result-message';
    document.getElementById('balloonpopNewGameBtn').style.display = 'none';
  };

  function getMousePos(e) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY
    };
  }

  const handleClick = (e) => {
    if (!balloonpopGameState.isActive) {
      if (!balloonpopGameState.finished) startBalloonPop();
      return;
    }
    const pos = getMousePos(e);

    for (let i = balloonpopGameState.balloons.length - 1; i >= 0; i--) {
      const b = balloonpopGameState.balloons[i];
      if (b.popped) continue;

      const dist = Math.sqrt((pos.x - b.x) ** 2 + (pos.y - b.y) ** 2);
      if (dist < b.r + 10) {
        b.popped = true;
        playFunfairSound('balloonPop');
        balloonpopGameState.score += b.points;
        updateBalloonUI();
        break;
      }
    }
  };

  canvas.onmousedown = handleClick;
  canvas.addEventListener('touchstart', (e) => { e.preventDefault(); handleClick(e); }, { passive: false });

  updateBalloonUI();
  drawBalloonPopGame(ctx, canvas);
}

function updateBalloonUI() {
  document.getElementById('balloonpopTimerDisplay').textContent = `Temps : ${Math.ceil(balloonpopGameState.timeLeft)}s`;
  document.getElementById('balloonpopScoreDisplay').textContent = `Score : ${balloonpopGameState.score} pts`;
}

function startBalloonPop() {
  const canvas = document.getElementById('balloonpopCanvas');
  const ctx = canvas.getContext('2d');

  balloonpopGameState.isActive = true;
  document.getElementById('balloonpopStartBtn').style.display = 'none';

  balloonpopGameState.timerInterval = setInterval(() => {
    balloonpopGameState.timeLeft -= 0.1;
    if (balloonpopGameState.timeLeft <= 0) {
      balloonpopGameState.timeLeft = 0;
      finishBalloonPop(ctx, canvas);
    }
    updateBalloonUI();
  }, 100);

  function animateBalloonPop() {
    if (balloonpopGameState.isActive) {
      updateBalloonPhysics(canvas);
      drawBalloonPopGame(ctx, canvas);
      balloonpopGameState.animationId = requestAnimationFrame(animateBalloonPop);
    }
  }
  animateBalloonPop();
}

function updateBalloonPhysics(canvas) {
  const now = Date.now();
  if (now - balloonpopGameState.lastSpawnTime > 400 + Math.random() * 600) {
    balloonpopGameState.lastSpawnTime = now;
    const isGold = Math.random() < 0.15;
    balloonpopGameState.balloons.push({
      x: 50 + Math.random() * (canvas.width - 100),
      y: canvas.height + 50,
      r: 30 + Math.random() * 10,
      speed: 1.5 + Math.random() * 2,
      drift: (Math.random() - 0.5) * 1,
      color: isGold ? '#fbbf24' : '#dc2626',
      points: isGold ? 5 : 1,
      popped: false,
      popAnim: 0
    });
  }

  balloonpopGameState.balloons.forEach((b, index) => {
    if (!b.popped) {
      b.y -= b.speed;
      b.x += Math.sin(Date.now() / 500 + index) * b.drift;
    } else {
      b.popAnim += 0.2;
    }
  });

  balloonpopGameState.balloons = balloonpopGameState.balloons.filter(b =>
    b.y > -100 && (b.popAnim < 1)
  );
}

function drawBalloonPopGame(ctx, canvas) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  grad.addColorStop(0, '#bae6fd');
  grad.addColorStop(1, '#e0f2fe');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  balloonpopGameState.balloons.forEach(b => {
    if (!b.popped) {
      ctx.save();
      ctx.translate(b.x, b.y);

      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, b.r);
      ctx.quadraticCurveTo(5, b.r + 10, 0, b.r + 30);
      ctx.stroke();

      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, b.r * 0.9, b.r, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      ctx.beginPath();
      ctx.ellipse(-b.r / 3, -b.r / 3, b.r / 4, b.r / 3, Math.PI / 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    } else {
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 2;
      for (let i = 0; i < 8; i++) {
        const angle = i * Math.PI / 4;
        const dist = b.r * (1 + b.popAnim);
        ctx.beginPath();
        ctx.moveTo(b.x + Math.cos(angle) * (dist - 10), b.y + Math.sin(angle) * (dist - 10));
        ctx.lineTo(b.x + Math.cos(angle) * dist, b.y + Math.sin(angle) * dist);
        ctx.stroke();
      }
    }
  });

  if (!balloonpopGameState.isActive && !balloonpopGameState.finished) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.font = 'bold 20px Poppins';
    ctx.textAlign = 'center';
    ctx.fillText('Cliquez sur Commencer pour jouer !', canvas.width / 2, canvas.height / 2);
  }
}

function finishBalloonPop(ctx, canvas) {
  balloonpopGameState.isActive = false;
  balloonpopGameState.finished = true;
  clearInterval(balloonpopGameState.timerInterval);
  if (balloonpopGameState.animationId) cancelAnimationFrame(balloonpopGameState.animationId);

  const score = balloonpopGameState.score;
  let tickets = 0;
  if (score >= 80) tickets = 8;
  else if (score >= 50) tickets = 5;
  else if (score >= 30) tickets = 3;
  else if (score >= 10) tickets = 1;

  if (tickets > 0) {
    addTickets(tickets);
    updateStats(true, tickets);
    playFunfairSound('win');
    showResult('balloonpopResult', 'win', `Bravo ! ${score} points = ${ticketsLabel(tickets)} gagnés !`);
    if (tickets >= 5) createConfetti();
  } else {
    updateStats(false, 0);
    playFunfairSound('lose');
    showResult('balloonpopResult', 'lose', `${score} points... Pas assez pour des tickets !`);
  }

  document.getElementById('balloonpopNewGameBtn').style.display = 'block';
}

let ringtossGameState = {
  pegs: [],
  rings: [],
  tries: 3,
  score: 0,
  activeRing: null,
  finished: false,
  animationId: null
};

function initRingTossGame() {
  const canvas = document.getElementById('ringtossCanvas');
  const ctx = canvas.getContext('2d');

  ringtossGameState = {
    pegs: [],
    rings: [],
    tries: 3,
    score: 0,
    activeRing: null,
    finished: false,
    animationId: null
  };

  const rows = [
    { y: 120, count: 4, val: 5, color: '#dc2626' },
    { y: 220, count: 5, val: 2, color: '#3b82f6' },
    { y: 320, count: 6, val: 1, color: '#10b981' }
  ];

  rows.forEach(row => {
    const spacing = canvas.width / (row.count + 1);
    for (let i = 1; i <= row.count; i++) {
      ringtossGameState.pegs.push({
        x: i * spacing,
        y: row.y,
        val: row.val,
        color: row.color,
        hasRing: false
      });
    }
  });

  document.getElementById('ringtossNewGameBtn').onclick = () => {
    const tickets = getTickets();
    if (tickets < 8) {
      showPopup('Tickets insuffisants', 'Il vous faut 10 tickets !');
      return;
    }
    removeTickets(8);
    initRingTossGame();
    document.getElementById('ringtossResult').className = 'result-message';
    document.getElementById('ringtossNewGameBtn').style.display = 'none';
  };

  function getMousePos(e) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY
    };
  }

  const handleThrow = (e) => {
    if (ringtossGameState.finished || ringtossGameState.activeRing || ringtossGameState.tries <= 0) return;
    const pos = getMousePos(e);
    launchRing(pos.x, pos.y, ctx, canvas);
  };

  canvas.onmousedown = handleThrow;
  canvas.addEventListener('touchstart', (e) => { e.preventDefault(); handleThrow(e); }, { passive: false });

  updateRingUI();
  drawRingTossGame(ctx, canvas);
}

function updateRingUI() {
  document.getElementById('ringtossTriesDisplay').textContent = `Anneaux : ${ringtossGameState.tries}`;
  document.getElementById('ringtossScoreDisplay').textContent = `Gains : ${ticketsLabel(ringtossGameState.score)}`;
}

function launchRing(tx, ty, ctx, canvas) {
  ringtossGameState.activeRing = {
    startX: 300,
    startY: canvas.height + 50,
    x: 300,
    y: canvas.height + 50,
    targetX: tx,
    targetY: ty,
    progress: 0,
    speed: 0.02
  };

  function animateRing() {
    if (ringtossGameState.activeRing && ringtossGameState.activeRing.progress === 0) playFunfairSound('ringThrow');
    if (ringtossGameState.activeRing) {
      ringtossGameState.activeRing.progress += ringtossGameState.activeRing.speed;
      const p = ringtossGameState.activeRing.progress;

      const start = { x: ringtossGameState.activeRing.startX, y: ringtossGameState.activeRing.startY };
      const target = { x: ringtossGameState.activeRing.targetX, y: ringtossGameState.activeRing.targetY };

      ringtossGameState.activeRing.x = start.x + (target.x - start.x) * p;
      const arcHeight = 200;
      ringtossGameState.activeRing.y = start.y + (target.y - start.y) * p - Math.sin(p * Math.PI) * arcHeight;

      drawRingTossGame(ctx, canvas);

      if (p < 1) {
        requestAnimationFrame(animateRing);
      } else {
        checkRingLanding();
        drawRingTossGame(ctx, canvas);
      }
    }
  }
  animateRing();
}

function checkRingLanding() {
  const ring = ringtossGameState.activeRing;
  ringtossGameState.activeRing = null;
  ringtossGameState.tries--;

  let hit = false;
  ringtossGameState.pegs.forEach(peg => {
    const dist = Math.sqrt((ring.targetX - peg.x) ** 2 + (ring.targetY - peg.y) ** 2);
    if (dist < 20 && !peg.hasRing) {
      peg.hasRing = true;
      ringtossGameState.score += peg.val;
      hit = true;
    }
  });

  if (hit) playFunfairSound('ringClink');
  else playFunfairSound('thud');

  ringtossGameState.rings.push({ x: ring.targetX, y: ring.targetY, hit: hit });

  updateRingUI();

  if (ringtossGameState.tries <= 0) {
    finishRingToss();
  }
}

function drawRingTossGame(ctx, canvas) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#475569';
  ctx.beginPath();
  ctx.moveTo(0, 100);
  ctx.lineTo(canvas.width, 100);
  ctx.lineTo(canvas.width + 100, canvas.height);
  ctx.lineTo(-100, canvas.height);
  ctx.fill();

  ringtossGameState.pegs.forEach(peg => {
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath();
    ctx.ellipse(peg.x, peg.y + 5, 10, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = peg.color;
    ctx.fillRect(peg.x - 4, peg.y - 40, 8, 40);
    ctx.beginPath();
    ctx.arc(peg.x, peg.y - 40, 4, 0, Math.PI * 2);
    ctx.fill();

    if (peg.hasRing) {
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(peg.x, peg.y - 10, 20, 10, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  });

  ringtossGameState.rings.forEach(ring => {
    if (!ring.hit) {
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.5)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(ring.x, ring.y, 20, 10, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  });

  if (ringtossGameState.activeRing) {
    const ring = ringtossGameState.activeRing;
    const scale = 1 + (1 - ring.progress);
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 5 * scale;
    ctx.beginPath();
    ctx.ellipse(ring.x, ring.y, 30 * scale, 15 * scale, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (!ringtossGameState.finished && ringtossGameState.tries > 0 && !ringtossGameState.activeRing) {
    ctx.fillStyle = '#000';
    ctx.font = '16px Poppins';
    ctx.textAlign = 'center';
    ctx.fillText('Touchez le plateau pour lancer un anneau', canvas.width / 2, 40);
  }
}

function finishRingToss() {
  ringtossGameState.finished = true;

  const score = ringtossGameState.score;
  if (score > 0) {
    addTickets(score);
    updateStats(true, score);
    playFunfairSound('win');
    showResult('ringtossResult', 'win', `Bien joué ! Vous gagnez ${ticketsLabel(score)} !`);
    if (score >= 5) createConfetti();
  } else {
    updateStats(false, 0);
    playFunfairSound('lose');
    showResult('ringtossResult', 'lose', `Aucun piquet touché... Réessayez !`);
  }

  document.getElementById('ringtossNewGameBtn').style.display = 'block';
}

const FISH_LENGTHS = [6, 5, 5, 4, 4, 4, 3, 3, 3, 3, 2, 2, 2, 2, 2];
const FISH_CENTER = { x: 300, y: 392 };
const FISH_SHOW = { x: 300, y: 228 };
const FISH_REST = { x: 480, y: 190 };
const FISH_BASE = { x: 565, y: 150 };
const FISH_TIME = { rod: 350, rise: 450, open: 100, hold: 900, send: 450, reveal: 1500 };
const FISH_SIZE = { head: 1.2, slot: 0.5, mini: 0.46, hole: 44 };
const FISH_COLOR = { body: '#b5dc2e', shine: 'rgba(255, 255, 255, 0.45)', line: '#4d6b0a', teal: '#19b7b9', tealLine: '#0b7a80' };
let fishingGameState = null;

const fishLerp = (a, b, k) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
const fishClamp = (v) => Math.min(1, Math.max(0, v));
const fishSlot = (i) => ({ x: 115 + i * 185, y: 62 });
const fishSlotHead = (i) => ({ x: fishSlot(i).x - 32, y: fishSlot(i).y - 35 });
const fishMouth = (p, sc) => ({ x: p.x, y: p.y + 14 * sc });

function fishOpen(p, len) {
  if (p <= 0) return 0;
  if (p >= len) return len;
  const n = Math.floor(p);
  return n + fishClamp((p - n) / 0.4);
}

function fishingGain(total) {
  return total < 10 ? 0 : total < 12 ? 2 : total < 14 ? 4 : total < 16 ? 6 : 7;
}

function initFishingGame() {
  const canvas = document.getElementById('fishingCanvas');
  const ctx = canvas.getContext('2d');

  document.querySelector('.hud-center').classList.add('fish');
  document.querySelectorAll('.hud-fish').forEach((el) => { el.hidden = false; });

  const lengths = FISH_LENGTHS.slice();
  for (let i = lengths.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [lengths[i], lengths[j]] = [lengths[j], lengths[i]];
  }

  const holes = lengths.map((len, i) => {
    const inner = i < 5;
    const k = inner ? i : i - 5;
    const angle = -Math.PI / 2 + (k / (inner ? 5 : 10)) * Math.PI * 2 + (inner ? 0 : Math.PI / 10);
    const radius = inner ? 80 : 190;
    return {
      x: FISH_CENTER.x + Math.cos(angle) * radius,
      y: FISH_CENTER.y + Math.sin(angle) * radius,
      len,
      taken: false
    };
  });

  fishingGameState = { holes, slots: [], total: 0, catches: 0, anim: null, reveal: 0, finished: false, raf: 0 };

  document.getElementById('fishingNewGameBtn').onclick = () => {
    if (getTickets() < 3) {
      showPopup('Tickets insuffisants', 'Il vous faut 3 tickets !');
      return;
    }
    removeTickets(3);
    initFishingGame();
    document.getElementById('fishingResult').className = 'result-message';
    document.getElementById('fishingNewGameBtn').style.display = 'none';
  };

  canvas.onpointerdown = (e) => {
    const s = fishingGameState;
    if (s.finished || s.anim || s.catches >= 3) return;
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * canvas.width / rect.width;
    const y = (e.clientY - rect.top) * canvas.height / rect.height;
    const hole = s.holes.find((h) => !h.taken && Math.hypot(h.x - x, h.y - y) < 47);
    if (!hole) return;
    const now = performance.now();
    s.anim = { hole, t0: now, o: 0 };
    playFunfairSound('ringThrow');
    canvas.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    fishingFrame(now);
  };

  updateFishingUI();
  drawFishing(ctx, canvas, null, FISH_REST, 0);
}

function updateFishingUI() {
  document.getElementById('fishingTotal').textContent = fishingGameState.total;
  document.getElementById('fishingCatches').textContent = fishingGameState.catches;
}

function fishingFrame(now) {
  const s = fishingGameState;
  const canvas = document.getElementById('fishingCanvas');
  const ctx = canvas.getContext('2d');
  const T = FISH_TIME;
  const a = s.anim;
  let fish = null;
  let tip = FISH_REST;

  if (a) {
    const h = a.hole;
    const e = now - a.t0;
    const shown = T.rod + T.rise;
    const full = shown + h.len * T.open;
    const sent = full + T.hold;
    if (e >= T.rod) h.taken = true;
    if (e >= sent + T.send) {
      s.anim = null;
      s.slots.push(h.len);
      s.total += h.len;
      s.catches++;
      updateFishingUI();
      playFunfairSound('coverDrop');
      if (s.catches >= 3) s.reveal = now;
    } else if (e < T.rod) {
      tip = fishLerp(FISH_REST, fishMouth(h, FISH_SIZE.head), e / T.rod);
    } else {
      const i = s.slots.length;
      const rise = fishClamp((e - T.rod) / T.rise);
      const k = fishClamp((e - sent) / T.send);
      const pos = fishLerp(fishLerp(h, FISH_SHOW, rise * rise * (3 - 2 * rise)), fishSlotHead(i), k);
      const sc = FISH_SIZE.head + (FISH_SIZE.slot - FISH_SIZE.head) * k;
      const open = fishOpen((e - shown) / T.open, h.len);
      const drop = 46 * (1 - fishClamp((e - full + T.open * 0.6) / 160)) ** 2;
      const num = open >= h.len
        ? { ...fishLerp({ x: FISH_SHOW.x, y: FISH_SHOW.y - 82 - drop }, { x: fishSlot(i).x + 38, y: fishSlot(i).y }, k), size: 54 - 14 * k }
        : null;
      if (Math.floor(open) > a.o) {
        a.o = Math.floor(open);
        playFunfairSound('ringClink');
      }
      fish = { x: pos.x, y: pos.y, sc, len: h.len, open, num };
      tip = fishMouth(pos, sc);
    }
  }

  const done = s.reveal && now - s.reveal >= T.reveal;
  if (done) {
    s.reveal = 0;
    s.finished = true;
  }
  drawFishing(ctx, canvas, fish, tip, now);

  if (done) finishFishing();
  else if (s.anim || s.reveal) s.raf = requestAnimationFrame(fishingFrame);
}

function drawFish(ctx, x, y, sc, len, open) {
  const C = FISH_COLOR;
  const ellipse = (cx, cy, rx, ry, rot = 0) => ctx.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2);
  const blob = (fill, stroke, shape) => {
    ctx.beginPath();
    shape();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  };
  const bottom = 40 + 20 * (len - 1) * fishClamp(open - (len - 1)) ** 2;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sc, sc);
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';

  if (open > len - 1) {
    blob(C.teal, C.tealLine, () => {
      ctx.moveTo(-8, bottom - 4);
      ctx.lineTo(-17, bottom + 18);
      ctx.lineTo(0, bottom + 11);
      ctx.lineTo(17, bottom + 18);
      ctx.lineTo(8, bottom - 4);
      ctx.closePath();
    });
  }

  for (let i = len - 1; i >= 0; i--) {
    const f = fishClamp(open - i);
    if (!f) continue;
    const w = 52 - 3.6 * i;
    const top = 16 + 20 * i * f * f;
    blob(C.body, C.line, () => ctx.roundRect(-w / 2, top, w, 24, 8));
    blob(C.shine, null, () => ctx.roundRect(-w / 2 + 4, top + 4, 5, 16, 2.5));
  }

  [-1, 1].forEach((d) => blob(C.teal, C.tealLine, () => ellipse(d * 28, 6, 6, 10, d * 0.5)));
  blob(C.body, C.line, () => ellipse(0, 0, 30, 26));
  blob(C.shine, null, () => ellipse(-8, -15, 10, 4.5, -0.4));
  [-1, 1].forEach((d) => {
    blob('#ffffff', C.line, () => ellipse(d * 12, -4, 8, 8));
    blob('#080403', null, () => ellipse(d * 12, -3, 4.6, 4.6));
    blob('#ffffff', null, () => ellipse(d * 10.5, -4.8, 1.6, 1.6));
  });
  blob(C.teal, C.tealLine, () => ellipse(0, 15, 12.5, 8));
  blob('#2a0f08', null, () => ellipse(0, 13, 9, 5.5));

  ctx.restore();
}

function drawFishNumber(ctx, n, x, y, size) {
  ctx.font = `bold ${size}px Poppins`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = size / 5;
  ctx.strokeStyle = '#2b130d';
  ctx.strokeText(n, x, y);
  ctx.fillStyle = '#fdf0d5';
  ctx.fillText(n, x, y);
}

function drawFishing(ctx, canvas, fish, tip, now) {
  const s = fishingGameState;
  const re = s.reveal ? now - s.reveal : 0;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  for (let i = 0; i < 3; i++) {
    const c = fishSlot(i);
    ctx.fillStyle = '#2b130d';
    ctx.strokeStyle = '#4a2218';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(c.x - 85, c.y - 56, 170, 112, 12);
    ctx.fill();
    ctx.stroke();
    if (s.slots[i]) {
      const p = fishSlotHead(i);
      drawFish(ctx, p.x, p.y, FISH_SIZE.slot, s.slots[i], s.slots[i]);
      drawFishNumber(ctx, s.slots[i], c.x + 38, c.y, 40);
    }
  }

  ctx.fillStyle = '#fde047';
  ctx.strokeStyle = '#d4b106';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(FISH_CENTER.x, FISH_CENTER.y, 262, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(FISH_CENTER.x, FISH_CENTER.y, 135, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#1e0c09';
  s.holes.forEach((h) => {
    ctx.beginPath();
    ctx.arc(h.x, h.y, FISH_SIZE.hole, 0, Math.PI * 2);
    ctx.fill();
  });

  s.holes.filter((h) => !h.taken).forEach((h, j) => {
    const sc = s.finished
      ? FISH_SIZE.mini
      : FISH_SIZE.head + (FISH_SIZE.mini - FISH_SIZE.head) * fishClamp((re - j * 45) / 100);
    const open = s.finished ? h.len : fishOpen((re - j * 45 - 100) / 50, h.len);
    drawFish(ctx, h.x, h.y, sc, h.len, open);
    if (open >= h.len) drawFishNumber(ctx, h.len, h.x, h.y - 28, 24);
  });

  if (fish) {
    ctx.fillStyle = 'rgba(20, 8, 6, 0.55)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    drawFish(ctx, fish.x, fish.y, fish.sc, fish.len, fish.open);
    if (fish.num) drawFishNumber(ctx, fish.len, fish.num.x, fish.num.y, fish.num.size);
  }

  ctx.strokeStyle = FISH_COLOR.teal;
  ctx.fillStyle = FISH_COLOR.teal;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(FISH_BASE.x, FISH_BASE.y);
  ctx.lineTo(tip.x, tip.y);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(tip.x, tip.y, 6, 0, Math.PI * 2);
  ctx.fill();
}

function finishFishing() {
  const total = fishingGameState.total;
  const gain = fishingGain(total);

  if (gain > 0) {
    addTickets(gain);
    updateStats(true, gain);
    playFunfairSound('win');
    showResult('fishingResult', 'win', `Bien joué ! Total ${total} : vous gagnez ${ticketsLabel(gain)} !`);
    if (gain >= 6) createConfetti();
  } else {
    updateStats(false, 0);
    playFunfairSound('lose');
    showResult('fishingResult', 'lose', `Total ${total}... Il faut au moins 10 pour gagner. Réessayez !`);
  }

  document.getElementById('fishingNewGameBtn').style.display = 'block';
}

function showResult(elementId, type, message) {
  const resultEl = document.getElementById(elementId);
  resultEl.textContent = message;
  resultEl.className = `result-message ${type} show`;
}

function createConfetti() {
  for (let i = 0; i < 50; i++) {
    setTimeout(() => {
      const confetti = document.createElement('div');
      confetti.className = 'confetti';
      confetti.style.left = Math.random() * 100 + 'vw';
      confetti.style.animationDelay = Math.random() * 0.5 + 's';
      confetti.style.background = ['#dc2626', '#f59e0b', '#fbbf24', '#10b981'][Math.floor(Math.random() * 4)];
      document.body.appendChild(confetti);

      setTimeout(() => confetti.remove(), 3000);
    }, i * 30);
  }
}

const rulesOverlay = document.getElementById('rulesOverlay');
const statsOverlay = document.getElementById('statsOverlay');

function closeOverlays() {
  rulesOverlay.classList.remove('open');
  statsOverlay.classList.remove('open');
}

function openRules() {
  closeOverlays();
  rulesOverlay.classList.add('open');
}

function openStats() {
  let byGame = {};
  try {
    byGame = JSON.parse(localStorage.getItem(STORAGE_KEYS.GAME_STATS)) || {};
  } catch (e) { }
  const stats = (currentGameType && byGame[currentGameType]) || {};
  const titleEl = document.getElementById('statsTitle');
  if (titleEl && currentGameType && GAMES_CONFIG[currentGameType]) {
    titleEl.textContent = `Statistiques : ${GAMES_CONFIG[currentGameType].name}`;
  }
  document.getElementById('statTotalGames').textContent = stats.totalGames || 0;
  document.getElementById('statTotalWins').textContent = stats.totalWins || 0;
  document.getElementById('statTotalTicketsWon').textContent = stats.totalTicketsWon || 0;
  document.getElementById('statBiggestWin').textContent = ticketsLabel(stats.biggestWin || 0);
  closeOverlays();
  statsOverlay.classList.add('open');
}

document.getElementById('rulesBtn').addEventListener('click', openRules);
document.getElementById('statsBtn').addEventListener('click', openStats);
document.getElementById('rulesClose').addEventListener('click', closeOverlays);
document.getElementById('statsClose').addEventListener('click', closeOverlays);
[rulesOverlay, statsOverlay].forEach((overlay) => {
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeOverlays();
  });
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeOverlays();
});

function fitFunfairViewport() {
  const container = document.querySelector('.game-container');
  if (!container) return;
  container.style.zoom = '1';
  container.style.paddingBottom = '14px';
  const neededH = container.scrollHeight + 52;
  const availH = window.innerHeight - 6;
  if (neededH > availH && availH > 200) {
    const scale = Math.max(0.65, Math.min(1, availH / neededH));
    container.style.zoom = scale.toFixed(3);
  }
}

let fitRaf = 0;
function scheduleFit() {
  cancelAnimationFrame(fitRaf);
  fitRaf = requestAnimationFrame(fitFunfairViewport);
}

window.addEventListener('resize', scheduleFit);

init();
scheduleFit();
