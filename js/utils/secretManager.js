let secretsCache = null;

export async function getSecret(key) {
    if (!secretsCache) {
        try {
            const url = new URL('../config/secrets.json', import.meta.url);
            const response = await fetch(url);
            if (!response.ok) {
                secretsCache = {};
                return undefined;
            }
            const contentType = response.headers.get("content-type");
            if (contentType && !contentType.includes("application/json")) {
                secretsCache = {};
                return undefined;
            }
            secretsCache = await response.json();
        } catch {
            secretsCache = {};
        }
    }
    return secretsCache ? secretsCache[key] : undefined;
}
