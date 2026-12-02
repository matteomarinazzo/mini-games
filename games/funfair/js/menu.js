import { playFunfairSound } from '../../../js/utils/audio.js';
import { initAudioControls } from './core/audioControls.js';

initAudioControls();

const STORAGE_KEYS = {
  MONEY: 'global_money',
  TICKETS: 'funfair_tickets',
  STATS: 'funfair_stats',
  CASINO_STATS: 'casino_stats',
  INITIAL_BUDGET: 'global_initial_budget'
};

const PRICES = {
  cups: 1,
  shooting: 5,
  beerpong: 5,
  darts: 2,
  coverspot: 3,
  highstriker: 3,
  balloonpop: 5,
  ringtoss: 10,
  fishing: 3
};

const TICKET_PRICE = 2;

const $ = (id) => document.getElementById(id);
const overlay = $('popupOverlay');
const popupTitle = $('popupTitle');
const popupMessage = $('popupMessage');
const popupButton = $('popupButton');
const configContainer = $('configContainer');
const conversionContainer = $('conversionContainer');
const gamesContainer = $('gamesContainer');
const moneyDisplay = $('moneyDisplay');
const currentMoneyEl = $('currentMoney');
const currentTicketsEl = $('currentTickets');
const conversionTitle = $('conversionTitle');
const availableEl = $('available');
const ticketCountEl = $('ticketCount');
const ticketCostEl = $('ticketCost');
const minusTicketBtn = $('minusTicket');
const plusTicketBtn = $('plusTicket');
const buyTicketsBtn = $('buyTicketsBtn');

let quantity = 0;
let selling = false;

const tickets = (n) => `${n} ticket${n > 1 ? 's' : ''}`;

function showPopup(title, message, buttonText = 'OK') {
  popupTitle.textContent = title;
  popupMessage.textContent = message;
  popupButton.textContent = buttonText;
  overlay.classList.add('show');

  return new Promise((resolve) => {
    popupButton.onclick = () => {
      overlay.classList.remove('show');
      resolve(true);
    };

    overlay.onclick = (e) => {
      if (e.target === overlay) {
        overlay.classList.remove('show');
        resolve(false);
      }
    };
  });
}

function show(container) {
  configContainer.style.display = container === configContainer ? 'block' : 'none';
  conversionContainer.style.display = container === conversionContainer ? 'block' : 'none';
  gamesContainer.style.display = container === gamesContainer ? 'block' : 'none';
  moneyDisplay.style.display = container === gamesContainer ? 'flex' : 'none';
}

function init() {
  show(getMoney() !== null ? gamesContainer : configContainer);
  updateMoneyDisplay();

  $('setBudgetBtn').addEventListener('click', handleSetBudget);
  $('convertBtn').addEventListener('click', handleConvertMenu);
  $('resetBtn').addEventListener('click', handleReset);

  const bindHoldRepeat = (btn, dir) => {
    let waitTimer = 0, repTimer = 0, ticks = 0;
    const stop = () => { clearTimeout(waitTimer); clearInterval(repTimer); waitTimer = 0; repTimer = 0; };
    const fire = (delta) => {
      if (btn.disabled) { stop(); return; }
      playFunfairSound('ticketChange');
      adjustQuantity(delta);
    };
    btn.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      stop();
      ticks = 0;
      fire(dir);
      waitTimer = setTimeout(() => {
        repTimer = setInterval(() => {
          ticks++;
          const step = ticks > 24 ? 25 : ticks > 14 ? 10 : ticks > 6 ? 5 : 1;
          fire(dir * step);
        }, 65);
      }, 350);
    });
    ['pointerup', 'pointerleave', 'pointercancel', 'lostpointercapture'].forEach((ev) => btn.addEventListener(ev, stop));
    btn.addEventListener('click', (e) => { if (e.detail === 0) fire(dir); });
  };
  bindHoldRepeat(minusTicketBtn, -1);
  bindHoldRepeat(plusTicketBtn, 1);
  buyTicketsBtn.onclick = () => { playFunfairSound('win'); handleConfirm(); };
  $('skipBuyBtn').onclick = showGamesMenu;

  document.querySelectorAll('input[name="budget"]').forEach(radio => {
    radio.addEventListener('change', () => playFunfairSound('ticketChange'));
  });

  document.querySelectorAll('.game-card').forEach(card => {
    card.querySelector('.play-button').addEventListener('click', () => startGame(card.dataset.game));
  });

  updateStats();
}

