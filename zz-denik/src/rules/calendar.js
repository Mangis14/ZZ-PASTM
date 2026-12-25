/* Kalendár Krkavčích zemí: rok má 365 dní v ôsmich mesiacoch a deň 1 je prvý deň
   Jarazrodu. Dĺžky sedia s denníkom skupiny, kde po 45. Zimyzrodu ide 1. Zimyskon. */
import { YEAR } from './weather.js';

export const MONTHS = [
    { id: 'springrise', name: 'Jarazrod', days: 45, year: 'early_spring' },
    { id: 'springwane', name: 'Jaraskon', days: 46, year: 'late_spring' },
    { id: 'summerrise', name: 'Létazrod', days: 46, year: 'summer' },
    { id: 'summerwane', name: 'Létaskon', days: 46, year: 'summer' },
    { id: 'fallrise', name: 'Jesněžrod', days: 45, year: 'early_autumn' },
    { id: 'fallwane', name: 'Jesněškon', days: 46, year: 'late_autumn' },
    { id: 'winterrise', name: 'Zimyzrod', days: 45, year: 'winter' },
    { id: 'winterwane', name: 'Zimyskon', days: 46, year: 'winter' }
];
const STARTS = MONTHS.map((_, index) => MONTHS.slice(0, index).reduce((sum, { days }) => sum + days, 0));
const YEAR_DAYS = MONTHS.reduce((sum, { days }) => sum + days, 0);

/* `turn` = koľký mesiac od začiatku; po roku sa mená opakujú, poradie nie. */
export const dateOf = (day) => {
    const passed = Math.max(0, Math.floor(Number(day) || 1) - 1);
    const inYear = passed % YEAR_DAYS;
    const index = MONTHS.findIndex(({ days }, at) => inYear < STARTS[at] + days);
    return { day: inYear - STARTS[index] + 1, month: MONTHS[index], turn: Math.floor(passed / YEAR_DAYS) * MONTHS.length + index };
};
/* Koľký deň od začiatku je `day`. v mesiaci `name` prvého roka. */
export const dayOn = (day, name) => STARTS[MONTHS.findIndex(month => month.name === name)] + day;

export const sayDate = (day) => { const date = dateOf(day); return `${date.day}. ${date.month.name}u`; };
/* Deň na začiatku a vnútri vety: „Den 12“ a „den 12“, s kalendárom „12. Jarazrodu“. */
export const dayTitle = (day, calendar) => (calendar ? sayDate(day) : `Den ${Number(day) || 1}`);
export const dayWords = (day, calendar) => (calendar ? sayDate(day) : `den ${Number(day) || 1}`);

/* Rozsah dní; v jednom mesiaci sa jeho meno nepíše dvakrát. */
export const daySpan = (first, last, calendar) => {
    if (!calendar) return `Dny ${first} až ${last}`;
    return `${dateOf(first).turn === dateOf(last).turn ? `${dateOf(first).day}.` : sayDate(first)} až ${sayDate(last)}`;
};

export const seasonOn = (day) => {
    const { year } = dateOf(day).month;
    return { year, season: YEAR.find(({ id }) => id === year).weather };
};
/* S novým mesiacom prichádza ročné obdobie. Kým mesiac trvá, platí to, ktoré si
   družina nastavila. */
export const seasonAfter = (world, day) => (world.calendar && dateOf(world.day).turn !== dateOf(day).turn ? seasonOn(day) : null);
