/* Postavy: otvorená postava, uloženie do zariadenia a krok späť.
   Zápis ide po krátkej pauze (rýchle ťukanie, písanie), hneď pri odchode
   z appky, pred prepnutím, zmazaním, exportom a importom. */
import { createStore, useStore } from './store.js';
import { finishCharacter, normalizeCharacter, createDefaultCharacter } from './characterModel.js';
import { chronicleKey, deleteChronicle, flushChronicle, openChronicle, reloadChronicle, setChronicleClock, writeChronicle } from './chronicle.js';
import { dismissToast, toast } from './ui.js';
import { SCHEMA_VERSION } from '../utils/gear.js';

const CHARACTERS_KEY = 'fl_characters';
const LAST_CHAR_KEY = 'fl_last_char_id';
const LEGACY_BACKUP_KEY = 'fl_characters_backup_v1';
const SAVE_DELAY = 400;
const HISTORY = 60;
const MERGE_WINDOW = 900;

const store = createStore({ loaded: false, char: createDefaultCharacter(), saved: {}, saving: false, past: [] });
const deletedIds = new Set();
let timer = null;
let pending = null;
let run = null;

export const getChar = () => store.get().char;
setChronicleClock(() => {
    const { day, timeOfDay } = store.get().char;
    return { day: Number(day) || 1, quarter: Number(timeOfDay) || 0 };
});
export const getSaved = () => store.get().saved;
export const useChar = (selector) => useStore(store, state => (selector ? selector(state.char) : state.char));
export const useCharacters = (selector) => useStore(store, selector);

const normalizeAll = (list) => Object.fromEntries(Object.entries(list).map(([id, entry]) => [id, normalizeCharacter(entry)]));
const newest = (saved) => Object.values(saved).sort((a, b) => (Number(b.lastSaved) || 0) - (Number(a.lastSaved) || 0))[0] || null;

const setLast = (id) => {
    try {
        if (id) localStorage.setItem(LAST_CHAR_KEY, id);
        else localStorage.removeItem(LAST_CHAR_KEY);
    } catch { /* posledná postava je len pohodlie pri ďalšom štarte */ }
};

const persist = (saved, lastId) => {
    store.set(state => ({ ...state, saved, saving: false }));
    try {
        localStorage.setItem(CHARACTERS_KEY, JSON.stringify(saved));
        if (lastId) setLast(lastId);
    } catch (error) {
        console.error('Uloženie postáv zlyhalo', error);
        toast('Uložení selhalo – v úložišti zařízení není místo?', 'error');
    }
};

export const flushSave = () => {
    clearTimeout(timer);
    timer = null;
    flushChronicle();
    if (!pending) return store.get().saved;
    const char = pending;
    pending = null;
    if (deletedIds.has(char.id)) {
        store.set(state => ({ ...state, saving: false }));
        return store.get().saved;
    }
    persist({ ...store.get().saved, [char.id]: { ...char, lastSaved: Date.now() } }, char.id);
    return store.get().saved;
};

const scheduleSave = (char) => {
    if (!char.id || deletedIds.has(char.id)) return;
    pending = char;
    if (!store.get().saving) store.set(state => ({ ...state, saving: true }));
    clearTimeout(timer);
    timer = setTimeout(flushSave, SAVE_DELAY);
};

/* Pred prvou migráciou odložíme pôvodné dáta (dajú sa stiahnuť v Postavách).
   Plné úložisko nesmie zabrániť tomu, aby sa denník otvoril. */
const keepLegacy = (raw) => {
    try {
        if (!localStorage.getItem(LEGACY_BACKUP_KEY)) localStorage.setItem(LEGACY_BACKUP_KEY, raw);
    } catch (error) {
        console.warn('Pôvodné dáta sa nepodarilo odložiť', error);
    }
};

export const loadCharacters = () => {
    let raw = null;
    try {
        raw = localStorage.getItem(CHARACTERS_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (Object.values(parsed).some(entry => !(Number(entry?.schemaVersion) >= SCHEMA_VERSION))) keepLegacy(raw);
            const saved = normalizeAll(parsed);
            const char = saved[localStorage.getItem(LAST_CHAR_KEY)] || newest(saved);
            store.set(state => ({ ...state, saved, char: char || state.char, loaded: true }));
            openChronicle(char?.id || null);
            return;
        }
    } catch (error) {
        console.error('Načítanie postáv zlyhalo', error);
        toast('Postavy se nepodařilo načíst z paměti.', 'error');
    }
    store.set(state => ({ ...state, loaded: true }));
};

