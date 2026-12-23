import { initRatingSystem } from "./rating-system.js";
import { checkRealConnection } from './network.js';
import { showBMC, hideBMC } from './BuyMeACoffee.js';
import { notifyGameLaunch, notifyBackToHome, notifyAboutVisit } from './utils/webhooks.js';
import { initProfilePanel, updateStreak, updateProfileLanguage, checkPremiumReturn, openPanel } from './profilePanel.js';
import { reportGamePlayed, reportRandomUsed, checkAndUnlockBadges, checkPendingBadges } from './utils/badges.js';
import { initAds, handleSmartLink, checkPendingGameLaunch, showRewardedAd } from './utils/ads.js';
import { initDailyChallenge } from './utils/dailyChallenge.js';
import { getLevel, getXPInLevel, getLevelProgress, addXP } from './utils/xpSystem.js';
import { createStage, readLogo, logoStyle } from './stage.js';

// Les libellés des fichiers de langue contiennent des emojis : l'accueil les affiche sans.
const plain = (str) => String(str ?? '').replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '').replace(/\s{2,}/g, ' ').trim();
const gameName = (id) => t('menu.games.' + id + '.name');

var games = {};
let categoriesData = {};
let currentFilter = 'Tout';
let currentSortOrder = 'default';
let versionsData = null;
let newGameIds = [];

// Détecte automatiquement les 5 derniers jeux ajoutés d'après l'historique de versions.json
function extractNewGameIds(manifest, allGames, limit = 5) {
  if (!manifest || !Array.isArray(manifest.history)) return [];

  const normalize = (str) => {
    return (str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]/g, '');
  };

  const gameEntries = Object.entries(allGames).map(([id, g]) => ({
    id,
    name: g.name,
    normName: normalize(g.name),
    normId: normalize(id)
  }));

  const matchGame = (changeText) => {
    const match = changeText.match(/ajout du jeu\s+(.+)/i);
    if (!match) return null;
    let raw = match[1].trim().replace(/\s*\(v\d+\)/i, '');
    let norm = normalize(raw);

    // Correspondance exacte sur nom normalisé ou id
    let found = gameEntries.find(g => g.normName === norm || g.normId === norm);
    if (found) return found.id;

    // Alias pour variantes de noms
    if (norm.includes('4enligne') || norm.includes('quatreenligne') || norm.includes('quatre')) {
      found = gameEntries.find(g => g.id === 'four-in-a-row');
      if (found) return found.id;
    }
    if (norm.includes('endlesshall') || norm.includes('couloirsansfin')) {
      found = gameEntries.find(g => g.id === 'endless-hall');
      if (found) return found.id;
    }
    if (norm.includes('fils') || norm.includes('fil')) {
      found = gameEntries.find(g => g.id === 'mindplay-wire');
      if (found) return found.id;
    }

    // Sous-chaîne
    found = gameEntries.find(g => g.normName.includes(norm) || norm.includes(g.normName));
    if (found) return found.id;

    return null;
  };

  const foundIds = [];
  for (const h of manifest.history) {
    if (!Array.isArray(h.changes)) continue;
    for (const c of h.changes) {
      if (/ajout du jeu/i.test(c)) {
        const id = matchGame(c);
        if (id && allGames[id] && !foundIds.includes(id)) {
          foundIds.push(id);
          if (foundIds.length >= limit) return foundIds;
        }
      }
    }
  }

  return foundIds;
}

function isNewGame(gameId) {
  if (!gameId || !games[gameId]) return false;
  return newGameIds.includes(gameId);
}

function getNewGamesList() {
  return newGameIds.filter(id => games[id]).slice(0, 5);
}

function getNewGamesEntries() {
  return getNewGamesList().map(id => [id, games[id]]);
}

// 1. On détermine la langue avant le chargement pour tout paralléliser
const browserLang = (navigator.language || 'en').split('-')[0].toUpperCase();
const defaultLang = localStorage.getItem("lang") || browserLang || "EN";

Promise.all([
  fetch("./assets/data/games.json").then((res) => {
    if (!res.ok) throw new Error("Erreur chargement games.json");
    return res.json();
  }),
  fetch("./assets/data/versions.json").then((res) => res.ok ? res.json() : null).catch(() => null),
  initI18n(defaultLang)
])
  .then(async ([data, manifest]) => {
    categoriesData = data;
    versionsData = manifest;
    games = {};
    for (const [catName, catGames] of Object.entries(data)) {
      for (const [gameId, game] of Object.entries(catGames)) {
        games[gameId] = game;
        games[gameId].category = catName;
      }
    }

    // Détection automatique STRICTEMENT des 5 derniers jeux ajoutés
    newGameIds = extractNewGameIds(versionsData, games, 5);

    document.documentElement.lang = I18N.lang.toLowerCase();
    const langDisplay = document.getElementById('currentLangDisplay');
    if (langDisplay) langDisplay.textContent = I18N.lang;

    // Délégation d'événements immédiate : chaque carte est cliquable dès son insertion dans le DOM
    initGameGridDelegation();
    initGameCardExpansion();

    // 3. On lance le reste
    refreshTexts();

    initLangSelector();
    initHeaderXpWidget();
    initSearchControls();
    initSortControls();
    initPlainTexts();
    initStage();
    renderRecentGames();
    initArcadeRoulette();
    renderRandomLine();
    displayAppVersion();

    initCategoryFilters();
    generateGameCards();
    initProfilePanel(Object.keys(games).length);

    // On lance la vérification initiale
    await refreshStatus();
    checkPremiumReturn();
    checkAndUnlockBadges();
    // Initialiser le nom du joueur
    if (!localStorage.getItem('mg_player_name')) {
      localStorage.setItem('mg_player_name', 'Joueur');
    }

    // Gestion des pubs (Social Bar et retour Smart Link)
    initAds();
    checkPendingGameLaunch(launchGame);
  })
  .catch((err) => {
    console.error(err);
  });

// Initialiser le selecteur de langue
function initLangSelector() {
  const langBtn = document.getElementById('langBtn');
  const langMenu = document.getElementById('langMenu');
  const currentLangDisplay = document.getElementById('currentLangDisplay');

  if (!langBtn || !langMenu) return;

  const setOpen = (open) => {
    langMenu.classList.toggle('hidden', !open);
    langBtn.setAttribute('aria-expanded', String(open));
  };

  langBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    setOpen(langMenu.classList.contains('hidden'));
  });

  document.addEventListener('click', () => setOpen(false));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setOpen(false); });

  const options = document.querySelectorAll('.lang-option');
  options.forEach(opt => {
    opt.addEventListener('click', async (e) => {
      const lang = e.target.dataset.lang;
      await setLang(lang);
      document.documentElement.lang = lang.toLowerCase();
      if (currentLangDisplay) currentLangDisplay.textContent = lang;

      // Mettre à jour l'interface avec la nouvelle langue
      initCategoryFilters();
      generateGameCards();
      renderRecentGames();
      refreshStage();
      refreshHeaderXp();
      updateProfileLanguage();
      if (typeof window.updateChatLanguage === 'function') {
        window.updateChatLanguage();
      }
      refreshStatus();
    });
  });
}

// ─── TEXTES SANS EMOJI ────────────────────────────────────────────────────────
// refreshTexts() réécrit les textes à chaque changement de langue : on repasse derrière.
function initPlainTexts() {
  const base = window.refreshTexts;
  const clean = () => document.querySelectorAll('[data-plain]').forEach((el) => { el.textContent = plain(el.textContent); });
  window.refreshTexts = function (...args) {
    base.apply(this, args);
    clean();
  };
  clean();
}

