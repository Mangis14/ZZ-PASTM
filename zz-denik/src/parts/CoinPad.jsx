/* Mince a číselník: vlastná klávesnica, aby sa nevysúvala systémová cez pol
   obrazovky. `children` = čo patrí medzi mince a číslice. */
import React, { useState } from 'react';
import { tap } from '../native/haptics.js';
import { Coin, COINS } from '../screens/diary/Supplies.jsx';
import { cx } from '../ui/kit.jsx';
import { ArrowLeft } from '../ui/icons.jsx';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', 'back'];
export const NO_COINS = { gold: 0, silver: 0, copper: 0 };

const CoinPad = ({ value, onChange, children }) => {
    const [coin, setCoin] = useState('silver');
    const press = (key) => {
        tap();
        onChange(current => {
            const text = String(current[coin] || '');
            const next = key === 'back' ? text.slice(0, -1) : `${text === '0' ? '' : text}${key}`;
            return { ...current, [coin]: Math.min(99999, Number(next) || 0) };
        });
    };
    return (
        <>
            <div className="mt-3 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Mince">
                {COINS.map(item => (
                    <button key={item.id} type="button" role="radio" aria-checked={coin === item.id} onClick={() => { tap(); setCoin(item.id); }} className={cx('press flex min-h-[86px] flex-col items-center justify-center gap-1 bg-fl-paper cut-block-alt', coin === item.id && 'ring-[3px] ring-inset ring-fl-primary')}>
                        <span className="flex items-center gap-1.5"><Coin {...item} size={28} /><b className="font-display text-[33px] font-semibold leading-none tabular-nums">{value[item.id]}</b></span>
                        <span className="text-[13px] font-bold leading-none text-fl-text-muted">{item.label}</span>
                    </button>
                ))}
            </div>
            {children}
            <div className="mt-3 grid grid-cols-3 gap-1.5" aria-label="Číselník">
                {KEYS.map(key => (
                    <button key={key} type="button" onClick={() => press(key)} aria-label={key === 'back' ? 'Smazat číslici' : key} className="press flex min-h-[54px] items-center justify-center bg-fl-paper font-display text-[27px] font-semibold leading-none cut-block-alt">{key === 'back' ? <ArrowLeft size={25} /> : key}</button>
                ))}
            </div>
        </>
    );
};

export default CoinPad;
