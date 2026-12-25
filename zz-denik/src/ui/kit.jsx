/* Stavebnica rozhrania: všetko, čo sa opakuje na obrazovkách, je rezané
   z toho istého dreva – plné bloky, ručné linky a pečiatky. */
import React, { useEffect, useRef } from 'react';
import { SOURCE_META } from '../rules/sources.js';
import { tap } from '../native/haptics.js';
import { Check, ChevronRight, Minus, Plus, Search, X } from './icons.jsx';
import { signs } from './RuleText.jsx';

const cx = (...parts) => parts.filter(Boolean).join(' ');

const BUTTON = {
    ink: 'cut-block bg-fl-nav text-fl-nav-ink hover:bg-fl-nav-hover dark:bg-fl-surface dark:text-[#15130f] dark:hover:bg-fl-surface-hover',
    ember: 'cut-block bg-fl-primary text-white hover:bg-fl-primary-hover',
    blood: 'cut-block bg-[#8f2416] text-[#fbeee0] hover:bg-[#a52e1e]',
    paper: 'cut-block-alt bg-fl-paper text-fl-surface hover:bg-fl-border/60',
    ghost: 'text-current hover:bg-current/10',
    onDark: 'cut-block-alt bg-[#3a3024] text-[#f1e6cd] hover:bg-[#4b3f30]'
};

export const Button = ({ kind = 'ink', size = 'md', icon: Icon, iconSize, children, className, onClick, feel = 'light', type = 'button', ...rest }) => (
    <button
        type={type}
        onClick={(event) => { if (feel) tap(feel); onClick?.(event); }}
        className={cx(
            'press inline-flex select-none items-center justify-center gap-2 font-bold leading-tight disabled:pointer-events-none disabled:opacity-40',
            size === 'lg' ? 'min-h-[56px] px-5 text-[18px]' : size === 'sm' ? 'min-h-[38px] px-3 text-[14px]' : 'min-h-[46px] px-4 text-[15.5px]',
            BUTTON[kind],
            className
        )}
        {...rest}
    >
        {Icon && <Icon size={iconSize || (size === 'lg' ? 23 : size === 'sm' ? 16 : 19)} className="shrink-0" />}
        {children}
    </button>
);

export const IconButton = ({ icon: Icon, label, size = 21, className, onClick, feel = 'light', active, ...rest }) => (
    <button
        type="button"
        aria-label={label}
        title={label}
        aria-pressed={active}
        onClick={(event) => { if (feel) tap(feel); onClick?.(event); }}
        className={cx('press flex h-11 w-11 shrink-0 items-center justify-center disabled:opacity-30', className)}
        {...rest}
    >
        <Icon size={size} />
    </button>
);

/* Podržanie prsta opakuje krok – rýchle ubratie viacerých bodov. Ťuknutie po
   podržaní sa zahodí, inak by pribudol krok navyše. */
export const useHold = (action) => {
    const timer = useRef(null);
    const held = useRef(false);
    const latest = useRef(action); // časovač prežije prekreslenie, stará akcia by krokovala stále z tej istej hodnoty
    latest.current = action;
    const stop = () => { clearTimeout(timer.current); timer.current = null; };
    // Riadok môže zmiznúť pod prstom (posledný kus z košíka).
    useEffect(() => () => clearTimeout(timer.current), []);
    const start = (event) => {
        if (event.button) return;
        held.current = false;
        const run = (delay) => {
            timer.current = setTimeout(() => {
                held.current = true;
                if (latest.current() === false) return stop();
                tap('light');
                return run(Math.max(60, delay * 0.8));
            }, delay);
        };
        stop();
        run(420);
    };
    return {
        onPointerDown: start,
        onPointerUp: stop,
        onPointerLeave: stop,
        onPointerCancel: stop,
        onContextMenu: (event) => event.preventDefault(),
        onClickCapture: (event) => {
            if (!held.current) return;
            held.current = false;
            event.preventDefault();
            event.stopPropagation();
        }
    };
};

export const Stepper = ({ value, onChange, min = 0, max = Infinity, label, display, compact = false, className, tone = '' }) => {
    const step = (delta) => {
        const next = Math.max(min, Math.min(max, (Number(value) || 0) + delta));
        if (next === value) return false;
        onChange(next);
        return true;
    };
    const less = useHold(() => step(-1));
    const more = useHold(() => step(1));
    const button = compact ? 'h-9 w-9' : 'h-11 w-11';
    return (
        <div className={cx('inline-flex items-center', className)} role="group" aria-label={label}>
            <button type="button" aria-label={`${label || 'Hodnota'}: ubrat`} disabled={value <= min} onClick={() => { tap(); step(-1); }} {...less} className={cx('press flex items-center justify-center disabled:opacity-25', button)}><Minus size={compact ? 16 : 19} /></button>
            <span className={cx('text-center font-display font-semibold tabular-nums leading-none', compact ? 'min-w-[1.6rem] text-[20px]' : 'min-w-[2.2rem] text-[27px]', tone)} aria-live="polite">{display ?? value}</span>
            <button type="button" aria-label={`${label || 'Hodnota'}: přidat`} disabled={value >= max} onClick={() => { tap(); step(1); }} {...more} className={cx('press flex items-center justify-center disabled:opacity-25', button)}><Plus size={compact ? 16 : 19} /></button>
        </div>
    );
};

