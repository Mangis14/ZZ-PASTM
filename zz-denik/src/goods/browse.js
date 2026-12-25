/* Prehliadanie katalógu: hľadanie, filtre, radenie. Čisté funkcie bez Reactu. */
import { CATEGORY_ORDER } from '../context/catalogModel.js';
import { planCraft } from '../utils/crafting.js';
import { scoreFields } from '../utils/search.js';
import {
    ALL_CATEGORY, backpackCounts, canAfford, canSortByValue, countInBackpack, hasCraftMaterials, sortGoods
} from './goodsFormat.js';
import { getManyThingsWpCost } from './manyThings.js';
import {
    characterTalentOptions, groupTalentOptions, groupToolOptions, itemMatchesTalents, itemMatchesTools, keepKnownValues, talentFilterOptions, toolFilterOptions
} from './talentFilter.js';

export const CATEGORY_LABEL = {
    'Zbraně nablízko': 'Nablízko',
    'Střelné zbraně': 'Střelné'
};

const FILTER_KEYS = {
    [ALL_CATEGORY]: ['weight', 'rarity', 'talent', 'tool', 'material', 'time', 'zbroj', 'damage', 'hands'],
    'Zboží': ['weight', 'rarity', 'talent', 'tool', 'material', 'time'],
    'Zbraně nablízko': ['damage', 'hands', 'weight', 'rarity', 'talent', 'tool'],
    'Střelné zbraně': ['damage', 'hands', 'weight', 'rarity', 'talent', 'tool'],
    'Zbroj': ['zbroj', 'weight', 'rarity', 'talent', 'tool'],
    'Oblečení': ['weight', 'rarity', 'talent', 'tool'],
    'Suroviny': ['material', 'talent', 'tool', 'time', 'weight', 'rarity'],
    'Lektvary': ['rarity', 'talent', 'tool', 'material', 'time', 'weight'],
    'Služby': ['rarity', 'time']
};

/* Skupiny filtrov: kľúč, pole v uloženom stave, pole položky. */
export const FILTERS = [
    { key: 'weight', state: 'weightFilter', field: 'Váha', label: 'Váha' },
    { key: 'rarity', state: 'rarityFilter', field: 'Dostupnost', label: 'Dostupnost' },
    { key: 'talent', state: 'talentFilter', label: 'Kdo to vyrobí' },
    { key: 'tool', state: 'toolFilter', label: 'Nástroje, dílny a místa' },
    { key: 'material', state: 'materialFilter', label: 'Z čeho to je' },
    { key: 'zbroj', state: 'zbrojFilter', field: 'Zbroj', label: 'Třída zbroje' },
    { key: 'damage', state: 'damageFilter', field: 'Zranění', label: 'Zranění' },
    { key: 'hands', state: 'handsFilter', field: 'Ruce', label: 'Kolik rukou' },
    { key: 'time', state: 'timeFilter', field: 'Čas', label: 'Čas výroby' }
];

export const EMPTY_FILTERS = {
    talentFilter: [], toolFilter: [], materialFilter: [], weightFilter: [], rarityFilter: [], zbrojFilter: [],
    damageFilter: [], handsFilter: [], timeFilter: [], manyThingsRank: 0, manyThingsWp: null
};

export const scoreGoods = (query, item) => scoreFields(query, [
    { text: item.Předmět, weight: 1 },
    { text: item.Vlastnosti, weight: 0.5 },
    { text: item.Účinek, weight: 0.4 },
    { text: item.Poznámky, weight: 0.3 },
    { text: item.Category, weight: 0.3 }
]);

const MATERIALS = [
    ['Železo/Ocel', ['želez', 'ocel']],
    ['Dřevo', ['dřev']],
    ['Kůže/Useň', ['usn', 'kůž', 'kúž']],
    ['Látka/Příze', ['látk', 'příz']],
    ['Zlato', ['zlat']],
    ['Stříbro', ['stříb']],
    ['Byliny', ['bylin', 'rostlin']],
    ['Kámen/Písek', ['kám', 'kamen', 'písek']],
    ['Živočišná (maso/kosti)', ['maso', 'tuk', 'kost', 'roh']]
];
const madeOf = (text, category) => {
    const source = String(text || '').toLocaleLowerCase('cs');
    return (MATERIALS.find(([name]) => name === category)?.[1] || []).some(part => source.includes(part));
};

const present = (value) => Boolean(value) && value !== '–' && value !== '-';
const rankBy = (rules) => (value) => {
    const source = String(value).toLocaleLowerCase('cs');
    const index = rules.findIndex(parts => parts.some(part => source.includes(part)));
    return index === -1 ? rules.length : index;
};
const RANK = {
    weight: rankBy([['drobn'], ['lehk'], ['norm'], ['těžk']]),
    rarity: rankBy([['běžn'], ['neobvyk'], ['vzácn'], ['epick']]),
    // Najprv trvania od najkratšieho, potom tempo („1–12/čtvrtden“).
    time: value => (String(value).includes('/') ? 10 : 0) + rankBy([['směn'], ['čtvrt'], ['jeden den', '/den'], ['+1 den'], [' dny'], ['jeden týd'], ['týdny']])(value),
    zbroj: value => parseInt(value, 10),
    damage: value => parseInt(value, 10)
};

/* „Vyrobím hned“: talent (alebo najatý remeselník) a všetky suroviny na 1 kus v batohu (pri „X nebo Y“
   stačí ktorákoľvek varianta). Recept s ručne overovanou surovinou sem nepatrí. */
