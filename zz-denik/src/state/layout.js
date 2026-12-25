/* Usporiadanie záložiek Denníka pre každú postavu. Kľúč je rovnaký ako pri
   pôvodných dlaždiciach, takže poradie, ktoré si hráč nastavil, prejde ďalej. */
import { createStore, useStore } from './store.js';

export const REGISTERS = [
    { id: 'gear', name: 'Výbava' },
    { id: 'supplies', name: 'Zásoby' },
    { id: 'talents', name: 'Talenty' },
    { id: 'spells', name: 'Kouzla' },
    { id: 'mounts', name: 'Zvířata' },
    { id: 'about', name: 'Postava' },
    { id: 'notes', name: 'Zápisky' }
];
const IDS = REGISTERS.map(register => register.id);
const FROM_TILE = { combat: 'gear', inventory: 'gear', resources: 'supplies', talents: 'talents', spells: 'spells', mounts: 'mounts', profile: 'about', notes: 'notes' };
const keyFor = (id) => `fl_sheet_layout_${id || 'draft'}`;

const complete = (order) => {
    const known = [...new Set(order)].filter(id => IDS.includes(id));
    return [...known, ...IDS.filter(id => !known.includes(id))];
};

const read = (id) => {
    let saved = null;
    try {
        saved = JSON.parse(localStorage.getItem(keyFor(id)) || 'null');
    } catch { /* poškodené rozloženie sa nahradí predvoleným */ }
    // Profil bol predtým prvý, lebo niesol meno – to je teraz v hlavičke.
    const tiles = (saved?.order || []).filter(tile => tile !== 'profile').map(tile => FROM_TILE[tile]).filter(Boolean);
    const order = complete(Array.isArray(saved?.registers) ? saved.registers : tiles.length ? [...tiles.filter(tile => tile !== 'notes'), 'about', 'notes'] : IDS);
    return { id: id || null, saved, order, hidden: Array.isArray(saved?.hidden) ? saved.hidden : [], active: order.includes(saved?.register) ? saved.register : order[0] };
};

const store = createStore({ id: undefined, saved: null, order: IDS, hidden: [], active: 'gear' });

const write = (patch) => {
    store.set(state => ({ ...state, ...patch }));
    const { id, saved, order, hidden, active } = store.get();
    try {
        localStorage.setItem(keyFor(id), JSON.stringify({ ...(saved || {}), registers: order, hidden, register: active }));
    } catch { /* bez miesta platí do zatvorenia */ }
};

export const openLayout = (id) => {
    if (store.get().id !== (id || null)) store.set(() => read(id));
};
export const useLayout = (selector) => useStore(store, selector);
export const setRegister = (active) => write({ active });
export const moveRegister = (id, delta) => {
    const order = [...store.get().order];
    const from = order.indexOf(id);
    const to = Math.max(0, Math.min(order.length - 1, from + delta));
    order.splice(to, 0, order.splice(from, 1)[0]);
    write({ order });
};
export const toggleRegister = (id) => {
    const { hidden } = store.get();
    write({ hidden: hidden.includes(id) ? hidden.filter(item => item !== id) : [...hidden, id] });
};
