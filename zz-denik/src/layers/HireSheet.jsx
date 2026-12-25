/* Nábor: kto sa dá najať, čo robí a koľko stojí. Tí, ktorým už stojí dielňa,
   sú hore. */
import React from 'react';
import { HIRELINGS } from '../data/stronghold.js';
import { countOf, hiredOf, strongholdOf, weeklyWages } from '../rules/stronghold.js';
import { useChar } from '../state/characters.js';
import { formatCoins } from '../utils/money.js';
import { HirelingRow } from '../parts/HoldRows.jsx';
import Sheet from '../ui/Sheet.jsx';
import { Button } from '../ui/kit.jsx';

const HireSheet = ({ onClose }) => {
    const hold = useChar(strongholdOf);
    if (!hold) return null;
    const wages = weeklyWages(hold);
    const useful = ({ id, building }) => hiredOf(hold, id) > 0 || (building && countOf(hold, building) > 0);
    const groups = [
        { id: 'useful', title: 'Mají u vás co dělat', list: HIRELINGS.filter(useful) },
        { id: 'anywhere', title: 'Pracují kdekoli', list: HIRELINGS.filter(item => !useful(item) && !item.building) },
        { id: 'later', title: 'Potřebují vlastní stavbu', list: HIRELINGS.filter(item => !useful(item) && item.building) }
    ].filter(({ list }) => list.length > 0);
    return (
        <Sheet tall title="Najmout" onClose={onClose} footer={(close) => <Button kind="ink" size="lg" className="w-full" onClick={() => close()}>{wages ? `Hotovo, mzdy ${formatCoins(wages)} týdně` : 'Hotovo'}</Button>}>
            {groups.map(({ id, title, list }) => (
                <section key={id} className="mt-3 first:mt-0">
                    <h3 className="text-[14px] font-bold text-fl-primary">{title}</h3>
                    {list.map(hireling => <HirelingRow key={hireling.id} hireling={hireling} hold={hold} />)}
                </section>
            ))}
        </Sheet>
    );
};

export default HireSheet;
