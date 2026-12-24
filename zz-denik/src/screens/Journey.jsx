/* Výprava: kde sme, čo je za čas a čo robím tento čtvrtden. */
import React from 'react';
import { dateOf } from '../rules/calendar.js';
import { effectsOf } from '../rules/effects.js';
import { countsAsRest, hikeDistance, isDark, JOURNEY_ACTIVITIES, JOURNEY_ACTIVITY_BY_ID, SEASONS, TERRAINS, TERRAIN_BY_ID } from '../rules/journey.js';
import { isRiding, mountName, ridingMount } from '../rules/mounts.js';
import { usesFor } from '../rules/paths.js';
import { QUARTERS } from '../rules/rest.js';
import { homeOf } from '../rules/stronghold.js';
import { toRoman } from '../rules/talentBonuses.js';
import { weatherEffects, weatherNow } from '../rules/weather.js';
import { useChar } from '../state/characters.js';
import { finishQuarter, setJourney, startActivity } from '../state/actions/journey.js';
import { useCalendar, useSharedTime } from '../state/home.js';
import { rollWeather, useWeather } from '../state/weather.js';
import { navigate, openLayer } from '../state/ui.js';
import { LoadMeter } from './diary/Gear.jsx';
import { TodayNeeds } from './diary/Supplies.jsx';
import { Afflictions, Conditions, Effects, Injuries } from './diary/State.jsx';
import DayDial from '../parts/DayDial.jsx';
import LightPanel from '../parts/LightPanel.jsx';
import OthersNow from '../parts/OthersNow.jsx';
import { ACTIVITY_ICON } from '../parts/activities.js';
import { NEXT_QUARTER } from '../parts/quarters.js';
import SupplyRow from '../parts/SupplyRow.jsx';
import TerrainSign from '../ui/TerrainSign.jsx';
import useCentered from '../hooks/useCentered.js';
import { tap } from '../native/haptics.js';
import { playDiceHits } from '../ui/sound.js';
import { Button, RowButton, Section, Switch, cx } from '../ui/kit.jsx';
import {
    AlertTriangle, BedDouble, Check, CloudRain, Compass, CookingPot, Droplets, FlaskConical, HeartPulse, Hourglass, Moon, Snowflake, Sparkles, Star, Torch, ChevronDown
} from '../ui/icons.jsx';

const Sky = ({ now, mayMove }) => {
    const effects = weatherEffects(now);
    const roll = () => { tap('medium'); playDiceHits([{ time: 0.02, force: 0.7, x: 0 }, { time: 0.14, force: 0.4, x: 0 }]); rollWeather(); };
    return (
        <div className="px-3 pb-3 pt-1.5">
            <div className="flex items-center gap-3">
                <button type="button" onClick={() => { tap(); navigate('weather'); }} className="press min-w-0 flex-1 text-left">
                    <span className="block truncate font-display text-[22px] font-semibold leading-tight">{now.known ? `${now.sky}, ${now.wind.toLocaleLowerCase('cs')}` : 'Jaké je počasí?'}</span>
                    <span className="block truncate text-[14.5px] leading-tight opacity-75">{now.part.name}{now.known && `, ${now.temperature.label.toLocaleLowerCase('cs')} ${now.temperature.c} °C`}{now.known && now.left > 0 && `, ještě ${now.left}× čtvrtden`}</span>
                </button>
                {mayMove && (!now.known || now.left < 1) && <Button size="sm" kind="onDark" icon={CloudRain} onClick={roll} feel={null}>{now.known ? 'Nové počasí' : 'Hodit'}</Button>}
            </div>
            {now.known && effects.length > 0 && <ul className="mt-1.5 space-y-0.5 text-[14px] font-bold leading-snug">{effects.map(effect => <li key={effect.id} className={effect.bad ? 'text-[#f0a48e]' : 'text-[#b8cb78]'}>{effect.text}</li>)}</ul>}
        </div>
    );
};

