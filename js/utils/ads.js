import { checkRealConnection } from '../network.js';
import { notifyAdWatched } from './webhooks.js';

/**
 * Gestion des publicités (Social Bar, Smart Link et Pubs à récompense)
 * Évite les popups intrusives et gère la répétition.
 */

//const SOCIAL_BAR_SCRIPT = "https://pl29320862.profitableratecpmnetwork.com/89/6a/dd/896add25a788dcbea38a6fc5dbb07a44.js";
//const SMART_LINK_URL = "https://www.profitableratecpmnetwork.com/iq3k316euf?key=f29b63614f169507fbc2690ce341228d";

// URLs malveillantes désactivées pour sécurité
//const SOCIAL_BAR_SCRIPT = "data:text/javascript,console.log('Social Bar bloquée')";

const SOCIAL_BAR_SCRIPT = "https://quarrelsomebitter.com/bOXVVxs.dXGPlt0qYcWRcu/GeSmy9/ufZbUiltk-PQTEc/2CNOjIYzz/OeDFkGtnNrzAYN2sNLjOMq5sM/w_";
const SMART_LINK_URL = "#";

const VAST_TAG_URL = "https://enchantingboss.com/d.mDFpz/dmGANUvXZMGFUE/CeHmG9_uXZIULlVkGPaThcB2ENfjYM/2cNTD/E/tqNpz/Yo2qMszaYs0/NzSRZks/aQWD1UpMdHDS0/xV";
// Tag de test Google officiel (uniquement pour tester l'UI sur emf-informatique.ch)
/*const VAST_TAG_URL = [
"https://",
    "pubads.g.",
    "doubleclick.net",
    "/gampad/ads?",
    "iu=/21775744923/external/single_ad_samples&",
    "sz=640x480&",
    "cust_params=sample_ct%3Dlinear&",
    "ciu_szs=300x250%2C728x90&",
    "gdfp_req=1&",
    "output=vast&",
    "unviewed_position_start=1&",
    "env=vp&",
    "impl=s&",
    "correlator="
].join("");
*/

// Popunder HilltopAds — déclenché tous les 5 lancements de jeu
const POPUNDER_URL = "https://motionless-bus.com/b.3UVd0fPd3np/vFb/mFVxJqZODj0j3MNbjEcy3ZMCDWgsxwLCTDc_2yN/z_c/wdOjDyUx";
const POPUNDER_EVERY_N = 5;
const POPUNDER_KEY = 'mg_popunder_count';

const SOCIAL_BAR_ENABLED = true;
const SOCIAL_BAR_EVERY_N = 10000;

/**
 * Traduction avec repli : utilise window.t (i18n.js) et retombe sur le texte
 * français si la clé est absente.
 */
function _tr(key, fallback) {
    try {
        const v = window.t ? window.t(key) : key;
        return (!v || v === key) ? fallback : v;
    } catch { return fallback; }
}

/**
 * Initialise la Social Bar avec un contrôle de fréquence (max 1 fois par minute)
 */
let isAuthorized = false;

/**
 * Initialise la Social Bar avec un contrôle de fréquence (max 1 fois par minute)
 * Si la pub tente de réapparaître trop vite, elle est supprimée.
 */
export function initAds() {
    if (!SOCIAL_BAR_ENABLED) {
        console.log('Social Bar désactivée (SOCIAL_BAR_ENABLED = false)');
        return;
    }

    const lastShow = Number(sessionStorage.getItem('mg_socialbar_last') || 0);
    const now = Date.now();
    const canShow = !lastShow || (now - lastShow) >= SOCIAL_BAR_EVERY_N;

    if (!canShow) {
        console.log('Social Bar ignorée : délai de fréquence non écoulé');
        return;
    }

    isAuthorized = true;
    console.log('Social Bar autorisée');

    const script = document.createElement('script');
    script.src = SOCIAL_BAR_SCRIPT;
    script.id = 'mg-socialbar-script';
    script.async = true;
    script.referrerPolicy = 'no-referrer-when-downgrade';
    script.onload = () => {
        console.log('Social Bar : script chargé');
        sessionStorage.setItem('mg_socialbar_last', String(now));
    };
    script.onerror = () => console.error('Échec du chargement de la Social Bar');
    document.body.appendChild(script);
}

