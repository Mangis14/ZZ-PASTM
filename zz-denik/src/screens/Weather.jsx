/* Počasí: čo je na oblohe, čo to spraví s výpravou a ručné nastavenie, keď
   hádže Vypravěč. */
import React from 'react';
import { TEMPERATURE_SCALE, WEATHER_TABLE } from '../data/weather_data.js';
import { QUARTERS } from '../rules/rest.js';
import { weatherEffects, weatherNow, YEAR } from '../rules/weather.js';
import { useSharedTime, useToday } from '../state/home.js';
import { useParty } from '../state/party.js';
import { rollWeather, setWeather, setYearPart, useWeather } from '../state/weather.js';
import { tap } from '../native/haptics.js';
import { playDiceHits } from '../ui/sound.js';
import BookHead from '../parts/BookHead.jsx';
import SkySign from '../ui/SkySign.jsx';
import { Button, Hint, Section, Stepper, cx } from '../ui/kit.jsx';
import { Calendar, CloudRain, PenLine } from '../ui/icons.jsx';

const SKIES = ['Jasno', 'Polojasno', 'Zataženo', 'Déšť', 'Průtrž'];
const WINDS = ['Bezvětří', 'Vánek', 'Vichřice', 'Bouře'];
const HEAT = { 1: '#5b86c4', 2: '#7fa6d6', 3: '#a9b98d', 4: '#d9b04c', 5: '#d9822b', 6: '#c2401f' };
const ENTRIES = Object.entries(WEATHER_TABLE).map(([roll, entry]) => ({ roll: Number(roll), ...entry }));
const find = (sky, wind) => ENTRIES.filter(entry => entry.sky === sky && entry.wind === wind).sort((a, b) => Math.abs(a.tempMod) - Math.abs(b.tempMod))[0];

const Weather = () => {
    const state = useWeather(value => value);
    const { quarter } = useToday();
    const { shared, mayMove } = useSharedTime();
    const locked = !mayMove;
    const calendar = useParty(state => Boolean(state.shared.world?.calendar)) && shared;
    const now = weatherNow(state, quarter);
    const effects = weatherEffects(now);
    const roll = () => { tap('heavy'); playDiceHits([{ time: 0.02, force: 0.8, x: 0 }, { time: 0.12, force: 0.5, x: 0 }, { time: 0.2, force: 0.3, x: 0 }]); rollWeather(); };
    const choose = (entry) => { tap('medium'); setWeather(entry.roll, now.left || 1); };

    return (
        <div className="mx-auto max-w-2xl">
            <BookHead title="Počasí" />
            {locked && <p className="mb-2 text-[15px] font-bold leading-snug text-fl-text-muted">Počasí je společné a mění ho Vypravěč.</p>}
            <div className="dark overflow-hidden bg-[#1a150f] px-4 pb-4 pt-3 text-[#f1e6cd] cut-block">
                <div key={state.weatherRoll} className="flex animate-ink-in items-center gap-4">
                    <SkySign now={now} size={142} className="shrink-0" />
                    <div className="min-w-0 flex-1">
                        <p className="font-display text-[56px] font-semibold leading-[0.85] tabular-nums">{now.temperature.c}<span className="text-[27px]"> °C</span></p>
                        <p className="mt-1.5 text-[17px] font-bold leading-tight">{now.temperature.label}</p>
                        <p className="text-[15.5px] leading-snug opacity-80">{now.known ? `${now.sky}, ${now.wind.toLocaleLowerCase('cs')}` : 'Obvyklé pro tuhle dobu'}</p>
                    </div>
                </div>
                <div className="mt-3 grid grid-cols-6 gap-[3px]" aria-hidden="true">
                    {Object.entries(TEMPERATURE_SCALE).map(([grade, item]) => (
                        <span key={grade} className="text-center">
                            <span className="block h-[9px] cut-block transition-opacity duration-500" style={{ background: HEAT[grade], opacity: Number(grade) === now.grade ? 1 : 0.28 }} />
                            <span className={cx('text-[12.5px] font-bold tabular-nums', Number(grade) === now.grade ? '' : 'opacity-70')}>{item.c}°</span>
                        </span>
                    ))}
                </div>
                {effects.length > 0 && <ul className="mt-2 space-y-0.5 text-[15.5px] font-bold leading-snug">{effects.map(effect => <li key={effect.id} className={effect.bad ? 'text-[#f0a48e]' : 'text-[#b8cb78]'}>{effect.text}</li>)}</ul>}
                {!locked && <div className="mt-3 flex items-center gap-3">
                    <Button kind="ember" icon={CloudRain} className="flex-1" feel={null} onClick={roll}>Hodit nové</Button>
                    {now.known && <span className="flex items-center"><Stepper compact label="Čtvrtdnů" value={now.left} min={0} max={6} onChange={value => setWeather(state.weatherRoll, value)} /><span className="w-[4.2rem] text-[13.5px] font-bold leading-tight opacity-80">čtvrtdnů vydrží</span></span>}
                </div>}
            </div>
            {locked ? <Hint className="mt-3">Je {now.part.name.toLocaleLowerCase('cs')} a {QUARTERS[quarter]?.when}. V noci bývá o stupeň chladněji.</Hint> : <>
            <Section title="Roční doba" icon={Calendar} className="mt-5">
                <div role="radiogroup" aria-label="Roční doba" className="grid grid-cols-3 gap-1.5">
                    {YEAR.map(part => (
                        <button key={part.id} type="button" role="radio" aria-checked={now.part.id === part.id} onClick={() => { tap(); setYearPart(part.id); }} className={cx('press min-h-[48px] px-1.5 text-[15px] font-bold leading-tight', now.part.id === part.id ? 'bg-fl-primary text-white cut-block' : 'bg-fl-paper cut-block-alt')}>{part.name}</button>
                    ))}
                </div>
                <Hint className="mt-1.5">Čtvrtden se bere z deníku, teď je {QUARTERS[quarter]?.when}. V noci bývá o stupeň chladněji.{calendar && ' S novým měsícem se roční doba změní sama.'}</Hint>
            </Section>
            <Section title="Počasí určil Vypravěč" icon={PenLine} className="mt-5">
                <div className="scrollbar-hide -mx-3.5 overflow-x-auto px-3.5" data-no-drag>
                    <table className="w-full border-separate border-spacing-1 text-center">
                        <thead><tr><th />{WINDS.map(wind => <th key={wind} scope="col" className="pb-0.5 text-[13.5px] font-bold text-fl-text-muted">{wind}</th>)}</tr></thead>
                        <tbody>
                            {SKIES.map(sky => (
                                <tr key={sky}>
                                    <th scope="row" className="pr-1 text-left text-[15px] font-bold">{sky}</th>
                                    {WINDS.map(wind => {
                                        const entry = find(sky, wind);
                                        const on = now.sky === sky && now.wind === wind;
                                        return <td key={wind} className="p-0">{entry ? <button type="button" aria-pressed={on} aria-label={`${sky}, ${wind}`} onClick={() => choose(entry)} className={cx('press h-11 w-full min-w-[58px]', on ? 'bg-fl-primary cut-block' : 'bg-fl-paper cut-block-alt')}><span className={cx('mx-auto block h-3 w-3 cut-block', on ? 'bg-white dark:bg-[#17120a]' : 'bg-fl-border')} /></button> : null}</td>;
                                    })}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </Section>
            </>}
        </div>
    );
};

export default Weather;
