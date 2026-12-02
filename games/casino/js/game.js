import { startCasinoMusic, playCasinoSound } from '../../../js/utils/audio.js';
import { checkDailyChallenge } from '../../../js/utils/dailyChallenge.js';
import { initAudioControls } from './core/audioControls.js';

initAudioControls();

let musicStarted = false;
const startInitialMusic = () => {
  if (!musicStarted) {
    musicStarted = true;
    startCasinoMusic();
    document.removeEventListener('mousedown', startInitialMusic);
    document.removeEventListener('keydown', startInitialMusic);
    document.removeEventListener('touchstart', startInitialMusic);
  }
};
document.addEventListener('mousedown', startInitialMusic);
document.addEventListener('keydown', startInitialMusic);
document.addEventListener('touchstart', startInitialMusic);

const STORAGE_KEYS = {
  MONEY: "global_money",
  STATS: "casino_stats",
  GAME_STATS: "casino_stats_by_game",
};

const DC_KEYS = {
  WIN_STREAK: 'casino_dc_win_streak',
  SCRATCH_WIN_STREAK: 'casino_dc_scratch_win_streak',
  START_BALANCE: 'global_initial_budget',
};

function _initDCTracking() {
  if (!sessionStorage.getItem(DC_KEYS.START_BALANCE)) {
    sessionStorage.setItem(DC_KEYS.START_BALANCE, getMoney());
  }
}

const SCRATCH_CONFIG = {
  bet: 5,
  symbols: ["💎", "👑", "⭐", "🍒", "🍋", "🔔", "💰"],
  prizes: {
    "💎": 100,
    "👑": 50,
    "⭐": 25,
    "🍒": 15,
    "🍋": 10,
    "🔔": 5,
    "💰": 5,
  },
};

const SLOTS_CONFIG = {
  bet: 2,
  symbols: ["💎", "👑", "⭐", "🍒", "🍋", "🔔"],
  prizes: {
    "💎": 50,
    "👑": 30,
    "⭐": 20,
    "🍒": 10,
    "🍋": 5,
    "🔔": 4,
  },
  weights: {
    "💎": 1,
    "👑": 2,
    "⭐": 5,
    "🍒": 10,
    "🍋": 15,
    "🔔": 20,
  },
};

const CARD_CONFIG = {
  bet: 10,
  cards: [
    { value: "A", display: "As", prize: 30, suit: "♠", suitDisplay: "♠" },
    { value: "K", display: "Roi", prize: 20, suit: "♥", suitDisplay: "♥" },
    { value: "Q", display: "Dame", prize: 15, suit: "♦", suitDisplay: "♦" },
    { value: "J", display: "Valet", prize: 10, suit: "♣", suitDisplay: "♣" },
    { value: "10", display: "10", prize: 5, suit: "♠", suitDisplay: "♠" },
    { value: "9", display: "9", prize: 5, suit: "♥", suitDisplay: "♥" },
    { value: "8", display: "8", prize: 5, suit: "♦", suitDisplay: "♦" },
    { value: "7", display: "7", prize: 5, suit: "♣", suitDisplay: "♣" },
    { value: "6", display: "6", prize: 0, suit: "♠", suitDisplay: "♠" },
    { value: "5", display: "5", prize: 0, suit: "♥", suitDisplay: "♥" },
    { value: "4", display: "4", prize: 0, suit: "♦", suitDisplay: "♦" },
    { value: "3", display: "3", prize: 0, suit: "♣", suitDisplay: "♣" },
    { value: "2", display: "2", prize: 0, suit: "♠", suitDisplay: "♠" },
  ],
};

const WHEEL_CONFIG = {
  bet: 50,
  sectors: [
    { label: "JACKPOT", prize: 500, color: "#c9a24a" },
    { label: "Perdu", prize: 0, color: "#0b0b0b" },
    { label: "100 jetons", prize: 100, color: "#1f6b43" },
    { label: "Perdu", prize: 0, color: "#0b0b0b" },
    { label: "50 jetons", prize: 50, color: "#8f7230" },
    { label: "10 jetons", prize: 10, color: "#14472d" },
    { label: "30 jetons", prize: 30, color: "#2f8a5a" },
    { label: "5 jetons", prize: 5, color: "#6b5522" },
    { label: "20 jetons", prize: 20, color: "#1f6b43" },
    { label: "2 jetons", prize: 2, color: "#14472d" },
  ],
};

const CRASH_CONFIG = {
  bet: 20,
  minCrashPoint: 1.1,
  maxCrashPoint: 50,
};

const BLACKJACK_CONFIG = {
  bet: 5,
};

const PLINKO_CONFIG = {
  bet: 5,
  rows: 10,
  multipliers: [8, 5, 3, 2, 1, 0.5, 0, 0.5, 1, 2, 3, 5, 8],
  prizes: [40, 25, 15, 10, 5, 2.5, 0, 2.5, 5, 10, 15, 25, 40],
};

const HILO_CONFIG = {
  bet: 5,
  multiplierPerWin: 1.5,
};

const ROULETTE_CONFIG = {
  bet: 10,
  order: [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26],
  reds: new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]),
};

const gameMoneyEl = document.getElementById("gameMoney");
const betAmountEl = document.getElementById("betAmount");
const gameTitleEl = document.getElementById("gameTitle");

const scratchGame = document.getElementById("scratchGame");
const slotsGame = document.getElementById("slotsGame");
const cardGame = document.getElementById("cardGame");
const wheelGame = document.getElementById("wheelGame");
const crashGame = document.getElementById("crashGame");
const blackjackGame = document.getElementById("blackjackGame");
const plinkoGame = document.getElementById("plinkoGame");
const hiloGame = document.getElementById("hiloGame");
const rouletteGame = document.getElementById("rouletteGame");
const gameOverDiv = document.getElementById("gameOver");

let currentGame = null;
let currentMoney = 0;

function init() {
  currentMoney = getMoney();
  if (currentMoney === null) {
    window.location.href = "index.html";
    return;
  }

  currentGame = sessionStorage.getItem("casino_current_game");
  if (!currentGame) {
    window.location.href = "index.html";
    return;
  }

  switch (currentGame) {
    case "scratch":
      initScratchGame();
      break;
    case "slots":
      initSlotsGame();
      break;
    case "card":
      initCardGame();
      break;
    case "wheel":
      initWheelGame();
      break;
    case "crash":
      initCrashGame();
      break;
    case "blackjack":
      initBlackjackGame();
      break;
    case "plinko":
      initPlinkoGame();
      break;
    case "hilo":
      initHiloGame();
      break;
    case "roulette":
      initRouletteGame();
      break;
  }

  const rulesBlock = document.querySelector(`.rules-block[data-game="${currentGame}"]`);
  if (rulesBlock) rulesBlock.hidden = false;
  document.getElementById("rulesTitle").textContent = `Règles : ${gameTitleEl.textContent}`;

  updateMoneyDisplay();
  _initDCTracking();
}

function getMoney() {
  const money = localStorage.getItem(STORAGE_KEYS.MONEY);
  return money !== null ? parseInt(money) : null;
}

function setMoney(amount) {
  currentMoney = amount;
  localStorage.setItem(STORAGE_KEYS.MONEY, amount);
  updateMoneyDisplay();
}

function updateMoneyDisplay() {
  gameMoneyEl.textContent = `${currentMoney} jetons`;
}

function canPlay(bet) {
  return currentMoney >= bet;
}

function deductBet(bet) {
  setMoney(currentMoney - bet);
}

function addWinnings(amount) {
  setMoney(currentMoney + amount);
}

function getStats() {
  const stats = localStorage.getItem(STORAGE_KEYS.STATS);
  if (!stats) {
    return {
      totalGames: 0,
      totalWins: 0,
      totalEarnings: 0,
      biggestWin: 0,
    };
  }
  return JSON.parse(stats);
}

function defaultStats() {
  return { totalGames: 0, totalWins: 0, totalEarnings: 0, biggestWin: 0 };
}

function getAllGameStats() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.GAME_STATS)) || {};
  } catch (e) {
    return {};
  }
}

function getGameStats(game) {
  return { ...defaultStats(), ...(getAllGameStats()[game] || {}) };
}

