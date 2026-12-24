/* Veľké počty (600 kameňa, 120 vojakov): číslo sa dá napísať aj krokovať. */
import React from 'react';
import { tap } from '../native/haptics.js';
import { useHold, cx } from '../ui/kit.jsx';
import { Minus, Plus } from '../ui/icons.jsx';

const Amount = ({ value, onChange, min = 0, max = 99999, step = 10, label, className }) => {
    const move = (delta) => {
        // Prvý krok zarovná na celý násobok, aby z 37 bolo 40 a nie 47.
        const target = delta > 0 ? Math.floor(value / step) * step + step : Math.ceil(value / step) * step - step;
        const next = Math.max(min, Math.min(max, target));
        if (next === value) return false;
        onChange(next);
        return true;
    };
    const less = useHold(() => move(-1));
    const more = useHold(() => move(1));
    const button = 'press flex h-11 w-10 shrink-0 items-center justify-center disabled:opacity-25';
    return (
        <div className={cx('inline-flex shrink-0 items-center', className)} role="group" aria-label={label}>
            <button type="button" aria-label={`${label}: ubrat`} disabled={value <= min} onClick={() => { tap(); move(-1); }} {...less} className={button}><Minus size={17} /></button>
            <input
                type="text" inputMode="numeric" value={value || ''} placeholder="0" aria-label={label}
                onFocus={event => event.target.select()}
                onChange={event => onChange(Math.min(max, Number(event.target.value.replace(/\D/g, '').slice(0, 5)) || 0))}
                className="field-line h-10 w-[3.7rem] bg-transparent text-center font-display text-[22px] font-semibold tabular-nums leading-none outline-none placeholder:text-fl-text-muted/50"
            />
            <button type="button" aria-label={`${label}: přidat`} disabled={value >= max} onClick={() => { tap(); move(1); }} {...more} className={button}><Plus size={17} /></button>
        </div>
    );
};

export default Amount;
