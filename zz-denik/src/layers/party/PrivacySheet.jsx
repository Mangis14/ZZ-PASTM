/* Čo o mne vidia ostatní: celé časti denníka aj jednotlivé veci. Skryté sa
   cudzím vôbec nepošle, stráži to server. */
import React, { useState } from 'react';
import { PRIVATE_PARTS, isHidden, partSeen, seenOf } from '../../party/privacy.js';
import { useChar } from '../../state/characters.js';
import { setPartSeen, setSeen } from '../../state/actions/privacy.js';
import { openLayer } from '../../state/ui.js';
import { isEmptyItem } from '../../utils/gear.js';
import { itemQty } from '../../utils/items.js';
import { mountName } from '../../rules/mounts.js';
import { SeenMarks, SEEN_ICON } from '../../parts/SeenPick.jsx';
import Sheet from '../../ui/Sheet.jsx';
import { Button, Hint, SearchField, Section } from '../../ui/kit.jsx';
import { Backpack, Eye, Scroll } from '../../ui/icons.jsx';

const NOTE = { pack: 'Přikryje i věci, které máš na zvířeti', money: null, darkSecret: null, relationships: null, notes: null };

const Row = ({ title, text, value, onChange }) => (
    <li className="flex items-center gap-2 border-t border-fl-border/45 py-1 first:border-0">
        <span className="min-w-0 flex-1"><b className="block truncate text-[16px] leading-tight">{title}</b>{text && <span className="block truncate text-[13.5px] leading-tight text-fl-text-muted">{text}</span>}</span>
        <SeenMarks value={value} onChange={onChange} label={title} />
    </li>
);

/* Kde vec leží a ako ju nájsť. */
const placesOf = (char) => [
    ...(char.weapons || []).map((item, index) => ({ item, target: { slot: 'weapons', index }, where: 'v ruce' })),
    ...['armor', 'helmet', 'shield'].map(slot => ({ item: char[slot], target: { slot }, where: 'na sobě' })),
    ...(char.inventory || []).map(item => ({ item, target: { slot: 'inventory', itemId: item.id } })),
    ...(char.mounts || []).flatMap((mount, index) => (mount.inventory || []).map(item => ({ item, target: { slot: 'mount', index, itemId: item.id }, where: `veze ${mountName(mount)}` })))
].filter(({ item }) => item && !isEmptyItem(item));

const PrivacySheet = ({ onClose }) => {
    const char = useChar();
    const [query, setQuery] = useState('');
    const all = placesOf(char);
    const wanted = query.trim().toLocaleLowerCase('cs');
    const things = wanted ? all.filter(({ item }) => item.name.toLocaleLowerCase('cs').includes(wanted)) : [...all].sort((a, b) => Number(isHidden(b.item)) - Number(isHidden(a.item)));
    return (
        <Sheet tall title="Co o mně vidí ostatní" subtitle={char.name} onClose={onClose} footer={() => <Button kind="ink" size="lg" icon={Eye} className="w-full" onClick={() => openLayer('member', { preview: 'player' })}>Ukázat, jak mě vidí</Button>}>
            <ul className="flex flex-wrap gap-x-5 gap-y-1 pb-3 text-[14.5px] font-bold">
                {[['all', 'všichni'], ['dm', 'jen Vypravěč'], ['me', 'jen já']].map(([id, label]) => { const Icon = SEEN_ICON[id]; return <li key={id} className="flex items-center gap-1.5"><Icon size={17} className="text-fl-primary" />{label}</li>; })}
            </ul>
            <Section title="Části deníku" icon={Scroll}>
                <ul>{PRIVATE_PARTS.map(({ id, label }) => <Row key={id} title={label} text={NOTE[id]} value={partSeen(char, id)} onChange={seen => setPartSeen(id, seen)} />)}</ul>
            </Section>
            <Section title="Věci" icon={Backpack} className="mt-5">
                {all.length > 9 && <SearchField value={query} onChange={setQuery} placeholder="Hledat věc" className="mb-1" />}
                <ul>{things.map(({ item, target, where }) => <Row key={item.id} title={`${item.name}${itemQty(item) > 1 ? ` ${itemQty(item)}×` : ''}`} text={where} value={seenOf(item)} onChange={seen => setSeen(target, seen)} />)}</ul>
                {all.length === 0 && <Hint>Zatím nic nemáš.</Hint>}
            </Section>
            <Hint className="mt-3">Vlastnosti, dovednosti, talenty a zranění vidí celá družina vždycky.</Hint>
        </Sheet>
    );
};

export default PrivacySheet;