function updateStats(won, winAmount = 0, gameType = null) {
  const stats = getStats();
  stats.totalGames++;
  if (won) {
    stats.totalWins++;
    stats.totalEarnings += winAmount;
    if (winAmount > stats.biggestWin) stats.biggestWin = winAmount;
  }
  localStorage.setItem(STORAGE_KEYS.STATS, JSON.stringify(stats));

  if (currentGame) {
    const all = getAllGameStats();
    const gameStats = { ...defaultStats(), ...(all[currentGame] || {}) };
    gameStats.totalGames++;
    if (won) {
      gameStats.totalWins++;
      gameStats.totalEarnings += winAmount;
      if (winAmount > gameStats.biggestWin) gameStats.biggestWin = winAmount;
    }
    all[currentGame] = gameStats;
    localStorage.setItem(STORAGE_KEYS.GAME_STATS, JSON.stringify(all));
  }

  const prevStreak = parseInt(sessionStorage.getItem(DC_KEYS.WIN_STREAK) || '0');
  const newStreak = won ? prevStreak + 1 : 0;
  sessionStorage.setItem(DC_KEYS.WIN_STREAK, newStreak);

  if (gameType === 'scratch') {
    const prevScratch = parseInt(sessionStorage.getItem(DC_KEYS.SCRATCH_WIN_STREAK) || '0');
    const newScratch = won ? prevScratch + 1 : 0;
    sessionStorage.setItem(DC_KEYS.SCRATCH_WIN_STREAK, newScratch);
  }

  _checkCasinoChallenges(gameType);
}

async function _checkCasinoChallenges(gameType = null) {
  const balance = getMoney();
  const winStreak = parseInt(sessionStorage.getItem(DC_KEYS.WIN_STREAK) || '0');
  const scratchStreak = parseInt(sessionStorage.getItem(DC_KEYS.SCRATCH_WIN_STREAK) || '0');
  const startBalance = parseInt(localStorage.getItem(STORAGE_KEYS.INITIAL_BUDGET) || '0');

  await checkDailyChallenge({
    gameId: 'casino',
    balance,
    winStreak,
    scratchWinStreak: scratchStreak,
    startBalance,
    lostAll: balance === 0 && gameType === 'wheel',
    _gameType: gameType,
  });
}

let scratchCells = [];
let revealedCount = 0;

function initScratchGame() {
  scratchGame.style.display = "block";
  gameTitleEl.textContent = "Ticket à gratter";
  betAmountEl.textContent = `${SCRATCH_CONFIG.bet} jetons`;

  createScratchCard();
}

function createScratchCard() {
  const grid = document.getElementById("scratchGrid");
  const resultDiv = document.getElementById("scratchResult");
  const revealBtn = document.getElementById("revealAllBtn");
  const newBtn = document.getElementById("newScratchBtn");

  grid.innerHTML = "";
  resultDiv.textContent = "";
  resultDiv.className = "result-message";
  revealBtn.style.display = "none";
  newBtn.style.display = "none";

  scratchCells = [];
  revealedCount = 0;

  const symbols = generateScratchSymbols();

  symbols.forEach((symbol, index) => {
    const cell = document.createElement("div");
    cell.className = "scratch-cell";
    cell.dataset.symbol = symbol;
    cell.dataset.index = index;

    const back = document.createElement("div");
    back.className = "scratch-back";
    back.textContent = symbol;

    const front = document.createElement("div");
    front.className = "scratch-front";
    front.textContent = "?";

    cell.appendChild(back);
    cell.appendChild(front);

    cell.addEventListener("click", () => revealCell(cell));

    grid.appendChild(cell);
    scratchCells.push(cell);
  });

  if (!canPlay(SCRATCH_CONFIG.bet)) {
    showGameOver();
    return;
  }

  deductBet(SCRATCH_CONFIG.bet);
}

function generateScratchSymbols() {
  const symbols = [];
  const willWin = Math.random() < 0.2;

  if (willWin) {
    const rand = Math.random();
    let winSymbol;

    if (rand < 0.5) winSymbol = "🔔";
    else if (rand < 0.75) winSymbol = "💰";
    else if (rand < 0.9) winSymbol = "🍋";
    else if (rand < 0.97) winSymbol = "🍒";
    else if (rand < 0.99) winSymbol = "⭐";
    else if (rand < 0.998) winSymbol = "👑";
    else winSymbol = "💎";

    symbols.push(winSymbol, winSymbol, winSymbol);

    const otherSymbols = SCRATCH_CONFIG.symbols.filter((s) => s !== winSymbol);

    const fillCounts = {};
    while (symbols.length < 9) {
      const randomSymbol = otherSymbols[Math.floor(Math.random() * otherSymbols.length)];

      if (!fillCounts[randomSymbol]) fillCounts[randomSymbol] = 0;

      if (fillCounts[randomSymbol] < 2) {
        symbols.push(randomSymbol);
        fillCounts[randomSymbol]++;
      }
    }
  } else {
    const usedCounts = {};
    while (symbols.length < 9) {
      const randomSymbol = SCRATCH_CONFIG.symbols[Math.floor(Math.random() * SCRATCH_CONFIG.symbols.length)];
      if (!usedCounts[randomSymbol]) usedCounts[randomSymbol] = 0;
      if (usedCounts[randomSymbol] < 2) {
        symbols.push(randomSymbol);
        usedCounts[randomSymbol]++;
      }
    }
  }

  return symbols.sort(() => Math.random() - 0.5);
}

function revealCell(cell) {
  if (cell.classList.contains("revealed")) return;

  cell.classList.add("revealed");
  playCasinoSound('scratch');
  revealedCount++;

  if (revealedCount === 3) {
    document.getElementById("revealAllBtn").style.display = "inline-block";
  }

  if (revealedCount === 9) {
    checkScratchWin();
  }
}

function revealAll() {
  scratchCells.forEach((cell) => {
    cell.classList.add("revealed");
  });
  revealedCount = 9;
  checkScratchWin();
}

function checkScratchWin() {
  const symbols = scratchCells.map((cell) => cell.dataset.symbol);
  const counts = {};

  symbols.forEach((symbol) => {
    counts[symbol] = (counts[symbol] || 0) + 1;
  });

  const winningSymbol = Object.keys(counts).find(
    (symbol) => counts[symbol] >= 3,
  );

  const resultDiv = document.getElementById("scratchResult");
  const revealBtn = document.getElementById("revealAllBtn");
  const newBtn = document.getElementById("newScratchBtn");

  revealBtn.style.display = "none";
  newBtn.style.display = "inline-block";

  if (winningSymbol) {
    const prize = SCRATCH_CONFIG.prizes[winningSymbol];

    scratchCells.forEach((cell) => {
      if (cell.dataset.symbol === winningSymbol) {
        cell.classList.add("winning");
      }
    });

    addWinnings(prize);
    updateStats(true, prize, 'scratch');

    playCasinoSound('win');
    resultDiv.textContent = `GAGNÉ ! ${winningSymbol} × 3 = ${prize} jetons`;
    resultDiv.className = "result-message win";
  } else {
    updateStats(false, 0, 'scratch');

    playCasinoSound('lose');
    resultDiv.textContent = `Perdu ! Aucun symbole identique trouvé.`;
    resultDiv.className = "result-message lose";
  }
}

document.getElementById("revealAllBtn")?.addEventListener("click", revealAll);
document.getElementById("newScratchBtn")?.addEventListener("click", () => {
  if (!canPlay(SCRATCH_CONFIG.bet)) {
    showGameOver();
    return;
  }
  createScratchCard();
});

let isSpinning = false;

function initSlotsGame() {
  slotsGame.style.display = "block";
  gameTitleEl.textContent = "Machine à sous";
  betAmountEl.textContent = `${SLOTS_CONFIG.bet} jetons`;

  initSlotReels();

  document.getElementById("spinBtn").addEventListener("click", spinSlots);
}

function initSlotReels() {
  for (let i = 1; i <= 3; i++) {
    const reel = document.getElementById(`reel${i}`);
    const strip = reel.querySelector(".reel-strip");

    for (let j = 0; j < 20; j++) {
      const symbol = document.createElement("div");
      symbol.className = "reel-symbol";
      symbol.textContent = getWeightedRandomSymbol();
      strip.appendChild(symbol);
    }
  }
}

function getWeightedRandomSymbol() {
  const weights = SLOTS_CONFIG.weights;
  const totalWeight = Object.values(weights).reduce((sum, w) => sum + w, 0);

  let random = Math.random() * totalWeight;

  for (const [symbol, weight] of Object.entries(weights)) {
    random -= weight;
    if (random <= 0) {
      return symbol;
    }
  }

  return SLOTS_CONFIG.symbols[0];
}

