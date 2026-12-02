// js/chat.js
// Contrôleur du Livechat en direct pour Replay Games

import {
  database,
  auth,
  firebaseReady,
  getRef,
  getPush,
  getQuery,
  getLimitToLast,
  getOnChildAdded,
  getSet,
  getServerTimestamp
} from "./config/firebase-config.js";

import { initChatFilter, validateChatMessage } from "./chat-filter.js";
import { checkBanStatus, handleInappropriateMessage, handleAdminUnbanUrl } from "./chat-moderation.js";
import { checkRealConnection } from "./network.js";
import { showBMC, hideBMC } from "./BuyMeACoffee.js";

// Durée maximale de conservation des messages en base
const MESSAGE_MAX_AGE_DAYS = 7;
const MESSAGE_MAX_AGE_MS = MESSAGE_MAX_AGE_DAYS * 24 * 60 * 60 * 1000;

// État local du chat
let currentRoom = 'general'; // 'general' | 'lfg'
let isOpen = false;
let isChatOnline = true;
let unreadCount = 0;
const unreadMessageIds = new Set();
const LAST_READ_STORAGE_KEY = 'mg_chat_last_read_ts';

function getLastReadTimestamp() {
  const stored = localStorage.getItem(LAST_READ_STORAGE_KEY);
  if (stored) {
    const val = Number(stored);
    if (!isNaN(val) && val > 0) return val;
  }
  // Première visite : on initialise à maintenant pour ne pas compter l'historique ancien comme non-lu
  const now = Date.now();
  localStorage.setItem(LAST_READ_STORAGE_KEY, now.toString());
  return now;
}

function setLastReadTimestamp(ts = Date.now()) {
  localStorage.setItem(LAST_READ_STORAGE_KEY, ts.toString());
  unreadMessageIds.clear();
  unreadCount = 0;
  updateBadge();
}

let lastMessageTime = 0;
const COOLDOWN_MS = 3000;
let activeListeners = {};
const loadedMessageIds = new Set();
const roomMessages = { general: [], lfg: [] };

// Éléments du DOM
let chatPanel, chatBackdrop, chatCloseBtn, chatBubbleBtn, chatBadge;
let chatMessages, chatInput, chatForm, chatSendBtn, chatWarning, chatCharCounter, chatCooldownFill;
let tabGeneralBtn, tabLfgBtn;

/**
 * Met à jour l'état en ligne / hors-ligne du bouton de chat via checkRealConnection()
 */
export async function updateChatOnlineStatus() {
  const isOnline = await checkRealConnection();
  isChatOnline = isOnline;

  if (!chatBubbleBtn) {
    chatBubbleBtn = document.getElementById('chatBubbleBtn');
  }
  if (!chatBubbleBtn) return isOnline;

  if (isOnline) {
    chatBubbleBtn.disabled = false;
    chatBubbleBtn.classList.remove('is-offline');
    chatBubbleBtn.title = tChat('chat.bubble_title', "Livechat - Discussion en direct");
  } else {
    chatBubbleBtn.disabled = true;
    chatBubbleBtn.classList.add('is-offline');
    chatBubbleBtn.title = tChat('chat.offline_tooltip', "Hors-ligne - Livechat indisponible");
    if (isOpen) {
      closeChatPanel();
    }
  }
  return isOnline;
}
if (typeof window !== 'undefined') {
  window.updateChatOnlineStatus = updateChatOnlineStatus;
}

/**
 * Initialise le système de chat dès que le DOM et Firebase sont prêts.
 */
export async function initLiveChat() {
  cacheDOMElements();
  if (!chatPanel || !chatBubbleBtn) return;

  // 1. Initialiser le filtre anti-contournement
  await initChatFilter();

  // 2. Événements UI (Ouverture, Fermeture, Onglets, Saisie)
  bindUIEvents();

  // 3. Vérification de la connectivité réseau
  await updateChatOnlineStatus();

  // 4. Attendre que Firebase soit prêt pour brancher les listeners
  const ready = await firebaseReady;
  if (!ready || !database) {
    console.log("ℹ️ Livechat : Mode hors-ligne ou Firebase non disponible.");
    return;
  }

  // 5. Traitement éventuel d'un lien de débannissement admin (?unban=UID&token=TOKEN)
  handleAdminUnbanUrl();

  // 6. Écouter les deux salons en arrière-plan
  listenToRoom('general');
  listenToRoom('lfg');
}

