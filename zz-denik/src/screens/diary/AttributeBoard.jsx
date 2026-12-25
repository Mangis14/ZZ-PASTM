/* Tabuľa vlastností: štyri bloky v pigmentoch, pod nimi dovednosti.
   Ťuknutie na dovednosť = pripravený hod. */
import React, { memo, useMemo } from 'react';
import { ATTRIBUTES, SKILLS } from '../../rules/attributes.js';
import { poolOf } from '../../rules/draft.js';
import { blockedBy } from '../../rules/rest.js';
import { useChar } from '../../state/characters.js';
import { adjustAttribute, setAttributeMax } from '../../state/actions/vitals.js';
import { setSkill } from '../../state/actions/learn.js';
import { openRoll } from '../../state/actions/rolls.js';
import { counted } from '../../utils/format.js';
import { useHold, cx } from '../../ui/kit.jsx';
import { tap } from '../../native/haptics.js';
import { ATTRIBUTE_ICON } from '../../shell/Header.jsx';
import { Minus, Plus } from '../../ui/icons.jsx';

export const ATTRIBUTE_BLOCK = {
    strength: 'bg-[#8f2c1b]',
    agility: 'bg-[#46601d]',
    wits: 'bg-[#2c4c7d]',
    empathy: 'bg-[#875b0b]'
};
const PIP = { strength: '#e07a5f', agility: '#a9c25c', wits: '#8fb1e3', empathy: '#ecc25a' };

/* Vryp za každý stupeň dovednosti. Zaberie len toľko, koľko treba – na úzkom
   telefóne inak nezostane miesto na „Vystupování“. */
const Notches = ({ level }) => {
    const count = Math.min(5, level);
    const width = count ? count * 6.6 - 0.6 : 10;
    return (
        <svg viewBox={`0 0 ${width} 16`} width={width} height="16" aria-hidden="true" className="shrink-0">
            {Array.from({ length: count }, (_, index) => {
                const x = 0.6 + index * 6.6;
                return <path key={index} d={`M${x} 1.2 ${x + 3} .6 ${x + 3.6} 15 ${x + 1.4} 15.6Z`} fill="currentColor" />;
            })}
            {count === 0 && <path d="M0 8.4 10 7.8 10 9 0 9.4Z" fill="currentColor" opacity="0.3" />}
        </svg>
    );
};

const Pips = ({ id, current, max }) => (
    <div className="flex min-w-0 flex-1 items-center justify-center gap-[3px]" aria-hidden="true">
        {Array.from({ length: max }, (_, index) => {
            const full = index < current;
            return (
                <svg key={index} viewBox="0 0 18 24" className="h-[23px] min-w-0 max-w-[17px] flex-1 overflow-visible">
                    <path d="M9 .8 17 11.4 9.4 23.2 1 12.4Z" fill={full ? PIP[id] : 'none'} stroke={full ? PIP[id] : 'currentColor'} strokeOpacity={full ? 1 : 0.4} strokeWidth="1.6" className="pip" style={{ transformOrigin: '9px 12px' }} />
                    {!full && <path d="M4 17.5 13.6 6.6 14.6 7.6 5 18.4Z" fill="currentColor" opacity="0.55" className="pip-lost" />}
                </svg>
            );
        })}
    </div>
);

