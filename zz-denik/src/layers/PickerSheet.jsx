/* Výber výbavy do slotu (`target`) alebo veci do batohu: najprv vhodné kusy
   z batohu, potom katalóg (kúpiť / len zapísať) a nakoniec vlastný predmet. */
import React, { useMemo, useState } from 'react';
import { useCatalog } from '../context/CatalogContext.jsx';
import { useChar } from '../state/characters.js';
import { acquireCatalogItem, createCustomItem, equipFromPack } from '../state/actions/gear.js';
import { openLayer } from '../state/ui.js';
import { armorSlotForName, isEmptyItem, isEquippable, kindForCatalogItem, linkItemToCatalog } from '../utils/gear.js';
import { itemQty, parseWeight } from '../utils/items.js';
import { formatCoins, moneyToCopper, priceToCopper } from '../utils/money.js';
import { searchItems } from '../utils/search.js';
import { tap } from '../native/haptics.js';
import { catalogStats, itemStats } from '../parts/CatalogStats.js';
import { WEIGHTS } from '../parts/ItemFields.jsx';
import Highlight, { DidYouMean } from '../ui/Highlight.jsx';
import { CatalogLoading } from '../parts/CatalogLoading.jsx';
import Sheet from '../ui/Sheet.jsx';
import { Button, Chip, ChipRow, Hint, SearchField, Segmented, SourceTag, cx } from '../ui/kit.jsx';
import { ArrowUpRight, Filter, PencilLine, Plus } from '../ui/icons.jsx';

const SLOTS = {
    armor: { title: 'Vyber zbroj', custom: 'Vlastní zbroj', kind: 'armor', search: 'Hledat zbroj' },
    helmet: { title: 'Vyber helmu', custom: 'Vlastní helma', kind: 'helmet', search: 'Hledat helmu' },
    shield: { title: 'Vyber štít', custom: 'Vlastní štít', kind: 'shield', search: 'Hledat štít' },
    weapons: { title: 'Vyber zbraň', custom: 'Vlastní zbraň', kind: 'weapon', search: 'Hledat zbraň' },
    inventory: { title: 'Přidat do batohu', custom: 'Vlastní věc', kind: 'gear', search: 'Hledat v celém zboží' }
};
const PAGE = 40;

