/* Zboží: celý cenník s hľadaním, filtrami, výrobou a košíkom. Bez postavy niet
   kto by nakupoval: ostane cenník, z ktorého Vypravěč rozdáva korisť. */
import React, { memo, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { useCatalog } from '../context/CatalogContext.jsx';
import { activeFilterCount, browseGoods, goodsCategories, knownFilters, scoreGoods } from '../goods/browse.js';
import { ALL_CATEGORY, canSortByValue, countInBackpack, goodsSummary, hasNumericPrice, itemCopper, PAGE_SIZE } from '../goods/goodsFormat.js';
import { getManyThingsWpCost } from '../goods/manyThings.js';
import { useChar, useHasChar } from '../state/characters.js';
import { addToCart, cartTotal, clearFilters, setBrowse, useBrowse, useCart } from '../state/goods.js';
import { openLayer } from '../state/ui.js';
import { hasPsychicPower } from '../utils/kinModel.js';
import { counted } from '../utils/format.js';
import { formatCoins, moneyToCopper } from '../utils/money.js';
import { getTalentRank } from '../utils/talents.js';
import Highlight, { DidYouMean } from '../ui/Highlight.jsx';
import { CatalogLoading } from '../parts/CatalogLoading.jsx';
import { Coin, COINS } from './diary/Supplies.jsx';
import useCentered from '../hooks/useCentered.js';
import BookHead from '../parts/BookHead.jsx';
import { Price } from '../parts/Price.jsx';
import { tap } from '../native/haptics.js';
import { Button, Chip, SearchField, SourceTag, cx } from '../ui/kit.jsx';
import { Armor, ArrowUpDown, Backpack, Bow, Coins, Filter, FlaskConical, Hammer, HandCoins, Leaf, Package, Plus, Shirt, ShoppingCart, Sparkles, Star, Sword } from '../ui/icons.jsx';

export const CATEGORY_ICON = {
    [ALL_CATEGORY]: Package, 'Zboží': Backpack, 'Zbraně nablízko': Sword, 'Střelné zbraně': Bow, 'Zbroj': Armor, 'Oblečení': Shirt, 'Suroviny': Leaf, 'Lektvary': FlaskConical, 'Služby': HandCoins
};
const SORTS = [
    { id: 'relevance', label: 'jak jdou v ceníku' },
    { id: 'name', label: 'podle abecedy' },
    { id: 'priceAsc', label: 'od nejlevnějších' },
    { id: 'priceDesc', label: 'od nejdražších' },
    { id: 'value', label: 'od nejsilnějších' }
];

const Row = memo(({ item, query, purse, owned, wpCost, showCategory, inCart, shopping }) => {
    const Icon = CATEGORY_ICON[item.Category] || Package;
    const summary = goodsSummary(item);
    const expensive = hasNumericPrice(item) && itemCopper(item) > purse;
    return (
        <li className="flex items-center gap-1 border-t border-fl-border/45 first:border-0">
            <button type="button" onClick={() => { tap(); openLayer('good', { item }); }} className="press flex min-h-[62px] min-w-0 flex-1 items-center gap-3 py-2 text-left">
                {showCategory && <Icon size={24} className="shrink-0 text-fl-primary" aria-label={item.Category} />}
                <span className="min-w-0 flex-1">
                    <b className="block text-[17px] leading-[1.15]"><Highlight text={item.Předmět} query={query} />{item.homebrew && <SourceTag source="homebrew" className="ml-1.5 align-[2px]" />}</b>
                    {summary && <span className="line-clamp-2 text-[14px] leading-snug text-fl-text-muted">{summary}</span>}
                    {(owned > 0 || wpCost !== null) && (
                        <span className="flex flex-wrap gap-x-3 text-[13.5px] font-bold leading-snug">
                            {owned > 0 && <span className="text-fl-good">máš {owned}×</span>}
                            {wpCost !== null && <span className="text-fl-will">{counted(wpCost, ['Vůle', 'Vůle', 'Vůlí'])} z tlumoku</span>}
                        </span>
                    )}
                </span>
            </button>
            {shopping ? (
                <button type="button" onClick={() => { tap('medium'); addToCart(item); }} aria-label={`${item.Předmět} do košíku`} className={cx('press relative flex min-h-[48px] min-w-[58px] shrink-0 items-center justify-center px-2 cut-block-alt', inCart ? 'bg-fl-primary text-white' : 'bg-fl-paper', expensive && !inCart && 'opacity-60')}>
                    {hasNumericPrice(item) ? <Price price={{ ...item.price, per: '' }} /> : <Plus size={20} />}
                    {inCart > 0 && <b className="absolute -top-px left-1 text-[12px] leading-none">{inCart}×</b>}
                </button>
            ) : hasNumericPrice(item) && <span className="shrink-0 pl-2"><Price price={{ ...item.price, per: '' }} /></span>}
        </li>
    );
});
Row.displayName = 'Row';

const CartBar = () => {
    const lines = useCart();
    if (lines.length === 0) return null;
    const count = lines.reduce((sum, line) => sum + line.qty, 0);
    return (
        <div className="floating-cart-panel pointer-events-none fixed inset-x-0 z-30 px-3.5 md:pl-[calc(var(--app-rail-width)+1rem)]">
            <button type="button" onClick={() => { tap(); openLayer('cart'); }} className="press pointer-events-auto mx-auto flex min-h-[56px] w-full max-w-md animate-ink-in items-center gap-3 bg-[#8a4513] px-4 text-[#fbf1dc] cut-block">
                <ShoppingCart size={23} />
                <span className="min-w-0 flex-1 text-left text-[17px] font-bold">Košík, {count} ks</span>
                <span className="font-display text-[22px] font-semibold leading-none">{formatCoins(cartTotal(lines))}</span>
            </button>
        </div>
    );
};

const Goods = () => {
    const { itemsByCategory, allItems, isReady } = useCatalog();
    const char = useChar();
    const shopping = useHasChar();
    const saved = useBrowse();
    const cart = useCart();
    const [limit, setLimit] = useState(PAGE_SIZE);
    const catalog = useMemo(() => ({ itemsByCategory, allItems }), [itemsByCategory, allItems]);
    // Písanie nesmie čakať na prefiltrovanie stoviek položiek.
    const deferred = useDeferredValue(saved);
    const state = useMemo(() => {
        const known = knownFilters(deferred, allItems);
        return shopping ? known : { ...known, craftableOnly: false, affordableOnly: false, ownedOnly: false, manyThingsRank: 0 };
    }, [deferred, allItems, shopping]);
    const purse = moneyToCopper(char.money);
    const psychicPower = hasPsychicPower(char);
    const { inventory, skills, talents, attributes } = char;
    const context = useMemo(() => ({ char: { ...char, inventory, skills, talents, attributes }, purse, psychicPower }), [inventory, skills, talents, attributes, purse, psychicPower]); // eslint-disable-line react-hooks/exhaustive-deps
    const { list, sort, owned } = useMemo(() => browseGoods(state, catalog, context), [state, catalog, context]);
    const categories = useMemo(() => goodsCategories(itemsByCategory, allItems), [itemsByCategory, allItems]);
    const query = state.search.trim();
    const filters = activeFilterCount(state);
    const showCategory = state.selectedCategories.length > 1 || state.selectedCategories.includes(ALL_CATEGORY);
    const manyRank = getTalentRank(char, 'path_of_many_things');
    const inCart = useMemo(() => new Map(cart.map(line => [line.item, line.qty])), [cart]);
    const narrowed = !state.selectedCategories.includes(ALL_CATEGORY);
    const elsewhere = useMemo(() => {
        if (!narrowed || !query) return [];
        const counts = new Map();
        allItems.forEach(item => {
            if (state.selectedCategories.includes(item.Category) || scoreGoods(query, item) <= 0) return;
            counts.set(item.Category, (counts.get(item.Category) || 0) + 1);
        });
        return [...counts].sort((a, b) => b[1] - a[1]).slice(0, 3);
    }, [allItems, narrowed, query, state.selectedCategories]);

    // Zmena hľadania alebo filtra začína zoznam odznova.
    const first = useRef(true);
    useEffect(() => {
        if (first.current) { first.current = false; return; }
        setLimit(PAGE_SIZE);
    }, [state]);

    const kinds = useCentered(isReady && state.selectedCategories);
    const pickCategory = (id) => setBrowse(current => {
        if (id === ALL_CATEGORY) return { selectedCategories: [ALL_CATEGORY] };
        const others = current.selectedCategories.filter(value => value !== ALL_CATEGORY);
        const next = others.includes(id) ? others.filter(value => value !== id) : [...others, id];
        return { selectedCategories: next.length ? next : [ALL_CATEGORY] };
    });
    const flip = (key) => () => setBrowse(current => ({ [key]: !current[key] }));
    const sorts = SORTS.filter(option => option.id !== 'value' || canSortByValue(state.selectedCategories));

    return (
        <div className="mx-auto max-w-2xl pb-20">
            <BookHead title="Zboží">
                {shopping && <button type="button" onClick={() => { tap(); openLayer('money'); }} aria-label={`Měšec: ${formatCoins(purse)}`} className="press flex min-h-[44px] items-center gap-2 pl-2">
                    {COINS.map(coin => <span key={coin.id} className="flex items-center gap-1 font-display text-[19px] font-semibold leading-none"><Coin {...coin} size={17} />{Number(char.money?.[coin.id]) || 0}</span>)}
                </button>}
            </BookHead>
            <div className="sticky top-[calc(var(--app-header-height)-2px)] z-20 -mx-3.5 bg-fl-paper-bright px-3.5 pb-2 pt-1">
                <div className="flex gap-2">
                    <SearchField value={saved.search} onChange={search => setBrowse({ search })} placeholder="Meč, lano, léčení…" className="min-w-0 flex-1 dark:bg-fl-paper" />
                    <button type="button" onClick={() => { tap(); openLayer('goodsFilter'); }} aria-label={`Filtry${filters ? `, zapnuté ${filters}` : ''}`} className={cx('press relative flex w-[52px] items-center justify-center cut-block-alt', filters ? 'bg-fl-primary text-white' : 'bg-fl-paper')}>
                        <Filter size={21} />{filters > 0 && <b className="absolute right-1.5 top-1.5 text-[13px] leading-none">{filters}</b>}
                    </button>
                </div>
                <div ref={kinds} className="scrollbar-hide -mx-3.5 mt-2 flex gap-1.5 overflow-x-auto px-3.5" role="group" aria-label="Druh zboží" data-no-drag>
                    {categories.map(({ id, label, count }) => {
                        const Icon = CATEGORY_ICON[id] || Package;
                        const on = state.selectedCategories.includes(id);
                        return (
                            <button key={id} type="button" aria-pressed={on} onClick={() => { tap(); pickCategory(id); }} className={cx('press flex min-h-[44px] shrink-0 items-center gap-1.5 px-3 text-[15px] font-bold leading-none', on ? 'bg-fl-nav text-fl-nav-ink cut-block dark:bg-fl-surface dark:text-[#15130f]' : 'bg-fl-paper cut-block-alt')}>
                                <Icon size={18} className={on ? 'text-[#e7b25c] dark:text-[#8a4513]' : 'text-fl-primary'} />{label}<span className="text-[13px] font-medium opacity-80">{count}</span>
                            </button>
                        );
                    })}
                </div>
            </div>
            <div className="scrollbar-hide -mx-3.5 flex gap-1.5 overflow-x-auto px-3.5" data-no-drag>
                {shopping && <>
                    <Chip icon={Hammer} active={state.craftableOnly} onClick={flip('craftableOnly')}>Můžu vyrobit</Chip>
                    <Chip icon={Coins} active={state.affordableOnly} onClick={flip('affordableOnly')}>Na co mám</Chip>
                    <Chip icon={Backpack} active={state.ownedOnly} onClick={flip('ownedOnly')}>Mám u sebe</Chip>
                </>}
                <Chip icon={Star} active={state.homebrewOnly} onClick={flip('homebrewOnly')}>Homebrew</Chip>
                {(manyRank > 0 || state.manyThingsRank > 0) && <Chip icon={Sparkles} active={state.manyThingsRank > 0} onClick={() => setBrowse(current => ({ manyThingsRank: current.manyThingsRank ? 0 : manyRank || 1, manyThingsWp: null }))}>Z tlumoku</Chip>}
            </div>
            {!isReady ? <CatalogLoading className="py-12" /> : (
                <>
                    <div className="mt-1.5 flex min-h-[40px] items-center justify-between gap-3 text-[14.5px] text-fl-text-muted">
                        <span role="status"><b className="text-fl-surface">{list.length}</b> z {allItems.length}</span>
                        <label className="relative flex min-h-[40px] items-center gap-1.5 font-bold text-fl-primary">
                            <ArrowUpDown size={16} />{SORTS.find(option => option.id === sort)?.label}
                            <select value={sort} onChange={event => setBrowse({ sort: event.target.value })} aria-label="Řazení" className="absolute inset-0 cursor-pointer opacity-0">
                                {sorts.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
                            </select>
                        </label>
                    </div>
                    <ul>
                        {list.slice(0, limit).map(item => (
                            <Row
                                key={`${item.Category}-${item.Předmět}`}
                                item={item} query={query} purse={purse} showCategory={showCategory} shopping={shopping}
                                owned={countInBackpack(owned, item)} inCart={inCart.get(item) || 0}
                                wpCost={state.manyThingsRank > 0 ? getManyThingsWpCost(item, state.manyThingsRank, psychicPower) : null}
                            />
                        ))}
                    </ul>
                    {list.length > limit && <Button kind="paper" className="mt-2 w-full" onClick={() => setLimit(value => value + PAGE_SIZE)}>Další ({list.length - limit})</Button>}
                    {list.length === 0 && (
                        <div className="py-8 text-center">
                            <p className="font-display text-[25px] font-semibold leading-tight">{state.craftableOnly && !query ? 'Z tvých surovin nic nevyrobíš' : 'Tohle obchodník nemá'}</p>
                            {query && <DidYouMean names={allItems.map(item => item.Předmět)} query={query} onPick={search => setBrowse({ search })} className="mt-1 !text-[16px]" />}
                            {(filters > 0 || state.craftableOnly || state.affordableOnly || state.ownedOnly || state.homebrewOnly) && <Button kind="paper" size="sm" className="mt-3" onClick={() => { clearFilters(); setBrowse({ craftableOnly: false, affordableOnly: false, ownedOnly: false, homebrewOnly: false }); }}>Zrušit filtry</Button>}
                        </div>
                    )}
                    {elsewhere.length > 0 && (
                        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[14.5px] text-fl-text-muted">
                            Našlo se i jinde:
                            {elsewhere.map(([category, count]) => <Chip key={category} icon={CATEGORY_ICON[category]} onClick={() => setBrowse({ selectedCategories: [category] })}>{category} ({count})</Chip>)}
                        </div>
                    )}
                </>
            )}
            {shopping && <CartBar />}
        </div>
    );
};

export default Goods;
