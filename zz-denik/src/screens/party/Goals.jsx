/* Úkoly družiny: čo treba spraviť a koľko už z toho je. */
import React, { useState } from 'react';
import { countGoal, finishGoal } from '../../state/actions/party.js';
import { useParty } from '../../state/party.js';
import { openLayer } from '../../state/ui.js';
import { tap } from '../../native/haptics.js';
import { Button, Hint, Meter, Section, Stepper, cx } from '../../ui/kit.jsx';
import { Check, Flag, Plus } from '../../ui/icons.jsx';

const NONE = [];

const Goal = ({ goal }) => {
    const { id, title, text, of = 0, count = 0, done } = goal;
    return (
        <li className="border-t border-fl-border/45 py-1.5 first:border-0">
            <div className="flex items-center gap-2.5">
                <button type="button" aria-pressed={Boolean(done)} aria-label={done ? `${title}: vrátit mezi nesplněné` : `${title}: splněno`} onClick={() => { tap('medium'); finishGoal(goal, !done); }} className={cx('press flex h-11 w-11 shrink-0 items-center justify-center', done ? 'bg-[#48601f] text-[#f3efd8] cut-block' : 'hair-frame text-fl-text-muted')}>{done ? <Check size={23} className="animate-stamp-in" /> : null}</button>
                <button type="button" onClick={() => { tap(); openLayer('goal', { id }); }} className="press min-w-0 flex-1 py-1 text-left">
                    <span className={cx('block text-[17px] font-bold leading-tight', done && 'text-fl-text-muted line-through decoration-2')}>{title}</span>
                    {text && !done && <span className="mt-0.5 line-clamp-2 text-[14.5px] leading-snug text-fl-text-muted">{text}</span>}
                </button>
                {of > 0 && !done && <Stepper compact label={title} value={count} max={of} display={`${count}/${of}`} onChange={value => countGoal(goal, value - count)} />}
            </div>
            {of > 0 && !done && <Meter value={count} max={of} label={title} tone={count >= of ? 'bg-fl-good' : 'bg-fl-primary'} className="ml-[54px] mt-1" />}
        </li>
    );
};

const Goals = () => {
    const list = useParty(({ shared }) => shared.goals?.list || NONE);
    const [past, setPast] = useState(false);
    const open = list.filter(({ done }) => !done);
    const finished = list.filter(({ done }) => done);
    return (
        <Section title="Úkoly" icon={Flag} action={<Button size="sm" kind="paper" icon={Plus} onClick={() => openLayer('goal')}>Přidat</Button>}>
            {open.length > 0 ? <ul>{open.map(goal => <Goal key={goal.id} goal={goal} />)}</ul> : <Hint>{finished.length > 0 ? 'Všechno je splněné. Co dál?' : 'Co máte před sebou? Najít poklad, donést pět vlčích kožek, vrátit se do týdne.'}</Hint>}
            {finished.length > 0 && <button type="button" aria-expanded={past} onClick={() => { tap(); setPast(value => !value); }} className="press min-h-[42px] text-[15px] font-bold text-fl-primary">{past ? 'Schovat splněné' : `Splněné (${finished.length})`}</button>}
            {past && <ul className="animate-ink-in">{finished.map(goal => <Goal key={goal.id} goal={goal} />)}</ul>}
        </Section>
    );
};

export default Goals;
