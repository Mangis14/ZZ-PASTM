/* Rýchla zmena vlastnosti, Vôle alebo Skúseností odkiaľkoľvek z appky. */
import React from 'react';
import { ATTRIBUTE_BY_ID, SKILLS, getAttribute } from '../rules/attributes.js';
import { blockedBy } from '../rules/rest.js';
import { talentUses } from '../rules/paths.js';
import { EXPERIENCE_MAX, WILLPOWER_MAX } from '../utils/resources.js';
import { useChar } from '../state/characters.js';
import { adjustAttribute, adjustExperience, adjustWillpower } from '../state/actions/vitals.js';
import { openRoll } from '../state/actions/rolls.js';
import { openLayer } from '../state/ui.js';
import { tap } from '../native/haptics.js';
import Sheet from '../ui/Sheet.jsx';
import { Button, Hint, RowButton, useHold, cx } from '../ui/kit.jsx';
import { ATTRIBUTE_ICON } from '../shell/Header.jsx';
import { ATTRIBUTE_BLOCK } from '../screens/diary/AttributeBoard.jsx';
import { Bookmark, Dice5, Flag, Minus, Plus, Shield, Sparkles } from '../ui/icons.jsx';

const Dial = ({ value, max, onChange, tone, label }) => {
    const less = useHold(() => onChange(-1) !== 0);
    const more = useHold(() => onChange(1) !== 0);
    return (
        <div className={cx('flex items-center justify-between px-2 py-3 text-[#fdf3dd] cut-block', tone)} role="group" aria-label={label}>
            <button type="button" aria-label={`${label}: ubrat`} disabled={value <= 0} onClick={() => { tap('medium'); onChange(-1); }} {...less} className="press flex h-16 w-16 items-center justify-center disabled:opacity-25"><Minus size={34} /></button>
            <span key={value} className="animate-press-in font-display text-[74px] font-bold leading-[0.8] tabular-nums">{value}<span className="text-[30px] font-medium opacity-80">/{max}</span></span>
            <button type="button" aria-label={`${label}: přidat`} disabled={value >= max} onClick={() => { tap('medium'); onChange(1); }} {...more} className="press flex h-16 w-16 items-center justify-center disabled:opacity-25"><Plus size={34} /></button>
        </div>
    );
};

const Attribute = ({ id, onClose }) => {
    const char = useChar();
    const attribute = ATTRIBUTE_BY_ID[id];
    const { current, max } = getAttribute(char, id);
    const Icon = ATTRIBUTE_ICON[id];
    const blocked = blockedBy(char, id);
    const change = (delta) => adjustAttribute(id, delta).change;
    return (
        <Sheet onClose={onClose} label={attribute.name} header={<h2 className="flex items-center gap-2 font-display text-[27px] font-semibold leading-[1.05]"><Icon size={27} className="text-fl-primary" />{attribute.name}</h2>}>
            {(close) => (
                <>
                    <Dial value={current} max={max} onChange={change} tone={ATTRIBUTE_BLOCK[id]} label={attribute.name} />
                    <div className="mt-2 grid grid-cols-4 gap-1.5">
                        {[-2, -3, -4].map(delta => <Button key={delta} kind="paper" disabled={current <= 0} feel="medium" onClick={() => change(delta)}>−{Math.abs(delta)}</Button>)}
                        <Button kind="paper" disabled={current >= max} onClick={() => change(max - current)}>Naplno</Button>
                    </div>
                    {blocked.length > 0 && current < max && <p className="mt-2 text-[14.5px] font-bold leading-snug text-fl-blood">Odpočinkem se nevrací: {blocked.map(condition => condition.name.toLocaleLowerCase('cs')).join(', ')}.</p>}
                    {id === 'strength' && <RowButton icon={Shield} title="Zásah i se zbrojí" text="Hodí zbrojí a odečte jen to, co projde." onClick={() => close(() => openLayer('hit'))} className="mt-1" />}
                    <p className="mt-2 text-[14px] font-bold text-fl-primary">Hodit</p>
                    <div className="grid grid-cols-2 gap-1.5 pt-1">
                        {attribute.skills.map(skill => (
                            <button key={skill} type="button" onClick={() => { tap(); close(() => openRoll({ kind: 'skill', skill })); }} className="press flex min-h-[48px] items-center justify-between gap-2 bg-fl-paper px-3 text-left cut-block-alt">
                                <b className="truncate text-[15.5px]">{SKILLS[skill].name}</b><span className="font-display text-[20px] font-semibold text-fl-primary">{current + (Number(char.skills?.[skill]) || 0)}</span>
                            </button>
                        ))}
                        <button type="button" onClick={() => { tap(); close(() => openRoll({ kind: 'skill', attribute: id, title: attribute.name })); }} className="press col-span-2 flex min-h-[46px] items-center justify-center gap-2 bg-fl-paper text-[15px] font-bold cut-block-alt"><Dice5 size={18} className="text-fl-primary" />Jen {attribute.name}</button>
                    </div>
                </>
            )}
        </Sheet>
    );
};

const Willpower = ({ onClose }) => {
    const { willpower, talents } = useChar(char => ({ willpower: Number(char.willpower) || 0, talents: char.talents }));
    const usable = (talents || []).filter(talent => talentUses(talent).length > 0);
    return (
        <Sheet title="Vůle" subtitle="Přibývá za lebky při zkoušení štěstí. Platí se jí talenty a kouzla." onClose={onClose}>
            {(close) => (
                <>
                    <Dial value={willpower} max={WILLPOWER_MAX} onChange={adjustWillpower} tone="bg-[#54397f]" label="Vůle" />
                    <div className="mt-2 grid grid-cols-4 gap-1.5">
                        {[1, 2, 3, 4].map(cost => <Button key={cost} kind="paper" disabled={willpower < cost} onClick={() => adjustWillpower(-cost, 'utraceno')}>−{cost}</Button>)}
                    </div>
                    {usable.length > 0 && <p className="mt-3 text-[14px] font-bold text-fl-primary">Talenty na Vůli</p>}
                    {usable.map(talent => <RowButton key={talent.id} icon={Sparkles} tone="text-fl-will" title={talent.name} text={talentUses(talent).map(action => action.title).join(', ')} onClick={() => close(() => openLayer('talent', { id: talent.id, use: true }))} />)}
                    <Hint className="mt-3">Návrat do vlastní tvrze přidá 1 Vůli za sezení.</Hint>
                </>
            )}
        </Sheet>
    );
};

const Experience = ({ onClose }) => {
    const experience = useChar(char => Number(char.experience) || 0);
    return (
        <Sheet title="Zkušenosti" subtitle={`Nejvýš ${EXPERIENCE_MAX}. Další stupně stojí 5, 5, 10, 15 a 25.`} onClose={onClose}>
            {(close) => (
                <>
                    <Dial value={experience} max={EXPERIENCE_MAX} onChange={adjustExperience} tone="bg-[#8a4513]" label="Zkušenosti" />
                    <RowButton icon={Bookmark} title="Utratit za učení" text="Dovednosti a talenty, na které máš" onClick={() => close(() => openLayer('advance'))} className="mt-2" />
                    <RowButton icon={Flag} title="Konec sezení" text="Odpověz na otázky a zkušenosti se sečtou" onClick={() => close(() => openLayer('session'))} />
                </>
            )}
        </Sheet>
    );
};

const AttributeSheet = ({ id, onClose }) => {
    if (id === 'willpower') return <Willpower onClose={onClose} />;
    if (id === 'experience') return <Experience onClose={onClose} />;
    return <Attribute id={id} onClose={onClose} />;
};

export default AttributeSheet;
