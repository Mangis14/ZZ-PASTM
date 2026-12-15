import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Backpack, Gift, PencilLine, Search, ShoppingCart, X } from 'lucide-react';
import useDialog from '../../hooks/useDialog';
import ItemEditorModal from './ItemEditorModal';
import { useCatalog } from '../../context/CatalogContext';
import { parseWeight } from '../../utils/items';
import {
    armorSlotForName, catalogWeaponRange, emptyItem, equipFromInventory, equipItem, isEmptyItem,
    isEquippable, kindForCatalogItem, linkItemToCatalog, putInInventory
} from '../../utils/gear';
import { formatCoins, priceToCopper } from '../../utils/money';
import { searchItems } from '../../utils/search';
import Highlight, { DidYouMean } from './Highlight';

const SLOT_META = {
    armor: { title: 'Vybrat zbroj', custom: 'Vlastní zbroj od nuly', kind: 'armor', search: 'Hledat zbroj' },
    helmet: { title: 'Vybrat helmu', custom: 'Vlastní helma od nuly', kind: 'helmet', search: 'Hledat helmu' },
    shield: { title: 'Vybrat štít', custom: 'Vlastní štít od nuly', kind: 'shield', search: 'Hledat štít' },
    weapons: { title: 'Vybrat zbraň', custom: 'Vlastní zbraň od nuly', kind: 'weapon', search: 'Hledat zbraň' },
    inventory: { title: 'Přidat předmět', custom: 'Vlastní předmět od nuly', kind: 'gear', search: 'Hledat v katalogu' }
};

const WEIGHTS = [
    { value: null, label: 'Vše' },
    { value: 0, label: 'Drobná' },
    { value: 0.5, label: 'Lehká' },
    { value: 1, label: 'Normální' },
    { value: 2, label: 'Těžká' }
];
const WEAPON_TYPES = [
    { value: null, label: 'Vše' },
    { value: 'Zbraně nablízko', label: 'Nablízko' },
    { value: 'Střelné zbraně', label: 'Střelné' }
];
const PAGE = 40;

const Chip = ({ active, onClick, children }) => (
    <button
        type="button"
        onClick={onClick}
        aria-pressed={active}
        className={`min-h-9 shrink-0 rounded-full px-3 text-xs font-bold transition-colors ${
            active ? 'bg-fl-primary text-white' : 'border border-fl-border bg-fl-paper-bright text-fl-surface'
        }`}
    >
        {children}
    </button>
);

const SectionTitle = ({ children }) => (
    <h3 className="px-4 pb-1 pt-3 text-[11px] font-bold uppercase tracking-wider text-fl-primary">{children}</h3>
);

/* Štatistiky položky katalógu na jeden riadok. */
const catalogStats = (item) => {
    const kind = kindForCatalogItem(item);
    const parts = [];
    if (kind === 'weapon') {
        if (item.Bonus) parts.push(`bonus ${item.Bonus}`);
        if (item.Zranění) parts.push(`zran. ${item.Zranění}`);
        parts.push(catalogWeaponRange(item));
    } else if (kind !== 'gear' && item.Zbroj) {
        parts.push(`${kind === 'shield' ? 'bonus' : 'zbroj'} ${item.Zbroj}`);
    }
    if (item.Vlastnosti) parts.push(item.Vlastnosti);
    if (kind === 'gear' && item.Účinek) parts.push(item.Účinek);
    return parts.join(' · ');
};

const inventoryStats = (item) => {
    if (item.kind === 'weapon') return [item.bonus && `bonus ${item.bonus}${item.bonusMax && item.bonusMax !== item.bonus ? `/${item.bonusMax}` : ''}`, item.damage && `zran. ${item.damage}`, item.range].filter(Boolean).join(' · ');
    if (item.rating) return `${item.kind === 'shield' ? 'bonus' : 'zbroj'} ${item.rating}${item.ratingMax && item.ratingMax !== item.rating ? `/${item.ratingMax}` : ''}`;
    return item.properties || '';
};

