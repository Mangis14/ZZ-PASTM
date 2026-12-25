/* Kto to vidí: všetci, len Vypravěč, len ja. */
import React from 'react';
import { SEEN, partSeen, seenOf } from '../party/privacy.js';
import { useChar } from '../state/characters.js';
import { isActive, useParty } from '../state/party.js';
import { tap } from '../native/haptics.js';
import { Segmented, cx } from '../ui/kit.jsx';
import { Crown, Lock, Users } from '../ui/icons.jsx';

export const SEEN_ICON = { all: Users, dm: Crown, me: Lock };

export const SeenPick = ({ value, onChange, label = 'Kdo to vidí' }) => (
    <Segmented label={label} value={value} onChange={onChange} options={SEEN.map(option => ({ ...option, icon: SEEN_ICON[option.id] }))} />
);

/* Znak pri veci, ktorú nevidia všetci. Bez družiny nemá čo hovoriť. */
export const SeenSign = ({ item, seen = seenOf(item), size = 15, className }) => {
    const on = useParty(isActive);
    if (!on || seen === 'all') return null;
    const Icon = SEEN_ICON[seen];
    return <span role="img" aria-label={seen === 'dm' ? 'vidí jen Vypravěč' : 'vidíš jen ty'} className={cx('inline-flex shrink-0 align-[-2px] text-fl-text-muted', className)}><Icon size={size} /></span>;
};
/* „vidí jen Vypravěč“ k časti denníka; bez družiny nič. */
export const useSaid = (id) => {
    const on = useParty(isActive);
    const seen = useChar(char => partSeen(char, id));
    return on ? { all: 'vidí celá družina', dm: 'vidí to jen Vypravěč', me: 'vidíš to jen ty' }[seen] : '';
};

/* To isté len ako tri znaky, do riadka zoznamu. */
export const SeenMarks = ({ value, onChange, label }) => (
    <span role="radiogroup" aria-label={`Kdo vidí: ${label}`} className="flex shrink-0">
        {SEEN.map(({ id, label: name }) => {
            const Icon = SEEN_ICON[id];
            const on = value === id;
            return <button key={id} type="button" role="radio" aria-checked={on} aria-label={name} title={name} onClick={() => { tap(); onChange(id); }} className={cx('press flex h-11 w-11 items-center justify-center', on ? 'bg-fl-nav text-[#e7b25c] cut-block dark:bg-fl-primary dark:text-[#17120a]' : 'text-fl-text-muted opacity-60')}><Icon size={19} /></button>;
        })}
    </span>
);
