/* Strana 2: štyri vlastnosti a ich stropy. */
import React from 'react';
import { AGE_BY_ID, attributeLimit, MIN_ATTRIBUTE } from '../../data/creation.js';
import { ATTRIBUTES, SKILLS } from '../../rules/attributes.js';
import { attributePointsLeft, limitReason, suggested } from '../../rules/newCharacter.js';
import { tap } from '../../native/haptics.js';
import { useHold, cx } from '../../ui/kit.jsx';
import { ATTRIBUTE_ICON } from '../../shell/Header.jsx';
import { Minus, Plus } from '../../ui/icons.jsx';
import { Points, Suggest } from './parts.jsx';

const BLOCK = { strength: 'bg-[#8f2c1b]', agility: 'bg-[#46601d]', wits: 'bg-[#2c4c7d]', empathy: 'bg-[#875b0b]' };
const LIFE = {
    strength: 'Snese rány a vládne těžkým zbraním.',
    agility: 'Uhne, zasáhne z luku, projde potichu.',
    wits: 'Všimne si, pamatuje si, sesílá kouzla.',
    empathy: 'Přesvědčí, vyléčí, zahraje na city.'
};

const Row = ({ attribute, value, limit, left, onStep, reason }) => {
    const Icon = ATTRIBUTE_ICON[attribute.id];
    const less = useHold(() => onStep(-1));
    const more = useHold(() => onStep(1));
    return (
        <li className={cx('dark px-3 pb-2 pt-2.5 text-[#fdf3dd] cut-block', BLOCK[attribute.id])}>
            <div className="flex items-center gap-2.5">
                <Icon size={34} className="shrink-0 opacity-90" />
                <div className="min-w-0 flex-1">
                    <b className="block font-display text-[25px] font-semibold leading-none">{attribute.name}</b>
                    <span className="mt-0.5 block text-[14px] leading-tight opacity-85">{LIFE[attribute.id]}</span>
                </div>
                <button type="button" aria-label={`${attribute.name}: ubrat`} disabled={value <= MIN_ATTRIBUTE} onClick={() => { tap(); onStep(-1); }} {...less} className="press flex h-12 w-11 items-center justify-center disabled:opacity-25"><Minus size={21} /></button>
                <span key={value} className="w-8 animate-press-in text-center font-display text-[40px] font-bold leading-none tabular-nums" aria-live="polite">{value}</span>
                <button type="button" aria-label={`${attribute.name}: přidat`} disabled={value >= limit || left <= 0} onClick={() => { tap(); onStep(1); }} {...more} className="press flex h-12 w-11 items-center justify-center disabled:opacity-25"><Plus size={21} /></button>
            </div>
            <div className="mt-1.5 flex items-center gap-2">
                <span className="flex gap-[4px]" aria-hidden="true">{Array.from({ length: 6 }, (_, index) => <span key={index} className={cx('h-[13px] w-[9px] rotate-45', index < value ? 'bg-current' : index < limit ? 'border-[1.5px] border-current opacity-60' : 'border border-current opacity-15')} style={{ transform: 'rotate(45deg) scale(.8)' }} />)}</span>
                <span className="min-w-0 flex-1 truncate text-right text-[13.5px] font-bold opacity-85">{limit > 4 ? `až ${limit}: ${reason}` : attribute.skills.map(id => SKILLS[id].name).join(', ')}</span>
            </div>
        </li>
    );
};

const AttributesStep = ({ draft, change }) => {
    const left = attributePointsLeft(draft);
    const step = (id, delta) => {
        const value = draft.attributes[id] + delta;
        if (value < MIN_ATTRIBUTE || value > attributeLimit(id, draft.kin, draft.profession) || (delta > 0 && left <= 0)) return false;
        change(state => ({ ...state, attributes: { ...state.attributes, [id]: value } }));
        return true;
    };
    return (
        <>
            <div className="mb-3 flex items-center gap-3">
                <Points left={left} total={AGE_BY_ID[draft.ageGroup].attributes - 8} label="bodů k rozdání" />
                <Suggest onClick={() => change(state => suggested(state, 'attributes'))} />
            </div>
            <ul className="space-y-2">
                {ATTRIBUTES.map(attribute => <Row key={attribute.id} attribute={attribute} value={draft.attributes[attribute.id]} limit={attributeLimit(attribute.id, draft.kin, draft.profession)} left={left} reason={limitReason(draft, attribute.id)} onStep={delta => step(attribute.id, delta)} />)}
            </ul>
        </>
    );
};

export default AttributesStep;
