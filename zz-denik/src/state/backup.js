/* Zálohy postáv. Tvar je rovnaký ako v starších verziách (jedna postava, alebo
   mapa id → postava), navyše si postava nesie svoju kroniku. */
import { readChronicle } from './chronicle.js';
import { flushSave } from './characters.js';

const LAST_KEY = 'fl_last_backup';
const LEGACY_KEY = 'fl_characters_backup_v1';
const day = () => new Date().toISOString().slice(0, 10);
const slug = (name) => String(name || 'bezejmenny').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'postava';

const withChronicle = (char) => {
    const chronicle = readChronicle(char.id);
    return chronicle.length ? { ...char, chronicle } : char;
};

export const exportOne = (id) => {
    const char = flushSave()[id];
    return { name: `zz_${slug(char?.name)}_${day()}.json`, text: JSON.stringify(withChronicle(char), null, 1) };
};
export const exportAll = () => {
    const saved = flushSave();
    return {
        name: `zz_vsechny_postavy_${day()}.json`,
        text: JSON.stringify(Object.fromEntries(Object.entries(saved).map(([id, char]) => [id, withChronicle(char)])), null, 1)
    };
};
export const legacyBackup = () => {
    try {
        return localStorage.getItem(LEGACY_KEY);
    } catch {
        return null;
    }
};

export const lastBackup = () => {
    try {
        return Number(localStorage.getItem(LAST_KEY)) || 0;
    } catch {
        return 0;
    }
};
export const markBackup = () => {
    try {
        localStorage.setItem(LAST_KEY, String(Date.now()));
    } catch { /* dátum zálohy je len pripomienka */ }
};

const isCharacter = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value)
    && (typeof value.name === 'string' || typeof value.attributes === 'object');

/* Rozpozná, čo hráč vložil. Vráti { characters } alebo { error }. */
export const readBackup = (text) => {
    let data = null;
    try {
        data = JSON.parse(String(text || '').trim());
    } catch {
        return { error: 'Tohle není záloha deníku – text je poškozený nebo neúplný.' };
    }
    if (isCharacter(data)) return { characters: [data] };
    const list = (Array.isArray(data) ? data : Object.values(data || {})).filter(isCharacter);
    return list.length ? { characters: list } : { error: 'V záloze není žádná postava.' };
};