/**
 * Supprime les éléments suspects injectés par les régies publicitaires
 */
function killAdElements() {
    // On cible les div/iframe injectés directement dans body avec un z-index élevé
    const elements = document.body.children;
    for (let i = elements.length - 1; i >= 0; i--) {
        const el = elements[i];

        // Ignorer les éléments légitimes de l'application
        if (['profilePanel', 'adPopup', 'status-container', 'root'].includes(el.id)) continue;
        if (el.tagName === 'SCRIPT' || el.tagName === 'HEADER' || el.classList.contains('container')) continue;

        try {
            const style = window.getComputedStyle(el);
            if (style.position === 'fixed' && parseInt(style.zIndex) > 1000) {
                el.remove();
            }
        } catch (e) { /* ignore elements that can't be computed */ }
    }
}

/**
 * Empêche toute réinjection automatique si on n'est pas dans la période autorisée
 */
function startAdPolicer() {
    if (window.adPolicerStarted) return;
    window.adPolicerStarted = true;

    const observer = new MutationObserver(() => {
        if (!isAuthorized) {
            killAdElements();
        }
    });
    observer.observe(document.body, { childList: true });
}

/**
 * Gère le Smart Link tous les 10 clics sur une carte de jeu.
 * Si activé, stocke le jeu à lancer au retour.
 * @param {string} gameId 
 * @returns {boolean} true si le smart link a été ouvert (interruption du lancement)
 */
export function handleSmartLink(gameId) {
    let clickCount = parseInt(sessionStorage.getItem('mg_ad_click_count') || '0');
    clickCount++;
    sessionStorage.setItem('mg_ad_click_count', clickCount.toString());

    //if (clickCount >= 10) {
    //    sessionStorage.setItem('mg_ad_click_count', '0');
    //    sessionStorage.setItem('mg_pending_game_launch', gameId);
    //
    //    window.open(SMART_LINK_URL, "_blank");
    //    return true;
    //}

    // --- Popunder HilltopAds : tous les POPUNDER_EVERY_N lancements ---
    _handlePopunder();

    return false;
}

/**
 * Popunder HilltopAds — ouvre le direct link en arrière-plan tous les N lancements.
 * Utilise sessionStorage pour le comptage (réinitialisé à chaque session).
 * On n'interrompt PAS le lancement du jeu : c'est silencieux.
 */
function _handlePopunder() {
    let count = parseInt(sessionStorage.getItem(POPUNDER_KEY) || '0');
    count++;
    sessionStorage.setItem(POPUNDER_KEY, String(count));

    if (count % POPUNDER_EVERY_N !== 0) return;

    try {
        // Ouvre en arrière-plan (popunder) : le jeu reste au premier plan
        const w = window.open(POPUNDER_URL, '_blank', 'noopener,noreferrer');
        if (w) {
            // Si le navigateur n'a pas bloqué, on remet le focus sur le jeu
            w.blur();
            window.focus();
        }
    } catch (e) {
        console.warn('[Popunder] Bloqué par le navigateur :', e);
    }
}

/**
 * Vérifie si un jeu doit être lancé automatiquement au retour d'une pub.
 * @param {Function} launchCallback La fonction launchGame de main.js
 */
export function checkPendingGameLaunch(launchCallback) {
    const check = () => {
        const pendingGame = sessionStorage.getItem('mg_pending_game_launch');
        if (pendingGame) {
            sessionStorage.removeItem('mg_pending_game_launch');
            // Un petit délai pour que l'utilisateur voit qu'il est revenu
            setTimeout(() => {
                launchCallback(pendingGame);
            }, 100);
        }
    };

    // Vérifier immédiatement au chargement
    check();

    // Et vérifier à chaque fois que la fenêtre reprend le focus (retour d'un autre onglet)
    window.addEventListener('focus', check);
}

