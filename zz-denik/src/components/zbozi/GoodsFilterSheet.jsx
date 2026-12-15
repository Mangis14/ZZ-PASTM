import React from 'react';
import { Backpack, X, Zap } from 'lucide-react';
import useDialog from '../../hooks/useDialog';
import {
    MANY_THINGS_RANKS, MANY_THINGS_RANK_HINTS, MANY_THINGS_RANK_LABELS, PSYCHIC_POWER_HINTS
} from './manyThings';

const pillClass = (isSelected) => `min-h-10 rounded-full border px-3 py-1.5 text-xs font-bold transition-colors active:opacity-80 ${
    isSelected
        ? 'border-fl-primary bg-fl-primary text-white'
        : 'border-fl-border bg-fl-paper-bright text-fl-surface hover:border-fl-primary hover:bg-fl-paper'
}`;

const GroupTitle = ({ icon: Icon, children, aside }) => (
    <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-fl-primary">
            {Icon && <Icon size={12} aria-hidden="true" />}
            {children}
        </h3>
        {aside}
    </div>
);

/* Možnosť je text alebo { value, label, hint } – hint je doplnok za názvom
   (úroveň talentu postavy, povolanie). */
const toOption = (option) => (typeof option === 'object' && option !== null
    ? option
    : { value: option, label: option, hint: '' });

const FilterPill = ({ option, selectedValues, onToggle }) => {
    const { value, label, hint } = toOption(option);
    const isSelected = selectedValues.includes(value);
    return (
        <button type="button" onClick={() => onToggle(value)} aria-pressed={isSelected} className={pillClass(isSelected)}>
            {label}
            {hint && <span className="font-normal opacity-75"> {hint}</span>}
        </button>
    );
};

/* Akcia v hlavičke skupiny (napr. „Jen moje talenty“). */
const GroupAction = ({ label, active, onClick }) => (
    <button
        type="button"
        onClick={onClick}
        aria-pressed={active}
        className={`min-h-8 shrink-0 rounded-full border px-2.5 text-[11px] font-bold transition-colors active:opacity-80 ${
            active
                ? 'border-fl-primary bg-fl-primary text-white'
                : 'border-fl-primary/40 text-fl-primary hover:bg-fl-primary/10'
        }`}
    >
        {label}
    </button>
);

/* Skupina pilúlok; so `sections` sú možnosti rozdelené pod malé nadpisy. */
const FilterPillGroup = ({ label, icon, options, sections, selectedValues, onToggle, onClear, action, note }) => (
    <section>
        <GroupTitle icon={icon} aside={action && <GroupAction {...action} />}>{label}</GroupTitle>
        {note && <p className="-mt-1 mb-2 text-[11px] text-fl-text-muted">{note}</p>}
        <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
            <button type="button" onClick={onClear} aria-pressed={selectedValues.length === 0} className={pillClass(selectedValues.length === 0)}>
                Vše
            </button>
            {!sections && options.map(option => (
                <FilterPill key={toOption(option).value} option={option} selectedValues={selectedValues} onToggle={onToggle} />
            ))}
        </div>
        {sections && sections.map(section => (
            <div key={section.key} className="mt-3" role="group" aria-label={`${label}: ${section.label}`}>
                <h4 className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-fl-text-muted">{section.label}</h4>
                <div className="flex flex-wrap gap-2">
                    {section.options.map(option => (
                        <FilterPill key={toOption(option).value} option={option} selectedValues={selectedValues} onToggle={onToggle} />
                    ))}
                </div>
            </div>
        ))}
    </section>
);