/* Výber výbavy do prázdneho slotu (target) alebo predmetu do batohu (bez target):
   najprv vhodné kusy z batohu, potom katalóg ako v Zboží (kúpiť / zdarma),
   nakoniec vlastný predmet od nuly v editore. */
const GearPicker = ({ char, target = null, onClose, updateChar, onAcquire }) => {
    const panelRef = useDialog(onClose);
    const { allItems } = useCatalog();
    const slotKey = target ? target.slot : 'inventory';
    const meta = SLOT_META[slotKey];
    const [query, setQuery] = useState('');
    const [weight, setWeight] = useState(null);
    const [weaponType, setWeaponType] = useState(null);
    const [category, setCategory] = useState(null);
    const [sort, setSort] = useState('relevance');
    const [limit, setLimit] = useState(PAGE);
    const [customItem, setCustomItem] = useState(null);

    const findCatalogItem = (name) => allItems.find(candidate => candidate.Předmět === name?.trim());

    /* Kusy z batohu, ktoré sa do slotu hodia (aj staré záznamy iba s menom). */
    const fromBackpack = useMemo(() => {
        if (!target) return [];
        return (char.inventory || [])
            .map((item, index) => {
                if (isEmptyItem(item)) return null;
                if (isEquippable(item)) return item.kind === meta.kind ? { item, index, linked: null } : null;
                const catalogItem = findCatalogItem(item.name);
                if (catalogItem && kindForCatalogItem(catalogItem) === meta.kind) {
                    return { item, index, linked: linkItemToCatalog(item, catalogItem) };
                }
                return null;
            })
            .filter(Boolean);
    }, [char.inventory, target, allItems]);

    const baseCatalog = useMemo(() => allItems.filter(item => {
        if (!item.Předmět || item.Category === 'Služby') return false;
        if (!target) return true;
        if (meta.kind === 'weapon') return kindForCatalogItem(item) === 'weapon';
        return item.Category === 'Zbroj' && armorSlotForName(item.Předmět) === meta.kind;
    }), [allItems, target]);

    const categories = useMemo(
        () => (target ? [] : [...new Set(baseCatalog.map(item => item.Category))]),
        [baseCatalog, target]
    );

    const results = useMemo(() => {
        let list = baseCatalog.filter(item => (
            (weight === null || parseWeight(item.Váha) === weight)
            && (!weaponType || item.Category === weaponType)
            && (!category || item.Category === category)
        ));
        list = searchItems(list, query, item => [
            { text: item.Předmět, weight: 1 },
            { text: item.Vlastnosti, weight: 0.5 },
            { text: item.Účinek, weight: 0.4 },
            { text: item.Category, weight: 0.3 }
        ]);
        if (sort === 'price') list = [...list].sort((a, b) => priceToCopper(a.price) - priceToCopper(b.price));
        if (sort === 'value') {
            const value = (item) => Number(String(item.Zbroj || item.Zranění || '0').match(/\d+/)?.[0] || 0);
            list = [...list].sort((a, b) => value(b) - value(a));
        }
        return list;
    }, [baseCatalog, query, weight, weaponType, category, sort]);

    const equipFromBackpack = ({ index, linked }) => {
        updateChar(prev => {
            let next = prev;
            if (linked) {
                const inventory = [...prev.inventory];
                inventory[index] = linked;
                next = { ...prev, inventory };
            }
            return equipFromInventory(next, index, target).char;
        });
        onClose();
    };

    const acquire = (catalogItem, pay) => {
        const done = onAcquire?.(catalogItem, { pay, target });
        if (done && target) onClose();
    };

    const saveCustom = (item) => {
        if (!item.name?.trim()) return;
        updateChar(prev => (target ? equipItem(prev, item, target).char : putInInventory(prev, item).char));
        setCustomItem(null);
        onClose();
    };

    return (
        <>
        <div
            className="fixed inset-0 z-[9990] flex items-end justify-center bg-slate-950/80 animate-in fade-in duration-200 sm:items-center sm:p-4"
            style={{ paddingTop: 'calc(var(--safe-top) + 1rem)' }}
            onClick={onClose}
        >
            <div
                ref={panelRef}
                tabIndex={-1}
                role="dialog"
                aria-modal="true"
                aria-label={meta.title}
                className="relative flex h-full max-h-full w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-b-0 border-fl-primary bg-fl-card shadow-2xl outline-none animate-in fade-in slide-in-from-bottom-8 duration-300 sm:h-auto sm:max-h-[90vh] sm:rounded-2xl sm:border-b"
                onClick={event => event.stopPropagation()}
            >
                <div className="flex items-center justify-between gap-2 border-b border-fl-border px-4 pb-3 pt-4">
                    <h2 className="font-serif text-xl font-bold tracking-wide text-fl-surface">{meta.title}</h2>
                    <button type="button" onClick={onClose} aria-label="Zavřít" className="flex h-11 w-11 items-center justify-center rounded-full text-fl-primary hover:bg-fl-primary/15">
                        <X size={22} />
                    </button>
                </div>

                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-2">
                    {fromBackpack.length > 0 && (
                        <section aria-label="Z batohu">
                            <SectionTitle><Backpack size={12} className="mr-1 inline" aria-hidden="true" />Z batohu</SectionTitle>
                            <ul className="divide-y divide-fl-border px-4">
                                {fromBackpack.map(entry => {
                                    const shown = entry.linked || entry.item;
                                    const stats = inventoryStats(shown);
                                    return (
                                        <li key={entry.item.id || entry.index} className="flex items-center gap-3 py-2">
                                            <div className="min-w-0 flex-1">
                                                <p className="truncate text-sm font-bold text-fl-surface">{shown.name}{entry.item.qty > 1 ? ` (${entry.item.qty}×)` : ''}</p>
                                                {stats && <p className="truncate text-xs text-fl-text-muted">{stats}</p>}
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => equipFromBackpack(entry)}
                                                className="flex min-h-10 shrink-0 items-center gap-1 rounded-lg bg-fl-primary px-3 text-xs font-bold uppercase tracking-wide text-white"
                                            >
                                                <ArrowUpRight size={14} /> Nasadit
                                            </button>
                                        </li>
                                    );
                                })}
                            </ul>
                        </section>
                    )}

                    <section aria-label="Z katalogu" className={fromBackpack.length > 0 ? 'mt-2 border-t border-fl-border' : ''}>
                        <SectionTitle>Z katalogu</SectionTitle>
                        <div className="space-y-2 px-4">
                            <label className="flex min-h-11 items-center gap-2 rounded-lg border border-fl-border bg-fl-paper-bright px-3 focus-within:border-fl-primary">
                                <Search size={16} className="shrink-0 text-fl-text-muted" aria-hidden="true" />
                                <input
                                    type="search"
                                    value={query}
                                    onChange={event => { setQuery(event.target.value); setLimit(PAGE); }}
                                    placeholder={meta.search}
                                    aria-label={meta.search}
                                    className="min-w-0 flex-1 bg-transparent text-sm text-fl-surface placeholder:text-fl-text-muted focus:outline-none"
                                />
                            </label>

                            {meta.kind === 'weapon' && (
                                <div className="flex gap-2 overflow-x-auto pb-1">
                                    {WEAPON_TYPES.map(option => (
                                        <Chip key={option.label} active={weaponType === option.value} onClick={() => setWeaponType(option.value)}>{option.label}</Chip>
                                    ))}
                                </div>
                            )}
                            {categories.length > 0 && (
                                <div className="flex gap-2 overflow-x-auto pb-1">
                                    <Chip active={category === null} onClick={() => setCategory(null)}>Vše</Chip>
                                    {categories.map(option => (
                                        <Chip key={option} active={category === option} onClick={() => setCategory(option)}>{option}</Chip>
                                    ))}
                                </div>
                            )}
                            <div className="flex items-center gap-2">
                                <div className="flex min-w-0 flex-1 gap-2 overflow-x-auto pb-1">
                                    {WEIGHTS.map(option => (
                                        <Chip key={option.label} active={weight === option.value} onClick={() => setWeight(option.value)}>{option.label}</Chip>
                                    ))}
                                </div>
                                <select
                                    value={sort}
                                    onChange={event => setSort(event.target.value)}
                                    aria-label="Řazení"
                                    className="min-h-9 shrink-0 rounded-lg border border-fl-border bg-fl-paper-bright px-2 text-xs font-bold text-fl-surface"
                                >
                                    <option value="relevance">Shoda</option>
                                    <option value="price">Cena</option>
                                    {target && <option value="value">Hodnota</option>}
                                </select>
                            </div>
                        </div>

                        <ul className="mt-1 divide-y divide-fl-border px-4">
                            {results.slice(0, limit).map(item => {
                                const copper = priceToCopper(item.price);
                                const stats = catalogStats(item);
                                return (
                                    <li key={item.id || `${item.Category}-${item.Předmět}`} className="flex items-center gap-3 py-2">
                                        <div className="min-w-0 flex-1">
                                            <p className="text-sm font-bold text-fl-surface">
                                                <Highlight text={item.Předmět} query={query} />
                                                {item.homebrew && <span className="ml-1.5 rounded border border-fl-primary/50 px-1 text-[9px] font-bold uppercase text-fl-primary">Homebrew</span>}
                                            </p>
                                            <p className="line-clamp-2 text-xs text-fl-text-muted">
                                                {[!target && !category ? item.Category : '', stats, copper > 0 ? formatCoins(copper) : ''].filter(Boolean).join(' · ')}
                                            </p>
                                        </div>
                                        <div className="flex shrink-0 flex-col gap-1">
                                            <button
                                                type="button"
                                                onClick={() => acquire(item, true)}
                                                className="flex min-h-9 items-center justify-center gap-1 rounded-lg bg-fl-primary px-2.5 text-[11px] font-bold uppercase tracking-wide text-white"
                                            >
                                                <ShoppingCart size={13} aria-hidden="true" /> Koupit
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => acquire(item, false)}
                                                className="flex min-h-9 items-center justify-center gap-1 rounded-lg border border-fl-border px-2.5 text-[11px] font-bold uppercase tracking-wide text-fl-surface"
                                            >
                                                <Gift size={13} aria-hidden="true" /> Zdarma
                                            </button>
                                        </div>
                                    </li>
                                );
                            })}
                        </ul>
                        {results.length === 0 && (
                            <div className="space-y-2 px-4 py-6 text-center text-sm text-fl-text-muted">
                                <p>Nic nenalezeno.</p>
                                {query.trim() && (
                                    <DidYouMean names={baseCatalog.map(item => item.Předmět)} query={query} onPick={setQuery} />
                                )}
                                {query.trim() && (
                                    <button
                                        type="button"
                                        onClick={() => setCustomItem({ ...emptyItem(meta.kind), name: query.trim() })}
                                        className="font-bold text-fl-primary underline underline-offset-2"
                                    >
                                        Vytvořit vlastní „{query.trim()}“
                                    </button>
                                )}
                            </div>
                        )}
                        {results.length > limit && (
                            <div className="px-4 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setLimit(value => value + PAGE)}
                                    className="min-h-11 w-full rounded-lg border border-fl-border text-xs font-bold uppercase tracking-wide text-fl-primary"
                                >
                                    Zobrazit další ({results.length - limit})
                                </button>
                            </div>
                        )}
                    </section>
                </div>

                <div className="border-t border-fl-border px-4 pt-3" style={{ paddingBottom: 'max(1rem, var(--safe-bottom))' }}>
                    <button
                        type="button"
                        onClick={() => setCustomItem(emptyItem(meta.kind))}
                        className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-fl-primary/40 bg-fl-primary/10 text-xs font-bold uppercase tracking-wider text-fl-primary hover:bg-fl-primary hover:text-white"
                    >
                        <PencilLine size={16} /> {meta.custom}
                    </button>
                </div>
            </div>
        </div>

            {customItem && (
                <ItemEditorModal
                    item={customItem}
                    lockKind={Boolean(target)}
                    title={meta.custom}
                    onClose={() => setCustomItem(null)}
                    onSave={saveCustom}
                />
            )}
        </>
    );
};

export default GearPicker;