const Terrain = ({ journey, char }) => {
    const terrain = TERRAIN_BY_ID[journey.terrain] || TERRAINS[0];
    const riding = isRiding(char);
    const distance = hikeDistance(terrain, riding);
    const mount = char.mounts?.[ridingMount(char)];
    const row = useCentered(terrain.id);
    return (
        <Section title={terrain.name} icon={Compass} action={<b className="pb-1 text-[15px]">{terrain.blocked ? 'neprůchozí' : terrain.boat ? 'jen na lodi nebo voru' : `${distance} ${distance === 1 ? 'hex' : 'hexy'} za čtvrtden`}</b>}>
            <div ref={row} className="scrollbar-hide -mx-3.5 flex gap-1.5 overflow-x-auto px-3.5 pb-1" role="radiogroup" aria-label="Terén" data-no-drag>
                {TERRAINS.map(item => {
                    const on = item.id === terrain.id;
                    return (
                        <button key={item.id} type="button" role="radio" aria-checked={on} onClick={() => { tap(); setJourney({ terrain: item.id }); }} className={cx('press flex w-[88px] shrink-0 flex-col items-center justify-center gap-1 px-1 pb-2 pt-1.5', on ? 'bg-fl-nav text-[#e7b25c] cut-block dark:bg-fl-primary dark:text-[#17120a]' : 'bg-fl-paper text-fl-surface cut-block-alt')}>
                            <TerrainSign id={item.id} size={44} />
                            <span className={cx('text-center text-[13px] font-bold leading-[1.05]', on && 'text-fl-nav-ink dark:text-[#17120a]')}>{item.name}</span>
                        </button>
                    );
                })}
            </div>
            {mount && <Switch checked={riding} onChange={mounted => setJourney({ mounted })} label={`V sedle: ${mountName(mount)}`} hint="V otevřeném terénu 3 hexy, jinak 1" />}
        </Section>
    );
};

const Activities = ({ char, journey, dark }) => {
    const current = char.quarter?.activity;
    const terrain = TERRAIN_BY_ID[journey.terrain] || TERRAINS[0];
    const onFoot = !terrain.boat && !terrain.blocked;
    const fits = {
        lead: onFoot,
        hike: onFoot,
        sail: Boolean(terrain.boat),
        forage: terrain.forage !== null,
        hunt: terrain.hunt !== null,
        fish: terrain.boat || ['forest', 'plains', 'hills'].includes(terrain.id),
        rough: Number(char.timeOfDay) >= 2 && !homeOf(char)
    };
    const list = JOURNEY_ACTIVITIES.filter(({ id }) => fits[id] !== false);
    return (
        <Section title="Co teď děláš?" icon={Hourglass}>
            <OthersNow />
            {char.quarter?.mustRest && <p className="mb-2 text-[14.5px] font-bold leading-snug text-fl-blood">Pochod nevyšel. Tenhle čtvrtden zbývá jen odpočinek nebo spánek.</p>}
            {dark && !['rest', 'sleep', 'camp', 'rough'].includes(current) && <p className="mb-2 text-[14.5px] font-bold leading-snug text-fl-blood">Je tma: udávat směr je o 2 těžší a kdo běží naslepo, může spadnout.</p>}
            <ul className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
                {list.map(activity => {
                    const Icon = ACTIVITY_ICON[activity.id];
                    const on = current === activity.id;
                    const rests = !['rest', 'sleep'].includes(activity.id) && countsAsRest(char, activity.id);
                    return (
                        <li key={activity.id} className="border-t border-fl-border/45 first:border-0 sm:[&:nth-child(2)]:border-0">
                            <button type="button" aria-pressed={on} onClick={() => { tap('medium'); startActivity(activity.id); }} className="press flex min-h-[58px] w-full items-center gap-3 py-2 text-left">
                                <span className={cx('flex h-11 w-11 shrink-0 items-center justify-center', on ? 'bg-fl-primary text-white cut-block' : 'bg-fl-nav text-[#e7b25c] cut-block dark:bg-fl-paper')}>{on ? <Check size={23} /> : <Icon size={24} />}</span>
                                <span className="min-w-0 flex-1">
                                    <b className="block text-[16.5px] leading-tight">{activity.name}</b>
                                    <span className="block text-[14px] leading-snug text-fl-text-muted">{activity.text}{rests && <b className="text-fl-good"> Počítá se i jako odpočinek.</b>}</span>
                                </span>
                            </button>
                        </li>
                    );
                })}
            </ul>
        </Section>
    );
};

const DANGERS = [
    { kind: 'cold', label: 'Zima', icon: Snowflake },
    { kind: 'fall', label: 'Pád', icon: ChevronDown },
    { kind: 'dark', label: 'Tma', icon: Moon },
    { kind: 'water', label: 'Voda', icon: Droplets },
    { kind: 'poison', label: 'Jed', icon: FlaskConical },
    { kind: 'disease', label: 'Nemoc', icon: HeartPulse }
];