const ManyThingsFilter = ({ rank, wp, characterRank, willpower, psychicPower, wpOptions, onRankChange, onWpChange }) => (
    <section className={`rounded-lg border p-3 ${rank > 0 ? 'border-fl-primary bg-fl-primary/5' : 'border-fl-paper'}`}>
        <GroupTitle
            icon={Backpack}
            aside={characterRank > 0 && (
                <span className="text-[11px] font-bold uppercase tracking-wider text-fl-text-muted">
                    Tvůj stupeň: {MANY_THINGS_RANK_LABELS[characterRank]}
                </span>
            )}
        >
            Cesta mnoha věcí
        </GroupTitle>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Stupeň talentu Cesta mnoha věcí">
            <button type="button" onClick={() => onRankChange(0)} aria-pressed={rank === 0} className={pillClass(rank === 0)}>
                Vypnuto
            </button>
            {MANY_THINGS_RANKS.map(value => (
                <button key={value} type="button" onClick={() => onRankChange(value)} aria-pressed={rank === value} className={pillClass(rank === value)}>
                    {MANY_THINGS_RANK_LABELS[value]} stupeň{value === characterRank ? ' ★' : ''}
                </button>
            ))}
        </div>
        {rank > 0 && (
            <div className="mt-3 space-y-2">
                <p className="text-[11px] text-fl-text-muted">{MANY_THINGS_RANK_HINTS[rank]}.</p>
                {psychicPower && (
                    <p className="text-[11px] text-fl-text-muted">
                        <span className="font-bold text-fl-primary">Půlelf – Duševní síla:</span> první bod vůle se počítá za dva ({PSYCHIC_POWER_HINTS[rank]}).
                    </p>
                )}
                <GroupTitle icon={Zap}>
                    Utratím vůle
                    {Number.isFinite(willpower) && (
                        <span className="font-normal normal-case tracking-normal text-fl-text-muted">(máš {willpower})</span>
                    )}
                </GroupTitle>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Počet bodů vůle">
                    <button type="button" onClick={() => onWpChange(null)} aria-pressed={wp === null} className={pillClass(wp === null)}>
                        Libovolně
                    </button>
                    {wpOptions.map(value => (
                        <button
                            key={value}
                            type="button"
                            onClick={() => onWpChange(value)}
                            aria-pressed={wp === value}
                            className={`${pillClass(wp === value)} min-w-10 ${Number.isFinite(willpower) && value > willpower && wp !== value ? 'opacity-50' : ''}`}
                        >
                            {value}
                        </button>
                    ))}
                </div>
            </div>
        )}
    </section>
);

const resultLabel = (count) => {
    if (count === 1) return 'Zobrazit 1 výsledek';
    if (count >= 2 && count <= 4) return `Zobrazit ${count} výsledky`;
    return `Zobrazit ${count} výsledků`;
};

/* Spodný panel so všetkými ďalšími filtrami. Späť / Escape ho zavrie
   (useDialog), sekciu Zboží neopustí. */
const GoodsFilterSheet = ({ groups, manyThings, resultCount, activeCount, onReset, onClose }) => {
    const panelRef = useDialog(onClose);

    return (
        <div
            className="fixed inset-0 z-[9990] flex items-end justify-center bg-slate-950/80 animate-in fade-in duration-200 sm:items-center sm:p-4"
            style={{ paddingTop: 'calc(var(--safe-top) + 1rem)' }}
            onClick={onClose}
        >
            <div
                ref={panelRef}
                tabIndex={-1}
                role="dialog"
                aria-modal="true"
                aria-label="Filtry"
                className="relative flex max-h-full w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-b-0 border-fl-primary bg-fl-card shadow-2xl outline-none animate-in fade-in slide-in-from-bottom-8 duration-300 sm:max-h-[90vh] sm:rounded-2xl sm:border-b"
                onClick={event => event.stopPropagation()}
            >
                <div className="flex items-center justify-between gap-2 border-b border-fl-border px-4 pb-3 pt-4">
                    <h2 className="font-serif text-xl font-bold tracking-wide text-fl-surface">
                        Filtry{activeCount > 0 ? ` (${activeCount})` : ''}
                    </h2>
                    <button type="button" onClick={onClose} aria-label="Zavřít" className="flex h-11 w-11 items-center justify-center rounded-full text-fl-primary hover:bg-fl-primary/15">
                        <X size={22} />
                    </button>
                </div>

                <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-4 py-4">
                    {manyThings && <ManyThingsFilter {...manyThings} />}
                    {groups.map(group => (
                        <FilterPillGroup
                            key={group.key}
                            label={group.label}
                            icon={group.icon}
                            options={group.options}
                            sections={group.sections}
                            selectedValues={group.selectedValues}
                            onToggle={group.onToggle}
                            onClear={group.onClear}
                            action={group.action}
                            note={group.note}
                        />
                    ))}
                    {groups.length === 0 && !manyThings && (
                        <p className="py-6 text-center text-sm text-fl-text-muted">Pro vybrané kategorie nejsou další filtry.</p>
                    )}
                </div>

                <div className="flex gap-2 border-t border-fl-border px-4 pt-3" style={{ paddingBottom: 'max(1rem, var(--safe-bottom))' }}>
                    <button
                        type="button"
                        onClick={onReset}
                        disabled={activeCount === 0}
                        className="min-h-12 shrink-0 rounded-xl border border-fl-border px-4 text-xs font-bold uppercase tracking-wider text-fl-primary transition-colors hover:bg-fl-paper disabled:opacity-40"
                    >
                        Vyčistit
                    </button>
                    <button
                        type="button"
                        onClick={onClose}
                        className="min-h-12 flex-1 rounded-xl bg-fl-primary px-4 text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-fl-primary-hover"
                    >
                        {resultLabel(resultCount)}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default GoodsFilterSheet;
