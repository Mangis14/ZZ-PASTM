/* Denník: hore to, čo sa mení každú chvíľu, dole záložky so všetkým ostatným. */
import React, { Suspense, lazy, useLayoutEffect, useRef, useState } from 'react';
import { dayTitle } from '../rules/calendar.js';
import { QUARTERS } from '../rules/rest.js';
import { isCaster } from '../rules/magic.js';
import { reputationOf } from '../rules/stronghold.js';
import { useChar } from '../state/characters.js';
import { useCalendar } from '../state/home.js';
import { openLayout, REGISTERS, setRegister, useLayout } from '../state/layout.js';
import { openLayer } from '../state/ui.js';
import { tap } from '../native/haptics.js';
import GodSign from '../ui/GodSign.jsx';
import { cx } from '../ui/kit.jsx';
import { QUARTER_ICON } from '../parts/quarters.js';
import { Backpack, Check, Crown, Horse, Package, PenLine, Scroll, Settings2, Star, Sunrise, UserRound, Wand2 } from '../ui/icons.jsx';
import PainPoints from '../parts/PainPoints.jsx';
import AttributeBoard from './diary/AttributeBoard.jsx';
import { Afflictions, Conditions, Effects, Experience, Injuries, QuickActions, Willpower } from './diary/State.jsx';
import Gear from './diary/Gear.jsx';

const Supplies = lazy(() => import('./diary/Supplies.jsx'));
const Talents = lazy(() => import('./diary/Talents.jsx'));
const Spells = lazy(() => import('./diary/Spells.jsx'));
const Mounts = lazy(() => import('./diary/Mounts.jsx'));
const About = lazy(() => import('./diary/About.jsx'));
const Notes = lazy(() => import('./diary/Notes.jsx'));

const VIEW = { gear: Gear, supplies: Supplies, talents: Talents, spells: Spells, mounts: Mounts, about: About, notes: Notes };
const ICON = { gear: Backpack, supplies: Package, talents: Star, spells: Wand2, mounts: Horse, about: UserRound, notes: Scroll };

const StatusRow = ({ editing, setEditing }) => {
    const { day, timeOfDay, reputation, god } = useChar(char => ({ day: char.day, timeOfDay: char.timeOfDay, reputation: reputationOf(char), god: char.god }));
    const calendar = useCalendar();
    const QuarterIcon = QUARTER_ICON[timeOfDay] || Sunrise;
    return (
        <div className="mb-2 flex items-center gap-1">
            <button type="button" onClick={() => { tap(); openLayer('rest'); }} className="press flex min-h-[44px] min-w-0 items-center gap-2 pr-3 text-left">
                <QuarterIcon size={23} className="shrink-0 text-fl-primary" />
                <span className="truncate font-display text-[21px] font-semibold leading-none">{dayTitle(day, calendar)}<span className={cx(calendar && 'max-[429px]:hidden')}>, {QUARTERS[timeOfDay]?.when}</span></span>
            </button>
            <span className="flex-1" />
            {(reputation > 0 || god) && (
                <button type="button" onClick={() => { tap(); setRegister('about'); document.getElementById('registers')?.scrollIntoView({ behavior: 'smooth' }); }} aria-label={`Reputace ${reputation}${god ? `, bůh ${god}` : ''}`} className="press flex min-h-[44px] shrink-0 items-center gap-1.5 px-2">
                    {god && <GodSign god={god} size={27} className="text-fl-surface opacity-80" />}
                    {reputation > 0 && <><Crown size={18} className="text-fl-primary" /><b className="font-display text-[20px] font-semibold leading-none">{reputation}</b></>}
                </button>
            )}
            <button type="button" aria-pressed={editing} onClick={() => { tap(); setEditing(value => !value); }} className={cx('press flex min-h-[44px] shrink-0 items-center gap-1.5 px-2.5 text-[14.5px] font-bold', editing ? 'bg-fl-primary text-white cut-block' : 'text-fl-text-muted')}>
                {editing ? <Check size={17} /> : <PenLine size={17} />}<span className="max-[374px]:sr-only">{editing ? 'Hotovo' : 'Upravit'}</span>
            </button>
        </div>
    );
};

