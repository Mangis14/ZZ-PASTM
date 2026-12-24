/* Stavy, Vůle, zkušenosti a zranenia – všetko, čo sa mení počas hry. */
import React from 'react';
import { ATTRIBUTE_BY_ID, CONDITIONS } from '../../rules/attributes.js';
import { afflictionsOf, POISONS } from '../../rules/hazards.js';
import { formatDuration } from '../../rules/criticals.js';
import { effectsOf, effectText, effectTime } from '../../rules/effects.js';
import { potionOf } from '../../rules/potions.js';
import { useChar } from '../../state/characters.js';
import { adjustWillpower, toggleCondition } from '../../state/actions/vitals.js';
import { nurseInjury, removeInjury, treatInjury } from '../../state/actions/combat.js';
import { endEffect, passTurn } from '../../state/actions/effects.js';
import { cureAffliction, tickPoison } from '../../state/actions/hazards.js';
import { openRoll } from '../../state/actions/rolls.js';
import { openLayer } from '../../state/ui.js';
import { EXPERIENCE_MAX, WILLPOWER_MAX } from '../../utils/resources.js';
import { tap } from '../../native/haptics.js';
import { Button, IconButton, Meter, cx } from '../../ui/kit.jsx';
import { CONDITION_ICON } from '../../shell/Header.jsx';
import Flask from '../../ui/Flask.jsx';
import RuleText from '../../ui/RuleText.jsx';
import { BedDouble, Blood, Bookmark, Flag, FlaskConical, HeartPulse, Hourglass, Plus, Shield, Skull, Sparkles, Star, Torch, Wand2, X } from '../../ui/icons.jsx';
import { isCaster } from '../../rules/magic.js';

export const Conditions = () => {
    const conditions = useChar(char => char.conditions);
    const active = CONDITIONS.filter(condition => conditions?.[condition.id]);
    return (
        <div>
            <div className="grid grid-cols-4 gap-1.5 sm:gap-2.5">
                {CONDITIONS.map(({ id, name }) => {
                    const Icon = CONDITION_ICON[id];
                    const on = Boolean(conditions?.[id]);
                    return (
                        <button key={id} type="button" aria-pressed={on} onClick={() => toggleCondition(id)} className={cx('press flex min-h-[62px] flex-col items-center justify-center gap-1 px-0.5', on ? 'text-[#fbeee0]' : 'hair-frame text-fl-text-muted')}>
                            {on ? (
                                <span className="flex h-full w-full -rotate-2 animate-stamp-in flex-col items-center justify-center gap-1 bg-[#8f2416] cut-block"><Icon size={22} /><b className="text-[14px] leading-none">{name}</b></span>
                            ) : <><Icon size={21} className="opacity-70" /><b className="text-[14px] leading-none">{name}</b></>}
                        </button>
                    );
                })}
            </div>
            {active.length > 0 && <ul className="mt-2 space-y-0.5 text-[14px] leading-snug text-fl-text-muted">{active.map(condition => <li key={condition.id}><b className="text-fl-blood">{condition.name}.</b> {condition.effect}</li>)}</ul>}
        </div>
    );
};

