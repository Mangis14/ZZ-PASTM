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
const CLOSED = '-'; // miesto id poslednej postavy: Vypravěč si žiadnu neotvoril
const SAVE_DELAY = 400;
const HISTORY = 60;
const MERGE_WINDOW = 900;

const store = createStore({ loaded: false, char: createDefaultCharacter(), saved: {}, saving: false, past: [] });
const deletedIds = new Set();
const watchers = new Set();
let timer = null;
let pending = null;
let origin = null; // uložená podoba, z ktorej rozpísaná zmena vychádza
let run = null;

export const getChar = () => store.get().char;
export const clockNow = () => {
    const { day, timeOfDay } = store.get().char;
    return { day: Number(day) || 1, quarter: Number(timeOfDay) || 0 };
};
setChronicleClock(clockNow);
export const getSaved = () => store.get().saved;
export const useChar = (selector) => useStore(store, state => (selector ? selector(state.char) : state.char));
export const useCharacters = (selector) => useStore(store, selector);
/* Je otvorená nejaká postava? Vypravěč žiadnu mať nemusí. */
export const useHasChar = () => useChar(char => Boolean(char.id));

const normalizeAll = (list) => Object.fromEntries(Object.entries(list).map(([id, entry]) => [id, normalizeCharacter(entry)]));
const newest = (saved) => Object.values(saved).sort((a, b) => (Number(b.lastSaved) || 0) - (Number(a.lastSaved) || 0))[0] || null;

const setLast = (id) => {
    try {
        if (id) localStorage.setItem(LAST_CHAR_KEY, id);
        else localStorage.removeItem(LAST_CHAR_KEY);
    } catch { /* posledná postava je len pohodlie pri ďalšom štarte */ }
};

/* Kto chce vedieť, že sa postavy uložili (družina ich pošle ostatným). Dostane
   `false`, keď sa do zariadenia nezmestili, a pri zmene, ktorú spravil hráč v otvorenej
   postave, aj { before, after }. Zápis zvonku (družina, záloha, kópia) úpravou nie je. */
export const onSaved = (listener) => {
    watchers.add(listener);
    return () => watchers.delete(listener);
};

/* Kto chce vedieť, že sa otvorila iná postava (družina jej doženie čas). */
const readers = new Set();
export const onOpened = (listener) => {
    readers.add(listener);
    return () => readers.delete(listener);
};

const persist = (saved, lastId, edit = null) => {
    store.set(state => ({ ...state, saved, saving: false }));
    let stored = true;
    try {
        localStorage.setItem(CHARACTERS_KEY, JSON.stringify(saved));
        if (lastId) setLast(lastId);
    } catch (error) {
        stored = false;
        console.error('Uloženie postáv zlyhalo', error);
        toast('Uložení selhalo – v úložišti zařízení není místo?', 'error');
    }
    watchers.forEach(listener => listener(stored, edit));
};

export const flushSave = () => {
    clearTimeout(timer);
    timer = null;
    flushChronicle();
    if (!pending) return store.get().saved;
    const char = { ...pending, lastSaved: Date.now() };
    const before = origin;
    pending = null;
    origin = null;
    if (deletedIds.has(char.id)) {
        store.set(state => ({ ...state, saving: false }));
        return store.get().saved;
    }
    persist({ ...store.get().saved, [char.id]: char }, char.id, { before, after: char });
    return store.get().saved;
};

