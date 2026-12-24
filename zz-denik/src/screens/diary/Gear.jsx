/* Výbava: zbrane s útokmi, zbroj, batoh a zaťaženie. */
import React, { useMemo, useState } from 'react';
import { encumbrance } from '../../rules/encumbrance.js';
import { useChar } from '../../state/characters.js';
import { useSettings } from '../../state/settings.js';
import { navigate, openLayer } from '../../state/ui.js';
import { openParry } from '../../state/actions/combat.js';
import { useCatalog } from '../../context/CatalogContext.jsx';
import { isDamaged, isEmptyItem, isEquippable, kindForCatalogItem, parseModifiers } from '../../utils/gear.js';
import { itemQty, stackWeight } from '../../utils/items.js';
import { formatQty } from '../../utils/format.js';
import { searchItems } from '../../utils/search.js';
import { SKILLS } from '../../rules/attributes.js';
import { tap } from '../../native/haptics.js';
import { Button, Empty, Meter, SearchField, cx } from '../../ui/kit.jsx';
import { EmptySlot, WeaponCard, WearPips } from '../../parts/WeaponCard.jsx';
import { SeenSign } from '../../parts/SeenPick.jsx';
import { partSeen } from '../../party/privacy.js';
import { useMyDoc } from '../../hooks/useCompanions.js';
import { Armor, ArrowUpRight, Backpack, Gift, Helmet, Lock, Plus, Shield, ShoppingBag } from '../../ui/icons.jsx';

const WORN = [
    { slot: 'armor', label: 'Zbroj', icon: Armor },
    { slot: 'helmet', label: 'Helma', icon: Helmet },
    { slot: 'shield', label: 'Štít', icon: Shield }
];

const Worn = ({ slot, label, icon: Icon, item }) => {
    const empty = isEmptyItem(item);
    const penalties = empty ? [] : parseModifiers(item.properties);
    return (
        <button
            type="button"
            onClick={() => { tap(); openLayer(empty ? 'picker' : 'item', { target: { slot } }); }}
            className={cx('press relative flex min-h-[104px] min-w-0 flex-col items-center justify-center gap-1 px-1.5 py-2 text-center', empty ? 'hair-frame text-fl-text-muted' : 'cut-block-alt bg-fl-paper')}
        >
            <Icon size={27} className={empty ? 'opacity-55' : 'text-fl-primary'} />
            {!empty && <SeenSign item={item} className="absolute right-2 top-2" />}
            <b className="line-clamp-2 w-full text-[14px] leading-[1.1]">{empty ? label : item.name}</b>
            {empty ? <span className="text-[13px] leading-none">prázdné</span> : (
                <>
                    <WearPips value={item.rating} max={item.ratingMax} className="text-fl-primary" />
                    {penalties.length > 0 && <span className="w-full truncate text-[12px] font-bold leading-none text-fl-blood">{penalties.map(modifier => `${SKILLS[modifier.skill].name} ${modifier.value > 0 ? '+' : '−'}${Math.abs(modifier.value)}`).join(', ')}</span>}
                </>
            )}
        </button>
    );
};

const WEIGHT_MARK = { 0: '·', 0.5: '½', 1: '1', 2: '2' };

const PackRow = ({ item, equippable }) => {
    const qty = itemQty(item);
    const damaged = isDamaged(item);
    const line = [
        item.kind === 'weapon' && item.bonus && `bonus ${item.bonus}, zranění ${item.damage}`,
        ['armor', 'helmet', 'shield'].includes(item.kind) && item.rating && `zbroj ${item.rating}`,
        damaged && 'poškozeno',
        item.notes
    ].filter(Boolean).join(' · ');
    return (
        <li className="flex items-stretch border-t border-fl-border/45 first:border-0">
            <button type="button" onClick={() => { tap(); openLayer('item', { target: { slot: 'inventory', itemId: item.id } }); }} className="press flex min-h-[48px] min-w-0 flex-1 items-center gap-2.5 py-1.5 text-left">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center bg-fl-paper font-display text-[17px] font-semibold leading-none text-fl-text-muted cut-block-alt" title="Zátěž">{WEIGHT_MARK[item.weight] ?? formatQty(item.weight)}</span>
                <span className="min-w-0 flex-1">
                    <span className="block truncate text-[16px] font-bold leading-tight">{item.name}{qty > 1 && <span className="ml-1.5 font-display text-[17px] font-semibold text-fl-primary">{qty}×</span>}<SeenSign item={item} className="ml-1.5" /></span>
                    {line && <span className={cx('block truncate text-[13.5px] leading-tight', damaged ? 'text-fl-blood' : 'text-fl-text-muted')}>{line}</span>}
                </span>
            </button>
            {equippable && <button type="button" onClick={() => { tap('medium'); openLayer('item', { target: { slot: 'inventory', itemId: item.id }, equip: true }); }} aria-label={`Nasadit ${item.name}`} className="press flex w-12 shrink-0 items-center justify-center text-fl-primary"><ArrowUpRight size={20} /></button>}
        </li>
    );
};

