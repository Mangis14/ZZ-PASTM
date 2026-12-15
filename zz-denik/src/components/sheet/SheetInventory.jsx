import React, { useState } from 'react';
import { ArrowUpRight, Backpack, Minus, Pencil, Plus, Trash2, X } from 'lucide-react';
import Card from '../common/Card';
import EquipSwapModal from '../common/EquipSwapModal';
import ItemAutocomplete from '../common/ItemAutocomplete';
import ItemEditorModal from '../common/ItemEditorModal';
import SectionHeader from '../common/SectionHeader';
import WeightSelect from '../common/WeightSelect';
import { useCatalog } from '../../context/CatalogContext';
import { itemQty, stackWeight } from '../../utils/items';
import {
    defaultEquipTarget, emptyItem, equipFromInventory, getSlotItem, isDamaged, isEmptyItem, isEquippable,
    itemFromCatalog, kindForCatalogItem, linkItemToCatalog, maxStackFor, parseModifiers
} from '../../utils/gear';
import { formatCoins, priceToCopper } from '../../utils/money';
import AnchoredMenu, { useAnchoredMenu } from '../common/AnchoredMenu';

const formatWeight = (value) => String(Math.round((Number(value) || 0) * 10) / 10).replace('.', ',');
const COIN_COLORS = { gold: 'bg-[#FFD700]', silver: 'bg-gray-400', copper: 'bg-[#9E6649]' };
const KIND_LABELS = { weapon: 'Zbraň', armor: 'Zbroj', helmet: 'Helma', shield: 'Štít' };
const SLOT_LABELS = { armor: 'Zbroj', helmet: 'Helma', shield: 'Štít' };

const PriceTag = ({ price }) => {
    if (!price?.value) return null;
    return (
        <span className="flex shrink-0 items-center gap-1 text-xs font-bold tabular-nums text-fl-text-muted" title="Katalogová cena">
            {String(price.value).replace('.', ',')}
            <span className={`h-2.5 w-2.5 rounded-full ${COIN_COLORS[price.currency] || 'bg-gray-400'}`} aria-hidden="true" />
        </span>
    );
};

/* Krátky popis štatistík predmetu pod názvom. */
const statSummary = (item) => {
    const parts = [];
    if (item.kind === 'weapon') {
        if (item.bonus) parts.push(`bonus ${item.bonus}${item.bonusMax && item.bonusMax !== item.bonus ? `/${item.bonusMax}` : ''}`);
        if (item.damage) parts.push(`zran. ${item.damage}`);
        if (item.range) parts.push(item.range);
    } else if (KIND_LABELS[item.kind]) {
        if (item.rating) parts.push(`${item.kind === 'shield' ? 'bonus' : 'zbroj'} ${item.rating}${item.ratingMax && item.ratingMax !== item.rating ? `/${item.ratingMax}` : ''}`);
    }
    parseModifiers(item.properties).forEach(modifier => {
        parts.push(`${modifier.label.toUpperCase()} ${modifier.value > 0 ? '+' : '−'}${Math.abs(modifier.value)}`);
    });
    return parts.join(' · ');
};