// ─── MINI-WIDGET XP DANS LE HEADER ───────────────────────────────────────────
function refreshHeaderXp() {
  const short = { EN: 'Lv.', DE: 'Lvl.' }[window.I18N?.lang] || 'Niv.';
  const lvlEl = document.getElementById('headerXpLevel');
  const fillEl = document.getElementById('headerXpBarFill');
  const valEl = document.getElementById('headerXpVal');

  if (lvlEl) lvlEl.textContent = `${short} ${getLevel()}`;
  if (fillEl) fillEl.style.width = `${Math.min(100, Math.round(getLevelProgress() * 100))}%`;
  if (valEl) valEl.textContent = `${getXPInLevel()}/250`;
  document.getElementById('profileBtn')?.setAttribute('data-level', getLevel());
}

function initHeaderXpWidget() {
  const widget = document.getElementById('headerXpWidget');
  if (!widget) return;

  refreshHeaderXp();
  window.addEventListener('mg:xp_updated', refreshHeaderXp);
  widget.addEventListener('click', (e) => {
    e.stopPropagation();
    openPanel('stats');
  });
}

// ─── RECHERCHE & EMPTY STATE ──────────────────────────────────────────────────
function initSearchControls() {
  const searchInput = document.getElementById("searchInput");
  const clearBtn = document.getElementById("searchClearBtn");
  const resetBtn = document.getElementById("emptyResetBtn");

  if (!searchInput) return;

  // « / » place le curseur dans la recherche, Échap la vide
  document.addEventListener("keydown", (e) => {
    if (e.key === "/" && !e.target.closest("input, textarea")) {
      e.preventDefault();
      searchInput.focus();
    }
  });
  searchInput.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && searchInput.value) clearBtn?.click();
  });

  searchInput.addEventListener("input", () => {
    if (clearBtn) {
      clearBtn.classList.toggle("hidden", searchInput.value.trim().length === 0);
    }
    filterGames();
  });

  if (clearBtn) {
    clearBtn.addEventListener("click", () => {
      searchInput.value = "";
      clearBtn.classList.add("hidden");
      searchInput.focus();
      filterGames();
    });
  }

  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      searchInput.value = "";
      if (clearBtn) clearBtn.classList.add("hidden");
      currentFilter = 'Tout';
      initCategoryFilters();
      generateGameCards();
    });
  }
}

// ─── OPTIONS DE TRI ───────────────────────────────────────────────────────────
function initSortControls() {
  const box = document.getElementById('sortSelectorBox');
  if (!box) return;

  const sortOptions = [
    { value: 'default', i18nKey: 'menu.sort_default' },
    { value: 'rating', i18nKey: 'menu.sort_rating' },
    { value: 'popular', i18nKey: 'menu.sort_popular' },
    { value: 'new', i18nKey: 'menu.sort_new' },
  ];

  // ── Construit le HTML du custom dropdown
  function getLabel(opt) {
    return plain(window.t ? window.t(opt.i18nKey) : opt.i18nKey.split('.').pop());
  }

  function buildDropdown() {
    const current = sortOptions.find(o => o.value === currentSortOrder) || sortOptions[0];

    box.innerHTML = `
      <div class="sort-custom-dropdown" id="sortCustomDropdown" role="combobox"
           aria-haspopup="listbox" aria-expanded="false" tabindex="0"
           aria-label="${getLabel(current)}">
        <span class="sort-dropdown-value" id="sortDropdownValue">${getLabel(current)}</span>
        <svg class="sort-dropdown-chevron" width="14" height="14" viewBox="0 0 24 24"
             fill="none" stroke="currentColor" stroke-width="2.5"
             stroke-linecap="round" stroke-linejoin="round">
          <polyline points="6 9 12 15 18 9"></polyline>
        </svg>
        <ul class="sort-dropdown-panel" id="sortDropdownPanel" role="listbox">
          ${sortOptions.map(opt => `
            <li class="sort-dropdown-option ${opt.value === currentSortOrder ? 'is-selected' : ''}"
                data-value="${opt.value}" role="option"
                aria-selected="${opt.value === currentSortOrder}">
              <span class="sdo-label">${getLabel(opt)}</span>
              ${opt.value === currentSortOrder ? '<span class="sdo-check">✓</span>' : ''}
            </li>`).join('')}
        </ul>
      </div>`;

    const trigger = box.querySelector('#sortCustomDropdown');
    const panel = box.querySelector('#sortDropdownPanel');
    const valEl = box.querySelector('#sortDropdownValue');

    // Ouvrir / fermer
    function openDropdown() {
      trigger.setAttribute('aria-expanded', 'true');
      trigger.classList.add('is-open');
    }
    function closeDropdown() {
      trigger.setAttribute('aria-expanded', 'false');
      trigger.classList.remove('is-open');
    }
    function toggleDropdown() {
      trigger.classList.contains('is-open') ? closeDropdown() : openDropdown();
    }

    trigger.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleDropdown();
    });

    // Sélection d'une option
    panel.addEventListener('click', (e) => {
      e.stopPropagation(); // sinon le clic remonte au bouton, qui rouvre le menu
      const item = e.target.closest('.sort-dropdown-option');
      if (!item) return;
      const val = item.dataset.value;
      currentSortOrder = val;
      const chosen = sortOptions.find(o => o.value === val);
      // Met à jour l'affichage du trigger
      valEl.textContent = getLabel(chosen);
      trigger.setAttribute('aria-label', getLabel(chosen));
      // Mettre à jour l'état is-selected
      panel.querySelectorAll('.sort-dropdown-option').forEach(li => {
        const isChosen = li.dataset.value === val;
        li.classList.toggle('is-selected', isChosen);
        li.setAttribute('aria-selected', isChosen);
        li.querySelector('.sdo-check')?.remove();
        if (isChosen) {
          const check = document.createElement('span');
          check.className = 'sdo-check';
          check.textContent = '✓';
          li.appendChild(check);
        }
      });
      closeDropdown();
      generateGameCards();
    });

    // Navigation clavier
    trigger.addEventListener('keydown', (e) => {
      const items = [...panel.querySelectorAll('.sort-dropdown-option')];
      const idx = items.findIndex(li => li.classList.contains('is-selected'));
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleDropdown(); }
      if (e.key === 'Escape') closeDropdown();
      if (e.key === 'ArrowDown') { e.preventDefault(); openDropdown(); items[(idx + 1) % items.length]?.focus(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); openDropdown(); items[(idx - 1 + items.length) % items.length]?.focus(); }
    });
  }

  // Fermer si clic en dehors
  document.addEventListener('click', (e) => {
    const dd = document.getElementById('sortCustomDropdown');
    if (dd && !dd.contains(e.target)) {
      dd.setAttribute('aria-expanded', 'false');
      dd.classList.remove('is-open');
    }
  });

  // Rebuild le dropdown si la langue change (refreshTexts est appelé par setLang)
  const _origRefreshTexts = window.refreshTexts;
  window.refreshTexts = function (...args) {
    if (_origRefreshTexts) _origRefreshTexts.apply(this, args);
    buildDropdown();
  };

  buildDropdown();
}


function sortGamesList(entriesList) {
  if (currentSortOrder === 'default') return entriesList;

  const history = JSON.parse(localStorage.getItem("gameHistory") || "{}");
  const gameRatings = JSON.parse(localStorage.getItem("gameRatings") || "{}");

  // Calculer la moyenne réelle d'un jeu depuis les données communautaires
  const getAvgRating = (gameId, game) => {
    const data = gameRatings[gameId];
    if (data && data.count > 0) return data.total / data.count;
    // Jeu sans aucun vote : en fin de liste. Notes pas encore chargées : champ statique du JSON
    return Object.keys(gameRatings).length ? 0 : parseFloat(game.rating) || 0;
  };

  return [...entriesList].sort(([idA, gameA], [idB, gameB]) => {
    if (currentSortOrder === 'rating') {
      return getAvgRating(idB, gameB) - getAvgRating(idA, gameA);
    }
    if (currentSortOrder === 'popular') {
      const pA = history[idA]?.playCount || 0;
      const pB = history[idB]?.playCount || 0;
      return pB - pA;
    }
    if (currentSortOrder === 'new') {
      const isNewA = isNewGame(idA) ? 1 : 0;
      const isNewB = isNewGame(idB) ? 1 : 0;
      if (isNewA !== isNewB) return isNewB - isNewA;
      const idxA = newGameIds.indexOf(idA);
      const idxB = newGameIds.indexOf(idB);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      return 0;
    }
    return 0;
  });
}

