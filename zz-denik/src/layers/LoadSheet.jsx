/* Zaťaženie: z čoho sa skladá a čo ho mení. */
import React from 'react';
import { carryLimit, encumbrance } from '../rules/encumbrance.js';
import { getTalentRank } from '../utils/talents.js';
import { useChar } from '../state/characters.js';
import { setSetting, useSettings } from '../state/settings.js';
import { setField } from '../state/actions/vitals.js';
import { openRoll } from '../state/actions/rolls.js';
import { openLayer } from '../state/ui.js';
import { isEmptyItem } from '../utils/gear.js';
import { itemQty, stackWeight } from '../utils/items.js';
import { formatQty } from '../utils/format.js';
import Sheet from '../ui/Sheet.jsx';
import { Button, Hint, Meter, RowButton, Stepper, Switch } from '../ui/kit.jsx';

const LoadSheet = ({ onClose }) => {
    const char = useChar();
    const countSupplies = useSettings(state => state.countSupplies);
    const load = encumbrance(char, { countSupplies });
    const slots = [{ slot: 'armor' }, { slot: 'helmet' }, { slot: 'shield' }, ...(char.weapons || []).map((_, index) => ({ slot: 'weapons', index }))];
    const worn = slots.map(target => ({ target, item: target.slot === 'weapons' ? char.weapons[target.index] : char[target.slot] }));
    const packed = (char.inventory || []).map(item => ({ target: { slot: 'inventory', itemId: item.id }, item }));
    const heavy = [...worn, ...packed].filter(({ item }) => !isEmptyItem(item) && stackWeight(item) > 0).sort((a, b) => stackWeight(b.item) - stackWeight(a.item)).slice(0, 8);
    const packRat = getTalentRank(char, 'soumar');
    return (
        <Sheet title="Zátěž" subtitle="Neseš dvakrát tolik, kolik máš nejvíc Síly." onClose={onClose}>
            {(close) => (
                <>
                    <p className="font-display text-[54px] font-bold leading-none"><span className={load.over ? 'text-fl-blood' : ''}>{formatQty(load.total)}</span><span className="text-[28px] opacity-75">/{load.limit}</span></p>
                    <Meter value={load.total} max={load.limit} label="Zátěž" tone={load.over ? 'bg-fl-blood' : 'bg-fl-good'} className="mt-2" />
                    <p className="mt-2 text-[15px] leading-snug">Výbava {formatQty(load.gear)}{countSupplies && `, zásoby ${formatQty(load.supplies)}, mince ${formatQty(load.coins)}`}.</p>
                    {load.over && (
                        <Button kind="blood" className="mt-3 w-full" onClick={() => close(() => openRoll({ kind: 'skill', skill: 'endurance', activity: 'encumbered', title: 'Jít přetížený', description: 'Při běhu v boji nebo čtvrtdnu pochodu. Neúspěch: něco odlož, nebo zůstaň stát.' }))}>Přetížený: hod na Výdrž</Button>
                    )}
                    <h3 className="mt-4 text-[14px] font-bold text-fl-primary">Nejtěžší věci</h3>
                    {heavy.map(({ target, item }) => <RowButton key={`${target.slot}${target.index ?? target.itemId ?? ''}`} title={`${item.name}${itemQty(item) > 1 ? ` ${itemQty(item)}×` : ''}`} text={target.slot === 'inventory' ? null : 'na sobě'} value={formatQty(stackWeight(item))} onClick={() => openLayer('item', { target })} className="border-b border-fl-border/45" />)}
                    <div className="mt-3 flex items-center justify-between gap-3"><span><b className="block text-[16px] leading-tight">Úprava nosnosti</b><Hint>{packRat ? `Soumar už je započítaný (${carryLimit(char)}).` : 'Třeba když ti nese společník.'}</Hint></span><Stepper label="Úprava nosnosti" value={Number(char.carryBonus) || 0} min={-20} max={40} onChange={value => setField('carryBonus', value)} /></div>
                    <Switch checked={countSupplies} onChange={value => setSetting('countSupplies', value)} label="Počítat zásoby a mince" hint="Každý druh zásob váží 1, sto mincí ½." />
                </>
            )}
        </Sheet>
    );
};

export default LoadSheet;
