/* Jednotný model predmetu. Ten istý objekt putuje medzi batohom a slotmi
   (zbraň, zbroj, helma, štít) – pri presune sa nič nečíta znova z katalógu,
   takže poškodenie, maximum, vlastnosti a poznámky zostávajú.

   Číselné hodnoty výbavy (bonus, zranenie, třída zbroje) ostávajú textom,
   lebo katalóg pozná aj „+X“ či „X+1“. */
import { parseWeight, parseGearValue } from './items.js';

export const SCHEMA_VERSION = 2;
export const ARMOR_SLOTS = ['armor', 'helmet', 'shield'];
export const EQUIP_KINDS = ['weapon', 'armor', 'helmet', 'shield'];
export const ITEM_KINDS = [
    { id: 'gear', label: 'Předmět' },
    { id: 'weapon', label: 'Zbraň' },
    { id: 'armor', label: 'Zbroj' },
    { id: 'helmet', label: 'Helma' },
    { id: 'shield', label: 'Štít' }
];

let idCounter = 0;
export const newItemId = () => {
    idCounter = (idCounter + 1) % 1000;
    return `it_${Date.now().toString(36)}${idCounter.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
};

const text = (value) => (value === undefined || value === null ? '' : String(value));

export const createItem = (partial = {}) => ({
    id: partial.id || newItemId(),
    catalogId: partial.catalogId || null,
    name: text(partial.name),
    kind: EQUIP_KINDS.includes(partial.kind) ? partial.kind : 'gear',
    ranged: Boolean(partial.ranged),
    qty: Math.max(1, Math.floor(Number(partial.qty) || 1)),
    weight: Number.isFinite(Number(partial.weight)) && partial.weight !== '' && partial.weight !== null ? Number(partial.weight) : 1,
    price: partial.price && partial.price.value ? { value: partial.price.value, currency: partial.price.currency } : null,
    bonus: text(partial.bonus),
    bonusMax: text(partial.bonusMax),
    damage: text(partial.damage),
    range: text(partial.range),
    hands: text(partial.hands),
    rating: text(partial.rating),
    ratingMax: text(partial.ratingMax),
    properties: text(partial.properties),
    notes: text(partial.notes),
    // Kto vec v družine uvidí (party/privacy.js); bez údaja všetci.
    ...(partial.seen === 'dm' || partial.seen === 'me' ? { seen: partial.seen } : {})
});

export const emptyItem = (kind = 'gear') => createItem({ kind });

export const isEmptyItem = (item) => !item?.name?.trim();
/* Šípy a šipky stoja v katalógu medzi zbraňami, ale do ruky sa neberú. */
export const isAmmo = (item) => /^(šípy|šipky)(?!\p{L})/iu.test(item?.Předmět || item?.name || '');
export const isEquippable = (item) => EQUIP_KINDS.includes(item?.kind) && !isAmmo(item);
export const usesRating = (item) => ['armor', 'helmet', 'shield'].includes(item?.kind);

/* Slot zbroje podľa názvu – katalóg má všetky kusy ako „Zbroj“. */
export const armorSlotForName = (name) => {
    const lower = String(name || '').toLowerCase();
    if (lower.includes('štít')) return 'shield';
    if (/helm|přilb|čapk|čelenk|klobouk|kápě/.test(lower)) return 'helmet';
    return 'armor';
};

/* Dosah zbraně z katalogu: střelné zbraně mají „max střední vzdálenost“,
   zbraně nablízko „2 (krátká)“ ve sloupci Ruce, jinak dosah paže. */
export const catalogWeaponRange = (catalogItem) => {
    const properties = String(catalogItem?.Vlastnosti || '').toLowerCase();
    const maxRange = properties.match(/max\.?\s+(\S+)\s+vzd/);
    const capitalize = (value) => value.charAt(0).toUpperCase() + value.slice(1);
    if (maxRange) return capitalize(maxRange[1]);
    const handsRange = String(catalogItem?.Ruce || '').match(/\((.*?)\)/)?.[1];
    if (handsRange) return capitalize(handsRange);
    // Válečný luk vznikne z obyčajného; ten kratší dostrelí na strednú vzdialenosť.
    if (/luk/i.test(catalogItem?.Předmět || '')) return 'Střední';
    return catalogItem?.Category === 'Střelné zbraně' ? 'Krátká' : 'Paže';
};

export const kindForCatalogItem = (catalogItem) => {
    const category = catalogItem?.Category;
    if (isAmmo(catalogItem)) return 'gear';
    if (category === 'Zbraně nablízko' || category === 'Střelné zbraně' || category === 'Zbraně na dálku') return 'weapon';
    if (category === 'Zbroj') return armorSlotForName(catalogItem?.Předmět);
    return 'gear';
};

/* Nový predmet z položky katalógu (tvar z CatalogContext). */
export const itemFromCatalog = (catalogItem, extra = {}) => {
    const kind = kindForCatalogItem(catalogItem);
    const isWeapon = kind === 'weapon';
    const armorValue = usesRating({ kind }) ? text(catalogItem?.Zbroj) : '';
    return createItem({
        catalogId: catalogItem?.id || null,
        name: catalogItem?.Předmět || catalogItem?.name || '',
        kind,
        ranged: catalogItem?.Category === 'Střelné zbraně',
        weight: parseWeight(catalogItem?.Váha),
        price: catalogItem?.price || null,
        bonus: isWeapon ? text(catalogItem?.Bonus) : '',
        bonusMax: isWeapon ? text(catalogItem?.Bonus) : '',
        damage: isWeapon ? text(catalogItem?.Zranění) : '',
        range: isWeapon ? (catalogItem?.Dosah || catalogWeaponRange(catalogItem)) : '',
        hands: isWeapon ? text(catalogItem?.Ruce) : '',
        rating: armorValue,
        ratingMax: armorValue,
        properties: text(catalogItem?.Vlastnosti),
        ...extra
    });
};

/* Doplní z katalógu štatistiky predmetu, ktorý ich ešte nemá (starý zápis
   v batohu iba s menom). Meno, počet, váhu, poznámky aj to, kto ho vidí, zachová. */
export const linkItemToCatalog = (item, catalogItem) => {
    if (!catalogItem) return item;
    const fromCatalog = itemFromCatalog(catalogItem, { seen: item.seen });
    return {
        ...fromCatalog,
        id: item.id,
        name: item.name || fromCatalog.name,
        qty: item.qty,
        weight: item.weight,
        notes: item.notes
    };
};

/* --- Poškodenie --- */

export const isDamaged = (item) => {
    const pairs = [[item?.rating, item?.ratingMax], [item?.bonus, item?.bonusMax]];
    return pairs.some(([value, max]) => {
        const current = parseGearValue(value);
        const maximum = parseGearValue(max);
        return current !== null && maximum !== null && current < maximum;
    });
};

const STAT_FIELDS = ['kind', 'ranged', 'bonus', 'bonusMax', 'damage', 'range', 'hands', 'rating', 'ratingMax', 'properties', 'notes', 'seen'];

/* Stohujú sa iba rovnaké a nepoškodené kusy. */
export const canStack = (a, b) => (
    !isEmptyItem(a) && !isEmptyItem(b)
    && a.name.trim() === b.name.trim()
    && Number(a.weight) === Number(b.weight)
    && STAT_FIELDS.every(field => text(a[field]) === text(b[field]))
    && !isDamaged(a) && !isDamaged(b)
);

export const MAX_STACK_WEIGHT = 2;
export const MAX_TINY_STACK = 20;
export const maxStackFor = (weight) => {
    const unit = Number(weight) || 0;
    return unit > 0 ? Math.max(1, Math.floor(MAX_STACK_WEIGHT / unit)) : MAX_TINY_STACK;
};

/* --- Vlastnosti → modifikátory dovedností a ochrana podle typu útoku --- */

export const SKILL_NAMES = {
    svaly: 'might', 'výdrž': 'endurance', 'boj zblízka': 'melee', 'řemesla': 'crafting',
    'plížení': 'stealth', 'zlodějina': 'sleightOfHand', 'mrštnost': 'move', 'střelba': 'marksmanship',
    'ostražitost': 'scouting', 'příběhy': 'lore', 'přežití': 'survival', 'empatie': 'insight',
    manipulace: 'manipulation', 'vystupování': 'performance', 'léčení': 'healing', 'zvířata': 'animalHandling'
};

export const parseModifiers = (properties) => {
    const source = String(properties || '').toLowerCase().replace(/−/g, '-');
    const result = [];
    Object.entries(SKILL_NAMES).forEach(([label, skill]) => {
        const match = source.match(new RegExp(`${label}\\s*([+-]\\s*\\d+)`));
        if (match) result.push({ skill, label, value: Number(match[1].replace(/\s/g, '')) });
    });
    return result;
};

/* Artefaktová kocka stojí vo vlastnostiach: „artefaktová kostka k8“ alebo len „k8“.
   Rozbitá vec (bonus klesol na nulu) sa použiť nedá, takže nepadá ani ona. */
export const artifactDie = (item) => {
    const [value, max] = usesRating(item) ? [item.rating, item.ratingMax] : [item?.bonus, item?.bonusMax];
    if (parseGearValue(value) === 0 && parseGearValue(max) > 0) return 0;
    return Number(String(item?.properties || '').match(/(?:^|[^\p{L}\d])k(8|10|12)(?!\d)/iu)?.[1]) || 0;
};

export const ATTACK_TYPES = [
    { id: 'slash', label: 'Sečný' },
    { id: 'stab', label: 'Bodný' },
    { id: 'blunt', label: 'Tupý' },
    { id: 'arrow', label: 'Šíp / šipka' },
    { id: 'other', label: 'Jiný' }
];

/* „Třída zbroje 3 proti šípům a bodnutí“ → { types: [arrow, stab], rating: 3 }
   „1/2 třída zbroje proti bodnutí (ne šípům)“ → { types: [stab], factor: 0.5 } */
export const parseProtection = (properties) => {
    const source = String(properties || '').toLowerCase();
    const rules = [];
    const typesIn = (segment) => {
        const types = [];
        if (/šíp|šipk/.test(segment.replace(/\(ne [^)]*\)/g, ''))) types.push('arrow');
        if (/bodn/.test(segment)) types.push('stab');
        if (/sečn|seknut/.test(segment)) types.push('slash');
        if (/tup/.test(segment)) types.push('blunt');
        return types;
    };
    const half = source.match(/(?:1\/2|½)\s*třída zbroje proti ([^.;]+)/);
    if (half) rules.push({ types: typesIn(half[1]), factor: 0.5 });
    const fixed = source.match(/třída zbroje\s+(\d+)\s+proti ([^.;]+)/);
    if (fixed) rules.push({ types: typesIn(fixed[2]), rating: Number(fixed[1]) });
    return rules.filter(rule => rule.types.length > 0);
};

/* Kolik kostek hodí kus zbroje proti danému typu útoku. */
export const effectiveArmorDice = (item, attackType = 'other') => {
    if (isEmptyItem(item)) return 0;
    const current = Math.max(0, parseGearValue(item.rating) ?? 0);
    let dice = current;
    parseProtection(item.properties).forEach(rule => {
        if (!rule.types.includes(attackType)) return;
        if (rule.rating !== undefined) dice = Math.min(dice, rule.rating);
        if (rule.factor !== undefined) dice = Math.floor(dice * rule.factor);
    });
    return dice;
};

/* --- Postava: sloty a batoh --- */

/* target: { slot: 'armor' | 'helmet' | 'shield' } alebo { slot: 'weapons', index } */
export const getSlotItem = (char, target) => (
    target.slot === 'weapons' ? char.weapons?.[target.index] : char[target.slot]
);

export const setSlotItem = (char, target, item) => {
    if (target.slot === 'weapons') {
        const weapons = [...(char.weapons || [])];
        weapons[target.index] = item;
        return { ...char, weapons };
    }
    return { ...char, [target.slot]: item };
};

const emptySlotFor = (target) => emptyItem(target.slot === 'weapons' ? 'weapon' : target.slot);

/* Vloží predmet do batohu: najprv do zhodného stohu, potom do prázdneho slotu, inak na koniec. */
export const putInInventory = (char, rawItem) => {
    const item = createItem(rawItem);
    if (isEmptyItem(item)) return { char, placement: 'none' };
    const inventory = [...(char.inventory || [])];
    const limit = maxStackFor(item.weight);

    const stackIndex = inventory.findIndex(entry => canStack(entry, item) && (entry.qty || 1) + item.qty <= limit);
    if (stackIndex >= 0) {
        inventory[stackIndex] = { ...inventory[stackIndex], qty: (inventory[stackIndex].qty || 1) + item.qty };
        return { char: { ...char, inventory }, placement: 'stack', index: stackIndex };
    }
    const emptyIndex = inventory.findIndex(entry => isEmptyItem(entry));
    if (emptyIndex >= 0) {
        inventory[emptyIndex] = item;
        return { char: { ...char, inventory }, placement: 'slot', index: emptyIndex };
    }
    inventory.push(item);
    return { char: { ...char, inventory }, placement: 'end', index: inventory.length - 1 };
};

/* Zoberie z batohu jeden kus (zo stohu ubudne, posledný kus uvoľní slot). */
export const takeOneFromInventory = (char, index) => {
    const source = char.inventory?.[index];
    if (!source || isEmptyItem(source)) return { char, item: null };
    const inventory = [...char.inventory];
    const qty = Math.max(1, Number(source.qty) || 1);
    if (qty > 1) {
        inventory[index] = { ...source, qty: qty - 1 };
        return { char: { ...char, inventory }, item: { ...source, id: newItemId(), qty: 1 } };
    }
    inventory[index] = emptyItem();
    return { char: { ...char, inventory }, item: { ...source, qty: 1 } };
};

/* Predvolený cieľ pre nasadenie; null = sloty zbraní sú plné (treba vybrať). */
export const defaultEquipTarget = (char, item) => {
    if (!isEquippable(item)) return null;
    if (item.kind === 'weapon') {
        const index = (char.weapons || []).findIndex(weapon => isEmptyItem(weapon));
        return index >= 0 ? { slot: 'weapons', index } : null;
    }
    return { slot: item.kind };
};

/* Nasadí predmet do slotu; čo v slote bolo, ide do batohu. */
export const equipItem = (char, item, target) => {
    const displaced = getSlotItem(char, target);
    const kind = target.slot === 'weapons' ? 'weapon' : target.slot;
    let next = setSlotItem(char, target, { ...createItem(item), kind, qty: 1 });
    if (displaced && !isEmptyItem(displaced)) next = putInInventory(next, displaced).char;
    return { char: next, displaced: displaced && !isEmptyItem(displaced) ? displaced : null };
};

export const equipFromInventory = (char, index, target) => {
    const taken = takeOneFromInventory(char, index);
    if (!taken.item) return { char, displaced: null };
    return equipItem(taken.char, taken.item, target);
};

export const unequipToInventory = (char, target) => {
    const item = getSlotItem(char, target);
    const cleared = setSlotItem(char, target, emptySlotFor(target));
    if (!item || isEmptyItem(item)) return cleared;
    return putInInventory(cleared, item).char;
};

export const clearSlot = (char, target) => setSlotItem(char, target, emptySlotFor(target));

/* Opotrebovanie: zníži bonus zbrane alebo hodnotu zbroje/štítu o `amount`.
   Chýbajúce maximum sa doplní z pôvodnej hodnoty, aby sa dalo opraviť. */
const formatLike = (template, number) => (
    String(template ?? '').trim().startsWith('+') && number > 0 ? `+${number}` : String(number)
);

export const wearGear = (char, target, amount) => {
    const wear = Math.max(0, Math.floor(Number(amount) || 0));
    if (!wear) return char;
    const item = getSlotItem(char, target);
    if (!item || isEmptyItem(item)) return char;
    const field = usesRating(item) ? 'rating' : 'bonus';
    const maxField = field === 'rating' ? 'ratingMax' : 'bonusMax';
    const current = parseGearValue(item[field]);
    if (current === null) return char;
    return setSlotItem(char, target, {
        ...item,
        [field]: formatLike(item[field], Math.max(0, current - wear)),
        [maxField]: item[maxField] || item[field]
    });
};

/* Súčet modifikátorov dovedností z nasadenej zbroje, helmy a štítu. */
export const gearSkillModifiers = (char) => {
    const totals = {};
    ARMOR_SLOTS.forEach(slot => {
        const item = char?.[slot];
        if (isEmptyItem(item)) return;
        parseModifiers(item.properties).forEach(({ skill, value }) => {
            totals[skill] = (totals[skill] || 0) + value;
        });
    });
    return totals;
};

/* --- Migrácia starých postáv (1.8.x) na jednotný tvar --- */

const migrateSlotItem = (raw, kind) => {
    if (!raw || typeof raw !== 'object') return emptyItem(kind);
    return createItem({
        ...raw,
        kind,
        note: undefined,
        properties: raw.properties ?? raw.note ?? '',
        qty: 1,
        weight: raw.weight ?? 1
    });
};

const migrateInventoryItem = (raw) => {
    if (!raw || typeof raw !== 'object') return emptyItem();
    return createItem({ ...raw, kind: raw.kind || 'gear', weight: raw.weight ?? 1 });
};

export const migrateCharacter = (char) => {
    if (!char || typeof char !== 'object') return char;
    if (Number(char.schemaVersion) >= SCHEMA_VERSION) return char;
    const weapons = Array.isArray(char.weapons) && char.weapons.length > 0
        ? char.weapons.map(weapon => migrateSlotItem(weapon, 'weapon'))
        : Array.from({ length: 3 }, () => emptyItem('weapon'));
    return {
        ...char,
        schemaVersion: SCHEMA_VERSION,
        weapons,
        armor: migrateSlotItem(char.armor, 'armor'),
        helmet: migrateSlotItem(char.helmet, 'helmet'),
        shield: migrateSlotItem(char.shield, 'shield'),
        inventory: Array.isArray(char.inventory) ? char.inventory.map(migrateInventoryItem) : []
    };
};