function spinSlots() {
  if (isSpinning) return;

  if (!canPlay(SLOTS_CONFIG.bet)) {
    showGameOver();
    return;
  }

  deductBet(SLOTS_CONFIG.bet);
  isSpinning = true;
  playCasinoSound('slotsRolling');

  const spinBtn = document.getElementById("spinBtn");
  spinBtn.disabled = true;

  const resultDiv = document.getElementById("slotsResult");
  resultDiv.textContent = "";
  resultDiv.className = "result-message";

  const willWin = Math.random() < 0.15;
  let finalSymbols;

  if (willWin) {
    const rand = Math.random();
    let winSymbol;

    if (rand < 0.5) {
      winSymbol = "🔔";
    } else if (rand < 0.8) {
      winSymbol = "🍋";
    } else if (rand < 0.93) {
      winSymbol = "🍒";
    } else if (rand < 0.98) {
      winSymbol = "⭐";
    } else if (rand < 0.996) {
      winSymbol = "👑";
    } else {
      winSymbol = "💎";
    }

    finalSymbols = [winSymbol, winSymbol, winSymbol];
  } else {
    finalSymbols = [
      getWeightedRandomSymbol(),
      getWeightedRandomSymbol(),
      getWeightedRandomSymbol(),
    ];

    while (
      finalSymbols[0] === finalSymbols[1] &&
      finalSymbols[1] === finalSymbols[2]
    ) {
      finalSymbols[2] = getWeightedRandomSymbol();
    }
  }

  const reels = [1, 2, 3].map((i) => document.getElementById(`reel${i}`));

  reels.forEach((reel, index) => {
    reel.classList.add("spinning");

    setTimeout(
      () => {
        reel.classList.remove("spinning");
        playCasinoSound('reelStop');

        const strip = reel.querySelector(".reel-strip");
        const symbols = strip.querySelectorAll(".reel-symbol");
        symbols[0].textContent = finalSymbols[index];

        if (index === 2) {
          setTimeout(() => checkSlotsWin(finalSymbols), 500);
        }
      },
      2000 + index * 500,
    );
  });
}

function checkSlotsWin(symbols) {
  const resultDiv = document.getElementById("slotsResult");
  const spinBtn = document.getElementById("spinBtn");

  if (symbols[0] === symbols[1] && symbols[1] === symbols[2]) {
    const prize = SLOTS_CONFIG.prizes[symbols[0]];

    addWinnings(prize);
    updateStats(true, prize, 'wheel');

    playCasinoSound('jackpot');
    resultDiv.textContent = `JACKPOT ! ${symbols[0]} × 3 = ${prize} jetons`;
    resultDiv.className = "result-message win";
  } else {
    updateStats(false);

    playCasinoSound('lose');
    resultDiv.textContent = `Pas de chance ! Réessayez.`;
    resultDiv.className = "result-message lose";
  }

  isSpinning = false;
  spinBtn.disabled = false;
}

let currentCard = null;
let cardFlipped = false;

function initCardGame() {
  cardGame.style.display = "block";
  gameTitleEl.textContent = "Carte Chance";
  betAmountEl.textContent = `${CARD_CONFIG.bet} jetons`;

  createCardDeck();
}

function createCardDeck() {
  const deck = document.getElementById("cardDeck");
  const resultDiv = document.getElementById("cardResult");
  const newBtn = document.getElementById("newCardBtn");

  deck.innerHTML = "";
  resultDiv.textContent = "";
  resultDiv.className = "result-message";
  newBtn.style.display = "none";
  cardFlipped = false;

  if (!canPlay(CARD_CONFIG.bet)) {
    showGameOver();
    return;
  }

  deductBet(CARD_CONFIG.bet);

  currentCard =
    CARD_CONFIG.cards[Math.floor(Math.random() * CARD_CONFIG.cards.length)];

  const cardElement = document.createElement("div");
  cardElement.className = "playing-card";

  const cardFront = document.createElement("div");
  cardFront.className = "card-face card-front";
  cardFront.textContent = "?";

  const cardBack = document.createElement("div");
  cardBack.className = "card-face card-back";

  const suitColor =
    currentCard.suit === "♥" || currentCard.suit === "♦" ? "red" : "black";

  const cardSuit = document.createElement("div");
  cardSuit.className = `card-suit ${suitColor}`;
  cardSuit.textContent = currentCard.suitDisplay;

  const cardValue = document.createElement("div");
  cardValue.className = "card-value";
  cardValue.textContent = currentCard.display;

  cardBack.appendChild(cardSuit);
  cardBack.appendChild(cardValue);

  cardElement.appendChild(cardFront);
  cardElement.appendChild(cardBack);

  cardElement.addEventListener("click", () => flipCard(cardElement));

  deck.appendChild(cardElement);
}

function flipCard(cardElement) {
  if (cardFlipped) return;

  cardFlipped = true;
  playCasinoSound('flip');
  cardElement.classList.add("flipped");

  setTimeout(() => checkCardWin(), 800);
}

function checkCardWin() {
  const resultDiv = document.getElementById("cardResult");
  const newBtn = document.getElementById("newCardBtn");

  newBtn.style.display = "inline-block";

  const prize = currentCard.prize;

  if (prize > 0) {
    addWinnings(prize);
    updateStats(true, prize);

    playCasinoSound('win');
    resultDiv.textContent = `${currentCard.display} ! Vous gagnez ${prize} jetons !`;
    resultDiv.className = "result-message win";
  } else {
    updateStats(false, 0, 'wheel');

    playCasinoSound('lose');
    resultDiv.textContent = `${currentCard.display}... Pas de gain cette fois.`;
    resultDiv.className = "result-message lose";
  }
}

document.getElementById("newCardBtn")?.addEventListener("click", () => {
  if (!canPlay(CARD_CONFIG.bet)) {
    showGameOver();
    return;
  }
  createCardDeck();
});

let wheelCanvas = null;
let wheelCtx = null;
let wheelRotation = 0;
let isWheelSpinning = false;

function initWheelGame() {
  wheelGame.style.display = "block";
  gameTitleEl.textContent = "Roue de la Fortune";
  betAmountEl.textContent = `${WHEEL_CONFIG.bet} jetons`;

  wheelCanvas = document.getElementById("wheelCanvas");
  wheelCtx = wheelCanvas.getContext("2d");

  drawWheel();

  document.getElementById("spinWheelBtn").addEventListener("click", spinWheel);
}

function drawWheel(currentRotation = 0) {
  const centerX = wheelCanvas.width / 2;
  const centerY = wheelCanvas.height / 2;
  const radius = 230;
  const sectors = WHEEL_CONFIG.sectors;
  const sectorAngle = (2 * Math.PI) / sectors.length;

  wheelCtx.clearRect(0, 0, wheelCanvas.width, wheelCanvas.height);
  wheelCtx.save();
  wheelCtx.translate(centerX, centerY);
  wheelCtx.rotate(currentRotation);

  sectors.forEach((sector, i) => {
    const startAngle = i * sectorAngle - Math.PI / 2 - sectorAngle / 2;
    const endAngle = startAngle + sectorAngle;

    wheelCtx.beginPath();
    wheelCtx.arc(0, 0, radius, startAngle, endAngle);
    wheelCtx.lineTo(0, 0);
    wheelCtx.fillStyle = sector.color;
    wheelCtx.fill();

    wheelCtx.strokeStyle = "#efe9d6";
    wheelCtx.lineWidth = 3;
    wheelCtx.stroke();

    wheelCtx.save();
    wheelCtx.rotate(startAngle + sectorAngle / 2);
    wheelCtx.translate(radius - 20, 0);
    wheelCtx.textAlign = "right";
    wheelCtx.textBaseline = "middle";
    wheelCtx.fillStyle = sector.color === "#c9a24a" ? "#050806" : "#efe9d6";
    wheelCtx.font = "bold 16px Poppins";
    wheelCtx.fillText(sector.label, 0, 0);
    wheelCtx.restore();
  });

  wheelCtx.beginPath();
  wheelCtx.arc(0, 0, 30, 0, 2 * Math.PI);
  wheelCtx.fillStyle = "#efe9d6";
  wheelCtx.fill();
  wheelCtx.strokeStyle = "#c9a24a";
  wheelCtx.lineWidth = 5;
  wheelCtx.stroke();

  wheelCtx.restore();
}

function spinWheel() {
  if (isWheelSpinning) return;

  if (!canPlay(WHEEL_CONFIG.bet)) {
    showGameOver();
    return;
  }

  deductBet(WHEEL_CONFIG.bet);
  isWheelSpinning = true;
  playCasinoSound('wheelSpin');

  const spinBtn = document.getElementById("spinWheelBtn");
  spinBtn.disabled = true;

  const resultDiv = document.getElementById("wheelResult");
  resultDiv.textContent = "";

  const rand = Math.random();
  let targetSectorIndex;
  if (rand < 0.01) targetSectorIndex = 0;
  else if (rand < 0.06) targetSectorIndex = 2;
  else if (rand < 0.16) targetSectorIndex = 4;
  else if (rand < 0.3) targetSectorIndex = 6;
  else if (rand < 0.5) targetSectorIndex = 8;
  else if (rand < 0.65) targetSectorIndex = 5;
  else if (rand < 0.78) targetSectorIndex = 7;
  else if (rand < 0.88) targetSectorIndex = 9;
  else targetSectorIndex = Math.random() < 0.5 ? 1 : 3;

  const sectors = WHEEL_CONFIG.sectors;
  const numSectors = sectors.length;
  const sectorAngle = (2 * Math.PI) / numSectors;

  const targetAngle = -(targetSectorIndex * sectorAngle);

  const fullRotations = 5 + Math.floor(Math.random() * 3);
  const finalRotation = fullRotations * 2 * Math.PI + targetAngle;

  animateWheel(finalRotation, targetSectorIndex);
}

