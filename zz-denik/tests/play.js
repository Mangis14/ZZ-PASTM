/* Hra bez obrazovky: postava v náhrade úložiska, listy z ui.js a hody, ktorým
   výsledok určí test. Čas stojí, kým ho test neposunie. */
import { mock } from 'node:test';
import { makeChar } from './helpers.js';

const memory = new Map();
Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
        getItem: (key) => memory.get(key) ?? null,
        setItem: (key, value) => { memory.set(key, String(value)); },
        removeItem: (key) => memory.delete(key)
    }
});
globalThis.window = new EventTarget();
mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_700_000_000_000 });

const { addCharacter, getChar, loadCharacters } = await import('../src/state/characters.js');
const { closeLayer, dismissToast, getUi } = await import('../src/state/ui.js');
const { onConfirm } = await import('../src/state/confirm.js');
loadCharacters();

export const wait = (ms = 1000) => mock.timers.tick(ms);
export const char = getChar;
export const layers = () => getUi().layers.map(({ type }) => type);
export const top = () => getUi().layers.at(-1);
export const message = () => getUi().toast;

/* Nová postava na čistom stole. */
let count = 0;
export const play = (extra = {}) => {
    wait();
    getUi().layers.forEach(({ id }) => closeLayer(id));
    dismissToast();
    count += 1;
    addCharacter(makeChar({ id: `hrac-${count}`, name: 'Hráč', ...extra }));
    return getChar();
};

/* Otvorený hod dopadne podľa testu; vráti, čo sa hádzalo. */
export const roll = async (successes, info = {}) => {
    const { id, type, props } = getUi().layers.at(-1) || {};
    if (type !== 'roll') throw new Error(`Čaká sa hod, otvorené je: ${type || 'nič'}`);
    closeLayer(id);
    await props.onResolve?.(successes, info);
    wait();
    return props.request;
};
/* Čo hráč odpovie na otázku „opravdu?“. */
export const answer = (value) => onConfirm(({ resolve }) => resolve(value));