export const LoadMeter = () => {
    const countSupplies = useSettings(state => state.countSupplies);
    const load = useChar(char => encumbrance(char, { countSupplies }));
    if (load.limit <= 0) return null;
    return (
        <button type="button" onClick={() => { tap(); openLayer('load'); }} className="press block w-full text-left">
            <span className="flex items-baseline justify-between gap-3 text-[15px]">
                <b>Zátěž</b>
                <span className="font-display text-[21px] font-semibold leading-none"><span className={load.over ? 'text-fl-blood' : ''}>{formatQty(load.total)}</span><span className="text-[15px] opacity-75">/{load.limit}</span></span>
            </span>
            <Meter value={load.total} max={load.limit} label="Zátěž" tone={load.over ? 'bg-fl-blood' : load.ratio > 0.8 ? 'bg-[#b07a1b]' : 'bg-fl-good'} className="mt-1" />
            {load.over && <span className="mt-1 block text-[14px] font-bold leading-snug text-fl-blood">Přetížení: před během a pochodem hoď Výdrž. Neúspěch: něco odlož, zůstaň stát, nebo ztrať 1 Obratnost.</span>}
        </button>
    );
};

const Gear = () => {
    const char = useChar();
    const { allItems } = useCatalog();
    const [query, setQuery] = useState('');
    const kinds = useMemo(() => new Map(allItems.map(item => [item.Předmět, kindForCatalogItem(item)])), [allItems]);
    const weapons = (char.weapons || []).map((weapon, index) => ({ weapon, index })).filter(({ weapon }) => !isEmptyItem(weapon));
    const freeSlot = (char.weapons || []).findIndex(weapon => isEmptyItem(weapon));
    const pack = (char.inventory || []).filter(item => !isEmptyItem(item));
    const shown = searchItems(pack, query, item => [{ text: item.name, weight: 1 }, { text: item.notes, weight: 0.4 }, { text: item.properties, weight: 0.4 }]);
    const packWeight = pack.reduce((sum, item) => sum + stackWeight(item), 0);
    const withParty = Boolean(useMyDoc());

    return (
        <div className="space-y-5">
            <div>
                <div className="divide-y divide-fl-border/60">
                    {weapons.map(({ index }) => <WeaponCard key={index} char={char} index={index} />)}
                </div>
                {freeSlot >= 0 && <EmptySlot label={weapons.length ? 'Další zbraň' : 'Vybrat zbraň'} onClick={() => openLayer('picker', { target: { slot: 'weapons', index: freeSlot } })} />}
            </div>
            <div>
                <div className="grid grid-cols-3 gap-2">
                    {WORN.map(piece => <Worn key={piece.slot} {...piece} item={char[piece.slot]} />)}
                </div>
                {!isEmptyItem(char.shield) && <Button kind="paper" size="sm" icon={Shield} className="mt-2 w-full" onClick={() => openParry({ source: 'shield' })}>Odrazit štítem</Button>}
            </div>
            <LoadMeter />
            <div>
                <div className="mb-1 flex items-center gap-2">
                    <Backpack size={20} className="text-fl-primary" />
                    <h3 className="min-w-0 flex-1 font-display text-[23px] font-semibold leading-none">Batoh<SeenSign seen={partSeen(char, 'pack')} size={18} className="ml-2" /></h3>
                    <span className="text-[14px] font-bold text-fl-text-muted">{pack.length} {pack.length === 1 ? 'věc' : pack.length < 5 && pack.length > 0 ? 'věci' : 'věcí'} · {formatQty(packWeight)}</span>
                </div>
                {pack.length > 9 && <SearchField value={query} onChange={setQuery} placeholder="Hledat v batohu" className="mb-1" />}
                {pack.length === 0 ? <Empty icon={Backpack} title="Batoh je prázdný">Přidej věci z katalogu, nebo si zapiš vlastní.</Empty> : (
                    <ul>{shown.map(item => <PackRow key={item.id} item={item} equippable={isEquippable(item) || (kinds.get(item.name) || 'gear') !== 'gear'} />)}</ul>
                )}
                {query && shown.length === 0 && <p className="py-4 text-center text-[15px] text-fl-text-muted">V batohu nic takového není.</p>}
                <div className="mt-2.5 flex gap-2">
                    <Button kind="ink" icon={Plus} className="flex-1" onClick={() => openLayer('picker', {})}>Přidat věc</Button>
                    <Button kind="paper" icon={ShoppingBag} className="flex-1" onClick={() => navigate('zbozi')}>Do obchodu</Button>
                </div>
                {withParty && (
                    <div className="mt-2 flex gap-2">
                        <Button kind="paper" icon={Gift} className="flex-1" onClick={() => openLayer('give')}>Podat</Button>
                        <Button kind="paper" icon={Lock} className="flex-1" onClick={() => openLayer('privacy')}>Skrýt věci</Button>
                    </div>
                )}
            </div>
        </div>
    );
};

export default Gear;
