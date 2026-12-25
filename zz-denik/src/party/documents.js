/* Zlúčenie celého dokumentu družiny podľa toho, čo v ňom je: postava, truhla, svet,
   tvrz, úkoly. Čisté funkcie; pravidlá pre jednotlivé polia sú v merge.js. */
import { addUp, merge, mergeStores, owns, same } from './merge.js';
import { readCharDoc } from './protocol.js';
import { THING_FIELDS, mergeThings } from './things.js';

const withoutThings = (body) => Object.fromEntries(Object.entries(body || {}).filter(([field]) => !THING_FIELDS.includes(field)));

/* Postava alebo truhla: veci podľa id, zvyšok po poliach. `prefer` a `together`
   sú vysvetlené v merge.js a things.js. */
export const mergeOwner = (base, mine, theirs, { prefer = 'mine', together = false } = {}) => {
    if (!together && same(mine, theirs)) return mine;
    if (same(base, mine)) return theirs;
    if (same(base, theirs)) return mine;
    const things = mergeThings(base, mine, theirs, { prefer, together });
    if (!things) return merge(base, mine, theirs, prefer);
    return { ...merge(withoutThings(base), withoutThings(mine), withoutThings(theirs), prefer), ...things };
};

/* Polia sveta, ktoré dávajú zmysel len spolu: deň z jedného znenia a čtvrtden
   z druhého by bol čas, ktorý nikto nenastavil. */
const CLOCK = ['day', 'quarter', 'turns'];
const WEATHER = ['weatherRoll', 'weatherDuration'];
const SEASON = ['season', 'year'];
/* S kalendárom ide ročné obdobie s dňom, bez neho si ho družina mení sama. */
const together = ({ calendar } = {}) => (calendar ? [[...CLOCK, ...SEASON], WEATHER] : [CLOCK, WEATHER, SEASON]);
const pick = (document, fields) => Object.fromEntries(fields.filter(field => document?.[field] !== undefined).map(field => [field, document[field]]));

/* Do spoločného listu prispievajú viacerí a platí aj rovnaký príspevok: obaja po
   desiatich drevách, obaja po čiarke. (Rovnaká zmena mojej postavy na dvoch
   zariadeniach je naopak tá istá zmena.) */
const marksIn = (document) => new Map((Array.isArray(document?.list) ? document.list : []).map(({ id, count }) => [id, count]));
const COLLECTED = {
    hold: (next, base, mine, theirs) => {
        // Opustili ju: čo do nej medzitým pribudlo, odchádza s ňou.
        if (base.name !== undefined && (mine.name === undefined || theirs.name === undefined)) return {};
        // Založili ju alebo jej týždeň uzavreli dvaja naraz: platí tá prvá, úroda aj mzdy len raz.
        if (!same(base.weekDay, mine.weekDay) && !same(base.weekDay, theirs.weekDay)) return theirs;
        return {
            ...next,
            stores: mergeStores(base.stores, mine.stores || {}, theirs.stores || {}),
            treasury: addUp(base.treasury, mine.treasury, theirs.treasury)
        };
    },
    goals: (next, ...versions) => {
        const [before, left, right] = versions.map(marksIn);
        return {
            ...next,
            list: next.list.map(goal => {
                if (![before, left, right].every(marks => marks.has(goal.id))) return goal;
                const count = addUp(...[before, left, right].map(marks => marks.get(goal.id)));
                return { ...goal, count: goal.of > 0 ? Math.min(goal.of, count) : count };
            })
        };
    }
};

export const mergeDoc = (id, base, mine, theirs) => {
    if (readCharDoc(id)) return mergeOwner(base, mine, theirs);
    if (id === 'stash') return mergeOwner(base, mine, theirs, { together: true });
    if (id === 'world' && !same(mine, theirs)) {
        // O čase a počasí rozhodne, kto bol prvý: dvaja naraz ho posunú len raz.
        return together(theirs).reduce((world, fields) => {
            const [before, left, right] = [base, mine, theirs].map(document => pick(document, fields));
            return same(before, left) || same(before, right) || same(left, right) ? world : { ...world, ...right };
        }, merge(base, mine, theirs, 'theirs'));
    }
    const next = merge(base, mine, theirs, 'mine');
    return !owns(COLLECTED, id) || same(base, mine) || same(base, theirs) ? next : COLLECTED[id](next, base || {}, mine, theirs);
};