const PickerSheet = ({ target = null, onClose }) => {
    const { allItems, isReady } = useCatalog();
    const inventory = useChar(char => char.inventory || []);
    const purse = useChar(char => moneyToCopper(char.money));
    const meta = SLOTS[target?.slot || 'inventory'];
    const [query, setQuery] = useState('');
    const [filters, setFilters] = useState(false);
    const [weight, setWeight] = useState(null);
    const [category, setCategory] = useState(null);
    const [sort, setSort] = useState('relevance');
    const [limit, setLimit] = useState(PAGE);

    const byName = useMemo(() => new Map(allItems.map(item => [item.Předmět, item])), [allItems]);
    const fromPack = target ? inventory.filter(item => !isEmptyItem(item)).map(item => {
        if (isEquippable(item)) return item.kind === meta.kind ? { item, shown: item } : null;
        const source = byName.get(item.name.trim());
        return source && kindForCatalogItem(source) === meta.kind ? { item, shown: linkItemToCatalog(item, source), source } : null;
    }).filter(Boolean) : [];

    const catalog = useMemo(() => allItems.filter(item => {
        if (!item.Předmět || item.Category === 'Služby') return false;
        if (!target) return true;
        return meta.kind === 'weapon' ? kindForCatalogItem(item) === 'weapon' : item.Category === 'Zbroj' && armorSlotForName(item.Předmět) === meta.kind;
    }), [allItems, target, meta.kind]);
    const categories = useMemo(() => [...new Set(catalog.map(item => item.Category))], [catalog]);

    const results = useMemo(() => {
        const list = searchItems(catalog.filter(item => (weight === null || parseWeight(item.Váha) === weight) && (!category || item.Category === category)), query, item => [
            { text: item.Předmět, weight: 1 }, { text: item.Vlastnosti, weight: 0.5 }, { text: item.Účinek, weight: 0.4 }, { text: item.Category, weight: 0.3 }
        ]);
        if (sort === 'price') return [...list].sort((a, b) => priceToCopper(a.price) - priceToCopper(b.price));
        if (sort === 'value') {
            const value = (item) => Number(String(item.Zbroj || item.Zranění || '0').match(/\d+/)?.[0] || 0);
            return [...list].sort((a, b) => value(b) - value(a));
        }
        return list;
    }, [catalog, category, query, sort, weight]);

    const acquire = (item, pay, close) => {
        tap('medium');
        if (acquireCatalogItem(item, { pay, target }) && target) close();
    };
    const custom = (close) => close(() => openLayer('item', { target: createCustomItem(query.trim() || meta.custom, meta.kind, target), edit: true }));
    const change = (setter) => (value) => { setter(value); setLimit(PAGE); };

    return (
        <Sheet tall title={meta.title} subtitle={`V měšci ${formatCoins(purse)}`} onClose={onClose} footer={(close) => <Button kind="paper" icon={PencilLine} className="w-full" onClick={() => custom(close)}>{query.trim() ? `Zapsat vlastní „${query.trim()}“` : `${meta.custom} od nuly`}</Button>}>
            {(close) => (
                <>
                    {fromPack.length > 0 && (
                        <section className="mb-3">
                            <h3 className="text-[14px] font-bold text-fl-primary">Máš v batohu</h3>
                            <ul>
                                {fromPack.map(({ item, shown, source }) => (
                                    <li key={item.id} className="border-t border-fl-border/45 first:border-0">
                                        <button type="button" onClick={() => { tap('medium'); close(() => equipFromPack(item.id, { target, catalogItem: source })); }} className="press flex min-h-[54px] w-full items-center gap-3 py-1.5 text-left">
                                            <span className="min-w-0 flex-1"><b className="block truncate text-[16.5px] leading-tight">{shown.name}{itemQty(item) > 1 && ` ${itemQty(item)}×`}</b><span className="block truncate text-[14px] leading-tight text-fl-text-muted">{itemStats(shown)}</span></span>
                                            <span className="flex h-10 items-center gap-1 bg-fl-primary px-3 text-[14.5px] font-bold text-white cut-block"><ArrowUpRight size={17} />Nasadit</span>
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    )}
                    <div className="sticky top-0 z-10 -mx-4 bg-fl-card px-4 pb-2">
                        <div className="flex gap-2">
                            <SearchField value={query} onChange={change(setQuery)} placeholder={meta.search} className="min-w-0 flex-1" />
                            <button type="button" aria-label="Filtry" aria-expanded={filters} onClick={() => { tap(); setFilters(value => !value); }} className={cx('press flex w-12 items-center justify-center cut-block-alt', filters || weight !== null || category ? 'bg-fl-primary text-white' : 'bg-fl-paper')}><Filter size={20} /></button>
                        </div>
                        {categories.length > 1 && (
                            <ChipRow className="mt-2">
                                <Chip active={!category} onClick={() => change(setCategory)(null)}>Vše</Chip>
                                {categories.map(name => <Chip key={name} active={category === name} onClick={() => change(setCategory)(category === name ? null : name)}>{name}</Chip>)}
                            </ChipRow>
                        )}
                        {filters && (
                            <div className="mt-2 animate-ink-in space-y-2">
                                <Segmented label="Váha" value={weight} onChange={value => change(setWeight)(value === weight ? null : value)} options={WEIGHTS} />
                                <Segmented label="Řazení" value={sort} onChange={change(setSort)} options={[{ id: 'relevance', label: 'Podle shody' }, { id: 'price', label: 'Nejlevnější' }, ...(target ? [{ id: 'value', label: 'Nejsilnější' }] : [])]} />
                            </div>
                        )}
                    </div>
                    {!isReady && <CatalogLoading className="py-8" />}
                    <Hint className="pb-1">Cena = koupit. Plus = už ji máš, jen zapsat.</Hint>
                    <ul>
                        {results.slice(0, limit).map(item => {
                            const cost = priceToCopper(item.price);
                            return (
                                <li key={item.id || `${item.Category}-${item.Předmět}`} className="flex items-center gap-1.5 border-t border-fl-border/45 py-2 first:border-0">
                                    <span className="min-w-0 flex-1">
                                        <b className="flex items-center gap-1.5 text-[16.5px] leading-tight"><span><Highlight text={item.Předmět} query={query} /></span>{item.homebrew && <SourceTag source="homebrew" />}</b>
                                        <span className="line-clamp-2 text-[14px] leading-snug text-fl-text-muted">{catalogStats(item) || item.Category}</span>
                                    </span>
                                    {cost > 0 && <button type="button" onClick={() => acquire(item, true, close)} aria-label={`Koupit ${item.Předmět} za ${formatCoins(cost)}`} className={cx('press min-h-[44px] shrink-0 px-2.5 text-[14.5px] font-bold cut-block', cost > purse ? 'bg-fl-paper text-fl-text-muted' : 'bg-fl-primary text-white')}>{formatCoins(cost)}</button>}
                                    <button type="button" onClick={() => acquire(item, false, close)} aria-label={`Zapsat ${item.Předmět} zdarma`} className="press flex h-11 w-11 shrink-0 items-center justify-center text-fl-primary"><Plus size={22} /></button>
                                </li>
                            );
                        })}
                    </ul>
                    {isReady && results.length === 0 && (
                        <div className="py-6 text-center">
                            <p className="font-display text-[22px] font-semibold">Nic takového tu není</p>
                            {query.trim() && <DidYouMean names={catalog.map(item => item.Předmět)} query={query} onPick={setQuery} className="mt-1 !text-[16px]" />}
                        </div>
                    )}
                    {results.length > limit && <Button kind="paper" className="mt-2 w-full" onClick={() => setLimit(value => value + PAGE)}>Další ({results.length - limit})</Button>}
                </>
            )}
        </Sheet>
    );
};

export default PickerSheet;
