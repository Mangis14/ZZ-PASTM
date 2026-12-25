/* Cena tak, ako stojí v cenníku: číslo a minca. */
import React from 'react';
import { formatPriceValue } from '../goods/goodsFormat.js';
import { Coin, COINS } from '../screens/diary/Supplies.jsx';
import { plural } from '../utils/format.js';
import { cx } from '../ui/kit.jsx';

const COIN = Object.fromEntries(COINS.map(coin => [coin.id, coin]));
const NAMES = { gold: ['zlatá', 'zlaté', 'zlatých'], silver: ['stříbrná', 'stříbrné', 'stříbrných'], copper: ['měďák', 'měďáky', 'měďáků'] };

export const Price = ({ price, size = 'md', className }) => {
    if (!(Number(price?.value) > 0)) return <span className={cx('text-[14px] font-bold text-fl-text-muted', className)}>bez ceny</span>;
    const big = size === 'lg';
    return (
        <span className={cx('inline-flex items-center gap-1 whitespace-nowrap font-display font-semibold leading-none tabular-nums', big ? 'text-[30px]' : 'text-[20px]', className)}>
            {formatPriceValue(price.value)}
            <Coin {...COIN[price.currency]} size={big ? 26 : 18} />
            <span className="sr-only">{` ${plural(Number(price.value), NAMES[price.currency])}`}</span>
            {price.per && <span className={cx('font-sans font-bold opacity-70', big ? 'text-[15px]' : 'text-[12px]')}>{price.per}</span>}
        </span>
    );
};

export default Price;