function handleSetBudget() {
  const selectedBudget = document.querySelector('input[name="budget"]:checked');
  if (!selectedBudget) {
    showPopup('Attention', 'Veuillez sélectionner un budget !');
    return;
  }

  const budget = parseInt(selectedBudget.value);
  setMoney(budget);
  setInitialBudget(budget);

  showConversion(false);
}

function handleConvertMenu() {
  const owned = getTickets();
  const money = getMoney();

  if (owned === 0 && money < TICKET_PRICE) {
    showPopup('Impossible', 'Vous n\'avez ni tickets ni assez d\'argent pour convertir !');
    return;
  }

  const actions = document.createElement('div');
  actions.className = 'popup-actions';

  const close = () => {
    overlay.classList.remove('show');
    actions.remove();
    popupButton.style.display = '';
  };

  const addAction = (label, disabled, onPick) => {
    const btn = document.createElement('button');
    btn.className = 'btn btn-primary';
    btn.textContent = label;
    btn.disabled = disabled;
    btn.onclick = () => {
      close();
      onPick();
    };
    actions.appendChild(btn);
  };

  addAction('Acheter des tickets', money < TICKET_PRICE, () => showConversion(false));
  addAction('Vendre des tickets', owned === 0, () => showConversion(true));

  popupTitle.textContent = 'Conversion';
  popupMessage.textContent = 'Que voulez-vous faire ?';
  popupMessage.parentElement.appendChild(actions);
  popupButton.style.display = 'none';
  overlay.classList.add('show');

  overlay.onclick = (e) => {
    if (e.target === overlay) close();
  };
}

function showConversion(sell) {
  if (sell && getTickets() === 0) {
    showPopup('Pas de tickets', 'Vous n\'avez pas de tickets à vendre !');
    return;
  }

  if (!sell && getMoney() < TICKET_PRICE) {
    showPopup('Budget insuffisant', 'Vous n\'avez pas assez d\'argent pour acheter des tickets. Retournez au casino pour gagner plus d\'argent !');
    return;
  }

  selling = sell;
  quantity = 0;
  conversionTitle.textContent = sell ? 'Vendre des tickets' : 'Acheter des tickets';
  buyTicketsBtn.textContent = sell ? 'Vendre les tickets' : 'Acheter les tickets';

  show(conversionContainer);
  updateConversionDisplay();
}

function adjustQuantity(delta) {
  const max = selling ? getTickets() : Math.floor(getMoney() / TICKET_PRICE);
  quantity = Math.max(0, Math.min(max, quantity + delta));
  updateConversionDisplay();
}

function updateConversionDisplay() {
  const max = selling ? getTickets() : Math.floor(getMoney() / TICKET_PRICE);

  availableEl.textContent = selling ? tickets(getTickets()) : `${getMoney()} jetons`;
  ticketCountEl.textContent = quantity;
  ticketCostEl.textContent = `${quantity * TICKET_PRICE} jetons`;

  minusTicketBtn.disabled = quantity === 0;
  plusTicketBtn.disabled = quantity >= max;
  buyTicketsBtn.disabled = quantity === 0;
}

