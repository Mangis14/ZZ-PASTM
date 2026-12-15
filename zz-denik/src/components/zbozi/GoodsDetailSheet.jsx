import React, { useMemo } from 'react';
import { Backpack, Clock, Gift, Hammer, Shield, ShoppingCart, Star, Wrench, X, Zap } from 'lucide-react';
import useDialog from '../../hooks/useDialog';
import { useCatalog } from '../../context/CatalogContext';
import { planCraft } from '../../utils/crafting';
import { formatCoins } from '../../utils/money';
import {
    canAfford, detailTexts, hasCraftMaterials, isBlank, isEquippableCatalogItem, itemCopper,
    priceInfo, priceText, purseAfter, valueTiles
} from './goodsFormat';
import { MANY_THINGS_RANK_LABELS } from './manyThings';
import { PriceChip } from './Price';

const SectionTitle = ({ icon: Icon, children }) => (
    <h3 className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-fl-primary">
        {Icon && <Icon size={12} aria-hidden="true" />}
        {children}
    </h3>
);

const Mark = ({ ok }) => {
    if (ok === null) {
        return <span className="inline-block w-4 shrink-0 text-center font-bold text-fl-text-muted" aria-label="ověř sám">?</span>;
    }
    return (
        <span
            className={`inline-block w-4 shrink-0 text-center font-bold ${ok ? 'text-green-700 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}
            aria-label={ok ? 'splněno' : 'chybí'}
        >
            {ok ? '✓' : '✗'}
        </span>
    );
};

const secondaryClass = 'flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-lg border border-fl-border bg-fl-paper-bright px-2 text-xs font-bold uppercase tracking-wide text-fl-surface transition-colors hover:border-fl-primary hover:text-fl-primary active:scale-[0.98]';

/* Recept na 1 kus: talent, čas, náradie a suroviny s ✓/✗ podľa batohu. */
const CraftBlock = ({ item, char, onCraft }) => {
    const { allItems } = useCatalog();
    const plan = useMemo(
        () => planCraft({ char, recipe: item, catalog: allItems, quantity: 1 }),
        [char, item, allItems]
    );
    const talentProblem = plan.reasons.some(reason => reason.startsWith('Chybí talent') || reason.startsWith('Talent '));
    const talentText = plan.talent.required
        .map(talent => (talent.minRank > 1 ? `${talent.name} (úroveň ${talent.minRank})` : talent.name))
        .join(' nebo ');

    return (
        <section className="rounded-xl border border-fl-paper bg-fl-paper-bright p-3">
            <SectionTitle icon={Hammer}>Výroba</SectionTitle>
            <ul className="space-y-1 text-sm text-fl-surface">
                {!isBlank(item.Čas) && (
                    <li className="flex items-start gap-2">
                        <Clock size={14} className="mt-0.5 shrink-0 text-fl-primary" aria-hidden="true" />
                        <span><span className="text-fl-text-muted">Čas:</span> {item.Čas}</span>
                    </li>
                )}
                <li className="flex items-start gap-2">
                    {talentText ? <Mark ok={!talentProblem} /> : <Star size={14} className="mt-0.5 shrink-0 text-fl-primary" aria-hidden="true" />}
                    <span>
                        <span className="text-fl-text-muted">Talent:</span> {talentText || 'není potřeba'}
                        {talentText && plan.talent.name && !talentProblem ? <span className="text-fl-text-muted"> (máš {plan.talent.name} {plan.talent.rank})</span> : null}
                    </span>
                </li>
                {plan.tools.length > 0 && (
                    <li className="flex items-start gap-2">
                        <Wrench size={14} className="mt-0.5 shrink-0 text-fl-primary" aria-hidden="true" />
                        <span><span className="text-fl-text-muted">Nářadí:</span> {plan.tools.join(', ')}</span>
                    </li>
                )}
            </ul>
            {plan.components.length > 0 && (
                <>
                    <p className="mt-2 text-[11px] font-bold uppercase tracking-wider text-fl-text-muted">Suroviny na 1 kus</p>
                    <ul className="mt-1 space-y-1 text-sm text-fl-surface">
                        {plan.components.map(component => (
                            <li key={component.index} className="flex items-start gap-2">
                                <Mark ok={component.manual ? null : component.ok} />
                                <span className="min-w-0 flex-1 break-words">
                                    {component.raw}
                                    {!component.manual && (
                                        <span className="text-fl-text-muted"> · máš {component.have}</span>
                                    )}
                                    {component.manual && <span className="text-fl-text-muted"> · ověř sám</span>}
                                </span>
                            </li>
                        ))}
                    </ul>
                </>
            )}
            {onCraft && (
                <button
                    type="button"
                    onClick={onCraft}
                    className="mt-3 flex min-h-11 w-full items-center justify-center gap-1.5 rounded-lg border border-fl-primary/60 bg-fl-card text-xs font-bold uppercase tracking-wide text-fl-primary transition-colors hover:bg-fl-primary hover:text-white"
                >
                    <Hammer size={14} aria-hidden="true" /> Vyrobit
                </button>
            )}
        </section>
    );
};

/* Detail položky ako spodný panel (namiesto rozbaľovania karty).
   Späť / Escape zavrie panel, nie sekciu. */
const GoodsDetailSheet = ({
    item, char, purseCopper, ownedCount = 0, inCartCount = 0, manyThings = null,
    onClose, onBuy, onBuyAndEquip, onFree, onAddToCart, onCraft
}) => {
    const panelRef = useDialog(onClose);
    const tiles = valueTiles(item);
    const texts = detailTexts(item);
    const info = priceInfo(item);
    const affordable = canAfford(item, purseCopper);
    const copper = itemCopper(item);
    const equippable = isEquippableCatalogItem(item);
    const craftable = Boolean(onCraft) && hasCraftMaterials(item);
    const shortBy = info ? purseAfter(purseCopper, copper).missing : 0;

    let primary;
    if (!info) {
        primary = { label: 'Zdarma do batohu', icon: Gift, action: () => onFree(item) };
    } else if (equippable && onBuyAndEquip) {
        primary = { label: `Koupit a nasadit · ${priceText(item)}`, icon: Shield, action: () => onBuyAndEquip(item) };
    } else {
        primary = { label: `Koupit · ${priceText(item)}`, icon: ShoppingCart, action: () => onBuy(item) };
    }

    const PrimaryIcon = primary.icon;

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
                aria-label={item.Předmět}
                className="relative flex max-h-full w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-b-0 border-fl-primary bg-fl-card shadow-2xl outline-none animate-in fade-in slide-in-from-bottom-8 duration-300 sm:max-h-[90vh] sm:rounded-2xl sm:border-b"
                onClick={event => event.stopPropagation()}
            >
                <div className="flex items-start gap-2 border-b border-fl-border px-4 pb-3 pt-4">
                    <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-fl-primary">
                            {item.Category}
                            {item.homebrew && <span className="ml-2 rounded border border-fl-primary/40 px-1 text-[11px]">Homebrew</span>}
                        </p>
                        <h2 className="break-words font-serif text-xl font-bold leading-tight tracking-wide text-fl-surface">{item.Předmět}</h2>
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                            <PriceChip info={info} affordable={affordable} />
                            <span className="text-xs text-fl-text-muted">v měšci máš {formatCoins(purseCopper)}</span>
                        </div>
                    </div>
                    <button type="button" onClick={onClose} aria-label="Zavřít" className="-mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-fl-primary hover:bg-fl-primary/15">
                        <X size={22} />
                    </button>
                </div>

                <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4">
                    {tiles.length > 0 && (
                        <dl className="grid grid-cols-3 gap-2">
                            {tiles.map(entry => (
                                <div key={entry.label} className="min-w-0 rounded-lg border border-fl-paper bg-fl-paper-bright px-2 py-1.5">
                                    <dt className="text-[11px] font-bold uppercase tracking-wide text-fl-text-muted">{entry.label}</dt>
                                    <dd className="break-words text-sm font-bold text-fl-surface">{entry.value}</dd>
                                </div>
                            ))}
                        </dl>
                    )}

                    {(ownedCount > 0 || manyThings) && (
                        <div className="flex flex-wrap gap-2 text-xs">
                            {ownedCount > 0 && (
                                <span className="inline-flex items-center gap-1 rounded-full border border-green-700/40 px-2 py-1 font-bold text-green-800 dark:text-green-300">
                                    <Backpack size={12} aria-hidden="true" /> V batohu máš {ownedCount}×
                                </span>
                            )}
                            {manyThings && (
                                <span className="inline-flex items-center gap-1 rounded-full border border-fl-primary/50 bg-fl-primary/10 px-2 py-1 font-bold text-fl-primary">
                                    <Zap size={12} aria-hidden="true" /> Cesta mnoha věcí {MANY_THINGS_RANK_LABELS[manyThings.rank]}: {manyThings.cost} VŮLE
                                </span>
                            )}
                        </div>
                    )}

                    {texts.length > 0 && (
                        <div className="space-y-2 text-sm leading-relaxed text-fl-surface">
                            {texts.map(entry => (
                                <p key={entry.label}>
                                    <span className="font-bold text-fl-primary">{entry.label}:</span> {entry.text}
                                </p>
                            ))}
                        </div>
                    )}

                    {hasCraftMaterials(item) && char && (
                        <CraftBlock item={item} char={char} onCraft={craftable ? () => onCraft(item) : null} />
                    )}
                </div>

                <div className="space-y-2 border-t border-fl-border px-4 pt-3" style={{ paddingBottom: 'max(1rem, var(--safe-bottom))' }}>
                    {affordable === false && (
                        <p className="text-center text-xs font-bold text-red-700 dark:text-red-400" role="status">
                            Na tohle v měšci nemáš – chybí {formatCoins(shortBy)}.
                        </p>
                    )}
                    <button
                        type="button"
                        onClick={primary.action}
                        disabled={affordable === false}
                        className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-fl-primary px-3 text-sm font-bold uppercase tracking-wide text-white shadow-md transition-all hover:bg-fl-primary-hover active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 disabled:active:scale-100"
                    >
                        <PrimaryIcon size={17} aria-hidden="true" />
                        <span className="min-w-0 truncate">{primary.label}</span>
                    </button>
                    <div className="flex gap-2">
                        <button type="button" onClick={() => onAddToCart(item)} className={secondaryClass}>
                            <ShoppingCart size={14} aria-hidden="true" /> Do košíku{inCartCount > 0 ? ` (${inCartCount})` : ''}
                        </button>
                        {info && (
                            <button type="button" onClick={() => onFree(item)} className={secondaryClass} title="Zdarma do batohu (kořist, dar)">
                                <Gift size={14} aria-hidden="true" /> Zdarma
                            </button>
                        )}
                        {craftable && (
                            <button type="button" onClick={() => onCraft(item)} className={secondaryClass}>
                                <Hammer size={14} aria-hidden="true" /> Vyrobit
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default GoodsDetailSheet;
