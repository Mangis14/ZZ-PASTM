/* Spájanie zmien v družine. Každý dokument má posledné znenie zo servera (`base`),
   moje rozpracované (`mine`) a nové zo servera (`theirs`). Z tých troch sa dá vždy
   povedať, čo som zmenil ja a čo niekto iný. Čisté funkcie pre appku aj server;
   čo platí pre ktorý dokument, je v documents.js. */
import { moneyToCopper, settlePurse } from '../utils/money.js';

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
/* Názvy, ktoré by v JavaScripte prepísali predka objektu. */
const FORBIDDEN = new Set(['__proto__', 'constructor', 'prototype']);
/* Object.hasOwn staršie telefóny nepoznajú. */
export const owns = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const keysOf = (object) => Object.keys(object).filter(key => object[key] !== undefined && !FORBIDDEN.has(key));

/* Rovnosť podľa obsahu; chýbajúca hodnota a `undefined` je to isté, lebo cez
   sieť `undefined` neprejde. */
export const same = (a, b) => {
    if (Object.is(a, b)) return true;
    if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return false;
    if (Array.isArray(a) || Array.isArray(b)) {
        return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((value, index) => same(value, b[index]));
    }
    const keys = keysOf(a);
    return keys.length === keysOf(b).length && keys.every(key => same(a[key], b[key]));
};

/* Čo sa medzi dvoma zneniami zmenilo, po celých poliach. Bez zmeny vráti null. */
export const diff = (before, after) => {
    const set = {};
    keysOf(after).forEach(key => { if (!same(before[key], after[key])) set[key] = after[key]; });
    const drop = keysOf(before).filter(key => after[key] === undefined);
    if (Object.keys(set).length === 0 && drop.length === 0) return null;
    return drop.length ? { set, drop } : { set };
};

export const patch = (document, { set, drop }) => {
    const next = { ...document };
    if (isObject(set)) keysOf(set).forEach(key => { next[key] = set[key]; });
    if (Array.isArray(drop)) drop.forEach(key => { delete next[key]; });
    return next;
};

/* Zoznam vecí, z ktorých každá má vlastné id (batoh, úkoly, zranenia…). */
const isKeyed = (list) => Array.isArray(list) && list.every(item => isObject(item) && item.id !== undefined && item.id !== null)
    && new Set(list.map(item => item.id)).size === list.length;

const mergeKeyed = (base, mine, theirs, prefer) => {
    const index = (list) => new Map(list.map(item => [item.id, item]));
    const before = index(Array.isArray(base) && isKeyed(base) ? base : []);
    const left = index(mine);
    const right = index(theirs);
    const pick = (id) => merge(before.get(id), left.get(id), right.get(id), prefer);
    // Poradie nechávam svoje, cudzie prírastky idú na koniec.
    return [
        ...mine.map(({ id }) => pick(id)),
        ...theirs.filter(({ id }) => !left.has(id)).map(({ id }) => pick(id))
    ].filter(item => item !== undefined);
};

/* Zoznam s pevnými miestami (zbrane): rozhoduje poradie, nie id. */
const mergeSlots = (base, mine, theirs, prefer) => (
    Array.from({ length: Math.max(mine.length, theirs.length) }, (_, index) => merge(base?.[index], mine[index], theirs[index], prefer))
);

/* Peniaze a zásoby sa sčítajú: ja som míňal, mne niekto dal, pravdu máme obaja. */
export const addUp = (base, mine, theirs) => Math.max(0, (Number(theirs) || 0) + (Number(mine) || 0) - (Number(base) || 0));
const mergePurse = (base, mine, theirs) => {
    const { ok, money } = settlePurse(theirs, moneyToCopper(mine) - moneyToCopper(base || {}));
    return ok ? money : { ...theirs, gold: 0, silver: 0, copper: 0 };
};
export const mergeStores = (base, mine, theirs) => Object.fromEntries([...new Set([...keysOf(mine), ...keysOf(theirs)])]
    .map(id => [id, addUp(base?.[id], mine[id], theirs[id])]).filter(([, amount]) => amount > 0));

/* Dlhý text: k svojmu zneniu pridám riadky, ktoré medzitým pribudli inde. */
const mergeText = (base, mine, theirs) => {
    const known = new Set([...String(base || '').split('\n'), ...mine.split('\n')]);
    return [...(mine ? [mine] : []), ...theirs.split('\n').filter(row => row.trim() && !known.has(row))].join('\n');
};

const isText = (value) => typeof value === 'string';
const SPECIAL = {
    weapons: { fits: Array.isArray, join: mergeSlots },
    money: { fits: isObject, join: mergePurse },
    stores: { fits: isObject, join: mergeStores },
    treasury: { fits: Number.isFinite, join: addUp },
    notes: { fits: isText, join: mergeText },
    text: { fits: isText, join: mergeText }
};

const mergeField = (key, base, mine, theirs, prefer) => {
    const special = owns(SPECIAL, key) && SPECIAL[key];
    if (!special || !special.fits(mine) || !special.fits(theirs) || same(mine, theirs) || same(base, mine) || same(base, theirs)) return merge(base, mine, theirs, prefer);
    return special.join(base, mine, theirs, prefer);
};

/* Zlúčenie troch znení. Kde sme rovnaké miesto zmenili obaja, platí `prefer`:
   'mine' (kto píše neskôr) alebo 'theirs' (rozhodol prvý). */
export const merge = (base, mine, theirs, prefer = 'mine') => {
    if (same(mine, theirs)) return mine;
    if (same(base, mine)) return theirs;
    if (same(base, theirs)) return mine;
    if (isObject(mine) && isObject(theirs)) {
        const before = isObject(base) ? base : {};
        const result = {};
        new Set([...keysOf(mine), ...keysOf(theirs)]).forEach(key => {
            const value = mergeField(key, before[key], mine[key], theirs[key], prefer);
            if (value !== undefined) result[key] = value;
        });
        return result;
    }
    if (isKeyed(mine) && isKeyed(theirs)) return mergeKeyed(base, mine, theirs, prefer);
    return prefer === 'mine' ? mine : theirs;
};