const Block = memo(({ attribute, value, skills, pools, blocked, note, editing }) => {
    const { id, name } = attribute;
    const { current, max } = value;
    const Icon = ATTRIBUTE_ICON[id];
    const broken = max > 0 && current <= 0;
    const change = (delta) => (editing ? (setAttributeMax(id, max + delta), true) : adjustAttribute(id, delta).change !== 0);
    const less = useHold(() => change(-1));
    const more = useHold(() => change(1));

    return (
        <div className={cx('relative min-w-0', broken && 'attribute-broken')}>
            <div className={cx('dark relative px-1 pb-1.5 pt-1.5 text-[#fdf3dd] cut-block', ATTRIBUTE_BLOCK[id])}>
                <button type="button" onClick={() => { tap(); openRoll({ kind: 'skill', attribute: id, title: name }); }} className="press flex w-full items-center gap-1 pl-1 pr-1.5 text-left min-[380px]:gap-1.5 min-[380px]:pl-1.5" aria-label={`Hodit na ${attribute.accusative}`}>
                    <Icon size={22} className="shrink-0 opacity-90 max-[340px]:hidden" />
                    <span className="attribute-name min-w-0 flex-1 truncate font-display font-semibold leading-none">{name}</span>
                    <span className="attribute-value font-display font-bold leading-none tabular-nums">{current}<span className="font-medium opacity-90">/{max}</span></span>
                </button>
                <div className="mt-0.5 flex items-center">
                    <button type="button" aria-label={`${name}: ubrat`} disabled={editing ? max <= 0 : current <= 0} onClick={() => { tap(); change(-1); }} {...less} className="press flex h-10 w-10 shrink-0 items-center justify-center disabled:opacity-25"><Minus size={19} /></button>
                    <Pips key={current} id={id} current={current} max={max} />
                    <button type="button" aria-label={`${name}: přidat`} disabled={editing ? max >= 10 : current >= max} onClick={() => { tap(); change(1); }} {...more} className="press flex h-10 w-10 shrink-0 items-center justify-center disabled:opacity-25"><Plus size={19} /></button>
                </div>
                {/* Poznámku má celá dvojica naraz, aby dovednosti vedľa seba ostali v rade. */}
                {note && <p className="h-[14px] truncate px-1.5 text-[11.5px] font-bold leading-none opacity-95">{blocked}</p>}
            </div>

            <ul className={cx('px-0.5 pt-0.5', broken && !editing && 'opacity-70')}>
                {attribute.skills.map((skillId, index) => {
                    const level = Number(skills[skillId]) || 0;
                    const { power, thrown, worse } = pools[skillId];
                    return (
                        <li key={skillId} className={cx(index > 0 && 'border-t border-fl-border/45')}>
                            {editing ? (
                                <div className="flex min-h-[42px] items-center">
                                    <button type="button" aria-label={`${SKILLS[skillId].name}: ubrat`} disabled={level <= 0} onClick={() => { tap(); setSkill(skillId, level - 1); }} className="press flex h-10 w-9 items-center justify-center text-fl-primary disabled:opacity-25"><Minus size={17} /></button>
                                    <span className="min-w-0 flex-1 text-center leading-none">
                                        <span className="block truncate text-[14.5px] font-bold">{SKILLS[skillId].name}</span>
                                        <span className="font-display text-[17px] font-bold">{level}</span>
                                    </span>
                                    <button type="button" aria-label={`${SKILLS[skillId].name}: přidat`} disabled={level >= 5} onClick={() => { tap(); setSkill(skillId, level + 1); }} className="press flex h-10 w-9 items-center justify-center text-fl-primary disabled:opacity-25"><Plus size={17} /></button>
                                </div>
                            ) : (
                                <button type="button" onClick={() => { tap(); openRoll({ kind: 'skill', skill: skillId }); }} aria-label={`${SKILLS[skillId].name}, úroveň ${level}, hodit ${counted(thrown, ['kostku', 'kostky', 'kostek'])}`} className="press flex min-h-[42px] w-full items-center gap-1 px-1.5 text-left">
                                    <span className="skill-name min-w-0 flex-1 truncate font-bold leading-none">{SKILLS[skillId].name}</span>
                                    <span className="text-fl-primary"><Notches level={level} /></span>
                                    <span className={cx('min-w-[21px] text-right font-display text-[17px] font-semibold leading-none tabular-nums', worse ? 'text-fl-blood' : 'text-fl-text-muted')}>{power}</span>
                                </button>
                            )}
                        </li>
                    );
                })}
            </ul>
            {broken && <span className="pointer-events-none absolute left-1/2 top-[46px] -translate-x-1/2"><span className="inline-block -rotate-[7deg] animate-stamp-in border-[3px] border-[#fbe9d0] bg-[#8f2416] px-2.5 pb-1 pt-1.5 font-display text-[23px] font-bold leading-none text-[#fbe9d0]">Vyřazen</span></span>}
        </div>
    );
});
Block.displayName = 'AttributeBlock';

/* Číslo pri dovednosti je presne to, čo pripraví hod: aj s výstrojom, rodom,
   talentmi a zranením. Ako text, aby sa tabuľa prekreslila len pri zmene. */
const poolsOf = (char) => JSON.stringify(Object.fromEntries(Object.keys(SKILLS).map(skill => [skill, poolOf(char, { kind: 'skill', skill })])));

const AttributeBoard = ({ editing }) => {
    const { attributes, skills, conditions, afflictions } = useChar(char => ({ attributes: char.attributes, skills: char.skills, conditions: char.conditions, afflictions: char.afflictions }));
    const text = useChar(poolsOf);
    const pools = useMemo(() => JSON.parse(text), [text]);
    const unhealed = ATTRIBUTES.map(({ id }) => {
        const { current, max } = attributes[id];
        const names = current < max ? blockedBy({ conditions, afflictions }, id).map(condition => condition.name.toLocaleLowerCase('cs')) : [];
        return names.length > 0 ? `Nehojí se: ${names.join(', ')}` : '';
    });
    return (
        <div id="attributes" className="grid grid-cols-2 gap-x-2.5 gap-y-3 sm:gap-x-4">
            {ATTRIBUTES.map((attribute, index) => (
                <Block key={attribute.id} attribute={attribute} value={attributes[attribute.id]} skills={skills} pools={pools} blocked={unhealed[index]} note={Boolean(unhealed[index] || unhealed[index % 2 ? index - 1 : index + 1])} editing={editing} />
            ))}
        </div>
    );
};

export default AttributeBoard;