// ─── PUBS VIDÉO RÉCOMPENSÉES (lecteur maison, sans IMA) ──────────────────────

/** Envoie un pixel de suivi (impression, start, complete). */
function _firePixel(url) {
    if (url) new Image().src = url.trim();
}

/**
 * Lit une réponse VAST et en extrait la vidéo mp4 + les pixels de suivi.
 * Retourne null si aucune vidéo exploitable.
 */
function _parseVast(xmlText) {
    const doc = new DOMParser().parseFromString(xmlText, 'text/xml');
    const txt = (el) => el?.textContent?.trim() || '';
    const ad = doc.querySelector('Ad');
    if (!ad) return null;

    const files = [...ad.querySelectorAll('MediaFile')]
        .filter(m => (m.getAttribute('type') || '').includes('mp4'))
        .map(m => ({ url: txt(m), w: Number(m.getAttribute('width')) || 0 }))
        .sort((a, b) => Math.abs(a.w - 640) - Math.abs(b.w - 640)); // ~480p/360p, léger pour mobile
    if (!files.length) return null;

    return {
        videoUrl: files[0].url,
        impressions: [...ad.querySelectorAll('Impression')].map(txt),
        starts: [...ad.querySelectorAll('Tracking[event="start"]')].map(txt),
        completes: [...ad.querySelectorAll('Tracking[event="complete"]')].map(txt),
        clickThrough: txt(ad.querySelector('ClickThrough')),
    };
}

/**
 * Lance une publicité vidéo récompensée (VAST lu avec une balise <video>).
 * Déclenche onReward uniquement à la fin complète de la vidéo.
 * Affiche le temps restant, double-confirmation sur la croix, toast succès, webhook Discord.
 * Tous les textes passent par i18n (clés menu.ad_video_* et menu.ad_quit_*).
 *
 * @param {Object} options
 * @param {Function} options.onReward Callback exécuté uniquement à la fin complète de la vidéo
 * @param {string} [options.title] Titre affiché dans la modale
 * @param {string} [options.rewardText] Description de la récompense
 */
