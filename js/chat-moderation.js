// js/chat-moderation.js
// Système de modération automatique du Livechat :
// Enregistrement des avertissements dans Firebase, Discord Webhook, Ban 7 jours après 5 avertissements, et lien de débannissement.

import {
  database,
  auth,
  firebaseReady,
  getRef,
  getPush,
  getSet,
  getGet,
  getRemove,
  getUpdate
} from "./config/firebase-config.js";

const MODERATION_WEBHOOK_URL = "https://discord.com/api/webhooks/1574799324699828354/zoqJFA-er2gE-qpHeBnOQWlCA1zXxGhML60BNC11UEtMulVjpcTVDbYzZGg4C1TpKHIx";

const WARNING_LIFETIME_MS = 5 * 24 * 60 * 60 * 1000; // 5 jours
const BAN_DURATION_MS = 7 * 24 * 60 * 60 * 1000;     // 7 jours
const MAX_WARNINGS_BEFORE_BAN = 5;

/**
 * Envoie une notification embed Discord au webhook de modération
 */
async function sendModerationWebhook(payload) {
  try {
    await fetch(MODERATION_WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
  } catch (err) {
    console.warn("⚠️ Impossible d'envoyer le webhook de modération Discord :", err);
  }
}

/**
 * Génère un jeton sécurisé aléatoire pour le lien de débannissement
 */
function generateSecureToken() {
  const arr = new Uint8Array(16);
  if (window.crypto && window.crypto.getRandomValues) {
    window.crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(arr, b => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Vérifie si un joueur est actuellement banni.
 * @param {string} uid 
 * @returns {Promise<{ isBanned: boolean, bannedUntil?: number, reason?: string }>}
 */
export async function checkBanStatus(uid) {
  if (!uid) return { isBanned: false };
  await firebaseReady;
  const _ref = getRef();
  const _get = getGet();
  if (!_ref || !_get || !database) return { isBanned: false };

  try {
    const banSnap = await _get(_ref(database, `livechat/bans/${uid}`));
    if (!banSnap.exists()) return { isBanned: false };

    const banData = banSnap.val();
    const now = Date.now();

    if (banData.bannedUntil && banData.bannedUntil > now) {
      return {
        isBanned: true,
        bannedUntil: banData.bannedUntil,
        reason: banData.reason || "5 avertissements pour messages inappropriés"
      };
    } else {
      // Le ban de 7 jours est expiré : suppression automatique
      const _remove = getRemove();
      if (_remove) await _remove(_ref(database, `livechat/bans/${uid}`));
      return { isBanned: false };
    }
  } catch (err) {
    console.error("Erreur vérification ban :", err);
    return { isBanned: false };
  }
}

/**
 * Enregistre un avertissement pour un message inapproprié,
 * nettoie les avertissements > 5 jours, calcule le total actif,
 * et déclenche le ban 7 jours si le seuil de 5 avertissements est atteint.
 * 
 * @param {string} uid
 * @param {string} author
 * @param {string} avatar
 * @param {string} rawText (message original en clair)
 */
export async function handleInappropriateMessage(uid, author, avatar, rawText) {
  await firebaseReady;
  const _ref = getRef();
  const _get = getGet();
  const _set = getSet();
  const _push = getPush();
  const _remove = getRemove();

  if (!_ref || !_get || !_set || !database) return;

  const now = Date.now();
  const warningsRef = _ref(database, `livechat/warnings/${uid}`);

  try {
    // 1. Enregistrer le nouvel avertissement avec un jeton d'annulation
    const warnToken = generateSecureToken();
    const newWarnRef = _push(warningsRef);
    const warnKey = newWarnRef.key;

    await _set(newWarnRef, {
      uid,
      author,
      avatar,
      text: rawText,
      timestamp: now,
      token: warnToken
    });

    // 2. Récupérer tous les avertissements pour nettoyer ceux > 5 jours et compter les actifs
    const snap = await _get(warningsRef);
    const allWarnings = [];

    if (snap.exists()) {
      const data = snap.val();
      for (const [key, w] of Object.entries(data)) {
        if (!w || !w.timestamp) continue;
        if (now - w.timestamp > WARNING_LIFETIME_MS) {
          // Supprimer l'avertissement expiré (> 5 jours)
          if (_remove) await _remove(_ref(database, `livechat/warnings/${uid}/${key}`));
        } else {
          allWarnings.push({ key, ...w });
        }
      }
    }

    const activeCount = allWarnings.length;

    // 3. Si 5 avertissements ou plus : DÉCLENCHER LE BAN DE 7 JOURS
    if (activeCount >= MAX_WARNINGS_BEFORE_BAN) {
      const bannedUntil = now + BAN_DURATION_MS;
      const unbanToken = generateSecureToken();
      const origin = window.location.origin || "https://mini-games.ch";
      const unbanUrl = `${origin}/?unban=${encodeURIComponent(uid)}&token=${encodeURIComponent(unbanToken)}`;

      // Enregistrer le ban dans Firebase
      await _set(_ref(database, `livechat/bans/${uid}`), {
        uid,
        author,
        avatar,
        bannedAt: now,
        bannedUntil,
        unbanToken,
        warnings: allWarnings.map(w => ({ text: w.text, timestamp: w.timestamp }))
      });

      // Envoyer le webhook de BAN Discord
      const untilDateStr = new Date(bannedUntil).toLocaleString('fr-FR');
      const messagesHistoryStr = allWarnings.slice(-5).map((w, i) => {
        const time = new Date(w.timestamp).toLocaleTimeString('fr-FR');
        return `**${i + 1}.** [${time}] \`${w.text}\``;
      }).join('\n');

      await sendModerationWebhook({
        content: `🚨 **ALERTE MODÉRATION : JOUEUR BANNI** 🚨`,
        embeds: [{
          title: "🚫 Joueur Banni du Livechat (7 Jours)",
          color: 0xc0392b, // Rouge vif
          fields: [
            { name: "👤 Joueur", value: `**${author}**`, inline: true },
            { name: "🆔 UID", value: `\`${uid}\``, inline: true },
            { name: "⏳ Durée", value: `7 jours (jusqu'au ${untilDateStr})`, inline: true },
            { name: "📜 Historique des 5 messages inappropriés (en clair) :", value: messagesHistoryStr || "*(Non disponible)*", inline: false },
            { name: "🔓 Annuler manuellement le ban :", value: `[👉 Cliquez ici pour débannir immédiatement ce joueur](${unbanUrl})\n*(Si aucune action n'est effectuée, le ban expirera automatiquement après 7 jours)*`, inline: false }
          ],
          footer: { text: "Système de Modération Automatique • Replay Games" },
          timestamp: new Date().toISOString()
        }]
      });

      return { banned: true, bannedUntil };
    } else {
      // 4. Moins de 5 avertissements : Simple notification Discord d'avertissement avec lien d'annulation
      const origin = window.location.origin || "https://mini-games.ch";
      const unwarnUrl = `${origin}/?unwarn=${encodeURIComponent(uid)}&warnId=${encodeURIComponent(warnKey)}&token=${encodeURIComponent(warnToken)}`;

      await sendModerationWebhook({
        embeds: [{
          title: `⚠️ Message Inapproprié Détecté (${activeCount}/${MAX_WARNINGS_BEFORE_BAN})`,
          color: 0xe67e22, // Orange
          fields: [
            { name: "👤 Joueur", value: `**${author}**`, inline: true },
            { name: "🆔 UID", value: `\`${uid}\``, inline: true },
            { name: "📊 Avertissements actifs", value: `**${activeCount} / ${MAX_WARNINGS_BEFORE_BAN}** *(expire dans 5 jours)*`, inline: true },
            { name: "💬 Message en clair", value: `>>> ${rawText}`, inline: false },
            { name: "🗑️ Annuler cet avertissement :", value: `[👉 Cliquez ici pour annuler cet avertissement](${unwarnUrl})`, inline: false }
          ],
          footer: { text: "Système de Modération Automatique • Replay Games" },
          timestamp: new Date().toISOString()
        }]
      });

      return { banned: false, activeCount };
    }
  } catch (err) {
    console.error("Erreur lors de la modération de l'avertissement :", err);
  }
}

/**
 * Traite les paramètres d'URL pour la modération manuelle par l'administrateur :
 * - Débannissement manuel (?unban=UID&token=TOKEN)
 * - Annulation d'avertissement (?unwarn=UID&warnId=KEY&token=TOKEN)
 */
export async function handleAdminUnbanUrl() {
  if (typeof window === 'undefined') return;

  const urlParams = new URLSearchParams(window.location.search);
  const unbanUid = urlParams.get('unban');
  const unwarnUid = urlParams.get('unwarn');
  const warnId = urlParams.get('warnId');
  const token = urlParams.get('token');

  if (!unbanUid && (!unwarnUid || !warnId)) return;
  if (!token) return;

  await firebaseReady;
  const _ref = getRef();
  const _get = getGet();
  const _remove = getRemove();

  if (!_ref || !_get || !_remove || !database) return;

  // CAS 1 : Annulation manuelle d'un avertissement
  if (unwarnUid && warnId) {
    try {
      const warnRef = _ref(database, `livechat/warnings/${unwarnUid}/${warnId}`);
      const snap = await _get(warnRef);

      if (snap.exists()) {
        const data = snap.val();
        if (!data.token || data.token === token) {
          await _remove(warnRef);

          // Notifier sur Discord de l'annulation de l'avertissement
          await sendModerationWebhook({
            embeds: [{
              title: "✅ Avertissement Annulé Manuellement par l'Administrateur",
              color: 0x2ecc71, // Vert
              fields: [
                { name: "👤 Joueur", value: `**${data.author || 'Inconnu'}**`, inline: true },
                { name: "🆔 UID", value: `\`${unwarnUid}\``, inline: true },
                { name: "💬 Message retiré", value: `>>> ${data.text || '(vide)'}`, inline: false }
              ],
              footer: { text: "Modération Manuelle • Replay Games" },
              timestamp: new Date().toISOString()
            }]
          });

          alert(`✅ L'avertissement pour "${data.author || unwarnUid}" a été annulé avec succès !`);
          const cleanUrl = window.location.origin + window.location.pathname;
          window.history.replaceState({}, document.title, cleanUrl);
        } else {
          alert("❌ Erreur : Jeton d'annulation d'avertissement invalide.");
        }
      } else {
        alert("ℹ️ Cet avertissement n'existe plus ou a déjà été retiré.");
        const cleanUrl = window.location.origin + window.location.pathname;
        window.history.replaceState({}, document.title, cleanUrl);
      }
    } catch (err) {
      console.error("Erreur annulation avertissement :", err);
      alert("❌ Une erreur est survenue lors de l'annulation de l'avertissement.");
    }
    return;
  }

  // CAS 2 : Débannissement manuel
  if (unbanUid) {
    try {
      const banRef = _ref(database, `livechat/bans/${unbanUid}`);
      const snap = await _get(banRef);

      if (snap.exists()) {
        const data = snap.val();
        if (data.unbanToken === token) {
          // Token valide : supprimer le ban et les avertissements
          await _remove(banRef);
          await _remove(_ref(database, `livechat/warnings/${unbanUid}`));

          // Notifier sur Discord de la levée du ban
          await sendModerationWebhook({
            embeds: [{
              title: "✅ Ban Annulé Manuellement par l'Administrateur",
              color: 0x2ecc71, // Vert
              fields: [
                { name: "👤 Joueur", value: `**${data.author || 'Inconnu'}**`, inline: true },
                { name: "🆔 UID", value: `\`${unbanUid}\``, inline: true },
                { name: "ℹ️ Statut", value: "Le joueur a été débanni et son historique d'avertissements a été réinitialisé.", inline: false }
              ],
              footer: { text: "Débannissement Manuel • Replay Games" },
              timestamp: new Date().toISOString()
            }]
          });

          alert(`✅ Le joueur "${data.author || unbanUid}" a été débanni avec succès ! Ses avertissements ont été réinitialisés.`);

          // Nettoyer l'URL sans recharger la page
          const cleanUrl = window.location.origin + window.location.pathname;
          window.history.replaceState({}, document.title, cleanUrl);
        } else {
          alert("❌ Erreur : Jeton de débannissement invalide.");
        }
      } else {
        alert("ℹ️ Ce joueur n'est plus banni ou a déjà été débanni.");
        const cleanUrl = window.location.origin + window.location.pathname;
        window.history.replaceState({}, document.title, cleanUrl);
      }
    } catch (err) {
      console.error("Erreur débannissement admin :", err);
      alert("❌ Une erreur est survenue lors de la tentative de débannissement.");
    }
  }
}
