/* Nastavenia appky (spoločné pre všetky postavy). */
import { HOUSE, setHouseRule } from '../rules/house.js';
import { createStore, useStore } from './store.js';

const KEY = 'fl_settings';

export const DEFAULT_SETTINGS = {
    sound: true,
    haptics: true,
    dice3d: true,
    shakeToRoll: true,
    quickRoll: false,
    keepAwake: true,
    trackDays: true,
    countSupplies: true,
    spellLimitByRank: true,
    ...HOUSE
};

const load = () => {
    try {
        return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
    } catch {
        return { ...DEFAULT_SETTINGS };
    }
};

const store = createStore(load());
Object.entries(store.get()).forEach(([key, value]) => setHouseRule(key, value));

export const getSettings = () => store.get();
export const useSettings = (selector) => useStore(store, selector);
export const setSetting = (key, value) => {
    setHouseRule(key, value);
    store.set(state => ({ ...state, [key]: value }));
    try {
        localStorage.setItem(KEY, JSON.stringify(store.get()));
    } catch {
        // Nastavenia sú pohodlie – bez úložiska platia do zatvorenia.
    }
};
