import { checkRealConnection } from '../network.js';

/**
 * Gestion des publicités (Social Bar, Smart Link et Pubs à récompense)
 * Évite les popups intrusives et gère la répétition.
 */

//const SOCIAL_BAR_SCRIPT = "https://pl29320862.profitableratecpmnetwork.com/89/6a/dd/896add25a788dcbea38a6fc5dbb07a44.js";
//const SMART_LINK_URL = "https://www.profitableratecpmnetwork.com/iq3k316euf?key=f29b63614f169507fbc2690ce341228d";

// URLs malveillantes désactivées pour sécurité
const SOCIAL_BAR_SCRIPT = "data:text/javascript,console.log('Social Bar bloquée');";
const SMART_LINK_URL = "#";
const VAST_AD_TAG_URL = "https://enchantingboss.com/dmmGFIz-d.GFN/vlZqGYUG/He/me9Vu/ZiUflrkzP/TOcp2/NHjQMU2KNeDTEftcNBziYr2qM/z/YP0AN/Qe";
const IMA_SDK_URL = "https://imasdk.googleapis.com/js/sdkloader/ima3.js";


/**
 * Initialise la Social Bar avec un contrôle de fréquence (max 1 fois par minute)
 */
let isAuthorized = false;

/**
 * Initialise la Social Bar avec un contrôle de fréquence (max 1 fois par minute)
 * Si la pub tente de réapparaître trop vite, elle est supprimée.
 */
