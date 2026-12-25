/* Komu vec pôjde: erby postáv, spoločná truhla a mince aj všetkým rovno. */
import React from 'react';
import { useCompanions } from '../../hooks/useCompanions.js';
import { myself, useParty } from '../../state/party.js';
import { splitLoot } from '../../state/actions/gear.js';
import { formatCoins } from '../../utils/money.js';
import { tap } from '../../native/haptics.js';
import { Hint, cx } from '../../ui/kit.jsx';
import Sigil from '../../ui/Sigil.jsx';
import { Package, Users } from '../../ui/icons.jsx';

/* Do cudzieho batohu dáva hráč len zo svojho; z truhly alebo novú vec tam vloží
   Vypravěč (rovnaké pravidlo stráži server). `from` null = vec vzniká. */
export const usePlaces = (from, coins = false) => {
    const companions = useCompanions();
    const narrator = useParty(state => Boolean(myself(state)?.dm));
    const own = from !== null && from !== 'stash';
    return [
        ...companions.filter(({ doc, mine }) => doc !== from && (own || mine || narrator)).map(({ doc, char }) => ({ doc, char, name: char.name || 'Bezejmenný' })),
        ...(from === 'stash' ? [] : [{ doc: 'stash', name: 'Truhla' }]),
        ...(coins && !own && companions.length > 1 ? [{ doc: 'all', name: 'Všem rovně', count: companions.length }] : [])
    ];
};

/* Koľko z rovného delenia vyjde na jedného. */
export const ShareNote = ({ copper, count, className = '' }) => {
    const { share, rest } = splitLoot(copper, count);
    const text = share < 1 ? (copper > 0 ? 'Na každého to nevyjde.' : 'Zadej, kolik se dělí.') : `Každý dostane ${formatCoins(share)}${rest ? `, zbytek ${formatCoins(rest)} zůstane v truhle` : ''}.`;
    return <Hint className={className}>{text}</Hint>;
};

const PlacePick = ({ places, value, onChange, label = 'Komu' }) => (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
        {places.map(({ doc, char, name }) => {
            const on = doc === value;
            const Icon = doc === 'all' ? Users : Package;
            return (
                <button key={doc} type="button" role="radio" aria-checked={on} onClick={() => { tap(); onChange(doc); }} className={cx('press flex min-h-[50px] max-w-full items-center gap-2 py-1 pl-1.5 pr-3', on ? 'bg-fl-primary text-white cut-block' : 'bg-fl-paper text-fl-surface cut-block-alt')}>
                    {char ? <Sigil char={char} size={36} className="shrink-0" /> : <span className="flex h-9 w-9 shrink-0 items-center justify-center"><Icon size={26} /></span>}
                    <b className="min-w-0 truncate text-[15.5px] leading-tight">{name}</b>
                </button>
            );
        })}
    </div>
);

export default PlacePick;
