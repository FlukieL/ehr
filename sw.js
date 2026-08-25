/**
 * Service Worker for Electric Heater Room
 *
 * Caching strategy:
 * - HTML documents (navigation requests): network-first, falling back to cache when offline.
 *   This ensures visitors always get the latest markup when online, while still working offline.
 * - JSON data files (data/*.json): network-first with a short cache fallback, so archive/event/
 *   config updates show up immediately without needing a hard cache-bust.
 * - Static assets (CSS/JS/images/fonts): stale-while-revalidate. Serves instantly from cache,
 *   then silently updates the cache in the background for next time.
 *
 * Cache busting on deploy:
 * - Bump CACHE_VERSION below whenever you ship a new deploy. The old cache is deleted on
 *   activate, and the new service worker takes control immediately (skipWaiting + clients.claim)
 *   so users get the update on their very next navigation/reload without manually clearing
 *   site data.
 */

const CACHE_VERSION = 'v2';
const CACHE_NAME = `ehr-cache-${CACHE_VERSION}`;

// Core "app shell" files needed to render the site. Cached eagerly on install.
const PRECACHE_URLS = [
    '/',
    '/index.html',
    '/manifest.json',
    '/styles/main.css',
    '/scripts/config.js',
    '/scripts/navigation.js',
    '/scripts/embeds.js',
    '/scripts/stream-controls.js',
    '/scripts/chat-init.js',
    '/scripts/logo-animations.js',
    '/scripts/events.js',
    '/scripts/main.js',
    '/favicon.ico',
    '/favicon-16x16.png',
    '/favicon-32x32.png',
    '/apple-touch-icon.png',
    '/android-chrome-192x192.png',
    '/android-chrome-512x512.png',
];

/**
 * Install: pre-cache the app shell and activate the new worker immediately
 * instead of waiting for all tabs to close.
 */
self.addEventListener('install', (event) => {
    event.waitUntil(
        caches
            .open(CACHE_NAME)
            .then((cache) => cache.addAll(PRECACHE_URLS))
            .then(() => self.skipWaiting())
            .catch((error) => {
                console.error('[SW] Precaching failed:', error);
            })
    );
});

/**
 * Activate: delete any caches from previous versions and take control of
 * open pages right away so updates apply without needing a manual refresh loop.
 */
self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches
            .keys()
            .then((cacheNames) =>
                Promise.all(
                    cacheNames
                        .filter((name) => name !== CACHE_NAME)
                        .map((name) => caches.delete(name))
                )
            )
            .then(() => self.clients.claim())
    );
});

/**
 * Allows the page to tell a waiting service worker to activate immediately
 * (used for "update available" prompts triggered from the client).
 */
self.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'SKIP_WAITING') {
        self.skipWaiting();
    }
});

/**
 * Network-first strategy: try the network, fall back to cache on failure.
 * Successful network responses are cloned into the cache for offline use.
 *
 * @param {Request} request - The original request to fetch from the network.
 * @param {Request} [cacheKey] - Optional request to use as the cache key instead
 *   of `request`. Useful for requests that include cache-busting query strings
 *   (e.g. `?t=<timestamp>`) so we don't fill the cache with an ever-growing
 *   number of near-duplicate entries for the same underlying resource.
 */
async function networkFirst(request, cacheKey = request) {
    const cache = await caches.open(CACHE_NAME);
    try {
        const networkResponse = await fetch(request);
        if (networkResponse && networkResponse.ok) {
            cache.put(cacheKey, networkResponse.clone());
        }
        return networkResponse;
    } catch (error) {
        const cachedResponse = await cache.match(cacheKey);
        if (cachedResponse) {
            return cachedResponse;
        }
        throw error;
    }
}

/**
 * Stale-while-revalidate strategy: return the cached response immediately
 * (if present) while updating the cache from the network in the background.
 */
async function staleWhileRevalidate(request) {
    const cache = await caches.open(CACHE_NAME);
    const cachedResponse = await cache.match(request);

    const networkFetch = fetch(request)
        .then((networkResponse) => {
            if (networkResponse && networkResponse.ok) {
                cache.put(request, networkResponse.clone());
            }
            return networkResponse;
        })
        .catch(() => cachedResponse);

    return cachedResponse || networkFetch;
}

self.addEventListener('fetch', (event) => {
    const { request } = event;

    // Only handle GET requests; let everything else (POST, etc.) pass through.
    if (request.method !== 'GET') {
        return;
    }

    const url = new URL(request.url);

    // Ignore cross-origin requests (external embeds, SDKs, APIs, fonts CDNs, etc.)
    // and let the browser handle them normally.
    if (url.origin !== self.location.origin) {
        return;
    }

    // HTML navigations: always prefer fresh content, fall back to cache offline.
    if (request.mode === 'navigate' || request.destination === 'document') {
        event.respondWith(networkFirst(request));
        return;
    }

    // JSON data files: prefer fresh data, fall back to cache offline.
    // The app appends a `?t=<timestamp>` cache-busting param to these requests,
    // so cache using the path-only URL to avoid accumulating one cache entry
    // per timestamp.
    if (url.pathname.startsWith('/data/') && url.pathname.endsWith('.json')) {
        const cacheKey = new Request(url.origin + url.pathname, { headers: request.headers });
        event.respondWith(networkFirst(request, cacheKey));
        return;
    }

    // Everything else static (CSS/JS/images/fonts): fast from cache, refreshed in background.
    event.respondWith(staleWhileRevalidate(request));
});