/* Denník otvorený v druhom okne: jeho zápis prevezmeme, inak by ho ďalšia
   zmena v tomto okne prepísala starým stavom. */
export const followOtherWindows = () => window.addEventListener('storage', ({ key, newValue }) => {
    const { char } = store.get();
    if (key === chronicleKey(char.id)) reloadChronicle();
    if (key !== CHARACTERS_KEY || !newValue) return;
    let saved = null;
    try {
        saved = normalizeAll(JSON.parse(newValue));
    } catch {
        return;
    }
    // Rozpísaná zmena má prednosť – o chvíľu sa uloží aj s prevzatým zvyškom.
    const next = pending || saved[char.id] || (char.id && newest(saved)) || createDefaultCharacter();
    store.set(state => ({ ...state, saved, char: next, past: pending ? state.past : [] }));
    openChronicle(next.id || null);
});

/* Jedno ťuknutie často zmení postavu viackrát (útok minie akciu, talent aj jed).
   Čo sa stane v jednom behu, to sa aj naraz vráti. */
const currentRun = () => {
    if (!run) {
        run = {};
        setTimeout(() => { run = null; }, 0);
    }
    return run;
};

/* Zmena postavy. `label` = popis kroku pre „Vrátit“; rýchle zmeny s rovnakým
   `merge` sa spoja do jedného kroku (písanie, ťukanie na +). */
export const updateChar = (updater, { label = null, merge = null } = {}) => {
    const before = store.get().char;
    const next = typeof updater === 'function' ? updater(before) : updater;
    if (!next || next === before) return before;
    const char = finishCharacter(next);
    const tap = currentRun();
    store.set(state => {
        const last = state.past[state.past.length - 1];
        const joined = last && (last.run === tap || (merge && last.merge === merge && Date.now() - last.at < MERGE_WINDOW));
        const past = joined
            ? [...state.past.slice(0, -1), { ...last, label: last.label || label, at: Date.now(), run: tap }]
            : [...state.past, { char: before, label, merge, at: Date.now(), run: tap }].slice(-HISTORY);
        return { ...state, char, past };
    });
    scheduleSave(char);
    return char;
};

export const undo = () => {
    const { past } = store.get();
    const last = past[past.length - 1];
    if (!last) return null;
    store.set(state => ({ ...state, char: last.char, past: past.slice(0, -1) }));
    scheduleSave(last.char);
    return last;
};

const open = (char) => {
    // Správa s „Vrátit“ patrí postave, ktorú práve zatvárame.
    dismissToast();
    store.set(state => ({ ...state, char, past: [] }));
    openChronicle(char.id || null);
};

export const openCharacter = (id) => {
    const char = flushSave()[id];
    if (!char) return false;
    open(char);
    setLast(id);
    return true;
};

/* Pridá postavy (novú, importované). Kronika zo zálohy ide na svoje miesto. */
export const addCharacters = (list) => {
    const saved = { ...flushSave() };
    const added = list.map(({ chronicle, ...data }, index) => {
        let id = data.id || `${Date.now()}`;
        if (saved[id] || deletedIds.has(id)) id = `${Date.now()}${index}`;
        const char = { ...normalizeCharacter(data), id, lastSaved: Date.now() };
        if (Array.isArray(chronicle)) writeChronicle(id, chronicle);
        saved[id] = char;
        return char;
    });
    const [first] = added;
    persist(saved, first?.id);
    if (first) open(first);
    return added;
};
export const addCharacter = (data) => addCharacters([data])[0];

export const removeCharacter = (id) => {
    const saved = { ...flushSave() };
    delete saved[id];
    deletedIds.add(id);
    deleteChronicle(id);
    const isCurrent = store.get().char.id === id;
    const next = isCurrent ? newest(saved) : null;
    persist(saved, next?.id);
    if (isCurrent) {
        if (!next) setLast(null);
        open(next || createDefaultCharacter());
    }
    return next;
};

/* Obnova celej zálohy: terajšie postavy zmiznú a nastúpia tie zo zálohy. */
export const replaceAllCharacters = (list) => {
    // Čakajúca zmena by inak po importe prepísala obnovené dáta a kronika
    // otvorenej postavy tú zo zálohy.
    flushSave();
    openChronicle(null);
    Object.keys(store.get().saved).forEach(deleteChronicle);
    store.set(state => ({ ...state, saved: {} }));
    return addCharacters(list).length;
};
