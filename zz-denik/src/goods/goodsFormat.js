/* Čisté pomocné funkcie pre Zboží: súhrnný riadok podľa kategórie, dlaždice
   hodnôt v detaile, cena a dostupnosť z mešca, radenie a uložený stav
   prehliadania. Bez Reactu a JSX, aby sa dali testovať priamo v Node. */
import { effectLabel, goodsEffect } from './effects.js';
import { catalogWeaponRange, isAmmo, kindForCatalogItem, parseModifiers } from '../utils/gear.js';
import { parseGearValue } from '../utils/items.js';
import { priceToCopper, formatCoins } from '../utils/money.js';
import { normalizeSearchText } from '../utils/search.js';
import { parseMaterialEffect } from '../utils/materials.js';

export const ALL_CATEGORY = 'Vše';
export const WEAPON_CATEGORIES = ['Zbraně nablízko', 'Střelné zbraně'];
export const VALUE_SORT_CATEGORIES = [...WEAPON_CATEGORIES, 'Zbroj'];
export const PAGE_SIZE = 40;

const BLANK_VALUES = ['', '-', '–', '—'];
export const isBlank = (value) => BLANK_VALUES.includes(String(value ?? '').trim());

/* Položka sa dá vyrobiť, ak má vyplnené suroviny (Suroviny alebo Zdroj). */
export const hasCraftMaterials = (item) => !isBlank(item?.Suroviny || item?.Zdroj || '');

export const isWeaponItem = (item) => kindForCatalogItem(item) === 'weapon';
export const isArmorItem = (item) => item?.Category === 'Zbroj';
/* Zbraň a zbroj sa dá rovno nasadiť („Koupit a nasadit“). */
export const isEquippableCatalogItem = (item) => isWeaponItem(item) || isArmorItem(item);

/* --- Cena a mešec --- */

export const itemCopper = (item) => priceToCopper(item?.price);
export const hasNumericPrice = (item) => itemCopper(item) > 0;

/* true / false; null, keď položka nemá číselnú cenu. */
export const canAfford = (item, purseCopper) => {
    const copper = itemCopper(item);
    if (!(copper > 0)) return null;
    return copper <= Math.max(0, Number(purseCopper) || 0);
};

/* Mince ceny podľa najväčšej jednotky, s desatinnou čiarkou: 1,2 zl / 5 st / 8 m. */
export const formatPriceValue = (value) => String(Math.round(Number(value) * 100) / 100).replace('.', ',');

export const priceInfo = (item) => {
    if (!hasNumericPrice(item)) return null;
    return {
        value: formatPriceValue(item.price.value),
        currency: item.price.currency,
        per: item.price.per || '',
        copper: itemCopper(item)
    };
};

/* Text ceny do tlačidla: „1 zl 2 st“, pri jednotke „1 st / denně“. */
export const priceText = (item) => {
    const info = priceInfo(item);
    if (!info) return '';
    return `${formatCoins(info.copper).replace(/\u00a0/g, ' ')}${info.per ? ` / ${info.per.replace(/^za\s+/i, '')}` : ''}`;
};

/* Po zaplatení: koľko ostane a koľko chýba. */
export const purseAfter = (purseCopper, costCopper) => {
    const purse = Math.max(0, Number(purseCopper) || 0);
    const cost = Math.max(0, Number(costCopper) || 0);
    return { remaining: Math.max(0, purse - cost), missing: Math.max(0, cost - purse), enough: cost <= purse };
};

/* --- Batoh --- */

/* Počet kusov v batohu podľa mena bez diakritiky. */
export const backpackCounts = (inventory = []) => {
    const counts = new Map();
    (inventory || []).forEach(entry => {
        const key = normalizeSearchText(entry?.name);
        if (!key) return;
        counts.set(key, (counts.get(key) || 0) + Math.max(1, Math.floor(Number(entry.qty) || 1)));
    });
    return counts;
};

export const countInBackpack = (counts, item) => counts.get(normalizeSearchText(item?.Předmět)) || 0;

/* --- Súhrnný riadok --- */

export const firstSentence = (text) => {
    const source = String(text ?? '').replace(/\s+/g, ' ').trim();
    if (isBlank(source)) return '';
    const match = source.match(/^.+?[.!?](?=\s+\p{Lu}|$)/u);
    return (match ? match[0] : source).replace(/\.$/, '');
};

export const handsLabel = (ruce) => {
    const count = Number(String(ruce ?? '').match(/\d+/)?.[0]);
    if (!count) return '';
    return count === 1 ? '1 ruka' : `${count} ruce`;
};

/* Vlastnosti zbrane bez dosahu („max střední vzdálenost“), ten je zvlášť. */
export const weaponProperties = (item) => String(item?.Vlastnosti || '')
    .split(',')
    .map(part => part.trim().replace(/\.$/, ''))
    .filter(part => part && !/^max\.?\s+\S+\s+vzd/i.test(part))
    .join(', ');

const signedMinus = (value) => (value < 0 ? `−${Math.abs(value)}` : `+${value}`);