function animateWheel(finalRotation, targetSectorIndex) {
  const startRotation = 0;
  const duration = 4000;
  const startTime = Date.now();
  let lastTickAngle = 0;

  function animate() {
    const currentTime = Date.now();
    const elapsed = currentTime - startTime;
    const progress = Math.min(elapsed / duration, 1);

    const easeOut = 1 - Math.pow(1 - progress, 3);

    wheelRotation = startRotation + finalRotation * easeOut;
    drawWheel(wheelRotation);

    const currentTickAngle = Math.floor(wheelRotation / ((2 * Math.PI) / WHEEL_CONFIG.sectors.length));
    if (currentTickAngle > lastTickAngle) {
      playCasinoSound('wheelTick');
      lastTickAngle = currentTickAngle;
    }

    if (progress < 1) {
      requestAnimationFrame(animate);
    } else {
      wheelRotation = finalRotation;
      drawWheel(wheelRotation);
      checkWheelWin(targetSectorIndex);
    }
  }

  animate();
}

function checkWheelWin(sectorIndex) {
  const resultDiv = document.getElementById("wheelResult");
  const spinBtn = document.getElementById("spinWheelBtn");

  const sector = WHEEL_CONFIG.sectors[sectorIndex];
  const prize = sector.prize;

  if (prize > 0) {
    addWinnings(prize);
    updateStats(true, prize);

    if (prize === 500) {
      playCasinoSound('jackpot');
      resultDiv.textContent = `JACKPOT !!! Vous remportez ${prize} jetons !!!`;
    } else {
      playCasinoSound('win');
      resultDiv.textContent = `Bravo ! Vous gagnez ${prize} jetons !`;
    }
    resultDiv.className = "result-message win";
  } else {
    updateStats(false);
    playCasinoSound('lose');

    const loseMessages = [
      "Dommage... Vous avez perdu. Réessayez !",
      "Pas cette fois ! La roue tourne...",
      "Glacial ! C'est à côté, retente ta chance !",
      "Oups... Le vent a tourné. Recommence !",
      "Presque ! Ça s'est joué à un poil de moustache.",
    ];

    const randomMessage =
      loseMessages[Math.floor(Math.random() * loseMessages.length)];

    resultDiv.textContent = randomMessage;
    resultDiv.className = "result-message lose shake-animation";
  }

  isWheelSpinning = false;
  spinBtn.disabled = false;
}

let crashCanvas = null;
let crashCtx = null;
let crashMultiplier = 1.0;
let crashPoint = 0;
let isCrashRunning = false;
let crashAnimationId = null;
let crashStartTime = 0;
let crashHistory = [];

function initCrashGame() {
  crashGame.style.display = "block";
  gameTitleEl.textContent = "Crash Rocket";
  betAmountEl.textContent = `${CRASH_CONFIG.bet} jetons`;

  crashCanvas = document.getElementById("crashCanvas");
  crashCtx = crashCanvas.getContext("2d");

  document
    .getElementById("crashBetBtn")
    .addEventListener("click", startCrashRound);
  document
    .getElementById("crashCashoutBtn")
    .addEventListener("click", crashCashout);

  drawCrashCanvas(1.0);
}

function drawCrashCanvas(multiplier) {
  const width = crashCanvas.width;
  const height = crashCanvas.height;

  crashCtx.fillStyle = "#050806";
  crashCtx.fillRect(0, 0, width, height);

  crashCtx.strokeStyle = "rgba(201, 162, 74, 0.1)";
  crashCtx.lineWidth = 1;
  for (let i = 0; i < width; i += 50) {
    crashCtx.beginPath();
    crashCtx.moveTo(i, 0);
    crashCtx.lineTo(i, height);
    crashCtx.stroke();
  }
  for (let i = 0; i < height; i += 50) {
    crashCtx.beginPath();
    crashCtx.moveTo(0, i);
    crashCtx.lineTo(width, i);
    crashCtx.stroke();
  }

  const maxM = Math.max(10, multiplier);

  if (crashHistory.length > 1) {
    crashCtx.strokeStyle = "#c9a24a";
    crashCtx.lineWidth = 3;
    crashCtx.lineJoin = "round";
    crashCtx.lineCap = "round";
    crashCtx.beginPath();
    crashHistory.forEach((m, i) => {
      const pt = crashToXY(m, maxM, width, height);
      if (i === 0) crashCtx.moveTo(pt.x, pt.y);
      else crashCtx.lineTo(pt.x, pt.y);
    });
    crashCtx.stroke();
  }

  const last = crashHistory.length ? crashHistory[crashHistory.length - 1] : 1;
  const tip = crashToXY(last, maxM, width, height);
  crashCtx.fillStyle = "#c9a24a";
  crashCtx.beginPath();
  crashCtx.arc(tip.x, tip.y, 8, 0, 2 * Math.PI);
  crashCtx.fill();
}

function crashToXY(m, maxM, width, height) {
  const padX = 24;
  const padTop = 30;
  const padBottom = 24;
  const fx = Math.log(m) / Math.log(maxM);
  const fy = (m - 1) / (maxM - 1);
  return {
    x: padX + fx * (width - padX * 2),
    y: height - padBottom - fy * (height - padBottom - padTop),
  };
}

function startCrashRound() {
  if (isCrashRunning) return;

  if (!canPlay(CRASH_CONFIG.bet)) {
    showGameOver();
    return;
  }

  deductBet(CRASH_CONFIG.bet);

  const rand = Math.random();
  if (rand < 0.4) {
    crashPoint = 1.1 + Math.random() * 0.9;
  } else if (rand < 0.7) {
    crashPoint = 2.0 + Math.random() * 3.0;
  } else if (rand < 0.9) {
    crashPoint = 5.0 + Math.random() * 5.0;
  } else {
    crashPoint = 10.0 + Math.random() * 40.0;
  }

  isCrashRunning = true;
  crashMultiplier = 1.0;
  crashHistory = [1.0];
  crashStartTime = Date.now();

  document.getElementById("crashBetBtn").style.display = "none";
  document.getElementById("crashCashoutBtn").style.display = "inline-block";
  const crashRes = document.getElementById("crashResult");
  crashRes.textContent = "";
  crashRes.className = "result-message";

  playCasinoSound('crashStart');
  animateCrash();
}

function animateCrash() {
  const elapsed = (Date.now() - crashStartTime) / 1000;
  crashMultiplier = 1.0 + elapsed * 0.5;

  if (crashMultiplier >= crashPoint) {
    crashExplosion();
    return;
  }

  crashHistory.push(crashMultiplier);
  drawCrashCanvas(crashMultiplier);
  document.getElementById("crashMultiplier").textContent =
    `${crashMultiplier.toFixed(2)}x`;

  crashAnimationId = requestAnimationFrame(animateCrash);
}

function crashCashout() {
  if (!isCrashRunning) return;

  cancelAnimationFrame(crashAnimationId);
  isCrashRunning = false;

  const winAmount = Math.floor(CRASH_CONFIG.bet * crashMultiplier);

  addWinnings(winAmount);
  updateStats(true, winAmount);

  playCasinoSound('win');
  const resultDiv = document.getElementById("crashResult");
  resultDiv.textContent = `Encaissé à ${crashMultiplier.toFixed(2)}x ! Gain : ${winAmount} jetons`;
  resultDiv.className = "result-message win";

  document.getElementById("crashBetBtn").style.display = "inline-block";
  document.getElementById("crashCashoutBtn").style.display = "none";
}

function crashExplosion() {
  cancelAnimationFrame(crashAnimationId);
  isCrashRunning = false;
  playCasinoSound('crashExplosion');

  crashHistory.push(crashPoint);
  drawCrashCanvas(crashPoint);

  crashCtx.fillStyle = "#e0665a";
  crashCtx.font = "bold 64px Poppins";
  crashCtx.textAlign = "center";
  crashCtx.fillText("CRASH", crashCanvas.width / 2, crashCanvas.height / 2);

  updateStats(false);

  const resultDiv = document.getElementById("crashResult");
  resultDiv.textContent = `CRASH à ${crashPoint.toFixed(2)}x ! Vous avez tout perdu.`;
  resultDiv.className = "result-message lose";

  document.getElementById("crashBetBtn").style.display = "inline-block";
  document.getElementById("crashCashoutBtn").style.display = "none";

  setTimeout(() => {
    if (isCrashRunning) return;
    crashHistory = [];
    drawCrashCanvas(1.0);
    document.getElementById("crashMultiplier").textContent = "1.00x";
  }, 2000);
}

