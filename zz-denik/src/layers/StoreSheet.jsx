/* Jedna surovina v sklade: opraviť počet, alebo si kus vziať na cestu. */
import React, { useState } from 'react';
import { FOOD } from '../data/stronghold.js';
import { strongholdOf } from '../rules/stronghold.js';
import { useChar } from '../state/characters.js';
import { setStore, takeOut } from '../state/actions/stronghold.js';
import { supplyRoom } from '../utils/resources.js';
import Amount from '../parts/Amount.jsx';
import { useMaterials } from '../parts/materials.js';
import Sheet from '../ui/Sheet.jsx';
import { Button, Hint, Stepper } from '../ui/kit.jsx';
import { Backpack } from '../ui/icons.jsx';

const RAW = ['Maso', 'Plodiny', 'Ryby'];

const StoreSheet = ({ material, onClose }) => {
    const hold = useChar(strongholdOf);
    const room = useChar(char => (material === FOOD ? supplyRoom(char.consumables?.food) : Infinity));
    const { itemOf } = useMaterials();
    const [take, setTake] = useState(1);
    const have = hold?.stores[material] || 0;
    const most = Math.min(have, room);
    const amount = Math.min(take, most);
    return (
        <Sheet title={material} onClose={onClose}>
            {(close) => (
                <div className="space-y-4">
                    <div className="flex items-center justify-between gap-3"><b className="text-[16.5px]">Ve skladu</b><Amount label={`${material} ve skladu`} value={have} onChange={value => setStore(material, value)} /></div>
                    {most > 0 && (
                        <div className="flex items-center gap-2 border-t border-fl-border/45 pt-3">
                            <Stepper label="Kolik vzít" value={amount} min={1} max={most} onChange={setTake} />
                            <Button kind="ember" icon={Backpack} className="flex-1" onClick={() => close(() => takeOut(material, amount, itemOf(material)))}>{material === FOOD ? 'Vzít na cestu' : 'Do batohu'}</Button>
                        </div>
                    )}
                    {material === FOOD && <Hint>{room < 1 ? 'Víc jídla neuneseš, tvoje kostka je na k12.' : 'Každé jídlo zvedne tvoji kostku jídla o stupeň, nejvýš na k12.'}</Hint>}
                    {RAW.includes(material) && <Hint>Přidá se k syrovým surovinám, ze kterých se vaří.</Hint>}
                </div>
            )}
        </Sheet>
    );
};

export default StoreSheet;
