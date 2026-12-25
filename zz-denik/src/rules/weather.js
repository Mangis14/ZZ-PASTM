/* Počasie (tabuľka Orsvärn): z ročného obdobia, hodu k66 a čtvrtdňa vypočíta
   oblohu, vietor, teplotu a čo to znamená pre pochod a tábor. */
import { SEASON_TYPES, TEMPERATURE_SCALE, WEATHER_TABLE } from '../data/weather_data.js';

/* Tabuľka počasia delí jar a jeseň podľa teploty, hľadanie potravy v Příručke
   podľa ročného obdobia – preto šesť možností namiesto štyroch. */
export const YEAR = [
    { id: 'early_spring', name: 'Časné jaro', weather: 'spring_rise', season: 'spring' },
    { id: 'late_spring', name: 'Pozdní jaro', weather: 'spring_wane', season: 'spring' },
    { id: 'summer', name: 'Léto', weather: 'summer', season: 'summer' },
    { id: 'early_autumn', name: 'Časný podzim', weather: 'spring_wane', season: 'autumn' },
    { id: 'late_autumn', name: 'Pozdní podzim', weather: 'spring_rise', season: 'autumn' },
    { id: 'winter', name: 'Zima', weather: 'winter', season: 'winter' }
];

/* Starší záznam pozná len sezónu počasia; tá sa berie ako jar. */
export const yearPart = (state = {}) => (
    YEAR.find(part => part.id === state.year) || YEAR.find(part => part.weather === state.season) || YEAR[0]
);

export const weatherNow = (state = {}, quarter = state.quarterDayIndex) => {
    const part = yearPart(state);
    const season = SEASON_TYPES.find(item => item.id === part.weather) || SEASON_TYPES[1];
    const entry = WEATHER_TABLE[state.weatherRoll] || null;
    const night = Number(quarter) === 3;
    const grade = Math.max(1, Math.min(6, season.baseTemp + (entry?.tempMod || 0) - (night ? 1 : 0)));
    const wind = entry?.wind || null;
    const camp = (entry?.sky === 'Jasno' ? 1 : 0) + (wind === 'Vichřice' || wind === 'Bouře' ? -2 : 0);
    const move = wind === 'Bouře' ? -2 : wind === 'Vichřice' ? -1 : 0;
    return {
        part,
        known: Boolean(entry),
        sky: entry?.sky || null,
        wind,
        grade,
        temperature: TEMPERATURE_SCALE[grade],
        night,
        camp,
        move,
        travel: entry?.special === 'travel_check_hard' ? -2 : entry?.special === 'travel_check' ? 0 : null,
        freezing: grade === 1,
        scorching: grade >= 5,
        extreme: grade === 6,
        left: Math.max(0, Number(state.weatherDuration) || 0)
    };
};

/* Riadky, ktoré hráč naozaj potrebuje vedieť. */
export const weatherEffects = (now) => {
    const signed = (value) => (value > 0 ? `+${value}` : `−${Math.abs(value)}`);
    const list = [];
    if (now.camp) list.push({ id: 'camp', text: `${signed(now.camp)} k táboření`, bad: now.camp < 0 });
    if (now.move) list.push({ id: 'move', text: `${signed(now.move)} k pohybu`, bad: true });
    if (now.travel !== null) list.push({ id: 'travel', text: `Kdo pochoduje, hází na Výdrž${now.travel ? ` ${signed(now.travel)}` : ''}`, bad: true });
    if (now.freezing) list.push({ id: 'freezing', text: 'Mimo tábor hrozí prochladnutí', bad: true });
    if (now.extreme) list.push({ id: 'thirst', text: 'Výheň: pochod rychle přivodí žízeň', bad: true });
    else if (now.scorching) list.push({ id: 'thirst', text: 'Horko: pochodujícím hrozí žízeň', bad: true });
    return list;
};

const weatherModifier = (id, label, value) => ({ id, label, value, die: 0, on: true, source: null, hint: 'počasí' });
export const weatherModifiers = (now, activity) => {
    if (activity === 'camp' && now.camp) return [weatherModifier('weather', `${now.camp > 0 ? now.sky : now.wind}`, now.camp)];
    if (activity === 'march' && now.travel) return [weatherModifier('weather', now.wind, now.travel)];
    return [];
};
