/* Počasie je spoločné pre celú družinu, preto žije mimo postavy. */
import { rollD66, rollD6 } from '../data/weather_data.js';
import { YEAR, weatherNow } from '../rules/weather.js';
import { createStore, useStore } from './store.js';
import { logEvent } from './chronicle.js';

const KEY = 'fl_weather_state';
const read = () => {
    try {
        return { season: 'spring_rise', quarterDayIndex: 1, weatherRoll: null, weatherDuration: 0, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
    } catch {
        return { season: 'spring_rise', quarterDayIndex: 1, weatherRoll: null, weatherDuration: 0 };
    }
};
let store = null;
const open = () => { store ||= createStore(read()); return store; };

/* Družina na serveri: zmenu pošle ostatným, alebo ju odmietne (vráti false). */
let share = null;
export const shareWeather = (listener) => { share = listener; };

const keep = (patch) => {
    const next = open().set(state => ({ ...state, ...patch }));
    try {
        localStorage.setItem(KEY, JSON.stringify(next));
    } catch { /* bez miesta platí do zatvorenia */ }
};
const write = (patch) => {
    if (share?.(patch) === false) return false;
    keep(patch);
    return true;
};

export const readWeather = () => open().get();
export const useWeather = (selector) => useStore(open(), selector);

export const setYearPart = (id) => {
    const part = YEAR.find(item => item.id === id);
    if (part) write({ year: part.id, season: part.weather });
};
export const setWeather = (weatherRoll, weatherDuration) => write({ weatherRoll, weatherDuration });
export const rollWeather = () => {
    const weatherRoll = rollD66();
    const weatherDuration = rollD6();
    if (!write({ weatherRoll, weatherDuration })) return null;
    const now = weatherNow(readWeather());
    logEvent('time', `Počasí: ${now.sky.toLocaleLowerCase('cs')}, ${now.wind.toLocaleLowerCase('cs')}, ${now.temperature.c} °C`);
    return { roll: weatherRoll, duration: weatherDuration };
};
/* Ďalší čtvrtden: počasiu ubudne čas. Nové si hodí hráč, keď staré doznie. */
export const tickWeather = (quarterDayIndex) => keep({ quarterDayIndex, weatherDuration: Math.max(0, (Number(readWeather().weatherDuration) || 0) - 1) });
/* Počasie družiny, tak ako prišlo zo servera. */
export const adoptWeather = ({ quarter, season, year, weatherRoll = null, weatherDuration = 0 }) => {
    const now = readWeather();
    const next = { quarterDayIndex: Number(quarter) || 0, season: season || now.season, year: year || now.year, weatherRoll, weatherDuration };
    if (Object.keys(next).some(key => next[key] !== now[key])) keep(next);
};
