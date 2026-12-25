/* Čo z postavy uvidí niekto iný. Rovnaká funkcia beží na serveri (cudzím sa
   skryté veci vôbec nepošlú) aj v appke (ukážka „jak mě vidí ostatní“). */
import { emptyItem, isEmptyItem } from '../utils/gear.js';

/* Kto vidí jednu vec alebo časť denníka: všetci, len Vypravěč, len vlastník. */
export const SEEN = [
    { id: 'all', label: 'Všichni' },
    { id: 'dm', label: 'Vypravěč' },
    { id: 'me', label: 'Jen já' }
];
/* Neznáma hodnota je radšej tajná. */
export const seenOf = (item) => (item?.seen === undefined || item.seen === 'all' ? 'all' : item.seen === 'dm' ? 'dm' : 'me');
export const isHidden = (item) => seenOf(item) !== 'all';
/* Čo vznikne zo skrytej veci (účinok lektvaru, jed na zbrani), je skryté rovnako; z
   viacerých platí tá najtajnejšia. Vráti pole do nového zápisu, alebo nič. */
export const seenLike = (...items) => {
    const seen = ['me', 'dm'].find(level => items.some(item => seenOf(item) === level));
    return seen ? { seen } : {};
};

/* Časti denníka, ktoré sa dajú skryť celé, a komu sa ukazujú, kým to hráč nezmení. */
export const PRIVATE_PARTS = [
    { id: 'pack', label: 'Celý batoh', fields: [], seen: 'all' },
    { id: 'money', label: 'Mince', fields: ['money'], seen: 'all' },
    { id: 'darkSecret', label: 'Temné tajemství', fields: ['darkSecret'], seen: 'dm' },
    { id: 'relationships', label: 'Vztahy k družině', fields: ['relationships'], seen: 'dm' },
    { id: 'notes', label: 'Poznámky', fields: ['notes'], seen: 'me' }
];
export const partSeen = (char, id) => {
    const chosen = char?.privacy?.[id];
    return chosen === undefined ? PRIVATE_PARTS.find(part => part.id === id).seen : seenOf({ seen: chosen });
};

const reaches = (seen, viewer) => seen === 'all' || (seen === 'dm' && viewer === 'dm');

/* Biely zoznam: nové pole denníka ostane doma, kým ho sem niekto nedopíše. */
const OPEN_FIELDS = [
    'name', 'kin', 'profession', 'age', 'ageGroup', 'god', 'reputation', 'pride', 'appearance',
    'attributes', 'conditions', 'skills', 'talents', 'spells', 'consumables', 'experience', 'willpower', 'carryBonus',
    'day', 'timeOfDay', 'journey', 'criticalInjuries', 'afflictions', 'schemaVersion'
];

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

/* Vec pre cudzie oči; skrytá sa vráti ako null. Vypravěč vidí, že je pred
   družinou skrytá, aby ju neprezradil. */
const shown = (item, viewer) => {
    if (!isObject(item) || isEmptyItem(item) || !reaches(seenOf(item), viewer)) return null;
    const { seen, ...rest } = item;
    return viewer === 'dm' && seenOf(item) === 'dm' ? { ...rest, seen: 'dm' } : rest;
};
const shownList = (list, viewer) => (Array.isArray(list) ? list.map(item => shown(item, viewer)).filter(Boolean) : []);
/* Prázdny slot pre oči cudzích: s pevným id, aby sa podľa neho nedalo spoznať,
   že tam niečo skryté je. */
const slot = (kind, id = `slot-${kind}`) => ({ ...emptyItem(kind), id });

/* `viewer`: 'player' (spoluhráč) alebo 'dm' (Vypravěč). */
export const viewFor = (char, viewer) => {
    const open = (id) => reaches(partSeen(char, id), viewer);
    const view = {};
    [...OPEN_FIELDS, ...PRIVATE_PARTS.filter(({ id }) => open(id)).flatMap(({ fields }) => fields)]
        .forEach(field => { if (char[field] !== undefined) view[field] = char[field]; });
    // Účinky sa volajú podľa veci, z ktorej vznikli, preto len pre Vypravěče a tie „jen já“ ani preňho.
    if (viewer === 'dm') view.effects = (Array.isArray(char.effects) ? char.effects : []).filter(effect => reaches(seenOf(effect), viewer));
    view.weapons = (Array.isArray(char.weapons) ? char.weapons : []).map((item, index) => shown(item, viewer) || slot('weapon', `slot-weapon-${index}`));
    ['armor', 'helmet', 'shield'].forEach(kind => { view[kind] = shown(char[kind], viewer) || slot(kind); });
    view.inventory = open('pack') ? shownList(char.inventory, viewer) : [];
    view.mounts = (Array.isArray(char.mounts) ? char.mounts : []).filter(isObject)
        .map(mount => ({ ...mount, inventory: open('pack') ? shownList(mount.inventory, viewer) : [] }));
    // Z čtvrtdňa stačí vedieť, čo práve robí.
    view.quarter = { activity: char.quarter?.activity ?? null };
    // Pri celej skrytej časti je lepšie povedať „nechává si pro sebe“ než „nic nemá“.
    view.closed = ['pack', 'money'].filter(id => !open(id));
    // Vypravěč vie, čo pred družinou neprezradiť.
    if (viewer === 'dm') view.secret = PRIVATE_PARTS.filter(({ id }) => partSeen(char, id) === 'dm').map(({ id }) => id);
    return view;
};
