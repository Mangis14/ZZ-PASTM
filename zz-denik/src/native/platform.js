import { Capacitor } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';

export const isNativePlatform = Capacitor.isNativePlatform();

/* ── Systémové tlačidlo Späť (Android) ─────────────────────────────
   Vrstvy (dialógy, menu, košík…) sa registrujú do LIFO zásobníka.
   Handler vráti `false`, ak Späť nespracoval — potom dostane šancu
   nižšia vrstva a nakoniec sa aplikácia minimalizuje (Android
   konvencia pre koreň aplikácie). Na desktope plní rovnakú rolu
   klávesa Escape. */

const backHandlers = [];

export function registerBackHandler(handler) {
    backHandlers.push(handler);
    return () => {
        const index = backHandlers.lastIndexOf(handler);
        if (index !== -1) backHandlers.splice(index, 1);
    };
}

function dispatchBack() {
    for (let i = backHandlers.length - 1; i >= 0; i--) {
        if (backHandlers[i]() !== false) return true;
    }
    return false;
}

export function exitApp() {
    if (isNativePlatform) CapacitorApp.exitApp();
}

export function initNativePlatform() {
    if (isNativePlatform) {
        CapacitorApp.addListener('backButton', () => {
            if (!dispatchBack()) CapacitorApp.minimizeApp();
        });
    }

    window.addEventListener('keydown', (event) => {
        if (event.key !== 'Escape' || event.defaultPrevented) return;
        if (dispatchBack()) event.preventDefault();
    });
}

/* ── Prechod do pozadia ────────────────────────────────────────────
   Zavolá `callback`, keď appka prestane byť viditeľná (prepnutie
   aplikácie, zamknutie, zatvorenie karty) – vtedy treba hneď uložiť
   rozpracované zmeny. Na Androide navyše Capacitor udalosť `pause`.
   Vráti funkciu na odhlásenie. */

export function onAppBackground(callback) {
    const handleVisibility = () => {
        if (document.visibilityState === 'hidden') callback();
    };
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', callback);

    let nativeHandle = null;
    let removed = false;
    if (isNativePlatform) {
        CapacitorApp.addListener('pause', callback)
            .then((handle) => {
                if (removed) handle.remove();
                else nativeHandle = handle;
            })
            .catch(() => {});
    }

    return () => {
        removed = true;
        document.removeEventListener('visibilitychange', handleVisibility);
        window.removeEventListener('pagehide', callback);
        nativeHandle?.remove();
    };
}
