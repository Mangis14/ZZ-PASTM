import React, { useMemo, useState } from 'react';
import { Clock, Dices, Flame, Hammer, Minus, Plus, Star, Wrench, X } from 'lucide-react';
import useDialog from '../../hooks/useDialog';
import { useCatalog } from '../../context/CatalogContext';
import { kindForCatalogItem } from '../../utils/gear';
import { parseGearValue } from '../../utils/items';
import { formatQty } from '../../utils/format';
import {
    findFuels, findSubstitutes, planCraft, QUALITY_BONUS_TALENTS, QUALITY_PRICE_TALENTS
} from '../../utils/crafting';

const EMPTY_VALUES = ['', '-', '–', '—'];
const isBlank = (value) => EMPTY_VALUES.includes(String(value ?? '').trim());
const signed = (value) => `${value >= 0 ? '+' : '−'}${Math.abs(value)}`;
const lowerFirst = (value) => (value ? value.charAt(0).toLocaleLowerCase('cs') + value.slice(1) : value);

const SectionTitle = ({ icon: Icon, children }) => (
    <h3 className="flex items-center gap-1.5 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-fl-primary">
        {Icon && <Icon size={12} aria-hidden="true" />}
        {children}
    </h3>
);

const Mark = ({ ok }) => (
    <span
        className={`inline-block w-4 shrink-0 text-center font-bold ${ok ? 'text-green-700 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}
        aria-label={ok ? 'splněno' : 'chybí'}
    >
        {ok ? '✓' : '✗'}
    </span>
);

const Chip = ({ active, disabled = false, onClick, children }) => (
    <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-pressed={active}
        className={`min-h-10 shrink-0 rounded-full px-3 text-xs font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
            active ? 'bg-fl-primary text-white' : 'border border-fl-border bg-fl-paper-bright text-fl-surface'
        }`}
    >
        {children}
    </button>
);

const selectClass = 'min-h-10 w-full min-w-0 rounded-lg border border-fl-border bg-fl-paper-bright px-2 text-xs font-bold text-fl-surface focus:border-fl-primary focus:outline-none';

/* Text efektu lepšieho materiálu do voľby: „Kované železo (−2, +1 k předmětu) · máš 1“. */
const substituteLabel = ({ material, available, effect }) => {
    const parts = [];
    if (effect.penalty) parts.push(`−${effect.penalty}`);
    if (effect.rollBonus) parts.push(`+${effect.rollBonus} k hodu`);
    if (effect.itemBonus) parts.push(`+${effect.itemBonus} k předmětu`);
    if (effect.itemBonusDie) parts.push(`+k${effect.itemBonusDie}`);
    if (parts.length === 0) parts.push('bez postihu');
    return `${material} (${parts.join(', ')}) · máš ${available}`;
};

const talentDieLabel = (die) => {
    if (die === 6) return 'k6 (+1 kostka)';
    return die ? `k${die}` : '';
};

/* Výsledné hodnoty predmetu s bonusom z materiálu a kvality. */
const itemPreview = (recipe, plan) => {
    const kind = kindForCatalogItem(recipe);
    const bonus = plan.itemBonus;
    const bump = (value, plus) => {
        const current = parseGearValue(value);
        if (current === null) return null;
        const next = current + bonus;
        return plus ? `${next >= 0 ? '+' : ''}${next}` : String(next);
    };
    const describe = (label, value, plus) => {
        if (isBlank(value)) return bonus ? `${label} +${bonus}` : '';
        if (!bonus) return `${label} ${value}`;
        const next = bump(value, plus);
        return next !== null ? `${label} ${value} → ${next}` : `${label} ${value} (+${bonus})`;
    };
    const parts = [];
    if (kind === 'weapon') {
        parts.push(describe('bonus', recipe.Bonus, true));
        if (!isBlank(recipe.Zranění)) parts.push(`zranění ${recipe.Zranění}`);
    } else if (kind !== 'gear') {
        parts.push(describe(kind === 'shield' ? 'bonus' : 'zbroj', recipe.Zbroj, false));
    } else if (bonus) {
        parts.push(`bonus +${bonus}`);
    }
    if (plan.itemBonusDie) parts.push(`artefaktová kostka k${plan.itemBonusDie}`);
    if (plan.priceMultiplier > 1) parts.push(`cena ×${plan.priceMultiplier}`);
    return parts.filter(Boolean).join(' · ');
};

/* Okno výroby (spodný panel): recept, suroviny, lepší materiál, kvalita,
   palivo, náradie, počet kusov a súhrn hodu. Logika je v utils/crafting.js. */
const CraftingModal = ({ char, recipe, onClose, onCraft }) => {
    const panelRef = useDialog(onClose);
    const { allItems: catalog } = useCatalog();
    const [quantity, setQuantity] = useState(null); // null = koľko dovolia suroviny
    const [choices, setChoices] = useState({});
    const [substitutes, setSubstitutes] = useState({});
    const [quality, setQuality] = useState(0);
    const [fuel, setFuel] = useState(null);
    const [manualOk, setManualOk] = useState({});
    const [toolsOk, setToolsOk] = useState(false);

    const name = recipe?.Předmět || '';

    const maxQuantity = useMemo(() => Math.max(1, planCraft({
        char, recipe, catalog, quantity: 99, choices, substitutes, quality, fuel, manualOk
    }).maxCraftable), [char, recipe, catalog, choices, substitutes, quality, fuel, manualOk]);
    const count = quantity === null ? maxQuantity : Math.min(Math.max(1, quantity), maxQuantity);

    const plan = useMemo(() => planCraft({
        char, recipe, catalog, quantity: count, choices, substitutes, quality, fuel, manualOk
    }), [char, recipe, catalog, count, choices, substitutes, quality, fuel, manualOk]);

    const substituteOptions = useMemo(
        () => plan.components.map(component => (component.manual ? [] : findSubstitutes(char, component.material, catalog))),
        [char, catalog, plan.components]
    );
    const fuels = useMemo(() => findFuels(char, catalog), [char, catalog]);

    const talentProblem = plan.reasons.some(reason => reason.startsWith('Chybí talent') || reason.startsWith('Talent '));
    const requiredText = plan.talent.required
        .map(talent => (talent.minRank > 1 ? `${talent.name} ${talent.minRank}+` : talent.name))
        .join(' / ');
    const qualityBonus = QUALITY_BONUS_TALENTS.includes(plan.talent.name);
    const qualityPrice = QUALITY_PRICE_TALENTS.includes(plan.talent.name);
    const preview = itemPreview(recipe, plan);
    const needsTools = plan.tools.length > 0;
    const ready = plan.canCraft && (toolsOk || !needsTools);

    const crafting = Math.max(0, Number(char?.skills?.crafting) || 0);
    const dieLabel = talentDieLabel(plan.talent.die);
    const formula = [
        `Síla ${plan.dice.base}`,
        `+ Řemesla ${crafting}${plan.talent.die === 6 ? ' (+1 talent)' : ''}`,
        plan.modifier ? `${plan.modifier > 0 ? '+' : '−'} ${Math.abs(plan.modifier)}` : '',
        plan.talent.die >= 8 ? `+ k${plan.talent.die}` : ''
    ].filter(Boolean).join(' ');
    const modifierParts = [
        ...plan.substitutes.map(sub => (sub.rollBonus - sub.penalty ? `${sub.material} ${signed(sub.rollBonus - sub.penalty)}` : '')),
        plan.quality ? `kvalita −${plan.quality}` : '',
        plan.fuel ? `${lowerFirst(plan.fuel.material)} ${signed(plan.fuel.bonus)}` : ''
    ].filter(Boolean);

    const setChoice = (index, value) => {
        setChoices(prev => ({ ...prev, [index]: value }));
        // Iná surovina → pôvodný lepší materiál už nemusí sedieť.
        setSubstitutes(prev => {
            const next = { ...prev };
            delete next[index];
            return next;
        });
    };

    const setSubstitute = (index, value) => {
        setSubstitutes(prev => {
            const next = { ...prev };
            if (value) next[index] = value;
            else delete next[index];
            return next;
        });
    };

    const qualityLevels = [
        { value: 0, label: 'Běžná', minRank: 0 },
        { value: 1, label: qualityPrice ? '2× cena (2× déle, −1)' : '+1 (2× déle, −1)', minRank: 2 },
        { value: 2, label: qualityPrice ? '4× cena (4× déle, −2)' : '+2 (4× déle, −2)', minRank: 3 }
    ];

    const craft = () => {
        if (!ready) return;
        onCraft?.(recipe, { catalog, quantity: count, choices, substitutes, quality, fuel, manualOk });
        onClose();
    };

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
                aria-label={`Výroba: ${name}`}
                className="relative flex max-h-full w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-b-0 border-fl-primary bg-fl-card shadow-2xl outline-none animate-in fade-in slide-in-from-bottom-8 duration-300 sm:max-h-[90vh] sm:rounded-2xl sm:border-b"
                onClick={event => event.stopPropagation()}
            >
                <div className="flex items-center justify-between gap-2 border-b border-fl-border px-4 pb-3 pt-4">
                    <div className="min-w-0">
                        <p className="text-[10px] font-bold uppercase tracking-widest text-fl-text-muted">Výroba</p>
                        <h2 className="truncate font-serif text-xl font-bold tracking-wide text-fl-surface">{name}</h2>
                    </div>
                    <button type="button" onClick={onClose} aria-label="Zavřít" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-fl-primary hover:bg-fl-primary/15">
                        <X size={22} />
                    </button>
                </div>

                <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-3 text-sm text-fl-surface">
                    {/* Recept */}
                    <section aria-label="Recept" className="space-y-1">
                        {plan.timeText && (
                            <p className="flex items-start gap-1.5">
                                <Clock size={14} className="mt-0.5 shrink-0 text-fl-primary" aria-hidden="true" />
                                <span><span className="font-bold">Čas na kus:</span> {plan.timeText}</span>
                            </p>
                        )}
                        <p className="flex items-start gap-1.5">
                            <Star size={14} className="mt-0.5 shrink-0 text-fl-primary" aria-hidden="true" />
                            {plan.talent.required.length === 0 ? (
                                <span><span className="font-bold">Talent:</span> není potřeba</span>
                            ) : (
                                <span className="flex min-w-0 flex-wrap items-baseline gap-x-1">
                                    <span className="font-bold">Talent:</span>
                                    <span>{requiredText}</span>
                                    <Mark ok={!talentProblem} />
                                    <span className="text-fl-text-muted">
                                        {plan.talent.name
                                            ? `${plan.talent.name} ${plan.talent.rank}${dieLabel ? ` · ${dieLabel}` : ''}`
                                            : 'nemáš'}
                                    </span>
                                </span>
                            )}
                        </p>
                        {preview && (
                            <p className="flex items-start gap-1.5">
                                <Hammer size={14} className="mt-0.5 shrink-0 text-fl-primary" aria-hidden="true" />
                                <span><span className="font-bold">Výsledek:</span> {preview}</span>
                            </p>
                        )}
                    </section>

                    {/* Suroviny */}
                    <section aria-label="Suroviny">
                        <SectionTitle icon={Hammer}>Suroviny</SectionTitle>
                        {plan.components.length === 0 && (
                            <p className="text-xs text-fl-text-muted">Recept nemá suroviny.</p>
                        )}
                        <ul className="divide-y divide-fl-border">
                            {plan.components.map(component => {
                                const options = substituteOptions[component.index] || [];
                                return (
                                    <li key={component.index} className="space-y-1.5 py-2">
                                        <div className="flex items-start gap-2">
                                            <Mark ok={component.ok} />
                                            <div className="min-w-0 flex-1">
                                                <p className="break-words font-bold">
                                                    {component.manual ? component.label : component.usedMaterial}
                                                </p>
                                                <p className="text-xs text-fl-text-muted">
                                                    potřeba {component.needTotal}
                                                    {component.manual ? '' : ` · máš ${component.have}`}
                                                    {count > 1 && component.needPerItem !== component.needTotal ? ` (${formatQty(component.needPerItem)} na kus)` : ''}
                                                </p>
                                            </div>
                                            {component.manual && (
                                                <label className="flex min-h-10 shrink-0 items-center gap-2 text-xs font-bold">
                                                    <input
                                                        type="checkbox"
                                                        checked={Boolean(manualOk[component.index])}
                                                        onChange={event => setManualOk(prev => ({ ...prev, [component.index]: event.target.checked }))}
                                                        className="h-5 w-5 accent-fl-primary"
                                                    />
                                                    Mám
                                                </label>
                                            )}
                                        </div>
                                        {component.options.length > 1 && (
                                            <select
                                                value={component.optionIndex}
                                                onChange={event => setChoice(component.index, Number(event.target.value))}
                                                aria-label={`Varianta suroviny ${component.index + 1}`}
                                                className={selectClass}
                                            >
                                                {component.options.map((option, optionIndex) => (
                                                    <option key={optionIndex} value={optionIndex}>
                                                        {formatQty(option.qty)} {option.label}
                                                    </option>
                                                ))}
                                            </select>
                                        )}
                                        {options.length > 0 && (
                                            <label className="block space-y-1">
                                                <span className="text-[11px] font-bold uppercase tracking-wider text-fl-text-muted">Lepší materiál</span>
                                                <select
                                                    value={substitutes[component.index] || ''}
                                                    onChange={event => setSubstitute(component.index, event.target.value)}
                                                    className={selectClass}
                                                >
                                                    <option value="">{component.material} (běžný)</option>
                                                    {options.map(option => (
                                                        <option key={option.material} value={option.material}>{substituteLabel(option)}</option>
                                                    ))}
                                                </select>
                                            </label>
                                        )}
                                        {component.substitute && (
                                            <p className="text-xs text-fl-text-muted">
                                                {[
                                                    component.substitute.penalty ? `postih −${component.substitute.penalty}` : 'bez postihu',
                                                    component.substitute.rollBonus ? `+${component.substitute.rollBonus} k hodu` : '',
                                                    component.substitute.itemBonus ? `+${component.substitute.itemBonus} k předmětu` : '',
                                                    component.substitute.itemBonusDie ? `artefaktová kostka k${component.substitute.itemBonusDie}` : ''
                                                ].filter(Boolean).join(' · ')}
                                            </p>
                                        )}
                                    </li>
                                );
                            })}
                        </ul>
                    </section>

                    {/* Kvalita */}
                    {(qualityBonus || qualityPrice) && (
                        <section aria-label="Kvalita">
                            <SectionTitle icon={Star}>Kvalita</SectionTitle>
                            <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Kvalita výrobku">
                                {qualityLevels.map(level => {
                                    const allowed = plan.talent.rank >= level.minRank;
                                    const active = quality === level.value;
                                    return (
                                        <button
                                            key={level.value}
                                            type="button"
                                            onClick={() => setQuality(level.value)}
                                            disabled={!allowed}
                                            aria-pressed={active}
                                            className={`min-h-11 rounded-lg px-1.5 py-1 text-xs font-bold leading-tight transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                                                active ? 'bg-fl-primary text-white' : 'border border-fl-border bg-fl-paper-bright text-fl-surface'
                                            }`}
                                        >
                                            {level.label}
                                        </button>
                                    );
                                })}
                            </div>
                            {plan.talent.rank < 3 && (
                                <p className="mt-1 text-[11px] text-fl-text-muted">+1 od úrovně 2, +2 od úrovně 3.</p>
                            )}
                        </section>
                    )}

                    {/* Palivo */}
                    {fuels.length > 0 && (
                        <section aria-label="Palivo">
                            <SectionTitle icon={Flame}>Palivo</SectionTitle>
                            <div className="flex flex-wrap gap-2">
                                <Chip active={!fuel} onClick={() => setFuel(null)}>Bez paliva</Chip>
                                {fuels.map(option => (
                                    <Chip key={option.material} active={fuel === option.material} onClick={() => setFuel(option.material)}>
                                        {option.material} {signed(option.bonus)} · máš {option.available}
                                    </Chip>
                                ))}
                            </div>
                            {fuel && <p className="mt-1 text-[11px] text-fl-text-muted">Spálí se 1 jednotka i při neúspěchu.</p>}
                        </section>
                    )}

                    {/* Náradie */}
                    {needsTools && (
                        <section aria-label="Nářadí">
                            <SectionTitle icon={Wrench}>Nářadí</SectionTitle>
                            <label className="flex min-h-11 items-center gap-3 rounded-lg border border-fl-border bg-fl-paper-bright px-3 py-2">
                                <input
                                    type="checkbox"
                                    checked={toolsOk}
                                    onChange={event => setToolsOk(event.target.checked)}
                                    className="h-5 w-5 shrink-0 accent-fl-primary"
                                />
                                <span className="min-w-0 break-words text-sm">
                                    Mám nářadí: {plan.tools.map(lowerFirst).join(', ')}
                                </span>
                            </label>
                        </section>
                    )}

                    {/* Počet kusov */}
                    <section aria-label="Počet kusů">
                        <SectionTitle>Počet kusů</SectionTitle>
                        <div className="flex items-center gap-3">
                            <button
                                type="button"
                                onClick={() => setQuantity(Math.max(1, count - 1))}
                                disabled={count <= 1}
                                aria-label="Snížit počet kusů"
                                className="flex h-11 w-11 items-center justify-center rounded-full border border-fl-border text-fl-primary disabled:opacity-30"
                            >
                                <Minus size={16} strokeWidth={2.5} />
                            </button>
                            <span className="w-8 text-center font-serif text-2xl font-bold tabular-nums text-fl-surface" aria-live="polite">{count}</span>
                            <button
                                type="button"
                                onClick={() => setQuantity(Math.min(maxQuantity, count + 1))}
                                disabled={count >= maxQuantity}
                                aria-label="Zvýšit počet kusů"
                                className="flex h-11 w-11 items-center justify-center rounded-full border border-fl-primary/60 bg-fl-primary/10 text-fl-primary disabled:opacity-30"
                            >
                                <Plus size={16} strokeWidth={2.5} />
                            </button>
                            <p className="min-w-0 flex-1 text-xs text-fl-text-muted">
                                Nejvýš {maxQuantity} ks ze surovin. 1 úspěch = 1 kus, každý další úspěch = další kus.
                            </p>
                        </div>
                    </section>

                    {/* Súhrn hodu */}
                    <section aria-label="Shrnutí hodu" className="rounded-lg border border-fl-border bg-fl-paper-bright p-3">
                        <SectionTitle icon={Dices}>Shrnutí hodu</SectionTitle>
                        <p className="font-bold">{formula}</p>
                        <p className="text-xs text-fl-text-muted">
                            Kostky: {plan.dice.base} základ · {plan.dice.skill} dovednost
                            {plan.dice.d8 ? ' · k8' : ''}{plan.dice.d10 ? ' · k10' : ''}{plan.dice.d12 ? ' · k12' : ''}
                        </p>
                        {modifierParts.length > 0 && (
                            <p className="text-xs text-fl-text-muted">Modifikátor: {modifierParts.join(' · ')}</p>
                        )}
                        {plan.notes.map((note, index) => (
                            <p key={`note-${index}`} className="mt-1 text-xs text-fl-text-muted">{note}</p>
                        ))}
                        {plan.reasons.map((reason, index) => (
                            <p key={`reason-${index}`} className="mt-1 text-xs font-bold text-red-600 dark:text-red-400">{reason}</p>
                        ))}
                        {plan.canCraft && needsTools && !toolsOk && (
                            <p className="mt-1 text-xs font-bold text-red-600 dark:text-red-400">Potvrď nářadí.</p>
                        )}
                    </section>
                </div>

                <div className="border-t border-fl-border px-4 pt-3" style={{ paddingBottom: 'max(1rem, var(--safe-bottom))' }}>
                    <button
                        type="button"
                        onClick={craft}
                        disabled={!ready}
                        className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-fl-primary text-sm font-bold uppercase tracking-wider text-white transition-colors hover:bg-fl-primary-hover disabled:cursor-not-allowed disabled:opacity-40"
                    >
                        <Dices size={18} aria-hidden="true" /> Hodit na výrobu
                    </button>
                </div>
            </div>
        </div>
    );
};

export default CraftingModal;
