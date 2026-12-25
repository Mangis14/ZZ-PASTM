/* Postavy družiny: komu čo chýba, čo kto práve robí a kto je pri stole. */
import React from 'react';
import { ATTRIBUTES, CONDITIONS, brokenAttributes } from '../../rules/attributes.js';
import { afflictionsOf } from '../../rules/hazards.js';
import { JOURNEY_ACTIVITY_BY_ID } from '../../rules/journey.js';
import { ACTIVITY_ICON } from '../../parts/activities.js';
import { ATTRIBUTE_ICON, ATTRIBUTE_TONE, CONDITION_ICON } from '../../shell/Header.jsx';
import { tap } from '../../native/haptics.js';
import { INJURIES, counted } from '../../utils/format.js';
import { cx } from '../../ui/kit.jsx';
import Sigil from '../../ui/Sigil.jsx';
import { Blood, Hourglass, Skull, Sparkles } from '../../ui/icons.jsx';

const Vital = ({ id, name, value }) => {
    const Icon = ATTRIBUTE_ICON[id];
    const down = value.max > 0 && value.current <= 0;
    return (
        <span className="flex min-w-0 flex-1 items-center justify-center gap-1" aria-label={`${name} ${value.current} z ${value.max}`}>
            <Icon size={17} className={cx('shrink-0', down ? 'text-fl-blood' : ATTRIBUTE_TONE[id])} />
            <span className={cx('font-display text-[20px] font-semibold leading-none tabular-nums', down && 'text-fl-blood')}>{value.current}<span className="text-[13.5px] opacity-70">/{value.max}</span></span>
        </span>
    );
};

export const CompanionCard = ({ entry, onOpen }) => {
    const { char, member, mine, here } = entry;
    const down = brokenAttributes(char).length > 0;
    const injuries = (char.criticalInjuries || []).length;
    const activity = JOURNEY_ACTIVITY_BY_ID[char.quarter?.activity];
    const Activity = ACTIVITY_ICON[activity?.id] || Hourglass;
    const states = CONDITIONS.filter(({ id }) => char.conditions?.[id]);
    const sick = afflictionsOf(char).length > 0;
    return (
        <li>
            <button type="button" onClick={() => { tap(); onOpen(entry); }} className={cx('press leaf hair-frame w-full px-2 pb-1.5 pt-1 text-left', down && 'text-fl-blood')}>
                <span className="flex items-center gap-2.5">
                    <span className={cx('relative shrink-0 transition-opacity duration-500', here === false && 'opacity-55')}><Sigil char={char} size={44} /></span>
                    <span className="min-w-0 flex-1 text-fl-surface">
                        <span className="flex items-baseline gap-2">
                            <b className="min-w-0 truncate font-display text-[23px] font-semibold leading-none">{char.name || 'Bezejmenný'}</b>
                            {down && <span className="shrink-0 text-[14px] font-bold leading-none text-fl-blood">vyřazený</span>}
                        </span>
                        <span className="mt-0.5 block truncate text-[14px] leading-tight text-fl-text-muted">{[char.kin, char.profession, mine ? 'tvoje' : member.name && `hraje ${member.name}`].filter(Boolean).join(' · ')}</span>
                    </span>
                    {here !== null && <span className="flex shrink-0 items-center gap-1.5 self-start pt-1 text-[13px] font-bold text-fl-text-muted">
                        <span className={cx('h-[9px] w-[9px] rounded-circle', here ? 'bg-fl-good' : 'border-2 border-fl-border')} aria-hidden="true" />{here ? 'tady' : 'pryč'}
                    </span>}
                </span>
                <span className="mt-1.5 flex items-center border-y border-fl-border/45 py-1 text-fl-surface">
                    {ATTRIBUTES.map(({ id, name }) => <Vital key={id} id={id} name={name} value={char.attributes?.[id] || { current: 0, max: 0 }} />)}
                    <span className="flex min-w-0 flex-1 items-center justify-center gap-1" aria-label={`Vůle ${char.willpower || 0}`}><Sparkles size={16} className="shrink-0 text-fl-will" /><span className="font-display text-[20px] font-semibold leading-none tabular-nums">{char.willpower || 0}</span></span>
                </span>
                <span className="mt-1 flex min-h-[24px] flex-wrap items-center gap-x-3 gap-y-0.5 text-[14.5px] font-bold leading-tight">
                    <span className={cx('flex items-center gap-1.5', activity ? 'text-fl-surface' : 'text-fl-text-muted')}><Activity size={17} className={activity ? 'text-fl-primary' : 'opacity-60'} />{activity ? activity.name : 'zatím bez činnosti'}</span>
                    {states.map(({ id, name }) => { const Icon = CONDITION_ICON[id]; return <span key={id} className="flex items-center gap-1 text-fl-blood"><Icon size={16} />{name}</span>; })}
                    {sick && <span className="flex items-center gap-1 text-fl-blood"><Blood size={16} />nemoc nebo jed</span>}
                    {injuries > 0 && <span className="flex items-center gap-1 text-fl-blood"><Skull size={16} />{counted(injuries, INJURIES)}</span>}
                </span>
            </button>
        </li>
    );
};