const scheduleSave = (char) => {
    if (!char.id || deletedIds.has(char.id)) return;
    if (!pending) origin = store.get().saved[char.id] || null;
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
            const last = localStorage.getItem(LAST_CHAR_KEY);
            const char = last === CLOSED ? null : saved[last] || newest(saved);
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

/* Krok, ktorý sa nedá vrátiť len v postave (posunutý čas celej družiny).
   `back` ho vráti sám. */
export const rememberStep = (label, back) => store.set(state => ({
    ...state, past: [...state.past, { char: state.char, label, back, merge: null, at: Date.now(), run: null }].slice(-HISTORY)
}));

export const undo = () => {
    const { past } = store.get();
    const last = past[past.length - 1];
    if (!last) return null;
    if (last.back) {
        store.set(state => ({ ...state, past: past.slice(0, -1) }));
        last.back();
        return last;
    }
    store.set(state => ({ ...state, char: last.char, past: past.slice(0, -1) }));
    scheduleSave(last.char);
    return last;
};

/* História po zmene zvonka, od najnovšieho kroku. `past` dostane postavu pred krokom
   a po ňom; keď vráti `null`, ten krok ani staršie sa už vrátiť nedajú. */
const rewritePast = (steps, id, past, char) => {
    const kept = [];
    for (let index = steps.length - 1; index >= 0; index -= 1) {
        const before = past(steps[index].char, steps[index + 1]?.char || char);
        if (!before) break;
        kept.unshift({ ...steps[index], char: finishCharacter({ ...before, id }) });
    }
    return kept;
};

/* Zmena zvonka: od spoluhráča, z druhého zariadenia alebo spoločný čas. Nie je to
   krok na vrátenie. `past` ňou prevedie aj históriu, aby ju krok späť neprepísal;
   `null` históriu uzavrie (vstup do družiny a odchod z nej sa krokom späť nevracia). */
export const rewriteCharacter = (id, change, past = change) => {
    const saved = flushSave();
    if (!saved[id]) return null;
    const next = finishCharacter({ ...change(saved[id]), id, lastSaved: Date.now() });
    store.set(state => (state.char.id === id ? { ...state, char: next, past: past ? rewritePast(state.past, id, past, state.char) : [] } : state));
    persist({ ...saved, [id]: next });
    // Pri uložení ju mohla doplniť družina.
    return store.get().saved[id];
};

const open = (char) => {
    // Správa s „Vrátit“ patrí postave, ktorú práve zatvárame.
    dismissToast();
    store.set(state => ({ ...state, char, past: [] }));
    openChronicle(char.id || null);
    readers.forEach(listener => listener(char));
};

export const openCharacter = (id) => {
    const char = flushSave()[id];
    if (!char) return false;
    open(char);
    setLast(id);
    return true;
};

/* Denník bez postavy: Vypravěč vidí družinu, jeho postavy ostanú uložené. */
export const closeCharacter = () => {
    flushSave();
    setLast(CLOSED);
    open(createDefaultCharacter());
};
/* Naspäť k naposledy uloženej postave, keď ju nikto neotvoril. */
export const reopenCharacter = () => {
    const last = store.get().char.id ? null : newest(store.get().saved);
    if (last) openCharacter(last.id);
};

/* Pridá postavy (novú, importované). Kronika zo zálohy ide na svoje miesto. */
export const addCharacters = (list) => {
    const saved = { ...flushSave() };
    const added = list.map(({ chronicle, ...data }, index) => {
        let id = data.id || `${Date.now()}`;
        // Id je aj meno listu na serveri družiny, preto len bezpečné znaky.
        if (saved[id] || deletedIds.has(id) || !/^[\w.-]{1,64}$/.test(id)) id = `${Date.now()}${index}`;
        const char = { ...normalizeCharacter(data), id, lastSaved: Date.now() };
        if (Array.isArray(chronicle)) writeChronicle(id, chronicle);
        saved[id] = char;
        return char;
    });
    persist(saved, added[0]?.id);
    const fresh = added.map(({ id }) => store.get().saved[id]);
    if (fresh.length > 0) open(fresh[0]);
    return fresh;
};
export const addCharacter = (data) => addCharacters([data])[0];

/* Moja postava z družiny, ktorú toto zariadenie ešte nemalo. Otvorí sa, len keď
   tu žiadna iná nie je. */
export const insertCharacter = (id, data) => {
    deletedIds.delete(id);
    const saved = flushSave();
    const char = { ...normalizeCharacter(data), id, lastSaved: Date.now() };
    const first = !store.get().char.id;
    persist({ ...saved, [id]: char }, first ? id : undefined);
    const fresh = store.get().saved[id];
    if (first) open(fresh);
    return fresh;
};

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
        open(store.get().saved[next?.id] || createDefaultCharacter());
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
