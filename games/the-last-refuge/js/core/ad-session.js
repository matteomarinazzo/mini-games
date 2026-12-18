// V15: one rewarded-video attempt, from the click to a single verdict. The provider stays the only judge:
// `onReward` is the one and only way to a reward, everything here merely names what happened otherwise.
export const AD_OUTCOMES = ['validated', 'interrupted', 'unavailable', 'offline', 'error'];
const CLOSED = /avant la fin|ferm[ée]+e?\b|aucune récompense|before the end|closed|no reward|vorzeitig|vor dem ende|geschlossen|keine belohnung/i;
const UNAVAILABLE = /indisponible|unavailable|not available|bloqueur|blocker|nicht verfügbar/i, BROKEN = /impossible de lire|erreur|could not|cannot|unable|error|nicht abgespielt|fehler/i;

/** Pure verdict for an attempt that ended without any reward confirmed by the provider. */
export function adVerdict({ online = true, opened = false, started = false, quit = false, message = '', failed = false } = {}) {
    if (quit) return 'interrupted';
    if (!online && !started) return 'offline';
    if (failed) return started ? 'error' : 'unavailable';
    if (UNAVAILABLE.test(message)) return 'unavailable';
    if (BROKEN.test(message)) return 'error';
    if (started) return CLOSED.test(message) || !message ? 'interrupted' : 'error';
    return opened && CLOSED.test(message) ? 'interrupted' : 'unavailable';
}
/**
 * Runs the provider's own `show` with its own options. `grant` is called at most once, only from `onReward`;
 * `settle` is called exactly once with the outcome. The provider's plain messages are folded into it.
 */
export async function runRewardedAd(show, { title, rewardText, grant, settle }, page = globalThis.document) {
    let rewarded = false, settled = false, quit = false, message = '', loading = null, opened = false; const online = globalThis.navigator?.onLine !== false;
    const isNotice = node => node.nodeType === 1 && node.classList?.contains('toast') && !node.id, take = nodes => { for (const node of nodes) if (isNotice(node)) { message ||= node.textContent || ''; node.remove(); } };
    const watcher = page && globalThis.MutationObserver ? new MutationObserver(records => records.forEach(record => take(record.addedNodes))) : null; watcher?.observe(page.body, { childList: true });
    const finish = outcome => { if (settled) return; settled = true; settle(outcome); setTimeout(() => { if (page) take([...page.body.children]); watcher?.disconnect(); }, 400); };
    // The provider closes its window first and explains why just after: wait for that sentence.
    const conclude = failed => setTimeout(() => { if (rewarded || settled) return; if (page) take([...page.body.children]); finish(adVerdict({ online, opened, started: !!loading && loading.style.display === 'none', quit, message, failed })); }, 0);
    try {
        const attempt = show({ title, rewardText, onReward: () => { if (rewarded || settled) return; rewarded = true; grant(); finish('validated'); }, onClose: () => conclude(false) });
        loading = page?.getElementById('mgAdLoading') || null; opened = !!page?.getElementById('mgRewardAdModal'); page?.getElementById('mgAdConfirmYes')?.addEventListener('click', () => { quit = true; }, { capture: true });
        if (!await attempt && !rewarded) conclude(false);
    } catch (error) { console.warn('Publicité interrompue par une erreur', error); conclude(true); }
}
