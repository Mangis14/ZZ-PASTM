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

const write = (patch) => {
    const next = open().set(state => ({ ...state, ...patch }));
    try {
        localStorage.setItem(KEY, JSON.stringify(next));
    } catch { /* bez miesta platí do zatvorenia */ }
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
    write({ weatherRoll, weatherDuration });
    const now = weatherNow(readWeather());
    logEvent('time', `Počasí: ${now.sky.toLocaleLowerCase('cs')}, ${now.wind.toLocaleLowerCase('cs')}, ${now.temperature.c} °C`);
    return { roll: weatherRoll, duration: weatherDuration };
};
/* Ďalší čtvrtden: počasiu ubudne čas. Nové si hodí hráč, keď staré doznie. */
export const tickWeather = (quarterDayIndex) => write({ quarterDayIndex, weatherDuration: Math.max(0, (Number(readWeather().weatherDuration) || 0) - 1) });
