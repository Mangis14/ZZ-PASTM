/* Nehoda na cestách: hod do tabuľky a zápis následkov. */
import React, { useEffect, useRef, useState } from 'react';
import { MISHAP_TABLES, rollMishap } from '../rules/journey.js';
import { logEvent } from '../state/chronicle.js';
import DiceRow, { useDiceRow } from '../parts/DiceRow.jsx';
import MishapCard from '../parts/MishapCard.jsx';
import { playFail } from '../ui/sound.js';
import Sheet from '../ui/Sheet.jsx';
import { Button } from '../ui/kit.jsx';
import { RotateCcw } from '../ui/icons.jsx';

/* `result` = už známa nehoda (divočák pri love), inak sa hodí do `table`. */
const MishapSheet = ({ table, reason, result: known = null, onClose }) => {
    const [result, setResult] = useState(known);
    const row = useDiceRow();
    const started = useRef(false);
    const definition = MISHAP_TABLES[table];
    const roll = async () => {
        setResult(null);
        const next = rollMishap(table);
        const values = definition.dice === 'd66' ? [Math.floor(next.value / 10), next.value % 10] : [next.value];
        await row.roll(values, { kind: 'number' });
        setResult(next);
        playFail();
        logEvent('note', `${definition.label}: ${next.entry?.title || next.value}`);
    };
    useEffect(() => {
        if (started.current || known || !definition) return;
        started.current = true;
        roll();
        // Hod sa spustí raz pri otvorení.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    return (
        <Sheet title={definition?.label || known?.entry?.title || 'Nehoda'} subtitle={reason} onClose={onClose} footer={(close) => (
            <div className="flex flex-wrap gap-2">
                {definition && <Button kind="paper" size="lg" icon={RotateCcw} aria-label="Hodit znovu" className="!px-4" disabled={row.rolling} onClick={roll} feel={null} />}
                <Button kind="ink" size="lg" className="flex-1" onClick={() => close()}>Hotovo</Button>
            </div>
        )}>
            {definition && <div className="flex min-h-[96px] items-center justify-center py-3"><DiceRow dice={row.dice} rolling={row.rolling} size={62} highlight={false} /></div>}
            {result && <MishapCard key={`${result.value}-${row.dice[0]?.id}`} result={result} />}
        </Sheet>
    );
};

export default MishapSheet;