/**
 * Met en cache les sélecteurs du DOM
 */
function cacheDOMElements() {
  chatPanel = document.getElementById('chatPanel');
  chatBackdrop = document.getElementById('chatBackdrop');
  chatCloseBtn = document.getElementById('chatCloseBtn');
  chatBubbleBtn = document.getElementById('chatBubbleBtn');
  chatBadge = document.getElementById('chatBubbleBadge');

  chatMessages = document.getElementById('chatMessages');
  chatInput = document.getElementById('chatInput');
  chatForm = document.getElementById('chatForm');
  chatSendBtn = document.getElementById('chatSendBtn');
  chatWarning = document.getElementById('chatWarningToast');
  chatCharCounter = document.getElementById('chatCharCounter');
  chatCooldownFill = document.getElementById('chatCooldownFill');

  tabGeneralBtn = document.getElementById('chatTabGeneral');
  tabLfgBtn = document.getElementById('chatTabLfg');
}

/**
 * Attache les écouteurs d'événements
 */
function bindUIEvents() {
  // Ouvrir / Fermer
  chatBubbleBtn.addEventListener('click', toggleChatPanel);
  if (chatCloseBtn) chatCloseBtn.addEventListener('click', closeChatPanel);
  if (chatBackdrop) chatBackdrop.addEventListener('click', closeChatPanel);

  // Échap pour fermer
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isOpen) {
      closeChatPanel();
    }
  });

  // Mettre à jour le timestamp de lecture si le joueur ferme la fenêtre avec le chat ouvert
  window.addEventListener('beforeunload', () => {
    if (isOpen) {
      localStorage.setItem(LAST_READ_STORAGE_KEY, Date.now().toString());
    }
  });

  // Changement d'onglets
  if (tabGeneralBtn) {
    tabGeneralBtn.addEventListener('click', () => switchRoom('general'));
  }
  if (tabLfgBtn) {
    tabLfgBtn.addEventListener('click', () => switchRoom('lfg'));
  }

  // Compteur de caractères
  if (chatInput && chatCharCounter) {
    chatInput.addEventListener('input', () => {
      const len = chatInput.value.length;
      chatCharCounter.textContent = `${len}/140`;
      if (len > 140) {
        chatCharCounter.style.color = '#ff4757';
      } else {
        chatCharCounter.style.color = '';
      }
    });
  }

  // Écouteurs de connectivité
  window.addEventListener('online', updateChatOnlineStatus);
  window.addEventListener('offline', updateChatOnlineStatus);

  // Envoi de message
  if (chatForm) {
    chatForm.addEventListener('submit', handleSendMessage);
  }
}

/**
 * Ouvre ou ferme le volet de chat
 */
function toggleChatPanel() {
  if (!isChatOnline) return;
  if (isOpen) {
    closeChatPanel();
  } else {
    openChatPanel();
  }
}

async function openChatPanel() {
  if (!chatPanel || !isChatOnline) return;
  isOpen = true;
  chatPanel.classList.remove('hidden');
  // Forcer le reflow
  void chatPanel.offsetWidth;
  chatPanel.classList.add('open');
  document.body.classList.add('no-scroll');

  // Réinitialiser les non lus et mettre à jour le timestamp de lecture
  setLastReadTimestamp(Date.now());

  // Masquer BMC quand le chat est ouvert
  hideBMC();

  // Scroll en bas
  scrollToBottom();

  // Vérifier le statut de ban du joueur
  const uid = auth?.currentUser?.uid || localStorage.getItem('mg_player_uid');
  if (uid) {
    const banStatus = await checkBanStatus(uid);
    updateBanUI(banStatus);
  }

  // Focus sur l'input après l'animation si non banni
  setTimeout(() => {
    if (chatInput && window.innerWidth > 600 && !chatInput.disabled) {
      chatInput.focus();
    }
  }, 300);
}