let bjDeck = [];
let bjPlayerHand = [];
let bjDealerHand = [];
let bjGameActive = false;

function initBlackjackGame() {
  blackjackGame.style.display = "block";
  gameTitleEl.textContent = "Blackjack 21";
  betAmountEl.textContent = `${BLACKJACK_CONFIG.bet} jetons`;

  document.getElementById("bjDealBtn").addEventListener("click", bjDeal);
  document.getElementById("bjHitBtn").addEventListener("click", bjHit);
  document.getElementById("bjStandBtn").addEventListener("click", bjStand);
}

function createBJDeck() {
  const suits = ["♠", "♥", "♦", "♣"];
  const values = [
    "A",
    "2",
    "3",
    "4",
    "5",
    "6",
    "7",
    "8",
    "9",
    "10",
    "J",
    "Q",
    "K",
  ];
  const deck = [];

  for (let suit of suits) {
    for (let value of values) {
      deck.push({ value, suit });
    }
  }

  return deck.sort(() => Math.random() - 0.5);
}

function bjGetCardValue(card) {
  if (card.value === "A") return 11;
  if (["J", "Q", "K"].includes(card.value)) return 10;
  return parseInt(card.value);
}

function bjCalculateScore(hand) {
  let score = 0;
  let aces = 0;

  for (let card of hand) {
    const value = bjGetCardValue(card);
    score += value;
    if (card.value === "A") aces++;
  }

  while (score > 21 && aces > 0) {
    score -= 10;
    aces--;
  }

  return score;
}

function bjRenderCard(card, hidden = false) {
  const cardDiv = document.createElement("div");
  cardDiv.className = "bj-card";

  if (hidden) {
    cardDiv.classList.add("hidden");
    cardDiv.textContent = "?";
  } else {
    const suitColor = card.suit === "♥" || card.suit === "♦" ? "red" : "black";
    cardDiv.classList.add(suitColor);
    cardDiv.innerHTML = `<div class="bj-card-value">${card.value}</div><div class="bj-card-suit">${card.suit}</div>`;
  }

  return cardDiv;
}

function bjDeal() {
  if (!canPlay(BLACKJACK_CONFIG.bet)) {
    showGameOver();
    return;
  }

  deductBet(BLACKJACK_CONFIG.bet);

  bjDeck = createBJDeck();
  bjPlayerHand = [bjDeck.pop(), bjDeck.pop()];
  bjDealerHand = [bjDeck.pop(), bjDeck.pop()];
  bjGameActive = true;
  playCasinoSound('cardDeal');

  const playerHandDiv = document.getElementById("playerHand");
  const dealerHandDiv = document.getElementById("dealerHand");
  const resultDiv = document.getElementById("blackjackResult");

  playerHandDiv.innerHTML = "";
  dealerHandDiv.innerHTML = "";
  resultDiv.textContent = "";

  bjPlayerHand.forEach((card) => playerHandDiv.appendChild(bjRenderCard(card)));

  dealerHandDiv.appendChild(bjRenderCard(bjDealerHand[0]));
  dealerHandDiv.appendChild(bjRenderCard(bjDealerHand[1], true));

  document.getElementById("playerScore").textContent =
    bjCalculateScore(bjPlayerHand);
  document.getElementById("dealerScore").textContent = bjGetCardValue(
    bjDealerHand[0],
  );

  document.getElementById("bjDealBtn").style.display = "none";
  document.getElementById("bjHitBtn").style.display = "inline-block";
  document.getElementById("bjStandBtn").style.display = "inline-block";

  if (bjCalculateScore(bjPlayerHand) === 21) {
    bjStand();
  }
}

function bjHit() {
  if (!bjGameActive) return;

  const newCard = bjDeck.pop();
  bjPlayerHand.push(newCard);
  playCasinoSound('flip');

  const playerHandDiv = document.getElementById("playerHand");
  playerHandDiv.appendChild(bjRenderCard(newCard));

  const playerScore = bjCalculateScore(bjPlayerHand);
  document.getElementById("playerScore").textContent = playerScore;

  if (playerScore > 21) {
    bjEndGame("bust");
  } else if (playerScore === 21) {
    bjStand();
  }
}

function bjStand() {
  if (!bjGameActive) return;

  bjGameActive = false;

  playCasinoSound('flip');
  const dealerHandDiv = document.getElementById("dealerHand");
  dealerHandDiv.innerHTML = "";
  bjDealerHand.forEach((card) => dealerHandDiv.appendChild(bjRenderCard(card)));

  let dealerScore = bjCalculateScore(bjDealerHand);
  document.getElementById("dealerScore").textContent = dealerScore;

  function dealerDraw() {
    if (dealerScore < 17) {
      setTimeout(() => {
        playCasinoSound('flip');
        const newCard = bjDeck.pop();
        bjDealerHand.push(newCard);
        dealerHandDiv.appendChild(bjRenderCard(newCard));
        dealerScore = bjCalculateScore(bjDealerHand);
        document.getElementById("dealerScore").textContent = dealerScore;
        dealerDraw();
      }, 800);
    } else {
      bjEndGame("compare");
    }
  }

  dealerDraw();
}

function bjEndGame(condition) {
  bjGameActive = false;

  const playerScore = bjCalculateScore(bjPlayerHand);
  const dealerScore = bjCalculateScore(bjDealerHand);
  const resultDiv = document.getElementById("blackjackResult");

  let result = "";
  let won = false;
  let winAmount = 0;

  if (condition === "bust") {
    result = "BUST ! Vous avez dépassé 21.";
  } else if (dealerScore > 21) {
    result = "La banque a dépassé 21 ! Vous gagnez !";
    won = true;
    winAmount = BLACKJACK_CONFIG.bet * 2;
  } else if (playerScore === 21 && bjPlayerHand.length === 2 && dealerScore !== 21) {
    result = `BLACKJACK ! Vous gagnez !`;
    won = true;
    winAmount = BLACKJACK_CONFIG.bet * 2.5;
  } else if (playerScore > dealerScore) {
    result = `Vous gagnez ${playerScore} contre ${dealerScore} !`;
    won = true;
    winAmount = BLACKJACK_CONFIG.bet * 2;
  } else if (playerScore === dealerScore) {
    result = "Égalité ! Mise remboursée.";
    won = true;
    winAmount = BLACKJACK_CONFIG.bet;
  } else {
    result = `La banque gagne ${dealerScore} contre ${playerScore}.`;
  }

  if (won) {
    addWinnings(winAmount);
    updateStats(true, winAmount);
    if (winAmount > BLACKJACK_CONFIG.bet * 2) playCasinoSound('jackpot');
    else if (winAmount > BLACKJACK_CONFIG.bet) playCasinoSound('win');
    else playCasinoSound('hiloOk');
    resultDiv.className = "result-message win";
  } else {
    updateStats(false);
    playCasinoSound('lose');
    resultDiv.className = "result-message lose";
  }

  resultDiv.textContent = result;

  document.getElementById("bjDealBtn").style.display = "inline-block";
  document.getElementById("bjHitBtn").style.display = "none";
  document.getElementById("bjStandBtn").style.display = "none";
}

let plinkoCanvas = null;
let plinkoCtx = null;
let plinkoBall = null;
let plinkoAnimationId = null;
let plinkoPegs = [];
let plinkoBetMult = 1;
let plinkoCurrentMult = 1;

function updatePlinkoBetUI() {
  const cost = PLINKO_CONFIG.bet * plinkoBetMult;
  betAmountEl.textContent = `${cost} jetons`;
  const btn = document.getElementById("plinkoDropBtn");
  if (btn) btn.textContent = `LÂCHER LA BILLE (${cost} jetons)`;
}

function initPlinkoGame() {
  plinkoGame.style.display = "block";
  gameTitleEl.textContent = "Plinko Drop";
  updatePlinkoBetUI();

  plinkoCanvas = document.getElementById("plinkoCanvas");
  plinkoCtx = plinkoCanvas.getContext("2d");

  createPlinkoPegs();
  drawPlinko();

  const multRow = document.getElementById("plinkoMultRow");
  if (multRow && !multRow.dataset.bound) {
    multRow.dataset.bound = "1";
    multRow.addEventListener("click", (e) => {
      if (plinkoBall) return;
      const b = e.target.closest("[data-mult]");
      if (!b) return;
      plinkoBetMult = Number(b.dataset.mult) || 1;
      for (const x of multRow.children) x.classList.toggle("active", x === b);
      updatePlinkoBetUI();
    });
  }

  document
    .getElementById("plinkoDropBtn")
    .addEventListener("click", dropPlinkoBall);
}

