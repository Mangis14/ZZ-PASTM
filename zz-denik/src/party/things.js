/* Veci postavy a truhly pri zlučovaní. Vec je tá istá, nech je kdekoľvek: pozná sa
   podľa id a miesto (batoh, ruka, zbroj, zviera) je len jej vlastnosť. Preto sa
   nestratí, nezdvojí ani nezmieša s inou, ktorú medzitým niekto položil na jej miesto. */
import { ARMOR_SLOTS, emptyItem, isEmptyItem, newItemId } from '../utils/gear.js';
import { itemQty } from '../utils/items.js';
import { merge } from './merge.js';

/* Polia, v ktorých sú veci. */
export const THING_FIELDS = ['inventory', 'weapons', ...ARMOR_SLOTS, 'mounts'];
const PACK = 'inventory';
const listOf = (value) => (Array.isArray(value) ? value : []);
const isThing = (item) => item !== null && typeof item === 'object';

/* Jedno znenie ako id → { item, place }. Prázdny slot nie je vec. Kde má vec id
   chýbajúce alebo spoločné s inou, sa podľa neho nedá zlučovať: vráti null. */
const indexOf = (body) => {
    const things = new Map();
    let clear = true;
    const put = (item, place) => {
        if (item.id === undefined || item.id === null || things.has(item.id)) clear = false;
        else things.set(item.id, { item, place });
    };
    const putSlot = (item, place) => { if (isThing(item) && !isEmptyItem(item)) put(item, place); };
    const putList = (list, place) => listOf(list).filter(isThing).forEach(item => put(item, place));
    putList(body?.inventory, PACK);
    listOf(body?.weapons).forEach((item, index) => putSlot(item, `weapons.${index}`));
    ARMOR_SLOTS.forEach(slot => putSlot(body?.[slot], slot));
    listOf(body?.mounts).forEach((mount, index) => putList(mount?.inventory, `mounts.${index}`));
    return clear ? things : null;
};

/* Kde vec skončí, keď ju presunul len jeden, a kde, keď obaja. */
const placeOf = (before, mine, theirs, prefer) => {
    if (mine.place === theirs.place || before?.place === theirs.place) return mine.place;
    if (before?.place === mine.place) return theirs.place;
    return prefer === 'mine' ? mine.place : theirs.place;
};

/* Jedna vec v troch zneniach; null = už nie je. `together` = aj rovnaký úbytok sú
   dva rôzne (truhla), inak je to tá istá zmena z dvoch zariadení. */
const settle = (before, mine, theirs, { prefer, together }) => {
    if (before && !(mine && theirs)) {
        // Preč u jedného je preč všade: predal ju, zjedol alebo dal ďalej. Ostane len to, čo k nej medzitým pribudlo.
        const rest = mine || theirs;
        const added = rest ? itemQty(rest.item) - itemQty(before.item) : 0;
        return added > 0 ? { ...rest, item: { ...rest.item, qty: added } } : null;
    }
    if (!mine || !theirs) return mine || theirs;
    const item = merge(before?.item, mine.item, theirs.item, prefer);
    const place = placeOf(before, mine, theirs, prefer);
    const [was, left, right] = [before || mine, mine, theirs].map(thing => itemQty(thing.item));
    if (!before || left === was || right === was || (left === right && !together)) return { item, place };
    // Ja som dva minul, mne niekto jeden pridal.
    const qty = left + right - was;
    return qty > 0 ? { item: { ...item, qty }, place } : null;
};

/* Zvieratá bez nákladu; nemajú id, rozhoduje poradie. */
const bare = (body) => listOf(body?.mounts).map(mount => { const { inventory: _load, ...rest } = mount || {}; return rest; });
const mergeHerd = (base, mine, theirs, prefer) => {
    const [before, left, right] = [base, mine, theirs].map(bare);
    if (before.length === left.length && left.length === right.length) return left.map((mount, index) => merge(before[index], mount, right[index], prefer));
    return merge(before, left, right, prefer);
};

/* Polia s vecami zlúčené z troch znení. Vráti null, keď sa veci podľa id zlúčiť nedajú. */
export const mergeThings = (base, mine, theirs, { prefer = 'mine', together = false } = {}) => {
    const [before, left, right] = [base, mine, theirs].map(indexOf);
    if (!before || !left || !right) return null;
    const herd = mergeHerd(base, mine, theirs, prefer);
    const lists = new Map([[PACK, []], ...herd.map((_, index) => [`mounts.${index}`, []])]);
    const slots = new Map();
    const spare = [];
    new Set([...left.keys(), ...right.keys()]).forEach(id => {
        const thing = settle(before.get(id), left.get(id), right.get(id), { prefer, together });
        if (!thing) return;
        const { item, place } = thing;
        // Náklad zvieraťa, ktoré už nemáme, ide do batohu.
        if (lists.has(place) || place.startsWith('mounts.')) { (lists.get(place) || lists.get(PACK)).push(item); return; }
        // Dve rôzne veci v jednej ruke: jedna ostane, druhá sa odloží.
        const rival = slots.get(place);
        const wins = !rival || (prefer === 'mine' ? left : right).get(id)?.place === place;
        if (rival) spare.push(wins ? rival : item);
        if (wins) slots.set(place, item);
    });
    slots.forEach((item, place) => {
        const more = itemQty(item) - 1;
        if (more < 1) return;
        slots.set(place, { ...item, qty: 1 });
        spare.push({ ...item, id: newItemId(), qty: more });
    });

    const has = (field) => mine[field] !== undefined || theirs[field] !== undefined;
    const slot = (place, kind, ...versions) => slots.get(place) || versions.find(item => isThing(item) && isEmptyItem(item)) || emptyItem(kind);
    const hands = Math.max(listOf(mine.weapons).length, listOf(theirs.weapons).length);
    return {
        ...(has(PACK) || lists.get(PACK).length + spare.length > 0 ? { inventory: [...lists.get(PACK), ...spare] } : {}),
        ...(has('weapons') ? { weapons: Array.from({ length: hands }, (_, index) => slot(`weapons.${index}`, 'weapon', mine.weapons?.[index], theirs.weapons?.[index])) } : {}),
        ...Object.fromEntries(ARMOR_SLOTS.filter(has).map(kind => [kind, slot(kind, kind, mine[kind], theirs[kind])])),
        ...(has('mounts') ? { mounts: herd.map((mount, index) => ({ ...mount, inventory: lists.get(`mounts.${index}`) })) } : {})
    };
};