export async function showRewardedAd({
    onReward,
    onClose,
    title = _tr('menu.ad_video_title', 'Publicité à récompense'),
    rewardText = _tr('menu.ad_video_desc', 'Regarde la vidéo jusqu’à la fin pour débloquer ta récompense.'),
} = {}) {
    if (!navigator.onLine) {
        _showAdToast(_tr('menu.ad_video_no_connection', 'Connexion internet requise pour regarder une publicité.'));
        return false;
    }

    if (typeof google === 'undefined' || !google.ima) {
        _showAdToast(_tr('menu.ad_video_unavailable', 'Publicité indisponible (vérifie ton bloqueur de pub).'));
        return false;
    }

    document.getElementById('mgRewardAdModal')?.remove();
    const overlay = document.createElement('div');
    overlay.id = 'mgRewardAdModal';
    overlay.className = 'mg-ad-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.innerHTML = `
      <div class="mg-ad-dialog mg-ad-video-dialog" style="position:relative">
        <div class="mg-ad-header">
          <div>
            <h3 class="mg-ad-title">🎬 ${title}</h3>
            <p class="mg-ad-desc">${rewardText}</p>
          </div>
          <div style="display:flex;align-items:center;gap:10px;flex-shrink:0">
            <span id="mgAdTimer" style="font-size:0.82rem;font-weight:700;color:#ffd43b;white-space:nowrap;min-width:36px;text-align:right;letter-spacing:0.03em"></span>
            <button type="button" class="mg-ad-close-btn" id="mgAdCancelBtn" aria-label="Fermer">✕</button>
          </div>
        </div>
        <div class="mg-ad-player-wrap" id="mgAdPlayerWrap" style="position:relative;overflow:hidden;">
          <div id="mg-ima-ad-container" style="position:absolute;inset:0;width:100%;height:100%;z-index:2;">
            <video id="ad-video" playsinline style="width:100%;height:100%;background:#000"></video>
          </div>
          <div class="mg-ad-loading" id="mgAdLoading" style="z-index:3;">${_tr('menu.ad_video_loading', 'Chargement de la vidéo…')}</div>
        </div>
        <!-- Double-confirmation pour quitter -->
        <div id="mgAdConfirmQuit" style="display:none;position:absolute;inset:0;background:rgba(5,8,18,0.93);align-items:center;justify-content:center;flex-direction:column;gap:14px;border-radius:20px;padding:28px;text-align:center;z-index:20;backdrop-filter:blur(8px)">
          <p style="font-size:1.05rem;font-weight:800;color:#fff;margin:0">⚠️ ${_tr('menu.ad_quit_title', 'Quitter la publicité ?')}</p>
          <p style="font-size:0.85rem;color:rgba(255,255,255,0.75);margin:0;max-width:280px">${_tr('menu.ad_quit_desc', "Si vous quittez maintenant, vous n'obtiendrez aucune récompense.")}</p>
          <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center;margin-top:4px">
            <button id="mgAdConfirmYes" type="button" style="padding:10px 22px;border-radius:12px;border:none;background:rgba(255,107,107,0.85);color:#fff;font-weight:700;font-size:0.9rem;cursor:pointer">${_tr('menu.ad_quit_yes', 'Quitter sans récompense')}</button>
            <button id="mgAdConfirmNo" type="button" style="padding:10px 22px;border-radius:12px;border:1px solid rgba(255,255,255,0.22);background:rgba(255,255,255,0.1);color:#fff;font-weight:700;font-size:0.9rem;cursor:pointer">${_tr('menu.ad_quit_no', 'Continuer la vidéo ▶')}</button>
          </div>
        </div>
      </div>`;
    document.body.appendChild(overlay);

    const adContainer = document.getElementById('mg-ima-ad-container');
    const video = document.getElementById('ad-video');
    const loadingEl = document.getElementById('mgAdLoading');
    const timerEl = document.getElementById('mgAdTimer');
    const confirmQuit = document.getElementById('mgAdConfirmQuit');

    let closed = false;
    let completed = false;
    let timerInterval = null;
    let adsManager = null;
    let adsLoader = null;
    let adDisplayContainer = null;

    const cleanup = () => {
        if (closed) return;
        closed = true;
        if (timerInterval) clearInterval(timerInterval);
        try { if (adsManager) adsManager.destroy(); } catch { }
        try { if (adsLoader) adsLoader.destroy(); } catch { }
        try { if (adDisplayContainer) adDisplayContainer.destroy(); } catch { }
        try { video.pause(); video.removeAttribute('src'); video.load(); } catch { }
        overlay.remove();
        if (!completed && typeof onClose === 'function') onClose();
    };

    // Countdown ticker basé sur le temps restant officiel du SDK IMA
    const startTimer = () => {
        if (timerInterval) return;
        timerInterval = setInterval(() => {
            if (closed || !adsManager) return;
            const remaining = Math.max(0, Math.ceil(adsManager.getRemainingTime()));
            if (timerEl) timerEl.textContent = remaining > 0 ? `⏱ ${remaining}s` : '✓';
        }, 500);
    };

    // Bouton ✕ → double confirmation
    document.getElementById('mgAdCancelBtn')?.addEventListener('click', () => {
        if (completed) { cleanup(); return; }
        try { if (adsManager) adsManager.pause(); } catch { }
        confirmQuit.style.display = 'flex';
    });

    // Confirmer quitter
    document.getElementById('mgAdConfirmYes')?.addEventListener('click', () => {
        cleanup();
        _showAdToast(_tr('menu.ad_video_closed', 'Publicité fermée avant la fin : aucune récompense.'));
    });

    // Annuler et reprendre
    document.getElementById('mgAdConfirmNo')?.addEventListener('click', () => {
        confirmQuit.style.display = 'none';
        try { if (adsManager) adsManager.resume(); } catch { }
    });

    try {
        adDisplayContainer = new google.ima.AdDisplayContainer(adContainer, video);
        adDisplayContainer.initialize();

        adsLoader = new google.ima.AdsLoader(adDisplayContainer);

        adsLoader.addEventListener(
            google.ima.AdsManagerLoadedEvent.Type.ADS_MANAGER_LOADED,
            (event) => {
                if (closed) return;
                const renderingSettings = new google.ima.AdsRenderingSettings();
                // Désactive les éléments UI Google superflus pour garder ton design propre
                renderingSettings.uiElements = [google.ima.UiElements.AD_ATTRIBUTION];

                adsManager = event.getAdsManager(video, renderingSettings);

                // Démarrage effectif de la vidéo
                adsManager.addEventListener(google.ima.AdEvent.Type.STARTED, () => {
                    if (loadingEl) loadingEl.style.display = 'none';
                    startTimer();
                });

                // Si le joueur clique sur le bouton natif "Passer l'annonce" de HilltopAds
                adsManager.addEventListener(google.ima.AdEvent.Type.SKIPPED, () => {
                    cleanup();
                    _showAdToast(_tr('menu.ad_video_closed', 'Publicité fermée avant la fin : aucune récompense.'));
                });

                // Vidéo terminée à 100 % → Récompense + Webhook Discord
                adsManager.addEventListener(google.ima.AdEvent.Type.COMPLETE, async () => {
                    completed = true;
                    cleanup();
                    _showAdToast(_tr('menu.ad_video_validated', 'Publicité validée ! Récompense débloquée.'), 'success');
                    notifyAdWatched(title).catch(() => { });
                    if (typeof onReward === 'function') await onReward();
                });

                // Erreur pendant la lecture
                adsManager.addEventListener(google.ima.AdErrorEvent.Type.AD_ERROR, (adErrorEvent) => {
                    console.warn('[Ad IMA] Erreur lecture :', adErrorEvent.getError());
                    cleanup();
                    _showAdToast(_tr('menu.ad_video_error', 'Impossible de lire la publicité.'));
                });

                try {
                    const width = adContainer.clientWidth || 640;
                    const height = adContainer.clientHeight || 360;
                    adsManager.init(width, height, google.ima.ViewMode.NORMAL);
                    adsManager.start();
                } catch (err) {
                    console.warn('[Ad IMA] Erreur init/start :', err);
                    cleanup();
                    _showAdToast(_tr('menu.ad_video_error', 'Impossible de lire la publicité.'));
                }
            },
            false
        );

        // Erreur de chargement du tag VAST
        adsLoader.addEventListener(
            google.ima.AdErrorEvent.Type.AD_ERROR,
            (adErrorEvent) => {
                console.warn('[Ad IMA] Erreur chargement :', adErrorEvent.getError());
                cleanup();
                _showAdToast(_tr('menu.ad_video_unavailable', 'Publicité indisponible pour le moment.'));
            },
            false
        );

        const adsRequest = new google.ima.AdsRequest();
        adsRequest.adTagUrl = VAST_TAG_URL;
        adsRequest.linearAdSlotWidth = adContainer.clientWidth || 640;
        adsRequest.linearAdSlotHeight = adContainer.clientHeight || 360;
        adsLoader.requestAds(adsRequest);

        return true;
    } catch (err) {
        console.warn('[Ad IMA] Exception :', err);
        cleanup();
        _showAdToast(_tr('menu.ad_video_unavailable', 'Publicité indisponible pour le moment.'));
        return false;
    }
}

function _showAdToast(msg, type = '') {
    const toast = document.createElement('div');
    toast.className = type === 'success' ? 'toast toast-success' : 'toast';
    toast.setAttribute('role', 'status');
    toast.textContent = msg;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3500);
}
