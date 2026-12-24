/* Hlava karty družiny: táborák, spoločný deň, počasie a jeden veľký gombík,
   ktorý posunie čas všetkým. */
import React from 'react';
import { dayTitle, dayWords } from '../../rules/calendar.js';
import { JOURNEY_ACTIVITY_BY_ID, SEASONS, TERRAIN_BY_ID } from '../../rules/journey.js';
import { QUARTERS } from '../../rules/rest.js';
import { getChar } from '../../state/characters.js';
import { nextQuarter, turnPartyBack } from '../../state/actions/time.js';
import { getParty, mayMoveTime, useParty } from '../../state/party.js';
import { rollWeather } from '../../state/weather.js';
import { navigate, openLayer, toast } from '../../state/ui.js';
import { NEXT_QUARTER, QUARTER_ICON } from '../../parts/quarters.js';
import { tap } from '../../native/haptics.js';
import { playDiceHits } from '../../ui/sound.js';
import CampScene from '../../ui/CampScene.jsx';
import SkySign from '../../ui/SkySign.jsx';
import { Button } from '../../ui/kit.jsx';
import { CloudRain, Hourglass, PenLine } from '../../ui/icons.jsx';

/* Vypravěč bez postavy nemá čo odohrať, ale vrátiť posun musí vedieť tiež. */
const move = () => {
    if (!nextQuarter() && !getChar().id) {
        const { world } = getParty().shared;
        toast(`${QUARTERS[world.quarter].name}, ${dayWords(world.day, world.calendar)}.`, 'success', { label: 'Vrátit', onAction: () => turnPartyBack(world.turns) });
    }
};

const Fireside = ({ companions, world, now, onOpen }) => {
    const { narrator, mayMove } = useParty(state => ({
        narrator: state.members.filter(({ id, dm }) => dm && state.here.includes(id)).map(({ name }) => name).join(', '), mayMove: mayMoveTime(state)
    }));
    const quarter = Number(world.quarter) || 0;
    const { season } = now.part;
    const Quarter = QUARTER_ICON[quarter];
    const ready = companions.filter(({ char }) => JOURNEY_ACTIVITY_BY_ID[char.quarter?.activity]).length;
    const roll = () => { tap('medium'); playDiceHits([{ time: 0.02, force: 0.7, x: 0 }, { time: 0.14, force: 0.4, x: 0 }]); rollWeather(); };
    return (
        <>
            <div className="dark overflow-hidden bg-[#1a150f] text-[#f1e6cd] cut-block">
                <CampScene companions={companions} narrator={narrator} terrain={world.terrain} quarter={quarter} season={season} weather={now} onOpen={onOpen} className="aspect-[400/236] w-full" />
                <div className="flex items-center gap-1 border-t-2 border-[#f1e6cd]/15 px-3 py-2">
                    <button type="button" onClick={() => { tap(); openLayer('world'); }} aria-label="Den, čtvrtden a terén" className="press flex min-h-[48px] min-w-0 flex-1 items-center gap-2.5 text-left">
                        <Quarter size={30} className="shrink-0 text-[#e7b25c]" />
                        <span className="min-w-0">
                            <span className="block truncate font-display text-[25px] font-semibold leading-none max-[339px]:text-[20px]">{dayTitle(world.day, world.calendar)}{!world.calendar && `, ${QUARTERS[quarter].name.toLocaleLowerCase('cs')}`}</span>
                            <span className="mt-1 block truncate text-[14px] font-bold leading-none opacity-75">{world.calendar && `${QUARTERS[quarter].name} · `}{SEASONS[season].name} · {(TERRAIN_BY_ID[world.terrain] || TERRAIN_BY_ID.plains).name}</span>
                        </span>
                        {mayMove && <PenLine size={16} className="shrink-0 opacity-45 max-[374px]:hidden" />}
                    </button>
                    {now.known && now.left > 0 ? (
                        <button type="button" onClick={() => { tap(); navigate('weather'); }} aria-label={`Počasí: ${now.sky}, ${now.wind}, ${now.temperature.c} °C`} className="press flex min-h-[48px] shrink-0 items-center gap-2 pl-2 text-right">
                            <span><b className="block font-display text-[21px] font-semibold leading-none">{now.temperature.c} °C</b><span className="mt-1 block text-[13.5px] font-bold leading-none opacity-75">{now.wind}</span></span>
                            <SkySign now={now} size={38} />
                        </button>
                    ) : mayMove ? <Button size="sm" kind="onDark" icon={CloudRain} onClick={roll} feel={null}>{now.known ? 'Nové počasí' : 'Počasí'}</Button> : null}
                </div>
            </div>
            {mayMove ? (
                <Button kind="ember" size="lg" icon={Hourglass} className="w-full" feel="heavy" onClick={move}>
                    Posunout všem na {NEXT_QUARTER[quarter]}
                </Button>
            ) : <p className="px-1 text-[15px] font-bold leading-snug text-fl-text-muted">Čas a počasí posouvá Vypravěč.</p>}
            {ready > 0 && <p className="!mt-2 px-1 text-[14.5px] font-bold leading-snug text-fl-text-muted" aria-live="polite">{ready === companions.length ? 'Všichni mají vybráno, co teď dělají.' : `Co teď dělá, má vybráno ${ready} z ${companions.length}.`}</p>}
        </>
    );
};

export default Fireside;
