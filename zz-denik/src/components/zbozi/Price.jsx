import React from 'react';
import { Circle } from 'lucide-react';
import { formatPriceValue } from './goodsFormat';

const COIN_CLASS = {
    gold: 'text-[#FFD700]',
    silver: 'text-gray-400',
    copper: 'text-[#9E6649]'
};

export const CoinDot = ({ currency, size = 10 }) => (
    <Circle size={size} className={`shrink-0 fill-current ${COIN_CLASS[currency] || COIN_CLASS.silver}`} aria-hidden="true" />
);

const CURRENCY_NAMES = { gold: 'zl', silver: 'st', copper: 'm' };

/* Cena v košíku: hodnota, minca a prípadná jednotka („za hex“). */
export const PriceDisplay = ({ price, cena, size = 'sm' }) => (
    <span className={`inline-flex items-center gap-1 font-mono font-bold ${size === 'lg' ? 'text-base' : 'text-sm'}`}>
        {price && price.value ? (
            <>
                <span>{formatPriceValue(price.value)}</span>
                <CoinDot currency={price.currency} size={size === 'lg' ? 14 : 10} />
                <span className="sr-only">{CURRENCY_NAMES[price.currency]}</span>
                {price.per && <span className="font-sans text-[11px] font-normal text-fl-text-muted">{price.per}</span>}
            </>
        ) : (
            <span>{cena || '—'}</span>
        )}
    </span>
);

/* Malý štítok ceny v riadku: farba mince, jednotka, „—“ bez číselnej ceny,
   červený, keď na položku nie je v mešci dosť. */
export const PriceChip = ({ info, affordable }) => {
    if (!info) {
        return (
            <span className="inline-flex min-w-10 shrink-0 items-center justify-center rounded-md border border-fl-paper bg-fl-paper-light px-2 py-1 font-mono text-xs font-bold text-fl-text-muted" aria-label="Bez ceny">
                —
            </span>
        );
    }
    const short = affordable === false;
    return (
        <span
            className={`inline-flex max-w-[7.5rem] shrink-0 flex-wrap items-center justify-end gap-x-1 rounded-md border px-2 py-1 text-right font-mono text-xs font-bold ${
                short
                    ? 'border-red-600/50 bg-red-600/10 text-red-700 dark:text-red-400'
                    : 'border-fl-paper bg-fl-paper-light text-fl-surface'
            }`}
            title={short ? 'Na tohle v měšci nemáš' : undefined}
        >
            <span className="inline-flex items-center gap-1">
                {info.value}
                <CoinDot currency={info.currency} />
                <span className="sr-only">{CURRENCY_NAMES[info.currency]}</span>
            </span>
            {info.per && <span className="font-sans text-[11px] font-normal text-fl-text-muted">/ {info.per.replace(/^za\s+/i, '')}</span>}
            {short && <span className="sr-only">, nemáš dost peněz</span>}
        </span>
    );
};
