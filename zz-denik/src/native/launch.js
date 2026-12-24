/* Skratky z plochy: podržanie ikony ponúkne kocky, boj, výpravu a hľadanie.
   Appka dostane adresu (com.zz.denik2://boj), web ju má za otáznikom (?otevrit=boj). */
import { App as CapacitorApp } from '@capacitor/app';
import { getChar } from '../state/characters.js';
import { closeLayer, getUi, navigate, openLayer } from '../state/ui.js';
import { isNativePlatform } from './platform.js';

const page = (view) => (options) => {
    getUi().layers.forEach(layer => closeLayer(layer.id));
    if (getUi().view !== view) navigate(view, options);
};
const TARGETS = {
    kostky: () => openLayer('quick'),
    hledat: () => openLayer('search'),
    boj: page('fight'),
    vyprava: page('journey')
};

const open = (name, options) => {
    // Bez postavy je na obrazovke obálka a niet čo otvoriť.
    if (getChar().id) TARGETS[name]?.(options);
};

export const initLaunch = () => {
    if (isNativePlatform) {
        CapacitorApp.addListener('appUrlOpen', ({ url }) => open(String(url || '').split('://')[1]?.replace(/\/.*$/, '')));
        return;
    }
    const target = new URLSearchParams(location.search).get('otevrit');
    if (!target) return;
    history.replaceState(null, '', location.pathname + location.hash);
    open(target, { instant: true });
};