function createPlinkoPegs() {
  const rows = PLINKO_CONFIG.rows;
  const pegSpacing = 45;
  const startY = 80;
  const rowSpacing = 40;

  plinkoPegs = [];

  const maxPegsInRow = rows + 2;
  const maxWidth = maxPegsInRow * pegSpacing;
  const centerX = plinkoCanvas.width / 2;

  for (let row = 0; row < rows; row++) {
    const pegsInRow = row + 3;
    const rowWidth = (pegsInRow - 1) * pegSpacing;
    const startX = centerX - rowWidth / 2;

    for (let i = 0; i < pegsInRow; i++) {
      plinkoPegs.push({
        x: startX + i * pegSpacing,
        y: startY + row * rowSpacing,
      });
    }
  }
}

function drawPlinko() {
  const width = plinkoCanvas.width;
  const height = plinkoCanvas.height;

  plinkoCtx.fillStyle = "#050806";
  plinkoCtx.fillRect(0, 0, width, height);

  plinkoCtx.fillStyle = "#c9a24a";
  plinkoPegs.forEach((peg) => {
    plinkoCtx.beginPath();
    plinkoCtx.arc(peg.x, peg.y, 5, 0, 2 * Math.PI);
    plinkoCtx.fill();
  });

  const buckets = PLINKO_CONFIG.multipliers.length;
  const pegSpacing = 45;
  const bucketWidth = pegSpacing - 2;
  const bucketY = height - 40;
  const centerX = width / 2;

  const totalBucketsWidth = buckets * pegSpacing;
  const startX = centerX - totalBucketsWidth / 2 + pegSpacing / 2;

  PLINKO_CONFIG.multipliers.forEach((mult, i) => {
    const x = startX + i * pegSpacing - bucketWidth / 2;
    const numBuckets = PLINKO_CONFIG.multipliers.length;

    const distanceFromCenter =
      Math.abs(i - (numBuckets - 1) / 2) / ((numBuckets - 1) / 2);

    let color;
    if (distanceFromCenter < 0.2) {
      color = "#c9a24a";
    } else if (distanceFromCenter < 0.5) {
      color = "#8f7230";
    } else if (distanceFromCenter < 0.8) {
      color = "#244533";
    } else {
      color = "#14301f";
    }

    plinkoCtx.fillStyle = color;
    plinkoCtx.beginPath();
    const cornerRadius = 5;
    plinkoCtx.roundRect(x + 2, bucketY, bucketWidth - 4, 35, cornerRadius);
    plinkoCtx.fill();

    plinkoCtx.fillStyle = color === "#c9a24a" ? "#050806" : "#efe9d6";
    plinkoCtx.font = "bold 13px Poppins";
    plinkoCtx.textAlign = "center";
    plinkoCtx.fillText(`${mult}x`, x + bucketWidth / 2, bucketY + 22);
  });

  if (plinkoBall) {
    plinkoCtx.fillStyle = "#efe9d6";
    plinkoCtx.beginPath();
    plinkoCtx.arc(plinkoBall.x, plinkoBall.y, 8, 0, 2 * Math.PI);
    plinkoCtx.fill();

    plinkoCtx.fillStyle = "rgba(239, 233, 214, 0.3)";
    plinkoCtx.beginPath();
    plinkoCtx.arc(plinkoBall.x, plinkoBall.y + 2, 8, 0, 2 * Math.PI);
    plinkoCtx.fill();
  }
}

function dropPlinkoBall() {
  if (plinkoBall) return;

  const cost = PLINKO_CONFIG.bet * plinkoBetMult;
  if (!canPlay(cost)) {
    showGameOver();
    return;
  }

  plinkoCurrentMult = plinkoBetMult;
  deductBet(cost);

  plinkoBall = {
    x: plinkoCanvas.width / 2,
    y: 40,
    vx: 0,
    vy: 0,
  };

  document.getElementById("plinkoDropBtn").disabled = true;
  document.querySelectorAll("#plinkoMultRow .plinko-mult-btn").forEach((b) => { b.disabled = true; });
  const plinkoRes = document.getElementById("plinkoResult");
  plinkoRes.textContent = "";
  plinkoRes.className = "result-message";

  playCasinoSound('plinkoDrop');

  animatePlinkoBall();
}

function animatePlinkoBall() {
  const gravity = 0.4;
  const bounce = 0.6;

  plinkoBall.vy += gravity;
  plinkoBall.x += plinkoBall.vx;
  plinkoBall.y += plinkoBall.vy;
  plinkoBall.vx *= 0.99;

  plinkoPegs.forEach((peg) => {
    const dx = plinkoBall.x - peg.x;
    const dy = plinkoBall.y - peg.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const minDist = 13;

    if (dist < minDist) {
      const angle = Math.atan2(dy, dx);

      const overlap = minDist - dist;
      plinkoBall.x += Math.cos(angle) * overlap;
      plinkoBall.y += Math.sin(angle) * overlap;

      const normalX = dx / dist;
      const normalY = dy / dist;

      const dotProduct = plinkoBall.vx * normalX + plinkoBall.vy * normalY;

      plinkoBall.vx = (plinkoBall.vx - 2 * dotProduct * normalX) * bounce;
      plinkoBall.vy = (plinkoBall.vy - 2 * dotProduct * normalY) * bounce;

      plinkoBall.vx += (Math.random() - 0.5) * 0.5;

      playCasinoSound('plinkoBounce');
    }
  });

  if (plinkoBall.x < 8) {
    plinkoBall.x = 8;
    plinkoBall.vx *= -bounce;
  }
  if (plinkoBall.x > plinkoCanvas.width - 8) {
    plinkoBall.x = plinkoCanvas.width - 8;
    plinkoBall.vx *= -bounce;
  }

  drawPlinko();

  if (plinkoBall.y > plinkoCanvas.height - 50) {
    plinkoLanded();
    return;
  }

  plinkoAnimationId = requestAnimationFrame(animatePlinkoBall);
}

function plinkoLanded() {
  cancelAnimationFrame(plinkoAnimationId);

  const buckets = PLINKO_CONFIG.multipliers.length;
  const pegSpacing = 45;
  const centerX = plinkoCanvas.width / 2;
  const totalBucketsWidth = buckets * pegSpacing;
  const startX = centerX - totalBucketsWidth / 2 + pegSpacing / 2;

  const relativeX = plinkoBall.x - (startX - pegSpacing / 2);
  const bucketIndex = Math.floor(relativeX / pegSpacing);
  const clampedIndex = Math.max(0, Math.min(bucketIndex, buckets - 1));

  const multiplier = PLINKO_CONFIG.multipliers[clampedIndex];
  const prize = PLINKO_CONFIG.prizes[clampedIndex] * plinkoCurrentMult;

  addWinnings(prize);
  updateStats(true, prize);

  const resultDiv = document.getElementById("plinkoResult");
  if (multiplier > 1) {
    playCasinoSound('win');
    resultDiv.textContent = `Multiplicateur ${multiplier}x ! Gain : ${prize} jetons`;
    resultDiv.className = "result-message win";
  } else {
    if (prize > 0) playCasinoSound('hiloOk'); else playCasinoSound('lose');
    resultDiv.textContent = `Multiplicateur ${multiplier}x ! Gain : ${prize} jetons`;
    resultDiv.className = "result-message lose";
  }
  document.querySelectorAll("#plinkoMultRow .plinko-mult-btn").forEach((b) => { b.disabled = false; });

  plinkoBall = null;
  document.getElementById("plinkoDropBtn").disabled = false;
}

let hiloDeck = [];
let hiloCurrentCard = null;
let hiloStreak = 0;
let hiloCurrentWin = 0;
let hiloGameActive = false;

function initHiloGame() {
  hiloGame.style.display = "block";
  gameTitleEl.textContent = "Hi-Lo";
  betAmountEl.textContent = `${HILO_CONFIG.bet} jetons`;

  document.getElementById("hiloStartBtn").addEventListener("click", hiloStart);
  document
    .getElementById("hiloHigherBtn")
    .addEventListener("click", () => hiloGuess("higher"));
  document
    .getElementById("hiloLowerBtn")
    .addEventListener("click", () => hiloGuess("lower"));
  document
    .getElementById("hiloCashoutBtn")
    .addEventListener("click", hiloCashout);
}

function createHiloDeck() {
  const values = [
    "2",
    "3",
    "4",
    "5",
    "6",
    "7",
    "8",
    "9",
    "10",
    "J",
    "Q",
    "K",
    "A",
  ];
  const deck = [];

  for (let i = 0; i < 4; i++) {
    values.forEach((value) => deck.push(value));
  }

  return deck.sort(() => Math.random() - 0.5);
}

function hiloGetCardNumericValue(card) {
  if (card === "A") return 14;
  if (card === "K") return 13;
  if (card === "Q") return 12;
  if (card === "J") return 11;
  return parseInt(card);
}