// ─── LA SALLE : VEDETTE DU JOUR PUIS NOUVEAUTÉS ───────────────────────────────
// Récompense du jour (vedette uniquement) : 2 paliers de 50 XP, max 100 XP / jour.
//  - « Jouer » donne 50 XP (une seule fois) puis lance le jeu.
//  - « Vidéo » donne 50 XP, sans lancer le jeu, jusqu'à 2 fois tant que le total
//    du jour n'a pas atteint 100 XP.
const STEP_XP = 50;
const MAX_STEPS = 2;
let stage = null;
let featuredId = null;

const boostDay = () => new Date().toISOString().slice(0, 10);
const playKey = () => `mg_daily_boost_${boostDay()}`;      // 'true' si les 50 XP ont été pris en jouant
const adsKey = () => `mg_daily_boost_ads_${boostDay()}`;   // nombre de vidéos validées (0..2)
const playClaimed = () => localStorage.getItem(playKey()) === 'true';
const adsCount = () => Math.min(MAX_STEPS, parseInt(localStorage.getItem(adsKey()) || '0', 10) || 0);
const stepsDone = () => Math.min(MAX_STEPS, (playClaimed() ? 1 : 0) + adsCount());

function pickFeaturedGame() {
  const ids = Object.keys(games);
  let hash = 0;
  for (const c of boostDay()) hash = (hash * 31 + c.charCodeAt(0)) & 0xffffffff;
  return ids[Math.abs(hash) % ids.length];
}

function initStage() {
  const root = document.getElementById('stage');
  if (!root || !Object.keys(games).length) return;

  featuredId = pickFeaturedGame();
  stage = createStage({ root, onChange: renderStageCopy, onLaunch: playFromStage });
  stage.setItems([featuredId, ...getNewGamesList().filter((id) => id !== featuredId)], gameName);

  document.getElementById('boostPlayBtn').addEventListener('click', () => playFromStage(stage.current));
  document.getElementById('boostAdBtn').addEventListener('click', watchBoostAd);
}

function playFromStage(id) {
  if (id === featuredId && !playClaimed() && stepsDone() < MAX_STEPS) {
    addXP(STEP_XP);
    localStorage.setItem(playKey(), 'true');
    renderStageCopy(id);
  }
  launchGame(id);
}

function watchBoostAd() {
  if (stepsDone() >= MAX_STEPS) return;
  showRewardedAd({
    title: t('menu.daily_boost_ad_title'),
    rewardText: t('menu.daily_boost_ad_text').replace('{xp}', STEP_XP),
    onReward: () => {
      if (stepsDone() >= MAX_STEPS) return; // jamais plus de 100 XP / jour
      addXP(STEP_XP);
      localStorage.setItem(adsKey(), String(adsCount() + 1));
      renderStageCopy(stage.current);
    },
  });
}

function renderStageCopy(id) {
  const isFeatured = id === featuredId;
  const steps = stepsDone();
  const flag = document.getElementById('stageFlag');
  const reward = document.querySelector('#stage .boost-reward');
  const adBtn = document.getElementById('boostAdBtn');

  document.getElementById('boostGameTitle').textContent = gameName(id);
  document.getElementById('stageDesc').textContent = t('menu.games.' + id + '.description');

  // data-i18n suit l'état pour que le texte reste juste après un changement de langue
  flag.dataset.i18n = isFeatured ? 'menu.daily_boost_title' : 'menu.badges.new';
  flag.textContent = plain(t(flag.dataset.i18n));

  reward.dataset.i18n = steps >= 2 ? 'menu.daily_boost_doubled' : steps === 1 ? 'menu.daily_boost_claimed' : 'menu.daily_boost_bonus';
  reward.textContent = plain(t(reward.dataset.i18n));
  reward.hidden = !isFeatured;

  adBtn.dataset.i18n = steps === 0 ? 'menu.daily_boost_ad_first' : 'menu.daily_boost_ad_double';
  adBtn.textContent = plain(t(adBtn.dataset.i18n));
  adBtn.hidden = !isFeatured || steps >= MAX_STEPS;
}

function refreshStage() {
  if (!stage) return;
  stage.relabel(gameName);
  renderStageCopy(stage.current);
}

// ─── RÉCEMMENT JOUÉS (TOP 3) ──────────────────────────────────────────────────
function renderRecentGames() {
  const container = document.getElementById("recentGamesWrapper");
  const listEl = document.getElementById("recentGamesList");
  if (!container || !listEl) return;

  const history = JSON.parse(localStorage.getItem("gameHistory") || "{}");
  const sorted = Object.entries(history)
    .filter(([id]) => games[id])
    .sort((a, b) => new Date(b[1].lastPlayed || 0) - new Date(a[1].lastPlayed || 0))
    .slice(0, 3);

  if (sorted.length === 0) {
    container.classList.add("hidden");
    return;
  }

  listEl.innerHTML = sorted.map(([id]) => {
    return `
      <button type="button" class="recent-game-chip" data-resume="${id}" style="${logoStyle(id)}">
        <img src="assets/logos/${id}.webp" alt="" width="256" height="256" />
        <span class="recent-game-name">${gameName(id)}</span>
      </button>
    `;
  }).join('');

  listEl.querySelectorAll('.recent-game-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      const gId = chip.dataset.resume;
      if (gId) launchGame(gId);
    });
  });

  container.classList.remove("hidden");
}

// ─── MODALE ROULETTE ARCADE ───────────────────────────────────────────────────
function initArcadeRoulette() {
  const modal = document.getElementById("arcadeRouletteModal");
  const wheel = document.getElementById("rouletteWheel");
  const closeBtn = document.getElementById("rouletteCloseBtn");
  const backdrop = document.getElementById("rouletteBackdrop");
  const winnerCard = document.getElementById("rouletteWinnerCard");
  const playBtn = document.getElementById("roulettePlayBtn");
  const respinBtn = document.getElementById("rouletteRespinBtn");

  if (!modal || !wheel) return;

  const closeModal = () => {
    modal.classList.add("hidden");
  };

  closeBtn?.addEventListener("click", closeModal);
  backdrop?.addEventListener("click", closeModal);

  let isSpinning = false;
  let chosenGameId = null;

  const startSpin = () => {
    if (isSpinning) return;
    isSpinning = true;
    reportRandomUsed();

    winnerCard.classList.add("hidden");
    playBtn.classList.add("hidden");
    respinBtn.classList.add("hidden");

    const gameIds = Object.keys(games);
    if (gameIds.length === 0) return;

    // Construire 35 items
    const itemCount = 35;
    const targetIndex = 28;
    chosenGameId = gameIds[Math.floor(Math.random() * gameIds.length)];

    let itemsHtml = '';
    for (let i = 0; i < itemCount; i++) {
      const gId = (i === targetIndex) ? chosenGameId : gameIds[Math.floor(Math.random() * gameIds.length)];
      itemsHtml += `
        <div class="roulette-item" data-index="${i}">
          <img src="assets/logos/${gId}.webp" alt="" width="256" height="256" />
        </div>
      `;
    }
    wheel.innerHTML = itemsHtml;
    modal.style.removeProperty("--g");

    // Reset position
    wheel.style.transition = 'none';
    wheel.style.transform = 'translateX(0px)';
    void wheel.offsetWidth; // Forcer reflow

    const itemWidth = 132;
    const offset = -(targetIndex * itemWidth) - (itemWidth / 2);

    modal.classList.remove("hidden");

    setTimeout(() => {
      wheel.style.transition = 'transform 3.2s cubic-bezier(0.12, 0.8, 0.2, 1)';
      wheel.style.transform = `translateX(${offset}px)`;
    }, 50);

    setTimeout(() => {
      isSpinning = false;
      wheel.querySelector(`[data-index="${targetIndex}"]`)?.classList.add("active");
      const winImg = wheel.querySelector(`[data-index="${targetIndex}"] img`);
      if (winImg?.naturalWidth) modal.style.setProperty("--g", readLogo(chosenGameId, winImg)[0]);

      const thumb = document.getElementById("winnerThumb");
      const name = document.getElementById("winnerName");
      const desc = document.getElementById("winnerDesc");

      if (thumb) thumb.innerHTML = `<img src="assets/logos/${chosenGameId}.webp" alt="" width="256" height="256" />`;
      if (name) name.textContent = gameName(chosenGameId);
      if (desc) desc.textContent = t("menu.games." + chosenGameId + ".description");

      winnerCard.classList.remove("hidden");
      playBtn.classList.remove("hidden");
      respinBtn.classList.remove("hidden");

      if (navigator.vibrate) navigator.vibrate([40, 60, 80]);
    }, 3400);
  };

  document.querySelectorAll(".btn-random").forEach((btn) => btn.addEventListener("click", startSpin));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeModal(); });

  playBtn?.addEventListener("click", () => {
    if (chosenGameId) {
      closeModal();
      launchGame(chosenGameId);
    }
  });

  respinBtn?.addEventListener("click", () => {
    startSpin();
  });
}