function handleConfirm() {
  if (quantity === 0) return;

  const amount = quantity * TICKET_PRICE;
  const money = getMoney();

  if (selling) {
    removeTickets(quantity);
    setMoney(money + amount);
    showPopup('Tickets vendus !', `Vous avez vendu ${tickets(quantity)} pour ${amount} jetons`).then(showGamesMenu);
    return;
  }

  if (money < amount) {
    showPopup('Erreur', 'Vous n\'avez pas assez d\'argent !');
    return;
  }

  setMoney(money - amount);
  addTickets(quantity);
  showPopup('Tickets achetés !', `Vous avez acheté ${tickets(quantity)} pour ${amount} jetons`).then(showGamesMenu);
}

function showGamesMenu() {
  show(gamesContainer);
  updateMoneyDisplay();
  updateStats();
}

function updateMoneyDisplay() {
  currentMoneyEl.textContent = `${getMoney()} jetons`;
  currentTicketsEl.textContent = getTickets();
}

function startGame(gameType) {
  const price = PRICES[gameType];

  if (getTickets() < price) {
    showPopup('Tickets insuffisants', `Vous n'avez pas assez de tickets pour jouer à ce jeu ! Prix : ${tickets(price)}`);
    return;
  }

  sessionStorage.setItem('funfair_current_game', gameType);
  removeTickets(price);
  window.location.href = 'game.html';
}

async function handleReset() {
  const confirmed = await showPopup(
    'Recommencer ?',
    'Êtes-vous sûr de vouloir recommencer ? Toutes vos données (argent et tickets) seront perdues.',
    'Oui, recommencer'
  );

  if (confirmed) {
    localStorage.removeItem(STORAGE_KEYS.MONEY);
    localStorage.removeItem(STORAGE_KEYS.TICKETS);
    localStorage.removeItem(STORAGE_KEYS.STATS);
    localStorage.removeItem(STORAGE_KEYS.INITIAL_BUDGET);
    localStorage.removeItem(STORAGE_KEYS.CASINO_STATS);

    show(configContainer);
  }
}

function updateStats() {
  const stats = getStats();

  $('totalGames').textContent = stats.totalGames;
  $('totalWins').textContent = stats.totalWins;
  $('totalTicketsWon').textContent = stats.totalTicketsWon;
  $('biggestWin').textContent = tickets(stats.biggestWin);
}

function getStats() {
  const statsString = localStorage.getItem(STORAGE_KEYS.STATS);

  const defaults = {
    totalGames: 0,
    totalWins: 0,
    totalTicketsWon: 0,
    biggestWin: 0
  };

  if (!statsString) {
    return defaults;
  }

  try {
    return { ...defaults, ...JSON.parse(statsString) };
  } catch (e) {
    return defaults;
  }
}

export function updateStats_fromGame(won, ticketsWon) {
  const stats = getStats();

  stats.totalGames++;
  if (won) stats.totalWins++;
  if (ticketsWon > 0) {
    stats.totalTicketsWon += ticketsWon;
    stats.biggestWin = Math.max(stats.biggestWin, ticketsWon);
  }

  localStorage.setItem(STORAGE_KEYS.STATS, JSON.stringify(stats));
}

function getMoney() {
  const money = localStorage.getItem(STORAGE_KEYS.MONEY);
  return money !== null ? parseInt(money) : null;
}

function setMoney(amount) {
  localStorage.setItem(STORAGE_KEYS.MONEY, amount);
}

function getTickets() {
  const value = localStorage.getItem(STORAGE_KEYS.TICKETS);
  return value !== null ? parseInt(value) : 0;
}

function setTickets(amount) {
  localStorage.setItem(STORAGE_KEYS.TICKETS, amount);
}

function addTickets(amount) {
  setTickets(getTickets() + amount);
}

export function removeTickets(amount) {
  setTickets(Math.max(0, getTickets() - amount));
}

export function addTicketsReward(amount) {
  addTickets(amount);
}

function setInitialBudget(amount) {
  localStorage.setItem(STORAGE_KEYS.INITIAL_BUDGET, amount);
}

export function getCurrentTickets() {
  return getTickets();
}

export function getCurrentMoney() {
  return getMoney();
}

init();
