/* Displej počas boja a výpravy nezhasne. V appke plugin, na webe Wake Lock. */
import { useEffect } from 'react';
import { isNativePlatform } from './platform.js';

const holdNative = async () => {
    const { KeepAwake } = await import('@capacitor-community/keep-awake');
    await KeepAwake.keepAwake();
    return () => KeepAwake.allowSleep().catch(() => {});
};
const holdWeb = async () => {
    const lock = await navigator.wakeLock?.request('screen');
    return () => lock?.release().catch(() => {});
};

export const useKeepAwake = (on) => {
    useEffect(() => {
        if (!on) return undefined;
        let release = null;
        let gone = false;
        const hold = () => {
            if (document.visibilityState !== 'visible') return;
            (isNativePlatform ? holdNative() : holdWeb())
                .then(done => { if (gone) done(); else release = done; })
                .catch(() => { /* šetrič batérie to môže zakázať */ });
        };
        hold();
        // Web zámok sa pri skrytí stránky stratí, po návrate si ho vezmeme znova.
        document.addEventListener('visibilitychange', hold);
        return () => {
            gone = true;
            document.removeEventListener('visibilitychange', hold);
            release?.();
        };
    }, [on]);
};