// Rangée de logos derrière « Jeu aléatoire »
function renderRandomLine() {
  const line = document.getElementById("randomLine");
  if (!line) return;
  const ids = Object.keys(games).sort(() => Math.random() - 0.5).slice(0, 14);
  line.innerHTML = ids.map((id) => `<img src="assets/logos/${id}.webp" alt="" loading="lazy" width="256" height="256" />`).join("");
}

// ─── FILTRES PAR CATÉGORIE AVEC COMPTEURS ──────────────────────────────────────
function initCategoryFilters() {
  const container = document.getElementById('categoryFilters');
  if (!container) return;

  const liked = getLikedGames().filter((id) => games[id]).length;
  const news = getNewGamesList().length;
  const filters = [['Tout', t('menu.all'), Object.keys(games).length]];
  if (liked > 0) filters.push(['Favoris', t('menu.favorites'), liked]);
  if (news > 0) filters.push(['Nouveautes', t('menu.new_games'), news]);
  for (const [cat, catGames] of Object.entries(categoriesData)) {
    filters.push([cat, t('menu.categories.' + cat), Object.keys(catGames).length]);
  }
  if (!filters.some(([value]) => value === currentFilter)) currentFilter = 'Tout';

  const scroll = container.scrollLeft;
  container.innerHTML = filters.map(([value, label, count]) => `
    <label class="cat-filter-label">
      <input type="radio" name="catFilter" value="${value}" />
      <span>${plain(label)}</span><small>${count}</small>
    </label>`).join('');
  container.scrollLeft = scroll;
  markActiveFilter(false);

  if (container.dataset.bound) return;
  container.dataset.bound = 'true';

  // Fondu sur le bord tant qu'il reste des onglets à droite
  const edge = () => container.classList.toggle('has-more', container.scrollLeft + container.clientWidth < container.scrollWidth - 8);
  container.addEventListener('scroll', edge, { passive: true });
  new ResizeObserver(edge).observe(container);

  container.addEventListener('change', (e) => {
    currentFilter = e.target.value;
    markActiveFilter();
    generateGameCards();
    scrollToGrid();
  });
}

// Allume l'onglet actif et le ramène dans la zone visible
function markActiveFilter(center = true) {
  const container = document.getElementById('categoryFilters');
  container?.querySelectorAll('.cat-filter-label').forEach((label) => {
    const radio = label.querySelector('input');
    const active = radio.value === currentFilter;
    radio.checked = active;
    label.classList.toggle('is-active', active);
    if (active && center) {
      container.scrollTo({ left: label.offsetLeft - (container.clientWidth - label.offsetWidth) / 2, behavior: 'smooth' });
    }
  });
}

// Amène le début de la grille sous les onglets : toujours pour une recherche,
// seulement si on l'avait dépassé pour un changement de catégorie
function scrollToGrid(always = false) {
  const intro = document.querySelector('.intro');
  const topbar = document.getElementById('topbar');
  if (!intro || !topbar) return;
  const stuck = topbar.offsetHeight + Math.min(0, parseFloat(getComputedStyle(topbar).top) || 0);
  const y = Math.max(0, Math.round(intro.getBoundingClientRect().bottom + window.scrollY - stuck));
  if (window.scrollY > y || (always && window.scrollY < y - 4)) {
    window.scrollTo({ top: y, behavior: window.scrollY > y ? 'instant' : 'smooth' });
  }
}

// Générer les cartes de jeux dynamiquement
function generateGameCards() {
  const gamesGrid = document.querySelector("#mainGamesGrid");
  if (!gamesGrid) return;

  if (typeof window._collapseExpandedGameCards === "function") {
    window._collapseExpandedGameCards();
  }

  // Vider complètement la grille (supprime les jeux hardcodés du HTML initial et évite tout doublon)
  gamesGrid.innerHTML = "";

  const likedList = getLikedGames();

  const addCardToGrid = (card) => {
    gamesGrid.appendChild(card);
  };

  const addHeader = (title, count) => {
    gamesGrid.insertAdjacentHTML('beforeend', `
      <div class="category-header"><h2>${plain(title)}</h2><span class="category-count">${count}</span></div>`);
  };

  // Liste plate des éléments à rendre
  const allItems = [];

  // Favoris
  if (currentFilter === 'Tout' || currentFilter === 'Favoris') {
    const myLikedGames = likedList.filter(id => games[id]);
    if (myLikedGames.length > 0) {
      allItems.push({ type: 'header', title: t('menu.favorites'), count: myLikedGames.length });
      const sortedFavorites = sortGamesList(myLikedGames.map(id => [id, games[id]]));
      sortedFavorites.forEach(([gameId, gameData]) => {
        allItems.push({ type: 'card', id: gameId, data: gameData });
      });
    }
  }

  // Nouveautés (affiché entre Favoris et la liste des jeux)
  if (currentFilter === 'Nouveautes' || (currentFilter === 'Tout' && currentSortOrder === 'default')) {
    const newGamesEntries = getNewGamesEntries();
    if (newGamesEntries.length > 0) {
      allItems.push({ type: 'header', title: t('menu.new_games'), count: newGamesEntries.length });
      newGamesEntries.forEach(([gameId, gameData]) => {
        allItems.push({ type: 'card', id: gameId, data: gameData });
      });
    }
  }

  // Catégories — si tri actif : on fusionne tout en une liste globale triée
  if (currentFilter !== 'Favoris' && currentFilter !== 'Nouveautes') {
    if (currentSortOrder !== 'default') {
      // Rassembler tous les jeux des catégories concernées en une liste plate
      const allGameEntries = [];
      for (const [catName, catGames] of Object.entries(categoriesData)) {
        if (currentFilter !== 'Tout' && currentFilter !== catName) continue;
        for (const [gameId, game] of Object.entries(catGames)) {
          allGameEntries.push([gameId, game]);
        }
      }
      // Trier globalement
      const globalSorted = sortGamesList(allGameEntries);
      allItems.push({ type: 'header', title: t('menu.sort_' + currentSortOrder), count: globalSorted.length });
      globalSorted.forEach(([gameId, game]) => {
        allItems.push({ type: 'card', id: gameId, data: game });
      });
    } else {
      // Tri par défaut : affichage par catégorie avec headers
      for (const [catName, catGames] of Object.entries(categoriesData)) {
        if (currentFilter !== 'Tout' && currentFilter !== catName) continue;

        allItems.push({ type: 'header', title: t('menu.categories.' + catName), count: Object.keys(catGames).length });
        Object.entries(catGames).forEach(([gameId, game]) => {
          allItems.push({ type: 'card', id: gameId, data: game });
        });
      }
    }
  }

  // Rendu progressif rapide : 12 premiers immédiatement, puis paquets de 12 par frame
  let currentIndex = 0;
  const initialBurst = 12;
  const firstBatch = Math.min(initialBurst, allItems.length);

  for (let i = 0; i < firstBatch; i++) {
    const item = allItems[currentIndex];
    if (item.type === 'header') addHeader(item.title, item.count);
    else if (item.type === 'card') addCardToGrid(createGameCard(item.id, item.data, true)); // Priority for LCP
    currentIndex++;
  }

  const renderNextChunk = () => {
    const chunkSize = 12;
    const end = Math.min(currentIndex + chunkSize, allItems.length);

    for (let i = currentIndex; i < end; i++) {
      const item = allItems[currentIndex];
      if (item.type === 'header') addHeader(item.title, item.count);
      else if (item.type === 'card') addCardToGrid(createGameCard(item.id, item.data));
      currentIndex++;
    }

    if (currentIndex < allItems.length) {
      requestAnimationFrame(renderNextChunk);
    } else {
      finalizeGrid();
    }
  };

  const finalizeGrid = () => {
    localStorage.setItem("gamesAvailableCount", Object.keys(games).length);
    const gamesNumberEl = document.getElementById("gamesNumber");
    if (gamesNumberEl) gamesNumberEl.innerText = Object.keys(games).length;
    initRatingSystem().catch(() => { });
    filterGames();
  };

  if (currentIndex < allItems.length) {
    renderNextChunk();
  } else {
    finalizeGrid();
  }
}