let currentBanStatus = null;

/**
 * Helper de traduction pour le Livechat avec gestion des variables {nom}
 */
function tChat(key, fallback = '', replacements = {}) {
  let val = window.t ? window.t(key) : fallback;
  if (!val || val === key) val = fallback;
  for (const [k, v] of Object.entries(replacements)) {
    val = val.replace(new RegExp(`\\{${k}\\}`, 'g'), v);
  }
  return val;
}

function getChatLocale() {
  const currentLang = localStorage.getItem('lang') || 'FR';
  return currentLang === 'EN' ? 'en-US' : currentLang === 'DE' ? 'de-DE' : 'fr-CH';
}

export function updateBanUI(banStatus) {
  currentBanStatus = banStatus;
  if (!chatInput || !chatSendBtn) return;
  if (banStatus && banStatus.isBanned) {
    const untilStr = new Date(banStatus.bannedUntil).toLocaleString(getChatLocale());
    chatInput.disabled = true;
    chatSendBtn.disabled = true;
    chatInput.placeholder = tChat('chat.ban_placeholder', `⛔ Banni jusqu'au ${untilStr}`, { date: untilStr });
    showWarningToast(tChat('chat.ban_toast', `🚫 Tu es banni du chat jusqu'au ${untilStr} (5 avertissements atteints).`, { date: untilStr }));
  } else {
    chatInput.disabled = false;
    chatSendBtn.disabled = false;
    chatInput.placeholder = tChat('chat.input_placeholder', "Écris un message...");
  }
}

/**
 * Met à jour dynamiquement la langue des éléments internes du chat
 */
export function updateChatLanguage() {
  if (currentBanStatus && currentBanStatus.isBanned) {
    updateBanUI(currentBanStatus);
  } else if (chatInput && !chatInput.disabled) {
    chatInput.placeholder = tChat('chat.input_placeholder', "Écris un message...");
  }

  if (chatBubbleBtn) {
    chatBubbleBtn.title = isChatOnline
      ? tChat('chat.bubble_title', "Livechat - Discussion en direct")
      : tChat('chat.offline_tooltip', "Hors-ligne - Livechat indisponible");
  }

  // Mettre à jour l'état vide s'il est affiché
  const emptyTextEl = chatMessages ? chatMessages.querySelector('.chat-empty-state-text') : null;
  if (emptyTextEl) {
    const welcome = currentRoom === 'general'
      ? tChat('chat.empty_welcome_general', 'Bienvenue dans le salon Général !')
      : tChat('chat.empty_welcome_lfg', 'Salon Défis & Multi.');
    const noMsg = tChat('chat.empty_no_messages', 'Aucun message pour le moment.');
    emptyTextEl.innerHTML = `${welcome}<br>${noMsg}`;
  }
}
if (typeof window !== 'undefined') {
  window.updateChatLanguage = updateChatLanguage;
}

function closeChatPanel() {
  if (!chatPanel) return;
  isOpen = false;
  chatPanel.classList.remove('open');

  // Enregistrer le timestamp de sortie du chat pour ne compter que les futurs messages
  setLastReadTimestamp(Date.now());

  // Retirer no-scroll si le panneau de profil n'est pas ouvert
  const profilePanel = document.getElementById('profilePanel');
  if (!profilePanel || !profilePanel.classList.contains('open')) {
    document.body.classList.remove('no-scroll');
    showBMC();
  }

  setTimeout(() => {
    if (!isOpen) {
      chatPanel.classList.add('hidden');
    }
  }, 350);
}

/**
 * Met à jour l'affichage du badge de notifications
 */
function updateBadge() {
  if (!chatBadge) return;
  if (unreadCount > 0) {
    chatBadge.textContent = unreadCount > 99 ? '99+' : unreadCount;
    chatBadge.style.display = 'flex';
  } else {
    chatBadge.style.display = 'none';
  }
}

/**
 * Change de salon
 */