export const armorModifiers = (item) => parseModifiers(item?.Vlastnosti)
    .map(mod => `${mod.label.toLocaleUpperCase('cs')} ${signedMinus(mod.value)}`);

/* Ostatné vlastnosti zbroje, ktoré nie sú modifikátor dovednosti. */
const armorOtherProperties = (item) => {
    const source = String(item?.Vlastnosti || '').trim();
    if (isBlank(source) || parseModifiers(source).length > 0) return '';
    return source;
};

const armorLabel = (item) => (kindForCatalogItem(item) === 'shield' ? 'bonus' : 'zbroj');

const materialSummary = (item) => {
    const effect = parseMaterialEffect(item);
    const parts = [];
    if (effect.sameAs) parts.push(`jako ${effect.sameAs.toLocaleLowerCase('cs')}`);
    if (effect.replaces) parts.push(`nahrazuje ${effect.replaces.toLocaleLowerCase('cs')}`);
    if (effect.penalty) parts.push(`−${effect.penalty}`);
    if (effect.rollBonus) parts.push(`+${effect.rollBonus} k hodu`);
    if (effect.itemBonus) parts.push(`+${effect.itemBonus} k předmětu`);
    if (effect.itemBonusDie) parts.push(`k${effect.itemBonusDie}`);
    if (effect.manipulation) parts.push(`Manipulace +${effect.manipulation}`);
    if (parts.length > 0) return parts.join(' · ');
    const text = firstSentence(item?.Efekt || item?.Účinek);
    if (text) return text;
    if (!isBlank(item?.Zdroj)) return `ze: ${String(item.Zdroj).trim()}`;
    return firstSentence(item?.Poznámky);
};

/* Druhý riadok pod názvom – hodnoty, podľa ktorých sa vyberá. */
export const goodsSummary = (item) => {
    if (!item) return '';
    if (isWeaponItem(item)) {
        const parts = [];
        if (!isBlank(item.Bonus)) parts.push(String(item.Bonus).trim());
        if (!isBlank(item.Zranění)) {
            const damage = String(item.Zranění).trim();
            parts.push(/zran/i.test(damage) ? damage : `zran. ${damage}`);
        }
        if (!isBlank(item.Ruce) || !isBlank(item.Bonus)) parts.push(catalogWeaponRange(item));
        const hands = handsLabel(item.Ruce);
        if (hands) parts.push(hands);
        const properties = weaponProperties(item);
        if (properties) parts.push(properties);
        return parts.join(' · ');
    }
    if (isArmorItem(item)) {
        const parts = [];
        if (!isBlank(item.Zbroj)) parts.push(`${armorLabel(item)} ${String(item.Zbroj).trim()}`);
        parts.push(...armorModifiers(item));
        const other = armorOtherProperties(item);
        if (other) parts.push(other);
        return parts.join(' · ');
    }
    if (item.Category === 'Suroviny') return materialSummary(item);
    if (isAmmo(item)) {
        const effect = goodsEffect(item);
        return [item.Zranění, item.Vlastnosti].map(firstSentence).filter(Boolean).join(' · ') || (effect ? effectLabel(effect) : '');
    }
    if (item.Category === 'Služby') {
        const price = priceText(item);
        const note = firstSentence(item.Poznámky || item.Účinek);
        return [price, note].filter(Boolean).join(' · ');
    }
    return firstSentence(item.Účinek || item.Efekt || item.Poznámky);
};

/* --- Dlaždice hodnôt v detaile --- */

const tile = (label, value) => (isBlank(value) ? null : { label, value: String(value).trim() });

export const valueTiles = (item) => {
    if (!item) return [];
    let tiles;
    if (isWeaponItem(item)) {
        tiles = [
            tile('Bonus', item.Bonus),
            tile('Zranění', item.Zranění),
            tile('Dosah', isBlank(item.Ruce) && isBlank(item.Bonus) ? '' : catalogWeaponRange(item)),
            tile('Ruce', handsLabel(item.Ruce)),
            tile('Váha', item.Váha),
            tile('Dostupnost', item.Dostupnost)
        ];
    } else if (isArmorItem(item)) {
        tiles = [
            tile(armorLabel(item) === 'bonus' ? 'Bonus' : 'Zbroj', item.Zbroj),
            tile('Váha', item.Váha),
            tile('Dostupnost', item.Dostupnost),
            tile('Postih', armorModifiers(item).join(', '))
        ];
    } else {
        tiles = [tile('Zranění', String(item.Zranění || '').replace(/\s*zranění$/i, '')), tile('Váha', item.Váha), tile('Dostupnost', item.Dostupnost), tile('Trvanlivost', item.Trvanlivost)];
    }
    return tiles.filter(Boolean);
};

/* Texty detailu – každý iba raz (Účinek a Efekt bývajú rovnaké). */
export const detailTexts = (item) => {
    if (!item) return [];
    const seen = new Set();
    const result = [];
    const add = (label, value) => {
        const text = String(value ?? '').trim();
        if (isBlank(text)) return;
        const key = normalizeSearchText(text);
        if (seen.has(key)) return;
        seen.add(key);
        result.push({ label, text });
    };
    add('Vlastnosti', item.Vlastnosti);
    add('Účinek', item.Účinek);
    add('Efekt', item.Efekt);
    add('Poznámky', item.Poznámky);
    return result;
};

