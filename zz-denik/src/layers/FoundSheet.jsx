/* Hod na zabývanie nevyšiel: miesto má vadu. Zobrať, alebo hľadať inde. */
import React from 'react';
import { FLAWS } from '../data/stronghold.js';
import { foundStronghold } from '../state/actions/stronghold.js';
import BuildingSign from '../ui/BuildingSign.jsx';
import FlatDie from '../ui/FlatDie.jsx';
import Sheet from '../ui/Sheet.jsx';
import { Button } from '../ui/kit.jsx';

const FoundSheet = ({ name, flaw, onClose }) => {
    const { name: title, text } = FLAWS[flaw - 1];
    return (
        <Sheet title="Má to háček" onClose={onClose} footer={(close) => (
            <div className="flex gap-2">
                <Button kind="paper" size="lg" onClick={() => close()}>Hledat jinde</Button>
                <Button kind="ember" size="lg" className="flex-1" feel="medium" onClick={() => close(() => foundStronghold({ name, flaw }))}>Zůstaneme i tak</Button>
            </div>
        )}>
            <div className="relative mx-auto w-fit pb-2"><BuildingSign id="ruin" site size={250} cut="var(--fl-card)" /><span className="absolute -right-3 bottom-0"><FlatDie die={{ id: 'flaw', value: flaw, kind: 'number', sides: 6 }} size={46} /></span></div>
            <p className="mt-2 font-display text-[27px] font-semibold leading-tight text-fl-blood">{title}</p>
            <p className="mt-1 text-[16.5px] leading-snug">{text}</p>
        </Sheet>
    );
};

export default FoundSheet;
