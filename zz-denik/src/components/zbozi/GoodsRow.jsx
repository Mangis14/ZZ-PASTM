import React, { memo } from 'react';
import { Backpack, Zap } from 'lucide-react';
import Highlight from '../common/Highlight';
import { goodsSummary, priceInfo } from './goodsFormat';
import { PriceChip } from './Price';

const Badge = ({ children, className = '' }) => (
    <span className={`inline-flex items-center gap-1 rounded border px-1.5 py-px text-[11px] font-bold leading-4 ${className}`}>
        {children}
    </span>
);

/* Jeden riadok zoznamu – iba názov, hlavné hodnoty, štítky a cena.
   Detail sa vytvorí až v spodnom paneli po ťuknutí. */
const GoodsRow = ({ item, query, affordable, ownedCount, wpCost, showCategory, onOpen }) => {
    const summary = goodsSummary(item);
    const hasBadges = showCategory || item.homebrew || ownedCount > 0 || wpCost !== null;

    return (
        <li>
            <button
                type="button"
                onClick={() => onOpen(item)}
                aria-haspopup="dialog"
                className="flex min-h-14 w-full items-start gap-3 rounded-lg border border-fl-paper bg-fl-card p-3 text-left shadow-sm transition-colors hover:border-fl-primary active:bg-fl-paper/40"
            >
                <div className="min-w-0 flex-1">
                    <h3 className="line-clamp-2 break-words text-[15px] font-bold leading-snug text-fl-surface">
                        <Highlight text={item.Předmět} query={query} />
                    </h3>
                    {summary && <p className="mt-0.5 truncate text-xs text-fl-text-muted">{summary}</p>}
                    {hasBadges && (
                        <div className="mt-1 flex flex-wrap items-center gap-1">
                            {showCategory && (
                                <span className="text-[11px] font-bold uppercase tracking-wide text-fl-primary/90">{item.Category}</span>
                            )}
                            {item.homebrew && (
                                <Badge className="border-fl-primary/40 uppercase text-fl-primary/90">Homebrew</Badge>
                            )}
                            {ownedCount > 0 && (
                                <Badge className="border-green-700/40 text-green-800 dark:text-green-300">
                                    <Backpack size={11} aria-hidden="true" /> v batohu {ownedCount}×
                                </Badge>
                            )}
                            {wpCost !== null && (
                                <Badge className="border-fl-primary/50 bg-fl-primary/10 text-fl-primary">
                                    <Zap size={11} aria-hidden="true" /> {wpCost} VŮLE
                                </Badge>
                            )}
                        </div>
                    )}
                </div>
                <PriceChip info={priceInfo(item)} affordable={affordable} />
            </button>
        </li>
    );
};

export default memo(GoodsRow);
