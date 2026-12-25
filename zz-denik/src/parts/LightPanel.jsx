/* Svetlo: čím si posvietiť. Pochodeň si každú směnu pýta hod, lampa olej. */
import React from 'react';
import { effectsOf, lightOf } from '../rules/effects.js';
import { dieSides } from '../rules/rest.js';
import { useChar } from '../state/characters.js';
import { lightUp } from '../state/actions/effects.js';
import { itemQty } from '../utils/items.js';
import { tap } from '../native/haptics.js';
import { Hint, cx } from '../ui/kit.jsx';
import { Flame, Torch } from '../ui/icons.jsx';

const LightPanel = () => {
    const char = useChar();
    const burning = effectsOf(char, 'light');
    const torches = dieSides(char.consumables?.torches);
    const oil = (char.inventory || []).filter(item => item.name?.trim() === 'Olej, lampový').reduce((sum, item) => sum + itemQty(item), 0);
    const lamps = (char.inventory || []).map(item => ({ item, light: lightOf(item) })).filter(({ light }) => light);
    const options = [
        { id: 'torch', name: 'Pochodeň', note: torches ? `k${torches} za směnu` : 'nemáš žádnou', off: !torches, run: () => lightUp() },
        ...lamps.map(({ item, light }) => ({
            id: item.id, name: light.name, off: light.burns !== 'self' && !oil, run: () => lightUp(item.id),
            note: light.burns === 'self' ? `${itemQty(item)}×, na čtvrtden` : oil ? `olej ${oil}×, na čtvrtden` : 'chybí olej'
        }))
    ].filter(option => !burning.some(effect => effect.name === option.name));
    return (
        <div>
            {options.length > 0 && (
                <div className={cx('grid gap-1.5', options.length > 1 ? 'grid-cols-2' : 'grid-cols-1')}>
                    {options.map(option => (
                        <button key={option.id} type="button" disabled={option.off} onClick={() => { tap('medium'); option.run(); }} className="press flex min-h-[54px] min-w-0 items-center gap-2.5 bg-[#1d130a] px-3 py-1.5 text-left text-[#f6e4c2] cut-block disabled:opacity-55">
                            {option.id === 'torch' ? <Torch size={26} className="shrink-0 text-[#e39a48]" /> : <Flame size={24} className="shrink-0 text-[#e39a48]" />}
                            <span className="min-w-0"><b className="block truncate text-[16px] leading-tight">{option.name}</b><span className="block text-[13.5px] leading-tight opacity-75">{option.note}</span></span>
                        </button>
                    ))}
                </div>
            )}
            {burning.length === 0 && <Hint className="mt-1.5">Bez světla ve tmě: střílet jen na krátkou vzdálenost s −2, před útokem zblízka najít cíl Ostražitostí.</Hint>}
        </div>
    );
};

export default LightPanel;
