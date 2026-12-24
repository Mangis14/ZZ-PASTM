/* Príbeh družiny po mesiacoch: čo zažila skôr, než prišla do appky, a za tým, čo si
   zapísala potom. Čisté funkcie. */
import { dateOf } from '../rules/calendar.js';

/* Zápis príbehu je { id, day, text }. `when` = deň slovami, keď sa nevie presne
   („asi 12.“, „19.–20.“, prázdne = len mesiac), `only` = kto to zažil sám. */
const dayOfTale = ({ day, when }) => when ?? `${dateOf(day).day}.`;
export const dateOfTale = (entry) => {
    const day = dayOfTale(entry);
    const { name } = dateOf(entry.day).month;
    return day ? `${day} ${name}u` : name;
};

/* Od najstaršieho; čo má rovnaký deň, ostáva v poradí, v akom sa písalo. */
const inOrder = (tale) => [...tale].sort((a, b) => a.day - b.day);

/* Do príbehu patrí, čo družina napísala; kto čo dal do truhly, nie. */
const written = (log) => log.filter(({ kind }) => kind === 'note' || kind === 'goal').reverse();

/* Družina založená znova začína s prázdnou kronikou: čo si zapísala, ide do príbehu. */
export const withNotes = (tale = [], log = []) => [...tale, ...written(log).map(({ id, day, kind, text, who }) => ({ id: `z${id}`, day, kind, text, who }))];

export const chaptersOf = (tale = [], log = []) => {
    const chapters = new Map();
    [
        ...inOrder(tale).map(entry => ({ ...entry, told: true })),
        ...written(log)
    ].forEach(entry => {
        const { turn, month } = dateOf(entry.day);
        if (!chapters.has(turn)) chapters.set(turn, { turn, month, entries: [] });
        chapters.get(turn).entries.push(entry);
    });
    return [...chapters.values()].sort((a, b) => a.turn - b.turn);
};
