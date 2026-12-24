/* Čas a odpočinok na jednom mieste: krátky odpočinok, čtvrtden, spánok. */
import React, { useState } from 'react';
import { ATTRIBUTE_BY_ID, CONDITIONS, getAttribute } from '../rules/attributes.js';
import { dayTitle } from '../rules/calendar.js';
import { QUARTERS, SHORT_REST, blockedBy, dieSides } from '../rules/rest.js';
import { useChar, updateChar } from '../state/characters.js';
import { nextQuarter, restForQuarter, setClock, setQuarterFlag, takeShortRest } from '../state/actions/time.js';
import { spendWillpower, toggleCondition, cookRaw } from '../state/actions/vitals.js';
import { logEvent } from '../state/chronicle.js';
import { useCalendar, useSharedTime } from '../state/home.js';
import { sharesParty } from '../state/party.js';
import { openLayer, toast } from '../state/ui.js';
import { getTalentRank } from '../utils/talents.js';
import { buzz, tap } from '../native/haptics.js';
import { playDiceHits } from '../ui/sound.js';
import DayStepper from '../parts/DayStepper.jsx';
import { SupplyDie } from '../parts/SupplyRow.jsx';
import Sheet from '../ui/Sheet.jsx';
import { Button, Hint, RowButton, Segmented, cx } from '../ui/kit.jsx';
import { ATTRIBUTE_ICON, CONDITION_ICON } from '../shell/Header.jsx';
import { QUARTER_ICON } from '../parts/quarters.js';
import { BedDouble, Check, CookingPot, Hourglass, Leaf, Moon } from '../ui/icons.jsx';

/* Elfský Vnitřní klid: čtvrtden meditácie zahojí všetko okrem stratených končatín. */
const meditate = () => {
    if (!spendWillpower(1, 'Vnitřní klid')) return;
    updateChar(char => ({
        ...char,
        attributes: Object.fromEntries(Object.entries(char.attributes).map(([id, value]) => [id, { ...value, current: value.max }])),
        criticalInjuries: (char.criticalInjuries || []).filter(injury => injury.permanent)
    }), { label: 'Vnitřní klid' });
    logEvent('rest', 'Vnitřní klid – všechna zranění zahojena');
    buzz('success');
    if (sharesParty()) {
        updateChar(char => ({ ...char, quarter: { ...char.quarter, activity: 'rest', restful: false } }), { label: 'Vnitřní klid' });
        toast('Meditace zahojila všechna zranění. Zabere ti celý čtvrtden.');
        return;
    }
    nextQuarter({ silent: true });
    toast('Meditace zahojila všechna zranění. Uplynul čtvrtden.');
};

