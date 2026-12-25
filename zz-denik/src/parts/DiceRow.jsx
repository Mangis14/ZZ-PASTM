/* Rad plochých kociek, ktorý sa hodí priamo na mieste (zbroj, k66, zásoby). */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { DIE_KIND, successesOnDie } from '../rules/dice.js';
import FlatDie from '../ui/FlatDie.jsx';
import { playDiceHits } from '../ui/sound.js';
import { tap } from '../native/haptics.js';

let sequence = 0;
const HITS = [{ time: 0.14, force: 0.8, x: -0.3 }, { time: 0.24, force: 0.55, x: 0.2 }, { time: 0.36, force: 0.35, x: 0 }];

export const useDiceRow = () => {
    const [row, setRow] = useState({ dice: [], rolling: false });
    const timer = useRef(null);
    useEffect(() => () => clearTimeout(timer.current), []);
    /* values: čísla, alebo { value, kind, sides } */
    const roll = useCallback((values, { kind = 'gear', sides = 6 } = {}) => new Promise(resolve => {
        sequence += 1;
        const dice = values.map((entry, index) => (
            typeof entry === 'object' ? { kind, sides, ...entry, id: `${sequence}-${index}` } : { kind, sides, value: entry, id: `${sequence}-${index}` }
        ));
        clearTimeout(timer.current);
        setRow({ dice, rolling: true });
        tap('medium');
        playDiceHits(HITS);
        timer.current = setTimeout(() => {
            setRow({ dice, rolling: false });
            resolve(dice);
        }, 600 + Math.min(10, values.length) * 18);
    }), []);
    const clear = useCallback(() => { clearTimeout(timer.current); setRow({ dice: [], rolling: false }); }, []);
    return { ...row, roll, clear };
};

/* Artefakt má úspech od šestky vyššie a jeho jednotka neškodí. */
const stateOf = ({ kind, value }) => (
    successesOnDie(kind, value) > 0 ? 'success' : value === 1 && kind !== DIE_KIND.artifact ? 'bane' : 'idle'
);

const DiceRow = ({ dice, rolling, size = 44, className = '', highlight = true }) => (
    <div className={`flex flex-wrap items-center justify-center gap-2 ${className}`} role="img" aria-label={rolling ? 'Kostky se kutálejí' : `Padlo ${dice.map(die => die.value).join(', ')}`}>
        {dice.map((die, index) => (
            <FlatDie
                key={die.id} die={die} size={size} rolling={rolling} delay={index * 26}
                state={rolling || !highlight ? undefined : stateOf(die)}
            />
        ))}
    </div>
);

export default DiceRow;