export const Switch = ({ checked, onChange, label, hint, disabled }) => (
    <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => { tap(); onChange(!checked); }}
        className="press flex min-h-[52px] w-full items-center gap-3 py-2 text-left disabled:opacity-40"
    >
        <span className="min-w-0 flex-1">
            <span className="block text-[16px] font-bold leading-tight">{label}</span>
            {hint && <span className="mt-0.5 block text-[13.5px] leading-snug text-fl-text-muted">{typeof hint === 'string' ? signs(hint) : hint}</span>}
        </span>
        <span className={cx('relative block h-[28px] w-[50px] shrink-0 cut-block transition-colors', checked ? 'bg-fl-primary' : 'bg-fl-border')}>
            <span className={cx('absolute top-[4px] flex h-[20px] w-[20px] items-center justify-center cut-block bg-fl-card text-fl-primary transition-transform duration-200 ease-page', checked ? 'translate-x-[25px]' : 'translate-x-[5px]')}>
                {checked && <Check size={13} />}
            </span>
        </span>
    </button>
);

/* Prepínač z niekoľkých možností na jednej lište. */
export const Segmented = ({ value, options, onChange, label, className, dark = false, wrap = false }) => (
    <div role="radiogroup" aria-label={label} className={cx('flex gap-1', wrap && 'flex-wrap', className)}>
        {options.map(option => {
            const active = option.id === value;
            const Icon = option.icon;
            return (
                <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    disabled={option.disabled}
                    onClick={() => { tap(); onChange(option.id); }}
                    className={cx(
                        'press flex min-h-[42px] min-w-0 flex-1 items-center justify-center gap-1.5 px-2 text-[14.5px] font-bold leading-tight disabled:opacity-30',
                        active
                            ? 'cut-block bg-fl-primary text-white'
                            : dark ? 'cut-block-alt bg-white/[0.07] text-current' : 'cut-block-alt bg-fl-paper text-fl-surface'
                    )}
                >
                    {Icon && <Icon size={17} className="shrink-0" />}
                    <span className={wrap ? '' : 'truncate'}>{option.label}</span>
                </button>
            );
        })}
    </div>
);

const SOURCE_STYLE = {
    homebrew: 'bg-[#7a4a9c]/15 text-fl-will',
    talent: 'bg-fl-primary/10 text-fl-primary',
    handbook: 'bg-fl-surface/10 text-fl-surface-hover',
    gear: 'bg-fl-good/15 text-fl-good',
    manual: 'bg-fl-surface/10 text-fl-surface-hover'
};
export const SourceTag = ({ source, className }) => {
    const meta = SOURCE_META[source];
    if (!meta) return null;
    return <span className={cx('inline-block shrink-0 px-1.5 py-[3px] text-[11.5px] font-bold uppercase leading-none tracking-[0.05em]', SOURCE_STYLE[source], className)}>{meta.short}</span>;
};

/* Oddiel stránky: nadpis zlomeným písmom a linka ťahaná dlátom. */
export const Section = ({ id, title, icon: Icon, action, children, className }) => (
    <section id={id} className={className}>
        <div className="flex items-end gap-2.5">
            {Icon && <Icon size={20} className="mb-[5px] shrink-0 text-fl-primary" />}
            <h2 className="min-w-0 flex-1 truncate font-display text-[25px] font-semibold leading-tight text-fl-surface">{title}</h2>
            {action}
        </div>
        <div className="hair-line mb-2.5 text-fl-surface" aria-hidden="true" />
        {children}
    </section>
);

export const Leaf = ({ className, children, frame = true, ...rest }) => (
    <div className={cx('leaf', frame && 'hair-frame', className)} {...rest}>{children}</div>
);

/* Odtlačok pečiatky – stav, výsledok, varovanie. */
export const Stamp = ({ children, tone = 'text-fl-blood', className, animate = true }) => (
    <span className={cx('inline-block border-[2.5px] border-current px-2.5 pb-[3px] pt-[5px] font-display text-[19px] font-bold leading-none', '-rotate-[4deg]', tone, animate && 'animate-stamp-in', className)}>{children}</span>
);