const Registers = () => {
    const charId = useChar(char => char.id);
    const casts = useChar(isCaster);
    const { order, hidden, active } = useLayout(state => state);
    const top = useRef(null);
    useLayoutEffect(() => { openLayout(charId); }, [charId]);

    const visible = order.filter(id => !hidden.includes(id) && (id !== 'spells' || casts));
    const current = visible.includes(active) ? active : visible[0];
    const View = VIEW[current];

    const choose = (id) => {
        tap();
        setRegister(id);
        // Prepnutie zospodu dlhej záložky vráti pohľad na jej začiatok.
        const node = top.current;
        if (node && node.getBoundingClientRect().top < 0) node.scrollIntoView({ behavior: 'auto' });
    };

    return (
        <section id="registers" ref={top} className="scroll-mt-[calc(var(--app-header-height)+40px)] lg:scroll-mt-[calc(var(--app-header-height)+6px)]">
            <div role="tablist" aria-label="Záložky deníku" className="register-bar sticky z-30 -mx-3.5 flex items-end bg-fl-paper-bright px-2 md:-mx-0 md:px-0">
                {visible.map(id => {
                    const Icon = ICON[id];
                    const on = id === current;
                    return (
                        <button key={id} type="button" role="tab" aria-selected={on} onClick={() => choose(id)} className={cx('press relative flex min-w-0 flex-1 flex-col items-center justify-center gap-[3px] pt-2', on ? 'register-on min-h-[58px] pb-2 text-fl-nav-ink' : 'min-h-[52px] pb-1.5 text-fl-text-muted')}>
                            <Icon size={21} className={on ? 'text-[#e7b25c]' : ''} />
                            <span className="w-full truncate text-center text-[12.5px] font-bold leading-none">{REGISTERS.find(register => register.id === id).name}</span>
                        </button>
                    );
                })}
            </div>
            <div className="ink-line text-fl-nav" aria-hidden="true" />
            <div key={current} role="tabpanel" className="animate-ink-in pt-3.5">
                {View && <Suspense fallback={<div className="min-h-[50vh]" />}><View /></Suspense>}
            </div>
            <button type="button" onClick={() => { tap(); openLayer('arrange'); }} className="press mx-auto mt-6 flex min-h-[44px] items-center gap-2 px-4 text-[14px] font-bold text-fl-text-muted"><Settings2 size={17} />Uspořádat záložky</button>
        </section>
    );
};

const Diary = () => {
    const [editing, setEditing] = useState(false);
    const talentState = useChar(char => char.talentState || {});
    return (
        <div className="mx-auto max-w-2xl lg:grid lg:max-w-6xl lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start lg:gap-10">
            <div className="scrollbar-hide lg:sticky lg:top-[calc(var(--app-header-height)+10px)] lg:-mx-1 lg:max-h-[calc(var(--screen)-var(--app-header-height)-20px)] lg:overflow-y-auto lg:overscroll-contain lg:px-1">
                <StatusRow editing={editing} setEditing={setEditing} />
                <AttributeBoard editing={editing} />
                {editing && <p className="mt-2 text-[14px] leading-snug text-fl-text-muted">Teď upravuješ maxima vlastností a úrovně dovedností bez placení zkušenostmi.</p>}
                <div className="mt-4 space-y-3.5">
                    {talentState.isBerserking && <p className="flex items-center justify-center gap-2 bg-[#8f2416] py-2 font-display text-[20px] font-semibold leading-none text-[#fbeee0] cut-block">Běsníš: musíš útočit zblízka</p>}
                    <PainPoints />
                    <Willpower />
                    <Conditions />
                    <QuickActions />
                    <Effects />
                    <Afflictions />
                    <Injuries />
                    <Experience />
                </div>
            </div>
            <div className="mt-6 lg:mt-0"><Registers /></div>
        </div>
    );
};

export default Diary;
