/* Strana 3: dovednosti. Vyššie stupne sú len pre dovednosti povolania. */
import React from 'react';
import { AGE_BY_ID, isProfessionSkill, skillLimit, skillPoints } from '../../data/creation.js';
import { ATTRIBUTES, SKILLS } from '../../rules/attributes.js';
import { skillPointsLeft, suggested } from '../../rules/newCharacter.js';
import { tap } from '../../native/haptics.js';
import { cx } from '../../ui/kit.jsx';
import { ATTRIBUTE_ICON } from '../../shell/Header.jsx';
import { Points, Suggest } from './parts.jsx';

const SkillsStep = ({ draft, change }) => {
    const left = skillPointsLeft(draft);
    const set = (id, level) => {
        tap(level > (draft.skills[id] || 0) ? 'medium' : 'light');
        change(state => ({ ...state, skills: { ...state.skills, [id]: level } }));
    };
    return (
        <>
            <div className="mb-2 flex items-center gap-3">
                <Points left={left} total={AGE_BY_ID[draft.ageGroup].skills} label="bodů k rozdání" />
                <Suggest onClick={() => change(state => suggested(state, 'skills'))} />
            </div>
            <p className="mb-3 text-[14.5px] leading-snug text-fl-text-muted">První a druhý stupeň stojí bod, třetí dva. Tučné umí {draft.profession} od začátku lépe, ostatní zatím jen na první stupeň.</p>
            {ATTRIBUTES.map(attribute => {
                const Icon = ATTRIBUTE_ICON[attribute.id];
                return (
                    <section key={attribute.id} className="mb-3">
                        <h3 className="flex items-center gap-2 border-b-2 border-fl-border pb-1 text-[15px] font-bold"><Icon size={18} className="text-fl-primary" />{attribute.name}<span className="ml-auto font-display text-[19px] leading-none">{draft.attributes[attribute.id]}</span></h3>
                        <ul>
                            {attribute.skills.map(id => {
                                const level = draft.skills[id] || 0;
                                const limit = skillLimit(id, draft.profession);
                                const own = isProfessionSkill(draft.profession, id);
                                return (
                                    <li key={id} className="flex min-h-[48px] items-center gap-2 border-t border-fl-border/40 first:border-0">
                                        <span className="min-w-0 flex-1">
                                            <span className={cx('block text-[17px] leading-tight', own ? 'font-bold' : 'text-fl-text-muted')}>{SKILLS[id].name}</span>
                                            <span className="block truncate text-[13.5px] leading-tight text-fl-text-muted">{SKILLS[id].hint}</span>
                                        </span>
                                        <span className="flex shrink-0 gap-1" role="group" aria-label={`${SKILLS[id].name}, úroveň ${level}`}>
                                            {[1, 2, 3].map(value => {
                                                const cost = skillPoints(value) - skillPoints(level);
                                                const on = level >= value;
                                                return value > limit ? <span key={value} className="h-[42px] w-[38px]" /> : (
                                                    <button key={value} type="button" aria-pressed={on} aria-label={`${SKILLS[id].name} na úroveň ${value}`} disabled={!on && cost > left} onClick={() => set(id, level === value ? value - 1 : value)} className={cx('press flex h-[42px] w-[38px] items-center justify-center font-display text-[21px] font-bold leading-none disabled:opacity-30', on ? 'bg-fl-primary text-white cut-block' : 'hair-frame text-fl-text-muted')}>{value}</button>
                                                );
                                            })}
                                        </span>
                                    </li>
                                );
                            })}
                        </ul>
                    </section>
                );
            })}
        </>
    );
};

export default SkillsStep;
