/* Zásoby a měšec. */
import React from 'react';
import { useChar } from '../../state/characters.js';
import { openLayer } from '../../state/ui.js';
import { adjustRawFood, SUPPLIES } from '../../state/actions/vitals.js';
import { formatCoins, moneyToCopper } from '../../utils/money.js';
import { tap } from '../../native/haptics.js';
import { Button, Stepper, cx } from '../../ui/kit.jsx';
import SupplyRow from '../../parts/SupplyRow.jsx';
import { Check, Coins, Fish, Users } from '../../ui/icons.jsx';

const Need = ({ done, children }) => (
    <span className={cx('flex min-h-[34px] flex-1 items-center justify-center gap-1.5 text-[14px] font-bold leading-none cut-block-alt', done ? 'bg-[#48601f] text-[#f3efd8]' : 'bg-fl-paper text-fl-text-muted')}>
        {done && <Check size={14} />}{children}
    </span>
);

export const TodayNeeds = () => {
    const quarter = useChar(char => char.quarter || {});
    return (
        <div className="flex gap-1.5" aria-label="Dnešní potřeby">
            <Need done={quarter.ateToday}>{quarter.ateToday ? 'Najedený' : 'Dnes jíst'}</Need>
            <Need done={quarter.drankToday}>{quarter.drankToday ? 'Napitý' : 'Dnes pít'}</Need>
            <Need done={quarter.sleptToday}>{quarter.sleptToday ? 'Vyspalý' : 'Dnes spát'}</Need>
        </div>
    );
};

export const COINS = [
    { id: 'gold', label: 'zlaté', fill: '#c0902a', edge: '#6d4c0c' },
    { id: 'silver', label: 'stříbrné', fill: '#a9a492', edge: '#5d594b' },
    { id: 'copper', label: 'měďáky', fill: '#a4582c', edge: '#5a2a10' }
];
export const Coin = ({ fill, edge, size = 30 }) => (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true">
        <path d="M16 1.5 22.5 3 27.8 7.4 30.4 14 29.8 20.6 26 26.4 20 30 13 30.4 6.6 27.4 2.4 21.8 1.4 15 3.8 8.4 9 3.4Z" fill={fill} stroke={edge} strokeWidth="1.6" />
        <path d="M16 6 21.6 7.6 25.4 12 25.8 18 22.4 23.4 16.4 25.8 10.4 24.4 6.6 19.6 6.2 13.6 9.8 8.4Z" fill="none" stroke={edge} strokeWidth="1" opacity="0.7" />
        <path d="M15.2 10 17 9.8 17.4 14.4 21 14.2 21 16.2 17.4 16.4 17.6 22 15.4 22 15.2 16.6 11.4 16.8 11.2 14.8 15 14.6Z" fill={edge} opacity="0.85" />
    </svg>
);

export const Purse = () => {
    const money = useChar(char => char.money || {});
    const total = moneyToCopper(money);
    return (
        <div>
            <div className="mb-1.5 flex items-center gap-2">
                <Coins size={20} className="text-fl-primary" />
                <h3 className="min-w-0 flex-1 font-display text-[23px] font-semibold leading-none">Měšec</h3>
                <span className="text-[14px] font-bold text-fl-text-muted">celkem {formatCoins(total)}</span>
            </div>
            <button type="button" onClick={() => { tap(); openLayer('money'); }} className="press grid w-full grid-cols-3 gap-2">
                {COINS.map(coin => (
                    <span key={coin.id} className="flex min-h-[62px] items-center justify-center gap-2 bg-fl-paper cut-block-alt">
                        <Coin {...coin} />
                        <span className="text-left leading-none"><b className="block font-display text-[25px] font-semibold leading-[0.9]">{Number(money[coin.id]) || 0}</b><span className="text-[12.5px] text-fl-text-muted">{coin.label}</span></span>
                    </span>
                ))}
            </button>
            <div className="mt-2 flex gap-2">
                <Button kind="ink" size="sm" className="flex-1" onClick={() => openLayer('money', { mode: 'pay' })}>Zaplatit</Button>
                <Button kind="paper" size="sm" className="flex-1" onClick={() => openLayer('money', { mode: 'gain' })}>Získat</Button>
                <Button kind="paper" size="sm" className="flex-1" icon={Users} onClick={() => openLayer('money', { mode: 'split' })}>Rozdělit lup</Button>
            </div>
        </div>
    );
};

const Supplies = () => {
    const rawFood = useChar(char => Number(char.consumables?.rawFood) || 0);
    return (
        <div className="space-y-5">
            <div>
                <TodayNeeds />
                <div className="mt-1.5 divide-y divide-fl-border/45">
                    {SUPPLIES.map(supply => <SupplyRow key={supply.id} id={supply.id} />)}
                    <div className="flex items-center gap-3 py-1.5">
                        <span className="flex h-[50px] w-[50px] items-center justify-center text-fl-primary"><Fish size={30} /></span>
                        <button type="button" onClick={() => { tap(); openLayer('cook'); }} className="press min-w-0 flex-1 text-left">
                            <span className="block text-[16.5px] font-bold leading-tight">Suroviny</span>
                            <span className="block text-[13.5px] leading-tight text-fl-text-muted">maso, ryby a plodiny – ťukni a sněz nebo uvař</span>
                        </button>
                        <Stepper label="Suroviny" value={rawFood} onChange={value => adjustRawFood(value - rawFood)} />
                    </div>
                </div>
            </div>
            <Purse />
        </div>
    );
};

export default Supplies;
