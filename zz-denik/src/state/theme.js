/* Téma: pergamen, noc u ohně, alebo podľa zariadenia. */
import { createStore, useStore } from './store.js';

const KEY = 'fl_theme';
const META = { light: '#1c1610', dark: '#0a0907' };
const system = () => window.matchMedia?.('(prefers-color-scheme: dark)');

const read = () => {
    try {
        const stored = localStorage.getItem(KEY);
        return ['light', 'dark'].includes(stored) ? stored : 'system';
    } catch {
        return 'system';
    }
};
const store = createStore({ choice: read(), dark: document.documentElement.classList.contains('dark') });

const apply = () => {
    const { choice } = store.get();
    const dark = choice === 'system' ? Boolean(system()?.matches) : choice === 'dark';
    document.documentElement.classList.toggle('dark', dark);
    // Hlavička je vždy čierny blok, preto lišta zostáva tmavá aj na pergamene.
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? META.dark : META.light);
    store.set(state => ({ ...state, dark }));
};
system()?.addEventListener?.('change', apply);
apply();

export const setTheme = (choice) => {
    try {
        if (choice === 'system') localStorage.removeItem(KEY);
        else localStorage.setItem(KEY, choice);
    } catch { /* téma platí do zatvorenia */ }
    store.set(state => ({ ...state, choice }));
    apply();
};
export const useTheme = () => useStore(store);
