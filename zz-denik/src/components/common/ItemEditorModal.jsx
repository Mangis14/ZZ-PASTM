import React, { useMemo, useState } from 'react';
import { BookOpen, Save, X } from 'lucide-react';
import useDialog from '../../hooks/useDialog';
import GearStat from './GearStat';
import WeightSelect from './WeightSelect';
import { useCatalog } from '../../context/CatalogContext';
import { ATTACK_TYPES, ITEM_KINDS, linkItemToCatalog, parseModifiers, parseProtection, usesRating } from '../../utils/gear';

const FIELD = 'min-h-11 w-full rounded-lg border border-fl-border bg-fl-card px-3 text-sm text-fl-surface placeholder:text-fl-text-muted focus:border-fl-primary focus:outline-none';
const LABEL = 'text-[10px] font-bold uppercase tracking-wide text-fl-primary';
const SKILL_LABELS = {
    might: 'Svaly', endurance: 'Výdrž', melee: 'Boj zblízka', crafting: 'Řemesla', stealth: 'Plížení',
    sleightOfHand: 'Zlodějina', move: 'Mrštnost', marksmanship: 'Střelba', scouting: 'Ostražitost', lore: 'Příběhy',
    survival: 'Přežití', insight: 'Empatie', manipulation: 'Manipulace', performance: 'Vystupování',
    healing: 'Léčení', animalHandling: 'Zvířata'
};
const attackLabel = (id) => ATTACK_TYPES.find(type => type.id === id)?.label.toLowerCase() || id;

/* Úplná úprava predmetu: druh, štatistiky, vlastnosti a poznámky.
   Pracuje s kópiou, do postavy sa zapíše až tlačidlom Uložit.
   `lockKind` – predmet v slote nemôže zmeniť druh. */