function hiloRenderCard(card) {
  const cardDiv = document.getElementById("hiloCurrentCard");
  cardDiv.className = "hilo-card show";
  cardDiv.innerHTML = `<div class="hilo-card-value">${card}</div>`;
}

function hiloStart() {
  if (!canPlay(HILO_CONFIG.bet)) {
    showGameOver();
    return;
  }

  deductBet(HILO_CONFIG.bet);

  hiloDeck = createHiloDeck();
  hiloCurrentCard = hiloDeck.pop();
  hiloStreak = 0;
  hiloCurrentWin = HILO_CONFIG.bet;
  hiloGameActive = true;

  hiloRenderCard(hiloCurrentCard);

  document.getElementById("hiloStreak").textContent = hiloStreak;
  document.getElementById("hiloCurrentWin").textContent = `${hiloCurrentWin} jetons`;
  const hiloRes = document.getElementById("hiloResult");
  hiloRes.textContent = "";
  hiloRes.className = "result-message";

  document.getElementById("hiloStartBtn").style.display = "none";
  document.getElementById("hiloHigherBtn").style.display = "inline-block";
  document.getElementById("hiloLowerBtn").style.display = "inline-block";
  document.getElementById("hiloCashoutBtn").style.display = "inline-block";
}

function hiloGuess(direction) {
  if (!hiloGameActive) return;

  const nextCard = hiloDeck.pop();
  const currentValue = hiloGetCardNumericValue(hiloCurrentCard);
  const nextValue = hiloGetCardNumericValue(nextCard);

  hiloRenderCard(nextCard);

  const resultDiv = document.getElementById("hiloResult");

  let correct = false;
  if (direction === "higher" && nextValue > currentValue) correct = true;
  if (direction === "lower" && nextValue < currentValue) correct = true;
  if (nextValue === currentValue) correct = true;

  if (correct) {
    hiloStreak++;
    hiloCurrentWin = Math.floor(hiloCurrentWin * HILO_CONFIG.multiplierPerWin);

    document.getElementById("hiloStreak").textContent = hiloStreak;
    document.getElementById("hiloCurrentWin").textContent =
      `${hiloCurrentWin} jetons`;

    playCasinoSound('hiloOk');
    resultDiv.textContent = `Correct ! Série : ${hiloStreak}`;
    resultDiv.className = "result-message win";

    hiloCurrentCard = nextCard;

    if (hiloDeck.length === 0) {
      hiloWin();
    }
  } else {
    hiloLose();
  }
}

function hiloCashout() {
  if (!hiloGameActive) return;

  hiloWin();
}

function hiloWin() {
  hiloGameActive = false;

  addWinnings(hiloCurrentWin);
  updateStats(true, hiloCurrentWin);

  const resultDiv = document.getElementById("hiloResult");
  resultDiv.textContent = `Encaissé ! Gain total : ${hiloCurrentWin} jetons (Série : ${hiloStreak})`;
  resultDiv.className = "result-message win";

  hiloReset();
}

function hiloLose() {
  hiloGameActive = false;

  updateStats(false);

  const resultDiv = document.getElementById("hiloResult");
  resultDiv.textContent = `Perdu ! Vous avez fait une série de ${hiloStreak}.`;
  resultDiv.className = "result-message lose";

  hiloReset();
}

function hiloReset() {
  document.getElementById("hiloStartBtn").style.display = "inline-block";
  document.getElementById("hiloHigherBtn").style.display = "none";
  document.getElementById("hiloLowerBtn").style.display = "none";
  document.getElementById("hiloCashoutBtn").style.display = "none";
}

function showGameOver() {
  scratchGame.style.display = "none";
  slotsGame.style.display = "none";
  cardGame.style.display = "none";
  wheelGame.style.display = "none";
  crashGame.style.display = "none";
  blackjackGame.style.display = "none";
  plinkoGame.style.display = "none";
  hiloGame.style.display = "none";
  gameOverDiv.style.display = "block";
}

const rulesOverlay = document.getElementById("rulesOverlay");
const statsOverlay = document.getElementById("statsOverlay");

function closeOverlays() {
  rulesOverlay.classList.remove("open");
  statsOverlay.classList.remove("open");
}

function openRules() {
  closeOverlays();
  rulesOverlay.classList.add("open");
}

function openStats() {
  const stats = getGameStats(currentGame);
  document.getElementById("statsTitle").textContent = `Statistiques : ${gameTitleEl.textContent}`;
  document.getElementById("statTotalGames").textContent = stats.totalGames || 0;
  document.getElementById("statTotalWins").textContent = stats.totalWins || 0;
  document.getElementById("statTotalEarnings").textContent = `${stats.totalEarnings || 0} jetons`;
  document.getElementById("statBiggestWin").textContent = `${stats.biggestWin || 0} jetons`;
  closeOverlays();
  statsOverlay.classList.add("open");
}

document.getElementById("rulesBtn").addEventListener("click", openRules);
document.getElementById("statsBtn").addEventListener("click", openStats);
document.getElementById("rulesClose").addEventListener("click", closeOverlays);
document.getElementById("statsClose").addEventListener("click", closeOverlays);
[rulesOverlay, statsOverlay].forEach((overlay) => {
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) closeOverlays();
  });
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeOverlays();
});

let rouletteCanvas = null;
let rouletteCtx = null;
let rouletteSpinning = false;
let rouletteAngle = 0;
let rouletteBallAngle = -Math.PI / 2;
let rouletteBallRadius = 0;
let rouletteBet = { type: "red", value: null, label: "Rouge", maxWin: 20 };

function initRouletteGame() {
  rouletteGame.style.display = "block";
  gameTitleEl.textContent = "Roulette";
  betAmountEl.textContent = `${ROULETTE_CONFIG.bet} jetons`;

  rouletteCanvas = document.getElementById("rouletteCanvas");
  rouletteCtx = rouletteCanvas.getContext("2d");
  rouletteBallRadius = rouletteCanvas.width / 2 - 26;

  buildRouletteTable();
  drawRouletteWheel(null);

  document.getElementById("rouletteSpinBtn").addEventListener("click", spinRoulette);
  if (currentMoney < ROULETTE_CONFIG.bet) showGameOver();
}

function selectRouletteBet(btn, bet) {
  if (rouletteSpinning) return;
  rouletteBet = bet;
  document.querySelectorAll("#rouletteTable .r-btn").forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");
  document.getElementById("rouletteSelected").textContent = `Mise choisie : ${bet.label} (${bet.maxWin} jetons)`;
}

function buildRouletteTable() {
  const table = document.getElementById("rouletteTable");
  table.replaceChildren();

  const mkBtn = (text, cls, bet, active = false) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = `r-btn ${cls}` + (active ? " active" : "");
    b.textContent = text;
    b.addEventListener("click", () => selectRouletteBet(b, bet));
    return b;
  };

  const mainRow = document.createElement("div");
  mainRow.className = "roulette-main-row";

  const zeroBtn = mkBtn("0", "r-green", { type: "straight", value: 0, label: "Numéro 0", maxWin: 360 });
  zeroBtn.style.height = "100%";
  mainRow.appendChild(zeroBtn);

  const grid = document.createElement("div");
  grid.className = "roulette-grid-nums";

  const rows = [
    [3, 6, 9, 12, 15, 18, 21, 24, 27, 30, 33, 36],
    [2, 5, 8, 11, 14, 17, 20, 23, 26, 29, 32, 35],
    [1, 4, 7, 10, 13, 16, 19, 22, 25, 28, 31, 34],
  ];
  const colBets = [
    { type: "c3", value: 3, label: "3e colonne", maxWin: 30 },
    { type: "c2", value: 2, label: "2e colonne", maxWin: 30 },
    { type: "c1", value: 1, label: "1re colonne", maxWin: 30 },
  ];

  rows.forEach((rowNums, rIdx) => {
    for (const n of rowNums) {
      const cls = ROULETTE_CONFIG.reds.has(n) ? "r-red" : "r-black";
      grid.appendChild(mkBtn(String(n), cls, { type: "straight", value: n, label: `Numéro ${n}`, maxWin: 360 }));
    }
    grid.appendChild(mkBtn("2:1", "", colBets[rIdx]));
  });

  mainRow.appendChild(grid);
  table.appendChild(mainRow);

  const dozens = document.createElement("div");
  dozens.className = "roulette-dozens";
  dozens.append(
    mkBtn("1 à 12", "", { type: "d1", value: null, label: "1re douzaine (1-12)", maxWin: 30 }),
    mkBtn("13 à 24", "", { type: "d2", value: null, label: "2e douzaine (13-24)", maxWin: 30 }),
    mkBtn("25 à 36", "", { type: "d3", value: null, label: "3e douzaine (25-36)", maxWin: 30 })
  );
  table.appendChild(dozens);

  const chances = document.createElement("div");
  chances.className = "roulette-chances";
  chances.append(
    mkBtn("1 à 18", "", { type: "low", value: null, label: "Manque (1-18)", maxWin: 20 }),
    mkBtn("Pair", "", { type: "even", value: null, label: "Pair", maxWin: 20 }),
    mkBtn("Rouge", "r-red", { type: "red", value: null, label: "Rouge", maxWin: 20 }, true),
    mkBtn("Noir", "r-black", { type: "black", value: null, label: "Noir", maxWin: 20 }),
    mkBtn("Impair", "", { type: "odd", value: null, label: "Impair", maxWin: 20 }),
    mkBtn("19 à 36", "", { type: "high", value: null, label: "Passe (19-36)", maxWin: 20 })
  );
  table.appendChild(chances);
}

