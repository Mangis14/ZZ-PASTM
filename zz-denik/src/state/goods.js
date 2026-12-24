/* Obchod: ako si hráč prezerá zboží (pamätá sa) a čo má v košíku. */
import { DEFAULT_BROWSE_STATE, normalizeBrowseState } from '../goods/goodsFormat.js';
import { EMPTY_FILTERS } from '../goods/browse.js';
import { usedByDefault } from '../goods/effects.js';
import { priceToCopper } from '../utils/money.js';
import { createStore, useStore } from './store.js';

const KEY = 'fl_goods_browse_state';

const load = () => {
    try {
        return normalizeBrowseState(JSON.parse(localStorage.getItem(KEY) || 'null'));
    } catch {
        return { ...DEFAULT_BROWSE_STATE };
    }
};
const browse = createStore(load());
let timer = null;

export const useBrowse = (selector) => useStore(browse, selector);
export const setBrowse = (patch) => {
    browse.set(state => ({ ...state, ...(typeof patch === 'function' ? patch(state) : patch) }));
    clearTimeout(timer);
    timer = setTimeout(() => {
        try {
            localStorage.setItem(KEY, JSON.stringify(browse.get()));
        } catch {
            // Prehliadanie je len pohodlie.
        }
    }, 300);
};
export const clearFilters = () => setBrowse(EMPTY_FILTERS);
/* Od talentu rovno k receptom, ktoré sa s ním dajú vyrobiť. */
export const browseRecipes = (talent) => setBrowse({ ...DEFAULT_BROWSE_STATE, talentFilter: [talent] });

const cart = createStore([]);
export const useCart = (selector) => useStore(cart, selector);
export const addToCart = (item) => cart.set(lines => (lines.some(line => line.item === item)
    ? lines.map(line => (line.item === item ? { ...line, qty: line.qty + 1 } : line))
    : [...lines, { item, qty: 1, use: usedByDefault(item) }]));
export const setCartLine = (item, patch) => cart.set(lines => lines
    .map(line => (line.item === item ? { ...line, ...patch } : line))
    .filter(line => line.qty > 0));
/* Zľava zaplatená Vůlí platí pre tento nákup a postavu, ktorá ju vyjednala. */
const deal = createStore(null);
export const useDeal = (charId) => useStore(deal, state => (state && state.charId === charId ? state.spent : null));
export const setDeal = (charId, spent) => deal.set({ charId, spent });

export const clearCart = () => { cart.set([]); deal.set(null); };
export const cartTotal = (lines) => lines.reduce((sum, { item, qty }) => sum + priceToCopper(item.price) * qty, 0);