/* --- Radenie --- */

export const SORT_OPTIONS = ['relevance', 'name', 'priceAsc', 'priceDesc', 'value'];

export const canSortByValue = (selectedCategories = []) => (
    selectedCategories.length > 0
    && !selectedCategories.includes(ALL_CATEGORY)
    && selectedCategories.every(category => VALUE_SORT_CATEGORIES.includes(category))
);

const numberOr = (value, fallback) => {
    const parsed = parseGearValue(value);
    return parsed === null ? fallback : parsed;
};

/* Hodnota predmetu: zbrane zranenie, potom bonus; zbroj trieda zbroje. */
export const valueKey = (item) => {
    if (isWeaponItem(item)) return [numberOr(item.Zranění, -1), numberOr(item.Bonus, -1)];
    if (isArmorItem(item)) return [numberOr(item.Zbroj, -1), 0];
    return [-1, -1];
};

const byName = (a, b) => String(a.Předmět || '').localeCompare(String(b.Předmět || ''), 'cs');

/* Zoradí kópiu zoznamu. Pri `relevance` ostáva poradie podľa skóre hľadania
   (scores: Map položka → skóre), bez hľadania poradie katalógu. Položky bez
   ceny sú pri radení podľa ceny vždy na konci. */
export const sortGoods = (items, sort, { scores = null, searching = false } = {}) => {
    const list = [...items];
    if (sort === 'name') return list.sort(byName);
    if (sort === 'priceAsc' || sort === 'priceDesc') {
        const direction = sort === 'priceAsc' ? 1 : -1;
        return list.sort((a, b) => {
            const priceA = itemCopper(a);
            const priceB = itemCopper(b);
            if (!(priceA > 0) || !(priceB > 0)) {
                if (priceA > 0) return -1;
                if (priceB > 0) return 1;
                return byName(a, b);
            }
            return (priceA - priceB) * direction || byName(a, b);
        });
    }
    if (sort === 'value') {
        return list.sort((a, b) => {
            const [primaryA, secondaryA] = valueKey(a);
            const [primaryB, secondaryB] = valueKey(b);
            return (primaryB - primaryA) || (secondaryB - secondaryA) || byName(a, b);
        });
    }
    if (searching && scores) {
        // Stabilné radenie: pri rovnakom skóre ostáva poradie katalógu.
        return list.sort((a, b) => (scores.get(b) || 0) - (scores.get(a) || 0));
    }
    return list;
};

/* --- Uložený stav prehliadania --- */

export const DEFAULT_BROWSE_STATE = {
    search: '',
    selectedCategories: [ALL_CATEGORY],
    talentFilter: [],
    toolFilter: [],
    materialFilter: [],
    weightFilter: [],
    rarityFilter: [],
    zbrojFilter: [],
    damageFilter: [],
    timeFilter: [],
    handsFilter: [],
    manyThingsRank: 0,
    manyThingsWp: null,
    craftableOnly: false,
    affordableOnly: false,
    ownedOnly: false,
    homebrewOnly: false,
    sort: 'relevance'
};

const ARRAY_KEYS = ['talentFilter', 'toolFilter', 'materialFilter', 'weightFilter', 'rarityFilter', 'zbrojFilter', 'damageFilter', 'timeFilter', 'handsFilter'];

/* Zlúči uložený stav s predvolenými hodnotami; starší tvar (sortOrder,
   showFilters, chýbajúce polia) sa načíta bez chyby. */
export const normalizeBrowseState = (saved) => {
    const source = saved && typeof saved === 'object' ? saved : {};
    const state = { ...DEFAULT_BROWSE_STATE };
    if (typeof source.search === 'string') state.search = source.search;
    if (Array.isArray(source.selectedCategories) && source.selectedCategories.length > 0) {
        state.selectedCategories = source.selectedCategories.filter(value => typeof value === 'string');
        if (state.selectedCategories.length === 0) state.selectedCategories = [ALL_CATEGORY];
    }
    ARRAY_KEYS.forEach(key => {
        if (Array.isArray(source[key])) state[key] = source[key].filter(value => typeof value === 'string');
    });
    const rank = Number(source.manyThingsRank);
    state.manyThingsRank = [0, 1, 2, 3].includes(rank) ? rank : 0;
    const wp = source.manyThingsWp;
    state.manyThingsWp = state.manyThingsRank > 0 && Number.isInteger(wp) && wp > 0 ? wp : null;
    state.craftableOnly = Boolean(source.craftableOnly);
    state.affordableOnly = Boolean(source.affordableOnly);
    state.ownedOnly = Boolean(source.ownedOnly);
    state.homebrewOnly = Boolean(source.homebrewOnly);
    state.sort = SORT_OPTIONS.includes(source.sort) ? source.sort : 'relevance';
    return state;
};
