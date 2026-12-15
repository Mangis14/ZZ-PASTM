import React, { useMemo, useState } from 'react';
import { Dices, Minus, Plus, Shield, X } from 'lucide-react';
import useDialog from '../../hooks/useDialog';
import { hapticTick } from '../../native/platform';
import { ATTACK_TYPES, effectiveArmorDice, isEmptyItem, wearGear } from '../../utils/gear';
import { parseGearValue } from '../../utils/items';

const PIECES = [
    { slot: 'armor', label: 'Zbroj' },
    { slot: 'helmet', label: 'Helma' }
];

const Stepper = ({ value, onChange, min = 0, max = 99, label }) => (
    <div className="flex items-center gap-1">
        <button
            type="button"
            onClick={() => onChange(Math.max(min, value - 1))}
            disabled={value <= min}
            aria-label={`Snížit ${label}`}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-fl-border text-fl-primary disabled:opacity-30"
        >
            <Minus size={15} strokeWidth={2.5} />
        </button>
        <span className="w-8 text-center font-serif text-xl font-bold tabular-nums text-fl-surface">{value}</span>
        <button
            type="button"
            onClick={() => onChange(Math.min(max, value + 1))}
            disabled={value >= max}
            aria-label={`Zvýšit ${label}`}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-fl-primary/60 bg-fl-primary/10 text-fl-primary disabled:opacity-30"
        >
            <Plus size={15} strokeWidth={2.5} />
        </button>
    </div>
);

/* Hod na zbroj: zbroj + helma se sčítají. Každá šestka sníží zranění o 1,
   každá jednička sníží hodnotu zbroje o 1 – hráč si vybere, kterému kusu. */
