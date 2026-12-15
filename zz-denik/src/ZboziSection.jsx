import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
    ArrowUpDown, Backpack, Clock, Coins, Crosshair, Filter, FlaskConical, HandCoins, Hammer,
    Search, Shield, Shirt, ShoppingBag, Sparkles, Star, Sword, Wrench, X
} from 'lucide-react';
import SectionHeader from './components/common/SectionHeader';
import { CATEGORY_ORDER, useCatalog } from './context/CatalogContext';
import { hapticTick } from './native/platform';
import { itemFromCatalog } from './utils/gear';
import { formatCoins, moneyToCopper } from './utils/money';
import { scoreFields } from './utils/search';
import { DidYouMean } from './components/common/Highlight';
import { planCraft } from './utils/crafting';
import CraftingModal from './components/crafting/CraftingModal';
import CartPanel from './components/zbozi/CartPanel';
import CategoryChips, { Chip, ChipRow } from './components/zbozi/CategoryChips';
import GoodsRow from './components/zbozi/GoodsRow';
import GoodsDetailSheet from './components/zbozi/GoodsDetailSheet';
import GoodsFilterSheet from './components/zbozi/GoodsFilterSheet';
import {
    ALL_CATEGORY, PAGE_SIZE, backpackCounts, canAfford, canSortByValue, countInBackpack,
    hasCraftMaterials, itemCopper, normalizeBrowseState, sortGoods
} from './components/zbozi/goodsFormat';
import {
    MANY_THINGS_CATEGORIES, MANY_THINGS_MAX_WP, MANY_THINGS_RANK_LABELS, getManyThingsWpCost
} from './components/zbozi/manyThings';
import {
    characterTalentOptions, groupTalentOptions, groupToolOptions, itemMatchesTalents, itemMatchesTools, keepKnownValues,
    talentFilterOptions, toolFilterOptions
} from './components/zbozi/talentFilter';

const BROWSE_STATE_KEY = 'fl_goods_browse_state';

const loadBrowseState = () => {
    try {
        return normalizeBrowseState(JSON.parse(localStorage.getItem(BROWSE_STATE_KEY) || '{}'));
    } catch {
        return normalizeBrowseState({});
    }
};

const CATEGORY_ICONS = {
    [ALL_CATEGORY]: ShoppingBag,
    'Zboží': ShoppingBag,
    'Zbraně nablízko': Sword,
    'Střelné zbraně': Crosshair,
    'Zbroj': Shield,
    'Oblečení': Shirt,
    'Suroviny': Hammer,
    'Lektvary': FlaskConical,
    'Služby': HandCoins
};

const CATEGORY_SHORT_LABELS = {
    'Zbraně nablízko': 'Nablízko',
    'Střelné zbraně': 'Střelné'
};

