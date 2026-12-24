/* Riadky tvrze, ktoré sa opakujú na stránke aj v listoch: najatý človek,
   stádo a rozostavaná stavba. */
import React from 'react';
import { BUILDING_BY_ID, HERDS } from '../data/stronghold.js';
import { countOf, herdRoom, hiredOf } from '../rules/stronghold.js';
import { finishWork, cancelWork, keepHerd, newborn, setHired, shearSheep, slaughterOne } from '../state/actions/stronghold.js';
import { confirmAction } from '../shell/Confirm.jsx';
import { DAYS, counted, plural } from '../utils/format.js';
import { formatCoins } from '../utils/money.js';
import BuildingSign from '../ui/BuildingSign.jsx';
import { Button, Meter, Stepper, cx } from '../ui/kit.jsx';
import { Check, X } from '../ui/icons.jsx';


export const HirelingRow = ({ hireling, hold, text = true }) => {
    const { id, name, wage, fee, rare, building } = hireling;
    const homeless = building && countOf(hold, building) < 1;
    return (
        <div className="flex items-center gap-2 border-b border-fl-border/45 py-2 last:border-0">
            <span className="min-w-0 flex-1">
                <span className="block text-[16.5px] font-bold leading-tight">{name} <span className="font-display text-[17px] font-semibold text-fl-text-muted">{wage ? `${formatCoins(wage)} denně` : `${formatCoins(fee)} za popravu`}</span></span>
                {text && <span className="mt-0.5 block text-[14px] leading-snug text-fl-text-muted">{hireling.text}{rare && ' Neobvyklý: ve vesnici je jen při hodu 4 a víc.'}{homeless && hiredOf(hold, id) > 0 && <b className="text-fl-blood"> Nemá kde pracovat ({BUILDING_BY_ID[building].name}).</b>}</span>}
            </span>
            <Stepper label={name} value={hiredOf(hold, id)} max={999} onChange={count => setHired(id, count)} />
        </div>
    );
};

export const HerdRow = ({ herd, hold }) => {
    const { id, name, condition, wool, young, youngForms } = HERDS[herd];
    const count = hold.herds[id] || 0;
    const room = herdRoom(hold, id);
    return (
        <div className="border-b border-fl-border/45 py-2 last:border-0">
            <div className="flex items-center gap-2">
                <span className="min-w-0 flex-1"><b className="block text-[16.5px] leading-tight">{name}</b><span className={cx('block text-[14px] leading-snug', count > room ? 'font-bold text-fl-blood' : 'text-fl-text-muted')}>{count > room ? `místo je jen pro ${room}` : `místo pro ${room}`}</span></span>
                <Stepper label={name} value={count} max={999} onChange={value => keepHerd(id, value)} />
            </div>
            {count > 0 && (
                <div className="mt-1 flex flex-wrap gap-1.5">
                    <Button size="sm" kind="paper" onClick={() => slaughterOne(id)}>Porazit jedno</Button>
                    {wool && <Button size="sm" kind="paper" onClick={shearSheep}>Ostříhat</Button>}
                    <Button size="sm" kind="paper" onClick={() => newborn(id)}>Mláďata za rok{condition ? ` (${condition})` : ''}</Button>
                </div>
            )}
            {count > 0 && <span className="sr-only">Za rok přibude {young} {youngForms[2]}</span>}
        </div>
    );
};

export const WorkRow = ({ work, day }) => {
    const { name } = BUILDING_BY_ID[work.building];
    const total = Math.max(1, work.doneOn - work.startedOn);
    const left = Math.max(0, work.doneOn - day);
    const stop = async () => {
        if (await confirmAction({ title: `Zastavit stavbu: ${name}?`, message: 'Spotřebované suroviny se nevrátí.', confirmLabel: 'Zastavit', danger: true })) cancelWork(work);
    };
    return (
        <div className="flex items-center gap-3 py-2">
            <BuildingSign id={work.building} size={52} className="shrink-0" cut="var(--fl-paper-bright)" />
            <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2"><b className="truncate text-[16.5px] leading-tight">{name}</b><span className="shrink-0 text-[14px] font-bold text-fl-text-muted">{plural(left, ['zbývá', 'zbývají', 'zbývá'])} {counted(left, DAYS)}</span></span>
                <Meter value={total - left} max={total} label={`${name}: postup`} className="mt-1.5" />
            </span>
            <button type="button" aria-label={`${name}: už je hotovo`} title="Už je hotovo" onClick={() => finishWork(work.id)} className="press flex h-11 w-9 shrink-0 items-center justify-center text-fl-good"><Check size={21} /></button>
            <button type="button" aria-label={`${name}: zastavit stavbu`} title="Zastavit" onClick={stop} className="press -ml-2 -mr-2 flex h-11 w-9 shrink-0 items-center justify-center text-fl-text-muted"><X size={19} /></button>
        </div>
    );
};
