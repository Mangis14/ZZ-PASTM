/* Zásoba s kockou: ťuknutie na kocku = hod priamo v riadku. */
import React, { useEffect, useRef, useState } from 'react';
import { dieSides } from '../rules/rest.js';
import { RESOURCE_STEPS } from '../rules/dice.js';
import { useChar } from '../state/characters.js';
import { rollSupply, stepSupply, SUPPLY_BY_ID } from '../state/actions/vitals.js';
import { buzz, tap } from '../native/haptics.js';
import { playDiceHits } from '../ui/sound.js';
import * as Icons from '../ui/icons.jsx';
import { cx } from '../ui/kit.jsx';

const SHAPE = {
    6: 'M7 5 34 4 36 7 36 33 33 36 6 36 4 33 4 7Z',
    8: 'M20 2 37 19 38 21 21 38 19 38 2 21 2 19Z',
    10: 'M20 2 37 15 38 19 22 38 18 38 2 19 3 15Z',
    12: 'M20 2 37 14 38 17 31 36 28 38 12 38 9 36 2 17 3 14Z'
};
const TONE = { 6: '#a83a22', 8: '#a1690f', 10: '#5b7426', 12: '#3a5a24' };

export const SupplyDie = ({ sides, value, size = 50, rolling }) => (
    <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden="true" className={rolling ? 'flat-die-roll' : ''}>
        <path d={SHAPE[sides] || SHAPE[6]} fill={sides ? TONE[sides] : 'none'} stroke={sides ? 'rgb(0 0 0 / 0.45)' : 'currentColor'} strokeOpacity={sides ? 1 : 0.4} strokeDasharray={sides ? undefined : '3 3'} strokeWidth="1.5" strokeLinejoin="round" />
        <text x="20" y={value ? 28.5 : 26} textAnchor="middle" fontFamily="Grenze Gotisch, serif" fontWeight="700" fontSize={value ? 25 : 16.5} fill={sides ? '#fbf0d8' : 'currentColor'} opacity={sides ? 1 : 0.5}>{value || (sides ? `k${sides}` : '–')}</text>
    </svg>
);

export const useSupplyRoll = (id) => {
    const [throwing, setThrowing] = useState(null);
    const timers = useRef([]);
    useEffect(() => () => timers.current.forEach(clearTimeout), []);
    const roll = (options) => {
        if (throwing?.rolling) return null;
        const result = rollSupply(id, options);
        if (!result) return null;
        tap('medium');
        playDiceHits([{ time: 0.16, force: 0.8, x: 0 }, { time: 0.32, force: 0.4, x: 0 }]);
        setThrowing({ ...result, rolling: true });
        timers.current.push(setTimeout(() => {
            setThrowing({ ...result, rolling: false });
            buzz(result.dropped ? 'warning' : 'success');
        }, 560), setTimeout(() => setThrowing(null), 3600));
        return result;
    };
    return { throwing, roll };
};
const SupplyRow = ({ id, note, compact = false }) => {
    const supply = SUPPLY_BY_ID[id];
    const sides = useChar(char => dieSides(char.consumables?.[id]));
    const { throwing, roll } = useSupplyRoll(id);
    const Icon = Icons[supply.icon];
    const shown = throwing ? throwing.sides : sides;
    const index = RESOURCE_STEPS.indexOf(sides);
    return (
        <div className="flex items-center gap-1 py-1">
            <button type="button" disabled={!sides || Boolean(throwing?.rolling)} onClick={() => roll()} aria-label={`Hodit na ${supply.accusative}, k${sides}`} className="press flex min-w-0 flex-1 items-center gap-3 text-left disabled:opacity-60">
                <SupplyDie key={throwing ? `${throwing.value}-${throwing.rolling}` : 'idle'} sides={shown} value={throwing?.value} rolling={throwing?.rolling} size={compact ? 42 : 50} />
                <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 text-[16.5px] font-bold leading-tight"><Icon size={17} className="shrink-0 text-fl-primary" />{supply.name}</span>
                    <span className={cx('mt-0.5 block truncate text-[13.5px] leading-tight', throwing && !throwing.rolling && throwing.dropped ? 'font-bold text-fl-blood' : 'text-fl-text-muted')}>
                        {throwing && !throwing.rolling
                            ? throwing.dropped ? (throwing.nextSides ? `Ubylo: teď k${throwing.nextSides}` : 'Došlo!') : 'Pořád dost'
                            : sides ? note || 'ťukni a hoď' : 'nemáš'}
                    </span>
                </span>
            </button>
            <button type="button" disabled={index <= 0} onClick={() => { tap(); stepSupply(id, -1); }} aria-label={`${supply.name}: ubrat`} className="press flex h-11 w-10 items-center justify-center disabled:opacity-25"><Icons.Minus size={18} /></button>
            <button type="button" disabled={index >= RESOURCE_STEPS.length - 1} onClick={() => { tap(); stepSupply(id, 1); }} aria-label={`${supply.name}: přidat`} className="press flex h-11 w-10 items-center justify-center disabled:opacity-25"><Icons.Plus size={18} /></button>
        </div>
    );
};

export default SupplyRow;