const CATEGORY_FILTER_KEYS = {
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

const SORT_LABELS = {
    relevance: 'Shoda',
    name: 'Název',
    priceAsc: 'Cena ↑',
    priceDesc: 'Cena ↓',
    value: 'Hodnota'
};

/* „Můžu vyrobit“: postava má talent a všetky suroviny na 1 kus v batohu
   (pri „X nebo Y“ stačí ktorákoľvek varianta). Recept so surovinou, ktorú appka
   nevie overiť (ručná), sem nepatrí – tlačidlo Vyrobit však ostáva. */
const canCraftNow = (char, item, catalog) => {
    if (!hasCraftMaterials(item)) return false;
    let choices = {};
    let plan = planCraft({ char, recipe: item, catalog, quantity: 1, choices });
    if (plan.reasons.some(reason => reason.startsWith('Chybí talent') || reason.startsWith('Talent '))) return false;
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

const scoreGoods = (query, item) => scoreFields(query, [
    { text: item.Předmět, weight: 1 },
    { text: item.Vlastnosti, weight: 0.5 },
    { text: item.Účinek, weight: 0.4 },
    { text: item.Poznámky, weight: 0.3 },
    { text: item.Category, weight: 0.3 }
]);

const toggleSelection = (selectedValues, value) => (
    selectedValues.includes(value)
        ? selectedValues.filter(item => item !== value)
        : [...selectedValues, value]
);

const materialMatchesCategory = (materialText, category) => {
    const s = (materialText || '').toLowerCase();
    if (category === 'Železo/Ocel') return s.includes('želez') || s.includes('ocel');
    if (category === 'Dřevo') return s.includes('dřev');
    if (category === 'Kůže/Useň') return s.includes('usn') || s.includes('kůž') || s.includes('kúž');
    if (category === 'Látka/Příze') return s.includes('látk') || s.includes('příz');
    if (category === 'Zlato') return s.includes('zlat');
    if (category === 'Stříbro') return s.includes('stříb');
    if (category === 'Byliny') return s.includes('bylin') || s.includes('rostlin');
    if (category === 'Kámen/Písek') return s.includes('kám') || s.includes('kamen') || s.includes('písek');
    if (category === 'Živočišná (maso/kosti)') return s.includes('maso') || s.includes('tuk') || s.includes('kost') || s.includes('roh');
    return false;
};

const MATERIAL_CATEGORIES = ['Železo/Ocel', 'Dřevo', 'Kůže/Useň', 'Látka/Příze', 'Zlato', 'Stříbro', 'Byliny', 'Kámen/Písek', 'Živočišná (maso/kosti)'];

const isPresent = (value) => Boolean(value) && value !== '–' && value !== '-';

const rankBy = (rules) => (value) => {
    const s = String(value).toLowerCase();
    const index = rules.findIndex(parts => parts.some(part => s.includes(part)));
    return index === -1 ? rules.length : index;
};
const weightRank = rankBy([['drobn'], ['lehk'], ['norm'], ['těžk']]);
const rarityRank = rankBy([['běžn'], ['neobvyk'], ['vzácn'], ['epick']]);
const timeRank = rankBy([['čtvrt'], ['den', 'dny'], ['týden', 'týdny']]);

const resultsWord = (count) => {
    if (count === 1) return 'výsledek';
    if (count >= 2 && count <= 4) return 'výsledky';
    return 'výsledků';
};

const ZboziSection = ({ addItemToInventory, equipItem, onBuyToInventory, char, onBargain, onCraft, manyThingsCharacterRank = 0, willpower = null, psychicPower = false }) => {
    const { itemsByCategory, allItems } = useCatalog();
    const [initialBrowseState] = useState(loadBrowseState);
    const [search, setSearch] = useState(initialBrowseState.search);
    const [selectedCategories, setSelectedCategories] = useState(initialBrowseState.selectedCategories);
    const [savedTalentFilter, setTalentFilter] = useState(initialBrowseState.talentFilter);
    const [savedToolFilter, setToolFilter] = useState(initialBrowseState.toolFilter);
    const [materialFilter, setMaterialFilter] = useState(initialBrowseState.materialFilter);
    const [weightFilter, setWeightFilter] = useState(initialBrowseState.weightFilter);
    const [rarityFilter, setRarityFilter] = useState(initialBrowseState.rarityFilter);
    const [zbrojFilter, setZbrojFilter] = useState(initialBrowseState.zbrojFilter);
    const [damageFilter, setDamageFilter] = useState(initialBrowseState.damageFilter);
    const [timeFilter, setTimeFilter] = useState(initialBrowseState.timeFilter);
    const [handsFilter, setHandsFilter] = useState(initialBrowseState.handsFilter);
    const [manyThingsRank, setManyThingsRank] = useState(initialBrowseState.manyThingsRank);
    const [manyThingsWp, setManyThingsWp] = useState(initialBrowseState.manyThingsWp);
    const [craftableOnly, setCraftableOnly] = useState(initialBrowseState.craftableOnly);
    const [affordableOnly, setAffordableOnly] = useState(initialBrowseState.affordableOnly);
    const [ownedOnly, setOwnedOnly] = useState(initialBrowseState.ownedOnly);
    const [homebrewOnly, setHomebrewOnly] = useState(initialBrowseState.homebrewOnly);
    const [sort, setSort] = useState(initialBrowseState.sort);
    const [showFilterSheet, setShowFilterSheet] = useState(false);
    const [detailItem, setDetailItem] = useState(null);
    const [craftRecipe, setCraftRecipe] = useState(null);
    const [cart, setCart] = useState([]);
    const [page, setPage] = useState({ key: '', limit: PAGE_SIZE });

    const canCraft = Boolean(onCraft && char);
    const craftFilterOn = canCraft && craftableOnly;
    const purse = moneyToCopper(char?.money);
    const ownedCounts = useMemo(() => backpackCounts(char?.inventory), [char?.inventory]);

    // Uložené hodnoty, ktoré už nie sú talentom či nástrojom v katalógu (starý tvar „Kovář, Lukař“), sa zahodia.
    const allTalentOptions = useMemo(() => talentFilterOptions(allItems), [allItems]);
    const allToolOptions = useMemo(() => toolFilterOptions(allItems), [allItems]);
    const talentFilter = useMemo(() => keepKnownValues(savedTalentFilter, allTalentOptions), [savedTalentFilter, allTalentOptions]);
    const toolFilter = useMemo(() => keepKnownValues(savedToolFilter, allToolOptions), [savedToolFilter, allToolOptions]);

    useEffect(() => {
        localStorage.setItem(BROWSE_STATE_KEY, JSON.stringify({
            search,
            selectedCategories,
            talentFilter,
            toolFilter,
            materialFilter,
            weightFilter,
            rarityFilter,
            zbrojFilter,
            damageFilter,
            timeFilter,
            handsFilter,
            manyThingsRank,
            manyThingsWp,
            craftableOnly,
            affordableOnly,
            ownedOnly,
            homebrewOnly,
            sort
        }));
    }, [search, selectedCategories, talentFilter, toolFilter, materialFilter, weightFilter, rarityFilter, zbrojFilter, damageFilter, timeFilter, handsFilter, manyThingsRank, manyThingsWp, craftableOnly, affordableOnly, ownedOnly, homebrewOnly, sort]);

    /* --- Košík --- */

    const addToCart = useCallback((item) => {
        setCart(prev => {
            const existing = prev.findIndex(c => c.Předmět === item.Předmět);
            if (existing !== -1) {
                const updated = [...prev];
                updated[existing] = { ...updated[existing], qty: updated[existing].qty + 1 };
                return updated;
            }
            return [...prev, { ...item, qty: 1 }];
        });
        hapticTick(15);
    }, []);

    const removeFromCart = (index) => {
        setCart(prev => {
            const updated = [...prev];
            if (updated[index].qty > 1) {
                updated[index] = { ...updated[index], qty: updated[index].qty - 1 };
            } else {
                updated.splice(index, 1);
            }
            return updated;
        });
    };

    const incrementCart = (index) => {
        setCart(prev => {
            const updated = [...prev];
            updated[index] = { ...updated[index], qty: updated[index].qty + 1 };
            return updated;
        });
    };

    const completelyRemoveCart = (index) => {
        setCart(prev => prev.filter((_, itemIndex) => itemIndex !== index));
    };

    const clearCart = () => setCart([]);

    /* --- Katalóg a kategórie --- */

    const dataMap = useMemo(() => ({
        [ALL_CATEGORY]: allItems,
        ...itemsByCategory
    }), [allItems, itemsByCategory]);

    const categories = useMemo(() => {
        const importedCategories = Object.keys(itemsByCategory).filter(id => !CATEGORY_ORDER.includes(id)).sort();
        return [ALL_CATEGORY, ...CATEGORY_ORDER, ...importedCategories]
            .map(id => ({
                id,
                label: CATEGORY_SHORT_LABELS[id] || id,
                icon: CATEGORY_ICONS[id] || ShoppingBag,
                count: (dataMap[id] || []).filter(item => item.Předmět && item.Předmět !== 'Předmět').length
            }))
            .filter(category => category.id === ALL_CATEGORY || category.count > 0);
    }, [dataMap, itemsByCategory]);

    const currentData = useMemo(() => {
        if (selectedCategories.includes(ALL_CATEGORY)) return dataMap[ALL_CATEGORY] || [];
        return selectedCategories.flatMap(category => dataMap[category] || []);
    }, [dataMap, selectedCategories]);

    const distinct = (field, rank) => {
        const values = Array.from(new Set(currentData.map(item => item[field]).filter(isPresent)));
        return rank ? values.sort((a, b) => rank(a) - rank(b)) : values.sort();
    };

    const talents = useMemo(() => talentFilterOptions(currentData), [currentData]);
    const tools = useMemo(() => toolFilterOptions(currentData), [currentData]);
    const myTalents = useMemo(() => characterTalentOptions(talents, char), [talents, char]);
    const weights = useMemo(() => distinct('Váha', weightRank), [currentData]);
    const rarities = useMemo(() => distinct('Dostupnost', rarityRank), [currentData]);
    const zbrojValues = useMemo(() => distinct('Zbroj', value => parseInt(value, 10)), [currentData]);
    const damages = useMemo(() => distinct('Zranění', value => parseInt(value, 10)), [currentData]);
    const hands = useMemo(() => distinct('Ruce'), [currentData]);
    const times = useMemo(() => distinct('Čas', timeRank), [currentData]);
    const materials = useMemo(() => MATERIAL_CATEGORIES.filter(category => (
        currentData.some(item => isPresent(item.Suroviny) && materialMatchesCategory(item.Suroviny, category))
    )).sort(), [currentData]);

    // Položky, ktoré postava teraz dokáže vyrobiť (počíta sa len pri zapnutom filtri).
    const craftableSet = useMemo(() => {
        if (!craftFilterOn) return null;
        return new Set(allItems.filter(item => canCraftNow(char, item, allItems)));
    }, [craftFilterOn, char, allItems]);

    const searching = search.trim().length > 0;
    const valueSortAvailable = canSortByValue(selectedCategories);
    const effectiveSort = sort === 'value' && !valueSortAvailable ? 'relevance' : sort;

    const filteredData = useMemo(() => {
        const searchScores = new Map();

        const data = currentData.filter(item => {
            if (!item.Předmět || item.Předmět === 'Předmět') return false;

            // Hľadanie bez diakritiky a s toleranciou preklepov; názov má prednosť pred popisom.
            const score = searching ? scoreGoods(search, item) : 1;
            searchScores.set(item, score);
            if (score <= 0) return false;

            // Jednotlivé talenty a nástroje; „Kovář, Lukař“ patrí pod Kovář aj pod Lukař.
            if (!itemMatchesTalents(item, talentFilter)) return false;
            if (!itemMatchesTools(item, toolFilter)) return false;
            if (weightFilter.length > 0 && !weightFilter.includes(item.Váha)) return false;
            if (rarityFilter.length > 0 && !rarityFilter.includes(item.Dostupnost)) return false;
            if (zbrojFilter.length > 0 && !zbrojFilter.includes(item.Zbroj)) return false;
            if (damageFilter.length > 0 && !damageFilter.includes(item.Zranění)) return false;
            if (handsFilter.length > 0 && !handsFilter.includes(item.Ruce)) return false;
            if (timeFilter.length > 0 && !timeFilter.includes(item.Čas)) return false;
            if (materialFilter.length > 0 && !materialFilter.some(category => materialMatchesCategory(item.Suroviny, category))) return false;
            if (manyThingsRank > 0) {
                const cost = getManyThingsWpCost(item, manyThingsRank, psychicPower);
                if (cost === null || (manyThingsWp !== null && cost > manyThingsWp)) return false;
            }
            if (craftableSet && !craftableSet.has(item)) return false;
            // „Na co mám“: len položky s číselnou cenou do výšky mešca.
            if (affordableOnly && canAfford(item, purse) !== true) return false;
            if (ownedOnly && countInBackpack(ownedCounts, item) === 0) return false;
            if (homebrewOnly && !item.homebrew) return false;
            return true;
        });

        return sortGoods(data, effectiveSort, { scores: searchScores, searching });
    }, [search, searching, currentData, talentFilter, toolFilter, materialFilter, weightFilter, rarityFilter, zbrojFilter, damageFilter, handsFilter, timeFilter, manyThingsRank, manyThingsWp, psychicPower, craftableSet, affordableOnly, purse, ownedOnly, ownedCounts, homebrewOnly, effectiveSort]);

    // Keď v zvolených kategóriách nič nie je, koľko by sa našlo vo všetkých.
    const otherCategoryMatches = useMemo(() => {
        if (!searching || filteredData.length > 0 || selectedCategories.includes(ALL_CATEGORY)) return 0;
        return (dataMap[ALL_CATEGORY] || []).filter(item => item.Předmět && scoreGoods(search, item) > 0).length;
    }, [search, searching, filteredData.length, selectedCategories, dataMap]);

    /* --- Filtre v paneli --- */

    const allowedFilterKeys = new Set(selectedCategories.flatMap(category => CATEGORY_FILTER_KEYS[category] || CATEGORY_FILTER_KEYS[ALL_CATEGORY]));
    /* Talenty v skupinách (Tvoje talenty · Obecné · Povolání) a akcia „Jen moje talenty“. */
    const myTalentsSelected = myTalents.length > 0
        && talentFilter.length === myTalents.length
        && myTalents.every(name => talentFilter.includes(name));
    const talentGroupExtras = (options) => ({
        sections: groupTalentOptions(options, char),
        action: char && myTalents.length > 0 ? {
            label: 'Jen moje talenty',
            active: myTalentsSelected,
            onClick: () => setTalentFilter(myTalentsSelected ? [] : myTalents)
        } : null,
        note: char && myTalents.length === 0 ? 'Žádný z tvých talentů tu nic nevyrábí.' : ''
    });

    const filterGroups = [
        { key: 'weight', label: 'Váha', icon: Shield, selectedValues: weightFilter, setter: setWeightFilter, options: weights },
        { key: 'rarity', label: 'Dostupnost', icon: Clock, selectedValues: rarityFilter, setter: setRarityFilter, options: rarities },
        { key: 'talent', label: 'Talent', icon: Star, selectedValues: talentFilter, setter: setTalentFilter, options: talents },
        { key: 'tool', label: 'Nástroje, dílny a místa', icon: Wrench, selectedValues: toolFilter, setter: setToolFilter, options: tools },
        { key: 'material', label: 'Materiál', icon: Hammer, selectedValues: materialFilter, setter: setMaterialFilter, options: materials },
        { key: 'zbroj', label: 'Zbroj', icon: Shield, selectedValues: zbrojFilter, setter: setZbrojFilter, options: zbrojValues },
        { key: 'damage', label: 'Zranění', icon: Sword, selectedValues: damageFilter, setter: setDamageFilter, options: damages },
        { key: 'hands', label: 'Ruce', icon: HandCoins, selectedValues: handsFilter, setter: setHandsFilter, options: hands },
        { key: 'time', label: 'Čas výroby', icon: Clock, selectedValues: timeFilter, setter: setTimeFilter, options: times }
    ].filter(group => (group.options.length > 0 || group.selectedValues.length > 0) && allowedFilterKeys.has(group.key))
        .map(group => {
            const options = Array.from(new Set([...group.options, ...group.selectedValues]));
            return {
                ...group,
                options,
                onToggle: (option) => group.setter(prev => toggleSelection(prev, option)),
                onClear: () => group.setter([]),
                ...(group.key === 'talent' ? talentGroupExtras(options) : {}),
                // Nástroje · Dílny · Místa
                ...(group.key === 'tool' ? { sections: groupToolOptions(options) } : {})
            };
        });

    const groupFilterCount = filterGroups.reduce((sum, group) => sum + group.selectedValues.length, 0);
    const sheetFilterCount = groupFilterCount + (manyThingsRank > 0 ? 1 : 0);

    const resetSheetFilters = () => {
        setTalentFilter([]);
        setToolFilter([]);
        setMaterialFilter([]);
        setWeightFilter([]);
        setRarityFilter([]);
        setZbrojFilter([]);
        setDamageFilter([]);
        setHandsFilter([]);
        setTimeFilter([]);
        setManyThingsRank(0);
        setManyThingsWp(null);
    };

    const resetAllFilters = () => {
        resetSheetFilters();
        setCraftableOnly(false);
        setAffordableOnly(false);
        setOwnedOnly(false);
        setHomebrewOnly(false);
    };

    const quickFilterCount = (craftFilterOn ? 1 : 0) + (affordableOnly ? 1 : 0) + (ownedOnly ? 1 : 0) + (homebrewOnly ? 1 : 0);
    const anyFilterActive = sheetFilterCount + quickFilterCount > 0;

    const activeFilterChips = [
        ...(manyThingsRank > 0 ? [{
            key: 'many-things',
            label: `Cesta mnoha věcí ${MANY_THINGS_RANK_LABELS[manyThingsRank]}${manyThingsWp !== null ? ` · ${manyThingsWp} VŮLE` : ''}`,
            remove: () => { setManyThingsRank(0); setManyThingsWp(null); }
        }] : []),
        ...filterGroups.flatMap(group => group.selectedValues.map(value => ({
            key: `${group.key}-${value}`,
            label: value,
            remove: () => group.setter(prev => prev.filter(item => item !== value))
        })))
    ];

    // Postava bez talentu vidí Cestu mnoha věcí iba v paneli a iba pri vhodných kategóriách.
    const showManyThingsInSheet = manyThingsCharacterRank > 0 || manyThingsRank > 0 || selectedCategories.some(category => (
        category === ALL_CATEGORY || MANY_THINGS_CATEGORIES[3].includes(category)
    ));
    const manyThingsSheetProps = showManyThingsInSheet ? {
        rank: manyThingsRank,
        wp: manyThingsWp,
        characterRank: manyThingsCharacterRank,
        willpower,
        psychicPower,
        wpOptions: Array.from({ length: MANY_THINGS_MAX_WP }, (_, index) => index + 1),
        onRankChange: (rank) => {
            setManyThingsRank(rank);
            if (rank === 0) setManyThingsWp(null);
        },
        onWpChange: setManyThingsWp
    } : null;

    const toggleCategory = (category) => {
        setSelectedCategories(prev => {
            if (category === ALL_CATEGORY) return [ALL_CATEGORY];
            const withoutAll = prev.filter(item => item !== ALL_CATEGORY);
            const next = withoutAll.includes(category)
                ? withoutAll.filter(item => item !== category)
                : [...withoutAll, category];
            return next.length > 0 ? next : [ALL_CATEGORY];
        });
    };

    /* --- Stránkovanie: 40 riadkov, pri zmene hľadania či filtrov znova od 40 --- */

    const listKey = JSON.stringify([
        search, selectedCategories, talentFilter, toolFilter, materialFilter, weightFilter, rarityFilter, zbrojFilter,
        damageFilter, timeFilter, handsFilter, manyThingsRank, manyThingsWp, craftableOnly, affordableOnly,
        ownedOnly, homebrewOnly, effectiveSort
    ]);
    const limit = page.key === listKey ? page.limit : PAGE_SIZE;
    const visibleItems = filteredData.slice(0, limit);
    const showMore = () => setPage({ key: listKey, limit: limit + PAGE_SIZE });

    /* --- Detail a akcie --- */

    const openDetail = useCallback((item) => setDetailItem(item), []);
    const closeDetail = useCallback(() => setDetailItem(null), []);

    const buyItem = (item) => {
        if (!onBuyToInventory?.([item], itemCopper(item))) return;
        hapticTick(25);
        setDetailItem(null);
    };

    const buyAndEquip = (item) => {
        if (!equipItem?.(item)) return;
        hapticTick(25);
        setDetailItem(null);
    };

    const takeFree = (item) => {
        // Zdarma do batohu (kořist, dar) – s úplnými hodnotami z katalogu.
        addItemToInventory?.(itemFromCatalog(item));
        setDetailItem(null);
    };

    const showCategoryInRows = selectedCategories.includes(ALL_CATEGORY) || selectedCategories.length > 1;
    const detailManyThingsRank = manyThingsRank || manyThingsCharacterRank;
    const detailWpCost = detailItem && detailManyThingsRank > 0
        ? getManyThingsWpCost(detailItem, detailManyThingsRank, psychicPower)
        : null;

    const sortOptions = ['relevance', 'name', 'priceAsc', 'priceDesc', ...(valueSortAvailable ? ['value'] : [])];

    return (
        <section id="zbozi-section" className={`scroll-mt-20 animate-in fade-in slide-in-from-bottom-4 duration-500 ${cart.length > 0 ? 'pb-[34rem]' : ''}`}>
            <SectionHeader title="Zboží a Služby" icon={ShoppingBag} />

            {/* Prilepená hlavička: hľadanie · Filtry · radenie */}
            <div
                className="sticky z-30 -mx-4 border-b border-fl-paper bg-fl-paper-bright/95 px-4 py-2 backdrop-blur"
                style={{ top: 'var(--app-header-height)' }}
            >
                <div className="flex h-11 gap-2">
                    <label className="relative min-w-0 flex-1">
                        <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-fl-primary" size={16} aria-hidden="true" />
                        <input
                            type="search"
                            placeholder="Hledat…"
                            aria-label="Hledat zboží"
                            className="h-full w-full rounded-lg border border-fl-border bg-fl-card pl-9 pr-2 text-sm text-fl-surface placeholder:text-fl-text-muted focus:border-fl-primary focus:outline-none"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </label>
                    <button
                        type="button"
                        onClick={() => setShowFilterSheet(true)}
                        aria-haspopup="dialog"
                        aria-label={sheetFilterCount > 0 ? `Filtry, aktivních ${sheetFilterCount}` : 'Filtry'}
                        className={`flex shrink-0 items-center gap-1.5 rounded-lg border px-3 text-xs font-bold uppercase tracking-wide transition-colors ${
                            sheetFilterCount > 0
                                ? 'border-fl-primary bg-fl-primary text-white'
                                : 'border-fl-border bg-fl-card text-fl-surface hover:border-fl-primary'
                        }`}
                    >
                        <Filter size={16} aria-hidden="true" />
                        <span className="hidden min-[360px]:inline">Filtry</span>
                        {sheetFilterCount > 0 && (
                            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1 text-[11px] text-fl-primary">
                                {sheetFilterCount}
                            </span>
                        )}
                    </button>
                    <label className="relative shrink-0">
                        <ArrowUpDown className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-fl-primary" size={14} aria-hidden="true" />
                        <select
                            value={effectiveSort}
                            onChange={(e) => setSort(e.target.value)}
                            aria-label="Řazení"
                            className="h-full w-[6.5rem] appearance-none rounded-lg border border-fl-border bg-fl-card pl-7 pr-2 text-xs font-bold text-fl-surface focus:border-fl-primary focus:outline-none"
                        >
                            {sortOptions.map(option => (
                                <option key={option} value={option}>
                                    {option === 'relevance' && !searching ? 'Výchozí' : SORT_LABELS[option]}
                                </option>
                            ))}
                        </select>
                    </label>
                </div>
            </div>

            <div className="mt-3 space-y-2">
                <CategoryChips categories={categories} selected={selectedCategories} onToggle={toggleCategory} />

                <ChipRow label="Rychlé filtry">
                    {canCraft && (
                        <Chip active={craftableOnly} onClick={() => setCraftableOnly(prev => !prev)} icon={Hammer} title="Talent a suroviny v batohu">
                            Můžu vyrobit
                        </Chip>
                    )}
                    <Chip active={affordableOnly} onClick={() => setAffordableOnly(prev => !prev)} icon={Coins} title="Cena do výše měšce">
                        Na co mám
                    </Chip>
                    <Chip active={ownedOnly} onClick={() => setOwnedOnly(prev => !prev)} icon={Backpack}>
                        Mám v batohu
                    </Chip>
                    <Chip active={homebrewOnly} onClick={() => setHomebrewOnly(prev => !prev)} icon={Sparkles}>
                        Homebrew
                    </Chip>
                    {manyThingsCharacterRank > 0 && (
                        <Chip
                            active={manyThingsRank > 0}
                            onClick={() => {
                                setManyThingsRank(prev => (prev > 0 ? 0 : manyThingsCharacterRank));
                                setManyThingsWp(null);
                            }}
                            icon={Backpack}
                        >
                            Cesta mnoha věcí {MANY_THINGS_RANK_LABELS[manyThingsCharacterRank]}
                        </Chip>
                    )}
                </ChipRow>

                {activeFilterChips.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-fl-text-muted">Aktivní:</span>
                        {activeFilterChips.map(chip => (
                            <button
                                key={chip.key}
                                type="button"
                                onClick={chip.remove}
                                aria-label={`Zrušit filtr ${chip.label}`}
                                className="flex min-h-8 items-center gap-1 rounded-full border border-fl-primary/40 bg-fl-primary/10 px-2.5 text-[11px] font-bold text-fl-primary hover:bg-fl-primary hover:text-white"
                            >
                                {chip.label} <X size={11} aria-hidden="true" />
                            </button>
                        ))}
                    </div>
                )}

                <div className="flex min-h-8 flex-wrap items-center justify-between gap-x-3 gap-y-1">
                    <p className="text-sm text-fl-text-muted">
                        <span className="font-bold text-fl-surface">{filteredData.length} {resultsWord(filteredData.length)}</span>
                        {' · '}v měšci <span className="font-mono font-bold text-fl-surface">{formatCoins(purse)}</span>
                    </p>
                    <div className="flex items-center gap-3">
                        {searching && (
                            <button type="button" onClick={() => setSearch('')} className="min-h-8 text-[11px] font-bold uppercase tracking-wider text-fl-primary hover:text-fl-primary-hover">
                                Zrušit hledání
                            </button>
                        )}
                        {anyFilterActive && (
                            <button type="button" onClick={resetAllFilters} className="min-h-8 text-[11px] font-bold uppercase tracking-wider text-red-600 hover:text-red-500">
                                Vyčistit filtry
                            </button>
                        )}
                    </div>
                </div>
            </div>

            <ul className="mt-2 space-y-2">
                {visibleItems.map(item => (
                    <GoodsRow
                        key={item.id || `${item.Category}-${item.Předmět}`}
                        item={item}
                        query={search}
                        affordable={canAfford(item, purse)}
                        ownedCount={countInBackpack(ownedCounts, item)}
                        wpCost={manyThingsRank > 0 ? getManyThingsWpCost(item, manyThingsRank, psychicPower) : null}
                        showCategory={showCategoryInRows}
                        onOpen={openDetail}
                    />
                ))}
            </ul>

            {filteredData.length > limit && (
                <button
                    type="button"
                    onClick={showMore}
                    className="mt-3 min-h-11 w-full rounded-lg border border-fl-border bg-fl-card text-xs font-bold uppercase tracking-wide text-fl-primary hover:border-fl-primary"
                >
                    Zobrazit další ({filteredData.length - limit})
                </button>
            )}

            {filteredData.length === 0 && (
                <div className="mt-2 rounded-lg border border-fl-paper bg-fl-paper-bright px-4 py-12 text-center text-fl-text-muted">
                    <ShoppingBag size={48} className="mx-auto mb-4 opacity-20" aria-hidden="true" />
                    <p className="font-bold text-fl-surface">Žádné předměty nenalezeny</p>
                    <p className="mt-1 text-sm">Zkuste upravit hledaný výraz nebo filtry.</p>
                    {searching && (
                        <DidYouMean
                            className="mt-3"
                            names={(dataMap[ALL_CATEGORY] || []).map(item => item.Předmět).filter(Boolean)}
                            query={search}
                            onPick={setSearch}
                        />
                    )}
                    {searching && otherCategoryMatches > 0 && (
                        <button
                            type="button"
                            onClick={() => setSelectedCategories([ALL_CATEGORY])}
                            className="mt-3 block min-h-10 w-full text-sm font-bold text-fl-primary underline underline-offset-2"
                        >
                            Ve všech kategoriích: {otherCategoryMatches} {resultsWord(otherCategoryMatches)}
                        </button>
                    )}
                    {(searching || anyFilterActive) && (
                        <button
                            type="button"
                            onClick={() => { setSearch(''); resetAllFilters(); }}
                            className="mt-4 min-h-11 rounded-full border border-fl-primary/40 px-5 text-xs font-bold uppercase tracking-wider text-fl-primary transition-colors hover:bg-fl-primary hover:text-white active:bg-fl-primary/80"
                        >
                            Vymazat hledání a filtry
                        </button>
                    )}
                </div>
            )}

            <CartPanel
                cart={cart}
                removeFromCart={removeFromCart}
                incrementCart={incrementCart}
                completelyRemoveCart={completelyRemoveCart}
                clearCart={clearCart}
                onBuyToInventory={onBuyToInventory}
                char={char}
                onBargain={onBargain}
            />

            {showFilterSheet && (
                <GoodsFilterSheet
                    groups={filterGroups}
                    manyThings={manyThingsSheetProps}
                    resultCount={filteredData.length}
                    activeCount={sheetFilterCount}
                    onReset={resetSheetFilters}
                    onClose={() => setShowFilterSheet(false)}
                />
            )}

            {detailItem && (
                <GoodsDetailSheet
                    item={detailItem}
                    char={char}
                    purseCopper={purse}
                    ownedCount={countInBackpack(ownedCounts, detailItem)}
                    inCartCount={cart.find(entry => entry.Předmět === detailItem.Předmět)?.qty || 0}
                    manyThings={detailWpCost !== null ? { rank: detailManyThingsRank, cost: detailWpCost } : null}
                    onClose={closeDetail}
                    onBuy={buyItem}
                    onBuyAndEquip={equipItem ? buyAndEquip : null}
                    onFree={takeFree}
                    onAddToCart={addToCart}
                    onCraft={canCraft ? setCraftRecipe : null}
                />
            )}

            {craftRecipe && canCraft && (
                <CraftingModal
                    char={char}
                    recipe={craftRecipe}
                    onClose={() => setCraftRecipe(null)}
                    onCraft={onCraft}
                />
            )}
        </section>
    );
};

export default ZboziSection;
