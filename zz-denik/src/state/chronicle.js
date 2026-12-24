/* Kronika: čo sa postave stalo (hody, zranenia, nákupy, dni). Ukladá sa zvlášť
   pre každú postavu, aby samotný denník ostal malý. */
import { createStore, useStore } from './store.js';

const LIMIT = 400;
export const chronicleKey = (id) => `fl_log_${id}`;
const store = createStore({ id: null, entries: [] });
let timer = null;
let clock = () => ({});

/* Postava povie, aký je deň a čtvrtden – kronika ich pripíše k záznamu. */
export const setChronicleClock = (provider) => { clock = provider; };

const persist = () => {
    clearTimeout(timer);
    timer = null;
    const { id, entries } = store.get();
    if (!id) return;
    try {
        localStorage.setItem(chronicleKey(id), JSON.stringify(entries));
    } catch {
        // Keď dôjde miesto, prednosť má postava; kronika sa skráti.
        try {
            localStorage.setItem(chronicleKey(id), JSON.stringify(entries.slice(0, 80)));
        } catch { /* bez miesta sa kronika neuloží */ }
    }
};

export const readChronicle = (id) => {
    try {
        const entries = JSON.parse(localStorage.getItem(chronicleKey(id)) || '[]');
        return Array.isArray(entries) ? entries : [];
    } catch {
        return [];
    }
};

/* Kronika z importovanej zálohy. */
export const writeChronicle = (id, entries) => {
    try {
        localStorage.setItem(chronicleKey(id), JSON.stringify(entries.slice(0, LIMIT)));
    } catch { /* postava je dôležitejšia než jej kronika */ }
};

export const openChronicle = (id) => {
    if (store.get().id === id) return;
    if (timer) persist();
    store.set({ id, entries: id ? readChronicle(id) : [] });
};

export const flushChronicle = () => { if (timer) persist(); };

/* Do kroniky zapísalo druhé okno; vlastný nezapísaný riadok má prednosť. */
export const reloadChronicle = () => {
    if (!timer) store.set(state => ({ ...state, entries: state.id ? readChronicle(state.id) : [] }));
};

/* kind: roll, damage, heal, supply, time, rest, magic, gear, learn, session, injury, note */
export const logEvent = (kind, text, extra = {}) => {
    const { id } = store.get();
    if (!id || !text) return null;
    const entry = { id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, at: Date.now(), ...clock(), kind, text, ...extra };
    store.set(state => ({ ...state, entries: [entry, ...state.entries].slice(0, LIMIT) }));
    clearTimeout(timer);
    timer = setTimeout(persist, 700);
    return entry;
};

/* Rýchle ťukanie na +/− sa zapíše ako jeden riadok so súčtom. */
export const logTally = (kind, key, delta, describe) => {
    const { entries } = store.get();
    const last = entries[0];
    if (last?.key === key && Date.now() - last.at < 6000) {
        const total = (last.total || 0) + delta;
        store.set(state => ({
            ...state,
            entries: total === 0
                ? state.entries.slice(1)
                : [{ ...last, at: Date.now(), total, text: describe(total) }, ...state.entries.slice(1)]
        }));
        clearTimeout(timer);
        timer = setTimeout(persist, 700);
        return;
    }
    logEvent(kind, describe(delta), { key, total: delta });
};

export const removeEvent = (entryId) => {
    store.set(state => ({ ...state, entries: state.entries.filter(entry => entry.id !== entryId) }));
    persist();
};

export const clearChronicle = () => {
    store.set(state => ({ ...state, entries: [] }));
    persist();
};

export const deleteChronicle = (id) => {
    try {
        localStorage.removeItem(chronicleKey(id));
    } catch { /* nič na zmazanie */ }
};

export const useChronicle = (selector = (state) => state.entries) => useStore(store, selector);