export function initAds() {
    const lastShow = Number(sessionStorage.getItem('mg_socialbar_last') || 0);
    const now = Date.now();
    const canShow = !lastShow || (now - lastShow) >= 60000;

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
    script.onerror = () => console.error('Échec du chargement de la Social Bar');
    document.body.appendChild(script);

    sessionStorage.setItem('mg_socialbar_last', String(now));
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

    return false;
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

let _imaLoadPromise = null;
function loadImaSdk() {
    if (window.google?.ima) return Promise.resolve(window.google.ima);
    if (_imaLoadPromise) return _imaLoadPromise;

    _imaLoadPromise = new Promise((resolve, reject) => {
        const existing = document.querySelector(`script[src="${IMA_SDK_URL}"]`);
        if (existing) {
            const check = () => (window.google?.ima ? resolve(window.google.ima) : reject(new Error('IMA SDK indisponible')));
            existing.addEventListener('load', check, { once: true });
            existing.addEventListener('error', () => reject(new Error('Échec chargement IMA SDK')), { once: true });
            setTimeout(() => (window.google?.ima ? resolve(window.google.ima) : reject(new Error('Timeout IMA SDK'))), 5000);
            return;
        }
        const s = document.createElement('script');
        s.src = IMA_SDK_URL;
        s.async = true;
        s.onload = () => (window.google?.ima ? resolve(window.google.ima) : reject(new Error('IMA SDK non initialisé')));
        s.onerror = () => reject(new Error('Échec chargement IMA SDK'));
        document.head.appendChild(s);
    }).catch((err) => {
        _imaLoadPromise = null;
        throw err;
    });

    return _imaLoadPromise;
}

/**
 * Lance une publicité vidéo récompensée via le SDK officiel Google IMA HTML5 (VAST).
 * Déclenche onReward uniquement sur google.ima.AdEvent.Type.COMPLETE.
 *
 * @param {Object} options
 * @param {Function} options.onReward Callback exécuté uniquement à la fin complète de la vidéo
 * @param {string} [options.title] Titre affiché dans la modale
 * @param {string} [options.rewardText] Description de la récompense
 */
export async function showRewardedAd({ onReward, title = 'Publicité à récompense', rewardText = 'Regarde la vidéo jusqu’à la fin pour débloquer ta récompense.' } = {}) {
    if (!navigator.onLine) {
        _showAdToast('Connexion internet requise pour regarder une publicité.');
        return false;
    }

    document.getElementById('mgRewardAdModal')?.remove();
    const overlay = document.createElement('div');
    overlay.id = 'mgRewardAdModal';
    overlay.className = 'mg-ad-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');

    overlay.innerHTML = `
      <div class="mg-ad-dialog mg-ad-video-dialog">
        <div class="mg-ad-header">
          <div>
            <h3 class="mg-ad-title">🎬 ${title}</h3>
            <p class="mg-ad-desc">${rewardText}</p>
          </div>
          <button type="button" class="mg-ad-close-btn" id="mgAdCancelBtn" aria-label="Fermer">✕</button>
        </div>
        <div class="mg-ad-player-wrap" id="mgAdPlayerWrap">
          <video id="ad-content-element" playsinline></video>
          <div id="ad-container"></div>
          <div class="mg-ad-loading" id="mgAdLoading">Chargement de la vidéo…</div>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);

    const adContainer = document.getElementById('ad-container');
    const contentVideo = document.getElementById('ad-content-element');
    const playerWrap = document.getElementById('mgAdPlayerWrap');
    const loadingEl = document.getElementById('mgAdLoading');

    let adsManager = null;
    let adsLoader = null;
    let adDisplayContainer = null;
    let closed = false;
    let completed = false;

    const cleanup = () => {
        if (closed) return;
        closed = true;
        window.removeEventListener('resize', onResize);
        try { adsManager?.destroy(); } catch { }
        try { adsLoader?.destroy(); } catch { }
        try { adDisplayContainer?.destroy(); } catch { }
        overlay.remove();
    };

    const onResize = () => {
        if (!adsManager || !playerWrap || !window.google?.ima) return;
        const r = playerWrap.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) {
            adsManager.resize(r.width, r.height, window.google.ima.ViewMode.NORMAL);
        }
    };

    document.getElementById('mgAdCancelBtn')?.addEventListener('click', () => {
        cleanup();
        if (!completed) _showAdToast('Publicité fermée avant la fin : aucune récompense.');
    });

    try {
        const ima = await loadImaSdk();
        if (closed) return false;

        adDisplayContainer = new ima.AdDisplayContainer(adContainer, contentVideo);
        adDisplayContainer.initialize();

        adsLoader = new ima.AdsLoader(adDisplayContainer);

        const onAdError = (adErrorEvent) => {
            const msg = adErrorEvent?.getError?.()?.getMessage?.() || 'Aucune publicité disponible pour le moment.';
            console.warn('[IMA] AdError:', msg);
            cleanup();
            _showAdToast('Publicité indisponible pour le moment (vérifie ton bloqueur de pub).');
        };

        adsLoader.addEventListener(ima.AdErrorEvent.Type.AD_ERROR, onAdError, false);
        adsLoader.addEventListener(ima.AdsManagerLoadedEvent.Type.ADS_MANAGER_LOADED, (event) => {
            if (closed) return;
            const renderingSettings = new ima.AdsRenderingSettings();
            renderingSettings.restoreCustomPlaybackStateOnAdBreakComplete = true;

            adsManager = event.getAdsManager(contentVideo, renderingSettings);
            adsManager.addEventListener(ima.AdErrorEvent.Type.AD_ERROR, onAdError);

            adsManager.addEventListener(ima.AdEvent.Type.STARTED, () => {
                if (loadingEl) loadingEl.style.display = 'none';
            });

            adsManager.addEventListener(ima.AdEvent.Type.SKIPPED, () => {
                cleanup();
                _showAdToast('Vidéo passée : regarde la pub jusqu’à la fin pour la récompense.');
            });

            adsManager.addEventListener(ima.AdEvent.Type.COMPLETE, async () => {
                completed = true;
                cleanup();
                if (typeof onReward === 'function') {
                    await onReward();
                }
            });

            adsManager.addEventListener(ima.AdEvent.Type.ALL_ADS_COMPLETED, () => {
                if (!completed && !closed) {
                    cleanup();
                }
            });

            try {
                const rect = playerWrap.getBoundingClientRect();
                const w = Math.max(300, Math.round(rect.width));
                const h = Math.max(180, Math.round(rect.height));
                adsManager.init(w, h, ima.ViewMode.NORMAL);
                adsManager.start();
                window.addEventListener('resize', onResize);
            } catch (err) {
                console.warn('[IMA] start error:', err);
                cleanup();
                _showAdToast('Impossible de démarrer la lecture de la publicité.');
            }
        }, false);

        const rect = playerWrap.getBoundingClientRect();
        const adsRequest = new ima.AdsRequest();
        adsRequest.adTagUrl = VAST_AD_TAG_URL;
        adsRequest.linearAdSlotWidth = Math.max(300, Math.round(rect.width));
        adsRequest.linearAdSlotHeight = Math.max(180, Math.round(rect.height));
        adsRequest.nonLinearAdSlotWidth = adsRequest.linearAdSlotWidth;
        adsRequest.nonLinearAdSlotHeight = Math.max(100, Math.round(rect.height / 3));
        adsRequest.setAdWillAutoPlay?.(true);
        adsRequest.setAdWillPlayMuted?.(false);
        adsLoader.requestAds(adsRequest);

        return true;
    } catch (err) {
        console.warn('[IMA] Erreur SDK:', err);
        cleanup();
        _showAdToast('Impossible de charger le lecteur publicitaire (bloqueur de pub ?).');
        return false;
    }
}

function _showAdToast(msg) {
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.setAttribute('role', 'status');
    toast.textContent = msg;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
}