// Accessibilité Globale : Observer TOUTES les iframes (AdSense, Monetag, etc.)
const fixIframes = () => {
  const iframes = document.querySelectorAll('iframe');
  iframes.forEach(iframe => {
    if (!iframe.title) iframe.title = "Publicité";
  });
};

const globalIframeObserver = new MutationObserver((mutations) => {
  mutations.forEach((mutation) => {
    if (mutation.type === 'childList') {
      mutation.addedNodes.forEach((node) => {
        if (node.nodeName === 'IFRAME') {
          node.title = "Publicité";
        } else if (node.querySelectorAll) {
          const iframes = node.querySelectorAll('iframe');
          iframes.forEach(iframe => {
            iframe.title = "Publicité";
          });
        }
      });
    }
  });
});

globalIframeObserver.observe(document.body, { childList: true, subtree: true });
// Sécurité supplémentaire : un check toutes les 2s pour les iframes injectées de façon exotique
setInterval(fixIframes, 2000);
fixIframes();

// Dernière moyenne connue (évite d'afficher la note du JSON pendant le chargement)
function knownRating(gameId) {
  try {
    const { total, count } = JSON.parse(localStorage.getItem("gameRatings") || "{}")[gameId] || {};
    return count > 0 ? (total / count).toFixed(1) : null;
  } catch {
    return null;
  }
}

// Créer une carte de jeu
function createGameCard(gameId, game, isPriority = false) {
  const card = document.createElement("article");
  const isNew = isNewGame(gameId);
  const isLiked = getLikedGames().includes(gameId);
  const name = gameName(gameId);

  card.className = "game-card";
  card.dataset.game = gameId;
  card.dataset.category = t("menu.categories." + game.category).toLowerCase();
  card.dataset.badge = [t("menu.badges." + game.badge), isNew ? t("menu.badges.new") : ""].join(" ").toLowerCase();
  card.dataset.tags = game.tags.map((tag) => t("menu.tags." + tag).toLowerCase()).join(" ");
  card.style.cssText = logoStyle(gameId);

  // Badges contextuels (3D, F1...)
  const context = [];
  if (gameId === "maze" || game.tags.some((tag) => tag.includes("3d"))) context.push("3D");
  if (gameId === "race-manager") context.push("F1");

  card.innerHTML = `
    <div class="card-header">
      ${isNew ? `<span class="badge badge-new">${t("menu.badges.new")}</span>` : ""}
      <span class="badge">${t("menu.badges." + game.badge)}</span>
      ${context.map((label) => `<span class="badge">${label}</span>`).join("")}
    </div>
    <div class="card-image">
      <img src="assets/logos/${gameId}.webp" alt="${name}" ${isPriority ? 'fetchpriority="high"' : 'loading="lazy"'} width="256" height="256" />
    </div>
    <div class="card-content">
      <div class="card-title-row">
        <h3 class="card-title">${name}</h3>
        <button type="button" class="heart-btn ${isLiked ? "liked" : ""}" title="${plain(t("menu.favorites"))}" aria-label="${plain(t("menu.favorites"))}" aria-pressed="${isLiked}">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" /></svg>
        </button>
      </div>
      <p class="card-description">${t("menu.games." + gameId + ".description")}</p>
      <div class="card-tags">${game.tags.map((tag) => `<span class="tag">${plain(t("menu.tags." + tag))}</span>`).join("")}</div>
    </div>
    <div class="card-footer">
      <div class="rating">
        <span class="stars">${game.stars}</span>
        <span class="rating-text">${knownRating(gameId) ?? game.rating}</span>
      </div>
      <button type="button" class="btn-play">${t("menu.play")}</button>
    </div>
  `;

  return card;
}

// Dépliage au toucher : la carte prend toute la largeur. Ses voisines de gauche passent
// juste après elle pour ne pas laisser de trou, puis reprennent leur place au repli.
let touchCard = null;
let touchCardLeft = [];
function expandTouchCard(card) {
  if (touchCard) {
    touchCard.classList.remove("is-expanded-mobile");
    touchCard.before(...touchCardLeft);
  }
  touchCard = card;
  touchCardLeft = [];
  if (!card) return;

  const top = card.offsetTop;
  for (let el = card.previousElementSibling; el?.classList.contains("game-card") && el.offsetTop === top; el = el.previousElementSibling) {
    touchCardLeft.unshift(el);
  }
  card.after(...touchCardLeft);
  card.classList.add("is-expanded-mobile");
}

// Délégation d'événements sur la grille : chaque carte est cliquable dès son insertion dans le DOM
let _gridDelegationInited = false;
function initGameGridDelegation() {
  if (_gridDelegationInited) return;
  const gamesGrid = document.querySelector("#mainGamesGrid");
  if (!gamesGrid) return;
  _gridDelegationInited = true;

  // « load » ne remonte pas : on l'écoute en capture pour éclairer chaque carte avec la couleur de son logo
  gamesGrid.addEventListener("load", (e) => {
    const card = e.target.closest?.(".game-card");
    if (!card?.dataset.game || card.style.getPropertyValue("--g")) return;
    readLogo(card.dataset.game, e.target);
    card.style.cssText += `;${logoStyle(card.dataset.game)}`;
  }, true);

  gamesGrid.addEventListener("click", (e) => {
    const card = e.target.closest(".game-card");
    if (!card) return;
    const gameId = card.dataset.game;
    if (!gameId) return;

    const heartBtn = e.target.closest(".heart-btn");
    if (heartBtn) {
      e.stopPropagation();
      const liked = toggleLikeGame(gameId);
      gamesGrid.querySelectorAll(`.game-card[data-game="${gameId}"] .heart-btn`).forEach((btn) => {
        btn.classList.toggle("liked", liked);
        btn.setAttribute("aria-pressed", String(liked));
      });
      initCategoryFilters();
      checkAndUnlockBadges();
      return;
    }

    if (e.target.closest(".rating")) {
      return;
    }

    if (
      e.target.closest(".btn-play") ||
      e.target.closest(".card-image") ||
      card.classList.contains("is-expanded-hover")
    ) {
      e.stopPropagation();
      launchGame(gameId);
      return;
    }

    // Sur mobile/tactile : tap sur le corps de la carte -> déplier / replier
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      expandTouchCard(card === touchCard ? null : card);
    }
  });

  // Refermer une carte dépliée sur mobile si l'utilisateur tape en dehors
  document.addEventListener("click", (e) => {
    if (!e.target.closest("#mainGamesGrid .game-card")) expandTouchCard(null);
  });
}

