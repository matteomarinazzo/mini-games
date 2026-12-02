import { startCasinoMusic, playCasinoSound } from '../../../js/utils/audio.js';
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
  MONEY: 'global_money',
  FUNFAIR_TICKETS: 'funfair_tickets',
  STATS: 'casino_stats',
  GAME_STATS: 'casino_stats_by_game',
  FUNFAIR_STATS: 'funfair_stats',
  INITIAL_BUDGET: 'global_initial_budget',

};

function showPopup(title, message) {
  const overlay = document.getElementById('popupOverlay');
  const titleEl = document.getElementById('popupTitle');
  const messageEl = document.getElementById('popupMessage');
  const button = document.getElementById('popupButton');

  titleEl.textContent = title;
  messageEl.textContent = message;

  overlay.classList.add('show');

  button.onclick = () => {
    overlay.classList.remove('show');
  };

  overlay.onclick = (e) => {
    if (e.target === overlay) {
      overlay.classList.remove('show');
    }
  };
}

const configContainer = document.getElementById('configContainer');
const gamesContainer = document.getElementById('gamesContainer');
const moneyDisplay = document.getElementById('moneyDisplay');
const currentMoneyEl = document.getElementById('currentMoney');
const setBudgetBtn = document.getElementById('setBudgetBtn');
const resetBtn = document.getElementById('resetBtn');

const totalGamesEl = document.getElementById('totalGames');
const totalWinsEl = document.getElementById('totalWins');
const totalEarningsEl = document.getElementById('totalEarnings');
const biggestWinEl = document.getElementById('biggestWin');

const GAMES = {
  scratch: {
    name: 'Ticket à gratter',
    bet: 5
  },
  slots: {
    name: 'Machine à sous',
    bet: 2
  },
  card: {
    name: 'Carte Chance',
    bet: 10
  },
  wheel: {
    name: 'Roue de la Fortune',
    bet: 50
  },
  crash: {
    name: 'Crash Rocket',
    bet: 20
  },
  blackjack: {
    name: 'Blackjack 21',
    bet: 25
  },
  plinko: {
    name: 'Plinko Drop',
    bet: 5
  },
  hilo: {
    name: 'Hi-Lo',
    bet: 5
  },
  roulette: {
    name: 'Roulette',
    bet: 10
  }
};

function init() {
  const money = getMoney();

  if (money !== null) {
    showGamesMenu();
  } else {
    showBudgetSelection();
  }

  setBudgetBtn.addEventListener('click', () => { playCasinoSound('win'); handleSetBudget(); });
  resetBtn.addEventListener('click', handleReset);

  document.querySelectorAll('input[name="budget"]').forEach(radio => {
    radio.addEventListener('change', () => playCasinoSound('coin'));
  });

  document.querySelectorAll('.game-card').forEach(card => {
    card.addEventListener('click', () => {
      const game = card.dataset.game;
      startGame(game);
    });
  });

  updateStats();
}

function showBudgetSelection() {
  configContainer.style.display = 'block';
  gamesContainer.style.display = 'none';
  moneyDisplay.style.display = 'none';
}

function handleSetBudget() {
  const selectedBudget = document.querySelector('input[name="budget"]:checked');
  if (!selectedBudget) return;

  const budget = parseInt(selectedBudget.value);
  setMoney(budget);
  setInitialBudget(budget);

  showGamesMenu();
}

function showGamesMenu() {
  configContainer.style.display = 'none';
  gamesContainer.style.display = 'block';
  moneyDisplay.style.display = 'flex';

  updateMoneyDisplay();
  updateStats();
}

function updateMoneyDisplay() {
  const money = getMoney();
  currentMoneyEl.textContent = `${money} jetons`;
}

function startGame(gameType) {
  const money = getMoney();
  const bet = GAMES[gameType].bet;

  if (money < bet) {
    showPopup('Fonds insuffisants', `Vous n'avez pas assez de jetons pour jouer à ce jeu ! Mise requise : ${bet} jetons`);
    return;
  }

  sessionStorage.setItem('casino_current_game', gameType);

  window.location.href = 'game.html';
}

function handleReset() {
  const overlay = document.getElementById('popupOverlay');
  const titleEl = document.getElementById('popupTitle');
  const messageEl = document.getElementById('popupMessage');
  const button = document.getElementById('popupButton');

  titleEl.textContent = 'Recommencer ?';
  messageEl.textContent = 'Êtes-vous sûr de vouloir recommencer ? Toutes vos données seront perdues.';
  button.textContent = 'Oui, recommencer';

  overlay.classList.add('show');

  button.onclick = () => {
    localStorage.removeItem(STORAGE_KEYS.MONEY);
    localStorage.removeItem(STORAGE_KEYS.STATS);
    localStorage.removeItem(STORAGE_KEYS.GAME_STATS);
    localStorage.removeItem(STORAGE_KEYS.INITIAL_BUDGET);
    localStorage.removeItem(STORAGE_KEYS.FUNFAIR_TICKETS);
    localStorage.removeItem(STORAGE_KEYS.FUNFAIR_STATS);

    overlay.classList.remove('show');
    button.textContent = 'OK';

    showBudgetSelection();
  };

  overlay.onclick = (e) => {
    if (e.target === overlay) {
      overlay.classList.remove('show');
      button.textContent = 'OK';
    }
  };
}

function updateStats() {
  const stats = getStats();

  totalGamesEl.textContent = stats.totalGames;
  totalWinsEl.textContent = stats.totalWins;
  totalEarningsEl.textContent = `${stats.totalEarnings} jetons`;
  biggestWinEl.textContent = `${stats.biggestWin} jetons`;
}

function getStats() {
  const statsString = localStorage.getItem(STORAGE_KEYS.STATS);

  const defaults = {
    totalGames: 0,
    totalWins: 0,
    totalEarnings: 0,
    biggestWin: 0
  };

  if (!statsString) {
    return defaults;
  }

  try {
    const parsed = JSON.parse(statsString);
    return { ...defaults, ...parsed };
  } catch (e) {
    console.error("Error parsing casino stats:", e);
    return defaults;
  }
}

function getMoney() {
  const money = localStorage.getItem(STORAGE_KEYS.MONEY);
  return money !== null ? parseInt(money) : null;
}

function setMoney(amount) {
  localStorage.setItem(STORAGE_KEYS.MONEY, amount);
}

function setInitialBudget(amount) {
  localStorage.setItem(STORAGE_KEYS.INITIAL_BUDGET, amount);
}

function getInitialBudget() {
  const budget = localStorage.getItem(STORAGE_KEYS.INITIAL_BUDGET);
  return budget !== null ? parseInt(budget) : 100;
}

init();