const ItemEditorModal = ({ item, onSave, onClose, lockKind = false, title = 'Upravit předmět' }) => {
    const panelRef = useDialog(onClose);
    const { allItems } = useCatalog();
    const [draft, setDraft] = useState(item);
    const set = (field, value) => setDraft(prev => ({ ...prev, [field]: value }));

    const catalogMatch = useMemo(
        () => allItems.find(candidate => candidate.Předmět === draft.name?.trim()),
        [allItems, draft.name]
    );
    const modifiers = parseModifiers(draft.properties);
    const protection = parseProtection(draft.properties);
    const isWeapon = draft.kind === 'weapon';
    const isArmor = usesRating(draft);

    return (
        <div
            className="fixed inset-0 z-[9999] flex items-end justify-center bg-slate-950/80 animate-in fade-in duration-200 sm:items-center sm:p-4"
            style={{ paddingTop: 'calc(var(--safe-top) + 1rem)' }}
            onClick={onClose}
        >
            <div
                ref={panelRef}
                tabIndex={-1}
                role="dialog"
                aria-modal="true"
                aria-label={title}
                className="relative flex max-h-full w-full max-w-md flex-col overflow-hidden rounded-t-3xl border border-b-0 border-fl-primary bg-fl-card shadow-2xl outline-none animate-in fade-in slide-in-from-bottom-8 duration-300 sm:rounded-2xl sm:border-b"
                onClick={event => event.stopPropagation()}
            >
                <div className="flex items-center justify-between gap-2 border-b border-fl-border px-5 pb-3 pt-5">
                    <h2 className="font-serif text-xl font-bold tracking-wide text-fl-surface">{title}</h2>
                    <button type="button" onClick={onClose} aria-label="Zavřít" className="flex h-11 w-11 items-center justify-center rounded-full text-fl-primary hover:bg-fl-primary/15">
                        <X size={22} />
                    </button>
                </div>

                <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-4">
                    <label className="flex flex-col gap-1">
                        <span className={LABEL}>Název</span>
                        <input className={`${FIELD} font-bold`} value={draft.name} onChange={event => set('name', event.target.value)} />
                    </label>

                    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
                        <label className="flex min-w-0 flex-col gap-1">
                            <span className={LABEL}>Druh</span>
                            <select
                                className={FIELD}
                                value={draft.kind}
                                disabled={lockKind}
                                onChange={event => set('kind', event.target.value)}
                            >
                                {ITEM_KINDS.map(kind => <option key={kind.id} value={kind.id}>{kind.label}</option>)}
                            </select>
                        </label>
                        <label className="flex flex-col gap-1">
                            <span className={LABEL}>Váha</span>
                            <WeightSelect value={draft.weight} onChange={value => set('weight', value)} className="h-11 border border-fl-border bg-fl-card px-3" />
                        </label>
                    </div>

                    {catalogMatch && (
                        <button
                            type="button"
                            onClick={() => setDraft(prev => ({ ...linkItemToCatalog(prev, catalogMatch), weight: prev.weight }))}
                            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-fl-primary/30 bg-fl-primary/10 px-3 text-xs font-bold uppercase tracking-wide text-fl-primary hover:bg-fl-primary hover:text-white"
                        >
                            <BookOpen size={15} /> Načíst hodnoty z katalogu
                        </button>
                    )}

                    {isWeapon && (
                        <div className="space-y-3 rounded-xl border border-fl-border bg-fl-paper/30 p-3">
                            <GearStat
                                label="Bonus"
                                signed
                                value={draft.bonus}
                                maxValue={draft.bonusMax}
                                onChange={value => set('bonus', value)}
                                onMaxChange={value => set('bonusMax', value)}
                            />
                            <div className="grid grid-cols-3 gap-2">
                                <label className="flex min-w-0 flex-col gap-1">
                                    <span className={LABEL}>Zranění</span>
                                    <input className={`${FIELD} text-center font-bold`} inputMode="numeric" value={draft.damage} onChange={event => set('damage', event.target.value)} />
                                </label>
                                <label className="flex min-w-0 flex-col gap-1">
                                    <span className={LABEL}>Dosah</span>
                                    <input className={`${FIELD} px-2 text-center`} value={draft.range} onChange={event => set('range', event.target.value)} />
                                </label>
                                <label className="flex min-w-0 flex-col gap-1">
                                    <span className={LABEL}>Ruce</span>
                                    <input className={`${FIELD} px-2 text-center`} value={draft.hands} onChange={event => set('hands', event.target.value)} />
                                </label>
                            </div>
                            <label className="flex items-center gap-2 text-sm text-fl-surface">
                                <input type="checkbox" checked={Boolean(draft.ranged)} onChange={event => set('ranged', event.target.checked)} className="h-5 w-5 accent-fl-primary" />
                                Střelná zbraň
                            </label>
                        </div>
                    )}

                    {isArmor && (
                        <div className="rounded-xl border border-fl-border bg-fl-paper/30 p-3">
                            <GearStat
                                label={draft.kind === 'shield' ? 'Bonus štítu' : 'Třída zbroje'}
                                value={draft.rating}
                                maxValue={draft.ratingMax}
                                onChange={value => set('rating', value)}
                                onMaxChange={value => set('ratingMax', value)}
                            />
                            <p className="mt-2 text-[11px] text-fl-text-muted">
                                Lepší materiál (ocel, tvrzená useň, Železná šťáva…) zapiš jako vyšší maximum.
                            </p>
                        </div>
                    )}

                    <label className="flex flex-col gap-1">
                        <span className={LABEL}>Vlastnosti</span>
                        <input
                            className={FIELD}
                            placeholder={isWeapon ? 'sečná, bodná…' : 'MRŠTNOST -1, Třída zbroje 3 proti šípům…'}
                            value={draft.properties}
                            onChange={event => set('properties', event.target.value)}
                        />
                    </label>
                    {(modifiers.length > 0 || (isArmor && protection.length > 0)) && (
                        <div className="flex flex-wrap gap-1.5" aria-label="Účinky vlastností">
                            {modifiers.map(modifier => (
                                <span key={modifier.skill} className="rounded-full bg-amber-900/15 px-2 py-1 text-[11px] font-bold text-amber-700 dark:text-amber-300">
                                    {SKILL_LABELS[modifier.skill]} {modifier.value > 0 ? `+${modifier.value}` : `−${Math.abs(modifier.value)}`}
                                </span>
                            ))}
                            {isArmor && protection.map((rule, index) => (
                                <span key={index} className="rounded-full bg-fl-primary/15 px-2 py-1 text-[11px] font-bold text-fl-primary">
                                    {rule.factor ? 'polovina' : `max ${rule.rating}`} proti: {rule.types.map(attackLabel).join(', ')}
                                </span>
                            ))}
                        </div>
                    )}

                    <label className="flex flex-col gap-1">
                        <span className={LABEL}>Poznámky</span>
                        <textarea
                            rows={2}
                            className={`${FIELD} py-2`}
                            placeholder="Materiál, vylepšení, původ…"
                            value={draft.notes}
                            onChange={event => set('notes', event.target.value)}
                        />
                    </label>
                </div>

                <div className="grid grid-cols-2 gap-2 border-t border-fl-border px-5 pt-3" style={{ paddingBottom: 'max(1rem, var(--safe-bottom))' }}>
                    <button type="button" onClick={onClose} className="min-h-12 rounded-lg border border-fl-border text-xs font-bold uppercase tracking-widest text-fl-text-muted hover:bg-fl-paper">
                        Zrušit
                    </button>
                    <button
                        type="button"
                        onClick={() => onSave(draft)}
                        className="flex min-h-12 items-center justify-center gap-2 rounded-lg bg-fl-primary text-xs font-bold uppercase tracking-widest text-white hover:bg-fl-primary-hover"
                    >
                        <Save size={15} /> Uložit
                    </button>
                </div>
            </div>
        </div>
    );
};

export default ItemEditorModal;