/* Jed a nemoc sú pečiatky, ktoré sa samy nestratia. */
export const Afflictions = () => {
    const afflictions = useChar(char => afflictionsOf(char));
    const fighting = useChar(char => Boolean(char.combat?.active));
    if (afflictions.length === 0) return null;
    return (
        <ul className="space-y-2">
            {afflictions.map(item => {
                const poison = item.kind === 'poison' ? POISONS[item.type] : null;
                return (
                    <li key={item.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 bg-[#3d3a1c] py-2 pl-3 pr-2 text-[#f0ecc9] cut-block-alt">
                        {poison ? <FlaskConical size={25} className="shrink-0 animate-ember" /> : <Blood size={25} className="shrink-0 animate-ember" />}
                        <span className="min-w-[140px] flex-1"><b className="block font-display text-[20px] font-semibold leading-none">{poison ? `${poison.name} jed` : 'Nemoc'}</b><span className="mt-1 block text-[14px] leading-tight opacity-85">{poison ? `${ATTRIBUTE_BY_ID[poison.attribute].name} −1 každé kolo` : `nakažlivost ${item.potency}, hod každý den`}</span></span>
                        <span className="ml-auto flex shrink-0 gap-1.5">
                            {!poison && <Button size="sm" kind="onDark" onClick={() => openLayer('hazard', { kind: 'disease' })}>Hodit</Button>}
                            {/* V boji odráta zranenie samotné ďalšie kolo. */}
                            {poison && !fighting && <Button size="sm" kind="onDark" feel="heavy" onClick={() => tickPoison(item.id)}>Další kolo</Button>}
                            <Button size="sm" kind="onDark" onClick={() => cureAffliction(item.id, poison ? 'protijed' : 'vyléčena')}>{poison ? 'Protijed' : 'Vyléčit'}</Button>
                        </span>
                    </li>
                );
            })}
        </ul>
    );
};

const EFFECT_LOOK = {
    potion: { tone: 'bg-[#26331d] text-[#eef0d6]' },
    spell: { tone: 'bg-[#54397f] text-[#f1eafc]', icon: Wand2 },
    light: { tone: 'bg-[#5e2d0d] text-[#ffe7bf]', icon: Torch },
    venom: { tone: 'bg-[#3d3a1c] text-[#f0ecc9]' },
    custom: { tone: 'bg-fl-paper text-fl-surface', icon: Sparkles }
};
const EffectSign = ({ effect }) => {
    if (effect.kind === 'potion' || effect.kind === 'venom') return <Flask mini tone={effect.kind === 'venom' ? 'venom' : potionOf(effect)?.tone} className="h-[31px] w-[24px] shrink-0" />;
    const Icon = (EFFECT_LOOK[effect.kind] || EFFECT_LOOK.custom).icon;
    return <Icon size={25} className={cx('shrink-0', effect.kind === 'light' && 'animate-ember text-[#ffb65c]')} />;
};

/* Čo na teba práve pôsobí a dokedy. Čas odpočítava kolo, směna a čtvrtden. */
export const Effects = ({ tools = true }) => {
    const effects = useChar(char => effectsOf(char));
    const ticking = effects.some(effect => effect.unit === 'turn');
    if (effects.length === 0 && !tools) return null;
    return (
        <div>
            {effects.length > 0 && (
                <ul className="mb-1.5 space-y-1.5">
                    {effects.map(effect => (
                        <li key={effect.id} className={cx('flex min-h-[52px] animate-ink-in items-center gap-3 pl-3 cut-block-alt', (EFFECT_LOOK[effect.kind] || EFFECT_LOOK.custom).tone)}>
                            <EffectSign effect={effect} />
                            <span className="min-w-0 flex-1 py-2">
                                <span className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5"><b className="font-display text-[20px] font-semibold leading-none">{effect.name}</b><span className="text-[14px] font-bold leading-none opacity-80">{effectTime(effect)}</span></span>
                                {effectText(effect) && <span className="mt-1 block text-[14.5px] leading-tight opacity-90">{effectText(effect)}</span>}
                            </span>
                            <IconButton icon={X} size={18} label={`Ukončit: ${effect.name}`} className="shrink-0 opacity-70" onClick={() => endEffect(effect.id)} />
                        </li>
                    ))}
                </ul>
            )}
            {ticking && <Button kind="ink" icon={Hourglass} className="mb-1.5 w-full dark:!bg-fl-paper dark:!text-fl-surface" onClick={passTurn}>Uběhla směna (15 minut)</Button>}
            {tools && (
                <div className="flex gap-1.5">
                    <Button size="sm" kind="paper" icon={FlaskConical} className="flex-1 !px-2" onClick={() => openLayer('use')}>Použít věc</Button>
                    <Button size="sm" kind="paper" icon={Plus} className="flex-1 !px-2" onClick={() => openLayer('effect')}>Účinek</Button>
                </div>
            )}
        </div>
    );
};

export const Willpower = () => {
    const willpower = useChar(char => Number(char.willpower) || 0);
    return (
        <div className="flex items-center gap-2">
            <button type="button" onClick={() => { tap(); openLayer('attribute', { id: 'willpower' }); }} className="press w-[62px] shrink-0 text-left leading-none">
                <span className="block text-[14px] font-bold text-fl-will">Vůle</span>
                <span className="font-display text-[30px] font-bold leading-[0.95] tabular-nums">{willpower}</span>
            </button>
            <div className="flex min-w-0 flex-1" role="group" aria-label={`Vůle ${willpower} z ${WILLPOWER_MAX}`}>
                {Array.from({ length: WILLPOWER_MAX }, (_, index) => {
                    const full = index < willpower;
                    return (
                        <button key={index} type="button" aria-label={`Vůle ${index + 1}`} onClick={() => { tap(); adjustWillpower((index + 1 === willpower ? index : index + 1) - willpower); }} className="press flex h-[46px] min-w-0 flex-1 items-center justify-center text-fl-will">
                            <svg viewBox="0 0 24 24" className="h-[27px] w-full max-w-[27px]" aria-hidden="true">
                                <path key={full} d="M12 1 22.6 11.8 12.4 23 1.4 12.4Z" fill={full ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.5" strokeOpacity={full ? 1 : 0.45} className={full ? 'pip' : ''} style={{ transformOrigin: 'center' }} />
                                {full && <path d="M12 4.6 6 11.4 11.6 9.6Z" fill="#fff" opacity="0.4" />}
                            </svg>
                        </button>
                    );
                })}
            </div>
        </div>
    );
};

/* Najčastejšie akcie pri stole na jeden dotyk. */
export const QuickActions = () => {
    const caster = useChar(isCaster);
    const actions = [
        { id: 'hit', label: 'Zásah', icon: Shield },
        { id: 'critical', label: 'Kritické', icon: Skull },
        { id: 'rest', label: 'Odpočinek', icon: BedDouble },
        caster ? { id: 'cast', label: 'Kouzlit', icon: Wand2 } : { id: 'session', label: 'Sezení', icon: Flag }
    ];
    return (
        <div className="grid grid-cols-4 gap-1.5 sm:gap-2.5">
            {actions.map(({ id, label, icon: Icon }) => (
                <button key={id} type="button" onClick={() => { tap('medium'); openLayer(id); }} className="press flex min-h-[62px] flex-col items-center justify-center gap-1 bg-fl-nav text-fl-nav-ink cut-block dark:bg-fl-paper">
                    <Icon size={23} className="text-[#e7b25c]" />
                    <b className="text-[14px] leading-none">{label}</b>
                </button>
            ))}
        </div>
    );
};

export const Experience = () => {
    const { experience, session } = useChar(char => ({ experience: Number(char.experience) || 0, session: char.session }));
    return (
        <div className="flex items-center gap-3">
            <button type="button" onClick={() => { tap(); openLayer('attribute', { id: 'experience' }); }} className="press min-w-0 flex-1 text-left" aria-label={`Zkušenosti ${experience} z ${EXPERIENCE_MAX}`}>
                <span className="flex items-baseline justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-[15px] font-bold"><Star size={16} className="text-fl-primary" />Zkušenosti</span>
                    <span className="font-display text-[21px] font-semibold leading-none">{experience}<span className="text-[14px] opacity-75">/{EXPERIENCE_MAX}</span></span>
                </span>
                <Meter value={experience} max={EXPERIENCE_MAX} label="Zkušenosti" className="mt-1.5" />
            </button>
            <Button size="sm" kind="paper" icon={Bookmark} onClick={() => openLayer('advance')}>Učit se</Button>
            <Button size="sm" kind="paper" icon={Flag} onClick={() => openLayer('session')} aria-label={`Konec ${session?.number || 1}. sezení`}>Konec</Button>
        </div>
    );
};

export const Injuries = () => {
    const injuries = useChar(char => char.criticalInjuries || []);
    if (injuries.length === 0) return null;
    return (
        <ul className="space-y-2">
            {injuries.map((injury, index) => {
                const id = injury.id ?? index;
                const dying = injury.lethal === true ? !injury.treated : injury.lethal === 'Ano';
                const days = Number(injury.remainingDays);
                // Staršie zápisy majú názov aj následok v jednej vete.
                const [title, ...effect] = String(injury.injury || injury.description || 'Kritické zranění').split(/:\s+/);
                const note = [...effect.map(text => text.toLocaleLowerCase('cs')), injury.note].filter(Boolean).join('. ');
                const hasDays = injury.remainingDays !== null && injury.remainingDays !== undefined && Number.isFinite(days);
                return (
                    <li key={id} className={cx('relative p-3 pr-11 cut-block-alt', dying ? 'bg-[#8f2416] text-[#fbeee0]' : 'bg-fl-paper')}>
                        <p className="flex items-center gap-2 font-display text-[21px] font-semibold leading-tight">{dying && <Skull size={20} className="animate-ember" />}{title}</p>
                        {note && <p className="mt-0.5 text-[14.5px] leading-snug opacity-85"><RuleText>{note}</RuleText></p>}
                        {injury.needsCare && !injury.cared && !injury.permanent && <p className="mt-0.5 text-[14.5px] font-bold leading-snug text-fl-blood">Bez péče zůstane navždy.</p>}
                        <p className="mt-1 text-[14px] font-bold leading-snug">
                            {dying ? `Smrtelné: ${injury.healingTime || 'zbývá málo času'}` : injury.permanent ? 'Trvalé' : hasDays ? `Hojí se ještě ${formatDuration(days)}` : injury.healingTime || 'Bez trvalých následků'}
                            {injury.cared && !dying && ' · v péči'}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-2">
                            {dying && (
                                <Button size="sm" kind="onDark" icon={HeartPulse} onClick={() => openRoll({
                                    kind: 'skill', skill: 'healing', title: 'Záchrana života', difficulty: injury.healPenalty || 0,
                                    description: 'Jeden pokus na léčitele. Sám sobě s −2, bez nářadí a obvazů těžší. Úspěch = přežiješ.', resolveLabel: 'Vyhodnotit'
                                }, { onResolve: (successes) => { if (successes > 0) treatInjury(id); } })}>Zachránit život</Button>
                            )}
                            {dying && <Button size="sm" kind="onDark" onClick={() => treatInjury(id)}>Zachránil mě někdo</Button>}
                            {!dying && hasDays && !injury.cared && <Button size="sm" kind="paper" icon={HeartPulse} className="!bg-fl-card" onClick={() => nurseInjury(id)}>Péče: polovina dní</Button>}
                        </div>
                        <IconButton icon={X} size={18} label="Smazat zranění" className="absolute right-0 top-0 opacity-60" onClick={() => removeInjury(id)} />
                    </li>
                );
            })}
        </ul>
    );
};
