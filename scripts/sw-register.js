/**
 * Service Worker Registration Module
 *
 * Registers sw.js and manages the "update available" lifecycle so that
 * when a new version of the site is deployed, visitors are notified and
 * can refresh to get the latest content instead of being stuck on stale
 * cached assets indefinitely.
 *
 * @module sw-register
 */

const SW_URL = '/sw.js';

/**
 * Whether the visitor has pressed "Refresh" on the update banner
 * @type {boolean}
 */
let refreshRequested = false;

/**
 * Registers the service worker and wires up update detection.
 *
 * @example
 * registerServiceWorker();
 */
function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) {
        return;
    }

    window.addEventListener('load', async () => {
        try {
            const registration = await navigator.serviceWorker.register(SW_URL);
            console.log('Electric Heater Room: Service worker registered');

            // If there's already a waiting worker (e.g. update found while page was open
            // in another tab), prompt immediately.
            if (registration.waiting) {
                notifyUpdateAvailable(registration);
            }

            // Listen for a new service worker being installed.
            registration.addEventListener('updatefound', () => {
                const newWorker = registration.installing;
                if (!newWorker) {
                    return;
                }

                newWorker.addEventListener('statechange', () => {
                    // "installed" + an existing controller means this is an update,
                    // not the very first install.
                    if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                        notifyUpdateAvailable(registration);
                    }
                });
            });

            // Periodically check for updates so long-lived tabs eventually notice
            // a new deploy without requiring a manual hard refresh.
            setInterval(() => {
                registration.update().catch(() => {
                    // Ignore network errors during background update checks.
                });
            }, 60 * 60 * 1000); // once an hour
        } catch (error) {
            console.error('Electric Heater Room: Service worker registration failed:', error);
        }
    });

    // Reload once the new service worker takes control, but only if the visitor
    // asked for it. A first visit also triggers this event, and so does pressing
    // "Refresh" in another tab; neither should interrupt what is playing here.
    navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (refreshRequested) {
            refreshRequested = false;
            window.location.reload();
        }
    });
}

/**
 * Shows a small, dismissible banner telling the user an update is available,
 * and tells the waiting service worker to activate when they click "Refresh".
 *
 * @param {ServiceWorkerRegistration} registration
 * @private
 */
function notifyUpdateAvailable(registration) {
    if (document.getElementById('sw-update-banner')) {
        return;
    }

    const banner = document.createElement('div');
    banner.id = 'sw-update-banner';
    banner.setAttribute('role', 'status');
    banner.style.cssText = `
        position: fixed;
        bottom: 1rem;
        left: 50%;
        transform: translateX(-50%);
        background: #1a1a1a;
        color: #fff;
        padding: 0.75rem 1.25rem;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.4);
        display: flex;
        align-items: center;
        gap: 0.75rem;
        z-index: 9999;
        font-family: inherit;
        font-size: 0.9rem;
    `;

    const text = document.createElement('span');
    text.textContent = 'A new version is available.';

    const refreshButton = document.createElement('button');
    refreshButton.type = 'button';
    refreshButton.textContent = 'Refresh';
    refreshButton.style.cssText = `
        background: #FF6B35;
        color: #fff;
        border: none;
        border-radius: 4px;
        padding: 0.35rem 0.75rem;
        cursor: pointer;
        font-weight: 600;
    `;
    refreshButton.addEventListener('click', () => {
        const waitingWorker = registration.waiting;
        if (waitingWorker) {
            refreshRequested = true;
            waitingWorker.postMessage({ type: 'SKIP_WAITING' });
        } else {
            // Already activated from another tab, so a plain reload is enough.
            window.location.reload();
        }
        banner.remove();
    });

    const dismissButton = document.createElement('button');
    dismissButton.type = 'button';
    dismissButton.textContent = '✕';
    dismissButton.setAttribute('aria-label', 'Dismiss update notification');
    dismissButton.style.cssText = `
        background: transparent;
        color: #ccc;
        border: none;
        cursor: pointer;
        font-size: 1rem;
        line-height: 1;
    `;
    dismissButton.addEventListener('click', () => {
        banner.remove();
    });

    banner.appendChild(text);
    banner.appendChild(refreshButton);
    banner.appendChild(dismissButton);
    document.body.appendChild(banner);
}

registerServiceWorker();

export { registerServiceWorker };