const ArmorHitModal = ({ char, onClose, updateChar, onApplyStrengthDamage }) => {
    const panelRef = useDialog(onClose);
    const [damage, setDamage] = useState(1);
    const [attackType, setAttackType] = useState('slash');
    const [doubled, setDoubled] = useState(false);
    const [ignoreArmor, setIgnoreArmor] = useState(false);
    const [dice, setDice] = useState(null);
    const [allocation, setAllocation] = useState({ armor: 0, helmet: 0 });
    const [applyToStrength, setApplyToStrength] = useState(true);

    const pieces = PIECES
        .map(piece => {
            const item = char[piece.slot];
            const rating = Math.max(0, parseGearValue(item?.rating) ?? 0);
            return { ...piece, item, rating, dice: ignoreArmor ? 0 : effectiveArmorDice(item, attackType) };
        })
        .filter(piece => !isEmptyItem(piece.item));
    const totalDice = pieces.reduce((sum, piece) => sum + piece.dice, 0) * (doubled ? 2 : 1);

    const sixes = dice ? dice.filter(value => value === 6).length : 0;
    const banes = dice ? dice.filter(value => value === 1).length : 0;
    const absorbed = Math.min(damage, sixes);
    const remaining = Math.max(0, damage - sixes);
    const ratingTotal = pieces.reduce((sum, piece) => sum + piece.rating, 0);
    const wearTotal = Math.min(banes, ratingTotal);
    const allocated = (allocation.armor || 0) + (allocation.helmet || 0);

    const roll = () => {
        hapticTick(25);
        const values = Array.from({ length: totalDice }, () => Math.floor(Math.random() * 6) + 1);
        setDice(values);
        // Výchozí rozdělení: nejdřív tělo, zbytek helma.
        const ones = values.filter(value => value === 1).length;
        const armorPiece = pieces.find(piece => piece.slot === 'armor');
        const helmetPiece = pieces.find(piece => piece.slot === 'helmet');
        const toArmor = Math.min(ones, armorPiece?.rating || 0);
        const toHelmet = Math.min(ones - toArmor, helmetPiece?.rating || 0);
        setAllocation({ armor: toArmor, helmet: toHelmet });
    };

    const confirm = () => {
        updateChar(prev => PIECES.reduce(
            (acc, piece) => wearGear(acc, { slot: piece.slot }, allocation[piece.slot] || 0),
            prev
        ));
        if (applyToStrength && remaining > 0) onApplyStrengthDamage?.(remaining);
        onClose();
    };

    const typeButtons = useMemo(() => ATTACK_TYPES, []);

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
                aria-label="Obdržet zásah"
                className="relative flex max-h-full w-full max-w-md flex-col overflow-hidden rounded-t-3xl border border-b-0 border-fl-primary bg-fl-card shadow-2xl outline-none animate-in fade-in slide-in-from-bottom-8 duration-300 sm:rounded-2xl sm:border-b"
                onClick={event => event.stopPropagation()}
            >
                <div className="flex items-center justify-between gap-2 border-b border-fl-border px-5 pb-3 pt-5">
                    <h2 className="flex items-center gap-2 font-serif text-xl font-bold tracking-wide text-fl-surface">
                        <Shield size={20} className="text-fl-primary" /> Obdržet zásah
                    </h2>
                    <button type="button" onClick={onClose} aria-label="Zavřít" className="flex h-11 w-11 items-center justify-center rounded-full text-fl-primary hover:bg-fl-primary/15">
                        <X size={22} />
                    </button>
                </div>

                <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-4">
                    {!dice && (
                        <>
                            <div className="flex items-center justify-between gap-3">
                                <span className="text-xs font-bold uppercase tracking-wide text-fl-primary">Zranění útoku</span>
                                <Stepper value={damage} onChange={setDamage} min={0} label="zranění" />
                            </div>

                            <div>
                                <span className="mb-2 block text-xs font-bold uppercase tracking-wide text-fl-primary">Typ útoku</span>
                                <div className="grid grid-cols-3 gap-2">
                                    {typeButtons.map(type => (
                                        <button
                                            key={type.id}
                                            type="button"
                                            onClick={() => setAttackType(type.id)}
                                            aria-pressed={attackType === type.id}
                                            className={`min-h-11 rounded-lg border px-2 text-xs font-bold ${attackType === type.id ? 'border-fl-primary bg-fl-primary text-white' : 'border-fl-border bg-fl-paper-bright text-fl-surface'}`}
                                        >
                                            {type.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="space-y-2">
                                <label className="flex min-h-11 items-center gap-3 text-sm text-fl-surface">
                                    <input type="checkbox" checked={doubled} onChange={event => setDoubled(event.target.checked)} className="h-5 w-5" />
                                    Zbroj se počítá dvojnásobně (dřevěný hrot, foukačka)
                                </label>
                                <label className="flex min-h-11 items-center gap-3 text-sm text-fl-surface">
                                    <input type="checkbox" checked={ignoreArmor} onChange={event => setIgnoreArmor(event.target.checked)} className="h-5 w-5" />
                                    Útok ignoruje zbroj
                                </label>
                            </div>

                            <div className="rounded-xl border border-fl-border bg-fl-paper/40 p-3 text-sm">
                                {pieces.length === 0 ? (
                                    <p className="text-fl-text-muted">Nemáš nasazenou zbroj ani helmu.</p>
                                ) : pieces.map(piece => (
                                    <div key={piece.slot} className="flex items-center justify-between gap-2 py-0.5">
                                        <span className="min-w-0 truncate"><strong>{piece.label}:</strong> {piece.item.name}</span>
                                        <span className="shrink-0 font-bold tabular-nums text-fl-primary">
                                            {piece.dice} {piece.dice !== piece.rating && <span className="text-[11px] font-normal text-fl-text-muted">(z {piece.rating})</span>}
                                        </span>
                                    </div>
                                ))}
                                <div className="mt-2 flex items-center justify-between border-t border-fl-border pt-2 font-bold">
                                    <span>Kostky zbroje</span>
                                    <span className="font-serif text-lg tabular-nums">{totalDice}</span>
                                </div>
                            </div>
                        </>
                    )}

                    {dice && (
                        <>
                            <div className="flex flex-wrap gap-2" aria-label="Výsledek hodu na zbroj">
                                {dice.length === 0 && <p className="text-sm text-fl-text-muted">Žádné kostky zbroje.</p>}
                                {dice.map((value, index) => (
                                    <span
                                        key={index}
                                        className={`flex h-10 w-10 items-center justify-center rounded-lg border-2 font-bold ${
                                            value === 6 ? 'border-green-600 bg-green-700 text-white' : value === 1 ? 'border-red-700 bg-red-800 text-white' : 'border-stone-500 bg-stone-800 text-white'
                                        }`}
                                    >
                                        {value}
                                    </span>
                                ))}
                            </div>

                            <div className="grid grid-cols-3 gap-2 text-center">
                                <div className="rounded-lg bg-fl-paper/50 p-2"><div className="text-[10px] font-bold uppercase text-fl-text-muted">Zranění</div><div className="font-serif text-xl font-bold">{damage}</div></div>
                                <div className="rounded-lg bg-green-900/15 p-2"><div className="text-[10px] font-bold uppercase text-green-800 dark:text-green-300">Pohlceno</div><div className="font-serif text-xl font-bold">{absorbed}</div></div>
                                <div className="rounded-lg bg-red-900/15 p-2"><div className="text-[10px] font-bold uppercase text-red-800 dark:text-red-300">Projde</div><div className="font-serif text-xl font-bold">{remaining}</div></div>
                            </div>

                            {wearTotal > 0 && (
                                <div className="rounded-xl border border-amber-600/50 bg-amber-900/10 p-3">
                                    <p className="mb-2 text-sm font-bold text-fl-surface">
                                        Poškození zbroje: {wearTotal}{allocated !== wearTotal && <span className="font-normal text-amber-700 dark:text-amber-300"> · rozděleno {allocated}</span>}
                                    </p>
                                    {pieces.map(piece => (
                                        <div key={piece.slot} className="flex items-center justify-between gap-2 py-1">
                                            <span className="min-w-0 truncate text-sm">
                                                <strong>{piece.label}</strong> <span className="text-fl-text-muted">{piece.rating} → {piece.rating - (allocation[piece.slot] || 0)}</span>
                                            </span>
                                            <Stepper
                                                label={`poškození ${piece.label}`}
                                                value={allocation[piece.slot] || 0}
                                                max={Math.min(piece.rating, wearTotal - allocated + (allocation[piece.slot] || 0))}
                                                onChange={value => setAllocation(prev => ({ ...prev, [piece.slot]: value }))}
                                            />
                                        </div>
                                    ))}
                                </div>
                            )}

                            {remaining > 0 && (
                                <label className="flex min-h-11 items-center gap-3 text-sm text-fl-surface">
                                    <input type="checkbox" checked={applyToStrength} onChange={event => setApplyToStrength(event.target.checked)} className="h-5 w-5" />
                                    Odečíst {remaining} ze Síly
                                </label>
                            )}
                        </>
                    )}
                </div>

                <div className="border-t border-fl-border px-5 pt-3" style={{ paddingBottom: 'max(1rem, var(--safe-bottom))' }}>
                    {!dice ? (
                        <button
                            type="button"
                            onClick={roll}
                            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-fl-primary text-sm font-bold uppercase tracking-wider text-white hover:bg-fl-primary-hover"
                        >
                            <Dices size={18} /> {totalDice > 0 ? `Hodit zbrojí (${totalDice})` : 'Bez zbroje – vyhodnotit'}
                        </button>
                    ) : (
                        <button
                            type="button"
                            onClick={confirm}
                            disabled={allocated !== wearTotal}
                            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-fl-primary text-sm font-bold uppercase tracking-wider text-white hover:bg-fl-primary-hover disabled:opacity-40"
                        >
                            Potvrdit
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ArmorHitModal;