function switchRoom(newRoom) {
  if (currentRoom === newRoom) return;
  currentRoom = newRoom;

  if (tabGeneralBtn) tabGeneralBtn.classList.toggle('active', currentRoom === 'general');
  if (tabLfgBtn) tabLfgBtn.classList.toggle('active', currentRoom === 'lfg');

  if (chatMessages) {
    chatMessages.innerHTML = '';
  }

  // Restaurer les messages mémorisés du salon
  const messagesList = roomMessages[currentRoom] || [];
  if (messagesList.length === 0) {
    const welcome = currentRoom === 'general'
      ? tChat('chat.empty_welcome_general', 'Bienvenue dans le salon Général !')
      : tChat('chat.empty_welcome_lfg', 'Salon Défis & Multi.');
    const noMsg = tChat('chat.empty_no_messages', 'Aucun message pour le moment.');
    chatMessages.innerHTML = `
      <div class="chat-empty-state">
        <div class="chat-empty-state-icon">💬</div>
        <div class="chat-empty-state-text">
          ${welcome}<br>${noMsg}
        </div>
      </div>
    `;
  } else {
    for (const item of messagesList) {
      appendMessageToDOM(item.id, item.data, false);
    }
    scrollToBottom();
  }

  // S'assurer que le listener est bien actif
  listenToRoom(currentRoom);
}

/**
 * Écoute les messages d'un salon via Firebase Realtime Database
 */
function listenToRoom(roomId) {
  const _ref = getRef();
  const _query = getQuery();
  const _limitToLast = getLimitToLast();
  const _onChildAdded = getOnChildAdded();

  if (!_ref || !_query || !_limitToLast || !_onChildAdded || !database) return;

  // Si on écoute déjà cette room, ne pas doubler
  if (activeListeners[roomId]) return;
  activeListeners[roomId] = true;

  const roomRef = _ref(database, `livechat/rooms/${roomId}`);
  const roomQuery = _query(roomRef, _limitToLast(40));

  _onChildAdded(roomQuery, (snapshot) => {
    const msgId = snapshot.key;
    const msgData = snapshot.val();
    if (!msgData) return;

    const msgTs = Number(msgData.timestamp) || 0;
    if (msgTs > 0 && Date.now() - msgTs > MESSAGE_MAX_AGE_MS) {
      const _set = getSet();
      if (_set) {
        _set(_ref(database, `livechat/rooms/${roomId}/${msgId}`), null).catch(() => { });
      }
      return;
    }

    // Éviter les doublons par salon
    if (!roomMessages[roomId]) roomMessages[roomId] = [];
    const alreadyExists = roomMessages[roomId].some(m => m.id === msgId);
    if (!alreadyExists) {
      roomMessages[roomId].push({ id: msgId, data: msgData });
      // Limiter à 50 messages en cache mémoire
      if (roomMessages[roomId].length > 50) {
        roomMessages[roomId].shift();
      }
    }

    // Afficher dans le DOM uniquement si on consulte actuellement ce salon
    if (currentRoom === roomId) {
      // Retirer l'empty state s'il est présent
      const emptyState = chatMessages.querySelector('.chat-empty-state');
      if (emptyState) emptyState.remove();

      // Si le message n'est pas déjà affiché dans le DOM
      if (!chatMessages.querySelector(`[data-id="${msgId}"]`)) {
        appendMessageToDOM(msgId, msgData, true);
      }
    }

    // Gestion de la pastille de messages non lus basée sur le timestamp
    const currentUid = auth?.currentUser?.uid || localStorage.getItem('mg_player_uid') || '';
    const isMe = msgData.uid && currentUid && msgData.uid === currentUid;

    if (isOpen) {
      // Si le chat est ouvert, le joueur est en train de lire
      setLastReadTimestamp(Date.now());
    } else if (!isMe) {
      // Si le chat est fermé et que le message ne vient pas de l'utilisateur
      const msgTimestamp = Number(msgData.timestamp) || 0;
      const lastRead = getLastReadTimestamp();

      if (msgTimestamp > lastRead) {
        unreadMessageIds.add(msgId);
        unreadCount = unreadMessageIds.size;
        updateBadge();
      }
    }
  });
}