/* Počet kusů ve slotu: nenápadné „1×“, větší stoh zvýrazněný; změna v malém menu. */
const QuantityPicker = ({ item, onChange }) => {
    const menu = useAnchoredMenu();
    const qty = itemQty(item);
    const limit = maxStackFor(item.weight);

    return (
        <>
            <button
                type="button"
                onClick={menu.open}
                data-readonly-in-game
                aria-haspopup="dialog"
                aria-expanded={menu.isOpen}
                aria-label={`Počet kusů ${qty}, změnit`}
                className={`flex h-9 min-w-9 shrink-0 items-center justify-center rounded-md px-1.5 text-xs font-bold tabular-nums transition-colors ${
                    qty > 1 ? 'bg-fl-primary/15 text-fl-primary' : 'text-fl-text-muted hover:bg-fl-paper'
                }`}
            >
                {qty}×
            </button>
            {menu.isOpen && (
                <AnchoredMenu anchorRect={menu.anchorRect} onClose={menu.close} label="Počet kusů" widthClass="w-56">
                    <div className="p-2">
                        <p className="mb-2 truncate text-xs font-bold text-fl-surface">{item.name}</p>
                        <div className="flex items-center justify-between gap-2">
                            <button
                                type="button"
                                onClick={() => onChange(qty - 1)}
                                disabled={qty <= 1}
                                aria-label="Ubrat kus"
                                className="flex h-10 w-10 items-center justify-center rounded-full border border-fl-border text-fl-primary transition-all active:scale-90 disabled:opacity-30"
                            >
                                <Minus size={16} strokeWidth={2.5} />
                            </button>
                            <span className="font-serif text-2xl font-bold tabular-nums text-fl-surface">{qty}</span>
                            <button
                                type="button"
                                onClick={() => onChange(qty + 1)}
                                disabled={qty >= limit}
                                aria-label="Přidat kus"
                                className="flex h-10 w-10 items-center justify-center rounded-full border border-fl-primary/60 bg-fl-primary/10 text-fl-primary transition-all active:scale-90 disabled:opacity-30"
                            >
                                <Plus size={16} strokeWidth={2.5} />
                            </button>
                        </div>
                        <p className="mt-2 text-center text-[11px] text-fl-text-muted">
                            Zátěž stohu {formatWeight(stackWeight(item))} · max {limit} ks
                        </p>
                    </div>
                </AnchoredMenu>
            )}
        </>
    );
};

