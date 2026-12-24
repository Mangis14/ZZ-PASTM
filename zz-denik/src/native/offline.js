/* Webová verzia bez signálu: service worker (scripts/offlinePlugin.js) si pri
   prvej návšteve uloží celý denník. V natívnej appke sú súbory rovno v telefóne. */
import { isNativePlatform } from './platform.js';

export const keepOffline = () => {
    if (!import.meta.env.PROD || isNativePlatform || !('serviceWorker' in navigator)) return;
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch(() => { /* bez neho appka funguje, len chce signál */ });
    });
    // Prehliadač potom postavy sám nezmaže, keď mu dochádza miesto.
    navigator.storage?.persist?.().catch(() => {});
};
