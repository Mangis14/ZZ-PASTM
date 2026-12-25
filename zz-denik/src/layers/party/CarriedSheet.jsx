/* Kdo co nese: jedno hľadanie cez všetky batohy a truhlu. */
import React, { useState } from 'react';
import { useCompanions } from '../../hooks/useCompanions.js';
import { useParty } from '../../state/party.js';
import { openLayer } from '../../state/ui.js';
import { isEmptyItem } from '../../utils/gear.js';
import { itemQty } from '../../utils/items.js';
import { searchItems } from '../../utils/search.js';
import { mountName } from '../../rules/mounts.js';
import { tap } from '../../native/haptics.js';
import { itemStats } from '../../parts/CatalogStats.js';
import { SeenSign } from '../../parts/SeenPick.jsx';
import Highlight from '../../ui/Highlight.jsx';
import Sheet from '../../ui/Sheet.jsx';
import Sigil from '../../ui/Sigil.jsx';
import { Empty, Hint, SearchField } from '../../ui/kit.jsx';
import { Package, Search } from '../../ui/icons.jsx';

const filled = (list) => (Array.isArray(list) ? list : []).filter(item => item && !isEmptyItem(item));
/* Celý batoh ukázaný len Vypravěči: značku nesie aj každá vec v ňom. */
const carriedBy = (char) => {
    const seen = char.secret?.includes('pack') ? { seen: 'dm' } : {};
    return [
        ...filled([...(char.weapons || []), char.armor, char.helmet, char.shield]).map(item => ({ item, where: 'na sobě' })),
        ...filled(char.inventory).map(item => ({ item: { ...item, ...seen }, where: 'v batohu' })),
        ...(char.mounts || []).flatMap(mount => filled(mount.inventory).map(item => ({ item: { ...item, ...seen }, where: `veze ${mountName(mount)}` })))
    ];
};
const NONE = [];

const CarriedSheet = ({ onClose }) => {
    const companions = useCompanions();
    const chest = useParty(({ shared }) => shared.stash?.inventory || NONE);
    const [query, setQuery] = useState('');
    const all = [
        ...filled(chest).map(item => ({ item, name: 'Truhla', key: `stash-${item.id}`, open: () => openLayer('give', { from: 'stash', itemId: item.id }) })),
        ...companions.flatMap(({ doc, char, mine }) => carriedBy(char).map(({ item, where }) => ({ item, where, char, name: char.name || 'Bezejmenný', key: `${doc}-${item.id}`, open: mine ? null : () => openLayer('member', { doc }) })))
    ];
    const found = searchItems(all, query, ({ item }) => [{ text: item.name, weight: 1 }, { text: item.notes, weight: 0.5 }, { text: item.properties, weight: 0.4 }]);
    const list = query.trim() ? found : [...all].sort((a, b) => a.item.name.localeCompare(b.item.name, 'cs'));
    return (
        <Sheet tall title="Kdo co nese" onClose={onClose}>
            <div className="sticky top-0 z-10 -mx-4 bg-fl-card px-4 pb-2"><SearchField value={query} onChange={setQuery} placeholder="Lano, pochodně, lektvar…" /></div>
            {list.length === 0 ? <Empty icon={Search} title={query.trim() ? 'Nikdo z vás to nemá' : 'Nikdo nic nenese'}>{query.trim() && 'Nebo to má někdo skryté.'}</Empty> : (
                <ul>
                    {list.map(({ item, where, char, name, key, open }) => (
                        <li key={key} className="border-t border-fl-border/45 first:border-0">
                            <button type="button" disabled={!open} onClick={() => { tap(); open(); }} className="press flex min-h-[54px] w-full items-center gap-3 py-1.5 text-left">
                                {char ? <Sigil char={char} size={36} className="shrink-0" /> : <span className="flex h-9 w-9 shrink-0 items-center justify-center text-fl-primary"><Package size={26} /></span>}
                                <span className="min-w-0 flex-1">
                                    <b className="flex items-center gap-1.5 text-[16.5px] leading-tight"><span className="min-w-0 truncate"><Highlight text={item.name} query={query} /></span>{itemQty(item) > 1 && <span className="shrink-0 font-display text-[17px] font-semibold text-fl-primary">{itemQty(item)}×</span>}<SeenSign item={item} /></b>
                                    <span className="block truncate text-[14px] leading-tight text-fl-text-muted">{[[name, where].filter(Boolean).join(', '), itemStats(item)].filter(Boolean).join(' · ')}</span>
                                </span>
                            </button>
                        </li>
                    ))}
                </ul>
            )}
            <Hint className="mt-3">Skryté věci tu nejsou.</Hint>
        </Sheet>
    );
};

export default CarriedSheet;
