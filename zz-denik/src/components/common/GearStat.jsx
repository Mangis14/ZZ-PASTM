import React, { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { parseGearValue } from '../../utils/items';

/* Číselné pole s rozpracovaným textom: počas písania sa nič neukladá,
   hodnota sa potvrdí až Enterom alebo opustením poľa. Prázdne pole = bez hodnoty. */
const DraftNumberInput = ({ value, onCommit, ariaLabel, placeholder, className, disabled }) => {
    const [draft, setDraft] = useState(null);

    const commit = () => {
        if (draft === null) return;
        const text = draft.trim().replace('−', '-');
        setDraft(null);
        if (text === '') {
            onCommit(null);
            return;
        }
        const parsed = parseGearValue(text);
        if (parsed !== null) onCommit(parsed);
    };

    return (
        <input
            type="text"
            inputMode="numeric"
            enterKeyHint="done"
            aria-label={ariaLabel}
            placeholder={placeholder}
            disabled={disabled}
            value={draft ?? value}
            onFocus={(event) => {
                setDraft(String(value ?? ''));
                event.target.select();
            }}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={commit}
            onKeyDown={(event) => {
                if (event.key === 'Enter') event.currentTarget.blur();
                if (event.key === 'Escape') {
                    setDraft(null);
                    event.currentTarget.blur();
                }
            }}
            className={className}
        />
    );
};

/* Hodnota výbavy jako AKTUÁLNÍ/MAX (bonus zbraně, třída zbroje, bonus štítu).
   Poškození snižuje aktuální hodnotu, maximum zůstává pro opravu. Obě čísla
   jdou přímo napsat; bez maxima se při první změně maximum doplní. */
const GearStat = ({ label, value, maxValue, onChange, onMaxChange, signed = false, disabled = false }) => {
    const current = parseGearValue(value);
    const max = parseGearValue(maxValue);
    const format = (number) => (number === null ? '' : signed && number > 0 ? `+${number}` : String(number));

    // Nečíselná hodnota (např. „+X“) – necháme volný text.
    if (current === null && String(value ?? '').trim()) {
        return (
            <label className="flex min-w-0 flex-col gap-1">
                <span className="text-[10px] font-bold uppercase tracking-wide text-fl-primary">{label}</span>
                <input
                    type="text"
                    value={value}
                    disabled={disabled}
                    onChange={(event) => onChange(event.target.value)}
                    className="min-h-10 w-full rounded-lg border border-fl-border bg-fl-card px-2 text-center text-sm font-bold text-fl-surface focus:border-fl-primary focus:outline-none"
                />
            </label>
        );
    }

    const commitCurrent = (next) => {
        if (next === null) {
            onChange('');
            return;
        }
        const safe = Math.max(0, next);
        // Bez maxima (nový/vlastní předmět) se hodnota volně nastavuje;
        // maximum se doplní až při prvním poškození nebo se napíše.
        onChange(format(max === null ? safe : Math.min(safe, max)));
    };

    const commitMax = (next) => {
        if (next === null) {
            onMaxChange('');
            return;
        }
        const safe = Math.max(0, next);
        onMaxChange(format(safe));
        if (current === null || current > safe) onChange(format(safe));
    };

    const step = (delta) => {
        const base = current ?? 0;
        const next = Math.max(0, base + delta);
        if (max === null) {
            // Snížení bez maxima = poškození: původní hodnota se uloží jako maximum.
            if (delta < 0 && current !== null) onMaxChange(format(base));
            onChange(format(next));
            return;
        }
        onChange(format(Math.min(next, max)));
    };

    const isDamaged = current !== null && max !== null && current < max;
    const inputBase = 'h-10 min-w-0 rounded-md bg-transparent text-center font-bold tabular-nums focus:bg-fl-paper focus:text-fl-surface focus:outline-none';

    return (
        <div className="flex min-w-0 flex-col gap-1">
            <span className="text-[10px] font-bold uppercase tracking-wide text-fl-primary">
                {label}
                {isDamaged && <span className="ml-1 normal-case text-amber-600 dark:text-amber-400">· poškozeno</span>}
            </span>
            <div className={`flex items-center gap-0.5 rounded-lg border px-1 ${isDamaged ? 'border-amber-600/60 bg-amber-900/10' : 'border-fl-border bg-fl-card'}`}>
                <button
                    type="button"
                    onClick={() => step(-1)}
                    disabled={disabled || (current ?? 0) <= 0}
                    aria-label={`Snížit ${label}`}
                    className="flex h-10 w-9 shrink-0 items-center justify-center rounded-md text-fl-primary transition-colors hover:bg-fl-primary/15 active:bg-fl-primary/25 disabled:opacity-30"
                >
                    <Minus size={14} strokeWidth={2.5} />
                </button>
                <DraftNumberInput
                    value={format(current)}
                    onCommit={commitCurrent}
                    ariaLabel={`${label} – aktuální hodnota`}
                    placeholder="–"
                    disabled={disabled}
                    className={`${inputBase} w-10 font-serif text-lg ${isDamaged ? 'text-amber-600 dark:text-amber-400' : 'text-fl-surface'}`}
                />
                <span className="text-fl-text-muted" aria-hidden="true">/</span>
                <DraftNumberInput
                    value={format(max)}
                    onCommit={commitMax}
                    ariaLabel={`Maximum ${label}`}
                    placeholder="max"
                    disabled={disabled}
                    className={`${inputBase} w-10 text-sm text-fl-text-muted`}
                />
                <button
                    type="button"
                    onClick={() => step(1)}
                    disabled={disabled || (max !== null && (current ?? 0) >= max)}
                    aria-label={`Zvýšit ${label}`}
                    className="flex h-10 w-9 shrink-0 items-center justify-center rounded-md text-fl-primary transition-colors hover:bg-fl-primary/15 active:bg-fl-primary/25 disabled:opacity-30"
                >
                    <Plus size={14} strokeWidth={2.5} />
                </button>
            </div>
        </div>
    );
};

export default GearStat;
