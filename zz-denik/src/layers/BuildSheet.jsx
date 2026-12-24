/* Čo postaviť: stavby po skupinách. Vidno, čo už stojí a na čo treba talent. */
import React, { useState } from 'react';
import { BUILDINGS, GROUPS } from '../data/stronghold.js';
import { buildersFor, buildPlan, countOf, strongholdOf } from '../rules/stronghold.js';
import { useChar } from '../state/characters.js';
import { openLayer } from '../state/ui.js';
import { tap } from '../native/haptics.js';
import { DAYS, counted } from '../utils/format.js';
import BuildingSign from '../ui/BuildingSign.jsx';
import Sheet from '../ui/Sheet.jsx';
import { RowButton, Segmented, Switch, cx } from '../ui/kit.jsx';
import { Check, Hammer, PenLine } from '../ui/icons.jsx';

const lower = (text) => text.toLocaleLowerCase('cs');

const costText = (building) => (building.needs || []).map(({ of }) => Object.entries(of).map(([material, amount]) => `${amount}× ${lower(material)}`).join(', ')).filter(Boolean).join(' nebo ') || (building.ours ? 'podle Vypravěče' : 'jen práce');

const Row = ({ building, char, hold, onOpen }) => {
    const count = countOf(hold, building.id);
    const busy = hold.works.some(work => work.building === building.id);
    // Hotový je plán, na ktorý stačí najatý staviteľ alebo vlastný talent.
    const by = buildersFor(hold, building.needs?.[0] || { of: {} })[0] || 'me';
    const plan = buildPlan(char, hold, building, { by });
    const missing = plan.requirements.filter(item => !item.ok).map(item => item.label);
    return (
        <button type="button" onClick={() => { tap(); onOpen(building.id); }} className="press flex w-full items-center gap-3 border-b border-fl-border/45 py-2 text-left last:border-0">
            <BuildingSign id={building.id} size={62} className="shrink-0" cut="var(--fl-card)" />
            <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5 text-[17px] font-bold leading-tight">{building.name}{building.reputation && <span className="font-sans text-[13px] font-bold text-fl-primary">Reputace +1</span>}</span>
                <span className="block text-[14px] leading-snug text-fl-text-muted">{[building.days ? counted(building.days, DAYS) : '', costText(building)].filter(Boolean).join(', ')}</span>
                {missing.length > 0 && !count && <span className="block text-[14px] font-bold leading-snug text-fl-blood">Chybí: {missing.join(', ')}</span>}
            </span>
            <span className={cx('flex w-9 shrink-0 justify-center font-display text-[21px] font-semibold leading-none', count ? 'text-fl-good' : 'text-fl-primary')}>{busy ? <Hammer size={21} aria-label="staví se" /> : count > 1 ? `${count}×` : count ? <Check size={22} aria-label="stojí" /> : null}</span>
        </button>
    );
};

const BuildSheet = ({ onClose }) => {
    const char = useChar();
    const hold = strongholdOf(char);
    const [group, setGroup] = useState('home');
    const [free, setFree] = useState(false);
    if (!hold) return null;
    const list = BUILDINGS.filter(building => building.group === group && (!free || building.many || countOf(hold, building.id) === 0));
    return (
        <Sheet tall title="Co postavit" onClose={onClose}>
            {(close) => (
                <>
                    <Segmented label="Skupina" value={group} onChange={setGroup} options={GROUPS.map(({ id, name }) => ({ id, label: name.replace(' a zvířata', '') }))} />
                    <Switch checked={free} onChange={setFree} label="Jen co ještě nestojí" />
                    {list.map(building => <Row key={building.id} building={building} char={char} hold={hold} onOpen={id => close(() => openLayer('building', { id, plan: true }))} />)}
                    <RowButton icon={PenLine} title="Vlastní stavba" text="Cokoli, co v Příručce není: vinný sklep, přístav, arénu…" onClick={() => close(() => openLayer('custom'))} />
                </>
            )}
        </Sheet>
    );
};

export default BuildSheet;