function drawRouletteWheel(winNum) {
  const ctx = rouletteCtx;
  const w = rouletteCanvas.width;
  const h = rouletteCanvas.height;
  const cx = w / 2;
  const cy = h / 2;
  const outerR = w / 2 - 8;
  const innerR = outerR * 0.62;
  const order = ROULETTE_CONFIG.order;
  const step = (2 * Math.PI) / order.length;

  ctx.clearRect(0, 0, w, h);

  ctx.beginPath();
  ctx.arc(cx, cy, outerR + 4, 0, 2 * Math.PI);
  ctx.fillStyle = "#3b2412";
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#c9a24a";
  ctx.stroke();

  for (let i = 0; i < order.length; i++) {
    const n = order[i];
    const a0 = rouletteAngle + i * step - step / 2;
    const a1 = a0 + step;

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, outerR, a0, a1);
    ctx.closePath();

    if (n === 0) ctx.fillStyle = "#15803d";
    else if (ROULETTE_CONFIG.reds.has(n)) ctx.fillStyle = "#991b1b";
    else ctx.fillStyle = "#171717";
    ctx.fill();

    if (winNum === n) {
      ctx.fillStyle = "rgba(245, 200, 66, 0.35)";
      ctx.fill();
    }

    ctx.strokeStyle = "#c9a24a";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a0 + step / 2);
    ctx.fillStyle = "#efe9d6";
    ctx.font = "bold 10px Poppins, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(n), outerR - 14, 0);
    ctx.restore();
  }

  ctx.beginPath();
  ctx.arc(cx, cy, innerR, 0, 2 * Math.PI);
  ctx.fillStyle = "#0e1d15";
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#c9a24a";
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 16, 0, 2 * Math.PI);
  ctx.fillStyle = "#c9a24a";
  ctx.fill();

  const bx = cx + Math.cos(rouletteBallAngle) * rouletteBallRadius;
  const by = cy + Math.sin(rouletteBallAngle) * rouletteBallRadius;
  ctx.beginPath();
  ctx.arc(bx, by, 6, 0, 2 * Math.PI);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.strokeStyle = "#d4d4d8";
  ctx.lineWidth = 1;
  ctx.stroke();
}

function evaluateRouletteBet(bet, n) {
  switch (bet.type) {
    case "straight": return n === bet.value ? 360 : 0;
    case "red": return n !== 0 && ROULETTE_CONFIG.reds.has(n) ? 20 : 0;
    case "black": return n !== 0 && !ROULETTE_CONFIG.reds.has(n) ? 20 : 0;
    case "even": return n !== 0 && n % 2 === 0 ? 20 : 0;
    case "odd": return n !== 0 && n % 2 === 1 ? 20 : 0;
    case "low": return n >= 1 && n <= 18 ? 20 : 0;
    case "high": return n >= 19 && n <= 36 ? 20 : 0;
    case "d1": return n >= 1 && n <= 12 ? 30 : 0;
    case "d2": return n >= 13 && n <= 24 ? 30 : 0;
    case "d3": return n >= 25 && n <= 36 ? 30 : 0;
    case "c1": return n !== 0 && n % 3 === 1 ? 30 : 0;
    case "c2": return n !== 0 && n % 3 === 2 ? 30 : 0;
    case "c3": return n !== 0 && n % 3 === 0 ? 30 : 0;
    default: return 0;
  }
}

function spinRoulette() {
  if (rouletteSpinning) return;
  if (!canPlay(ROULETTE_CONFIG.bet)) {
    showGameOver();
    return;
  }

  deductBet(ROULETTE_CONFIG.bet);
  rouletteSpinning = true;

  const spinBtn = document.getElementById("rouletteSpinBtn");
  spinBtn.disabled = true;
  document.querySelectorAll("#rouletteTable .r-btn").forEach((b) => { b.disabled = true; });

  const resEl = document.getElementById("rouletteResult");
  resEl.textContent = "";
  resEl.className = "result-message";

  const pill = document.getElementById("rouletteNumberPill");
  pill.textContent = "…";
  pill.className = "roulette-number-pill";

  playCasinoSound("wheelSpin");

  const order = ROULETTE_CONFIG.order;
  const winIndex = Math.floor(Math.random() * order.length);
  const winNum = order[winIndex];
  const step = (2 * Math.PI) / order.length;

  const startWheel = rouletteAngle;
  const wheelTurns = 3 * 2 * Math.PI + Math.random() * Math.PI;
  const endWheel = startWheel + wheelTurns;

  const targetPocketAngle = endWheel + winIndex * step;
  const startBall = rouletteBallAngle;
  const extraTurns = -6 * 2 * Math.PI;
  const delta = ((targetPocketAngle - startBall) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
  const endBall = startBall + extraTurns - (2 * Math.PI - delta);

  const outerR = rouletteCanvas.width / 2 - 8;
  const startR = outerR - 14;
  const endR = outerR * 0.72;
  const duration = 3600;
  const t0 = performance.now();
  let lastTickIndex = Math.floor((rouletteBallAngle - rouletteAngle) / step);

  function frame(now) {
    const t = Math.min(1, (now - t0) / duration);
    const ease = 1 - Math.pow(1 - t, 3);
    rouletteAngle = startWheel + (endWheel - startWheel) * ease;
    rouletteBallAngle = startBall + (endBall - startBall) * ease;
    rouletteBallRadius = t < 0.65 ? startR : startR + (endR - startR) * ((t - 0.65) / 0.35);

    const tickIndex = Math.floor((rouletteBallAngle - rouletteAngle) / step);
    if (tickIndex !== lastTickIndex) {
      playCasinoSound("wheelTick");
      lastTickIndex = tickIndex;
    }

    drawRouletteWheel(t >= 1 ? winNum : null);

    if (t < 1) {
      requestAnimationFrame(frame);
      return;
    }

    rouletteSpinning = false;
    spinBtn.disabled = false;
    document.querySelectorAll("#rouletteTable .r-btn").forEach((b) => { b.disabled = false; });

    const colorLabel = winNum === 0 ? "Vert" : ROULETTE_CONFIG.reds.has(winNum) ? "Rouge" : "Noir";
    pill.textContent = `${winNum} · ${colorLabel}`;
    pill.className = "roulette-number-pill " + (winNum === 0 ? "is-green" : ROULETTE_CONFIG.reds.has(winNum) ? "is-red" : "is-black");

    const payout = evaluateRouletteBet(rouletteBet, winNum);
    if (payout > 0) {
      addWinnings(payout);
      updateStats(true, payout);
      playCasinoSound("win");
      resEl.textContent = `Numéro ${winNum} (${colorLabel}) — Gagné : ${payout} jetons !`;
      resEl.className = "result-message win";
    } else {
      updateStats(false, 0);
      playCasinoSound("lose");
      resEl.textContent = `Numéro ${winNum} (${colorLabel}) — Perdu.`;
      resEl.className = "result-message lose";
    }

    if (currentMoney < ROULETTE_CONFIG.bet) {
      setTimeout(() => { if (!rouletteSpinning) showGameOver(); }, 900);
    }
  }

  requestAnimationFrame(frame);
}

function fitCasinoViewport() {
  const container = document.querySelector(".game-container");
  if (!container) return;
  container.style.zoom = "1";
  const naturalH = container.scrollHeight;
  const availH = window.innerHeight - 8;
  if (naturalH > availH && availH > 200) {
    const scale = Math.max(0.5, Math.min(1, availH / naturalH));
    container.style.zoom = scale.toFixed(3);
  }
}

let fitRaf = 0;
function scheduleFit() {
  cancelAnimationFrame(fitRaf);
  fitRaf = requestAnimationFrame(fitCasinoViewport);
}

window.addEventListener("resize", scheduleFit);
const fitContainer = document.querySelector(".game-container");
if (fitContainer && typeof MutationObserver !== "undefined") {
  new MutationObserver(scheduleFit).observe(fitContainer, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["hidden"]
  });
}

init();
scheduleFit();
