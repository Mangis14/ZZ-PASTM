/* Suroviny: zjesť čerstvé, alebo uvariť do zásoby. */
import React, { useState } from 'react';
import { cookwareOf, potText } from '../rules/cooking.js';
import { rollDie } from '../rules/dice.js';
import { dieSides } from '../rules/rest.js';
import { useChar, updateChar } from '../state/characters.js';
import { adjustRawFood, cookRaw, eatRaw } from '../state/actions/vitals.js';
import { getTalentRank } from '../utils/talents.js';
import { supplyRoom } from '../utils/resources.js';
import { toast } from '../state/ui.js';
import DiceRow, { useDiceRow } from '../parts/DiceRow.jsx';
import { SupplyDie } from '../parts/SupplyRow.jsx';
import Sheet from '../ui/Sheet.jsx';
import { Button, Hint, RowButton, Stepper } from '../ui/kit.jsx';
import { CookingPot, Meat } from '../ui/icons.jsx';

const CookSheet = ({ onClose }) => {
    const { rawFood, food, quarter } = useChar(char => ({ rawFood: Number(char.consumables?.rawFood) || 0, food: char.consumables?.food, quarter: char.quarter }));
    const rank = useChar(char => getTalentRank(char, 'kuchar'));
    const pot = useChar(char => cookwareOf(char));
    const [units, setUnits] = useState(1);
    const row = useDiceRow();
    const mood = rank >= 3;
    const room = supplyRoom(food);
    const most = Math.max(1, Math.min(rawFood, room));

    const chef = async () => {
        const values = Array.from({ length: pot.dice }, () => rollDie(6));
        await row.roll(values, { kind: 'number' });
        const cooked = values.reduce((sum, value) => sum + value, pot.plus);
        const done = cookRaw(cooked, { reason: `Kuchař, ${potText(pot)}: ${cooked}`, extra: rank >= 2 ? 1 : 0, mood });
        if (!done) return;
        updateChar(char => ({ ...char, quarter: { ...char.quarter, cookUsed: true } }), { merge: 'cook' });
        toast(`Jídlo +${done.gained}, suroviny −${done.used}.${mood ? ' Osobnost +1.' : ''}`);
    };

    return (
        <Sheet title="Suroviny a kuchyně" onClose={onClose}>
            <div className="flex items-center gap-3">
                <Meat size={34} className="shrink-0 text-fl-primary" />
                <span className="min-w-0 flex-1"><b className="block text-[17px] leading-tight">Suroviny</b><span className="text-[14px] leading-tight text-fl-text-muted">maso, ryby, plodiny</span></span>
                <Stepper label="Suroviny" value={rawFood} onChange={value => adjustRawFood(value - rawFood)} />
            </div>
            <RowButton icon={Meat} title="Sníst čerstvé" text="Jedna porce nahradí dnešní hod na jídlo a zažene hlad. Do dne se zkazí." disabled={rawFood < 1} arrow={false} onClick={() => { if (eatRaw()) toast('Dnes jsi najedený.'); }} />

            <h3 className="mt-3 font-display text-[23px] font-semibold leading-none">Vaření u ohně</h3>
            {rank > 0 ? (
                <>
                    <Hint className="mt-1">{pot.name || 'Kuchař'}: za čtvrtden promění {potText(pot)} surovin na jídlo{rank >= 2 ? ' a jednu navíc' : ''}.{rank >= 3 ? ' Jídlo vrátí 1 Osobnost.' : ''}{!pot.name && ' S kotlíkem jich je k6+2, s polní kuchyní 2k6.'}</Hint>
                    <div className="mt-3 flex items-center gap-3">
                        {row.dice.length > 0 && <DiceRow dice={row.dice} rolling={row.rolling} highlight={false} size={52} />}
                        <Button kind="ember" size="lg" icon={CookingPot} className="flex-1" disabled={rawFood < 1 || (room < 1 && !mood) || quarter?.cookUsed || row.rolling} onClick={chef} feel={null}>{quarter?.cookUsed ? 'Tenhle čtvrtden uvařeno' : `Vařit (${potText(pot)})`}</Button>
                    </div>
                </>
            ) : <Hint className="mt-1">Bez talentu Kuchař uvaříš jen to, co rozhodne Vypravěč.</Hint>}
            <div className="mt-3 flex items-center gap-2 border-t border-fl-border pt-3">
                <SupplyDie sides={dieSides(food)} size={42} />
                <span className="min-w-0 flex-1 text-[15px] font-bold leading-tight">{room < 1 ? 'Jídla máš plno, víc neuneseš' : 'Přidat do zásob jídla'}</span>
                {room > 0 && <Stepper compact label="Kolik uvařit" value={Math.min(units, most)} min={1} max={most} onChange={setUnits} />}
                {room > 0 && <Button size="sm" kind="paper" disabled={rawFood < 1} onClick={() => cookRaw(Math.min(units, most), { reason: 'ručně' })}>Uvařit</Button>}
            </div>
        </Sheet>
    );
};

export default CookSheet;