const Journey = () => {
    const char = useChar();
    const weather = useWeather(state => state);
    const quarter = Number(char.timeOfDay) || 0;
    const now = weatherNow(weather, quarter);
    const journey = { terrain: 'plains', mounted: false, ...char.journey };
    const season = now.part.season;
    const activity = JOURNEY_ACTIVITY_BY_ID[char.quarter?.activity];
    const { shared, mayMove } = useSharedTime();
    const date = useCalendar() ? dateOf(char.day) : null;
    const uses = usesFor(char, 'journey');
    const marched = Number(char.quarter?.marchedToday) || 0;
    const dark = isDark(season, quarter);
    const lit = effectsOf(char, 'light').length > 0;
    const light = (dark || lit) && <Section title="Světlo" icon={Torch}><LightPanel /></Section>;

    return (
        <div className="mx-auto max-w-2xl pt-[46px] lg:grid lg:max-w-6xl lg:grid-cols-2 lg:items-start lg:gap-x-10">
            <div className="space-y-5">
                <div className="dark mt-1.5 overflow-hidden bg-[#1a150f] pt-3 text-[#f1e6cd] cut-block">
                    <div className="mx-auto max-w-[340px] px-2">
                        <DayDial quarter={quarter} season={season}>
                            <button type="button" onClick={() => { tap(); openLayer('rest'); }} className="press flex flex-col items-center px-4 leading-none">
                                <span className="font-display text-[30px] font-bold leading-[0.95]">{date ? `${date.day}.` : `Den ${Number(char.day) || 1}`}</span>
                                {date ? <span className="font-display text-[21px] font-semibold leading-none">{date.month.name}u</span> : <span className="text-[14.5px] font-bold opacity-80">{SEASONS[season].name}</span>}
                            </button>
                        </DayDial>
                    </div>
                    <Sky now={now} mayMove={mayMove} />
                </div>
                {mayMove ? (
                    <Button kind="ember" size="lg" icon={Hourglass} className="w-full" feel="heavy" onClick={finishQuarter}>
                        {shared ? `Posunout všem na ${NEXT_QUARTER[quarter]}` : activity ? `${activity.name} – hotovo, další čtvrtden` : `Přejít na ${NEXT_QUARTER[quarter]}`}
                    </Button>
                ) : <p className="bg-fl-paper px-3.5 py-3 text-[15.5px] font-bold leading-snug cut-block-alt">{activity ? `${activity.name}. Čas posune Vypravěč.` : 'Vyber si, co děláš. Čas posune Vypravěč.'}</p>}
                <Terrain journey={journey} char={char} />
                <Activities char={char} journey={journey} dark={dark} />
            </div>
            <div className="mt-6 space-y-5 lg:mt-1.5">
                {/* Poradie závisí len od tmy: zapálením lampy sa sekcia nesmie pohnúť. */}
                {dark && light}
                <Section title="Potřeby na dnešek" icon={CookingPot}>
                    <TodayNeeds />
                    <div className="mt-1.5 divide-y divide-fl-border/45">
                        <SupplyRow id="food" compact note="hoď, když jíš" />
                        <SupplyRow id="water" compact note="hoď, když piješ" />
                    </div>
                    <div className="mt-1 grid grid-cols-2 gap-2">
                        <Button kind="paper" size="sm" icon={CookingPot} className="!min-h-[44px]" onClick={() => openLayer('cook')}>Suroviny{Number(char.consumables?.rawFood) > 0 ? ` (${char.consumables.rawFood})` : ''}</Button>
                        <Button kind="paper" size="sm" icon={BedDouble} className="!min-h-[44px]" onClick={() => openLayer('rest')}>Krátký odpočinek</Button>
                    </div>
                    {marched > 0 && <p className="mt-2 text-[14.5px] font-bold">Dnes pochod: {marched}× {QUARTERS.length > marched && marched >= 2 ? '– další je nucený, čeká tě Výdrž' : ''}</p>}
                </Section>
                {!dark && light}
                <Effects />
                <div className="space-y-3"><Conditions /><Afflictions /><Injuries /></div>
                <LoadMeter />
                <Section title="Něco se stalo" icon={AlertTriangle}>
                    <div className="grid grid-cols-3 gap-1.5">
                        {DANGERS.map(({ kind, label, icon: Icon }) => (
                            <button key={kind} type="button" onClick={() => { tap('medium'); openLayer('hazard', { kind }); }} className="press flex min-h-[62px] flex-col items-center justify-center gap-1 bg-fl-nav text-fl-nav-ink cut-block dark:bg-fl-paper"><Icon size={23} className="text-[#e7b25c]" /><b className="text-[14.5px] leading-none">{label}</b></button>
                        ))}
                    </div>
                </Section>
                {uses.length > 0 && (
                    <Section title="Talenty na cestě" icon={Star}>
                        <div className="divide-y divide-fl-border/45">
                            {uses.map(({ talent, action }) => <RowButton key={action.id} icon={Sparkles} disabled={(Number(char.willpower) || 0) < 1} title={action.title} text={`${talent.name} ${toRoman(action.minRank)}`} onClick={() => openLayer('talent', { id: talent.id, use: true, action: action.id })} />)}
                        </div>
                    </Section>
                )}
            </div>
        </div>
    );
};

export default Journey;