/* Riadok, ktorý niekam vedie, alebo (s `expanded`) pod sebou niečo rozbalí. */
export const RowButton = ({ icon: Icon, title, text, value, onClick, tone, className, disabled, expanded, arrow = true }) => (
    <button
        type="button"
        disabled={disabled}
        aria-expanded={expanded}
        onClick={() => { tap(); onClick?.(); }}
        className={cx('press flex min-h-[54px] w-full items-center gap-3 py-2 text-left disabled:opacity-40', className)}
    >
        {Icon && <Icon size={23} className={cx('shrink-0', tone || 'text-fl-primary')} />}
        <span className="min-w-0 flex-1">
            <span className="block text-[16px] font-bold leading-tight">{title}</span>
            {text && <span className="mt-0.5 block text-[13.5px] leading-snug text-fl-text-muted">{text}</span>}
        </span>
        {value !== undefined && <span className="shrink-0 font-display text-[21px] font-semibold leading-none">{value}</span>}
        {arrow && <ChevronRight size={17} className={cx('shrink-0 text-fl-text-muted transition-transform duration-200', expanded && 'rotate-90')} />}
    </button>
);

/* Riadok na písanie: linka na papieri, nie políčko formulára. */
export const Field = ({ label, value, onChange, multiline = false, hint, className, inputClass, type = 'text', ...rest }) => {
    const Tag = multiline ? 'textarea' : 'input';
    return (
        <label className={cx('block', className)}>
            {label && <span className="mb-0.5 block text-[13px] font-bold leading-tight text-fl-primary">{label}</span>}
            <Tag
                type={multiline ? undefined : type}
                value={value ?? ''}
                onChange={(event) => onChange(event.target.value)}
                className={cx('field-line w-full bg-transparent px-0.5 text-[17px] font-medium leading-snug text-fl-surface outline-none placeholder:text-fl-text-muted/60', multiline ? 'min-h-[58px] resize-none py-1.5' : 'min-h-[42px]', inputClass)}
                {...rest}
            />
            {hint && <span className="mt-0.5 block text-[13px] leading-snug text-fl-text-muted">{typeof hint === 'string' ? signs(hint) : hint}</span>}
        </label>
    );
};

export const SearchField = ({ value, onChange, placeholder, autoFocus, dark = false, className }) => (
    <label className={cx('flex min-h-[48px] items-center gap-2 px-3 cut-block-alt', dark ? 'bg-white/[0.08]' : 'bg-fl-paper', className)}>
        <Search size={19} className="shrink-0 opacity-60" />
        <input
            type="search"
            enterKeyHint="search"
            value={value}
            autoFocus={autoFocus}
            onChange={(event) => onChange(event.target.value)}
            placeholder={placeholder}
            aria-label={placeholder}
            className="min-w-0 flex-1 bg-transparent py-2 text-[16.5px] text-current outline-none placeholder:text-fl-text-muted"
        />
        {value && <button type="button" onClick={() => onChange('')} aria-label="Vymazat hledání" className="press -mr-2 flex h-10 w-10 items-center justify-center opacity-70"><X size={18} /></button>}
    </label>
);

/* Lístok na vypnutie/zapnutie filtra. */
export const Chip = ({ active, onClick, children, icon: Icon, className, dark = false, ...rest }) => (
    <button
        type="button"
        aria-pressed={active}
        onClick={() => { tap(); onClick?.(); }}
        className={cx('press inline-flex min-h-[40px] shrink-0 items-center gap-1.5 px-3 text-[14.5px] font-bold leading-none cut-block-alt', active ? 'bg-fl-primary text-white' : dark ? 'bg-white/[0.08]' : 'bg-fl-paper text-fl-surface', className)}
        {...rest}
    >
        {Icon && <Icon size={16} className="shrink-0" />}
        {children}
    </button>
);
export const ChipRow = ({ children, className }) => <div className={cx('scrollbar-hide -mx-4 flex gap-1.5 overflow-x-auto px-4', className)} data-no-drag>{children}</div>;

export const Empty = ({ icon: Icon, title, children }) => (
    <div className="px-6 py-8 text-center">
        {Icon && <Icon size={42} className="mx-auto mb-2 text-fl-text-muted opacity-60" />}
        <p className="font-display text-[23px] font-semibold leading-tight">{title}</p>
        {children && <div className="mx-auto mt-1.5 max-w-xs text-[15px] leading-snug text-fl-text-muted">{children}</div>}
    </div>
);

export const Hint = ({ children, className }) => <p className={cx('text-[13.5px] leading-snug text-fl-text-muted', className)}>{typeof children === 'string' ? signs(children) : children}</p>;

export const Meter = ({ value, max, tone = 'bg-fl-primary', label, className }) => (
    <div className={cx('relative h-[9px] overflow-hidden cut-block bg-fl-border/60', className)} role="meter" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}>
        <div className={cx('absolute inset-y-0 left-0 transition-[width] duration-500 ease-page', tone)} style={{ width: `${Math.max(0, Math.min(100, max ? (value / max) * 100 : 0))}%` }} />
    </div>
);

export { cx };