let _cardExpansionInited = false;
function initGameCardExpansion() {
  if (_cardExpansionInited) return;
  const gamesGrid = document.querySelector("#mainGamesGrid");
  if (!gamesGrid) return;
  _cardExpansionInited = true;

  const HOVER_DELAY_MS = 250;
  const MOVE_THRESHOLD_PX = 6;
  const SCROLL_COOLDOWN_MS = 250;
  const COLLAPSE_CLEANUP_MS = 295;
  const ROW_TRANSITION =
    "left 0.28s cubic-bezier(0.16, 1, 0.3, 1), width 0.28s cubic-bezier(0.16, 1, 0.3, 1), padding 0.28s cubic-bezier(0.16, 1, 0.3, 1), background 0.25s ease, border-color 0.25s ease, box-shadow 0.25s ease, opacity 0.25s ease";
  let hoverTimer = null;
  let collapseTimer = null;
  let isCollapsing = false;
  let pendingHoverCard = null;
  let activeHoverCard = null;
  let activeRowItems = [];
  let activeSpacers = [];
  let anchorX = 0;
  let anchorY = 0;
  let lastPointerX = -1;
  let lastPointerY = -1;
  let lastScrollAt = 0;

  function clearPendingHover() {
    if (hoverTimer) {
      clearTimeout(hoverTimer);
      hoverTimer = null;
    }
    pendingHoverCard = null;
  }

  function resetCardInlineStyles(el) {
    el.classList.remove(
      "is-expanded-hover",
      "is-row-shrunk",
      "is-row-shrunk-tight",
      "is-row-collapsing"
    );
    el.style.position = "";
    el.style.left = "";
    el.style.top = "";
    el.style.width = "";
    el.style.maxWidth = "";
    el.style.height = "";
    el.style.minHeight = "";
    el.style.margin = "";
    el.style.zIndex = "";
    el.style.transition = "";
  }

  function clearRowImmediate() {
    if (collapseTimer) {
      clearTimeout(collapseTimer);
      collapseTimer = null;
    }
    isCollapsing = false;
    activeRowItems.forEach((item) => resetCardInlineStyles(item.el));
    activeRowItems = [];
    activeHoverCard = null;

    activeSpacers.forEach((spacer) => {
      if (spacer && spacer.parentNode) spacer.parentNode.removeChild(spacer);
    });
    activeSpacers = [];
  }

  function collapseHoverCard() {
    clearPendingHover();
    if (!activeRowItems.length || isCollapsing) return;

    isCollapsing = true;
    const prevExpanded = activeHoverCard;
    activeHoverCard = null;

    activeRowItems.forEach((item) => {
      const el = item.el;
      if (!el || !el.isConnected) return;
      el.classList.remove("is-expanded-hover", "is-row-shrunk", "is-row-shrunk-tight");
      el.classList.add("is-row-collapsing");
      el.style.zIndex = el === prevExpanded ? "60" : "55";
      el.style.transition = ROW_TRANSITION;
      el.style.left = `${item.left}px`;
      el.style.width = `${item.width}px`;
    });

    collapseTimer = setTimeout(clearRowImmediate, COLLAPSE_CLEANUP_MS);
  }

  function collapseAllExpandedCards() {
    clearPendingHover();
    clearRowImmediate();
    expandTouchCard(null);
  }

  window._collapseExpandedGameCards = collapseAllExpandedCards;

  function getDisplayMode() {
    if (gamesGrid.classList.contains("display-compact")) return "compact";
    if (gamesGrid.classList.contains("display-list")) return "list";
    if (gamesGrid.classList.contains("display-showcase")) return "showcase";
    return "grid";
  }

  function distributeShrink(items, needed, minWidth) {
    const shrunk = new Array(items.length).fill(0);
    let remaining = needed;
    const active = items.map((_, i) => i);

    while (remaining > 0.5 && active.length > 0) {
      const share = remaining / active.length;
      let cappedAny = false;

      for (let k = active.length - 1; k >= 0; k--) {
        const i = active[k];
        const capacity = Math.max(0, items[i].rect.width - minWidth - shrunk[i]);
        if (capacity <= 0.5) {
          active.splice(k, 1);
          cappedAny = true;
        } else if (share >= capacity) {
          shrunk[i] += capacity;
          remaining -= capacity;
          active.splice(k, 1);
          cappedAny = true;
        }
      }

      if (!cappedAny) {
        for (const i of active) {
          shrunk[i] += share;
        }
        remaining = 0;
      }
    }

    return { shrunk, remaining };
  }

  function expandHoverCard(card) {
    if (!card || !card.isConnected || card.offsetParent === null) return;
    if (!isCollapsing && activeHoverCard === card) return;

    clearRowImmediate();

    const mode = getDisplayMode();
    const cardRect = card.getBoundingClientRect();
    const gridRect = gamesGrid.getBoundingClientRect();
    if (!cardRect.width || !cardRect.height) return;

    // Récupérer toutes les cartes visibles sur la même ligne horizontale
    const allCards = Array.from(
      gamesGrid.querySelectorAll(".game-card")
    ).filter((el) => el.offsetParent !== null && !el.classList.contains("is-hidden") && !el.classList.contains("is-hidden-desktop"));

    const row = allCards
      .map((el) => ({ el, rect: el.getBoundingClientRect() }))
      .filter((item) => item.rect.width > 0 && item.rect.height > 0 && Math.abs(item.rect.top - cardRect.top) < 8)
      .sort((a, b) => a.rect.left - b.rect.left);

    const idx = row.findIndex((item) => item.el === card);
    if (idx === -1) return;

    const colGap = parseFloat(getComputedStyle(gamesGrid).columnGap) || 14;

    // La dernière ligne d'une section peut être incomplète : on profite de la place libre à droite
    const rowLeft = row[0].rect.left;
    const rowRight = Math.max(gridRect.right, row[row.length - 1].rect.right);

    // Config par mode d'affichage (même hauteur, extension latérale)
    let desiredW = cardRect.width;
    let minNeighborW = 190;
    let tightThreshold = 225;
    if (mode === "grid") {
      desiredW = Math.min(Math.max(cardRect.width + 210, 480), 580);
      minNeighborW = 172;
      tightThreshold = 215;
    } else if (mode === "compact") {
      desiredW = Math.min(Math.max(cardRect.width + 260, 440), 540);
      minNeighborW = 105;
      tightThreshold = 155;
    } else if (mode === "showcase") {
      desiredW = Math.min(Math.max(cardRect.width + 200, 680), 820);
      minNeighborW = 240;
      tightThreshold = 340;
    }

    const widths = row.map((item) => item.rect.width);
    const totalRowSpan = rowRight - rowLeft;
    const totalGap = colGap * Math.max(0, row.length - 1);
    const origSumW = widths.reduce((sum, w) => sum + w, 0);
    const extraFreeSpace = Math.max(0, totalRowSpan - totalGap - origSumW);

    if (row.length > 1 && mode !== "list") {
      let needed = Math.max(0, desiredW - widths[idx]);
      let absorbed = 0;

      // Utiliser d'abord l'éventuel espace libre sur la ligne (sans rétrécir les voisins)
      const freeUsed = Math.min(needed, extraFreeSpace);
      needed -= freeUsed;
      absorbed += freeUsed;

      // Priorité : rétrécir les cartes à droite ; si on est tout à droite (ou pas assez), rétrécir celles à gauche
      const rightItems = row.slice(idx + 1);
      const leftItems = row.slice(0, idx).reverse();

      if (needed > 0.5 && rightItems.length > 0) {
        const res = distributeShrink(rightItems, needed, minNeighborW);
        res.shrunk.forEach((amount, k) => {
          widths[idx + 1 + k] -= amount;
        });
        absorbed += needed - res.remaining;
        needed = res.remaining;
      }

      if (needed > 0.5 && leftItems.length > 0) {
        const res = distributeShrink(leftItems, needed, minNeighborW);
        res.shrunk.forEach((amount, k) => {
          widths[idx - 1 - k] -= amount;
        });
        absorbed += needed - res.remaining;
        needed = res.remaining;
      }

      widths[idx] += absorbed;
    } else if (extraFreeSpace > 0 && mode !== "list") {
      widths[idx] = Math.min(desiredW, widths[idx] + extraFreeSpace);
    }

    // Poser des spacers invisibles pour figer la grille (aucun décalage vertical des lignes suivantes)
    const spacers = row.map((item) => {
      const spacer = document.createElement("div");
      spacer.className = "game-card-hover-spacer";
      spacer.setAttribute("aria-hidden", "true");
      spacer.style.width = `${item.rect.width}px`;
      spacer.style.height = `${item.rect.height}px`;
      spacer.style.maxWidth = "100%";
      spacer.style.flexShrink = "0";
      spacer.style.pointerEvents = "none";
      spacer.style.visibility = "hidden";
      item.el.parentNode.insertBefore(spacer, item.el);
      return spacer;
    });

    // Position initiale identique (même hauteur, même top) avant transition latérale
    row.forEach((item) => {
      const el = item.el;
      el.style.transition = "none";
      el.style.position = "absolute";
      el.style.left = `${item.rect.left - gridRect.left}px`;
      el.style.top = `${item.rect.top - gridRect.top}px`;
      el.style.width = `${item.rect.width}px`;
      el.style.maxWidth = "none";
      el.style.height = `${item.rect.height}px`;
      el.style.minHeight = "0";
      el.style.margin = "0";
      el.style.zIndex = el === card ? "60" : "55";
    });

    void gamesGrid.offsetWidth;

    let cursorX = rowLeft;
    row.forEach((item, i) => {
      const el = item.el;
      const targetW = widths[i];
      el.style.transition = ROW_TRANSITION;
      el.style.left = `${cursorX - gridRect.left}px`;
      el.style.width = `${targetW}px`;

      if (el === card) {
        el.classList.add("is-expanded-hover");
      } else {
        el.classList.add("is-row-shrunk");
        if (targetW < tightThreshold) {
          el.classList.add("is-row-shrunk-tight");
        }
      }

      cursorX += targetW + colGap;
    });

    activeHoverCard = card;
    activeRowItems = row.map((item) => ({
      el: item.el,
      left: item.rect.left - gridRect.left,
      width: item.rect.width,
    }));
    activeSpacers = spacers;
  }

  function scheduleExpand(card, clientX, clientY) {
    clearPendingHover();
    pendingHoverCard = card;
    anchorX = clientX;
    anchorY = clientY;
    hoverTimer = setTimeout(() => {
      hoverTimer = null;
      if (Date.now() - lastScrollAt < SCROLL_COOLDOWN_MS) {
        pendingHoverCard = null;
        return;
      }
      const target = pendingHoverCard;
      pendingHoverCard = null;
      expandHoverCard(target);
    }, HOVER_DELAY_MS);
  }

  function isInteractiveControl(target) {
    return !!target.closest(".rating, .heart-btn, .btn-play");
  }

  gamesGrid.addEventListener("pointerover", (e) => {
    if (e.pointerType && e.pointerType !== "mouse" && e.pointerType !== "pen") return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
    if (Date.now() - lastScrollAt < SCROLL_COOLDOWN_MS) return;

    const card = e.target.closest(".game-card");
    if (!card || !gamesGrid.contains(card)) return;
    if (card === activeHoverCard) return;
    if (isInteractiveControl(e.target)) {
      clearPendingHover();
      return;
    }
    if (card === pendingHoverCard) return;

    scheduleExpand(card, e.clientX, e.clientY);
  });

  gamesGrid.addEventListener("pointermove", (e) => {
    if (e.pointerType && e.pointerType !== "mouse" && e.pointerType !== "pen") return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;

    const card = e.target.closest(".game-card");
    if (!card || !gamesGrid.contains(card)) return;
    if (card === activeHoverCard) return;

    if (Date.now() - lastScrollAt < SCROLL_COOLDOWN_MS || isInteractiveControl(e.target)) {
      clearPendingHover();
      return;
    }

    if (card === pendingHoverCard) {
      if (Math.hypot(e.clientX - anchorX, e.clientY - anchorY) > MOVE_THRESHOLD_PX) {
        scheduleExpand(card, e.clientX, e.clientY);
      }
    } else {
      scheduleExpand(card, e.clientX, e.clientY);
    }
  });

  gamesGrid.addEventListener("pointerout", (e) => {
    if (e.pointerType && e.pointerType !== "mouse" && e.pointerType !== "pen") return;

    const card = e.target.closest(".game-card");
    if (!card) return;
    if (e.relatedTarget && card.contains(e.relatedTarget)) return;

    if (card === pendingHoverCard) {
      clearPendingHover();
    }
    if (card === activeHoverCard) {
      collapseHoverCard();
    }
  });

  function handleScrollActivity() {
    lastScrollAt = Date.now();
    clearPendingHover();

    if (activeHoverCard && lastPointerX >= 0 && lastPointerY >= 0) {
      requestAnimationFrame(() => {
        if (!activeHoverCard) return;
        const rect = activeHoverCard.getBoundingClientRect();
        const stillInside =
          lastPointerX >= rect.left &&
          lastPointerX <= rect.right &&
          lastPointerY >= rect.top &&
          lastPointerY <= rect.bottom;
        if (!stillInside) {
          collapseHoverCard();
        }
      });
    }
  }

  window.addEventListener("scroll", handleScrollActivity, { passive: true, capture: true });
  window.addEventListener("wheel", handleScrollActivity, { passive: true });
  window.addEventListener("resize", clearRowImmediate);
}