export const canCraftNow = (char, item, catalog) => {
    if (!hasCraftMaterials(item)) return false;
    let choices = {};
    let plan = planCraft({ char, recipe: item, catalog, quantity: 1, choices });
    // Ruda sa bez kovárny netaví; useň a látka áno, len pomalšie.
    if (plan.process && !plan.process.inside && !plan.process.bare) return false;
    if (!plan.craftsman && plan.reasons.some(reason => reason.startsWith('Chybí talent') || reason.startsWith('Talent '))) return false;
    for (const component of plan.components) {
        if ((!component.manual && component.ok) || component.options.length < 2) continue;
        for (let optionIndex = 0; optionIndex < component.options.length; optionIndex += 1) {
            if (optionIndex === component.optionIndex) continue;
            const candidate = planCraft({ char, recipe: item, catalog, quantity: 1, choices: { ...choices, [component.index]: optionIndex } });
            const tried = candidate.components[component.index];
            if (tried && !tried.manual && tried.ok) {
                choices = { ...choices, [component.index]: optionIndex };
                plan = candidate;
                break;
            }
        }
    }
    return plan.components.length > 0 && plan.components.every(component => !component.manual && component.ok);
};

const real = (item) => Boolean(item.Předmět) && item.Předmět !== 'Předmět';

export const goodsCategories = (itemsByCategory, allItems) => {
    const extra = Object.keys(itemsByCategory).filter(id => !CATEGORY_ORDER.includes(id)).sort();
    return [ALL_CATEGORY, ...CATEGORY_ORDER, ...extra]
        .map(id => ({ id, label: CATEGORY_LABEL[id] || id, count: (id === ALL_CATEGORY ? allItems : itemsByCategory[id] || []).filter(real).length }))
        .filter(category => category.id === ALL_CATEGORY || category.count > 0);
};

const inCategories = (state, { itemsByCategory, allItems }) => (
    state.selectedCategories.includes(ALL_CATEGORY) ? allItems : state.selectedCategories.flatMap(id => itemsByCategory[id] || [])
);

/* Skupiny pre panel filtrov s možnosťami podľa práve zobrazených kategórií. */
export const goodsFilterGroups = (state, catalog, char) => {
    const items = inCategories(state, catalog);
    const allowed = new Set(state.selectedCategories.flatMap(id => FILTER_KEYS[id] || FILTER_KEYS[ALL_CATEGORY]));
    const optionsFor = ({ key, field }) => {
        if (key === 'talent') return talentFilterOptions(items);
        if (key === 'tool') return toolFilterOptions(items);
        if (key === 'material') return MATERIALS.map(([name]) => name).filter(name => items.some(item => present(item.Suroviny) && madeOf(item.Suroviny, name)));
        const values = [...new Set(items.map(item => item[field]).filter(present))];
        return RANK[key] ? values.sort((a, b) => RANK[key](a) - RANK[key](b)) : values.sort((a, b) => String(a).localeCompare(String(b), 'cs'));
    };
    return FILTERS.filter(filter => allowed.has(filter.key)).map(filter => {
        const selected = state[filter.state];
        const options = [...new Set([...optionsFor(filter), ...selected])];
        return {
            ...filter,
            selected,
            options,
            sections: filter.key === 'talent' ? groupTalentOptions(options, char) : filter.key === 'tool' ? groupToolOptions(options) : null,
            mine: filter.key === 'talent' ? characterTalentOptions(options, char) : []
        };
    }).filter(group => group.options.length > 0);
};

/* Uložené hodnoty, ktoré už katalóg nepozná, sa pri filtrovaní neberú do úvahy. */
export const knownFilters = (state, allItems) => ({
    ...state,
    talentFilter: keepKnownValues(state.talentFilter, talentFilterOptions(allItems)),
    toolFilter: keepKnownValues(state.toolFilter, toolFilterOptions(allItems)),
    ...Object.fromEntries(FILTERS.filter(filter => filter.field && state[filter.state].length > 0)
        .map(filter => [filter.state, keepKnownValues(state[filter.state], allItems.map(item => item[filter.field]))]))
});

export const activeFilterCount = (state) => FILTERS.reduce((sum, filter) => sum + state[filter.state].length, 0) + (state.manyThingsRank > 0 ? 1 : 0);

export const browseGoods = (state, catalog, { char, purse = 0, psychicPower = false } = {}) => {
    const query = state.search.trim();
    const searching = query.length > 0;
    const scores = new Map();
    const owned = backpackCounts(char?.inventory);
    const simple = FILTERS.filter(filter => filter.field && state[filter.state].length > 0);
    const list = inCategories(state, catalog).filter(item => {
        if (!real(item)) return false;
        const score = searching ? scoreGoods(query, item) : 1;
        if (score <= 0) return false;
        scores.set(item, score);
        if (!itemMatchesTalents(item, state.talentFilter) || !itemMatchesTools(item, state.toolFilter)) return false;
        if (simple.some(filter => !state[filter.state].includes(item[filter.field]))) return false;
        if (state.materialFilter.length > 0 && !state.materialFilter.some(name => madeOf(item.Suroviny, name))) return false;
        if (state.manyThingsRank > 0) {
            const cost = getManyThingsWpCost(item, state.manyThingsRank, psychicPower);
            if (cost === null || (state.manyThingsWp !== null && cost > state.manyThingsWp)) return false;
        }
        if (state.affordableOnly && canAfford(item, purse) !== true) return false;
        if (state.ownedOnly && countInBackpack(owned, item) === 0) return false;
        if (state.homebrewOnly && !item.homebrew) return false;
        return !state.craftableOnly || canCraftNow(char, item, catalog.allItems);
    });
    const sort = state.sort === 'value' && !canSortByValue(state.selectedCategories) ? 'relevance' : state.sort;
    return { list: sortGoods(list, sort, { scores, searching }), sort, searching, owned };
};