const SheetInventory = ({ char, updateDeep, updateChar, innerRef, handleAddInventorySlot, handleRemoveInventorySlot, handleClearInventory, totalWeight = 0, encumbranceLimit = 0 }) => {
    const { allItems } = useCatalog();
    const [swapRequest, setSwapRequest] = useState(null);
    const [editIndex, setEditIndex] = useState(null);

    const findCatalogItem = (name) => (name?.trim() ? allItems.find((candidate) => candidate.Předmět === name.trim()) : null);

    const setQty = (index, qty) => {
        const item = char.inventory[index];
        updateDeep('inventory', index, 'qty', Math.max(1, Math.min(maxStackFor(item.weight), qty)));
    };

    const setWeight = (index, weight) => {
        const item = char.inventory[index];
        updateDeep('inventory', index, 'weight', weight);
        if (itemQty(item) > maxStackFor(weight)) updateDeep('inventory', index, 'qty', maxStackFor(weight));
    };

    /* Starý záznam iba s menom sa pri nasadení prepojí s katalógom. */
    const resolveEquippable = (item) => {
        if (isEquippable(item)) return { item, linked: false };
        const catalogItem = findCatalogItem(item.name);
        if (catalogItem && kindForCatalogItem(catalogItem) !== 'gear') {
            return { item: linkItemToCatalog(item, catalogItem), linked: true };
        }
        return { item: null, linked: false };
    };

    const doEquip = (index, target, linkedItem) => {
        updateChar(prev => {
            let next = prev;
            if (linkedItem) {
                const inventory = [...prev.inventory];
                inventory[index] = linkedItem;
                next = { ...prev, inventory };
            }
            return equipFromInventory(next, index, target).char;
        });
    };

    const handleEquip = (index) => {
        const { item, linked } = resolveEquippable(char.inventory[index]);
        if (!item) return;
        const linkedItem = linked ? item : null;

        if (item.kind === 'weapon') {
            const target = defaultEquipTarget(char, item);
            if (target) {
                doEquip(index, target, linkedItem);
                return;
            }
            setSwapRequest({
                index, item, linkedItem,
                options: char.weapons.map((weapon, slotIndex) => ({ idx: slotIndex, current: weapon, type: 'weapon', target: { slot: 'weapons', index: slotIndex } }))
            });
            return;
        }

        const target = { slot: item.kind };
        const current = getSlotItem(char, target);
        if (isEmptyItem(current)) {
            doEquip(index, target, linkedItem);
            return;
        }
        setSwapRequest({ index, item, linkedItem, options: [{ key: item.kind, current, type: 'armor', target }] });
    };

    const confirmSwap = (option) => {
        if (!swapRequest) return;
        doEquip(swapRequest.index, option.target, swapRequest.linkedItem);
        setSwapRequest(null);
    };

    const packWeight = char.inventory.reduce((sum, item) => sum + stackWeight(item), 0);
    const priceOf = (item) => item.price || findCatalogItem(item.name)?.price || null;
    const packValue = char.inventory.reduce((sum, item) => sum + (isEmptyItem(item) ? 0 : priceToCopper(priceOf(item)) * itemQty(item)), 0);
    const loadRatio = encumbranceLimit > 0 ? totalWeight / encumbranceLimit : 0;
    const isOverencumbered = encumbranceLimit > 0 && totalWeight > encumbranceLimit;
    const editedItem = editIndex !== null ? char.inventory[editIndex] : null;

    return (
        <Card innerRef={innerRef}>
            <SectionHeader title="Vybavení" icon={Backpack} />
            {encumbranceLimit > 0 && (
                <div className="mb-3 rounded-xl border border-fl-border bg-fl-paper/40 p-3">
                    <div className="mb-1.5 flex items-baseline justify-between gap-2 text-xs">
                        <span className="font-bold uppercase tracking-wide text-fl-primary">Zátěž</span>
                        <span className={`font-serif text-base font-bold tabular-nums ${isOverencumbered ? 'text-red-600 dark:text-red-400' : 'text-fl-surface'}`}>
                            {formatWeight(totalWeight)} / {encumbranceLimit}
                        </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-fl-paper" aria-hidden="true">
                        <div
                            className={`h-full rounded-full transition-all ${isOverencumbered ? 'bg-red-600' : loadRatio > 0.8 ? 'bg-amber-500' : 'bg-fl-primary'}`}
                            style={{ width: `${Math.min(100, loadRatio * 100)}%` }}
                        />
                    </div>
                    <p className="mt-1.5 text-[11px] text-fl-text-muted">
                        Batoh {formatWeight(packWeight)} · nasazená výbava {formatWeight(Math.max(0, totalWeight - packWeight))}
                        {packValue > 0 && <> · hodnota batohu {formatCoins(packValue)}</>}
                        {isOverencumbered && <span className="font-bold text-red-600 dark:text-red-400"> · přetížení</span>}
                    </p>
                </div>
            )}
            <div className="space-y-2">
                {char.inventory.map((item, index) => {
                    const filled = !isEmptyItem(item);
                    const canEquip = filled && Boolean(resolveEquippable(item).item);
                    const summary = filled ? statSummary(item) : '';
                    const damaged = filled && isDamaged(item);

                    return (
                        <div key={item.id || index} className={`rounded-lg border bg-fl-paper-bright p-1 transition-colors hover:border-fl-primary/50 ${damaged ? 'border-amber-600/60' : 'border-fl-border'}`}>
                            <div className="flex items-center gap-1">
                                {filled ? (
                                    <QuantityPicker item={item} onChange={(qty) => setQty(index, qty)} />
                                ) : (
                                    <span className="w-9 shrink-0" aria-hidden="true" />
                                )}
                                <div className="min-w-0 flex-1">
                                    <ItemAutocomplete
                                        className="min-h-10 w-full bg-transparent px-2 text-sm font-bold text-fl-surface placeholder:font-normal placeholder:text-fl-text-muted focus:outline-none"
                                        placeholder="Předmět..."
                                        value={item.name}
                                        onChange={(value) => updateDeep('inventory', index, 'name', value)}
                                        onSelect={(selected) => {
                                            // Výběr z katalogu: předmět dostane všechny hodnoty, počet zůstane.
                                            const next = itemFromCatalog(selected, { id: item.id });
                                            const qty = Math.min(itemQty(item), maxStackFor(next.weight));
                                            updateChar(prev => {
                                                const inventory = [...prev.inventory];
                                                inventory[index] = { ...next, qty };
                                                return { ...prev, inventory };
                                            });
                                        }}
                                    />
                                </div>
                                {canEquip && (
                                    <button
                                        type="button"
                                        onClick={() => handleEquip(index)}
                                        aria-label={`Nasadit ${item.name}`}
                                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-fl-primary/10 text-fl-primary shadow-sm transition-colors hover:bg-fl-primary hover:text-white active:bg-fl-primary active:text-white"
                                        title="Nasadit"
                                    >
                                        <ArrowUpRight size={15} strokeWidth={2.5} />
                                    </button>
                                )}
                                <button
                                    type="button"
                                    onClick={() => handleRemoveInventorySlot(index)}
                                    aria-label={`Odstranit slot ${item.name || index + 1}`}
                                    className="flex h-10 w-9 shrink-0 items-center justify-center rounded-lg text-fl-text-muted transition-colors hover:bg-red-900/20 hover:text-red-700 active:bg-red-900/20"
                                    title="Odstranit slot"
                                >
                                    <X size={15} />
                                </button>
                            </div>

                            {filled && (
                                <div className="flex items-center gap-2 pb-0.5 pl-10 pr-1">
                                    <WeightSelect value={item.weight} onChange={(value) => setWeight(index, value)} />
                                    <span className={`min-w-0 flex-1 truncate text-[11px] ${damaged ? 'font-bold text-amber-700 dark:text-amber-300' : 'text-fl-text-muted'}`}>
                                        {KIND_LABELS[item.kind] && <span className="font-bold text-fl-primary">{KIND_LABELS[item.kind]}</span>}
                                        {KIND_LABELS[item.kind] && summary ? ' · ' : ''}
                                        {summary}
                                        {item.notes && <span className="italic">{summary || KIND_LABELS[item.kind] ? ' · ' : ''}{item.notes}</span>}
                                    </span>
                                    <PriceTag price={priceOf(item)} />
                                    <button
                                        type="button"
                                        onClick={() => setEditIndex(index)}
                                        aria-label={`Upravit ${item.name}`}
                                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-fl-primary transition-colors hover:bg-fl-primary/15"
                                        title="Upravit předmět"
                                    >
                                        <Pencil size={14} />
                                    </button>
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                    type="button"
                    onClick={handleAddInventorySlot}
                    className="min-h-12 bg-fl-paper hover:bg-fl-border text-fl-primary font-bold uppercase text-[10px] tracking-widest rounded-lg transition-all active:scale-[0.99] flex items-center justify-center gap-2 border border-fl-primary/30"
                >
                    <Plus size={16} aria-hidden="true" /> Přidat slot
                </button>
                <button
                    type="button"
                    onClick={handleClearInventory}
                    disabled={!char.inventory.some(item => item.name?.trim())}
                    className="min-h-12 rounded-lg border border-red-900/30 bg-red-900/10 text-[10px] font-bold uppercase tracking-widest text-red-700 transition-all hover:bg-red-900/20 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40 dark:text-red-400"
                >
                    <span className="flex items-center justify-center gap-2">
                        <Trash2 size={15} aria-hidden="true" /> Vyčistit vše
                    </span>
                </button>
            </div>

            {swapRequest && (
                <EquipSwapModal
                    itemData={swapRequest.item}
                    slotType={swapRequest.options[0].type}
                    options={swapRequest.options}
                    onConfirm={confirmSwap}
                    onCancel={() => setSwapRequest(null)}
                />
            )}

            {editedItem && (
                <ItemEditorModal
                    item={editedItem}
                    onClose={() => setEditIndex(null)}
                    onSave={(next) => {
                        updateChar(prev => {
                            const inventory = [...prev.inventory];
                            const qty = Math.min(itemQty(next), maxStackFor(next.weight));
                            inventory[editIndex] = { ...next, qty };
                            return { ...prev, inventory };
                        });
                        setEditIndex(null);
                    }}
                />
            )}
        </Card>
    );
};

export default SheetInventory;