const RestSheet = ({ onClose }) => {
    const char = useChar();
    const [thrown, setThrown] = useState(null);
    const [clock, setClockOpen] = useState(false);
    const { shared, mayMove } = useSharedTime();
    const calendar = useCalendar();
    const quarter = char.quarter || {};
    const QuarterIcon = QUARTER_ICON[char.timeOfDay] || Moon;
    const cook = getTalentRank(char, 'kuchar');
    const raw = Number(char.consumables?.rawFood) || 0;

    const short = (attribute) => {
        const result = takeShortRest(attribute);
        if (!result) return;
        tap('medium');
        playDiceHits([{ time: 0.16, force: 0.8, x: 0 }, { time: 0.32, force: 0.4, x: 0 }]);
        setThrown({ attribute, ...result.supply, recovered: result.recovered, blocked: result.blocked.length > 0, rolling: true });
        setTimeout(() => setThrown(current => (current ? { ...current, rolling: false } : current)), 600);
    };

    return (
        <Sheet
            title="Odpočinek a čas"
            onClose={onClose}
            header={
                <button type="button" disabled={!mayMove} onClick={() => { tap(); setClockOpen(value => !value); }} aria-expanded={clock} className="press flex items-center gap-3 text-left">
                    <QuarterIcon size={40} className="shrink-0 text-fl-primary" />
                    <span><span className="block font-display text-[27px] font-semibold leading-none">{dayTitle(char.day, calendar)}, {QUARTERS[char.timeOfDay]?.when}</span><span className="text-[14px] font-bold text-fl-text-muted">{!mayMove ? 'čas posouvá Vypravěč' : shared ? 'ťuknutím opravíš čas celé družině' : 'ťuknutím opravíš čas'}</span></span>
                </button>
            }
        >
            {(close) => (
                <>
                    {clock && (
                        <div className="mb-3 animate-ink-in space-y-2 bg-fl-paper p-3 cut-block-alt">
                            <div className="flex items-center justify-between"><b className="text-[15px]">{calendar ? 'Datum' : 'Den'}</b><DayStepper compact day={char.day} calendar={calendar} onChange={day => setClock({ day })} /></div>
                            <Segmented label="Čtvrtden" value={char.timeOfDay} onChange={timeOfDay => setClock({ timeOfDay })} options={QUARTERS.map(item => ({ id: item.id, label: item.name }))} />
                        </div>
                    )}

                    <p className="text-[14px] font-bold text-fl-primary">Dnes už jsi</p>
                    <div className="mt-1 grid grid-cols-3 gap-1.5">
                        {[['ateToday', 'jedl'], ['drankToday', 'pil'], ['sleptToday', 'spal']].map(([flag, label]) => (
                            <button key={flag} type="button" aria-pressed={Boolean(quarter[flag])} onClick={() => { tap(); setQuarterFlag(flag, !quarter[flag]); }} className={cx('press flex min-h-[42px] items-center justify-center gap-1.5 text-[15px] font-bold', quarter[flag] ? 'bg-[#48601f] text-[#f3efd8] cut-block' : 'hair-frame text-fl-text-muted')}>{quarter[flag] && <Check size={15} />}{label}</button>
                        ))}
                    </div>

                    <div className="mt-4 flex items-baseline justify-between gap-3">
                        <h3 className="font-display text-[23px] font-semibold leading-none">Krátký odpočinek</h3>
                        <span className="text-[13.5px] font-bold text-fl-text-muted">{quarter.shortRestUsed ? 'už byl' : 'jednou za čtvrtden'}</span>
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                        {SHORT_REST.map(link => {
                            const Icon = ATTRIBUTE_ICON[link.attribute];
                            const { current, max } = getAttribute(char, link.attribute);
                            const active = thrown?.attribute === link.attribute;
                            const sides = active ? thrown.sides : dieSides(char.consumables?.[link.supply]);
                            const blocked = blockedBy(char, link.attribute).length > 0;
                            const down = current <= 0 && !active;
                            return (
                                <button key={link.attribute} type="button" disabled={!active && (quarter.shortRestUsed || !sides || down)} onClick={() => { if (!quarter.shortRestUsed) short(link.attribute); }} className={cx('press flex min-h-[74px] items-center gap-2 bg-fl-paper px-2.5 py-1.5 text-left cut-block-alt disabled:opacity-45', active && 'ring-2 ring-fl-primary')}>
                                    <SupplyDie key={active ? `${thrown.value}-${thrown.rolling}` : 'idle'} sides={sides} value={active && !thrown.rolling ? thrown.value : undefined} rolling={active && thrown.rolling} size={40} />
                                    <span className="min-w-0 flex-1">
                                        <span className="flex items-center gap-1 text-[15.5px] font-bold leading-tight"><Icon size={16} className="shrink-0 text-fl-primary max-[350px]:hidden" />{ATTRIBUTE_BY_ID[link.attribute].name}</span>
                                        <span className="block text-[13.5px] leading-tight text-fl-text-muted">{current}/{max} · {link.label}</span>
                                        <span className={cx('block truncate text-[13.5px] font-bold leading-tight', active && !thrown.rolling ? 'text-fl-good' : blocked || down ? 'text-fl-blood' : 'text-fl-good')}>{active && !thrown.rolling ? `+${thrown.recovered}${thrown.dropped ? (thrown.nextSides ? `, zásoba k${thrown.nextSides}` : ', zásoba došla') : ''}` : down ? 'nejdřív na nohy' : blocked ? 'stav brání' : current >= max ? 'plná' : '+1'}</span>
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                    {cook >= 4 && raw > 0 && !quarter.snackUsed && <Button kind="paper" size="sm" icon={CookingPot} className="mt-2 w-full" onClick={() => { if (cookRaw(1, { reason: 'Kuchař IV' })) setQuarterFlag('snackUsed', true); }}>Kuchař IV: uvařit 1 surovinu (máš {raw})</Button>}

                    <h3 className="mt-5 font-display text-[23px] font-semibold leading-none">Celý čtvrtden</h3>
                    <Hint className="mt-1">Vrátí 1 bod každé vlastnosti, kterou neblokuje stav a není na nule. Spánek zažene ospalost.{shared && ' Připíše se, až se čas posune celé družině.'}</Hint>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                        <Button kind="ink" size="lg" icon={BedDouble} className="!min-h-[64px]" onClick={() => close(() => restForQuarter({ sleep: false }))}>Odpočívat</Button>
                        <Button kind="ink" size="lg" icon={Moon} className="!min-h-[64px]" onClick={() => close(() => restForQuarter({ sleep: true }))}>Spát</Button>
                    </div>
                    {getTalentRank(char, 'vnitrni_klid') > 0 && <Button kind="paper" icon={Leaf} className="mt-2 w-full" disabled={(Number(char.willpower) || 0) < 1} onClick={() => close(meditate)}>Vnitřní klid: meditovat za 1 Vůli</Button>}
                    {mayMove && <RowButton icon={Hourglass} title={shared ? 'Posunout čas celé družině' : 'Jen posunout čas'} text={shared ? 'Další čtvrtden pro všechny' : 'Další čtvrtden bez odpočinku'} className="mt-1" onClick={() => close(() => nextQuarter())} />}
                    {raw > 0 && <RowButton icon={CookingPot} title="Vařit a jíst ze surovin" value={raw} onClick={() => close(() => openLayer('cook'))} />}

                    <p className="mt-3 text-[14px] font-bold text-fl-primary">Stavy</p>
                    <div className="mt-1 grid grid-cols-4 gap-1.5">
                        {CONDITIONS.map(({ id, name }) => {
                            const Icon = CONDITION_ICON[id];
                            const on = Boolean(char.conditions?.[id]);
                            return <button key={id} type="button" aria-pressed={on} onClick={() => toggleCondition(id)} className={cx('press flex min-h-[54px] flex-col items-center justify-center gap-0.5', on ? 'bg-[#8f2416] text-[#fbeee0] cut-block' : 'hair-frame text-fl-text-muted')}><Icon size={19} /><b className="text-[13px] leading-none">{name}</b></button>;
                        })}
                    </div>
                </>
            )}
        </Sheet>
    );
};

export default RestSheet;
