const CONNECTION_CACHE_TTL_MS = 5000;
let _pendingCheck = null;
let _lastCheckResult = null;
let _lastCheckTimestamp = 0;

if (typeof window !== "undefined") {
    const invalidateCache = () => {
        _lastCheckTimestamp = 0;
        _lastCheckResult = null;
    };
    window.addEventListener("online", invalidateCache);
    window.addEventListener("offline", invalidateCache);
}

/**
 * Vérifie si le serveur qui héberge la page répond.
 * Déduplique les appels simultanés et met en cache le résultat 5s pour éviter le spam de pings.
 *
 * @returns {Promise<boolean>}
 */
export async function checkRealConnection() {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
        _lastCheckResult = false;
        _lastCheckTimestamp = Date.now();
        return false;
    }

    const now = Date.now();
    if (_lastCheckResult !== null && now - _lastCheckTimestamp < CONNECTION_CACHE_TTL_MS) {
        return _lastCheckResult;
    }

    if (_pendingCheck) {
        return _pendingCheck;
    }

    _pendingCheck = (async () => {
        const pingUrl = new URL(window.location.href);
        pingUrl.searchParams.set("ping", Date.now().toString());

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 3000);

        try {
            const response = await fetch(pingUrl, {
                method: "HEAD",
                cache: "no-store",
                signal: controller.signal
            });

            const ok = response.ok && !response.headers.has("X-Offline");
            _lastCheckResult = ok;
            _lastCheckTimestamp = Date.now();
            return ok;
        } catch {
            _lastCheckResult = false;
            _lastCheckTimestamp = Date.now();
            return false;
        } finally {
            clearTimeout(timeoutId);
            _pendingCheck = null;
        }
    })();

    return _pendingCheck;
}