/**
 * Insère une bulle de message dans le DOM
 */
function appendMessageToDOM(id, msg, autoScroll = true) {
  if (!chatMessages) return;

  const currentUid = auth?.currentUser?.uid || '';
  const isMe = msg.uid && currentUid && msg.uid === currentUid;

  const timeStr = msg.timestamp
    ? new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : '';

  const msgDiv = document.createElement('div');
  msgDiv.className = `chat-msg ${isMe ? 'is-me' : 'is-other'}`;
  msgDiv.dataset.id = id;

  const authorName = escapeHTML(msg.author || 'Joueur');
  const avatar = escapeHTML(msg.avatar || '🎮');
  const textContent = escapeHTML(msg.text || '');

  // Formatage carte Défi Multi si présent
  let challengeHtml = '';
  if (msg.gameId) {
    const gameName = escapeHTML(msg.gameName || 'Jeu');
    const joinLabel = tChat('chat.challenge_join', 'Rejoindre');
    const codeLabel = tChat('chat.challenge_code', 'Code :');
    challengeHtml = `
      <div class="chat-challenge-card">
        <div>
          <strong>🎯 ${gameName}</strong>
          ${msg.gameRoomCode ? `<div style="font-size:0.75rem; opacity:0.8;">${codeLabel} ${escapeHTML(msg.gameRoomCode)}</div>` : ''}
        </div>
        <a href="./games/${encodeURIComponent(msg.gameId)}/index.html" class="chat-challenge-btn">${joinLabel}</a>
      </div>
    `;
  }

  msgDiv.innerHTML = `
    <div class="chat-msg-header">
      <span class="chat-msg-avatar">${avatar}</span>
      <span class="chat-msg-author">${authorName}</span>
      <span class="chat-msg-time">${timeStr}</span>
    </div>
    <div class="chat-msg-bubble">
      <div class="chat-msg-text">${textContent}</div>
      ${challengeHtml}
    </div>
  `;

  chatMessages.appendChild(msgDiv);
  if (autoScroll) scrollToBottom();
}

/**
 * Fait défiler le conteneur de messages vers le bas
 */
