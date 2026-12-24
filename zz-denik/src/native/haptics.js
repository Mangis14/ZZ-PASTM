/* Odozva pod prstom. V appke Haptics API systému, vo webe navigator.vibrate. */
import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { getSettings } from '../state/settings.js';

const native = Capacitor.isNativePlatform();
const IMPACT = { light: ImpactStyle.Light, medium: ImpactStyle.Medium, heavy: ImpactStyle.Heavy };
const PULSE = { light: 8, medium: 16, heavy: 28 };
const NOTICE = { success: NotificationType.Success, warning: NotificationType.Warning, error: NotificationType.Error };
const NOTICE_PULSE = { success: [12, 60, 18], warning: [20, 80, 20], error: [30, 60, 30, 60, 40] };

const vibrate = (pattern) => {
    try {
        navigator.vibrate?.(pattern);
    } catch {
        /* haptika je vždy len bonus */
    }
};

export const tap = (strength = 'light') => {
    if (!getSettings().haptics) return;
    if (native) Haptics.impact({ style: IMPACT[strength] || IMPACT.light }).catch(() => {});
    else vibrate(PULSE[strength] || PULSE.light);
};

export const buzz = (kind = 'success') => {
    if (!getSettings().haptics) return;
    if (native) Haptics.notification({ type: NOTICE[kind] || NOTICE.success }).catch(() => {});
    else vibrate(NOTICE_PULSE[kind] || NOTICE_PULSE.success);
};
