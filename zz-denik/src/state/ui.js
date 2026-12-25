/* Čo je na obrazovke: stránka, vrstvy nad ňou (listy, dialógy) a správy. */
import { createStore, useStore } from './store.js';
import { playPage } from '../ui/sound.js';
import { reducedMotion } from '../utils/motion.js';

export const PAGES = ['sheet', 'fight', 'journey', 'books'];
/* Poradie listov v denníku: karta družiny leží pred postavou. */
const ORDER = ['party', ...PAGES];
const PAGE_OF = { stronghold: 'books', zbozi: 'books', talents: 'books', spells: 'books', weather: 'books', rules: 'books', chronicle: 'books', characters: 'books', settings: 'books' };
export const rootOf = (view) => PAGE_OF[view] || view;

const store = createStore({ view: 'sheet', layers: [], toast: null });
let toastTimer = null;
let toastAt = 0;
let sequence = 0;

export const useUi = (selector) => useStore(store, selector);
export const getUi = () => store.get();

/* Prepne stránku ako otočenie listu: data-turn povie CSS, z ktorej strany list
   pristane. `instant` = appka sa práve otvára a niet čo otáčať. */
export const navigate = (view, { instant = false } = {}) => {
    const { view: current } = store.get();
    if (view === current) {
        window.scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' });
        return;
    }
    const order = (name) => ORDER.indexOf(rootOf(name)) * 2 + (rootOf(name) === name ? 0 : 1);
    const turn = order(view) < order(current) ? 'back' : 'next';
    document.documentElement.dataset.turn = instant ? 'none' : turn;
    if (!instant) playPage();
    store.set(state => ({ ...state, view }));
    window.scrollTo(0, 0);
};

/* Vrstvy: `type` vyberie komponent v LayerHost, `props` mu sadnú na mieru. */
export const openLayer = (type, props = {}) => {
    sequence += 1;
    const layer = { id: sequence, type, props };
    // Stará správa patrí k tomu, čo hráč práve opustil – nová vrstva ju schová.
    const stale = performance.now() - toastAt > 400;
    if (stale) clearTimeout(toastTimer);
    store.set(state => ({ ...state, layers: [...state.layers, layer], toast: stale ? null : state.toast }));
    return layer.id;
};
export const closeLayer = (id) => {
    store.set(state => ({ ...state, layers: id === undefined ? state.layers.slice(0, -1) : state.layers.filter(layer => layer.id !== id) }));
};

export const dismissToast = () => {
    clearTimeout(toastTimer);
    store.set(state => ({ ...state, toast: null }));
};
export const toast = (message, type = 'success', action = null) => {
    clearTimeout(toastTimer);
    sequence += 1;
    toastAt = performance.now();
    store.set(state => ({ ...state, toast: { id: sequence, message, type, action } }));
    // S akciou (Vrátit) necháme viac času na reakciu.
    toastTimer = setTimeout(dismissToast, action ? 5500 : 3200);
};