function scrollToBottom() {
  if (!chatMessages) return;
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

/**
 * Gestion de l'envoi d'un message
 */
async function handleSendMessage(e) {
  e.preventDefault();
  if (!chatInput) return;

  const rawText = chatInput.value.trim();
  if (!rawText) return;

  // 1. Cooldown anti-spam
  const now = Date.now();
  const timeSinceLast = now - lastMessageTime;
  if (timeSinceLast < COOLDOWN_MS) {
    const remaining = Math.ceil((COOLDOWN_MS - timeSinceLast) / 1000);
    showWarningToast(tChat('chat.toast_cooldown', `Patiente encore ${remaining}s avant de renvoyer un message.`, { seconds: remaining }));
    return;
  }

  // 2. Vérification rapide du statut de ban en mémoire
  if (currentBanStatus && currentBanStatus.isBanned) {
    updateBanUI(currentBanStatus);
    return;
  }

  // 3. Validation et masquage synchrones
  const validation = validateChatMessage(rawText);
  if (!validation.valid) {
    showWarningToast(tChat(validation.reasonKey || 'chat.toast_unauthorized', validation.reason || "Message non autorisé."));
    return;
  }

  const _ref = getRef();
  const _push = getPush();
  const _set = getSet();

  if (!_ref || !_push || !_set || !database || !isChatOnline) {
    showWarningToast(tChat('chat.toast_network_error', "Connexion au serveur impossible. Mode hors-ligne ?"));
    return;
  }

  // 4. RÉACTIVITÉ INSTANTANÉE (0 ms) : vider l'input et lancer le cooldown dès la frappe
  hideWarningToast();
  chatInput.value = '';
  if (chatCharCounter) chatCharCounter.textContent = '0/140';
  lastMessageTime = Date.now();
  startCooldownUI();

  const playerName = localStorage.getItem('mg_player_name') || 'Joueur';
  const playerAvatar = localStorage.getItem('mg_player_avatar') || '🎮';
  const uid = auth?.currentUser?.uid || localStorage.getItem('mg_player_uid') || 'anon_' + Math.random().toString(36).substring(2, 8);

  const roomRef = _ref(database, `livechat/rooms/${currentRoom}`);
  const newMsgRef = _push(roomRef);
  const newMsgId = newMsgRef.key;

  const msgPayload = {
    uid,
    author: playerName,
    avatar: playerAvatar,
    text: validation.sanitizedText,
    timestamp: Date.now()
  };

  // 5. AFFICHAGE OPTIMISTE IMMÉDIAT (0 ms d'attente pour l'utilisateur)
  const emptyState = chatMessages.querySelector('.chat-empty-state');
  if (emptyState) emptyState.remove();

  if (!roomMessages[currentRoom]) roomMessages[currentRoom] = [];
  roomMessages[currentRoom].push({ id: newMsgId, data: msgPayload });
  appendMessageToDOM(newMsgId, msgPayload, true);

  // 6. Envoi asynchrone à Firebase en arrière-plan
  _set(newMsgRef, msgPayload).catch(err => {
    console.error("❌ Erreur lors de l'envoi du message :", err);
    showWarningToast(tChat('chat.toast_send_error', "Échec de l'envoi. Vérifie ta connexion."));
  });

  // 7. Modération et Webhook Discord en tâche de fond (si propos masqués)
  const hasInappropriate = (validation.sanitizedText !== rawText);
  if (hasInappropriate) {
    handleInappropriateMessage(uid, playerName, playerAvatar, rawText)
      .then(modResult => {
        if (modResult && modResult.banned) {
          updateBanUI({ isBanned: true, bannedUntil: modResult.bannedUntil });
          showWarningToast(tChat('chat.toast_banned', "⛔ Tu as reçu 5 avertissements. Tu es banni du chat pendant 7 jours."));
        } else if (modResult && modResult.activeCount) {
          showWarningToast(tChat('chat.toast_warning', `⚠️ Propos masqués. Avertissement ${modResult.activeCount}/5 (expire dans 5j).`, { count: modResult.activeCount }));
        }
      })
      .catch(err => {
        console.warn("Erreur modération en arrière-plan :", err);
      });
  }

  // 8. Rafraîchir le statut de ban en arrière-plan sans bloquer
  checkBanStatus(uid).then(status => {
    if (status && status.isBanned) {
      updateBanUI(status);
    }
  }).catch(() => { });
}

/**
 * Anime la barre de cooldown de 3 secondes
 */
function startCooldownUI() {
  if (!chatSendBtn || !chatCooldownFill) return;

  chatSendBtn.disabled = true;
  chatCooldownFill.style.transition = 'none';
  chatCooldownFill.style.width = '100%';

  const startTime = Date.now();
  const interval = setInterval(() => {
    const elapsed = Date.now() - startTime;
    const progress = Math.max(0, 1 - (elapsed / COOLDOWN_MS));
    chatCooldownFill.style.width = `${progress * 100}%`;

    if (elapsed >= COOLDOWN_MS) {
      clearInterval(interval);
      chatSendBtn.disabled = false;
      chatCooldownFill.style.width = '0%';
    }
  }, 50);
}

/**
 * Affiche un avertissement temporaire en cas de mot interdit ou d'erreur
 */
let warningTimeout = null;
function showWarningToast(msg) {
  if (!chatWarning) return;
  chatWarning.textContent = `⚠️ ${msg}`;
  chatWarning.style.display = 'flex';

  if (warningTimeout) clearTimeout(warningTimeout);
  warningTimeout = setTimeout(hideWarningToast, 4500);
}

function hideWarningToast() {
  if (!chatWarning) return;
  chatWarning.style.display = 'none';
}

/**
 * Échappe le HTML pour éviter toute injection XSS
 */
function escapeHTML(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// Initialisation automatique au chargement
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initLiveChat);
} else {
  initLiveChat();
}