// Lancer un jeu
function launchGame(gameId) {
  // Vérifier si on doit afficher une pub (Smart Link) avant de lancer
  if (handleSmartLink(gameId)) return;

  const game = games[gameId];

  if (!game) {
    console.error(`Jeu "${gameId}" non trouvé`);
    return;
  }

  // Effet de transition rapide
  document.body.style.opacity = "0";
  document.body.style.transition = "opacity 0.12s ease-out";

  // Redirection après l'animation
  setTimeout(() => {
    window.location.href = game.path;
  }, 120);

  // Sauvegarder dans localStorage pour tracking
  saveGameLaunch(gameId);
  updateStreak();
  reportGamePlayed(gameId);

  // Notification Discord
  notifyGameLaunch(gameId, game.name);
}

// Sauvegarder l'historique de jeu
function saveGameLaunch(gameId) {
  const history = JSON.parse(localStorage.getItem("gameHistory") || "{}");

  if (!history[gameId]) {
    history[gameId] = {
      firstPlayed: new Date().toISOString(),
      playCount: 0,
    };
  }

  history[gameId].playCount++;
  history[gameId].lastPlayed = new Date().toISOString();

  localStorage.setItem("gameHistory", JSON.stringify(history));
  renderRecentGames();
}

// Statistiques de jeu (à afficher si souhaité)
function getGamesStats() {
  const history = JSON.parse(localStorage.getItem("gameHistory") || "{}");

  return {
    totalGames: Object.keys(history).length,
    totalPlays: Object.values(history).reduce(
      (sum, game) => sum + game.playCount,
      0,
    ),
    mostPlayed:
      Object.entries(history).sort(
        (a, b) => b[1].playCount - a[1].playCount,
      )[0]?.[0] || null,
  };
}

// Barre de recherche
function filterGames() {
  const query = document
    .getElementById("searchInput")
    .value.toLowerCase()
    .trim();

  const gamesGrid = document.querySelector("#mainGamesGrid");
  if (!gamesGrid) return;

  let currentHeader = null;
  let currentCategoryHasVisibleCards = false;
  let totalVisibleCards = 0;

  Array.from(gamesGrid.children).forEach((el) => {
    if (el.classList.contains('category-header')) {
      if (currentHeader) {
        currentHeader.style.display = currentCategoryHasVisibleCards ? 'flex' : 'none';
      }
      currentHeader = el;
      currentCategoryHasVisibleCards = false;
    } else if (el.classList.contains('game-card')) {
      const card = el;
      const title = card.querySelector(".card-title")?.textContent.toLowerCase() || "";
      const desc = card.querySelector(".card-description")?.textContent.toLowerCase() || "";
      const tags = card.dataset.tags || "";
      const cat = card.dataset.category || "";
      const badge = card.dataset.badge || "";

      const match = query === "" || title.includes(query) || desc.includes(query) || tags.includes(query) || cat.includes(query) || badge.includes(query);

      if (match) {
        card.classList.remove("is-hidden", "is-hidden-desktop");
        card.style.removeProperty("display");
        currentCategoryHasVisibleCards = true;
        totalVisibleCards++;
      } else {
        card.classList.add("is-hidden", "is-hidden-desktop");
        card.style.setProperty("display", "none", "important");
      }
    }
  });

  if (currentHeader) {
    currentHeader.style.display = currentCategoryHasVisibleCards ? 'flex' : 'none';
  }

  // Gestion de l'Empty State
  const emptyState = document.getElementById("searchEmptyState");
  if (emptyState) {
    if (totalVisibleCards === 0) {
      emptyState.classList.remove("hidden");
    } else {
      emptyState.classList.add("hidden");
    }
  }
}

async function displayAppVersion() {
  try {
    const manifest = versionsData || await (await fetch('./assets/data/versions.json')).json();
    const version = manifest.currentVersion || "1.0.0";
    const el = document.getElementById('app-version');
    if (el) el.textContent = version;
  } catch (e) {
    console.warn("Impossible d'afficher la version :", e);
  }
}

/*============================
== REFRESH DU STATUS ET BMC ==
============================*/
let _dailyChallengeInited = false;

async function refreshStatus() {
  const isOnline = await checkRealConnection();
  const statusBadge = document.getElementById("status-container");
  const statusText = document.getElementById("status-text");

  if (isOnline) showBMC(); else hideBMC();

  if (statusBadge && statusText) {
    statusBadge.classList.toggle("is-online", isOnline);
    statusText.dataset.i18n = isOnline ? "menu.online" : "menu.offline";
    statusText.textContent = t(statusText.dataset.i18n);
    statusBadge.title = statusText.textContent;
  }

  // Toujours initialiser le bouton défi (gère lui-même le offline)
  if (!_dailyChallengeInited) {
    _dailyChallengeInited = true;
    initDailyChallenge();
  }

  // Synchroniser l'état du Livechat
  if (typeof window.updateChatOnlineStatus === 'function') {
    window.updateChatOnlineStatus();
  }
}

// Écouteurs d'événements système
window.addEventListener('online', refreshStatus);
window.addEventListener('offline', refreshStatus);
window.addEventListener('load', refreshStatus);
document.addEventListener("input", (e) => {
  if (e.target.id === "searchInput") {
    const query = e.target.value.trim();
    if (query !== "" && currentFilter !== 'Tout') {
      currentFilter = 'Tout';
      markActiveFilter();
      generateGameCards(); // rappelle filterGames() à la fin
    }
    if (query !== "") scrollToGrid(true);
  }
});


// ─── WEBHOOKS NAVIGATION ──────────────────────────────────────────────────────
// Notification : arrivée sur la page d'accueil
notifyBackToHome();

// Notification : clic sur le lien "À propos"
document.querySelectorAll('a[href*="about.html"]').forEach(link => {
  link.addEventListener('click', () => {
    notifyAboutVisit();
  });
});

// Export pour utilisation dans d'autres fichiers
export { launchGame, saveGameLaunch, getGamesStats };

// ─── GESTION DES FAVORIS (LIKES) ──────────────────────────────────────────────
function getLikedGames() {
  try {
    return JSON.parse(localStorage.getItem("likedGames") || "[]");
  } catch (e) {
    return [];
  }
}

function toggleLikeGame(gameId) {
  let liked = getLikedGames();
  const idx = liked.indexOf(gameId);
  let isNowLiked = false;

  if (idx > -1) {
    liked.splice(idx, 1);
    isNowLiked = false;
  } else {
    liked.push(gameId);
    isNowLiked = true;
  }

  localStorage.setItem("likedGames", JSON.stringify(liked));
  return isNowLiked;
}

// ─── SWIPE HORIZONTAL (MOBILE) ──────────────────────────────────────────────────
let touchStartX = 0;
let touchStartY = 0;
let touchIgnored = false;

document.addEventListener('touchstart', (e) => {
  // La salle, les onglets et les panneaux ont leur propre défilement horizontal
  touchIgnored = !!e.target.closest('[data-no-swipe], .profile-panel, .chat-panel, .arcade-roulette-modal, .rating-modal, .dc-overlay');
  touchStartX = e.changedTouches[0].screenX;
  touchStartY = e.changedTouches[0].screenY;
}, { passive: true });

document.addEventListener('touchend', (e) => {
  if (touchIgnored) return;
  const touchEndX = e.changedTouches[0].screenX;
  const touchEndY = e.changedTouches[0].screenY;

  const deltaX = touchEndX - touchStartX;
  const deltaY = touchEndY - touchStartY;

  // Si le balayage est horizontal et suffisamment long (swipe)
  if (Math.abs(deltaX) > Math.abs(deltaY) && Math.abs(deltaX) > 60) {
    const isMobile = window.matchMedia("(max-width: 768px)").matches || window.matchMedia("(max-aspect-ratio: 1/1)").matches;
    if (!isMobile) return;

    // Ne pas swiper si une recherche est en cours, car cela casserait le filtre global de la recherche
    const searchInput = document.getElementById("searchInput");
    if (searchInput && searchInput.value.trim() !== "") return;

    // Récupérer la liste des catégories actuellement disponibles via les filtres générés
    const filterLabels = Array.from(document.querySelectorAll('.cat-filter-label input')).map(input => input.value);
    if (filterLabels.length === 0) return;

    let currentIndex = filterLabels.indexOf(currentFilter);
    if (currentIndex === -1) currentIndex = 0;

    let newIndex = currentIndex;
    let animationDirection = '';

    if (deltaX > 0) {
      // Swipe vers la droite -> Catégorie précédente
      newIndex = currentIndex - 1;
      if (newIndex < 0) newIndex = filterLabels.length - 1;
      animationDirection = 'right';
    } else {
      // Swipe vers la gauche -> Catégorie suivante
      newIndex = currentIndex + 1;
      if (newIndex >= filterLabels.length) newIndex = 0;
      animationDirection = 'left';
    }

    const newFilter = filterLabels[newIndex];
    changeCategoryWithAnim(newFilter, animationDirection);
  }
});

function changeCategoryWithAnim(newFilter, direction) {
  currentFilter = newFilter;

  markActiveFilter();

  const grid = document.querySelector("#mainGamesGrid");
  if (!grid) return;

  // Animation de sortie courte
  grid.style.transition = 'all 0.2s ease-out';
  grid.style.opacity = '0';
  grid.style.transform = direction === 'left' ? 'translateX(-30px)' : 'translateX(30px)';

  setTimeout(() => {
    // Régénérer les cartes
    generateGameCards();
    scrollToGrid();

    // Préparation pour l'entrée
    grid.style.transition = 'none';
    grid.style.transform = direction === 'left' ? 'translateX(30px)' : 'translateX(-30px)';

    // Forcer le reflow du DOM pour appliquer le point de départ
    void grid.offsetWidth;

    // Animation d'entrée douce
    grid.style.transition = 'all 0.3s cubic-bezier(0.16, 1, 0.3, 1)';
    grid.style.opacity = '1';
    grid.style.transform = 'translateX(0)';
  }, 200);
}

window.addEventListener("pageshow", (event) => {
  // La page a été restaurée par le bouton Retour/Avancer
  if (event.persisted) {
    document.body.style.opacity = "1";
    document.body.style.transition = "";
  }
});